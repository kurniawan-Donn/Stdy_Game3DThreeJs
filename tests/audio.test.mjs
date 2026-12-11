// Kelompok "audio": Fase 9.1 — suara posisional, Web Audio tiruan (semua
// efek, loop, musik tanpa error), mixer 4 bus, suara kucing/pemilik,
// suasana (burung, tetesan, dengung robot), musik latar (lobi/tenang/
// kejar/speaker), bunyi UI & alur.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import * as C from '../js/config.js';
import * as AU from '../js/core/audio.js';
import * as SS from '../js/systems/soundscape.js';
import * as settingsMod from '../js/core/settings.js';
import * as saveMod from '../js/core/save.js';
import { LEVELS } from '../js/levels/index.js';
import { say } from '../js/entities/owner/cleaning.js';
import { endLevel } from '../js/systems/level.js';
import { startCapture } from '../js/systems/capture.js';

const g = await createGame({ seedValue: 1717 });
const { ctx } = g;
const cat = ctx.cat;
const o = ctx.owner;

section('posisional');
{
  const lis = { x: 0, z: 2, yaw: 0, room: AU.acousticZoneAt(0, 2) };
  const nearP = AU.spatialParams(lis, 1, 2);
  const mid = AU.spatialParams(lis, 0, 4.9);
  check(`≤ ${C.AUDIO_MIX.SPATIAL.NEAR} m volume penuh, makin jauh makin pelan`, nearP.gain === 1 && mid.gain < 1 && mid.gain > C.AUDIO_MIX.SPATIAL.FAR_GAIN && !nearP.muffled, mid.gain.toFixed(2));
  const lis2 = { x: -6.5, z: 4.5, yaw: 0, room: AU.acousticZoneAt(-6.5, 4.5) };
  const far = AU.spatialParams(lis2, 6.5, 4.5);
  check(`13 m: ${C.AUDIO_MIX.SPATIAL.FAR_GAIN}; ruang tamu–ruang makan satu ruang (tidak teredam)`, Math.abs(far.gain - C.AUDIO_MIX.SPATIAL.FAR_GAIN) < 1e-9 && !far.muffled);
  const other = AU.spatialParams(lis, 1, -3);
  check(`ruangan lain: ×${C.AUDIO_MIX.SPATIAL.OTHER_ROOM_GAIN} & teredam (lowpass)`, other.muffled && other.gain <= C.AUDIO_MIX.SPATIAL.OTHER_ROOM_GAIN + 1e-9);
  check('ruang terbuka: tamu, makan, dapur = satu zona; ruang kerja & kamar tidur terpisah', AU.acousticZoneAt(0, 2) === AU.acousticZoneAt(5, 2) && AU.acousticZoneAt(5, -3) === AU.acousticZoneAt(0, 2) && AU.acousticZoneAt(1, -3) !== AU.acousticZoneAt(0, 2) && AU.acousticZoneAt(-5, -3) === 'bedroom');
  const right = AU.spatialParams(lis, 1.5, 2);
  const left = AU.spatialParams(lis, -1.5, 2);
  const turned = AU.spatialParams({ ...lis, yaw: Math.PI }, 1.5, 2);
  check('pan kiri/kanan mengikuti arah kamera', right.pan > 0.3 && left.pan < -0.3 && turned.pan < -0.3);
}

section('Web Audio tiruan: audio.js asli tanpa error');
{
  let created = 0;
  let bad = 0;
  let oscStarts = 0;
  const param = () => {
    let v = 0;
    return {
      get value() { return v; },
      set value(x) { if (!Number.isFinite(x)) bad++; v = x; },
      setValueAtTime(x) { if (!Number.isFinite(x)) bad++; return this; },
      linearRampToValueAtTime() { return this; },
      exponentialRampToValueAtTime(x) { if (!(x > 0)) bad++; return this; },
      setTargetAtTime(x) { if (!Number.isFinite(x)) bad++; return this; },
      cancelScheduledValues() {}
    };
  };
  class N {
    constructor(kind) { created++; this.kind = kind; this.gain = param(); this.frequency = param(); this.Q = param(); this.pan = param(); }
    connect(n) { if (!n) throw new Error('connect(undefined) ' + this.kind); return n; }
    disconnect() {}
    start() { if (this.kind === 'osc') oscStarts++; }
    stop() {}
  }
  let ac = null;
  class MockCtx {
    constructor() { ac = this; this.currentTime = 0; this.state = 'running'; this.sampleRate = 8000; this.destination = new N('dest'); }
    createGain() { return new N('gain'); }
    createOscillator() { return new N('osc'); }
    createBiquadFilter() { return new N('filter'); }
    createStereoPanner() { return new N('pan'); }
    createBufferSource() { return new N('src'); }
    createBuffer(c, l) { return { getChannelData: () => new Float32Array(l) }; }
    resume() {}
  }
  window.AudioContext = MockCtx;
  const a = AU.createAudio();
  let err = null;
  try {
    a.ensure();
    a.setListener(0, 2, 0.3);
    for (const n of [...Object.keys(C.AUDIO.SFX), ...Object.keys(C.AUDIO.NOISE_SFX)]) {
      a.play(n);
      a.play(n, { x: 1, z: -3 });
    }
    a.playMeow();
    a.loop('robotHum', 0.7, { x: 2, z: 2 });
    a.loop('robotHum', 0);
    a.rain(0.5);
    a.rain(0);
    a.thunder();
    a.murmur(0.4);
    a.murmur(0);
    a.setMix({ sfx: 0.5, amb: 0.3, music: 0 });
  } catch (e) {
    err = e;
  }
  check(`${Object.keys(C.AUDIO.SFX).length + Object.keys(C.AUDIO.NOISE_SFX).length} efek (biasa & posisional), loop, hujan, guntur, gumaman, mixer`, !err && bad === 0, err ? err.message : `${created} node`);
  const runMusic = (levels, sec) => {
    const before = oscStarts;
    for (let i = 0; i < sec * 30; i++) {
      ac.currentTime += 1 / 30;
      a.setMusic(levels);
    }
    return oscStarts - before;
  };
  let merr = null;
  let r = {};
  try {
    r.lobby = runMusic({ lobby: 0.8 }, 8);
    r.chase = runMusic({ calm: 0.1, chase: 0.9 }, 8);
    r.sunday = runMusic({ sunday: 0.6 }, 8);
    runMusic({}, 4);
    r.silent = runMusic({}, 4);
  } catch (e) {
    merr = e;
  }
  check('musik: lobi, kejar, speaker menjadwalkan nada; diam = berhenti', !merr && r.lobby > 20 && r.chase > r.lobby && r.sunday > 5 && r.silent === 0 && bad === 0, merr ? merr.message : JSON.stringify(r));
  check('info() untuk F3', a.info().state === 'running' && Array.isArray(a.info().loops));
  delete window.AudioContext;
}

