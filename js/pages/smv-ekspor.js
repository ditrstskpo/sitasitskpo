// Ekspor Supermonev (PRD 5.4): PPTX 3 slide per PM per bulan (slide 1: keberhasilan, keuangan, kendala; slide 2: situasi
// barang & permodalan — keduanya dari minggu terakhir pada bulan itu; slide 3 (v2.11.0): grafik pendapatan per minggu
// dalam satu bulan) + slide sampul, Excel, dan cetak/PDF. Pratinjau slide tampil di "panggung" gelap dengan lampu sorot
// dan kartu miring 3D. Hanya isian TERVERIFIKASI yang diekspor; NIK lengkap (internal) atau disamarkan (instansi luar).
import { html, raw, angka, tanggal, hariIni, debounce } from '../core/util.js';
import { ikon } from '../core/icons.js';
import { api, modePratinjau } from '../core/api.js';
import { judulHalaman, kotakGalat, pesanGalat, toast, tombolMuat, kosong, bukaModal } from '../core/ui.js';
import { opsi, pokjaCepat, namaUnduhan } from '../core/komp.js';
import { pasangEfek, segarkanEfek } from '../core/efek.js';
import { unduhExcel } from '../core/xlsx.js';
import { ambilBerkas } from '../core/berkas.js';
import { rupiah, JENIS_BANTUAN, KLASTER } from '../core/bnba.js';
import { PROVINSI } from './_t34.js';
import { HASIL, URUT_HASIL, lencanaHasil, labelPutaran, namaBulan, grafikMingguan, aturMingguan, mingguanAktif, daftarPutaran, namaPutaran } from './_smv.js';
import { CONFIG } from '../config.js';
import { teksKondisiRinci } from './_kondisi-barang.js';

const nikSamar = (n) => (n && n.length >= 8 ? n.slice(0, 4) + '••••••••' + n.slice(-4) : n || '—');
// v2.14.0: NIK lengkap untuk internal Direktorat; disamarkan bila dipilih "Untuk instansi luar"
let samarkanNik = false;
const tampilNik = (n) => (samarkanNik ? nikSamar(n) : n || '—');
const pct = (x) => (x == null ? '—' : (x > 0 ? '+' : '') + angka(x) + '%');

// ---------------------------------------------------------------- pratinjau slide (HTML, juga untuk cetak/PDF)
function slide1(r) {
  const h = HASIL[r.hasil] || {};
  return html`<div class="slide" style="--t:${h.t};--x:${h.x};--c:${h.c}">
    <div class="sl-kepala"><span class="sl-pita">Supermonev · ${r.label_putaran || labelPutaran(r.putaran)}</span><b>${r.nama}</b><small>${tampilNik(r.nik)} · ${r.pokja_nama} · ${[r.kabkota, r.provinsi].filter(Boolean).join(', ')}</small></div>
    <div class="sl-isi tiga">
      <div class="sl-kotak hasil"><small>1 · Keberhasilan</small><span class="sl-lencana">${h.l || '—'}</span><p>${h.k || ''}</p>
        <p class="sl-redup">Usaha ${r.usaha_berjalan ? 'berjalan' : 'tidak berjalan'}${r.usaha_berjalan ? (r.usaha_berubah ? ' · berubah ke: ' + (r.usaha_baru || '—') : ' · jenis usaha sama') : ''}</p></div>
      <div class="sl-kotak"><small>2 · Keuangan per bulan</small>
        <div class="sl-batang"><div><i style="--h:${Math.max(4, Math.min(100, (r.dasar_pendapatan || 0) / Math.max(r.dasar_pendapatan || 0, r.pendapatan_bersih || 0, 1) * 100))}%;--c:#9AA6B2"></i><span>Sebelum</span><b>${rupiah(r.dasar_pendapatan)}</b></div>
          <div><i style="--h:${Math.max(4, Math.min(100, (r.pendapatan_bersih || 0) / Math.max(r.dasar_pendapatan || 0, r.pendapatan_bersih || 0, 1) * 100))}%;--c:${h.c || '#17824A'}"></i><span>Bulan ini</span><b>${rupiah(r.pendapatan_bersih)}</b></div></div>
        <p class="sl-angka">${pct(r.kenaikan)}</p><p class="sl-redup">Kotor ${rupiah(r.pendapatan_kotor)} · keluar ${rupiah(r.pengeluaran)} · +${angka(r.tambah_pekerja || 0)} pekerja</p></div>
      <div class="sl-kotak"><small>3 · Kendala</small><p class="sl-kutip">${r.ringkasan_kendala || r.kendala || 'Tidak ada kendala tercatat.'}</p>
        ${(r.kategori_kendala || []).length ? html`<p class="sl-chip">${r.kategori_kendala.join(' · ')}</p>` : ''}${r.perkembangan ? html`<p class="sl-redup">Perkembangan: ${r.perkembangan}</p>` : ''}</div>
    </div>
    <div class="sl-kaki">Kunjungan ${tanggal(r.tgl_kunjungan)} · Petugas ${r.petugas_nama || '—'} · Diverifikasi ${r.diverifikasi_nama || '—'}<span>SITASI TSKPO · Dit. RSTSKPO</span></div></div>`;
}
function slide2(r) {
  const inv = r.belanja?.inventaris || [];
  return html`<div class="slide">
    <div class="sl-kepala"><span class="sl-pita">Supermonev · ${r.label_putaran || labelPutaran(r.putaran)}</span><b>${r.nama}</b><small>Situasi barang &amp; permodalan</small></div>
    <div class="sl-isi dua">
      <div class="sl-kotak"><small>4 · Situasi barang bantuan</small><span class="sl-lencana netral">${r.kondisi_barang || '—'}</span>
        ${(r.kondisi_rinci || []).length ? html`<ul class="sl-rinci">${r.kondisi_rinci.slice(0, 6).map((x) => html`<li><b>${x.nama}</b>${x.sumber === 'tambahan' ? ' (tambahan)' : ''}: ${x.kondisi || '—'}</li>`)}</ul>` : ''}
        <p class="sl-redup">${r.catatan_barang || ''}</p><p><b>Bantuan:</b> ${JENIS_BANTUAN[r.jenis_bantuan] || r.jenis_bantuan || '—'} · ${rupiah(r.nilai_bantuan)}</p><p class="sl-redup">${r.rincian_barang || ''}</p>
        ${inv.length ? html`<table class="sl-tabel"><tr><th>Barang</th><th>Jml</th><th>Nilai</th></tr>${inv.slice(0, 4).map((x) => html`<tr><td>${x.nama}</td><td>${x.jumlah} ${x.satuan || ''}</td><td>${rupiah(x.nilai)}</td></tr>`)}</table>
          <p class="sl-redup">Verifikasi belanja: ${r.belanja?.status === 'terverifikasi' ? 'terverifikasi' : r.belanja?.status || 'belum'}</p>` : html`<p class="sl-redup">Daftar inventaris belum diunggah.</p>`}</div>
      <div class="sl-kotak"><small>5 · Permodalan</small><p class="sl-angka">${rupiah(r.modal_usaha)}</p><p class="sl-redup">Modal usaha saat ini · sumber: ${r.sumber_modal || '—'}</p>
        ${r.perkembangan ? html`<p><b>Perkembangan usaha:</b> ${r.perkembangan}</p>` : ''}<p class="sl-redup">Foto PM, usaha, dan kegiatan monitoring ada di slide 4.</p></div>
    </div>
    <div class="sl-kaki">Rekap Supermonev · ${hariIni()}<span>SITASI TSKPO · Dit. RSTSKPO</span></div></div>`;
}

