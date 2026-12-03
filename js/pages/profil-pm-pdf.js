// v2.14.0 — Profil PM sebagai berkas PDF (langsung terunduh, tanpa jendela cetak). A4 tegak.
// Pilihan sama dengan PPTX: internal (NIK & No. KK lengkap) atau instansi luar (disamarkan); lengkap atau Supermonev saja.
import { angka, tanggal } from '../core/util.js';
import { rupiah } from '../core/bnba.js';
import { namaUnduhan } from '../core/komp.js';
import { susunProfil, HASIL_LABEL, HASIL_WARNA, fotoProfilDari, daftarFotoDok } from './_profil-data.js';
import { teksKondisiRinci } from './_kondisi-barang.js';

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
const dataKeBytes = (url) => { const b64 = url.split(',')[1] || ''; const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

export async function unduhProfilPdf({ d, smv, dok, penuh = null, mode = 'internal', cakupan = 'lengkap', foto = true, progres }) {
  const L = await muatPdfLib();
  const { fotoData, muatLogo, fotoPas } = await import('./smv-ekspor.js');
  const P = susunProfil({ d, smv, penuh, mode, cakupan }), b = P.b, smvSaja = cakupan === 'smv';
  const doc = await L.PDFDocument.create();
  doc.setTitle((smvSaja ? 'Supermonev PM — ' : 'Profil PM — ') + b.nama); doc.setAuthor('SITASI TSKPO · Direktorat RSTSKPO Kemensos RI'); doc.setCreator('SITASI TSKPO');
  const fN = await doc.embedFont(L.StandardFonts.Helvetica), fB = await doc.embedFont(L.StandardFonts.HelveticaBold), fI = await doc.embedFont(L.StandardFonts.HelveticaOblique);
  const boleh = new Set(fN.getCharacterSet());
  const bersih = (t) => String(t ?? '—').replace(/[≤]/g, '<=').replace(/[≥]/g, '>=').replace(/[→]/g, '->').replace(/\s+/g, ' ')
    .split('').map((c) => (boleh.has(c.codePointAt(0)) ? c : '?')).join('');
  const rgb = (hex) => { const v = parseInt(String(hex).replace('#', ''), 16); return L.rgb(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255); };
  const C = { gelap: rgb('0B3B2A'), hijau: rgb('17824A'), emas: rgb('E7B416'), judul: rgb('142033'), teks: rgb('2E3A48'), redup: rgb('66717E'), garis: rgb('E3E8EE'), latar: rgb('F4F7F5'), putih: rgb('FFFFFF'), hijauMuda: rgb('B9CFC3') };
  const PW = 595.28, PH = 841.89, M = 36, LB = PW - 2 * M;
  // v2.15.0: logo Kemensos + SITASI di kepala setiap halaman; foto profil PM pada blok identitas (bila ada)
  const tanam = async (u) => { try { return !u ? null : /^data:image\/png/.test(u) ? await doc.embedPng(dataKeBytes(u)) : /^data:image\/jpe?g/.test(u) ? await doc.embedJpg(dataKeBytes(u)) : null; } catch { return null; } };
  const L0 = await muatLogo(), logo = [await tanam(L0.kemensos?.data), await tanam(L0.sitasi?.data)].filter(Boolean);
  const RASIO_FOTO = 80 / 96, idSampul = fotoProfilDari(dok), fotoSampul = idSampul ? await tanam(await fotoPas(idSampul, RASIO_FOTO)) : null;

  // ------------------------------------------------------------ mesin tata letak sederhana
  let hal, y;
  const lebar = (t, sz, f = fN) => f.widthOfTextAtSize(bersih(t), sz);
  const bungkus = (t, maks, sz, f = fN) => {
    const kata = bersih(t).split(' '), out = []; let br = '';
    for (const k of kata) {
      const coba = br ? br + ' ' + k : k;
      if (f.widthOfTextAtSize(coba, sz) <= maks) { br = coba; continue; }
      if (br) out.push(br);
      if (f.widthOfTextAtSize(k, sz) <= maks) br = k;
      else { let s = ''; for (const c of k) { if (f.widthOfTextAtSize(s + c, sz) > maks) { out.push(s); s = c; } else s += c; } br = s; }
    }
    if (br) out.push(br);
    return out.length ? out : ['—'];
  };
  const tulis = (t, x, yy, { size = 10, font = fN, color = C.teks, maks = null, kanan = false } = {}) => {
    let s = bersih(t);
    if (maks) while (s.length > 1 && font.widthOfTextAtSize(s, size) > maks) s = s.slice(0, -2) + '…';
    hal.drawText(s, { x: kanan ? x - font.widthOfTextAtSize(s, size) : x, y: yy, size, font, color });
  };
  const halamanBaru = () => {
    hal = doc.addPage([PW, PH]);
    hal.drawRectangle({ x: 0, y: PH - 58, width: PW, height: 58, color: C.gelap });
    hal.drawRectangle({ x: 0, y: PH - 61, width: PW, height: 3, color: C.emas });
    let lx = M;
    for (const lg of logo) { const s = lg.scaleToFit(40, 34); hal.drawImage(lg, { x: lx, y: PH - 46, width: s.width, height: s.height }); lx += s.width + 8; }
    const tx = Math.max(M + 44, lx + 4);
    tulis(smvSaja ? 'SUPERMONEV · PROFIL PEMANTAUAN PM' : 'PROFIL PENERIMA MANFAAT', tx, PH - 26, { size: 8.5, font: fB, color: C.emas });
    tulis('SITASI TSKPO · Direktorat RSTSKPO Kemensos RI', tx, PH - 40, { size: 8.5, color: C.hijauMuda });
    tulis(b.nama, PW - M, PH - 26, { size: 10, font: fB, color: C.putih, kanan: true, maks: 230 });
    tulis('NIK ' + P.nik, PW - M, PH - 40, { size: 8.5, color: C.hijauMuda, kanan: true });
    y = PH - 82;
  };
  const kakiSemua = () => {
    const n = doc.getPageCount();
    doc.getPages().forEach((pg, i) => {
      hal = pg;
      hal.drawLine({ start: { x: M, y: 30 }, end: { x: PW - M, y: 30 }, thickness: 0.6, color: C.garis });
      tulis(P.catatan, M, 18, { size: 7.5, font: fI, color: C.redup, maks: LB - 90 });
      tulis(`Halaman ${i + 1} dari ${n}`, PW - M, 18, { size: 7.5, color: C.redup, kanan: true });
    });
  };
  const ruang = (h) => { if (y - h < 44) halamanBaru(); };
  // perlu = tinggi blok pertama sesudah judul, agar judul tidak tertinggal sendirian di bawah halaman
  const judulBagian = (t, perlu = 40) => {
    ruang(perlu + 24);
    y -= 6;
    hal.drawRectangle({ x: M, y: y - 4, width: 4, height: 16, color: C.hijau });
    tulis(t, M + 10, y, { size: 12.5, font: fB, color: C.judul });
    y -= 18;
  };
  // tabel umum: kolom [{ l, w, kanan?, tebal? }], baris = array sel (string atau { t, warna, tebal })
  const tabel = (kolom, baris, { size = 8.5, kepala = true } = {}) => {
    const pad = 4, tinggiBaris = (sel) => Math.max(...sel.map((c, i) => bungkus(typeof c === 'object' && c ? c.t : c, kolom[i].w - 2 * pad, size, (c && c.tebal) || kolom[i].tebal ? fB : fN).length)) * (size * 1.25) + 2 * pad - 1;
    const gambarKepala = () => {
      if (!kepala) return;
      const h = size * 1.25 + 2 * pad + 1;
      ruang(h + 14);
      hal.drawRectangle({ x: M, y: y - h, width: kolom.reduce((a, k) => a + k.w, 0), height: h, color: C.gelap });
      let x = M; kolom.forEach((k) => { tulis(k.l, k.kanan ? x + k.w - pad : x + pad, y - pad - size + 1, { size, font: fB, color: C.putih, kanan: k.kanan, maks: k.w - 2 * pad }); x += k.w; });
      y -= h;
    };
    gambarKepala();
    baris.forEach((sel, r) => {
      const h = tinggiBaris(sel);
      if (y - h < 44) { halamanBaru(); gambarKepala(); }
      if (r % 2 === 1) hal.drawRectangle({ x: M, y: y - h, width: kolom.reduce((a, k) => a + k.w, 0), height: h, color: C.latar });
      let x = M;
      sel.forEach((c, i) => {
        const o = typeof c === 'object' && c ? c : { t: c }, k = kolom[i], f = o.tebal || k.tebal ? fB : fN;
        bungkus(o.t, k.w - 2 * pad, size, f).forEach((ln, j) => tulis(ln, k.kanan ? x + k.w - pad : x + pad, y - pad - size + 1 - j * size * 1.25, { size, font: f, color: o.warna ? rgb(o.warna) : k.tebal ? C.redup : C.teks, kanan: k.kanan }));
        x += k.w;
      });
      hal.drawLine({ start: { x: M, y: y - h }, end: { x: M + kolom.reduce((a, kk) => a + kk.w, 0), y: y - h }, thickness: 0.5, color: C.garis });
      y -= h;
    });
    y -= 10;
  };
  const kv = (judulKecil, rows, rasio = 0.36) => {
    ruang(30);
    if (judulKecil) { tulis(String(judulKecil).toUpperCase(), M, y, { size: 8, font: fB, color: C.redup }); y -= 6; }
    tabel([{ l: '', w: LB * rasio, tebal: true }, { l: '', w: LB * (1 - rasio) }], rows, { kepala: false, size: 9 });
  };

  // ------------------------------------------------------------ halaman 1: identitas
  progres?.(1, 4, 'Menyusun halaman identitas…');
  halamanBaru();
  const hIdent = fotoSampul ? 120 : 112, mTeks = fotoSampul ? LB - 32 - 96 : LB - 32;
  hal.drawRectangle({ x: M, y: y - hIdent, width: LB, height: hIdent, color: C.gelap });
  if (fotoSampul) {   // kotak foto hanya dibuat bila PM punya foto profil
    const fw = 80, fh = 96, fx = M + LB - 12 - fw, fy = y - 12 - fh;
    hal.drawRectangle({ x: fx - 3, y: fy - 3, width: fw + 6, height: fh + 6, color: C.putih, borderColor: C.emas, borderWidth: 1 });
    hal.drawImage(fotoSampul, { x: fx, y: fy, width: fw, height: fh });
  }
  tulis(b.nama, M + 16, y - 30, { size: b.nama.length > 34 ? 16 : 20, font: fB, color: C.putih, maks: mTeks });
  tulis(`NIK ${P.nik}   ·   No. KK ${P.kk}`, M + 16, y - 50, { size: 10, color: C.hijauMuda, maks: mTeks });
  tulis(`${P.ket || '—'}   ·   Pokja ${P.pokja}`, M + 16, y - 66, { size: 10, color: C.hijauMuda, maks: mTeks });
  tulis(P.lokasi || '—', M + 16, y - 82, { size: 10, color: C.hijauMuda, maks: mTeks });
  tulis(`Dibuat ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} · ${P.luar ? 'Untuk instansi luar (data pribadi disamarkan)' : 'Internal Direktorat (data lengkap)'}`,
    M + 16, y - 100, { size: 8, font: fI, color: C.emas, maks: mTeks });
  y -= hIdent + 10;
  const kartu = smvSaja
    ? [['Bantuan', P.status[2][1]], ['Hasil terakhir', P.ringkasSmv.hasilAkhir ? HASIL_LABEL[P.ringkasSmv.hasilAkhir] + ' (' + P.ringkasSmv.labelAkhir + ')' : 'Belum ada penilaian'],
       ['Monitoring', `${angka(P.ringkasSmv.jumlahTerverifikasi)} dari ${angka(P.ringkasSmv.jumlahJadwal)} jadwal terverifikasi`]]
    : P.status.map(([k, v], i) => [`${i + 1} · ${k}`, v]);
  const wk = (LB - 16) / 3;
  kartu.forEach(([k, v], i) => {
    const x = M + i * (wk + 8);
    hal.drawRectangle({ x, y: y - 52, width: wk, height: 52, color: C.latar, borderColor: C.garis, borderWidth: 0.8 });
    tulis(k, x + 8, y - 14, { size: 8, color: C.redup, maks: wk - 16 });
    bungkus(v, wk - 16, 9.5, fB).slice(0, 2).forEach((ln, j) => tulis(ln, x + 8, y - 29 - j * 12, { size: 9.5, font: fB, color: C.judul }));
  });
  y -= 64;

  if (!smvSaja) {
    progres?.(2, 4, 'Data BNBA & 11 tahap…');
    judulBagian('Data BNBA');
    kv(P.judulGrup.profil, P.grupProfil); kv(P.judulGrup.ktp, P.grupKtp); kv(P.judulGrup.dom, P.grupDom);
    kv(P.judulGrup.intervensi, P.grupIntervensi); kv(P.judulGrup.ekonomi, P.grupEkonomi);
    judulBagian('Usulan & SK — 11 Tahap Pencairan');
    tulis(`${P.usulanJudul}  ·  ${P.noRegister}`, M, y, { size: 9, font: fB, color: C.judul, maks: LB }); y -= 8;
    tabel([{ l: 'Tahap', w: 40 }, { l: 'Nama tahap', w: 170 }, { l: 'Status', w: 85 }, { l: 'Petugas (PIC)', w: 155 }, { l: 'Selesai', w: LB - 450 }],
      P.tahap.map((t) => [{ t: t.no, tebal: true, warna: t.warna }, t.nama, { t: t.status, tebal: true, warna: t.status === 'Selesai' ? '0E5530' : t.status === 'Sedang berjalan' ? '6B4E08' : '66717E' }, t.pic, t.selesai]));
    judulBagian('Pencairan, Rekening & Penyalur');
    kv('', P.cair);
    if (P.penyalur.length) tabel([{ l: 'Petugas penyalur', w: 170 }, { l: 'Instansi / wilayah', w: 250 }, { l: 'Tanggal', w: LB - 420 }], P.penyalur.map((x) => [{ t: x.nama, tebal: true }, x.ket, x.tgl]));
    else { tulis('Belum ada petugas penyalur tercatat.', M, y, { size: 9, font: fI, color: C.redup }); y -= 16; }
  } else {
    progres?.(2, 4, 'Identitas & bantuan…');
    judulBagian('Identitas & Bantuan');
    const pilih = (rows, labels) => rows.filter(([k]) => labels.includes(k));
    kv('Identitas', [...pilih(P.grupProfil, ['NAMA', 'NIK', 'NO. KK', 'TGL LAHIR', 'USIA', 'JENIS KELAMIN', 'PEKERJAAN SAAT INI']), ['KLASTER PPKS', b.klaster_ppks || '—'], ['WILAYAH', P.lokasi || '—']]);
    kv('Bantuan & data dasar ekonomi', [...pilih(P.grupIntervensi, ['JENIS BANTUAN', 'NILAI BANTUAN', 'RINCIAN BARANG']), ['STATUS PENCAIRAN', P.cair[0][1]], ...P.grupEkonomi]);
  }

  // ------------------------------------------------------------ dokumentasi foto
  progres?.(3, 4, 'Dokumentasi…');
  const daftarFoto = daftarFotoDok(dok, { hanyaSmv: smvSaja });
  if (foto && daftarFoto.length) {
    const wf = (LB - 16) / 3, hf = wf * 0.68;
    judulBagian(smvSaja ? 'Foto Supermonev' : 'Dokumentasi Foto', hf + 22);
    for (let i = 0; i < Math.min(daftarFoto.length, 6); i++) {
      if (i % 3 === 0) ruang(hf + 22);
      const x = M + (i % 3) * (wf + 8), f = daftarFoto[i];
      try {
        const u = await fotoData(f.id);
        const img = u && (/^data:image\/png/.test(u) ? await doc.embedPng(dataKeBytes(u)) : await doc.embedJpg(dataKeBytes(u)));
        if (img) { const s = img.scaleToFit(wf, hf); hal.drawImage(img, { x: x + (wf - s.width) / 2, y: y - hf + (hf - s.height) / 2, width: s.width, height: s.height }); }
      } catch {}
      hal.drawRectangle({ x, y: y - hf, width: wf, height: hf, borderColor: C.garis, borderWidth: 0.8 });
      tulis(f.kat, x, y - hf - 11, { size: 8, font: fB, color: C.redup, maks: wf });
      if (i % 3 === 2 || i === Math.min(daftarFoto.length, 6) - 1) y -= hf + 22;
    }
    if (daftarFoto.length > 6) { tulis(`Menampilkan 6 dari ${daftarFoto.length} foto.`, M, y, { size: 8, font: fI, color: C.redup }); y -= 14; }
  } else if (!smvSaja) {
    judulBagian('Dokumentasi Foto');
    tulis(foto ? 'Belum ada foto dokumentasi.' : 'Foto tidak disertakan pada berkas ini.', M, y, { size: 9, font: fI, color: C.redup }); y -= 16;
  }

  // ------------------------------------------------------------ Supermonev
  progres?.(4, 4, 'Supermonev…');
  const R = P.ringkasSmv, mg = R.mingguan;
  judulBagian('Supermonev — Pemantauan Pascapenyaluran', 80);
  tulis(!R.dimonitor ? 'Jenis bantuan ini tidak dimonitor Supermonev.' : `Pendapatan bersih sebelum bantuan: ${R.dasar == null ? '—' : rupiah(R.dasar)}  ·  ${angka(R.jumlahTerverifikasi)} dari ${angka(R.jumlahJadwal)} jadwal terverifikasi`,
    M, y, { size: 9.5, font: fB, color: C.judul, maks: LB });
  y -= 16;
  const wc = (LB - 18) / 4;
  ruang(26);
  Object.keys(HASIL_LABEL).forEach((k, i) => {
    const x = M + i * (wc + 6);
    hal.drawRectangle({ x, y: y - 20, width: wc, height: 20, color: rgb(HASIL_WARNA[k]) });
    tulis(`${HASIL_LABEL[k]}: ${angka(R.hitungHasil[k])}`, x + wc / 2 - lebar(`${HASIL_LABEL[k]}: ${angka(R.hitungHasil[k])}`, 8, fB) / 2, y - 13.5, { size: 8, font: fB, color: C.putih });
  });
  y -= 30;
  if (P.smvBaris.length) {
    tabel([{ l: mg ? 'Minggu' : 'Putaran', w: 58 }, { l: 'Jatuh tempo', w: 60 }, { l: 'Petugas', w: 96 }, { l: 'Status', w: 62 }, { l: 'Hasil', w: 90 }, { l: 'Pendapatan bersih', w: 90, kanan: true }, { l: 'Perubahan', w: LB - 456, kanan: true }],
      P.smvBaris.map((x) => [{ t: x.label, tebal: true }, x.jatuh, x.petugas, x.status, { t: x.hasil, tebal: !!x.kodeHasil, warna: x.kodeHasil ? HASIL_WARNA[x.kodeHasil] : '66717E' }, x.bersih, x.ubah]), { size: 8 });
  } else { tulis('Belum ada jadwal monitoring. Jadwal muncul otomatis 3 bulan setelah bantuan cair.', M, y, { size: 9, font: fI, color: C.redup }); y -= 16; }

  // grafik garis pendapatan bersih per minggu
  if (P.smvTerisi.length) {
    const gh = 170, gw = LB;
    ruang(gh + 40);
    tulis(`Grafik pendapatan bersih per ${mg ? 'minggu' : 'putaran'} (isian terverifikasi)`, M, y, { size: 9, font: fB, color: C.judul }); y -= 10;
    const x0 = M + 46, y0 = y - gh + 18, lw = gw - 56, lh = gh - 30;
    const nilai = P.smvTerisi.map((x) => x.nilai), dasar = R.dasar == null ? null : Number(R.dasar);
    const maks = Math.max(1, ...nilai, dasar || 0) * 1.1;
    for (let g = 0; g <= 4; g++) {
      const yy = y0 + (lh * g) / 4;
      hal.drawLine({ start: { x: x0, y: yy }, end: { x: x0 + lw, y: yy }, thickness: 0.4, color: C.garis });
      tulis(angka(Math.round((maks * g) / 4 / 1000) * 1000), x0 - 4, yy - 3, { size: 6.5, color: C.redup, kanan: true });
    }
    const px = (i) => x0 + (nilai.length === 1 ? lw / 2 : (lw * i) / (nilai.length - 1)), py = (v) => y0 + (lh * v) / maks;
    if (dasar != null) hal.drawLine({ start: { x: x0, y: py(dasar) }, end: { x: x0 + lw, y: py(dasar) }, thickness: 1, color: rgb('8A96A3'), dashArray: [4, 3] });
    for (let i = 1; i < nilai.length; i++) hal.drawLine({ start: { x: px(i - 1), y: py(nilai[i - 1]) }, end: { x: px(i), y: py(nilai[i]) }, thickness: 1.6, color: C.hijau });
    const langkahLabel = Math.max(1, Math.ceil(nilai.length / 14));
    nilai.forEach((v, i) => {
      hal.drawCircle({ x: px(i), y: py(v), size: 2.4, color: C.hijau });
      if (i % langkahLabel === 0) tulis(P.smvTerisi[i].label, px(i) - lebar(P.smvTerisi[i].label, 6.5) / 2, y0 - 10, { size: 6.5, color: C.redup });
    });
    y = y0 - 22;
    hal.drawLine({ start: { x: M + 46, y: y + 3 }, end: { x: M + 62, y: y + 3 }, thickness: 1.6, color: C.hijau }); tulis('Pendapatan bersih', M + 66, y, { size: 7.5, color: C.redup });
    if (dasar != null) { hal.drawLine({ start: { x: M + 150, y: y + 3 }, end: { x: M + 166, y: y + 3 }, thickness: 1, color: rgb('8A96A3'), dashArray: [4, 3] }); tulis('Sebelum bantuan', M + 170, y, { size: 7.5, color: C.redup }); }
    y -= 16;
  }
  const i = P.smvAkhir;
  if (i) {
    kv(`Isian terakhir · ${i.label}`, [['Tanggal kunjungan', tanggal(i.tgl_kunjungan)], ['Hasil', HASIL_LABEL[i.hasil] || i.hasil || '—'], ['Usaha berjalan', i.usaha_berjalan == null ? '—' : i.usaha_berjalan ? 'Ya' : 'Tidak'],
      ['Pendapatan kotor / pengeluaran', `${rupiah(i.pendapatan_kotor)} / ${rupiah(i.pengeluaran)}`], ['Pendapatan bersih', `${rupiah(i.pendapatan_bersih)}${i.kenaikan == null ? '' : ' (' + (i.kenaikan > 0 ? '+' : '') + angka(i.kenaikan) + '%)'}`],
      ['Kondisi barang', teksKondisiRinci(i) || '—'], ['Modal usaha', `${rupiah(i.modal_usaha)} · ${i.sumber_modal || '—'}`], ['Kendala', i.ringkasan_kendala || i.kendala || 'Tidak ada kendala tercatat.'],
      ['Petugas / verifikator', `${i.petugas_nama || '—'} / ${i.diverifikasi_nama || '—'}`]]);
  }
  kakiSemua();
  const bytes = await doc.save();
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.download = namaUnduhan(P.judulBerkas) + '.pdf';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
