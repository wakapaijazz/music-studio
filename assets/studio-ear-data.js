const EAR_INTERVALS = [
    { name: '短2度', semitones: 1 },
    { name: '長2度', semitones: 2 },
    { name: '短3度', semitones: 3 },
    { name: '長3度', semitones: 4 },
    { name: '完全4度', semitones: 5 },
    { name: '増4/減5度', semitones: 6 },
    { name: '完全5度', semitones: 7 },
    { name: '短6度', semitones: 8 },
    { name: '長6度', semitones: 9 },
    { name: '短7度', semitones: 10 },
    { name: '長7度', semitones: 11 },
    { name: 'オクターブ', semitones: 12 }
];

// The deployed ranking API accepts mode IDs with the chords- prefix.
const EAR_INTERVAL_CHALLENGE_MODE = 'chords-intervals';

const EAR_APP_VERSION = 'v1.5.8';
const EAR_AUDIO_RESUME_TIMEOUT_MS = 2000;
const EAR_SAMPLE_LOAD_TIMEOUT_MS = 8000;
const EAR_ROOT_MIN_MIDI = 53;
const EAR_ANSWER_SEQUENCE_MAX_LENGTH = 1024;
const EAR_NEXT_QUESTION_DELAY_MS = 500;
const EAR_RANKING_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxUMgQIlollVP4eLPVJiPQzvcmnRWAmKycRcaIMeW3OEfugBRrmVDfNWNZ0qAtSyND1Mw/exec';
// Jazz chord pools. Difficulty is cumulative through Hard; Super Hard has its own exclusions.
const EAR_ROOT_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const EAR_ENHARMONIC_ROOT_NAMES = {
    1: ["C#", "Db"],
    3: ["D#", "Eb"],
    6: ["F#", "Gb"],
    8: ["G#", "Ab"],
    10: ["A#", "Bb"]
};
const EAR_HALF_DIMINISHED_SYMBOL = String.fromCharCode(0x03A6);
const EAR_CHORDS = [
    // Major: major triads, major seventh chords and major extensions
    { name: 'Major triad', symbol: '', intervals: [0, 4, 7], difficulty: 1 },
    { name: 'Major 7th', symbol: String.fromCharCode(0x25B3) + '7', intervals: [0, 4, 7, 11], difficulty: 1 },
    { name: 'Major 9th', symbol: String.fromCharCode(0x25B3) + '7(9)', intervals: [0, 4, 7, 11, 14], difficulty: 3 },
    { name: 'Major 6/9', symbol: String.fromCharCode(0x25B3) + '(6,9)', intervals: [0, 4, 7, 9, 14], difficulty: 3 },
    { name: 'Major 9th sharp 11', symbol: String.fromCharCode(0x25B3) + '7(9,#11)', intervals: [0, 4, 7, 11, 14, 18], difficulty: 3 },
    { name: 'Major 9th sharp 11 13', symbol: String.fromCharCode(0x25B3) + '7(9,#11,13)', intervals: [0, 4, 7, 11, 14, 18, 21], difficulty: 4 },
    { name: 'Major 7th sharp 5 9th', symbol: String.fromCharCode(0x25B3) + '7(#5,9)', intervals: [0, 4, 8, 11, 14], difficulty: 4 },

    // Minor: minor triads, minor seventh chords and minor extensions
    { name: 'Minor triad', symbol: '-', intervals: [0, 3, 7], difficulty: 1 },
    { name: 'Minor 7th', symbol: '-7', intervals: [0, 3, 7, 10], difficulty: 1 },
    { name: 'Minor 9th', symbol: '-7(9)', intervals: [0, 3, 7, 10, 14], difficulty: 3 },
    { name: 'Minor 6/9', symbol: '-(6,9)', intervals: [0, 3, 7, 9, 14], difficulty: 4 },
    { name: 'Minor 9th add 11th', symbol: '-7(9,11)', intervals: [0, 3, 7, 10, 14, 17], difficulty: 3 },
    { name: 'Minor Major 7th', symbol: '-' + String.fromCharCode(0x25B3) + '7', intervals: [0, 3, 7, 11], difficulty: 2 },
    { name: 'Minor 6th major 7th', symbol: '-' + String.fromCharCode(0x25B3) + '7(6)', intervals: [0, 3, 7, 9, 11], difficulty: 4 },
    { name: 'Minor Major 9th', symbol: '-' + String.fromCharCode(0x25B3) + '7(9)', intervals: [0, 3, 7, 11, 14], difficulty: 4 },

    // Minor group tail: half-diminished and diminished chords
    { name: 'Half-diminished', symbol: EAR_HALF_DIMINISHED_SYMBOL, intervals: [0, 3, 6, 10], difficulty: 2 },
    { name: 'Diminished 7th', symbol: 'dim7', intervals: [0, 3, 6, 9], difficulty: 2 },
    { name: 'Half-diminished flat 9', symbol: EAR_HALF_DIMINISHED_SYMBOL + '(b9)', intervals: [0, 3, 6, 10, 13], difficulty: 4 },
    { name: 'Half-diminished 9th', symbol: EAR_HALF_DIMINISHED_SYMBOL + '(9)', intervals: [0, 3, 6, 10, 14], difficulty: 4 },
    { name: 'Half-diminished 9th 11th', symbol: EAR_HALF_DIMINISHED_SYMBOL + '(9,11)', intervals: [0, 3, 6, 10, 14, 17], difficulty: 4 },
    { name: 'Diminished 7th with major 7th', symbol: 'dim7(' + String.fromCharCode(0x25B3) + '7)', intervals: [0, 3, 6, 9, 11], difficulty: 4 },
    { name: 'Diminished 7th with 9th', symbol: 'dim7(9)', intervals: [0, 3, 6, 9, 14], difficulty: 4 },

    // Dominant seventh family
    { name: 'Dominant 7th', symbol: '7', intervals: [0, 4, 7, 10], difficulty: 1 },
    { name: 'Dominant 7th flat 9 flat 13', symbol: '7(b9,b13)', intervals: [0, 4, 7, 10, 13, 20], difficulty: 3 },
    { name: 'Dominant 7th flat 9 13', symbol: '7(b9,13)', intervals: [0, 4, 7, 10, 13, 21], difficulty: 3 },
    { name: 'Dominant 7th flat 9 sharp 9 flat 13', symbol: '7(b9,#9,b13)', intervals: [0, 4, 7, 10, 13, 15, 20], difficulty: 4 },
    { name: 'Dominant 7th flat 9 sharp 11 13', symbol: '7(b9,#11,13)', intervals: [0, 4, 7, 10, 13, 18, 21], difficulty: 4 },
    { name: 'Dominant 7th 9 flat 13', symbol: '7(9,b13)', intervals: [0, 4, 7, 10, 14, 20], difficulty: 4 },
    { name: 'Dominant 7th 9 13', symbol: '7(9,13)', intervals: [0, 4, 7, 10, 14, 21], difficulty: 4 },
    { name: 'Dominant 7th 9 sharp 11 13', symbol: '7(9,#11,13)', intervals: [0, 4, 7, 10, 14, 18, 21], difficulty: 4 },
    { name: 'Dominant 7th sus4', symbol: '7sus4', intervals: [0, 5, 7, 10], difficulty: 2 },
    { name: 'Dominant 7th sus4 flat 9', symbol: '7sus4(b9)', intervals: [0, 5, 7, 10, 13], difficulty: 3 },
    { name: 'Dominant 7th sus4 9th', symbol: '7sus4(9)', intervals: [0, 5, 7, 10, 14], difficulty: 3 }
];

