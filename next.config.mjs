// next.config.mjs
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Paquete SEO 2 (2026-10-21): AVIF primero (más liviano), WebP de respaldo.
  // Las imágenes pasan por el optimizador vía lib/imagen (getImageProps).
  images: {
    // En dev solo WebP: el codificador AVIF local (Windows) se cuelga con
    // algunas imágenes y deja huecos. En Vercel no pasa.
    formats: process.env.NODE_ENV === "development" ? ["image/webp"] : ["image/avif", "image/webp"],
    // Cartas de /lectura (URLs firmadas del bucket tarot-assets): se piden al
    // optimizador al tamaño en pantalla en vez del JPG original (~170 KB c/u).
    // Auditoría UX 2026-10-30 (L1). Solo ese bucket y solo URLs firmadas.
    remotePatterns: [
      { protocol: "https", hostname: "bckbpixlaxfxafhvlpbt.supabase.co", pathname: "/storage/v1/object/sign/tarot-assets/**" },
    ],
  },
  experimental: {
    typedRoutes: true,
    // PDF de la carta astral (2026-12-11): Chrome sin pantalla en el servidor.
    // Se cargan desde node_modules (no se empaquetan) y el binario comprimido
    // de @sparticuz/chromium tiene que viajar con las funciones que lo usan.
    serverComponentsExternalPackages: ["puppeteer-core", "@sparticuz/chromium"],
    outputFileTracingIncludes: {
      "/carta-astral/lectura/[token]/pdf": ["./node_modules/@sparticuz/chromium/bin/**"],
      "/api/admin/carta-astral/cartas": ["./node_modules/@sparticuz/chromium/bin/**"],
    },
  },
  // Horóscopo deshabilitado por ahora (2026-10-18): sus PÁGINAS redirigen a
  // la home. Temporales (307) para poder reactivarlo sin que los buscadores
  // lo den por definitivo. No se tocan APIs ni webhooks (/api/iniciar-checkout,
  // /api/webhook-mp, /update-suscriptor): siguen funcionando para cualquier
  // suscripción existente.
  // Indexación (Paquete SEO 1, 2026-10-21). Páginas transaccionales y
  // privadas fuera del índice con X-Robots-Tag, en un solo lugar y sin tocar
  // los flujos. NO se bloquean en robots.txt (Google tiene que poder leer
  // este header). /lectura y /opinion ya declaran noindex en su metadata.
  async headers() {
    return [
      { source: "/tarot/checkout", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
      { source: "/tarot/gracias", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/tarot/estado", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/admin", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/pdf/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] },
      { source: "/carta-astral/lectura/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] },
      { source: "/carta-astral/imprimir/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] },
    ];
  },
  async redirects() {
    return [
      { source: "/horoscopo", destination: "/", permanent: false },
      { source: "/horoscopo/:path*", destination: "/", permanent: false },
      { source: "/checkout", destination: "/", permanent: false },
      { source: "/gracias", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
