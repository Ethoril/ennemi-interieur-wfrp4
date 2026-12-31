/* global URL, Request, Response, structuredClone */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash, webcrypto } from 'node:crypto';
import { clearTimeout, setImmediate, setTimeout } from 'node:timers';
import { createMiseAJourAuto, remettreHauteur } from '../js/mobile/mise-a-jour.js';
import { createPwaController } from '../js/mobile/pwa.js';
import { createEnqueteWorkspaceView, lireMemoireEnquetes, remettreMemoireEnquetes } from '../js/enquetes-workspace.js';
import { calculerEmpreintes } from './empreintes.mjs';

const lire = nom => fs.readFileSync(new URL(`../${nom}`, import.meta.url), 'utf8');
const pause = () => new Promise(resolve => setImmediate(resolve));

function cible() {
    const ecouteurs = new Map();
    return {
        ecouteurs,
        addEventListener(type, f) { ecouteurs.set(type, [...(ecouteurs.get(type) || []), f]); },
        removeEventListener(type, f) { ecouteurs.set(type, (ecouteurs.get(type) || []).filter(x => x !== f)); },
        emettre(type, event = {}) { for (const f of ecouteurs.get(type) || []) f(event); },
    };
}
function memoire(initial = {}) {
    const m = new Map(Object.entries(initial));
    return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}
function banc({ page = 'v1', enLigne = 'v2', storage = memoire(), occupe = false, reponse } = {}) {
    const etat = { reports: [], recharges: 0, heure: 1000, occupe, enLigne, demandes: 0 };
    const documentRef = Object.assign(cible(), { visibilityState: 'visible', querySelector: () => ({ content: page }) });
    const windowRef = { document: documentRef, location: { hash: '#/fiches/a/journal', reload: () => { etat.recharges += 1; } } };
    const maj = createMiseAJourAuto({
        windowRef, documentRef, storage, now: () => etat.heure, estOccupe: () => etat.occupe, lireEcran: () => ({ hauteur: 420 }),
        onReport: version => etat.reports.push(version),
        fetchRef: reponse || (async () => { etat.demandes += 1; return { ok: true, text: async () => `const APP_VERSION = '${etat.enLigne}';` }; }),
    });
    maj.start();
    const revenir = async () => { documentRef.emettre('visibilitychange'); await pause(); };
    return { etat, documentRef, windowRef, maj, storage, revenir };
}

test('une nouvelle version recharge au retour, une seule fois, et rend le même écran', async () => {
    const a = banc();
    await a.revenir();
    assert.equal(a.etat.recharges, 1);
    // Page rechargée mais restée ancienne (publication en cours) : pas de boucle.
    const b = banc({ storage: a.storage });
    await b.revenir(); await b.revenir();
    assert.equal(b.etat.recharges, 0);
    assert.equal(b.maj.seChargeDe('v2'), false, 'le bandeau reprend la main');
    assert.equal(b.maj.seChargeDe('v3'), true);
    assert.equal(b.maj.reprendre().hauteur, 420);
    assert.equal(b.maj.reprendre(), null, 'rendu une seule fois');
    b.etat.enLigne = 'v3';
    await b.revenir();
    assert.equal(b.etat.recharges, 1, 'la version suivante passe');
});

test('l écran n est pas rendu ailleurs ni trop tard', async () => {
    for (const changer of [b => { b.windowRef.location.hash = '#/pnjs'; }, b => { b.etat.heure += 61_000; }]) {
        const a = banc(); await a.revenir();
        const b = banc({ storage: a.storage }); changer(b);
        assert.equal(b.maj.reprendre(), null);
    }
});

