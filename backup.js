'use strict';
// The live record and its sync cursor are written together. On a failed read never
// initialize a replacement record. Snapshots reference immutable local photo IDs.
const CTBackup = (() => {
 // This public build remains local-only even if a browser serves an older config file.
 const KEY='caffTrackData', config=null;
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
 let fresh=false,ui,raw=null,blocked=false,cursor={},localNote='',notice='',localCopies=[],server=null,user=null,remote=null,
     snapshots=[],busy=false,timer,loading=false,restoring=false,ready=false,attempt=0,
     deleting=false,erasing=false,openTab='cloud',viewMarkup='',review=0,cloudState=null,consentDraft=null,
     automaticSession=null,uploadNonce=0;
 const pending=new Map(),withdrawals=new Set(),confirmedWithdrawals=new Set(),conflictedWithdrawals=new Set();
 const cachedAccountKey='caffTrackCloudAccount:'+config?.projectId;
 const leaseKey='caffTrackAutomaticSession:'+config?.projectId;
 function readJson(storage,key){try{return JSON.parse(storage().getItem(key));}catch{return null;}}
 function cachedAccount(){
  const account=readJson(()=>localStorage,cachedAccountKey);
  return typeof account?.uid==='string'&&account.uid.length<=128?account:null;
 }
 const pendingKey=uid=>'caffTrackWithdrawal:'+JSON.stringify([config?.projectId,uid]);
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
  archive(o);schedule();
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
 async function pack(o,manual=false){
  const v=CTPayload.project({...o,ct2:{...o.ct2,profileName:name(o)}},true),
   photos=Object.create(null),missing=[];
  for(const [d,k] of refs(v)){
   const key=d[k];if(Object.hasOwn(photos,key))continue;
   const blob=await ui.getPhoto(key);
   if(blob)photos[key]=await ui.imageDataUrl(blob);else missing.push(key);
  }
  if(missing.length&&manual&&!await CTDialogs.ask('Some earlier photos are missing on this device. Export all other records and photos?',{title:'Some photos are missing',action:'Export available records'}))return;
  if(missing.length&&!manual)throw Object.assign(
   Error('Some photos are unavailable. Export your records or restore the missing photos before resuming.'),{code:'missing-photos'});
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
    const portable=await pack(o,true);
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
  if(restoring||busy||erasing)return alert('Wait until the current backup finishes.');
  const review=CTPayload.ingest(obj);
  const next=validate(review.value),before=raw;
  const warning=review.changes?'\n\n'+migrationWarning(review)+' A private original will be kept under Import.':'';
  if(!count(next)&&(count(ui.read())||(!next.commitment&&!next.myDrinks?.length)))throw Error('This backup is empty.');
  const latest=Object.keys(next.days).filter(k=>next.days[k].entries?.length||next.days[k].caffeine).sort().at(-1);
  const total=next.myDrinks?.length||0;
  if(!await CTDialogs.ask(`Restore ${source} with ${logCount(count(next))}${latest?' through '+latest:''} and ${total} saved drinks?\n\nThis replaces this browser’s history, saved drinks, limits and settings. Export your current data first if you want to keep it. Automatic backups stay paused until you enable them again.${warning}`,{title:'Restore this backup?',action:'Restore backup'}))return;
  if(restoring||busy||raw!==before)return alert('Records changed while confirming. Review the backup and try again.');
  restoring=true;disarm();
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
   notice='Restored on this device. Review your history before enabling automatic backups.'+warning;ui.refresh();
   alert(notice);
  }catch(e){if(raw===before){cursor=oldCursor;ui.replace(previous);}throw e;}
  finally{restoring=false;schedule();}
 }
 async function importFile(file){
  if(!file)return;
  try{
   if(file.size>CTPayload.fileLimit)throw Error('The file exceeds the 64 MiB recovery limit.');
   const text=await file.text();
   await restore(JSON.parse(text),'the selected JSON file',text);
  }catch(e){alert('Restore failed. '+e.message);}
 }
 function currentRecord(){try{return localStorage.getItem(KEY)===raw;}catch{return false;}}
 const withdrawalPrefix='caffTrackWithdrawal:';
 function withdrawalTarget(uid) {
  if(!uid)return null;
  if(pending.has(uid))return pending.get(uid);
  const key=pendingKey(uid);
  try{
   const value=localStorage.getItem(key);
   if(value===null)return null;
   // A legacy marker has no trustworthy permission epoch. Force a fresh review
   // if the server still reports active consent.
   const target=readJson(()=>localStorage,key);
   return object(target)&&Object.hasOwn(target,'epoch')&&Object.hasOwn(target,'generation')
    ?target:{epoch:null,generation:null};
  }catch{return {epoch:null,generation:null};}
 }
 function pendingWithdrawal(uid=user?.uid||cachedAccount()?.uid){return !!withdrawalTarget(uid);}
 function anyWithdrawal(){
  if(pending.size)return true;
  try{return Object.keys(localStorage).some(key=>key.startsWith(withdrawalPrefix));}
  catch{return true;}
 }
 function withdrawalMessage(){
  if(!config)return anyWithdrawal()?'An earlier backup withdrawal is still pending. Contact CaffTrack support for help completing it.':'';
  const uid=user?.uid||cachedAccount()?.uid;
  if(!pendingWithdrawal(uid)){
   return anyWithdrawal()?'Withdrawal pending for another sign-in. Connect with the original Google account and project to confirm it. Other devices may still upload.':'';
  }
  if(confirmedWithdrawals.has(uid))return 'Account-wide withdrawal confirmed. This browser could not clear the local retry marker.';
  if(conflictedWithdrawals.has(uid))return 'Consent changed on another device. Review the new permission and confirm withdrawal again. Uploads on other devices may continue.';
  const next=!navigator.onLine?'Reconnect to complete withdrawal.':!server?'Reconnect to Firebase to complete withdrawal.':
   !user?'Sign in with the original Google account to complete withdrawal.':'Keep CaffTrack open until the server confirms your request.';
  return 'Withdrawal pending. This device is paused. Other devices may continue until the server confirms withdrawal. '+next;
 }
 function disarm(){
  clearTimeout(timer);automaticSession=null;uploadNonce++;
  try{sessionStorage.removeItem(leaseKey);}catch{}
 }
 function linked(){
  return !!user&&automaticSession?.uid===user.uid&&!pendingWithdrawal(user.uid);
 }
 function storeCursor(next){
  if(raw&&!blocked){
   if(!currentRecord())throw Error('Local records changed in another tab. Reload before changing backup settings.');
   const record=JSON.stringify({...JSON.parse(raw),_sync:next});
   try{localStorage.setItem(KEY,record);}
   catch(e){throw Object.assign(Error('This browser could not save backup settings. Automatic uploads are paused.'),{code:'backup-storage'});}
   raw=record;
  }
  cursor=next;
 }
 function pause(reason){
  disarm();
  const next={...cursor,enabled:false,paused:reason};
  try{storeCursor(next);}
  catch(e){cursor=next;notice=e.message;}
 }
 function automaticStatus(){
  const withdrawal=withdrawalMessage();
  if(withdrawal)return withdrawal;
  if(!config)return 'Backups and recovery use files on this device.';
  if(!navigator.onLine)return 'Offline. Local tracking remains available.';
  if(cloudState?.supported===false)return 'This project needs the R6 Firestore rules before it can accept R6 writes.';
  if(!server)return loading?'Connecting to Firebase…':'Connect to Firebase to check cloud backups. Local import and export are always available.';
  if(!user)return 'Sign in with Google to check your account or confirm withdrawal.';
  if(deleting)return 'Deletion is incomplete. Resume deletion to remove all backup data.';
  if(busy)return 'Working with your cloud backups…';
  if(blocked)return 'Local recovery is needed before uploading. Open Import to restore a backup.';
  if(migration?.pending||migration?.error)return 'Backups are paused until the original records are saved. Open Import to review recovery options.';
  if(!linked()){
   if(!ui.read().commitment||!count(ui.read()))return 'Automatic backups are off. Log or restore a drink before uploading.';
   const reason=cursor.project===config.projectId&&cursor.uid===user.uid||!cursor.uid?cursor.paused:'';
   return reason
    ? 'Automatic backups paused. '+reason+' Choose Enable automatic backups when ready.'
    : 'Automatic backups are off. Choose Enable automatic backups to start.';
  }
  if(!ready)return 'Waiting to check cloud history. Choose Refresh cloud backups if needed.';
  return cursor.dirty?'Automatic backup pending. Keep CaffTrack open and online.':'Automatic backups are on.';
 }
 function lastUpload(){
  const time=user&&cursor.uid===user.uid&&cursor.project===config?.projectId&&cursor.time
   ||snapshots.find(item=>item.latest)?.savedAt;
  return time?'Last successful upload: '+stamp(time):'';
 }
 function dashboardPrompt(){
  const heading=document.querySelector('#ct2-content .ct2-header');
  if(!heading)return;
  const message=withdrawalMessage();
  const resume=!message&&user&&ready&&cloudState?.supported&&cloudState.autoEnabled&&!linked()
    && !deleting&&!blocked&&!busy&&ui.read().commitment&&count(ui.read())
    && !(cursor.uid===user.uid&&cursor.paused);
  let prompt=document.getElementById('ct31-backup-prompt');
  if(!message&&!resume){prompt?.remove();return;}
  if(!prompt){
   prompt=document.createElement('section');
   prompt.id='ct31-backup-prompt';
   prompt.setAttribute('aria-live','polite');
   const text=document.createElement('p'), action=document.createElement('button');
   action.type='button';
   action.className='ct2-secondary';
   action.addEventListener('click',()=>open('cloud'));
   prompt.append(text,action);
   heading.after(prompt);
  }
  prompt.querySelector('p').textContent=message||'Automatic backups are paused on this device. '+lastUpload();
  prompt.querySelector('button').textContent=message?'Review withdrawal':'Resume backups';
 }
 function status(){
  migrationNotice();
  dashboardPrompt();
  const summary=blocked?'Recovery needed':!config?'Local only':!navigator.onLine?'Offline':!user?'Signed out':deleting?'Deletion incomplete':busy?'Working…':!linked()?'Automatic backups off':cursor.dirty?'Backup pending':cursor.time?stamp(cursor.time):'Automatic backups on';
  document.querySelectorAll('[data-backup-summary]').forEach(node=>node.textContent=localNote?'Backup warning':summary);
  const target=document.querySelector('#ct21-status');
  if(target)target.textContent=openTab==='cloud'
   ? [automaticStatus(),lastUpload(),notice].filter(Boolean).join(' ')
   : [withdrawalMessage(),localNote].filter(Boolean).join(' ');
 }
 function schedule(delay=650){
  clearTimeout(timer);status();
  if(!blocked&&linked()&&!deleting&&navigator.onLine&&(cursor.dirty||cursor.backupDate!==day())){
   timer=setTimeout(async()=>{
    if(!ready)await refreshCloud();
    if(ready)await upload('automatic');
    else if(linked())schedule(Math.min(300000,5000*2**Math.min(6,attempt++)));
   },delay);
  }
 }
 function canWrite(){
  return !!user&&ready&&cloudState?.supported&&!blocked&&!busy&&!restoring&&!deleting&&!erasing
   && !migration?.pending&&!migration?.error
   && !pendingWithdrawal()&&navigator.onLine&&ui.read().commitment&&count(ui.read())>0;
 }
 async function backUpNow(){
  if(!canWrite())return;
  if(!linked())return requestConsent('manual');
  const uid=user.uid, session=automaticSession;
  await refreshCloud();
  if(user?.uid!==uid||!canWrite())return;
  if(linked()&&automaticSession===session&&cloudState.autoEnabled
   && cloudState.generation===session.generation&&cloudState.epoch===session.epoch){
   return upload('manual');
  }
  return requestConsent('manual');
 }
 async function requestConsent(kind){
  if(!canWrite())return;
  const uid=user.uid,nonce=uploadNonce;
  busy=true;notice='';drawPanel();
  try{
   const offered=await server.consentContext(uid);
   if(user?.uid!==uid||uploadNonce!==nonce||pendingWithdrawal())return;
   consentDraft={...offered,kind,uid,email:user.email||'this Google account',checked:false};
  }catch(e){notice=e.message;}
  finally{busy=false;drawPanel();if(consentDraft)panel()?.querySelector('#ct26-consent-checkbox')?.focus();}
 }
 async function upload(kind,draft=null){
  if(!canWrite()||(!draft&&!linked()))return;
  if(draft&&(!draft.checked||draft.uid!==user.uid||draft.kind!==kind))return;
  if(!raw||!currentRecord()){
   pause('Local history changed. Reload before backing up.');status();return;
  }
  const uid=user.uid,base=draft?draft.base:cursor.revision||null,nonce=uploadNonce;
  const admissible=()=>user?.uid===uid&&nonce===uploadNonce&&!pendingWithdrawal(uid)&&navigator.onLine;
  consentDraft=null;busy=true;notice='';clearTimeout(timer);drawPanel();
  let retry=0;
  try{
   if(draft)await server.reauthenticate(uid);
   if(!admissible())return;
   const authz=draft?await server.authorize(uid,draft,kind):automaticSession;
   if(!admissible())return;
   if(draft&&kind==='automatic'){
    const same=cursor.uid===uid&&cursor.project===config.projectId;
    storeCursor({uid,project:config.projectId,revision:base,enabled:false,dirty:true,time:same?cursor.time:undefined});
    automaticSession={...authz,uid};
    try{sessionStorage.setItem(leaseKey,JSON.stringify(automaticSession));}catch{}
   }
   const sent=raw,backupDate=day(),body=await pack(ui.read());
   if(!admissible()||!currentRecord())return;
   const revision=await server.write(uid,authz,base,backupDate,body,kind,admissible);
   if(!admissible())return;
   storeCursor({uid,project:config.projectId,enabled:false,revision,backupDate,time:Date.now(),dirty:raw!==sent});
   attempt=0;
   notice=cursor.dirty?'Backup confirmed. Newer changes are still on this device.':'Backup confirmed.';
   if(server.cleanupPending)notice+=' Old backup parts still need cleanup.';
   retry=cursor.dirty?650:0;
  }catch(e){
   if(admissible()){
    notice=e.message;
    if(e.code==='conflict')pause('A newer backup exists. Review Cloud backups and choose which history to keep.');
    else if(e.code==='backup-generation'||e.code==='permission-denied')pause('Cloud authorization changed. Refresh cloud backups and choose again.');
    else if(e.code==='missing-photos'||e.code==='backup-storage')pause(e.message);
    else if(e.code==='backup-trigger-rules')retry=cursor.dirty?650:0;
    else if(linked())retry=Math.min(300000,5000*2**Math.min(6,attempt++));
   }
  }finally{
   busy=false;
   await refreshCloud();
   if(retry)schedule(retry);
  }
 }
 async function confirmWithdrawal(uid){
  if(erasing||user?.uid!==uid||!pendingWithdrawal(uid)||!navigator.onLine||withdrawals.has(uid))return;
  withdrawals.add(uid);drawPanel();
  try{
   const requested=withdrawalTarget(uid);
   if(!confirmedWithdrawals.has(uid))await server.withdraw(uid,requested);
   // Do not remove a newer request from another tab.
   if(withdrawalTarget(uid)?.request!==requested.request)return;
   confirmedWithdrawals.add(uid);
   localStorage.removeItem(pendingKey(uid));
   pending.delete(uid);confirmedWithdrawals.delete(uid);conflictedWithdrawals.delete(uid);
   if(user?.uid===uid)notice='Account-wide withdrawal confirmed. Existing cloud copies were kept.';
  }catch(e){
   if(e.code==='withdrawal-conflict')conflictedWithdrawals.add(uid);
   if(user?.uid===uid)notice=confirmedWithdrawals.has(uid)?e.message:'The server has not confirmed withdrawal. Reconnect or retry. '+e.message;
  }finally{
   withdrawals.delete(uid);
   if(user?.uid===uid)await refreshCloud();
  }
 }
 async function withdrawCloud(){
  const cached=cachedAccount();
  const state=cloudState||(cached?.uid===user?.uid?cached:null);
  const account=user?{uid:user.uid,generation:state?.generation,epoch:state?.epoch}:cached;
  if(!account||deleting||erasing)return;
  const {uid}=account;
  if(!pendingWithdrawal(uid)||conflictedWithdrawals.has(uid)){
   if(!await CTDialogs.ask(`Withdraw automatic backup consent for ${user?.email||'this Google account'} on all devices? Existing copies will remain. An offline request pauses this device immediately. Other devices may continue until the server confirms it.`,{title:'Withdraw automatic backup consent?',action:'Withdraw consent'}))return;
   if((user?.uid||cachedAccount()?.uid)!==uid||deleting)return;
   stopForWithdrawal();
   const target={generation:account.generation??null,epoch:account.epoch??null,request:id()};
   pending.set(uid,target);conflictedWithdrawals.delete(uid);
   try{
    localStorage.setItem(pendingKey(uid),JSON.stringify(target));
    pending.delete(uid);
   }catch{notice='This browser could not save the pending request. Keep CaffTrack open and retry online.';}
  }
  drawPanel();
  await confirmWithdrawal(uid);
 }
 function stopForWithdrawal(){
  consentDraft=null;
  disarm();
 }
 function panel(){return document.getElementById('ct21-panel');}
 const tabs={import:'Import',export:'Export'};
 function button(cmd,title,primary=false,disabled=false){
  return `<button type="button" class="${primary?'ct2-primary':'ct2-secondary'}" data-backup="${cmd}" ${disabled?'disabled':''}>${ui.esc(title)}</button>`;
 }
 function cloudCards(){
  if(!snapshots.length)return ready?'<p>No cloud backups for this account.</p>':'';
  return `<ul class="ct25-backup-list">${snapshots.map(item=>{
   const type=item.kind==='manual'?'Manual':item.kind==='automatic'?'Automatic':'Backup type unknown';
   const date=item.savedAt?stamp(item.savedAt):`${item.date} · Time unavailable`;
   return `<li><div><strong>${ui.esc(date)}</strong><small>${ui.esc(type)} · ${ui.esc(logCount(item.count))}${item.latest?' · Latest':''}</small></div>
    ${button('cloud-'+encodeURIComponent(item.revision),'Restore',false,busy||restoring||!navigator.onLine)}
   </li>`;
  }).join('')}</ul>`;
 }
 const autoConsent='I consent to CaffTrack collecting the listed data and storing it with Google Firebase for automatic cloud backup and recovery while the app is open and online. I can withdraw consent in Backups & recovery.';
 const manualConsent='I consent to CaffTrack collecting the listed data and storing it with Google Firebase for this one-time cloud backup and recovery. This does not enable automatic backups.';
 function consentPanel(draft){
  const auto=draft.kind==='automatic';
  return `<section class="ct26-consent" aria-labelledby="ct26-consent-title">
   <h3 id="ct26-consent-title">${auto?'Enable automatic backups':'Create a manual backup'}</h3>
   <p>Google account: <strong>${ui.esc(draft.email)}</strong></p>
   ${draft.base?'<p>Existing cloud backup: '+ui.esc(logCount(draft.count))+'. Review it before creating a new copy from this device.</p>':'<p>This account has no existing cloud backup.</p>'}
   <p>Data sent to Google Firebase for backup and recovery:</p>
   <ul><li>Consumption records and calculated totals</li><li>Daily caffeine limits and limit history</li>
   <li>Saved drinks, ratings and favorites</li><li>Profile, settings and associated photos</li><li>Backup metadata</li></ul>
   <p>Limited processing may also occur for support you request, security and legal obligations.</p>
   <p>You can keep your data on this device and import or export locally. Withdraw automatic backup consent in Backups &amp; recovery. Existing copies stay in the cloud until deleted.</p>
   <p><a href="legal/consumer-health-data-policy.html">Consumer Health Data Privacy Policy</a></p>
   <label><input type="checkbox" id="ct26-consent-checkbox" ${draft.checked?'checked':''}> ${auto?autoConsent:manualConsent}</label>
   ${button('consent-confirm',auto?'Verify Google account and enable backups':'Verify Google account and back up once',true,!draft.checked||!canWrite())}
   ${button('consent-cancel','Cancel')}
  </section>`;
 }
 function cloudPanel(){
  if(!config)return '<p>Cloud backups need Firebase setup. You can import or export a JSON backup on this device.</p>';
  if(!server||!user){
   const account=cachedAccount();
   const access=server?button('signin','Continue with Google',true,!navigator.onLine):
    button('connect',loading?'Connecting…':'Connect to Firebase',true,loading||!navigator.onLine);
   if(!account)return access+'<p>To withdraw automatic backup consent, connect and sign in so this device can identify your account.</p>';
   return access+(pendingWithdrawal(account.uid)?'':button('withdraw','Withdraw automatic backup consent on all devices'));
  }
  if(consentDraft)return consentPanel(consentDraft);
  const pendingNow=pendingWithdrawal(), onboarding=!blocked&&!ui.read().commitment;
  const actions=linked()?button('pause','Pause on this device'):
   button('enable','Enable automatic backups',true,!canWrite());
  return `<p>Google account: <strong>${ui.esc(user.email||'Signed in')}</strong></p>
   ${onboarding?'<p>Restore an existing backup below or start a new local history. Turning on backups is optional.</p>'+button('new-local','Start tracking on this device',true):actions}
   ${!onboarding&&!deleting?button('sync','Back up now',false,!canWrite()):''}
   ${!deleting?button('withdraw',conflictedWithdrawals.has(user.uid)?'Review and withdraw again':pendingNow?'Retry withdrawal':'Withdraw automatic backup consent on all devices',false,withdrawals.has(user.uid)||pendingNow&&!navigator.onLine):''}
   ${cloudCards()}
   ${button('check','Refresh cloud backups',false,!navigator.onLine||busy)}
   ${button('signout','Sign out',false,busy)}
   ${cloudState?.autoEnabled?'<p>Withdraw automatic backup consent and wait for confirmation before deleting cloud data.</p>':''}
   ${ready&&cloudState?.supported?button('delete',deleting?'Resume cloud data deletion':'Delete all cloud backup data',false,!navigator.onLine||busy||restoring||cloudState.autoEnabled||pendingNow):''}`;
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
   const markup=openTab==='cloud'?cloudPanel():openTab==='import'?importPanel():exportPanel();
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
 async function refreshCloud(){
  if(erasing)return;
  if(!user||!navigator.onLine){drawPanel();return;}
  const uid=user.uid,requestedRevision=cursor.revision,request=++review;
  try{
   const list=await server.list(uid);
   if(erasing||request!==review||user?.uid!==uid||cursor.revision!==requestedRevision)return;
   remote=list.head;snapshots=list.days;deleting=list.deleting;cloudState=list;ready=true;
   if(list.supported&&!list.deleting){
    try{localStorage.setItem(cachedAccountKey,JSON.stringify({uid,generation:list.generation,epoch:list.epoch}));}catch{}
   }
   if(!automaticSession&&!busy&&!blocked&&!migration&&!pendingWithdrawal(uid)){
    const lease=readJson(()=>sessionStorage,leaseKey);
    if(lease?.uid===uid&&cursor.uid===uid&&cursor.project===config.projectId
       &&list.supported&&list.autoEnabled&&list.generation===lease.generation&&list.epoch===lease.epoch
       &&(remote?.revision||null)===(cursor.revision||null)){
     automaticSession=lease;
    }
   }

   if(linked()&&!busy){
    if(!list.autoEnabled||list.generation!==automaticSession.generation||list.epoch!==automaticSession.epoch){
     pause('Account-wide consent or cloud authorization changed. Choose Enable automatic backups to consent again.');
    }
    else if((remote?.revision||null)!==(cursor.revision||null))pause('A newer backup exists. Review Cloud backups and choose which history to keep.');
   }
  }catch(e){
   if(request!==review||user?.uid!==uid)return;
   ready=false;
   const reason=e.code==='permission-denied'?'Check that the test project uses the R6 Firestore rules.':e.message;
   notice='Could not check cloud history. '+reason;
   if(e.code==='permission-denied'&&linked())pause(reason);
  }
  drawPanel();
 }
 function updateWelcome(){
  const google=document.getElementById('ct25-google-start');
  const message=document.getElementById('ct25-welcome-status');
  if(google)google.disabled=!config||!navigator.onLine;
  if(message)message.textContent=!config?'Cloud backups are unavailable in this copy.':!navigator.onLine?'You’re offline. You can still start without an account.':'';
 }
 async function connect(){
  if(!config||loading||server||erasing||!navigator.onLine)return;
  loading=true;drawPanel();
  try{
   const {createCloud}=await import('./cloud.js?v=2.1-b6-r6-rc1');
   server=await createCloud(config,id);
   server.observe(async u=>{
    if(erasing)return;
    if(user&&user.uid!==u?.uid){disarm();consentDraft=null;}
    review++;user=u;snapshots=[];remote=null;cloudState=null;ready=false;deleting=false;notice='';drawPanel();
    if(user){await confirmWithdrawal(user.uid);await refreshCloud();schedule();}
   });
  }catch(e){notice='Cloud unavailable. Check your connection and Firebase setup. '+e.message;}
  finally{loading=false;drawPanel();}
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
 async function deleteCloud(){
  if(!user||!ready||!cloudState?.supported||cloudState.autoEnabled||pendingWithdrawal()||busy||restoring||!navigator.onLine)return;
  const uid=user.uid;
  let deletingNow=false;
  try{
   const proceed=await CTDialogs.ask(`Permanently delete all cloud backup data for ${user.email||'this Google account'}? This removes all versions and photos in the cloud and turns off automatic backups. Local records and exported files stay on this device. You’ll need to verify your Google account.`,{
    title:'Delete all cloud backup data?',action:'Verify Google account and delete',destructive:true,
    onConfirm:()=>{
     if(user?.uid!==uid||busy||restoring||cloudState?.autoEnabled||pendingWithdrawal())throw Error('Cloud state changed. Review Cloud backups before deleting.');
     deletingNow=true;busy=true;pause('Cloud deletion was requested. Check Cloud backups before enabling uploads again.');drawPanel();
     // Start the Google popup directly from the styled dialog button's activation.
     return server.reauthenticate(uid);
    }
   });
   if(!proceed)return;
   await server.deleteBackups(uid);
   if(user?.uid!==uid)return;
   const next={uid,project:config.projectId,enabled:false,paused:'Cloud backups were deleted.'};
   notice='All cloud backups for this account were deleted. Local records were kept.';
   try{storeCursor(next);}
   catch(e){cursor=next;notice+=' '+e.message;}
  }catch(e){
   notice='Cloud deletion was not confirmed. Refresh cloud backups and resume deletion if shown. '+e.message;
  }finally{if(deletingNow)busy=false;await refreshCloud();}
 }
 async function selectTab(tab){
  if(!Object.hasOwn(tabs,tab))tab='import';
  if(tab!=='cloud')consentDraft=null;
  openTab=tab;drawPanel();
  if(tab==='import')await getLocalCopies();
 }
 async function open(tab='import',welcomeGoogle=false){
  if(!Object.hasOwn(tabs,tab))tab='import';
  openTab=tab;viewMarkup='';consentDraft=null;
  ui.showSheet(ui.sheetHeader('Backups & recovery')+`<div id="ct21-panel">
   <div class="ct25-backup-tabs" role="tablist" aria-label="Backups and recovery">
    ${Object.entries(tabs).map(([key,label])=>`<button type="button" role="tab" id="ct21-tab-${key}" aria-controls="ct21-tab-content" data-backup="tab-${key}">${label}</button>`).join('')}
   </div>
   <p id="ct21-status" role="status"></p><section id="ct21-tab-content" role="tabpanel"></section>
  </div>`);
  const view=panel();
  view.onchange=e=>{
   if(e.target.id==='ct2-import-recovery'&&e.target.files?.[0])importFile(e.target.files[0]);
   if(e.target.id==='ct26-consent-checkbox'&&consentDraft){
    consentDraft.checked=e.target.checked;
    view.querySelector('[data-backup="consent-confirm"]').disabled=!e.target.checked||!canWrite();
   }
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
    if(cmd==='signin')await server.signin();
    if(cmd==='signout'&&!busy){
     if(pending.size)return alert('This browser could not save the withdrawal. Keep CaffTrack open and confirm withdrawal online before signing out.');
     if(pendingWithdrawal()&&!await CTDialogs.ask('Account-wide withdrawal is pending. Your request will stay on this device. Sign back in with this Google account to confirm it. Other devices may still upload.',{title:'Sign out with withdrawal pending?',action:'Sign out'}))return;
     disarm();
     await server.signout();
     localStorage.removeItem(cachedAccountKey);
     notice='Signed out. Sign in and enable automatic backups to resume.';
     drawPanel();
    }
    if(cmd==='pause'){pause('Paused on this device.');drawPanel();}
    if(cmd==='sync')await backUpNow();
    if(cmd==='check'){await confirmWithdrawal(user?.uid);await refreshCloud();schedule();}
    if(cmd==='enable')await requestConsent('automatic');
    if(cmd==='consent-confirm'&&consentDraft)await upload(consentDraft.kind,consentDraft);
    if(cmd==='consent-cancel'){consentDraft=null;drawPanel();}
    if(cmd==='withdraw')await withdrawCloud();
    if(cmd==='connect')await connect();
    if(cmd==='export')await download();
    if(cmd==='original')await download(null,true);
    if(cmd==='new-local'){ui.closeSheet();showLocalOnboarding();}
    if(cmd==='delete')await deleteCloud();
    if(cmd==='retry-original'){await preservePrimary();await getLocalCopies();}
    if(cmd.startsWith('raw-')){
     const selected=localCopies[Number(cmd.slice(4))];
     if(selected)await download(null,true,selected.original??JSON.stringify(selected.data));
    }
    if(cmd.startsWith('local-')){
     const selected=localCopies[Number(cmd.slice(6))];
     if(selected?.readable)await restore(selected.data,'the local recovery copy',selected.original);
    }
    if(cmd.startsWith('cloud-')&&user&&!deleting){
     const selected=snapshots.find(item=>item.revision===decodeURIComponent(cmd.slice(6)));
     if(!selected)throw Error('That version is no longer available. Refresh cloud backups.');
     const uid=user.uid,o=await server.read(uid,selected);
     if(uid===user?.uid)await restore(o,`the cloud backup from ${selected.savedAt?stamp(selected.savedAt):selected.date}`);
    }
   }catch(err){alert(err.message);}
  };
  selectTab(tab);
  document.getElementById('ct21-tab-'+tab).focus();
  if(user)refreshCloud();
  else if(welcomeGoogle&&server){
   try{await server.signin();}catch(e){notice=e.message;drawPanel();}
  }else if(welcomeGoogle||cachedAccount())connect();
 }
 // Firebase Auth shares one IndexedDB with other apps on the same origin.
 // Only the configured default app's exact persistence keys belong to CaffTrack.
 function authKeys(){
  if(!config?.apiKey)return [];
  return ['authUser','persistence','redirectUser','pendingRedirect','authEvent']
   .map(name=>'firebase:'+name+':'+config.apiKey+':[DEFAULT]');
 }
 function clearAuthPersistence(){
  const keys=authKeys();
  if(!keys.length)return;
  for(const storage of [localStorage,sessionStorage]){
   for(const key of keys){
    storage.removeItem(key);
    if(storage.getItem(key)!==null)throw Error('Sign-in data could not be cleared.');
   }
  }
  return new Promise((resolve,reject)=>{
   const request=indexedDB.open('firebaseLocalStorageDb');
   let absent=false;
   request.onupgradeneeded=()=>{
    // A local-only profile may have no Firebase database. Do not create one.
    absent=true;
    request.transaction.abort();
   };
   request.onerror=()=>absent?resolve():reject(request.error);
   request.onblocked=()=>showErasure('Close other browser tabs so this device can remove the CaffTrack sign-in.');
   request.onsuccess=()=>{
    const db=request.result,store='firebaseLocalStorage';
    try{
     if(!db.objectStoreNames.contains(store))throw Error('Unrecognized Firebase sign-in storage. Erasure could not be verified.');
     const tx=db.transaction(store,'readwrite');
     const records=tx.objectStore(store);
     tx.onabort=()=>reject(tx.error||Error('Sign-in data could not be cleared.'));
     tx.oncomplete=()=>resolve();
     for(const key of keys){
      records.delete(key);
      const check=records.get(key);
      check.onsuccess=()=>{if(check.result!==undefined)tx.abort();};
     }
    }catch(error){reject(error);}
    finally{db.close();}
   };
  });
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
  // Other sessions hold shared locks, so destructive cleanup cannot race their
  // writes or a Firebase observer repopulating Auth from memory.
  sessionActive=navigator.locks.request(sessionLock,{mode:'shared'},()=>new Promise(resolve=>{
   releaseSession=resolve;
   begin();
  }));
 }
 async function removeDeviceData(){
  if(anyWithdrawal())throw Error('Confirm all pending withdrawals before erasing this device.');
  const project=config?.projectId||'local';
  const previous=localStorage.getItem(erasureKey);
  if(previous&&previous!==project)throw Error('Reopen the original CaffTrack project to finish erasing its sign-in.');
  localStorage.setItem(erasureKey,project);
  showErasure('Erasing local CaffTrack records…');
  if(server)await server.signout();
  await clearAuthPersistence();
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
  if(erasing||loading||busy||restoring||migration?.pending)return alert('Wait for the current connection, backup or restore to finish.');
  if(anyWithdrawal())return alert('An earlier backup withdrawal is still pending. Contact CaffTrack support before erasing this device.');
  if(!navigator.locks)return alert('This browser cannot verify that other CaffTrack tabs are closed. Use a supported secure browser to erase local data.');
  if(!resuming&&!await CTDialogs.ask('Erase CaffTrack history, photos, settings, recovery copies and legal acceptance from this browser? Close other CaffTrack tabs first. Save an export if you want to keep your records. Files you already exported will remain.',{title:'Erase this device?',action:'Erase local data',destructive:true}))return;
  if(erasing||busy||restoring||anyWithdrawal())return;
  erasing=true;disarm();review++;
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
  const google=document.getElementById('ct25-google-start');
  const localButton=document.getElementById('ct25-local-start');
  if(google)google.onclick=()=>open('cloud',true);
  if(localButton)localButton.onclick=showLocalOnboarding;
  if(blocked){
   if(localButton)localButton.hidden=true;
   document.getElementById('ct7-onboard-form').hidden=true;
   document.querySelector('.ct7-welcome-desc').textContent='Your saved data could not be read. New saves are paused. Export the original before restoring a backup.';
  }
  if(migration){
   disarm();
   preservePrimary();
  }
  if(!blocked&&ui.read().commitment&&count(ui.read()))archive(ui.read());
  if(fresh&&!blocked){
   local(s=>s.getAll()).then(list=>{
    const n=list.filter(r=>r?.data||r?.original).length;
    const btn=document.getElementById('ct21-recover');
    if(n&&btn&&!ui.read().commitment)btn.textContent='Restore saved history ('+n+(n===1?' copy':' copies')+')';
   }).catch(()=>{});
  }
  updateWelcome();if(cachedAccount())connect();
  window.addEventListener('online',async()=>{updateWelcome();if(cachedAccount())connect();if(user){await confirmWithdrawal(user.uid);await refreshCloud();}schedule();});
  window.addEventListener('offline',()=>{updateWelcome();drawPanel();});
  window.addEventListener('storage',event=>{
   if(event.key?.startsWith(withdrawalPrefix)){
    if(user&&event.key===pendingKey(user.uid)){
     if(event.newValue!==null)stopForWithdrawal();
     confirmedWithdrawals.delete(user.uid);
     conflictedWithdrawals.delete(user.uid);
    }
    drawPanel();
   }
  });
  document.addEventListener('visibilitychange',async()=>{
   if(!document.hidden){if(cachedAccount())connect();if(user){await confirmWithdrawal(user.uid);await refreshCloud();}schedule();}
   else if(cursor.dirty)upload('automatic');
  });
 }
 return {id,name,load,start,save,status,download,open,importFile,eraseDevice,startSession};
})();
