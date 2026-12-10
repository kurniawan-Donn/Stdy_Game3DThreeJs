// Kelompok "kenakalan": objek kenakalan Level 1, Chaos & combo, suara,
// bintang, fisika pecahan, kalung lonceng, camilan (GDD §5, §11).
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { MISCHIEF, COMBO, STAR_THRESHOLDS, CUSTOMIZATION, STAMINA, SURFACE_TOLERANCE, FISH } from '../js/config.js';
import { countStars } from '../js/systems/level.js';
import { scoreMischief } from '../js/systems/chaos.js';
import * as THREE from 'three';

const g = await createGame({ seedValue: 202 });
const { ctx } = g;
const cat = ctx.cat;

// Item interaksi milik sebuah objek kenakalan (dicocokkan lewat label)
const LABEL_TYPE = {
  'Dorong gelas': 'glass',
  'Tumpahkan tisu': 'tissue',
  'Cakar sofa': 'scratchSofa',
  'Cakar kursi': 'scratchSofa',
  'Injak remote': 'remote',
  'Gulingkan pot': 'pot',
  'Curi ikan': 'kitchenFish',
  'Tarik tisu toilet': 'toiletPaper',
  'Acak-acak selimut': 'blanket'
};

// Taruh kucing di titik sah untuk item: di permukaannya, sedikit bergeser
// ke arah tengah rumah (objek lantai di dekat dinding/perabot).
function standAt(item) {
  ctx.owner.away = true;
  const y = item.surfaceY !== undefined ? item.surfaceY : 0;
  if (item.anchor) {
    // posisi dinamis (titik terdekat di sisi perabot): dekati dari beberapa arah
    for (const [dx, dz] of [[-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6], [-0.4, -0.4], [0.4, 0.4]]) {
      g.park(item.anchor.x + dx, 0, item.anchor.z + dz);
      g.step();
      if (ctx.interaction.current === item) return true;
    }
    return false;
  }
  const p = item.position;
  const len = Math.hypot(p.x, p.z) || 1;
  for (const d of [0, 0.15, 0.3, 0.45]) {
    g.park(p.x - (p.x / len) * d, y, p.z - (p.z / len) * d);
    cat.mesh.position.y = y;
    g.step();
    if (ctx.interaction.current === item) return true;
  }
  return false;
}

// Jalankan satu kenakalan: kembalikan { type, gained, noise }
function doMischief(item) {
  const before = ctx.state.chaos;
  g.noises.length = 0;
  ctx.state.lastMischiefTime = -999; // tanpa combo
  const ok = standAt(item);
  if (!ok) return { ok: false, gained: 0 };
  g.press('interact');
  g.run(6, () => ctx.state.chaos > before && !cat.action);
  g.run(0.5);
  return { ok: true, gained: ctx.state.chaos - before, noises: g.noises.filter((n) => n.source.startsWith('mischief-')) };
}

section('objek kenakalan Level 1 (GDD §5)');
g.play('senin-pagi');
check('14 objek: 4 gelas, 2 tisu, 2 cakar, remote, 2 pot, ikan, tisu toilet, selimut', (() => {
  const c = {};
  for (const i of ctx.mischief.instances) c[i.type] = (c[i.type] || 0) + 1;
  return c.glass === 4 && c.tissue === 2 && c.scratchSofa === 2 && c.remote === 1 && c.pot === 2 && c.kitchenFish === 1 && c.toiletPaper === 1 && c.blanket === 1;
})());
// Titik jangkar item dinamis (cakar) = pusat perabot targetnya; urutan item
// sama dengan urutan objek scratchSofa (sofa, lalu kursi baca)
{
  const tracked = ctx.interaction.items.filter((it) => it.label.startsWith('Cakar'));
  const scratches = ctx.mischief.instances.filter((i) => i.type === 'scratchSofa');
  tracked.forEach((it, k) => {
    const b = ctx.furnitureRefs[scratches[k].spec.target];
    it.anchor = { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 };
  });
}
const items = ctx.interaction.items.filter((it) => LABEL_TYPE[it.label]);
check('setiap objek punya prompt E', items.length === 14, `${items.length}`);
let allOk = true;
const seen = {};
for (const item of [...items]) {
  const type = LABEL_TYPE[item.label];
  const r = doMischief(item);
  const n = r.noises && r.noises[0];
  const ok = r.ok && r.gained === MISCHIEF[type].CHAOS && n && n.radius === MISCHIEF[type].NOISE_RADIUS && n.source === 'mischief-' + type;
  if (!ok) allOk = false;
  if (!seen[type] || !ok) {
    seen[type] = true;
    check(`${item.label}: +${MISCHIEF[type].CHAOS} Chaos, suara ${MISCHIEF[type].NOISE_RADIUS} m`, ok, r.ok ? `+${r.gained}${n ? ' r=' + n.radius : ' tanpa suara'}` : 'tidak terjangkau');
  }
}
check('semua 14 objek bisa dinakali dari titik yang sah', allOk);
check('setiap objek ditandai selesai', ctx.mischief.instances.every((i) => i.done));
const chaosAll = ctx.state.chaos;
const again = items.filter((it) => !it.isEnabled || it.isEnabled(ctx));
check('sekali per level: tidak ada prompt lagi', again.length === 0, again.map((i) => i.label).join());
check('total Chaos dasar Level 1 = 500 (cocok npm run balance)', chaosAll === 500, `${chaosAll}`);

