'use strict';
(() => {
 const DB='mi-cocina-share-inbox', STORE='inbox', KEY='miCocinaBridgeConfig';
 const $=id=>document.getElementById(id);
 const cfg=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(_){return{}}};
 const normalizeUrl=value=>String(value||'').trim().replace(/\/+$/,'');
 function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'id'});if(!r.result.objectStoreNames.contains('snapshots'))r.result.createObjectStore('snapshots',{keyPath:'id'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
 async function saveInbox(item){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(item);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}})}
 async function api(path,options={}){const c=cfg(),base=normalizeUrl(c.url);if(!base||!c.token)throw Error('Configura la URL y el token del puente.');const response=await fetch(base+path,{...options,headers:{Authorization:'Bearer '+c.token,'Content-Type':'application/json',...(options.headers||{})}});const body=await response.json().catch(()=>({}));if(!response.ok)throw Error(body.error||('Error HTTP '+response.status));return body}
 function status(message,error=false){const el=$('bridgeStatus');if(el){el.textContent=message;el.dataset.error=error?'1':'0'}}
 async function ack(remoteId){if(!remoteId)return;return api('/v1/ack',{method:'POST',body:JSON.stringify({ids:[remoteId]})})}
 window.MiCocinaBridge={ack};
 document.addEventListener('DOMContentLoaded',()=>{
  const root=$('bridgeSettings');if(!root)return;const c=cfg();if($('bridgeUrl'))$('bridgeUrl').value=c.url||'';if($('bridgeToken'))$('bridgeToken').value=c.token||'';status(c.url&&c.token?'Puente configurado.':'Conexión no configurada.');
  $('saveBridgeConfig')?.addEventListener('click',()=>{const url=normalizeUrl($('bridgeUrl').value),token=$('bridgeToken').value.trim();if(!/^https:\/\//i.test(url)||!token){status('Ingresa una URL HTTPS y el token privado.',true);return}localStorage.setItem(KEY,JSON.stringify({url,token}));status('Conexión guardada en este dispositivo.')});
  $('checkBridge')?.addEventListener('click',async()=>{try{const result=await api('/v1/health');status(result.ok?'Conexión segura disponible.':'Respuesta inesperada.',!result.ok)}catch(e){status(e.message,true)}});
  $('pullBridge')?.addEventListener('click',async()=>{const button=$('pullBridge');button.disabled=true;try{const result=await api('/v1/transfers');const items=result.items||[];if(!items.length){status('No hay registros nuevos.');return}const item=items[0];await saveInbox({id:crypto.randomUUID(),remoteId:item.id,createdAt:Date.now(),title:'Mi Cocina · '+item.batchId,text:JSON.stringify(item.payload),files:[]});status('Paquete recibido. Abriendo validación…');location.href=location.pathname+'?shared=1'}catch(e){status(e.message,true)}finally{button.disabled=false}});
 });
})();