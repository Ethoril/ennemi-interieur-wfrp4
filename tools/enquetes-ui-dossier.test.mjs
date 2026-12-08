import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnqueteWorkspaceView } from '../js/enquetes-workspace.js';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { createDocument, Element, flush } from './lib/enquetes-test-dom.mjs';
test('dossier numbers evidence once, separates cast and timeline, and releases thumbnails',async()=>{
    const f=await fixture();
    assert.deepEqual(f.container.querySelectorAll('.enq-slip-number').map(n=>n.textContent),['PIÈCE N° 1','PIÈCE N° 2','PIÈCE N° 3']);
    assert.equal(f.container.querySelector('.enq-links'),null);assert.ok(f.container.querySelector('.enq-cast'));assert.ok(f.container.querySelector('.enq-timeline'));
    assert.equal(f.container.querySelectorAll('.enq-slip-thumbnail').length,1);
    f.button('L’héritage de Kastor Lieberung').click();await flush();assert.deepEqual(f.released,['qa_image']);f.view.unmount();
});
test('dossier actions retain existing audience and author permissions',async()=>{
    const gm=await fixture();for(const label of ['Modifier','Relier un objet','Ajouter une relation','Ordonner les pièces','Rendre secret','Exporter','Voir l’historique','Mettre en corbeille'])assert.ok(gm.button(label),label);gm.view.unmount();
    const player=await fixture({role:'joueur'});
    const menu=player.container.querySelector('.enq-action-menu');
    const labels=menu.querySelectorAll('button').map(b=>b.textContent);
    assert.ok(!labels.includes('Modifier'));assert.ok(!labels.includes('Mettre en corbeille'));assert.ok(!labels.includes('Ordonner les pièces'));assert.ok(labels.includes('Exporter'));player.view.unmount();
});
test('renderCast loads PNJ portrait from Storage imagePath and releases handle on unmount',async()=>{
    const d=createDocument(),container=new Element(d,'main');d.append(container);
    const requested=[],released=[];
    const records=[
        {id:'d1',type:'enquetes',zone:'commun',titre:'Affaire test',etat:'Ouverte',revision:1,authorUid:'gm'},
        {id:'l1',type:'liens',zone:'commun',a:'d1',b:'p1',role:'Suspect',revision:1,authorUid:'gm'},
    ];
    const pnjs=[{id:'p1',type:'pnjs',zone:'commun',nom:'Personnage Test',imagePath:'portraits/p1/portrait.webp'}];
    const runtime={
        newEnqueteId:()=>'n1',saveEnqueteDraft:()=>true,readEnqueteDraft:()=>null,removeEnqueteDraft:()=>{},listEnqueteDrafts:()=>[],
        createEnqueteClient({onChange}){
            globalThis.queueMicrotask(()=>onChange({session:{uid:'u1',role:'joueur',active:true},records,pnjs}));
            return {
                signIn(){},signOut(){},close(){},
                async read(){return {items:[],id:null};},
                async objectUrl(file){requested.push(file);return {url:'blob:pnj-portrait',release:()=>released.push(file.id)};},
            };
        },
    };
    const view=createEnqueteWorkspaceView({container,id:'d1',layout:'desktop',loadRuntime:async()=>runtime});
    await view.mount();await flush();
    assert.deepEqual(requested,[{id:'pnj:p1',path:'portraits/p1/portrait.webp'}]);
    const medallionImg=container.querySelector('.enq-medallion')?.querySelector('img');
    assert.ok(medallionImg);
    assert.equal(medallionImg.src,'blob:pnj-portrait');
    view.unmount();
    assert.deepEqual(released,['pnj:p1']);
});
test('main pourpre dossier cover asset exists and is precached in sw.js',()=>{
    const root=path.resolve(import.meta.dirname,'..');
    assert.ok(fs.existsSync(path.join(root,'img/enquete-main-pourpre.webp')));
    const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
    assert.match(sw,/['"]\.\/img\/enquete-main-pourpre\.webp['"]/u);
});
