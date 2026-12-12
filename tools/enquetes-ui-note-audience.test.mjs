// Demande de David (12/12/2026, option 1) : dans une de ses notes, un bouton la fait passer
// de « moi seul » à « tout le groupe » et inversement. Le serveur ne change pas la visibilité d'une note :
// on crée l'autre version (mêmes texte et liens), puis l'ancienne part à la corbeille. Une confirmation prévient.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { flush } from './lib/enquetes-test-dom.mjs';

const visible = n => !n.hidden && (!n.parentNode || visible(n.parentNode));
const visibleButton = (f, label) => f.container.querySelectorAll('button').find(b => b.textContent === label && b.getAttribute('role') !== 'menuitem' && visible(b));
const withConfirm = async (answer, run) => {
    const previous = globalThis.confirm, asked = [];
    globalThis.confirm = message => { asked.push(message); return answer; };
    try { await run(); await flush(); await flush(); } finally { globalThis.confirm = previous; }
    return asked;
};
const allText = n => [n.textContent, ...(n.children || []).map(allText)].join(' ');
const linkedTo = (f, id) => f.records.filter(r => r.type === 'liens' && (r.a === id || r.b === id)).map(r => [r.a === id ? r.b : r.a, r.zone]);

for (const layout of ['mobile', 'desktop']) {
    test(`Note ${layout} : « Montrer au groupe » déplace ma note privée vers le groupe`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'hypothese' });
        const go = visibleButton(f, 'Montrer au groupe');
        assert.ok(go, 'bouton visible dans la note privée');
        // Refus : rien ne bouge.
        let asked = await withConfirm(false, () => go.click());
        assert.equal(asked.length, 1); assert.equal(f.calls.length, 0); assert.ok(f.records.some(r => r.id === 'hypothese'));
        asked = await withConfirm(true, () => visibleButton(f, 'Montrer au groupe').click());
        const doc = f.calls.find(c => c.type === 'documents');
        assert.ok(doc, 'version de groupe créée');
        assert.equal(doc.zone, 'commun'); assert.equal(doc.body.origine, 'contribution'); assert.deepEqual(doc.body.files, []);
        assert.equal(doc.body.texte, 'Le sceau ressemble à celui aperçu chez le conseiller municipal.'); assert.equal(doc.body.titre, 'Le sceau');
        assert.deepEqual(linkedTo(f, doc.id), [['affaire', 'commun']], 'le lien vers l’enquête suit');
        assert.ok(!f.records.some(r => r.id === 'hypothese'), 'la note privée part à la corbeille');
        // Sur téléphone, l'écran suit l'adresse (onOpen) ; sur ordinateur, la nouvelle version s'affiche et propose le retour.
        if (layout === 'mobile') assert.equal(f.opened.at(-1), doc.id);
        else assert.ok(visibleButton(f, 'Garder pour moi seul'), 'on est sur la nouvelle version, qui propose le retour');
        f.view.unmount();
    });

    test(`Note ${layout} : « Garder pour moi seul » reprend ma note de groupe, après avertissement`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: 'ma-note' });
        f.records.push({ id: 'ma-note', type: 'documents', zone: 'commun', titre: '', texte: 'Le batelier ment.', origine: 'contribution', files: [], authorUid: 'a', revision: 1 },
            { id: 'l-ma-note', type: 'liens', zone: 'commun', a: 'affaire', b: 'ma-note', role: '', revision: 1 });
        f.emit(); await flush();
        const back = visibleButton(f, 'Garder pour moi seul');
        assert.ok(back, 'bouton visible dans ma note de groupe');
        const asked = await withConfirm(true, () => back.click());
        assert.match(asked[0], /ont pu la lire/u, 'avertit que le groupe a pu la lire');
        const note = f.calls.find(c => c.type === 'notes');
        assert.ok(note, 'note privée créée');
        assert.equal(note.zone, 'user:a'); assert.equal(note.body.texte, 'Le batelier ment.');
        assert.deepEqual(linkedTo(f, note.id), [['affaire', 'user:a']]);
        assert.ok(!f.records.some(r => r.id === 'ma-note'), 'la version de groupe part à la corbeille');
        if (layout === 'mobile') assert.equal(f.opened.at(-1), note.id);
        else assert.ok(visibleButton(f, 'Montrer au groupe'), 'la note privée s’affiche');
        f.view.unmount();
    });

    test(`Note ${layout} : pas de bouton sur la note d’un autre joueur ni sur un document`, async () => {
        for (const id of ['note-lea', 'lettre']) {
            const f = await fixture({ role: 'joueur', layout, id });
            f.records.push({ id: 'note-lea', type: 'documents', zone: 'commun', titre: '', texte: 'Note de Léa.', origine: 'contribution', files: [], authorUid: 'b', revision: 1 });
            f.emit(); await flush();
            assert.ok(allText(f.container).includes(id === 'lettre' ? 'Lettre' : 'Note de Léa.'), id + ' affiché');
            assert.ok(!visibleButton(f, 'Garder pour moi seul') && !visibleButton(f, 'Montrer au groupe'), id);
            f.view.unmount();
        }
    });

    test(`Note ${layout} : un ancien joueur ne peut pas montrer sa note au groupe`, async () => {
        const f = await fixture({ role: 'ancien', layout, id: 'hypothese' });
        assert.ok(!visibleButton(f, 'Montrer au groupe'));
        f.view.unmount();
    });
}

