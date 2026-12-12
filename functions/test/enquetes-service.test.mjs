import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRecord, restrictiveZone, references, zonePath, member } from '../src/enquetes/domain.mjs';
import { getEnqueteSession, saveEnqueteCommand, enquiryRead, resumeEnqueteCascade, detectFile } from '../src/enquetes/service.mjs';
// T-01 : import par espace de noms pour que l'absence de BOARD_FRAME_COLORS fasse échouer
// les assertions concernées plutôt que le chargement du fichier entier.
import * as enqueteDomain from '../src/enquetes/domain.mjs';
import { guardPnjVisibility } from '../src/enquetes/service.mjs';
import { createHash } from 'node:crypto';
const A={auth:{uid:'a',token:{email:'a@example.test',email_verified:true}}};
const B={auth:{uid:'b',token:{email:'b@example.test',email_verified:true}}};
const GM={auth:{uid:'gm',token:{email:'ethoril@gmail.com',email_verified:true}}};
function fixture(){
  const data=new Map([['campagne/acces',{bhelgi:['a@example.test','b@example.test'],enqEnabled:true,enqMaintenance:null}]]);
  const clone=v=>v===undefined?undefined:structuredClone(v);
  const snapshot=(path)=>({id:path.split('/').at(-1),ref:ref(path),exists:data.has(path),data:()=>clone(data.get(path))});
  const ref=path=>({path,get:async()=>snapshot(path),set:async(v,o)=>apply(['set',path,v,o]),update:async v=>apply(['set',path,v,{merge:true}]),delete:async()=>data.delete(path),collection:name=>query(path+'/'+name)});
  const query=(path,filters=[],order=null)=>({path,filters,doc:id=>ref(path+'/'+id),where:(f,op,v)=>query(path,[...filters,[f,op,v]],order),orderBy:f=>query(path,filters,f),get:async()=>{
    const prefix=path+'/';let docs=[...data.keys()].filter(p=>p.startsWith(prefix)&&!p.slice(prefix.length).includes('/')).filter(p=>filters.every(([f,op,v])=>op==='=='?data.get(p)[f]===v:op==='in'?v.includes(data.get(p)[f]):op==='<='?data.get(p)[f]<=v:false)).map(snapshot);
    if(order)docs.sort((a,b)=>a.id.localeCompare(b.id));return {docs};
  }});
  const apply=([kind,path,value,options])=>{if(kind==='delete'){data.delete(path);return;}const old=data.get(path)||{},next=options?.merge?{...old,...clone(value)}:clone(value);for(const [k,v]of Object.entries(next))if(v?.union)next[k]=[...new Set([...(old[k]||[]),...v.union])];data.set(path,next);};
  const writer=()=>{const pending=[];return {set:(r,v,o)=>pending.push(['set',r.path,v,o]),update:(r,v)=>pending.push(['set',r.path,v,{merge:true}]),delete:r=>pending.push(['delete',r.path]),commit:async()=>pending.forEach(apply),get:async r=>{assert.equal(pending.length,0,'A transaction must read before writing');return r.get();}};};
  const db={doc:ref,collection:query,batch:writer,runTransaction:async fn=>{const tx=writer(),result=await fn(tx);await tx.commit();return result;}};
  return {data,db,bucket:{file:()=>({delete:async()=>{}})},timestamp:()=>123,arrayUnion:(...v)=>({union:v})};
}
const cmd=(type,id,body,zone='commun',revision=0,action='save')=>({protocol:1,type,id,body,zone,baseRevision:revision,operationId:'op_'+id+'_'+revision+'_'+action,action});
test('personal audiences are incomparable, including for the GM',()=>{
  assert.equal(restrictiveZone(['commun','user:a'],{uid:'a'}),'user:a');
  assert.throws(()=>restrictiveZone(['user:a','user:b'],{uid:'a'}));
  assert.throws(()=>restrictiveZone(['user:a'],{uid:'gm'}));
  assert.equal(zonePath('user:a','notes','n'),'enq_users/a/notes/n');
  assert.throws(()=>zonePath('user:../a','notes','n'));
  assert.equal(member({email:'b@example.test',gm:false},{bhelgi:['b@example.test']}),true);
});
test('payloads reject unknown fields, invalid links and unbounded text',()=>{
  assert.throws(()=>normalizeRecord('notes',{texte:'a',authorUid:'b'}));
  assert.throws(()=>normalizeRecord('notes',{texte:'x'.repeat(100001)}));
  assert.throws(()=>normalizeRecord('liens',{a:'x',b:'x'}));
  assert.deepEqual(references('evenements',{enquete:'e',documents:['d'],pnjs:['p']}),['e','d','p']);
  assert.throws(()=>normalizeRecord('annotations',{document:'d',fileId:'f',version:1,x:2,y:.1}));
});
test('create, replay and stale revision are atomic',async()=>{
  const f=fixture(),c=cmd('documents','d',{titre:'Lettre',texte:'Texte',origine:'piece'});
  const result=await saveEnqueteCommand(c,A,f);
  assert.equal(f.data.get('enq_commun/data/documents/d').origine,'contribution');
  assert.deepEqual(await saveEnqueteCommand(c,A,f),result);
  await assert.rejects(saveEnqueteCommand({...c,operationId:'stale',body:{titre:'Autre'}},A,f),e=>e.code==='aborted');
  await assert.rejects(saveEnqueteCommand({...c,baseRevision:1,operationId:'foreign',body:{titre:'Vol'}},B,f),e=>e.code==='permission-denied');
  assert.equal(f.data.get('enq_commun/data/documents/d').titre,'Lettre');
});
test('secret objects cannot be referenced from the common zone',async()=>{
  const f=fixture();
  await saveEnqueteCommand(cmd('documents','secret',{titre:'Secret'},'mj'),GM,f);
  await saveEnqueteCommand(cmd('enquetes','e',{titre:'Affaire'},'commun'),GM,f);
  await assert.rejects(saveEnqueteCommand(cmd('liens','l',{a:'e',b:'secret'}),A,f),e=>e.code==='permission-denied');
  await assert.rejects(saveEnqueteCommand(cmd('liens','l',{a:'e',b:'secret'}),GM,f),e=>e.code==='permission-denied');
  await saveEnqueteCommand(cmd('liens','l',{a:'e',b:'secret'},'mj'),GM,f);
  assert.ok(!f.data.has('enq_commun/data/liens/l'));
});
test('deterministic uniqueness prevents duplicated associations',async()=>{
  const f=fixture();
  await saveEnqueteCommand(cmd('documents','d',{titre:'Lettre'}),A,f);
  await saveEnqueteCommand(cmd('enquetes','e',{titre:'Affaire'}),GM,f);
  await saveEnqueteCommand(cmd('liens','l',{a:'e',b:'d'}),A,f);
  await assert.rejects(saveEnqueteCommand(cmd('liens','l2',{a:'d',b:'e'}),A,f),e=>e.code==='already-exists');
});
test('visibility cascade removes shared dependencies and preserves personal notes',async()=>{
  const f=fixture();
  await saveEnqueteCommand(cmd('documents','d',{titre:'Lettre'}),GM,f);
  await saveEnqueteCommand(cmd('enquetes','e',{titre:'Affaire',ordre:['d']}),GM,f);
  await saveEnqueteCommand(cmd('liens','l',{a:'e',b:'d'}),GM,f);
  await saveEnqueteCommand(cmd('notes','n',{texte:'Mon hypothèse'},'user:a'),A,f);
  await saveEnqueteCommand(cmd('liens','private',{a:'n',b:'d'},'user:a'),A,f);
  await saveEnqueteCommand(cmd('documents','d',{},'mj',1,'visibility'),GM,f);
  assert.ok(!f.data.has('enq_commun/data/documents/d'));
  assert.ok(f.data.has('enq_mj/data/documents/d'));
  assert.ok(!f.data.has('enq_commun/data/liens/l'));
  assert.deepEqual(f.data.get('enq_commun/data/enquetes/e').ordre,[]);
  assert.equal(f.data.get('enq_users/a/notes/n').texte,'Mon hypothèse');
  assert.equal(f.data.get('enq_users/a/liens/private').b,'d');
  assert.equal(f.data.get('campagne/acces').enqMaintenance,null);
  await assert.rejects(enquiryRead({...A,data:{action:'history',id:'d'}},f),e=>e.code==='permission-denied');
});
test('trash keeps the independent pieces and restore does not publish',async()=>{
  const f=fixture();
  await saveEnqueteCommand(cmd('documents','d',{titre:'Lettre'}),GM,f);
  await saveEnqueteCommand(cmd('enquetes','e',{titre:'Affaire'}),GM,f);
  await saveEnqueteCommand(cmd('liens','l',{a:'e',b:'d'}),GM,f);
  await saveEnqueteCommand(cmd('enquetes','e',{},undefined,1,'trash'),GM,f);
  assert.ok(f.data.has('enq_commun/data/documents/d'));
  assert.ok(f.data.has('enq_trash/e'));
  await saveEnqueteCommand(cmd('enquetes','e',{},undefined,2,'restore'),GM,f);
  assert.ok(!f.data.has('enq_commun/data/enquetes/e'));
  assert.ok(f.data.has('enq_users/gm/enquetes/e'));
});
test('failed cascades resume from their durable plan',async()=>{
  const f=fixture();
  await saveEnqueteCommand(cmd('documents','d',{titre:'Lettre'}),GM,f);
  const original=f.db.batch;let failed=false;
  f.db.batch=()=>{const batch=original();const commit=batch.commit;batch.commit=async()=>{if(!failed){failed=true;throw new Error('network');}return commit();};return batch;};
  const c=cmd('documents','d',{},'mj',1,'visibility');
  await assert.rejects(saveEnqueteCommand(c,GM,f),/network/);
  assert.equal(f.data.get('campagne/acces').enqMaintenance,'gm_'+c.operationId);
  f.db.batch=original;await resumeEnqueteCascade('gm_'+c.operationId,f);
  assert.ok(f.data.has('enq_mj/data/documents/d'));
  assert.equal(f.data.get('campagne/acces').enqMaintenance,null);
});
test('file signatures reject executable and invalid text uploads',()=>{
  assert.equal(detectFile(Buffer.from('%PDF-1.7\n'),'x.pdf'),'application/pdf');
  assert.equal(detectFile(Buffer.from('texte français'),'x.md'),'text/plain');
  assert.throws(()=>detectFile(Buffer.from('<svg onload=evil>'),'x.svg'));
  assert.throws(()=>detectFile(Buffer.from([0xff,0]),'x.txt'));
});


