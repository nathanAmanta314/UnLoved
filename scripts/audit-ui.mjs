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

import { mkdirSync, writeFileSync } from "node:fs";
const result = "after",
  dir = ".audit-ui/";
mkdirSync(dir, { recursive: true });
const rows = [],
  errors = [];
let metrics;
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(7000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400)
      errors.push([r.status(), new URL(r.url()).pathname.slice(0, 28)]);
  });
  await p.addInitScript(() => {
    window.cls = 0;
    new PerformanceObserver((l) => {
      window.lcp = l.getEntries().at(-1).startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        if (!e.hadRecentInput) window.cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  const base = "http://127.0.0.1:3000/";
  await p.goto(base);
  await p.locator(".catalog-count").waitFor();
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(700);
  metrics = await p.evaluate(() => ({
    ttfb: Math.round(
      performance.getEntriesByType("navigation")[0].responseStart,
    ),
    lcp: Math.round(window.lcp),
    cls: window.cls,
    jsBytes: performance
      .getEntriesByType("resource")
      .filter((r) => r.name.match(/\.js(\?|$)/))
      .reduce((t, r) => t + r.transferSize, 0),
  }));
  console.log(metrics);
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const widths = [1440, 390, 320, 375, 768, 1024, 1280, 1920];
  const shot = async (name) => {
    for (const width of widths) {
      await p.setViewportSize({ width, height: width < 500 ? 844 : 934 });
      await p.waitForTimeout(150);
      const extra = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if ([1440, 390, 320, 768].includes(width))
        await p.screenshot({
          path: dir + result + "-" + name + width + ".jpg",
          quality: 87,
        });
      let issues = [];
      if (width === 390 || width === 1440)
        issues = await p.evaluate(async () =>
          (
            await window.axe.run({
              runOnly: {
                type: "tag",
                values: [
                  "wcag2a",
                  "wcag2aa",
                  "wcag21a",
                  "wcag21aa",
                  "wcag22aa",
                ],
              },
            })
          ).violations.map((v) => [
            v.id,
            v.nodes.length,
            v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
          ]),
        );
      const y =
        name === "home" && (await p.locator(".card-photo:visible").count())
          ? await p
              .locator(".card-photo:visible")
              .first()
              .evaluate((e) => e.getBoundingClientRect().top)
          : undefined;
      if (y) console.log(width, y);
      rows.push({ name, width, extra, issues, y });
      if (extra || issues.length)
        console.log(name, width, extra, JSON.stringify(issues));
    }
  };
  await shot("home");
  const first = p.locator('.card:visible a[href*="barang/"]').first();
  const prod = (await first.count()) ? await first.getAttribute("href") : null;
  if (!prod)
    console.warn("Tidak ada iklan publik, pemeriksaan detail dilewati.");
  for (const [name, link] of [
    ["detail", prod],
    ["login", "#login"],
    ["wanted", "#dicari"],
    ["help", "#panduan"],
    ["saved", "#favorit"],
  ]) {
    if (!link) continue;
    await p.evaluate((l) => (location.href = l), link);
    await p.locator(".view-" + link.slice(1).split("/")[0]).waitFor();
    if (name === "login") await p.locator(".oauth").waitFor();
    await p.waitForTimeout(350);
    await shot(name);
  }
  console.log("Layout", rows.length, "errors", errors);
  if (errors.length || rows.some((row) => row.extra > 0 || row.issues.length))
    process.exitCode = 1;
} finally {
  writeFileSync(
    dir + result + ".json",
    JSON.stringify({ rows, errors, metrics }, null, 2),
  );
  await browser.close();
}
