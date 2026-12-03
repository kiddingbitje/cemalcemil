-- =====================================================================
-- CemalCemil — skema database Supabase
-- Cara pakai: buka Supabase → SQL Editor → New query → tempel SEMUA isi file ini → Run.
-- Aman dijalankan ulang: tabel tidak dihapus, data UMKM & menu di-refresh dari bagian SEED.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- 1. Tabel ----------
create table if not exists public.umkm (
  id          text primary key,                       -- slug, dipakai di URL: umkm.html#bakso-lava
  nama        text not null,
  kategori    text not null check (kategori in ('makanan','minuman')),
  tagline     text,
  alamat      text,
  telepon     text,                                   -- nomor WhatsApp, contoh 0812xxxx
  instagram   text,                                   -- tanpa @
  rating      smallint check (rating between 1 and 5),-- rating dari tim CemalCemil
  jam_teks    text,                                   -- teks jam buka yang tampil, contoh 'Senin–Jumat, 09.00–18.00'
  hari        smallint[] not null default '{0,1,2,3,4,5,6}', -- hari buka: 0=Minggu, 1=Senin, ... 6=Sabtu
  jam_buka    numeric(4,2),                           -- jam desimal: 9.5 = 09.30 (kosongkan kalau belum tahu)
  jam_tutup   numeric(4,2),
  foto        text,                                   -- foto utama: path (assets/umkm/bakso-lava.jpg) atau link dari Storage umkm-foto
  galeri      text[] not null default '{}',          -- foto tambahan, misalnya foto daftar menu
  keterangan  text[] not null default '{}',          -- label singkat: 'Halal', 'Bisa QRIS', 'Hanya take away', ...
  ilustrasi   text default 'bowl' check (ilustrasi in ('bowl','skewer','cireng','noodle','matcha','tea')),
  warna       text default '#ffd9a8',                 -- warna latar ilustrasi
  urutan      int default 0,
  aktif       boolean not null default true,          -- false = disembunyikan dari website
  created_at  timestamptz not null default now()
);

create table if not exists public.menu_items (
  id          bigint generated always as identity primary key,
  umkm_id     text not null references public.umkm(id) on delete cascade on update cascade,
  seri        text not null default '',               -- kelompok menu, contoh 'Matcha Series' (boleh kosong)
  nama        text not null,
  harga       integer check (harga >= 0),             -- kosongkan kalau harga belum diketahui (tampil 'Tanya harga')
  satuan      text not null default '',               -- contoh 'pcs', 'tusuk' (boleh kosong)
  urutan      int not null default 0
);
create index if not exists menu_items_umkm_idx on public.menu_items(umkm_id, urutan);

create table if not exists public.ulasan (
  id          uuid primary key default gen_random_uuid(),
  umkm_id     text not null references public.umkm(id) on delete cascade on update cascade,
  nama        text not null check (char_length(btrim(nama)) between 1 and 40),
  rasa        smallint not null check (rasa between 1 and 5),
  harga       smallint not null check (harga between 1 and 5),
  pelayanan   smallint not null check (pelayanan between 1 and 5),
  komentar    text check (char_length(komentar) <= 300),
  created_at  timestamptz not null default now(),
  token_hapus uuid not null default gen_random_uuid()  -- rahasia; hanya pengirim yang tahu, untuk menghapus ulasannya
);
create index if not exists ulasan_umkm_idx on public.ulasan(umkm_id, created_at desc);

create table if not exists public.usulan_umkm (
  id          bigint generated always as identity primary key,
  nama_umkm   text not null check (char_length(btrim(nama_umkm)) between 1 and 80),
  lokasi      text not null check (char_length(lokasi) <= 150),
  jam_buka    text check (char_length(jam_buka) <= 80),
  menu        text check (char_length(menu) <= 500),
  kontak      text check (char_length(kontak) <= 80),
  foto        text[] not null default '{}' check (cardinality(foto) <= 3), -- link foto di Storage (bucket usulan-foto)
  status      text not null default 'baru' check (status in ('baru','dicek','ditambahkan','ditolak')),
  created_at  timestamptz not null default now()
);

