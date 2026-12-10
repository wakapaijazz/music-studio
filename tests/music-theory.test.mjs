import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const script = html.slice(html.lastIndexOf('<script>') + '<script>'.length, html.lastIndexOf('</script>'));
const app = runInNewContext(`${script}\n({ EAR_INTERVALS, VOICING_DATABASE, M7B5_TENSIONS, ROOT_LETTER_INDICES,
    NOTE_OFFSET, getVoicingData, getChordNoteNameWithOctave, getKeyboardRange, isBlackPianoKey })`, { window: {} });

test('interval choices cover one semitone through an octave, including minor sixth', () => {
    assert.deepEqual(Array.from(app.EAR_INTERVALS, interval => interval.semitones), Array.from({ length: 12 }, (_, i) => i + 1));
    assert.match(app.EAR_INTERVALS.find(interval => interval.semitones === 8).name, /短6度/);
});

test('chord note spellings use the written octave at the B/C boundary', () => {
    assert.equal(app.getChordNoteNameWithOctave('A', 15, '♯9th'), 'B♯4');
    assert.equal(app.getChordNoteNameWithOctave('Db', 10, '♭7th'), 'C♭4');
});

function midiForSpelling(name) {
    const [, letter, accidentals, octave] = /^([A-G])([♯♭#b]*)(\d+)$/.exec(name);
    const pitch = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter];
    const alteration = [...accidentals].reduce((sum, sign) => sum + ('#♯'.includes(sign) ? 1 : -1), 0);
    return (Number(octave) + 1) * 12 + pitch + alteration;
}

test('all voicings display the actual MIDI pitches within white-key boundaries', () => {
    for (const root of Object.keys(app.ROOT_LETTER_INDICES)) {
        for (const [quality, voicings] of Object.entries(app.VOICING_DATABASE)) {
            const tensions = quality === 'm7b5' ? ['default', ...Object.keys(app.M7B5_TENSIONS)] : ['default'];
            for (const style of Object.keys(voicings)) {
                for (const tension of tensions) {
                    const data = app.getVoicingData(quality, style, tension);
                    const expected = Array.from(data.intervals, interval => 48 + app.NOTE_OFFSET[root] + interval);
                    const spelled = Array.from(data.intervals, (i, index) => app.getChordNoteNameWithOctave(root, i, data.degrees[index]));
                    const label = `${root} ${quality} ${style} ${tension}`;
                    assert.deepEqual(spelled.map(midiForSpelling), expected, label);
                    const { min, max } = app.getKeyboardRange(expected);
                    assert.ok(min <= Math.min(...expected) && max >= Math.max(...expected), label);
                    assert.ok(!app.isBlackPianoKey(min) && !app.isBlackPianoKey(max), label);
                }
            }
        }
    }
});

test('half-diminished rootless B keeps degree labels aligned with the added tensions', () => {
    const data = app.getVoicingData('m7b5', 'rootlessB', '9_11');
    assert.deepEqual(Array.from(data.intervals), [10, 14, 17, 15, 18]);
    assert.deepEqual(Array.from(data.degrees), ['♭7th', '9th', '11th', '♭3rd', '♭5th']);
});
