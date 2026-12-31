import { createActionMenu } from './enquetes-menu.js';
import { LIBELLES } from './enquetes-libelles.js';
import { buildLinksIndex, countStates, resumeEnquete, countNouveautes, sorteDe, dossierPieces, dossierPnjs, dossierTimeline, pieceContext, linkedNotes, isUnclassified } from './enquetes-view-model.js';
import { selectEnqueteExport } from './data/enquetes-export.js';
import { recordTitle, buildSearch, fold } from './data/enquetes-domain.js';
import { resolveBoardDisposition, sanitizeBoardPositions, mostRestrictiveZone } from './enquetes-board-model.js';
let mobileSpace={uid:null,section:'enquetes',filter:'',category:'',search:'',scope:''};
// Onglet « Enquêtes » de la barre du bas : le prochain affichage repart de l’accueil (pas du dernier sous-écran).
export function resetMobileEnquetesHome(){mobileSpace={...mobileSpace,section:'enquetes',filter:'',category:'',search:'',scope:''};}
// Accueil Enquêtes (onglet, recherche, filtres) à garder pendant un rechargement automatique de l’app.
export function lireMemoireEnquetes(){return {espace:mobileSpace,contextes:[...mobileContexts]};}
export function remettreMemoireEnquetes(memoire){
  if(typeof memoire?.espace?.uid==='string')mobileSpace={...mobileSpace,...Object.fromEntries(Object.keys(mobileSpace).filter(cle=>typeof memoire.espace[cle]==='string').map(cle=>[cle,memoire.espace[cle]]))};
  if(Array.isArray(memoire?.contextes))for(const paire of memoire.contextes)if(Array.isArray(paire))mobileContexts.set(paire[0],paire[1]);
}
const SESSION_NOTICES=['Réorganisation des accès en cours. Tes notes personnelles restent accessibles.','Accès au groupe retiré. Tes notes personnelles restent consultables et exportables.','Hors connexion : textes en cache et brouillons locaux.'];
const FILE_ACCEPT='image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp,.pdf,.txt,.md';
const mobileTabs=new Map(),mobileContexts=new Map();
const pnjInitials=value=>String(value||'').trim().split(/\s+/u).filter(Boolean).slice(0,2).map(word=>word[0]).join('').toUpperCase()||'?';
const portraitPath=pnj=>pnj.imagePath||pnj.image?.path;

function createPortraitCache(request){
  const entries=new Map();
  function remove(path,entry){
    entries.delete(path);
    entry.targets.clear();
    entry.handle?.release();
  }
  return {
    attach(path,element,show){
      let entry=entries.get(path);
      if(!entry){entry={url:null,handle:null,pending:false,failed:false,targets:new Map()};entries.set(path,entry);}
      entry.targets.set(element,show);
      show(entry.url,entry.failed);
      return ()=>entry.targets.delete(element);
    },
    async load(pnj){
      const path=portraitPath(pnj),entry=entries.get(path);
      if(!entry||entry.pending||entry.handle)return;
      entry.pending=true;
      // Une demande Storage appartient au chemin, même si les éléments affichés changent entre-temps.
      try{
        const handle=await request({id:'pnj:'+pnj.id,path});
        if(entries.get(path)!==entry){handle.release();return;}
        entry.url=handle.url;
        entry.handle=handle;
        entry.failed=false;
      }catch{
        entry.failed=true;
      }finally{
        entry.pending=false;
      }
      if(entries.get(path)===entry)for(const show of entry.targets.values())show(entry.url,entry.failed);
    },
    retain(pnjs){
      const paths=new Set(pnjs.map(portraitPath));
      for(const [path,entry]of entries)if(!paths.has(path))remove(path,entry);
    },
    clear(){for(const [path,entry]of entries)remove(path,entry);}
  };
}

