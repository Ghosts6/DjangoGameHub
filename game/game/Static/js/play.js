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
