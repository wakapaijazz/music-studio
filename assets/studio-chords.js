const KEYBOARD_BASE_MIN_MIDI = 48; // C3
const KEYBOARD_BASE_MAX_MIDI = 72; // C5
let isKeyboardFitMode = false;

function isBlackPianoKey(midi) {
    return [1, 3, 6, 8, 10].includes(midi % 12);
}

function getKeyboardRange(activeMidis) {
    const validMidis = activeMidis.filter(Number.isFinite);
    const minActive = validMidis.length ? Math.min(...validMidis) : KEYBOARD_BASE_MIN_MIDI;
    const maxActive = validMidis.length ? Math.max(...validMidis) : KEYBOARD_BASE_MAX_MIDI;
    const min = Math.max(24, Math.min(KEYBOARD_BASE_MIN_MIDI, minActive - 2));
    const max = Math.min(96, Math.max(KEYBOARD_BASE_MAX_MIDI, maxActive + 2));
    return { min: min - Number(isBlackPianoKey(min)), max: max + Number(isBlackPianoKey(max)) };
}

function toggleKeyboardFit() {
    isKeyboardFitMode = !isKeyboardFitMode;
    const btn = document.getElementById('kb-fit-btn');
    btn.textContent = isKeyboardFitMode ? '↕️ 標準表示に戻す' : '🔍 全体フィット表示';
    renderChord();
}