-- untuk database yang dibuat dengan versi file sebelumnya
alter table public.umkm add column if not exists galeri text[] not null default '{}';
alter table public.umkm add column if not exists keterangan text[] not null default '{}';
alter table public.umkm alter column jam_buka drop not null, alter column jam_tutup drop not null;
alter table public.menu_items alter column harga drop not null;
alter table public.usulan_umkm add column if not exists foto text[] not null default '{}' check (cardinality(foto) <= 3);

-- ---------- 2. Keamanan (Row Level Security) ----------
alter table public.umkm        enable row level security;
alter table public.menu_items  enable row level security;
alter table public.ulasan      enable row level security;
alter table public.usulan_umkm enable row level security;

-- UMKM & menu: semua orang boleh membaca, tidak ada yang boleh mengubah dari website.
drop policy if exists "umkm dibaca publik" on public.umkm;
create policy "umkm dibaca publik" on public.umkm for select to anon, authenticated using (aktif);
drop policy if exists "menu dibaca publik" on public.menu_items;
create policy "menu dibaca publik" on public.menu_items for select to anon, authenticated using (true);
revoke insert, update, delete on public.umkm, public.menu_items from anon, authenticated;
grant select on public.umkm, public.menu_items to anon, authenticated;

-- Ulasan: semua orang boleh membaca (kecuali kolom token_hapus).
-- Menambah & menghapus hanya lewat fungsi tambah_ulasan / hapus_ulasan di bawah.
drop policy if exists "ulasan dibaca publik" on public.ulasan;
create policy "ulasan dibaca publik" on public.ulasan for select to anon, authenticated using (true);
revoke all on public.ulasan from anon, authenticated;
grant select (id, umkm_id, nama, rasa, harga, pelayanan, komentar, created_at) on public.ulasan to anon, authenticated;

-- Usulan UMKM: pengunjung hanya boleh mengirim, tidak bisa membaca usulan orang lain.
drop policy if exists "usulan dikirim publik" on public.usulan_umkm;
create policy "usulan dikirim publik" on public.usulan_umkm for insert to anon, authenticated with check (status = 'baru');
revoke all on public.usulan_umkm from anon, authenticated;
grant insert (nama_umkm, lokasi, jam_buka, menu, kontak, foto) on public.usulan_umkm to anon, authenticated;

-- ---------- 2b. Penyimpanan foto (Storage) ----------
-- usulan-foto : foto yang dikirim pengunjung lewat formulir usulan (maks 3 MB, JPG/PNG/WebP). Pengunjung hanya bisa mengunggah.
-- umkm-foto   : foto UMKM resmi; diunggah tim lewat dashboard Supabase, lalu link-nya ditempel di kolom umkm.foto.
-- Foto usulan bersifat privat: hanya tim yang bisa melihatnya di dashboard (Storage → usulan-foto).
do $storage$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
      ('usulan-foto', 'usulan-foto', false, 3145728, array['image/jpeg','image/png','image/webp']),
      ('umkm-foto',   'umkm-foto',   true,  5242880, array['image/jpeg','image/png','image/webp'])
    on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
    execute 'drop policy if exists "pengunjung unggah foto usulan" on storage.objects';
    execute $p$create policy "pengunjung unggah foto usulan" on storage.objects for insert to anon, authenticated
      with check (bucket_id = 'usulan-foto' and (storage.foldername(name))[1] = 'usulan')$p$;
  end if;
end $storage$;

