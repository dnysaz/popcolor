const gameArea = document.getElementById('play-area');
const scoreDisplay = document.getElementById('score-value');
const timerDisplay = document.getElementById('timer-value');
const livesContainer = document.getElementById('lives-container');
const targetPreview = document.getElementById('target-preview');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreDisplay = document.getElementById('final-score');
const finalTimeDisplay = document.getElementById('final-time');
const startBtn = document.getElementById('start-button');
const restartBtn = document.getElementById('restart-button');
const gameContainer = document.getElementById('game-container');
const customCursor = document.getElementById('custom-cursor');

let score = 0;
let lives = 5; // UPDATED TO 5
let startTime = 0;
let gameActive = false;
let spawnIntervalId;
let timerInterval;
let targetColor = '';

// Sound Engine
let audioCtx;
let bgmInterval;

// Difficulty Settings
let baseSpawnRate = 1200;
let baseLifespan = 3500;

const colors = [
    '#FF3B30', '#34C759', '#007AFF', '#FFCC00', '#AF52DE', '#FF9500'
];

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playSuccessSound(isCombo = false) {
    initAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = isCombo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isCombo ? 880 : 587.33, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(isCombo ? 1760 : 880, audioCtx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
}

function playExplosionSound() {
    initAudio();
    const bufferSize = audioCtx.sampleRate * 0.8;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, audioCtx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.7);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.8);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    noise.start();
}

function playWrongSound() {
    initAudio();
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc1.type = 'square';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(200, audioCtx.currentTime);
    osc1.frequency.linearRampToValueAtTime(100, audioCtx.currentTime + 0.3);
    osc2.frequency.setValueAtTime(150, audioCtx.currentTime);
    osc2.frequency.linearRampToValueAtTime(50, audioCtx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(audioCtx.destination);
    osc1.start();
    osc2.start();
    osc1.stop(audioCtx.currentTime + 0.3);
    osc2.stop(audioCtx.currentTime + 0.3);
}

function playBGM() {
    const notes = [261.63, 329.63, 392.00, 523.25];
    let step = 0;
    bgmInterval = setInterval(() => {
        if (!gameActive) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(notes[step % notes.length], audioCtx.currentTime);
        gain.gain.setValueAtTime(0.02, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
        step++;
    }, 200);
}

// Custom Cursor Logic
document.addEventListener('mousemove', (e) => {
    customCursor.style.left = e.clientX + 'px';
    customCursor.style.top = e.clientY + 'px';
});

document.addEventListener('touchstart', () => {
    customCursor.style.display = 'none';
}, {once: true});

function setTargetColor() {
    targetColor = colors[Math.floor(Math.random() * colors.length)];
    targetPreview.style.backgroundColor = targetColor;
}

function updateLivesUI() {
    // UPDATED TO DIAMOND EMOJI AND 5 LIVES
    livesContainer.textContent = '💎'.repeat(lives) + '🖤'.repeat(5 - lives);
}

function takeDamage(isBomb = true) {
    lives--;
    updateLivesUI();
    
    if (isBomb) {
        playExplosionSound();
    } else {
        playWrongSound();
    }
    
    gameContainer.classList.add('damage-flash', 'shake');
    setTimeout(() => gameContainer.classList.remove('damage-flash', 'shake'), 400);

    if (lives <= 0) endGame('MISSION FAILED');
}

function successFeedback(isCombo = false) {
    playSuccessSound(isCombo);
    gameContainer.classList.add('success-flash', 'vibrate');
    setTimeout(() => gameContainer.classList.remove('success-flash', 'vibrate'), 200);
}

function createObject() {
    if (!gameActive) return;

    const obj = document.createElement('div');
    obj.className = 'game-box';
    
    const rand = Math.random();
    let type = 'decoy';
    
    if (rand < 0.3) type = 'target';
    else if (rand > 0.9) type = 'bomb';
    else if (rand > 0.82) type = 'combo';

    const size = type === 'combo' ? 100 : Math.floor(Math.random() * 30) + 85;
    obj.style.width = `${size}px`;
    obj.style.height = `${size}px`;

    const maxX = gameArea.clientWidth - size;
    const maxY = gameArea.clientHeight - size;
    obj.style.left = `${Math.floor(Math.random() * maxX)}px`;
    obj.style.top = `${Math.floor(Math.random() * maxY)}px`;

    if (type === 'bomb') {
        obj.classList.add('bomb');
        obj.style.backgroundColor = targetColor; 
    } else if (type === 'combo') {
        obj.classList.add('combo');
    } else if (type === 'target') {
        obj.style.backgroundColor = targetColor;
    } else {
        let decoyColors = colors.filter(c => c !== targetColor);
        obj.style.backgroundColor = decoyColors[Math.floor(Math.random() * decoyColors.length)];
    }

    obj.addEventListener('mousedown', (e) => {
        if (!gameActive) return;

        customCursor.style.transform = 'translate(-50%, -50%) scale(0.8)';
        setTimeout(() => customCursor.style.transform = 'translate(-50%, -50%) scale(1)', 100);

        if (type === 'bomb') {
            obj.remove();
            takeDamage(true);
        } else if (type === 'combo') {
            score += 20;
            scoreDisplay.textContent = score;
            obj.remove();
            successFeedback(true);
            if (score % 250 < 20 && score >= 20) updateDifficulty();
        } else if (type === 'target') {
            score += 10;
            scoreDisplay.textContent = score;
            obj.remove();
            successFeedback(false);
            
            if (score % 250 === 0) updateDifficulty();
            if (score % 100 === 0) setTargetColor();
        } else {
            obj.remove();
            takeDamage(false);
        }
    });

    const currentLifespan = Math.max(650, baseLifespan - (Math.floor(score / 25) * 150));
    
    setTimeout(() => {
        if (obj.parentElement) {
            obj.style.opacity = '0';
            setTimeout(() => obj.remove(), 300);
        }
    }, type === 'combo' ? 1200 : currentLifespan);

    gameArea.appendChild(obj);
}

function updateDifficulty() {
    clearInterval(spawnIntervalId);
    const currentSpawnRate = Math.max(350, baseSpawnRate - (Math.floor(score / 25) * 100));
    spawnIntervalId = setInterval(createObject, currentSpawnRate);
}

function updateTimer() {
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    timerDisplay.textContent = elapsed + 's';
}

function startGame() {
    initAudio();
    score = 0;
    lives = 5; // RESET TO 5
    startTime = Date.now();
    gameActive = true;
    
    scoreDisplay.textContent = score;
    timerDisplay.textContent = '0s';
    updateLivesUI();
    
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    gameArea.innerHTML = '';

    setTargetColor();
    updateDifficulty();
    
    clearInterval(bgmInterval);
    playBGM();
    
    timerInterval = setInterval(updateTimer, 100);
}

function endGame(reason) {
    gameActive = false;
    clearInterval(spawnIntervalId);
    clearInterval(timerInterval);
    clearInterval(bgmInterval);
    
    document.getElementById('game-over-title').textContent = reason;
    finalScoreDisplay.textContent = score;
    finalTimeDisplay.textContent = timerDisplay.textContent;
    
    setTimeout(() => gameOverScreen.classList.remove('hidden'), 500);
}

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
