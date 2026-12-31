const resultDialog = document.querySelector('.game-over-popup');
const replay = document.querySelector('#replay');
const viewport = document.querySelector('.viewport');
const startButton = document.querySelector('#start');
const pauseButton = document.querySelector('#pause');
let activeMs = 0;
let since = 0;
let playing = false;
let started = false;
let finished = false;

function showResult(title, game, score) {
  if (playing) activeMs += performance.now() - since;
  if (game) arcadeSound('loss');
  finished = true;
  playing = false;
  document.querySelector('#result').textContent = title;
  if (game) {
    viewport.classList.remove('running');
    document.querySelector('#final-score').textContent = score;
    pauseButton.disabled = true;
    saveScore(game, score, replay);
  }
  resultDialog.showModal();
}
replay.addEventListener('click', () => location.reload());
const viewResult = document.querySelector('#view-result');
resultDialog.querySelector('.close').onclick = () => resultDialog.close();
resultDialog.addEventListener('close', () => {
  viewResult.hidden = false;
  viewResult.focus();
});
viewResult.onclick = () => resultDialog.showModal();

function setPlaying(value) {
  if (finished || value === playing) return;
  if (value) since = performance.now();
  else activeMs += performance.now() - since;
  playing = value;
  viewport.classList.toggle('running', playing);
  startButton.hidden = playing;
  pauseButton.disabled = !playing;
  if (!started) {
    started = true;
    viewport.dispatchEvent(new Event('begin'));
  }
  if (!playing) {
    startButton.textContent = 'Resume';
    startButton.focus({ preventScroll: true });
  }
}

function connectGame(start, action) {
  viewport.addEventListener('begin', start, { once: true });

  const field = viewport.querySelector('.field');
  viewport
    .closest('.play')
    .style.setProperty('--ratio', field.offsetWidth / field.offsetHeight);
  function scaleField() {
    const scale = viewport.clientWidth / field.offsetWidth;
    field.style.transform = 'scale(' + scale + ')';
    viewport.style.height = field.offsetHeight * scale + 'px';
  }
  new ResizeObserver(scaleField).observe(viewport);
  scaleField();
  document.addEventListener('arcade-pause', () => {
    if (playing) setPlaying(false);
  });
  startButton.onclick = () => setPlaying(true);
  pauseButton.onclick = () => setPlaying(false);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) setPlaying(false);
  });
  if (action) {
    viewport.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button') || finished) return;
      if (!playing) setPlaying(true);
      else action();
    });
  }
  document.addEventListener('keydown', (event) => {
    const code = arcadeKey(event);
    if (
      finished ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      (code !== 'KeyP' &&
        event.target.closest('a,summary,button:not([data-key])'))
    )
      return;
    const jump = action && ['KeyW', 'ArrowUp', 'Space'].includes(code);
    if (!jump && code !== 'KeyP' && code !== 'Space') return;
    event.preventDefault();
    if (event.repeat) return;
    if (jump && playing) action();
    else setPlaying(!playing);
  });
}

// Sun and moon share one arc. During twilight the outgoing disc travels
// beyond the right edge before the incoming one rises from the left.
function runnerSky(field) {
  const sky = field.querySelector('.sky');
  const dino = field.querySelector('.dino');
  const orbit = field.querySelector('.orbit');
  const sun = orbit.querySelector('.sun');
  const moon = orbit.querySelector('.moon');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const smooth = (t) => t * t * (3 - 2 * t);

  return (elapsed) => {
    const phase = elapsed % 24;
    const night = Math.floor(elapsed / 24) % 2 === 1;
    const twilight = smooth(Math.max(0, (phase - 18) / 6));
    const darkness = night ? 1 - twilight : twilight;
    sky.style.opacity = darkness;
    dino?.style.setProperty('--moonlight', darkness);
    field.classList.toggle('night', night);

    if (
      reduced.matches ||
      document.documentElement.classList.contains('reduce')
    ) {
      orbit.style.transform = 'translate(64%, 17%)';
      sun.style.opacity = 1 - darkness;
      moon.style.opacity = darkness;
      return;
    }

    const rising = phase >= 21;
    const showMoon = night !== rising;
    sun.style.opacity = showMoon ? 0 : 1;
    moon.style.opacity = showMoon ? 1 : 0;
    // A slow sweep overhead, with faster motion near the horizon.
    let x;
    if (phase < 18) x = 0.32 + 0.36 * smooth(phase / 18);
    else if (!rising) x = 0.68 + 0.47 * smooth((phase - 18) / 3);
    else x = -0.15 + 0.47 * smooth((phase - 21) / 3);
    const y = 0.16 + 0.56 * (x - 0.5) ** 2;
    orbit.style.transform = `translate(${100 * x}%, ${100 * y}%)`;
  };
}

// Keep obstacle movement and collision checks on the same simulation clock.
function connectRunner(step, action, start = () => {}) {
  let last;
  let elapsed = 0;
  const updateSky = runnerSky(viewport.querySelector('.field'));
  updateSky(0);
  function frame(now) {
    if (playing && last !== undefined) {
      let dt = Math.min(0.075, (now - last) / 1000);
      while (dt > 0 && playing) {
        const tick = Math.min(1 / 90, dt);
        step(tick);
        elapsed += tick;
        dt -= tick;
      }
      updateSky(elapsed);
    }
    last = playing ? now : undefined;
    if (!finished) requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {
    last = undefined;
  });
  connectGame(() => {
    start();
    requestAnimationFrame(frame);
  }, action);
}
