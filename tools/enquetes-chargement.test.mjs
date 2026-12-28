// Chargement de l'onglet Enquêtes : client gardé ouvert, session connue affichée sans attendre le serveur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createWarmEnquetes } from '../js/mobile/enquetes-warm.js';
import { donneesAffichables } from '../js/mobile/ui.js';

const settle = () => new Promise(resolve => { globalThis.setTimeout(resolve, 5); });

function fakeRuntime() {
    const log = { created: 0, closed: 0, retried: 0, reads: [] };
    const state = { authState: 'ready', session: { uid: 'u1' }, dataEpoch: 1, records: [{ id: 'd1', type: 'documents', zone: 'commun', revision: 1, files: ['f1'] }], pnjs: [] };
    let handlers = null;
    const module = {
        newEnqueteId: () => 'id',
        createEnqueteClient(options) {
            log.created++; handlers = options;
            return { getState: () => ({ ...state }), retry: async () => { log.retried++; }, revalidate: async () => { log.revalidated = (log.revalidated || 0) + 1; }, close: () => { log.closed++; }, read: async (action, id) => { log.reads.push(`${action}:${id}`); if (log.failRead) throw new Error('réseau'); return { items: [] }; } };
        },
    };
    return { log, state, module, emit: () => handlers.onChange({ ...state }), fail: () => handlers.onError(new Error('refus')) };
}

test('un seul client pour tous les écrans : le suivant reçoit aussitôt les données déjà là', async () => {
    const fake = fakeRuntime(), warm = createWarmEnquetes({ loadRuntime: async () => fake.module });
    await warm.preload();
    assert.equal(fake.log.created, 1);
    const seen = [[], []];
    const first = (await warm.loadRuntime()).createEnqueteClient({ onChange: s => seen[0].push(s) });
    assert.equal(seen[0].length, 0, 'l’écran range son client avant le premier affichage');
    await settle();
    assert.equal(seen[0][0].records[0].id, 'd1');
    first.close();
    fake.emit();
    assert.equal(seen[0].length, 1, 'un écran fermé ne reçoit plus rien');
    const runtime = await warm.loadRuntime();
    assert.equal(runtime.newEnqueteId(), 'id');
    runtime.createEnqueteClient({ onChange: s => seen[1].push(s) });
    await settle();
    assert.equal(seen[1].length, 1);
    assert.deepEqual([fake.log.created, fake.log.closed, fake.log.retried, fake.log.revalidated], [1, 0, 0, 2]);
    warm.stop();
    assert.equal(fake.log.closed, 1);
});

test('après une erreur, l’écran suivant repart d’une session fraîche', async () => {
    const fake = fakeRuntime(), warm = createWarmEnquetes({ loadRuntime: async () => fake.module });
    await warm.preload();
    fake.fail();
    const { createEnqueteClient } = await warm.loadRuntime();
    createEnqueteClient({ onChange() {} }).close();
    await settle();
    assert.equal(fake.log.retried, 0, 'écran déjà refermé');
    createEnqueteClient({ onChange() {} }); await settle();
    createEnqueteClient({ onChange() {} }); await settle();
    assert.equal(fake.log.retried, 1);
    fake.state.authState = 'error';
    createEnqueteClient({ onChange() {} }); await settle();
    assert.equal(fake.log.retried, 2);
});

test('liste de fichiers : gardée tant que le document et ses annotations ne bougent pas', async () => {
    const fake = fakeRuntime(), warm = createWarmEnquetes({ loadRuntime: async () => fake.module });
    const { createEnqueteClient } = await warm.loadRuntime();
    const client = createEnqueteClient({ onChange() {} });
    const count = async expected => { await client.read('files', 'd1').catch(() => {}); assert.equal(fake.log.reads.length, expected); };
    await count(1); await count(1);
    fake.state.records = [{ ...fake.state.records[0], revision: 2 }]; await count(2);
    fake.state.records = [...fake.state.records, { id: 'a1', type: 'annotations', document: 'd1', zone: 'commun', revision: 1 }]; await count(3);
    fake.state.dataEpoch++; await count(4);
    fake.state.session = { uid: 'u2' }; fake.log.failRead = true; await count(5);
    await count(6);
    await client.read('history', 'd1').catch(() => {}); await client.read('history', 'd1').catch(() => {});
    assert.equal(fake.log.reads.length, 8, 'le reste est toujours redemandé');
});

