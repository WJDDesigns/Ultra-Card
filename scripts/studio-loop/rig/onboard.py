import json,urllib.request as u
B='http://localhost:8123'
def post(p,d,h={},form=False):
    data = (urllib.parse.urlencode(d).encode() if form else json.dumps(d).encode())
    r=u.Request(B+p,data=data,headers={**h,'Content-Type':'application/x-www-form-urlencoded' if form else 'application/json'})
    return json.loads(u.urlopen(r).read())
import urllib.parse
cid=B+'/'
r=post('/api/onboarding/users',{'client_id':cid,'name':'Tester','username':'tester','password':'tester-pass-1','language':'en'})
t=post('/auth/token',{'grant_type':'authorization_code','code':r['auth_code'],'client_id':cid},form=True)
h={'Authorization':'Bearer '+t['access_token']}
for s in ['core_config','analytics']:
    try: post('/api/onboarding/'+s,{} ,h)
    except Exception as e: print(s,e)
try: post('/api/onboarding/integration',{'client_id':cid,'redirect_uri':cid+'?auth_callback=1'},h)
except Exception as e: print('int',e)
import os; os.makedirs('/tmp/loop', exist_ok=True); json.dump({'tokens':t,'cid':cid},open('/tmp/loop/tokens.json','w'))
print('ok')
