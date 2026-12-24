let isMetroRunning = false;
let bpm = 100;
let beatsA = 3;
let beatsB = 4;
let beatsC = 5;
let beatsD = 7;
let visualizerMode = 'shapes';
let metroSchedulerTimer = null;
let metroOutput = null;
let metroRunToken = 0;

let metroBarOrigin = 0;
let metroBarDuration = 0;
let metroScheduledThrough = 0;

function updateBpm(val) {
    const previous = bpm;
    bpm = parseInt(val, 10);
    document.getElementById('bpm-display').textContent = bpm;
    if (bpm !== previous) refreshMetronomeSchedule();
}

function changeBpm(delta) {
    const slider = document.getElementById('bpm-slider');
    let newBpm = Math.min(260, Math.max(40, parseInt(slider.value) + delta));
    slider.value = newBpm;
    updateBpm(newBpm);
}

const TAP_TEMPO_RESET_MS = 2000;
let tapTimes = [];
function handleTapTempo() {
    const now = performance.now();
    if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > TAP_TEMPO_RESET_MS) {
        tapTimes = [];
    }
    tapTimes.push(now);
    if (tapTimes.length > 4) tapTimes.shift();

    if (tapTimes.length > 1) {
        let intervals = [];
        for (let i = 1; i < tapTimes.length; i++) {
            intervals.push(tapTimes[i] - tapTimes[i - 1]);
        }
        let avgMs = intervals.reduce((a, b) => a + b) / intervals.length;
        let calculatedBpm = Math.round(60000 / avgMs);
        if (calculatedBpm >= 40 && calculatedBpm <= 260) {
            changeBpm(calculatedBpm - bpm);
        }
    }
}

const MIN_RHYTHM_BEATS = 2;
const MAX_RHYTHM_BEATS = 13;

function normalizeRhythmBeats(value) {
    const parsed = parseInt(value, 10);
    return Math.max(MIN_RHYTHM_BEATS, Math.min(MAX_RHYTHM_BEATS, Number.isFinite(parsed) ? parsed : MIN_RHYTHM_BEATS));
}

function updateRhythmA(val) {
    beatsA = normalizeRhythmBeats(val);
    document.getElementById("rhythm-a-beats").value = beatsA;
    renderBeatVisualizers();
    refreshMetronomeSchedule();
}

function updateRhythmB(val) {
    beatsB = normalizeRhythmBeats(val);
    document.getElementById("rhythm-b-beats").value = beatsB;
    renderBeatVisualizers();
    refreshMetronomeSchedule();
}

function updateRhythmC(val) {
    beatsC = normalizeRhythmBeats(val);
    document.getElementById("rhythm-c-beats").value = beatsC;
    renderBeatVisualizers();
    refreshMetronomeSchedule();
}

function updateRhythmD(val) {
    beatsD = normalizeRhythmBeats(val);
    document.getElementById("rhythm-d-beats").value = beatsD;
    renderBeatVisualizers();
    refreshMetronomeSchedule();
}

function toggleRhythmEnabled(type, enabled) {
    document.getElementById("enable-" + type).checked = enabled;
    renderBeatVisualizers();
    refreshMetronomeSchedule();
}

function setRhythmPreset(a, b, c = 0, d = 0) {
    const nextA = normalizeRhythmBeats(a);
    const nextB = normalizeRhythmBeats(b);
    const nextC = c > 0 ? normalizeRhythmBeats(c) : MIN_RHYTHM_BEATS;
    const nextD = d > 0 ? normalizeRhythmBeats(d) : MIN_RHYTHM_BEATS;
    document.getElementById("rhythm-a-beats").value = nextA;
    document.getElementById("rhythm-b-beats").value = nextB;
    document.getElementById("rhythm-c-beats").value = nextC;
    document.getElementById("rhythm-d-beats").value = nextD;
    beatsA = nextA;
    beatsB = nextB;
    beatsC = nextC;
    beatsD = nextD;
    document.getElementById("enable-a").checked = a > 0;
    document.getElementById("enable-b").checked = b > 0;
    document.getElementById("enable-c").checked = c > 0;
    document.getElementById("enable-d").checked = d > 0;
    renderBeatVisualizers();
    refreshMetronomeSchedule();
}
function setVisualizerMode(mode) {
    visualizerMode = mode === 'shapes' ? 'shapes' : 'rows';
    const rows = document.getElementById('visualizer-rows');
    const shapes = document.getElementById('visualizer-shapes');
    if (rows) rows.classList.toggle('hidden', visualizerMode !== 'rows');
    if (shapes) shapes.classList.toggle('hidden', visualizerMode !== 'shapes');

    [['rows', 'visualizer-mode-rows'], ['shapes', 'visualizer-mode-shapes']].forEach(([view, id]) => {
        const button = document.getElementById(id);
        if (!button) return;
        const active = visualizerMode === view;
        button.classList.toggle('bg-sky-600', active);
        button.classList.toggle('text-white', active);
        button.classList.toggle('bg-slate-800', !active);
        button.classList.toggle('text-slate-300', !active);
        button.setAttribute('aria-pressed', String(active));
    });
}

