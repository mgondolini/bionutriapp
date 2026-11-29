/*
 * "Trascina giù per aggiornare" nell'app installata (funzioni pure). iOS non
 * offre il gesto nelle PWA aperte dalla schermata Home: lo disegna l'app.
 */

/** Spostamento dell'indicatore (px) oltre il quale il rilascio aggiorna. */
export const PULL_REFRESH_THRESHOLD = 48;
/** Spostamento massimo dell'indicatore (px). */
export const PULL_REFRESH_MAX = 96;
/** Movimento minimo del dito (px) prima di riconoscere il gesto. */
export const PULL_REFRESH_SLOP = 8;

/**
 * Spostamento dell'indicatore per un trascinamento di `dy` px: segue il dito
 * a metà velocità e rallenta avvicinandosi al massimo, come il gesto nativo.
 */
export function pullOffset(dy: number): number {
  if (!Number.isFinite(dy) || dy <= PULL_REFRESH_SLOP) return 0;
  const d = (dy - PULL_REFRESH_SLOP) / 2;
  return PULL_REFRESH_MAX * (1 - Math.exp(-d / PULL_REFRESH_MAX));
}

/** Il rilascio a questo spostamento aggiorna la pagina. */
export function shouldRefresh(offset: number): boolean {
  return offset >= PULL_REFRESH_THRESHOLD;
}
