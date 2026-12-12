import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { QA_LABELS } from './fixtures/enquetes-qa-data.js';
import { flush } from './lib/enquetes-test-dom.mjs';
test('rail retains space navigation, toggle filters, current card and trash',async()=>{
    const f=await fixture();const more=label=>{f.container.querySelectorAll('button').find(b=>b.getAttribute('aria-label')==='Plus d’actions').click();f.container.querySelectorAll('button').find(b=>b.getAttribute('role')==='menuitem'&&b.textContent===label).click();};
    assert.equal(f.button(QA_LABELS.affaire).getAttribute('aria-current'),'true');
    f.button('Terminées · 1').click();assert.ok(f.button(QA_LABELS.egouts));assert.equal(f.button(QA_LABELS.affaire),undefined);
    f.button('En cours · 3').click();assert.ok(f.button(QA_LABELS.affaire));
    f.button('Mes notes').click();assert.ok(f.button(QA_LABELS.hypothese));
    f.d.dispatch('keydown',{key:'/'});assert.equal(f.d.activeElement,f.container.querySelector('input'));
    more('Corbeille');await flush();assert.ok(f.button('‹ Enquêtes'));
    f.button('‹ Enquêtes').click();assert.ok(f.button(QA_LABELS.affaire));f.view.unmount();
});
