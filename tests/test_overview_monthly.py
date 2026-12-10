from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
rows=[]
for year in [2025,2026]:
 for month,day,rev in [(1,1,100),(1,15,40),(1,31,-10),(2,1,70),(2,15,30),(2,28,20),(3,1,0),(3,31,10)]:
  for channel in ['danawa','enuri']:
   rows.append(dict(channel=channel,year=year,date=f'{year}-{month:02}-{day:02}',rev=rev*(1 if year==2025 else 2),qty=1,brand='브랜드',mall='몰',name='침대',pid=str(month),mid='침실가구',sub='침대',det='싱글',cat='12021101'))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode in ['index','editor']:
  page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def serve(r):
   path=r.request.url.split('http://dashboard.test/')[1].split('?')[0]
   if path=='data/public.json':r.fulfill(json={'version':30,'rows':rows,'audit':[],'internalSnapshots':[]})
   else:r.fulfill(path=str(ROOT/path))
  page.route('http://dashboard.test/**',serve);page.goto(f'http://dashboard.test/{mode}.html');page.wait_for_function('()=>publicReady')
  page.select_option('#comparison','calendar')
  for start,end in [('2026-01-01','2026-03-31'),('2026-01-15','2026-02-15')]:
   page.locator('#start').fill(start);page.locator('#end').fill(end);page.locator('#end').dispatch_event('change')
   for channel in ['all','danawa','enuri']:
    page.select_option('#channel',channel)
    # Channel changes reset the range, so restore this test's period.
    page.locator('#start').fill(start);page.locator('#end').fill(end);page.locator('#end').dispatch_event('change')
    chart=page.evaluate("Chart.getChart(document.getElementById('overview-monthly')).data")
    assert chart['labels']==(['1월','2월','3월'] if end.endswith('03-31') else ['1월','2월'])
    totals=[sum(v or 0 for v in s['data']) for s in chart['datasets']]
    assert totals==page.evaluate('[lastContext.ra,lastContext.rb]')
    weekly=page.evaluate("Chart.getChart(document.getElementById('overview-weekly')).data")
    assert [sum(ds['data']) for ds in weekly['datasets']]==totals
    assert '0원 날짜 · 집계 상태' not in page.locator('#view').inner_text()
    assert page.evaluate("overviewWeeklySales(lastContext).weeks.every(w=>w.s>=lastContext.s&&w.e<=lastContext.e)")
    assert '월별 매출' in page.locator('#view').inner_text() and page.locator('#daily').count()==0
  page.select_option('#comparison','weekday')
  assert page.evaluate("Chart.getChart(document.getElementById('overview-monthly')).data.datasets.map(s=>s.data.reduce((a,v)=>a+(v||0),0))")==page.evaluate('[lastContext.ra,lastContext.rb]')
  assert page.evaluate("Chart.getChart(document.getElementById('overview-weekly')).data.datasets.map(s=>s.data.reduce((a,v)=>a+v,0))")==page.evaluate('[lastContext.ra,lastContext.rb]')
  weeklyBoundary=page.evaluate("""()=>overviewWeeklySales({p:2025,y:2026,ps:'2024-12-31',pe:'2025-01-08',s:'2026-01-01',e:'2026-01-09',a:[{date:'2024-12-31',rev:5},{date:'2025-01-04',rev:-2}],b:[{date:'2026-01-01',rev:20},{date:'2026-01-05',rev:30}]})""")
  assert weeklyBoundary['labels']==['01-01 ~ 01-04','01-05 ~ 01-09']
  assert weeklyBoundary['sets'][0]['data']==[5,-2] and weeklyBoundary['sets'][1]['data']==[20,30]
  boundary=page.evaluate("""()=>overviewMonthlySales({p:2025,y:2026,ps:'2024-12-31',pe:'2025-01-02',s:'2026-01-01',e:'2026-01-03',a:[{date:'2024-12-31',rev:5},{date:'2025-01-01',rev:10}],b:[{date:'2026-01-01',rev:20}]})""")
  assert boundary['labels']==['이전해 12월','1월']
  assert boundary['sets'][0]['data']==[5,10] and boundary['sets'][1]['data']==[None,20]
  assert not errors and not page.locator('#error').inner_text(),errors
  page.close()
 b.close()
print('PASS weekly and monthly charts, removed overview zero-status panel, partial Monday-Sunday weeks, actual calendar months, signed sales, partial months, both comparison modes/channels, KPI reconciliation and year boundary in viewer/editor')
