let timer;
let seconds = 0;

function updateStopwatch() {
  seconds++;
  const hours = Math.floor(seconds / 3600)
    .toString()
    .padStart(2, '0');
  const minutes = Math.floor((seconds % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  document.getElementById('clock').innerText = `${hours}:${minutes}:${secs}`;
}

function startStopwatch() {
  seconds = 0;
  document.getElementById('clock').innerText = '00:00:00';
  timer = setInterval(updateStopwatch, 1000);
}

function stopStopwatch() {
  clearInterval(timer);
}

let gameState = {
  lastGuess: null,
  isCelebrating: false,
};

function celebrateVictory(characterName) {
  if (gameState.isCelebrating) return;
  gameState.isCelebrating = true;

  document
    .querySelectorAll('.victory-overlay, .victory-message, .confetti, .firework, .star-burst, .sparkle')
    .forEach((el) => el.remove());

  document.body.classList.add('victory-mode');

  const overlay = document.createElement('div');
  overlay.className = 'victory-overlay';
  document.body.appendChild(overlay);

  const victoryMessage = document.createElement('div');
  victoryMessage.className = 'victory-message';
  victoryMessage.innerHTML = `
        <h2>🎉 I Got It! 🎉</h2>
        <p>Your character was:</p>
        <div class="victory-character"></div>
        <p style="margin-top: 30px; font-size: 1.4em;">I knew it! 😎</p>
    `;
  victoryMessage.querySelector('.victory-character').textContent = characterName;
  document.body.appendChild(victoryMessage);

  createConfetti();
  createFireworks();
  createStarBurst();
  createSparkles();

  const container = document.querySelector('.akinator-container');
  container.classList.add('celebrate-guess');

  setTimeout(() => {
    overlay.style.animation = 'fadeOut 0.5s ease forwards';
    victoryMessage.style.animation = 'fadeOut 0.5s ease forwards';
    setTimeout(() => {
      overlay.remove();
      victoryMessage.remove();
      document.body.classList.remove('victory-mode');
      container.classList.remove('celebrate-guess');
      gameState.isCelebrating = false;
    }, 500);
  }, 5000);
}

function createConfetti() {
  const colors = [
    '#ff6b6b',
    '#4ecdc4',
    '#45b7d1',
    '#f9ca24',
    '#6c5ce7',
    '#a29bfe',
    '#fd79a8',
    '#fdcb6e',
  ];
  const confettiCount = 100;

  for (let i = 0; i < confettiCount; i++) {
    setTimeout(() => {
      const confetti = document.createElement('div');
      confetti.className = 'confetti';
      confetti.style.left = Math.random() * 100 + 'vw';
      confetti.style.top = '-10px';
      confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      confetti.style.width = Math.random() * 10 + 5 + 'px';
      confetti.style.height = Math.random() * 10 + 5 + 'px';
      confetti.style.animationDelay = Math.random() * 2 + 's';
      confetti.style.animationDuration = Math.random() * 2 + 2 + 's';
      const shapes = ['rotate(45deg)', 'rotate(0deg)', 'rotate(90deg)'];
      confetti.style.transform = shapes[Math.floor(Math.random() * shapes.length)];
      document.body.appendChild(confetti);
      setTimeout(() => confetti.remove(), 5000);
    }, i * 30);
  }
}

function createFireworks() {
  const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'];
  const fireworkCount = 8;
  for (let i = 0; i < fireworkCount; i++) {
    setTimeout(() => {
      const firework = document.createElement('div');
      firework.className = 'firework';
      firework.style.left = Math.random() * 80 + 10 + '%';
      firework.style.top = Math.random() * 60 + 20 + '%';
      firework.style.color = colors[Math.floor(Math.random() * colors.length)];
      firework.style.setProperty('--x', Math.random() * 200 - 100 + 'px');
      firework.style.setProperty('--y', Math.random() * 200 - 100 + 'px');
      document.body.appendChild(firework);
      setTimeout(() => firework.remove(), 2000);
    }, i * 300);
  }
}

function createStarBurst() {
  const starBurst = document.createElement('div');
  starBurst.className = 'star-burst';
  const starCount = 12;
  const radius = 150;
  for (let i = 0; i < starCount; i++) {
    const star = document.createElement('div');
    star.className = 'star';
    const angle = (i / starCount) * Math.PI * 2;
    const tx = Math.cos(angle) * radius;
    const ty = Math.sin(angle) * radius;
    star.style.setProperty('--tx', tx + 'px');
    star.style.setProperty('--ty', ty + 'px');
    star.style.animationDelay = i * 0.05 + 's';
    starBurst.appendChild(star);
  }
  document.body.appendChild(starBurst);
  setTimeout(() => starBurst.remove(), 2000);
}

function createSparkles() {
  const sparkleCount = 50;
  for (let i = 0; i < sparkleCount; i++) {
    setTimeout(() => {
      const sparkle = document.createElement('div');
      sparkle.className = 'sparkle';
      sparkle.style.left = Math.random() * 100 + '%';
      sparkle.style.top = Math.random() * 100 + '%';
      sparkle.style.animationDelay = Math.random() + 's';
      sparkle.style.animationDuration = Math.random() * 1 + 1 + 's';
      document.body.appendChild(sparkle);
      setTimeout(() => sparkle.remove(), 3000);
    }, i * 40);
  }
}

const style = document.createElement('style');
style.textContent = `@keyframes fadeOut { to { opacity: 0; } }`;
document.head.appendChild(style);

document.addEventListener('DOMContentLoaded', () => {
  const akinatorQuestion = document.getElementById('akinator-question');
  const answerButtons = document.getElementById('answer-buttons');
  const guessArea = document.getElementById('guess-area');
  const akinatorGuess = document.getElementById('akinator-guess');
  const startGameBtn = document.getElementById('start-game-btn');
  const resetGameBtn = document.getElementById('reset-game-btn');
  const csrfToken = document.querySelector('[name=csrfmiddlewaretoken]').value;

  function updateUI(data) {
    if (data.guess) {
      gameState.lastGuess = data.guess;
      akinatorQuestion.textContent = 'Is your character...';
      akinatorGuess.textContent = data.guess;
      guessArea.style.display = 'block';
      answerButtons.style.display = 'none';
      startGameBtn.style.display = 'none';
      resetGameBtn.style.display = 'block';
    } else if (data.question) {
      akinatorQuestion.textContent = data.question;
      guessArea.style.display = 'none';
      answerButtons.style.display = 'block';
      startGameBtn.style.display = 'none';
      resetGameBtn.style.display = 'block';
    } else {
      akinatorQuestion.textContent = 'Think of a character, and I will try to guess it!';
      guessArea.style.display = 'none';
      answerButtons.style.display = 'none';
      startGameBtn.style.display = 'block';
      resetGameBtn.style.display = 'none';
    }
  }

  const controls = document.querySelectorAll('.akinator-container button');
  async function sendAnswer(answer) {
    const previous = akinatorQuestion.textContent;
    const error = document.querySelector('#ai-error');
    error.textContent = '';
    controls.forEach((button) => (button.disabled = true));
    akinatorQuestion.textContent = 'Thinking…';
    akinatorQuestion.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch('/akinator/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfToken },
        body: JSON.stringify({ answer }),
      }).catch(() => null);
      if (!response) {
        akinatorQuestion.textContent = previous;
        error.textContent = 'Couldn’t reach GameHub. Check your connection and try again.';
        return;
      }
      const data = await response.json().catch(() => null);
      if (!response.ok || !(data?.question || data?.guess || data?.success)) {
        akinatorQuestion.textContent = previous;
        const fallback = response.status === 403
          ? 'Your session may have expired. Refresh the page and sign in again.'
          : response.status === 429
            ? 'Too many requests. Please wait a minute and try again.'
            : 'Akinator is temporarily unavailable. Please try again.';
        error.textContent = data?.error || fallback;
      } else if (data.success) {
        stopStopwatch();
        guessArea.style.display = 'none';
        akinatorQuestion.textContent = 'Guessed correctly! ' + gameState.lastGuess + ' ' + (data.rewards || []).join(' · ');
        arcadeSound('coin');
        if (!document.documentElement.classList.contains('reduce') && !matchMedia('(prefers-reduced-motion: reduce)').matches)
          celebrateVictory(gameState.lastGuess);
      } else {
        if (answer === 'start_game') startStopwatch();
        updateUI(data);
      }
    } finally {
      akinatorQuestion.removeAttribute('aria-busy');
      controls.forEach((button) => (button.disabled = false));
    }
  }

  startGameBtn.addEventListener('click', () => sendAnswer('start_game'));
  for (const area of [answerButtons, guessArea]) {
    area.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-answer]');
      if (button && !button.disabled) sendAnswer(button.dataset.answer);
    });
  }
  resetGameBtn.addEventListener('click', () => {
    stopStopwatch();
    document.querySelector('#ai-error').textContent = '';
    document.querySelector('#clock').textContent = '00:00:00';
    gameState.lastGuess = null;
    updateUI({});
  });
  updateUI({});
});
