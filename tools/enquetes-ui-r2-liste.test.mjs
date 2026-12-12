// R-2 (refonte joueur) : écran « Mes enquêtes » (maquette, écran 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { flush } from './lib/enquetes-test-dom.mjs';
import { QA_LABELS, records as seed, pnjs } from './fixtures/enquetes-qa-data.js';
import { sorteDe, resumeEnquete, countNouveautes, buildLinksIndex } from '../js/enquetes-view-model.js';

// Boutons visibles : les entrées d’un menu ⋯ fermé ne comptent pas.
const texts = f => f.container.querySelectorAll('button').filter(b => b.getAttribute('role') !== 'menuitem').map(b => b.textContent);
const tabsOf = f => f.container.querySelectorAll('button').filter(b => b.getAttribute('role') === 'tab');
const card = (f, title) => f.container.querySelectorAll('.enq-card').find(c => c.querySelectorAll('button').some(b => b.textContent === title));
const allText = n => [n.textContent, ...(n.children || []).map(allText)].join(' ');

test('R-2 : une note du groupe est une note, une photo ou une pièce du MJ est un document', () => {
    assert.equal(sorteDe({ type: 'notes' }), 'note');
    assert.equal(sorteDe({ type: 'documents', origine: 'contribution', files: [] }), 'note');
    assert.equal(sorteDe({ type: 'documents', origine: 'contribution', files: ['f'] }), 'document');
    assert.equal(sorteDe({ type: 'documents', origine: 'piece', files: [] }), 'document');
    assert.equal(sorteDe({ type: 'pnjs' }), 'personne');
});

test('R-2 : résumé d’une enquête en documents, notes et personnes', () => {
    const affaire = seed.find(r => r.id === 'affaire');
    // affaire : lettre, registre (pièces du MJ) ; plan (contribution sans fichier) ; hypothese (note) ; 2 personnes.
    assert.deepEqual(resumeEnquete(affaire, seed, pnjs), { documents: 2, notes: 2, personnes: 2 });
});

test('R-2 : nouveautés = éléments liés modifiés depuis la dernière visite, aucune à la première', () => {
    const at = s => ({ seconds: s });
    const recs = [{ id: 'e', type: 'enquetes' }, { id: 'd', type: 'documents', updatedAt: at(200) }, { id: 'n', type: 'notes', updatedAt: at(50) },
        { id: 'x', type: 'documents', updatedAt: at(300) }, { id: 'l1', type: 'liens', a: 'e', b: 'd' }, { id: 'l2', type: 'liens', a: 'e', b: 'n' }];
    const index = buildLinksIndex(recs);
    assert.equal(countNouveautes(recs[0], recs, index, null), 0);
    assert.equal(countNouveautes(recs[0], recs, index, 100_000), 1);
    assert.equal(countNouveautes(recs[0], recs, index, 10_000), 2);
});

