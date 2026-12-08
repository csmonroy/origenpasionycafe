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
  let replayTimer = 0;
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
      const dx = Math.round(27 * Math.tanh(across * 10) + 24 * across);
      const dy = Math.round(8 * Math.tanh(down * 7) + 26 * down);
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
      if (canAnimate) {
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
  // Two turns expand from the centre and narrow again on the tilted surface of the grounds.
  const orbitSteps = 48;
  const pourOrbit = Array.from({ length: orbitSteps + 1 }, (_, step) => {
    const progress = step / orbitSteps;
    const angle = progress * 4 * Math.PI;
    const radius = 34 * Math.sin(progress * Math.PI) ** 2;
    const dx = radius * Math.sin(angle);
    const dy = radius * .20 * Math.cos(angle) - dx * .06;
    return { transform: 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px)' };
  });

  function stopPour() {
    clearTimeout(replayTimer);
    replayTimer = 0;
    if (animations.length) animations[0].onfinish = null;
    animations.forEach(animation => animation.cancel());
    animations = [];
  }
  function playWhenVisible() {
    if (!canAnimate || !inView || document.hidden) {
      reset();
      stopPour();
    } else if (enabled && !animations.length && !replayTimer) {
      startPour();
    } else if (!enabled && !guiding) {
      stopPour();
    }
  }
  function startPour() {
    stopPour();
    const duration = 4200;
    function animate(selector, frames, options = {}) {
      for (const part of frame.querySelectorAll(selector)) {
        animations.push(part.animate(frames, { duration, fill: 'backwards', ...options }));
      }
    }
    animate('.brew-kettle', [
      { transform: 'rotate(0deg)' }, { transform: 'rotate(-4deg)', offset: .16 },
      { transform: 'rotate(-3deg)', offset: .72 }, { transform: 'rotate(0deg)', offset: .92 },
      { transform: 'rotate(0deg)' }
    ], { easing: 'ease-in-out' });
    animate('.brew-orbit', pourOrbit);
    animate('.brew-stream', [
      { opacity: 0, transform: 'scaleY(.02)' }, { opacity: 0, transform: 'scaleY(.02)', offset: guiding ? .025 : .10 },
      { opacity: 1, transform: 'scaleY(1)', offset: guiding ? .12 : .22 }, { opacity: .78, transform: 'scaleY(1)', offset: .74 },
      { opacity: .9, transform: 'scaleY(1)', offset: .83 }, { opacity: 0, transform: 'scaleY(1)', offset: .94 },
      { opacity: 0, transform: 'scaleY(1)' }
    ]);
    animate('.brew-ripple', [
      { opacity: 0, transform: 'scale(.72)' }, { opacity: .95, offset: .3 },
      { opacity: 0, transform: 'scale(1.1)' }
    ], { duration: 750, delay: 820, iterations: 3 });
    animate('.brew-drip', [
      { opacity: 0, transform: 'translateY(-5px)' }, { opacity: 1, offset: .2 },
      { opacity: .9, offset: .76 }, { opacity: 0, transform: 'translateY(31px)' }
    ], { duration: 560, delay: 1030, iterations: 5, easing: 'ease-in' });
    animate('.brew-coffee', [
      { transform: 'scaleY(.65)' }, { transform: 'scaleY(.65)', offset: .24 },
      { transform: 'scaleY(1)', offset: .94 }, { transform: 'scaleY(1)' }
    ]);
    const cycle = animations[0];
    cycle.onfinish = () => {
      if (animations[0] !== cycle) return;
      animations = [];
      if (!enabled) return;
      replayTimer = setTimeout(() => {
        replayTimer = 0;
        playWhenVisible();
      }, 1600);
    };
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