// Relecture indépendante : le serveur refuse un lien entre deux documents (functions/src/enquetes/service.mjs,
// « Association incompatible »). Une note de groupe est un document : vers un document, c'est une relation.
const docIds = f => new Set(f.records.filter(r => r.type === 'documents').map(r => r.id));
const noDocDocLink = f => { const ids = docIds(f); return !f.calls.some(c => c.type === 'liens' && ids.has(c.body.a) && ids.has(c.body.b)); };

test('Note : vers le groupe, un lien vers un document devient une relation ; rôles des liens gardés', async () => {
    const f = await fixture({ role: 'joueur', layout: 'desktop', id: 'hypothese' });
    f.records.push({ id: 'lh1', type: 'liens', zone: 'user:a', a: 'hypothese', b: 'lettre', role: 'Contredit', revision: 1 },
        { id: 'lh2', type: 'liens', zone: 'user:a', a: 'hypothese', b: 'marchand', role: 'Suspect', revision: 1 });
    f.emit(); await flush();
    await withConfirm(true, () => visibleButton(f, 'Montrer au groupe').click());
    const doc = f.calls.find(c => c.type === 'documents');
    assert.ok(noDocDocLink(f), 'aucun lien document–document');
    assert.deepEqual(f.calls.filter(c => c.type === 'relations').map(c => [c.body.a, c.body.b, c.body.nature]), [[doc.id, 'lettre', 'Contredit']]);
    const toMarchand = f.calls.find(c => c.type === 'liens' && c.body.a === doc.id && c.body.b === 'marchand');
    assert.ok(toMarchand && toMarchand.body.role === 'Suspect', 'rôle de la personne gardé');
    assert.ok(!f.records.some(r => r.id === 'hypothese'));
});

test('Note : vers moi seul, une relation avec un document redevient un lien', async () => {
    const f = await fixture({ role: 'joueur', layout: 'desktop', id: 'ma-note' });
    f.records.push({ id: 'ma-note', type: 'documents', zone: 'commun', titre: '', texte: 'Le batelier ment.', origine: 'contribution', files: [], authorUid: 'a', revision: 1 },
        { id: 'rel', type: 'relations', zone: 'commun', a: 'ma-note', b: 'lettre', nature: 'Appuie', texte: '', revision: 1 });
    f.emit(); await flush();
    await withConfirm(true, () => visibleButton(f, 'Garder pour moi seul').click());
    const note = f.calls.find(c => c.type === 'notes');
    assert.deepEqual(f.calls.filter(c => c.type === 'liens').map(c => [c.body.a, c.body.b, c.zone, c.body.role]), [[note.id, 'lettre', 'user:a', 'Confirme']]);
});

test('Écrire une note pour le groupe depuis un document : relation, pas de lien document–document', async () => {
    const f = await fixture({ role: 'joueur', layout: 'desktop', id: 'lettre' });
    f.container.querySelectorAll('button').find(b => b.textContent.startsWith('＋ Ajouter')).click(); await flush();
    f.container.querySelector('.enq-add-sheet').querySelectorAll('.enq-add-choice')[0].click(); await flush();
    const dialog = f.container.querySelectorAll('dialog').find(d => d.open && d.className.includes('enq-note-composer'));
    const t = dialog.querySelector('textarea'); t.value = 'Même écriture que le registre'; t.dispatch('input');
    dialog.querySelector('form').dispatch('submit'); await flush(); await flush();
    const doc = f.calls.find(c => c.type === 'documents');
    assert.ok(doc, 'note de groupe créée');
    assert.ok(noDocDocLink(f), 'aucun lien document–document');
    assert.ok(f.calls.some(c => c.type === 'relations' && c.body.a === doc.id && c.body.b === 'lettre' && c.body.nature === 'Complète'));
});
