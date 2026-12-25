import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { getPianoSampleNames } from '../assets/ear-samples.mjs';
import { loadStudioSource } from './studio-source.mjs';

const script = await loadStudioSource();
const app = runInNewContext(`${script}\n({ getScaleEarPool, chooseEarQuestion, earQuestionSoundKey,
    buildRhythmGameTargets, classifyRhythmGameTap, scoreRhythmGame, getEarSampleVelocity })`, { window: {} });

test('scale courses contain the requested cumulative candidates and ascending pitches', () => {
    const beginner = Array.from(app.getScaleEarPool('scales-beginner'));
    const easy = Array.from(app.getScaleEarPool('scales-easy'));
    const medium = Array.from(app.getScaleEarPool('scales-medium'));
    const hard = Array.from(app.getScaleEarPool('scales-hard'));
    const superHard = Array.from(app.getScaleEarPool('scales-super-hard'));
    assert.deepEqual(beginner.map(scale => scale.name), ['Major Scale', 'Natural Minor']);
    assert.deepEqual(easy.map(scale => scale.name), ['Major Scale', 'Natural Minor', 'Harmonic Minor', 'Melodic Minor', 'Whole Tone']);
    assert.deepEqual(medium.map(scale => scale.name), [
        'Major Scale', 'Major Pentatonic', 'Lydian', 'Mixolydian', 'Natural Minor', 'Harmonic Minor',
        'Melodic Minor', 'Dorian', 'Altered', 'Whole Tone'
    ]);
    assert.deepEqual(hard.map(scale => scale.name), [
        'Major Scale', 'Major Pentatonic', 'Lydian', 'Lydian Dominant', 'Mixolydian',
        'Natural Minor', 'Harmonic Minor', 'Melodic Minor', 'Dorian', 'Locrian ♮2',
        'Altered', 'Whole Tone', 'H–W Symmetric Diminished'
    ]);
    assert.deepEqual(superHard.map(scale => scale.name), [
        'Major Scale', 'Major Pentatonic', 'Lydian', 'Lydian Dominant', 'Lydian Augmented', 'Mixolydian',
        'Natural Minor', 'Harmonic Minor', 'Melodic Minor', 'Dorian', 'Phrygian', 'Phrygian Dominant',
        'Locrian', 'Locrian ♮2', 'Altered', 'Whole Tone', 'H–W Symmetric Diminished',
        'W–H Symmetric Diminished', 'Messiaen Mode 3', 'Messiaen Mode 4'
    ]);
    assert.deepEqual(Array.from(medium.find(scale => scale.name === 'Major Pentatonic').intervals), [0, 2, 4, 7, 9, 12]);
    assert.ok(hard.some(scale => scale.name === 'Major Pentatonic'));
    assert.ok(superHard.some(scale => scale.name === 'Major Pentatonic'));
    assert.deepEqual(Array.from(superHard.find(scale => scale.name === 'W–H Symmetric Diminished').intervals), [0, 2, 3, 5, 6, 8, 9, 11, 12]);
    assert.deepEqual(Array.from(superHard.find(scale => scale.name === 'Phrygian').intervals), [0, 1, 3, 5, 7, 8, 10, 12]);
    assert.deepEqual(Array.from(superHard.find(scale => scale.name === 'Locrian').intervals), [0, 1, 3, 5, 6, 8, 10, 12]);
    assert.deepEqual(Array.from(superHard.find(scale => scale.name === 'Phrygian Dominant').intervals), [0, 1, 4, 5, 7, 8, 10, 12]);
    assert.deepEqual(Array.from(superHard.find(scale => scale.name === 'Lydian Augmented').intervals), [0, 2, 4, 6, 8, 9, 11, 12]);
    assert.deepEqual(Array.from(superHard.find(scale => scale.name === 'Messiaen Mode 3').intervals), [0, 2, 3, 4, 6, 7, 8, 10, 11, 12]);
    assert.deepEqual(Array.from(superHard.find(scale => scale.name === 'Messiaen Mode 4').intervals), [0, 1, 2, 5, 6, 7, 8, 11, 12]);
    assert.deepEqual(Array.from(hard.find(scale => scale.name === 'Melodic Minor').intervals), [0, 2, 3, 5, 7, 9, 11, 12]);
    assert.deepEqual(Array.from(hard.find(scale => scale.name === 'H–W Symmetric Diminished').intervals), [0, 1, 3, 4, 6, 7, 9, 10, 12]);
    for (const scale of superHard) {
        assert.equal(scale.intervals[0], 0);
        assert.equal(scale.intervals.at(-1), 12);
        assert.ok(scale.intervals.every((value, index) => index === 0 || value > scale.intervals[index - 1]));
    }
    assert.notEqual(app.earQuestionSoundKey({ mode: 'scales-medium', notes: [60, 62] }),
        app.earQuestionSoundKey({ mode: 'scales-medium', notes: [62, 60] }));
    let previous = null;
    for (let index = 0; index < 50; index++) {
        const modes = ['scales-beginner', 'scales-easy', 'scales-medium', 'scales-hard', 'scales-super-hard'];
        const question = app.chooseEarQuestion(modes[index % modes.length], previous);
        assert.ok(question);
        if (previous) assert.notEqual(app.earQuestionSoundKey(question), app.earQuestionSoundKey(previous));
        assert.deepEqual(Array.from(question.notes), Array.from(question.target.intervals, interval => question.rootMidi + interval));
        previous = question;
    }
});