const EAR_SUPER_HARD_EXCLUDED_CHORDS = new Set([
    'Major triad', 'Major 7th', 'Minor triad', 'Minor 7th',
    'Minor Major 7th', 'Dominant 7th', 'Dominant 7th sus4',
    'Half-diminished', 'Diminished 7th'
]);

function getEarRootName(rootMidi) {
    const pitchClass = rootMidi % 12;
    const enharmonicNames = EAR_ENHARMONIC_ROOT_NAMES[pitchClass];
    if (!enharmonicNames) return EAR_ROOT_NAMES[pitchClass];
    return enharmonicNames[Math.floor(Math.random() * enharmonicNames.length)];
}

function formatEarChordName(rootName, chord) {
    return rootName + chord.symbol;
}

function getEarChordFamily(chord) {
    if (chord.name.startsWith('Major')) return 'major';
    if (chord.name.startsWith('Minor') || chord.name.startsWith('Half-diminished') || chord.name.startsWith('Diminished')) return 'minor';
    return 'dominant';
}

function getEarChordPool(mode) {
    if (mode === 'chords-beginner') {
        return EAR_CHORDS.filter(chord => chord.name === 'Major triad' || chord.name === 'Minor triad');
    }
    const level = mode.replace(/^chords-/, '');
    const maximumDifficulty = { easy: 1, medium: 2, hard: 3, 'super-hard': 4 }[level] || 1;
    const eligibleChords = EAR_CHORDS.filter(chord => chord.difficulty <= maximumDifficulty);
    return mode === 'chords-super-hard'
        ? eligibleChords.filter(chord => !EAR_SUPER_HARD_EXCLUDED_CHORDS.has(chord.name))
        : eligibleChords;
}