test('aucun rechargement : même version, hors ligne, site en erreur, saisie, mode de secours, mémoire refusée', async () => {
    const refus = { getItem: () => null, setItem: () => { throw new Error('refus'); }, removeItem() {} };
    for (const [nom, options] of Object.entries({
        meme: { enLigne: 'v1' },
        horsLigne: { reponse: async () => { throw new Error('offline'); } },
        erreur: { reponse: async () => ({ ok: false, text: async () => "APP_VERSION = 'v2'" }) },
        illisible: { reponse: async () => ({ ok: true, text: async () => '<html>' }) },
        saisie: { occupe: true },
        secours: { storage: memoire({ 'wfrp-stockage-secours': '1' }) },
        memoire: { storage: refus },
    })) {
        const b = banc(options); await b.revenir();
        assert.equal(b.etat.recharges, 0, nom);
        assert.deepEqual(b.etat.reports, ['saisie', 'secours', 'memoire'].includes(nom) ? ['v2'] : [], nom);
    }
    const b = banc({ occupe: true }); await b.revenir();
    assert.deepEqual(b.etat.reports, ['v2'], 'bandeau tout de suite');
    assert.equal(b.maj.seChargeDe('v2'), false);
    b.etat.occupe = false; await b.revenir();
    assert.equal(b.etat.recharges, 1, 'nouvel essai au retour suivant');
});

test('un geste, une réponse lente ou un nouveau départ pendant la vérification reportent la mise à jour', async () => {
    for (const gene of [
        b => b.documentRef.emettre('pointerdown'), b => b.documentRef.emettre('keydown'), b => b.documentRef.emettre('wheel'),
        b => { b.etat.heure += 5001; }, b => { b.documentRef.visibilityState = 'hidden'; }, b => b.maj.stop(),
    ]) {
        let repondre;
        const b = banc({ reponse: () => new Promise(resolve => { repondre = () => resolve({ ok: true, text: async () => "APP_VERSION = 'v2'" }); }) });
        await b.revenir(); gene(b); repondre(); await pause();
        assert.equal(b.etat.recharges, 0, gene.toString());
        assert.deepEqual(b.etat.reports, /hidden|stop/u.test(gene.toString()) ? [] : ['v2'], gene.toString());
    }
});

test('le choix d une photo ne se fait jamais couper', async () => {
    for (const fin of ['change', 'cancel']) {
        const b = banc(); const target = { type: 'file' };
        b.documentRef.emettre('click', { target });
        await b.revenir();
        assert.equal(b.etat.recharges, 0);
        b.documentRef.emettre(fin, { target });
        await b.revenir();
        assert.equal(b.etat.recharges, 1);
    }
});

test('stop retire tous les écouteurs', () => {
    const b = banc(); b.maj.stop();
    for (const [type, liste] of b.documentRef.ecouteurs) assert.equal(liste.length, 0, type);
});

test('la hauteur revient quand le contenu est chargé, et cède au premier geste', () => {
    const monter = () => {
        let tic; const documentRef = cible(); const etat = { arrets: 0, max: 0, y: 0 };
        const windowRef = { location: { hash: '#/a' }, setInterval: f => { tic = f; return 1; }, clearInterval: () => { etat.arrets += 1; } };
        const container = { get scrollTop() { return etat.y; }, set scrollTop(v) { etat.y = Math.min(v, etat.max); } };
        remettreHauteur({ container, hauteur: 300, documentRef, windowRef });
        return { etat, documentRef, windowRef, tic: () => tic() };
    };
    const a = monter();
    a.tic(); assert.equal(a.etat.y, 0);
    a.etat.max = 1000; a.tic(); assert.equal(a.etat.y, 300);
    a.etat.y = 0; a.tic(); assert.equal(a.etat.y, 300, 'un rendu tardif ne gagne pas');
    a.tic(); a.tic(); a.tic(); assert.equal(a.etat.arrets, 1);
    const b = monter(); b.documentRef.emettre('pointerdown'); assert.equal(b.etat.arrets, 1);
    const c = monter(); c.windowRef.location.hash = '#/b'; c.tic(); assert.equal(c.etat.arrets, 1);
});

