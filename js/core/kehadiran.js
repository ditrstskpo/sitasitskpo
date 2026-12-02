// Kehadiran (online): selama SITASI terbuka dan terlihat, kirim denyut tiap ±45 detik. Pegawai lain dianggap online bila
// denyut terakhirnya < 2 menit. Tidak menyimpan riwayat; hanya "terakhir terlihat" per orang.
import { api } from './api.js';

const JEDA_MS = 45_000;
let pewaktu = null;

const denyut = () => { if (document.visibilityState === 'visible') api.denyutKehadiran().catch(() => {}); };
const saatTampil = () => { if (document.visibilityState === 'visible') denyut(); };

export function mulaiKehadiran() {
  if (pewaktu) return;
  denyut();
  pewaktu = setInterval(denyut, JEDA_MS);
  document.addEventListener('visibilitychange', saatTampil);
}
export function hentikanKehadiran() {
  if (pewaktu) { clearInterval(pewaktu); pewaktu = null; }
  document.removeEventListener('visibilitychange', saatTampil);
}
