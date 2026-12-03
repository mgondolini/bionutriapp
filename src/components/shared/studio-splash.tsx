import { APP_BACKGROUND_COLOR } from "@/lib/constants/domain";
import { LAUNCH_ICON_CIRCLE_PT, LAUNCH_ICON_PT } from "@/lib/pwa/splash";

import { StudioAppIcon } from "./studio-app-icon";

/** Margine dell'icona maskable (come /icon/maskable in src/app/icon.tsx). */
const MASKABLE_PADDING = 0.2;

type StudioSplashProps = {
  name: string;
  primaryColor: string;
  logoDataUrl: string | null;
  /** Densità dello schermo: le misure dell'icona sono in punti. */
  pixelRatio: number;
};

/**
 * Schermata di avvio dell'app installata su iOS (ImageResponse, solo stili
 * inline), identica a quella di Android 12+ e alla pagina di avvio
 * public/app/avvio.html che iOS mostra subito dopo: icona maskable dello
 * studio ritagliata in un cerchio al centro, sullo sfondo dell'app, senza
 * nome (il nome serve solo alle iniziali, quando manca il logo).
 */
export function StudioSplash({
  name,
  primaryColor,
  logoDataUrl,
  pixelRatio,
}: StudioSplashProps) {
  const icon = LAUNCH_ICON_PT * pixelRatio;
  const circle = LAUNCH_ICON_CIRCLE_PT * pixelRatio;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: APP_BACKGROUND_COLOR,
      }}
    >
      <div
        style={{
          width: circle,
          height: circle,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "50%",
          overflow: "hidden",
        }}
      >
        <div
          style={{ width: icon, height: icon, display: "flex", flexShrink: 0 }}
        >
          <StudioAppIcon
            name={name}
            primaryColor={primaryColor}
            logoDataUrl={logoDataUrl}
            size={icon}
            padding={MASKABLE_PADDING}
          />
        </div>
      </div>
    </div>
  );
}