test('la mémoire de l accueil Enquêtes survit au rechargement et ignore un contenu abîmé', () => {
    const avant = structuredClone(lireMemoireEnquetes());
    remettreMemoireEnquetes({ espace: { uid: 'u', section: 'notes', search: 'forge', filter: 4, autre: 'x' }, contextes: [['d', 'e'], 3] });
    assert.deepEqual(lireMemoireEnquetes(), { espace: { ...avant.espace, uid: 'u', section: 'notes', search: 'forge' }, contextes: [['d', 'e']] });
    for (const rien of [null, undefined, {}, { espace: 3, contextes: 'x' }]) remettreMemoireEnquetes(rien);
    assert.equal(lireMemoireEnquetes().espace.search, 'forge');
    assert.equal(typeof createEnqueteWorkspaceView, 'function');
});

// Worker en attente : `version` est ce qu'il annonce, la page ouverte est en v2.
async function pwaAvecWorker(version, majAutomatique, options = {}) {
    const documentRef = Object.assign(cible(), { visibilityState: 'visible', querySelector: () => ({ content: 'v2' }) });
    const messages = []; const annonces = []; let recharges = 0;
    const worker = Object.assign(cible(), { state: 'installed', postMessage(message, ports) {
        messages.push(message.type);
        if (message.type === 'GET_VERSION') ports[0].postMessage({ version });
    } });
    const serviceWorker = Object.assign(cible(), { controller: {}, register: async () => Object.assign(cible(), { waiting: worker, update: async () => {} }) });
    const windowRef = Object.assign(cible(), { document: documentRef, navigator: { serviceWorker, userAgent: 'Android' }, setTimeout, clearTimeout,
        MessageChannel: class { constructor() { const p1 = { close() {} }; this.port1 = p1; this.port2 = { close() {}, postMessage: data => p1.onmessage({ data }) }; } },
        location: { reload: () => { recharges += 1; } } });
    const pwa = createPwaController({ windowRef, documentRef, majAutomatique, ...options, announce: texte => annonces.push(texte) });
    await pwa.start(); await pause();
    return { pwa, messages, annonces, serviceWorker, recharges: () => recharges };
}

test('page déjà à jour : le worker prend le relais sans bandeau ni rechargement', async () => {
    const b = await pwaAvecWorker('v2', () => true);
    assert.ok(b.messages.includes('SKIP_WAITING'));
    assert.equal(b.pwa.getState().updateAvailable, false);
    b.serviceWorker.emettre('controllerchange');
    assert.equal(b.recharges(), 0);
    assert.deepEqual(b.annonces, []);
    b.pwa.stop();
});

test('page ancienne : silence si la mise à jour automatique s en charge, bandeau sinon', async () => {
    const calme = await pwaAvecWorker('v3', version => version === 'v3');
    assert.equal(calme.pwa.getState().updateAvailable, true, 'le bouton de Réglages reste');
    assert.equal(calme.pwa.getState().updateQuiet, true);
    assert.deepEqual(calme.annonces, []);
    assert.ok(!calme.messages.includes('SKIP_WAITING'));
    const echec = await pwaAvecWorker('v3', () => false);
    assert.equal(echec.pwa.getState().updateQuiet, false);
    assert.match(echec.annonces.at(-1), /Mise à jour disponible/u);
    calme.pwa.stop(); echec.pwa.stop();
});

test('version signalée : bandeau immédiat, puis rechargement direct sans attendre le worker', async () => {
    let quitter = false; let appels = 0;
    const b = await pwaAvecWorker('v3', () => true, { router: { canLeaveCurrent: () => quitter }, recharger: () => { appels += 1; return true; } });
    assert.equal(b.pwa.getState().updateQuiet, true);
    b.pwa.signalerVersion('v3'); b.pwa.signalerVersion('v3');
    assert.equal(b.pwa.getState().updateQuiet, false);
    assert.equal(b.annonces.length, 1);
    // Le worker pris en charge par une autre fenêtre ne fait pas disparaître le bandeau : la page est toujours ancienne.
    b.serviceWorker.emettre('controllerchange');
    assert.equal(b.pwa.getState().updateAvailable, true);
    assert.equal(await b.pwa.requestUpdate(), false);
    assert.equal(appels, 0, 'une saisie à garder retient le bouton');
    quitter = true;
    assert.equal(await b.pwa.requestUpdate(), true);
    assert.equal(appels, 1);
    assert.ok(!b.messages.includes('SKIP_WAITING'));
    b.pwa.stop();
});