function getEarChallengeMidiNotes(mode) {
    const intervals = mode === EAR_INTERVAL_CHALLENGE_MODE
        ? [0, ...EAR_INTERVALS.map(interval => interval.semitones)]
        : isScaleEarMode(mode) ? new Set(getScaleEarPool(mode).flatMap(scale => scale.intervals))
        : new Set(getEarChordPool(mode).flatMap(chord => chord.intervals));
    const notes = new Set();
    for (let root = EAR_ROOT_MIN_MIDI; root < EAR_ROOT_MIN_MIDI + 12; root++) {
        for (const interval of intervals) notes.add(root + interval);
    }
    return [...notes];
}

const EAR_ABSOLUTE_NOTE_NAMES = ['C', 'C#/Db', 'D', 'D#/Eb', 'E', 'F', 'F#/Gb', 'G', 'G#/Ab', 'A', 'A#/Bb', 'B'];
const EAR_ABSOLUTE_MIN_MIDI = 48; // C3
const EAR_ABSOLUTE_MAX_MIDI = 72; // C5
const EAR_SEQUENCE_SEPARATOR = ' ' + String.fromCharCode(0x2192) + ' ';

// Display order is shared across cumulative courses. Intervals include the closing octave.
const EAR_SCALES = [
    { name: 'Major Scale', intervals: [0, 2, 4, 5, 7, 9, 11, 12], level: 0 },
    { name: 'Major Pentatonic', intervals: [0, 2, 4, 7, 9, 12], level: 2 },
    { name: 'Lydian', intervals: [0, 2, 4, 6, 7, 9, 11, 12], level: 2 },
    { name: 'Lydian Dominant', intervals: [0, 2, 4, 6, 7, 9, 10, 12], level: 3 },
    { name: 'Lydian Augmented', intervals: [0, 2, 4, 6, 8, 9, 11, 12], level: 4 },
    { name: 'Mixolydian', intervals: [0, 2, 4, 5, 7, 9, 10, 12], level: 2 },
    { name: 'Natural Minor', intervals: [0, 2, 3, 5, 7, 8, 10, 12], level: 0 },
    { name: 'Harmonic Minor', intervals: [0, 2, 3, 5, 7, 8, 11, 12], level: 1 },
    { name: 'Melodic Minor', intervals: [0, 2, 3, 5, 7, 9, 11, 12], level: 1 },
    { name: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10, 12], level: 2 },
    { name: 'Phrygian', intervals: [0, 1, 3, 5, 7, 8, 10, 12], level: 4 },
    { name: 'Phrygian Dominant', intervals: [0, 1, 4, 5, 7, 8, 10, 12], level: 4 },
    { name: 'Locrian', intervals: [0, 1, 3, 5, 6, 8, 10, 12], level: 4 },
    { name: 'Locrian ♮2', intervals: [0, 2, 3, 5, 6, 8, 10, 12], level: 3 },
    { name: 'Altered', intervals: [0, 1, 3, 4, 6, 8, 10, 12], level: 2 },
    { name: 'Whole Tone', intervals: [0, 2, 4, 6, 8, 10, 12], level: 1 },
    { name: 'H–W Symmetric Diminished', intervals: [0, 1, 3, 4, 6, 7, 9, 10, 12], level: 3 },
    { name: 'W–H Symmetric Diminished', intervals: [0, 2, 3, 5, 6, 8, 9, 11, 12], level: 4 },
    { name: 'Messiaen Mode 3', intervals: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12], level: 4 },
    { name: 'Messiaen Mode 4', intervals: [0, 1, 2, 5, 6, 7, 8, 11, 12], level: 4 }
];

function getScaleEarPool(mode) {
    const level = { 'scales-beginner': 0, 'scales-easy': 1, 'scales-medium': 2, 'scales-hard': 3, 'scales-super-hard': 4 }[mode] ?? -1;
    return EAR_SCALES.filter(scale => scale.level <= level);
}

