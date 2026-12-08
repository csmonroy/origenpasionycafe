const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../hero-motion.js'), 'utf8');
const svg = fs.readFileSync(path.join(__dirname, '../img/v60-origen.svg'), 'utf8');
const classes = new Set([...svg.matchAll(/\bclass="([^"]+)"/g)].flatMap(match => match[1].split(/\s+/)));

function setup({ touch = false, reduced = false, business = false, legacyMedia = false, observer = true, webAnimations = true } = {}) {
  const parts = new Map();
  const animations = [];
  const frames = new Map();
  let frameId = 0;
  let intersection;

  function element(selector) {
    if (parts.has(selector)) return parts.get(selector);
    const part = Object.assign(new EventTarget(), {
      style: { removeProperty(name) { delete this[name]; } },
      setAttribute(name, value) { this[name] = value; },
      animate() {
        const animation = { selector, playState: 'running', cancel() { this.playState = 'idle'; } };
        animations.push(animation);
        return animation;
      }
    });
    if (!webAnimations) delete part.animate;
    parts.set(selector, part);
    return part;
  }

  const frame = element('.frame');
  const frameClasses = new Set();
  frame.classList = {
    add(name) { frameClasses.add(name); },
    remove(name) { frameClasses.delete(name); }
  };
  const rect = { left: 0, top: 0, width: 620, height: 510, right: 620, bottom: 510 };
  frame.getBoundingClientRect = () => rect;
  frame.closest = () => business ? null : ritual;
  frame.firstElementChild = element('photo');
  frame.querySelector = selector => classes.has(selector.slice(1)) ? element(selector) : null;
  frame.querySelectorAll = selector => frame.querySelector(selector) ? [element(selector)] : [];
  const ritual = { querySelector: () => list, querySelectorAll: () => [element('coffeePanel'), element('tastingPanel')] };
  const list = Object.assign(element('tabs'), { querySelectorAll: () => [element('coffeeTab'), element('tastingTab')] });
  const document = Object.assign(new EventTarget(), {
    hidden: false, documentElement: { lang: 'es' }, createElement: () => element('setting'),
    querySelector: selector => selector === '.footer-preferences' ? null : frame
  });
  class IntersectionObserver {
    constructor(callback) { intersection = callback; }
    observe() {}
  }
  const media = Object.assign(new EventTarget(), { matches: reduced });
  if (legacyMedia) {
    media.addListener = listener => EventTarget.prototype.addEventListener.call(media, 'change', listener);
    media.addEventListener = undefined;
  }
  const window = Object.assign(new EventTarget(), { matchMedia: () => media });
  if (observer) window.IntersectionObserver = IntersectionObserver;
  vm.runInNewContext(source, {
    document, window, IntersectionObserver, sessionStorage: { getItem: () => null },
    requestAnimationFrame(callback) { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame(id) { frames.delete(id); }
  });

  return {
    element,
    systemMotion(value) { media.matches = value; media.dispatchEvent(new Event('change')); },
    intersect(ratio) { intersection([{ isIntersecting: ratio > 0, intersectionRatio: ratio }]); },
    pointer(type, x, y) {
      frame.dispatchEvent(Object.assign(new Event(type), {
        pointerType: touch ? 'touch' : 'mouse', isPrimary: true, clientX: x, clientY: y
      }));
      for (const [id, callback] of [...frames]) {
        frames.delete(id);
        callback();
      }
    },
    pours() { return animations.filter(animation => animation.selector === '.brew-stream').length; },
    finish() {
      for (const animation of animations.filter(item => item.playState === 'running')) {
        animation.playState = 'finished';
        animation.onfinish?.();
      }
    }
  };
}

function translation(part) {
  const match = part.style.transform?.match(/translate(?:3d)?\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px/);
  assert.ok(match, 'kettle has a pointer-driven translation');
  return [Number(match[1]), Number(match[2])];
}

test('moving over the V60 replays the pour and moves the kettle in the pointer direction', () => {
  const page = setup();
  page.intersect(1);
  page.finish();
  const initial = page.pours();
  page.pointer('pointerenter', 200, 150);
  page.pointer('pointermove', 200, 150);
  assert.equal(page.pours(), initial + 1);
  const [left, top] = translation(page.element('.brew-gesture'));

  page.pointer('pointermove', 375, 305);
  page.pointer('pointermove', 420, 335);
  const [right, bottom] = translation(page.element('.brew-gesture'));
  assert.ok(right > left && bottom > top);
  assert.equal(page.pours(), initial + 1, 'movement during the pour does not restart it');

  page.finish();
  page.pointer('pointermove', 405, 320);
  assert.equal(page.pours(), initial + 2, 'moving again after completion starts a fresh pour');
  page.pointer('pointerleave', 621, 510);
  page.pointer('pointerenter', 300, 220);
  page.pointer('pointermove', 300, 220);
  assert.equal(page.pours(), initial + 3, 're-entering starts a fresh pour');
});

test('touch autoplays once per visit to the illustration and ignores pointer motion', () => {
  const page = setup({ touch: true });
  page.intersect(0);
  assert.equal(page.pours(), 0);
  page.intersect(1);
  page.pointer('pointerenter', 300, 220);
  page.pointer('pointermove', 360, 280);
  page.intersect(.8);
  assert.equal(page.pours(), 1);
  assert.ok(!page.element('.brew-gesture').style.transform);
  page.intersect(0);
  page.intersect(1);
  assert.equal(page.pours(), 2);
});

test('reduced motion keeps the V60 still on entry and hover', () => {
  const page = setup({ reduced: true });
  page.intersect(1);
  page.pointer('pointerenter', 120, 80);
  page.pointer('pointermove', 470, 390);
  assert.equal(page.pours(), 0);
  assert.ok(!page.element('.brew-gesture').style.transform);
});

test('legacy media query listeners keep the tabs working and respect live motion preferences', () => {
  const page = setup({ legacyMedia: true });
  page.intersect(1);
  assert.equal(page.pours(), 1);
  page.systemMotion(true);
  page.pointer('pointerenter', 200, 150);
  assert.equal(page.pours(), 1);
  assert.equal(page.element('setting')['aria-pressed'], 'false');
  page.element('tastingTab').dispatchEvent(new Event('click'));
  assert.equal(page.element('tastingPanel').hidden, false);
  assert.equal(page.element('coffeePanel').hidden, true);
});

test('the visible hero plays without an observer and its tabs work without Web Animations', () => {
  assert.equal(setup({ observer: false }).pours(), 1);
  const page = setup({ webAnimations: false, touch: true });
  page.element('tastingTab').dispatchEvent(new Event('click'));
  assert.equal(page.pours(), 0);
  assert.equal(page.element('tastingPanel').hidden, false);
  assert.equal(page.element('coffeePanel').hidden, true);
});

test('the business photograph responds to the mouse independently of the brewing animation', () => {
  const page = setup({ business: true });
  page.pointer('pointermove', 140, 120);
  assert.ok(page.element('photo').style.transform);
  assert.equal(page.pours(), 0);
});
