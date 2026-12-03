// Data Aster (menu bersama, PRD 5.4): data yang diambil Pendamping Lapangan saat menjangkau PM.
// v2.15.0: per klaster (Gelandangan, Pengemis, Pemulung, … terpisah): data baru temuan lapangan, jumlah prelist, dan yang sudah
// dijangkau sesuai prelist. Juga peta sebaran target / pendamping per provinsi, status survei, batch, tabel resmi, dan unduhan.
import { html, raw, angka, debounce } from '../core/util.js';
import { ikon } from '../core/icons.js';
import { api } from '../core/api.js';
import { swr, hapusCache } from '../core/store.js';
import { judulHalaman, kosong, kotakGalat, pager, skelTabel, pesanGalat, toast, tombolMuat } from '../core/ui.js';
import { opsi, namaUnduhan } from '../core/komp.js';
import { batang, donat, kolom3d, tabelGrafik, PALET } from '../core/grafik.js';
import { gambarPeta } from '../core/peta.js';
import { pasangEfek, segarkanEfek } from '../core/efek.js';
import { unduhExcel } from '../core/xlsx.js';
import { PROVINSI, KLASTER, tabel, kepalaPita, kartuGrafik, ambilSemua } from './_t34.js';
import { barisUnduhAster, waktuSurvei, ASAL_ASTER, labelAsal } from './_aster.js';
import * as P from '../core/peran.js';