test('the GM cannot restore or purge another user personal trash',async()=>{
  const f=fixture();await saveEnqueteCommand(cmd('notes','private',{texte:'Secret'},'user:a'),A,f);
  await saveEnqueteCommand(cmd('notes','private',{},'user:a',1,'trash'),A,f);
  await assert.rejects(saveEnqueteCommand(cmd('notes','private',{},'user:a',2,'purge'),GM,f),e=>e.code==='permission-denied');
  await assert.rejects(saveEnqueteCommand(cmd('notes','private',{},'user:a',2,'restore'),GM,f),e=>e.code==='permission-denied');
  assert.equal(f.data.get('enq_trash/private').body.texte,'Secret');
});
test('publication cannot expose private notes or restricted endpoint identifiers',async()=>{
  const f=fixture();await saveEnqueteCommand(cmd('notes','n',{texte:'Privé'},'user:a'),A,f);
  await assert.rejects(saveEnqueteCommand(cmd('notes','n',{},'commun',1,'visibility'),A,f),e=>e.code==='permission-denied');
  await saveEnqueteCommand(cmd('documents','s',{titre:'Secret'},'mj'),GM,f);
  await saveEnqueteCommand(cmd('enquetes','e',{titre:'Affaire',ordre:['s']},'mj'),GM,f);
  await saveEnqueteCommand(cmd('enquetes','e',{},'commun',1,'visibility'),GM,f);
  assert.deepEqual(f.data.get('enq_commun/data/enquetes/e').ordre,[]);
  assert.deepEqual(f.data.get('enq_registry/e').refs,[]);
  assert.deepEqual(f.data.get('enq_mj/data/ordres/e').ordre,['s']);
  await saveEnqueteCommand(cmd('liens','private',{a:'e',b:'s'},'user:gm'),GM,f);
  await assert.rejects(saveEnqueteCommand(cmd('liens','private',{},'commun',1,'visibility'),GM,f),e=>e.code==='permission-denied');
});
test('an interrupted purge prevents restore, resumes and removes its work payloads',async()=>{
  const f=fixture();await saveEnqueteCommand(cmd('documents','d',{titre:'Privé',texte:'À effacer'},'user:a'),A,f);
  f.data.set('enq_files/f',{docId:'d',path:'documents/d/f/1',version:1});
  await saveEnqueteCommand(cmd('documents','d',{},'user:a',1,'trash'),A,f);
  const purge=cmd('documents','d',{},'user:a',2,'purge');
  f.bucket.file=()=>({delete:async()=>{throw new Error('interrupted');}});
  await assert.rejects(saveEnqueteCommand(purge,A,f),/interrupted/);
  await assert.rejects(saveEnqueteCommand(cmd('documents','d',{},'user:a',2,'restore'),A,f),e=>e.code==='failed-precondition');
  f.bucket.file=()=>({delete:async()=>{}});
  const result=await saveEnqueteCommand(purge,A,f);assert.equal(result.status,'purged');
  assert.equal(f.data.has('enq_trash/d'),false);assert.equal(f.data.has('enq_registry/d'),false);assert.equal(f.data.has('enq_files/f'),false);
  assert.equal(f.data.get('campagne/acces').enqMaintenance,null);
  for(const [path,value]of f.data)if(path.startsWith('enq_jobs/'))assert.equal(JSON.stringify(value).includes('À effacer'),false);
});

