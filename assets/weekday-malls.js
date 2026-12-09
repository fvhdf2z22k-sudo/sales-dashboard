'use strict';
(function(root){
 const DAYS=['월','화','수','목','금','토','일'],MS=86400000;
 const shift=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*MS).toISOString().slice(0,10);
 const weekday=date=>(new Date(date+'T00:00:00Z').getUTCDay()+6)%7;
 function model(rows,start,end,options={}){
  const minimum=options.minimum??1000000,multiple=options.multiple??2,minRefs=options.minRefs??3;
  const dates=[],counts=Array(7).fill(0),totals=Array(7).fill(0),malls=new Map();
  for(let d=start;d<=end;d=shift(d,1)){dates.push(d);counts[weekday(d)]++;}
  for(const r of rows){
   if(r.date<start||r.date>end)continue;
   const w=weekday(r.date);totals[w]+=r.rev;
   const key=JSON.stringify([r.channel,r.mall]);
   if(!malls.has(key))malls.set(key,{channel:r.channel,mall:r.mall,rev:0,days:new Map(),week:Array(7).fill(0)});
   const m=malls.get(key);m.rev+=r.rev;m.week[w]+=r.rev;
   if(!m.days.has(r.date))m.days.set(r.date,{rev:0,qty:0,rows:[]});
   const day=m.days.get(r.date);day.rev+=r.rev;day.qty+=r.qty;day.rows.push(r);
  }
  const rev=totals.reduce((a,b)=>a+b,0),average=dates.length?rev/dates.length:null;
  const week=totals.map((value,i)=>({day:DAYS[i],count:counts[i],rev:value,average:counts[i]?value/counts[i]:null,lift:counts[i]&&average>0?value/counts[i]/average-1:null}));
  const mallWeek=[],spikes=[];
  for(const m of malls.values()){
   const activeDays=[...m.days.values()].filter(x=>x.rev>0).length;
   const means=m.week.map((v,i)=>counts[i]?v/counts[i]:null);
   const eligible=means.map((v,i)=>({v,i})).filter(x=>x.v!==null&&counts[x.i]>=3).sort((a,b)=>b.v-a.v||a.i-b.i);
   if(m.rev>0&&activeDays>=7&&eligible.length){const top=eligible[0],daily=m.rev/dates.length;mallWeek.push({channel:m.channel,mall:m.mall,rev:m.rev,activeDays,day:DAYS[top.i],count:counts[top.i],average:top.v,daily,lift:top.v/daily-1});}
   for(const [date,actual] of m.days){
    if(actual.rev<minimum||actual.rev<=0)continue;
    const refs=[];
    for(let i=1;i<=8;i++){const d=shift(date,-7*i);if(d<start)break;refs.push(m.days.get(d)?.rev||0);}
    const activeRefs=refs.filter(x=>x>0).length;
    if(refs.length<minRefs||activeRefs<2)continue;
    const expected=refs.reduce((a,b)=>a+b,0)/refs.length;
    if(expected<=0||actual.rev<expected*multiple)continue;
    spikes.push({channel:m.channel,mall:m.mall,date,day:DAYS[weekday(date)],rev:actual.rev,qty:actual.qty,expected,multiple:actual.rev/expected,excess:actual.rev-expected,refs:refs.length,activeRefs,rows:actual.rows});
   }
  }
  mallWeek.sort((a,b)=>b.rev-a.rev||String(a.mall).localeCompare(String(b.mall),'ko'));
  spikes.sort((a,b)=>b.excess-a.excess||b.rev-a.rev||a.date.localeCompare(b.date));
  return {start,end,days:dates.length,rev,average,week,mallWeek,spikes};
 }
 root.weekdayMallModel=model;
 if(typeof module!=='undefined'&&module.exports)module.exports=model;
 let minimum=1000000,multiple=2,minRefs=3,dateFilter='',selected=null;
 root.weekdayMallAnalysis=c=>{
  if(dateFilter&&(dateFilter<c.s||dateFilter>c.e))dateFilter='';
  const current=model(c.b,c.s,c.e,{minimum,multiple,minRefs}),previous=model(c.a,c.ps,c.pe,{minimum,multiple,minRefs});
  const hasLong= current.week.filter(r=>r.count>=3&&r.average!==null).sort((a,b)=>b.average-a.average)[0];
  const spikes=current.spikes.filter(r=>!dateFilter||r.date===dateFilter);
  if(!spikes.some(r=>JSON.stringify([r.channel,r.mall,r.date])===selected))selected=null;
  const money=n=>n===null?'—':won(n)+'원',pct=n=>n===null?'—':(n>=0?'+':'')+(n*100).toFixed(1)+'%';
  const dayRows=dateFilter?c.b.filter(r=>r.date===dateFilter):[],dayTotal=dayRows.reduce((v,r)=>v+r.rev,0);
  const dayMalls=[...group(dayRows,r=>JSON.stringify([r.channel,r.mall])).values()].sort((a,b)=>b.rev-a.rev);
  const detail=selected?spikes.find(r=>JSON.stringify([r.channel,r.mall,r.date])===selected):null;
  $('view').innerHTML=panel('요일/몰별 특징',`<p>상단 채널·분류·기간을 반영합니다. 요일별 <b>하루 평균 매출</b>로 비교해 월~일의 포함 일수 차이를 보정합니다. 선택 기간의 모든 날짜를 포함하며 자료 행이 없는 날은 집계상 0원입니다. 자료 미보유 기간은 실제 미판매로 해석하지 마세요.</p><div class="cards">${kpi('당년 하루 평균',money(current.average),current.days+'일 기준')}${kpi('평균 매출 최고 요일',hasLong?hasLong.day+'요일':'비교 일수 부족',hasLong?money(hasLong.average)+' / '+hasLong.count+'일 관측':'요일별 최소 3일 필요')}${kpi('평소보다 높은 몰·날짜',won(current.spikes.length)+'건','직전 같은 요일 대비 기준 충족')}${kpi('합계 대사',Math.abs(current.rev-c.rb)<.01?'일치':'확인 필요','요일 합계 = 당년 매출')}</div><small>최고 요일은 요일별 관측이 3일 이상인 항목에서 선정합니다. 추세·계절성·명절·행사·상품 구성·소수 고가 주문의 영향을 포함하며 통계적 유의성이나 행사 효과를 확정하지 않습니다. 다나와의 2026년 11월 말 공격 영향도 낮은 기준 매출에 영향을 줄 수 있습니다.</small>`)+
  panel('월~일 하루 평균 매출 비교','<div class="chart"><canvas id="weekday-chart"></canvas></div>'+table(['요일','전년 일수','전년 매출','전년 하루 평균','당년 일수','당년 매출','당년 하루 평균','전체 하루 평균 대비','하루 평균 YoY'],current.week.map((r,i)=>{const p=previous.week[i];return [r.day,won(p.count),money(p.rev),money(p.average),won(r.count),money(r.rev),money(r.average),pct(r.lift),p.average!==null&&r.average!==null?percent(ratio(p.average,r.average)):'비교 기준 없음'];})))+
  panel('주요 쇼핑몰의 강한 요일',`<small>전 기간 양수 매출일이 7일 이상이고 해당 요일이 3일 이상 포함된 몰을 당년 매출순으로 최대 30개 표시합니다. 채널이 다르면 같은 쇼핑몰도 따로 집계합니다.</small>`+table(['채널','쇼핑몰','기간 매출','양수 매출일','최고 요일','해당 요일 일수','해당 요일 하루 평균','몰 전체 하루 평균','몰 평균 대비'],current.mallWeek.slice(0,30).map(r=>[cname(r.channel),esc(r.mall),money(r.rev),won(r.activeDays),r.day,won(r.count),money(r.average),money(r.daily),pct(r.lift)])))+
  panel('특정 날짜에 매출이 큰 쇼핑몰',`<div class="sectionhead"><label>최소 일매출<select id="pattern-min">${[0,100000,1000000,5000000,10000000].map(v=>`<option value="${v}" ${v===minimum?'selected':''}>${won(v)}원</option>`).join('')}</select></label><label>평소 대비 배수<select id="pattern-multiple">${[1.5,2,3,5].map(v=>`<option ${v===multiple?'selected':''}>${v}</option>`).join('')}</select></label><label>최소 비교 일수<select id="pattern-refs">${[2,3,4,6].map(v=>`<option ${v===minRefs?'selected':''}>${v}</option>`).join('')}</select></label><label>특정 날짜<input id="pattern-date" type="date" value="${esc(dateFilter)}" min="${c.s}" max="${c.e}"></label><button id="pattern-reset">날짜 전체</button></div><p>당년 ${spikes.length}건 · 평소 대비 초과액순 상위 50건 표시 / 현재 표 CSV는 조건에 맞는 전체 후보</p><small>평소 = 선택 기간 안의 직전 최대 8회 같은 요일 평균(0원 포함). 당일은 기준에서 제외하고, 비교일 중 양수 매출일이 최소 2일 있어야 합니다. 기본 기준은 일매출 100만원 이상·평소의 2배 이상·비교일 3일 이상입니다. 짧은 기간이나 드문 판매는 후보가 없을 수 있습니다. 날짜를 누르면 당일 브랜드·상품 구성을 확인할 수 있습니다.</small>`+table(['날짜','요일','채널','쇼핑몰','일매출','판매수량','평소 같은 요일','평소 대비','평소 대비 초과액','비교일/양수일'],spikes.slice(0,50).map(r=>[`<button data-pattern="${esc(JSON.stringify([r.channel,r.mall,r.date]))}">${r.date}</button>`,r.day,cname(r.channel),esc(r.mall),money(r.rev),won(r.qty),money(r.expected),r.multiple.toFixed(2)+'배',money(r.excess),r.refs+' / '+r.activeRefs])))+
  (dateFilter?panel(esc(dateFilter)+' · 쇼핑몰 매출순',`<small>이 표는 급증 기준 충족 여부와 관계없이 선택 날짜의 전체 몰을 매출순으로 최대 30개 표시합니다.</small>`+table(['채널','쇼핑몰','매출','수량','해당 날짜 매출 비중'],dayMalls.slice(0,30).map(r=>[cname(r.sample.channel),esc(r.sample.mall),money(r.rev),won(r.qty),dayTotal>0?(r.rev/dayTotal*100).toFixed(1)+'%':'—']))):'')+
  (detail?panel(esc(detail.date+' · '+cname(detail.channel)+' · '+detail.mall)+' 구성',`<p>당일 ${money(detail.rev)} · 평소 대비 ${detail.multiple.toFixed(2)}배</p><h3>브랜드별 매출</h3>`+table(['브랜드','매출','당일 몰 매출 비중'],[...group(detail.rows,'brand').values()].sort((a,b)=>b.rev-a.rev).map(r=>[esc(r.key),money(r.rev),(r.rev/detail.rev*100).toFixed(1)+'%']))+'<h3>주요 상품 TOP20</h3>'+table(['상품','브랜드','매출','수량'],[...group(detail.rows,'productKey').values()].sort((a,b)=>b.rev-a.rev).slice(0,20).map(r=>[esc(r.sample.name),esc(r.sample.brand),money(r.rev),won(r.qty)]))):'');
  chart('weekday-chart',DAYS,[{label:c.p+'년 하루 평균',data:previous.week.map(r=>r.average)},{label:c.y+'년 하루 평균',data:current.week.map(r=>r.average)}]);
  for(const [id,fn] of [['pattern-min',v=>minimum=+v],['pattern-multiple',v=>multiple=+v],['pattern-refs',v=>minRefs=+v],['pattern-date',v=>dateFilter=v]])$(id).onchange=e=>{fn(e.target.value);render();};
  $('pattern-reset').onclick=()=>{dateFilter='';render();};
  document.querySelectorAll('[data-pattern]').forEach(b=>b.onclick=()=>{selected=b.dataset.pattern;render();});
  setExport(['기간시작','기간종료','날짜','요일','채널','쇼핑몰','일매출','수량','평소같은요일평균','배수','평소대비초과액','비교일수','양수비교일수'],spikes.map(r=>[c.s,c.e,r.date,r.day,cname(r.channel),r.mall,r.rev,r.qty,r.expected,r.multiple,r.excess,r.refs,r.activeRefs]));
 };
})(typeof window==='undefined'?globalThis:window);
