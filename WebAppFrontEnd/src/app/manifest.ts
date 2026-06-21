import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Enlaye AI Risk Assistant",
    short_name: "Enlaye",
    description: "Web application for Enlaye AI Risk Assistant",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#004D7F",
    theme_color: "#004D7F",
    icons: [
      {
        src: "/icons/pwa-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/pwa-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
