import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { safeNext } from "../src/lib/validation.ts";
for (const dest of [
  "/#home",
  "/#jual",
  "/#barang/12-ab",
  "/#admin/laporan",
  "/#ulasan/123",
]) {
  assert.equal(safeNext(dest), dest);
}
for (const dest of [
  "//example.org",
  "https://example.org",
  "/#//example.org",
  "/#foo\n",
  "/#foo?x=1",
  null,
  "/#" + "a".repeat(200),
]) {
  assert.equal(safeNext(dest), "/");
}
const db = new PGlite();
try {
  await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz default now(),deleted_at timestamptz,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(name text,bucket_id text,owner_id text);`);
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
  const [s, b, a, x] = Array.from({ length: 4 }, () => randomUUID());
  const run = async (str, ...args) => (await db.query(str, args)).rows[0];
  const api = async (op, data = {}) =>
    (await run("select public.unloved_v2($1,$2) r", op, JSON.stringify(data)))
      .r;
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
  await login(s);
  await api("profile", {
    phone: "081234567891",
    area: "Kembaran",
    name: "Seller",
  });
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
  await assert.rejects(api("contact", { id }), /Lengkapi/);
  await api("profile", {
    phone: "0812-3456 7892",
    area: "Sokaraja",
    name: "Pembeli",
  });
  await assert.rejects(api("settings", { rate: 1, brand: "Oo" }));
  const initialContact = await api("contact", { id });
  assert.equal(initialContact.phone, "6281234567891");
  const code = initialContact.code.slice(0, 8).toUpperCase();
  assert.equal((await api("contact", { id })).code, initialContact.code);
  await assert.rejects(api("sold", { id, code }));
  await api("favorite", { id, save: true });
  assert.deepEqual((await api("read")).favorites, [id]);
  await api("report", { id, reason: "test kasus" });
  await login(s);
  assert.deepEqual((await api("read")).favorites, []);
  const unread = await api("inbox");
  assert.equal(unread.filter((n) => n.title.includes("Kontak baru")).length, 1);
  assert(unread.some((n) => !n.seen));
  const seen = await api("seen", { ids: unread.map((n) => n.id) });
  assert(seen.every((n) => n.seen));
  await assert.rejects(
    api("promote", { id, days: 1, design: false, instagram: true }),
  );
  await login(a);
  await api("settings", {
    brand: "UnLoved",
    rate: 15000,
    promo_phone: "081234567890",
    ig_rate: 25000,
    design_rate: 3000,
  });
  assert((await api("inbox")).some((n) => n.title.includes("Laporan baru")));
  await login(s);
  await api("promote", { id, days: 1, design: false });
  await api("cancel_promo", { id, target: (await api("read")).ads[0].id });
  await assert.rejects(
    api("promote", { id, days: 1, design: false, quote: 10 }),
  );
  await api("promote", {
    id,
    days: 1,
    design: true,
    instagram: true,
    quote: 43000,
  });
  const promo = (await api("read")).ads.find((ad) => ad.state === "pending");
  assert.equal(promo.total, 43000);
  await login(a);
  await assert.rejects(api("publish", { id, target: promo.id, image: "a" }));
  await db.exec("reset role");
  await run("insert into storage.objects values('design','unloved-v2',$1)", a);
  await login(a);
  await api("publish", { id, target: promo.id, image: "design" });
  await assert.rejects(
    api("record_ig", { id, target: promo.id, link: "https://example.org" }),
  );
  await api("record_ig", {
    id,
    target: promo.id,
    link: "https://www.instagram.com/p/test123/",
  });
  await login();
  const guest = await api("read");
  assert.equal(guest.ads[0].image, "design");
  assert(!guest.ads[0].total && !guest.config.promo_phone);
  await assert.rejects(api("inbox"));
  await login(a);

  await login(s);
  await api("reserve", { id });
  await api("release", { id });
  const sellerView = await api("read");
  assert.equal(sellerView.contacts[0].code, undefined);
  assert(!JSON.stringify(sellerView.notices).includes(code));
  await assert.rejects(api("sold", { id, target: b }), /kode kontak/);
  await assert.rejects(
    api("sold", {
      id,
      code: code.startsWith("A") ? "B" + code.slice(1) : "A" + code.slice(1),
    }),
    /Kode tidak cocok/,
  );
  await api("sold", { id, code });
  const r = await api("read");
  assert.equal(r.ads.find((ad) => ad.id === promo.id).state, "stopped");
  let invite = r.sales[0].invite;
  assert.match(r.sales[0].reference, /^UL-[0-9A-F]{10}$/);
  await login(x);
  await api("read");
  await assert.rejects(api("confirm", { invite }));
  await login(b);
  await api("confirm", { invite });
  await api("review", { invite, stars: 5, review: "Sesuai iklan" });
  await assert.rejects(
    api("report", { id, reason: "Spam ulang" }),
    /masih diperiksa/,
  );
  assert.match((await api("read")).flags[0].ticket, /^LP-[0-9A-F]{10}$/);
  await assert.rejects(api("review", { invite, stars: 4, review: "Duplikat" }));
  await login(a);
  await api("settings", { brand: "Banyumas", rate: 16000 });
  await api("admin", { target: x });
  await login(x);
  await api("read");
  assert.equal((await api("read")).me.role, "admin");
  await assert.rejects(api("settings", { brand: "Xyz", rate: 100 }));
  assert.equal((await api("read")).flags[0].reason, "test kasus");
  await assert.rejects(api("dismiss", { id }), /alasan keputusan/);
  await api("dismiss", { id, resolution: "Sudah ditinjau" });
  assert.equal((await api("read")).flags[0].resolution, "Sudah ditinjau");
  await login(b);
  assert.equal((await api("read")).flags[0].decision, "dismiss");
  await login(s);
  const posted = await api("post", { ...item, title: "Jam tangan" });
  const second = posted.id;
  await assert.rejects(api("bump", { id: second }));
  await api("price", { id: second, price: 140000 });
  await api("block", { target: b });
  await login(b);
  await assert.rejects(api("contact", { id: second }));
  await login(s);
  await api("block", { target: b });
  await api("edit", { ...item, title: "Jam tangan baru", id: second });
  await login(x);
  await api("read");
  await assert.rejects(api("approve", { id: second, revision: 0 }));
  await api("approve", { id: second, revision: 2 });
  await login(b);
  const code2 = (await api("contact", { id: second })).code.slice(0, 8);
  await login(s);
  await api("sold", { id: second, target: b, code: code2 });
  const oldLink = (await api("read")).sales.find(
    (q) => q.post === second,
  ).invite;
  await api("correct", { id: second, target: b, code: code2 });
  await login(b);
  await assert.rejects(api("confirm", { invite: oldLink }));
  await login(a);
  await login(s);
  await assert.rejects(api("post", { ...item, title: "Baru", photos: ["a"] }));
  const legacy = (await api("post", { ...item, title: "Foto lama" })).id;
  await db.exec("reset role");
  await run(
    "update unloved.posts set photos=array['https://images.unsplash.com/photo-123'] where id=$1",
    legacy,
  );
  const example = {
    ...item,
    id: legacy,
    photos: ["https://images.unsplash.com/photo-123"],
    title: "Foto lama",
  };
  await login(b);
  await assert.rejects(api("edit", example));
  await login(s);
  await api("edit", { ...example, price: 39000, revision: 0 });
  const edited = (await api("read")).posts.find((p) => p.id === legacy);
  assert.equal(edited.status, "active");
  assert.equal(edited.price, 39000);
  await assert.rejects(api("edit", { ...example, revision: 0 }));
  await assert.rejects(api("edit", { ...example, photos: ["bad"] }));
  await api("edit", { ...example, title: "Revisi baru" });
  await api("edit", {
    ...example,
    title: "Revisi kedua",
    photos: [...example.photos, "a"],
  });
  assert.equal(
    (await api("read")).posts.find((p) => p.id === legacy).status,
    "pending",
  );
  await login(a);
  await api("approve", { id: legacy, revision: 3 });
  await api("profile", {
    phone: "081200000003",
    area: "Banyumas",
    name: "Owner",
  });
  const codeA = (await api("contact", { id: legacy })).code.slice(0, 8);
  await login(b);
  const codeB = (await api("contact", { id: legacy })).code.slice(0, 8);
  await api("follow", { target: s });
  await login(s);
  assert.equal(
    (await api("read")).members.find((m) => m.id === s).followers,
    1,
  );
  await api("report", { id: legacy, target: b, reason: "Spam kontak" });
  await assert.rejects(
    api("report", { id: legacy, target: x, reason: "Bukan kontak" }),
  );
  await login(x);
  const flag = (await api("read")).flags.find((f) => f.subject === b);
  await assert.rejects(api("hide", { id: legacy, flag: flag.id }));
  await api("dismiss", {
    id: legacy,
    flag: flag.id,
    resolution: "Kontak ditinjau",
  });
  await login(s);
  const listing = {
    ...example,
    title: "Revisi kedua",
    photos: [...example.photos, "a"],
    revision: 3,
  };
  await api("edit", { ...listing, stock: 3 });
  await api("promote", { id: legacy, days: 1, design: false });
  await login(a);
  await api("publish", {
    id: legacy,
    target: (await api("read")).ads.find((d) => d.post === legacy).id,
  });
  await login(s);
  await assert.rejects(
    api("sold", { id: legacy, code: codeB, target: b, quantity: 4 }),
  );
  await api("sold", {
    id: legacy,
    code: codeB,
    target: b,
    quantity: 2,
    revision: 4,
  });
  const partial = await api("read");
  const order = partial.sales.find((v) => v.post === legacy);
  assert.equal(order.quantity, 2);
  assert.equal(partial.posts.find((p) => p.id === legacy).stock, 1);
  assert.equal(partial.ads.find((d) => d.post === legacy).state, "live");
  await assert.rejects(api("sold", { id: legacy, code: codeB, target: b }));
  await assert.rejects(
    api("sold", { id: legacy, code: codeA, target: a, revision: 4 }),
  );
  await api("price", { id: legacy, price: 90000 });
  await api("sold", { id: legacy, code: codeA, target: a });
  const soldOut = await api("read");
  assert.equal(soldOut.posts.find((p) => p.id === legacy).stock, 0);
  assert.equal(soldOut.ads.find((d) => d.post === legacy).state, "stopped");
  const other = soldOut.sales.find((v) => v.post === legacy && v.buyer === a);
  await assert.rejects(api("correct", { id: legacy, code: codeA, target: a }));
  await login(b);
  await assert.rejects(api("confirm", { invite: other.invite }));
  await api("confirm", { invite: order.invite });
  await api("review", {
    invite: order.invite,
    stars: 4,
    review: "Dua barang sesuai",
  });
  await login(a);
  await api("confirm", { invite: other.invite });
  await api("review", { invite: other.invite, stars: 5, review: "Bagus" });
  await login();
  const pub = await api("read");
  const history = pub.sales.filter((t) => t.post === legacy);
  assert.equal(history.length, 2);
  assert(history.every((t) => !t.buyer && !t.invite && !t.reference));
  assert.equal(history.find((t) => t.stars === 4).snapshot.price, item.price);
  assert.equal(pub.stats, null);
  await login(a);
  assert.equal((await api("read")).stats.confirmed, 3);
  // A request for an item uses the same moderation and expiry rules without photos.
  await login(b);
  const wanted = (
    await api("post", {
      ...item,
      title: "Dicari tripod",
      photos: [],
      kind: "cari",
      price: 200000,
    })
  ).id;
  const pendingRequest = (await api("read")).posts.find((p) => p.id === wanted);
  assert.equal(pendingRequest.status, "pending");
  await login(a);
  await api("revise", { id: wanted, revision: 0, reason: "Lengkapi detail." });
  await login(b);
  assert((await api("inbox")).some((n) => n.title.includes("perlu revisi")));
  await api("edit", {
    ...item,
    id: wanted,
    title: "Dicari tripod",
    photos: [],
    kind: "cari",
    revision: 0,
    description: "Tinggi minimal 150 cm",
  });
  await login(a);
  await api("approve", { id: wanted, revision: 1 });
  await login(b);
  await assert.rejects(api("promote", { id: wanted, days: 1, design: false }));
  await assert.rejects(api("sold", { id: wanted, target: null }));
  await assert.rejects(api("renew", { id: wanted }));
  await db.exec("reset role");
  await run(
    "update unloved.posts set expires=now()-interval '1 second' where id=$1",
    wanted,
  );
  await login(s);
  await assert.rejects(api("contact", { id: wanted }));
  await login(b);
  assert.equal(
    (await api("read")).posts.find((p) => p.id === wanted).display,
    "expired",
  );
  await api("renew", { id: wanted });
  await login(s);
  await api("contact", { id: wanted });
  await login(b);
  await api("archive", { id: wanted });
  const mine = await api("inbox");
  await login(x);
  await api("seen", { ids: mine.map((n) => n.id) });
  await login(b);
  assert.deepEqual(mine, await api("inbox"));
  await login(a);
  // Simulate a fresh day. Multiple inquiries are allowed, payment happens off-site.
  await db.exec("reset role");
  await run(
    "update unloved.posts set created=now()-interval '2 days' where seller=$1",
    s,
  );
  await login(s);
  const suspicious = (await api("post", { ...item, title: "VSDFFHJD tester" }))
    .id;
  assert.equal(
    (await api("read")).posts.find((p) => p.id === suspicious).status,
    "pending",
  );
  const dis = (await api("post", { ...item, title: "Tas akhir", stock: 2 })).id;
  await login(b);
  const newCode = (await api("contact", { id: dis })).code.slice(0, 8);
  await api("report", { id: dis, reason: "Nomor mencurigakan" });
  await login(s);
  await assert.rejects(api("sold", { id: dis, code: newCode, external: true }));
  await api("sold", { id: dis, code: newCode });
  await api("sold", { id: dis, external: true });
  await login(b);
  const disputed = (await api("read")).sales.find((row) => row.post === dis);
  await api("deny", { invite: disputed.invite });
  await assert.rejects(
    api("review", { invite: disputed.invite, stars: 5, review: "Tidak sah" }),
  );
  const report = (await api("read")).flags.filter((f) => f.post === dis);
  assert.equal(report.length, 1);
  assert.equal(report[0].sale_reference, disputed.reference);
  assert.match(report[0].reason, /menyangkal/);
  await login(a);
  assert((await api("read")).flags.some((f) => f.ticket === report[0].ticket));
  await api("suspend", { target: b });
  await login(b);
  await assert.rejects(api("read"));
  console.log(
    "OK: permissions, moderation, contacts, flags, stock, reviews, promos, favorites, inbox, wanted, expiry and renewal",
  );
} catch (e) {
  console.error(e.message, e.where, e.position);
  process.exitCode = 1;
} finally {
  await db.close();
}
