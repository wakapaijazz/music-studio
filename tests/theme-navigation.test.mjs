import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const themeScript = await readFile(new URL('../assets/studio-theme.js', import.meta.url), 'utf8');
const navigationScript = await readFile(new URL('../assets/studio-navigation.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

function themeEnvironment(initial) {
    const storage = new Map(initial ? [['wakapai-studio-theme', initial]] : []);
    const control = { value: '' };
    const document = { documentElement: { dataset: {} }, getElementById: () => control };
    const localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
    const app = runInNewContext(`${themeScript}\n({ setStudioTheme, readStudioTheme, syncStudioThemeControl })`, { document, localStorage });
    return { app, control, document, storage };
}

test('the theme is restored, changed and saved; invalid values fall back to dark', () => {
    const { app, control, document, storage } = themeEnvironment('forest');
    assert.equal(document.documentElement.dataset.theme, 'forest');
    app.syncStudioThemeControl();
    assert.equal(control.value, 'forest');
    app.setStudioTheme('light');
    assert.equal(document.documentElement.dataset.theme, 'light');
    assert.equal(storage.get('wakapai-studio-theme'), 'light');
    assert.equal(control.value, 'light');
    app.setStudioTheme('unknown');
    assert.equal(document.documentElement.dataset.theme, 'dark');
    assert.equal(themeEnvironment('invalid').document.documentElement.dataset.theme, 'dark');
});

test('theme selection works when browser storage is blocked', () => {
    const document = { documentElement: { dataset: {} }, getElementById: () => null };
    const localStorage = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
    const app = runInNewContext(`${themeScript}\n({ setStudioTheme })`, { document, localStorage });
    assert.equal(document.documentElement.dataset.theme, 'dark');
    app.setStudioTheme('navy');
    assert.equal(document.documentElement.dataset.theme, 'navy');
});

test('Beginner is the initial course and the home link returns to the first tab', () => {
    assert.match(html, /<option value="chords-beginner" selected>/);
    let prevented = false, scroll = null;
    const app = runInNewContext(`${navigationScript}\ncurrentTabId = 'chords';\nlet selected = '';\nswitchTab = id => { selected = id; };\n({ goToStudioTop, getSelected: () => selected })`, {
        window: { scrollTo: options => { scroll = options; } }
    });
    app.goToStudioTop({ button: 0, preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(app.getSelected(), 'eartrain');
    assert.equal(scroll.top, 0);
});
