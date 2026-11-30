const fs=require('fs'),vm=require('vm'),assert=require('assert');vm.runInThisContext(fs.readFileSync('assets/manufacturer.js','utf8'));
const input=[
 {channel:'enuri',brand:'템퍼',name:'베개'},
 {channel:'enuri',brand:'',merchantName:'[본사정품]-템퍼-에르고-플러스-베개-M',name:'별도 모델명',rev:100},
 {channel:'enuri',brand:'시몬스',merchantName:'템퍼 베개'},
 {channel:'enuri',brand:' ',merchantName:'시몬스 템퍼 비교'},
 {channel:'enuri',brand:'',merchantName:'템퍼페딕 베개'},
 {channel:'enuri',brand:'',merchantName:'템퍼 베개'},
 {channel:'enuri',brand:'미확인',name:'템퍼 베개'},
 {channel:'danawa',brand:'',name:'템퍼 베개'},
 {channel:'enuri',brand:'',merchantName:'오직다나와 상품'},
 {channel:'danawa',brand:'오직다나와'},
 {channel:'enuri',brand:'',merchantName:'브랜드없음'},
 {channel:'enuri',brand:'',merchantName:'',name:'템퍼 베개'}];
const before=JSON.stringify(input),out=_fillEnuriManufacturers(input);
assert.equal(out[1].brand,'템퍼');assert.equal(out[1].manufacturerOriginal,'');assert.equal(out[1].manufacturerBasis,'쇼핑몰 상품명 일치');
assert.equal(out[2].brand,'시몬스');assert.equal(out[3].manufacturerBasis,'복수 제조사 일치');assert.equal(out[4].brand,'미확인');
assert.equal(out[5].brand,'템퍼');assert.equal(out[6].manufacturerBasis,'쇼핑몰 상품명 없음');assert.equal(out[6].brand,'미확인');assert.equal(out[7].brand,'');assert.equal(out[8].brand,'미확인');assert.equal(out[11].brand,'미확인');
assert.equal(JSON.stringify(input),before);assert.deepEqual(_fillEnuriManufacturers(out),out);
const withoutDictionary=_fillEnuriManufacturers(out.filter((r,i)=>![0,2].includes(i)));assert.equal(withoutDictionary[0].brand,'미확인');
const rows=JSON.parse(fs.readFileSync('data/public.json')).rows,filled=_fillEnuriManufacturers(rows);let count=0,oldNames=0;for(let i=0;i<rows.length;i++){assert.equal(rows[i].rev,filled[i].rev);assert.equal(rows[i].qty,filled[i].qty);if(filled[i].manufacturerBasis==='기존 상품명 일치')oldNames++;if(filled[i].manufacturerBasis==='쇼핑몰 상품명 일치')count++;}
console.log('PASS original dictionary, G precedence, J preservation, ambiguity, boundaries, missing-G preservation, no inference chaining, idempotence and real totals; real fills G/legacy:',count,oldNames);