test('enrollment admits campaign members, preserves former private access and refuses strangers',async()=>{
  const f=fixture();
  assert.equal((await getEnqueteSession(A,f)).role,'joueur');
  assert.equal(f.data.get('enq_accounts/a').enrolled,true);
  f.data.set('campagne/acces',{enqEnabled:true});
  assert.equal((await getEnqueteSession(A,f)).role,'ancien');
  await assert.rejects(getEnqueteSession(B,f),e=>e.code==='permission-denied');
  await assert.rejects(saveEnqueteCommand(cmd('notes','intruder',{texte:'Interdit'},'user:b'),B,f),e=>e.code==='permission-denied');
});

// ---------------------------------------------------------------------------
// T-01 — dispositions partagées, cadres nommés (frames) et cascade sûre.
// Données génériques uniquement (dépôt public).
// ---------------------------------------------------------------------------
const FRAME_COLORS=['gold','blood','allie','neutre','mentor','rival'];
const frame=(over={})=>({id:'f1',title:'Piste',x:0,y:0,width:300,height:200,color:'gold',...over});
const withFrames=frames=>({enquete:'e',positions:{},frames});
const invalid=e=>e?.code==='invalid-argument';
const FRAMES=[{id:'f1',title:'Piste',x:10,y:20,width:300,height:200,color:'blood'}];
const layout=(positions,enquete='e')=>({enquete,positions,frames:FRAMES});
const registryOf=(f,id)=>f.data.get('enq_registry/'+id);
const revisionOf=(f,id)=>registryOf(f,id).revision;
const uniquePath=(roleZone,enquete)=>'enq_unique/'+createHash('sha256').update(JSON.stringify(['disposition',roleZone,enquete])).digest('hex');
const uniqueKeys=f=>[...f.data.keys()].filter(p=>p.startsWith('enq_unique/'));
const denied=e=>e?.code==='permission-denied';
// Action de cascade (visibility/trash/purge) sur la révision courante ; la zone par défaut est la zone actuelle.
const act=(f,user,type,id,action,zone)=>saveEnqueteCommand(cmd(type,id,{},zone??registryOf(f,id).zone,revisionOf(f,id),action),user,f);
async function caseFile(f){
  await saveEnqueteCommand(cmd('enquetes','e',{titre:'Dossier test'}),GM,f);
  await saveEnqueteCommand(cmd('documents','d1',{titre:'Pièce une'}),GM,f);
  await saveEnqueteCommand(cmd('documents','d2',{titre:'Pièce deux'}),GM,f);
  await saveEnqueteCommand(cmd('documents','s',{titre:'Pièce secrète'},'mj'),GM,f);
}
// Vérifie qu'une disposition partagée est active dans `zone`, avec ses cadres intacts et des refs recalculées.
function assertBoard(f,id,zone,positions,revision){
  const r=registryOf(f,id),body=f.data.get(`enq_${zone}/data/dispositions/${id}`);
  assert.equal(r.state,'active',id+' doit rester active');
  assert.equal(r.zone,zone,id+' doit rester en '+zone);
  assert.ok(body,id+' doit exister en '+zone);
  assert.deepEqual(body.positions,positions);
  assert.deepEqual(body.frames,FRAMES);
  assert.deepEqual([...r.refs].sort(),['e',...Object.keys(positions)].sort());
  if(revision!==undefined){assert.equal(r.revision,revision);assert.equal(body.revision,revision);}
}

