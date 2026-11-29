import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { linkedSamplePdf } from "../scripts/sample-pdf";

import { adminClient, login } from "./helpers";

/*
 * Visualizzatore dei PDF nell'app (PDF.js): su un telefono il link
 * interno porta alla pagina 2, il link esterno si apre in una nuova scheda e
 * lo zoom ridisegna la pagina più grande (testo nitido).
 * Il PDF si scarica direttamente da Supabase (URL firmato), mai dall'app.
 */

const ANNA = { email: "anna.rossi@example.test", password: "password123" };
const STUDIO = "aaaaaaaa-1111-4000-8000-000000000000";
const ANNA_ID = "aaaaaaaa-2222-4000-8000-000000000001";
const TITLE = `E2E link ${String(Date.now()).slice(-6)}`;
const VIDEO = "https://www.youtube.com/watch?v=e2eVideo001";

let fileId: string;
let storagePath: string;

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeAll(async () => {
  const admin = adminClient();
  storagePath = `${STUDIO}/${ANNA_ID}/${randomUUID()}.pdf`;
  const pdf = linkedSamplePdf(TITLE, VIDEO);
  const upload = await admin.storage
    .from("client-files")
    .upload(storagePath, pdf, { contentType: "application/pdf" });
  expect(upload.error).toBeNull();
  const { data, error } = await admin
    .from("client_files")
    .insert({
      client_id: ANNA_ID,
      category: "report",
      title: TITLE,
      storage_path: storagePath,
      size_bytes: pdf.length,
      valid_from: "2026-01-01",
    })
    .select("id")
    .single();
  expect(error).toBeNull();
  fileId = data!.id;
});

test.afterAll(async () => {
  const admin = adminClient();
  await admin.from("client_files").delete().eq("id", fileId);
  await admin.storage.from("client-files").remove([storagePath]);
});

/** Pizzico a due dita al centro del documento (eventi touch di Chromium). */
async function pinch(page: Page, from: number, to: number) {
  const cdp = await page.context().newCDPSession(page);
  const box = (await page.locator(".pdfViewer").locator("..").boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + 200;
  const points = (distance: number) => [
    { x: cx - distance / 2, y: cy, id: 0 },
    { x: cx + distance / 2, y: cy, id: 1 },
  ];
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: points(from),
  });
  for (let step = 1; step <= 12; step++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: points(from + ((to - from) * step) / 12),
    });
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
}

test("link interni ed esterni del PDF funzionano nel visualizzatore", async ({
  page,
  context,
}) => {
  const pdfRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes(storagePath)) pdfRequests.push(request.url());
  });
  await context.route("https://www.youtube.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>YouTube</p>" }),
  );

  await login(page, ANNA.email, ANNA.password);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto(`/app/file/${fileId}`);
  await expect(
    page.getByRole("heading", { level: 1, name: TITLE }),
  ).toBeVisible();
  await expect(page.getByText("2 pagine")).toBeVisible({ timeout: 30_000 });

  const page2 = page.getByRole("region", { name: "Pagina 2 di 2" });
  const firstPage = page.getByRole("region", { name: "Pagina 1 di 2" });
  await expect(firstPage.locator("canvas")).toBeVisible();
  // a 390 px una pagina A4 è alta circa 500 px: la pagina 2 si vede già in
  // parte (ed è l'ultima, non arriva in cima): il link la porta tutta in vista
  await expect(page2).not.toBeInViewport({ ratio: 0.9 });

  // link interno: porta alla pagina 2
  await expect(firstPage.locator(".annotationLayer a")).toHaveCount(2);
  await firstPage.locator(".annotationLayer a:not([target])").click();
  await expect(page2).toBeInViewport({ ratio: 0.9 });

  // link esterno: nuova scheda, senza accesso a questa finestra
  await firstPage.scrollIntoViewIfNeeded();
  const external = page.locator(`.annotationLayer a[href="${VIDEO}"]`);
  await expect(external).toHaveAttribute("target", "_blank");
  await expect(external).toHaveAttribute("rel", "noopener noreferrer");
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    external.click(),
  ]);
  await expect(popup).toHaveURL(VIDEO);

  // zoom: la pagina si ridisegna più grande, poi torna a tutta larghezza
  const zoom = page.getByRole("group", { name: "Zoom del documento" });
  const zoomOut = zoom.getByRole("button", { name: "Riduci" });
  const reset = zoom.getByRole("button", { name: /^100%/ });
  await expect(zoomOut).toBeDisabled();
  await expect(reset).toBeDisabled();
  const canvas = firstPage.locator("canvas").first();
  const before = await canvas.evaluate((c: HTMLCanvasElement) => c.width);
  await zoom.getByRole("button", { name: "Ingrandisci" }).click();
  await zoom.getByRole("button", { name: "Ingrandisci" }).click();
  await expect(zoom.getByRole("button", { name: /^156%/ })).toBeEnabled();
  await expect
    .poll(() => canvas.evaluate((c: HTMLCanvasElement) => c.width))
    .toBeGreaterThan(before * 1.4);
  // ingrandita la pagina si sposta in orizzontale, la finestra no
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await zoom.getByRole("button", { name: /^156%/ }).click();
  await expect(reset).toBeDisabled();
  await expect(zoomOut).toBeDisabled();

  // pizzico a due dita, poi i pulsanti, poi di nuovo il pizzico: lo zoom
  // non si blocca e il browser non ingrandisce la pagina intera
  const percent = async () => Number(/(\d+)%/.exec(await zoom.innerText())![1]);
  await pinch(page, 100, 220);
  await expect.poll(percent).toBeGreaterThan(130);
  await zoom.getByRole("button", { name: "Ingrandisci" }).click();
  const afterButton = await percent();
  await pinch(page, 100, 220);
  await expect.poll(percent).toBeGreaterThan(afterButton);
  await pinch(page, 260, 60);
  await expect(reset).toBeDisabled();
  await expect(zoomOut).toBeDisabled();
  await pinch(page, 100, 220);
  await expect.poll(percent).toBeGreaterThan(100);
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);

  // il PDF arriva direttamente da Supabase con un URL firmato, mai dall'app
  const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin;
  expect(pdfRequests.length).toBeGreaterThan(0);
  for (const url of pdfRequests) {
    expect(new URL(url).origin).toBe(supabase);
    expect(url).toContain("/storage/v1/object/sign/client-files/");
  }
});
