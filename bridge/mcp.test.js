import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";
const token="test-secret";
const headers={Authorization:"Bearer "+token,Accept:"application/json, text/event-stream","Content-Type":"application/json"};
function env(){return {API_TOKEN:token,DB:{prepare(sql){return {bind(...args){return {first:async()=>null,run:async()=>({success:true}),all:async()=>({results:[]}),sql,args};}};},batch:async()=>[]}};}
async function call(method,params={},id=1){return worker.fetch(new Request("https://bridge.example/mcp",{method:"POST",headers,body:JSON.stringify({jsonrpc:"2.0",id,method,params})}),env());}
test("MCP initialize negotiates protocol and advertises tools",async()=>{const r=await call("initialize",{protocolVersion:"2025-03-26",capabilities:{},clientInfo:{name:"test",version:"1"}});assert.equal(r.status,200);const b=await r.json();assert.equal(b.result.protocolVersion,"2025-03-26");assert.ok(b.result.capabilities.tools);});
test("MCP tools/list exposes only the intended tools",async()=>{const b=await (await call("tools/list")).json();assert.deepEqual(b.result.tools.map(x=>x.name),["mi_cocina_registrar_paquete","mi_cocina_estado_puente"]);});
test("MCP health tool responds",async()=>{const b=await (await call("tools/call",{name:"mi_cocina_estado_puente",arguments:{}})).json();assert.equal(b.result.structuredContent.ok,true);});
test("MCP transfer tool rejects invalid package without writing",async()=>{const b=await (await call("tools/call",{name:"mi_cocina_registrar_paquete",arguments:{payload:{}}})).json();assert.equal(b.result.isError,true);assert.match(b.result.content[0].text,/Formato/);});
test("MCP accepts initialized notification with 202",async()=>{const r=await worker.fetch(new Request("https://bridge.example/mcp",{method:"POST",headers,body:JSON.stringify({jsonrpc:"2.0",method:"notifications/initialized"})}),env());assert.equal(r.status,202);});
test("MCP rejects requests without bearer token",async()=>{const r=await worker.fetch(new Request("https://bridge.example/mcp",{method:"POST",headers:{Accept:"application/json, text/event-stream","Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"ping"})}),env());assert.equal(r.status,401);});
