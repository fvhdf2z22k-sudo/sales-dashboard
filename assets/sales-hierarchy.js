'use strict';
(function(root){
 const levels={mid:{label:'중분류',columns:['중분류']},sub:{label:'소분류',columns:['중분류','소분류']},det:{label:'세분류',columns:['중분류','소분류','세분류']}};
 function path(r){
  const major=r.mid||'미분류',middle=r.sub||'미분류';let small=r.det||'미분류';
  if(middle==='침대'){
   const aliases={'돌/침대.소파':'돌/흙침대','돌/침대·소파':'돌/흙침대','모션배드':'모션베드','S':'싱글(S)','SS':'슈퍼싱글(SS)','D':'더블(D)','Q':'퀸(Q)','K':'킹(K)'};
   small=aliases[small]||small;
  }
  return [major,middle,small];
 }
 function compare(a,b,level='mid'){
  const depth=levels[level].columns.length,groups=new Map();
  for(const [side,rows] of [['a',a],['b',b]])for(const r of rows){const parts=path(r).slice(0,depth),key=JSON.stringify(parts);
   if(!groups.has(key))groups.set(key,{key,path:parts,label:parts.join(' > '),a:0,b:0,qa:0,qb:0});
   const g=groups.get(key);g[side]+=r.rev;g[side==='a'?'qa':'qb']+=r.qty;
  }
  return [...groups.values()].map(g=>({...g,diff:g.b-g.a})).sort((a,b)=>b.b-a.b||b.a-a.a||a.label.localeCompare(b.label,'ko'));
 }
 root.SalesHierarchy={levels,path,compare};root.overviewCategoryLevel='mid';
 if(typeof module!=='undefined'&&module.exports)module.exports={levels,path,compare};
})(typeof window==='undefined'?globalThis:window);
