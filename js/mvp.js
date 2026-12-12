import { BOARD, createRun, serve, tick } from './one-board.js';

const welcome = document.querySelector('#welcome');
const title = document.querySelector('#title');
const intro = document.querySelector('#intro');
const play = document.querySelector('#play');
const board = document.querySelector('#board');
const canvas = document.querySelector('#gameCanvas');
const serveButton = document.querySelector('#serve');
const bricksLeft = document.querySelector('#bricks-left');
const livesLeft = document.querySelector('#lives-left');
const score = document.querySelector('#score');
const finalScore = document.querySelector('#final-score');
const bonusTimer = document.querySelector('#bonus-timer');
const muteButton = document.querySelector('#mute');
const status = document.querySelector('#status');
const ctx = canvas.getContext('2d');
const lifeIcons = Array.from({ length: BOARD.lives }, () => document.createElement('span'));
document.querySelector('#life-icons').replaceChildren(...lifeIcons);

const ticksPerSecond = 60;
const tickMs = 1000 / ticksPerSecond;
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const cueVolume = 0.08;
const keys = new Set();
let audio, audioOutput;
let muted = false;
let pointerX = null;
let run = null;
let previousFrame = null;
let elapsed = 0;
let flash = null;

function unlockSound() {
    if (muted || muteButton.hidden) return;
    try {
        if (!audio) {
            const context = new AudioEngine();
            audioOutput = context.createGain();
            audioOutput.gain.value = cueVolume;
            audioOutput.connect(context.destination);
            audio = context;
        }
        if (audio.state !== 'running') audio.resume().catch(() => {});
    } catch {
        muteButton.hidden = true;
    }
}

function playCue(caught) {
    if (muted || audio?.state !== 'running') return;
    const start = audio.currentTime;
    const end = start + (caught ? 0.19 : 0.075);
    const tone = audio.createOscillator();
    const envelope = audio.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(caught ? 560 : 350, start);
    tone.frequency.exponentialRampToValueAtTime(caught ? 925 : 240, end);
    envelope.gain.setValueAtTime(0.001, start);
    envelope.gain.exponentialRampToValueAtTime(1, start + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.001, end);
    tone.connect(envelope);
    envelope.connect(audioOutput);
    tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
    tone.start(start);
    tone.stop(end);
}

function drawDiamond(x, y, radius) {
    ctx.beginPath();
    ctx.moveTo(x, y - radius);
    ctx.lineTo(x + radius, y);
    ctx.lineTo(x, y + radius);
    ctx.lineTo(x - radius, y);
    ctx.closePath();
    ctx.fill();
}

function draw(now) {
    ctx.clearRect(0, 0, BOARD.width, BOARD.height);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0b241a';
    for (const brick of run.bricks) {
        if (brick.destroyed) continue;
        ctx.fillStyle = brick.marked ? '#f6bf55' : '#408361';
        ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
        ctx.strokeRect(brick.x, brick.y, brick.width, brick.height);
        if (brick.marked) {
            ctx.fillStyle = '#0b241a';
            drawDiamond(brick.x + brick.width / 2, brick.y + brick.height / 2, 11);
        }
    }
    if (flash && now < flash.until) {
        const { brick } = flash;
        ctx.strokeStyle = '#fff2d5';
        ctx.strokeRect(brick.x, brick.y, brick.width, brick.height);
    }

    ctx.strokeStyle = '#0b241a';
    ctx.fillStyle = '#f6bf55';
    for (const drop of run.drops) {
        drawDiamond(drop.x + drop.width / 2, drop.y + drop.height / 2, drop.width / 2);
        ctx.stroke();
    }

    const { paddle, ball } = run;
    ctx.fillStyle = run.wideTicks > 0 ? '#f6bf55' : '#fff2d5';
    ctx.fillRect(paddle.x, paddle.y, paddle.width, paddle.height);
    ctx.strokeRect(paddle.x, paddle.y, paddle.width, paddle.height);
    ctx.fillStyle = '#fff2d5';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
}

function updateHud(message) {
    const remaining = run.bricks.filter((brick) => !brick.destroyed).length;
    bricksLeft.textContent = `${remaining} ${remaining === 1 ? 'brick' : 'bricks'} left`;
    livesLeft.textContent = `${run.lives} ${run.lives === 1 ? 'life' : 'lives'}`;
    score.textContent = (run.bricks.length - remaining) * 50;
    lifeIcons.forEach((icon, index) => icon.classList.toggle('spent', index >= run.lives));
    serveButton.disabled = run.phase === 'playing';
    if (message !== undefined) status.textContent = message;
}

