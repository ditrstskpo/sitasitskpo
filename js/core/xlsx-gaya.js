// Penulis .xlsx BERGAYA tanpa pustaka luar (v2.13.1): font, warna isi, garis, format angka, gabung sel, lebar kolom,
// tinggi baris, bekukan baris, serta RUMUS lengkap dengan nilai hitungannya (terbaca benar bahkan sebelum Excel menghitung ulang).
// Dipakai untuk ekspor "Rekap Data Pencairan" agar tampilannya sama dengan berkas 2026-DATA ATENSI RSTSKPO.xlsx.
import { zipSimpan, esc, kolHuruf } from './xlsx.js';

/** Satu sel: { v: nilai, f: 'rumus tanpa =', s: gaya }. gaya = { font:{b,sz,warna}, isi:'RRGGBB', garis:{k,n,a,b:'thin|medium|thick'}, rata:{h,v,bungkus}, fmt:'...' } */
export class Lembar {
  constructor(nama) { this.nama = String(nama).replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31); this.sel = new Map(); this.gabung = []; this.lebar = {}; this.tinggi = {}; this.beku = 0; this.tinggiBawaan = 15.75; }
  taruh(baris, kolom, c) { this.sel.set(baris + ':' + kolom, c); return this; }   // baris 1-based, kolom 0-based
  gabungkan(r1, k1, r2, k2) { this.gabung.push(`${kolHuruf(k1)}${r1}:${kolHuruf(k2)}${r2}`); }
}

const WARNA = (w) => 'FF' + String(w || '000000').replace('#', '').toUpperCase();
const SISI = { k: 'left', n: 'right', a: 'top', b: 'bottom' };
export const serialTanggal = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); if (!m) return null;
  return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5);
};

function daftarGaya() {
  const fonts = [], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], borders = [], fmts = [], xfs = [], peta = new Map();
  const ambil = (arr, x) => { let i = arr.indexOf(x); if (i < 0) { arr.push(x); i = arr.length - 1; } return i; };
  const id = (g = {}) => {
    const kunci = JSON.stringify(g); if (peta.has(kunci)) return peta.get(kunci);
    const f = g.font || {};
    const font = ambil(fonts, `<font>${f.b ? '<b/>' : ''}<sz val="${f.sz || 10}"/><color rgb="${WARNA(f.warna)}"/><name val="Arial"/></font>`);
    const fill = g.isi ? ambil(fills, `<fill><patternFill patternType="solid"><fgColor rgb="${WARNA(g.isi)}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const gr = g.garis || {};
    const border = ambil(borders, `<border>${['k', 'n', 'a', 'b'].map((k) => (gr[k] ? `<${SISI[k]} style="${gr[k]}"><color rgb="FF000000"/></${SISI[k]}>` : `<${SISI[k]}/>`)).join('')}<diagonal/></border>`);
    let nf = 0; if (g.fmt) nf = 164 + ambil(fmts, g.fmt);
    const r = g.rata || {};
    const al = (r.h || r.v || r.bungkus) ? `<alignment${r.h ? ` horizontal="${r.h}"` : ''} vertical="${r.v || 'center'}"${r.bungkus ? ' wrapText="1"' : ''}/>` : '';
    xfs.push(`<xf numFmtId="${nf}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyFont="1"${fill ? ' applyFill="1"' : ''} applyBorder="1"${nf ? ' applyNumberFormat="1"' : ''}${al ? ' applyAlignment="1">' + al + '</xf>' : '/>'}`);
    const n = xfs.length; peta.set(kunci, n); return n;   // indeks 0 = gaya bawaan
  };
  const xml = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
    + (fmts.length ? `<numFmts count="${fmts.length}">${fmts.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(f)}"/>`).join('')}</numFmts>` : '')
    + `<fonts count="${fonts.length + 1}"><font><sz val="10"/><name val="Arial"/></font>${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills>`
    + `<borders count="${borders.length + 1}"><border><left/><right/><top/><bottom/><diagonal/></border>${borders.join('')}</borders>`
    + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
    + `<cellXfs count="${xfs.length + 1}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${xfs.map((x) => x.replace(/fontId="(\d+)"/, (_, a) => `fontId="${+a + 1}"`).replace(/borderId="(\d+)"/, (_, a) => `borderId="${+a + 1}"`)).join('')}</cellXfs>`
    + `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return { id, xml };
}

function xmlLembar(l, gaya) {
  const baris = new Map();
  for (const [k, c] of l.sel) { const [r, kol] = k.split(':').map(Number); (baris.get(r) || baris.set(r, []).get(r)).push([kol, c]); }
  const nr = [...new Set([...baris.keys(), ...Object.keys(l.tinggi).map(Number)])].sort((a, b) => a - b);
  const data = nr.map((r) => {
    const cs = (baris.get(r) || []).sort((a, b) => a[0] - b[0]).map(([kol, c]) => {
      const a = `${kolHuruf(kol)}${r}`, s = c.s ? ` s="${gaya.id(c.s)}"` : '';
      const f = c.f ? `<f>${esc(c.f)}</f>` : '';
      if (c.v == null || c.v === '') return c.f ? `<c r="${a}"${s}>${f}</c>` : `<c r="${a}"${s}/>`;
      if (typeof c.v === 'number' && Number.isFinite(c.v)) return `<c r="${a}"${s}>${f}<v>${c.v}</v></c>`;
      if (c.f) return `<c r="${a}"${s} t="str">${f}<v>${esc(c.v)}</v></c>`;
      return `<c r="${a}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>`;
    }).join('');
    const h = l.tinggi[r];
    return `<row r="${r}"${h ? ` ht="${h}" customHeight="1"` : ''}>${cs}</row>`;
  }).join('');
  const kolom = Object.keys(l.lebar).map(Number).sort((a, b) => a - b).map((k) => `<col min="${k + 1}" max="${k + 1}" width="${l.lebar[k]}" customWidth="1"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
    + `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0">${l.beku ? `<pane ySplit="${l.beku}" topLeftCell="A${l.beku + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/>` : ''}</sheetView></sheetViews>`
    + `<sheetFormatPr defaultRowHeight="${l.tinggiBawaan}"/>${kolom ? `<cols>${kolom}</cols>` : ''}<sheetData>${data}</sheetData>`
    + (l.gabung.length ? `<mergeCells count="${l.gabung.length}">${l.gabung.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '')
    + `<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}

/** lembar: Lembar[] → Blob .xlsx */
export function buatXlsxGaya(lembar) {
  const gaya = daftarGaya(), H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const xmlSheet = lembar.map((l) => xmlLembar(l, gaya));   // harus dulu: mengisi daftar gaya
  return zipSimpan([
    ['[Content_Types].xml', `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${lembar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${lembar.map((l, i) => `<sheet name="${esc(l.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${lembar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${lembar.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', gaya.xml()],
    ...xmlSheet.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, x]),
  ]);
}
