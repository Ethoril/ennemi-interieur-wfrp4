// R-4 (refonte joueur) : « Écrire une note » remplace la note rapide. Mêmes garanties qu'avant :
// un seul circuit d'enregistrement, brouillon gardé par contexte, hors connexion rien ne part,
// texte plus récent jamais perdu, liens seulement vers enquêtes, documents et personnes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { QA_LABELS } from './fixtures/enquetes-qa-data.js';
import { flush } from './lib/enquetes-test-dom.mjs';

const composer = f => f.container.querySelectorAll('dialog').find(d => d.open && d.className.includes('enq-note-composer'));
async function openComposer(f) {
    const add = f.container.querySelectorAll('button').find(b => b.textContent.startsWith('＋ Ajouter'));
    add.click(); await flush();
    f.container.querySelector('.enq-add-sheet').querySelectorAll('.enq-add-choice')[0].click(); await flush();
    return composer(f);
}
const write = (dialog, value) => { const t = dialog.querySelector('textarea'); t.value = value; t.dispatch('input'); return t; };
const choose = (dialog, label) => dialog.querySelectorAll('.enq-audience-choice').find(b => b.getAttribute('aria-label') === label).click();
const submit = async dialog => { dialog.querySelector('form').dispatch('submit'); await flush(); };

test('R-4 : par défaut la note est montrée au groupe (document commun d’origine contribution), liée à l’enquête', async () => {
    const f = await fixture({ role: 'joueur', id: 'affaire' });
    const dialog = await openComposer(f);
    assert.equal(dialog.querySelectorAll('.enq-audience-choice').find(b => b.getAttribute('aria-checked') === 'true').getAttribute('aria-label'), 'Tout le groupe');
    assert.equal(dialog.querySelector('button.enq-button--primary')?.textContent ?? dialog.querySelectorAll('button').find(b => b.className.includes('enq-button--primary')).textContent, 'Enregistrer et montrer au groupe');
    write(dialog, 'Le sceau vient du conseil'); await submit(dialog);
    const docs = f.calls.filter(c => c.type === 'documents');
    assert.equal(docs.length, 1); assert.equal(docs[0].zone, 'commun'); assert.equal(docs[0].body.origine, 'contribution'); assert.deepEqual(docs[0].body.files, []);
    assert.equal(f.calls.filter(c => c.type === 'notes').length, 0);
    assert.deepEqual(f.calls.filter(c => c.type === 'liens').map(c => [c.body.a, c.body.b, c.zone]), [[docs[0].id, 'affaire', 'commun']]);
    assert.equal(composer(f), undefined, 'fenêtre fermée'); assert.equal(f.drafts.size, 0);
    assert.equal(f.container.querySelector('.enq-status').textContent, 'Note montrée au groupe.');
    f.view.unmount();
});

test('R-4 : « Moi seul » garde le circuit privé (notes, zone user:<uid>) et le bouton le dit', async () => {
    const f = await fixture({ id: 'affaire' });
    const dialog = await openComposer(f);
    choose(dialog, 'Moi seul');
    assert.equal(dialog.querySelectorAll('button').find(b => b.className.includes('enq-button--primary')).textContent, 'Enregistrer pour moi seul');
    write(dialog, 'Un nom entendu'); await submit(dialog);
    const notes = f.calls.filter(c => c.type === 'notes');
    assert.equal(notes.length, 1); assert.equal(notes[0].zone, 'user:a'); assert.equal(notes[0].body.titre, '');
    assert.equal(f.calls.filter(c => c.type === 'documents').length, 0);
    assert.equal(f.calls.filter(c => c.type === 'liens' && c.body.b === 'affaire' && c.zone === 'user:a').length, 1);
    assert.equal(f.drafts.size, 0); assert.equal(f.container.querySelector('.enq-status').textContent, 'Note enregistrée pour toi seul.');
    f.view.unmount();
});

