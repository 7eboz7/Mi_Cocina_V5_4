const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('transfer.js', 'utf8');
const match = source.match(/  function parseDate\(value\)\{[\s\S]*?\n  \}\n  const openDB/);
assert.ok(match, 'parseDate must exist');
const dateSource = match[0].replace(/\n  const openDB$/, '');
const parseDate = vm.runInNewContext('(' + dateSource.trim().replace(/^function parseDate/, 'function') + ')');
assert.equal(parseDate('2026-12-27'), '2026-12-27');
assert.equal(parseDate('2024-02-29'), '2024-02-29');
for (const invalid of ['2026-02-29','2026-13-01','2026-12-00','2026-12-27T24:00:00','2026-12-27T12:60:00','2026-12-27T12:00:60','2026-12-27T12:00','27-12-2026']) {
  assert.equal(parseDate(invalid), null, 'must reject ' + invalid);
}
assert.match(source, /const planned=\(key,name\)=>plan\.catalog\[key\]\.find/);
assert.match(source, /const makeId=\(prefix,name,collections\)=>/);
assert.match(source, /data=previousData;render\(\)/, 'rollback must restore in-memory data and rerender');
assert.match(source, /current\.restaurantName\|\|current\.store/, 'meal duplicate check must accept legacy store field');
assert.match(source, /if\(p\?\.archived&&!planned\('products',name\)\)/, 'reactivation must be planned once');
console.log('Transfer QA: date validation, ID planning, catalog deduplication and rollback safeguards passed.');
