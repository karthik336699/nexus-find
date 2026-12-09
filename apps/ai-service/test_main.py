from fastapi.testclient import TestClient
from app.main import app
client=TestClient(app)
def test_health_fallback():
 r=client.get('/health'); assert r.status_code==200; assert r.json()['providerMode']=='local_dev_fallback'
def test_match_shape_and_cap():
 r=client.post('/v1/match',json={'lost':{'category':'Laptop','id':'lost-1'},'found':{'category':'Laptop','id':'found-1'}})
 assert r.status_code==200
 body=r.json(); assert 0<=body['overallScore']<=100
 assert set(body)=={'candidateId','overallScore','confidence','providerMode','dimensions','penalties','capped'}
 assert len(body['dimensions'])==7
def test_category_contradiction_is_capped():
 body=client.post('/v1/match',json={'lost':{'category':'Laptop'},'found':{'category':'Phone'}}).json()
 assert body['overallScore']<=40
 assert any(p['code']=='category_mismatch' for p in body['penalties'])
def test_missing_data_does_not_create_fake_match():
 body=client.post('/v1/match',json={'lost':{},'found':{}}).json()
 assert 0 <= body['overallScore'] <= 40
 assert body['providerMode']=='local_dev_fallback'
def test_invalid_coordinates_are_not_boosted():
 body=client.post('/v1/match',json={'lost':{'category':'Laptop','location':{'coordinates':[181,91]}},'found':{'category':'Laptop','location':{'coordinates':[181,91]}}}).json()
 assert body['overallScore'] <= 100
 location=next(d for d in body['dimensions'] if d['id']=='location')
 assert location['score']==0
def test_color_contradiction_reduces_compatibility():
 body=client.post('/v1/match',json={'lost':{'category':'Laptop','description':'silver laptop'},'found':{'category':'Laptop','description':'black laptop'}}).json()
 assert any(p['code']=='color_contradiction' for p in body['penalties'])
 assert body['overallScore']<=40
