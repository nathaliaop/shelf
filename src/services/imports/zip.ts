export interface TextFile {
  name: string;
  text: string;
}

const END = 0x06054b50;
const ENTRY = 0x02014b50;

async function inflate(bytes: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
}

/** The tables and notes inside a zip. The browser already knows how to unpack each one; this only finds them. */
async function unzip(buffer: ArrayBuffer): Promise<TextFile[]> {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== END) end--;
  if (end < 0) return [];
  const files: TextFile[] = [];
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0 && at + 46 <= buffer.byteLength && view.getUint32(at, true) === ENTRY; left--) {
    const [method, size, nameSize] = [view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint16(at + 28, true)];
    const local = view.getUint32(at + 42, true);
    if (at + 46 + nameSize > buffer.byteLength) break;
    const name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameSize));
    at += 46 + nameSize + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    if (!/\.(csv|md)$/i.test(name) || name.startsWith("__MACOSX") || (method !== 0 && method !== 8)) continue;
    if (local + 30 > buffer.byteLength) continue;
    const from = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (from + size > buffer.byteLength) continue;
    const packed = new Uint8Array(buffer, from, size);
    files.push({ name, text: new TextDecoder().decode(method === 0 ? packed : await inflate(packed)) });
  }
  return files;
}

/** Whatever was dropped, as text: loose files as they are, and zips opened. */
export async function readTexts(files: File[]): Promise<TextFile[]> {
  const read = await Promise.all(
    files.map(async (file) => {
      const buffer = await file.arrayBuffer();
      const zipped = buffer.byteLength > 22 && new DataView(buffer).getUint16(0, true) === 0x4b50;
      return zipped ? unzip(buffer) : [{ name: file.name, text: new TextDecoder().decode(buffer) }];
    }),
  );
  return read.flat();
}