function renderPolygonVisualizer(type, beats, enabled) {
    const container = document.getElementById('shape-visualizer-' + type);
    const label = document.getElementById('shape-label-' + type);
    if (!container) return;
    const title = type.toUpperCase();
    if (label) label.textContent = type.toUpperCase();
    container.innerHTML = '';
    if (!enabled) {
        container.innerHTML = '<span class="text-xs text-slate-600 flex items-center justify-center h-full">OFF</span>';
        return;
    }

    const colors = {
        a: { primary: '#fb7185', dark: '#9f1239', light: '#ffe4e6' },
        b: { primary: '#38bdf8', dark: '#075985', light: '#e0f2fe' },
        c: { primary: '#34d399', dark: '#047857', light: '#d1fae5' },
        d: { primary: '#fbbf24', dark: '#b45309', light: '#fef3c7' }
    }[type];
    const points = [];
    const center = 50;
    const radius = 42;
    for (let i = 0; i < beats; i++) {
        const angle = -Math.PI / 2 + (Math.PI * 2 * i) / beats;
        points.push({ x: center + radius * Math.cos(angle), y: center + radius * Math.sin(angle) });
    }
    const pointString = points.map(point => point.x.toFixed(2) + ',' + point.y.toFixed(2)).join(' ');
    const vertices = points.map((point, index) =>
        '<circle class="poly-halo halo-' + type + '" id="poly-halo-' + type + '-' + index + '" cx="' + point.x.toFixed(2) + '" cy="' + point.y.toFixed(2) + '" r="6"></circle>' +
        '<circle class="poly-vertex vertex-' + type + '" id="poly-dot-' + type + '-' + index + '" cx="' + point.x.toFixed(2) + '" cy="' + point.y.toFixed(2) + '" r="3.6"></circle>' +
        '<circle class="poly-highlight highlight-' + type + '" id="poly-highlight-' + type + '-' + index + '" cx="' + (point.x - 1.1).toFixed(2) + '" cy="' + (point.y - 1.1).toFixed(2) + '" r="1.05"></circle>'
    ).join('');
    container.innerHTML =
        '<svg viewBox="0 0 100 100" role="img" aria-label="' + title + ' ' + beats + '-division polygon">' +
            '<defs>' +
                '<radialGradient id="poly-fill-' + type + '" cx="35%" cy="28%" r="78%">' +
                    '<stop offset="0%" stop-color="' + colors.light + '" stop-opacity="0.98"></stop>' +
                    '<stop offset="42%" stop-color="' + colors.primary + '" stop-opacity="0.78"></stop>' +
                    '<stop offset="100%" stop-color="' + colors.primary + '" stop-opacity="0.64"></stop>' +
                '</radialGradient>' +
                '<filter id="poly-filter-' + type + '" x="-80%" y="-80%" width="260%" height="260%">' +
                    '<feDropShadow dx="0" dy="0" stdDeviation="1.8" flood-color="' + colors.primary + '" flood-opacity="0.95"></feDropShadow>' +
                    '<feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="' + colors.primary + '" flood-opacity="0.45"></feDropShadow>' +
                '</filter>' +
            '</defs>' +
            '<circle class="poly-orbit orbit-' + type + '" cx="50" cy="50" r="41"></circle>' +
            '<polygon id="poly-edge-' + type + '" class="poly-edge poly-' + type + '" points="' + pointString + '" filter="url(#poly-filter-' + type + ')"></polygon>' +
            vertices +
        '</svg>';
}

function renderBeatVisualizers() {
    const layers = [
        { type: 'a', beats: beatsA, enabled: document.getElementById('enable-a').checked && beatsA > 0 },
        { type: 'b', beats: beatsB, enabled: document.getElementById('enable-b').checked && beatsB > 0 },
        { type: 'c', beats: beatsC, enabled: document.getElementById('enable-c').checked && beatsC > 0 },
        { type: 'd', beats: beatsD, enabled: document.getElementById('enable-d').checked && beatsD > 0 }
    ];

    layers.forEach(({ type, beats, enabled }) => {
        const container = document.getElementById(`visualizer-${type}`);
        if (container) {
            container.innerHTML = '';
            if (!enabled) {
                container.innerHTML = '<span class="text-xs text-slate-600">OFF</span>';
            } else {
                for (let i = 0; i < beats; i++) {
                    const dot = document.createElement('div');
                    dot.id = `dot-${type}-${i}`;
                    dot.className = 'beat-dot w-3 h-3 rounded-full bg-slate-700 transition-all duration-75';
                    container.appendChild(dot);
                }
            }
        }
        renderPolygonVisualizer(type, beats, enabled);
    });
    setVisualizerMode(visualizerMode);
}