const VOICING_DATABASE = {
    'maj7': {
        'rootlessA': { intervals: [4, 7, 11, 14], degrees: ['3rd', '5th', '7th', '9th'], desc: '【Rootless A】 3度から積み上げる定番のメジャー7thヴォイシング。9thを含み洗練されたサウンディング。' },
        'rootlessB': { intervals: [11, 14, 16, 19], degrees: ['7th', '9th', '3rd', '5th'], desc: '【Rootless B】 7度から積み上げるヴォイシング。Rootless Aと交互にスムーズにコード展開が可能です。' },
        'drop2': { intervals: [0, 7, 11, 16], degrees: ['Root', '5th', '7th', '3rd (Drop2)'], desc: '【Drop 2】 上から2番目の構成音を1オクターブ下げた、ギターやソロピアノの伴奏で多用される密度の高い響き。' },
        'ust': { intervals: [0, 4, 7, 14, 18, 21], degrees: ['Root', '3rd', '5th', 'D Triad (Upper)'], desc: '【Upper Structure】 D Majorトライアードを載せたリッチなモダン・テンション感。' }
    },
    'm7': {
        'rootlessA': { intervals: [3, 7, 10, 14], degrees: ['♭3rd', '5th', '♭7th', '9th'], desc: '【Rootless A】 マイナー7thの左手ヴォイシング基本形。II-V進行のII部分でスムーズに機能します。' },
        'rootlessB': { intervals: [10, 14, 15, 19], degrees: ['♭7th', '9th', '♭3rd', '5th'], desc: '【Rootless B】 7度をボトムに置いたマイナー7thヴォイシング。' },
        'drop2': { intervals: [0, 7, 10, 15], degrees: ['Root', '5th', '♭7th', '♭3rd'], desc: '【Drop 2】 トニックマイナーやサブドミナントマイナーで力強く響く配置。' },
        'ust': { intervals: [0, 3, 7, 14, 17, 21], degrees: ['Root', '♭3rd', '5th', 'F Triad (Upper)'], desc: '【Upper Structure】 11thや13thを含む透明感のあるUpper展開。' }
    },
    '7': {
        'rootlessA': { intervals: [4, 10, 14, 21], degrees: ['3rd', '♭7th', '9th', '13th'], desc: '【Rootless A】 ジャズドミナント7thの王道。3度と♭7度のトライトーンが和音の骨格を成します。' },
        'rootlessB': { intervals: [10, 16, 21, 26], degrees: ['♭7th', '3rd', '13th', '9th'], desc: '【Rootless B】 ♭7度をボトムに置くことで、スムーズにトニック和音へ解決できます。' },
        'drop2': { intervals: [0, 10, 16, 21], degrees: ['Root', '♭7th', '3rd', '13th'], desc: '【Drop 2】 ビバップ時代から現代までよく使われる力強いドミナントヴォイシング。' },
        'ust': { intervals: [0, 4, 10, 15, 21, 25], degrees: ['Root', '3rd', '♭7th', 'A♭ Triad (♭9, ♭13)'], desc: '【UST ♭VI】 オルタードテンション（♭9, ♭13）を網羅した緊張感の高いドミナント。' }
    },
    'm7b5': {
        'rootlessA': { intervals: [3, 6, 10, 14], degrees: ['♭3rd', '♭5th', '♭7th', '9th'], desc: 'Half-Diminished: a practical minor II-V voicing with a natural 9th.' },
        'rootlessB': { intervals: [10, 14, 15, 18], degrees: ['♭7th', '9th', '♭3rd', '♭5th'], desc: 'Rootless B: half-diminished voicing with the 9th in the upper structure.' },
        'drop2': { intervals: [0, 6, 10, 15], degrees: ['Root', '♭5th', '♭7th', '♭3rd'], desc: 'Drop 2: a clear voicing that can take an added 9th or 11th.' },
        'ust': { intervals: [0, 3, 6, 10, 17], degrees: ['Root', '♭3rd', '♭5th', '♭7th', '11th'], desc: 'Upper Structure: a half-diminished voicing with the 11th on top.' }
    },
    '7alt': {
        'rootlessA': { intervals: [4, 10, 13, 20], degrees: ['3rd', '♭7th', '♭9th', '♭13th'], desc: '【Altered】 ♭9th, ♭13thを取り入れたジャズ特有の緊張感あふれるサウンド。' },
        'rootlessB': { intervals: [10, 16, 20, 25], degrees: ['♭7th', '3rd', '♭13th', '♯9th'], desc: '【Altered】 ♯9th, ♭13thを強調したブルージーかつモダンな和音。' },
        'drop2': { intervals: [0, 10, 15, 20], degrees: ['Root', '♭7th', '♯9th', '♭13th'], desc: '【Drop 2】 オルタード音をクリアに聴かせるアレンジ。' },
        'ust': { intervals: [0, 4, 10, 15, 18, 22], degrees: ['Root', '3rd', '♭7th', 'E♭ Triad'], desc: '【UST ♭V】 根音から減5度上のMajorトライアードを重ねた洗練されたオルタード。' }
    },
    '13': {
        'rootlessA': { intervals: [4, 10, 14, 21], degrees: ['3rd', '♭7th', '9th', '13th'], desc: '13thを含む豊かで開放的なドミナントサウンド。' },
        'rootlessB': { intervals: [10, 16, 21, 26], degrees: ['♭7th', '3rd', '13th', '9th'], desc: 'トップに9thを配したエレガントな13th和音。' },
        'drop2': { intervals: [0, 10, 16, 21], degrees: ['Root', '♭7th', '3rd', '13th'], desc: 'ビッグバンドのサックスセクション等でも使われる厚みのある13th。' },
        'ust': { intervals: [0, 4, 10, 14, 21], degrees: ['Root', '3rd', '♭7th', '9th', '13th'], desc: 'フルテンションヴォイシング。' }
    },
    '7b9': {
        'rootlessA': { intervals: [4, 10, 13, 21], degrees: ['3rd', '♭7th', '♭9th', '13th'], desc: 'フラット9thを含み、マイナーキーへの解決に最適なドミナント。' },
        'rootlessB': { intervals: [10, 16, 21, 25], degrees: ['♭7th', '3rd', '13th', '♭9th'], desc: 'トップに♭9thを置いてトランスポンダー効果を高めたヴォイシング。' },
        'drop2': { intervals: [0, 10, 15, 21], degrees: ['Root', '♭7th', '♭9th', '13th'], desc: 'クリアに独立した♭9thが引き立つ配置。' },
        'ust': { intervals: [0, 4, 10, 13, 21], degrees: ['Root', '3rd', '♭7th', '♭9th', '13th'], desc: 'ディミニッシュアプローチにも応用できるヴォイシング。' }
    }
};

const M7B5_SHELLS = {
    rootlessA: { intervals: [3, 6, 10], degrees: ['♭3rd', '♭5th', '♭7th'] },
    rootlessB: { intervals: [10, 15, 18], degrees: ['♭7th', '♭3rd', '♭5th'] },
    drop2: { intervals: [0, 6, 10, 15], degrees: ['Root', '♭5th', '♭7th', '♭3rd'] },
    ust: { intervals: [0, 3, 6, 10], degrees: ['Root', '♭3rd', '♭5th', '♭7th'] }
};

const M7B5_DEFAULT_TENSIONS = { rootlessA: '9', rootlessB: '9', drop2: 'none', ust: '11' };
const M7B5_TENSIONS = {
    none: { intervals: [], degrees: [] },
    '9': { intervals: [14], degrees: ['9th'] },
    '11': { intervals: [17], degrees: ['11th'] },
    '9_11': { intervals: [14, 17], degrees: ['9th', '11th'] },
    b9: { intervals: [13], degrees: ['♭9th'] }
};
const CHORD_DEGREE_LETTER_OFFSETS = { 3: 2, 5: 4, 7: 6, 9: 1, 11: 3, 13: 5 };
const NATURAL_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11];
const ROOT_LETTER_INDICES = { C: 0, Db: 1, D: 1, Eb: 2, E: 2, F: 3, Gb: 4, G: 4, Ab: 5, A: 5, Bb: 6, B: 6 };
const NOTE_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

