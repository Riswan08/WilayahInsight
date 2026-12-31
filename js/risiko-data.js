/* ============================================================
   MATA — Data awal modul Manajemen Risiko (js/risiko-data.js)
   Disusun dari Profil_Resiko_UP3_Masohi_dan_KR_Rev_2026.xlsx (RISK REGISTER, Konteks, Kriteria, Bulanan-Pemantauan
   KRI & Perlakuan periode Mei 2026). Teks diambil apa adanya dari dokumen; perubahan dilakukan lewat modul
   (tersimpan lokal / Data Master), bukan dengan mengedit berkas ini.
   Struktur: { year, unit, ttd, konteks, kriteria, risks[], bulanan{ 'YYYY-MM': { kri{id}, perlakuan{id[]} } } }
   Tiap risiko: identifikasi (sasaran, deskripsi, pemilik, penyebab, dampak), analisis (inheren, kontrol, residu),
   evaluasi (peluang, keputusan, strategi), perlakuan (pic, media, frekuensi, perlakuanItems), target & KRI
   (kri.kpi = nomor sub-indikator Kinerja yang menjadi sumber "batas yang dicapai" tiap bulan).
   Matriks 5x5 & warna resmi ada di RISIKO_MATRIX (sheet 4. Peta Risiko).
   ============================================================ */
