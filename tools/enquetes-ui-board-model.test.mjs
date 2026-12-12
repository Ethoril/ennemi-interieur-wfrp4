// Tests d'acceptation de T-02a : modèle pur et mise en page du Tableau de liège.
// Données génériques uniquement. Le module js/enquetes-board-model.js est écrit après ces tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildLinksIndex, dossierPieces } from '../js/enquetes-view-model.js';
import { buildBoardModel, computeAutoLayout, computeFitTransform, sanitizeBoardPositions }
    from '../js/enquetes-board-model.js';
// Import par espace de noms : un export manquant fait échouer les tests concernés sans casser les autres.
import * as boardModelModule from '../js/enquetes-board-model.js';
import { normalizeRecord } from '../functions/src/enquetes/domain.mjs';

const LONG = 'mot '.repeat(80); // 320 caractères
const ALL_TYPES = { documents: true, pnjs: true, notes: true, enquetes: true, relations: true };

// ---------------------------------------------------------------- données
function makeFixture() {
    const records = [
        { id: 'e1', type: 'enquetes', zone: 'commun', titre: 'Dossier A', etat: 'Ouverte', ordre: ['d2', 'd1'] },
        { id: 'e2', type: 'enquetes', zone: 'commun', titre: 'Dossier lié', etat: 'En pause', ordre: [] },
        { id: 'e3', type: 'enquetes', zone: 'commun', titre: 'Dossier sans rapport', etat: 'Ouverte', ordre: [] },
        { id: 'd1', type: 'documents', zone: 'commun', titre: 'Pièce un', description: LONG, texte: LONG,
            origine: 'piece', categorie: 'Lettre', files: ['f1', 'f2'] },
        { id: 'd2', type: 'documents', zone: 'commun', titre: 'Pièce deux', description: 'Court résumé.',
            texte: 'Court résumé.', origine: 'piece', categorie: 'Rapport', files: [] },
        { id: 'd3', type: 'documents', zone: 'user:a', titre: 'Pièce trois', description: 'Contribution.',
            origine: 'contribution', categorie: 'Carte' },
        { id: 'd4', type: 'documents', zone: 'commun', titre: 'Pièce quatre', description: 'Avec fichier.',
            origine: 'piece', categorie: 'Photo', files: ['f9'] },
        { id: 'dx', type: 'documents', zone: 'commun', titre: 'Pièce hors dossier', description: 'Hors dossier.',
            origine: 'piece', categorie: 'Lettre', files: [] },
        { id: 'n1', type: 'notes', zone: 'user:a', titre: 'Idée', texte: LONG },
        { id: 'n2', type: 'notes', zone: 'user:a', texte: 'Penser à vérifier.' },
        { id: 'nx', type: 'notes', zone: 'user:a', texte: 'Note hors dossier.' },
        { id: 'l-e2', type: 'liens', zone: 'commun', a: 'e1', b: 'e2', role: '' },
        { id: 'l-d1', type: 'liens', zone: 'commun', a: 'e1', b: 'd1', role: '' },
        { id: 'l-d2', type: 'liens', zone: 'commun', a: 'e1', b: 'd2', role: '' },
        { id: 'l-d3', type: 'liens', zone: 'user:a', a: 'e1', b: 'd3', role: '' },
        { id: 'l-d4', type: 'liens', zone: 'commun', a: 'e1', b: 'd4', role: '' },
        { id: 'l-p1', type: 'liens', zone: 'commun', a: 'e1', b: 'p1', role: 'Suspect' },
        { id: 'l-p2', type: 'liens', zone: 'commun', a: 'p2', b: 'e1', role: 'Témoin' },
        { id: 'l-p3', type: 'liens', zone: 'commun', a: 'e1', b: 'p3' },
        { id: 'l-p5', type: 'liens', zone: 'commun', a: 'e1', b: 'p5', role: 'Complice' },
        { id: 'l-n1', type: 'liens', zone: 'user:a', a: 'e1', b: 'n1', role: '' },
        { id: 'l-n2', type: 'liens', zone: 'user:a', a: 'n2', b: 'e1', role: '' },
        { id: 'l-d1d2', type: 'liens', zone: 'commun', a: 'd1', b: 'd2', role: 'Même main' },
        { id: 'r1', type: 'relations', zone: 'commun', a: 'd1', b: 'd2', nature: 'Appuie' },
        { id: 'r2', type: 'relations', zone: 'commun', a: 'd1', b: 'd2', nature: 'Contredit' },
        { id: 'r3', type: 'relations', zone: 'commun', a: 'd2', b: 'd3', nature: 'Complète' },
        { id: 'r4', type: 'relations', zone: 'commun', a: 'd3', b: 'd4', nature: 'Renvoie à' },
        { id: 'r5', type: 'relations', zone: 'commun', a: 'd1', b: 'dx', nature: 'Appuie' },
    ];
    const pnjs = [
        { id: 'p1', type: 'pnjs', zone: 'commun', nom: 'Personnage Un', statut: 'Actif', vivant: true,
            lieu: 'Quartier nord', imagePath: 'img/un.png', imageUrl: 'https://example.invalid/un.png' },
        { id: 'p2', type: 'pnjs', zone: 'commun', nom: 'Personnage Deux', statut: 'Inconnu', vivant: true,
            lieu: 'Port', image: { path: 'img/deux.png' } },
        { id: 'p3', type: 'pnjs', zone: 'commun', nom: 'Personnage Trois', statut: 'Actif', vivant: true },
        { id: 'p4', type: 'pnjs', zone: 'commun', nom: 'Personnage non lié', vivant: true },
        { id: 'p5', type: 'pnjs', zone: 'mj', nom: 'Personnage Cinq', statut: 'Disparu', vivant: false },
    ];
    const enquete = records[0];
    return { enquete, records, pnjs, linksIndex: buildLinksIndex(records) };
}

function build(fx, visibleTypes) {
    const input = { enquete: fx.enquete, records: fx.records, pnjs: fx.pnjs, linksIndex: fx.linksIndex };
    if (visibleTypes !== undefined) input.visibleTypes = visibleTypes;
    return buildBoardModel(input);
}

/** Grand tableau générique : 1 racine + enquêtes liées + documents + PNJ + notes. */
function makeBig({ docs = 6, pnjCount = 5, notes = 3, enq = 2 } = {}) {
    const records = [{ id: 'root', type: 'enquetes', zone: 'commun', titre: 'Racine', etat: 'Ouverte',
        ordre: [] }];
    const pnjs = [];
    const link = (id, b, role = '') => records.push({ id: `l-${id}`, type: 'liens', zone: 'commun',
        a: 'root', b, role });
    for (let i = 0; i < enq; i++) {
        records.push({ id: `eq${i}`, type: 'enquetes', zone: 'commun', titre: `Enquête ${i}`, etat: 'Ouverte', ordre: [] });
        link(`eq${i}`, `eq${i}`);
    }
    for (let i = 0; i < docs; i++) {
        records.push({ id: `doc${i}`, type: 'documents', zone: 'commun', titre: `Pièce ${i}`,
            description: LONG, origine: 'piece', categorie: 'Lettre', files: i % 2 ? ['f'] : [] });
        link(`doc${i}`, `doc${i}`);
        if (i > 0) records.push({ id: `rel${i}`, type: 'relations', zone: 'commun', a: `doc${i - 1}`,
            b: `doc${i}`, nature: i % 2 ? 'Appuie' : 'Complète' });
    }
    for (let i = 0; i < pnjCount; i++) {
        pnjs.push({ id: `pnj${i}`, type: 'pnjs', zone: 'commun', nom: `PNJ ${i}`, vivant: true });
        link(`pnj${i}`, `pnj${i}`, 'Témoin');
    }
    for (let i = 0; i < notes; i++) {
        records.push({ id: `note${i}`, type: 'notes', zone: 'user:a', texte: LONG });
        link(`note${i}`, `note${i}`);
    }
    return { enquete: records[0], records, pnjs, linksIndex: buildLinksIndex(records) };
}

// ---------------------------------------------------------------- aides
function deepFreeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        Object.freeze(value);
        if (value instanceof Map) value.forEach((v, k) => { deepFreeze(k); deepFreeze(v); });
        else if (value instanceof Set) value.forEach(v => deepFreeze(v));
        else Object.values(value).forEach(deepFreeze);
    }
    return value;
}
const snapshot = value => JSON.stringify(value, (k, v) =>
    v instanceof Map ? { __map: [...v.entries()] } : v instanceof Set ? { __set: [...v] } : v);

const nodeById = (model, id) => model.nodes.find(n => n.id === id);
const nodeIds = model => new Set(model.nodes.map(n => n.id));

