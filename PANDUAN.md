# Panduan UnLoved 2.6

[Buka katalog lokal](http://127.0.0.1:3000/#home) · [Masuk](http://127.0.0.1:3000/#login) · [Cara kerja](http://127.0.0.1:3000/#panduan)

## Siapa bisa melakukan apa?

| Akses | Kegunaan | Syarat |
| --- | --- | --- |
| Tamu | Melihat katalog dan profil publik, mencari, memfilter, menyimpan favorit lokal | Tidak perlu masuk |
| [Pembeli](http://127.0.0.1:3000/#login) | Menghubungi penjual dan membuka undangan pembelian | Masuk dengan Google. Isi nomor WhatsApp dan kecamatan sebelum chat. |
| [Penjual](http://127.0.0.1:3000/#jual) | Pasang, sunting dan kelola iklan, catat penjualan | Akun anggota yang sama. Lengkapi profil dan ajukan iklan pertama. |
| [Admin](http://127.0.0.1:3000/#admin) | Moderasi iklan, tangani laporan, tinjau transaksi dan promosi | Ditunjuk oleh Owner |
| Owner | Seluruh akses Admin, pengaturan dan pemberian akses admin | Gunakan akun pribadi yang telah ditetapkan. Jangan gunakan akun contoh. |

Pilih **Lanjutkan dengan Google** untuk masuk atau membuat akun. Akun yang sama dapat dipakai untuk membeli dan menjual. Server tetap memeriksa hak setiap akun. Owner dapat menunjuk admin di **Admin → Pengguna** setelah mencocokkan ID pengguna. Jangan memberi peran admin kepada akun bersama.

## Mencoba sendiri di komputer ini

1. Buka katalog, cari barang, pilih kecamatan dan coba simpan favorit. Setelah Google aktif, gunakan dua akun Google berbeda di dua profil browser untuk mencoba alur pembeli dan penjual. Lengkapi nomor WhatsApp serta kecamatan di profil masing-masing. Siapkan satu iklan uji yang telah ditinjau.
2. Masuk sebagai pembeli. Buka barang dari penjual uji. Tekan **Chat WhatsApp**. Periksa draf yang berisi nama barang, harga, tautan, dan kode kontak. Nomor contoh dapat membuka pemilih kontak. Saat pengujian, cukup salin kode dari **Transaksi → Pembelian** tanpa mengirim pesan.
3. Masuk sebagai penjual yang memasang barang tersebut di jendela kedua. Buka **Iklan saya → Tandai terjual**. Masukkan kode dari pembeli dan jumlah yang diserahkan. Gunakan iklan khusus pengujian karena penyimpanan benar-benar mengurangi stok.
4. Setelah pencatatan, buka akun pembeli di **Transaksi → Pembelian** atau pakai tautan yang disalin penjual. Konfirmasi penerimaan jika sudah selesai. Ulasan bersifat opsional. Pilih **Saya tidak membeli** untuk menyampaikan sanggahan atas undangan yang keliru.
5. Jika menggunakan akun Owner, buka [Moderasi](http://127.0.0.1:3000/#admin/moderasi), [Laporan](http://127.0.0.1:3000/#admin/laporan), atau [Transaksi](http://127.0.0.1:3000/#admin/transaksi). Pengelola yang terlibat dalam suatu kasus harus menyerahkannya ke pengelola lain.

## Kode dan status

| Penanda | Dibuat ketika | Fungsinya |
| --- | --- | --- |
| 8 karakter | Pembeli meminta kontak suatu iklan | Menghubungkan draf WhatsApp dengan pembeli dan iklan. Kode sama selama pembeli dan iklan sama. |
| UL-… | Penjual mencatat penjualan | Referensi transaksi untuk kedua pihak dan pengelola. Harga yang ditampilkan berasal dari iklan saat penjualan. |
| Tautan ulasan | Penjual memilih transaksi lewat UnLoved dan memasukkan kode | Hanya akun pembeli yang sesuai bisa menjawab dan mengulas sekali dalam 7 hari. |
| LP-… | Pengguna membuat laporan atau menyangkal pembelian | Pelapor dan pengelola dapat melacak kasus yang sama. Jika ada laporan terbuka pada pihak dan iklan yang sama, sanggahan ditambahkan ke kasus itu. |

Banyak orang dapat menawar satu barang. Membuka WhatsApp tidak memesan barang, mengurangi stok, atau membuktikan pesan telah terkirim. Penjual bisa menahan barang 24 jam. Catat penjualan setelah pembeli menerima barang dan penjual menerima pembayaran. Stok tersisa tetap tayang. Stok nol mengakhiri promosi dan mengeluarkan barang dari katalog utama. Satu pembeli memiliki satu transaksi per iklan, jadi gabungkan jumlah unitnya. Penjualan di luar UnLoved tidak mendapat ulasan.

Jika salah memasukkan kode, penjual dapat mengoreksi undangan selama pembeli belum menjawab. Tautan lama dibatalkan. Jika pembeli menyangkal, laporan diteruskan ke pengelola. Stok tidak dipulihkan otomatis karena sengketa perlu diperiksa. Simpan bukti pembayaran dan chat. Website tidak memeriksa isi percakapan WhatsApp, kepemilikan nomor, atau perpindahan uang. Kesepakatan palsu antar-akun masih mungkin.

## Menangani spam dan laporan

- Pengajuan pertama dibatasi satu sampai disetujui. Iklan memerlukan 2–6 foto berbeda. Judul berulang, teks mencurigakan, perubahan besar pada iklan, atau harga sangat rendah dapat memicu peninjauan. Admin dapat meminta revisi iklan aktif disertai alasan.
- Dalam 24 jam berlaku batas tiga pengajuan per akun atau nomor, 15 kontak baru per pembeli, dan lima laporan pengguna. Laporan yang sama tidak dapat ditumpuk selagi masih terbuka. Laporan tidak otomatis menghukum pihak terlapor.
- Buka **Laporkan masalah** pada barang atau riwayat pembelian. Penjual dapat memakai **Kontak masuk → Laporkan kontak**. Pelapor melihat keputusan di [Laporan saya](http://127.0.0.1:3000/#aktivitas/laporan). Admin dapat mencari kasus menurut kode LP, kode UL terkait, nama atau barang. Bukti WhatsApp perlu diperiksa terpisah. Blokir di website hanya berlaku di website.

## Sebelum peluncuran

Google masih memerlukan OAuth Client Google Cloud, konfigurasi provider di Supabase, dan alamat callback yang sesuai. Gunakan [panduan aktivasi lokal](http://127.0.0.1:3000/aktivasi-google). Masukkan rahasia hanya pada pengaturan provider Supabase.

Pastikan http://127.0.0.1:3000/auth/callback ada di daftar Redirect URLs Supabase dan tambahkan alamat produksi sebelum rilis. Uji akses Google Owner sebelum menonaktifkan metode masuk lain di Supabase.

Tautan yang dimulai dengan 127.0.0.1 hanya bekerja di komputer tempat server dijalankan. Agar tautan produk atau undangan WhatsApp bisa dibuka di ponsel lain, gunakan alamat website yang dapat diakses kedua perangkat.
