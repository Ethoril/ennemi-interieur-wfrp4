// R-3 (refonte joueur) : écran « Une enquête » (maquette, écran 2) et bouton unique « ＋ Ajouter ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { flush } from './lib/enquetes-test-dom.mjs';
import { QA_LABELS } from './fixtures/enquetes-qa-data.js';

// Boutons visibles hors menus ⋯ fermés.
const visible = n => !n.hidden && (!n.parentNode || visible(n.parentNode));
const buttons = f => f.container.querySelectorAll('button').filter(b => b.getAttribute('role') !== 'menuitem' && visible(b));
// Sur ordinateur, la colonne de gauche (liste des enquêtes) a ses propres onglets : on regarde l’enquête ouverte.
const tabsOf = f => buttons(f).filter(b => b.getAttribute('role') === 'tab' && (f.container.querySelector('.enq-detail')?.contains(b) ?? true));
const chips = f => f.container.querySelectorAll('.enq-sorte-filters').flatMap(c => c.querySelectorAll('button')).map(b => b.textContent);
const cards = f => f.container.querySelectorAll('.enq-item');
const eyebrow = (f, title) => cards(f).find(c => c.querySelectorAll('.enq-item-title').some(t => t.textContent === title))?.querySelector('.enq-item-eyebrow')?.textContent;
const openMenu = async f => { const anchor = f.d.createElement('button'); f.d.append(anchor); f.view.openMenu(anchor); await flush();
    return f.container.querySelectorAll('.enq-header-menu').flatMap(m => m.querySelectorAll('button')).filter(b => b.getAttribute('role') === 'menuitem').map(b => b.textContent); };

