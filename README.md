<img src="public/mascot/box.png" align="right" width="140" alt="Maskot UnLoved membawa paket">

# UnLoved · Banyumas

UnLoved adalah tempat jual beli barang preloved untuk warga Kabupaten Banyumas. Temukan barang berdasarkan kecamatan, cek kondisi dan ulasan penjual, lalu lanjutkan percakapan di WhatsApp. Pembeli dan penjual menyepakati serah terima dan pembayaran secara langsung.

Aplikasi menggunakan Next.js, React, TypeScript, Tailwind CSS, serta Supabase untuk autentikasi, PostgreSQL dan penyimpanan foto.

- Pengunjung dapat menjelajah, memfilter, dan menyimpan favorit di browser.
- Anggota masuk lewat Google untuk memasang iklan, mencari barang, atau menghubungi penjual.
- Penjual mengelola stok dan mencatat penjualan. Pembeli dapat mengonfirmasi transaksi dan menulis ulasan.
- Pengelola meninjau iklan, laporan dan promosi.

Lihat [panduan penggunaan](PANDUAN.md) untuk alur transaksi dan moderasi.

## Menjalankan proyek

Gunakan Node.js 24 dan npm. Unduh kode atau jalankan perintah berikut.

```sh
git clone https://github.com/nathanAmanta314/UnLoved.git
cd UnLoved
npm ci
```

Salin [`.env.example`](.env.example) menjadi `.env.local`. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` dengan URL dan kunci publik dari proyek Supabase Anda. Simpan rahasia OAuth hanya di pengaturan penyedia.

### Database

Untuk proyek Supabase kosong, jalankan berkas berikut sekali dan secara berurutan melalui SQL Editor. Pada proyek yang sudah dikonfigurasi, jalankan hanya migrasi yang belum diterapkan.

1. [001_reboot.sql](supabase/001_reboot.sql)
2. [002_marketplace_updates.sql](supabase/002_marketplace_updates.sql)
3. [003_stock_and_activity.sql](supabase/003_stock_and_activity.sql)
4. [004_workflows.sql](supabase/004_workflows.sql)
5. [20261226005619_marketplace_receipts.sql](supabase/migrations/20261226005619_marketplace_receipts.sql)
6. [20261227015050_marketplace_guards.sql](supabase/migrations/20261227015050_marketplace_guards.sql)
7. [20261228112916_marketplace_consistency.sql](supabase/migrations/20261228112916_marketplace_consistency.sql)

**Perhatian saat memperbarui instalasi lama.** Uji migrasi terakhir dan antarmuka baru sebagai satu paket di staging. Kontrak RPC kini mewajibkan `revision` untuk perubahan harga, edit dan penjualan, `previous_invite` untuk koreksi, `due_at` untuk laporan transfer serta `enabled` untuk mengikuti dan memblokir. Muat ulang tab lama. Jika permintaan ditolak, periksa status terbaru sebelum mencoba kembali. Lihat [pemeriksaan tampilan dan akses](#pemeriksaan-tampilan-dan-akses) untuk cakupan pengujian lokal.

Migrasi menyiapkan skema `unloved`, RPC `public.unloved_v2` dan bucket `unloved-v2`. Akun pengguna, iklan dan data transaksi dari instalasi lain tidak ikut disalin. Setelah login pertama, pengelola database dapat memberikan peran `owner` pada akun sendiri di `unloved.members` setelah mencocokkan UUID dengan Supabase Auth.

### Setelah migrasi keamanan

Masuk ulang sebagai Owner melalui Google. Atur WhatsApp layanan dan rekening banner di **Admin → Pengaturan**. Lihat [petunjuk verifikasi](PANDUAN.md#verifikasi-whatsapp). Nomor lama tidak dianggap terverifikasi secara otomatis. Katalog tetap dapat dibuka. Chat membutuhkan nomor terverifikasi untuk kedua pihak.

RPC memeriksa sesi OAuth aktif dan identitas Google. Pertahankan Google sebagai satu-satunya penyedia OAuth untuk aplikasi ini. Jika menambah penyedia lain atau mengubah skema Supabase Auth, tinjau kembali fungsi `unloved.google_session()` dan uji akun Owner. Sesi email dan kata sandi tidak dapat digunakan untuk akses anggota UnLoved. Pengaturan penyedia Auth berlaku untuk seluruh proyek Supabase.

### Server lokal

```sh
npm run dev -- --hostname 127.0.0.1
```

Buka [UnLoved di browser](http://127.0.0.1:3000/). Untuk menguji build produksi, hentikan server pengembangan, jalankan `npm run build`, lalu `npm start -- --hostname 127.0.0.1`.

Gambar contoh dari Unsplash tersimpan di `public/sample-*.jpg` dengan ID foto pada nama berkas. Maskot dan logo berasal dari proyek UnLoved.

## Login Google

Buka [panduan aktivasi lokal](http://127.0.0.1:3000/aktivasi-google) untuk menyalin alamat dan memeriksa status di Supabase. Gunakan alamat yang sama selama pengujian agar cookie login dapat terbaca.

1. Buat OAuth client jenis Web application pada Google Cloud. Gunakan origin http://127.0.0.1:3000 untuk uji lokal.
2. Salin callback URL dari Supabase Authentication → Providers → Google ke Authorized redirect URIs di Google. Biasanya berbentuk https://PROJECT_REF.supabase.co/auth/v1/callback.
3. Di Supabase, aktifkan provider Google serta masukkan Client ID dan Client Secret. Simpan rahasia hanya di dashboard penyedia.
4. Tambahkan http://127.0.0.1:3000/auth/callback ke daftar Redirect URLs di Supabase. Sertakan domain produksi yang tepat saat deploy. Alamat callback tetap sama untuk semua halaman. Tujuan setelah login tersimpan dalam cookie sementara selama satu jam. Setelah disimpan, muat ulang halaman dan coba memakai akun Google uji.
5. Uji akun Owner dan periksa hak akses Admin. Login email sudah dihapus dari antarmuka. Pengaturan penyedia di Supabase tetap terpisah. Setelah akses Google untuk Owner berhasil, nonaktifkan metode masuk lain di Supabase jika tidak digunakan aplikasi lain pada proyek yang sama.

[Panduan Google Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

## Pemeriksaan tampilan dan akses

Gunakan Node.js 24, dependensi dari `npm ci` dan server lokal di `http://127.0.0.1:3000`. Gunakan proyek Supabase pengujian terpisah untuk data yang dibaca server. Untuk alamat kanonis dan sitemap, gunakan `NEXT_PUBLIC_SITE_URL` berupa URL lengkap tanpa path saat build atau biarkan aplikasi memakai `VERCEL_PROJECT_PRODUCTION_URL` bila tersedia.

