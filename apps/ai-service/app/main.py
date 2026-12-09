from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Literal
from datetime import datetime
import math
import re

app=FastAPI(title='Nexus Find AI Service',docs_url='/docs')

class Dimension(BaseModel):
    id:str; label:str; weight:int; score:int; contribution:float; evidence:list[str]
class Penalty(BaseModel):
    code:str; reason:str; points:int
class MatchResponse(BaseModel):
    candidateId:str; overallScore:int; confidence:Literal['high','medium','low']; providerMode:Literal['local_dev_fallback','vision_api','embedding_api']; dimensions:list[Dimension]; penalties:list[Penalty]; capped:bool

@app.get('/health')
def health(): return {'status':'ok','providerMode':'local_dev_fallback'}

@app.post('/v1/match',response_model=MatchResponse)
def match(payload:dict):
    lost=payload.get('lost',{}); found=payload.get('found',{})
    if not isinstance(lost,dict) or not isinstance(found,dict):
        raise HTTPException(status_code=400, detail='lost and found must be objects')

    def words(value:object)->set[str]:
        return set(re.findall(r'[a-z0-9]+',str(value).lower()))

    def distance_score(a:object,b:object)->tuple[int,str]:
        try:
            al=a.get('coordinates') if isinstance(a,dict) else None
            bl=b.get('coordinates') if isinstance(b,dict) else None
            if not isinstance(al,list) or not isinstance(bl,list) or len(al)!=2 or len(bl)!=2:
                return 0,'Coordinates missing'
            lng1,lat1=float(al[0]),float(al[1]); lng2,lat2=float(bl[0]),float(bl[1])
            if not all(-180<=lng<=180 for lng in (lng1,lng2)) or not all(-90<=lat<=90 for lat in (lat1,lat2)):
                return 0,'Invalid coordinates rejected'
            lat1r,lat2r=math.radians(lat1),math.radians(lat2); dlat=math.radians(lat2-lat1); dlng=math.radians(lng2-lng1)
            h=math.sin(dlat/2)**2+math.cos(lat1r)*math.cos(lat2r)*math.sin(dlng/2)**2
            km=6371*2*math.asin(min(1,math.sqrt(h)))
            return max(0,min(100,round(100*(1-km/25)))),f'{km:.1f} km apart'
        except (TypeError,ValueError,OverflowError):
            return 0,'Invalid coordinates rejected'

    def time_score(a:object,b:object)->tuple[int,str]:
        try:
            at=datetime.fromisoformat(str(a).replace('Z','+00:00')); bt=datetime.fromisoformat(str(b).replace('Z','+00:00'))
            hours=abs((bt-at).total_seconds())/3600
            if hours<0 or hours>8760: return 0,'Invalid or implausible time difference'
            return max(0,min(100,round(100*(1-hours/48)))),f'{hours:.1f} hours apart'
        except (TypeError,ValueError):
            return 0,'Report time missing or invalid'

    lw=words(f"{lost.get('title','')} {lost.get('description','')}")
    fw=words(f"{found.get('title','')} {found.get('description','')}")
    overlap=len(lw & fw); union=len(lw | fw)
    semantic=round(100*len(lw & fw)/union) if union else 0
    visual=max(0,min(100,round(semantic*.75+overlap*3)))
    cat_lost=str(lost.get('category','')).strip().lower(); cat_found=str(found.get('category','')).strip().lower()
    cat_score=100 if cat_lost and cat_lost==cat_found else (0 if cat_lost and cat_found else 20)
    location,evidence_location=distance_score(lost.get('location'),found.get('location'))
    time_value,evidence_time=time_score(lost.get('eventAt'),found.get('eventAt'))

    lost_attrs=lw & {'silver','black','apple','macbook','iphone','phone','laptop','sleeve','blue','gold','red','white'}
    found_attrs=fw & {'silver','black','apple','macbook','iphone','phone','laptop','sleeve','blue','gold','red','white'}
    attribute_score=round(100*len(lost_attrs & found_attrs)/max(1,len(lost_attrs | found_attrs)))
    brand_terms={'apple','macbook','iphone','sony','samsung','dell','hp','lenovo'}
    brand_score=100 if (lw & fw & brand_terms) else (35 if lost_attrs and found_attrs else 0)

    penalties=[]
    if cat_lost and cat_found and cat_lost!=cat_found:
        penalties.append(Penalty(code='category_mismatch',reason='Lost and found categories contradict',points=20))
    contrasting={'silver','black','blue','gold','red','white'}
    lost_colors=lost_attrs & contrasting; found_colors=found_attrs & contrasting
    if lost_colors and found_colors and lost_colors.isdisjoint(found_colors):
        penalties.append(Penalty(code='color_contradiction',reason='Protected color attributes contradict',points=15))

    dims=[
      Dimension(id='visual',label='Visual similarity',weight=25,score=visual,contribution=round(visual*.25,2),evidence=['Deterministic text/image-feature fallback', 'No live vision key configured'] if lost_attrs or found_attrs else ['Insufficient image evidence']),
      Dimension(id='semantic',label='Semantic description',weight=20,score=semantic,contribution=round(semantic*.20,2),evidence=[f'{overlap} normalized terms overlap'] if overlap else ['No meaningful text overlap']),
      Dimension(id='location',label='Location proximity',weight=15,score=location,contribution=round(location*.15,2),evidence=[evidence_location]),
      Dimension(id='category',label='Category',weight=10,score=cat_score,contribution=round(cat_score*.10,2),evidence=['Exact category match' if cat_score==100 else 'Category missing or mismatch']),
      Dimension(id='attributes',label='Attributes',weight=10,score=attribute_score,contribution=round(attribute_score*.10,2),evidence=['Shared protected attributes' if attribute_score else 'No shared attributes']),
      Dimension(id='time',label='Time',weight=10,score=time_value,contribution=round(time_value*.10,2),evidence=[evidence_time]),
      Dimension(id='brand',label='Brand / model',weight=10,score=brand_score,contribution=round(brand_score*.10,2),evidence=['Shared brand/model terms' if brand_score==100 else 'Brand/model evidence missing'])]
    total=sum(d.contribution for d in dims)-sum(p.points for p in penalties)
    score=max(0,min(100,round(total)))
    if penalties:
        score=min(score,40)
    return MatchResponse(candidateId=str(found.get('id','candidate-found')),overallScore=score,confidence='high' if score>=80 else 'medium' if score>=55 else 'low',providerMode='local_dev_fallback',dimensions=dims,penalties=penalties,capped=bool(penalties))