test('le préchargement attend les PNJ et ne casse rien hors réseau', async () => {
    const state = (phase, status) => ({ connection: { phase }, resources: { pnjs: { status } } });
    assert.deepEqual([state('idle', 'loading'), state('loading', 'loading'), state('syncing', 'loading'), state('syncing', 'ready'), state('offline-empty', 'loading'), undefined].map(donneesAffichables), [false, false, false, true, true, false]);
    let online = false;
    const fake = fakeRuntime(), warm = createWarmEnquetes({ loadRuntime: async () => { if (!online) throw new Error('hors réseau'); return fake.module; } });
    await warm.preload();
    online = true;
    await warm.loadRuntime();
});

// ---- runtime réel, Firebase simulé
const KEY = '__enqChargement', S = `globalThis.${KEY}`;
const stub = globalThis[KEY] = { auth: { currentUser: null }, listeners: [], calls: [], cleared: 0 };
stub.onSnapshot = (target, ...rest) => {
    const [next, error] = rest.filter(v => typeof v === 'function');
    const entry = { path: target.path, next, error, active: true };
    stub.listeners.push(entry);
    return () => { entry.active = false; };
};
stub.call = () => new Promise((resolve, reject) => { stub.calls.push({ resolve, reject }); });
const store = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => { store.delete(k); }, key: i => [...store.keys()][i], get length() { return store.size; },
} });
const modules = {
    'firebase-auth.js': `export const onAuthStateChanged=(_,cb)=>{${S}.authCallback=cb;return()=>{};};`,
    'firebase-firestore.js': `export const collection=(db,path)=>({path}),doc=collection,query=c=>c,where=()=>({}),onSnapshot=(...a)=>${S}.onSnapshot(...a),runTransaction=async()=>{},serverTimestamp=()=>null,enableIndexedDbPersistence=async()=>{},terminate=async()=>{},clearIndexedDbPersistence=async()=>{};`,
    'firebase-functions.js': `export const httpsCallable=()=>async()=>({data:await ${S}.call()});`,
    'firebase-storage.js': 'export const ref=()=>({}),uploadBytesResumable=()=>{},getBlob=async()=>{},deleteObject=async()=>{};',
    './firebase-init.js': `export const auth=${S}.auth,db={},storage={},functions={},isDefaultFirestorePersisted=()=>false,markDefaultFirestorePersisted=()=>{};`,
    './auth.js': 'export const loginWithGoogle=()=>{},logout=async()=>{};',
};
registerHooks({ resolve(specifier, context, next) {
    const name = specifier.startsWith('https://www.gstatic.com/') ? specifier.split('/').pop() : context.parentURL?.includes('/js/enquetes-runtime.js') ? specifier : null;
    return modules[name] ? { url: 'data:text/javascript,' + encodeURIComponent(modules[name]), shortCircuit: true } : next(specifier, context);
} });

const session = { uid: 'u1', role: 'mj', active: true, maintenance: false, protocol: 1 };
let instance = 0;
async function start(stored) {
    store.clear(); stub.listeners.length = 0; stub.calls.length = 0;
    if (stored) store.set('wfrp-enq-session:u1', typeof stored === 'string' ? stored : JSON.stringify(stored));
    const { createEnqueteClient } = await import(`../js/enquetes-runtime.js?essai=${++instance}`);
    const errors = [], client = createEnqueteClient({ onChange() {}, onError: e => errors.push(e) });
    stub.auth.currentUser = { uid: 'u1' };
    void stub.authCallback(stub.auth.currentUser);
    await settle();
    return { client, errors, live: () => stub.listeners.filter(l => l.active).map(l => l.path) };
}