for (const layout of ['mobile', 'desktop']) {
    test(`R-2 ${layout} : deux onglets En cours / Terminées, sans onglets d’espace ni filtres d’état`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: null });
        const tabs = tabsOf(f).map(b => b.textContent);
        // joueur : affaire (Ouverte) + heritage (En pause) en cours ; egouts (Résolue) terminée.
        assert.deepEqual(tabs, ['En cours · 2', 'Terminées · 1']);
        for (const old of ['Ouvertes', 'En pause', 'Résolues', 'Archivées', 'Corbeille', 'Exporter cet espace', 'Déconnexion'])
            assert.ok(!texts(f).some(t => t.startsWith(old)), old);
        assert.equal(f.container.querySelectorAll('select').length, 0, 'plus de liste déroulante');
        assert.ok(card(f, QA_LABELS.affaire)); assert.ok(card(f, QA_LABELS.heritage)); assert.equal(card(f, QA_LABELS.egouts), undefined);
        tabsOf(f)[1].click(); await flush();
        assert.ok(card(f, QA_LABELS.egouts)); assert.equal(card(f, QA_LABELS.affaire), undefined);
        // L’appli mobile retient l’onglet choisi : on revient à « En cours » pour les tests suivants.
        tabsOf(f)[0].click(); await flush();
        f.view.unmount();
    });

    test(`R-2 ${layout} : la carte d’une enquête dit sa question et ce qu’elle contient`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: null });
        const text = allText(card(f, QA_LABELS.affaire));
        assert.match(text, /« Suivre la piste du marchand/u);
        assert.match(text, /2 documents · 2 notes · 2 personnes/u);
        f.view.unmount();
    });

    test(`R-2 ${layout} : « Mes notes » est une carte à part, que moi seul vois`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: null });
        const mine = f.container.querySelector('.enq-card--perso');
        assert.ok(mine, 'carte Mes notes');
        assert.match(allText(mine), /Mes notes/u); assert.match(allText(mine), /Toi seul les vois/u); assert.match(allText(mine), /2 notes/u);
        // Demande de David (12/12/2026) : l'entrée « Mes notes » est un bouton plein.
        assert.ok(/(^| )enq-button--primary( |$)/u.test(mine.querySelectorAll('button')[0].className), '« Mes notes » est un bouton plein');
        mine.querySelectorAll('button')[0].click(); await flush();
        assert.ok(f.button(QA_LABELS.hypothese), 'mes notes affichées');
        assert.ok(f.button('‹ Enquêtes'), 'retour aux enquêtes'); f.button('‹ Enquêtes').click(); await flush();
        assert.ok(card(f, QA_LABELS.affaire));
        f.view.unmount();
    });

    test(`R-2 ${layout} : un seul menu ⋯ regroupe le reste`, async () => {
        for (const role of ['joueur', 'mj']) {
            const f = await fixture({ role, layout, id: null });
            const more = f.container.querySelectorAll('button').filter(b => b.getAttribute('aria-label') === 'Plus d’actions');
            assert.equal(more.length, 1, 'un seul ⋯');
            more[0].click(); await flush();
            const items = f.container.querySelectorAll('.enq-menu').flatMap(m => m.querySelectorAll('button')).map(b => b.textContent);
            for (const label of ['Chercher', 'Tous les documents', 'Corbeille', 'Exporter', 'Se déconnecter']) assert.ok(items.includes(label), role + ' ' + label);
            assert.equal(items.includes('Nouvelle enquête'), role === 'mj');
            f.view.unmount();
        }
    });

    test(`R-2 ${layout} : « Tous les documents » et « Corbeille » s’ouvrent depuis ⋯ avec un retour`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: null });
        const open = async label => { f.container.querySelectorAll('button').find(b => b.getAttribute('aria-label') === 'Plus d’actions').click(); await flush();
            f.container.querySelectorAll('.enq-menu').flatMap(m => m.querySelectorAll('button')).find(b => b.textContent === label).click(); await flush(); };
        await open('Tous les documents');
        assert.ok(f.button('Lettre retrouvée chez le marchand'));
        f.button('‹ Enquêtes').click(); await flush();
        await open('Corbeille');
        assert.ok(f.button('‹ Enquêtes'));
        f.view.unmount();
    });
}

test('R-2 : la carte affiche « N nouveautés » depuis la dernière visite', async () => {
    const store = new Map(), previous = globalThis.localStorage;
    globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
    try {
        store.set('wfrp-enq-vu:a:affaire', '1000');
        const f = await fixture({ role: 'joueur', layout: 'desktop', id: null });
        const lettre = f.records.find(r => r.id === 'lettre'); lettre.updatedAt = { seconds: 5 }; f.emit(); await flush();
        assert.match(allText(card(f, QA_LABELS.affaire)), /1 nouveauté(?!s)/u);
        f.view.unmount();
        const g = await fixture({ role: 'joueur', layout: 'desktop', id: 'affaire' });
        assert.ok(Number(store.get('wfrp-enq-vu:a:affaire')) > 1000, 'la visite est retenue');
        g.view.unmount();
    } finally { globalThis.localStorage = previous; }
});
