'use strict';
(function(root){
 const sum=(rows,key='rev')=>rows.reduce((v,r)=>v+(r[key]||0),0);
 function compare(a,b,key){
  const groups=new Map();
  for(const [side,rows] of [['a',a],['b',b]])for(const r of rows){const k=typeof key==='function'?key(r):r[key];if(!groups.has(k))groups.set(k,{key:k,a:0,b:0,qa:0,qb:0,rowsA:[],rowsB:[],sample:r});const g=groups.get(k);g[side]+=r.rev;g[side==='a'?'qa':'qb']+=r.qty;g[side==='a'?'rowsA':'rowsB'].push(r);}
  return [...groups.values()].map(g=>({...g,diff:g.b-g.a}));
 }
 function aggregate(a,b){
  const ra=sum(a),rb=sum(b),qa=sum(a,'qty'),qb=sum(b,'qty'),diff=rb-ra;
  const pa=qa>0?ra/qa:null,pb=qb>0?rb/qb:null,volume=pa!==null&&pb!==null?(qb-qa)*pa:null;
  return {ra,rb,qa,qb,diff,pa,pb,volume,price:volume!==null?diff-volume:null};
 }
 function contribution(rows){return {gain:rows.filter(r=>r.diff>0).reduce((v,r)=>v+r.diff,0),loss:-rows.filter(r=>r.diff<0).reduce((v,r)=>v+r.diff,0)};}
 const mallKey=r=>JSON.stringify([r.channel,r.mall]);
 function outlets(product){
  const malls=compare(product.rowsA,product.rowsB,mallKey),known=r=>r.sample.mall&&r.sample.mall!=='미확인';
  const a=malls.filter(r=>known(r)&&r.a>0),b=malls.filter(r=>known(r)&&r.b>0),lost=a.filter(r=>r.b<=0),added=b.filter(r=>r.a<=0),declining=a.filter(r=>r.diff<0);
  const reliable=!!product.sample.pid&&!/^0+$/.test(String(product.sample.pid));
  const negative=malls.filter(r=>r.diff<0).sort((a,b)=>a.diff-b.diff),loss=-sum(negative,'diff'),largest=negative[0];
  let signal='판매처별 혼재';
  if(!reliable)signal='상품코드 없음 · 판매처 간 동일성 확인 필요';
  else if(!a.length)signal='전년 양수 매출 판매처 없음';
  else if(declining.length>=2&&declining.length/a.length>=.5)signal='여러 판매처 동반 감소';
  else if(largest&&loss>0&&-largest.diff/loss>=.8&&malls.some(r=>r.key!==largest.key&&r.diff>=0&&(r.a>0||r.b>0)))signal='특정 판매처 감소 집중';
  else if(product.diff<0&&malls.filter(r=>r.a>0||r.b>0).length===1)signal='단일 판매처만 관측 · 타 판매처 판단 불가';
  else if(product.diff>0)signal='관측 매출 증가';
  return {malls,priorCount:reliable?a.length:null,currentCount:reliable?b.length:null,lost:reliable?lost:[],added:reliable?added:[],signal,reliable};
 }
 function sensitivity(a,b,events,ps,s){
  const offset=Date.parse(s+'T00:00:00Z')-Date.parse(ps+'T00:00:00Z');
  const key=r=>JSON.stringify([r.channel,r.mall,r.date]);
  const prior=new Set(events.map(key)),current=new Set(events.map(r=>key({...r,date:new Date(Date.parse(r.date+'T00:00:00Z')+offset).toISOString().slice(0,10)})));
  const removedA=a.filter(r=>prior.has(key(r))),removedB=b.filter(r=>current.has(key(r)));
  const restA=a.filter(r=>!prior.has(key(r))),restB=b.filter(r=>!current.has(key(r)));
  return {original:aggregate(a,b),paired:aggregate(restA,restB),priorOnly:aggregate(restA,b),removedA:sum(removedA),removedB:sum(removedB),eventCount:prior.size};
 }
 const api={sum,compare,aggregate,contribution,outlets,sensitivity,mallKey};root.SalesCauses=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 let brand=null,mall=null,product=null,direction='down',excludeCount=1,exportKind='brands',preset='common';
 const ordered=rows=>rows.slice().sort(direction==='up'?(a,b)=>b.diff-a.diff:(a,b)=>a.diff-b.diff);
 root.salesCauseAnalysis=c=>{
  const brands=ordered(compare(c.a,c.b,'brand')),totals=aggregate(c.a,c.b),parts=contribution(brands);
  if(!brands.some(r=>r.key===brand))brand=brands[0]?.key??null;
  const chosen=brands.find(r=>r.key===brand),a=chosen?.rowsA||[],b=chosen?.rowsB||[],branch=aggregate(a,b);
  const malls=ordered(compare(a,b,mallKey));if(!malls.some(r=>r.key===mall))mall=malls[0]?.key??null;
  const selectedMall=malls.find(r=>r.key===mall),ma=selectedMall?.rowsA||[],mb=selectedMall?.rowsB||[];
  const products=ordered(compare(ma,mb,'productKey'));
  if(!products.some(r=>r.key===product))product=products[0]?.key??null;
  // Examine the selected product in the entire category scope, not just its selected mall.
  const pa=c.a.filter(r=>r.productKey===product),pb=c.b.filter(r=>r.productKey===product),fullProduct=product?{...aggregate(pa,pb),rowsA:pa,rowsB:pb,sample:pb[0]||pa[0]}:null;
  const outlet=fullProduct?outlets(fullProduct):null;
  const branchProducts=ordered(compare(a,b,'productKey')),outletRows=branchProducts.map(r=>({...r,...outlets(r)}));
  const price=root.PriceAnalysis.analyze(a,b,root.PriceAnalysis.presets[preset].map(n=>n*10000));
  const events=root.weekdayMallModel(c.a,c.ps,c.pe).spikes,selectedEvents=events.slice(0,excludeCount),adjusted=sensitivity(c.a,c.b,selectedEvents,c.ps,c.s);
  const money=v=>v===null?'—':won(v)+'원',change=r=>`<span class="${cls(r.diff)}">${signed(r.diff)}원</span>`;
  const share=(v,t)=>t>0?(v/t*100).toFixed(1)+'%':'—';
  const options=(rows,selected,label)=>rows.map(r=>`<option value="${esc(r.key)}" ${r.key===selected?'selected':''}>${esc(label(r))}</option>`).join('');
  const largestLoss=brands.filter(r=>r.diff<0).sort((a,b)=>a.diff-b.diff)[0];
  const observation=largestLoss?`${esc(largestLoss.key)}의 순감소 ${money(-largestLoss.diff)}는 브랜드 감소 항목 합계의 ${share(-largestLoss.diff,parts.loss)}입니다.`:'브랜드 기준 순감소 항목이 없습니다.';
  const commonHeaders=['항목',c.p+'년 매출',c.y+'년 매출','증감액','YoY','감소 항목 합계 내 비중'];
  const cells=(rows,label)=>{const p=contribution(rows);return rows.map(r=>[esc(label(r)),money(r.a),money(r.b),change(r),percent(ratio(r.a,r.b)),r.diff<0?share(-r.diff,p.loss):'—']);};
  $('view').innerHTML=panel('매출 증감 원인 요약',`<p>상단 채널·분류·기간을 적용합니다. 이 화면의 원인은 <b>매출 증감에 기여한 항목과 함께 관측된 변화</b>입니다. 품절·광고·노출·경쟁사 이동을 확정하지 않습니다.</p><div class="cards">${kpi('전년 → 당년 매출',money(totals.rb),money(totals.ra)+' → '+money(totals.rb))}${kpi('순증감',signed(totals.diff)+'원',percent(ratio(totals.ra,totals.rb)))}${kpi('증가 항목 합계',money(parts.gain),'브랜드별 양수 증감액 합계')}${kpi('감소 항목 합계',money(parts.loss),'브랜드별 음수 증감액 절댓값 합계')}</div><p>대사: 증가 ${money(parts.gain)} − 감소 ${money(parts.loss)} = 순증감 ${signed(totals.diff)}원</p><div class="sectionhead"><label>탐색 순서<select id="cause-direction"><option value="down" ${direction==='down'?'selected':''}>감소액 큰 순</option><option value="up" ${direction==='up'?'selected':''}>증가액 큰 순</option></select></label><label>분석 브랜드<select id="cause-brand">${options(brands,brand,r=>r.key)}</select></label><label>내보낼 표<select id="cause-export">${[['brands','전체 브랜드 기여도'],['malls','선택 브랜드·쇼핑몰 기여도'],['products','선택 쇼핑몰·상품 기여도'],['outlets','선택 브랜드·상품 판매처 변화'],['price','선택 브랜드·가격대 구성'],['events','전년 특이 매출 후보']].map(([v,l])=>`<option value="${v}" ${exportKind===v?'selected':''}>${l}</option>`).join('')}</select></label></div><small>감소 비중의 분모는 감소 항목 합계이며 증가액은 따로 표시합니다. 브랜드·쇼핑몰·상품 표는 같은 매출의 상하위 관계이므로 서로 더하지 않습니다. 미확인 브랜드는 실제 한 브랜드가 아닌 미확인 자료 묶음입니다.</small>`)+
  panel('관측 요약',`<p>${observation}</p><p>선택 브랜드 ${esc(brand??'없음')} → 선택 몰 ${esc(selectedMall?cname(selectedMall.sample.channel)+' · '+selectedMall.sample.mall:'없음')}의 증감 ${selectedMall?signed(selectedMall.diff)+'원':'—'} → 선택 상품 ${esc((products.find(r=>r.key===product)?.sample.name)??'없음')}의 해당 몰 증감 ${products.some(r=>r.key===product)?signed(products.find(r=>r.key===product).diff)+'원':'—'}입니다. 아래에서 다른 판매처의 움직임과 수량·단가·구성 변화를 이어서 확인하세요.</p>`)+
  panel('1. 전체 브랜드 증감 기여도 · 상위 20개',table(commonHeaders,cells(brands.slice(0,20),r=>r.key)))+
  panel('2. '+esc(brand??'선택 브랜드')+' → 쇼핑몰',`<p>선택 브랜드: ${money(branch.ra)} → ${money(branch.rb)} / ${signed(branch.diff)}원</p><label>분석 쇼핑몰<select id="cause-mall">${options(malls,mall,r=>cname(r.sample.channel)+' · '+r.sample.mall)}</select></label>`+table(commonHeaders,cells(malls.slice(0,20),r=>cname(r.sample.channel)+' · '+r.sample.mall)))+
  panel('3. 선택 쇼핑몰 → 상품',`<label>분석 상품<select id="cause-product">${options(products,product,r=>r.sample.name+' ('+cname(r.sample.channel)+')')}</select></label>`+table(['상품',c.p+'년 매출',c.y+'년 매출','증감액','수량 전년→당년','평균단가 전년→당년','매칭 기준'],products.slice(0,20).map(r=>[esc(r.sample.name),money(r.a),money(r.b),change(r),won(r.qa)+' → '+won(r.qb),money(r.qa>0?r.a/r.qa:null)+' → '+money(r.qb>0?r.b/r.qb:null),esc(r.sample.matchType)])))+
  panel('4. 선택 상품 · 동일 채널의 다른 판매처도 감소했나요?',outlet?`<p><b>${esc(fullProduct.sample.name)}</b> · ${esc(outlet.signal)}</p><p>관측 판매처: ${outlet.reliable?outlet.priorCount+' → '+outlet.currentCount:'집계 보류 (상품코드 없음)'} · 전년만 양수 매출 ${outlet.lost.length}곳 · 당년만 양수 매출 ${outlet.added.length}곳</p><small>같은 상품코드의 동일 채널 내 전체 선택 범위를 확인합니다. 서로 다른 채널의 코드는 합치지 않습니다. 판매처 수는 양수 순매출을 관측한 몰 수이며 실제 입점·철수를 뜻하지 않습니다. 코드가 없으면 몰 간 동일성 판단을 보류합니다.</small>`+table(commonHeaders,cells(outlet.malls.sort((a,b)=>a.diff-b.diff),r=>cname(r.sample.channel)+' · '+r.sample.mall)):'<p>선택 조건의 상품이 없습니다.</p>')+
  panel('5. 선택 브랜드 · 상품별 판매처 관측 변화',table(['상품','채널','전년 판매처 수','당년 판매처 수','전년만 양수 매출','당년만 양수 매출','상품 증감액','관측 패턴'],outletRows.slice(0,30).map(r=>[esc(r.sample.name),cname(r.sample.channel),r.priorCount===null?'—':r.priorCount,r.currentCount===null?'—':r.currentCount,r.reliable?r.lost.length:'—',r.reliable?r.added.length:'—',change(r),esc(r.signal)])))+
  panel('6. 선택 브랜드 · 수량/단가와 가격대 구성',`<p>판매수량 ${won(branch.qa)}개 → ${won(branch.qb)}개 / 평균판매단가 ${money(branch.pa)} → ${money(branch.pb)}</p>${branch.volume!==null?`<p>매출 증감 ${signed(branch.diff)}원 = 수량 관련 ${signed(branch.volume)}원 + 평균단가·구성 관련 ${signed(branch.price)}원</p>`:'<p>양년 수량이 양수일 때 매출을 분해합니다.</p>'}<label>가격대 기준<select id="cause-preset">${[['common','공통'],['bed','침대'],['mattress','매트리스·토퍼'],['bedding','침구'],['curtain','커튼'],['carpet','카페트']].map(([v,l])=>`<option value="${v}" ${preset===v?'selected':''}>${l}</option>`).join('')}</select></label><small>상품별 매출÷수량으로 각 연도 가격대를 배정합니다. 음수 조정·식별 부족은 미분류로 보존하며 가격 변경 자체를 의미하지 않습니다. 기존 가격대 분석 지원 분류 기준입니다. 집계 범위 ${money(price.totalA.rev)} → ${money(price.totalB.rev)}${Math.abs(price.totalA.rev-branch.ra)>.01||Math.abs(price.totalB.rev-branch.rb)>.01?' / 지원하지 않는 분류의 매출은 이 가격대 표에서 제외됨':''}</small>`+table(['가격대','전년 매출','당년 매출','증감액','전년 비중','당년 비중'],price.summary.map(r=>[esc(r.label),money(r.a),money(r.b),change(r),r.shareA===null?'—':r.shareA.toFixed(1)+'%',r.shareB===null?'—':r.shareB.toFixed(1)+'%'])))+
  panel('7. 전년 특이 매출의 영향 · 참고 시나리오',`<p>이 표는 원본 실적을 바꾸지 않는 민감도 분석입니다. 특이 매출 후보는 전년 선택 기간 안에서 직전 최대 8회 같은 요일 대비 2배 이상·100만원 이상·비교일 3일 이상·양수 비교일 2일 이상인 몰·날짜입니다. 평소 대비 초과액순으로 선택합니다. 일회성 거래임을 확정하지 않습니다.</p><label>제외할 상위 후보 수<select id="cause-exclude">${[0,1,3,5,10].map(v=>`<option ${excludeCount===v?'selected':''}>${v}</option>`).join('')}</select></label><p>전체 후보 ${events.length}건 / 실제 선택 ${selectedEvents.length}건 · 전년 제외 ${money(adjusted.removedA)} / 대응 당년 제외 ${money(adjusted.removedB)}</p>`+table(['구분','전년 매출','당년 매출','증감액','YoY'],[['원본 실적',adjusted.original],['양년 대응 몰·날짜 제외 (참고)',adjusted.paired],['전년만 제외 (비대칭 민감도)',adjusted.priorOnly]].map(([label,r])=>[label,money(r.ra),money(r.rb),signed(r.diff)+'원',percent(ratio(r.ra,r.rb))]))+`<small>양년 제외는 비교 기간 시작일의 날짜 간격으로 같은 순번 일자를 대응시켜, 해당 채널·쇼핑몰의 당일 전체 매출을 양쪽에서 제외합니다. 전년만 제외는 비교 조건이 달라지는 비대칭 참고값이므로 개선된 실적으로 해석하지 마세요. 비교일이 부족한 짧은 기간은 후보가 없을 수 있습니다.</small>`+table(['전년 날짜','채널','쇼핑몰','당일 매출','평소 같은 요일','배수','평소 대비 초과액','시나리오 선택'],events.slice(0,20).map((r,i)=>[r.date,cname(r.channel),esc(r.mall),money(r.rev),money(r.expected),r.multiple.toFixed(2)+'배',money(r.excess),i<excludeCount?'제외 선택':'유지'])));
  for(const [id,fn] of [['cause-direction',v=>{direction=v;brand=mall=product=null;}],['cause-brand',v=>{brand=v;mall=product=null;}],['cause-mall',v=>{mall=v;product=null;}],['cause-product',v=>product=v],['cause-exclude',v=>excludeCount=+v],['cause-export',v=>exportKind=v],['cause-preset',v=>preset=v]])$(id).onchange=e=>{fn(e.target.value);render();};
  const meta=['당년시작','당년종료','전년시작','전년종료','채널조건','중분류','소분류'],values=[c.s,c.e,c.ps,c.pe,$('channel').value,$('section').value,subcategoryLabel()];
  let headers,exportRows;
  if(exportKind==='events'){headers=['전년날짜','채널','쇼핑몰','매출','기준평균','배수','초과액','시나리오제외'];exportRows=events.map((r,i)=>[r.date,cname(r.channel),r.mall,r.rev,r.expected,r.multiple,r.excess,i<excludeCount?'선택':'유지']);}
  else if(exportKind==='price'){headers=['브랜드','가격대','전년매출','당년매출','증감액','전년비중(%)','당년비중(%)'];exportRows=price.summary.map(r=>[brand,r.label,r.a,r.b,r.diff,r.shareA,r.shareB]);}
  else if(exportKind==='outlets'){headers=['브랜드','상품','채널','매칭기준','전년판매처수','당년판매처수','전년만양수','당년만양수','전년매출','당년매출','증감액','관측패턴'];exportRows=outletRows.map(r=>[brand,r.sample.name,cname(r.sample.channel),r.sample.matchType,r.priorCount,r.currentCount,r.reliable?r.lost.length:null,r.reliable?r.added.length:null,r.a,r.b,r.diff,r.signal]);}
  else{const rows=exportKind==='malls'?malls:exportKind==='products'?products:brands;headers=['선택브랜드','항목','채널','전년매출','당년매출','증감액','전년수량','당년수량'];exportRows=rows.map(r=>[exportKind==='brands'?'전체':brand,exportKind==='brands'?r.key:exportKind==='malls'?r.sample.mall:r.sample.name,r.sample.channel,r.a,r.b,r.diff,r.qa,r.qb]);}
  setExport([...meta,...headers],exportRows.map(r=>[...values,...r]));
 };
})(typeof window==='undefined'?globalThis:window);
