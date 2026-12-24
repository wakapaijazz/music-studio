// A four-beat reference bar, one count-in bar, then four scored bars.
const RHYTHM_GAME_BARS = 4;
const RHYTHM_GAME_WINDOW = 0.22;
let rhythmGame = null;

function buildRhythmGameTargets(startTime, beatDuration, divisions, bars = RHYTHM_GAME_BARS) {
    return Array.from({ length: bars * divisions }, (_, index) =>
        startTime + Math.floor(index / divisions) * 4 * beatDuration +
        (index % divisions) * 4 * beatDuration / divisions);
}

function classifyRhythmGameTap(errorSeconds) {
    const error = Math.abs(errorSeconds);
    if (error <= 0.06) return 'Great';
    if (error <= 0.12) return 'Good';
    if (error <= RHYTHM_GAME_WINDOW) return 'Bad';
    return null;
}

function scoreRhythmGame(judgements, extras) {
    const counts = { Great: 0, Good: 0, Bad: 0, missed: 0 };
    let points = 0;
    for (const judgement of judgements) {
        if (!judgement) { counts.Bad++; counts.missed++; continue; }
        counts[judgement.grade]++;
        points += { Great: 100, Good: 60, Bad: 20 }[judgement.grade];
    }
    return { ...counts, extras, score: Math.max(0, Math.round(points / judgements.length) - extras * 5) };
}

function initRhythmGame() {
    document.addEventListener('keydown', event => {
        if (!rhythmGame?.active || event.code !== 'Space' || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
        const target = event.target;
        if (target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName || '') ||
            (target?.tagName === 'BUTTON' && target.id !== 'rhythm-game-tap')) return;
        event.preventDefault();
        tapRhythmGame(event);
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && rhythmGame?.active) stopRhythmGame('画面が非表示になったため、練習を中止しました。');
    });
}

function setRhythmGameControls(active) {
    const start = document.getElementById('rhythm-game-start');
    const tap = document.getElementById('rhythm-game-tap');
    const division = document.getElementById('rhythm-game-division');
    start.textContent = active ? '練習を中止' : '練習を開始';
    start.classList.toggle('bg-emerald-600', !active);
    start.classList.toggle('hover:bg-emerald-500', !active);
    start.classList.toggle('bg-rose-600', active);
    start.classList.toggle('hover:bg-rose-500', active);
    tap.disabled = !active;
    division.disabled = active;
}

async function toggleRhythmGame() {
    if (rhythmGame?.active) { stopRhythmGame(); return; }
    if (isMetroRunning) stopMetronome();
    const status = document.getElementById('rhythm-game-status');
    const result = document.getElementById('rhythm-game-result');
    const feedback = document.getElementById('rhythm-game-feedback');
    const divisions = Number(document.getElementById('rhythm-game-division').value);
    if (![2, 3, 5].includes(divisions)) return;
    const game = { active: true, starting: true, divisions, bpm, output: null };
    rhythmGame = game;
    setRhythmGameControls(true);
    result.classList.add('hidden');
    feedback.textContent = '';
    status.textContent = '音声を準備しています...';
    try {
        const ctx = getAudioContext();
        if (!await ensureAudioContextRunning(ctx)) throw new Error('AudioContext could not resume');
        if (rhythmGame !== game || !game.active) return;
        game.ctx = ctx;
        game.output = ctx.createGain();
        game.output.connect(getMasterNode(ctx));
        game.beatDuration = 60 / game.bpm;
        game.countStart = ctx.currentTime + 0.15;
        game.start = game.countStart + 4 * game.beatDuration;
        game.end = game.start + RHYTHM_GAME_BARS * 4 * game.beatDuration;
        game.targets = buildRhythmGameTargets(game.start, game.beatDuration, divisions);
        game.judgements = Array(game.targets.length).fill(null);
        game.extras = 0;
        // Reuse the existing metronome click, with the first beat accented.
        for (let beat = 0; beat < (RHYTHM_GAME_BARS + 1) * 4; beat++) {
            playPercussion('click', game.countStart + beat * game.beatDuration, beat % 4 === 0, game.output);
        }
        game.starting = false;
        document.getElementById('rhythm-game-tap').focus({ preventScroll: true });
        updateRhythmGameFrame(game);
    } catch (error) {
        if (rhythmGame !== game || !game.active) return;
        console.warn('Rhythm practice could not start.', error);
        stopRhythmGame('音声を開始できません。音量や出力先を確認してください。');
    }
}

