import JSZip from "jszip";

/** 올린 문서 때문에 생긴 오류. 문구를 그대로 화면에 보여도 된다. */
export class UploadedFileError extends Error {}

const MAX_ENTRIES = 5_000;
const MAX_ENTRY_BYTES = 40 * 1024 * 1024;
const MAX_TOTAL_BYTES = 120 * 1024 * 1024;

const tooLarge = () => new UploadedFileError("압축을 풀면 크기가 지나치게 커지는 파일이라 읽지 않았습니다.");

/** 파일에 적힌, 풀었을 때의 크기. JSZip이 밖으로 내놓지 않는 값이라 없으면 0으로 보고 실제로 풀며 센다. */
function declaredBytes(file: JSZip.JSZipObject) {
  return (file as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
}

/** ZIP 끝부분에 적힌 항목 수. 항목을 모두 읽기 전에 걸러 내려고 본다. */
function declaredEntryCount(buffer: Buffer) {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  return end >= 0 && end + 12 <= buffer.length ? buffer.readUInt16LE(end + 10) : 0;
}

export interface OfficeZip {
  paths: string[];
  /** 없는 항목이면 null. 풀어 낸 크기가 한도를 넘으면 도중에 멈춘다. */
  text: (path: string) => Promise<string | null>;
}

export async function openOfficeZip(buffer: Buffer, formatName: string): Promise<OfficeZip> {
  if (buffer.subarray(0, 8).equals(Buffer.from("d0cf11e0a1b11ae1", "hex"))) {
    throw new UploadedFileError(
      `암호가 걸려 있거나 옛 형식으로 저장된 파일입니다. 암호를 풀고 ${formatName} 형식으로 다시 저장해 주세요.`,
    );
  }

  if (buffer.length < 4 || buffer.readUInt16LE(0) !== 0x4b50) {
    throw new UploadedFileError(`${formatName} 파일이 아니거나 내용이 깨져 있습니다. 원본을 열어 다시 저장해 주세요.`);
  }

  const tooMany = "파일 안에 든 항목이 너무 많아 읽지 않았습니다. 필요한 부분만 새 문서로 저장해 주세요.";

  if (declaredEntryCount(buffer) > MAX_ENTRIES) {
    throw new UploadedFileError(tooMany);
  }

  let zip: JSZip;

  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new UploadedFileError(`${formatName} 파일을 열지 못했습니다. 파일이 중간에 끊겼는지 확인하고 다시 저장해 주세요.`);
  }

  const paths = Object.keys(zip.files);

  if (paths.length > MAX_ENTRIES) {
    throw new UploadedFileError(tooMany);
  }

  let totalBytes = 0;

  const text = (path: string) => {
    const file = zip.file(path);

    if (!file) {
      return Promise.resolve(null);
    }

    const declared = declaredBytes(file);

    if (declared > MAX_ENTRY_BYTES || totalBytes + declared > MAX_TOTAL_BYTES) {
      return Promise.reject(tooLarge());
    }

    return new Promise<string>((resolve, reject) => {
      // 적힌 크기는 속일 수 있으므로 실제로 풀려 나온 크기를 센다.
      const stream = file.nodeStream();
      const chunks: Buffer[] = [];
      let entryBytes = 0;

      stream.on("data", (chunk: Buffer) => {
        entryBytes += chunk.length;
        totalBytes += chunk.length;

        if (entryBytes > MAX_ENTRY_BYTES || totalBytes > MAX_TOTAL_BYTES) {
          stream.pause();
          chunks.length = 0;
          reject(tooLarge());
          return;
        }

        chunks.push(chunk);
      });
      stream.on("error", () => reject(new UploadedFileError(`${formatName} 파일 일부가 깨져 읽지 못했습니다.`)));
      stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf8").replace(/^\uFEFF/, "")));
    });
  };

  return { paths, text };
}
