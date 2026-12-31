// game logic
let snakeSegments = [];

function setRandomPosition(fruit) {
  const container = document.querySelector('.game-container');
  const gridSize = 20;
  const occupied = new Set(snakeSegments.map((s) => s.left + ',' + s.top));
  for (const other of container.querySelectorAll('.fruit')) {
    if (other !== fruit && other.style.display !== 'none') {
      occupied.add(
        parseInt(other.style.left) + ',' + parseInt(other.style.top),
      );
    }
  }
  const free = [];
  for (let x = 0; x + gridSize <= container.clientWidth; x += gridSize) {
    for (let y = 0; y + gridSize <= container.clientHeight; y += gridSize) {
      if (!occupied.has(x + ',' + y)) free.push([x, y]);
    }
  }
  if (!free.length) {
    fruit.style.display = 'none';
    return;
  }
  const [newX, newY] = free[Math.floor(Math.random() * free.length)];
  fruit.style.position = 'absolute';
  fruit.style.left = `${newX}px`;
  fruit.style.top = `${newY}px`;
}

document.addEventListener('DOMContentLoaded', function () {
  // Global elements
  const elements = {
    container: document.querySelector('.game-container'),
    snakeContainer: document.querySelector('.snake-container'),
    scoreDisplay: document.getElementById('score'),
    fruits: document.querySelectorAll('.fruit'),
  };

  // Game state object
  const game = {
    isOver: false,
    isRunning: false,
    direction: { x: 0, y: 0 },
    nextDirection: { x: 0, y: 0 },
    gridSize: 20,
    snakeSize: 5,
    speed: 150,
    score: 0,
  };

  // Initialize fruits
  elements.fruits.forEach((fruit) => {
    fruit.style.display = 'block';
  });

  const fruits = document.querySelectorAll('.fruit');

  function eatFruit(fruit) {
    const points = parseInt(fruit.getAttribute('data-points'));
    arcadeSound('coin');
    game.score += points;
    elements.scoreDisplay.innerText = game.score;

    // Grow snake - add segment at tail position
    const tail = snakeSegments[snakeSegments.length - 1];
    const newSegment = createSnakeSegment();
    snakeSegments.push({
      element: newSegment,
      left: tail.left,
      top: tail.top,
    });
    elements.snakeContainer.appendChild(newSegment);

    // Move fruit to new position
    setRandomPosition(fruit);
  }

  // Advance fruit timers on game ticks so pause also freezes the board.
  let bananaTime = 0;
  function tickBananas() {
    const previous = bananaTime;
    bananaTime = (bananaTime + game.speed) % 15000;
    if (previous < 10000 && bananaTime >= 10000) {
      for (const banana of document.querySelectorAll('.banana'))
        banana.style.display = 'none';
    } else if (bananaTime < previous) {
      for (const banana of document.querySelectorAll('.banana')) {
        banana.style.display = 'block';
        setRandomPosition(banana);
      }
    }
  }

  // Draw between grid positions without changing collision or fruit timing.
  function drawSnake(progress) {
    snakeSegments.forEach(({ element, left, top }, i) => {
      const leader = snakeSegments[i - 1];
      const dx = leader ? leader.left - left : game.direction.x;
      const dy = leader ? leader.top - top : game.direction.y;
      const x = left + dx * progress;
      const y = top + dy * progress;
      element.style.transform = `translate3d(${x}px,${y}px,0) rotate(${Math.atan2(dy, dx)}rad)`;
    });
  }

  function createSnakeSegment() {
    const segment = document.createElement('div');
    segment.className = 'snake-segment';
    segment.style.position = 'absolute';
    segment.style.left = segment.style.top = '0';
    return segment;
  }

  function createSnake() {
    elements.snakeContainer.innerHTML = '';
    snakeSegments.length = 0;

    // Calculate starting position (centered)
    const initialX =
      Math.floor(elements.container.clientWidth / (2 * game.gridSize)) *
      game.gridSize;
    const initialY =
      Math.floor(elements.container.clientHeight / (2 * game.gridSize)) *
      game.gridSize;

    // Create head
    const head = createSnakeSegment();
    snakeSegments.push({ element: head, left: initialX, top: initialY });
    elements.snakeContainer.appendChild(head);

    // Create body
    for (let i = 1; i < game.snakeSize; i++) {
      const bodySegment = createSnakeSegment();
      snakeSegments.push({
        element: bodySegment,
        left: initialX - i * (startLeft ? -game.gridSize : game.gridSize),
        top: initialY,
      });
      elements.snakeContainer.appendChild(bodySegment);
    }
  }

  function updateSnake() {
    if (!playing || !game.isRunning) return;

    tickBananas();

    // Move body segments
    for (let i = snakeSegments.length - 1; i > 0; i--) {
      snakeSegments[i].left = snakeSegments[i - 1].left;
      snakeSegments[i].top = snakeSegments[i - 1].top;
    }

    // Move head
    snakeSegments[0].left += game.direction.x;
    snakeSegments[0].top += game.direction.y;

    game.direction = game.nextDirection;

    // Check collisions
    if (checkCollisionWithBorders() || checkCollisionWithItself()) {
      endGame();
      return;
    }

    checkCollisionWithFruits();
  }

  function checkCollisionWithFruits() {
    const head = snakeSegments[0];
    fruits.forEach((fruit) => {
      // Only check visible fruits
      if (fruit.style.display === 'none') return;

      const fruitLeft = parseInt(fruit.style.left);
      const fruitTop = parseInt(fruit.style.top);

      if (head.left === fruitLeft && head.top === fruitTop) {
        eatFruit(fruit);
      }
    });
  }

  let previousFrame;
  let elapsed = 0;
  function frame(now) {
    if (playing) {
      if (previousFrame === undefined && elapsed === 0)
        game.direction = game.nextDirection;
      elapsed += Math.min(100, now - (previousFrame ?? now));
      if (elapsed >= game.speed) {
        elapsed -= game.speed;
        updateSnake();
      }
      if (!game.isOver) drawSnake(elapsed / game.speed);
    }
    previousFrame = playing ? now : undefined;
    if (!game.isOver) requestAnimationFrame(frame);
  }

  function checkCollisionWithBorders() {
    const head = snakeSegments[0];
    const containerRect = elements.container;

    return (
      head.left < 0 ||
      head.top < 0 ||
      head.left + game.gridSize > containerRect.clientWidth ||
      head.top + game.gridSize > containerRect.clientHeight
    );
  }

  function checkCollisionWithItself() {
    const head = snakeSegments[0];
    for (let i = 4; i < snakeSegments.length; i++) {
      if (
        head.left === snakeSegments[i].left &&
        head.top === snakeSegments[i].top
      ) {
        return true;
      }
    }
    return false;
  }

  function endGame() {
    if (!game.isRunning || game.isOver) return;

    game.isRunning = false;
    game.isOver = true;

    showResult('Game over', 'snake', game.score);
  }

  function steer(key) {
    if (game.isOver) return;
    if (!started) {
      startLeft = key === 'a' || key === 'arrowleft';
      setPlaying(true);
    }
    if (!playing) return;

    // Determine new direction based on key press
    let newDirection = { ...game.direction };

    switch (key) {
      case 'w':
      case 'arrowup':
        if (game.direction.y !== game.gridSize) {
          newDirection = { x: 0, y: -game.gridSize };
        }
        break;
      case 's':
      case 'arrowdown':
        if (game.direction.y !== -game.gridSize) {
          newDirection = { x: 0, y: game.gridSize };
        }
        break;
      case 'a':
      case 'arrowleft':
        if (game.direction.x !== game.gridSize) {
          newDirection = { x: -game.gridSize, y: 0 };
        }
        break;
      case 'd':
      case 'arrowright':
        if (game.direction.x !== -game.gridSize) {
          newDirection = { x: game.gridSize, y: 0 };
        }
        break;
    }

    // Update next direction (will be applied on next game tick)
    game.nextDirection = newDirection;
  }

  let startLeft = false;
  function startGame() {
    // Reset game state
    game.isRunning = true;
    game.isOver = false;
    game.score = 0;

    game.direction = { x: startLeft ? -game.gridSize : game.gridSize, y: 0 };
    game.nextDirection = { ...game.direction };

    // Reset score and create new snake
    elements.scoreDisplay.innerText = '0';
    createSnake();

    drawSnake(0);

    // Start game loop
    requestAnimationFrame(frame);

    // Reset and show fruits
    fruits.forEach((fruit) => {
      fruit.style.display = 'block';
      setRandomPosition(fruit);
    });
  }

  document.addEventListener('keydown', (event) => {
    const key = arcadeKey(event).replace('Key', '').toLowerCase();
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      ![
        'w',
        'a',
        's',
        'd',
        'arrowup',
        'arrowdown',
        'arrowleft',
        'arrowright',
      ].includes(key)
    )
      return;
    event.preventDefault();
    steer(key);
  });
  document.querySelectorAll('[data-key]').forEach((button) => {
    button.onclick = () => steer(button.dataset.key);
  });
  let origin;
  elements.container.addEventListener('pointerdown', (event) => {
    origin = [event.clientX, event.clientY];
    elements.container.setPointerCapture(event.pointerId);
  });
  elements.container.addEventListener('pointermove', (event) => {
    if (!origin || !elements.container.hasPointerCapture(event.pointerId))
      return;
    const dx = event.clientX - origin[0],
      dy = event.clientY - origin[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    steer(
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? 'arrowright'
          : 'arrowleft'
        : dy > 0
          ? 'arrowdown'
          : 'arrowup',
    );
    origin = null;
  });
  createSnake();
  drawSnake(0);
  fruits.forEach(setRandomPosition);
  connectGame(startGame);
});
