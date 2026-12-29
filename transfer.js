'use strict';
(() => {
  const DB_NAME='mi-cocina-share-inbox', STORE='inbox', BACKUP_STORE='snapshots';
  let pendingInbox=null;
  const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').replace(/\s+/g,' ').trim();
  function parseDate(value){
    const raw=String(value??'').trim();
    if(!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2})?$/.test(raw))return null;
    const parts=raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2}))?$/);
    const hour=+(parts[4]||0),minute=+(parts[5]||0),second=+(parts[6]||0);
    if(hour>23||minute>59||second>59)return null;
    const d=new Date(+parts[1],+parts[2]-1,+parts[3],hour,minute,second);
    if(d.getFullYear()!==+parts[1]||d.getMonth()!==+parts[2]-1||d.getDate()!==+parts[3])return null;
    return raw;
  }
  const openDB=()=>new Promise((resolve,reject)=>{
    const r=indexedDB.open(DB_NAME,2);
    r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'});if(!db.objectStoreNames.contains(BACKUP_STORE))db.createObjectStore(BACKUP_STORE,{keyPath:'id'})};
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  async function getLatestInbox(){
    const db=await openDB();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,'readonly'),r=tx.objectStore(STORE).getAll();
      r.onsuccess=()=>{const items=r.result||[];items.sort((a,b)=>b.createdAt-a.createdAt);resolve(items[0]||null)};
      r.onerror=()=>reject(r.error);tx.oncomplete=()=>db.close();tx.onerror=()=>{db.close();reject(tx.error)};
    });
  }
  async function deleteInbox(id){
    if(!id)return;
    const db=await openDB();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);
      tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)};
    });
  }
  async function saveLocalSnapshot(raw){
    const db=await openDB(),snapshot={id:crypto.randomUUID(),createdAt:new Date().toISOString(),storageKey:'miCocinaV5',raw};
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(BACKUP_STORE,'readwrite');tx.objectStore(BACKUP_STORE).put(snapshot);
      tx.oncomplete=()=>{db.close();resolve(snapshot.id)};tx.onerror=()=>{db.close();reject(tx.error)};
    });
  }
  function readPackage(item){
    if(!item)throw Error('No se encontró contenido compartido.');
    let raw='';
    if(item.files?.length){const f=item.files.find(x=>/\.json$/i.test(x.name||'')||/json/i.test(x.type||''))||item.files[0];if(f.text)raw=f.text;else throw Error('El archivo compartido no se pudo leer.')}
    if(!raw)raw=String(item.text||'').trim();
    if(!raw&&item.url)raw=String(item.url);
    if(!raw)throw Error('ChatGPT no compartió el contenido de los registros. Comparte el archivo JSON o el texto JSON, no solo el enlace a la conversación.');
    const start=raw.indexOf('{'),end=raw.lastIndexOf('}');
    if(start<0||end<start)throw Error('El contenido compartido no es un paquete JSON válido.');
    const p=JSON.parse(raw.slice(start,end+1));
    if(p.format!=='mi-cocina-transfer'||Number(p.version)!==1||Number(p.schema)!==4||typeof p.batchId!=='string'||!p.batchId.trim()||!p.records||typeof p.records!=='object'||Array.isArray(p.records))throw Error('Formato de transferencia no compatible.');
    for(const k of ['purchases','meals','services'])if(p.records[k]!==undefined&&!Array.isArray(p.records[k]))throw Error('La sección '+k+' no es una lista válida.');
    return p;
  }
  function validateAndPlan(pkg){
    const source=pkg.records,plan={purchases:[],meals:[],services:[],catalog:{products:[],categories:[],stores:[],storeCatalog:[],familyRoster:[],establishmentDirectory:[]}},issues=[],duplicates=[];
    const receipts=Array.isArray(data.importReceipts)?data.importReceipts:[];
    const priorBatch=receipts.find(x=>x.batchId===pkg.batchId);
    if(priorBatch){if(priorBatch.fingerprint===JSON.stringify(pkg))return{already:true,plan,issues,duplicates};throw Error('El identificador de este paquete ya existe con contenido diferente. No se incorporó nada.')}
    const unique=(items,label)=>{const ids=new Set();for(const x of items){if(!x||typeof x.id!=='string'||!x.id.trim()||ids.has(x.id))throw Error(label+': identificador faltante o repetido.');ids.add(x.id)}};
    for(const type of ['purchases','meals','services'])unique(source[type]||[],type);
    const findName=(items,name)=>items.find(x=>norm(x.name)===norm(name));
    const planned=(key,name)=>plan.catalog[key].find(x=>norm(x.name)===norm(name));
    const makeId=(prefix,name,collections)=>{
      const base=prefix+norm(name).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||prefix+'item';
      const used=new Set(collections.flatMap(items=>(items||[]).map(x=>String(x.id||''))));
      let id=base,n=2;while(used.has(id))id=base+'-'+n++;
      return id;
    };
    const categoryFor=(m)=>{
      if(String(m.category||'').trim())return String(m.category).trim();
      const n=norm(m.productName);
      if(/veneno|cucaracha|plagas|insecticida|rodenticida/.test(n))return 'Control de plagas';
      if(/lavaloza|vinagre de aseo|desengrasante|desinfectante|limpiador/.test(n))return 'Aseo del hogar';
      if(/huevo|queso|cuajada|yogur|leche en polvo/.test(n))return '🥚 Huevos, lácteos y quesos';
      if(/alita|pollo|carne|pescado/.test(n))return '🍗 Carnes, aves y pescados';
      if(/tomate|cilantro|remolacha|lechuga|habichuela|maiz tierno|champi/.test(n))return '🥬 Verduras y hortalizas';
      if(/arandano|uva|manzana|pera|papaya|banano|aguacate|piña|platano/.test(n))return /platano/.test(n)?'🥔 Tubérculos y plátanos':'🍎 Frutas';
      if(/papa|yuca/.test(n))return '🥔 Tubérculos y plátanos';
      if(/maiz|avena|arroz|lenteja|arveja/.test(n))return '🌾 Granos, cereales y legumbres';
      if(/arepa|ayaco|practiarepa/.test(n))return '🫙 Despensa y complementos';
      return 'Otros productos';
    };
    const ensureCategory=name=>{if(!data.categories?.some(x=>norm(x)===norm(name))&&!plan.catalog.categories.some(x=>norm(x)===norm(name)))plan.catalog.categories.push(name)};
    const ensureProduct=m=>{
      const name=String(m.productName||'').trim();if(!name)return null;
      let p=findName(data.products||[],name);
      if(p){if(p.archived&&!planned('products',name)){p={...p,archived:false};plan.catalog.products.push(p)}return planned('products',name)||p}
      p=planned('products',name);
      if(p)return p;
      p={id:makeId('import-product-',name,[data.products,plan.catalog.products]),name,category:categoryFor(m)};
      ensureCategory(p.category);plan.catalog.products.push(p);return p;
    };
    const ensureStore=name=>{
      const n=String(name||'').trim();if(!n)return false;
      const found=findName(data.storeCatalog||[],n)||planned('storeCatalog',n);
      const legacy=(data.stores||[]).some(x=>norm(x)===norm(n))||plan.catalog.stores.some(x=>norm(x)===norm(n));
      if(!legacy)plan.catalog.stores.push(n);
      if(found){if(found.archived&&!planned('storeCatalog',n))plan.catalog.storeCatalog.push({...found,archived:false});return true}
      plan.catalog.storeCatalog.push({id:makeId('import-store-',n,[data.storeCatalog,plan.catalog.storeCatalog]),name:n,archived:false});
      return true;
    };
    for(const m of source.purchases||[]){
      const p=ensureProduct(m);
      const storeName=String(m.store||'').trim();
      const store=ensureStore(storeName);
      const unit=UNITS[m.unit];
      if(!p){issues.push('Producto sin nombre: '+(m.id||'(sin identificador)'));continue}
      if(!store){issues.push('Establecimiento sin nombre: '+(m.id||p.name));continue}
      const date=parseDate(m.date),qty=Number(m.qty),total=Number(m.total),normal=Number(m.normalPrice),effective=Number(m.effectivePrice);
      if(!date||!Number.isFinite(qty)||!(qty>0)||!Number.isFinite(total)||!(total>0)||!Number.isFinite(normal)||!(normal>0)||!Number.isFinite(effective)||!(effective>0)||!unit||!Number.isFinite(Number(unit.factor))||!(unit.factor>0)||!unit.base){issues.push('Compra con fecha, cantidad, unidad o precios inválidos: '+m.productName);continue}
      if(m.promo&&effective>normal){issues.push('El precio promocional supera el precio normal: '+m.productName);continue}
      const current=data.purchases.find(x=>x.id===m.id);
      const candidate={...m,productId:p.id,productName:p.name,category:p.category,store,date,qty,unit:m.unit,unitFactor:unit.factor,base:unit.base,normalPrice:normal,effectivePrice:effective,total,promo:!!m.promo,test:(pkg.testOnly===true||m.test===true||m.source==='test'),voided:false};
      if(current){const same=['productId','store','qty','unit','normalPrice','effectivePrice','total'].every(k=>String(current[k])===String(candidate[k]))&&parseDate(current.date)===date;if(same)duplicates.push('Compra '+m.id);else issues.push('Conflicto de identificador en compra: '+m.id);continue}
      plan.purchases.push(candidate);
    }
    for(const m of source.meals||[]){
      const date=parseDate(m.date),amount=Number(m.amount),restaurantName=String(m.restaurantName||m.store||'').trim(),members=Array.isArray(m.memberNames)?m.memberNames.map(x=>String(x||'').trim()).filter(Boolean):[];
      let restaurant=findName(data.establishmentDirectory||[],restaurantName)||planned('establishmentDirectory',restaurantName);
      if(restaurant?.archived&&!planned('establishmentDirectory',restaurantName)){restaurant={...restaurant,archived:false};plan.catalog.establishmentDirectory.push(restaurant)}
      if(!restaurant&&restaurantName){restaurant={id:makeId('import-restaurant-',restaurantName,[data.establishmentDirectory,plan.catalog.establishmentDirectory]),name:restaurantName,archived:false};plan.catalog.establishmentDirectory.push(restaurant)}
      const people=members.map(name=>{
        let person=findName(data.familyRoster||[],name)||planned('familyRoster',name);
        if(person?.archived&&!planned('familyRoster',name)){person={...person,archived:false};plan.catalog.familyRoster.push(person)}
        if(!person){person={id:makeId('import-member-',name,[data.familyRoster,plan.catalog.familyRoster]),name,archived:false};plan.catalog.familyRoster.push(person)}
        return person;
      });
      if(!date||!Number.isFinite(amount)||!(amount>0)||!restaurant||!members.length||members.length!==people.length){issues.push('Comida con restaurante, integrantes, fecha o valor inválido: '+(restaurantName||m.id));continue}
      const current=data.meals.find(x=>x.id===m.id);
      if(current){if(String(current.amount)===String(amount)&&parseDate(current.date)===date&&norm(current.restaurantName||current.store)===norm(restaurantName)&&JSON.stringify(current.memberNames||[])===JSON.stringify(members))duplicates.push('Comida '+m.id);else issues.push('Conflicto de identificador en comida: '+m.id);continue}
      plan.meals.push({...m,date,amount,memberIds:people.map(x=>x.id),memberNames:people.map(x=>x.name),member:people[0].name,restaurantId:restaurant.id,restaurantName:restaurant.name,store:restaurant.name,voided:false});
    }
    for(const s of source.services||[]){
      const date=parseDate(s.date),amount=Number(s.amount),service=findName(data.serviceDirectory||[],s.serviceName),provider=s.providerName?findName(data.serviceProviders||[],s.providerName):null;
      if(!date||!Number.isFinite(amount)||!(amount>0)||!service||(s.providerName&&!provider)){issues.push('Pago con servicio, proveedor, fecha o valor no reconocido: '+(s.serviceName||s.id));continue}
      const current=data.services.find(x=>x.id===s.id);
      if(current){if(String(current.amount)===String(amount)&&parseDate(current.date)===date&&norm(current.serviceName)===norm(s.serviceName)&&norm(current.providerName)===norm(s.providerName||'')&&String(current.billingPeriod||'')===String(s.billingPeriod||''))duplicates.push('Servicio '+s.id);else issues.push('Conflicto de identificador en servicio: '+s.id);continue}
      plan.services.push({...s,date,amount,serviceId:service.id,serviceName:service.name,type:service.name,providerId:provider?.id||'',providerName:provider?.name||'',voided:false});
    }
    return{already:false,plan,issues,duplicates};
  }
  function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  function revealImportPanel(root){
    // Abrir la vista y todos los contenedores plegables que alojan el panel.
    try{
      const adminButton=document.querySelector('[data-view="admin"]');
      if(adminButton)adminButton.click();
      let parent=root.parentElement;
      while(parent){
        if(parent.tagName==='DETAILS')parent.open=true;
        parent=parent.parentElement;
      }
      root.hidden=false;
      root.scrollIntoView?.({behavior:'auto',block:'center'});
    }catch(err){console.warn('No se pudo enfocar el panel de transferencia:',err)}
  }
  function showPanel(pkg,result){
    const root=document.getElementById('shareImportPanel');if(!root)return;
    const total=result.plan.purchases.length+result.plan.meals.length+result.plan.services.length;
    const fileName=pendingInbox?.files?.find(x=>x?.name)?.name||'Contenido compartido';
    root.innerHTML='<h3>Paquete recibido</h3><p class="muted">Archivo: '+escapeHTML(fileName)+'</p><p class="muted">ID: '+escapeHTML(pkg.batchId)+'</p>'+
      (result.already?'<p>Este paquete ya fue incorporado anteriormente. No se repetirán sus registros.</p>':
      '<div class="share-counts"><span>Compras: <b>'+result.plan.purchases.length+'</b></span><span>Comidas: <b>'+result.plan.meals.length+'</b></span><span>Servicios: <b>'+result.plan.services.length+'</b></span><span>Duplicados: <b>'+result.duplicates.length+'</b></span></div>'+
      (result.issues.length?'<div class="warning-box"><b>Requiere corrección antes de incorporar</b><ul>'+result.issues.map(x=>'<li>'+escapeHTML(x)+'</li>').join('')+'</ul></div>':'<p class="muted">Validación correcta. Se hará una copia de seguridad local antes de guardar. Los registros se agregarán sin reemplazar información existente.</p>')+
      '<button class="primary full" id="confirmShareImport" '+(!total||result.issues.length?'disabled':'')+'>Confirmar e incorporar paquete</button>')+
      '<button class="secondary full" id="dismissShareImport">Cerrar</button>';
    revealImportPanel(root);
    document.getElementById('confirmShareImport')?.addEventListener('click',()=>commit(pkg,result));
    document.getElementById('dismissShareImport')?.addEventListener('click',()=>{root.hidden=true;root.innerHTML=''});
  }
  async function commit(pkg,result){
    const button=document.getElementById('confirmShareImport');if(button)button.disabled=true;
    let snapshotId=null,writeAttempted=false,currentRaw=null,previousData=data;
    try{
      currentRaw=localStorage.getItem('miCocinaV5');
      if(currentRaw===null)throw Error('No se encontró el almacenamiento local esperado. No se modificó nada.');
      const next=JSON.parse(JSON.stringify(data));
      next.products=Array.isArray(next.products)?next.products:[];
      next.categories=Array.isArray(next.categories)?next.categories:[];
      next.stores=Array.isArray(next.stores)?next.stores:[];
      next.storeCatalog=Array.isArray(next.storeCatalog)?next.storeCatalog:[];
      next.familyRoster=Array.isArray(next.familyRoster)?next.familyRoster:[];
      next.establishmentDirectory=Array.isArray(next.establishmentDirectory)?next.establishmentDirectory:[];
      next.status=next.status&&typeof next.status==='object'?next.status:{};
      for(const c of result.plan.catalog.categories){if(!next.categories.some(x=>norm(x)===norm(c)))next.categories.push(c);next.archivedCategories=(next.archivedCategories||[]).filter(x=>norm(x)!==norm(c))}
      for(const p of result.plan.catalog.products){const i=next.products.findIndex(x=>norm(x.name)===norm(p.name));if(i>=0)next.products[i]={...next.products[i],archived:false};else{next.products.push(p);next.status[p.id]='unset'}}
      for(const n of result.plan.catalog.stores)if(!next.stores.some(x=>norm(x)===norm(n)))next.stores.push(n);
      for(const x of result.plan.catalog.storeCatalog){const i=next.storeCatalog.findIndex(y=>norm(y.name)===norm(x.name));if(i>=0)next.storeCatalog[i]={...next.storeCatalog[i],archived:false};else next.storeCatalog.push(x)}
      for(const x of result.plan.catalog.familyRoster){const i=next.familyRoster.findIndex(y=>norm(y.name)===norm(x.name));if(i>=0)next.familyRoster[i]={...next.familyRoster[i],archived:false};else next.familyRoster.push(x)}
      for(const x of result.plan.catalog.establishmentDirectory){const i=next.establishmentDirectory.findIndex(y=>norm(y.name)===norm(x.name));if(i>=0)next.establishmentDirectory[i]={...next.establishmentDirectory[i],archived:false};else next.establishmentDirectory.push(x)}
      next.purchases.push(...result.plan.purchases);next.meals.push(...result.plan.meals);next.services.push(...result.plan.services);
      next.importReceipts=Array.isArray(next.importReceipts)?next.importReceipts:[];
      next.importReceipts.push({batchId:pkg.batchId,fingerprint:JSON.stringify(pkg),importedAt:new Date().toISOString(),counts:{purchases:result.plan.purchases.length,meals:result.plan.meals.length,services:result.plan.services.length}});
      if(next.purchases.length<data.purchases.length||next.meals.length<data.meals.length||next.services.length<data.services.length)throw Error('La validación interna detectó una reducción inesperada.');
      snapshotId=await saveLocalSnapshot(currentRaw);
      const serialized=JSON.stringify(next);
      writeAttempted=true;
      localStorage.setItem('miCocinaV5',serialized);
      if(localStorage.getItem('miCocinaV5')!==serialized)throw Error('No se pudo verificar la escritura local.');
      data=next;
      try{render()}catch(renderError){console.error('Mi Cocina guardó los datos, pero no pudo actualizar la vista:',renderError)}
      await deleteInbox(pendingInbox?.id);
      if(pendingInbox?.remoteId){try{await window.MiCocinaBridge?.ack(pendingInbox.remoteId)}catch(ackError){console.warn('El registro local quedó guardado; el acuse remoto se reintentará al volver a consultar:',ackError)}}
      pendingInbox=null;
      const root=document.getElementById('shareImportPanel');
      root.innerHTML='<h3>Incorporación completada</h3><p>Compras: '+result.plan.purchases.length+' · Comidas: '+result.plan.meals.length+' · Servicios: '+result.plan.services.length+'</p><p class="muted">Los datos anteriores se conservaron. Se creó una copia local previa y el paquete quedó registrado para evitar duplicados.</p><button class="secondary full" id="closeShareResult">Cerrar</button>';
      document.getElementById('closeShareResult').addEventListener('click',()=>{root.hidden=true;root.innerHTML=''});
    }catch(err){
      if(writeAttempted&&currentRaw!==null){
        try{localStorage.setItem('miCocinaV5',currentRaw);data=previousData;render()}
        catch(restoreError){data=previousData;console.error('No fue posible restaurar el almacenamiento; conservar copia local:',restoreError)}
      }
      if(snapshotId){
        try{const db=await openDB();const tx=db.transaction(BACKUP_STORE,'readonly'),r=tx.objectStore(BACKUP_STORE).get(snapshotId);await new Promise((resolve,reject)=>{r.onsuccess=resolve;r.onerror=()=>reject(r.error)});db.close()}catch(_){}
      }
      if(button)button.disabled=false;
      alert('No se confirmó la incorporación. La bandeja y la copia local previa se conservaron. Verifica el espacio disponible y vuelve a intentar. '+(err.message||''));
    }
  }
  function showError(err){
    const root=document.getElementById('shareImportPanel');if(!root)return;
    root.innerHTML='<h3>No se pudo validar el contenido</h3><p class="muted">'+escapeHTML(err.message||'Contenido no válido')+'</p><p class="muted">El contenido permanece en la bandeja temporal. Puedes corregir el paquete y compartirlo de nuevo; no se modificaron tus registros.</p><button class="secondary full" id="closeShareError">Cerrar</button>';
    revealImportPanel(root);document.getElementById('closeShareError').addEventListener('click',()=>{root.hidden=true;root.innerHTML=''});
  }
  async function receive(){
    if(!new URLSearchParams(location.search).has('shared'))return;
    try{pendingInbox=await getLatestInbox();const pkg=readPackage(pendingInbox);const result=validateAndPlan(pkg);if(result.already){if(pendingInbox?.remoteId)await window.MiCocinaBridge?.ack(pendingInbox.remoteId);await deleteInbox(pendingInbox?.id);pendingInbox=null;return}showPanel(pkg,result)}
    catch(err){showError(err)}
    finally{history.replaceState({},'',location.pathname+location.hash)}
  }
  if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',receive,{once:true});else receive();
})();