test('session connue : les lectures partent sans attendre la réponse du serveur, et ne sont pas relancées', async () => {
    const { client, live } = await start(session);
    assert.equal(stub.calls.length, 1, 'la confirmation est demandée');
    assert.ok(live().includes('enq_mj/data/enquetes'));
    assert.equal(client.getState().authState, 'ready');
    assert.equal(client.getState().loading, true);
    const before = stub.listeners.length, epoch = client.getState().dataEpoch;
    stub.calls[0].resolve({ ...session }); await settle();
    assert.deepEqual([stub.listeners.length, client.getState().dataEpoch], [before, epoch]);
    for (const l of [...stub.listeners]) if (l.path.startsWith('enq_') && l.path !== 'enq_control/public') l.next({ docs: [], metadata: { fromCache: false } });
    assert.equal(client.getState().loading, false);
    client.close();
});

test('session connue mais refusée : tout est retiré de l’écran et oublié', async () => {
    const { client, errors, live } = await start(session);
    stub.listeners.find(l => l.path === 'enq_commun/data/documents').next({ docs: [{ id: 'd', data: () => ({}) }], metadata: { fromCache: true } });
    assert.equal(client.getState().records.length, 1);
    stub.calls[0].reject(Object.assign(new Error('refus'), { code: 'functions/permission-denied' })); await settle();
    const state = client.getState();
    assert.deepEqual([state.authState, state.session, state.records.length, live().length, errors.length], ['error', null, 0, 0, 1]);
    assert.equal(store.has('wfrp-enq-session:u1'), false);
    client.close();
});

test('panne passagère : les données restent ; rôle corrigé : les lectures repartent avec le bon rôle', async () => {
    const down = await start(session);
    stub.calls[0].reject(Object.assign(new Error('panne'), { code: 'functions/unavailable' })); await settle();
    assert.equal(down.client.getState().authState, 'ready');
    assert.ok(down.live().length > 0);
    down.client.close();
    const demoted = await start(session);
    stub.calls[0].resolve({ ...session, role: 'joueur' }); await settle();
    assert.equal(demoted.client.getState().session.role, 'joueur');
    assert.equal(demoted.live().some(p => p.startsWith('enq_mj/')), false);
    assert.equal(stub.calls.length, 1);
    demoted.client.close();
});

test('client gardé ouvert : le retour du réseau et une réadmission sont pris en compte', async () => {
    const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), network = value => Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: value } });
    const now = Date.now;
    try {
        network(false);
        const { client } = await start(session);
        stub.calls[0].reject(new Error('hors réseau')); await settle();
        assert.equal(client.getState().session.offline, true);
        const opened = stub.listeners.length;
        network(true);
        void client.revalidate(); await settle();
        stub.calls[1].resolve({ ...session }); await settle();
        assert.equal(client.getState().session.offline, undefined);
        assert.equal(stub.listeners.length, opened, 'les lectures ne sont pas relancées');
        await client.revalidate();
        assert.equal(stub.calls.length, 2, 'accès vérifié il y a moins de 5 minutes');
        client.close();

        const back = await start({ ...session, role: 'ancien' });
        stub.calls[0].resolve({ ...session, role: 'ancien' }); await settle();
        assert.equal(back.live().includes('enq_commun/data/enquetes'), false);
        Date.now = () => now() + 6 * 60 * 1000;
        void back.client.revalidate(); await settle();
        stub.calls[1].resolve({ ...session, role: 'joueur' }); await settle();
        assert.equal(back.live().includes('enq_commun/data/enquetes'), true);
        back.client.close();
    } finally { Date.now = now; Object.defineProperty(globalThis, 'navigator', nav); }
});

test('session gardée absente, abîmée, d’un autre compte ou d’une autre version : on attend le serveur', async () => {
    for (const stored of [null, '{abîmé', { ...session, uid: 'u2' }, { ...session, protocol: 0 }, { ...session, active: false }]) {
        const { client, live } = await start(stored);
        assert.equal(client.getState().authState, 'loading');
        assert.equal(live().length, 0);
        stub.calls[0].resolve({ ...session }); await settle();
        assert.equal(client.getState().authState, 'ready');
        client.close();
    }
});
