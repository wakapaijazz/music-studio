/* ================= WEB AUDIO ENGINE ================= */
let audioCtx = null;
let audioResumePromise = null;
let audioResumeContext = null;
let masterNode = null;
let earAudioBus = null;
let earPlaybackToken = 0;
let earSampleLoadController = null;
let earActiveNoteStops = [];
let earReverbGraph = null;
let chordAudioRoute = null;
let sampledModulePromise = null;
let activeSampledInstrument = null;
let activeSampledInstrumentName = null;
let activeSampleOutputGate = null;
const EAR_SAMPLE_OUTPUT_VOLUMES = { piano: 94, strings: 88, 'electric-piano': 90, flute: 92 };
const EAR_SAMPLE_LABELS = {
    piano: 'ピアノ',
    strings: 'ストリングス',
    'electric-piano': 'エレピ',
    flute: 'フルート'
};

function setEarAudioStatus(message, isError = false) {
    const status = getEarElement('ear-audio-status');
    if (!status) return;
    status.textContent = message;
    status.className = 'text-xs leading-relaxed ' + (isError ? 'text-amber-300' : 'text-slate-400');
}

function requestAudioContextResume(ctx) {
    if (ctx.state === 'running') return Promise.resolve();
    if (ctx.state === 'closed') return Promise.reject(new Error('AudioContext is closed'));
    if (audioResumePromise && audioResumeContext === ctx) return audioResumePromise;

    let resumePromise;
    try {
        resumePromise = ctx.resume();
    } catch (error) {
        return Promise.reject(error);
    }
    audioResumePromise = resumePromise;
    audioResumeContext = ctx;
    const clearResumePromise = () => {
        if (audioResumePromise !== resumePromise) return;
        audioResumePromise = null;
        audioResumeContext = null;
    };
    resumePromise.then(clearResumePromise, clearResumePromise);
    return resumePromise;
}

async function ensureAudioContextRunning(ctx) {
    if (!ctx || ctx.state === 'closed') return false;
    if (ctx.state === 'running') return true;

    let resumePromise;
    try {
        resumePromise = requestAudioContextResume(ctx);
    } catch (error) {
        console.warn('AudioContext could not resume.', error);
        return false;
    }

    let timeoutId;
    let timedOut = false;
    try {
        await Promise.race([
            resumePromise,
            new Promise(resolve => {
                timeoutId = window.setTimeout(() => {
                    timedOut = true;
                    resolve();
                }, EAR_AUDIO_RESUME_TIMEOUT_MS);
            })
        ]);
    } catch (error) {
        console.warn('AudioContext resume failed.', error);
    } finally {
        window.clearTimeout(timeoutId);
    }

    if (timedOut && audioResumePromise === resumePromise) {
        audioResumePromise = null;
        audioResumeContext = null;
    }
    return ctx.state === 'running';
}

async function testEarAudio() {
    if (earChallengeState.active) return;
    stopEarQuestionAudio();
    const playbackToken = earPlaybackToken;
    const note = 69;
    const volume = 0.22;
    try {
        const ctx = getAudioContext();
        earState.audioReady = false;
        updateEarAnswerAvailability();
        setEarAudioStatus('音声を準備しています...');
        const audioReady = await ensureAudioContextRunning(ctx);
        if (playbackToken !== earPlaybackToken) return;
        if (!audioReady) {
            setEarAudioStatus('音声を開始できません。音量・消音モード・出力先を確認してください。', true);
            return;
        }

        const instrumentId = ['eartrain2', 'eartrain3'].includes(currentTabId) ? getPracticeControlId('instrument') : 'ear-instrument';
        const instrumentName = document.getElementById(instrumentId).value;
        const sampleLabel = EAR_SAMPLE_LABELS[instrumentName] || '選択中の音色';
        setEarAudioStatus(sampleLabel + 'のサンプル音源を読み込み中...');
        const loadResult = await loadSampledInstrumentWithTimeout(ctx, instrumentName, [note], getEarSampleVelocity(volume), playbackToken);
        if (playbackToken !== earPlaybackToken) return;

        if (!loadResult.instrument) {
            const message = loadResult.reason === 'timeout'
                ? 'サンプル音源の読み込みがタイムアウトしました。通信環境を確認してください。'
                : 'サンプル音源を読み込めませんでした。';
            setEarAudioStatus(message, true);
            return;
        }

        if (ctx.state !== 'running') throw new Error('Audio was interrupted during sample loading');
        restoreEarAudio();
        playEarNote(note, ctx.currentTime + 0.04, 0.8, volume, instrumentName);
        setEarAudioStatus(sampleLabel + 'のサンプル音を再生しました。聞こえたか確認してください。');
    } catch (error) {
        if (playbackToken !== earPlaybackToken) return;
        console.error('Audio test failed.', error);
        stopEarQuestionAudio();
        setEarAudioStatus('サンプル音源を再生できませんでした。', true);
    }
}