const endId = v => (v && typeof v === 'object' ? v.id : v);
function endpoints(edge) {
    for (const [s, t] of [['source', 'target'], ['from', 'to'], ['a', 'b'], ['sourceId', 'targetId'],
        ['fromId', 'toId']]) {
        if (edge[s] !== undefined && edge[t] !== undefined) return [endId(edge[s]), endId(edge[t])];
    }
    assert.fail(`Impossible de lire les extrémités de l'arête ${JSON.stringify(edge)}`);
}
const pairKey = (a, b) => [a, b].sort().join('|');
const edgePair = edge => pairKey(...endpoints(edge));
const edgesBetween = (model, a, b) => model.edges.filter(e => edgePair(e) === pairKey(a, b));

function midpointOf(edge) {
    const fin = o => o && Number.isFinite(o.x) && Number.isFinite(o.y);
    for (const key of ['mid', 'midpoint', 'midPoint', 'labelPoint', 'labelPosition', 'labelPos', 'center']) {
        if (fin(edge[key])) return edge[key];
    }
    for (const [kx, ky] of [['midX', 'midY'], ['mx', 'my'], ['labelX', 'labelY'], ['midpointX', 'midpointY']]) {
        if (Number.isFinite(edge[kx]) && Number.isFinite(edge[ky])) return { x: edge[kx], y: edge[ky] };
    }
    const generic = Object.entries(edge).find(([k, v]) => !/^(source|target|from|to|a|b)$/.test(k) && fin(v));
    return generic ? generic[1] : null;
}

/** Position d'un nœud dans le résultat de computeAutoLayout (Map, objet indexé par id, ou tableau). */
function posOf(result, id) {
    const src = result?.positions ?? result;
    let p;
    if (src instanceof Map) p = src.get(id);
    else if (Array.isArray(src)) p = src.find(n => n.id === id);
    else p = src?.[id];
    assert.ok(p && typeof p === 'object', `position absente pour ${id}`);
    return p;
}

function assertNoOverlap(nodes, result, gap = 12) {
    const boxes = nodes.map(n => {
        const p = posOf(result, n.id);
        return { id: n.id, x: p.x, y: p.y, w: n.width, h: n.height };
    });
    for (const b of boxes) {
        for (const k of ['x', 'y', 'w', 'h']) assert.ok(Number.isFinite(b[k]), `${b.id}.${k} non fini`);
        assert.ok(Math.abs(b.x) <= 100000 && Math.abs(b.y) <= 100000, `${b.id} hors bornes`);
    }
    for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i], b = boxes[j];
            const sepX = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
            const sepY = Math.abs(a.y - b.y) - (a.h + b.h) / 2;
            assert.ok(sepX >= gap - 1e-6 || sepY >= gap - 1e-6,
                `chevauchement ou marge < ${gap}px entre ${a.id} et ${b.id} (sepX=${sepX}, sepY=${sepY})`);
        }
    }
}

// ================================================================ buildBoardModel
test('buildBoardModel : contenu — enquête racine, pièces numérotées, PNJ avec rôle, notes privées', () => {
    const fx = makeFixture();
    const model = build(fx);
    assert.ok(Array.isArray(model.nodes) && Array.isArray(model.edges));

    const root = nodeById(model, 'e1');
    assert.ok(root, 'enquête racine présente');
    assert.equal(root.isRoot, true);
    assert.equal(root.titre, 'Dossier A');
    assert.equal(root.etat, 'Ouverte');
    assert.equal(root.zone, 'commun');

    const e2 = nodeById(model, 'e2');
    assert.ok(e2, 'enquête liée présente');
    assert.ok(!e2.isRoot);
    assert.equal(e2.titre, 'Dossier lié');

    // Entités non liées au dossier : absentes.
    for (const id of ['e3', 'dx', 'p4', 'nx']) assert.equal(nodeById(model, id), undefined, `${id} ne doit pas apparaître`);
    // Entités liées : présentes (hors filtre).
    for (const id of ['d1', 'd2', 'd3', 'd4', 'p1', 'p2', 'p3', 'p5', 'n1', 'n2']) {
        assert.ok(nodeById(model, id), `${id} doit apparaître`);
    }
    assert.equal(model.nodes.length, 12);
    assert.equal(new Set(model.nodes.map(n => n.id)).size, model.nodes.length, 'identifiants uniques');

    // Numérotation conforme à dossierPieces.
    const pieces = dossierPieces(fx.enquete, fx.records, fx.linksIndex);
    assert.equal(pieces.length, 4);
    for (const p of pieces) assert.equal(nodeById(model, p.record.id).numero, p.numero);
    assert.equal(nodeById(model, 'd2').numero, 1);
    assert.equal(nodeById(model, 'd1').numero, 2);

    // Champs documents.
    const d1 = nodeById(model, 'd1');
    assert.equal(d1.titre, 'Pièce un');
    assert.equal(d1.categorie, 'Lettre');
    assert.equal(d1.origine, 'piece');
    assert.equal(d1.zone, 'commun');
    assert.equal(nodeById(model, 'd3').origine, 'contribution');
    assert.equal(nodeById(model, 'd3').zone, 'user:a');

    // PNJ : champs et rôle issu du lien enquête ↔ pnj (quel que soit le sens du lien).
    const p1 = nodeById(model, 'p1');
    assert.equal(p1.nom, 'Personnage Un');
    assert.equal(p1.role, 'Suspect');
    assert.equal(p1.statut, 'Actif');
    assert.equal(p1.vivant, true);
    assert.equal(p1.lieu, 'Quartier nord');
    assert.equal(p1.zone, 'commun');
    assert.equal(p1.imageUrl, 'https://example.invalid/un.png');
    assert.equal(nodeById(model, 'p2').role, 'Témoin');
    assert.ok(!nodeById(model, 'p3').role, 'rôle vide si le lien n\'en porte pas');
    assert.equal(nodeById(model, 'p5').role, 'Complice');
    assert.equal(nodeById(model, 'p5').vivant, false);
    assert.equal(nodeById(model, 'p5').zone, 'mj');

    // Notes : toujours privées.
    for (const id of ['n1', 'n2']) assert.equal(nodeById(model, id).private, true, `${id}.private`);
    assert.equal(nodeById(model, 'n1').titre, 'Idée');
});

test('buildBoardModel : dimensions de boîte par type', () => {
    const model = build(makeFixture());
    const dims = id => { const n = nodeById(model, id); return [n.width, n.height]; };
    assert.deepEqual(dims('e1'), [220, 100]);
    assert.deepEqual(dims('e2'), [220, 100]);
    assert.deepEqual(dims('d1'), [210, 124], 'document avec fichiers');
    assert.deepEqual(dims('d4'), [210, 124], 'document avec un fichier');
    assert.deepEqual(dims('d2'), [210, 96], 'document files: []');
    assert.deepEqual(dims('d3'), [210, 96], 'document sans files');
    for (const id of ['p1', 'p2', 'p3', 'p5']) {
        assert.deepEqual(dims(id), [150, 104], `${id} boîte englobante`);
        assert.equal(nodeById(model, id).radius, 32, `${id} rayon`);
    }
    assert.deepEqual(dims('n1'), [185, 106]);
    assert.deepEqual(dims('n2'), [185, 106]);
});

test('buildBoardModel : extraits (90 / 100 caractères), firstFileId et imagePath', () => {
    const model = build(makeFixture());
    const d1 = nodeById(model, 'd1').excerpt;
    assert.equal(typeof d1, 'string');
    assert.ok(d1.length > 0 && d1.length <= 90, `extrait document = ${d1.length}`);
    assert.ok(d1.startsWith('mot'));
    const n1 = nodeById(model, 'n1').excerpt;
    assert.equal(typeof n1, 'string');
    assert.ok(n1.length > 0 && n1.length <= 100, `extrait note = ${n1.length}`);
    assert.ok(n1.startsWith('mot'));
    assert.ok(nodeById(model, 'd2').excerpt.includes('Court résumé'), 'texte court conservé');
    assert.ok(nodeById(model, 'n2').excerpt.includes('Penser à vérifier'), 'note courte conservée');

    assert.equal(nodeById(model, 'd1').firstFileId, 'f1');
    assert.equal(nodeById(model, 'd4').firstFileId, 'f9');
    assert.ok(nodeById(model, 'd2').firstFileId == null, 'files vide');
    assert.ok(nodeById(model, 'd3').firstFileId == null, 'files absent');

    assert.equal(nodeById(model, 'p1').imagePath, 'img/un.png', 'pnj.imagePath');
    assert.equal(nodeById(model, 'p2').imagePath, 'img/deux.png', 'repli sur pnj.image.path');
    assert.equal(nodeById(model, 'p3').imagePath, null, 'aucune image → null');
});

