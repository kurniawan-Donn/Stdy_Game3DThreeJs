// Dipakai lewat `node --import ./tests/support/register.mjs <file uji>`:
// pasang resolver 'three', stub DOM/browser, dan acak ber-seed sebelum
// modul game dimuat.
import { register } from 'node:module';
import './dom.mjs';
import './random.mjs';

register('./hooks.mjs', import.meta.url);
