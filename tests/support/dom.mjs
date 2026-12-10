// Stub DOM & browser minimal untuk menjalankan modul game di Node.
// Cukup untuk modul UI (hud, menu, pengaturan) yang membuat/mengubah elemen;
// tidak ada layout atau render. Elemen menurut id dibuat saat pertama diminta
// dan bisa diperiksa uji lewat globalThis.__els[id].

function classList() {
  const set = new Set();
  return {
    _s: set,
    add: (...c) => c.forEach((x) => set.add(x)),
    remove: (...c) => c.forEach((x) => set.delete(x)),
    toggle(c, v) {
      const on = v === undefined ? !set.has(c) : !!v;
      if (on) set.add(c);
      else set.delete(c);
      return on;
    },
    contains: (c) => set.has(c),
    get value() {
      return [...set].join(' ');
    }
  };
}

export function makeElement(tag = 'div') {
  const listeners = {};
  const el = {
    tagName: String(tag).toUpperCase(),
    style: {
      setProperty(k, v) {
        this[k] = v;
      },
      getPropertyValue(k) {
        return this[k];
      }
    },
    dataset: {},
    attributes: {},
    children: [],
    parentElement: null,
    textContent: '',
    _innerHTML: '',
    value: '',
    checked: false,
    disabled: false,
    title: '',
    classList: classList(),
    get className() {
      return this.classList.value;
    },
    set className(v) {
      this.classList._s.clear();
      for (const c of String(v).split(/\s+/)) if (c) this.classList._s.add(c);
    },
    get innerHTML() {
      return this._innerHTML;
    },
    set innerHTML(v) {
      this._innerHTML = v;
      if (v === '') this.children.length = 0;
    },
    appendChild(c) {
      this.children.push(c);
      c.parentElement = el;
      return c;
    },
    removeChild(c) {
      const i = this.children.indexOf(c);
      if (i >= 0) this.children.splice(i, 1);
      return c;
    },
    remove() {
      if (el.parentElement) el.parentElement.removeChild(el);
    },
    setAttribute(k, v) {
      this.attributes[k] = String(v);
    },
    getAttribute(k) {
      return this.attributes[k] ?? null;
    },
    querySelector() {
      const c = makeElement();
      c.parentElement = makeElement();
      return c;
    },
    querySelectorAll() {
      return [];
    },
    closest() {
      return null;
    },
    contains(x) {
      return x === el || el.children.includes(x);
    },
    cloneNode() {
      return makeElement(tag);
    },
    addEventListener(t, fn) {
      (listeners[t] ||= []).push(fn);
    },
    removeEventListener() {},
    dispatch(t, ev = {}) {
      for (const fn of listeners[t] || []) fn({ target: el, preventDefault() {}, stopPropagation() {}, ...ev });
    },
    click() {
      el.dispatch('click');
    },
    getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }),
    get offsetWidth() {
      return 0;
    },
    getContext() {
      return new Proxy(
        {},
        {
          get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })),
          set: (t, k, v) => {
            t[k] = v;
            return true;
          }
        }
      );
    },
    width: 0,
    height: 0
  };
  return el;
}

const els = {};
globalThis.__els = els;
const body = makeElement('body');

const store = {};
export const localStorageStub = {
  getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
  setItem: (k, v) => {
    store[k] = String(v);
  },
  removeItem: (k) => {
    delete store[k];
  },
  clear: () => {
    for (const k of Object.keys(store)) delete store[k];
  }
};

globalThis.document = {
  body,
  documentElement: makeElement('html'),
  hidden: false,
  getElementById: (id) => (els[id] ||= makeElement()),
  createElement: (tag) => makeElement(tag),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
  removeEventListener() {},
  pointerLockElement: null,
  exitPointerLock() {}
};

const winListeners = {};
globalThis.window = {
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 1,
  location: { search: '' },
  localStorage: localStorageStub,
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  addEventListener(t, fn) {
    (winListeners[t] ||= []).push(fn);
  },
  removeEventListener() {},
  __listeners: winListeners
};
if (typeof globalThis.navigator === 'undefined' || !('maxTouchPoints' in globalThis.navigator)) {
  try {
    Object.defineProperty(globalThis, 'navigator', { value: { maxTouchPoints: 0, userAgent: 'node' }, configurable: true });
  } catch (e) {
    // Node ≥21 punya navigator bawaan (tanpa maxTouchPoints = 0 → bukan layar sentuh)
  }
}
globalThis.requestAnimationFrame = () => 0;
globalThis.screen = { orientation: null };
