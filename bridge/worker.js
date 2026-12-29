const cors = origin => ({
  "Access-Control-Allow-Origin": origin || "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Authorization,Content-Type",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
});
const json = (body,status=200,headers={}) => new Response(JSON.stringify(body),{
  status,headers:{"Content-Type":"application/json; charset=utf-8",...headers}
});
const validDate = value => typeof value==="string" && /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2})?$/.test(value) && !Number.isNaN(Date.parse(value));
function validate(payload){
  if(!payload || payload.format!=="mi-cocina-transfer" || Number(payload.version)!==1 || Number(payload.schema)!==4 ||
     typeof payload.batchId!=="string" || !payload.batchId.trim() || !payload.records || typeof payload.records!=="object" || Array.isArray(payload.records))
    return "Formato de transferencia inválido.";
  for(const key of ["purchases","meals","services"]){
    const list=payload.records[key] ?? [];
    if(!Array.isArray(list)) return "La sección "+key+" debe ser una lista.";
    if(list.length>500) return "El paquete supera el límite de 500 registros por sección.";
    const ids=new Set();
    for(const item of list){
      if(!item || typeof item.id!=="string" || !item.id.trim() || ids.has(item.id)) return "Identificadores faltantes o repetidos en "+key+".";
      ids.add(item.id);
      if(!validDate(item.date)) return "Fecha inválida en "+key+".";
      if(key==="purchases" && (!item.productName || !item.store || !(Number(item.qty)>0) || !(Number(item.total)>0) || !(Number(item.normalPrice)>0) || !(Number(item.effectivePrice)>0) || !item.unit))
        return "Compra incompleta.";
      if(key==="meals" && (!(Number(item.amount)>0) || !(item.restaurantName||item.store) || !Array.isArray(item.memberNames) || !item.memberNames.length))
        return "Comida incompleta.";
      if(key==="services" && (!(Number(item.amount)>0) || !item.serviceName))
        return "Pago de servicio incompleto.";
    }
  }
  return null;
}
export { validate };
export default {
 async fetch(request,env){
  const origin=request.headers.get("Origin")||"*";
  if(request.method==="OPTIONS") return new Response(null,{status:204,headers:cors(origin)});
  const headers=cors(origin),url=new URL(request.url);
  if(!["GET","POST"].includes(request.method)) return json({error:"Método no permitido"},405,headers);
  if(!env.API_TOKEN || request.headers.get("Authorization")!=="Bearer "+env.API_TOKEN)
    return json({error:"No autorizado"},401,headers);
  try{
   if(url.pathname==="/v1/health" && request.method==="GET") return json({ok:true,service:"mi-cocina-bridge",version:1},200,headers);
   if(url.pathname==="/v1/transfers" && request.method==="POST"){
    const payload=await request.json(),error=validate(payload);
    if(error) return json({error},400,headers);
    const serialized=JSON.stringify(payload);
    const prior=await env.DB.prepare("SELECT batch_id,payload FROM transfers WHERE batch_id=?").bind(payload.batchId).first();
    if(prior){
      if(prior.payload!==serialized) return json({error:"batchId existente con contenido diferente"},409,headers);
      return json({accepted:true,duplicate:true,batchId:payload.batchId},200,headers);
    }
    const id=crypto.randomUUID(),createdAt=new Date().toISOString();
    await env.DB.prepare("INSERT INTO transfers (id,batch_id,payload,created_at) VALUES (?,?,?,?)")
      .bind(id,payload.batchId,serialized,createdAt).run();
    return json({accepted:true,duplicate:false,batchId:payload.batchId,createdAt},201,headers);
   }
   if(url.pathname==="/v1/transfers" && request.method==="GET"){
    const after=url.searchParams.get("after")||"";
    const rows=await env.DB.prepare("SELECT id,batch_id,payload,created_at FROM transfers WHERE acknowledged_at IS NULL AND created_at>? ORDER BY created_at LIMIT 25").bind(after).all();
    return json({items:(rows.results||[]).map(row=>({id:row.id,batchId:row.batch_id,createdAt:row.created_at,payload:JSON.parse(row.payload)}))},200,headers);
   }
   if(url.pathname==="/v1/ack" && request.method==="POST"){
    const body=await request.json();
    if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>25||body.ids.some(x=>typeof x!=="string")) return json({error:"Lista de IDs inválida"},400,headers);
    const stmt=env.DB.prepare("UPDATE transfers SET acknowledged_at=? WHERE id=?");
    await env.DB.batch(body.ids.map(id=>stmt.bind(new Date().toISOString(),id)));
    return json({acknowledged:body.ids.length},200,headers);
   }
   return json({error:"Ruta no encontrada"},404,headers);
  }catch(error){return json({error:"Error interno",detail:String(error?.message||error)},500,headers)}
 }
};
