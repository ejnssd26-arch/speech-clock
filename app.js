// ===== 토론 타이머 앱 =====

const TOTAL_TIME = 120; // 2분 (초)
const WARNING_TIME = 10; // 10초 남았을 때 경고

// 상태
let timeLeft = TOTAL_TIME;
let timerInterval = null;
let isRunning = false;
let currentStage = 0;
let currentTeam = 'pro';

// DOM 요소
const minutesEl = document.getElementById('minutes');
const secondsEl = document.getElementById('seconds');
const timerDisplay = document.getElementById('timer-display');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const stageBtns = document.querySelectorAll('.stage-btn');
const teamBtns = document.querySelectorAll('.team-btn');

// ===== 오디오 컨텍스트 (알람 소리) =====
let audioCtx = null;

function getAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
}

function playWarningBeep() {
    const ctx = getAudioContext();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, ctx.currentTime);
    gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.3);
}

function playAlarm() {
    const ctx = getAudioContext();

    // 3회 반복 비프음
    for (let i = 0; i < 3; i++) {
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(660, ctx.currentTime + i * 0.4);
        gainNode.gain.setValueAtTime(0.4, ctx.currentTime + i * 0.4);
        gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.4 + 0.35);

        oscillator.start(ctx.currentTime + i * 0.4);
        oscillator.stop(ctx.currentTime + i * 0.4 + 0.35);
    }
}

// ===== 타이머 로직 =====

function updateDisplay() {
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    minutesEl.textContent = String(mins).padStart(2, '0');
    secondsEl.textContent = String(secs).padStart(2, '0');

    // 상태 클래스 업데이트
    timerDisplay.classList.remove('warning', 'danger');
    document.body.classList.remove('warning', 'danger');

    if (timeLeft === 0) {
        timerDisplay.classList.add('danger');
        document.body.classList.add('danger');
    } else if (timeLeft <= WARNING_TIME) {
        timerDisplay.classList.add('warning');
        document.body.classList.add('warning');
    }
}

function tick() {
    if (timeLeft <= 0) {
        stopTimer();
        playAlarm();
        return;
    }

    timeLeft--;
    updateDisplay();

    // 10초 남았을 때 경고음
    if (timeLeft === WARNING_TIME) {
        playWarningBeep();
    }

    // 0초 도달
    if (timeLeft === 0) {
        stopTimer();
        playAlarm();
    }
}

function startTimer() {
    if (isRunning) return;
    if (timeLeft <= 0) return;

    isRunning = true;
    timerInterval = setInterval(tick, 1000);

    btnStart.disabled = true;
    btnPause.disabled = false;
}

function stopTimer() {
    isRunning = false;
    clearInterval(timerInterval);
    timerInterval = null;

    btnStart.disabled = false;
    btnPause.disabled = true;
}

function resetTimer() {
    stopTimer();
    timeLeft = TOTAL_TIME;
    updateDisplay();
}

// ===== 단계 전환 =====

function setStage(stageIndex) {
    currentStage = stageIndex;
    stageBtns.forEach((btn, i) => {
        btn.classList.toggle('active', i === stageIndex);
    });
    resetTimer();
}

// ===== 팀 전환 =====

function setTeam(team) {
    currentTeam = team;
    teamBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.team === team);
    });
    resetTimer();
}

// ===== 이벤트 리스너 =====

btnStart.addEventListener('click', startTimer);
btnPause.addEventListener('click', stopTimer);
btnReset.addEventListener('click', resetTimer);

stageBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        setStage(parseInt(btn.dataset.stage));
    });
});

teamBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        setTeam(btn.dataset.team);
    });
});

// 키보드 접근성
document.addEventListener('keydown', (e) => {
    // 입력 필드에서는 무시
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.code === 'Space') {
        e.preventDefault();
        if (isRunning) {
            stopTimer();
        } else {
            startTimer();
        }
    }

    if (e.code === 'KeyR') {
        e.preventDefault();
        resetTimer();
    }
});

// 초기 렌더링
updateDisplay();
