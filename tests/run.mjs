// Runner uji: `npm test` (semua) atau `npm test -- gerak kamera` (kelompok
// yang namanya mengandung kata itu). Tiap file tests/*.test.mjs = satu
// kelompok, dijalankan di proses Node sendiri (config yang ditimpa level
// tidak bocor antar kelompok). Ringkasan: lolos / gagal / diketahui gagal
// per kelompok, durasi, dan penanda kelompok paling lambat.
//
//   --verbose   tampilkan seluruh keluaran tiap kelompok
//   --jobs=N    jalankan N kelompok bersamaan (bawaan: 1, urut & stabil)
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const jobsArg = args.find((a) => a.startsWith('--jobs='));
const jobs = jobsArg ? Math.max(1, Number(jobsArg.split('=')[1]) || 1) : 1;
const filters = args.filter((a) => !a.startsWith('--'));

const SLOW_SECONDS = 60; // kelompok di atas ini ditandai lambat

const files = readdirSync(here)
  .filter((f) => f.endsWith('.test.mjs'))
  .sort()
  .filter((f) => !filters.length || filters.some((w) => f.includes(w)));

if (!files.length) {
  console.error('Tidak ada file uji yang cocok.');
  process.exit(1);
}

function runGroup(file) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, ['--import', './tests/support/register.mjs', path.join('tests', file)], {
      cwd: root,
      env: { ...process.env, NODE_NO_WARNINGS: '1' }
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => {
      const secs = (Date.now() - t0) / 1000;
      const line = out.split('\n').find((l) => l.startsWith('@@SUMMARY '));
      let summary = null;
      try {
        summary = line ? JSON.parse(line.slice(10)) : null;
      } catch (e) {
        summary = null;
      }
      resolve({ file, name: file.replace('.test.mjs', ''), code, secs, summary, out });
    });
  });
}

const t0 = Date.now();
const results = [];
const queue = [...files];
async function worker() {
  while (queue.length) {
    const f = queue.shift();
    const r = await runGroup(f);
    results.push(r);
    const s = r.summary;
    const status = !s ? 'ERROR' : s.fail ? 'GAGAL' : 'lolos';
    console.log(`${status.padEnd(6)} ${r.name.padEnd(18)} ${s ? `${s.pass} lolos` : ''}${s && s.fail ? `, ${s.fail} gagal` : ''}${s && s.known ? `, ${s.known} diketahui gagal` : ''}  (${r.secs.toFixed(1)} dtk)`);
    if (verbose || !s) console.log(r.out.replace(/^@@SUMMARY .*$/m, '').trimEnd());
  }
}
await Promise.all(Array.from({ length: Math.min(jobs, files.length) }, worker));
results.sort((a, b) => a.file.localeCompare(b.file));

// --- Ringkasan ---
const slowest = results.reduce((m, r) => (r.secs > m.secs ? r : m), results[0]);
const tot = { pass: 0, fail: 0, known: 0, knownFixed: 0, errors: 0 };
console.log('\n=== Ringkasan uji ===');
console.log('Kelompok           Lolos  Gagal  Dik.gagal  Durasi');
for (const r of results) {
  const s = r.summary || { pass: 0, fail: 0, known: 0, knownFixed: 0 };
  if (!r.summary) tot.errors++;
  tot.pass += s.pass;
  tot.fail += s.fail;
  tot.known += s.known;
  tot.knownFixed += s.knownFixed;
  const mark = r === slowest && results.length > 1 ? '  ← paling lambat' : '';
  const slow = r.secs > SLOW_SECONDS ? `  ⚠ lambat (> ${SLOW_SECONDS} dtk)` : '';
  const err = r.summary ? '' : '  ✖ ERROR (proses berhenti sebelum selesai)';
  console.log(`${r.name.padEnd(18)} ${String(s.pass).padStart(5)}  ${String(s.fail).padStart(5)}  ${String(s.known).padStart(9)}  ${r.secs.toFixed(1).padStart(5)} dtk${mark}${slow}${err}`);
}
console.log(`${'TOTAL'.padEnd(18)} ${String(tot.pass).padStart(5)}  ${String(tot.fail).padStart(5)}  ${String(tot.known).padStart(9)}  ${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} dtk`);

const failures = results.flatMap((r) => (r.summary ? r.summary.failures.map((f) => `${r.name}: ${f}`) : []));
if (failures.length) {
  console.log('\nGagal:');
  for (const f of failures) console.log('  ✖ ' + f);
}
const known = results.flatMap((r) => (r.summary ? r.summary.knownList.filter((k) => !k.fixed).map((k) => `${r.name}: ${k.name} — ${k.note}`) : []));
if (known.length) {
  console.log('\nDiketahui gagal (bug v1.0.0, dicatat di GDD → Pemeliharaan, menunggu keputusan):');
  for (const k of known) console.log('  ◌ ' + k);
}
const fixed = results.flatMap((r) => (r.summary ? r.summary.knownList.filter((k) => k.fixed).map((k) => `${r.name}: ${k.name}`) : []));
if (fixed.length) {
  console.log('\nSudah lolos padahal ditandai "diketahui gagal" (cabut penandanya):');
  for (const k of fixed) console.log('  ✔ ' + k);
}
const bad = tot.fail > 0 || tot.errors > 0;
console.log(bad ? '\nHASIL: GAGAL' : '\nHASIL: LOLOS');
process.exit(bad ? 1 : 0);
