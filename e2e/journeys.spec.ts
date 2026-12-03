import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { journeyEndDate } from "../src/lib/domain/journeys/dates";
import { todayInRome } from "../src/lib/domain/tracking/dates";

import {
  OWNER,
  adminClient,
  cleanup,
  createActiveClient,
  login,
  newDevice,
} from "./helpers";

/*
 * Percorso (mockup v5): creazione di 1 anno con 12 sessioni e date
 * calcolate, data modificata ferma al ricalcolo e ripristino, notifica
 * registrata, estensione con omaggio da un percorso concluso con ritorno
 * automatico In percorso, area cliente (home, pagina, .ics) e isolamento:
 * il cliente non vede l'omaggio né le sessioni di un altro cliente.
 * Link Google Meet: uno per ogni check (cliccabile e copiabile), visibile al
 * cliente solo sul prossimo check e mai quello di un altro.
 */

const STUDIO_ID = "aaaaaaaa-1111-4000-8000-000000000000";
const PASSWORD = "Percorso-2026!";
const SESSION_MEET = "https://meet.google.com/abc-defg-hij";
const OTHER_MEET = "https://meet.google.com/xyz-abcd-efg";
const OTHER_SESSION_MEET = "https://meet.google.com/ooo-oooo-ooo";
const phones: string[] = [];
let client: { clientId: string; email: string };
let other: { clientId: string };

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const suffix = Date.now();
  const email = `percorso.${suffix}@example.test`;
  const created = await createActiveClient({
    firstName: "Sara",
    lastName: `Percorso${suffix}`,
    password: PASSWORD,
    email,
  });
  phones.push(created.phone.e164);
  client = { clientId: created.clientId, email };

  const second = await createActiveClient({
    firstName: "Luca",
    lastName: `Altro${suffix}`,
    password: PASSWORD,
    email: null,
  });
  phones.push(second.phone.e164);
  other = { clientId: second.clientId };

  // una dieta, per controllare che la riga del percorso stia sopra
  const admin = adminClient();
  const { error } = await admin.from("client_files").insert({
    client_id: client.clientId,
    category: "diet",
    title: "Piano alimentare di prova",
    storage_path: `${STUDIO_ID}/${client.clientId}/${crypto.randomUUID()}.pdf`,
    size_bytes: 1024,
    valid_from: todayInRome(),
  });
  if (error) throw error;
});

test.afterAll(async () => {
  await cleanup(phones);
});

async function openJourneyTab(page: Page, clientId: string) {
  await page.goto(`/admin/clienti/${clientId}/percorso`);
  // i controlli rispondono dopo l'idratazione
  await page.waitForLoadState("networkidle");
}

function square(page: Page, name: RegExp) {
  return page
    .getByRole("group", { name: "Sessioni del percorso" })
    .getByRole("button", { name });
}

