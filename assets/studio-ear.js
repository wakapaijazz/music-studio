function isEarChallengeMode(mode) {
    return EAR_CHALLENGE_MODES.includes(mode) || isScaleEarMode(mode);
}

function setEarChallengeFeedbackLayout(active) {
    const row = document.getElementById('ear-feedback-row');
    row?.classList.toggle('hidden', !active);
    row?.classList.toggle('h-6', active);
    row?.classList.toggle('md:h-11', active);
    row?.classList.toggle('overflow-hidden', active);
}

function scrollToEarChallengePlayArea() {
    const target = getEarElement('ear-challenge-play-area');
    const scroller = document.scrollingElement;
    if (!target || !scroller) return Promise.resolve();
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const challenge = earChallengeState;
    const isCurrent = () => earChallengeState === challenge && challenge.active;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const getTargetTop = () => Math.max(0, Math.min(
        window.scrollY + target.getBoundingClientRect().top - margin,
        scroller.scrollHeight - scroller.clientHeight
    ));

    return new Promise(resolve => {
        let animationFrameId;
        const finish = () => {
            clearTimeout(fallbackTimer);
            cancelAnimationFrame(animationFrameId);
            resolve();
        };
        const waitForScroll = () => {
            if (!isCurrent() || Math.abs(window.scrollY - getTargetTop()) <= 1) {
                finish();
                return;
            }
            animationFrameId = requestAnimationFrame(waitForScroll);
        };
        const fallbackTimer = setTimeout(() => {
            if (isCurrent()) window.scrollTo({ top: getTargetTop(), behavior: 'auto' });
            finish();
        }, 1500);
        window.scrollTo({ top: getTargetTop(), behavior: reduceMotion ? 'auto' : 'smooth' });
        animationFrameId = requestAnimationFrame(waitForScroll);
    });
}

function updateEarChallengeAvailability() {
    if (currentTabId === 'eartrain2') {
        const mode = document.getElementById('ear-free-mode').value;
        const available = isScaleEarMode(mode);
        const active = available && earChallengeState.active;
        document.getElementById('free-ear-challenge-panel')?.classList.toggle('hidden', !available);
        document.getElementById('free-ear-mobile-hud')?.classList.toggle('hidden', !active);
        document.getElementById('free-ear-feedback-row')?.classList.toggle('hidden', !active);
        const start = document.getElementById('free-ear-challenge-start');
        if (start) {
            start.textContent = active ? 'チャレンジを中止' : 'チャレンジ開始';
            start.classList.toggle('bg-rose-600', active);
            start.classList.toggle('hover:bg-rose-500', active);
            start.classList.toggle('bg-emerald-600', !active);
            start.classList.toggle('hover:bg-emerald-500', !active);
        }
        document.getElementById('ear-free-mode').disabled = active;
        document.getElementById('ear-free-instrument').disabled = active;
        const audioTest = document.getElementById('free-ear-audio-test');
        if (audioTest) audioTest.disabled = active;
        return;
    }
    const mode = document.getElementById('ear-mode').value;
    const panel = document.getElementById('ear-challenge-panel');
    const modeSelect = document.getElementById('ear-mode');
    const start = document.getElementById('ear-challenge-start');
    const instrument = document.getElementById('ear-instrument');
    const audioTest = document.getElementById('ear-audio-test');
    const skip = document.getElementById('ear-skip-btn');
    const mobileHud = document.getElementById('ear-mobile-hud');
    const optionGrid = document.getElementById('ear-options-grid');
    if (!panel) return;

    const available = isEarChallengeMode(mode);
    panel.classList.toggle('hidden', !available);
    if (mobileHud) {
        mobileHud.classList.toggle('hidden', !available || !earChallengeState.active);
    }
    setEarChallengeFeedbackLayout(earChallengeState.active);
    if (optionGrid) {
        optionGrid.classList.remove('grid-cols-2', 'grid-cols-3');
        optionGrid.classList.add('grid-cols-2');
        optionGrid.classList.toggle('sm:grid-cols-2', mode === 'chords-beginner');
        optionGrid.classList.toggle('sm:grid-cols-3', mode !== 'chords-beginner');
    }
    if (start) {
        start.disabled = false;
        start.textContent = earChallengeState.active ? 'チャレンジを中止' : 'チャレンジ開始';
        start.classList.toggle('bg-emerald-600', !earChallengeState.active);
        start.classList.toggle('hover:bg-emerald-500', !earChallengeState.active);
        start.classList.toggle('bg-rose-600', earChallengeState.active);
        start.classList.toggle('hover:bg-rose-500', earChallengeState.active);
    }
    if (instrument) instrument.disabled = earChallengeState.active;
    if (modeSelect) modeSelect.disabled = earChallengeState.active;
    if (audioTest) audioTest.disabled = earChallengeState.active;
    if (skip) {
        skip.disabled = earChallengeState.active;
        skip.classList.toggle('opacity-50', skip.disabled);
        skip.classList.toggle('cursor-not-allowed', skip.disabled);
    }
}

function updateEarReplayAvailability() {
    const button = getEarElement('ear-replay-btn');
    if (!button) return;
    const shouldShow = !!earState.currentQuestion && (earChallengeState.active || currentTabId === 'eartrain2' || currentTabId === 'eartrain3');
    const canReplay = shouldShow && !earChallengeState.starting && (!earState.answered || isAbsoluteEarMode(earState.currentQuestion?.mode));
    button.classList.toggle('hidden', !shouldShow);
    button.disabled = !canReplay;
    button.classList.toggle('opacity-50', !canReplay);
    button.classList.toggle('cursor-not-allowed', !canReplay);
}

function updateEarAnswerAvailability() {
    if (currentTabId === 'eartrain2' || currentTabId === 'eartrain3') {
        if (isScaleEarMode(earState.currentQuestion?.mode)) {
            document.getElementById('free-ear-scale-options')?.querySelectorAll('button').forEach(button => {
                button.disabled = !earState.audioReady || earState.answered;
                button.classList.toggle('opacity-50', button.disabled);
            });
            return;
        }
        updateAbsoluteAnswerUI();
        return;
    }
    const disabled = !earState.audioReady || earState.answered;
    const grid = document.getElementById('ear-options-grid');
    grid?.querySelectorAll('button').forEach(button => {
        button.disabled = disabled;
        button.classList.toggle('opacity-50', disabled);
        button.classList.toggle('cursor-not-allowed', disabled);
    });
}

function replayEarQuestion() {
    if (!earState.currentQuestion || (earState.answered && !isAbsoluteEarMode(earState.currentQuestion.mode))) return;
    if (!earChallengeState.active && currentTabId !== 'eartrain2' && currentTabId !== 'eartrain3') return;
    playEarQuestion(null, earState.currentPlaybackInstrument, earState.currentPlaybackSynth);
}

function handleEarModeChange() {
    if (earChallengeState.active) finishEarChallenge();
    stopEarQuestionAudio();
    earState.currentQuestion = null;
    earState.answered = false;
    earState.absoluteAnswer = [];
    const grid = document.getElementById('ear-options-grid');
    const absolutePanel = document.getElementById('ear-absolute-answer');
    const feedback = getEarElement('ear-feedback');
    if (grid) grid.innerHTML = '';
    if (absolutePanel) absolutePanel.classList.add('hidden');
    if (feedback) {
        feedback.textContent = '';
        feedback.className = 'text-[13px] leading-none md:leading-snug font-bold text-slate-400';
    }
    updateEarChallengeAvailability();
    updateEarReplayAvailability();
    renderEarOptionPreview();
}

