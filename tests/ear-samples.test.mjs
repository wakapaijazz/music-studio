import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { createEarSampleInstrument, getPianoSampleNames } from '../assets/ear-samples.mjs';

const pianoDirectory = new URL('../assets/piano-mp42/', import.meta.url);

test('the local mp42 bank covers the audio test and every exercise pitch', async () => {
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    const script = html.slice(html.lastIndexOf('<script>') + '<script>'.length, html.lastIndexOf('</script>'));
    const { chords, intervals, intervalChallenge, absolute, testVelocity, intervalVelocity, absoluteVelocity } = runInNewContext(`${script}
        ({
            chords: EAR_CHALLENGE_MODES.filter(mode => mode !== EAR_INTERVAL_CHALLENGE_MODE).flatMap(getEarChallengeMidiNotes),
            intervals: Array.from({length: 12}, (_, i) => EAR_ROOT_MIN_MIDI + i)
                .flatMap(root => [root, ...EAR_INTERVALS.map(interval => root + interval.semitones)]),
            intervalChallenge: getEarChallengeMidiNotes(EAR_INTERVAL_CHALLENGE_MODE),
            absolute: Array.from({length: EAR_ABSOLUTE_MAX_MIDI - EAR_ABSOLUTE_MIN_MIDI + 1},
                (_, i) => EAR_ABSOLUTE_MIN_MIDI + i),
            testVelocity: getEarSampleVelocity(0.22),
            intervalVelocity: getEarSampleVelocity(0.3),
            absoluteVelocity: getEarSampleVelocity(0.18)
        })`, { window: {} });
    assert.deepEqual(getPianoSampleNames([69], testVelocity), ['Mp A3']);
    assert.deepEqual([...intervalChallenge], [...new Set(intervals)]);
    const required = new Set([
        ...getPianoSampleNames([69, ...chords], testVelocity),
        ...getPianoSampleNames(intervalChallenge, intervalVelocity),
        ...getPianoSampleNames(absolute, absoluteVelocity)
    ]);
    const files = await readdir(pianoDirectory);
    assert.deepEqual(files.sort(), [...required].map(name => `${name}.m4a`).sort());
    for (const file of files) {
        const bytes = await readFile(new URL(encodeURIComponent(file), pianoDirectory));
        assert.equal(bytes.toString('ascii', 4, 12), 'ftypmp42', file);
    }
});

function testAudioContext(decode = async () => ({ length: 44_100, duration: 1 })) {
    const node = () => ({ gain: { value: 1 }, pan: { value: 0 }, detune: { value: 0 }, connect() {}, disconnect() {} });
    return {
        destination: node(),
        currentTime: 0,
        createGain: node,
        createStereoPanner: node,
        decodeAudioData: decode
    };
}

function createPiano(ctx, notes, controller = new AbortController()) {
    return createEarSampleInstrument(ctx, {
        instrument: 'piano', notes, velocity: 73, signal: controller.signal,
        destination: ctx.destination, volume: 94
    });
}

test('one-note tests fetch one recording and reuse the decoded buffer', async t => {
    const urls = [];
    t.mock.method(globalThis, 'fetch', async url => {
        urls.push(url.href);
        return new Response(await readFile(url));
    });
    const ctx = testAudioContext();
    for (let attempt = 0; attempt < 2; attempt++) {
        const piano = createPiano(ctx, [69]);
        await piano.ready;
        piano.dispose();
    }
    assert.deepEqual(urls, [new URL('Mp%20A3.m4a', pianoDirectory).href]);
});

test('a piano chord is not ready when even one recording fails', async t => {
    for (const failure of ['404', 'decode', 'empty']) {
        await t.test(failure, async t => {
            t.mock.method(globalThis, 'fetch', async url => {
                const broken = url.pathname.endsWith('Mp%20A3.m4a');
                return new Response(Uint8Array.of(broken ? 1 : 0), { status: broken && failure === '404' ? 404 : 200 });
            });
            const ctx = testAudioContext(async bytes => {
                const broken = new Uint8Array(bytes)[0] === 1;
                if (broken && failure === 'decode') throw new DOMException('Decoding failed', 'EncodingError');
                return { length: broken ? 0 : 44_100, duration: 1 };
            });
            const piano = createPiano(ctx, [60, 69, 72]);
            await assert.rejects(piano.ready, /HTTP 404|Decoding failed|Empty piano sample/);
            piano.dispose();
        });
    }
});

test('a cancelled load cannot cache a stale decode', async t => {
    let fetches = 0;
    t.mock.method(globalThis, 'fetch', async () => {
        fetches++;
        return new Response(Uint8Array.of(0));
    });
    const controller = new AbortController();
    const ctx = testAudioContext(async () => {
        if (fetches === 1) controller.abort();
        return { length: 44_100, duration: 1 };
    });
    const cancelled = createPiano(ctx, [69], controller);
    await assert.rejects(cancelled.ready, { name: 'AbortError' });
    cancelled.dispose();
    const retry = createPiano(ctx, [69]);
    await retry.ready;
    retry.dispose();
    assert.equal(fetches, 2);
});
