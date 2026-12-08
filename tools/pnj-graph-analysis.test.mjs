import test from 'node:test';
import assert from 'node:assert/strict';
import {
    relationTypeKey,
    collectRelationTypes,
    isRelationTypeActive,
    neighborhoodNetwork,
    shortestPathBetween,
    filterRelationTargets,
} from '../js/pnj-graph-analysis.js';

test('relationTypeKey normalise les accents, la casse et les espaces', () => {
    assert.equal(relationTypeKey('  Allié  '), 'allie');
    assert.equal(relationTypeKey('ALLIE'), 'allie');
    assert.equal(relationTypeKey('Ennemi juré'), 'ennemi jure');
    assert.equal(relationTypeKey(null), '');
    assert.equal(relationTypeKey(undefined), '');
});

test('collectRelationTypes déduplique sans accent/casse, trie en français et ignore les vides', () => {
    const links = [
        { id: 'r1', source: 'pnj-1', cible: 'pnj-2', type: 'Rival' },
        { id: 'r2', source: { id: 'pnj-2' }, target: { id: 'pnj-3' }, type: '  Allié  ' },
        { id: 'r3', source: 'pnj-1', target: 'pnj-3', type: 'allie' },
        { id: 'r4', source: 'pnj-2', target: 'pnj-4', type: 'Éclaireur' },
        { id: 'r5', source: 'pnj-3', target: 'pnj-4', type: '   ' },
        { id: 'r6', source: 'pnj-4', target: 'pnj-5' },
        { id: 'r7', source: 'pnj-1', target: 'pnj-5', type: 'Complice' },
    ];

    assert.deepEqual(collectRelationTypes(links), ['Allié', 'Complice', 'Éclaireur', 'Rival']);
    assert.deepEqual(collectRelationTypes([]), []);
    assert.deepEqual(collectRelationTypes(null), []);
});

test('isRelationTypeActive filtre sans sensibilité à la casse ni aux accents', () => {
    const allyLink = { id: 'r1', type: 'Allié' };
    const rivalLink = { id: 'r2', type: 'Rival' };
    const untypedLink = { id: 'r3' };

    assert.equal(isRelationTypeActive(allyLink, null), true);
    assert.equal(isRelationTypeActive(allyLink, undefined), true);
    assert.equal(isRelationTypeActive(allyLink, new Set()), true);
    assert.equal(isRelationTypeActive(allyLink, []), true);

    assert.equal(isRelationTypeActive(allyLink, new Set(['allie'])), false);
    assert.equal(isRelationTypeActive(allyLink, new Set(['ALLIÉ'])), false);
    assert.equal(isRelationTypeActive(allyLink, ['Allie']), false);
    assert.equal(isRelationTypeActive(rivalLink, new Set(['allie'])), true);

    assert.equal(isRelationTypeActive(untypedLink, new Set(['allie'])), true);
    assert.equal(isRelationTypeActive(untypedLink, new Set([''])), false);
});

test('neighborhoodNetwork à profondeur 1 exclut les liens entre deux voisins directs', () => {
    const links = [
        { id: 'r-ab', source: 'pnj-a', target: 'pnj-b', type: 'Allié' },
        { id: 'r-ac', source: 'pnj-a', cible: 'pnj-c', type: 'Rival' },
        { id: 'r-bc', source: 'pnj-b', target: 'pnj-c', type: 'Complice' },
        { id: 'r-cd', source: 'pnj-c', target: 'pnj-d', type: 'Contact' },
    ];

    const res = neighborhoodNetwork('pnj-a', links, 1);
    assert.deepEqual([...res.nodeIds].sort(), ['pnj-a', 'pnj-b', 'pnj-c']);
    assert.deepEqual([...res.linkIds].sort(), ['r-ab', 'r-ac']);
});

