import { loadStudioSource } from './studio-source.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = await loadStudioSource();

function createEnvironment(extra = {}) {
    const elements = new Map();
    function element(id) {
        if (!elements.has(id)) elements.set(id, {
            value: id === 'ear-challenge-name' ? 'テスト' : '', textContent: '', disabled: false,
            classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, focus() {},
            querySelectorAll() { return []; }, appendChild() {}
        });
        return elements.get(id);
    }
    return {
        window: { setTimeout, clearTimeout }, document: { getElementById: element, querySelectorAll: () => [], createElement: () => ({}) },
        performance: { now: () => 50000 }, setInterval, clearInterval, AbortController, console,
        ...extra
    };
}

test('stopping or leaving the metronome disconnects its scheduled output', () => {
    const env = createEnvironment();
    const result = runInNewContext(`${script}
        const outputs = [];
        const scheduled = [];
        const ctx = { currentTime: 0, createGain() {
            const output = { disconnected: false, connect() {}, disconnect() { this.disconnected = true; } };
            outputs.push(output); return output;
        }};
        getAudioContext = () => ctx;
        getMasterNode = () => ({});
        getRhythmLayers = () => [{ type: 'a', beats: 3, sound: 'stick', accent: false }];
        playPercussion = (sound, time, accent, output) => scheduled.push({ time, output });
        scheduleVisualDot = () => {};
        clearActiveDots = () => {};
        toggleMetronome();
        stopMetronome();
        const firstStopped = outputs[0].disconnected && scheduled.every(note => note.output === outputs[0]);
        toggleMetronome();
        currentTabId = 'metronome';
        resetFreeEarCourse = () => {};
        loadEarRankings = () => {};
        switchTab('eartrain2');
        ({ firstStopped, secondStopped: outputs[1].disconnected, running: isMetroRunning,
            scheduledOnlyNearby: scheduled.length > 0 && scheduled.every(note => note.time < 0.2) })`, env);
    assert.equal(result.firstStopped, true);
    assert.equal(result.secondStopped, true);
    assert.equal(result.running, false);
    assert.equal(result.scheduledOnlyNearby, true);
});

test('tempo changes preserve bar phase and replace future audio within the lookahead', () => {
    const env = createEnvironment({ setInterval: () => 1, clearInterval() {} });
    const result = runInNewContext(`${script}
        const outputs = [], events = [];
        const ctx = { currentTime: 0, createGain() {
            const output = { disconnected: false, connect() {}, disconnect() { this.disconnected = true; } };
            outputs.push(output); return output;
        }};
        getAudioContext = () => ctx; getMasterNode = () => ({});
        getRhythmLayers = () => [{type: 'a', beats: 13, sound: 'stick', accent: true}];
        playPercussion = (sound, time, accent, output) => events.push({sound, time, output});
        scheduleVisualDot = () => {}; clearActiveDots = () => {};
        beatsA = 13; bpm = 40; toggleMetronome();
        ctx.currentTime = 0.10;
        const beforePhase = (ctx.currentTime - metroBarOrigin) / metroBarDuration;
        updateBpm(260);
        const afterPhase = (ctx.currentTime - metroBarOrigin) / metroBarDuration;
        ctx.currentTime = 0.15; schedulePolyrhythmLoop();
        const result = { beforePhase, afterPhase, firstDisconnected: outputs[0].disconnected,
            nextEvent: events.find(event => event.output === outputs[1])?.time,
            scheduledTooFar: events.some(event => event.time > 0.35) };
        stopMetronome(); result`, env);
    assert.ok(Math.abs(result.beforePhase - result.afterPhase) < 1e-9);
    assert.equal(result.firstDisconnected, true);
    assert.ok(result.nextEvent > 0.15 && result.nextEvent < 0.35);
    assert.equal(result.scheduledTooFar, false);
});

test('the rolling scheduler plays every layer once per beat across bar boundaries', () => {
    const env = createEnvironment({ setInterval: () => 1, clearInterval() {} });
    const result = runInNewContext(`${script}
        const ctx = { currentTime: 0, createGain: () => ({connect() {}, disconnect() {}}) };
        const events = [];
        getAudioContext = () => ctx; getMasterNode = () => ({});
        getRhythmLayers = () => [3, 4, 5, 7].map((beats, i) => ({type:String(i), beats, sound:String(i), accent:false}));
        playPercussion = (sound, time) => events.push({sound, time});
        scheduleVisualDot = () => {}; clearActiveDots = () => {};
        beatsA = 3; bpm = 100; toggleMetronome();
        for (let i = 1; i <= 200; i++) { ctx.currentTime = i / 40; schedulePolyrhythmLoop(); }
        stopMetronome(); events`, env);
    const observed = Array.from(result, event => `${event.sound}:${event.time.toFixed(6)}`).sort();
    const expected = [];
    for (let bar = 0; bar < 4; bar++) {
        for (const [layer, beats] of [3, 4, 5, 7].entries()) {
            for (let beat = 0; beat < beats; beat++) {
                const time = 0.05 + bar * 1.8 + beat * 1.8 / beats;
                if (time < 5.2) expected.push(`${layer}:${time.toFixed(6)}`);
            }
        }
    }
    assert.deepEqual(observed, expected.sort());
});

