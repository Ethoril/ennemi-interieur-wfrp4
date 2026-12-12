// R-1 (refonte joueur) : un seul vocabulaire, en mots simples, pour tous les écrans Enquête.
// Ancien vocabulaire « de greffier » interdit : pièce, verser, dossier, carnet, note rapide, publier,
// contribution, bibliothèque, PNJ, personnage, noter, post-it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parse } from 'acorn';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { flush } from './lib/enquetes-test-dom.mjs';
import { records as seed, pnjs } from './fixtures/enquetes-qa-data.js';

const FORBIDDEN = /(?<![\p{L}])(pi[eè]ces?|vers(?:er|ée?s?)|dossiers?|carnets?|notes? rapides?|publi(?:er|ée?s?)|contributions?|biblioth[eè]ques?|pnj|personnages?|noter|notée?s?|post-its?)(?![\p{L}])/iu;
const SOURCES = ['js/enquetes-workspace.js', 'js/enquetes-board.js', 'js/enquetes-menu.js', 'js/enquetes-libelles.js'];

// Une chaîne est un libellé si elle contient une majuscule, une espace ou une lettre accentuée.
// Les valeurs de données (« piece », « contribution », « dossier ») et les classes CSS (« enq-… ») n'en ont pas.
const looksLikeLabel = value => /[A-ZÀ-Ý\s]|[à-ÿ]/u.test(value) && !/^\s*[a-z0-9_.-]+\s*$/u.test(value);

function literals(file) {
    const ast = parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    const found = [];
    const walk = n => {
        if (!n || typeof n.type !== 'string') return;
        if (n.type === 'Literal' && typeof n.value === 'string') found.push({ value: n.value, line: n.loc.start.line });
        if (n.type === 'TemplateElement') found.push({ value: n.value.cooked ?? '', line: n.loc.start.line });
        for (const [key, child] of Object.entries(n)) {
            if (key === 'loc') continue;
            if (Array.isArray(child)) child.forEach(walk); else if (child && typeof child === 'object') walk(child);
        }
    };
    walk(ast);
    return found;
}

test('R-1 : le module de libellés existe et est figé', async () => {
    const { LIBELLES } = await import('../js/enquetes-libelles.js');
    assert.ok(Object.isFrozen(LIBELLES));
    for (const key of ['enquete', 'enquetes', 'document', 'documents', 'note', 'notes', 'personne', 'personnes', 'relier', 'montrerAuGroupe', 'toutLeGroupe', 'moiSeul', 'secretMj'])
        assert.equal(typeof LIBELLES[key], 'string', key);
});

test('R-1 : aucun libellé du code ne garde l’ancien vocabulaire', () => {
    const offenders = [];
    for (const file of SOURCES.filter(existsSync)) for (const { value, line } of literals(file))
        if (looksLikeLabel(value) && FORBIDDEN.test(value)) offenders.push(`${file}:${line} « ${value} »`);
    assert.deepEqual(offenders, []);
});

// Les textes saisis par les joueurs (données de la fixture) sont retirés avant le contrôle :
// seuls les mots de l'interface sont vérifiés.
const DATA = [...new Set([...seed, ...pnjs].flatMap(r => Object.values(r)).flat().filter(v => typeof v === 'string' && v.length >= 3))]
    .sort((a, b) => b.length - a.length);
const stripData = text => DATA.reduce((acc, value) => acc.split(value).join(' '), text);

function visibleTexts(root) {
    const out = [];
    const walk = n => {
        for (const c of n.children || []) {
            if (c.tagName !== 'text' && c.textContent && !(c.children || []).length) out.push(c.textContent);
            if (c.tagName === 'text' && c.textContent) out.push(c.textContent);
            for (const attr of ['aria-label', 'title']) if (c.getAttribute?.(attr)) out.push(c.getAttribute(attr));
            if (c.placeholder) out.push(c.placeholder);
            walk(c);
        }
    };
    walk(root);
    return out;
}

function check(f, screen) {
    const bad = visibleTexts(f.container).map(stripData).filter(t => FORBIDDEN.test(t));
    assert.deepEqual(bad, [], screen);
}

for (const role of ['joueur', 'mj']) for (const layout of ['mobile', 'desktop']) {
    test(`R-1 : écrans ${role} ${layout} sans ancien vocabulaire`, async () => {
        const list = await fixture({ role, layout, id: null });
        check(list, 'liste');
        for (const b of list.container.querySelectorAll('button').filter(b => b.getAttribute('role') === 'tab')) {
            b.click(); await flush(); check(list, 'onglet ' + b.textContent);
        }
        list.view.unmount();
        for (const id of ['affaire', 'lettre']) {
            const f = await fixture({ role, layout, id }); await flush();
            check(f, id);
            const anchor = f.d.createElement('button'); f.d.append(anchor); f.view.openMenu(anchor); await flush();
            check(f, id + ' menu ⋯');
            assert.equal(FORBIDDEN.test(f.view.menuLabel()), false, 'libellé du menu');
            for (const tab of f.container.querySelectorAll('button').filter(b => b.getAttribute('role') === 'tab')) {
                tab.click(); await flush(); check(f, id + ' onglet ' + tab.textContent);
            }
            f.view.unmount();
        }
    });
}
