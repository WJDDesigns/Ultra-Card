import json,urllib.request as u,urllib.parse
T=json.load(open('/tmp/loop/tokens.json'));B='http://localhost:8123'
r=u.Request(B+'/auth/token',data=urllib.parse.urlencode({'grant_type':'refresh_token','refresh_token':T['tokens']['refresh_token'],'client_id':T['cid']}).encode())
tok=json.loads(u.urlopen(r).read())['access_token']
def post(p,d):
  return json.loads(u.urlopen(u.Request(B+p,data=json.dumps(d).encode(),headers={'Authorization':'Bearer '+tok,'Content-Type':'application/json'})).read())
f=post('/api/config/config_entries/flow',{'handler':'ultra_card_pro_cloud','show_advanced_options':False}); print(f.get('type'),f.get('step_id'),f.get('data_schema'))
if f.get('type')=='form': print(post('/api/config/config_entries/flow/'+f['flow_id'],{'next_step':'setup_without_account'}))