function stopRhythmGame(message = '練習を中止しました。') {
    const game = rhythmGame;
    if (!game?.active) return;
    game.active = false;
    if (game.output) { game.output.disconnect(); game.output = null; }
    setRhythmGameControls(false);
    document.getElementById('rhythm-game-status').textContent = message;
}

function updateRhythmGameFrame(game) {
    if (rhythmGame !== game || !game.active) return;
    if (game.ctx.state !== 'running') { stopRhythmGame('音声が中断されたため、練習を中止しました。'); return; }
    const now = game.ctx.currentTime;
    const status = document.getElementById('rhythm-game-status');
    if (now >= game.end + RHYTHM_GAME_WINDOW) { finishRhythmGame(game); return; }
    const message = now >= game.end ? '採点中...' : now < game.start
        ? `カウントイン：4拍後に開始（BPM ${game.bpm}）`
        : `練習中：${Math.min(RHYTHM_GAME_BARS, Math.floor((now - game.start) / (4 * game.beatDuration)) + 1)} / ${RHYTHM_GAME_BARS}小節（BPM ${game.bpm}）`;
    if (status.textContent !== message) status.textContent = message;
    requestAnimationFrame(() => updateRhythmGameFrame(game));
}

function rhythmGameEventTime(event, ctx) {
    let eventMs = event.timeStamp;
    if (!Number.isFinite(eventMs)) eventMs = performance.now();
    if (eventMs > 1e12) eventMs -= Number.isFinite(performance.timeOrigin)
        ? performance.timeOrigin : Date.now() - performance.now();
    const stamp = ctx.getOutputTimestamp?.();
    if (stamp && Number.isFinite(stamp.contextTime) && stamp.performanceTime > 0) {
        return stamp.contextTime + (eventMs - stamp.performanceTime) / 1000;
    }
    return ctx.currentTime + (eventMs - performance.now()) / 1000;
}

function tapRhythmGame(event) {
    if (event.type === 'pointerdown' && (event.button !== 0 || !event.isPrimary)) return;
    event.preventDefault();
    const game = rhythmGame;
    if (!game?.active || game.starting) return;
    const time = rhythmGameEventTime(event, game.ctx);
    if (time < game.start - RHYTHM_GAME_WINDOW ||
        (time >= game.end && time > game.targets.at(-1) + RHYTHM_GAME_WINDOW)) return;
    let nearest = 0;
    for (let i = 1; i < game.targets.length; i++) {
        if (Math.abs(time - game.targets[i]) < Math.abs(time - game.targets[nearest])) nearest = i;
    }
    const error = time - game.targets[nearest];
    const grade = classifyRhythmGameTap(error);
    const feedback = document.getElementById('rhythm-game-feedback');
    if (!grade || game.judgements[nearest]) {
        game.extras++;
        feedback.textContent = '空振り';
        return;
    }
    game.judgements[nearest] = { grade, error };
    const ms = Math.round(error * 1000);
    feedback.textContent = `${grade}（${ms > 0 ? '+' : ''}${ms}ms）`;
}

function finishRhythmGame(game) {
    if (rhythmGame !== game || !game.active) return;
    const result = scoreRhythmGame(game.judgements, game.extras);
    stopRhythmGame('練習終了');
    const panel = document.getElementById('rhythm-game-result');
    panel.textContent = `スコア ${result.score}点 / 100点　Great ${result.Great}・Good ${result.Good}・Bad ${result.Bad}（打ち逃し ${result.missed}）・空振り ${result.extras}`;
    panel.classList.remove('hidden');
}