test('the existing local piano samples cover all scale exercise pitches', async () => {
    const directory = new URL('../assets/piano-mp42/', import.meta.url);
    const files = new Set(await readdir(directory));
    const notes = [];
    for (let root = 53; root < 65; root++) {
        for (const scale of app.getScaleEarPool('scales-super-hard')) notes.push(...scale.intervals.map(interval => root + interval));
    }
    for (const sample of getPianoSampleNames(notes, app.getEarSampleVelocity(0.22))) {
        assert.ok(files.has(`${sample}.m4a`), `missing ${sample}`);
    }
});

test('Major Pentatonic is drawn with the correct notes in Medium and above', () => {
    const questions = runInNewContext(`${script}
        ['scales-medium', 'scales-hard', 'scales-super-hard'].map(mode => {
            const pool = getScaleEarPool(mode);
            const index = pool.findIndex(scale => scale.name === 'Major Pentatonic');
            Math.random = () => (index + 0.5) / (12 * pool.length);
            return chooseEarQuestion(mode, null);
        })`, { window: {} });
    for (const question of questions) {
        assert.equal(question.target.name, 'Major Pentatonic');
        assert.deepEqual(Array.from(question.notes), [53, 55, 57, 60, 62, 65]);
    }
});

test('new Super Hard scales can be drawn, answered and reviewed', async () => {
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) elements.set(id, {
            id, value: id === 'ear-free-mode' ? 'scales-super-hard' : '', textContent: '', children: [],
            classList: { add() {}, remove() {}, toggle() {} },
            set innerHTML(value) { this.children = []; }, appendChild(child) { this.children.push(child); },
            querySelectorAll() { return this.children; }
        });
        return elements.get(id);
    };
    const document = { getElementById: element, createElement: () => element(Symbol()) };
    const results = await runInNewContext(`${script}
        currentTabId = 'eartrain2';
        stopEarQuestionAudio = () => {};
        setEarChallengeFeedbackLayout = () => {};
        let played = [];
        playEarQuestion = (override = null) => {
            played.push((override || earState.currentQuestion).notes.slice());
            earState.audioReady = true;
            return Promise.resolve(true);
        };
        (async () => {
            const results = [];
            const mode = 'scales-super-hard';
            for (const name of ['Locrian', 'Messiaen Mode 4']) {
                for (const chooseCorrect of [true, false]) {
                    const pool = getScaleEarPool(mode);
                    const index = pool.findIndex(scale => scale.name === name);
                    Math.random = () => (index + 0.5) / (12 * pool.length);
                    previousEarQuestion = null;
                    earChallengeState = { active: true, starting: false, mode, deadline: 60000,
                        attempts: 0, correct: 0, combo: 0, bonusSeconds: 0, history: [], instrumentId: 'piano' };
                    played = [];
                    await setupNewEarQuestion(mode);
                    const question = earState.currentQuestion;
                    const answer = chooseCorrect ? question.target : pool.find(scale => scale.name !== name);
                    const button = document.getElementById('free-ear-scale-options').children.find(
                        choice => choice.textContent === formatScaleEarName(question.rootName, answer.name));
                    button.onclick();
                    const entry = earChallengeState.history[0];
                    playEarChallengeReview(0);
                    if (!chooseCorrect) playEarChallengeReview(0, true);
                    results.push({ name, actual: question.target.name, chooseCorrect, entry,
                        correct: earChallengeState.correct, score: getEarChallengeScore(),
                        expected: question.notes, selected: answer.intervals.map(interval => question.rootMidi + interval), played });
                }
            }
            return results;
        })()`, { window: {}, document, performance: { now: () => 1000 }, setTimeout: () => 0 });
    for (const result of results) {
        assert.equal(result.actual, result.name);
        assert.equal(result.entry.wasCorrect, result.chooseCorrect);
        assert.equal(result.correct, result.chooseCorrect ? 1 : 0);
        assert.equal(result.score, result.chooseCorrect ? 10 : -2);
        assert.deepEqual(Array.from(result.played[1]), Array.from(result.expected));
        if (!result.chooseCorrect) assert.deepEqual(Array.from(result.played[2]), Array.from(result.selected));
    }
});