test('changing a sound replaces notes already queued inside the lookahead', () => {
    const env = createEnvironment({ setInterval: () => 1, clearInterval() {} });
    const result = runInNewContext(`${script}
        const outputs = [], events = [];
        const ctx = { currentTime: 0, createGain() {
            const output = { disconnected: false, connect() {}, disconnect() { this.disconnected = true; } };
            outputs.push(output); return output;
        }};
        getAudioContext = () => ctx; getMasterNode = () => ({});
        let sound = 'stick';
        getRhythmLayers = () => [{type:'a', beats:2, sound, accent:false}];
        playPercussion = (sound, time, accent, output) => events.push({sound, time, output});
        scheduleVisualDot = () => {}; clearActiveDots = () => {};
        beatsA = 2; bpm = 260; toggleMetronome();
        ctx.currentTime = 0.14; schedulePolyrhythmLoop();
        sound = 'cowbell'; refreshMetronomeSchedule();
        const next = events.find(event => event.sound === 'cowbell');
        const result = { disconnected: outputs[0].disconnected, oldQueued: events.some(event => event.sound === 'stick' && event.time > 0.14),
            newSound: !!next, time: next?.time };
        stopMetronome(); result`, env);
    assert.equal(result.disconnected, true);
    assert.equal(result.oldQueued, true);
    assert.equal(result.newSound, true);
    assert.ok(result.time > 0.14 && result.time < 0.34);
});

test('every metronome sound is routed through the stoppable output', () => {
    const env = createEnvironment();
    const result = runInNewContext(`${script}
        const destination = {};
        const routes = [];
        const parameter = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
        const node = () => ({ gain: parameter(), frequency: parameter(), Q: parameter(),
            connect(target) { if (target === destination) routes.push(target); }, start() {}, stop() {} });
        const ctx = { sampleRate: 44100, createGain: node, createOscillator: node,
            createBiquadFilter: node, createBufferSource: node,
            createBuffer: (channels, length) => ({getChannelData: () => new Float32Array(length)}) };
        getAudioContext = () => ctx;
        ['cowbell', 'stick', 'hihat', 'shaker', 'clap', 'click'].forEach(sound => playPercussion(sound, 0, false, destination));
        routes.length`, env);
    assert.equal(result, 8); // Clap has three separately scheduled bursts.
});

test('cancelling during preparation does not create a misleading result', () => {
    const env = createEnvironment();
    const result = runInNewContext(`${script}
        stopEarQuestionAudio = () => {};
        updateEarChallengeAvailability = () => {};
        updateEarReplayAvailability = () => {};
        updateEarAnswerAvailability = () => {};
        updateEarChallengeUI = () => {};
        setEarAudioStatus = () => {};
        earChallengeState.active = true; earChallengeState.starting = true;
        finishEarChallenge();
        ({ active: earChallengeState.active, starting: earChallengeState.starting,
            completed: earChallengeState.completed, elapsedMs: earChallengeState.elapsedMs })`, env);
    assert.equal(result.active, false);
    assert.equal(result.starting, false);
    assert.equal(result.completed, false);
    assert.equal(result.elapsedMs, 0);
});

test('challenge button starts or stops according to the current state', () => {
    const env = createEnvironment();
    const result = runInNewContext(`${script}
        let starts = 0, stops = 0;
        startEarChallenge = () => { starts++; };
        finishEarChallenge = () => { stops++; };
        earChallengeState.active = false; toggleEarChallenge();
        earChallengeState.active = true; toggleEarChallenge();
        ({ starts, stops })`, env);
    assert.equal(result.starts, 1);
    assert.equal(result.stops, 1);
});

test('leaving either ear challenge tab treats the session as stopped', () => {
    const env = createEnvironment();
    const result = runInNewContext(`${script}
        const calls = [];
        stopEarQuestionAudio = () => {};
        renderChord = () => {};
        finishEarChallenge = options => { calls.push({ tab: currentTabId, stopped: options?.stopped }); earChallengeState.active = false; };
        for (const tab of ['eartrain', 'eartrain2']) {
            currentTabId = tab;
            earChallengeState.active = true;
            earState.currentQuestion = null;
            switchTab('chords');
        }
        calls`, env);
    assert.deepEqual(Array.from(result, call => ({...call})), [
        { tab: 'eartrain', stopped: true }, { tab: 'eartrain2', stopped: true }
    ]);
});

