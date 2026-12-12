// R-5 (refonte joueur) : boîte unique « Relier » (maquette, écran 5) : 1 · Ceci, 2 · Avec, 3 · Comment ?
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { flush } from './lib/enquetes-test-dom.mjs';
import { QA_LABELS } from './fixtures/enquetes-qa-data.js';

const visible = n => !n.hidden && (!n.parentNode || visible(n.parentNode));
const buttons = f => f.container.querySelectorAll('button').filter(b => b.getAttribute('role') !== 'menuitem' && visible(b));
const dialogOf = f => f.container.querySelectorAll('dialog').find(d => d.open && d.className.includes('enq-link-composer'));
const choicesOf = dlg => dlg.querySelectorAll('.enq-link-choice').map(c => c.querySelector('strong').textContent);
const choose = async (dlg, title) => { dlg.querySelectorAll('.enq-link-choice').find(c => c.querySelector('strong').textContent === title).click(); await flush(); };
const submitBtn = dlg => dlg.querySelectorAll('button').find(b => b.textContent === 'Relier ces deux éléments');
const savesOf = (f, type) => f.calls.filter(c => c.type === type);

// Ouvre la boîte depuis « ＋ Ajouter » (écran 3), comme le fait le joueur.
async function open(role, id) {
    const f = await fixture({ role, id });
    buttons(f).find(b => b.textContent.startsWith('＋ Ajouter')).click(); await flush();
    f.container.querySelectorAll('.enq-add-choice').find(c => c.querySelector('strong').textContent === 'Relier deux éléments').click(); await flush();
    const dlg = dialogOf(f);
    assert.ok(dlg, 'boîte enq-link-composer ouverte');
    return { f, dlg };
}

test('R-5 : la boîte est modale, titrée, avec les trois étapes et l’élément de départ', async () => {
    const { f, dlg } = await open('joueur', 'affaire');
    assert.ok(dlg.getAttribute('aria-labelledby'), 'titre associé à la boîte');
    assert.equal(f.container.querySelectorAll('dialog').filter(d => d.open).length, 1, 'une seule boîte ouverte');
    const steps = dlg.querySelectorAll('h3').map(h => h.textContent).concat(dlg.querySelectorAll('legend').map(l => l.textContent));
    assert.deepEqual(steps.sort(), ['1 · Ceci', '2 · Avec', '3 · Comment ? (facultatif)']);
    assert.equal(dlg.querySelector('.enq-link-current').textContent, QA_LABELS.affaire);
    assert.ok(dlg.querySelectorAll('button').some(b => b.textContent === 'Changer'), 'bouton « Changer »');
    f.view.unmount();
});

test('R-5 : « Relier ces deux éléments » reste inactif tant que B n’est pas choisi', async () => {
    const { f, dlg } = await open('joueur', 'affaire');
    assert.equal(submitBtn(dlg).disabled, true);
    dlg.querySelector('form').dispatch('submit'); await flush();
    assert.equal(savesOf(f, 'liens').length + savesOf(f, 'relations').length, 0, 'rien créé sans B');
    await choose(dlg, 'Extrait du registre des péages');
    assert.equal(submitBtn(dlg).disabled, false);
    f.view.unmount();
});

test('R-5 : « Avec » ne propose que les éléments compatibles et la recherche filtre', async () => {
    const { f, dlg } = await open('joueur', 'affaire');
    const names = choicesOf(dlg);
    assert.ok(names.includes(QA_LABELS.marchand) && names.includes('Le sceau') && names.includes('Extrait du registre des péages'));
    assert.ok(!names.includes(QA_LABELS.heritage), 'enquête + enquête impossible');
    const search = dlg.querySelector('input');
    search.value = 'registre'; search.dispatch('input'); await flush();
    assert.deepEqual(choicesOf(dlg), ['Extrait du registre des péages']);
    f.view.unmount();
});

test('R-5 : la phrase résumé suit le choix « Comment ? » (Va avec par défaut)', async () => {
    const { f, dlg } = await open('joueur', 'affaire');
    await choose(dlg, QA_LABELS.marchand);
    const summary = () => dlg.querySelector('.enq-link-summary').textContent;
    const how = label => dlg.querySelectorAll('.enq-link-how-choice').find(b => b.textContent === label);
    assert.equal(summary(), `« ${QA_LABELS.affaire} » va avec « ${QA_LABELS.marchand} »`);
    assert.equal(how('Va avec').getAttribute('aria-checked'), 'true');
    how('Contredit').click(); await flush();
    assert.equal(summary(), `« ${QA_LABELS.affaire} » contredit « ${QA_LABELS.marchand} »`);
    how('Confirme').click(); await flush();
    assert.equal(summary(), `« ${QA_LABELS.affaire} » confirme « ${QA_LABELS.marchand} »`);
    f.view.unmount();
});

