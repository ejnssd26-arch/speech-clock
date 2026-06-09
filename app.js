// ===== 토론 타이머 앱 =====

// 단계 설정 데이터
const STAGES = [
    { id: 'intro', label: '입론', defaultTime: 120, subStages: null },
    { id: 'cross', label: '교차 질의 및 반박', defaultTime: 60, subStages: [
        { id: 'question', label: '질의', defaultTime: 60 },
        { id: 'rebuttal', label: '반박', defaultTime: 120 }
    ]},
    { id: 'strategy', label: '작전타임', defaultTime: 180, subStages: null },
    { id: 'free', label: '자유토론', defaultTime: 600, subStages: null },
    { id: 'closing', label: '최종 발언', defaultTime: 120, subStages: null }
];

const WARNING_TIME = 10; // 10초 남았을 때 경고

// 헬퍼 함수: 단계/하위단계의 기본 시간 반환
function getDefaultTime(stageIdx, subStageIdx) {
    const stage = STAGES[stageIdx];
    if (stage.subStages && stage.subStages[subStageIdx]) {
        return stage.subStages[subStageIdx].defaultTime;
    }
    return stage.defaultTime;
}

// 상태
let timeLeft = getDefaultTime(0, 0);
let timerInterval = null;
let isRunning = false;
let currentStage = 0;
let currentSubStage = 0;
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

// 새로운 DOM 요소 참조
const subStageSelector = document.querySelector('.sub-stage-selector');
const subStageBtns = document.querySelectorAll('.sub-stage-btn');
const timeMinInput = document.getElementById('time-min');
const timeSecInput = document.getElementById('time-sec');
const errorMsg = document.getElementById('error-msg');
const colonEl = document.querySelector('.colon');
const teamSelector = document.querySelector('.team-selector');
const quickAddBtns = document.querySelectorAll('.btn-quick-add');
const btnZero = document.getElementById('btn-zero');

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

    // 시작 버튼 상태 업데이트 (0일 때 비활성화)
    if (timeLeft === 0) {
        btnStart.disabled = true;
    } else {
        if (!isRunning) {
            btnStart.disabled = false;
        }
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

    // 콜론 깜빡임 시작
    colonEl.classList.add('blinking');

    btnStart.disabled = true;
    btnPause.disabled = false;
    updateInputFields();
}

function stopTimer() {
    isRunning = false;
    clearInterval(timerInterval);
    timerInterval = null;

    // 콜론 깜빡임 정지
    colonEl.classList.remove('blinking');

    btnStart.disabled = (timeLeft === 0);
    btnPause.disabled = true;
    updateInputFields();
}

function resetTimer() {
    stopTimer();
    timeLeft = getDefaultTime(currentStage, currentSubStage);
    updateDisplay();
    updateTimeSetterFromTimeLeft();
}

// ===== 시간 설정(Time_Setter) 로직 =====

// 입력값 검증: 0~59 정수면 해당 값, 아니면 null
function validateTimeInput(value) {
    const num = parseInt(value, 10);
    if (isNaN(num)) return null;
    if (num < 0) return null;
    if (num > 59) return null;
    if (num !== Number(value)) return null; // 소수점 등 비정수 처리
    return num;
}

// 분/초 입력으로부터 timeLeft 설정
function setTimeFromInputs() {
    const minVal = validateTimeInput(timeMinInput.value);
    const secVal = validateTimeInput(timeSecInput.value);

    if (minVal === null || secVal === null) return;

    timeLeft = minVal * 60 + secVal;
    updateDisplay();

    // 0분 0초이면 시작 버튼 비활성화
    if (timeLeft === 0) {
        btnStart.disabled = true;
    } else {
        btnStart.disabled = false;
    }
}

// timeLeft 값으로 입력 필드 갱신
function updateTimeSetterFromTimeLeft() {
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    timeMinInput.value = mins;
    timeSecInput.value = secs;
}

// 타이머 실행 상태에 따라 입력 필드 활성화/비활성화
function updateInputFields() {
    if (isRunning) {
        timeMinInput.disabled = true;
        timeSecInput.disabled = true;
    } else {
        timeMinInput.disabled = false;
        timeSecInput.disabled = false;
    }
}

// ===== 추가 시간(Quick Add) 로직 =====

