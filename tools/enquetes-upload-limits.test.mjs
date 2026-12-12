// Une photo de téléphone de plus de 10 Mo doit passer : elle est réduite avant l'envoi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkSource, checkReduced } from '../js/enquetes-upload-limits.js';

const Mo = 1024 * 1024;
test('photo de 18 Mo acceptée à la source, refusée seulement si la version réduite dépasse 10 Mo', () => {
    assert.doesNotThrow(() => checkSource({ type: 'image/jpeg', size: 18 * Mo }));
    assert.throws(() => checkSource({ type: 'image/jpeg', size: 60 * Mo }), /50 Mo/);
    assert.throws(() => checkSource({ type: 'image/heic', size: Mo }), /JPEG, PNG ou WebP/);
    assert.throws(() => checkSource({ type: 'application/pdf', size: 11 * Mo }), /10 Mo/);
    assert.doesNotThrow(() => checkReduced({ size: 2 * Mo }));
    assert.throws(() => checkReduced({ size: 11 * Mo }), /10 Mo/);
    assert.throws(() => checkReduced(null));
});
test('le runtime utilise ces contrôles, et plus la limite de 10 Mo sur l’original', () => {
    const src = readFileSync(new globalThis.URL('../js/enquetes-runtime.js', import.meta.url), 'utf8');
    assert.match(src, /checkSource\(file\)/);
    assert.match(src, /checkReduced\(payload\)/);
    assert.doesNotMatch(src, /file\.size>10\*1024\*1024/);
});
