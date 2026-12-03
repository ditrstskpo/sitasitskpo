// v2.18.0 — Ekspor PDF Master BNBA: tabel ringkas A4 mendatar (landscape) yang muat dan terbaca.
// Hanya kolom inti; kolom lengkap (40+ kolom) tetap tersedia lewat Ekspor Excel.
import { angka } from '../core/util.js';
import { rupiah } from '../core/bnba.js';
import { namaUnduhan } from '../core/komp.js';

let janji;
function muatPdfLib() {
  janji ||= new Promise((ok, gagal) => {
    if (window.PDFLib) return ok(window.PDFLib);
    const sc = document.createElement('script'); sc.src = 'js/vendor/pdf-lib.min.js';
    sc.onload = () => (window.PDFLib ? ok(window.PDFLib) : gagal(new Error('Pustaka PDF gagal dimuat.')));
    sc.onerror = () => { janji = null; gagal(new Error('Pustaka PDF (js/vendor/pdf-lib.min.js) tidak ditemukan. Pastikan folder js/vendor ikut diunggah ke GitHub.')); };
    document.head.appendChild(sc);
  });
  return janji;
}
const dataKeBytes = (url) => { const bin = atob(String(url).split(',')[1] || ''); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

// [judul, lebar (pt), ambil(baris), rata]
const KOLOM = [
  ['No', 26, (r, i) => String(i + 1), 'k'],
  ['NIK', 96, (r) => r.NIK, 'l'],
  ['Nama Penerima Manfaat', 130, (r) => r.NAMA, 'l'],
  ['Klaster PPKS', 84, (r) => r['KLASTER PPKS'], 'l'],
  ['Kab/Kota (KTP)', 112, (r) => r['KABUPATEN/KOTA (KTP)'], 'l'],
  ['Provinsi (KTP)', 92, (r) => r['PROVINSI (KTP)'], 'l'],
  ['Jenis Bantuan', 96, (r) => r['JENIS BANTUAN'], 'l'],
  ['Nilai Bantuan', 74, (r) => (r['NILAI BANTUAN'] === '' || r['NILAI BANTUAN'] == null ? '' : rupiah(r['NILAI BANTUAN'])), 'k'],
  ['Pokja', 50, (r) => r.POKJA, 'l'],
];

export async function unduhDaftarPdf(rows, { saringan = '', pengguna = '' } = {}) {
  const L = await muatPdfLib();
  const doc = await L.PDFDocument.create();
  doc.setTitle('Master BNBA — Daftar Penerima Manfaat'); doc.setAuthor('SITASI TSKPO · Direktorat RSTSKPO Kemensos RI'); doc.setCreator('SITASI TSKPO');
  const fN = await doc.embedFont(L.StandardFonts.Helvetica), fB = await doc.embedFont(L.StandardFonts.HelveticaBold), fI = await doc.embedFont(L.StandardFonts.HelveticaOblique);
  const boleh = new Set(fN.getCharacterSet());
  const bersih = (t) => String(t ?? '').replace(/[≤]/g, '<=').replace(/[≥]/g, '>=').replace(/[→]/g, '->').replace(/\s+/g, ' ').trim()
    .split('').map((c) => (boleh.has(c.codePointAt(0)) ? c : '?')).join('');
  const rgb = (hex) => { const v = parseInt(hex, 16); return L.rgb(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255); };
  const C = { gelap: rgb('0B3B2A'), emas: rgb('E7B416'), teks: rgb('2E3A48'), redup: rgb('66717E'), garis: rgb('D9E0E6'), zebra: rgb('F4F7F5'), putih: rgb('FFFFFF'), kepala: rgb('17824A'), hijauMuda: rgb('BFE3CF') };
  const PW = 841.89, PH = 595.28, M = 28, UKURAN = 7.6, TINGGI_BARIS = 9.4;
  const total = KOLOM.reduce((s, k) => s + k[1], 0), skala = (PW - 2 * M) / total, W = KOLOM.map((k) => k[1] * skala);

  const tanam = async (u) => { try { return !u ? null : /^data:image\/png/.test(u) ? await doc.embedPng(dataKeBytes(u)) : /^data:image\/jpe?g/.test(u) ? await doc.embedJpg(dataKeBytes(u)) : null; } catch { return null; } };
  let logo = [];
  try { const { muatLogo } = await import('./smv-ekspor.js'); const L0 = await muatLogo(); logo = [await tanam(L0.kemensos?.data), await tanam(L0.sitasi?.data)].filter(Boolean); } catch {}

  const bungkus = (t, maks) => {
    const kata = bersih(t).split(' '), out = []; let br = '';
    for (const k of kata) {
      const coba = br ? br + ' ' + k : k;
      if (fN.widthOfTextAtSize(coba, UKURAN) <= maks) { br = coba; continue; }
      if (br) out.push(br);
      if (fN.widthOfTextAtSize(k, UKURAN) <= maks) br = k;
      else { let s = ''; for (const c of k) { if (fN.widthOfTextAtSize(s + c, UKURAN) > maks) { out.push(s); s = c; } else s += c; } br = s; }
    }
    if (br) out.push(br);
    return out.length ? out : [''];
  };
  let hal, y;
  const teks = (t, x, yy, { size = UKURAN, font = fN, color = C.teks, kanan = false } = {}) => {
    const s = bersih(t); hal.drawText(s, { x: kanan ? x - font.widthOfTextAtSize(s, size) : x, y: yy, size, font, color });
  };
  const kepalaTabel = () => {
    const h = 20; hal.drawRectangle({ x: M, y: y - h, width: PW - 2 * M, height: h, color: C.kepala });
    let x = M;
    KOLOM.forEach((k, i) => { const baris = bungkus(k[0], W[i] - 8).slice(0, 2), mulai = y - 8.5 - (baris.length === 1 ? 2.5 : 0);
      baris.forEach((b, j) => teks(b, k[3] === 'k' ? x + W[i] - 4 : x + 4, mulai - j * 8.4, { font: fB, color: C.putih, kanan: k[3] === 'k' })); x += W[i]; });
    y -= h;
  };
  const halamanBaru = () => {
    hal = doc.addPage([PW, PH]);
    hal.drawRectangle({ x: 0, y: PH - 50, width: PW, height: 50, color: C.gelap });
    hal.drawRectangle({ x: 0, y: PH - 53, width: PW, height: 3, color: C.emas });
    let lx = M; for (const lg of logo) { const s = lg.scaleToFit(36, 32); hal.drawImage(lg, { x: lx, y: PH - 42, width: s.width, height: s.height }); lx += s.width + 8; }
    const tx = Math.max(M + 40, lx + 4);
    teks('MASTER BNBA · DAFTAR PENERIMA MANFAAT', tx, PH - 22, { size: 10, font: fB, color: C.emas });
    teks('SITASI TSKPO · Direktorat RSTSKPO Kemensos RI', tx, PH - 36, { size: 8, color: C.hijauMuda });
    teks(`${angka(rows.length)} penerima manfaat`, PW - M, PH - 22, { size: 10, font: fB, color: C.putih, kanan: true });
    if (saringan) teks('Saringan: ' + saringan.slice(0, 110), PW - M, PH - 36, { size: 8, color: C.hijauMuda, kanan: true });
    y = PH - 64; kepalaTabel();
  };
  halamanBaru();
  rows.forEach((r, i) => {
    const sel = KOLOM.map((k, j) => bungkus(k[2](r, i) || '—', W[j] - 8)), n = Math.max(...sel.map((x) => x.length)), h = n * TINGGI_BARIS + 5;
    if (y - h < 36) halamanBaru();
    if (i % 2) hal.drawRectangle({ x: M, y: y - h, width: PW - 2 * M, height: h, color: C.zebra });
    let x = M;
    sel.forEach((baris, j) => { baris.forEach((b, q) => teks(b, KOLOM[j][3] === 'k' ? x + W[j] - 4 : x + 4, y - 8 - q * TINGGI_BARIS, { kanan: KOLOM[j][3] === 'k' })); x += W[j]; });
    hal.drawLine({ start: { x: M, y: y - h }, end: { x: PW - M, y: y - h }, thickness: 0.4, color: C.garis });
    y -= h;
  });
  const n = doc.getPageCount();
  doc.getPages().forEach((pg, i) => {
    hal = pg;
    hal.drawLine({ start: { x: M, y: 28 }, end: { x: PW - M, y: 28 }, thickness: 0.6, color: C.garis });
    teks('Dokumen internal Dit. RSTSKPO' + (pengguna ? ' · diunduh oleh ' + pengguna : '') + '. Memuat NIK penuh; jangan disebarkan. Data lengkap per kolom: gunakan Ekspor Excel.', M, 16, { size: 7, font: fI, color: C.redup });
    teks(`Halaman ${i + 1} dari ${n}`, PW - M, 16, { size: 7, color: C.redup, kanan: true });
  });
  const bytes = await doc.save();
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.download = namaUnduhan('Master-BNBA') + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return n;
}
