-- UnLoved v2. Isolated marketplace using the existing Supabase Auth identities.
create schema unloved;
revoke all on schema unloved from public,anon,authenticated;
grant usage on schema unloved to anon,authenticated;
create table unloved.members (
 id uuid primary key references auth.users on delete cascade,
 name text not null check(char_length(trim(name)) between 1 and 60),
 role text not null default 'member' check(role in ('member','admin','owner')),
 phone text, area text, approved boolean not null default false,
 suspended boolean not null default false, avatar text
);
create table unloved.posts (
 id uuid primary key default gen_random_uuid(), seller uuid not null references unloved.members on delete cascade,
 kind text not null check(kind in ('jual','cari')), title text not null check(length(trim(title)) between 3 and 100),
 description text not null check(length(trim(description)) between 10 and 800),
 price bigint not null check(price between 1 and 999999999999),
 area text not null check(area in ('Ajibarang','Banyumas','Baturraden','Cilongok','Gumelar','Jatilawang','Kalibagor','Karanglewas','Kebasen','Kedungbanteng','Kembaran','Kemranjen','Lumbir','Patikraja','Pekuncen','Purwojati','Purwokerto Barat','Purwokerto Selatan','Purwokerto Timur','Purwokerto Utara','Rawalo','Sokaraja','Somagede','Sumbang','Sumpiuh','Tambak','Wangon')),
 category text not null check(category in ('Elektronik','Fashion','Furnitur','Rumah Tangga','Buku','Hobi','Olahraga','Otomotif','Gaming','Lainnya')),
 quality text not null check(quality in ('Baru','Seperti Baru','Sangat Baik','Layak Pakai','Perlu Diperbaiki')),
 photos text[] not null, negotiable boolean not null default false,
 status text not null check(status in ('pending','active','sold','hidden','revision','archived')),
 created timestamptz default now() not null, expires timestamptz not null, bumped timestamptz default now() not null,
 reserved timestamptz, revision integer default 0 not null, reason text, sold_at timestamptz
);
create index posts_catalog on unloved.posts(status,kind,bumped desc);
create index seller_posts on unloved.posts(seller,created);
create table unloved.contacts(
 post uuid references unloved.posts on delete cascade, buyer uuid references unloved.members on delete cascade,
 code uuid unique default gen_random_uuid() not null, created timestamptz default now(),primary key(post,buyer)
);
create table unloved.sales(
 post uuid primary key references unloved.posts on delete cascade, buyer uuid references unloved.members on delete set null,
 invite uuid unique not null default gen_random_uuid(), created timestamptz not null default now(),
 answer text check(answer in ('confirmed','denied')), stars integer check(stars between 1 and 5), review text check(length(review)<=600)
);
create table unloved.relations(
 actor uuid references unloved.members on delete cascade, target uuid references unloved.members on delete cascade,
 kind text check(kind in ('follow','block')), primary key(actor,target,kind),check(actor<>target)
);
create table unloved.flags(
 id uuid primary key default gen_random_uuid(), reporter uuid references unloved.members on delete set null,
 post uuid references unloved.posts on delete cascade, reason text not null check(length(trim(reason)) between 5 and 600),
 created timestamptz default now(), decision text, moderator uuid
);
create unique index one_open_flag on unloved.flags(reporter,post) where decision is null;
create table unloved.ads(
 id uuid primary key default gen_random_uuid(),post uuid not null references unloved.posts on delete cascade,
 days integer not null check(days in (1,3,7)), design boolean not null, total integer not null,
 state text not null default 'pending', ends timestamptz, created timestamptz default now(), paid_at timestamptz
);
create table unloved.config(id int primary key check(id=1),brand text not null check(length(trim(brand)) between 2 and 30),rate int not null check(rate between 1 and 10000000));
insert into unloved.config values(1,'UnLoved',15000);
create table unloved.events(id bigint generated always as identity primary key, actor uuid, action text, target uuid, happened timestamptz default now());
do $$ declare t text; begin
 foreach t in array array['members','posts','contacts','sales','relations','flags','ads','config','events'] loop
 execute format('alter table unloved.%I enable row level security',t);
 end loop;
end $$;
revoke all on all tables in schema unloved from public,anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('unloved-v2','unloved-v2',true,1048576,array['image/webp']);
create policy unloved_own_upload on storage.objects for insert to authenticated
 with check(bucket_id='unloved-v2' and name ~ ('^'||auth.uid()::text||'/[a-f0-9-]{36}\.webp$'));

create function unloved.market(op text, data jsonb) returns jsonb language plpgsql security definer
 set search_path=pg_catalog,unloved as $$
declare
 uid uuid:=auth.uid(); self members%rowtype; p posts%rowtype; sale sales%rowtype;
 pid uuid:=nullif(data->>'id','')::uuid; other uuid:=nullif(data->>'target','')::uuid;
 staff boolean:=false; result jsonb; tel text; imgs text[]; post_state text; ad ads%rowtype;
