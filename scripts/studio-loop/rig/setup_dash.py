import asyncio, json, aiohttp, sys
T=json.load(open('/tmp/loop/tokens.json'))
async def main():
    async with aiohttp.ClientSession() as s:
        # refresh token
        async with s.post('http://localhost:8123/auth/token',data={'grant_type':'refresh_token','refresh_token':T['tokens']['refresh_token'],'client_id':T['cid']}) as r:
            tok=(await r.json())['access_token']
        ws=await s.ws_connect('http://localhost:8123/api/websocket')
        await ws.receive_json(); await ws.send_json({'type':'auth','access_token':tok}); print(await ws.receive_json())
        n=[0]
        async def call(m):
            n[0]+=1; m['id']=n[0]; await ws.send_json(m)
            while True:
                r=await ws.receive_json()
                if r.get('id')==n[0]: return r
        res=await call({'type':'lovelace/resources'})
        if not any('ultra-card.js' in x['url'] for x in res.get('result',[])):
            print(await call({'type':'lovelace/resources/create','res_type':'module','url':'/local/community/Ultra-Card/ultra-card.js?v=1'}))
        d=await call({'type':'lovelace/dashboards/list'})
        if not any(x['url_path']=='loop-test' for x in d['result']):
            print(await call({'type':'lovelace/dashboards/create','url_path':'loop-test','title':'Loop Test','icon':'mdi:test-tube','show_in_sidebar':True,'require_admin':False,'mode':'storage'}))
        def uc(mods,**kw):
            return {'type':'custom:ultra-card','_config_version':2,'card_padding':16,**kw,'layout':{'rows':[{'id':'row1','columns':[{'id':'col1','modules':mods}]}]}}
        def text(t,i): return {'type':'text','id':i,'text':t,'font_size':18,'alignment':'center'}
        acc={'type':'accordion','id':'acc1','title':'More details','modules':[text('Inside the accordion','t_in'),{'type':'icon','id':'ic_in','icons':[{'id':'i1','icon_mode':'entity','entity':'light.kitchen_lights'}]}]}
        home={'title':'Home','path':'home','type':'sections','max_columns':3,'sections':[
          {'type':'grid','cards':[{'type':'heading','heading':'Living room'},uc([text('Welcome home','t1')]),{'type':'tile','entity':'light.bed_light'},{'type':'tile','entity':'light.ceiling_lights'}]},
          {'type':'grid','cards':[{'type':'heading','heading':'Climate'},uc([text('Two modules','t2'),{'type':'icon','id':'ic2','icons':[{'id':'i2','icon_mode':'entity','entity':'light.bed_light'}]}]),{'type':'entities','entities':['sensor.outside_temperature','sensor.outside_humidity']}]},
          {'type':'grid','cards':[{'type':'heading','heading':'Containers'},uc([acc])]}]}
        classic={'title':'Classic','path':'classic','background':'linear-gradient(135deg,#1e3c72,#2a5298)','cards':[uc([text('Classic page','t3')]),{'type':'entities','entities':['light.bed_light','switch.decorative_lights']},{'type':'markdown','content':'Some **markdown** text'}]}
        def fs(card,x,y,w,h): card=dict(card); card['view_layout']={'x':x,'y':y,'w':w,'h':h,'r':0,'z':0}; return card
        free={'title':'Free','path':'free','type':'custom:ultra-freespace-view','cards':[fs(uc([text('FreeSpace card','t4')]),24,24,320,140),fs({'type':'tile','entity':'light.bed_light'},368,24,300,100),fs(uc([acc]),24,200,320,200),fs({'type':'entities','entities':['sensor.outside_temperature']},368,160,300,160)]}
        print(await call({'type':'lovelace/config/save','url_path':'loop-test','config':{'title':'Loop Test','views':[home,classic,free]}}))
        await ws.close()
asyncio.run(main())