function getChordNoteNameWithOctave(root, interval, degree = '') {
    const midi = 48 + NOTE_OFFSET[root] + interval;
    if (degree === 'Root') return root + (Math.floor(midi / 12) - 1);
    const letterOffset = CHORD_DEGREE_LETTER_OFFSETS[Number(degree.match(/\d+/)?.[0])];
    if (letterOffset === undefined) return getNoteNameWithOctaveFromMidi(midi);
    const rootLetterIndex = ROOT_LETTER_INDICES[root];
    const letterIndex = (rootLetterIndex + letterOffset) % 7;
    const naturalPitch = NATURAL_PITCH_CLASSES[letterIndex];
    const accidental = ((midi % 12 - naturalPitch + 18) % 12) - 6;
    const accidentalText = (accidental < 0 ? '♭' : '♯').repeat(Math.abs(accidental));
    // An accidental can cross the C boundary without changing the spelled octave.
    const octave = (midi - naturalPitch - accidental) / 12 - 1;
    return NOTE_LETTERS[letterIndex] + accidentalText + octave;
}
function getVoicingData(quality, style, tension = 'default') {
    const fallback = VOICING_DATABASE['7']['rootlessA'];
    const base = VOICING_DATABASE[quality] && VOICING_DATABASE[quality][style]
        ? VOICING_DATABASE[quality][style]
        : fallback;
    if (quality !== 'm7b5') return base;

    const shell = M7B5_SHELLS[style] || M7B5_SHELLS.rootlessA;
    const tensionKey = tension === 'default' ? M7B5_DEFAULT_TENSIONS[style] : tension;
    const extension = M7B5_TENSIONS[tensionKey] || M7B5_TENSIONS.none;
    const intervals = shell.intervals.slice();
    const degrees = shell.degrees.slice();
    const index = style === 'rootlessB' ? 1 : intervals.length;
    intervals.splice(index, 0, ...extension.intervals);
    degrees.splice(index, 0, ...extension.degrees);
    return Object.assign({}, base, { intervals, degrees });
}
let currentActiveMidiNotes = [];

function renderChord() {
    const root = document.getElementById('chord-root').value;
    const quality = document.getElementById('chord-quality').value;
    const style = document.getElementById('chord-style').value;
    const tensionControl = document.getElementById('m7b5-tension-control');
    const isM7B5 = quality === 'm7b5';
    if (tensionControl) tensionControl.classList.toggle('hidden', !isM7B5);
    const tension = isM7B5 ? document.getElementById('m7b5-tension').value : 'default';

    let baseMidi = 48 + NOTE_OFFSET[root];
    if (baseMidi < 48) baseMidi += 12;

    const voicingData = getVoicingData(quality, style, tension);

    currentActiveMidiNotes = voicingData.intervals.map(i => baseMidi + i);

    const qualName = document.getElementById('chord-quality').options[document.getElementById('chord-quality').selectedIndex].text;
    document.getElementById('chord-name-display').textContent = `${root} ${qualName}`;

    const noteNames = voicingData.intervals.map((interval, index) => getChordNoteNameWithOctave(root, interval, voicingData.degrees[index]));
    document.getElementById('chord-notes-display').textContent = `構成音 (Notes): ${noteNames.join(' - ')}`;

    document.getElementById('voicing-info').textContent = getVoicingDescription(root, quality, style, voicingData);

    const badgeContainer = document.getElementById('degree-tags');
    badgeContainer.innerHTML = '';
    getDegreeLabels(root, style, voicingData).forEach(deg => {
        const badge = document.createElement('span');
        badge.className = 'px-2 py-0.5 bg-sky-950 text-sky-300 rounded border border-sky-800/60 text-[11px] font-semibold';
        badge.textContent = deg;
        badgeContainer.appendChild(badge);
    });

    renderPianoKeyboard(new Map(currentActiveMidiNotes.map((midi, index) => [midi, noteNames[index]])));
}

function getNoteNameFromMidi(midi) {
    const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
    return names[midi % 12];
}

function getNoteNameWithOctaveFromMidi(midi) {
    return getNoteNameFromMidi(midi) + (Math.floor(midi / 12) - 1);
}