```powershell
node scripts/audit-ui.mjs
$env:AUDIT_UI = "1"
npm.cmd run test:browser
node scripts/auth-check.mjs
```

Skrip pertama memeriksa katalog publik dan menyimpan tangkapan layar serta JSON di `.audit-ui/` yang diabaikan Git. Isi katalog menentukan ketersediaan layar detail. Skrip kedua memeriksa alur akun dengan PGlite dan respons peramban tiruan. Mode `AUDIT_UI` menambah lebar layar dan pemeriksaan axe-core dari dependensi pengembangan yang terkunci. Skrip terakhir menyimulasikan penyedia OAuth.

## Uji penerimaan

Jalankan npm.cmd test, npm.cmd run lint dan npm.cmd run build. Uji database lokal memakai PGlite dan tabel Auth/Storage tiruan. Pengujian lokal tidak mengubah database terhubung.

1. Tamu dapat melihat iklan dan filter. Klik chat meminta login. Kontak penjual uji membuka pemilih penerima di WhatsApp. Gunakan hanya kontak yang Anda pilih sendiri. Tidak ada pengiriman otomatis.
2. Pembeli membuka Transaksi → Pembelian untuk melihat kode kontak yang berlaku tujuh hari. Penjual memasukkan kode yang sama di Iklan saya setelah serah terima, lalu menyalin undangan yang berlaku tujuh hari.
3. Hanya akun yang dipilih dapat mengonfirmasi. Ulasan opsional, maksimal satu. Laporan masuk antrean admin.
4. Penjual baru menambahkan nomor dan kecamatan, memverifikasi WhatsApp, kemudian mengunggah 2–6 foto untuk satu iklan jual atau mengisi Dicari. Admin memeriksa pengajuan pertama. Draf teks disimpan per akun pada perangkat itu saja.
5. Admin meninjau promosi dan menyetujui setelah memeriksa dana secara manual. Banner memakai foto sampul, materi penjual atau hasil desain admin. Status terjual mengakhiri penayangan.

## Sebelum dibuka untuk umum

