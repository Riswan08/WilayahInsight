# Wilayah Insight — Dashboard Operasional Kelistrikan

Webapp statis (HTML + CSS + JavaScript, Chart.js via CDN) yang menyatukan lima modul:

| Modul | Rute | Isi |
|---|---|---|
| Dashboard | `#/dashboard` | Ringkasan semua modul, tren anggaran vs gangguan, status material, padam aktif, progres Lisdes |
| Anggaran | `#/anggaran` | Pilihan Ringkasan / **Anggaran Investasi** (LKAI UP3 Masohi 2026: 23 PRK + 138 rincian kontrak dari `js/anggaran-ai.js`; rincian bisa diedit/dihapus, perubahan disimpan di browser `wilayah-ai-edit-v1`) / Anggaran Operasi (simulasi) |
| Lisdes | `#/lisdes` | Rasio desa berlistrik, target vs realisasi per kabupaten, status desa, daftar desa program |
| Pantau Padam | `#/padam` | Padam aktif real-time, gangguan per jam, penyebab, daftar gangguan + form lapor & ubah status |
| Kinerja | `#/kinerja` | NKO UP3 Masohi & 5 ULP (2026): tren NKO, peringkat unit, gauge pencapaian 32 sub-indikator, grafik realisasi vs target (termasuk Anggaran Investasi), bobot & nilai KPI utama |
| Material MDU | `#/material` | Stok vs minimum per gudang, pergerakan 12 bulan, status stok, transaksi masuk/keluar |

## Halaman publik: landing & login

| Halaman | File | Isi |
|---|---|---|
| Landing (halaman utama) | `index.html` | Navbar pil gelap, hero dengan judul beranimasi per kata, mockup dashboard (sparkline menggambar sendiri, batang tumbuh, angka berjalan) dan kartu melayang yang mengikuti kursor, bagian fitur, cakupan, data live, ajakan, footer |
| Masuk / Daftar | `login.html` (`?mode=daftar` untuk daftar) | Tata letak dua kolom: ilustrasi laptop + elemen melayang, formulir dua langkah (e-mail → kata sandi) dengan validasi, tombol Google/Microsoft (placeholder), mode daftar dengan persetujuan |

Tautan ke dashboard melewati gerbang sesi: belum masuk → `login.html?next=app.html`, sudah masuk → langsung ke `app.html`, dan navbar landing menampilkan chip profil + tombol Keluar. `app.html` sendiri mengalihkan ke login bila tidak ada sesi.

## Akun, Superadmin & manajemen role

Akun disimpan **lokal di browser** (`localStorage` kunci `wilayah-users-v1`, modul `js/auth.js`), kata sandi
sebagai hash SHA-256 + salt (Web Crypto). Ini pengaman ringan untuk mode demo/statis; untuk produksi
gunakan server autentikasi.

- **Pertama kali** membuka `login.html` tanpa akun → wizard **Siapkan Superadmin** (nama, e-mail, sandi ≥ 8).
  Akun pertama otomatis ber-role Superadmin dan langsung masuk.
- **Masuk**: e-mail harus terdaftar dan aktif, sandi diverifikasi; **Daftar** mandiri membuat akun ber-role Viewer.
- Menu **Pengguna & Role** (`app.html#/pengguna`, hanya untuk izin `users.manage`): tambah/edit pengguna
  (nama, e-mail, role, aktif/nonaktif), atur ulang sandi, hapus; tab Role untuk membuat/mengedit role
  dengan hak akses per centang. Role Superadmin terkunci; minimal satu Superadmin aktif selalu dipertahankan.
- Hak akses: `dashboard.view`, `data.edit`, `padam.report`, `export`, `live.config`, `users.manage`, `roles.manage`.
  Role bawaan: Superadmin (semua), Admin, Operator, Viewer. Tombol yang tidak diizinkan disembunyikan
  (Lapor Gangguan, Unduh Laporan, edit/hapus rincian, ubah status gangguan, transaksi material).
- Sesi (`wilayah-session-v1`) menyimpan id, nama, e-mail, role; sesi tanpa role dianggap belum masuk.

## Deploy (GitHub Pages)

Situs publik: **https://riswan08.github.io/WilayahInsight/** (landing) · dashboard: `/app.html` · login: `/login.html` (repo `Riswan08/WilayahInsight`, branch `main`, root).
Setiap `git push` ke `main` otomatis membangun ulang halaman dalam 1–2 menit. File `.nojekyll`
memastikan semua aset disajikan apa adanya. Di Pages, Pantau Padam memanggil API sumber secara
langsung (CORS diizinkan); proxy `server.py` hanya diperlukan saat berjalan lokal.

## Menjalankan

```powershell
python server.py
```

lalu buka `http://localhost:5173` (landing) atau `http://localhost:5173/app.html` (dashboard). `server.py` menyajikan file statis sekaligus meneruskan
`/pp-api/*` ke API Pantau Padam UP3 Masohi (dipakai otomatis bila akses langsung lintas-origin ditolak).
Server statis lain (mis. `python -m http.server`) juga bisa, selama browser mengizinkan fetch langsung ke sumber.

## Mode Live Pantau Padam (UP3 Masohi)

Submenu **Pantau Padam** punya saklar **Demo | Live · UP3 Masohi**. Pada mode Live:

