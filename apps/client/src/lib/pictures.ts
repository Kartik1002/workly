// Prepares a profile picture in the browser before the upload.

const PICTURE_SIZE = 256;

/**
 * Crops the middle square of a picture and reduces it to the size the app shows, before it is uploaded. Redrawing
 * also drops hidden data such as the place where a photo was taken.
 */
export async function toProfilePicture(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("This file is not a picture your browser can read.");
  });
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = PICTURE_SIZE;
  canvas.height = PICTURE_SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The picture could not be prepared.");

  // JPEG has no transparency, and transparent areas would become black.
  context.fillStyle = "white";
  context.fillRect(0, 0, PICTURE_SIZE, PICTURE_SIZE);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, PICTURE_SIZE, PICTURE_SIZE);
  image.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture could not be prepared."))), "image/jpeg", 0.9);
  });
}
