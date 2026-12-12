import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnqueteWorkspaceView } from '../js/enquetes-workspace.js';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { QA_LABELS } from './fixtures/enquetes-qa-data.js';
import { createDocument, Element, flush } from './lib/enquetes-test-dom.mjs';
test('dossier numbers evidence once, separates cast and timeline, and releases thumbnails',async()=>{
    const f=await fixture();
    assert.deepEqual(f.container.querySelectorAll('.enq-slip-number').map(n=>n.textContent),['DOCUMENT N° 1','DOCUMENT N° 2','DOCUMENT N° 3']);
    assert.equal(f.container.querySelector('.enq-links'),null);assert.ok(f.container.querySelector('.enq-cast'));assert.ok(f.container.querySelector('.enq-timeline'));
    assert.equal(f.container.querySelectorAll('.enq-slip-thumbnail').length,1);
    f.button(QA_LABELS.heritage).click();await flush();assert.deepEqual(f.released.sort(),['pnj:marchand','qa_image']);f.view.unmount();
});
test('dossier actions retain existing audience and author permissions',async()=>{
    const gm=await fixture();for(const label of ['Modifier','Relier un objet','Ajouter une relation','Ordonner les documents','Rendre secret','Exporter','Voir l’historique','Mettre en corbeille'])assert.ok(gm.button(label),label);gm.view.unmount();
    const player=await fixture({role:'joueur'});
    const menu=player.container.querySelector('.enq-action-menu');
    const labels=menu.querySelectorAll('button').map(b=>b.textContent);
    assert.ok(!labels.includes('Modifier'));assert.ok(!labels.includes('Mettre en corbeille'));assert.ok(!labels.includes('Ordonner les documents'));assert.ok(labels.includes('Exporter'));player.view.unmount();
});
test('renderCast conserve le portrait Storage sur trois instantanés et le libère au démontage',async()=>{
    const d=createDocument(),container=new Element(d,'main');d.append(container);
    const requested=[],released=[];
    const records=[
        {id:'d1',type:'enquetes',zone:'commun',titre:'Affaire test',etat:'Ouverte',revision:1,authorUid:'gm'},
        {id:'l1',type:'liens',zone:'commun',a:'d1',b:'p1',role:'Suspect',revision:1,authorUid:'gm'},
    ];
    const pnjs=[{id:'p1',type:'pnjs',zone:'commun',nom:'Personnage Test',imagePath:'portraits/p1/portrait.webp'}];
    let emit;
    const runtime={
        newEnqueteId:()=>'n1',saveEnqueteDraft:()=>true,readEnqueteDraft:()=>null,removeEnqueteDraft:()=>{},listEnqueteDrafts:()=>[],
        createEnqueteClient({onChange}){
            emit=()=>onChange({session:{uid:'u1',role:'joueur',active:true},records:[...records],pnjs});
            globalThis.queueMicrotask(emit);
            return {
                signIn(){},signOut(){},close(){},
                async read(){return {items:[],id:null};},
                async objectUrl(file){requested.push(file);return {url:'blob:test-'+requested.length,release:()=>released.push(file.id)};},
            };
        },
    };
    const view=createEnqueteWorkspaceView({container,id:'d1',layout:'desktop',loadRuntime:async()=>runtime});
    await view.mount();await flush();
    assert.deepEqual(requested,[{id:'pnj:p1',path:'portraits/p1/portrait.webp'}]);
    const medallionImg=container.querySelector('.enq-medallion')?.querySelector('img');
    assert.ok(medallionImg);
    assert.equal(medallionImg.src,'blob:test-1');
    for(let i=0;i<3;i++){
        records[0]={...records[0],revision:i+2};
        emit();
        await flush();
        assert.equal(container.querySelector('.enq-medallion').querySelector('img').src,medallionImg.src);
    }
    assert.deepEqual(requested,[{id:'pnj:p1',path:'portraits/p1/portrait.webp'}]);
    assert.deepEqual(released,[]);
    view.unmount();
    assert.deepEqual(released,['pnj:p1']);
});