section('permukaan (GDD §5)');
g.play('senin-pagi');
ctx.owner.away = true;
const glass = ctx.interaction.items.find((i) => i.label === 'Dorong gelas');
g.park(glass.position.x, 0, glass.position.z + 0.0);
g.park(glass.position.x + 0.3, 0, glass.position.z - 0.5);
g.step();
check('gelas di meja tidak bisa didorong dari lantai', ctx.interaction.current !== glass);
check(`toleransi permukaan ${SURFACE_TOLERANCE} m`, SURFACE_TOLERANCE > 0 && SURFACE_TOLERANCE < 0.2);
standAt(glass);
check('dari atas meja: prompt "Dorong gelas"', ctx.interaction.current === glass && __els['interact-prompt'].textContent.includes('Dorong gelas'));

section('combo ×1,5 (GDD §5)');
g.play('senin-pagi');
ctx.time = 100;
const v = new THREE.Vector3(0, 0, 2);
const a1 = scoreMischief(ctx, 'tissue', v);
ctx.time = 105;
const a2 = scoreMischief(ctx, 'tissue', v);
ctx.time = 105 + COMBO.WINDOW + 0.5;
const a3 = scoreMischief(ctx, 'pot', v);
check(`kenakalan pertama tanpa combo (${MISCHIEF.tissue.CHAOS})`, a1 === MISCHIEF.tissue.CHAOS);
check(`dalam ${COMBO.WINDOW} dtk: ×${COMBO.MULTIPLIER} dibulatkan (tisu 15 → 23)`, a2 === Math.round(MISCHIEF.tissue.CHAOS * COMBO.MULTIPLIER) && a2 === 23);
check('teks "COMBO x1.5" + bunyi combo', g.floated('combo').length === 1 && g.heard('combo').length === 1);
check(`lewat ${COMBO.WINDOW} dtk: combo putus`, a3 === MISCHIEF.pot.CHAOS);
ctx.time = 200;
scoreMischief(ctx, 'tissue', v);
ctx.time = 201;
const wet = scoreMischief(ctx, 'wetPaws', v);
check('NO_COMBO (jejak kaki basah): nilai tetap', wet === MISCHIEF.wetPaws.CHAOS);
check('angka melayang "+N" per kenakalan', g.floated('chaos').length >= 4);

section('bintang (GDD §4)');
check('ambang bawaan 100% / 150% / 200% target', STAR_THRESHOLDS.join() === '1,1.5,2');
check('countStars', countStars(299, 300) === 0 && countStars(300, 300) === 1 && countStars(450, 300) === 2 && countStars(600, 300) === 3 && countStars(5000, 300) === 3);
g.play('senin-pagi');
g.clearLogs();
ctx.state.chaos = 290;
ctx.time = 300;
scoreMischief(ctx, 'tissue', v);
check('mencapai target: bunyi bintang', g.heard('star').length === 1 && ctx.state.starsReached === 1);

section('kalung lonceng (GDD §14)');
g.play('senin-pagi');
cat.bell = true;
ctx.time = 50;
const belled = scoreMischief(ctx, 'glass', v);
cat.bell = false;
check(`Chaos ×${CUSTOMIZATION.BELL.CHAOS_MULT} (gelas 40 → 48)`, belled === Math.round(MISCHIEF.glass.CHAOS * CUSTOMIZATION.BELL.CHAOS_MULT) && belled === 48);

section('fisika pecahan gelas');
g.play('senin-pagi');
const bodiesAtLoad = ctx.physics.bodies.length; // benda yang memang ada sejak level dimuat
const gl = ctx.interaction.items.find((i) => i.label === 'Dorong gelas');
const b0 = ctx.physics.bodies.length;
doMischief(gl);
const shards = ctx.physics.bodies.length - b0;
check('gelas pecah: pecahan berhamburan + bunyi pecah', shards >= 4 && g.heard('shatter').length >= 1, `${shards} benda`);
check('pecahan jatuh ke lantai', ctx.physics.bodies.every((b) => b.mesh.position.y >= -0.01 && b.mesh.position.y < 1.2));
g.run(30);
check('pecahan memudar & dibersihkan', ctx.physics.bodies.length < bodiesAtLoad + shards, `${ctx.physics.bodies.length}`);
g.play('senin-pagi');
check('ulang level: benda fisika kembali ke keadaan awal level', ctx.physics.bodies.length === bodiesAtLoad, `${ctx.physics.bodies.length}/${bodiesAtLoad}`);

section('camilan ikan (GDD §11)');
g.play('senin-pagi');
ctx.owner.away = true;
ctx.stamina.value = 20;
const fp = ctx.fish.mesh.position.clone();
// ikan melayang di atas permukaan (lantai/kardus): kucing berdiri di permukaan itu
g.park(fp.x, Math.max(0, ctx.fish.baseY - 0.12), fp.z);
g.run(0.3);
check(`makan ikan: stamina +${STAMINA.FISH_RESTORE}`, ctx.stamina.value >= 20 + STAMINA.FISH_RESTORE - 1, ctx.stamina.value.toFixed(0));
check('ikan hilang setelah dimakan', !ctx.fish.active && g.heard('fishEat').length === 1);
g.hide();
g.run(FISH.RESPAWN_DELAY - 1);
check(`belum muncul sebelum ${FISH.RESPAWN_DELAY} dtk`, !ctx.fish.active);
g.run(1.5);
check(`muncul lagi setelah ${FISH.RESPAWN_DELAY} dtk (satu ekor)`, ctx.fish.active && ctx.fish.mesh.visible !== false);

finish();
