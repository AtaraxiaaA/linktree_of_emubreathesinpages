import "server-only";
import { query } from "./db";

const MAX_BYTES = 1_000_000;

/** Goes by the file's own first bytes, not by what the upload claims to be. */
function detectMime(data: Buffer): string | null {
  if (data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "image/png";
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export type DecodedImage = { mime: string; data: Buffer };

export function decodeImage(dataUrl: string): DecodedImage | null {
  const base64 = /^data:image\/[a-z.+-]+;base64,(.+)$/s.exec(dataUrl)?.[1];
  if (!base64) return null;
  const data = Buffer.from(base64, "base64");
  const mime = detectMime(data);
  return mime && data.length <= MAX_BYTES ? { mime, data } : null;
}

export async function storeImage({ mime, data }: DecodedImage) {
  const [row] = await query<{ id: string }>("insert into images (mime, data) values ($1, $2) returning id", [mime, data]);
  return row!.id;
}

export async function deleteImage(id: string | null | undefined) {
  if (id) await query("delete from images where id = $1", [id]);
}
