// T-02b : tests d'acceptation du moteur SVG du Tableau de liège (js/enquetes-board.js), de son
// branchement dans js/enquetes-workspace.js (mise à jour sur place, cache unique de portraits) et
// du signal de purge dataEpoch de js/enquetes-runtime.js.
// Les tests n'observent que ce que le brief fixe : texte, attributs ARIA, href des <image>, appels
// du client factice. Données fictives et génériques uniquement (00-CONVENTIONS.md § 8).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { setImmediate as tick, setTimeout as sleep } from 'node:timers/promises';
import { URL } from 'node:url';
import { createEnqueteWorkspaceView } from '../js/enquetes-workspace.js';
import { buildLinksIndex } from '../js/enquetes-view-model.js';
import { sanitizeBoardPositions, resolveBoardDisposition, cardsInsideFrame, createBoardFrame, resizeBoardFrame, mostRestrictiveZone } from '../js/enquetes-board-model.js';
import { createDocument, Element, flush } from './lib/enquetes-test-dom.mjs';

// ------------------------------------------------------------------ outils communs
const BOARD_URL = new URL('../js/enquetes-board.js', import.meta.url);
const DEFAULT_MEDALLION = new URL('../img/pnj-default-medaillon.webp', BOARD_URL).href;
const source = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
// Import dynamique : tant que le module n'existe pas, chaque test échoue séparément pour cette raison.
const loadBoard = () => import('../js/enquetes-board.js');
const clone = value => globalThis.structuredClone(value);
// Assertions sur un texte source sans recopier tout le fichier dans le message d'échec.
const present = (text, re, message = String(re)) => assert.ok(re.test(text), 'attendu : ' + message);
const absent = (text, re, message = String(re)) => { const m = text.match(re); assert.ok(!m, `interdit : ${message} (trouvé « ${m?.[0]} »)`); };

async function settle(rounds = 12) { for (let i = 0; i < rounds; i++) { await tick(); await flush(); } }
async function until(predicate, ms = 1500) {
    const end = Date.now() + ms;
    while (Date.now() < end) { if (predicate()) return true; await tick(); await flush(); }
    return predicate();
}

const kids = el => el?.children || [];
function descendants(el) { const out = []; const walk = n => { for (const c of kids(n)) { out.push(c); walk(c); } }; walk(el); return out; }
const tagOf = el => String(el?.tagName || '');
const attr = (el, name) => el?.getAttribute?.(name) ?? null;
const classesOf = el => `${el?.className || ''} ${attr(el, 'class') || ''}`.split(/\s+/u).filter(Boolean);
const textOf = el => [el?.textContent || '', ...kids(el).map(textOf)].join(' ').replace(/\s+/gu, ' ').trim();
const labelOf = el => String(attr(el, 'aria-label') ?? el?.ariaLabel ?? '');
const hrefOf = el => attr(el, 'href') ?? attr(el, 'xlink:href') ?? el?.href ?? null;
const pressedOf = el => attr(el, 'aria-pressed') ?? el?.ariaPressed ?? null;
const idOf = value => (value && typeof value === 'object' ? value.id : value);
function isHidden(el) {
    for (let n = el; n; n = n.parentNode) {
        if (n.hidden === true || attr(n, 'hidden') != null || attr(n, 'display') === 'none' || attr(n, 'visibility') === 'hidden') return true;
        if (classesOf(n).some(c => c === 'hidden' || c === 'is-hidden' || c.endsWith('--hidden'))) return true;
    }
    return false;
}
const isBoardNode = e => (attr(e, 'role') ?? e.role) === 'button'
    && (attr(e, 'tabindex') === '0' || e.tabIndex === 0) && tagOf(e) !== 'button';
function boardSvg(root) {
    const svgs = descendants(root).filter(e => tagOf(e) === 'svg');
    return svgs.find(s => descendants(s).some(isBoardNode)) || svgs.find(s => descendants(s).some(e => tagOf(e) === 'defs')) || null;
}
const boardNodes = svg => descendants(svg).filter(isBoardNode);
const nodeFor = (svg, text) => boardNodes(svg).find(n => labelOf(n).includes(text)) || null;
const visibleNode = (svg, text) => { const n = nodeFor(svg, text); return n && !isHidden(n) ? n : null; };
const imagesIn = el => descendants(el).filter(e => tagOf(e) === 'image');
function portraitHref(svg, name) {
    const node = svg && nodeFor(svg, name);
    if (!node) return null;
    const hrefs = imagesIn(node).map(hrefOf).filter(Boolean);
    return hrefs.find(h => h !== DEFAULT_MEDALLION) ?? hrefs[0] ?? null;
}
const said = b => [textOf(b), labelOf(b), attr(b, 'title') || ''].map(s => String(s).trim());
const buttonsIn = root => descendants(root).filter(e => tagOf(e) === 'button');
const findButton = (root, test) => buttonsIn(root).find(b => said(b).some(test)) || null;
const exactButton = (root, label) => findButton(root, s => s === label || s.startsWith(label + ' '));
const visibleButton = (root, label) => buttonsIn(root).find(b => said(b).some(s => s.includes(label)) && !isHidden(b)) || null;
const edgesWith = (svg, token) => descendants(svg).filter(e => classesOf(e).includes(token)
    && !['marker', 'defs'].includes(tagOf(e)) && !isHidden(e));
function assertNoStyleAttribute(root) {
    for (const el of [root, ...descendants(root)]) {
        assert.equal(attr(el, 'style'), null, `attribut style interdit sur <${tagOf(el)}>`);
        assert.notEqual(tagOf(el), 'foreignObject', 'foreignObject interdit');
    }
}
function selectNode(d, node) {
    node.focus?.();
    if (d.activeElement !== node) d.activeElement = node;
    node.dispatch('focus');
    node.dispatch('click', { clientX: 10, clientY: 10, detail: 1, button: 0 });
}

// Client factice des tests de portraits (brief, « Tests ») : il compte ses appels objectUrl,
// mémorise les release et rend une URL blob: différente à chaque appel.
function fakeClient({ files = [], portraitMode = 'auto', fileMode = 'auto', saveHook = null } = {}) {
    const objectCalls = [], releases = [], saves = [], reads = [];
    let counter = 0;
    const client = {
        objectCalls, releases, saves, reads,
        signIn() {}, signOut() {}, close() {}, retry() {}, async action() {},
        newId: () => 'new' + (++counter),
        async blob() { return new globalThis.Blob(['x']); },
        async read(action, id) {
            reads.push({ action, id });
            return { items: action === 'files' ? files.filter(f => f.docId === id) : [], id: null };
        },
        async save(command) {
            saves.push(clone(command));
            if (saveHook) await saveHook(clone(command));
            return { id: command.id || 'saved' + saves.length, revision: (command.baseRevision || 0) + 1, zone: command.zone };
        },
        objectUrl(file, options) {
            const call = { file: clone(file), options: options ? clone(options) : options, url: 'blob:test-' + (++counter) };
            objectCalls.push(call);
            const handle = { url: call.url, release: () => releases.push({ id: file?.id, url: call.url }) };
            const portrait = String(file?.id || '').startsWith('pnj:');
            const mode = portrait ? portraitMode : fileMode;
            if (mode === 'fail') return Promise.reject(new Error('Image indisponible'));
            if (mode === 'manual') return new Promise((resolve, reject) => { call.resolve = () => resolve(handle); call.reject = error => reject(error); });
            return Promise.resolve(handle);
        },
        portraitCalls: id => objectCalls.filter(c => c.file?.id === 'pnj:' + id),
        portraitReleases: id => releases.filter(r => r.id === 'pnj:' + id),
        releasesOf: url => releases.filter(r => r.url === url).length,
    };
    return client;
}

// ------------------------------------------------------------------ données génériques
const FILE_F1 = { id: 'f1', docId: 'doc1', contentType: 'image/png', name: 'gazette.png', version: 1, path: 'indices/doc1/f1.png', thumbnailPath: 'indices/doc1/f1-thumb.jpg' };
const FILE_F5 = { id: 'f5', docId: 'doc5', contentType: 'image/png', name: 'plan.png', version: 1, path: 'indices/doc5/f5.png', thumbnailPath: 'indices/doc5/f5-thumb.jpg' };
const link = (id, a, b, role = '', zone = 'commun') => ({ id, type: 'liens', zone, a, b, role, revision: 1, authorUid: zone === 'commun' ? 'gm' : 'u1' });
const piece = (id, titre, extra = {}) => ({ id, type: 'documents', zone: 'commun', titre, categorie: 'Autre', origine: 'piece', files: [], revision: 1, authorUid: 'gm', ...extra });

function boardRecords() {
    return [
        { id: 'e1', type: 'enquetes', zone: 'commun', titre: 'Affaire du Quai', etat: 'Ouverte', ordre: ['doc1', 'doc2', 'doc3', 'doc4'], revision: 1, authorUid: 'gm' },
        piece('doc1', 'Gazette de la Cité', { categorie: 'Rapport', description: 'Un article de gazette', files: ['f1'] }),
        piece('doc2', 'Rapport confidentiel', { zone: 'mj', categorie: 'Lettre' }),
        piece('doc3', 'Croquis du quai', { zone: 'user:u1', categorie: 'Illustration', origine: 'contribution', authorUid: 'u1' }),
        piece('doc4', 'Témoignage du passeur', { categorie: 'Témoignage' }),
        { id: 'n1', type: 'notes', zone: 'user:u1', titre: 'Piste du quai', texte: 'Vérifier les horaires', etiquettes: [], revision: 1, authorUid: 'u1' },
        link('l1', 'e1', 'doc1'), link('l2', 'e1', 'doc2'), link('l3', 'e1', 'doc3'), link('l4', 'e1', 'doc4'),
        link('l5', 'e1', 'p1', 'Suspect'), link('l6', 'e1', 'p2', 'Témoin'), link('l7', 'e1', 'n1', '', 'user:u1'),
        { id: 'r1', type: 'relations', zone: 'commun', a: 'doc1', b: 'doc2', nature: 'Appuie', texte: '', revision: 1, authorUid: 'gm' },
        { id: 'r2', type: 'relations', zone: 'commun', a: 'doc2', b: 'doc3', nature: 'Contredit', texte: '', revision: 1, authorUid: 'gm' },
        { id: 'r3', type: 'relations', zone: 'commun', a: 'doc3', b: 'doc4', nature: 'Complète', texte: '', revision: 1, authorUid: 'gm' },
        { id: 'r4', type: 'relations', zone: 'commun', a: 'doc4', b: 'doc1', nature: 'Renvoie à', texte: '', revision: 1, authorUid: 'gm' },
    ];
}
function boardPnjs() {
    return [
        { id: 'p1', type: 'pnjs', zone: 'commun', nom: 'Marchand Suspect', statut: 'Neutre' },
        { id: 'p2', type: 'pnjs', zone: 'commun', nom: 'Témoin Discret', statut: 'Allié' },
    ];
}
// Le cache de portraits appartient au workspace et son interface n'est fixée que par attach(imagePath, element).
// Les tests directs du moteur n'utilisent donc que des PNJ sans imagePath, avec un substitut permissif.
function permissiveCache() {
    const calls = [];
    const cache = new Proxy({}, { get: (_, prop) => (prop === 'then' || typeof prop === 'symbol' ? undefined : (...args) => { calls.push([prop, args]); return undefined; }) });
    return { cache, calls };
}
const initialsOf = value => String(value || '').trim().split(/\s+/u).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';

async function mountBoard({ layout = 'desktop', records = boardRecords(), pnjs = boardPnjs(), fileMode = 'auto', resolvePortrait = null, d3Api = null, saveHook = null } = {}) {
    const { createEnqueteBoard } = await loadBoard();
    const d = createDocument(), container = new Element(d, 'div');
    d.append(container);
    const client = fakeClient({ files: [FILE_F1, FILE_F5], fileMode, saveHook });
    const readFilesCalls = [];
    const readFiles = doc => { readFilesCalls.push(doc?.id); return Promise.resolve({ items: [FILE_F1, FILE_F5].filter(f => f.docId === doc?.id), id: null }); };
    const opened = [], statuses = [], errors = [], portraitRequests = [];
    const { cache } = permissiveCache();
    const enquete = records.find(r => r.id === 'e1');
    const board = await createEnqueteBoard({
        container, documentRef: d, enquete, records, pnjs, linksIndex: buildLinksIndex(records), client, readFiles,
        resolvePortrait: resolvePortrait || ((pnj) => { portraitRequests.push(pnj?.id); }),
        portraitCache: cache, initialsOf, layout, d3Api,
        onOpenObject: value => opened.push(value), onStatus: value => statuses.push(value), onError: error => errors.push(error),
    });
    await settle();
    return { d, container, board, client, readFilesCalls, opened, statuses, errors, svg: () => boardSvg(container) };
}

// ------------------------------------------------------------------ banc du workspace
function wsRecords() {
    return [
        { id: 'e1', type: 'enquetes', zone: 'commun', titre: 'Affaire du Quai', etat: 'Ouverte', ordre: ['doc1', 'doc2'], revision: 1, authorUid: 'gm' },
        piece('doc1', 'Gazette de la Cité', { categorie: 'Rapport', description: 'Un article de gazette', files: ['f1'] }),
        piece('doc2', 'Lettre anonyme', { categorie: 'Lettre' }),
        link('l1', 'e1', 'doc1'), link('l2', 'e1', 'doc2'), link('l3', 'e1', 'p1', 'Suspect'), link('l4', 'e1', 'p2', 'Témoin'),
        { id: 'r1', type: 'relations', zone: 'commun', a: 'doc1', b: 'doc2', nature: 'Appuie', texte: '', revision: 1, authorUid: 'gm' },
        { id: 'n1', type: 'notes', zone: 'user:u1', titre: 'Piste du quai', texte: 'Vérifier les horaires', etiquettes: [], revision: 1, authorUid: 'u1' },
        link('l5', 'e1', 'n1', '', 'user:u1'),
        { id: 'n9', type: 'notes', zone: 'user:u1', titre: 'Note sans lien', texte: 'Brouillon', etiquettes: [], revision: 1, authorUid: 'u1' },
    ];
}
const PORTRAIT_PATH = 'portraits/p1/portrait.webp';
function wsPnjs() {
    return [
        { id: 'p1', type: 'pnjs', zone: 'commun', nom: 'Marchand Suspect', statut: 'Neutre', imagePath: PORTRAIT_PATH },
        { id: 'p2', type: 'pnjs', zone: 'commun', nom: 'Témoin Discret', statut: 'Allié' },
    ];
}

