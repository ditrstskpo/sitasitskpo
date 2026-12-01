// v2.14.0 — Menu Bersama "Profil PM": cari penerima manfaat (NIK / nama), lalu unduh profilnya
// dari awal sampai akhir atau Supermonev saja, sebagai PDF atau PowerPoint, untuk internal atau instansi luar.
import { html, raw, angka, debounce, inisial, warnaDari } from '../core/util.js';
import { ikon } from '../core/icons.js';
import { api } from '../core/api.js';
import { swr } from '../core/store.js';
import { judulHalaman, kosong, kotakGalat, pager, skelTabel, pesanGalat } from '../core/ui.js';
import { opsi, pokjaCepat } from '../core/komp.js';
import { KLASTER, PROVINSI, JENIS_BANTUAN, STATUS_USULAN, rupiah } from '../core/bnba.js';
import { bukaEksporProfil } from './_profil-ekspor.js';

const PER = 20;

export async function render(el, { query }) {
  const f = { q: (query?.get('q') || '').slice(0, 80), klaster: query?.get('klaster') || '', provinsi: '', pokja: '', status: 'terverifikasi' };
  let hal = 1, baris = [];
  const pokja = await pokjaCepat().catch(() => []);
  el.innerHTML = String(html`
    ${judulHalaman({ pill: 'Menu Bersama · 1 orang 1 profil', sorot: 'Profil PM', sisa: '— Unduh Profil Penerima Manfaat',
      sub: 'Cari penerima manfaat dengan NIK atau nama, lalu unduh profilnya: lengkap dari asesmen sampai Supermonev, atau Supermonev saja. Pilih PDF atau PowerPoint, untuk internal atau untuk instansi luar.' })}
    <div class="grid grid-3 pp-info" style="margin-bottom:20px">
      <div class="info-card">${raw(ikon('layers', 20, 'ik'))}<span><b>Lengkap (awal sampai akhir)</b><br>Data BNBA, 11 tahap SK, pencairan &amp; rekening, dokumentasi foto, dan hasil Supermonev.</span></div>
      <div class="info-card biru">${raw(ikon('clipboard-list', 20, 'ik'))}<span><b>Supermonev saja</b><br>Identitas, bantuan, hasil monitoring setiap minggu, grafik pendapatan, dan isian terakhir.</span></div>
      <div class="info-card emas">${raw(ikon('shield', 20, 'ik'))}<span><b>Internal atau instansi luar</b><br>Internal: NIK &amp; No. KK lengkap. Instansi luar: NIK, No. KK, alamat &amp; rekening disamarkan.</span></div>
    </div>
    <section class="card filter-card" style="margin-bottom:16px">
      <div class="filter-head">${raw(ikon('search', 20))}<b>Cari penerima manfaat</b><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-reset>${raw(ikon('refresh', 16))} Reset</button></div>
      <div class="filter-grid pp-filter">
        <label class="input-ikon">${raw(ikon('search', 18))}<input class="input" data-q value="${f.q}" placeholder="Ketik NIK (awalan) atau nama PM" aria-label="Cari NIK atau nama PM" autocomplete="off"></label>
        <select class="select" data-f="klaster" aria-label="Klaster">${opsi(KLASTER, f.klaster, 'Semua klaster')}</select>
        <select class="select" data-f="provinsi" aria-label="Provinsi">${opsi(PROVINSI, '', 'Semua provinsi')}</select>
        <select class="select" data-f="pokja" aria-label="Pokja">${opsi(pokja.filter((p) => p.kelompok === 'teknis').map((p) => [p.id, 'Pokja ' + p.nama_pendek]), '', 'Semua Pokja')}</select>
        <select class="select" data-f="status" aria-label="Status BNBA"><option value="terverifikasi" selected>BNBA terverifikasi</option><option value="">Semua status</option></select>
      </div></section>
    <section class="card table-card" data-tabel>${skelTabel(6, 5)}</section>`);
  const $ = (q) => el.querySelector(q);

  const gambar = (d) => {
    baris = d.baris;
    if (!d.baris.length) {
      $('[data-tabel]').innerHTML = String(kosong({ ikonNama: 'user-circle', judul: f.q ? 'PM tidak ditemukan' : 'Belum ada PM', teks: f.q ? 'Periksa kembali NIK atau nama, atau ubah saringan.' : 'Ubah saringan untuk menampilkan penerima manfaat.' }));
      return;
    }
    $('[data-tabel]').innerHTML = String(html`<div class="card-head" style="padding:20px 20px 8px"><h2 class="card-title">Penerima Manfaat</h2><span class="badge b-proc">${angka(d.total)} PM</span></div>
      <div class="table-wrap"><table class="tbl pp-tabel"><thead><tr><th>Penerima manfaat</th><th>Klaster &amp; wilayah</th><th>Bantuan</th><th>Posisi</th><th class="aksi">Unduh profil</th></tr></thead><tbody>
      ${d.baris.map((b) => html`<tr>
        <td style="min-width:230px"><div class="sel-id"><span class="avatar" style="--c:${warnaDari(b.nama)}">${inisial(b.nama)}</span>
          <span><a href="#/pm/${b.nik}" class="tautan"><b>${b.nama}</b></a><small class="mono">${b.nik}</small><small><span class="titik-pokja" style="--c:${b.pokja?.warna}"></span>Pokja ${b.pokja?.nama_pendek || '—'}</small></span></div></td>
        <td>${b.klaster_ppks ? html`<span class="badge b-gold kecil">${b.klaster_ppks}</span>` : '—'}<small class="redup" style="display:block;margin-top:4px">${[b.ktp_kabkota, b.ktp_provinsi].filter(Boolean).join(', ') || '—'}</small></td>
        <td>${JENIS_BANTUAN[b.jenis_bantuan] || '—'}<small class="redup angka" style="display:block">${rupiah(b.nilai_bantuan)}</small></td>
        <td>${b.usulan?.status === 'selesai' ? html`<span class="badge b-ok kecil">${raw(ikon('check-circle', 13))} Sudah cair</span>` : b.usulan?.status === 'proses' ? html`<span class="badge b-proc kecil">Tahap ${b.usulan.tahap_aktif}</span>` : html`<span class="badge b-lock kecil">${STATUS_USULAN[b.usulan?.status]?.l || b.usulan?.status || '—'}</span>`}</td>
        <td class="aksi"><div class="pp-aksi">
          <button type="button" class="btn btn-sm btn-primary" data-unduh="lengkap" data-nik="${b.nik}">${raw(ikon('download', 15))} Lengkap</button>
          <button type="button" class="btn btn-sm btn-secondary" data-unduh="smv" data-nik="${b.nik}">${raw(ikon('clipboard-list', 15))} Supermonev</button>
          <a class="btn btn-sm btn-ghost" href="#/pm/${b.nik}">${raw(ikon('eye', 15))} Lihat</a></div></td></tr>`)}
      </tbody></table></div>${d.total > PER ? pager({ hal, total: d.total, per: PER }) : ''}`);
  };
  async function muat() {
    try { await swr('bnba:profil:' + JSON.stringify({ f, hal }), () => api.daftarBnba({ ...f, hal, per: PER }), gambar, { ttl: 30_000 }); }
    catch (e) { $('[data-tabel]').innerHTML = String(kotakGalat(pesanGalat(e))); }
  }
  el.addEventListener('input', debounce((e) => { if (e.target.matches('[data-q]')) { f.q = e.target.value.trim(); hal = 1; muat(); } }, 300));
  el.addEventListener('change', (e) => { const x = e.target.closest('[data-f]'); if (x) { f[x.dataset.f] = x.value; hal = 1; muat(); } });
  el.addEventListener('click', (e) => {
    const u = e.target.closest('[data-unduh]');
    if (u) { const b = baris.find((x) => x.nik === u.dataset.nik); return bukaEksporProfil({ nik: u.dataset.nik, nama: b?.nama || '', cakupan: u.dataset.unduh }); }
    if (e.target.closest('[data-reset]')) {
      Object.assign(f, { q: '', klaster: '', provinsi: '', pokja: '', status: 'terverifikasi' });
      $('[data-q]').value = ''; el.querySelectorAll('[data-f]').forEach((x) => { x.value = f[x.dataset.f]; });
      hal = 1; return muat();
    }
    const h = e.target.closest('[data-hal]'); if (h) { hal = Number(h.dataset.hal); muat(); el.querySelector('[data-tabel]').scrollIntoView({ block: 'start' }); }
  });
  await muat();
}