test('empreintes.json est à jour et couvre tout le précache', async () => {
    assert.equal(lire('empreintes.json').replaceAll('\r\n', '\n'), await calculerEmpreintes(), 'lancer « node tools/empreintes.mjs »');
});

// Installation du worker : anciens fichiers `copies`, empreintes servies par le site.
async function installer({ copies, manifeste }) {
    const origine = 'https://example.test/';
    const url = r => new URL(typeof r === 'string' ? r : r.url, origine).href;
    class Requete { constructor(u, init = {}) { this.url = u; Object.assign(this, init); } }
    const creer = (entrees = {}) => {
        const m = new Map(Object.entries(entrees).map(([k, texte]) => [url(k), new Response(texte)]));
        return { m, match: async r => m.get(url(r))?.clone(), put: async (r, v) => { m.set(url(r), v); }, add: async () => { throw new Error('CDN'); },
            addAll: async liste => { telecharges.push(...liste.map(r => r.url)); } };
    };
    const telecharges = [];
    const boites = new Map([['wfrp-images-v1', creer({ './js/auth.js': 'piège' })], ['wfrp-cache-v0', creer(copies)]]);
    let install;
    vm.runInNewContext(lire('sw.js'), { URL, Promise, Uint8Array, Response, Request: Requete, console,
        self: { crypto: webcrypto, location: { origin: 'https://example.test' }, addEventListener: (type, f) => { if (type === 'install') install = f; } },
        caches: { keys: async () => [...boites.keys()], match: async () => undefined,
            open: async nom => { if (!boites.has(nom)) boites.set(nom, creer()); return boites.get(nom); } },
        fetch: async () => { if (!manifeste) throw new Error('absent'); return new Response(JSON.stringify(manifeste)); } });
    let attente; install({ waitUntil: p => { attente = p; } }); await attente;
    const version = lire('sw.js').match(/APP_VERSION = '([^']+)'/u)[1];
    return { telecharges, nouvelle: boites.get('wfrp-cache-' + version).m, url };
}
const empreinte = texte => createHash('sha256').update(texte).digest('hex').slice(0, 16);

test('l installation reprend les fichiers inchangés et ne télécharge que les autres', async () => {
    const { version, fichiers } = JSON.parse(await calculerEmpreintes());
    const total = Object.keys(fichiers).length;
    const manifeste = { version, fichiers: { ...fichiers, './js/auth.js': empreinte('même'), './js/utils.js': empreinte('neuf') } };
    const copies = { './js/auth.js': 'même', './js/utils.js': 'vieux' };
    const r = await installer({ copies, manifeste });
    assert.equal(r.telecharges.length, total - 1);
    assert.ok(!r.telecharges.includes('./js/auth.js'));
    assert.ok(r.telecharges.includes('./js/utils.js'), 'une copie dépassée est retéléchargée');
    assert.equal(await r.nouvelle.get(r.url('./js/auth.js')).text(), 'même');
    assert.ok(!r.nouvelle.has(r.url('./js/utils.js')));
    // Manifeste absent, ou d'une autre publication : tout est téléchargé, comme avant.
    for (const autre of [null, { ...manifeste, version: 'v0' }, {}]) {
        assert.equal((await installer({ copies, manifeste: autre })).telecharges.length, total);
    }
});

test('la version en ligne ne vient jamais d une copie du worker', () => {
    let surFetch;
    vm.runInNewContext(lire('sw.js'), { URL, Promise, Request, fetch: async () => new Response(''), caches: { open: async () => ({ put: async () => {} }) },
        self: { location: { origin: 'https://example.test' }, addEventListener: (type, f) => { if (type === 'fetch') surFetch = f; } } });
    const intercepte = nom => {
        let pris = false;
        surFetch({ request: new Request(`https://example.test/jdr/${nom}`), respondWith: () => { pris = true; }, waitUntil() {} });
        return pris;
    };
    assert.equal(intercepte('sw.js'), false);
    assert.equal(intercepte('js/auth.js'), true);
});