// v2.11.0: satu kelompok = satu PM pada satu bulan; slide 1–2 memakai minggu terakhir yang terverifikasi pada bulan itu
export function kelompokkan(rows) {
  const m = new Map();
  for (const r of rows) { const k = r.bnba_id + '|' + (r.bulan || String(r.jatuh_tempo || r.tgl_kunjungan || '').slice(0, 7)); (m.get(k) || m.set(k, []).get(k)).push(r); }
  return [...m.values()].map((ms) => {
    ms.sort((a, b) => a.putaran - b.putaran);
    const akhir = ms[ms.length - 1], bulan = akhir.bulan || String(akhir.jatuh_tempo || akhir.tgl_kunjungan || '').slice(0, 7);
    const jadwal = (akhir.jadwal_bulan || []).length ? akhir.jadwal_bulan
      : ms.map((x) => ({ putaran: x.putaran, label: x.label_putaran, jatuh_tempo: x.jatuh_tempo, pendapatan_bersih: x.pendapatan_bersih, hasil: x.hasil, status: 'terverifikasi' }));
    const nilai = ms.map((x) => Number(x.pendapatan_bersih)).filter((x) => Number.isFinite(x));
    const rata = nilai.length ? Math.round(nilai.reduce((a, x) => a + x, 0) / nilai.length) : null;
    return { ...akhir, akhir, minggu: ms, bulan, jadwal, rata_bersih: rata,
      perubahan_bulan: rata != null && akhir.dasar_pendapatan > 0 ? Math.round(((rata - akhir.dasar_pendapatan) / akhir.dasar_pendapatan) * 1000) / 10 : null };
  });
}
const tglPendek = (v) => (v ? new Date(String(v).slice(0, 10) + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '');
const ketMinggu = (j) => (j.status === 'terverifikasi' ? HASIL[j.hasil]?.l || '—' : j.jatuh_tempo > hariIni() ? 'Belum jatuh tempo' : 'Belum terverifikasi');
const mg = (j) => `${(j.label || labelPutaran(j.putaran)).replace('Minggu ke-', 'Mg ')} · ${tglPendek(j.jatuh_tempo)}`;
function slide3(g) {
  const titik = g.jadwal.map((j) => ({ putaran: j.putaran, jatuh_tempo: j.jatuh_tempo, nilai: j.status === 'terverifikasi' ? j.pendapatan_bersih : null, hasil: j.hasil, nanti: j.jatuh_tempo > hariIni() }));
  return html`<div class="slide">
    <div class="sl-kepala"><span class="sl-pita">Supermonev · Grafik per minggu</span><b>${g.nama}</b><small>${namaBulan(g.bulan)} · ${g.pokja_nama || ''} · ${[g.kabkota, g.provinsi].filter(Boolean).join(', ')}</small></div>
    <div class="sl-isi dua-satu">
      <div class="sl-kotak sl-grafik"><small>6 · Pendapatan bersih per minggu — ${namaBulan(g.bulan)}</small>${grafikMingguan(titik, { dasar: g.dasar_pendapatan, tinggi: 300, lebar: 520, jenis: 'batang' })}</div>
      <div class="sl-kotak"><small>7 · Rincian minggu</small>
        <table class="sl-minggu"><tr><th>Minggu</th><th>Bersih</th><th>Hasil</th></tr>
          ${g.jadwal.map((j) => html`<tr><td>${mg(j)}</td><td class="k">${j.status === 'terverifikasi' ? rupiah(j.pendapatan_bersih) : '—'}</td><td>${ketMinggu(j)}</td></tr>`)}</table>
        <div class="sl-ringkas-bulan"><span>Rata-rata bulan ini</span><b>${g.rata_bersih == null ? '—' : rupiah(g.rata_bersih)}</b>
          <span class="sl-redup">Sebelum bantuan ${rupiah(g.dasar_pendapatan)} · perubahan ${pct(g.perubahan_bulan)}</span></div></div>
    </div>
    <div class="sl-kaki">${namaBulan(g.bulan)} · ${angka(g.minggu.length)} dari ${angka(g.jadwal.length)} minggu terverifikasi<span>SITASI TSKPO · Dit. RSTSKPO</span></div></div>`;
}

// v2.15.0: slide 4 — tiga kolom foto (PM, usaha, kegiatan Supermonev) diisi otomatis dari isian bulan itu.
// Foto PM: isian Supermonev → bila kosong, Foto Profil PM (Dokumentasi PM). Kolom tetap ada walau fotonya belum ada.
export const KOLOM_FOTO = [['pm', 'Foto PM'], ['usaha', 'Foto usaha'], ['kegiatan', 'Foto kegiatan Supermonev']];
export function fotoKelompok(g) {
  const mg = [...(g.minggu || [g.akhir || g])].reverse(), ambil = (k) => { for (const x of mg) if ((x[k] || []).length) return x[k][0]; return null; };
  return { pm: ambil('foto_pm') || g.akhir?.foto_profil || g.foto_profil || null, usaha: ambil('foto'), kegiatan: ambil('foto_kegiatan') };
}
function slide4(g) {
  const f = fotoKelompok(g);
  return html`<div class="slide">
    <div class="sl-kepala"><span class="sl-pita">Supermonev · Dokumentasi</span><b>${g.nama}</b><small>${namaBulan(g.bulan)} · ${g.pokja_nama || ''} · ${[g.kabkota, g.provinsi].filter(Boolean).join(', ')}</small></div>
    <div class="sl-isi tiga sl-dok">${KOLOM_FOTO.map(([k, l], i) => html`<div class="sl-kotak"><small>${8 + i} · ${l}</small>
      ${f[k] ? html`<img data-gambar-slide="${f[k]}" alt="${l} ${g.nama}">` : html`<span class="sl-kosong">${l} belum diunggah</span>`}</div>`)}</div>
    <div class="sl-kaki">Kunjungan ${tanggal(g.akhir?.tgl_kunjungan)} · Petugas ${g.akhir?.petugas_nama || '—'}<span>SITASI TSKPO · Dit. RSTSKPO</span></div></div>`;
}

// ---------------------------------------------------------------- PPTX
let janjiPptx;
export function muatPptx() {
  janjiPptx ||= new Promise((ok, gagal) => {
    if (window.PptxGenJS) return ok(window.PptxGenJS);
    const sc = document.createElement('script');
    sc.src = 'js/vendor/pptxgen.bundle.js';
    sc.onload = () => (window.PptxGenJS ? ok(window.PptxGenJS) : gagal(new Error('Pustaka PowerPoint gagal dimuat.')));
    sc.onerror = () => { janjiPptx = null; gagal(new Error('Pustaka PowerPoint (js/vendor/pptxgen.bundle.js) tidak ditemukan. Pastikan folder js/vendor ikut diunggah ke GitHub.')); };
    document.head.appendChild(sc);
  });
  return janjiPptx;
}
export const blobKeData = (blob) => new Promise((ok, gagal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = gagal; r.readAsDataURL(blob); });
export async function fotoData(id) {
  const r = await ambilBerkas(id);
  if (!r.blob) return null;
  let url = await blobKeData(r.blob);
  if (/^data:image\/(png|jpe?g)/.test(url)) return url;
  // SVG / format lain → gambar ulang sebagai PNG
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth || 640; c.height = img.naturalHeight || 420;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}
// v2.15.0: logo Kemensos + SITASI berdampingan, dan foto dipotong pas bingkai (tidak gepeng)
const muatImg = (url) => new Promise((ok, gagal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = gagal; im.src = url; });
/** Potong bagian tengah gambar agar rasionya sama dengan bingkai (seperti object-fit: cover). Hasil JPEG data URL. */
export async function potongPas(url, rasio, lebarMaks = 1400) {
  const im = await muatImg(url); const w = im.naturalWidth || 640, h = im.naturalHeight || 420;
  let sw = w, sh = w / rasio; if (sh > h) { sh = h; sw = h * rasio; }
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.min(lebarMaks, Math.round(sw))); c.height = Math.max(1, Math.round(c.width / rasio));
  const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(im, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.88);
}
/** Foto berkas → JPEG yang sudah dipotong pas rasio bingkai (null bila gagal). */
export async function fotoPas(id, rasio) { try { const u = await fotoData(id); return u ? await potongPas(u, rasio) : null; } catch { return null; } }
/** Logo Kemensos & SITASI: { kemensos: {data, rasio}, sitasi: {data, rasio} } (yang gagal dimuat bernilai null). */
export async function muatLogo() {
  const ambil = async (u) => {
    try { if (!u) return null; const r = await fetch(u); if (!r.ok) return null; const data = await blobKeData(await r.blob()); const im = await muatImg(data);
      return { data, rasio: (im.naturalWidth || 1) / (im.naturalHeight || 1) }; } catch { return null; }
  };
  const [kemensos, sitasi] = await Promise.all([ambil(CONFIG.LOGO_KEMENSOS || 'assets/logo-kemensos.png'), ambil(CONFIG.LOGO)]);
  return { kemensos, sitasi };
}
/** Hiasan sampul (v2.15.0, sesuai contoh): dua lingkaran di kanan atas — kuning di depan hijau — tidak ada lingkaran yang memotong kartu. */
export function hiasSampul(p, sl) {
  sl.addShape(p.ShapeType.ellipse, { x: 9.2, y: -2.7, w: 6, h: 6, fill: { color: '17824A', transparency: 62 }, line: { color: '2A9661', width: 1 } });
  sl.addShape(p.ShapeType.ellipse, { x: 7.2, y: -2.45, w: 5, h: 5, fill: { color: 'E7B416', transparency: 80 }, line: { color: 'E7B416', width: 1 } });
}
/** Pasang logo Kemensos lalu SITASI berdampingan pada slide; tinggi h (inci). Mengembalikan x sesudah logo terakhir. */
export function pasangLogo(sl, L, x, y, h, jarak = 0.22) {
  for (const g of [L?.kemensos, L?.sitasi]) { if (!g) continue; const w = h * g.rasio; sl.addImage({ data: g.data.replace(/^data:/, ''), x, y, w, h }); x += w + jarak; }
  return x;
}
const hx = (c) => String(c || '#17824A').replace('#', '').toUpperCase();
async function buatPptx(kel, { foto = true, judul = 'Laporan Supermonev', ket = '', ringkas, progres, namaBerkas = 'Supermonev' }) {
  const Pptx = await muatPptx();
  const p = new Pptx();
  p.layout = 'LAYOUT_WIDE'; p.author = 'SITASI TSKPO'; p.company = 'Direktorat RSTSKPO, Kementerian Sosial RI'; p.title = judul;
  const F = 'Calibri', GELAP = '0B3B2A', HIJAU = '17824A', EMAS = 'E7B416', JUDUL = '142033', REDUP = '66717E';
  const logo = await muatLogo();
  const kepala = (sl, r, sub, pita = null) => {
    sl.background = { color: 'F7F9FB' };
    sl.addShape(p.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 1.15, fill: { color: GELAP } });
    sl.addShape(p.ShapeType.rect, { x: 0, y: 1.15, w: 13.33, h: 0.05, fill: { color: EMAS } });
    sl.addText(pita || `SUPERMONEV · ${(r.label_putaran || labelPutaran(r.putaran)).toUpperCase()}`, { x: 0.5, y: 0.14, w: 6, h: 0.3, fontFace: F, fontSize: 11, bold: true, color: 'F2C94C', charSpacing: 2 });
    sl.addText(r.nama, { x: 0.5, y: 0.42, w: 8.4, h: 0.5, fontFace: F, fontSize: 26, bold: true, color: 'FFFFFF' });
    sl.addText(sub, { x: 8.6, y: 0.3, w: 4.3, h: 0.6, fontFace: F, fontSize: 12, color: 'B9CFC3', align: 'right' });
  };
  const kaki = (sl, teks) => {
    sl.addText(teks, { x: 0.5, y: 7.0, w: 9, h: 0.3, fontFace: F, fontSize: 10, color: REDUP });
    sl.addText('SITASI TSKPO · Dit. RSTSKPO Kemensos RI', { x: 8.8, y: 7.0, w: 4.0, h: 0.3, fontFace: F, fontSize: 10, color: REDUP, align: 'right' });
  };
  const kotak = (sl, x, y, w, h, judulK) => {
    sl.addShape(p.ShapeType.roundRect, { x, y, w, h, fill: { color: 'FFFFFF' }, line: { color: 'E3E8EE', width: 1 }, rectRadius: 0.12 });
    sl.addText(judulK.toUpperCase(), { x: x + 0.25, y: y + 0.15, w: w - 0.5, h: 0.3, fontFace: F, fontSize: 11, bold: true, color: REDUP, charSpacing: 1 });
  };
  // ---- sampul
  const sm = p.addSlide();
  sm.background = { color: GELAP };
  hiasSampul(p, sm);
  pasangLogo(sm, logo, 0.7, 0.6, 0.95);
  sm.addText('LAPORAN MONITORING & EVALUASI', { x: 0.7, y: 1.8, w: 10, h: 0.4, fontFace: F, fontSize: 14, bold: true, color: 'F2C94C', charSpacing: 3 });
  sm.addText(judul, { x: 0.7, y: 2.2, w: 11.9, h: 1.0, fontFace: F, fontSize: judul.length > 34 ? 32 : 44, bold: true, color: 'FFFFFF', margin: 0, valign: 'middle' });
  sm.addText('Evaluasi hasil pascapenyaluran bantuan ATENSI · Direktorat Rehabilitasi Sosial Tuna Sosial dan Korban Perdagangan Orang', { x: 0.7, y: 3.2, w: 11.5, h: 0.5, fontFace: F, fontSize: 15, color: 'B9CFC3' });
  sm.addText(ket || 'Semua isian terverifikasi', { x: 0.7, y: 3.7, w: 11.5, h: 0.4, fontFace: F, fontSize: 13, color: 'B9CFC3', italic: true });
  const kpi = [[angka(kel.length), 'PM dimonitor (terverifikasi)'], [ringkas.berhasil, 'Usaha berhasil'], [ringkas.naik, 'Rata-rata kenaikan pendapatan']];
  kpi.forEach(([v, l], i) => {
    sm.addShape(p.ShapeType.roundRect, { x: 0.7 + i * 3.2, y: 4.5, w: 3.0, h: 1.5, fill: { color: 'FFFFFF', transparency: 90 }, line: { color: 'FFFFFF', transparency: 80, width: 1 }, rectRadius: 0.15 });
    sm.addText(v, { x: 0.9 + i * 3.2, y: 4.62, w: 2.7, h: 0.75, fontFace: F, fontSize: 32, bold: true, color: 'FFFFFF' });
    sm.addText(l, { x: 0.9 + i * 3.2, y: 5.35, w: 2.7, h: 0.45, fontFace: F, fontSize: 12, color: 'B9CFC3' });
  });
  URUT_HASIL.forEach((k, i) => {
    const n = kel.filter((r) => r.hasil === k).length;
    sm.addShape(p.ShapeType.roundRect, { x: 10.5, y: 4.5 + i * 0.42, w: 2.2, h: 0.36, fill: { color: hx(HASIL[k].t) }, rectRadius: 0.08 });
    sm.addText(`${HASIL[k].l}: ${n}`, { x: 10.55, y: 4.5 + i * 0.42, w: 2.1, h: 0.36, fontFace: F, fontSize: 11, bold: true, color: hx(HASIL[k].x), align: 'center' });
  });
  sm.addText(`Dibuat ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} · SITASI TSKPO`, { x: 0.7, y: 6.7, w: 8, h: 0.35, fontFace: F, fontSize: 11, color: 'B9CFC3' });

  let n = 0;
  for (const g of kel) {
    const r = g.akhir;
    n++; progres?.(n, kel.length);
    const h = HASIL[r.hasil] || { l: '—', t: '#E8ECF1', x: '#3A4656', c: '#8A96A3', k: '' };
    // ---- slide 1: keberhasilan, keuangan, kendala
    const s1 = p.addSlide();
    kepala(s1, r, `${tampilNik(r.nik)}${r.klaster ? ' · Klaster ' + r.klaster : ''}\n${r.pokja_nama || ''} · ${[r.kabkota, r.provinsi].filter(Boolean).join(', ')}`);
    kotak(s1, 0.5, 1.5, 3.9, 5.3, '1 · Keberhasilan');
    s1.addShape(p.ShapeType.roundRect, { x: 0.75, y: 2.05, w: 3.4, h: 0.9, fill: { color: hx(h.t) }, line: { color: hx(h.c), width: 1.5 }, rectRadius: 0.12 });
    s1.addText(h.l, { x: 0.75, y: 2.05, w: 3.4, h: 0.9, fontFace: F, fontSize: 20, bold: true, color: hx(h.x), align: 'center', valign: 'middle' });
    s1.addText(h.k, { x: 0.75, y: 3.1, w: 3.4, h: 0.7, fontFace: F, fontSize: 13, color: JUDUL });
    s1.addText([{ text: 'Usaha berjalan: ', options: { bold: true } }, { text: r.usaha_berjalan ? 'Ya' : 'Tidak', options: { breakLine: true } },
      ...(r.usaha_berjalan ? [{ text: 'Jenis usaha: ', options: { bold: true } }, { text: r.usaha_berubah ? 'Berubah — ' + (r.usaha_baru || '-') : 'Masih sama', options: { breakLine: true } }] : []),
      { text: 'Tambahan pekerja: ', options: { bold: true } }, { text: angka(r.tambah_pekerja || 0) + ' orang' }],
    { x: 0.75, y: 3.9, w: 3.4, h: 1.6, fontFace: F, fontSize: 13, color: JUDUL, valign: 'top', paraSpaceAfter: 4 });
    kotak(s1, 4.6, 1.5, 4.3, 5.3, '2 · Keuangan per bulan');
    s1.addChart(p.ChartType.bar, [{ name: 'Sebelum bantuan', labels: ['Pendapatan bersih'], values: [Number(r.dasar_pendapatan) || 0] }, { name: 'Bulan ini', labels: ['Pendapatan bersih'], values: [Number(r.pendapatan_bersih) || 0] }],
      { x: 4.8, y: 1.95, w: 3.9, h: 2.6, barDir: 'col', chartColors: ['9AA6B2', hx(h.c)], showValue: true, dataLabelFormatCode: '#,##0', dataLabelFontSize: 11, valAxisHidden: true, valGridLine: { style: 'none' },
        catAxisHidden: true, showLegend: true, legendPos: 'b', legendFontSize: 11, barGapWidthPct: 60 });
    s1.addTable([[{ text: 'Pendapatan kotor', options: { bold: true } }, rupiah(r.pendapatan_kotor)], [{ text: 'Pengeluaran', options: { bold: true } }, rupiah(r.pengeluaran)],
      [{ text: 'Pendapatan bersih', options: { bold: true } }, { text: rupiah(r.pendapatan_bersih), options: { bold: true } }], [{ text: 'Perubahan', options: { bold: true } }, { text: pct(r.kenaikan), options: { bold: true, color: r.kenaikan > 0 ? HIJAU : 'A12D1F' } }]],
    { x: 4.85, y: 4.7, w: 3.8, colW: [1.9, 1.9], fontFace: F, fontSize: 12, color: JUDUL, border: { type: 'solid', color: 'EEF1F4', pt: 1 }, rowH: 0.42 });
    kotak(s1, 9.1, 1.5, 3.73, 5.3, '3 · Kendala');
    s1.addText(r.ringkasan_kendala || r.kendala || 'Tidak ada kendala tercatat.', { x: 9.3, y: 2.0, w: 3.35, h: 2.2, fontFace: F, fontSize: 15, italic: true, color: JUDUL, valign: 'top' });
    if ((r.kategori_kendala || []).length) s1.addText(r.kategori_kendala.join(' · '), { x: 9.3, y: 4.25, w: 3.35, h: 0.7, fontFace: F, fontSize: 11, bold: true, color: '8E3422', valign: 'top' });
    if (r.perkembangan) s1.addText('Perkembangan: ' + r.perkembangan, { x: 9.3, y: 5.0, w: 3.35, h: 1.6, fontFace: F, fontSize: 12, color: REDUP, valign: 'top' });
    kaki(s1, `Kunjungan ${tanggal(r.tgl_kunjungan)} · Petugas ${r.petugas_nama || '-'} · Diverifikasi ${r.diverifikasi_nama || '-'}`);
    // ---- slide 2: situasi barang & permodalan
    const s2 = p.addSlide();
    kepala(s2, r, 'Situasi barang & permodalan');
    kotak(s2, 0.5, 1.5, 6.1, 5.3, '4 · Situasi barang bantuan');
    const baik = r.kondisi_barang === 'Baik';
    s2.addShape(p.ShapeType.roundRect, { x: 0.75, y: 2.0, w: 3.2, h: 0.7, fill: { color: baik ? 'DDF1E8' : 'FBF0CC' }, rectRadius: 0.1 });
    s2.addText(r.kondisi_barang || '-', { x: 0.75, y: 2.0, w: 3.2, h: 0.7, fontFace: F, fontSize: 18, bold: true, color: baik ? '0E5530' : '6B4E08', align: 'center', valign: 'middle' });
    s2.addText([{ text: 'Bantuan: ', options: { bold: true } }, { text: `${JENIS_BANTUAN[r.jenis_bantuan] || r.jenis_bantuan || '-'} · ${rupiah(r.nilai_bantuan)}`, options: { breakLine: true } },
      { text: r.rincian_barang || '', options: { color: REDUP, breakLine: true } }, { text: r.catatan_barang ? 'Catatan: ' + r.catatan_barang : '', options: { color: REDUP, breakLine: !!(r.kondisi_rinci || []).length } },
      ...(r.kondisi_rinci || []).slice(0, 6).map((x, n, a) => ({ text: `• ${x.nama}${x.sumber === 'tambahan' ? ' (tambahan)' : ''}: ${x.kondisi || '—'}`, options: { color: JUDUL, breakLine: n < a.length - 1 } }))],
    { x: 0.75, y: 2.85, w: 5.6, h: 1.1, fontFace: F, fontSize: 13, color: JUDUL, valign: 'top' });
    const inv = r.belanja?.inventaris || [];
    if (inv.length) {
      s2.addTable([[{ text: 'Barang', options: { bold: true, fill: { color: 'F2F7F4' } } }, { text: 'Jumlah', options: { bold: true, fill: { color: 'F2F7F4' } } }, { text: 'Nilai', options: { bold: true, fill: { color: 'F2F7F4' } } }],
        ...inv.slice(0, 6).map((x) => [x.nama, `${x.jumlah} ${x.satuan || ''}`, rupiah(x.nilai)])],
      { x: 0.75, y: 4.05, w: 5.6, colW: [2.8, 1.2, 1.6], fontFace: F, fontSize: 11, color: JUDUL, border: { type: 'solid', color: 'E3E8EE', pt: 1 }, rowH: 0.34 });
      s2.addText(`Verifikasi belanja/BAST: ${r.belanja?.status === 'terverifikasi' ? 'terverifikasi' : r.belanja?.status || 'belum'} · total ${rupiah(r.belanja?.total_nilai)}`, { x: 0.75, y: 6.35, w: 5.6, h: 0.3, fontFace: F, fontSize: 11, color: REDUP });
    } else s2.addText('Daftar inventaris belum diunggah.', { x: 0.75, y: 4.1, w: 5.6, h: 0.4, fontFace: F, fontSize: 12, italic: true, color: REDUP });
    kotak(s2, 6.8, 1.5, 6.03, 5.3, '5 · Permodalan');
    s2.addText(rupiah(r.modal_usaha), { x: 7.05, y: 1.95, w: 5.5, h: 0.7, fontFace: F, fontSize: 30, bold: true, color: HIJAU });
    s2.addText(`Modal usaha saat ini · sumber: ${r.sumber_modal || '-'}`, { x: 7.05, y: 2.65, w: 5.5, h: 0.4, fontFace: F, fontSize: 12, color: REDUP });
    s2.addText([{ text: 'Perkembangan usaha: ', options: { bold: true, color: JUDUL } }, { text: r.perkembangan || '—', options: { color: JUDUL } }],
      { x: 7.05, y: 3.2, w: 5.5, h: 2.4, fontFace: F, fontSize: 13, valign: 'top' });
    s2.addText(foto ? 'Foto PM, usaha, dan kegiatan monitoring: slide berikutnya (Dokumentasi).' : 'Foto tidak disertakan pada berkas ini.', { x: 7.05, y: 5.95, w: 5.5, h: 0.5, fontFace: F, fontSize: 11, italic: true, color: REDUP });
    kaki(s2, `${r.label_putaran || labelPutaran(r.putaran)} · jatuh tempo ${tanggal(r.jatuh_tempo)} · ${r.no_register || ''}`);
    // ---- slide 3 (v2.11.0): grafik pendapatan bersih per minggu dalam satu bulan
    const s3 = p.addSlide();
    kepala(s3, r, `${namaBulan(g.bulan)}\n${r.pokja_nama || ''} · ${[r.kabkota, r.provinsi].filter(Boolean).join(', ')}`, 'SUPERMONEV · GRAFIK PER MINGGU');
    kotak(s3, 0.5, 1.5, 8.2, 5.3, `6 · Pendapatan bersih per minggu — ${namaBulan(g.bulan)}`);
    const lbl = g.minggu.map((x) => `${(x.label_putaran || labelPutaran(x.putaran)).replace('Minggu ke-', 'Mg ')} (${tglPendek(x.jatuh_tempo)})`);
    const nilaiM = g.minggu.map((x) => Number(x.pendapatan_bersih) || 0), dasarM = Number(r.dasar_pendapatan) || 0;
    s3.addChart([
      { type: p.ChartType.bar, data: [{ name: 'Pendapatan bersih', labels: lbl, values: nilaiM }],
        options: { barDir: 'col', chartColors: [HIJAU], barGapWidthPct: 70, showValue: true, dataLabelFormatCode: '#,##0', dataLabelFontSize: 10, dataLabelColor: JUDUL, dataLabelPosition: 'outEnd' } },
      { type: p.ChartType.line, data: [{ name: 'Sebelum bantuan', labels: lbl, values: lbl.map(() => dasarM) }],
        options: { chartColors: ['8A96A3'], lineSize: 2, lineDash: 'dash', lineDataSymbol: 'none' } },
    ], { x: 0.7, y: 1.95, w: 7.8, h: 4.7, fontFace: F, showLegend: true, legendPos: 'b', legendFontSize: 11, legendColor: JUDUL,
      valAxisLabelFormatCode: '#,##0', valAxisLabelFontSize: 10, valAxisLabelColor: REDUP, valAxisMinVal: 0, valGridLine: { color: 'EEF1F4', size: 0.75 },
      catAxisLabelFontSize: 10, catAxisLabelColor: JUDUL, catGridLine: { style: 'none' } });
    kotak(s3, 8.9, 1.5, 3.93, 5.3, '7 · Rincian minggu');
    const kepalaT = (t) => ({ text: t, options: { bold: true, fill: { color: 'F2F7F4' } } });
    s3.addTable([[kepalaT('Minggu'), kepalaT('Bersih'), kepalaT('Hasil')],
      ...g.jadwal.map((j) => [mg(j), j.status === 'terverifikasi' ? rupiah(j.pendapatan_bersih) : '—', ketMinggu(j)])],
    { x: 9.05, y: 1.95, w: 3.63, colW: [1.25, 1.15, 1.23], fontFace: F, fontSize: 9.5, color: JUDUL, border: { type: 'solid', color: 'E3E8EE', pt: 1 }, rowH: 0.36, valign: 'middle' });
    const yR = Math.min(5.15, 2.15 + (g.jadwal.length + 1) * 0.38);
    s3.addShape(p.ShapeType.roundRect, { x: 9.05, y: yR, w: 3.63, h: 1.45, fill: { color: 'F2F7F4' }, line: { color: 'DDF1E8', width: 1 }, rectRadius: 0.1 });
    s3.addText([{ text: 'Rata-rata bulan ini', options: { fontSize: 11, color: REDUP, breakLine: true } },
      { text: g.rata_bersih == null ? '—' : rupiah(g.rata_bersih), options: { fontSize: 20, bold: true, color: HIJAU, breakLine: true } },
      { text: `Sebelum bantuan ${rupiah(r.dasar_pendapatan)} · perubahan ${pct(g.perubahan_bulan)}`, options: { fontSize: 10, color: REDUP } }],
    { x: 9.2, y: yR + 0.08, w: 3.35, h: 1.3, fontFace: F, valign: 'middle' });
    kaki(s3, `${namaBulan(g.bulan)} · ${angka(g.minggu.length)} dari ${angka(g.jadwal.length)} minggu terverifikasi · ${r.no_register || ''}`);
    // ---- slide 4 (v2.15.0): tiga kolom foto — PM, usaha, kegiatan Supermonev (otomatis; kolom tetap ada bila foto belum ada)
    if (foto) {
      const s4 = p.addSlide();
      kepala(s4, r, `${namaBulan(g.bulan)}\n${r.pokja_nama || ''} · ${[r.kabkota, r.provinsi].filter(Boolean).join(', ')}`, 'SUPERMONEV · DOKUMENTASI');
      const fk = fotoKelompok(g), kw = 3.95, kh = 5.3, fw = kw - 0.4, fh = kh - 0.95;
      for (let i = 0; i < KOLOM_FOTO.length; i++) {
        const [k, l] = KOLOM_FOTO[i], x = 0.5 + i * (kw + 0.24);
        kotak(s4, x, 1.5, kw, kh, `${8 + i} · ${l}`);
        const dt = fk[k] ? await fotoPas(fk[k], fw / fh) : null;
        if (dt) s4.addImage({ data: dt.replace(/^data:/, ''), x: x + 0.2, y: 2.0, w: fw, h: fh, altText: `${l} ${r.nama}` });
        else {
          s4.addShape(p.ShapeType.roundRect, { x: x + 0.2, y: 2.0, w: fw, h: fh, fill: { color: 'F2F5F8' }, line: { color: 'C9D2DC', width: 1, dashType: 'dash' }, rectRadius: 0.08 });
          s4.addText(`${l} belum diunggah.\nTempel foto di sini bila ada.`, { x: x + 0.2, y: 2.0, w: fw, h: fh, fontFace: F, fontSize: 12, italic: true, color: REDUP, align: 'center', valign: 'middle' });
        }
      }
      kaki(s4, `Kunjungan ${tanggal(r.tgl_kunjungan)} · Petugas ${r.petugas_nama || '-'} · ${r.no_register || ''}`);
    }
  }
  await p.writeFile({ fileName: namaUnduhan(namaBerkas) + '.pptx' });
}

