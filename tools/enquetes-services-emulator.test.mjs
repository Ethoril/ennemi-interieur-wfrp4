import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { legacyDocumentId } from './lib/enquetes-import-model.mjs';

import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp,deleteApp } from 'firebase-admin/app';
import { getFirestore,Timestamp,GeoPoint,FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { saveEnqueteCommand,finalizeEnqueteFile,guardPnjVisibility,maintainEnquetes } from '../functions/src/enquetes/service.mjs';
import { mutatePublicContent,mutateMjContent,trashPublicContent,restorePublicContent } from '../functions/src/contributions/service.mjs';
import { captureEnqueteRecovery,restoreEnqueteRecovery } from './lib/enquetes-recovery.mjs';
let app,f,restoreApp;
const project='demo-enquetes-service',A={auth:{uid:'a',token:{email:'a@example.test',email_verified:true}}},GM={auth:{uid:'gm',token:{email:'ethoril@gmail.com',email_verified:true}}};
const command=(type,id,body,zone='commun',revision=0,action='save')=>({protocol:1,type,id,body,zone,baseRevision:revision,operationId:'op_'+id+'_'+revision+'_'+action,action});
before(async()=>{
  if(!process.env.FIRESTORE_EMULATOR_HOST||!process.env.FIREBASE_STORAGE_EMULATOR_HOST)throw new Error('Émulateurs requis');
  app=initializeApp({projectId:project,storageBucket:project+'.appspot.com'},'enquetes-services');
  f={db:getFirestore(app),bucket:getStorage(app).bucket(),timestamp:()=>FieldValue.serverTimestamp(),arrayUnion:(...v)=>FieldValue.arrayUnion(...v),deleteField:()=>FieldValue.delete()};
  await f.db.doc('campagne/acces').set({enqEnabled:true,bhelgi:['a@example.test'],enqMaintenance:null});
});
after(async()=>{await Promise.all([app,restoreApp].filter(Boolean).map(deleteApp));});
test('real transactions attach files and targeted old image grants disappear with the annotation',async()=>{
  await saveEnqueteCommand(command('documents','document',{titre:'Deux versions'},'commun'),A,f);
  for(const id of ['image1','image2'])await f.bucket.file('staging/a/'+id).save(Buffer.from([255,216,255,1]),{metadata:{contentType:'image/jpeg'}});
  const first=await finalizeEnqueteFile({...A,data:{docId:'document',uploadId:'image1',name:'carte.jpg'}},f);
  assert.equal(first.contentType,'image/jpeg');
  assert.equal((await f.bucket.file(first.path).getMetadata())[0].metadata?.firebaseStorageDownloadTokens,undefined);
  await saveEnqueteCommand(command('documents','document',{titre:'Deux versions',files:[first.id]},'commun',1),A,f);
  const annotation={document:'document',fileId:first.id,version:1,x:.2,y:.4,texte:'Mon repère'};
  await saveEnqueteCommand(command('annotations','annotation',annotation,'user:a'),A,f);
  const next=await finalizeEnqueteFile({...A,data:{docId:'document',uploadId:'image2',name:'carte.jpg',version:2}},f);
  await saveEnqueteCommand(command('documents','document',{titre:'Deux versions',files:[next.id]},'commun',2),A,f);
  let acl=(await f.db.doc('enq_file_access/'+first.id).get()).data();assert.equal(acl.current,false);assert.deepEqual(acl.annotationReaders,['a']);
  await saveEnqueteCommand(command('annotations','annotation',{},'user:a',1,'trash'),A,f);
  acl=(await f.db.doc('enq_file_access/'+first.id).get()).data();assert.deepEqual(acl.annotationReaders,[]);
});
test('legacy PNJ visibility and trash use the same durable access barrier',async()=>{
  const create={kind:'pnj',id:'pnj',action:'create',operationId:'pnjcreate',baseRevision:0,changes:{nom:'Marchand',visibleJoueurs:true}};
  await mutatePublicContent(create,GM,f);
  await saveEnqueteCommand(command('enquetes','affaire',{titre:'Affaire'}),GM,f);
  await saveEnqueteCommand(command('liens','pnjlink',{a:'affaire',b:'pnj'}),GM,f);
  const update={kind:'pnj',id:'pnj',operationId:'pnjhide',baseRevision:1,baseValues:{visibleJoueurs:true},changes:{visibleJoueurs:false}};
  await guardPnjVisibility(update,GM,f,mutateMjContent);
  assert.equal((await f.db.doc('pnjs/pnj').get()).data().visibleJoueurs,false);
  assert.equal((await f.db.doc('enq_registry/pnjlink').get()).data().zone,'mj');
  const publish={...update,operationId:'pnjshow',baseRevision:2,baseValues:{visibleJoueurs:false},changes:{visibleJoueurs:true}};
  await guardPnjVisibility(publish,GM,f,mutateMjContent);
  assert.equal((await f.db.doc('enq_registry/pnjlink').get()).data().zone,'commun');
  const trash={kind:'pnj',id:'pnj',operationId:'pnjtrash',baseRevision:3};
  await guardPnjVisibility(trash,GM,f,trashPublicContent,'trash');
  assert.equal((await f.db.doc('pnjs/pnj').get()).exists,false);
  assert.equal((await f.db.doc('enq_registry/pnjlink').get()).data().state,'trash');
  const restore={...trash,operationId:'pnjrestore',baseRevision:4};
  await guardPnjVisibility(restore,GM,f,restorePublicContent,'restore');
  assert.equal((await f.db.doc('pnjs/pnj').get()).exists,true);
  assert.equal((await f.db.doc('enq_registry/pnjlink').get()).data().state,'trash');
});
test('invalid PNJ revision releases a barrier without publishing or moving dependencies',async()=>{
  const stale={kind:'pnj',id:'pnj',operationId:'pnjstale',baseRevision:0,baseValues:{visibleJoueurs:true},changes:{visibleJoueurs:false}};
  await assert.rejects(guardPnjVisibility(stale,GM,f,mutateMjContent),e=>e.code==='aborted');
  assert.equal((await f.db.doc('campagne/acces').get()).data().enqMaintenance,null);
  assert.equal((await f.db.doc('enq_jobs/pnj_pnjstale').get()).data().status,'failed');
});
test('expired trash purges its data and files after the retention period',async()=>{
  await saveEnqueteCommand(command('documents','expiring',{titre:'À purger'},'user:a'),A,f);
  await saveEnqueteCommand(command('documents','expiring',{},'user:a',1,'trash'),A,f);
  await f.db.doc('enq_trash/expiring').update({expiresAt:1});
  await maintainEnquetes(f);
  assert.equal((await f.db.doc('enq_trash/expiring').get()).exists,false);
  assert.equal((await f.db.doc('enq_registry/expiring').get()).exists,false);
});

test('legacy import is replayable and leaves originals unchanged',async()=>{
  const original={titre:'Archive',description:'Texte conservé',decouvert:true,pnjsLies:['pnj'],type:'Lettre'};
  await f.db.doc('indices/legacy').set(original);
  const directory=await mkdtemp(join(tmpdir(),'enquetes-import-'));
  try{
    const args=['tools/enquetes-import.mjs','--project',project,'--bucket',f.bucket.name,'--apply','--report',join(directory,'report.json')];
    const run=()=>new Promise((resolve,reject)=>execFile(process.execPath,args,{cwd:process.cwd(),env:process.env},(error,stdout)=>error?reject(error):resolve(stdout)));
    await run();const id=legacyDocumentId('legacy'),first=(await f.db.doc('enq_commun/data/documents/'+id).get()).data();
    await run();const second=(await f.db.doc('enq_commun/data/documents/'+id).get()).data();
    assert.deepEqual(second,first);assert.deepEqual((await f.db.doc('indices/legacy').get()).data(),original);
    const report=JSON.parse(await readFile(join(directory,'report.json'),'utf8'));assert.deepEqual(report.existing,['legacy']);assert.deepEqual(report.anomalies,[]);
  }finally{await rm(directory,{recursive:true,force:true});}
});

test('recovery round trip includes absent namespace parents, private notes, job cursors and Storage bytes',async()=>{
  await f.db.doc('enq_users/a/notes/recovery').set({texte:'Confidentiel',revision:7,createdAt:Timestamp.fromMillis(1234)});
  const snapshot=await captureEnqueteRecovery(f);
  assert.ok(snapshot.documents.some(d=>d.path==='enq_users/a/notes/recovery'));
  assert.ok(snapshot.documents.some(d=>d.path.startsWith('enq_jobs/')&&d.path.includes('/items/')));
  const targetProject='demo-enquetes-recovery';
  restoreApp=initializeApp({projectId:targetProject,storageBucket:targetProject+'.appspot.com'},'enquetes-recovery');
  const target={db:getFirestore(restoreApp),bucket:getStorage(restoreApp).bucket(),Timestamp,GeoPoint,project:targetProject};
  const result=await restoreEnqueteRecovery(snapshot,target);assert.equal(result.documents,snapshot.documents.length);
  assert.equal((await target.db.doc('enq_users/a/notes/recovery').get()).data().createdAt.toMillis(),1234);
  const restored=await captureEnqueteRecovery(target);
  assert.deepEqual(restored.documents.sort((a,b)=>a.path.localeCompare(b.path)),snapshot.documents.sort((a,b)=>a.path.localeCompare(b.path)));
  assert.deepEqual(restored.files,snapshot.files);
  await assert.rejects(restoreEnqueteRecovery(snapshot,target),/Destination non vide/);
});

// T-01 : la cascade réelle Firestore respecte la table de décision des dispositions partagées.
const T01_FRAMES=[{id:'f1',title:'Piste',x:10,y:20,width:300,height:200,color:'blood'}];
const t01Unique=(roleZone,enquete)=>'enq_unique/'+createHash('sha256').update(JSON.stringify(['disposition',roleZone,enquete])).digest('hex');
const t01Read=async path=>(await f.db.doc(path).get()).data();
const t01Exists=async path=>(await f.db.doc(path).get()).exists;
const t01Act=async(user,type,id,action,zone)=>{const r=await t01Read('enq_registry/'+id);return saveEnqueteCommand(command(type,id,{},zone??r.zone,r.revision,action),user,f);};
test('T-01 shared dispositions follow the cascade decision table on real Firestore',async()=>{
  await saveEnqueteCommand(command('enquetes','t01e',{titre:'Dossier test'}),GM,f);
  await saveEnqueteCommand(command('documents','t01d1',{titre:'Pièce une'}),GM,f);
  await saveEnqueteCommand(command('documents','t01d2',{titre:'Pièce deux'}),GM,f);
  await saveEnqueteCommand(command('documents','t01s',{titre:'Pièce secrète'},'mj'),GM,f);
  await saveEnqueteCommand(command('dispositions','t01dc',{enquete:'t01e',positions:{t01d1:[0,0],t01d2:[1,1]},frames:T01_FRAMES}),A,f);
  await saveEnqueteCommand(command('dispositions','t01vm',{enquete:'t01e',positions:{t01d1:[2,2],t01s:[3,3]},frames:T01_FRAMES},'mj'),GM,f);
  assert.equal(await t01Exists(t01Unique('commun','t01e')),true);
  assert.equal(await t01Exists(t01Unique('mj','t01e')),true);
  await assert.rejects(saveEnqueteCommand(command('dispositions','t01dc2',{enquete:'t01e',positions:{}}),A,f),e=>e.code==='already-exists');
  // Enquête inchangée, une pièce masquée : seule sa clé disparaît du tableau commun.
  await t01Act(GM,'documents','t01d2','visibility','mj');
  let board=await t01Read('enq_commun/data/dispositions/t01dc'),entry=await t01Read('enq_registry/t01dc');
  assert.deepEqual(board.positions,{t01d1:[0,0]});assert.deepEqual(board.frames,T01_FRAMES);
  assert.equal(entry.zone,'commun');assert.equal(entry.state,'active');assert.equal(entry.revision,2);assert.deepEqual([...entry.refs].sort(),['t01d1','t01e']);
  assert.deepEqual((await t01Read('enq_mj/data/dispositions/t01vm')).positions,{t01d1:[2,2],t01s:[3,3]});
  // commun -> mj : le tableau du groupe est mis à l'abri en mj avec son rôle commun ; la Vue MJ reste en mj.
  await t01Act(GM,'enquetes','t01e','visibility','mj');
  assert.equal(await t01Exists('enq_commun/data/dispositions/t01dc'),false);
  entry=await t01Read('enq_registry/t01dc');assert.equal(entry.zone,'mj');assert.equal(entry.desiredZone,'commun');assert.equal(entry.state,'active');
  assert.deepEqual((await t01Read('enq_mj/data/dispositions/t01dc')).frames,T01_FRAMES);
  assert.equal((await t01Read('enq_registry/t01vm')).zone,'mj');
  // mj -> commun : retour du tableau du groupe, sans collision de clés.
  await t01Act(GM,'enquetes','t01e','visibility','commun');
  board=await t01Read('enq_commun/data/dispositions/t01dc');entry=await t01Read('enq_registry/t01dc');
  assert.equal(entry.zone,'commun');assert.equal(entry.desiredZone,'commun');assert.deepEqual(board.positions,{t01d1:[0,0]});assert.deepEqual(board.frames,T01_FRAMES);
  assert.equal(await t01Exists('enq_mj/data/dispositions/t01dc'),false);
  assert.equal((await t01Read('enq_registry/t01vm')).zone,'mj');assert.equal(await t01Exists('enq_commun/data/dispositions/t01vm'),false);
  assert.equal(await t01Exists(t01Unique('commun','t01e')),true);assert.equal(await t01Exists(t01Unique('mj','t01e')),true);
  // Corbeille de l'enquête : les deux dispositions partent en corbeille et libèrent leurs clés.
  await t01Act(GM,'enquetes','t01e','trash');
  for(const id of ['t01dc','t01vm']){assert.equal((await t01Read('enq_registry/'+id)).state,'trash',id);assert.equal(await t01Exists('enq_trash/'+id),true,id);}
  assert.equal(await t01Exists(t01Unique('commun','t01e')),false);assert.equal(await t01Exists(t01Unique('mj','t01e')),false);
  assert.equal((await t01Read('campagne/acces')).enqMaintenance,null);
});
test('T-01 trash then purge of a shared board releases enq_unique on real Firestore',async()=>{
  await saveEnqueteCommand(command('enquetes','t01p',{titre:'Dossier test purge'}),GM,f);
  await saveEnqueteCommand(command('dispositions','t01pb',{enquete:'t01p',positions:{},frames:T01_FRAMES}),A,f);
  await t01Act(A,'dispositions','t01pb','trash');
  assert.equal(await t01Exists(t01Unique('commun','t01p')),false);
  const trashed=await t01Read('enq_trash/t01pb');
  const purged=await saveEnqueteCommand(command('dispositions','t01pb',{},'commun',trashed.revision,'purge'),GM,f);
  assert.equal(purged.status,'purged');
  assert.equal(await t01Exists('enq_registry/t01pb'),false);assert.equal(await t01Exists(t01Unique('commun','t01p')),false);
  await saveEnqueteCommand({...command('dispositions','t01pb',{enquete:'t01p',positions:{}}),operationId:'t01_recreate'},A,f);
  assert.equal((await t01Read('enq_registry/t01pb')).zone,'commun');
});




