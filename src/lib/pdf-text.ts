import { Worker } from "node:worker_threads";

import { UploadedFileError } from "@/lib/safe-zip";

const MAX_MEMORY_BYTES = 1024 * 1024 * 1024;
const MAX_HEAP_MB = 768;
const TIMEOUT_MS = 60_000;
const CHECK_MS = 50;

// pdfjs는 서버 묶음에 넣으면 개발 서버에서 열리지 않으므로, 코드를 글로 넘겨 실행할 때 불러온다.
const workerCode = `
  const { parentPort, workerData } = require("node:worker_threads");
  import("pdf-parse").then(async ({ PDFParse }) => {
    const parser = new PDFParse({ data: workerData });
    try {
      const { pages, text } = await parser.getText();
      parentPort.postMessage({ text: pages.map((page) => "[Page " + page.num + "]\\n" + page.text).join("\\n\\n") || text });
    } finally {
      await parser.destroy();
    }
  }).catch((error) => parentPort.postMessage({ error: String(error) }));
`;

/** PDF의 글을 따로 띄운 스레드에서 읽는다. 풀면 지나치게 커지는 파일이 와도 그 스레드만 끊고 서버는 살린다. */
export async function readPdfText(buffer: Buffer): Promise<string> {
  const worker = new Worker(workerCode, {
    eval: true,
    execArgv: [],
    resourceLimits: { maxOldGenerationSizeMb: MAX_HEAP_MB },
    workerData: new Uint8Array(buffer),
  });
  const memoryBefore = process.memoryUsage.rss();
  const startedAt = Date.now();
  let watch: NodeJS.Timeout | undefined;

  try {
    return await new Promise<string>((resolve, reject) => {
      const tooHeavy = () =>
        reject(new UploadedFileError("압축을 풀면 크기가 지나치게 커지거나 읽는 데 너무 오래 걸리는 PDF라 멈췄습니다. 필요한 쪽만 따로 저장해 올려 주세요."));

      watch = setInterval(() => {
        if (process.memoryUsage.rss() - memoryBefore > MAX_MEMORY_BYTES || Date.now() - startedAt > TIMEOUT_MS) {
          tooHeavy();
        }
      }, CHECK_MS);
      worker.on("message", (message: { text?: string; error?: string }) => {
        if (message.error === undefined) {
          resolve(message.text ?? "");
          return;
        }

        reject(
          new UploadedFileError(
            /password/i.test(message.error)
              ? "암호가 걸린 PDF입니다. 암호를 푼 파일로 다시 올려 주세요."
              : "PDF를 열지 못했습니다. 파일이 깨졌거나 중간에 끊겼는지 확인해 주세요.",
          ),
        );
      });
      // 스레드가 스스로 끝나는 경우는 메모리 한도를 넘었을 때다.
      worker.on("error", tooHeavy);
      worker.on("exit", tooHeavy);
    });
  } finally {
    clearInterval(watch);
    await worker.terminate();
  }
}
