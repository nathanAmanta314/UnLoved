-- Keep the original transaction and invitation when adding stock to existing posts.
alter table unloved.posts add column stock integer not null default 1 check(stock between 0 and 999);
update unloved.posts set stock=0 where status='sold';
alter table unloved.sales add column id uuid not null default gen_random_uuid(),
 add column quantity integer not null default 1 check(quantity between 1 and 999),
 add column snapshot jsonb;
update unloved.sales s set snapshot=jsonb_build_object('title',p.title,'area',p.area,'price',p.price,'category',p.category,'quality',p.quality,'photo',p.photos[1])
 from unloved.posts p where s.post=p.id;
alter table unloved.sales alter column snapshot set not null,
 drop constraint sales_pkey, add primary key(id),add unique(post,buyer);
alter table unloved.flags add column subject uuid references unloved.members(id) on delete set null;
update unloved.flags f set subject=p.seller from unloved.posts p where p.id=f.post;
create unique index one_open_subject on unloved.flags(reporter,post,subject) where decision is null;
drop index unloved.one_open_flag;
create index followers_by_target on unloved.relations(target) where kind='follow';
create index sales_buyer_time on unloved.sales(buyer,created desc);
create index contacts_buyer_time on unloved.contacts(buyer,created desc);
create index flags_reporter_time on unloved.flags(reporter,created desc);
create or replace function unloved.market(op text, data jsonb) returns jsonb language plpgsql security definer
 set search_path=pg_catalog,unloved as $$
