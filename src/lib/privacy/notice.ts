/**
 * Informativa privacy (NF-06): dati del titolare per studio e struttura del
 * testo. I dati arrivano dal database (white label), i testi da copy.privacy.
 */

/** Titolare del trattamento: colonne di studios lette con get_studio_privacy. */
export type StudioPrivacy = {
  /** Nome dello studio. */
  name: string;
  /** Nome dell'app per i clienti; senza valore si usa il nome dello studio. */
  appName: string;
  holder: string | null;
  qualification: string | null;
  vatNumber: string | null;
  address: string | null;
  email: string | null;
};

export type PrivacyListItem = { label?: string; text: string };

/** Un blocco di una sezione: paragrafo, elenco puntato o tabella. */
export type PrivacyBlock =
  | string
  | { list: PrivacyListItem[] }
  | { table: { head: string[]; rows: string[][] } };

export type PrivacySection = { title: string; blocks: PrivacyBlock[] };

/** Unisce le parti presenti con ", " (le parti mancanti si saltano). */
export function joinPresent(parts: (string | null | undefined)[]): string {
  return parts.filter((part): part is string => Boolean(part)).join(", ");
}