test('rhythm targets divide each four-beat bar equally, without an extra final beat', () => {
    for (const divisions of [2, 3, 5]) {
        const targets = Array.from(app.buildRhythmGameTargets(10, 0.5, divisions, 4));
        assert.equal(targets.length, divisions * 4);
        for (let bar = 0; bar < 4; bar++) {
            for (let index = 0; index < divisions; index++) {
                assert.ok(Math.abs(targets[bar * divisions + index] - (10 + bar * 2 + index * 2 / divisions)) < 1e-9);
            }
        }
        assert.ok(targets.at(-1) < 18);
    }
});

test('rhythm scoring accounts for timing, missed notes and extra taps', () => {
    assert.equal(app.classifyRhythmGameTap(-0.05), 'Great');
    assert.equal(app.classifyRhythmGameTap(0.10), 'Good');
    assert.equal(app.classifyRhythmGameTap(-0.20), 'Bad');
    assert.equal(app.classifyRhythmGameTap(0.23), null);
    const result = app.scoreRhythmGame([{ grade: 'Great' }, { grade: 'Good' }, { grade: 'Bad' }, null], 2);
    assert.deepEqual({ ...result }, { Great: 1, Good: 1, Bad: 2, missed: 1, extras: 2, score: 35 });
});

test('a duplicate tap is an extra and cannot score a target twice', () => {
    const feedback = { textContent: '' };
    const result = runInNewContext(`${script}
        const context = { currentTime: 10, getOutputTimestamp: () => ({ contextTime: 10, performanceTime: 1000 }) };
        rhythmGame = { active: true, starting: false, ctx: context, start: 10, end: 12,
            targets: [10, 11], judgements: [null, null], extras: 0 };
        const event = { type: 'keydown', timeStamp: 1000, preventDefault() {} };
        tapRhythmGame(event); tapRhythmGame(event);
        ({ first: rhythmGame.judgements[0].grade, second: rhythmGame.judgements[1], extras: rhythmGame.extras })`,
    { window: {}, document: { getElementById: () => feedback }, performance: { now: () => 1000 } });
    assert.equal(result.first, 'Great');
    assert.equal(result.second, null);
    assert.equal(result.extras, 1);
});

test('the last target can be judged slightly after the bar ends', () => {
    const feedback = { textContent: '' };
    const grade = runInNewContext(`${script}
        const context = { currentTime: 2.01, getOutputTimestamp: () => ({ contextTime: 2.01, performanceTime: 1000 }) };
        rhythmGame = { active: true, starting: false, ctx: context, start: 0, end: 2,
            targets: [1.8], judgements: [null], extras: 0 };
        tapRhythmGame({ type: 'keydown', timeStamp: 1000, preventDefault() {} });
        rhythmGame.judgements[0]?.grade`,
    { window: {}, document: { getElementById: () => feedback }, performance: { now: () => 1000 } });
    assert.equal(grade, 'Bad');
});

