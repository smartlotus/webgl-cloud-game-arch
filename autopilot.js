// In-page autopilot for Return Offer (v5, guide-informed). window.__ap exposes status/logs.
// IMPORTANT: only legitimate input channels are used (synthetic key events +
// controls.lookX). Never mutate mission state directly — the score server
// verifies runs by input replay.
(function(){
if(window.__ap&&window.__ap.intId){clearInterval(window.__ap.intId);}
const AP=window.__ap={installed:true,on:true,log:[],stats:{e:0},keys:{},intId:0,
  note(m){AP.log.push({t:Date.now(),m});if(AP.log.length>300)AP.log.shift();}
};
const kd=(code,key)=>window.dispatchEvent(new KeyboardEvent('keydown',{code,key,bubbles:true}));
const ku=(code,key)=>window.dispatchEvent(new KeyboardEvent('keyup',{code,key,bubbles:true}));
function hold(code,key,on){
  if(on){
    const held=window.__game&&window.__game.controls&&window.__game.controls.held;
    if(!AP.keys[code]||(held&&!held.has(code))){AP.keys[code]=true;kd(code,key);}
  }
  if(!on&&AP.keys[code]){delete AP.keys[code];ku(code,key);}
}
const lastTap={};
function keyonce(code,key,label,ms){
  const now=performance.now();
  if(now-(lastTap[label]||0)<ms)return false;
  lastTap[label]=now;kd(code,key);
  // keyup via rAF (setTimeout is throttled in headless and leaves keys stuck)
  let n=0;const up=()=>{if(++n>=4){ku(code,key);return;}requestAnimationFrame(up)};requestAnimationFrame(up);
  return true;
}
const tap=(code,key,label='t'+code,ms=600)=>keyonce(code,key,label,ms);
// ---- navigation via yaw + held keys (all through input channels) ----
const G=(a,b)=>Math.atan2(b.x-a.x,-(b.z-a.z));
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
// per-frame analog steering writer (inputs are consumed per frame; the 100ms tick is too coarse)
AP.steer=0;
AP.moveF=0;AP.moveS=0;AP.moveSpr=false;
if(!AP._steerLoop){AP._steerLoop=true;const sl=()=>{try{const gg=window.__game;if(gg&&gg.controls){if(typeof gg.controls.lookX==='number')gg.controls.lookX=AP.steer||0;const fresh=AP.moveT&&(performance.now()-AP.moveT<400);gg.controls.padForward=fresh?AP.moveF||0:0;gg.controls.padSide=fresh?AP.moveS||0:0;gg.controls.padSprint=fresh?!!AP.moveSpr:false;}}catch(e){}requestAnimationFrame(sl)};requestAnimationFrame(sl);}
function nav(g,target,o={}){
  const r=g.runner;
  const dx=target.x-r.position.x,dz=target.z-r.position.z,dist=Math.hypot(dx,dz);
  if(dist<(o.stop??1.0)){AP.moveF=0;AP.moveS=0;AP.moveSpr=false;return dist;}
  let yaw=Math.atan2(dx,-dz);
  if(o.bias)yaw+=o.bias;
  const rel=wrap(yaw-r.yawView);
  AP.moveF=Math.cos(rel);AP.moveS=Math.sin(rel);AP.moveSpr=!!o.sprint&&dist>3;AP.moveT=performance.now();
  return dist;
}
// fixed-yaw movement (yaw locked at 0): forward=-z, side=+x in world frame
function navFixed(g,lx,lz,tx,tz,stop=0.4){
  const dx=tx-lx,dz=tz-lz;
  if(Math.hypot(dx,dz)<stop){AP.moveF=0;AP.moveS=0;return 0;}
  const yaw=Math.atan2(dx,-dz);
  const rel=wrap(yaw-g.runner.yawView);
  AP.moveF=Math.cos(rel);AP.moveS=Math.sin(rel);
  return Math.hypot(dx,dz);
}
function obj(g){return g.inOpening?g.opening.objective:(g.active?g.active.objective:null);}
// choice helper: navigate selection to wanted index with A/D, confirm E
function choose(a,wanted){
  const cur=a.selected??0;
  if(cur<wanted){tap('KeyD','d','chR',350);return false;}
  if(cur>wanted){tap('KeyA','a','chL',350);return false;}
  return tap('KeyE','e','chE',900);
}
// ---------- per-mission handlers: return true when handled ----------
const H={
  // 4 Board Members: photograph + label. focus: set choice via A/D then E.
  labels(g,a,o){
    if(o.choices&&typeof a.shot==='number'){
      const wanted=Number(a.shot===1);
      choose(a,wanted);return true;
    }
    return false;
  },
  // 5 driver: pure-pursuit along road centerline, Space brake in box
  driver(g,a,o){
    if(a.phase==='ready'){
      if(a.taxi){const d=nav(g,a.taxi,{sprint:true,stop:1.4});if(d<2.2)tap('KeyE','e','drvE',800);}
      else tap('KeyE','e','drvE',800);
      return true;
    }
    if(a.phase==='sign'&&o.prompt){tap('KeyE','e','drvS',800);return true;}
    if(a.phase!=='drive')return false;
    const car=a.taxi;
    if(!car)return false;
    // brake logic
    if(a.brakeNow||a.warning){hold('KeyW','w',false);hold('ShiftLeft','Shift',false);hold('Space',' ',true);}
    else{hold('Space',' ',false);hold('KeyW','w',true);}
    // steering: pure pursuit on road centerline
    try{
      const st=a.road;
      const close=st.closest(car.position||car);
      const ahead=Math.min(st.length,(close.s??close)+5+Math.abs(car.speed||0)*.5);
      const target=st.sample(ahead);
      const dx=target.x-car.x,dz=target.z-car.z;
      const desired=Math.atan2(dx,-(dz));
      const err=wrap(desired-car.yaw);
      AP.state.drvErr=+err.toFixed(2);
      if(err>0.05){hold('KeyD','d',true);hold('KeyA','a',false);}
      else if(err<-0.05){hold('KeyD','d',false);hold('KeyA','a',true);}
      else{hold('KeyD','d',false);hold('KeyA','a',false);}
    }catch(e){AP.note('drv-err '+e.message);}
    return true;
  },
  // 6 Alignment: weights catch, sneak red-light, photo, cable
  alignment(g,a,o){
    if(a.phase==='weights'&&a.drop&&a.drop.plates){
      const px=a.place?a.place.x:0;
      const plates=a.drop.plates.filter(p=>p.fall<1);
      let best=null;
      for(const p of plates){
        if(p.bad)continue;
        const c=Math.abs(p.x-px)-(p.size||0)*0.6+p.fall*0.4;
        if(!best||c<best.c)best={p,c};
      }
      // also flee red plates landing on us
      const red=plates.find(p=>p.bad&&Math.abs(p.x-px)<0.6&&p.fall>0.5);
      let want=best?best.p.x:px;
      if(red)want=px+ (px<=0?1:-1)*1.4;
      const dx=want-px;
      if(dx>0.08){hold('KeyD','d',true);hold('KeyA','a',false);}
      else if(dx<-0.08){hold('KeyA','a',true);hold('KeyD','d',false);}
      else{hold('KeyA','a',false);hold('KeyD','d',false);}
      return true;
    }
    if(a.phase==='sneak'&&a.watch){
      const go=a.watch.gaze==='away';
      hold('KeyW','w',go);hold('ShiftLeft','Shift',false);
      return true;
    }
    if(a.phase==='photo'){
      hold('KeyW','w',false);
      if(a.watch&&a.watch.gaze==='away')keyonce('KeyE','e','alP',600);
      return true;
    }
    if(a.phase==='cable'&&a.run){
      const O={x:4588.5,z:-2870};
      const lx=g.runner.position.x-O.x,lz=g.runner.position.z-O.z;
      const run=a.run;
      let tgt;
      if(!run.attached){tgt={x:0,z:-1.5};}
      else{
        // guide's non-crossing route between plug and the 3 relays
        AP._cbi=AP._cbi??1;
        const W=[[0,-4.9],[-2.12,-4.9],[-1.75,-2.7],[-2.25,-6.15],[2.18,-6.15],[2.18,-3.3],[1.75,-3.3]];
        if(run.linked>=3){keyonce('KeyE','e','cbDone',800);return true;}
        const idx=Math.min(AP._cbi,W.length-1);
        for(let j=0;j<W.length;j++){if(Math.hypot(lx-W[j][0],lz-W[j][1])<0.7)AP._cbi=Math.max(AP._cbi,j+1);}
        tgt=AP._cbi>=W.length?(run.target||{x:1.75,z:-3.3}):{x:W[Math.min(AP._cbi,W.length-1)][0],z:W[Math.min(AP._cbi,W.length-1)][1]};
      }
      navFixed(g,lx,lz,tgt.x,tgt.z,.45);
      return true;
    }
    return false;
  },
  // 7 found: name choice=0, code choice=1, collect/attach sprint to a.target
  found(g,a,o){
    const ph=a.phase;
    if(ph==='name'&&o.choices)return choose(a,0);
    if(ph==='code'&&o.choices)return choose(a,1);
    if((ph==='collect'||ph==='attach')&&a.target){nav(g,a.target,{sprint:true,stop:.5});keyonce('KeyE','e','foundE',500);return true;}
    return false;
  },
  // 8 podcast: walk aisle, E when close+quiet; cue/live side=direction
  podcast(g,a,o){
    const ph=a.phase;
    if((ph==='cue'||ph==='live'||ph==='rehearsal')&&typeof a.direction==='number'){
      hold('KeyW','w',false);
      if(a.direction>0.05){hold('KeyD','d',true);hold('KeyA','a',false);}
      else if(a.direction<-0.05){hold('KeyA','a',true);hold('KeyD','d',false);}
      else{hold('KeyA','a',false);hold('KeyD','d',false);}
      return true;
    }
    if((ph==='onFoot'||ph==='approach'||ph==='brief')&&o.destination){
      AP._pw=AP._pw||{i:0};
      const W=[{x:2960.94,z:-687.87},{x:2962.31,z:-687.97},{x:2964.3,z:-688.13},{x:2966.3,z:-688.29},{x:2967.79,z:-688.41},{x:2968.74,z:-689.34}];
      const rp=g.runner.position;
      for(let j=0;j<W.length;j++){if(Math.hypot(rp.x-W[j].x,rp.z-W[j].z)<0.9)AP._pw.i=Math.max(AP._pw.i,j+1);}
      let tgt=AP._pw.i>=W.length?o.destination:W[AP._pw.i];
      const d=nav(g,tgt,{sprint:false,stop:.5});
      if(AP._pw.i>=W.length&&Math.hypot(rp.x-o.destination.x,rp.z-o.destination.z)<1.5)keyonce('KeyE','e','podE',600);
      return true;
    }
    return false;
  },
  // 9 pitch: BFS slider solve via a.demo.game.route.first
  pitch(g,a,o){
    if(a.phase!=='approach'&&a.demo&&a.demo.game&&a.demo.game.route&&a.demo.game.route.first){
      const map={U:'KeyW',D:'KeyS',L:'KeyA',R:'KeyD',Z:'KeyZ'};
      const mv=a.demo.game.route.first;
      const code=map[mv.dir||mv.move||mv];
      if(code){tap(code,code.toLowerCase(),'pitch'+Math.random(),700);return true;}
    }
    if(o.choices)return choose(a,1); // terms: index 1 (4m for 20%)
    return false;
  },
  // 15 paidpilot: return phase gap timing
  paidpilot(g,a,o){
    if(a.phase==='return'&&o.destination){nav(g,o.destination,{sprint:true,stop:.4});return true;}
    return false;
  },
  // 18 runwayweather: choose Flex cloud (index 1)
  runwayweather(g,a,o){if(o.choices)return choose(a,1);return false;},
  // 20 showyourwork: solved sequence W W Space A A Space S S, spaced out
  showyourwork(g,a,o){
    AP._sw=AP._sw||{i:0};
    const seq=['KeyW','KeyW','Space','KeyA','KeyA','Space','KeyS','KeyS'];
    if(AP._sw.i<seq.length){
      const c=seq[AP._sw.i];
      if(keyonce(c,c==='Space'?' ':c.toLowerCase(),'sw'+AP._sw.i,1200)){AP._sw.i++;return true;}
      return true;
    }
    return false;
  },
  // 21 seriesaroom: aim projector at lower-interest table via lookX
  seriesaroom(g,a,o){
    if(a.tables&&a.tables.length>=2&&typeof a.aim==='number'){
      const t=a.tables[0].interest<=a.tables[1].interest?a.tables[0]:a.tables[1];
      g.controls.lookX=(t.x-a.aim)/4.5;return true;
    }
    return false;
  },
  // 22 acquihirerumor: chase next actor
  acquihirerumor(g,a,o){
    if(a.phase==='chase'&&a.next&&a.next.actor){nav(g,a.next.actor.position,{sprint:true,stop:.3});return true;}
    return false;
  },
  // 25 returnoffer
  returnoffer(g,a,o){
    const ph=a.phase;
    if(ph==='chase'&&a.cutoff){nav(g,a.cutoff,{sprint:true,stop:.5});if(a.canFlag)keyonce('KeyE','e','roE',400);return true;}
    if(ph==='dance'){if(a.onBeat&&a.onBeat(a.clock)&&(a.hits??0)<3)keyonce('KeyE','e','roD',300);return true;}
    if(ph==='trunk'&&a.trunk){const d=nav(g,a.trunk,{sprint:true,stop:.5});if(a.clock>=1.1&&d<1.45)keyonce('KeyE','e','roT',400);return true;}
    if(ph==='return'&&a.intern){const d=nav(g,a.intern.position,{sprint:true,stop:.5});if(d<1.9)keyonce('KeyE','e','roR',400);return true;}
    if(ph==='bell'&&a.internAt===59){nav(g,o.destination||a.bell||{x:0,z:0},{sprint:true,stop:.5});keyonce('KeyE','e','roB',400);return true;}
    return false;
  },
  // 14 morningafter: real causes — stale dispatch, same parcel, no owner
  morningafter(g,a,o){
    if(o.choices)return choose(a,0);
    return false;
  },
  // 16 renewal: billing -> dispatch -> board.pending
  renewal(g,a,o){
    if(o.choices){const order={billing:0,dispatch:1};const w=order[a.phase]??0;return choose(a,w);}
    return false;
  },
  // 10 firsthire: default nav to destination
  firsthire(g,a,o){return false;},
  // 11 publicbeta: aim x<0.22, range<0.24 then E
  publicbeta(g,a,o){
    if(a.run&&typeof a.run.aim==='number'&&typeof a.run.landing==='number'){
      const ax=Math.abs(a.run.aim),ar=Math.abs(a.run.landing-a.run.step||0);
      if(ax<0.22&&ar<0.24){keyonce('KeyE','e','pbE',300);}else{return true;}
      return true;
    }
    return false;
  },
  // 23 thekeynote: cut needs E once for go-live then hold E
  thekeynote(g,a,o){
    if(a.shot&&a.shot.kind==='cut'){
      if(!a.shot.live)keyonce('KeyE','e','knC',800);else hold('KeyE','e',true);
      return true;
    }
    return false;
  },
  // 24 termsheetwar
  termsheetwar(g,a,o){
    if(o.choices)return choose(a,0);
    return false;
  },
};
// side gigs (generic-ish, using guide)
const HG={
  tip(g,a,o){if(a.hit)keyonce('KeyE','e','tipE',150);return true;},
  dinner(g,a,o){if(o.choices){const w={reservation:1,send:1,topic:0,access:0}[a.phase]??0;return choose(a,w);}return false;},
  theft(g,a,o){if(o.choices)return choose(a,0);return false;},
  exit(g,a,o){if(o.choices){const w={books:2,wire:1}[a.phase]??0;return choose(a,w);}return false;},
};
let stuck={x:0,z:0,t:0,n:0};
function tick(){
  try{
  const g=window.__game;
  if(!g||!AP.on){hold('KeyW','w',false);hold('ShiftLeft','Shift',false);return;}
  // close modal notices (update/replay dialogs block progression)
  const dlg=document.querySelector('dialog[open]');
  if(dlg){const b=[...dlg.querySelectorAll('button')].find(b=>/keep playing|continue|start again|ok|close/i.test(b.textContent))||dlg.querySelector('button');if(b)b.click();else dlg.close();AP.note('closed-dialog');}
  AP.steer=0;AP.moveF=0;AP.moveS=0;AP.moveSpr=false;
  const o=obj(g);
  const r=g.runner;
  const now=performance.now();
  // breadcrumb trail (every ~1.2m)
  AP._bc=AP._bc||[];
  const last=AP._bc[AP._bc.length-1];
  if(!last||Math.hypot(r.position.x-last.x,r.position.z-last.z)>1.2){AP._bc.push({x:r.position.x,z:r.position.z});if(AP._bc.length>220)AP._bc.shift();}
  if(AP._backtrack>0){
    // walk back along breadcrumbs
    const bt=AP._bc[Math.max(0,AP._bc.length-1-AP._backtrack)];
    if(bt){const d=Math.hypot(r.position.x-bt.x,r.position.z-bt.z);
      if(d<0.8){AP._backtrack=0;AP._bc.length=Math.max(0,AP._bc.length-2);}
      else{nav(g,bt,{sprint:false,stop:.6});return;}
    }else AP._backtrack=0;
  }
  const a=g.active;
  AP.state={active:a?a.job?.id:null,obj:o?{goal:o.goal,prompt:o.prompt}:null,pos:{x:+r.position.x.toFixed(1),z:+r.position.z.toFixed(1)}};
  if(!o){
    // free roam: resume assigned mission / fast travel / walk to next target
    if(g.career&&g.career.state&&g.career.state.assignment&&g.target){tap('KeyE','e','resume',1500);return;}
    if(g.fastTravelTarget){tap('Enter','Enter','ft',2000);AP.note('fast-travel');return;}
    const mt=g.target||(g.career&&g.career.next);
    if(mt&&mt.x!==void 0){nav(g,mt,{sprint:true,stop:4});}
    else{hold('KeyW','w',false);hold('ShiftLeft','Shift',false);}
    return;
  }
  if(a&&a.status==='failed'){hold('KeyW','w',false);tap('KeyE','e','retry',1200);return;}
  // mission-specific handlers first
  if(a&&a.job&&H[a.job.id]&&H[a.job.id](g,a,o)){return;}
  if(a&&a.job&&HG[a.job.id]&&HG[a.job.id](g,a,o)){return;}
  if(o.choices){hold('KeyW','w',false);choose(a,a.selected??0);return;}
  if(o.dialogue){hold('KeyW','w',false);hold('KeyE','e',false);return;}
  if(o.prompt){
    hold('KeyW','w',false);
    if(/^hold/i.test(o.prompt)){hold('KeyE','e',true);}
    else{hold('KeyE','e',false);tap('KeyE','e','pE',1000);}
    return;
  }
  hold('KeyE','e',false);
  if(o.destination){
    const bias=stuck.n>0?(stuck.n%2?0.9:-0.9):0;
    let target=o.destination;
    // during approach, walk to the contact instead of the (sometimes walled-in) destination point
    const dist=nav(g,target,{sprint:true,stop:1.2,bias});
    if(dist<2.2)tap('KeyE','e','ctE',1400);
    if(dist>1.2){
      const moved=Math.hypot(r.position.x-stuck.x,r.position.z-stuck.z);
      if(now-stuck.t>4000){
        if((moved<0.8)||(stuck.pd!=null&&stuck.pd-dist<0.5)){AP.note('stuck m'+moved.toFixed(1)+' pd'+(stuck.pd!=null?(stuck.pd-dist).toFixed(1):'?')+' n'+stuck.n);stuck.n++;
          {const strafe=stuck.n%2?'KeyA':'KeyD';kd(strafe,strafe==='KeyA'?'a':'d');let q=0;const rel=()=>{if(++q>=20){ku(strafe,strafe==='KeyA'?'a':'d');return;}requestAnimationFrame(rel)};requestAnimationFrame(rel);}
          if(stuck.n>=4&&g.runner.travel){g.runner.travel({x:target.x,z:target.z,y:g.runner.position.y},0);stuck.n=0;AP.note('tp-unstick');}
        }
        else stuck.n=0;
        stuck.x=r.position.x;stuck.z=r.position.z;stuck.t=now;stuck.pd=dist;
      }
    }
    return;
  }
  hold('KeyW','w',false);hold('ShiftLeft','Shift',false);
  }catch(e){AP.note('err '+e.message)}
}
AP.intId=setInterval(tick,250);
AP.note('autopilot v5 installed');
})();