test('all ear training 1 courses show their live statistics while playing', () => {
    const env = createEnvironment();
    const result = runInNewContext(`${script}
        const visibility = [];
        const columns = [];
        const hud = document.getElementById('ear-mobile-hud');
        hud.classList.toggle = (name, value) => { if (name === 'hidden') visibility.push(!value); };
        document.getElementById('ear-options-grid').classList.add = name => { columns.push(name); };
        earChallengeState = { active: true, completed: false, starting: false,
            correct: 3, attempts: 4, combo: 3, bonusSeconds: 0 };
        for (const mode of ['chords-beginner', 'chords-easy', 'chords-medium', 'chords-hard', 'chords-super-hard', 'chords-intervals']) {
            document.getElementById('ear-mode').value = mode;
            updateEarChallengeAvailability();
        }
        updateEarChallengeUI(42500);
        const display = ['time', 'score', 'correct', 'combo'].map(name => document.getElementById('ear-mobile-' + name).textContent);
        earChallengeState.active = false;
        updateEarChallengeAvailability();
        ({ visibility, display, columns })`, env);
    assert.deepEqual(Array.from(result.visibility), [true, true, true, true, true, true, false]);
    assert.deepEqual(Array.from(result.display), ['42.5秒', '28', '3', '3 / 5']);
    assert.ok(Array.from(result.columns).every(name => name === 'grid-cols-2'));
});

test('scale challenge button switches both its background and hover colors', () => {
    const env = createEnvironment();
    const result = runInNewContext(`${script}
        currentTabId = 'eartrain2';
        document.getElementById('ear-free-mode').value = 'scales-beginner';
        const button = document.getElementById('free-ear-challenge-start');
        const classes = new Set(['bg-emerald-600', 'hover:bg-emerald-500']);
        button.classList.toggle = (name, enabled) => enabled ? classes.add(name) : classes.delete(name);
        earChallengeState.active = true; updateEarChallengeAvailability();
        const active = [...classes];
        earChallengeState.active = false; updateEarChallengeAvailability();
        ({ active, idle: [...classes] })`, env);
    assert.deepEqual(Array.from(result.active).sort(), ['bg-rose-600', 'hover:bg-rose-500']);
    assert.deepEqual(Array.from(result.idle).sort(), ['bg-emerald-600', 'hover:bg-emerald-500']);
});

test('stopping an active challenge preserves its result and permits review', () => {
    const env = createEnvironment();
    const result = runInNewContext(`${script}
        let audioStopped = false, reviewRendered = false, remaining, audioStatus;
        stopEarQuestionAudio = () => { audioStopped = true; };
        updateEarChallengeAvailability = () => {};
        updateEarReplayAvailability = () => {};
        updateEarAnswerAvailability = () => {};
        updateEarChallengeUI = value => { remaining = value; };
        setEarAudioStatus = value => { audioStatus = value; };
        renderEarChallengeReview = () => { reviewRendered = true; };
        earChallengeState = { active: true, starting: false, startedAt: 1000, deadline: 61000,
            mode: 'chords-beginner', correct: 1, attempts: 1, bonusSeconds: 0,
            history: [{ wasCorrect: true }] };
        toggleEarChallenge();
        ({ active: earChallengeState.active, completed: earChallengeState.completed,
            correct: earChallengeState.correct, history: earChallengeState.history.length,
            elapsed: earChallengeState.elapsedMs, audioStopped, reviewRendered, remaining, audioStatus,
            title: document.getElementById('ear-challenge-result-title').textContent })`, env);
    assert.equal(result.active, false);
    assert.equal(result.completed, true);
    assert.equal(result.correct, 1);
    assert.equal(result.history, 1);
    assert.equal(result.elapsed, 49000);
    assert.equal(result.audioStopped, true);
    assert.equal(result.reviewRendered, true);
    assert.equal(result.remaining, 11000);
    assert.equal(result.audioStatus, 'チャレンジを中止しました。');
    assert.match(result.title, /チャレンジ中止/);
});

test('a previous challenge clock cannot run after a new challenge starts', () => {
    let scheduled = 0;
    const env = createEnvironment({ requestAnimationFrame: () => { scheduled++; } });
    runInNewContext(`${script}
        const previous = { active: false, starting: false, deadline: 60000 };
        earChallengeState = { active: true, starting: true };
        updateEarChallengeClock(previous);`, env);
    assert.equal(scheduled, 0);
});