- Masuk dengan akun sistem Pantau Padam (`https://116-212-73-111.sslip.io`). Kredensial dikirim langsung ke server sumber; token sesi disimpan di `localStorage` browser.
- Data gangguan periode dipilih plus `GET /api/gangguan/rentang` 7 hari terakhir (untuk sparkline/penyebab mode satu hari) dipetakan ke tampilan Wilayah Insight: KPI, grafik per jam, penyebab, dan tabel.
- Pembaruan otomatis tiap 20 detik di halaman Pantau Padam (60 detik di halaman lain), plus tombol **Sinkron**. Dashboard dan badge sidebar ikut membaca data live.
- Rentang tanggal **Dari–Sampai** di kepala halaman (plus preset Hari ini / 7 hari / 30 hari / Bulan ini / Tahun ini, maksimal 1 tahun). Satu hari memakai `GET /api/gangguan?tanggal=…`, rentang memakai `GET /api/gangguan/rentang?dari=&sampai=`; seluruh halaman (KPI, grafik per hari, penyebab, tabel, CSV) mengikuti rentang itu dan rentang terakhir diingat per browser.
- Mode Live bersifat baca-saja: pelaporan/penutupan gangguan tetap dilakukan di aplikasi sumber (tombol **Buka Aplikasi Sumber**).
- Pemetaan field ada di `js/live.js` (`mapLiveRecord`).

## Mode Live Lisdes (UPPK Maluku)

Submenu **Lisdes** punya saklar **Demo | Live · UPPK Maluku**. Sumbernya adalah aplikasi
*Dashboard Monitoring Progres & MDU Lisdes 2026* (`https://gen-lang-client-0062614285.web.app`),
yang mempublikasikan data ke Cloud Firestore (dokumen `sharedData/current` untuk progres 56 lokasi
dan `sharedMaterialData/current` untuk MDU) dengan akses baca publik.

- Sekali saja: isi **Firebase Project ID** (sudah terisi dari alamat aplikasi) dan **Web API Key**
  proyek Firebase aplikasi sumber (Firebase Console → Project settings → Web API Key, atau minta ke admin).
  Keduanya disimpan hanya di `localStorage` browser; tidak ada kunci di kode sumber.
- Jalur utama memakai Firebase Web SDK (`onSnapshot`), jadi perubahan yang dipublikasikan admin langsung
  terdorong ke Wilayah Insight tanpa refresh. Bila SDK gagal dimuat, adapter beralih ke REST Firestore
  dengan polling 30 detik. Snapshot terakhir di-cache agar halaman tampil instan.
- Yang ditampilkan: progres rata-rata vs rencana, status lokasi, progres per UP3, realisasi fisik akumulasi
  (tiang TM/TR, konduktor JTM/JTR, gardu), ringkasan MDU (material diambil vendor, status KR, per jenis
  material), tabel 56 lokasi dengan filter, dan ekspor CSV. Dashboard ikut membaca ringkasannya.
- Baca-saja: pemutakhiran data tetap dilakukan admin di aplikasi sumber. Pemetaan ada di `js/lisdes-live.js`.

## Struktur

- `app.html` — kerangka aplikasi dashboard (sidebar, topbar, konten); `index.html` = landing, `login.html` = masuk/daftar
- `css/style.css` — token desain & komponen (tema krem hangat, aksen oranye)
- `js/data.js` — data contoh (simulasi); ganti dengan API/DB saat integrasi
- `js/app.js` — router, state (localStorage), komponen, helper chart, form
- `js/pages.js` — render tiap halaman modul

Data gangguan dan transaksi material yang ditambahkan tersimpan di `localStorage` browser; gunakan **Pengaturan → Reset Data Demo** untuk kembali ke data awal.

## Data Kinerja (NKO UP3 & ULP Masohi 2026)

Modul Kinerja memakai **data lengkap yang tersimpan di aplikasi** (tanpa sinkron ke situs sumber):

- `js/kinerja-data.js` (`KIN_SNAPSHOT`) berisi salinan penuh data awal dari
  https://riswan08.github.io/KInerjaUP3Masohi-026/ (6 unit, 46/42 indikator, bulan Januari–September 2026).
  Pembuatan ulang snapshot dari sumber masih bisa lewat `python tools/sync_kinerja.py` bila diperlukan.
- `js/kinerja.js` membaca snapshot, lalu menimpanya dengan editan lokal di `localStorage`
  (`wilayah-kinerja-data-v1`) bila ada.
- **Edit Data** (halaman Kinerja, izin `data.edit`): pilih unit & bulan, isi target/realisasi tiap indikator.
  Pencapaian dihitung otomatis menurut arah indikator (lebih besar/lebih kecil lebih baik, ditebak dari
  riwayat), dibatasi 0–110, dan boleh ditimpa; nilai = bobot × pencapaian/100; nilai kelompok = jumlah
  anak (maks. 110% bobot); NKO = jumlah nilai indikator utama. Hanya bulan yang diedit yang dihitung ulang,
  bulan historis tetap identik dengan sumber. Indikator berbobot kualitatif (mis. "Max-3") diisi nilainya manual.
- **Kelola Data**: tambah bulan berikutnya, hapus bulan terakhir, **unduh `kinerja-data.js`** berisi seluruh
  data, impor berkas, dan pulihkan data awal. Agar pembaruan bulanan tampil di semua perangkat, ganti
  `js/kinerja-data.js` di repo dengan berkas unduhan lalu push.
