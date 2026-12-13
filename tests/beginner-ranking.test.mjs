import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const script = html.slice(html.lastIndexOf('<script>') + '<script>'.length, html.lastIndexOf('</script>'));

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