test('buildBoardModel : arêtes de relation (Appuie / Contredit / Complète / Renvoie à)', () => {
    const model = build(makeFixture());
    const relations = model.edges.filter(e => e.kind === 'relation');
    assert.equal(relations.length, 4, 'la relation vers un document hors dossier est ignorée');

    const find = (nature, a, b) => {
        const found = relations.filter(e => e.nature === nature && edgePair(e) === pairKey(a, b));
        assert.equal(found.length, 1, `arête ${nature} ${a}-${b}`);
        return found[0];
    };
    const appuie = find('Appuie', 'd1', 'd2');
    const contredit = find('Contredit', 'd1', 'd2');
    const complete = find('Complète', 'd2', 'd3');
    const renvoie = find('Renvoie à', 'd3', 'd4');

    assert.equal(appuie.semantic, 'supports');
    assert.equal(contredit.semantic, 'opposes');
    assert.equal(complete.semantic, 'completes');
    assert.equal(renvoie.semantic, 'references');

    assert.equal(contredit.dashed, true);
    for (const e of [appuie, complete, renvoie]) assert.ok(!e.dashed, `${e.nature} non pointillée`);
    for (const e of relations) {
        assert.equal(e.directed, true);
        assert.equal(e.label, e.nature);
    }
    // Aucune arête vers un nœud absent.
    const ids = nodeIds(model);
    for (const e of model.edges) for (const id of endpoints(e)) assert.ok(ids.has(id), `extrémité ${id} inconnue`);
});

test('buildBoardModel : arêtes de lien (rôle, privé, non orienté)', () => {
    const fx = makeFixture();
    const model = build(fx);
    const ids = nodeIds(model);
    const expected = fx.records.filter(r => r.type === 'liens' && ids.has(r.a) && ids.has(r.b));
    const links = model.edges.filter(e => e.kind === 'link');
    assert.equal(expected.length, 12);
    assert.equal(links.length, expected.length);

    for (const lien of expected) {
        const found = links.filter(e => edgePair(e) === pairKey(lien.a, lien.b));
        assert.equal(found.length, 1, `lien ${lien.id}`);
        const edge = found[0];
        assert.equal(edge.label, lien.role || '', `label ${lien.id}`);
        assert.equal(Boolean(edge.private), lien.zone.startsWith('user:'), `private ${lien.id}`);
        assert.equal(edge.directed, false);
    }
    assert.equal(links.find(e => edgePair(e) === pairKey('e1', 'p3')).label, '', 'rôle absent → chaîne vide');
});

test('buildBoardModel : voies de courbure distinctes entre deux mêmes nœuds', () => {
    const model = build(makeFixture());
    const group = edgesBetween(model, 'd1', 'd2');
    assert.equal(group.length, 3, 'Appuie + Contredit + lien');
    const lanes = group.map(e => e.lane);
    for (const lane of lanes) assert.ok(Number.isFinite(lane), 'lane numérique');
    assert.equal(new Set(lanes).size, group.length, `lanes distinctes : ${lanes}`);
    for (const e of group) assert.ok(Number.isFinite(e.curveScale), 'curveScale numérique');
});

test('buildBoardModel : chaque arête a un chemin quadratique M… Q… et un point milieu fini', () => {
    const fx = makeFixture();
    const base = build(fx);
    const positions = computeAutoLayout(base.nodes, base.edges).positions;
    const model = buildBoardModel({ enquete: fx.enquete, records: fx.records, pnjs: fx.pnjs,
        linksIndex: fx.linksIndex, positions });
    assert.ok(model.edges.length > 0);
    for (const e of model.edges) {
        assert.equal(typeof e.path, 'string');
        assert.ok(e.path.startsWith('M'), e.path);
        assert.ok(e.path.includes('Q'), e.path);
        assert.ok(!/NaN|Infinity|undefined/.test(e.path), e.path);
        const mid = midpointOf(e);
        assert.ok(mid, `point milieu absent : ${JSON.stringify(e)}`);
        assert.ok(Number.isFinite(mid.x) && Number.isFinite(mid.y));
    }
});

test('buildBoardModel : filtrage par visibleTypes', () => {
    const fx = makeFixture();
    const docIds = ['d1', 'd2', 'd3', 'd4'], pnjIds = ['p1', 'p2', 'p3', 'p5'], noteIds = ['n1', 'n2'];
    const touches = (edge, ids) => endpoints(edge).some(id => ids.includes(id));

    const none = (model, ids) => ids.every(id => !nodeById(model, id));
    const all = (model, ids) => ids.every(id => nodeById(model, id));

    // Défaut : tout est actif.
    const byDefault = build(fx);
    const explicit = build(fx, ALL_TYPES);
    assert.equal(byDefault.nodes.length, 12);
    assert.equal(explicit.nodes.length, 12);
    assert.equal(explicit.edges.length, byDefault.edges.length);

    const noDocs = build(fx, { ...ALL_TYPES, documents: false });
    assert.ok(none(noDocs, docIds));
    assert.ok(all(noDocs, [...pnjIds, ...noteIds, 'e1', 'e2']));
    assert.ok(noDocs.edges.every(e => !touches(e, docIds)), 'aucune arête vers un document masqué');
    assert.ok(noDocs.edges.some(e => e.kind === 'link'));

    const noPnjs = build(fx, { ...ALL_TYPES, pnjs: false });
    assert.ok(none(noPnjs, pnjIds));
    assert.ok(all(noPnjs, [...docIds, ...noteIds]));
    assert.ok(noPnjs.edges.every(e => !touches(e, pnjIds)));

    const noNotes = build(fx, { ...ALL_TYPES, notes: false });
    assert.ok(none(noNotes, noteIds));
    assert.ok(all(noNotes, [...docIds, ...pnjIds]));
    assert.ok(noNotes.edges.every(e => !touches(e, noteIds)));

    const noEnquetes = build(fx, { ...ALL_TYPES, enquetes: false });
    assert.equal(nodeById(noEnquetes, 'e2'), undefined, 'enquête liée masquée');
    assert.ok(all(noEnquetes, [...docIds, ...pnjIds, ...noteIds]));
    assert.ok(noEnquetes.edges.every(e => !touches(e, ['e2'])));

    const noRelations = build(fx, { ...ALL_TYPES, relations: false });
    assert.equal(noRelations.nodes.length, 12, 'les nœuds ne dépendent pas du filtre relations');
    assert.equal(noRelations.edges.filter(e => e.kind === 'relation').length, 0);
    assert.equal(noRelations.edges.filter(e => e.kind === 'link').length, 12);
});

test('buildBoardModel : ne modifie pas ses entrées', () => {
    const fx = makeFixture();
    const visibleTypes = { ...ALL_TYPES };
    const before = snapshot({ ...fx, visibleTypes });
    deepFreeze(fx.records); deepFreeze(fx.pnjs); deepFreeze(fx.enquete); deepFreeze(fx.linksIndex);
    deepFreeze(visibleTypes);
    const model = buildBoardModel({ ...fx, visibleTypes });
    assert.equal(model.nodes.length, 12);
    assert.equal(snapshot({ ...fx, visibleTypes }), before);
});

// ================================================================ computeAutoLayout
test('computeAutoLayout : racine au centre (défaut 960×640 et dimensions fournies)', () => {
    const model = build(makeFixture());
    const byDefault = computeAutoLayout(model.nodes, model.edges);
    assert.deepEqual([posOf(byDefault, 'e1').x, posOf(byDefault, 'e1').y], [480, 320]);
    const custom = computeAutoLayout(model.nodes, model.edges, { width: 1200, height: 500 });
    assert.deepEqual([posOf(custom, 'e1').x, posOf(custom, 'e1').y], [600, 250]);
});

test('computeAutoLayout : aucun chevauchement (marge ≥ 12 px), aucun NaN, bornes — nœuds du modèle', () => {
    const model = build(makeFixture());
    const result = computeAutoLayout(model.nodes, model.edges);
    assertNoOverlap(model.nodes, result);
});

test('computeAutoLayout : 15+ nœuds hétérogènes sans chevauchement', () => {
    const fx = makeBig({ docs: 8, pnjCount: 6, notes: 4, enq: 3 });
    const model = build(fx);
    assert.ok(model.nodes.length >= 15, `${model.nodes.length} nœuds`);
    const kinds = new Set(model.nodes.map(n => `${n.width}x${n.height}`));
    assert.ok(kinds.size >= 4, 'dimensions hétérogènes');
    assertNoOverlap(model.nodes, computeAutoLayout(model.nodes, model.edges));
    assertNoOverlap(model.nodes, computeAutoLayout(model.nodes, model.edges, { width: 960, height: 640 }));
});

test('computeAutoLayout : tableau très dense dans une petite zone, toujours sans chevauchement', () => {
    const model = build(makeBig({ docs: 20, pnjCount: 12, notes: 8, enq: 4 }));
    assert.ok(model.nodes.length >= 40);
    assertNoOverlap(model.nodes, computeAutoLayout(model.nodes, model.edges, { width: 400, height: 300 }));
});

