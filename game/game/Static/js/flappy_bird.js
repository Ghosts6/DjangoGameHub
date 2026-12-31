// Flappy Bird Game Logic
var hole = document.getElementById('hole');
var block = document.getElementById('block');
var character = document.getElementById('character');
var scoreElement = document.getElementById('score');

var counter = 0;
var velocity = 0;
var gravity = 0.3;
var jumpStrength = 8;

hole.addEventListener('animationiteration', () => {
  if (playing) {
    var random = -(Math.random() * 400 + 350);
    hole.style.top = random + 'px';
    counter++;
    updateScore();
  }
});

setInterval(function () {
  if (!playing) return;

  var characterTop = parseFloat(window.getComputedStyle(character).getPropertyValue('top'));
  velocity += gravity;
  if (characterTop + velocity < 0) velocity = -characterTop;
  character.style.top = characterTop + velocity + 'px';

  var blockLeft = parseInt(window.getComputedStyle(block).getPropertyValue('left'));
  var holeTop = parseInt(window.getComputedStyle(hole).getPropertyValue('top'));
  var cTop = -(700 - characterTop);

  if (
    characterTop > 630 ||
    (blockLeft < 20 && blockLeft > -50 && (cTop < holeTop || cTop > holeTop + 150))
  ) {
    endGame();
  }
}, 10);

function jump() {
  if (!playing) return;
  arcadeSound('bounce');
  velocity = -jumpStrength;
}

function updateScore() {
  scoreElement.textContent = counter;
}

function endGame() {
  showResult('Game over', 'flappy_bird', counter);
}

connectGame(jump, jump);
