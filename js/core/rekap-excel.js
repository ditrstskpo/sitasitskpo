// Ekspor Excel "Rekap Data Pencairan Atensi" — meniru berkas 2026-DATA ATENSI RSTSKPO.xlsx:
//   lembar "2026"            : daftar pencairan per SK + rincian PM per klaster (rumus asli Excel) + baris jumlah
//   lembar "rekap per <tgl>" : ringkasan realisasi per jenis bantuan dan per bulan SP2D
// Kolom NAMA = nama Kapokja (kepala Pokja) pengusul SK, kecuali sudah dikoreksi Pokja Keuangan.
import { Lembar, buatXlsxGaya, serialTanggal } from './xlsx-gaya.js';

// Urutan kelompok klaster di kolom S–AJ (sama dengan contoh). Klaster sistem → kelompok kolom.
export const GRUP = [
  ['BWBLP Eks Napiter', 'BWBLP Eks Napiter', 'BWBLP Eks Nap'], ['BWBLP', 'BWBLP Umum', 'BWBLP'], ['KTK', 'KTK', 'KTK'], ['EKS WTS', 'Eks WTS', 'Eks WTS'],
  ['GELANDANGAN', 'Gelandangan', 'Gelandangan'], ['PENGEMIS', 'Pengemis', 'Pengemis'], ['PEMULUNG', 'Pemulung', 'Pemulung'], ['KPO', 'KPO', 'KPO'], ['PMIB', 'PMIB', 'PMIB'],
];   // [judul kolom, nama klaster di sistem, nama pendek di kolom KLASTER]
const SEMBAKO = 'SEMBAKO/\nKEBERSIHAN DIRI/\nNUTRISI';
const BULAN = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
const LEBAR = [7.5, 15.4, 22, 46.5, 16, 11.6, 20.2, 21.2, 15, 24, 14.5, 22, 14.5, 22, 22.5, 13.9, 26, 25.1];
const N = '#,##0;(#,##0)';
const ang = (x) => Number(x) || 0;

const tebal = (sz = 10, b = true, warna = '000000') => ({ b, sz, warna });
const garisSemua = (t = 'thin') => ({ k: t, n: t, a: t, b: t });
const TENGAH = { h: 'center', v: 'center' };

