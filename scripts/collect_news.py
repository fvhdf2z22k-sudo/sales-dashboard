"""Collect Google News RSS candidates; no scraped full text or inferred sales claims."""
import argparse,datetime as dt,email.utils,html,json,re,urllib.parse,urllib.request,xml.etree.ElementTree as ET
from pathlib import Path
from difflib import SequenceMatcher
KST=dt.timezone(dt.timedelta(hours=9))
KEYWORDS=['침대','슈퍼싱글','시몬스','에이스침대']
TOPICS={'매출·실적':['매출','실적','영업이익','판매량','판매액','판매 비중'], '수요·트렌드':['수요','트렌드','선호','성장','증가','감소','분리 수면','트윈','1인 가구'], '가격·경쟁':['가격','인상','할인','가격대','원가'], '판매 채널':['온라인','백화점','홈쇼핑','이커머스','유통','채널','렌탈']}
CHECKS={'매출·실적':'브랜드별 매출·수량 증감과 비교하세요. 회사 전체 실적과 우리 채널 실적의 범위는 다릅니다.', '수요·트렌드':'크기·유형별 매출 비중과 판매수량 추이를 확인하세요.', '가격·경쟁':'평균판매단가와 판매수량을 함께 비교하세요. 단가 변화에는 상품 구성 효과도 포함됩니다.', '판매 채널':'채널·쇼핑몰별 매출과 비중 변화를 확인하세요.'}
def classify(title):
 if not any(k in title for k in KEYWORDS):return None
 if re.search(r'브랜드평판|기부|후원|협찬|수상|화재|사고|주가|목표주가|유통\s*(?:브리프|레이더|가|소식)|똑똑한유통',title):return None
 hits=[(topic,sum(term in title for term in terms)) for topic,terms in TOPICS.items()]
 topic,score=max(hits,key=lambda x:x[1])
 if not score:return None
 # Store openings, launches and celebrities need a concrete performance/demand signal.
 if re.search('오픈|개점|신제품|출시|팝업|모델 발탁|매장.*(?:열어|확대|공략|수요)',title) and not re.search('매출|판매량|실적|판매.*비중',title):return None
 return topic,score+(2 if re.search('매출|판매량|실적|수요',title) else 0)
def parse_feed(raw,now):
 out=[];today=now.astimezone(KST).date();start=today-dt.timedelta(days=29)
 for item in ET.fromstring(raw).findall('.//item'):
  source=item.findtext('source') or '매체 미표기';title=html.unescape(item.findtext('title') or '').strip()
  if title.endswith(' - '+source):title=title[:-len(source)-3]
  link=item.findtext('link') or ''
  if not link.startswith('https://'):continue
  try:published=email.utils.parsedate_to_datetime(item.findtext('pubDate') or '').astimezone(KST).date()
  except (ValueError,TypeError,AttributeError):continue
  if not start<=published<=today:continue
  if source.lower()=='indexbox':continue
  found=classify(title)
  if not found:continue
  topic,score=found
  out.append(dict(title=title,url=link,source=source,date=published.isoformat(),keywords=[k for k in KEYWORDS if k in title],topic=topic,score=score,review='제목 기준 후보',summary='Google 뉴스 제목에서 관련 주제를 감지했습니다. 본문과 수치는 원문에서 확인하세요.',evidence='본문·핵심 수치 미검증',insight=CHECKS[topic]))
 return out
def normalized(title):return re.sub(r'[^가-힣a-z0-9]','',title.lower())
def event_key(item):
 title=item['title']
 brand=next((b for b in ['에이스침대','시몬스','씰리침대','코웨이'] if b in title),'')
 event='블랙프라이데이' if re.search('블랙프라이데이|블프',title) else ''
 return (brand,event) if brand and event else None

def dedupe(items):
 out=[]
 for item in sorted(items,key=lambda r:(r.get('review')=='원문 확인',r.get('score',0),r['date']),reverse=True):
  key=normalized(item['title'])
  if any((event_key(item) is not None and event_key(item)==event_key(x)) or item['url']==x['url'] or key==normalized(x['title']) or SequenceMatcher(None,key,normalized(x['title'])).ratio()>=.8 for x in out):continue
  out.append(item)
 return out[:20]
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--output',default='data/category-news.json');args=parser.parse_args()
 now=dt.datetime.now(KST);path=Path(args.output);old=json.loads(path.read_text()) if path.exists() else {}
 errors=[];items=[];success=0
 for keyword in KEYWORDS:
  query=f'"{keyword}" (매출 OR 판매량 OR 수요 OR 트렌드 OR 가격 OR 온라인) when:30d'
  url='https://news.google.com/rss/search?'+urllib.parse.urlencode(dict(q=query,hl='ko',gl='KR',ceid='KR:ko'))
  try:
   req=urllib.request.Request(url,headers={'User-Agent':'SalesDashboard-News/1.0'})
   with urllib.request.urlopen(req,timeout=25) as response:raw=response.read(4*1024*1024)
   items+=parse_feed(raw,now);success+=1
  except Exception as e:errors.append(keyword+': '+type(e).__name__)
 today=now.date();start=today-dt.timedelta(days=29)
 retained=[x for x in old.get('articles',[]) if start.isoformat()<=x['date']<=today.isoformat() and (x.get('review')=='원문 확인' or (x.get('source','').lower()!='indexbox' and classify(x['title'])))]
 payload=dict(version=1,updatedAt=old.get('updatedAt'),attemptedAt=now.isoformat(),windowStart=start.isoformat(),windowEnd=today.isoformat(),status='ok' if success==4 else 'partial' if success else 'error',errors=errors,articles=dedupe(retained+items))
 if success:payload['updatedAt']=now.isoformat()
 path.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
 print(f'Feeds {success}/4; selected {len(payload["articles"])}; status {payload["status"]}')
if __name__=='__main__':main()
