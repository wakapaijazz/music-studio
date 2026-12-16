import { loadStudioSource } from './studio-source.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = await loadStudioSource();

class Element {
    children = [];
    classList = { add() {} };
    style = { setProperty() {} };
    textContent = '';
    set innerHTML(value) { this.children = []; }
    setAttribute() {}
    appendChild(child) { this.children.push(child); }
    append(...children) { this.children.push(...children); }
    getContext() { return null; }
}

test('Beginner rankings remain separate from Easy in both periods', () => {
    const elements = new Map();
    const document = {
        createElement: () => new Element(),
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, new Element());
            return elements.get(id);
        }
    };
    const now = new Date().toISOString();
    const entries = [
        { name: 'BEGINNER PLAYER', mode: 'chords-beginner', scoreV2: 10, correct: 1, createdAt: now },
        { name: 'EASY PLAYER', mode: 'chords-easy', scoreV2: 20, correct: 2, createdAt: now }
    ];
    runInNewContext(`${script}\nrenderEarRankings(entries)`, { window: {}, document, entries });
    for (const period of ['week', 'month']) {
        const beginner = elements.get(`ear-ranking-${period}-beginner`);
        const easy = elements.get(`ear-ranking-${period}-easy`);
        assert.equal(beginner.children[1].children[1].textContent, 'BEGINNER PLAYER');
        assert.equal(easy.children[1].children[1].textContent, 'EASY PLAYER');
    }
});

test('every saved ranking mode has its own display in both periods', async () => {
    const modes = [
        ['chords-beginner', 'beginner'], ['chords-easy', 'easy'],
        ['chords-medium', 'medium'], ['chords-hard', 'hard'],
        ['chords-super-hard', 'super-hard'], ['chords-intervals', 'intervals']
    ];
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    const elements = new Map();
    const document = {
        createElement: () => new Element(),
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, new Element());
            return elements.get(id);
        }
    };
    const now = new Date().toISOString();
    const entries = modes.map(([mode], index) => ({
        name: `PLAYER ${index}`, mode, scoreV2: 10, correct: 1, createdAt: now
    }));
    runInNewContext(`${script}\nrenderEarRankings(entries)`, { window: {}, document, entries });
    for (const period of ['week', 'month']) {
        modes.forEach(([, suffix], index) => {
            const id = `ear-ranking-${period}-${suffix}`;
            assert.ok(html.includes(`id="${id}"`), `missing ${id} in HTML`);
            assert.equal(elements.get(id).children[1].children[1].textContent, `PLAYER ${index}`);
        });
    }
});