test('space input is accepted without hijacking form controls or repeat keys', () => {
    const listeners = {};
    let taps = 0;
    const document = { addEventListener: (name, fn) => { listeners[name] = fn; } };
    runInNewContext(`${script}
        rhythmGame = { active: true };
        tapRhythmGame = () => { registerTap(); };
        initRhythmGame();`, { window: {}, document, registerTap: () => { taps++; } });
    const event = { code: 'Space', target: { tagName: 'BUTTON', id: 'rhythm-game-tap' }, preventDefault() {} };
    listeners.keydown(event);
    listeners.keydown({ ...event, repeat: true });
    listeners.keydown({ ...event, target: { tagName: 'SELECT' } });
    listeners.keydown({ ...event, target: { tagName: 'BUTTON', id: 'rhythm-game-start' } });
    assert.equal(taps, 1);
});

test('a scale challenge scores answers and replays the correct and selected scale', async () => {
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) elements.set(id, {
            id, value: id === 'ear-free-mode' ? 'scales-medium' : '', textContent: '', children: [],
            classList: { add() {}, remove() {}, toggle() {} },
            set innerHTML(value) { this.children = []; }, appendChild(child) { this.children.push(child); },
            querySelectorAll() { return this.children; }
        });
        return elements.get(id);
    };
    const document = { getElementById: element, createElement: () => element(Symbol()) };
    const result = await runInNewContext(`${script}
        currentTabId = 'eartrain2';
        stopEarQuestionAudio = () => {};
        setEarChallengeFeedbackLayout = () => {};
        earChallengeState.active = true;
        earChallengeState.starting = false;
        earChallengeState.mode = 'scales-medium';
        earChallengeState.deadline = 60000;
        let played = [];
        playEarQuestion = (override = null) => {
            played.push((override || earState.currentQuestion).notes.slice());
            earState.audioReady = true;
            return Promise.resolve(true);
        };
        (async () => {
            await setupNewEarQuestion('scales-medium');
            const question = earState.currentQuestion;
            const other = getScaleEarPool('scales-medium').find(scale => scale.name !== question.target.name);
            const labels = document.getElementById('free-ear-scale-options').children.map(button => button.textContent);
            handleEarChallengeAnswer(other.name, question.targetName, { className: '' });
            const entry = earChallengeState.history[0];
            playEarChallengeReview(0);
            playEarChallengeReview(0, true);
            return { total: earState.total, correct: earState.correct, score: getEarChallengeScore(), feedback: getEarElement('ear-feedback').textContent,
                root: question.rootMidi, rootName: question.rootName, labels, entry, expectedCorrect: question.notes, expectedAnswer: other.intervals.map(i => i + question.rootMidi), played };
        })()`, { window: {}, document, performance: { now: () => 1000 }, setTimeout: () => 0 });
    assert.equal(result.total, 1);
    assert.equal(result.correct, 0);
    assert.equal(result.score, -2);
    assert.match(result.feedback, /不正解/);
    assert.ok(Array.from(result.labels).every(label => label.startsWith(result.rootName + ' ')));
    assert.ok(result.entry.selectedName.startsWith(result.rootName + ' '));
    assert.ok(result.entry.targetName.startsWith(result.rootName + ' '));
    assert.ok(result.feedback.includes(result.entry.targetName));
    assert.deepEqual(Array.from(result.played[1]), Array.from(result.expectedCorrect));
    assert.deepEqual(Array.from(result.played[2]), Array.from(result.expectedAnswer));
});

