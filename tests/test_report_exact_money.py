"""Reproduce the user's weekly scope and reconcile full-won report amounts with overview."""
from pathlib import Path
import json,re
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
allrows=json.loads((ROOT/'data/public.json').read_text())['rows']
a=[r for r in allrows if r['channel']=='danawa' and r['mid']=='침실가구' and '2025-12-01'<=r['date']<='2025-12-07']
bb=[r for r in allrows if r['channel']=='danawa' and r['mid']=='침실가구' and '2026-11-30'<=r['date']<='2026-12-06']
ra=sum(r['rev'] for r in a);rb=sum(r['rev'] for r in bb)
fmt=lambda x:f'{round(x):,}'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def serve(route):
  path=route.request.url.split('http://dashboard.test/')[1].split('?')[0]
  if path=='data/public.json':route.fulfill(json={'version':30,'rows':a+bb,'audit':[],'internalSnapshots':[]})
  else:route.fulfill(path=str(ROOT/path))
 page.route('http://dashboard.test/**',serve);page.goto('http://dashboard.test/index.html');page.wait_for_function('()=>publicReady')
 page.select_option('#channel','danawa');page.select_option('#section','침실가구');page.select_option('#comparison','weekday')
 page.locator('#start').fill('2026-11-30');page.locator('#end').fill('2026-12-06');page.locator('#end').dispatch_event('change')
 assert page.evaluate('[lastContext.ps,lastContext.pe,lastContext.ra,lastContext.rb]')==['2025-12-01','2025-12-07',ra,rb]
 assert fmt(ra)+'원' in page.locator('#view').inner_text() and fmt(rb)+'원' in page.locator('#view').inner_text()
 page.locator('[data-tab="report"]').click();text=page.locator('#report-text').input_value()
 assert f'전체: {fmt(ra)}원 → {fmt(rb)}원' in text,text[:300]
 assert '만원' not in text and '억원' not in text
 for line in text.splitlines():
  if '◈ 매출 분해:' in line and '=' in line:
   nums=[int(x.replace(',','')) for x in re.findall(r'([+-]?[\d,]+)원',line)]
   assert len(nums)==3 and nums[0]==nums[1]+nums[2],line
 result=page.evaluate('makeReport(context(),{products:false})');node=result['nodes'][0]
 for key in ['brand','mall']:
  assert abs(sum(x['diff'] for x in node[key]['rows'])-(rb-ra))<.01
 for selector in ['#report-txt','#report-html']:
  with page.expect_download() as dl:page.locator(selector).click()
  exported=Path(dl.value.path()).read_text('utf-8-sig');assert f'{fmt(ra)}원 → {fmt(rb)}원' in exported
 page.select_option('#report-format','detailed');assert f'{fmt(ra)}원 → {fmt(rb)}원' in page.locator('#report-text').input_value()
 page.select_option('#report-format','category');page.select_option('#report-mall',a[0]['mall']);scoped=page.evaluate('makeReport(context(),{mall:reportMall,products:false}).nodes[0]')
 assert abs(scoped['ra']-sum(r['rev'] for r in a if r['mall']==a[0]['mall']))<.01
 assert not errors and not page.locator('#error').inner_text(),errors
 browser.close()
print(f'PASS weekly overview/report reconciliation: {ra} -> {rb}; full won, decomposition display equality, brand/mall sums, filters and TXT/HTML')
