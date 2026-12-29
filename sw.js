const CACHE='mi-cocina-v5-5-chatgpt-bridge-26';
const ASSETS=['./','./index.html','./styles.css','./app.js','./catalog-manager.js','./transfer.js','./sync.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const DB_NAME='mi-cocina-share-inbox',STORE='inbox';
function saveShared(payload){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'id'});if(!r.result.objectStoreNames.contains('snapshots'))r.result.createObjectStore('snapshots',{keyPath:'id'})};r.onsuccess=()=>{const db=r.result,tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(payload);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}};r.onerror=()=>reject(r.error)})}
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mi-cocina-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url),shareUrl=new URL('share/',self.registration.scope);
 if(e.request.method==='POST'&&url.origin===self.location.origin&&url.pathname===shareUrl.pathname){
  e.respondWith((async()=>{try{const form=await e.request.formData(),files=form.getAll('files').filter(x=>x&&typeof x.arrayBuffer==='function'),payload={id:crypto.randomUUID(),createdAt:Date.now(),title:String(form.get('title')||''),text:String(form.get('text')||''),url:String(form.get('url')||''),files:[]};for(const f of files){payload.files.push({name:f.name||'shared.json',type:f.type||'',text:await f.text()})}await saveShared(payload);return Response.redirect(new URL('?shared=1',self.registration.scope),303)}catch(err){return new Response('No fue posible recibir el contenido compartido: '+String(err),{status:500,headers:{'Content-Type':'text/plain;charset=utf-8'}})}})());return;
 }
 if(e.request.method!=='GET')return;
 e.respondWith(caches.match(e.request).then(cached=>cached||fetch(e.request).then(r=>{const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return r}).catch(()=>caches.match('./index.html'))));
});