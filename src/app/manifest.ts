import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gym Pro",
    short_name: "Gym Pro",
    description: "Coaching sportif : programmes hebdomadaires et suivi des charges.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f4f1",
    theme_color: "#1d4ed8",
    // shortcut: SVG icon only; add 192/512 PNGs if an install prompt or iOS home screen needs them.
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
