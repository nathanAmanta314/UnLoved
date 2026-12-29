-- Keep existing ad history. A seller's transfer report is never proof of payment.
alter table unloved.ads add column reviewed_at timestamptz;
create index contacts_by_buyer on unloved.contacts(buyer,created desc);
create index reports_by_member on unloved.flags(reporter,created desc);
create index promos_by_post on unloved.ads(post,state);
create index sales_by_buyer on unloved.sales(buyer,created desc);
create index posts_by_seller on unloved.posts(seller,status,created desc);

-- Covers all transitions, including account suspension and phone changes.
create function unloved.notify_stopped_claim() returns trigger language plpgsql
 set search_path=pg_catalog,unloved as $$
declare item posts%rowtype;
begin
 select * into item from posts where id=new.post;
 insert into notices(recipient,title,route)
 select id,'Periksa transfer promosi terhenti · '||item.title,'admin/promosi'
 from members where role in ('owner','admin') and not suspended and id<>item.seller;
 insert into notices(recipient,title,route) values(item.seller,'Promosi terhenti, laporan transfer menunggu pemeriksaan · '||item.title,'milik');
 return new;
end $$;
revoke all on function unloved.notify_stopped_claim() from public,anon,authenticated;
create trigger stopped_claim after update of state on unloved.ads for each row
 when (old.state='pending' and new.state='stopped' and new.claimed_at is not null)
 execute function unloved.notify_stopped_claim();

-- Preserve the existing RPC signature, grants, Google session and quota checks.
create or replace function unloved.market(op text, data jsonb) returns jsonb language plpgsql security definer
 set search_path=pg_catalog,unloved as $$
declare
 uid uuid:=auth.uid(); self members%rowtype; p posts%rowtype; sale sales%rowtype;
 pid uuid:=nullif(data->>'id','')::uuid; other uuid:=nullif(data->>'target','')::uuid;
 staff boolean:=false; result jsonb; tel text; imgs text[]; post_state text; ad ads%rowtype; qty int; banner text; amount integer;
 challenge phone_requests%rowtype; cfg config%rowtype; bank_ref text;
