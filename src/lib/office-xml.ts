import { UploadedFileError } from "@/lib/safe-zip";

/** 표 안의 표를 읽는 깊이. 겹마다 안쪽 글을 다시 훑으므로 한도가 없으면 작은 파일로도 오래 걸린다. */
const MAX_TABLE_DEPTH = 20;

const namedEntities: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

/** 한 번에 바꾼다. 차례로 바꾸면 "&amp;lt;"가 "<"까지 풀려 원문과 달라진다. */
export function decodeXmlEntities(value: string) {
  return value.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|amp|quot|apos));/gi, (match, hex, decimal, name) => {
    if (name) {
      return namedEntities[String(name).toLowerCase()] ?? match;
    }

    const code = hex ? parseInt(hex, 16) : parseInt(decimal, 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

export interface XmlTag {
  /** 이름공간 접두어를 뺀 이름 */
  name: string;
  attributes: string;
  kind: "open" | "close" | "empty";
}

export function xmlAttribute(attributes: string, name: string) {
  const match = attributes.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`));
  return match ? decodeXmlEntities(match[1] ?? match[2] ?? "") : undefined;
}

/** 태그와 글을 앞에서부터 차례로 넘긴다. 깨진 XML을 만나면 거기까지만 읽는다. */
export function walkXml(xml: string, onTag: (tag: XmlTag) => void, onText: (text: string) => void) {
  let at = 0;

  while (at < xml.length) {
    const open = xml.indexOf("<", at);

    if (open < 0) {
      return;
    }

    if (open > at) {
      onText(decodeXmlEntities(xml.slice(at, open)));
    }

    if (xml.startsWith("<![CDATA[", open)) {
      const end = xml.indexOf("]]>", open);
      if (end < 0) return;
      onText(xml.slice(open + 9, end));
      at = end + 3;
      continue;
    }

    if (xml.startsWith("<!--", open)) {
      const end = xml.indexOf("-->", open);
      if (end < 0) return;
      at = end + 3;
      continue;
    }

    let end = open + 1;
    let quote = "";

    for (; end < xml.length; end += 1) {
      const char = xml[end];
      if (quote) {
        if (char === quote) quote = "";
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === ">") {
        break;
      }
    }

    if (end >= xml.length) {
      return;
    }

    const isClose = xml[open + 1] === "/";
    const isEmpty = xml[end - 1] === "/";
    const body = xml.slice(open + (isClose ? 2 : 1), isEmpty ? end - 1 : end);
    const nameEnd = body.search(/\s/);
    const fullName = nameEnd < 0 ? body : body.slice(0, nameEnd);

    if (!/^[?!]/.test(fullName)) {
      onTag({
        name: fullName.slice(fullName.indexOf(":") + 1),
        attributes: nameEnd < 0 ? "" : body.slice(nameEnd),
        kind: isClose ? "close" : isEmpty ? "empty" : "open",
      });
    }

    at = end + 1;
  }
}

/** 여러 줄인 칸을 한 줄로 잇는다. 정규식으로 하면 긴 빈칸에서 길이의 제곱만큼 느려져 줄로 나눠 잇는다. */
export function joinLines(text: string) {
  return text.split("\n").map((line) => line.trim()).filter(Boolean).join(" ");
}

interface OpenTable {
  rows: string[];
  cells: string[];
  /** 셀을 시작하기 전의 글. 셀이 끝나면 되돌린다. */
  outer: string[];
}

/**
 * Word와 PowerPoint 본문을 문단마다 한 줄, 표는 행마다 한 줄로 바꾼다.
 * 한 문장이 여러 조각(run)으로 나뉘어 저장되므로 조각 사이에는 아무것도 넣지 않는다.
 */
export function readDocumentText(xml: string) {
  let text = "";
  let inText = false;
  let inRun = 0;
  let skipUntil = "";
  let skipDepth = 0;
  const tables: OpenTable[] = [];

  walkXml(
    xml,
    ({ name, attributes, kind }) => {
      if (skipUntil) {
        if (name === skipUntil && kind !== "empty") {
          skipDepth += kind === "open" ? 1 : -1;
          if (skipDepth === 0) skipUntil = "";
        }
        return;
      }

      // Fallback은 앞에 나온 글상자를 옛 프로그램용으로 한 번 더 적은 것이고, 장 번호 필드는 본문이 아니다.
      if (kind === "open" && (name === "Fallback" || (name === "fld" && xmlAttribute(attributes, "type") === "slidenum"))) {
        skipUntil = name;
        skipDepth = 1;
        return;
      }

      const table = tables[tables.length - 1];

      if (name === "t") {
        inText = kind === "open";
      } else if (name === "r") {
        inRun = Math.max(0, inRun + (kind === "open" ? 1 : kind === "close" ? -1 : 0));
      } else if ((name === "br" || name === "cr") && kind !== "close") {
        text += "\n";
      } else if (name === "tab" && kind !== "close" && inRun > 0) {
        text += " ";
      } else if (name === "noBreakHyphen" && kind !== "close") {
        text += "-";
      } else if (name === "p" && kind !== "open") {
        text += "\n";
      } else if (name === "tbl" && kind === "open") {
        if (tables.length >= MAX_TABLE_DEPTH) {
          throw new UploadedFileError(`표가 ${MAX_TABLE_DEPTH}겹 넘게 들어 있어 읽지 않았습니다. 필요한 부분만 새 문서로 저장해 주세요.`);
        }
        tables.push({ rows: [], cells: [], outer: [] });
      } else if (name === "tc" && table) {
        if (kind === "open") {
          table.outer.push(text);
          text = "";
        } else if (kind === "close" && table.outer.length > 0) {
          table.cells.push(joinLines(text));
          text = table.outer.pop() ?? "";
        } else if (kind === "empty") {
          table.cells.push("");
        }
      } else if (name === "tr" && kind === "close" && table) {
        if (table.cells.some(Boolean)) table.rows.push(table.cells.join(" | "));
        table.cells = [];
      } else if (name === "tbl" && kind === "close" && table) {
        tables.pop();
        text += `\n${table.rows.join("\n")}\n`;
      }
    },
    (value) => {
      if (inText && !skipUntil) text += value;
    },
  );

  return text;
}