-- ---------- 3. Fungsi ulasan ----------
create or replace function public.tambah_ulasan(
  p_umkm_id text, p_nama text, p_rasa int, p_harga int, p_pelayanan int, p_komentar text default null
) returns json language plpgsql security definer set search_path = public as $$
declare r public.ulasan;
begin
  if not exists (select 1 from public.umkm where id = p_umkm_id and aktif) then
    raise exception 'UMKM tidak ditemukan';
  end if;
  -- anti-spam sederhana: maksimal 30 ulasan baru per menit untuk seluruh website
  if (select count(*) from public.ulasan where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Terlalu banyak ulasan, coba lagi sebentar';
  end if;
  insert into public.ulasan (umkm_id, nama, rasa, harga, pelayanan, komentar)
  values (p_umkm_id, btrim(p_nama), p_rasa, p_harga, p_pelayanan, nullif(btrim(coalesce(p_komentar, '')), ''))
  returning * into r;
  return json_build_object('id', r.id, 'token', r.token_hapus);
end $$;

create or replace function public.hapus_ulasan(p_id uuid, p_token uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from public.ulasan where id = p_id and token_hapus = p_token;
  return found;
end $$;

revoke all on function public.tambah_ulasan(text, text, int, int, int, text) from public;
revoke all on function public.hapus_ulasan(uuid, uuid) from public;
grant execute on function public.tambah_ulasan(text, text, int, int, int, text) to anon, authenticated;
grant execute on function public.hapus_ulasan(uuid, uuid) to anon, authenticated;

-- ---------- 4. Ringkasan untuk laporan (dibuka di SQL Editor / Table Editor) ----------
create or replace view public.ringkasan_ulasan with (security_invoker = true) as
select u.id, u.nama,
       count(x.id)                                         as jumlah_ulasan,
       round(avg((x.rasa + x.harga + x.pelayanan) / 3.0), 2) as rata_rata,
       round(avg(x.rasa), 2) as rasa, round(avg(x.harga), 2) as harga, round(avg(x.pelayanan), 2) as pelayanan
from public.umkm u left join public.ulasan x on x.umkm_id = u.id
group by u.id, u.nama order by u.urutan;
revoke all on public.ringkasan_ulasan from anon, authenticated;

-- ---------- 5. SEED: 15 UMKM & menu (website lama + Laporan Akhir SIM, Tabel 3.3–3.5) ----------
insert into public.umkm (id, nama, kategori, tagline, alamat, telepon, instagram, rating, jam_teks, hari, jam_buka, jam_tutup, foto, galeri, keterangan, ilustrasi, warna, urutan) values
('bakso-lava','Bakso Lava Wijaya','makanan','Bakso & mie ayam','Jl. Abdul Hakim','083891176689',null,5,'Setiap hari, 09.30–20.00','{0,1,2,3,4,5,6}',9.5,20,'assets/umkm/bakso-lava.jpg','{}'::text[],'{}'::text[],'bowl','#ffd9a8',1),
('ayyubi','Batagor & Bakso Bakar Ayyubi','makanan','Jajanan tusuk','Jl. Pembangunan','083898661512',null,4,'11.00–19.00','{0,1,2,3,4,5,6}',11,19,'assets/umkm/ayyubi.jpg','{}'::text[],'{}'::text[],'skewer','#ffcfb8',2),
('cerita-cireng','Cerita Cireng','makanan','Cireng isi','Kawasan Sumber USU',null,null,4,'09.00–18.00','{0,1,2,3,4,5,6}',9,18,'assets/umkm/cerita-cireng.jpg','{}'::text[],array['Pesan di lokasi']::text[],'cireng','#fff0b8',3),
('mie-balap-alfath','Mie Balap Al-Fath','makanan','Mie balap','Jl. Dr. Mansyur (depan Pintu 4 USU)',null,null,5,'09.00–18.00','{0,1,2,3,4,5,6}',9,18,'assets/umkm/mie-balap-alfath.jpg','{}'::text[],array['Pesan di lokasi']::text[],'noodle','#ffd0c9',4),
('matchaboy','MatchaBoy','minuman','Matcha kekinian','Jl. Dr. Mansyur (seberang Swalayan Metro)',null,'matchaboy.medan.usu',5,'09.00–18.00','{0,1,2,3,4,5,6}',9,18,'assets/umkm/matchaboy.jpg','{}'::text[],'{}'::text[],'matcha','#d6efc8',5),
('es-teh-jumbo','Es Teh Jumbo','minuman','Teh & minuman segar','Jl. Pembangunan','081380574260',null,5,'Senin–Jumat, 09.00–18.00','{1,2,3,4,5}',9,18,'assets/umkm/es-teh-jumbo.jpg','{}'::text[],'{}'::text[],'tea','#ffe0b0',6),
('al-madani','Al Madani Juara Cemilan','makanan','Gorengan & cemilan','Pajus (Pajak USU), Padang Bulan',null,null,null,'11.00–20.00','{0,1,2,3,4,5,6}',11,20,'assets/umkm/al-madani.jpg','{}'::text[],array['Halal','Unggulan: jamur crispy']::text[],'skewer','#ffe2b3',7),
('boba-tea','Boba Tea','minuman','Boba, jus & smoothies','Pajus (Pajak USU), Padang Bulan','081461616406',null,null,'09.30–19.45','{0,1,2,3,4,5,6}',9.5,19.75,'assets/umkm/boba-tea.jpg','{}'::text[],array['Bisa QRIS','Kontak: Kak Indah','Unggulan: smoothies buah']::text[],'tea','#f6d6ea',8),
('siomay-zakiyah','Siomay & Batagor Bandung Zakiyah','makanan','Siomay & batagor','Pajus (Pajak USU), Padang Bulan','0813-7204-972',null,null,'09.00–18.00','{0,1,2,3,4,5,6}',9,18,'assets/umkm/siomay-zakiyah.jpg',array['assets/umkm/siomay-zakiyah-2.jpg']::text[],array['Bisa QRIS','Pemilik: Pak Firman','Unggulan: batagor']::text[],'skewer','#ffd9c2',9),
('pisang-bunda','Lapak Pisang Bunda','makanan','Pisang coklat','Depan Simpang Sumber USU','083836220161',null,null,'11.00–18.00','{0,1,2,3,4,5,6}',11,18,'assets/umkm/pisang-bunda.jpg',array['assets/umkm/pisang-bunda-2.jpg']::text[],array['Hanya take away','Pemilik: Bu Ila']::text[],'cireng','#fff1a8',10),
('risol-medan','Risol Medan.id','makanan','Risol aneka isi','Pintu Doraemon USU','082283238768',null,null,'14.00–22.00','{0,1,2,3,4,5,6}',14,22,'assets/umkm/risol-medan.jpg',array['assets/umkm/risol-medan-menu.jpg']::text[],array['Halal','Terima pesanan partai besar & kecil']::text[],'cireng','#ffd2cc',11),
('king-dimsum','King Dimsum','makanan','Dimsum & bakaran','Pintu Doraemon USU','08985899484',null,null,'12.00–22.00','{0,1,2,3,4,5,6}',12,22,'assets/umkm/king-dimsum.jpg',array['assets/umkm/king-dimsum-menu.jpg']::text[],array['Halal','Ada di Shopee, Grab, Gojek','Unggulan: dimsum mentai']::text[],'bowl','#ffd6b0',12),
('laila-jus','Laila Jus','minuman','Jus buah segar','Pintu Doraemon USU','089539173040',null,null,'09.00–22.00','{0,1,2,3,4,5,6}',9,22,'assets/umkm/laila-jus.jpg','{}'::text[],array['Bisa QRIS','Hanya take away','Berdiri sejak 2023']::text[],'matcha','#e6f4c8',13),
('cireng-lava','Cireng Ayam Pedes LAVA','makanan','Cireng pedas','Pintu Doraemon USU','089539173040',null,null,'14.00–22.00','{0,1,2,3,4,5,6}',14,22,'assets/umkm/cireng-lava.jpg',array['assets/umkm/cireng-lava-menu.jpg']::text[],array['Berdiri sejak 2026']::text[],'cireng','#ffe0a8',14),
('piscok-76','Piscok Lumer 76','makanan','Piscok & gorengan','Pintu Jebol, Jl. Pembangunan',null,null,null,null,'{0,1,2,3,4,5,6}',null,null,'assets/umkm/piscok-76.jpg',array['assets/umkm/piscok-76-2.jpg']::text[],array['Halal Indonesia']::text[],'cireng','#fff0b0',15)
on conflict (id) do update set nama = excluded.nama, kategori = excluded.kategori, tagline = excluded.tagline, alamat = excluded.alamat,
  telepon = excluded.telepon, instagram = excluded.instagram, rating = excluded.rating, jam_teks = excluded.jam_teks, hari = excluded.hari,
  jam_buka = excluded.jam_buka, jam_tutup = excluded.jam_tutup, foto = excluded.foto, galeri = excluded.galeri, keterangan = excluded.keterangan, ilustrasi = excluded.ilustrasi, warna = excluded.warna, urutan = excluded.urutan;

delete from public.menu_items where umkm_id in ('bakso-lava','ayyubi','cerita-cireng','mie-balap-alfath','matchaboy','es-teh-jumbo','al-madani','boba-tea','siomay-zakiyah','pisang-bunda','risol-medan','king-dimsum','laila-jus','cireng-lava','piscok-76');
insert into public.menu_items (umkm_id, seri, nama, harga, satuan, urutan) values
('bakso-lava','Bakso','Bakso Biasa',10000,'',1),
('bakso-lava','Bakso','Bakso Urat',13000,'',2),
('bakso-lava','Bakso','Bakso Telur',13000,'',3),
('bakso-lava','Bakso','Bakso Mercon',13000,'',4),
('bakso-lava','Bakso','Bakso Keju',13000,'',5),
('bakso-lava','Mie Ayam','Mie Ayam Biasa',10000,'',6),
('bakso-lava','Mie Ayam','Mie Ayam Bakso Biasa',13000,'',7),
('bakso-lava','Mie Ayam','Mie Ayam Bakso Urat',16000,'',8),
('bakso-lava','Mie Ayam','Mie Ayam Bakso Telur',16000,'',9),
('bakso-lava','Mie Ayam','Mie Ayam Bakso Mercon',16000,'',10),
('bakso-lava','Mie Ayam','Mie Ayam Bakso Keju',16000,'',11),
('ayyubi','','Batagor',1000,'tusuk',1),
('ayyubi','','Bakso Bakar',1000,'tusuk',2),
('cerita-cireng','','Cireng Isi Keju Lumer',2000,'pcs',1),
('cerita-cireng','','Cireng Isi Ayam Pedas',2500,'pcs',2),
('cerita-cireng','','Cireng Isi Ayam Original',2500,'pcs',3),
('cerita-cireng','','Cireng Isi Bakso',2000,'pcs',4),
('cerita-cireng','','Cireng Isi Sosis',2000,'pcs',5),
('cerita-cireng','','Cireng Salju',1500,'pcs',6),
('mie-balap-alfath','','Mie Tiaw',6000,'',1),
('mie-balap-alfath','','Mie Bihun',6000,'',2),
('mie-balap-alfath','','Mie + Telur',9000,'',3),
('matchaboy','Matcha Series','Matcha OG',15000,'',1),
('matchaboy','Matcha Series','Matcha Honey',15000,'',2),
('matchaboy','Matcha Series','Matcha Cloud',18000,'',3),
('matchaboy','Matcha Series','Caramel Matcha',17000,'',4),
('matchaboy','Matcha Series','Strawberry Cream Matcha',18000,'',5),
('matchaboy','Matcha Series','Coconut Matcha',15000,'',6),
('matchaboy','Matcha Series','Matcha Cookies',18000,'',7),
('matchaboy','Matcha Series','Ube Cream Matcha Latte',20000,'',8),
('matchaboy','Matcha Series','Matcha Biscoff Latte',23000,'',9),
('matchaboy','Matcha Series','Sea Salt Matcha Latte',20000,'',10),
('matchaboy','Matcha Series','Matchoco',18000,'',11),
('matchaboy','Matcha Series','Vanilla Matcha',18000,'',12),
('matchaboy','Matcha Series','Bulgarri Matcha',18000,'',13),
('matchaboy','Non Matcha','Oreo Bliss',15000,'',14),
('matchaboy','Non Matcha','Choco Banana',15000,'',15),
('matchaboy','Non Matcha','Sweet Spin',18000,'',16),
('matchaboy','Non Matcha','Bulgarri',17000,'',17),
('matchaboy','Non Matcha','Mango Sparkling',15000,'',18),
('es-teh-jumbo','Milk Boba Series','Red Velvet',6000,'',1),
('es-teh-jumbo','Milk Boba Series','Coklat Regal',6000,'',2),
('es-teh-jumbo','Milk Boba Series','Thai Tea',6000,'',3),
('es-teh-jumbo','Milk Boba Series','Green Tea Latte',6000,'',4),
('es-teh-jumbo','Milk Boba Series','Taro Latte',6000,'',5),
('es-teh-jumbo','Milk Boba Series','Vanilla Oreo',6000,'',6),
('es-teh-jumbo','Milk Boba Series','Cappuccino',6000,'',7),
('es-teh-jumbo','Milk Boba Series','Mango Latte',6000,'',8),
('es-teh-jumbo','Milk Boba Series','Avocado Coffee',6000,'',9),
('es-teh-jumbo','Milk Boba Series','Strawberry Latte',6000,'',10),
('es-teh-jumbo','Milk Boba Series','Avocado Latte',6000,'',11),
('es-teh-jumbo','Milk Boba Series','Bubblegum',6000,'',12),
('es-teh-jumbo','Tea Series','Original Tea',4000,'',13),
('es-teh-jumbo','Tea Series','Lemon Tea',5000,'',14),
('es-teh-jumbo','Tea Series','Leci Tea',6000,'',15),
('es-teh-jumbo','Tea Series','Grape Tea',6000,'',16),
('es-teh-jumbo','Tea Series','Mangga Tea',5000,'',17),
('es-teh-jumbo','Tea Series','Melon Tea',5000,'',18),
('es-teh-jumbo','Tea Series','Milk Tea',6000,'',19),
('es-teh-jumbo','Tea Series','Orange Tea',6000,'',20),
('es-teh-jumbo','Tea Series','Strawberry Tea',6000,'',21),
('es-teh-jumbo','Bliss Series','Strawberry Bliss',5000,'',22),
('es-teh-jumbo','Bliss Series','Leci Bliss',5000,'',23),
('es-teh-jumbo','Bliss Series','Orange Bliss',5000,'',24),
('es-teh-jumbo','Bliss Series','Melon Bliss',5000,'',25),
('es-teh-jumbo','Bliss Series','Mangga Bliss',5000,'',26),
('es-teh-jumbo','Yakult Series','Yakult Orange',5000,'',27),
('es-teh-jumbo','Yakult Series','Yakult Melon',5000,'',28),
('es-teh-jumbo','Yakult Series','Yakult Strawberry',5000,'',29),
('es-teh-jumbo','Yakult Series','Yakult Leci',6000,'',30),
('es-teh-jumbo','Milky Shake Jelly','Tiramisu',7000,'',31),
('es-teh-jumbo','Milky Shake Jelly','Chocolate',7000,'',32),
('es-teh-jumbo','Milky Shake Jelly','Bubblegum',7000,'',33),
('es-teh-jumbo','Milky Shake Jelly','Taro',7000,'',34),
('es-teh-jumbo','Mojito Series','Original Mojito',6000,'',35),
('es-teh-jumbo','Mojito Series','Leci Mojito',6000,'',36),
('es-teh-jumbo','Mojito Series','Orange Mojito',6000,'',37),
('es-teh-jumbo','Mojito Series','Strawberry Mojito',6000,'',38),
('es-teh-jumbo','Mojito Series','Blueberry Ice Mojito',6000,'',39),
('es-teh-jumbo','Mojito Series','Passion Ice Mojito',6000,'',40),
('es-teh-jumbo','Mojito Series','Raspberry Ice Mojito',6000,'',41),
('es-teh-jumbo','Mojito Series','Blackcurrant Ice Mojito',6000,'',42),
('es-teh-jumbo','Mojito Series','Melon Ice Mojito',6000,'',43),
('es-teh-jumbo','Mojito Series','Nanas Ice Mojito',6000,'',44),
('es-teh-jumbo','Mojito Series','Sunset Ice Mojito',6000,'',45),
('al-madani','','Jamur Crispy',null,'',1),
('al-madani','','Cempedak Goreng',null,'',2),
('al-madani','','Durian Goreng',null,'',3),
('al-madani','','Kentang Spiral',null,'',4),
('al-madani','','Singkong Gaul',null,'',5),
('al-madani','','Risol Ayam Mayo',null,'',6),
('boba-tea','','Boba Drink',5000,'',1),
('boba-tea','','Thai Tea',7000,'',2),
('boba-tea','','Boba Brown Sugar',10000,'',3),
('boba-tea','','Boba Cheese',10000,'',4),
('boba-tea','','Alpukat Kocok',10000,'',5),
('boba-tea','','Smoothies Buah',10000,'',6),
('boba-tea','','Squash Jelly',10000,'',7),
('boba-tea','','Jus Buah',10000,'',8),
('siomay-zakiyah','','Batagor',null,'',1),
('siomay-zakiyah','','Siomay',null,'',2),
('siomay-zakiyah','','Tahu',null,'',3),
('siomay-zakiyah','','Pangsit',null,'',4),
('pisang-bunda','','Pisang Coklat',2000,'',1),
('pisang-bunda','','Pisang Naga',2000,'',2),
('risol-medan','','Risol Mayo',3500,'',1),
('risol-medan','','Risol Ayam Suwir Pedas',3500,'',2),
('risol-medan','','Risol Mozarella',3500,'',3),
('risol-medan','','Risol Coklat Keju',4000,'',4),
('risol-medan','','Risol Matcha Keju',4000,'',5),
('king-dimsum','Special Kukus','Dimsum Ayam',2000,'',1),
('king-dimsum','Special Kukus','Dimsum Rumput Laut',2500,'',2),
('king-dimsum','Special Kukus','Dimsum Kepiting',2500,'',3),
('king-dimsum','Special Kukus','Dimsum Udang',2500,'',4),
('king-dimsum','Dimsum Goreng','Dimsum Goreng Keju Lumer',4000,'',5),
('king-dimsum','Special Mentai','Dimsum Mentai isi 6',20000,'',6),
('king-dimsum','Special Mentai','Dimsum Mentai isi 8',25000,'',7),
('king-dimsum','Special Mentai','Bakso Mentai M',11000,'',8),
('king-dimsum','Special Mentai','Bakso Mentai L',17000,'',9),
('king-dimsum','Spesial Bakaran','Burger Krispi Telur',13000,'',10),
('king-dimsum','Spesial Bakaran','Burger Krispi Dobel Telur',16000,'',11),
('king-dimsum','Spesial Bakaran','Kebab Krispi Telur',13000,'',12),
('king-dimsum','Spesial Bakaran','Kebab Krispi Telur Sosis',15000,'',13),
('king-dimsum','Spesial Bakaran','Kebab Daging Telur',16000,'',14),
('king-dimsum','Spesial Bakaran','Roti Bakar Biasa',3000,'',15),
('king-dimsum','Spesial Bakaran','Roti Bakar Bandung',13000,'',16),
('laila-jus','','Jus Mangga',5000,'',1),
('laila-jus','','Jus Buah (aneka)',5000,'',2),
('laila-jus','','Jus Alpukat',6000,'',3),
('laila-jus','','Jus Mix',6000,'',4),
('cireng-lava','','Cireng Ayam Pedas',2500,'pcs',1),
('cireng-lava','','Cireng Ayam Ori',2500,'pcs',2),
('cireng-lava','','Cireng Bakso Pedas',2500,'pcs',3),
('cireng-lava','','Cireng Sosis Pedas',2500,'pcs',4),
('cireng-lava','','Cireng Keju',2500,'pcs',5),
('piscok-76','','Piscok Coklat Original',3000,'pcs',1),
('piscok-76','','Piscok Coklat Kacang',3000,'pcs',2),
('piscok-76','','Piscok Keju',3000,'pcs',3),
('piscok-76','','Martabak Telur',3000,'pcs',4),
('piscok-76','','Lumpia Sayur',3000,'pcs',5),
('piscok-76','','Tahu Jeletek',3000,'pcs',6);