for (const layout of ['mobile', 'desktop']) {
    test(`R-3 ${layout} : une enquête a deux onglets, Liste et Tableau`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'affaire' });
        assert.deepEqual(tabsOf(f).map(b => b.textContent), ['Liste', 'Tableau']);
        f.view.unmount();
    });

    test(`R-3 ${layout} : filtres Tout / Documents / Notes / Personnes avec leurs nombres`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'affaire' });
        assert.deepEqual(chips(f), ['Tout · 6', 'Documents · 2', 'Notes · 2', 'Personnes · 2']);
        assert.equal(cards(f).length, 6);
        f.container.querySelectorAll('.enq-sorte-filters')[0].querySelectorAll('button')[2].click(); await flush();
        assert.deepEqual(cards(f).map(c => c.querySelector('.enq-item-title').textContent).sort(), ['Le sceau', 'Plan des égouts annoté']);
        f.container.querySelectorAll('.enq-sorte-filters')[0].querySelectorAll('button')[0].click(); await flush();
        f.view.unmount();
    });

    test(`R-3 ${layout} : chaque carte dit ce que c’est, qui l’a écrit et qui la voit`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'affaire' });
        f.records.push({ id: 'indice-lea', type: 'documents', zone: 'commun', titre: '', texte: 'Le sceau ressemble à celui du conseiller.', origine: 'contribution', files: [], authorUid: 'b', authorName: 'Léa', revision: 1 },
            { id: 'l-lea', type: 'liens', zone: 'commun', a: 'affaire', b: 'indice-lea', role: '', revision: 1 });
        f.emit(); await flush();
        assert.equal(eyebrow(f, 'Lettre retrouvée chez le marchand'), 'DOCUMENT · DONNÉ PAR LE MJ');
        assert.equal(eyebrow(f, 'Le sceau'), 'MA NOTE · MOI SEUL');
        assert.equal(eyebrow(f, 'Le sceau ressemble à celui du conseiller.'), 'NOTE DE LÉA · TOUT LE GROUPE');
        assert.equal(eyebrow(f, QA_LABELS.marchand), 'PERSONNE · SUSPECT');
        f.view.unmount();
    });

    test(`R-3 ${layout} : un seul bouton d’action, « ＋ Ajouter à cette enquête », et plus de bouton flottant`, async () => {
        for (const role of ['joueur', 'mj']) {
            const f = await fixture({ role, layout, id: 'affaire' });
            const primary = buttons(f).filter(b => b.className.includes('enq-button--primary'));
            assert.deepEqual(primary.map(b => b.textContent), ['＋ Ajouter à cette enquête'], role);
            for (const old of ['Ajouter un document', 'Écrire une note', '✎ Écrire une note', 'Relier une personne', 'Ajouter un événement'])
                assert.ok(!buttons(f).some(b => b.textContent === old), role + ' ' + old);
            assert.equal(f.container.querySelectorAll('.enq-quick-fab').filter(visible).length, 0);
            // Le MJ garde ses outils en plus (décision de David) ; le joueur n’a qu’un ⋯.
            if (role === 'joueur') assert.ok((f.container.querySelector('.enq-detail') || f.container).querySelectorAll('.enq-action-menu').filter(visible).length <= 1, 'au plus un ⋯ visible dans l’enquête');
            f.view.unmount();
        }
    });

    test(`R-3 ${layout} : « ＋ Ajouter » propose trois choix expliqués`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'affaire' });
        buttons(f).find(b => b.textContent === '＋ Ajouter à cette enquête').click(); await flush();
        const sheet = f.container.querySelector('.enq-add-sheet');
        assert.ok(sheet?.open, 'feuille ouverte');
        const choices = sheet.querySelectorAll('.enq-add-choice');
        assert.deepEqual(choices.map(c => c.querySelector('strong').textContent), ['Écrire une note', 'Ajouter une photo', 'Relier deux éléments']);
        for (const c of choices) assert.ok(c.querySelector('small').textContent.length > 10, 'explication');
        sheet.querySelectorAll('button').find(b => b.textContent === 'Annuler').click(); await flush();
        assert.equal(f.container.querySelector('.enq-add-sheet'), null);
        f.view.unmount();
    });

    test(`R-3 ${layout} : le menu ⋯ de l’enquête garde le reste, sans doublon des ajouts`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'affaire' });
        const items = await openMenu(f);
        for (const label of ['Chronologie', 'Exporter']) assert.ok(items.includes(label), label);
        for (const label of ['Relier un objet', 'Ajouter une relation', 'Tableau des liens']) assert.ok(!items.includes(label), label);
        f.view.unmount();
    });

    test(`R-3 ${layout} : un document n’a qu’un bouton « ＋ Ajouter » ; annoter l’image est dans ⋯`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'lettre' }); await flush();
        const primary = buttons(f).filter(b => b.className.includes('enq-button--primary'));
        assert.deepEqual(primary.map(b => b.textContent), ['＋ Ajouter']);
        for (const old of ['Annoter', 'Mode annotation', 'Écrire une note', 'Écrire une note dans mes notes']) assert.ok(!buttons(f).some(b => b.textContent === old), old);
        const items = await openMenu(f);
        assert.ok(items.includes('Annoter l’image'), 'annoter dans ⋯');
        f.container.querySelectorAll('.enq-header-menu').flatMap(m => m.querySelectorAll('button')).find(b => b.textContent === 'Annoter l’image').click(); await flush();
        assert.ok(f.container.querySelectorAll('small').some(s => s.textContent.startsWith('Touche l’image') && visible(s)), 'aide d’annotation visible');
        f.view.unmount();
    });
}

test('R-3 mobile : le tableau s’affiche dans l’onglet Tableau, sans fenêtre à part', async () => {
    const f = await fixture({ role: 'joueur', layout: 'mobile', id: 'affaire' });
    tabsOf(f).find(b => b.textContent === 'Tableau').click(); await flush(); await flush();
    assert.ok(f.container.querySelector('.enq-graph'), 'tableau affiché');
    assert.equal(f.container.querySelectorAll('dialog').filter(d => d.className.includes('enq-graph-dialog')).length, 0);
    tabsOf(f).find(b => b.textContent === 'Liste').click(); await flush();
    f.view.unmount();
});