'use strict';
/* Baris = tingkat kemungkinan (E Sangat Besar … A Sangat Kecil), kolom = tingkat dampak (1 Tidak Signifikan … 5 Sangat Signifikan) */
const RISIKO_MATRIX = {
  kemungkinan: [{ k: 'E', label: 'Sangat Besar' }, { k: 'D', label: 'Besar' }, { k: 'C', label: 'Sedang' }, { k: 'B', label: 'Kecil' }, { k: 'A', label: 'Sangat Kecil' }],
  dampak: [{ k: 1, label: 'Tidak Signifikan' }, { k: 2, label: 'Minor' }, { k: 3, label: 'Medium' }, { k: 4, label: 'Signifikan' }, { k: 5, label: 'Sangat Signifikan' }],
  grid: {
    E: ['Moderat', 'Moderat', 'Tinggi', 'Sangat Tinggi', 'Ekstrem'],
    D: ['Rendah', 'Moderat', 'Tinggi', 'Sangat Tinggi', 'Ekstrem'],
    C: ['Rendah', 'Moderat', 'Tinggi', 'Tinggi', 'Sangat Tinggi'],
    B: ['Rendah', 'Rendah', 'Moderat', 'Tinggi', 'Sangat Tinggi'],
    A: ['Rendah', 'Rendah', 'Moderat', 'Tinggi', 'Tinggi'],
  },
  level: { Ekstrem: { color: '#C00000', text: '#fff', rank: 5 }, 'Sangat Tinggi': { color: '#FF6600', text: '#1f2937', rank: 4 }, Tinggi: { color: '#FFFF00', text: '#1f2937', rank: 3 }, Moderat: { color: '#CCFFFF', text: '#1f2937', rank: 2 }, Rendah: { color: '#99FF66', text: '#1f2937', rank: 1 } },
  efektivitas: ['Tidak Efektif', 'Kurang Efektif', 'Sebagian Efektif', 'Efektif', 'Sangat Efektif'],
  keputusan: ['Ambil Risiko', 'Tolak Risiko'],
  frekuensi: ['Harian', 'Mingguan', 'Bulanan', 'Triwulanan', 'Semesteran', 'Tahunan'],
  statusPerlakuan: { BP: 'BP = perlakuan belum diterapkan', BS: 'BS = perlakuan risiko diterapkan sebagian', PS: 'PS = perlakuan risiko diterapkan seluruhnya' },
};
const RISIKO_SNAPSHOT = {
 "year": 2026,
 "unit": "UP3 Masohi",
 "unitLong": "Unit Pelaksana Pelayanan Pelanggan Masohi",
 "kota": "Masohi",
 "company": "PT PLN (Persero) Unit Pelaksana Pelayanan Pelanggan Masohi",
 "source": "Profil_Resiko_UP3_Masohi_dan_KR_Rev_2026.xlsx · PROFIL RISIKO UP3 MASOHI TAHUN 2026 (12 Juni 2026) · Pemantauan KRI periode Mei 2026",
 "tanggal": "2026-06-12",
 "disampaikanOleh": "Assistant Manager Perencanaan",
 "ttd": {
  "setuju": {
   "jabatan": "Manager",
   "jabatanProfil": "Manager (Risk Leader)",
   "nama": "YOHANES BERCHMAN WAWAN DWI P."
  },
  "susun": {
   "jabatan": "Asman Perencanaan",
   "jabatanProfil": "Ketua Tim Manajemen Risiko (Perwakilan Risk Champion)",
   "nama": "FUAD ARDIANSYAH"
  }
 },
 "konteks": {
  "internalPrev": [
   "Fokus Manajemen UIW Maluku dan Maluku Utara pada 3 tema strategis (Peningkatan Revenue, Penurunan BPP dan Peningkatan Pelayanan Prima)",
   "Proyek-proyek masih ada potensi keterlambatan, baik jangka pendek (yg direncanakan operasi tahun 2024), maupun jangka panjang (operasi > 2024).",
   "Keterlambatan pengajuan dan penerbitan SLO jaringan distribusi tegangan menengah Lisdes dan Non Lisdes",
   "Kondisi sistem yang masih belum secara keseluruhan memenuhi reserve margin N-1.",
   "Adanya Peraturan Direksi nomor 0071.P/DIR/2021 tentang Pedoman Umum Manajemen Terintegrasi PT PLN (Persero)",
   "Perubahan aturan usia pensiun pegawai HCMS dari 45 tahun menjadi 56 tahun."
  ],
  "eksternalPrev": [
   "Kurs USD & EURO masih berpotensi fluktuatif.",
   "Kenaikan harga Bahan Bakar Minyak",
   "Perpres nomor 14 tahun 2017 terkait Program pemerintah perihal percepatan pembangunan infrastruktur ketenagalistrikan masih berjalan",
   "Kebijakan dari Kementrian ESDM, surat No.3274/21DJL.2/2019 tanggal 19 desember 2019 perihal Rencana Aksi dan Investasi Pemenuhan RE 100% Tahun 2020",
   "Pembebasan ROW 3 meter sebagian masyarakat meminta ganti rugi."
  ],
  "internal": [
   "Fokus Manajemen UIW Maluku dan Maluku Utara tetap pada 3 sasaran strategis 2026 (Meningkatkan Pendapatan, Optimalisasi Biaya Pokok Penyediaan, Perbaikan Cashflow/Pengamanan Pendapatan)",
   "Adanya Restrukturisasi PLN Holding-Sub Holding yang masih akan berlanjut di 2026",
   "Proyek-proyek masih ada potensi keterlambatan, baik jangka pendek (yg direncanakan operasi tahun 2026), maupun jangka panjang.",
   "Data aset SPD rusak berat untuk diproses usulan ke ATTB.",
   "Program Customer Experience melalui PLN Mobile untuk layanan pelanggan PLN.",
   "Adanya Peraturan Direksi nomor 0071.P/DIR/2021 tentang Pedoman Umum Manajemen Terintegrasi PT PLN (Persero)",
   "Penetrasi EBT di UIW MMU yang masih rendah di tahun 2026",
   "Program pengoperasian 97 PLTD LISDES masih berjalan di tahun 2026"
  ],
  "eksternal": [
   "Kurs USD & EURO masih berpotensi fluktuatif.",
   "Kenaikan harga Bahan Bakar Minyak",
   "Perpres nomor 14 tahun 2017 terkait Program pemerintah perihal percepatan pembangunan infrastruktur ketenagalistrikan masih berjalan",
   "Kebijakan dari Kementrian ESDM, surat No.3274/21DJL.2/2019 tanggal 19 desember 2019 perihal Rencana Aksi dan Investasi Pemenuhan RE 100% Tahun 2020",
   "Pembebasan ROW 3 meter sebagian masyarakat meminta ganti rugi.",
   "Asumsi Pertumbuhan ekonomi sebesar 5,3%",
   "Kondisi perekonomian global dan ancaman terjadinya resesi ekonomi dunia."
  ],
  "sasaranStrategis": [
   "Meningkatkan Pendapatan",
   "Optimalisasi Biaya Pokok Penyediaan",
   "Perbaikan Cashflow/Pengamanan Pendapatan"
  ],
  "rincianSasaran": [
   {
    "uraian": "Peningkatan Penjualan Tenaga Listrik sebesar 19,3 GWh hingga Desember 2026 melalui penambahan pelanggan TR/TM/TT, optimalisasi pemakaian pelanggan eksisting, dan pengembangan EBT untuk pelanggan industri",
    "target": "19,3 GWh"
   },
   {
    "uraian": "Pencapaian SAIDI sebesar 149,42 Menit/Pelanggan s.d Desember 2026 dengan cara penambahan switch jaringan, optimalisasi SOP penanganan gangguan, dan percepatan pemulihan gangguan",
    "target": "149,42 Menit/Pelanggan"
   },
   {
    "uraian": "Pencapaian SAIFI sebesar 2,87 Kali/Pelanggan s.d Desember 2026 dengan cara pemeliharaan jaringan secara terpadu dan optimalisasi proteksi jaringan",
    "target": "2,87 Kali/Pelanggan"
   },
   {
    "uraian": "Penurunan Susut jaringan Tanpa E-Min sebesar 6,92% pada Desember 2026 melalui program penurunan susut teknis dan non teknis",
    "target": "6,92%"
   },
   {
    "uraian": "Penurunan feedback rating negatif PLN Mobile Gangguan sebesar 4 kali pada Desember 2026 melalui percepatan Response Time Gangguan dan peningkatan kualitas layanan Yantek",
    "target": "4 kali"
   },
   {
    "uraian": "Peningkatan Jumlah Kali Transaksi Keuangan sebesar 75.930 ribu kali transaksi s.d Desember 2026 melalui percepatan Awareness PLN Mobile ke pelanggan",
    "target": "75.930 ribu kali"
   },
   {
    "uraian": "Pencapaian Response Time atas Gangguan sebesar 30,00 Menit melalui penyelesaian gangguan 100% s.d Desember 2026 dalam range waktu yang ditentukan",
    "target": "30,00 menit"
   },
   {
    "uraian": "Penambahan Jumlah Pelanggan sebesar 4.000 pelanggan hingga Desember 2026 dengan Monitoring berkala data penyambungan pelanggan",
    "target": "4.000 pelanggan"
   },
   {
    "uraian": "Percepatan Daya Tersambung Pelanggan sebesar 18,6 MVA hingga Desember 2026 dengan Monitoring berkala data penyambungan pelanggan",
    "target": "18,6 MVA"
   }
  ],
  "stakeholder": [
   {
    "nama": "General Manager",
    "kaitan": "Unit Induk dan Pembuat Kebijakan"
   },
   {
    "nama": "Manajer UP3",
    "kaitan": "Penanggung jawab NKO UP3 Ternate"
   },
   {
    "nama": "Assistant Manager Pembangkitan",
    "kaitan": "Penanggung jawab kegiatan bidang Pembangkitan"
   },
   {
    "nama": "Assistant Manager Jaringan dan Konstruksi",
    "kaitan": "Penanggung jawab kegiatan bidang Distribusi"
   },
   {
    "nama": "Assistant Manager Pemasaran dan Pelayanan Pelanggan",
    "kaitan": "Penanggung jawab kegiatan bidang Niaga dan pemasaran"
   },
   {
    "nama": "Assistant Manager Perencanaan",
    "kaitan": "Penanggung jawab kegiatan bidang Perencanaan"
   },
   {
    "nama": "Assistant Manager Keuangan dan Umum",
    "kaitan": "Penanggung jawab kegiatan bidang Keuangan, bidang SDM & Umum"
   },
   {
    "nama": "Assistant Manager Transaksi Energi Listrik",
    "kaitan": "Penanggung jawab kegiatan bidang Transaksi Energi"
   },
   {
    "nama": "Team Leader Pelaksana Pengadaan",
    "kaitan": "Penanggung jawab kegiatan bidang K3L Keamanan"
   },
   {
    "nama": "Team Leader Pelaksana K3L Keamanan",
    "kaitan": "Penanggung jawab kegiatan bidang Pengadaan"
   },
   {
    "nama": "SPI, BPK",
    "kaitan": "Badan Auditor Internal Eksternal"
   },
   {
    "nama": "Pemerintah Provinsi dan Daerah",
    "kaitan": "Regulator kebijakan daerah"
   },
   {
    "nama": "TNI & POLRI",
    "kaitan": "Pengayom Keamanan Masyarakat"
   },
   {
    "nama": "Mitra Kerja & Kontraktor",
    "kaitan": "Pelaksana pekerjaan"
   },
   {
    "nama": "Pelanggan",
    "kaitan": "Penerima layanan / produk"
   },
   {
    "nama": "Masyarakat / LSM",
    "kaitan": "Penerima layanan / produk"
   }
  ],
  "kebutuhan": [
   {
    "nama": "Unit Induk Wilayah",
    "kepentingan": "Kontrak Manajemen",
    "harapan": "Pencapaian SLA Unit Induk"
   },
   {
    "nama": "Pegawai",
    "kepentingan": "-Kompensasi & Benefit;\n- Lingkungan kerja;\n- APD;\n- Waktu Kerja;\n- Peningkatan Kompetensi;\n- Pengembangan Karier;\n- Kapasitas & Kapabilitas",
    "harapan": "- Peningkatan Kompetensi;\n- Keselamatan, Kesehatan, Keamanan di tempat kerja;\n- APD diberikan secara cuma - cuma;\n- Jam kerja sesuai dengan peraturan yang berlaku;\n- Adanya Job Posting secara berkala;\n- Job desc sesuai"
   },
   {
    "nama": "SPI, BPK",
    "kepentingan": "Pengawasan atau Evaluasi Kinerja Unit",
    "harapan": "Kepatuhan terhadap Peraturan Direksi"
   },
   {
    "nama": "Pemerintah Provinsi dan Daerah",
    "kepentingan": "- Pemenuhan Regulasi;\n- Program Listrik Pedesaan/Elektrifikasi;\n- Program Konversi Diesel ke EBT",
    "harapan": "- Kepatuhan peraturan perundang-undangan;\n- Partisipasi & Kontribusi perusahaan terhadap rasio konversi diesel ke EBT serta Elektrifikasi pada Pedesaan yang belum teraliri listrik dari PLN"
   },
   {
    "nama": "TNI & POLRI",
    "kepentingan": "Keamanan",
    "harapan": "Terciptanya keselamatan dan keamanan di tempat kerja"
   },
   {
    "nama": "Mitra Kerja & Kontraktor",
    "kepentingan": "- Perjanjian & Kontrak Kerjasama\n- Pembayaran\n- Area Kerja\n- Komunikasi\n- Penilaian Kinerja Mitra Kerja",
    "harapan": "- Perjanjian dan Kontrak Kerjasama lengkap dan jelas;\n- Pembayaran tepat waktu\n- Keselamatan, Kesehatan, Keamanan di tempat kerja;\n- Kemudahan dalam koordinasi pekerjaan;\n- Penilaian Kinerja yang obyektif"
   },
   {
    "nama": "Pelanggan",
    "kepentingan": "Mutu dan Keselamatan Instalasi",
    "harapan": "Tidak adanya kecelakaan kerja dan kebakaran pada saat instalasi listrik"
   },
   {
    "nama": "Masyarakat / LSM",
    "kepentingan": "CSR atau TJSL",
    "harapan": "Perusahaan dapat berkontribusi terhadap kinerja sosial/CSR & pelayanan penyaluran listrik secara maksimal bagi masyarakat sekitar"
   }
  ],
  "referensi": [
   "DRUPTL 2026-2035",
   "RJP 2026-2030",
   "RKAP 2026",
   "KONTRAK MANAJEMEN UP3 MASOHI 2026",
   "KINERJA S.D APRIL 2026",
   "LKAI & LKAO 2026"
  ],
  "isuPenting": [
   "Fokus Manajemen UIW Maluku dan Maluku Utara tetap pada 3 sasaran strategis 2024 (Meningkatkan Pendapatan, Optimalisasi Biaya Pokok Penyediaan, Perbaikan Cashflow/Pengamanan Pendapatan)",
   "Adanya Restrukturisasi PLN Holding-Sub Holding yang masih akan berlanjut di 2024"
  ]
 },
 "kriteria": {
  "kemungkinan": [
   {
    "kode": "E",
    "label": "Sangat Besar",
    "prob": "> 80% - 100%",
    "desc": "Hampir dapat dipastikan\nakan terjadi"
   },
   {
    "kode": "D",
    "label": "Besar",
    "prob": "> 60% - 80%",
    "desc": "Kemungkinan besar akan terjadi"
   },
   {
    "kode": "C",
    "label": "Sedang",
    "prob": "> 40% - 60%",
    "desc": "Kemungkinan sama antara akan terjadi dan tidak terjadi."
   },
   {
    "kode": "B",
    "label": "Kecil",
    "prob": "> 20% - 40%",
    "desc": "Kemungkinan kecil akan terjadi"
   },
   {
    "kode": "A",
    "label": "Sangat Kecil",
    "prob": "0% - 20%",
    "desc": "Hampir dapat dipastikan\ntidak akan terjadi"
   }
  ],
  "dampak": [
   {
    "kategori": "KEPEMIMPINAN",
    "rows": [
     {
      "param": "a. SDM",
      "cells": [
       "Keluhan pegawai secara individu",
       "Ketidakpuasan sekelompok pegawai",
       "Protes pegawai yang melibatkan Serikat Pekerja.",
       "Demo pegawai dengan pemogokan terbatas",
       "Terjadi mogok kerja dalam skala luas"
      ]
     },
     {
      "param": "b. Insiden",
      "cells": [
       "Insiden memerlukan penanganan oleh atasan langsung.",
       "Insiden memerlukan penanganan oleh pihak manajemen (internal)",
       "Insiden memerlukan penyelidikan oleh pihak independen (eksternal)",
       "Insiden membutuhkan penjelasan ke pihak berwajib/ Pemerintah",
       "Insiden menimbulkan permasalahan hukum."
      ]
     },
     {
      "param": "c. Citra / Reputasi",
      "cells": [
       "Dampak tidak berarti, tidak menimbulkan gangguan operasional permanen.",
       "Dampak minimum berupa komplain atau ketidakpuasan, tidak mengganggu operasional bisnis.",
       "Komplain, ketidakpuasan, demonstrasi dan sorotan media memicu tanggapan stakeholder, operasional bisnis terganggu.",
       "Sorotan media yang luas di daerah, memicu tanggapan pemerintah, operasional bisnis terhenti beberapa saat, diperlukan penanganan segera.",
       "Sorotan secara nasional, dibutuhkan kebijakan khusus pemerintah, ancaman terhadap bisnis jangka panjang."
      ]
     },
     {
      "param": "d. Fraud (Kecurangan)",
      "cells": [
       "TIDAK DITOLELIR",
       "TIDAK DITOLELIR",
       "TIDAK DITOLELIR",
       "TIDAK DITOLELIR",
       "TIDAK DITOLELIR"
      ]
     }
    ]
   },
   {
    "kategori": "PROSES BISNIS INTERNAL",
    "rows": [
     {
      "param": "a. K-3 / Critical Asset",
      "cells": [
       "Kerusakan critical asset hanya membutuhkan perbaikan minor",
       "Kerusakan critical asset membutuhkan perbaikan hingga 1 hari",
       "Kerusakan critical asset membutuhkan perbaikan hingga 1 bulan",
       "Kerusakan critical asset membutuhkan perbaikan 1-6 bulan",
       "Kerusakan critical asset membutuhkan perbaikan > 6 bulan, atau penggantian"
      ]
     },
     {
      "param": "b. K-3 / Keselamatan Aset",
      "cells": [
       "Kerusakan aset ringan.",
       "Kerusakan aset ringan.",
       "Kerusakan aset sedang,",
       "Aset rusak berat (perlu perbaikan).",
       "Aset rusak berat (tidak dapat digunakan lagi)."
      ]
     },
     {
      "param": "c. K-3 / Keselamatan Jiwa",
      "cells": [
       "TIDAK DITOLELIR",
       "TIDAK DITOLELIR",
       "TIDAK DITOLELIR",
       "TIDAK DITOLELIR",
       "TIDAK DITOLELIR"
      ]
     },
     {
      "param": "d. Lingkungan",
      "cells": [
       "Tidak ada teguran dari KLH\nTerjadi pencemaran lingkungan namun masih dalam ambang batas KLH dan dampak terhadap lingkungan dapat diatasi segera",
       "Teguran dari KLH\nTerjadi pencemaran lingkungan namun masih dalam ambang batas KLH dan dampak terhadap lingkungan dapat diatasi < 1 bulan",
       "Peringatan dari KLH\nTerjadi pencemaran lingkungan di luar ambang batas KLH dan dampak terhadap lingkungan dapat diatasi (>1 bulan)",
       "Denda dari KLH\nTerjadi pencemaran lingkungan di luar ambang batas KLH dan dampak lingkungan bersifat permanen, tidak dapat diatasi segera",
       "Penutupan lokasi, atau pemidanaan oleh KLH\nTerjadi pencemaran lingkungan di luar ambang batas KLH dan dampak lingkungan bersifat permanen, tidak dapat diatasi"
      ]
     },
     {
      "param": "e. Kelangsungan Usaha",
      "cells": [
       "Kegiatan perusahaan tidak terganggu .",
       "Kegiatan perusahaan terganggu pada 1 unit, tidak mempengaruhi pelayanan",
       "Kegiatan perusahaan terganggu secara terbatas dalam 1 unit, dan mempengaruhi pelayanan",
       "Kegiatan perusahaan terganggu pada beberapa unit",
       "Kegiatan perusahaan terganggu secara luas (nasional)."
      ]
     },
     {
      "param": "f. Tuntutan Hukum Pihak Ketiga",
      "cells": [
       "Penyelesaian Tuntutan dilakukan melalui musyawarah.",
       "Penyelesaian Tuntutan dilakukan melalui musyawarah, dengan peran mediator.",
       "Penyelesaian Tuntutan dilakukan melalui alternatif penyelesaian sengketa.",
       "Penyelesaian Tuntutan dilakukan melalui proses peradilan, mulai dari Pengadilan Negeri, Banding Pengadilan Tinggi, dan Kasasi Mahkamah Agung RI",
       "Penyelesaian Tuntutan dilakukan melalui proses Peninjauan Kembali Mahkamah Agung RI."
      ]
     },
     {
      "param": "g. Pencapaian Kinerja Operasional (untuk Kinerja Finansial mengacu pada Kategori Keuangan dan Pasar)",
      "cells": [
       "Deviasi thdp target :\n < 0.5%",
       "Deviasi thdp target :\n 0.5% - 2.5%",
       "Deviasi thdp target :\n 2.5% - 5%",
       "Deviasi thdp target :\n 5% - 10%",
       "Deviasi terhadap target :\n >10%"
      ]
     }
    ]
   },
   {
    "kategori": "PRODUK & LAYANAN",
    "rows": [
     {
      "param": "a. Luasan Area/Sistem Padam",
      "cells": [
       "Cakupan pada beberapa penyulang pada satu waktu",
       "Cakupan\npemadaman 1 Gardu Induk atau sistem kecil",
       "Cakupan beberapa Gardu Induk atau sistem sedang pada satu waktu",
       "Cakupan pada 1 sub-sistem besar pada satu waktu",
       "Cakupan pada 1 Sistem besar pada satu waktu / blackout sistem"
      ]
     },
     {
      "param": "b. Keluhan Pelanggan",
      "cells": [
       "Keluhan pelanggan ke contact center",
       "Keluhan pelanggan dengan mendatangi kantor PLN secara langsung",
       "Keluhan pelanggan melalui surat pembaca/ media sosial",
       "Keluhan pelanggan disorot oleh media nasional/ tuntutan hukum oleh pelanggan secara individu",
       "Demonstrasi oleh pelanggan/ class action oleh sekelompok pelanggan"
      ]
     }
    ]
   },
   {
    "kategori": "KEUANGAN & PASAR",
    "rows": [
     {
      "param": "Opportunity Profit/Loss (dalam persen)",
      "cells": [
       "<0,1% dari pendapatan Perusahaan satu tahun",
       "0,1% - 0,5% dari pendapatan Perusahaan satu tahun",
       "0,5% - 1% dari pendapatan Perusahaan satu tahun",
       "1% - 2% dari pendapatan Perusahaan satu tahun",
       ">2% dari pendapatan Perusahaan satu tahun"
      ]
     },
     {
      "param": "Opportunity Profit/Loss Tingkat Korporat (dalam Rupiah)",
      "cells": [
       "< Rp345 Miliar",
       "Rp345 Miliar - Rp1,73 Triliun",
       "Rp1,73 Triliun - Rp, Triliun",
       "Rp3,45 Triliun - Rp6,91 Triliun",
       "> Rp6,91 Triliun"
      ]
     }
    ]
   }
  ],
  "kontrol": [
   {
    "poin": "7 - 12",
    "desc": "Belum ada kontrol, rancangan kontrol kurang memadai, tidak terdokumentasi, dan tidak dilaksanakan.\nPoin terbaik (skor: 7), belum ada kontrol. Poin terburuk (skor: 12), rancangan kontrol kurang memadai, dan tidak tersistem & terdokumentasikan dan tidak dilaksanakan.",
    "label": "Tidak Efektif",
    "kode": "TE",
    "skor": 1
   },
   {
    "poin": "6",
    "desc": "Desain kontrol kurang memadai, sebagian terdokumentasi dan tersosialisasi, ada yang dilaksanakan. Sistematisasi dan implementasinya memerlukan banyak perbaikan",
    "label": "Kurang Efektif",
    "kode": "LE",
    "skor": 0.75
   },
   {
    "poin": "5",
    "desc": "Desain kontrol kurang memadai, sebagian terdokumentasi dan tersosialisasi, serta sebagian dilaksanakan (tidak sepenuhnya). Sistematisasi dan implementasi perlu perbaikan.",
    "label": "Sebagian Efektif",
    "kode": "PE",
    "skor": 0.5
   },
   {
    "poin": "4",
    "desc": "Desain kontrol cukup memadai, terdokumentasi dan terinternalisasi, serta sebagian dilaksanakan (tidak sepenuhnya). Sistematisasi dan implementasi perlu sedikit perbaikan.",
    "label": "Efektif",
    "kode": "E",
    "skor": 0.25
   },
   {
    "poin": "3",
    "desc": "Kontrol telah dirancang secara memadai*, terdokumentasi dan terinternalisasi dengan baik, serta konsisten dilaksanakan.\n*Desain kontrol memadai artinya kontrol relevan dan berdampak langsung terhadap penyebab/dampak Risiko",
    "label": "Very Effective",
    "kode": "VE",
    "skor": 0.1
   }
  ]
 },
 "risks": [
  {
   "id": "UP3MSH.26.S.6.2-.001",
   "kode": "001",
   "sasaran": "Penjualan Tenaga Listrik",
   "subSasaran": "Penjualan Tenaga Listrik GWh",
   "sumber": "Internal: Materials, Money, Method\n\nEksternal: Economical",
   "deskripsi": "Pelayanan Pelanggan Intensifikasi dan Ekstensifikasi tertunda",
   "jenis": "Risiko",
   "pemilik": "R : TL SAR, TL TE\nA : AMN SAR, AMN TE\nS : MULP\nC : AMN REN\nI : MUP3",
   "taksonomi": "S.6.2 - Business Sustainability - Risiko Pertumbuhan Konsumsi Energi Listrik",
   "keterangan": "",
   "penyebab": "Internal:\nP1. Anggaran tambah daya dan penyambungan pelanggan baru tidak tersedia\nP2. Material Tambah Daya dan penyambungan tidak Tersedia\n\nEksternal\nP3. Daya beli masyarakat berkurang\nP4. Petumbuhan ekonomi tidak signifikan",
   "dampak": "Keuangan & Pasar\nD1. Opportunity Loss\n1% - 2% dari pendapatan Perusahaan satu tahun",
   "inheren": {
    "k": "Sedang",
    "d": "Signifikan",
    "pertimbangan": "Tingkat Kemungkinan:\nPenjualan tenaga listrik di UP3 Ternate sangat ditentukan oleh kondisi cuaca dan keberlangsungan bisnis atau usaha pelanggan TM.\n\nTingkat Dampak:\nPotensi kehilangan pendapatan Penjualan cukup signifikan ±5% dari RKAP"
   },
   "kontrol": "Kontrol penyebab:\n1. Kebijakan Inventarisasi Material (P1)\n2. Program-Program Pemasaran (P2)\n3. Potensi penambahan pelanggan reguler dan Prioritas (P3)\n\nKontrol Dampak:\nN/A",
   "efektivitas": "Kurang Efektif",
   "residu": {
    "k": "Sedang",
    "d": "Medium",
    "pertimbangan": "Tingkat Kemungkinan:\nPenjualan tenaga listrik di Maluku dan Maluku Utara sangat ditentukan oleh Pemakaian Antam, kondisi cuaca dan keberlangsungan bisnis atau usaha pelanggan TM.\n\nTingkat Dampak:\nPotensi kehilangan pendapatan Penjualan cukup signifikan ±5% dari RKAP"
   },
   "peluang": "Menyelamatkan potensi deviasi negatif capaian target sebesar 1% - 2%",
   "keputusan": "Ambil Risiko",
   "strategi": "Kontrol eksisting dipertahankan",
   "perlakuan": "Mitigasi penyebab:\n1. Monitoring Kebutuhan Material (P1)\n2. Monitoring dan Evaluasi Program Pemasaran (P2)\n3. Monitoring Pemakaian Pelanggan TT dan TM (P3)\n\nMitigasi Dampak:",
   "pic": "AMN NPS",
   "sumberDaya": "AI PEMASARAN",
   "targetWaktu": "31 Desember 2026",
   "media": "Pemantauan langsung/via aplikasi AP2T",
   "frekuensi": "Bulanan",
   "target": {
    "k": "Sedang",
    "d": "Minor",
    "pertimbangan": "Tingkat Kemungkinan:\nKinerja penjualan secara bulanan maupun kumulatif tercapai pada semester I 2024\n\nTingkat Dampak:\nPertumbuhan penjualan di atas rata2 5% per tahun"
   },
   "kri": {
    "nama": "Penjualan Tenaga Listrik GWh",
    "target": "19,3 GWh",
    "bawah": "18,335 GWh",
    "atas": "20,265 GWh",
    "parameter": "GWh",
    "kpi": "1",
    "tindakLanjut": "N/A",
    "uraianTL": "N/A"
   },
   "ringkasan": "Risiko yang menyebabkan tidak tercapainya sub sasaran Penjualan Tenaga Listrik GWh\nDampak Risiko :Keuangan & Pasar\nD1. Opportunity Loss\n1% - 2% dari pendapatan Perusahaan satu tahun",
   "perlakuanItems": [
    "1. Monitoring Kebutuhan Material (P1)",
    "2. Monitoring dan Evaluasi Program Pemasaran (P2)",
    "3. Monitoring Pemakaian Pelanggan TT dan TM (P3)"
   ]
  },
  {
   "id": "UP3MSH.26.O.6.2-.002",
   "kode": "002",
   "sasaran": "Keandalan Sistem",
   "subSasaran": "Penurunan SAIDI",
   "sumber": "Internal :\nmethod (pola pemeliharaan kurang efektif)\n\nEksternal :\n Social (kepuasan pelanggan menurun)",
   "deskripsi": "Lamanya durasi recovery gangguan",
   "jenis": "Risiko",
   "pemilik": "R : TL TEK, TL HAR, TL OPS\nA : AMN JARKONS\nS : MULP\nC : AMN REN\nI : MUP3",
   "taksonomi": "O.6.2 - Distribusi - Risiko Keandalan Jaringan Distribusi",
   "keterangan": "",
   "penyebab": "Internal :\nP1. titik gangguan sulit ditemukan\nP2. Keterbatasan dalam lokalisir gangguan menggunakan peralatan pemutus\nP3. Gangguan permanen yang tidak terlihat secara visual (isolator bocor, dll)\nP4. Radio komunikasi belum menjangkau lokasi gangguan\nP5. Belum semua pemutus terintegrasi dengan SCADA\nP6. Pemelirahaan SCADA dan perangkatnya kurang optimal\n\nEksternal :\nP7. Daerah gangguan blankspot sinyal komunikasi\nP8. Medan tidak bisa dilalui kendaraan\nP9. Cuaca Buruk\nP10. Bencana Alam",
   "dampak": "Produk dan Layanan :\nD1. kWH tidak tersalur (ENS) tinggi\nD2. Pendapatan menurun\nD3. Citra perusahaan buruk\n\nPelanggan\nD4. Lama pelanggan padam\nD5. Kepuasan pelanggan menurun\nD6. Keluhan Pelanggan\nD7. Demo masyarakat",
   "inheren": {
    "k": "Besar",
    "d": "Signifikan",
    "pertimbangan": "Tingkat kemungkinan :\ndurasi lamanya pemadaman akibat gangguan\n\nTingkat dampak :\n1. Energi yang tidak tersalurkan\n2. Recovery time lama"
   },
   "kontrol": "Kontrol Penyebab :\n1. Pemasangan fault indikator (P1, P2, P3)\n2. Pemasangan repeater komunikasi (P4)\n3. Penambahan key point SCADA (P5)\n4. Pemeliharaan SCADA (P6)\n\nKontrol Dampak :\n1. Optimalisasi kinerja Tim PDKB (D1,D2,D4)\n2. Pemanfaatan CC 123 dan PLN Mobile (D3,D5,D6,D7)",
   "efektivitas": "Efektif",
   "residu": {
    "k": "Kecil",
    "d": "Medium",
    "pertimbangan": "Tingkat kemungkinan :\ndurasi lamanya pemadaman akibat gangguan menurun\n\nTingkat dampak :\n1. Energi yang tidak tersalurkan\n2. Recovery time lama"
   },
   "peluang": "- ENS turun\n- kepuasan pelanggan meningkat",
   "keputusan": "Ambil Risiko",
   "strategi": "Pertahankan Kontrol Eksisting",
   "perlakuan": "Mitigasi Penyebab:\n1. Pengadaan peralatan penunjang (P2,P2,P3)\n2. Pemasangan repeater pada daerah blankspot komunikasi (P4)\n3. Pemeliharaan SCADA (P5,P6)\n\nMitigasi Dampak:\n1. Optimalisasi kinerja Tim PDKB (D1,D2,D4)\n2. Pemanfaatan program outage management (D3,D5,D6,D7)",
   "pic": "AMN JAR & KONS",
   "sumberDaya": "AI DIST KEHANDALAN\nAO DISTRIBUSI",
   "targetWaktu": "31 Desember 2026",
   "media": "APKT",
   "frekuensi": "Bulanan",
   "target": {
    "k": "Sedang",
    "d": "Minor",
    "pertimbangan": "Tingkat Kemungkinan:\nDurasi pemdaman menurun (sesuai target KPI)\n\nTingkat Dampak:\nKepuasan pelanggan meningkat"
   },
   "kri": {
    "nama": "Penurunan SAIDI",
    "target": "149,42 Menit/Pelanggan",
    "bawah": "141,949 Menit/Pelanggan",
    "atas": "156,891 Menit/Pelanggan",
    "parameter": "menit/pelanggan",
    "kpi": "3a",
    "tindakLanjut": "Preventif\nOptimalisasi kinerja PDKB\n\nResponsif\noptimalisasi program outage management",
    "uraianTL": "ADA"
   },
   "ringkasan": "Risiko yang menyebabkan tidak tercapainya sub sasaran Penurunan SAIDI\nDampak Risiko :Produk dan Layanan :\nD1. kWH tidak tersalur (ENS) tinggi\nD2. Pendapatan menurun\nD3. Citra perusahaan buruk\n\nPelanggan\nD4. Lama pelanggan padam\nD5. Kepuasan pelanggan menurun\nD6. Keluhan Pelanggan\nD7. Demo masyarakat",
   "perlakuanItems": [
    "1. Pengadaan peralatan penunjang (P1,P2,P3)",
    "2. Pemasangan repeater pada daerah blankspot komunikasi (P4)",
    "3. Pemeliharaan SCADA (P5,P6)",
    "4. Optimalisasi kinerja Tim PDKB (D1,D2,D4)",
    "5. Pemanfaatan program outage management (D3,D5,D6,D7)"
   ]
  },
  {
   "id": "UP3MSH.26.O.6.2-.003",
   "kode": "003",
   "sasaran": "Keandalan Sistem",
   "subSasaran": "Penurunan SAIFI",
   "sumber": "Internal :\nmethod (pola pemeliharaan kurang efektif)\n\nEksternal :\n Social (kepuasan pelanggan menurun)",
   "deskripsi": "Frekuensi padam meningkat akibat gangguan",
   "jenis": "Risiko",
   "pemilik": "R : TL TEK, TL HAR, TL OPS\nA : AMN JARKONS\nS : MULP\nC : AMN REN\nI : MUP3",
   "taksonomi": "O.6.2 - Distribusi - Risiko Keandalan Jaringan Distribusi",
   "keterangan": "",
   "penyebab": "Internal :\nP1. Tingginya gangguan sesaat pada jaringan distribusi\nP2. kurang optimal dalam inpeksi dan pemeliharaan jaringan\nP3. Gangguan karena pohon tinggi\nP4. Material jaringan distribusi yang sudah tua\n\neksternal :\nP5. Bencana Alam\nP6. Pemilik pohon/tanaman tidak mengizinkan untuk pangkas pohon\nP7. Gangguan karena hewan tinggi",
   "dampak": "Produk dan Layanan :\nD1. Kerusakan peralatan\nD2. Blackout Sistem\nD3. kWH tidak tersalur (ENS) tinggi\nD4. Pendapatan menurun\nD5. Citra perusahaan buruk\n\nPelanggan :\nD6. Tingkat Mutu Pelayanan Rendah\nD7. Keluhan Pelanggan\nD8. Demo masyarakat",
   "inheren": {
    "k": "Besar",
    "d": "Signifikan",
    "pertimbangan": "Tingkat kemungkinan :\ndurasi lamanya pemadaman akibat gangguan\n\nTingkat dampak :\n1. Energi yang tidak tersalurkan\n2. banyaknya pengaduan gangguan"
   },
   "kontrol": "Kontrol Penyebab :\n1. Optimalisasi Inspeksi dan tindak lanjutnya (P1,P2,P4,P6)\n2. Pembenahan konstruksi Jaringan (P5,\n3. Program Penyulang Bebas Pohon(P3,P6)\n4. Pemasangan Tekep Isolator (P7)\n\nKontrol Dampak :\n1. Optimalisasi Pemeliharaan Jaringan (D1,D2,D3,D4)\n2. Pemanfaatan media dan PLN Mobile untuk info pemadaman (D5,D6,D7,D8)",
   "efektivitas": "Efektif",
   "residu": {
    "k": "Kecil",
    "d": "Medium",
    "pertimbangan": "Tingkat kemungkinan :\nkali gangguan meningkat\n\nTingkat dampak :\n1. Energi yang tidak tersalurkan\n2. banyaknya pengaduan gangguan"
   },
   "peluang": "- kali gangguan turun\n- kepuasan pelanggan meningkat",
   "keputusan": "Ambil Risiko",
   "strategi": "Pertahankan Kontrol Eksisting",
   "perlakuan": "Mitigasi Penyebab:\n1. optimalisasi pemeliharaan 5 Sempurna (P1,P2,P2,P3,P4,P5,P6,P7)\n\nMitigasi Dampak:\n1. Pemanfaatan program outage management (D1,D2,D3,D4,D5,D5,D6,D7,D8)",
   "pic": "AMN JAR & KONS",
   "sumberDaya": "AI DIST KEHANDALAN\nAO DISTRIBUSI",
   "targetWaktu": "31 Desember 2026",
   "media": "APKT",
   "frekuensi": "Bulanan",
   "target": {
    "k": "Sedang",
    "d": "Minor",
    "pertimbangan": "Tingkat Kemungkinan:\npadam akibat gangguan menurun (sesuai target KPI)\n\nTingkat Dampak:\nKepuasan pelanggan meningkat"
   },
   "kri": {
    "nama": "Penurunan SAIFI",
    "target": "2,87 Kali/Pelanggan",
    "bawah": "2,727 Kali/Pelanggan",
    "atas": "3,014 Kali/Pelanggan",
    "parameter": "kali/pelanggan",
    "kpi": "3b",
    "tindakLanjut": "Preventif\nMelakukan pola pemeliharaan 5 Sempurna (sempurna inpeksi, ROW, material, peralatan dan proteksi)\n\nResponsif\noptimalisasi program outage management",
    "uraianTL": "ADA"
   },
   "ringkasan": "Risiko yang menyebabkan tidak tercapainya sub sasaran Penurunan SAIFI\nDampak Risiko :Produk dan Layanan :\nD1. Kerusakan peralatan\nD2. Blackout Sistem\nD3. kWH tidak tersalur (ENS) tinggi\nD4. Pendapatan menurun\nD5. Citra perusahaan buruk\n\nPelanggan :\nD6. Tingkat Mutu Pelayanan Rendah\nD7. Keluhan Pelanggan\nD8. Demo masyarakat",
   "perlakuanItems": [
    "1. optimalisasi pemeliharaan 5 Sempurna",
    "2. Pemanfaatan program outage management",
    "1. Melakukan perbaikan jaringan sesuai anggran (P1)",
    "2. Melakukan Inspeksi menggunakan peralatan pendukung serta melakukan tindak lanjut hasil inspeksi (P2,P3,P5)",
    "3. Melakukan sosialisasi/ edukasi dampak bahaya listrik bagi masyarakat (P4)",
    "4. Melaksanakan program outage management (D1,D2)"
   ]
  },
  {
   "id": "UP3MSH.26.O.6.3-.004",
   "kode": "004",
   "sasaran": "Efisiensi Jaringan",
   "subSasaran": "Penurunan SUSUT",
   "sumber": "Internal :\nMan (Pencurian, Sabotase)\nMaterial (Ketidaksesuai Miti)\n\nEksternal :\nPerostiwa Alam",
   "deskripsi": "Potensi kehilangan kWH",
   "jenis": "Risiko",
   "pemilik": "R : TL TE, TL HARMET\nA : AMN TE\nS : MULP\nC : AMN REN, AMN JARKONS\nI : MUP3",
   "taksonomi": "O.6.3 - Distribusi - Risiko Efisiensi Distribusi",
   "keterangan": "",
   "penyebab": "Internal :\nP1. kWH Meter MABUK (Macet, Buram, Tua)\nP2. CT jenuh dan PT rusak\nP3. Drop tegangan\nP4. Kelainan APP\nP5. Ketidak seimbangan Beban Trafo Distribusi\n\nEksternal :\nP6. Temuan P2TL",
   "dampak": "Pross Bisnis Internal:\nD1. Pendapatan kWH Turun\nD2. Tidak mendapatkan profit/laba\n\nProduk dan Layanan:\nD3. Subsidi tidak maksimal\n\nKeuangan dan Pasar:\nD4. Tidak mendapatkan profit/laba",
   "inheren": {
    "k": "Besar",
    "d": "Signifikan",
    "pertimbangan": "Tingkat Kemungkinan :\n1. Banyak Meter Tua\n2. Masih ada CT jenuh dan PT yang rusak\n\nTingkat Dampat :\n1. Berkurangnya kWh penjualan"
   },
   "kontrol": "1. Evaluasi Pelaksanaan PP P2TL (P6)\n2. Penggantian meter MABUK (P1,P4)\n3. Penggantian CT dan PT (P2)\n4. pemasangan Trafo Sisip (P3)\n5. Perbaikan SR Seri (P3, D2)\n6. penyeimbangan beban (P5)\n\nkontrol Dampak :\n1. Menitoring dan evaluasi pelaksanaan P2TL(D1, D4)",
   "efektivitas": "Efektif",
   "residu": {
    "k": "Sedang",
    "d": "Medium",
    "pertimbangan": "Tingkat kemungkinan :\nbanyaknya susut distribusi\n\nTingkat dampak :\nkehilangan pendapatan kWH"
   },
   "peluang": "1. Pendapatan kWH Naik\n2. Subsidi maksimal\n3. Mendapatkan profit/laba",
   "keputusan": "Ambil Risiko",
   "strategi": "Pertahankan Kontrol Eksisting",
   "perlakuan": "Mitigas Penyebab :\n1. Melakukan pemeriksaan pelanggan terutama pelanggan potensial (P1, P2, P3, P4)\n2. pemasangan sisip trafo dan penyeimbangan beban (P5)\n3. Pelaksanaan P2TL (p6)\n\nMitigasi Dampak\n1. Pelaksanaan Tim P2TL(D1,D2,D4)",
   "pic": "AMN TE",
   "sumberDaya": "AI DIST EFESIENSI",
   "targetWaktu": "31 Desember 2026",
   "media": "Laporan Kinerja Susut",
   "frekuensi": "Bulanan",
   "target": {
    "k": "Sedang",
    "d": "Minor",
    "pertimbangan": "Tingkat kemungkinan :\nsusut distribusi turun (sesuai target KPI)\n\nTingkat dampak :\npendapatan kWH meningkat"
   },
   "kri": {
    "nama": "Penurunan Susut jaringan tanpa E-min",
    "target": "6,92%",
    "bawah": "6,42%",
    "atas": "7,42%",
    "parameter": "%",
    "kpi": "2",
    "tindakLanjut": "Preventif :\n1. Melakukan pemeriksaan pelanggan DLPD\n\nResponsif\n1. Pelaksanaan Tim P2TL",
    "uraianTL": "N/A"
   },
   "ringkasan": "Risiko yang menyebabkan tidak tercapainya sub sasaran Penurunan SUSUT\nDampak Risiko :Pross Bisnis Internal:\nD1. Pendapatan kWH Turun\nD2. Tidak mendapatkan profit/laba\n\nProduk dan Layanan:\nD3. Subsidi tidak maksimal\n\nKeuangan dan Pasar:\nD4. Tidak mendapatkan profit/laba",
   "perlakuanItems": [
    "1. Melakukan pemeriksaan pelanggan terutama pelanggan potensial (P1, P2, P3, P4)",
    "2. pemasangan sisip trafo dan penyeimbangan beban (P5)",
    "3. Pelaksanaan P2TL (P6)",
    "4. Pelaksanaan Tim P2TL(D1,D2,D4)"
   ]
  },
  {
   "id": "UP3MSH.26.O.7.1-.005",
   "kode": "005",
   "sasaran": "Peningkatan Layanan PLN Mobile",
   "subSasaran": "Penurunan Feedback Rating Negatif pada PLN\nMobile - Gangguan",
   "sumber": "Internal:\nMan\n\nEskternal:\nN/A",
   "deskripsi": "Feedback rating negatif pada PLN Mobile meningkat akibat gangguan",
   "jenis": "Risiko",
   "pemilik": "R : TL TEK, TL OPS\nA : AMN JARKONS\nS : MULP\nC : AMN REN\nI : MUP3",
   "taksonomi": "O.7.1 - Pelayanan Pelanggan - Risiko Kualitas Layanan Pelanggan",
   "keterangan": "",
   "penyebab": "Internal:\nP1. Kurangnya pemahaman Yantek dalam perlakuan konsumen dengan baik\nP2. Hasil kerja layanan kurang memuaskan dan lama\n\nEksternal:\nP3. Pelanggan belum memahami penggunaan aplikasi PLN Mobile dengan benar",
   "dampak": "Produk dan Layanan :\nD1. Citra perusahaan buruk\n\nPelanggan\nD2. Kepuasan pelanggan menurun\nD3. Keluhan Pelanggan\nD4. Demo masyarakat",
   "inheren": {
    "k": "Besar",
    "d": "Signifikan",
    "pertimbangan": "Tingkat kemungkinan :\nbanyaknya feedback rating negatif akibat gangguan pada PLN Mobile\n\nTingkat dampak :\nHasil rating berdampak secara langsung terkait nilai kepuasan pelanggan"
   },
   "kontrol": "Kontrol penyebab:\n1. Upskilling kompetensi petugas pelayanan dan operator APKT (P1, P2, P3)\n2. Memastikan lokasi gangguan sebelum eksekusi (P4)\n\nKontrol dampak:\n1. Tindak lanjut pengaduan diawasi secara ketat dan dilakukan verifikasi kepada pelanggan (D1, D2, D3)",
   "efektivitas": "Efektif",
   "residu": {
    "k": "Sedang",
    "d": "Medium",
    "pertimbangan": "Tingkat kemungkinan:\nUpdate informasi pengaduan dilakukan secara intensif dan berkala\n\nTingkat dampak:\nAdanya verifikasi dan follow up kepada pelanggan menjadi tindak lanjut yang efektif"
   },
   "peluang": "- Feedback Rating Negatif berkurang\n- kepuasan pelanggan meningkat",
   "keputusan": "Ambil Risiko",
   "strategi": "Pertahankan Kontrol Eksisting",
   "perlakuan": "Mitigasi Penyebab:\n1. Upskilling petugas melalui Kampus Yantek (P1,P2,P2)\n\nMitigasi Dampak:\n1. Pemanfaatan program outage management (D1,D2,D3,D4)",
   "pic": "TL OPS JAR",
   "sumberDaya": "-",
   "targetWaktu": "31 Desember 2026",
   "media": "APKT",
   "frekuensi": "Bulanan",
   "target": {
    "k": "Kecil",
    "d": "Tidak Signifikan",
    "pertimbangan": "Tingkat Kemungkinan:\nUpdate informasi terhadap pengaduan secara berkala cukup efektif untuk meningkatkan respon petugas\n\nTingkat Dampak:\nPemantauan yang intensif akan berdampak pada tingkat dampak yang tidak signifikan"
   },
   "kri": {
    "nama": "Prosentase Feedback Rating Negatif gangguan pada PLN Mobile",
    "target": "4 kali",
    "bawah": "3,8 kali",
    "atas": "4,2 kali",
    "parameter": "%",
    "kpi": "6a",
    "tindakLanjut": "Responsif\nPemanfaatan program outage management",
    "uraianTL": "ADA"
   },
   "ringkasan": "Risiko yang menyebabkan tidak tercapainya sub sasaran Penurunan Feedback Rating Negatif pada PLN\nMobile - Gangguan\nDampak Risiko :Produk dan Layanan :\nD1. Citra perusahaan buruk\n\nPelanggan\nD2. Kepuasan pelanggan menurun\nD3. Keluhan Pelanggan\nD4. Demo masyarakat",
   "perlakuanItems": [
    "1. Upskilling petugas melalui Kampus Yantek",
    "2. Pemanfaatan program outage management (P2)"
   ]
  },
  {
   "id": "UP3MSH.26.O.7.1-.006",
   "kode": "006",
   "sasaran": "JUMLAH KALI TRANSAKSI KEUANGAN MELALUI PLN MOBILE",
   "subSasaran": "Total Kali Transaksi Keuangan di PLN Mobile (Seluruh Pelanggan PLN)",
   "sumber": "Internal: Materials, Money, Method\n\nEksternal: Economical",
   "deskripsi": "Pelanggan menggunakan aplikasi lain untuk melakukan transaksi keuangan di PLN",
   "jenis": "Risiko",
   "pemilik": "R : TL PP, TL SAR\nA : AMN SAR\nS : MULP\nC : AMN REN\nI : MUP3",
   "taksonomi": "O.7.1 - Pelayanan Pelanggan - Risiko Kualitas Layanan Pelanggan",
   "keterangan": "",
   "penyebab": "Internal:\nP1. Untuk pembayaran harus menggunakan aplikasi lain\nP2. Aplikasi masih memiliki bug\n\nEksternal\nP3. Terdapat aplikasi lain yang lebih menarik pengguna",
   "dampak": "Keuangan & Pasar\nD1. Opportunity Loss\n1% - 2% dari pendapatan Perusahaan satu tahun",
   "inheren": {
    "k": "Sedang",
    "d": "Medium",
    "pertimbangan": "Tingkat Kemungkinan:\nBanyak aplikasi serupa yang dapat melakukan transaksi\n\nTingkat Dampak:\nPenurunan pengguna aktif PLN Mobile"
   },
   "kontrol": "Kontrol penyebab:\n1. VCC\n2. Monitoring transaksi pegawai\n\nKontrol Dampak:\nN/A",
   "efektivitas": "Sangat Efektif",
   "residu": {
    "k": "Kecil",
    "d": "Minor",
    "pertimbangan": "Tingkat Kemungkinan:\nMasih ada beberapa remote area di wilayah Maluku dan Maluku Utara sehingga proses transfer material terkendala\n\nTingkat Dampak:\nPotensi penundaan pendapatan Penjualan sekitar 1 - 2 % dari RKAP"
   },
   "peluang": "meningkatkan transaksi pada aplikasi PLN Mobile",
   "keputusan": "Ambil Risiko",
   "strategi": "Kontrol eksisting dipertahankan",
   "perlakuan": "Mitigasi penyebab:\n1. Monitoring jumlah pengguna dan keaktifan user dalam transaksi\n\nMitigasi Dampak:\n1. Mengadakan lomba PLN transaksi PLN Mobile",
   "pic": "TL PEMASARAN",
   "sumberDaya": "-",
   "targetWaktu": "31 Desember 2026",
   "media": "Pemantauan langsung/via aplikasi VCC",
   "frekuensi": "Bulanan",
   "target": {
    "k": "Kecil",
    "d": "Minor",
    "pertimbangan": "Tingkat Kemungkinan:\nPLN Mobile mulai ada promo promo\n\nTingkat Dampak:\nPLN Mobile terus meningkatkan kualitas aplikasi"
   },
   "kri": {
    "nama": "Total Kali Transaksi Keuangan di PLN Mobile (Seluruh Pelanggan PLN)",
    "target": "75.930 ribu kali",
    "bawah": "72.134 ribu kali",
    "atas": "79.727 ribu kali",
    "parameter": "Kali Transaksi",
    "kpi": "6d",
    "tindakLanjut": "N/A",
    "uraianTL": "N/A"
   },
   "ringkasan": "Risiko yang menyebabkan tidak tercapainya sub sasaran Total Kali Transaksi Keuangan di PLN Mobile (Seluruh Pelanggan PLN)\nDampak Risiko :Keuangan & Pasar\nD1. Opportunity Loss\n1% - 2% dari pendapatan Perusahaan satu tahun",
   "perlakuanItems": [
    "1. Monitoring jumlah pengguna dan keaktifan user dalam transaksi",
    "2. Mengadakan lomba PLN transaksi PLN Mobile",
    "1. Monitoring rating Playstore dan App Store",
    "2. Melakukan program intensif dalam penggunaan aplikasi PLN Mobile seperti ke sekolah, kantor pemerintah, dan sejenisnya"
   ]
  },
  {
   "id": "UP3MSH.26.O.7.1-.007",
   "kode": "007",
   "sasaran": "Peningkatan Layanan",
   "subSasaran": "Penurunan Response Time Atas Gangguan",
   "sumber": "Internal:\nMan\n\nEskternal:\nN/A",
   "deskripsi": "Rata-rata tingkat respon time atas gangguan pelanggan tidak sesuai target",
   "jenis": "Risiko",
   "pemilik": "R : TL TEK, TL OPS\nA : AMN JARKONS\nS : MULP\nC : AMN REN\nI : MUP3",
   "taksonomi": "O.7.1 - Pelayanan Pelanggan - Risiko Kualitas Layanan Pelanggan",
   "keterangan": "",
   "penyebab": "Internal:\nP1. Kurangnya Monitoring APKT terhadap laporan gangguan\nP2. Kurangnya kompetensi operator APKT dan petugas gangguan\n Eksternal\nP3. Informasi gangguan/keluhan tidak sesuai\nP4. Lokasi gangguan pada daerah blankspot",
   "dampak": "Produk dan Layanan :\nD1. Citra perusahaan buruk\n\nPelanggan\nD2. Kepuasan pelanggan menurun\nD3. Keluhan Pelanggan\nD4. Demo masyarakat",
   "inheren": {
    "k": "Besar",
    "d": "Signifikan",
    "pertimbangan": "Tingkat kemungkinan:\nTidak adanya notifikasi pengaduan gangguan pelanggan/petugas tidak monitoring APKT sehingga respon masih bergantung pada sikap proaktif petugas\n\nTingkat dampak:\nWaktu respon berdampak secara langsung terkait nilai kepuasan pelanggan"
   },
   "kontrol": "Kontrol penyebab:\n1. Monitoring APKT secara rutin untuk gangguan (P1)\n2. Upskilling kompetensi petugas pelayanan dan operator APKT (P2, P3)\n3. Memastikan lokasi gangguan sebelum eksekusi (P4)\n\nKontrol dampak:\n1. Tindak lanjut pengaduan diawasi secara ketat dan dilakukan verifikasi kepada pelanggan (D1, D2, D3)",
   "efektivitas": "Efektif",
   "residu": {
    "k": "Sedang",
    "d": "Minor",
    "pertimbangan": "Tingkat kemungkinan:\nUpdate informasi pengaduan dilakukan secara intensif dan berkala\n\nTingkat dampak:\nAdanya verifikasi dan follow up kepada pelanggan menjadi tindak lanjut yang efektif"
   },
   "peluang": "Meningkatkan potensi pencapaian target Kepuasan Pelanggan dan KPI",
   "keputusan": "Ambil Risiko",
   "strategi": "Pertahankan Kontrol Eksisting",
   "perlakuan": "Mitigasi Penyebab:\n1. Update Informasi dan pemantauan harian terkait pengaduan gangguan melalui WAG\n\nMitigasi Dampak:\n2. Follow up secara aktif terhadap pelanggan",
   "pic": "TL OPS JAR",
   "sumberDaya": "-",
   "targetWaktu": "31 Desember 2026",
   "media": "VCC, EIS APKT",
   "frekuensi": "Bulanan",
   "target": {
    "k": "Kecil",
    "d": "Tidak Signifikan",
    "pertimbangan": "Tingkat Kemungkinan:\nUpdate informasi terhadap pengaduan secara berkala cukup efektif untuk meningkatkan respon petugas\n\nTingkat Dampak:\nPemantauan yang intensif akan berdampak pada tingkat dampak yang tidak signifikan"
   },
   "kri": {
    "nama": "Nilai RPT Gangguan",
    "target": "30,00 menit",
    "bawah": "28,50 menit",
    "atas": "31,50 menit",
    "parameter": "Menit",
    "kpi": "6b",
    "tindakLanjut": "Responsif\nPemanfaatan program outage management",
    "uraianTL": "ADA"
   },
   "ringkasan": "Risiko yang menyebabkan tidak tercapainya sub sasaran Penurunan Response Time Atas Gangguan\nDampak Risiko :Produk dan Layanan :\nD1. Citra perusahaan buruk\n\nPelanggan\nD2. Kepuasan pelanggan menurun\nD3. Keluhan Pelanggan\nD4. Demo masyarakat",
   "perlakuanItems": [
    "1. Update Informasi dan pemantauan harian terkait pengaduan gangguan melalui WAG",
    "2. Follow up secara aktif terhadap pelanggan"
   ]
  },
  {
   "id": "UP3MSH.26.O.7.1-.008",
   "kode": "008",
   "sasaran": "Percepatan Penyambungan Pelanggan",
   "subSasaran": "Jumlah Pelanggan",
   "sumber": "Internal: Materials, Money, Method\n\nEksternal: Economical",
   "deskripsi": "Jumlah pelayanan pelanggan PB, PD, dan PASKEM belum terpenuhi",
   "jenis": "Risiko",
   "pemilik": "R : TL PP, TL SAR\nA : AMN SAR\nS : MULP\nC : AMN REN, AMN JARKONS, AMN KIT\nI : MUP3",
   "taksonomi": "O.7.1 - Pelayanan Pelanggan - Risiko Kualitas Layanan Pelanggan",
   "keterangan": "",
   "penyebab": "Internal:\nP1. Anggaran tambah daya dan penyambungan pelanggan baru tidak tersedia\nP2. Material Tambah Daya dan penyambungan tidak Tersedia\nP3. Vendor penyambungan kurang kompeten\n\nEksternal\nP4. Kondisi geografis dan cuaca yang ekstrem",
   "dampak": "Keuangan & Pasar\nD1. Opportunity Loss\n1% - 2% dari pendapatan Perusahaan satu tahun",
   "inheren": {
    "k": "Sedang",
    "d": "Medium",
    "pertimbangan": "Tingkat Kemungkinan:\nMasih ada beberapa remote area di wilayah UP3 Ternatesehingga proses transfer material terkendala\n\nTingkat Dampak:\nPotensi Penundaan Peningkatan Jumlah Pelanggan"
   },
   "kontrol": "Kontrol penyebab:\n1.. Kebijakan Inventarisasi Material (P1)\n2. KHS SR APP (P2)\n\nKontrol Dampak:\nN/A",
   "efektivitas": "Kurang Efektif",
   "residu": {
    "k": "Kecil",
    "d": "Medium",
    "pertimbangan": "Tingkat Kemungkinan:\nMasih ada beberapa remote area di wilayah Maluku dan Maluku Utara sehingga proses transfer material terkendala\n\nTingkat Dampak:\nPotensi penundaan pendapatan Penjualan sekitar 1 - 2 % dari RKAP"
   },
   "peluang": "Menyelamatkan potensi deviasi negatif capaian target sebesar 1% - 2%",
   "keputusan": "Ambil Risiko",
   "strategi": "Kontrol eksisting dipertahankan",
   "perlakuan": "Mitigasi penyebab:\n1. Monitoring Kebutuhan Material (P2)\n2. Monitoring Daftar tunggu (P3)\n\nMitigasi Dampak:\n1. Implementasi Program Layanan Ekspress (D1)",
   "pic": "TL PEMASARAN",
   "sumberDaya": "AI PEMASARAN",
   "targetWaktu": "31 Desember 2026",
   "media": "Pemantauan langsung/via aplikasi AP2T",
   "frekuensi": "Bulanan",
   "target": {
    "k": "Sedang",
    "d": "Minor",
    "pertimbangan": "Tingkat Kemungkinan:\nKinerja Percepatan Penyambungan secara bulanan maupun kumulatif tercapai pada semester I 2024\n\nTingkat Dampak:\nPertumbuhan penjualan di atas rata2 5% per tahun"
   },
   "kri": {
    "nama": "Jumlah Pelanggan",
    "target": "4.000 pelanggan",
    "bawah": "3.800 pelanggan",
    "atas": "4.200 pelanggan",
    "parameter": "Pelanggan",
    "kpi": "5a",
    "tindakLanjut": "N/A",
    "uraianTL": "N/A"
   },
   "ringkasan": "Risiko yang menyebabkan tidak tercapainya sub sasaran Jumlah Pelanggan\nDampak Risiko :Keuangan & Pasar\nD1. Opportunity Loss\n1% - 2% dari pendapatan Perusahaan satu tahun",
   "perlakuanItems": [
    "1. Monitoring Kebutuhan Material (P2)",
    "2. Monitoring Daftar tunggu (P3)",
    "3. Implementasi Program Layanan Ekspress (D1)"
   ]
  },
  {
   "id": "UP3MSH.26.O.7.1-.009",
   "kode": "009",
   "sasaran": "Percepatan Penyambungan Pelanggan",
   "subSasaran": "Daya Tersambung (MVA)",
   "sumber": "Internal: Materials, Money, Method\n\nEksternal: Economical",
   "deskripsi": "Jumlah daya tersambung pelanggan Pelayanan PB, PD, dan PASKEM masih rendah",
   "jenis": "Risiko",
   "pemilik": "R : TL PP, TL SAR\nA : AMN SAR\nS : MULP\nC : AMN REN, AMN JARKONS, AMN KIT\nI : MUP3",
   "taksonomi": "O.7.1 - Pelayanan Pelanggan - Risiko Kualitas Layanan Pelanggan",
   "keterangan": "",
   "penyebab": "Internal:\nP1. Anggaran tambah daya dan penyambungan pelanggan baru tidak tersedia\nP2. Material Tambah Daya dan penyambungan tidak Tersedia\nP3. Vendor penyambungan kurang kompeten\n\nEksternal\nP4. Kondisi geografis dan cuaca yang ekstrem",
   "dampak": "Keuangan & Pasar\nD1. Opportunity Loss\n1% - 2% dari pendapatan Perusahaan satu tahun",
   "inheren": {
    "k": "Sedang",
    "d": "Medium",
    "pertimbangan": "Tingkat Kemungkinan:\nMasih ada beberapa remote area di wilayah UP3 Ternatesehingga proses transfer material terkendala\n\nTingkat Dampak:\nPotensi Penundaan Peningkatan Daya Tersambung"
   },
   "kontrol": "Kontrol penyebab:\n1.. Kebijakan Inventarisasi Material (P1)\n2. KHS SR APP (P2)\n\nKontrol Dampak:\nN/A",
   "efektivitas": "Kurang Efektif",
   "residu": {
    "k": "Kecil",
    "d": "Medium",
    "pertimbangan": "Tingkat Kemungkinan:\nMasih ada beberapa remote area di wilayah Maluku dan Maluku Utara sehingga proses transfer material terkendala\n\nTingkat Dampak:\nPotensi Penundaan Peningkatan Daya Tersambung"
   },
   "peluang": "Menyelamatkan potensi deviasi negatif capaian target sebesar 1% - 2%",
   "keputusan": "Ambil Risiko",
   "strategi": "Kontrol eksisting dipertahankan",
   "perlakuan": "Mitigasi penyebab:\n1. Monitoring Kebutuhan Material (P2)\n2. Monitoring Daftar tunggu (P3)\n\nMitigasi Dampak:\n1. Implementasi Program Layanan Ekspress (D1)",
   "pic": "TL PEMASARAN",
   "sumberDaya": "AI PEMASARAN",
   "targetWaktu": "31 Desember 2026",
   "media": "Pemantauan langsung/via aplikasi AP2T",
   "frekuensi": "Bulanan",
   "target": {
    "k": "Sedang",
    "d": "Minor",
    "pertimbangan": "Tingkat Kemungkinan:\nKinerja Percepatan Penyambungan secara bulanan maupun kumulatif tercapai pada semester I 2024\n\nTingkat Dampak:\nPertumbuhan penjualan di atas rata2 5% per tahun"
   },
   "kri": {
    "nama": "Daya Tersambung (MVA)",
    "target": "18,6 MVA",
    "bawah": "17,67 MVA",
    "atas": "19,53 MVA",
    "parameter": "MVA",
    "kpi": "5b",
    "tindakLanjut": "N/A",
    "uraianTL": "N/A"
   },
   "ringkasan": "Risiko yang menyebabkan tidak tercapainya sub sasaran Daya Tersambung (MVA)\nDampak Risiko :Keuangan & Pasar\nD1. Opportunity Loss\n1% - 2% dari pendapatan Perusahaan satu tahun",
   "perlakuanItems": [
    "1. Monitoring Kebutuhan Material (P2)",
    "2. Monitoring Daftar tunggu (P3)",
    "3. Implementasi Program Layanan Ekspress (D1)"
   ]
  }
 ],
 "bulanan": {
  "2026-05": {
   "kri": {
    "UP3MSH.26.S.6.2-.001": {
     "capai": null,
     "perluTL": "Tidak",
     "jenis": "N/A",
     "uraian": "N/A"
    },
    "UP3MSH.26.O.6.2-.002": {
     "capai": null,
     "perluTL": "Tidak",
     "jenis": "N/A",
     "uraian": "N/A"
    },
    "UP3MSH.26.O.6.2-.003": {
     "capai": null,
     "perluTL": "Tidak",
     "jenis": "N/A",
     "uraian": "N/A"
    },
    "UP3MSH.26.O.6.3-.004": {
     "capai": null,
     "perluTL": "Tidak",
     "jenis": "N/A",
     "uraian": "N/A"
    },
    "UP3MSH.26.O.7.1-.005": {
     "capai": null,
     "perluTL": "Tidak",
     "jenis": "N/A",
     "uraian": "N/A"
    },
    "UP3MSH.26.O.7.1-.006": {
     "capai": null,
     "perluTL": "Tidak",
     "jenis": "N/A",
     "uraian": "N/A"
    },
    "UP3MSH.26.O.7.1-.007": {
     "capai": null,
     "perluTL": "Tidak",
     "jenis": "N/A",
     "uraian": "N/A"
    },
    "UP3MSH.26.O.7.1-.008": {
     "capai": null,
     "perluTL": "Tidak",
     "jenis": "N/A",
     "uraian": "N/A"
    },
    "UP3MSH.26.O.7.1-.009": {
     "capai": null,
     "perluTL": "Tidak",
     "jenis": "N/A",
     "uraian": "N/A"
    }
   },
   "perlakuan": {
    "UP3MSH.26.S.6.2-.001": [
     {
      "uraian": "1. Monitoring Kebutuhan Material (P1)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. Monitoring dan Evaluasi Program Pemasaran (P2)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "3. Monitoring Pemakaian Pelanggan TT dan TM (P3)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     }
    ],
    "UP3MSH.26.O.6.2-.002": [
     {
      "uraian": "1. Pengadaan peralatan penunjang (P1,P2,P3)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. Pemasangan repeater pada daerah blankspot komunikasi (P4)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "3. Pemeliharaan SCADA (P5,P6)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "4. Optimalisasi kinerja Tim PDKB (D1,D2,D4)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "5. Pemanfaatan program outage management (D3,D5,D6,D7)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     }
    ],
    "UP3MSH.26.O.6.2-.003": [
     {
      "uraian": "1. optimalisasi pemeliharaan 5 Sempurna",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. Pemanfaatan program outage management",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "1. Melakukan perbaikan jaringan sesuai anggran (P1)",
      "catatan": "Sudah dilaksanakan bertahap sesuai anggaran yang terbit",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. Melakukan Inspeksi menggunakan peralatan pendukung serta melakukan tindak lanjut hasil inspeksi (P2,P3,P5)",
      "catatan": "Sudah dilaksanakan bertahap untuk inspeksi karena keterbatasan alat",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "3. Melakukan sosialisasi/ edukasi dampak bahaya listrik bagi masyarakat (P4)",
      "catatan": "Sudah dilaksanakan sosialisasi dan penerapan",
      "status": "PS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "4. Melaksanakan program outage management (D1,D2)",
      "catatan": "Sudah dilaksanakan program outage management",
      "status": "PS",
      "perluTL": "Tidak",
      "tl": ""
     }
    ],
    "UP3MSH.26.O.6.3-.004": [
     {
      "uraian": "1. Melakukan pemeriksaan pelanggan terutama pelanggan potensial (P1, P2, P3, P4)",
      "catatan": "Sudah dilakukan pemeriksaan pelanggan potensial secara berkala",
      "status": "PS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. pemasangan sisip trafo dan penyeimbangan beban (P5)",
      "catatan": "Sudah dilakukan penyisipan trafo sesuai dengan anggaran yang ada",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "3. Pelaksanaan P2TL (P6)",
      "catatan": "Sudah dilakukan P2TL",
      "status": "PS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "4. Pelaksanaan Tim P2TL(D1,D2,D4)",
      "catatan": "Sudah dilakukan P2TL",
      "status": "PS",
      "perluTL": "Tidak",
      "tl": ""
     }
    ],
    "UP3MSH.26.O.7.1-.005": [
     {
      "uraian": "1. Upskilling petugas melalui Kampus Yantek",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. Pemanfaatan program outage management (P2)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     }
    ],
    "UP3MSH.26.O.7.1-.006": [
     {
      "uraian": "1. Monitoring jumlah pengguna dan keaktifan user dalam transaksi",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. Mengadakan lomba PLN transaksi PLN Mobile",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "1. Monitoring rating Playstore dan App Store",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. Melakukan program intensif dalam penggunaan aplikasi PLN Mobile seperti ke sekolah, kantor pemerintah, dan sejenisnya",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     }
    ],
    "UP3MSH.26.O.7.1-.007": [
     {
      "uraian": "1. Update Informasi dan pemantauan harian terkait pengaduan gangguan melalui WAG",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. Follow up secara aktif terhadap pelanggan",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     }
    ],
    "UP3MSH.26.O.7.1-.008": [
     {
      "uraian": "1. Monitoring Kebutuhan Material (P2)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. Monitoring Daftar tunggu (P3)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "3. Implementasi Program Layanan Ekspress (D1)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     }
    ],
    "UP3MSH.26.O.7.1-.009": [
     {
      "uraian": "1. Monitoring Kebutuhan Material (P2)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "2. Monitoring Daftar tunggu (P3)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     },
     {
      "uraian": "3. Implementasi Program Layanan Ekspress (D1)",
      "catatan": "Sudah dilaksanakan program sesuai mitigasi",
      "status": "BS",
      "perluTL": "Tidak",
      "tl": ""
     }
    ]
   }
  }
 }
};
if (typeof module !== 'undefined' && module.exports) module.exports = { RISIKO_SNAPSHOT, RISIKO_MATRIX };