test('five correct scale answers add three seconds and four bonus points', () => {
    const element = { textContent: '', classList: { add() {}, remove() {}, toggle() {} }, querySelectorAll: () => [] };
    const result = runInNewContext(`${script}
        currentTabId = 'eartrain2';
        stopEarQuestionAudio = () => {};
        showEarComboBonus = () => {};
        earChallengeState = { active: true, starting: false, mode: 'scales-beginner', deadline: 60000,
            attempts: 0, correct: 0, combo: 0, bonusSeconds: 0, history: [], instrumentId: 'piano' };
        for (let i = 0; i < 5; i++) {
            earState.currentQuestion = { mode: 'scales-beginner', rootMidi: 60, targetName: 'Major Scale', notes: [60, 62, 64, 65, 67, 69, 71, 72] };
            earState.answered = false; earState.audioReady = true;
            handleEarChallengeAnswer('Major Scale', 'Major Scale', { className: '' });
        }
        ({ score: getEarChallengeScore(), deadline: earChallengeState.deadline, bonus: earChallengeState.bonusSeconds,
            combo: earChallengeState.combo, rankingMode: getEarRankingModeId(earChallengeState.mode) })`,
    { window: {}, document: { getElementById: () => element }, performance: { now: () => 1000 }, setTimeout: () => 0 });
    assert.deepEqual({ ...result }, { score: 54, deadline: 63000, bonus: 3, combo: 0, rankingMode: 'chords-scales-beginner' });
});

test('scale playback schedules notes in ascending order through the octave', async () => {
    const result = await runInNewContext(`${script}
        currentTabId = 'eartrain2';
        const ctx = { state: 'running', currentTime: 10 };
        const scheduled = [];
        earState.currentQuestion = { mode: 'scales-medium', notes: [60, 62, 64, 65, 67, 69, 71, 72] };
        getAudioContext = () => ctx;
        ensureAudioContextRunning = async () => true;
        loadSampledInstrumentWithTimeout = async () => ({ instrument: {} });
        stopEarQuestionAudio = () => {};
        restoreEarAudio = () => {};
        setEarAudioStatus = () => {};
        updateEarAnswerAvailability = () => {};
        playEarNote = (note, time, duration, volume, instrument, legato) => scheduled.push({ note, time, duration, legato });
        (async () => { await playEarQuestion(); return scheduled; })()`, {
        window: {}, document: { getElementById: () => ({ value: 'piano' }) }
    });
    assert.deepEqual(Array.from(result, item => item.note), [60, 62, 64, 65, 67, 69, 71, 72]);
    result.forEach((item, index) => assert.ok(Math.abs(item.time - (10.04 + index * 0.25)) < 1e-9));
    result.slice(0, -1).forEach((item, index) => {
        assert.equal(item.legato, true);
        assert.ok(item.time + item.duration > result[index + 1].time);
    });
    assert.equal(result.at(-1).duration, 0.8);
});

test('all scale courses use their requested legato speed during questions and review', async () => {
    const result = await runInNewContext(`${script}
        currentTabId = 'eartrain2';
        const ctx = { state: 'running', currentTime: 10 };
        const scheduled = [];
        getAudioContext = () => ctx;
        ensureAudioContextRunning = async () => true;
        loadSampledInstrumentWithTimeout = async () => ({ instrument: {} });
        stopEarQuestionAudio = () => {};
        restoreEarAudio = () => {};
        setEarAudioStatus = () => {};
        updateEarAnswerAvailability = () => {};
        playEarNote = (note, time, duration, volume, instrument, legato) => scheduled.push({ note, time, duration, legato });
        (async () => {
            const output = {};
            for (const mode of ['scales-beginner', 'scales-easy', 'scales-medium', 'scales-hard', 'scales-super-hard']) {
                earState.currentQuestion = { mode, notes: [60, 62, 64, 72] };
                scheduled.length = 0;
                await playEarQuestion();
                output[mode] = scheduled.slice();
            }
            scheduled.length = 0;
            await playEarQuestion({ mode: 'scales-hard', notes: [60, 62, 64, 72] }, 'piano');
            output.hardReview = scheduled.slice();
            scheduled.length = 0;
            await playEarQuestion({ mode: 'scales-super-hard', notes: [60, 62, 64, 72] }, 'piano');
            output.superHardReview = scheduled.slice();
            return output;
        })()`, { window: {}, document: { getElementById: () => ({ value: 'piano' }) } });
    for (const mode of ['scales-beginner', 'scales-easy', 'scales-medium', 'scales-hard', 'scales-super-hard', 'hardReview', 'superHardReview']) {
        const notes = result[mode];
        const spacing = mode === 'scales-super-hard' || mode === 'superHardReview' ? 0.15
            : mode === 'scales-hard' || mode === 'hardReview' ? 0.2
            : mode === 'scales-medium' ? 0.25 : 0.3;
        for (let index = 0; index < notes.length - 1; index++) {
            assert.ok(Math.abs(notes[index + 1].time - notes[index].time - spacing) < 1e-9);
            assert.ok(notes[index].time + notes[index].duration > notes[index + 1].time);
            assert.equal(notes[index].legato, true);
        }
        assert.equal(notes.at(-1).duration, 0.8);
    }
});

