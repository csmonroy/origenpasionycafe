const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../hero-motion.js'), 'utf8');
const svg = fs.readFileSync(path.join(__dirname, '../img/v60-origen.svg'), 'utf8');
const classNames = [...svg.matchAll(/\bclass="([^"]+)"/g)].flatMap(match => match[1].split(/\s+/));

function setup({ touch = false, reduced = false, business = false, legacyMedia = false, observer = true, webAnimations = true } = {}) {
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
        const animation = { selector, keyframes, options, playState: 'running', cancel() { this.playState = 'idle'; } };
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
  const rect = { left: 0, top: 0, width: 620, height: 510, right: 620, bottom: 510 };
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
  const window = Object.assign(new EventTarget(), {
    innerWidth: 1024, innerHeight: 768, matchMedia: () => media, setTimeout, clearTimeout
  });
  if (observer) window.IntersectionObserver = IntersectionObserver;
  vm.runInNewContext(source, {
    document, window, IntersectionObserver, setTimeout, clearTimeout, sessionStorage: { getItem: () => null },
    requestAnimationFrame(callback) { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame(id) { frames.delete(id); }
  });

  return {
    element,
    animations,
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
        pointerType: touch ? 'touch' : 'mouse', isPrimary: true, clientX: x, clientY: y
      }));
      for (const [id, callback] of [...frames]) {
        frames.delete(id);
        callback();
      }
    },
    pours() { return animations.filter(animation => animation.selector === '.brew-stream').length; },
    isPouring() { return animations.some(animation => animation.selector === '.brew-stream' && animation.playState === 'running'); },
    finishFiniteAnimations() {
      for (const animation of animations) {
        if (animation.playState === 'running' && animation.options.iterations !== Infinity) {
          animation.playState = 'finished';
          animation.onfinish?.();
        }
      }
    }
  };
}

