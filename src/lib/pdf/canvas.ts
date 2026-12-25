import {
  clip,
  degrees,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  type PDFDocument,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from "pdf-lib";

import { readDataUrl } from "@/lib/image-size";
import { formatChartValue, getChartRange } from "@/lib/slide-design-quality";
import { LINE_HEIGHT, wrapText, type MeasureText } from "@/lib/text-fit";
import type { ChartSpec } from "@/types";

const POINTS = 72;

interface Paint {
  color?: string;
  transparency?: number;
}

interface ShapeOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  rotate?: number;
  rectRadius?: number;
  fill?: Paint;
  line?: Paint & { width?: number };
}

export interface TextOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  fontSize: number;
  color: string;
  lineSpacing?: number;
  bold?: boolean;
  align?: "left" | "center" | "right";
  valign?: "top" | "middle" | "bottom";
  transparency?: number;
}

interface ChartOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  chartColors: string[];
  dataLabelColor: string;
  legendColor: string;
  catAxisLabelColor: string;
  valGridLine: { color: string };
}

interface ImageOptions {
  data: string;
  x: number;
  y: number;
  sizing: { w: number; h: number };
}

export interface PdfFonts {
  regular: PDFFont;
  bold: PDFFont;
}

function toRgb(hex: string) {
  const at = (index: number) => parseInt(hex.slice(index, index + 2), 16) / 255;
  return rgb(at(0), at(2), at(4));
}

const opacityOf = (paint?: Paint) => 1 - (paint?.transparency ?? 0) / 100;

/** 글자마다 폭을 한 번만 재서 기억한다. */
export function createMeasure(fonts: PdfFonts): MeasureText {
  const cache = { regular: new Map<string, number>(), bold: new Map<string, number>() };

  return (text, size, bold) => {
    const weight = bold ? "bold" : "regular";
    let width = 0;

    for (const char of text) {
      let unit = cache[weight].get(char);
      if (unit === undefined) {
        unit = fonts[weight].widthOfTextAtSize(char, 1000) / 1000;
        cache[weight].set(char, unit);
      }
      width += unit;
    }

    return width * size;
  };
}

/** 데크 하나를 그리는 동안 글꼴 폭과 그림을 함께 쓴다. */
export class PdfDeck {
  readonly pdf: PDFDocument;
  readonly fonts: PdfFonts;
  readonly measure: MeasureText;
  private images = new Map<string, Promise<PDFImage | null>>();

  constructor(pdf: PDFDocument, fonts: PdfFonts) {
    this.pdf = pdf;
    this.fonts = fonts;
    this.measure = createMeasure(fonts);
  }

  image(dataUrl: string) {
    let image = this.images.get(dataUrl);

    if (!image) {
      image = this.embed(dataUrl).catch(() => null);
      this.images.set(dataUrl, image);
    }

    return image;
  }

  private async embed(dataUrl: string) {
    const source = readDataUrl(dataUrl);

    if (!source) return null;

    // pdf-lib은 Buffer의 시작 위치를 보지 않아 작은 그림을 못 읽는다. 새 배열로 옮겨 넘긴다.
    const bytes = new Uint8Array(source.bytes);
    if (source.info.type === "png") return this.pdf.embedPng(bytes);
    if (source.info.type === "jpeg") return this.pdf.embedJpg(bytes);
    return null;
  }
}

/**
 * pptxgenjs 슬라이드와 같은 방식으로 불러 쓰는 PDF 화판.
 * PPTX 배치 코드를 그대로 받아 그리므로 두 파일의 글자 위치와 순서가 같다. 좌표 단위는 인치다.
 */
export class PdfSlideCanvas {
  background: { color?: string } = {};
  slideNumber?: TextOptions;
  private readonly deck: PdfDeck;
  private readonly page: PDFPage;
  private readonly number: number;
  private readonly size: { width: number; height: number };
  private readonly bottom: number;
  private steps: Array<() => void | Promise<void>> = [];

  /** bottom은 슬라이드 아래에 둘 노트 자리의 높이(포인트) */
  constructor(deck: PdfDeck, page: PDFPage, number: number, size: { width: number; height: number }, bottom = 0) {
    this.deck = deck;
    this.page = page;
    this.number = number;
    this.size = size;
    this.bottom = bottom;
  }

