'use strict';
// Regression tests for the December 2026 abuse review: spoofed proxy addresses,
// room flooding, room-code scanning through resume, event spam, connection
// floods, hidden characters in names and one room's error stopping the clock.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {attachGateway} = require('../server/gateway');
const {GameRooms, normalizeName} = require('../server/rooms');

class FakeSocket {
  constructor(id,ip='192.168.1.99',forwarded) {this.id=id;this.events=new Map();this.out=[];this.rooms=new Set();this.disconnected=false;
    this.handshake={address:ip,headers:forwarded?{'x-forwarded-for':forwarded}:{}};this.request={headers:{host:'localhost:3000',...(forwarded?{'x-forwarded-for':forwarded}:{})},secure:false,socket:{remoteAddress:ip}};}
  on(name,fn) {this.events.set(name,fn);}
  join(code) {this.rooms.add(code);}
  leave(code) {this.rooms.delete(code);}
  emit(name,payload) {this.out.push({name,payload});}
  disconnect() {this.disconnected=true;}
  send(name,payload={}) {return new Promise(resolve=>{const h=this.events.get(name);if(!h)return resolve({ok:false,code:'NO_HANDLER'});h(payload,resolve);});}
}
class FakeIO {
  constructor() {this.connections=null;this.sockets={sockets:new Map()};this.broadcasts=[];}
  on(name,handler) {this.connections=handler;}
  connect(socket) {this.sockets.sockets.set(socket.id,socket);this.connections(socket);return socket;}
  to(code) {return {emit:(name,payload)=>this.broadcasts.push({code,name,payload})};}
  in(code) {return {socketsLeave:()=>{}};}
}
const fakeQRCode={toDataURL:async url=>`data:image/mock,${url}`};
let n=0;const id=()=>'s'+(++n);
function withRender(fn){return async()=>{process.env.RENDER='true';try{await fn();}finally{delete process.env.RENDER;}};}

test('Proxy: a forged left-hand X-Forwarded-For entry cannot dodge the per-address room cap', withRender(async()=>{
  const io=new FakeIO();const g=attachGateway(io,{QRCode:fakeQRCode});
  try{
    const results=[];
    for(let i=0;i<5;i++)results.push(await io.connect(new FakeSocket(id(),'10.0.0.1',`198.51.100.${i}, 203.0.113.9`)).send('room:create',{}));
    assert.equal(results.filter(r=>r.ok).length,3,'only three rooms from the one real address');
    assert.equal(results[3].code,'RATE');
    assert.equal(g.rooms.rooms.size,3);
  }finally{g.stop();}
}));

test('Rooms: home-network addresses are not capped at three rooms', async()=>{
  const io=new FakeIO();const g=attachGateway(io,{QRCode:fakeQRCode});
  try{
    for(let i=0;i<4;i++)assert.equal((await io.connect(new FakeSocket(id(),'192.168.1.20')).send('room:create',{})).ok,true);
  }finally{g.stop();}
});

test('Resume: a missing room and a wrong token give the same answer, and probing is rate limited', withRender(async()=>{
  const io=new FakeIO();const g=attachGateway(io,{QRCode:fakeQRCode});
  try{
    const tv=io.connect(new FakeSocket(id(),'10.0.0.1','203.0.113.20'));
    const {code}=await tv.send('room:create',{});
    const other=code==='ZZZZ'?'YYYY':'ZZZZ';
    const prober=io.connect(new FakeSocket(id(),'10.0.0.1','203.0.113.21'));
    const token='a'.repeat(32);
    const real=await prober.send('room:resume',{code,token,role:'host'});
    const fake=await prober.send('room:resume',{code:other,token,role:'host'});
    assert.equal(real.code,'AUTH');assert.equal(fake.code,'AUTH');assert.equal(real.message,fake.message);
    let limited=false;
    // Three sockets x 25 tries stays under each socket's event budget, so only the
    // per-address resume limit (60 a minute) can refuse them.
    let tries=0;
    for(let k=0;k<3&&!limited;k++){const s=io.connect(new FakeSocket(id(),'10.0.0.1','203.0.113.21'));for(let i=0;i<25&&!limited;i++){tries++;limited=(await s.send('room:resume',{code:other,token,role:'host'})).code==='RATE';}}
    assert.ok(tries>55&&tries<=62,`limit reached after about 60 tries (${tries})`);
    assert.ok(limited,'resume probes hit a rate limit');
  }finally{g.stop();}
}));

