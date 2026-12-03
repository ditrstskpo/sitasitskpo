// Dok "Sedang online" (v2.18.0): muncul di semua halaman setelah masuk, tanpa harus membuka Pesan & Komunikasi.
// Klik nama → jendela obrolan mini langsung terbuka (pesan pribadi; riwayat selalu tersimpan sampai pengirimnya menghapus sendiri).
import { html, raw, inisial } from './util.js';
import { ikon } from './icons.js';
import { api } from './api.js';
import { state } from './store.js';
import { isPegawai } from './peran.js';
import { pesanGalat, toast } from './ui.js';

const JEDA_MS = 30_000;
let akar = null, pewaktu = null, daftar = [], terbuka = false, utas = null, lepasLangganan = null, idUtasAktif = null, kecilkan = false;

const disembunyikan = () => {
  const h = location.hash || '';
  return !state.sesi || !isPegawai(state.sesi) || h.startsWith('#/pesan') || h === '' || h === '#/' || h.startsWith('#/masuk') || h.startsWith('#/daftar') || h.startsWith('#/ditolak');
};
const wadah = () => {
  if (akar) return akar;
  akar = document.createElement('aside');
  akar.className = 'dok-on'; akar.setAttribute('aria-label', 'Pegawai yang sedang online');
  document.body.appendChild(akar);
  akar.addEventListener('click', onKlik);
  return akar;
};

function gambar() {
  const a = wadah();
  if (disembunyikan()) { a.hidden = true; return; }
  a.hidden = false;
  const n = daftar.length;
  a.innerHTML = String(html`
    ${idUtasAktif ? html`<section class="dok-obrolan" aria-label="Obrolan"><div data-dok-utas></div></section>` : ''}
    <div class="dok-kotak ${terbuka ? 'buka' : ''}">
      ${terbuka ? html`<div class="dok-daftar" role="list">${n ? daftar.map((u) => html`<button type="button" role="listitem" class="dok-baris" data-dok-id="${u.id}" title="Kirim pesan ke ${u.nama}">
          <span class="av">${inisial(u.nama)}<i class="on-dot"></i></span><span class="nm"><b>${u.nama}</b><small>${u.pokja || 'Pegawai'}</small></span></button>`)
          : html`<p class="dok-sepi">Belum ada pegawai lain yang online.</p>`}</div>` : ''}
      <button type="button" class="dok-pil" data-dok-pil aria-expanded="${terbuka}" aria-label="Pegawai online: ${n}. Klik untuk ${terbuka ? 'menutup' : 'membuka'} daftar">
        <span class="on-titik ${n ? '' : 'mati'}"></span><span>${n} online</span>${raw(ikon(terbuka ? 'chevron-down' : 'chevron-up', 16))}</button>
    </div>`);
  if (idUtasAktif && utas?.el) a.querySelector('[data-dok-utas]').replaceWith(utas.el);
}

async function muat() {
  if (disembunyikan() || document.visibilityState !== 'visible') return;
  try { daftar = await api.daftarOnline(); if (!(idUtasAktif && utas)) gambar(); else { const p = akar.querySelector('.dok-pil span:nth-child(2)'); if (p) p.textContent = daftar.length + ' online'; } } catch { /* fitur pendukung: diam bila gagal */ }
}

async function bukaObrolan(uid) {
  try {
    const cp = await api.bukaPribadi(uid);
    tutupObrolan();
    const { pasangUtas } = await import('../pages/_pesan.js');
    const el = document.createElement('div');
    el.className = 'dok-utas-isi';
    idUtasAktif = cp.id;
    utas = { el, ...pasangUtas(el, { id: cp.id, judul: cp.judul, sub: 'Pesan pribadi', tinggi: '420px' }) };
    // tombol tutup di kepala utas
    const kepala = el.querySelector('.utas-kepala');
    kepala?.insertAdjacentHTML('beforeend', `<button class="btn btn-icon" data-dok-tutup aria-label="Tutup obrolan">${ikon('x', 18)}</button>`);
    try { lepasLangganan = await api.langgananTabel('pesan', (p) => utas?.tambah(p)); } catch { /* realtime opsional */ }
    terbuka = false; gambar(); setTimeout(() => utas?.fokus(), 60);
  } catch (e) { toast(pesanGalat(e), 'galat'); }
}
function tutupObrolan() {
  try { lepasLangganan?.(); } catch {}
  lepasLangganan = null; utas = null; idUtasAktif = null;
}

function onKlik(e) {
  if (e.target.closest('[data-dok-pil]')) { terbuka = !terbuka; gambar(); if (terbuka) muat(); return; }
  const b = e.target.closest('[data-dok-id]'); if (b) return bukaObrolan(b.dataset.dokId);
  if (e.target.closest('[data-dok-tutup]')) { tutupObrolan(); gambar(); }
}

export function mulaiDokOnline() {
  if (pewaktu) return;
  wadah();
  muat().then(gambar);
  pewaktu = setInterval(muat, JEDA_MS);
  window.addEventListener('hashchange', gambarSegar);
  document.addEventListener('visibilitychange', muat);
}
const gambarSegar = () => { if (disembunyikan()) { if (idUtasAktif) { tutupObrolan(); } } gambar(); if (!disembunyikan() && !daftar.length) muat(); };
export function hentikanDokOnline() {
  if (pewaktu) { clearInterval(pewaktu); pewaktu = null; }
  window.removeEventListener('hashchange', gambarSegar);
  document.removeEventListener('visibilitychange', muat);
  tutupObrolan(); daftar = []; terbuka = false;
  if (akar) { akar.remove(); akar = null; }
}
void kecilkan;