test('R-4 : le brouillon revient par contexte après remontage et reste après une panne réseau', async () => {
    const f = await fixture({ id: 'affaire' });
    let dialog = await openComposer(f); write(dialog, 'Une piste à garder'); choose(dialog, 'Moi seul'); f.view.unmount();
    const g = await fixture({ id: 'affaire', drafts: f.drafts });
    dialog = await openComposer(g);
    assert.equal(dialog.querySelector('textarea').value, 'Une piste à garder');
    assert.equal(dialog.querySelectorAll('.enq-audience-choice').find(b => b.getAttribute('aria-checked') === 'true').getAttribute('aria-label'), 'Moi seul', 'le choix « qui voit » est repris');
    g.hook(() => { throw new Error('Réseau coupé'); }); await submit(dialog);
    assert.equal(g.drafts.size, 1); assert.match(dialog.querySelector('.enq-save-status').textContent, /Échec : Réseau coupé — ton brouillon est conservé/u);
    assert.ok(composer(g), 'la fenêtre reste ouverte');
    g.view.unmount();
});

test('R-4 : « Elle parle de » ajoute une personne et le focus revient au bouton « ＋ Ajouter »', async () => {
    const f = await fixture({ layout: 'mobile', id: 'affaire' });
    const add = f.container.querySelectorAll('button').find(b => b.textContent === '＋ Ajouter à cette enquête'); add.focus();
    const dialog = await openComposer(f);
    assert.equal(f.d.activeElement.tagName, 'textarea');
    assert.ok(dialog.querySelectorAll('button').some(b => b.textContent === '✓ ' + QA_LABELS.affaire), 'l’enquête est déjà cochée');
    dialog.querySelectorAll('button').find(b => b.textContent === '＋ Une personne ou un document').click(); await flush();
    const picker = f.container.querySelectorAll('dialog').find(d => d.open && d.getAttribute('aria-label') === 'Élément à relier');
    picker.querySelector('select').value = 'marchand'; picker.querySelectorAll('button').find(b => b.textContent === 'Relier').click(); await flush();
    assert.ok(dialog.querySelectorAll('button').some(b => b.textContent === '✓ ' + QA_LABELS.marchand));
    write(dialog, 'Un suspect'); choose(dialog, 'Moi seul'); await submit(dialog);
    assert.deepEqual(f.calls.filter(c => c.type === 'liens').map(c => c.body.b).sort(), ['affaire', 'marchand']);
    // L’écran est redessiné après l’enregistrement : le focus revient sur le bouton « ＋ Ajouter » redessiné.
    assert.equal(f.d.activeElement.textContent, add.textContent); assert.ok(f.container.contains(f.d.activeElement));
    f.view.unmount();
});

test('R-4 : hors connexion, rien ne part et le brouillon reste visible dans « Mes notes »', async () => {
    const f = await fixture({ id: 'affaire' }); f.session.offline = true; f.emit(); await flush();
    const dialog = await openComposer(f); write(dialog, 'Hors ligne'); await submit(dialog);
    assert.equal(f.calls.length, 0); assert.equal(f.drafts.size, 1);
    assert.match(dialog.querySelector('.enq-save-status').textContent, /Hors connexion/u);
    f.view.unmount();
});

test('R-4 : taper pendant l’envoi garde le texte le plus récent', async () => {
    const f = await fixture({ id: 'affaire' }); let finish; f.hook(() => new Promise(resolve => { finish = resolve; }));
    const dialog = await openComposer(f); choose(dialog, 'Moi seul'); const text = write(dialog, 'Version envoyée');
    dialog.querySelector('form').dispatch('submit'); await flush();
    text.value = 'Version suivante'; text.dispatch('input'); finish(); await flush();
    assert.equal([...f.drafts.values()][0].body.texte, 'Version suivante'); assert.equal([...f.drafts.values()][0].baseRevision, 1);
    assert.ok(composer(f), 'la fenêtre reste ouverte avec le texte récent');
    f.view.unmount();
});

