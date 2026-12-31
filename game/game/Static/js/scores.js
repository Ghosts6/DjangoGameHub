// A round can be recorded once. Wait for its replacement before restarting.
async function saveScore(game, score, restart, moves) {
    restart.disabled = true;
    const token = document.body.dataset.round;
    try {
        const response = await fetch('/save_score/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': document.querySelector('[name=csrfmiddlewaretoken]').value
            },
            body: JSON.stringify({game, score, moves, seconds: Math.floor(activeMs / 1000), round: token}),
            keepalive: true,
            signal: AbortSignal.timeout(10000)
        });
        const data = await response.json();
        if (!response.ok || !data.round) throw new Error();
        document.body.dataset.round = data.round;
        document.querySelector('#rewards').textContent = data.rewards.join(' · ');
        const leader = document.querySelector('[data-best]');
        if (leader && score > Number(leader.dataset.best)) {
            leader.dataset.best = score;
            leader.textContent = document.getElementById('playerName').innerText + ' - ' + score;
        }
    } catch {
        const warning = document.createElement('p');
        warning.setAttribute('role', 'alert');
        warning.textContent = 'Score could not be confirmed. Play again to reload.';
        restart.closest('.game-over-popup').appendChild(warning);
        restart.addEventListener('click', event => {
            event.stopImmediatePropagation();
            location.reload();
        }, {capture: true});
    } finally {
        restart.disabled = false;
    }
}