function renderEarOptionPreview() {
    if (earChallengeState.active) return;
    if (currentTabId === 'eartrain') {
        const mode = document.getElementById('ear-mode').value;
        if (mode === EAR_INTERVAL_CHALLENGE_MODE) {
            renderEarOptions(EAR_INTERVALS.map(interval => interval.name), null, null, null, true);
        } else {
            renderEarChordOptions(mode, 'C', null, true);
        }
    } else if (currentTabId === 'eartrain2') {
        const mode = document.getElementById('ear-free-mode').value;
        if (!isScaleEarMode(mode)) return;
        renderScaleEarOptions(mode, true);
    }
}

function calculateEarChallengeScore(correct, incorrect, comboBonuses) {
    return correct * 10 + comboBonuses * 4 - incorrect * 2;
}

function getEarChallengeScore() {
    const incorrect = Math.max(0, earChallengeState.attempts - earChallengeState.correct);
    const comboBonuses = Math.floor(earChallengeState.bonusSeconds / 3);
    return calculateEarChallengeScore(earChallengeState.correct, incorrect, comboBonuses);
}

function countEarChallengeComboBonuses(answerSequence) {
    let combo = 0;
    let bonuses = 0;
    for (const answer of answerSequence) {
        if (answer !== 'o') {
            combo = 0;
            continue;
        }
        combo++;
        if (combo === 5) {
            bonuses++;
            combo = 0;
        }
    }
    return bonuses;
}

function updateEarChallengeUI(remainingMs) {
    const remaining = Math.max(0, remainingMs);
    const state = getEarElement('ear-challenge-state');
    const mobileTime = getEarElement('ear-mobile-time');
    const mobileScore = getEarElement('ear-mobile-score');
    const mobileCorrect = getEarElement('ear-mobile-correct');
    const mobileCombo = getEarElement('ear-mobile-combo');
    const timeText = (remaining / 1000).toFixed(1) + '秒';
    const scoreText = String(getEarChallengeScore());
    const correctText = String(earChallengeState.correct);
    const comboText = earChallengeState.combo + ' / 5';
    if (mobileTime) mobileTime.textContent = timeText;
    if (mobileScore) mobileScore.textContent = scoreText;
    if (mobileCorrect) mobileCorrect.textContent = correctText;
    if (mobileCombo) mobileCombo.textContent = comboText;
    if (state) state.textContent = earChallengeState.starting ? '音声準備中...' : earChallengeState.active ? 'プレイ中' : (earChallengeState.elapsedMs ? '終了' : '待機中');
}

function showEarComboBonus() {
    const burst = getEarElement('ear-combo-bonus');
    if (!burst) return;
    const token = String(Date.now());
    burst.dataset.burstToken = token;
    burst.classList.remove('show');
    void burst.offsetWidth;
    burst.classList.add('show');
    window.setTimeout(() => {
        if (burst.dataset.burstToken === token) burst.classList.remove('show');
    }, 1450);
}

function toggleEarChallenge() {
    if (earChallengeState.active) finishEarChallenge({ stopped: true });
    else startEarChallenge();
}

function startEarChallenge() {
    const mode = document.getElementById(currentTabId === 'eartrain2' ? 'ear-free-mode' : 'ear-mode').value;
    if (!isEarChallengeMode(mode) || earChallengeState.active) return;
    if (earChallengeState.completed && earChallengeState.attempts > 0 && !earChallengeState.submitted &&
        !window.confirm('前回の結果はまだ送信されていません。新しいチャレンジを始めると前回の結果は消えます。始めますか？')) return;
    stopEarQuestionAudio();

    earChallengeState = {
        active: true,
        starting: true,
        completed: false,
        mode: mode,
        startedAt: 0,
        deadline: 0,
        correct: 0,
        attempts: 0,
        combo: 0,
        bonusSeconds: 0,
        elapsedMs: 0,
        submitted: false,
        history: [],
        instrumentId: document.getElementById(currentTabId === 'eartrain2' ? 'ear-free-instrument' : 'ear-instrument').value,
        pianoFallback: false,
        reviewFilter: 'all'
    };
    const challenge = earChallengeState;
    earState.total = 0;
    earState.correct = 0;
    earState.streak = 0;
    earState.currentQuestion = null;
    earState.answered = false;
    earState.audioReady = false;
    earState.absoluteAnswer = [];

    const result = getEarElement('ear-challenge-result');
    const reviewPanel = getEarElement('ear-challenge-review-panel');
    const reviewList = getEarElement('ear-challenge-review-list');
    const status = getEarElement('ear-challenge-submit-status');
    const name = getEarElement('ear-challenge-name');
    if (result) result.classList.add('hidden');
    if (reviewPanel) reviewPanel.classList.add('hidden');
    if (reviewList) reviewList.innerHTML = '';
    const submitArea = getEarElement('ear-challenge-submit-area');
    const zeroScore = getEarElement('ear-challenge-zero-score');
    if (submitArea) submitArea.classList.remove('hidden');
    if (zeroScore) zeroScore.classList.add('hidden');
    if (status) status.textContent = '';
    if (name) name.value = '';
    const submit = getEarElement('ear-challenge-submit');
    if (submit) {
        submit.disabled = false;
        submit.classList.remove('opacity-50', 'cursor-not-allowed');
    }
    updateEarChallengeAvailability();
    updateEarChallengeUI(60000);
    updateEarScoreUI();
    updateEarAnswerAvailability();
    updateEarReplayAvailability();
    const optionGrid = currentTabId === 'eartrain' ? document.getElementById('ear-options-grid') : null;
    if (optionGrid) optionGrid.innerHTML = '';
    setEarAudioStatus('音声の準備を確認しています...');
    try {
        getAudioContext();
    } catch (error) {
        console.warn('AudioContext could not be initialized before scrolling.', error);
    }

    scrollToEarChallengePlayArea().then(async () => {
        if (earChallengeState !== challenge || !challenge.active || !challenge.starting) return;
        let audioReady = false;
        try {
            audioReady = await setupNewEarQuestion(challenge.mode);
        } catch (error) {
            console.error('Initial ear challenge question could not start.', error);
        }
        if (earChallengeState !== challenge || !challenge.active || !challenge.starting) return;
        if (!audioReady) {
            earChallengeState.active = false;
            earChallengeState.starting = false;
            earState.answered = true;
            updateEarChallengeAvailability();
            updateEarReplayAvailability();
            updateEarChallengeUI(60000);
            const state = getEarElement('ear-challenge-state');
            if (state) state.textContent = challenge.questionUnavailable ? '問題を作成できません' : '音声を確認してください';
            renderEarOptionPreview();
            return;
        }

        earChallengeState.starting = false;
        const startedAt = performance.now();
        earChallengeState.startedAt = startedAt;
        earChallengeState.deadline = startedAt + 60000;
        updateEarAnswerAvailability();
        updateEarReplayAvailability();
        updateEarChallengeUI(60000);
        requestAnimationFrame(() => updateEarChallengeClock(challenge));
    });
}

function updateEarChallengeClock(challenge = earChallengeState) {
    if (earChallengeState !== challenge || !challenge.active || challenge.starting) return;
    const remaining = challenge.deadline - performance.now();
    if (remaining <= 0) {
        finishEarChallenge();
        return;
    }
    updateEarChallengeUI(remaining);
    requestAnimationFrame(() => updateEarChallengeClock(challenge));
}