export function createEnqueteWorkspaceView({container,id=null,initialAction=null,loadRuntime=()=>import('./enquetes-runtime.js'),onOpen=()=>{},onOpenPnj=()=>{},onMenuLabelChange=()=>{},layout='desktop'}={}) {
  const d=container.ownerDocument;
  let initialOpened=false,legacyResolved=false,detailSignature='',linksIndex=new Map();
  let client=null,state={authState:'loading',session:null,error:null,records:[],pnjs:[]},mounted=false,token=0,section='enquetes',selected=id,search='',scope='',filter='',category='',editor=null,timer=null,graph=null,handles=[],busy=false,attente=false;
  const node=(tag,text='',className='')=>{const e=d.createElement(tag);e.textContent=text;e.className=className;return e;};
  function icon(kind){
    const svg=d.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','16');svg.setAttribute('height','16');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','2');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    const shape=(tag,attributes)=>{const child=d.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value]of Object.entries(attributes))child.setAttribute(key,value);svg.append(child);};
    if(kind==='search'){shape('circle',{cx:10,cy:10,r:7});shape('path',{d:'m15 15 6 6'});}else{shape('rect',{x:5,y:10,width:14,height:11,rx:2});shape('path',{d:'M8 10V7a4 4 0 0 1 8 0v3'});}return svg;
  }
  const button=(label,action,variant='')=>{const b=node('button',label,'enq-button'+(variant?' enq-button--'+variant:''));b.type='button';b.addEventListener('click',()=>Promise.resolve(action()).catch(showError));return b;};
  let root,toolbar,list,detail,status,searchInput,notebook,panes;
  let mobileSearchOpen=false,listMenu=null;
  let dossierTab='dossier',menus=[],contextDossier=layout==='mobile'?mobileContexts.get(id)||null:null,activeFileId=null,annotationMode=false,notebookOpen=false;
  let annotationRows=new Map(),annotationMarkers=new Map();
  let renderedMobileId,notebookNotes;const sorteFilters=new Map();
  let graphDossierId=null,graphHost=null,graphDialogRef=null,refreshGraphDossier=null,portraitUid;
  const boardViews=new Map();
  const fileCache=new Map(),zoomHandles=new Set();
  const portraitCache=createPortraitCache(file=>client.objectUrl(file)),castPortraits=[];
  const current=()=>state.records.find(r=>r.id===selected)||state.pnjs.find(r=>r.id===selected);
  const all=()=>[...state.records,...state.pnjs];
  const isGm=()=>state.session?.role==='mj';
  const canEdit=r=>r.authorUid===state.session?.uid||isGm()&&!r.zone?.startsWith('user:');
  const showError=error=>{if(mounted)status.textContent=error?.message||'Opération impossible';};
  function destroyGraph(){
    graph?.destroy();
    graph=null;graphDossierId=null;graphHost=null;refreshGraphDossier=null;
    const dialog=graphDialogRef;graphDialogRef=null;
    if(dialog?.open)dialog.close();
    dialog?.remove();
  }
  const release=()=>{menus.splice(0).forEach(menu=>menu.close(false));handles.splice(0).forEach(h=>h.release());castPortraits.splice(0).forEach(detach=>detach());destroyGraph();};
  function resolvePnjPortraitUrl(pnj){
    return layout!=='mobile'&&pnj?.imageUrl?.startsWith('https://')?pnj.imageUrl:null;
  }
  const linkedIds=target=>new Set([target,...(linksIndex.get(target)||[])]);
  function textView(text){
    const box=node('div','','enq-text');let list=null;
    const inline=(host,value)=>{
      const tokens=value.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^\s)]+\))/gu);
      for(const part of tokens){
        const link=part.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/u);
        if(link){const a=node('a',link[1]);a.href=link[2];a.rel='noopener noreferrer';a.target='_blank';host.append(a);}
        else if(part.startsWith('**')&&part.endsWith('**'))host.append(node('strong',part.slice(2,-2)));
        else if(part.startsWith('*')&&part.endsWith('*'))host.append(node('em',part.slice(1,-1)));
        else if(part.startsWith('`')&&part.endsWith('`'))host.append(node('code',part.slice(1,-1)));
        else host.append(d.createTextNode(part));
      }
    };
    for(const line of (text||'').split('\n')){
      const heading=line.match(/^(#{1,3})\s+(.*)$/u),bullet=line.match(/^[-*]\s+(.*)$/u),quote=line.match(/^>\s?(.*)$/u);
      const p=node(heading?'h'+(heading[1].length+1):bullet?'li':quote?'blockquote':'p');
      inline(p,heading?heading[2]:bullet?bullet[1]:quote?quote[1]:line);
      if(bullet){if(!list){list=node('ul');box.append(list);}list.append(p);}else{list=null;box.append(p);}
    }
    return box;
  }
  function restoreFocus(anchor){
    if(anchor&&(anchor.isConnected||root.contains(anchor)||d.contains?.(anchor)))anchor.focus();
    // L'écran a pu être redessiné entre-temps : on revient sur le bouton qui porte le même libellé.
    else if(anchor?.textContent&&Array.from(root.querySelectorAll('button')).find(b=>b.textContent===anchor.textContent))Array.from(root.querySelectorAll('button')).find(b=>b.textContent===anchor.textContent).focus();
    else{const heading=detail.querySelector('h2');heading?.setAttribute('tabindex','-1');heading?.focus();}
  }
  function revealDetail(){
    const heading=detail.querySelector('h2');heading?.setAttribute('tabindex','-1');heading?.focus({preventScroll:true});
    if(layout!=='mobile'&&globalThis.matchMedia?.('(max-width:850px)')?.matches)detail.scrollIntoView?.({behavior:'smooth',block:'start'});
  }
  const searchShortcut=event=>{if(event.key==='/'&&!d.activeElement?.isContentEditable&&!['input','textarea','select'].includes(d.activeElement?.tagName?.toLowerCase())){event.preventDefault();if(!mobileSearchOpen){mobileSearchOpen=true;renderList();}searchInput?.focus();}};
  function build(){
    root=node('section','','enq-workspace enq-workspace--'+layout);toolbar=node('div','','enq-toolbar');status=node('p','','enq-status');status.setAttribute('role','status');
    root.append(toolbar,status);
    panes=node('div','','enq-panes');list=node('div','','enq-list');detail=node('article','','enq-detail');notebook=node('aside','','enq-notebook');notebook.setAttribute('aria-labelledby','enq-notebook-title');if(layout==='desktop')panes.append(list,detail,notebook);root.append(panes);container.replaceChildren(root);
    render();
  }
  function syncMobileScreen(){
    if(layout!=='mobile')return;
    if((selected||editor)&&section!=='trash'){if(panes.firstChild!==detail)panes.replaceChildren(detail);}else if(panes.firstChild!==list)panes.replaceChildren(list);
    const screenId=section==='trash'?'trash':selected||(editor?'editor:'+editor.type+':'+editor.id:'list:'+section);
    if(renderedMobileId!==screenId){container.scrollTop=0;renderedMobileId=screenId;}
  }
  function rememberMobile(){if(layout==='mobile'&&!selected&&state.session)mobileSpace={uid:state.session?.uid,section,filter,category,search,scope};}
  function render(){
    if(!mounted)return;
    syncMobileScreen();rememberMobile();
    toolbar.replaceChildren();
    if(!state.session){
      detailSignature='';release();notebook.replaceChildren();
      if(state.authState==='loading'){
        const msg='Vérification de la session…';
        list.replaceChildren(node('p',msg));detail.replaceChildren(node('p',msg));return;
      }
      if(state.authState==='error'){
        const denied=state.error?.code?.includes('permission-denied');
        const msg=denied?(state.error.message||'Ce compte n’a pas accès à cette campagne.'):'Impossible de vérifier la session Enquêtes. Réessayez dans un instant.';
        if(!denied&&client?.retry)toolbar.append(button('Réessayer',()=>client.retry()));
        if(client?.signOut)toolbar.append(button('Déconnexion',()=>client.signOut(),'quiet'));
        list.replaceChildren(node('p',msg));detail.replaceChildren(node('p',msg));return;
      }
      toolbar.append(button('Se connecter avec Google',async()=>{attente=true;try{await client?.signIn();}finally{attente=false;}}));
      list.replaceChildren(node('p','Connecte-toi pour retrouver les documents du groupe et tes notes.'));detail.replaceChildren(node('p','Connecte-toi pour retrouver les documents du groupe et tes notes.'));return;
    }
    if(!state.session.active){status.textContent='Le nouvel espace sera disponible après sa mise en service.';detailSignature='';release();list.replaceChildren();detail.replaceChildren(node('p',status.textContent));notebook.replaceChildren();return;}
    if(state.session.maintenance){status.textContent='Réorganisation des accès en cours. Tes notes personnelles restent accessibles.';}
    else if(state.session.role==='ancien'){status.textContent='Accès au groupe retiré. Tes notes personnelles restent consultables et exportables.';section='notes';}
    else if(state.session.offline){status.textContent='Hors connexion : textes en cache et brouillons locaux.';}
    else if((!editor&&!busy)||SESSION_NOTICES.includes(status.textContent))status.textContent='';
    const focused=d.activeElement,keepQuickFocus=notebook.contains(focused)&&focused?.tagName?.toLowerCase()==='textarea',selection=keepQuickFocus?[focused.selectionStart,focused.selectionEnd]:null;
    renderList();renderNotebook();
    const r=current(),dossier=r?.type==='enquetes'?r:null;
    portraitCache.retain(dossier?dossierPnjs(dossier,state.records,state.pnjs).map(({pnj})=>pnj):state.pnjs);
    if(!editor){
      const signature=JSON.stringify([!r&&state.loading,selected,section,state.session.uid,state.session.role,state.session.maintenance,state.dataEpoch,state.records.map(({fromCache,...record})=>record),state.pnjs]);
      if(signature!==detailSignature){
        detailSignature=signature;
        if(dossier&&section!=='trash'&&selected===graphDossierId&&dossierTab==='graph'){
          const resolved=resolveBoardDisposition({enquete:dossier,session:state.session,records:state.records,preferredKey:boardViews.get(dossier.id)||null});
          graph?.update({enquete:dossier,records:state.records,pnjs:state.pnjs,linksIndex,dispositionOptions:resolved.options,disposition:resolved.active?.key||undefined});
          refreshGraphDossier?.(dossier);
        }else renderDetail();
      }
    }
    if(keepQuickFocus&&root.contains(focused)){focused.focus({preventScroll:true});focused.setSelectionRange?.(...selection);}
  }
  function switchSpace(value){
    if(editor&&!globalThis.confirm('Conserver le brouillon et quitter l’éditeur ?'))return;
    section=value;filter='';category='';scope='';selected=null;contextDossier=null;if(layout==='mobile')mobileContexts.clear();detailSignature='';closeEditor();
  }
  function tabs(choices,value,change,label){
    const bar=node('div','','enq-tabs'),key=label==='État des enquêtes'?'state':label==='Espace de recherche'?'space':label==='Vue de l’enquête'?'dossier':'content';bar.setAttribute('role','tablist');bar.setAttribute('aria-label',label);
    const activate=i=>{change(choices[i][0]);const fresh=Array.from(root.querySelectorAll('.enq-tabs')).find(v=>v.getAttribute('aria-label')===label);fresh?.querySelectorAll('button')[i]?.focus();};
    const buttons=choices.map(([valueKey,text],i)=>{const buttonRef=button(text,()=>activate(i),'quiet');buttonRef.id='enq-'+key+'-tab-'+valueKey;buttonRef.setAttribute('role','tab');buttonRef.setAttribute('aria-controls','enq-'+key+'-panel');buttonRef.setAttribute('aria-selected',String(valueKey===value));buttonRef.setAttribute('aria-current',String(valueKey===value));buttonRef.tabIndex=valueKey===value?0:-1;return buttonRef;});
    buttons.forEach((buttonRef,i)=>buttonRef.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();activate(event.key==='Home'?0:event.key==='End'?buttons.length-1:(i+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length);}}));bar.append(...buttons);return bar;
  }
  function quickTargets(){
    const r=current(),allowed=new Set(all().filter(v=>['enquetes','documents','pnjs'].includes(v.type)).map(v=>v.id));
    const ids=r?.type==='notes'?[...(linksIndex.get(r.id)||[])]:r?[r.id]:[];
    if(r?.type==='documents'&&contextDossier)ids.push(contextDossier);return [...new Set(ids)].filter(id=>allowed.has(id));
  }
  async function saveNote({id,uid,body,baseRevision,operationId}){
    return client.save({type:'notes',id,zone:'user:'+uid,body,baseRevision,operationId});
  }
  // Demande de David (12/12/2026, option 1) : une note passe de « moi seul » à « tout le groupe » et inversement.
  // Le serveur ne change pas la visibilité d'une note : on crée l'autre version (texte et liens repris),
  // puis l'ancienne part à la corbeille (l'auteur peut l'y reprendre).
  const canMoveToGroup=r=>r?.type==='notes'&&state.session?.role!=='ancien';
  const canKeepForMe=r=>sorteDe(r)==='note'&&r.zone==='commun'&&r.authorUid===state.session?.uid;
  async function moveNote(r,toGroup){
    if(busy||!client||!state.session||!(toGroup?canMoveToGroup(r):canKeepForMe(r)))return;
    if(!globalThis.confirm(toGroup?'Montrer cette note au groupe ? Les autres joueurs la verront tout de suite.':'Garder cette note pour toi seul ? Les autres joueurs ont pu la lire avant ; elle quittera leur vue.'))return;
    const uid=state.session.uid,id=client.newId(),allowed=new Set(all().filter(v=>['enquetes','documents','pnjs'].includes(v.type)).map(v=>v.id));
    // Ce qui est relié : liens (avec leur rôle) et, pour une note de groupe, relations entre documents.
    const ROLE_OF={Appuie:'Confirme',Contredit:'Contredit'},NATURE_OF={Confirme:'Appuie',Contredit:'Contredit'};
    const targets=new Map();
    for(const l of state.records.filter(v=>v.type==='liens'&&(v.a===r.id||v.b===r.id)))targets.set(l.a===r.id?l.b:l.a,l.role||'');
    for(const v of state.records.filter(v=>v.type==='relations'&&(v.a===r.id||v.b===r.id)))targets.set(v.a===r.id?v.b:v.a,ROLE_OF[v.nature]||'');
    busy=true;status.textContent='Opération en cours…';let created=false;
    try{
      const body={titre:r.titre||'',texte:r.texte||'',etiquettes:r.etiquettes||[]};
      if(toGroup)await client.save({type:'documents',id,zone:'commun',baseRevision:0,operationId:client.newId(),body:{...body,description:'',categorie:'Autre',origine:'contribution',files:[]}});
      else await saveNote({id,uid,body,baseRevision:0,operationId:client.newId()});
      created=true;
      for(const [target,role]of targets){
        if(!allowed.has(target)||state.session?.uid!==uid)continue;const t=all().find(v=>v.id===target);
        // Le serveur refuse un lien entre deux documents : la note de groupe (un document) passe par une relation.
        if(!toGroup)await addLink(id,target,'user:'+uid,role);
        else if(t?.type==='documents')await client.save({type:'relations',id:client.newId(),zone:mostRestrictiveZone(['commun',t.zone]),body:{a:id,b:target,nature:NATURE_OF[role]||'Complète',texte:''}});
        else await addLink(id,target,mostRestrictiveZone(['commun',t?.zone]),role);
      }
      if(state.session?.uid!==uid)throw new Error('Session changée');
      await client.action(r,'trash');busy=false;
      openObject({id,type:toGroup?'documents':'notes'});status.textContent=toGroup?'Note montrée au groupe.':'Note gardée pour toi seul.';
    }catch(error){
      busy=false;
      showError(created?new Error('La nouvelle version est créée, mais le déplacement n’est pas allé au bout ('+error.message+'). Vérifie ses liens et mets l’ancienne version à la corbeille toi-même.'):error);render();
    }
  }
  function renderNotebook(){
    if(!state.session||!client){notebook.replaceChildren();return;}
    // R-4 : la colonne « Mes notes » liste ; on écrit par « ＋ Ajouter » (un seul chemin d'écriture).
    notebook.replaceChildren(node('h2','Mes notes','enq-section-title'));notebook.firstChild.id='enq-notebook-title';
    notebook.firstChild.prepend(icon('lock'));notebookNotes=node('div','','enq-notebook-notes');notebook.append(node('small','Moi seul'),notebookNotes);
    for(const note of [...linkedNotes(current(),state.records,linksIndex)].reverse()){
      const row=node('article','','enq-notebook-note');row.append(button(recordTitle(note),()=>openObject(note),'quiet'));
      const excerpt=textView(note.texte);excerpt.className+=' enq-note-excerpt';row.append(excerpt,button('Lire la suite',()=>openObject(note),'quiet'));
      const date=note.updatedAt?.seconds?new Date(note.updatedAt.seconds*1000).toLocaleDateString('fr'):'';if(date)row.append(node('small',date));
      const lien=state.records.find(l=>l.type==='liens'&&(l.a===note.id&&l.b===current()?.id||l.b===note.id&&l.a===current()?.id));if(lien&&canEdit(lien))row.append(actionMenu('Actions du lien de cette note',[{label:'Retirer le lien',variant:'danger',action:()=>performAction(lien,'trash')}]).element);notebookNotes.append(row);
    }
    const suggestions=state.records.filter(r=>r.type==='notes'&&isUnclassified(r,state.records)).slice(0,3);
    if(suggestions.length){notebookNotes.append(node('h3','Non classées'));for(const note of suggestions){const row=node('article','','enq-notebook-note');row.append(button(recordTitle(note),()=>openObject(note),'quiet'));if(['enquetes','documents','pnjs'].includes(current()?.type))row.append(button('Relier à '+(current().type==='documents'?'ce document':'cette enquête'),()=>addLink(note.id,current().id,'user:'+state.session.uid),'quiet'));notebookNotes.append(row);}}
    notebookNotes.append(node('p','Notes « moi seul » privées dans l’application. L’administrateur de l’infrastructure Firebase conserve un accès technique.','enq-privacy'));
  }
  // R-4 : un seul compositeur de note (maquette, écran 4). « Tout le groupe » (par défaut) = document commun
  // d'origine contribution ; « Moi seul » = note privée (notes, user:<uid>). Brouillon gardé sur l'appareil,
  // repris par contexte ; hors connexion, rien ne part et le brouillon reste.
  function openNoteComposer({enquete=null,targets=null,visibilite='groupe',onPlaced=()=>{}}={}){
    if(!state.session||!client)return;
    const uid=state.session.uid,anchor=d.activeElement,contextKey=enquete?.id||current()?.id||'unclassified';
    const allowed=new Set(all().filter(v=>['enquetes','documents','pnjs'].includes(v.type)).map(v=>v.id));
    const resumed=client.listDrafts(uid).find(v=>v.quick&&v.quickContext===contextKey);
    let id=resumed?.id||client.newId(),revision=resumed?.baseRevision||0,operationId=resumed?.operationId||client.newId(),pending=resumed?.pending||null;
    const canShare=state.session.role!=='ancien';// Un contexte privé (« Mes notes », vue perso) l'emporte sur le brouillon ; un ancien brouillon sans audience suit sa zone.
    let audience=!canShare||visibilite==='moi'?'moi':(resumed?.audience||(resumed?.zone?.startsWith('user:')?'moi':'groupe'));
    const chosen=new Set((resumed?.links||targets||(enquete?[enquete.id]:quickTargets())).filter(v=>allowed.has(v)));
    const dialog=node('dialog','','enq-note-composer'),form=node('form','','enq-note-composer-form'),heading=node('h2','Nouvelle note');heading.id='enq-note-composer-title';dialog.setAttribute('aria-labelledby',heading.id);
    const top=node('div','','enq-sheet-top');top.append(button('Annuler',()=>dialog.close(),'quiet'),heading);
    const label=node('label','Ce que tu veux retenir','enq-field-label'),text=node('textarea');text.id='enq-note-text';label.htmlFor=text.id;text.rows=4;text.placeholder='Une idée, un nom entendu, un soupçon…';text.value=resumed?.body?.texte||'';
    const who=node('fieldset','','enq-audience');who.setAttribute('role','radiogroup');who.append(node('legend','Qui peut la lire ?'));
    const submit=node('button','','enq-button enq-button--primary');submit.type='submit';
    const message=node('p','Gardée sur cet appareil, même sans réseau.','enq-save-status');message.setAttribute('role','status');
    const persist=()=>client.saveDraft(uid,id,{type:'notes',body:{titre:'',texte:text.value,etiquettes:[]},zone:audience==='groupe'?'commun':'user:'+uid,audience,baseRevision:revision,operationId,pending,quick:true,quickContext:contextKey,links:[...chosen],context:chosen.size?{id:[...chosen][0],type:all().find(r=>r.id===[...chosen][0])?.type}:null});
    const choices=[];
    const sync=()=>{for(const [b,value]of choices)b.setAttribute('aria-checked',String(audience===value));submit.textContent=audience==='groupe'?'Enregistrer et montrer au groupe':'Enregistrer pour moi seul';};
    for(const [value,title,help]of [['groupe','Tout le groupe','Les autres joueurs la voient tout de suite.'],['moi','Moi seul','Les autres joueurs ne la voient pas. Tu pourras la montrer plus tard.']]){
      const b=button('',()=>{audience=value;sync();persist();},'quiet');b.className+=' enq-audience-choice';b.setAttribute('role','radio');b.setAttribute('aria-label',title);b.append(node('strong',title),node('small',help));
      if(value==='groupe'&&!canShare)b.disabled=true;choices.push([b,value]);who.append(b);
    }
    const about=node('div','','enq-note-about'),chips=node('div','','enq-chips');about.append(node('h3','Elle parle de'),chips);
    const drawChips=()=>{chips.replaceChildren();for(const target of chosen){const t=all().find(v=>v.id===target);if(!t)continue;const name=t.nom||recordTitle(t),chip=button('✓ '+name,()=>{chosen.delete(target);drawChips();persist();},'quiet');chip.setAttribute('aria-pressed','true');chip.setAttribute('aria-label','Retirer « '+name+' »');chips.append(chip);}
      chips.append(button('＋ Une personne ou un document',()=>selectLinkedTarget(t=>{chosen.add(t.id);drawChips();persist();}),'quiet'));};
    text.addEventListener('input',()=>{message.textContent=persist()?'Gardée sur cet appareil, même sans réseau.':'Brouillon local indisponible ; garde cette fenêtre ouverte.';});
    sync();drawChips();form.append(top,label,text,who,about,message,submit);dialog.append(form);
    const save=async()=>{
      if(busy||!text.value.trim()||state.session?.uid!==uid)return;
      const local=persist();
      if(state.session.offline||globalThis.navigator.onLine===false){message.textContent=local?'Hors connexion : note gardée sur cet appareil. Elle partira avec « Reprendre le brouillon » quand le réseau reviendra.':'Hors connexion : brouillon local indisponible ; garde cette fenêtre ouverte.';return;}
      const shared=audience==='groupe',sent=text.value;busy=true;
      try{
        pending||={body:{titre:'',texte:sent,etiquettes:[]},baseRevision:revision,operationId,zone:shared?'commun':'user:'+uid};persist();
        const result=shared?await client.save({type:'documents',id,zone:'commun',baseRevision:pending.baseRevision,operationId:pending.operationId,body:{titre:'',description:'',texte:pending.body.texte,etiquettes:[],categorie:'Autre',origine:'contribution',files:[]}})
          :await saveNote({id,uid,...pending});
        revision=result.revision;pending=null;operationId=client.newId();persist();
        for(const target of chosen){if(state.session?.uid!==uid)break;const t=all().find(v=>v.id===target);// Le serveur refuse un lien entre deux documents : relation « Complète ».
          if(shared&&t?.type==='documents')await client.save({type:'relations',id:client.newId(),zone:mostRestrictiveZone(['commun',t.zone]),body:{a:id,b:target,nature:'Complète',texte:''}});else await addLink(id,target,shared?mostRestrictiveZone(['commun',t?.zone]):'user:'+uid);}
        busy=false;
        if(text.value!==sent){message.textContent='Enregistrée ; ton texte plus récent reste en brouillon.';if(mounted)status.textContent=message.textContent;return;}
        client.removeDraft(uid,id);dialog.close();onPlaced(id);
        if(mounted&&state.session?.uid===uid){render();status.textContent=shared?'Note montrée au groupe.':'Note enregistrée pour toi seul.';}
      }catch(error){busy=false;const saved=persist();message.textContent='Échec : '+error.message+(saved?' — ton brouillon est conservé.':' — brouillon local indisponible ; garde cette fenêtre ouverte.');if(mounted)status.textContent=message.textContent;}
    };
    form.addEventListener('submit',event=>{event.preventDefault();save();});text.addEventListener('keydown',event=>{if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();save();}});
    dialog.addEventListener('close',()=>{dialog.remove();restoreFocus(anchor);},{once:true});root.append(dialog);dialog.showModal();text.focus();
  }
  // Copie d'une note vers le groupe : document commun (origine contribution) rattaché à l'enquête choisie ; la note reste privée.
  function openShareNote(note,body=note){
    if(!state.session||!client)return;
    const label='Partager une copie au groupe',anchor=d.activeElement,dialog=node('dialog'),select=node('select'),message=node('p','','enq-save-status');
    dialog.setAttribute('aria-label',label);select.setAttribute('aria-label','Enquête de rattachement');message.setAttribute('role','status');
    const enquetes=all().filter(r=>r.type==='enquetes'&&r.zone==='commun');
    const none=node('option','Aucune enquête');none.value='';select.append(none);
    for(const enquete of enquetes){const option=node('option',recordTitle(enquete));option.value=enquete.id;select.append(option);}
    const linked=enquetes.find(e=>state.records.some(l=>l.type==='liens'&&(l.a===note.id&&l.b===e.id||l.b===note.id&&l.a===e.id)));
    select.value=linked?.id||(current()?.type==='enquetes'&&current().zone==='commun'?current().id:'');
    let busy=false;
    const share=async()=>{
      if(busy)return;busy=true;message.textContent='Partage…';
      try{
        const id=client.newId(),enquete=enquetes.find(e=>e.id===select.value);
        await client.save({type:'documents',id,zone:'commun',baseRevision:0,operationId:client.newId(),body:{titre:body.titre||'',description:'',texte:body.texte||'',etiquettes:[...(body.etiquettes||[])],categorie:'Autre',origine:'contribution',files:[]}});
        if(enquete)await addLink(id,enquete.id,'commun');
        dialog.close();if(mounted)status.textContent='Copie montrée au groupe'+(enquete?' dans « '+recordTitle(enquete)+' ».':'.');
      }catch(error){busy=false;message.textContent='Échec : '+error.message;}
    };
    const field=node('label','Rattacher la copie à l’enquête');field.append(select);
    dialog.append(node('h2',label),node('p','Le groupe verra une copie de cette note ; ta note reste privée.'),field,message,button('Partager',share,'primary'),button('Annuler',()=>dialog.close()));
    dialog.addEventListener('close',()=>{dialog.remove();restoreFocus(anchor);},{once:true});root.append(dialog);dialog.showModal();select.focus();
  }
  function selectLinkedTarget(onSelect){
    const anchor=d.activeElement,dialog=node('dialog'),select=node('select');dialog.setAttribute('aria-label','Élément à relier');select.setAttribute('aria-label','Élément à relier');
    for(const target of all().filter(r=>['enquetes','documents','pnjs'].includes(r.type))){const option=node('option',target.nom||recordTitle(target));option.value=target.id;select.append(option);}
    dialog.append(select,button('Relier',()=>{const target=all().find(r=>r.id===select.value);if(target)onSelect(target);dialog.close();},'primary'),button('Annuler',()=>dialog.close()));dialog.addEventListener('close',()=>{dialog.remove();restoreFocus(anchor);},{once:true});root.append(dialog);dialog.showModal();
  }
  const seenKey=id=>'wfrp-enq-vu:'+state.session?.uid+':'+id;
  function readSeen(id){try{const v=globalThis.localStorage?.getItem(seenKey(id));return v==null?null:Number(v);}catch{return null;}}
  function markSeen(id){try{globalThis.localStorage?.setItem(seenKey(id),String(Date.now()));}catch{/* stockage local indisponible */}}
  function renderList(){
    rememberMobile();
    if(search)mobileSearchOpen=true;
    const focused=searchInput&&d.activeElement===searchInput,selection=focused?[searchInput.selectionStart,searchInput.selectionEnd]:null;
    list.replaceChildren();
    // R-2 : une seule barre de titre ; tout le reste (chercher, documents, corbeille, export) dans un seul ⋯.
    const heading=node('div','','enq-list-heading');
    if(section!=='enquetes'&&state.session.role!=='ancien')heading.append(button('‹ Enquêtes',()=>switchSpace('enquetes'),'quiet'));
    heading.append(node('h2',{notes:'Mes notes',documents:'Tous les documents',trash:'Corbeille'}[section]||'Enquêtes'));
    listMenu?.close(false);listMenu=createActionMenu({documentRef:d,label:'Plus d’actions',items:[
      {label:mobileSearchOpen?'Fermer la recherche':'Chercher',action:()=>{mobileSearchOpen=!mobileSearchOpen;if(!mobileSearchOpen)search='';renderList();if(mobileSearchOpen)searchInput?.focus();}},
      {label:'Tous les documents',hidden:section==='documents',action:()=>switchSpace('documents')},
      {label:'Nouvelle enquête',hidden:!isGm(),action:()=>openEditor(null,'enquetes')},
      {label:'Corbeille',hidden:section==='trash',action:()=>switchSpace('trash')},
      {label:'Exporter',action:()=>exportSpace().catch(showError)},
      {label:'Se déconnecter',action:()=>client.signOut()}]});
    heading.append(listMenu.element);list.append(heading);
    if(section==='trash'){renderTrash();return;}
    if(section==='enquetes')list.append(node('p','Ce que le groupe a découvert','enq-list-intro'));
    if(section==='enquetes'&&isGm())list.append(button('＋ Nouvelle enquête',()=>openEditor(null,'enquetes'),(layout==='mobile'?'primary':'quiet')+' enq-new-enquete'));
    const controls=node('div','','enq-filters');
    const searchLabel=node('label','Rechercher','visually-hidden');searchLabel.htmlFor='enq-search';controls.append(searchLabel);
    searchInput=node('input');searchInput.id='enq-search';searchInput.type='search';searchInput.placeholder='Document, personne, note…';searchInput.value=search;searchInput.setAttribute('aria-label','Rechercher');
    searchInput.addEventListener('input',e=>{search=e.target.value;rememberMobile();renderResults();});const searchBox=node('div','','enq-search-box');searchBox.append(icon('search'),searchInput);searchBox.hidden=!mobileSearchOpen;controls.append(searchBox);
    if(section==='enquetes'){
      const states=countStates(state.records),done=states.Résolue+states.archive,running=states.Ouverte+states['En pause'];
      controls.append(tabs([['','En cours · '+running],['finies','Terminées · '+done]],filter==='finies'?'finies':'',value=>{filter=value;rememberMobile();renderList();},'État des enquêtes'));
    }else{
      const chips=node('div','','enq-chips');
      const choices=section==='documents'?[['piece','Donnés par le MJ'],['contribution','Ajoutés par les joueurs'],['personnel','Moi seul'],...isGm()?[['mj','Secret MJ']]:[]]:[['','Toutes'],['non-classees','Non classées']];
      for(const [value,label]of choices){const b=button(label,()=>{filter=filter===value?'':value;renderList();},'quiet');b.setAttribute('aria-pressed',String(value===filter));chips.append(b);}
      controls.append(chips);
      const add=section==='notes'?button('Écrire une note',()=>openNoteComposer({targets:[],visibilite:'moi'}),layout==='mobile'?'primary':'quiet'):button('Ajouter un document',()=>openEditor(null,'documents'),layout==='mobile'?'primary':'quiet');controls.append(add);
    }
    const results=node('ul','','enq-results');const panel=node('div');panel.id=section==='enquetes'?'enq-state-panel':'enq-space-panel';panel.setAttribute('role','tabpanel');if(section==='enquetes')panel.setAttribute('aria-labelledby','enq-state-tab-'+(filter==='finies'?'finies':''));panel.append(results);list.append(controls,panel);renderResults();
    if(section==='enquetes'){
      const mine=node('div','','enq-card enq-card--perso'),count=state.records.filter(r=>r.type==='notes').length;
      mine.append(button('Mes notes',()=>switchSpace('notes'),layout==='mobile'||!current()?'primary':''),// Plein sur l'accueil ; sur ordinateur, une enquête ouverte garde son seul bouton principal.
        node('p','Toi seul les vois.'),node('small',count+(count>1?' notes':' note')));
      list.append(mine,node('p','Touche une enquête pour voir tout ce que le groupe a trouvé.','enq-list-hint'));
    }
    const footer=node('footer','','enq-rail-footer');
    const drafts=client?.listDrafts?.(state.session.uid)||[];
    for(const draft of drafts.filter(v=>v.type===section))footer.append(button('Reprendre le brouillon : '+(draft.body?.titre||'Sans titre'),()=>openEditor(state.records.find(r=>r.id===draft.id)||null,draft.type,null,{},draft.id),'quiet'));
    if(footer.children.length)list.append(footer);
    if(focused&&searchInput){searchInput.focus();if(selection&&selection[0]!==null)searchInput.setSelectionRange(...selection);}
  }
  function renderResults(){
    const results=list.querySelector('.enq-results');if(!results)return;results.replaceChildren();
    let source=state.records.filter(r=>r.type===section);
    if(section==='enquetes')source=source.filter(r=>filter==='finies'?r.archive||r.etat==='Résolue':!r.archive&&r.etat!=='Résolue');
    if(filter&&section!=='enquetes'){
      if(filter==='personnel')source=source.filter(r=>r.zone.startsWith('user:'));
      else if(filter==='mj')source=source.filter(r=>r.zone==='mj');
      else if(filter==='non-classees')source=source.filter(r=>!state.records.some(l=>l.type==='liens'&&(l.a===r.id||l.b===r.id)));
      else if(section!=='notes')source=source.filter(r=>[r.origine,r.categorie,r.etat].includes(filter));
    }
    if(category&&section==='documents')source=source.filter(r=>r.categorie===category);
    const matched=buildSearch(source,search,scope?linkedIds(scope):null);
    // A visible linked PNJ is also a searchable entry point.
    for(const r of source){
      if(matched.includes(r)||scope&&!linkedIds(scope).has(r.id))continue;
      const pnjIds=linkedIds(r.id),names=state.pnjs.filter(p=>pnjIds.has(p.id)).map(p=>p.nom).join(' ');
      if(search&&fold(names).includes(fold(search)))matched.push(r);
    }
    matched.sort((a,b)=>recordTitle(a).localeCompare(recordTitle(b),'fr'));
    if(!matched.length)results.append(node('p',state.loading&&!search?'Chargement…':'Aucun résultat. Ajoute un document, une note ou change les filtres.'));
    for(const r of matched){
      const card=node('li','','enq-card');const open=button(recordTitle(r),()=>{if(editor&&!globalThis.confirm('Conserver le brouillon et quitter l’éditeur ?'))return;openObject(r,true);});open.setAttribute('aria-current',String(selected===r.id));
      if(r.type==='enquetes'){const summary=resumeEnquete(r,state.records,state.pnjs,linksIndex),plural=(n,w)=>n+' '+w+(n>1?'s':''),fresh=countNouveautes(r,state.records,linksIndex,readSeen(r.id));card.append(open);if(fresh)card.append(node('span',plural(fresh,'nouveauté'),'enq-badge enq-badge--new'));if(r.question)card.append(node('p','« '+r.question+' »','enq-card-question'));card.append(node('small',[plural(summary.documents,'document'),plural(summary.notes,'note'),summary.personnes+(summary.personnes>1?' personnes':' personne')].join(' · ')));open.append(node('span','','enq-state-dot enq-state-dot--'+({'Ouverte':'open','En pause':'paused','Résolue':'solved'}[r.etat]||'open')));}
      else card.append(open,node('small',r.type==='documents'?(r.origine==='piece'?'Donné par le MJ':'Ajouté par un joueur')+' · '+r.categorie:'Moi seul'));
      if(r.zone==='mj')card.append(node('span','Secret MJ','enq-badge'));else if(r.zone.startsWith('user:')&&r.type!=='notes')card.append(node('span','Moi seul','enq-badge'));
      if(search)card.append(node('p',(r.texte||r.description||'').slice(0,180)));
      results.append(card);
    }
  }
  function openObject(r,fromRail=false){
    if(r.type==='pnjs'){onOpenPnj(r.id);return;}
    if(fromRail){contextDossier=null;mobileContexts.delete(r.id);}else if(current()?.type==='enquetes'&&r.type==='documents')contextDossier=current().id;
    if(layout==='mobile'){if(contextDossier&&r.type==='documents')mobileContexts.set(r.id,contextDossier);container.scrollTop=0;onOpen(r.id);return;}
    activeFileId=null;annotationMode=false;notebookOpen=false;dossierTab='dossier';
    closeEditor();selected=r.id;section=['documents','enquetes','notes'].includes(r.type)?r.type:section;render();revealDetail();onOpen(r.id);
  }
  async function renderDetail(){
    if(section==='trash'){release();detail.replaceChildren();return;}
    const scrollTop=container.scrollTop,renderedId=selected,viewToken=++token;let restored=false;const restoreScroll=()=>{if(restored)return;restored=true;if(layout==='mobile'&&mounted&&viewToken===token&&selected===renderedId)container.scrollTop=scrollTop;};
    try{release();detail.replaceChildren();annotationRows=new Map();annotationMarkers=new Map();
    root.className='enq-workspace enq-workspace--'+layout+(current()?.type==='documents'?' enq-workspace--piece':'')+(notebookOpen?' enq-workspace--notebook-open':'');
    const r=current();
    if(section==='trash'){return;}
    if(!r&&selected&&state.loading){detail.append(node('p','Chargement…'));return;}
    if(!r){detail.append(node('h2','Choisis une enquête ou un document'),node('p','Un document peut servir à plusieurs enquêtes. Tes notes « moi seul » ne sont visibles que par toi.'));return;}
    if(r.type==='pnjs'){detail.append(node('h2',r.nom),button('Ajouter une note',()=>openEditor(null,'notes',r)),button('Ajouter un document lié',()=>openEditor(null,'documents',r)));renderLinks(r);return;}
    if(r.type==='enquetes'){renderDossier(r,viewToken);return;}
    if(r.type==='documents'){// Restore the reading position once the synchronous sheet exists, before file loading.
      const loading=renderPiece(r,viewToken);restoreScroll();await loading;return;}
    detail.append(node('h2',recordTitle(r)),textView(r.texte||''));
    if(canMoveToGroup(r))detail.append(button('Montrer au groupe',()=>moveNote(r,true)));
    renderLinks(r);detail.append(button('＋ Ajouter',()=>openAddSheet(r),'primary'));if(layout==='desktop')detail.append(actionMenu('Actions de la note',objectActions(r,viewToken)).element);
    }finally{restoreScroll();}
  }
  async function renderPiece(r,viewToken){
    const dossier=state.records.find(v=>v.id===contextDossier&&v.type==='enquetes'),context=pieceContext(r.id,dossier,state.records,linksIndex);
    const breadcrumb=node('nav','','enq-breadcrumb');breadcrumb.setAttribute('aria-label','Contexte du document');
    if(context){breadcrumb.append(button('‹ '+recordTitle(dossier),()=>openObject(dossier),'quiet'),node('span','Document n° '+context.numero+' sur '+context.total));for(const [id,label]of [[context.precedent,'Document précédent'],[context.suivant,'Document suivant']])if(id){const b=button(label,()=>openObject(state.records.find(v=>v.id===id)),'quiet');b.setAttribute('aria-label',label);breadcrumb.append(b);}}
    else if(layout!=='mobile')breadcrumb.append(button('Retour aux documents',()=>switchSpace('documents'),'quiet'));
    if(layout==='desktop')breadcrumb.append(button('Mes notes',()=>{notebookOpen=!notebookOpen;renderDetail();},'quiet'));if(layout==='mobile'){breadcrumb.replaceChildren();if(context)breadcrumb.append(node('span','DOCUMENT '+context.numero+' / '+context.total));}detail.append(breadcrumb);
    const panes=node('div','','enq-piece-panes'),viewer=node('section','','enq-viewer'),sheet=node('section','','enq-piece-sheet');panes.append(viewer,sheet);detail.append(panes);
    sheet.append(node('p',(context?'DOCUMENT N° '+context.numero+' · ':'')+(r.categorie||'Document'),'enq-piece-eyebrow'),node('span',(r.origine==='piece'?'Donné par le MJ':'Ajouté par un joueur')+' · '+audienceLabel(r),'enq-badge'),node('h2',recordTitle(r)));
    if(r.description)sheet.append(node('p',r.description,'enq-piece-description'));if(r.provenance)sheet.append(node('p','Provenance : '+r.provenance,'enq-piece-description'));if(r.texte)sheet.append(textView(r.texte));
    const annotations=node('section','','enq-annotations');annotations.append(node('h3','Annotations'));sheet.append(annotations);
    const linked=node('section','','enq-piece-links');linked.append(node('h3','Liée à'));sheet.append(linked);renderPieceLinks(r,linked,context);
    if(canKeepForMe(r))sheet.append(button('Garder pour moi seul',()=>moveNote(r,false)));
    const actions=node('div','','enq-piece-actions');actions.append(button('＋ Ajouter',()=>openAddSheet(r),'primary'));if(layout!=='mobile')actions.append(actionMenu('Actions du document',objectActions(r,viewToken)).element);sheet.append(actions);
    try{
      const response=await readFiles(r);if(!mounted||viewToken!==token||editor)return;
      const files=response.items.filter(f=>(r.files||[]).includes(f.id)),file=files.find(f=>f.id===activeFileId)||files[0];activeFileId=file?.id||null;
      for(const annotation of state.records.filter(a=>a.type==='annotations'&&a.document===r.id)){
        const row=node('article','','enq-annotation-row'),siblings=state.records.filter(a=>a.type==='annotations'&&a.document===r.id&&a.fileId===annotation.fileId),numero=siblings.findIndex(a=>a.id===annotation.id)+1;
        row.tabIndex=0;row.setAttribute('aria-label','Annotation '+numero+' : '+annotation.texte);row.append(node('span',String(numero),'enq-annotation-number'),textView(annotation.texte),node('small',annotation.zone.startsWith('user:')?'Privée':'Commune'));
        const items=[];if(canEdit(annotation))items.push({label:'Modifier',action:()=>openEditor(annotation,'annotations')},{label:'Supprimer',variant:'danger',action:()=>performAction(annotation,'trash')});if(annotation.zone.startsWith('user:'))items.push({label:'Partager une copie',action:()=>openEditor(null,'annotations',null,{...editableBody(annotation),zone:'commun'})});if(items.length)row.append(actionMenu('Actions de l’annotation '+numero,items).element);
        const original=response.items.find(f=>f.id===annotation.fileId);if(original&&original.id!==file?.id)row.append(button('Voir la version annotée',async()=>{viewer.replaceChildren();await showFile(original,r,viewer,viewToken);},'quiet'));
        for(const event of ['focus','mouseenter'])row.addEventListener(event,()=>highlightAnnotation(annotation.id));annotationRows.set(annotation.id,row);annotations.append(row);
      }
      if(file)await showFile(file,r,viewer,viewToken);else viewer.append(node('p','Aucun fichier. Le texte du document reste consultable.'));
      if(viewToken!==token)return;
      const strip=node('div','','enq-file-strip');strip.setAttribute('aria-label','Fichiers du document');
      for(const f of files){const choose=button(f.name,()=>{activeFileId=f.id;renderDetail();},'quiet');choose.setAttribute('aria-current',String(f.id===file?.id));if(f.contentType.startsWith('image/')){const h=await client.objectUrl(f,{thumbnail:true});if(viewToken!==token||!mounted){h.release();return;}handles.push(h);const thumbnail=node('img');thumbnail.src=h.url;thumbnail.alt='';choose.append(thumbnail);}strip.append(choose);}
      if(canEdit(r)){const input=node('input');input.type='file';input.multiple=true;input.accept=FILE_ACCEPT;input.hidden=true;input.setAttribute('aria-label','Ajouter des fichiers');input.addEventListener('change',()=>uploadFiles(r,input.files).catch(showError));const add=button('+',()=>input.click());add.setAttribute('aria-label','Ajouter des fichiers');strip.append(add,input);if(file)strip.append(button('Remplacer ce fichier',()=>replaceFile(r,file),'quiet'));}
      viewer.append(strip,node('small',(file?file.name+' · version '+file.version+' · ':'')+files.length+' fichiers sur 10'));
    }catch(error){if(viewToken===token)viewer.append(node('p',error.message));}
  }
  function renderPieceLinks(r,host,context){
    for(const lien of state.records.filter(l=>l.type==='liens'&&(l.a===r.id||l.b===r.id))){const target=all().find(v=>v.id===(lien.a===r.id?lien.b:lien.a));if(!target)continue;const chip=node('div','','enq-link-chip');chip.append(button((target.nom||recordTitle(target))+(lien.role?' · '+lien.role:''),()=>openObject(target),'quiet'));if(canEdit(lien))chip.append(actionMenu('Actions du lien '+(target.nom||recordTitle(target)),[{label:'Retirer le lien',variant:'danger',action:()=>performAction(lien,'trash')}]).element);host.append(chip);}
    for(const relation of state.records.filter(v=>v.type==='relations'&&(v.a===r.id||v.b===r.id))){const other=state.records.find(v=>v.id===(relation.a===r.id?relation.b:relation.a));if(!other)continue;const dossier=state.records.find(v=>v.id===contextDossier),otherContext=pieceContext(other.id,dossier,state.records,linksIndex),reverse=relation.b===r.id;
      const label=(reverse?{Appuie:'Appuyée par',Contredit:'Contredite par',Complète:'Complétée par','Renvoie à':'Référencée par'}[relation.nature]||relation.nature:relation.nature)+(context&&otherContext?' le document n° '+otherContext.numero:' '+recordTitle(other));const row=node('div',label,'enq-relation enq-relation--'+({'Appuie':'supports','Contredit':'opposes'}[relation.nature]||'neutral'));row.append(button('Ouvrir le document lié',()=>openObject(other),'quiet'));if(canEdit(relation))row.append(actionMenu('Actions de la relation',[{label:'Modifier la relation',action:()=>openEditor(relation,'relations')},{label:'Retirer la relation',variant:'danger',action:()=>performAction(relation,'trash')}]).element);host.append(row);}
  }
  async function uploadFiles(r,files){
    const next=[...(r.files||[])];if(next.length+files.length>10)throw new Error('Dix fichiers maximum');busy=true;
    try{for(const file of files){status.textContent='Envoi de '+file.name;const uploaded=await client.upload(r.id,file,{onProgress:p=>{status.textContent='Envoi : '+Math.round(p*100)+' %';}});next.push(uploaded.id);}await client.save({type:r.type,id:r.id,zone:r.zone,baseRevision:r.revision,body:editableBody({...r,files:next})});status.textContent='Fichiers ajoutés.';}finally{busy=false;render();}
  }
  function renderLinks(r){
    const box=node('section','','enq-links');box.append(node('h3','Liens'));
    const links=state.records.filter(l=>l.type==='liens'&&(l.a===r.id||l.b===r.id));
    for(const l of links){const target=all().find(a=>a.id===(l.a===r.id?l.b:l.a)),row=node('div');row.append(target?button(target.nom||recordTitle(target),()=>openObject(target)):node('span','Document indisponible'));if(l.role)row.append(node('small',l.role));if(canEdit(l))row.append(button('Retirer le lien',()=>performAction(l,'trash'),'danger'));box.append(row);}
    detail.append(box);
  }
  function actionMenu(label,items){
    const menu=createActionMenu({documentRef:d,label,items:items.map(item=>({...item,action:()=>{try{return Promise.resolve(item.action()).catch(showError);}catch(error){showError(error);}}}))});menus.push(menu);return menu;
  }
  function audienceLabel(r){return r.zone==='mj'?'secret MJ':r.zone?.startsWith('user:')?'personnel':'visible du groupe';}
  function objectActions(r,viewToken){
    const items=[{label:'Modifier',hidden:!canEdit(r),action:()=>openEditor(r,r.type)},
      {label:'Exporter',action:()=>exportSpace(r)},
      {label:'Voir l’historique',hidden:!canEdit(r)||r.zone.startsWith('user:'),action:async()=>{const anchor=d.activeElement,history=await client.read('history',r.id);if(viewToken!==token||!mounted)return;const dialog=node('dialog'),heading=node('h2','Historique');heading.id='enq-history-title';dialog.setAttribute('aria-labelledby',heading.id);dialog.append(heading);dialog.addEventListener('close',()=>{dialog.remove();restoreFocus(anchor);},{once:true});for(const event of history.items)dialog.append(node('p',event.action+' · révision '+event.revision));dialog.append(button('Fermer',()=>dialog.close()));root.append(dialog);dialog.showModal();}},
      {label:'Mettre en corbeille',hidden:!canEdit(r),variant:'danger',action:()=>performAction(r,'trash')}];
    if(r.type==='documents'&&r.files?.length)items.unshift({label:'Annoter l’image',action:()=>{annotationMode=true;renderDetail();}});
    if(canEdit(r)&&r.type==='documents'){
      if(r.zone.startsWith('user:'))items.push({label:'Montrer au groupe',action:()=>performAction(r,'visibility','commun')});
      if(isGm()&&!r.zone.startsWith('user:'))items.push({label:r.zone==='commun'?'Rendre secret':'Montrer au groupe',action:()=>performAction(r,'visibility',r.zone==='commun'?'mj':'commun')});
      if(isGm()&&r.zone==='commun'&&r.authorUid!==state.session.uid)items.push({label:'Masquer chez son auteur',action:()=>performAction(r,'visibility','user:'+r.authorUid)});
    }
    if(r.type==='enquetes'){
      items.unshift({label:'Chronologie',action:()=>{dossierTab='timeline';renderDetail();}});
      if(isGm())items.push({label:'Ordonner les documents',action:()=>orderDocuments(r)},{label:r.zone==='commun'?'Rendre secret':'Montrer au groupe',action:()=>performAction(r,'visibility',r.zone==='commun'?'mj':'commun')});
    }
    if(r.type==='notes'&&state.session.role!=='ancien')items.push({label:'Partager une copie au groupe',action:()=>openShareNote(r)});return items;
  }
  function dossierHeader(r){
    const header=node('header','','enq-dossier-header'),seal=node('div','','enq-seal enq-seal--'+({'En pause':'paused','Résolue':'solved'}[r.etat]||'open'));
    seal.setAttribute('role','img');seal.setAttribute('aria-label','État : '+(r.etat||'Ouverte'));seal.append(node('span',(r.etat||'Ouverte').toUpperCase()));
    const title=node('div');title.append(node('p','Enquête · '+audienceLabel(r)+(r.archive?' · Archivée':''),'enq-eyebrow'),node('h2',recordTitle(r)));
    if(r.question)title.append(node('p','« '+r.question+' »','enq-question'));if(r.description)title.append(node('p',r.description));const tags=node('div');for(const tag of r.etiquettes||[])tags.append(node('span','#'+tag,'enq-badge'));title.append(tags);header.append(seal,title);return header;
  }
  // R-3 : une enquête = deux onglets (Liste, Tableau), des filtres par sorte, un seul bouton « ＋ Ajouter ».
  function renderDossier(r,viewToken){
    const seen=readSeen(r.id);markSeen(r.id);
    let header=dossierHeader(r);detail.append(header);
    let menu=layout==='mobile'?null:actionMenu('Actions de l’enquête',objectActions(r,viewToken));
    const actions=node('div','','enq-actions');actions.append(tabs([['dossier','Liste'],['graph','Tableau']],dossierTab==='graph'?'graph':'dossier',value=>{dossierTab=value;renderDetail();},'Vue de l’enquête'));if(menu)actions.append(menu.element);detail.append(actions);
    const panel=node('div','','enq-dossier-panel');panel.id='enq-dossier-panel';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','enq-dossier-tab-'+(dossierTab==='graph'?'graph':'dossier'));detail.append(panel);
    let conclusion=r.conclusion?renderConclusion(r):null;
    if(conclusion)panel.append(conclusion);
    if(dossierTab==='graph'){
      const host=node('div','','enq-graph');panel.append(host);showGraph(r,host).catch(showError);
      const signature=({fromCache,...record})=>JSON.stringify([record,state.session.role]);
      let previous=signature(r);
      refreshGraphDossier=updated=>{
        const next=signature(updated);if(next===previous)return;
        previous=next;
        header.remove();header=dossierHeader(updated);detail.prepend(header);
        conclusion?.remove();conclusion=updated.conclusion?renderConclusion(updated):null;
        if(conclusion)panel.prepend(conclusion);
        if(!menu)return;
        const focused=menu.element.contains(d.activeElement);
        menu.close(false);menu.element.remove();menus.splice(menus.indexOf(menu),1);
        menu=actionMenu('Actions de l’enquête',objectActions(updated,viewToken));actions.append(menu.element);
        if(focused)menu.element.firstChild.focus();
      };
    }else if(dossierTab==='timeline')panel.append(renderTimeline(r));
    else panel.append(renderItems(r,seen,viewToken));
    // R-6 : sur l'onglet Tableau, le bouton du tableau est le seul bouton principal.
    if(dossierTab!=='graph'){const add=node('div','','enq-add-bar');add.append(button('＋ Ajouter à cette enquête',()=>openAddSheet(r),'primary'));detail.append(add);}
    const others=state.records.filter(v=>v.type==='enquetes'&&v.id!==r.id&&linkedIds(r.id).has(v.id));if(others.length){const box=node('div','Enquêtes liées : ');for(const other of others)box.append(button(recordTitle(other),()=>openObject(other),'quiet'));detail.append(box);}
  }
  function itemEyebrow(record,sorte,role){
    const mine=record.authorUid===state.session.uid,author=(record.authorName||'').toUpperCase();
    const audience=record.zone==='mj'?'SECRET MJ':record.zone?.startsWith('user:')?'MOI SEUL':'TOUT LE GROUPE';
    if(sorte==='personne')return 'PERSONNE'+(role?' · '+role.toUpperCase():'');
    if(sorte==='note')return (mine?'MA NOTE':author?'NOTE DE '+author:'NOTE D’UN JOUEUR')+' · '+audience;
    return 'DOCUMENT · '+(record.origine==='piece'?'DONNÉ PAR LE MJ':mine?'AJOUTÉ PAR MOI':author?'AJOUTÉ PAR '+author:'AJOUTÉ PAR UN JOUEUR')+(record.zone==='commun'?'':' · '+audience);
  }
  function renderItems(r,seen,viewToken){
    const box=node('section','','enq-items');
    const items=[...dossierPieces(r,state.records,linksIndex).map(({record})=>({record,sorte:sorteDe(record)})),
      ...linkedNotes(r,state.records,linksIndex).map(record=>({record,sorte:'note'})),
      ...dossierPnjs(r,state.records,state.pnjs).map(({pnj,role,lien})=>({record:pnj,sorte:'personne',role,lien}))];
    const count=sorte=>items.filter(i=>i.sorte===sorte).length,active=sorteFilters.get(r.id)||'';
    const bar=node('div','','enq-chips enq-sorte-filters');bar.setAttribute('role','group');bar.setAttribute('aria-label','Afficher');
    for(const [value,label]of [['','Tout · '+items.length],['document','Documents · '+count('document')],['note','Notes · '+count('note')],['personne','Personnes · '+count('personne')]]){const b=button(label,()=>{sorteFilters.set(r.id,value);renderDetail();},'quiet');b.setAttribute('aria-pressed',String(active===value));bar.append(b);}
    const list=node('ul','','enq-items-list');
    for(const item of items.filter(i=>!active||i.sorte===active))list.append(itemCard(item,seen,viewToken));
    if(!list.children.length)list.append(node('p','Rien ici pour l’instant. Touche « ＋ Ajouter à cette enquête ».'));
    box.append(bar,list);return box;
  }
  function itemCard({record,sorte,role,lien},seen,viewToken){
    const card=node('li','','enq-item enq-item--'+sorte),open=button('',()=>sorte==='personne'?onOpenPnj(record.id):openObject(record));open.className='enq-item-open';
    const fresh=sorte!=='personne'&&seen!=null&&(record.updatedAt?.seconds||0)*1000>seen;
    const eyebrow=node('span',itemEyebrow(record,sorte,role)+(fresh?' · NOUVEAU':''),'enq-item-eyebrow'),title=node('strong',sorte==='personne'?record.nom:recordTitle(record),'enq-item-title');
    if(sorte==='personne'){
      const initials=pnjInitials(record.nom),portrait=node('span',initials,'enq-medallion'),image=node('img');image.alt='';
      image.addEventListener('error',()=>{portrait.replaceChildren(d.createTextNode(initials));});
      const show=(url,fallback)=>{const src=url||(fallback?resolvePnjPortraitUrl(record):null);if(src){image.src=src;portrait.replaceChildren(image);}};
      const path=portraitPath(record);
      if(path&&typeof client.objectUrl==='function'){castPortraits.push(portraitCache.attach(path,image,show));portraitCache.load(record);}else show(null,true);
      open.append(portrait,eyebrow,title);
    }else{
      open.append(eyebrow,title);
      const excerpt=sorte==='note'?(record.titre?record.texte:''):(record.description||'');if(excerpt)open.append(node('span',excerpt,'enq-item-excerpt'));
      if(sorte==='document'&&record.files?.length)loadSlipImage(record,open,viewToken).catch(showError);
    }
    card.append(open);
    if(isGm()&&lien&&canEdit(lien))card.append(actionMenu('Actions du lien avec '+record.nom,[{label:'Retirer de l’enquête',variant:'danger',action:()=>performAction(lien,'trash')}]).element);
    return card;
  }
  // R-3 : « ＋ Ajouter » ouvre trois choix expliqués (maquette, écran 3).
  function openAddSheet(target,{position=null,visibilite=null,onPlaced}={}){
    if(!state.session||!client)return;
    const anchor=d.activeElement,dialog=node('dialog','','enq-add-sheet'),heading=node('h2',target?.type==='enquetes'?'Ajouter à l’enquête':'Ajouter');heading.id='enq-add-title';dialog.setAttribute('aria-labelledby',heading.id);
    dialog.append(heading);if(target)dialog.append(node('p',target.nom||recordTitle(target),'enq-add-context'));dialog.append(node('p','Que veux-tu ajouter ?','enq-add-question'));
    const choice=(label,help,action)=>{const b=button('',()=>{dialog.close();return action();});b.className='enq-add-choice';b.setAttribute('aria-label',label+' : '+help);b.append(node('strong',label),node('small',help));dialog.append(b);};
    choice('Écrire une note','Une idée, un nom entendu, un soupçon.',()=>openNoteComposer(position?{enquete:target,position,visibilite,onPlaced}:{targets:quickTargets()}));
    choice('Ajouter une photo','Photographier un document reçu en séance.',()=>openEditor(null,'documents',target));
    choice('Relier deux éléments','Dire que deux choses vont ensemble.',()=>openLinkComposer(target));
    dialog.append(button('Annuler',()=>dialog.close(),'quiet'));
    dialog.addEventListener('close',()=>{dialog.remove();restoreFocus(anchor);},{once:true});root.append(dialog);dialog.showModal();
  }
  function renderConclusion(r){const box=node('section','','enq-conclusion');box.append(node('h3','Conclusion'),textView(r.conclusion));return box;}
  async function loadSlipImage(doc,slip,viewToken){
    const files=await readFiles(doc);if(viewToken!==token||!mounted)return;const first=files.items.find(f=>f.id===doc.files[0]);if(!first?.contentType.startsWith('image/'))return;
    const h=await client.objectUrl(first,{thumbnail:true});if(viewToken!==token||!mounted){h.release();return;}handles.push(h);const image=node('img');image.src=h.url;image.alt='';image.loading='lazy';image.className='enq-slip-thumbnail';slip.append(image);
  }
  function readFiles(doc){
    const signature=JSON.stringify(doc.files||[]),cached=fileCache.get(doc.id);
    if(cached?.signature===signature)return cached.promise;
    const entry={signature,promise:client.read('files',doc.id)};fileCache.set(doc.id,entry);
    entry.promise.catch(()=>{if(fileCache.get(doc.id)===entry)fileCache.delete(doc.id);});return entry.promise;
  }
  function renderTimeline(r){
    const box=node('section','','enq-timeline');box.append(node('h3','Chronologie','enq-section-title'));const list=node('ol');for(const e of dossierTimeline(r,state.records)){
      const row=node('li');row.append(node('p',[e.repere,e.dateSession?'Session '+e.dateSession:'',e.dateUnivers].filter(Boolean).join(' · '),'enq-eyebrow'),node('h4',e.titre||e.repere),textView(e.texte));if(e.zone.startsWith('user:'))row.append(node('small','Événement privé'));
      if(canEdit(e))row.append(actionMenu('Actions de l’événement '+(e.titre||e.repere),[{label:'Modifier',action:()=>openEditor(e,'evenements')},{label:'Retirer',variant:'danger',action:()=>performAction(e,'trash')}]).element);list.append(row);
    }box.append(list,button('Ajouter un événement',()=>openEditor(null,'evenements',r),'quiet'));return box;
  }
  function highlightAnnotation(id){
    for(const [key,row]of annotationRows)row.setAttribute('data-highlight',String(key===id));
    for(const [key,markers]of annotationMarkers)for(const marker of markers)marker.setAttribute('data-highlight',String(key===id));
  }
  function imagePins(f,r,imageBox,inZoom=false){
    const overlay=node('div','','enq-image-overlay');imageBox.append(overlay);
    state.records.filter(a=>a.type==='annotations'&&a.document===r.id&&a.fileId===f.id).forEach((a,i)=>{
      const marker=button(String(i+1),()=>{highlightAnnotation(a.id);if(!inZoom){annotationRows.get(a.id)?.focus();annotationRows.get(a.id)?.scrollIntoView?.({block:'nearest'});}});marker.className='enq-marker'+(a.zone.startsWith('user:')?' enq-marker--private':'');marker.setAttribute('aria-label','Annotation '+(i+1)+' ('+(a.zone.startsWith('user:')?'privée':a.zone==='mj'?'secret MJ':'commune')+') : '+(a.texte||'Sans texte'));
      const anchor=node('div','','enq-pin-anchor');anchor.style.left=(a.x*100)+'%';anchor.style.top=(a.y*100)+'%';if(a.width&&a.height){anchor.style.width=(a.width*100)+'%';anchor.style.height=(a.height*100)+'%';anchor.classList.add('enq-marker-zone');}anchor.append(marker);overlay.append(anchor);
      if(!annotationMarkers.has(a.id))annotationMarkers.set(a.id,[]);annotationMarkers.get(a.id).push(marker);marker.addEventListener('focus',()=>highlightAnnotation(a.id));
    });
  }
  async function zoomFile(f,r,trigger){
    const viewToken=token,h=await client.objectUrl(f);if(viewToken!==token||!mounted){h.release();return;}
    const dialog=node('dialog','','enq-zoom');dialog.setAttribute('aria-label','Agrandissement : '+f.name);const image=node('img');image.src=h.url;image.alt=f.name;const box=node('div','','enq-image-box');box.append(image);imagePins(f,r,box,true);
    let released=false;const close=()=>{if(released)return;released=true;h.release();zoomHandles.delete(cleanup);dialog.remove();if(mounted)restoreFocus(trigger);};const cleanup=()=>{dialog.close();close();};dialog.addEventListener('close',close,{once:true});zoomHandles.add(cleanup);
    dialog.append(button('Fermer',()=>dialog.close()),box);root.append(dialog);dialog.showModal();
  }
  async function showFile(f,r,host,viewToken){
    const h=await client.objectUrl(f);if(!mounted||viewToken!==token){h.release();return;}handles.push(h);
    const wrap=node('figure','','enq-file'),bar=node('div','','enq-viewer-toolbar');wrap.append(bar);
    const download=node('a','Télécharger','enq-button enq-button--quiet');download.href=h.url;download.download=f.name;
    if(f.contentType.startsWith('image/')){
      const image=node('img');image.src=h.url;image.alt=f.name;const imageBox=node('div','','enq-image-box');imageBox.append(image);wrap.append(imageBox);imagePins(f,r,imageBox);
      const center=button('Ajouter une annotation au centre',()=>openEditor(null,'annotations',null,{document:r.id,fileId:f.id,version:f.version,x:.5,y:.5,width:0,height:0}),'quiet');center.hidden=!annotationMode;
      const done=button('Terminer l’annotation',()=>{annotationMode=false;renderDetail();},'quiet');done.hidden=!annotationMode;const help=node('small','Touche l’image pour placer une annotation.');help.hidden=!annotationMode;
      const enlarge=button('Agrandir',()=>zoomFile(f,r,enlarge));bar.append(help,center,done,enlarge,download);
      image.addEventListener('click',event=>{if(!annotationMode){zoomFile(f,r,enlarge).catch(showError);return;}const rect=image.getBoundingClientRect();openEditor(null,'annotations',null,{document:r.id,fileId:f.id,version:f.version,x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height)),width:0,height:0});});
    }else if(f.contentType==='application/pdf'){bar.append(download);const frame=node('iframe');frame.title=f.name;frame.src=h.url;frame.className='enq-pdf';wrap.append(frame);}
    else {bar.append(download);const blob=await client.blob(f);if(viewToken===token)wrap.append(textView(await blob.text()));}
    if(viewToken===token)host.append(wrap);
  }
  async function replaceFile(r,f){
    const input=node('input');input.type='file';input.accept=FILE_ACCEPT;attente=true;input.addEventListener('cancel',()=>{attente=false;});
    input.addEventListener('change',async()=>{attente=false;if(!input.files[0])return;try{busy=true;const next=await client.upload(r.id,input.files[0],{version:f.version+1,onProgress:p=>{status.textContent='Remplacement : '+Math.round(p*100)+' %';}});await client.save({type:r.type,id:r.id,zone:r.zone,baseRevision:r.revision,body:editableBody({...r,files:r.files.map(id=>id===f.id?next.id:id)})});busy=false;render();}catch(error){busy=false;showError(error);}});input.click();
  }
  function editableBody(r){
    const fields={documents:['titre','description','texte','etiquettes','categorie','origine','provenance','files'],enquetes:['titre','description','question','etat','archive','etiquettes','conclusion','ordre'],notes:['titre','texte','etiquettes'],
      liens:['a','b','role','ordre'],relations:['a','b','nature','texte'],evenements:['titre','texte','enquete','repere','dateSession','dateUnivers','ordre','documents','pnjs'],annotations:['document','fileId','version','x','y','width','height','texte'],dispositions:['enquete','positions','frames']}[r.type];
    return Object.fromEntries(fields.filter(k=>r[k]!==undefined).map(k=>[k,r[k]]));
  }
  function closeEditor(){
    detailSignature='';
    if(timer)globalThis.clearTimeout(timer);timer=null;editor=null;render();
  }
  function openEditor(record,type,context=null,preset={},draftId=null){
    if(editor&&!globalThis.confirm('Conserver le brouillon et changer de fiche ?'))return;
    ++token;release();detail.replaceChildren();
    const uid=state.session.uid,recordId=record?.id||draftId||client.newId();let baseRevision=record?.revision||0,resumed=null;
    const body={...(['notes','documents','enquetes','evenements'].includes(type)?{titre:'',etiquettes:[]}:{}),...(['notes','documents','relations','evenements','annotations'].includes(type)?{texte:''}:{}),...(record?editableBody(record):{}),...preset};
    let linkedContext=context;
    const draft=client.readDraft(uid,recordId);
    if(draft&&globalThis.confirm('Reprendre le brouillon local ?')){Object.assign(body,draft.body);baseRevision=draft.baseRevision;resumed=draft;if(!linkedContext&&draft.context)linkedContext=all().find(r=>r.id===draft.context.id)||null;}
    const form=node('form','','enq-editor');form.append(node('h2',record?'Modifier '+recordTitle(record):'Créer '+({notes:'une note',documents:'un document',enquetes:'une enquête',relations:'une relation',evenements:'un événement',annotations:'une annotation'}[type]||'un lien')));
    const controls={};let newFiles=[];
    const add=(key,label,kind='text',options=[])=>{
      const wrap=node('label',label),control=node(kind==='textarea'?'textarea':kind==='select'?'select':'input');
      if(kind==='select')for(const [value,title]of options){const o=node('option',title);o.value=value;control.append(o);}
      else if(kind!=='textarea')control.type=kind;
      if(kind==='checkbox')control.checked=!!body[key];else control.value=Array.isArray(body[key])?body[key].join(', '):body[key]??(kind==='select'?options[0]?.[0]:'')??'';
      if(kind==='number'){control.step='any';}
      wrap.append(control);form.append(wrap);controls[key]=control;return control;
    };
    if(['documents','notes','enquetes','evenements'].includes(type))add('titre','Titre');
    if(['documents','notes','relations','evenements','annotations'].includes(type)){
      const text=add('texte','Texte','textarea'),format=node('div','','enq-format');
      for(const [label,before,after]of [['Gras','**','**'],['Italique','*','*'],['Titre','## ',''],['Liste','- ',''],['Citation','> ','']])format.append(button(label,()=>{const start=text.selectionStart,end=text.selectionEnd;text.setRangeText(before+text.value.slice(start,end)+after,start,end,'select');text.focus();form.dispatchEvent(new globalThis.Event('input',{bubbles:true}));}));
      form.append(format,node('small','Mise en forme Markdown : titres, listes, citations, gras, italique et liens HTTPS.'));
    }
    if(['documents','notes','enquetes'].includes(type))add('etiquettes','Étiquettes séparées par des virgules');
    if(type==='documents'){body.categorie||='Autre';body.origine||=isGm()?'piece':'contribution';if(isGm()&&!record)add('origine','Origine','select',[['piece','Donné par le MJ'],['contribution','Ajouté par un joueur']]);add('description','Description courte','textarea');add('categorie','Catégorie','select',['Lettre','Témoignage','Carte','Illustration','Rapport','Autre'].map(v=>[v,v]));add('provenance','Provenance');body.origine||='contribution';body.files||=[];
      if(!record){const wrap=node('label','Photo ou fichier (facultatif)'),input=node('input'),names=node('small','','enq-photo-names');input.type='file';input.multiple=true;input.accept=FILE_ACCEPT;input.addEventListener('change',()=>{newFiles=[...(input.files||[])].slice(0,10);names.textContent=newFiles.map(f=>f.name).join(', ');});wrap.append(input);form.append(wrap,names);}}
    if(type==='enquetes'){add('question','Question centrale','textarea');add('etat','État','select',['Ouverte','En pause','Résolue'].map(v=>[v,v]));add('conclusion','Conclusion','textarea');add('archive','Archivée','checkbox');body.ordre||=[];}
    if(type==='relations'){
      const options=state.records.filter(r=>r.type==='documents').map(r=>[r.id,recordTitle(r)]);add('a','Premier document','select',options);add('b','Deuxième document','select',options);add('nature','Relation','select',['Appuie','Contredit','Complète','Renvoie à'].map(v=>[v,v]));
    }
    if(type==='evenements'){body.enquete||=context?.id;add('repere','Repère temporel');add('dateSession','Date de session');add('dateUnivers','Date dans l’univers');add('ordre','Ordre dans la chronologie','number');body.documents||=[];body.pnjs||=[];
      for(const [key,label,typeName]of [['documents','Documents liés','documents'],['pnjs','Personnes concernées','pnjs']]){const control=add(key,label,'select',all().filter(r=>r.type===typeName).map(r=>[r.id,r.nom||recordTitle(r)]));control.multiple=true;for(const option of control.options)option.selected=body[key].includes(option.value);}
    }
    if(type==='annotations'){for(const key of ['x','y','width','height']){const c=add(key,{x:'Position horizontale',y:'Position verticale',width:'Largeur de zone',height:'Hauteur de zone'}[key]+' entre 0 et 1','number');c.min='0';c.max='1';}}
    // Une note reste privée : pas de sélecteur figé, mais « Partager une copie au groupe » (document commun rattaché à une enquête).
    const audience=type==='notes'?{value:`user:${uid}`}:add('zone','Audience','select',[[`user:${uid}`,'Personnel'],...state.session.role!=='ancien'?[['commun','Groupe']]:[],...isGm()?[['mj','Secret MJ']]:[]]);
    if(type!=='notes'){audience.value=record?.zone||resumed?.zone||preset.zone||(type==='enquetes'?'mj':`user:${uid}`);if(record)audience.disabled=true;}
    if(type==='notes'&&record&&state.session.role!=='ancien')form.append(button('Partager une copie au groupe',()=>openShareNote(record,collect())));
    const message=node('p','','enq-save-status');message.setAttribute('role','status');form.append(message);
    const collect=()=>{const next={...body};delete next.zone;delete next.shareNote;for(const [key,c]of Object.entries(controls)){if(key==='zone')continue;next[key]=c.multiple?[...c.selectedOptions].map(o=>o.value):key==='etiquettes'?c.value.split(',').map(v=>v.trim()).filter(Boolean):c.type==='checkbox'?c.checked:c.type==='number'?Number(c.value):c.value;}return next;};
    editor={id:recordId,type,baseRevision,operationId:resumed?.operationId||client.newId(),pending:resumed?.pending||null,body:collect(),zone:audience.value,form,uid,revision:baseRevision,context:linkedContext};
    const persist=()=>{if(!editor||editor.id!==recordId)return false;editor.body=collect();editor.zone=audience.value;const ok=client.saveDraft(uid,recordId,{type,body:editor.body,baseRevision:editor.revision,operationId:editor.operationId,pending:editor.pending,zone:editor.zone,context:editor.context?{id:editor.context.id,type:editor.context.type}:null});message.textContent=ok?'Brouillon local — non synchronisé':'Brouillon local indisponible ; garde cet éditeur ouvert';return ok;};
    const save=async({automatic=false}={})=>{
      if(!editor||busy||editor.id!==recordId)return;
      persist();const captured=editor;
      captured.pending||={body:collect(),baseRevision:captured.revision,operationId:captured.operationId,zone:captured.zone};
      const pending=captured.pending,next=pending.body;persist();busy=true;message.textContent='Synchronisation…';
      try{
        let zone=pending.zone;
        if(!automatic&&zone==='commun'&&(!record||record.zone!=='commun')&&!captured.publicationConfirmed){if(!globalThis.confirm('Montrer ce contenu et ses fichiers au groupe ?')){captured.pending=null;busy=false;return;}captured.publicationConfirmed=true;}
        // Documents are prepared privately; publication is a separate complete operation.
        const publish=zone==='commun'&&!record&&type==='documents';
        if(publish)zone=`user:${uid}`;
        const result=type==='notes'?await saveNote({id:recordId,uid,body:next,baseRevision:pending.baseRevision,operationId:pending.operationId}):await client.save({type,id:recordId,zone,body:next,baseRevision:pending.baseRevision,operationId:pending.operationId});
        let revision=result.revision;
        if(type==='documents'&&!record&&newFiles.length){
          // Photo choisie dans l’éditeur : envoyée une fois la fiche créée, avant toute publication au groupe.
          const ids=[...(next.files||[])];for(const file of newFiles){message.textContent='Envoi de '+file.name;const uploaded=await client.upload(recordId,file,{onProgress:p=>{message.textContent='Envoi : '+Math.round(p*100)+' %';}});ids.push(uploaded.id);}
          next.files=ids;body.files=ids;revision=(await client.save({type,id:recordId,zone,body:next,baseRevision:revision,operationId:client.newId()})).revision;newFiles=[];
        }
        captured.revision=revision;captured.operationId=client.newId();captured.pending=null;persist();
        if(publish)await client.action({id:recordId,type,revision},'visibility','commun');
        if(linkedContext&&!captured.linked){await addLink(recordId,linkedContext.id,type==='notes'?`user:${uid}`:publish?'commun':zone);captured.linked=true;}
        if(type==='notes')for(const target of resumed?.links||[])if(all().some(r=>r.id===target))await addLink(recordId,target,'user:'+uid);
        const changed=editor===captured&&JSON.stringify(collect())!==JSON.stringify(next);
        if(changed)persist();else client.removeDraft(uid,recordId);if(mounted&&editor===captured)message.textContent=changed?'Brouillon plus récent — synchronisation à suivre':'Sauvegardée';
        busy=false;
        if(changed){if(type==='notes')timer=globalThis.setTimeout(()=>save({automatic:true}),700);return;}
        if(!automatic&&editor===captured){editor=null;detailSignature='';selected=recordId;section=['documents','notes','enquetes'].includes(type)?type:section;render();revealDetail();onOpen(recordId);}
      }catch(error){
        busy=false;message.textContent=(error.code?.includes('aborted')?'Conflit : ':'Échec : ')+error.message+' — ton brouillon est conservé.';
        if(error.code?.includes('aborted')){
          const currentRecord=state.records.find(r=>r.id===recordId)||error.current;
          const conflict=node('div','','enq-conflict');conflict.append(node('h3','Version actuelle'),textView(currentRecord?.texte||currentRecord?.question||'Recharge la fiche pour consulter la version actuelle.'));
          conflict.append(button('Garder mon texte après comparaison',()=>{captured.revision=currentRecord?.revision||captured.revision;captured.operationId=client.newId();captured.pending=null;conflict.remove();return save();}),button('Reprendre la version actuelle',()=>{client.removeDraft(uid,recordId);editor=null;if(currentRecord)openEditor(currentRecord,type);else render();}));form.append(conflict);
        }
      }
    };
    form.addEventListener('input',()=>{persist();if(timer)globalThis.clearTimeout(timer);if(type==='notes')timer=globalThis.setTimeout(()=>{if(globalThis.navigator.onLine!==false&&!busy)save({automatic:true});},700);});
    const submit=node('button','Enregistrer','enq-button enq-button--primary');submit.type='submit';const footer=node('div','','enq-editor-footer');footer.append(submit,button('Fermer en conservant le brouillon',()=>{persist();closeEditor();}));form.append(footer);
    form.addEventListener('submit',e=>{e.preventDefault();save();});syncMobileScreen();detail.append(form);form.querySelector('input,textarea,select')?.focus();
  }
  async function addLink(a,b,zone,role=''){
    const existing=state.records.find(r=>r.type==='liens'&&r.zone===zone&&((r.a===a&&r.b===b)||(r.a===b&&r.b===a)));
    if(existing)return existing;
    try{return await client.save({type:'liens',body:{a,b,role},zone});}catch(error){if(error.code?.includes('already-exists'))return {exists:true};throw error;}
  }
  // R-5 : une seule boîte « Relier » (maquette, écran 5) : 1 · Ceci, 2 · Avec, 3 · Comment ? (facultatif).
  // Les textes des données passent par node() (textContent) : jamais de HTML. Deux documents → relation sémantique
  // (le serveur refuse un lien simple documents:documents) ; sinon lien simple, « Confirme »/« Contredit » en rôle.
  const LINK_COMPATIBLE={documents:['enquetes','pnjs','notes','documents'],enquetes:['documents','pnjs','notes'],notes:['documents','enquetes','pnjs'],pnjs:['documents','enquetes','notes']};
  const LINK_HOW=[['va','Va avec','va avec'],['confirme','Confirme','confirme'],['contredit','Contredit','contredit']];
  const LINK_NATURE={va:'Complète',confirme:'Appuie',contredit:'Contredit'};
  const LINK_KIND={enquetes:LIBELLES.enquete,documents:LIBELLES.document,notes:LIBELLES.note,pnjs:LIBELLES.personne};
  function openLinkComposer(a,b=null,{audience}={}){
    if(!state.session||!client||!a)return;
    const anchor=d.activeElement,startA=a.id,startB=b?.id,givenAudience=audience;
    const canLink=(x,y)=>!!x&&!!y&&x.id!==y.id&&(LINK_COMPATIBLE[x.type]||[]).includes(y.type);
    const title=r=>r.nom||recordTitle(r);
    let how='va',query='',changing=false,busyLink=false,blocked=false;
    // Paire impossible venue du tableau : message en mots simples, B reste à choisir, rien n'est créé.
    if(b&&!canLink(a,b)){blocked=true;b=null;}
    const dialog=node('dialog','','enq-link-composer'),form=node('form','','enq-link-form'),heading=node('h2','Relier deux éléments');heading.id='enq-link-title';dialog.setAttribute('aria-labelledby',heading.id);
    const top=node('div','','enq-sheet-top');top.append(button('Annuler',()=>dialog.close(),'quiet'),heading);
    const stepA=node('section','','enq-link-step'),stepB=node('section','','enq-link-step'),stepHow=node('fieldset','','enq-link-step enq-link-how');
    const notice=node('p','','enq-link-incompatible');notice.setAttribute('role','status');
    const summary=node('p','','enq-link-summary');summary.setAttribute('aria-live','polite');
    const submit=node('button','Relier ces deux éléments','enq-button enq-button--primary');submit.type='submit';
    const choices=(items,onPick)=>{const rows=items.map(r=>{const c=button('',()=>onPick(r),'quiet');c.className+=' enq-link-choice';c.append(node('strong',title(r)),node('small',LINK_KIND[r.type]||''));return c;});return rows.length?rows:[node('p','Rien à relier ici.')];};
    const list=node('div','','enq-link-list');
    const drawList=()=>{const q=query.trim().toLowerCase();list.replaceChildren(...choices(all().filter(r=>canLink(a,r)&&(!q||title(r).toLowerCase().includes(q))),r=>{b=r;blocked=false;query='';refresh();}));};
    stepHow.append(node('legend','3 · Comment ? (facultatif)'));stepHow.setAttribute('role','radiogroup');
    const howButtons=LINK_HOW.map(([key,text])=>{const radio=button(text,()=>{how=key;refresh();},'quiet');radio.className+=' enq-link-how-choice';radio.setAttribute('role','radio');stepHow.append(radio);return [radio,key];});
    function refresh(){
      stepA.replaceChildren(node('h3','1 · Ceci'),node('p',title(a),'enq-link-current'),button(changing?'Garder cet élément':'Changer',()=>{changing=!changing;refresh();},'quiet'));
      if(changing){const box=node('div','','enq-link-list');box.append(...choices(all().filter(r=>r.id!==a.id&&LINK_COMPATIBLE[r.type]&&(!b||canLink(r,b))),r=>{a=r;changing=false;refresh();}));stepA.append(box);}
      stepB.replaceChildren(node('h3','2 · Avec'));
      const label=node('label','Chercher','visually-hidden'),input=node('input');input.id='enq-link-search';label.htmlFor=input.id;input.type='search';input.placeholder='Document, personne, note…';input.value=query;input.setAttribute('aria-label','Chercher');
      input.addEventListener('input',()=>{query=input.value;drawList();});
      stepB.append(label,input,node('p',b?'✓ '+title(b):'','enq-link-chosen'),list);drawList();
      notice.textContent=blocked&&!b?'Ces deux cartes ne peuvent pas être reliées directement.':'';
      for(const [radio,key]of howButtons)radio.setAttribute('aria-checked',String(how===key));
      summary.textContent=b?'« '+title(a)+' » '+LINK_HOW.find(v=>v[0]===how)[2]+' « '+title(b)+' »':'Choisis avec quoi relier « '+title(a)+' ».';
      submit.disabled=!b||busyLink;
      // Le bouton cliqué a pu être redessiné : le focus clavier revient sur la suite logique.
      if(dialog.open&&!dialog.contains(d.activeElement))(changing?stepA.querySelector('.enq-link-choice'):b&&!submit.disabled?submit:input)?.focus();
    }
    refresh();form.append(top,stepA,stepB,stepHow,notice,summary,submit);dialog.append(form);
    const save=async()=>{
      if(busyLink||!b||!canLink(a,b))return;
      // L'audience calculée par le tableau ne vaut que pour la paire d'origine ; sinon, la plus restrictive des deux.
      const zone=givenAudience&&a.id===startA&&b.id===startB?givenAudience:mostRestrictiveZone([a.zone,b.zone]);
      busyLink=true;submit.disabled=true;
      try{
        if(a.type==='documents'&&b.type==='documents')await client.save({type:'relations',id:client.newId(),zone,body:{a:a.id,b:b.id,nature:LINK_NATURE[how],texte:''}});
        else await addLink(a.id,b.id,zone,how==='va'?'':LINK_HOW.find(v=>v[0]===how)[1]);
        busyLink=false;dialog.close();render();status.textContent='Éléments reliés.';
      }catch(error){busyLink=false;submit.disabled=false;showError(error);}
    };
    form.addEventListener('submit',event=>{event.preventDefault();save();});
    dialog.addEventListener('close',()=>{dialog.remove();restoreFocus(anchor);},{once:true});root.append(dialog);dialog.showModal();
  }
  async function performAction(r,action,zone){
    if(!globalThis.confirm(action==='visibility'?(zone==='commun'?'Montrer au groupe ?':'Retirer de la vue du groupe ? Les copies déjà téléchargées restent chez leurs lecteurs.'):'Mettre cet élément à la corbeille ? Les autres documents et tes notes seront conservés.'))return;
    busy=true;status.textContent='Opération en cours…';try{await client.action(r,action,zone);busy=false;if(action==='trash')selected=null;render();}catch(error){busy=false;showError(error);}
  }
  async function renderTrash(){
    const targetToken=token;
    try{const result=await client.read('trash');if(!mounted||section!=='trash'||targetToken!==token)return;
      for(const r of result.items){const row=node('article',r.titre);row.append(button('Restaurer sans montrer au groupe',async()=>{await client.action(r,'restore');render();}));if(isGm()||r.zone===`user:${state.session.uid}`)row.append(button('Purger définitivement',async()=>{if(globalThis.confirm('Supprimer définitivement ce contenu ?')){await client.action(r,'purge',r.zone);render();}},'danger'));list.append(row);}if(!result.items.length)list.append(node('p','Corbeille vide.'));
    }catch(error){showError(error);}
  }
  async function orderDocuments(r){
    const linked=state.records.filter(v=>v.type==='documents'&&v.zone===r.zone&&linkedIds(r.id).has(v.id));
    const dialog=node('dialog'),box=node('ol'),anchor=d.activeElement,message=node('p');dialog.setAttribute('aria-label','Ordre éditorial');message.setAttribute('role','status');dialog.addEventListener('close',()=>{dialog.remove();restoreFocus(anchor);},{once:true});const order=[...(r.ordre||[]).filter(id=>linked.some(v=>v.id===id)),...linked.filter(v=>!r.ordre?.includes(v.id)).map(v=>v.id)];
    const draw=()=>{box.replaceChildren();order.forEach((id,index)=>{const item=node('li',recordTitle(linked.find(v=>v.id===id)));item.append(button('Monter',()=>{if(index){[order[index-1],order[index]]=[order[index],order[index-1]];draw();box.querySelectorAll('li')[index-1]?.querySelectorAll('button')[0]?.focus();message.textContent=recordTitle(linked.find(v=>v.id===id))+' : document n° '+index;}}),button('Descendre',()=>{if(index<order.length-1){[order[index],order[index+1]]=[order[index+1],order[index]];draw();box.querySelectorAll('li')[index+1]?.querySelectorAll('button')[1]?.focus();message.textContent=recordTitle(linked.find(v=>v.id===id))+' : document n° '+(index+2);}}));box.append(item);});};
    draw();dialog.append(node('h2','Ordre éditorial'),box,message,button('Enregistrer',async()=>{await client.save({type:r.type,id:r.id,zone:r.zone,baseRevision:r.revision,body:editableBody({...r,ordre:order})});dialog.close();dialog.remove();render();}),button('Annuler',()=>{dialog.close();dialog.remove();}));root.append(dialog);dialog.showModal();
  }
  async function showGraph(r,host){
    graphDossierId=r.id;graphHost=host;
    try{
      const {createEnqueteBoard}=await import('./enquetes-board.js');
      if(graphHost!==host||!mounted)return;
      // T-03 : la disposition suivie (groupe / perso / mj) est choisie par resolveBoardDisposition ;
      // toute sauvegarde passe par client.save avec la zone de la disposition choisie, nettoyée.
      const resolved=()=>resolveBoardDisposition({enquete:r,session:state.session,records:state.records,preferredKey:boardViews.get(r.id)||null});
      const boardClient={
        objectUrl:(file,options)=>client.objectUrl(file,options),
        getState:()=>({session:state.session}),
        newId:()=>client.newId(),
        save(command){
          const zone=command.zone,frames=Array.isArray(command.body?.frames)?command.body.frames:null;
          const body={enquete:command.body?.enquete,positions:sanitizeBoardPositions(command.body?.positions||{},state.records,state.pnjs,{targetZone:(zone==='commun'||zone==='mj')?zone:null,frames})};
          if(frames&&frames.length)body.frames=frames;
          return client.save({type:'dispositions',id:command.id,zone,baseRevision:command.baseRevision||0,body});
        }
      };
      const active=resolved();
      graph=createEnqueteBoard({
        container:host,documentRef:d,enquete:current(),records:state.records,pnjs:state.pnjs,linksIndex,
        client:boardClient,readFiles,resolvePortrait:resolvePnjPortraitUrl,portraitCache,initialsOf:pnjInitials,layout,
        dispositionOptions:active.options,disposition:active.active?.key||undefined,
        onSelectDisposition:key=>{boardViews.set(r.id,key);},
        onAddToBoard:({position})=>{
          const active=resolved().active;
          openAddSheet(r,{position,visibilite:active?.zone==='commun'?'groupe':'moi',onPlaced:noteId=>graph?.setCardPosition?.(noteId,position)});
        },
        onLinkCards:(a,b)=>openLinkComposer(a,b,{audience:mostRestrictiveZone([a?.zone,b?.zone])}),
        onOpenObject:objectId=>{
          const object=all().find(v=>v.id===objectId);if(!object)return;
          if(layout==='mobile')graphDialogRef?.close();
          openObject(object);
        },
        onStatus:message=>{status.textContent=message;},onError:showError
      });
    }catch(error){if(graphHost===host){destroyGraph();throw error;}}
  }
  async function exportSpace(r=null){
    const {default:JSZip}=await import('./vendor/enquetes-zip.js');const zip=new JSZip();
    const hasPrivate=state.records.some(v=>v.zone.startsWith('user:'));
    const includePersonal=hasPrivate&&globalThis.confirm('Inclure les contenus de ton espace personnel dans cet export ?');
    const manifest=selectEnqueteExport(state.records,state.pnjs,{root:r,section,includePersonal}),records=manifest.objects;
    zip.file('synthese.md',records.map(v=>'# '+recordTitle(v)+'\n\n'+(v.question||'')+'\n\n'+(v.texte||v.conclusion||'')).join('\n\n'));
    zip.file('manifest.json',JSON.stringify({version:1,...manifest},null,2));
    for(const doc of records.filter(v=>v.type==='documents')){
      const response=await client.read('files',doc.id);for(const f of response.items.filter(f=>doc.files?.includes(f.id)))zip.file('documents/'+doc.id+'/'+f.id+'-'+f.name.replace(/[^a-zA-Z0-9._ -]/gu,'_'),await client.blob(f));
    }
    const blob=await zip.generateAsync({type:'blob'}),url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=(r?.titre||'enquetes')+'.zip';a.click();globalThis.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function onChange(next){
    if(!mounted)return;
    const uid=next.session?.uid,changedAccount=uid!==portraitUid;
    if(changedAccount||!next.session||next.dataEpoch!==state.dataEpoch)portraitCache.clear();
    if(changedAccount){fileCache.clear();destroyGraph();detailSignature='';}
    portraitUid=uid;
    if(editor&&(!next.session||uid!==editor.uid||!editor.zone.startsWith('user:')&&(!next.session.active||next.session.maintenance&&!busy||next.session.role==='ancien'))){
      editor=null;if(timer)globalThis.clearTimeout(timer);timer=null;detailSignature='';
    }
    if(!next.session||changedAccount||next.session.maintenance)for(const dialog of root.querySelectorAll('dialog')){
      if(dialog.open&&(!next.session||changedAccount||!dialog.className.includes('enq-note-composer'))){
        if(dialog===graphDialogRef)destroyGraph();else{dialog.close();dialog.remove();}
      }
    }
    if(layout==='mobile'&&changedAccount){
      if(mobileSpace.uid===uid){({section,filter,category,search,scope}=mobileSpace);}
      else{mobileSpace={uid,section:'enquetes',filter:'',category:'',search:'',scope:''};mobileTabs.clear();mobileContexts.clear();contextDossier=null;}
    }
    state={...next,authState:next.session?'ready':(next.authState||'signed-out')};
    onMenuLabelChange(current()?.type==='enquetes'?'Actions de l’enquête':'Actions du document');
    linksIndex=buildLinksIndex(next.records);
    if(selected&&!legacyResolved&&next.session?.active&&client){
      legacyResolved=true;client.read('resolveLegacy',selected).then(result=>{if(mounted&&result.id){selected=result.id;render();}}).catch(()=>{});
    }
    if(selected&&!editor){
      const found=next.records.find(r=>r.id===selected);
      if(found&&['documents','enquetes','notes'].includes(found.type))section=found.type;
    }
    render();
    if(!initialOpened&&initialAction&&next.session?.active&&(initialAction==='new'||current())){
      initialOpened=true;openEditor(initialAction==='edit'?current():null,current()?.type||'enquetes');
    }
  }
  return {
    async mount({signal}={}){
      if(mounted||signal?.aborted)return;mounted=true;build();d.addEventListener('keydown',searchShortcut);
      const runtime=await loadRuntime();if(!mounted||signal?.aborted)return;
      client=runtime.createEnqueteClient({onChange,onError:showError});
      Object.assign(client,{newId:runtime.newEnqueteId,saveDraft:runtime.saveEnqueteDraft,readDraft:runtime.readEnqueteDraft,removeDraft:runtime.removeEnqueteDraft,listDrafts:runtime.listEnqueteDrafts});
      signal?.addEventListener('abort',()=>this.unmount(),{once:true});
    },
    openMenu(anchor){const previous=menus.find(menu=>menu.element.className.includes('enq-header-menu'));if(previous){const open=!previous.element.children[1].hidden;previous.close();previous.element.remove();menus=menus.filter(menu=>menu!==previous);if(open)return;}const r=current();if(!r||editor)return;const menu=actionMenu(r.type==='enquetes'?'Actions de l’enquête':'Actions du document',objectActions(r,token));menu.element.className+=' enq-header-menu';menu.element.firstChild.hidden=true;root.append(menu.element);menu.open(anchor);},
    goHome(){if(section==='enquetes'&&!selected&&!editor&&!filter&&!search){container.scrollTop=0;return;}if(editor&&!globalThis.confirm('Conserver le brouillon et quitter l’éditeur ?'))return;closeEditor();section='enquetes';filter='';category='';scope='';search='';mobileSearchOpen=false;selected=null;contextDossier=null;mobileContexts.clear();detailSignature='';resetMobileEnquetesHome();render();},
    menuLabel(){return current()?.type==='enquetes'?'Actions de l’enquête':'Actions du document';},
    // Sans question ni effet : un rechargement ferait-il perdre quelque chose maintenant ?
    saisieEnCours(){return busy||attente||!!editor||graph?.saisieEnCours?.()===true||[...(root?.querySelectorAll('textarea')||[])].some(champ=>champ.value);},
    // Ce que beforeLeave ne protège pas : tableau déplacé, photo choisie (absente du brouillon), texte hors éditeur.
    perteSiRechargement(){return editor?[...editor.form.querySelectorAll('input')].some(champ=>champ.files?.length>0):this.saisieEnCours();},
    beforeLeave(){return !busy&&(!editor||globalThis.confirm('Quitter en conservant le brouillon local ?'));},
    unmount(){if(!mounted)return;mounted=false;for(const cleanup of zoomHandles)cleanup();for(const dialog of root?.querySelectorAll('dialog')||[])if(dialog.open)dialog.close();d.removeEventListener('keydown',searchShortcut);++token;if(timer)globalThis.clearTimeout(timer);release();portraitCache.clear();fileCache.clear();client?.close();editor=null;container.replaceChildren();}
  };
}
















