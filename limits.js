'use strict';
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