async function loadSampledInstrumentWithTimeout(ctx, instrumentName, notes, velocity, playbackToken) {
    const controller = new AbortController();
    earSampleLoadController = controller;
    const { signal } = controller;
    let instrument = null;
    let outputGate = null;
    let timeoutId;
    const load = async () => {
        sampledModulePromise ||= import('./ear-samples.mjs').catch(error => {
            sampledModulePromise = null;
            throw error;
        });
        const { createEarSampleInstrument } = await sampledModulePromise;
        if (signal.aborted) return;
        outputGate = ctx.createGain();
        outputGate.connect(getEarAudioBus(ctx));
        instrument = createEarSampleInstrument(ctx, {
            instrument: instrumentName,
            notes,
            velocity,
            signal,
            destination: outputGate,
            volume: EAR_SAMPLE_OUTPUT_VOLUMES[instrumentName]
        });
        await instrument.ready;
    };

    let accepted = false;
    try {
        const ready = await Promise.race([
            load().then(() => true),
            new Promise(resolve => {
                timeoutId = window.setTimeout(() => resolve(false), EAR_SAMPLE_LOAD_TIMEOUT_MS);
            })
        ]);
        if (!ready) return { instrument: null, reason: 'timeout' };
        if (signal.aborted || playbackToken !== earPlaybackToken || !instrument) {
            return { instrument: null, reason: 'cancelled' };
        }
        activeSampledInstrument = instrument;
        activeSampledInstrumentName = instrumentName;
        activeSampleOutputGate = outputGate;
        accepted = true;
        return { instrument, reason: 'ready' };
    } catch (error) {
        if (!signal.aborted) console.warn('Sampled instrument unavailable.', error);
        return { instrument: null, reason: 'failed' };
    } finally {
        window.clearTimeout(timeoutId);
        if (earSampleLoadController === controller) earSampleLoadController = null;
        if (!accepted) {
            controller.abort();
            try { instrument?.dispose(); } catch (error) { /* Loading may not have completed. */ }
            outputGate?.disconnect();
        }
    }
}

function getMasterNode(ctx) {
    if (masterNode) return masterNode;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.18;
    compressor.connect(ctx.destination);
    masterNode = compressor;
    return masterNode;
}

function getEarAudioBus(ctx) {
    if (earAudioBus) return earAudioBus;
    earAudioBus = ctx.createGain();
    earAudioBus.gain.value = 1;
    earAudioBus.connect(getMasterNode(ctx));
    return earAudioBus;
}

function muteEarAudio(fadeSeconds = 0.01) {
    if (!audioCtx || !earAudioBus) return;
    const now = audioCtx.currentTime;
    earAudioBus.gain.cancelScheduledValues(now);
    earAudioBus.gain.setValueAtTime(earAudioBus.gain.value, now);
    earAudioBus.gain.linearRampToValueAtTime(0, now + fadeSeconds);
}

function restoreEarAudio(fadeSeconds = 0.01) {
    if (!audioCtx) return;
    const bus = getEarAudioBus(audioCtx);
    const now = audioCtx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(1, now + fadeSeconds);
}

function stopEarQuestionAudio() {
    earPlaybackToken++;
    earSampleLoadController?.abort();
    earSampleLoadController = null;
    muteEarAudio(0.005);
    const stops = earActiveNoteStops;
    earActiveNoteStops = [];
    stops.forEach(stop => {
        try { stop(); } catch (error) { /* A note may already have ended. */ }
    });
    const instrument = activeSampledInstrument;
    const outputGate = activeSampleOutputGate;
    activeSampledInstrument = null;
    activeSampledInstrumentName = null;
    activeSampleOutputGate = null;
    if (outputGate) {
        try {
            outputGate.gain.cancelScheduledValues(audioCtx.currentTime);
            outputGate.gain.setValueAtTime(0, audioCtx.currentTime);
            outputGate.disconnect();
        } catch (error) { /* The gate may already be disconnected. */ }
    }
    if (instrument) {
        try { instrument.stop(); } catch (error) { /* The sampler may already be idle. */ }
        try { instrument.dispose(); } catch (error) { /* The sampler may already be disposed. */ }
    }
    resetEarReverb();
}

function getAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state !== 'running' && audioCtx.state !== 'closed') {
        requestAudioContextResume(audioCtx).catch(error => {
            console.warn('AudioContext resume request failed.', error);
        });
    }
    return audioCtx;
}

/* --- METRONOME PERCUSSION SYNTHESIZER --- */
function playPercussion(type, time, isAccent = false, destination = null) {
    try {
        const ctx = getAudioContext();
        destination ||= getMasterNode(ctx);

        if (type === 'cowbell') {
            const gain = ctx.createGain();
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();

            osc1.type = 'square';
            osc2.type = 'square';

            const baseFreq = isAccent ? 600 : 540;
            osc1.frequency.setValueAtTime(baseFreq, time);
            osc2.frequency.setValueAtTime(baseFreq * 1.48, time);

            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1200, time);
            filter.Q.setValueAtTime(3, time);

            gain.gain.setValueAtTime(isAccent ? 0.5 : 0.35, time);
            gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);

            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(destination);

            osc1.start(time);
            osc2.start(time);
            osc1.stop(time + 0.15);
            osc2.stop(time + 0.15);

        } else if (type === 'stick') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(isAccent ? 2400 : 1800, time);

            gain.gain.setValueAtTime(isAccent ? 0.6 : 0.4, time);
            gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.03);

            osc.connect(gain);
            gain.connect(destination);

            osc.start(time);
            osc.stop(time + 0.03);

        } else if (type === 'hihat') {
            const bufferSize = ctx.sampleRate * 0.05;
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }

            const noise = ctx.createBufferSource();
            noise.buffer = buffer;

            const filter = ctx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.setValueAtTime(7000, time);

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(isAccent ? 0.4 : 0.25, time);
            gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(destination);

            noise.start(time);

        } else if (type === 'shaker') {
            const bufferSize = Math.floor(ctx.sampleRate * 0.14);
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

            const noise = ctx.createBufferSource();
            noise.buffer = buffer;
            const filter = ctx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.setValueAtTime(isAccent ? 4200 : 3200, time);
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.0001, time);
            gain.gain.linearRampToValueAtTime(isAccent ? 0.42 : 0.26, time + 0.003);
            gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(destination);
            noise.start(time);

        } else if (type === 'clap') {
            [0, 0.012, 0.024].forEach((offset, index) => {
                const burstTime = time + offset;
                const bufferSize = Math.floor(ctx.sampleRate * 0.045);
                const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

                const noise = ctx.createBufferSource();
                noise.buffer = buffer;
                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.setValueAtTime(isAccent ? 1900 : 1500, burstTime);
                filter.Q.setValueAtTime(0.9, burstTime);
                const gain = ctx.createGain();
                const level = (isAccent ? 0.34 : 0.22) * (index === 0 ? 1 : 0.72);
                gain.gain.setValueAtTime(0.0001, burstTime);
                gain.gain.linearRampToValueAtTime(level, burstTime + 0.001);
                gain.gain.exponentialRampToValueAtTime(0.0001, burstTime + 0.045);

                noise.connect(filter);
                filter.connect(gain);
                gain.connect(destination);
                noise.start(burstTime);
            });

        } else {
            // Classic Metronome Click
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(isAccent ? 1500 : 1000, time);

            gain.gain.setValueAtTime(isAccent ? 0.5 : 0.3, time);
            gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);

            osc.connect(gain);
            gain.connect(destination);

            osc.start(time);
            osc.stop(time + 0.04);
        }
    } catch (e) {
        console.error(e);
    }
}

/* --- HIGH QUALITY INSTRUMENT SYNTHESIZERS (ENHANCED AUDIO ENGINE) --- */

