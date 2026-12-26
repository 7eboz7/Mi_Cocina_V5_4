'use strict';
(() => {
  const DB_NAME='mi-cocina-share-inbox', STORE='inbox';
  const norm=s=>String(s??'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLocaleLowerCase('es').replace(/\\s+/g,' ').trim();
  const parseDate=s=>{const raw=String(s??'').trim(),d=new Date(raw);if(!raw||Number.isNaN(d.getTime()))return null;if(/^\\d{4}-\\d{2}-\\d{2}$/.test(raw))return raw;return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')+':'+String(d.getSeconds()).padStart(2,'0')};
  const openDB=()=>new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'id'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  async function takeInbox(){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),r=store.getAll();r.onsuccess=()=>{const items=r.result||[];items.sort((a,b)=>b.createdAt-a.createdAt);const latest=items[0];if(latest)store.delete(latest.id);resolve(latest||null)};r.onerror=()=>reject(r.error);tx.oncomplete=()=>db.close()})}
  function readPackage(item){
    if(!item)throw Error('No se encontró contenido compartido.');
    let raw='';
    if(item.files?.length){const f=item.files.find(x=>/\\.json$/i.test(x.name||'')||/json/i.test(x.type||''))||item.files[0];if(f.text)raw=f.text;else throw Error('El archivo compartido no se pudo leer.')}
    if(!raw)raw=String(item.text||'').trim();
    if(!raw&&item.url)raw=String(item.url);
    if(!raw)throw Error('ChatGPT no compartió el contenido de los registros. Comparte el archivo JSON o el texto JSON, no solo el enlace a la conversación.');
    const start=raw.indexOf('{'),end=raw.lastIndexOf('}');
    if(start<0||end<start)throw Error('El contenido compartido no es un paquete JSON válido.');
    const p=JSON.parse(raw.slice(start,end+1));
    if(p.format!=='mi-cocina-transfer'||Number(p.version)!==1||Number(p.schema)!==4||!p.batchId||!p.records||typeof p.records!=='object')throw Error('Formato de transferencia no compatible.');
    for(const k of ['purchases','meals','services'])if(p.records[k]!==undefined&&!Array.isArray(p.records[k]))throw Error('La sección '+k+' no es una lista válida.');
    return p;
  }
  function validateAndPlan(pkg){
    const source=pkg.records,plan={purchases:[],meals:[],services:[]},issues=[],duplicates=[];
    const receipts=Array.isArray(data.importReceipts)?data.importReceipts:[];
    const priorBatch=receipts.find(x=>x.batchId===pkg.batchId);
    if(priorBatch){if(priorBatch.fingerprint===JSON.stringify(pkg))return{already:true,plan,issues,duplicates};throw Error('El identificador de este paquete ya existe con contenido diferente. No se incorporó nada.')}
    const unique=(items,label)=>{const ids=new Set();for(const x of items){if(!x||typeof x.id!=='string'||!x.id.trim()||ids.has(x.id))throw Error(label+': identificador faltante o repetido.');ids.add(x.id)}};
    for(const type of ['purchases','meals','services'])unique(source[type]||[],type);
    const findName=(items,name)=>items.find(x=>norm(x.name)===norm(name));
    for(const m of source.purchases||[]){
      const p=findName(data.products.filter(x=>!x.archived),m.productName),store=(data.stores||[]).find(x=>norm(x)===norm(m.store)),unit=UNITS[m.unit];
      if(!p){issues.push('Producto no encontrado en el catálogo: '+(m.productName||'(sin nombre)'));continue}
      if(!store){issues.push('Establecimiento no encontrado: '+(m.store||'(sin nombre)'));continue}
      const date=parseDate(m.date),qty=Number(m.qty),total=Number(m.total),normal=Number(m.normalPrice),effective=Number(m.effectivePrice);
      if(!date||!(qty>0)||!(total>0)||!(normal>0)||!(effective>0)||!unit){issues.push('Compra con fecha, cantidad, unidad o precios inválidos: '+m.productName);continue}
      const current=data.purchases.find(x=>x.id===m.id);
      const candidate={...m,productId:p.id,productName:p.name,category:p.category,store,date,qty,unit:m.unit,unitFactor:unit.factor,base:unit.base,normalPrice:normal,effectivePrice:effective,total,promo:!!m.promo,voided:false};
      if(current){const same=['productId','store','qty','unit','normalPrice','effectivePrice','total'].every(k=>String(current[k])===String(candidate[k]))&&parseDate(current.date)===date;if(same)duplicates.push('Compra '+m.id);else issues.push('Conflicto de identificador en compra: '+m.id);continue}
      plan.purchases.push(candidate);
    }
    for(const m of source.meals||[]){
      const date=parseDate(m.date),amount=Number(m.amount),restaurant=findName(data.establishmentDirectory||[],m.restaurantName),members=Array.isArray(m.memberNames)?m.memberNames:[];
      if(!date||!(amount>0)||!restaurant||!members.length||members.some(n=>!findName(data.familyRoster||[],n))){issues.push('Comida con restaurante, integrantes, fecha o valor no reconocido: '+(m.restaurantName||m.id));continue}
      const current=data.meals.find(x=>x.id===m.id);if(current){if(String(current.amount)===String(amount)&&parseDate(current.date)===date&&norm(current.restaurantName)===norm(m.restaurantName))duplicates.push('Comida '+m.id);else issues.push('Conflicto de identificador en comida: '+m.id);continue}
      const people=members.map(n=>findName(data.familyRoster,n));
      plan.meals.push({...m,date,amount,memberIds:people.map(x=>x.id),memberNames:people.map(x=>x.name),member:people[0].name,restaurantId:restaurant.id,restaurantName:restaurant.name,store:restaurant.name,voided:false});
    }
    for(const s of source.services||[]){
      const date=parseDate(s.date),amount=Number(s.amount),service=findName(data.serviceDirectory||[],s.serviceName),provider=s.providerName?findName(data.serviceProviders||[],s.providerName):null;
      if(!date||!(amount>0)||!service||(s.providerName&&!provider)){issues.push('Pago con servicio, proveedor, fecha o valor no reconocido: '+(s.serviceName||s.id));continue}
      const current=data.services.find(x=>x.id===s.id);if(current){if(String(current.amount)===String(amount)&&parseDate(current.date)===date&&norm(current.serviceName)===norm(s.serviceName))duplicates.push('Servicio '+s.id);else issues.push('Conflicto de identificador en servicio: '+s.id);continue}
      plan.services.push({...s,date,amount,serviceId:service.id,serviceName:service.name,type:service.name,providerId:provider?.id||'',providerName:provider?.name||'',voided:false});
    }
    return{already:false,plan,issues,duplicates};
  }
  function showPanel(pkg,result){
    const root=document.getElementById('shareImportPanel');if(!root)return;
    const total=result.plan.purchases.length+result.plan.meals.length+result.plan.services.length;
    root.innerHTML='<h3>Paquete recibido</h3><p class="muted">ID: '+escapeHTML(pkg.batchId)+'</p>'+
      (result.already?'<p>Este paquete ya fue incorporado anteriormente. No se repetirán sus registros.</p>':
      '<div class="share-counts"><span>Compras: <b>'+result.plan.purchases.length+'</b></span><span>Comidas: <b>'+result.plan.meals.length+'</b></span><span>Servicios: <b>'+result.plan.services.length+'</b></span><span>Duplicados: <b>'+result.duplicates.length+'</b></span></div>'+
      (result.issues.length?'<div class="warning-box"><b>Requiere corrección antes de incorporar</b><ul>'+result.issues.map(x=>'<li>'+escapeHTML(x)+'</li>').join('')+'</ul></div>':'<p class="muted">Validación correcta. Los registros se agregarán sin reemplazar información existente.</p>')+
      '<button class="primary full" id="confirmShareImport" '+(!total||result.issues.length?'disabled':'')+'>Confirmar e incorporar paquete</button>')+
      '<button class="secondary full" id="dismissShareImport">Cerrar</button>';
    root.hidden=false;
    document.getElementById('confirmShareImport')?.addEventListener('click',()=>commit(pkg,result));
    document.getElementById('dismissShareImport')?.addEventListener('click',()=>{root.hidden=true;root.innerHTML=''});
  }
  function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  function commit(pkg,result){
    try{
      const next=JSON.parse(JSON.stringify(data));
      next.purchases.push(...result.plan.purchases);next.meals.push(...result.plan.meals);next.services.push(...result.plan.services);
      next.importReceipts=Array.isArray(next.importReceipts)?next.importReceipts:[];
      next.importReceipts.push({batchId:pkg.batchId,fingerprint:JSON.stringify(pkg),importedAt:new Date().toISOString(),counts:{purchases:result.plan.purchases.length,meals:result.plan.meals.length,services:result.plan.services.length}});
      if(next.purchases.length<data.purchases.length||next.meals.length<data.meals.length||next.services.length<data.services.length)throw Error('La validación interna detectó una reducción inesperada.');
      localStorage.setItem('miCocinaV5',JSON.stringify(next));
      data=next;render();
      const root=document.getElementById('shareImportPanel');root.innerHTML='<h3>Incorporación completada</h3><p>Compras: '+result.plan.purchases.length+' · Comidas: '+result.plan.meals.length+' · Servicios: '+result.plan.services.length+'</p><p class="muted">Los datos anteriores se conservaron. El paquete quedó registrado para evitar una segunda incorporación.</p><button class="secondary full" id="closeShareResult">Cerrar</button>';
      document.getElementById('closeShareResult').addEventListener('click',()=>{root.hidden=true;root.innerHTML=''});
    }catch(err){alert('No se guardó el paquete. Los datos anteriores se mantienen. '+(err.message||''))}
  }
  function escapeError(err){const root=document.getElementById('shareImportPanel');root.innerHTML='<h3>No se pudo validar el contenido</h3><p class="muted">'+escapeHTML(err.message||'Contenido no válido')+'</p><button class="secondary full" id="closeShareError">Cerrar</button>';root.hidden=false;document.getElementById('closeShareError').addEventListener('click',()=>{root.hidden=true;root.innerHTML=''})}
  async function receive(){if(!new URLSearchParams(location.search).has('shared'))return;try{const item=await takeInbox();const pkg=readPackage(item);const result=validateAndPlan(pkg);showPanel(pkg,result)}catch(err){escapeError(err)}finally{history.replaceState({},'',location.pathname+location.hash)}}
  window.addEventListener('DOMContentLoaded',receive);
})();