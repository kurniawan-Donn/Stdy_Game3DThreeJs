// Acak deterministik untuk uji: Math.random diganti generator ber-seed
// (mulberry32). Dipasang oleh register.mjs SEBELUM modul game dimuat, jadi
// semua Math.random di game (robot, kegiatan pemilik, kilat, debu, …) ikut.
// Uji memanggil seed(n) di awal blok yang peka urutan acak.

const DEFAULT_SEED = 20261127;
let state = DEFAULT_SEED >>> 0;

function next() {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function seed(n = DEFAULT_SEED) {
  state = n >>> 0;
}

Math.random = next;
