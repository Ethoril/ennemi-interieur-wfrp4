import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { IMAGE_CACHE_NAME, clearPrivateImages, createImageDiskCache } from '../js/data/image-disk-cache.js';
import { createPublicImagesRepository } from '../js/data/images-repository.js';
import { createPublicSessionComposition } from '../js/mobile/public-composition.js';

const Blob = globalThis.Blob;
const settle = () => new Promise(resolve => { globalThis.setTimeout(resolve, 10); });
function fakeCaches() {
    const entries = new Map();
    const cache = {
        async match(url) { return entries.get(url)?.clone(); },
        async put(url, response) { entries.delete(url); entries.set(url, response); },
        async keys() { return [...entries.keys()].map(url => ({ url })); },
        async delete(request) { return entries.delete(request.url ?? request); },
    };
    return { entries, async open(name) { assert.equal(name, IMAGE_CACHE_NAME); return cache; } };
}
const image = (text = 'x') => new Blob([text], { type: 'image/webp' });

test('une image déjà vue revient de l’appareil, même après réouverture de l’app', async () => {
    const cachesRef = fakeCaches();
    let downloads = 0;
    const open = () => createPublicImagesRepository({
        storage: {}, storageSdk: { ref: (_s, path) => ({ path }), getBlob: async () => { downloads += 1; return image('portrait'); } },
        diskCache: createImageDiskCache({ scope: 'public', cachesRef }),
        createObjectUrl: blob => { assert.equal(blob.type, 'image/webp'); return 'blob:x'; }, revokeObjectUrl() {},
    });
    const first = open();
    (await first.loadObjectUrl('portraits/a/1.webp')).release();
    await settle();
    first.close();
    await open().loadObjectUrl('portraits/a/1.webp');
    assert.equal(downloads, 1);
});

test('un compte ne reçoit jamais l’image gardée pour un autre', async () => {
    const cachesRef = fakeCaches();
    await createImageDiskCache({ scope: 'enq-u1', cachesRef }).load('documents/d/f/1', async () => image());
    await settle();
    let downloads = 0;
    await createImageDiskCache({ scope: 'enq-u2', cachesRef }).load('documents/d/f/1', async () => { downloads += 1; return image(); });
    assert.equal(downloads, 1);
});

test('un stockage muet ne bloque ni l’image ni l’erreur réseau ni la déconnexion', { timeout: 5000 }, async () => {
    const cachesRef = { open: () => new Promise(() => {}) };
    const make = () => createImageDiskCache({ scope: 'public', cachesRef, readDelayMs: 5 });
    assert.equal((await make().load('portraits/a/1.webp', async () => image())).size, 1);
    await assert.rejects(make().load('portraits/a/1.webp', async () => { throw new Error('réseau'); }), /réseau/u);
    await clearPrivateImages({ cachesRef });
});

test('un stockage en erreur laisse passer le réseau ; ni PDF ni très gros fichier gardés', async () => {
    const broken = createImageDiskCache({ scope: 'public', cachesRef: { open: async () => { throw new Error('refus'); } } });
    assert.equal((await broken.load('portraits/a/1.webp', async () => image())).size, 1);
    const cachesRef = fakeCaches(), cache = createImageDiskCache({ scope: 'enq-u', cachesRef });
    await cache.load('documents/d/pdf/1', async () => new Blob(['p'], { type: 'application/pdf' }));
    await cache.load('documents/d/big/1', async () => new Blob([new Uint8Array(4 * 1024 * 1024 + 1)], { type: 'image/jpeg' }));
    await settle();
    assert.equal(cachesRef.entries.size, 0);
});

test('la déconnexion efface les images du compte, garde les portraits publics et annule les écritures en cours', async () => {
    const cachesRef = fakeCaches();
    await createImageDiskCache({ scope: 'public', cachesRef }).load('portraits/a/1.webp', async () => image());
    const mj = createImageDiskCache({ scope: 'mj', cachesRef });
    await mj.load('portraits/secret/1.webp', async () => image());
    await settle();
    let finish;
    const pending = mj.load('portraits/secret/2.webp', () => new Promise(resolve => { finish = () => resolve(image()); }));
    await settle();
    await clearPrivateImages({ cachesRef });
    finish(); await pending; await settle();
    assert.deepEqual([...cachesRef.entries.keys()], ['https://images.invalid/public/portraits/a/1.webp']);
});

test('la réserve reste bornée à 150 images, les plus anciennes partent', async () => {
    const cachesRef = fakeCaches(), cache = createImageDiskCache({ scope: 'public', cachesRef });
    for (let i = 0; i < 153; i++) { await cache.load(`portraits/a/${i}.webp`, async () => image()); await new Promise(globalThis.setImmediate); }
    await settle();
    assert.equal(cachesRef.entries.size, 150);
    assert.equal(cachesRef.entries.has('https://images.invalid/public/portraits/a/0.webp'), false);
});

test('app publique : un portrait redevenu secret est effacé sur liste serveur, jamais sur liste hors ligne', async () => {
    const cachesRef = fakeCaches(), previous = Object.getOwnPropertyDescriptor(globalThis, 'caches');
    Object.defineProperty(globalThis, 'caches', { value: cachesRef, configurable: true });
    try {
        const seed = createImageDiskCache({ scope: 'public', cachesRef });
        for (const id of ['a', 'b']) await seed.load(`portraits/${id}/1.webp`, async () => image());
        await settle();
        let send;
        const idle = { subscribeVisible: () => () => {}, subscribeDiscovered: () => () => {}, setVisiblePnjIds() {} };
        const session = createPublicSessionComposition({ sdk: {}, storageSdk: {}, config: {}, options: { navigatorRef: { onLine: true }, storage: null }, builders: {
            client: async () => ({ storage: {}, close() {} }), relations: () => idle, indices: () => idle, images: () => ({ close() {} }),
            pnjs: () => ({ subscribeVisible(next) { send = next; return () => {}; } }),
        } });
        await session.start();
        const visible = [{ id: 'a', image: { path: 'portraits/a/1.webp' } }];
        send(visible, { fromCache: true }); await settle();
        assert.equal(cachesRef.entries.size, 2);
        send(visible, { fromCache: false }); await settle();
        assert.deepEqual([...cachesRef.entries.keys()], ['https://images.invalid/public/portraits/a/1.webp']);
        assert.equal(session.getState().resources.pnjs.items.length, 1);
        await session.stop();
    } finally {
        if (previous) Object.defineProperty(globalThis, 'caches', previous); else delete globalThis.caches;
    }
});

test('le service worker garde la réserve d’images d’une version à l’autre, sous le même nom', () => {
    const sw = readFileSync(new globalThis.URL('../sw.js', import.meta.url), 'utf8');
    assert.equal(sw.match(/IMAGE_CACHE_NAME = '([^']+)'/u)?.[1], IMAGE_CACHE_NAME);
    const keep = sw.indexOf('if (key === IMAGE_CACHE_NAME) return false;');
    assert.ok(keep > 0 && keep < sw.indexOf('return caches.delete(key)'));
});

test('toutes les déconnexions effacent les images privées', () => {
    const read = path => readFileSync(new globalThis.URL(`../${path}`, import.meta.url), 'utf8');
    for (const path of ['js/auth.js', 'js/mobile/mj-runtime.js']) assert.match(read(path), /await signOut\([^)]*\);\r?\n\s+await clearPrivateImages\(\);/u, path);
    assert.match(read('js/enquetes-runtime.js'), /if\(!user\)\{void clearPrivateImages\(\);/u);
});
