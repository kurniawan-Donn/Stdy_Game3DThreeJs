// Resolver modul untuk uji: 'three' → build ES module (sama dengan importmap
// di index.html, three@0.128.0 dari devDependencies).
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const THREE_URL = pathToFileURL(path.join(path.dirname(require.resolve('three/package.json')), 'build', 'three.module.js')).href;

export async function resolve(spec, context, next) {
  if (spec === 'three') return { url: THREE_URL, shortCircuit: true };
  return next(spec, context);
}
