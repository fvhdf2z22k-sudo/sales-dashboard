'use strict';
// The dictionary contains only manufacturer cells supplied by Enuri, never inferred names.
function _fillEnuriManufacturers(rows){
 const original=r=>Object.prototype.hasOwnProperty.call(r,'manufacturerOriginal')?r.manufacturerOriginal:r.brand;
 const missing=v=>!String(v??'').trim()||['미확인','-'].includes(String(v).trim());
 const names=[...new Set(rows.filter(r=>r.channel==='enuri'&&!missing(original(r))).map(r=>String(original(r)).trim()))];
 const dictionary=names.map(name=>({name,pattern:new RegExp('(?:^|[^\\p{L}\\p{N}])'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[^\\p{L}\\p{N}])','iu')}));
 const cache=new Map();
 return rows.map(r=>{
  if(r.channel!=='enuri')return r;
  const raw=original(r)??'',text=String(r.merchantName??'');
  if(!missing(raw))return {...r,brand:String(raw).trim(),manufacturerOriginal:raw,manufacturerBasis:'원본 제조사'};
  let matches=cache.get(text);
  if(!matches){matches=dictionary.filter(x=>x.pattern.test(text)).map(x=>x.name);cache.set(text,matches);}
  const matched=matches.length===1;
  return {...r,brand:matched?matches[0]:'미확인',manufacturerOriginal:raw,manufacturerBasis:matched?'쇼핑몰 상품명 일치':matches.length>1?'복수 제조사 일치':r.merchantName===undefined?'쇼핑몰 상품명 없음':'일치 제조사 없음'};
 });
}