const absoluteEarCandidates = new Map();
function getAbsoluteEarCandidates(count = 3) {
    count = Math.max(3, Math.min(6, parseInt(count, 10) || 3));
    if (absoluteEarCandidates.has(count)) return absoluteEarCandidates.get(count);
    const candidates = [];
    const selected = [];
    function collect(start, pitchClasses) {
        if (selected.length === count) {
            candidates.push(selected.slice());
            return;
        }
        for (let midi = start; midi <= EAR_ABSOLUTE_MAX_MIDI; midi++) {
            const pitchClass = 1 << (midi % 12);
            if (pitchClasses & pitchClass) continue;
            selected.push(midi);
            collect(midi + 1, pitchClasses | pitchClass);
            selected.pop();
        }
    }
    collect(EAR_ABSOLUTE_MIN_MIDI, 0);
    absoluteEarCandidates.set(count, candidates);
    return candidates;
}

function earQuestionSoundKey(question) {
    const notes = question.notes.slice();
    if (question.mode !== EAR_INTERVAL_CHALLENGE_MODE && !isScaleEarMode(question.mode)) notes.sort((a, b) => a - b);
    return notes.join(',');
}

function isEarJazzTriad(question) {
    return !!question && question.mode.startsWith('chords-') &&
        question.mode !== EAR_INTERVAL_CHALLENGE_MODE && question.notes.length === 3;
}

function isEligibleEarQuestion(question, previous) {
    if (!previous) return true;
    if (earQuestionSoundKey(question) === earQuestionSoundKey(previous)) return false;
    const limitTriads = ['chords-medium', 'chords-hard', 'chords-super-hard'].includes(question.mode);
    return !(limitTriads && isEarJazzTriad(previous) && isEarJazzTriad(question));
}

function chooseEarQuestion(mode, previous) {
    if (isAbsoluteEarMode(mode)) {
        const count = parseInt(mode.split('-').pop(), 10);
        const candidates = getAbsoluteEarCandidates(count);
        const previousKey = previous && previous.notes.length === count ? earQuestionSoundKey(previous) : null;
        const excluded = previousKey === null ? -1 : candidates.findIndex(notes => notes.join(',') === previousKey);
        const eligibleCount = candidates.length - (excluded < 0 ? 0 : 1);
        if (!eligibleCount) return null;
        let index = Math.floor(Math.random() * eligibleCount);
        if (excluded >= 0 && index >= excluded) index++;
        return { mode, notes: candidates[index].slice() };
    }
    const candidates = [];
    const add = question => {
        if (isEligibleEarQuestion(question, previous)) candidates.push(question);
    };
    const pool = isScaleEarMode(mode) ? getScaleEarPool(mode) : mode === EAR_INTERVAL_CHALLENGE_MODE ? EAR_INTERVALS : getEarChordPool(mode);
    for (let rootMidi = EAR_ROOT_MIN_MIDI; rootMidi < EAR_ROOT_MIN_MIDI + 12; rootMidi++) {
        for (const target of pool) {
            const notes = mode === EAR_INTERVAL_CHALLENGE_MODE
                ? [rootMidi, rootMidi + target.semitones]
                : target.intervals.map(interval => rootMidi + interval);
            add({ mode, rootMidi, target, notes });
        }
    }
    return candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : null;
}

// Kept across course resets and tab changes: the last presented exercise still counts.
let previousEarQuestion = null;
let earState = {
    total: 0,
    correct: 0,
    streak: 0,
    currentQuestion: null,
    answered: false,
    audioReady: false,
    absoluteAnswer: [],
    currentPlaybackInstrument: '',
    currentPlaybackSynth: false
};

// Keep saved mode IDs and their ranking element suffixes together.
const EAR_RANKING_MODES = [
    { id: 'chords-beginner', suffix: 'beginner' },
    { id: 'chords-easy', suffix: 'easy' },
    { id: 'chords-medium', suffix: 'medium' },
    { id: 'chords-hard', suffix: 'hard' },
    { id: 'chords-super-hard', suffix: 'super-hard' },
    { id: EAR_INTERVAL_CHALLENGE_MODE, suffix: 'intervals' },
    ...['beginner', 'easy', 'medium', 'hard', 'super-hard'].map(level => ({ id: 'chords-scales-' + level, suffix: 'scales-' + level }))
];
const EAR_CHALLENGE_MODES = EAR_RANKING_MODES.map(mode => mode.id).filter(id => !id.startsWith('chords-scales-'));
function getEarRankingModeId(mode) {
    return isScaleEarMode(mode) ? 'chords-' + mode : mode;
}
let earChallengeState = {
    active: false,
    starting: false,
    completed: false,
    mode: '',
    startedAt: 0,
    deadline: 0,
    correct: 0,
    attempts: 0,
    combo: 0,
    bonusSeconds: 0,
    elapsedMs: 0,
    submitted: false,
    history: [],
    instrumentId: 'piano',
    synthFallback: false,
    reviewFilter: 'all'
};
