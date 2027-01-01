/**
 * 칸 안에 글자가 들어가는 크기를 계산한다.
 * PowerPoint는 파일을 처음 열 때 글자를 줄여 주지 않으므로, 내보내기 전에 크기를 정해 두어야 한다.
 * 받는 사람 PC에 글꼴이 없으면 맑은 고딕으로 바뀐다. 그래서 폭이 가장 넓은 맑은 고딕 기준으로 잰다.
 */

/** 글자 폭(단위: em). 표에 없는 라틴 문자는 0.62, 나머지는 1로 본다. */
const WIDTHS: Record<string, number> = {
  " ": 0.36, "!": 0.33, '"': 0.48, "#": 0.61, "%": 0.88, "&": 0.86, "'": 0.29, "(": 0.36, ")": 0.36,
  "+": 0.72, ",": 0.27, "-": 0.42, ".": 0.27, "/": 0.44, ":": 0.27, ";": 0.27, "?": 0.46, "~": 0.72,
  A: 0.71, C: 0.64, D: 0.75, E: 0.54, F: 0.53, G: 0.73, H: 0.77, I: 0.32, J: 0.44, K: 0.65, L: 0.52,
  M: 0.97, N: 0.8, O: 0.78, Q: 0.78, R: 0.66, S: 0.57, U: 0.74, V: 0.68, W: 1.02, X: 0.66,
  a: 0.55, c: 0.49, e: 0.55, f: 0.38, i: 0.28, j: 0.28, k: 0.56, l: 0.28, m: 0.93, r: 0.4, s: 0.47,
  t: 0.39, v: 0.54, w: 0.8, x: 0.54, y: 0.54, z: 0.49, "·": 0.27, "“": 0.48, "”": 0.48, "‘": 0.29, "’": 0.29,
};
const DIGIT_WIDTH = 0.64;

export type MeasureText = (text: string, size: number, bold: boolean) => number;

function characterWidth(char: string) {
  if (char >= "0" && char <= "9") return DIGIT_WIDTH;
  return WIDTHS[char] ?? (char.codePointAt(0)! < 0x250 ? 0.63 : 1);
}

export const measureText: MeasureText = (text, size) => {
  let em = 0;

  for (const char of text) em += characterWidth(char);

  return em * size;
};

/** 띄어쓰기에서 줄을 바꾼다. 한 단어가 한 줄보다 길 때만 단어 가운데를 자른다. */
export function wrapText(
  text: string,
  size: number,
  width: number,
  bold = false,
  measure: MeasureText = measureText,
): string[] {
  return wrapMeasured(text, size, width, bold, measure);
}

function wrapMeasured(
  text: string,
  size: number,
  width: number,
  bold: boolean,
  measure: MeasureText,
  widths?: Map<string, number>,
): string[] {
  const fits = (value: string) => {
    const trimmed = value.trimEnd();
    if (!widths) return measure(trimmed, size, bold) <= width;
    let em = widths.get(trimmed);
    if (em === undefined) {
      em = measureText(trimmed, 1, bold);
      widths.set(trimmed, em);
    }
    return em * size <= width;
  };

  return text.split(/\r?\n/).flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";

    for (const word of paragraph.split(/(?<= )/)) {
      if (fits(line + word)) {
        line += word;
        continue;
      }

      if (line.trim()) lines.push(line.trimEnd());
      line = word;

      // 기본 폭은 글자별로 더할 수 있어 긴 주소도 한 번만 훑는다.
      // PDF 실측 함수는 글자 조합에 따라 폭이 달라지므로 아래의 원래 측정 방식을 쓴다.
      if (measure === measureText && size >= 0 && width >= 0) {
        if (fits(word)) continue;
        line = "";
        let em = 0;
        let visible = 0;
        for (const char of word) {
          const advance = characterWidth(char);
          const space = !char.trim();
          if (line && (space ? visible : em + advance) * size > width) {
            lines.push(line);
            line = "";
            em = visible = 0;
          }
          line += char;
          em += advance;
          if (!space) visible = em;
        }
        continue;
      }

      while (!fits(line)) {
        const chars = [...line];
        let count = 1;
        while (count < chars.length - 1 && fits(chars.slice(0, count + 1).join(""))) count += 1;
        if (count >= chars.length) break;
        lines.push(chars.slice(0, count).join(""));
        line = chars.slice(count).join("");
      }
    }

    lines.push(line.trimEnd());
    return lines;
  });
}

/** 줄 간격. 글자 크기의 몇 배를 한 줄로 볼지 정한다. */
export const LINE_HEIGHT = 1.24;

/** 글 높이(포인트) */
export function textHeight(text: string, size: number, width: number, bold = false, lineHeight = LINE_HEIGHT) {
  return wrapText(text, size, width, bold).length * size * lineHeight;
}

interface FitOptions {
  /** 칸 너비와 높이(포인트) */
  width: number;
  height: number;
  max: number;
  min: number;
  bold?: boolean;
  maxLines?: number;
  lineHeight?: number;
}

/** 칸에 들어가는 가장 큰 글자 크기. min에서도 넘치면 6포인트까지 더 줄인다. */
export function fitFontSize(text: string, { width, height, max, min, bold = false, maxLines, lineHeight = LINE_HEIGHT }: FitOptions) {
  // 같은 칸에서 글자 크기를 바꿔 볼 때만 기본 글꼴의 상대 폭을 재사용한다.
  const widths = new Map<string, number>();
  const ok = (size: number, lineLimit?: number) => {
    const lines = wrapMeasured(text, size, width, bold, measureText, widths).length;
    return lines * size * lineHeight <= height && (!lineLimit || lines <= lineLimit);
  };

  for (let size = max; size >= min; size -= 0.5) {
    if (ok(size, maxLines)) return size;
  }

  for (let size = min; size > 6; size -= 0.5) {
    if (ok(size)) return size;
  }

  return 6;
}
