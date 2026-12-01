// v2.14.0 — Susunan isi berkas Profil PM (dipakai bersama oleh ekspor PDF dan PPTX).
// mode 'internal' : NIK, No. KK, nama ibu, alamat jalan, dan rekening tampil lengkap (khusus pegawai Direktorat; pembukaan tercatat).
// mode 'luar'     : untuk instansi luar — NIK, No. KK, nama ibu, alamat jalan, dan rekening disamarkan.
// cakupan 'lengkap': dari BNBA, 11 tahap SK, pencairan, dokumentasi, sampai Supermonev · 'smv': identitas + Supermonev saja.
import { angka, tanggal } from '../core/util.js';
import { KOLOM, KOLOM_EKONOMI, GRUP, JENIS_BANTUAN, STATUS_BNBA, STATUS_USULAN, infoTahap, URUT_TAHAP, rupiah, usia } from '../core/bnba.js';

export const samarAngka = (n) => { n = String(n || ''); return n.length >= 8 ? n.slice(0, 4) + '••••••••' + n.slice(-4) : n ? n.slice(0, 2) + '•••' : '—'; };
const samarNama = (t) => String(t || '').split(/\s+/).filter(Boolean).map((w) => w[0] + '•'.repeat(Math.max(2, w.length - 1))).join(' ') || '—';
const samarJalan = (t) => (t ? String(t).split(/\s+/).slice(0, 1).join(' ') + ' ••••••' : '—');
export const HASIL_LABEL = { berhasil: 'Berhasil', berhasil_catatan: 'Berhasil dengan Catatan', perlu_pendampingan: 'Perlu Pendampingan', tidak_berhasil: 'Tidak Berhasil' };
export const HASIL_WARNA = { berhasil: '17824A', berhasil_catatan: '3E66B3', perlu_pendampingan: 'C99A06', tidak_berhasil: 'D9644A' };   // sama dengan warna hasil di aplikasi

