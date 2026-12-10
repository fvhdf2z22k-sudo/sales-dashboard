const assert=require('assert'),H=require('../assets/sales-hierarchy.js');
const row=(mid,sub,det,rev)=>({mid,sub,det,rev,qty:1});
const a=[row('침실가구','침대','돌/침대.소파',100),row('침실가구','침대','돌/흙침대',50),row('침실가구','매트리스','미분류',30),row('침구/커튼/카페트','침구','미분류',20)];
const b=[row('침실가구','침대','돌/흙침대',120),row('침구/커튼/카페트','침구','이불/패드/커버',-10),row('침실가구','침대','SS',40)];
const original=JSON.stringify([a,b]);
for(const level of ['mid','sub','det']){
 const result=H.compare(a,b,level);assert.equal(result.reduce((s,r)=>s+r.a,0),200);assert.equal(result.reduce((s,r)=>s+r.b,0),150);assert.equal(result.reduce((s,r)=>s+r.diff,0),-50);assert.ok(result.every(r=>r.path.length===H.levels[level].columns.length));
}
const leaf=H.compare(a,b,'det');assert.equal(leaf.find(r=>r.path[2]==='돌/흙침대').a,150);assert.equal(leaf.filter(r=>r.path[2]==='미분류').length,2);assert.equal(H.path(b[2])[2],'슈퍼싱글(SS)');assert.equal(JSON.stringify([a,b]),original);
assert.deepEqual(H.levels.det.columns,['중분류','소분류','세분류']);assert.deepEqual(H.compare([],[],'det'),[]);
console.log('PASS correct mid/sub/detail levels, aliases, parent-path isolation, refunds, all-level reconciliation and unchanged source rows');
