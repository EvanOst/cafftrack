/* CaffTrack 2.1 Beta R6.
   The existing data model and caffTrackData storage key are intentionally preserved.
   The redesigned interface keeps existing caffeine records. */
(() => {
'use strict';
const DEVELOPER_TOOLS = CAFFTRACK_DEVELOPER_TOOLS;
const state={page:'home',drinkTab:'mine',range:'7d',offset:0,sort:'recent',favsOnly:false,query:'',expanded:new Map(),menu:false,insights:false,filter:false,statEditing:-1,photoRemove:false,hidePast:false,recordsFrom:'settings',groupBrand:false};
const statChoices=['streak','average','change','free','under','month','total','drinks','last'];
const statLabels={streak:'Current streak',average:'7-day average',change:'vs. last week',free:'Caffeine-free days',under:'Days within limit',month:'This month',total:'All-time caffeine',drinks:'Total drinks',last:'Last logged'};
const icons={home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',history:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M7 2v4M17 2v4M3 10h18M7 14h4M7 17h7"/>',drinks:'<path d="M6 3h11l-1.4 18H7.4L6 3ZM6 7h11M10 3l-1-2M9 12h5"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.7l.1.1-2 2-.1-.1a1.6 1.6 0 0 0-1.7-.3 1.6 1.6 0 0 0-.9 1.4V21h-3v-.2a1.6 1.6 0 0 0-1-1.4 1.6 1.6 0 0 0-1.6.3l-.2.1-2-2 .2-.1a1.6 1.6 0 0 0 .3-1.7 1.6 1.6 0 0 0-1.5-1H6v-3h.3a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.6l-.2-.2 2-2 .2.2a1.6 1.6 0 0 0 1.6.3 1.6 1.6 0 0 0 1-1.5V6h3v.3a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.6-.3l.2-.2 2 2-.2.2a1.6 1.6 0 0 0-.3 1.6 1.6 1.6 0 0 0 1.5 1h.1v3h-.2a1.6 1.6 0 0 0-1.4.9Z" transform="translate(-1 -1) scale(.95)"/>',plus:'<path d="M12 5v14M5 12h14"/>',back:'<path d="m15 18-6-6 6-6"/>',next:'<path d="m9 18 6-6-6-6"/>',down:'<path d="m6 9 6 6 6-6"/>',close:'<path d="M5 5l14 14M19 5 5 19"/>',heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',star:'<path d="m12 2 3.1 6.3 7 .9-5.1 5 .9 7-5.9-3.3-5.9 3.3.9-7-5.1-5 7-.9Z"/>',coffee:'<path d="M4 9h15v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-7-7V9ZM19 10h1a3 3 0 0 1 0 6h-1M8 3v3M13 3v3"/>',person:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',filter:'<path d="M4 7h16M7 12h10M10 17h4"/>',pencil:'<path d="m4 20 4.5-.8L20 7.7 16.3 4 4.8 15.5 4 20ZM14.8 5.6l3.7 3.6"/>',scan:'<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M7 10v4m3-5v6m3-6v6m4-5v4"/>',check:'<path d="m5 12 5 5L20 7"/>',chart:'<path d="M4 20V10m5 10V4m5 16v-7m5 7V8"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'};
icons.help='<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.2 2c-1.2 1-1.8 1.4-1.8 2.6M12 17h.01"/>';icons.up='<path d="m6 15 6-6 6 6"/>';
const ic=(name,cls='')=>`<svg class="ct2-icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">${icons[name]||icons.coffee}</svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString('en-US');
const dateFmt=(d,opts={month:'short',day:'numeric'})=>d.toLocaleDateString('en-US',opts);
const dt=key=>new Date(key+'T12:00:00');
const cloneDate=(d,days)=>{const r=new Date(d);r.setDate(r.getDate()+days);return r;};
const keyOf=d=>dateKey(d);
const today=()=>new Date(appDate().getFullYear(),appDate().getMonth(),appDate().getDate(),12);
const isColor=x=>/^#[\da-f]{6}$/i.test(String(x||''));
const palette=['#55a8ff','#a68bfa','#54cfa3','#f0a25e','#e77ab0','#e05858'];
const userPrefs=()=>data.ct2||{};
// Keep illustration colors independent from theme presets.
const themePalettes={dark:palette,light:['#087bc4','#8558d5','#15996a','#e87500','#d4478d','#d64b4b']};
function resolveTheme(requested='dark'){
 return requested==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):requested==='light'?'light':'dark';
}
function effectiveTheme(){return resolveTheme(userPrefs().theme);}
const suggestedAccents=(theme=effectiveTheme())=>themePalettes[theme];
const accent=(theme=effectiveTheme())=>isColor(userPrefs().accent)?userPrefs().accent.toLowerCase():suggestedAccents(theme)[0];
const prefStats=()=>{
 const saved=Array.isArray(userPrefs().stats)?userPrefs().stats:[];
 const selected=[];
 for(const v of [...saved,'streak','average','change',...statChoices])if(statChoices.includes(v)&&!selected.includes(v)&&selected.length<3)selected.push(v);
 return selected;
};
function changePrefs(update){data.ct2={...userPrefs(),...update};saveData();render();}
function eventsByDate(){
 const events=userPrefs().goalEvents||[];
 if(!events.length&&userPrefs().goal!=null)return [{date:data.commitment||keyOf(today()),goal:Number(userPrefs().goal)}];
 return [...new Map(events.map(e=>[e.date,e])).values()].sort((a,b)=>a.date.localeCompare(b.date));
}
function goalOn(key,events=eventsByDate()){
 const v=events.findLast(e=>e.date<=key)?.goal;
 return v==null?null:Number(v);
}
const threshold=()=>goalOn(keyOf(today()));
const goalLabel=g=>g===null?'No limit':fmt(g)+' mg';
function goalStats(){
 const events=eventsByDate(),now=today(); let under=0,streak=0,best=0;
 if(events.length)for(let d=dt([events[0].date,keyOf(historyTrackingStart())].sort().at(-1));d<=now;d=cloneDate(d,1)){
  const k=keyOf(d),g=goalOn(k,events);
  if(g!==null&&Number(data.days[k]?.caffeine||0)<=g){under++;streak++;best=Math.max(best,streak);}else streak=0;
 }
 return {under,streak,best};
}
function goalCaptionFor(keys){
 const sorted=[...keys].sort(),current=threshold(),events=eventsByDate();
 if(!sorted.length)return '';
 const states=sorted.map(k=>goalOn(k,events));
 if(states.every(v=>v===current))return '';
 if(states.every(v=>v===states[0]))return 'Then: '+goalLabel(states[0])+' · Today: '+goalLabel(current);
 return 'Your limit changed during this period. Tap a point for details.';
}
function goalHistory(){
 const items=eventsByDate().filter(e=>e.date<=keyOf(today()));
 showSheet(sheetHeader('Limit history','Choose a period to edit its daily limit.')+`
 <div class="ct21-list">${items.map((e,i)=>{
  const end=items[i+1]?dateFmt(cloneDate(dt(items[i+1].date),-1),{month:'short',day:'numeric',year:'numeric'}):'Today';
  return `<button data-ct2-action="edit-goal" data-date="${esc(e.date)}"><span>${dateFmt(dt(e.date),{month:'short',day:'numeric',year:'numeric'})} – ${end}</span><strong>${goalLabel(e.goal)}</strong>${ic('pencil')}</button>`;
 }).reverse().join('')||'<p>No previous limits.</p>'}</div>
 <button class="ct2-primary" data-ct2-action="goal">Add a limit</button>`);
}
function openGoal(date=keyOf(today())){
 const v=goalOn(date),max=keyOf(today()),next=eventsByDate().find(e=>e.date>date);
 const end=next?keyOf(cloneDate(dt(next.date),-1)):'';
 showSheet(sheetHeader('Daily caffeine limit')+`<form id="ct2-goal-form">
 <label class="ct2-field">Daily limit (mg)<input type="number" name="goal" min="0" max="9999" step="1" value="${esc(v??'')}" placeholder="200" required/></label>
 <div class="ct27-limit-guidance" data-limit-guidance></div><div class="ct2-quick-goals">${[0,100,200,300,400].map(n=>`<button type="button" data-ct2-action="setgoalquick" data-value="${n}">${n} mg</button>`).join('')}</div>
 <div class="ct2-form-grid"><label class="ct2-field">Starts on<input type="date" name="start" required min="1900-01-01" max="${max}" value="${date}"></label>
 <label class="ct2-field">Ends on (optional)<input type="date" name="end" min="1900-01-01" max="${max}" value="${end}"></label></div>
 <p class="ct2-quiet">Leave the end blank to keep this limit until the next recorded limit change. An end date includes that day.</p>
 <button class="ct2-primary">Save daily limit</button>
 <button type="button" class="ct2-secondary" data-ct2-action="nogoal">No limit for these dates</button>
 <button type="button" class="ct2-secondary" data-ct2-action="goal-history">View limit history</button></form>`);
 const form=document.getElementById('ct2-goal-form');
 CTLimits.connect(form.elements.goal,form.querySelector('[data-limit-guidance]'));
}
function saveGoal(e){e.preventDefault();applyGoal(e.target,Number(e.target.elements.goal.value));}
function setNoGoal(){const form=document.getElementById('ct2-goal-form');applyGoal(form,null);}
function applyGoal(f,goal){
 const now=keyOf(today()),start=f?f.elements.start.value:now,end=f?.elements.end.value||'';
 if(!start||start<'1900-01-01'||start>now||(end&&(end<start||end>now)))return alert('Choose a valid start and end date through today.');
 if(goal!==null&&(!Number.isInteger(goal)||goal<0||goal>9999))return alert('Use a whole number from 0 to 9,999.');
 const old=eventsByDate(),next=old.find(e=>e.date>start)?.date;
 const replace=()=>saveLimitRange(goal,start,end,old,now);
 if(end&&next&&next<=end)return CTDialogs.ask('Replace the limit changes inside this date range?',{title:'Replace limit history?',action:'Replace limits'}).then(approved=>{if(approved)replace();});
 replace();
}
function saveLimitRange(goal,start,end,old,now){
 const events=old.filter(e=>e.date<start||(end?e.date>end:e.date>start));
 events.push({date:start,goal});
 if(end){
  const after=keyOf(cloneDate(dt(end),1));
  if(!events.some(e=>e.date===after))events.push({date:after,goal:goalOn(after,old)});
 }
 events.sort((a,b)=>a.date.localeCompare(b.date));
 const compact=events.filter((v,i)=>!i||v.goal!==events[i-1].goal);
 changePrefs({goalEvents:compact,goal:goalOn(now,compact),goalPromptSeen:true});
 closeSheet();
}

function goalDayStatus(key){const g=goalOn(key);if(g===null)return 'neutral';return Number(data.days[key]?.caffeine||0)>g?'over':'under';}
const drinkBrand=d=>String(d?.brand||String(d?.name||'').split(' · ')[0]||'').trim();
const drinkFlavor=d=>String(d?.flavor||((d?.name||'').includes(' · ')?d.name.split(' · ').slice(1).join(' · '):'')).trim();
const canonical=(brand,flavor)=>flavor?`${brand} · ${flavor}`:brand;
const getSaved=name=>getMyDrinks().find(d=>normalizeDrinkName(d.name)===normalizeDrinkName(name));
const drinkColor=d=>isColor(d?.colorHex)?d.colorHex:(Object.hasOwn(V15_COLORS,d?.color)?V15_COLORS[d.color]:'#a4a4a8');
function drinkLabel(d){return drinkFlavor(d)||drinkBrand(d)||'Caffeine';}
function lookupForEntry(entry){
 if(entry?.drinkId){const byId=getMyDrinks().find(d=>String(d.id)===String(entry.drinkId));if(byId)return byId;}
 const brand=entry?.brand||String(entry?.name||'').split(' · ')[0],flavor=entry?.flavor||String(entry?.name||'').split(' · ').slice(1).join(' · ');
 return getMyDrinks().find(d=>normalizeDrinkName(drinkBrand(d))===normalizeDrinkName(brand)&&normalizeDrinkName(drinkFlavor(d))===normalizeDrinkName(flavor))||
   getSaved(entry?.name)||null;
}
function entryFlavor(entry){return String(entry?.flavor||'').trim();}
function variantSizes(d){const valid=Array.isArray(d?.sizes)?d?.sizes.filter(s=>s.amount!==null&&s.amount!==''&&Number(s.amount)>=0&&Number(s.amount)<=999):[];
 return valid.length?valid:[{ounces:d?.ounces??null,amount:d?.amount||0}];}
function getSavedByParts(brand,flavor){return getMyDrinks().find(d=>normalizeDrinkName(drinkBrand(d))===normalizeDrinkName(brand)&&normalizeDrinkName(drinkFlavor(d))===normalizeDrinkName(flavor));}
function ct3MatchesEntry(e,d){
 if(e.drinkId&&String(e.drinkId)===String(d.id))return true;
 const brand=e.brand||String(e.name||'').split(' · ')[0],flavor=e.flavor||String(e.name||'').split(' · ').slice(1).join(' · ');
 return !e.drinkId&&normalizeDrinkName(brand)===normalizeDrinkName(drinkBrand(d))&&normalizeDrinkName(flavor)===normalizeDrinkName(drinkFlavor(d));
}
function ct3UsageCount(d){return Object.values(data.days||{}).reduce((n,day)=>n+(day.entries||[]).filter(e=>ct3MatchesEntry(e,d)).length,0);}
function ct3LastUsed(d){let last=0;for(const [dayKey,day] of Object.entries(data.days||{}))if((day.entries||[]).some(e=>ct3MatchesEntry(e,d)))last=Math.max(last,dt(dayKey).getTime());return last;}
function migrateLegacyLabels(){
 let changed=false;const allLogs=Object.values(data.days||{}).flatMap(day=>day.entries||[]);
 for(const e of allLogs){
  if(!e.brand){e.brand=String(e.name||'').split(' · ')[0]||'';changed=true;}
  if(!e.flavor&&String(e.name||'').includes(' · ')){e.flavor=String(e.name).split(' · ').slice(1).join(' · ');changed=true;}
 }
 const saved=getMyDrinks();
 for(const d of [...saved]){
  const originalName=d.name,brand=drinkBrand(d),existingFlavor=drinkFlavor(d);
  if(!d.brand&&brand){d.brand=brand;changed=true;}
  if(existingFlavor){if(!d.flavor){d.flavor=existingFlavor;changed=true;}continue;}
  const matches=allLogs.filter(e=>String(e.drinkId||'')===String(d.id)||(!e.drinkId&&normalizeDrinkName(e.name)===normalizeDrinkName(originalName)));
  const flavorGroups=new Map();
  for(const e of matches){const flavor=entryFlavor(e),k=normalizeDrinkName(flavor);if(flavor&&!flavorGroups.has(k))flavorGroups.set(k,{flavor,logs:[]});if(flavor)flavorGroups.get(k).logs.push(e);}
  if(!flavorGroups.size)continue;
  const hasBrandOnly=matches.some(e=>!entryFlavor(e));let first=true;
  for(const {flavor,logs} of flavorGroups.values()){
   let item=getMyDrinks().find(x=>x!==d&&normalizeDrinkName(drinkBrand(x))===normalizeDrinkName(brand)&&normalizeDrinkName(drinkFlavor(x))===normalizeDrinkName(flavor));
   if(!item&&!hasBrandOnly&&first){item=d;item.brand=brand;item.flavor=flavor;item.name=canonical(brand,flavor);changed=true;}
   else if(!item){
    const recent=logs[logs.length-1],full=Number(recent.fullAmount||recent.amount||d.amount||0),amount=Number.isFinite(full)&&full>0?Math.min(999,Math.ceil(full)):d.amount;
    item={...d,id:'ct3-'+String(d.id)+'-'+encodeURIComponent(flavor).slice(0,60),name:canonical(brand,flavor),brand,flavor,amount,ounces:recent.ounces??d.ounces??null,
      sizes:[{amount,ounces:recent.ounces??d.ounces??null}],colorHex:isColor(recent.colorHex)?recent.colorHex:drinkColor(d),createdAt:Date.now()};
    // A preexisting rating on a brand should not be silently applied to a different flavor.
    delete item.rating;delete item.favorite;delete item.photoKey;
    saved.push(item);changed=true;
   }
   for(const e of logs){if(e.drinkId!==item.id){e.drinkId=item.id;changed=true;}if(e.brand!==brand){e.brand=brand;changed=true;}}
   first=false;
  }
 }
 if(changed)saveData();
}
function hexToRgb(hex){const h=hex.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);}
function rgbHex(rgb){return '#'+rgb.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');}
function luminance(hex){return hexToRgb(hex).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);}
function contrastRatio(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function accessibleColor(hex,backgrounds,minimum=4.5){
 const meets=c=>backgrounds.every(bg=>contrastRatio(c,bg)>=minimum);
 if(meets(hex))return hex;
 const rgb=hexToRgb(hex),target=luminance(backgrounds[0])>.5?0:1;
 for(let i=1;i<=100;i++){const c=rgbHex(rgb.map(v=>v+(target-v)*i/100));if(meets(c))return c;}
 return target?'#ffffff':'#000000';
}
function themeBackgrounds(theme=document.documentElement.dataset.ct2Theme){return theme==='light'?['#ffffff','#f9f9fa','#f1f1f3']:['#222326','#191a1d','#0b0b0d'];}
function accentOpposite(hex,theme=effectiveTheme()){
 let [r,g,b]=hexToRgb(hex);const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;let h=0,s=0,l=(max+min)/2;
 if(d){s=d/(1-Math.abs(2*l-1));h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;}
 h=(h+180)%360;s=Math.max(.64,s);l=theme==='light'?.45:.64;
 const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
 return rgbHex((h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x]).map(v=>v+m));
}
function onColor(hex){return contrastRatio('#ffffff',hex)>contrastRatio('#000000',hex)?'#ffffff':'#000000';}
// The selected accent and over-goal hues are never altered. For small text
// that cannot safely use that hue, use the neutral foreground instead.
function colorTokens(color,backgrounds,neutral){
 const meets=ratio=>backgrounds.every(bg=>contrastRatio(color,bg)>=ratio);
 return {color,text:meets(4.5)?color:neutral,on:onColor(color),outline:meets(3)?'transparent':neutral,icon:meets(3)?color:neutral};
}
function outlineAgainst(color,background){
 return contrastRatio(color,background)<3?onColor(background):'transparent';
}
// These fills have independent readable labels, numbers, or icons. Preserve a hue
// that is clearly distinct from its surface even when their luminance is similar.
function fillOutline(color,background){
 const surface=hexToRgb(background);
 const differences=hexToRgb(color).map((channel,index)=>channel-surface[index]);
 if(Math.max(...differences)-Math.min(...differences)>=.25)return 'transparent';
 return outlineAgainst(color,background);
}
function themeSurfaces(theme){
 return theme==='light'
  ?{card:'#ffffff',surface:'#f1f1f3',page:'#f9f9fa',pane:'#ffffff',track:'#dedee3',welcome:'#f7f7f8'}
  :{card:'#191a1d',surface:'#222326',page:'#0b0b0d',pane:'#1b1c20',track:'#303136',welcome:'#1a1b1f'};
}
function applyWelcomeColors(node,theme,color){
 if(!node)return;
 const background=themeSurfaces(theme).welcome, neutral=onColor(background);
 node.style.setProperty('--cw-accent',color);
 node.style.setProperty('--ct22-on-accent',onColor(color));
 node.style.setProperty('--ct23-welcome-text',contrastRatio(color,background)>=4.5?color:neutral);
 node.style.setProperty('--ct23-welcome-edge',contrastRatio(color,background)>=3?color:neutral);
 node.style.setProperty('--ct27-welcome-outline',fillOutline(color,background));
}
function themeColors(theme=effectiveTheme()){
 const bg=themeBackgrounds(theme),neutral=theme==='light'?'#141518':'#f7f7f8',a=accent(theme);
 const o=userPrefs().overMode==='custom'&&isColor(userPrefs().overColor)?userPrefs().overColor.toLowerCase():accentOpposite(a,theme);
 return {a:colorTokens(a,bg,neutral),o:colorTokens(o,bg,neutral)};
}
function applyTheme(){
 const theme=effectiveTheme();
 document.documentElement.dataset.ct2Theme=theme;
 document.body.classList.toggle('ct2-light',theme==='light');
 const root=document.getElementById('ct2App');
 const backgrounds=themeBackgrounds(theme),{a,o}=themeColors(theme);
 if(root){
  const set=(name,value)=>root.style.setProperty(name,value);
  set('--ct2-accent',a.color);set('--ct2-over',o.color);
  set('--ct22-on-accent',a.on);
  set('--ct23-accent-text',a.text);set('--ct23-over-text',o.text);
  set('--ct23-accent-icon',a.icon);set('--ct23-over-icon',o.icon);
  const surfaces=themeSurfaces(theme);
  set('--ct27-accent-card',outlineAgainst(a.color,surfaces.card));
  set('--ct27-over-card',outlineAgainst(o.color,surfaces.card));
  for(const name of ['card','surface','page','pane'])set('--ct28-accent-'+name,fillOutline(a.color,surfaces[name]));
  for(const name of ['card','surface'])set('--ct28-over-'+name,fillOutline(o.color,surfaces[name]));
  // The partial ring sits over the track and is bordered by the card.
  const ringEdge=fillOutline(a.color,surfaces.track);
  set('--ct28-ring',ringEdge==='transparent'?fillOutline(a.color,surfaces.card):ringEdge);
  document.documentElement.style.setProperty('--ct27-dialog-accent',a.color);
  document.documentElement.style.setProperty('--ct27-dialog-ink',a.on);
  document.documentElement.style.setProperty('--ct27-dialog-outline',fillOutline(a.color,surfaces.pane));
  // Focus borders and small controls must be visible even for white-on-white.
  set('--ct23-accent-edge',a.outline==='transparent'?a.color:a.outline);
  set('--ct22-danger',accessibleColor('#df6468',backgrounds));
  set('--ct2-quiet',accessibleColor(theme==='light'?'#72757d':'#85858d',backgrounds));
  for(const [key,color] of Object.entries({good:'#66d69d',mid:'#f2bd61',low:'#e87f79'}))set('--ct22-rate-'+key,accessibleColor(color,backgrounds));
 }
 applyWelcomeColors(document.getElementById('commitmentScreen'),theme,a.color);
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='light'?'#ffffff':'#0b0b0d');
}

function canMigrateDrink(d){return !String(d?.flavor||'').trim() && !!String(d?.name||'').trim();}
function upgradeCandidates(){return getMyDrinks().filter(canMigrateDrink);}

const scoreColor=rating=>rating>=8?'var(--ct22-rate-good)':rating>=5?'var(--ct22-rate-mid)':'var(--ct22-rate-low)';
function scoreBadge(r){const n=Number(r);if(!Number.isFinite(n)||n<=0)return `<span class="ct2-unrated">Not rated</span>`;return `<span class="ct2-rating" style="--rating:${scoreColor(n)}">${ic('star')} ${n.toFixed(1)}</span>`;}
function canThumb(d){const tint=drinkColor(d);return `<div class="ct2-thumb" style="--drink-color:${tint}" data-photo-key="${esc(d?.photoKey||'')}" data-photo-thumb="${esc(d?.id||'')}">${d?.packaging==='packet'?'<span class="ct21-packet" aria-hidden="true"></span>':'<span class="v142-can-illustration" aria-hidden="true"><span class="v142-can-stripe"></span></span>'}</div>`;}
function allEntries(key){return [...(data.days[key]?.entries||[])].reverse();}
function nameAndPhoto(d){return `<div class="ct2-drink-ident">${canThumb(d)}<div class="ct2-drink-copy"><strong>${esc(d?.name||'Caffeine')}</strong><small>${d?.flavor?esc(d.flavor)+' · ':''}${Number(d?.amount||0)} mg ${d?.ounces?'· '+esc(d.ounces)+' oz':''}</small></div></div>`;}
function filledHeart(d){return `<button type="button" class="ct2-heart ${d?.favorite?'on':''}" aria-label="${d?.favorite?'Remove favorite':'Mark favorite'}" data-ct2-action="fav" data-id="${esc(d?.id||'')}">${ic('heart')}</button>`;}
function loggedDateText(key){const d=dt(key);return `${dateFmt(d,{weekday:'long',month:'short',day:'numeric'})}`;}
function percentInfo(){const prev=previousSevenDayTotal(),cur=sevenDayTotal();return prev?`${cur<=prev?'−':'+'}${Math.abs(Math.round((cur-prev)/prev*100))}%`:'—';}
function statVal(type){const days=Object.entries(data.days||{});switch(type){case 'streak':return `${threshold()===null?caffeineFreeStreak():goalStats().streak} days`;case 'average':return `${fmt(weeklyAverage())} mg`;case 'change':return percentInfo();case 'free':return `${freeDays()} days`;case 'under':return `${goalStats().under} days`;case 'month':return `${fmt(days.filter(([k])=>k.slice(0,7)===keyOf(today()).slice(0,7)).reduce((s,[,v])=>s+Number(v.caffeine||0),0))} mg`;case 'total':return `${fmt(days.reduce((s,[,v])=>s+Number(v.caffeine||0),0))} mg`;case 'drinks':return `${fmt(days.reduce((s,[,v])=>s+Number(v.drinks||v.entries?.length||0),0))}`;case 'last':{const logs=days.flatMap(([k,v])=>(v.entries||[]).map(e=>({key:k,name:e.name}))).sort((a,b)=>b.key.localeCompare(a.key));return logs[0]?.name||'—';}default:return '—';}}
function statCard(type,i){return `<button class="ct2-stat" data-ct2-action="editstat" data-index="${i}" aria-label="Change ${esc(statLabels[type]||type)} statistic. Long press or tap to edit"><span class="ct2-stat-ico">${ic(type==='streak'?'coffee':type==='change'?'chart':'history')}</span><strong>${esc(statVal(type))}</strong><span>${esc(statLabels[type]||type)}</span></button>`;}
function profileDisplayName(){
 try{return (CTBackup.name(data)||'').trim();}catch(e){return '';}
}
function header(title,sub='',back=false){
 const name=profileDisplayName(),initial=name?name.charAt(0).toUpperCase():'';
 const avatar=initial?esc(initial):ic('person');
 return `<header class="ct2-header"><div class="ct2-brand"><span class="ct2-symbol" role="img" aria-label="CaffTrack coffee icon"></span>${title==='home'?'<strong class="ct5-wordmark"><span>Caff</span><span class="ct4-track-word">Track</span></strong>':`<strong>${esc(title)}</strong>`}</div><button class="ct2-head-profile ct6-profile-trigger" type="button" data-ct2-action="profile" aria-label="Open profile${name?' for '+esc(name):''}"><span class="ct6-header-name">${esc(name||'Profile')}</span><span class="ct6-header-avatar" data-header-avatar="1" aria-hidden="true">${avatar}</span></button></header>${sub?`<p class="ct2-kicker">${esc(sub)}</p>`:''}`;
}
function limitRingText(value,label){
 const text=fmt(value);
 const size=text.length>=12?' ct2-ring-compact':text.length>=8?' ct2-ring-long':text.length>=5?' ct2-ring-medium':'';
 return '<div class="ct2-ring-text'+size+'"><strong>'+text+'</strong><small>'+label+'</small></div>';
}
function ring(){const used=Number(data.days[keyOf(today())]?.caffeine||0),limit=threshold(),c=2*Math.PI*45;
 if(limit===null)return `<div class="ct2-goal-ring ct2-goal-none"><svg viewBox="0 0 112 112" aria-label="${fmt(used)} milligrams tracked today"><circle cx="56" cy="56" r="45" class="ct2-ring-track"/><circle cx="56" cy="56" r="45" class="ct2-ring-fill" stroke-dasharray="0 ${c.toFixed(2)}"/></svg><div class="ct2-ring-text"><strong>${fmt(used)}</strong><small>mg tracked</small></div></div>`;
 if(used>limit){
  const excess=used-limit;
  return `<div class="ct2-goal-ring ct2-limit-ring ct21-over"><svg viewBox="0 0 112 112" role="img" aria-label="${fmt(excess)} mg over limit"><circle cx="56" cy="56" r="45" class="ct2-ring-fill ct22-ring-over"/></svg>${limitRingText(excess,'mg over limit')}</div>`;
 }
 const left=Math.max(0,limit-used),progress=limit>0?Math.max(0,Math.min(1,left/limit)):0;
 return `<div class="ct2-goal-ring${limit===0?'':' ct2-limit-ring'}"><svg viewBox="0 0 112 112" role="img" aria-label="${fmt(left)} milligrams below your ${fmt(limit)} milligram limit"><circle cx="56" cy="56" r="45" class="ct2-ring-track"/><circle cx="56" cy="56" r="45" class="ct2-ring-fill" stroke-dasharray="${(progress*c).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 56 56)"/></svg>${limitRingText(left,limit===0?'zero limit':'mg below limit')}</div>`;}
function home(){const key=keyOf(today()),logs=allEntries(key),used=Number(data.days[key]?.caffeine||0),g=threshold();
 return `${header('home')}<section class="ct2-goal-card ct2-card"><div class="ct2-today-top"><div><p class="ct2-small-title">TODAY'S CAFFEINE <button class="ct2-help" data-ct2-action="goalhelp" aria-label="What does this counter mean?">${ic('help')}</button></p><strong class="ct2-hero-number">${fmt(used)}<span> mg</span></strong><button class="ct2-goal-edit" data-ct2-action="goal">${g===null?'Set a daily limit':`Daily limit: ${fmt(g)} mg`} ${ic('pencil')}</button><p class="ct2-muted ct2-goal-status">${g===null?'Tracking caffeine without a daily limit':used>g?'Daily limit exceeded':used===g?'At your limit · maximum reached':`${fmt(Math.max(0,g-used))} mg below your limit`}</p></div>${ring()}</div><div class="ct2-stat-track" aria-label="Three customizable statistics">${prefStats().map((x,i)=>statCard(x,i)).join('')}</div><div class="ct2-stat-hint">Tap any statistic to customize</div></section><div class="ct2-section-label"><h2>Today's Drinks</h2><button data-ct2-page="history" class="ct2-text-button">History ${ic('next')}</button></div><div class="ct2-card ct2-list">${logs.length?logs.map(e=>logRow(key,e)).join(''):`<div class="ct2-empty">No drinks logged today.<small>Tap the + to log a drink.</small></div>`}</div><div class="ct2-section-label"><h2>Last 7 days</h2><button class="ct2-text-button" data-ct2-page="history">Explore history ${ic('next')}</button></div><div class="ct2-card ct2-week-card">${chartHtml(Array.from({length:7},(_,i)=>keyOf(cloneDate(today(),i-6))).filter(k=>k>=keyOf(historyTrackingStart())),'7d')}</div>`;}
function logRow(key,e){const saved=lookupForEntry(e)||e,id=String(e.id),section='logs:'+key,open=state.expanded.get(section)===id,rating=saved?.rating??e.rating;
 const details=`${e.packaging==='packet'?'Packet · ':''}${v15EntrySlot(e)!=null?v15ClockText(v15EntrySlot(e)):'Time not recorded'} · ${fmt(e.amount)} mg${entryFlavor(e)?' · '+esc(entryFlavor(e)):''}${Number(e.portion)>0&&Number(e.portion)<1?' · '+String(e.portion*100)+'% consumed':''}`;
 return `<div class="ct2-log-item"><button class="ct2-row-main" data-ct2-action="toggle-expand" data-section="${esc(section)}" data-id="${esc(id)}" aria-expanded="${open}">${canThumb({...saved,photoKey:e.photoKey||saved.photoKey,packaging:e.packaging||saved.packaging,colorHex:e.colorHex||(e.color?V15_COLORS[e.color]:null)||saved.colorHex,color:e.color||saved.color})}<div class="ct2-drink-copy"><strong>${esc(entryFlavor(e)||drinkFlavor(saved)||e.brand||e.name)}</strong><small>${esc(e.brand||drinkBrand(saved)||'')}${e.brand||drinkBrand(saved)?' · ':''}${details}</small></div>${scoreBadge(rating)}${ic('down',open?'ct2-rotate':'')}</button>${open?`<div class="ct2-expanded"><p>Personal flavor rating: ${rating?Number(rating).toFixed(1)+'/10':'Not rated'} · Community ratings coming later</p><div class="ct2-inline-actions"><button data-ct2-action="rate-log" data-key="${esc(key)}" data-id="${esc(id)}">${rating?'Edit rating':'Rate flavor'}</button><button data-ct2-action="editlog" data-key="${esc(key)}" data-id="${esc(id)}">Edit log</button><button class="ct4-delete-log" data-ct2-action="delete-log" data-key="${esc(key)}" data-id="${esc(id)}">Remove drink</button></div></div>`:''}</div>`;}
const rangeDays={'30d':30,'3m':90,'1y':365};
const rangeAvailable=range=>!rangeDays[range]||historyDaysSinceCommitment()>=rangeDays[range];
function periodText(start,end){
 const opts=start.getFullYear()===end.getFullYear()?{month:'short',day:'numeric'}:{month:'short',day:'numeric',year:'numeric'};
 return keyOf(start)===keyOf(end)?dateFmt(start,opts):dateFmt(start,opts)+' – '+dateFmt(end,opts);
}
function rangeBounds(offset=state.offset){
 const now=today(),minimum=historyTrackingStart();
 if(state.range==='all')return {start:minimum,end:now};
 let start,end;
 if(state.range==='1y'){
  const last=new Date(now.getFullYear(),now.getMonth()+offset*12,1,12);
  start=new Date(last.getFullYear(),last.getMonth()-11,1,12);
  end=offset===0?now:new Date(last.getFullYear(),last.getMonth()+1,0,12);
 }else{
  const amount=state.range==='7d'?7:rangeDays[state.range]||7;
  end=cloneDate(now,offset*amount);start=cloneDate(end,-amount+1);
 }
 return {start:start<minimum?minimum:start,end};
}
function canGoOlder(){return state.range!=='all'&&rangeBounds(-1+state.offset).end>=historyTrackingStart();}
function daysBetween(start,end){
 const keys=[];for(let d=new Date(end);d>=start&&d<=today();d=cloneDate(d,-1)){keys.push(keyOf(d));if(keys.length>=36525)break;}return keys;
}
function histEntries(){const {start,end}=rangeBounds();return daysBetween(start,end);}
const mgOn=k=>Number(data.days[k]?.caffeine||0);
function pointSeries(keys,monthly){
 const groups=new Map();
 for(const k of [...keys].sort()){
  const id=monthly?k.slice(0,7):k;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(k);
 }
 return [...groups.values()].map(dates=>{
  const goals=dates.map(goalOnDate=>goalOn(goalOnDate)).filter(v=>v!==null);
  return {dates,mg:dates.reduce((n,k)=>n+mgOn(k),0)/dates.length,goal:goals.length?goals.reduce((n,g)=>n+g,0)/goals.length:null};
 });
}
let chartId=0;
function pointAttrs(pt,monthly){
 const start=pt.dates[0],end=pt.dates.at(-1);
 const label=monthly?dateFmt(dt(start),{month:'long',year:'numeric'}):dateFmt(dt(start),{month:'long',day:'numeric',year:'numeric'});
 return `tabindex="0" role="button" aria-label="${esc(label+' · '+fmt(Math.round(pt.mg))+' mg'+(monthly?'/day. Open month breakdown.':' · '+goalLabel(pt.goal)))}" data-ct2-action="chart-detail" data-start="${start}" data-end="${end}"`;
}
function graphSelection(){
 return '<div class="ct22-chart-selection" data-chart-selection aria-live="polite"><span>Tap a date to see exact values.</span></div>';
}
function mountainChartHtml(keys,monthly=false){
 const series=pointSeries(keys,monthly);
 if(!series.length)return '<div class="ct5-trend-empty">No dates available for this period.</div>';
 const left=44,right=344,top=18,bottom=172;
 const max=Math.max(1,...series.map(s=>Math.max(s.mg,s.goal||0)));
 const step=Math.max(10,Math.ceil(max/100)*25);
 const y=n=>bottom-(bottom-top)*n/(4*step);
 const x=i=>series.length===1?(left+right)/2:left+i*(right-left)/(series.length-1);
 const p=series.map((s,i)=>({...s,x:x(i),y:y(s.mg)}));
 const path=p.map((s,i)=>(i?'L':'M')+s.x+' '+s.y).join(' ');
 const grid=Array.from({length:5},(_,i)=>`<line class="ct5-trend-grid" x1="${left}" x2="${right}" y1="${y(i*step)}" y2="${y(i*step)}"/><text x="38" y="${y(i*step)+4}" text-anchor="end" class="ct5-trend-date">${fmt(i*step)}</text>`).join('');
 const ticks=Math.min(monthly?4:4,p.length);
 const crossYear=dt(keys[0]).getFullYear()!==dt(keys.at(-1)).getFullYear();
 const labels=Array.from({length:ticks},(_,t)=>{
  const i=ticks===1?0:Math.round(t*(p.length-1)/(ticks-1)),pt=p[i],d=dt(pt.dates[0]);
  const label=dateFmt(d,monthly?(crossYear?{month:'short',year:'2-digit'}:{month:'short'}):{month:'short',day:'numeric'});
  return `<text x="${pt.x}" y="194" text-anchor="${ticks===1?'middle':!t?'start':t===ticks-1?'end':'middle'}" class="ct5-trend-date">${esc(label)}</text>`;
 }).join('');
 let goals='',over='',previous=null;
 const dotRadius=p.length>45?1.7:p.length>15?2.5:3.6;
 const dots=[],targets=[];
 p.forEach((pt,i)=>{
  const a=p[i-1],b=p[i+1],l=a?(a.x+pt.x)/2:left-5,r=b?(pt.x+b.x)/2:right+5;
  if(pt.goal!==null){
   const gy=y(pt.goal);
   goals+=`${previous&&previous.goal!==null?'L':'M'}${l} ${gy} H${r} `;
   for(const neighbor of [a,b].filter(Boolean)){
    const midX=(neighbor.x+pt.x)/2,midY=(neighbor.y+pt.y)/2;
    if(pt.y>=gy&&midY>=gy)continue;
    const cross=midY===pt.y?pt.x:pt.x+(midX-pt.x)*(gy-pt.y)/(midY-pt.y);
    over+=`M${pt.y<gy?pt.x:cross} ${Math.min(pt.y,gy)} L${midY<gy?midX:cross} ${Math.min(midY,gy)} `;
   }
  }
  previous=pt;
  const tone=pt.goal===null?'mutedbar':pt.mg>pt.goal?'over':'accent';
  const edge=tone==='mutedbar'?'transparent':`var(--ct27-${tone}-card)`;
  dots.push(`<circle cx="${pt.x}" cy="${pt.y}" r="${dotRadius}" class="ct5-trend-point" style="fill:var(--ct2-${tone});--ct27-point-edge:${edge}"/>`);
  targets.push(`<rect ${pointAttrs(pt,monthly)} data-x="${pt.x}" data-y="${pt.y}" x="${l}" width="${r-l}" y="0" height="200" fill="transparent"/>`);
 });
 const last=p.findLast(pt=>pt.goal!==null);
 const gradient='ct22-trend-'+(++chartId);
 return `<div data-ct22-chart="${monthly?'month':'day'}"><div class="ct21-chart-head"><span>${monthly?'Daily average by month':'Daily caffeine'} (mg)</span>${last?`<strong><i></i>${monthly?'Average limit':'Daily limit'} · ${fmt(Math.round(last.goal))} mg${p.some(pt=>pt.goal!==last.goal)?' (last)':''}</strong>`:''}</div>
 <div class="ct5-mountain-wrap"><svg class="ct5-mountain-chart" viewBox="0 0 360 206" role="group" aria-label="Caffeine history. ${monthly?'Tap a month to open its breakdown.':'Tap or drag to inspect a day.'}">
 <defs><linearGradient id="${gradient}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--ct2-accent)" stop-opacity=".27"/><stop offset="1" stop-color="var(--ct2-accent)" stop-opacity=".02"/></linearGradient></defs>
 ${grid}<path d="${path} L${p.at(-1).x} ${bottom} H${p[0].x} Z" fill="url(#${gradient})"/>
 <path class="ct5-trend-line" d="${path}"/><path class="ct5-trend-over" d="${over}"/>${labels}${dots.join('')}<path class="ct22-goal-halo" d="${goals}"/><path class="ct5-trend-goal" d="${goals}"/>
 <g data-chart-cursor visibility="hidden" pointer-events="none"><line x1="0" x2="0" y1="${top}" y2="${bottom}"/><circle cx="0" cy="0" r="5"/></g>${targets.join('')}</svg></div>
 <div class="ct5-trend-legend"><span><i class="ct5-swatch ct5-swatch-caffeine"></i>Caffeine</span>${last?'<span><i class="ct22-goal-swatch"></i>Limit</span><span><i class="ct5-swatch ct5-swatch-over"></i>Above limit</span>':'<span>No limit</span>'}</div>
 ${monthly?'<p class="ct22-chart-hint">Tap a month to see its individual days.</p>':graphSelection()}</div>`;
}
function selectDay(el){
 const k=el.dataset.start,wrap=el.closest('[data-ct22-chart]'),summary=wrap?.querySelector('[data-chart-selection]');
 if(!summary||!k)return;
 const mg=mgOn(k),g=goalOn(k);
 summary.innerHTML=`<div><strong>${esc(dateFmt(dt(k),{weekday:'short',month:'short',day:'numeric',year:'numeric'}))}</strong><small>${g===null?'No limit':fmt(g)+' mg limit'}</small></div><div><strong>${fmt(mg)} mg</strong><small class="${g!==null&&mg>g?'over':''}">${g===null?'':mg>g?fmt(mg-g)+' mg over limit':'Within limit'}</small></div>`;
 wrap.querySelectorAll('[data-ct2-action="chart-detail"]').forEach(node=>{node.classList.toggle('ct22-selected',node===el);node.setAttribute('aria-pressed',String(node===el));});
 const cursor=wrap.querySelector('[data-chart-cursor]');
 if(cursor){cursor.setAttribute('visibility','visible');cursor.setAttribute('transform','translate('+el.dataset.x+' 0)');cursor.querySelector('circle').setAttribute('cy',el.dataset.y);}
}
function chartDetail(el){
 const {start,end}=el.dataset;
 if(!validTrackingDate(start)||!validTrackingDate(end))return;
 if(el.closest('[data-ct22-chart]')?.dataset.ct22Chart!=='month'){selectDay(el);return;}
 const keys=daysBetween(dt(start),dt(end)),total=keys.reduce((n,k)=>n+mgOn(k),0);
 const goalDays=keys.filter(k=>goalOn(k)!==null),within=goalDays.filter(k=>goalDayStatus(k)==='under').length;
 showSheet(sheetHeader(dateFmt(dt(start),{month:'long',year:'numeric'}),periodText(dt(start),dt(end)))+
 `<div class="ct2-card ct22-month-summary"><div class="ct2-history-total">${fmt(total)} <small>mg total</small></div><p class="ct2-muted">${fmt(Math.round(total/Math.max(keys.length,1)))} mg/day average${goalDays.length?' · '+within+'/'+goalDays.length+' days within limit':''}</p>${goalCaptionFor(keys)?`<p class="ct2-history-goal">${esc(goalCaptionFor(keys))}</p>`:''}${mountainChartHtml(keys)}</div>`);
}
function chartHtml(keys,range=state.range){
 if(range==='1y'||(range==='all'&&keys.length>90))return mountainChartHtml(keys,true);
 if(range!=='7d'&&!(range==='all'&&keys.length<=7))return mountainChartHtml(keys);
 const points=pointSeries(keys,false),max=Math.max(1,...points.map(p=>p.mg));
 if(!points.length)return '<div class="ct5-trend-empty">No dates available for this period.</div>';
 return `<div data-ct22-chart="day"><div class="ct4-chart-axis">Daily caffeine (mg)</div><div class="ct2-seven-bars ct4-chart-7d" aria-label="Daily caffeine for the selected period">${points.map(pt=>{
  const status=pt.goal===null?'neutral':pt.mg>pt.goal?'over':'under';
  return `<div class="ct2-hist-bar" ${pointAttrs(pt,false)}><div class="ct2-column-track"><i class="${status} ${pt.mg===0?'ct4-zero-bar':''}" style="height:${pt.mg===0?0:Math.max(3,Math.round(pt.mg/max*100))}%"></i></div><small>${esc(dateFmt(dt(pt.dates[0]),{weekday:'short'}))}</small></div>`;
 }).join('')}</div><div class="ct2-chart-legend"><span><i class="under"></i>Within limit</span><span><i class="over"></i>Over limit</span><span><i class="neutral"></i>No limit</span></div>${graphSelection()}</div>`;
}
function setupChartGestures(root){
 let active=null,pointer=null;
 function inspect(e,chart){
  const svg=chart.querySelector('svg.ct5-mountain-chart'),targets=[...chart.querySelectorAll('[data-ct2-action="chart-detail"]')];
  if(!targets.length)return;
  let x=e.clientX;
  if(svg){
   try{const pt=svg.createSVGPoint();pt.x=x;pt.y=e.clientY;x=pt.matrixTransform(svg.getScreenCTM().inverse()).x;}catch{return;}
  }
  const center=el=>{if(svg)return Number(el.dataset.x);const b=el.getBoundingClientRect();return b.left+b.width/2;};
  selectDay(targets.reduce((a,b)=>Math.abs(center(a)-x)<=Math.abs(center(b)-x)?a:b));
 }
 root.addEventListener('pointerdown',e=>{
  const chart=e.target.closest('[data-ct22-chart="day"]');
  if(!chart||!e.target.closest('.ct5-mountain-chart,.ct2-seven-bars')||e.button!==0)return;
  active=chart;pointer=e.pointerId;inspect(e,chart);
  try{chart.setPointerCapture(pointer);}catch{}
 });
 root.addEventListener('pointermove',e=>{if(active&&pointer===e.pointerId)inspect(e,active);});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(event,e=>{if(e.pointerId===pointer){active=null;pointer=null;}});
}
function history(){if(!rangeAvailable(state.range)){state.range='7d';state.offset=0;}if(rangeBounds(state.offset).end<historyTrackingStart())state.offset=0;const {start,end}=rangeBounds(),keys=histEntries(),total=keys.reduce((sum,k)=>sum+mgOn(k),0),num=keys.length,dayKeys=keys.filter(k=>k!==keyOf(today()));
 const logged=keys.reduce((sum,k)=>{
  const day=data.days[k];
  return sum+(day?.entries?.length||Number(day?.drinks)||0);
 },0);
 const label=state.range==='all'?'All recorded history':state.range==='7d'?'7-day view':state.range==='30d'?'30-day view':state.range==='3m'?'3-month view':'1-year view';
 return `${header('History','YOUR CAFFEINE RECORD')}<div class="ct2-range" role="group" aria-label="History date range">${[['7d','7D'],['30d','30D'],['3m','3M'],['1y','1Y'],['all','All']].map(([r,t])=>`<button type="button" data-ct2-action="range" data-range="${r}" ${!rangeAvailable(r)?`disabled aria-disabled="true" title="Unlocks after ${rangeDays[r]} days of tracking"`:''} class="${state.range===r?'active':''}">${t}</button>`).join('')}</div><div class="ct2-period"><button data-ct2-action="older" ${!canGoOlder()?'disabled':''} aria-label="Previous period">${ic('back')}</button><span>${periodText(start,end)}</span><button data-ct2-action="newer" ${state.offset>=0?'disabled':''} aria-label="Next period">${ic('next')}</button></div><section class="ct2-card ct2-history-summary"><div class="ct2-history-total">${fmt(total)} <small>mg total</small></div><p class="ct2-history-mini"><span>${num?fmt(Math.round(total/num)):0} mg/day avg</span> <span>· ${fmt(num)} ${num===1?'day':'days'}</span> <span>· ${fmt(logged)} ${logged===1?'drink':'drinks'} logged</span></p>${goalCaptionFor(keys)?`<p class="ct2-history-goal">${esc(goalCaptionFor(keys))}</p>`:''}<p class="ct2-chart-period">${label}</p>${chartHtml(keys)}</section><div class="ct2-section-label"><h2>Past Days</h2><span>${dayKeys.length} days</span></div><button class="ct2-toggle-days" data-ct2-action="toggleDays">${state.hidePast?'Show past days':'Hide past days'} ${ic(state.hidePast?'down':'up')}</button><div class="ct2-history-days">${state.hidePast?'':dayKeys.length?dayKeys.map(k=>dayRow(k)).join(''):'<div class="ct2-empty">No previous days in this period.</div>'}</div><button class="ct2-insights-button" data-ct2-action="insights">${ic('chart')} ${state.insights?'Hide insights':'Explore Insights'} ${ic('next')}</button>${state.insights?insights():''}<p class="ct2-footnote">Days without recorded caffeine display 0 mg. Historical limits stay attached to their original dates.</p>`;}
function dayRow(k){const entries=data.days[k]?.entries||[],n=Number(data.days[k]?.caffeine||0),g=goalOn(k),status=goalDayStatus(k),expanded=state.expanded.get('days')===k,p=g!==null&&g>0?Math.min(100,n/g*100):g===0&&n>0?100:0;
 return `<div class="ct2-day ct2-card"><button class="ct2-day-head" data-ct2-action="toggle-expand" data-section="days" data-id="${esc(k)}" aria-expanded="${expanded}"><span class="ct2-day-icon ${status}">${ic('history')}</span><span class="ct2-day-info"><strong>${esc(loggedDateText(k))}</strong><small>${entries.length?`${entries.length} drink${entries.length===1?'':'s'}`:'0 mg recorded'}</small></span><span class="ct2-day-amount"><strong>${fmt(n)} mg</strong><small class="${status}">${g===null?'No limit':status==='over'?fmt(n-g)+' mg over':'Within limit'}</small></span>${ic('down',expanded?'ct2-rotate':'')}</button><div class="ct2-day-track"><i class="${status}" style="width:${p}%"></i></div>${expanded?`<div class="ct2-day-details">${entries.length?[...entries].reverse().map(e=>logRow(k,e)).join(''):'<p>No drinks logged on this date.</p>'}<button class="ct2-underlink" data-ct2-action="log-date" data-date="${esc(k)}">+ Log for this day</button></div>`:''}</div>`;}
function insights(){const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],dayTotals=Array.from({length:7},()=>({mg:0,days:0})),hourTotals=Array.from({length:24},()=>({count:0,mg:0}));
 for(const [key,day] of Object.entries(data.days||{})){if(key<keyOf(historyTrackingStart()))continue;const w=dt(key).getDay();dayTotals[w].mg+=Number(day.caffeine||0);dayTotals[w].days++;
 for(const e of day.entries||[]){const slot=v15EntrySlot(e);if(slot!==null){const h=Math.floor(slot/2);hourTotals[h].count++;hourTotals[h].mg+=Number(e.amount||0);}}}
 const peak=dayTotals.map((v,i)=>({i,v:v.days?v.mg/v.days:0})).sort((a,b)=>b.v-a.v)[0];const hour=hourTotals.map((x,i)=>({i,n:x.count})).sort((a,b)=>b.n-a.n)[0];
 const hrs=h=>`${h%12||12} ${h<12?'AM':'PM'}`;
 return `<section class="ct2-insights ct2-card"><h3>At a Glance</h3><div class="ct2-insight-grid"><div><small>Peak weekday</small><strong>${peak.v?weekdays[peak.i]:'—'}</strong></div><div><small>Most common time</small><strong>${hour.n?`${hrs(hour.i)}–${hrs((hour.i+1)%24)}`:'—'}</strong></div><div><small>Caffeine-free days*</small><strong>${fmt(freeDays())}</strong></div><div><small>Best caffeine-free streak</small><strong>${bestStreak()} days</strong></div></div><small class="ct2-quiet">*Based on existing CaffTrack calculations; not individually confirmed.</small><button data-ct2-action="records">View personal records ${ic('next')}</button></section>`;}
function drinks(){return `${header('Drinks','YOUR LIBRARY')}<div class="ct2-tabs"><button data-ct2-action="drinktab" data-tab="mine" class="${state.drinkTab==='mine'?'active':''}">My Drinks</button><button data-ct2-action="drinktab" data-tab="explore" class="${state.drinkTab==='explore'?'active':''}">Explore</button></div>${state.drinkTab==='mine'?myDrinks():explore()}`;}
function myDrinks(){const todo=upgradeCandidates().length;return `<div class="ct2-drinks-toolbar"><label class="ct2-search"><span>⌕</span><input type="search" id="ct2-search" placeholder="Search flavors and brands" value="${esc(state.query)}" autocomplete="off" aria-label="Search drinks"/></label><button class="ct2-filter-trigger" data-ct2-action="filter" aria-label="Sort and filter drinks">${ic('filter')}</button></div><div class="ct2-filter-summary"><span>${getMyDrinks().length} saved flavors / drinks</span><span>${state.favsOnly?'Favorites only · ':''}${esc({recent:'Recently used',used:'Most logged',highest:'Highest rated',lowest:'Lowest rated',favorites:'Favorites first',unrated:'Unrated first',az:'A–Z',caffeine:'Highest caffeine',brand:'By brand'}[state.sort]||'Recently used')}</span></div><div id="ct2-drink-results">${myDrinksList()}</div>`;}
function singleDrinkRow(d, section='flavors'){const count=ct3UsageCount(d),expanded=state.expanded.get(section)===String(d.id);const group=getMyDrinks().filter(x=>drinkBrand(x).toLowerCase()===drinkBrand(d).toLowerCase()&&x.rating>0);const avg=group.length?(group.reduce((a,x)=>a+Number(x.rating),0)/group.length).toFixed(1):null;
 return `<div class="ct2-saved-entry"><div class="ct2-saved-main">${canThumb(d)}<button class="ct2-saved-info" data-ct2-action="toggle-expand" data-section="${esc(section)}" data-id="${esc(d.id)}" aria-expanded="${expanded}"><strong>${esc(drinkLabel(d))}</strong><small>${drinkFlavor(d)?esc(drinkBrand(d))+' · ':''}${d.packaging==='packet'?'Packet · '+fmt(d.amount)+' mg · ':variantSizes(d).length>1?variantSizes(d).length+' sizes · ':fmt(d.amount)+' mg · '}${count} logged</small></button>${scoreBadge(d.rating)}${filledHeart(d)}</div>${expanded?`<div class="ct2-expanded"><div class="ct2-inline-actions"><button data-ct2-action="quicklog" data-id="${esc(d.id)}">Log flavor</button><button data-ct2-action="rating" data-id="${esc(d.id)}">${d.rating?'Edit rating':'Rate flavor'}</button><button data-ct2-action="drink-edit" data-id="${esc(d.id)}">Edit</button></div><p>${avg?esc(drinkBrand(d))+' average: '+avg+'/10 · ':''}Community rating: not available yet</p></div>`:''}</div>`;}
function myDrinksList(){let all=[...getMyDrinks()];if(state.query.trim()){const q=state.query.trim().toLowerCase();all=all.filter(d=>`${d.name} ${d.brand||''} ${d.flavor||''}`.toLowerCase().includes(q));}if(state.favsOnly)all=all.filter(d=>d.favorite);
 switch(state.sort){case 'brand':all.sort((a,b)=>drinkBrand(a).localeCompare(drinkBrand(b))||drinkLabel(a).localeCompare(drinkLabel(b)));break;case 'favorites':all.sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite)||ct3UsageCount(b)-ct3UsageCount(a));break;case 'highest':all.sort((a,b)=>(b.rating||0)-(a.rating||0));break;case 'lowest':all.sort((a,b)=>((a.rating||0)||99)-((b.rating||0)||99));break;case 'unrated':all.sort((a,b)=>Number(!!a.rating)-Number(!!b.rating));break;case 'used':all.sort((a,b)=>ct3UsageCount(b)-ct3UsageCount(a));break;case 'az':all.sort((a,b)=>drinkLabel(a).localeCompare(drinkLabel(b)));break;case 'caffeine':all.sort((a,b)=>b.amount-a.amount);break;default:all.sort((a,b)=>ct3LastUsed(b)-ct3LastUsed(a)||Number(b.createdAt||0)-Number(a.createdAt||0));}
 if(!all.length)return `<div class="ct2-empty ct2-card">${state.favsOnly?'No favorites match.':state.query?'No matching drinks.':'Your drink library is empty.'}<small>Tap the + to add a flavor.</small></div>`;
 if(state.sort==='brand'){const groups=new Map();for(const d of all){const name=drinkBrand(d)||'Other';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(d);}
  return `<div class="ct4-brand-groups">${[...groups].map(([brand,drinks])=>{const id=brand,open=state.expanded.get('brands')===id;const rated=drinks.filter(d=>Number(d.rating)>0);const average=rated.length?(rated.reduce((n,d)=>n+Number(d.rating),0)/rated.length).toFixed(1):null;return `<div class="ct2-card ct4-brand-group"><button type="button" class="ct4-brand-button" data-ct2-action="toggle-expand" data-section="brands" data-id="${esc(id)}" aria-expanded="${open}"><span><strong>${esc(brand)}</strong><small>${drinks.length} flavor${drinks.length===1?'':'s'}${average?' · Avg. '+average+'/10':''}</small></span>${ic('down',open?'ct2-rotate':'')}</button>${open?`<div class="ct2-list">${drinks.map(d=>singleDrinkRow(d,'flavors:'+id)).join('')}</div>`:''}</div>`;}).join('')}</div>`;
 }
 return `<div class="ct2-card ct2-list">${all.map(d=>singleDrinkRow(d)).join('')}</div>`;
}
function explore(){return `<section class="ct2-explore ct2-card"><div class="ct2-explore-icon">${ic('star')}</div><h2>Community ratings</h2><p>Discover the drinks other CaffTrack users love, compare ratings, and explore popular drinks.</p><div class="ct2-explore-note">Coming later with CaffTrack accounts and a shared database. We won't display made-up global scores.</div><button data-ct2-action="drinktab" data-tab="mine">Return to My Drinks</button></section>`;}
function settings(){const name=CTBackup.name(data)||'Your name';const pref=userPrefs(),goal=threshold(),theme=pref.theme||'dark';const row=(icon,title,right,action)=>`<button data-ct2-action="${action}" class="ct2-setting-row">${ic(icon)}<span>${title}</span><small>${right}</small>${ic('next')}</button>`;
 return `${header('Settings')}<h2 class="ct2-setting-heading">Personal</h2><div class="ct2-card ct2-settings-group">${row('person','Your name',esc(name),'profile')}<div class="ct2-setting-row ct22-commitment">${ic('history')}<span>Commitment date</span><small>${data.commitment?dateFmt(dt(data.commitment),{month:'short',day:'numeric',year:'numeric'}):'Not set'}</small></div>${row('chart','Daily caffeine limit',goal===null?'Not set':fmt(goal)+' mg','goal')}${row('history','Limit history','','goal-history')}</div><h2 class="ct2-setting-heading">Appearance</h2><div class="ct2-card ct2-settings-group"><div class="ct2-setting-row">${ic('settings')}<span>Theme</span><select id="ct2-theme" aria-label="App theme"><option value="system" ${theme==='system'?'selected':''}>System</option><option value="light" ${theme==='light'?'selected':''}>Light</option><option value="dark" ${theme==='dark'?'selected':''}>Dark</option></select></div><div class="ct2-setting-row">${ic('star')}<span>Accent color<small class="ct23-color-code">${accent().toUpperCase()}</small></span><div class="ct2-accent-swatches">${suggestedAccents().map(c=>`<button class="${accent()===c?'active':''}" title="${c}" aria-label="Set accent to ${c}" aria-pressed="${accent()===c}" style="background:${c}" data-ct2-action="accent" data-color="${c}"></button>`).join('')}<label class="ct2-custom-accent ${suggestedAccents().includes(accent())?'':'ct23-custom-selected'}" title="Custom accent" style="--ct23-custom-color:${accent()};--ct23-custom-ink:${onColor(accent())}">${ic('plus')}<input id="ct2-custom-accent" aria-label="Choose any accent color" type="color" value="${accent()}"/></label></div></div></div><div class="ct2-card ct4-secondary-options"><div class="ct4-secondary-title">Above-limit chart color <span class="ct23-over-preview" style="--ct23-preview-color:${themeColors().o.color};--ct27-preview-outline:${outlineAgainst(themeColors().o.color,themeSurfaces(effectiveTheme()).card)}"><i></i><small>${themeColors().o.color.toUpperCase()}</small></span></div><label class="ct4-secondary-mode"><input type="radio" name="overMode" value="auto" ${pref.overMode!=='custom'?'checked':''}/> Automatic opposite of accent</label><label class="ct4-secondary-mode"><input type="radio" name="overMode" value="custom" ${pref.overMode==='custom'?'checked':''}/> Custom color</label><label class="ct4-secondary-picker" ${pref.overMode==='custom'?'':'hidden'}>Choose over-limit color <input id="ct4-over-color" type="color" value="${isColor(pref.overColor)?pref.overColor:themeColors().o.color}"/></label></div><h2 class="ct2-setting-heading">Support</h2><div class="ct2-card ct2-settings-group">${row('help','Help & FAQ','','faq')}${row('more','Send feedback','','feedback')}</div><h2 class="ct2-setting-heading" id="ct27-settings-legal">Legal &amp; Privacy</h2><nav class="ct2-card ct25-backup-list ct26-settings-legal" aria-labelledby="ct27-settings-legal">${CTLegal.links()}</nav><h2 class="ct2-setting-heading">Your Data</h2><div class="ct2-card ct2-settings-group">${row('upload','Backups & recovery','<span data-backup-summary></span>','backups')}${row('chart','Personal records','','records')}</div><button class="ct2-reset-placeholder" data-ct2-action="erase-device">${ic('close')} Erase this device ${ic('next')}</button>${DEVELOPER_TOOLS?`<h2 class="ct2-setting-heading">Developer tools</h2><div class="ct2-card ct2-settings-group">${row('history','Change tracking start date',dateFmt(historyTrackingStart(),{month:'short',day:'numeric',year:'numeric'}),'tracking-start')}</div>`:''}<div class="ct2-version">CaffTrack · 2.1 Beta R6</div>`;}
function openTrackingStart(){
 if(!DEVELOPER_TOOLS)return;
 showSheet(sheetHeader('Tracking start date','Temporary testing tool. Your commitment date and drink records will not change.')+
 `<form id="ct22-tracking-form"><label class="ct2-field">Tracking started on<input type="date" name="start" value="${keyOf(historyTrackingStart())}" min="1900-01-01" max="${keyOf(today())}" required></label><p class="ct2-quiet">Earlier dates enable longer chart periods. Setting a later date hides earlier entries from History without deleting them.</p><button class="ct2-primary">Save tracking start</button><button type="button" class="ct2-secondary" data-ct2-action="tracking-start-reset">Use original tracking date</button></form>`);
}
async function setTrackingStart(value){
 if(!DEVELOPER_TOOLS)return;
 if(value!==null&&!validTrackingDate(value))return alert('Choose a valid date through today.');
 if(value&&value>keyOf(inferredTrackingStart())&&!await CTDialogs.ask('Earlier records will remain saved but will be outside the history chart. Continue?',{title:'Change tracking start?',action:'Change start date'}))return;
 state.offset=0;state.expanded.clear();changePrefs({trackingStart:value});closeSheet();
}
function records(){const entries=Object.values(data.days||{}).flatMap(x=>x.entries||[]);return `${header('Personal records')}<div class="ct2-section-label"><h2>Your progress</h2></div><p class="ct2-muted">These records reflect what you logged. Days without entries may include unlogged caffeine.</p><div class="ct2-insight-grid ct2-card ct2-records"><div><small>Within limit streak</small><strong>${goalStats().streak} days</strong></div><div><small>Best within-limit streak</small><strong>${goalStats().best} days</strong></div><div><small>Caffeine-free streak</small><strong>${caffeineFreeStreak()} days</strong></div><div><small>Best caffeine-free streak</small><strong>${bestStreak()} days</strong></div><div><small>Caffeine-free days*</small><strong>${freeDays()}</strong></div><div><small>Total drinks</small><strong>${entries.length}</strong></div><div><small>7-day average</small><strong>${fmt(weeklyAverage())} mg</strong></div><div><small>7-day change</small><strong>${percentInfo()}</strong></div></div><button class="ct2-insights-button" data-ct2-page="${state.recordsFrom}">${ic('back')} Back to ${state.recordsFrom==='settings'?'Settings':'History'}</button>`;}
function shell(){return `<div class="ct2-app"><div id="ct2-content"></div><div class="ct2-dock" role="navigation" aria-label="Main navigation"><div class="ct2-dock-bg"></div><div class="ct2-notch-outline" aria-hidden="true"></div><div class="ct2-dock-items">${[['home','Home'],['history','History'],['space',''],['drinks','Drinks'],['settings','Settings']].map(([page,label])=>page==='space'?'<span></span>':`<button class="ct2-tab ${state.page===page?'active':''}" data-ct2-page="${page}" type="button">${ic(page)}<span>${label}</span></button>`).join('')}</div><button class="ct2-plus" data-ct2-action="plus" type="button" aria-label="Add" aria-expanded="${state.menu}">${ic(state.menu?'close':'plus')}</button></div><div class="ct2-add-overlay ${state.menu?'visible':''}" id="ct2-add-overlay"><div class="ct2-add-scrim" data-ct2-action="closemenu"></div><div class="ct2-add-options"><button data-ct2-action="scan">${ic('scan')} Scan barcode <span>Later</span></button><button data-ct2-action="adddrink">${ic('plus')} Add flavor to My Drinks</button><button data-ct2-action="log">${ic('coffee')} Log a drink</button></div></div><div id="ct2-sheet" class="ct2-sheet-host"></div></div>`;}
function renderContent(){const area=document.getElementById('ct2-content');if(!area)return;applyTheme();area.innerHTML=state.page==='home'?home():state.page==='history'?history():state.page==='drinks'?drinks():state.page==='records'?records():settings();
 applyTheme();loadThumbnails();CTBackup.status();}
function render(){const root=document.getElementById('ct2App');if(!root)return;const wasMenu=state.menu;root.innerHTML=shell();renderContent();if(wasMenu)root.querySelector('.ct2-add-overlay')?.classList.add('visible');}
function navigate(page){state.page=page;state.menu=false;state.expanded.clear();document.getElementById('ct2-sheet')?.replaceChildren();render();window.scrollTo({top:0,behavior:'instant'});}
function showSheet(content){state.menu=false;const menu=document.getElementById('ct2-add-overlay');menu?.classList.remove('visible');const plus=document.querySelector('.ct2-plus');if(plus)plus.innerHTML=ic('plus');const root=document.getElementById('ct2-sheet');root.innerHTML=`<div class="ct2-sheet-backdrop" data-ct2-action="closesheet"></div><section class="ct2-sheet-panel" role="dialog" aria-modal="true">${content}</section>`;}
function closeSheet(){document.getElementById('ct2-sheet')?.replaceChildren();}
function sheetHeader(title,sub=''){return `<div class="ct2-sheet-head"><div><h2>${esc(title)}</h2>${sub?`<p>${esc(sub)}</p>`:''}</div><button data-ct2-action="closesheet" aria-label="Close">${ic('close')}</button></div>`;}

function openStat(index){state.statEditing=index;
 const selected=prefStats();
 showSheet(sheetHeader('Choose a statistic','Only one of each metric can appear in your three cards.')+`<div class="ct2-option-list">${statChoices.map(t=>`<button data-ct2-action="statselect" data-stat="${t}" ${selected.includes(t)&&selected[index]!==t?'disabled title="Already on your dashboard"':''}><span>${statLabels[t]}</span><strong>${selected.includes(t)&&selected[index]!==t?'Already selected':esc(statVal(t))}</strong></button>`).join('')}</div>`);
}
function openFilter(){showSheet(sheetHeader('Sort & Filter','Browse saved flavors and brands.')+`<div class="ct2-option-list">${[['recent','Recently used'],['brand','By brand'],['favorites','Favorites first'],['used','Most logged'],['highest','Highest rated'],['lowest','Lowest rated'],['unrated','Unrated first'],['caffeine','Highest caffeine'],['az','A to Z']].map(([k,v])=>`<button data-ct2-action="sort" data-sort="${k}"><span>${v}</span>${state.sort===k?ic('check'):''}</button>`).join('')}</div><label class="ct2-switch"><input type="checkbox" id="ct2-favs-only" ${state.favsOnly?'checked':''}/> Favorites only</label>`);}
function openProfile(){const name=CTBackup.name(data)||'',letter=(name.trim().charAt(0)||'C').toUpperCase(),commit=data.commitment?dateFmt(dt(data.commitment),{year:'numeric',month:'long',day:'numeric'}):'Not set';
 showSheet(sheetHeader('Your profile')+`<button type="button" class="ct2-profile-avatar" data-ct2-action="profilephoto" data-profile-photo="1" aria-label="Change profile photo">${esc(letter)}<span>${ic('pencil')}</span></button><h2 class="ct2-profile-name">${esc(name||'CaffTrack user')}</h2><div class="ct2-profile-list ct2-card"><div class="ct2-profile-info">${ic('person')}<div><strong>Tracking on this device</strong><small>Check Backups & recovery for your latest saved copy.</small></div>${ic('help')}</div><div class="ct2-profile-info">${ic('history')}<div><strong>Commitment date</strong><small>${esc(commit)}</small></div></div></div><button class="ct2-profile-edit ct2-card" data-ct2-action="editprofile">${ic('pencil')}<span>Edit name</span>${ic('next')}</button><button type="button" class="ct2-profile-edit ct2-card" data-ct2-action="backups">${ic('upload')}<span>Backups & recovery</span>${ic('next')}</button>
`);loadThumbnails();}
function openEditProfile(){const name=CTBackup.name(data)||'';showSheet(sheetHeader('Edit name')+`<form id="ct2-profile-form"><label class="ct2-field">Your name<input name="name" maxlength="30" value="${esc(name)}" required/></label><button class="ct2-primary">Save profile</button></form>`);}
function openFAQ(){showSheet(sheetHeader('Help & FAQ')+`<div class="ct2-faq"><details><summary>When should I log a drink?</summary><p>Generally when you start drinking it. If you sip over several hours, divide the caffeine into portions or use an approximate midpoint.</p></details><details><summary>Do missing logs mean caffeine-free days?</summary><p>Not necessarily. Missing records should not automatically count as confirmed caffeine-free days.</p></details><details><summary>What does the countdown show?</summary><p>It estimates how much of the daily limit you have left. It does not measure caffeine remaining in your bloodstream.</p></details><details><summary>How can I back up my drinks?</summary><p>In Settings → Backups & recovery, export a JSON file. Keep it private and use Import to restore it on this or another device.</p></details></div>`);}
function openRating(id='',name=''){const d=id?getMyDrinks().find(d=>String(d.id)===String(id)):getSaved(name);const r=Number(d?.rating)||7;showSheet(sheetHeader(d?.rating?'Edit your flavor rating':'Rate a flavor','Optional and personal. Ratings apply to flavors, not whole brands.')+`<form id="ct2-rating-form"><input name="drinkId" type="hidden" value="${esc(d?.id||'')}"/><input name="drinkName" type="hidden" value="${esc(name||d?.name||'')}"/><h3 class="ct2-rating-name">${esc(drinkLabel(d)||name||'Your flavor')}</h3><div class="ct2-rating-big" id="ct2-rating-big" style="color:${scoreColor(r)}">${r.toFixed(1)} <small>/ 10</small></div><input id="ct2-rating-slider" name="rating" type="range" min="1" max="10" step="0.1" value="${r}"/><div class="ct2-rating-ends"><span>1.0 · Not for me</span><span>10.0 · Favorite</span></div><button class="ct2-primary">Save flavor rating</button><button class="ct2-secondary" data-ct2-action="closesheet" type="button">Maybe later</button></form>`);}
let pendingPhotoBlob=null, pendingCropImage=null, cropTarget='drink', cropState={zoom:1,x:0,y:0};
const ratingInline=(value=0)=>`<div class="ct3-rating-inline"><label class="ct2-switch"><input type="checkbox" name="rateNow" /> <span data-rating-caption>${value>0?'Edit Rating':'Rate Now'}</span><strong class="ct22-current-rating" data-current-rating ${value>0?'':'hidden'} style="color:${scoreColor(value)}">${Number(value).toFixed(1)} / 10</strong></label><div class="ct3-rating-control"><strong class="ct3-rating-display">${Number(value||7).toFixed(1)} / 10</strong><input type="range" name="rating" class="ct3-inline-rating" min="1" max="10" step="0.1" value="${Number(value)||7}"/><span class="ct3-rating-scale">1.0 · Not for me <span>10.0 · Favorite</span></span></div></div>`;
function photoPicker(title,id,name='',saved=null){
 return `<div class="ct22-file-field"><span>${esc(title)}</span><label class="ct22-file-picker">${saved?.photoKey?canThumb(saved):ic('upload')}<span class="ct22-file-copy"><strong data-photo-action>${saved?.photoKey?'Replace photo':'Choose photo'}</strong><small data-file-caption>${saved?.photoKey?'Replaces the saved drink photo':'Crop to fit the circular image'}</small></span>${ic('next')}<input id="${id}" ${name?`name="${name}"`:''} type="file" accept="image/*" aria-label="${esc(title)}"/></label></div>`;
}
function sizeRow(size={ounces:null,amount:''},i=0){return `<div class="ct3-size-row" data-size-row><label class="ct2-field">Can size (oz)<input name="sizeOunces" type="number" min="0.1" max="256" step="0.1" value="${esc(size.ounces??'')}" placeholder="e.g. 12"/></label><label class="ct2-field">Caffeine (mg)<input name="sizeAmount" type="number" min="0" max="999" step="1" value="${esc(size.amount??'')}" placeholder="200" required/></label>${i>0?`<button type="button" data-ct2-action="remove-size" class="ct3-remove-size" aria-label="Remove can size">×</button>`:''}</div>`;}
function openEditDrink(id=''){
 const d=getMyDrinks().find(x=>String(x.id)===String(id));pendingPhotoBlob=null;
 const colors=palette.concat(d&&isColor(d.colorHex)?[d.colorHex]:[]),brand=d?drinkBrand(d):'',flavor=d?drinkFlavor(d):'';
 const candidates=d?Object.values(data.days||{}).flatMap(x=>x.entries||[]).filter(e=>String(e.drinkId)===String(d.id)||(!e.drinkId&&normalizeDrinkName(e.name)===normalizeDrinkName(d.name))):[];
 const sizes=d?variantSizes(d):[{amount:'',ounces:null}];
 const title=d?'Edit flavor':'Add a drink';
 const fields=`<input type="hidden" name="id" value="${esc(d?.id||'')}"/><div class="ct2-form-grid"><label class="ct2-field">Brand<input name="brand" value="${esc(brand)}" maxlength="65" required placeholder="e.g. Monster"/></label><label class="ct2-field">Flavor<input name="flavor" value="${esc(flavor)}" maxlength="65" ${d&&!flavor?'':'required'} placeholder="e.g. Ultra White"/></label></div>${packagePicker(d)}<h3 class="ct3-form-subtitle" data-size-label>Available sizes</h3><div id="ct3-size-list">${sizes.map((s,i)=>sizeRow(s,i)).join('')}</div><button class="ct3-add-size" data-ct2-action="add-size" type="button">+ Add another can size</button><label class="ct2-field">Illustration color<div class="ct2-color-row">${colors.map(c=>`<button type="button" class="ct2-color-dot ${d&&drinkColor(d)===c?'chosen':''}" style="background:${c};--ct27-swatch-edge:${outlineAgainst(c,themeSurfaces(effectiveTheme()).pane)};--ct27-swatch-ink:${onColor(c)}" data-ct2-action="drinkcolor" data-color="${c}" aria-label="Use ${c}"></button>`).join('')}<label class="ct4-color-custom">Custom <input name="colorHex" id="ct2-drink-color" type="color" value="${d?drinkColor(d):'#9d9da4'}" aria-label="Custom drink color"/> ${ic('down')}</label></div></label>${photoPicker('Drink photo (optional)','ct2-drink-photo','photo',d)}<div id="ct3-crop-area" hidden></div>${d?.photoKey?`<label class="ct2-switch"><input id="ct2-remove-photo" type="checkbox"/> Remove current photo</label>`:''}${ratingInline(Number(d?.rating)||0)}<label class="ct2-switch"><input name="favorite" type="checkbox" ${d?.favorite?'checked':''}/> Favorite this flavor</label>${d&&candidates.length?`<label class="ct2-switch"><input name="updateHistory" type="checkbox" checked/> Update matching past logs (keep their caffeine amounts)</label>`:''}<p class="ct2-quiet">Past logs keep their original caffeine amounts, sizes and individual log photos. Logs without their own photo use the saved drink photo.</p><button class="ct2-primary">${d?'Save changes':'Save drink'}</button>`;
 showSheet(sheetHeader(title,'Save the flavor and caffeine per serving.')+`<form id="ct2-drink-form">${fields}</form>`);
 toggleRatingControls();packageView(document.getElementById('ct2-drink-form'));if(d?.photoKey)loadThumbnails();
}
function drinkIdentity(form){
 return ['brand','flavor'].map(name=>normalizeDrinkName(form.elements.namedItem(name).value));
}
function confirmMatchingSavedDrink(form, saveAttempt=false){
 if(form.elements.namedItem('id').value)return false;
 const [brand,flavor]=drinkIdentity(form);
 if(!brand||!flavor)return false;
 const identity=JSON.stringify([brand,flavor]);
 if(!saveAttempt&&form.dataset.promptedDuplicate===identity)return false;
 const saved=getSavedByParts(brand,flavor);
 if(!saved)return false;

 const host=document.getElementById('ct2-sheet');
 if(host.querySelector('#ct2-duplicate-dialog[open]'))return true;
 // Leave the draft mounted, including any selected photo and crop.
 form.dataset.promptedDuplicate=identity;
 const dialog=document.createElement('dialog');
 dialog.id='ct2-duplicate-dialog';
 dialog.className='ct2-sheet-panel';
 dialog.setAttribute('aria-labelledby','ct2-duplicate-title');
 dialog.setAttribute('aria-describedby','ct2-duplicate-message ct2-duplicate-match');
 dialog.innerHTML=`<h2 id="ct2-duplicate-title">Flavor already exists</h2>
  <p id="ct2-duplicate-message">A matching brand and flavor already exists in My Drinks. Would you like to edit it instead?</p>
  <p id="ct2-duplicate-match"><strong>Brand</strong> ${esc(drinkBrand(saved))}<br/><strong>Flavor</strong> ${esc(drinkFlavor(saved))}</p>
  <button type="button" class="ct2-primary">Edit Flavor</button>
  <button type="button" class="ct2-secondary" autofocus>Cancel</button>`;
 dialog.querySelector('.ct2-secondary').addEventListener('click',()=>dialog.close());
 dialog.querySelector('.ct2-primary').addEventListener('click',()=>{
  dialog.close();
  openEditDrink(saved.id);
  const title=document.querySelector('#ct2-sheet .ct2-sheet-head h2');
  title.tabIndex=-1;
  title.focus();
 });
 dialog.addEventListener('close',()=>dialog.remove());
 host.appendChild(dialog);
 dialog.showModal();
 return true;
}
function isDrinkIdentityField(el){
 return el?.form?.matches('#ct2-drink-form')&&(el.name==='brand'||el.name==='flavor');
}
function readSizes(form){
 if(form.elements.packaging.value==='packet'){
  const amount=Number(form.querySelector('[name=sizeAmount]').value);
  return Number.isInteger(amount)&&amount>=0&&amount<=999?[{ounces:null,amount}]:null;
 }const sizes=[...form.querySelectorAll('[data-size-row]')].map(el=>({ounces:el.querySelector('[name="sizeOunces"]').value===''?null:Number(el.querySelector('[name="sizeOunces"]').value),amount:Number(el.querySelector('[name="sizeAmount"]').value)}));
 if(!sizes.length||sizes.some(s=>!Number.isInteger(s.amount)||s.amount<0||s.amount>999||s.ounces!==null&&(!Number.isFinite(s.ounces)||s.ounces<=0||s.ounces>256)))return null;
 const key=s=>s.ounces===null?'unknown':String(s.ounces);if(new Set(sizes.map(key)).size!==sizes.length)return false;
 return sizes;
}
function toggleRatingControls(){document.querySelectorAll('.ct3-rating-inline').forEach(box=>{const c=box.querySelector('[name=rateNow]');box.querySelector('.ct3-rating-control').hidden=!c?.checked;});}
function drawCrop(){const canvas=document.getElementById('ct3-crop-canvas');if(!canvas||!pendingCropImage)return;
 const ctx=canvas.getContext('2d'),im=pendingCropImage,size=320,zoom=cropState.zoom;canvas.width=size;canvas.height=size;
 const scale=Math.max(size/im.width,size/im.height)*zoom,w=im.width*scale,h=im.height*scale;
 const maxX=Math.max(0,(w-size)/2),maxY=Math.max(0,(h-size)/2);
 const x=(size-w)/2+(cropState.x/100)*maxX,y=(size-h)/2+(cropState.y/100)*maxY;
 ctx.clearRect(0,0,size,size);ctx.drawImage(im,x,y,w,h);
}
function prepareCrop(file,target='drink'){
 if(!file)return;
 const area=target==='profile'?document.getElementById('ct3-profile-crop-area'):document.getElementById('ct3-crop-area');
 if(!area)return;
 area.replaceChildren();area.hidden=true;area.dataset.loading='';pendingCropImage=null;if(file.size>25_000_000)return alert('Choose a photo under 25 MB.');
 const image=new Image(),url=URL.createObjectURL(file);area.dataset.loading=url;
 image.onload=()=>{URL.revokeObjectURL(url);if(!area.isConnected||area.dataset.loading!==url)return;pendingCropImage=image;cropTarget=target;cropState={zoom:1,x:0,y:0};
  const mark=`<div class="ct3-crop-tool"><p>Crop preview · This circle is how the photo will appear.</p><canvas id="ct3-crop-canvas" width="320" height="320" aria-label="Circular photo crop preview"></canvas><label>Zoom<input class="ct3-crop-input" data-crop="zoom" type="range" min="1" max="3" step="0.01" value="1"/></label><label>Horizontal position<input class="ct3-crop-input" data-crop="x" type="range" min="-100" max="100" step="1" value="0"/></label><label>Vertical position<input class="ct3-crop-input" data-crop="y" type="range" min="-100" max="100" step="1" value="0"/></label></div>`;
  area.innerHTML=mark;area.hidden=false;drawCrop();
 };image.onerror=()=>{URL.revokeObjectURL(url);alert('That image could not be opened.');};image.src=url;
}
function croppedBlob(){return new Promise(resolve=>{const cv=document.getElementById('ct3-crop-canvas');if(cv){try{cv.toBlob(blob=>{if(blob)resolve(blob);else{try{resolve(blobFromDataUrl(cv.toDataURL('image/jpeg',.85)));}catch(e){resolve(null);}}},'image/jpeg',.87);}catch(e){try{resolve(blobFromDataUrl(cv.toDataURL('image/jpeg',.85)));}catch(x){resolve(null);}}}else resolve(null);});}
function openProfilePhotoEditor(){pendingPhotoBlob=null;showSheet(sheetHeader('Change profile photo','Tap a photo and crop it to fit the circular avatar.')+`${photoPicker('Profile photo','ct3-profile-file')}<div id="ct3-profile-crop-area" hidden></div><button class="ct2-primary" data-ct2-action="save-profile-photo" type="button">Save profile photo</button><p class="ct5-photo-status" id="ct5-photo-status" role="status" aria-live="polite"></p><p class="ct2-quiet">Your cropped photo is included in new backups.</p>`);}
let profilePhotoSaving=false;
async function saveProfilePhoto(){
 if(profilePhotoSaving)return;
 const canvas=document.getElementById('ct3-crop-canvas');
 if(!canvas||!pendingCropImage){alert('Select a photo and wait for the circular crop preview to appear before saving.');return;}
 const button=document.querySelector('[data-ct2-action="save-profile-photo"]');
 const status=document.getElementById('ct5-photo-status');
 profilePhotoSaving=true;if(button){button.disabled=true;button.textContent='Saving photo…';}
 if(status)status.textContent='Saving your cropped photo on this device…';
 try{
  // In iPhone Safari toBlob can fail to invoke its callback; toDataURL is synchronous.
  // A 320px JPEG is small enough for typical browser storage quotas.
  const dataUrl=canvas.toDataURL('image/jpeg',0.67);
  if(!dataUrl||dataUrl==='data:,'||dataUrl.length<100)throw new Error('Could not process image. Try another photo.');
  const key=CTBackup.id();
  await savePhoto(dataUrl,key);
  const saved=await getPhoto(key);
  if(!saved||saved.size===0)throw new Error('The browser did not retain the photo.');
  changePrefs({profilePhotoKey:key});
  openProfile();
 }catch(err){console.error('CaffTrack profile photo error:',err);
  if(status)status.textContent='Save failed: '+(err?.message||'Browser storage unavailable')+'. Try a smaller JPEG or check Safari storage settings.';
  if(button){button.disabled=false;button.textContent='Try saving again';}
 }finally{profilePhotoSaving=false;}
}

function clockDefault(){const now=appDate();const rounded=Math.floor((now.getHours()*60+now.getMinutes()+15)/30);return Math.min(47,rounded);}
const timeText=slot=>v15ClockText(Number(slot));

function photoStorageKey(id){return 'caffTrackPhoto:'+id;}
function imageDataUrl(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);});}
function blobFromDataUrl(url){const [head,body]=url.split(',');if(!body)return null;const mime=head.match(/^data:([^;]+)/)?.[1]||'image/jpeg';const raw=atob(body);const bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Blob([bytes],{type:mime});}
async function savePhoto(blobOrDataUrl,id){
 const dataUrl=typeof blobOrDataUrl==='string'?blobOrDataUrl:await imageDataUrl(blobOrDataUrl);
 if(!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl))throw new Error('Unsupported photo format');
 // Keep photos out of the same storage quota as the primary record where possible.
 const blob=typeof blobOrDataUrl==='string'?blobFromDataUrl(dataUrl):blobOrDataUrl;
 if(!blob)throw new Error('Could not encode photo');
 try{await new Promise((resolve,reject)=>{
  let finished=false,db=null;
  const timer=setTimeout(()=>finish(new Error('Photo storage timed out')),6500);
  function finish(error){if(finished)return;finished=true;clearTimeout(timer);try{db?.close();}catch(e){}error?reject(error):resolve();}
  try{const req=indexedDB.open('cafftrack-photos-v6',1);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('photos'))req.result.createObjectStore('photos');};
   req.onerror=()=>finish(req.error||new Error('Photo database failed'));
   req.onblocked=()=>finish(new Error('Photo database is blocked'));
   req.onsuccess=()=>{if(finished){req.result.close();return;}db=req.result;
     try{const tx=db.transaction('photos','readwrite');tx.objectStore('photos').put(blob,id);
       tx.oncomplete=()=>finish(null);tx.onerror=()=>finish(tx.error||new Error('Photo write failed'));}
     catch(error){finish(error);}
   };
  }catch(error){finish(error);}
 });}catch(err){
  localStorage.setItem(photoStorageKey(id),dataUrl);
  if(localStorage.getItem(photoStorageKey(id))!==dataUrl)throw err;
 }
 return id;
}
async function getPhoto(id){
 // Read this preview's photo first. Older previews are read-only fallback for imported test profiles.
 for(const key of [photoStorageKey(id),'caffTrackPreview6Photo:'+id,'caffTrackPreview5Photo:'+id,'caffTrackPreview4Photo:'+id,'caffTrackPreview3Photo:'+id]){
  try{const value=localStorage.getItem(key);if(value){const blob=blobFromDataUrl(value);if(blob)return blob;}}catch(err){}
 }
 async function readFrom(dbName){return new Promise(resolve=>{
  let done=false,db=null;const timeout=setTimeout(()=>finish(null),3000);
  function finish(value){if(done)return;done=true;clearTimeout(timeout);try{db?.close();}catch(e){}resolve(value);}
  try{const req=indexedDB.open(dbName,1);
   req.onupgradeneeded=()=>{if(dbName==='cafftrack-photos-v6')req.result.createObjectStore('photos');else req.transaction.abort();};
   req.onerror=()=>finish(null);req.onblocked=()=>finish(null);
   req.onsuccess=()=>{if(done){req.result.close();return;}db=req.result;
    if(!db.objectStoreNames.contains('photos'))return finish(null);
    const tx=db.transaction('photos','readonly'),r=tx.objectStore('photos').get(id);
    r.onsuccess=()=>finish(r.result||null);r.onerror=()=>finish(null);
   };
  }catch(err){finish(null);}
 });}
 for(const name of ['cafftrack-photos-v6','cafftrack-photos-v5','cafftrack-photos-v4','cafftrack-photos-v3','cafftrack-photos-v2']){
  const result=await readFrom(name);if(result)return result;
 }
 return null;
}
let objectUrls=[];
let thumbnailRequest=0;
async function loadThumbnails(){
 const request=++thumbnailRequest;
 for(const url of objectUrls)URL.revokeObjectURL(url);
 objectUrls=[];
 const profileAvatars=[...document.querySelectorAll('[data-profile-photo],[data-header-avatar]')];
 const photoKey=userPrefs().profilePhotoKey;
 if(photoKey && profileAvatars.length){
  const blob=await getPhoto(photoKey);
  if(request!==thumbnailRequest)return;
  if(blob&&blob.size>0){
   const url=URL.createObjectURL(blob);objectUrls.push(url);
   for(const node of profileAvatars){
    if(!node.isConnected)continue;
    node.style.backgroundImage=`url("${url}")`;
    node.classList.add('ct3-has-photo');
    if(node.matches('[data-header-avatar]'))node.innerHTML='';
   }
  }
 }
 const nodes=[...document.querySelectorAll('[data-photo-thumb]')];
 for(const node of nodes){
  const drink=getMyDrinks().find(d=>String(d.id)===node.dataset.photoThumb);
  const photoKey=node.dataset.photoKey||drink?.photoKey;if(!photoKey)continue;
  const blob=await getPhoto(photoKey);
  if(request!==thumbnailRequest)return;
  if(!blob||!node.isConnected)continue;
  const url=URL.createObjectURL(blob);objectUrls.push(url);
  const image=document.createElement('img');image.alt=drink?.name||'Drink';image.src=url;node.replaceChildren(image);
 }
}
function openGoalWelcome(){showSheet(sheetHeader('Set a daily caffeine limit?','You can set a daily limit or just track what you drink.')+`<div class="ct2-welcome-choices"><button data-ct2-action="welcome-limit">Set a daily limit ${ic('next')}</button><button data-ct2-action="nogoal">Just track my caffeine ${ic('next')}</button></div><p class="ct2-quiet">You can change this anytime in Settings.</p>`);}
function offerFlavorUpdate(){navigate('drinks');}
function startupPrompts(){if(!hasCommitted())return;const f=userPrefs();if(!f.goalPromptSeen&&f.goal===undefined)openGoalWelcome();}