export async function render(el, { sesi: s }) {
  const f = { q: '', batch: '', provinsi: '', klaster: '', asal_data: '', status_survei: '', jenis_ppks: '', dari: '', sampai: '' };
  let hal = 1, modePeta = 'target', ringkas = null;
  const penuh = P.isSuperAdmin(s) || P.diPokja(s, 'DATA');
  el.innerHTML = String(html`
    <div class="latar-hidup">
    ${judulHalaman({ pill: 'Asesmen Lapangan Terintegrasi', sorot: 'Data Aster', sisa: 'TSKPO',
      sub: 'Berapa banyak data yang sudah diambil Pendamping Lapangan saat menjangkau PM: data baru yang ditemukan di lapangan (belum ada di daftar kita) dan target dari prelist yang sudah dijangkau, untuk setiap klaster. Hanya data yang sudah diverifikasi Kapokja Data.',
      aksi: String(html`<button class="btn btn-secondary" data-unduh>${raw(ikon('sheet', 18))} Unduh Excel (26 kolom)</button>
        ${penuh ? html`<a class="btn btn-primary" href="#/input-aster">${raw(ikon('plus', 18))} Input Aster</a>` : ''}`) })}
    ${penuh ? '' : html`<div class="info-card rv" style="margin-bottom:16px">${raw(ikon('shield', 20, 'ik'))}<span>No. KK target, NIK pensurvei, dan alamat rumah ditampilkan tersamar.
      Data lengkap hanya untuk Pokja Data dan Super Admin.</span></div>`}
    <section class="card filter-card rv" style="margin-bottom:24px">
      <div class="filter-head">${raw(ikon('sliders', 20))}<b>Saring data Aster</b></div>
      <div class="dash-filter">
        <label class="input-ikon lebar">${raw(ikon("search", 18))}<input class="input" data-q placeholder="NIK target (awalan), nama target, atau pensurvei" aria-label="Cari"></label>
        <select class="select" data-f="batch" aria-label="Batch"><option value="">Semua batch</option></select>
        <select class="select" data-f="provinsi" aria-label="Provinsi">${opsi(PROVINSI, '', 'Semua provinsi')}</select>
        <select class="select" data-f="klaster" aria-label="Klaster">${opsi(KLASTER, '', 'Semua klaster')}</select>
        <select class="select" data-f="asal_data" aria-label="Asal data">${opsi(ASAL_ASTER, '', 'Semua asal data')}</select>
        <input class="input" data-f="status_survei" placeholder="Status survei (ketik)" aria-label="Status survei">
        <input class="input" type="date" data-f="dari" aria-label="Disurvei dari tanggal" title="Disurvei dari">
        <input class="input" type="date" data-f="sampai" aria-label="Disurvei sampai tanggal" title="Disurvei sampai">
        <button class="btn btn-ghost" data-reset>${raw(ikon('refresh', 16))} Reset</button>
      </div></section>
    <div data-kpi><div class="kpi-row">${[1, 2, 3, 4].map(() => html`<div class="skel" style="height:148px;border-radius:20px"></div>`)}</div></div>
    </div>
    <section class="card rv" data-capaian style="margin-bottom:24px"><div class="skel" style="height:260px;border-radius:16px"></div></section>
    <section class="card rv" data-pendamping style="margin-bottom:24px"><div class="skel" style="height:200px;border-radius:16px"></div></section>
    <section class="band berkisi rv angkat3d" style="margin-bottom:24px">
      <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
      ${kepalaPita({ pill: 'Peta Sebaran Aster', sorot: 'Sebaran per Provinsi', sub: 'Pilih tampilan: jumlah target survei atau jumlah Pendamping Lapangan (pensurvei unik) per provinsi.',
        aksi: String(html`<div class="peta-alih" role="group" aria-label="Tampilan peta"><button type="button" data-peta-mode="target" aria-pressed="true">Target survei</button>
          <button type="button" data-peta-mode="pendamping" aria-pressed="false">Pendamping lapangan</button></div>`) })}
      <div class="dash-sorotan"><div class="peta-wadah" data-peta><div class="skel" style="height:320px;opacity:.2;border-radius:20px"></div></div>
        <div style="display:grid;gap:16px;align-content:start"><div class="kaca-gelap"><h3 style="font-size:1rem;margin-bottom:12px" data-judul-top>Provinsi teratas</h3><div data-top></div></div>
          <div class="kaca-gelap"><h3 style="font-size:1rem;margin-bottom:12px">Kab/Kota teratas (target)</h3><div data-kab></div></div></div></div>
      <div data-tbl-prov style="position:relative;z-index:1"></div>
    </section>
    <div class="grid grid-3" style="margin-bottom:24px"><div data-g="jenis"></div><div data-g="status"></div><div data-g="batch"></div></div>
    <section class="card table-card rv" data-tabel>${skelTabel(8, 7)}</section>`);
  pasangEfek(el);
  const $ = (q) => el.querySelector(q);
  const fr = () => ({ batch: f.batch || undefined, status_survei: f.status_survei || undefined, dari: f.dari || undefined, sampai: f.sampai || undefined });

  const gPeta = () => {
    if (!ringkas) return;
    const data = ringkas.per_provinsi.map((x) => ({ ...x, n: modePeta === 'target' ? x.n : x.pendamping }));
    gambarPeta($('[data-peta]'), { data, label: modePeta === 'target' ? 'Target survei' : 'Pendamping', gelap: true }).then(() => segarkanEfek($('[data-peta]')));
    $('[data-judul-top]').textContent = modePeta === 'target' ? 'Provinsi dengan target terbanyak' : 'Provinsi dengan pendamping terbanyak';
    $('[data-top]').innerHTML = String(batang([...data].sort((a, b) => b.n - a.n).map((x) => ({ label: x.provinsi, n: x.n })), { maks: 6, warna: modePeta === 'target' ? '#5FD39B' : '#F2C94C' }));
    el.querySelectorAll('[data-peta-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.petaMode === modePeta)));
  };
  const gRingkas = (r) => {
    ringkas = r;
    const pctPl = r.prelist ? Math.round((r.dijangkau_prelist / r.prelist) * 1000) / 10 : null;
    $('[data-kpi]').innerHTML = String(html`<div class="kpi-row kpi-5">
      <div class="kpi" data-tilt><span class="kpi-badge">${raw(ikon('aster', 22))}</span><span class="kpi-label">Total Data Dijangkau</span><span class="kpi-num"><span data-hitung="${r.total}">0</span><small>orang</small></span>
        <span class="kpi-note">${r.menunggu ? `terverifikasi · ${angka(r.menunggu)} menunggu verifikasi` : 'sudah diverifikasi Kapokja Data'}</span></div>
      <div class="kpi sky" data-tilt><span class="kpi-badge">${raw(ikon('map-pin', 22))}</span><span class="kpi-label">Data Baru Temuan Lapangan</span><span class="kpi-num"><span data-hitung="${r.temuan || 0}">0</span><small>orang</small></span>
        <span class="kpi-note">ditemui pendamping, belum ada di daftar</span></div>
      <div class="kpi teal" data-tilt><span class="kpi-badge">${raw(ikon('check-circle', 22))}</span><span class="kpi-label">Dijangkau Sesuai Prelist</span><span class="kpi-num"><span data-hitung="${r.dijangkau_prelist || 0}">0</span><small>dari ${angka(r.prelist || 0)}</small></span>
        <span class="kpi-note">${pctPl == null ? 'jumlah prelist belum diisi' : angka(pctPl) + '% dari prelist'}</span></div>
      <div class="kpi gold" data-tilt><span class="kpi-badge">${raw(ikon('user-check', 22))}</span><span class="kpi-label">Pendamping Lapangan</span><span class="kpi-num"><span data-hitung="${r.pendamping}">0</span><small>orang</small></span><span class="kpi-note">pensurvei unik</span></div>
      <div class="kpi violet" data-tilt><span class="kpi-badge">${raw(ikon('map', 22))}</span><span class="kpi-label">Provinsi Terjangkau</span><span class="kpi-num"><span data-hitung="${r.provinsi_terjangkau}">0</span><small>/ 38</small></span><span class="kpi-note">${angka(r.per_batch.length)} batch · ${angka(r.per_kabkota.length)}+ kab/kota</span></div></div>`);
    gCapaian(r);
    gPendamping();
    gPeta();
    $('[data-kab]').innerHTML = String(batang(r.per_kabkota.map((x) => ({ label: x.kabkota, n: x.n })), { maks: 6, warna: '#7CC4F0' }));
    $('[data-tbl-prov]').innerHTML = String(tabelGrafik(r.per_provinsi, [['provinsi', 'Provinsi'], ['n', 'Target survei', angka], ['pendamping', 'Pendamping', angka]], { ringkas: 'Lihat sebaran sebagai tabel' }));
    const asal = [{ label: 'Temuan baru di lapangan', n: r.temuan || 0 }, { label: 'Dari prelist', n: r.dijangkau_prelist || 0 }];
    el.querySelector('[data-g="jenis"]').innerHTML = String(kartuGrafik('Asal Data', 'Data baru temuan lapangan dibanding target dari prelist', donat(asal, { tengah: 'orang', ukuran: 150, warna: ['#3E66B3', '#17824A'] })));
    el.querySelector('[data-g="status"]').innerHTML = String(kartuGrafik('Status Survei', 'Hasil kunjungan pensurvei', donat(r.per_status, { tengah: 'target', ukuran: 150 }), { tunda: 60 }));
    el.querySelector('[data-g="batch"]').innerHTML = String(kartuGrafik('Per Batch', 'Jumlah target per batch', kolom3d(r.per_batch, { warna: PALET[1], tinggi: 170, putarLabel: r.per_batch.length > 4 }), { tunda: 120 }));
    segarkanEfek(el);
  };
  // v2.15.0: capaian per klaster — setiap klaster terpisah (Gelandangan, Pengemis, Pemulung, KPO, PMIB, …)
  function gCapaian(r) {
    const rows = r.per_klaster || [], top = Math.max(1, ...rows.map((x) => Math.max(x.prelist, x.dijangkau_prelist) + x.temuan));
    const w = (n) => Math.max(n > 0 ? 1.5 : 0, (n / top) * 100) + '%';
    $('[data-capaian]').innerHTML = String(html`<div class="card-head"><span class="ubin">${raw(ikon('aster', 22))}</span><div><h2 class="card-title">Capaian per Klaster</h2>
      <p class="card-sub">Hijau = dijangkau sesuai prelist · biru = data baru temuan lapangan · abu = sisa prelist yang belum dijangkau. Jumlah prelist diisi Pokja Data di Input Aster → tab Prelist.</p></div></div>
      ${rows.length ? html`<div class="capaian-kl">${rows.map((x) => html`<div class="ck-baris"><span class="ck-nm">${x.label}</span>
        <span class="ck-trek" role="img" aria-label="${x.label}: ${x.dijangkau_prelist} dari ${x.prelist} prelist dijangkau, ${x.temuan} temuan baru">
          ${x.dijangkau_prelist ? html`<i style="--w:${w(x.dijangkau_prelist)};--c:#17824A" data-tip="Dijangkau sesuai prelist: ${angka(x.dijangkau_prelist)}"></i>` : ''}
          ${x.prelist > x.dijangkau_prelist ? html`<i style="--w:${w(x.prelist - x.dijangkau_prelist)};--c:#C9D2DC" data-tip="Prelist belum dijangkau: ${angka(x.prelist - x.dijangkau_prelist)}"></i>` : ''}
          ${x.temuan ? html`<i style="--w:${w(x.temuan)};--c:#3E66B3" data-tip="Data baru temuan lapangan: ${angka(x.temuan)}"></i>` : ''}</span>
        <span class="ck-angka"><b>${angka(x.total)}</b> dijangkau · prelist ${angka(x.dijangkau_prelist)}/${angka(x.prelist)}${x.persen_prelist != null ? ` (${angka(x.persen_prelist)}%)` : ''} · baru ${angka(x.temuan)}</span></div>`)}</div>
      <div class="table-wrap" style="margin-top:18px"><table class="tbl ringkas tbl-capaian"><thead><tr><th>Klaster</th><th class="kanan">Jumlah prelist</th><th class="kanan">Dijangkau sesuai prelist</th><th class="kanan">% capaian prelist</th>
        <th class="kanan">Data baru temuan lapangan</th><th class="kanan">Total dijangkau</th><th class="kanan">Pendamping</th></tr></thead><tbody>
        ${rows.map((x) => html`<tr><td><b>${x.label}</b></td><td class="kanan">${angka(x.prelist)}</td><td class="kanan">${angka(x.dijangkau_prelist)}</td>
          <td class="kanan">${x.persen_prelist == null ? '—' : angka(x.persen_prelist) + '%'}</td><td class="kanan">${angka(x.temuan)}</td><td class="kanan"><b>${angka(x.total)}</b></td><td class="kanan">${angka(x.pendamping || 0)}</td></tr>`)}
        <tr class="baris-total"><td><b>Jumlah</b></td><td class="kanan"><b>${angka(r.prelist || 0)}</b></td><td class="kanan"><b>${angka(r.dijangkau_prelist || 0)}</b></td>
          <td class="kanan"><b>${r.prelist ? angka(Math.round((r.dijangkau_prelist / r.prelist) * 1000) / 10) + '%' : '—'}</b></td><td class="kanan"><b>${angka(r.temuan || 0)}</b></td><td class="kanan"><b>${angka(r.total)}</b></td><td class="kanan"><b>${angka(r.pendamping)}</b></td></tr>
      </tbody></table></div>` : kosong({ ikonNama: 'aster', judul: 'Belum ada data' })}`);
  }
  // v2.18.0: rekap per Pendamping Lapangan — total data baru (temuan) & dijangkau sesuai prelist, data baru dirinci per klaster
  let cariPdm = '', semuaPdm = false;
  const chipKl = (arr, kunci) => arr.filter((k) => k[kunci] > 0).map((k) => html`<span class="pd-chip ${kunci}" title="${k.label}: ${angka(k[kunci])}">${k.label} <b>${angka(k[kunci])}</b></span>`);
  function gPendamping() {
    const w = $('[data-pendamping]'); if (!w || !ringkas) return;
    const semua = ringkas.per_pendamping || [], q = cariPdm.toLowerCase();
    const rows = semua.filter((x) => !q || x.nama.toLowerCase().includes(q)), tampil = semuaPdm ? rows : rows.slice(0, 15);
    const tot = (k) => semua.reduce((a, x) => a + (x[k] || 0), 0);
    w.innerHTML = String(html`<div class="card-head"><span class="ubin">${raw(ikon('user-check', 22))}</span><div><h2 class="card-title">Rekap per Pendamping Lapangan</h2>
      <p class="card-sub">Jumlah data baru temuan lapangan dan yang dijangkau sesuai prelist untuk setiap pendamping. Data baru dirinci per klaster PM.</p></div>
      <div class="aksi-kepala"><label class="input-ikon">${raw(ikon('search', 16))}<input class="input" data-cari-pdm placeholder="Cari nama pendamping" value="${cariPdm}" aria-label="Cari pendamping"></label>
        <button class="btn btn-secondary btn-sm" data-unduh-pdm>${raw(ikon('sheet', 16))} Unduh rekap</button></div></div>
      ${semua.length ? html`<div class="table-wrap"><table class="tbl ringkas tbl-pendamping"><thead><tr><th>No</th><th>Pendamping</th><th class="kanan">Dijangkau sesuai prelist</th><th class="kanan">Data baru temuan</th><th class="kanan">Total</th><th>Rincian data baru per klaster</th></tr></thead><tbody>
        ${tampil.map((x, n) => html`<tr><td>${n + 1}</td><td><b>${x.nama}</b></td><td class="kanan">${angka(x.prelist)}</td><td class="kanan">${angka(x.temuan)}</td><td class="kanan"><b>${angka(x.total)}</b></td>
          <td><div class="pd-chips">${x.temuan ? chipKl(x.klaster, 'temuan') : html`<span class="redup">—</span>`}</div>${x.prelist ? html`<div class="pd-chips pd-sub"><small>Prelist:</small>${chipKl(x.klaster, 'prelist')}</div>` : ''}</td></tr>`)}
        ${rows.length ? '' : html`<tr><td colspan="6" class="redup" style="text-align:center">Tidak ada pendamping yang cocok.</td></tr>`}
        <tr class="baris-total"><td></td><td><b>Jumlah ${angka(semua.length)} pendamping</b></td><td class="kanan"><b>${angka(tot('prelist'))}</b></td><td class="kanan"><b>${angka(tot('temuan'))}</b></td><td class="kanan"><b>${angka(tot('total'))}</b></td><td></td></tr>
      </tbody></table></div>${rows.length > 15 ? html`<div style="text-align:center;margin-top:12px"><button class="btn btn-ghost btn-sm" data-semua-pdm>${semuaPdm ? 'Tampilkan 15 teratas' : `Tampilkan semua (${angka(rows.length)})`}</button></div>` : ''}`
        : kosong({ ikonNama: 'aster', judul: 'Belum ada data pendamping', teks: 'Rekap muncul setelah ada data Aster terverifikasi yang memuat nama atau NIK pensurvei.' })}`);
    segarkanEfek(w);
  }
  const unduhRekapPdm = async (tombol) => {
    const pulih = tombolMuat(tombol, 'Menyiapkan…');
    try {
      const semua = ringkas?.per_pendamping || [];
      if (!semua.length) { toast('Belum ada data pendamping.', 'info'); return pulih(); }
      const kl = [...KLASTER, 'Belum diisi'], ambilKl = (x, k, j) => x.klaster.find((c) => c.label === k)?.[j] || 0;
      await unduhExcel(namaUnduhan('Rekap-Pendamping-Aster'), [{ nama: 'Rekap Pendamping',
        kolom: ['NO', 'PENDAMPING', 'DIJANGKAU SESUAI PRELIST', 'DATA BARU TEMUAN', 'TOTAL', ...kl.map((k) => 'BARU · ' + k.toUpperCase()), ...kl.map((k) => 'PRELIST · ' + k.toUpperCase())],
        data: semua.map((x, n) => [n + 1, x.nama, x.prelist, x.temuan, x.total, ...kl.map((k) => ambilKl(x, k, 'temuan')), ...kl.map((k) => ambilKl(x, k, 'prelist'))]) }]);
      toast('Rekap pendamping terunduh.');
    } catch (err) { toast(pesanGalat(err), 'galat'); }
    pulih();
  };
  const gTabel = (d) => {
    const sb = $('[data-f="batch"]');
    if (sb.options.length <= 1 && d.batch?.length) sb.innerHTML = String(opsi(d.batch, f.batch, 'Semua batch'));
    if (!d.baris.length) { $('[data-tabel]').innerHTML = String(kosong({ ikonNama: 'aster', judul: 'Belum ada data Aster terverifikasi', teks: 'Ubah saringan, atau tunggu Pokja Data memverifikasi data.' })); return; }
    $('[data-tabel]').innerHTML = String(html`<div class="card-head" style="padding:20px 20px 8px"><h2 class="card-title">Data Aster Terverifikasi</h2><span class="badge b-proc">${angka(d.total)} target</span></div>
      ${tabel(d.baris, [
        ['Batch', (a) => html`<div class="sel-utama"><b>${a.batch}</b><small>${a.jenis_batch || ''}</small></div>`],
        ['NIK target', (a) => html`<span class="mono">${a.nik_target}</span>`],
        ['Nama target', (a) => html`<div class="sel-utama"><b>${a.nama_target}</b><small>KK: ${a.no_kk_target || a.no_kk_samar || '—'}</small></div>`],
        ['Wilayah', (a) => html`<div class="sel-utama">${a.kabkota || '—'}<small>${a.provinsi || ''}</small></div>`],
        ['Klaster & asal', (a) => html`<div class="sel-utama">${a.klaster || a.jenis_ppks || '—'}<small>${labelAsal(a.asal_data)}</small></div>`],
        ['Pensurvei', (a) => html`<div class="sel-utama">${a.nama_pensurvei || '—'}<small>${a.satker_pensurvei || a.instansi_pensurvei || ''}</small></div>`],
        ['Disurvei', (a) => html`<div class="sel-utama">${waktuSurvei(a.tgl_survei)}<small>${a.status_survei || ''}</small></div>`],
      ])}${pager({ hal, total: d.total, per: 25 })}`);
  };
  async function muat() {
    swr('aster:ringkas:' + JSON.stringify(fr()), () => api.ringkasanAster(fr()), gRingkas, { ttl: 30_000 }).catch(() => {});
    try { await swr('aster:resmi:' + JSON.stringify({ f, hal }), () => api.daftarAster({ ...f, mode: 'resmi', hal, per: 25 }), gTabel, { ttl: 30_000 }); }
    catch (e) { $('[data-tabel]').innerHTML = String(kotakGalat(pesanGalat(e))); }
  }
  const ubahF = () => { hal = 1; muat(); };
  el.querySelectorAll('[data-f]').forEach((x) => x.addEventListener(x.tagName === 'INPUT' && x.type !== 'date' ? 'input' : 'change', debounce(() => { f[x.dataset.f] = x.value.trim(); ubahF(); }, x.type === 'date' || x.tagName === 'SELECT' ? 0 : 400)));
  $('[data-q]').addEventListener('input', debounce((e) => { f.q = e.target.value.trim(); ubahF(); }, 300));
  el.addEventListener('input', debounce((e) => { if (e.target.matches('[data-cari-pdm]')) { cariPdm = e.target.value.trim(); gPendamping(); const i = $('[data-cari-pdm]'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); } }, 200));
  el.addEventListener('click', async (e) => {
    const pm = e.target.closest('[data-peta-mode]'); if (pm) { modePeta = pm.dataset.petaMode; return gPeta(); }
    const pg = e.target.closest('[data-hal]'); if (pg && !pg.disabled) { hal = Number(pg.dataset.hal); return muat(); }
    if (e.target.closest('[data-reset]')) { Object.keys(f).forEach((k) => { f[k] = ''; }); el.querySelectorAll('[data-f]').forEach((x) => { x.value = ''; }); $('[data-q]').value = ''; return ubahF(); }
    if (e.target.closest('[data-ulang]')) { hapusCache('aster:'); return muat(); }
    const sp = e.target.closest('[data-semua-pdm]'); if (sp) { semuaPdm = !semuaPdm; return gPendamping(); }
    const up = e.target.closest('[data-unduh-pdm]'); if (up) return unduhRekapPdm(up);
    const u = e.target.closest('[data-unduh]');
    if (u) {
      const pulih = tombolMuat(u, 'Menyiapkan…');
      try {
        const rows = await ambilSemua(api.daftarAster, { ...f, mode: 'resmi' });
        if (!rows.length) toast('Tidak ada data yang cocok dengan saringan.', 'info');
        else { await unduhExcel(namaUnduhan('Data-Aster'), [{ nama: 'Data Aster', baris: rows.map(barisUnduhAster) }]); toast(`${angka(rows.length)} baris diunduh${penuh ? '' : ' (kolom sensitif tersamar)'}.`); }
      } catch (err) { toast(pesanGalat(err), 'galat'); }
      pulih();
    }
  });
  muat();
}
