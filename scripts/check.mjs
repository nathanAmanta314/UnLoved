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
    promo_phone: "081234567890",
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
  await assert.rejects(api("post", {}), /verifikasi/);
  await run("select set_config('test.method','password',false)");
  await assert.rejects(api("read"), /Google/);
  await run("select set_config('test.method','oauth',false)");
  await api("request_phone");
  const { challenge } = await api("read");
  await assert.rejects(api("request_phone"), /1 menit/);
  await login(a);
  assert.equal((await api("read")).challenge, null);
  await assert.rejects(
    api("verify_phone", { token: challenge.token, phone: "081234567892" }),
    /pengirim/,
  );
  await api("verify_phone", {
    token: challenge.token,
    phone: "+6281234567891",
  });
  await assert.rejects(
    api("verify_phone", { token: challenge.token, phone: "081234567891" }),
    /pengirim/,
  );
  await login(s);
  assert.equal((await api("read")).me.phone, "6281234567891");
  assert((await api("read")).me.verified_at);
  await assert.rejects(run("select * from unloved.phone_requests"));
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
  await assert.rejects(api("contact", { id }), /verifikasi/);
  await verify(b);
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
  const invoice = { id, target: promo.id };
  await api("issue_invoice", invoice);
  await assert.rejects(
    api("publish", {
      ...invoice,
      image: "design",
      received: 43000,
      transfer_ref: "TEST-001",
    }),
  );
  await login(s);
  assert.equal((await api("read")).ads[0].account_no, "0123456789");
  await assert.rejects(api("claim_payment", invoice), /Tagihan/);
  await assert.rejects(
    api("claim_payment", { ...invoice, due_at: "2020-01-01T00:00:00Z" }),
    /Tagihan/,
  );
  await api("claim_payment", {
    ...invoice,
    due_at: (await api("read")).ads[0].due_at,
  });
  await assert.rejects(api("cancel_promo", invoice));
  await login(a);
  await assert.rejects(
    api("publish", {
      ...invoice,
      image: "design",
      received: 1,
      transfer_ref: "TEST-001",
    }),
  );
  await api("publish", {
    ...invoice,
    image: "design",
    received: 43000,
    transfer_ref: "TEST-001",
  });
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
  assert(!JSON.stringify(guest).includes("0123456789"));
  assert(!JSON.stringify(guest).includes("TEST001"));
  assert(!guest.members.some((m) => m.id === b));
  await assert.rejects(api("inbox"));
  await login(a);

  await login(s);
  await api("reserve", { id });
  await assert.rejects(api("reserve", { id }), /Status pemesanan/);
  await api("release", { id });
  await assert.rejects(api("release", { id }), /Status pemesanan/);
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
  await api("sold", { id, code, revision: 0 });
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
  await assert.rejects(api("price", { id: second, price: 140000 }), /berubah/);
  await api("price", { id: second, price: 140000, revision: 0 });
  await assert.rejects(
    api("price", { id: second, price: 130000, revision: 0 }),
    /berubah/,
  );
  await api("block", { target: b, enabled: true });
  await api("block", { target: b, enabled: true });
  await login(b);
  await assert.rejects(api("contact", { id: second }));
  await login(s);
  await api("block", { target: b, enabled: false });
  await api("edit", {
    ...item,
    title: "Jam tangan baru",
    id: second,
    revision: 1,
  });
  await login(x);
  await api("read");
  await assert.rejects(api("approve", { id: second, revision: 0 }));
  await api("approve", { id: second, revision: 2 });
  await login(b);
  const code2 = (await api("contact", { id: second })).code.slice(0, 8);
  await login(s);
  await api("sold", { id: second, target: b, code: code2, revision: 2 });
  const oldLink = (await api("read")).sales.find(
    (q) => q.post === second,
  ).invite;
  const correction = {
    id: second,
    target: b,
    code: code2,
    previous_invite: oldLink,
  };
  await api("correct", correction);
  await assert.rejects(api("correct", correction), /berubah/);
  await login(b);
  await assert.rejects(api("confirm", { invite: oldLink }));
  await login(a);
  await login(s);
  await assert.rejects(api("post", { ...item, title: "Baru", photos: ["a"] }));
  await assert.rejects(
    api("post", {
      ...item,
      title: "Nama valid",
      description: "\n\t     \n\t   ",
    }),
    /deskripsi/,
  );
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
  await assert.rejects(api("contact", { id: legacy }), /contoh/);
  await login(s);
  await api("edit", { ...example, price: 39000, revision: 0 });
  const edited = (await api("read")).posts.find((p) => p.id === legacy);
  assert.equal(edited.status, "active");
  assert.equal(edited.price, 39000);
  await assert.rejects(api("edit", { ...example, revision: 0 }));
  await assert.rejects(
    api("edit", { ...example, photos: ["bad"], revision: 1 }),
  );
  await api("edit", { ...example, title: "Revisi baru", revision: 1 });
  await api("edit", {
    ...example,
    revision: 2,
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
    phone: "081234567890",
    area: "Banyumas",
    name: "Owner",
  });
  await verify(a);
  const codeA = (await api("contact", { id: legacy })).code.slice(0, 8);
  await login(b);
  const codeB = (await api("contact", { id: legacy })).code.slice(0, 8);
  await api("follow", { target: s, enabled: true });
  await api("follow", { target: s, enabled: true });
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
  const secondBill = {
    id: legacy,
    target: (await api("read")).ads.find((d) => d.post === legacy).id,
  };
  await api("issue_invoice", secondBill);
  await login(s);
  await api("claim_payment", {
    ...secondBill,
    due_at: (await api("read")).ads.find((d) => d.id === secondBill.target)
      .due_at,
  });
  await login(a);
  await assert.rejects(
    api("publish", { ...secondBill, received: 16000, transfer_ref: "test001" }),
    /sudah digunakan/,
  );
  await api("publish", {
    ...secondBill,
    received: 16000,
    transfer_ref: "TEST-002",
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
  await assert.rejects(
    api("sold", { id: legacy, code: codeB, target: b, revision: 5 }),
  );
  await assert.rejects(
    api("sold", { id: legacy, code: codeA, target: a, revision: 4 }),
  );
  await api("price", { id: legacy, price: 90000, revision: 5 });
  await api("sold", { id: legacy, code: codeA, target: a, revision: 6 });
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
  const dis = (await api("post", { ...item, title: "Tas akhir", stock: 3 })).id;
  await login(b);
  // A fresh time window. An expired code may only be replaced by the buyer.
  await db.exec("reset role");
  await run("update unloved.events set happened=now()-interval '2 days'");
  await login(b);
  const expiredCode = (await api("contact", { id: dis })).code.slice(0, 8);
  await db.exec("reset role");
  await run(
    "update unloved.contacts set valid_until=now()-interval '1 second' where post=$1",
    dis,
  );
  await login(s);
  await assert.rejects(
    api("sold", { id: dis, code: expiredCode }),
    /kedaluwarsa/,
  );
  await login(b);
  const newCode = (await api("contact", { id: dis })).code.slice(0, 8);
  assert.notEqual(expiredCode, newCode);
  await api("contact", { id: dis });
  await assert.rejects(api("contact", { id: dis }), /Batas chat/);
  await login(s);
  for (let n = 0; n < 5; n++)
    await assert.rejects(
      api("sold", { id: dis, code: "invalid" }),
      /kode kontak/,
    );
  await assert.rejects(api("sold", { id: dis, code: newCode }), /10 menit/);
  await db.exec("reset role");
  await run(
    "update unloved.events set happened=now()-interval '11 minutes' where action='wrong_code'",
  );
  await login(b);
  await api("report", { id: dis, reason: "Nomor mencurigakan" });
  await login(s);
  await assert.rejects(api("sold", { id: dis, code: newCode, external: true }));
  await api("promote", { id: dis, days: 1, design: false });
  await login(a);
  const held = {
    id: dis,
    target: (await api("read")).ads.find((d) => d.post === dis).id,
  };
  await api("issue_invoice", held);
  await login(s);
  await api("claim_payment", {
    ...held,
    due_at: (await api("read")).ads.find((d) => d.id === held.target).due_at,
  });
  await api("sold", { id: dis, code: newCode, revision: 0 });
  await assert.rejects(api("sold", { id: dis, external: true }), /berubah/);
  const outside = { id: dis, external: true, revision: 1 };
  await api("sold", outside);
  await assert.rejects(api("sold", outside), /berubah/);
  assert.equal((await api("read")).posts.find((p) => p.id === dis).stock, 1);
  await api("sold", { ...outside, revision: 2 });
  const review = { ...held, note: "Pemeriksaan mutasi selesai" };
  await assert.rejects(api("review_stopped", review));
  await login(a);
  const stopped = (await api("read")).ads.find((d) => d.id === held.target);
  assert.equal(stopped.state, "stopped");
  assert.ok(stopped.claimed_at && stopped.bank && !stopped.reviewed_at);
  await assert.rejects(api("review_stopped", { ...held, note: " " }));
  await api("review_stopped", review);
  await assert.rejects(api("review_stopped", review));
  await login(s);
  const closed = (await api("read")).ads.find((d) => d.id === held.target);
  assert.ok(closed.reviewed_at && !closed.paid_at && !closed.bank);
  assert.equal(closed.note, review.note);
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
  await login(b);
  await assert.rejects(
    api("profile", {
      name: "Pembeli",
      area: "Banyumas",
      phone: "+62081234567892",
    }),
    /nomor/,
  );
  await assert.rejects(
    api("profile", { name: "Pembeli", area: "Banyumas", phone: "081234567" }),
    /nomor/,
  );
  await assert.rejects(
    api("profile", {
      name: "Admin UnLoved",
      area: "Banyumas",
      phone: "081234567892",
    }),
    /nama/,
  );
  await api("profile", {
    name: "Pembeli",
    area: "Banyumas",
    phone: "+62 812-3456-7891",
  });
  assert.equal((await api("read")).me.verified_at, null);
  await db.exec("reset role");
  await run(
    "update unloved.events set happened=now()-interval '2 days' where actor=$1",
    b,
  );
  await login(b);
  await api("request_phone");
  const duplicate = (await api("read")).challenge;
  await login(a);
  await assert.rejects(
    api("verify_phone", { phone: "081234567891", token: duplicate.token }),
    /sudah dipakai/,
  );
  await db.exec("reset role");
  await run(
    "update unloved.phone_requests set expires=now()-interval '1 second' where member=$1",
    b,
  );
  await login(a);
  await assert.rejects(
    api("verify_phone", { phone: "081234567891", token: duplicate.token }),
    /pengirim/,
  );
  await login(b);
  assert.equal((await api("read")).challenge, null);
  assert.equal((await run("select unloved.can_upload() ok")).ok, false);
  await login(s);
  assert.equal((await run("select unloved.can_upload() ok")).ok, true);
  await db.exec("reset role");
  await run(
    "insert into storage.objects(name,owner_id,bucket_id) select $1::text||'/'||n||'.webp',$1,'unloved-v2' from generate_series(1,36) as n",
    s,
  );
  await login(s);
  assert.equal((await run("select unloved.can_upload() ok")).ok, false);
  await login(a);
  await api("suspend", { target: b });
  await login(b);
  await assert.rejects(api("read"));
  console.log(
    "OK: Google sessions, verification, quotas, payments, permissions, moderation, contacts, flags, stock, reviews, promos, favorites, inbox, wanted, expiry and renewal",
  );
} catch (e) {
  console.error(e.stack, e.where, e.position);
  process.exitCode = 1;
} finally {
  await db.close();
}