function createReverbGraph(ctx, destination) {
    const delay1 = ctx.createDelay();
    const delay2 = ctx.createDelay();
    const feedback = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    delay1.delayTime.value = 0.045; // 45ms pre-delay
    delay2.delayTime.value = 0.075; // 75ms diffuse
    feedback.gain.value = 0.35; // Tail resonance
    filter.type = 'lowpass';
    filter.frequency.value = 2800; // Warm room dampening

    delay1.connect(delay2);
    delay2.connect(filter);
    filter.connect(feedback);
    feedback.connect(delay1);

    const reverbMix = ctx.createGain();
    reverbMix.gain.value = 0.28;
    filter.connect(reverbMix);
    reverbMix.connect(destination);

    return {
        input: delay1,
        diffuse: delay2,
        filter: filter,
        feedback: feedback,
        output: reverbMix
    };
}

function getEarReverbInput(ctx) {
    earReverbGraph ||= createReverbGraph(ctx, getEarAudioBus(ctx));
    return earReverbGraph.input;
}

function disconnectReverbGraph(graph) {
    if (!graph) return;
    Object.values(graph).forEach(node => node.disconnect());
}

function resetEarReverb() {
    disconnectReverbGraph(earReverbGraph);
    earReverbGraph = null;
}

function getChordAudioRoute(ctx) {
    if (!chordAudioRoute) {
        const output = ctx.createGain();
        output.connect(getMasterNode(ctx));
        chordAudioRoute = { output, reverb: createReverbGraph(ctx, output) };
    }
    return chordAudioRoute;
}

function stopChordAudio() {
    if (!chordAudioRoute) return;
    chordAudioRoute.output.disconnect();
    disconnectReverbGraph(chordAudioRoute.reverb);
    chordAudioRoute = null;
}

// Dynamic Acoustic Piano Synthesizer with String Resonance & Body Tone
function playRealisticPianoNote(freq, time, duration = 2.2, volume = 0.35, route = null, legato = false) {
    try {
        const ctx = getAudioContext();
        const destination = route ? route.output : getEarAudioBus(ctx);
        const spatialRev = route ? route.reverb.input : getEarReverbInput(ctx);
        const sources = [];

        // Master Envelope
        const noteGain = ctx.createGain();
        noteGain.gain.setValueAtTime(0, time);
        noteGain.gain.linearRampToValueAtTime(volume, time + 0.005);
        const releaseStart = time + duration - 0.06;
        const decayEnd = legato ? Math.min(time + 0.18, releaseStart) : time + 0.18;
        noteGain.gain.exponentialRampToValueAtTime(volume * 0.45, decayEnd);
        if (legato) noteGain.gain.setValueAtTime(volume * 0.45, releaseStart);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

        // Dynamic Warm Acoustic LowPass Filter
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(freq * 10, time);
        filter.frequency.exponentialRampToValueAtTime(freq * 2.2, time + duration * 0.8);

        // Multi-harmonic Piano Sound Model
        const harmonics = [
            { mult: 1.0, gain: 0.75, type: 'triangle' },
            { mult: 2.0, gain: 0.35, type: 'sine' },
            { mult: 3.0, gain: 0.20, type: 'sine' },
            { mult: 4.0, gain: 0.10, type: 'sine' },
            { mult: 5.0, gain: 0.05, type: 'sine' },
            { mult: 6.0, gain: 0.02, type: 'sine' }
        ];

        harmonics.forEach(h => {
            const osc = ctx.createOscillator();
            const oscGain = ctx.createGain();
            osc.type = h.type;
            osc.frequency.setValueAtTime(freq * h.mult, time);

            if (h.mult > 1) {
                osc.detune.setValueAtTime((h.mult * 1.5), time);
            }

            oscGain.gain.setValueAtTime(h.gain, time);
            osc.connect(oscGain);
            oscGain.connect(filter);

            osc.start(time);
            osc.stop(time + duration);
            sources.push(osc);
        });

        // Acoustic Felt Hammer Transient Attack Noise
        const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.012, ctx.sampleRate);
        const nData = noiseBuf.getChannelData(0);
        for (let i = 0; i < nData.length; i++) {
            nData[i] = (Math.random() * 2 - 1) * 0.15;
        }
        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = noiseBuf;
        const noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(1800, time);
        noiseSrc.connect(noiseFilter);
        noiseFilter.connect(noteGain);
        noiseSrc.start(time);
        sources.push(noiseSrc);

        filter.connect(noteGain);
        noteGain.connect(destination);
        noteGain.connect(spatialRev);
        let stopped = false;
        return () => {
            if (stopped) return;
            stopped = true;
            const stopAt = ctx.currentTime + 0.005;
            try {
                noteGain.gain.cancelScheduledValues(stopAt);
                noteGain.gain.setValueAtTime(0.0001, stopAt);
            } catch (error) { /* The audio context may already be closing. */ }
            sources.forEach(source => {
                try { source.stop(stopAt); } catch (error) { /* The source may have ended. */ }
            });
        };
    } catch (e) {
        console.error(e);
        return null;
    }
}

