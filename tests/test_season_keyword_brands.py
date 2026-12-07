"""Keyword drill-down: independent yearly TOP5 and full-keyword revenue shares."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
rows=[]
for year,values in [(2025,[60,50,40,30,20,10]),(2026,[10,20,30,40,50,60])]:
 for i,value in enumerate(values):
  rows.append(dict(channel='danawa',year=year,date=f'{year}-10-01',rev=value,qty=1,brand=f'브랜드{i+1}',mall='테스트몰',name='구스 겨울 이불',pid=str(i+1),mid='침구/커튼/카페트',sub='침구',det='이불'))
for year,value in [(2025,90),(2026,210)]:
 rows.append(dict(channel='danawa',year=year,date=f'{year}-10-01',rev=value,qty=1,brand='다른 키워드',mall='테스트몰',name='극세사 이불',pid='other',mid='침구/커튼/카페트',sub='침구',det='이불'))
for year,value in [(2025,120),(2026,180)]:
 rows.append(dict(channel='danawa',year=year,date=f'{year}-10-01',rev=value,qty=1,brand='일반 침구',mall='테스트몰',name='일반 이불',pid='plain',mid='침구/커튼/카페트',sub='침구',det='이불'))
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def serve(route):
  path=route.request.url.split('http://dashboard.test/')[1].split('?')[0]
  if path=='data/public.json':route.fulfill(json={'version':30,'rows':rows,'audit':[],'internalSnapshots':[]})
  else:route.fulfill(path=str(ROOT/path))
 page.route('http://dashboard.test/**',serve);page.goto('http://dashboard.test/index.html');page.wait_for_function('()=>publicReady')
 page.evaluate('''()=>{seasonSelection='winter';season({a:data.filter(r=>r.year===2025),b:data.filter(r=>r.year===2026),p:2025,y:2026,s:'2026-10-01',e:'2026-10-01',ps:'2025-10-01',pe:'2025-10-01',label:'테스트'});}''')
 button=page.locator('[data-keyword="구스"]')
 keyword_row=button.locator('xpath=ancestor::tr[1]');cells=keyword_row.locator('td')
 assert cells.count()==9
 assert cells.nth(2).inner_text()=='50.0%' # 210 / 420 including nonseason bedding
 assert cells.nth(4).inner_text()=='35.0%' # 210 / 600 including nonseason bedding
 assert cells.nth(6).inner_text()=='0.0%'
 assert page.locator('[data-keyword="극세사"]').locator('xpath=ancestor::tr[1]').locator('td').nth(6).inner_text()=='+133.3%'
 assert 'YoY 증감률' in keyword_row.locator('xpath=ancestor::table[1]').inner_text()
 assert '2025년 침구 거래액 대비 비중' in keyword_row.locator('xpath=ancestor::table[1]').inner_text()
 button.click();detail=page.locator('.season-keyword-detail');assert detail.count()==1
 assert detail.locator('td').first.get_attribute('colspan')=='9'
 tables=detail.locator('table');assert tables.count()==2
 for table,brand in [(tables.nth(0),'브랜드1'),(tables.nth(1),'브랜드6')]:
  assert table.locator('tbody tr').count()==5
  assert brand in table.locator('tbody tr').first.inner_text()
  assert '28.6%' in table.locator('tbody tr').first.inner_text() # 60 / 210, not 60 / top5 total 200
 assert button.get_attribute('aria-expanded')=='true'
 button.click();assert detail.count()==0
 page.locator('[data-keyword="겨울"]').click();assert detail.count()==1
 page.locator('[data-keyword="냉감"]').click();assert detail.count()==1;assert detail.locator('table').count()==0;assert '선택한 조건의 데이터가 없습니다' in detail.inner_text()
 # Negative adjustment remains in denominator; nonpositive totals have no percentage.
 result=page.evaluate('''()=>{const base={name:'구스',brand:'브랜드',rev:60};return {negative:seasonKeywordBrands([base,{...base,brand:'조정',rev:-10}],[],'구스',2025,2026),zero:seasonKeywordBrands([base,{...base,rev:-60}],[],'구스',2025,2026),escaped:seasonKeywordBrands([{...base,brand:'<img src=x>'}],[],'구스',2025,2026)};}''')
 assert '120.0%' in result['negative'];assert '<img src=x>' not in result['escaped'];assert '&lt;img' in result['escaped'];assert '—' in result['zero']
 for multiplier,expected in [(0.5,'-50.0%'),(0,'-100.0%')]:
  page.evaluate("""m=>{season({a:data.filter(r=>r.year===2025),b:data.filter(r=>r.year===2026).map(r=>({...r,rev:r.rev*m})),p:2025,y:2026,s:'2026-10-01',e:'2026-10-01',ps:'2025-10-01',pe:'2025-10-01',label:'테스트'});}""",multiplier)
  assert page.locator('[data-keyword="구스"]').locator('xpath=ancestor::tr[1]').locator('td').nth(6).inner_text()==expected
 page.evaluate('''()=>{data=[];season({a:[],b:[],p:2025,y:2026,s:'2026-10-01',e:'2026-10-01',ps:'2025-10-01',pe:'2025-10-01',label:'테스트'});}''')
 empty=page.locator('[data-keyword="구스"]').locator('xpath=ancestor::tr[1]').locator('td')
 assert empty.nth(2).inner_text()=='—' and empty.nth(4).inner_text()=='—'
 assert empty.nth(6).inner_text()=='비교 기준 없음'
 assert not errors,errors;browser.close()
print('PASS independent yearly TOP5, full-keyword denominator, open/close/switch, empty keyword, adjustments and escaping')
