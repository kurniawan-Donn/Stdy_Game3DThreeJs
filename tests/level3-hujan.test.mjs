// Kelompok "level3-hujan": Level 3 Sore Hujan (GDD §4 Level 3): area gelap
// tambahan, tanpa sinar matahari, kilat (25–45 dtk, 0,4 dtk) menyingkap
// area gelap, guntur menutupi semua suara 2,5 dtk, hujan menutupi suara
// < 3 m, jejak kaki basah (+5 per perabot, maks. 25, pemilik menyelidiki
// jejak segar), jendela ditutup & ember setelah detik 60, membuat teh.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { MISCHIEF, OWNER, PERCEPTION, OWNER_ROUTINE, SUN_ZONES } from '../js/config.js';
import { LEVELS } from '../js/levels/index.js';
import { isInDarkZone } from '../js/world/house.js';
import { strikeLightning, isNoiseMasked } from '../js/systems/weather.js';
import { senseCat } from '../js/systems/perception.js';
import { ownerHearNoise } from '../js/entities/owner/index.js';

const g = await createGame({ seedValue: 1313 });
const { ctx } = g;
const o = ctx.owner;
const cat = ctx.cat;
const L3 = LEVELS[g.levelIndex('sore-hujan')];
const W = L3.WEATHER;

function standOwner(x, z, yaw, state = 'curious') {
  o.away = false;
  o.asleep = false;
  o.mesh.visible = true;
  o.mesh.position.set(x, 0, z);
  o.yaw = yaw;
  o.mesh.rotation.y = yaw;
  o.headYaw = 0;
  o.pose = 'stand';
  o.state = state;
  o.stateT = 0;
  o.meter = 0;
  o.path = null;
  o.attention = { x, z: z + 1 };
}

section('data & suasana (GDD Level 3)');
check('kilat tiap 25–45 dtk, 0,4 dtk; guntur 1–2 dtk kemudian, menutupi suara 2,5 dtk; hujan menutupi < 3 m', W.LIGHTNING_INTERVAL.join() === '25,45' && W.FLASH_DURATION === 0.4 && W.THUNDER_DELAY.join() === '1,2' && W.THUNDER_MUTE === 2.5 && W.RAIN_MASK_RADIUS === 3);
g.play('sore-hujan');
g.hide();
check('cuaca aktif, kilat pertama terjadwal 25–45 dtk', !!ctx.weather && ctx.weather.nextFlash >= 25 && ctx.weather.nextFlash <= 45, ctx.weather.nextFlash.toFixed(1));
check('area gelap tambahan: ruang tamu sisi timur & ruang makan', isInDarkZone(2.0, 2.0) && isInDarkZone(5.25, 2.0) && isInDarkZone(-2, -0.9));
check('sisi barat dekat jendela & ruang kerja tidak gelap', !isInDarkZone(-5.5, 2.5) && !isInDarkZone(1.6, -3.0));
g.park(SUN_ZONES[0].x, 0, SUN_ZONES[0].z);
g.run(0.2);
check('tanpa sinar matahari: tidak bisa tidur di berkas jendela', !(ctx.interaction.current && ctx.interaction.current.label.includes('Tidur')));
g.hide();
check('genangan & ember ada (ember belum dipasang)', !!ctx.weather.rain.puddle && !ctx.weather.rain.bucket.visible && ctx.weather.puddleRadius === W.PUDDLE.RADIUS);

