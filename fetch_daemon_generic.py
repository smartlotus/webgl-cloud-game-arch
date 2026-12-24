import asyncio, json, requests, websockets, base64, sys
PORT=sys.argv[1] if len(sys.argv)>1 else '9333'
PATCH='/home/ubuntu/repos/returnoffer-analysis/game.patched.js'
NAV=len(sys.argv)>2
async def main():
    tabs=requests.get(f'http://localhost:{PORT}/json').json()
    page=next(t for t in tabs if t.get('type')=='page')
    async with websockets.connect(page['webSocketDebuggerUrl'], max_size=200_000_000) as ws:
        i=0
        async def cmd(method, params=None):
            nonlocal i; i+=1; mid=i
            await ws.send(json.dumps({'id':mid,'method':method,'params':params or {}}))
            while True:
                m=json.loads(await ws.recv())
                if m.get('id')==mid:
                    return m.get('result',{})
        await cmd('Fetch.enable',{'patterns':[{'urlPattern':'*index-B3pz2Eo1.js*','requestStage':'Request'}]})
        await cmd('Network.enable')
        await cmd('Network.setCacheDisabled',{'cacheDisabled':True})
        await cmd('Page.enable')
        print('armed', flush=True)
        if NAV:
            await cmd('Page.navigate',{'url':'https://www.returnoffergame.com/?profile-campaign'})
            print('navigated', flush=True)
        data=open(PATCH,'rb').read()
        while True:
            m=json.loads(await ws.recv())
            if m.get('method')=='Fetch.requestPaused':
                p=m['params']
                body=base64.b64encode(data).decode()
                await ws.send(json.dumps({'id':9999,'method':'Fetch.fulfillRequest','params':{'requestId':p['requestId'],'responseCode':200,'responseHeaders':[{'name':'Content-Type','value':'text/javascript'}],'body':body}}))
                print('served patched bundle', flush=True)
asyncio.run(main())