test('neighborhoodNetwork à profondeur 2 gère les cycles, les liens D3, _curveMemberIds et borne depth', () => {
    const nodeA = Object.freeze({ id: 'pnj-a', nom: 'Marchand suspect' });
    const nodeB = Object.freeze({ id: 'pnj-b', nom: 'Garde du quai' });
    const nodeC = Object.freeze({ id: 'pnj-c', nom: 'Passeur d’Altdorf' });
    const nodeD = Object.freeze({ id: 'pnj-d', nom: 'Receleur' });
    const nodeE = Object.freeze({ id: 'pnj-e', nom: 'Espion' });

    const links = Object.freeze([
        Object.freeze({
            id: 'r-ab',
            source: nodeA,
            target: nodeB,
            _curveMemberIds: Object.freeze(['r-ab', 'r-ba']),
        }),
        Object.freeze({ id: 'r-bc', source: nodeB, target: nodeC }),
        Object.freeze({ id: 'r-ca', source: nodeC, target: nodeA }),
        Object.freeze({ id: 'r-cd', source: nodeC, target: nodeD }),
        Object.freeze({ id: 'r-bd', source: nodeB, target: nodeD }),
        Object.freeze({ id: 'r-de', source: nodeD, target: nodeE }),
    ]);

    const depthTwo = neighborhoodNetwork('pnj-a', links, 2);
    assert.deepEqual([...depthTwo.nodeIds].sort(), ['pnj-a', 'pnj-b', 'pnj-c', 'pnj-d']);
    assert.deepEqual([...depthTwo.linkIds].sort(), ['r-ab', 'r-ba', 'r-bc', 'r-bd', 'r-ca', 'r-cd']);

    // Une profondeur supérieure à 2 est bornée à 2, et <= 1 est traitée comme 1.
    const clampedHigh = neighborhoodNetwork('pnj-a', links, 5);
    assert.deepEqual([...clampedHigh.nodeIds].sort(), ['pnj-a', 'pnj-b', 'pnj-c', 'pnj-d']);
    const clampedLow = neighborhoodNetwork('pnj-a', links, 0);
    assert.deepEqual([...clampedLow.nodeIds].sort(), ['pnj-a', 'pnj-b', 'pnj-c']);
    assert.deepEqual([...clampedLow.linkIds].sort(), ['r-ab', 'r-ba', 'r-ca']);

    // Sans startId, le sous-graphe est vide.
    const empty = neighborhoodNetwork('', links, 1);
    assert.equal(empty.nodeIds.size, 0);
    assert.equal(empty.linkIds.size, 0);
});

test('neighborhoodNetwork n’inclut pas un lien reliant deux nœuds tous deux à distance 2', () => {
    const links = [
        { id: 'r-ab', source: 'pnj-a', target: 'pnj-b' },
        { id: 'r-ac', source: 'pnj-a', target: 'pnj-c' },
        { id: 'r-bd', source: 'pnj-b', target: 'pnj-d' },
        { id: 'r-ce', source: 'pnj-c', target: 'pnj-e' },
        { id: 'r-de', source: 'pnj-d', target: 'pnj-e' },
    ];

    const res = neighborhoodNetwork('pnj-a', links, 2);
    assert.deepEqual([...res.nodeIds].sort(), ['pnj-a', 'pnj-b', 'pnj-c', 'pnj-d', 'pnj-e']);
    assert.equal(res.linkIds.has('r-de'), false);
    assert.deepEqual([...res.linkIds].sort(), ['r-ab', 'r-ac', 'r-bd', 'r-ce']);
});

