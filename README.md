# MATA — Manajemen Aktivitas Terintegrasi & Aktual (UP3 Masohi)

> Sebelumnya bernama **Wilayah Insight**. Nama repo, URL situs, kunci `localStorage`, dan e-mail akun bawaan tidak berubah.

![Logo MATA](img/brand/mata-logo-520.png)

Webapp statis (HTML + CSS + JavaScript, Chart.js via CDN) yang menyatukan lima modul:

| Modul | Rute | Isi |
|---|---|---|
| Dashboard | `#/dashboard` | Ringkasan semua modul: Anggaran Investasi per fungsi, material MDU Lisdes, padam berlangsung (live), progres Lisdes (live), insight Kinerja |
| Anggaran | `#/anggaran` | **Ringkasan** (KPI AI, per fungsi, komposisi AI vs AO, tabel PRK; semua dari LKAI riil, tanpa simulasi), **Anggaran Investasi** (LKAI UP3 Masohi 2026: 23 PRK + 138 rincian kontrak dari `js/anggaran-ai.js`; rincian bisa diedit/dihapus, perubahan tersimpan lokal), **Anggaran Operasi** (kosong sampai laporan AO diunggah) |
| Sistem | `#/sistem?view=neraca` | **Neraca Daya Sistem**: beban puncak malam 26 sistem pembangkit per ULP (DP, DM, BP, CAD = DM − BP, status Normal/Siaga/Defisit), grafik per ULP, daftar perlu perhatian, catatan padam, rincian per sistem dengan padanan HOP BBM |
| Sistem · HOP BBM | `#/sistem?view=hop` | **HOP BBM** per pembangkit: kapasitas, rata-rata pemakaian, stock, isi tangki, HOP (hari) dengan ambang Defisit/Kritis/Siaga/Aman, grafik HOP, daftar perlu perhatian |
| Lisdes | `#/lisdes?view=rdb` | **Rasio Desa Berlistrik** dari aplikasi *Lisdes Monitor UP3 Masohi* (lisdes-monitor.netlify.app): RDB per periode, per kabupaten, desa target PLN, roadmap dusun belum berlistrik, perizinan Lisdes Grid 2026, perubahan status |
| Lisdes · Progres UPPK | `#/lisdes?view=progres` | Progres Lisdes 2026 live dari UPPK Maluku: status lokasi, progres per UP3, realisasi fisik, MDU, daftar lokasi (tanpa data demo) |
| Pantau Padam | `#/padam` | Selalu live dari Pantau Padam UP3 Masohi (masuk dengan akun sistem itu); tanpa data demo |
| Kinerja | `#/kinerja` | NKO UP3 Masohi & 5 ULP (2026): tren NKO, peringkat unit, gauge pencapaian 32 sub-indikator, grafik realisasi vs target (termasuk Anggaran Investasi), bobot & nilai KPI utama |
| Material MDU | `#/material` | Material MDU program Lisdes 2026 live (UPPK Maluku): diambil vendor, status KR, gudang, rincian per lokasi; tanpa data demo |

## Halaman publik: landing & login

| Halaman | File | Isi |
|---|---|---|
| Landing (halaman utama) | `index.html` | Navbar pil gelap (menu **Profil** sebelum Fitur), hero dengan judul beranimasi per kata, mockup dashboard, seksi ringkas **Profil Pengusahaan** (kartu Manager + 4 fakta → `profil.html`), bagian fitur, cakupan, data live, ajakan, footer |
| Profil Pengusahaan | `profil.html` | Halaman publik tanpa login (gaya landing). Bab: 01 Struktur organisasi & SDM (Manager, 5 Asman + 2 TL, 5 MULP, rekap pegawai), 02 Profil pengusahaan & kelistrikan (niaga, jaringan, **pembangkitan LIVE** dari Google Sheets lewat `js/sistem-data.js`, neraca pelanggan 31 unit, aset per ULP, kondisi 26 sistem), 03 Wilayah kerja (kartu, peta Leaflet lapisan unit/sistem, desa per kabupaten, desa belum berlistrik/LTSHE), 04 Anggaran investasi 2026 (dari `js/anggaran-ai.js`, aturan terbayar sama dengan modul Anggaran), 05 Kinerja 2026 (dari `js/kinerja-data.js`: NKO per unit, peringkat, 13 KPI utama), 06 kartu modul MATA (tautan bergerbang login). Data statis dokumen profil di `js/profil-data.js` (sumber: situs Data Pengusahaan UP3 Masohi), logika di `js/profil.js`, gaya di `css/profil.css`, foto pejabat di `img/profil/` |
| Masuk / Daftar | `login.html` (`?mode=daftar` untuk daftar) | Tata letak dua kolom: ilustrasi laptop + elemen melayang, formulir dua langkah (e-mail → kata sandi) dengan validasi, tombol Google/Microsoft (placeholder), mode daftar dengan persetujuan |

Tautan ke dashboard melewati gerbang sesi: belum masuk → `login.html?next=app.html`, sudah masuk → langsung ke `app.html`, dan navbar landing menampilkan chip profil + tombol Keluar. `app.html` sendiri mengalihkan ke login bila tidak ada sesi.

## Akun, Superadmin & manajemen role

Akun disimpan **lokal di browser** (`localStorage` kunci `wilayah-users-v1`, modul `js/auth.js`), kata sandi
sebagai hash SHA-256 + salt (Web Crypto). Ini pengaman ringan untuk mode demo/statis; untuk produksi
gunakan server autentikasi.

