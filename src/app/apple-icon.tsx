import { ImageResponse } from "next/og";

// PNG versions of icon.svg: 180 for the iPhone home screen, 192/512 for the install manifest.
const SIZES = [180, 192, 512];

export function generateImageMetadata() {
  return SIZES.map((size) => ({ id: String(size), size: { width: size, height: size }, contentType: "image/png" }));
}

export default async function AppleIcon({ id }: { id: Promise<string> }) {
  const size = Number(await id);
  const u = size / 64; // icon.svg is drawn on a 64x64 grid
  const bar = (x: number, y: number, w: number, h: number, color: string) => (
    <div style={{ position: "absolute", left: x * u, top: y * u, width: w * u, height: h * u, borderRadius: 2 * u, background: color }} />
  );

  // Full-bleed square: iOS and Android apply their own rounded mask.
  return new ImageResponse(
    (
      <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", background: "#1d4ed8" }}>
        {bar(8, 30, 48, 4, "#f3f4f1")}
        {bar(12, 18, 6, 28, "#f3f4f1")}
        {bar(20, 22, 5, 20, "#f2b705")}
        {bar(46, 18, 6, 28, "#f3f4f1")}
        {bar(39, 22, 5, 20, "#f2b705")}
      </div>
    ),
    { width: size, height: size },
  );
}
