from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
rows=[]
for ch in ['danawa','enuri']:
 for date,name,rev in [('2025-10-01','구스 이불',80),('2025-11-01','구스 이불',120),('2026-09-28','구스 이불',50),('2026-10-01','구스 이불',100),('2026-10-05','구스 이불',200),('2026-10-06','구스 반품',-10),('2026-11-01','구스 이불',300),('2026-11-02','냉감 패드',500),('2026-11-03','일반 침구',0)]:
  rows.append(dict(channel=ch,year=int(date[:4]),date=date,rev=rev,qty=1 if rev>=0 else -1,brand='브랜드',mall='몰',name=name,pid=name,mid='침구/커튼/카페트',sub='침구',det='이불/패드/커버',cat='12082802'))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode in ['index','editor']:
  page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def serve(r):
   path=r.request.url.split('http://dashboard.test/')[1].split('?')[0]
   if path=='data/public.json':r.fulfill(json={'version':30,'rows':rows,'audit':[],'internalSnapshots':[]})
   else:r.fulfill(path=str(ROOT/path))
  page.route('http://dashboard.test/**',serve);page.goto(f'http://dashboard.test/{mode}.html');page.wait_for_function('()=>publicReady')
  page.locator('[data-tab="season"]').click();page.select_option('#season-period-mode','compare');page.select_option('#season-choice','winter')
  for comparison in ['calendar','weekday']:
   page.select_option('#comparison',comparison)
   for channel in ['all','danawa','enuri']:
    page.select_option('#channel',channel)
    page.locator('#start').fill('2026-10-01');page.locator('#end').fill('2026-11-03');page.locator('#end').dispatch_event('change')
    assert page.locator('#season-daily').count()==0
    m=page.evaluate('seasonAnalysis(lastContext)')
    series=page.evaluate("Chart.getChart(document.getElementById('season-monthly')).data.datasets")
    assert [sum(v or 0 for v in ds['data']) for ds in series]==[m['ra'],m['rb']]
    t=page.evaluate('seasonPeriodComparisons(lastContext,seasonAnalysis(lastContext))')
    assert sum(w['current'] for w in t['weekly'])==m['rb']
    factor=2 if channel=='all' else 1
    # First partial Thu-Sun has no prior Thu-Sun coverage; next full week compares all seven previous days.
    assert t['weekly'][0]['previous'] is None
    assert t['weekly'][1]['previous']==150*factor and t['weekly'][1]['current']==190*factor
    assert abs(t['weekly'][1]['wow']-40/150*100)<1e-9
    assert t['weekly'][-1]['ps']=='2026-10-26' and t['weekly'][-1]['pe']=='2026-10-27'
    assert not page.locator('#error').inner_text() and not errors,errors
  page.close()
 b.close()
print('PASS season monthly YoY and weekly WoW, matched partial weeks, prior data outside selection, signed sales, channels, both comparison modes and viewer/editor')