function updateBonusTimer() {
    const seconds = Math.ceil(run.wideTicks / ticksPerSecond);
    const label = seconds ? `Wider paddle: ${seconds}s` : '';
    if (bonusTimer.textContent === label) return;
    bonusTimer.textContent = label;
    bonusTimer.hidden = !seconds;
}

function clearInput() {
    keys.clear();
    pointerX = null;
}

function resetClock() {
    previousFrame = null;
    elapsed = 0;
}

function startRun() {
    run = createRun();
    clearInput();
    resetClock();
    flash = null;
    welcome.hidden = true;
    board.hidden = false;
    updateHud('Click the board or press Space to serve.');
    updateBonusTimer();
    draw(0);
    serveButton.focus({ preventScroll: true });
}

function finishRun() {
    updateHud('');
    const won = run.phase === 'won';
    title.textContent = won ? 'Board cleared' : 'Out of lives';
    intro.textContent = won ? `All ${BOARD.bricks.length} bricks broken.` : `You missed the ball on your last life. ${bricksLeft.textContent}.`;
    finalScore.textContent = `Final score: ${score.textContent}`;
    finalScore.hidden = false;
    play.textContent = 'Play again';
    welcome.classList.add('cover--result');
    board.hidden = true;
    welcome.hidden = false;
    play.focus({ preventScroll: true });
}

function primaryAction() {
    if (!run || run.phase === 'won' || run.phase === 'lost') startRun();
    else if (serve(run)) {
        unlockSound();
        updateHud('');
    }
}

function frame(now) {
    if (run && !document.hidden && (run.phase === 'playing' || run.phase === 'ready')) {
        if (previousFrame !== null) elapsed = Math.min(elapsed + now - previousFrame, 5 * tickMs);
        previousFrame = now;
        while (elapsed >= tickMs) {
            elapsed -= tickMs;
            let target = null;
            if (keys.size === 0) target = pointerX;
            if (keys.size === 1) target = keys.has('ArrowLeft') ? 0 : BOARD.width;
            const wasWide = run.wideTicks > 0;
            const event = tick(run, target);
            if (event?.brick || event?.caught) playCue(event.caught);
            if (run.phase === 'won' || run.phase === 'lost') {
                finishRun();
                break;
            }
            if (event?.brick) flash = { brick: event.brick, until: now + 150 };
            if (event?.missed) {
                clearInput();
                flash = null;
                updateHud('Ball missed. Click the board or press Space.');
                serveButton.focus({ preventScroll: true });
            } else if (event?.caught) {
                updateHud('Present caught!');
            } else if (event?.brick || (wasWide && run.wideTicks === 0)) {
                updateHud(wasWide && run.wideTicks === 0 ? '' : undefined);
            }
        }
        if (!board.hidden) {
            updateBonusTimer();
            draw(now);
        }
    }
    requestAnimationFrame(frame);
}

if (ctx) {
    canvas.width = BOARD.width;
    canvas.height = BOARD.height;
    play.disabled = false;
    play.addEventListener('click', primaryAction);
    serveButton.addEventListener('click', primaryAction);
    muteButton.hidden = !AudioEngine;
    muteButton.addEventListener('click', () => {
        muted = !muted;
        muteButton.textContent = muted ? 'Unmute' : 'Mute';
        if (audioOutput) audioOutput.gain.value = muted ? 0 : cueVolume;
        if (!muted) unlockSound();
    });
    canvas.addEventListener('click', () => {
        if (run?.phase === 'ready') primaryAction();
    });
    canvas.addEventListener('pointermove', ({ clientX, pointerType }) => {
        if (pointerType === 'touch') return;
        const { left, width } = canvas.getBoundingClientRect();
        if (width > 0) pointerX = (clientX - left) * BOARD.width / width;
    });
    document.addEventListener('keydown', (event) => {
        const { key } = event;
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        if (run && (key === 'ArrowLeft' || key === 'ArrowRight')) {
            event.preventDefault();
            keys.add(key);
            pointerX = null;
        } else if (key === ' ' || key === 'Enter') {
            if (event.repeat) event.preventDefault();
            else if (key === ' ' && !(event.target instanceof HTMLButtonElement)) {
                event.preventDefault();
                primaryAction();
            }
        }
    });
    document.addEventListener('keyup', (event) => keys.delete(event.key));
    window.addEventListener('blur', clearInput);
    window.addEventListener('resize', clearInput);
    document.addEventListener('visibilitychange', () => {
        clearInput();
        resetClock();
    });
    requestAnimationFrame(frame);
} else {
    intro.textContent = 'This game needs a browser with Canvas 2D support.';
}
