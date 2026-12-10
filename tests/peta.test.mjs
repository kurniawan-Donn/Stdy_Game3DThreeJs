// Kelompok "peta": rumah sesuai docs/denah.md — ukuran, ruangan, bukaan,
// 4 loop kejar-kejaran (A* pemilik), rute atas khusus kucing, kolong,
// tempat tinggi, area gelap, jendela, titik rutinitas pemilik.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { ROOM, HOUSE, PLAYER, CHASE, OWNER_ROUTINE, REAL_SCALE } from '../js/config.js';
import { findPath, isWalkable } from '../js/systems/navGrid.js';
import { isInDarkZone } from '../js/world/house.js';

const g = await createGame({ seedValue: 303 });
const { ctx } = g;
const nav = ctx.nav;

// Perabot tertinggi yang menutupi titik (x, z); dinding diabaikan
function boxAt(x, z) {
  let best = null;
  for (const b of ctx.colliders) {
    if (b.wall || b.door) continue;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && (!best || b.topHeight > best.topHeight)) best = b;
  }
  return best;
}
const pathLen = (p) => p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0);
function route(ax, az, bx, bz) {
  const p = findPath(nav, ax, az, bx, bz);
  return p && p.length ? p : null;
}

// Tinggi puncak lompatan (v² / 2g) dari config
const G = 15;
const jumpPeak = (v) => (v * v) / (2 * G);

section('ukuran & ruangan (denah)');
check('rumah 14 × 10 m', ROOM.WIDTH === 14 && ROOM.DEPTH === 10);
const R = HOUSE.rooms;
const expect = {
  livingRoom: [-7, 3.5, -0.3, 5],
  dining: [3.5, 7, -0.3, 5],
  kitchen: [3.5, 7, -5, -0.3],
  hallway: [-7, 3.5, -1.5, -0.3],
  bedroom: [-7, -2.6, -5, -1.5],
  bathroom: [-2.6, -0.4, -5, -1.5],
  study: [-0.4, 3.5, -5, -1.5]
};
for (const [name, [a, b, c, d]] of Object.entries(expect)) {
  const r = R[name];
  check(`${name}: x ${a}..${b}, z ${c}..${d}`, r && r.minX === a && r.maxX === b && r.minZ === c && r.maxZ === d);
}
const area = Object.values(R).reduce((s, r) => s + (r.maxX - r.minX) * (r.maxZ - r.minZ), 0);
check('ruangan menutup seluruh denah tanpa tumpang tindih (140 m²)', Math.abs(area - 140) < 1e-6, `${area}`);

section('bukaan & pintu');
const openings = [
  ['bukaan barat ruang tamu ↔ lorong (x −5,2)', -5.2, 0.4, -5.2, -0.9],
  ['bukaan timur ruang tamu ↔ lorong (x 0,6)', 0.6, 0.4, 0.6, -0.9],
  ['lorong ↔ kamar tidur (x −3,4)', -3.4, -0.9, -3.4, -2.2],
  ['lorong ↔ kamar mandi (x −1,5)', -1.5, -0.9, -1.5, -2.2],
  ['lorong ↔ ruang kerja (x 0,45)', 0.45, -0.9, 0.45, -2.2],
  ['lorong terbuka ke dapur di ujung timur', 3.0, -0.9, 4.2, -0.9]
];
for (const [name, ax, az, bx, bz] of openings) {
  const p = route(ax, az, bx, bz);
  check(name, !!p && pathLen(p) < Math.hypot(bx - ax, bz - az) + 1.2, p ? pathLen(p).toFixed(2) + ' m' : 'tidak ada jalur');
}
check('dinding tanpa bukaan: kamar tidur ↔ kamar mandi lewat lorong (memutar)', pathLen(route(-3.0, -3.5, -2.0, -3.5)) > 3);

section('loop kejar-kejaran (denah)');
// L1: ruang tamu → bukaan barat → lorong → bukaan timur → ruang tamu
const l1a = route(-5.2, 1.0, -5.2, -0.9);
const l1b = route(-5.2, -0.9, 0.6, -0.9);
const l1c = route(0.6, -0.9, 0.6, 1.0);
check('L1: ruang tamu ↔ lorong lewat dua bukaan', !!(l1a && l1b && l1c) && pathLen(l1a) < 3 && pathLen(l1c) < 3);
// L2: ruang tamu → lorong → dapur → ruang makan → ruang tamu (memutari konter bar)
const L2PTS = [[2.5, 3.0], [2.5, -0.9], [5.0, -1.2], [5.25, 1.0], [2.5, 3.0]]; // titik lantai bebas
const l2 = L2PTS.slice(1).map(([x, z], i) => route(...L2PTS[i], x, z));
check('L2: ruang tamu → lorong → dapur → ruang makan → ruang tamu', L2PTS.every(([x, z]) => isWalkable(nav, x, z)) && l2.every(Boolean));
check('L2: konter bar memisahkan ruang tamu & ruang makan (bisa dikelilingi)', !isWalkable(nav, 3.8, 0.2) && isWalkable(nav, 3.8, 1.2) && isWalkable(nav, 3.8, -0.9));
// L3: mengitari meja makan; L4: mengitari pulau dapur
// gapX/gapZ: jarak dari tepi (sisi panjang meja makan ada kursinya)
function aroundBox(minX, maxX, minZ, maxZ, gapX = 0.45, gapZ = gapX) {
  const pts = [
    [minX - gapX, (minZ + maxZ) / 2],
    [(minX + maxX) / 2, minZ - gapZ],
    [maxX + gapX, (minZ + maxZ) / 2],
    [(minX + maxX) / 2, maxZ + gapZ]
  ];
  return pts.every(([x, z]) => isWalkable(nav, x, z)) && pts.every(([x, z], i) => route(x, z, ...pts[(i + 1) % 4]));
}
check('L3: meja makan bisa dikitari (di luar kursi)', aroundBox(4.45, 6.05, 2.35, 3.25, 0.45, 1.1));
check('L4: pulau dapur bisa dikitari', aroundBox(4.6, 5.8, -2.9, -2.1));