test('T-01 §1.2 BOARD_FRAME_COLORS is the closed frozen list of semantic colors',()=>{
  assert.ok(Array.isArray(enqueteDomain.BOARD_FRAME_COLORS),'BOARD_FRAME_COLORS doit être exporté par domain.mjs');
  assert.deepEqual([...enqueteDomain.BOARD_FRAME_COLORS],FRAME_COLORS);
  assert.equal(Object.isFrozen(enqueteDomain.BOARD_FRAME_COLORS),true);
});
test('T-01 §1.1/1.3 valid frames are accepted, normalized and stay optional',()=>{
  const {color:_omitted,...noColor}=frame({id:'f2',title:''});
  const out=normalizeRecord('dispositions',{enquete:'e',positions:{d:[1,2]},frames:[frame({title:'  Indices  '}),noColor,frame({id:'f_3-x',color:'rival'})]});
  assert.deepEqual(out.frames,[
    {id:'f1',title:'Indices',x:0,y:0,width:300,height:200,color:'gold'},
    {id:'f2',title:'',x:0,y:0,width:300,height:200,color:'gold'},
    {id:'f_3-x',title:'Piste',x:0,y:0,width:300,height:200,color:'rival'}]);
  assert.deepEqual(out.positions,{d:[1,2]});
  for(const color of FRAME_COLORS)assert.equal(normalizeRecord('dispositions',withFrames([frame({color})])).frames[0].color,color);
  assert.deepEqual(normalizeRecord('dispositions',withFrames([])).frames,[]);
  // Bornes incluses.
  assert.doesNotThrow(()=>normalizeRecord('dispositions',withFrames([frame({x:-100000,y:100000,width:120,height:20000,title:'t'.repeat(80)})])));
  assert.doesNotThrow(()=>normalizeRecord('dispositions',withFrames([frame({x:100000,y:-100000,width:20000,height:120})])));
  assert.equal(normalizeRecord('dispositions',withFrames(Array.from({length:30},(_,i)=>frame({id:'f'+i})))).frames.length,30);
  // Compatibilité : une disposition sans cadres reste valide et n'en reçoit pas.
  const legacy=normalizeRecord('dispositions',{enquete:'e',positions:{d:[0,0]}});
  assert.equal('frames' in legacy,false);
  // Les cadres ne sont pas des références : refs inchangées.
  assert.deepEqual(references('dispositions',{enquete:'e',positions:{d:[0,0]},frames:[frame()]}),['e','d']);
});
test('T-01 §1.3 invalid frames are rejected bound by bound',()=>{
  // Témoin positif : sans lui, ce test passerait aujourd'hui parce que `frames` est un champ inconnu.
  assert.doesNotThrow(()=>normalizeRecord('dispositions',withFrames([frame()])));
  const bad={
    'not an array (object)':{},'not an array (string)':'f1','null':null,
    '31 frames':Array.from({length:31},(_,i)=>frame({id:'f'+i})),
    'null element':[null],'string element':['f1'],'number element':[3],
    'unknown key':[frame({z:1})],'unknown key label':[frame({label:'x'})],
    'invalid id':[frame({id:'a b'})],'empty id':[frame({id:''})],'missing id':[(({id:_i,...rest})=>rest)(frame())],'id too long':[frame({id:'a'.repeat(129)})],
    'duplicate id':[frame(),frame({x:50})],
    'title > 80':[frame({title:'t'.repeat(81)})],'title not a string':[frame({title:5})],
    'x > 100000':[frame({x:100001})],'x < -100000':[frame({x:-100001})],'y > 100000':[frame({y:100001})],'y < -100000':[frame({y:-100001})],
    'x NaN':[frame({x:Number.NaN})],'y Infinity':[frame({y:Number.POSITIVE_INFINITY})],'x string':[frame({x:'0'})],'missing x':[(({x:_x,...rest})=>rest)(frame())],
    'width < 120':[frame({width:119})],'width > 20000':[frame({width:20001})],'height < 120':[frame({height:119})],'height > 20000':[frame({height:20001})],
    'width NaN':[frame({width:Number.NaN})],'height string':[frame({height:'200'})],'missing width':[(({width:_w,...rest})=>rest)(frame())],
    'color outside list':[frame({color:'red'})],'color wrong case':[frame({color:'Gold'})],'color empty':[frame({color:''})],
  };
  for(const [label,frames] of Object.entries(bad))assert.throws(()=>normalizeRecord('dispositions',withFrames(frames)),invalid,label);
});

