// Kelompok "level5-tamu": Level 5 Kedatangan Tamu (GDD §4 Level 5):
// pembuka & penutup, mengobrol di meja makan, ke dapur bersama, tamu ke
// toilet, AI tamu ("Pus, pus!", mendekat, mengelus + camilan, menyerah,
// mengadu, dipancing meong, tidak menangkap), 4 kenakalan tamu.
import { check, knownFail, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { MISCHIEF, SUSPICION as S, STAMINA } from '../js/config.js';
import { LEVELS } from '../js/levels/index.js';
import { scoreMischief } from '../js/systems/chaos.js';
import * as THREE from 'three';
import { startCatAction } from '../js/entities/cat.js';

const g = await createGame({ seedValue: 1515 });
const { ctx } = g;
const o = ctx.owner;
const cat = ctx.cat;
const guest = ctx.guest;
const L5 = LEVELS[g.levelIndex('kedatangan-tamu')];
const G = L5.GUEST;
const near = (p, q, d = 0.2) => Math.hypot(p.x - q.x, p.z - q.z) < d;

// Level 5 dengan pembuka dilewati: keduanya duduk mengobrol
function seated(seedValue) {
  g.play('kedatangan-tamu', seedValue !== undefined ? { seedValue } : {});
  g.hide();
  g.press('skip');
  g.run(0.2);
}

section('pembuka (GDD Level 5)');
g.play('kedatangan-tamu');
g.hide();
check('banner "Tamu datang!", pintu depan tertutup', ctx.visit.phase === 'intro' && __els['visit-banner'].classList.contains('active') && ctx.frontDoor.angle === 0);
g.run(G.BELL_AT + 0.1);
check('bel pintu berbunyi', g.heard('doorbell').length === 1);
g.run(G.GUEST_ENTER_AT - G.BELL_AT);
check('pemilik membuka pintu depan, tamu masuk', ctx.frontDoor.target > 0 && g.heard('frontDoor').length >= 1 && (guest.state === 'enter' || guest.state === 'toSeat'));
check('kucing sudah bisa bergerak selama pembuka', (() => {
  g.park(-3, 0, 2);
  ctx.camRig.yaw = 0;
  const p = cat.mesh.position.clone();
  g.hold({ forward: true });
  g.run(0.3);
  g.hold({});
  const moved = cat.mesh.position.distanceTo(p) > 0.2;
  g.hide();
  return moved;
})());
g.run(G.INTRO_DURATION + 8, () => ctx.visit.phase === 'chat' && guest.state === 'seated');
check(`±${G.INTRO_DURATION} dtk: pembuka selesai, banner hilang, pintu tertutup`, ctx.visit.phase === 'chat' && !__els['visit-banner'].classList.contains('active') && ctx.frontDoor.target === 0);
g.run(10, () => o.activity === 'chat' && o.phase === 'do');
check('mengobrol: pemilik di (4,85; 1,93) menghadap selatan, tamu di (4,85; 3,67) menghadap utara', near(o.mesh.position, G.OWNER_SEAT) && near(guest.mesh.position, G.GUEST_SEAT) && guest.state === 'seated');
seated();
check('Enter = lewati pembuka: langsung duduk, pintu tertutup', ctx.visit.phase === 'chat' && guest.state === 'seated' && near(guest.mesh.position, G.GUEST_SEAT) && ctx.frontDoor.angle === 0);

section('jadwal berdua');
seated(1516);
ctx.state.invulnerableTimer = 1e6;
const drawn = [];
let prevIn = o.glanceIn;
const kStart = [];
let wasKitchen = false;
let toiletAt = -1;
let toiletT = 0;
let openWhileGuestIn = 0;
g.run(250, () => {
  if (o.activity === 'chat' && o.glanceIn > prevIn + 0.5) drawn.push(o.glanceIn);
  prevIn = o.glanceIn;
  const k = ctx.visit.phase === 'kitchen';
  if (k && !wasKitchen) kStart.push(ctx.time);
  wasKitchen = k;
  if (guest.inToilet) {
    if (toiletAt < 0) toiletAt = ctx.time;
    toiletT += 1 / 60;
    if (ctx.door.collider.topHeight === 0) openWhileGuestIn++;
  }
  return false;
});
check(`saat mengobrol pemilik menoleh tiap ${G.CHAT_GLANCE_INTERVAL.join('–')} dtk`, drawn.length >= 1 && drawn.every((v) => v >= 20 && v <= 30), drawn.map((v) => v.toFixed(1)).join(', '));
// Jadwal: pertama di detik ±70; berikutnya ≥ 70 dtk kemudian, tertunda bila
// salah satu sedang sibuk (mis. tamu di toilet)
check(`ke dapur bersama tiap ±${G.KITCHEN_EVERY} dtk (tertunda jika tamu di toilet)`, kStart.length >= 2 && Math.abs(kStart[0] - G.KITCHEN_EVERY) < 3 && kStart.every((t, i) => i === 0 || t - kStart[i - 1] >= G.KITCHEN_EVERY), kStart.map((t) => t.toFixed(0)).join(', '));
check(`tamu ke toilet sekali di detik ${G.TOILET_WINDOW.join('–')} selama ${G.TOILET_DURATION} dtk, pintu tertutup`, toiletAt >= G.TOILET_WINDOW[0] - 1 && toiletAt <= G.TOILET_WINDOW[1] + 25 && Math.abs(toiletT - G.TOILET_DURATION) < 1 && openWhileGuestIn < 40, `${toiletAt.toFixed(0)} dtk, ${toiletT.toFixed(1)} dtk, pintu menutup dalam ${(openWhileGuestIn / 60).toFixed(2)} dtk`);

section('AI tamu: "Pus, pus!" & mengelus');
seated();
o.away = false;
// kucing di belakang pemilik, di depan tamu
const spot = { x: 3.9, z: 1.0 };
g.park(spot.x, 0, spot.z);
const m0 = o.meter;
g.run(0.5, () => guest.state === 'approach');
check('tamu melihat kucing → "Pus, pus!" (balon teks + suara), mendekat', guest.state === 'approach' && g.heard('pusPus').length === 1 && g.floated('speech').some((f) => f.text.includes('Pus')));
check('panggilan = suara 4 m: pemilik menoleh ke tamu tanpa curiga', g.noises.some((n) => n.source === 'guestCall' && n.radius === G.CALL_RADIUS) && o.meter <= m0 + 0.01);
const gp0 = guest.mesh.position.clone();
g.run(0.5);
const gv = guest.mesh.position.distanceTo(gp0) / 0.5;
check(`mendekat ${G.APPROACH_SPEED} m/s`, Math.abs(gv - G.APPROACH_SPEED) < 0.15, gv.toFixed(2));
ctx.stamina.value = 20;
g.run(8, () => guest.state === 'pet');
check('sampai & kucing diam → mengelus (kucing terkunci)', guest.state === 'pet' && cat.action && cat.action.type === 'petted');
g.run(0.5);
check('pemilik tidak curiga pada kucing yang dielus', !o.seen || o.sense.ignoredPetted);
g.run(G.PET_DURATION + 0.5);
check(`setelah ${G.PET_DURATION} dtk: dengkur, hati, camilan ikan (stamina +${G.PET_STAMINA})`, g.heard('purr').length >= 1 && g.floated('heart').length >= 1 && g.heard('fishTreat').length === 1 && ctx.stamina.value >= 20 + G.PET_STAMINA - 1);
check(`jeda ${G.PET_COOLDOWN} dtk sebelum mendekat lagi`, guest.petCooldown > G.PET_COOLDOWN - 2);

section('AI tamu: menyerah, meong, tidak menangkap');
seated();
g.park(spot.x, 0, spot.z);
g.run(0.5, () => guest.state === 'approach');
g.hide();
g.run(G.GIVE_UP_UNSEEN + 1.5, () => guest.state !== 'approach');
check(`kucing tak terlihat ${G.GIVE_UP_UNSEEN} dtk → menyerah, jeda ${G.CALL_COOLDOWN} dtk`, guest.state !== 'approach' && guest.petCooldown > G.CALL_COOLDOWN - 3);
seated();
g.park(3.0, 0, 4.6); // di belakang tamu (tamu menghadap utara), tak terlihat
g.clearLogs();
guest.petCooldown = 30; // jeda memanggil tidak berlaku untuk meong
g.press('meow');
g.run(0.3);
check(`meong ≤ ${G.MEOW_LURE_RADIUS} m memancing tamu mendekat tanpa jeda ("Pus?")`, guest.state === 'approach' && !!guest.lure && g.floated('speech').some((f) => f.text.includes('Pus')));
check('tamu tidak pernah menangkap kucing', (() => {
  seated();
  g.park(spot.x, 0, spot.z);
  ctx.state.invulnerableTimer = 0;
  o.away = true; // hanya tamu
  g.run(10);
  return !ctx.capture.active && ctx.state.lives === 3;
})());

section('AI tamu: mengadu');
seated();
o.away = false;
g.park(spot.x, 0, spot.z);
g.run(0.3);
startCatAction(cat, { type: 'tissue', duration: 1.0, pose: () => {} }); // sedang berbuat nakal di depan tamu
guest.reportCooldown = 0;
guest.state = 'seated';
g.run(0.2, () => o.state === 'investigate');
check(`tamu melihat kenakalan → tertawa "Kucingmu nakal!", curiga pemilik → ${G.REPORT_SUSPICION} & menyelidiki`, g.floated('speech').some((f) => f.text.includes('nakal')) && g.heard('guestLaugh').length >= 1 && o.meter >= G.REPORT_SUSPICION - 0.5 && o.meter < S.MAX && o.state === 'investigate');
g.run(1);

section('kenakalan tamu (GDD Level 5)');
check('nilai: kue 70 (0,5 m), tas 45 senyap, cangkir 45 (4 m), kursi 20 tanpa combo', MISCHIEF.cake.CHAOS === 70 && MISCHIEF.cake.NOISE_RADIUS === 0.5 && MISCHIEF.guestBag.CHAOS === 45 && MISCHIEF.guestBag.NOISE_RADIUS === 0 && MISCHIEF.teacup.CHAOS === 45 && MISCHIEF.teacup.NOISE_RADIUS === 4 && MISCHIEF.guestChair.CHAOS === 20);
function doItem(label, { hold = false, setup } = {}) {
  seated();
  o.away = true;
  guest.state = 'kitchen'; // tidak ada yang menatap meja
  guest.mesh.position.set(4.1, 0, -3.6);
  if (setup) setup();
  const it = ctx.interaction.items.find((i) => i.label === label && (!i.isEnabled || i.isEnabled(ctx)));
  if (!it) return { ok: false, gained: 0 };
  g.park(it.position.x + 0.05, it.surfaceY ?? 0, it.position.z);
  cat.mesh.position.y = it.surfaceY ?? 0;
  g.step();
  const cur = ctx.interaction.current === it;
  const c0 = ctx.state.chaos;
  if (hold) {
    ctx.input.keys.KeyE = true;
    g.run(1.0);
    ctx.input.keys.KeyE = false;
  } else g.press('interact');
  g.run(6, () => ctx.state.chaos > c0 && !cat.action);
  return { ok: cur, gained: ctx.state.chaos - c0 };
}
const cake = doItem('Curi kue');
check('curi kue dari atas meja makan: +70', cake.ok && cake.gained === 70, `${cake.gained}`);
const cup = doItem('Dorong cangkir teh');
check('jatuhkan cangkir teh: +45, pecah', cup.ok && cup.gained === 45 && g.heard('shatter').length >= 1, `${cup.gained}`);
const bag = doItem('Tahan E: Tidur di tas', { hold: true });
check('tidur di tas tamu (tahan E): +45', bag.ok && bag.gained === 45, `${bag.gained}`);
const chair = doItem('Rebut kursi tamu', {
  setup: () => {
    guest.state = 'toilet';
    guest.inToilet = true;
    guest.mesh.position.set(-1.5, 0, -3.0);
  }
});
check('rebut kursi tamu saat ia di toilet: +20', chair.ok && chair.gained === 20, `${chair.gained}`);
ctx.state.lastMischiefTime = ctx.time; // kenakalan lain baru saja terjadi
const c1 = scoreMischief(ctx, 'guestChair', new THREE.Vector3(4.85, 0.45, 3.67));
knownFail(
  'merebut kursi tamu tanpa bonus combo (tetap 20)',
  c1 === 20,
  `GDD Level 5: "Merebut kursi tamu … 20 Chaos (tanpa combo)". MISCHIEF.guestChair tidak punya NO_COMBO, jadi dalam combo menjadi ${c1}.`
);
// Tamu kembali: kursinya diduduki kucing
guest.inToilet = false;
guest.state = 'toSeat';
o.away = false;
g.park(G.GUEST_SEAT.x, 0.45, G.GUEST_SEAT.z);
g.run(25, () => guest.state === 'waitSeat');
check('tamu kembali: "Hei, itu kursiku!", menunggu sampai kucing pergi', guest.state === 'waitSeat' && g.floated('speech').some((f) => f.text.includes('kursiku')));
check('pemilik tidak curiga pada kucing di kursi tamu', !o.seen || o.sense.ignoredChair);
g.park(3.0, 0, 3.0);
g.run(1);
check('kucing pergi → tamu duduk lagi', guest.state === 'seated');

section('penutup');
seated();
ctx.state.timeLeft = 0.5;
g.run(1);
check('waktu habis → tamu pamit (kontrol dikunci, belum layar hasil)', ctx.visit.phase === 'outro' && !ctx.state.isGameOver);
g.run(G.OUTRO_DURATION + 0.5);
check(`setelah ${G.OUTRO_DURATION} dtk: pintu terbuka, layar hasil "Tamu pamit pulang!"`, ctx.state.isGameOver && ctx.frontDoor.target > 0 && g.results && g.results.reason === 'Tamu pamit pulang!');

finish();
