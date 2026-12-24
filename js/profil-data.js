/* ============================================================
   MATA — Profil Pengusahaan UP3 Masohi (halaman publik profil.html)
   Data statis dokumen profil: organisasi & SDM (Juni 2026), wilayah kerja,
   neraca pelanggan per unit (posisi Mei 2026), aset jaringan, koordinat unit &
   sistem. Sumber: Profil Pengusahaan UP3 Masohi 2026 (memori sertijab Juni 2026
   & dashboard kinerja) — https://riswan08.github.io/Data-Pengusahaan-UP3-Masohi/
   Data yang hidup (anggaran, kinerja, neraca daya) diambil dari modul MATA.
   ============================================================ */
'use strict';
const PROFIL = {
  posisiData: 'Mei 2026',
  sdmPosisi: 'Juni 2026',
  org: {
    manager: { nama: 'I Made Indra Wijaya', jabatan: 'Manager UP3 Masohi', foto: 'img/profil/manager-indra-wijaya.jpg?v=2' },
    induk: [
      { nama: 'Fuad Ardiansyah', jabatan: 'Asman REN', ket: 'Perencanaan', foto: 'img/profil/asman-ren-fuad-ardiansyah.png' },
      { nama: 'Niarritssa Latupeirissa', jabatan: 'Asman TEL', ket: 'Transaksi Energi Listrik', foto: 'img/profil/asman-tel-niarritssa-latupeirissa.png' },
      { nama: 'Adam Jumati', jabatan: 'Asman JARKONS', ket: 'Jaringan & Konstruksi', foto: 'img/profil/asman-jarkons-adam-jumati.png' },
      { nama: 'Abdulah Ahmad', jabatan: 'Asman KU', ket: 'Keuangan & Umum', foto: 'img/profil/asman-ku-abdulah-ahmad.png' },
      { nama: 'Niken Oka Witdoretno', jabatan: 'Asman NPS', ket: 'Niaga & Pelayanan Pelanggan', foto: 'img/profil/asman-nps-niken-oka-witdoretno.png' },
      { nama: 'Indra Nunumete', jabatan: 'TL LAK DAN', ket: 'Pelaksana Pengadaan', foto: 'img/profil/tl-lakdan-indra-nunumete.png' },
      { nama: 'Farhan Canta Gumira', jabatan: 'TL K3L', ket: 'K3 & Lingkungan', foto: 'img/profil/tl-k3l-farhan-canta-gumira.png' },
    ],
    mulp: [
      { nama: 'Ridwan Ambon', jabatan: 'MULP Masohi', key: 'masohi', foto: 'img/profil/mulp-masohi-ridwan-ambon.png' },
      { nama: 'Jhonfried Freedolyn Tuasela', jabatan: 'MULP Kairatu', key: 'kairatu', foto: 'img/profil/mulp-kairatu-jhonfried-tuasela.png' },
      { nama: 'Achmad Suyudi', jabatan: 'MULP Piru', key: 'piru', foto: 'img/profil/mulp-piru-achmad-suyudi.png' },
      { nama: 'Alif Saputra', jabatan: 'MULP Kobisonta', key: 'kobisonta', foto: 'img/profil/mulp-kobisonta-alif-saputra.png' },
      { nama: 'Rusli Hardianto Akbar', jabatan: 'MULP Bula', key: 'bula', foto: 'img/profil/mulp-bula-rusli-hardianto-akbar.png' },
    ],
    pegawai: [
      { unit: 'UP3 Masohi (kantor induk)', n: 38 }, { unit: 'ULP Masohi', n: 15 }, { unit: 'ULP Bula', n: 15 },
      { unit: 'ULP Kairatu', n: 12 }, { unit: 'ULP Kobisonta', n: 12 }, { unit: 'ULP Piru', n: 10 },
    ],
  },
  wilayah: {
    kabupaten: 3, ulp: 5, kp: 26, desa: 482, desaPln: 475, rasioElektrifikasi: 98,
    perKab: [
      { kab: 'Maluku Tengah', desa: 192, pln: 189, belum: 0, ltshe: 3 },
      { kab: 'Seram Bagian Barat', desa: 92, pln: 90, belum: 2, ltshe: 0 },
      { kab: 'Seram Bagian Timur', desa: 198, pln: 196, belum: 0, ltshe: 2 },
    ],
    desaBelum: [
      { kab: 'Seram Bag. Barat', kec: 'Elpaputih', desa: 'Watui', st: 'Belum berlistrik' },
      { kab: 'Seram Bag. Barat', kec: 'Elpaputih', desa: 'Huku Kecil', st: 'Belum berlistrik' },
      { kab: 'Maluku Tengah', kec: 'Seram Utara', desa: 'Elemata', st: 'LTSHE' },
      { kab: 'Maluku Tengah', kec: 'Seram Utara', desa: 'Maraina', st: 'LTSHE' },
      { kab: 'Maluku Tengah', kec: 'Seram Utara', desa: 'Hatuolo', st: 'LTSHE' },
      { kab: 'Seram Bag. Timur', kec: 'Teluk Waru', desa: 'Nama Lena', st: 'LTSHE' },
      { kab: 'Seram Bag. Timur', kec: 'Teluk Waru', desa: 'Nama Andan', st: 'LTSHE' },
    ],
  },
  /* Niaga & pelanggan (total UP3, data retail & niaga) */
  niaga: {"posisi":"","pelanggan":135846,"prabayar":98261,"pascabayar":37585,"dayaVA":161572050,"penjualanKwh":21061618,"pendapatanRp":166021861842,"bppRpKwh":4504,"tr":135839,"tm":7,"tt":0,"pendapatanBPRpM":10.21,"pendapatanBPCapaian":"93,2% dari target 10,96 M (s.d. September)"},
  /* Neraca pelanggan per unit: p = pelanggan, d = daya tersambung (VA), k = penjualan bulanan (kWh) */
  neraca: [{"n":"ULP Masohi","t":"ULP","p":23720,"d":31458850,"k":3496901},{"n":"KP Waipia","t":"KP","p":4420,"d":3748850,"k":368582},{"n":"KP Tehoru","t":"KP","p":3480,"d":2815750,"k":287686},{"n":"KP Laimu","t":"KP","p":6359,"d":9780650,"k":678434},{"n":"KP Werinama","t":"KP","p":1180,"d":886950,"k":74354},{"n":"KP Pasanea","t":"KP","p":2882,"d":2936850,"k":279501},{"n":"ULP Kairatu","t":"ULP","p":10495,"d":11785300,"k":1221655},{"n":"KP Liang","t":"KP","p":2787,"d":2170600,"k":223789},{"n":"KP Rumahkay","t":"KP","p":3073,"d":2545800,"k":247422},{"n":"KP Waisamu","t":"KP","p":4194,"d":3908400,"k":443161},{"n":"ULP Piru","t":"ULP","p":12869,"d":13865900,"k":1549912},{"n":"KP Buano","t":"KP","p":1733,"d":1452200,"k":123634},{"n":"KP Taniwel","t":"KP","p":4811,"d":4089200,"k":335846},{"n":"KP Luhu","t":"KP","p":9116,"d":7242550,"k":684591},{"n":"ULP Kobisonta","t":"ULP","p":10085,"d":12599200,"k":1931799},{"n":"KP Wahai","t":"KP","p":2844,"d":3018900,"k":365913},{"n":"KP Olong","t":"KP","p":1682,"d":12892950,"k":3437235},{"n":"ULP Bula","t":"ULP","p":12362,"d":16187850,"k":1628862},{"n":"KP Geser","t":"KP","p":934,"d":917800,"k":102237},{"n":"KP Keffing","t":"KP","p":261,"d":167400,"k":17525},{"n":"KP P. Panjang","t":"KP","p":487,"d":340050,"k":27508},{"n":"KP Teor","t":"KP","p":540,"d":503800,"k":32615},{"n":"KP Kesui","t":"KP","p":1570,"d":1443050,"k":96453},{"n":"KP Ondor","t":"KP","p":4726,"d":3487850,"k":319364},{"n":"KP Kiandarat","t":"KP","p":4031,"d":3218550,"k":228748},{"n":"KP Amarsekaru","t":"KP","p":1355,"d":989400,"k":71073},{"n":"KP Effa","t":"KP","p":241,"d":223500,"k":12744},{"n":"KP Guliguli","t":"KP","p":32,"d":28800,"k":978},{"n":"KP Namalomin","t":"KP","p":623,"d":563950,"k":40889},{"n":"KP Kwamor","t":"KP","p":350,"d":311000,"k":17219},{"n":"KP Kilmury","t":"KP","p":785,"d":677900,"k":22380}],
  indukNer: {"KP Waipia":"ULP Masohi","KP Tehoru":"ULP Masohi","KP Laimu":"ULP Masohi","KP Werinama":"ULP Masohi","KP Liang":"ULP Kairatu","KP Pasanea":"ULP Masohi","KP Rumahkay":"ULP Kairatu","KP Waisamu":"ULP Kairatu","KP Buano":"ULP Piru","KP Taniwel":"ULP Piru","KP Luhu":"ULP Piru","KP Wahai":"ULP Kobisonta","KP Olong":"ULP Kobisonta","KP Geser":"ULP Bula","KP Keffing":"ULP Bula","KP P. Panjang":"ULP Bula","KP Teor":"ULP Bula","KP Kesui":"ULP Bula","KP Ondor":"ULP Bula","KP Kiandarat":"ULP Bula","KP Amarsekaru":"ULP Bula","KP Effa":"ULP Bula","KP Guliguli":"ULP Bula","KP Namalomin":"ULP Bula","KP Kwamor":"ULP Bula","KP Kilmury":"ULP Bula"},
  koorNer: {"ULP Masohi":[-3.30598,128.946362],"KP Waipia":[-3.205189,129.022966],"KP Tehoru":[-3.378458,129.544625],"KP Laimu":[-3.325335,129.787728],"KP Werinama":[-3.458544,129.999793],"KP Liang":[-3.215789,128.855781],"KP Pasanea":[-2.803147,129.057908],"ULP Kairatu":[-3.3726,128.377952],"KP Rumahkay":[-3.445906,128.539606],"KP Waisamu":[-3.275719,128.315056],"ULP Piru":[-3.065181,128.194817],"KP Buano":[-3.010006,127.952125],"KP Taniwel":[-2.85185,128.476017],"KP Luhu":[-3.383408,127.983233],"ULP Kobisonta":[-2.990339,129.923799],"KP Wahai":[-2.797337,129.499636],"KP Olong":[-2.939396,129.181005],"ULP Bula":[-3.103378,130.493372],"KP Geser":[-3.879253,130.899872],"KP Keffing":[-3.869689,130.859508],"KP P. Panjang":[-4.011089,131.242244],"KP Teor":[-4.702223,131.729684],"KP Kesui":[-4.49955,131.674322],"KP Ondor":[-3.994761,131.379431],"KP Kiandarat":[-3.661194,130.829964],"KP Amarsekaru":[-4.084211,131.311231],"KP Effa":[-4.402953,131.600453],"KP Guliguli":[-3.846478,130.779117],"KP Namalomin":[-3.896829,130.92272],"KP Kwamor":[-3.864906,130.8054],"KP Kilmury":[-3.686266,130.473436]},
  jaringan: { jtm: 1792.95, sutm: 1787.77, sktm: 5.18, jtr: 1006.53, gardu: 973, kva: 71416, gh: 6 },
  aset: [
    { ulp: 'Masohi', kp: 5, jtm: 454.11, jtr: 327.73, gardu: 292, kva: 22927 },
    { ulp: 'Bula', kp: 13, jtm: 411.36, jtr: 186.00, gardu: 230, kva: 16240 },
    { ulp: 'Piru', kp: 3, jtm: 384.19, jtr: 179.79, gardu: 203, kva: 13540 },
    { ulp: 'Kairatu', kp: 3, jtm: 273.72, jtr: 137.66, gardu: 126, kva: 10301 },
    { ulp: 'Kobisonta', kp: 2, jtm: 269.58, jtr: 178.49, gardu: 122, kva: 8408 },
  ],
  /* Pembangkitan — cadangan bila tarikan langsung Google Sheets belum tersedia (monitoring 9 September 2026) */
  pembangkitFallback: { tgl: '2026-09-09', dp: 98.16, dm: 72.14, bp: 36.66, cad: 35.48, sistem: 26, spdPln: 116, spdSewa: 54 },
  /* Koordinat & nilai acuan 26 sistem kelistrikan (untuk peta; nilai DP/DM/BP diganti data langsung bila ada) */
  sistemKoor: {"PLTMG Masohi–Tehoru":{"ulp":"MASOHI","c":[-3.30598,128.946362],"dp":20,"dm":20,"bp":7.36,"st":"Aman"},"PLTD Laimu (Feeder Timur)":{"ulp":"MASOHI","c":[-3.325335,129.787728],"dp":4.84,"dm":4.17,"bp":2,"st":"Aman"},"PLTD Pasanea":{"ulp":"MASOHI","c":[-2.803147,129.057908],"dp":1.73,"dm":1.17,"bp":0.59,"st":"Aman"},"PLTD Werinama":{"ulp":"MASOHI","c":[-3.458544,129.999793],"dp":1.2,"dm":0.44,"bp":0.17,"st":"Aman"},"PLTD Olong":{"ulp":"KOBISONTA","c":[-2.939396,129.181005],"dp":11.3,"dm":10.94,"bp":6.48,"st":"Aman"},"PLTD Pasahari":{"ulp":"KOBISONTA","c":[-2.837099,129.650526],"dp":5.8,"dm":6,"bp":2.64,"st":"Aman"},"PLTD Kobisonta/Maluku Tengah":{"ulp":"KOBISONTA","c":[-2.990339,129.923799],"dp":3.49,"dm":2.05,"bp":1.17,"st":"Aman"},"PLTD Wahai":{"ulp":"KOBISONTA","c":[-2.797337,129.499636],"dp":2.71,"dm":1.47,"bp":0.64,"st":"Aman"},"PLTD Bula/Seram Bag. Timur":{"ulp":"BULA","c":[-3.103378,130.493372],"dp":5.48,"dm":5.3,"bp":3.14,"st":"Aman"},"PLTD Kiandarat":{"ulp":"BULA","c":[-3.661194,130.829964],"dp":2.67,"dm":1.64,"bp":0.63,"st":"Aman"},"PLTD Ondor":{"ulp":"BULA","c":[-3.994761,131.379431],"dp":3.8,"dm":1.14,"bp":0.71,"st":"Aman"},"PLTD Geser":{"ulp":"BULA","c":[-3.879253,130.899872],"dp":0.8,"dm":0.38,"bp":0.18,"st":"Aman"},"PLTD Kesui":{"ulp":"BULA","c":[-4.49955,131.674322],"dp":1.45,"dm":0.78,"bp":0.19,"st":"Aman"},"PLTD Amarsekaru":{"ulp":"BULA","c":[-4.084211,131.311231],"dp":1.28,"dm":0.47,"bp":0.16,"st":"Aman"},"PLTD Kilmury":{"ulp":"BULA","c":[-3.686266,130.473436],"dp":0.6,"dm":0.4,"bp":0.07,"st":"Aman"},"PLTD Teor":{"ulp":"BULA","c":[-4.702223,131.729684],"dp":0.65,"dm":0.31,"bp":0.07,"st":"Aman"},"PLTD P. Panjang":{"ulp":"BULA","c":[-4.011089,131.242244],"dp":0.49,"dm":0.2,"bp":0.06,"st":"Aman"},"PLTD Kwamor":{"ulp":"BULA","c":[-3.864906,130.8054],"dp":0.27,"dm":0.2,"bp":0.04,"st":"Aman"},"PLTD Seram Laut":{"ulp":"BULA","c":[-3.87,130.95],"dp":0.35,"dm":0.3,"bp":0.07,"st":"Aman"},"PLTD Effa":{"ulp":"BULA","c":[-4.402953,131.600453],"dp":0.2,"dm":0.17,"bp":0.04,"st":"Aman"},"PLTD Keffing":{"ulp":"BULA","c":[-3.869689,130.859508],"dp":0.23,"dm":0.14,"bp":0.03,"st":"Aman"},"PLTD Piru":{"ulp":"PIRU","c":[-3.065181,128.194817],"dp":13.95,"dm":6.3,"bp":3.94,"st":"Aman"},"PLTD Luhu":{"ulp":"PIRU","c":[-3.383408,127.983233],"dp":4.38,"dm":1.28,"bp":1.2,"st":"Siaga"},"PLTD Taniwel":{"ulp":"PIRU","c":[-2.85185,128.476017],"dp":4.08,"dm":1.73,"bp":0.75,"st":"Aman"},"PLTD Buano":{"ulp":"PIRU","c":[-3.010006,127.952125],"dp":1.36,"dm":0.68,"bp":0.28,"st":"Aman"},"PLTD Kairatu/Seram Bag. Barat":{"ulp":"KAIRATU","c":[-3.3726,128.377952],"dp":5.06,"dm":4.5,"bp":4.06,"st":"Aman"}},
  warnaUlp: { 'ULP Masohi': '#1F6FE0', 'ULP Kairatu': '#33A04A', 'ULP Piru': '#7A58D9', 'ULP Kobisonta': '#E04545', 'ULP Bula': '#1A9BD7' },
};