test('shortestPathBetween trouve le plus court chemin, gère les cas limites et exclut les liens absents', () => {
    const nodeA = Object.freeze({ id: 'pnj-a' });
    const nodeB = Object.freeze({ id: 'pnj-b' });
    const nodeC = Object.freeze({ id: 'pnj-c' });
    const nodeD = Object.freeze({ id: 'pnj-d' });
    const nodeE = Object.freeze({ id: 'pnj-e' });

    const links = Object.freeze([
        Object.freeze({ id: 'r-ab', source: nodeA, target: nodeB }),
        Object.freeze({ id: 'r-bc', source: nodeB, target: nodeC }),
        Object.freeze({ id: 'r-cd', source: nodeC, target: nodeD }),
        Object.freeze({ id: 'r-ae', source: nodeA, target: nodeE }),
        Object.freeze({ id: 'r-ed', source: nodeE, target: nodeD }),
        Object.freeze({ id: 'r-incomplete', source: 'pnj-a', target: '' }),
    ]);

    // Lien direct
    const direct = shortestPathBetween('pnj-a', 'pnj-b', links);
    assert.deepEqual(direct, { nodeIds: ['pnj-a', 'pnj-b'], linkIds: ['r-ab'], hops: 1 });

    // 2 sauts (pnj-a -> pnj-e -> pnj-d) préféré à 3 sauts (pnj-a -> pnj-b -> pnj-c -> pnj-d)
    const shortest = shortestPathBetween('pnj-a', 'pnj-d', links);
    assert.deepEqual(shortest, { nodeIds: ['pnj-a', 'pnj-e', 'pnj-d'], linkIds: ['r-ae', 'r-ed'], hops: 2 });
    assert.equal(shortest.hops, shortest.linkIds.length);
    assert.equal(shortest.hops, shortest.nodeIds.length - 1);

    // Identique source/cible
    assert.deepEqual(shortestPathBetween('pnj-a', 'pnj-a', links), { nodeIds: ['pnj-a'], linkIds: [], hops: 0 });
    assert.equal(shortestPathBetween('', 'pnj-a', links), null);
    assert.equal(shortestPathBetween('pnj-a', null, links), null);

    // Graphe déconnecté ou lien filtré retiré de la liste
    const filteredLinks = links.filter(link => link.id !== 'r-ae' && link.id !== 'r-ab');
    assert.equal(shortestPathBetween('pnj-a', 'pnj-d', filteredLinks), null);

    // Réciproque avec _curveMemberIds
    const curveLinks = [
        { id: 'r-1', source: 'pnj-1', cible: 'pnj-2', _curveMemberIds: ['r-1', 'r-1-mirror'] },
    ];
    const curvePath = shortestPathBetween('pnj-1', 'pnj-2', curveLinks);
    assert.deepEqual(curvePath.nodeIds, ['pnj-1', 'pnj-2']);
    assert.deepEqual(curvePath.linkIds, ['r-1']);
    assert.equal(curvePath.hops, 1);
    assert.deepEqual([...curvePath.memberLinkIds].sort(), ['r-1', 'r-1-mirror']);
});

test('filterRelationTargets filtre sans accent, exclut la source et conserve la sélection', () => {
    const nodes = [
        { id: 'pnj-src', nom: 'Échevin courant' },
        { id: 'pnj-1', nom: 'Éclaireur du Quai' },
        { id: 'pnj-2', nom: 'Aubergiste d’Altdorf' },
        { id: 'pnj-3', nom: 'Guet des portes' },
        { id: 'pnj-sel', nom: 'Zélote isolé' },
    ];

    assert.deepEqual(
        filterRelationTargets(nodes, { excludeId: 'pnj-src', query: 'eclaireur' }).map(n => n.id),
        ['pnj-1'],
    );
    assert.deepEqual(
        filterRelationTargets(nodes, { excludeId: 'pnj-src', query: 'ECHEVIN' }).map(n => n.id),
        [],
    );
    assert.deepEqual(
        filterRelationTargets(nodes, { excludeId: 'pnj-src', query: 'guet', selectedId: 'pnj-sel' }).map(n => n.id),
        ['pnj-3', 'pnj-sel'],
    );
    assert.deepEqual(
        filterRelationTargets(nodes, { excludeId: 'pnj-src', query: '' }).map(n => n.id),
        ['pnj-2', 'pnj-1', 'pnj-3', 'pnj-sel'],
    );
});