function coordinates(transform) {
  const match = transform?.match(/translate(?:3d)?\(\s*(-?[\d.]+)(?:px)?,\s*(-?[\d.]+)(?:px)?/);
  assert.ok(match, 'expected a translation on both axes');
  return [Number(match[1]), Number(match[2])];
}

function translation(part) {
  return coordinates(part.style.transform);
}

test('the spout and the impact stay on the same smoothly closed orbit around the pointer', () => {
  const page = setup();
  page.intersect(1);
  page.pointer('pointermove', 420, 320);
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
  assert.notDeepEqual(translation(page.element('.brew-gesture')), [0, 0]);
});

test('moving into, around and back over the V60 guides the running pour without restarting it', () => {
  const page = setup();
  page.intersect(1);
  const initial = page.pours();
  assert.equal(initial, 1);
  page.pointer('pointerenter', 200, 150);
  page.pointer('pointermove', 200, 150);
  assert.equal(page.pours(), initial);
  const [left, top] = translation(page.element('.brew-gesture'));

  page.pointer('pointermove', 375, 305);
  page.pointer('pointermove', 420, 335);
  const [right, bottom] = translation(page.element('.brew-gesture'));
  assert.ok(right > left && bottom > top);
  assert.equal(page.pours(), initial);
  page.pointer('pointerleave', 621, 510);
  assert.equal(page.isPouring(), true);
  page.pointer('pointerenter', 300, 220);
  page.pointer('pointermove', 300, 220);
  assert.equal(page.pours(), initial);
  assert.equal(page.pendingTimers(), 0);
});

test('touch shows running water throughout a continuous automatic cycle while the illustration is visible', () => {
  const page = setup({ touch: true });
  page.intersect(.19);
  assert.equal(page.pours(), 0);
  page.intersect(.25);
  page.pointer('pointerenter', 300, 220);
  page.pointer('pointermove', 360, 280);
  page.intersect(.8);
  assert.equal(page.pours(), 1);
  assert.ok(!page.element('.brew-gesture').style.transform);
  for (const animation of page.animations) {
    assert.equal(animation.options.iterations, Infinity, animation.selector + ' must keep looping');
  }
  const stream = page.animations.find(animation => animation.selector === '.brew-stream');
  assert.ok(stream.keyframes.every(frame => Number(frame.opacity) > 0), 'water stays visible across the seam');
  page.finishFiniteAnimations();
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

test('with reduced motion, a mouse move guides a single pour without starting autoplay', () => {
  const page = setup({ reduced: true });
  page.intersect(1);
  page.pointer('pointerenter', 120, 80);
  assert.equal(page.pours(), 0);
  assert.ok(!page.element('.brew-gesture').style.transform);
  page.pointer('pointermove', 200, 150);
  const [left, top] = translation(page.element('.brew-gesture'));
  page.pointer('pointermove', 470, 390);
  const [right, bottom] = translation(page.element('.brew-gesture'));
  assert.ok(right > left && bottom > top);
  assert.equal(page.pours(), 1);
  for (const orbit of page.animations.filter(animation => animation.selector === '.brew-orbit')) {
    assert.equal(Math.hypot(...coordinates(orbit.keyframes[0].transform)), 0);
    assert.equal(Math.hypot(...coordinates(orbit.keyframes.at(-1).transform)), 0);
  }
  const kettle = page.animations.find(animation => animation.selector === '.brew-kettle');
  assert.equal(kettle.keyframes[0].transform, 'rotate(0deg)');
  assert.equal(kettle.keyframes.at(-1).transform, 'rotate(0deg)');
  const stream = page.animations.find(animation => animation.selector === '.brew-stream');
  assert.ok(stream.keyframes.at(-2).opacity > 0);
  assert.equal(stream.keyframes.at(-1).opacity, 0);
  page.finishFiniteAnimations();
  assert.equal(page.isPouring(), false);
  assert.equal(page.pendingTimers(), 0);
  page.intersect(1);
  assert.equal(page.pours(), 1, 'finishing a manual gesture never enables autoplay');
  page.pointer('pointermove', 363, 210);
  assert.equal(page.pours(), 2);
  page.pointer('pointerleave', 621, 510);
  assert.equal(page.isPouring(), false);
  assert.ok(!page.element('.brew-gesture').style.transform);
  assert.equal(page.pendingTimers(), 0);
});

test('enabling playback during a reduced-motion gesture switches to a single continuous pour', () => {
  const page = setup({ reduced: true });
  page.intersect(1);
  page.pointer('pointermove', 300, 220);
  assert.equal(page.isPouring(), true);
  const manual = [...page.animations];
  page.element('.brew-playback').dispatchEvent(new Event('click'));
  page.finishFiniteAnimations();
  assert.ok(manual.every(animation => animation.playState !== 'running'));
  const running = page.animations.filter(animation => animation.playState === 'running');
  assert.equal(running.filter(animation => animation.selector === '.brew-stream').length, 1);
  assert.ok(running.every(animation => animation.options.iterations === Infinity));
  assert.equal(page.pendingTimers(), 0);
});

test('a reduced-motion pour stops when hidden and waits for fresh input after returning', () => {
  const page = setup({ reduced: true });
  page.intersect(1);
  page.pointer('pointermove', 200, 150);
  assert.equal(page.isPouring(), true);
  page.setHidden(true);
  assert.equal(page.isPouring(), false);
  page.pointer('pointermove', 350, 205);
  page.setHidden(false);
  assert.equal(page.pours(), 1);
  page.pointer('pointermove', 410, 230);
  assert.equal(page.pours(), 2);
  page.intersect(.15);
  assert.equal(page.isPouring(), false);
  page.intersect(1);
  assert.equal(page.pours(), 2);
  assert.equal(page.pendingTimers(), 0);
});

test('a touch device with reduced motion stays still until playback is explicitly enabled', () => {
  const page = setup({ touch: true, reduced: true });
  page.intersect(1);
  page.pointer('pointerenter', 120, 80);
  page.pointer('pointermove', 470, 390);
  assert.equal(page.pours(), 0);
  assert.ok(!page.element('.brew-gesture').style.transform);
  const playback = page.element('.brew-playback');
  assert.equal(playback.hidden, false);
  assert.equal(playback.textContent, 'Reproducir animación');
  playback.dispatchEvent(new Event('click'));
  assert.equal(page.isPouring(), true);
  assert.equal(playback.textContent, 'Pausar animación');
  assert.equal(page.element('setting')['aria-pressed'], 'true');
  playback.dispatchEvent(new Event('click'));
  assert.equal(page.isPouring(), false);
  assert.equal(page.element('setting')['aria-pressed'], 'false');
  assert.equal(page.pendingTimers(), 0);
});

test('explicitly pausing playback blocks both mouse input and autoplay', () => {
  for (const reduced of [true, false]) {
    const page = setup({ reduced });
    page.intersect(1);
    const playback = page.element('.brew-playback');
    if (reduced) playback.dispatchEvent(new Event('click'));
    playback.dispatchEvent(new Event('click'));
    page.pointer('pointerenter', 120, 80);
    page.pointer('pointermove', 520, 240);
    assert.equal(page.isPouring(), false);
    assert.equal(page.pours(), 1, 'the disabled animation ignores further motion');
    assert.equal(page.pendingTimers(), 0);
    assert.ok(!page.element('.brew-gesture').style.transform);
  }
});

test('legacy media query listeners keep the tabs working and respect live motion preferences', () => {
  const page = setup({ legacyMedia: true });
  page.intersect(1);
  assert.equal(page.pours(), 1);
  page.systemMotion(true);
  page.pointer('pointerenter', 200, 150);
  assert.equal(page.pours(), 1);
  assert.equal(page.isPouring(), false);
  assert.equal(page.element('setting')['aria-pressed'], 'false');
  page.pointer('pointermove', 210, 160);
  assert.equal(page.pours(), 2);
  page.pointer('pointerleave', 621, 510);
  assert.equal(page.isPouring(), false);
  page.element('tastingTab').dispatchEvent(new Event('click'));
  assert.equal(page.element('tastingPanel').hidden, false);
  assert.equal(page.element('coffeePanel').hidden, true);
  page.systemMotion(false);
  assert.equal(page.pours(), 3, 'restoring the system motion preference restarts the visible pour');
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
