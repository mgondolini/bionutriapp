import type { MetadataRoute } from "next";
import { connection } from "next/server";

import {
  APP_BACKGROUND_COLOR,
  LAUNCH_PAGE_URL,
  ROUTES,
} from "@/lib/constants/domain";
import { copy } from "@/lib/copy/it";
import { getPublicStudio } from "@/server/services/studio.service";

/**
 * Manifest della PWA con il branding dello studio del dominio (il browser lo
 * scarica senza cookie). L'app installata apre l'area cliente (DEV-04) passando
 * dalla pagina di avvio statica (LAUNCH_PAGE_URL), che porta a "/app".
 * short_name = nome completo dello studio: è quello che il telefono salva
 * sotto l'icona (prima era tagliato a 12 caratteri); se è lungo, è il
 * sistema a mostrarlo con i puntini, ma il nome salvato resta intero.
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  await connection();
  const studio = await getPublicStudio();

  return {
    // identità stabile dell'app installata, anche se cambia start_url
    id: ROUTES.client.home,
    name: studio.name,
    short_name: studio.name,
    description: copy.manifest.description(studio.name),
    lang: "it",
    start_url: LAUNCH_PAGE_URL,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: APP_BACKGROUND_COLOR,
    theme_color: studio.primaryColor,
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icon/maskable",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
