import { readFile } from 'node:fs/promises';

// Read the same ordered classic scripts used by the browser so VM tests exercise
// the deployed application rather than a separately maintained file list.
export async function loadStudioSource() {
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    const paths = [...html.matchAll(/<script src="(assets\/studio-[^"\s?]+\.js)(?:\?[^"\s]*)?"><\/script>/g)]
        .map(match => match[1]);
    if (paths.length === 0) throw new Error('No studio scripts found in index.html');
    return (await Promise.all(paths.map(path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')))).join('\n');
}