function finishEarChallenge({ stopped = false } = {}) {
    if (!earChallengeState.active) return;
    if (earChallengeState.starting) {
        stopEarQuestionAudio();
        earChallengeState.active = false;
        earChallengeState.starting = false;
        earChallengeState.completed = false;
        earState.currentQuestion = null;
        earState.answered = false;
        earState.audioReady = false;
        updateEarChallengeAvailability();
        updateEarReplayAvailability();
        updateEarAnswerAvailability();
        updateEarChallengeUI(60000);
        setEarAudioStatus('チャレンジ開始を中止しました。');
        renderEarOptionPreview();
        return;
    }
    const now = performance.now();
    stopEarQuestionAudio();
    earChallengeState.active = false;
    earChallengeState.starting = false;
    earChallengeState.completed = true;
    earChallengeState.elapsedMs = Math.max(0, now - earChallengeState.startedAt);
    earState.answered = true;
    updateEarChallengeAvailability();
    updateEarReplayAvailability();
    updateEarAnswerAvailability();
    updateEarChallengeUI(stopped ? Math.max(0, earChallengeState.deadline - now) : 0);
    if (stopped) setEarAudioStatus('チャレンジを中止しました。');

    const result = getEarElement('ear-challenge-result');
    const resultTitle = getEarElement('ear-challenge-result-title');
    const scoreV2 = getEarElement('ear-challenge-result-score-v2');
    const correctScore = getEarElement('ear-challenge-result-score');
    const elapsed = getEarElement('ear-challenge-result-time');
    const bonus = getEarElement('ear-challenge-result-bonus');
    if (scoreV2) scoreV2.textContent = String(getEarChallengeScore());
    if (correctScore) correctScore.textContent = String(earChallengeState.correct);
    if (elapsed) elapsed.textContent = (earChallengeState.elapsedMs / 1000).toFixed(1);
    if (bonus) bonus.textContent = String(earChallengeState.bonusSeconds);
    if (resultTitle) {
        const options = Array.from(document.getElementById(currentTabId === 'eartrain2' ? 'ear-free-mode' : 'ear-mode')?.options || []);
        const label = options.find(option => option.value === earChallengeState.mode)?.textContent || earChallengeState.mode;
        resultTitle.textContent = `チャレンジ${stopped ? '中止' : '終了'}（${label}）`;
    }
    if (result) result.classList.remove('hidden');
    const submitArea = getEarElement('ear-challenge-submit-area');
    const zeroScore = getEarElement('ear-challenge-zero-score');
    const hasScore = earChallengeState.attempts > 0;
    if (submitArea) submitArea.classList.toggle('hidden', !hasScore);
    if (zeroScore) zeroScore.classList.toggle('hidden', hasScore);
    const state = getEarElement('ear-challenge-state');
    if (state) state.textContent = stopped ? '中止' : '終了';
    const name = getEarElement('ear-challenge-name');
    if (name && hasScore) name.focus();
    document.getElementById('ear-feedback-row')?.classList.add('hidden');
    renderEarChallengeReview();
    renderEarOptionPreview();
}

function renderEarChallengeReview() {
    const panel = getEarElement('ear-challenge-review-panel');
    const count = getEarElement('ear-challenge-review-count');
    const list = getEarElement('ear-challenge-review-list');
    if (!panel || !count || !list) return;

    const history = Array.isArray(earChallengeState.history) ? earChallengeState.history : [];
    list.innerHTML = '';
    if (history.length === 0) {
        panel.classList.add('hidden');
        count.textContent = '';
        return;
    }

    const correctCount = history.filter(entry => entry.wasCorrect).length;
    const incorrectCount = history.length - correctCount;
    const reviewFilter = earChallengeState.reviewFilter === 'wrong' ? 'wrong' : 'all';
    count.textContent = `全${history.length}問｜正解 ${correctCount}問｜不正解 ${incorrectCount}問`;

    const allFilter = getEarElement('ear-review-filter-all');
    const wrongFilter = getEarElement('ear-review-filter-wrong');
    if (allFilter) {
        const selected = reviewFilter === 'all';
        allFilter.setAttribute('aria-pressed', String(selected));
        allFilter.className = selected
            ? 'rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white'
            : 'rounded-md bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-700';
    }
    if (wrongFilter) {
        const selected = reviewFilter === 'wrong';
        wrongFilter.setAttribute('aria-pressed', String(selected));
        wrongFilter.className = selected
            ? 'rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white'
            : 'rounded-md bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-700';
    }

    const visibleEntries = history
        .map((entry, index) => ({ entry, index }))
        .filter(({ entry }) => reviewFilter !== 'wrong' || !entry.wasCorrect);
    if (visibleEntries.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'py-3 text-sm text-slate-400';
        empty.textContent = '間違えた問題はありません。';
        list.appendChild(empty);
    }

    visibleEntries.forEach(({ entry, index }) => {
        const row = document.createElement('li');
        row.className = 'flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between';

        const details = document.createElement('div');
        details.className = 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm';
        const number = document.createElement('span');
        number.className = 'w-7 shrink-0 text-xs font-bold text-slate-400';
        number.textContent = String(index + 1);
        const result = document.createElement('span');
        result.className = entry.wasCorrect
            ? 'rounded bg-emerald-950 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300'
            : 'rounded bg-rose-950 px-1.5 py-0.5 text-[10px] font-bold text-rose-300';
        result.textContent = entry.wasCorrect ? '正解' : '不正解';
        const answer = document.createElement('span');
        answer.className = 'text-slate-300';
        answer.textContent = '回答: ' + entry.selectedName;
        details.append(number, result, answer);
        if (!entry.wasCorrect) {
            const correctAnswer = document.createElement('span');
            correctAnswer.className = 'font-semibold text-emerald-300';
            correctAnswer.textContent = '正解: ' + entry.targetName;
            details.appendChild(correctAnswer);
        }

        const play = document.createElement('button');
        play.type = 'button';
        play.className = 'min-h-10 shrink-0 self-start rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-700 sm:self-center';
        play.textContent = '🔊 再生';
        play.setAttribute('aria-label', `第${index + 1}問を再生`);
        play.onclick = () => playEarChallengeReview(index);
        row.append(details, play);
        if (entry.selectedNotes && !entry.wasCorrect) {
            const answerPlay = document.createElement('button');
            answerPlay.type = 'button';
            answerPlay.className = play.className;
            answerPlay.textContent = '🔊 自分の回答';
            answerPlay.onclick = () => playEarChallengeReview(index, true);
            row.appendChild(answerPlay);
        }
        list.appendChild(row);
    });
    panel.classList.remove('hidden');
}

function setEarChallengeReviewFilter(filter) {
    if (filter !== 'all' && filter !== 'wrong') return;
    earChallengeState.reviewFilter = filter;
    renderEarChallengeReview();
}

function playEarChallengeReview(index, useAnswer = false) {
    const entry = earChallengeState.history[index];
    if (!entry) return;
    playEarQuestion({ mode: entry.mode, notes: (useAnswer && entry.selectedNotes ? entry.selectedNotes : entry.notes).slice() }, entry.instrumentId, entry.playedWithSynth);
}