begin
 if op is null then raise exception 'Operasi tidak valid.'; end if;
 if uid is not null then
   if not unloved.google_session() then raise exception 'Sesi nonaktif. Keluar lalu masuk kembali dengan Google.'; end if;
   insert into members(id,name,avatar)
    select id,case when unloved.safe_name(raw_user_meta_data->>'full_name') then trim(raw_user_meta_data->>'full_name') else 'Warga Banyumas' end,
     case when raw_user_meta_data->>'avatar_url' like 'https://lh3.googleusercontent.com/%' then raw_user_meta_data->>'avatar_url' end
    from auth.users where id=uid on conflict do nothing;
   select * into self from members where id=uid for update;
   if self.suspended then raise exception 'Akun ditangguhkan. Hubungi pengelola.'; end if;
   staff:=self.role in ('owner','admin');
 elsif op <> 'read' then raise exception 'Silakan masuk.'; end if;

 if op<>'read' and (data is null or jsonb_typeof(data)<>'object' or octet_length(data::text)>16000) then raise exception 'Permintaan tidak valid.';end if;
 if op='inbox' then return unloved.inbox(uid);end if;
 if op='seen' then
  update notices set seen=true where recipient=uid and id in (select jsonb_array_elements_text(data->'ids')::uuid);
  return unloved.inbox(uid);
 end if;
 if op='read' then
 select jsonb_build_object(
 'config',(select case when self.role='owner' then to_jsonb(c) else
    (to_jsonb(c)-'bank'-'account_no'-'beneficiary'-'promo_phone') ||
    jsonb_build_object('verification_ready',c.promo_phone is not null,'payment_ready',c.bank is not null) end from config c),
 'challenge',(select jsonb_build_object('token',r.token,'expires',r.expires,'destination',c.promo_phone)
   from phone_requests r cross join config c where r.member=uid and r.expires>now() and r.phone=self.phone and c.promo_phone is not null),
 'notices',unloved.inbox(uid),
 'favorites',coalesce((select jsonb_agg(post order by saved_at desc) from favorites where member=uid),'[]'),
 'me',case when uid is not null then to_jsonb(self) end,
 'members',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'area',m.area,'avatar',m.avatar,'suspended',m.suspended,'verified',case when staff or uid=m.id then m.verified_at is not null end,'followers',(select count(*) from relations f join members fan on fan.id=f.actor where f.kind='follow' and f.target=m.id and not fan.suspended),'role',case when staff then m.role end,'approved',case when staff then m.approved end)) from members m where staff or (not m.suspended and (m.id=uid or exists(select from posts mp where mp.seller=m.id and (mp.status='sold' or (mp.status='active' and mp.expires>now()))) or exists(select from relations mr where mr.actor=uid and mr.target=m.id) or exists(select from contacts mc join posts mt on mt.id=mc.post where (mc.buyer=uid and mt.seller=m.id) or (mc.buyer=m.id and mt.seller=uid))))),'[]'),
 'posts',coalesce((select jsonb_agg(to_jsonb(x) order by x.bumped desc) from (
   select a.id,a.seller,a.kind,a.title,a.description,a.price,a.area,a.category,a.quality,a.stock,a.photos,a.negotiable,a.status,a.created,a.expires,a.bumped,a.reserved,a.revision,a.sold_at,case when a.seller=uid or staff then (select count(*) from contacts where post=a.id) end as inquiries,
   (m.verified_at is not null and not m.suspended) as contactable,
   case when a.status='active' and a.expires<=now() then 'expired' when a.status='active' and a.reserved>now() then 'reserved' else a.status end as display,
   case when a.seller=uid or staff then a.reason end as feedback
   from posts a join members m on m.id=a.seller where staff or a.seller=uid or (
    not m.suspended and (a.status='sold' or (a.status='active' and a.expires>now()))
    and not exists(select from relations where kind='block' and ((actor=uid and target=m.id) or (target=uid and actor=m.id)))
   ) order by a.bumped desc limit 1000
 ) x),'[]'),
 'relations',coalesce((select jsonb_agg(to_jsonb(r)) from relations r where r.actor=uid),'[]'),
 'contacts',coalesce((select jsonb_agg(case when c.buyer=uid and c.valid_until>now() then to_jsonb(c) else to_jsonb(c)-'code' end order by c.created desc) from contacts c join posts a on a.id=c.post where c.buyer=uid or a.seller=uid),'[]'),
 'sales',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'quantity',s.quantity,'snapshot',s.snapshot,'seller',a.seller,'post',s.post,'answer',s.answer,'stars',s.stars,'review',s.review,'reviewed_at',s.reviewed_at,'created',s.created,
 'reference',case when staff or uid in (s.buyer,a.seller) then s.reference end,
 'buyer',case when uid in (s.buyer,a.seller) then s.buyer end,'invite',case when uid in (s.buyer,a.seller) then s.invite end) order by s.created desc)
 from sales s join posts a on a.id=s.post where a.seller=uid or s.buyer=uid or staff or (s.answer='confirmed' and a.status in ('active','sold') and exists(select from members m where m.id=a.seller and not m.suspended) and not exists(select from relations r where r.kind='block' and ((r.actor=uid and r.target=a.seller) or (r.actor=a.seller and r.target=uid))))),'[]'),
 'flags',coalesce((select jsonb_agg(to_jsonb(f) order by f.created desc) from flags f where staff or reporter=uid),'[]'),
 'stats',case when staff then jsonb_build_object('sellers',(select count(distinct seller) from posts where kind='jual' and status in ('active','sold') and created>=now()-interval '30 days'),'confirmed',(select count(*) from sales where answer='confirmed' and created>=now()-interval '30 days')) end,
 'ads',coalesce((select jsonb_agg(case when staff or a.seller=uid then (to_jsonb(d)-'transfer_ref'-'reconciled_by'-'account_no'-'bank'-'beneficiary') ||
   case when (d.state='pending' and (d.due_at>now() or d.claimed_at is not null))
     or (staff and d.state='stopped' and d.claimed_at is not null and d.reviewed_at is null)
     then jsonb_build_object('bank',d.bank,'account_no',d.account_no,'beneficiary',d.beneficiary)
     else '{}'::jsonb end else jsonb_build_object('post',d.post,'state',d.state,'ends',d.ends,'image',d.image) end order by d.created desc) from ads d join posts a on a.id=d.post where staff or a.seller=uid or (d.state='live' and d.ends>now() and a.status='active' and a.expires>now() and exists(select from members m where m.id=a.seller and not m.suspended) and not exists(select from relations r where r.kind='block' and ((r.actor=uid and r.target=a.seller) or (r.actor=a.seller and r.target=uid)) ))),'[]')
 ) into result;
 return result;
 end if;
 -- Serialize quotas with the member row locked above. Failed checks must commit to count.
 if op in ('post','edit','price','bump','renew','reserve','contact','report','promote','sold','correct','follow','claim_payment')
   and self.verified_at is null then raise exception 'Lengkapi profil dan verifikasi WhatsApp terlebih dahulu.'; end if;
 if op in ('profile','edit','price','reserve','release','follow','block','promote','correct','favorite')
   and (select count(*) from events where actor=uid and action=op and happened>now()-interval '1 hour') >=
     (case when op in ('profile','promote','correct') then 5 when op in ('follow','favorite','block') then 40 else 12 end)
   then raise exception 'Batas perubahan per jam tercapai.'; end if;
 if op='request_phone' then
   if self.verified_at is not null or self.phone is null or self.phone !~ '^628[0-9]{8,11}$' then raise exception 'Simpan nomor WhatsApp Indonesia yang belum diverifikasi.';end if;
   if (select promo_phone is null from config) then raise exception 'WhatsApp admin belum diatur Owner.';end if;
   if (select count(*) from events where actor=uid and action=op and happened>now()-interval '24 hours')>=3
     or exists(select from events where actor=uid and action=op and happened>now()-interval '1 minute') then raise exception 'Tunggu 1 menit. Maksimal 3 kode per 24 jam.';end if;
   insert into phone_requests(member,token,phone,expires) values(uid,upper(left(replace(gen_random_uuid()::text,'-',''),16)),self.phone,now()+interval '20 minutes')
    on conflict(member) do update set token=excluded.token,phone=excluded.phone,expires=excluded.expires;
   insert into events(actor,action) values(uid,op);
   return '{}'::jsonb;
 elsif op='verify_phone' and staff then
   if (select count(*) from events where actor=uid and action='bad_verification' and happened>now()-interval '10 minutes')>=10 then raise exception 'Terlalu banyak kode salah. Tunggu 10 menit.';end if;
   tel:=unloved.phone_id(data->>'phone');
   select * into challenge from phone_requests r where r.token=upper(trim(data->>'token')) and r.phone=tel and r.expires>now();
   if not found or (challenge.member=uid and (self.role<>'owner' or tel is distinct from (select promo_phone from config))) then
     insert into events(actor,action) values(uid,'bad_verification');
     return jsonb_build_object('error','Periksa nomor pengirim dan kode yang masih berlaku. Verifikasi sendiri hanya untuk nomor layanan Owner.');
   end if;
   perform 1 from members where id=challenge.member and phone=tel and not suspended and verified_at is null for update;
   if not found then raise exception 'Akun sudah berubah atau ditangguhkan.';end if;
   delete from phone_requests where member=challenge.member and token=challenge.token and phone=tel and expires>now();
   if not found then raise exception 'Kode tidak berlaku.';end if;
   perform pg_advisory_xact_lock(hashtext(tel));
   if exists(select from members where phone=tel and verified_at is not null) then raise exception 'Nomor sudah dipakai akun terverifikasi.';end if;
   update members set verified_at=now() where id=challenge.member;
   insert into events(actor,action,target) values(uid,op,challenge.member);
   insert into notices(recipient,title,route) values(challenge.member,'WhatsApp berhasil diverifikasi','profil');
   return '{}'::jsonb;
 end if;
 if pid is not null then select * into p from posts where id=pid for update; end if;
 -- Only legacy sample listings have exclusively externally seeded photos.
 if op in ('contact','promote') and cardinality(p.photos)>0 and not exists(
    select from unnest(p.photos) as photos(key) where key not like 'https://images.unsplash.com/%'
 ) then raise exception 'Iklan contoh tidak dapat dihubungi atau dipromosikan.';end if;
 if op='favorite' then
 if (data->>'save')::boolean then
  if p.id is null or p.status not in ('active','sold') or exists(select from members where id=p.seller and suspended)
    or exists(select from relations where kind='block' and ((actor=uid and target=p.seller) or (target=uid and actor=p.seller))) then raise exception 'Barang tidak tersedia.';end if;
  insert into favorites(member,post) values(uid,pid) on conflict do nothing;
 else delete from favorites where member=uid and post=pid;end if;
 insert into events(actor,action,target) values(uid,op,pid);
 return jsonb_build_object('id',pid);
 elsif op='profile' then
 tel:=unloved.phone_id(data->>'phone');
 if not unloved.safe_name(data->>'name') and not (staff and data->>'name'=self.name) then raise exception 'Gunakan nama pribadi tanpa kontak atau sebutan admin.';end if;
 if self.name is distinct from trim(data->>'name') and exists(select from events where actor=uid and action='name_change' and happened>now()-interval '7 days') then raise exception 'Nama hanya dapat diubah sekali per 7 hari.';end if;
 if self.name is distinct from trim(data->>'name') then insert into events(actor,action) values(uid,'name_change');end if;
 if tel is null or tel !~ '^628[0-9]{8,11}$' then raise exception 'Periksa nomor WhatsApp Indonesia.'; end if;
 if data->>'area' is null or data->>'area' not in ('Ajibarang','Banyumas','Baturraden','Cilongok','Gumelar','Jatilawang','Kalibagor','Karanglewas','Kebasen','Kedungbanteng','Kembaran','Kemranjen','Lumbir','Patikraja','Pekuncen','Purwojati','Purwokerto Barat','Purwokerto Selatan','Purwokerto Timur','Purwokerto Utara','Rawalo','Sokaraja','Somagede','Sumbang','Sumpiuh','Tambak','Wangon') then raise exception 'Pilih kecamatan.'; end if;
 update members set name=trim(data->>'name'),area=data->>'area',phone=tel,
   verified_at=case when phone=tel then verified_at end where id=uid;
 if self.phone is distinct from tel then
 if (select count(*) from events where actor=uid and action='number_change' and happened>now()-interval '24 hours')>=3 then raise exception 'Maksimal tiga perubahan nomor per 24 jam.';end if;
 insert into events(actor,action) values(uid,'number_change');
 delete from phone_requests where member=uid;
 update members set approved=false,verified_at=null where id=uid;
 update contacts set valid_until=now(),code=gen_random_uuid() where buyer=uid or post in (select id from posts where seller=uid);
 update ads set state='stopped' where state in ('pending','live') and post in (select id from posts where seller=uid and status='active');
 update posts set status='pending', revision=revision+1 where seller=uid and status='active';
 end if;
 elsif op in ('post','edit') then
 if length(regexp_replace(coalesce(data->>'title',''),'^[[:space:]]+|[[:space:]]+$','','g')) not between 3 and 100
    or length(regexp_replace(coalesce(data->>'description',''),'^[[:space:]]+|[[:space:]]+$','','g')) not between 10 and 800
    then raise exception 'Periksa nama barang (3–100 karakter) dan deskripsi (10–800 karakter).';end if;
 if self.phone is null then raise exception 'Lengkapi WhatsApp dan kecamatan.'; end if;
 if op='edit' and (p.seller is distinct from uid or p.status not in ('active','revision','pending') or p.kind is distinct from data->>'kind') then raise exception 'Tidak bisa mengedit iklan ini.'; end if;
 if op='edit' and p.revision is distinct from (data->>'revision')::int then raise exception 'Iklan berubah. Muat ulang sebelum mengedit.';end if;
 qty:=case when data->>'kind'='jual' then coalesce((data->>'stock')::integer,p.stock,1) else 1 end;
 if qty not between 1 and 999 then raise exception 'Stok harus 1 sampai 999.';end if;
 if data->>'kind'='jual' then
 imgs:=array(select jsonb_array_elements_text(data->'photos'));
 if (cardinality(imgs) not between 2 and 6 and not (op='edit' and cardinality(imgs)=1 and imgs=p.photos)) or (select count(distinct v) from unnest(imgs) v)<>cardinality(imgs) then raise exception 'Gunakan 2 sampai 6 foto berbeda.'; end if;
 if exists(select from unnest(imgs) v where not (op='edit' and v=any(p.photos)) and not exists(select from storage.objects o where o.bucket_id='unloved-v2' and o.name=v and o.owner_id=uid::text)) then raise exception 'Foto harus diunggah sendiri.'; end if;
 else imgs:='{}'; end if;
 if trim(data->>'title')||' '||(data->>'description') ~* '(https?://|www\.|wa\.me|t\.me/|chat\.whatsapp|(^|[^0-9])(\+?62|0)[ .-]*8([ .-]*[0-9]){8,11}([^0-9]|$))' then raise exception 'Hapus tautan dan nomor telepon dari iklan.';end if;
 if exists(select from posts where seller=uid and id is distinct from pid and status in ('active','pending') and regexp_replace(lower(title),'[^[:alnum:]]','','g')=regexp_replace(lower(data->>'title'),'[^[:alnum:]]','','g')) then raise exception 'Judul sudah digunakan.'; end if;
 -- A suspicious listing is queued for a human decision, never automatically banned.
 post_state:=case when not self.approved or (data->>'price')::bigint<1000 or
   trim(data->>'title') ~* '([[:alpha:]])\1{4,}|[bcdfghjklmnpqrstvwxyz]{5,}' or
   lower(trim(data->>'title'))=lower(trim(data->>'description')) or
   trim(data->>'title')||' '||trim(data->>'description') ~* '(^|[[:space:]])(wa[[:space:]]*[:+-]?|0|62)8[0-9 -]{8,14}([[:space:]]|$)' or
   (op='edit' and (p.status<>'active' or p.title is distinct from data->>'title' or p.description is distinct from data->>'description'
   or p.category is distinct from data->>'category' or p.photos is distinct from imgs))
   then 'pending' else 'active' end;
 if op='post' and not self.approved and exists(select from posts where seller=uid and status in ('pending','revision')) then raise exception 'Selesaikan pengajuan pertama lebih dahulu.'; end if;
 if op='post' then
 if pid is not null then raise exception 'ID dihasilkan otomatis.';end if;
 perform pg_advisory_xact_lock(hashtext(self.phone));
 if (select count(*) from posts a join members m on a.seller=m.id where (a.seller=uid or m.phone=self.phone) and a.created>now()-interval '24 hours')>=3 then raise exception 'Batas tiga iklan per 24 jam.';end if;
 insert into posts(stock,seller,kind,title,description,price,area,category,quality,photos,negotiable,status,expires)
 values(qty,uid,data->>'kind',data->>'title',data->>'description',(data->>'price')::bigint,data->>'area',data->>'category',data->>'quality',imgs,(data->>'negotiable')::boolean,post_state,now()+interval '30 days') returning id into pid;
 else
 update posts set stock=qty,title=data->>'title',description=data->>'description',price=(data->>'price')::bigint,area=data->>'area',category=data->>'category',quality=data->>'quality',photos=imgs,negotiable=(data->>'negotiable')::boolean,status=post_state,reason=null,revision=revision+1 where id=pid and kind=data->>'kind';
 end if;
 elsif op='contact' then
 if self.phone is null or self.area is null then raise exception 'Lengkapi nomor WhatsApp dan kecamatan di profil Anda.'; end if;
 if p.id is null or p.status<>'active' or p.expires<=now() or p.reserved>now() or p.seller=uid or exists(select from relations where kind='block' and ((actor=uid and target=p.seller) or (target=uid and actor=p.seller))) then raise exception 'Kontak tidak tersedia.'; end if;
 if (select count(*) from events where actor=uid and action='contact' and happened>now()-interval '10 minutes')>=6
   or (select count(*) from events where actor=uid and action='contact' and target=pid and happened>now()-interval '10 minutes')>=3
   or (select count(*) from events where actor=uid and action='contact' and happened>now()-interval '24 hours')>=30
   then raise exception 'Batas chat tercapai. Lanjutkan percakapan di WhatsApp.';end if;
 select phone into tel from members where id=p.seller and not suspended and verified_at is not null;
 if tel is null then raise exception 'Pemilik iklan perlu memverifikasi WhatsApp.';end if;
 if not exists(select from contacts where post=pid and buyer=uid) and (select count(*) from contacts where buyer=uid and created>now()-interval '24 hours')>=15 then raise exception 'Batas kontak harian tercapai.';end if;
 insert into contacts(post,buyer) values(pid,uid) on conflict (post,buyer) do update
   set code=gen_random_uuid(),valid_until=now()+interval '7 days' where contacts.valid_until<=now();
 insert into events(actor,action,target) values(uid,op,pid);
 return jsonb_build_object('phone',tel,'code',(select code from contacts where post=pid and buyer=uid));
 elsif op in ('reserve','release','bump','renew','archive','price','sold','correct') then
 if p.seller is distinct from uid then raise exception 'Hanya pemilik.'; end if;
 if op='correct' then
 if data->>'sale' is null and (select count(*) from sales where post=pid)<>1 then raise exception 'Pilih transaksi.';end if;
 select * into sale from sales where post=pid and (data->>'sale' is null or id=(data->>'sale')::uuid) for update;
 if sale.post is null or sale.answer is not null then raise exception 'Undangan sudah digunakan.'; end if;
 if sale.invite is distinct from (data->>'previous_invite')::uuid then raise exception 'Undangan sudah berubah. Muat ulang dahulu.';end if;
 elsif op='archive' and p.status in ('revision','pending') then null;
 elsif p.status<>'active' or (p.expires<=now() and op not in ('renew','archive')) then raise exception 'Periksa masa aktif iklan.'; end if;
 if op='archive' then update posts set status='archived' where id=pid;
 elsif op='price' then
   if p.revision is distinct from (data->>'revision')::int then raise exception 'Harga atau iklan berubah. Muat ulang dahulu.';end if;
   update posts set price=(data->>'price')::bigint,revision=revision+1,status=case when (data->>'price')::bigint<1000 then 'pending' else status end where id=pid;
 elsif op='bump' then
 if p.bumped>now()-interval '7 days' or p.reserved>now() then raise exception 'Naikkan setiap 7 hari untuk barang tersedia.';end if;
 update posts set bumped=now() where id=pid;
 elsif op='renew' then
 if p.expires>now() then raise exception 'Iklan masih aktif.';end if;
 update posts set expires=now()+interval '30 days',bumped=now(),reserved=null where id=pid;
 elsif op in ('reserve','release') then
   if (op='reserve')=coalesce(p.reserved>now(),false) then raise exception 'Status pemesanan sudah berubah. Muat ulang dahulu.';end if;
   update posts set reserved=case when op='reserve' then now()+interval '24 hours' end where id=pid;
 else
 -- A UUID or a name in the seller's inbox is insufficient to select a buyer.
 if data->>'external' = 'true' then
   if other is not null or nullif(trim(data->>'code'),'') is not null then raise exception 'Pilih satu jenis transaksi.';end if;
 elsif op in ('sold','correct') then
   if (select count(*) from events where actor=uid and action='wrong_code' and happened>now()-interval '10 minutes')>=6 then raise exception 'Terlalu banyak kode salah. Tunggu 10 menit.';end if;
   if coalesce(trim(data->>'code'),'') !~ '^[a-fA-F0-9]{8}$' then
    insert into events(actor,action,target) values(uid,'wrong_code',pid);
    return jsonb_build_object('error','Masukkan 8 karakter kode kontak dari pesan pembeli.');
   end if;
   select c.buyer into other from contacts c
     where c.post=pid and c.valid_until>now() and left(c.code::text,8)=lower(trim(data->>'code'));
   if not found or (data->>'target' is not null and other is distinct from (data->>'target')::uuid) then
     insert into events(actor,action,target) values(uid,'wrong_code',pid);
     return jsonb_build_object('error','Kode tidak cocok dengan iklan ini atau sudah kedaluwarsa. Periksa pesan WhatsApp pembeli.');
   end if;
 end if;
 if p.kind<>'jual' or (other is not null and (not exists(select from contacts c join members b on b.id=c.buyer where c.post=pid and c.buyer=other and not b.suspended and b.verified_at is not null) or exists(select from relations where kind='block' and ((actor=uid and target=other) or (actor=other and target=uid))))) then raise exception 'Pembeli tidak sesuai.';end if;
 if op='sold' then
 qty:=coalesce((data->>'quantity')::int,1);
 if qty not between 1 and p.stock then raise exception 'Jumlah melebihi stok tersedia.';end if;
 if p.revision is distinct from (data->>'revision')::int then raise exception 'Stok atau iklan berubah. Muat ulang dahulu.';end if;
 if exists(select from sales where post=pid and buyer=other) then raise exception 'Pembeli sudah tercatat untuk iklan ini.'; end if;
 update posts set stock=p.stock-qty,revision=revision+1,reserved=null,
 status=case when p.stock=qty then 'sold' else 'active' end,sold_at=case when p.stock=qty then now() end where id=pid;
 insert into sales(post,buyer,quantity,snapshot) values(pid,other,qty,jsonb_build_object('title',p.title,'price',p.price,'area',p.area,'quality',p.quality,'category',p.category,'photo',p.photos[1]));
 else
 if exists(select from sales where post=pid and buyer=other and id<>sale.id) then raise exception 'Pembeli sudah tercatat.';end if;
 update sales set buyer=other,invite=gen_random_uuid(),created=now(),reference=default where id=sale.id; end if;
 end if;
 elsif op in ('confirm','deny','review') then
 select * into sale from sales where invite=(data->>'invite')::uuid and buyer=uid for update;
 if sale.post is null or sale.created<=now()-interval '7 days' then raise exception 'Undangan tidak sesuai atau kedaluwarsa.';end if;
 if op='review' then
 if not exists(select from posts a join members m on m.id=a.seller where a.id=sale.post and not m.suspended) then raise exception 'Penjual tidak aktif.';end if;
 if data->>'review' ~* '(https?://|www\.|wa\.me|t\.me/|(\+?62|0)[ .-]*8([ .-]*[0-9]){8,11})' then raise exception 'Hapus kontak dan tautan dari ulasan.';end if;
 if length(trim(coalesce(data->>'review','')))=0 then raise exception 'Tuliskan pengalaman Anda.';end if;
 if sale.answer is distinct from 'confirmed' or sale.stars is not null or data->>'stars' is null then raise exception 'Ulasan tidak dapat dikirim.';end if;
 update sales set stars=(data->>'stars')::int,review=data->>'review',reviewed_at=now() where id=sale.id;
 else
 if sale.answer is not null then raise exception 'Sudah dijawab.'; end if;
 update sales set answer=case when op='confirm' then 'confirmed' else 'denied' end where id=sale.id;
 if op='deny' then
    insert into flags(post,reporter,subject,reason,sale_reference)
    values(sale.post,uid,(select seller from posts where id=sale.post),'Pembeli menyangkal transaksi',sale.reference)
    on conflict (reporter,post,subject) where decision is null do update
      set sale_reference=excluded.sale_reference,
          reason='Pembeli menyangkal transaksi · '||left(flags.reason,550);
   end if;
 end if;
 elsif op in ('follow','block') then
 if other is null or other=uid or jsonb_typeof(data->'enabled') is distinct from 'boolean' then raise exception 'Pilih akun dan tindakan yang sesuai.';end if;
 if not (data->>'enabled')::boolean then
   delete from relations where actor=uid and target=other and kind=op;
 else
 if not exists(select from members where id=other and not suspended) then raise exception 'Akun tidak tersedia.';end if;
 if op='follow' and exists(select from relations where kind='block' and ((actor=uid and target=other) or (target=uid and actor=other))) then raise exception 'Tidak dapat mengikuti akun yang diblokir.';end if;
 if op='block' then
 delete from notices where recipient in (uid,other) and route in (select 'barang/'||id from posts where seller=case when recipient=uid then other else uid end);
 delete from relations where kind='follow' and ((actor=uid and target=other) or (target=uid and actor=other));end if;
 insert into relations values(uid,other,op) on conflict do nothing;
 end if;
 elsif op='report' then
 if p.id is null then raise exception 'Iklan tidak sesuai.';end if;
 if p.seller=uid then
   if not exists(select from contacts where post=pid and buyer=other) then raise exception 'Pilih kontak iklan Anda.';end if;
 else
   if p.status not in ('sold','active') and not exists(select from contacts where post=pid and buyer=uid) then raise exception 'Iklan tidak sesuai.';end if;
   other:=p.seller;
 end if;
 if (select count(*) from events where actor=uid and action='report' and happened>now()-interval '10 minutes')>=3 then raise exception 'Maksimal 3 laporan per 10 menit.'; end if;
 if (select count(*) from flags where reporter=uid and created>now()-interval '24 hours')>=5 then raise exception 'Batas laporan tercapai.';end if;
 -- Only associate sales between the two parties to the report, never trust a supplied reference.
 insert into flags(post,reporter,subject,reason,sale_reference)
 values(pid,uid,other,trim(data->>'reason'),(select s.reference from sales s where s.post=pid and s.buyer=case when p.seller=uid then other else uid end))
 on conflict do nothing;
 if not found then raise exception 'Laporan Anda untuk iklan ini masih diperiksa.';end if;
 elsif op='promote' then
 if (select bank is null from config) then raise exception 'Rekening promosi belum diatur Owner. Jangan transfer.';end if;
 if (select count(*) from events where actor=uid and action='promote' and happened>now()-interval '24 hours')>=3 then raise exception 'Maksimal 3 pengajuan promosi per hari.';end if;
 if p.seller is distinct from uid or p.kind<>'jual' or p.status<>'active' or p.expires<=now() or exists(select from ads where post=pid and (state='pending' or (state='live' and ends>now()))) then raise exception 'Periksa masa aktif dan pengajuan yang sudah ada.';end if;
 if data->>'days' is null or (data->>'days')::int not in (1,3,7) or p.expires<=now()+(data->>'days')::int*interval '1 day'+interval '1 hour' then raise exception 'Durasi melebihi sisa masa iklan.';end if;
 if (select count(*) from ads where post=pid and created>now()-interval '24 hours')>=3 then raise exception 'Batas pengajuan promosi hari ini tercapai.';end if;
 banner:=nullif(data->>'image','');
 if banner is not null and ((data->>'design')::boolean or not exists(select from storage.objects where bucket_id='unloved-v2' and name=banner and owner_id=uid::text)) then raise exception 'Gunakan gambar milik sendiri atau pilih jasa desain.';end if;
 if coalesce((data->>'instagram')::boolean,false) and (select ig_rate=0 from config) then raise exception 'Paket Instagram belum tersedia.';end if;
 select rate*(data->>'days')::int+case when (data->>'design')::boolean then design_rate else 0 end+case when (data->>'instagram')::boolean then ig_rate else 0 end into amount from config;
 if data ? 'quote' and (data->>'quote')::int is distinct from amount then raise exception 'Tarif berubah. Muat ulang sebelum melanjutkan.';end if;
 insert into ads(post,days,design,total,image,instagram) values(pid,(data->>'days')::int,(data->>'design')::boolean,amount,banner,coalesce((data->>'instagram')::boolean,false));
 elsif op='claim_payment' then
 if p.seller is distinct from uid then raise exception 'Hanya pemilik.';end if;
 perform pg_advisory_xact_lock(835321);
 update ads set claimed_at=now() where id=other and post=pid and state='pending' and due_at=(data->>'due_at')::timestamptz and due_at>now() and claimed_at is null;
 if not found then raise exception 'Tagihan berubah, belum terbit, sudah diproses, atau kedaluwarsa. Hubungi admin jika dana terkirim.';end if;
 insert into notices(recipient,title,route) select id,'Cek mutasi banner · '||p.title,'admin/promosi' from members where role in ('owner','admin') and not suspended and id<>uid;
 elsif op='cancel_promo' then
 if p.seller is distinct from uid then raise exception 'Hanya pemilik.';end if;
 update ads set state='cancelled' where id=other and post=pid and state='pending' and claimed_at is null;
 if not found then raise exception 'Pengajuan sudah diproses.';end if;
 elsif op='record_ig' and staff then
 if coalesce(data->>'link','') !~ '^https://(www\.)?instagram\.com/(p|reel)/[A-Za-z0-9_-]{1,80}/?$' then raise exception 'Masukkan tautan posting Instagram tanpa parameter.';end if;
 update ads set ig_link=data->>'link' where id=other and post=pid and state='live' and instagram and paid_at is not null and ends>now();
 if not found then raise exception 'Paket Instagram tidak aktif.';end if;
 elsif op='review_stopped' and staff then
   if p.seller is null or p.seller=uid then raise exception 'Minta pengelola lain memeriksa promosi Anda.';end if;
   if length(trim(coalesce(data->>'note',''))) not between 5 and 300 then raise exception 'Tuliskan hasil pemeriksaan (5–300 karakter).';end if;
   update ads set note=trim(data->>'note'),reviewed_at=now(),reconciled_by=uid
     where id=other and post=pid and state='stopped' and claimed_at is not null and paid_at is null and reviewed_at is null;
   if not found then raise exception 'Laporan tidak tersedia atau sudah ditangani.';end if;
   insert into notices(recipient,title,route) values(p.seller,'Hasil pemeriksaan promosi · '||p.title,'milik');
 elsif staff and op in ('approve','revise','hide','dismiss','suspend','restore','issue_invoice','publish','decline','settings','admin','member') then
 if op in ('approve','revise') then
 if (p.status is distinct from 'pending' and not (op='revise' and p.status='active')) or p.revision is distinct from (data->>'revision')::int or p.seller=uid then raise exception 'Iklan berubah atau milik sendiri.';end if;
 update posts set status=case when op='approve' then 'active' else 'revision' end,expires=case when op='approve' and expires<=now() then now()+interval '30 days' else expires end,reason=left(data->>'reason',300) where id=pid;
 if op='revise' and length(trim(coalesce(data->>'reason','')))<5 then raise exception 'Jelaskan bagian yang perlu diperbaiki.'; end if;
 if op='approve' and exists(select from members where id=p.seller and (suspended or verified_at is null)) then raise exception 'Penjual ditangguhkan atau WhatsApp belum diverifikasi.';end if;
 if op='approve' then update members set approved=true where id=p.seller;end if;
 elsif op in ('hide','dismiss') then
 if length(trim(coalesce(data->>'resolution',''))) not between 5 and 300 then raise exception 'Berikan alasan keputusan untuk pelapor (5–300 karakter).';end if;
 if p.seller=uid or exists(select from flags where post=pid and decision is null and (reporter=uid or subject=uid) and (data->>'flag' is null or id=(data->>'flag')::uuid)) then raise exception 'Alihkan laporan Anda ke pengelola lain.';end if;
 if data->>'flag' is null and exists(select from flags where post=pid and decision is null and subject<>p.seller) then raise exception 'Proses laporan satu per satu.';end if;
 if op='hide' and exists(select from flags where id=(data->>'flag')::uuid and subject is distinct from p.seller) then raise exception 'Laporan mengenai pembeli.';end if;
 if op='hide' and p.status='sold' then raise exception 'Iklan sudah terjual. Tinjau akun atau tutup kasus.';end if;
 update flags set decision=op,moderator=uid,resolution=left(nullif(trim(data->>'resolution'),''),300),resolved_at=now() where post=pid and decision is null and (data->>'flag' is null or id=(data->>'flag')::uuid);
 if not found then raise exception 'Kasus sudah ditangani. Muat ulang.';end if;
 if op='hide' then update posts set status='hidden' where id=pid and status<>'sold';end if;
 elsif op in ('suspend','restore') then
 update members set suspended=(op='suspend') where id=other and role='member' and id<>uid;
 if not found then raise exception 'Tidak dapat mengubah akun ini.';end if;
 if op='suspend' then update ads set state='stopped' where state in ('live','pending') and post in (select id from posts where seller=other);end if;
 elsif op in ('issue_invoice','publish','decline') then
 perform pg_advisory_xact_lock(835321);
 select * into ad from ads where id=other and post=pid and state='pending' for update;
 if not found then raise exception 'Pengajuan sudah diproses.';end if;
 if p.seller=uid then raise exception 'Minta pengelola lain memeriksa promosi Anda.';end if;
 if op='issue_invoice' then
   select * into cfg from config;
   if cfg.bank is null or ad.due_at>now() or ad.claimed_at is not null or p.status<>'active'
    or p.expires<=now()+ad.days*interval '1 day'+interval '1 hour'
    or not exists(select from members where id=p.seller and verified_at is not null and not suspended)
    or exists(select from ads where (state='live' and ends>now()) or (state='pending' and (due_at>now() or claimed_at is not null)))
    then raise exception 'Periksa rekening, verifikasi penjual, masa iklan, dan ketersediaan slot banner.';end if;
   update ads set due_at=now()+interval '1 hour',bank=cfg.bank,account_no=cfg.account_no,beneficiary=cfg.beneficiary where id=ad.id;
   insert into notices(recipient,title,route) values(p.seller,'Tagihan promosi siap · '||p.title,'milik');
 elsif op='publish' then
   bank_ref:=upper(regexp_replace(data->>'transfer_ref','[[:space:]-]','','g'));
   if ad.claimed_at is null or ad.bank is null or (data->>'received')::int is distinct from ad.total
     or bank_ref is null or bank_ref !~ '^[A-Z0-9]{6,64}$' then raise exception 'Periksa laporan transfer, nominal, dan referensi dari mutasi bank.';end if;
   if exists(select from ads where transfer_ref=bank_ref) then raise exception 'Referensi bank sudah digunakan.';end if;
 if exists(select from members where id=p.seller and suspended) then raise exception 'Penjual sedang ditangguhkan.';end if;
 banner:=nullif(data->>'image','');
 if ad.design and (banner is null or not exists(select from storage.objects where bucket_id='unloved-v2' and name=banner and owner_id=uid::text)) then raise exception 'Unggah hasil desain terlebih dahulu.';end if;
 if p.status<>'active' or p.expires<now()+ad.days*interval '1 day' or exists(select from ads where state='live' and ends>now()) then raise exception 'Slot terisi atau masa iklan tidak cukup.';end if;
 update ads set state='live',image=case when ad.design then banner else ad.image end,ends=now()+days*interval '1 day',paid_at=now(),transfer_ref=bank_ref,reconciled_by=uid where id=other;
 else
   if length(trim(coalesce(data->>'note',''))) not between 5 and 300 then raise exception 'Tuliskan alasan penolakan (5–300 karakter).';end if;
   update ads set state='declined',note=trim(data->>'note') where id=other;
   insert into notices(recipient,title,route) values(p.seller,'Pengajuan promosi ditolak · '||p.title,'milik');
 end if;
 elsif self.role<>'owner' then raise exception 'Hanya Owner.';
 elsif op='settings' then
 tel:=unloved.phone_id(data->>'promo_phone');
 if data ? 'promo_phone' and nullif(tel,'') is distinct from (select promo_phone from config) then delete from phone_requests;end if;
 if data ? 'bank' or data ? 'account_no' or data ? 'beneficiary' then
   if length(trim(concat(data->>'bank',data->>'account_no',data->>'beneficiary')))>0 and (
    length(trim(coalesce(data->>'bank',''))) not between 2 and 40
    or coalesce(data->>'account_no','') !~ '^[0-9]{6,24}$'
    or length(trim(coalesce(data->>'beneficiary',''))) not between 2 and 80)
     then raise exception 'Lengkapi bank, nomor rekening (6–24 digit), dan nama penerima.';end if;
   update config set bank=nullif(trim(data->>'bank'),''),account_no=nullif(trim(data->>'account_no'),''),beneficiary=nullif(trim(data->>'beneficiary'),'');
 end if;
 if nullif(tel,'') is not null and tel !~ '^628[0-9]{8,11}$' then raise exception 'Periksa nomor WhatsApp promosi.';end if;
 update config set brand=data->>'brand',rate=(data->>'rate')::int,
 design_rate=coalesce((data->>'design_rate')::int,design_rate),ig_rate=coalesce((data->>'ig_rate')::int,ig_rate),
 promo_phone=case when data ? 'promo_phone' then nullif(tel,'') else promo_phone end;
 else update members set role=op where id=other and role<>'owner' and not suspended;end if;
 else raise exception 'Akses ditolak.';end if;
 if pid is not null then
 update ads set state='stopped' where post=pid and state in ('live','pending') and exists(select from posts where id=pid and status<>'active');
 end if;
 insert into events(actor,action,target) values(uid,op,case when op='review_stopped' then other else coalesce(pid,other) end);
 return jsonb_build_object('id',pid);
end $$;