function refreshPortion(){const amount=Number(document.getElementById('ct2-log-amount')?.value||0),partial=!document.getElementById('ct2-partial-options')?.hidden,portion=partial?Number(document.querySelector('[name="portion"]:checked')?.value||.5):1,output=document.getElementById('ct2-portion-mg');if(output)output.textContent=document.getElementById('ct2-log-amount')?.value!==''?`${fmt(Math.ceil(amount*portion))} mg`:'Enter mg';}


function saveProfile(e){e.preventDefault();const name=e.target.elements.namedItem("name").value.trim();if(!name)return;saveName(name);closeSheet();renderContent();}
function saveRating(e){e.preventDefault();const value=Number(e.target.elements.namedItem('rating').value);if(!Number.isFinite(value)||value<1||value>10)return;
 const foundId=e.target.elements.namedItem('drinkId').value;let drink=getMyDrinks().find(d=>String(d.id)===foundId);
 if(!drink){const raw=e.target.elements.namedItem('drinkName').value.trim();if(!raw)return;
  const all=Object.values(data.days||{}).flatMap(day=>day.entries||[]);
  const recent=[...all].reverse().find(x=>normalizeDrinkName(x.name)===normalizeDrinkName(raw));
  const brand=recent?.brand?.split(' · ')[0]||raw.split(' · ')[0];
  const flavor=recent?.flavor||raw.split(' · ').slice(1).join(' · ');
  const label=flavor?`${brand} · ${flavor}`:raw;
  drink=getMyDrinks().find(x=>normalizeDrinkName(x.name)===normalizeDrinkName(label));
  if(!drink){drink={id:String(Date.now())+Math.random(),name:label,brand,flavor,packaging:recent?.packaging||'can',amount:Number(recent?.fullAmount??recent?.amount??100),color:recent?.color||null,colorHex:recent?.colorHex||null,ounces:recent?.ounces||null,createdAt:Date.now()};getMyDrinks().push(drink);}
  if(recent){recent.drinkId=drink.id;recent.name=label;recent.brand=brand;recent.flavor=flavor;}
 }
 drink.rating=Math.round(value*10)/10;saveData();closeSheet();renderContent();}