test('a completed attempt with zero correct answers permits submission', () => {
    const env = createEnvironment();
    const result = runInNewContext(`${script}
        stopEarQuestionAudio = () => {};
        updateEarChallengeAvailability = () => {};
        updateEarReplayAvailability = () => {};
        updateEarAnswerAvailability = () => {};
        updateEarChallengeUI = () => {};
        renderEarChallengeReview = () => {};
        let showSubmission;
        document.getElementById('ear-challenge-submit-area').classList.toggle = (name, hidden) => { showSubmission = !hidden; };
        earChallengeState = { active: true, starting: false, startedAt: 1000,
            correct: 0, attempts: 1, bonusSeconds: 0, history: [{wasCorrect: false}] };
        finishEarChallenge();
        showSubmission`, env);
    assert.equal(result, true);
});

test('changing courses preserves an unsubmitted result, name and original mode', () => {
    const env = createEnvironment();
    const result = runInNewContext(`${script}
        stopEarQuestionAudio = () => {};
        updateEarChallengeAvailability = () => {};
        updateEarReplayAvailability = () => {};
        const resultElement = document.getElementById('ear-challenge-result');
        let hidden = false;
        resultElement.classList.add = name => { if (name === 'hidden') hidden = true; };
        earChallengeState = { active: false, completed: true, submitted: false, attempts: 1,
            mode: 'chords-beginner', history: [{wasCorrect: false}] };
        document.getElementById('ear-mode').value = 'chords-easy';
        handleEarModeChange();
        ({ hidden, completed: earChallengeState.completed, submitted: earChallengeState.submitted,
            mode: earChallengeState.mode, name: document.getElementById('ear-challenge-name').value,
            attempts: earChallengeState.attempts })`, env);
    assert.equal(result.hidden, false);
    assert.equal(result.completed, true);
    assert.equal(result.submitted, false);
    assert.equal(result.mode, 'chords-beginner');
    assert.equal(result.name, 'テスト');
    assert.equal(result.attempts, 1);
});

test('a retained result is submitted under its original course after switching', async () => {
    const env = createEnvironment();
    const result = await runInNewContext(`${script}
        stopEarQuestionAudio = () => {};
        updateEarChallengeAvailability = () => {};
        updateEarReplayAvailability = () => {};
        renderEarRankings = () => {};
        earChallengeState = { active: false, completed: true, submitted: false, attempts: 1,
            correct: 1, bonusSeconds: 0, elapsedMs: 1250, mode: 'chords-beginner', history: [{wasCorrect: true}] };
        document.getElementById('ear-mode').value = 'chords-easy';
        handleEarModeChange();
        const entry = { name: 'テスト', mode: 'chords-beginner', appVersion: EAR_APP_VERSION,
            answerSequence: 'o', scoreV2: 10, correct: 1, incorrect: 0, attempts: 1, elapsedMs: 1250 };
        let checks = 0, sent;
        fetchEarRankingEntries = async () => ++checks === 1 ? [] : [entry];
        fetchEarRankingRequest = async (url, options) => { sent = JSON.parse(options.body); return {type:'opaque'}; };
        (async () => { await submitEarChallengeScore(); return {sent, submitted: earChallengeState.submitted}; })()`, env);
    assert.equal(result.sent.mode, 'chords-beginner');
    assert.equal(result.submitted, true);
});

test('Super Hard scale results are sent to a separate compatible ranking mode', async () => {
    const env = createEnvironment();
    const result = await runInNewContext(`${script}
        currentTabId = 'eartrain2';
        document.getElementById('free-ear-challenge-name').value = 'テスト';
        earChallengeState = { active: false, completed: true, submitted: false, attempts: 1,
            correct: 1, bonusSeconds: 0, elapsedMs: 1250, mode: 'scales-super-hard', history: [{wasCorrect: true}] };
        const entry = { name: 'テスト', mode: 'chords-scales-super-hard', appVersion: EAR_APP_VERSION,
            answerSequence: 'o', scoreV2: 10, correct: 1, incorrect: 0, attempts: 1, elapsedMs: 1250 };
        let checks = 0, sent;
        fetchEarRankingEntries = async () => ++checks === 1 ? [] : [entry];
        fetchEarRankingRequest = async (url, options) => { sent = JSON.parse(options.body); return {type:'opaque'}; };
        renderEarRankings = () => {};
        (async () => { await submitEarChallengeScore(); return {sent, submitted: earChallengeState.submitted}; })()`, env);
    assert.equal(result.sent.mode, 'chords-scales-super-hard');
    assert.equal(result.sent.score_v2, 10);
    assert.equal(result.submitted, true);
});