function toggleMetronome() {
    if (isMetroRunning) {
        stopMetronome();
        return;
    }
    stopRhythmGame();
    const ctx = getAudioContext();
    isMetroRunning = true;
    metroRunToken++;
    metroOutput = ctx.createGain();
    metroOutput.connect(getMasterNode(ctx));
    const btn = document.getElementById('metro-play-btn');
    btn.innerHTML = '<span>⏹</span> ストップ';
    btn.className = 'w-full py-4 bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white rounded-xl font-bold text-lg shadow-lg shadow-rose-900/30 transition flex items-center justify-center gap-2';
    metroBarOrigin = ctx.currentTime + 0.05;
    metroBarDuration = beatsA * (60 / bpm);
    metroScheduledThrough = metroBarOrigin;
    schedulePolyrhythmLoop();
    metroSchedulerTimer = setInterval(schedulePolyrhythmLoop, 25);
}

function stopMetronome() {
    if (!isMetroRunning) return;
    isMetroRunning = false;
    metroRunToken++;
    clearInterval(metroSchedulerTimer);
    metroSchedulerTimer = null;
    if (metroOutput) {
        metroOutput.disconnect();
        metroOutput = null;
    }
    const btn = document.getElementById('metro-play-btn');
    btn.innerHTML = '<span>▶</span> スタート';
    btn.className = 'w-full py-4 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white rounded-xl font-bold text-lg shadow-lg shadow-emerald-900/30 transition flex items-center justify-center gap-2';
    clearActiveDots();
}

function clearActiveDots() {
    ['a', 'b', 'c', 'd'].forEach(type => {
        document.querySelectorAll(`.active-${type}`).forEach(el => {
            el.classList.remove(`active-${type}`);
        });
    });
}

function getRhythmLayers() {
    return [
        { type: 'a', beats: beatsA, sound: document.getElementById('sound-a').value, enabled: document.getElementById('enable-a').checked && beatsA > 0, accent: document.getElementById('accent-a').checked },
        { type: 'b', beats: beatsB, sound: document.getElementById('sound-b').value, enabled: document.getElementById('enable-b').checked && beatsB > 0, accent: document.getElementById('accent-b').checked },
        { type: 'c', beats: beatsC, sound: document.getElementById('sound-c').value, enabled: document.getElementById('enable-c').checked && beatsC > 0, accent: document.getElementById('accent-c').checked },
        { type: 'd', beats: beatsD, sound: document.getElementById('sound-d').value, enabled: document.getElementById('enable-d').checked && beatsD > 0, accent: document.getElementById('accent-d').checked }
    ].filter(layer => layer.enabled);
}

function refreshMetronomeSchedule() {
    if (!isMetroRunning) return;
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const waitForStart = Math.max(0, metroBarOrigin - now);
    const phase = waitForStart > 0 ? 0 : ((now - metroBarOrigin) / metroBarDuration) % 1;
    metroBarDuration = beatsA * (60 / bpm);
    metroBarOrigin = now + waitForStart - phase * metroBarDuration;
    metroRunToken++;
    if (metroOutput) metroOutput.disconnect();
    metroOutput = ctx.createGain();
    metroOutput.connect(getMasterNode(ctx));
    clearActiveDots();
    metroScheduledThrough = waitForStart > 0 ? metroBarOrigin : now + 0.005;
    schedulePolyrhythmLoop();
}

function schedulePolyrhythmLoop() {
    const ctx = getAudioContext();
    const from = Math.max(metroScheduledThrough, ctx.currentTime + 0.005);
    const until = ctx.currentTime + 0.2;
    if (from >= until) return;
    const layers = getRhythmLayers();
    const firstBar = Math.max(0, Math.floor((from - metroBarOrigin) / metroBarDuration));
    for (let bar = firstBar; metroBarOrigin + bar * metroBarDuration < until; bar++) {
        const barStart = metroBarOrigin + bar * metroBarDuration;
        layers.forEach(layer => {
            const stepDuration = metroBarDuration / layer.beats;
            for (let i = 0; i < layer.beats; i++) {
                const time = barStart + i * stepDuration;
                if (time >= from && time < until) {
                    playPercussion(layer.sound, time, i === 0 && layer.accent, metroOutput);
                    scheduleVisualDot(layer.type, i, time);
                }
            }
        });
    }
    metroScheduledThrough = until;
}

function scheduleVisualDot(type, index, time) {
    const ctx = getAudioContext();
    const runToken = metroRunToken;
    const delayMs = Math.max(0, (time - ctx.currentTime) * 1000);

    setTimeout(() => {
        if (!isMetroRunning || runToken !== metroRunToken) return;
        const dots = [
            document.getElementById('dot-' + type + '-' + index),
            document.getElementById('poly-dot-' + type + '-' + index),
            document.getElementById('poly-halo-' + type + '-' + index),
            document.getElementById('poly-highlight-' + type + '-' + index),
            document.getElementById('poly-edge-' + type)
        ].filter(Boolean);
        dots.forEach(dot => {
            dot.classList.add('active-' + type);
            setTimeout(() => dot.classList.remove('active-' + type), 130);
        });
    }, delayMs);
}
