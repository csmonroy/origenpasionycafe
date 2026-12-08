const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../hero-motion.js'), 'utf8');
const svg = fs.readFileSync(path.join(__dirname, '../img/v60-origen.svg'), 'utf8');
const classNames = [...svg.matchAll(/\bclass="([^"]+)"/g)].flatMap(match => match[1].split(/\s+/));

function setup({
  touch = false, reduced = false, business = false, legacyMedia = false, observer = true,
  webAnimations = true, top = 0, hidden = false, lang = 'es', storage = new Map()
} = {}) {
  const parts = new Map();
  const animations = [];
  const frames = new Map();
  const timers = new Map();
  let frameId = 0;
  let timerId = 0;
  let intersection;

  function setTimeout(callback, delay) {
    timers.set(++timerId, { callback, delay });
    return timerId;
  }
  function clearTimeout(id) {
    timers.delete(id);
  }

  function element(selector, index = 0) {
    const key = selector + ':' + index;
    if (parts.has(key)) return parts.get(key);
    const part = Object.assign(new EventTarget(), {
      style: { removeProperty(name) { delete this[name]; } },
      setAttribute(name, value) { this[name] = value; },
      animate(keyframes, options) {
        const animation = { selector, index, keyframes, options, playState: 'running', cancel() { this.playState = 'idle'; } };
        animations.push(animation);
        return animation;
      }
    });
    if (!webAnimations) delete part.animate;
    parts.set(key, part);
    return part;
  }

  const frame = element('.frame');
  const frameClasses = new Set();
  frame.classList = {
    add(name) { frameClasses.add(name); },
    remove(name) { frameClasses.delete(name); }
  };
  const rect = { left: 0, top, width: 620, height: 510, right: 620, bottom: top + 510 };
  frame.getBoundingClientRect = () => rect;
  frame.closest = () => business ? null : ritual;
  frame.firstElementChild = element('photo');
  frame.querySelectorAll = selector => classNames.filter(name => name === selector.slice(1)).map((_, index) => element(selector, index));
  frame.querySelector = selector => frame.querySelectorAll(selector)[0] || null;
  const playback = element('.brew-playback');
  playback.hidden = true;
  const ritual = {
    querySelector: selector => selector === '.brew-playback' ? playback : list,
    querySelectorAll: () => [element('coffeePanel'), element('tastingPanel')]
  };
  const list = Object.assign(element('tabs'), { querySelectorAll: () => [element('coffeeTab'), element('tastingTab')] });
  const document = Object.assign(new EventTarget(), {
    hidden, documentElement: { lang }, createElement: () => element('setting'),
    querySelector: selector => selector === '.footer-preferences' ? null : frame
  });
  class IntersectionObserver {
    constructor(callback) { intersection = callback; }
    observe() {}
  }
  function mediaQuery(matches) {
    const result = Object.assign(new EventTarget(), { matches });
    if (legacyMedia) {
      result.addListener = listener => EventTarget.prototype.addEventListener.call(result, 'change', listener);
      result.addEventListener = undefined;
    }
    return result;
  }
  const media = mediaQuery(reduced);
  const queries = new Map([
    ['(prefers-reduced-motion: reduce)', media],
    ['(hover: hover) and (pointer: fine)', mediaQuery(!touch)]
  ]);
  const window = Object.assign(new EventTarget(), {
    innerWidth: 1024, innerHeight: 768, matchMedia: query => queries.get(query), setTimeout, clearTimeout
  });
  if (observer) window.IntersectionObserver = IntersectionObserver;
  vm.runInNewContext(source, {
    document, window, IntersectionObserver, setTimeout, clearTimeout,
    sessionStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    requestAnimationFrame(callback) { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame(id) { frames.delete(id); }
  });

  return {
    element,
    animations,
    inlineTransforms() {
      return [...parts.values()].map(part => part.style.transform).filter(Boolean);
    },
    scrollDrawingTo(top) {
      rect.top = top;
      rect.bottom = top + rect.height;
      window.dispatchEvent(new Event('scroll'));
    },
    setHidden(hidden) { document.hidden = hidden; document.dispatchEvent(new Event('visibilitychange')); },
    pendingTimers() { return timers.size; },
    systemMotion(value) { media.matches = value; media.dispatchEvent(new Event('change')); },
    intersect(ratio) { intersection([{ isIntersecting: ratio > 0, intersectionRatio: ratio }]); },
    pointer(type, x, y) {
      frame.dispatchEvent(Object.assign(new Event(type), {
        pointerType: touch ? 'touch' : 'mouse', pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y
      }));
      for (const [id, callback] of [...frames]) {
        frames.delete(id);
        callback();
      }
    },
    pours() { return animations.filter(animation => animation.selector === '.brew-orbit' && animation.index === 0).length; },
    isPouring() { return animations.some(animation => animation.selector === '.brew-orbit' && animation.playState === 'running'); }
  };
}

function coordinates(transform) {
  const match = transform?.match(/translate(?:3d)?\(\s*(-?[\d.]+)(?:px)?,\s*(-?[\d.]+)(?:px)?/);
  assert.ok(match, 'expected a translation on both axes');
  return [Number(match[1]), Number(match[2])];
}

test('the spout and the impact stay on the same smoothly closed automatic orbit', () => {
  const page = setup();
  page.intersect(1);
  const orbits = page.animations.filter(animation => animation.selector === '.brew-orbit');
  assert.equal(orbits.length, 2);
  assert.deepEqual(orbits[0].keyframes, orbits[1].keyframes);
  assert.deepEqual(orbits[0].options, orbits[1].options);
  const frames = orbits[0].keyframes;
  const points = Array.from(frames, frame => coordinates(frame.transform));
  const [startX, startY] = points[0];
  const [endX, endY] = points.at(-1);
  assert.ok(Math.hypot(endX - startX, endY - startY) < .01, 'the last position meets the first');
  assert.ok(points.every(([x, y]) => Math.hypot(x, y) > 0), 'the pour keeps circling the centre');
  const steps = points.slice(1).map(([x, y], i) => [x - points[i][0], y - points[i][1]]);
  assert.ok(steps.every(([dx, dy]) => Math.hypot(dx, dy) > 0), 'every segment advances');
  const offsets = frames.map((frame, i) => frame.offset ?? i / (frames.length - 1));
  assert.equal(offsets[0], 0);
  assert.equal(offsets.at(-1), 1);
  const speeds = steps.map(([dx, dy], i) => Math.hypot(dx, dy) / (offsets[i + 1] - offsets[i]));
  assert.ok(speeds.every(speed => Number.isFinite(speed) && speed > 0));
  assert.ok(Math.max(...speeds) <= 1.1 * Math.min(...speeds), 'the pace stays even through the tight turns');
  assert.equal(orbits[0].options.easing ?? 'linear', 'linear');
  assert.ok(frames.every(frame => (frame.easing ?? 'linear') === 'linear'));
  const [inX, inY] = steps.at(-1);
  const [outX, outY] = steps[0];
  assert.ok(inX * outX + inY * outY > 0, 'the pour continues forwards across the join');
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  assert.ok(Math.min(...xs) < 0 && Math.max(...xs) > 0);
  assert.ok(Math.min(...ys) < 0 && Math.max(...ys) > 0);
  assert.ok(Math.max(...xs) - Math.min(...xs) > Math.max(...ys) - Math.min(...ys));
  const turns = points.slice(1).some(([x, y], i) => points[i][0] * y !== points[i][1] * x);
  assert.ok(turns, 'the pour travels around the center instead of tracing a straight line');
});

test('the automatic pour keeps its course and the selected tab during mouse movement and dragging', () => {
  const page = setup();
  page.intersect(1);
  const count = page.animations.length;
  const transforms = page.inlineTransforms();
  const drag = [
    ['pointerenter', 140, 120], ['pointerdown', 140, 120], ['pointermove', 475, 140],
    ['pointerup', 475, 140], ['pointerleave', 621, 510]
  ];
  for (const [type, x, y] of drag) {
    page.pointer(type, x, y);
    assert.deepEqual(page.inlineTransforms(), transforms);
    assert.equal(page.animations.length, count);
    assert.equal(page.isPouring(), true);
    assert.equal(page.element('coffeeTab')['aria-selected'], 'true');
  }
});

test('a horizontal touch swipe still changes tabs and a vertical swipe leaves the tab selected', () => {
  const page = setup({ touch: true });
  page.intersect(1);
  page.pointer('pointerdown', 400, 140);
  page.pointer('pointerup', 210, 150);
  assert.equal(page.element('tastingTab')['aria-selected'], 'true');
  page.pointer('pointerdown', 210, 200);
  page.pointer('pointerup', 220, 310);
  assert.equal(page.element('tastingTab')['aria-selected'], 'true');
  page.pointer('pointerdown', 210, 150);
  page.pointer('pointerup', 400, 140);
  assert.equal(page.element('coffeeTab')['aria-selected'], 'true');
  assert.equal(page.pours(), 1);
});

test('touch shows running water throughout a continuous automatic cycle while the illustration is visible', () => {
  const page = setup({ touch: true, top: 900 });
  page.intersect(.19);
  assert.equal(page.pours(), 0);
  page.intersect(.25);
  page.pointer('pointerenter', 300, 220);
  page.pointer('pointermove', 360, 280);
  page.intersect(.8);
  assert.equal(page.pours(), 1);
  for (const animation of page.animations) {
    assert.equal(animation.options.iterations, Infinity, animation.selector + ' must keep looping');
  }
  const stream = page.animations.find(animation => animation.selector === '.brew-stream');
  assert.ok(stream.keyframes.every(frame => Number(frame.opacity) > 0), 'water stays visible across the seam');
  assert.equal(page.isPouring(), true);
  assert.equal(page.pendingTimers(), 0);
  page.intersect(.18);
  assert.equal(page.isPouring(), false);
  assert.equal(page.pendingTimers(), 0);
  page.intersect(.65);
  assert.equal(page.pours(), 2);
  page.intersect(0);
  assert.equal(page.isPouring(), false);
});

test('a visible V60 resumes after a tab switch and respects the motion toggle', () => {
  const page = setup();
  page.intersect(1);
  page.setHidden(true);
  assert.equal(page.isPouring(), false);
  page.setHidden(false);
  assert.equal(page.pours(), 2);
  page.setHidden(true);
  assert.equal(page.pendingTimers(), 0);
  page.setHidden(false);
  assert.equal(page.pours(), 3);
  page.element('setting').dispatchEvent(new Event('click'));
  assert.equal(page.pendingTimers(), 0);
  page.setHidden(true);
  page.setHidden(false);
  assert.equal(page.pours(), 3, 'switching tabs respects the disabled setting');
  page.element('setting').dispatchEvent(new Event('click'));
  assert.equal(page.pours(), 4, 'enabling motion restarts the visible illustration');
});

test('autoplay starts on the first visible render without waiting for the intersection observer', () => {
  for (const touch of [false, true]) {
    const page = setup({ touch });
    assert.equal(page.pours(), 1, 'no observer callback or pointer interaction has fired');
    page.intersect(1);
    assert.equal(page.pours(), 1, 'the first callback does not restart the pour');
    const offscreen = setup({ touch, top: 900 });
    assert.equal(offscreen.pours(), 0);
    offscreen.scrollDrawingTo(100);
    offscreen.intersect(1);
    assert.equal(offscreen.isPouring(), true);
    const background = setup({ touch, hidden: true });
    assert.equal(background.pours(), 0);
    background.setHidden(false);
    assert.equal(background.isPouring(), true);
  }
});

test('each playback mode uses the complete mobile pour with the same trajectory and timing', () => {
  const mobile = setup({ touch: true });
  const mobileOptIn = setup({ touch: true, reduced: true });
  mobileOptIn.element('.brew-playback').dispatchEvent(new Event('click'));
  const tracks = page => structuredClone(page.animations.map(({ selector, index, keyframes, options }) =>
    ({ selector, index, keyframes, options })));
  const reference = tracks(mobile);
  for (const part of ['.brew-orbit', '.brew-stream', '.brew-ripple', '.brew-drip', '.brew-kettle', '.brew-coffee']) {
    assert.ok(reference.some(track => track.selector === part), part + ' must participate in every pour');
  }
  for (const page of [setup(), setup({ reduced: true }), mobileOptIn]) {
    assert.equal(page.pours(), 1);
    assert.deepEqual(tracks(page), reference);
    assert.equal(page.element('.brew-playback').textContent, 'Pausar animación');
  }
});

test('the drop becomes visible, descends, and wraps back to the start while transparent', () => {
  const page = setup({ reduced: true });
  const drops = page.animations.filter(track => track.selector === '.brew-drip');
  assert.ok(drops.length > 0);
  for (const { keyframes, options } of drops) {
    assert.equal(options.iterations, Infinity);
    assert.equal(keyframes[0].opacity, 0);
    assert.ok(keyframes.slice(1, -1).some(frame => frame.opacity > 0));
    assert.equal(keyframes.at(-1).opacity, 0);
    const positions = keyframes.filter(frame => frame.transform).map(frame => {
      const match = frame.transform.match(/^translateY\((-?[\d.]+)px\)$/);
      assert.ok(match, 'the drop has a vertical position');
      return Number(match[1]);
    });
    assert.ok(positions.at(-1) > positions[0], 'the drop travels down during its cycle');
    assert.ok(positions.slice(1).every((y, i) => y >= positions[i]), 'visible drops never travel upwards');
  }
});

test('desktop keeps its running animation when system motion preferences change', () => {
  const page = setup();
  const original = [...page.animations];
  for (const reduced of [true, false]) {
    page.systemMotion(reduced);
    page.pointer('pointermove', 470, 390);
    assert.equal(page.animations.length, original.length);
    assert.ok(original.every(track => track.playState === 'running'));
    assert.deepEqual(page.inlineTransforms(), []);
  }
});

test('touch with reduced motion waits for the visitor to enable playback', () => {
  const page = setup({ touch: true, reduced: true });
  page.intersect(1);
  page.pointer('pointerenter', 120, 80);
  page.pointer('pointermove', 470, 390);
  page.setHidden(true);
  page.setHidden(false);
  assert.equal(page.pours(), 0);
  const playback = page.element('.brew-playback');
  assert.equal(playback.hidden, false);
  assert.equal(playback.textContent, 'Reproducir animación');
  playback.dispatchEvent(new Event('click'));
  assert.equal(page.isPouring(), true);
  assert.ok(page.animations.some(animation => animation.selector === '.brew-stream'),
    'explicit playback on touch starts the full pour');
  assert.equal(playback.textContent, 'Pausar animación');
  assert.equal(page.element('setting')['aria-pressed'], 'true');
  playback.dispatchEvent(new Event('click'));
  assert.equal(page.isPouring(), false);
  assert.equal(page.element('setting')['aria-pressed'], 'false');
});

test('an explicit pause survives pointer input, system changes and navigation between languages', () => {
  const storage = new Map();
  const spanish = setup({ storage });
  spanish.element('.brew-playback').dispatchEvent(new Event('click'));
  spanish.systemMotion(true);
  spanish.systemMotion(false);
  spanish.pointer('pointermove', 520, 240);
  assert.equal(spanish.pours(), 1);
  assert.equal(spanish.isPouring(), false);
  const english = setup({ lang: 'en', storage, reduced: true });
  assert.equal(english.pours(), 0);
  assert.equal(english.element('.brew-playback').textContent, 'Play animation');
  english.systemMotion(false);
  assert.equal(english.pours(), 0);
  english.element('.brew-playback').dispatchEvent(new Event('click'));
  assert.equal(english.isPouring(), true);
  assert.equal(setup({ storage }).isPouring(), true);
});

test('existing session preferences apply before the first autoplay decision', () => {
  const paused = setup({ storage: new Map([['origen-photo-effects', 'off']]) });
  assert.equal(paused.pours(), 0);
  const enabled = setup({ touch: true, reduced: true, storage: new Map([['origen-photo-effects', 'on']]) });
  assert.equal(enabled.isPouring(), true);
});

test('legacy media query listeners keep the tabs working and respect live motion preferences', () => {
  const page = setup({ legacyMedia: true, touch: true });
  page.intersect(1);
  assert.equal(page.pours(), 1);
  page.systemMotion(true);
  page.pointer('pointerenter', 200, 150);
  assert.equal(page.pours(), 1);
  assert.equal(page.isPouring(), false);
  assert.equal(page.element('setting')['aria-pressed'], 'false');
  page.pointer('pointermove', 210, 160);
  assert.equal(page.pours(), 1);
  page.pointer('pointerleave', 621, 510);
  assert.equal(page.isPouring(), false);
  page.element('tastingTab').dispatchEvent(new Event('click'));
  assert.equal(page.element('tastingPanel').hidden, false);
  assert.equal(page.element('coffeePanel').hidden, true);
  page.systemMotion(false);
  assert.equal(page.pours(), 2, 'restoring the system motion preference restarts the visible pour');
});

test('the hero tracks the viewport without an observer and its tabs work without Web Animations', () => {
  const fallback = setup({ observer: false });
  assert.equal(fallback.pours(), 1);
  fallback.scrollDrawingTo(740);
  assert.equal(fallback.isPouring(), false);
  fallback.scrollDrawingTo(340);
  assert.equal(fallback.pours(), 2);
  const page = setup({ webAnimations: false, touch: true });
  page.element('tastingTab').dispatchEvent(new Event('click'));
  assert.equal(page.pours(), 0);
  assert.equal(page.element('.brew-playback').hidden, true);
  assert.equal(page.element('tastingPanel').hidden, false);
  assert.equal(page.element('coffeePanel').hidden, true);
});

test('the business photograph responds to the mouse independently of the brewing animation', () => {
  const page = setup({ business: true });
  page.pointer('pointermove', 140, 120);
  assert.ok(page.element('photo').style.transform);
  assert.equal(page.pours(), 0);
  const reduced = setup({ business: true, reduced: true });
  reduced.pointer('pointermove', 140, 120);
  assert.ok(!reduced.element('photo').style.transform, 'the photo respects reduced motion');
});