function sanitizeEarChallengeName(rawName) {
    const name = String(rawName || '').trim();
    if (!name || Array.from(name).length > 16) return null;
    if (/[\u0000-\u001F\u007F]/.test(name)) return null;
    if (/[<>&"'`]/.test(name)) return null;
    if (/^[=+\-@]/.test(name)) return null;
    return name;
}

async function submitEarChallengeScore() {
    if (earChallengeState.active || earChallengeState.submitted || earChallengeState.submissionPending) return;
    const challenge = earChallengeState;
    const status = getEarElement('ear-challenge-submit-status');
    if (!Number.isFinite(earChallengeState.attempts) || earChallengeState.attempts < 1) {
        if (status) status.textContent = '1問も回答していない場合はランキングに送信できません。';
        return;
    }

    const history = Array.isArray(earChallengeState.history) ? earChallengeState.history : [];
    if (history.some(entry => !entry || typeof entry.wasCorrect !== 'boolean')) {
        if (status) status.textContent = '回答履歴を確認できないため、送信できません。';
        return;
    }
    const answerSequence = history.map(entry => entry.wasCorrect ? 'o' : 'x').join('');
    const sequenceCorrect = (answerSequence.match(/o/g) || []).length;
    if (answerSequence.length > EAR_ANSWER_SEQUENCE_MAX_LENGTH) {
        if (status) status.textContent = '回答履歴が上限（1024問）を超えたため、送信できません。';
        return;
    }
    if (answerSequence.length !== earChallengeState.attempts || sequenceCorrect !== earChallengeState.correct) {
        if (status) status.textContent = '回答履歴と集計が一致しないため、送信できません。';
        return;
    }
    const comboBonuses = countEarChallengeComboBonuses(answerSequence);
    if (comboBonuses * 3 !== earChallengeState.bonusSeconds) {
        if (status) status.textContent = 'コンボ履歴と集計が一致しないため、送信できません。';
        return;
    }
    const incorrect = answerSequence.length - sequenceCorrect;
    const scoreV2 = calculateEarChallengeScore(sequenceCorrect, incorrect, comboBonuses);

    const nameInput = getEarElement('ear-challenge-name');
    const name = sanitizeEarChallengeName(nameInput ? nameInput.value : '');
    if (!name) {
        if (status) status.textContent = '名前は1〜16文字で、使用できない記号を含めないでください。';
        if (nameInput) nameInput.focus();
        return;
    }

    const payload = {
        name: name,
        mode: getEarRankingModeId(earChallengeState.mode),
        appVersion: EAR_APP_VERSION,
        score_v2: scoreV2,
        correct: sequenceCorrect,
        incorrect: incorrect,
        attempts: earChallengeState.attempts,
        elapsedMs: Math.round(earChallengeState.elapsedMs),
        answer_sequence: answerSequence
    };
    const submit = getEarElement('ear-challenge-submit');
    challenge.submissionPending = true;
    if (submit) {
        submit.disabled = true;
        submit.classList.add('opacity-50', 'cursor-not-allowed');
    }
    if (status) status.textContent = '登録状況を確認しています...';
    try {
        const before = await fetchEarRankingEntries();
        if (earChallengeState !== challenge) return;
        const pending = challenge.pendingSubmission;
        if (pending && countMatchingEarSubmissions(before, pending.payload) > pending.baseline) {
            challenge.submitted = true;
            if (status) status.textContent = '同じ内容の登録を確認しました。';
            loadEarRankings();
            return;
        }
        if (pending && JSON.stringify(payload) !== JSON.stringify(pending.payload)) {
            if (status) status.textContent = '前回の送信状況を確認できません。名前を元に戻し、ランキングをご確認ください。';
            return;
        }
        if (!pending) challenge.pendingSubmission = { payload, baseline: countMatchingEarSubmissions(before, payload) };
        if (status) status.textContent = '送信中...';
        await fetchEarRankingRequest(EAR_RANKING_ENDPOINT, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
        });
        if (earChallengeState !== challenge) return;
        const after = await fetchEarRankingEntries();
        if (earChallengeState !== challenge) return;
        if (countMatchingEarSubmissions(after, payload) > challenge.pendingSubmission.baseline) {
            challenge.submitted = true;
            if (status) status.textContent = '同じ内容の登録を確認しました。';
            renderEarRankings(after);
        } else if (status) {
            status.textContent = '送信しましたが登録を確認できません。再送前にランキングをご確認ください。';
        }
    } catch (error) {
        if (earChallengeState === challenge && status) {
            status.textContent = challenge.pendingSubmission
                ? '送信状況を確認できません。再送前にランキングをご確認ください。'
                : 'ランキングを確認できません。通信状態を確認して再度お試しください。';
        }
    } finally {
        challenge.submissionPending = false;
        if (earChallengeState === challenge && submit && !challenge.submitted) {
            submit.disabled = false;
            submit.classList.remove('opacity-50', 'cursor-not-allowed');
        }
    }
}

function countMatchingEarSubmissions(entries, payload) {
    return entries.filter(entry => entry && entry.name === payload.name && entry.mode === payload.mode &&
        entry.appVersion === payload.appVersion && entry.answerSequence === payload.answer_sequence &&
        Number(entry.scoreV2) === payload.score_v2 && Number(entry.correct) === payload.correct &&
        Number(entry.incorrect) === payload.incorrect && Number(entry.attempts) === payload.attempts &&
        Number(entry.elapsedMs) === payload.elapsedMs).length;
}

async function fetchEarRankingRequest(url, options) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        window.clearTimeout(timeout);
    }
}

async function fetchEarRankingEntries() {
    const response = await fetchEarRankingRequest(EAR_RANKING_ENDPOINT + '?action=list&ts=' + Date.now(), { cache: 'no-store' });
    if (!response.ok) throw new Error('Ranking request failed');
    const data = await response.json();
    if (!data || data.ok !== true || !Array.isArray(data.entries)) throw new Error('Invalid ranking response');
    return data.entries;
}

