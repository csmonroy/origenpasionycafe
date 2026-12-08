(() => {
  const panel = document.getElementById('privacy-panel');
  const key = 'origen-analytics-choice-v1';
  const lifetime = 180 * 24 * 60 * 60 * 1000;
  let choice = '';
  let opener;

  try {
    const saved = JSON.parse(localStorage.getItem(key));
    const now = Date.now();
    if (saved && ['accepted', 'rejected'].includes(saved.value) &&
        Number.isFinite(saved.at) && saved.at <= now && now - saved.at < lifetime) {
      choice = saved.value;
    }
  } catch {}

  function measure() {
    document.documentElement.style.setProperty('--notice-height', panel.offsetHeight + 'px');
  }

  function show(visible) {
    panel.hidden = !visible;
    measure();
  }

  panel.dataset.analyticsChoice = choice;
  show(!choice);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(measure).observe(panel);
  } else {
    window.addEventListener('resize', measure);
  }

  panel.querySelectorAll('[data-privacy-choice]').forEach(button => {
    button.addEventListener('click', () => {
      const value = button.dataset.privacyChoice;
      try {
        localStorage.setItem(key, JSON.stringify({value, at: Date.now()}));
      } catch {}
      panel.dataset.analyticsChoice = value;
      show(false);
      opener?.focus();
      panel.dispatchEvent(new Event('privacychoice'));
    });
  });

  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-privacy-settings]');
    if (!button) return;
    opener = button;
    show(true);
    panel.querySelector('button').focus();
  });
})();
