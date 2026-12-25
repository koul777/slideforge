import { joinLines, walkXml, xmlAttribute } from "@/lib/office-xml";
import { UploadedFileError, type OfficeZip } from "@/lib/safe-zip";

/** 한 줄에 이어 적는 빈칸 수의 상한. 멀리 떨어진 칸 하나 때문에 구분 기호만 수천 개 생기는 것을 막는다. */
const MAX_BLANK_RUN = 20;
/** 시트를 모두 더해 모으는 글자 수. 여러 칸이 같은 긴 글을 가리키면 파일 크기와 상관없이 늘어난다. */
const MAX_SHEET_CHARS = 20_000_000;
/** 엑셀이 허용하는 표시 형식의 길이 */
const MAX_FORMAT_CODE = 255;

type CellFormat = { kind: "percent"; decimals: number } | { kind: "date" | "time" | "datetime" } | null;

function builtinFormat(id: number): CellFormat {
  if (id === 9) return { kind: "percent", decimals: 0 };
  if (id === 10) return { kind: "percent", decimals: 2 };
  if ((id >= 14 && id <= 17) || (id >= 27 && id <= 31) || id === 36 || (id >= 50 && id <= 58)) return { kind: "date" };
  if ((id >= 18 && id <= 21) || (id >= 32 && id <= 35) || (id >= 45 && id <= 47)) return { kind: "time" };
  if (id === 22) return { kind: "datetime" };
  return null;
}