function formatEarRankingDate(createdAt) {
    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime())) return '-';
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${month}/${day} ${hours}:${minutes}`;
}

function getEarRankingScore(entry) {
    const scoreValue = entry && (entry.score_v2 ?? entry.scoreV2);
    if (scoreValue === '' || scoreValue === null || scoreValue === undefined) return NaN;
    const score = Number(scoreValue);
    return Number.isFinite(score) ? score : NaN;
}

function getEarRankingCorrect(entry) {
    const correct = Number(entry && entry.correct);
    return Number.isFinite(correct) ? correct : 0;
}

function compareEarRankingEntries(a, b) {
    return getEarRankingScore(b) - getEarRankingScore(a)
        || getEarRankingCorrect(b) - getEarRankingCorrect(a)
        || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
}

function getEarRankingPeriodStart(period, now = new Date()) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    if (period === 'month') {
        start.setDate(1);
        return start;
    }

    // Rankings use Monday as the first day of the week.
    const daysSinceMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - daysSinceMonday);
    return start;
}

function updateEarRankingPeriodLabels(now = new Date()) {
    const weekTab = getEarElement('ear-ranking-week-tab');
    const monthTab = getEarElement('ear-ranking-month-tab');
    const weekStart = getEarRankingPeriodStart('week', now);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    const formatDate = date => `${date.getMonth() + 1}/${date.getDate()}`;
    if (weekTab) weekTab.textContent = `今週（${formatDate(weekStart)}〜${formatDate(weekEnd)}）`;
    if (monthTab) monthTab.textContent = `今月（${now.getMonth() + 1}月）`;
}

function setEarRankingPeriod(period) {
    const showWeek = period === 'week';
    const weekPanel = getEarElement('ear-ranking-week-panel');
    const monthPanel = getEarElement('ear-ranking-month-panel');
    const weekTab = getEarElement('ear-ranking-week-tab');
    const monthTab = getEarElement('ear-ranking-month-tab');
    if (!weekPanel || !monthPanel || !weekTab || !monthTab) return;

    weekPanel.classList.toggle('hidden', !showWeek);
    monthPanel.classList.toggle('hidden', showWeek);
    weekTab.setAttribute('aria-selected', String(showWeek));
    monthTab.setAttribute('aria-selected', String(!showWeek));
    weekTab.setAttribute('tabindex', showWeek ? '0' : '-1');
    monthTab.setAttribute('tabindex', showWeek ? '-1' : '0');
    weekTab.classList.toggle('bg-sky-600', showWeek);
    weekTab.classList.toggle('text-white', showWeek);
    weekTab.classList.toggle('bg-slate-800', !showWeek);
    weekTab.classList.toggle('text-slate-300', !showWeek);
    weekTab.classList.toggle('hover:bg-slate-700', !showWeek);
    monthTab.classList.toggle('bg-sky-600', !showWeek);
    monthTab.classList.toggle('text-white', !showWeek);
    monthTab.classList.toggle('bg-slate-800', showWeek);
    monthTab.classList.toggle('text-slate-300', showWeek);
    monthTab.classList.toggle('hover:bg-slate-700', showWeek);
}

function handleEarRankingTabKey(event, period) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const nextPeriod = event.key === 'Home' ? 'week'
        : event.key === 'End' ? 'month'
            : period === 'week' ? 'month' : 'week';
    setEarRankingPeriod(nextPeriod);
    getEarElement('ear-ranking-' + nextPeriod + '-tab').focus();
}

function isEarRankingEntryInPeriod(entry, period, now = new Date()) {
    const date = new Date(entry && entry.createdAt);
    if (Number.isNaN(date.getTime())) return false;
    return date >= getEarRankingPeriodStart(period, now) && date <= now;
}

function renderEarRankings(entries) {
    const groups = Object.fromEntries(['week', 'month'].map(period => [period,
        Object.fromEntries(EAR_RANKING_MODES.map(({ id, suffix }) => [
            id, document.getElementById(`${id.startsWith('chords-scales-') ? 'free-' : ''}ear-ranking-${period}-${suffix}`)
        ]))
    ]));
    const rankingEntries = Array.isArray(entries) ? entries : [];
    const now = new Date();
    const measureCanvas = document.createElement('canvas').getContext('2d');
    const measureText = (value, weight, size) => {
        const text = String(value);
        if (!measureCanvas) return Array.from(text).length * size;
        measureCanvas.font = `${weight} ${size}px Inter, sans-serif`;
        return measureCanvas.measureText(text).width;
    };

    Object.entries(groups).forEach(([period, modes]) => {
        const entriesByMode = Object.fromEntries(Object.keys(modes).map(mode => [mode, rankingEntries
            .filter(entry => {
                const score = getEarRankingScore(entry);
                return entry && entry.mode === mode && Number.isFinite(score) && isEarRankingEntryInPeriod(entry, period, now);
            })
            .sort(compareEarRankingEntries)
            .slice(0, 10)
        ]));
        const maxNameLength = Object.values(entriesByMode).reduce((longest, modeEntries) =>
            modeEntries.reduce((max, entry) => Math.max(max, Array.from(String(entry.name || '名無し')).length), longest), 0);
        const periodEntries = Object.values(entriesByMode).reduce((all, modeEntries) => all.concat(modeEntries), []);
        const names = periodEntries.map(entry => String(entry.name || '名無し'));
        const scoreTexts = periodEntries.map(entry => `${getEarRankingScore(entry)}点`);
        const correctTexts = periodEntries.map(entry => String(getEarRankingCorrect(entry)));
        const dateTexts = periodEntries.map(entry => formatEarRankingDate(entry.createdAt));
        const measuredWidth = (values, header, dataWeight, headerSize) => Math.ceil(Math.max(
            measureText(header, '400', headerSize),
            ...values.map(value => measureText(value, dataWeight, 12))
        ) + 4);
        const nameWidth = Math.ceil(Math.max(
            Math.max(5, maxNameLength) * 12,
            measureText('ユーザー名', '400', 12),
            ...names.map(name => measureText(name, '400', 12))
        ) + 2);
        const rankWidth = measuredWidth(Array.from({ length: 10 }, (_, i) => String(i + 1)), '順位', '400', 12);
        const scoreWidth = measuredWidth(scoreTexts, 'スコア', '700', 12);
        const correctWidth = measuredWidth(correctTexts, '正解数', '400', 12);
        const dateWidth = measuredWidth(dateTexts, '日時', '400', 12);

        Object.entries(modes).forEach(([mode, list]) => {
            if (!list) return;
            list.innerHTML = '';
            list.classList.add('ear-ranking-list');
            list.style.setProperty('--ear-ranking-rank-width', `${rankWidth}px`);
            list.style.setProperty('--ear-ranking-rank-width-mobile', `${rankWidth}px`);
            list.style.setProperty('--ear-ranking-name-width', `${nameWidth}px`);
            list.style.setProperty('--ear-ranking-score-width', `${scoreWidth}px`);
            list.style.setProperty('--ear-ranking-score-width-mobile', `${scoreWidth}px`);
            list.style.setProperty('--ear-ranking-correct-width', `${correctWidth}px`);
            list.style.setProperty('--ear-ranking-correct-width-mobile', `${correctWidth}px`);
            list.style.setProperty('--ear-ranking-date-width', `${dateWidth}px`);
            list.style.setProperty('--ear-ranking-date-width-mobile', `${dateWidth}px`);
            const header = document.createElement('li');
            header.className = 'ear-ranking-row border-b border-slate-800 pb-1 text-xs leading-tight text-slate-400';
            header.setAttribute('role', 'presentation');
            ['順位', 'ユーザー名', 'スコア', '正解数', '日時'].forEach((label, index) => {
                const cell = document.createElement('span');
                cell.className = index === 1 ? 'min-w-0' : 'text-right';
                cell.textContent = label;
                header.appendChild(cell);
            });
            list.appendChild(header);
            const modeEntries = entriesByMode[mode] || [];
            if (modeEntries.length === 0) {
                const empty = document.createElement('li');
                empty.className = 'col-span-5 text-slate-400';
                empty.textContent = 'まだありません';
                list.appendChild(empty);
                return;
            }

            modeEntries.forEach((entry, index) => {
                const item = document.createElement('li');
                item.className = 'ear-ranking-row items-start text-[12px] leading-tight';
                const rank = document.createElement('span');
                rank.className = 'text-right text-slate-400 tabular-nums sm:pr-2';
                rank.textContent = String(index + 1);
                const name = document.createElement('span');
                name.className = 'min-w-0 text-white';
                name.textContent = String(entry.name || '名無し');
                const score = document.createElement('span');
                score.className = 'text-right font-bold text-emerald-300 tabular-nums';
                score.textContent = String(getEarRankingScore(entry)) + '点';
                const correct = document.createElement('span');
                correct.className = 'text-right text-slate-300 tabular-nums';
                correct.textContent = String(getEarRankingCorrect(entry));
                const date = document.createElement('span');
                date.className = 'whitespace-nowrap text-right text-slate-400 tabular-nums';
                date.textContent = formatEarRankingDate(entry.createdAt);
                item.append(rank, name, score, correct, date);
                list.appendChild(item);
            });
        });
    });
}

async function loadEarRankings() {
    const status = getEarElement('ear-ranking-status');
    updateEarRankingPeriodLabels();
    if (status) status.textContent = '読み込み中...';
    try {
        const entries = await fetchEarRankingEntries();
        renderEarRankings(entries);
        if (status) status.textContent = '最新のランキングを表示中';
    } catch (error) {
        renderEarRankings([]);
        if (status) status.textContent = 'ランキングを読み込めませんでした。更新を押してください。';
    }
}

function resetFreeEarCourse() {
    stopEarQuestionAudio();
    earState.total = 0;
    earState.correct = 0;
    earState.streak = 0;
    earState.currentQuestion = null;
    earState.answered = false;
    earState.audioReady = false;
    earState.absoluteAnswer = [];

    const absolutePanel = getEarElement('ear-absolute-answer');
    const scaleOptions = document.getElementById('free-ear-scale-options');
    const mode = document.getElementById(getPracticeControlId('mode'))?.value;
    if (currentTabId === 'eartrain2') updateEarChallengeAvailability();
    const instructions = getEarElement('ear-mode-rule');
    if (instructions) instructions.textContent = isScaleEarMode(mode)
        ? '・主音から上行するスケールの種類を選びます。'
        : '・低い音から順番に入力します。';
    const feedback = getEarElement('ear-feedback');
    const start = getEarElement('ear-start');
    const next = getEarElement('ear-next-btn');
    if (absolutePanel) absolutePanel.classList.add('hidden');
    if (scaleOptions) { scaleOptions.classList.add('hidden'); scaleOptions.innerHTML = ''; }
    if (next) next.classList.add('hidden');
    if (feedback) {
        feedback.textContent = '問題を開始してください';
        feedback.className = 'text-[13px] leading-snug font-bold px-2.5 py-1 rounded-md bg-slate-800 text-slate-400';
    }
    if (start) start.textContent = '問題を開始';
    updateEarScoreUI();
    updateEarReplayAvailability();
    if (currentTabId === 'eartrain2') renderEarOptionPreview();
}

function startFreeEarCourse() {
    resetFreeEarCourse();
    const mode = document.getElementById(getPracticeControlId('mode')).value;
    const start = getEarElement('ear-start');
    if (start) start.textContent = '最初からやり直す';
    setupNewEarQuestion(mode);
}

function prepareFreeEarReview() {
    if (!['eartrain2', 'eartrain3'].includes(currentTabId) || !earState.currentQuestion || !isFreeEarMode(earState.currentQuestion.mode)) return;
    stopEarQuestionAudio();
    updateEarReplayAvailability();
    getEarElement('ear-next-btn')?.classList.remove('hidden');
}

function nextFreeEarQuestion() {
    if (!['eartrain2', 'eartrain3'].includes(currentTabId) || !earState.answered || !earState.currentQuestion || !isFreeEarMode(earState.currentQuestion.mode)) return;
    getEarElement('ear-next-btn')?.classList.add('hidden');
    setupNewEarQuestion(document.getElementById(getPracticeControlId('mode')).value);
}

function setupNewEarQuestion(modeOverride = '') {
    stopEarQuestionAudio();
    const mode = modeOverride || document.getElementById('ear-mode').value;
    const freeMode = isFreeEarMode(mode);
    if (freeMode) getEarElement('ear-next-btn')?.classList.add('hidden');
    earState.answered = false;
    earState.audioReady = false;
    earState.absoluteAnswer = [];
    earState.currentPlaybackInstrument = '';
    earState.currentPlaybackSynth = false;

    const feedback = getEarElement('ear-feedback');
    setEarChallengeFeedbackLayout(earChallengeState.active && !freeMode);
    feedback.textContent = freeMode ? '音を聴いて回答してください' : '';
    feedback.className = freeMode
        ? 'text-[13px] leading-snug font-bold px-2.5 py-1 rounded-md bg-slate-800 text-slate-400'
        : 'text-[13px] leading-none md:leading-snug font-bold text-slate-400';

    const candidate = chooseEarQuestion(mode, previousEarQuestion);
    if (!candidate) {
        earState.currentQuestion = null;
        earState.answered = true;
        if (earChallengeState.active) {
            earChallengeState.questionUnavailable = true;
            if (!earChallengeState.starting) finishEarChallenge();
            const state = getEarElement('ear-challenge-state');
            if (state) state.textContent = '問題を作成できません';
        }
        feedback.textContent = '条件を満たす次の問題がありません。';
        setEarAudioStatus('条件を満たす次の問題がありません。', true);
        updateEarReplayAvailability();
        updateEarAnswerAvailability();
        return Promise.resolve(false);
    }
    const { rootMidi, target } = candidate;

    if (mode === EAR_INTERVAL_CHALLENGE_MODE) {
        earState.currentQuestion = {
            mode,
            targetName: target.name,
            notes: candidate.notes
        };
        renderEarOptions(EAR_INTERVALS.map(interval => interval.name), target.name);
    } else if (isScaleEarMode(mode)) {
        earState.currentQuestion = { mode, rootMidi, rootName: getEarRootName(rootMidi), target, targetName: target.name, notes: candidate.notes };
        renderScaleEarOptions(mode);
    } else if (freeMode) {
        const target = { notes: candidate.notes, names: candidate.notes.map(midi => EAR_ABSOLUTE_NOTE_NAMES[midi % 12]) };
        earState.currentQuestion = {
            mode: mode,
            target: target,
            notes: target.notes,
            names: target.names
        };
        renderAbsoluteNoteGame();
    } else if (mode.startsWith('chords-')) {
        const rootName = getEarRootName(rootMidi);
        const targetName = formatEarChordName(rootName, target);
        earState.currentQuestion = {
            mode: mode,
            rootMidi: rootMidi,
            rootName: rootName,
            targetName: targetName,
            target: target,
            notes: candidate.notes
        };
        renderEarChordOptions(mode, rootName, targetName);
    }

    previousEarQuestion = earState.currentQuestion;
    updateEarReplayAvailability();
    updateEarAnswerAvailability();
    return playEarQuestion();
}

function renderEarChordOptions(mode, rootName, correctAnswerName, preview = false) {
    const chordPool = getEarChordPool(mode);
    renderEarOptions(
        chordPool.map(chord => formatEarChordName(rootName, chord)),
        correctAnswerName,
        mode === 'chords-beginner' ? null : chordPool.map(getEarChordFamily),
        mode === 'chords-beginner' ? chordPool.map(chord => formatEarChordName(rootName, chord) + (chord.name === 'Major triad' ? '（メジャー）' : '（マイナー）')) : null,
        preview
    );
}

function renderEarOptions(options, correctAnswerName, optionGroups = null, optionLabels = null, preview = false) {
    const grid = getEarElement('ear-options-grid');
    const absolutePanel = getEarElement('ear-absolute-answer');
    grid.classList.remove('hidden');
    absolutePanel.classList.add('hidden');
    grid.innerHTML = '';

    const addOption = (optName, label = optName) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'min-w-0 whitespace-nowrap px-0 sm:px-1 py-2.5 bg-slate-950 hover:bg-slate-800 hover:border-slate-300 active:scale-95 border border-slate-500 rounded-lg font-semibold text-[15px] leading-tight text-slate-200 transition text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-900';
        if (preview) btn.className += ' opacity-50 cursor-not-allowed';
        btn.textContent = label;
        btn.disabled = preview;
        if (!preview) btn.onclick = () => handleEarChallengeAnswer(optName, correctAnswerName, btn);
        grid.appendChild(btn);
    };

    if (!Array.isArray(optionGroups)) {
        options.forEach((option, index) => addOption(option, optionLabels ? optionLabels[index] : option));
        return;
    }

    const groups = [
        { key: 'major', label: 'Major: △ / △7 系' },
        { key: 'minor', label: 'Minor: - / -7 系' },
        { key: 'dominant', label: 'Dom7 系' }
    ];
    groups.forEach(group => {
        const groupOptions = options.filter((option, index) => optionGroups[index] === group.key);
        if (groupOptions.length === 0) return;
        const heading = document.createElement('div');
        heading.className = 'col-span-full border-b border-slate-800 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-sky-300';
        heading.textContent = group.label;
        grid.appendChild(heading);
        groupOptions.forEach(option => addOption(option));
    });
}

function renderAbsoluteNoteGame() {
    const panel = getEarElement('ear-absolute-answer');
    const noteGrid = getEarElement('ear-absolute-note-grid');
    document.getElementById('free-ear-scale-options')?.classList.add('hidden');
    panel.classList.remove('hidden');
    noteGrid.innerHTML = '';

    EAR_ABSOLUTE_NOTE_NAMES.forEach(noteName => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'py-3.5 px-1 bg-slate-950 hover:bg-slate-800 hover:border-slate-300 active:scale-95 border border-slate-500 rounded-lg font-semibold text-xs text-slate-200 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-900';
        btn.textContent = noteName;
        btn.onclick = () => selectAbsoluteNote(noteName);
        noteGrid.appendChild(btn);
    });
    updateAbsoluteAnswerUI();
}

function formatScaleEarName(rootName, scaleName) {
    const suffix = /^(Natural|Harmonic|Melodic) Minor$/.test(scaleName) ? ' Scale' : '';
    return `${rootName} ${scaleName}${suffix}`;
}

function renderScaleEarOptions(mode, preview = false) {
    const grid = document.getElementById('free-ear-scale-options');
    const rootName = preview ? 'C' : earState.currentQuestion.rootName;
    document.getElementById('free-ear-absolute-answer')?.classList.add('hidden');
    grid.innerHTML = '';
    grid.classList.remove('hidden');
    for (const scale of getScaleEarPool(mode)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'min-h-11 rounded-lg border border-slate-500 bg-slate-950 px-3 py-2 text-left text-sm font-semibold text-slate-200 hover:bg-slate-800';
        if (preview) button.className += ' opacity-50 cursor-not-allowed';
        button.textContent = formatScaleEarName(rootName, scale.name);
        button.disabled = preview;
        if (!preview) button.onclick = () => handleEarChallengeAnswer(scale.name, earState.currentQuestion.targetName, button);
        grid.appendChild(button);
    }
}

function updateAbsoluteAnswerUI() {
    const question = earState.currentQuestion;
    if (!question || !question.mode.startsWith('absolute-notes-')) return;
    const answer = earState.absoluteAnswer;
    const count = getEarElement('ear-absolute-count');
    const sequence = getEarElement('ear-absolute-sequence');
    count.textContent = answer.length + ' / ' + question.names.length;
    sequence.textContent = answer.length ? answer.join(EAR_SEQUENCE_SEPARATOR) : String.fromCharCode(0x2014);

    const noteGrid = getEarElement('ear-absolute-note-grid');
    noteGrid.querySelectorAll('button').forEach(button => {
        const used = answer.includes(button.textContent);
        button.disabled = used || earState.answered || !earState.audioReady;
        button.classList.toggle('opacity-40', button.disabled);
        button.classList.toggle('cursor-not-allowed', button.disabled);
    });
    const submit = getEarElement('ear-absolute-submit');
    submit.disabled = !earState.audioReady || earState.answered || answer.length !== question.names.length;
    submit.classList.toggle('opacity-40', submit.disabled);
    submit.classList.toggle('cursor-not-allowed', submit.disabled);
    if (earState.answered) {
        getEarElement('ear-absolute-answer').querySelectorAll('button').forEach(button => {
            button.disabled = true;
            button.classList.add('opacity-40', 'cursor-not-allowed');
        });
    }
}

function selectAbsoluteNote(noteName) {
    if (!earState.audioReady || earState.answered || !earState.currentQuestion || !earState.currentQuestion.mode.startsWith('absolute-notes-')) return;
    if (earState.absoluteAnswer.length >= earState.currentQuestion.names.length) return;
    if (earState.absoluteAnswer.includes(noteName)) return;
    earState.absoluteAnswer.push(noteName);
    updateAbsoluteAnswerUI();
}

function clearAbsoluteAnswer() {
    if (earState.answered) return;
    earState.absoluteAnswer = [];
    updateAbsoluteAnswerUI();
}

function undoAbsoluteAnswer() {
    if (earState.answered) return;
    earState.absoluteAnswer.pop();
    updateAbsoluteAnswerUI();
}

function submitAbsoluteAnswer() {
    const question = earState.currentQuestion;
    if (!earState.audioReady || earState.answered || !question || !question.mode.startsWith('absolute-notes-')) return;
    if (earState.absoluteAnswer.length !== question.names.length) return;

    earState.answered = true;
    updateEarAnswerAvailability();
    updateEarReplayAvailability();
    earState.total++;
    const isCorrect = earState.absoluteAnswer.every((name, index) => name === question.names[index]);
    const feedback = getEarElement('ear-feedback');
    const correctAnswer = question.names.join(EAR_SEQUENCE_SEPARATOR);
    const userAnswer = earState.absoluteAnswer.join(EAR_SEQUENCE_SEPARATOR);
    if (isCorrect) {
        earState.correct++;
        earState.streak++;
        feedback.textContent = `正解 | 回答: ${userAnswer} | 正解: ${correctAnswer}`;
        feedback.className = 'text-[13px] leading-relaxed font-bold px-2.5 py-2 rounded-md bg-emerald-950 text-emerald-300 border border-emerald-800/50 break-words';
    } else {
        earState.streak = 0;
        feedback.textContent = `不正解 | 回答: ${userAnswer} | 正解: ${correctAnswer}`;
        feedback.className = 'text-[13px] leading-relaxed font-bold px-2.5 py-2 rounded-md bg-rose-950 text-rose-300 border border-rose-800/50 break-words';
    }
    updateAbsoluteAnswerUI();
    updateEarScoreUI();
    prepareFreeEarReview();
}

async function playEarQuestion(questionOverride = null, instrumentOverride = '', forceSynth = false) {
    const question = questionOverride || earState.currentQuestion;
    if (!question) return false;
    if (!questionOverride) {
        earState.audioReady = false;
        updateEarAnswerAvailability();
    }
    let ctx;
    try {
        ctx = getAudioContext();
    } catch (error) {
        console.error('AudioContext is unavailable.', error);
        setEarAudioStatus('このブラウザでは音声を開始できません。別のブラウザでお試しください。', true);
        return false;
    }
    stopEarQuestionAudio();
    const playbackToken = earPlaybackToken;
    const isCurrent = () => playbackToken === earPlaybackToken && (questionOverride || earState.currentQuestion === question);
    const notes = question.notes.slice();
    const freeMode = isFreeEarMode(question.mode);
    const isAbsolute = isAbsoluteEarMode(question.mode);
    const isScale = isScaleEarMode(question.mode);
    const challenge = !questionOverride && earChallengeState.active && earChallengeState.mode === question.mode ? earChallengeState : null;
    const instrumentId = freeMode ? getPracticeControlId('instrument') : 'ear-instrument';
    const inst = instrumentOverride || challenge?.instrumentId || document.getElementById(instrumentId).value;
    const sampleLabel = EAR_SAMPLE_LABELS[inst] || '音源';
    const isInterval = question.mode === EAR_INTERVAL_CHALLENGE_MODE;
    const volume = isInterval ? 0.3 : isAbsolute ? 0.18 : 0.22;
    let useSynth = forceSynth || (inst === 'piano' && challenge?.pianoFallback);

    setEarAudioStatus('音声の準備を確認しています...');
    const audioReady = await ensureAudioContextRunning(ctx);
    if (!isCurrent()) return false;
    if (!audioReady) {
        setEarAudioStatus('音声を開始できません。音量・消音モード・出力先を確認してください。', true);
        return false;
    }

    if (useSynth) {
        setEarAudioStatus('合成音で再生中');
    } else {
        setEarAudioStatus(sampleLabel + 'の音源を読み込み中...');
        const requiredNotes = inst === 'piano' && challenge?.starting ? getEarChallengeMidiNotes(challenge.mode) : notes;
        const loadResult = await loadSampledInstrumentWithTimeout(ctx, inst, requiredNotes, getEarSampleVelocity(volume), playbackToken);
        if (!isCurrent()) return false;
        useSynth = !loadResult.instrument;
        if (!useSynth) {
            setEarAudioStatus(sampleLabel + '音源で再生中');
        } else if (loadResult.reason === 'timeout') {
            setEarAudioStatus('音源の読み込みが長引いたため、合成音に切り替えます。', true);
        } else {
            setEarAudioStatus('音源を読み込めなかったため、合成音に切り替えます。', true);
        }
    }

    if (ctx.state !== 'running') {
        const resumed = await ensureAudioContextRunning(ctx);
        if (!isCurrent()) return false;
        if (!resumed) {
            stopEarQuestionAudio();
            setEarAudioStatus('音声を再開できません。音声テストをお試しください。', true);
            return false;
        }
    }

    const scheduleNotes = () => {
        restoreEarAudio();
        const now = ctx.currentTime + 0.04;
        if (isInterval) {
            playEarNote(notes[0], now, 1.2, volume, inst);
            playEarNote(notes[1], now + 0.6, 1.6, volume, inst);
        } else if (isScale) {
            // Slightly overlap adjacent notes to create a connected articulation.
            const spacing = {
                'scales-beginner': 0.3, 'scales-easy': 0.3, 'scales-medium': 0.25,
                'scales-hard': 0.2, 'scales-super-hard': 0.15
            }[question.mode] ?? 0.3;
            notes.forEach((midi, i) => playEarNote(midi, now + i * spacing, i === notes.length - 1 ? 0.8 : spacing + 0.04, volume, inst, true));
        } else {
            const spacing = isAbsolute ? 0 : 0.03;
            const duration = isAbsolute ? 2.8 : 2.2;
            notes.forEach((midi, i) => playEarNote(midi, now + i * spacing, duration, volume, inst));
        }
    };

    try {
        scheduleNotes();
    } catch (error) {
        console.warn('Ear question playback failed.', error);
        stopEarQuestionAudio();
        if (useSynth) {
            setEarAudioStatus('合成音の再生にも失敗しました。音声テストをお試しください。', true);
            return false;
        }

        useSynth = true;
        setEarAudioStatus('音源の再生に失敗しました。合成音に切り替えます。', true);
        try {
            scheduleNotes();
        } catch (fallbackError) {
            console.error('Synth fallback playback failed.', fallbackError);
            stopEarQuestionAudio();
            setEarAudioStatus('合成音の再生にも失敗しました。音声テストをお試しください。', true);
            return false;
        }
    }
    if (useSynth && inst === 'piano' && challenge) challenge.pianoFallback = true;
    if (!questionOverride) {
        earState.currentPlaybackInstrument = inst;
        earState.currentPlaybackSynth = useSynth;
        earState.audioReady = true;
        if (freeMode && !earState.answered) {
            const feedback = getEarElement('ear-feedback');
            if (feedback) feedback.textContent = '音を聴いて回答してください';
        }
        updateEarAnswerAvailability();
    }
    return true;
}

function handleEarChallengeAnswer(selected, correct, buttonEl) {
    if (!earChallengeState.active || earChallengeState.starting || !earState.audioReady) return;
    if (performance.now() >= earChallengeState.deadline) {
        finishEarChallenge();
        return;
    }
    if (earState.answered) return;

    const question = earState.currentQuestion;
    const scaleRoot = isScaleEarMode(question?.mode)
        ? question.rootName || EAR_ROOT_NAMES[question.rootMidi % 12]
        : null;
    const displayName = name => scaleRoot ? formatScaleEarName(scaleRoot, name) : name;
    if (question) {
        earChallengeState.history.push({
            mode: question.mode,
            targetName: displayName(question.targetName || correct),
            selectedName: displayName(selected),
            wasCorrect: selected === correct,
            notes: question.notes.slice(),
            selectedNotes: isScaleEarMode(question.mode) ? getScaleEarPool(question.mode).find(scale => scale.name === selected)?.intervals.map(interval => question.rootMidi + interval) : null,
            instrumentId: earState.currentPlaybackInstrument || earChallengeState.instrumentId,
            playedWithSynth: earState.currentPlaybackSynth
        });
    }
    earState.answered = true;
    updateEarReplayAvailability();
    earState.total++;
    earChallengeState.attempts++;
    stopEarQuestionAudio();
    const feedback = getEarElement('ear-feedback');
    document.getElementById('ear-feedback-row')?.classList.remove('hidden');

    if (selected === correct) {
        earState.correct++;
        earState.streak++;
        earChallengeState.correct++;
        earChallengeState.combo++;
        const reachedCombo = earChallengeState.combo === 5;
        if (reachedCombo) {
            earChallengeState.deadline += 3000;
            earChallengeState.bonusSeconds += 3;
            earChallengeState.combo = 0;
            showEarComboBonus();
        }
        feedback.textContent = reachedCombo ? '🎉 正解！ +3秒' : '🎉 正解です！';
        feedback.className = 'whitespace-nowrap text-[13px] leading-none md:leading-snug font-bold px-2 md:px-2.5 py-0.5 md:py-1 rounded-md bg-emerald-950 text-emerald-300 border border-emerald-800/50';
        buttonEl.className = 'min-w-0 whitespace-nowrap px-0 sm:px-1 py-2.5 bg-emerald-600 border border-emerald-200 text-white font-bold rounded-lg text-[15px] leading-tight text-center shadow-lg';
    } else {
        earState.streak = 0;
        earChallengeState.combo = 0;
        feedback.textContent = `❌ 不正解...（正解: ${displayName(correct)}）`;
        feedback.className = 'whitespace-nowrap text-[13px] leading-none md:leading-snug font-bold px-2 md:px-2.5 py-0.5 md:py-1 rounded-md bg-rose-950 text-rose-300 border border-rose-800/50';
        buttonEl.className = 'min-w-0 whitespace-nowrap px-0 sm:px-1 py-2.5 bg-rose-600 border border-rose-200 text-white font-bold rounded-lg text-[15px] leading-tight text-center';
    }

    if (isScaleEarMode(question?.mode)) {
        feedback.className = feedback.className.replace('whitespace-nowrap', 'whitespace-normal break-words');
        buttonEl.className = 'min-h-11 min-w-0 rounded-lg border px-3 py-2 text-left text-sm font-bold break-words ' +
            (selected === correct ? 'bg-emerald-600 border-emerald-200 text-white' : 'bg-rose-600 border-rose-200 text-white');
    }
    updateEarAnswerAvailability();
    updateEarChallengeUI(earChallengeState.deadline - performance.now());
    updateEarScoreUI();
    const challenge = earChallengeState;
    setTimeout(() => {
        if (earChallengeState === challenge && challenge.active) setupNewEarQuestion(challenge.mode);
    }, EAR_NEXT_QUESTION_DELAY_MS);
}

function updateEarScoreUI() {
    const score = getEarElement('ear-score');
    const accuracy = getEarElement('ear-accuracy');
    const pct = earState.total > 0 ? Math.round((earState.correct / earState.total) * 100) : 0;
    if (score) score.textContent = `${earState.correct} / ${earState.total}`;
    if (accuracy) accuracy.textContent = `正解率: ${pct}% | 連続正解: ${earState.streak}`;
}