test('R-4 : deux notes de suite sont deux notes distinctes, même sans stockage local', async () => {
    const f = await fixture({ id: 'affaire', localDrafts: false });
    let dialog = await openComposer(f); write(dialog, 'Première piste');
    assert.match(dialog.querySelector('.enq-save-status').textContent, /Brouillon local indisponible/u); await submit(dialog);
    dialog = await openComposer(f); write(dialog, 'Seconde piste'); await submit(dialog);
    const docs = f.calls.filter(c => c.type === 'documents');
    assert.equal(docs.length, 2); assert.notEqual(docs[0].id, docs[1].id); assert.deepEqual(docs.map(c => c.baseRevision), [0, 0]);
    f.view.unmount();
});

test('R-4 : une note écrite depuis une note vise ses éléments liés, jamais une autre note', async () => {
    const f = await fixture({ id: 'nonclassee' });
    f.records.push({ id: 'lx', type: 'liens', zone: 'user:a', a: 'nonclassee', b: 'affaire', role: '', revision: 1, authorUid: 'a' }); f.emit(); await flush();
    const dialog = await openComposer(f); write(dialog, 'Liée après coup'); choose(dialog, 'Moi seul'); await submit(dialog);
    const links = f.calls.filter(c => c.type === 'liens');
    assert.deepEqual(links.map(c => c.body.b), ['affaire']); assert.ok(links.every(c => c.body.b !== 'nonclassee'));
    f.view.unmount();
});

test('R-4 : la saisie et la sélection survivent à une mise à jour distante', async () => {
    for (const layout of ['desktop', 'mobile']) {
        const f = await fixture({ layout, id: 'affaire' });
        const dialog = await openComposer(f), text = write(dialog, 'Une piste à garder'); text.focus(); text.setSelectionRange(3, 8);
        f.records.find(r => r.id === 'hypothese').texte = 'Note existante actualisée'; f.emit(); await flush();
        assert.equal(composer(f)?.querySelector('textarea'), text); assert.equal(f.d.activeElement, text); assert.deepEqual([text.selectionStart, text.selectionEnd], [3, 8]);
        f.view.unmount();
    }
});

test('mobile list scrolls back to the top when the space changes',async()=>{
    const f=await fixture({layout:'mobile',id:null});f.container.scrollTop=300;f.emit();await flush();assert.equal(f.container.scrollTop,300);
    f.container.querySelectorAll('button').find(b=>b.textContent==='Mes notes').click();await flush();assert.equal(f.container.scrollTop,0);f.view.unmount();
});

// Relecture R-1→R-4 : depuis « Mes notes » (« Toi seul les vois »), la note est privée par défaut,
// et ce choix du contexte l'emporte sur un brouillon resté en « Tout le groupe ».
test('R-4 : depuis « Mes notes », la note est pour moi seul, même après un brouillon de groupe', async () => {
    const f = await fixture({ layout: 'mobile', id: null }); f.emit(); await flush();
    f.container.querySelectorAll('button').find(b => b.textContent === 'Mes notes')?.click(); await flush(); // l'espace mobile peut être déjà retenu
    const open = async () => { f.container.querySelectorAll('button').find(b => b.textContent === 'Écrire une note').click(); await flush(); return composer(f); };
    const checked = d => d.querySelectorAll('.enq-audience-choice').find(b => b.getAttribute('aria-checked') === 'true').getAttribute('aria-label');
    let dialog = await open();
    assert.equal(checked(dialog), 'Moi seul');
    choose(dialog, 'Tout le groupe'); write(dialog, 'Brouillon à garder'); dialog.close(); await flush();
    dialog = await open();
    assert.equal(dialog.querySelector('textarea').value, 'Brouillon à garder', 'le texte du brouillon revient');
    assert.equal(checked(dialog), 'Moi seul', 'le contexte privé l’emporte sur le brouillon');
    f.view.unmount();
});
