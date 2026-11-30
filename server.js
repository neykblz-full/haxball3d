const http=require('http'),fs=require('fs'),path=require('path');const {WebSocketServer}=require('ws');
const PASS=process.env.ADMIN_PASS||'admin123';
const MAPS={classico:{name:'Clássico',w:800,h:400,goal:140,obs:[]},
bumpers:{name:'Bumpers',w:900,h:450,goal:160,obs:[{x:450,y:225,r:40},{x:300,y:120,r:20},{x:600,y:330,r:20},{x:300,y:330,r:20},{x:600,y:120,r:20}]},
grande:{name:'Grande',w:1200,h:560,goal:200,obs:[{x:600,y:280,r:50}]}};
let map=MAPS.classico,state='play',tick=0,wait=0,sc=[0,0],time=0,L={score:3,time:300},nid=1;
const PR=15,BR=10,P=new Map();let ball={x:0,y:0,vx:0,vy:0};
const MIME={'.html':'text/html;charset=utf-8','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(__dirname,'public',q.url==='/'?'index.html':path.basename(q.url));
fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end('404')}r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'text/plain'});r.end(d)})});
const wss=new WebSocketServer({server:srv});
const send=(w,o)=>w.readyState===1&&w.send(JSON.stringify(o));
const all=o=>P.forEach(p=>send(p.ws,o));
const say=m=>all({t:'msg',m});
const plist=()=>all({t:'pl',l:[...P.values()].map(p=>({id:p.id,n:p.name,team:p.team,adm:p.adm}))});
function clean(m){try{const o={name:String(m.name||'Custom').slice(0,20),w:Math.min(2000,Math.max(300,+m.w)),h:Math.min(1000,Math.max(200,+m.h)),goal:Math.max(60,+m.goal||140),obs:(m.obs||[]).slice(0,40).map(c=>({x:+c.x,y:+c.y,r:Math.min(150,Math.max(5,+c.r))}))};
if(o.goal>o.h-40)o.goal=o.h-40;if(o.obs.some(c=>isNaN(c.x+c.y+c.r))||isNaN(o.w+o.h))return null;return o}catch(e){return null}}
function reset(){ball={x:map.w/2,y:map.h/2,vx:0,vy:0};const t=[[],[]];P.forEach(p=>{if(p.team)t[p.team-1].push(p)});
t.forEach((a,i)=>a.forEach((p,j)=>{p.x=map.w*(i?0.75:0.25);p.y=map.h*(j+1)/(a.length+1);p.vx=p.vy=0}))}
function col(a,ra,b,rb,ma,mb,e){let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),m=ra+rb;if(d>=m||d===0)return false;
const nx=dx/d,ny=dy/d,o=m-d,tm=ma+mb;a.x-=nx*o*(mb/tm);a.y-=ny*o*(mb/tm);b.x+=nx*o*(ma/tm);b.y+=ny*o*(ma/tm);
const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rv<0){const j=-(1+e)*rv/(1/ma+1/mb);a.vx-=j*nx/ma;a.vy-=j*ny/ma;b.vx+=j*nx/mb;b.vy+=j*ny/mb}return true}
const fix=(c,r,o)=>{const s={x:o.x,y:o.y,vx:0,vy:0};col(c,r,s,o.r,1,1e6,0.9)};
function step(){tick++;
if(wait>0){if(--wait===0)reset();return}
P.forEach(p=>{if(!p.team)return;const i=p.inp,l=Math.hypot(i.x,i.y)||1;p.vx+=i.x/l*0.12*(i.x||i.y?1:0);p.vy+=i.y/l*0.12*(i.x||i.y?1:0);
p.vx*=0.96;p.vy*=0.96;p.x+=p.vx;p.y+=p.vy;p.x=Math.max(PR,Math.min(map.w-PR,p.x));p.y=Math.max(PR,Math.min(map.h-PR,p.y));
if(p.cd>0)p.cd--;if(i.k&&p.cd<=0){const dx=ball.x-p.x,dy=ball.y-p.y,d=Math.hypot(dx,dy);if(d<PR+BR+5){ball.vx+=dx/d*6;ball.vy+=dy/d*6;p.cd=8}}
map.obs.forEach(o=>fix(p,PR,o))});
const ps=[...P.values()].filter(p=>p.team);
for(let a=0;a<ps.length;a++)for(let b=a+1;b<ps.length;b++)col(ps[a],PR,ps[b],PR,1.5,1.5,0.5);
ps.forEach(p=>col(p,PR,ball,BR,1.5,1,0.4));
ball.vx*=0.992;ball.vy*=0.992;ball.x+=ball.vx;ball.y+=ball.vy;
const gy=(map.h-map.goal)/2,ing=ball.y>gy&&ball.y<gy+map.goal;
if(ball.y<BR){ball.y=BR;ball.vy*=-0.7}if(ball.y>map.h-BR){ball.y=map.h-BR;ball.vy*=-0.7}
if(!ing){if(ball.x<BR){ball.x=BR;ball.vx*=-0.7}if(ball.x>map.w-BR){ball.x=map.w-BR;ball.vx*=-0.7}}
else if(ball.x<-BR||ball.x>map.w+BR){const s=ball.x<0?1:0;sc[s]++;say(`⚽ GOL do ${s?'🔵 Azul':'🔴 Vermelho'}! ${sc[0]} x ${sc[1]}`);wait=120;
if(sc[s]>=L.score)end()}
map.obs.forEach(o=>fix(ball,BR,o));
if(state==='play'&&tick%60===0&&ps.length&&(++time>=L.time)){end()}}
function end(){const w=sc[0]===sc[1]?'Empate!':(sc[0]>sc[1]?'🔴 Vermelho venceu!':'🔵 Azul venceu!');say('🏁 Fim de jogo: '+w);sc=[0,0];time=0;wait=180}
setInterval(step,1000/60);
setInterval(()=>all({t:'s',b:[ball.x,ball.y],p:[...P.values()].filter(p=>p.team).map(p=>[p.id,p.x,p.y,p.team]),sc,time,lim:L.time}),1000/30);
wss.on('connection',ws=>{const p={ws,id:nid++,name:'Jogador'+nid,team:0,adm:false,x:0,y:0,vx:0,vy:0,cd:0,inp:{x:0,y:0,k:0}};P.set(p.id,p);
send(ws,{t:'hi',id:p.id,map,maps:Object.fromEntries(Object.entries(MAPS).map(([k,v])=>[k,v.name]))});plist();say(p.name+' entrou');
ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch(e){return}
if(m.t==='in'){p.inp={x:Math.sign(m.x)||0,y:Math.sign(m.y)||0,k:m.k?1:0}}
else if(m.t==='name'){p.name=String(m.n).slice(0,16)||p.name;plist()}
else if(m.t==='team'&&(!P.size||true)){if(m.team===0||p.adm||m.self){if(!p.adm&&m.id&&m.id!==p.id)return;const q=P.get(m.id||p.id);if(q){q.team=m.team;reset();plist()}}}
else if(m.t==='chat'){const s=String(m.m).slice(0,200);if(s)say(`${p.adm?'⭐':''}${p.name}: ${s}`)}
else if(m.t==='auth'){if(m.pass===PASS){p.adm=true;send(ws,{t:'adm'});say(p.name+' agora é admin');plist()}else send(ws,{t:'msg',m:'Senha errada'})}
else if(p.adm){
if(m.t==='kick'){const q=P.get(m.id);if(q&&q!==p){send(q.ws,{t:'msg',m:'Você foi expulso'});q.ws.close()}}
else if(m.t==='map'){const nm=m.key&&MAPS[m.key]?MAPS[m.key]:clean(m.map||{});if(!nm)return send(ws,{t:'msg',m:'Mapa inválido'});map=nm;sc=[0,0];time=0;reset();all({t:'map',map});say('Mapa: '+map.name)}
else if(m.t==='lim'){L.score=Math.max(1,+m.score||3);L.time=Math.max(30,+m.time||300);say(`Limites: ${L.score} gols / ${L.time}s`)}
else if(m.t==='restart'){sc=[0,0];time=0;reset();say('Partida reiniciada')}}});
ws.on('close',()=>{P.delete(p.id);plist();say(p.name+' saiu')})});
reset();srv.listen(process.env.PORT||3000,()=>console.log('Rodando na porta',process.env.PORT||3000));