- **Akun bawaan** (ditanam otomatis oleh `js/auth.js` saat pertama dibuka, hash sandi tersimpan di kode):

  | Role       | E-mail                        | Kata sandi        |
  |------------|-------------------------------|-------------------|
  | Superadmin | superadmin@wilayahinsight.id  | `Superadmin#2026` |
  | Admin      | admin@wilayahinsight.id       | `Admin#2026`      |
  | Manajemen  | manajemen@wilayahinsight.id   | `Manajemen#2026`  |
  | Tamu       | tamu@wilayahinsight.id        | `Tamu#2026`       |

  Situs ini publik, jadi **ganti sandi** lewat menu Pengguna & Role setelah masuk pertama kali (sandi baru
  tersimpan di browser tersebut). Akun bawaan yang dihapus admin tidak ditanam ulang (dicatat di `store.seeded`).
- Wizard **Siapkan Superadmin** hanya muncul bila tidak ada Superadmin sama sekali (mis. setelah Reset Data Demo
  pada versi lama); dengan akun bawaan wizard ini normalnya tidak tampil.
- **Masuk**: e-mail harus terdaftar dan aktif, sandi diverifikasi; **Daftar** mandiri membuat akun ber-role Viewer.
- Menu **Log Aktivitas** (`app.html#/log`, izin `log.view`, bawaan hanya Superadmin): siapa yang masuk/gagal masuk/keluar, halaman yang dibuka, unduh, unggah, laporan WA (buka/bagikan), kelola akun, ganti sandi, simpan master, beserta perangkat ringkas dan IP; bagian *Sedang aktif* memakai denyut 5 menit dari tab yang terbuka. Browser mengirim peristiwa berkelompok ke `/api/log` (`netlify/functions/audit.mjs`, Netlify Blobs store `audit`, simpan 90 hari); membaca log butuh kunci master (header `X-Master-Key`) yang tersimpan di browser superadmin lewat menu Data Master. Kata sandi tidak pernah dicatat maupun bisa ditampilkan: akun hanya menyimpan hash SHA-256 bergaram.
- Menu **Pengguna & Role** (`app.html#/pengguna`, hanya untuk izin `users.manage`): tambah/edit pengguna
  (nama, e-mail, role, aktif/nonaktif), atur ulang sandi, hapus; tab Role untuk membuat/mengedit role
  dengan hak akses per centang. Role Superadmin terkunci; minimal satu Superadmin aktif selalu dipertahankan.
- Hak akses: `dashboard.view`, `data.edit`, `padam.report`, `export`, `live.config`, `users.manage`, `roles.manage`.
  Role bawaan: Superadmin (semua), Admin, Operator, Manajemen (lihat + unduh), Viewer, Tamu (hanya lihat). Tombol yang tidak diizinkan disembunyikan
  (Lapor Gangguan, Unduh Laporan, edit/hapus rincian, ubah status gangguan, transaksi material).
- Sesi (`wilayah-session-v1`) menyimpan id, nama, e-mail, role; sesi tanpa role dianggap belum masuk.

## Deploy (Netlify)

Situs publik utama: **https://mata-up3masohi.netlify.app/** (proyek `mata-up3masohi`, tim riswan-anwar,
panel: https://app.netlify.com/projects/mata-up3masohi). Alamat lama `wilayah-insight.netlify.app` sudah tidak aktif
(Netlify tidak mengalihkan subdomain lama), jadi pengguna perlu diberi tahu alamat baru. Konfigurasi di `netlify.toml` (publish `.`, tanpa build).
Deploy saat ini berupa unggahan manual lewat konektor/CLI Netlify; untuk otomatis tiap push, hubungkan
repo GitHub `Riswan08/WilayahInsight` di panel Netlify (Project configuration → Continuous deployment).
Folder `.netlify/` diabaikan git.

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
- Data gangguan periode dipilih plus `GET /api/gangguan/rentang` 7 hari terakhir (untuk sparkline/penyebab mode satu hari) dipetakan ke tampilan MATA: KPI, grafik per jam, penyebab, dan tabel.
- Pembaruan otomatis tiap 20 detik di halaman Pantau Padam (60 detik di halaman lain), plus tombol **Sinkron**. Dashboard dan badge sidebar ikut membaca data live.
- Rentang tanggal **Dari–Sampai** di kepala halaman (plus preset Hari ini / 7 hari / 30 hari / Bulan ini / Tahun ini, maksimal 1 tahun). Satu hari memakai `GET /api/gangguan?tanggal=…`, rentang memakai `GET /api/gangguan/rentang?dari=&sampai=`; seluruh halaman (KPI, grafik per hari, penyebab, tabel, CSV) mengikuti rentang itu dan rentang terakhir diingat per browser.
- Mode Live bersifat baca-saja: pelaporan/penutupan gangguan tetap dilakukan di aplikasi sumber (tombol **Buka Aplikasi Sumber**).
- Pemetaan field ada di `js/live.js` (`mapLiveRecord`).

### Selalu terhubung tanpa login per perangkat (proxy server)

Kredensial sumber bisa dipegang server sehingga semua perangkat langsung terhubung:

- **Netlify** (situs live): `netlify/functions/pp.js` dipetakan ke `/pp-api/*` (lihat `netlify.toml`). Atur variabel
  lingkungan di Netlify → *Site configuration → Environment variables*: `PP_USER` dan `PP_PASS` (akun Pantau Padam
  UP3 Masohi), opsional `PP_BASE` (default `https://116-212-73-111.sslip.io/api`). Setelah itu deploy ulang.
  Fungsi hanya meneruskan GET `gangguan`, `gangguan/rentang`, `master`; token sumber di-cache di memori fungsi dan
  diperbarui otomatis bila 401; permintaan dari situs lain ditolak (cek Referer).
- **Lokal**: `PP_USER=... PP_PASS=... python server.py` memberi perilaku yang sama lewat `server.py`.
- Aplikasi memeriksa `/pp-api/status` saat dibuka. Bila `configured: true`, Pantau Padam langsung sinkron
  ("terhubung otomatis via server"); bila tidak, kartu login manual seperti biasa (token per browser).