begin
 if op is null then raise exception 'Operasi tidak valid.'; end if;
 if uid is not null then
   if not exists(select from auth.users where id=uid and email_confirmed_at is not null and deleted_at is null) then raise exception 'Email belum terkonfirmasi.'; end if;
   insert into members(id,name,avatar)
    select id, left(coalesce(nullif(trim(raw_user_meta_data->>'full_name'),''),nullif(trim(raw_user_meta_data->>'nama'),''),'Warga Banyumas'),60),
     case when raw_user_meta_data->>'avatar_url' like 'https://lh3.googleusercontent.com/%' then raw_user_meta_data->>'avatar_url' end
    from auth.users where id=uid on conflict do nothing;
   select * into self from members where id=uid for update;
   if self.suspended then raise exception 'Akun ditangguhkan. Hubungi pengelola.'; end if;
   staff:=self.role in ('owner','admin');
 elsif op <> 'read' then raise exception 'Silakan masuk.'; end if;

 if op='read' then
 select jsonb_build_object(
 'config',(select to_jsonb(c) from config c),
 'me',case when uid is not null then to_jsonb(self) end,
 'members',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'area',m.area,'avatar',m.avatar,'suspended',m.suspended,'role',case when staff then m.role end)) from members m where staff or not m.suspended),'[]'),
 'posts',coalesce((select jsonb_agg(to_jsonb(x) order by x.bumped desc) from (
   select a.id,a.seller,a.kind,a.title,a.description,a.price,a.area,a.category,a.quality,a.photos,a.negotiable,a.status,a.created,a.expires,a.bumped,a.reserved,a.revision,a.sold_at,case when a.seller=uid or staff then (select count(*) from contacts where post=a.id) end as inquiries,
   case when a.status='active' and a.expires<=now() then 'expired' when a.status='active' and a.reserved>now() then 'reserved' else a.status end as display,
   case when a.seller=uid or staff then a.reason end as feedback
   from posts a join members m on m.id=a.seller where staff or a.seller=uid or (
    not m.suspended and (a.status='sold' or (a.status='active' and a.expires>now()))
    and not exists(select from relations where kind='block' and ((actor=uid and target=m.id) or (target=uid and actor=m.id)))
   ) order by a.bumped desc limit 1000
 ) x),'[]'),
 'relations',coalesce((select jsonb_agg(to_jsonb(r)) from relations r where r.actor=uid),'[]'),
 'contacts',coalesce((select jsonb_agg(to_jsonb(c)) from contacts c join posts a on a.id=c.post where c.buyer=uid or a.seller=uid),'[]'),
 'sales',coalesce((select jsonb_agg(jsonb_build_object('post',s.post,'answer',s.answer,'stars',s.stars,'review',s.review,'created',s.created,
 'buyer',case when uid in (s.buyer,a.seller) then s.buyer end,'invite',case when uid in (s.buyer,a.seller) then s.invite end))
 from sales s join posts a on a.id=s.post where a.seller=uid or s.buyer=uid or s.answer='confirmed'),'[]'),
 'flags',coalesce((select jsonb_agg(to_jsonb(f) order by f.created desc) from flags f where staff or reporter=uid),'[]'),
 'ads',coalesce((select jsonb_agg(to_jsonb(d) order by d.created desc) from ads d join posts a on a.id=d.post where staff or a.seller=uid or (d.state='live' and d.ends>now() and a.status='active' and a.expires>now())),'[]')
 ) into result;
 return result;
 end if;
 if pid is not null then select * into p from posts where id=pid for update; end if;
 if op='profile' then
 tel:=regexp_replace(data->>'phone','^(\+62|0)','62');
 if tel is null or tel !~ '^628[0-9]{7,11}$' then raise exception 'Periksa nomor WhatsApp Indonesia.'; end if;
 if data->>'area' is null or data->>'area' not in ('Ajibarang','Banyumas','Baturraden','Cilongok','Gumelar','Jatilawang','Kalibagor','Karanglewas','Kebasen','Kedungbanteng','Kembaran','Kemranjen','Lumbir','Patikraja','Pekuncen','Purwojati','Purwokerto Barat','Purwokerto Selatan','Purwokerto Timur','Purwokerto Utara','Rawalo','Sokaraja','Somagede','Sumbang','Sumpiuh','Tambak','Wangon') then raise exception 'Pilih kecamatan.'; end if;
 update members set name=trim(data->>'name'),area=data->>'area',phone=tel where id=uid;
 if self.phone is distinct from tel then
 update members set approved=false where id=uid;
 update posts set status='pending', revision=revision+1 where seller=uid and status='active';
 end if;
 elsif op in ('post','edit') then
 if self.phone is null then raise exception 'Lengkapi WhatsApp dan kecamatan.'; end if;
 if op='edit' and (p.seller is distinct from uid or p.status not in ('active','revision')) then raise exception 'Tidak bisa mengedit iklan ini.'; end if;
 if data->>'kind'='jual' then
 imgs:=array(select jsonb_array_elements_text(data->'photos'));
 if cardinality(imgs) not between 2 and 6 or (select count(distinct v) from unnest(imgs) v)<>cardinality(imgs) then raise exception 'Gunakan 2 sampai 6 foto berbeda.'; end if;
 if exists(select from unnest(imgs) v where not exists(select from storage.objects o where o.bucket_id='unloved-v2' and o.name=v and o.owner_id=uid::text)) then raise exception 'Foto harus diunggah sendiri.'; end if;
 else imgs:='{}'; end if;
 if trim(data->>'title')||' '||(data->>'description') ~* '(https?://|www\.|wa\.me/)' then raise exception 'Jangan sertakan tautan promosi.'; end if;
 if exists(select from posts where seller=uid and id is distinct from pid and status in ('active','pending') and lower(trim(title))=lower(trim(data->>'title'))) then raise exception 'Judul sudah digunakan.'; end if;
 post_state:=case when not self.approved or (data->>'price')::bigint<1000 or op='edit' then 'pending' else 'active' end;
 if not self.approved and exists(select from posts where seller=uid and id is distinct from pid and status in ('pending','revision')) then raise exception 'Selesaikan pengajuan pertama lebih dahulu.'; end if;
 if op='post' then
 if pid is not null then raise exception 'ID dihasilkan otomatis.';end if;
 perform pg_advisory_xact_lock(hashtext(self.phone));
 if (select count(*) from posts a join members m on a.seller=m.id where (a.seller=uid or m.phone=self.phone) and a.created>now()-interval '24 hours')>=3 then raise exception 'Batas tiga iklan per 24 jam.';end if;
 insert into posts(seller,kind,title,description,price,area,category,quality,photos,negotiable,status,expires)
 values(uid,data->>'kind',data->>'title',data->>'description',(data->>'price')::bigint,data->>'area',data->>'category',data->>'quality',imgs,(data->>'negotiable')::boolean,post_state,now()+interval '30 days') returning id into pid;
 else
 update posts set title=data->>'title',description=data->>'description',price=(data->>'price')::bigint,area=data->>'area',category=data->>'category',quality=data->>'quality',photos=imgs,negotiable=(data->>'negotiable')::boolean,status='pending',reason=null,revision=revision+1 where id=pid and kind=data->>'kind';
 end if;
 elsif op='contact' then
 if p.id is null or p.status<>'active' or p.expires<=now() or p.reserved>now() or p.seller=uid or exists(select from relations where kind='block' and ((actor=uid and target=p.seller) or (target=uid and actor=p.seller))) then raise exception 'Kontak tidak tersedia.'; end if;
 select phone into tel from members where id=p.seller and not suspended;
 if tel is null then raise exception 'Kontak tidak tersedia.'; end if;
 if not exists(select from contacts where post=pid and buyer=uid) and (select count(*) from contacts where buyer=uid and created>now()-interval '24 hours')>=15 then raise exception 'Batas kontak harian tercapai.';end if;
 insert into contacts(post,buyer) values(pid,uid) on conflict do nothing;
 return jsonb_build_object('phone',tel,'code',(select code from contacts where post=pid and buyer=uid));
 elsif op in ('reserve','release','bump','renew','archive','price','sold','correct') then
 if p.seller is distinct from uid then raise exception 'Hanya pemilik.'; end if;
 if op='correct' then
 select * into sale from sales where post=pid for update;
 if sale.post is null or sale.answer is not null then raise exception 'Undangan sudah digunakan.'; end if;
 elsif op='archive' and p.status in ('revision','pending') then null;
 elsif p.status<>'active' or (p.expires<=now() and op not in ('renew','archive')) then raise exception 'Periksa masa aktif iklan.'; end if;
 if op='archive' then update posts set status='archived' where id=pid;
 elsif op='price' then update posts set price=(data->>'price')::bigint,status=case when (data->>'price')::bigint<1000 then 'pending' else status end where id=pid;
 elsif op='bump' then
 if p.bumped>now()-interval '7 days' or p.reserved>now() then raise exception 'Naikkan setiap 7 hari untuk barang tersedia.';end if;
 update posts set bumped=now() where id=pid;
 elsif op='renew' then
 if p.expires>now() then raise exception 'Iklan masih aktif.';end if;
 update posts set expires=now()+interval '30 days',bumped=now(),reserved=null where id=pid;
 elsif op in ('reserve','release') then update posts set reserved=case when op='reserve' then now()+interval '24 hours' end where id=pid;
 else
 if p.kind<>'jual' or (other is not null and not exists(select from contacts where post=pid and buyer=other)) then raise exception 'Pembeli tidak sesuai.';end if;
 if op='sold' then
 update posts set status='sold',sold_at=now() where id=pid;
 insert into sales(post,buyer) values(pid,other);
 else update sales set buyer=other,invite=gen_random_uuid(),created=now() where post=pid; end if;
 end if;
 elsif op in ('confirm','deny','review') then
 select * into sale from sales where invite=(data->>'invite')::uuid and buyer=uid for update;
 if sale.post is null or sale.created<=now()-interval '7 days' then raise exception 'Undangan tidak sesuai atau kedaluwarsa.';end if;
 if op='review' then
 if sale.answer is distinct from 'confirmed' or sale.stars is not null or data->>'stars' is null then raise exception 'Ulasan tidak dapat dikirim.';end if;
 update sales set stars=(data->>'stars')::int,review=data->>'review' where post=sale.post;
 else
 if sale.answer is not null then raise exception 'Sudah dijawab.'; end if;
 update sales set answer=case when op='confirm' then 'confirmed' else 'denied' end where post=sale.post;
 if op='deny' then insert into flags(post,reporter,reason) values(sale.post,uid,'Pembeli menyangkal transaksi') on conflict do nothing;end if;
 end if;
 elsif op in ('follow','block') then
 delete from relations where actor=uid and target=other and kind=op;
 if not found then insert into relations values(uid,other,op);end if;
 elsif op='report' then
 if p.id is null or p.seller=uid or p.status not in ('sold','active') then raise exception 'Iklan tidak sesuai.';end if;
 if (select count(*) from flags where reporter=uid and created>now()-interval '24 hours')>=5 then raise exception 'Batas laporan tercapai.';end if;
 insert into flags(post,reporter,reason) values(pid,uid,data->>'reason') on conflict do nothing;
 elsif op='promote' then
 if p.seller is distinct from uid or p.kind<>'jual' or p.status<>'active' or p.expires<=now() or exists(select from ads where post=pid and (state='pending' or (state='live' and ends>now()))) then raise exception 'Periksa masa aktif dan pengajuan yang sudah ada.';end if;
 insert into ads(post,days,design,total) select pid,(data->>'days')::int,(data->>'design')::boolean,rate*(data->>'days')::int+case when (data->>'design')::boolean then 10000 else 0 end from config;
 elsif staff and op in ('approve','revise','hide','dismiss','suspend','restore','publish','decline','settings','admin','member') then
 if op in ('approve','revise') then
 if p.status is distinct from 'pending' or p.revision is distinct from (data->>'revision')::int or p.seller=uid then raise exception 'Iklan berubah atau milik sendiri.';end if;
 update posts set status=case when op='approve' then 'active' else 'revision' end,reason=left(data->>'reason',300) where id=pid;
 if op='approve' then update members set approved=true where id=p.seller;end if;
 elsif op in ('hide','dismiss') then
 update flags set decision=op,moderator=uid where post=pid and decision is null;
 if op='hide' then update posts set status='hidden' where id=pid and status<>'sold';end if;
 elsif op in ('suspend','restore') then
 update members set suspended=(op='suspend') where id=other and role='member' and id<>uid;
 elsif op in ('publish','decline') then
 perform pg_advisory_xact_lock(835321);
 select * into ad from ads where id=other and post=pid and state='pending' for update;
 if not found then raise exception 'Pengajuan sudah diproses.';end if;
 if op='publish' then
 if p.status<>'active' or p.expires<now()+ad.days*interval '1 day' or exists(select from ads where state='live' and ends>now()) then raise exception 'Slot terisi atau masa iklan tidak cukup.';end if;
 update ads set state='live',ends=now()+days*interval '1 day',paid_at=now() where id=other;
 else update ads set state='declined' where id=other;end if;
 elsif self.role<>'owner' then raise exception 'Hanya Owner.';
 elsif op='settings' then update config set brand=data->>'brand',rate=(data->>'rate')::int;
 else update members set role=op where id=other and role<>'owner' and not suspended;end if;
 else raise exception 'Akses ditolak.';end if;
 if pid is not null then
 update ads set state='stopped' where post=pid and state in ('live','pending') and exists(select from posts where id=pid and status<>'active');
 end if;
 insert into events(actor,action,target) values(uid,op,coalesce(pid,other));
 return jsonb_build_object('id',pid);
end $$;
revoke all on function unloved.market(text,jsonb) from public;
grant execute on function unloved.market(text,jsonb) to anon,authenticated;
create function public.unloved_v2(op text,data jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select unloved.market(op,data)$$;
revoke all on function public.unloved_v2(text,jsonb) from public;
grant execute on function public.unloved_v2(text,jsonb) to anon,authenticated;
