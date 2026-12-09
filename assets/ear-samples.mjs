import { Soundfont, SplendidGrandPiano, pianoToPreset } from './vendor/smplr-0.24.0.mjs';

const PIANO_DIRECTORY = new URL('./piano-mp42/', import.meta.url);
const PIANO_OPTIONS = { baseUrl: PIANO_DIRECTORY.href, formats: ['m4a'], decayTime: 1.2, detune: 0 };
const PIANO_PRESET = pianoToPreset(PIANO_OPTIONS);
const PIANO_BUFFERS = new WeakMap();
const SOUNDFONT_INSTRUMENTS = {
    strings: 'string_ensemble_1',
    'electric-piano': 'electric_piano_1',
    flute: 'flute'
};

function includesValue(range, value) {
    return !range || (value >= range[0] && value <= range[1]);
}

function requiredSamples(preset, notes, velocity) {
    const names = new Set();
    for (const note of new Set(notes)) {
        let covered = false;
        for (const group of preset.groups) {
            if (!includesValue(group.velRange, velocity) || !includesValue(group.keyRange, note)) continue;
            for (const region of group.regions) {
                if (!includesValue(region.velRange, velocity) || !includesValue(region.keyRange, note)) continue;
                names.add(region.sample);
                covered = true;
            }
        }
        if (!covered) throw new Error(`No sample covers MIDI note ${note}`);
    }
    if (!names.size) throw new Error('No samples requested');
    return [...names];
}

export function getPianoSampleNames(notes, velocity) {
    return requiredSamples(PIANO_PRESET, notes, velocity);
}

function checkNotAborted(signal) {
    if (signal.aborted) throw new DOMException('Sample load cancelled', 'AbortError');
}

async function loadPianoBuffer(ctx, name, signal) {
    checkNotAborted(signal);
    if (!PIANO_BUFFERS.has(ctx)) PIANO_BUFFERS.set(ctx, new Map());
    const cache = PIANO_BUFFERS.get(ctx);
    if (cache.has(name)) return cache.get(name);

    const url = new URL(`${encodeURIComponent(name)}.m4a`, PIANO_DIRECTORY);
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`Piano sample ${name}: HTTP ${response.status}`);
    const bytes = await response.arrayBuffer();
    checkNotAborted(signal);
    const buffer = await ctx.decodeAudioData(bytes);
    checkNotAborted(signal);
    if (!buffer?.length) throw new Error(`Empty piano sample: ${name}`);
    cache.set(name, buffer);
    return buffer;
}

export function createEarSampleInstrument(ctx, { instrument, notes, velocity, signal, destination, volume }) {
    const isPiano = instrument === 'piano';
    const options = {
        destination,
        volume,
        storage: { fetch: url => fetch(url, { signal }) },
        loader: {
            async load(preset, { buffers } = {}) {
                checkNotAborted(signal);
                // Use the original zones so limiting downloads never changes which recording a key uses.
                const names = requiredSamples(preset, notes, velocity);
                const entries = await Promise.all(names.map(async name => {
                    const buffer = isPiano ? await loadPianoBuffer(ctx, name, signal) : buffers?.get(name);
                    if (!buffer?.length) throw new Error(`Missing instrument sample: ${name}`);
                    return [name, buffer];
                }));
                checkNotAborted(signal);
                return new Map(entries);
            }
        }
    };

    return isPiano
        ? SplendidGrandPiano(ctx, { ...options, ...PIANO_OPTIONS })
        : Soundfont(ctx, { ...options, instrument: SOUNDFONT_INSTRUMENTS[instrument], kit: 'MusyngKite' });
}