function addQuickTime(seconds) {
    const newTime = timeLeft + seconds;

    // 99:59 (5999초) 초과 검사
    if (newTime > 5999) {
        showError('최대 시간(99:59)을 초과할 수 없습니다');
        return;
    }

    timeLeft = newTime;
    // 시간 추가 시 경고/위험 상태 변경 없이 숫자만 갱신
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    minutesEl.textContent = String(mins).padStart(2, '0');
    secondsEl.textContent = String(secs).padStart(2, '0');

    // 경고/위험 상태 해제 (시간이 추가되었으므로)
    timerDisplay.classList.remove('warning', 'danger');
    document.body.classList.remove('warning', 'danger');

    if (timeLeft > 0) {
        btnStart.disabled = isRunning;
    }

    updateTimeSetterFromTimeLeft();
}

// ===== 0초 버튼 로직 =====

function forceZero() {
    stopTimer();
    timeLeft = 0;
    // 0초 버튼은 알람/빨간화면 없이 조용히 0으로 설정
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    minutesEl.textContent = String(mins).padStart(2, '0');
    secondsEl.textContent = String(secs).padStart(2, '0');
    btnStart.disabled = true;
    updateTimeSetterFromTimeLeft();
}

function showError(message) {
    errorMsg.textContent = message;
    errorMsg.style.display = 'inline';
    setTimeout(() => {
        errorMsg.style.display = 'none';
        errorMsg.textContent = '';
    }, 3000);
}

// ===== 단계 전환 =====

function setStage(stageIndex) {
    currentStage = stageIndex;
    const stage = STAGES[stageIndex];

    // 단계 버튼 활성 상태 업데이트
    stageBtns.forEach((btn, i) => {
        btn.classList.toggle('active', i === stageIndex);
    });

    // 하위 단계 UI 표시/숨김
    if (stage.subStages) {
        subStageSelector.style.display = '';
        currentSubStage = 0;
        // 하위단계 버튼 활성 상태 초기화 (질의 기본 선택)
        subStageBtns.forEach((btn, i) => {
            btn.classList.toggle('active', i === 0);
        });
    } else {
        subStageSelector.style.display = 'none';
        currentSubStage = 0;
    }

    // 교차 질의 및 반박 단계(index 1)에서는 팀 선택 숨김
    if (stageIndex === 1) {
        teamSelector.style.display = 'none';
    } else {
        teamSelector.style.display = '';
    }

    // 타이머 정지 및 리셋
    stopTimer();
    timeLeft = getDefaultTime(currentStage, currentSubStage);
    updateDisplay();
    updateTimeSetterFromTimeLeft();
}

// ===== 하위 단계 전환 =====

function setSubStage(subStageIdx) {
    currentSubStage = subStageIdx;

    // 하위단계 버튼 활성 상태 업데이트
    subStageBtns.forEach((btn, i) => {
        btn.classList.toggle('active', i === subStageIdx);
    });

    // 타이머 정지 및 리셋
    stopTimer();
    timeLeft = getDefaultTime(currentStage, currentSubStage);
    updateDisplay();
    updateTimeSetterFromTimeLeft();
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

// 단계 버튼
stageBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        setStage(parseInt(btn.dataset.stage));
    });
});

// 하위단계 버튼
subStageBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        setSubStage(parseInt(btn.dataset.substage));
    });
});

// 팀 버튼
teamBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        setTeam(btn.dataset.team);
    });
});

// 시간 설정 입력 이벤트
timeMinInput.addEventListener('input', () => {
    if (isRunning) return;
    const val = validateTimeInput(timeMinInput.value);
    if (val === null) {
        // 유효하지 않은 입력이면 이전 유효값으로 복원
        const mins = Math.floor(timeLeft / 60);
        timeMinInput.value = mins;
        return;
    }
    setTimeFromInputs();
});

timeSecInput.addEventListener('input', () => {
    if (isRunning) return;
    const val = validateTimeInput(timeSecInput.value);
    if (val === null) {
        // 유효하지 않은 입력이면 이전 유효값으로 복원
        const secs = timeLeft % 60;
        timeSecInput.value = secs;
        return;
    }
    setTimeFromInputs();
});

// 빠른 추가 시간 버튼
quickAddBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const seconds = parseInt(btn.dataset.seconds, 10);
        addQuickTime(seconds);
    });
});

// 0초 버튼
btnZero.addEventListener('click', forceZero);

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
updateTimeSetterFromTimeLeft();
updateInputFields();
