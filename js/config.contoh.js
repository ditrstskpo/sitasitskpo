// CONTOH. Instalasi baru: salin file ini menjadi js/config.js lalu isi nilainya.
// Upgrade: JANGAN timpa js/config.js milik Anda; file contoh ini tidak dipakai aplikasi.
// =====================================================================
// KONFIGURASI SITASI TSKPO
// Isi dua nilai di bawah dari Supabase → Project Settings → Data API / API Keys.
// Hanya kunci PUBLIK (anon / publishable). JANGAN PERNAH menaruh service_role
// atau secret key di sini: file ini terlihat oleh siapa pun di internet.
//
// Bila dua nilai ini dikosongkan, aplikasi berjalan dalam MODE PRATINJAU
// (data contoh di browser, tanpa basis data) untuk mengecek tampilan.
// =====================================================================
export const CONFIG = {
  SUPABASE_URL: '',          // contoh: 'https://abcdefghijkl.supabase.co'
  SUPABASE_ANON_KEY: '',     // contoh: 'eyJhbGciOi...' atau 'sb_publishable_...'

  // Alamat Web App Apps Script (berakhiran /exec) untuk berkas Google Drive, notifikasi WA/email,
  // dan migrasi dari Google Sheets. Boleh dikosongkan dulu; fitur lain tetap berjalan.
  GAS_URL: '',

  NAMA_APLIKASI: 'SITASI TSKPO',

  // Domain email yang boleh memakai "Masuk dengan Akun Kemensos" (tanpa Google).
  DOMAIN_EMAIL: ['kemensos.go.id', 'kemsos.go.id'],
  // Ke mana kode masuk Akun Kemensos dikirim: 'whatsapp' (bawaan sejak 2.11.0, perlu Send Email Hook — lihat panduan)
  // atau 'email' (cara lama lewat SMTP). Hanya mengubah tulisan di halaman masuk; pengirimnya diatur di Supabase.
  KODE_MASUK_LEWAT: 'whatsapp',
  // Jumlah angka kode masuk. Samakan dengan Supabase → Authentication → Sign In / Providers → Email → Email OTP Length (disarankan 6).
  PANJANG_KODE_EMAIL: 6,

  // Keluar otomatis bila tidak ada aktivitas selama sekian jam (bawaan 4).
  IDLE_JAM: 4,
  VERSI: '2.18.0',
  // v2.18.0: rekomendasi petugas per PM, penugasan per PM, kondisi barang per barang, PDF Master BNBA, rekap pendamping Aster, dok online global, chat privat + @nama.
  // v2.17.0: kepegawaian pusat tabel NIP/golongan, peta PPPK, pegawai online di Pesan, daftar akun mandiri (disetujui Super Admin)
  // v2.16.0: Jadwal Pegawai diisi sendiri (otomatis atas nama akun); Kapokja, TU, Super Admin mengisi untuk pegawai lain

  // Berkas aset resmi dari Direktorat (letakkan di folder assets/)
  LOGO: 'assets/logo-sitasi.png',
  // v2.15.0: logo Kementerian Sosial di samping logo SITASI pada berkas PPTX dan PDF
  LOGO_KEMENSOS: 'assets/logo-kemensos.png',
  FOTO_GEDUNG: 'assets/gedung-kemensos.jpg',
};