section('mixer & pengaturan');
{
  const d = saveMod.defaultSave();
  check('bawaan: Master 80%, Efek 100%, Suasana 80%, Musik 60%', d.settings.volume === 0.8 && d.settings.sfxVolume === 1 && d.settings.ambVolume === 0.8 && d.settings.musicVolume === 0.6);
  ctx.save.settings.volume = 0.3;
  ctx.save.settings.sfxVolume = 0.5;
  ctx.save.settings.ambVolume = 0.25;
  ctx.save.settings.musicVolume = 0.1;
  settingsMod.applySettings(ctx);
  check('applySettings: master & tiga bus', ctx.audio.volume === 0.3 && ctx.audio.mix.sfx === 0.5 && ctx.audio.mix.amb === 0.25 && ctx.audio.mix.music === 0.1);
  ctx.save = saveMod.defaultSave();
  settingsMod.applySettings(ctx);
}

section('suara kucing');
function stand() {
  g.play('senin-pagi');
  o.away = true;
  g.park(-2.5, 0, 4.2);
  ctx.camRig.yaw = 0;
  g.clearLogs();
}
stand();
g.hold({ forward: true });
g.run(1.2);
check('langkah jalan terdengar', g.heard('catStep').length >= 2);
stand();
g.hold({ forward: true, sneak: true });
g.run(1.2);
check('mengendap senyap', g.heard('catStep').length === 0 && g.heard('catStepRun').length === 0);
stand();
g.hold({ forward: true, run: true });
g.run(0.8);
check('lari: langkah lebih keras', g.heard('catStepRun').length >= 2);
stand();
g.hold({});
g.press('jump');
g.run(1);
check('lompat biasa + mendarat pelan', g.heard('jump').length === 1 && g.heard('land').length === 1 && g.heard('landHard').length === 0);
stand();
g.hold({ run: true });
g.press('jump');
g.hold({});
g.run(1.2);
check('lompat tinggi punya bunyi sendiri', g.heard('highJump').length === 1);
stand();
g.park(-2.5, 1.6, 4.2);
cat.isGrounded = false;
g.run(1);
check('jatuh dari tempat tinggi: mendarat keras', g.heard('landHard').length === 1);
stand();
g.park(2.0, 0, 1.15); // celah antara meja kopi & sofa (belum di kolong)
ctx.camRig.yaw = Math.PI;
g.hold({ forward: true, sneak: true });
g.run(0.9);
g.hold({});
check('masuk kolong: bunyi merunduk', g.heard('crawl').length === 1);

section('pemilik, tamu & gelembung teks');
g.play('senin-pagi');
g.hide();
g.clearLogs();
o.away = false;
o.asleep = false;
o.mesh.visible = true;
const p0 = o.mesh.position.clone();
for (let i = 0; i < 150; i++) {
  o.mesh.position.x += 0.02;
  SS.updateSoundscape(ctx, 1 / 60);
}
const walk = g.heard('ownerStep');
g.clearLogs();
for (let i = 0; i < 60; i++) {
  o.mesh.position.x -= 0.05;
  SS.updateSoundscape(ctx, 1 / 60);
}
const runSteps = g.heard('ownerRun');
o.mesh.position.copy(p0);
check(`langkah pemilik tiap ±${C.AUDIO_MIX.NPC_STRIDE.WALK} m, dengan posisi`, walk.length >= 3 && walk.length <= 5 && walk[0].pos && Number.isFinite(walk[0].pos.x), `${walk.length}`);
check('pemilik berlari: langkah lebih berat', runSteps.length >= 2);
check('pendengar audio = posisi kucing & arah kamera', ctx.audio.listener && Math.abs(ctx.audio.listener.x - cat.mesh.position.x) < 1e-9 && ctx.audio.listener.yaw === ctx.camRig.yaw);
g.clearLogs();
say(ctx, 'Hmm');
check('gelembung teks pemilik → gumaman di posisinya', g.heard('ownerMumble').length === 1 && !!g.heard('ownerMumble')[0].pos);

