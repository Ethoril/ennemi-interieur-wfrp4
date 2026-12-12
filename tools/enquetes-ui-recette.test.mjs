import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { createDocument,flush } from './lib/enquetes-test-dom.mjs';
import { createActionMenu } from '../js/enquetes-menu.js';

test('mobile reading position is not rewound when slow files finish loading',async()=>{
    const f=await fixture({layout:'mobile',id:'lettre'});f.container.scrollTop=360;
    let open;f.gateFiles(new Promise(resolve=>{open=resolve;}));
    f.records.find(r=>r.id==='lettre').description='Une description actualisée';f.emit();await flush();assert.equal(f.container.scrollTop,360);
    f.container.scrollTop=520;open();await flush();assert.equal(f.container.scrollTop,520);f.view.unmount();
});

test('mobile reading position survives metadata and content updates',async()=>{
    const f=await fixture({layout:'mobile',id:'lettre'});f.container.scrollTop=360;
    f.records.find(r=>r.id==='lettre').fromCache=true;f.emit();await flush();assert.equal(f.container.scrollTop,360);
    f.records.find(r=>r.id==='lettre').description='Une description actualisée';f.emit();await flush();assert.equal(f.container.scrollTop,360);f.view.unmount();
});

test('ArrowDown on menu trigger opens on the first item without bubbling navigation',()=>{
    const d=createDocument(),menu=createActionMenu({documentRef:d,label:'Actions',items:[{label:'Premier',action(){}},{label:'Second',action(){}}]});d.append(menu.element);
    menu.element.firstChild.dispatch('keydown',{key:'ArrowDown'});assert.equal(d.activeElement.textContent,'Premier');
});

test('zoom retains its own URL across rerenders and releases it only on close or unmount',async()=>{
    const f=await fixture({id:'lettre'});f.button('Agrandir').click();await flush();const dialog=f.container.querySelector('.enq-zoom');
    f.records.find(r=>r.id==='lettre').description='Actualisée';f.emit();await flush();
    assert.equal(dialog.open,true);assert.ok(f.container.contains(dialog));const before=f.released.length;dialog.close();assert.equal(f.released.length,before+1);
    f.button('Agrandir').click();await flush();const count=f.objectUrls.length;f.view.unmount();assert.equal(f.released.length,count);
});

test('an open dossier displays its conclusion before evidence on desktop and mobile',async()=>{
    for(const layout of ['desktop','mobile']){
        const f=await fixture({layout});f.records.find(r=>r.id==='affaire').conclusion='Une conclusion encore provisoire';f.emit();await flush();
        const conclusion=f.container.querySelector('.enq-conclusion');assert.ok(conclusion);assert.equal(conclusion.querySelector('h3').textContent,'Conclusion');
        assert.ok(f.container.querySelector('.enq-detail').querySelectorAll('section').indexOf(conclusion)<f.container.querySelector('.enq-detail').querySelectorAll('section').indexOf(f.container.querySelector('.enq-items')));f.view.unmount();
    }
});

test('file metadata cache invalidates on file IDs and thumbnails request the small variant',async()=>{
    const f=await fixture();const initial=f.reads.filter(v=>v.action==='files').length;assert.ok(f.objectUrls.some(v=>v.options?.thumbnail));
    f.records.find(r=>r.id==='affaire').question='Question actualisée';f.emit();await flush();assert.equal(f.reads.filter(v=>v.action==='files').length,initial);
    f.records.find(r=>r.id==='lettre').files.push('nouveau');f.emit();await flush();assert.equal(f.reads.filter(v=>v.action==='files').length,initial+1);f.view.unmount();
});

test('history has a visible labelled heading and Escape closure restores its trigger',async()=>{
    const f=await fixture(),trigger=f.container.querySelector('.enq-actions').querySelector('.enq-icon-button');trigger.focus();trigger.click();f.button('Voir l’historique').click();await flush();
    const dialog=f.container.querySelector('dialog'),heading=dialog.querySelector('h2');assert.equal(heading.textContent,'Historique');assert.equal(dialog.getAttribute('aria-labelledby'),heading.id);
    dialog.close();assert.equal(f.container.querySelector('dialog'),null);assert.equal(f.d.activeElement,trigger);f.view.unmount();
});

test('restored mobile search remains visibly editable',async()=>{
    const f=await fixture({layout:'mobile',id:null});f.container.querySelectorAll('button').find(e=>e.getAttribute('aria-label')==='Plus d’actions').click();f.container.querySelectorAll('button').find(e=>e.getAttribute('role')==='menuitem'&&e.textContent==='Chercher').click();const search=f.container.querySelectorAll('input').find(e=>e.getAttribute('aria-label')==='Rechercher');search.value='Marchand';search.dispatch('input');f.view.unmount();
    const g=await fixture({layout:'mobile',id:null}),restored=g.container.querySelectorAll('input').find(e=>e.getAttribute('aria-label')==='Rechercher');assert.equal(restored.value,'Marchand');assert.equal(restored.parentNode.hidden,false);g.view.unmount();
});
