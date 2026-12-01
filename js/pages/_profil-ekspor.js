// v2.14.0 — Jendela "Unduh Profil PM": pilih isi (lengkap / Supermonev saja), format (PDF / PowerPoint),
// dan penerima (internal: NIK & No. KK lengkap · instansi luar: NIK, No. KK, alamat & rekening disamarkan).
// Dipakai di Detail PM, menu Profil PM, dan rincian klaster Dashboard Supermonev.
import { html, raw } from '../core/util.js';
import { ikon } from '../core/icons.js';
import { api, modePratinjau } from '../core/api.js';
import { bukaModal, toast, tombolMuat, pesanGalat } from '../core/ui.js';

const pilihan = (nama, opsi, nilai) => html`<div class="pilihan ek-pilihan" style="--kol:${opsi.length}">${opsi.map(([v, j, k, ik]) => html`<label>
  <input type="radio" name="${nama}" value="${v}" ${v === nilai ? raw('checked') : ''}><span>${ik ? raw(ikon(ik, 18)) : ''}<b>${j}</b><small>${k}</small></span></label>`)}</div>`;

/** nik wajib; d (hasil api.bnbaPerNik) boleh diberikan agar tidak dimuat ulang. */
export function bukaEksporProfil({ nik, nama = '', d = null, format = 'pdf', cakupan = 'lengkap' }) {
  const m = bukaModal({ judul: 'Unduh Profil PM' + (nama ? ' — ' + nama : ''), ukuran: 'besar',
    isi: String(html`<div class="ek-profil">
      <h4>1. Isi berkas</h4>
      ${pilihan('cakupan', [['lengkap', 'Lengkap (awal sampai akhir)', 'BNBA, 11 tahap SK, pencairan, dokumentasi, dan Supermonev', 'layers'],
        ['smv', 'Supermonev saja', 'Identitas, bantuan, hasil monitoring mingguan, grafik, dan isian terakhir', 'clipboard-list']], cakupan)}
      <h4>2. Format</h4>
      ${pilihan('format', [['pdf', 'PDF', 'Langsung terunduh, siap dibagikan atau dicetak', 'file-text'], ['pptx', 'PowerPoint (PPTX)', 'Bahan paparan yang bisa diubah', 'presentation']], format)}
      <h4>3. Untuk siapa</h4>
      ${pilihan('mode', [['internal', 'Internal Direktorat', 'NIK dan No. KK tampil lengkap (tanpa samaran). Pembukaan data tercatat.', 'shield'],
        ['luar', 'Instansi luar', 'NIK, No. KK, nama ibu, alamat jalan, dan rekening disamarkan', 'eye-off']], 'internal')}
      <label class="cek-pil" style="margin:12px 0 0"><input type="checkbox" data-ek-foto checked><span>Sertakan foto dokumentasi (foto profil PM pada sampul selalu ikut bila ada)</span></label>
      <div class="info-card biru" data-ek-progres hidden style="margin-top:12px"></div>
    </div>`),
    kaki: String(html`<button type="button" class="btn btn-ghost" data-batal>Batal</button><button type="button" class="btn btn-primary" data-ek-ok>${raw(ikon('download', 18))} Unduh</button>`) });
  const nilaiDari = (n) => m.el.querySelector(`input[name="${n}"]:checked`)?.value;
  m.el.querySelector('[data-ek-ok]').onclick = async (ev) => {
    const pulih = tombolMuat(ev.currentTarget, 'Menyiapkan…');
    const opsi = { cakupan: nilaiDari('cakupan'), format: nilaiDari('format'), mode: nilaiDari('mode'), foto: !!m.el.querySelector('[data-ek-foto]')?.checked };
    const pg = m.el.querySelector('[data-ek-progres]');
    const progres = (n, t, ket) => { pg.hidden = false; pg.textContent = `${ket || 'Menyusun'} (${n}/${t})`; };
    try {
      progres(0, 1, 'Mengambil data PM…');
      const data = d || await api.bnbaPerNik(nik);
      const [smv, dok, penuh] = await Promise.all([
        api.smvRiwayatPm(data.bnba.id).catch(() => null),
        // foto profil untuk sampul selalu dicari; foto dokumentasi lain hanya bila dicentang
        api.statusDokPm(data.bnba.id).catch(() => null),
        // internal: buka data sensitif lengkap (tercatat di Log Aktivitas). Instansi luar: tidak perlu dibuka.
        opsi.mode === 'internal' ? api.bnbaLengkap(nik).catch(() => null) : Promise.resolve(null),
      ]);
      if (opsi.mode === 'internal' && !penuh) toast('Data sensitif tidak dapat dibuka untuk peran Anda; No. KK dan rekening tetap disamarkan.', 'peringatan');
      const arg = { d: data, smv, dok, penuh, mode: opsi.mode, cakupan: opsi.cakupan, foto: opsi.foto, progres };
      if (opsi.format === 'pptx') { const { unduhProfilPptx } = await import('./profil-pm-pptx.js'); await unduhProfilPptx(arg); }
      else { const { unduhProfilPdf } = await import('./profil-pm-pdf.js'); await unduhProfilPdf(arg); }
      api.catat('EKSPOR', `Unduh profil PM ${nik} ${opsi.cakupan === 'smv' ? '(Supermonev saja)' : '(lengkap)'} ${opsi.format.toUpperCase()} · ${opsi.mode === 'luar' ? 'untuk instansi luar' : 'internal'}`).catch(() => {});
      toast(`Profil PM (${opsi.format.toUpperCase()}) terunduh.${modePratinjau ? ' (data contoh)' : ''}`, 'sukses', 'Unduhan selesai');
      m.tutup();
    } catch (err) { pulih(); pg.hidden = true; toast(pesanGalat(err), 'galat', 'Unduhan gagal'); }
  };
  return m;
}
