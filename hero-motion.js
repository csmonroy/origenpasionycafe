(() => {
  const frame = document.querySelector('.brew-drawing, .business-photo-frame');
  if (!frame) return;
  const ritual = frame.closest('.ritual');
  const plane = ritual ? frame.querySelector('.brew-gesture') : frame.firstElementChild;
  const waterHeight = frame.querySelector('.brew-water-height');
  const impact = frame.querySelector('.brew-impact');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'origen-photo-effects';
  let preference;
  try { preference = sessionStorage.getItem(key); } catch {}
  let enabled;
  let bounds;
  let tick = 0;
  let x = 0;
  let y = 0;
  let inView = false;
  let guiding = false;
  let animations = [];
  const canAnimate = Boolean(ritual && frame.querySelector('.brew-stream')?.animate);

  function reset() {
    cancelAnimationFrame(tick);
    tick = 0;
    bounds = undefined;
    if (guiding) {
      guiding = false;
      if (!enabled) stopPour();
      frame.classList.remove('is-guiding');
      waterHeight.style.removeProperty('transform');
      impact.style.removeProperty('transform');
    }
    plane?.style.removeProperty('transform');
  }

  function paint() {
    tick = 0;
    const u = Math.min(1, Math.max(0, (x - bounds.left) / bounds.width));
    const v = Math.min(1, Math.max(0, (y - bounds.top) / bounds.height));
    if (ritual) {
      // Follow closely over the cone, then ease the range towards the edge of the artwork.
      const across = u - .41;
      const down = v - .39;
      const dx = 27 * Math.tanh(across * 10) + 24 * across;
      const dy = 8 * Math.tanh(down * 7) + 26 * down;
      const bedY = dy * .12 - dx * .06;
      // The drawn stream spans 87 SVG units from the spout to the coffee bed.
      waterHeight.style.transform = 'scaleY(' + (87 + bedY - dy) / 87 + ')';
      impact.style.transform = 'translate(' + dx + 'px,' + bedY + 'px)';
      plane.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      return;
    }
    const dx = Math.round(16 * (.5 - u));
    const dy = Math.round(12 * (.5 - v));
    plane.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)';
  }

  function follow(event) {
    if (!plane || document.hidden || event.pointerType !== 'mouse') return;
    const manualPour = ritual && preference !== 'off' && event.type === 'pointermove';
    if (!enabled && !manualPour) return;
    if (ritual && (!waterHeight || !impact || (canAnimate && !inView))) return;
    if (ritual && (!guiding || !animations.length)) {
      if (!guiding) frame.classList.add('is-guiding');
      guiding = true;
      if (canAnimate && !animations.length) {
        frame.classList.add('mouse-pour');
        startPour();
      }
    }
    if (!bounds) bounds = frame.getBoundingClientRect();
    x = event.clientX;
    y = event.clientY;
    if (!tick) tick = requestAnimationFrame(paint);
  }
  if (ritual) frame.addEventListener('pointerenter', follow, { passive: true });
  frame.addEventListener('pointermove', follow, { passive: true });
  frame.addEventListener('pointerleave', reset);
  window.addEventListener('resize', reset);
  window.addEventListener('scroll', () => { if (bounds) reset(); }, { passive: true });
  window.addEventListener('blur', reset);

  const setting = document.createElement('button');
  setting.type = 'button';
  setting.className = 'privacy-settings';
  const english = document.documentElement.lang.startsWith('en');
  const playback = ritual?.querySelector('.brew-playback');
  setting.textContent = ritual
    ? (english ? 'V60 brewing animation' : 'Animación del V60')
    : (english ? 'Photo motion' : 'Movimiento de fotos');
  document.querySelector('.footer-preferences')?.append(setting);
  function applyPreference() {
    enabled = preference === 'on' || (preference !== 'off' && !reduced.matches);
    setting.setAttribute('aria-pressed', String(enabled));
    if (playback && canAnimate) {
      playback.textContent = enabled
        ? (english ? 'Pause animation' : 'Pausar animación')
        : (english ? 'Play animation' : 'Reproducir animación');
      playback.hidden = false;
      if (enabled) frame.classList.add('motion-ready');
      else frame.classList.remove('motion-ready');
    }
    stopPour();
    reset();
    playWhenVisible();
  }
  function toggleMotion() {
    preference = enabled ? 'off' : 'on';
    try { sessionStorage.setItem(key, preference); } catch {}
    applyPreference();
  }
  setting.addEventListener('click', toggleMotion);
  playback?.addEventListener('click', toggleMotion);
  function systemMotionChanged() {
    preference = null;
    try { sessionStorage.removeItem(key); } catch {}
    applyPreference();
  }
  if (reduced.addEventListener) reduced.addEventListener('change', systemMotionChanged);
  else reduced.addListener(systemMotionChanged);
  applyPreference();

  if (!ritual) return;
  // Time each segment by its length on the tilted bed so the kettle keeps moving through each turn.
  const steps = 96;
  const path = [];
  let distance = 0;
  for (let i = 0; i <= steps; i++) {
    const angle = i / steps * 4 * Math.PI;
    const radius = 27 - 6 * Math.cos(angle / 2);
    const x = radius * Math.sin(angle);
    const y = radius * .24 * Math.cos(angle) - x * .06;
    if (i) distance += Math.hypot(x - path[i - 1].x, y - path[i - 1].y);
    path.push({x, y, distance});
  }
  function stopPour() {
    if (animations.length) animations[0].onfinish = null;
    animations.forEach(animation => animation.cancel());
    animations = [];
  }
  function playWhenVisible() {
    if (!canAnimate || !inView || document.hidden) {
      reset();
      stopPour();
    } else if (enabled && !animations.length) {
      startPour();
    } else if (!enabled && !guiding) {
      stopPour();
    }
  }
  function startPour() {
    const duration = 5400;
    const orbitY = enabled ? 0 : path[0].y;
    const restingTilt = enabled ? 'rotate(-2.5deg)' : 'rotate(0deg)';
    function animate(selector, frames, repeats = 1) {
      for (const part of frame.querySelectorAll(selector)) {
        animations.push(part.animate(frames, {
          duration: duration / repeats,
          iterations: enabled ? Infinity : repeats
        }));
      }
    }
    animate('.brew-kettle', [
      { transform: restingTilt, easing: 'ease-in-out' },
      { transform: 'rotate(-3.5deg)', easing: 'ease-in-out' },
      { transform: restingTilt }
    ]);
    animate('.brew-orbit', path.map(point => ({
      transform: 'translate(' + point.x.toFixed(3) + 'px,' + (point.y - orbitY).toFixed(3) + 'px)',
      offset: point.distance / distance
    })));
    animate('.brew-stream', enabled ? [
      { opacity: .88, easing: 'ease-in-out' }, { opacity: 1, easing: 'ease-in-out' }, { opacity: .88 }
    ] : [
      { opacity: .88 }, { opacity: 1, offset: .15 }, { opacity: .95, offset: .94 }, { opacity: 0 }
    ], enabled ? 4 : 1);
    animate('.brew-ripple', [
      { opacity: 0, transform: 'scale(.72)' }, { opacity: .95, offset: .3 },
      { opacity: 0, transform: 'scale(1.1)' }
    ], 7);
    animate('.brew-drip', [
      { opacity: 0, transform: 'translateY(-8px)', easing: 'ease-in' }, { opacity: 1, offset: .18 },
      { opacity: .9, offset: .82 }, { opacity: 0, transform: 'translateY(38px)' }
    ], 9);
    animate('.brew-coffee', [
      { transform: 'scaleY(1)', easing: 'ease-in-out' },
      { transform: 'scaleY(.985)', easing: 'ease-in-out' },
      { transform: 'scaleY(1)' }
    ], 2);
    if (!enabled) animations[0].onfinish = stopPour;
  }
  if (canAnimate) {
    const updateVisibility = ratio => {
      inView = ratio >= .25;
      playWhenVisible();
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        updateVisibility(entry.intersectionRatio);
      }, { threshold: .25 }).observe(frame);
    } else {
      const measureVisibility = () => {
        const rect = frame.getBoundingClientRect();
        const width = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
        const height = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
        updateVisibility(rect.width && rect.height ? width * height / (rect.width * rect.height) : 0);
      };
      window.addEventListener('scroll', measureVisibility, { passive: true });
      window.addEventListener('resize', measureVisibility);
      measureVisibility();
    }
    document.addEventListener('visibilitychange', playWhenVisible);
  }
  const list = ritual.querySelector('.ritual-choices');
  const choices = [...list.querySelectorAll('a')];
  const panels = [...ritual.querySelectorAll('.ritual-panel')];
  let selected = 0;
  let press;

  function select(index) {
    selected = index;
    choices.forEach((choice, i) => {
      choice.tabIndex = i === index ? 0 : -1;
      choice.setAttribute('aria-selected', String(i === index));
      panels[i].hidden = i !== index;
    });
  }
  list.setAttribute('role', 'tablist');
  choices.forEach((choice, i) => {
    choice.setAttribute('role', 'tab');
    choice.setAttribute('aria-controls', panels[i].id);
    panels[i].setAttribute('role', 'tabpanel');
    panels[i].setAttribute('aria-labelledby', choice.id);
    choice.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(i);
    });
    choice.addEventListener('keydown', event => {
      const next = { ArrowRight: 1 - i, ArrowLeft: 1 - i, Home: 0, End: 1, ' ': i }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next);
      choices[next].focus();
    });
  });
  frame.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY };
    frame.setPointerCapture?.(event.pointerId);
  });
  frame.addEventListener('pointerup', event => {
    if (press?.id !== event.pointerId) return;
    const dx = Math.abs(event.clientX - press.x);
    const dy = Math.abs(event.clientY - press.y);
    if (dx > 45 && dx > 1.5 * dy) select(1 - selected);
    press = undefined;
  });
  frame.addEventListener('lostpointercapture', () => { press = undefined; });
  select(0);
})();
