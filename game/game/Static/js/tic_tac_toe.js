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

  arcadeSound('bounce');
  moves.push(row * 3 + col);
  const cell = document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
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
    cell.getAttribute('aria-label').replace('empty', currentPlayer === 1 ? 'O' : 'X'),
  );
  cell.setAttribute('aria-disabled', 'true');
  currentPlayer = 3 - currentPlayer;
  const turn = document.getElementById('turn');
  turn.textContent = currentPlayer === 1 ? 'Player 1 · O to move' : 'Player 2 · X to move';
  turn.style.color = currentPlayer === 1 ? '#7ee5ff' : '#ff89c6';

  checkGameStatus();
}

document.querySelectorAll('.cell').forEach((cell) => {
  const row = parseInt(cell.getAttribute('data-row'));
  const col = parseInt(cell.getAttribute('data-col'));

  cell.addEventListener('click', () => cellClick(row, col));
});

function checkForWinner() {
  for (let i = 0; i < 3; i++) {
    if (
      cellState[i][0] !== 0 &&
      cellState[i][0] === cellState[i][1] &&
      cellState[i][1] === cellState[i][2]
    ) {
      return cellState[i][0];
    }
  }

  for (let i = 0; i < 3; i++) {
    if (
      cellState[0][i] !== 0 &&
      cellState[0][i] === cellState[1][i] &&
      cellState[1][i] === cellState[2][i]
    ) {
      return cellState[0][i];
    }
  }

  if (
    cellState[0][0] !== 0 &&
    cellState[0][0] === cellState[1][1] &&
    cellState[1][1] === cellState[2][2]
  ) {
    return cellState[0][0];
  }

  if (
    cellState[0][2] !== 0 &&
    cellState[0][2] === cellState[1][1] &&
    cellState[1][1] === cellState[2][0]
  ) {
    return cellState[0][2];
  }

  return 0;
}

function checkForDraw() {
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (cellState[i][j] === 0) {
        return false;
      }
    }
  }
  return true;
}

function checkGameStatus() {
  const winner = checkForWinner();

  if (winner !== 0) {
    endGame(winner);
  } else if (checkForDraw()) {
    endGame(0);
  }
}

function endGame(winner) {
  stopStopwatch();
  if (winner) highlightWinningCells(winner);
  const result = winner ? 'Player ' + winner + ' wins!' : 'Draw!';
  document.querySelector('#turn').textContent = result;
  activeMs = seconds * 1000;
  saveScore('tic_tac', 0, replay, moves);
  showResult(result);
}

function highlightWinningCells(winner) {
  let winningCells = [];

  for (let i = 0; i < 3; i++) {
    if (cellState[i][0] === winner && cellState[i][1] === winner && cellState[i][2] === winner) {
      winningCells = [
        [i, 0],
        [i, 1],
        [i, 2],
      ];
    }
  }

  for (let i = 0; i < 3; i++) {
    if (cellState[0][i] === winner && cellState[1][i] === winner && cellState[2][i] === winner) {
      winningCells = [
        [0, i],
        [1, i],
        [2, i],
      ];
    }
  }

  if (cellState[0][0] === winner && cellState[1][1] === winner && cellState[2][2] === winner) {
    winningCells = [
      [0, 0],
      [1, 1],
      [2, 2],
    ];
  }

  if (cellState[0][2] === winner && cellState[1][1] === winner && cellState[2][0] === winner) {
    winningCells = [
      [0, 2],
      [1, 1],
      [2, 0],
    ];
  }

  for (const [row, col] of winningCells) {
    const cell = document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
    drawLineOnCell(cell, winner);
  }
}

function drawLineOnCell(cell, winner) {
  cell.classList.add('winning-cell', winner === 1 ? 'player1' : 'player2');
}

startStopwatch();
