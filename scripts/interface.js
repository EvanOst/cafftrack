'use strict';

// Confirmation dialogs.
const CTDialogs = (() => {
 function ask(message,{title='Confirm this change',action='Continue',destructive=false,onConfirm}={}) {
  if(document.getElementById('ct27-confirm'))return Promise.resolve(false);
  return new Promise((resolve,reject)=>{
   const previous=document.activeElement;
   const dialog=document.createElement('dialog');
   dialog.id='ct27-confirm';
   dialog.className='ct27-dialog';
   dialog.setAttribute('aria-labelledby','ct27-confirm-title');
   dialog.setAttribute('aria-describedby','ct27-confirm-message');
   dialog.innerHTML='<h2 id="ct27-confirm-title"></h2><p id="ct27-confirm-message"></p><div class="ct27-dialog-actions"><button type="button" autofocus>Cancel</button><button type="button" class="ct27-confirm-action"></button></div>';
   dialog.querySelector('h2').textContent=title;
   dialog.querySelector('p').textContent=message;
   const [cancel,confirm]=dialog.querySelectorAll('button');
   confirm.textContent=action;
   if(destructive)confirm.classList.add('ct29-destructive');
   function finish(approved){
    if(!dialog.open)return;
    dialog.close();
    dialog.remove();
    if(previous?.isConnected)previous.focus({preventScroll:true});
    if(!approved){resolve(false);return;}
    try{resolve(onConfirm?Promise.resolve(onConfirm()).then(()=>true):true);}
    catch(error){reject(error);}
   }
   cancel.addEventListener('click',()=>finish(false));
   confirm.addEventListener('click',()=>finish(true));
   dialog.addEventListener('cancel',event=>{event.preventDefault();finish(false);});
   document.body.append(dialog);
   dialog.showModal();
  });
 }
 return {ask};
})();

// Daily-limit guidance.
const CTLimits = (() => {
 const guidance='<p>A daily caffeine limit is a maximum, not an amount to aim for. The FDA cites 400 mg per day as an amount not generally associated with negative effects for most adults. That amount is not a universally safe maximum.</p><p>Individual sensitivity, pregnancy, medications and medical conditions may warrant a lower intake. <a href="https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much" target="_blank" rel="noopener noreferrer">FDA caffeine guidance</a></p>';
 const warning='This limit exceeds 400 mg per day. Consider a lower limit based on your situation.';
 function connect(field, box) {
  if(!field||!box)return;
  const note=document.createElement('p');
  note.className='ct27-limit-warning';
  note.setAttribute('role','status');
  box.innerHTML=guidance;
  box.append(note);
  const refresh=()=>{note.textContent=Number(field.value)>400?warning:'';};
  field.addEventListener('input',refresh);
  field.addEventListener('change',refresh);
  refresh();
 }
 return {connect};
})();

