from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
rows=[]
for year in [2025,2026]:
 for date,rev in [('01-05',100000),('01-12',100000),('01-19',100000),('01-26',2000000),('01-06',50000),('01-07',50000),('01-08',50000),('01-09',50000)]:
  for channel in ['danawa','enuri']:
   rows.append(dict(channel=channel,year=year,date=f'{year}-{date}',rev=rev if channel=='danawa' else 10000,qty=1,brand='브랜드A',mall='몰A',name='테스트 침대',pid='p',mid='침실가구',sub='침대',det='싱글(S)',cat='12021101'))
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode in ['index','editor']:
  page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def serve(route):
   path=route.request.url.split('http://dashboard.test/')[1].split('?')[0]
   if path=='data/public.json':route.fulfill(json={'version':30,'rows':rows,'audit':[],'internalSnapshots':[]})
   else:route.fulfill(path=str(ROOT/path))
  page.route('http://dashboard.test/**',serve);page.goto(f'http://dashboard.test/{mode}.html');page.wait_for_function('()=>publicReady')
  page.select_option('#comparison','calendar');page.locator('#start').fill('2026-01-01');page.locator('#end').fill('2026-02-01');page.locator('#end').dispatch_event('change')
  page.locator('[data-tab="patterns"]').click()
  assert page.locator('#weekday-chart').count()==1
  expected=sum(r['rev'] for r in rows if r['year']==2026)
  assert page.evaluate('weekdayMallModel(lastContext.b,lastContext.s,lastContext.e).rev')==expected
  assert page.locator('[data-pattern]').count()==1
  assert page.evaluate('exportRows[0][6]')==2000000
  with page.expect_download() as dl:page.locator('#csv').click()
  assert '2026-01-26' in Path(dl.value.path()).read_text('utf-8-sig')
  page.locator('[data-pattern]').click();assert '주요 상품 TOP20' in page.locator('#view').inner_text()
  assert '테스트 침대' in page.locator('#view').inner_text()
  page.locator('#pattern-date').fill('2026-01-26');page.locator('#pattern-date').dispatch_event('change')
  assert '2026-01-26 · 쇼핑몰 매출순' in page.locator('#view').inner_text()
  page.select_option('#pattern-min','10000000');assert page.evaluate('exportRows.length')==0
  page.locator('#pattern-reset').click();assert page.locator('#pattern-date').input_value()==''
  page.select_option('#channel','enuri');assert page.evaluate('exportRows.length')==0
  page.locator('[data-tab="overview"]').click();assert page.locator('#overview-monthly').count()==1
  assert not errors and not page.locator('#error').inner_text(),errors
  page.close()
 browser.close()
print('PASS viewer/editor weekday tab, amounts, channel/filter thresholds, date ranking, drilldown, CSV and overview regression')