test('T-01 §2.1 audiences: personal, commun for members on a commun enquete, mj for the GM only; notes stay personal',async()=>{
  const f=fixture();await caseFile(f);
  await saveEnqueteCommand(cmd('enquetes','em',{titre:'Dossier secret'},'mj'),GM,f);
  // Personnelles : plusieurs joueurs pour la même enquête, sans clé d'unicité.
  await saveEnqueteCommand(cmd('dispositions','pa',layout({d1:[0,0]}),'user:a'),A,f);
  await saveEnqueteCommand(cmd('dispositions','pb',layout({d1:[0,0]}),'user:b'),B,f);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','pforeign',layout({}),'user:b'),A,f),denied);
  // Commun : tout membre, sur une enquête commun.
  await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[1,2]})),A,f);
  assert.equal(registryOf(f,'dc').zone,'commun');
  assert.equal(registryOf(f,'dc').desiredZone,'commun');
  assert.deepEqual(f.data.get('enq_commun/data/dispositions/dc').frames,FRAMES);
  assert.ok(f.data.has(uniquePath('commun','e')),'clé enq_unique du rôle commun');
  // Commun interdit sur une enquête mj, y compris pour le MJ (étanchéité).
  // Code non imposé par le brief si un contrôle d'audience explicite précède restrictiveZone.
  const refused=e=>['permission-denied','invalid-argument'].includes(e?.code);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dcm',layout({},'em')),A,f),refused);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dcm',layout({},'em')),GM,f),refused);
  assert.ok(!f.data.has('enq_registry/dcm'));
  // Ancien compte (inscrit mais plus membre) : refusé.
  f.data.set('enq_accounts/c',{uid:'c',enrolled:true});
  const C={auth:{uid:'c',token:{email:'c@example.test',email_verified:true}}};
  await saveEnqueteCommand(cmd('enquetes','e3',{titre:'Dossier test trois'}),GM,f);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dcc',layout({},'e3')),C,f),denied);
  // MJ : réservé au MJ, sur une enquête commun ou mj.
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','vmx',layout({}),'mj'),A,f),denied);
  await saveEnqueteCommand(cmd('dispositions','vm',layout({d1:[3,4],s:[5,6]}),'mj'),GM,f);
  await saveEnqueteCommand(cmd('dispositions','vmm',{enquete:'em',positions:{s:[0,0]}},'mj'),GM,f);
  assert.equal(registryOf(f,'vm').zone,'mj');assert.equal(registryOf(f,'vm').desiredZone,'mj');
  assert.equal(registryOf(f,'vmm').zone,'mj');
  assert.ok(f.data.has(uniquePath('mj','e')));assert.ok(f.data.has(uniquePath('mj','em')));
  assert.ok(!f.data.has(uniquePath('user:a','e')),'aucune clé d’unicité pour une disposition personnelle');
  // Les notes restent strictement personnelles.
  await assert.rejects(saveEnqueteCommand(cmd('notes','nc',{texte:'Hypothèse'}),A,f));
  await assert.rejects(saveEnqueteCommand(cmd('notes','nm',{texte:'Hypothèse'},'mj'),GM,f));
  assert.ok(!f.data.has('enq_registry/nc'));assert.ok(!f.data.has('enq_registry/nm'));
});
test('T-01 §2.2/2.3 commun board: collaborative edit, optimistic revision, uniqueness, fixed enquete',async()=>{
  const f=fixture();await caseFile(f);
  await saveEnqueteCommand(cmd('enquetes','e2',{titre:'Dossier test bis'}),GM,f);
  const created=await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[1,2]})),A,f);
  assert.equal(created.revision,1);
  // Joueur B, avec la bonne baseRevision.
  const updated=await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[5,5],d2:[6,6]}),'commun',1),B,f);
  assert.equal(updated.revision,2);
  assert.deepEqual(f.data.get('enq_commun/data/dispositions/dc').positions,{d1:[5,5],d2:[6,6]});
  // baseRevision obsolète : aborted, rien n'est écrasé.
  await assert.rejects(saveEnqueteCommand({...cmd('dispositions','dc',layout({}),'commun',1),operationId:'stale_a'},A,f),e=>e.code==='aborted');
  assert.deepEqual(f.data.get('enq_commun/data/dispositions/dc').positions,{d1:[5,5],d2:[6,6]});
  // Le MJ peut aussi éditer le tableau du groupe.
  assert.equal((await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[7,7]}),'commun',2),GM,f)).revision,3);
  // Un second identifiant ne peut pas créer un 2e tableau commun pour la même enquête.
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dc2',layout({})),B,f),e=>e.code==='already-exists');
  assert.ok(!f.data.has('enq_registry/dc2'));assert.ok(!f.data.has('enq_commun/data/dispositions/dc2'));
  // Changer body.enquete sur une disposition existante est refusé.
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dc',layout({},'e2'),'commun',3),A,f));
  assert.equal(f.data.get('enq_commun/data/dispositions/dc').enquete,'e');
  assert.equal(revisionOf(f,'dc'),3);
  assert.ok(f.data.has(uniquePath('commun','e')));assert.ok(!f.data.has(uniquePath('commun','e2')));
  // Un tableau pour une autre enquête reste possible.
  await saveEnqueteCommand(cmd('dispositions','dce2',layout({},'e2')),B,f);
  assert.ok(f.data.has(uniquePath('commun','e2')));
});
test('T-01 §2.2/2.4 mj and personal boards keep strict ownership; visibility stays forbidden on dispositions',async()=>{
  const f=fixture();await caseFile(f);
  await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0]})),A,f);
  await saveEnqueteCommand(cmd('dispositions','vm',layout({d1:[0,0]}),'mj'),GM,f);
  await saveEnqueteCommand(cmd('dispositions','pa',layout({d1:[0,0]}),'user:a'),A,f);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','vm',layout({}),'mj',1),A,f),denied);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','pa',layout({}),'user:a',1),B,f),denied);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','pa',layout({}),'user:a',1),GM,f),denied);
  assert.equal(revisionOf(f,'vm'),1);assert.equal(revisionOf(f,'pa'),1);
  // Visibilité manuelle toujours interdite : une disposition suit la table de décision.
  await assert.rejects(act(f,GM,'dispositions','dc','visibility','mj'),denied);
  await assert.rejects(act(f,GM,'dispositions','vm','visibility','commun'),denied);
  await assert.rejects(act(f,A,'dispositions','pa','visibility','commun'),denied);
  assert.equal(registryOf(f,'dc').zone,'commun');assert.equal(registryOf(f,'vm').zone,'mj');
  assert.equal(f.data.get('campagne/acces').enqMaintenance,null);
});
test('T-01 §2.5 commun board cannot reference mj documents or private notes',async()=>{
  const f=fixture();await caseFile(f);
  await saveEnqueteCommand(cmd('enquetes','e3',{titre:'Dossier test trois'}),GM,f);
  await saveEnqueteCommand(cmd('notes','n',{texte:'Hypothèse'},'user:a'),A,f);
  await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0]})),A,f); // témoin positif
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0],s:[1,1]}),'commun',1),A,f),denied);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0],s:[1,1]}),'commun',1),GM,f),denied);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0],n:[1,1]}),'commun',1),A,f),denied);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dcs',layout({s:[0,0]},'e3')),GM,f),denied);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dcn',layout({n:[0,0]},'e3')),A,f),denied);
  assert.deepEqual(f.data.get('enq_commun/data/dispositions/dc').positions,{d1:[0,0]});
  assert.ok(!f.data.has('enq_registry/dcs'));assert.ok(!f.data.has('enq_registry/dcn'));
});

