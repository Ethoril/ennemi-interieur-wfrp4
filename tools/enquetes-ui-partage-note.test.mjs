// Partage d'une note : une note reste privée (zone user:<uid>), donc l'éditeur ne montre plus de
// sélecteur « Audience » figé. À la place, « Partager une copie au groupe » demande à quelle enquête
// rattacher la copie : un document commun (origine contribution) lié à cette enquête, note intacte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { flush } from './lib/enquetes-test-dom.mjs';

const SHARE = 'Partager une copie au groupe';
const shareDialog = f => f.container.querySelectorAll('dialog').find(d => d.open && d.getAttribute('aria-label') === SHARE);
const labelOf = (form, text) => form.querySelectorAll('label').find(l => l.textContent.startsWith(text));
async function openNoteEditor(f) {
    f.button('Modifier').click(); await flush();
    return f.container.querySelector('.enq-editor');
}

test('note : plus de sélecteur « Audience » dans l’éditeur, un bouton de partage à la place', async () => {
    const f = await fixture({ role: 'joueur', id: 'hypothese' });
    const form = await openNoteEditor(f);
    assert.ok(form, 'éditeur de note ouvert');
    assert.equal(labelOf(form, 'Audience'), undefined, 'aucun sélecteur Audience');
    assert.ok(form.querySelectorAll('button').some(b => b.textContent === SHARE), 'bouton de partage présent');
    f.view.unmount();
});

test('note : le partage crée un document du groupe rattaché à l’enquête choisie, la note reste privée', async () => {
    const f = await fixture({ role: 'joueur', id: 'hypothese' });
    const form = await openNoteEditor(f);
    form.querySelectorAll('button').find(b => b.textContent === SHARE).click(); await flush();
    const dialog = shareDialog(f);
    assert.ok(dialog, 'fenêtre de choix ouverte');
    const select = dialog.querySelector('select');
    const values = select.options.map(o => o.value);
    assert.ok(values.includes('heritage') && values.includes('affaire'), 'enquêtes du groupe proposées');
    assert.ok(!values.includes('secret'), 'aucune enquête secrète');
    assert.ok(values.includes(''), 'possibilité de ne rien rattacher');
    assert.equal(select.value, 'affaire', 'l’enquête déjà liée à la note est proposée d’abord');
    select.value = 'heritage';
    dialog.querySelectorAll('button').find(b => b.className.includes('enq-button--primary')).click(); await flush();
    const docs = f.calls.filter(c => c.type === 'documents');
    assert.equal(docs.length, 1, 'une copie');
    assert.equal(docs[0].zone, 'commun'); assert.equal(docs[0].body.origine, 'contribution');
    assert.equal(docs[0].body.titre, 'Le sceau'); assert.match(docs[0].body.texte, /conseiller municipal/u);
    assert.deepEqual(docs[0].body.files, []);
    assert.deepEqual(f.calls.filter(c => c.type === 'liens').map(c => [c.body.a, c.body.b, c.zone]), [[docs[0].id, 'heritage', 'commun']]);
    assert.equal(f.calls.filter(c => c.type === 'notes').length, 0, 'la note n’est pas touchée');
    assert.equal(f.records.find(r => r.id === 'hypothese').zone, 'user:a');
    assert.equal(shareDialog(f), undefined, 'fenêtre fermée');
    f.view.unmount();
});

test('note : « Aucune enquête » partage sans rattacher', async () => {
    const f = await fixture({ role: 'joueur', id: 'hypothese' });
    const form = await openNoteEditor(f);
    form.querySelectorAll('button').find(b => b.textContent === SHARE).click(); await flush();
    const dialog = shareDialog(f);
    dialog.querySelector('select').value = '';
    dialog.querySelectorAll('button').find(b => b.className.includes('enq-button--primary')).click(); await flush();
    assert.equal(f.calls.filter(c => c.type === 'documents' && c.zone === 'commun').length, 1);
    assert.equal(f.calls.filter(c => c.type === 'liens').length, 0);
    f.view.unmount();
});

test('note : le menu ⋯ de la note passe par la même fenêtre', async () => {
    const f = await fixture({ role: 'joueur', id: 'hypothese' });
    f.button(SHARE).click(); await flush();
    assert.ok(shareDialog(f), 'même fenêtre depuis le menu');
    f.view.unmount();
});

test('note : un ancien ne peut pas partager', async () => {
    const f = await fixture({ role: 'ancien', id: 'hypothese' });
    assert.equal(f.button(SHARE), undefined, 'pas dans le menu ⋯');
    const form = await openNoteEditor(f);
    assert.ok(!form.querySelectorAll('button').some(b => b.textContent === SHARE), 'pas dans l’éditeur');
    f.view.unmount();
});

test('note : le MJ ne peut pas rattacher la copie du groupe à une enquête secrète', async () => {
    const f = await fixture({ role: 'mj', id: 'hypothese' });
    f.button(SHARE).click(); await flush();
    const values = shareDialog(f).querySelector('select').options.map(o => o.value);
    assert.ok(values.includes('affaire')); assert.ok(!values.includes('secret'), 'enquête secrète exclue');
    f.view.unmount();
});
