(() => {
  const frame = document.querySelector('.brew-drawing, .business-photo-frame');
  if (!frame) return;
  const ritual = frame.closest('.ritual');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopPointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const key = 'origen-photo-effects';
  let preference;
  try { preference = sessionStorage.getItem(key); } catch {}
  let enabled;
  let gentlePour = false;
  let inView = false;
  let animations = [];
  const canAnimate = Boolean(ritual && frame.querySelector('.brew-stream')?.animate);

  function bindPhotoMotion() {
    const photo = frame.firstElementChild;
    let bounds;
    let tick = 0;
    let x = 0;
    let y = 0;
    function reset() {
      cancelAnimationFrame(tick);
      tick = 0;
      bounds = undefined;
      photo?.style.removeProperty('transform');
    }
    function paint() {
      tick = 0;
      const u = Math.min(1, Math.max(0, (x - bounds.left) / bounds.width));
      const v = Math.min(1, Math.max(0, (y - bounds.top) / bounds.height));
      const dx = Math.round(16 * (.5 - u));
      const dy = Math.round(12 * (.5 - v));
      photo.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)';
    }
    frame.addEventListener('pointermove', event => {
      if (!enabled || !photo || document.hidden || event.pointerType !== 'mouse') return;
      if (!bounds) bounds = frame.getBoundingClientRect();
      x = event.clientX;
      y = event.clientY;
      if (!tick) tick = requestAnimationFrame(paint);
    }, { passive: true });
    frame.addEventListener('pointerleave', reset);
    window.addEventListener('resize', reset);
    window.addEventListener('scroll', () => { if (bounds) reset(); }, { passive: true });
    window.addEventListener('blur', reset);
    return reset;
  }

  const updateMotion = ritual ? playWhenVisible : bindPhotoMotion();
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
    const gentle = Boolean(ritual && reduced.matches && desktopPointer.matches);
    enabled = preference === 'on' || (preference !== 'off' && (!reduced.matches || gentle));
    if (gentle !== gentlePour) {
      gentlePour = gentle;
      stopPour();
    }
    setting.setAttribute('aria-pressed', String(enabled));
    if (playback && canAnimate) {
      playback.textContent = enabled
        ? (english ? 'Pause animation' : 'Pausar animación')
        : (english ? 'Play animation' : 'Reproducir animación');
      playback.hidden = false;
      if (enabled) frame.classList.add('motion-ready');
      else frame.classList.remove('motion-ready');
    }
    updateMotion();
  }
  function toggleMotion() {
    preference = enabled ? 'off' : 'on';
    try { sessionStorage.setItem(key, preference); } catch {}
    applyPreference();
  }
  setting.addEventListener('click', toggleMotion);
  playback?.addEventListener('click', toggleMotion);
  for (const media of ritual ? [reduced, desktopPointer] : [reduced]) {
    if (media.addEventListener) media.addEventListener('change', applyPreference);
    else media.addListener(applyPreference);
  }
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
    animations.forEach(animation => animation.cancel());
    animations = [];
  }
  function playWhenVisible() {
    if (!enabled || !canAnimate || !inView || document.hidden) {
      stopPour();
    } else if (!animations.length) {
      startPour();
    }
  }
  function startPour() {
    const duration = gentlePour ? 8200 : 5400;
    const radiusScale = gentlePour ? .55 : 1;
    function animate(selector, frames, repeats = 1) {
      for (const part of frame.querySelectorAll(selector)) {
        animations.push(part.animate(frames, {
          duration: duration / repeats,
          iterations: Infinity
        }));
      }
    }
    animate('.brew-orbit', path.map(point => ({
      transform: 'translate(' + (point.x * radiusScale).toFixed(3) + 'px,' + (point.y * radiusScale).toFixed(3) + 'px)',
      offset: point.distance / distance
    })));
    if (gentlePour) return;
    animate('.brew-kettle', [
      { transform: 'rotate(-2.5deg)', easing: 'ease-in-out' },
      { transform: 'rotate(-3.5deg)', easing: 'ease-in-out' },
      { transform: 'rotate(-2.5deg)' }
    ]);
    animate('.brew-stream', [
      { opacity: .88, easing: 'ease-in-out' }, { opacity: 1, easing: 'ease-in-out' }, { opacity: .88 }
    ], 4);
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
  }
  if (canAnimate) {
    const updateVisibility = ratio => {
      inView = ratio >= .25;
      playWhenVisible();
    };
    const measureVisibility = () => {
      const rect = frame.getBoundingClientRect();
      const width = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
      const height = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
      updateVisibility(rect.width && rect.height ? width * height / (rect.width * rect.height) : 0);
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        updateVisibility(entry.intersectionRatio);
      }, { threshold: .25 }).observe(frame);
    } else {
      window.addEventListener('scroll', measureVisibility, { passive: true });
      window.addEventListener('resize', measureVisibility);
    }
    window.addEventListener('pageshow', measureVisibility);
    document.addEventListener('visibilitychange', measureVisibility);
    measureVisibility();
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
    if (event.pointerType === 'mouse' || !event.isPrimary || event.button !== 0) return;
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
