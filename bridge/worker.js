const cors = origin => ({
  "Access-Control-Allow-Origin": origin || "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Authorization,Content-Type,Accept,Mcp-Session-Id,Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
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
async function storeTransfer(payload,db){
  const serialized=JSON.stringify(payload);
  const prior=await db.prepare("SELECT batch_id,payload FROM transfers WHERE batch_id=?").bind(payload.batchId).first();
  if(prior){
    if(prior.payload!==serialized) return {error:"batchId existente con contenido diferente",status:409};
    return {accepted:true,duplicate:true,batchId:payload.batchId};
  }
  const createdAt=new Date().toISOString();
  await db.prepare("INSERT INTO transfers (id,batch_id,payload,created_at) VALUES (?,?,?,?)")
    .bind(crypto.randomUUID(),payload.batchId,serialized,createdAt).run();
  return {accepted:true,duplicate:false,batchId:payload.batchId,createdAt};
}
const tools = [
  {name:"mi_cocina_registrar_paquete",description:"Envía un paquete aditivo de compras, comidas y/o pagos de servicios a la bandeja privada de Mi Cocina. No modifica datos locales ni confirma la importación en la PWA.",inputSchema:{type:"object",additionalProperties:false,properties:{payload:{type:"object",description:"Paquete completo con format mi-cocina-transfer, version 1, schema 4, batchId y records."}},required:["payload"]}},
  {name:"mi_cocina_estado_puente",description:"Comprueba que el puente privado de Mi Cocina está disponible.",inputSchema:{type:"object",additionalProperties:false,properties:{}}}
];
const mcpResult=(id,result)=>json({jsonrpc:"2.0",id,result});
function mcpError(id,code,message){return json({jsonrpc:"2.0",id,error:{code,message}});}
async function handleMcp(request,env,headers){
  if(request.method!=="POST") return json({error:"MCP usa POST; GET y DELETE no están habilitados."},405,headers);
  const accept=request.headers.get("Accept")||"";
  if(!accept.includes("application/json")||!accept.includes("text/event-stream"))
    return json({error:"El encabezado Accept debe incluir application/json y text/event-stream."},406,headers);
  let body;
  try{body=await request.json();}catch{return json({jsonrpc:"2.0",id:null,error:{code:-32700,message:"JSON inválido"}} ,400,headers);}
  if(!body||body.jsonrpc!=="2.0"||typeof body.method!=="string")
    return mcpError(body?.id??null,-32600,"Solicitud JSON-RPC inválida.");
  const id=body.id;
  if(body.method==="notifications/initialized"||body.method==="notifications/cancelled") return new Response(null,{status:202,headers});
  if(id===undefined) return mcpError(null,-32600,"Notificación no reconocida.");
  if(body.method==="initialize"){
    const requested=body.params?.protocolVersion||"2025-03-26";
    const supported=["2025-11-25","2025-06-18","2025-03-26"];
    const protocolVersion=supported.includes(requested)?requested:"2025-03-26";
    return mcpResult(id,{protocolVersion,capabilities:{tools:{listChanged:false}},serverInfo:{name:"mi-cocina-bridge",version:"1.0.0"},instructions:"Puente privado y aditivo de Mi Cocina. Registra paquetes en una bandeja pendiente; la PWA conserva la revisión y confirmación local."});
  }
  if(body.method==="ping") return mcpResult(id,{});
  if(body.method==="tools/list") return mcpResult(id,{tools});
  if(body.method==="tools/call"){
    const name=body.params?.name,args=body.params?.arguments||{};
    if(name==="mi_cocina_estado_puente") return mcpResult(id,{content:[{type:"text",text:"Puente Mi Cocina disponible."}],structuredContent:{ok:true,service:"mi-cocina-bridge",version:1}});
    if(name==="mi_cocina_registrar_paquete"){
      const payload=args.payload,error=validate(payload);
      if(error) return mcpResult(id,{isError:true,content:[{type:"text",text:error}]});
      try{
        const saved=await storeTransfer(payload,env.DB);
        if(saved.error) return mcpResult(id,{isError:true,content:[{type:"text",text:saved.error}]});
        return mcpResult(id,{content:[{type:"text",text:saved.duplicate?"El paquete ya estaba registrado; no se creó un duplicado.":"Paquete recibido en la bandeja privada de Mi Cocina."}],structuredContent:saved});
      }catch(error){return mcpResult(id,{isError:true,content:[{type:"text",text:"No se pudo guardar el paquete: "+String(error?.message||error)}]});}
    }
    return mcpError(id,-32602,"Herramienta desconocida.");
  }
  return mcpError(id,-32601,"Método no encontrado.");
}
export { validate };
export default {
 async fetch(request,env){
  const origin=request.headers.get("Origin")||"*";
  const headers=cors(origin),url=new URL(request.url);
  if(request.method==="OPTIONS") return new Response(null,{status:204,headers});
  if(!env.API_TOKEN || request.headers.get("Authorization")!=="Bearer "+env.API_TOKEN)
    return json({error:"No autorizado"},401,headers);
  if(url.pathname==="/mcp") return handleMcp(request,env,headers);
  if(!["GET","POST"].includes(request.method)) return json({error:"Método no permitido"},405,headers);
  try{
   if(url.pathname==="/v1/health" && request.method==="GET") return json({ok:true,service:"mi-cocina-bridge",version:1},200,headers);
   if(url.pathname==="/v1/transfers" && request.method==="POST"){
    const payload=await request.json(),error=validate(payload);
    if(error) return json({error},400,headers);
    const saved=await storeTransfer(payload,env.DB);
    if(saved.error) return json({error:saved.error},saved.status,headers);
    return json(saved,saved.duplicate?200:201,headers);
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