test("lo staff crea un percorso di 1 anno con 12 sessioni e le date calcolate", async ({
  page,
}) => {
  await login(page, OWNER.email, OWNER.password);
  await expect(page).toHaveURL(/\/admin/);
  await openJourneyTab(page, client.clientId);
  await expect(page.getByText("Nessun percorso impostato")).toBeVisible();

  await page.getByRole("button", { name: "Imposta percorso" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "1 anno" }).click();
  await expect(dialog.getByRole("button", { name: "1 anno" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await dialog.getByLabel("Data di inizio").fill("2026-04-14");
  await expect(dialog.getByText("14 aprile 2027")).toBeVisible();
  await dialog.getByRole("button", { name: "Crea percorso" }).click();
  await expect(
    dialog.getByText("Confermi la creazione del nuovo percorso?"),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Crea percorso" }).click();
  await expect(page.getByText("Percorso creato")).toBeVisible();

  const squares = page
    .getByRole("group", { name: "Sessioni del percorso" })
    .getByRole("button");
  await expect(squares).toHaveCount(12);
  await expect(square(page, /^Onboarding 14 apr 2026/)).toBeVisible();
  await expect(square(page, /^Check 2 17 mag 2026/)).toBeVisible();
  await expect(square(page, /^Check 8 2 dic 2026/)).toBeVisible();
  await expect(square(page, /^Check 12 14 apr 2027/)).toBeVisible();
  await expect(page.getByText("14 aprile 2027")).toBeVisible();
});

test("una data modificata resta ferma al ricalcolo, si notifica e si ripristina", async ({
  page,
}) => {
  await login(page, OWNER.email, OWNER.password);
  await expect(page).toHaveURL(/\/admin/);
  await openJourneyTab(page, client.clientId);

  await square(page, /^Check 9/).click();
  await page.getByLabel("Data della sessione").fill("2027-01-11");
  await page.getByLabel(/^Ora/).fill("10:30");
  await page
    .getByRole("button", { name: /^Salva( e notifica il cliente)?$/ })
    .click();
  await expect(page.getByText("Sessione salvata")).toBeVisible();
  await expect(square(page, /^Check 9 11 gen 2027.*Modificata/)).toBeVisible();

  // la push parte dopo la risposta: senza dispositivi resta "non consegnata"
  const admin = adminClient();
  await expect
    .poll(async () => {
      const { data } = await admin
        .from("journey_notifications")
        .select("kind, reference_date, reference_time, outcome")
        .eq("client_id", client.clientId);
      return data;
    })
    .toEqual([
      {
        kind: "date_changed",
        reference_date: "2027-01-11",
        reference_time: "10:30:00",
        outcome: "not_delivered",
      },
    ]);

  // nuova data di inizio: le altre si ricalcolano, Check 9 resta fermo
  await page.getByLabel("Data di inizio").fill("2026-04-16");
  await expect(
    page.getByText(
      "11 sessioni si ricalcolano, 1 resta ferma perché l’hai modificata a mano.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Aggiorna le date" }).click();
  await expect(page.getByText("Percorso aggiornato")).toBeVisible();
  await expect(square(page, /^Check 2 19 mag 2026/)).toBeVisible();
  await expect(square(page, /^Check 9 11 gen 2027.*Modificata/)).toBeVisible();

  // ripristino: torna la data calcolata dal nuovo inizio
  await square(page, /^Check 9/).click();
  await page
    .getByRole("button", { name: "Ripristina la data calcolata" })
    .click();
  await expect(page.getByText("Data calcolata ripristinata")).toBeVisible();
  await expect(square(page, /^Check 9 6 gen 2027/)).toBeVisible();
  await expect(square(page, /^Check 9.*Modificata/)).toHaveCount(0);
});

test("dal percorso concluso si estende con l'omaggio e il cliente torna In percorso", async ({
  page,
}) => {
  const admin = adminClient();
  // Concluso dallo staff: il trigger chiude il percorso attivo
  const { error } = await admin
    .from("clients")
    .update({ journey_stage: "completed" })
    .eq("id", client.clientId);
  if (error) throw error;

  await login(page, OWNER.email, OWNER.password);
  await expect(page).toHaveURL(/\/admin/);
  await openJourneyTab(page, client.clientId);
  await expect(page.getByText(/Concluso oggi, in sola lettura/)).toBeVisible();

  await page.getByRole("button", { name: "Estendi o riprendi" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByText(/Sara torna In percorso in automatico/),
  ).toBeVisible();
  // entro i 60 giorni: senza onboarding, omaggio aggiunto
  await expect(dialog.getByLabel("Aggiungi l’onboarding")).not.toBeChecked();
  await expect(
    dialog.getByLabel("Check omaggio aggiunto ai check"),
  ).toBeChecked();
  await dialog.getByRole("button", { name: "6 mesi" }).click();
  await dialog.getByLabel("Data di inizio").fill(todayInRome());
  // senza onboarding 6 check (il suo posto diventa un check), più l'omaggio
  await expect(dialog.getByText("7 sessioni:")).toBeVisible();
  await dialog.getByRole("button", { name: "Crea nuovo percorso" }).click();
  await dialog.getByRole("button", { name: "Crea nuovo percorso" }).click();
  await expect(page.getByText("Percorso creato")).toBeVisible();

  await expect(page.getByText("In percorso").first()).toBeVisible();
  await expect(square(page, /^Check omaggio.*Omaggio/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Percorso 1.*Concluso/ }),
  ).toBeVisible();
  await expect(
    page.getByText(/Sara è di nuovo In percorso, in automatico/),
  ).toBeVisible();

  const { data: events } = await admin
    .from("client_stage_events")
    .select("from_stage, to_stage, source")
    .eq("client_id", client.clientId)
    .order("changed_at", { ascending: false })
    .limit(1);
  expect(events).toEqual([
    { from_stage: "completed", to_stage: "in_progress", source: "automatic" },
  ]);
});

test("senza link il cliente vede solo Aggiungi al calendario, nella riga in home e nella pagina", async ({
  browser,
}) => {
  const device = await newDevice(browser);
  const page = device.page;
  await login(page, client.email, PASSWORD);
  await expect(page).toHaveURL(/\/app$/);

  const row = page.getByRole("link", { name: /^Il tuo percorso/ });
  const diet = page.getByText("Piano alimentare di prova");
  await expect(row).toBeVisible();
  await expect(diet).toBeVisible();
  const rowBox = (await row.boundingBox())!;
  const dietBox = (await diet.boundingBox())!;
  expect(rowBox.y).toBeLessThan(dietBox.y);

  await row.click();
  await expect(page).toHaveURL(/\/app\/percorso$/);
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(/Percorso 2 · Mese 1 di 6/)).toBeVisible();
  // l'omaggio compare come un normale check
  await expect(page.getByText("Check 1", { exact: true })).toBeVisible();
  await expect(page.getByText(/omaggio/i)).toHaveCount(0);
  await expect(page.getByText("Percorsi precedenti")).toBeVisible();

  await expect(
    page.getByRole("link", { name: "Partecipa su Google Meet" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Aggiungi al calendario" }).click();
  const sheet = page.getByRole("dialog", { name: "Aggiungi al calendario" });
  await expect(
    sheet.getByText(
      "Se hai già ricevuto l’invito da Google Calendar, non serve aggiungerlo.",
    ),
  ).toBeVisible();
  // fuori da iPhone la prima voce è Google Calendar
  const options = sheet.getByRole("listitem");
  await expect(options.first()).toContainText("Google Calendar");
  const google = sheet.getByRole("link", { name: /^Google Calendar/ });
  await expect(google).toHaveAttribute("target", "_blank");
  expect(
    new URL((await google.getAttribute("href"))!).searchParams.has("location"),
  ).toBe(false);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    sheet.getByRole("link", { name: /^Apple Calendar/ }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("check-1.ics");
  const { readFile } = await import("node:fs/promises");
  const ics = await readFile((await download.path())!, "utf8");
  expect(ics).not.toContain("meet.google.com");
  await device.context.close();
});

test("lo staff segue i tre passaggi: dettagli, Google Calendar, link Meet", async ({
  page,
  context,
}) => {
  await context.route("https://calendar.google.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Calendar</p>" }),
  );
  await login(page, OWNER.email, OWNER.password);
  await expect(page).toHaveURL(/\/admin/);
  await openJourneyTab(page, client.clientId);

  // la sessione mostrata è il prossimo check (l'omaggio): senza ora il
  // passaggio 2 è bloccato e il campo del link pure
  const openCalendar = page.getByRole("button", {
    name: "Apri in Google Calendar",
  });
  await expect(openCalendar).toBeDisabled();
  await expect(
    page.getByText("Inserisci l’ora nel passaggio 1 per creare l’evento."),
  ).toBeVisible();
  const field = page.getByLabel("Link Google Meet");
  await expect(field).toBeDisabled();

  // con un campo modificato va prima salvato
  await page.getByLabel(/^Ora/).fill("11:00");
  await expect(
    page.getByText("Salva prima i dettagli della sessione."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /^Salva( e notifica il cliente)?$/ })
    .click();
  await expect(page.getByText("Sessione salvata")).toBeVisible();
  await expect(page.getByText("1 di 3 passaggi")).toBeVisible();

  // passaggio 2: Google Calendar con il cliente invitato e senza un Meet dell'app
  let [popup] = await Promise.all([
    page.waitForEvent("popup"),
    openCalendar.click(),
  ]);
  let href = new URL(popup.url());
  expect(href.searchParams.get("location")).toBeNull();
  expect(href.searchParams.get("add")).toBe(client.email);
  expect(href.searchParams.get("text")).toMatch(
    /^📸 Sara Percorso - Check omaggio/,
  );
  await popup.close();
  await expect(page.getByText("2 di 3 passaggi")).toBeVisible();

  // passaggio 3: prefisso controllato nel browser, formato dal server
  const connect = page.getByRole("button", { name: "Collega link" });
  await field.fill("meet.google.com/abc-defg-hij");
  await expect(connect).toBeDisabled();
  await expect(
    page.getByText("Il link deve iniziare con https://meet.google.com/"),
  ).toBeVisible();
  await field.fill(`${SESSION_MEET}?authuser=1`);
  await connect.click();
  await expect(
    page.getByText(
      "Inserisci un link Google Meet come https://meet.google.com/abc-defg-hij, senza altro dopo.",
    ),
  ).toBeVisible();
  await field.fill(SESSION_MEET);
  await connect.click();
  await expect(page.getByText("Link salvato")).toBeVisible();
  await expect(page.getByText("Pronto: il cliente vede il link")).toBeVisible();

  const link = page.getByRole("link", { name: SESSION_MEET });
  await expect(link).toHaveAttribute("href", SESSION_MEET);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.getByText("Il cliente lo vede nell’app")).toBeVisible();

  // riaperto, l'evento porta il link salvato
  [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("button", { name: "Riapri in Google Calendar" }).click(),
  ]);
  href = new URL(popup.url());
  expect(href.searchParams.get("location")).toBe(SESSION_MEET);
  await popup.close();

  // "Modifica" riporta al campo con il link
  await page.getByRole("button", { name: "Modifica" }).click();
  await expect(page.getByLabel("Link Google Meet")).toHaveValue(SESSION_MEET);

  // un altro check non eredita il link; segnato completato non mostra i passaggi 2 e 3
  await square(page, /^Check 1 /).click();
  await expect(page.getByLabel("Link Google Meet")).toHaveValue("");
  await expect(page.getByLabel("Link Google Meet")).toBeDisabled();
  await page
    .getByRole("group", { name: "Stato" })
    .getByRole("button", { name: "Completata" })
    .click();
  await expect(
    page.getByText(
      "Nessun appuntamento da preparare: il check è segnato come Completata.",
    ),
  ).toBeVisible();
  await expect(page.getByLabel("Link Google Meet")).toHaveCount(0);
});

test("il cliente vede il link solo sul prossimo check", async ({ browser }) => {
  const device = await newDevice(browser);
  const clientPage = device.page;
  await login(clientPage, client.email, PASSWORD);
  await expect(clientPage).toHaveURL(/\/app$/);
  await clientPage.goto("/app/percorso");
  await clientPage.waitForLoadState("networkidle");

  const join = clientPage.getByRole("link", {
    name: "Partecipa su Google Meet",
  });
  await expect(join).toHaveCount(1);
  await expect(join).toHaveAttribute("href", SESSION_MEET);
  await expect(join).toHaveAttribute("target", "_blank");
  await expect(join).toHaveAttribute("rel", "noopener noreferrer");
  await expect(clientPage.getByText(/ · Google Meet/)).toHaveCount(1);

  await clientPage
    .getByRole("button", { name: "Aggiungi al calendario" })
    .click();
  const sheet = clientPage.getByRole("dialog", {
    name: "Aggiungi al calendario",
  });
  await expect(
    sheet.getByText(/con il link alla videochiamata su Google Meet/),
  ).toBeVisible();
  const [download] = await Promise.all([
    clientPage.waitForEvent("download"),
    sheet.getByRole("link", { name: /^Altro calendario/ }).click(),
  ]);
  const { readFile } = await import("node:fs/promises");
  const ics = (await readFile((await download.path())!, "utf8")).replace(
    /\r\n /g,
    "",
  );
  expect(ics).toContain(`URL:${SESSION_MEET}`);
  expect(ics).not.toContain("ATTENDEE");
  await device.context.close();
});

test("in ambulatorio il passaggio del link sparisce e il cliente non vede il Meet", async ({
  page,
  context,
  browser,
}) => {
  await context.route("https://calendar.google.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Calendar</p>" }),
  );
  await login(page, OWNER.email, OWNER.password);
  await expect(page).toHaveURL(/\/admin/);
  await openJourneyTab(page, client.clientId);

  // il check omaggio ha il link: online, tre passaggi fatti
  await expect(page.getByText("Pronto: il cliente vede il link")).toBeVisible();
  const kind = page.getByRole("group", { name: "Tipo di appuntamento" });
  await expect(kind.getByRole("button", { name: "Online" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // in ambulatorio: niente passaggio 3, il passaggio 1 va salvato e il 2 rifatto
  await kind.getByRole("button", { name: "In ambulatorio" }).click();
  await expect(page.getByLabel("Link Google Meet")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Collega il link Meet" }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Salva prima i dettagli della sessione."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /^Salva( e notifica il cliente)?$/ })
    .click();
  await expect(page.getByText("Sessione salvata")).toBeVisible();
  await expect(page.getByText("1 di 2 passaggi")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Crea l’appuntamento in calendario" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Si apre Google Calendar con l’evento già compilato e il cliente invitato. Salvalo.",
    ),
  ).toBeVisible();

  // l'evento non porta il link Meet salvato
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("button", { name: "Apri in Google Calendar" }).click(),
  ]);
  const href = new URL(popup.url());
  expect(href.searchParams.get("location")).toBeNull();
  expect(href.searchParams.get("details")).not.toContain(SESSION_MEET);
  await popup.close();
  await expect(
    page.getByText("Pronto: appuntamento in calendario"),
  ).toBeVisible();

  // il link resta nei dati, ma il cliente non lo vede
  const { data } = await adminClient()
    .from("journey_sessions")
    .select("meeting_url, appointment_type")
    .eq("client_id", client.clientId)
    .eq("meeting_url", SESSION_MEET);
  expect(data).toEqual([
    { meeting_url: SESSION_MEET, appointment_type: "in_person" },
  ]);
  const device = await newDevice(browser);
  await login(device.page, client.email, PASSWORD);
  await expect(device.page).toHaveURL(/\/app$/);
  await device.page.goto("/app/percorso");
  await device.page.waitForLoadState("networkidle");
  await expect(
    device.page.getByRole("link", { name: "Partecipa su Google Meet" }),
  ).toHaveCount(0);
  expect(await device.page.content()).not.toContain(SESSION_MEET);
  await device.context.close();

  // di nuovo online: il link torna e il passaggio 2 va rifatto
  await kind.getByRole("button", { name: "Online" }).click();
  await page
    .getByRole("button", { name: /^Salva( e notifica il cliente)?$/ })
    .click();
  await expect(page.getByText("Sessione salvata")).toBeVisible();
  await expect(page.getByText("2 di 3 passaggi")).toBeVisible();
  await expect(page.getByRole("link", { name: SESSION_MEET })).toBeVisible();
});