function updateHistoricalEntryInfo(oldDrink,newDrink){
 const oldName=normalizeDrinkName(oldDrink.name),newName=newDrink.name,newFlavor=newDrink.flavor||'';
 let changed=0;
 for(const day of Object.values(data.days||{})){
  for(const e of day.entries||[]){
   const exactId=e.drinkId&&String(e.drinkId)===String(newDrink.id);
   const legacy=!e.drinkId&&normalizeDrinkName(e.name)===oldName&&(!entryFlavor(e)||normalizeDrinkName(entryFlavor(e))===normalizeDrinkName(newFlavor));
   if(!exactId&&!legacy)continue;
   e.name=newName;e.brand=newDrink.brand;e.flavor=newFlavor;e.drinkId=newDrink.id;
   // Preserve the color originally logged for this entry.
   // Preserve original caffeine totals, timestamps, fractional portions and old colors for unrelated drinks.
   changed++;
  }
 }
 return changed;
}
function linkEarlierFlavor(drink){let changed=0;for(const day of Object.values(data.days||{}))for(const entry of day.entries||[]){
 if(entry.drinkId)continue;
 if(normalizeDrinkName(entry.name)!==normalizeDrinkName(drink.brand) || normalizeDrinkName(entry.flavor)!==normalizeDrinkName(drink.flavor))continue;
 entry.name=drink.name;entry.brand=drink.brand;entry.flavor=drink.flavor;entry.drinkId=drink.id;
 // Never discard individual historical log colors or caffeine values.
 changed++;
 }return changed;}