test('computeAutoLayout : conserve exactement les positions existantes', () => {
    const model = build(makeBig({ docs: 6, pnjCount: 4, notes: 3, enq: 2 }));
    const existingPositions = {
        doc1: { x: -3000.5, y: 2000.25 },
        pnj2: { x: 4000, y: -1500 },
        root: { x: 123.75, y: 456.5 },
    };
    const copy = JSON.parse(JSON.stringify(existingPositions));
    const result = computeAutoLayout(model.nodes, model.edges, { existingPositions });
    for (const [id, p] of Object.entries(copy)) {
        assert.equal(posOf(result, id).x, p.x, `${id}.x`);
        assert.equal(posOf(result, id).y, p.y, `${id}.y`);
    }
    assert.deepEqual(existingPositions, copy, 'existingPositions non modifié');
    assertNoOverlap(model.nodes, result);
    // Les nœuds sans position reçoivent une position finie.
    for (const n of model.nodes) assert.ok(Number.isFinite(posOf(result, n.id).x) && Number.isFinite(posOf(result, n.id).y));
});

test('computeAutoLayout : racine sans position existante reste au centre malgré d\'autres positions fournies', () => {
    const model = build(makeBig());
    const result = computeAutoLayout(model.nodes, model.edges,
        { width: 800, height: 600, existingPositions: { doc0: { x: 5000, y: 5000 } } });
    assert.deepEqual([posOf(result, 'root').x, posOf(result, 'root').y], [400, 300]);
    assert.deepEqual([posOf(result, 'doc0').x, posOf(result, 'doc0').y], [5000, 5000]);
});

test('computeAutoLayout : ne modifie pas ses entrées', () => {
    const model = build(makeBig());
    const existingPositions = { doc1: { x: 900, y: -900 } };
    const before = snapshot({ nodes: model.nodes, edges: model.edges, existingPositions });
    deepFreeze(model.nodes); deepFreeze(model.edges); deepFreeze(existingPositions);
    const result = computeAutoLayout(model.nodes, model.edges, { existingPositions });
    assert.ok(result);
    assert.equal(snapshot({ nodes: model.nodes, edges: model.edges, existingPositions }), before);
});

test('computeAutoLayout : liste vide sans erreur', () => {
    assert.doesNotThrow(() => computeAutoLayout([], []));
});

// ================================================================ computeFitTransform
const box = (id, x, y, width = 210, height = 96) => ({ id, x, y, width, height });
function assertTransform(t) {
    assert.ok(t && Number.isFinite(t.x) && Number.isFinite(t.y) && Number.isFinite(t.k), JSON.stringify(t));
    assert.ok(t.k >= 0.25 && t.k <= 1.4, `k=${t.k} hors [0.25, 1.4]`);
}

test('computeFitTransform : bornes de k pour 0 nœud, 1 nœud et grand tableau avec cadres', () => {
    const view = { width: 960, height: 640, padding: 48 };
    assertTransform(computeFitTransform([], [], view));
    assertTransform(computeFitTransform([box('a', 300, 200)], [], view));

    const nodes = [];
    for (let i = 0; i < 40; i++) nodes.push(box(`n${i}`, (i % 8) * 600 - 1500, Math.floor(i / 8) * 500 - 1000));
    const frames = [
        { id: 'f1', x: -2000, y: -1500, width: 2500, height: 1800 },
        { id: 'f2', x: 1000, y: 0, width: 3000, height: 2500 },
    ];
    const big = computeFitTransform(nodes, frames, view);
    assertTransform(big);
    assert.ok(big.k < 1, 'un grand tableau est réduit');

    // Extrêmes : plancher et plafond.
    const huge = computeFitTransform([box('l', -100000, -100000), box('r', 100000, 100000)], [], view);
    assertTransform(huge);
    assert.equal(huge.k, 0.25);
    const tiny = computeFitTransform([box('t', 0, 0, 10, 10)], [], view);
    assertTransform(tiny);
    assert.equal(tiny.k, 1.4);
    // Aussi avec des cadres seuls et sans options de padding.
    assertTransform(computeFitTransform([], [{ id: 'f', x: 0, y: 0, width: 50000, height: 50000 }],
        { width: 960, height: 640 }));
});

test('computeFitTransform : centre le contenu dans la zone d\'affichage (translate + scale)', () => {
    const view = { width: 960, height: 640, padding: 48 };
    // Un seul nœud : son centre est ramené au centre de la vue.
    const one = computeFitTransform([box('a', 300, 200)], [], view);
    assert.ok(Math.abs(one.x + one.k * 300 - 480) < 1e-6, `x=${one.x}`);
    assert.ok(Math.abs(one.y + one.k * 200 - 320) < 1e-6, `y=${one.y}`);

    // Plusieurs nœuds (k non borné) : la boîte englobante transformée tient dans la vue.
    const nodes = [box('a', 0, 0), box('b', 1000, 0), box('c', 500, 600)];
    const t = computeFitTransform(nodes, [], view);
    assertTransform(t);
    assert.ok(t.k > 0.25 && t.k < 1.4, 'cas non borné');
    for (const n of nodes) {
        const left = t.x + t.k * (n.x - n.width / 2), right = t.x + t.k * (n.x + n.width / 2);
        const top = t.y + t.k * (n.y - n.height / 2), bottom = t.y + t.k * (n.y + n.height / 2);
        assert.ok(left >= -1e-6 && right <= 960 + 1e-6, `horizontal ${left}..${right}`);
        assert.ok(top >= -1e-6 && bottom <= 640 + 1e-6, `vertical ${top}..${bottom}`);
    }
});

test('computeFitTransform : ne modifie pas ses entrées', () => {
    const nodes = [box('a', 0, 0), box('b', 500, 300)];
    const frames = [{ id: 'f', x: -100, y: -100, width: 800, height: 600 }];
    const before = snapshot({ nodes, frames });
    deepFreeze(nodes); deepFreeze(frames);
    assertTransform(computeFitTransform(nodes, frames, { width: 960, height: 640 }));
    assert.equal(snapshot({ nodes, frames }), before);
});

// ================================================================ sanitizeBoardPositions
function sanitizeFixture() {
    const records = [
        { id: 'r-commun', type: 'documents', zone: 'commun' },
        { id: 'r-mj', type: 'documents', zone: 'mj' },
        { id: 'r-user', type: 'notes', zone: 'user:a' },
        { id: 'r-user-b', type: 'documents', zone: 'user:b' },
    ];
    const pnjs = [
        { id: 'p-commun', type: 'pnjs', zone: 'commun' },
        { id: 'p-mj', type: 'pnjs', zone: 'mj' },
    ];
    const positions = {
        'r-commun': [1, 2], 'r-mj': [3, 4], 'r-user': [5, 6], 'r-user-b': [7, 8],
        'p-commun': [9, 10], 'p-mj': [11, 12],
        'stale-commun': [13, 14], 'stale-pnj': [15, 16], 'stale-note': [17, 18],
    };
    return { records, pnjs, positions };
}
const keys = o => Object.keys(o).sort();

test('sanitizeBoardPositions : cible null — retire les IDs périmés dans toutes les zones, garde le reste', () => {
    const { records, pnjs, positions } = sanitizeFixture();
    for (const options of [undefined, {}, { targetZone: null }]) {
        const result = options === undefined
            ? sanitizeBoardPositions(positions, records, pnjs)
            : sanitizeBoardPositions(positions, records, pnjs, options);
        assert.deepEqual(keys(result), ['p-commun', 'p-mj', 'r-commun', 'r-mj', 'r-user', 'r-user-b']);
        assert.deepEqual(result['r-user'], [5, 6]);
        assert.deepEqual(result['p-mj'], [11, 12]);
    }
});

test('sanitizeBoardPositions : cible commun — ne garde que les objets de zone commun', () => {
    const { records, pnjs, positions } = sanitizeFixture();
    const result = sanitizeBoardPositions(positions, records, pnjs, { targetZone: 'commun' });
    assert.deepEqual(keys(result), ['p-commun', 'r-commun']);
    assert.deepEqual(result['r-commun'], [1, 2]);
    for (const stale of ['stale-commun', 'stale-pnj', 'stale-note']) assert.ok(!(stale in result));
});

test('sanitizeBoardPositions : cible mj — retire les objets user:* et les IDs périmés', () => {
    const { records, pnjs, positions } = sanitizeFixture();
    const result = sanitizeBoardPositions(positions, records, pnjs, { targetZone: 'mj' });
    assert.deepEqual(keys(result), ['p-commun', 'p-mj', 'r-commun', 'r-mj']);
    for (const id of ['r-user', 'r-user-b', 'stale-commun']) assert.ok(!(id in result));
});

test('sanitizeBoardPositions : retourne un nouvel objet et ne modifie pas ses entrées', () => {
    const { records, pnjs, positions } = sanitizeFixture();
    const before = snapshot({ records, pnjs, positions });
    deepFreeze(records); deepFreeze(pnjs); deepFreeze(positions);
    for (const targetZone of [null, 'commun', 'mj']) {
        const result = sanitizeBoardPositions(positions, records, pnjs, { targetZone });
        assert.notEqual(result, positions);
        assert.equal(snapshot({ records, pnjs, positions }), before);
    }
    // Même sans rien à retirer, l'objet retourné est distinct.
    const clean = { 'r-commun': { x: 1, y: 1 } };
    assert.notEqual(sanitizeBoardPositions(clean, records, pnjs, { targetZone: null }), clean);
});

