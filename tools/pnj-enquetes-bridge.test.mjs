import test from 'node:test';
import assert from 'node:assert/strict';
import {
    BRIDGE_TYPES,
    availableEnquetesList,
    createPnjEnquetesBridge,
    enquetesForPnj,
    pnjIdsForEnquete,
} from '../js/pnj-enquetes-bridge.js';

function deferred() {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

test('BRIDGE_TYPES expose exactement les quatre collections en lecture figée', () => {
    assert.deepEqual(BRIDGE_TYPES, ['enquetes', 'documents', 'liens', 'evenements']);
    assert.equal(Object.isFrozen(BRIDGE_TYPES), true);
});

test('enquetesForPnj agrège liens directs, événements, pièces liées, priorités, déduplication et tri français', () => {
    const records = [
        { id: 'enq-z', type: 'enquetes', titre: 'Zèle à Altdorf', state: 'active' },
        { id: 'enq-e', type: 'enquetes', titre: 'Échevin disparu', state: 'active' },
        { id: 'enq-a', type: 'enquetes', titre: 'Affaire du Quai', state: 'active' },
        { id: 'enq-ev', type: 'enquetes', titre: 'Complot de la guilde', state: 'active' },
        { id: 'enq-doc-ev', type: 'enquetes', titre: 'Registre de la porte', state: 'active' },
        { id: 'enq-trash', type: 'enquetes', titre: 'Affaire supprimée', state: 'trashed' },
        { id: 'doc-1', type: 'documents', titre: 'Lettre du port', state: 'active' },
        { id: 'doc-2', type: 'documents', titre: 'Facture de cale', state: 'active' },
        { id: 'doc-trash', type: 'documents', titre: 'Brouillon jeté', state: 'trashed' },
        // Deux liens directs vers enq-a : le premier a un rôle vide, le second fournit le premier rôle non vide
        { id: 'l-1', type: 'liens', a: 'pnj-1', b: 'enq-a', role: '   ', state: 'active' },
        { id: 'l-2', type: 'liens', a: 'enq-a', b: 'pnj-1', role: '  Marchand suspect ', state: 'active' },
        { id: 'l-3', type: 'liens', a: 'pnj-1', b: 'enq-a', role: 'Doublon ignoré', state: 'active' },
        // Lien indirect via doc-1 vers enq-a : ne doit pas écraser le lien direct (throughDocument: false)
        { id: 'l-4', type: 'liens', a: 'pnj-1', b: 'doc-1', role: 'Signataire', state: 'active' },
        { id: 'l-5', type: 'liens', a: 'doc-1', b: 'enq-a', role: 'Pièce à conviction', state: 'active' },
        // Lien indirect uniquement via doc-1 vers enq-e et enq-z (throughDocument: true)
        { id: 'l-6', type: 'liens', a: 'doc-1', b: 'enq-e', role: '', state: 'active' },
        { id: 'l-7', type: 'liens', a: 'enq-z', b: 'doc-2', role: '', state: 'active' },
        { id: 'l-8', type: 'liens', a: 'doc-2', b: 'pnj-1', role: 'Témoin', state: 'active' },
        // Éléments trashed à ignorer
        { id: 'l-trash-1', type: 'liens', a: 'pnj-1', b: 'enq-trash', role: 'Suspect', state: 'active' },
        { id: 'l-trash-2', type: 'liens', a: 'pnj-1', b: 'doc-trash', role: 'Auteur', state: 'active' },
        { id: 'l-trash-3', type: 'liens', a: 'pnj-1', b: 'enq-doc-ev', role: 'Coupable', state: 'trashed' },
        // Implication directe via événement
        { id: 'ev-1', type: 'evenements', enquete: 'enq-ev', repere: 'Rencontre nocturne', pnjs: ['pnj-1'], state: 'active' },
        // Implication indirecte via pièce rattachée à un événement
        { id: 'ev-2', type: 'evenements', enquete: 'enq-doc-ev', repere: 'Saisie', documents: ['doc-1'], pnjs: [], state: 'active' },
        // Événement trashed ignoré
        { id: 'ev-trash', type: 'evenements', enquete: 'enq-trash', pnjs: ['pnj-1'], state: 'trashed' },
    ];

    assert.deepEqual(enquetesForPnj('', records), { enquetes: [], documents: [] });
    assert.deepEqual(enquetesForPnj(null, records), { enquetes: [], documents: [] });

    const res = enquetesForPnj('pnj-1', records);
    assert.deepEqual(
        res.documents.map(item => ({ id: item.record.id, role: item.role })),
        [
            { id: 'doc-2', role: 'Témoin' },
            { id: 'doc-1', role: 'Signataire' },
        ]
    );
    assert.deepEqual(
        res.enquetes.map(item => ({
            id: item.record.id,
            role: item.role,
            throughDocument: item.throughDocument,
        })),
        [
            { id: 'enq-a', role: 'Marchand suspect', throughDocument: false },
            { id: 'enq-ev', role: '', throughDocument: false },
            { id: 'enq-e', role: 'Signataire', throughDocument: true },
            { id: 'enq-doc-ev', role: 'Signataire', throughDocument: true },
            { id: 'enq-z', role: 'Témoin', throughDocument: true },
        ]
    );
});

test('pnjIdsForEnquete inclut liens directs, événements et pièces rattachées tout en excluant les non-PNJs et autres affaires', () => {
    const records = [
        { id: 'enq-1', type: 'enquetes', titre: 'Affaire du Quai', state: 'active' },
        { id: 'enq-2', type: 'enquetes', titre: 'Autre affaire', state: 'active' },
        { id: 'enq-trash', type: 'enquetes', titre: 'Affaire jetée', state: 'trashed' },
        { id: 'doc-lien', type: 'documents', titre: 'Bail du hangar', state: 'active' },
        { id: 'doc-ev', type: 'documents', titre: 'Manifeste du navire', state: 'active' },
        { id: 'doc-autre', type: 'documents', titre: 'Document autre affaire', state: 'active' },
        { id: 'doc-trash', type: 'documents', titre: 'Document supprimé', state: 'trashed' },
        { id: 'note-1', type: 'notes', texte: 'Note personnelle', state: 'active' },
        // Liens directs sur enq-1
        { id: 'l-1', type: 'liens', a: 'pnj-direct-a', b: 'enq-1', state: 'active' },
        { id: 'l-2', type: 'liens', a: 'enq-1', b: 'pnj-direct-b', state: 'active' },
        { id: 'l-3', type: 'liens', a: 'enq-1', b: 'doc-lien', state: 'active' },
        { id: 'l-4', type: 'liens', a: 'enq-1', b: 'note-1', state: 'active' },
        { id: 'l-5', type: 'liens', a: 'enq-1', b: 'enq-2', state: 'active' },
        { id: 'l-6', type: 'liens', a: 'enq-1', b: 'doc-trash', state: 'active' },
        { id: 'l-7', type: 'liens', a: 'enq-1', b: 'pnj-lien-trashed', state: 'trashed' },
        // Liens via pièces rattachées
        { id: 'l-8', type: 'liens', a: 'doc-lien', b: 'pnj-via-doc-lien', state: 'active' },
        { id: 'l-9', type: 'liens', a: 'pnj-via-doc-ev', b: 'doc-ev', state: 'active' },
        { id: 'l-10', type: 'liens', a: 'doc-trash', b: 'pnj-via-doc-trash', state: 'active' },
        // Autre affaire à exclure
        { id: 'l-11', type: 'liens', a: 'enq-2', b: 'pnj-autre-affaire', state: 'active' },
        { id: 'l-12', type: 'liens', a: 'enq-2', b: 'doc-autre', state: 'active' },
        { id: 'l-13', type: 'liens', a: 'doc-autre', b: 'pnj-doc-autre', state: 'active' },
        // Événements
        {
            id: 'ev-1',
            type: 'evenements',
            enquete: 'enq-1',
            pnjs: ['pnj-ev-1', 'pnj-direct-a'],
            documents: ['doc-ev', 'doc-trash'],
            state: 'active',
        },
        {
            id: 'ev-trash',
            type: 'evenements',
            enquete: 'enq-1',
            pnjs: ['pnj-ev-trashed'],
            state: 'trashed',
        },
        {
            id: 'ev-2',
            type: 'evenements',
            enquete: 'enq-2',
            pnjs: ['pnj-ev-autre'],
            state: 'active',
        },
    ];

    assert.equal(pnjIdsForEnquete('', records).size, 0);
    assert.equal(pnjIdsForEnquete('inconnue', records).size, 0);
    assert.equal(pnjIdsForEnquete('enq-trash', records).size, 0);
    assert.equal(pnjIdsForEnquete('doc-lien', records).size, 0);

    const ids = pnjIdsForEnquete('enq-1', records);
    assert.deepEqual([...ids].sort(), [
        'pnj-direct-a',
        'pnj-direct-b',
        'pnj-ev-1',
        'pnj-via-doc-ev',
        'pnj-via-doc-lien',
    ]);
});

test('availableEnquetesList place les actives avant les archivées, trie en français et exclut les trashed', () => {
    const records = [
        { id: 'e-4', type: 'enquetes', titre: 'Zèle archivé', archive: true, state: 'active' },
        { id: 'e-2', type: 'enquetes', titre: 'Échevin suspect', archive: false, state: 'active' },
        { id: 'e-1', type: 'enquetes', titre: 'Affaire du Quai', state: 'active' },
        { id: 'e-dup', type: 'enquetes', titre: 'Affaire du Quai', state: 'active' },
        { id: 'e-1-dup', type: 'enquetes', titre: 'Doublon ignoré', state: 'active' },
        { id: 'e-3', type: 'enquetes', titre: 'Archive ancienne', archive: true, state: 'active' },
        { id: 'e-trash', type: 'enquetes', titre: 'Abolie', state: 'trashed' },
        { id: 'doc-1', type: 'documents', titre: 'Document ignoré', state: 'active' },
    ];
    // Injecte un doublon d'id pour vérifier la déduplication
    records.splice(3, 0, { id: 'e-1', type: 'enquetes', titre: 'Doublon même id', state: 'active' });

    const list = availableEnquetesList(records);
    assert.deepEqual(
        list.map(item => item.id),
        ['e-1', 'e-dup', 'e-1-dup', 'e-2', 'e-3', 'e-4']
    );
});

test('createPnjEnquetesBridge ne charge pas le runtime si anonyme et transmet les options légères si connecté', async () => {
    let loadCalls = 0;
    let clientOptions = null;
    let clientClosed = 0;
    const changes = [];

    const bridge = createPnjEnquetesBridge({
        onChange: state => changes.push(state),
        loadRuntime: async () => {
            loadCalls += 1;
            return {
                createEnqueteClient: options => {
                    clientOptions = options;
                    return {
                        close: () => {
                            clientClosed += 1;
                        },
                    };
                },
            };
        },
    });

    await bridge.syncAuth(null);
    assert.equal(loadCalls, 0);
    assert.deepEqual(bridge.getState(), {
        authenticated: false,
        ready: false,
        session: null,
        records: [],
    });
    assert.equal(changes.length, 1);

    await bridge.syncAuth({ uid: 'uid-test-1' });
    assert.equal(loadCalls, 1);
    assert.equal(clientOptions.enablePersistence, false);
    assert.equal(clientOptions.subscribePnjs, false);
    assert.deepEqual(clientOptions.types, ['enquetes', 'documents', 'liens', 'evenements']);

    // Un second syncAuth avec le même uid ne recrée pas le client
    await bridge.syncAuth({ uid: 'uid-test-1' });
    assert.equal(loadCalls, 1);

    // Session valide + authState ready -> expose uniquement les enregistrements non trashed
    clientOptions.onChange({
        authState: 'ready',
        session: { active: true, maintenance: false, role: 'joueur' },
        records: [
            { id: 'enq-1', type: 'enquetes', titre: 'Affaire du Quai', state: 'active' },
            { id: 'enq-trash', type: 'enquetes', titre: 'Supprimée', state: 'trashed' },
        ],
    });
    const stateReady = bridge.getState();
    assert.equal(stateReady.authenticated, true);
    assert.equal(stateReady.ready, true);
    assert.deepEqual(stateReady.records.map(r => r.id), ['enq-1']);

    // La copie superficielle de getState ne mute pas l'état interne
    stateReady.records.push({ id: 'intrusion' });
    assert.deepEqual(bridge.getState().records.map(r => r.id), ['enq-1']);

    // Déconnexion -> ferme le client et vide l'état
    await bridge.syncAuth(null);
    assert.equal(clientClosed, 1);
    assert.deepEqual(bridge.getState(), {
        authenticated: false,
        ready: false,
        session: null,
        records: [],
    });
});

test('createPnjEnquetesBridge bloque toute donnée si session inactive, en maintenance ou ancien membre', async () => {
    let clientOptions = null;
    const bridge = createPnjEnquetesBridge({
        loadRuntime: async () => ({
            createEnqueteClient: options => {
                clientOptions = options;
                return { close: () => {} };
            },
        }),
    });

    await bridge.syncAuth({ uid: 'uid-test-2' });

    const sampleRecords = [{ id: 'enq-1', type: 'enquetes', titre: 'Affaire du Quai', state: 'active' }];

    for (const session of [
        null,
        { active: false, maintenance: false, role: 'joueur' },
        { active: true, maintenance: true, role: 'mj' },
        { active: true, maintenance: false, role: 'ancien' },
    ]) {
        clientOptions.onChange({ authState: 'ready', session, records: sampleRecords });
        assert.equal(bridge.getState().ready, false);
        assert.deepEqual(bridge.getState().records, []);
    }

    clientOptions.onChange({
        authState: 'loading',
        session: { active: true, maintenance: false, role: 'mj' },
        records: sampleRecords,
    });
    assert.equal(bridge.getState().ready, false);
    assert.deepEqual(bridge.getState().records, []);
});

test('createPnjEnquetesBridge gère la course quand syncAuth(null) ou close() survient avant la résolution de loadRuntime', async () => {
    const pendingSignOut = deferred();
    let clientCreated = 0;

    const bridgeA = createPnjEnquetesBridge({
        loadRuntime: () => pendingSignOut.promise,
    });

    const authPromiseA = bridgeA.syncAuth({ uid: 'uid-race-1' });
    await bridgeA.syncAuth(null);
    pendingSignOut.resolve({
        createEnqueteClient: () => {
            clientCreated += 1;
            return { close: () => {} };
        },
    });
    await authPromiseA;

    assert.equal(clientCreated, 0);
    assert.deepEqual(bridgeA.getState(), {
        authenticated: false,
        ready: false,
        session: null,
        records: [],
    });

    const pendingClose = deferred();
    let closedCount = 0;
    const bridgeB = createPnjEnquetesBridge({
        loadRuntime: () => pendingClose.promise,
    });

    const authPromiseB = bridgeB.syncAuth({ uid: 'uid-race-2' });
    bridgeB.close();
    pendingClose.resolve({
        createEnqueteClient: () => {
            clientCreated += 1;
            return {
                close: () => {
                    closedCount += 1;
                },
            };
        },
    });
    await authPromiseB;

    assert.equal(clientCreated, 0);
    assert.equal(closedCount, 0);
    assert.deepEqual(bridgeB.getState(), {
        authenticated: false,
        ready: false,
        session: null,
        records: [],
    });

    // Après close(), un nouvel appel syncAuth ne charge rien
    await bridgeB.syncAuth({ uid: 'uid-race-3' });
    assert.equal(clientCreated, 0);
});
