import { loadStudioSource } from './studio-source.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = await loadStudioSource();
const app = runInNewContext(`${script}\n({ earQuestionSoundKey, isEligibleEarQuestion, chooseEarQuestion, getEarChordPool, isEarChallengeMode })`, { window: {} });

const chord = (mode, notes) => ({ mode, notes });
const key = question => app.earQuestionSoundKey(question);

test('sound identity uses actual pitches, normalizing chords but preserving interval order', () => {
    const cSharpMajor = chord('chords-easy', [61, 65, 68]);
    const dFlatMajor = chord('chords-hard', [68, 61, 65]);
    assert.equal(key(cSharpMajor), key(dFlatMajor));
    assert.equal(app.isEligibleEarQuestion(dFlatMajor, cSharpMajor), false);
    assert.notEqual(key(cSharpMajor), key(chord('chords-easy', [73, 77, 80])));
    assert.notEqual(key(chord('chords-intervals', [60, 68])), key(chord('chords-intervals', [68, 60])));
});

test('only Medium and above forbid consecutive jazz triads', () => {
    const previous = chord('chords-easy', [60, 64, 67]);
    for (const mode of ['chords-medium', 'chords-hard', 'chords-super-hard']) {
        assert.equal(app.isEligibleEarQuestion(chord(mode, [62, 65, 69]), previous), false, mode);
        assert.equal(app.isEligibleEarQuestion(chord(mode, [62, 65, 69, 72]), previous), true, mode);
        assert.equal(app.isEligibleEarQuestion(chord(mode, [62, 65, 69]), chord('absolute-notes-3', [60, 64, 67])), true, mode);
    }
    assert.equal(app.isEligibleEarQuestion(chord('chords-easy', [62, 65, 69]), previous), true);
    assert.equal(app.isEligibleEarQuestion(chord('chords-easy', [67, 60, 64]), previous), false);
});

test('Beginner offers only major and minor triads and allows distinct consecutive triads', () => {
    const pool = app.getEarChordPool('chords-beginner');
    assert.deepEqual(Array.from(pool, chord => chord.name), ['Major triad', 'Minor triad']);
    assert.deepEqual(Array.from(pool, chord => Array.from(chord.intervals)), [[0, 4, 7], [0, 3, 7]]);
    assert.equal(app.isEarChallengeMode('chords-beginner'), true);
    const previous = chord('chords-beginner', [60, 64, 67]);
    assert.equal(app.isEligibleEarQuestion(chord('chords-beginner', [62, 65, 69]), previous), true);
    assert.equal(app.isEligibleEarQuestion(chord('chords-beginner', [67, 64, 60]), previous), false);
});

test('Super Hard presents 9th before 6/9 in both major and minor choices', () => {
    const pool = Array.from(app.getEarChordPool('chords-super-hard'));
    const major = pool.filter(chord => chord.name.startsWith('Major')).map(chord => chord.symbol);
    const minor = pool.filter(chord => chord.name.startsWith('Minor')).map(chord => chord.symbol);
    assert.deepEqual(major.slice(0, 2), ['△7(9)', '△(6,9)']);
    assert.deepEqual(minor.slice(0, 2), ['-7(9)', '-(6,9)']);
});

test('every mode draws eligible questions, including across mode changes', () => {
    const modes = ['chords-beginner', 'chords-easy', 'chords-medium', 'chords-hard', 'chords-super-hard', 'chords-intervals',
        'absolute-notes-3', 'absolute-notes-4', 'absolute-notes-5', 'absolute-notes-6'];
    let previous = null;
    for (const mode of [...modes, ...modes.slice().reverse()]) {
        for (let i = 0; i < 15; i++) {
            const next = app.chooseEarQuestion(mode, previous);
            assert.ok(next, mode);
            if (previous) assert.notEqual(key(next), key(previous), mode);
            if (previous && ['chords-medium', 'chords-hard', 'chords-super-hard'].includes(mode) &&
                previous.mode.startsWith('chords-') && previous.mode !== 'chords-intervals' && previous.notes.length === 3) {
                assert.notEqual(next.notes.length, 3, mode);
            }
            if (mode.startsWith('absolute-notes-')) {
                assert.equal(new Set(next.notes.map(note => note % 12)).size, next.notes.length);
                assert.ok(next.notes.every(note => note >= 48 && note <= 72));
            }
            previous = next;
        }
    }
});

test('Beginner displays two clearly labeled choices while retaining chord names for grading', () => {
    const grid = { classList: { remove() {} }, children: [], appendChild(child) { this.children.push(child); }, innerHTML: '' };
    const panel = { classList: { add() {} } };
    const result = runInNewContext(`${script}
        getEarElement = id => id === 'ear-options-grid' ? grid : panel;
        let answer;
        handleEarChallengeAnswer = (selected, correct) => { answer = [selected, correct]; };
        renderEarOptions(['C', 'C-'], 'C-', null, ['C（メジャー）', 'C-（マイナー）']);
        grid.children[1].onclick();
        ({ labels: grid.children.map(button => button.textContent), answer })`,
    { window: {}, grid, panel, document: { createElement: () => ({}) } });
    assert.deepEqual(Array.from(result.labels), ['C（メジャー）', 'C-（マイナー）']);
    assert.deepEqual(Array.from(result.answer), ['C-', 'C-']);
});

