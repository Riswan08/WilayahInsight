/* ============================================================
   Wilayah Insight — Data contoh (mock)
   Angka di sini adalah data simulasi untuk demo; ganti dengan
   sumber data nyata (API/DB) saat integrasi.
   ============================================================ */
const UNITS = ['UP3 Kota Utara', 'UP3 Kota Selatan', 'UP3 Pesisir', 'UP3 Pedalaman', 'UP3 Kepulauan'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const TODAY = new Date(2026, 11, 3, 9, 30); // 3 Des 2026, 09:30

const M = 1e9; // Rp Miliar

const DATA = {
  /* ---------------- ANGGARAN ---------------- */
  anggaran: {
    tahun: 2026,
    pagu: 1840 * M,
    realisasi: 1211 * M,
    komitmen: 342 * M,
    ai: { pagu: 1120 * M, realisasi: 702 * M },
    ao: { pagu: 720 * M, realisasi: 509 * M },
    bulanan: {
      rencana:   [96, 112, 131, 142, 152, 166, 171, 176, 181, 186, 192, 135],
      realisasi: [48, 71, 86, 97, 108, 117, 122, 128, 133, 136, 142, 23],
    },
    perUnit: [
      { unit: UNITS[0], pagu: 420 * M, realisasi: 291 * M },
      { unit: UNITS[1], pagu: 395 * M, realisasi: 268 * M },
      { unit: UNITS[2], pagu: 360 * M, realisasi: 229 * M },
      { unit: UNITS[3], pagu: 380 * M, realisasi: 243 * M },
      { unit: UNITS[4], pagu: 285 * M, realisasi: 180 * M },
    ],
    program: [
      { kode: 'SKKI-26-001', nama: 'Listrik Desa Tahap III', unit: UNITS[3], jenis: 'AI', pagu: 185 * M, realisasi: 121 * M, status: 'Berjalan' },
      { kode: 'SKKI-26-004', nama: 'Penggantian Trafo Overload', unit: UNITS[0], jenis: 'AI', pagu: 96 * M, realisasi: 88 * M, status: 'Hampir Selesai' },
      { kode: 'SKKO-26-012', nama: 'Pemeliharaan JTM Preventif', unit: UNITS[1], jenis: 'AO', pagu: 74 * M, realisasi: 61 * M, status: 'Berjalan' },
      { kode: 'SKKI-26-009', nama: 'Uprating Penyulang Pesisir', unit: UNITS[2], jenis: 'AI', pagu: 132 * M, realisasi: 54 * M, status: 'Terlambat' },
      { kode: 'SKKO-26-021', nama: 'Pemangkasan ROW Jaringan', unit: UNITS[3], jenis: 'AO', pagu: 28 * M, realisasi: 27.5 * M, status: 'Selesai' },
      { kode: 'SKKI-26-015', nama: 'Digitalisasi Gardu (SCADA)', unit: UNITS[0], jenis: 'AI', pagu: 110 * M, realisasi: 43 * M, status: 'Terlambat' },
      { kode: 'SKKI-26-018', nama: 'Kabel Laut Interkoneksi Pulau', unit: UNITS[4], jenis: 'AI', pagu: 240 * M, realisasi: 158 * M, status: 'Berjalan' },
      { kode: 'SKKO-26-030', nama: 'Penggantian kWh Meter Prabayar', unit: UNITS[1], jenis: 'AO', pagu: 52 * M, realisasi: 49 * M, status: 'Hampir Selesai' },
      { kode: 'SKKI-26-022', nama: 'PLTS Komunal Pulau Terluar', unit: UNITS[4], jenis: 'AI', pagu: 88 * M, realisasi: 31 * M, status: 'Berjalan' },
      { kode: 'SKKO-26-035', nama: 'Operasi Pelayanan Teknik (Yantek)', unit: 'Semua Unit', jenis: 'AO', pagu: 160 * M, realisasi: 151 * M, status: 'Berjalan' },
      { kode: 'SKKI-26-027', nama: 'Pembangunan GI Mobile 30 MVA', unit: UNITS[2], jenis: 'AI', pagu: 145 * M, realisasi: 97 * M, status: 'Berjalan' },
      { kode: 'SKKO-26-041', nama: 'Kalibrasi & Tera Ulang Meter', unit: UNITS[0], jenis: 'AO', pagu: 18 * M, realisasi: 18 * M, status: 'Selesai' },
    ],
  },

  /* ---------------- LISDES ---------------- */
  lisdes: {
    desaTotal: 2340,
    desaBerlistrik: 2303,
    desaBelum: 37,
    target: 52, selesai: 31, konstruksi: 14, survey: 7,
    kkBaru: 6842,
    jtmKm: 184.6, jtrKm: 212.3, gardu: 61,
    kumulatif: [2, 4, 7, 10, 13, 16, 19, 22, 25, 27, 29, 31],
    perKabupaten: [
      { nama: 'Kab. Hulu Raya', target: 14, selesai: 9 },
      { nama: 'Kab. Pesisir Timur', target: 11, selesai: 8 },
      { nama: 'Kab. Kepulauan Dua', target: 12, selesai: 5 },
      { nama: 'Kab. Lembah Hijau', target: 9, selesai: 6 },
      { nama: 'Kab. Tanjung Baru', target: 6, selesai: 3 },
    ],
    desa: [
      { nama: 'Desa Sungai Lilin', kecamatan: 'Hulu Sungai', kabupaten: 'Kab. Hulu Raya', kk: 212, jtm: 6.4, jtr: 4.1, gardu: 2, status: 'Energize', progress: 100, unit: UNITS[3] },
      { nama: 'Desa Bukit Kemuning', kecamatan: 'Hulu Sungai', kabupaten: 'Kab. Hulu Raya', kk: 148, jtm: 4.8, jtr: 3.2, gardu: 1, status: 'Energize', progress: 100, unit: UNITS[3] },
      { nama: 'Desa Tanjung Lesung', kecamatan: 'Pantai Timur', kabupaten: 'Kab. Pesisir Timur', kk: 305, jtm: 8.9, jtr: 6.7, gardu: 3, status: 'Konstruksi', progress: 72, unit: UNITS[2] },
      { nama: 'Desa Pulau Bungin', kecamatan: 'Kep. Selatan', kabupaten: 'Kab. Kepulauan Dua', kk: 96, jtm: 2.1, jtr: 2.6, gardu: 1, status: 'Konstruksi', progress: 48, unit: UNITS[4] },
      { nama: 'Desa Rantau Panjang', kecamatan: 'Lembah Atas', kabupaten: 'Kab. Lembah Hijau', kk: 184, jtm: 5.2, jtr: 3.9, gardu: 2, status: 'Energize', progress: 100, unit: UNITS[3] },
      { nama: 'Desa Mekar Jaya', kecamatan: 'Tanjung Utara', kabupaten: 'Kab. Tanjung Baru', kk: 127, jtm: 3.7, jtr: 2.4, gardu: 1, status: 'Survey', progress: 15, unit: UNITS[2] },
      { nama: 'Desa Pulau Sembilan', kecamatan: 'Kep. Utara', kabupaten: 'Kab. Kepulauan Dua', kk: 142, jtm: 0, jtr: 3.8, gardu: 1, status: 'Survey', progress: 10, unit: UNITS[4] },
      { nama: 'Desa Air Terjun', kecamatan: 'Hulu Sungai', kabupaten: 'Kab. Hulu Raya', kk: 88, jtm: 3.1, jtr: 1.9, gardu: 1, status: 'Konstruksi', progress: 61, unit: UNITS[3] },
      { nama: 'Desa Teluk Dalam', kecamatan: 'Pantai Timur', kabupaten: 'Kab. Pesisir Timur', kk: 231, jtm: 7.2, jtr: 5.1, gardu: 2, status: 'Energize', progress: 100, unit: UNITS[2] },
      { nama: 'Desa Batu Gantung', kecamatan: 'Lembah Bawah', kabupaten: 'Kab. Lembah Hijau', kk: 165, jtm: 4.4, jtr: 3.0, gardu: 1, status: 'Konstruksi', progress: 83, unit: UNITS[3] },
      { nama: 'Desa Karang Indah', kecamatan: 'Tanjung Selatan', kabupaten: 'Kab. Tanjung Baru', kk: 119, jtm: 3.9, jtr: 2.2, gardu: 1, status: 'Konstruksi', progress: 35, unit: UNITS[2] },
      { nama: 'Desa Pulau Kecil', kecamatan: 'Kep. Selatan', kabupaten: 'Kab. Kepulauan Dua', kk: 74, jtm: 0, jtr: 1.6, gardu: 1, status: 'Survey', progress: 20, unit: UNITS[4] },
    ],
  },

  /* ---------------- PANTAU PADAM ---------------- */
  padam: {
    list: [
      { id: 'GG-2612-031', penyulang: 'PY. Mangga 04', unit: UNITS[0], penyebab: 'Pohon', mulaiMenit: 112, pelanggan: 3420, status: 'Penanganan', petugas: 'Regu Yantek A-2', lokasi: 'Jl. Raya Timur, Gardu MG-17' },
      { id: 'GG-2612-032', penyulang: 'PY. Kelapa 02', unit: UNITS[2], penyebab: 'Cuaca / Petir', mulaiMenit: 74, pelanggan: 2860, status: 'Penanganan', petugas: 'Regu Yantek P-1', lokasi: 'Pesisir Timur, Tiang KL-203' },
      { id: 'GG-2612-033', penyulang: 'PY. Durian 07', unit: UNITS[1], penyebab: 'Material / Peralatan', mulaiMenit: 41, pelanggan: 1980, status: 'Investigasi', petugas: 'Regu Yantek S-3', lokasi: 'Gardu DR-09 (FCO putus)' },
      { id: 'GG-2612-034', penyulang: 'PY. Rambutan 01', unit: UNITS[3], penyebab: 'Binatang', mulaiMenit: 23, pelanggan: 1240, status: 'Investigasi', petugas: 'Regu Yantek D-1', lokasi: 'Trafo RB-02' },
      { id: 'GG-2612-035', penyulang: 'PY. Cempaka 03', unit: UNITS[4], penyebab: 'Tidak Diketahui', mulaiMenit: 158, pelanggan: 1670, status: 'Penanganan', petugas: 'Regu Yantek K-2', lokasi: 'Pulau Dua, segmen laut' },
      { id: 'GG-2612-036', penyulang: 'PY. Melati 05', unit: UNITS[0], penyebab: 'Pihak Ketiga', mulaiMenit: 12, pelanggan: 560, status: 'Investigasi', petugas: 'Regu Yantek A-1', lokasi: 'Proyek galian Jl. Merdeka' },
      { id: 'GG-2612-037', penyulang: 'PY. Anggrek 09', unit: UNITS[1], penyebab: 'Pohon', mulaiMenit: 205, pelanggan: 700, status: 'Penanganan', petugas: 'Regu Yantek S-1', lokasi: 'Perumahan Griya Asri' },
      { id: 'GG-2612-028', penyulang: 'PY. Jati 06', unit: UNITS[3], penyebab: 'Cuaca / Petir', mulaiMenit: 380, pelanggan: 2100, status: 'Pulih', petugas: 'Regu Yantek D-2', lokasi: 'Gardu JT-11', selesaiMenit: 262 },
      { id: 'GG-2612-029', penyulang: 'PY. Mawar 02', unit: UNITS[2], penyebab: 'Binatang', mulaiMenit: 295, pelanggan: 1480, status: 'Pulih', petugas: 'Regu Yantek P-2', lokasi: 'Trafo MW-05', selesaiMenit: 241 },
      { id: 'GG-2612-030', penyulang: 'PY. Kenanga 01', unit: UNITS[0], penyebab: 'Material / Peralatan', mulaiMenit: 240, pelanggan: 960, status: 'Pulih', petugas: 'Regu Yantek A-3', lokasi: 'Gardu KN-03', selesaiMenit: 198 },
    ],
    perJam: [1, 0, 0, 1, 0, 2, 3, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    penyebab: [
      { nama: 'Pohon', jumlah: 38 },
      { nama: 'Cuaca / Petir', jumlah: 27 },
      { nama: 'Material / Peralatan', jumlah: 22 },
      { nama: 'Binatang', jumlah: 19 },
      { nama: 'Pihak Ketiga', jumlah: 11 },
      { nama: 'Tidak Diketahui', jumlah: 6 },
    ],
    harian14: [9, 12, 7, 14, 11, 8, 6, 10, 13, 9, 15, 12, 8, 19],
    gangguanBulanan: [142, 128, 151, 139, 120, 118, 131, 127, 115, 109, 123, 19],
  },

  /* KINERJA: lihat js/kinerja-data.js (snapshot NKO UP3 & ULP Masohi 2026) */

  /* ---------------- MATERIAL MDU ---------------- */
  material: {
    gudang: ['Gudang Induk', 'Gudang Utara', 'Gudang Selatan', 'Gudang Pesisir'],
    items: [
      { kode: 'MDU-001', nama: 'Tiang Beton 11 m / 200 daN', kategori: 'Tiang', satuan: 'btg', stok: 420, min: 300, max: 900, gudang: 'Gudang Induk', harga: 3200000 },
      { kode: 'MDU-002', nama: 'Tiang Beton 9 m / 200 daN', kategori: 'Tiang', satuan: 'btg', stok: 185, min: 250, max: 700, gudang: 'Gudang Utara', harga: 2400000 },
      { kode: 'MDU-010', nama: 'Trafo Distribusi 100 kVA', kategori: 'Trafo', satuan: 'unit', stok: 14, min: 12, max: 40, gudang: 'Gudang Induk', harga: 98000000 },
      { kode: 'MDU-011', nama: 'Trafo Distribusi 160 kVA', kategori: 'Trafo', satuan: 'unit', stok: 6, min: 10, max: 30, gudang: 'Gudang Selatan', harga: 134000000 },
      { kode: 'MDU-012', nama: 'Trafo Distribusi 250 kVA', kategori: 'Trafo', satuan: 'unit', stok: 9, min: 8, max: 24, gudang: 'Gudang Induk', harga: 178000000 },
      { kode: 'MDU-020', nama: 'Kabel NFA2X 2x10 mm²', kategori: 'Kabel', satuan: 'm', stok: 18500, min: 15000, max: 60000, gudang: 'Gudang Utara', harga: 9800 },
      { kode: 'MDU-021', nama: 'Kabel NFA2X-T 3x70+50 mm²', kategori: 'Kabel', satuan: 'm', stok: 7200, min: 10000, max: 40000, gudang: 'Gudang Pesisir', harga: 62000 },
      { kode: 'MDU-022', nama: 'Konduktor AAAC 150 mm²', kategori: 'Kabel', satuan: 'm', stok: 24000, min: 20000, max: 80000, gudang: 'Gudang Induk', harga: 41000 },
      { kode: 'MDU-030', nama: 'kWh Meter Prabayar 1 Fasa', kategori: 'Meter', satuan: 'unit', stok: 3150, min: 2500, max: 10000, gudang: 'Gudang Selatan', harga: 385000 },
      { kode: 'MDU-031', nama: 'kWh Meter Pascabayar 3 Fasa', kategori: 'Meter', satuan: 'unit', stok: 96, min: 150, max: 600, gudang: 'Gudang Induk', harga: 1650000 },
      { kode: 'MDU-040', nama: 'MCB 1 Fasa 2A–10A', kategori: 'Proteksi', satuan: 'unit', stok: 4800, min: 3000, max: 12000, gudang: 'Gudang Utara', harga: 42000 },
      { kode: 'MDU-041', nama: 'Fuse Cut Out (FCO) 20 kV', kategori: 'Proteksi', satuan: 'set', stok: 210, min: 180, max: 600, gudang: 'Gudang Pesisir', harga: 1250000 },
      { kode: 'MDU-042', nama: 'Lightning Arrester 20 kV', kategori: 'Proteksi', satuan: 'set', stok: 68, min: 120, max: 400, gudang: 'Gudang Pesisir', harga: 890000 },
      { kode: 'MDU-050', nama: 'Isolator Tumpu 20 kV', kategori: 'Aksesoris', satuan: 'bh', stok: 1560, min: 1000, max: 4000, gudang: 'Gudang Induk', harga: 95000 },
      { kode: 'MDU-051', nama: 'Cross Arm UNP 10', kategori: 'Aksesoris', satuan: 'bh', stok: 640, min: 500, max: 2000, gudang: 'Gudang Selatan', harga: 310000 },
      { kode: 'MDU-052', nama: 'Konektor Press / CCO', kategori: 'Aksesoris', satuan: 'bh', stok: 2100, min: 3000, max: 9000, gudang: 'Gudang Utara', harga: 18500 },
    ],
    pergerakan: {
      masuk:  [1240, 980, 1420, 1150, 1310, 1680, 1520, 1390, 1470, 1610, 1720, 240],
      keluar: [1080, 1120, 1290, 1340, 1250, 1490, 1610, 1480, 1520, 1570, 1660, 310],
    },
    riwayat: [
      { tgl: '02 Des 2026', kode: 'MDU-010', nama: 'Trafo Distribusi 100 kVA', jenis: 'Keluar', qty: 2, gudang: 'Gudang Induk', ref: 'WO-26-4471 PY. Mangga 04' },
      { tgl: '02 Des 2026', kode: 'MDU-020', nama: 'Kabel NFA2X 2x10 mm²', jenis: 'Masuk', qty: 5000, gudang: 'Gudang Utara', ref: 'PO-26-0917' },
      { tgl: '01 Des 2026', kode: 'MDU-041', nama: 'Fuse Cut Out (FCO) 20 kV', jenis: 'Keluar', qty: 12, gudang: 'Gudang Pesisir', ref: 'WO-26-4463' },
      { tgl: '30 Nov 2026', kode: 'MDU-001', nama: 'Tiang Beton 11 m / 200 daN', jenis: 'Keluar', qty: 46, gudang: 'Gudang Induk', ref: 'Lisdes Desa Tanjung Lesung' },
      { tgl: '29 Nov 2026', kode: 'MDU-030', nama: 'kWh Meter Prabayar 1 Fasa', jenis: 'Masuk', qty: 1200, gudang: 'Gudang Selatan', ref: 'PO-26-0902' },
    ],
  },
};