export function susunLembar2026(rows) {
  const L = new Lembar('2026');
  L.beku = 4; L.tinggi[3] = 22.5; L.tinggi[4] = 48.75;
  LEBAR.forEach((w, i) => { L.lebar[i] = w; });
  for (let k = 18; k <= 35; k++) L.lebar[k] = k % 2 === 0 ? 13.6 : 18; for (let k = 36; k <= 38; k++) L.lebar[k] = 16;
  const hd = (t, rata = TENGAH) => ({ font: tebal(10), rata });
  ['NO', 'MAK', 'NAMA', 'URAIAN', 'KOTA/KAB', 'KWU', 'SEMBAKO/KEBERSIHAN DIRI/NUTRISI', 'PEMULANGAN/TRANSPORTASI', 'NILAI BANTUAN', 'NO SK', 'Tanggal SK', 'SP2D', 'Tanggal SP2D', 'Petugas Penyalur', 'POKJA', 'TOTAL PM', 'KLASTER']
    .forEach((t, i) => L.taruh(3, i, { v: t, s: { ...hd(t), rata: { ...TENGAH, bungkus: true } } }));
  for (let k = 0; k <= 16; k++) L.taruh(4, k, { s: { isi: 'A22E75' } });
  L.taruh(3, 17, { s: { garis: { k: 'medium', n: 'medium', a: 'medium' } } });
  L.taruh(4, 17, { v: 'KET', s: { font: tebal(10), rata: TENGAH, garis: { k: 'medium', n: 'medium', b: 'medium' } } });
  GRUP.forEach(([judul], g) => {
    const k0 = 18 + g * 2;
    L.taruh(3, k0, { v: judul, s: { font: tebal(10), rata: TENGAH, garis: { k: 'medium', a: 'medium', b: 'thin' } } });
    L.taruh(3, k0 + 1, { s: { garis: { n: 'medium', a: 'medium', b: 'thin' } } });
    L.gabungkan(3, k0, 3, k0 + 1);
    L.taruh(4, k0, { v: 'KWU', s: { font: tebal(10), rata: TENGAH, garis: garisSemua('thin') } });
    L.taruh(4, k0 + 1, { v: SEMBAKO, s: { font: tebal(10), rata: { ...TENGAH, bungkus: true }, garis: garisSemua('thin') } });
  });
  const pink = { isi: 'FF00FF', font: tebal(11, true, 'FFFFFF'), rata: { ...TENGAH, bungkus: true } };
  L.taruh(3, 36, { v: 'TOTAL PM', s: { ...pink, garis: { k: 'medium', a: 'medium' } } }); L.taruh(3, 37, { s: { ...pink, garis: { a: 'medium' } } }); L.taruh(3, 38, { s: { ...pink, garis: { n: 'medium', a: 'medium' } } });
  L.gabungkan(3, 36, 3, 38);
  L.taruh(4, 36, { v: 'KWU', s: { ...pink, garis: garisSemua('thin') } }); L.taruh(4, 37, { v: SEMBAKO, s: { ...pink, garis: garisSemua('thin') } }); L.taruh(4, 38, { v: 'JUMLAH', s: { ...pink, garis: garisSemua('thin') } });

  const urut = [...rows].sort((a, b) => String(a.tgl_sk || '9999').localeCompare(String(b.tgl_sk || '9999')) || String(a.no_sk || '').localeCompare(String(b.no_sk || ''), 'id', { numeric: true }));
  const kolHuruf = (i) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
  const HU = (k) => kolHuruf(k);
  const sel = { garis: garisSemua('thin'), rata: { v: 'center' } };
  const angkaTebal = { font: tebal(12), garis: garisSemua('thin'), rata: TENGAH, fmt: N };
  const jml = { F: 0, G: 0, H: 0, I: 0, P: 0 }, jmlG = new Array(18).fill(0), jmlT = [0, 0, 0];
  urut.forEach((r, i) => {
    const no = 5 + i, nama = r.koreksi?.nama ?? r.kapokja_nama ?? '', rin = r.rincian || {};
    const kwu = ang(r.kwu), phl = ang(r.phl), pem = ang(r.pemulangan);
    const kosongNol = (v) => (v ? v : null);
    L.taruh(no, 0, { v: i + 1, s: { ...sel, rata: { v: 'center', h: 'right' } } });
    L.taruh(no, 1, { v: r.mak ? Number(r.mak) || r.mak : '', s: sel });
    L.taruh(no, 2, { v: nama, s: sel }); L.taruh(no, 3, { v: r.uraian || '', s: sel }); L.taruh(no, 4, { v: r.kota_kab || '', s: sel });
    L.taruh(no, 5, { v: kosongNol(kwu), s: angkaTebal }); L.taruh(no, 6, { v: kosongNol(phl), s: angkaTebal }); L.taruh(no, 7, { v: kosongNol(pem), s: angkaTebal });
    L.taruh(no, 8, { v: ang(r.nilai_bantuan), s: { font: tebal(12), garis: garisSemua('thin'), rata: { v: 'center' }, fmt: N } });
    L.taruh(no, 9, { v: r.no_sk || '', s: sel });
    L.taruh(no, 10, { v: serialTanggal(r.tgl_sk), s: { ...sel, fmt: 'dd/mm/yyyy' } });
    L.taruh(no, 11, { v: String(r.sp2d || '').replace(/\s*\n\s*/g, ';'), s: sel });
    L.taruh(no, 12, { v: serialTanggal(r.tgl_sp2d), s: { ...sel, fmt: 'dd/mm/yyyy' } });
    L.taruh(no, 13, { v: r.petugas_penyalur || '', s: sel }); L.taruh(no, 14, { v: r.pokja_nama || '', s: sel });
    L.taruh(no, 15, { v: kwu + phl + pem, f: `F${no}+G${no}+H${no}`, s: angkaTebal });
    const teksK = GRUP.map(([, sis, pendek]) => { const c = rin[sis]; const n = c ? ang(c.KWU) + ang(c.PHL) + ang(c.PEMULANGAN) : 0; return n ? `${pendek} (${n})` : null; }).filter(Boolean);
    const sisaK = Object.keys(rin).filter((k) => !GRUP.some(([, sis]) => sis === k)).map((k) => { const c = rin[k]; return `${k} (${ang(c.KWU) + ang(c.PHL) + ang(c.PEMULANGAN)})`; });
    L.taruh(no, 16, { v: [...teksK, ...sisaK].join('\n'), s: sel });
    L.taruh(no, 17, { v: '', s: sel });
    let sk = 0, ss = 0;
    GRUP.forEach(([, sis], g) => {
      const a = ang(rin[sis]?.KWU), b = ang(rin[sis]?.PHL); sk += a; ss += b; jmlG[g * 2] += a; jmlG[g * 2 + 1] += b;
      L.taruh(no, 18 + g * 2, { v: kosongNol(a), s: angkaTebal }); L.taruh(no, 19 + g * 2, { v: kosongNol(b), s: angkaTebal });
    });
    const sumKol = (mulai) => `SUM(${GRUP.map((_, g) => `${HU(mulai + g * 2)}${no}`).join(',')})`;
    L.taruh(no, 36, { v: sk, f: sumKol(18), s: angkaTebal }); L.taruh(no, 37, { v: ss, f: sumKol(19), s: angkaTebal }); L.taruh(no, 38, { v: sk + ss, f: `AK${no}+AL${no}`, s: angkaTebal });
    jml.F += kwu; jml.G += phl; jml.H += pem; jml.I += ang(r.nilai_bantuan); jml.P += kwu + phl + pem; jmlT[0] += sk; jmlT[1] += ss; jmlT[2] += sk + ss;
  });
  const a = 5, z = 4 + urut.length, tot = z + 1;
  L.tinggi[tot] = 22.5;
  const kuning = { isi: 'FFFF00', font: tebal(12), garis: { k: 'thin', n: 'thin', a: 'medium', b: 'medium' }, rata: TENGAH };
  [['F', 5, jml.F], ['G', 6, jml.G], ['H', 7, jml.H], ['I', 8, jml.I], ['P', 15, jml.P]].forEach(([h, k, v]) => L.taruh(tot, k, { v, f: `SUM(${h}${a}:${h}${z})`, s: { ...kuning, fmt: N, rata: h === 'I' ? { v: 'center' } : TENGAH } }));
  for (let k = 18; k <= 38; k++) { const v = k < 36 ? jmlG[k - 18] : jmlT[k - 36]; L.taruh(tot, k, { v, f: `SUM(${HU(k)}${a}:${HU(k)}${z})`, s: { ...kuning, fmt: N } }); }
  // baris jumlah per klaster (KWU + sembako digabung), merah muda seperti contoh
  for (let g = 0; g < GRUP.length; g++) {
    const k0 = 18 + g * 2;
    L.taruh(tot + 1, k0, { v: jmlG[g * 2] + jmlG[g * 2 + 1], f: `SUM(${HU(k0)}${tot}:${HU(k0 + 1)}${tot})`, s: { ...pink, font: tebal(12, true, 'FFFFFF'), garis: { k: 'medium', a: 'medium', b: 'medium', n: 'thin' } } });
    L.taruh(tot + 1, k0 + 1, { s: { ...pink, garis: { n: 'medium', a: 'medium', b: 'medium' } } });
    L.gabungkan(tot + 1, k0, tot + 1, k0 + 1);
  }
  L.tinggi[tot + 1] = 22.5;
  for (let r = 5; r <= z; r++) L.tinggi[r] = 22.5;
  return L;
}