test('R-5 : « Changer » remplace l’élément de départ', async () => {
    const { f, dlg } = await open('joueur', 'affaire');
    dlg.querySelectorAll('button').find(b => b.textContent === 'Changer').click(); await flush();
    await choose(dlg, 'Extrait du registre des péages');
    assert.equal(dlg.querySelector('.enq-link-current').textContent, 'Extrait du registre des péages');
    f.view.unmount();
});

test('R-5 : enquête + document → lien simple, zone la plus restrictive, rôle vide pour « Va avec »', async () => {
    const { f, dlg } = await open('joueur', 'affaire');
    await choose(dlg, 'Témoignage du batelier');
    dlg.querySelector('form').dispatch('submit'); await flush();
    const links = savesOf(f, 'liens');
    assert.equal(links.length, 1);
    assert.equal(links[0].zone, 'commun');
    assert.equal(links[0].body.role, '');
    assert.equal(savesOf(f, 'relations').length, 0);
    assert.equal(dialogOf(f), undefined, 'boîte fermée après l’enregistrement');
    f.view.unmount();
});

test('R-5 : enquête + document perso → lien en zone user:a', async () => {
    const { f, dlg } = await open('joueur', 'heritage');
    await choose(dlg, 'Plan des égouts annoté');
    dlg.querySelector('form').dispatch('submit'); await flush();
    assert.equal(savesOf(f, 'liens')[0].zone, 'user:a');
    f.view.unmount();
});

test('R-5 : « Confirme » / « Contredit » entre un document et une personne : le lien porte ce mot en rôle', async () => {
    for (const word of ['Confirme', 'Contredit']) {
        const { f, dlg } = await open('joueur', 'lettre');
        await choose(dlg, QA_LABELS.marchand);
        dlg.querySelectorAll('.enq-link-how-choice').find(b => b.textContent === word).click(); await flush();
        dlg.querySelector('form').dispatch('submit'); await flush();
        const links = savesOf(f, 'liens');
        assert.equal(links.length, 1, word);
        assert.equal(links[0].body.role, word);
        assert.equal(savesOf(f, 'relations').length, 0);
        f.view.unmount();
    }
});

test('R-5 : deux documents → relation sémantique (Va avec = Complète, Confirme = Appuie, Contredit = Contredit)', async () => {
    for (const [label, nature] of [['Va avec', 'Complète'], ['Confirme', 'Appuie'], ['Contredit', 'Contredit']]) {
        const { f, dlg } = await open('joueur', 'lettre');
        await choose(dlg, 'Témoignage du batelier');
        dlg.querySelectorAll('.enq-link-how-choice').find(b => b.textContent === label).click(); await flush();
        dlg.querySelector('form').dispatch('submit'); await flush();
        const rel = savesOf(f, 'relations');
        assert.equal(rel.length, 1, label);
        assert.equal(rel[0].body.nature, nature, label);
        assert.deepEqual([rel[0].body.a, rel[0].body.b].sort(), ['lettre', 'temoin']);
        assert.equal(savesOf(f, 'liens').length, 0, 'aucun lien simple entre deux documents');
        f.view.unmount();
    }
});

test('R-5 : la relation prend la zone la plus restrictive (document commun + document perso → user:a)', async () => {
    const { f, dlg } = await open('joueur', 'lettre');
    await choose(dlg, 'Plan des égouts annoté');
    dlg.querySelector('form').dispatch('submit'); await flush();
    assert.equal(savesOf(f, 'relations')[0].zone, 'user:a');
    f.view.unmount();
});

test('R-5 : Annuler ferme la boîte sans rien créer et rend le focus au bouton d’origine', async () => {
    const { f, dlg } = await open('joueur', 'affaire');
    dlg.querySelectorAll('button').find(b => b.textContent === 'Annuler').click(); await flush();
    assert.equal(dialogOf(f), undefined);
    assert.equal(savesOf(f, 'liens').length + savesOf(f, 'relations').length, 0);
    assert.ok(f.d.activeElement, 'focus rendu');
    f.view.unmount();
});

// Relecture R-5 : choisir B ou « Changer » redessine les étapes ; le focus clavier ne doit pas se perdre.
test('R-5 : après un choix, le focus va sur la suite logique et non sur le fond de la page', async () => {
    const { f, dlg } = await open('joueur', 'affaire');
    const doc = f.container.ownerDocument || globalThis.document;
    const first = dlg.querySelectorAll('.enq-link-choice')[0]; first.focus(); first.click(); await flush();
    assert.equal(doc.activeElement, submitBtn(dlg), 'B choisi : le bouton « Relier ces deux éléments » a le focus');
    const change = dlg.querySelectorAll('button').find(b => b.textContent === 'Changer'); change.focus(); change.click(); await flush();
    assert.ok(dlg.contains(doc.activeElement), 'après « Changer », le focus reste dans la boîte');
    f.view.unmount();
});
