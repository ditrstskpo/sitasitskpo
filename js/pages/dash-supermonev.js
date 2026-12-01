// Dashboard Supermonev — Evaluasi Hasil Pascapenyaluran (PRD 5.4 & 7.3). Hanya isian TERVERIFIKASI yang dihitung.
// Pita gelap "fajar" berisi grafik distribusi hasil, peta sebaran, dan kinerja verifikator; kartu terang berisi
// hasil per Pokja / putaran / klaster, kendala terbanyak, kendala terbaru, kinerja petugas, dan verifikasi belanja.
import { html, raw, angka, debounce } from '../core/util.js';
import { ikon } from '../core/icons.js';
import { api } from '../core/api.js';
import { bus, swr, hapusCache } from '../core/store.js';
import { judulHalaman, kotakGalat, pesanGalat, kosong } from '../core/ui.js';
import { opsi, pokjaCepat } from '../core/komp.js';
import { batang, donat, kolom3d, tabelGrafik, meter, rupiahSingkat } from '../core/grafik.js';
import { gambarPeta } from '../core/peta.js';
import { pasangEfek, segarkanEfek } from '../core/efek.js';
import { rupiah } from '../core/bnba.js';
import { KLASTER, PROVINSI, kepalaPita, kartuGrafik } from './_t34.js';
import { HASIL, URUT_HASIL, lencanaHasil, cincin, bandingPendapatan, catatanPratinjau, aturMingguan, mingguanAktif, namaPutaran, daftarPutaran } from './_smv.js';
import * as P from '../core/peran.js';
import { bukaEksporProfil } from './_profil-ekspor.js';