async function mountWorkspace({ layout = 'desktop', id = 'e1', portraitMode = 'auto', records = wsRecords(), pnjs = wsPnjs(), withEpoch = true, saveHook = null } = {}) {
    const d = createDocument(), container = new Element(d, 'main');
    d.append(container);
    const client = fakeClient({ files: [FILE_F1, FILE_F5], portraitMode, saveHook });
    const state = { records, pnjs, epoch: 1, session: { uid: 'u1', role: 'joueur', active: true, maintenance: false } };
    let onChange = null;
    // Chaque émission crée un nouvel objet session, comme le mode ?updates de la fixture ; dataEpoch est
    // transmis à la racine et dans la session pour ne pas fixer l'emplacement que choisira le runtime.
    const payload = (over = {}) => {
        const session = 'session' in over ? over.session : { ...state.session, ...(withEpoch ? { dataEpoch: state.epoch } : {}) };
        const value = { authState: session ? 'ready' : (over.authState || 'loading'), session, error: null,
            records: over.records ?? clone(state.records), pnjs: over.pnjs ?? clone(state.pnjs) };
        if (withEpoch) value.dataEpoch = state.epoch;
        return value;
    };
    const emit = (over = {}) => { client.last = payload(over); onChange(client.last); };
    client.getState = () => client.last;
    let counter = 0;
    const runtime = {
        newEnqueteId: () => 'new' + (++counter), saveEnqueteDraft: () => true, readEnqueteDraft: () => null, removeEnqueteDraft: () => {}, listEnqueteDrafts: () => [],
        createEnqueteClient(options) { onChange = options.onChange; globalThis.queueMicrotask(() => emit()); return client; },
    };
    const view = createEnqueteWorkspaceView({ container, id, layout, loadRuntime: async () => runtime, onOpen: () => {}, onOpenPnj: () => {} });
    await view.mount();
    await settle();
    const h = { d, container, view, client, state, emit, svg: () => boardSvg(container) };
    h.update = async (change) => { change(h.state); h.emit(); await settle(); };
    return h;
}
const remote = {
    addPiece: k => state => { state.records.push(piece('doc' + k, 'Pièce versée ' + k), link('lk' + k, 'e1', 'doc' + k)); },
    reviseOtherNote: state => { const note = state.records.find(r => r.id === 'n9'); note.texte += ' +'; note.revision++; },
    reviseDossier: state => { state.records.find(r => r.id === 'e1').revision++; },
};
const THREE_UPDATES = [remote.addPiece(3), remote.reviseOtherNote, remote.reviseDossier];

async function openBoard(h) {
    // R-3 : onglet « Tableau » de l'enquête, sur ordinateur comme sur téléphone.
    const tab = buttonsIn(h.container).find(b => attr(b, 'role') === 'tab' && textOf(b) === 'Tableau');
    assert.ok(tab, 'onglet « Tableau » attendu');
    tab.click();
    assert.ok(await until(() => boardSvg(h.container)), 'le tableau SVG doit être monté');
    await settle();
    return boardSvg(h.container);
}
// Le tableau vit dans le détail (bureau) ou dans le dialogue mobile : on y cherche ses contrôles,
// pour ne pas confondre le filtre « Pièces » avec l'onglet « Pièces 3 » de la liste.
const boardScope = h => descendants(h.container).find(e => classesOf(e).includes('enq-graph-dialog') && e.open)
    || descendants(h.container).find(e => classesOf(e).includes('enq-detail')) || h.container;
const castImage = (h, name) => {
    const card = descendants(h.container).find(e => classesOf(e).includes('enq-item--personne') && textOf(e).includes(name));
    return card ? descendants(card).find(e => tagOf(e) === 'img') || null : null;
};
const lastDisposition = h => h.client.saves.filter(s => s.type === 'dispositions').at(-1);
async function saveDisposition(h) {
    const save = visibleButton(boardScope(h), 'Enregistrer la disposition');
    assert.ok(save, 'bouton « Enregistrer la disposition » attendu');
    const before = h.client.saves.length;
    save.click();
    await settle();
    assert.equal(h.client.saves.length, before + 1, 'un enregistrement de disposition attendu');
    return lastDisposition(h);
}

// =================================================================== § 1 module et contraintes statiques
test('T-02b §1 board module exports createEnqueteBoard and imports nothing from the workspace', async () => {
    const mod = await loadBoard();
    assert.equal(typeof mod.createEnqueteBoard, 'function');
    const text = await source('js/enquetes-board.js');
    absent(text, /enquetes-workspace(?:-bureau)?\.js/u, 'le moteur ne doit rien importer du workspace (options injectées)');
});