test('sanitizeBoardPositions : entrées vides ou absentes', () => {
    const { records, pnjs } = sanitizeFixture();
    assert.deepEqual(sanitizeBoardPositions({}, records, pnjs, { targetZone: 'commun' }), {});
    assert.deepEqual(sanitizeBoardPositions({ a: { x: 1, y: 1 } }, [], [], { targetZone: null }), {});
});

// ================================================================ computeEdgeGeometry (E2)
function geomFn() {
    assert.equal(typeof boardModelModule.computeEdgeGeometry, 'function', 'export computeEdgeGeometry manquant');
    return boardModelModule.computeEdgeGeometry;
}
const cardNode = (id, w = 210, h = 96) => ({ id, type: 'documents', width: w, height: h });
const pnjNodeGeo = id => ({ id, type: 'pnjs', width: 150, height: 104, radius: 32 });
const edgeGeo = (id, source, target, extra = {}) => ({ id, kind: 'link', source, target, label: '',
    directed: false, lane: 0, curveScale: 0, ...extra });

/** Extrait tous les nombres d'un chemin « M sx,sy Q cx,cy ex,ey » (virgules ou espaces). */
function parsePath(path) {
    assert.equal(typeof path, 'string');
    assert.ok(/^\s*M/.test(path) && path.includes('Q'), `chemin non quadratique : ${path}`);
    const nums = (path.match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi) || []).map(Number);
    assert.equal(nums.length, 6, `6 nombres attendus dans « ${path} »`);
    nums.forEach(n => assert.ok(Number.isFinite(n), path));
    return { s: { x: nums[0], y: nums[1] }, c: { x: nums[2], y: nums[3] }, e: { x: nums[4], y: nums[5] } };
}
const bezierMid = ({ s, c, e }) => ({ x: 0.25 * s.x + 0.5 * c.x + 0.25 * e.x, y: 0.25 * s.y + 0.5 * c.y + 0.25 * e.y });

function onBoxBorder(pt, center, w, h, tol = 1) {
    const dx = Math.abs(pt.x - center.x), dy = Math.abs(pt.y - center.y);
    const insideX = dx <= w / 2 + tol, insideY = dy <= h / 2 + tol;
    return insideX && insideY && (Math.abs(dx - w / 2) <= tol || Math.abs(dy - h / 2) <= tol);
}

test('computeEdgeGeometry : ancrage au bord des cartes, chemin quadratique, milieu de Bézier', () => {
    const computeEdgeGeometry = geomFn();
    const nodes = [cardNode('a'), cardNode('b')];
    const positions = { a: { x: 0, y: 0 }, b: { x: 600, y: 0 } };
    const out = computeEdgeGeometry(nodes, [edgeGeo('e', 'a', 'b')], positions);
    assert.equal(out.length, 1);
    const e = out[0];
    assert.ok(onBoxBorder(e.start, positions.a, 210, 96), `start hors bord : ${JSON.stringify(e.start)}`);
    assert.ok(onBoxBorder(e.end, positions.b, 210, 96), `end hors bord : ${JSON.stringify(e.end)}`);
    const p = parsePath(e.path);
    assert.ok(Math.abs(p.s.x - e.start.x) < 0.5 && Math.abs(p.s.y - e.start.y) < 0.5, 'path.start = start');
    assert.ok(Math.abs(p.e.x - e.end.x) < 0.5 && Math.abs(p.e.y - e.end.y) < 0.5, 'path.end = end');
    assert.ok(!/NaN|Infinity|undefined/.test(e.path));
    // Le chemin ne part pas du centre ni de l'origine : il relie bien les deux bords.
    assert.ok(p.s.x > 0 && p.e.x < 600, `ancres entre les cartes : ${e.path}`);
    const m = bezierMid(p);
    assert.ok(Math.abs(e.mid.x - m.x) <= 0.5 && Math.abs(e.mid.y - m.y) <= 0.5,
        `mid ${JSON.stringify(e.mid)} ≠ Bézier(0.5) ${JSON.stringify(m)}`);
});

test('computeEdgeGeometry : ancrage sur le bord vertical (cartes empilées) et sur le cercle d\'un PNJ', () => {
    const computeEdgeGeometry = geomFn();
    const nodes = [cardNode('a'), cardNode('b'), pnjNodeGeo('p'), pnjNodeGeo('q')];
    const positions = { a: { x: 100, y: 100 }, b: { x: 140, y: 700 }, p: { x: 900, y: 100 }, q: { x: 900, y: 600 } };
    const [vert, circ, both] = computeEdgeGeometry(nodes,
        [edgeGeo('v', 'a', 'b'), edgeGeo('c', 'a', 'p'), edgeGeo('pq', 'p', 'q')], positions);
    assert.ok(onBoxBorder(vert.start, positions.a, 210, 96), JSON.stringify(vert.start));
    assert.ok(onBoxBorder(vert.end, positions.b, 210, 96), JSON.stringify(vert.end));
    assert.ok(Math.abs(Math.abs(vert.start.y - 100) - 48) <= 1 || Math.abs(Math.abs(vert.start.x - 100) - 105) <= 1);

    const dist = (pt, c) => Math.hypot(pt.x - c.x, pt.y - c.y);
    assert.ok(onBoxBorder(circ.start, positions.a, 210, 96), JSON.stringify(circ.start));
    assert.ok(Math.abs(dist(circ.end, positions.p) - 32) <= 1, `end hors cercle : ${dist(circ.end, positions.p)}`);
    assert.ok(Math.abs(dist(both.start, positions.p) - 32) <= 1, 'start sur le cercle du PNJ source');
    assert.ok(Math.abs(dist(both.end, positions.q) - 32) <= 1, 'end sur le cercle du PNJ cible');
    for (const e of [vert, circ, both]) {
        const p = parsePath(e.path);
        const m = bezierMid(p);
        assert.ok(Math.abs(e.mid.x - m.x) <= 0.5 && Math.abs(e.mid.y - m.y) <= 0.5, `mid ${e.id}`);
    }
});

test('computeEdgeGeometry : plusieurs arêtes entre la même paire ont des points de contrôle et milieux distincts', () => {
    const computeEdgeGeometry = geomFn();
    const nodes = [cardNode('a'), cardNode('b')];
    const positions = { a: { x: 0, y: 0 }, b: { x: 600, y: 0 } };
    const edges = [
        edgeGeo('e1', 'a', 'b', { lane: 0, curveScale: 0 }),
        edgeGeo('e2', 'a', 'b', { lane: 1, curveScale: 1 }),
        edgeGeo('e3', 'a', 'b', { lane: -1, curveScale: 1 }),
    ];
    const out = computeEdgeGeometry(nodes, edges, positions);
    assert.equal(out.length, 3);
    const controls = out.map(e => JSON.stringify(parsePath(e.path).c));
    const mids = out.map(e => JSON.stringify(e.mid));
    assert.equal(new Set(controls).size, 3, `points de contrôle distincts : ${controls}`);
    assert.equal(new Set(mids).size, 3, `milieux distincts : ${mids}`);
});

test('computeEdgeGeometry : nœuds confondus sans NaN, entrées non modifiées', () => {
    const computeEdgeGeometry = geomFn();
    const nodes = [cardNode('a'), cardNode('b'), pnjNodeGeo('p')];
    const positions = { a: { x: 50, y: 50 }, b: { x: 50, y: 50 }, p: { x: 50, y: 50 } };
    const edges = [edgeGeo('e1', 'a', 'b'), edgeGeo('e2', 'a', 'p'), edgeGeo('e3', 'a', 'a')];
    const beforeEdges = snapshot(edges);
    const beforeNodes = snapshot(nodes);
    const beforePos = snapshot(positions);
    deepFreeze(edges); deepFreeze(nodes); deepFreeze(positions);
    const out = computeEdgeGeometry(nodes, edges, positions);
    assert.ok(Array.isArray(out) && out !== edges);
    assert.equal(out.length, edges.length);
    for (const e of out) {
        assert.ok(!/NaN|Infinity|undefined/.test(e.path), e.path);
        for (const pt of [e.start, e.end, e.mid]) {
            assert.ok(pt && Number.isFinite(pt.x) && Number.isFinite(pt.y), `${e.id} : ${JSON.stringify(pt)}`);
        }
    }
    assert.equal(snapshot(edges), beforeEdges);
    assert.equal(snapshot(nodes), beforeNodes);
    assert.equal(snapshot(positions), beforePos);
});

