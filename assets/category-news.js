'use strict';
(()=>{
 let cache=null,keyword='all',topic='all',review='all',days=30;
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const safeLink=value=>{try{const u=new URL(value);return u.protocol==='https:'?u.href:'';}catch{return '';}};
 function draw(payload){
  if(tab!=='news')return;
  const end=today(),start=new Date(Date.parse(end+'T00:00:00Z')-(days-1)*86400000).toISOString().slice(0,10);
  const all=(payload.articles||[]).filter(x=>goodDate(x.date)&&x.date>=start&&x.date<=end&&safeLink(x.url));
  const rows=all.filter(x=>(keyword==='all'||x.keywords?.includes(keyword))&&(topic==='all'||x.topic===topic)&&(review==='all'||x.review===review)).sort((a,b)=>b.date.localeCompare(a.date));
  const select=(id,label,values,value)=>`<label>${label}<select id="${id}">${values.map(([v,l])=>`<option value="${esc(v)}" ${String(value)===v?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`;
  $('view').innerHTML=panel('카테고리 이슈 · 매출과 트렌드',`<p>침대 · 슈퍼싱글 · 시몬스 · 에이스침대 | ${start} ~ ${end} · 최대 20건</p><div class="sectionhead">${select('news-keyword','키워드',[['all','전체'],...['침대','슈퍼싱글','시몬스','에이스침대'].map(k=>[k,k])],keyword)}${select('news-topic','주제',[['all','전체'],...['매출·실적','수요·트렌드','가격·경쟁','판매 채널','신상품·출시','행사·프로모션'].map(k=>[k,k])],topic)}${select('news-review','확인 수준',[['all','전체'],['원문 확인','원문 확인'],['제목 기준 후보','제목 기준 후보']],review)}${select('news-days','기사 기간',[['7','최근 7일'],['30','최근 30일']],days)}<button id="news-refresh">기사 목록 새로고침</button></div><p><b>${rows.length}건</b> · 마지막 목록 갱신: ${esc(payload.updatedAt?new Date(payload.updatedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'없음')} (한국 시간)</p><div class="notice">매출·판매량·수요·가격·채널과 신상품 출시·판매 행사를 함께 살펴봅니다. 행사 기간·대상 상품·혜택 조건은 원문에서 확인하세요. 제목 기준 후보는 본문과 수치를 검증하지 않았으며 원문 확인 기사와 구분합니다. 유사 제목은 묶어 제외하지만 같은 보도자료의 다른 제목이 남을 수 있습니다. 적합한 기사가 적으면 건수를 채우지 않습니다. 상단 매출 필터와 독립적인 기사 목록이며, 기사와 매출 변화의 인과관계를 뜻하지 않습니다.</div>${payload.status==='error'||payload.status==='partial'?'<p class="notice warn">최근 Google 뉴스 수집에 '+(payload.status==='error'?'실패했습니다.':'일부 실패했습니다.')+' 이전 기사 중 조회 기간에 해당하는 자료를 표시합니다.</p>':''}${payload.status==='seed'?'<p>초기 원문 확인 기사입니다. 자동 수집 결과는 실행 후 추가됩니다.</p>':''}${payload.updatedAt&&Date.now()-Date.parse(payload.updatedAt)>48*3600000?'<p class="notice warn">목록 갱신 후 48시간이 지났습니다. 수집 상태를 확인해 주세요.</p>':''}<details><summary>수집·선별 기준과 Google 검색</summary><p>Google 뉴스 RSS를 매일 한국 시간 오전 7시 17분에 수집하도록 설정했습니다. 실행 지연·실패가 있을 수 있으며, 목록 새로고침은 저장된 결과를 다시 불러옵니다. 신상품 출시·할인 행사·기획전·프로모션은 포함하고, 단순 매장 오픈·협찬·평판 순위 등은 제외합니다. 핵심 수치는 원문 확인 기사에만 정리합니다.</p>${['침대','슈퍼싱글','시몬스','에이스침대'].map(k=>`<a href="https://www.google.com/search?tbm=nws&amp;q=${encodeURIComponent(k+' (매출 OR 판매량 OR 수요 OR 트렌드 OR 신제품 OR 출시 OR 행사 OR 프로모션)')}&amp;tbs=qdr:m" target="_blank" rel="noopener noreferrer">${esc(k)} Google 뉴스 검색</a>`).join(' · ')}</details>`)+
  rows.map(x=>panel(`<a href="${esc(safeLink(x.url))}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>`,`<small>${esc(x.date)} · ${esc(x.source)} · ${esc(x.topic)} · <b>${esc(x.review)}</b></small><p>${esc(x.summary)}</p><p><b>근거·핵심 수치</b><br>${esc(x.evidence)}</p><p><b>매출 분석 확인점</b><br>${esc(x.insight)}</p>`)).join('')+(rows.length?'':'<div class="empty">선택한 조건의 기사가 없습니다. 기간·키워드를 조정하거나 Google 뉴스 검색을 확인해 주세요.</div>');
  for(const [id,fn] of [['news-keyword',v=>keyword=v],['news-topic',v=>topic=v],['news-review',v=>review=v],['news-days',v=>days=+v]])$(id).onchange=e=>{fn(e.target.value);draw(payload);};
  $('news-refresh').onclick=()=>{cache=null;window.categoryNews();};
  setExport(['기사일','매체','제목','주제','확인 수준','요약','근거·수치','매출 분석 확인점','링크'],rows.map(x=>[x.date,x.source,x.title,x.topic,x.review,x.summary,x.evidence,x.insight,x.url]));
 }
 window.categoryNews=async()=>{
  $('period-info').innerHTML='<div class="notice">뉴스는 최근 기사일 기준입니다. 위 매출 조회 기간·채널·분류는 적용되지 않습니다.</div>';
  setExport([],[]);
  if(cache){draw(cache);return;}
  $('view').innerHTML='<div class="empty">기사 목록을 불러오고 있습니다.</div>';
  try{const res=await fetch('data/category-news.json?_t='+Date.now(),{cache:'no-store'});if(!res.ok)throw Error();const payload=await res.json();if(payload.version!==1||!Array.isArray(payload.articles))throw Error();cache=payload;draw(payload);}
  catch{if(tab==='news')$('view').innerHTML=panel('카테고리 이슈','<p role="alert">기사 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p><button id="news-retry">다시 시도</button>');if($('news-retry'))$('news-retry').onclick=()=>window.categoryNews();}
 };
})();
