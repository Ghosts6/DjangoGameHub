let timer;
let seconds = 0;

function updateStopwatch() {
    seconds++;
    const hours = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const minutes = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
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

// Flappy Bird Game Logic
var hole = document.getElementById("hole");
var block = document.getElementById("block");
var character = document.getElementById("character");
var scoreElement = document.getElementById("score");
var game = document.querySelector('.game');
var jumping = false;
var counter = 0;
var isGameRunning = true;
var isGameOver = false;
var velocity = 0;
var gravity = 0.3;
var jumpStrength = 8;
var blockAnimation = block.style.animation;
var holeAnimation = hole.style.animation;
var gameAnimation = game.style.animation;

hole.addEventListener('animationiteration', () => {
    if (isGameRunning) {
        var random = -((Math.random() * 400) + 350);
        hole.style.top = random + "px";
        counter++;
        updateScore();
    }
});

setInterval(function() {
    if (!isGameRunning) return;

    var characterTop = parseFloat(window.getComputedStyle(character).getPropertyValue("top"));
    velocity += gravity;
    character.style.top = (characterTop + velocity) + "px";

    var blockLeft = parseInt(window.getComputedStyle(block).getPropertyValue("left"));
    var holeTop = parseInt(window.getComputedStyle(hole).getPropertyValue("top"));
    var cTop = -(700 - characterTop);

    if ((characterTop > 630) || ((blockLeft < 20) && (blockLeft > -50) && ((cTop < holeTop) || (cTop > holeTop + 150)))) {
        endGame();
    }
}, 10);

function jump() {
    if (!isGameRunning) return;
    velocity = -jumpStrength;
}

document.addEventListener('keydown', function(event) {
    if (!isGameRunning) return;
    if (event.key === 'w' || event.key === 'ArrowUp' || event.key === ' ') {
        jump();
    }
});

function updateScore() {
    scoreElement.innerText = counter;
}

function endGame() {
    if (isGameOver) return;

    block.style.animation = 'none';
    hole.style.animation = 'none';
    game.style.animation = 'none';

    const gameOverPopup = document.createElement('div');
    gameOverPopup.className = 'game-over-popup';

    const gameOverMessage = document.createElement('p');
    gameOverMessage.innerText = `Game Over! Your score: ${counter}`;
    gameOverPopup.appendChild(gameOverMessage);

    const buttonsContainer = document.createElement('div');
    buttonsContainer.className = 'buttons-container';

    const playAgainButton = document.createElement('button');
    playAgainButton.innerText = 'Play Again';
    playAgainButton.addEventListener('click', () => {
        resetGame();
        document.body.removeChild(gameOverPopup);
    });

    const homeButton = document.createElement('button');
    homeButton.innerText = 'Home';
    homeButton.addEventListener('click', () => {
        window.location.href = '/';
    });

    const topScoreButton = document.createElement('button');
    topScoreButton.innerText = 'Top Score';
    topScoreButton.addEventListener('click', () => {
        window.location.href = '/top_scores/';
    });

    buttonsContainer.appendChild(playAgainButton);
    buttonsContainer.appendChild(homeButton);
    buttonsContainer.appendChild(topScoreButton);

    gameOverPopup.appendChild(buttonsContainer);
    document.body.appendChild(gameOverPopup);

    isGameRunning = false;
    isGameOver = true;
    stopStopwatch();
    saveScore('flappy_bird', counter, playAgainButton);
}

function resetGame() {
    startStopwatch();
    counter = 0;
    isGameRunning = true;
    isGameOver = false;
    velocity = 0;
    scoreElement.innerText = counter;
    character.style.top = "200px";
    block.style.animation = blockAnimation;
    hole.style.animation = holeAnimation;
    game.style.animation = gameAnimation;
}

game.addEventListener('click', jump);
startStopwatch();