test('every scale instrument falls back to synthesized notes when samples fail', async () => {
    const results = await runInNewContext(`${script}
        currentTabId = 'eartrain2';
        const ctx = { state: 'running', currentTime: 10 };
        const notes = [60, 62, 64, 65, 67, 69, 71, 72];
        const synthCalls = [], statuses = [];
        audioCtx = ctx;
        getAudioContext = () => ctx;
        ensureAudioContextRunning = async () => true;
        loadSampledInstrumentWithTimeout = async () => ({ instrument: null, reason: 'failed' });
        stopEarQuestionAudio = () => { earPlaybackToken++; activeSampledInstrument = null; activeSampledInstrumentName = null; };
        restoreEarAudio = () => {};
        setEarAudioStatus = message => statuses.push(message);
        updateEarAnswerAvailability = () => {};
        playRealisticPianoNote = () => { synthCalls.push('piano'); return () => {}; };
        playRealisticStringsNote = () => { synthCalls.push('strings'); return () => {}; };
        (async () => {
            const results = [];
            for (const instrument of ['piano', 'strings', 'electric-piano', 'flute']) {
                synthCalls.length = 0; statuses.length = 0;
                earState.currentQuestion = { mode: 'scales-easy', notes };
                const ready = await playEarQuestion(null, instrument);
                results.push({ instrument, ready, notes: synthCalls.slice(), fallback: earState.currentPlaybackSynth,
                    message: statuses.at(-1) });
            }
            return results;
        })()`, { window: {}, document: { getElementById: () => ({ value: 'piano', textContent: '' }) } });
    for (const result of results) {
        assert.equal(result.ready, true);
        assert.equal(result.fallback, true);
        assert.equal(result.notes.length, 8);
        assert.ok(result.notes.every(sound => sound === (result.instrument === 'strings' ? 'strings' : 'piano')));
        assert.match(result.message, /合成音に切り替え/);
    }
});

test('a challenge keeps using synth after a sample failure and retries on a new challenge', async () => {
    const results = await runInNewContext(`${script}
        const ctx = { state: 'running', currentTime: 10 };
        let loads = 0, shouldFail = true, notesPlayed = 0;
        getAudioContext = () => ctx;
        ensureAudioContextRunning = async () => true;
        loadSampledInstrumentWithTimeout = async () => {
            loads++;
            return shouldFail ? { instrument: null, reason: 'timeout' } : { instrument: {} };
        };
        stopEarQuestionAudio = () => {};
        restoreEarAudio = () => {};
        setEarAudioStatus = () => {};
        updateEarAnswerAvailability = () => {};
        playEarNote = () => { notesPlayed++; };
        (async () => {
            const results = [];
            for (const mode of ['chords-beginner', 'scales-easy']) {
                currentTabId = mode.startsWith('scales-') ? 'eartrain2' : 'eartrain';
                for (const instrument of ['piano', 'strings', 'electric-piano', 'flute']) {
                    loads = 0; notesPlayed = 0; shouldFail = true;
                    earChallengeState = { active: true, starting: true, mode, instrumentId: instrument, synthFallback: false };
                    earState.currentQuestion = { mode, notes: [60, 64, 67] };
                    const first = await playEarQuestion();
                    earChallengeState.starting = false;
                    earState.currentQuestion = { mode, notes: [62, 65, 69] };
                    const second = await playEarQuestion();
                    const afterFailure = { first, second, loads, notesPlayed, fallback: earChallengeState.synthFallback };
                    shouldFail = false;
                    earChallengeState = { active: true, starting: true, mode, instrumentId: instrument, synthFallback: false };
                    earState.currentQuestion = { mode, notes: [64, 67, 71] };
                    const newReady = await playEarQuestion();
                    results.push({ mode, instrument, ...afterFailure, newReady, newLoads: loads, newFallback: earChallengeState.synthFallback });
                }
            }
            return results;
        })()`, { window: {}, document: { getElementById: () => ({ value: 'piano' }) } });
    for (const result of results) {
        assert.equal(result.first, true, result.instrument);
        assert.equal(result.second, true, result.instrument);
        assert.equal(result.loads, 1, result.instrument);
        assert.equal(result.notesPlayed, 6, result.instrument);
        assert.equal(result.fallback, true, result.instrument);
        assert.equal(result.newReady, true, result.instrument);
        assert.equal(result.newLoads, 2, result.instrument);
        assert.equal(result.newFallback, false, result.instrument);
    }
});

