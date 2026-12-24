import asyncio, json, requests, websockets, time, sys
LOG='/home/ubuntu/repos/webgl-cloud-arch/progress.jsonl'
EXPR='JSON.stringify({active:window.__game.active?{job:window.__game.active.job.id,phase:window.__game.active.phase??window.__game.active.stage??null,status:window.__game.active.status,clock:+(window.__game.active.clock??0).toFixed(1)}:null,inOpening:window.__game.inOpening,openingStage:window.__game.opening?.stage,completed:window.__game.career.state.completed,attempt:window.__game.career.state.attempt?{id:window.__game.career.state.attempt.id,ms:Math.round(window.__game.career.state.attempt.activeMs),err:window.__game.career.state.attempt.errors}:null,obj:(()=>{try{const o=window.__game.inOpening?window.__game.opening.objective:window.__game.active?.objective;return o?{goal:o.goal,prompt:o.prompt,dialogue:o.dialogue,seconds:o.seconds?+o.seconds.toFixed(1):undefined,progress:o.progress?+o.progress.toFixed(2):undefined,dest:o.destination?{x:+o.destination.x.toFixed(0),z:+o.destination.z.toFixed(0)}:null,choices:!!o.choices}:null}catch(e){return "err"}})(),pos:{x:+window.__game.runner.position.x.toFixed(1),z:+window.__game.runner.position.z.toFixed(1)},aplog:window.__ap?window.__ap.log.slice(-2).map(l=>l.m):[],finish:window.__game.finish.visible,best:window.__game.career.state.best,performance:window.__game.career.performance?{score:window.__game.career.performance.score,bonus:window.__game.career.performance.bonus}:null})'
async def main():
    tabs=requests.get('http://localhost:9333/json').json()
    page=next((t for t in tabs if t.get('type')=='page' and 'returnoffergame' in t.get('url','')),tabs[0])
    async with websockets.connect(page['webSocketDebuggerUrl'], max_size=100_000_000) as ws:
        i=0
        async def cmd(m,p=None):
            nonlocal i;i+=1
            await ws.send(json.dumps({'id':i,'method':m,'params':p or {}}))
            while True:
                r=json.loads(await ws.recv())
                if r.get('id')==i: return r.get('result',{})
        last_completed=[]
        while True:
            try:
                r=await cmd('Runtime.evaluate',{'expression':EXPR,'returnByValue':True})
                v=r.get('result',{}).get('value')
                if v:
                    row=json.loads(v);row['ts']=time.time()
                    with open(LOG,'a') as f: f.write(json.dumps(row,ensure_ascii=False)+'\n')
                    if row['completed']!=last_completed:
                        print('COMPLETED:',row['completed'],flush=True)
                        last_completed=row['completed']
            except Exception as e:
                print('mon-err',str(e)[:200],flush=True)
                await asyncio.sleep(5)
            await asyncio.sleep(5)
asyncio.run(main())
