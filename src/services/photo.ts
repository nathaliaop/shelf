import { t } from "@/i18n";
import { ReadableError } from "@/i18n/errors";

/** Covers live inside the shelf itself, so they are kept small. */
const LONGEST = 540;

export const fitted = (width: number, height: number): { width: number; height: number } => {
  const scale = Math.min(1, LONGEST / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
};

/** A photo from this device, made small enough to travel with the title and its backups. */
export async function readPhoto(file: File): Promise<string> {
  let photo: ImageBitmap;
  try {
    photo = await createImageBitmap(file);
  } catch {
    throw new ReadableError(t().detail.notPhoto);
  }
  const canvas = Object.assign(document.createElement("canvas"), fitted(photo.width, photo.height));
  const paper = canvas.getContext("2d");
  if (!paper) throw new ReadableError(t().detail.notPhoto);
  paper.fillStyle = "#fff";
  paper.fillRect(0, 0, canvas.width, canvas.height);
  paper.drawImage(photo, 0, 0, canvas.width, canvas.height);
  photo.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}