test('short legato piano fallback keeps its envelope events in time order', () => {
    const result = runInNewContext(`${script}
        const gainEvents = [];
        const parameter = events => ({
            setValueAtTime(value, time) { events?.push({ value, time }); },
            linearRampToValueAtTime(value, time) { events?.push({ value, time }); },
            exponentialRampToValueAtTime(value, time) { events?.push({ value, time }); }
        });
        const node = () => ({ connect() {}, start() {}, stop() {}, frequency: parameter(), detune: parameter(), Q: {} });
        const ctx = { sampleRate: 48000, currentTime: 0,
            createGain() { const events = []; gainEvents.push(events); return { gain: parameter(events), connect() {} }; },
            createBiquadFilter: node, createOscillator: node, createBufferSource: node,
            createBuffer() { return { getChannelData() { return new Float32Array(576); } }; }
        };
        getAudioContext = () => ctx;
        getEarReverbInput = () => ({});
        getEarAudioBus = () => ({});
        const stop = playRealisticPianoNote(440, 10, 0.19, 0.22, null, true);
        ({ playable: typeof stop === 'function', envelope: gainEvents[0] });`, { window: {}, console });
    assert.equal(result.playable, true);
    const times = Array.from(result.envelope, event => event.time);
    assert.ok(times.every((time, index) => index === 0 || time >= times[index - 1]));
    assert.ok(Math.abs(times.at(-1) - 10.19) < 1e-9);
});

test('rhythm practice schedules a count-in and four bars, then stops the audio', async () => {
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) elements.set(id, {
            id, value: id === 'rhythm-game-division' ? '5' : '', textContent: '', disabled: false,
            classList: { add() {}, remove() {}, toggle() {} }, focus() {}
        });
        return elements.get(id);
    };
    const document = { getElementById: element };
    const result = await runInNewContext(`${script}
        const events = [], output = { connect() {}, disconnect() { this.disconnected = true; } };
        const ctx = { state: 'running', currentTime: 0, createGain: () => output };
        getAudioContext = () => ctx;
        ensureAudioContextRunning = async () => true;
        getMasterNode = () => ({});
        playPercussion = (...args) => events.push(args);
        (async () => {
            await toggleRhythmGame();
            const game = rhythmGame;
            const scheduled = events.map(event => event[1]);
            game.judgements[0] = { grade: 'Great', error: 0 };
            finishRhythmGame(game);
            return { count: scheduled.length, first: scheduled[0], last: scheduled.at(-1), targets: game.targets.length,
                firstTarget: game.targets[0], disconnected: output.disconnected, active: game.active,
                result: document.getElementById('rhythm-game-result').textContent };
        })()`, { window: {}, document, requestAnimationFrame() {}, console });
    assert.equal(result.count, 20);
    assert.equal(result.targets, 20);
    assert.equal(result.first, 0.15);
    assert.ok(Math.abs(result.firstTarget - 2.55) < 1e-9);
    assert.ok(result.last > result.firstTarget);
    assert.equal(result.disconnected, true);
    assert.equal(result.active, false);
    assert.match(result.result, /Great 1/);
});
