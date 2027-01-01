'use strict';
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