// ================================================================ proximité PNJ / pièces (E1)
test('computeAutoLayout : un PNJ est placé près de la pièce à laquelle il est lié (angle autour de la racine)', () => {
    const records = [{ id: 'root', type: 'enquetes', zone: 'commun', titre: 'Racine', etat: 'Ouverte', ordre: [] }];
    const pnjs = [];
    const link = (id, b, role = '') => records.push({ id: `l-${id}`, type: 'liens', zone: 'commun', a: 'root', b, role });
    const pieces = ['p-un', 'p-deux', 'p-trois', 'p-quatre'];
    for (const id of pieces) {
        records.push({ id, type: 'documents', zone: 'commun', titre: id, description: 'x', origine: 'piece',
            categorie: 'Lettre', files: [] });
        link(id, id);
    }
    // Chaque PNJ est lié à la racine et à UNE seule pièce, dans un ordre d'identifiants volontairement
    // différent de l'ordre des pièces (le simple tri par id ne doit pas suffire).
    const wiring = { 'pnj-a': 'p-trois', 'pnj-b': 'p-un', 'pnj-c': 'p-quatre', 'pnj-d': 'p-deux' };
    for (const [pid, piece] of Object.entries(wiring)) {
        pnjs.push({ id: pid, type: 'pnjs', zone: 'commun', nom: pid, vivant: true });
        link(pid, pid, 'Témoin');
        records.push({ id: `l-${pid}-${piece}`, type: 'liens', zone: 'commun', a: pid, b: piece, role: '' });
    }
    const model = buildBoardModel({ enquete: records[0], records, pnjs, linksIndex: buildLinksIndex(records) });
    const result = computeAutoLayout(model.nodes, model.edges);
    const c = posOf(result, 'root');
    const angle = id => { const p = posOf(result, id); return Math.atan2(p.y - c.y, p.x - c.x); };
    const angDist = (a, b) => { const d = Math.abs(a - b) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); };

    for (const [pid, linked] of Object.entries(wiring)) {
        const own = angDist(angle(pid), angle(linked));
        for (const other of pieces.filter(p => p !== linked)) {
            assert.ok(own < angDist(angle(pid), angle(other)),
                `${pid} (lié à ${linked}) devrait être angulairement plus proche de ${linked} (${own.toFixed(2)}) que de ${other}`);
        }
    }
});

// ================================================================ revue indépendante : défauts reproduits
const xyOf = p => (Array.isArray(p) ? { x: p[0], y: p[1] } : p);
const finalXY = (result, id) => xyOf(posOf(result, id));
/** Résultat de mise en page « aplati » en { id: {x, y} } pour réutiliser assertNoOverlap sur les coordonnées finales. */
const flatten = (nodes, result) => ({ positions: Object.fromEntries(nodes.map(n => [n.id, finalXY(result, n.id)])) });
const hasOwnKey = (container, key) => (container instanceof Map ? container.has(key)
    : Object.prototype.hasOwnProperty.call(container, key));

test('sanitizeBoardPositions : conserve le format stocké [x, y] (nouvel objet, mêmes valeurs)', () => {
    const { records, pnjs, positions } = sanitizeFixture();
    const before = snapshot(positions);
    deepFreeze(positions);
    const result = sanitizeBoardPositions(positions, records, pnjs, { targetZone: null });
    assert.notEqual(result, positions);
    for (const id of ['r-commun', 'r-user', 'p-mj']) {
        assert.ok(Array.isArray(result[id]), `${id} doit rester un tableau [x, y] : ${JSON.stringify(result[id])}`);
        assert.deepEqual(result[id], positions[id]);
    }
    assert.equal(snapshot(positions), before);
});

test('sanitizeBoardPositions : targetZone « user:<uid> » se comporte comme null (seuls les IDs périmés sont retirés)', () => {
    const { records, pnjs, positions } = sanitizeFixture();
    const asNull = sanitizeBoardPositions(positions, records, pnjs, { targetZone: null });
    const asUser = sanitizeBoardPositions(positions, records, pnjs, { targetZone: 'user:a' });
    assert.deepEqual(keys(asUser), ['p-commun', 'p-mj', 'r-commun', 'r-mj', 'r-user', 'r-user-b']);
    assert.deepEqual(asUser, asNull);
    assert.deepEqual(asUser['r-user'], [5, 6]);
});

test('computeAutoLayout : lit existingPositions au format stocké { id: [x, y] } et les conserve exactement', () => {
    const model = build(makeBig({ docs: 6, pnjCount: 4, notes: 3, enq: 2 }));
    const existingPositions = { doc1: [-3000.5, 2000.25], pnj2: [4000, -1500], root: [123.75, 456.5] };
    const copy = JSON.parse(JSON.stringify(existingPositions));
    const result = computeAutoLayout(model.nodes, model.edges, { existingPositions });
    for (const [id, [x, y]] of Object.entries(copy)) {
        assert.equal(finalXY(result, id).x, x, `${id}.x`);
        assert.equal(finalXY(result, id).y, y, `${id}.y`);
    }
    assert.deepEqual(existingPositions, copy, 'existingPositions non modifié');
    assertNoOverlap(model.nodes, flatten(model.nodes, result));
});

test('computeAutoLayout : pièce épinglée exactement au centre de la racine (480, 320), racine non épinglée — sans chevauchement', () => {
    const model = build(makeBig({ docs: 4, pnjCount: 2, notes: 1, enq: 1 }));
    const result = computeAutoLayout(model.nodes, model.edges, { existingPositions: { doc0: { x: 480, y: 320 } } });
    assert.deepEqual([finalXY(result, 'doc0').x, finalXY(result, 'doc0').y], [480, 320], 'la pièce épinglée ne bouge pas');
    assertNoOverlap(model.nodes, flatten(model.nodes, result));
});

test('computeAutoLayout : coordonnées FINALES (après bornage) sans chevauchement, pièce épinglée hors bornes', () => {
    const model = build(makeBig({ docs: 5, pnjCount: 3, notes: 2, enq: 1 }));
    const result = computeAutoLayout(model.nodes, model.edges,
        { existingPositions: { doc1: { x: 150000, y: -150000 }, doc2: { x: 99990, y: 0 } } });
    assertNoOverlap(model.nodes, flatten(model.nodes, result));
});

test('computeAutoLayout : 2 pièces et 16 PNJ liés à la première — chaque PNJ plus proche (angle) de la première pièce', () => {
    const records = [{ id: 'root', type: 'enquetes', zone: 'commun', titre: 'Racine', etat: 'Ouverte', ordre: [] }];
    const pnjs = [];
    const link = (id, b, role = '') => records.push({ id: `l-${id}`, type: 'liens', zone: 'commun', a: 'root', b, role });
    for (const id of ['doc-a', 'doc-b']) {
        records.push({ id, type: 'documents', zone: 'commun', titre: id, description: 'x', origine: 'piece',
            categorie: 'Lettre', files: [] });
        link(id, id);
    }
    for (let i = 0; i < 16; i++) {
        const id = `pnj-${String(i).padStart(2, '0')}`;
        pnjs.push({ id, type: 'pnjs', zone: 'commun', nom: id, vivant: true });
        link(id, id, 'Témoin');
        records.push({ id: `l-${id}-doc-a`, type: 'liens', zone: 'commun', a: id, b: 'doc-a', role: '' });
    }
    const model = buildBoardModel({ enquete: records[0], records, pnjs, linksIndex: buildLinksIndex(records) });
    const result = computeAutoLayout(model.nodes, model.edges);
    const c = finalXY(result, 'root');
    const angle = id => { const p = finalXY(result, id); return Math.atan2(p.y - c.y, p.x - c.x); };
    const angDist = (a, b) => { const d = Math.abs(a - b) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); };
    for (const p of pnjs) {
        assert.ok(angDist(angle(p.id), angle('doc-a')) < angDist(angle(p.id), angle('doc-b')),
            `${p.id} devrait être angulairement plus proche de doc-a que de doc-b`);
    }
    assertNoOverlap(model.nodes, flatten(model.nodes, result));

    // Déterminisme : l'ordre d'entrée des nœuds ne change pas la position de chaque id.
    const reference = computeAutoLayout(model.nodes, model.edges);
    const permutations = [model.nodes.slice().reverse(),
        model.nodes.slice().sort((a, b) => ((a.id.charCodeAt(a.id.length - 1) * 7) % 5) - ((b.id.charCodeAt(b.id.length - 1) * 7) % 5))];
    for (const shuffled of permutations) {
        const other = computeAutoLayout(shuffled, model.edges);
        for (const n of model.nodes) {
            assert.deepEqual(finalXY(other, n.id), finalXY(reference, n.id), `position de ${n.id} dépend de l'ordre d'entrée`);
        }
    }
});

