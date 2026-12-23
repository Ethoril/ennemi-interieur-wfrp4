import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createPublicStore } from '../js/mobile/store.js';
import { createPublicRelationsRepository } from '../js/data/relations-repository.js';
import * as ui from '../js/mobile/ui.js';
import { setImmediate } from 'node:timers';
import { URL } from 'node:url';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const source = read('js/mobile/stockage-secours.js');
const CLE = 'wfrp-stockage-secours';

// Faux navigateur : `idb` vaut 'sain', 'muet' (aucun évènement), 'muet-ecriture' ou 'refuse'.
function navigateur({ idb = 'sain', drapeau = null, sessionRefusee = false } = {}) {
    const session = new Map(drapeau ? [[CLE, drapeau]] : []);
    const etat = { recharges: 0, ouvertures: 0, visible: true, idb };
    const ticks = new Set();
    const noeuds = { '#m-stockage': { hidden: true }, '#m-stockage-texte': { textContent: '' }, '#m-stockage-secours': { hidden: true, addEventListener(_, fn) { this.clic = fn; } } };
    const plusTard = fn => Promise.resolve().then(fn);
    const factory = {
        open() {
            etat.ouvertures += 1;
            const requete = {};
            if (etat.idb === 'muet') return requete;
            if (etat.idb === 'refuse') { plusTard(() => requete.onerror?.({ preventDefault() {} })); return requete; }
            requete.result = {
                close() {}, createObjectStore() {},
                transaction() {
                    const tx = { objectStore: () => ({ put() {} }) };
                    if (etat.idb !== 'muet-ecriture') plusTard(() => tx.oncomplete?.());
                    return tx;
                },
            };
            plusTard(() => { requete.onupgradeneeded?.(); requete.onsuccess?.(); });
            return requete;
        },
    };
    const contexte = {
        indexedDB: factory,
        sessionStorage: {
            getItem: cle => { if (sessionRefusee) throw new Error('refus'); return session.get(cle) ?? null; },
            setItem: (cle, v) => { if (sessionRefusee) throw new Error('refus'); session.set(cle, v); },
            removeItem: cle => session.delete(cle),
        },
        location: { reload() { etat.recharges += 1; } },
        document: {
            readyState: 'complete', get hidden() { return !etat.visible; },
            querySelector: s => noeuds[s] ?? null, addEventListener() {},
        },
        setInterval: fn => { ticks.add(fn); return fn; },
        clearInterval: fn => ticks.delete(fn),
    };
    contexte.window = contexte;
    vm.runInNewContext(source, contexte);
    const pause = () => new Promise(r => setImmediate(r));
    return {
        etat, session, noeuds, contexte,
        async secondes(n) { await pause(); for (let i = 0; i < n; i++) for (const t of [...ticks]) t(); await pause(); },
    };
}

test('stockage sain : rien ne change, même après une longue attente', async () => {
    const n = navigateur();
    n.contexte.wfrpStockage.donneesRecues();
    await n.secondes(60);
    assert.equal(n.etat.recharges, 0);
    assert.ok(n.contexte.indexedDB);
    assert.equal(n.noeuds['#m-stockage'].hidden, true);
});

for (const idb of ['muet', 'muet-ecriture']) test(`stockage ${idb} : un seul rechargement en mode de secours`, async () => {
    const n = navigateur({ idb });
    await n.secondes(7);
    assert.equal(n.etat.recharges, 0, 'pas de bascule trop hâtive');
    await n.secondes(1);
    assert.equal(n.etat.recharges, 1, 'bascule à la huitième seconde');
    await n.secondes(60);
    assert.equal(n.etat.recharges, 1);
    assert.equal(n.session.get(CLE), '1');
});

test('le temps passé en arrière-plan ne compte pas', async () => {
    const n = navigateur({ idb: 'muet' });
    n.etat.visible = false;
    await n.secondes(60);
    assert.equal(n.etat.recharges, 0);
});

test('mode de secours : IndexedDB est masqué, un message conseille de redémarrer, sans boucle', async () => {
    const n = navigateur({ idb: 'muet', drapeau: '1' });
    assert.equal(n.contexte.indexedDB, undefined);
    n.contexte.wfrpStockage.donneesRecues();
    await n.secondes(60);
    assert.equal(n.etat.recharges, 0);
    assert.equal(n.noeuds['#m-stockage'].hidden, false);
    assert.match(n.noeuds['#m-stockage-texte'].textContent, /[Rr]edémarre/u);
    assert.equal(n.session.get(CLE), '1');
});

test('mode de secours : le stockage revenu, le prochain lancement est normal', async () => {
    const n = navigateur({ idb: 'sain', drapeau: '1' });
    await n.secondes(1);
    assert.equal(n.session.has(CLE), false);
    assert.equal(n.etat.recharges, 0, 'aucun rechargement surprise pendant une saisie');
});

test('sessionStorage refusé : message, jamais de boucle de rechargement', async () => {
    const n = navigateur({ idb: 'muet', sessionRefusee: true });
    await n.secondes(60);
    assert.equal(n.etat.recharges, 0);
    assert.equal(n.noeuds['#m-stockage'].hidden, false);
});

test('un refus franc est laissé aux replis existants de Firebase', async () => {
    const n = navigateur({ idb: 'refuse' });
    n.contexte.wfrpStockage.donneesRecues();
    await n.secondes(60);
    assert.equal(n.etat.recharges, 0);
});

