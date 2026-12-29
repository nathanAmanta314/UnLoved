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
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const db = new PGlite();
try {
  await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz default now(),deleted_at timestamptz,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(name text,bucket_id text,owner_id text,created_at timestamptz default now());
alter table auth.users add column banned_until timestamptz;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('session_id',auth.uid())$$;
create view auth.sessions as select id, id user_id, null::timestamptz not_after from auth.users;
create view auth.identities as select id user_id, 'google'::text provider from auth.users;
create view auth.mfa_amr_claims as select id session_id, coalesce(nullif(current_setting('test.method',true),''),'oauth') authentication_method from auth.users;`);
  await db.exec(readFileSync("supabase/001_reboot.sql", "utf8"));
  await db.exec(readFileSync("supabase/002_marketplace_updates.sql", "utf8"));
  await db.exec(readFileSync("supabase/003_stock_and_activity.sql", "utf8"));
  await db.exec(readFileSync("supabase/004_workflows.sql", "utf8"));
  await db.exec(
    readFileSync(
      "supabase/migrations/20261226005619_marketplace_receipts.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261227015050_marketplace_guards.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261228112916_marketplace_consistency.sql",
      "utf8",
    ),
  );
  const [s, b, a, x] = Array.from({ length: 4 }, () => randomUUID());
  const run = async (str, ...args) => (await db.query(str, args)).rows[0];
  const api = async (op, data = {}) => {
    const { r } = await run(
      "select public.unloved_v2($1,$2) r",
      op,
      JSON.stringify(data),
    );
    if (r?.error) throw Error(r.error);
    return r;
  };
  async function login(i) {
    await db.exec("reset role");
    await run("select set_config('test.uid',$1,false)", i || "");
    await db.exec("set role " + (i ? "authenticated" : "anon"));
  }
  for (const i of [s, b, a, x])
    await run("insert into auth.users(id) values ($1)", i);
  await db.exec(
    `insert into unloved.members(id,name,role) values('${a}','Owner','owner');insert into storage.objects values('a','unloved-v2','${s}'),('b','unloved-v2','${s}')`,
  );
  async function verify(i) {
    await login(i);
    await api("request_phone");
    const { me, challenge } = await api("read");
    await login(a);
    const payload = { phone: "+" + me.phone, token: challenge.token };
    await api("verify_phone", payload);
    await login(i);
    assert((await api("read")).me.verified_at);
  }
  await login(a);
  await api("settings", {
    brand: "UnLoved",
    rate: 15000,
    promo_phone: "081200000003",
    bank: "Bank Uji",
    account_no: "0123456789",
    beneficiary: "Penerima Uji",
  });
  await login(s);
  await api("profile", {
    phone: "081234567891",
    area: "Kembaran",
    name: "Seller",
  });
  await verify(s);
  const item = {
    title: "Tas kulit",
    description: "Kulit asli masih bagus",
    price: 130000,
    kind: "jual",
    category: "Fashion",
    quality: "Baru",
    photos: ["a", "b"],
    negotiable: true,
    area: "Kembaran",
  };
  const { id } = await api("post", item);
  await assert.rejects(api("post", { ...item, title: "Tas kedua" }));
  await login();
  assert.equal((await api("read")).posts.length, 0);
  await assert.rejects(api("contact", { id }));
  await login(a);
  await api("approve", { id, revision: 0 });
  await login();
  const read = await api("read");
  assert.equal(read.posts.length, 1);
  assert(!JSON.stringify(read).includes("628123"));
  await login(b);
  await api("profile", {
    phone: "081234567893",
    area: "Kembaran",
    name: "Pembeli",
  });
  await verify(b);
  await assert.rejects(api("settings", { rate: 1, brand: "Oo" }));
  const contact = await api("contact", { id });
  assert.equal(contact.phone, "6281234567891");
  await api("report", { id, reason: "test kasus" });

  const p = await browser.newPage({ viewport: { width: 390, height: 850 } });
  p.setDefaultTimeout(10000);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  let failRead = false;
  const layout = async (name) => {
    const widths = process.env.AUDIT_UI
      ? [320, 375, 390, 768, 1024, 1280, 1440, 1920]
      : [320, 390];
    if (process.env.AUDIT_UI && !(await p.evaluate(() => !!window.axe)))
      await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    for (const width of widths) {
      await p.setViewportSize({ width, height: 850 });
      await p.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(done)),
          ),
      );
      const extra = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert.equal(extra, 0, name + " overflow at " + width);
      if (process.env.AUDIT_UI && [390, 1440].includes(width)) {
        const violations = await p.evaluate(async () =>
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
            v.nodes.slice(0, 2).map((n) => n.target.join(" ")),
          ]),
        );
        if (violations.length) errs.push([name, width, violations]);
      }
    }
    await p.setViewportSize({ width: 390, height: 850 });
    console.log("Layout", name, widths.length);
  };
  // Keep all browser writes in PGlite. Never send chats or publish ads from this test.
  await p.context().route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === "http://127.0.0.1:3000") return route.continue();
    return route.abort();
  });
  await p.route("**/rest/v1/rpc/unloved_v2", async (r) => {
    try {
      const { op, data } = r.request().postDataJSON();
      if (failRead && op === "read") {
        failRead = false;
        await r.fulfill({
          status: 500,
          json: { code: "XX000", message: "internal_db_info" },
        });
        return;
      }
      const result = await api(op, data);
      await r.fulfill({ status: 200, json: result });
    } catch (e) {
      console.log(e.message);
      await r.fulfill({
        status: 400,
        json: { code: "P0001", message: e.message },
      });
    }
  });
  await p.route("**/storage/v1/object/public/**", (r) =>
    r.fulfill({ path: "public/Logo-no-text.webp" }),
  );
  let uploads = 0;
  await p.route("**/storage/v1/object/unloved-v2/**", async (r) => {
    const path = new URL(r.request().url()).pathname.split("/unloved-v2/")[1];
    if (!path.startsWith(s + "/") && !path.startsWith(a + "/"))
      throw Error("Unexpected upload");
    const owner = path.split("/")[0];
    const content = r.request().postDataBuffer();
    assert(content.includes(Buffer.from("WEBP")));
    await db.exec("reset role");
    await run(
      "insert into storage.objects values($1,'unloved-v2',$2)",
      path,
      owner,
    );
    await login(owner);
    uploads++;
    await r.fulfill({
      status: 200,
      json: { Key: "unloved-v2/" + path, Id: randomUUID() },
    });
  });
  const click = async (t) =>
    p.getByText(t, { exact: true }).filter({ visible: true }).first().click();
  const openMenu = async (href) => {
    await p.locator(".user-menu summary").click();
    await p.locator('.menu-list a[href="#' + href + '"]').click();
  };
  async function view(uid) {
    await login(uid);
    await p.goto("http://127.0.0.1:3000/", { waitUntil: "domcontentloaded" });
    await p.getByRole("heading", { name: /Katalog/ }).waitFor();
    await p.waitForTimeout(400);
    await p.getByRole("button", { name: "Muat ulang" }).click();
    await p.getByText("Data diperbarui.").waitFor();
  }
  await p.addInitScript(() => {
    localStorage.setItem("ul-drafts-v2", "null");
    localStorage.setItem("unloved-favorites-v2", "{}");
  });
  await view();
  await p.locator(".alert button").click();
  await p.locator(".skip-link").focus();
  await p.keyboard.press("Enter");
  assert(
    await p.locator("main").evaluate((el) => el === document.activeElement),
  );
  await p.evaluate(() => {
    location.hash = "tujuan-tidak-dikenal";
  });
  await p.getByRole("heading", { name: "Halaman tidak ditemukan" }).waitFor();
  await click("Kembali ke beranda");
  failRead = true;
  await p.getByRole("button", { name: "Muat ulang" }).click();
  await p.getByText(/Layanan sedang tidak dapat dihubungi/).waitFor();
  assert(!(await p.getByText("internal_db_info").count()));
  assert.equal(await p.locator(".card").count(), 1);
  await p.locator(".alert button").click();
  const filters = p.locator("#filters");
  const filterButton = p.locator(".filter-btn");
  await p.getByRole("button", { name: "Lihat semua kategori" }).click();
  assert.equal(await p.locator("#category-list.expanded button").count(), 11);
  await layout("semua-kategori");
  await p.getByRole("button", { name: "Ringkas kategori" }).click();
  await filterButton.click();
  await filters.getByText("Sampai 100 rb").click();
  assert.equal(await filters.locator(".primary span").textContent(), "0");
  await layout("panel-filter");
  await p.keyboard.press("Escape");
  await filters.waitFor({ state: "detached" });
  assert(await filterButton.evaluate((el) => document.activeElement === el));
  assert.equal(await p.locator(".active-filters").count(), 0);
  await filterButton.click();
  assert.equal(await p.getByLabel("Harga maksimum").inputValue(), "");
  await p.getByLabel("Harga minimum").fill("30000");
  await p.getByLabel("Harga maksimum").fill("20000");
  assert(await p.getByRole("button", { name: "Lihat hasil" }).isDisabled());
  await p.getByText(/minimum melebihi/).waitFor();
  await p.getByLabel("Harga minimum").fill("-5");
  await p.getByText(/rupiah bulat/).waitFor();
  await p.getByLabel("Harga minimum").fill("10.000");
  await p.getByLabel("Harga maksimum").fill("1.000.000");
  await filters.getByText("Rp10.000 – Rp1.000.000").waitFor();
  await p.getByRole("button", { name: "Reset filter" }).first().click();
  await filters.getByText("100–500 rb").click();
  await filters.getByText("Baru", { exact: true }).click();
  assert.equal(await filters.locator(".primary span").textContent(), "1");
  await filters.locator(".primary").click();
  assert.equal(await p.locator(".filter-btn .counter").textContent(), "2");
  await filterButton.click();
  await filters.getByText("Reset filter").click();
  await filters.locator(".primary").click();
  assert.equal(await p.locator(".active-filters").count(), 0);
  await p.locator(".catalog-search input").fill("x".repeat(110));
  await p.getByText(/Belum ada barang yang sesuai/).waitFor();
  await layout("pencarian-panjang");
  await click("Reset filter");
  await p.getByRole("button", { name: "Lihat katalog" }).click();
  await p.getByRole("button", { name: "Fashion", exact: true }).click();
  await p.getByLabel("Lokasi pencarian").selectOption({ label: "Kembaran" });
  const search = p.locator(".catalog-search input");
  await search.fill("Tas kulit");
  await p.locator("#search-matches").waitFor();
  await layout("saran-pencarian");
  await search.press("ArrowDown");
  assert.equal(await search.getAttribute("aria-activedescendant"), "match-0");
  await search.press("Enter");
  await p.locator(".product-view").waitFor();
  await p.locator(".go-back").click();
  await p.locator(".view-home").waitFor();
  assert.equal(await search.inputValue(), "Tas kulit");
  assert.equal(await p.locator(".products .card").count(), 1);
  await p.locator(".card .heart").first().click();
  await p.getByRole("link", { name: "Favorit, 1 tersimpan" }).waitFor();
  await p.locator('.utilities > a[href="#favorit"]').click();
  await p.locator(".view-favorit .card").first().click();
  await p.locator(".go-back[href='#favorit']").click();
  await p.locator(".view-favorit .card").first().click();
  await p.locator(".product-view .contact").click();
  await p.locator(".oauth").waitFor();
  await p.locator(".entry .go-back").click();
  await p.locator(".product-view .seller-link").click();
  await p.locator(".view-toko .seller-identity").waitFor();
  console.log(
    "Guest catalog, area, favorites, login return and public shop OK",
  );
  await view(a);
  await openMenu("admin/laporan");
  await p.getByText("test kasus").waitFor();
  await layout("laporan");
  p.on("dialog", (d) => d.accept());
  await p.fill("[name=resolution]", "Penjelasan dari moderator");
  await click("Proses 1 laporan");
  await click("Selesai");
  await p.getByText("Penjelasan dari moderator").waitFor();
  assert.equal((await api("read")).flags[0].decision, "dismiss");
  console.log("Reports visible, resolved and retained in owner history");

  await view(a);
  await openMenu("admin");
  await click("Pengaturan");
  await p.fill("[name=promo_phone]", "081234567896");
  await layout("pengaturan");
  await p.fill("[name=ig_rate]", "20000");
  await click("Simpan");
  await p.getByText("Tersimpan.", { exact: false }).waitFor();
  await view(b);
  await p.locator(".card .heart").first().click();
  await p
    .getByText("Tersimpan di favorit akun Anda.", { exact: false })
    .waitFor();
  await p.locator('.utilities > a[href="#favorit"]').click();
  assert.equal(await p.locator(".card").count(), 1);
  await p.locator('.utilities > a[href="#notifikasi"]').click();
  await click("Tandai semua dibaca");
  await p.getByText(/0 belum dibaca/).waitFor();
  await view(s);
  await click("Iklan saya");
  await click("Promosikan di banner");
  await p.check("input[name=instagram]");
  await p.setInputFiles("input[type=file]", "public/mascot/box.png");
  await click("Ajukan promosi");
  await p.getByText("Menunggu tagihan admin.", { exact: false }).waitFor();
  assert.equal((await api("read")).ads[0].total, 35000);
  await view(a);
  await openMenu("admin");
  await click("Promosi");
  await click("Terbitkan tagihan");
  await p.getByText("Menunggu transfer penjual.", { exact: false }).waitFor();
  await view(s);
  await click("Iklan saya");
  await p.getByText(/0123456789/).waitFor();
  await click("Saya sudah transfer");
  await p
    .getByText("Menunggu pemeriksaan mutasi bank.", { exact: false })
    .waitFor();
  await view(a);
  await openMenu("admin");
  await click("Promosi");
  await p.locator("[name=received]").waitFor();
  await layout("mutasi");
  await p.fill("[name=received]", "35000");
  await p.fill("[name=transfer_ref]", "TEST-1234");
  await click("Dana cocok, tayangkan");
  await p
    .getByText("Tautan setelah publikasi manual", { exact: false })
    .waitFor();
  await p.fill("input[name=link]", "https://www.instagram.com/p/test01/");
  await click("Simpan tautan publikasi");
  await p.getByText("Lihat publikasi Instagram", { exact: false }).waitFor();
  await click("Beranda");
  await p.getByText("DIPROMOSIKAN").waitFor();
  assert.equal(uploads, 1);
  console.log(
    "Owner settings, image conversion, promotion, Instagram record, notifications & favorites OK",
  );
  await view(s);
  await click("Iklan saya");
  await click("Edit produk");
  await p.fill("[name=stock]", "2");
  await p.fill("[name=price]", "240000");
  await click("Simpan perubahan");
  await p.getByText(/Stok 2 unit/).waitFor();
  await layout("iklan");
  await click("Kontak masuk (1)");
  await click("Laporkan kontak");
  await p.fill("textarea[name=reason]", "Spam pesan berulang");
  await click("Kirim laporan");
  await p.getByText("Laporan dikirim untuk ditinjau admin.").waitFor();
  await view(a);
  await openMenu("admin/laporan");
  await p.getByText(/Spam pesan berulang/).waitFor();
  assert.equal(
    await p.locator("select[name=decision] option[value=hide]").count(),
    0,
  );
  await view(s);
  await click("Iklan saya");
  await click("Tandai terjual");
  const form = p
    .locator("details")
    .filter({ has: p.locator("input[name=quantity]") });
  await form.locator("input[name=code]").fill(contact.code.slice(0, 8));
  await form.locator("[type=checkbox]").check();
  await click("Konfirmasi");
  await p.getByText(/Penjualan dicatat/).waitFor();
  await p.getByText("Salin undangan ulasan").waitFor();
  const sale = (await api("read")).sales[0];
  assert.equal(sale.quantity, 1);
  await p.getByText(sale.reference, { exact: false }).first().waitFor();
  assert.equal((await api("read")).posts[0].stock, 1);
  console.log("Seller, stock, reports, admin + invitation OK");
  await view(b);
  await p.evaluate((i) => (location.hash = "ulasan/" + i), sale.invite);
  await p.getByText("Barang sudah diterima").waitFor();
  await click("Barang sudah diterima");
  await p.locator("select[name=stars]").waitFor();
  await layout("ulasan");
  await p.selectOption("select[name=stars]", "5");
  await p.fill("textarea[name=review]", "Kondisi produk sesuai.");
  await click("Kirim ulasan");
  await p.getByText("Terima kasih atas ulasan Anda.").waitFor();
  await p.evaluate((i) => (location.hash = "toko/" + i), s);
  await p.locator('.view-toko a[href$="/ulasan"]').last().click();
  await p.getByText("Kondisi produk sesuai.").waitFor();
  await p
    .locator(".view-toko button")
    .getByText("Ikuti", { exact: true })
    .click();
  await p.getByText("Berhenti mengikuti").waitFor();
  await openMenu("mengikuti");
  await p.locator("article h3").getByText("Tas kulit").waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.locator("article a").first().click();
  await p.evaluate(() => {
    window.open = () => null;
  });
  await p.getByRole("button", { name: "Foto 2", exact: true }).click();
  const zoom = p.getByRole("button", { name: "Perbesar foto" });
  await zoom.press("ArrowLeft");
  assert.equal(
    await p.locator(".main-photo .image-count").textContent(),
    "1 / 2",
  );
  await zoom.click();
  await p.locator("dialog[open]").waitFor();
  await p.keyboard.press("Escape");
  await click("Chat WhatsApp");
  const link = await p
    .locator("a[href^='https://wa.me/']")
    .first()
    .getAttribute("href");
  assert(link.startsWith("https://wa.me/6281234567891?text="));
  assert(decodeURIComponent(link).includes("/#barang/" + id));
  assert(decodeURIComponent(link).includes("Kode kontak"));
  await view(s);
  await p.locator(".dock button").click();
  await p.locator("#listing").waitFor();
  await layout("jual");
  await p.fill("#listing [name=title]", "Kursi rotan");
  await p.selectOption("#listing [name=category]", "Furnitur");
  await p.selectOption("#listing [name=quality]", "Sangat Baik");
  await p.fill("#listing [name=price]", "100000");
  await p.fill("#listing [name=description]", "Masih sangat bagus dan kokoh");
  await p.setInputFiles("#listing input[type=file]", [
    {
      name: "satu.png",
      mimeType: "image/png",
      buffer: readFileSync("public/mascot/box.png"),
    },
    {
      name: "dua.png",
      mimeType: "image/png",
      buffer: readFileSync("public/mascot/box.png"),
    },
  ]);
  await p.fill("#listing [name=title]", "    ");
  await click("Ajukan iklan");
  await p.getByText(/Tulis nama minimal/).waitFor();
  assert.equal(uploads, 1);
  await p.fill("#listing [name=title]", "Kursi rotan");
  await click("Ajukan iklan");
  await p.getByText(/Ada dua foto yang sama/).waitFor();
  assert.equal(uploads, 1);
  await p.locator('.photo-list button:has-text("Hapus foto")').last().click();
  await p.setInputFiles("#listing input[type=file]", "public/mascot/phone.png");
  await click("Ajukan iklan");
  await p.getByText("Iklan disimpan.", { exact: false }).waitFor();
  assert.equal(uploads, 3);
  assert.equal(
    (await api("read")).posts.find((t) => t.title === "Kursi rotan").photos
      .length,
    2,
  );
  console.log("Two-photo upload -> seller listing OK");
  await view(x);
  await openMenu("profil");
  await p.fill("[name=name]", "Warga Uji");
  await p.fill("[name=phone]", "081234567898");
  await p.selectOption("[name=area]", { label: "Banyumas" });
  await click("Simpan profil");
  await click("Buat kode verifikasi");
  const linkWA = await p
    .getByText("Kirim lewat WhatsApp", { exact: false })
    .getAttribute("href");
  assert(linkWA.startsWith("https://wa.me/6281234567896?text="));
  const { challenge } = await api("read");
  assert(linkWA.includes(challenge.token));
  await view(a);
  await openMenu("admin");
  await click("Pengguna");
  await p.fill("[name=phone]", "+6281234567898");
  await p.fill("[name=token]", challenge.token);
  await click("Verifikasi pengirim");
  await p.getByText("Tersimpan.", { exact: false }).waitFor();
  await view(x);
  await openMenu("profil");
  await p.getByText(/Nomor .* sudah terverifikasi/).waitFor();
  await layout("profil");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log("WhatsApp challenge and sender verification OK");
  await db.exec("reset role");
  await run(
    "update unloved.ads set ends=now()-interval '1 hour' where state='live'",
  );
  await login(s);
  const heldItem = (await api("read")).posts.find(
    (t) => t.title === "Kursi rotan",
  );
  await api("promote", { id: heldItem.id, days: 1, design: false });
  await login(a);
  const bill = {
    id: heldItem.id,
    target: (await api("read")).ads.find((d) => d.post === heldItem.id).id,
  };
  await api("issue_invoice", bill);
  await login(s);
  await api("claim_payment", {
    ...bill,
    due_at: (await api("read")).ads.find((d) => d.id === bill.target).due_at,
  });
  await api("archive", { id: heldItem.id });
  await view(a);
  await openMenu("admin");
  await click("Promosi");
  await p.getByText("Transfer perlu diperiksa.").waitFor();
  await layout("transfer-terhenti");
  await p.getByLabel(/Hasil untuk penjual/).fill("Tindak lanjut sudah selesai");
  await click("Simpan hasil pemeriksaan");
  await p.getByText("Tindak lanjut sudah selesai", { exact: false }).waitFor();
  const reviewed = (await api("read")).ads.find((d) => d.id === bill.target);
  assert(
    reviewed.reviewed_at && !reviewed.paid_at && reviewed.state === "stopped",
  );
  await view(s);
  await click("Iklan saya");
  await p.getByText("Tindak lanjut sudah selesai", { exact: false }).waitFor();
  console.log("Interrupted payment report and review OK");
  assert.deepEqual(errs, []);
  console.log("Buyer, rating, following, mobile, WA target and draft OK");
} finally {
  await browser.close();
  await db.close();
}
