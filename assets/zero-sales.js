'use strict';
function zeroSalesDays(c,options={}){
 const entries=[],channels=$('channel').value==='all'?['danawa','enuri']:[$('channel').value];
 const chosen=r=>(options.mall===undefined||options.mall==='all'||r.mall===options.mall);
 for(const [label,start,end,rows] of [['전년',c.ps,c.pe,c.a],['당년',c.s,c.e,c.b]]){
  const totals=new Map();for(const r of rows.filter(chosen)){const key=r.channel+'|'+r.date;if(!totals.has(key))totals.set(key,{rev:0,n:0});const v=totals.get(key);v.rev+=r.rev;v.n++;}
  for(const channel of channels){
   const dates=data.filter(r=>r.channel===channel&&r.date.slice(0,4)===start.slice(0,4)).map(r=>r.date).sort();
   for(let date=start;date<=end;date=shiftDate(date,1)){
    const value=totals.get(channel+'|'+date);if(value&&value.rev!==0)continue;
    const outside=!dates.length||date<dates[0]||date>dates.at(-1);
    entries.push({label,channel,date,rev:0,status:value?'원본 행 합계 0원':outside?'자료 보유 기간 밖 · 실제 매출 미확인':'선택 조건의 원본 행 없음',n:value?.n||0});
   }
  }
 }
 return entries;
}
function zeroSalesPanel(c,options={}){
 const entries=zeroSalesDays(c,options),attack=$('channel').value!=='enuri'&&[[c.s,c.e],[c.ps,c.pe]].some(([s,e])=>s<='2026-11-30'&&e>='2026-11-01');
 const note=attack?'<p class="notice">사용자 안내: 2026년 11월 말 다나와의 해킹 공격 영향에 따른 집계 공백은 정상 공백으로 취급합니다. 이 안내는 개별 날짜의 실제 매출을 확인하거나 복원했다는 뜻은 아닙니다. 남아 있는 매출 행은 그대로 합산합니다.</p>':'';
 return panel('0원 날짜 · 집계 상태',`<div id="zero-sales-days">${note}<p>현재 채널·분류·기간${options.mall&&options.mall!=='all'?'·선택 쇼핑몰':''} 조건에서 전년·당년의 일별 합계가 0원인 날짜를 채널별로 표시합니다. 자료 행이 없는 날의 0원은 표시상 집계값이며 실제 미판매를 확정하지 않습니다. 매출·수량 행을 임의로 만들지 않습니다.</p><details ${entries.length&&entries.length<=10?'open':''}><summary>0원 날짜 ${entries.length}개 보기</summary>${table(['비교 구분','채널','날짜','집계 매출','자료 행 수','상태'],entries.map(r=>[r.label,cname(r.channel),r.date,'0원',won(r.n),r.status]))}</details></div>`);
}
