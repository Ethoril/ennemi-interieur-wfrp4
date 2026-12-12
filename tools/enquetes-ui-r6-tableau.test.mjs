// R-6 (refonte joueur) : écran « Tableau » (maquette, écran 6) : bandeau, bouton unique, aide.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { flush } from './lib/enquetes-test-dom.mjs';

const visible = n => !n.hidden && (!n.parentNode || visible(n.parentNode));
const buttons = f => f.container.querySelectorAll('button').filter(b => b.getAttribute('role') !== 'menuitem' && visible(b));
const openBoard = async f => {
    const tab = buttons(f).find(b => b.getAttribute('role') === 'tab' && b.textContent === 'Tableau');
    tab.click(); await flush(); await flush();
};
const graph = f => f.container.querySelector('.enq-graph');
const inGraph = (f, label) => graph(f).querySelectorAll('button').filter(visible).find(b => b.textContent === label);
const banners = f => graph(f).querySelectorAll('.enq-board-group-banner').filter(visible);
const dialogs = (f, cls) => f.container.querySelectorAll('dialog').filter(x => x.className.includes(cls));
const toPersonalView = async f => {
    const previousConfirm = globalThis.confirm;
    globalThis.confirm = () => true;
    try { inGraph(f, 'Ma vue perso').click(); } finally { globalThis.confirm = previousConfirm; }
    await flush();
};

for (const layout of ['mobile', 'desktop']) {
    test(`R-6 ${layout} : bandeau « Tableau du groupe » sur la vue commune seulement`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'affaire' });
        await openBoard(f);
        assert.deepEqual(banners(f).map(b => b.textContent), ['Tableau du groupe : tout le monde voit le même']);
        await toPersonalView(f);
        assert.equal(banners(f).length, 0, 'rien de tel sur une vue perso');
        f.view.unmount();
    });

    test(`R-6 ${layout} : « ＋ Ajouter au tableau » remplace « ＋ Note » et ouvre les trois choix`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'affaire' });
        await openBoard(f);
        assert.ok(!inGraph(f, '＋ Note'), 'plus de « ＋ Note »');
        inGraph(f, '＋ Ajouter au tableau').click(); await flush();
        const sheet = dialogs(f, 'enq-add-sheet')[0];
        assert.ok(sheet, 'feuille d’ajout ouverte');
        assert.deepEqual(sheet.querySelectorAll('.enq-add-choice').map(b => b.querySelector('strong').textContent),
            ['Écrire une note', 'Ajouter une photo', 'Relier deux éléments']);
        f.view.unmount();
    });

    test(`R-6 ${layout} : une note écrite depuis le tableau est privée sur une vue perso`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'affaire' });
        await openBoard(f);
        await toPersonalView(f);
        inGraph(f, '＋ Ajouter au tableau').click(); await flush();
        dialogs(f, 'enq-add-sheet')[0].querySelectorAll('.enq-add-choice')[0].click(); await flush();
        const composer = dialogs(f, 'enq-note-composer')[0];
        assert.ok(composer, 'compositeur de note ouvert');
        composer.querySelectorAll('textarea')[0].value = 'Piste du port';
        composer.querySelectorAll('form')[0].dispatch('submit'); await flush();
        const notes = f.calls.filter(c => c.type === 'notes');
        assert.equal(notes.length, 1);
        assert.ok(notes[0].zone.startsWith('user:'), 'note privée');
        f.view.unmount();
    });

    test(`R-6 ${layout} : un seul bouton principal sur l’onglet Tableau`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'affaire' });
        await openBoard(f);
        const primary = buttons(f).filter(b => b.className.includes('enq-button--primary'));
        assert.deepEqual(primary.map(b => b.textContent), ['＋ Ajouter au tableau']);
        assert.ok(!buttons(f).some(b => b.textContent === '＋ Ajouter à cette enquête'));
        f.view.unmount();
    });
}

test('R-6 mobile : aide « Touche une carte pour l’ouvrir. Appui long pour la déplacer. »', async () => {
    const f = await fixture({ role: 'joueur', layout: 'mobile', id: 'affaire' });
    await openBoard(f);
    const help = graph(f).querySelectorAll('.enq-board-help').filter(visible);
    assert.deepEqual(help.map(h => h.textContent), ['Touche une carte pour l’ouvrir. Appui long pour la déplacer.']);
    f.view.unmount();
});
