# Panduan UnLoved

[Buka katalog lokal](http://127.0.0.1:3000/#home) · [Masuk](http://127.0.0.1:3000/#login) · [Cara kerja](http://127.0.0.1:3000/#panduan)

## Siapa bisa melakukan apa?

| Akses | Kegunaan | Syarat |
| --- | --- | --- |
| Tamu | Melihat katalog dan profil publik, mencari, memfilter, menyimpan favorit lokal | Tidak perlu masuk |
| [Pembeli](http://127.0.0.1:3000/#login) | Menghubungi penjual dan membuka undangan pembelian | Masuk dengan Google. Isi kecamatan dan verifikasi WhatsApp sebelum chat. |
| [Penjual](http://127.0.0.1:3000/#jual) | Pasang, sunting dan kelola iklan, catat penjualan | Akun anggota yang sama. Lengkapi profil dan ajukan iklan pertama. |
| [Admin](http://127.0.0.1:3000/#admin) | Moderasi iklan, tangani laporan, tinjau transaksi dan promosi | Ditunjuk oleh Owner |
| Owner | Seluruh akses Admin, pengaturan dan pemberian akses admin | Gunakan akun pribadi yang telah ditetapkan. Jangan gunakan akun contoh. |

Pilih **Lanjutkan dengan Google** untuk masuk atau membuat akun. Akun yang sama dapat dipakai untuk membeli dan menjual. Server tetap memeriksa hak setiap akun. Owner dapat menunjuk admin di **Admin → Pengguna** setelah mencocokkan ID pengguna. Jangan memberi peran admin kepada akun bersama.

## Mencoba sendiri di komputer ini

1. Buka katalog, cari barang, pilih kecamatan dan coba simpan favorit. Setelah Google aktif, gunakan dua akun Google berbeda di dua profil browser untuk mencoba alur pembeli dan penjual. Isi kecamatan dan verifikasi nomor WhatsApp di setiap profil. Siapkan satu iklan uji yang telah ditinjau.
2. Masuk sebagai pembeli. Buka barang dari penjual uji. Tekan **Chat WhatsApp**. Periksa draf yang berisi nama barang, harga, tautan, dan kode kontak. Nomor contoh dapat membuka pemilih kontak. Saat pengujian, cukup salin kode dari **Transaksi → Pembelian** tanpa mengirim pesan.
3. Masuk sebagai penjual yang memasang barang tersebut di jendela kedua. Buka **Iklan saya → Tandai terjual**. Masukkan kode dari pembeli dan jumlah yang diserahkan. Gunakan iklan khusus pengujian karena penyimpanan benar-benar mengurangi stok.
4. Setelah pencatatan, buka akun pembeli di **Transaksi → Pembelian** atau pakai tautan yang disalin penjual. Konfirmasi penerimaan jika sudah selesai. Ulasan bersifat opsional. Pilih **Saya tidak membeli** untuk menyampaikan sanggahan atas undangan yang keliru.
5. Jika menggunakan akun Owner, buka [Moderasi](http://127.0.0.1:3000/#admin/moderasi), [Laporan](http://127.0.0.1:3000/#admin/laporan), atau [Transaksi](http://127.0.0.1:3000/#admin/transaksi). Pengelola yang terlibat dalam suatu kasus harus menyerahkannya ke pengelola lain.

## Katalog dan stok

- Contoh iklan ditampilkan terpisah dan tidak bisa dihubungi. Gunakan iklan milik akun uji untuk mencoba chat.
- Saat menyimpan iklan, pilih kategori dan kondisi secara eksplisit. Draf teks disimpan di perangkat ini. Hindari menyimpan data sensitif di perangkat bersama.
- Jika ada pesan bahwa stok, harga, atau undangan berubah, muat ulang dan periksa riwayat sebelum mengulang tindakan. Transaksi di luar aplikasi tetap mengurangi stok.
- Penggantian nomor mengharuskan verifikasi ulang dan dapat menghentikan promosi. Periksa pengajuan serta laporan transfer yang masih berjalan lebih dulu.

## Kode dan status

| Penanda | Dibuat ketika | Fungsinya |
| --- | --- | --- |
| 8 karakter | Pembeli meminta kontak suatu iklan | Menghubungkan draf WhatsApp dengan pembeli dan iklan. Berlaku tujuh hari. Setelah kedaluwarsa, pembeli bisa membuka chat lagi untuk mendapatkan kode baru. |
| UL-… | Penjual mencatat penjualan | Referensi transaksi untuk kedua pihak dan pengelola. Harga yang ditampilkan berasal dari iklan saat penjualan. |
| Tautan ulasan | Penjual memilih transaksi lewat UnLoved dan memasukkan kode | Hanya akun pembeli yang sesuai bisa menjawab dan mengulas sekali dalam 7 hari. |
| LP-… | Pengguna membuat laporan atau menyangkal pembelian | Pelapor dan pengelola dapat melacak kasus yang sama. Jika ada laporan terbuka pada pihak dan iklan yang sama, sanggahan ditambahkan ke kasus itu. |

Banyak orang dapat menawar satu barang. Membuka WhatsApp tidak memesan barang, mengurangi stok, atau membuktikan pesan telah terkirim. Penjual bisa menahan barang 24 jam. Catat penjualan setelah pembeli menerima barang dan penjual menerima pembayaran. Stok tersisa tetap tayang. Stok nol mengakhiri promosi dan mengeluarkan barang dari katalog utama. Satu pembeli memiliki satu transaksi per iklan, jadi gabungkan jumlah unitnya. Penjualan di luar UnLoved tidak mendapat ulasan.

Jika salah memasukkan kode, penjual dapat mengoreksi undangan selama pembeli belum menjawab. Tautan lama dibatalkan. Jika pembeli menyangkal, laporan diteruskan ke pengelola. Stok tidak dipulihkan otomatis karena sengketa perlu diperiksa. Simpan bukti pembayaran dan chat. Admin memeriksa nomor pengirim secara manual saat verifikasi. UnLoved tidak membaca percakapan pribadi atau memeriksa perpindahan uang pembelian barang. Kesepakatan palsu antar-akun masih mungkin.

## Menangani spam dan laporan

- Pengajuan pertama dibatasi satu sampai disetujui. Iklan memerlukan 2–6 foto berbeda. Judul berulang, teks mencurigakan, perubahan besar pada iklan, atau harga sangat rendah dapat memicu peninjauan. Admin dapat meminta revisi iklan aktif disertai alasan.
- Dalam 24 jam berlaku batas tiga pengajuan per akun atau nomor, 15 kontak baru per pembeli, dan lima laporan pengguna. Laporan yang sama tidak dapat ditumpuk selagi masih terbuka. Laporan tidak otomatis menghukum pihak terlapor.
- Buka **Laporkan masalah** pada barang atau riwayat pembelian. Penjual dapat memakai **Kontak masuk → Laporkan kontak**. Pelapor melihat keputusan di [Laporan saya](http://127.0.0.1:3000/#aktivitas/laporan). Admin dapat mencari kasus menurut kode LP, kode UL terkait, nama atau barang. Bukti WhatsApp perlu diperiksa terpisah. Blokir di website hanya berlaku di website.

## Verifikasi WhatsApp

1. Owner membuka [Pengaturan](http://127.0.0.1:3000/#admin/pengaturan) dan menyimpan nomor WhatsApp layanan yang bisa menerima pesan anggota. Nomor ini akan terlihat oleh pemohon verifikasi. Hindari nomor pribadi.
2. Di [Profil saya](http://127.0.0.1:3000/#profil), anggota menyimpan nama, kecamatan, dan nomor. Masukkan 08… sepanjang 10–13 digit atau +628… tanpa 0 setelah +62. Tekan **Buat kode verifikasi**. Kirim pesan dari nomor yang didaftarkan. Kode berlaku 20 menit, sekali pakai, maksimal tiga permintaan sehari. Jangan pernah meneruskan kode milik orang lain.
3. Di WhatsApp, admin membuka info kontak pengirim dan mencocokkan permintaan. Abaikan pesan terusan. Di [Pengguna](http://127.0.0.1:3000/#admin/pengguna), masukkan nomor langsung dari info kontak dan kode 16 karakter dari pesan. Jangan menerima nomor dari teks pesan atau tangkapan layar. Owner hanya bisa memverifikasi sendiri nomor layanan yang sama. Untuk nomor lain minta admin berbeda melakukan pemeriksaan.
4. Tekan **Cek status** di profil. Setiap nomor hanya dapat terverifikasi di satu akun pada saat yang sama. Perubahan nomor membatalkan verifikasi dan kode kontak, menghentikan promosi, dan mengembalikan iklan aktif ke antrean admin. Gunakan nomor aktif dan selesaikan promosi sebelum mengganti nomor.

Nama, foto profil, dan kecamatan penjual tampil ke publik. Nomor pemilik iklan dibagikan ketika anggota terverifikasi meminta chat. Hindari memasukkan nomor, dokumen pribadi, atau bukti transfer ke foto dan teks publik. URL gambar dapat dibuka oleh siapa pun yang memilikinya.

Enam kesalahan kode transaksi dalam sepuluh menit memicu jeda. Chat dibatasi tiga pembukaan per iklan dan enam total dalam sepuluh menit, dengan maksimal 30 pembukaan per 24 jam. Laporan dibatasi tiga per sepuluh menit. Batas ini tidak berlaku pada pesan yang dikirim langsung lewat WhatsApp.

## Pembayaran banner

1. Owner menyimpan nama bank, nomor rekening dan nama penerima di Pengaturan. Kosongkan ketiganya untuk menutup pengajuan baru. Pengaturan baru tidak mengubah tagihan yang sudah terbit.
2. Penjual mengajukan promosi di **Iklan saya**. Admin memeriksa materi dan menerbitkan tagihan ketika slot tersedia. Satu slot ditahan selama satu jam. Penjual hanya boleh mengikuti instruksi di tagihan aktif.
3. Setelah transfer, penjual menekan **Saya sudah transfer**. Jika terlewat, hubungi admin untuk rekonsiliasi sebelum membayar lagi. Slot tetap ditahan selama laporan transfer menunggu pemeriksaan.
4. Admin memeriksa dana masuk langsung pada mutasi rekening, mencocokkan kode promosi, pengirim, dan total. Masukkan nominal serta referensi transaksi dari bank. Sistem menolak nominal yang berbeda atau referensi yang telah digunakan. Hanya terbitkan banner setelah dana dan materi sesuai. Penyelesaian transfer yang terlambat dan pengembalian dana ditangani manual.

Jika tagihan berubah, muat ulang dan cocokkan kembali detailnya. Bila sudah mengirim uang, jangan mentransfer lagi. Hubungi admin dengan kode promosi.

**Laporan transfer saat promosi terhenti**

- Bila promosi terhenti setelah penjual melaporkan transfer dan sebelum pembayaran dikonfirmasi, admin menerima pemberitahuan. Cari **Transfer perlu diperiksa** di **Admin → Promosi**. Pengelola lain harus menangani promosi miliknya sendiri.
- Cocokkan nominal, waktu, dan tujuan dengan mutasi bank. Selesaikan tindak lanjut secara langsung. Tulis hasil yang boleh dibaca penjual tanpa nomor rekening, data pribadi, atau bukti transfer di kolom catatan. Simpan setelah pemeriksaan selesai.
- Penjual melihat catatan di **Iklan saya**. Menutup pemeriksaan tidak membuat banner tayang, mencatat pendapatan atau mengembalikan dana otomatis. Jika promosi sudah dibayar dan pernah tayang, periksa riwayat pembayaran secara terpisah.

## Pemeriksaan akses Supabase

Aturan aplikasi memeriksa [sesi Supabase](https://supabase.com/docs/guides/auth/sessions) saat membaca atau mengubah data anggota. Jika sesi lama ditolak, keluar lalu masuk lagi melalui Google. Pengaturan penyedia berlaku untuk seluruh proyek, termasuk aplikasi lama.

Pemeriksaan Supabase setelah migrasi masih menunjukkan tiga kategori peringatan yang sudah ada sebelumnya. Periksa dampak ke aplikasi lain sebelum mengubah izin bersama.

- [Izin fungsi untuk tamu](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) mencakup pencatatan kunjungan aplikasi lama.
- [Izin fungsi bagi pengguna yang sudah masuk](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) mencakup fungsi lama untuk akun dan pencatatan kunjungan.
- [Pemeriksaan kata sandi bocor](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) belum aktif pada proyek. Tinjau metode login email di Supabase jika aplikasi lain masih menggunakannya.

## Sebelum peluncuran

Google masih memerlukan OAuth Client Google Cloud, konfigurasi provider di Supabase, dan alamat callback yang sesuai. Gunakan [panduan aktivasi lokal](http://127.0.0.1:3000/aktivasi-google). Masukkan rahasia hanya pada pengaturan provider Supabase.

Pastikan http://127.0.0.1:3000/auth/callback ada di daftar Redirect URLs Supabase dan tambahkan alamat produksi sebelum rilis. Uji akses Google Owner sebelum menonaktifkan metode masuk lain di Supabase.

Tautan yang dimulai dengan 127.0.0.1 hanya bekerja di komputer tempat server dijalankan. Agar tautan produk atau undangan WhatsApp bisa dibuka di ponsel lain, gunakan alamat website yang dapat diakses kedua perangkat.