test('course previews show the actual choices without creating a question or enabling answers', () => {
    const result = runInNewContext(`${script}
        const elements = new Map();
        function element(id) {
            if (!elements.has(id)) elements.set(id, {
                value: '', textContent: '', children: [], classList: { add() {}, remove() {} },
                set innerHTML(value) { this.children = []; },
                appendChild(child) { this.children.push(child); }
            });
            return elements.get(id);
        }
        document.getElementById = element;
        document.createElement = tag => ({ tag });
        const results = [];
        for (const mode of ['chords-beginner', 'chords-easy', 'chords-medium', 'chords-hard', 'chords-super-hard', 'chords-intervals']) {
            currentTabId = 'eartrain'; element('ear-mode').value = mode;
            renderEarOptionPreview();
            const preview = element('ear-options-grid').children.filter(child => child.tag === 'button');
            const labels = preview.map(button => button.textContent);
            const disabled = preview.every(button => button.disabled && !button.onclick);
            const faded = preview.every(button => button.className.split(' ').includes('opacity-50'));
            if (mode === 'chords-intervals') renderEarOptions(EAR_INTERVALS.map(interval => interval.name), 'test');
            else renderEarChordOptions(mode, 'C', 'test');
            const live = element('ear-options-grid').children.filter(child => child.tag === 'button');
            results.push({ mode, labels, live: live.map(button => button.textContent), disabled, faded,
                liveEnabled: live.every(button => !button.disabled && typeof button.onclick === 'function') });
        }
        for (const mode of ['scales-beginner', 'scales-easy', 'scales-medium', 'scales-hard', 'scales-super-hard']) {
            currentTabId = 'eartrain2'; element('ear-free-mode').value = mode;
            renderEarOptionPreview();
            const preview = element('free-ear-scale-options').children;
            const labels = preview.map(button => button.textContent);
            const disabled = preview.every(button => button.disabled && !button.onclick);
            const faded = preview.every(button => button.className.split(' ').includes('opacity-50'));
            earState.currentQuestion = { rootName: 'C' };
            renderScaleEarOptions(mode);
            const live = element('free-ear-scale-options').children;
            results.push({ mode, labels, live: live.map(button => button.textContent), disabled, faded,
                liveEnabled: live.every(button => !button.disabled && typeof button.onclick === 'function') });
            earState.currentQuestion = null;
        }
        ({ results, question: earState.currentQuestion, previous: previousEarQuestion })`,
    { window: {}, document: {} });
    for (const item of result.results) {
        assert.ok(item.labels.length >= 2, item.mode);
        assert.deepEqual(Array.from(item.labels), Array.from(item.live), item.mode);
        assert.equal(item.disabled, true, item.mode);
        assert.equal(item.faded, true, item.mode);
        assert.equal(item.liveEnabled, true, item.mode);
        if (item.mode.startsWith('chords-') && item.mode !== 'chords-intervals') {
            assert.ok(Array.from(item.labels).every(label => label.startsWith('C')), item.mode);
        }
        if (item.mode.startsWith('scales-')) assert.ok(Array.from(item.labels).every(label => label.startsWith('C ')), item.mode);
    }
    assert.deepEqual(Array.from(result.results.find(item => item.mode === 'scales-beginner').labels), ['C Major Scale', 'C Natural Minor Scale']);
    assert.equal(result.question, null);
    assert.equal(result.previous, null);
});

test('an exhausted pool returns no question without relaxing the triad rule', () => {
    const result = runInNewContext(`${script}\ngetEarChordPool = () => [{ intervals: [0, 4, 7] }];
        chooseEarQuestion('chords-medium', { mode: 'chords-easy', notes: [60, 64, 67] })`, { window: {} });
    assert.equal(result, null);
});

test('starting again after a course reset retains the previous exercise', async () => {
    const element = { classList: { add() {}, remove() {} }, textContent: '', className: '' };
    const result = await runInNewContext(`${script}
        stopEarQuestionAudio = () => {};
        getEarElement = () => element;
        setEarChallengeFeedbackLayout = () => {};
        renderAbsoluteNoteGame = () => {};
        updateEarScoreUI = () => {};
        updateEarReplayAvailability = () => {};
        updateEarAnswerAvailability = () => {};
        playEarQuestion = () => Promise.resolve(true);
        (async () => {
            await setupNewEarQuestion('absolute-notes-3');
            const first = earState.currentQuestion;
            resetFreeEarCourse();
            await setupNewEarQuestion('absolute-notes-3');
            return [earQuestionSoundKey(first), earQuestionSoundKey(earState.currentQuestion)];
        })()`, { window: {}, element, document: { getElementById: () => element } });
    assert.notEqual(result[0], result[1]);
});

test('when no candidate exists the challenge stops and reports the reason', async () => {
    const element = { classList: { add() {}, remove() {} }, textContent: '', className: '' };
    const result = await runInNewContext(`${script}
        stopEarQuestionAudio = () => {};
        getEarElement = () => element;
        setEarChallengeFeedbackLayout = () => {};
        chooseEarQuestion = () => null;
        updateEarReplayAvailability = () => {};
        updateEarAnswerAvailability = () => {};
        let errorMessage = '';
        setEarAudioStatus = message => { errorMessage = message; };
        finishEarChallenge = () => { earChallengeState.active = false; };
        earChallengeState.active = true;
        earChallengeState.starting = false;
        (async () => {
            const ready = await setupNewEarQuestion('chords-medium');
            return { ready, active: earChallengeState.active, message: errorMessage, question: earState.currentQuestion };
        })()`, { window: {}, element, document: { getElementById: () => element } });
    assert.equal(result.ready, false);
    assert.equal(result.active, false);
    assert.equal(result.question, null);
    assert.match(result.message, /条件を満たす次の問題がありません/);
});