- Kredensial **tidak pernah** ada di kode sumber atau di browser pengunjung.

## Impor & Ekspor Data (template)

Halaman yang datanya bisa diunggah memakai modal **Impor Data** yang sama (`js/impor.js`): area seret-lepas
berkas CSV/XLS/XLSX (maks. 10 MB), tombol **Unduh Template**, pratinjau hasil baca, lalu **Impor Data**.

- **Anggaran Investasi** (tampilan "Anggaran Investasi", peran dengan izin `data.edit`):
  - *Ekspor Data* → XLSX dua sheet: `Ringkasan PRK` (semua kolom LKAI) + `Rincian Pekerjaan`.
  - *Impor Data* → template XLSX berisi seluruh rincian pekerjaan yang sedang tampil
    (`Rincian Pekerjaan`: Status, No PRK, Fungsi, Uraian Pekerjaan, Nomor Kontrak, Nilai Kontrak, Tgl Kontrak,
    Tgl Selesai Kontrak, Pelaksana Pekerjaan, Terbayar, Sisa AI/Lanjutan, Progres Fisik, Rencana Selesai,
    Rencana Bayar, Luncuran/Murni) + `Ringkasan PRK` (No, Status, No PRK, Fungsi, Uraian PRK, Nilai AI, Terbayar,
    Lanjutan 2027) + `Petunjuk`. Edit lalu impor kembali: rincian pekerjaan diganti seluruhnya dan ringkasan per
    PRK dihitung ulang (Terkontrak = Σ nilai kontrak, Nilai AKI = Σ AKI kontrak, Terbayar = Σ AKI kontrak berprogres **Terbayar**
    dan baris pajak, Sisa AKI = Nilai AKI − Terbayar). Mengubah progres pekerjaan menjadi Terbayar (AKI kosong → otomatis = nilai kontrak)
    langsung menambah kolom Terbayar PRK; kolom Terbayar pada lembar Ringkasan PRK hanya dipakai bila PRK tidak punya kontrak.
    **Lanjutan 2027** = Nilai AI − Terbayar (sisa AI yang belum terbayar dan menjadi luncuran 2027), dihitung otomatis; kolom
    Lanjutan 2027 pada lembar impor diabaikan.
    Angka boleh berpemisah ribuan (`124.320.393,00`), progres boleh teks bebas (`Progres Fisik 26%-50%`,
    `Pekerjaan Selesai`, `Terbayar`). Data impor tersimpan di browser (`wilayah-ai-import-v1`); tombol
    *Pulihkan data asli* / *Reset Perubahan Lokal* mengembalikan LKAI bawaan. Contoh template terisi:
    `template/Template-Anggaran-Investasi-2026.xlsx`.
- **Kinerja**: *Ekspor Data* dan *Impor Data* memakai format "Laporan Pencapaian Kinerja" (satu sheet per unit,
  blok TARGET / REALISASI / PENCAPAIAN / NILAI 110); template berisi data yang tersimpan saat ini.

### Ringkasan per PRK: Sumber Anggaran / No SKKI & unggah SKKI (PDF)

- Kolom tambahan di Ringkasan per PRK (website, unduhan CSV, ekspor/template XLSX): **Sumber Anggaran / No SKKI**, **Proyeksi / Rencana Kontrak**, **Sisa AI (Proyeksi / Rencana Kontrak)** = Nilai AI − Terkontrak − Proyeksi.
- Nomor SKKI dan Proyeksi bisa diisi lewat sheet *Ringkasan PRK* pada template impor (kolom `Sumber Anggaran / No SKKI`, `Proyeksi / Rencana Kontrak`).
- Tombol **Unggah SKKI (PDF)** (peran dengan izin ubah data) membaca berkas SKKI/SKKAI: nomor surat, "Nilai SKKI Terbit", nomor PRK, fungsi, dan tanggal. PDF teks dibaca dengan pdf.js; PDF hasil pindaian dikenali dengan OCR (tesseract.js) — keduanya dimuat dari CDN saat pertama dipakai dan butuh koneksi internet. Hasil baca ditampilkan sebagai formulir yang bisa dikoreksi sebelum diterapkan; setelah diterapkan No SKKI dan Nilai AI PRK itu diganti dan ringkasan dihitung ulang. Data tersimpan di browser (`wilayah-ai-skki-v1`), berkas PDF-nya di IndexedDB (`wilayah-insight-files`); keduanya dibersihkan lewat **Pulihkan data asli**.
- Kolom **Sumber Anggaran / No SKKI** berada di paling kanan tabel. Klik nomor SKKI (atau "Unggah SKKI" pada PRK yang belum punya) untuk membuka jendela SKKI: ringkasan nilai, pratinjau PDF yang pernah diunggah, tombol buka di tab baru, dan tombol unggah baru/perbarui dengan PRK sudah terpilih.

## Modul Sistem (Neraca Daya & HOP BBM)

