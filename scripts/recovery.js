'use strict';
// The live record and its sync cursor are written together. On a failed read never
// initialize a replacement record. Snapshots reference immutable local photo IDs.
const CTBackup = (() => {
 const KEY='caffTrackData';
 const id=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
 const copy=o=>JSON.parse(JSON.stringify(o));
 const day=()=>dateKey(new Date());
 const exactTime=new Intl.DateTimeFormat(undefined,{dateStyle:'long',timeStyle:'long'});
 const stamp=t=>Number.isFinite(t)&&t>0&&t<=8640000000000000?exactTime.format(t):'Time unavailable';
 const logCount=n=>`${n} drink log${n===1?'':'s'}`;
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const validDate=k=>typeof k==='string'&&/^\d{4}-\d\d-\d\d$/.test(k)&&k>='1900-01-01'&&k<='9999-12-31'&&dateKey(new Date(k+'T12:00:00'))===k;
 const count=o=>Object.values(o.days).reduce((n,d)=>n+(d.entries?.length||Number(d.drinks)||Number(!!d.caffeine)),0);
 const name=o=>{try{return o.ct2?.profileName??localStorage.getItem('caffTrackName')??localStorage.getItem('caffTrackPreview5Name')??localStorage.getItem('caffTrackPreview4Name')??localStorage.getItem('caffTrackPreview3Name')??localStorage.getItem('caffTrackPreview2Name')??'';}catch{return '';}};
 const validGoal=v=>v==null||Number.isInteger(v)&&v>=0&&v<=9999;
 const validDrink=d=>object(d)&&typeof d.name==='string'&&
   [d.brand,d.flavor,d.packaging].every(v=>v==null||typeof v==='string')&&
   [d.ounces,d.rating,d.portion,d.fullAmount].every(v=>v==null||Number.isFinite(Number(v)))&&Number.isFinite(Number(d.amount))&&Number(d.amount)>=0&&
   (d.sizes==null||Array.isArray(d.sizes)&&d.sizes.every(s=>object(s)&&Number.isFinite(Number(s.amount))&&(s.ounces==null||Number.isFinite(Number(s.ounces)))))&&
   (d.photoKey==null||typeof d.photoKey==='string'||typeof d.photoKey==='number');
 function validate(o){
  if(!object(o)||!object(o.days)||(o.commitment!=null&&!validDate(o.commitment))||
    (o.myDrinks!=null&&(!Array.isArray(o.myDrinks)||!o.myDrinks.every(validDrink)))||
    !Object.entries(o.days).every(([k,d])=>validDate(k)&&object(d)&&Number.isFinite(Number(d.caffeine??0))&&
     (d.entries==null||Array.isArray(d.entries)&&d.entries.every(validDrink)))||
    (o.ct2!=null&&(!object(o.ct2)||!validGoal(o.ct2.goal)||(o.ct2.profileName!=null&&typeof o.ct2.profileName!=='string')||
    (o.ct2.goalEvents!=null&&(!Array.isArray(o.ct2.goalEvents)||!o.ct2.goalEvents.every(e=>e&&validDate(e.date)&&validGoal(e.goal)))))))
    throw Error('Invalid CaffTrack backup. No data was imported.');
  if(o._photos!=null&&(!object(o._photos)||Object.values(o._photos).some(v=>typeof v!=='string'||!/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(v))))throw Error('Invalid backup photos.');
  return o;
 }
 let fresh=false, ui, raw=null, blocked=false, cursor={}, localNote='', localCopies=[];
 let restoring=false, erasing=false, openTab='import', viewMarkup='';
 // The primary record stays untouched while its historical fields are reviewed.
 // A saved original is deliberately outside all portable/cloud payloads and date rotation.
 let migration=null;
 function migrationWarning(review){
  if(!review?.changes)return '';
  const held=review.quarantined?' Some records need review and are excluded from active totals.':'';
  return 'Older data needed adjustments. '+review.notes.join(', ')+'.'+held;
 }
 function migrationNotice(){
  const container=document.getElementById('ct2-content');
  if(!container||!migration)return;
  let banner=document.getElementById('ct-legacy-review');
  if(!banner){
   banner=document.createElement('button');
   banner.type='button';
   banner.id='ct-legacy-review';
   banner.className='ct2-secondary';
   banner.addEventListener('click',()=>open('import'));
   container.prepend(banner);
  }
  const state=migration.pending?'Saving the original on this device…':migration.error||
   'The original is saved on this device. Review recovery copies.';
  banner.textContent=migrationWarning(migration)+' '+state;
 }
 function load(){
  try{
   raw=localStorage.getItem(KEY);
   if(raw===null){fresh=true;return null;}
   if(raw.length>CTPayload.fileLimit)throw Error('Local record exceeds recovery limits.');
   const source=JSON.parse(raw);
   cursor=readCursor(source._sync);
   const review=CTPayload.ingest(source);
   if(review.changes)migration={notes:review.notes,changes:review.changes,quarantined:review.quarantined,pending:true};
   return records(review.value);
  }catch{blocked=true;fresh=true;return null;}
 }
 function records(source){
  const value=CTPayload.ingest(source).value;
  delete value.schemaVersion;
  delete value._exportedAt;
  delete value._photos;
  return value;
 }
 function readCursor(value){
  if(!object(value))return {};
  return Object.fromEntries(Object.entries(value).filter(([key,field])=>{
   if(key==='time')return Number.isFinite(field);
   if(key==='dirty')return typeof field==='boolean';
   return ['uid','project','revision','backupDate','paused'].includes(key)&&typeof field==='string'&&field.length<=1024;
  }).concat([['enabled',false]]));
 }
 function save(o,replacing=false){
  if(!ui||erasing||(!replacing&&(!o.commitment||blocked)))return;
  try{
   if(localStorage.getItem(KEY)!==raw)throw Error('Data changed in another window. Reload before editing.');
   if(migration?.pending||migration?.error)throw Error('The original must be preserved before saving. Open Import for recovery options.');
   validate(o);
   CTPayload.project(o,true);
   const next={...cursor,dirty:true};
   const serialized=JSON.stringify({...o,_sync:next});
   localStorage.setItem(KEY,serialized);raw=serialized;cursor=next;
  }catch(e){
   if(replacing)throw e;
   if(raw&&!blocked)ui.replace(records(JSON.parse(raw)));
   else ui.replace({days:{},commitment:null,myDrinks:[]});
   ui.refresh();
   alert('Change was not saved. '+(e.name==='QuotaExceededError'?'Storage is full. Export a backup and free up space.':e.message));
   throw e;
  }
  archive(o);status();
 }
 function clean(o){
  const v=copy(o);delete v._sync;delete v._photos;
  v.ct2={...v.ct2,profileName:name(o)};
  return v;
 }
 function refs(o){
  return [[o.ct2,'profilePhotoKey'],...(o.myDrinks||[]).map(d=>[d,'photoKey']),
    ...Object.values(o.days).flatMap(d=>(d.entries||[]).map(e=>[e,'photoKey']))].filter(([d,k])=>d?.[k]!=null);
 }
 async function pack(o){
  const v=CTPayload.project({...o,ct2:{...o.ct2,profileName:name(o)}},true),
   photos=Object.create(null),missing=[];
  for(const [d,k] of refs(v)){
   const key=d[k];if(Object.hasOwn(photos,key))continue;
   const blob=await ui.getPhoto(key);
   if(blob)photos[key]=await ui.imageDataUrl(blob);else missing.push(key);
  }
  if(missing.length&&!await CTDialogs.ask('Some earlier photos are missing on this device. Export all other records and photos?',{title:'Some photos are missing',action:'Export available records'}))return;
  v._photos=CTPayload.photos(photos,v);v._exportedAt=new Date().toISOString();return v;
 }
 async function download(o=ui.read(),original=false,text=raw){
  try{
   let blob,label;
   if(original){
    if(!text||!await CTDialogs.ask('This original record may contain private drink history and account or backup metadata. Keep it private and only open it as text.',{title:'Export private recovery record?',action:'Save original as text'}))return;
    blob=new Blob([text],{type:'text/plain;charset=utf-8'});
    label='original-';
   }else{
    const portable=await pack(o);
    if(!portable)return;
    const json=()=>new Blob([JSON.stringify(portable)],{type:'application/json'});
    blob=json();
    label='backup-';
    if(blob.size>CTPayload.fileLimit){
     if(!await CTDialogs.ask('With photos this backup exceeds the 64 MiB import limit. Keep your photos on this device. Export the records without photos?',{title:'Backup too large',action:'Export without photos'}))return;
     delete portable._photos;
     for(const [record,key] of refs(portable))delete record[key];
     blob=json();
     if(blob.size>CTPayload.fileLimit)throw Error('These records exceed the 64 MiB import limit.');
     label='records-without-photos-';
    }
   }
   const link=document.createElement('a');link.href=URL.createObjectURL(blob);
   link.download='cafftrack-'+label+day()+'-'+Date.now()+(original?'.txt':'.json');link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }catch(e){
   if(!original&&raw&&await CTDialogs.ask('A standard export could not be created. Save the original record for recovery?',{title:'Standard export unavailable',action:'Review recovery export'}))return download(o,true);
   alert('Export failed. '+e.message);
  }
 }
 function local(work){
  return new Promise((resolve,reject)=>{
   const r=indexedDB.open('cafftrack-recovery',1);
   r.onupgradeneeded=()=>r.result.createObjectStore('copies');
   r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Storage blocked'));
   r.onsuccess=()=>{
    const db=r.result,tx=db.transaction('copies','readwrite'),store=tx.objectStore('copies');
    let result;
    try{result=work(store);}catch(err){tx.abort();db.close();reject(err);return;}
    tx.oncomplete=()=>{db.close();resolve(result?.result);};
    tx.onabort=()=>{db.close();reject(tx.error);};
   };
  });
 }
 async function retainOriginal(text){
  // A stable digest avoids accumulating duplicate copies on every reload.
  const digest=crypto.subtle&&await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  const key='original-'+(digest?Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''):id());
  const record={time:Date.now(),key,original:text};
  try{
   await local(store=>{
    const prior=store.get(key);
    prior.onsuccess=()=>{if(!prior.result)store.put(record,key);};
   });
  }catch{
   // Some private browsers provide local storage but no IndexedDB.
   localStorage.setItem('caffTrackRecoveryOriginal:'+key,JSON.stringify(record));
  }
 }
 async function preservePrimary(){
  if(!migration)return;
  migration.pending=true;
  try{
   await retainOriginal(raw);
   migration.error='';
  }catch{
   migration.error='Unable to keep a recovery copy. Saving is paused. Open Import to export the original and retry.';
  }finally{
   migration.pending=false;
   migrationNotice();
   drawPanel();
  }
 }
 function preserveReplacedCopy(store,key,preReset=false){
  const previous=store.get(key);
  previous.onsuccess=()=>{
   const record=previous.result;
   if(!record)return;
   if(preReset)store.put({...record,key:'preReset'},'preReset');
   // A dated legacy copy may itself contain fields which would be lost on rotation.
   try{if(!CTPayload.ingest(record.data).changes)return;}catch{}
   const savedKey='original-'+id();
   store.put({time:record.time,key:savedKey,original:JSON.stringify(record.data)},savedKey);
  };
 }
 async function archive(o,key=day()){
  if(!o.commitment||blocked||erasing||!count(o))return;
  const record={time:Date.now(),data:clean(o),key};
  try{
   await local(store=>{
    if(fresh)preserveReplacedCopy(store,'preReset');
    preserveReplacedCopy(store,key,fresh);
    store.put(record,key);
    const req=store.getAllKeys();
    req.onsuccess=()=>req.result.filter(validDate).sort().reverse().slice(7).forEach(k=>{
     preserveReplacedCopy(store,k);
     store.delete(k);
    });
   });
   fresh=false;localNote='';
  }catch{localNote='Local recovery copy unavailable. Export a JSON backup.';}
  status();
 }
 async function restore(obj,source='this backup',text){
  if(restoring||erasing)return alert('Wait until the current backup finishes.');
  const review=CTPayload.ingest(obj);
  const next=validate(review.value),before=raw;
  const warning=review.changes?'\n\n'+migrationWarning(review)+' A private original will be kept under Import.':'';
  if(!count(next)&&(count(ui.read())||(!next.commitment&&!next.myDrinks?.length)))throw Error('This backup is empty.');
  const latest=Object.keys(next.days).filter(k=>next.days[k].entries?.length||next.days[k].caffeine).sort().at(-1);
  const total=next.myDrinks?.length||0;
  if(!await CTDialogs.ask(`Restore ${source} with ${logCount(count(next))}${latest?' through '+latest:''} and ${total} saved drinks?\n\nThis replaces this browser’s history, saved drinks, limits and settings. Export your current data first if you want to keep it. Automatic backups stay paused until you enable them again.${warning}`,{title:'Restore this backup?',action:'Restore backup'}))return;
  if(restoring||raw!==before)return alert('Records changed while confirming. Review the backup and try again.');
  restoring=true;
  const previous=ui.read(),oldCursor=cursor;let missing=0;
  try{
   if(migration?.pending||migration?.error)throw Error('Save the original first. Open Import for recovery options.');
   if(review.changes)await retainOriginal(text??JSON.stringify(obj));
   if(before!==null){
    if(blocked){if(!await CTDialogs.ask('The saved data could not be read. Export the original first if needed. Replace it now?',{title:'Replace unreadable data?',action:'Replace records'}))return;}
    else if(previous.commitment||count(previous)){
     await local(store=>{
      preserveReplacedCopy(store,'before');
      store.put({key:'before',time:Date.now(),data:clean(previous)},'before');
     });
    }
   }
   const photos=next._photos||{},remap=new Map();
   for(const [d,k] of refs(next)){
    const key=String(d[k]);
    if(!Object.hasOwn(photos,key)){
     if(!await ui.getPhoto(d[k])){missing++;delete d[k];}
     continue;
    }
    if(!remap.has(key)){
     const newKey=id();
     await ui.savePhoto(photos[key],newKey);
     remap.set(key,newKey);
    }
    d[k]=remap.get(key);
   }
   if(missing&&!await CTDialogs.ask('Some photos are unavailable. Restore the other photos and records anyway?',{title:'Some photos are unavailable',action:'Restore available records'}))return;
   delete next._sync;delete next._photos;delete next._exportedAt;
   if(raw!==before||localStorage.getItem(KEY)!==before)throw Error('Records changed during restore. Please retry.');
   if(!next.commitment)next.commitment=Object.keys(next.days).sort()[0]||day();
   cursor={paused:'Review your restored history before enabling automatic backups.'};
   ui.replace(next);save(ui.read(),true);if(blocked){blocked=false;archive(ui.read());}
   migration=review.changes?{notes:review.notes,changes:review.changes,quarantined:review.quarantined,pending:false}:null;
   ui.refresh();
   alert('Restored on this device. Review your history before enabling automatic backups.'+warning);
  }catch(e){if(raw===before){cursor=oldCursor;ui.replace(previous);}throw e;}
  finally{restoring=false;status();}
 }
 async function importFile(file){
  if(!file)return;
  try{
   if(file.size>CTPayload.fileLimit)throw Error('The file exceeds the 64 MiB recovery limit.');
   const text=await file.text();
   await restore(JSON.parse(text),'the selected JSON file',text);
  }catch(e){alert('Restore failed. '+e.message);}
 }
 // A marker from an earlier client still blocks erasure. Only that client can
 // confirm the withdrawal. Never silently remove a pending marker here.
 const withdrawalPrefix='caffTrackWithdrawal:';
 function anyWithdrawal(){
  try{return Object.keys(localStorage).some(key=>key.startsWith(withdrawalPrefix));}
  catch{return true;}
 }
 function withdrawalMessage(){
  return anyWithdrawal()?'An earlier backup withdrawal is still pending. Contact CaffTrack support for help completing it.':'';
 }
 function dashboardPrompt(){
  const heading=document.querySelector('#ct2-content .ct2-header');
  if(!heading)return;
  const message=withdrawalMessage();
  let prompt=document.getElementById('ct31-backup-prompt');
  if(!message){prompt?.remove();return;}
  if(!prompt){
   prompt=document.createElement('section');
   prompt.id='ct31-backup-prompt';
   prompt.setAttribute('aria-live','polite');
   const text=document.createElement('p'), action=document.createElement('button');
   action.type='button';
   action.className='ct2-secondary';
   action.addEventListener('click',()=>open('import'));
   prompt.append(text,action);
   heading.after(prompt);
  }
  prompt.querySelector('p').textContent=message;
  prompt.querySelector('button').textContent='Review withdrawal';
 }
 function status(){
  migrationNotice();
  dashboardPrompt();
  const summary=blocked?'Recovery needed':'Local only';
  document.querySelectorAll('[data-backup-summary]').forEach(node=>node.textContent=localNote?'Backup warning':summary);
  const target=document.querySelector('#ct21-status');
  if(target)target.textContent=[withdrawalMessage(),localNote].filter(Boolean).join(' ');
 }
 function panel(){return document.getElementById('ct21-panel');}
 const tabs={import:'Import',export:'Export'};
 function button(cmd,title,primary=false,disabled=false){
  return `<button type="button" class="${primary?'ct2-primary':'ct2-secondary'}" data-backup="${cmd}" ${disabled?'disabled':''}>${ui.esc(title)}</button>`;
 }
 function importPanel(){
  return `<p>Restore a CaffTrack JSON backup from Files. This replaces local records. Export your current records first if you want to keep them.</p>
   <div class="ct22-file-field"><label class="ct22-file-picker"><span class="ct22-file-icon" aria-hidden="true">⇧</span><span class="ct22-file-copy"><strong>Choose backup file</strong><small>JSON backup from Files</small></span><input type="file" id="ct2-import-recovery" accept=".json,application/json" aria-label="Choose backup file"></label></div>
   ${migration?.error?button('original','Export private original as text')+button('retry-original','Retry saving original'):''}
   <div id="ct25-local-copies"></div>`;
 }
 function drawLocalCopies(view){
  const box=view.querySelector('#ct25-local-copies');
  if(!box)return;
  const copies=localCopies.map((r,i)=>{
   const labels=new Map([['preReset','Before restart'],['before','Before restore'],['caffTrackPre2Backup','Before 2.0'],['caffTrackBeforeImport','Before import']]);
   const title=labels.get(r.key)||(r.original?'Original before migration':'Daily recovery copy');
   const detail=r.readable?logCount(r.count):'Private recovery only';
   const restore=r.readable?`<button type="button" class="ct22-recovery-copy" data-backup="local-${i}"><span><strong>${title}</strong><small>${ui.esc(stamp(r.time))} · ${detail}</small></span><b>Restore</b></button>`:'';
   const fallback=r.original||!r.readable?button('raw-'+i,'Save private original as text · '+stamp(r.time)):'';
   return restore+fallback;
  }).join('');
  box.innerHTML=copies?'<h3>Local recovery copies</h3>'+copies:'';
 }
 function exportPanel(){
  return '<p>Save a JSON copy of your history, settings and available photos to Files. Keep the file private.</p>'+
   (blocked&&raw?button('original','Export unreadable original',true):
   ui.read().commitment?button('export','Export JSON with photos',true):'<p>Start tracking or restore a backup to export your records.</p>');
 }
 function drawPanel(){
  const view=panel();
  if(view){
   const section=view.querySelector('#ct21-tab-content');
   const markup=openTab==='import'?importPanel():exportPanel();
   if(markup!==viewMarkup){
    section.innerHTML=markup;viewMarkup=markup;
   }
   if(openTab==='import')drawLocalCopies(view);
   section.setAttribute('aria-labelledby','ct21-tab-'+openTab);
   for(const node of view.querySelectorAll('[role="tab"]')){
    const selected=node.id==='ct21-tab-'+openTab;
    node.setAttribute('aria-selected',String(selected));node.tabIndex=selected?0:-1;
   }
  }
  status();
 }
 async function getLocalCopies(){
  let list=[];
  try{list=await local(s=>s.getAll());}catch{localNote='Recovery storage unavailable.';}
  try{
   for(const key of Object.keys(localStorage)){
    if(key.startsWith('caffTrackRecoveryOriginal:'))list.push(JSON.parse(localStorage.getItem(key)));
   }
  }catch{localNote='Some private original records are unavailable.';}
  localCopies=[];
  function append(key,time,input,original){
   const record={key,time:Number(time)||0,original};
   try{
    record.data=original?JSON.parse(original):input;
    const reviewed=CTPayload.ingest(record.data).value;
    record.count=count(reviewed);
    record.readable=record.count>0||!!reviewed.myDrinks?.length||!!reviewed.commitment;
   }catch{record.readable=false;}
   localCopies.push(record);
  }
  for(const copy of list){
   if(!object(copy)||typeof copy.key!=='string')continue;
   append(copy.key,copy.time,copy.data,copy.original);
  }
  for(const key of ['caffTrackBeforeImport','caffTrackPre2Backup']){
   try{
    const text=localStorage.getItem(key);
    if(text!==null)append(key,0,null,text);
   }catch{localNote='Earlier recovery data is unavailable.';}
  }
  localCopies.sort((a,b)=>b.time-a.time);
  drawPanel();
 }
 function showLocalOnboarding(){
  const form=document.getElementById('ct7-onboard-form');
  if(blocked||!form)return;
  form.hidden=false;
  document.getElementById('commitmentName')?.focus();
 }
 async function selectTab(tab){
  if(!Object.hasOwn(tabs,tab))tab='import';
  openTab=tab;drawPanel();
  if(tab==='import')await getLocalCopies();
 }
 async function open(tab='import'){
  if(!Object.hasOwn(tabs,tab))tab='import';
  openTab=tab;viewMarkup='';
  ui.showSheet(ui.sheetHeader('Backups & recovery')+`<div id="ct21-panel">
   <div class="ct25-backup-tabs" role="tablist" aria-label="Backups and recovery">
    ${Object.entries(tabs).map(([key,label])=>`<button type="button" role="tab" id="ct21-tab-${key}" aria-controls="ct21-tab-content" data-backup="tab-${key}">${label}</button>`).join('')}
   </div>
   <p id="ct21-status" role="status"></p><section id="ct21-tab-content" role="tabpanel"></section>
  </div>`);
  const view=panel();
  view.onchange=e=>{
   if(e.target.id==='ct2-import-recovery'&&e.target.files?.[0])importFile(e.target.files[0]);
  };
  view.onkeydown=e=>{
   if(e.target.getAttribute('role')!=='tab'||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   const keys=Object.keys(tabs),index=keys.indexOf(openTab);
   const next=e.key==='Home'?0:e.key==='End'?keys.length-1:(index+(e.key==='ArrowRight'?1:-1)+keys.length)%keys.length;
   selectTab(keys[next]);document.getElementById('ct21-tab-'+keys[next]).focus();
  };
  view.onclick=async e=>{
   const cmd=e.target.closest('[data-backup]')?.dataset.backup;if(!cmd)return;
   try{
    if(cmd.startsWith('tab-')){await selectTab(cmd.slice(4));return;}
    if(cmd==='export')await download();
    if(cmd==='original')await download(null,true);
    if(cmd==='retry-original'){await preservePrimary();await getLocalCopies();}
    if(cmd.startsWith('raw-')){
     const selected=localCopies[Number(cmd.slice(4))];
     if(selected)await download(null,true,selected.original??JSON.stringify(selected.data));
    }
    if(cmd.startsWith('local-')){
     const selected=localCopies[Number(cmd.slice(6))];
     if(selected?.readable)await restore(selected.data,'the local recovery copy',selected.original);
    }
   }catch(err){alert(err.message);}
  };
  selectTab(tab);
  document.getElementById('ct21-tab-'+tab).focus();
 }
 const erasureKey='caffTrackErasurePending',sessionLock='cafftrack-local-storage';
 let releaseSession,sessionActive;
 function showErasure(message,retry=false){
  document.documentElement.setAttribute('data-ct-locked','');
  const screen=document.getElementById('ct29-startup');
  screen.hidden=false;screen.textContent=message;
  if(retry){
   const button=document.createElement('button');
   button.type='button';
   button.textContent='Resume local erasure';
   button.addEventListener('click',()=>eraseDevice(true));
   screen.append(button);
  }
 }
 function startSession(startApp){
  const begin=()=>{
   let marker;
   try{marker=localStorage.getItem(erasureKey);}catch{}
   if(marker){
    showErasure('Local erasure is incomplete. Close other CaffTrack tabs and resume to finish removing local records.',true);
    return;
   }
   startApp();
  };
  if(!navigator.locks)return begin();
  // Other sessions hold shared locks so cleanup cannot race their writes.
  sessionActive=navigator.locks.request(sessionLock,{mode:'shared'},()=>new Promise(resolve=>{
   releaseSession=resolve;
   begin();
  }));
 }
 async function removeDeviceData(){
  if(anyWithdrawal())throw Error('Confirm all pending withdrawals before erasing this device.');
  const project='local';
  const previous=localStorage.getItem(erasureKey);
  if(previous&&previous!==project)throw Error('Reopen the original CaffTrack project to finish erasing its sign-in.');
  localStorage.setItem(erasureKey,project);
  showErasure('Erasing local CaffTrack records…');
  const databases=['cafftrack-recovery',...[2,3,4,5,6].map(version=>'cafftrack-photos-v'+version)];
  for(const name of databases){
   await new Promise((resolve,reject)=>{
    const req=indexedDB.deleteDatabase(name);
    req.onsuccess=resolve;
    req.onerror=()=>reject(Error('This browser could not erase '+name+'.'));
    req.onblocked=()=>showErasure('Close other CaffTrack tabs or apps. Waiting for access to finish local erasure…');
   });
  }
  if('caches' in window){
   const scope=new URL('./',location.href).href;
   for(const name of await caches.keys()){
    if(!name.startsWith('cafftrack-'))continue;
    const cache=await caches.open(name);
    for(const entry of await cache.keys())if(entry.url.startsWith(scope))await cache.delete(entry);
    if(!(await cache.keys()).length)await caches.delete(name);
   }
   const registration=await navigator.serviceWorker?.getRegistration();
   if(registration?.scope===scope)await registration.unregister();
  }
  if(anyWithdrawal())throw Error('A withdrawal request still needs confirmation.');
  for(const storage of [localStorage,sessionStorage]){
   for(const key of Object.keys(storage)){
    if(!key.startsWith('caffTrack')||key===erasureKey||key.startsWith(withdrawalPrefix))continue;
    storage.removeItem(key);
    if(storage.getItem(key)!==null)throw Error('Local storage could not be cleared.');
   }
  }
  localStorage.removeItem(erasureKey);
  location.reload();
 }
 async function eraseDevice(resuming=false){
  if(erasing||restoring||migration?.pending)return alert('Wait for the current connection, backup or restore to finish.');
  if(anyWithdrawal())return alert('An earlier backup withdrawal is still pending. Contact CaffTrack support before erasing this device.');
  if(!navigator.locks)return alert('This browser cannot verify that other CaffTrack tabs are closed. Use a supported secure browser to erase local data.');
  if(!resuming&&!await CTDialogs.ask('Erase CaffTrack history, photos, settings, recovery copies and legal acceptance from this browser? Close other CaffTrack tabs first. Save an export if you want to keep your records. Files you already exported will remain.',{title:'Erase this device?',action:'Erase local data',destructive:true}))return;
  if(erasing||restoring||anyWithdrawal())return;
  erasing=true;
  releaseSession?.();
  try{
   await sessionActive;
   await navigator.locks.request(sessionLock,{ifAvailable:true},async lock=>{
    if(!lock)throw Error('Close other CaffTrack tabs or windows and try again.');
    await removeDeviceData();
   });
  }catch(error){
   alert('Local erasure did not finish. '+error.message);
   location.reload();
  }
 }
 function start(api){
  ui=api;
  document.getElementById('ct21-recover').onclick=()=>open('import');
  const localButton=document.getElementById('ct25-local-start');
  if(localButton)localButton.onclick=showLocalOnboarding;
  if(blocked){
   if(localButton)localButton.hidden=true;
   document.getElementById('ct7-onboard-form').hidden=true;
   document.querySelector('.ct7-welcome-desc').textContent='Your saved data could not be read. New saves are paused. Export the original before restoring a backup.';
  }
  if(migration)preservePrimary();
  if(!blocked&&ui.read().commitment&&count(ui.read()))archive(ui.read());
  if(fresh&&!blocked){
   local(s=>s.getAll()).then(list=>{
    const n=list.filter(r=>r?.data||r?.original).length;
    const btn=document.getElementById('ct21-recover');
    if(n&&btn&&!ui.read().commitment)btn.textContent='Restore saved history ('+n+(n===1?' copy':' copies')+')';
   }).catch(()=>{});
  }
  window.addEventListener('storage',event=>{
   if(event.key?.startsWith(withdrawalPrefix))drawPanel();
  });
 }
 return {id,name,load,start,save,status,download,open,importFile,eraseDevice,startSession};
})();
