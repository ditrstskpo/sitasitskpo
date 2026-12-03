// Profil PM sebagai PowerPoint (1 orang = 1 profil). v2.14.0: pilihan internal/instansi luar, cakupan lengkap/Supermonev saja,
// dan tata letak yang selalu muat dalam satu slide (ukuran huruf tabel menyesuaikan panjang isi; tabel 11 tahap dipadatkan).
import { angka, tanggal } from '../core/util.js';
import { rupiah } from '../core/bnba.js';
import { namaUnduhan } from '../core/komp.js';
import { susunProfil, HASIL_LABEL, HASIL_WARNA, fotoProfilDari, daftarFotoDok } from './_profil-data.js';
import { teksKondisiRinci } from './_kondisi-barang.js';

const F = 'Calibri', GELAP = '0B3B2A', HIJAU = '17824A', EMAS = 'E7B416', JUDUL = '142033', REDUP = '66717E', GARIS = 'E3E8EE';
const W = 13.333, ATAS = 1.3, BAWAH = 6.9;   // area isi slide (inci)
const potong = (t, n) => { t = String(t ?? '—'); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
// perkiraan jumlah baris teks (Calibri ± 0,5 em per huruf) — dibuat sedikit berlebih agar tidak pernah melewati kotak
const baris = (teks, lebarInci, pt) => {
  const muat = Math.max(4, Math.floor((lebarInci * 72 - 12) / (pt * 0.53)));
  return String(teks ?? '').split('\n').reduce((a, s) => a + Math.max(1, Math.ceil(s.length / muat)), 0);
};

/** opsi: { d, smv, dok, penuh, mode: 'internal'|'luar', cakupan: 'lengkap'|'smv', foto, progres } */
export async function unduhProfilPptx({ d, smv, dok, penuh = null, mode = 'internal', cakupan = 'lengkap', foto = true, progres }) {
  const { muatPptx, muatLogo, pasangLogo, fotoPas, hiasSampul } = await import('./smv-ekspor.js');
  const Pptx = await muatPptx(); const p = new Pptx();
  const P = susunProfil({ d, smv, penuh, mode, cakupan });
  const b = P.b, smvSaja = cakupan === 'smv';
  p.layout = 'LAYOUT_WIDE'; p.author = 'SITASI TSKPO'; p.company = 'Direktorat RSTSKPO, Kementerian Sosial RI'; p.title = (smvSaja ? 'Supermonev PM — ' : 'Profil PM — ') + b.nama;
  const logo = await muatLogo();
  // v2.15.0: foto profil PM pada sampul (kotak foto tidak dibuat bila PM belum punya foto)
  const RASIO_FOTO = 1.95 / 2.05, fotoSampul = await (async () => { const id = fotoProfilDari(dok); return id ? fotoPas(id, RASIO_FOTO) : null; })();
  let noSlide = 0;
  const kepala = (sl, judul) => {
    noSlide++;
    sl.background = { color: 'F7F9FB' };
    sl.addShape(p.ShapeType.rect, { x: 0, y: 0, w: W, h: 1.05, fill: { color: GELAP }, line: { color: GELAP, width: 0 } });
    sl.addShape(p.ShapeType.rect, { x: 0, y: 1.05, w: W, h: 0.05, fill: { color: EMAS }, line: { color: EMAS, width: 0 } });
    sl.addText(smvSaja ? 'SUPERMONEV · PROFIL PEMANTAUAN PM' : 'PROFIL PENERIMA MANFAAT', { x: 0.5, y: 0.12, w: 7.5, h: 0.28, fontFace: F, fontSize: 11, bold: true, color: 'F2C94C', charSpacing: 2, margin: 0 });
    sl.addText(potong(judul, 52), { x: 0.5, y: 0.42, w: 8.2, h: 0.52, fontFace: F, fontSize: judul.length > 40 ? 20 : 24, bold: true, color: 'FFFFFF', margin: 0, valign: 'middle' });
    sl.addText([{ text: potong(b.nama, 34), options: { bold: true, color: 'FFFFFF', breakLine: true } }, { text: 'NIK ' + P.nik, options: { color: 'B9CFC3' } }],
      { x: 8.8, y: 0.2, w: 4.05, h: 0.7, fontFace: F, fontSize: 12, align: 'right', valign: 'middle', margin: 0 });
  };
  const kaki = (sl, teks = '') => {
    sl.addText(potong(teks, 120), { x: 0.5, y: 7.03, w: 8.6, h: 0.3, fontFace: F, fontSize: 10, color: REDUP, margin: 0 });
    sl.addText(`SITASI TSKPO · Dit. RSTSKPO Kemensos RI · ${noSlide}`, { x: 9.0, y: 7.03, w: 3.85, h: 0.3, fontFace: F, fontSize: 10, color: REDUP, align: 'right', margin: 0 });
  };
  const kotak = (sl, x, y, w, h, jd) => {
    sl.addShape(p.ShapeType.roundRect, { x, y, w, h, fill: { color: 'FFFFFF' }, line: { color: GARIS, width: 1 }, rectRadius: 0.1 });
    sl.addText(String(jd).toUpperCase(), { x: x + 0.2, y: y + 0.1, w: w - 0.4, h: 0.3, fontFace: F, fontSize: 11, bold: true, color: REDUP, charSpacing: 1, margin: 0 });
  };
  // tabel label/nilai: ukuran huruf dipilih otomatis agar seluruh baris muat di tinggi yang tersedia
  const tabelKv = (sl, rows, x, y, w, maksH, { maks = 18, rasio = 0.42 } = {}) => {
    const data = rows.slice(0, maks).map(([k, v]) => [potong(k, 40), potong(v, 160)]);
    const lw = w * rasio, vw = w - lw;
    let pt = 11, tinggi = [];
    for (; pt >= 7.5; pt -= 0.5) {
      tinggi = data.map(([k, v]) => (Math.max(baris(k, lw, pt), baris(v, vw, pt)) * pt * 1.22) / 72 + 0.1);
      if (tinggi.reduce((a, c) => a + c, 0) <= maksH) break;
    }
    sl.addTable(data.map(([k, v]) => [{ text: k, options: { bold: true, color: REDUP } }, { text: v, options: { color: JUDUL } }]),
      { x, y, w, colW: [lw, vw], rowH: tinggi, fontFace: F, fontSize: pt, border: { type: 'solid', color: 'EEF1F4', pt: 1 }, valign: 'middle', margin: [2, 5, 2, 5], autoPage: false });
  };
  const kotakKv = (sl, x, y, w, h, jd, rows, o) => { kotak(sl, x, y, w, h, jd); tabelKv(sl, rows, x + 0.15, y + 0.45, w - 0.3, h - 0.6, o); };
  const jmlLangkah = smvSaja ? 4 : 7;

  // ---------------------------------------------------------------- 1. sampul
  progres?.(1, jmlLangkah, 'Menyusun sampul…');
  let s = p.addSlide(); noSlide++; s.background = { color: GELAP };
  hiasSampul(p, s);   // dua lingkaran di kanan atas (sesuai contoh), tidak memotong kartu
  pasangLogo(s, logo, 0.7, 0.55, 0.95);
  // foto profil di kanan atas, di atas lingkaran hiasan (seperti contoh); teks di kiri dipersempit agar tidak tertimpa
  const lebarTeks = fotoSampul ? 7.4 : 11.9;
  if (fotoSampul) {
    const fx = 8.5, fy = 0.85, fw = 1.95, fh = 2.05;
    s.addShape(p.ShapeType.rect, { x: fx - 0.06, y: fy - 0.06, w: fw + 0.12, h: fh + 0.12, fill: { color: 'FFFFFF' }, line: { color: '2A9661', width: 1.25 } });
    s.addImage({ data: fotoSampul.replace(/^data:/, ''), x: fx, y: fy, w: fw, h: fh, altText: 'Foto profil ' + b.nama });
  }
  s.addText(smvSaja ? 'SUPERMONEV · PROFIL PEMANTAUAN PM' : 'PROFIL PENERIMA MANFAAT · 1 ORANG 1 PROFIL', { x: 0.7, y: 1.75, w: lebarTeks, h: 0.4, fontFace: F, fontSize: 14, bold: true, color: 'F2C94C', charSpacing: 3, margin: 0 });
  s.addText(potong(b.nama, fotoSampul ? 34 : 46), { x: 0.7, y: 2.2, w: lebarTeks, h: 1.0, fontFace: F, fontSize: b.nama.length > (fotoSampul ? 22 : 30) ? 30 : 40, bold: true, color: 'FFFFFF', margin: 0, valign: 'middle' });
  s.addText([{ text: `NIK ${P.nik}  ·  No. KK ${P.kk}`, options: { breakLine: true } }, { text: P.ket || '—' }],
    { x: 0.7, y: 3.25, w: 11.8, h: 0.9, fontFace: F, fontSize: 16, color: 'B9CFC3', valign: 'top', margin: 0 });
  const kartu = smvSaja
    ? [['Bantuan', P.status[2][1]], ['Hasil terakhir', P.ringkasSmv.hasilAkhir ? HASIL_LABEL[P.ringkasSmv.hasilAkhir] + ' (' + P.ringkasSmv.labelAkhir + ')' : 'Belum ada penilaian'],
       ['Monitoring', `${angka(P.ringkasSmv.jumlahTerverifikasi)} dari ${angka(P.ringkasSmv.jumlahJadwal)} jadwal terverifikasi`]]
    : P.status.map(([k, v], i) => [`${i + 1} · ${k}`, v]);
  kartu.forEach(([k, v], i) => {
    s.addShape(p.ShapeType.roundRect, { x: 0.7 + i * 4.1, y: 4.5, w: 3.9, h: 1.65, fill: { color: 'FFFFFF', transparency: 90 }, line: { color: 'FFFFFF', transparency: 80, width: 1 }, rectRadius: 0.15 });
    s.addText(k, { x: 0.9 + i * 4.1, y: 4.6, w: 3.5, h: 0.35, fontFace: F, fontSize: 12, color: 'B9CFC3', margin: 0 });
    s.addText(potong(v, 70), { x: 0.9 + i * 4.1, y: 4.98, w: 3.5, h: 1.1, fontFace: F, fontSize: String(v).length > 42 ? 14 : 17, bold: true, color: 'FFFFFF', valign: 'top', margin: 0 });
  });
  s.addText(`Pokja ${P.pokja} · ${P.lokasi || '—'}`, { x: 0.7, y: 6.4, w: 11.8, h: 0.35, fontFace: F, fontSize: 13, color: 'B9CFC3', margin: 0 });
  s.addText(`${P.catatan}  ·  Dibuat ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, { x: 0.7, y: 6.85, w: 11.9, h: 0.3, fontFace: F, fontSize: 11, italic: true, color: '8FB5A2', margin: 0 });

  if (!smvSaja) {
    // ---------------------------------------------------------------- 2. profil & alamat
    progres?.(2, jmlLangkah, 'Profil BNBA…');
    s = p.addSlide(); kepala(s, '1 · Profil & Alamat (BNBA)');
    kotakKv(s, 0.4, ATAS, 4.1, BAWAH - ATAS, 'Profil PPKS', P.grupProfil);
    kotakKv(s, 4.62, ATAS, 4.1, BAWAH - ATAS, 'Alamat KTP', P.grupKtp);
    kotakKv(s, 8.84, ATAS, 4.09, BAWAH - ATAS, 'Alamat domisili & umum', P.grupDom);
    kaki(s, P.catatan);

    // ---------------------------------------------------------------- 3. intervensi & ekonomi
    s = p.addSlide(); kepala(s, '2 · Rencana Intervensi & Ekonomi Awal');
    kotakKv(s, 0.4, ATAS, 6.15, BAWAH - ATAS, 'Rencana intervensi', P.grupIntervensi, { rasio: 0.34 });
    kotakKv(s, 6.75, ATAS, 6.18, BAWAH - ATAS, 'Data dasar ekonomi (sebelum bantuan)', P.grupEkonomi, { rasio: 0.5 });
    kaki(s);

    // ---------------------------------------------------------------- 4. 11 tahap (15 baris + judul, selalu muat satu slide)
    progres?.(3, jmlLangkah, '11 tahap SK…');
    s = p.addSlide(); kepala(s, '3 · Usulan & SK — 11 Tahap Pencairan');
    s.addText(potong(`${P.usulanJudul}  ·  ${P.noRegister}`, 120), { x: 0.5, y: 1.2, w: 12.3, h: 0.32, fontFace: F, fontSize: 12.5, bold: true, color: JUDUL, margin: 0, valign: 'middle' });
    const kepTab = ['Tahap', 'Nama tahap', 'Status', 'Petugas (PIC)', 'Selesai'].map((t) => ({ text: t, options: { bold: true, color: 'FFFFFF', fill: { color: GELAP } } }));
    const rh = Math.min(0.34, (BAWAH - 1.6) / (P.tahap.length + 1));
    s.addTable([kepTab, ...P.tahap.map((t) => [{ text: t.no, options: { bold: true, color: t.warna } }, potong(t.nama, 52),
      { text: t.status, options: { bold: true, color: t.status === 'Selesai' ? '0E5530' : t.status === 'Sedang berjalan' ? '6B4E08' : t.status === 'Dikembalikan' ? '9C3A2A' : REDUP } },
      potong(t.pic, 38), t.selesai])],
    { x: 0.5, y: 1.6, w: 12.3, colW: [0.8, 4.7, 1.9, 3.1, 1.8], rowH: rh, fontFace: F, fontSize: 10, color: JUDUL, border: { type: 'solid', color: 'EEF1F4', pt: 1 }, valign: 'middle', margin: [1, 5, 1, 5], autoPage: false });
    kaki(s, `No. SK ${P.u.no_sk || '—'} · ${tanggal(P.u.tgl_sk)}`);

    // ---------------------------------------------------------------- 5. pencairan & penyalur
    s = p.addSlide(); kepala(s, '4 · Pencairan, Rekening & Penyalur');
    kotakKv(s, 0.4, ATAS, 6.3, BAWAH - ATAS, 'Pencairan & rekening', P.cair, { rasio: 0.38 });
    kotak(s, 6.9, ATAS, 6.03, BAWAH - ATAS, 'Petugas penyalur');
    if (P.penyalur.length) s.addTable(P.penyalur.slice(0, 8).map((x) => [{ text: potong(x.nama, 28), options: { bold: true } }, potong(x.ket, 40), x.tgl]),
      { x: 7.05, y: ATAS + 0.45, w: 5.73, colW: [2.0, 2.53, 1.2], rowH: 0.45, fontFace: F, fontSize: 10.5, color: JUDUL, border: { type: 'solid', color: 'EEF1F4', pt: 1 }, valign: 'middle', margin: [2, 5, 2, 5], autoPage: false });
    else s.addText('Belum ada petugas penyalur tercatat.', { x: 7.1, y: ATAS + 0.5, w: 5.6, h: 0.4, fontFace: F, fontSize: 12, italic: true, color: REDUP, margin: 0 });
    if (P.penyalur.length > 8) s.addText(`Menampilkan 8 dari ${P.penyalur.length} petugas.`, { x: 7.1, y: BAWAH - 0.35, w: 5.6, h: 0.3, fontFace: F, fontSize: 10, italic: true, color: REDUP, margin: 0 });
    kaki(s, P.luar ? 'Nomor rekening disamarkan.' : '');
  } else {
    // ---------------------------------------------------------------- 2 (Supermonev saja). identitas & bantuan
    progres?.(2, jmlLangkah, 'Identitas & bantuan…');
    s = p.addSlide(); kepala(s, 'Identitas & Bantuan');
    const pilih = (rows, labels) => rows.filter(([k]) => labels.includes(k));
    kotakKv(s, 0.4, ATAS, 6.15, BAWAH - ATAS, 'Identitas PM', [...pilih(P.grupProfil, ['NAMA', 'NIK', 'NO. KK', 'TGL LAHIR', 'USIA', 'JENIS KELAMIN', 'PEKERJAAN SAAT INI']),
      ['KLASTER PPKS', P.b.klaster_ppks || '—'], ['POKJA PENGUSUL', P.pokja], ['WILAYAH', P.lokasi || '—']], { rasio: 0.36 });
    kotakKv(s, 6.75, ATAS, 6.18, BAWAH - ATAS, 'Bantuan & data dasar ekonomi', [...pilih(P.grupIntervensi, ['JENIS BANTUAN', 'NILAI BANTUAN', 'RINCIAN BARANG']),
      ['STATUS PENCAIRAN', P.cair[0][1]], ...P.grupEkonomi, ['PENDAPATAN BERSIH SEBELUM BANTUAN', P.ringkasSmv.dasar == null ? '—' : rupiah(P.ringkasSmv.dasar)]], { rasio: 0.45 });
    kaki(s, P.catatan);
  }

  // ---------------------------------------------------------------- foto dokumentasi
  progres?.(smvSaja ? 3 : 4, jmlLangkah, 'Dokumentasi…');
  const daftarFoto = daftarFotoDok(dok, { hanyaSmv: smvSaja });
  if (!smvSaja || (foto && daftarFoto.length)) {
    s = p.addSlide(); kepala(s, smvSaja ? 'Foto Supermonev' : '5 · Dokumentasi Foto');
    if (!foto) s.addText('Foto tidak disertakan pada berkas ini.', { x: 0.6, y: 1.5, w: 12, h: 0.4, fontFace: F, fontSize: 13, italic: true, color: REDUP, margin: 0 });
    else if (!daftarFoto.length) s.addText('Belum ada foto dokumentasi.', { x: 0.6, y: 1.5, w: 12, h: 0.4, fontFace: F, fontSize: 13, italic: true, color: REDUP, margin: 0 });
    else {
      let i = 0;
      for (const f of daftarFoto.slice(0, 6)) {
        const col = i % 3, bar = Math.floor(i / 3), x = 0.5 + col * 4.15, y = 1.3 + bar * 2.8; i++;
        s.addShape(p.ShapeType.roundRect, { x, y, w: 3.95, h: 2.65, fill: { color: 'FFFFFF' }, line: { color: GARIS, width: 1 }, rectRadius: 0.08 });
        const dt = await fotoPas(f.id, 3.75 / 2.1); if (dt) s.addImage({ data: dt.replace(/^data:/, ''), x: x + 0.1, y: y + 0.1, w: 3.75, h: 2.1 });
        s.addText(potong(f.kat, 44), { x: x + 0.1, y: y + 2.25, w: 3.75, h: 0.3, fontFace: F, fontSize: 10, bold: true, color: REDUP, margin: 0 });
      }
    }
    kaki(s, daftarFoto.length > 6 && foto ? `Menampilkan 6 dari ${daftarFoto.length} foto.` : '');
  }

  // ---------------------------------------------------------------- Supermonev: ringkasan + tabel 10 minggu terakhir
  progres?.(smvSaja ? 4 : 5, jmlLangkah, 'Supermonev…');
  const R = P.ringkasSmv, mg = R.mingguan;
  s = p.addSlide(); kepala(s, smvSaja ? 'Hasil Monitoring' : '6 · Supermonev — Pemantauan Pascapenyaluran');
  s.addText(!R.dimonitor ? 'Jenis bantuan ini tidak dimonitor Supermonev.' : `Pendapatan bersih sebelum bantuan: ${R.dasar == null ? '—' : rupiah(R.dasar)}  ·  ${angka(R.jumlahTerverifikasi)} dari ${angka(R.jumlahJadwal)} jadwal sudah terverifikasi`,
    { x: 0.5, y: 1.2, w: 12.3, h: 0.36, fontFace: F, fontSize: 13, bold: true, color: JUDUL, margin: 0, valign: 'middle' });
  Object.keys(HASIL_LABEL).forEach((k, i) => {
    const x = 0.5 + i * 3.1;
    s.addShape(p.ShapeType.roundRect, { x, y: 1.62, w: 2.95, h: 0.42, fill: { color: HASIL_WARNA[k] }, line: { color: HASIL_WARNA[k], width: 0 }, rectRadius: 0.08 });
    s.addText(`${HASIL_LABEL[k]}: ${angka(R.hitungHasil[k])} ${mg ? "minggu" : "putaran"}`, { x, y: 1.62, w: 2.95, h: 0.42, fontFace: F, fontSize: 11, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', margin: 0 });
  });
  const put = P.smvBaris.slice(-10);
  if (put.length) {
    const kt = [mg ? 'Minggu' : 'Putaran', 'Jatuh tempo', 'Petugas', 'Status', 'Hasil', 'Pendapatan bersih', 'Perubahan'].map((t) => ({ text: t, options: { bold: true, color: 'FFFFFF', fill: { color: GELAP } } }));
    s.addTable([kt, ...put.map((x) => [{ text: potong(x.label, 16), options: { bold: true } }, x.jatuh, potong(x.petugas, 26), x.status,
      { text: x.hasil, options: { bold: !!x.kodeHasil, color: x.kodeHasil ? HASIL_WARNA[x.kodeHasil] : REDUP } }, x.bersih, x.ubah])],
    { x: 0.5, y: 2.2, w: 12.3, colW: [1.4, 1.6, 2.6, 1.5, 2.2, 1.8, 1.2], rowH: Math.min(0.4, (BAWAH - 2.35) / (put.length + 1)), fontFace: F, fontSize: 10.5, color: JUDUL,
      border: { type: 'solid', color: 'EEF1F4', pt: 1 }, valign: 'middle', margin: [1, 5, 1, 5], autoPage: false });
  } else s.addText('Belum ada jadwal monitoring. Jadwal muncul otomatis 3 bulan setelah bantuan cair.', { x: 0.5, y: 2.3, w: 12.3, h: 0.5, fontFace: F, fontSize: 13, italic: true, color: REDUP, margin: 0 });
  kaki(s, P.smvBaris.length > put.length ? `Menampilkan ${put.length} dari ${P.smvBaris.length} ${mg ? 'minggu' : 'putaran'} terakhir; selengkapnya pada grafik.`
    : mg ? 'Monitoring setiap minggu, mulai 3 bulan setelah pencairan.' : 'Monitoring setiap 3 bulan setelah pencairan.');

  // grafik pendapatan per minggu
  if (P.smvTerisi.length) {
    const sg = p.addSlide(); kepala(sg, `Grafik pendapatan per ${mg ? 'minggu' : 'putaran'}`);
    const lb = P.smvTerisi.map((x) => x.label), seri = [{ name: 'Pendapatan bersih', labels: lb, values: P.smvTerisi.map((x) => x.nilai) }];
    if (R.dasar != null) seri.push({ name: 'Sebelum bantuan', labels: lb, values: lb.map(() => Number(R.dasar) || 0) });
    sg.addChart(p.ChartType.line, seri, { x: 0.5, y: 1.3, w: 12.3, h: 5.5, fontFace: F, chartColors: ['17824A', '8A96A3'], lineSize: 2, lineDataSymbol: 'circle', lineDataSymbolSize: 7,
      showLegend: true, legendPos: 'b', legendFontSize: 11, valAxisLabelFormatCode: '#,##0', valAxisMinVal: 0, valAxisLabelFontSize: 10, valGridLine: { color: 'EEF1F4', size: 0.75 },
      catAxisLabelFontSize: 10, catGridLine: { style: 'none' } });
    kaki(sg, `${P.smvTerisi.length} isian terverifikasi · ${tanggal(P.smvTerisi[0].tgl)} s.d. ${tanggal(P.smvTerisi[P.smvTerisi.length - 1].tgl)}`);
  }
  // isian terakhir yang terverifikasi
  const i = P.smvAkhir;
  if (i) {
    const sl = p.addSlide(); kepala(sl, `Isian terakhir · ${i.label}`);
    kotakKv(sl, 0.4, ATAS, 4.1, BAWAH - ATAS, 'Keberhasilan & keuangan', [['Tanggal kunjungan', tanggal(i.tgl_kunjungan)], ['Hasil', HASIL_LABEL[i.hasil] || i.hasil || '—'],
      ['Usaha berjalan', i.usaha_berjalan == null ? '—' : i.usaha_berjalan ? 'Ya' : 'Tidak'], ['Pendapatan kotor', rupiah(i.pendapatan_kotor)], ['Pengeluaran', rupiah(i.pengeluaran)],
      ['Pendapatan bersih', rupiah(i.pendapatan_bersih)], ['Perubahan', i.kenaikan == null ? '—' : (i.kenaikan > 0 ? '+' : '') + angka(i.kenaikan) + '%'], ['Tambahan pekerja', angka(i.tambah_pekerja || 0) + ' orang']]);
    kotakKv(sl, 4.62, ATAS, 4.1, BAWAH - ATAS, 'Situasi barang & modal', [['Kondisi barang', ((t) => (t.length > 150 ? t.slice(0, 147) + '…' : t) || '—')(teksKondisiRinci(i))], ['Modal usaha', rupiah(i.modal_usaha)], ['Sumber modal', i.sumber_modal || '—'],
      ['Catatan barang', i.catatan_barang || '—'], ['Perkembangan', i.perkembangan || '—']]);
    kotak(sl, 8.84, ATAS, 4.09, BAWAH - ATAS, 'Kendala');
    const kd = potong(i.ringkasan_kendala || i.kendala || 'Tidak ada kendala tercatat.', 420);
    sl.addText(kd, { x: 9.04, y: ATAS + 0.5, w: 3.7, h: 3.6, fontFace: F, fontSize: kd.length > 260 ? 11 : 13, italic: true, color: JUDUL, valign: 'top', margin: 0 });
    if ((i.kategori_kendala || []).length) sl.addText(potong(i.kategori_kendala.join(' · '), 120), { x: 9.04, y: BAWAH - 1.2, w: 3.7, h: 1.0, fontFace: F, fontSize: 11, bold: true, color: '8E3422', valign: 'bottom', margin: 0 });
    kaki(sl, `Petugas ${i.petugas_nama || '—'} · Diverifikasi ${i.diverifikasi_nama || '—'}`);
  }
  progres?.(jmlLangkah, jmlLangkah, 'Menyimpan berkas…');
  await p.writeFile({ fileName: namaUnduhan(P.judulBerkas) + '.pptx' });
}
