'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const rooms = new Map(), sessions = new Map();
const colors = ['#ffb24d','#52bfff','#64dc96','#f881bc','#af91ff','#ff725e','#e9dc54','#66e0dc'];
const LEVELS = 30;
const send = (res, status, data) => { res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store'}); res.end(JSON.stringify(data)); };
const emit = (p, event, data) => { if (p.stream && !p.stream.destroyed) { if (p.stream.writableLength > 65536) p.stream.destroy(); else p.stream.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); } };
const broadcast = (r,e,d) => { for(const p of r.players.values()) emit(p,e,d); };
const roster = r => ({code:r.code,host:r.host,phase:r.phase,level:r.level,round:r.round,players:[...r.players.values()].map(({id,name,color,score})=>({id,name,color,score}))});
function state(r){broadcast(r,'room',roster(r));}
function leave(p){if(!p)return; const r=p.room; sessions.delete(p.token); clearTimeout(p.expiry); if(p.stream)p.stream.end(); r.players.delete(p.id); if(!r.players.size){clearTimeout(r.timer);rooms.delete(r.code);return;} if(r.host===p.id)r.host=r.players.keys().next().value; if(r.players.size<2 && r.phase!=='lobby' && r.phase!=='final'){clearTimeout(r.timer);r.phase='lobby';r.round++;r.level=0;for(const q of r.players.values())q.score=0;} state(r);}
function begin(r){clearTimeout(r.timer);r.phase='race';r.round++;r.startAt=Date.now()+3000;for(const p of r.players.values()){p.pos=null;p.lastMove=0;}state(r);broadcast(r,'round',{round:r.round,level:r.level,delay:3000});}
function finish(r,p){r.phase='result';p.score++;state(r);broadcast(r,'winner',{name:p.name,round:r.round});r.timer=setTimeout(()=>{if(r.phase!=='result')return;if(r.level+1>=LEVELS){r.phase='final';state(r);broadcast(r,'final',roster(r));}else{r.level++;begin(r);}},3000);}
const files={'/':'index.html','/index.html':'index.html','/game.js':'game.js','/multiplayer.js':'multiplayer.js','/style.css':'style.css','/analytics.js':'analytics.js'};
const server=http.createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');const route=url.pathname;
 if(req.method==='GET' && files[route]){const file=files[route];res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8'});return fs.createReadStream(path.join(__dirname,file)).pipe(res);}
 if(req.method==='GET' && route==='/health')return send(res,200,{ok:true});
 if(req.method==='GET' && route==='/events') {const p=sessions.get(url.searchParams.get('token'));if(!p)return send(res,401,{error:'Session expired'});clearTimeout(p.expiry);if(p.stream)p.stream.end();res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});res.flushHeaders();p.stream=res;emit(p,'room',roster(p.room));if(p.room.phase!=='lobby' && p.room.phase!=='final')emit(p,'resume',{message:'Connection restored. Rejoin after this race.'});res.on('close',()=>{if(p.stream===res){p.stream=null;p.expiry=setTimeout(()=>leave(p),8000);}});return;}
 if(req.method!=='POST'||route!=='/api')return send(res,404,{error:'Not found'});
 try{let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>4096)return send(res,413,{error:'Too large'});}const d=JSON.parse(raw);const action=d.action;
 if(action==='create'||action==='join'){if(sessions.size>=256)return send(res,503,{error:'Server full'});const name=typeof d.name==='string'?d.name.trim().slice(0,20):'';if(!name)return send(res,400,{error:'Enter a username'});let r;if(action==='create'){let code;do{code=String(crypto.randomInt(100000,1000000));}while(rooms.has(code));r={code,host:null,phase:'lobby',level:0,round:0,players:new Map()};rooms.set(code,r);}else{r=rooms.get(String(d.code));if(!r)return send(res,404,{error:'Room not found'});if(r.phase!=='lobby')return send(res,409,{error:'Race already in progress'});if(r.players.size>=8)return send(res,409,{error:'Room full'});}const p={id:crypto.randomUUID(),token:crypto.randomBytes(24).toString('hex'),name,color:colors.find(c=>![...r.players.values()].some(q=>q.color===c)),score:0,room:r,stream:null};r.players.set(p.id,p);sessions.set(p.token,p);if(!r.host)r.host=p.id;p.expiry=setTimeout(()=>leave(p),12000);state(r);return send(res,200,{token:p.token,id:p.id,room:roster(r)});}
 const p=sessions.get(req.headers.authorization?.replace(/^Bearer /,''));if(!p)return send(res,401,{error:'Session expired'});const r=p.room;
 if(action==='leave'){leave(p);return send(res,200,{ok:true});}
 if(action==='start'){if(r.host!==p.id||!['lobby','final'].includes(r.phase)||r.players.size<2||[...r.players.values()].some(q=>!q.stream))return send(res,409,{error:'Host needs at least two connected players'});r.level=0;for(const q of r.players.values())q.score=0;begin(r);return send(res,200,{ok:true});}
 if(action==='move'||action==='finish'){if(r.phase!=='race'||d.round!==r.round||Date.now()<r.startAt)return send(res,409,{error:'Round not active'});if(action==='move'){if(Date.now()-(p.lastMove||0)<30)return send(res,200,{ok:true});if(!Number.isFinite(d.x)||!Number.isFinite(d.y)||Math.abs(d.x)>2000||Math.abs(d.y)>2000)return send(res,400,{error:'Invalid position'});p.lastMove=Date.now();p.pos={id:p.id,x:d.x,y:d.y,alive:d.alive===true,face:d.face===-1?-1:1};return send(res,200,{ok:true});}if(Date.now()-r.startAt<300)return send(res,409,{error:'Finish too early'});finish(r,p);return send(res,200,{ok:true});}
 return send(res,400,{error:'Unknown action'});
 }catch(e){if(!res.headersSent)send(res,400,{error:'Invalid request'});else res.end();}
});
setInterval(()=>{for(const r of rooms.values())if(r.phase==='race')broadcast(r,'positions',{round:r.round,players:[...r.players.values()].map(p=>p.pos).filter(Boolean)});},50).unref();
setInterval(()=>{for(const p of sessions.values())if(p.stream&&!p.stream.destroyed)p.stream.write(': heartbeat\n\n');},15000).unref();
server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('FableDevil server ready'));