function getUpperStructureNotes(root, intervals) {
    const baseMidi = 48 + NOTE_OFFSET[root];
    return intervals.slice(3).map(interval => getNoteNameFromMidi(baseMidi + interval));
}

function getDegreeLabels(root, style, voicingData) {
    if (style !== 'ust' || !voicingData.degrees.some(degree => degree.includes('Triad'))) {
        return voicingData.degrees;
    }
    const upperNotes = getUpperStructureNotes(root, voicingData.intervals);
    return voicingData.degrees.slice(0, -1).concat('Upper: ' + upperNotes.join(' - '));
}

function getVoicingDescription(root, quality, style, voicingData) {
    if (quality === 'm7b5') {
        const extensions = voicingData.degrees.filter(degree => ['9th', '11th', '♭9th'].includes(degree));
        return voicingData.desc + (extensions.length ? ' Added: ' + extensions.join(' + ') + '.' : ' No added tension.');
    }
    if (style !== 'ust') return voicingData.desc;
    const upperNotes = getUpperStructureNotes(root, voicingData.intervals);
    return 'Upper Structure: ' + upperNotes.join(' - ') + ' is displayed as real notes and follows the selected root.';
}

function renderPianoKeyboard(activeNotes) {
    const container = document.getElementById('piano-keyboard');
    const wrapper = container.parentElement;
    const range = getKeyboardRange([...activeNotes.keys()]);
    const lowLabel = document.getElementById('keyboard-low-label');
    const highLabel = document.getElementById('keyboard-high-label');
    if (lowLabel) lowLabel.textContent = '\uD83D\uDC48 ' + getNoteNameWithOctaveFromMidi(range.min) + ' (\u4F4E\u97F3)';
    if (highLabel) highLabel.textContent = getNoteNameWithOctaveFromMidi(range.max) + ' (\u9AD8\u97F3) \uD83D\uDC49';

    const midis = Array.from({ length: range.max - range.min + 1 }, (_, i) => range.min + i);
    const whiteKeyCount = midis.filter(midi => !isBlackPianoKey(midi)).length;
    container.style.setProperty('--white-key-count', whiteKeyCount);
    container.classList.toggle('is-fit', isKeyboardFitMode);
    const keys = document.createDocumentFragment();
    const activeKeys = [];
    let whiteKeysBefore = 0;
    for (const midi of midis) {
        const isBlack = isBlackPianoKey(midi);
        const name = activeNotes.get(midi) || getNoteNameWithOctaveFromMidi(midi);
        const key = document.createElement('button');
        key.type = 'button';
        key.className = isBlack ? 'piano-key-black' : 'piano-key-white';
        key.dataset.midi = midi;
        key.title = name;
        key.setAttribute('aria-label', name + '\u3092\u518D\u751F');
        if (isBlack) key.style.left = `${100 * whiteKeysBefore / whiteKeyCount}%`;
        else whiteKeysBefore++;

        if (activeNotes.has(midi)) {
            key.classList.add('active');
            const label = document.createElement('span');
            label.className = 'piano-key-label absolute bottom-1 left-0 right-0 text-center text-[9px] sm:text-[10px] font-bold text-white drop-shadow pointer-events-none truncate px-0.5';
            label.textContent = name;
            key.appendChild(label);
            activeKeys.push(key);
        }
        key.onclick = () => playChordNotes([midi], 1.2, 0.3);
        keys.appendChild(key);
    }
    container.replaceChildren(keys);
    wrapper.scrollLeft = 0;
    if (activeKeys.length && wrapper.clientWidth && wrapper.scrollWidth > wrapper.clientWidth) {
        const first = activeKeys[0].getBoundingClientRect();
        const last = activeKeys[activeKeys.length - 1].getBoundingClientRect();
        const center = (first.left + last.right) / 2 - wrapper.getBoundingClientRect().left;
        wrapper.scrollLeft = center - wrapper.clientWidth / 2;
    }
}

async function playChordNotes(notes, duration, volume, spacing = 0) {
    if (!notes.length || currentTabId !== 'chords') return;
    try {
        const ctx = getAudioContext();
        const route = getChordAudioRoute(ctx);
        if (!await ensureAudioContextRunning(ctx) || chordAudioRoute !== route) return;
        const start = ctx.currentTime + 0.02;
        notes.forEach((midi, i) => {
            playRealisticPianoNote(midiToFreq(midi), start + i * spacing, duration, volume, route);
        });
    } catch (error) {
        console.warn('Chord playback failed.', error);
    }
}

function playCurrentChord() {
    playChordNotes(currentActiveMidiNotes, 2.0, 0.25, 0.04);
}
