from pathlib import Path
import csv,io
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
rows=[]
items=[('침실가구','침대','슈퍼싱글(SS)','12021105'),('침실가구','침대','돌/흙침대','12021131'),('침실가구','매트리스','스프링','12020406'),('침구/커튼/카페트','침구','베개','12082808')]
for year in [2025,2026]:
 for i,(mid,sub,det,cat) in enumerate(items):
  for ch in ['danawa','enuri']:
   rows.append(dict(channel=ch,year=year,date=f'{year}-01-02',rev=100*(i+1),qty=1,brand='브랜드',mall='몰',name='상품',pid=str(i),mid=mid,sub=sub,det=det,cat=cat))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode in ['index','editor']:
  page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def serve(r):
   path=r.request.url.split('http://dashboard.test/')[1].split('?')[0]
   if path=='data/public.json':r.fulfill(json={'version':30,'rows':rows,'audit':[],'internalSnapshots':[]})
   else:r.fulfill(path=str(ROOT/path))
  page.route('http://dashboard.test/**',serve);page.goto(f'http://dashboard.test/{mode}.html');page.wait_for_function('()=>publicReady');page.select_option('#comparison','calendar')
  assert page.locator('#section').locator('xpath=..').inner_text().startswith('중분류')
  assert page.locator('#subcategory').locator('xpath=..').inner_text().startswith('소분류')
  page.locator('#start').fill('2026-01-02');page.locator('#end').fill('2026-01-02');page.locator('#end').dispatch_event('change')
  original=page.evaluate('[data.length,sum(data),lastContext.ra,lastContext.rb]')
  assert '돌/흙침대' in page.locator('#weekly-category-key option:checked').inner_text()
  assert page.evaluate("Chart.getChart(document.getElementById('category-weekly')).data.datasets.map(s=>s.data.reduce((a,b)=>a+b,0))")==[400,400]
  for weekly_level in ['mid','sub','det']:
   page.select_option('#weekly-category-level',weekly_level)
   options=page.locator('#weekly-category-key option').evaluate_all('(els)=>els.map(e=>e.value)')
   for key in options:
    page.select_option('#weekly-category-key',key)
    actual=page.evaluate("Chart.getChart(document.getElementById('category-weekly')).data.datasets.map(s=>s.data.reduce((a,b)=>a+b,0))")
    expected=page.evaluate("[lastContext.a,lastContext.b].map(rs=>sum(rs.filter(r=>JSON.stringify(SalesHierarchy.path(r).slice(0,SalesHierarchy.levels[weeklyCategoryLevel].columns.length))===weeklyCategoryKey)))")
    assert actual==expected
  assert page.evaluate('[data.length,sum(data),lastContext.ra,lastContext.rb]')==original

  for level,count,names in [('mid',2,['중분류']),('sub',3,['중분류','소분류']),('det',4,['중분류','소분류','세분류'])]:
   page.locator(f'[data-overview-level="{level}"]').click()
   assert page.locator('#overview-category-table tbody tr').count()==count
   assert page.locator('#overview-category-table th').all_inner_texts()[:len(names)]==names
   datasets=page.evaluate("Chart.getChart(document.getElementById('cats')).data.datasets.map(s=>s.data.reduce((a,b)=>a+b,0))")
   assert datasets==[2000,2000]
   assert page.evaluate("Chart.getChart(document.getElementById('cats')).options.indexAxis")=='y'
   assert page.evaluate('[data.length,sum(data),lastContext.ra,lastContext.rb]')==original
   with page.expect_download() as dl:page.locator('#csv').click()
   records=list(csv.reader(io.StringIO(Path(dl.value.path()).read_text('utf-8-sig'))));assert records[0][:len(names)]==names
  assert '돌/흙침대' in page.locator('#overview-category-table').inner_text() and '돌/침대.소파' not in page.locator('#overview-category-table').inner_text()
  page.select_option('#section','침실가구');page.select_option('#subcategory',label='침대');assert page.locator('#overview-category-table tbody tr').count()==2
  assert page.evaluate("Chart.getChart(document.getElementById('cats')).data.datasets.map(s=>s.data.reduce((a,b)=>a+b,0))")==[600,600]
  page.select_option('#detailcategory',label='돌/흙침대')
  assert page.evaluate('[lastContext.ra,lastContext.rb]')==[400,400]
  assert page.evaluate("lastContext.base.every(r=>SalesHierarchy.path(r)[2]==='돌/흙침대')")
  for target in ['products','malls','report','overview']:
   page.locator(f'[data-tab="{target}"]').click()
   assert page.evaluate('[lastContext.ra,lastContext.rb]')==[400,400]
   assert not page.locator('#error').inner_text()
  page.select_option('#subcategory',label='매트리스')
  assert page.locator('#detailcategory').input_value()=='all'
  assert page.locator('#detailcategory option').all_inner_texts()==['전체 세분류','스프링']
  page.select_option('#detailcategory',label='스프링')
  assert page.evaluate('[lastContext.ra,lastContext.rb]')==[600,600]
  page.select_option('#detailcategory','all')
  assert page.locator('#overview-monthly').count()==1 and not page.locator('#error').inner_text() and not errors,errors
  page.close()
 b.close()
print('PASS viewer/editor hierarchy tabs, correct parent labels, all-level totals/CSV, normalized rock beds, channel combined totals, filters and unchanged data/monthly chart')