section('kilat & guntur');
g.play('sore-hujan');
g.hide();
// Kucing di area gelap (ruang makan) 2,8 m dari pemilik: tak terlihat (jangkauan gelap 2,24 m) kecuali saat kilat
g.park(5.25, 0, 1.0 + 2.8);
g.park(5.25, 0, 1.4);
const eye = { x: 5.25, y: 1.6, z: -0.3 + 0.1 };
const far = 2.8;
g.park(5.25, 0, eye.z + far);
const dark = senseCat(ctx, eye, 0);
strikeLightning(ctx);
const lit = senseCat(ctx, eye, 0);
check(`area gelap: ${far} m tidak terlihat (jangkauan ${(OWNER.VISION_RANGE * PERCEPTION.DARK_RANGE_MULT).toFixed(2)} m)`, dark.visibility === 0);
check('saat kilat area gelap tidak berlaku: terlihat', lit.visibility > 0);
g.clearLogs();
g.run(W.FLASH_DURATION + 0.05);
check(`kilat berakhir setelah ${W.FLASH_DURATION} dtk`, ctx.weather.flashT === 0);
check('HUD: ikon petir menghitung mundur ke guntur', __els['storm-badge'].classList.contains('active') || ctx.weather.thunderIn > 0);
g.run(2.2, () => ctx.weather.muteT > 0);
check('guntur 1–2 dtk setelah kilat (gemuruh + getaran kamera)', ctx.weather.muteT > 0 && g.heard('thunder').length === 1 && ctx.cameraShake.time > 0);
standOwner(0, 2.5, 0, 'routine');
o.activity = 'window';
ownerHearNoise(ctx, { x: 0, z: 3.5, radius: 4, source: 'mischief-glass' });
check('selama guntur: gelas pecah pun tidak terdengar', o.meter === 0 && o.state === 'routine');
g.run(W.THUNDER_MUTE + 0.1);
check(`guntur selesai setelah ${W.THUNDER_MUTE} dtk`, ctx.weather.muteT === 0);
g.play('sore-hujan');
g.hide();
check('suara kecil (< 3 m) tertutup hujan: tisu, cakar, remote', ['tissue', 'scratchSofa', 'remote'].every((t) => isNoiseMasked(ctx, { radius: MISCHIEF[t].NOISE_RADIUS })));
check('suara ≥ 3 m tetap terdengar: gelas, pot', ['glass', 'pot'].every((t) => !isNoiseMasked(ctx, { radius: MISCHIEF[t].NOISE_RADIUS })));
standOwner(0, 2.5, 0, 'routine');
o.activity = 'window';
ownerHearNoise(ctx, { x: 0, z: 3.0, radius: MISCHIEF.remote.NOISE_RADIUS, source: 'mischief-remote' });
check('remote (2,4 m) di dekat pemilik tidak terdengar saat hujan', o.meter === 0);
g.run(1);
check('kilat terjadi lagi secara berkala', (() => {
  g.hide();
  o.away = true;
  const n0 = ctx.weather.flashes;
  g.run(46);
  return ctx.weather.flashes > n0;
})());

