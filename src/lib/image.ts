// shortcut: images live in Firestore as JPEG data URLs to avoid needing Firebase Storage (Blaze plan); move to Storage when uploads grow.

// Square avatar, center-cropped (~30 KB).
export async function resizePhoto(file: File, size = 256): Promise<string> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  return draw(image, size, size, (image.width - side) / 2, (image.height - side) / 2, side, side);
}

// Keeps the aspect ratio so a document photo (InBody printout) stays readable (~150-300 KB).
export async function shrinkImage(file: File, maxSide = 1200): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  return draw(image, Math.round(image.width * scale), Math.round(image.height * scale), 0, 0, image.width, image.height, 0.7);
}

function draw(image: ImageBitmap, w: number, h: number, sx: number, sy: number, sw: number, sh: number, quality = 0.8) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(image, sx, sy, sw, sh, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", quality);
}
