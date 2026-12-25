// 글자 폭 표. 앱 코드와 따로 만든 측정용 자다. 맑은 고딕과 Pretendard의 hmtx 값에서 옮겼다(단위: em).
const MALGUN_BOLD = { "0": 0.58, " ": 0.352, "!": 0.323, "\"": 0.476, "#": 0.608, "%": 0.875, "&": 0.857, "'": 0.282, "(": 0.358, ")": 0.358, "+": 0.719, ",": 0.262, "-": 0.414, ".": 0.262, "/": 0.439, ":": 0.262, "<": 0.719, "=": 0.719, ">": 0.719, "?": 0.452, A: 0.704, B: 0.637, C: 0.639, D: 0.746, E: 0.539, F: 0.524, G: 0.722, H: 0.77, I: 0.31, J: 0.431, K: 0.645, L: 0.512, M: 0.964, N: 0.798, O: 0.776, P: 0.615, Q: 0.776, R: 0.654, S: 0.566, T: 0.583, U: 0.731, V: 0.671, W: 1.01, X: 0.653, Y: 0.606, Z: 0.611, a: 0.543, b: 0.626, c: 0.487, d: 0.626, e: 0.55, f: 0.373, g: 0.626, h: 0.607, i: 0.274, j: 0.279, k: 0.555, l: 0.274, m: 0.923, n: 0.608, o: 0.62, p: 0.626, q: 0.626, r: 0.394, s: 0.462, t: 0.384, u: 0.608, v: 0.537, w: 0.795, x: 0.539, y: 0.536, z: 0.483, "·": 0.262, "“": 0.472, "”": 0.472, "‘": 0.279, "’": 0.279, "…": 0.882, "±": 0.719 };
const MALGUN_REGULAR = { ...MALGUN_BOLD, "0": 0.551, "%": 0.836, ",": 0.219, ".": 0.219, ":": 0.219, "·": 0.219, "(": 0.305, ")": 0.305 };

export const PROFILES = {
  malgun: { hangul: 1.0, lineHeight: 1.33, bold: MALGUN_BOLD, regular: MALGUN_REGULAR },
  pretendard: { hangul: 0.864, lineHeight: 1.193, scale: 0.98, bold: { ...MALGUN_BOLD, "0": 0.64, " ": 0.23 }, regular: { ...MALGUN_REGULAR, "0": 0.6, " ": 0.251 } },
};

export function charWidth(char, profile, bold) {
  const table = bold ? profile.bold : profile.regular;
  if (char >= "0" && char <= "9") return table["0"];
  if (table[char] !== undefined) return table[char];
  return char.codePointAt(0) < 0x250 ? 0.62 : profile.hangul;
}

export function textWidth(text, size, profile, bold) {
  let sum = 0;
  for (const char of text) sum += charWidth(char, profile, bold);
  return sum * size;
}

/** 띄어쓰기에서 줄을 바꾸고, 한 단어가 줄보다 길면 글자에서 자른다. */
export function wrap(text, size, maxWidth, profile, bold) {
  const lines = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/(?<= )/)) {
      if (textWidth((line + word).trimEnd(), size, profile, bold) <= maxWidth) {
        line += word;
        continue;
      }
      if (line.trim()) lines.push(line.trimEnd());
      line = "";
      let rest = word;
      while (textWidth(rest.trimEnd(), size, profile, bold) > maxWidth) {
        let cut = 1;
        while (cut < rest.length && textWidth(rest.slice(0, cut + 1), size, profile, bold) <= maxWidth) cut += 1;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
        if (!rest) break;
      }
      line = rest;
    }
    lines.push(line.trimEnd());
  }
  return lines;
}
