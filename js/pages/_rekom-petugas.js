// Rekomendasi petugas Supermonev, per PM. Urutan: (1) petugas yang menyalurkan bantuan ke PM itu;
// (2) pegawai/PPPK pendamping yang wilayah penugasannya sama dengan alamat domisili PM (kab/kota); (3) provinsi yang sama.
// Beban kerja menjadi pembeda bila skor sama.
const norm = (s) => String(s || '').toLowerCase().replace(/\b(kabupaten|kab\.?|kota|administrasi)\b/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const sama = (a, b) => !!norm(a) && norm(a) === norm(b);
export const lokasiPenyaluran = (r) => [r.kab_penyaluran || r.kabkota, r.prov_penyaluran || r.provinsi].filter(Boolean).join(', ') || '—';
export const lokasiDomisili = (r) => [r.kabkota, r.provinsi].filter(Boolean).join(', ') || '—';

/** Penilaian satu petugas terhadap satu PM. */
export function nilai(r, p) {
  const alasan = []; let skor = 0, tipe = '';
  const penyalur = (r.penyalur || []).map((x) => String(x).trim().toLowerCase());
  if (penyalur.includes(String(p.nama).trim().toLowerCase())) { alasan.push('Petugas penyalur PM ini'); skor += 100; tipe = 'penyalur'; }
  if (p.domisili_kabkota && sama(p.domisili_kabkota, r.kabkota)) { alasan.push('Bertugas di ' + p.domisili_kabkota + ' (domisili PM)'); skor += 60; tipe = tipe || 'domisili'; }
  else if (p.domisili_provinsi && sama(p.domisili_provinsi, r.provinsi)) { alasan.push('Bertugas di provinsi ' + p.domisili_provinsi); skor += 30; tipe = tipe || 'provinsi'; }
  return { p, skor, alasan, tipe };
}
const urut = (a, b) => b.skor - a.skor || a.p.beban - b.p.beban || a.p.nama.localeCompare(b.p.nama);

/** Semua petugas untuk SATU PM, terurut: rekomendasi dulu. */
export const rekomPm = (r, petugas) => petugas.map((p) => nilai(r, p)).sort(urut);

/** Untuk sekelompok PM (dipakai per kab/kota): skor tiap petugas = rata-rata kecocokan terhadap seluruh PM. */
export function rekomendasi(rows, petugas) {
  return petugas.map((p) => {
    const n = rows.map((r) => nilai(r, p)), skor = n.length ? Math.round(n.reduce((s, x) => s + x.skor, 0) / n.length) : 0;
    const terbaik = n.slice().sort((a, b) => b.skor - a.skor)[0];
    return { p, skor, alasan: terbaik && terbaik.skor > 0 ? terbaik.alasan : [] };
  }).sort(urut);
}