declare
 uid uuid:=auth.uid(); self members%rowtype; p posts%rowtype; sale sales%rowtype;
 pid uuid:=nullif(data->>'id','')::uuid; other uuid:=nullif(data->>'target','')::uuid;
 staff boolean:=false; result jsonb; tel text; imgs text[]; post_state text; ad ads%rowtype; qty int;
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
 'members',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'area',m.area,'avatar',m.avatar,'suspended',m.suspended,'followers',(select count(*) from relations f join members fan on fan.id=f.actor where f.kind='follow' and f.target=m.id and not fan.suspended),'role',case when staff then m.role end)) from members m where staff or not m.suspended),'[]'),
 'posts',coalesce((select jsonb_agg(to_jsonb(x) order by x.bumped desc) from (
   select a.id,a.seller,a.kind,a.title,a.description,a.price,a.area,a.category,a.quality,a.stock,a.photos,a.negotiable,a.status,a.created,a.expires,a.bumped,a.reserved,a.revision,a.sold_at,case when a.seller=uid or staff then (select count(*) from contacts where post=a.id) end as inquiries,
   case when a.status='active' and a.expires<=now() then 'expired' when a.status='active' and a.reserved>now() then 'reserved' else a.status end as display,
   case when a.seller=uid or staff then a.reason end as feedback
   from posts a join members m on m.id=a.seller where staff or a.seller=uid or (
    not m.suspended and (a.status='sold' or (a.status='active' and a.expires>now()))
    and not exists(select from relations where kind='block' and ((actor=uid and target=m.id) or (target=uid and actor=m.id)))
   ) order by a.bumped desc limit 1000
 ) x),'[]'),
 'relations',coalesce((select jsonb_agg(to_jsonb(r)) from relations r where r.actor=uid),'[]'),
 'contacts',coalesce((select jsonb_agg(to_jsonb(c)) from contacts c join posts a on a.id=c.post where c.buyer=uid or a.seller=uid),'[]'),
 'sales',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'quantity',s.quantity,'snapshot',s.snapshot,'seller',a.seller,'post',s.post,'answer',s.answer,'stars',s.stars,'review',s.review,'reviewed_at',s.reviewed_at,'created',s.created,
 'buyer',case when uid in (s.buyer,a.seller) then s.buyer end,'invite',case when uid in (s.buyer,a.seller) then s.invite end) order by s.created desc)
 from sales s join posts a on a.id=s.post where a.seller=uid or s.buyer=uid or staff or (s.answer='confirmed' and a.status in ('active','sold') and exists(select from members m where m.id=a.seller and not m.suspended) and not exists(select from relations r where r.kind='block' and ((r.actor=uid and r.target=a.seller) or (r.actor=a.seller and r.target=uid))))),'[]'),
 'flags',coalesce((select jsonb_agg(to_jsonb(f) order by f.created desc) from flags f where staff or reporter=uid),'[]'),
 'stats',case when staff then jsonb_build_object('sellers',(select count(distinct seller) from posts where kind='jual' and status in ('active','sold') and created>=now()-interval '30 days'),'confirmed',(select count(*) from sales where answer='confirmed' and created>=now()-interval '30 days')) end,
 'ads',coalesce((select jsonb_agg(to_jsonb(d) order by d.created desc) from ads d join posts a on a.id=d.post where staff or a.seller=uid or (d.state='live' and d.ends>now() and a.status='active' and a.expires>now())),'[]')
 ) into result;
 return result;
 end if;
 if pid is not null then select * into p from posts where id=pid for update; end if;
 if op='profile' then
 tel:=regexp_replace(regexp_replace(data->>'phone','[[:space:]()-]','','g'),'^(\+62|0)','62');
 if tel is null or tel !~ '^628[0-9]{7,11}$' then raise exception 'Periksa nomor WhatsApp Indonesia.'; end if;
 if data->>'area' is null or data->>'area' not in ('Ajibarang','Banyumas','Baturraden','Cilongok','Gumelar','Jatilawang','Kalibagor','Karanglewas','Kebasen','Kedungbanteng','Kembaran','Kemranjen','Lumbir','Patikraja','Pekuncen','Purwojati','Purwokerto Barat','Purwokerto Selatan','Purwokerto Timur','Purwokerto Utara','Rawalo','Sokaraja','Somagede','Sumbang','Sumpiuh','Tambak','Wangon') then raise exception 'Pilih kecamatan.'; end if;
 update members set name=trim(data->>'name'),area=data->>'area',phone=tel where id=uid;
 if self.phone is distinct from tel then
 update members set approved=false where id=uid;
 update ads set state='stopped' where state in ('pending','live') and post in (select id from posts where seller=uid and status='active');
 update posts set status='pending', revision=revision+1 where seller=uid and status='active';
 end if;
 elsif op in ('post','edit') then
 if self.phone is null then raise exception 'Lengkapi WhatsApp dan kecamatan.'; end if;
 if op='edit' and (p.seller is distinct from uid or p.status not in ('active','revision','pending') or p.kind is distinct from data->>'kind') then raise exception 'Tidak bisa mengedit iklan ini.'; end if;
 if op='edit' and data ? 'revision' and p.revision is distinct from (data->>'revision')::int then raise exception 'Iklan berubah. Muat ulang sebelum mengedit.';end if;
 qty:=case when data->>'kind'='jual' then coalesce((data->>'stock')::integer,p.stock,1) else 1 end;
 if qty not between 1 and 999 then raise exception 'Stok harus 1 sampai 999.';end if;
 if op='edit' and qty<>p.stock and not (data ? 'revision') then raise exception 'Muat ulang untuk memperbarui stok.';end if;
 if data->>'kind'='jual' then
 imgs:=array(select jsonb_array_elements_text(data->'photos'));
 if (cardinality(imgs) not between 2 and 6 and not (op='edit' and cardinality(imgs)=1 and imgs=p.photos)) or (select count(distinct v) from unnest(imgs) v)<>cardinality(imgs) then raise exception 'Gunakan 2 sampai 6 foto berbeda.'; end if;
 if exists(select from unnest(imgs) v where not (op='edit' and v=any(p.photos)) and not exists(select from storage.objects o where o.bucket_id='unloved-v2' and o.name=v and o.owner_id=uid::text)) then raise exception 'Foto harus diunggah sendiri.'; end if;
 else imgs:='{}'; end if;
 if trim(data->>'title')||' '||(data->>'description') ~* '(https?://|www\.|wa\.me/)' then raise exception 'Jangan sertakan tautan promosi.'; end if;
 if exists(select from posts where seller=uid and id is distinct from pid and status in ('active','pending') and lower(trim(title))=lower(trim(data->>'title'))) then raise exception 'Judul sudah digunakan.'; end if;
 post_state:=case when not self.approved or (data->>'price')::bigint<1000 or
   (op='edit' and (p.status<>'active' or p.title is distinct from data->>'title' or p.description is distinct from data->>'description'
   or p.category is distinct from data->>'category' or p.photos is distinct from imgs))
   then 'pending' else 'active' end;
 if op='post' and not self.approved and exists(select from posts where seller=uid and id is distinct from pid and status in ('pending','revision')) then raise exception 'Selesaikan pengajuan pertama lebih dahulu.'; end if;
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
 select phone into tel from members where id=p.seller and not suspended;
 if tel is null then raise exception 'Kontak tidak tersedia.'; end if;
 if not exists(select from contacts where post=pid and buyer=uid) and (select count(*) from contacts where buyer=uid and created>now()-interval '24 hours')>=15 then raise exception 'Batas kontak harian tercapai.';end if;
 insert into contacts(post,buyer) values(pid,uid) on conflict do nothing;
 return jsonb_build_object('phone',tel,'code',(select code from contacts where post=pid and buyer=uid));
 elsif op in ('reserve','release','bump','renew','archive','price','sold','correct') then
 if p.seller is distinct from uid then raise exception 'Hanya pemilik.'; end if;
 if op='correct' then
 if data->>'sale' is null and (select count(*) from sales where post=pid)<>1 then raise exception 'Pilih transaksi.';end if;
 select * into sale from sales where post=pid and (data->>'sale' is null or id=(data->>'sale')::uuid) for update;
 if sale.post is null or sale.answer is not null then raise exception 'Undangan sudah digunakan.'; end if;
 elsif op='archive' and p.status in ('revision','pending') then null;
 elsif p.status<>'active' or (p.expires<=now() and op not in ('renew','archive')) then raise exception 'Periksa masa aktif iklan.'; end if;
 if op='archive' then update posts set status='archived' where id=pid;
 elsif op='price' then update posts set price=(data->>'price')::bigint,revision=revision+1,status=case when (data->>'price')::bigint<1000 then 'pending' else status end where id=pid;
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
 qty:=coalesce((data->>'quantity')::int,1);
 if qty not between 1 and p.stock then raise exception 'Jumlah melebihi stok tersedia.';end if;
 if data ? 'revision' and p.revision is distinct from (data->>'revision')::int then raise exception 'Stok atau iklan berubah. Muat ulang dahulu.';end if;
 if exists(select from sales where post=pid and buyer=other) then raise exception 'Pembeli sudah tercatat untuk iklan ini.'; end if;
 update posts set stock=p.stock-qty,revision=revision+1,reserved=null,
 status=case when p.stock=qty then 'sold' else 'active' end,sold_at=case when p.stock=qty then now() end where id=pid;
 insert into sales(post,buyer,quantity,snapshot) values(pid,other,qty,jsonb_build_object('title',p.title,'price',p.price,'area',p.area,'quality',p.quality,'category',p.category,'photo',p.photos[1]));
 else
 if exists(select from sales where post=pid and buyer=other and id<>sale.id) then raise exception 'Pembeli sudah tercatat.';end if;
 update sales set buyer=other,invite=gen_random_uuid(),created=now() where id=sale.id; end if;
 end if;
 elsif op in ('confirm','deny','review') then
 select * into sale from sales where invite=(data->>'invite')::uuid and buyer=uid for update;
 if sale.post is null or sale.created<=now()-interval '7 days' then raise exception 'Undangan tidak sesuai atau kedaluwarsa.';end if;
 if op='review' then
 if length(trim(coalesce(data->>'review','')))=0 then raise exception 'Tuliskan pengalaman Anda.';end if;
 if sale.answer is distinct from 'confirmed' or sale.stars is not null or data->>'stars' is null then raise exception 'Ulasan tidak dapat dikirim.';end if;
 update sales set stars=(data->>'stars')::int,review=data->>'review',reviewed_at=now() where id=sale.id;
 else
 if sale.answer is not null then raise exception 'Sudah dijawab.'; end if;
 update sales set answer=case when op='confirm' then 'confirmed' else 'denied' end where id=sale.id;
 if op='deny' then insert into flags(post,reporter,subject,reason) values(sale.post,uid,(select seller from posts where id=sale.post),'Pembeli menyangkal transaksi') on conflict do nothing;end if;
 end if;
 elsif op in ('follow','block') then
 if op='follow' and exists(select from relations where kind='block' and ((actor=uid and target=other) or (target=uid and actor=other))) then raise exception 'Tidak dapat mengikuti akun yang diblokir.';end if;
 if op='block' then delete from relations where kind='follow' and ((actor=uid and target=other) or (target=uid and actor=other));end if;
 delete from relations where actor=uid and target=other and kind=op;
 if not found then insert into relations values(uid,other,op);end if;
 elsif op='report' then
 if p.id is null then raise exception 'Iklan tidak sesuai.';end if;
 if p.seller=uid then
   if not exists(select from contacts where post=pid and buyer=other) then raise exception 'Pilih kontak iklan Anda.';end if;
 else
   if p.status not in ('sold','active') and not exists(select from contacts where post=pid and buyer=uid) then raise exception 'Iklan tidak sesuai.';end if;
   other:=p.seller;
 end if;
 if (select count(*) from flags where reporter=uid and created>now()-interval '24 hours')>=5 then raise exception 'Batas laporan tercapai.';end if;
 insert into flags(post,reporter,subject,reason) values(pid,uid,other,data->>'reason') on conflict do nothing;
 if not found then raise exception 'Laporan Anda untuk iklan ini masih diperiksa.';end if;
 elsif op='promote' then
 if p.seller is distinct from uid or p.kind<>'jual' or p.status<>'active' or p.expires<=now() or exists(select from ads where post=pid and (state='pending' or (state='live' and ends>now()))) then raise exception 'Periksa masa aktif dan pengajuan yang sudah ada.';end if;
 insert into ads(post,days,design,total) select pid,(data->>'days')::int,(data->>'design')::boolean,rate*(data->>'days')::int+case when (data->>'design')::boolean then 10000 else 0 end from config;
 elsif staff and op in ('approve','revise','hide','dismiss','suspend','restore','publish','decline','settings','admin','member') then
 if op in ('approve','revise') then
 if p.status is distinct from 'pending' or p.revision is distinct from (data->>'revision')::int or p.seller=uid then raise exception 'Iklan berubah atau milik sendiri.';end if;
 update posts set status=case when op='approve' then 'active' else 'revision' end,reason=left(data->>'reason',300) where id=pid;
 if op='approve' then update members set approved=true where id=p.seller;end if;
 elsif op in ('hide','dismiss') then
 if p.seller=uid or exists(select from flags where post=pid and decision is null and (reporter=uid or subject=uid) and (data->>'flag' is null or id=(data->>'flag')::uuid)) then raise exception 'Alihkan laporan Anda ke pengelola lain.';end if;
 if data->>'flag' is null and exists(select from flags where post=pid and decision is null and subject<>p.seller) then raise exception 'Proses laporan satu per satu.';end if;
 if op='hide' and exists(select from flags where id=(data->>'flag')::uuid and subject is distinct from p.seller) then raise exception 'Laporan mengenai pembeli.';end if;
 if op='hide' and p.status='sold' then raise exception 'Iklan sudah terjual. Tinjau akun atau tutup kasus.';end if;
 update flags set decision=op,moderator=uid,resolution=left(nullif(trim(data->>'resolution'),''),300),resolved_at=now() where post=pid and decision is null and (data->>'flag' is null or id=(data->>'flag')::uuid);
 if not found then raise exception 'Kasus sudah ditangani. Muat ulang.';end if;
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