test('buildBoardModel : extrait de pièce — texte si description vide ; vivant passé tel quel', () => {
    const records = [
        { id: 'root', type: 'enquetes', zone: 'commun', titre: 'Racine', etat: 'Ouverte', ordre: [] },
        { id: 'dA', type: 'documents', zone: 'commun', titre: 'A', description: '', texte: 'Contenu du texte A',
            origine: 'piece', categorie: 'Lettre', files: [] },
        { id: 'dB', type: 'documents', zone: 'commun', titre: 'B', description: '   ', texte: 'Contenu du texte B',
            origine: 'piece', categorie: 'Lettre', files: [] },
        { id: 'dC', type: 'documents', zone: 'commun', titre: 'C', description: 'Résumé C', texte: 'Texte C',
            origine: 'piece', categorie: 'Lettre', files: [] },
    ];
    const pnjs = [
        { id: 'pA', type: 'pnjs', zone: 'commun', nom: 'A', vivant: 'oui' },
        { id: 'pB', type: 'pnjs', zone: 'commun', nom: 'B', vivant: true },
        { id: 'pC', type: 'pnjs', zone: 'commun', nom: 'C', vivant: false },
    ];
    for (const id of ['dA', 'dB', 'dC', 'pA', 'pB', 'pC']) {
        records.push({ id: `l-${id}`, type: 'liens', zone: 'commun', a: 'root', b: id, role: '' });
    }
    const model = buildBoardModel({ enquete: records[0], records, pnjs, linksIndex: buildLinksIndex(records) });
    assert.equal(nodeById(model, 'dA').excerpt, 'Contenu du texte A');
    assert.equal(nodeById(model, 'dB').excerpt, 'Contenu du texte B');
    assert.equal(nodeById(model, 'dC').excerpt, 'Résumé C');
    assert.strictEqual(nodeById(model, 'pA').vivant, 'oui');
    assert.strictEqual(nodeById(model, 'pB').vivant, true);
    assert.strictEqual(nodeById(model, 'pC').vivant, false);
});

test('buildBoardModel : une relation document ↔ PNJ ne produit aucune arête de relation', () => {
    const fx = makeFixture();
    fx.records.push({ id: 'r-pnj', type: 'relations', zone: 'commun', a: 'd1', b: 'p1', nature: 'Appuie' });
    fx.records.push({ id: 'r-pnj2', type: 'relations', zone: 'commun', a: 'p2', b: 'd2', nature: 'Contredit' });
    const model = buildBoardModel({ enquete: fx.enquete, records: fx.records, pnjs: fx.pnjs,
        linksIndex: buildLinksIndex(fx.records) });
    assert.ok(nodeById(model, 'p1') && nodeById(model, 'p2'), 'les PNJ sont bien présents');
    assert.equal(model.edges.filter(e => e.id === 'r-pnj' || e.id === 'r-pnj2').length, 0);
    assert.equal(model.edges.filter(e => e.kind === 'relation' && endpoints(e).some(id => id.startsWith('p'))).length, 0);
    assert.equal(model.edges.filter(e => e.kind === 'relation').length, 4, 'les relations document ↔ document restent');
});

test('computeFitTransform : petite vue (80 × 60) — le contenu est centré sur le centre de la vue', () => {
    const view = { width: 80, height: 60 };
    const check = (nodes, frames, label) => {
        // Nœuds : (x, y) = centre ; cadres : (x, y) = coin haut-gauche (décision D).
        const boxes = [...nodes.map(b => ({ l: b.x - b.width / 2, t: b.y - b.height / 2, w: b.width, h: b.height })),
            ...frames.map(f => ({ l: f.x, t: f.y, w: f.width, h: f.height }))];
        const minX = Math.min(...boxes.map(b => b.l)), maxX = Math.max(...boxes.map(b => b.l + b.w));
        const minY = Math.min(...boxes.map(b => b.t)), maxY = Math.max(...boxes.map(b => b.t + b.h));
        const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
        const t = computeFitTransform(nodes, frames, view);
        assertTransform(t);
        assert.ok(Math.abs(t.x + t.k * cx - 40) <= 0.5, `${label} : x + k*cx = ${t.x + t.k * cx}`);
        assert.ok(Math.abs(t.y + t.k * cy - 30) <= 0.5, `${label} : y + k*cy = ${t.y + t.k * cy}`);
        return t;
    };
    const nodes = [box('a', 300, 200), box('b', 900, 500)];
    check([box('a', 300, 200)], [], 'un nœud');
    const without = check(nodes, [], 'deux nœuds');
    const frame = { id: 'f', x: -2000, y: 1500, width: 800, height: 600 };
    const withFrame = check(nodes, [frame], 'cadre inclus');
    assert.notDeepEqual(withFrame, without, 'un cadre éloigné doit modifier la transformation');
});

test('computeFitTransform : un cadre éloigné est pris en compte dans la boîte englobante (vue par défaut)', () => {
    const nodes = [box('a', 0, 0), box('b', 400, 300)];
    const frame = { id: 'f', x: 3000, y: 2000, width: 400, height: 300 };
    const without = computeFitTransform(nodes, [], { width: 960, height: 640 });
    const withFrame = computeFitTransform(nodes, [frame], { width: 960, height: 640 });
    assert.notDeepEqual(withFrame, without);
    assert.ok(withFrame.k <= without.k);
});

test('identifiant « __proto__ » : conservé comme clé propre (computeAutoLayout et sanitizeBoardPositions)', () => {
    const nodes = [
        { id: 'root', type: 'enquetes', isRoot: true, width: 220, height: 100 },
        { id: '__proto__', type: 'documents', numero: 1, width: 210, height: 96 },
    ];
    const layout = computeAutoLayout(nodes, []);
    assert.ok(hasOwnKey(layout.positions, '__proto__'), 'computeAutoLayout : clé « __proto__ » absente');

    const positions = JSON.parse('{"__proto__": [10, 20], "stale": [1, 2]}');
    const records = [{ id: '__proto__', type: 'documents', zone: 'commun' }];
    const result = sanitizeBoardPositions(positions, records, [], { targetZone: null });
    assert.ok(hasOwnKey(result, '__proto__'), 'sanitizeBoardPositions : clé « __proto__ » absente');
    assert.deepEqual(Object.getOwnPropertyDescriptor(result, '__proto__')?.value, [10, 20]);
    assert.ok(!hasOwnKey(result, 'stale'));
    assert.equal(Object.getPrototypeOf(result), Object.prototype, 'le prototype ne doit pas être remplacé');
});

test('buildBoardModel : une arête de relation garde son sens (source = a, target = b)', () => {
    const model = build(makeFixture());
    const byId = id => model.edges.find(e => e.id === id);
    for (const [id, a, b] of [['r1', 'd1', 'd2'], ['r2', 'd1', 'd2'], ['r3', 'd2', 'd3'], ['r4', 'd3', 'd4']]) {
        assert.equal(endId(byId(id).source), a, `${id}.source`);
        assert.equal(endId(byId(id).target), b, `${id}.target`);
    }
    // Sens inversé par rapport à l'ordre alphabétique : doit être conservé tel quel.
    const fx = makeFixture();
    fx.records.push({ id: 'r-inv', type: 'relations', zone: 'commun', a: 'd4', b: 'd1', nature: 'Appuie' });
    const inv = buildBoardModel({ enquete: fx.enquete, records: fx.records, pnjs: fx.pnjs,
        linksIndex: buildLinksIndex(fx.records) }).edges.find(e => e.id === 'r-inv');
    assert.equal(endId(inv.source), 'd4');
    assert.equal(endId(inv.target), 'd1');
});

test('computeEdgeGeometry : centres confondus — départ et arrivée sur leurs bords respectifs, et distincts', () => {
    const computeEdgeGeometry = geomFn();
    const dist = (pt, c) => Math.hypot(pt.x - c.x, pt.y - c.y);
    const here = { x: 50, y: 50 };
    const nodes = [cardNode('a'), cardNode('b'), pnjNodeGeo('p'), pnjNodeGeo('q')];
    const positions = { a: here, b: here, p: here, q: here };
    const [cards, circles] = computeEdgeGeometry(nodes, [edgeGeo('e1', 'a', 'b'), edgeGeo('e2', 'p', 'q')], positions);
    assert.ok(onBoxBorder(cards.start, here, 210, 96), `start hors bord : ${JSON.stringify(cards.start)}`);
    assert.ok(onBoxBorder(cards.end, here, 210, 96), `end hors bord : ${JSON.stringify(cards.end)}`);
    assert.ok(dist(cards.start, here) > 1 && dist(cards.end, here) > 1, 'ni départ ni arrivée au centre');
    assert.notDeepEqual(cards.start, cards.end);
    assert.ok(Math.abs(dist(circles.start, here) - 32) <= 1, `start hors cercle : ${JSON.stringify(circles.start)}`);
    assert.ok(Math.abs(dist(circles.end, here) - 32) <= 1, `end hors cercle : ${JSON.stringify(circles.end)}`);
    assert.notDeepEqual(circles.start, circles.end);
});

// ================================================================ pureté du module
test('js/enquetes-board-model.js : aucun accès DOM, aucune couleur littérale', () => {
    const source = readFileSync(fileURLToPath(import.meta.resolve('../js/enquetes-board-model.js')), 'utf8');
    const noComments = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/.*$/gm, '$1');
    const noStrings = noComments.replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, '""');

    for (const pattern of [/\bdocument\b/, /\bwindow\b/, /querySelector/, /createElement/]) {
        assert.ok(!pattern.test(noStrings), `accès DOM interdit : ${pattern}`);
    }
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(noComments), 'couleur hexadécimale littérale');
    assert.ok(!/\brgba?\s*\(/i.test(noComments), 'couleur rgb() littérale');
    assert.ok(!/\bhsla?\s*\(/i.test(noComments), 'couleur hsl() littérale');
});