// Legal reader and consent.
const CTLegal = (() => {
 const build = '2.1-b7-local1';
 const version = 'r6-local-terms-1';
 // Canonicalize navigation before waiting for the shared storage lock.
 const url=new URL(location.href);
 if(url.protocol!=='file:'&&url.pathname.endsWith('/index.html')){
  url.pathname=url.pathname.slice(0,-'index.html'.length);
  history.replaceState(history.state,'',url);
 }
 const key = 'caffTrackLegalAcceptance';
 const documents = [
  ['terms-of-service', 'Terms of Service'],
  ['privacy-policy', 'Privacy Policy'],
  ['consumer-health-data-policy', 'Consumer Health Data Privacy Policy'],
  ['medical-disclaimer', 'Medical Disclaimer']
 ];
 const link = ([slug, title]) => `<a href="legal/${slug}.html">${title}</a>`;
 function accepted() {
  try {
   const record = JSON.parse(localStorage.getItem(key));
   return record?.version === version && typeof record.acceptedAt === 'string'
    && Number.isFinite(Date.parse(record.acceptedAt));
  } catch {
   return false;
  }
 }
 const draftKey='caffTrackOnboardingDraft';
 function clearDraft(){try{sessionStorage.removeItem(draftKey);}catch{}}
 function setupOnboarding(existing) {
  if(existing){clearDraft();return;}
  const form=document.getElementById('ct7-onboard-form');
  const local=document.getElementById('ct25-local-start');
  if(local.hidden)return;
  try{
   const draft=JSON.parse(sessionStorage.getItem(draftKey));
   if(draft){
    form.hidden=false;
    form.elements.commitmentName.value=draft.name||'';
    form.elements.onboardGoal.value=draft.mode==='limit'?'limit':'track';
    form.elements.onboardGoalAmount.value=draft.amount||'';
    toggleOnboardingGoal();
    form.elements.onboardGoalAmount.dispatchEvent(new Event('input'));
   }
  }catch{}
  const save=()=>{
   if(form.hidden)return;
   const {commitmentName,onboardGoal,onboardGoalAmount}=form.elements;
   try{sessionStorage.setItem(draftKey,JSON.stringify({name:commitmentName.value,mode:onboardGoal.value,amount:onboardGoalAmount.value}));}catch{}
  };
  form.addEventListener('input',save);
  form.addEventListener('change',save);
  local.addEventListener('click',save);
 }
 function setupViewer(){
  const paths=new Map(documents.map(([slug,title])=>['legal/'+slug+'.html',title]));
  let viewer=null, previous=null, controller=null;
  function close(){
   controller?.abort();
   if(!viewer)return;
   viewer.close();viewer.remove();viewer=null;
   if(previous?.isConnected)previous.focus({preventScroll:true});
  }
  function dismiss(){
   if(history.state?.cafftrackPolicy)history.back();
   else close();
  }
  async function open(path){
   if(!paths.has(path))return;
   close();
   previous=document.activeElement;
   const dialog=document.createElement('dialog');
   viewer=dialog;
   dialog.id='ct27-policy-viewer';
   dialog.className='ct27-dialog';
   dialog.setAttribute('aria-label',paths.get(path));
   dialog.innerHTML='<button type="button" autofocus>Close document</button><article aria-busy="true"></article>';
   dialog.querySelector('button').addEventListener('click',dismiss);
   dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
   document.body.append(dialog);
   dialog.showModal();
   controller=new AbortController();
   try{
    const response=await fetch(path,{signal:controller.signal});
    if(!response.ok)throw Error('Policy unavailable');
    const source=new DOMParser().parseFromString(await response.text(),'text/html').querySelector('article');
    if(viewer!==dialog)return;
    if(!source)throw Error('Policy unavailable');
    dialog.querySelector('article').replaceWith(source);
   }catch(error){
    if(error.name==='AbortError'||viewer!==dialog)return;
    const article=dialog.querySelector('article');
    article.removeAttribute('aria-busy');
    article.textContent='This document could not be loaded. Open the app online to cache the policy pages.';
   }
  }
  document.addEventListener('click',event=>{
   const path=event.target.closest('a[href]')?.getAttribute('href');
   if(!paths.has(path)||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   event.preventDefault();
   history.pushState({...history.state,cafftrackPolicy:path},'');
   open(path);
  });
  window.addEventListener('popstate',()=>{
   const path=history.state?.cafftrackPolicy;
   if(path)open(path);else close();
  });
  // A full reload returns to the app or gate, even if it happened in the reader.
  if(history.state?.cafftrackPolicy){
   const {cafftrackPolicy,...state}=history.state;
   history.replaceState(state,'');
  }
 }
 function startRevision4(continueToApp) {
  const gate=document.getElementById('ct26-legal-gate');
  const startup=document.getElementById('ct29-startup');
  const html=document.documentElement;
  const gateStyle=getComputedStyle(gate);
  if(document.querySelector('meta[name="cafftrack-build"]')?.content!==build
   || gateStyle.getPropertyValue('--ct-legal-build').trim()!==build
   || gateStyle.getPropertyValue('--ct-welcome-build').trim()!==build){
   if(startup)startup.textContent='CaffTrack could not finish loading. Reload while online to check for an update.';
   return;
  }
  const form=document.getElementById('ct26-legal-form');
  const agreement=form.elements.agreement;
  const submit=form.querySelector('button[type="submit"]');
  const error=document.getElementById('ct26-legal-error');
  let started=false;
  function syncAcceptance() {
   if(accepted()){
    if(started)return;
    started=true;
    gate.hidden=true;
    startup.hidden=true;
    document.body.classList.remove('ct26-booting');
    html.removeAttribute('data-ct-locked');
    continueToApp();
   }else if(started){
    html.setAttribute('data-ct-locked','');
    document.body.classList.add('ct26-booting');
    startup.hidden=false;
    location.reload();
   }else if(gate.hidden){
    agreement.checked=false;
    submit.disabled=true;
    startup.hidden=true;
    gate.hidden=false;
    document.getElementById('ct26-legal-title').focus();
   }
  }
  setupViewer();
  window.addEventListener('pageshow',event=>{if(event.persisted)syncAcceptance();});
  window.addEventListener('popstate',syncAcceptance);
  window.addEventListener('storage',event=>{if(event.key===key||event.key===null)syncAcceptance();});
  agreement.addEventListener('change',()=>{submit.disabled=!agreement.checked;});
  form.addEventListener('submit',event=>{
   event.preventDefault();
   if(!agreement.checked)return;
   try{
    localStorage.setItem(key,JSON.stringify({version,acceptedAt:new Date().toISOString()}));
    if(!accepted())throw Error('Acceptance unavailable');
   }catch{
    error.textContent='Your browser could not save acceptance. Enable site storage and try again. Your drink records have not been changed.';
    return;
   }
   syncAcceptance();
  });
  syncAcceptance();
 }
 return {startRevision4,setupOnboarding,clearDraft,links:()=>documents.map(link).join('')};
})();

// Feedback and clipboard.
const CTFeedback = (() => {
 const recipient = 'cafftracksupport@gmail.com';
 const prefixes = new Map([['bug','[CaffTrack Bug]'],['idea','[CaffTrack Idea]']]);
 function open(showSheet, sheetHeader) {
  showSheet(sheetHeader('Send feedback')+`<form id="ct26-feedback">
   <p>Open a draft in your email application, then send it from there.</p>
   <p>Leave out passwords, sensitive medical information and private consumption records.</p>
   <label class="ct2-field">Category<select name="category" required>
    <option value="">Choose a category</option><option value="bug">Report a Bug</option><option value="idea">Suggest an Idea</option>
   </select></label>
   <label class="ct2-field">Title<input name="title" type="text" required></label>
   <label class="ct2-field">Description<textarea name="description" rows="5" required></textarea></label>
   <a class="ct2-primary ct26-feedback-email" aria-disabled="true">Open email draft</a>
   <button type="button" class="ct2-secondary" disabled>Copy email details</button>
   <p role="status" id="ct26-feedback-status"></p>
   <label class="ct2-field" id="ct26-feedback-copy" hidden>Email details<textarea name="details" rows="5" readonly></textarea></label>
  </form>`);
  const form = document.getElementById('ct26-feedback');
  const email = form.querySelector('.ct26-feedback-email');
  const copy = form.querySelector('button');
  const fallback = form.querySelector('#ct26-feedback-copy');
  const status = form.querySelector('[role="status"]');
  const {category,title,description,details} = form.elements;
  function draft() {
   const prefix = prefixes.get(category.value), name = title.value.trim(), body = description.value.trim();
   return prefix && name && body ? {subject:prefix+' '+name,body} : null;
  }
  function update() {
   const message = draft();
   if (message) email.href = `mailto:${recipient}?${new URLSearchParams(message).toString().replaceAll('+','%20')}`;
   else email.removeAttribute('href');
   email.setAttribute('aria-disabled', String(!message));
   copy.disabled = !message;
   fallback.hidden = true;
   details.value = '';
   status.textContent = '';
  }
  form.addEventListener('input', event => { if (event.target !== details) update(); });
  form.addEventListener('submit', event => {
   event.preventDefault();
   if (draft()) email.click();
  });
  copy.addEventListener('click', async () => {
   const message = draft();
   if (!message) return;
   const text = `To: ${recipient}\nSubject: ${message.subject}\n\n${message.body}`;
   try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Copied. Paste these details into your email application and send the message there.';
   } catch {
    fallback.hidden = false;
    details.value = text;
    details.focus();
    details.select();
    status.textContent = 'Clipboard access is unavailable. Copy the selected text to your email application.';
   }
  });
 }
 return {open};
})();