test("il cliente non legge le sessioni di altri clienti né la nota e l'omaggio", async ({
  browser,
}) => {
  const admin = adminClient();
  await admin.rpc("create_client_journey", {
    p_client_id: other.clientId,
    p_previous_journey_id: null as unknown as string,
    p_kind: "first",
    p_duration_months: 6,
    p_start_date: todayInRome(),
    p_end_date: journeyEndDate(todayInRome(), 6),
    p_include_onboarding: false,
    p_gift_mode: "none",
    p_sessions: [
      { position: 0, type: "check", calculated_date: todayInRome() },
    ],
  });
  const { data: otherSessions } = await admin
    .from("journey_sessions")
    .select("id")
    .eq("client_id", other.clientId);
  expect(otherSessions?.length).toBe(1);
  await admin
    .from("clients")
    .update({ meeting_url: OTHER_MEET })
    .eq("id", other.clientId);
  await admin
    .from("journey_sessions")
    .update({ meeting_url: OTHER_SESSION_MEET, meeting_source: "manual" })
    .eq("client_id", other.clientId);

  // con la sessione della cliente: solo i propri link, mai quelli di Luca
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error: loginError } = await supabase.auth.signInWithPassword({
    email: client.email,
    password: PASSWORD,
  });
  expect(loginError).toBeNull();
  const { data: own } = await supabase.rpc("my_journey_sessions");
  expect(own?.length).toBeGreaterThan(0);
  const links = JSON.stringify(own);
  expect(links).not.toContain(OTHER_MEET);
  expect(links).not.toContain(OTHER_SESSION_MEET);
  const { data: otherRows } = await supabase
    .from("clients")
    .select("meeting_url")
    .eq("id", other.clientId);
  expect(otherRows).toEqual([]);
  await supabase.auth.signOut();

  const device = await newDevice(browser);
  const page = device.page;
  await login(page, client.email, PASSWORD);
  await expect(page).toHaveURL(/\/app$/);
  const response = await page.request.get(
    `/app/percorso/sessioni/${otherSessions![0]!.id}/calendario`,
  );
  expect(response.status()).toBe(404);

  // le tabelle non sono leggibili dal cliente, nemmeno le proprie righe
  await admin
    .from("journey_sessions")
    .update({ note: "Nota riservata allo studio" })
    .eq("client_id", client.clientId);
  await page.goto("/app/percorso");
  await expect(page.getByText("Nota riservata allo studio")).toHaveCount(0);
  await expect(page.getByText(/omaggio/i)).toHaveCount(0);
  const html = await page.content();
  expect(html).not.toContain(OTHER_MEET);
  expect(html).not.toContain(OTHER_SESSION_MEET);
  await device.context.close();
});

