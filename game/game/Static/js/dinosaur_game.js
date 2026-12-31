const dino = document.querySelector('.dino');
const cactus = document.querySelector('.cactus');
const scoreboard = document.querySelector('#score');
let score = 0;

function jump() {
  if (playing && !dino.classList.contains('jump')) {
    arcadeSound('bounce');
    dino.classList.add('jump');
  }
}
dino.addEventListener('animationend', (event) => {
  if (event.animationName === 'jump') dino.classList.remove('jump');
});

let elapsed = 0;
let lastFrame;
function gameLoop(now) {
  if (playing) {
    if (lastFrame !== undefined) elapsed += now - lastFrame;
    const points = Math.floor(elapsed / 2000);
    if (points !== score) {
      score = points;
      scoreboard.textContent = score;
    }
    const runner = dino.getBoundingClientRect();
    const obstacle = cactus.getBoundingClientRect();
    if (
      runner.bottom > obstacle.top &&
      runner.top < obstacle.bottom &&
      runner.right > obstacle.left &&
      runner.left < obstacle.right
    ) {
      showResult('Game over', 'dinosaur', score);
      return;
    }
  }
  lastFrame = playing ? now : undefined;
  requestAnimationFrame(gameLoop);
}
document.addEventListener('visibilitychange', () => {
  lastFrame = undefined;
});
connectGame(() => requestAnimationFrame(gameLoop), jump);
