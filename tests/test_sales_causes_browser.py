from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
rows=[]
for year in [2025,2026]:
 for day in [5,12,19,26]:
  for mall in ['X','Y']:
   rev=(2000000 if day==26 else 200000) if mall=='X' and year==2025 else (300000 if day==26 else 100000) if mall=='X' else 100000 if year==2025 else 120000
   rows.append(dict(channel='danawa',year=year,date=f'{year}-01-{day:02}',rev=rev,qty=1,brand='A',mall=mall,name='상품 P',pid='P',mid='침실가구',sub='침대',det='싱글'))
 rows.append(dict(channel='enuri',year=year,date=f'{year}-01-01',rev=200000,qty=1,brand='B',mall='X',name='상품 B',pid='B',cat='12021101'))
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode in ['index','editor']:
  page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def serve(r):
   path=r.request.url.split('http://dashboard.test/')[1].split('?')[0]
   if path=='data/public.json':r.fulfill(json={'version':30,'rows':rows,'audit':[],'internalSnapshots':[]})
   else:r.fulfill(path=str(ROOT/path))
  page.route('http://dashboard.test/**',serve);page.goto(f'http://dashboard.test/{mode}.html');page.wait_for_function('()=>publicReady')
  page.select_option('#comparison','calendar');page.locator('#start').fill('2026-01-01');page.locator('#end').fill('2026-02-01');page.locator('#end').dispatch_event('change')
  before=page.evaluate('[data.length,sum(data),lastContext.ra,lastContext.rb]')
  page.locator('[data-tab="causes"]').click();assert page.locator('#cause-brand').input_value()=='A'
  assert '특정 판매처 감소 집중' in page.locator('#view').inner_text()
  assert '전년 제외 2,000,000원 / 대응 당년 제외 300,000원' in page.locator('#view').inner_text()
  assert '비대칭 민감도' in page.locator('#view').inner_text()
  page.select_option('#cause-export','price');prices=page.evaluate('exportRows.map(r=>({label:r[exportHeaders.indexOf("가격대")],a:r[exportHeaders.indexOf("전년매출")],b:r[exportHeaders.indexOf("당년매출")]}))')
  assert sum(x['a'] for x in prices)==3000000 and sum(x['b'] for x in prices)==1080000
  assert any('30만원' in x['label'] and '50만원' in x['label'] and x['a']==3000000 for x in prices),prices
  page.select_option('#cause-export','events');assert len(page.evaluate('exportRows'))==1
  with page.expect_download() as dl:page.locator('#csv').click()
  assert '2025-01-26' in Path(dl.value.path()).read_text('utf-8-sig')
  page.select_option('#cause-exclude','0');assert '실제 선택 0건' in page.locator('#view').inner_text()
  assert page.evaluate('[data.length,sum(data),lastContext.ra,lastContext.rb]')==before
  page.select_option('#cause-brand','B');assert page.locator('#cause-product').input_value()
  page.select_option('#cause-direction','up');page.select_option('#cause-export','brands');assert len(page.evaluate('exportRows'))==2
  page.locator('#start').fill('2026-02-01');page.locator('#end').fill('2026-02-01');page.locator('#end').dispatch_event('change')
  assert page.locator('#cause-brand option').count()==0 and '선택 조건의 상품이 없습니다' in page.locator('#view').inner_text()
  page.locator('[data-tab="overview"]').click();assert page.locator('#overview-monthly').count()==1
  assert not errors and not page.locator('#error').inner_text(),errors
  page.close()
 browser.close()
print('PASS viewer/editor hierarchy, same-channel outlets, realistic price bands and totals, scenario removals/zero switch, CSV, selection, empty periods and immutable sales')
