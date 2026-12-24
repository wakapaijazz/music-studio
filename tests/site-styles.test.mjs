import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('the site serves the styles needed for tabs and responsive layouts locally', async () => {
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    const css = await readFile(new URL('../assets/site.css', import.meta.url), 'utf8');
    assert.match(html, /<link rel="stylesheet" href="assets\/site\.css(?:\?[^\"]+)?">/);
    assert.match(html, /<link rel="stylesheet" href="assets\/studio\.css(?:\?[^\"]+)?">/);
    assert.doesNotMatch(html, /<script[^>]+cdn\.tailwindcss\.com/);
    for (const rule of ['.hidden{display:none}', '.grid{display:grid}', '.sm\\:grid-cols-2', '.md\\:grid-cols-3', '.bg-emerald-950', '.text-sky-300']) {
        assert.ok(css.includes(rule), `missing ${rule}`);
    }
});
