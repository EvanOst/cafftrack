'use strict';
// Only recognized application fields cross the export, restore and backup boundary.
const CTPayload = (() => {
 const version = 6;
 const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
 const string = value => typeof value === 'string' && value.length <= 1024;
 const photoLimit = 8 * 1024 * 1024;
 const fileLimit = 64 * 1024 * 1024;
 const bool = value => typeof value === 'boolean';
 const number = (value, min=0, max=Number.MAX_SAFE_INTEGER) => {
  const n = typeof value === 'string' && value.trim() ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
 };
 const numeric = (min,max) => value => number(value,min,max);
 const integer = (min,max) => value => number(value,min,max) && Number.isInteger(Number(value));
 const id = value => string(value) && value.length > 0 || typeof value === 'number' && number(value);
 const oneOf = (...values) => value => values.includes(value);
 const color = value => string(value) && /^#[\da-f]{6}$/i.test(value);
 const date = value => {
  if (!string(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value<'1900-01-01') return false;
  const parsed = new Date(value+'T00:00:00Z');
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0,10)===value;
 };
 const timed = value => string(value) && Number.isFinite(Date.parse(value));
 const optional = check => value => value===null || check(value);
 const caffeine = numeric(0,999);
 // Historical entries can exceed today's 999 mg input limit. Never clip a recorded dose.
 const recordedCaffeine = numeric(0,9999);
 const size = {ounces:optional(numeric(0,256)),amount:caffeine};
 const drink = {
  id:optional(id), name:string, brand:optional(string), flavor:optional(string),
  packaging:optional(oneOf('can','packet')), amount:caffeine, ounces:optional(numeric(0,256)),
  color:optional(oneOf('blue','purple','pink','teal','coral','gold')), colorHex:optional(color),
  photoKey:optional(id), rating:optional(numeric(0,10))
 };
 const entry = {...drink, drinkId:optional(id), portion:optional(numeric(0,1)), fullAmount:optional(caffeine),
  timeSlot:optional(integer(0,47)), timeOfDay:optional(oneOf('morning','afternoon','night'))};
// Older exports may encode quantities as numeric strings. Keep identifiers untouched.
 const savedDrink = {...drink,favorite:optional(bool),createdAt:optional(numeric(0))};
 const historicalEntry = {...entry, amount:recordedCaffeine, fullAmount:optional(recordedCaffeine)};
 const rootFields = {commitment:optional(date),historyDrinksMigrated:bool,_exportedAt:timed};
 const dayFields = {caffeine:numeric(0,99990000),drinks:integer(0,10000)};
 const limitFields = {date,goal:optional(integer(0,9999))};
 const recognizedStat = oneOf('streak','average','change','free','under','month','total','drinks','last');
 const numericFields = new Set(['amount','ounces','rating','portion','fullAmount','timeSlot','createdAt','caffeine','drinks','goal']);
 const prefFields = {
  profileName:optional(string), profilePhotoKey:optional(id), theme:optional(oneOf('dark','light','system')),
  accent:optional(color), overColor:optional(color), overMode:optional(oneOf('auto','custom')),
  goal:optional(integer(0,9999)), goalPromptSeen:optional(bool), flavorPromptSeen:optional(bool),
  trackingStart:optional(date)
 };
 function fail(field) {
  throw Error('Invalid CaffTrack backup field: '+field+'. No data was imported or sent.');
 }
 function record(value, fields, path) {
  if (!object(value)) fail(path);
  return Object.fromEntries(Object.entries(fields).flatMap(([key,test]) => {
   if (!Object.hasOwn(value,key)) return [];
   const field=value[key];
   if (!test(field)) fail(path+'.'+key);
   return [[key,typeof field==='string'&&numericFields.has(key)?Number(field):field]];
  }));
 }
 function list(value, map, path, limit=10000) {
  if (!Array.isArray(value) || value.length>limit) fail(path);
  return value.map((item,i)=>map(item,path+'['+i+']'));
 }
 function projectDrink(value, path, saved, allowHistory=false) {
  const fields=saved?savedDrink:(allowHistory?historicalEntry:entry);
  const out=record(value,fields,path);
  if (!Object.hasOwn(out,'name') || !Object.hasOwn(out,'amount')) fail(path);
  if (saved && value.sizes!=null) {
   out.sizes=list(value.sizes,(item,loc)=>{
    const serving=record(item,size,loc);
    if (!Object.hasOwn(serving,'amount')) fail(loc+'.amount');
    return serving;
   },path+'.sizes',100);
  }
  return out;
 }
 function photoKeys(value) {
  return new Set([value.ct2?.profilePhotoKey,...(value.myDrinks||[]).map(d=>d.photoKey),
   ...Object.values(value.days).flatMap(d=>(d.entries||[]).map(e=>e.photoKey))]
   .filter(key=>key!=null).map(String));
 }
 function validImage(image) {
  return typeof image==='string'&&image.length<=photoLimit&&/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(image);
 }
 function photos(source,value) {
  if (!object(source)) fail('_photos');
  const output=Object.create(null);
  for (const key of photoKeys(value)) {
   if (!Object.hasOwn(source,key)) continue;
   const image=source[key];
   if (!validImage(image)) fail('_photos image');
   output[key]=image;
  }
  return output;
 }
 function project(source,allowHistory=false) {
  const value=record(source,rootFields,'backup');
  if (Object.hasOwn(source,'schemaVersion') && source.schemaVersion!==version) fail('schemaVersion');
  if (!object(source.days)||Object.keys(source.days).length>36600) fail('days');
  value.schemaVersion=version;
  value.days=Object.fromEntries(Object.entries(source.days).map(([day,info])=>{
   if (!date(day)) fail('day date');
   const path='days.'+day, out=record(info,dayFields,path);
   if (info.entries!=null) out.entries=list(info.entries,(v,p)=>projectDrink(v,p,false,allowHistory),path+'.entries');
   return [day,out];
  }));
  if (source.myDrinks!=null) value.myDrinks=list(source.myDrinks,(v,p)=>projectDrink(v,p,true),'myDrinks');
  if (source.ct2!=null) {
   const prefs=source.ct2;
   value.ct2=record(prefs,prefFields,'settings');
   if (prefs.stats!=null) {
    const stats=list(prefs.stats,(v,p)=>{if(!string(v))fail(p);return v;},'stats');
    value.ct2.stats=[...new Set(stats.filter(recognizedStat))].slice(0,3);
   }
   if (prefs.goalEvents!=null) value.ct2.goalEvents=list(prefs.goalEvents,(v,p)=>{
    const event=record(v,limitFields,p);
    if (!Object.hasOwn(event,'date')||!Object.hasOwn(event,'goal')) fail(p);
    return event;
   },'limit history');
  }
  if (Object.hasOwn(source,'_photos')) value._photos=photos(source._photos,value);
  return value;
 }
 // A compatibility pass only for data crossing an existing storage boundary. It never
 // mutates its input. Report every excluded field so the caller can preserve the original
 // outside of the active record, ordinary exports and cloud backups.
 function ingest(source) {
  if(!object(source)||!object(source.days))fail('days');
  if(Object.hasOwn(source,'schemaVersion')&&source.schemaVersion!==version)fail('schemaVersion');
  const notes=new Set();
  let changes=0,quarantined=0;
  function report(message,n=1){
   changes+=n;
   notes.add(message);
  }
  function fields(input,schema,other=[]){
   const output={};
   if(!object(input)){
    report('Unreadable fields');
    return output;
   }
   for(const key of Object.keys(input)){
    if(!Object.hasOwn(schema,key)){
     if(!other.includes(key))report('Unrecognized fields');
     continue;
    }
    const v=input[key];
    if(!schema[key](v))report('Invalid '+key);
    else output[key]=v;
   }
   return output;
  }
  function items(input,convert,limit=10000){
   if(input==null)return [];
   if(!Array.isArray(input)){
    report('Malformed list');
    return [];
   }
   const out=[];
   for(const item of input){
    const converted=out.length<limit&&object(item)?convert(item):null;
    if(converted)out.push(converted);
    else{
     quarantined++;
     report('Unsupported records');
    }
   }
   return out;
  }
  function historicalDrink(input,saved){
   const out=fields(input,saved?savedDrink:historicalEntry,saved?['sizes']:[]);
   if(saved&&input.sizes!=null){
    out.sizes=items(input.sizes,v=>{
     const serving=fields(v,size);
     return serving.amount==null?null:serving;
    },100);
    if(out.amount==null&&out.sizes.length){
     out.amount=out.sizes[0].amount;
     report('Recovered saved drink amount');
    }
   }
   if(out.amount==null)return null;
   if(!out.name?.trim()){
    const label=[out.brand,out.flavor].filter(Boolean).join(' · ');
    out.name=string(label)&&label.trim()?label:'Caffeine';
    report('Recovered missing names');
   }
   if(!saved&&input.timeOfDay==='evening')out.timeOfDay='night';
   return out;
  }
  const cleaned=fields(source,rootFields,['days','myDrinks','ct2','_photos','_sync','schemaVersion']);
  cleaned.days={};
  let n=0;
  for(const [key,d] of Object.entries(source.days)){
   if(!date(key)||!object(d)||n>=36600){
    report('Unsupported days');
    quarantined++;
    continue;
   }
   n++;
   const day=fields(d,dayFields,['entries']);
   if(d.entries!=null)day.entries=items(d.entries,v=>historicalDrink(v,false));
   cleaned.days[key]=day;
  }
  if(source.myDrinks!=null)cleaned.myDrinks=items(source.myDrinks,v=>historicalDrink(v,true));
  if(source.ct2!=null){
   const prefs=source.ct2;
   cleaned.ct2=fields(prefs,prefFields,['stats','goalEvents']);
   if(prefs.stats!=null){
    const stats=Array.isArray(prefs.stats)?prefs.stats:[];
    cleaned.ct2.stats=[...new Set(stats.filter(recognizedStat))].slice(0,3);
    if(!Array.isArray(prefs.stats)||stats.length!==cleaned.ct2.stats.length)report('Unsupported dashboard stats');
   }
   if(prefs.goalEvents!=null)cleaned.ct2.goalEvents=items(prefs.goalEvents,v=>{
    const event=fields(v,limitFields);
    return event.date&&Object.hasOwn(event,'goal')?event:null;
   });
  }
  if(Object.hasOwn(source,'_photos')){
   const keys=photoKeys(cleaned);
   cleaned._photos=Object.create(null);
   if(!object(source._photos))report('Unreadable photo collection');
   else for(const [key,image] of Object.entries(source._photos)){
    if(keys.has(key)&&validImage(image))cleaned._photos[key]=image;
    else report('Unrecognized or unavailable photos');
   }
  }
  return {value:project(cleaned,true),changes,quarantined,notes:[...notes]};
 }
 return {project,ingest,photos,fileLimit};
})();