function findLog(dayKey,id){return data.days?.[dayKey]?.entries?.find(e=>String(e.id)===String(id));}
function openEditLog(dayKey,id){const d=findLog(dayKey,id);if(!d)return;
 const color=drinkColor(d.color||d.colorHex?d:lookupForEntry(d)),slot=v15EntrySlot(d)??18;
 showSheet(sheetHeader('Edit logged drink','Changes here affect only this recorded drink.')+`<form id="ct2-edit-log-form"><input type="hidden" name="dayKey" value="${esc(dayKey)}"/><input type="hidden" name="id" value="${esc(id)}"/><label class="ct2-field">Brand<input name="name" value="${esc(drinkBrand(d))}" required maxlength="65"/></label><label class="ct2-field">Flavor<input name="flavor" value="${esc(drinkFlavor(d))}" maxlength="65"/></label>${packagePicker(d)}<div class="ct2-form-grid"><label class="ct2-field">Caffeine logged (mg)<input name="amount" type="number" min="0" max="999" step="1" required value="${esc(d.amount)}"/></label><label class="ct2-field">Time consumed<input name="timeSlot" type="range" min="0" max="47" value="${slot}" step="1"/><small class="ct2-edit-time-label" id="ct2-edit-time-text">${timeText(slot)}</small></label></div><label class="ct2-field">Drink color<div class="ct2-color-row">${palette.map(c=>`<button type="button" class="ct2-color-dot ${c===color?'chosen':''}" data-ct2-action="drinkcolor" style="background:${c}" data-color="${c}" aria-label="Color ${c}"></button>`).join('')}<input name="colorHex" id="ct2-drink-color" aria-label="Custom log color" type="color" value="${isColor(color)?color:'#9a9a9a'}"/></div></label>${photoPicker((d.photoKey?'Change photo':'Add photo')+' for this log','ct2-drink-photo','photo')}<div id="ct3-crop-area" hidden></div>${d.photoKey?'<label class="ct2-switch"><input type="checkbox" name="removePhoto"/> Remove log photo</label>':''}<button type="submit" class="ct2-primary">Save logged drink</button></form>`);
}
async function saveEditedLog(e){e.preventDefault();const f=e.target,dayKey=f.elements.namedItem('dayKey').value,id=f.elements.namedItem('id').value,entry=findLog(dayKey,id),amount=Number(f.elements.namedItem('amount').value),name=f.elements.namedItem('name').value.trim();if(!entry||!name||!Number.isInteger(amount)||amount<0||amount>999)return alert('Enter a valid drink and an amount from 0 to 999 mg.');
 const canvas=f.querySelector('canvas');
 if(f.elements.photo.files.length&&!canvas)return alert('Wait for the photo preview or choose another image.');
 if(canvas){
  try{entry.photoKey=await savePhoto(canvas.toDataURL('image/jpeg',.8),CTBackup.id());}
  catch{return alert('Could not save photo. Check device storage.');}
 }else if(f.elements.removePhoto?.checked)delete entry.photoKey;
 const flavor=f.elements.flavor.value.trim();
 if(name!==drinkBrand(entry)||flavor!==drinkFlavor(entry)){
  entry.brand=name;entry.name=canonical(name,flavor);entry.flavor=flavor;entry.drinkId=getSavedByParts(name,flavor)?.id||null;
 }
 entry.packaging=f.elements.packaging.value;if(entry.packaging==='packet')entry.ounces=null;
 if(Number(entry.amount)!==amount){entry.fullAmount=amount;entry.portion=1;}entry.amount=amount;entry.colorHex=f.elements.namedItem('colorHex').value;if(f.elements.timeSlot.value!==f.elements.timeSlot.defaultValue){entry.timeSlot=Number(f.elements.timeSlot.value);entry.timeOfDay=v15Period(entry.timeSlot);}
 const day=data.days[dayKey];day.caffeine=day.entries.reduce((n,x)=>n+Number(x.amount||0),0);day.drinks=day.entries.length;saveData();closeSheet();renderContent();}

