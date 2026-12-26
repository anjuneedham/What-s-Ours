// node scripts/playtest.cjs thorough|quick [outdir] : new game to the last old animal in one sitting, on the built file
const {chromium}=require('playwright'),fs=require('fs');const mode=process.argv[2];const root=require('path').resolve(__dirname,'..'),out=(process.argv[3]||require('os').tmpdir())+'/whole_'+mode;(async()=>{const b=await chromium.launch({...(fs.existsSync('/opt/pw-browsers/chromium')?{executablePath:'/opt/pw-browsers/chromium'}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await(await b.newContext({viewport:{width:640,height:360},offline:true})).newPage();p.setDefaultTimeout(0);const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+root+'/dist-single/denny-and-neander.html');await p.waitForFunction('window.game');await p.addScriptTag({path:root+'/scripts/bot.js'});
await p.evaluate(mode=>{localStorage.clear();game.ui.q.over.innerHTML='';game.ui.open='';game.begin(true);const S=bot.S;if(mode==='thorough'){S.patient=true;S.curious=260}
const R=window.R={parts:{},stuck:[],lost:0,cur:'',road:null,phase:'story'};const ROAD=['charysh','teletskoye','belukha','kurai','yenisei','baikal','chara','lena','batagay','putorana'];
const zero=()=>({t:0,scene:0,fight:0,walk:0,empty:0,still:0,dist:0,wipes:0,kills:0});let lastEv=0,lastGoal='',lastSay='',lastProg=0,prog='',px=0,pz=0,pend=0,w0=0,T=0;
const where=()=>{const s=game.save;if(R.phase==='story')return s.day?'day '+(s.day+1):'ch '+(s.chapter+1);return R.road+(s.lands[R.road]?.done?' old':'')};
window.chunk=async n=>{for(let f=0;f<n;f++){T++;bot.think();game.step(1/30);for(let k=0;k<6;k++)await 0;if(f%60===0)await new Promise(r=>setTimeout(r));
 const c=where(),q=R.parts[c]??=zero(),m=game.me;q.t++;if(c!==R.cur){R.cur=c;pend=0;lastEv=T}
 const g=bot.goalText().replace(/[\d]+/g,''),say=document.querySelector('.say').textContent,scene=game.frozen||!!game.cam.cut||game.ui.open==='coin',foe=!scene&&!!game.foeNear(m.pos,30);
 const d=Math.hypot(m.pos.x-px,m.pos.z-pz);px=m.pos.x;pz=m.pos.z;if(d<2&&!scene)q.dist+=d;if(S.wipes>w0){q.wipes+=S.wipes-w0;w0=S.wipes}
 if(g!==lastGoal||(say&&say!==lastSay)||scene||foe||game.asking){lastEv=T;pend=0}lastGoal=g;lastSay=say;
 if(scene)q.scene++;else if(foe)q.fight++;else if(d>.02){q.walk++;pend++;if(pend===900)q.empty+=900;else if(pend>900)q.empty++}else q.still++;
 const st=game.save.lands[R.road],pr=[c,bot.goalText(),st?.step,st?.finds.length,st?.stones.length].join();if(pr!==prog){prog=pr;lastProg=T}
 if(T-lastProg>30*900){R.stuck.push([c,bot.goalText(),m.pos.x|0,m.pos.z|0]);lastProg=T;R.lost+=900;if(R.phase==='story'){const s=game.save;s.day?void game.story.start(s.day+1):game.jump(s.chapter+1)}else if(!st.done){game.save.lands[R.road]={...st,step:9,done:true};game.go(R.road)}else st.old='spared'}
 if(R.phase==='story'&&game.save.done){R.phase='road';R.road=ROAD[0];game.go(R.road);return}
 if(R.phase==='road'&&game.save.lands[R.road]?.done&&game.save.lands[R.road].old&&!scene){const i=ROAD.indexOf(R.road);if(i===9){R.phase='end';return}R.road=ROAD[i+1];game.go(R.road);return}}}},mode);
const T0=Date.now();for(;;){await p.evaluate(()=>chunk(1800));const r=await p.evaluate(()=>{bot.S.log.length=0;return{...R,gifts:game.save.gifts,words:Object.keys(game.save.words).length,finds:Object.values(game.save.lands).map(l=>[l.finds.length,l.stones.length,l.old]),wipes:bot.S.wipes}});r.errs=errs;r.real=(Date.now()-T0)/1000|0;fs.writeFileSync(out+'.json',JSON.stringify(r));if(r.phase==='end'||r.real>1700)break}await b.close()})()
