from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
rows=[]
for year in [2025,2026]:
 for day,rev in [(26,100),(27,0),(29,200)]:
  rows.append(dict(channel='danawa',year=year,date=f'{year}-11-{day:02}',rev=rev,qty=1,brand='브랜드',mall='몰',name='침대',pid='a',mid='침실가구',sub='침대',det='싱글'))
 rows.append(dict(channel='danawa',year=year,date=f'{year}-11-28',rev=50,qty=1,brand='침구브랜드',mall='몰',name='이불',pid='b',mid='침구/커튼/카페트',sub='침구',det='이불'))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode in ['index','editor']:
  page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def serve(r):
   path=r.request.url.split('http://dashboard.test/')[1].split('?')[0]
   if path=='data/public.json':r.fulfill(json={'version':30,'rows':rows,'audit':[],'internalSnapshots':[]})
   else:r.fulfill(path=str(ROOT/path))
  page.route('http://dashboard.test/**',serve);page.goto(f'http://dashboard.test/{mode}.html');page.wait_for_function('()=>publicReady')
  page.select_option('#channel','danawa');page.select_option('#comparison','calendar');page.select_option('#section','침실가구')
  page.locator('#start').fill('2026-11-26');page.locator('#end').fill('2026-11-29');page.locator('#end').dispatch_event('change')
  text=page.locator('#zero-sales-days').inner_text();assert '해킹 공격' in text and '원본 행 합계 0원' in text and '선택 조건의 원본 행 없음' in text
  entries=page.evaluate('zeroSalesDays(context())');assert len(entries)==4
  assert all(x['rev']==0 for x in entries);assert {x['date'] for x in entries}=={'2025-11-27','2025-11-28','2026-11-27','2026-11-28'}
  assert page.evaluate('[lastContext.ra,lastContext.rb,data.length]')==[300,300,8]
  assert page.evaluate("Chart.getChart(document.getElementById('overview-monthly')).data.datasets[1].data")==[300]
  assert page.evaluate("Chart.getChart(document.getElementById('overview-monthly')).config.data.datasets[1].pointRadius({raw:0})")==5
  outside=page.evaluate("zeroSalesDays({...context(),s:'2026-11-30',e:'2026-11-30',b:[]})")
  assert any(x['date']=='2026-11-30' and '보유 기간 밖' in x['status'] for x in outside)
  page.locator('[data-tab="malls"]').click();page.select_option('#mall-select','몰');assert page.locator('#zero-sales-days').count()==1
  assert not page.locator('#error').inner_text() and not errors,errors
  page.close()
 b.close()
print('PASS actual-zero vs absent vs outside coverage, both years, channel/category/mall scope, incident note, zero graph points and unchanged rows/totals in viewer/editor')