  private top(y: number) {
    return this.bottom + (this.size.height - y) * POINTS;
  }

  addText(text: string, options: unknown) {
    this.steps.push(() => this.drawText(text, options as TextOptions));
    return this;
  }

  addShape(kind: string, options: unknown) {
    this.steps.push(() => this.drawShape(kind, options as ShapeOptions));
    return this;
  }

  addImage(options: unknown) {
    this.steps.push(() => this.drawImage(options as ImageOptions));
    return this;
  }

  addChart(kind: unknown, data: unknown, options: unknown) {
    this.steps.push(() =>
      this.drawChart(kind as ChartSpec["chartType"], (data as ChartSpec[])[0], options as ChartOptions),
    );
    return this;
  }

  async flush(baseColor: string) {
    const area = { x: 0, y: this.bottom, width: this.size.width * POINTS, height: this.size.height * POINTS };
    this.page.drawRectangle({ ...area, color: toRgb(this.background.color ?? baseColor) });

    // 테마 장식이 슬라이드 아래 노트 자리로 삐져나가지 않게 잘라 낸다.
    this.page.pushOperators(pushGraphicsState(), rectangle(area.x, area.y, area.width, area.height), clip(), endPath());
    for (const step of this.steps) await step();
    if (this.slideNumber) this.drawText(String(this.number), this.slideNumber);
    this.page.pushOperators(popGraphicsState());
  }

  private drawText(text: string, options: TextOptions) {
    const { bold = false } = options;
    const width = options.w * POINTS;
    const ratio = options.lineSpacing ? options.lineSpacing / options.fontSize : LINE_HEIGHT;
    let size = options.fontSize;
    let lines = wrapText(text, size, width, bold, this.deck.measure);

    // 배치는 맑은 고딕 폭으로 계산한다. 실제로 넣은 글꼴이 더 넓어 줄이 늘면 칸에 맞게 줄인다.
    while (size > 6 && lines.length > 1 && lines.length * size * ratio > options.h * POINTS + 1) {
      size -= 0.5;
      lines = wrapText(text, size, width, bold, this.deck.measure);
    }

    const lineHeight = size * ratio;
    const spare = options.h * POINTS - lines.length * lineHeight;
    const offset = options.valign === "middle" ? spare / 2 : options.valign === "bottom" ? spare : 0;
    let y = this.top(options.y) - offset - (lineHeight - size) / 2 - size * 0.86;

    for (const line of lines) {
      const gap = width - this.deck.measure(line, size, bold);
      const indent = options.align === "center" ? gap / 2 : options.align === "right" ? gap : 0;

      if (line) {
        this.page.drawText(line, {
          x: options.x * POINTS + indent,
          y,
          size,
          font: bold ? this.deck.fonts.bold : this.deck.fonts.regular,
          color: toRgb(options.color),
          opacity: opacityOf(options),
        });
      }
      y -= lineHeight;
    }
  }

  private drawShape(kind: string, { x, y, w, h, rotate = 0, rectRadius = 0, fill, line }: ShapeOptions) {
    const width = w * POINTS;
    const height = h * POINTS;
    const stroke = line?.color && opacityOf(line) > 0
      ? { borderColor: toRgb(line.color), borderWidth: line.width ?? 1, borderOpacity: opacityOf(line) }
      : {};

    if (kind === "line") {
      this.page.drawLine({
        start: { x: x * POINTS, y: this.top(y) },
        end: { x: (x + w) * POINTS, y: this.top(y + h) },
        thickness: line?.width ?? 1,
        color: toRgb(line?.color ?? "000000"),
        opacity: opacityOf(line),
      });
      return;
    }

    const paint = { ...(fill?.color ? { color: toRgb(fill.color), opacity: opacityOf(fill) } : {}), ...stroke };

    if (kind === "ellipse") {
      this.page.drawEllipse({
        x: x * POINTS + width / 2,
        y: this.top(y) - height / 2,
        xScale: width / 2,
        yScale: height / 2,
        ...paint,
      });
      return;
    }

    const r = kind === "roundRect" ? Math.min(rectRadius * POINTS, width / 2, height / 2) : 0;
    const path = r
      ? `M${r},0 H${width - r} Q${width},0 ${width},${r} V${height - r} Q${width},${height} ${width - r},${height} H${r} Q0,${height} 0,${height - r} V${r} Q0,0 ${r},0 Z`
      : `M0,0 H${width} V${height} H0 Z`;
    // PowerPoint는 도형 한가운데를 축으로 시계 방향으로 돌리고, pdf-lib은 왼쪽 위를 축으로 반대로 돌린다.
    const angle = (-rotate * Math.PI) / 180;
    const cx = x * POINTS + width / 2;
    const cy = this.top(y) - height / 2;

    this.page.drawSvgPath(path, {
      x: cx + (-width / 2) * Math.cos(angle) - (height / 2) * Math.sin(angle),
      y: cy + (-width / 2) * Math.sin(angle) + (height / 2) * Math.cos(angle),
      rotate: degrees(-rotate),
      ...paint,
    });
  }

