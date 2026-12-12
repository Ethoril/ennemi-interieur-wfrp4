import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { QA_LABELS } from './fixtures/enquetes-qa-data.js';
import { flush } from './lib/enquetes-test-dom.mjs';
test('rail retains space navigation, toggle filters, current card and trash',async()=>{
    const f=await fixture();
    assert.equal(f.button(QA_LABELS.affaire).getAttribute('aria-current'),'true');
    f.button('En pause 1').click();assert.ok(f.button(QA_LABELS.heritage));assert.equal(f.button(QA_LABELS.affaire),undefined);
    f.button('En pause 1').click();assert.ok(f.button(QA_LABELS.affaire));
    f.button('Mes notes 2').click();assert.ok(f.button(QA_LABELS.hypothese));
    f.d.dispatch('keydown',{key:'/'});assert.equal(f.d.activeElement,f.container.querySelector('input'));
    f.button('Corbeille').click();await flush();assert.ok(f.button('Retour aux enquêtes'));
    f.button('Retour aux enquêtes').click();assert.ok(f.button(QA_LABELS.affaire));f.view.unmount();
});