- Aktifkan dan uji Google, URL produksi, upload foto nyata, moderasi, konfirmasi lintas perangkat, pemulihan akun, dan pencadangan. Pisahkan atau bersihkan akun dan iklan uji dengan persetujuan pemilik.
- URL foto bersifat publik termasuk saat moderasi. Browser mengonversi foto ke WebP. Storage membatasi akses, jenis, ukuran dan kuota 36 gambar per 24 jam. Untuk validasi isi independen, tambahkan dekoder di server sebelum publikasi. Sebelum rilis, bersihkan file yatim, audit pembatasan dan siapkan penanganan keberatan. Jangan mengunggah informasi sensitif.
- Halaman memakai navigasi hash dan satu pembacaan data dengan batas 1.000 iklan. Sebelum memperbesar skala, siapkan pagination, halaman detail SEO dan pembacaan per fitur. Halaman Aktivitas, Iklan saya, Mengikuti dan Admin diperbarui setiap 30 detik selama tab terlihat.
- Pembayaran dan pengecekan dana dilakukan di luar aplikasi. Admin mencocokkan pembayaran dan menerbitkan konten Instagram secara manual. Tidak ada integrasi QRIS otomatis. Proses blokir akun masih berupa penangguhan. Belum ada penghapusan akun mandiri.
- Deployment publik, domain, dan hosting belum diubah. Pantau kuota foto, bandwidth dan biaya layanan sebelum memperluas penggunaan.


## Pemeriksaan akun versi 2.6

Dengan server lokal di port 3000, jalankan `node scripts/auth-check.mjs` untuk menguji tampilan ketika Google belum aktif, tujuan setelah masuk dan pembatalan. Browser menyimulasikan perpindahan ke penyedia. Login Google nyata memerlukan konfigurasi dan pengujian terpisah.

## Pembaruan 2.3

Migrasi 004 sudah aktif di Supabase UnLoved. Jangan ulangi migrasi pada proyek ini. Gunakan skrip 004_workflows.sql sekali jika memasang versi ini di proyek lain yang sudah menggunakan 003.

