import { SITIO } from "@/lib/seo/paginasSeo";

// Datos estructurados (Paquete SEO 2, 2026-10-21). Una sola fuente:
//  - Home: Organization + WebSite (identidad de la marca).
//  - /tarot: Product + Offer — la ÚNICA página que representa el producto.
//    Las landings por tema llevan solo sus migas (jsonLdSeo), para no
//    declarar el mismo producto en 5 URLs.
// Sin AggregateRating ni reviews: no se inventan puntajes (09/12: Search
// Console los marca como "no críticos"; se suman recién cuando haya opiniones
// reales publicadas y visibles en la página). Sin precio
// verificable se omite la oferta (nunca un precio inventado).

const ORG_ID = `${SITIO}/#organizacion`;

export function jsonLdHome() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": ORG_ID,
      name: "Tu Oráculo",
      url: `${SITIO}/`,
      logo: `${SITIO}/img/logo/logo-isotipo.png`,
      // Imagen de la marca (2026-11-11): para que Google y Gemini tengan una
      // miniatura en lugar del ícono genérico.
      image: `${SITIO}/img/whatsapp/og.jpg`,
      email: "hola@tuoraculo.uy",
      areaServed: "UY",
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Tu Oráculo",
      url: `${SITIO}/`,
      inLanguage: "es-UY",
      image: `${SITIO}/img/whatsapp/og.jpg`,
      publisher: { "@id": ORG_ID },
    },
  ];
}

// `pagina` (2026-11-17, G14): páginas por frase dentro de /tarot (ej.
// /tarot/tirada-de-tarot) suman su miga y su url. Sin argumento, igual que antes.
export function jsonLdTarot(precioUYU: number | null, pagina?: { ruta: string; nombre: string }) {
  const url = `${SITIO}${pagina?.ruta ?? "/tarot"}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Tu Oráculo", item: `${SITIO}/` },
        { "@type": "ListItem", position: 2, name: "Tarot", item: `${SITIO}/tarot` },
        ...(pagina ? [{ "@type": "ListItem", position: 3, name: pagina.nombre, item: url }] : []),
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Tarot personalizado — Tu Oráculo",
      description:
        "Tirada de tarot online de 5 cartas para tu consulta: interpretación carta por carta, resumen con audio, mensaje personal, claves prácticas y PDF. Entrega por WhatsApp y email.",
      brand: { "@type": "Brand", name: "Tu Oráculo" },
      image: `${SITIO}/img/whatsapp/og.jpg`,
      url,
      ...(precioUYU !== null && {
        offers: {
          "@type": "Offer",
          price: String(precioUYU),
          priceCurrency: "UYU",
          availability: "https://schema.org/InStock",
          url,
          // 09/12 (aviso de Search Console, "Fichas de comerciantes"): envío y
          // devoluciones, fieles a lo real. La entrega es digital (WhatsApp y
          // email), sin costo y en minutos. Las devoluciones siguen la sección 6
          // de los Términos (5 días hábiles, devolución total por Mercado Pago).
          shippingDetails: {
            "@type": "OfferShippingDetails",
            shippingRate: { "@type": "MonetaryAmount", value: "0", currency: "UYU" },
            shippingDestination: { "@type": "DefinedRegion", addressCountry: "UY" },
            deliveryTime: {
              "@type": "ShippingDeliveryTime",
              handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
              transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
            },
          },
          hasMerchantReturnPolicy: {
            "@type": "MerchantReturnPolicy",
            applicableCountry: "UY",
            returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
            merchantReturnDays: 5,
            returnFees: "https://schema.org/FreeReturn",
            refundType: "https://schema.org/FullRefund",
            merchantReturnLink: `${SITIO}/terminos-del-servicio`,
          },
        },
      }),
    },
  ];
}

/** `<script type="application/ld+json">` seguro (escapa `<`). */
export function htmlJsonLd(datos: unknown) {
  return { __html: JSON.stringify(datos).replace(/</g, "\\u003c") };
}