test('starting over with an unsubmitted result asks before discarding it', () => {
    const env = createEnvironment({ window: { confirm: () => false, setTimeout, clearTimeout } });
    const result = runInNewContext(`${script}
        let stopped = false;
        stopEarQuestionAudio = () => { stopped = true; };
        earChallengeState = { active: false, completed: true, submitted: false, attempts: 1,
            mode: 'chords-beginner', history: [{wasCorrect: true}] };
        document.getElementById('ear-mode').value = 'chords-easy';
        startEarChallenge();
        ({ stopped, mode: earChallengeState.mode, completed: earChallengeState.completed })`, env);
    assert.equal(result.stopped, false);
    assert.equal(result.mode, 'chords-beginner');
    assert.equal(result.completed, true);
});

test('a failed or unconfirmed submission is checked before any retry', async () => {
    const env = createEnvironment();
    const result = await runInNewContext(`${script}
        earChallengeState = { active: false, submitted: false, attempts: 1, correct: 0,
            bonusSeconds: 0, history: [{wasCorrect: false}], mode: 'chords-easy', elapsedMs: 1250 };
        let posts = 0, checks = 0;
        const entry = { name: 'テスト', mode: 'chords-easy', appVersion: EAR_APP_VERSION,
            answerSequence: 'x', scoreV2: -2, correct: 0, incorrect: 1, attempts: 1, elapsedMs: 1250 };
        fetchEarRankingEntries = async () => ++checks === 1 ? [] : [entry];
        fetchEarRankingRequest = async () => { posts++; throw new Error('response lost'); };
        loadEarRankings = () => {};
        (async () => {
            await submitEarChallengeScore();
            const warning = document.getElementById('ear-challenge-submit-status').textContent;
            const retryEnabled = !document.getElementById('ear-challenge-submit').disabled;
            await submitEarChallengeScore();
            return { posts, checks, warning, retryEnabled, submitted: earChallengeState.submitted,
                message: document.getElementById('ear-challenge-submit-status').textContent };
        })()`, env);
    assert.equal(result.posts, 1);
    assert.equal(result.checks, 2);
    assert.equal(result.retryEnabled, true);
    assert.match(result.warning, /送信状況を確認できません/);
    assert.equal(result.submitted, true);
    assert.match(result.message, /登録を確認/);
});

test('an opaque response does not claim success without a matching stored entry', async () => {
    const env = createEnvironment();
    const result = await runInNewContext(`${script}
        earChallengeState = { active: false, submitted: false, attempts: 1, correct: 1,
            bonusSeconds: 0, history: [{wasCorrect: true}], mode: 'chords-easy', elapsedMs: 1250 };
        fetchEarRankingEntries = async () => [];
        fetchEarRankingRequest = async () => ({ type: 'opaque' });
        (async () => {
            await submitEarChallengeScore();
            return { submitted: earChallengeState.submitted, disabled: document.getElementById('ear-challenge-submit').disabled,
                message: document.getElementById('ear-challenge-submit-status').textContent };
        })()`, env);
    assert.equal(result.submitted, false);
    assert.equal(result.disabled, false);
    assert.match(result.message, /登録を確認できません/);
});

test('a newly stored matching result is confirmed and cannot be submitted twice', async () => {
    const env = createEnvironment();
    const result = await runInNewContext(`${script}
        earChallengeState = { active: false, submitted: false, attempts: 1, correct: 1,
            bonusSeconds: 0, history: [{wasCorrect: true}], mode: 'chords-easy', elapsedMs: 1250 };
        let posts = 0, checks = 0;
        const entry = { name: 'テスト', mode: 'chords-easy', appVersion: EAR_APP_VERSION,
            answerSequence: 'o', scoreV2: 10, correct: 1, incorrect: 0, attempts: 1, elapsedMs: 1250 };
        fetchEarRankingEntries = async () => ++checks === 1 ? [] : [entry];
        fetchEarRankingRequest = async () => { posts++; return {type: 'opaque'}; };
        renderEarRankings = () => {};
        (async () => {
            await submitEarChallengeScore();
            await submitEarChallengeScore();
            return { posts, submitted: earChallengeState.submitted, disabled: document.getElementById('ear-challenge-submit').disabled,
                message: document.getElementById('ear-challenge-submit-status').textContent };
        })()`, env);
    assert.equal(result.posts, 1);
    assert.equal(result.submitted, true);
    assert.equal(result.disabled, true);
    assert.match(result.message, /登録を確認/);
});