section('jejak kaki basah');
g.play('sore-hujan');
o.away = true;
const P = W.PUDDLE;
g.park(P.x, 0, P.z);
g.step();
check('menginjak genangan → basah 15 dtk', ctx.footprints.wetT > W.FOOTPRINT.WET_TIME - 0.1);
ctx.camRig.yaw = -Math.PI / 2; // maju = +X
g.hold({ forward: true });
g.run(0.6);
g.hold({});
const prints = ctx.footprints.prints.length;
check('berjalan meninggalkan jejak (tiap ±0,17 m)', prints >= 6, `${prints} jejak`);
check('jejak di lantai: tanpa Chaos', ctx.state.chaos === 0);
// Ke atas dudukan sofa (perabot) sambil basah
g.park(2.0, 0.45, 1.6);
ctx.footprints.last = { x: 2.0, z: 1.6 };
ctx.footprints.wetT = W.FOOTPRINT.WET_TIME;
ctx.camRig.yaw = -Math.PI / 2;
g.hold({ forward: true, sneak: true });
g.run(0.5);
g.hold({});
check(`jejak di sofa: +${MISCHIEF.wetPaws.CHAOS} Chaos sekali per perabot`, ctx.state.chaos === MISCHIEF.wetPaws.CHAOS, `${ctx.state.chaos}`);
g.park(2.2, 0.45, 1.6);
ctx.footprints.wetT = W.FOOTPRINT.WET_TIME;
g.hold({ forward: true, sneak: true });
g.run(0.5);
g.hold({});
check('sofa yang sama tidak memberi Chaos lagi', ctx.state.chaos === MISCHIEF.wetPaws.CHAOS);
check(`5 perabot (maks. +${5 * MISCHIEF.wetPaws.CHAOS}): sofa, kasur, meja kopi, meja makan, meja kerja`, W.FOOTPRINT.FURNITURE.join() === 'sofa,bed,coffeeTable,diningTable,workDesk');
// Pemilik melihat jejak segar
g.play('sore-hujan');
o.away = true;
g.park(P.x, 0, P.z);
g.step();
ctx.camRig.yaw = Math.PI; // maju = +Z (tetap di sisi barat yang tidak gelap)
g.park(-5.4, 0, 1.3);
ctx.footprints.last = { x: -5.4, z: 1.3 };
ctx.footprints.wetT = W.FOOTPRINT.WET_TIME;
ctx.camRig.yaw = -Math.PI / 2;
g.hold({ forward: true });
g.run(0.5);
g.hold({});
g.hide();
const newest = ctx.footprints.prints.at(-1);
// pemilik berdiri di ruang tamu menatap ke arah jejak (CURIGA, bukan kegiatan yang membuatnya berbalik)
standOwner(newest.x, newest.z + 2.0, Math.PI, 'curious');
o.attention = { x: newest.x, z: newest.z + 0.5 };
o.meter = 0;
g.run(0.5, () => o.state === 'investigate');
check(`melihat jejak segar: curiga +${W.FOOTPRINT.SUSPICION} & menyelidiki ke jejak terbaru`, o.state === 'investigate' && Math.abs(o.meter - W.FOOTPRINT.SUSPICION) < 1 && Math.hypot(o.attention.x - newest.x, o.attention.z - newest.z) < 0.01, `${o.state} ${o.meter.toFixed(1)}`);
const meterAfter = o.meter;
standOwner(newest.x, newest.z + 2.0, Math.PI, 'curious');
o.attention = { x: newest.x, z: newest.z + 0.5 };
o.meter = 0;
g.run(0.5);
check('jejak yang sama hanya memicu sekali', o.state === 'curious' && o.meter === 0);
g.run(W.FOOTPRINT.FADE_TIME + 1);
check(`jejak memudar dalam ${W.FOOTPRINT.FADE_TIME} dtk`, ctx.footprints.prints.length === 0);

section('jendela bocor & teh (pemilik)');
check('"Membuat teh" menggantikan "ambil minum"', (() => {
  g.play('sore-hujan');
  const ids = OWNER_ROUTINE.ACTIVITIES.map((a) => a.id);
  return ids.includes('tea') && !ids.includes('drink');
})());
g.play('sore-hujan', { seedValue: 1314 });
ctx.state.timeLeft = 1e6;
g.hide();
const acts = new Set();
let fixedAt = -1;
g.run(900, () => {
  acts.add(o.activity);
  if (fixedAt < 0 && ctx.weather.windowFixed) fixedAt = ctx.time;
  return fixedAt >= 0 && g.heard('kettle').length >= 1;
});
check(`jendela ditutup sebagai kegiatan pertama setelah detik ${W.WINDOW_FIX_AFTER}`, fixedAt >= W.WINDOW_FIX_AFTER && acts.has('closeWindow') && g.heard('windowClose').length >= 1, fixedAt.toFixed(1));
g.run(0.2);
check(`ember muncul, genangan mengecil ke ${W.PUDDLE.FIXED_RADIUS} m`, ctx.weather.rain.bucket.visible && ctx.weather.puddleRadius === W.PUDDLE.FIXED_RADIUS);
check('membuat teh: bunyi ceret di dapur', acts.has('tea') && g.heard('kettle').length >= 1);

finish();
