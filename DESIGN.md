# DESIGN.md · MATA (Manajemen Aktivitas Terintegrasi & Aktual), PLN UP3 Masohi

Arah desain tertulis untuk aplikasi internal UP3 Masohi. Dipakai bersama penyaring antislop
(https://github.com/miqdadbadjuber/anti-slop): berkas ini memberi arah, antislop menyaring kebiasaan generik.
Semua keputusan di bawah punya alasan satu baris (R-31). Ubah berkas ini dulu bila arahnya berubah.

Dial: ENERGY 2 / RHYTHM 2 / MOTION 2

## Identitas

- Produk: aplikasi kerja harian (dashboard operasional) untuk manajer dan staf UP3 Masohi. Pemakai membuka MATA
  untuk memutuskan apa yang harus ditangani hari ini: padam, sistem siaga, HOP BBM, kinerja di bawah target, lisdes.
- Karakter: tenang, padat data, dapat dipercaya. Bukan halaman pemasaran; tidak ada klaim, angka selalu dari sumber
  (Google Sheets neraca/HOP, Lisdes Monitor, Laporan 309, LKAI, Excel Kinerja).
- Motif identitas: pita empat warna logo MATA (biru → hijau → kuning → oranye). Muncul pada wordmark, splash,
  dan gradien `--brand-grad`; di luar itu warna dipakai sebagai warna pekat, bukan gradien.
- Gerak khas: "pil biru meluncur" pada item nav aktif dan mata MATA yang berkedip pada loader/sapaan.
  Keduanya menandai keadaan (navigasi berpindah, aplikasi sedang memuat), bukan hiasan.
- Tema "Aurora" (css/aurora.css, aktif lewat `html.aurora`): satu pita gradien teal di belakang bilah atas dan kepala
  halaman, melebur ke kanvas. Alasan: memisahkan dua tingkat hierarki pada tiap layar, zona konteks (judul, sapaan,
  tanggal, aksi halaman) dari zona kerja (kartu data), sehingga mata langsung turun ke kartu. Gradien linear saja,
  tanpa orb radial, tanpa diulang di bagian lain. Tata letak, kartu, grafik, dan sidebar tidak diubah oleh tema ini.

## Palet

Inti (dari logo): biru `#1F6FE0` (primer), hijau `#33A04A`, kuning `#F4D23A`, oranye `#F28C28`.
Semantik: merah `#E04545` (bahaya), amber `#E0A312` (peringatan; turunan kuning agar terbaca), biru langit `#2DA7E8`
dan navy `#163A7A` (kategori kedua dari keluarga biru; menggantikan ungu dan teal yang tidak ada di logo).
Netral: teks `#14213D`, teks-2 `#3E4C68`, redup `#5C6B86`, garis `#E3E9F2`, kanvas `#F3F6FB`, kartu putih.
Permukaan Aurora: pita teal `#0A3A3F → #134D53 → #236B70` (biru-hijau, peralihan biru→hijau logo yang digelapkan agar
teks putih ≥ 4,5:1 di seluruh pita; netral terhadap merah/amber/hijau status di kartu), kanvas terang `#EEF3F2`,
garis `#DEE8E6`; mode gelap kanvas `#081B1E`, kartu `#10292D`, garis `#1D393E`. Teal hanya untuk pita dan kanvas,
tidak pernah untuk isian grafik atau badge status.

Aturan pakai:
- Warna pekat dipakai untuk isian grafik, bilah, titik peta, dan latar tombol primer.
- Teks dan ikon kecil memakai versi "tinta" (`--*-ink`, peta `INK` di js/app.js): semuanya ≥ 4,5:1 di putih dan di latar
  lunak. Mode gelap memakai warna pekat yang sudah cukup kontras (4,5–7:1). Jangan menaruh warna pekat sebagai teks
  kecil di mode terang.
- Satu aksen per layar: tombol primer biru. Kartu, judul, dan ikon tidak memakai biru sebagai latar.
  Di atas pita Aurora tombol primer menjadi putih bertinta teal (biru 2,5:1 di teal gelap tidak cukup; putih 15:1),
  kontrol lain isian putih 12% bergaris putih 26–35%, teks putih.
- Gradien hanya `--brand-grad` (logo) dan pita Aurora (hierarki, lihat Identitas). Tidak ada gradien pada avatar,
  kartu, splash, tombol, atau latar di luar pita.

## Tipografi

- Inter, dimuat dari Google Fonts tanpa memblokir render (preload + media swap). Alasan: angka tabular (`tnum`) dan
  bobot 400–800 yang rapat untuk KPI besar di samping tabel padat; tersedia di semua perangkat kantor.
- Skala: judul halaman 24/800, judul kartu 16/700, nilai KPI 26/800, teks 14, label 12–13. HP: skala 86–92%.
- Tidak ada huruf kapital berjarak lebar dan tidak ada monospace sebagai gaya; monospace hanya untuk kode/nomor dokumen.
- Tanda baca: tidak memakai em dash (—). Pemisah judul "·", rentang "–", sel kosong "–".

## Permukaan, radius, bayangan

- Kartu datar: latar putih, garis 1px `--border`, radius 18px (16px di tablet). Tidak ada bayangan pada kartu.
- Bayangan hanya untuk lapisan yang benar-benar melayang: modal, menu akun, toast, flyout nav rail, laci sidebar HP.
- Radius: kartu 18, kontrol (tombol, pencarian, jam, tombol ikon) 12, elemen dalam 8–10,
  pil 999 hanya untuk badge status dan chip filter.
- Blur latar hanya pada bilah atas, dan hanya saat halaman sudah digulir (bilah melayang di atas konten);
  saat di puncak bilah transparan di atas pita. Kontrol di bilah dan kepala halaman tanpa blur. Modal dan sapaan
  memakai scrim pekat. Bilah atas yang melayang boleh berbayangan (lapisan yang benar-benar melayang).
- Baris catatan sumber (`.live-bar`) di bawah kepala halaman memakai permukaan kartu agar teks gelapnya tidak
  jatuh di zona peralihan gradien.
- Satu lapis kontainer per kelompok: ikon KPI polos tanpa kotak, strip statistik tanpa kotak ikon.

## Komponen

- Badge: pil, teks tinta di latar lunak, tanpa titik; titik berkedip hanya untuk status yang sedang berjalan (`is-live`).
- Ikon: set garis 2px konsisten (js/app.js ICONS) dipilih per makna: petir = listrik/gangguan, lapisan = sistem kelistrikan,
  truk = pasokan BBM, rumah = desa berlistrik, aktivitas = kinerja, dompet = anggaran, tautan keluar = situs lain.
- Tautan internal tanpa panah; tautan ke aplikasi lain (Lisdes Monitor, Pantau Padam) memakai ikon tautan keluar.
- Keadaan kosong/memuat/galat menyebut sebab dan satu aksi berikutnya (unggah, impor, salin tahun, masuk akun).
- Navigasi: sidebar 228px dengan item aktif berupa pil biru meluncur; mode rail 64px dengan tooltip + flyout; di HP
  menjadi laci dengan tombol "Buka menu", Escape menutup, fokus kembali ke tombol. Lockup merek (ikon 42px +
  wordmark + tagline) selebar pil menu. Bilah atas 60px, kontrolnya 38px (sasaran sentuh HP tetap ≥ 44px lewat area ketuk).

## Gerak (MOTION 2)

- Masuk halaman: fade-up 350–500ms bertahap; bilah progres tumbuh sekali.
- Hover/fokus: tombol naik 1px, item nav menggeser ikon, ikon merek berkilau sekali.
- Tanpa henti hanya yang menandai keadaan nyata: titik LIVE (data diperbarui berkala) dan loader saat memuat.
- Semua gerak mati pada `prefers-reduced-motion: reduce`.

## Tata letak & responsif (R-03)

- Desktop: konten 28px tepi, grid 4 KPI → 8/4 atau 7/5 untuk grafik + daftar.
- Tablet ≤1024: skala 92%, 2 kolom KPI (iPad lanskap kembali 4).
- HP ≤640: skala 86%, KPI 2 kolom, tabel di pembungkus gulir dengan tepi memudar, aksi halaman satu baris dapat digulir,
  bilah atas hanya menu, judul, tahun, notifikasi, akun (jam dan pengaturan pindah ke menu akun/sapaan).
- Sasaran sentuh ≥ 44px, jarak antar-kontrol ≥ 8px, tidak ada overflow horizontal.

## Yang tidak dipakai

Gradien biru-ungu, orb radial di belakang judul, kaca di banyak lapisan, glow, grid latar, emoji di UI, badge "Baru/Beta",
panah di setiap tombol, angka tanpa sumber, testimoni, logo "dipercaya oleh", kartu fitur seragam tanpa hierarki.