async function saveDrink(e){e.preventDefault();const f=e.target,brand=f.elements.namedItem('brand').value.trim(),flavor=f.elements.namedItem('flavor').value.trim();
 if(confirmMatchingSavedDrink(f,true))return;
 const sizes=readSizes(f);if(!brand||(!flavor&&!f.elements.namedItem('id').value)||sizes===null)return alert('Enter a brand, flavor and valid caffeine amounts (0–999 mg).');if(sizes===false)return alert('Each can size must be unique.');
 const name=canonical(brand,flavor),old=getMyDrinks().find(x=>String(x.id)===f.elements.namedItem('id').value);
 if(getMyDrinks().some(x=>x!==old&&normalizeDrinkName(drinkBrand(x))===normalizeDrinkName(brand)&&normalizeDrinkName(drinkFlavor(x))===normalizeDrinkName(flavor)))return alert('That brand/flavor is already saved. Edit its sizes instead.');
 const prior=old?{...old}:null,d=old||{id:String(Date.now())+Math.random(),createdAt:Date.now()};
 const cv=f.querySelector('canvas'),hasNewPhoto=!!f.elements.photo.files.length;
 if(hasNewPhoto&&!cv)return alert('Wait for the photo preview.');
 let newPhotoKey=null;
 if(hasNewPhoto){
  try{
   const photo=cv.toDataURL('image/jpeg',.8);
   if(!photo||photo==='data:,')throw Error('Invalid image');
   // Never overwrite an existing blob: recovery copies and individual logs
   // might still point to it. Replace only the saved drink's reference.
   newPhotoKey=await savePhoto(photo,CTBackup.id());
   if(!(await getPhoto(newPhotoKey))?.size)throw Error('Photo not retained');
  }catch(err){return alert('Photo could not be saved. Try again. Your existing photo has been kept.');}
 }
 d.packaging=f.elements.packaging.value;d.name=name;d.brand=brand;d.flavor=flavor;d.sizes=sizes;d.amount=sizes[0].amount;d.ounces=sizes[0].ounces;
 d.colorHex=f.elements.namedItem('colorHex').value;d.favorite=f.elements.namedItem('favorite').checked;
 if(newPhotoKey)d.photoKey=newPhotoKey;
 else if(f.querySelector('#ct2-remove-photo')?.checked)d.photoKey=null;
 if(f.elements.namedItem('rateNow').checked)d.rating=Math.round(Number(f.elements.namedItem('rating').value)*10)/10;
 if(!old){getMyDrinks().push(d);linkEarlierFlavor(d);}
 if(prior&&f.elements.namedItem('updateHistory')?.checked)updateHistoricalEntryInfo(prior,d);
 saveData();closeSheet();renderContent();}
