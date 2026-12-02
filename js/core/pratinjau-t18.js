// MODE PRATINJAU — v2.17.0: kehadiran (siapa yang online) dan pendaftaran mandiri. Meniru SETUP_SUPABASE_TAHAP18.sql.
// Di pratinjau hanya ada satu browser, jadi "pegawai yang online" disimulasikan: sebagian pegawai contoh tampil online.
import { _dalam as I } from './adapter-pratinjau.js';

const d = () => I.db;
const g = (m, c) => I.galat(m, c);
const POKJA = (id) => d().pengguna_pokja.filter((x) => x.pengguna_id === id).map((x) => I.pokjaById(x.pokja_id)).filter(Boolean).map((k) => k.nama_pendek).join(', ') || null;

// pegawai contoh yang "sedang online" (tetap, supaya tampilan bisa diuji): urutan genap di daftar pegawai aktif selain saya
const simulasiOnline = () => d().pengguna.filter((u) => u.aktif && u.jenis_akses === 'pegawai' && u.id !== I.sayaAktif()?.id).filter((_, i) => i % 2 === 0).map((u) => u.id);

export async function denyutKehadiran() { return null; }
export async function akhiriKehadiran() { return null; }
export async function daftarOnline() {
  await I.tunggu(60);
  if (!I.isPeg()) throw g('Akses ditolak.', '42501');
  const on = new Set(simulasiOnline());
  return d().pengguna.filter((u) => on.has(u.id)).map((u) => ({ id: u.id, nama: u.nama, pokja: POKJA(u.id) })).sort((a, b) => a.nama.localeCompare(b.nama));
}
export const onlinePratinjau = (id) => simulasiOnline().includes(id);

// ---- pendaftaran mandiri
const daftarReq = () => (d().pendaftaran ||= []);
export async function ajukanPendaftaran(p) {
  await I.tunggu(250);
  if (String(p.situs || '').trim()) return { status: 'diterima' };
  const nama = String(p.nama || '').trim(), email = String(p.email || '').trim().toLowerCase();
  let hp = String(p.no_hp || '').replace(/[^0-9+]/g, '').replace(/^\+?62/, '0');
  const nip = String(p.nip || '').replace(/\D/g, '') || null;
  if (nama.length < 3 || nama.length > 120) throw g('Tulis nama lengkap Anda.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw g('Tulis alamat email dengan benar.');
  if (!/^0[0-9]{8,13}$/.test(hp)) throw g('Tulis nomor HP/WhatsApp dengan benar (mis. 0812xxxxxxx).');
  if (nip && nip.length !== 18) throw g('NIP harus 18 angka (kosongkan bila tidak ada).');
  if (d().pengguna.some((u) => u.email === email || u.email_kemensos === email)) return { status: 'diterima' };
  const kmn = /@(kemensos|kemsos)\.go\.id$/.test(email);
  const lama = daftarReq().find((x) => x.status === 'menunggu' && (x.email || x.email_kemensos) === email);
  const isi = { nama, no_hp: hp, nip, unit_kerja: String(p.unit_kerja || '').trim().slice(0, 160) || null, jenis_diminta: p.jenis_diminta === 'petugas_supermonev' ? 'petugas_supermonev' : 'pegawai',
    pokja_diminta: p.pokja_diminta || null, alasan: String(p.alasan || '').trim().slice(0, 600) || null };
  if (lama) Object.assign(lama, isi, { diajukan_pada: I.sekarang() });
  else daftarReq().push({ id: I.uid(), email: kmn ? null : email, email_kemensos: kmn ? email : null, ...isi, status: 'menunggu', diajukan_pada: I.sekarang(), diproses_pada: null, catatan_proses: null, diproses_oleh_nama: null });
  d().pengguna.filter((u) => u.peran_sistem === 'super_admin' && u.aktif).forEach((u) => I.kirimNotif(u.id, 'info', 'Permintaan pendaftaran baru', `${nama} (${email}) mengajukan akses SITASI TSKPO.`, '#/pengaturan/pendaftaran'));
  I.simpan();
  return { status: 'diterima' };
}
export async function daftarPendaftaran(status = 'menunggu') {
  await I.tunggu(120);
  if (!I.isSA()) throw g('Hanya Super Admin yang dapat melihat permintaan pendaftaran.', '42501');
  const semua = daftarReq();
  const baris = semua.filter((x) => !status || status === 'semua' || x.status === status).sort((a, b) => String(b.diajukan_pada).localeCompare(String(a.diajukan_pada)))
    .map((x) => ({ ...x, email: x.email || x.email_kemensos, pokja_nama: x.pokja_diminta ? I.pokjaById(x.pokja_diminta)?.nama_pendek : null }));
  return { menunggu: semua.filter((x) => x.status === 'menunggu').length, baris };
}
export async function prosesPendaftaran(id, aksi, data = {}) {
  await I.tunggu(250);
  if (!I.isSA()) throw g('Hanya Super Admin yang dapat memproses pendaftaran.', '42501');
  const r = daftarReq().find((x) => x.id === id);
  if (!r) throw g('Permintaan tidak ditemukan.');
  if (r.status !== 'menunggu') throw g('Permintaan ini sudah diproses.');
  const saya = I.sayaAktif();
  if (aksi === 'tolak') { Object.assign(r, { status: 'ditolak', diproses_pada: I.sekarang(), diproses_oleh_nama: saya.nama, catatan_proses: String(data.catatan || '').trim() || null }); I.log('UPDATE', 'pendaftaran_akun', r.id, null, { status: 'ditolak' }); I.simpan(); return { status: 'ditolak' }; }
  if (aksi !== 'setuju') throw g('Aksi tidak dikenal.');
  const jenis = ['pegawai', 'petugas_supermonev', 'petugas_bank'].includes(data.jenis_akses) ? data.jenis_akses : 'pegawai';
  const email = r.email || r.email_kemensos;
  if (d().pengguna.some((u) => u.email === email || u.email_kemensos === email)) throw g(`Email ${email} sudah terdaftar sebagai pengguna.`);
  const u = { id: 'pg-' + I.uid().slice(0, 8), auth_id: null, login_terakhir: null, simulasi: null, dibuat_pada: I.sekarang(), email: r.email, email_kemensos: r.email_kemensos, nama: r.nama, nip: r.nip,
    no_hp: r.no_hp, jenis_akses: jenis, juga_supermonev: false, peran_sistem: null, aktif: true, catatan: 'Mendaftar mandiri dari halaman depan' + (r.unit_kerja ? '; ' + r.unit_kerja : ''), super_admin_slot: null };
  d().pengguna.push(u);
  if (jenis === 'pegawai' && data.pokja_id) d().pengguna_pokja.push({ pengguna_id: u.id, pokja_id: data.pokja_id, jabatan: data.jabatan === 'kapokja' ? 'kapokja' : 'anggota' });
  Object.assign(r, { status: 'disetujui', diproses_pada: I.sekarang(), diproses_oleh_nama: saya.nama, pengguna_id: u.id, catatan_proses: String(data.catatan || '').trim() || null });
  I.log('INSERT', 'pengguna', u.id, null, { dari: 'pendaftaran_akun' });
  I.simpan();
  return { status: 'disetujui', pengguna_id: u.id };
}
