from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
rows=[]
for year in [2025,2026]:
 for i,(brand,g) in enumerate([('템퍼','모델'),('','[본사정품]-템퍼-에르고-플러스-베개-M')]):
  rows.append(dict(channel='enuri',year=year,date=f'{year}-11-'+('02' if year==2025 else '01'),rev=100,qty=1,brand=brand,merchantName=g,name='모델명',pid=str(i),mall='몰',cat='12082808'))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode in ['index','editor']:
  page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def serve(r):
   path=r.request.url.split('http://dashboard.test/')[1].split('?')[0]
   if path=='data/public.json':r.fulfill(json={'version':30,'rows':rows,'audit':[],'internalSnapshots':[]})
   else:r.fulfill(path=str(ROOT/path))
  page.route('http://dashboard.test/**',serve);page.goto(f'http://dashboard.test/{mode}.html');page.wait_for_function('()=>publicReady')
  assert page.evaluate('data.every(r=>r.brand==="템퍼")')
  page.locator('[data-tab="products"]').click();assert page.locator('#product-brand-table tbody tr').count()==1
  assert page.evaluate('sum(data)')==400
  page.locator('[data-tab="quality"]').click();assert '쇼핑몰 상품명 일치' in page.locator('#view').inner_text()
  result=page.evaluate('''async()=>{
   const html='<table><tr>'+['체결일','주문액','주문수량','카테고리','제조사','상품명','쇼핑몰 상품명'].map(x=>'<th>'+x+'</th>').join('')+'</tr><tr>'+['2026-11-03','300','1','12082808','','상품명에는 없음','[본사정품]-템퍼-베개'].map(x=>'<td>'+x+'</td>').join('')+'</tr></table>';
   const parsed=await parseFile(new File([html],'enuri.xls',{type:'text/html'}));
   const merged=planSalesUpload(data,[parsed]).rows;
   const added=merged.find(r=>r.date==='2026-11-03');
   return [added.brand,added.merchantName,added.manufacturerOriginal,added.manufacturerBasis,sum(merged)];
  }''')
  assert result==['템퍼','[본사정품]-템퍼-베개','','쇼핑몰 상품명 일치',700],result
  assert not errors and not page.locator('#error').inner_text(),errors
  page.close()
 b.close()
print('PASS viewer/editor load, brand totals, audit provenance, real XLS headers G/J preservation and accumulation dictionary')