// Realistic Orchestral Strings Synthesizer with Stereo Detuning & Expression
function playRealisticStringsNote(freq, time, duration = 2.8, volume = 0.28, legato = false) {
    try {
        const ctx = getAudioContext();
        const spatialRev = getEarReverbInput(ctx);
        const oscillators = [];
        const lfos = [];

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0, time);
        masterGain.gain.linearRampToValueAtTime(volume, time + (legato ? 0.08 : 0.22));
        masterGain.gain.setValueAtTime(volume, time + duration - (legato ? 0.06 : 0.5));
        masterGain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

        const bodyFilter = ctx.createBiquadFilter();
        bodyFilter.type = 'lowpass';
        bodyFilter.frequency.setValueAtTime(2600, time);
        bodyFilter.Q.setValueAtTime(1.5, time);

        const detuneCents = [-12, -4, +4, +12];
        detuneCents.forEach(cents => {
            const osc = ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, time);
            osc.detune.setValueAtTime(cents, time);

            const lfo = ctx.createOscillator();
            const lfoGain = ctx.createGain();
            lfo.frequency.setValueAtTime(5.5, time);
            lfoGain.gain.setValueAtTime(freq * 0.01, time);

            lfo.connect(osc.frequency);
            osc.connect(bodyFilter);

            lfo.start(time);
            osc.start(time);
            lfo.stop(time + duration);
            osc.stop(time + duration);
            lfos.push(lfo);
            oscillators.push(osc);
        });

        bodyFilter.connect(masterGain);
        masterGain.connect(getEarAudioBus(ctx));
        masterGain.connect(spatialRev);
        let stopped = false;
        return () => {
            if (stopped) return;
            stopped = true;
            const stopAt = ctx.currentTime + 0.005;
            try {
                masterGain.gain.cancelScheduledValues(stopAt);
                masterGain.gain.setValueAtTime(0.0001, stopAt);
            } catch (error) { /* The audio context may already be closing. */ }
            lfos.forEach(lfo => {
                try { lfo.stop(stopAt); } catch (error) { /* The source may have ended. */ }
            });
            oscillators.forEach(osc => {
                try { osc.stop(stopAt); } catch (error) { /* The source may have ended. */ }
            });
        };
    } catch (e) {
        console.error(e);
        return null;
    }
}

function getEarSampleVelocity(volume) {
    return Math.round(Math.min(1, volume / 0.3) * 100);
}

function playEarNote(midi, time, duration, volume, inst, legato = false) {
    const sampled = activeSampledInstrumentName === inst ? activeSampledInstrument : null;
    let stop = null;
    if (sampled) {
        const cancelSample = sampled.start({
            note: midi,
            time: Math.max(time, audioCtx.currentTime + 0.01),
            duration,
            ampRelease: legato ? 0.04 : 0,
            velocity: getEarSampleVelocity(volume)
        });
        if (typeof cancelSample !== 'function') throw new Error(`Unable to schedule MIDI note ${midi}`);
        stop = () => {
            try {
                // Omitting the time stops at the current audio-context time.
                cancelSample();
            } catch (error) {
                try { sampled.stop(midi); } catch (stopError) { /* The sampler may already be idle. */ }
            }
        };
    } else if (inst === 'strings') {
        stop = playRealisticStringsNote(midiToFreq(midi), time, duration, volume, legato);
    } else {
        stop = playRealisticPianoNote(midiToFreq(midi), time, duration, volume, null, legato);
    }
    if (typeof stop !== 'function') throw new Error(`Unable to schedule MIDI note ${midi}`);
    earActiveNoteStops.push(stop);
}

function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}