test('données jamais reçues malgré un stockage sain : le secours est proposé, pas imposé', async () => {
    const n = navigateur();
    await n.secondes(19);
    assert.equal(n.noeuds['#m-stockage'].hidden, true, 'pas de proposition trop hâtive');
    await n.secondes(1);
    assert.equal(n.etat.recharges, 0);
    assert.equal(n.noeuds['#m-stockage-secours'].hidden, false);
    n.noeuds['#m-stockage-secours'].clic();
    assert.equal(n.etat.recharges, 1);
    assert.equal(n.session.get(CLE), 'donnees');
});

test('app démarrée mais données muettes malgré une sonde saine : bascule automatique, une seule fois', async () => {
    const n = navigateur();
    n.contexte.wfrpStockage.donneesAttendues();
    await n.secondes(10);
    n.contexte.wfrpStockage.donneesAttendues();
    await n.secondes(4);
    assert.equal(n.etat.recharges, 0, 'Firestore a 10 s pour se déclarer hors ligne');
    await n.secondes(1);
    assert.equal(n.etat.recharges, 1);
    assert.equal(n.session.get(CLE), 'donnees');
    await n.secondes(60);
    assert.equal(n.etat.recharges, 1);
});

test('app démarrée et données reçues à temps : aucune bascule, même si un rechargement des données suit', async () => {
    const n = navigateur();
    n.contexte.wfrpStockage.donneesAttendues();
    await n.secondes(14);
    n.contexte.wfrpStockage.donneesRecues();
    n.contexte.wfrpStockage.donneesAttendues();
    await n.secondes(60);
    assert.equal(n.etat.recharges, 0);
});

test('secours dû aux données : une sonde saine ne prouve rien, le drapeau reste et rien ne recharge', async () => {
    const n = navigateur({ drapeau: 'donnees' });
    assert.equal(n.contexte.indexedDB, undefined);
    n.contexte.wfrpStockage.donneesAttendues();
    await n.secondes(60);
    assert.equal(n.session.get(CLE), 'donnees');
    assert.equal(n.etat.recharges, 0);
    assert.match(n.noeuds['#m-stockage-texte'].textContent, /données de ce site/u);
});

// Vrai store et vrai dépôt des relations : au démarrage, la phase passe un instant par « syncing »
// alors qu'aucun PNJ n'est arrivé. Ce passage ne doit pas désarmer la garde.
async function appReelle({ pnjs, enLigne = true, clientEnPanne = false }) {
    const n = navigateur();
    const sdk = { collection: (_, nom) => ({ nom }), query: (...q) => q, where: (...w) => w, onSnapshot: () => () => {} };
    const client = { db: {} };
    let envoyer = null;
    const store = createPublicStore({
        clientFactory: async () => { if (clientEnPanne) throw new Error('panne'); return client; },
        repositoryFactories: () => ({
            pnjs: { subscribeVisible(next) { envoyer = next; pnjs?.(next); return () => {}; } },
            relations: createPublicRelationsRepository({ sdk, client }),
            indices: { subscribeDiscovered(next) { next([], { fromCache: false, hasPendingWrites: false }); return () => {}; } },
        }),
        storage: null, navigatorRef: { onLine: enLigne },
    });
    const phases = [];
    store.subscribe(state => { phases.push(state.connection.phase); ui.signalerStockage(state, n.contexte.wfrpStockage); });
    await store.start();
    return { n, phases, envoyer: (...a) => envoyer(...a) };
}

test('vrai store, PNJ jamais reçus : bascule automatique malgré le passage par syncing', async () => {
    const { n, phases } = await appReelle({});
    assert.ok(phases.includes('syncing'), 'la séquence piège est bien reproduite');
    await n.secondes(15);
    assert.equal(n.etat.recharges, 1);
});

test('vrai store : données du cache, hors ligne ou erreur franche ne basculent jamais', async () => {
    const cas = [
        { pnjs: next => next([], { fromCache: true }) },
        { pnjs: next => next([], { fromCache: false }) },
        { enLigne: false },
        { clientEnPanne: true },
    ];
    for (const options of cas) {
        const { n } = await appReelle(options);
        await n.secondes(60);
        assert.equal(n.etat.recharges, 0, JSON.stringify(Object.keys(options)));
    }
    const tardif = await appReelle({});
    await tardif.n.secondes(11);
    tardif.envoyer([], { fromCache: true });
    await tardif.n.secondes(60);
    assert.equal(tardif.n.etat.recharges, 0, 'réseau coupé : réponse du cache après 10 s');
});

test('données reçues tardivement : la proposition disparaît', async () => {
    const n = navigateur();
    await n.secondes(60);
    n.contexte.wfrpStockage.donneesRecues();
    assert.equal(n.noeuds['#m-stockage'].hidden, true);
});

test('la garde est chargée avant tout module et précachée', () => {
    const html = read('app/index.html');
    const garde = html.indexOf('<script src="../js/mobile/stockage-secours.js"></script>');
    assert.ok(garde > 0 && garde < html.indexOf('type="module"'));
    assert.match(read('sw.js'), /'\.\/js\/mobile\/stockage-secours\.js'/u);
    const app = read('js/mobile/app.js');
    assert.match(app, /signalerStockage\(state, windowRef\.wfrpStockage\)/u);
});
