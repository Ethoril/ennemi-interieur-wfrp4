// « ＋ Ajouter » → « Ajouter une photo » doit vraiment permettre de joindre une photo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { flush } from './lib/enquetes-test-dom.mjs';

const visible = n => !n.hidden && (!n.parentNode || visible(n.parentNode));

async function openPhoto(role) {
    const f = await fixture({ role, id: 'affaire' });
    f.container.querySelectorAll('button').find(b => visible(b) && b.textContent.startsWith('＋ Ajouter')).click(); await flush();
    f.container.querySelectorAll('.enq-add-choice').find(c => c.querySelector('strong').textContent === 'Ajouter une photo').click(); await flush();
    const form = f.container.querySelectorAll('form').find(x => x.className.includes('enq-editor'));
    assert.ok(form, 'éditeur de document ouvert');
    return { f, form };
}

for (const role of ['joueur', 'mj']) test(`Photo (${role}) : l’éditeur propose un champ photo et la photo choisie est envoyée`, async () => {
    const { f, form } = await openPhoto(role);
    const input = form.querySelectorAll('input').find(i => i.type === 'file');
    assert.ok(input, 'un champ pour choisir la photo');
    assert.ok(visible(input) || form.querySelectorAll('label').some(l => visible(l) && l.querySelectorAll('input').includes(input)), 'champ photo visible');
    assert.match(input.accept, /image\//, 'accepte les photos du téléphone');
    const photo = { name: 'Lettre.jpg', type: 'image/jpeg', size: 1000 };
    assert.equal(f.view.perteSiRechargement(), false, 'le brouillon garde le texte');
    input.files = [photo]; input.dispatch('change'); await flush();
    assert.equal(f.view.perteSiRechargement(), true, 'mais pas la photo : le bouton du bandeau prévient');
    form.querySelectorAll('input').find(i => i.type !== 'file').value = 'Lettre reçue';
    form.dispatch('submit'); await flush(); await flush();
    assert.equal(f.uploads.length, 1, 'une photo envoyée');
    assert.equal(f.uploads[0].file, photo);
    const docId = f.uploads[0].docId;
    const last = f.records.find(r => r.id === docId);
    assert.ok(last, 'document créé');
    assert.deepEqual(last.files, ['up1'], 'la photo est rattachée au document');
    assert.equal(f.container.querySelectorAll('form').filter(x => x.className.includes('enq-editor')).length, 0, 'l’éditeur se ferme après l’enregistrement');
    assert.ok(!f.drafts.has(docId), 'aucun brouillon restant');
    f.view.unmount();
});

test('le message « Réorganisation des accès » disparaît à la fin, même éditeur ouvert', async () => {
    const { f } = await openPhoto('joueur');
    const notice = 'Réorganisation des accès en cours. Tes notes personnelles restent accessibles.';
    const shown = () => f.container.querySelectorAll('p').some(n => n.className.includes('enq-status') && n.textContent === notice);
    f.session.maintenance = true; f.emit(); await flush();
    assert.ok(shown(), 'message affiché pendant la réorganisation');
    f.session.maintenance = false; f.emit(); await flush();
    assert.ok(!shown(), 'message retiré une fois la réorganisation finie');
    f.view.unmount();
});
