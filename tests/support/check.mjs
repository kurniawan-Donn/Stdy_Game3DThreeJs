// API uji sederhana (tanpa framework):
//   check(nama, kondisi, info?)          uji biasa
//   knownFail(nama, kondisi, catatan)    bug v1.0.0 yang sudah dicatat (GDD →
//                                        Pemeliharaan) dan menunggu keputusan:
//                                        tidak menggagalkan npm test, tetapi
//                                        tampil di baris terpisah. Jika ternyata
//                                        lolos, ditandai "sudah lolos" agar
//                                        penandanya dicabut.
//   section(judul)                       subjudul di keluaran
//   finish()                             tulis ringkasan untuk runner (wajib di akhir)
// Runner (tests/run.mjs) membaca baris "@@SUMMARY {json}".

const results = { pass: 0, fail: 0, known: 0, knownFixed: 0, failures: [], knownList: [] };
let current = '';

export function section(title) {
  current = title;
  console.log(`\n— ${title}`);
}

export function check(name, ok, info = '') {
  const label = current ? `${current} › ${name}` : name;
  if (ok) {
    results.pass++;
    console.log(`PASS ${label}${info !== '' ? `  [${info}]` : ''}`);
  } else {
    results.fail++;
    results.failures.push(`${label}${info !== '' ? `  [${info}]` : ''}`);
    console.log(`FAIL ${label}${info !== '' ? `  [${info}]` : ''}`);
  }
  return !!ok;
}

export function knownFail(name, ok, note) {
  const label = current ? `${current} › ${name}` : name;
  if (ok) {
    results.knownFixed++;
    results.knownList.push({ name: label, note, fixed: true });
    console.log(`FIXED ${label}  (diketahui gagal, sekarang lolos: cabut penandanya)`);
  } else {
    results.known++;
    results.knownList.push({ name: label, note, fixed: false });
    console.log(`KNOWN ${label}  — ${note}`);
  }
}

export function finish() {
  console.log('@@SUMMARY ' + JSON.stringify(results));
  if (results.fail > 0) process.exitCode = 1;
}

// Bantu: jarak datar
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const near = (a, b, d = 0.05) => dist2(a, b) < d;
