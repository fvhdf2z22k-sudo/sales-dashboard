import datetime as dt,importlib.util,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('collector',ROOT/'scripts/collect_news.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
now=dt.datetime(2026,11,30,12,tzinfo=mod.KST)
def item(title,date='Mon, 30 Nov 2026 00:00:00 GMT',url='https://news.google.com/a'):
 return f'<item><title>{title} - 매체</title><source>매체</source><link>{url}</link><pubDate>{date}</pubDate></item>'
xml='<rss><channel>'+item('에이스침대 매출 감소')+item('에이스침대 매장 오픈')+item('침대 브랜드평판 1위')+item('침대 판매량 증가','Thu, 01 Oct 2026 00:00:00 GMT')+item('침대 수요 증가','Tue, 01 Dec 2026 00:00:00 GMT')+'</channel></rss>'
articles=mod.parse_feed(xml.encode(),now);assert len(articles)==1 and articles[0]['review']=='제목 기준 후보'
assert len(mod.dedupe(articles+articles))==1
assert mod.classify('침대 영업이익 감소')[0]=='매출·실적'
assert mod.classify('침대 협찬 기부 행사') is None
assert mod.classify('침대 신제품 출시')[0]=='신상품·출시'
assert mod.classify('시몬스 신상품 매트리스 출시')[0]=='신상품·출시'
assert mod.classify('에이스침대 신학기 행사 프로모션')[0]=='행사·프로모션'
assert mod.classify('슈퍼싱글 기획전 타임딜')[0]=='행사·프로모션'
assert mod.classify('침대 신제품 출시 후 매출 증가')[0]=='매출·실적'
assert mod.classify('스마트폰 신제품 출시') is None
assert mod.classify('책상만 바꾸려다 침대까지…가구업계, 겨울방학 앞두고 학생방 경쟁') is not None
assert mod.parse_feed(('<rss><channel>'+item('침대 신제품 출시')+item('시몬스 프로모션 행사',url='https://news.google.com/b')+'</channel></rss>').encode(),now)[1]['topic']=='행사·프로모션'
assert mod.classify('시몬스 매장 열어 혼수 수요 공략') is None
assert mod.classify('[유통 브리프] 시몬스 온라인 행사') is None
assert mod.classify('시몬스 신규점 오픈 수요 공략') is None
assert len(mod.dedupe([dict(title='씰리침대 블프 온라인 할인',url='https://a',date='2026-11-29'),dict(title='씰리침대 블랙프라이데이 특가',url='https://b',date='2026-11-29')]))==1
payload=json.loads((ROOT/'data/category-news.json').read_text())
for x in payload['articles']:assert x['review'] in ['원문 확인','제목 기준 후보'] and x['url'].startswith('https://')
payload['articles']=[x for x in payload['articles'] if x['review']=='원문 확인']
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mode in ['index','editor']:
  page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def serve(r):
   path=r.request.url.split('http://dashboard.test/')[1].split('?')[0]
   if path=='data/public.json':r.fulfill(json={'version':30,'rows':[],'audit':[],'internalSnapshots':[]})
   elif path=='data/category-news.json':r.fulfill(json=payload)
   else:r.fulfill(path=str(ROOT/path))
  page.route('http://dashboard.test/**',serve);page.goto(f'http://dashboard.test/{mode}.html');page.wait_for_function('()=>publicReady')
  page.locator('[data-tab="news"]').click();page.wait_for_selector('#news-keyword')
  assert '에이스침대' in page.locator('#view').inner_text()
  page.select_option('#news-review','제목 기준 후보');assert '선택한 조건의 기사가 없습니다' in page.locator('#view').inner_text()
  page.select_option('#news-review','all')
  page.select_option('#news-topic','행사·프로모션')
  assert '학생방 경쟁' in page.locator('#view').inner_text() and '11월 30일' in page.locator('#view').inner_text()
  page.select_option('#news-topic','신상품·출시');assert '선택한 조건의 기사가 없습니다' in page.locator('#view').inner_text()
  page.select_option('#news-topic','all');page.select_option('#news-keyword','슈퍼싱글');assert page.evaluate('exportRows.length')==0
  page.select_option('#news-keyword','에이스침대');assert page.evaluate('exportRows.length')>=1
  with page.expect_download() as dl:page.locator('#csv').click()
  assert '아시아타임즈' in Path(dl.value.path()).read_text('utf-8-sig')
  page.locator('#news-refresh').click();page.wait_for_selector('#news-keyword')
  page.locator('[data-tab="overview"]').click();page.locator('[data-tab="news"]').click();page.wait_for_selector('#news-keyword')
  assert not errors and not page.locator('#error').inner_text(),errors
  page.close()
 b.close()
print('PASS news relevance/date filtering, duplicate suppression, reviewed sources, viewer/editor without sales, filters, refresh, tab return and CSV')