function hasSavedSize(d){return !!d && variantSizes(d).some(s=>s.ounces!==null && Number(s.ounces)>0 && Number.isFinite(Number(s.amount)));}
function logSizeSelect(d){
 return `<div class="ct4-size-picker" id="ct4-log-size-picker" data-drink-id="${esc(d?.id||'')}" ${hasSavedSize(d)?'':'hidden'}><span class="ct4-size-title">Saved can sizes</span><div class="ct4-size-choices">${hasSavedSize(d)?sizeButtons(d,'0'):''}</div></div>`;
}
function sizeButtons(d,selected='0'){const sizes=d?variantSizes(d):[];
 return `${sizes.map((s,i)=>`<button type="button" class="ct4-size-choice ${String(i)===String(selected)?'active':''}" data-ct2-action="size-choice" data-index="${i}"><strong>${s.ounces===null?'Unknown size':fmt(s.ounces)+' oz'}</strong><small>${fmt(s.amount)} mg</small></button>`).join('')}<button type="button" data-ct2-action="size-choice" data-index="custom" class="ct4-size-choice ${selected==='custom'?'active':''}"><strong>Custom</strong><small>Enter amount</small></button>`;
}
function selectSize(index){const picker=document.getElementById('ct4-log-size-picker');if(!picker)return;
 const d=getMyDrinks().find(x=>String(x.id)===picker.dataset.drinkId);
 const variant=d&&index!=='custom'?variantSizes(d)[Number(index)]:null;
 picker.dataset.selected=String(index);
 picker.querySelectorAll('[data-ct2-action="size-choice"]').forEach(b=>{const on=b.dataset.index===String(index);b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
 if(variant){document.getElementById('ct2-log-amount').value=variant.amount;document.getElementById('ct3-log-ounces').value=variant.ounces??'';}
 refreshPortion();
}
function matchSizeFromInput(field){const picker=document.getElementById('ct4-log-size-picker'),d=picker&&getMyDrinks().find(x=>String(x.id)===picker.dataset.drinkId);if(!picker)return;
 const list=d?variantSizes(d):[],amount=document.getElementById('ct2-log-amount'),ounces=document.getElementById('ct3-log-ounces');
 if(!amount||!ounces||ounces.disabled)return;
 const match=list.findIndex(v=>field==='ounces'&&ounces.value!==''&&v.ounces!==null&&Number(v.ounces)===Number(ounces.value)||field==='amount'&&amount.value!==''&&Number(v.amount)===Number(amount.value));
 if(match>=0){const v=list[match];if(field==='ounces')amount.value=v.amount;else ounces.value=v.ounces??'';selectSize(String(match));}
 else selectSize('custom');
}
function packagePicker(d){
 return `<fieldset class="ct21-package"><legend>Packaging</legend>${['can','packet'].map(type=>`<label><input type="radio" name="packaging" value="${type}" ${(d?.packaging||'can')===type?'checked':''}><span>${type==='can'?'Can':'Packet'}</span></label>`).join('')}</fieldset>`;
}
function packageView(f){
 const packet=f.elements.packaging.value==='packet';
 const picker=f.querySelector('#ct4-log-size-picker');
 if(picker){
  const d=getMyDrinks().find(d=>String(d.id)===picker.dataset.drinkId);
  picker.hidden=packet||!hasSavedSize(d);
  f.elements.ounces.disabled=packet;f.elements.ounces.closest('label').hidden=packet;
 }
 const rows=f.querySelectorAll('[data-size-row]');
 if(rows.length){
  f.querySelector('[data-size-label]').textContent=packet?'Per packet':'Available sizes';
  f.querySelector('.ct3-add-size').hidden=packet;
  rows.forEach((row,i)=>{
   row.hidden=packet&&i>0;row.querySelector('[name=sizeOunces]').closest('label').hidden=packet;
   row.querySelectorAll('input').forEach(x=>x.disabled=packet&&(i>0||x.name==='sizeOunces'));
  });
 }
}
function updateLogFromSaved(initial=false){
 const f=document.getElementById('ct2-log-form'),d=getSavedByParts(f.elements.brand.value.trim(),f.elements.flavor.value.trim());
 const picker=f.querySelector('#ct4-log-size-picker'),now=String(d?.id||'');
 const changed=picker.dataset.drinkId!==now;
 f.querySelector('[data-save-control]').hidden=!!d;
 f.elements.saveDrink.disabled=!!d;
 f.querySelector('.ct21-saved').hidden=!d;
 f.elements.flavor.required=!d||!!drinkFlavor(d);
 if(changed||initial){
  picker.dataset.drinkId=now;picker.querySelector('.ct4-size-choices').innerHTML=hasSavedSize(d)?sizeButtons(d):'';
  picker.dataset.selected=hasSavedSize(d)?'0':'custom';
  if(d){
   const v=variantSizes(d)[0];f.elements.amount.value=v.amount;f.elements.ounces.value=v.ounces??'';
  }else if(changed){f.elements.amount.value='';f.elements.ounces.value='';}
  f.elements.packaging.value=d?.packaging||'can';
  f.elements.rateNow.checked=false;f.elements.rating.value=d?.rating||7;
  f.querySelector('[data-rating-caption]').textContent=d?.rating?'Edit Rating':'Rate Now';
  const current=f.querySelector('[data-current-rating]');current.hidden=!d?.rating;current.textContent=d?.rating?Number(d.rating).toFixed(1)+' / 10':'';current.style.color=scoreColor(Number(d?.rating)||0);
  f.querySelector('.ct3-rating-display').textContent=Number(d?.rating||7).toFixed(1)+' / 10';
  toggleRatingControls();
 }
 packageView(f);refreshPortion();
}

function openLog(preset=null,day=null){const d=typeof preset==='object'?preset:getMyDrinks().find(x=>String(x.id)===String(preset)),selectedDay=day||keyOf(today()),slot=clockDefault(),v=d?variantSizes(d)[0]:null;
 showSheet(sheetHeader('Log a drink','Full caffeine amount selected automatically.')+`<form id="ct2-log-form"><div class="ct2-form-grid"><label class="ct2-field">Brand<input name="brand" id="ct3-log-brand" value="${esc(d?drinkBrand(d):'')}" list="ct3-brands" required maxlength="65" placeholder="e.g. Monster" autocomplete="off"/><datalist id="ct3-brands">${[...new Set(getMyDrinks().map(drinkBrand))].map(x=>`<option value="${esc(x)}"></option>`).join('')}</datalist></label><label class="ct2-field">Flavor<input name="flavor" id="ct3-log-flavor" value="${esc(d?drinkFlavor(d):'')}" list="ct3-flavors" maxlength="65" ${d&&!drinkFlavor(d)?'':'required'} placeholder="e.g. Ultra White" autocomplete="off"/><datalist id="ct3-flavors">${[...new Set(getMyDrinks().map(drinkFlavor).filter(Boolean))].map(x=>`<option value="${esc(x)}"></option>`).join('')}</datalist></label></div>${packagePicker(d)}<div class="ct3-log-topline">${logSizeSelect(d)}</div><div class="ct2-log-fields"><label class="ct2-field">Full caffeine (mg)<input id="ct2-log-amount" name="amount" type="number" value="${v?esc(v.amount):''}" min="0" max="999" step="1" required placeholder="200"/></label><label class="ct2-field ct2-date-field">Date<input name="date" type="date" value="${selectedDay}" max="${keyOf(today())}" required/></label></div><label class="ct2-field ct3-ounces">Can size (oz)<input id="ct3-log-ounces" name="ounces" type="number" min="0.1" max="256" step="0.1" value="${esc(v?.ounces??'')}" placeholder="12"/></label><div class="ct2-portion-box"><div class="ct2-portion-top"><span>Caffeine to log</span><strong id="ct2-portion-mg">${v?fmt(v.amount)+' mg':'Enter mg'}</strong></div><button type="button" class="ct2-partial-toggle" data-ct2-action="partial" id="ct2-partial-toggle">Log Partial Drink ${ic('down')}</button><div id="ct2-partial-options" hidden><div class="ct2-portions">${[['0.25','¼'],['0.5','½'],['0.75','¾']].map(([v,t])=>`<label><input type="radio" name="portion" value="${v}" ${v==='0.5'?'checked':''}/><span>${t}</span></label>`).join('')}</div></div></div><details id="ct2-time-details"><summary>${ic('clock')} <span>Time consumed</span><strong id="ct2-selected-time">${timeText(slot)}</strong>${ic('down')}</summary><div class="ct2-time-expand"><input type="range" name="timeSlot" id="ct2-time-slot" min="0" max="47" step="1" value="${slot}"/><div class="ct2-time-ticks"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span></div></div></details>${ratingInline(d?.rating||0)}<label class="ct2-switch" data-save-control><input name="saveDrink" type="checkbox"/> Save this flavor to My Drinks</label><p class="ct21-saved" hidden>${ic('check')} Saved to My Drinks</p>
<button type="submit" class="ct2-primary">Log drink</button></form>`);
 const picker=document.getElementById('ct4-log-size-picker');if(picker)picker.dataset.selected=d?'0':'custom';updateLogFromSaved(true);
}
function saveLog(e){e.preventDefault();const f=e.target,brand=f.elements.namedItem('brand').value.trim(),flavor=f.elements.namedItem('flavor').value.trim(),base=Number(f.elements.namedItem('amount').value),dayKey=f.elements.namedItem('date').value,slot=Number(f.elements.namedItem('timeSlot').value);
 if(!brand||(!flavor&&!getSavedByParts(brand,flavor))||!Number.isInteger(base)||base<0||base>999)return alert('Enter a brand, flavor, and full caffeine amount between 0–999 mg.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)||dayKey>keyOf(today())||Number.isNaN(dt(dayKey).getTime()))return alert('Select a valid date that is not in the future.');
 const packaging=f.elements.packaging.value,ozRaw=packaging==='packet'?'':f.elements.namedItem('ounces').value,ounces=ozRaw===''?null:Number(ozRaw);if(ounces!==null&&(!Number.isFinite(ounces)||ounces<=0||ounces>256))return alert('Invalid size.');
 const partial=!document.getElementById('ct2-partial-options')?.hidden,portion=partial?Number(f.querySelector('[name="portion"]:checked')?.value||.5):1,amount=Math.ceil(base*portion),name=canonical(brand,flavor);
 let d=getSavedByParts(brand,flavor);
 if(f.elements.namedItem('saveDrink').checked&&!d){d={id:String(Date.now())+Math.random(),name,brand,flavor,packaging,amount:base,ounces,sizes:[{amount:base,ounces}],createdAt:Date.now(),colorHex:'#a0a0a0'};getMyDrinks().push(d);}
 if(f.elements.namedItem('rateNow').checked){if(!d){d={id:String(Date.now())+Math.random(),name,brand,flavor,packaging,amount:base,ounces,sizes:[{amount:base,ounces}],createdAt:Date.now(),colorHex:'#a0a0a0'};getMyDrinks().push(d);}d.rating=Math.round(Number(f.elements.namedItem('rating').value)*10)/10;}
 const entry={id:String(Date.now())+Math.random(),name:d?.name||name,brand,flavor,packaging,amount,fullAmount:base,portion,timeSlot:slot,timeOfDay:v15Period(slot),ounces,color:d?.color||null,colorHex:d?.colorHex||null,drinkId:d?.id||null};
 const day=getDayData(dayKey);day.entries.push(entry);day.caffeine=day.entries.reduce((t,x)=>t+Number(x.amount||0),0);day.drinks=day.entries.length;
 saveData();closeSheet();renderContent();}

function openGoalHelp(){showSheet(sheetHeader('About your caffeine counter')+`<p>Your daily limit is a maximum. The ring shows how the amount you logged compares with that limit. The difference is for tracking and does not suggest consuming more caffeine.</p><p class="ct2-quiet">The ring does not measure how much caffeine is still in your body.</p>`);}
function toggleExpanded(el){
 const {section,id}=el.dataset;
 if(state.expanded.get(section)===id)state.expanded.delete(section);
 else state.expanded.set(section,id);
 renderContent();
 const selector=`[data-ct2-action="toggle-expand"][data-section="${CSS.escape(section)}"][data-id="${CSS.escape(id)}"]`;
 document.querySelector(`#ct2-content ${selector}`)?.focus();
}
async function activate(action,el){const id=el.dataset.id,key=el.dataset.key;switch(action){
 case 'plus':state.menu=!state.menu;render();break;
 case 'closemenu':state.menu=false;render();break;
 case 'log':openLog();break;case 'log-date':openLog(null,el.dataset.date);break;
 case 'adddrink':openEditDrink();break;
 case 'toggle-expand':toggleExpanded(el);break;
 case 'scan':showSheet(sheetHeader('Barcode scanner')+'<p class="ct2-quiet">Barcode scanning is planned for a later release. No product database is connected yet.</p>');break;
 case 'goal':openGoal();break;case 'erase-device':await CTBackup.eraseDevice();break;case 'goalhelp':openGoalHelp();break;
 case 'welcome-limit':changePrefs({goalPromptSeen:true});openGoal();break;case 'nogoal':setNoGoal();break;
 case 'flavorreview':changePrefs({flavorPromptSeen:true});navigate('drinks');break;
 case 'dismiss-migration':changePrefs({flavorPromptSeen:true});closeSheet();if(!userPrefs().goalPromptSeen&&userPrefs().goal===undefined)openGoalWelcome();break;
 case 'migration':offerFlavorUpdate();break;

 case 'add-size':document.getElementById('ct3-size-list')?.insertAdjacentHTML('beforeend',sizeRow({},1));break;
 case 'remove-size':el.closest('[data-size-row]')?.remove();break;
 case 'size-choice':selectSize(el.dataset.index);break;
 case 'delete-log':{const e=findLog(key,id);if(!e||!await CTDialogs.ask('Remove this logged drink? Your daily total will be recalculated.',{title:'Remove logged drink?',action:'Remove drink'}))break;const day=data.days?.[key];day.entries=day.entries.filter(x=>String(x.id)!==String(id));day.caffeine=day.entries.reduce((n,x)=>n+Number(x.amount||0),0);day.drinks=day.entries.length;if(state.expanded.get('logs:'+key)===id)state.expanded.delete('logs:'+key);saveData();renderContent();break;}
 case 'profilephoto':openProfilePhotoEditor();break;
 case 'save-profile-photo':saveProfilePhoto();break;
 case 'partial':{const options=document.getElementById('ct2-partial-options');if(options){options.hidden=!options.hidden;el.innerHTML=options.hidden?`Log Partial Drink ${ic('down')}`:`Log Full Drink Instead ${ic('up')}`;refreshPortion();}break;}
 case 'full':{const options=document.getElementById('ct2-partial-options');if(options)options.hidden=true;const btn=document.getElementById('ct2-partial-toggle');if(btn){btn.innerHTML=`Log Partial Drink ${ic('down')}`;}refreshPortion();break;}
 case 'drinkcolor':{const input=document.getElementById('ct2-drink-color');if(input){input.value=el.dataset.color;document.querySelectorAll('.ct2-color-dot').forEach(x=>x.classList.toggle('chosen',x===el));}break;}
 case 'setgoalquick':{const x=document.querySelector('#ct2-goal-form [name="goal"]');if(x){x.value=el.dataset.value;x.dispatchEvent(new Event('input',{bubbles:true}));}break;}
 case 'editstat':openStat(Number(el.dataset.index));break;
 case 'statselect':{const v=[...prefStats()];if(v.some((s,i)=>i!==state.statEditing&&s===el.dataset.stat))break;v[state.statEditing]=el.dataset.stat;changePrefs({stats:v});closeSheet();break;}
 case 'editlog':openEditLog(key,id);break;
 case 'rate-log':{const entry=findLog(key,id);const drink=entry&&lookupForEntry(entry);openRating(drink?.id||'',entry?.name||'');break;}
 case 'rate-name':openRating('',el.dataset.name);break;
 case 'rating':openRating(id);break;
 case 'fav':{const d=getMyDrinks().find(x=>String(x.id)===String(id));if(d){d.favorite=!d.favorite;saveData();renderContent();}break;}
 case 'quicklog':openLog(id);break;case 'drink-edit':openEditDrink(id);break;
 case 'filter':openFilter();break;case 'sort':state.sort=el.dataset.sort;closeSheet();renderContent();break;
 case 'drinktab':state.drinkTab=el.dataset.tab;renderContent();break;
 case 'range':if(!rangeAvailable(el.dataset.range))break;state.range=el.dataset.range;state.offset=0;state.expanded.clear();renderContent();break;
 case 'older':if(!canGoOlder())break;state.offset--;state.expanded.clear();renderContent();break;
 case 'newer':state.offset=Math.min(0,state.offset+1);state.expanded.clear();renderContent();break;
 case 'insights':state.insights=!state.insights;renderContent();break;
 case 'toggleDays':state.hidePast=!state.hidePast;renderContent();break;
 case 'profile':openProfile();break;case 'editprofile':openEditProfile();break;
 case 'faq':openFAQ();break;
 case 'backups':CTBackup.open();break;
 case 'feedback':CTFeedback.open(showSheet,sheetHeader);break;
 case 'goal-history':goalHistory();break;
 case 'tracking-start':if(DEVELOPER_TOOLS)openTrackingStart();break;
 case 'tracking-start-reset':if(DEVELOPER_TOOLS)setTrackingStart(null);break;
 case 'edit-goal':openGoal(el.dataset.date);break;
 case 'chart-detail':chartDetail(el);break;
 case 'records':state.recordsFrom=state.page==='settings'?'settings':'history';navigate('records');break;
 case 'accent':changePrefs({accent:el.dataset.color});break;
 case 'closesheet':closeSheet();break;}
}
function events(root){
 setupChartGestures(root);
 root.addEventListener('click',e=>{
  // Run before native validation so Save can reopen the prompt even if sizes are blank.
  const save=e.target.closest('#ct2-drink-form button.ct2-primary');
  if(save&&confirmMatchingSavedDrink(save.form,true)){e.preventDefault();return;}
  const tab=e.target.closest('[data-ct2-page]');
  if(tab){navigate(tab.dataset.ct2Page);return;}
  const cmd=e.target.closest('[data-ct2-action]');
  if(cmd)activate(cmd.dataset.ct2Action,cmd);
 });
 root.addEventListener('submit',async e=>{e.preventDefault();const id=e.target.getAttribute('id');if(id==='ct2-goal-form')saveGoal(e);else if(id==='ct22-tracking-form'&&DEVELOPER_TOOLS)setTrackingStart(e.target.elements.start.value);else if(id==='ct2-profile-form')saveProfile(e);else if(id==='ct2-rating-form')saveRating(e);else if(id==='ct2-drink-form')await saveDrink(e);else if(id==='ct2-log-form')saveLog(e);else if(id==='ct2-edit-log-form')await saveEditedLog(e);});
 // Wait until the identity fields are complete so a saved name that is a
 // prefix of a new flavor does not interrupt typing.
 root.addEventListener('focusout',e=>{
  if(!isDrinkIdentityField(e.target)||isDrinkIdentityField(e.relatedTarget))return;
  if(e.relatedTarget?.closest('[data-ct2-action="closesheet"]'))return;
  const form=e.target.form;
  // Let the focus change finish before the modal takes focus.
  setTimeout(()=>{
   if(form.isConnected&&!isDrinkIdentityField(document.activeElement))confirmMatchingSavedDrink(form);
  },0);
 });
 root.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing&&isDrinkIdentityField(e.target)&&confirmMatchingSavedDrink(e.target.form,true))e.preventDefault();
 });
 root.addEventListener('input',e=>{const id=e.target.id;
 if(isDrinkIdentityField(e.target)){
  const form=e.target.form;
  if(form.dataset.promptedDuplicate&&form.dataset.promptedDuplicate!==JSON.stringify(drinkIdentity(form))){
   delete form.dataset.promptedDuplicate;
  }
 }
 if(id==='ct2-search'){state.query=e.target.value;const list=document.getElementById('ct2-drink-results');if(list)list.innerHTML=myDrinksList();loadThumbnails();}
 else if(id==='ct2-rating-slider'){const value=Number(e.target.value),label=document.getElementById('ct2-rating-big');if(label){label.style.color=scoreColor(value);label.innerHTML=`${value.toFixed(1)} <small>/ 10</small>`;}}
 else if(id==='ct2-time-slot'){const label=document.getElementById('ct2-selected-time');if(label)label.textContent=timeText(e.target.value);}
 else if(id==='ct2-drink-color'){document.querySelectorAll('.ct2-color-dot').forEach(x=>x.classList.toggle('chosen',x.dataset.color===e.target.value));}
 else if(id==='ct3-log-brand'||id==='ct3-log-flavor'){updateLogFromSaved();}
 else if(id==='ct2-log-amount'){matchSizeFromInput('amount');refreshPortion();}
 else if(id==='ct3-log-ounces'){matchSizeFromInput('ounces');refreshPortion();}
 else if(e.target.classList.contains('ct3-inline-rating')){const b=e.target.closest('.ct3-rating-inline');if(b)b.querySelector('.ct3-rating-display').textContent=Number(e.target.value).toFixed(1)+' / 10';}
 else if(e.target.classList.contains('ct3-crop-input')){cropState[e.target.dataset.crop]=Number(e.target.value);drawCrop();}
 else if(id==='ct2-log-amount')refreshPortion();
 else if(e.target.name==='timeSlot'&&e.target.closest('#ct2-edit-log-form')){const lbl=document.getElementById('ct2-edit-time-text');if(lbl)lbl.textContent=timeText(e.target.value);}
 });
 root.addEventListener('change',e=>{const id=e.target.id;
 if(e.target.type==='file'&&e.target.files?.[0]){const caption=e.target.closest('.ct22-file-picker')?.querySelector('[data-file-caption]');if(caption)caption.textContent=e.target.files[0].name||'Photo selected';}
 if(e.target.name==='packaging')packageView(e.target.form);
 else if(id==='ct2-favs-only'){state.favsOnly=e.target.checked;renderContent();closeSheet();}
 else if(id==='ct2-custom-accent'){if(isColor(e.target.value))changePrefs({accent:e.target.value});}
 else if(id==='ct2-theme')changePrefs({theme:e.target.value});
 else if(id==='ct2-drink-photo'&&e.target.files[0]){const remove=e.target.form?.querySelector('#ct2-remove-photo');if(remove)remove.checked=false;prepareCrop(e.target.files[0],'drink');}
 else if(id==='ct3-profile-file'&&e.target.files[0])prepareCrop(e.target.files[0],'profile');
 else if(e.target.name==='rateNow')toggleRatingControls();
 else if(e.target.name==='overMode'){changePrefs(e.target.value==='custom'&&!isColor(userPrefs().overColor)?{overMode:'custom',overColor:themeColors().o.color}:{overMode:e.target.value});}
 else if(id==='ct4-over-color'){changePrefs({overColor:e.target.value,overMode:'custom'});}
 else if(e.target.name==='portion')refreshPortion();
 });
 document.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&e.target.matches('[role=button][data-ct2-action=chart-detail]')){e.preventDefault();chartDetail(e.target);}if(e.key==='Escape'&&!e.target.closest('dialog')){closeSheet();if(state.menu){state.menu=false;render();}}});
}
function init(){
 document.body.classList.add('ct2-active');const root=document.createElement('div');root.id='ct2App';document.body.appendChild(root);
 const form=document.getElementById('ct7-onboard-form');
 form.addEventListener('change',event=>{if(event.target.name==='onboardGoal')toggleOnboardingGoal();});
 form.addEventListener('submit',event=>{
  event.preventDefault();
  if(commitWithName()){CTLegal.clearDraft();navigate('home');}
 });
 migrateLegacyLabels();booting=false;
 CTBackup.start({read:()=>data, getPhoto, imageDataUrl, savePhoto, showSheet, sheetHeader, esc, closeSheet,
  replace(next){data=next;booting=true;try{normalizeData();addHistoryDrinksToMyDrinks();migrateLegacyLabels();}finally{booting=false;}},
  refresh(){state.expanded.clear();render();if(hasCommitted()){closeCommitment();CTLegal.clearDraft();}else showCommitment();}});
 render();events(root);applyTheme();matchMedia('(prefers-color-scheme: light)').addEventListener?.('change',()=>{if((userPrefs().theme||'dark')==='system')renderContent();});
 if(!hasCommitted())showCommitment();else closeCommitment();
 let lastDay=keyOf(today());
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&lastDay!==keyOf(today())){lastDay=keyOf(today());state.offset=0;renderContent();}
 });
}
function startR6(){
 CTBackup.startSession(startWithStorage);
}
function startWithStorage(){
 const gate=document.getElementById('ct26-legal-gate');
 function initialTheme(){
  let prefs={};
  try{prefs=JSON.parse(localStorage.getItem('caffTrackData'))?.ct2||{};}catch{}
  const theme=resolveTheme(prefs.theme);
  document.documentElement.dataset.ct2Theme=theme;
  const color=isColor(prefs.accent)?prefs.accent:suggestedAccents(theme)[0];
  applyWelcomeColors(gate,theme,color);
 }
 initialTheme();
 matchMedia('(prefers-color-scheme: light)').addEventListener?.('change',()=>{if(!gate.hidden)initialTheme();});
 CTLegal.startRevision4(()=>{
  data=loadData();normalizeData();addHistoryDrinksToMyDrinks();init();
  CTLimits.connect(document.getElementById('onboardGoalAmount'),document.getElementById('ct27-onboard-guidance'));
  CTLegal.setupOnboarding(hasCommitted());
 });
}
document.addEventListener('DOMContentLoaded',startR6);
})();
