// Teks kondisi barang per barang (Supermonev v2.18.0). Modul ringan, dipakai formulir, ekspor Excel/slide, dan Profil PM.
export const JENIS_TAMBAHAN = { awal_terlewat: 'Bantuan awal yang belum tercatat', beli_baru: 'Dibeli baru' };
/** Ringkasan teks kondisi per barang untuk laporan/ekspor. */
export function teksKondisiRinci(i = {}) {
  const r = Array.isArray(i.kondisi_rinci) ? i.kondisi_rinci : [];
  if (!r.length) return i.kondisi_barang || '';
  return r.map((x) => `${x.nama}${x.jumlah ? ' ×' + x.jumlah + (x.satuan ? ' ' + x.satuan : '') : ''}${x.sumber === 'tambahan' ? ' [tambahan' + (x.jenis_tambahan ? ': ' + (JENIS_TAMBAHAN[x.jenis_tambahan] || '').toLowerCase() : '') + ']' : ''}: ${x.kondisi || '—'}${x.catatan ? ' (' + x.catatan + ')' : ''}`).join('; ');
}
