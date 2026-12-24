// In-page autopilot for Return Offer. Exposes window.__ap with live status/logs.
(function(){
if(window.__ap&&window.__ap.intId){clearInterval(window.__ap.intId);window.__ap.installed=false;}
const AP=window.__ap={installed:true,on:true,log:[],lastAct:'',override:{},stats:{e:0},
  keys:{},
  note(m){AP.log.push({t:Date.now(),m}); if(AP.log.length>200)AP.log.shift();}
};
const kd=(code,key)=>window.dispatchEvent(new KeyboardEvent('keydown',{code,key,bubbles:true}));
const ku=(code,key)=>window.dispatchEvent(new KeyboardEvent('keyup',{code,key,bubbles:true}));
function hold(code,key,on){
  if(on&&!AP.keys[code]){AP.keys[code]=true;kd(code,key);}
  if(!on&&AP.keys[code]){delete AP.keys[code];ku(code,key);}
}
function tap(code,key){kd(code,key);setTimeout(()=>ku(code,key),120);}
AP.tap=tap;AP.hold=hold;
let lastPrompt='',lastETap=0,stuckSince=0,lastPos=null,lastProgress={x:0,z:0,t:0};
function obj(){
  const g=window.__game;
  if(!g)return null;
  if(g.inOpening)return g.opening.objective;
  if(g.active)return g.active.objective;
  return null;
}
function tick(){
  try{
  const g=window.__game;
  if(!g||!AP.on){hold('KeyW','w',false);hold('ShiftLeft','Shift',false);return;}
  const o=obj();
  const r=g.runner;
  const now=performance.now();
  AP.state={inOpening:g.inOpening,active:g.active?g.active.job?.id:null,obj:o?{goal:o.goal,prompt:o.prompt,dialogue:o.dialogue,dest:o.destination?{x:o.destination.x,z:o.destination.z}:null,choices:o.choices?true:false,seconds:o.seconds}:null,pos:{x:r.position.x,z:r.position.z}};
  if(!o){
    // free roam: fast travel toward next mission when offered
    if(g.career&&g.career.state&&g.career.state.assignment&&g.target){if(now-lastETap>1500){tap('KeyE','e');lastETap=now;AP.note('resume-mission');}return;}
    if(g.fastTravelTarget && now-lastETap>2000){tap('Enter','Enter');lastETap=now;AP.note('fast-travel');return;}
    const mt=g.target||(g.career&&g.career.next);
    if(mt&&mt.x!==void 0){
      const dx=mt.x-r.position.x,dz=mt.z-r.position.z,dist=Math.hypot(dx,dz);
      if(dist>4){
        r.yawView=Math.atan2(dx,-dz);
        hold('KeyW','w',true);hold('ShiftLeft','Shift',true);
      }else{hold('KeyW','w',false);hold('ShiftLeft','Shift',false);}
    }else{hold('KeyW','w',false);hold('ShiftLeft','Shift',false);}
    return;
  }
  if(o.choices){
    hold('KeyW','w',false);
    const a=g.active;
    if(a&&typeof a.selected==='number'&&typeof a.shot==='number'){const corr=Number(a.shot===1);if(a.selected!==corr){a.selected=corr;AP.note('set-label '+corr);}}
    if(now-lastETap>1500){tap('KeyE','e');lastETap=now;AP.note('choice-confirm');}
    return;
  }
  if(o.dialogue){hold('KeyW','w',false);return;}
  if(o.prompt){
    hold('KeyW','w',false);
    if(/^hold/i.test(o.prompt)){
      hold('KeyE','e',true);AP.note('holdE: '+o.prompt);
    }else{
      hold('KeyE','e',false);
      if(now-lastETap>1200){tap('KeyE','e');lastETap=now;AP.note('E: '+o.prompt);AP.stats.e++;}
    }
    return;
  }
  hold('KeyE','e',false);
  if(o.destination){
    const dx=o.destination.x-r.position.x, dz=o.destination.z-r.position.z;
    const dist=Math.hypot(dx,dz);
    if(dist>1.2){
      const inMission = g.inOpening || !!g.active;
      if(!inMission){
        const yaw=Math.atan2(dx,-dz);
        r.yawView=yaw;
      }
      hold('KeyW','w',true);hold('ShiftLeft','Shift',true);
      // stuck detection: barely moved in 4s -> strafe jitter
      const moved=Math.hypot(r.position.x-lastProgress.x,r.position.z-lastProgress.z);
      if(now-lastProgress.t>4000){
        if(moved<0.8){AP.note('stuck? moved '+moved.toFixed(2));
          // jitter: strafe sideways briefly
          tap('KeyA','a');
        }
        lastProgress.x=r.position.x;lastProgress.z=r.position.z;lastProgress.t=now;
      }
    }else{hold('KeyW','w',false);hold('ShiftLeft','Shift',false);}
    return;
  }
  hold('KeyW','w',false);hold('ShiftLeft','Shift',false);
  }catch(e){AP.note('err '+e.message)}
}
window.__ap&&(window.__ap.intId=setInterval(tick,250));
AP.note('autopilot installed');
})();
