import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { adminClient, login } from "./helpers";

/*
 * "Trascina giù per aggiornare" nell'app installata su iPhone (iOS non offre
 * il gesto nelle PWA): un file pubblicato nel frattempo compare senza
 * ricaricare la pagina; un trascinamento breve non aggiorna; nel browser
 * normale il gesto resta quello nativo.
 */

const ANNA = { email: "anna.rossi@example.test", password: "password123" };
const ANNA_ID = "aaaaaaaa-2222-4000-8000-000000000001";
const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const TITLE = `E2E aggiorna ${String(Date.now()).slice(-6)}`;

let fileId: string | undefined;

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  userAgent: IPHONE_UA,
});

test.afterAll(async () => {
  if (fileId)
    await adminClient().from("client_files").delete().eq("id", fileId);
});

/** Trascinamento a un dito dall'alto verso il basso (eventi touch di Chromium). */
async function drag(page: Page, distance: number) {
  const cdp = await page.context().newCDPSession(page);
  const x = 195;
  const y = 160;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (let step = 1; step <= 15; step++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y + (distance * step) / 15 }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

test("nell'app installata il trascinamento dalla cima aggiorna i dati", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { get: () => true });
  });
  await login(page, ANNA.email, ANNA.password);
  await page.waitForURL("**/app");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const { data, error } = await adminClient()
    .from("client_files")
    .insert({
      client_id: ANNA_ID,
      category: "workout",
      title: TITLE,
      storage_path: `aaaaaaaa-1111-4000-8000-000000000000/${ANNA_ID}/${randomUUID()}.pdf`,
      size_bytes: 1000,
      valid_from: new Date().toISOString().slice(0, 10),
    })
    .select("id")
    .single();
  expect(error).toBeNull();
  fileId = data!.id;
  await expect(page.getByText(TITLE)).toHaveCount(0);

  // breve: nessun aggiornamento
  await drag(page, 60);
  await page.waitForTimeout(800);
  await expect(page.getByText(TITLE)).toHaveCount(0);

  const marker = await page.evaluate(() => {
    (window as Window & { e2eMarker?: number }).e2eMarker = 1;
    return 1;
  });
  await drag(page, 260);
  await expect(page.getByText(TITLE)).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Pagina aggiornata" }),
  ).toBeAttached();
  // stessa pagina: niente ricaricamento completo
  expect(
    await page.evaluate(
      () => (window as Window & { e2eMarker?: number }).e2eMarker,
    ),
  ).toBe(marker);
  const scroll = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(scroll).toBe(true);
});

test("nel browser il gesto resta quello nativo", async ({ page }) => {
  await login(page, ANNA.email, ANNA.password);
  await page.waitForURL("**/app");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator(".lucide-refresh-cw")).toHaveCount(0);
});