/** d = api.bnbaPerNik · smv = api.smvRiwayatPm · penuh = api.bnbaLengkap (boleh null) */
export function susunProfil({ d, smv, penuh = null, mode = 'internal', cakupan = 'lengkap' }) {
  const b = d.bnba, u = d.usulan || {}, luar = mode === 'luar';
  const sensitif = (k) => {
    const asli = penuh?.[k];
    if (!luar) return asli || b[k + '_samar'] || '—';
    if (k === 'no_kk' || k === 'nomor_rekening') return asli ? samarAngka(asli) : b[k + '_samar'] || '—';
    if (k === 'nama_ibu') return asli ? samarNama(asli) : b.nama_ibu_samar || '—';
    return asli ? samarJalan(asli) : b[k + '_samar'] || '—';
  };
  const nik = luar ? samarAngka(b.nik) : b.nik;
  const kk = sensitif('no_kk');
  const umur = usia(b.tgl_lahir);
  const lokasi = [b.kota_kab_penyaluran, b.prov_penyaluran].filter(Boolean).join(', ') || [b.dom_kabkota || b.ktp_kabkota, b.dom_provinsi || b.ktp_provinsi].filter(Boolean).join(', ');
  const nilai = (c) => {
    if (c.k === 'usia') return umur !== '' ? umur + ' tahun' : '—';
    if (['no_sk', 'tgl_sk'].includes(c.k)) return c.k === 'tgl_sk' ? tanggal(u.tgl_sk) : u.no_sk || '—';
    if (c.k === 'link_sk') return u.link_sk ? 'Tersedia' : '—';
    if (c.k === 'nik') return nik;
    if (c.sensitif) return sensitif(c.k);
    if (c.k === 'nama_pemilik_rek') return b.nama_pemilik_rek || '—';
    if (c.k === 'jenis_bantuan') return JENIS_BANTUAN[b.jenis_bantuan] || '—';
    if (['nilai_bantuan', 'pendapatan_kotor_awal', 'biaya_awal'].includes(c.k)) return rupiah(b[c.k]);
    if (['tgl_lahir', 'tgl_sp2d'].includes(c.k)) return tanggal(b[c.k]);
    const v = b[c.k]; return v == null || v === '' ? '—' : String(v);
  };
  const semua = [...KOLOM, ...KOLOM_EKONOMI];
  const grup = (g) => semua.filter((c) => c.g === g).map((c) => [c.x, nilai(c)]);
  const stt = Object.fromEntries((d.tahap || []).map((x) => [x.tahap, x]));
  const tahap = URUT_TAHAP.map((no) => {
    const x = stt[no] || {}, t = infoTahap(no);
    const st = x.status === 'selesai' ? 'Selesai' : x.status === 'aktif' || u.tahap_aktif === no ? 'Sedang berjalan' : x.status === 'ditolak' ? 'Dikembalikan' : 'Belum';
    return { no, nama: t.nama, warna: String(t.warna || '#17824A').replace('#', ''), status: st, pic: x.pic_nama || t.oleh || '—', selesai: x.selesai_pada ? tanggal(String(x.selesai_pada).slice(0, 10)) : '—' };
  });
  const posisi = u.status === 'proses' ? `Tahap ${u.tahap_aktif} · ${infoTahap(u.tahap_aktif).nama}` : (STATUS_USULAN[u.status]?.l || STATUS_USULAN[u.status]?.label || u.status || '—');
  const peny = (d.penyaluran || []).filter((x) => x.semua_pm || (x.nik_pm || []).includes(b.nik))
    .map((x) => ({ nama: x.nama_petugas || '—', ket: [x.instansi, x.kabkota].filter(Boolean).join(' · ') || '—', tgl: x.tanggal ? tanggal(String(x.tanggal).slice(0, 10)) : '—' }));
  const cair = [['Status pencairan', u.status === 'selesai' ? 'Sudah cair ' + tanggal(u.tgl_cair) : 'Belum cair'], ['Nama bank', b.nama_bank || '—'], ['Nomor rekening', sensitif('nomor_rekening')],
    ['Pemilik rekening', b.nama_pemilik_rek || '—'], ['Akun bantuan (MAK)', b.akun_bantuan || b.mak || '—'], ['No SP2D', b.no_sp2d || '—'],
    ['Tgl / bulan SP2D', `${tanggal(b.tgl_sp2d)} ${b.bulan_sp2d || ''}`.trim()], ['Nilai bantuan', rupiah(b.nilai_bantuan)], ['No / Tgl SK', `${u.no_sk || '—'} · ${tanggal(u.tgl_sk)}`]];

  // Supermonev
  const hiStr = new Date().toISOString().slice(0, 10), mingguan = smv?.mingguan !== false;
  const lbl = (x) => x.label || (mingguan ? 'Minggu ke-' : 'Putaran ') + x.putaran;
  const jalan = (smv?.putaran || []).filter((x) => x.jatuh_tempo <= hiStr || x.isian);
  const terisi = jalan.filter((x) => x.isian?.status === 'terverifikasi' && x.isian.pendapatan_bersih != null);
  const akhir = [...jalan].reverse().find((x) => x.isian?.status === 'terverifikasi') || null;
  const barisSmv = jalan.map((x) => { const i = x.isian || {};
    return { label: lbl(x), putaran: x.putaran, jatuh: tanggal(x.jatuh_tempo), petugas: i.petugas_nama || x.petugas_nama || '—', status: i.status === 'terverifikasi' ? 'Terverifikasi' : i.status ? 'Terisi' : 'Belum diisi',
      hasil: i.hasil ? HASIL_LABEL[i.hasil] || i.hasil : '—', kodeHasil: i.hasil || null, bersih: i.pendapatan_bersih == null ? '—' : rupiah(i.pendapatan_bersih),
      ubah: i.kenaikan == null ? '—' : (i.kenaikan > 0 ? '+' : '') + angka(i.kenaikan) + '%' }; });
  const ringkasSmv = {
    dimonitor: smv?.dimonitor !== false, dasar: smv?.dasar, mingguan, jumlahJadwal: jalan.length, jumlahTerverifikasi: jalan.filter((x) => x.isian?.status === 'terverifikasi').length,
    hasilAkhir: akhir?.isian?.hasil || null, labelAkhir: akhir ? lbl(akhir) : null,
    hitungHasil: Object.fromEntries(Object.keys(HASIL_LABEL).map((k) => [k, jalan.filter((x) => x.isian?.status === 'terverifikasi' && x.isian.hasil === k).length])),
  };

  return {
    b, u, mode, cakupan, luar, nik, kk, lokasi,
    judulBerkas: (cakupan === 'smv' ? 'Supermonev-PM-' : 'Profil-PM-') + String(b.nama || 'PM').replace(/[^\w]+/g, '-').slice(0, 30) + (luar ? '-samaran' : ''),
    ket: [b.jenis_kelamin, umur !== '' ? umur + ' tahun' : null, b.klaster_ppks ? 'Klaster ' + b.klaster_ppks : null].filter(Boolean).join(' · '),
    pokja: b.pokja?.nama_pendek || '—',
    status: [['Status BNBA', STATUS_BNBA[b.status_verifikasi]?.l || STATUS_BNBA[b.status_verifikasi]?.label || b.status_verifikasi || '—'], ['Posisi usulan', posisi],
      ['Bantuan', `${JENIS_BANTUAN[b.jenis_bantuan] || '—'} · ${rupiah(b.nilai_bantuan)}`]],
    grupProfil: grup('profil'), grupKtp: grup('ktp'), grupDom: [...grup('dom'), ...grup('umum')],
    grupIntervensi: grup('intervensi'), grupEkonomi: [...grup('ekonomi'), ['LABA BERSIH AWAL', rupiah(b.laba_awal)]],
    judulGrup: { profil: GRUP.profil, ktp: GRUP.ktp, dom: 'Alamat Domisili & Umum', intervensi: GRUP.intervensi, ekonomi: 'Data Dasar Ekonomi (Sebelum Bantuan)' },
    usulanJudul: u.judul || '—', noRegister: u.no_register || '', tahap, cair, penyalur: peny,
    smvBaris: barisSmv, smvTerisi: terisi.map((x) => ({ label: (mingguan ? 'Mg ' : 'P ') + x.putaran, nilai: Number(x.isian.pendapatan_bersih) || 0, tgl: x.jatuh_tempo })),
    smvAkhir: akhir ? { ...akhir.isian, label: lbl(akhir) } : null, ringkasSmv,
    catatan: luar ? 'Untuk instansi luar: NIK, No. KK, nama ibu, alamat jalan, dan nomor rekening disamarkan.'
      : 'Dokumen internal Direktorat RSTSKPO — memuat data pribadi lengkap. Jangan disebarluaskan.',
  };
}

