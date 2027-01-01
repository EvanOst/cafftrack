'use strict';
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
