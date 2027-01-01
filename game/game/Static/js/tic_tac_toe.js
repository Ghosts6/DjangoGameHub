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

//game logic

const moves = [];
let currentPlayer = 1;
let cellState = [
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 0],
];

function cellClick(row, col) {
  if (finished || cellState[row][col] !== 0) {
    return;
  }

  moves.push(row * 3 + col);
  const cell = document.querySelector(
    `.cell[data-row="${row}"][data-col="${col}"]`,
  );
  const svgSize = 80;

  if (currentPlayer === 1) {
    cell.innerHTML = `<svg class="circle" viewBox="0 0 100 100" width="${svgSize}" height="${svgSize}">
                            <circle cx="50" cy="50" r="40" fill="none" stroke="#7ee5ff" stroke-width="10"></circle>
                          </svg>`;
    cellState[row][col] = 1;
  } else {
    cell.innerHTML = `<svg class="cross" viewBox="0 0 100 100" width="${svgSize}" height="${svgSize}">
                            <line x1="10" y1="10" x2="90" y2="90" stroke="#ff89c6" stroke-width="8"></line>
                            <line x1="90" y1="10" x2="10" y2="90" stroke="#ff89c6" stroke-width="8"></line>
                          </svg>`;
    cellState[row][col] = 2;
  }

  cell.setAttribute(
    'aria-label',
    cell
      .getAttribute('aria-label')
      .replace('empty', currentPlayer === 1 ? 'O' : 'X'),
  );
  cell.setAttribute('aria-disabled', 'true');
  currentPlayer = 3 - currentPlayer;
  const turn = document.getElementById('turn');
  turn.textContent =
    currentPlayer === 1 ? 'Player 1 · O to move' : 'Player 2 · X to move';
  turn.style.color = currentPlayer === 1 ? '#7ee5ff' : '#ff89c6';

  checkGameStatus();
}

document.querySelectorAll('.cell').forEach((cell) => {
  const row = parseInt(cell.getAttribute('data-row'));
  const col = parseInt(cell.getAttribute('data-col'));

  cell.addEventListener('click', () => cellClick(row, col));
});

// The same line definitions decide the outcome and draw every winning line.
const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
const cells = [...document.querySelectorAll('.cell')];

function checkGameStatus() {
  const winner = 3 - currentPlayer;
  const wins = lines.filter((line) =>
    line.every((i) => cellState[Math.floor(i / 3)][i % 3] === winner),
  );
  if (!wins.length && moves.length < 9) {
    arcadeSound('bounce');
    return;
  }
  finished = true;
  stopStopwatch();
  const result = wins.length ? 'Player ' + winner + ' wins!' : 'Draw!';
  const turn = document.querySelector('#turn');
  turn.textContent = result;
  turn.style.color = wins.length
    ? winner === 1
      ? '#7ee5ff'
      : '#ff89c6'
    : 'var(--ink)';
  for (const line of wins) drawWin(line, turn.style.color);
  arcadeSound(wins.length ? (winner === 1 ? 'o-win' : 'x-win') : 'draw');
  activeMs = seconds * 1000;
  saveScore('tic_tac', 0, replay, moves);
  // Leave the board visible while the strike is drawn, before showing the dialog.
  setTimeout(() => showResult(result), wins.length ? 1200 : 550);
}

function drawWin(line, color) {
  for (const i of line) cells[i].classList.add('winning-cell');
  const svg = document.querySelector('.win-overlay');
  const strike = document.createElementNS(svg.namespaceURI, 'line');
  // Normalized coordinates keep the strike aligned after resizing or rotating.
  const center = (i) => [i % 3, Math.floor(i / 3)].map((v) => 50 + v * 100);
  const from = center(line[0]),
    to = center(line[2]);
  for (const [i, axis] of ['x', 'y'].entries()) {
    const extension = (to[i] - from[i]) * 0.16;
    strike.setAttribute(axis + '1', from[i] - extension);
    strike.setAttribute(axis + '2', to[i] + extension);
  }
  strike.setAttribute('pathLength', '1');
  strike.setAttribute('stroke', color);
  svg.append(strike);
}

startStopwatch();
