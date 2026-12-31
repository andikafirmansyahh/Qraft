# Qraft

Create. Scan. Restore.

Implementasi React dan TypeScript untuk PRD Qraft v1. Kode aplikasi ada di folder app. PRD, Branding, Studio, UX dan toolkit di folder induk tetap terpisah. Aset produksi bersumber dari Branding dan tata letak dari Studio/app.css.

## Menjalankan di Windows

Gunakan Node.js modern dengan npm. Lingkungan pengujian memakai Node 26 dan Google Chrome. Buka PowerShell di folder aplikasi.

~~~powershell
Set-Location D:\Project\Qraft\app
npm.cmd ci
npm.cmd run dev
~~~

Gunakan alamat yang dicetak Vite. Akses kamera membutuhkan localhost atau HTTPS. Untuk pratinjau produksi, jalankan perintah berikut dan buka http://127.0.0.1:5185/create jika port tersebut tersedia.

~~~powershell
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 5185 --strictPort
~~~

Root untuk hosting statis adalah app dan keluarannya dist. Aplikasi memakai rute /create, /scan, /recover, /templates, /library /settings dan /privacy. Sediakan fallback ke index.html seperti di vercel.json.

## Struktur

- src/model.ts memuat kontrak enam payload, pembatas data, validasi gambar, preferensi dan riwayat Zustand.
- src/Create.tsx memuat formulir, editor, pratinjau, perbandingan foto, pemeriksaan dan unduhan.
- src/qr.ts menggunakan matriks byte qrcode dan perender SVG lokal untuk mempertahankan ruang kosong, penanda fungsi, resolusi bulat, logo dan bingkai. PNG berasal dari SVG yang sama.
- src/Scan.tsx mengelola kamera, sumber sementara, area dan tindakan hasil.
- src/reader.worker.ts memuat ZXing WASM dari aplikasi sendiri serta jsQR untuk pembacaan alternatif. src/photo.ts memproyeksikan empat sudut dan menyesuaikan piksel. Pemrosesan menggunakan Canvas dan Web Worker tanpa OpenCV.js.
- src/main.tsx menangani navigasi, tema, delapan template dan transaksi IndexedDB. Tidak ada API aplikasi, akun atau analitik.

## Pengujian

Jalankan unit test dengan npm.cmd test. Setelah pratinjau produksi aktif di port 5185, jalankan secara berurutan. Gunakan variabel BASE_URL untuk alamat lokal lain.

~~~powershell
node smoke.mjs
node checks.mjs
node verify.mjs
node regression.mjs
node performance.mjs
~~~

smoke.mjs membuat berkas contoh di test-results, menyimpan QR di profil pengujian sementara, memuat ulang lalu memindai PNG. checks.mjs memeriksa enam formulir, logo, gradien, bingkai, lebar halaman 320 hingga 1440 px dalam dua bahasa dan foto sintetis berisi tiga QR dengan blur. verify.mjs memerlukan hasil smoke.mjs untuk pembacaan independen PNG dan SVG dengan jsQR. Skrip ini juga memeriksa tema, bahasa dan simulasi penolakan kamera.

## Batas versi pengembangan

- Hanya isi teks UTF-8 yang dapat direproduksi persis yang didukung untuk pembuatan ulang. Status verifikasi membandingkan data, bukan keamanan tautan atau identitas penerbit. Pengenalan data sensitif menggunakan pola dan dapat melewatkan format tertentu.
- Foto diproses di memori. Pilih Mulai ulang untuk membersihkan sesi foto. Menyimpan QR ke Koleksi menyimpan data QR dan desain secara lokal tanpa enkripsi aplikasi. Hindari menyimpan rahasia di perangkat bersama.
- Pemulihan bergantung pada informasi yang masih bisa dibaca. Foto rusak tidak selalu dapat dipulihkan. Batas otomatis 15 detik. Pilih Atur manual untuk menyesuaikan koordinat, kontras dan ketajaman. Periksa hasil sebelum membuka tautan.
- Beberapa interaksi prototipe disederhanakan. Laporan tampil dalam dialog, pengaturan empat sudut bisa diseret atau memakai slider, dan hasil pembuatan ulang diteruskan ke Buat untuk pemeriksaan, perbandingan dan ekspor.
- Pengujian kamera fisik, cetak, dataset foto penuh, performa p95, kuota penyimpanan, aksesibilitas dengan pembaca layar dan uji pengguna masih diperlukan sebelum rilis publik. Tidak ada klaim tingkat keberhasilan pemulihan.


## Tinjauan lokal

Gunakan http://127.0.0.1:5185/create untuk skrip regresi dan Lighthouse. regression.mjs memeriksa alur unggah 4096 px, WiFi, WhatsApp, kontak, pergantian tab, delapan template, kamera simulasi dan axe pada tujuh halaman. performance.mjs menjalankan Chrome headless dengan port debugging lokal 9517 untuk Lighthouse. Laporan tersimpan di test-results. Metadata sosial, robots.txt dan sitemap menggunakan domain usulan qraft.andikafirmansyah.web.id. Verifikasi domain sebelum publikasi.

Komponen desain ada di src/Design.tsx. Hook src/useCheck.ts memverifikasi tiga resolusi dan dipakai ulang untuk unduh dari Koleksi. Dialog pergantian draf, notifikasi, batas error dan halaman privasi ada di src/feedback.tsx.