test('Spam: one connection firing events in a tight loop is throttled and then dropped', async()=>{
  const io=new FakeIO();const g=attachGateway(io,{QRCode:fakeQRCode});
  try{
    const tv=io.connect(new FakeSocket(id()));const {code}=await tv.send('room:create',{});
    const p=io.connect(new FakeSocket(id()));await p.send('room:join',{code,name:'Alice',avatarId:1});
    const before=io.broadcasts.length;let rate=0;
    for(let i=0;i<400;i++)if((await p.send('room:ready',{ready:i%2===0})).code==='RATE')rate++;
    assert.ok(rate>=300,`most spam refused (${rate})`);
    assert.ok(io.broadcasts.length-before<=120,'state is not re-broadcast for refused events');
    assert.equal(p.disconnected,true,'persistent spammer disconnected');
  }finally{g.stop();}
});

test('Connections: one public address may keep at most 20 sockets open', withRender(async()=>{
  const io=new FakeIO();const g=attachGateway(io,{QRCode:fakeQRCode});
  try{
    const socks=[];for(let i=0;i<22;i++)socks.push(io.connect(new FakeSocket(id(),'10.0.0.1','203.0.113.30')));
    assert.equal(socks.filter(s=>s.disconnected).length,2);
    socks[0].events.get('disconnect')();
    assert.equal(io.connect(new FakeSocket(id(),'10.0.0.1','203.0.113.30')).disconnected,false,'a freed slot can be reused');
  }finally{g.stop();}
}));

test('Names: hidden characters are refused but emoji sequences still work', ()=>{
  assert.throws(()=>normalizeName('Ali​ce'),{code:'NAME'});
  assert.throws(()=>normalizeName('‮ecila'),{code:'NAME'});
  assert.throws(()=>normalizeName('Bob'),{code:'NAME'});
  assert.equal(normalizeName('Sam 👩‍👩‍👧'),'Sam 👩‍👩‍👧');
  assert.equal(normalizeName('Zoë'),'Zoë');
});

test('Sweep: an error in one room does not stop other rooms expiring', ()=>{
  let now=0;const rooms=new GameRooms({now:()=>now});
  const a=rooms.create('tv-a').code,b=rooms.create('tv-b').code;
  for(const c of [a,b])rooms.rooms.get(c).hostSocketId=null;
  rooms.rooms.get(a).players=null; // simulate a corrupted room
  const log=console.error;console.error=()=>{};
  try{now=11*60_000;rooms.sweep();}finally{console.error=log;}
  assert.equal(rooms.rooms.has(b),false,'unjoined room with no TV freed after 10 minutes');
});

test('Sweep: rooms with players keep the longer one-hour grace', ()=>{
  let now=0;const rooms=new GameRooms({now:()=>now});
  const {code}=rooms.create('tv');rooms.join({code,name:'Alice',avatarId:1,socketId:'p'});
  rooms.rooms.get(code).hostSocketId=null;
  now=11*60_000;rooms.sweep();
  assert.equal(rooms.rooms.has(code),true);
});

test('Buzzer: the early settle sweep pushes changes in other rooms too', async()=>{
  const io=new FakeIO();const g=attachGateway(io,{QRCode:fakeQRCode});
  try{
    const tvA=io.connect(new FakeSocket(id()));const a=await tvA.send('room:create',{});
    const tvB=io.connect(new FakeSocket(id()));const b=await tvB.send('room:create',{});
    const pa=io.connect(new FakeSocket(id()));await pa.send('room:join',{code:a.code,name:'Alice',avatarId:1});
    // Make room B change on the next sweep, then trigger an early sweep from room A.
    const roomB=g.rooms.rooms.get(b.code);roomB.hostSocketId=null;roomB.updatedAt=0;
    g.rooms.rooms.get(a.code).board={showdown:{buzzWindowUntil:Date.now()+5}};
    const orig=g.rooms.inputGame,origState=g.rooms.state.bind(g.rooms);g.rooms.inputGame=()=>({});
    g.rooms.state=(c,...rest)=>c===a.code?{}:origState(c,...rest);
    const res=await pa.send('game:input',{value:'x',roundKey:1});assert.equal(res.ok,true,JSON.stringify(res));
    g.rooms.inputGame=orig;
    // Check inside the 250 ms regular sweep, so only the early settle can have done it.
    await new Promise(r=>setTimeout(r,40));
    g.rooms.state=origState;
    assert.ok(io.broadcasts.some(x=>x.code===b.code&&x.name==='room:closed'),'room B is told it closed');
  }finally{g.stop();}
});

test('Origin: Socket.IO refuses other websites but accepts its own pages', ()=>{
  const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','server','index.js'),'utf8');
  assert.match(src,/allowRequest:\(req,callback\)=>callback\(null,sameSiteOrigin\(req\)\)/);
});