  private async drawImage({ data, x, y, sizing }: ImageOptions) {
    const image = await this.deck.image(data);
    const width = sizing.w * POINTS;
    const height = sizing.h * POINTS;
    const left = x * POINTS;
    const low = this.top(y) - height;

    if (!image) {
      this.drawShape("rect", { x, y, w: sizing.w, h: sizing.h, fill: { color: "E2E8F0" } });
      this.drawText("이 그림은 PDF에 넣지 못했습니다. PNG나 JPG로 바꿔 다시 넣어 주세요.", {
        x: x + 0.2, y, w: Math.max(0.5, sizing.w - 0.4), h: sizing.h, fontSize: 11, color: "475569", align: "center", valign: "middle",
      });
      return;
    }

    const scale = Math.max(width / image.width, height / image.height);
    const drawn = { width: image.width * scale, height: image.height * scale };

    this.page.pushOperators(pushGraphicsState(), rectangle(left, low, width, height), clip(), endPath());
    this.page.drawImage(image, { x: left + (width - drawn.width) / 2, y: low + (height - drawn.height) / 2, ...drawn });
    this.page.pushOperators(popGraphicsState());
  }

  private drawChart(kind: ChartSpec["chartType"], chart: ChartSpec, options: ChartOptions) {
    if (kind === "pie" || kind === "doughnut") this.drawRound(kind, chart, options);
    else this.drawBars(kind, chart, options);
  }

  private drawBars(kind: ChartSpec["chartType"], { labels, values, unit }: ChartSpec, options: ChartOptions) {
    const step = options.w / labels.length;
    const size = labels.length > 14 ? 8 : 11;
    const textW = Math.max(step * 0.94, 0.2);
    const labelLines = Math.max(...labels.map((label) => wrapText(label, size, textW * POINTS, false, this.deck.measure).length));
    const labelH = Math.min((labelLines * size * LINE_HEIGHT) / POINTS, options.h * 0.4);
    const labelSize = Math.min(size, (labelH * POINTS) / labelLines / LINE_HEIGHT);
    const valueH = 0.24;
    const { min, max } = getChartRange(values);
    const plot = { y: options.y + valueH, h: options.h - labelH - 0.1 - valueH * (min < 0 ? 2 : 1) };
    const at = (value: number) => plot.y + plot.h * (1 - (value - min) / (max - min || 1));
    const zero = at(0);
    const points = values.map((value, index) => ({ x: options.x + step * (index + 0.5), y: at(value) }));

    this.drawShape("line", { x: options.x, y: zero, w: options.w, h: 0, line: { color: options.valGridLine.color, width: 1 } });

    if (kind === "line") {
      points.slice(1).forEach((point, index) => {
        this.page.drawLine({
          start: { x: points[index].x * POINTS, y: this.top(points[index].y) },
          end: { x: point.x * POINTS, y: this.top(point.y) },
          thickness: 2.25,
          color: toRgb(options.chartColors[0]),
        });
      });
    }

    points.forEach((point, index) => {
      const color = options.chartColors[kind === "line" ? 0 : index % options.chartColors.length];

      if (kind === "line") {
        this.drawShape("ellipse", { x: point.x - 0.05, y: point.y - 0.05, w: 0.1, h: 0.1, fill: { color } });
      } else {
        const w = Math.min(step * 0.6, 1.4);
        this.drawShape("rect", { x: point.x - w / 2, y: Math.min(point.y, zero), w, h: Math.max(Math.abs(zero - point.y), 0.01), fill: { color } });
      }

      const value = formatChartValue(values[index], unit);
      const valueSize = Math.min(labels.length > 14 ? 8 : 12, (step * POINTS * 0.98) / Math.max(this.deck.measure(value, 1, true), 0.1));
      this.drawText(value, {
        x: point.x - step / 2, y: values[index] < 0 ? point.y + 0.02 : point.y - valueH, w: step, h: valueH - 0.04,
        fontSize: valueSize, color: options.dataLabelColor, bold: true, align: "center", valign: "middle",
      });
      this.drawText(labels[index], {
        x: point.x - textW / 2, y: options.y + options.h - labelH, w: textW, h: labelH,
        fontSize: labelSize, color: options.catAxisLabelColor, align: "center",
      });
    });
  }