export async function render(el, { sesi: s }) {
  const f = { tahun: '', putaran: '', pokja: '', provinsi: '', klaster: '' };
  const pokja = await pokjaCepat().catch(() => []);
  const verif = P.isSuperAdmin(s) || P.diPokja(s, 'SUPERMONEV', 'kapokja');
  const tugaskan = P.isSuperAdmin(s) || P.diPokja(s, 'SUPERMONEV', 'kapokja') || P.diPokja(s, 'TU', 'kapokja');
  el.innerHTML = String(html`
    <div class="latar-hidup smv-latar">
    ${judulHalaman({ pill: 'Evaluasi Hasil Pascapenyaluran', sorot: 'Dashboard Supermonev', sisa: '',
      sub: 'Apakah bantuan ATENSI benar-benar membantu PM? Dashboard ini merangkum hasil monitoring lapangan yang sudah diverifikasi Kapokja Supermonev: keberhasilan usaha, perubahan pendapatan, dan kendala.',
      aksi: String(html`<a class="btn btn-secondary" href="#/ekspor-supermonev">${raw(ikon('presentation', 18))} Ekspor PPTX &amp; Laporan</a>
        ${tugaskan ? html`<a class="btn btn-secondary" href="#/penugasan-supermonev">${raw(ikon('user-check', 18))} Penugasan</a>` : ''}
        ${verif ? html`<a class="btn btn-primary" href="#/supermonev?tab=antrean" data-tombol-antre>${raw(ikon('shield', 18))} Antrean Verifikasi</a>` : ''}`) })}
    ${catatanPratinjau()}
    <section class="card filter-card rv" style="margin-bottom:24px">
      <div class="filter-head">${raw(ikon('sliders', 20))}<b>Saring dashboard</b><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-reset>${raw(ikon('refresh', 16))} Reset</button></div>
      <div class="dash-filter">
        <select class="select" data-f="tahun" aria-label="Tahun"><option value="">Semua tahun</option></select>
        <select class="select" data-f="putaran" aria-label="${namaPutaran()}">${opsi(daftarPutaran(), '', mingguanAktif() ? 'Semua minggu' : 'Semua putaran')}</select>
        <select class="select" data-f="pokja" aria-label="Pokja">${opsi(pokja.filter((p) => p.kelompok === 'teknis').map((p) => [p.id, 'Pokja ' + p.nama_pendek]), '', 'Semua Pokja')}</select>
        <select class="select" data-f="provinsi" aria-label="Provinsi">${opsi(PROVINSI, '', 'Semua provinsi')}</select>
        <select class="select" data-f="klaster" aria-label="Klaster">${opsi(KLASTER, '', 'Semua klaster')}</select>
      </div></section>
    <div data-kpi><div class="kpi-row kpi-5">${[1, 2, 3, 4, 5].map(() => html`<div class="skel" style="height:138px;border-radius:20px"></div>`)}</div></div>
    </div>
    <section class="band smv-fajar berkisi rv angkat3d" style="margin:24px 0">
      <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div><div class="fajar-sinar" aria-hidden="true"></div>
      ${kepalaPita({ pill: 'Distribusi & Kinerja', sorot: 'Hasil Monitoring', judul: 'dan Kinerja Verifikator', sub: 'Lingkaran = persentase PM yang usahanya berhasil (termasuk berhasil dengan catatan). Arahkan kursor ke grafik untuk melihat angka.' })}
      <div class="smv-panggung" data-pita><div class="skel" style="height:300px;opacity:.15;border-radius:20px"></div></div>
    </section>
    <section class="band smv-peta rv" style="margin-bottom:24px">
      ${kepalaPita({ pill: 'Sebaran', sorot: 'Peta Keberhasilan', judul: 'per Provinsi', sub: 'Dinilai dari perbandingan: PM berhasil dibanding PM yang sudah disalurkan di provinsi itu, bukan dari jumlah saja. Contoh: 6 dari 10 PM berhasil (60%) lebih rendah daripada 3 dari 3 PM berhasil (100%).' })}
      <div class="peta-mode" style="position:relative;z-index:1"><div class="segmen" role="group" aria-label="Tampilan peta">
        <button type="button" data-peta-mode="persen" aria-pressed="true">Tingkat keberhasilan</button><button type="button" data-peta-mode="isian" aria-pressed="false">Jumlah isian</button></div></div>
      <div class="dash-sorotan"><div class="peta-wadah" data-peta><div class="skel" style="height:300px;opacity:.15;border-radius:20px"></div></div></div>
      <div class="peringkat-wilayah" data-peringkat style="position:relative;z-index:1"></div>
      <div data-tbl-prov style="position:relative;z-index:1"></div>
    </section>
    <div class="grid grid-2" style="margin-bottom:24px"><div data-g="hasil-klaster"></div><div data-g="putaran"></div></div>
    <div data-rincian hidden style="margin-bottom:24px"></div>
    <div class="grid grid-2" style="margin-bottom:24px"><div data-g="kendala"></div><div data-g="terbaru"></div></div>
    <div class="grid grid-2" style="margin-bottom:24px"><div data-g="klaster"></div><div data-g="petugas"></div></div>`);
  pasangEfek(el);
  const $ = (q) => el.querySelector(q);

  const kpi = (kelas, ik, label, nilai, satuan, note, opsiAngka = '') => html`<div class="kpi ${kelas}" data-tilt><span class="kpi-badge">${raw(ikon(ik, 22))}</span><span class="kpi-label">${label}</span>
    <span class="kpi-num">${nilai == null ? '—' : html`<span data-hitung="${nilai}" ${raw(opsiAngka)}>0</span>`}<small>${satuan}</small></span><span class="kpi-note">${note}</span></div>`;
  function gambar(d) {
    aturMingguan(d.mingguan);
    const satuan = mingguanAktif() ? 'isian' : 'PM';
    const sb = $('[data-f="tahun"]');
    if (sb.options.length <= 1 && d.tahun?.length) sb.innerHTML = String(html`<option value="">Semua tahun</option>${d.tahun.map((t) => html`<option value="${t}">${t}</option>`)}`);
    const ant = el.querySelector('[data-tombol-antre]');
    if (ant) ant.innerHTML = String(html`${raw(ikon('shield', 18))} Antrean Verifikasi${d.menunggu ? html` <span class="hitung">${angka(d.menunggu)}</span>` : ''}`);
    $('[data-kpi]').innerHTML = String(html`<div class="kpi-row kpi-5">
      ${kpi('', 'clipboard-check', 'Isian Terverifikasi', d.total, satuan, mingguanAktif() ? `${angka(d.jatuh_tempo)} jadwal mingguan sudah jatuh tempo` : `${angka(d.jatuh_tempo)} PM sudah jatuh tempo`)}
      ${kpi('teal', 'trending-up', 'Tingkat Keberhasilan', d.berhasil_persen, '%', 'berhasil + berhasil dengan catatan', 'data-desimal="1"')}
      ${kpi('gold', 'banknote', 'Rata-rata Kenaikan Pendapatan', d.kenaikan_rata, '%', d.bersih_rata != null ? `rata-rata ${rupiahSingkat(d.dasar_rata)} → ${rupiahSingkat(d.bersih_rata)}/bulan` : 'dibanding sebelum bantuan', 'data-desimal="1"')}
      ${kpi('sky', 'gauge', 'Cakupan Monitoring', d.cakupan, '%', mingguanAktif() ? 'jadwal jatuh tempo yang sudah terverifikasi' : 'PM jatuh tempo yang sudah terverifikasi', 'data-desimal="1"')}
      ${kpi('coral', 'users', 'Tambahan Tenaga Kerja', d.pekerja_baru, 'orang', 'direkrut PM sejak bantuan')}</div>`);

    const hasil = d.hasil.filter((x) => x.n > 0).sort((a, b) => b.n - a.n);   // urut sama dengan grafik donat agar warna cocok
    const totalAntre = (d.menunggu || 0) + (d.perbaikan || 0) + (d.belum_ditugaskan || 0);
    $('[data-pita]').innerHTML = String(html`
      <div class="sp-kiri kaca-gelap">${cincin(d.berhasil_persen || 0, { ukuran: 190, tebal: 12, label: d.berhasil_persen == null ? '—' : angka(d.berhasil_persen) + '%', sub: 'usaha berhasil', warna: '#5FD39B' })}
        <div class="sp-legenda">${URUT_HASIL.map((k) => { const x = d.hasil.find((h) => h.kode === k); return html`<div>${lencanaHasil(k)}<b>${angka(x?.n || 0)}</b></div>`; })}</div></div>
      <div class="sp-tengah kaca-gelap"><h3>Distribusi hasil penilaian</h3>
        ${donat(hasil, { tengah: satuan, ukuran: 150, warna: hasil.map((x) => HASIL[x.kode].c) })}
        <h3 style="margin-top:18px">Pendapatan bersih rata-rata per bulan</h3>${bandingPendapatan(d.dasar_rata, d.bersih_rata, { gelap: true })}</div>
      <div class="sp-kanan kaca-gelap"><div class="spk-a"><h3>${raw(ikon('shield', 18))} Kinerja verifikator</h3>
        ${d.verifikator.length ? html`<div class="verifikator-daftar">${d.verifikator.map((v, i) => html`<div class="vf" style="--i:${i}"><span class="vf-av">${raw(ikon('badge-check', 18))}</span>
          <span><b>${v.nama}</b><small>rata-rata ${angka(v.rata_hari)} hari sejak diajukan</small></span><b class="vf-n">${angka(v.n)}</b></div>`)}</div>` : html`<p class="redup">Belum ada verifikasi.</p>`}</div>
        <div class="spk-b"><h3>Pekerjaan tertunda</h3>
        <div class="mini-statistik">
          <a class="mini-stat" href="#/supermonev?tab=antrean"><b>${angka(d.menunggu)}</b><span>Menunggu verifikasi</span></a>
          <div><b>${angka(d.perbaikan)}</b><span>Dikembalikan ke petugas</span></div>
          <a class="mini-stat" href="#/penugasan-supermonev"><b>${angka(d.belum_ditugaskan)}</b><span>Belum ditugaskan</span></a></div>
        ${!totalAntre ? html`<p class="redup" style="margin-top:8px">${raw(ikon('check-circle', 16))} Tidak ada pekerjaan tertunda.</p>` : ''}</div></div>`);

    dataDash = d; gambarPetaSmv();

    // v2.11.0: monitoring mingguan → grafik per bulan (12 bulan terakhir); cara lama tetap per putaran
    const perBulan = (d.per_bulan_hasil || []).slice(-12).map((x) => ({ label: new Date(x.bulan + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }), n: x.n, berhasil: x.berhasil }));
    el.querySelector('[data-g="putaran"]').innerHTML = String(mingguanAktif()
      ? kartuGrafik('Isian Mingguan per Bulan', 'Jumlah isian mingguan terverifikasi setiap bulan (12 bulan terakhir); minggu ke-1 = 3 bulan setelah cair',
        html`${kolom3d(perBulan, { warna: '#8C6A3E', satuan: 'isian' })}${tabelGrafik(perBulan, [['label', 'Bulan'], ['n', 'Isian', angka], ['berhasil', 'Berhasil', angka]])}`, { tunda: 60 })
      : kartuGrafik('Isian per Putaran Monitoring', 'Putaran 1 = 3 bulan setelah cair, putaran 2 = 6 bulan, dst.',
        html`${kolom3d(d.per_putaran, { warna: '#8C6A3E', satuan: 'isian' })}${tabelGrafik(d.per_putaran, [['label', 'Putaran'], ['n', 'Isian', angka], ['berhasil', 'Berhasil', angka]])}`, { tunda: 60 }));
    el.querySelector('[data-g="kendala"]').innerHTML = String(kartuGrafik('Kendala Terbanyak', 'Dikelompokkan otomatis dari isian kendala petugas (satu isian bisa lebih dari satu kendala)',
      html`${batang(d.kendala, { warna: '#D9644A', tipLabel: 'PM', maks: 9 })}${tabelGrafik(d.kendala, [['label', 'Kendala'], ['n', 'PM', angka]])}`));
    el.querySelector('[data-g="terbaru"]').innerHTML = String(kartuGrafik('Ringkasan Kendala Terbaru', 'Ringkasan otomatis yang sudah diperiksa Kapokja Supermonev',
      d.kendala_terbaru.length ? html`<div class="kutipan-daftar">${d.kendala_terbaru.map((k) => html`<blockquote class="kutipan" style="--c:${HASIL[k.hasil]?.c || '#8A96A3'}">
        <p>${k.ringkasan}</p><footer><b>${k.nama}</b> · ${k.kabkota || ''} ${lencanaHasil(k.hasil)}</footer></blockquote>`)}</div>` : kosong({ ikonNama: 'msg', judul: 'Belum ada kendala tercatat' }), { tunda: 60 }));
    const bl = d.belanja || {};
    el.querySelector('[data-g="petugas"]').innerHTML = String(kartuGrafik('Kinerja Petugas & Verifikasi Belanja', 'Penugasan per petugas dan kelengkapan bukti belanja / BAST',
      html`${d.petugas.length ? html`<ul class="ptg-daftar">${d.petugas.map((p, i) => html`<li style="--i:${i}"><div class="ptg-nm"><b>${p.nama}</b><small>${angka(p.selesai)} dari ${angka(p.ditugaskan)} tugas selesai</small></div>
          ${meter(p.ditugaskan ? (p.selesai / p.ditugaskan) * 100 : 0, { warna: '#17824A', label: 'Progres ' + p.nama })}</li>`)}</ul>
        ${tabelGrafik(d.petugas, [['nama', 'Petugas'], ['ditugaskan', 'Ditugaskan', angka], ['selesai', 'Selesai', angka]])}` : html`<p class="redup">Belum ada penugasan.</p>`}
      <div class="belanja-ringkas"><span class="ubin emas">${raw(ikon('receipt', 20))}</span><div><b>Verifikasi belanja, BAST & inventaris</b>
        <small>${angka(bl.terverifikasi)} dari ${angka(bl.layak)} PM wajib · ${angka(bl.menunggu)} menunggu verifikasi</small>${meter(bl.layak ? (bl.terverifikasi / bl.layak) * 100 : 0, { warna: '#C99A06', label: 'Belanja terverifikasi' })}</div>
        <a class="btn btn-ghost btn-sm" href="#/verifikasi-belanja">Buka ${raw(ikon('arrow-right', 16))}</a></div>`, { tunda: 60 }));
    segarkanEfek(el);
  }
  // ---- v2.14.0: peta keberhasilan (dibanding PM yang sudah disalurkan) & hasil per klaster ----
  let dataDash = null, dataKeb = null, modePeta = 'persen';
  const KAT_PERSEN = [
    { warna: '#3B4A56', nama: 'Belum ada PM disalurkan' },
    { warna: '#63B7EC', nama: 'Sudah disalurkan, belum dinilai' },
    { warna: '#E5484D', nama: 'Rendah', ket: 'di bawah 50%' },
    { warna: '#F4D03F', nama: 'Sedang', ket: '50–74%' },
    { warna: '#2FBF71', nama: 'Tinggi', ket: '75% ke atas' },
  ];
  const katPersen = (x) => (!x.disalur ? 0 : !x.dinilai ? 1 : x.persen >= 75 ? 4 : x.persen >= 50 ? 3 : 2);
  const pctTeks = (x) => `${angka(x.berhasil)} dari ${angka(x.disalur)} PM (${angka(x.persen)}%)`;
  function gambarPetaSmv() {
    if (modePeta === 'isian') {
      if (!dataDash) return;
      gambarPeta($('[data-peta]'), { data: dataDash.per_provinsi, label: 'isian', gelap: true }).then(() => segarkanEfek($('[data-peta]')));
      $('[data-peringkat]').innerHTML = '';
      $('[data-tbl-prov]').innerHTML = String(tabelGrafik(dataDash.per_provinsi, [['provinsi', 'Provinsi'], ['n', 'Isian', angka], ['berhasil', 'Berhasil', angka]], { ringkas: 'Lihat sebaran sebagai tabel' }));
      return;
    }
    if (!dataKeb) return;
    const prov = dataKeb.per_provinsi.map((x) => ({ ...x, n: x.disalur }));
    gambarPeta($('[data-peta]'), { data: prov, label: 'PM disalurkan', gelap: true,
      kelas: { kategori: KAT_PERSEN, kat: katPersen, tip: (x) => `${x.provinsi} — ${pctTeks(x)} berhasil · ${angka(x.dinilai)} PM sudah dinilai` } }).then(() => segarkanEfek($('[data-peta]')));
    const dinilai = prov.filter((x) => x.dinilai > 0);
    // tanpa tumpang tindih: separuh teratas (maks 5) di kiri, sisanya dari yang terendah (maks 5) di kanan
    const k = Math.min(5, Math.ceil(dinilai.length / 2));
    const atas = [...dinilai].sort((a, b) => b.persen - a.persen || b.disalur - a.disalur).slice(0, k);
    const bawah = [...dinilai].sort((a, b) => a.persen - b.persen || b.disalur - a.disalur).slice(0, Math.min(5, dinilai.length - k));
    // warna batang mengikuti golongan peta (tinggi hijau, sedang kuning, rendah merah)
    const daftar = (rows) => rows.length ? html`<ol class="pw-daftar">${rows.map((x, i) => html`<li style="--i:${i}"><span class="pw-no">${i + 1}</span>
        <span class="pw-nm"><b>${x.provinsi}</b><small>${pctTeks(x)}</small></span><span class="pw-trek"><i style="--w:${Math.max(2, x.persen)}%;--c:${KAT_PERSEN[katPersen(x)].warna}"></i></span><b class="pw-pct">${angka(x.persen)}%</b></li>`)}</ol>`
      : html`<p class="redup">Belum ada provinsi yang dinilai.</p>`;
    $('[data-peringkat]').innerHTML = String(html`<div class="grid grid-2">
      <div class="kaca-gelap pw-kartu"><h3>${raw(ikon('trending-up', 18))} Wilayah paling banyak berhasil</h3>${daftar(atas)}</div>
      <div class="kaca-gelap pw-kartu"><h3>${raw(ikon('trending-down', 18))} Wilayah paling sedikit berhasil</h3>${daftar(bawah)}</div></div>
      <p class="pw-ket">${raw(ikon('info', 15))} Persentase = PM berhasil (termasuk berhasil dengan catatan) ÷ PM yang sudah disalurkan di provinsi itu. Hasil memakai isian terverifikasi terakhir setiap PM. Total semua provinsi: ${angka(dataKeb.berhasil)} dari ${angka(dataKeb.disalur)} PM berhasil (${dataKeb.disalur ? angka(Math.round(dataKeb.berhasil / dataKeb.disalur * 1000) / 10) : 0}%), ${angka(dataKeb.dinilai)} PM sudah dinilai.</p>`);
    $('[data-tbl-prov]').innerHTML = String(tabelGrafik(prov, [['provinsi', 'Provinsi'], ['disalur', 'Disalurkan', angka], ['dinilai', 'Sudah dinilai', angka], ['berhasil', 'Berhasil', angka], ['persen', '% berhasil', (v) => angka(v) + '%']], { ringkas: 'Lihat tingkat keberhasilan sebagai tabel' }));
  }
  const URUT_HASIL5 = [...URUT_HASIL, 'belum'];
  const warnaHasil = (k) => (k === 'belum' ? '#A9B4BF' : HASIL[k].c), labelHasil5 = (k) => (k === 'belum' ? 'Belum dinilai' : HASIL[k].l);
  function gambarHasilKlaster() {
    const rows = dataKeb?.per_klaster || [];
    if (klasterPilih && !rows.some((x) => x.label === klasterPilih)) { klasterPilih = ''; tutupRincian(); }
    // v2.15.0: klik baris klaster → rincian (jumlah per hasil + daftar nama & NIK) tepat di bawah kartu ini
    const isi = rows.length ? html`<div class="tumpuk tumpuk-klik">${rows.map((p, i) => html`<div class="tumpuk-baris${p.label === klasterPilih ? ' aktif' : ''}" style="--i:${i}" role="button" tabindex="0"
        data-kunci="${p.label}" aria-pressed="${p.label === klasterPilih}" aria-label="${p.label}: ${angka(p.berhasil + p.catatan)} dari ${angka(p.disalur)} PM berhasil. Klik untuk rincian."><span class="tb-nm" title="${p.label}">${p.label}</span>
      <span class="tb-trek">${[['berhasil', p.berhasil], ['berhasil_catatan', p.catatan], ['perlu_pendampingan', p.pendampingan], ['tidak_berhasil', p.tidak], ['belum', p.belum]].filter(([, n]) => n > 0)
        .map(([k, n]) => html`<i style="--w:${(n / p.disalur) * 100}%;--c:${warnaHasil(k)}" data-tip="${p.label} · ${labelHasil5(k)}: ${angka(n)} PM"></i>`)}</span><b title="${angka(p.berhasil + p.catatan)} dari ${angka(p.disalur)} PM berhasil">${angka(p.persen)}%</b></div>`)}
      <div class="legenda-mini">${URUT_HASIL5.map((k) => html`<span><i style="background:${warnaHasil(k)}"></i>${labelHasil5(k)}</span>`)}</div></div>
      ${tabelGrafik(rows, [['label', 'Klaster'], ['disalur', 'Disalurkan', angka], ['berhasil', 'Berhasil', angka], ['catatan', 'Dgn catatan', angka], ['pendampingan', 'Pendampingan', angka], ['tidak', 'Tidak berhasil', angka], ['belum', 'Belum dinilai', angka], ['persen', '% berhasil', (v) => angka(v) + '%']])}`
      : kosong({ ikonNama: 'chart', judul: 'Belum ada PM yang disalurkan' });
    el.querySelector('[data-g="hasil-klaster"]').innerHTML = String(kartuGrafik('Keberhasilan per Klaster', 'Setiap klaster dipisah (Gelandangan, Pengemis, Pemulung, KPO, PMIB, …). Panjang batang = PM yang sudah disalurkan; angka = % berhasil. Klik salah satu klaster untuk melihat rinciannya: jumlah per hasil, nama, dan NIK.', isi));
    segarkanEfek(el.querySelector('[data-g="hasil-klaster"]'));
  }
  async function muatKeberhasilan() {
    const ff = ffAktif();
    try { await swr('smv:keb:' + JSON.stringify(ff), () => api.smvKeberhasilan(ff), (r) => { dataKeb = r; gambarHasilKlaster(); gambarPetaSmv(); }, { ttl: 20_000 }); }
    catch (e) { el.querySelector('[data-g="hasil-klaster"]').innerHTML = String(kartuGrafik('Keberhasilan per Klaster', '', kotakGalat(pesanGalat(e)))); return; }
    if (klasterPilih) bukaRincian(klasterPilih);
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-peta-mode]'); if (!b) return;
    modePeta = b.dataset.petaMode;
    el.querySelectorAll('[data-peta-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    gambarPetaSmv();
  });

  // ---- v2.15.0: "PM jatuh tempo" per klaster (hanya grafik); rincian dibuka dari "Keberhasilan per Klaster" ----
  const ST = [['lanjut', 'Sudah dimonev & berlanjut', '#17824A'], ['berhenti', 'Pernah dimonev, tidak dilanjutkan', '#C99A0E'], ['belum', 'Jatuh tempo, belum pernah dimonev', '#D9644A'], ['tempo', 'Belum jatuh tempo', '#8FA3B5']];
  let klasterPilih = '', dataKlaster = [];
  const ffAktif = () => Object.fromEntries(Object.entries(f).filter(([k, v]) => v && ['pokja', 'provinsi', 'klaster'].includes(k)));
  function gambarKlaster(rows) {
    dataKlaster = rows || [];
    el.querySelector('[data-g="klaster"]').innerHTML = String(kartuGrafik('PM jatuh tempo', 'Jumlah PM per klaster yang jadwal monitoringnya sudah jatuh tempo, beserta status monitoringnya.',
      html`${batang(dataKlaster, { warna: '#3E66B3', tipLabel: 'PM jatuh tempo' })}
        ${tabelGrafik(dataKlaster, [['label', 'Klaster'], ['n', 'PM', angka], ['lanjut', 'Berlanjut', angka], ['berhenti', 'Tidak dilanjutkan', angka], ['belum', 'Belum pernah', angka]])}`));
    segarkanEfek(el.querySelector('[data-g="klaster"]'));
  }
  const barisSt = (rows, { maks = 0, lainnya = false } = {}) => {
    let r = rows || [];
    if (maks && r.length > maks) {
      const sisa = r.slice(maks - 1).reduce((a, x) => ({ label: 'Lainnya', n: a.n + x.n, lanjut: a.lanjut + x.lanjut, berhenti: a.berhenti + x.berhenti, belum: a.belum + x.belum }), { label: 'Lainnya', n: 0, lanjut: 0, berhenti: 0, belum: 0 });
      r = [...r.slice(0, maks - 1), sisa];
    }
    const top = Math.max(...r.map((x) => x.n), 1);
    if (!r.length) return html`<p class="redup">Belum ada data.</p>`;
    return html`<div class="tumpuk rinci-tumpuk">${r.map((x, i) => html`<div class="tumpuk-baris" style="--i:${i}"><span class="tb-nm" title="${x.label}">${x.label}</span>
      <span class="tb-trek">${ST.filter(([k]) => x[k] > 0).map(([k, l, c]) => html`<i style="--w:${(x[k] / top) * 100}%;--c:${c}" data-tip="${l}: ${angka(x[k])} PM" tabindex="0"></i>`)}</span><b>${angka(x.n)}</b></div>`)}</div>`;
  };
  function tutupRincian() { const w = $('[data-rincian]'); w.hidden = true; w.innerHTML = ''; }
  function gambarRincian(r) {
    const w = $('[data-rincian]'), tot = Math.max(r.total, 1);
    w.hidden = false;
    w.innerHTML = String(html`<section class="card rincian-klaster" aria-live="polite">
      <div class="rk-kepala"><div><h3>Rincian klaster: ${r.klaster}</h3><p class="ket">${angka(r.total)} PM yang sudah disalurkan (dasar yang sama dengan kartu Keberhasilan per Klaster)</p></div>
        <button class="btn btn-ghost btn-sm" data-tutup-rincian>${raw(ikon('x', 16))} Tutup</button></div>
      <div class="rk-status">${ST.map(([k, l, c]) => html`<div class="rk-st" style="--c:${c}"><b>${angka(r.status[k])}</b><span>${l}</span><small>${angka(Math.round(r.status[k] / tot * 1000) / 10)}% dari klaster ini</small></div>`)}</div>
      <p class="rk-ket"><b>Berlanjut</b>: sudah pernah dimonev dan jadwal terbarunya masih terisi. <b>Tidak dilanjutkan</b>: sudah pernah dimonev tetapi dua jadwal terakhir yang sudah jatuh tempo tidak terisi. <b>Jatuh tempo, belum pernah dimonev</b>: jadwal sudah tiba tetapi belum ada isian terverifikasi. <b>Belum jatuh tempo</b>: monitoring pertama baru dimulai 3 bulan setelah cair.</p>
      <h4 class="rk-sub">Hasil penilaian <small>(isian terverifikasi terakhir setiap PM) · klik kotak untuk menyaring daftar</small></h4>
      <div class="rk-hasil">${URUT_HASIL5.map((k) => html`<button type="button" class="rk-st rk-h" style="--c:${warnaHasil(k)}" data-saring-hasil="${k}" aria-pressed="false"><b>${angka(r.hasil?.[k] || 0)}</b><span>${labelHasil5(k)}</span><small>${angka(Math.round((r.hasil?.[k] || 0) / tot * 1000) / 10)}%</small></button>`)}</div>
      <div class="legenda-mini">${ST.map(([, l, c]) => html`<span><i style="background:${c}"></i>${l}</span>`)}</div>
      <div class="rk-grid">
        <div><h4>Jenis bantuan</h4>${barisSt(r.jenis_bantuan)}</div>
        <div><h4>Jenis kelamin</h4>${barisSt(r.jenis_kelamin)}</div>
        <div><h4>Kelompok umur</h4>${barisSt(r.kelompok_umur)}</div>
        <div><h4>Asal daerah (provinsi pada KTP)</h4>${barisSt(r.asal_ktp, { maks: 9 })}</div>
      </div>
      <div class="rk-pm"><div class="rk-pm-kepala"><h4>Daftar PM (${angka((r.pm || []).length)})</h4>
        <label class="input-ikon">${raw(ikon('search', 16))}<input class="input" data-rk-cari placeholder="Cari nama atau NIK" aria-label="Cari nama atau NIK PM pada klaster ini"></label></div>
        <div data-rk-daftar></div></div></section>`);
    rincianPm = r.pm || []; saringHasil = ''; cariPm = ''; gambarDaftarPm();
    segarkanEfek(w);
  }
  let rincianPm = [], saringHasil = '', cariPm = '', semuaPm = false;
  const ST_LABEL = Object.fromEntries(ST.map(([k, l]) => [k, l]));
  function gambarDaftarPm() {
    const w = $('[data-rk-daftar]'); if (!w) return;
    const q = cariPm.toLowerCase();
    const rows = rincianPm.filter((x) => (!saringHasil || (x.hasil || 'belum') === saringHasil) && (!q || x.nama.toLowerCase().includes(q) || String(x.nik).startsWith(q)));
    const tampil = semuaPm ? rows : rows.slice(0, 25);
    w.innerHTML = String(rows.length ? html`<div class="table-wrap"><table class="tbl ringkas rk-tabel"><thead><tr><th>Nama &amp; NIK</th><th>Wilayah &amp; SK</th><th>Hasil terakhir</th><th>Monitoring</th><th class="aksi">Profil</th></tr></thead><tbody>
      ${tampil.map((x) => html`<tr><td><a class="tautan" href="#/pm/${x.nik}"><b>${x.nama}</b></a><small class="mono" style="display:block">${x.nik}</small></td>
        <td>${x.kabkota || '—'}<small class="redup" style="display:block">${x.provinsi || ''}${x.pokja ? ' · Pokja ' + x.pokja : ''}</small>${x.no_sk ? html`<small class="redup mono" style="display:block">SK ${x.no_sk}</small>` : ''}</td>
        <td>${x.hasil ? lencanaHasil(x.hasil) : html`<span class="badge b-lock kecil">Belum dinilai</span>`}${x.label_putaran ? html`<small class="redup" style="display:block">${x.label_putaran}</small>` : ''}</td>
        <td><small>${ST_LABEL[x.st] || '—'}</small></td>
        <td class="aksi"><div class="rk-aksi"><a class="btn btn-sm btn-ghost" href="#/pm/${x.nik}">${raw(ikon('eye', 15))} Lihat</a>
          <button type="button" class="btn btn-sm btn-secondary" data-rk-unduh="${x.nik}">${raw(ikon('download', 15))} Unduh</button></div></td></tr>`)}</tbody></table></div>
      ${rows.length > tampil.length ? html`<div style="text-align:center;margin-top:8px"><button type="button" class="btn btn-ghost btn-sm" data-rk-semua>Tampilkan semua ${angka(rows.length)} PM</button></div>` : ''}`
      : html`<p class="redup">Tidak ada PM yang cocok.</p>`);
  }
  el.addEventListener('input', debounce((e) => { if (e.target.matches('[data-rk-cari]')) { cariPm = e.target.value.trim(); semuaPm = false; gambarDaftarPm(); } }, 200));
  el.addEventListener('click', (e) => {
    const h = e.target.closest('[data-saring-hasil]');
    if (h) { saringHasil = saringHasil === h.dataset.saringHasil ? '' : h.dataset.saringHasil; semuaPm = false;
      el.querySelectorAll('[data-saring-hasil]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.saringHasil === saringHasil))); return gambarDaftarPm(); }
    if (e.target.closest('[data-rk-semua]')) { semuaPm = true; return gambarDaftarPm(); }
    const u = e.target.closest('[data-rk-unduh]');
    if (u) { const x = rincianPm.find((y) => y.nik === u.dataset.rkUnduh); return bukaEksporProfil({ nik: u.dataset.rkUnduh, nama: x?.nama || '', cakupan: 'smv' }); }
  });
  async function bukaRincian(klaster) {
    klasterPilih = klaster; gambarHasilKlaster();
    const w = $('[data-rincian]'); w.hidden = false;
    w.innerHTML = String(html`<section class="card rincian-klaster"><div class="skel" style="height:220px;border-radius:16px"></div></section>`);
    w.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
    try { gambarRincian(await api.smvRincianKlaster(klaster, ffAktif())); }
    catch (e) { w.innerHTML = String(kotakGalat(pesanGalat(e))); }
  }
  async function muatKlaster() {
    const ff = ffAktif();
    try { await swr('smv:klaster:' + JSON.stringify(ff), () => api.smvKlasterPm(ff), gambarKlaster, { ttl: 20_000 }); }
    catch (e) { el.querySelector('[data-g="klaster"]').innerHTML = String(kartuGrafik('PM jatuh tempo', '', kotakGalat(pesanGalat(e)))); }
  }
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-tutup-rincian]')) { klasterPilih = ''; tutupRincian(); gambarHasilKlaster(); return; }
    const b = e.target.closest('[data-g="hasil-klaster"] [data-kunci]');
    if (b) { const k = b.dataset.kunci; if (k === klasterPilih) { klasterPilih = ''; tutupRincian(); gambarHasilKlaster(); } else bukaRincian(k); }
  });
  el.addEventListener('keydown', (e) => {
    const b = (e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-g="hasil-klaster"] [data-kunci]');
    if (b) { e.preventDefault(); b.click(); }
  });
  async function muat() {
    const ff = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
    try { await swr('smv:dash:' + JSON.stringify(ff), () => api.smvDashboard(ff), gambar, { ttl: 20_000 }); }
    catch (e) { $('[data-pita]').innerHTML = String(kotakGalat(pesanGalat(e))); }
    muatKlaster(); muatKeberhasilan();
  }
  el.addEventListener('change', (e) => { const x = e.target.closest('[data-f]'); if (x) { f[x.dataset.f] = x.value; muat(); } });
  el.addEventListener('click', (e) => { if (e.target.closest('[data-reset]')) { Object.keys(f).forEach((k) => { f[k] = ''; }); el.querySelectorAll('[data-f]').forEach((x) => { x.value = ''; }); muat(); } });
  const lepas = [];
  const segar = debounce(() => { hapusCache('smv:dash'); hapusCache('smv:klaster'); hapusCache('smv:keb'); muat(); }, 600);
  try { lepas.push(await api.langgananTabel('supermonev', segar)); } catch {}
  lepas.push(bus.on('realtime-pulih', segar));
  await muat();
  return () => lepas.forEach((x) => { try { x?.(); } catch {} });
}
