import asyncio, json, requests, websockets, sys
async def main():
    expr=open(sys.argv[1]).read()
    tabs=requests.get('http://localhost:9333/json').json()
    page=next((t for t in tabs if t.get('type')=='page' and 'returnoffergame' in t.get('url','')),tabs[0])
    async with websockets.connect(page['webSocketDebuggerUrl'], max_size=100_000_000) as ws:
        i=0
        async def cmd(m,p=None):
            nonlocal i;i+=1
            await ws.send(json.dumps({'id':i,'method':m,'params':p or {}}))
            while True:
                r=json.loads(await ws.recv())
                if r.get('id')==i:
                    if 'error' in r: raise RuntimeError(str(r['error']))
                    return r.get('result',{})
        r=await cmd('Runtime.evaluate',{'expression':expr,'returnByValue':True,'awaitPromise':True})
        if 'exceptionDetails' in r: print('EXC',json.dumps(r['exceptionDetails'])[:1500])
        else: print(json.dumps(r.get('result',{}).get('value'),ensure_ascii=False)[:6000])
asyncio.run(main())
