import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { URL } from 'node:url';

const racine = new URL('../', import.meta.url);
const lire = f => fs.readFileSync(new URL(f, racine), 'utf8');
const existe = f => fs.existsSync(new URL(f, racine));
const html = lire('index.html');

test('accueil : chaque page et chaque fichier cités existent', () => {
    const cites = [...html.matchAll(/(?:href|src)="([^"#][^"]*)"/gu)].map(m => m[1]).filter(u => !u.startsWith('https:'));
    assert.ok(cites.length > 25);
    for (const u of cites) {
        const f = u.split('?')[0];
        assert.ok(existe(f.endsWith('/') ? f + 'index.html' : f), u);
    }
});

test('accueil : toutes les rubriques et les cinq personnages restent accessibles', () => {
    for (const page of ['groupe', 'videos', 'tableau', 'regles', 'cartes', 'pnjs', 'enquetes', 'doodle']) {
        assert.match(html, new RegExp(`href="${page}\\.html"`, 'u'), page);
    }
    assert.match(html, /href="app\/"/u);
    for (const [nom, taille] of [['caelel', '2'], ['bhelgi', '1.3'], ['elysia', '1.7'], ['wren', '0.9'], ['hellaya', '2']]) {
        assert.match(html, new RegExp(`char=${nom}" style="--m:${taille}"`, 'u'), nom);
    }
});

test('accueil : plus de Three.js, et aucun script en ligne', () => {
    assert.doesNotMatch(html, /three|jsdelivr|importmap/u);
    assert.match(html, /script-src 'self';/u);
    assert.doesNotMatch(lire('sw.js'), /three@|hero3d/u);
});

test('accueil : la ville peinte est affichée, la dessinée reste en réserve', () => {
    assert.match(lire('js/accueil/index.js'), /const VILLE = 'peinte';/u);
    assert.match(lire('js/accueil/ville-dessinee.js'), /export function creerVille/u);
    assert.doesNotMatch(lire('sw.js'), /'\.\/js\/accueil\/ville-dessinee\.js'|'\.\/img\/accueil\//u);
});
