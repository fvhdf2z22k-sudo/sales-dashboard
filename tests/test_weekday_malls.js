const assert=require('assert'),model=require('../assets/weekday-malls.js');
const row=(date,rev,channel='danawa',mall='A')=>({date,rev,qty:1,channel,mall,brand:'브랜드',name:'상품',productKey:'p'});
// Jan 1-8 2026 has two Thursdays, only one of every other weekday.
let result=model([row('2026-01-01',100),row('2026-01-08',100),row('2026-01-02',150)],'2026-01-01','2026-01-08');
assert.equal(result.week[3].count,2);assert.equal(result.week[3].average,100);assert.equal(result.week[4].average,150);assert.equal(result.rev,350);assert.equal(result.week.reduce((v,r)=>v+r.rev,0),350);assert.equal(result.spikes.length,0);
const rows=[row('2026-01-05',100),row('2026-01-12',100),row('2026-01-19',100),row('2026-01-26',1000),row('2026-01-26',-100),row('2026-01-26',500,'enuri'),row('2026-01-27',100000)];
result=model(rows,'2026-01-01','2026-02-01',{minimum:500,multiple:2,minRefs:3});
assert.equal(result.spikes.length,1);const spike=result.spikes[0];assert.equal(spike.date,'2026-01-26');assert.equal(spike.rev,900);assert.equal(spike.expected,100);assert.equal(spike.excess,800);assert.equal(spike.multiple,9);assert.equal(spike.refs,3);assert.equal(spike.activeRefs,3);
// Today's sale and a later/other-weekday sale must not enter the reference baseline.
assert.equal(spike.rows.length,2);assert.equal(model(rows,'2026-01-20','2026-02-01',{minimum:0}).spikes.length,0);
assert.equal(model(rows,'2026-01-01','2026-02-01',{minimum:1000}).spikes.length,0);
assert.equal(model(rows,'2026-01-01','2026-02-01',{minimum:500,multiple:10}).spikes.length,0);
assert.equal(model([row('2026-01-26',10000)],'2026-01-01','2026-02-01',{minimum:0}).spikes.length,0);
// Explicit zero dates remain reference observations, requiring at least two positive references.
result=model([row('2026-01-05',100),row('2026-01-12',100),row('2026-01-26',900)],'2026-01-01','2026-02-01',{minimum:0});assert.equal(result.spikes[0].expected,200/3);
const empty=model([],'2026-01-01','2026-01-01');assert.equal(empty.week[0].average,null);assert.equal(empty.week[3].average,0);
assert.equal(model(rows,'2026-01-01','2026-02-01',{minimum:0}).rev,rows.reduce((v,r)=>v+r.rev,0));
console.log('PASS unequal weekday counts, zeros/refunds, weekday baseline, prior-only/no future leakage, thresholds, sparse/empty dates, channels and total reconciliation');