// ---------------------------------------------------------------- halaman
export async function render(el) {
  // v2.11.0: bawaan bulan ini; satu PM per bulan = 3 slide (slide 3 = grafik per minggu bulan itu)
  const BULAN_INI = hariIni().slice(0, 7);
  const daftarBulan = Array.from({ length: 18 }, (_, i) => { const d = new Date(BULAN_INI + '-01T00:00:00'); d.setMonth(d.getMonth() - i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); });
  const f = { bulan: BULAN_INI, putaran: '', pokja: '', klaster: '', hasil: '', provinsi: '' };
  samarkanNik = false;
  const pokja = await pokjaCepat().catch(() => []);
  let rows = [], kel = [], pilih = 0, cari = '';
  const centang = new Set();   // v2.15.0: PM yang dicentang untuk diunduh (kunci = bnba_id|bulan)
  const kunciG = (g) => g.bnba_id + '|' + g.bulan;
  el.innerHTML = String(html`
    ${judulHalaman({ pill: 'Supermonev · Ekspor', sorot: 'Ekspor PPTX', sisa: '& Laporan',
      sub: 'Susun bahan paparan otomatis: 1 slide sampul + 4 slide per PM untuk bulan yang dipilih. Slide 1 keberhasilan, keuangan, dan kendala; slide 2 situasi barang dan permodalan; slide 3 grafik pendapatan per minggu; slide 4 foto PM, usaha, dan kegiatan Supermonev (otomatis). Saat mengunduh, pilih semua hasil saringan, satu PM, PM yang dicentang, atau satu SK. Hanya isian terverifikasi.',
      aksi: String(html`<a class="btn btn-ghost" href="#/dashboard-supermonev">${raw(ikon('arrow-left', 18))} Dashboard</a>`) })}
    <section class="card filter-card" style="margin-bottom:20px">
      <div class="filter-head">${raw(ikon('sliders', 20))}<b>Pilih data yang diekspor</b></div>
      <div class="dash-filter">
        <select class="select" data-f="bulan" aria-label="Bulan">${opsi(daftarBulan.map((b) => [b, namaBulan(b)]), f.bulan, 'Semua bulan')}</select>
        ${mingguanAktif() ? '' : html`<select class="select" data-f="putaran" aria-label="${namaPutaran()}">${opsi(daftarPutaran(), '', 'Semua putaran')}</select>`}
        <select class="select" data-f="pokja" aria-label="Pokja">${opsi(pokja.filter((p) => p.kelompok === 'teknis').map((p) => [p.id, 'Pokja ' + p.nama_pendek]), '', 'Semua Pokja')}</select>
        <select class="select" data-f="klaster" aria-label="Klaster">${opsi(KLASTER, '', 'Semua klaster')}</select>
        <select class="select" data-f="hasil" aria-label="Hasil">${opsi(URUT_HASIL.map((k) => [k, HASIL[k].l]), '', 'Semua hasil')}</select>
        <select class="select" data-f="provinsi" aria-label="Provinsi">${opsi(PROVINSI, '', 'Semua provinsi')}</select>
        <select class="select" data-nik-mode aria-label="Untuk siapa"><option value="internal">Internal Direktorat (NIK lengkap)</option><option value="luar">Untuk instansi luar (NIK disamarkan)</option></select>
        <label class="sakelar"><input type="checkbox" data-foto checked> Sertakan foto monitoring</label>
      </div></section>
    <section class="panggung" data-panggung>
      <div class="panggung-lampu" aria-hidden="true"></div><div class="panggung-lantai" aria-hidden="true"></div>
      <div class="panggung-kepala"><div><span class="pill">Panggung Pratinjau Slide</span><h2 data-judul-panggung>Memuat…</h2><p>Arahkan kursor ke slide untuk melihatnya tegak. Gunakan panah untuk berpindah PM.</p></div>
        <div class="panggung-aksi"><button class="btn btn-secondary" data-cetak>${raw(ikon('printer', 18))} Cetak / Simpan PDF</button>
          <button class="btn btn-secondary" data-excel>${raw(ikon('sheet', 18))} Unduh Excel</button>
          <button class="btn btn-primary btn-sinar" data-pptx>${raw(ikon('presentation', 18))} Unduh PPTX</button></div></div>
      <div class="panggung-tata">
        <div class="panggung-daftar"><label class="input-ikon">${raw(ikon('search', 18))}<input class="input" data-cari placeholder="Cari nama PM" aria-label="Cari PM"></label><div data-daftar></div></div>
        <div class="panggung-slide"><button class="btn btn-icon panah kiri" data-geser="-1" aria-label="PM sebelumnya">${raw(ikon('chevron-left', 22))}</button>
          <div class="slide-duo" data-slide></div>
          <button class="btn btn-icon panah kanan" data-geser="1" aria-label="PM berikutnya">${raw(ikon('chevron-right', 22))}</button></div>
      </div>
      <div class="panggung-progres" data-progres hidden><div><b data-progres-teks>Menyusun slide…</b><span class="g-meter-trek"><span class="g-meter-isi" data-progres-isi style="--w:0%"></span></span></div></div>
    </section>`);
  pasangEfek(el);
  const $ = (q) => el.querySelector(q);
  const tampil = () => kel.filter((r) => !cari || r.nama.toLowerCase().includes(cari));
  const perPm = () => ($('[data-foto]')?.checked === false ? 3 : 4);
  const nSlide = (k = kel) => k.length * perPm() + (k.length ? 1 : 0);
  // ringkasan sampul memakai minggu terakhir tiap PM per bulan (bukan setiap minggu) agar tidak berganda
  const ringkas = () => ({ berhasil: kel.length ? angka(Math.round((kel.filter((r) => ['berhasil', 'berhasil_catatan'].includes(r.hasil)).length / kel.length) * 1000) / 10) + '%' : '—',
    naik: (() => { const a = kel.filter((r) => r.kenaikan != null).map((r) => r.kenaikan); return a.length ? pct(Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10) : '—'; })() });
  const ketFilter = () => [f.bulan && namaBulan(f.bulan), f.putaran && labelPutaran(f.putaran), f.pokja && 'Pokja ' + (pokja.find((p) => p.id === f.pokja)?.nama_pendek || ''), f.klaster && 'Klaster ' + f.klaster, f.hasil && HASIL[f.hasil].l, f.provinsi].filter(Boolean).join(' · ') || 'Semua isian terverifikasi';

  async function gambarFotoSlide(root) {
    root.querySelectorAll('img[data-gambar-slide]:not([data-dimuat])').forEach(async (img) => {
      img.dataset.dimuat = '1';
      try { const r = await ambilBerkas(img.dataset.gambarSlide); if (r.blob) img.src = URL.createObjectURL(r.blob); } catch { img.remove(); }
    });
  }
  function gambarSlide() {
    const t = tampil();
    $('[data-judul-panggung]').innerHTML = String(html`<span class="hl hl-sapu on">${angka(kel.length)} PM</span> · ${angka(nSlide())} slide${f.bulan ? ' · ' + namaBulan(f.bulan) : ''}`);
    $('[data-daftar]').innerHTML = String(t.length ? html`<ul class="pd-daftar pd-centang">${t.map((r) => { const i = kel.indexOf(r), k = kunciG(r); return html`<li>
      <label class="pd-cek" title="Centang untuk diunduh"><input type="checkbox" data-centang="${k}" ${centang.has(k) ? raw('checked') : ''} aria-label="Centang ${r.nama} untuk diunduh"></label>
      <button type="button" class="${i === pilih ? 'on' : ''}" data-pilih="${i}">
      <b>${r.nama}</b><small>${namaBulan(r.bulan)} · ${angka(r.minggu.length)} minggu · ${r.kabkota || ''}${r.no_sk ? ' · SK ' + r.no_sk : ''}</small>${lencanaHasil(r.hasil)}</button></li>`; })}</ul>
      <p class="pd-ket">${centang.size ? html`<b>${angka(centang.size)} PM dicentang.</b> <button type="button" class="tautan" data-hapus-centang>Hapus centang</button>` : 'Centang PM bila ingin mengunduh beberapa PM saja.'}</p>` : html`<p class="redup">Tidak ada PM.</p>`);
    const g = kel[pilih];
    $('[data-slide]').innerHTML = String(g ? html`<figure class="slide-3d s1" data-tilt="6">${slide1(g.akhir)}<figcaption>Slide 1 · Keberhasilan, keuangan &amp; kendala (${g.akhir.label_putaran || labelPutaran(g.akhir.putaran)})</figcaption></figure>
      <figure class="slide-3d s2" data-tilt="6">${slide2(g.akhir)}<figcaption>Slide 2 · Situasi barang &amp; permodalan</figcaption></figure>
      <figure class="slide-3d s1" data-tilt="6" data-slide3>${slide3(g)}<figcaption>Slide 3 · Grafik pendapatan per minggu — ${namaBulan(g.bulan)}</figcaption></figure>
      ${perPm() === 4 ? html`<figure class="slide-3d s2" data-tilt="6" data-slide4>${slide4(g)}<figcaption>Slide 4 · Foto PM, usaha &amp; kegiatan Supermonev (otomatis)</figcaption></figure>` : ''}`
      : kosong({ ikonNama: 'presentation', judul: f.bulan ? `Belum ada isian terverifikasi pada ${namaBulan(f.bulan)}` : 'Belum ada isian terverifikasi',
        teks: f.bulan ? 'Pilih bulan lain pada saringan "Bulan", atau pilih "Semua bulan".' : 'Slide akan tersusun setelah Kapokja Supermonev memverifikasi isian.' }));
    gambarFotoSlide($('[data-slide]'));
    segarkanEfek(el);
  }
  let sudahCari = false;
  async function muat() {
    $('[data-slide]').innerHTML = '<div class="skel" style="height:300px;width:100%;opacity:.15;border-radius:20px"></div>';
    try {
      rows = await api.smvEkspor(Object.fromEntries(Object.entries(f).filter(([, v]) => v)));
      // v2.14.0: bulan ini belum ada isian terverifikasi → otomatis pindah ke bulan terakhir yang ada datanya
      if (!rows.length && f.bulan === BULAN_INI && !sudahCari) {
        sudahCari = true;
        const semua = await api.smvEkspor(Object.fromEntries(Object.entries({ ...f, bulan: '' }).filter(([, v]) => v)));
        const blnDari = (r) => r.bulan || String(r.jatuh_tempo || r.tgl_kunjungan || '').slice(0, 7);
        const akhir = semua.map(blnDari).filter(Boolean).sort().pop();
        if (akhir) {
          f.bulan = akhir; rows = semua.filter((r) => blnDari(r) === akhir);
          const sel = $('[data-f="bulan"]'); if (![...sel.options].some((o) => o.value === akhir)) sel.add(new Option(namaBulan(akhir), akhir), 1);
          sel.value = akhir;
          toast(`Belum ada isian terverifikasi pada ${namaBulan(BULAN_INI)}. Ditampilkan bulan terakhir yang ada datanya: ${namaBulan(akhir)}.`, 'info');
        }
      }
      if (rows[0]) aturMingguan(/^Minggu/.test(rows[0].label_putaran || 'Minggu')); kel = kelompokkan(rows); pilih = 0;
      const ada = new Set(kel.map(kunciG)); [...centang].forEach((k) => { if (!ada.has(k)) centang.delete(k); });
      gambarSlide();
    } catch (e) { $('[data-slide]').innerHTML = String(kotakGalat(pesanGalat(e))); }
  }
  const progres = (n, t, teks) => {
    const w = $('[data-progres]'); w.hidden = n >= t && !teks;
    $('[data-progres-teks]').textContent = teks || `Menyusun slide PM ${n} dari ${t}…`;
    $('[data-progres-isi]').style.setProperty('--w', Math.round((n / Math.max(1, t)) * 100) + '%');
  };
  // v2.15.0: pilih isi berkas PPTX — semua hasil saringan, satu PM, PM yang dicentang, atau satu SK (bundle)
  function pilihCakupan() {
    return new Promise((selesai) => {
      const g = kel[pilih], dicentang = kel.filter((x) => centang.has(kunciG(x)));
      const sk = new Map();
      kel.forEach((x) => { const k = x.usulan_id || x.no_register || '-'; const o = sk.get(k) || { k, label: `${x.no_sk ? 'SK ' + x.no_sk : 'SK belum bernomor'} · ${x.no_register || ''}`, judul: x.judul_usulan || '', n: 0 }; o.n++; sk.set(k, o); });
      const daftarSk = [...sk.values()].sort((a, b) => a.label.localeCompare(b.label, 'id'));
      const nama = (x) => `${x.nama} — ${namaBulan(x.bulan)}`;
      const m = bukaModal({ judul: 'Unduh PPTX Supermonev', ukuran: 'besar', isi: String(html`<div class="ek-profil ek-smv">
        <h4>Isi berkas</h4>
        <div class="pilihan ek-pilihan ek-satu">
          <label><input type="radio" name="cakupan" value="semua" checked><span>${raw(ikon('layers', 18))}<b>Semua hasil saringan</b><small>${angka(kel.length)} PM · ${angka(nSlide(kel))} slide</small></span></label>
          <label><input type="radio" name="cakupan" value="pm"><span>${raw(ikon('user', 18))}<b>Satu PM saja</b><small>Pilih nama PM:</small>
            <select class="select" data-pilih-pm aria-label="Pilih PM">${kel.map((x, i) => html`<option value="${i}" ${i === pilih ? raw('selected') : ''}>${nama(x)}</option>`)}</select></span></label>
          <label class="${dicentang.length ? '' : 'nonaktif'}"><input type="radio" name="cakupan" value="centang" ${dicentang.length ? '' : raw('disabled')}><span>${raw(ikon('check-circle', 18))}<b>PM yang dicentang</b>
            <small>${dicentang.length ? `${angka(dicentang.length)} PM · ${angka(nSlide(dicentang))} slide` : 'Belum ada. Centang PM pada daftar di kiri panggung.'}</small></span></label>
          <label><input type="radio" name="cakupan" value="sk"><span>${raw(ikon('file-text', 18))}<b>Satu SK (bundle)</b><small>Semua PM dalam satu SK pada hasil saringan:</small>
            <select class="select" data-pilih-sk aria-label="Pilih SK">${daftarSk.map((x) => html`<option value="${x.k}">${x.label} (${angka(x.n)} PM)${x.judul ? ' — ' + x.judul : ''}</option>`)}</select></span></label>
        </div>
        <p class="help">Untuk siapa (NIK lengkap / disamarkan) dan "Sertakan foto" mengikuti pilihan di atas panggung.</p></div>`),
        kaki: String(html`<button type="button" class="btn btn-ghost" data-batal>Batal</button><button type="button" class="btn btn-primary" data-cak-ok>${raw(ikon('download', 18))} Unduh PPTX</button>`),
        onTutup: () => selesai(null) });
      const pilihRadio = (v) => { const r = m.el.querySelector(`input[name="cakupan"][value="${v}"]`); if (r && !r.disabled) r.checked = true; };
      m.el.querySelector('[data-pilih-pm]').addEventListener('change', () => pilihRadio('pm'));
      m.el.querySelector('[data-pilih-sk]').addEventListener('change', () => pilihRadio('sk'));
      m.el.querySelector('[data-cak-ok]').onclick = () => {
        const v = m.el.querySelector('input[name="cakupan"]:checked')?.value || 'semua';
        let hasil;
        if (v === 'pm') { const x = kel[Number(m.el.querySelector('[data-pilih-pm]').value)] || g; hasil = { kel: [x], judul: 'Supermonev — ' + x.nama, ket: 'PM: ' + x.nama, berkas: 'Supermonev-' + x.nama.replace(/[^\w]+/g, '-').slice(0, 30) }; }
        else if (v === 'centang') hasil = { kel: dicentang, judul: 'Laporan Supermonev', ket: `${dicentang.length} PM terpilih`, berkas: 'Supermonev-terpilih' };
        else if (v === 'sk') { const k = m.el.querySelector('[data-pilih-sk]').value, o = sk.get(k), isi = kel.filter((x) => (x.usulan_id || x.no_register || '-') === k);
          hasil = { kel: isi, judul: 'Supermonev per SK', ket: o?.label || 'SK', berkas: 'Supermonev-SK-' + String(isi[0]?.no_register || 'bundle').replace(/[^\w]+/g, '-') }; }
        else hasil = { kel, judul: 'Laporan Supermonev', ket: '', berkas: 'Supermonev' };
        if (!hasil.kel.length) return toast('Tidak ada PM pada pilihan ini.', 'peringatan');
        selesai(hasil); m.tutup();
      };
    });
  }
  el.addEventListener('change', (e) => {
    if (e.target.matches('[data-nik-mode]')) { samarkanNik = e.target.value === 'luar'; return gambarSlide(); }
    if (e.target.matches('[data-foto]')) return gambarSlide();
    const c = e.target.closest('[data-centang]'); if (c) { c.checked ? centang.add(c.dataset.centang) : centang.delete(c.dataset.centang); return gambarSlide(); }
    const x = e.target.closest('[data-f]'); if (x) { f[x.dataset.f] = x.value; muat(); }
  });
  el.addEventListener('input', debounce((e) => { if (e.target.matches('[data-cari]')) { cari = e.target.value.trim().toLowerCase(); gambarSlide(); } }, 250));
  el.addEventListener('click', async (e) => {
    const pl = e.target.closest('[data-pilih]'); if (pl) { pilih = Number(pl.dataset.pilih); return gambarSlide(); }
    if (e.target.closest('[data-hapus-centang]')) { centang.clear(); return gambarSlide(); }
    const gs = e.target.closest('[data-geser]'); if (gs && kel.length) { pilih = (pilih + Number(gs.dataset.geser) + kel.length) % kel.length; return gambarSlide(); }
    const b = e.target.closest('[data-pptx], [data-excel], [data-cetak]'); if (!b) return;
    if (!rows.length) return toast('Belum ada isian terverifikasi untuk diekspor.', 'peringatan');
    const pulih = tombolMuat(b, 'Menyiapkan…');
    try {
      if (b.matches('[data-pptx]')) {
        pulih();
        const pil = await pilihCakupan(); if (!pil) return;
        const sub = pil.kel, n = sub.length;
        progres(0, n, 'Memuat pustaka PowerPoint…');
        const naik = (() => { const a = sub.filter((r) => r.kenaikan != null).map((r) => r.kenaikan); return a.length ? pct(Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10) : '—'; })();
        const rk = { berhasil: n ? angka(Math.round((sub.filter((r) => ['berhasil', 'berhasil_catatan'].includes(r.hasil)).length / n) * 1000) / 10) + '%' : '—', naik };
        await buatPptx(sub, { foto: $('[data-foto]').checked, judul: pil.judul, ket: [pil.ket, ketFilter()].filter(Boolean).join(' · '), ringkas: rk, progres, namaBerkas: pil.berkas });
        progres(n, n);
        api.catat('EKSPOR', `Unduh PPTX Supermonev (${pil.ket || 'semua hasil saringan'}, ${n} PM)`).catch(() => {});
        toast(`PPTX ${angka(nSlide(sub))} slide terunduh (${angka(n)} PM).${modePratinjau ? ' (data contoh)' : ''}`, 'sukses', 'Ekspor selesai');
        return;
      } else if (b.matches('[data-excel]')) {
        await unduhExcel(namaUnduhan('Supermonev-Laporan'), [
          { nama: 'Ringkasan', kolom: ['URAIAN', 'NILAI'], data: [['Filter', ketFilter()], ['Jumlah PM', kel.length], ['Jumlah isian mingguan', rows.length], ['Usaha berhasil', ringkas().berhasil], ['Rata-rata kenaikan pendapatan', ringkas().naik],
            ...URUT_HASIL.map((k) => [HASIL[k].l + ' (minggu terakhir tiap PM)', kel.filter((r) => r.hasil === k).length])] },
          // v2.15.0: per klaster — Gelandangan, Pengemis, Pemulung, … selalu terpisah
          { nama: 'Per Klaster', kolom: ['KLASTER', 'JUMLAH PM', ...URUT_HASIL.map((k) => HASIL[k].l.toUpperCase()), '% BERHASIL'],
            data: KLASTER.map((kl) => { const x = kel.filter((r) => (r.akhir?.klaster || r.klaster) === kl); const n = (k) => x.filter((r) => r.hasil === k).length;
              return [kl, x.length, ...URUT_HASIL.map(n), x.length ? Math.round(((n('berhasil') + n('berhasil_catatan')) / x.length) * 1000) / 10 : null]; }).filter((r) => r[1] > 0) },
          { nama: 'Per Minggu', kolom: ['NAMA PM', 'NIK', 'KLASTER', 'POKJA', 'KAB/KOTA', 'PROVINSI', 'BULAN', mingguanAktif() ? 'MINGGU KE' : 'PUTARAN', 'JATUH TEMPO', 'TGL KUNJUNGAN', 'HASIL', 'USAHA BERJALAN', 'JENIS USAHA', 'PENDAPATAN KOTOR', 'PENGELUARAN',
            'PENDAPATAN BERSIH', 'SEBELUM BANTUAN', 'PERUBAHAN (%)', 'TAMBAH PEKERJA', 'KONDISI BARANG', 'KONDISI PER BARANG', 'MODAL USAHA', 'SUMBER MODAL', 'RINGKASAN KENDALA', 'KATEGORI KENDALA', 'PETUGAS', 'VERIFIKATOR'],
          data: rows.map((r) => [r.nama, tampilNik(r.nik), r.klaster || '', r.pokja_nama, r.kabkota, r.provinsi, r.bulan || '', r.putaran, r.jatuh_tempo, r.tgl_kunjungan, HASIL[r.hasil]?.l, r.usaha_berjalan ? 'Ya' : 'Tidak', r.usaha_berubah ? 'Berubah: ' + (r.usaha_baru || '') : 'Sama',
            r.pendapatan_kotor, r.pengeluaran, r.pendapatan_bersih, r.dasar_pendapatan, r.kenaikan, r.tambah_pekerja, r.kondisi_barang, teksKondisiRinci(r), r.modal_usaha, r.sumber_modal, r.ringkasan_kendala, (r.kategori_kendala || []).join('; '), r.petugas_nama, r.diverifikasi_nama]) }]);
        toast('Excel laporan Supermonev terunduh.');
      } else {
        const w = document.createElement('div'); w.className = 'cetak-slide'; document.body.appendChild(w);
        const gaya = document.createElement('style'); gaya.textContent = '@page { size: A4 landscape; margin: 8mm; }'; document.head.appendChild(gaya);
        w.innerHTML = String(html`${kel.map((g) => html`<div class="halaman-slide">${slide1(g.akhir)}</div><div class="halaman-slide">${slide2(g.akhir)}</div><div class="halaman-slide">${slide3(g)}</div>${perPm() === 4 ? html`<div class="halaman-slide">${slide4(g)}</div>` : ''}`)}`);
        await Promise.all([...w.querySelectorAll('img[data-gambar-slide]')].map(async (img) => { try { const r = await ambilBerkas(img.dataset.gambarSlide); if (r.blob) { img.src = URL.createObjectURL(r.blob); await img.decode().catch(() => {}); } } catch { img.remove(); } }));
        document.documentElement.classList.add('mencetak-slide');
        const selesai = () => { document.documentElement.classList.remove('mencetak-slide'); w.remove(); gaya.remove(); removeEventListener('afterprint', selesai); };
        addEventListener('afterprint', selesai);
        setTimeout(() => window.print(), 60);
        toast('Pada jendela cetak, pilih "Simpan sebagai PDF" bila ingin berkas PDF.', 'info');
      }
    } catch (err) { $('[data-progres]').hidden = true; toast(pesanGalat(err), 'galat', 'Ekspor gagal'); }
    pulih();
  });
  document.addEventListener('keydown', geserPanah);
  function geserPanah(e) { if (!el.isConnected) return document.removeEventListener('keydown', geserPanah); if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (!kel.length) return; pilih = (pilih + (e.key === 'ArrowRight' ? 1 : -1) + kel.length) % kel.length; gambarSlide(); } }
  await muat();
  return () => document.removeEventListener('keydown', geserPanah);
}
