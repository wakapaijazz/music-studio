const NOTE_OFFSET = {
    'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4,
    'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9,
    'A#': 10, 'Bb': 10, 'B': 11
};

function isAbsoluteEarMode(mode) {
    return String(mode || '').startsWith('absolute-notes-');
}

function isScaleEarMode(mode) {
    return ['scales-beginner', 'scales-easy', 'scales-medium', 'scales-hard', 'scales-super-hard'].includes(mode);
}

function isFreeEarMode(mode) {
    return isAbsoluteEarMode(mode) || isScaleEarMode(mode);
}

function getEarUiPrefix() {
    return currentTabId === 'eartrain2' ? 'free-' : currentTabId === 'eartrain3' ? 'practice-' : '';
}

function getPracticeControlId(suffix) {
    return currentTabId === 'eartrain3' ? 'ear-practice-' + suffix : 'ear-free-' + suffix;
}

function getEarElement(id) {
    return document.getElementById(getEarUiPrefix() + id);
}

let currentTabId = 'eartrain';
function goToStudioTop(event) {
    if (event && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    event?.preventDefault();
    if (currentTabId !== 'eartrain') switchTab('eartrain');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function switchTab(tabId) {
    const tabIds = ['metronome', 'chords', 'eartrain', 'eartrain2', 'eartrain3'];
    if (currentTabId !== tabId) {
        if (currentTabId === 'metronome') {
            if (isMetroRunning) stopMetronome();
            stopRhythmGame();
        } else if (currentTabId === 'chords') {
            stopChordAudio();
        } else if (currentTabId === 'eartrain') {
            if (earChallengeState.active) finishEarChallenge({ stopped: true });
            else stopEarQuestionAudio();
        } else if (currentTabId === 'eartrain2' || currentTabId === 'eartrain3') {
            if (earChallengeState.active) finishEarChallenge({ stopped: true });
            else stopEarQuestionAudio();
            if (earState.currentQuestion && !earState.answered) {
                earState.audioReady = false;
                updateEarAnswerAvailability();
            }
        }
    }
    currentTabId = tabId;
    tabIds.forEach(id => {
        const selected = id === tabId;
        document.getElementById('tab-' + id).classList.toggle('hidden', !selected);
        const button = document.getElementById('tab-' + id + '-btn');
        button.classList.toggle('tab-active', selected);
        button.setAttribute('aria-selected', String(selected));
    });

    if (tabId === 'chords') {
        renderChord();
    } else if (tabId === 'eartrain') {
        if (isScaleEarMode(earChallengeState.mode)) {
            document.getElementById('ear-challenge-result')?.classList.add('hidden');
            document.getElementById('ear-challenge-review-panel')?.classList.add('hidden');
        }
        updateEarChallengeAvailability();
        renderEarOptionPreview();
        loadEarRankings();
    } else if (tabId === 'eartrain2') {
        loadEarRankings();
        if (!isScaleEarMode(earChallengeState.mode)) {
            document.getElementById('free-ear-challenge-result')?.classList.add('hidden');
            document.getElementById('free-ear-challenge-review-panel')?.classList.add('hidden');
        }
        if (!earState.currentQuestion || !isScaleEarMode(earState.currentQuestion.mode)) {
            resetFreeEarCourse();
        } else if (!earState.answered && !earState.audioReady) {
            setEarAudioStatus('中断中です。もう一度再生してください。');
            const feedback = getEarElement('ear-feedback');
            if (feedback) feedback.textContent = '「もう1回再生する」を押すと回答を続けられます。';
        }
    } else if (tabId === 'eartrain3') {
        if (!earState.currentQuestion || !isAbsoluteEarMode(earState.currentQuestion.mode)) resetFreeEarCourse();
        else if (!earState.answered && !earState.audioReady) {
            setEarAudioStatus('中断中です。もう一度再生してください。');
            const feedback = getEarElement('ear-feedback');
            if (feedback) feedback.textContent = '「もう1回再生する」を押すと回答を続けられます。';
        }
    }
}