Sumber: laporan Looker Studio [Monitoring Beban Puncak Sistem UP3 Masohi](https://lookerstudio.google.com/reporting/cdaeba7d-f5bd-4e72-b5fd-789d82b78cee)
(halaman *Dashboard UP3 Masohi* dan *Laporan Monitoring BBM UP3 Masohi*). Looker Studio tidak menyediakan API data, maka MATA
membaca langsung **Google Sheets sumber laporan** (`js/sistem-data.js`, `SIS_GS`), yang dibagikan "siapa pun dengan tautan":

- **Tarik langsung (LIVE)**: ekspor CSV per gid `docs.google.com/spreadsheets/d/<id>/export?format=csv&gid=<gid>` (CORS diizinkan,
  tanpa kunci API; gid tiap tab tercatat di `SIS_GS.*.gid`). Endpoint gviz per nama tab hanya cadangan bila gid tidak dikenal/gagal,
  karena gviz ikut menyembunyikan baris yang sedang difilter operator di sheet (dulu Desember hanya tampil 1 tanggal / 1 sistem).
  Baris tabel mesin bertanggal mendatang diabaikan; `DB Rekapan UP3` dibaca sekali (seluruh tahun) sehingga semua tanggal rekap muncul
  di filter, nilai & status per sistem pada tiap tanggal memakai rekap resmi tanggal itu, dan sistem yang hanya ada di rekap dibawa
  dari rekap terakhir saja. Neraca daya dari sheet *NeracaDaya 2026 MASOHI*: tab `Table<bulan>` (per mesin per hari; DM & BP malam dijumlahkan
  per SISTEM, kW → MW) + tab `DB Rekapan UP3` (rekap resmi hari terakhir: nama sistem, ULP, DP, status). PLTMG Masohi–Tehoru dan Kairatu
  tidak ada di tabel mesin, sehingga pada tanggal lain memakai rekap resmi terakhir (ditandai "rekap", tidak ikut peringkat puncak).
  HOP BBM dari sheet *Masohi BBM*: tab `<MM>. Masohi <YYYY>` (HOP = kolom *SHO (Hari)*); baris hari mendatang dan hari yang belum diisi
  (stock & penerimaan persis sama dengan hari sebelumnya) dibuang. Diambil per bulan (pilihan bulan di kepala halaman), cache 10 menit
  di browser (`wilayah-sistem-live-v1`, 3 bulan terakhir), tombol *Segarkan*. Bila sheet berganti id/nama tab, ubah `SIS_GS`.
- **Rekap bulanan** di kedua halaman: grafik total per tanggal (BP tertinggi ditandai merah / stock dengan jumlah pembangkit kritis),
  tanggal beban puncak bulan itu, dan tabel puncak per sistem (BP maks, tanggal, rata-rata, maks/DM) atau HOP terendah per pembangkit.
- **Data awal & impor** tetap ada sebagai cadangan: transkripsi laporan per 17 Des 2026 (neraca) dan 20 Des 2026 (HOP); tombol
  **Impor Data** (role dengan hak edit) menerima CSV/XLSX hasil *Ekspor* tabel Looker Studio atau template MATA, disimpan per tanggal
  (`wilayah-sistem-data-v1`). Data langsung menimpa data impor/awal pada tanggal yang sama.
- Rumus: CAD = DM − BP; status neraca dari rekap resmi (bila kosong: CAD ≤ 0 Defisit, CAD < 15% DM Siaga); HOP dari sheet (bila kosong
  = stock ÷ rata-rata pemakaian); ambang HOP: Defisit 0 hari (stok habis), Kritis 1–7, Siaga 8–14, Aman ≥ 15 (ubah di `SIS_HOP_AMBANG`). Tombol **Laporan WA** di halaman HOP (`js/hop-wa.js`) menyusun teks WhatsApp dan kartu PNG 1080px (ringkasan stok, grafik batang HOP per pembangkit dengan garis ambang 7/14 hari, pembangkit kritis/defisit, rincian per pembangkit); patokan tanggalnya H-1: tabel HOP bertanggal T memuat stok akhir hari T dan pemakaian hari itu, sehingga dilaporkan pada T+1 (tanggal laporan bisa diubah di modal), berbeda dengan laporan beban puncak yang bertanggal hari itu juga.
- Sistem (neraca) dipadankan dengan pembangkit (HOP) lewat kata pada nama, sehingga kolom HOP BBM tampil di rincian neraca dan
  ULP/sistem tampil di rincian HOP. Notifikasi lonceng menampilkan sistem siaga/defisit dan BBM kritis/defisit.
- Kedua halaman menyematkan laporan Looker Studio (iframe `lookerstudio.google.com/embed/reporting/…/page/…`, tombol
  Tampilkan/Sembunyikan). Penyematan sudah diaktifkan pemilik laporan (File → Sematkan laporan → aktifkan → Publikasikan); bila dinonaktifkan lagi,
  Google menampilkan pesan "Melihat di situs lain telah dinonaktifkan" di dalam bingkai. Iframe tanpa atribut `sandbox` (kanvas kosong bila dipasang).
- **Filter tanggal pada sematan**: Looker Studio tidak menerima filter lewat parameter URL biasa, tetapi menerima kode
  *tampilan tersimpan* (`?s=<kode>`, dari Bagikan → Dapatkan link laporan → "Tautkan ke tampilan laporan saat ini" →
  `lookerstudio.google.com/s/<kode>`). Kode bawaan per halaman ada di `SIS_VIEW` (`js/sistem-data.js`: neraca `hEGryiFXzg8` = 19 Des 2026, hop `iHOqQjQxp28` = 20 Des 2026;
  kode terikat pada halaman laporannya); editor dapat menempel
  tautan baru di bawah bingkai (tersimpan di browser, `wilayah-sistem-ui-v1`). Tampilan tersimpan bersifat statis (satu tanggal),
  jadi perlu diganti saat tanggal berganti; solusi permanen ada di sisi laporan (kontrol rentang tanggal dengan default "Hari ini").

## Modul Niaga & Pelanggan (Laporan 309)

Menu **Niaga & Pelanggan** (setelah Sistem) membaca langsung Google Sheets *Laporan 309 UP3 Masohi* (`js/niaga-data.js`; sheet harus dibagikan "siapa saja yang memiliki link", tanpa login). Sumbernya satu tab, **RAW 309 DOWNLOAD**: Laporan Penjualan Tenaga Listrik (309) mentah per unit (UP3 + 5 ULP) per bulan sejak Desember 2023, dibaca lewat ekspor CSV per gid (seluruh baris, tidak terpengaruh filter di sheet; gviz hanya cadangan) lalu diolah di aplikasi menjadi: per unit × tarif × bulan (pelanggan, daya VA, kWh, rupiah); penambahan pelanggan dan tambahan daya sebagai selisih posisi antarbulan (Januari dibandingkan Desember tahun lalu), bulanan dan kumulatif; YoY kumulatif tahun lalu vs tahun berjalan; kWh/penambahan per tarif dan golongan untuk UP3. Parser membaca posisi kolom dari baris judul tiap blok (tata letak laporan berubah antarbulan) dan mengenali kWh bergaya AS ("56,297.07") maupun Indonesia ("30.547,40"). Tab *REKAP 309*, *PARAMETER KINERJA* dan *ANALISA DATA* di sheet itu adalah tampilan pivot untuk pengguna sheet dan tidak dibaca aplikasi.

| Tampilan | Isi |
|---|---|
| Ringkasan Niaga | KPI pelanggan, daya tersambung (MVA), penjualan bulan (GWh) + kumulatif & YoY, pendapatan & harga rata-rata; penjualan bulanan 2026 vs 2025; komposisi per golongan; tabel & grafik per ULP |
| Pelanggan & Daya | Penambahan pelanggan bulan ini / kumulatif vs 2025, tambahan daya kumulatif (MVA) vs 2025; grafik penambahan bulanan (2026 batang, 2025 garis), jumlah pelanggan & daya per bulan; tabel per ULP; penambahan per tarif (UP3) |
| Penjualan Tenaga Listrik | kWh & rupiah bulan, kumulatif GWh 2026 vs 2025, harga rata-rata Rp/kWh; grafik kumulatif, kWh & rupiah per golongan; rincian per tarif (dengan subtotal golongan) dan per unit |

Filter di kepala halaman: tampilan, **unit** (UP3 atau salah satu ULP), **bulan** (hanya bulan yang sudah terisi di sheet). Data di-cache 10 menit di browser (`wilayah-niaga-live-v2`); tombol *Segarkan* menarik ulang. Angka desimal koma pada sheet ("19,08") dan ribuan titik ("1.234.567") keduanya didukung. Tombol *Unduh Laporan* mengekspor tabel tampilan aktif ke CSV.

Data Niaga yang sama juga tampil di **Dashboard** (kartu *Niaga & Pelanggan · Live*: pelanggan, daya, penjualan bulan + YoY, pendapatan, grafik penjualan bulanan 2026 vs 2025), di **landing page** (seksi *Niaga & Pelanggan* dengan empat KPI live dan tabel per ULP dari `js/landing-niaga.js`; angka pelanggan di pita cakupan dan teaser profil ikut diperbarui; `js/niaga-data.js` punya parser CSV/angka cadangan sehingga berjalan tanpa `sistem-data.js`; plus kartu fitur & Data Live untuk Niaga dan Sistem), dan di **Profil Pengusahaan** (kartu niaga, tabel per ULP, dan grafik pelanggan/penjualan per ULP berganti ke data live saat sheet terbaca; bila gagal, kembali ke angka dokumen profil).

Data modul **Sistem** juga tampil di Profil Pengusahaan (bagian 02): kartu pembangkitan (DP/DM/BP/CAD) dan tabel kondisi per sistem dari Neraca Daya, lalu blok *Sistem · HOP BBM pembangkit* (pembangkit dipantau per status, stock BBM total, pemakaian harian & HOP agregat, HOP terendah), grafik beban puncak harian bulan berjalan (BP vs DM, hari puncak ditandai), grafik HOP per pembangkit, dan rincian HOP per pembangkit dengan filter status. Semuanya memakai Google Sheets yang sama dengan menu Sistem di aplikasi.

Di **Dashboard**, dua kartu *Sistem · Neraca Daya · Live* (DM, BP dan % beban, CAD, jumlah sistem aman/siaga/defisit, daftar sistem yang perlu perhatian atau 5 beban puncak terbesar) dan *Sistem · HOP BBM · Live* (jumlah pembangkit per ambang HOP, HOP agregat, isi tangki, 5 pembangkit dengan HOP terendah) tampil sebelum kartu Niaga, dan ikut masuk ke ekspor Ringkasan Dashboard.

## Koneksi Lisdes Monitor (UP3 Masohi)

Submenu **Lisdes → Rasio Desa Berlistrik** terhubung ke aplikasi [Lisdes Monitor](https://lisdes-monitor.netlify.app)
(adapter `js/lisdes-rdb.js`). Dua lapis data:

1. **Data dasar publik** — berkas `js/data/rdb.js`, `dusun.js`, `perizinan.js` aplikasi sumber (482 desa × 45 periode,
   45 dusun, lokasi perizinan) dimuat langsung sebagai `<script>` lintas-origin, tanpa login. Dashboard dan halaman Lisdes
   langsung terisi.
2. **Pembaruan server** — override status desa, periode tambahan, tahap roadmap dusun, dan perizinan yang diubah admin di
   Lisdes Monitor diambil dari `GET /api/state` sumber (CORS terbuka) setelah pengguna **masuk dengan akun Lisdes Monitor**
   (peran Tamu cukup) di halaman Lisdes. Kredensial hanya dikirim ke `lisdes-monitor.netlify.app`; token sesi disimpan di
   browser; polling 60 detik + saat tab kembali fokus; tombol *Segarkan* dan *Keluar* di kepala halaman. Nomor revisi server
   (`/api/health`) ditampilkan agar terlihat bila ada pembaruan yang belum dimuat.

Halaman ini juga memuat **peta Leaflet** (ubin Esri Light Gray) lokasi dusun belum berlistrik (warna isi = tahap roadmap)
dan desa target PLN (cincin warna = status; koordinat dari override admin atau dusun di desa yang sama), dengan filter
Grid / PLTS / desa dan popup rincian + tautan ke Lisdes Monitor.

Perhitungan (RDB PLN, RDB semua sumber, status per periode dengan *carry-forward*, transisi status, progres perizinan)
meniru `Store` aplikasi sumber sehingga angkanya sama. Lisdes Monitor tidak dapat di-*iframe* (X-Frame-Options), karena itu
MATA menyajikan datanya sendiri dan menyediakan tombol **Buka Lisdes Monitor**.

### Akun bersama (cukup satu kali, terbaca di semua perangkat)

Superadmin yang sudah mengisi **kunci master** (Data Master → Kunci tulis) melihat kartu *"Hubungkan akun Lisdes Monitor
untuk semua perangkat"*. Akun yang dimasukkan di sana dikirim ke fungsi Netlify `/lisdes-api` (`netlify/functions/lisdes.mjs`,
dilindungi `X-Master-Key`), yang masuk ke Lisdes Monitor lalu menyimpan sesi + kredensial di Netlify Blobs (store privat
`lisdes`, tidak pernah dikirim ke browser). Sejak itu **setiap perangkat** membaca pembaruan lewat `GET /lisdes-api/state`
tanpa masuk lagi; bila token sumber kedaluwarsa, server masuk ulang sendiri. Tombol **Putuskan akun server** (superadmin)
menghapusnya. Tanpa akun bersama, login per browser di atas tetap berlaku. Di server statis lokal `/lisdes-api` tidak ada
sehingga hanya mode per-browser yang tersedia.

## Mode Live Lisdes (UPPK Maluku)

Submenu **Lisdes** selalu memakai sumber live (data demo sudah dihapus). Sumbernya adalah aplikasi
*Dashboard Monitoring Progres & MDU Lisdes 2026* (`https://gen-lang-client-0062614285.web.app`),
yang mempublikasikan data ke Cloud Firestore (dokumen `sharedData/current` untuk progres 56 lokasi
dan `sharedMaterialData/current` untuk MDU) dengan akses baca publik.

- Sekali saja: isi **Firebase Project ID** (sudah terisi dari alamat aplikasi) dan **Web API Key**
  proyek Firebase aplikasi sumber (Firebase Console → Project settings → Web API Key, atau minta ke admin).
  Keduanya disimpan hanya di `localStorage` browser; tidak ada kunci di kode sumber.
- Jalur utama memakai Firebase Web SDK (`onSnapshot`), jadi perubahan yang dipublikasikan admin langsung
  terdorong ke MATA tanpa refresh. Bila SDK gagal dimuat, adapter beralih ke REST Firestore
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

Tidak ada lagi data demo. Perubahan lokal (rincian Anggaran Investasi, data Kinerja) tersimpan di `localStorage` browser; **Pengaturan → Reset Perubahan Lokal** mengembalikan rincian AI ke data asli. Notifikasi dibentuk dari data riil: padam > 2 jam (live), KPI Kinerja di bawah target, dan sumber yang belum tersambung.

## Data Kinerja (NKO UP3 & ULP Masohi 2026)

**Peta infografis NKO** (kartu pertama di halaman Kinerja): peta Leaflet (basemap Esri Light Gray) dengan titik
UP3 Masohi dan 5 ULP; label menampilkan NKO bulan terpilih dengan warna status (hijau ≥ 100, kuning ≥ 95, merah < 95,
abu-abu N/A). Klik titik → popup foto kantor, alamat, koordinat, NKO, status, dan tombol pindah unit. Koordinat & foto
ada di `KIN_UNIT_GEO` (`js/kinerja.js`) dan `img/kantor/<unit>.jpg`; tombol Sembunyikan/Tampilkan menyembunyikan peta.

Modul Kinerja memakai **data lengkap yang tersimpan di aplikasi**; pembaruan bulanan cukup dengan
**mengunggah Excel "Laporan Pencapaian Kinerja"** (satu sheet per unit: UP3 MASOHI, MASOHI, KAIRATU,
PIRU, KOBISONTA, BULA).

- **Unggah Excel** (halaman Kinerja → tombol *Unggah Excel*, atau *Kelola Data*; izin `data.edit`):
  `js/kinerja-xlsx.js` membaca berkas di browser dengan SheetJS. Yang dibaca: baris judul blok
  (NO, INDIKATOR, POLARITAS, SATUAN, BOBOT, TARGET, REALISASI, PENCAPAIAN, NILAI 100, NILAI 110) dan
  12 kolom bulan tiap blok menurut posisi (toleran terhadap label "SEMESTER 1/2"); nomor indikator
  utama dari kolom NO, sub-indikator dari awalan "a.", "b.", …, sub-sub dari awalan "-"; polaritas
  3 = makin besar makin baik, 1 = makin kecil, 2 = rentang; bobot "Max-3" = pengurang; target rentang
  seperti "95-100" dipertahankan; sel error (`#REF!`) dibaca kosong. Bulan terakhir dideteksi dari nama
  file ("s.d November") atau jumlah realisasi terisi, dan bisa diubah di pratinjau. Nilai aplikasi
  diambil dari blok **NILAI 110**; NKO = jumlah nilai indikator utama (sama dengan baris TOTAL sheet).
  Pratinjau menampilkan NKO 3 bulan terakhir per unit sebelum diterapkan; penerapan mengganti seluruh
  data (semua bulan & unit) dan tersimpan di `localStorage` (`wilayah-kinerja-data-v1`).
- `js/kinerja-data.js` (`KIN_SNAPSHOT`) = data bawaan untuk semua perangkat, saat ini dari
  *Laporan Kinerja UP3 Masohi s.d November 2026.xlsx*. Perbarui dengan
  `python tools/kinerja_from_xlsx.py "<berkas.xlsx>"` (logika sama dengan pembaca di browser) atau
  unduh dari *Kelola Data* lalu ganti berkasnya, kemudian push.
- **Edit Data**: koreksi manual target/realisasi per unit & bulan; pencapaian otomatis menurut polaritas
  (dibatasi 0–110), nilai = bobot × pencapaian/100, nilai kelompok = jumlah anak, NKO = jumlah indikator
  utama; hanya bulan yang diedit yang dihitung ulang.
- **Kelola Data**: unggah Excel, tambah/hapus bulan, unduh `kinerja-data.js`, impor berkas, pulihkan data awal.
- `tools/sync_kinerja.py` masih ada untuk menarik snapshot lama dari situs dashboard sumber bila diperlukan.

## Manajemen Risiko

Modul setelah Material MDU (`#/risiko`): profil risiko UP3 Masohi dan pemantauan bulanannya, disusun dari
`Profil_Resiko_UP3_Masohi_dan_KR_Rev_2026.xlsx` (data awal di `js/risiko-data.js`, logika & halaman di `js/risiko.js`).

- **Ringkasan & Peta Risiko**: matriks 5×5 (inheren / residu / target) dengan warna resmi PLN, sebaran tingkat, daftar risiko.
- **Risk Register**: identifikasi, analisis (inheren, kontrol eksisting, residu), evaluasi, rencana perlakuan, tingkat target & KRI;
  tambah/edit/hapus (hak `data.edit`), tingkat risiko dihitung otomatis dari matriks.
- **Pemantauan KRI**: per bulan; "batas yang dicapai" diambil dari realisasi sub-indikator **Kinerja** yang ditautkan
  (`kri.kpi`, mis. SAIDI → 3a), lampu hijau/kuning/merah dari pencapaian Kinerja (≥100 / ≥95 / <95), bisa ditimpa manual.
- **Pemantauan Perlakuan**: catatan perkembangan tiap butir mitigasi, status BP/BS/PS, tindak lanjut.
- **Dokumen & Cetak**: konteks, tanda tangan, cadangan JSON, simpan ke Data Master (bagian `risiko`), serta cetak PDF lewat
  `cetak-risiko.html?doc=profil|kri|perlakuan&bulan=YYYY-MM` (format mengikuti dokumen resmi; gunakan "Simpan PDF").

Penyimpanan: suntingan di `localStorage` `wilayah-risiko-v1` → superadmin menyimpannya ke Data Master supaya semua perangkat sama.

## Data Master (superadmin)

Menu **Data Master** (hanya role dengan hak `master.edit`, bawaan: Superadmin) adalah basis data bersama untuk data yang tidak punya sumber live dan untuk pembaruan bulanan modul. Tersimpan di **Netlify Blobs** lewat Netlify Function `netlify/functions/master.mjs` (jalur `/api/master`), dibaca semua perangkat saat halaman dibuka (`js/master-data.js`, cache 1 salinan di `wilayah-master-v1`). Di server pengembangan lokal API ini tidak ada, aplikasi memakai data bawaan.

| Tab | Isi yang diedit | Dipakai di |
|---|---|---|
| Organisasi & SDM | Manager, Asman/TL, MULP (nama, jabatan, **foto** diunggah ke master), jumlah pegawai per unit, posisi data SDM | Profil (bab 01), teaser landing |
| Wilayah kerja | Kabupaten/ULP/KP/desa, desa per kabupaten, desa belum berlistrik | Profil (bab 03), landing |
| Jaringan & aset | Total jaringan distribusi, aset per ULP (KP, JTM, JTR, gardu, kVA), posisi data dokumen | Profil (bab 02) |
| Niaga & neraca | Prabayar/pascabayar, BPP, TR/TM/TT (dokumen), neraca pelanggan per ULP & KP beserta ULP induk | Profil (bab 02), peta |
| Modul bulanan | **Kinerja**: data aktif browser (editor/impor Excel) → master; **Anggaran Investasi**: impor aktif → master. Browser tanpa editan lokal otomatis memakai master | Kinerja, Anggaran, Dashboard, Profil |
| Riwayat | Versi sebelumnya tiap bagian (maks 24), bisa dipulihkan | — |
| Status & kunci | Status API, kunci tulis, daftar bagian (unduh/impor JSON, hapus), catatan perubahan | — |

**Kunci tulis.** Penulisan memerlukan header `X-Master-Key` yang cocok dengan variabel lingkungan Netlify **`MASTER_KEY`** (Site configuration → Environment variables, lalu deploy ulang). Superadmin menempel kunci itu sekali di tab *Status & kunci* (disimpan di browser, `wilayah-master-key-v1`); kunci tidak pernah ditulis ke kode. Mengganti nilai `MASTER_KEY` mencabut semua kunci lama. Pembacaan (`GET`) terbuka seperti berkas data lainnya.

API: `GET /api/master` (semua bagian), `GET /api/master/status`, `GET|PUT|DELETE /api/master/:bagian`, `GET /api/master/:bagian/riwayat[/:ts]`, `POST /api/master/:bagian/pulihkan {ts}`, `POST /api/master/foto {name,type,data}` → `GET /api/master/foto/:id`. Bagian yang dikenal aplikasi: `profil` (menimpa kunci tingkat atas `PROFIL` di `js/profil-data.js`), `kinerja` (bentuk `KIN_SNAPSHOT`), `anggaranAi` (bentuk impor Anggaran Investasi). Dependensi fungsi: `@netlify/blobs` (`package.json`).

## REST API Kinerja (hanya-baca)

Data modul Kinerja dapat dibaca aplikasi lain lewat REST API publik (JSON, CORS terbuka, GET saja), dilayani Netlify Function `netlify/functions/kinerja.js` dan dipetakan ke `/api/kinerja` di `netlify.toml`. Sumber datanya `js/kinerja-data.js` (snapshot yang sama dengan aplikasi), sehingga API ikut berubah setiap snapshot diganti dan di-deploy; suntingan lokal di browser (localStorage) tidak ikut terbaca API. Basis: `https://mata-up3masohi.netlify.app/api/kinerja`.

| Endpoint | Isi |
|---|---|
| `GET /api/kinerja` | Indeks: meta (sumber, tanggal, tahun, bulan terakhir, daftar unit) + daftar endpoint |
| `GET /api/kinerja/bulan` | Bulan yang tersedia (`index`, `nomor`, `nama`, `kode` YYYY-MM) |
| `GET /api/kinerja/unit` | Semua unit dengan NKO bulan terpilih, NKO bulan sebelumnya, sub-indikator tercapai |
| `GET /api/kinerja/unit/{key}` | Detail unit: deret NKO, ringkasan (tercapai/perlu perhatian/di bawah target, rata-rata, terendah/tertinggi, daftar belum tercapai), semua KPI bulan terpilih |
| `GET /api/kinerja/unit/{key}/kpi` | Tabel KPI unit (no, nama, satuan, bobot, target, realisasi, pencapaian, nilai, status, kelompok, induk); `?format=csv` untuk CSV |
| `GET /api/kinerja/unit/{key}/kpi/{no}` | Satu KPI dengan deret per bulan + daftar sub-indikator anaknya |
| `GET /api/kinerja/ranking` | Peringkat NKO semua unit (`?format=csv` tersedia) |
| `GET /api/kinerja/nko` | Deret NKO per bulan untuk semua unit |
| `GET /api/kinerja/ringkasan` | Ringkasan lintas unit: UP3, tiap ULP, agregat |
| `GET /api/kinerja/kpi-utama` | 13 KPI utama (bobot dan nilai per bulan) dari sumber |

Kunci unit: `up3`, `masohi`, `kairatu`, `piru`, `kobisonta`, `bula`. Parameter `bulan` menerima nomor bulan (`11`), nama (`November`/`nov`), atau `2026-11`; tanpa parameter dipakai bulan terakhir. Pencapaian dalam persen (maksimum 110), nilai = bobot × pencapaian; status: ≥ 100 *Tercapai*, ≥ 95 *Perlu Perhatian*, < 95 *Di Bawah Target*. Kesalahan dikembalikan sebagai `{ ok: false, error, detail }` dengan kode 400/404/405/500. Respons di-cache 5 menit. Contoh:

```
curl https://mata-up3masohi.netlify.app/api/kinerja/unit/up3?bulan=11
curl "https://mata-up3masohi.netlify.app/api/kinerja/ranking?bulan=2026-10&format=csv"
```

Pengujian lokal tanpa Netlify: `node -e "require('./netlify/functions/kinerja.js').handler({httpMethod:'GET',path:'/api/kinerja/ranking',queryStringParameters:{},headers:{}}).then(r=>console.log(r.body))"`, atau `npx netlify dev` lalu buka `http://localhost:8888/api/kinerja`.

## Filter fungsi & tahun di Anggaran Investasi

Di toolbar halaman **Anggaran Investasi** ada pilihan **Semua Fungsi / Pemasaran / Dalefi (Keandalan & Efisiensi)** dan pilihan
**tahun anggaran** (dari awalan nomor PRK: Tahun 2026, 2025 & 2026, Tahun 2025, 2024–2026, Tahun 2024; parameter URL `tahun=2025,2026`).
Dropdown tampilan di halaman AI/AO hanya berisi Anggaran Investasi dan Anggaran Operasi; Ringkasan (AI + AO) dibuka dari menu induk **Anggaran**.
Dalefi mencakup fungsi Keandalan, Efisiensi, dan Peningkatan Keandalan Jaringan. Pilihan ini menyaring seluruh halaman:
KPI, grafik, Ringkasan per PRK, dan Rincian Pekerjaan (kontrak) hanya menampilkan fungsi terpilih; URL ikut berubah
(`#/anggaran?view=ai&fungsi=dalefi`) sehingga bisa dibagikan. Ekspor Data tetap mengeluarkan seluruh PRK dan kontrak.

## Identitas & palet warna (MATA)

Logo tanpa latar: `img/brand/mata-logo-trans.png` (778×695) dan `mata-logo-trans-560.png` (versi web). Halaman login memakai versi
transparan dengan animasi CSS murni (muncul, melayang, cahaya bernapas, cincin berputar, kilau mengikuti bentuk logo); ikon brand di
landing/sidebar bernapas dan berkilau berkala, wordmark MATA bergradien bergerak. Semua animasi dimatikan pada `prefers-reduced-motion`.

Logo dan ikon ada di `img/brand/` (`mata-logo.png` lockup horizontal, `mata-icon-*.png` ikon aplikasi, favicon & `apple-touch-icon`,
`manifest.webmanifest`). Palet diambil dari logo dan menjadi token CSS di `css/style.css` dan `css/site.css`:

| Token | Warna | Peran |
|---|---|---|
| `--primary` | `#1F6FE0` | biru MATA: tombol utama, menu aktif, progress, fokus |
| `--green` | `#33A04A` | hijau: tercapai / selesai |
| `--yellow` / `--amber` | `#F4D23A` / `#E0A312` | kuning: peringatan ringan, belum mulai |
| `--orange` | `#F28C28` | oranye: status "On Progress", penanganan |
| `--blue` | `#1A9BD7` | biru muda (iris logo) |
| `--purple` | `#7A58D9` | ungu: Anggaran Investasi |
| `--brand-grad` | biru → hijau → kuning → oranye | teks wordmark MATA |

Di JavaScript palet yang sama ada di objek `C` (`js/app.js`), mis. `C.primary`, `C.orange`, `C.green`.
