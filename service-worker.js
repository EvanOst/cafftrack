const build='2.1-b6-r6-local1';
const scope=new URL(self.registration.scope);
const cacheName='cafftrack-'+build+':'+scope.pathname;
const policies=['privacy-policy','consumer-health-data-policy','terms-of-service','medical-disclaimer'];
const styles=['style.css','cafftrack6-legal.css',...[2,3,4,5,6,7,21].map(n=>'cafftrack'+n+'.css')];
const scripts=['legal.js','dialogs.js','limits.js','feedback.js','backup-payload.js','firebase-config.js','backup.js','cafftrack2.js','script.js'];
const appFiles=['index.html','manifest.json','assets/cafftrack-coffee-mark.png','assets/cafftrack-icon-192.png','assets/cafftrack-icon-512.png',
 ...policies.map(name=>'legal/'+name+'.html'), ...[...styles,...scripts].map(name=>name+'?v='+build)];
// Also remove cached cloud code for this scope when replacing a private worker.
const appPaths=new Set([...appFiles.map(file=>file.split('?')[0]),'cloud.js']);
const localConfiguration='window.CAFFTRACK_FIREBASE = null;';
const releaseMarker='<meta name="cafftrack-build" content="'+build+'"/>';

self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 // Install the complete release together. A partial upload cannot become the offline app.
 await cache.addAll(appFiles.map(file=>new Request(new URL(file,scope),{cache:'reload'})));
 const shell=await cache.match('index.html');
 const legalStyle=await cache.match('cafftrack6-legal.css?v='+build);
 const welcomeStyle=await cache.match('cafftrack7.css?v='+build);
 const legalScript=await cache.match('legal.js?v='+build);
 const config=await cache.match('firebase-config.js?v='+build);
 if(!(await shell.text()).includes(releaseMarker)
  || !(await legalStyle.text()).includes('--ct-legal-build:'+build)
  || !(await welcomeStyle.text()).includes('--ct-welcome-build:'+build)
  || !(await legalScript.text()).includes("const build = '"+build+"'")
  || !(await config.text()).split(/\r?\n/).includes(localConfiguration)){
  throw Error('CaffTrack release files do not match');
 }
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 for(const name of await caches.keys()){
  if(!name.startsWith('cafftrack-2.1-')||name===cacheName)continue;
  const old=await caches.open(name);
  for(const request of await old.keys()){
   const url=new URL(request.url);
   if(url.href.startsWith(scope.href)&&appPaths.has(url.pathname.slice(scope.pathname.length)))await old.delete(request);
  }
  if(!(await old.keys()).length)await caches.delete(name);
 }
})()));
async function appPage(request){
 const cache=await caches.open(cacheName);
 try{
  const online=await fetch(request,{cache:'no-store'});
  if(online.ok&&(await online.clone().text()).includes(releaseMarker))return online;
 }catch{}
 return (await cache.match('index.html'))||Response.error();
}
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||!url.href.startsWith(scope.href))return;
 const route=url.pathname.slice(scope.pathname.length);
 if(event.request.mode==='navigate'&&['','index.html'].includes(route)){
  event.respondWith(appPage(event.request));return;
 }
 if(appFiles.includes(route+url.search)){
  event.respondWith((async()=>{
   const cache=await caches.open(cacheName);
   return (await cache.match(route+url.search))||fetch(event.request,{cache:'no-store'});
  })());
 }
});