- [Favorit](http://127.0.0.1:3000/#favorit) disimpan per akun setelah masuk. Favorit tamu tetap di browser. Penanda lama di browser tidak dipindahkan otomatis ke akun mana pun.
- [Notifikasi](http://127.0.0.1:3000/#notifikasi) memuat 50 pemberitahuan terakhir sejak pembaruan. Buka pemberitahuan atau klik Tandai semua dibaca. Notifikasi hanya di situs. Tab aktif memeriksa pembaruan setiap 30–60 detik. Pengingat masa tayang tersedia di Aktivitas.
- Buka [Pengaturan Owner](http://127.0.0.1:3000/#admin/pengaturan). Isi nomor WhatsApp layanan untuk verifikasi, rekening banner, tarif per hari dan biaya desain. Pemohon verifikasi dapat melihat nomor layanan. Paket Instagram tersedia jika tarif tambahannya di atas 0. Nomor admin dibiarkan kosong sampai Owner memasukkannya.
- Di [Iklan saya](http://127.0.0.1:3000/#milik), pilih Promosikan di banner pada barang aktif. Pilih durasi 1, 3 atau 7 hari. Periksa total, lalu ajukan. Tunggu tagihan aktif dan ikuti [langkah pembayaran banner](PANDUAN.md#pembayaran-banner). Jangan transfer berdasarkan instruksi dari chat.
- Di [Promosi](http://127.0.0.1:3000/#admin/promosi), periksa materi, terbitkan tagihan, lalu cocokkan laporan transfer dengan mutasi rekening. Jika penjual memilih jasa desain, unggah hasil desain saat menayangkan. Pengelola tidak dapat menyetujui promosi sendiri. Satu slot dapat tayang pada satu waktu. Untuk Instagram, admin mengunggah sendiri, lalu mencatat URL publikasi tanpa parameter. Tautan akan tersedia di Iklan saya.
- Iklan terjual habis atau keluar dari status aktif menghentikan banner. Penyelesaian pembayaran dan pengembalian dana harus dikoordinasikan dengan pengelola.
- Unggahan foto dikompresi di browser dan diperiksa agar gambar identik tidak terkirim dua kali dalam satu pilihan. Unggahan berhasil digunakan kembali jika formulir yang sama perlu dicoba ulang. Berkas lama yang tidak lagi terpakai masih perlu dibersihkan berkala.

### Uji browser otomatis

Dengan server di http://127.0.0.1:3000 dan Chrome atau Edge terpasang, jalankan `npm.cmd run test:browser` dari terminal lain di direktori ini. Jika browser di lokasi khusus, isi variabel CHROME_PATH dengan lokasi berkas aplikasi. Tes memakai halaman lokal dan mengganti operasi browser ke database serta penyimpanan tiruan. Tidak membutuhkan password, kontak WhatsApp atau akun Instagram. Uji dengan layanan asli memakai akun uji terpisah sebelum peluncuran.

## Pembaruan 2.2

Migrasi 003 sudah aktif di proyek Supabase yang terhubung. Jangan jalankan ulang. Untuk proyek lain yang sudah menggunakan 002, lanjutkan dengan 003 dan 004 berurutan.

- Pembeli dan pemilik iklan memverifikasi WhatsApp dan mengisi kecamatan sebelum chat. Pesan memuat nama produk, tautan dan kode kontak. Penjual bisa meninjau, memblokir dan melaporkan kontak melalui Iklan saya. Blokir di UnLoved hanya berlaku di situs.
- Iklan jual memiliki stok 1 sampai 999 unit. Untuk mencatat transaksi, buka Iklan saya, pilih Tandai terjual, cocokkan kode dengan WhatsApp dan isi jumlah unit setelah serah terima. Sisa stok tetap muncul di katalog. Stok habis menghentikan promosi dan mengeluarkan iklan dari katalog. Barang tetap terlihat di profil.
- Satu akun pembeli memiliki maksimal satu transaksi per iklan. Gabungkan semua unit untuk pembeli tersebut. Opsi penjualan di luar situs mengurangi stok tanpa membuat undangan bagi pembeli. Koreksi undangan membatalkan tautan sebelumnya tanpa mengubah stok.
- Hanya akun yang dipilih dapat mengonfirmasi dan menulis satu ulasan selama tujuh hari sejak undangan. Foto, harga iklan, kondisi dan nama barang disimpan saat penjualan. Untuk transaksi sebelum pembaruan, data produk berasal dari iklan saat migrasi. UnLoved tidak memverifikasi pembayaran di WhatsApp.
- Halaman Mengikuti menampilkan penjual yang diikuti dan iklan terbarunya. Pencarian mendukung beberapa kata, kategori, urutan relevansi dan prioritas kecamatan di profil. Pengurutan kecamatan tidak menggunakan koordinat GPS.
- Admin meninjau laporan per kasus, termasuk spam dari kontak calon pembeli. Ringkasan menghitung 100 penjual unik dan 11 transaksi terkonfirmasi sebagai target 30 hari. Aktivitas akun uji ikut dihitung.
- Uji database mencakup penjualan parsial, stok habis, pembatasan laporan, izin ulasan, undangan berbeda, penghentian banner, serta pemisahan data pribadi pembeli.

## Pembaruan 2.1

Untuk instalasi dengan skema 001 di proyek berbeda, jalankan 002, 003 lalu 004. Jangan menjalankan ulang migrasi pada database yang sudah memuat perubahan.

- [Iklan saya](http://127.0.0.1:3000/#milik) → Edit produk. Pertahankan foto lama, tambah foto, ubah sampul atau hapus sebelum menyimpan. Satu foto lama boleh tetap dipakai. Iklan jual baru dan penggantian seluruh foto memerlukan 2–6 gambar. Menghapus dari iklan tidak menghapus file di Storage.
- Harga wajar, kondisi, nego dan kecamatan bisa diperbarui tanpa menurunkan iklan yang sudah disetujui. Judul, kategori, deskripsi, atau foto masuk moderasi. Barang terjual tidak boleh diubah. Saat nomor penjual diganti, iklan aktif masuk pemeriksaan.
- [Profil](http://127.0.0.1:3000/#profil) → isi nomor WhatsApp sendiri. Nomor contoh 6280000000000 membuka pemilih penerima dengan draf. Nomor asli membuka tujuan langsung. Jika peramban memblokir tab baru, gunakan tautan di bawah draf.
- [Pusat laporan](http://127.0.0.1:3000/#admin/laporan) tersedia untuk Owner atau Admin. Tab Terbuka, Selesai dan Semua dapat dicari berdasarkan nama pengguna, barang, atau alasan. Saat aktif, halaman meminta data setiap 30 detik. Setiap laporan diproses terpisah sejak versi 2.2. Catatan tindak lanjut dapat dibaca pelapor di [Laporan saya](http://127.0.0.1:3000/#aktivitas/laporan).
- Profil penjual menampilkan nilai rata-rata, foto, nama barang, harga iklan, area dan tanggal. Harga iklan belum tentu merupakan harga akhir yang disepakati. Untuk ulasan lama yang belum memiliki tanggal penulisan, aplikasi menampilkan tanggal transaksi.

Pengujian penerimaan awal dilakukan dengan Chrome dan data terisolasi untuk tindakan moderasi serta perubahan iklan. Akses publik dan akun uji diperiksa terhadap proyek terhubung. Pengujian WhatsApp hanya memeriksa alamat tujuan dan draf. Tidak ada pesan dikirim.
