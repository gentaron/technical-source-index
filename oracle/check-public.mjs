import { lstat, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = new URL('./public/', import.meta.url);
assert.ok((await lstat(root)).isDirectory(), 'oracle/public must be a real directory');
const files = await readdir(root, { withFileTypes: true });
assert.deepEqual(files.map((file) => file.name).sort(), ['app.js', 'cases.js', 'field-notes.html', 'index.html', 'style.css']);
for (const file of files) assert.ok(file.isFile(), `Refusing non-file public entry: ${file.name}`);
