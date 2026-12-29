'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const transfer=fs.readFileSync('transfer.js','utf8');

// Ejecuta las funciones reales extraídas de app.js, no una copia de su lógica.
const financialSource=app.match(/function isFinancialPurchase\(m\)\{[^}]+\}/)?.[0];
const validMovesSource=app.match(/function validMoves\(\)\{[^}]+\}/)?.[0];
assert.ok(financialSource,'isFinancialPurchase must exist');
assert.ok(validMovesSource,'validMoves must exist');
const context={data:{purchases:[]},isLunchMove:()=>false};
vm.createContext(context);
vm.runInContext(financialSource+';'+validMovesSource,context);
const isFinancialPurchase=context.isFinancialPurchase;
assert.equal(isFinancialPurchase({test:true}),false,'test:true must be excluded');
assert.equal(isFinancialPurchase({source:'test'}),false,'source=test must be excluded');
assert.equal(isFinancialPurchase({test:false}),true,'explicit real purchase must remain');
assert.equal(isFinancialPurchase({}),true,'legacy unmarked purchase must remain');
assert.equal(isFinancialPurchase({test:undefined}),true,'legacy undefined marker must remain');

context.data.purchases=[
 {id:'test-flag',test:true},
 {id:'test-source',source:'test'},
 {id:'real-explicit',test:false},
 {id:'legacy-no-flag'},
 {id:'voided',voided:true},
 {id:'voided-at',voidedAt:'2026-12-01'}
];
assert.deepEqual(Array.from(context.validMoves(),m=>m.id),['real-explicit','legacy-no-flag'],
 'financial movement list must exclude tests and voided movements but retain legacy real movements');

// Verify the importer classifies test-only packages and explicit test records.
assert.match(transfer,/test:\(pkg\.testOnly===true\|\|m\.test===true\|\|m\.source==='test'\)/);
assert.match(app,/voided:false,test:false\};\s*data\.purchases\.push\(move\)/,
 'new manual purchases must be explicitly real');

assert.match(app,/function historical\(id,base,factor\)\{return data\.purchases\.filter\(x=>isFinancialPurchase\(x\)&&x\.productId===id/ ,
 'test purchases must not distort historical price comparisons');

// Cleanup remains restricted to explicitly identified test movements.
assert.match(app,/m\.test===true\|\|m\.source==='test'/);
console.log('OK: aislamiento real ejecutado; pruebas excluidas, reales y registros antiguos conservados.');