// ================================================================ revue indépendante n°2 : défauts A–D
const GEOM_KEYS = ['path', 'mid', 'start', 'end'];
const fixtureInput = (fx, extra = {}) => ({ enquete: fx.enquete, records: fx.records, pnjs: fx.pnjs,
    linksIndex: fx.linksIndex, ...extra });
/** Positions explicites ({ id: [x, y] }) pour tous les nœuds du modèle. */
function layoutPositions(fx) {
    const base = build(fx);
    const result = computeAutoLayout(base.nodes, base.edges);
    return Object.fromEntries(base.nodes.map(n => [n.id, [finalXY(result, n.id).x, finalXY(result, n.id).y]]));
}
const ctrlOf = edge => parsePath(edge.path).c;
/** Distance signée du point de contrôle à la droite start→end (un signe par côté). */
function signedOffset(edge) {
    const { s, c, e } = parsePath(edge.path);
    const len = Math.hypot(e.x - s.x, e.y - s.y);
    return ((e.x - s.x) * (c.y - s.y) - (e.y - s.y) * (c.x - s.x)) / (len || 1);
}
const roundedControls = edges => edges.map(e => { const c = ctrlOf(e); return `${c.x.toFixed(1)},${c.y.toFixed(1)}`; }).sort();

test('A. buildBoardModel avec positions : géométrie réelle identique à computeEdgeGeometry', () => {
    const fx = makeFixture();
    const positions = layoutPositions(fx);
    const model = buildBoardModel(fixtureInput(fx, { positions }));
    const expected = geomFn()(model.nodes, model.edges, positions);
    assert.ok(model.edges.length > 0);
    for (const e of model.edges) {
        const ref = expected.find(x => x.id === e.id);
        for (const key of GEOM_KEYS) assert.deepEqual(e[key], ref[key], `${e.id}.${key}`);
    }
    // Positions au format { x, y } acceptées aussi.
    const asXY = Object.fromEntries(Object.entries(positions).map(([id, [x, y]]) => [id, { x, y }]));
    const modelXY = buildBoardModel(fixtureInput(fx, { positions: asXY }));
    for (const e of modelXY.edges) assert.deepEqual(e.path, model.edges.find(x => x.id === e.id).path, `${e.id} {x,y}`);
});

test('A. buildBoardModel sans positions : aucune géométrie factice (path, mid, start, end absents)', () => {
    const model = build(makeFixture());
    assert.ok(model.edges.length > 0);
    for (const e of model.edges) {
        for (const key of GEOM_KEYS) assert.equal(e[key], undefined, `${e.id}.${key} ne doit pas exister sans positions`);
    }
});

test('A. deux arêtes de paires différentes placées à distance ont des chemins différents', () => {
    const fx = makeFixture();
    const model = buildBoardModel(fixtureInput(fx, { positions: layoutPositions(fx) }));
    const a = model.edges.find(e => e.id === 'r3'), b = model.edges.find(e => e.id === 'r4');
    assert.ok(a && b);
    assert.equal(typeof a.path, 'string');
    assert.notEqual(a.path, b.path);
    assert.notDeepEqual(a.mid, b.mid);
});

test('B. une arête seule : voie 0 et chemin droit (contrôle sur le segment start-end)', () => {
    const fx = makeFixture();
    const model = buildBoardModel(fixtureInput(fx, { positions: layoutPositions(fx) }));
    const single = edgesBetween(model, 'd2', 'd3');
    assert.equal(single.length, 1);
    assert.equal(single[0].lane, 0);
    assert.ok(Math.abs(signedOffset(single[0])) <= 0.5, `décalage ${signedOffset(single[0])}`);
    const { s, c, e } = parsePath(single[0].path);
    assert.ok(c.x >= Math.min(s.x, e.x) - 0.5 && c.x <= Math.max(s.x, e.x) + 0.5, 'contrôle entre start et end (x)');
    assert.ok(c.y >= Math.min(s.y, e.y) - 0.5 && c.y <= Math.max(s.y, e.y) + 0.5, 'contrôle entre start et end (y)');
});

test('B. plusieurs arêtes d\'une paire : voies alternées des deux côtés, orientation canonique', () => {
    const fx = makeFixture();
    const positions = layoutPositions(fx);
    const model = buildBoardModel(fixtureInput(fx, { positions }));
    const group = edgesBetween(model, 'd1', 'd2');
    assert.equal(group.length, 3);
    const offsets = group.map(signedOffset);
    assert.ok(offsets.some(o => o > 0.5), `un côté : ${offsets}`);
    assert.ok(offsets.some(o => o < -0.5), `l'autre côté : ${offsets}`);
    assert.equal(new Set(roundedControls(group)).size, 3, 'points de contrôle distincts');

    // Même paire, extrémités inversées et ordre différent : même ensemble de points de contrôle.
    const flipIds = ['r1', 'r2', 'l-d1d2'];
    const records = fx.records.map(r => (flipIds.includes(r.id) ? { ...r, a: r.b, b: r.a } : r)).reverse();
    const swapped = { ...fx, records, linksIndex: buildLinksIndex(records) };
    const other = buildBoardModel(fixtureInput(swapped, { positions }));
    const group2 = edgesBetween(other, 'd1', 'd2');
    assert.equal(group2.length, 3);
    assert.deepEqual(roundedControls(group2), roundedControls(group));
});

test('B. deux arêtes seulement : voies distinctes, des deux côtés du segment', () => {
    const fx = makeFixture();
    const records = fx.records.filter(r => r.id !== 'l-d1d2');
    const reduced = { ...fx, records, linksIndex: buildLinksIndex(records) };
    const model = buildBoardModel(fixtureInput(reduced, { positions: layoutPositions(reduced) }));
    const group = edgesBetween(model, 'd1', 'd2');
    assert.equal(group.length, 2);
    const offsets = group.map(signedOffset);
    assert.ok(Math.abs(offsets[0] - offsets[1]) > 5, `voies confondues : ${offsets}`);
    assert.ok(offsets.some(o => o > 0.5) && offsets.some(o => o < -0.5), `les deux côtés attendus : ${offsets}`);
});

test('C. sanitizeBoardPositions : toujours { id: [x, y] } finis et bornés ; entrées invalides retirées', () => {
    const records = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(id => ({ id, type: 'documents', zone: 'commun' }));
    const positions = {
        a: { x: 10, y: 20 }, b: [30, 40], c: ['1', 2], d: [NaN, 5], e: [100001, 0],
        f: [1, 2, 3], g: { x: Infinity, y: 0 }, h: [-100000, 100000],
    };
    const before = snapshot(positions);
    const result = sanitizeBoardPositions(positions, records, [], { targetZone: null });
    assert.deepEqual(result.a, [10, 20], '{x, y} converti en [x, y]');
    assert.deepEqual(result.b, [30, 40]);
    assert.deepEqual(result.h, [-100000, 100000]);
    assert.deepEqual(keys(result), ['a', 'b', 'h'], `entrées invalides conservées : ${keys(result)}`);
    for (const pos of Object.values(result)) {
        assert.ok(Array.isArray(pos) && pos.length === 2);
        assert.ok(pos.every(v => Number.isFinite(v) && Math.abs(v) <= 100000));
    }
    assert.equal(snapshot(positions), before, 'entrée non modifiée');
});

test('C. computeAutoLayout → sanitizeBoardPositions donne une valeur acceptée par la règle serveur', () => {
    const fx = makeFixture();
    const model = build(fx);
    const layout = computeAutoLayout(model.nodes, model.edges);
    const stored = sanitizeBoardPositions(layout.positions, fx.records, fx.pnjs, { targetZone: null });
    assert.equal(keys(stored).length, model.nodes.length, 'tous les nœuds conservés');
    for (const pos of Object.values(stored)) {
        assert.ok(Array.isArray(pos) && pos.length === 2 && pos.every(v => Number.isFinite(v) && Math.abs(v) <= 100000),
            JSON.stringify(pos));
    }
    assert.doesNotThrow(() => normalizeRecord('dispositions', { enquete: 'e1', positions: stored }));
});

test('D. computeFitTransform : (x, y) d\'un cadre est son coin haut-gauche — centre du cadre ramené au centre de la vue', () => {
    const frame = { id: 'f', x: 1000, y: 500, width: 600, height: 400 };
    const t = computeFitTransform([], [frame], { width: 960, height: 640, padding: 48 });
    assertTransform(t);
    const cx = frame.x + frame.width / 2, cy = frame.y + frame.height / 2;
    assert.ok(Math.abs(t.x + t.k * cx - 480) <= 0.5, `x : ${t.x + t.k * cx}`);
    assert.ok(Math.abs(t.y + t.k * cy - 320) <= 0.5, `y : ${t.y + t.k * cy}`);
});