  private drawRound(kind: ChartSpec["chartType"], { labels, values, unit }: ChartSpec, options: ChartOptions) {
    const total = values.reduce((sum, value) => sum + Math.max(value, 0), 0);
    const radius = Math.min(options.h, options.w * 0.46) * 0.47;
    const cx = options.x + options.w * 0.27;
    const cy = options.y + options.h / 2;
    const point = (angle: number, r: number) =>
      `${(r * POINTS * Math.sin(angle)).toFixed(3)},${(-r * POINTS * Math.cos(angle)).toFixed(3)}`;
    let angle = 0;

    values.forEach((value, index) => {
      const share = total > 0 ? Math.max(value, 0) / total : 0;
      if (share === 0) return;
      // 한 조각이 전체면 호의 시작과 끝이 같아져 그려지지 않으므로 아주 조금 덜 돈다.
      const next = angle + Math.min(share, 0.99999) * Math.PI * 2;
      const large = next - angle > Math.PI ? 1 : 0;
      const outer = radius * POINTS;
      const hole = kind === "doughnut" ? radius * 0.55 : 0;
      const path = hole
        ? `M${point(angle, radius)} A${outer},${outer} 0 ${large} 1 ${point(next, radius)} L${point(next, hole)} A${hole * POINTS},${hole * POINTS} 0 ${large} 0 ${point(angle, hole)} Z`
        : `M0,0 L${point(angle, radius)} A${outer},${outer} 0 ${large} 1 ${point(next, radius)} Z`;

      this.page.drawSvgPath(path, {
        x: cx * POINTS,
        y: this.top(cy),
        color: toRgb(options.chartColors[index % options.chartColors.length]),
      });
      angle = next;
    });

    const columns = labels.length > 12 ? 2 : 1;
    const rows = Math.ceil(labels.length / columns);
    const left = options.x + options.w * 0.54;
    const columnW = (options.x + options.w - left) / columns;
    const rowH = Math.min(0.5, options.h / rows);
    const texts = labels.map((label, index) => `${label}  ${formatChartValue(values[index], unit)}`);
    const textBox = { w: columnW - 0.4, h: rowH * 0.96 };
    let size = 14;
    while (
      size > 6 &&
      texts.some((text) => wrapText(text, size, textBox.w * POINTS, false, this.deck.measure).length * size * LINE_HEIGHT > textBox.h * POINTS)
    ) size -= 0.5;

    texts.forEach((text, index) => {
      const x = left + Math.floor(index / rows) * columnW;
      const y = cy - (rowH * rows) / 2 + (index % rows) * rowH;

      this.drawShape("rect", { x, y: y + rowH / 2 - 0.07, w: 0.14, h: 0.14, fill: { color: options.chartColors[index % options.chartColors.length] } });
      this.drawText(text, { x: x + 0.26, y, w: textBox.w, h: rowH, fontSize: size, color: options.legendColor, valign: "middle" });
    });
  }
}
