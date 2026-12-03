// Daftar akun (publik, v2.17.0): permintaan akses SITASI TSKPO. Hanya mencatat permintaan — akun baru aktif
// setelah Super Admin Direktorat RSTSKPO menyetujui. Tidak ada data yang terbuka sebelum itu.
import { html, raw } from '../core/util.js';
import { ikon } from '../core/icons.js';
import { api } from '../core/api.js';
import { logo, pasangReveal, toast, pesanGalat, tombolMuat } from '../core/ui.js';

const UNIT = ['KPO dan PMBS', 'Gepenglung', 'BWBP dan Eks Napiter', 'KTK dan WTS', 'Hukum', 'Tata Usaha (TU)', 'Keuangan', 'Perencanaan', 'Kepegawaian', 'Supermonev', 'Data', 'PPPK Pendamping di Sentra', 'PPPK Pendamping di Dinas Sosial', 'Pimpinan Direktorat', 'Lainnya'];

export async function render(el, { query } = {}) {
  const emailAwal = (query?.get('email') || '').slice(0, 160);
  el.innerHTML = String(html`<div class="pub">
    <div class="aurora terang" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="pub-top">
      ${logo(44)}<span class="merek"><b>SITASI TSKPO</b><span>Kementerian Sosial Republik Indonesia</span></span>
      <span class="spacer"></span>
      <a class="btn btn-ghost btn-sm" href="#/masuk">Sudah punya akun? Masuk</a>
    </div>
    <div class="pub-kartu garis-atas rv" style="margin:auto 0;width:min(680px,100%)">
      <div class="pub-tengah" data-isi>
        <span class="pill">Pendaftaran Akun</span>
        <h1><span class="hl hl-sapu">Daftar</span> ke SITASI TSKPO</h1>
        <p>Isi data di bawah. Permintaan Anda akan diperiksa <b>Super Admin Direktorat RSTSKPO</b>. Akun baru aktif <b>setelah disetujui</b>; sebelum itu belum ada data yang dapat dibuka.</p>
        <form data-form novalidate style="width:100%;text-align:left;display:grid;gap:14px;margin-top:8px">
          <div style="position:absolute;left:-9999px" aria-hidden="true"><label>Situs <input name="situs" tabindex="-1" autocomplete="off"></label></div>
          <label class="label">Nama lengkap <span class="wajib">*</span><input class="input" name="nama" maxlength="120" autocomplete="name" placeholder="Sesuai identitas kepegawaian" required></label>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px">
            <label class="label">Email <span class="wajib">*</span><input class="input" name="email" type="email" inputmode="email" autocomplete="email" maxlength="160" placeholder="Email Google atau @kemensos.go.id" value="${emailAwal}" required></label>
            <label class="label">No. HP / WhatsApp <span class="wajib">*</span><input class="input" name="no_hp" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="0812xxxxxxxx" required></label>
            <label class="label">NIP <small class="redup">(18 angka, bila ada)</small><input class="input" name="nip" inputmode="numeric" maxlength="18" placeholder="Kosongkan bila bukan PNS/PPPK"></label>
            <label class="label">Pokja / unit kerja<select class="input" name="unit_kerja"><option value="">Pilih…</option>${UNIT.map((u) => html`<option>${u}</option>`)}</select></label>
          </div>
          <fieldset style="border:0;padding:0;margin:0;display:grid;gap:8px"><legend class="label" style="padding:0">Jenis akses yang diminta</legend>
            <label style="display:flex;gap:10px;align-items:flex-start"><input type="radio" name="jenis_diminta" value="pegawai" checked style="margin-top:4px"><span><b>Pegawai Direktorat</b><br><small class="redup">Anggota atau Kapokja yang bekerja di kantor pusat.</small></span></label>
            <label style="display:flex;gap:10px;align-items:flex-start"><input type="radio" name="jenis_diminta" value="petugas_supermonev" style="margin-top:4px"><span><b>Petugas Supermonev lapangan</b><br><small class="redup">Hanya melihat PM yang ditugaskan kepadanya.</small></span></label>
          </fieldset>
          <label class="label">Keterangan tambahan <small class="redup">(opsional)</small><textarea class="input" name="alasan" rows="3" maxlength="600" placeholder="mis. Anggota Pokja Data sesuai SK nomor …"></textarea></label>
          <div class="galat" data-galat hidden></div>
          <button type="submit" class="btn btn-primary btn-lg btn-block" data-kirim>${raw(ikon('user-plus', 20))} Kirim permintaan pendaftaran</button>
        </form>
        <div class="info-card biru" style="text-align:left;margin-top:8px;width:100%">${raw(ikon('shield', 20))}
          <span>Mengisi formulir ini <b>tidak</b> membuat akun otomatis. Anda akan dapat masuk dengan Google atau Akun Kemensos setelah Super Admin menyetujui.</span></div>
      </div>
    </div>
    <p class="pub-kaki">© ${new Date().getFullYear()} Direktorat Rehabilitasi Sosial Tuna Sosial dan Korban Perdagangan Orang, Kementerian Sosial RI</p>
  </div>`);

  const f = el.querySelector('[data-form]'), galat = el.querySelector('[data-galat]');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); galat.hidden = true;
    const d = Object.fromEntries(new FormData(f).entries());
    const pulih = tombolMuat(el.querySelector('[data-kirim]'), 'Mengirim…');
    try {
      await api.ajukanPendaftaran(d);
      el.querySelector('[data-isi]').innerHTML = String(html`<div class="kunci-lingkar" style="background:var(--hijau-latar,#E8F5EE);color:var(--hijau,#17824A)">${raw(ikon('check-circle', 44))}</div>
        <span class="pill tanpa-titik">Permintaan terkirim</span>
        <h1><span class="hl hl-sapu">Terima kasih</span></h1>
        <p>Permintaan pendaftaran <b>${d.nama}</b> sudah diterima dan menunggu persetujuan Super Admin Direktorat RSTSKPO.</p>
        <p class="redup">Setelah disetujui, masuklah dengan email <b>${String(d.email).toLowerCase()}</b> (tombol Google atau Akun Kemensos). Bila beberapa hari belum ada kabar, hubungi Helpdesk TU RSTSKPO.</p>
        <a class="btn btn-primary btn-lg btn-block" href="#/">${raw(ikon('arrow-left', 20))} Kembali ke Halaman Depan</a>`);
    } catch (err) {
      pulih(); galat.hidden = false; galat.innerHTML = String(html`${raw(ikon('alert', 20))}<span>${pesanGalat(err)}</span>`);
      toast(pesanGalat(err), 'galat', 'Permintaan belum terkirim');
    }
  });
  pasangReveal(el);
}
