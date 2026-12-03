import { expect, test } from "@playwright/test";

import { LAUNCH_PAGE_URL } from "../src/lib/constants/domain";
import { SPLASH_SCREENS, splashPath } from "../src/lib/pwa/splash";

/*
 * Schermata di avvio su iPhone (C-06): i link apple-touch-startup-image e il
 * meta "capable" devono stare nel <head> dell'HTML che arriva dal server,
 * non nei metadati in streaming in fondo al <body> (iOS all'installazione
 * non li trovava e l'app si apriva su schermo nero).
 */
test("schermate di avvio iOS nel <head> e immagini disponibili", async ({
  request,
}) => {
  const html = await (await request.get("/login")).text();
  const head = html.slice(0, html.indexOf("</head>"));
  expect(head).toContain('name="apple-mobile-web-app-capable" content="yes"');
  for (const screen of SPLASH_SCREENS) {
    expect(head).toContain(`href="${splashPath(screen)}"`);
  }

  const image = await request.get(splashPath(SPLASH_SCREENS[0]!));
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toBe("image/png");
});

/*
 * Pagina di avvio (start_url): da iOS 26 le immagini qui sopra non vengono
 * più usate e iOS resta nero fino alla prima pagina disegnata. La pagina è
 * statica, non passa dal proxy e su iPhone mostra l'icona come la schermata
 * di avvio di Android, poi porta a /app; gli altri sistemi passano subito.
 */
const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

test("pagina di avvio: start_url del manifest, statica", async ({
  request,
}) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.start_url).toBe(LAUNCH_PAGE_URL);
  expect(manifest.id).toBe("/app");

  const response = await request.get(LAUNCH_PAGE_URL, { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/html");
});

test("pagina di avvio su iPhone: icona e poi l'area cliente", async ({
  browser,
  request,
}) => {
  // icona già generata: la copia arriva prima di lasciare la pagina
  expect((await request.get("/icon/maskable")).ok()).toBe(true);
  const context = await browser.newContext({ userAgent: IPHONE_UA });
  const page = await context.newPage();
  await page.goto(LAUNCH_PAGE_URL);
  await expect(page.locator("#logo")).toHaveAttribute("src", "/icon/maskable");
  // senza sessione l'area cliente porta al login
  await page.waitForURL(/\/login/);
  const cached = await page.evaluate(() => localStorage.getItem("launch-icon"));
  expect(cached).toMatch(/^data:image\/png;base64,/);
  await context.close();
});

test("pagina di avvio fuori da iOS: subito all'area cliente, senza icona", async ({
  page,
}) => {
  const icons: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/icon/")) icons.push(req.url());
  });
  await page.goto(LAUNCH_PAGE_URL);
  await page.waitForURL(/\/login/);
  expect(icons).toEqual([]);
});
