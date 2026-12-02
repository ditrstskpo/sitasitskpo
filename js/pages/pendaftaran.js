// Permintaan Pendaftaran (Super Admin, v2.17.0): menyetujui atau menolak orang yang mendaftar dari halaman depan.
import { html, raw, angka, relatif } from '../core/util.js';
import { ikon } from '../core/icons.js';
import { api } from '../core/api.js';
import { judulHalaman, kosong, kotakGalat, skelTabel, pesanGalat, toast } from '../core/ui.js';
import { tabs, pokjaCepat } from '../core/komp.js';
import { tabel, bukaFormulir } from './_t34.js';

const JENIS = { pegawai: 'Pegawai Direktorat', petugas_supermonev: 'Petugas Supermonev', petugas_bank: 'Petugas Bank' };
const WARNA = { menunggu: 'b-wait', disetujui: 'b-ok', ditolak: 'b-lock' };

export async function render(el) {
  let tab = 'menunggu', baris = [];
  const pokja = await pokjaCepat();
  el.innerHTML = String(html`
    ${judulHalaman({ pill: 'Pengaturan', sorot: 'Permintaan', sisa: 'Pendaftaran',
      sub: 'Orang yang mendaftar dari halaman depan menunggu di sini. Akun baru aktif setelah Anda menyetujui; sebelum itu tidak ada data yang bisa dibuka.' })}
    <div data-tabs></div>
    <section class="card table-card rv on" data-isi style="margin-top:12px">${skelTabel(6, 6)}</section>`);
  const $ = (x) => el.querySelector(x);
  const gTabs = (n) => { $('[data-tabs]').innerHTML = String(tabs([['menunggu', 'Menunggu' + (n ? ` (${n})` : '')], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak']], tab)); };

  const gTabel = () => {
    if (!baris.length) { $('[data-isi]').innerHTML = String(kosong({ ikonNama: 'pegawai', judul: tab === 'menunggu' ? 'Tidak ada permintaan yang menunggu' : 'Belum ada data', teks: 'Permintaan baru muncul di sini dan di notifikasi Anda.' })); return; }
    $('[data-isi]').innerHTML = String(html`${tabel(baris, [
      ['Pendaftar', (r) => html`<div class="sel-utama"><b>${r.nama}</b><small>${r.email}</small></div>`],
      ['Kontak', (r) => html`<div class="sel-utama">${r.no_hp}<small class="mono nip">${r.nip || 'tanpa NIP'}</small></div>`],
      ['Unit & jenis', (r) => html`<div class="sel-utama">${r.unit_kerja || '—'}<small>${JENIS[r.jenis_diminta] || r.jenis_diminta}</small></div>`],
      ['Keterangan', (r) => (r.alasan ? html`<span title="${r.alasan}">${r.alasan.length > 70 ? r.alasan.slice(0, 70) + '…' : r.alasan}</span>` : '—')],
      ['Diajukan', (r) => relatif(r.diajukan_pada)],
      ['Status', (r) => html`<span class="badge ${WARNA[r.status]} kecil">${r.status}</span>${r.diproses_oleh_nama ? html`<small class="redup" style="display:block">oleh ${r.diproses_oleh_nama}</small>` : ''}`],
      ['', (r) => (r.status === 'menunggu' ? html`<div class="rk-aksi"><button class="btn btn-sm btn-primary" data-setuju="${r.id}">${raw(ikon('check', 16))} Setujui</button>
        <button class="btn btn-sm btn-ghost" data-tolak="${r.id}">Tolak</button></div>` : (r.catatan_proses ? html`<small class="redup">${r.catatan_proses}</small>` : '')), 'kanan'],
    ])}`);
  };
  async function muat() {
    try { const r = await api.daftarPendaftaran(tab); baris = r.baris; gTabs(r.menunggu); gTabel(); }
    catch (e) { $('[data-isi]').innerHTML = String(kotakGalat(pesanGalat(e))); }
  }
  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; gTabs(); $('[data-isi]').innerHTML = String(skelTabel(6, 6)); return muat(); }
    const s = e.target.closest('[data-setuju]'), k = e.target.closest('[data-tolak]');
    if (s) {
      const r = baris.find((x) => x.id === s.dataset.setuju);
      const pilihan = pokja.map((p) => [p.id, p.nama_pendek]);
      return bukaFormulir({ judul: 'Setujui ' + r.nama, ukuran: 'kecil', label: 'Setujui & buat akun',
        atas: String(html`<div class="info-card biru" style="margin-bottom:16px">${raw(ikon('info', 20, 'ik'))}<span>Akun <b>${r.email}</b> dibuat dan aktif. Orang ini lalu masuk dengan Google / Akun Kemensos. Unit yang ia tulis: <b>${r.unit_kerja || '—'}</b>.</span></div>`),
        data: { jenis_akses: r.jenis_diminta || 'pegawai', jabatan: 'anggota' },
        defs: [{ kolom: [{ k: 'jenis_akses', l: 'Jenis akses', tipe: 'pilih', opsi: Object.entries(JENIS), kosong: null, wajib: true },
          { k: 'pokja_id', l: 'Pokja (untuk pegawai)', tipe: 'pilih', opsi: pilihan }, { k: 'jabatan', l: 'Jabatan di Pokja', tipe: 'pilih', opsi: [['anggota', 'Anggota'], ['kapokja', 'Kapokja']], kosong: null },
          { k: 'catatan', l: 'Catatan (opsional)', tipe: 'area', lebar: true, baris: 2 }] }],
        simpan: async (o) => { await api.prosesPendaftaran(r.id, 'setuju', o); toast(`Akun ${r.nama} sudah aktif.`, 'sukses'); await muat(); } });
    }
    if (k) {
      const r = baris.find((x) => x.id === k.dataset.tolak);
      return bukaFormulir({ judul: 'Tolak ' + r.nama, ukuran: 'kecil', label: 'Tolak permintaan',
        defs: [{ kolom: [{ k: 'catatan', l: 'Alasan penolakan (opsional)', tipe: 'area', lebar: true, baris: 3 }] }],
        simpan: async (o) => { await api.prosesPendaftaran(r.id, 'tolak', o); toast('Permintaan ditolak.'); await muat(); } });
    }
  });
  gTabs(); await muat();
}