test('T-02b §1.1 board source writes no style attribute, no foreignObject and no literal colour', async () => {
    const text = await source('js/enquetes-board.js');
    absent(text, /setAttribute\(\s*['"`]style['"`]/u);
    absent(text, /\.attr\(\s*['"`]style['"`]/u);
    absent(text, /\bstyle=\\?["']/u, 'aucun attribut style= dans du balisage assemblé');
    absent(text, /<style\b/u);
    absent(text, /foreignObject/u);
    absent(text, /['"`]#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?['"`]/u, 'aucune couleur hexadécimale littérale');
    absent(text, /\b(?:rgba?|hsla?)\(/u, 'aucune couleur rgb()/hsl() littérale');
});

test('T-02b §1.1 no title→cover table (DOSSIER_COVERS) in the board or the workspace', async () => {
    for (const path of ['js/enquetes-board.js', 'js/enquetes-workspace.js']) {
        const text = await source(path);
        absent(text, /DOSSIER_COVERS|dossierCoverUrl/u, path);
    }
});

test('T-02b §1.1 default PNJ medallion is resolved with new URL(..., import.meta.url), never a raw relative path', async () => {
    const text = await source('js/enquetes-board.js');
    absent(text, /['"`](?:\.\/)?img\/pnj-default/u, 'chemin relatif brut interdit (la page mobile vit sous /app/)');
    if (text.includes('pnj-default-medaillon')) {
        present(text, /new URL\(\s*['"`]\.\.\/img\/pnj-default-medaillon\.webp['"`]\s*,\s*import\.meta\.url\s*\)/u);
    }
    await readFile(new URL('../img/pnj-default-medaillon.webp', import.meta.url));
});

test('T-02b §2.1 graph.destroy replaces graph.stop in the workspace and the board is wired with the injected helpers', async () => {
    const text = await source('js/enquetes-workspace.js');
    absent(text, /\bgraph\s*\??\.\s*stop\b/u, 'plus aucun appel graph.stop()');
    absent(text, /\bstop\s*\(\s*\)\s*\{\s*graphActive/u, 'l’ancien objet graphe { stop() } ne doit plus exister');
    present(text, /\bgraph\s*\??\.\s*destroy\b/u, 'graph.destroy() attendu');
    present(text, /\bgraph\s*\??\.\s*update\s*\(/u, 'graph.update(...) attendu dans render()');
    present(text, /enquetes-board\.js/u);
    for (const name of ['createEnqueteBoard', 'portraitCache', 'resolvePortrait', 'initialsOf']) {
        present(text, new RegExp('\\b' + name + '\\b', 'u'), name);
    }
});

test('T-02b §1.3 the disposition save goes through sanitizeBoardPositions', async () => {
    const files = { 'js/enquetes-board.js': await source('js/enquetes-board.js'), 'js/enquetes-workspace.js': await source('js/enquetes-workspace.js') };
    const callers = Object.entries(files).filter(([, text]) => /sanitizeBoardPositions\s*\(/u.test(text));
    assert.ok(callers.length, 'sanitizeBoardPositions(...) doit être appelé avant client.save');
    for (const [path, text] of callers) present(text, /import\s*\{[^}]*\bsanitizeBoardPositions\b[^}]*\}\s*from\s*['"]\.\/enquetes-board-model\.js['"]/u, path);
});

test('T-02b §3.2 sw.js precaches the board module', async () => {
    present(await source('sw.js'), /['"]\.\/js\/enquetes-board\.js['"]/u);
});

test('T-02b §3.1 board tokens live on .enq-workspace with parchment overrides; old .enq-graph-node styles are gone', async () => {
    const blocks = text => [...text.replace(/\/\*[^]*?\*\//gu, '').matchAll(/([^{}]+)\{([^{}]*)\}/gu)]
        .map(m => ({ selectors: m[1].split(',').map(s => s.trim().replace(/\s+/gu, ' ').replace(/'/gu, '"')), body: m[2] }));
    const workspace = blocks(await source('css/enquetes-workspace.css'));
    const parchment = blocks(await source('css/theme-parchment.css'));
    const declares = (list, selector, token) => list.some(b => b.selectors.includes(selector) && new RegExp(token + '\\s*:', 'u').test(b.body));
    for (const token of ['--enq-board-bg', '--enq-board-grid', '--enq-board-note-bg', '--enq-board-note-ink']) {
        assert.ok(declares(workspace, '.enq-workspace', token), token + ' sur .enq-workspace');
        assert.ok(declares(parchment, '[data-theme="parchment"] .enq-workspace', token), token + ' en thème parchemin');
    }
    for (const list of [workspace, parchment]) assert.ok(!list.some(b => b.selectors.includes(':root') && /--enq-board-/u.test(b.body)), 'jetons --enq-board-* hors de :root');
    const css = await source('css/enquetes-workspace.css');
    absent(css, /\.enq-graph-node/u, 'les styles .enq-graph-node* sont remplacés par .enq-board-*');
    for (const kind of ['supports', 'opposes', 'completes', 'references', 'link', 'private']) present(css, new RegExp('\\.enq-board-edge--' + kind + '\\b', 'u'), kind);
    present(css, /\.enq-graph\b/u, '.enq-graph reste utilisé');
});

test('T-02b §3.3 one fixture PNJ carries the generic local imagePath', async () => {
    const { pnjs } = await import('./fixtures/enquetes-qa-data.js');
    assert.ok(pnjs.some(p => p.imagePath === '../../img/pnj-default.webp'));
});

// --------------------------------------------------------------- runtime : signal dataEpoch (stubs Firebase)
const STUB_KEY = '__enqT02bStub';
function installRuntimeStubs() {
    if (globalThis[STUB_KEY]) return globalThis[STUB_KEY];
    const listeners = [];
    const stub = {
        auth: { currentUser: null }, authCallback: null, listeners, session: { uid: 'u1', role: 'joueur', active: true, maintenance: false },
        onAuthStateChanged(_, callback) { stub.authCallback = callback; return () => {}; },
        onSnapshot(target, a, b, c) {
            const [next, error] = typeof a === 'function' ? [a, b] : [b, c];
            const entry = { path: target?.path, next, error, active: true };
            listeners.push(entry);
            return () => { entry.active = false; };
        },
        async call(name) { if (name === 'getEnqueteSession') return { ...stub.session }; throw new Error('appel inattendu : ' + name); },
        active: path => [...listeners].reverse().find(l => l.active && l.path === path),
    };
    globalThis[STUB_KEY] = stub;
    const S = `globalThis.${STUB_KEY}`;
    const modules = {
        'firebase-auth.js': `export const onAuthStateChanged=(...a)=>${S}.onAuthStateChanged(...a);`,
        'firebase-firestore.js': `export const collection=(db,path)=>({path}),doc=(db,path)=>({path}),query=c=>c,where=()=>({}),onSnapshot=(...a)=>${S}.onSnapshot(...a),runTransaction=async()=>{throw new Error('stub');},serverTimestamp=()=>null,enableIndexedDbPersistence=async()=>{},terminate=async()=>{},clearIndexedDbPersistence=async()=>{};`,
        'firebase-functions.js': `export const httpsCallable=(f,name)=>async data=>({data:await ${S}.call(name,data)});`,
        'firebase-storage.js': 'export const ref=(s,p)=>({p}),uploadBytesResumable=()=>{throw new Error(\'stub\');},getBlob=async()=>new Blob([\'x\']),deleteObject=async()=>{};',
        './firebase-init.js': `export const auth=${S}.auth,db={},storage={},functions={};export const isDefaultFirestorePersisted=()=>false,markDefaultFirestorePersisted=()=>{};`,
        './auth.js': 'export const loginWithGoogle=()=>{},logout=async()=>{};',
    };
    registerHooks({
        resolve(specifier, context, nextResolve) {
            const name = specifier.startsWith('https://www.gstatic.com/firebasejs/') ? specifier.split('/').pop()
                : context.parentURL?.endsWith('/js/enquetes-runtime.js') && modules[specifier] ? specifier : null;
            if (name && modules[name]) return { url: 'data:text/javascript,' + encodeURIComponent(modules[name]), shortCircuit: true };
            return nextResolve(specifier, context);
        },
    });
    return stub;
}

test('T-02b §1.1 runtime: dataEpoch changes on every stopData (maintenance, refreshSession, retry) and only then', async () => {
    const stub = installRuntimeStubs();
    const { createEnqueteClient } = await import('../js/enquetes-runtime.js');
    const payloads = [];
    const client = createEnqueteClient({ onChange: p => payloads.push(p), onError: () => {}, enablePersistence: false });
    const epochOf = p => p?.dataEpoch ?? p?.session?.dataEpoch;
    const last = () => payloads.at(-1);
    try {
        stub.auth.currentUser = { uid: 'u1' };
        await stub.authCallback(stub.auth.currentUser);
        await settle();
        assert.equal(last()?.session?.uid, 'u1');
        const e0 = epochOf(last());
        assert.equal(typeof e0, 'number', 'dataEpoch doit être transmis avec la session dans onChange');
        // Instantanés successifs (mode ?updates) : aucun stopData, donc même dataEpoch.
        const docs = stub.active('enq_commun/data/documents');
        assert.ok(docs, 'abonnement aux pièces communes attendu');
        const before = payloads.length;
        for (let i = 0; i < 3; i++) docs.next({ docs: [{ id: 'd' + i, data: () => ({ titre: 'Pièce ' + i }) }], metadata: { fromCache: false } });
        assert.equal(payloads.length, before + 3);
        assert.deepEqual(payloads.slice(-3).map(epochOf), [e0, e0, e0], 'les instantanés ne changent pas dataEpoch');
        // Maintenance activée puis levée : attach() → stopData() à chaque fois.
        const control = stub.active('enq_control/public');
        assert.ok(control, 'écoute de enq_control/public attendue');
        control.next({ exists: () => true, data: () => ({ active: true, maintenance: true }) });
        const e1 = epochOf(last());
        assert.ok(e1 > e0, 'maintenance : dataEpoch incrémenté');
        stub.session = { ...stub.session, maintenance: false };
        control.next({ exists: () => true, data: () => ({ active: true, maintenance: false }) });
        const e2 = epochOf(last());
        assert.ok(e2 > e1, 'levée de maintenance : dataEpoch incrémenté');
        // refreshSession, déclenché par un refus d'accès sur un abonnement.
        const notes = stub.active('enq_users/u1/notes');
        assert.ok(notes, 'abonnement aux notes personnelles attendu');
        notes.error({ code: 'permission-denied', message: 'refus' });
        await settle();
        const e3 = epochOf(last());
        assert.ok(e3 > e2, 'refreshSession : dataEpoch incrémenté');
        await client.retry();
        await settle();
        const e4 = epochOf(last());
        assert.ok(e4 > e3, 'retry : dataEpoch incrémenté');
        assert.equal(last()?.session?.uid, 'u1');
    } finally {
        client.close();
    }
});

test('images des Enquêtes : gardées par compte, effacées quand le document disparaît de toutes les listes serveur, puis à la déconnexion', async () => {
    const stub = installRuntimeStubs();
    const { createEnqueteClient } = await import('../js/enquetes-runtime.js');
    const root = 'https://images.invalid/enq-u1/', base = `${root}documents/`;
    const entries = new Map(['documents/garde/f/1', 'documents/retire/f/1', 'portraits/vu/1.webp', 'portraits/secret/1.webp'].map(path => [root + path, true]));
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'caches');
    Object.defineProperty(globalThis, 'caches', { configurable: true, value: { open: async () => ({
        keys: async () => [...entries.keys()].map(url => ({ url })), delete: async request => entries.delete(request.url),
        match: async url => entries.has(url) ? new globalThis.Response('gardée', { headers: { 'content-type': 'image/jpeg' } }) : undefined,
    }) } });
    const client = createEnqueteClient({ onChange: () => {}, onError: () => {}, enablePersistence: false });
    const pause = () => new Promise(resolve => { globalThis.setTimeout(resolve, 10); });
    try {
        stub.auth.currentUser = { uid: 'u1' };
        await stub.authCallback(stub.auth.currentUser);
        await settle();
        const send = (path, ids, fromCache = false) => stub.active(path).next({ docs: ids.map(id => ({ id, data: () => ({}) })), metadata: { fromCache } });
        send('enq_commun/data/documents', ['garde'], true);
        send('enq_users/u1/documents', []);
        await pause();
        assert.equal(entries.size, 4, 'liste commune non confirmée : rien n’est effacé');
        send('enq_commun/data/documents', ['garde']);
        await pause();
        assert.deepEqual([...entries.keys()], ['documents/garde/f/1', 'portraits/vu/1.webp', 'portraits/secret/1.webp'].map(path => root + path), 'les portraits ne dépendent pas des documents');
        const pnjs = fromCache => stub.active('pnjs').next({ docs: [{ id: 'vu', data: () => ({ visibleJoueurs: true, imagePath: 'portraits/vu/1.webp' }) }], metadata: { fromCache } });
        pnjs(true); await pause();
        assert.equal(entries.size, 3);
        pnjs(false); await pause();
        assert.deepEqual([...entries.keys()], [`${base}garde/f/1`, `${root}portraits/vu/1.webp`]);
        stub.active('enq_commun/data/documents').error({ code: 'unavailable' });
        send('enq_users/u1/documents', []); await pause();
        assert.equal(entries.size, 2, 'une liste en erreur n’efface rien');
        const handle = await client.objectUrl({ path: 'documents/garde/f/1' });
        assert.equal((await (await globalThis.fetch(handle.url)).text()), 'gardée');
        handle.release();
        stub.auth.currentUser = null;
        await stub.authCallback(null);
        await pause();
        assert.equal(entries.size, 0);
    } finally {
        client.close();
        if (previous) Object.defineProperty(globalThis, 'caches', previous); else delete globalThis.caches;
    }
});

// =================================================================== § 1 rendu du moteur sur faux DOM
test('T-02b board renders typed cards, semantic edges, markers and pattern without any style attribute', async () => {
    const b = await mountBoard();
    const svg = b.svg();
    assert.ok(svg, '<svg> du tableau attendu dans le conteneur');
    assertNoStyleAttribute(b.container);
    const dossier = nodeFor(svg, 'Affaire du Quai'), gazette = nodeFor(svg, 'Gazette de la Cité'), secret = nodeFor(svg, 'Rapport confidentiel'),
        perso = nodeFor(svg, 'Croquis du quai'), pnj = nodeFor(svg, 'Marchand Suspect'), note = nodeFor(svg, 'Piste du quai');
    for (const [name, node] of Object.entries({ dossier, gazette, secret, perso, pnj, note })) assert.ok(node, 'carte attendue : ' + name);
    // Pièce : bande « PIÈCE N° N · catégorie », titre, badges d'audience.
    assert.match(textOf(gazette), /DOCUMENT N° 1\b/u);
    assert.match(textOf(gazette), /Rapport/u);
    assert.match(textOf(gazette), /Gazette/u);
    assert.match(textOf(secret), /Secret MJ/u);
    assert.match(textOf(perso), /Personnel/u);
    assert.doesNotMatch(textOf(gazette), /Secret MJ|Personnel/u);
    // PNJ : nom centré et pastille de rôle ; note : titre ; dossier : titre.
    assert.match(textOf(pnj), /Marchand Suspect/u);
    assert.match(textOf(pnj), /Suspect/u);
    assert.match(textOf(note), /Piste du quai/u);
    assert.match(textOf(dossier), /Affaire du Quai/u);
    // Cartes typées : des classes .enq-board-* différentes par type.
    const signature = node => [...new Set([node, ...descendants(node)].flatMap(classesOf))].sort().join(' ');
    const typed = [dossier, gazette, pnj, note].map(signature);
    for (const s of typed) assert.match(s, /\benq-board-/u);
    assert.equal(new Set(typed).size, 4, 'chaque type de carte a son propre habillage');
    // Arêtes sémantiques et marqueurs.
    for (const kind of ['supports', 'opposes', 'completes', 'references', 'link', 'private']) {
        assert.ok(edgesWith(svg, 'enq-board-edge--' + kind).length, 'arête .enq-board-edge--' + kind);
    }
    const defs = descendants(svg).filter(e => tagOf(e) === 'defs');
    assert.ok(defs.some(def => descendants(def).some(e => tagOf(e) === 'marker')), '<marker> dans <defs>');
    assert.ok(defs.some(def => descendants(def).some(e => tagOf(e) === 'pattern')), 'fond via <pattern>');
    for (const label of ['Appuie', 'Contredit', 'Complète', 'Renvoie à']) assert.ok(textOf(svg).includes(label), 'étiquette ' + label);
    assert.ok(descendants(svg).some(e => tagOf(e) === 'rect'), 'cartouches <rect>');
    b.board.destroy();
});

test('T-02b board nodes are keyboard reachable buttons with a complete aria-label', async () => {
    const b = await mountBoard();
    const svg = b.svg();
    const expected = ['Affaire du Quai', 'Gazette de la Cité', 'Rapport confidentiel', 'Croquis du quai', 'Témoignage du passeur', 'Marchand Suspect', 'Témoin Discret', 'Piste du quai'];
    for (const label of expected) {
        const node = nodeFor(svg, label);
        assert.ok(node, 'nœud avec tabindex="0", role="button" et aria-label contenant ' + label);
    }
    for (const node of boardNodes(svg)) assert.ok(labelOf(node).trim().length > 0);
    b.board.destroy();
});

test('T-02b board shows initials or the local default medallion for a PNJ without image', async () => {
    const b = await mountBoard();
    const svg = b.svg(), node = nodeFor(svg, 'Témoin Discret');
    const hrefs = imagesIn(node).map(hrefOf).filter(Boolean);
    for (const href of hrefs) assert.equal(href, DEFAULT_MEDALLION, 'seule l’illustration locale résolue par new URL est permise');
    assert.ok(hrefs.includes(DEFAULT_MEDALLION) || textOf(node).includes('TD'), 'initiales ou illustration par défaut locale');
    for (const href of imagesIn(svg).map(hrefOf).filter(Boolean)) {
        assert.ok(/^(?:blob:|data:|file:)/u.test(href) || href === DEFAULT_MEDALLION, 'image locale ou blob: : ' + href);
    }
    b.board.destroy();
});

test('T-02b board in mobile layout never shows a remote https image, even if the fallback resolver offers one', async () => {
    const pnjs = [{ id: 'p1', type: 'pnjs', zone: 'commun', nom: 'Marchand Suspect', imageUrl: 'https://example.test/portrait.webp' }, boardPnjs()[1]];
    const naive = (pnj, ...args) => { const onUrl = args.find(a => typeof a === 'function'); if (pnj?.imageUrl && onUrl) onUrl(pnj.imageUrl); };
    const b = await mountBoard({ layout: 'mobile', pnjs, resolvePortrait: naive });
    const svg = b.svg();
    assert.ok(nodeFor(svg, 'Marchand Suspect'));
    for (const href of imagesIn(b.container).map(hrefOf).filter(Boolean)) assert.doesNotMatch(href, /^https?:/u, 'URL distante interdite sous layout mobile');
    assertNoStyleAttribute(b.container);
    b.board.destroy();
});

test('T-02b board layer filters toggle aria-pressed and hide the matching cards and edges', async () => {
    const b = await mountBoard();
    const svg = b.svg();
    const filters = Object.fromEntries(['Documents', 'Personnes', 'Mes notes', 'Relations'].map(label => [label, exactButton(b.container, label)]));
    for (const [label, button] of Object.entries(filters)) {
        assert.ok(button, 'filtre de calque ' + label);
        assert.equal(pressedOf(button), 'true', label + ' actif au départ');
    }
    filters.Personnes.click(); await settle();
    assert.equal(pressedOf(filters.Personnes), 'false');
    assert.equal(visibleNode(svg, 'Marchand Suspect'), null, 'PNJ masqués');
    assert.ok(visibleNode(svg, 'Gazette de la Cité'), 'pièces toujours visibles');
    filters.Personnes.click(); await settle();
    assert.equal(pressedOf(filters.Personnes), 'true');
    assert.ok(visibleNode(svg, 'Marchand Suspect'), 'PNJ réaffichés');
    filters['Mes notes'].click(); await settle();
    assert.equal(visibleNode(svg, 'Piste du quai'), null, 'notes masquées');
    filters.Documents.click(); await settle();
    assert.equal(visibleNode(svg, 'Gazette de la Cité'), null, 'pièces masquées');
    filters.Documents.click(); await settle();
    filters.Relations.click(); await settle();
    assert.equal(pressedOf(filters.Relations), 'false');
    assert.equal(edgesWith(svg, 'enq-board-edge--supports').length, 0, 'relations masquées');
    assert.equal(b.svg(), svg, 'le filtrage garde le même <svg>');
    b.board.destroy();
});

test('T-02b board view controls exist and work on the fake DOM without errors', async () => {
    const b = await mountBoard();
    const controls = {
        zoomIn: findButton(b.container, s => s === '＋' || s === '+'),
        zoomOut: findButton(b.container, s => s === '−' || s === '-'),
        recenter: findButton(b.container, s => s.includes('Recentrer')),
        relayout: findButton(b.container, s => s.includes('Réorganiser auto')),
        fullscreen: findButton(b.container, s => s.includes('Plein écran')),
        save: findButton(b.container, s => s.includes('Enregistrer la disposition')),
    };
    for (const [name, button] of Object.entries(controls)) assert.ok(button, 'contrôle ' + name);
    for (const name of ['zoomIn', 'zoomOut', 'recenter', 'relayout', 'fullscreen']) { controls[name].click(); await settle(); }
    b.d.dispatch('keydown', { key: 'Escape' });
    await sleep(350);
    await settle();
    assert.deepEqual(b.errors, [], 'aucune erreur remontée sur le faux DOM');
    assert.ok(b.svg(), 'le tableau reste monté');
    assertNoStyleAttribute(b.container);
    b.board.destroy();
});

test('T-02b board thumbnails reuse readFiles then objectUrl(file, { thumbnail: true }) without client.read', async () => {
    const b = await mountBoard();
    assert.ok(b.readFilesCalls.includes('doc1'), 'readFiles(doc) réutilisé pour la pièce illustrée');
    assert.deepEqual(b.client.reads.filter(r => r.action === 'files'), [], 'aucun client.read(\'files\') direct');
    const thumbs = b.client.objectCalls.filter(c => c.file?.id === 'f1');
    assert.ok(thumbs.length >= 1, 'miniature demandée');
    for (const call of thumbs) assert.equal(call.options?.thumbnail, true);
    const gazette = nodeFor(b.svg(), 'Gazette de la Cité');
    assert.ok(imagesIn(gazette).map(hrefOf).some(href => thumbs.some(c => c.url === href)), 'miniature blob: affichée sur la carte');
    b.board.destroy();
});

test('T-02b board.destroy() releases every engine thumbnail handle exactly once, including one resolved late', async () => {
    const b = await mountBoard();
    const thumbs = b.client.objectCalls.filter(c => c.file?.id === 'f1');
    assert.ok(thumbs.length >= 1);
    assert.equal(b.board.stop, undefined, 'un seul nom de cycle de vie : destroy()');
    b.board.destroy();
    await settle();
    for (const call of thumbs) assert.equal(b.client.releasesOf(call.url), 1, 'release unique de ' + call.url);
    assert.ok(b.client.releases.every(r => !String(r.id).startsWith('pnj:')), 'le moteur ne relâche aucun portrait');

    const late = await mountBoard({ fileMode: 'manual' });
    const pending = late.client.objectCalls.filter(c => c.file?.id === 'f1');
    assert.ok(pending.length >= 1);
    late.board.destroy();
    pending.forEach(call => call.resolve());
    await settle();
    for (const call of pending) assert.equal(late.client.releasesOf(call.url), 1, 'une miniature arrivée après destroy() est relâchée');
});

test('T-02b board.update() keeps the same <svg>, adds new cards and releases the thumbnail of a removed piece', async () => {
    const b = await mountBoard();
    const svg = b.svg();
    assert.equal(typeof b.board.update, 'function');
    const first = b.client.objectCalls.filter(c => c.file?.id === 'f1');
    const records = boardRecords().filter(r => !['doc1', 'l1', 'r1', 'r4'].includes(r.id));
    records.push(piece('doc5', 'Plan du port', { categorie: 'Carte', files: ['f5'] }), link('l9', 'e1', 'doc5'));
    await b.board.update({ enquete: records.find(r => r.id === 'e1'), records, pnjs: boardPnjs(), linksIndex: buildLinksIndex(records) });
    await settle();
    assert.equal(b.svg(), svg, 'même <svg> après update');
    assert.ok(nodeFor(svg, 'Plan du port'), 'nouvelle pièce affichée');
    assert.equal(nodeFor(svg, 'Gazette de la Cité'), null, 'pièce retirée');
    for (const call of first) assert.equal(b.client.releasesOf(call.url), 1, 'miniature de la pièce retirée relâchée');
    b.board.destroy();
    await settle();
    for (const call of b.client.objectCalls) assert.equal(b.client.releasesOf(call.url), 1, 'aucune fuite blob: ' + call.url);
});

test('T-02b board click selects a card and shows a quick preview; open via button, double-click and Enter; Escape deselects', async () => {
    const b = await mountBoard();
    const node = nodeFor(b.svg(), 'Témoignage du passeur');
    selectNode(b.d, node);
    await settle();
    const open = visibleButton(b.container, 'Ouvrir la fiche');
    assert.ok(open, 'barre d’aperçu rapide avec « Ouvrir la fiche »');
    const svg = b.svg();
    let bar = open.parentNode;
    while (bar && bar !== b.container && !textOf(bar).includes('Témoignage du passeur')) bar = bar.parentNode;
    assert.ok(bar && bar !== b.container && !bar.contains(svg), 'la barre d’aperçu, hors du canevas, affiche le titre');
    open.click(); await settle();
    assert.deepEqual(b.opened.map(idOf), ['doc4']);
    node.dispatch('dblclick', { clientX: 10, clientY: 10, detail: 2 }); await settle();
    assert.deepEqual(b.opened.map(idOf), ['doc4', 'doc4'], 'double-clic ouvre l’objet');
    node.dispatch('keydown', { key: 'Enter' }); await settle();
    assert.deepEqual(b.opened.map(idOf), ['doc4', 'doc4', 'doc4'], 'Entrée ouvre l’objet');
    node.dispatch('keydown', { key: 'Escape' }); await settle();
    assert.equal(visibleButton(b.container, 'Ouvrir la fiche'), null, 'Échap désélectionne');
    b.board.destroy();
});

// =================================================================== § 2 intégration workspace
test('T-02b workspace board tab: toolbar and accessible board; leaving the tab destroys it (thumbnails released, pnj handles kept)', async () => {
    const h = await mountWorkspace();
    assert.ok(await until(() => castImage(h, 'Marchand Suspect')), 'portrait chargé dans l’onglet Dossier');
    const before = h.client.objectCalls.length;
    const svg = await openBoard(h);
    let host = svg.parentNode;
    while (host && !classesOf(host).includes('enq-graph')) host = host.parentNode;
    assert.ok(host, 'le tableau vit dans .enq-graph');
    assertNoStyleAttribute(h.container);
    for (const label of ['Documents', 'Personnes', 'Mes notes', 'Relations']) assert.equal(pressedOf(exactButton(boardScope(h), label)), 'true', label);
    assert.ok(nodeFor(svg, 'Gazette de la Cité') && nodeFor(svg, 'Marchand Suspect'));
    const boardThumbs = h.client.objectCalls.slice(before).filter(c => c.file?.id === 'f1');
    assert.ok(boardThumbs.length >= 1, 'miniature de la pièce sur le tableau');
    exactButton(h.container, 'Liste').click();
    await settle();
    assert.equal(h.svg(), null, 'tableau détruit en quittant l’onglet');
    for (const call of boardThumbs) assert.equal(h.client.releasesOf(call.url), 1, 'destroy() relâche les miniatures du moteur');
    assert.equal(h.client.portraitReleases('p1').length, 0, 'destroy() ne relâche pas les portraits du cache');
    await openBoard(h);
    assert.equal(h.client.portraitCalls('p1').length, 1, 'cache unique : aucun nouvel appel au retour sur le tableau');
    h.view.unmount();
    assert.equal(h.client.portraitReleases('p1').length, 1, 'portrait relâché exactement une fois à unmount()');
});

test('T-02b portraits kept across 3 remote updates on the board tab, after passing through the Dossier tab', async () => {
    const h = await mountWorkspace();
    assert.ok(await until(() => castImage(h, 'Marchand Suspect')));
    const svg = await openBoard(h);
    const calls = h.client.portraitCalls('p1');
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].file, { id: 'pnj:p1', path: PORTRAIT_PATH });
    const href = portraitHref(svg, 'Marchand Suspect');
    assert.equal(href, calls[0].url, 'portrait blob: affiché sur le tableau');
    // Médaillon : le portrait est découpé par un <clipPath> du tableau.
    const node = nodeFor(svg, 'Marchand Suspect'), image = imagesIn(node).find(e => hrefOf(e) === href);
    let clipped = null;
    for (let n = image; n && !clipped; n = n === node ? null : n.parentNode) clipped = attr(n, 'clip-path');
    const clipId = clipped?.match(/url\(#([^)]+)\)/u)?.[1];
    assert.ok(clipId, 'clip-path="url(#…)" sur le portrait');
    assert.ok(descendants(svg).some(e => tagOf(e) === 'clipPath' && (attr(e, 'id') ?? e.id) === clipId), '<clipPath> correspondant');
    for (const change of THREE_UPDATES) await h.update(change);
    assert.ok(nodeFor(svg, 'Pièce versée 3'), 'la mise à jour distante est appliquée');
    assert.equal(h.svg(), svg, 'même <svg> (===)');
    assert.equal(h.client.portraitCalls('p1').length, 1, 'objectUrl appelé exactement une fois pour ce portrait');
    assert.equal(portraitHref(svg, 'Marchand Suspect'), href, 'href identique');
    assert.equal(h.client.portraitReleases('p1').length, 0, 'aucun release pnj: pendant les mises à jour');
    h.view.unmount();
    assert.equal(h.client.portraitReleases('p1').length, 1);
    assert.equal(h.client.releasesOf(href), 1);
});

// R-3 : sur téléphone, le tableau est un onglet de l’enquête (plus de fenêtre à part) ; la liste montre
// déjà les personnes avec leur portrait, que le tableau reprend du cache.
test('T-02b portraits kept across 3 remote updates in the mobile board tab; leaving the tab destroys the board only', async () => {
    const h = await mountWorkspace({ layout: 'mobile' });
    const before = h.client.objectCalls.length;
    const svg = await openBoard(h);
    assert.ok(await until(() => String(portraitHref(svg, 'Marchand Suspect')).startsWith('blob:')), 'portrait chargé par le tableau');
    const href = portraitHref(svg, 'Marchand Suspect');
    for (const change of THREE_UPDATES) await h.update(change);
    assert.equal(h.svg(), svg, 'même <svg> (===) dans l’onglet mobile');
    assert.equal(h.client.portraitCalls('p1').length, 1);
    assert.equal(portraitHref(svg, 'Marchand Suspect'), href);
    assert.equal(h.client.portraitReleases('p1').length, 0);
    const boardThumbs = h.client.objectCalls.slice(before).filter(c => c.file?.id === 'f1');
    exactButton(h.container, 'Liste').click();
    await settle();
    assert.equal(h.svg(), null, 'tableau détruit en quittant l’onglet');
    for (const call of boardThumbs) assert.equal(h.client.releasesOf(call.url), 1, 'sortie : miniatures relâchées');
    assert.equal(h.client.portraitReleases('p1').length, 0, 'sortie : portrait conservé dans le cache');
    h.view.unmount();
    assert.equal(h.client.portraitReleases('p1').length, 1);
});

test('T-02b update during a pending portrait load: board tab gets the blob URL after 2 updates', async () => {
    const h = await mountWorkspace({ portraitMode: 'manual' });
    const svg = await openBoard(h);
    await h.update(remote.addPiece(3));
    await h.update(remote.reviseOtherNote);
    const calls = h.client.portraitCalls('p1');
    assert.equal(calls.length, 1, 'une seule demande en cours pour cet imagePath');
    calls[0].resolve();
    await settle();
    assert.equal(h.client.portraitCalls('p1').length, 1);
    assert.equal(portraitHref(h.svg(), 'Marchand Suspect'), calls[0].url, 'le tableau affiche l’URL obtenue, pas les initiales');
    assert.equal(h.svg(), svg);
    h.view.unmount();
    assert.equal(h.client.portraitReleases('p1').length, 1);
});

test('T-02b update during a pending portrait load: Dossier tab (renderCast) gets the blob URL after 2 updates', async () => {
    const h = await mountWorkspace({ portraitMode: 'manual' });
    await h.update(remote.addPiece(3));
    await h.update(remote.reviseOtherNote);
    const calls = h.client.portraitCalls('p1');
    assert.equal(calls.length, 1);
    calls[0].resolve();
    await settle();
    assert.equal(h.client.portraitCalls('p1').length, 1);
    assert.equal(castImage(h, 'Marchand Suspect')?.src, calls[0].url, '<img> de la liste Personnages');
    h.view.unmount();
    assert.equal(h.client.portraitReleases('p1').length, 1);
});

async function assertPurged(h, firstUrl) {
    assert.ok(await until(() => h.svg() && h.client.portraitCalls('p1').length === 2), 'nouvel appel objectUrl à la reprise');
    await settle();
    const calls = h.client.portraitCalls('p1');
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1].file, { id: 'pnj:p1', path: PORTRAIT_PATH });
    assert.equal(h.client.portraitReleases('p1').length, 1, 'ancien handle relâché une fois');
    assert.equal(h.client.releasesOf(firstUrl), 1);
    assert.equal(portraitHref(h.svg(), 'Marchand Suspect'), calls[1].url, 'nouvelle URL affichée');
    assert.notEqual(calls[1].url, firstUrl);
    h.view.unmount();
    assert.equal(h.client.portraitReleases('p1').length, 2);
    assert.equal(h.client.releasesOf(calls[1].url), 1);
}
async function loadedBoard() {
    const h = await mountWorkspace();
    const svg = await openBoard(h);
    const url = h.client.portraitCalls('p1')[0]?.url;
    assert.ok(url);
    assert.equal(portraitHref(svg, 'Marchand Suspect'), url);
    return { h, url };
}

test('T-02b purge on stopData: maintenance on then off (dataEpoch) re-requests the portrait', async () => {
    const { h, url } = await loadedBoard();
    h.state.epoch++;
    h.state.session = { ...h.state.session, maintenance: true };
    h.emit({ records: clone(h.state.records.filter(r => r.zone.startsWith('user:'))), pnjs: [] });
    await settle();
    h.state.epoch++;
    h.state.session = { ...h.state.session, maintenance: false };
    h.emit();
    await assertPurged(h, url);
});

test('T-02b purge on stopData: refreshSession (dataEpoch) re-requests the portrait', async () => {
    const { h, url } = await loadedBoard();
    h.state.epoch++;
    h.emit({ records: [], pnjs: [] });
    await settle();
    h.emit();
    await assertPurged(h, url);
});

test('T-02b purge on stopData: retry (dataEpoch) re-requests the portrait', async () => {
    const { h, url } = await loadedBoard();
    // retry() → activateUser : stopData, session en chargement, puis attach : stopData et émission vide, puis instantanés.
    h.state.epoch++;
    h.emit({ session: null, authState: 'loading', records: [], pnjs: [] });
    await settle();
    h.state.epoch++;
    h.emit({ records: [], pnjs: [] });
    await settle();
    h.emit();
    await assertPurged(h, url);
});

test('T-02b purge on dataEpoch change alone, without an intermediate empty emission', async () => {
    const { h, url } = await loadedBoard();
    h.state.epoch++;
    h.emit();
    await assertPurged(h, url);
});

test('T-02b no purge on 3 ?updates-style emissions (new session object, same dataEpoch)', async () => {
    const { h, url } = await loadedBoard();
    const svg = h.svg();
    for (let i = 0; i < 3; i++) await h.update(remote.reviseDossier);
    assert.equal(h.svg(), svg);
    assert.equal(h.client.portraitCalls('p1').length, 1);
    assert.equal(h.client.portraitReleases('p1').length, 0);
    assert.equal(portraitHref(svg, 'Marchand Suspect'), url);
    h.view.unmount();
    assert.equal(h.client.portraitReleases('p1').length, 1);
});

test('T-02b no purge on 3 emissions without any dataEpoch (QA fixture ?updates mode)', async () => {
    const h = await mountWorkspace({ withEpoch: false });
    const svg = await openBoard(h);
    const url = h.client.portraitCalls('p1')[0]?.url;
    for (let i = 0; i < 3; i++) await h.update(remote.reviseDossier);
    assert.equal(h.svg(), svg);
    assert.equal(h.client.portraitCalls('p1').length, 1);
    assert.equal(h.client.portraitReleases('p1').length, 0);
    assert.equal(portraitHref(svg, 'Marchand Suspect'), url);
    h.view.unmount();
    assert.equal(h.client.portraitReleases('p1').length, 1);
});

test('T-02b imagePath change: one more objectUrl call, old handle released once, href changes', async () => {
    const { h, url } = await loadedBoard();
    await h.update(state => { state.pnjs.find(p => p.id === 'p1').imagePath = 'portraits/p1/portrait-2.webp'; });
    const calls = h.client.portraitCalls('p1');
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1].file, { id: 'pnj:p1', path: 'portraits/p1/portrait-2.webp' });
    assert.equal(h.client.releasesOf(url), 1, 'ancien handle relâché une fois');
    assert.equal(portraitHref(h.svg(), 'Marchand Suspect'), calls[1].url);
    h.view.unmount();
    assert.equal(h.client.releasesOf(calls[1].url), 1);
    assert.equal(h.client.portraitReleases('p1').length, 2);
});

test('T-02b a PNJ leaving the board releases its portrait handle once', async () => {
    const { h, url } = await loadedBoard();
    await h.update(state => { state.records = state.records.filter(r => r.id !== 'l3'); });
    assert.equal(nodeFor(h.svg(), 'Marchand Suspect'), null);
    assert.equal(h.client.releasesOf(url), 1);
    h.view.unmount();
    assert.equal(h.client.portraitReleases('p1').length, 1);
});

test('T-02b renderCast list: 3 remote updates keep the portrait (no new objectUrl, no release, same src), one release at unmount', async () => {
    const h = await mountWorkspace();
    assert.ok(await until(() => castImage(h, 'Marchand Suspect')));
    const src = castImage(h, 'Marchand Suspect').src;
    assert.equal(src, h.client.portraitCalls('p1')[0].url);
    for (const change of THREE_UPDATES) await h.update(change);
    assert.ok(textOf(h.container).includes('Pièce versée 3'), 'chaque mise à jour reconstruit le dossier');
    assert.equal(h.client.portraitCalls('p1').length, 1);
    assert.equal(h.client.portraitReleases('p1').length, 0);
    assert.equal(castImage(h, 'Marchand Suspect')?.src, src);
    h.view.unmount();
    assert.equal(h.client.portraitReleases('p1').length, 1);
});

test('T-02b mobile: a PNJ with only an https imageUrl (or a failed portrait) shows no remote image on the board', async () => {
    const pnjs = [
        { ...wsPnjs()[0], imageUrl: 'https://example.test/marchand.webp' },
        { id: 'p2', type: 'pnjs', zone: 'commun', nom: 'Témoin Discret', imageUrl: 'https://example.test/temoin.webp' },
    ];
    const h = await mountWorkspace({ layout: 'mobile', portraitMode: 'fail', pnjs });
    const svg = await openBoard(h);
    await settle();
    assert.ok(nodeFor(svg, 'Témoin Discret') && nodeFor(svg, 'Marchand Suspect'));
    for (const href of imagesIn(h.container).map(hrefOf).filter(Boolean)) assert.doesNotMatch(href, /^https?:/u, 'aucune <image> distante en mobile');
    for (const name of ['Témoin Discret', 'Marchand Suspect']) {
        const node = nodeFor(svg, name);
        const hrefs = imagesIn(node).map(hrefOf).filter(Boolean);
        assert.ok(hrefs.every(href => href === DEFAULT_MEDALLION) && (hrefs.length > 0 || textOf(node).length > 0), 'initiales ou illustration locale : ' + name);
    }
    h.view.unmount();
});

test('T-02b desktop: a failed portrait falls back to imageUrl, is not cached as a success and is not retried in a loop', async () => {
    const pnjs = [{ ...wsPnjs()[0], imageUrl: 'https://example.test/marchand.webp' }, wsPnjs()[1]];
    const h = await mountWorkspace({ portraitMode: 'fail', pnjs });
    const svg = await openBoard(h);
    await settle();
    const calls = h.client.portraitCalls('p1').length;
    assert.ok(calls >= 1 && calls <= 2, 'au plus une nouvelle tentative à l’ouverture du tableau');
    await sleep(50);
    await settle();
    assert.equal(h.client.portraitCalls('p1').length, calls, 'aucune boucle de nouvelles tentatives');
    assert.equal(portraitHref(svg, 'Marchand Suspect'), 'https://example.test/marchand.webp', 'repli imageUrl hors mobile');
    assert.equal(h.client.portraitReleases('p1').length, 0);
    h.view.unmount();
});

test('T-02b stability: render() → graph.update() keeps the same <svg>, the zoom, the unsaved local positions and the focus', async () => {
    const h = await mountWorkspace();
    const svg = await openBoard(h);
    const zoomIn = findButton(boardScope(h), s => s === '＋' || s === '+');
    assert.ok(zoomIn, 'bouton ＋');
    zoomIn.click();
    await sleep(350);
    await settle();
    const node = nodeFor(svg, 'Témoin Discret');
    selectNode(h.d, node);
    node.dispatch('keydown', { key: 'ArrowRight' });
    node.dispatch('keydown', { key: 'ArrowDown' });
    await settle();
    const label = labelOf(h.d.activeElement);
    const snapshot = () => ({
        transforms: descendants(svg).filter(e => attr(e, 'transform') != null).map(e => attr(e, 'transform')),
        zoom: svg.__zoom ? [svg.__zoom.k, svg.__zoom.x, svg.__zoom.y] : null,
    });
    const view = snapshot();
    const positions = (await saveDisposition(h)).body.positions;
    await h.update(remote.reviseOtherNote);
    await h.update(remote.reviseDossier);
    assert.equal(h.svg(), svg, 'même <svg> (===)');
    assert.deepEqual(snapshot(), view, 'zoom et positions affichées conservés');
    assert.deepEqual((await saveDisposition(h)).body.positions, positions, 'positions locales non enregistrées conservées');
    assert.ok(svg.contains(h.d.activeElement) && labelOf(h.d.activeElement) === label, 'focus clavier conservé');
    h.view.unmount();
});

test('T-02b keyboard: arrows move the selected card (Shift = 3× the step), measured through the saved disposition', async () => {
    const h = await mountWorkspace();
    const svg = await openBoard(h);
    const node = nodeFor(svg, 'Témoin Discret');
    selectNode(h.d, node);
    const press = async (key, shiftKey = false) => {
        node.dispatch('keydown', { key, shiftKey });
        await settle();
        const position = (await saveDisposition(h)).body.positions.p2;
        assert.ok(Array.isArray(position) && position.length === 2, 'position [x, y] de la carte déplacée enregistrée');
        return position;
    };
    const p1 = await press('ArrowRight');
    const p2 = await press('ArrowRight');
    const step = p2[0] - p1[0];
    assert.ok(step > 0, 'flèche droite : déplacement vers la droite');
    assert.equal(p2[1], p1[1]);
    const p3 = await press('ArrowRight', true);
    assert.equal(p3[0] - p2[0], 3 * step, 'Maj : pas de 48 au lieu de 16');
    const p4 = await press('ArrowDown');
    assert.equal(p4[1] - p3[1], step);
    assert.equal(p4[0], p3[0]);
    h.view.unmount();
});

test('T-02b « Enregistrer la disposition » saves sanitized positions as type dispositions in zone user:<uid>, without drift', async () => {
    const records = wsRecords();
    records.push({ id: 'disp1', type: 'dispositions', zone: 'user:u1', enquete: 'e1', authorUid: 'u1', revision: 3,
        positions: { e1: [400, 300], doc1: [120, 140], p1: [700, 320], gone: [5, 5] } });
    const h = await mountWorkspace({ records });
    await openBoard(h);
    // T-03 : sur une enquête commun, la vue par défaut est « Tableau du groupe » ; on choisit « Ma vue perso ».
    exactButton(boardScope(h), 'Ma vue perso').click();
    await settle();
    const call = await saveDisposition(h);
    assert.equal(call.type, 'dispositions');
    assert.equal(call.zone, 'user:u1');
    assert.equal(call.id, 'disp1', 'la disposition personnelle existante est mise à jour');
    assert.equal(call.baseRevision, 3);
    assert.equal(call.body.enquete, 'e1');
    const { positions } = call.body;
    assert.equal(Object.hasOwn(positions, 'gone'), false, 'identifiant inactif retiré');
    assert.deepEqual(positions.e1, [400, 300], 'aucune dérive des cartes épinglées');
    assert.deepEqual(positions.doc1, [120, 140]);
    assert.deepEqual(positions.p1, [700, 320]);
    for (const value of Object.values(positions)) assert.ok(Array.isArray(value) && value.length === 2 && value.every(Number.isFinite));
    const pnjs = h.client.last.pnjs;
    assert.deepEqual(sanitizeBoardPositions(positions, h.client.last.records, pnjs), positions, 'positions déjà filtrées par sanitizeBoardPositions');
    h.view.unmount();
});

// =================================================================== T-03 — partage, cadres nommés, actions rapides
// Données fictives et génériques uniquement (00-CONVENTIONS.md § 8). Les tests d'acceptation
// portent sur le modèle pur et sur les appels save / addLink, pas sur les libellés de la barre.

function wsRecordsWithFrames() {
    const records = wsRecords();
    records.push({
        id: 'dispG', type: 'dispositions', zone: 'commun', enquete: 'e1', authorUid: 'gm', revision: 5,
        positions: { e1: [400, 300], doc1: [420, 330], doc2: [900, 900], p1: [700, 320], p2: [1100, 300], n1: [1200, 700] },
        frames: [
            { id: 'c1', title: 'Piste du quai', x: 380, y: 280, width: 360, height: 260, color: 'gold' },
            { id: 'c2', title: 'Piste du conseil', x: 1000, y: 600, width: 360, height: 260, color: 'blood' },
        ],
    });
    return records;
}
function wsRecordsMixedZones() {
    const records = wsRecordsWithFrames();
    records.push(
        piece('doc6', 'Note secrète MJ', { zone: 'mj' }),
        piece('doc7', 'Croquis perso', { zone: 'user:u1', origine: 'contribution', authorUid: 'u1' }),
        link('l6', 'e1', 'doc6', '', 'commun'), link('l7', 'e1', 'doc7', '', 'user:u1'),
    );
    return records;
}
const openDialog = (root, className) => descendants(root).find(e => tagOf(e) === 'dialog' && e.open && classesOf(e).includes(className));
const howButton = (dlg, label) => descendants(dlg).find(e => classesOf(e).includes('enq-link-how-choice') && textOf(e) === label);

test('T-03 §1 sanitizeBoardPositions : IDs périmés retirés dans toutes les zones, filtrage commun/mj, cadres conservés', () => {
    const records = [
        { id: 'e1', type: 'enquetes', zone: 'commun' },
        { id: 'c1', type: 'documents', zone: 'commun' },
        { id: 'n1', type: 'notes', zone: 'user:u1' },
        { id: 'du', type: 'documents', zone: 'user:u1' },
        { id: 'dm', type: 'documents', zone: 'mj' },
    ];
    const frames = [{ id: 'f1', title: 'Cadre', x: 0, y: 0, width: 360, height: 260, color: 'gold' }];
    const positions = { e1: [0, 0], c1: [6, 6], n1: [1, 1], du: [2, 2], dm: [3, 3], gone: [4, 4], f1: [5, 5] };
    const commun = sanitizeBoardPositions(positions, records, [], { targetZone: 'commun', frames });
    assert.deepEqual(Object.keys(commun).sort(), ['c1', 'e1', 'f1'], 'zone commun : notes user:*, documents user:* et objets mj retirés, cadres gardés');
    assert.deepEqual(commun.f1, [5, 5]);
    const all = sanitizeBoardPositions(positions, records, [], { frames });
    assert.deepEqual(Object.keys(all).sort(), ['c1', 'dm', 'du', 'e1', 'f1', 'n1'], 'sans cible : seuls les IDs périmés partent');
    const mj = sanitizeBoardPositions(positions, records, [], { targetZone: 'mj', frames });
    assert.deepEqual(Object.keys(mj).sort(), ['c1', 'dm', 'e1', 'f1'], 'zone mj : user:* retiré, mj gardé');
});

test('T-03 §1 resolveBoardDisposition : joueur sur commun → « Tableau du groupe » (défaut) + « Ma vue perso », jamais « Vue MJ »', () => {
    const records = [
        { id: 'shared', type: 'dispositions', enquete: 'e', zone: 'commun', revision: 4 },
        { id: 'gmview', type: 'dispositions', enquete: 'e', zone: 'mj', revision: 2 },
        { id: 'other', type: 'dispositions', enquete: 'e', zone: 'user:b', revision: 3 },
        { id: 'mine', type: 'dispositions', enquete: 'e', zone: 'user:a', revision: 7 },
    ];
    const base = { enquete: { id: 'e', zone: 'commun' }, records };
    const joueur = resolveBoardDisposition({ ...base, session: { uid: 'a', role: 'joueur' } });
    assert.deepEqual(joueur.options.map(o => o.key), ['groupe', 'perso']);
    assert.equal(joueur.active.key, 'groupe', 'défaut joueur sur commun : Tableau du groupe');
    assert.equal(joueur.active.record?.id, 'shared');
    assert.ok(!joueur.options.some(o => o.label === 'Vue MJ' || o.zone === 'mj'), 'un joueur ne voit jamais « Vue MJ »');
    const perso = resolveBoardDisposition({ ...base, session: { uid: 'a', role: 'joueur' }, preferredKey: 'perso' });
    assert.equal(perso.active.key, 'perso');
    assert.equal(perso.active.zone, 'user:a');
    assert.equal(perso.active.record?.id, 'mine');
    const gm = resolveBoardDisposition({ ...base, session: { uid: 'gm', role: 'mj' } });
    assert.deepEqual(gm.options.map(o => o.key), ['groupe', 'perso', 'mj'], 'le MJ peut basculer sur « Vue MJ » s’il a sa couche secrète');
    assert.equal(gm.options.find(o => o.key === 'mj').record?.id, 'gmview');
    const gmMj = resolveBoardDisposition({ enquete: { id: 's', zone: 'mj' }, session: { uid: 'gm', role: 'mj' }, records: [] });
    assert.deepEqual(gmMj.options.map(o => o.key), ['mj', 'perso']);
    assert.equal(gmMj.active.key, 'mj');
    const persoOnly = resolveBoardDisposition({ enquete: { id: 'p', zone: 'user:a' }, session: { uid: 'a', role: 'joueur' }, records });
    assert.deepEqual(persoOnly.options.map(o => o.key), ['perso'], 'enquête personnelle : uniquement « Ma vue perso »');
    // Sans disposition personnelle, aucune disposition partagée n'est reprise.
    const noMine = resolveBoardDisposition({ ...base, session: { uid: 'a', role: 'joueur' }, records: records.filter(v => v.id !== 'mine'), preferredKey: 'perso' });
    assert.equal(noMine.active.key, 'perso');
    assert.equal(noMine.active.record, null);
    assert.equal(noMine.active.zone, 'user:a');
});

test('T-03 §1 sélecteur de vue dans la barre du tableau (joueur, enquête commun) et bandeau notes privées', async () => {
    const h = await mountWorkspace();
    await openBoard(h);
    const scope = boardScope(h);
    const groupe = visibleButton(scope, 'Tableau du groupe'), perso = visibleButton(scope, 'Ma vue perso');
    assert.ok(groupe && perso, 'les deux vues sont proposées');
    assert.equal(pressedOf(groupe), 'true', '« Tableau du groupe » actif par défaut');
    assert.equal(pressedOf(perso), 'false');
    assert.equal(buttonsIn(scope).filter(b => said(b).some(s => s.includes('Vue MJ'))).length, 0, 'jamais « Vue MJ » pour un joueur');
    // Bandeau : vue groupe active + note privée visible localement.
    const banner = () => descendants(scope).find(e => classesOf(e).includes('enq-board-banner'));
    assert.ok(banner(), 'bandeau présent');
    assert.equal(isHidden(banner()), false);
    assert.match(textOf(banner()), /notes personnelles/i);
    perso.click(); await settle();
    assert.equal(pressedOf(perso), 'true');
    assert.equal(pressedOf(groupe), 'false');
    assert.equal(isHidden(banner()), true, 'bandeau masqué sur « Ma vue perso »');
    h.view.unmount();
});

test('T-03 §1.3 indicateur de modifications non enregistrées', async () => {
    const h = await mountWorkspace();
    await openBoard(h);
    const dirty = () => descendants(boardScope(h)).find(e => classesOf(e).includes('enq-board-dirty'));
    assert.ok(dirty(), 'indicateur présent');
    assert.equal(isHidden(dirty()), true, 'rien à enregistrer au départ');
    nodeFor(h.svg(), 'Témoin Discret').dispatch('keydown', { key: 'ArrowRight' });
    await settle();
    assert.equal(isHidden(dirty()), false, 'une carte déplacée affiche l’indicateur');
    assert.equal(h.view.saisieEnCours(), true, 'la mise à jour automatique attend l’enregistrement');
    assert.equal(h.view.perteSiRechargement(), true, 'le bouton du bandeau demande confirmation');
    await saveDisposition(h);
    assert.equal(isHidden(dirty()), true, 'indicateur effacé après enregistrement');
    assert.equal(h.view.saisieEnCours(), false);
    h.view.unmount();
});

test('T-03 §1.3 conflit « aborted » : « Voir sa version » adopte la révision reçue, « Garder mes déplacements » réapplique', async () => {
    const records = wsRecords();
    records.push({ id: 'dispG', type: 'dispositions', zone: 'commun', enquete: 'e1', authorUid: 'gm', revision: 5,
        positions: { e1: [100, 100], doc1: [200, 200] }, frames: [] });
    let failFirst = true;
    const h = await mountWorkspace({
        records,
        saveHook: async cmd => {
            if (failFirst && cmd.type === 'dispositions') {
                failFirst = false;
                const error = new Error('Conflit de révision'); error.code = 'aborted';
                error.current = { id: 'dispG', type: 'dispositions', zone: 'commun', enquete: 'e1', revision: 6,
                    positions: { e1: [500, 500], doc1: [600, 600] }, frames: [] };
                throw error;
            }
        },
    });
    const svg = await openBoard(h);
    assert.equal(pressedOf(visibleButton(boardScope(h), 'Tableau du groupe')), 'true');
    const card = nodeFor(svg, 'Gazette de la Cité');
    assert.equal(card.getAttribute('transform'), 'translate(200,200)');
    card.dispatch('keydown', { key: 'ArrowRight' });
    await settle();
    assert.equal(card.getAttribute('transform'), 'translate(216,200)');
    visibleButton(boardScope(h), 'Enregistrer la disposition').click();
    await settle();
    const dlg = openDialog(h.container, 'enq-board-conflict');
    assert.ok(dlg, 'dialogue de conflit affiché');
    assert.match(textOf(dlg), /Quelqu'un a déplacé le tableau en même temps que toi/u);
    const reload = buttonsIn(dlg).find(b => textOf(b) === 'Voir sa version');
    const reapply = buttonsIn(dlg).find(b => textOf(b) === 'Garder mes déplacements');
    assert.ok(reload && reapply, 'les deux choix sont proposés');
    // La révision reçue arrive en temps réel.
    await h.update(state => { const d = state.records.find(r => r.id === 'dispG'); d.revision = 6; d.positions = { e1: [500, 500], doc1: [600, 600] }; });
    reload.click();
    await settle();
    assert.equal(nodeFor(svg, 'Gazette de la Cité').getAttribute('transform'), 'translate(600,600)', '« Voir sa version » recharge la disposition reçue');
    visibleButton(boardScope(h), 'Enregistrer la disposition').click();
    await settle();
    const last = h.client.saves.filter(s => s.type === 'dispositions').at(-1);
    assert.equal(last.id, 'dispG');
    assert.equal(last.zone, 'commun');
    assert.equal(last.baseRevision, 6, 'l’ID et la révision reçus sont adoptés');
    assert.deepEqual(last.body.positions.doc1, [600, 600]);
    h.view.unmount();

    // Second passage : « Garder mes déplacements » réapplique les déplacements locaux sur la dernière révision.
    const records2 = wsRecords();
    records2.push({ id: 'dispG', type: 'dispositions', zone: 'commun', enquete: 'e1', authorUid: 'gm', revision: 5,
        positions: { e1: [100, 100], doc1: [200, 200] }, frames: [] });
    let fail2 = true;
    const h2 = await mountWorkspace({
        records: records2,
        saveHook: async cmd => {
            if (fail2 && cmd.type === 'dispositions') {
                fail2 = false;
                const e = new Error('Conflit'); e.code = 'aborted';
                e.current = { id: 'dispG', type: 'dispositions', zone: 'commun', enquete: 'e1', revision: 6, positions: { e1: [500, 500], doc1: [600, 600] }, frames: [] };
                throw e;
            }
        },
    });
    const svg2 = await openBoard(h2);
    nodeFor(svg2, 'Gazette de la Cité').dispatch('keydown', { key: 'ArrowRight' });
    await settle();
    visibleButton(boardScope(h2), 'Enregistrer la disposition').click();
    await settle();
    const dlg2 = openDialog(h2.container, 'enq-board-conflict');
    assert.ok(dlg2);
    await h2.update(state => { const d = state.records.find(r => r.id === 'dispG'); d.revision = 6; d.positions = { e1: [500, 500], doc1: [600, 600] }; });
    buttonsIn(dlg2).find(b => textOf(b) === 'Garder mes déplacements').click();
    await settle();
    const calls2 = h2.client.saves.filter(s => s.type === 'dispositions');
    assert.equal(calls2.length, 2, 'tentative rejetée + réapplication');
    assert.equal(calls2[0].baseRevision, 5);
    assert.equal(calls2[1].id, 'dispG');
    assert.equal(calls2[1].baseRevision, 6, 'réapplication sur la dernière révision du tableau existant');
    assert.deepEqual(calls2[1].body.positions.doc1, [216, 200], 'les déplacements locaux sont conservés');
    h2.view.unmount();
});

test('T-03 §1.3 conflit « already-exists » à la première création du tableau partagé', async () => {
    const records = wsRecords();
    let fail = true;
    const h = await mountWorkspace({
        records,
        saveHook: async cmd => {
            if (fail && cmd.type === 'dispositions') { fail = false; const e = new Error('Course à la création'); e.code = 'already-exists'; throw e; }
        },
    });
    const svg = await openBoard(h);
    nodeFor(svg, 'Gazette de la Cité').dispatch('keydown', { key: 'ArrowRight' });
    await settle();
    visibleButton(boardScope(h), 'Enregistrer la disposition').click();
    await settle();
    const first = h.client.saves.filter(s => s.type === 'dispositions').at(-1);
    assert.equal(first.zone, 'commun');
    assert.equal(first.id, undefined, 'première création : aucun ID local');
    assert.equal(first.baseRevision, 0);
    const dlg = openDialog(h.container, 'enq-board-conflict');
    assert.ok(dlg, '« already-exists » ouvre aussi le choix à deux boutons');
    assert.ok(buttonsIn(dlg).some(b => textOf(b) === 'Voir sa version') && buttonsIn(dlg).some(b => textOf(b) === 'Garder mes déplacements'));
    // Un autre joueur a créé le tableau entre-temps : la disposition arrive en temps réel.
    await h.update(state => {
        state.records.push({ id: 'dispNew', type: 'dispositions', zone: 'commun', enquete: 'e1', authorUid: 'gm', revision: 1,
            positions: { e1: [50, 50], doc1: [60, 60] },
            frames: [{ id: 'c9', title: 'Cadre reçu', x: 0, y: 0, width: 360, height: 260, color: 'neutre' }] });
    });
    buttonsIn(dlg).find(b => textOf(b) === 'Garder mes déplacements').click();
    await settle();
    const calls = h.client.saves.filter(s => s.type === 'dispositions');
    assert.equal(calls.length, 2);
    assert.equal(calls[1].id, 'dispNew', 'réapplication sur l’ID du tableau partagé existant');
    assert.equal(calls[1].baseRevision, 1);
    assert.ok(Array.isArray(calls[1].body.frames) && calls[1].body.frames.some(f => f.id === 'c9'), 'cadres fusionnés sur la dernière révision');
    assert.ok(calls[1].body.positions.doc1, 'coordonnées locales réappliquées');
    h.view.unmount();
});

test('T-03 §2 cardsInsideFrame : centre dans le rectangle, translation simultanée au déplacement du cadre', () => {
    const frame = { id: 'f', title: 't', x: 100, y: 100, width: 200, height: 150, color: 'gold' };
    const nodes = [
        { id: 'a', x: 150, y: 150 }, { id: 'b', x: 50, y: 50 }, { id: 'c', x: 301, y: 150 },
        { id: 'd', x: 100, y: 100 }, { id: 'e', x: 300, y: 250 }, { id: 'sans', width: 10 },
    ];
    assert.deepEqual(cardsInsideFrame(frame, nodes).map(n => n.id).sort(), ['a', 'd'], 'centre dans le cadre (bords inclus)');
    const dx = 30, dy = 20;
    const movedFrame = { ...frame, x: frame.x + dx, y: frame.y + dy };
    const movedNodes = nodes.map(n => Number.isFinite(n.x) && Number.isFinite(n.y) ? { ...n, x: n.x + dx, y: n.y + dy } : n);
    assert.deepEqual(cardsInsideFrame(movedFrame, movedNodes).map(n => n.id).sort(), ['a', 'd'],
        'les mêmes cartes suivent le cadre après translation simultanée');
    assert.deepEqual(cardsInsideFrame(null, nodes), []);
});

test('T-03 §2 createBoardFrame / resizeBoardFrame : défauts et bornes 120×120', () => {
    assert.deepEqual(createBoardFrame({ id: 'f1', x: 10, y: 20 }),
        { id: 'f1', title: 'Nouvelle piste', x: 10, y: 20, width: 360, height: 260, color: 'gold' });
    assert.deepEqual(createBoardFrame({ id: 'f2', x: 0, y: 0, title: 'X', color: 'blood', width: 500, height: 400 }),
        { id: 'f2', title: 'X', x: 0, y: 0, width: 500, height: 400, color: 'blood' });
    const base = createBoardFrame({ id: 'f', x: 0, y: 0 });
    assert.equal(resizeBoardFrame(base, 50, 10000).width, 120, 'minimum 120 en largeur');
    assert.equal(resizeBoardFrame(base, 50, 10000).height, 10000);
    assert.equal(resizeBoardFrame(base, 30000, 5).width, 20000);
    assert.equal(resizeBoardFrame(base, 30000, 5).height, 120, 'minimum 120 en hauteur');
    assert.equal(resizeBoardFrame(base, 200, 200).width, 200);
});

test('T-03 §2 mostRestrictiveZone : user:* > mj > commun', () => {
    assert.equal(mostRestrictiveZone(['commun', 'commun']), 'commun');
    assert.equal(mostRestrictiveZone(['commun', 'mj']), 'mj');
    assert.equal(mostRestrictiveZone(['mj', 'commun']), 'mj');
    assert.equal(mostRestrictiveZone(['commun', 'user:u1']), 'user:u1');
    assert.equal(mostRestrictiveZone(['mj', 'user:u1']), 'user:u1');
    assert.equal(mostRestrictiveZone([]), 'commun');
});

test('T-03 §2 cadres : couche arrière-plan, création « ＋ Cadre », édition, déplacement groupé, sauvegarde', async () => {
    const h = await mountWorkspace({ records: wsRecordsWithFrames() });
    const svg = await openBoard(h);
    const world = descendants(svg).find(e => classesOf(e).includes('enq-board-world'));
    const order = kids(world).map(k => String(attr(k, 'class') || k.className || ''));
    assert.ok(order[0].includes('enq-board-frames'), 'la couche des cadres est sous les liens et les nœuds');
    const f1 = descendants(svg).find(e => classesOf(e).includes('enq-board-frame') && labelOf(e) === 'Cadre : Piste du quai');
    assert.ok(f1, 'cadre rendu avec aria-label « Cadre : <titre> »');
    assert.ok(classesOf(f1).includes('enq-board-frame--gold'));
    assert.equal(attr(f1, 'role'), 'button');
    assert.equal(attr(f1, 'tabindex'), '0');
    assert.ok(descendants(f1).some(e => classesOf(e).includes('enq-board-frame-resize')), 'poignée de redimensionnement en desktop');
    const doc1 = nodeFor(svg, 'Gazette de la Cité'), doc2 = nodeFor(svg, 'Lettre anonyme');
    assert.equal(doc1.getAttribute('transform'), 'translate(420,330)');
    assert.equal(doc2.getAttribute('transform'), 'translate(900,900)');
    f1.dispatch('keydown', { key: 'ArrowRight' });
    await settle();
    assert.equal(attr(f1, 'transform'), 'translate(396,280)', 'le cadre a bougé');
    assert.equal(doc1.getAttribute('transform'), 'translate(436,330)', 'la carte dont le centre est dans le cadre suit le déplacement');
    assert.equal(doc2.getAttribute('transform'), 'translate(900,900)', 'la carte hors du cadre ne bouge pas');
    // Création via « ＋ Cadre » + petit dialogue titre/couleur.
    visibleButton(boardScope(h), '＋ Cadre').click();
    await settle();
    const dlg = openDialog(h.container, 'enq-board-frame-dialog');
    assert.ok(dlg, 'dialogue de création du cadre');
    descendants(dlg).find(e => tagOf(e) === 'input').value = 'Piste du port';
    descendants(dlg).find(e => tagOf(e) === 'select').value = 'blood';
    buttonsIn(dlg).find(b => textOf(b) === 'Enregistrer').click();
    await settle();
    const f3 = descendants(svg).find(e => labelOf(e) === 'Cadre : Piste du port');
    assert.ok(f3, 'cadre créé avec le titre saisi');
    assert.ok(classesOf(f3).includes('enq-board-frame--blood'));
    // Édition / suppression par Entrée sur le cadre.
    f3.dispatch('keydown', { key: 'Enter' });
    await settle();
    const dlg2 = openDialog(h.container, 'enq-board-frame-dialog');
    assert.ok(dlg2, 'Entrée rouvre le dialogue d’édition');
    buttonsIn(dlg2).find(b => textOf(b) === 'Supprimer').click();
    await settle();
    assert.equal(descendants(svg).filter(e => labelOf(e) === 'Cadre : Piste du port').length, 0, 'cadre supprimé');
    // Sauvegarde : les cadres sont persistés dans la disposition.
    const call = await saveDisposition(h);
    assert.equal(call.type, 'dispositions');
    assert.equal(call.zone, 'commun');
    assert.equal(call.id, 'dispG');
    assert.equal(call.baseRevision, 5);
    assert.deepEqual(call.body.frames.map(f => f.id).sort(), ['c1', 'c2']);
    assert.equal(call.body.frames.find(f => f.id === 'c1').x, 396, 'position du cadre déplacé enregistrée');
    h.view.unmount();
});

test('T-03 §2 mobile : cadres affichés sans poignée de redimensionnement ni bouton « ＋ Cadre »', async () => {
    const h = await mountWorkspace({ layout: 'mobile', records: wsRecordsWithFrames() });
    const svg = await openBoard(h);
    const frames = descendants(svg).filter(e => classesOf(e).includes('enq-board-frame'));
    assert.equal(frames.length, 2, 'les cadres restent affichés en mobile');
    assert.ok(frames.every(f => String(attr(f, 'aria-label') || '').startsWith('Cadre :')));
    assert.equal(descendants(svg).filter(e => classesOf(e).includes('enq-board-frame-resize')).length, 0, 'aucune poignée en mobile');
    assert.equal(visibleButton(boardScope(h), '＋ Cadre'), null, 'pas de bouton « ＋ Cadre » en mobile');
    h.view.unmount();
});

test('T-03 §3 mode « Relier deux cartes » : doc+doc → relation sémantique avec audience restrictive ; doc+PNJ → lien avec rôle', async () => {
    const h = await mountWorkspace({ records: wsRecordsMixedZones() });
    const svg = await openBoard(h);
    const linkBtn = visibleButton(boardScope(h), 'Relier deux cartes');
    assert.ok(linkBtn, 'bouton de mode « Relier deux cartes »');
    assert.equal(pressedOf(linkBtn), 'false');
    linkBtn.click();
    await settle();
    assert.equal(pressedOf(linkBtn), 'true', 'aria-pressed pendant le mode');
    const clickCard = el => el.dispatch('click', { clientX: 5, clientY: 5, detail: 1, button: 0 });
    clickCard(nodeFor(svg, 'Gazette de la Cité'));
    await settle();
    const status = descendants(boardScope(h)).find(e => attr(e, 'role') === 'status' && textOf(e).includes('seconde carte'));
    assert.ok(status, 'role="status" : « Sélectionnez la seconde carte… »');
    assert.match(textOf(status), /Gazette de la Cité/u);
    assert.match(textOf(status), /Échap pour annuler/u);
    clickCard(nodeFor(svg, 'Lettre anonyme'));
    await settle();
    assert.equal(pressedOf(linkBtn), 'false', 'mode quitté après le second clic');
    const dlg = openDialog(h.container, 'enq-link-composer');
    assert.ok(dlg, 'doc + doc : boîte de choix de la relation sémantique');
    // R-5 : la liste de natures est remplacée par « Comment ? » (Va avec / Confirme / Contredit) ; même intention :
    // deux documents → relation sémantique (Contredit = Contredit, Confirme = Appuie, Va avec = Complète).
    for (const label of ['Va avec', 'Confirme', 'Contredit']) assert.ok(howButton(dlg, label), 'choix ' + label);
    howButton(dlg, 'Contredit').click(); await settle();
    descendants(dlg).find(e => tagOf(e) === 'form').dispatch('submit');
    await settle();
    const rel = h.client.saves.filter(s => s.type === 'relations');
    assert.equal(rel.length, 1);
    assert.equal(rel[0].zone, 'commun');
    assert.equal(rel[0].body.nature, 'Contredit');
    assert.deepEqual([rel[0].body.a, rel[0].body.b].sort(), ['doc1', 'doc2']);
    // Audience restrictive : document commun + document mj → zone mj.
    linkBtn.click(); await settle();
    clickCard(nodeFor(svg, 'Gazette de la Cité')); await settle();
    clickCard(nodeFor(svg, 'Note secrète MJ')); await settle();
    const dlgMj = openDialog(h.container, 'enq-link-composer');
    assert.ok(dlgMj);
    howButton(dlgMj, 'Confirme').click(); await settle();
    descendants(dlgMj).find(e => tagOf(e) === 'form').dispatch('submit');
    await settle();
    const relMj = h.client.saves.filter(s => s.type === 'relations').at(-1);
    assert.equal(relMj.zone, 'mj', 'audience la plus restrictive entre commun et mj');
    // Document commun + document perso → user:<uid>.
    linkBtn.click(); await settle();
    clickCard(nodeFor(svg, 'Gazette de la Cité')); await settle();
    clickCard(nodeFor(svg, 'Croquis perso')); await settle();
    const dlgU = openDialog(h.container, 'enq-link-composer');
    // R-5 : « Renvoie à » n'existe plus dans « Comment ? » ; l'audience (user:u1) est testée avec « Va avec » (défaut).
    descendants(dlgU).find(e => tagOf(e) === 'form').dispatch('submit');
    await settle();
    assert.equal(h.client.saves.filter(s => s.type === 'relations').at(-1).zone, 'user:u1');
    // Document + PNJ : la boîte est pré-remplie, le lien simple porte le choix « Comment ? » en rôle.
    // R-5 : le champ libre « Rôle » (ex. « Suspect ») disparaît ; « Confirme » joue le même rôle d'exemple.
    linkBtn.click(); await settle();
    clickCard(nodeFor(svg, 'Gazette de la Cité')); await settle();
    clickCard(nodeFor(svg, 'Marchand Suspect')); await settle();
    const linkDlg = openDialog(h.container, 'enq-link-composer');
    assert.ok(linkDlg, 'doc + PNJ : boîte pré-remplie entre A et B');
    howButton(linkDlg, 'Confirme').click(); await settle();
    descendants(linkDlg).find(e => tagOf(e) === 'form').dispatch('submit');
    await settle();
    const link = h.client.saves.filter(s => s.type === 'liens').at(-1);
    assert.ok(link, 'lien simple créé');
    assert.equal(link.zone, 'commun');
    assert.equal(link.body.role, 'Confirme');
    assert.deepEqual([link.body.a, link.body.b].sort(), ['doc1', 'p1']);
    h.view.unmount();
});

test('T-03 §4 openNoteComposer : groupe → un seul save documents commun (origine contribution) ; perso → un seul save notes user:<uid>', async () => {
    const h = await mountWorkspace();
    await openBoard(h);
    // R-6 : « ＋ Note » est devenu « ＋ Ajouter au tableau », qui ouvre d'abord la feuille de trois choix ;
    // l'intention (écrire une note placée sur le tableau) est inchangée.
    const postIt = () => visibleButton(boardScope(h), '＋ Ajouter au tableau');
    const writeNote = async () => {
        postIt().click();
        await settle();
        const sheet = openDialog(h.container, 'enq-add-sheet');
        assert.ok(sheet, 'feuille d’ajout ouverte depuis le tableau');
        descendants(sheet).find(e => e.className === 'enq-add-choice').click();
        await settle();
    };
    assert.ok(postIt(), 'bouton « ＋ Ajouter au tableau » sur le tableau');
    await writeNote();
    let dlg = openDialog(h.container, 'enq-note-composer');
    assert.ok(dlg, 'composeur de note rapide ouvert depuis le tableau');
    descendants(dlg).find(e => tagOf(e) === 'textarea').value = 'Piste du port';
    descendants(dlg).find(e => tagOf(e) === 'form').dispatch('submit');
    await settle();
    const docs = h.client.saves.filter(s => s.type === 'documents');
    assert.equal(docs.length, 1, 'un seul save de type documents');
    assert.equal(docs[0].zone, 'commun');
    assert.equal(docs[0].body.origine, 'contribution', 'même enregistrement que « Partager une copie »');
    assert.equal(docs[0].body.texte, 'Piste du port');
    assert.equal(h.client.saves.filter(s => s.type === 'notes').length, 0, 'aucun autre chemin d’enregistrement');
    // « Ma vue perso » : défaut visibilite 'moi' → note privée. Le placement du post-it n'est pas
    // enregistré : le changement de vue demande confirmation (revue 10), on l'accepte ici.
    const previousConfirm = globalThis.confirm;
    globalThis.confirm = () => true;
    try { exactButton(boardScope(h), 'Ma vue perso').click(); } finally { globalThis.confirm = previousConfirm; }
    await settle();
    await writeNote();
    dlg = openDialog(h.container, 'enq-note-composer');
    assert.ok(dlg);
    descendants(dlg).find(e => tagOf(e) === 'textarea').value = 'Note perso';
    descendants(dlg).find(e => tagOf(e) === 'form').dispatch('submit');
    await settle();
    const notes = h.client.saves.filter(s => s.type === 'notes');
    assert.equal(notes.length, 1, 'un seul save de type notes');
    assert.equal(notes[0].zone, 'user:u1');
    assert.equal(notes[0].body.texte, 'Note perso');
    assert.equal(h.client.saves.filter(s => s.type === 'documents').length, 1, 'toujours un seul documents');
    h.view.unmount();
});


// =================================================================== revue T-03 — correctifs point par point
// Faux d3 minimal : uniquement ce que js/enquetes-board.js consomme (select/call/on, zoom, drag).
// Un drag factice se joue par mousedown/mousemove/mouseup dispatchés sur l'élément porteur du
// comportement, avec `this` = cet élément (comme le vrai d3-drag) et event.x/y explicites.
function fakeD3() {
    const attachDrag = (node, behavior) => {
        node.addEventListener('mousedown', event => {
            if (event.button != null && event.button !== 0) return;
            const point = ev => ({ x: ev.x ?? ev.clientX ?? 0, y: ev.y ?? ev.clientY ?? 0 });
            behavior.__emit('start', node, { identifier: 'mouse', ...point(event), sourceEvent: event });
            const move = ev => behavior.__emit('drag', node, { identifier: 'mouse', ...point(ev), sourceEvent: ev });
            const up = ev => {
                node.removeEventListener('mousemove', move);
                node.removeEventListener('mouseup', up);
                behavior.__emit('end', node, { identifier: 'mouse', ...point(ev), sourceEvent: ev });
            };
            node.addEventListener('mousemove', move);
            node.addEventListener('mouseup', up);
        });
    };
    const behavior = kind => {
        const handlers = {};
        const fn = selection => { if (kind === 'drag') for (const n of selection.nodes()) attachDrag(n, fn); };
        fn.container = () => fn;
        fn.clickDistance = () => fn;
        fn.subject = () => fn;
        fn.scaleExtent = () => fn;
        fn.extent = () => fn;
        fn.transform = () => {};
        fn.on = (name, value) => { const key = name.split('.')[0]; if (value) handlers[key] = value; else delete handlers[key]; return fn; };
        fn.__emit = (type, node, event) => { const h = handlers[type]; if (h) h.call(node, event); };
        return fn;
    };
    const selection = el => ({
        nodes: () => [el],
        call(fn, ...args) { fn(this, ...args); return this; },
        on() { return this; },
    });
    return {
        select: selection,
        drag: () => behavior('drag'),
        zoom: () => behavior('zoom'),
        zoomIdentity: { translate(x, y) { return { x, y, k: 1, scale(k) { this.k = k; return this; } }; } },
    };
}
const frameGroup = (svg, title) => descendants(svg).find(e => classesOf(e).includes('enq-board-frame') && labelOf(e) === 'Cadre : ' + title);
const dragPointer = (el, from, to) => {
    el.dispatch('mousedown', { x: from.x, y: from.y, button: 0 });
    el.dispatch('mousemove', { x: to.x, y: to.y });
    el.dispatch('mouseup', { x: to.x, y: to.y });
};

test('revue 1 : le drag du bandeau déplace le cadre et ses cartes ; le drag de la poignée redimensionne', async () => {
    const h = await mountBoard({ records: wsRecordsWithFrames(), d3Api: fakeD3() });
    const svg = h.svg();
    const frame = frameGroup(svg, 'Piste du quai');
    assert.ok(frame, 'cadre c1 rendu');
    assert.equal(attr(frame, 'transform'), 'translate(380,280)');
    const band = descendants(frame).find(e => classesOf(e).includes('enq-board-frame-band'));
    const handle = descendants(frame).find(e => classesOf(e).includes('enq-board-frame-resize'));
    assert.ok(band && handle, 'bandeau et poignée présents en desktop');
    const doc1 = nodeFor(svg, 'Gazette de la Cité'), p1 = nodeFor(svg, 'Marchand Suspect'), e1 = nodeFor(svg, 'Affaire du Quai');
    assert.equal(doc1.getAttribute('transform'), 'translate(420,330)');
    // e1 (400,300), doc1 (420,330) et p1 (700,320) sont dans le cadre c1 (380,280 → 740,540).
    dragPointer(band, { x: 380, y: 280 }, { x: 400, y: 300 });
    await settle();
    assert.equal(attr(frame, 'transform'), 'translate(400,300)', 'le cadre suit le drag du bandeau');
    assert.equal(e1.getAttribute('transform'), 'translate(420,320)', 'la carte dans le cadre suit');
    assert.equal(doc1.getAttribute('transform'), 'translate(440,350)');
    assert.equal(p1.getAttribute('transform'), 'translate(720,340)');
    dragPointer(handle, { x: 760, y: 560 }, { x: 800, y: 600 });
    await settle();
    const box = descendants(frame).find(e => classesOf(e).includes('enq-board-frame-box'));
    assert.equal(box.getAttribute('width'), '400', 'largeur redimensionnée (800 - 400)');
    assert.equal(box.getAttribute('height'), '300', 'hauteur redimensionnée (600 - 300)');
});

test('revue 2 : deux documents ne proposent que la relation sémantique, jamais « lien simple »', async () => {
    const h = await mountWorkspace({ records: wsRecordsMixedZones() });
    const svg = await openBoard(h);
    const linkBtn = visibleButton(boardScope(h), 'Relier deux cartes');
    linkBtn.click(); await settle();
    const clickCard = el => el.dispatch('click', { clientX: 5, clientY: 5, detail: 1, button: 0 });
    clickCard(nodeFor(svg, 'Gazette de la Cité')); await settle();
    clickCard(nodeFor(svg, 'Lettre anonyme')); await settle();
    const dlg = openDialog(h.container, 'enq-link-composer');
    assert.ok(dlg, 'doc + doc : boîte de choix ouverte');
    // R-5 : « Comment ? » remplace la liste de natures ; l'intention reste : deux documents → jamais de lien simple.
    assert.deepEqual(descendants(dlg).filter(e => classesOf(e).includes('enq-link-how-choice')).map(textOf), ['Va avec', 'Confirme', 'Contredit']);
    howButton(dlg, 'Confirme').click(); await settle();
    descendants(dlg).find(e => tagOf(e) === 'form').dispatch('submit');
    await settle();
    assert.equal(h.client.saves.filter(s => s.type === 'liens').length, 0, 'aucun lien simple créé');
    assert.equal(h.client.saves.filter(s => s.type === 'relations').length, 1, 'relation sémantique créée');
    h.view.unmount();
});

test('revue 3 : deux cartes non reliables (PNJ+PNJ) affichent un message en mots simples et ne créent rien', async () => {
    const h = await mountWorkspace();
    const svg = await openBoard(h);
    const linkBtn = visibleButton(boardScope(h), 'Relier deux cartes');
    linkBtn.click(); await settle();
    const clickCard = el => el.dispatch('click', { clientX: 5, clientY: 5, detail: 1, button: 0 });
    clickCard(nodeFor(svg, 'Marchand Suspect')); await settle();
    clickCard(nodeFor(svg, 'Témoin Discret')); await settle();
    // R-5 : la boîte unique « Relier » s'ouvre ; le bouton reste inactif et le soumettre ne crée rien.
    const dlg = openDialog(h.container, 'enq-link-composer');
    assert.ok(dlg, 'la boîte « Relier » s’ouvre entre les deux cartes');
    assert.match(textOf(dlg), /ne peuvent pas être reliées/i, 'message en mots simples, aucune cible choisie silencieusement');
    descendants(dlg).find(e => tagOf(e) === 'form').dispatch('submit');
    await settle();
    assert.equal(h.client.saves.filter(s => s.type === 'liens').length, 0, 'aucun lien créé');
    h.view.unmount();
});

test('revue 4 : en layout mobile, les flèches du clavier ne déplacent pas un cadre', async () => {
    const h = await mountBoard({ layout: 'mobile', records: wsRecordsWithFrames() });
    const svg = h.svg();
    const frame = frameGroup(svg, 'Piste du quai');
    assert.ok(frame);
    frame.dispatch('keydown', { key: 'ArrowRight' });
    await settle();
    assert.equal(attr(frame, 'transform'), 'translate(380,280)', 'cadre en lecture seule en mobile');
    frame.dispatch('keydown', { key: 'ArrowDown', shiftKey: true });
    await settle();
    assert.equal(attr(frame, 'transform'), 'translate(380,280)');
});

test('revue 5 : la sauvegarde de la disposition « commun » ne contient aucun id privé (user:*) ni mj', async () => {
    const h = await mountWorkspace({ records: wsRecordsMixedZones() });
    const svg = await openBoard(h);
    nodeFor(svg, 'Gazette de la Cité').dispatch('keydown', { key: 'ArrowRight' });
    await settle();
    const call = await saveDisposition(h);
    assert.equal(call.zone, 'commun');
    const ids = Object.keys(call.body.positions);
    for (const id of ['n1', 'doc7', 'doc6']) assert.ok(!ids.includes(id), id + ' (zone privée ou mj) absent de la disposition commun');
    assert.ok(ids.includes('doc1') && ids.includes('e1'), 'les ids commun sont conservés');
    assert.deepEqual((call.body.frames || []).map(f => f.id).sort(), ['c1', 'c2'], 'les cadres ne reprennent aucun id de carte');
    h.view.unmount();
});

test('revue 6 : titre de cadre tronqué à 80 caractères et 31e cadre refusé avec un message', async () => {
    assert.equal(createBoardFrame({ id: 'f', title: 'x'.repeat(120) }).title.length, 80, 'le modèle tronque le titre à 80 caractères');
    const records = wsRecordsWithFrames();
    records.find(r => r.id === 'dispG').frames = Array.from({ length: 30 }, (_, i) =>
        ({ id: 'c' + i, title: 'Cadre ' + i, x: i * 10, y: 0, width: 360, height: 260, color: 'gold' }));
    const h = await mountWorkspace({ records });
    const svg = await openBoard(h);
    const count = () => descendants(svg).filter(e => classesOf(e).includes('enq-board-frame') && labelOf(e).startsWith('Cadre :')).length;
    assert.equal(count(), 30);
    visibleButton(boardScope(h), '＋ Cadre').click();
    await settle();
    const dlg = openDialog(h.container, 'enq-board-frame-dialog');
    assert.ok(dlg);
    descendants(dlg).find(e => tagOf(e) === 'input').value = 'Cadre de trop';
    buttonsIn(dlg).find(b => textOf(b) === 'Enregistrer').click();
    await settle();
    assert.equal(count(), 30, 'aucun 31e cadre créé');
    assert.match(textOf(dlg), /30/, 'message en mots simples mentionnant la limite de 30 cadres');
    buttonsIn(dlg).find(b => textOf(b) === 'Annuler').click();
    await settle();
    frameGroup(svg, 'Cadre 0').dispatch('keydown', { key: 'Enter' });
    await settle();
    const dlg2 = openDialog(h.container, 'enq-board-frame-dialog');
    assert.ok(dlg2);
    descendants(dlg2).find(e => tagOf(e) === 'input').value = 'y'.repeat(100);
    buttonsIn(dlg2).find(b => textOf(b) === 'Enregistrer').click();
    await settle();
    assert.equal(labelOf(frameGroup(svg, 'y'.repeat(80))), 'Cadre : ' + 'y'.repeat(80), 'titre affiché tronqué à 80');
    const call = await saveDisposition(h);
    assert.equal(call.body.frames.find(f => f.id === 'c0').title.length, 80, 'titre enregistré tronqué à 80');
    h.view.unmount();
});

test('revue 7 : le déplacement groupé d’un cadre ne suit que les cartes visibles', async () => {
    const h = await mountBoard({ records: wsRecordsWithFrames() });
    const svg = h.svg();
    const piecesFilter = buttonsIn(h.container).find(b => textOf(b) === 'Documents');
    piecesFilter.click(); await settle();
    const frame = frameGroup(svg, 'Piste du quai');
    const doc1 = nodeFor(svg, 'Gazette de la Cité'), p1 = nodeFor(svg, 'Marchand Suspect');
    frame.dispatch('keydown', { key: 'ArrowRight' });
    await settle();
    assert.equal(attr(frame, 'transform'), 'translate(396,280)', 'le cadre a bougé');
    assert.equal(doc1.getAttribute('transform'), 'translate(420,330)', 'carte dont le calque est masqué : non déplacée');
    assert.equal(p1.getAttribute('transform'), 'translate(716,320)', 'carte visible dans le cadre : déplacée avec lui');
});

test('revue 8 : un post-it placé avant l’arrivée de sa carte affiche « Modifications non enregistrées »', async () => {
    const h = await mountBoard({ records: wsRecords() });
    const dirty = () => descendants(h.container).find(e => classesOf(e).includes('enq-board-dirty'));
    assert.ok(dirty(), 'indicateur présent');
    assert.equal(isHidden(dirty()), true, 'rien à enregistrer au départ');
    h.board.setCardPosition('note-arrivee-apres', { x: 50, y: 60 });
    await settle();
    assert.equal(isHidden(dirty()), false, 'placement en attente de la carte = modifications non enregistrées');
});

test('revue 9 : « Garder mes déplacements » ne réapplique que les cartes déplacées et les cadres modifiés localement', async () => {
    const records = wsRecords();
    records.push({ id: 'dispG', type: 'dispositions', zone: 'commun', enquete: 'e1', authorUid: 'gm', revision: 5,
        positions: { e1: [100, 100], doc1: [200, 200] },
        frames: [{ id: 'c1', title: 'Piste du quai', x: 380, y: 280, width: 360, height: 260, color: 'gold' },
            { id: 'c2', title: 'Piste du conseil', x: 1000, y: 600, width: 360, height: 260, color: 'blood' }] });
    let fail = true;
    const h = await mountWorkspace({
        records,
        saveHook: async cmd => {
            if (fail && cmd.type === 'dispositions') {
                fail = false;
                const e = new Error('Conflit de révision'); e.code = 'aborted';
                e.current = { id: 'dispG', type: 'dispositions', zone: 'commun', enquete: 'e1', revision: 6,
                    positions: { e1: [500, 500], doc1: [600, 600], doc2: [700, 700] },
                    frames: [{ id: 'c1', title: 'Piste du quai déplacée', x: 900, y: 900, width: 360, height: 260, color: 'gold' },
                        { id: 'c2', title: 'Piste du conseil', x: 1000, y: 600, width: 360, height: 260, color: 'blood' },
                        { id: 'c3', title: 'Cadre arrivé', x: 0, y: 0, width: 360, height: 260, color: 'neutre' }] };
                throw e;
            }
        },
    });
    const svg = await openBoard(h);
    nodeFor(svg, 'Gazette de la Cité').dispatch('keydown', { key: 'ArrowRight' });
    await settle();
    frameGroup(svg, 'Piste du conseil').dispatch('keydown', { key: 'Enter' });
    await settle();
    const dlg = openDialog(h.container, 'enq-board-frame-dialog');
    buttonsIn(dlg).find(b => textOf(b) === 'Supprimer').click();
    await settle();
    visibleButton(boardScope(h), 'Enregistrer la disposition').click();
    await settle();
    const conflict = openDialog(h.container, 'enq-board-conflict');
    assert.ok(conflict, 'conflit affiché');
    buttonsIn(conflict).find(b => textOf(b) === 'Garder mes déplacements').click();
    await settle();
    const calls = h.client.saves.filter(s => s.type === 'dispositions');
    assert.equal(calls.length, 2, 'tentative rejetée + réapplication');
    const reapply = calls[1];
    assert.equal(reapply.id, 'dispG');
    assert.equal(reapply.baseRevision, 6, 'réapplication sur la révision reçue');
    assert.deepEqual(reapply.body.positions.doc1, [216, 200], 'seule la carte déplacée localement est réappliquée');
    assert.deepEqual(reapply.body.positions.e1, [500, 500], 'carte non déplacée : la position reçue est conservée');
    assert.deepEqual(reapply.body.positions.doc2, [700, 700], 'carte absente localement : la position reçue est conservée');
    assert.deepEqual(reapply.body.frames.map(f => f.id).sort(), ['c1', 'c3'],
        'c2 supprimé localement ne revient pas ; c3 arrivé entre-temps est conservé');
    const c1 = reapply.body.frames.find(f => f.id === 'c1');
    assert.deepEqual([c1.x, c1.y, c1.title], [900, 900, 'Piste du quai déplacée'],
        'c1 non touché localement : la version reçue est conservée');
    h.view.unmount();
});

// ------------------------------------------------------------------ défauts mineurs relevés en relecture (lot 1)
const conflictError = current => { const e = new Error('Conflit de révision'); e.code = 'aborted'; e.current = current; return e; };

test('revue 10 : changer de vue avec des modifications non enregistrées demande confirmation', async () => {
    const h = await mountWorkspace();
    await openBoard(h);
    const asked = [];
    const previous = globalThis.confirm;
    let answer = false;
    globalThis.confirm = text => { asked.push(text); return answer; };
    try {
        const scope = () => boardScope(h);
        const dirty = () => descendants(scope()).find(e => classesOf(e).includes('enq-board-dirty'));
        // Sans modification : aucune question.
        visibleButton(scope(), 'Ma vue perso').click(); await settle();
        assert.equal(asked.length, 0, 'aucune question sans modification');
        visibleButton(scope(), 'Tableau du groupe').click(); await settle();
        assert.equal(asked.length, 0);
        const card = nodeFor(h.svg(), 'Gazette de la Cité');
        card.dispatch('keydown', { key: 'ArrowRight' }); await settle();
        const moved = card.getAttribute('transform');
        visibleButton(scope(), 'Ma vue perso').click(); await settle();
        assert.equal(asked.length, 1, 'une question avant de perdre les modifications');
        assert.match(asked[0], /non enregistrées/u);
        assert.equal(pressedOf(visibleButton(scope(), 'Tableau du groupe')), 'true', 'refus : la vue ne change pas');
        assert.equal(isHidden(dirty()), false, 'refus : les modifications restent signalées');
        assert.equal(nodeFor(h.svg(), 'Gazette de la Cité').getAttribute('transform'), moved, 'refus : la carte garde sa place');
        answer = true;
        visibleButton(scope(), 'Ma vue perso').click(); await settle();
        assert.equal(asked.length, 2);
        assert.equal(pressedOf(visibleButton(scope(), 'Ma vue perso')), 'true', 'accord : la vue change');
    } finally {
        globalThis.confirm = previous;
        h.view.unmount();
    }
});

test('revue 11 : un second conflit pendant « Garder mes déplacements » rouvre le choix', async () => {
    let n = 0;
    const h = await mountBoard({ saveHook: async cmd => {
        if (cmd.type === 'dispositions') throw conflictError({ id: 'dispX', type: 'dispositions', zone: cmd.zone, enquete: 'e1', revision: ++n, positions: {}, frames: [] });
    } });
    nodeFor(h.svg(), 'Gazette de la Cité').dispatch('keydown', { key: 'ArrowRight' });
    await settle();
    buttonsIn(h.container).find(b => textOf(b) === 'Enregistrer la disposition').click();
    await settle();
    const first = openDialog(h.container, 'enq-board-conflict');
    assert.ok(first, 'premier conflit affiché');
    buttonsIn(first).find(b => textOf(b) === 'Garder mes déplacements').click();
    await settle();
    const second = openDialog(h.container, 'enq-board-conflict');
    assert.ok(second, 'le second conflit rouvre le dialogue à deux choix');
    assert.notEqual(second, first);
    assert.deepEqual(h.errors, [], 'pas seulement un message d’erreur');
    buttonsIn(second).find(b => textOf(b) === 'Garder mes déplacements').click();
    await settle();
    const calls = h.client.saves.filter(s => s.type === 'dispositions');
    assert.equal(calls.at(-1).baseRevision, 2, 'la nouvelle tentative part de la dernière révision reçue');
    assert.ok(calls.at(-1).body.positions.doc1, 'les déplacements locaux sont toujours réappliqués');
});

test('revue 12 : un post-it dont la carte arrive après coup est réappliqué après conflit', async () => {
    let fail = true;
    const records = boardRecords();
    const h = await mountBoard({ records, saveHook: async cmd => {
        if (fail && cmd.type === 'dispositions') { fail = false; throw conflictError({ id: 'dispX', type: 'dispositions', zone: cmd.zone, enquete: 'e1', revision: 4, positions: { docTard: [999, 999] }, frames: [] }); }
    } });
    h.board.setCardPosition('docTard', { x: 50, y: 60 });
    await settle();
    const next = [...records, piece('docTard', 'Pièce arrivée tard'), link('lTard', 'e1', 'docTard')];
    h.board.update({ enquete: next.find(r => r.id === 'e1'), records: next, pnjs: boardPnjs(), linksIndex: buildLinksIndex(next) });
    await settle();
    assert.equal(nodeFor(h.svg(), 'Pièce arrivée tard').getAttribute('transform'), 'translate(50,60)');
    buttonsIn(h.container).find(b => textOf(b) === 'Enregistrer la disposition').click();
    await settle();
    const dlg = openDialog(h.container, 'enq-board-conflict');
    assert.ok(dlg);
    buttonsIn(dlg).find(b => textOf(b) === 'Garder mes déplacements').click();
    await settle();
    const last = h.client.saves.filter(s => s.type === 'dispositions').at(-1);
    assert.equal(last.baseRevision, 4);
    assert.deepEqual(last.body.positions.docTard, [50, 60], 'la position du post-it prime sur la version reçue');
});

test('revue 13 : la fusion après conflit ne dépasse jamais 30 cadres', async () => {
    let fail = true;
    const received = Array.from({ length: 30 }, (_, i) => ({ id: 'r' + i, title: 'Reçu ' + i, x: i * 10, y: 0, width: 360, height: 260, color: 'gold' }));
    const h = await mountBoard({ saveHook: async cmd => {
        if (fail && cmd.type === 'dispositions') { fail = false; throw conflictError({ id: 'dispX', type: 'dispositions', zone: cmd.zone, enquete: 'e1', revision: 2, positions: {}, frames: received }); }
    } });
    buttonsIn(h.container).find(b => textOf(b) === '＋ Cadre').click();
    await settle();
    const frameDlg = openDialog(h.container, 'enq-board-frame-dialog');
    assert.ok(frameDlg);
    descendants(frameDlg).find(e => tagOf(e) === 'input').value = 'Cadre local';
    buttonsIn(frameDlg).find(b => textOf(b) === 'Enregistrer').click();
    await settle();
    buttonsIn(h.container).find(b => textOf(b) === 'Enregistrer la disposition').click();
    await settle();
    const dlg = openDialog(h.container, 'enq-board-conflict');
    assert.ok(dlg);
    buttonsIn(dlg).find(b => textOf(b) === 'Garder mes déplacements').click();
    await settle();
    const calls = h.client.saves.filter(s => s.type === 'dispositions');
    assert.ok(calls.every(c => (c.body.frames || []).length <= 30), 'aucun envoi de plus de 30 cadres');
    assert.equal(calls.length, 1, 'la fusion trop grande n’est pas envoyée');
    assert.match(String(h.errors.at(-1)?.message || ''), /30/u, 'message en mots simples mentionnant la limite');
    const dirty = descendants(h.container).find(e => classesOf(e).includes('enq-board-dirty'));
    assert.equal(isHidden(dirty), false, 'les modifications locales restent à enregistrer');
});

test('revue 14 (recette) : chaque couleur proposée pour un cadre porte un libellé lisible', async () => {
    const h = await mountBoard();
    buttonsIn(h.container).find(b => textOf(b) === '＋ Cadre').click();
    await settle();
    const dlg = openDialog(h.container, 'enq-board-frame-dialog');
    assert.ok(dlg);
    const options = descendants(dlg).filter(e => tagOf(e) === 'option');
    assert.equal(options.length, 6, 'six couleurs proposées');
    for (const option of options) assert.ok(textOf(option).trim(), 'option « ' + option.value + ' » sans libellé visible');
    assert.equal(new Set(options.map(o => textOf(o))).size, 6, 'libellés distincts');
});