function customFormat(code: string): CellFormat {
  // 따옴표 안의 글, 색과 조건을 적은 대괄호, 뒤쪽 음수용 서식은 종류를 가리는 데 쓰지 않는다.
  const bare = code.slice(0, MAX_FORMAT_CODE).replace(/"[^"]*"|\\.|\[(?!h|m|s)[^\]]*\]/gi, "").split(";")[0];

  if (bare.includes("%")) {
    return { kind: "percent", decimals: bare.match(/\.([0#?]+)/)?.[1].length ?? 0 };
  }

  if (/General/i.test(bare)) return null;

  const hasDate = /[yd]/i.test(bare);
  const hasTime = /[hs]/i.test(bare);
  return hasDate || hasTime ? { kind: hasDate && hasTime ? "datetime" : hasDate ? "date" : "time" } : null;
}

function readCellFormats(xml: string | null): CellFormat[] {
  if (!xml) return [];
  const custom = new Map<number, CellFormat>();
  const formats: CellFormat[] = [];
  let inCellFormats = false;

  walkXml(xml, ({ name, attributes, kind }) => {
    if (name === "numFmt") {
      custom.set(Number(xmlAttribute(attributes, "numFmtId")), customFormat(xmlAttribute(attributes, "formatCode") ?? ""));
    } else if (name === "cellXfs") {
      inCellFormats = kind === "open";
    } else if (name === "xf" && inCellFormats && kind !== "close") {
      const id = Number(xmlAttribute(attributes, "numFmtId") ?? 0);
      formats.push(custom.has(id) ? (custom.get(id) ?? null) : builtinFormat(id));
    }
  }, () => {});

  return formats;
}

/** 저장된 숫자를 엑셀 화면에 보이는 모습에 가깝게 적는다. 0.152는 15.2%, 46388은 2027-01-01. */
function formatNumber(raw: string, format: CellFormat, date1904: boolean) {
  const value = Number(raw);

  if (raw.trim() === "" || !Number.isFinite(value)) {
    return raw;
  }

  if (format?.kind === "percent") {
    return `${Number((value * 100).toFixed(Math.max(2, Math.min(format.decimals, 10))))}%`;
  }

  if (format && value >= 0 && value < 2_958_466) {
    // 엑셀은 1900년 2월 29일이 있다고 세므로 60일 이전은 하루를 더한다.
    const days = date1904 ? value + 1462 : value < 60 ? value + 1 : value;
    const iso = new Date(Math.round((days - 25_569) * 86_400) * 1000).toISOString();
    const time = iso.slice(11, iso.slice(17, 19) === "00" ? 16 : 19);

    if (format.kind === "time" && value < 1) return time;
    return format.kind === "date" || value % 1 === 0 ? iso.slice(0, 10) : `${iso.slice(0, 10)} ${time}`;
  }

  // 0.1+0.2가 0.30000000000000004로 저장되는 것 같은 계산 꼬리를 엑셀처럼 15자리에서 자른다.
  return Math.abs(value) < 1e15 ? String(Number(value.toPrecision(15))) : raw;
}

function readSharedStrings(xml: string | null) {
  if (!xml) return [];
  const strings: string[] = [];
  let current = "";
  let inText = false;
  let inPhonetic = false;

  walkXml(xml, ({ name, kind }) => {
    if (name === "si") {
      if (kind === "open") current = "";
      else strings.push(kind === "empty" ? "" : joinLines(current));
    } else if (name === "rPh") {
      inPhonetic = kind === "open";
    } else if (name === "t") {
      inText = kind === "open";
    }
  }, (value) => {
    if (inText && !inPhonetic) current += value;
  });

  return strings;
}

function columnIndex(reference: string | undefined) {
  const letters = reference?.match(/^[A-Z]{1,3}/)?.[0];
  return letters ? [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1 : null;
}

function readSheet(xml: string, sharedStrings: string[], formats: CellFormat[], date1904: boolean, maxChars: number) {
  const lines: string[] = [];
  let cells: string[] = [];
  let column = 0;
  let cell = { type: "", style: 0, value: "", inline: "" };
  let target: "value" | "inline" | "" = "";
  let inPhonetic = false;
  let chars = 0;

  const addCell = (value: string) => {
    chars += value.length + 3;
    if (chars > maxChars) {
      throw new UploadedFileError("시트에 든 글이 너무 많아 읽지 않았습니다. 필요한 시트나 범위만 새 파일로 저장해 주세요.");
    }
    cells.push(value);
  };

  const finishCell = () => {
    if (cell.type === "s") {
      addCell(sharedStrings[Number(cell.value)] ?? "");
      return;
    }

    const shown =
      cell.type === "inlineStr" ? cell.inline
        : cell.type === "b" ? (cell.value === "1" ? "TRUE" : "FALSE")
          : cell.type === "str" || cell.type === "e" || cell.type === "d" ? cell.value
            : formatNumber(cell.value, formats[cell.style] ?? null, date1904);
    addCell(joinLines(shown));
  };

  walkXml(xml, ({ name, attributes, kind }) => {
    if (name === "row") {
      if (kind === "close") {
        while (cells.length > 0 && !cells[cells.length - 1]) cells.pop();
        if (cells.length > 0) lines.push(cells.join(" | "));
      }
      cells = [];
      column = 0;
    } else if (name === "c") {
      if (kind !== "close") {
        const at = columnIndex(xmlAttribute(attributes, "r")) ?? column;
        for (let gap = Math.min(at - column, MAX_BLANK_RUN); gap > 0; gap -= 1) addCell("");
        column = at + 1;
        cell = { type: xmlAttribute(attributes, "t") ?? "", style: Number(xmlAttribute(attributes, "s") ?? 0), value: "", inline: "" };
      }
      if (kind === "empty") addCell("");
      if (kind === "close") finishCell();
    } else if (name === "v") {
      target = kind === "open" ? "value" : "";
    } else if (name === "t") {
      target = kind === "open" ? "inline" : "";
    } else if (name === "rPh") {
      inPhonetic = kind === "open";
    }
  }, (value) => {
    if (target && !inPhonetic) cell[target] += value;
  });

  return lines.join("\n");
}

const numberIn = (path: string) => Number(path.match(/(\d+)\.xml$/i)?.[1] ?? 0);

/** 목차 파일(workbook.xml, presentation.xml)에 적힌 순서대로 항목 경로를 한 번씩 준다. 목차가 없으면 파일 번호순. */
export async function readOrderedParts(zip: OfficeZip, options: { index: string; item: string; pattern: RegExp }) {
  const folder = options.index.slice(0, options.index.lastIndexOf("/") + 1);
  const relationsPath = options.index.replace(/([^/]+)$/, "_rels/$1.rels");
  const [indexXml, relationsXml] = await Promise.all([zip.text(options.index), zip.text(relationsPath)]);
  const targets = new Map<string, string>();
  const parts: Array<{ path: string; name?: string }> = [];
  const unread = new Set(zip.paths);

  walkXml(relationsXml ?? "", ({ name, attributes }) => {
    const id = xmlAttribute(attributes, "Id");
    const target = xmlAttribute(attributes, "Target");
    if (name === "Relationship" && id && target) {
      targets.set(id, target.startsWith("/") ? target.slice(1) : folder + target.replace(/^\.\//, ""));
    }
  }, () => {});
  walkXml(indexXml ?? "", ({ name, attributes, kind }) => {
    const path = name === options.item && kind !== "close" ? targets.get(xmlAttribute(attributes, "\\w+:id") ?? "") : undefined;
    if (path && options.pattern.test(path) && unread.delete(path)) {
      parts.push({ path, name: xmlAttribute(attributes, "name") });
    }
  }, () => {});

  if (parts.length > 0) {
    return { parts, indexXml };
  }

  const found = zip.paths.filter((path) => options.pattern.test(path)).sort((a, b) => numberIn(a) - numberIn(b));
  return { parts: found.map((path): { path: string; name?: string } => ({ path })), indexXml };
}

export async function readSpreadsheetText(zip: OfficeZip) {
  const { parts, indexXml } = await readOrderedParts(zip, {
    index: "xl/workbook.xml",
    item: "sheet",
    pattern: /^xl\/worksheets\/[^/]+\.xml$/i,
  });
  const sharedStrings = readSharedStrings(await zip.text("xl/sharedStrings.xml"));
  const formats = readCellFormats(await zip.text("xl/styles.xml"));
  const sheets: string[] = [];
  let date1904 = false;
  let room = MAX_SHEET_CHARS;

  walkXml(indexXml ?? "", ({ name, attributes }) => {
    if (name === "workbookPr") date1904 ||= /^(?:1|true)$/.test(xmlAttribute(attributes, "date1904") ?? "");
  }, () => {});

  for (const [index, part] of parts.entries()) {
    const body = readSheet((await zip.text(part.path)) ?? "", sharedStrings, formats, date1904, room);
    room -= body.length;
    if (body) sheets.push(`[Sheet ${index + 1}${part.name ? `: ${part.name}` : ""}]\n${body}`);
  }

  return sheets.join("\n\n");
}