section('suasana');
g.play('deadline');
g.hide();
g.run(12);
check('level siang: kicau burung dari jendela (posisional)', g.heard('birdChirp').length >= 1 && !!g.heard('birdChirp')[0].pos);
g.play('sore-hujan');
g.hide();
g.run(3);
check('Level 3: tanpa burung, tetesan atap ke genangan', g.heard('birdChirp').length === 0 && g.heard('dripPuddle').length >= 2 && g.heard('drip').length === 0);
ctx.weather.rain.bucket.visible = true;
g.clearLogs();
g.run(2);
check('ember dipasang → tetesan ke ember', g.heard('drip').length >= 1 && g.heard('dripPuddle').length === 0);
g.play('malam-hari');
g.hide();
g.run(12);
check('Level 4 (malam): tanpa burung', g.heard('birdChirp').length === 0);
g.play('senin-pagi', { parkRobots: false });
g.hide();
ctx.obstacles[0].mesh.position.set(cat.mesh.position.x + 1, 0, cat.mesh.position.z);
SS.updateSoundscape(ctx, 1 / 60);
check('robot terdekat berdengung (loop posisional)', ctx.audio.loops.robotHum && ctx.audio.loops.robotHum.level > 0.5 && !!ctx.audio.loops.robotHum.pos);
for (const r of ctx.obstacles) r.mesh.position.set(6, 0, -4);
SS.updateSoundscape(ctx, 1 / 60);
check('robot jauh: dengung berhenti', ctx.audio.loops.robotHum.level === 0);

section('musik latar');
g.play('deadline');
ctx.flow.state = 'lobby';
const lob = SS.musicLevels(ctx, 1 / 60);
ctx.flow.state = 'playing';
const calm = SS.musicLevels(ctx, 1 / 60);
check('lobi: musik lobi; saat main: musik tenang', lob.lobby > 0 && !lob.calm && calm.calm === C.MUSIC_BG.CALM_LEVEL && !calm.chase);
o.state = 'chase';
const ch = SS.musicLevels(ctx, 1 / 60);
o.state = 'routine';
const a1 = SS.musicLevels(ctx, 1.0);
const a3 = SS.musicLevels(ctx, 1.5);
check(`pemilik MENGEJAR: lapisan tegang, musik tenang diredam; bertahan ${C.MUSIC_BG.CHASE_HOLD} dtk`, ch.chase > 0 && ch.calm < calm.calm && a1.chase > 0 && a3.chase === 0 && a3.calm === calm.calm);
ctx.flow.state = 'paused';
const pa = SS.musicLevels(ctx, 1 / 60);
ctx.flow.state = 'playing';
check('pause: lebih pelan', pa.calm < calm.calm && pa.calm > 0);
g.play('malam-hari');
check('Level 4 paling sunyi (0,2), Level 3 0,3', SS.musicLevels(ctx, 1 / 60).calm === 0.2 && LEVELS[g.levelIndex('sore-hujan')].MUSIC_CALM === 0.3);
g.play('minggu-bersih');
const bon = SS.musicLevels(ctx, 1 / 60);
check('Bonus: speaker menggantikan musik tenang', bon.sunday > 0 && bon.calm === 0);

section('UI & alur');
g.play('deadline');
g.hide();
ctx.state.timeLeft = 4.5;
g.run(2);
check('detik terakhir: tik; 3 detik terakhir tik lebih tinggi', g.heard('timerTick').length >= 1 && g.heard('timerTickFinal').length >= 1);
g.play('senin-pagi');
ctx.state.chaos = 650;
endLevel(ctx, 'timeUp');
check('menang: jingle + 3 bintang satu per satu', g.heard('win').length === 1 && g.heard('stars3').length === 1 && C.AUDIO.SFX.stars3[2][5] > C.AUDIO.SFX.stars3[1][5]);
g.play('senin-pagi');
g.park(o.mesh.position.x + 0.7, 0, o.mesh.position.z + 0.7);
startCapture(ctx);
g.run(5, () => !ctx.capture.active);
check('tertangkap: dentum; muncul lagi: bunyi respawn', g.heard('caught').length === 1 && g.heard('respawn').length === 1);
check('mulai level berbunyi (playLevel)', C.AUDIO.SFX.levelStart && C.AUDIO.SFX.pause && C.AUDIO.SFX.resume && C.AUDIO.SFX.uiClick && C.AUDIO.SFX.buy && C.AUDIO.SFX.equip);

finish();
