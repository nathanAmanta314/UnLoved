import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
const executablePath = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find((p) => p && existsSync(p));
if (!executablePath)
  throw Error("Atur CHROME_PATH ke berkas Chrome atau Edge sebelum pengujian.");
const browser = await chromium.launch({ executablePath, headless: true });

import assert from "node:assert/strict";
const origin = "http://127.0.0.1:3000";
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(9000);
  let enabled = false;
  const requests = [];
  await p.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) {
      if (url.pathname === "/auth/status")
        return route.fulfill({ json: { data: enabled } });
      return route.continue();
    }
    requests.push(url.pathname);
    if (url.pathname === "/auth/v1/authorize")
      return route.fulfill({
        contentType: "text/html",
        body: "<p>OAuth test</p>",
      });
    return route.abort();
  });
  for (const route of ["daftar", "sandi", "login", "jual"]) {
    await p.goto(origin + "/#" + route, { waitUntil: "domcontentloaded" });
    await p.locator(".oauth").waitFor();
    assert.equal(await p.locator("[name=email],[name=password]").count(), 0);
  }
  await p.locator(".oauth").click();
  await p.getByText(/Coba lagi setelah pengelola/).waitFor();
  assert.equal(requests.filter((r) => r.startsWith("/auth/")).length, 0);
  enabled = true;
  await p.locator(".oauth").click();
  await p.waitForURL(/auth\/v1\/authorize/);
  const google = new URL(p.url());
  assert.equal(google.searchParams.get("provider"), "google");
  assert.equal(
    google.searchParams.get("redirect_to"),
    origin + "/auth/callback",
  );
  const back = (await p.context().cookies(origin)).find(
    (c) => c.name === "unloved-return",
  );
  assert.equal(decodeURIComponent(back.value), "/#jual");
  const denied = await p.request.get(
    origin + "/auth/callback?error=access_denied",
    { maxRedirects: 0 },
  );
  assert.equal(denied.headers().location, "/?error=cancelled#login");
  console.log(
    "Google only, unavailable provider, OAuth destination and cancellation OK",
  );
} finally {
  await browser.close();
}