const namaBulan = (iso) => { const m = /^\d{4}-(\d{2})/.exec(String(iso || '')); return m ? BULAN[+m[1] - 1] : 'TANPA TANGGAL SP2D'; };
export function susunLembarRekap(rows, tglLabel) {
  const L = new Lembar('rekap per ' + tglLabel.replace(/\//g, ''));
  [3.6, 13, 41.1, 21.5, 21.2, 22, 20.2, 22, 17.8].forEach((w, i) => { L.lebar[i] = w; });
  const jud = { font: tebal(10, true, 'FFFFFF'), isi: 'FF00FF', rata: { ...TENGAH, bungkus: true }, garis: garisSemua('thin') };
  const isi = { font: tebal(10, false), garis: garisSemua('thin'), rata: { v: 'center' } };
  const angka = { ...isi, fmt: N, rata: { v: 'center', h: 'right' } };
  const tot = { font: tebal(10), isi: 'FFFF00', garis: garisSemua('thin'), rata: { v: 'center' } };
  const totA = { ...tot, fmt: N, rata: { v: 'center', h: 'right' } };
  L.taruh(6, 2, { v: `REALISASI ATENSI DIREKTORAT RSTSKPO 2026 per ${tglLabel}`, s: { font: tebal(12) } });
  const sum = (f) => rows.reduce((a, r) => a + ang(f(r)), 0);
  const jenis = [['Kewirausahaan', sum((r) => r.kwu), sum((r) => r.nilai_kwu)], ['Sembako/ Nutrisi/ Perlengkapan Kebersihan Diri', sum((r) => r.phl), sum((r) => r.nilai_phl)], ['Pemulangan/ Transportasi', sum((r) => r.pemulangan), sum((r) => r.nilai_pemulangan)]].filter((x, i) => i < 2 || x[1] > 0);
  ['JENIS BANTUAN', 'PM', 'NILAI BANTUAN'].forEach((t, i) => L.taruh(8, 2 + i, { v: t, s: jud }));
  jenis.forEach(([t, pm, nl], i) => { L.taruh(9 + i, 2, { v: t, s: isi }); L.taruh(9 + i, 3, { v: pm, s: angka }); L.taruh(9 + i, 4, { v: nl, s: angka }); });
  const rt = 9 + jenis.length, r0 = 9;
  L.taruh(rt, 2, { v: 'Total', s: tot }); L.taruh(rt, 3, { v: jenis.reduce((a, x) => a + x[1], 0), f: `SUM(D${r0}:D${rt - 1})`, s: totA }); L.taruh(rt, 4, { v: jenis.reduce((a, x) => a + x[2], 0), f: `SUM(E${r0}:E${rt - 1})`, s: totA });
  // per bulan SP2D
  const per = new Map();
  rows.forEach((r) => { const k = namaBulan(r.tgl_sp2d), x = per.get(k) || { urut: BULAN.indexOf(k), kwu: 0, nkwu: 0, phl: 0, nphl: 0 }; x.kwu += ang(r.kwu); x.nkwu += ang(r.nilai_kwu); x.phl += ang(r.phl) + ang(r.pemulangan); x.nphl += ang(r.nilai_phl) + ang(r.nilai_pemulangan); per.set(k, x); });
  const bln = [...per].sort((a, b) => (a[1].urut < 0 ? 99 : a[1].urut) - (b[1].urut < 0 ? 99 : b[1].urut));
  let b0 = rt + 3;
  L.taruh(b0, 2, { v: 'BULAN (SP2D)', s: jud }); L.taruh(b0, 3, { v: 'KEWIRAUSAHAAN', s: jud }); L.taruh(b0, 4, { s: jud }); L.taruh(b0, 5, { v: 'SEMBAKO/ NUTRISI/ PERLENGKAPAN KEBERSIHAN DIRI / PEMULANGAN', s: jud }); L.taruh(b0, 6, { s: jud });
  L.taruh(b0, 7, { v: 'TOTAL BANTUAN', s: jud }); L.taruh(b0, 8, { s: jud });
  L.gabungkan(b0, 3, b0, 4); L.gabungkan(b0, 5, b0, 6); L.gabungkan(b0, 7, b0, 8); L.tinggi[b0] = 40;
  ['PM', 'NILAI BANTUAN', 'PM', 'NILAI BANTUAN', 'TOTAL PM', 'TOTAL NILAI BANTUAN'].forEach((t, i) => L.taruh(b0 + 1, 3 + i, { v: t, s: jud })); L.taruh(b0 + 1, 2, { s: jud });
  bln.forEach(([k, x], i) => { const r = b0 + 2 + i;
    L.taruh(r, 2, { v: k, s: isi }); L.taruh(r, 3, { v: x.kwu || null, s: angka }); L.taruh(r, 4, { v: x.nkwu || null, s: angka }); L.taruh(r, 5, { v: x.phl || null, s: angka }); L.taruh(r, 6, { v: x.nphl || null, s: angka });
    L.taruh(r, 7, { v: x.kwu + x.phl, f: `D${r}+F${r}`, s: angka }); L.taruh(r, 8, { v: x.nkwu + x.nphl, f: `E${r}+G${r}`, s: angka }); });
  const rb = b0 + 2 + bln.length, ra = b0 + 2;
  L.taruh(rb, 2, { v: 'TOTAL', s: tot });
  [['D', 3, (x) => x.kwu], ['E', 4, (x) => x.nkwu], ['F', 5, (x) => x.phl], ['G', 6, (x) => x.nphl], ['H', 7, (x) => x.kwu + x.phl], ['I', 8, (x) => x.nkwu + x.nphl]]
    .forEach(([h, k, fn]) => L.taruh(rb, k, { v: bln.reduce((a, [, x]) => a + fn(x), 0), f: `SUM(${h}${ra}:${h}${rb - 1})`, s: totA }));
  return L;
}

export function buatExcelRekap(rows, { tglLabel } = {}) {
  const hi = new Date(Date.now() + 7 * 3600_000), lbl = tglLabel || `${String(hi.getUTCDate()).padStart(2, '0')}/${String(hi.getUTCMonth() + 1).padStart(2, '0')}/${hi.getUTCFullYear()}`;
  return buatXlsxGaya([susunLembar2026(rows), susunLembarRekap(rows, lbl)]);
}
