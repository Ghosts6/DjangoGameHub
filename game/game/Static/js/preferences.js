(() => {
  const dialog = document.querySelector('#prefs');
  const form = dialog.querySelector('form'),
    fields = form.elements;
  const storage = 'arcadePreferences';
  const defaults = { KeyA: 'A', KeyD: 'D', KeyW: 'W', KeyS: 'S', KeyP: 'P' };
  const names = Object.keys(defaults);
  const settingsButton = document.querySelector('#preferences');
  const motionStatus = document.querySelector('#motion-status');
  const defaultTip = settingsButton.dataset.tip;
  const enableDino = document.querySelector('#enable-dino-motion');
  const music = document.querySelector('#music');
  const feedback = form.querySelector('[role=status]');
  let prefs = {
    effects: 25,
    music: 0,
    reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
    ...defaults,
  };
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(storage)));
  } catch {}
  function apply() {
    document.querySelectorAll('[data-binding]').forEach(
      (el) =>
        (el.textContent = el.dataset.binding
          .split(' ')
          .map((key) => prefs[key])
          .join('')),
    );
    document.documentElement.classList.toggle('reduce', prefs.reduce);
    settingsButton.dataset.tip = prefs.reduce
      ? 'Settings · Reduce motion on'
      : defaultTip;
    settingsButton.setAttribute(
      'aria-label',
      prefs.reduce ? 'Arcade settings, reduce motion on' : 'Arcade settings',
    );
    if (motionStatus) motionStatus.hidden = !prefs.reduce;
    if (enableDino) enableDino.hidden = !prefs.reduce;
    music.volume = prefs.music / 100;
    if (!music.volume) music.pause();
  }
  function play() {
    if (music.volume && music.paused && !document.hidden)
      music.play().catch(() => {});
  }
  window.arcadeSound = (name) => {
    if (!prefs.effects) return;
    const cue = document.getElementById(name);
    if (!cue) return;
    cue.volume = (prefs.effects / 100) * (name === 'gate' ? 0.5 : 1);
    cue.currentTime = 0;
    cue.play().catch(() => {});
  };
  window.arcadeKey = (event) => {
    if (
      document.querySelector('dialog[open]') ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return '';
    if (!event.code.startsWith('Key')) return event.code;
    return names.find((key) => prefs[key] === event.code.slice(3)) || '';
  };
  apply();
  if (enableDino) {
    enableDino.onclick = () => {
      // Opt in just for this round, keeping the saved preference intact.
      document.querySelector('.field').classList.add('animate-dino');
      enableDino.hidden = true;
      enableDino.blur();
    };
  }
  document.addEventListener('pointerdown', play);
  document.addEventListener('keydown', play);
  document.addEventListener('visibilitychange', () =>
    document.hidden ? music.pause() : play(),
  );
  function openSettings() {
    document.dispatchEvent(new Event('arcade-pause'));
    for (const key of [...names, 'music', 'effects'])
      fields[key].value = prefs[key];
    fields.reduce.checked = prefs.reduce;
    feedback.textContent = '';
    dialog.showModal();
  }
  settingsButton.onclick = openSettings;
  if (motionStatus) {
    motionStatus.onclick = () => {
      openSettings();
      fields.reduce.focus();
    };
  }
  dialog.querySelector('.close').onclick = () => dialog.close();
  form.onsubmit = (e) => {
    e.preventDefault();
    const bindings = names.map((key) => fields[key].value.toUpperCase());
    if (new Set(bindings).size !== names.length) {
      feedback.textContent = 'Choose a different letter for each action.';
      return;
    }
    names.forEach((key, i) => (prefs[key] = bindings[i]));
    prefs.effects = Number(fields.effects.value);
    prefs.music = Number(fields.music.value);
    prefs.reduce = fields.reduce.checked;
    if (enableDino)
      document.querySelector('.field').classList.remove('animate-dino');
    apply();
    play();
    window.arcadeSound('bounce');
    try {
      localStorage.setItem(storage, JSON.stringify(prefs));
      dialog.close();
    } catch {
      feedback.textContent =
        'Settings applied for this page only. Storage unavailable.';
    }
  };
  const full = document.querySelector('#fullscreen');
  const gameFull = document.querySelector('#game-fullscreen');
  const root = document.documentElement;
  full.hidden = !document.fullscreenEnabled && !gameFull;

  // In browsers without native fullscreen, offer the same distraction-free layout.
  function updateScreen(expanded) {
    root.classList.toggle('game-focus', expanded && !!gameFull);
    const label = expanded ? 'Exit fullscreen' : 'Fullscreen';
    full.textContent = label;
    if (gameFull) {
      gameFull.querySelector('.screen-label').textContent = expanded
        ? 'Minimize'
        : 'Fullscreen';
      gameFull.setAttribute('aria-pressed', String(expanded));
      window.scrollTo(0, 0);
    }
  }
  async function toggleScreen() {
    if (root.classList.contains('game-focus') && !document.fullscreenElement) {
      updateScreen(false);
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      if (gameFull && !document.fullscreenElement) updateScreen(true);
      else feedback.textContent = 'Fullscreen unavailable in this browser.';
    }
  }
  full.onclick = toggleScreen;
  if (gameFull) {
    gameFull.onclick = () => {
      gameFull.blur();
      toggleScreen();
    };
    document.addEventListener('keydown', (event) => {
      if (
        event.key === 'Escape' &&
        root.classList.contains('game-focus') &&
        !document.fullscreenElement &&
        !document.querySelector('dialog[open]')
      )
        updateScreen(false);
    });
  }
  document.addEventListener('fullscreenchange', () =>
    updateScreen(!!document.fullscreenElement),
  );
})();

(() => {
  const tip = document.querySelector('#header-tip');
  if (!tip) return;
  const hoverDelay = 3000;
  let owner;
  let hoverTimer;
  function hide() {
    clearTimeout(hoverTimer);
    tip.hidden = true;
    owner?.removeAttribute('aria-describedby');
    owner = null;
  }
  function show(el) {
    hide();
    if (el.closest('details[open]')) return;
    owner = el;
    el.setAttribute('aria-describedby', tip.id);
    tip.textContent = el.dataset.tip;
    tip.hidden = false;
    const rect = el.getBoundingClientRect();
    tip.style.top = rect.bottom + 'px';
    tip.style.left =
      Math.max(
        6,
        Math.min(
          innerWidth - tip.offsetWidth - 6,
          rect.left + (rect.width - tip.offsetWidth) / 2,
        ),
      ) + 'px';
  }
  for (const el of document.querySelectorAll('header [data-tip]')) {
    el.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || owner === el) return;
      hide();
      hoverTimer = setTimeout(() => show(el), hoverDelay);
    });
    el.addEventListener('focus', () => {
      if (el.matches(':focus-visible')) show(el);
    });
    el.addEventListener('pointerleave', (e) => {
      clearTimeout(hoverTimer);
      if (owner === el && e.relatedTarget !== tip) hide();
    });
    el.addEventListener('blur', hide);
    el.addEventListener('click', hide);
  }
  tip.addEventListener('pointerleave', hide);
  window.addEventListener('blur', hide);
  window.addEventListener('resize', hide);
  window.addEventListener('scroll', hide);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  });
})();
