import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const samplerUrl = 'https://unpkg.com/smplr@0.24.0/dist/index.mjs';
const samplerDigest = 'L6hETtMRtpTtLm3iRTkSfPlP4NL3PHh5LSyw8nf9+3U=';
const upstreamSamples = 'https://raw.githubusercontent.com/smpldsnds/sfzinstruments-splendid-grand-piano/009793ebf849aee57f9a213aeaf8f2d1e2178f4f/samples/';
const vendorDirectory = new URL('../assets/vendor/', import.meta.url);
const pianoDirectory = new URL('../assets/piano-mp42/', import.meta.url);

async function fetchBytes(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
}

async function pcmHash(path) {
    const { stdout } = await exec('ffmpeg', [
        '-v', 'error', '-nostdin', '-i', path, '-map', '0:a:0', '-c:a', 'pcm_s16le', '-f', 'hash', 'pipe:1'
    ]);
    return stdout.trim();
}

async function remux(name, temporaryDirectory) {
    const filename = `${name}.m4a`;
    const encoded = encodeURIComponent(filename);
    const original = join(temporaryDirectory, `${name}.original.m4a`);
    const fixed = join(temporaryDirectory, filename);
    try {
        await writeFile(original, await fetchBytes(new URL(encoded, upstreamSamples)));
        await exec('ffmpeg', [
            '-v', 'error', '-nostdin', '-i', original, '-map', '0:a:0', '-c:a', 'copy',
            '-brand', 'mp42', '-movflags', '+faststart', '-f', 'mp4', fixed
        ]);
        const bytes = await readFile(fixed);
        if (bytes.toString('ascii', 4, 12) !== 'ftypmp42') throw new Error(`Unexpected MP4 brand: ${filename}`);
        if (await pcmHash(original) !== await pcmHash(fixed)) throw new Error(`Audio changed: ${filename}`);
        await writeFile(new URL(encoded, pianoDirectory), bytes);
        return bytes.length;
    } finally {
        for (const path of [original, fixed]) {
            await unlink(path).catch(error => { if (error.code !== 'ENOENT') throw error; });
        }
    }
}

await mkdir(vendorDirectory, { recursive: true });
await mkdir(pianoDirectory, { recursive: true });
const vendor = await fetchBytes(samplerUrl);
if (createHash('sha256').update(vendor).digest('base64') !== samplerDigest) throw new Error('Unexpected smplr bundle');
await writeFile(new URL('smplr-0.24.0.mjs', vendorDirectory), vendor.toString('utf8').replace(/\/\/# sourceMappingURL=.*\s*$/, ''));

const { getPianoSampleNames } = await import('../assets/ear-samples.mjs');
const midiRange = (min, max) => Array.from({ length: max - min + 1 }, (_, i) => min + i);
const names = [...new Set([
    ...getPianoSampleNames(midiRange(48, 72), 60), // Absolute-note courses
    ...getPianoSampleNames(midiRange(53, 85), 73), // Chord courses and the A4 test
    ...getPianoSampleNames(midiRange(53, 76), 100) // Interval course
])].sort();

const temporaryDirectory = await mkdtemp(join(tmpdir(), 'music-studio-piano-'));
let totalBytes = 0;
try {
    for (let i = 0; i < names.length; i += 4) {
        const batch = await Promise.allSettled(names.slice(i, i + 4).map(name => remux(name, temporaryDirectory)));
        for (const entry of batch) {
            if (entry.status === 'rejected') throw entry.reason;
            totalBytes += entry.value;
        }
    }
} finally {
    await rmdir(temporaryDirectory);
}
console.log(`Prepared ${names.length} mp42 recordings (${totalBytes} bytes); decoded PCM matches the originals.`);