// v2.15.0 — foto profil untuk sampul: kategori "Foto Profil PM" (Dokumentasi PM); bila kosong, foto PM terbaru dari isian Supermonev.
// Tidak ada keduanya → null (kotak foto pada sampul tidak dibuat).
export function fotoProfilDari(dok) {
  const kat = dok?.kategori || [];
  const gambar = (b) => /^image\//.test(b.mime || '') || !b.mime;
  const fp = (kat.find((k) => k.kode === 'foto_pm')?.berkas || []).filter(gambar);
  if (fp.length) return fp[fp.length - 1].id;
  const sv = (kat.find((k) => k.kode === 'supermonev')?.berkas || []).filter((b) => b.jenis === 'foto_pm' && gambar(b));
  return sv.length ? sv[sv.length - 1].id : null;
}
// label foto di slide dokumentasi; foto isian Supermonev dibedakan jenisnya
export const LABEL_FOTO_SMV = { foto_pm: 'Supermonev · Foto PM', foto: 'Supermonev · Foto usaha', foto_kegiatan: 'Supermonev · Foto kegiatan monitoring' };
export function daftarFotoDok(dok, { hanyaSmv = false } = {}) {
  const out = [];
  for (const k of dok?.kategori || []) {
    if (hanyaSmv && k.kode !== 'supermonev') continue;
    for (const f of k.berkas || []) if (/^image\//.test(f.mime || '') || !f.mime) out.push({ id: f.id, kat: k.kode === 'supermonev' ? LABEL_FOTO_SMV[f.jenis] || k.label : k.label });
  }
  return out;
}