test('T-01 §2.5 row mj/zone change — scenario A: a secret enquete published to commun keeps its GM view strictly mj',async()=>{
  const f=fixture();
  await saveEnqueteCommand(cmd('enquetes','e',{titre:'Dossier test'},'mj'),GM,f);
  await saveEnqueteCommand(cmd('documents','d1',{titre:'Pièce une'}),GM,f);
  await saveEnqueteCommand(cmd('documents','s',{titre:'Pièce secrète'},'mj'),GM,f);
  await saveEnqueteCommand(cmd('dispositions','vm',layout({d1:[1,1],s:[2,2]}),'mj'),GM,f);
  await act(f,GM,'enquetes','e','visibility','commun');
  assert.equal(registryOf(f,'e').zone,'commun');
  assertBoard(f,'vm','mj',{d1:[1,1],s:[2,2]});
  assert.equal(registryOf(f,'vm').desiredZone,'mj');
  assert.equal([...f.data.keys()].some(p=>p.startsWith('enq_commun/data/dispositions/')),false,'aucune fuite de la Vue MJ');
  assert.deepEqual(uniqueKeys(f),[uniquePath('mj','e')]);
  // Les joueurs peuvent désormais créer le tableau du groupe sans collision.
  await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0]})),A,f);
  assert.deepEqual(uniqueKeys(f).sort(),[uniquePath('mj','e'),uniquePath('commun','e')].sort());
  assert.equal(f.data.get('campagne/acces').enqMaintenance,null);
});
test('T-01 §2.5 rows commun leaves/returns + mj stays — scenario B: group board and GM view coexist without enq_unique collision',async()=>{
  const f=fixture();await caseFile(f);
  await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0],d2:[1,1]})),A,f);
  await saveEnqueteCommand(cmd('dispositions','vm',layout({d1:[2,2],s:[3,3]}),'mj'),GM,f);
  const keys=[uniquePath('commun','e'),uniquePath('mj','e')].sort();
  assert.deepEqual(uniqueKeys(f).sort(),keys);
  // commun -> mj : le tableau du groupe est mis à l'abri en mj, son rôle reste commun.
  await act(f,GM,'enquetes','e','visibility','mj');
  assertBoard(f,'dc','mj',{d1:[0,0],d2:[1,1]});
  assert.equal(registryOf(f,'dc').desiredZone,'commun');
  assert.ok(!f.data.has('enq_commun/data/dispositions/dc'));
  assertBoard(f,'vm','mj',{d1:[2,2],s:[3,3]});
  assert.equal(registryOf(f,'vm').desiredZone,'mj');
  assert.deepEqual(uniqueKeys(f).sort(),keys,'clés conservées sur rétrogradation, aucune nouvelle clé');
  // Pendant la mise à l'abri : un joueur ne peut plus l'éditer ; le MJ peut, sans collision avec la Vue MJ.
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dc',layout({}),'mj',revisionOf(f,'dc')),B,f),denied);
  await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0],d2:[1,1],s:[4,4]}),'mj',revisionOf(f,'dc')),GM,f);
  assert.equal(registryOf(f,'dc').zone,'mj');assert.equal(registryOf(f,'dc').desiredZone,'commun');
  assert.deepEqual(uniqueKeys(f).sort(),keys);
  // Une pièce du tableau devient secrète entre-temps.
  await act(f,GM,'documents','d2','visibility','mj');
  // mj -> commun : retour en commun, nettoyé de tout ce qui n'est pas commun et actif.
  const before=revisionOf(f,'dc');
  await act(f,GM,'enquetes','e','visibility','commun');
  assertBoard(f,'dc','commun',{d1:[0,0]});
  assert.equal(registryOf(f,'dc').desiredZone,'commun');
  assert.ok(registryOf(f,'dc').revision>before,'révision incrémentée au retour');
  assert.equal(f.data.get('enq_commun/data/dispositions/dc').revision,registryOf(f,'dc').revision);
  assert.ok(!f.data.has('enq_mj/data/dispositions/dc'));
  assertBoard(f,'vm','mj',{d1:[2,2],s:[3,3]});
  assert.ok(!f.data.has('enq_commun/data/dispositions/vm'));
  assert.deepEqual(uniqueKeys(f).sort(),keys,'clés conservées sur réouverture');
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','dc2',layout({})),A,f),e=>e.code==='already-exists');
  assert.equal(f.data.get('campagne/acces').enqMaintenance,null);
});
test('T-01 §2.5 rows commun/mj with enquete sent back to its author (user:*): no leak, no collision',async()=>{
  const f=fixture();await caseFile(f);
  await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0]})),A,f);
  await saveEnqueteCommand(cmd('dispositions','vm',layout({d1:[1,1],s:[2,2]}),'mj'),GM,f);
  const keys=[uniquePath('commun','e'),uniquePath('mj','e')].sort();
  await act(f,GM,'enquetes','e','visibility','user:gm');
  assert.equal(registryOf(f,'e').zone,'user:gm');
  assertBoard(f,'dc','mj',{d1:[0,0]});
  assert.equal(registryOf(f,'dc').desiredZone,'commun');
  assertBoard(f,'vm','mj',{d1:[1,1],s:[2,2]});
  assert.equal(registryOf(f,'vm').desiredZone,'mj');
  assert.equal([...f.data.keys()].some(p=>p.startsWith('enq_users/')&&p.includes('/dispositions/')),false,'jamais de disposition partagée en user:*');
  assert.ok(!f.data.has('enq_commun/data/dispositions/dc'));
  assert.deepEqual(uniqueKeys(f).sort(),keys);
  // user:* -> commun : le tableau du groupe revient, la Vue MJ reste en mj.
  await act(f,GM,'enquetes','e','visibility','commun');
  assertBoard(f,'dc','commun',{d1:[0,0]});
  assertBoard(f,'vm','mj',{d1:[1,1],s:[2,2]});
  assert.deepEqual(uniqueKeys(f).sort(),keys);
});
test('T-01 §2.5 rows trash: trashing the enquete trashes both shared boards and releases their enq_unique keys',async()=>{
  const f=fixture();await caseFile(f);
  await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0]})),A,f);
  await saveEnqueteCommand(cmd('dispositions','vm',layout({s:[0,0]}),'mj'),GM,f);
  await saveEnqueteCommand(cmd('dispositions','pa',layout({d1:[0,0]}),'user:a'),A,f);
  await act(f,GM,'enquetes','e','trash');
  for(const [id,zone] of [['dc','commun'],['vm','mj']]){
    assert.equal(registryOf(f,id).state,'trash',id);
    assert.ok(!f.data.has(`enq_${zone}/data/dispositions/${id}`),id);
    assert.ok(f.data.has('enq_trash/'+id),id);
  }
  assert.deepEqual(f.data.get('enq_trash/dc').body.frames,FRAMES);
  assert.ok(!f.data.has(uniquePath('commun','e')));assert.ok(!f.data.has(uniquePath('mj','e')));
  assert.ok(f.data.has('enq_commun/data/documents/d1'),'les pièces indépendantes restent');
  assert.equal(f.data.get('enq_users/a/dispositions/pa').enquete,'e','la disposition personnelle n’est pas touchée');
});
test('T-01 §2.3 trashing a shared board releases enq_unique so another board can be created',async()=>{
  const f=fixture();await caseFile(f);
  await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[0,0]})),A,f);
  await act(f,A,'dispositions','dc','trash');
  assert.equal(registryOf(f,'dc').state,'trash');
  assert.ok(f.data.has('enq_trash/dc'));assert.ok(!f.data.has('enq_commun/data/dispositions/dc'));
  assert.ok(!f.data.has(uniquePath('commun','e')),'clé libérée à la mise en corbeille');
  await saveEnqueteCommand(cmd('dispositions','dc2',layout({d2:[0,0]})),B,f);
  assert.equal(registryOf(f,'dc2').zone,'commun');
  assert.ok(f.data.has(uniquePath('commun','e')));
});
test('T-01 §2.3 purging a shared board releases enq_unique and allows recreation without already-exists',async()=>{
  const f=fixture();await caseFile(f);
  await saveEnqueteCommand(cmd('dispositions','vm',layout({d1:[0,0]}),'mj'),GM,f);
  await act(f,GM,'dispositions','vm','trash');
  assert.ok(!f.data.has(uniquePath('mj','e')),'clé libérée à la mise en corbeille');
  // Clé résiduelle (données antérieures au correctif) : la purge doit aussi la supprimer.
  f.data.set(uniquePath('mj','e'),{id:'vm'});
  const purged=await saveEnqueteCommand(cmd('dispositions','vm',{},'mj',f.data.get('enq_trash/vm').revision,'purge'),GM,f);
  assert.equal(purged.status,'purged');
  assert.ok(!f.data.has('enq_trash/vm'));assert.ok(!f.data.has('enq_registry/vm'));
  assert.ok(!f.data.has(uniquePath('mj','e')),'clé libérée à la purge');
  await saveEnqueteCommand({...cmd('dispositions','vm',layout({d2:[0,0]}),'mj'),operationId:'recreate_vm'},GM,f);
  assert.equal(registryOf(f,'vm').revision,1);
  await assert.rejects(saveEnqueteCommand(cmd('dispositions','vm_other',layout({}),'mj'),GM,f),e=>e.code==='already-exists','une seule Vue MJ par enquête');
});
test('T-01 §2.5 row unchanged enquete: hiding, returning or trashing a document/PNJ only removes its key from commun and mj boards',async()=>{
  const f=fixture();await caseFile(f);
  await saveEnqueteCommand(cmd('documents','d3',{titre:'Pièce trois'}),GM,f);
  await saveEnqueteCommand(cmd('documents','da',{titre:'Contribution test'}),A,f);
  f.data.set('pnjs/p',{nom:'Personnage test',visibleJoueurs:true});
  await saveEnqueteCommand(cmd('dispositions','dc',layout({d1:[1,1],d2:[2,2],d3:[3,3],da:[4,4],p:[5,5]})),A,f);
  await saveEnqueteCommand(cmd('dispositions','vm',layout({d1:[1,1],d2:[2,2],da:[4,4],p:[5,5],s:[6,6]}),'mj'),GM,f);
  await saveEnqueteCommand(cmd('dispositions','pa',layout({d1:[1,1],d2:[2,2]}),'user:a'),A,f);
  // 1. Masquer d1 (commun -> mj) : retiré du tableau commun seulement.
  let dcRev=revisionOf(f,'dc');
  await act(f,GM,'documents','d1','visibility','mj');
  assertBoard(f,'dc','commun',{d2:[2,2],d3:[3,3],da:[4,4],p:[5,5]},dcRev+1);
  assertBoard(f,'vm','mj',{d1:[1,1],d2:[2,2],da:[4,4],p:[5,5],s:[6,6]});
  // 2. Corbeille de d2 : retiré des deux.
  dcRev=revisionOf(f,'dc');let vmRev=revisionOf(f,'vm');
  await act(f,GM,'documents','d2','trash');
  assertBoard(f,'dc','commun',{d3:[3,3],da:[4,4],p:[5,5]},dcRev+1);
  assertBoard(f,'vm','mj',{d1:[1,1],da:[4,4],p:[5,5],s:[6,6]},vmRev+1);
  // 3. Renvoi de da à son auteur (user:a) : retiré des deux.
  dcRev=revisionOf(f,'dc');vmRev=revisionOf(f,'vm');
  await act(f,GM,'documents','da','visibility','user:a');
  assert.equal(registryOf(f,'da').zone,'user:a');
  assertBoard(f,'dc','commun',{d3:[3,3],p:[5,5]},dcRev+1);
  assertBoard(f,'vm','mj',{d1:[1,1],p:[5,5],s:[6,6]},vmRev+1);
  // 4. Masquer le PNJ : retiré du tableau commun seulement.
  dcRev=revisionOf(f,'dc');
  const hidePnj=async(command,_request,deps)=>{
    await deps.db.doc('pnjs/'+command.id).set({visibleJoueurs:command.changes.visibleJoueurs},{merge:true});
    await deps.db.doc('content_operations/'+command.operationId).set({response:{id:command.id}});
  };
  await guardPnjVisibility({kind:'pnj',id:'p',operationId:'pnj_hide',baseRevision:1,baseValues:{visibleJoueurs:true},changes:{visibleJoueurs:false}},GM,f,hidePnj);
  assert.equal(f.data.get('pnjs/p').visibleJoueurs,false);
  assertBoard(f,'dc','commun',{d3:[3,3]},dcRev+1);
  assertBoard(f,'vm','mj',{d1:[1,1],p:[5,5],s:[6,6]});
  // Aucune disposition partagée n'a changé de zone ni perdu sa clé ; la personnelle est intacte.
  assert.equal(registryOf(f,'dc').desiredZone,'commun');assert.equal(registryOf(f,'vm').desiredZone,'mj');
  assert.deepEqual(uniqueKeys(f).sort(),[uniquePath('commun','e'),uniquePath('mj','e')].sort());
  assert.deepEqual(f.data.get('enq_users/a/dispositions/pa').positions,{d1:[1,1],d2:[2,2]});
  assert.equal(f.data.get('campagne/acces').enqMaintenance,null);
});
