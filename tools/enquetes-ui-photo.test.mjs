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
    input.files = [photo]; input.dispatch('change'); await flush();
    form.querySelectorAll('input').find(i => i.type !== 'file').value = 'Lettre reçue';
    form.dispatch('submit'); await flush(); await flush();
    assert.equal(f.uploads.length, 1, 'une photo envoyée');
    assert.equal(f.uploads[0].file, photo);
    const docId = f.uploads[0].docId;
    const last = f.records.find(r => r.id === docId);
    assert.ok(last, 'document créé');
    assert.deepEqual(last.files, ['up1'], 'la photo est rattachée au document');
    f.view.unmount();
});