test("con il cliente In pausa il percorso è in sola lettura", async ({
  page,
}) => {
  const admin = adminClient();
  const setStage = async (stage: "paused" | "in_progress") => {
    const { error } = await admin
      .from("clients")
      .update({ journey_stage: stage })
      .eq("id", client.clientId);
    if (error) throw error;
  };
  await setStage("paused");
  try {
    await login(page, OWNER.email, OWNER.password);
    await expect(page).toHaveURL(/\/admin/);
    await openJourneyTab(page, client.clientId);
    await expect(
      page.getByText(/Il cliente è In pausa: il percorso è in sola lettura/),
    ).toBeVisible();
    // quadrati senza pulsanti, niente durata, salvataggio né nuovo percorso
    const sessions = page.getByRole("list", { name: "Sessioni del percorso" });
    await expect(sessions.getByRole("listitem").first()).toBeVisible();
    await expect(sessions.getByRole("button")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /^Salva( e notifica il cliente)?$/ }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Estendi o riprendi" }),
    ).toHaveCount(0);
  } finally {
    await setStage("in_progress");
  }
});

test("con tutte le sessioni fatte lo staff estende il percorso o lo conclude", async ({
  page,
}) => {
  const admin = adminClient();
  const { data: active, error } = await admin
    .from("client_journeys")
    .select("id")
    .eq("client_id", client.clientId)
    .eq("status", "active")
    .single();
  if (error) throw error;
  await admin
    .from("journey_sessions")
    .update({ status: "done" })
    .eq("journey_id", active.id);

  await login(page, OWNER.email, OWNER.password);
  await expect(page).toHaveURL(/\/admin/);
  await openJourneyTab(page, client.clientId);
  await expect(
    page.getByRole("heading", { name: "Tutte le sessioni sono state fatte" }),
  ).toBeVisible();

  // Estendi: il percorso attivo si conclude e ne parte uno nuovo
  await page.getByRole("button", { name: "Estendi", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "3 mesi" }).click();
  await dialog.getByRole("button", { name: "Crea nuovo percorso" }).click();
  await dialog.getByRole("button", { name: "Crea nuovo percorso" }).click();
  await expect(page.getByText("Percorso creato")).toBeVisible();
  const { data: journeys } = await admin
    .from("client_journeys")
    .select("id, status, kind, duration_months")
    .eq("client_id", client.clientId)
    .order("created_at", { ascending: false })
    .limit(2);
  expect(journeys?.[0]).toMatchObject({
    status: "active",
    kind: "extension",
    duration_months: 3,
  });
  expect(journeys?.[1]).toMatchObject({ id: active.id, status: "concluded" });
  await expect(
    page.getByRole("heading", { name: "Tutte le sessioni sono state fatte" }),
  ).toHaveCount(0);

  // Concludi: con tutte le sessioni del nuovo percorso fatte, il cliente passa a Concluso
  await admin
    .from("journey_sessions")
    .update({ status: "done" })
    .eq("journey_id", journeys![0]!.id);
  await page.reload();
  await page.getByRole("button", { name: "Concludi percorso" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Concludi percorso" })
    .click();
  await expect(
    page.getByText("Percorso concluso", { exact: true }),
  ).toBeVisible();
  const { data: stage } = await admin
    .from("clients")
    .select("journey_stage")
    .eq("id", client.clientId)
    .single();
  expect(stage?.journey_stage).toBe("completed");
});