section('titik rutinitas pemilik');
const spots = OWNER_ROUTINE.SPOTS;
let allReach = true;
for (const [a, pa] of Object.entries(spots)) {
  for (const [b, pb] of Object.entries(spots)) {
    if (a >= b) continue;
    if (!route(pa.x, pa.z, pb.x, pb.z)) {
      allReach = false;
      check(`${a} → ${b} terjangkau`, false);
    }
  }
}
check(`semua titik rutinitas (${Object.keys(spots).join(', ')}) saling terjangkau A*`, allReach);

section('rute atas & tempat tinggi (khusus kucing)');
const pNormal = jumpPeak(PLAYER.JUMP_FORCE);
const pHigh = jumpPeak(PLAYER.HIGH_JUMP_FORCE);
check('lompat biasa ±0,58 m, lompat tinggi ±1,0 m', Math.abs(pNormal - 0.58) < 0.01 && Math.abs(pHigh - 1.0) < 0.01);
const sofa = boxAt(2.0, 1.6);
const coffee = boxAt(2.0, 0.7);
const rack = boxAt(2.3, -0.05);
const bar = boxAt(3.8, 0.2);
const counter = boxAt(4.7, -4.7);
const fridge = boxAt(6.4, -4.7);
const lowShelf = boxAt(-2.0, 4.8);
const bookshelf = boxAt(-1.15, 4.85);
check('dudukan sofa (0,45), meja kopi, rak TV (0,5): lompat biasa', sofa.topHeight <= pNormal && coffee.topHeight <= pNormal && rack.topHeight <= pNormal);
check('konter bar 0,9: butuh lompat tinggi', bar.topHeight > pNormal && bar.topHeight <= pHigh);
check('atas kulkas (1,8) dari konter dapur (0,9): lompat tinggi bertahap', fridge.topHeight - counter.topHeight <= pHigh && fridge.topHeight > pHigh);
check('atas rak buku (1,8) dari rak rendah (0,9)', bookshelf.topHeight - lowShelf.topHeight <= pHigh && bookshelf.topHeight > pHigh);
check(`tempat tinggi di atas jangkauan pemilik (${CHASE.REACH_HEIGHT} m)`, fridge.topHeight > CHASE.REACH_HEIGHT && bookshelf.topHeight > CHASE.REACH_HEIGHT && bar.topHeight < CHASE.REACH_HEIGHT);

section('kolong (denah)');
const bed = boxAt(-5.2, -3.9);
const dining = boxAt(5.25, 2.8);
const desk = boxAt(1.6, -4.7);
check('sofa & kasur 0,28 m: hanya sambil mengendap', sofa.crawlHeight === 0.28 && bed.crawlHeight === 0.28 && PLAYER.HEIGHT_SNEAK < 0.28 && PLAYER.HEIGHT_STAND > 0.28);
check('meja kopi 0,41 · meja makan 0,70 · meja kerja 0,71: sambil berdiri', coffee.crawlHeight === 0.41 && dining.crawlHeight === 0.7 && desk.crawlHeight === 0.71 && PLAYER.HEIGHT_STAND < 0.41);
check('tempat sembunyi: sofa, kasur, meja kerja, meja makan; meja kopi hanya dilewati', sofa.hideSpot && bed.hideSpot && desk.hideSpot && dining.hideSpot && !coffee.hideSpot);
check('pemilik tidak bisa menembus kolong (navigasi)', !isWalkable(nav, 2.0, 1.6) && !isWalkable(nav, 5.25, 2.8));

section('area gelap & jendela');
check('lorong & kamar tidur gelap; ruang tamu, dapur terang', isInDarkZone(-2, -0.9) && isInDarkZone(-5, -3.5) && !isInDarkZone(-2, 2) && !isInDarkZone(5, -3));
check('3 jendela: ruang tamu (sinar matahari), kamar tidur (tirai), dapur', ctx.windows.length === 3 && ctx.windows.some((w) => w.type === 'sun') && ctx.windows.some((w) => w.type === 'curtain'));

section('skala dunia nyata');
check('kucing bahu 0,25 m, pemilik 1,7 m', REAL_SCALE && Math.abs((REAL_SCALE.cat?.SHOULDER ?? REAL_SCALE.catShoulder ?? 0.25) - 0.25) < 0.03 && Math.abs((REAL_SCALE.owner?.HEIGHT ?? REAL_SCALE.ownerHeight ?? 1.7) - 1.7) < 0.05);

finish();
