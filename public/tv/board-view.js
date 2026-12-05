'use strict';
class NogginBoardView {
  constructor(avatars,onHop,onDiceFx) {this.avatars=avatars;this.onHop=onHop;this.onDiceFx=onDiceFx;this.data=[];this.lastRevision=-1;this.animTimer=null;this.moveAnimating=false;this.pendingMove=null;this.diceTimers=[];this.diceSequence=0;this.diceKey=null;this.tokenGroup=null;this.latestState=null;this.lastCueKey=null;this.flashHandles=[];}
  async initialize() {
    const res=await fetch('/shared/board-data.json');if(!res.ok)throw Error('Board layout metadata missing.');
    this.data=await res.json();this.buildBoard();
    try{const h=await fetch('/shared/howto.json');this.howto=h.ok?await h.json():{};}catch{this.howto={};}
  }
  // Screen-space geometry for the 28-space trapezium (viewBox 1600×580).
  // The wide edge runs along the bottom, the narrow edge along the top, and a
  // Showdown sits on each of the four corners. The centre stays clear for the
  // hub, so no live tile is ever hidden. Space order comes from the server.
  positions() {
    const p={},BOTTOM=470,TOP=110,STEP=117,BL=[100,BOTTOM],TL=[330,TOP],TR=[1270,TOP],BR=[1500,BOTTOM];
    const lerp=(a,b,t)=>[Math.round(a[0]+(b[0]-a[0])*t),Math.round(a[1]+(b[1]-a[1])*t)];
    p[0]=[800,BOTTOM];
    for(let i=1;i<=5;i++)p[i]=[800-i*STEP,BOTTOM];        // bottom, heading left
    p[6]=BL;                                               // corner
    for(let i=7;i<=9;i++)p[i]=lerp(BL,TL,(i-6)/4);         // left side, climbing
    p[10]=TL;                                              // corner
    for(let i=11;i<=17;i++)p[i]=lerp(TL,TR,(i-10)/8);      // top, heading right
    p[18]=TR;                                              // corner
    for(let i=19;i<=21;i++)p[i]=lerp(TR,BR,(i-18)/4);      // right side, descending
    p[22]=BR;                                              // corner
    for(let i=23;i<=27;i++)p[i]=[1500-(i-22)*STEP,BOTTOM]; // bottom, back to START
    return p;
  }
  el(name,props={},text) {const e=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(props))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;}
  buildBoard() {
    const svg=document.getElementById('boardGraphic'),E=this.el.bind(this);
    svg.replaceChildren();this.points=this.positions();
    const defs=E('defs');
    const glow=E('filter',{id:'nogginTileGlow',x:'-80%',y:'-80%',width:'260%',height:'260%'});
    glow.append(E('feGaussianBlur',{stdDeviation:'8',result:'blur'}),E('feMerge',{}));
    // Tile colours are from the real board metadata, never the reference illustration.
    this.data.forEach(({type,color})=>{
      if(defs.querySelector('#arena-'+type))return;
      const g=E('linearGradient',{id:'arena-'+type,x1:'0%',x2:'18%',y1:'0%',y2:'100%'});
      g.append(E('stop',{offset:'0%','stop-color':'#ffffff','stop-opacity':'.64'}),E('stop',{offset:'35%','stop-color':color,'stop-opacity':'1'}),E('stop',{offset:'100%','stop-color':color,'stop-opacity':'.88'}));defs.append(g);
    });svg.append(defs);
    const pts=this.data.map(({index})=>this.points[index]).filter(Boolean);
    const d='M '+pts.map(p=>p.join(' ')).join(' L ')+' Z';
    // Opaque illuminated rail covers static artwork tiles so there are never
    // two conflicting board layouts. The stage painting remains behind it.
    svg.append(E('path',{d,fill:'none',stroke:'#020823','stroke-width':111,'stroke-linejoin':'round','stroke-linecap':'round',opacity:'.99'}));
    svg.append(E('path',{d,fill:'none',stroke:'#ffb644','stroke-width':105,'stroke-linejoin':'round','stroke-linecap':'round',opacity:'.95'}));
    svg.append(E('path',{d,fill:'none',stroke:'#0c1e56','stroke-width':94,'stroke-linejoin':'round','stroke-linecap':'round'}));
    svg.append(E('path',{d,fill:'none',stroke:'#ffe7a1','stroke-width':2.6,'stroke-linejoin':'round',opacity:'.78'}));
    svg.append(E('path',{d,fill:'none',stroke:'#ffe9a6','stroke-width':5,'stroke-linejoin':'round','stroke-dasharray':'3 17',opacity:'.94'}));
    const edge=E('g',{id:'boardSpaces'});
    this.data.forEach(({index,type,icon,label})=>{
      const xy=this.points[index];if(!xy)return;
      const [x,y]=xy;const show=type==='showdown',w=show?92:76,h=show?80:64;
      const g=E('g',{class:`board-space type-${type}`,transform:`translate(${x},${y})`});
      g.append(E('rect',{x:-w/2-4,y:-h/2-2,width:w+8,height:h+8,rx:14,fill:'#060e32',stroke:'#ffe69a','stroke-width':2.2}));
      g.append(E('rect',{x:-w/2,y:-h/2,width:w,height:h,rx:12,fill:`url(#arena-${type})`,stroke:show?'#fff9c0':'#fff2cc','stroke-width':2}));
      g.append(E('path',{d:`M ${-w/2+9} ${-h/2+7} H ${w/2-9}`,stroke:'#fff','stroke-opacity':'.48','stroke-width':2.5,'stroke-linecap':'round'}));
      g.append(E('text',{y:-2,class:'space-icon'},icon));
      g.append(E('text',{y:h/2-10,class:'space-number'},String(index+1)));
      g.append(E('title',{},`Space ${index+1}: ${label||type}`));
      edge.append(g);
    });svg.append(edge);
    this.routeLayer=E('g',{id:'directorRouteLayer','aria-hidden':'true'});svg.append(this.routeLayer);
    // Dedicated overlay follows the current player without changing the board geometry.
    this.activeSpaceSpotlight=E('g',{id:'activeSpaceSpotlight','aria-hidden':'true','pointer-events':'none'});svg.append(this.activeSpaceSpotlight);
    this.tokenGroup=E('g',{id:'boardTokens'});svg.append(this.tokenGroup);
  }
  renderShowdown(m,state){
    const panel=document.getElementById('challengePanel'),prompt=document.getElementById('challengePrompt'),options=document.getElementById('challengeChoices');
    panel.classList.remove('hidden');panel.classList.add('mini-on-tv','duel-on-tv');options.replaceChildren();
    document.getElementById('challengeType').textContent=m.kind==='tiebreak'?'★ SUDDEN DEATH ★':'★ CORNER SHOWDOWN ★';
    document.getElementById('challengeTitle').textContent=m.title.toUpperCase();
    prompt.textContent=m.question;prompt.classList.toggle('long-tv-prompt',String(m.question||'').length>85);
    this.clockAt=m.phase==='intro'?this.introClock(m):m.deadline;this.clockServer=state.serverNow;this.clockLocal=Date.now();
    const label=(text,cls='p4-ballot')=>{const x=document.createElement('div');x.className=cls;x.textContent=text;options.append(x);return x;};
    const names=m.participants.map(id=>state.players.find(p=>p.id===id)?.name||'Contestant');
    if(m.cheerCounts && Object.values(m.cheerCounts).some(Boolean)){
      const crowd=document.createElement('div');crowd.className='audience-meter';
      const total=Object.values(m.cheerCounts).reduce((a,b)=>a+b,0);
      crowd.setAttribute('aria-label',`${total} audience Spotlight Picks`);
      m.participants.forEach((id,index)=>{
        const count=m.cheerCounts[id]||0,line=document.createElement('div');line.className='audience-side';
        const text=document.createElement('span');text.textContent=`${names[index]} · ${count} ${count===1?'PICK':'PICKS'}`;
        const track=document.createElement('div');track.className='audience-track';
        const fill=document.createElement('div');fill.className='audience-fill';fill.style.width=`${total?100*count/total:0}%`;
        track.append(fill);line.append(text,track);crowd.append(line);
      });
      options.append(crowd);
    }
    if(m.phase==='intro'){const card=this.howToCard(m.kind,'showdown',state,'',m.participants);if(card){prompt.textContent='';options.append(card);this.readyStrip(m,state,options);if(m.kind!=='tiebreak')label(state.settings.rules==='showtime'?'AUDIENCE: PREDICT THE WINNER ON YOUR PHONE · EARN 1 DIRECTOR CUE':'AUDIENCE: PREDICT THE WINNER ON YOUR PHONE · +1 SPARK IF YOU’RE OUTSIDE THE TOP TWO','mini-preview');return;}
      if(m.kind!=='tiebreak')label(state.settings.rules==='showtime'?'AUDIENCE: PREDICT THE WINNER NOW · EARN 1 DIRECTOR CUE':'AUDIENCE: PREDICT THE WINNER NOW · +1 SPARK IF YOU’RE OUTSIDE THE TOP TWO','mini-preview');label(m.kind==='buzzer'?'BUZZ FIRST · ANSWER FAST':m.kind==='tug'?'FIRST TO PULL FIVE NOTCHES':m.kind==='bid'?'BID HOW MANY YOU CAN NAME · OR CHALLENGE':m.kind==='nerve'?'BANK BEFORE THE HIDDEN BUST':'CLOSEST NUMBER WINS','mini-preview');return;}
    if(m.kind==='buzzer'){
      const pts=m.participants.map(id=>m.display.points[id]);label(`${names[0]} ${pts[0]} : ${pts[1]} ${names[1]}`,'p4-big');
      label(`QUESTION ${m.round} OF ${m.totalRounds||5} · FIRST TO 3 · ${{reading:'READ TOGETHER · BUZZERS LOCKED',buzz:'BUZZ NOW!',answer:'FIRST BUZZER IS ANSWERING',pass:'SECOND CHALLENGER GETS A CHANCE',audience:'EVERYONE ELSE · RECAP ON YOUR PHONE',reveal:'ANSWER REVEAL'}[m.phase]}`);
      if(m.phase==='reveal'){
        label(m.display.answer,'p4-big');
        if(m.display.audienceNext)label('The challengers missed it. Everyone else will recap the same question for fun. No Sparks or duel points.');
        if(m.display.roomTotal)label(`The room got ${m.display.roomCorrect} of ${m.display.roomTotal} right. No Sparks or duel points.`);
        return;
      }
      if(m.phase==='audience')label('Pick the answer you just saw. This recap is unscored.');
      for(const c of m.display.choices||[])label(c,'showdown-choice');
    }else if(m.kind==='tug'){
      const rope=document.createElement('div');rope.className='duel-rope';const mark=document.createElement('span');mark.className='duel-knot';mark.style.left=`${50+m.display.rope*8}%`;rope.append(mark);options.append(rope);
      label(`${names[0]}   ◀ ${m.display.rope} ▶   ${names[1]}`,'p4-big');
      label('FIVE NOTCHES WINS · ONLY YOUR PHONE SEES YOUR SUM');
    }else if(m.kind==='bid'){
      label(`CURRENT BID: ${m.display.bid}`,'p4-big');
      label(m.phase==='auction'?`${state.players.find(p=>p.id===m.display.turnId)?.name||'Player'}: RAISE THE BID OR CHALLENGE!`:`${state.players.find(p=>p.id===m.display.bidderId)?.name||'Bidder'}: ${m.display.correct}/${m.display.bid} ANSWERS ACCEPTED`);
    }else if(m.kind==='nerve'){
      label(String(m.display.number),'nerve-counter');label(`${m.display.banks.length} OF ${m.participants.length} PLAYERS BANKED`);
      label('THE HIDDEN BUST POINT IS GETTING CLOSER!');
    }else if(m.kind==='tiebreak'){
      label(`${m.display.answered.length} OF ${m.participants.length} GUESSES IN`,'p4-big');
      label(`ANSWER IN ${m.display.unit||'A WHOLE NUMBER'} · CLOSEST WINS`);
      // Q1: the players know the replay is the last question and how a tie is settled.
      if((m.display.attempt||1)>1)label('FINAL REPLAY · STILL LEVEL? THE FIRST ANSWER IN WINS','mini-preview');
    }
  }

  renderPhase4(m,state,prompt,options){
    const span=(t,cls='')=>{const x=document.createElement('div');x.textContent=t;x.className=cls;options.append(x);return x;};
    const actor=state.players.find(p=>p.id===state.board.activeId);
    if(m.phase==='intro'){
      document.getElementById('challengeTitle').textContent=m.title.toUpperCase();
      const card=this.howToCard(m.id,m.category,state,m.rule);
      if(card){prompt.textContent='';options.append(card);this.readyStrip(m,state,options);return;}
      prompt.textContent=m.rule;
      span({'sketch-sabotage':'✎  DRAW · GUESS · SABOTAGE','noise-annoys':'🔊  MAKE THE SOUND!','caption-this':'✍  WRITE · THEN VOTE','fib-factory':'🎭  BLUFF · THEN FIND THE TRUTH','mind-meld':'♥  THINK AS ONE','majority-rules':'👥  PICK THE CROWD FAVOURITE','relay-sums':'➕  PASS THE BATON','bomb-squad':'✂  SHARE CLUES · DEFUSE'}[m.id],'mini-preview');this.readyStrip(m,state,options);return;
    }
    if(m.id==='sketch-sabotage'){
      prompt.textContent=`${actor?.name||'Artist'} draws · Category: ${m.display.category} · The Saboteur is hidden!`;
      const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=580;canvas.className='tv-sketch';const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,1000,580);ctx.strokeStyle='#162b4c';ctx.lineWidth=8;ctx.lineCap='round';ctx.lineJoin='round';
      for(const entry of m.display.strokes||[]){const p=entry.points;if(p.length<2)continue;ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]*.82857);for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1]*.82857);ctx.stroke();}
      canvas.dataset.strokeCount=String((m.display.strokes||[]).length);options.append(canvas);
    } else if(m.id==='noise-annoys'){
      prompt.textContent=`${actor?.name||'The host'} is performing a mystery sound aloud in the room.`;span('🎤   LISTEN CAREFULLY','mini-preview');
    }else if(m.id==='caption-this'){
      prompt.textContent=m.question;const faces=document.createElement('div');faces.className='caption-avatars';
      if(m.display.image){const pic=document.createElement('img');pic.className='caption-scene';pic.src=m.display.image;pic.alt=m.question;faces.append(pic);}
      else for(const avatarId of m.display.avatars||[]){const avatar=this.avatars.find(a=>a.id===avatarId);if(!avatar)continue;const img=document.createElement('img');img.src=avatar.think;img.alt=avatar.name;faces.append(img);}options.append(faces);
      if(m.phase==='vote')for(const c of m.display.options||[])span(`“${c}”`,'p4-ballot');else span(`${m.display.entryCount||0} CAPTIONS IN · ANONYMOUS VOTE NEXT`);
    }else if(m.id==='fib-factory'){
      prompt.textContent=m.question;if(m.phase==='vote')for(const c of m.display.options||[])span(c,'p4-ballot');else span(`${m.display.entryCount||0} FIBS IN · TRUTH IS HIDDEN`);
    }else if(m.id==='mind-meld'){
      // G6: every pair (and a group of three if numbers are odd) plays at once.
      prompt.textContent=m.question;const name=id=>state.players.find(p=>p.id===id)?.name||'Player';
      const groups=m.display.groups||[];
      if(!groups.length){const p=state.players.find(p=>p.id===m.display.partnerId);span(`${actor?.name||'Host'}  +  ${p?.name||'CHOOSING PARTNER'}`,'p4-big');}
      groups.forEach((g,i)=>{const done=(m.display.matched||[]).includes(i);const r=m.phase==='reveal'?(m.lastResult?.groups||[]).find(x=>x.ids.join()===g.join()):null;
        span(`${done?'✓ ':''}${g.map(name).join(' + ')}${r?` · ${r.words.join(' / ')}`:''}`,done?'p4-ballot meld-done':'p4-ballot');});
      span(`ATTEMPT ${m.round} OF ${m.totalRounds} · NO TALKING`);
    }else if(m.id==='majority-rules'){
      prompt.textContent=m.question;for(const c of m.display.options||[])span(c,'p4-ballot');span(`${m.answered.length}/${state.players.length} VOTES RECEIVED`);
    }else if(m.id==='relay-sums'){
      prompt.textContent='TWO TRAINS OF THOUGHT · SOLVE THE SUMS!';
      for(let team=0;team<2;team++){const id=m.display.activeIds[team],who=state.players.find(p=>p.id===id);span(`TEAM ${team+1}: ${m.display.progress[team]}/${m.display.totals[team]} · ${who?.name||'FINISHED'}`,'p4-ballot');}
    }else if(m.id==='bomb-squad'){
      prompt.textContent='SHARE PHONE CLUES · CUT FOUR WIRES · ENTER CODE';const wires=document.createElement('div');wires.className='p4-wires';
      for(const c of m.display.wires||[]){const d=document.createElement('span');d.textContent=m.display.cut.includes(c)?`✓ ${c}`:c;d.className='p4-wire '+c.toLowerCase()+(m.display.cut.includes(c)?' cut':'');wires.append(d);}options.append(wires);
      span(m.display.keypadReady?'WIRES CUT · ENTER THE FOUR-DIGIT CODE':'LISTEN TO YOUR TEAM · CUT THE RIGHT WIRE','p4-big');
    }
  }

  // The title card shown while a game's intro clock runs: category banner, three
  // animated "how to play" steps, and who is hosting (or who is duelling).
  shapeSvg(shape,word){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('class','shape-clash-tv');svg.setAttribute('role','img');svg.setAttribute('aria-label',`The word ${word} inside a ${shape.toLowerCase()}`);
    const star=Array.from({length:10},(_,i)=>{const r=i%2?20:46,a=-Math.PI/2+i*Math.PI/5;return `${(50+r*Math.cos(a)).toFixed(1)},${(53+r*Math.sin(a)).toFixed(1)}`;}).join(' ');
    const el=shape==='CIRCLE'?['circle',{cx:50,cy:50,r:43}]:shape==='SQUARE'?['rect',{x:9,y:9,width:82,height:82}]:shape==='TRIANGLE'?['polygon',{points:'50,6 95,92 5,92'}]:['polygon',{points:star}];
    const outline=document.createElementNS(ns,el[0]);for(const [k,v] of Object.entries(el[1]))outline.setAttribute(k,v);outline.setAttribute('class','shape-outline');
    const text=document.createElementNS(ns,'text');text.setAttribute('x','50');text.setAttribute('y',shape==='TRIANGLE'?'72':'57');text.setAttribute('text-anchor','middle');text.setAttribute('class','shape-word');text.textContent=word;
    svg.append(outline,text);return svg;
  }
  introClock(m){const r=m.ready;if(!r)return m.introUntil??m.deadline;return r.released?r.startsAt:null;}
  // READY CHECK strip: who has tapped GOT IT, plus a START NOW button for the host.
  readyStrip(m,state,options){
    const r=m.ready;if(!r)return;
    const countdown=document.getElementById('challengeCountdown');
    const strip=document.createElement('div');strip.className='ready-strip';
    if(r.released){strip.classList.add('go');strip.textContent='EVERYONE’S READY · HERE WE GO!';options.append(strip);return;}
    if(countdown)countdown.textContent='TAKE YOUR TIME';
    const title=document.createElement('div');title.className='ready-title';title.textContent='READ THE RULES, THEN TAP “GOT IT” ON YOUR PHONE';
    const row=document.createElement('div');row.className='ready-row';
    for(const id of m.participants||[]){
      const p=state.players.find(x=>x.id===id);if(!p)continue;
      const done=r.ids.includes(id),off=!done&&!r.waiting.includes(id);
      const chip=document.createElement('div');chip.className=`ready-chip${done?' done':''}${off?' off':''}`;
      const a=this.avatars.find(x=>x.id===p.avatarId);const img=document.createElement('img');img.src=a?.think||'';img.alt='';img.onerror=()=>{img.style.display='none';};
      const name=document.createElement('span');name.textContent=p.name;
      const mark=document.createElement('b');mark.textContent=done?'✓':off?'OFFLINE':'…';
      chip.append(img,name,mark);row.append(chip);
    }
    const go=document.createElement('button');go.type='button';go.className='ready-start';go.textContent='▶ START NOW';
    go.onclick=()=>{go.disabled=true;window.dispatchEvent(new CustomEvent('noggin:start-now'));};
    strip.append(title,row,go);options.append(strip);
  }
  howToCard(id,category,state,rule='',duelists=null){
    const entry=this.howto?.[id];
    // D8: Shape Clash has its own steps when the room is colour-blind safe.
    // G9: Classic uses classicSteps where Showtime adds a twist (Memory Lane, Count Flash).
    const steps=id==='colour-clash'&&state?.settings?.colourBlindSafe&&entry?.colourBlindSteps?entry.colourBlindSteps:state?.settings?.rules!=='showtime'&&entry?.classicSteps?entry.classicSteps:entry?.steps;if(!steps)return null;
    const card=document.createElement('div');card.className='howto-card';card.dataset.cat=category;
    // Ready-check taps redraw the panel; only animate the steps the first time.
    const cacheKey=`${id}|${category}|${state?.board?.roundNumber}|${state?.board?.turn}|${(duelists||[]).join(',')}`;
    if(this.howtoKey===cacheKey)card.classList.add('howto-static');this.howtoKey=cacheKey;
    const banner=document.createElement('div');banner.className='howto-banner';
    banner.textContent=category==='showdown'?(id==='tiebreak'?'★ NOGGIN-OFF ★':'★ SHOWDOWN ★'):`${({speed:'⚡',brain:'◆',create:'✎',together:'✚'})[category]||'★'} ${category.toUpperCase()} GAME`;
    const row=document.createElement('ol');row.className='howto-steps';
    steps.forEach(([icon,text],i)=>{const li=document.createElement('li');li.style.setProperty('--i',String(i));
      const n=document.createElement('span');n.className='howto-n';n.textContent=String(i+1);
      const ic=document.createElement('span');ic.className='howto-icon';ic.textContent=icon;ic.setAttribute('aria-hidden','true');
      const t=document.createElement('span');t.className='howto-text';t.textContent=text;li.append(n,ic,t);row.append(li);});
    card.append(banner,row);
    const who=document.createElement('div');who.className='howto-host';
    const face=p=>{const a=this.avatars.find(x=>x.id===p?.avatarId);const img=document.createElement('img');img.src=a?.think||'';img.alt='';img.onerror=()=>{img.style.display='none';};return img;};
    if(duelists?.length){const ps=duelists.map(id=>state.players.find(p=>p.id===id)).filter(Boolean);
      ps.forEach((p,i)=>{if(i)who.append(Object.assign(document.createElement('b'),{textContent:'VS',className:'howto-vs'}));who.append(face(p),Object.assign(document.createElement('span'),{textContent:p.name}));});}
    else{const host=state.players.find(p=>p.id===state.board?.activeId);if(host)who.append(face(host),Object.assign(document.createElement('span'),{textContent:`HOSTED BY ${host.name.toUpperCase()}`}));}
    if(who.childElementCount)card.append(who);
    card.setAttribute('aria-label',`${rule||'How to play'}: ${steps.map(s=>s[1]).join(', then ')}`);
    return card;
  }
  renderMini(m,state){
    const panel=document.getElementById('challengePanel');panel.classList.remove('hidden');panel.classList.add('mini-on-tv');
    document.getElementById('challengeType').textContent=`${m.category.toUpperCase()} · ROUND ${m.round}/${m.totalRounds}`;
    document.getElementById('challengeTitle').textContent=m.title.toUpperCase();
    const prompt=document.getElementById('challengePrompt'),options=document.getElementById('challengeChoices');
    prompt.textContent=m.question;prompt.classList.toggle('long-tv-prompt',String(m.question||'').length>85);options.replaceChildren();
    this.clockAt=m.phase==='intro'?this.introClock(m):m.deadline;this.clockServer=state.serverNow;this.clockLocal=Date.now();
    const span=(str,cls='')=>{const el=document.createElement('span');el.textContent=str;if(cls)el.className=cls;options.append(el);return el;};
    if(m.category==='create'||m.category==='together'){prompt.classList.remove('stroop-tv');prompt.style.color='';this.renderPhase4(m,state,prompt,options);return;}
    if(m.phase==='reveal'){
      document.getElementById('challengeTitle').textContent='★ ANSWER REVEAL ★';
      prompt.classList.remove('stroop-tv');prompt.style.color='';
      prompt.textContent=m.id==='close-call'?m.question:'ROUND '+m.round+' RESULTS';
      const result=m.lastRoundResult||{};
      const answer=result.answer;
      if(answer!==undefined)span(`ANSWER: ${typeof answer==='number'?answer.toLocaleString('en-GB'):answer}${result.unit?` ${result.unit}`:''}`,'p4-big');
      else span('ROUND COMPLETE','p4-big');
      const winners=(result.winners||[]).map(id=>state.players.find(p=>p.id===id)?.name).filter(Boolean);
      span(winners.length?`WINNERS: ${winners.join(' · ')}`:'NO ROUND WINNER','p4-ballot');
      // D7: Quick Draw shows each player's own reaction time.
      if(Array.isArray(result.reactions)&&result.reactions.length){
        const list=document.createElement('ol');list.className=result.reactions.length>4?'close-call-guesses many':'close-call-guesses';
        for(const r of result.reactions){const li=document.createElement('li');li.textContent=`${state.players.find(p=>p.id===r.id)?.name||'Player'}: ${(r.reactionMs/1000).toFixed(3)} s`;list.append(li);}
        options.append(list);return;
      }
      // Q8: Close Call shows every guess next to the true answer, closest first.
      if(Array.isArray(result.guesses)&&result.guesses.length){
        const list=document.createElement('ol');list.className=result.guesses.length>4?'close-call-guesses many':'close-call-guesses';
        for(const g of result.guesses){
          const li=document.createElement('li');const who=state.players.find(p=>p.id===g.id)?.name||'Player';
          li.textContent=`${who}: ${Number(g.guess).toLocaleString('en-GB')} ${result.unit||''} · ${g.distance===0?'SPOT ON!':`off by ${Number(g.distance).toLocaleString('en-GB')}`}`;
          list.append(li);
        }
        options.append(list);
        return; // the ranked list already fills the panel on a 720p TV
      }
      span(m.finalReveal?'FINAL SCORES NEXT':'NEXT ROUND IN A MOMENT','p4-ballot');return;
    }
    if(m.phase==='intro'){
      document.getElementById('challengeTitle').textContent=m.title.toUpperCase();
      const card=this.howToCard(m.id,m.category,state,m.rule);
      if(card){prompt.textContent='';options.append(card);this.readyStrip(m,state,options);return;}
      prompt.textContent=m.rule;
      const preview={'quick-draw':'WAIT…   ⚡ DRAW!','count-flash':'⚽ ⚽ ⚽ ⚽   →   ?','odd-spot':'●  ●  ◆  ●','colour-clash':'RED  ≠  BLUE','higher-lower':'12   →   ?','memory-lane':'●  ◆  ▲  ★','close-call':'❓  ≈  100','unscramble':'K  E  T  T  L  E'}[m.id];
      span(preview,'mini-preview');this.readyStrip(m,state,options);
      return;
    }
    if(m.id==='odd-spot'){
      const grid=document.createElement('div');grid.className='mini-tv-grid';m.display.grid.forEach((sym,i)=>{const e=document.createElement('span');e.className='odd-tv-cell';const icon=document.createElement('b');icon.textContent=sym;const style=m.display.styles?.[i];if(style?.rotation)icon.style.transform=`rotate(${style.rotation}deg)`;if(style?.scale)icon.style.transform=`scale(${style.scale})`;e.append(icon);grid.append(e);});options.append(grid);
    }else if(m.id==='colour-clash'&&m.display.mode==='shape'){
      // D8: Shape Clash — the shape word drawn inside a different outline shape.
      prompt.classList.remove('stroop-tv');prompt.style.color='';prompt.textContent='';
      options.append(this.shapeSvg(m.display.shape,m.display.word));
      span('TAP THE SHAPE YOU SEE — NOT THE WORD','mini-help shape-clash-help');
    }else if(m.id==='colour-clash'){
      prompt.classList.add('stroop-tv');prompt.style.color=({RED:'#ff7284',BLUE:'#78c7ff',GREEN:'#a5f480',YELLOW:'#ffe37a'})[m.display.ink];
    }else if(m.id==='higher-lower'){
      span('HIGHER ▲');span('LOWER ▼');
      const remaining=m.participants.filter(id=>!m.eliminated.includes(id)).length;span(`${remaining} SURVIVORS · TWO STRIKES TO GO OUT`,'mini-help');
    }else if(m.id==='unscramble'){
      span(`HINT: ${m.hint}`);if(m.display.clue)span(`CLUE: ${m.display.clue}`);
    }else if(m.id==='quick-draw'){
      span(m.phase==='wait'?'HOLD YOUR NERVE':'⚡ DRAW! ⚡','mini-signal');
    }else if(m.id==='count-flash'){
      if(m.phase==='flash'&&m.tvCue){const {icon,distractor,count,total,seed,icons,counts}=m.tvCue;let x=seed||1;const rand=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};
        const scene=document.createElement('div');scene.className='flash-scene flash-fakeout';
        const spots=Array.from({length:total},(_,i)=>i);for(let i=spots.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[spots[i],spots[j]]=[spots[j],spots[i]];}
        for(let i=0;i<total;i++){const el=document.createElement('span');el.textContent=icons&&counts?icons[i<counts[0]?0:i<counts[0]+counts[1]?1:2]:i<count?icon:distractor;const cell=spots[i];el.style.gridColumn=String(cell%6+1);el.style.gridRow=String(Math.floor(cell/6)+1);scene.append(el);}options.append(scene);
      }else span(`HOW MANY ${m.display.targetIcon||'TARGETS'} DID YOU SEE?`);
    }else if(m.id==='memory-lane'){
      const pads=document.createElement('div');pads.className='tv-memory-pads';const icons=['●','◆','▲','■','★','✦'];
      icons.forEach((name,i)=>{const el=document.createElement('span');el.className=`tv-pad pad-${i}`;el.textContent=name;pads.append(el);});options.append(pads);
      // Broadcasts rebuild the DOM, so memory cues must be scheduled against
      // SERVER timestamps, not against the instant this browser rendered.
      // This also resumes a paused sequence at the correct pad rather than
      // restarting the whole pattern or playing notes during a pause.
      if(m.tvCue&&m.phase==='flash'&&!state.board?.paused){
        const sequence=m.tvCue.sequence;
        const base=m.openAt-(1000+sequence.length*750);
        const serverTime=state.serverNow;
        sequence.forEach((pad,index)=>{
          const begin=base+1000+index*750,end=begin+560;
          const light=()=>{const item=pads.children[pad];if(item)item.classList.add('lit');this.onHop?.([.85,.96,1.09,1.22,1.37,1.54][pad]);};
          const dim=()=>{const item=pads.children[pad];if(item)item.classList.remove('lit');};
          if(end<=serverTime)return;
          if(begin<=serverTime){pads.children[pad]?.classList.add('lit');}
          else this.flashHandles.push(setTimeout(light,begin-serverTime));
          this.flashHandles.push(setTimeout(dim,end-serverTime));
        });
      }
      if(m.phase==='play')span(m.display.reverse?'⚠ FINAL ROUND: TAP THE PADS IN REVERSE ORDER':'REPEAT THE SEQUENCE ON YOUR PHONES');
    }else if(m.id==='close-call')span(`ANSWER IN ${m.display.unit||'A NUMBER'}`);
    prompt.classList.toggle('stroop-tv',m.id==='colour-clash');if(m.id!=='colour-clash')prompt.style.color='';
  }
  // Render only the newly accepted stroke; never rebuild the full TV screen.
  appendSketchStroke({roundKey, index, points}) {
    const mini = this.latestState?.board?.minigame;
    if (mini?.id !== 'sketch-sabotage' || mini.phase !== 'play' ||
        mini.roundKey !== roundKey || !Array.isArray(points) || points.length < 2) return;
    const canvas = document.querySelector('#challengeChoices canvas.tv-sketch');
    if (!canvas) return;
    const seen = Number(canvas.dataset.strokeCount || 0);
    if (index !== seen) return; // Out-of-order events recover on the next snapshot.
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1] * .82857);
    for (const point of points.slice(1)) ctx.lineTo(point[0], point[1] * .82857);
    ctx.stroke();
    canvas.dataset.strokeCount = String(seen + 1);
  }
  // True while the TV is still showing a die tumble or a token hopping. During
  // that time nothing that would give away the result is drawn: no verdict, no
  // score change, no question panel. The server waits for the same duration.
  presenting(){return Boolean(this.pendingMove||this.moveAnimating);}
  render(state) {
    this.latestState=state;
    this.flashHandles.forEach(clearTimeout);this.flashHandles=[];
    const b=state.board;if(!b)return;
    // Movement is replayed only for a NEW server-authoritative revision. Never
    // generate a number locally or restart the show when room:state repeats.
    const freshMove=b.lastMove?.revision!==undefined && b.lastMove.revision!==this.lastRevision;
    if(freshMove){
      clearTimeout(this.landingTimer);
      document.getElementById('landingFocus')?.classList.add('hidden');
      this.lastRevision=b.lastMove.revision;
      this.pendingMove=b.lastMove;
      this.paintTokens(state.players,{playerId:b.lastMove.playerId,position:b.lastMove.from});
      this.showDie([b.lastMove.die],true,()=>{
        if(this.pendingMove?.revision!==b.lastMove.revision)return;
        this.pendingMove=null;
        this.animateMove(b.lastMove,this.latestState?.players||state.players);
      },`move-${b.lastMove.revision}`);
    }
    const presenting=this.presenting();
    // G8: the CALL badge follows the current caller, but only once their token has landed.
    if(!presenting)this.callerShown=(b.step==='round_moving'?b.round?.callerId:b.roundGame?.callerId)||null;
    document.getElementById('stageTurn').textContent=b.lastOrders?`🍺 LAST ORDERS · ROUND ${b.roundNumber} OF ${b.totalRounds}`:`ROUND ${b.roundNumber} OF ${b.totalRounds}`;
    const target=document.getElementById('stageTarget');target.textContent=this.nextGameLabel(b,state);target.title=target.textContent;
    const actor=state.players.find(p=>p.id===b.activeId);
    const mover=presenting?state.players.find(p=>p.id===(this.pendingMove||this.movingMove)?.playerId)||actor:actor;
    document.getElementById('stageActive').textContent=b.paused?'⏸ SHOW PAUSED':b.step==='finished'?'THE SHOW IS OVER':`${mover?.name||'Contestant'} IS IN THE SPOTLIGHT`;
    document.getElementById('stageEvent').textContent=b.paused?'Show paused':presenting?`${mover?.name||'Contestant'} is on the move…`:b.step==='round_roll'?'EVERYONE ROLL NOW!':b.step==='round_moving'?(b.event?.text||'Moving contestants'):b.step==='await_roll'?`${actor?.name||'Contestant'} · roll the dice!`:b.event?.text||`${actor?.name||'Contestant'} · use your head!`;
    document.getElementById('stageHelp').textContent=b.paused?b.pauseReason:presenting?'Everyone, look at the TV.':'';
    document.getElementById('boardMessage').textContent=b.paused?'⏸ SHOW PAUSED':presenting?`🎲 ${mover?.name?.toUpperCase()||'ROLLING'}…`:b.step==='choose_route'?'🎬 DIRECTOR’S CUT · PICK A LANDING':
      b.step==='choose_game'?`🎮 ${actor?.name?.toUpperCase()||'CALLER'} PICKS: ${(b.gameOptions||[]).map(g=>g.name.toUpperCase()).join('  OR  ')}`:
      b.step==='choose_opponent'?`★ ${actor?.name?.toUpperCase()||'CHALLENGER'} PICKS A RIVAL`:b.step==='finished'?'★ WE HAVE A WINNER ★':b.step==='result'?b.result?.text:actor?`${actor.name.toUpperCase()} · ${b.step==='await_roll'?'ROLL THE DICE!':'USE YOUR HEAD'}`:'NOGGIN';
    // Scores stay as they were until the token has landed.
    if(!presenting)this.renderScores(state);
    const hero=document.getElementById('arenaActiveAvatar');
    if(hero){const img=this.avatars.find(a=>a.id===mover?.avatarId)?.think;
      hero.hidden=!img;if(img)hero.src=img;hero.alt=mover?`${mover.name} is the active contestant`:'';}
    const cue=document.getElementById('arenaBottomCue');
    if(cue){const actions={round_roll:'🎲 EVERYONE ROLL NOW',round_moving:'Everyone, look at the TV',await_roll:`${actor?.name||'Player'}, roll on your phone`,choose_die:'🎲 CHOOSE YOUR DIE',choose_route:'✦ PICK YOUR LANDING',choose_category:`${actor?.name}, pick a category`,choose_game:`${actor?.name}, pick a game`,choose_opponent:`${actor?.name}, pick a rival`,minigame:'Follow the round on the TV',showdown:'★ SHOWDOWN LIVE',result:'✦ THE VERDICT',finished:'🏆 SHOW COMPLETE'};
      cue.textContent=b.paused?'⏸ SHOW PAUSED':presenting?'🎲 ON THE MOVE':actions[b.step]||'★ USE YOUR HEAD';}

    const panel=document.getElementById('challengePanel'), c=presenting?null:b.challenge;
    const mini=presenting?null:b.minigame,duel=presenting?null:b.showdown;
    panel.classList.toggle('hidden',!c&&!mini&&!duel);
    panel.classList.toggle('mini-on-tv',Boolean(mini||duel));
    panel.classList.toggle('duel-on-tv',Boolean(duel));
    if(mini){this.renderMini(mini,state);}
    if(duel){this.renderShowdown(duel,state);}
    if(c){document.getElementById('challengeType').textContent=c.title;document.getElementById('challengeTitle').textContent=c.kind==='drain'?'FIVE-SECOND CHALLENGE':c.kind==='showdown'?'DUEL!':c.kind==='tiebreak'?'SUDDEN DEATH':'QUICK CHOICE';
      document.getElementById('challengePrompt').textContent=c.question;
      const options=document.getElementById('challengeChoices');options.replaceChildren();for(const a of c.choices){const el=document.createElement('span');el.textContent=a;options.append(el);}this.clockAt=c.deadline;this.clockServer=state.serverNow;this.clockLocal=Date.now();}
    else if(!mini&&!duel) this.clockAt=null;
    this.paintRouteOptions(b);
    if(presenting){document.getElementById('resultSpotlight')?.classList.add('hidden');}
    else this.renderResultSpotlight(b,state);
    if(!freshMove&&!presenting)this.paintTokens(state.players);
    if(!presenting){if(!b.lastMove?.detail)this.showExplainer(b,state);this.showStandings(b,state);}
    if(!freshMove && ['choose_die','choose_route'].includes(b.step)){
      this.showDie(b.rolls,true,null,`choice-${b.turn}-${b.activeId}-${b.rolls.join('-')}`,true,
        b.step==='choose_route'?'DIRECTOR’S CUT · PICK A LANDING':'CHOOSE YOUR DIE');
    }else if(!freshMove && !presenting && !['choose_die','choose_route'].includes(b.step))this.hideDie();
  }
  // G11: a one-line explainer the first time anyone lands on a special space (3 s).
  showExplainer(b,state){
    const el=document.getElementById('spaceExplainer'),x=b.explainer;if(!el)return;
    const key=x?`${x.type}-${x.until}`:'';
    if(!x||key===this.explainerKey||state.serverNow-x.until>15000)return;
    this.explainerKey=key;el.textContent=x.text;el.classList.remove('hidden');
    clearTimeout(this.explainerTimer);this.explainerTimer=setTimeout(()=>el.classList.add('hidden'),3000);
  }
  // G12: a 4 s standings sting before Last Orders: ranked avatars and Sparks.
  showStandings(b,state){
    const el=document.getElementById('standingsSting'),s=b.standings;if(!el)return;
    const key=s?String(s.until):'';
    if(!s||key===this.standingsKey||state.serverNow>=s.until)return;
    this.standingsKey=key;el.replaceChildren();
    const h=document.createElement('h2');h.textContent='🍺 LAST ORDERS · THE STANDINGS';
    const list=document.createElement('ol');
    for(const r of s.ranks){const p=state.players.find(x=>x.id===r.id);if(!p)continue;
      const li=document.createElement('li');const img=document.createElement('img');img.alt='';img.src=this.avatars.find(a=>a.id===p.avatarId)?.think||'';img.onerror=()=>{img.style.display='none';};
      const name=document.createElement('span');name.textContent=p.name;const sparks=document.createElement('strong');sparks.textContent=`✦ ${r.sparks}`;
      li.append(img,name,sparks);list.append(li);}
    const line=document.createElement('p');line.textContent=s.line;
    el.append(h,list,line);el.classList.remove('hidden');
    clearTimeout(this.standingsTimer);this.standingsTimer=setTimeout(()=>el.classList.add('hidden'),Math.max(1000,s.until-state.serverNow));
  }
  // Called when a token finishes hopping: draw everything the move was hiding.
  presentationDone(){this.movingMove=null;if(this.latestState&&!this.presenting()){this.render(this.latestState);this.onPresented?.();}}
  // What the round is building towards: shown permanently in the stage bar.
  nextGameLabel(b,state){
    const cat=b.roundGame?.category,host=state.players.find(p=>p.id===b.roundGame?.callerId);
    if(b.step==='finished')return 'THE SHOW IS OVER';
    if(b.stage==='noggin-off')return '★ NOGGIN-OFF ★';
    if(b.stage==='round-game')return `ROUND GAME · ${(b.minigame?.category||cat||'').toUpperCase()}`;
    if(b.step==='round_moving'&&b.round?.callerId){const c=state.players.find(p=>p.id===b.round.callerId);if(c)return `CALL: ${c.name.toUpperCase()}`;}
    if(host&&!cat)return `NEXT: HOST ${host.name.toUpperCase()} (STOLE THE CALL)`;
    if(!cat||!host)return 'NEXT GAME: NOT CALLED YET';
    return `${b.roundGame.locked?'🔒 ':''}NEXT: ${cat.toUpperCase()} · HOST: ${host.name.toUpperCase()}`;
  }
  // THE VERDICT podium: everyone whose Sparks changed, biggest gain first, with
  // their win or lose face and the change in big type. Up to five faces.
  renderResultSpotlight(b,state){
    const root=document.getElementById('resultSpotlight');if(!root)return;
    const show=b.step==='result'||b.step==='finished';root.classList.toggle('hidden',!show);
    if(!show)return;
    const winnerIds=b.step==='finished'?b.winnerIds:(b.result?.winners||[]);
    const deltas=b.step==='finished'?{}:(b.result?.deltas||{});
    const key=[b.step,b.turn,(b.result?.text||''),winnerIds.join(','),JSON.stringify(deltas)].join('|');
    if(root.dataset.key===key)return;
    root.dataset.key=key;root.replaceChildren();
    const makeFace=(p,mood,change)=>{const a=this.avatars.find(item=>item.id===p.avatarId);
      const portrait=document.createElement('figure');portrait.className=`spotlight-contestant ${mood==='win'?'champion':'runnerup'}`;
      const pic=document.createElement('img');pic.src=a?.images?.[mood]||a?.think||'';pic.alt=p.name;pic.onerror=()=>{pic.style.display='none';};
      const name=document.createElement('figcaption');name.textContent=p.name;
      portrait.append(pic,name);
      if(change){const chip=document.createElement('strong');chip.className=`spotlight-delta ${change>0?'gain':'loss'}`;chip.textContent=`${change>0?'+':'−'}${Math.abs(change)} ✦`;portrait.append(chip);}
      return portrait;};
    let cast=[];
    if(b.step==='finished')cast=state.players.filter(p=>winnerIds.includes(p.id)).map(p=>({p,mood:'win',change:0}));
    else cast=Object.entries(deltas).map(([id,change])=>({p:state.players.find(x=>x.id===id),change})).filter(x=>x.p)
      .sort((x,y)=>y.change-x.change||x.p.seat-y.p.seat).map(x=>({...x,mood:x.change>0||winnerIds.includes(x.p.id)?'win':'lose'}));
    if(!cast.length){const p=state.players.find(x=>winnerIds.includes(x.id))||state.players.find(x=>x.id===b.activeId);if(p)cast=[{p,mood:winnerIds.includes(p.id)?'win':'lose',change:0}];}
    cast=cast.slice(0,5);
    const label=document.createElement('div');label.className='spotlight-kicker';label.textContent=b.step==='finished'?'★ GRAND FINALE ★':b.lastOrders?'🍺 LAST ORDERS · THE VERDICT':'✦ THE VERDICT ✦';
    const faces=document.createElement('div');faces.className=`spotlight-faces cast-${cast.length}`;
    for(const c of cast)faces.append(makeFace(c.p,c.mood,c.change));
    const lead=cast[0],leadAvatar=this.avatars.find(a=>a.id===lead?.p.avatarId);
    const quote=document.createElement('div');quote.className='spotlight-quote';
    const line=leadAvatar?.banter?.[lead?.mood==='win'?'win':'lose'];quote.textContent=line?`${lead.p.name}: “${line}”`:'';
    const summary=document.createElement('div');summary.className='spotlight-copy';summary.textContent=b.result?.text||b.event?.text||'The verdict is in!';
    if(b.result?.ballot){
      const prompt=document.createElement('h2');prompt.textContent=b.result.ballot.prompt;
      const entries=document.createElement('div');entries.className='ballot-entries';
      for(const line of b.result.ballot.lines){const p=document.createElement('p');p.textContent=line;entries.append(p);}
      root.append(label,prompt,entries,summary);
    }else root.append(label,faces,quote,summary);
  }
  paintRouteOptions(b){
    if(!this.routeLayer)return;this.routeLayer.replaceChildren();
    if(b.step!=='choose_route')return;
    const shown=new Set();for(const o of b.routeOptions||[]){if(shown.has(o.landing))continue;shown.add(o.landing);const xy=this.points[o.landing];if(!xy)continue;
      const g=this.el('g',{class:`route-hint ${o.cost?'route-cost':'route-free'}`,transform:`translate(${xy[0]},${xy[1]})`});
      g.append(this.el('circle',{r:51,fill:'none',stroke:o.cost?'#ff8bbc':'#ffffff','stroke-width':6,'stroke-dasharray':o.cost?'9 6':'none'}));
      this.routeLayer.append(g);}
  }
  renderScores(state){const root=document.getElementById('scoreboard');root.replaceChildren();const b=state.board;
    state.players.forEach((p,index)=>{const avatar=this.avatars.find(a=>a.id===p.avatarId);const item=document.createElement('div');item.className=`score-seat ${b.leaderIds.includes(p.id)?'leader':''} ${p.id===b.activeId?'on-turn':''}`;
    const split=Math.ceil(state.players.length/2);const sideIndex=index<split?index:index-split;
    item.style.gridColumn=String(index<split?5-split+sideIndex:6+sideIndex);
    const img=document.createElement('img');img.src=(b.step==='finished'&&b.winnerIds.includes(p.id)?avatar?.images?.win:b.step==='result'?((b.result?.winners?.includes(p.id)||(b.result?.deltas?.[p.id]||0)>0)?avatar?.images?.win:(b.result?.deltas?.[p.id]||0)<0?avatar?.images?.lose:avatar?.think):avatar?.think)||'';img.alt='';img.onerror=()=>{img.style.display='none';};
    const label=document.createElement('span');label.textContent=p.name;const count=document.createElement('strong');count.textContent=`✦ ${p.sparks}${state.settings.rules==='showtime'?` · 🎬 ${p.cues||0}`:''}`;const top=Math.max(1,...state.players.map(x=>x.sparks||0));const meter=document.createElement('div');meter.className='spark-meter';meter.setAttribute('role','progressbar');meter.setAttribute('aria-label',`${p.name}: ${p.sparks} Sparks, leader has ${top}`);meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax',String(top));meter.setAttribute('aria-valuenow',String(p.sparks));
    const bar=document.createElement('i');bar.style.width=`${Math.round(p.sparks/top*100)}%`;meter.append(bar);
    item.append(img,label,count,meter);root.append(item);});
  }
  paintTokens(players,override=null){
    if(!this.tokenGroup)return;
    const E=this.el.bind(this),activeId=this.latestState?.board?.activeId;
    // Illuminate the occupied square so viewers can follow the action from a sofa.
    // During a move, use the same temporary position as the animated player token.
    this.activeSpaceSpotlight?.replaceChildren();
    const activePlayer=players.find(p=>p.id===activeId);
    if(activePlayer&&this.activeSpaceSpotlight){
      const pos=override?.playerId===activePlayer.id?override.position:activePlayer.position;
      const point=this.points[pos];
      if(point){
        const [x,y]=point,corner=this.data[pos]?.type==='showdown';
        const w=corner?104:88,h=corner?92:76;
        this.activeSpaceSpotlight.append(
          E('rect',{x:x-w/2-7,y:y-h/2-7,width:w+14,height:h+14,rx:20,fill:'#ffdf73','fill-opacity':'.16',stroke:'#fff3ab','stroke-width':6}),
          E('rect',{x:x-w/2-14,y:y-h/2-14,width:w+28,height:h+28,rx:25,fill:'none',stroke:'#ffe270','stroke-opacity':'.75','stroke-width':3,'stroke-dasharray':'8 7'})
        );
      }
    }
    this.tokenGroup.replaceChildren();this.frontToken=null;
    const grouped=new Map();players.forEach(p=>{const position=override?.playerId===p.id?override.position:p.position;const list=grouped.get(position)||[];list.push({...p,position});grouped.set(position,list);});
    const rings=['#ffd968','#74f0eb','#ffa8c9','#a5ff88','#e0b2ff','#ffb178','#92baff','#fffcba'];
    for(const [pos,list] of grouped)for(let j=0;j<list.length;j++){
      const p=list[j],point=this.points[pos];if(!point)continue;
      const cols=Math.min(4,list.length),row=Math.floor(j/4),col=j%4;
      // Larger portraits keep players recognisable from the sofa. Spread shared
      // spaces across two rows so the pictures do not hide one another.
      const dx=(col-(Math.min(cols,list.length-row*4)-1)/2)*47;
      const dy=-58-row*49;const active=p.id===activeId,r=active?34:27;
      const g=E('g',{class:`stage-token ${active?'active-token':''}`,transform:`translate(${point[0]+dx},${point[1]+dy})`});
      const avatar=this.avatars.find(a=>a.id===p.avatarId);
      if(active)g.append(E('circle',{r:r+5,fill:'#ffed82',opacity:'.32'}));
      const clipId=`token-clip-${p.seat}`;
      const clip=E('clipPath',{id:clipId});clip.append(E('circle',{r:r-2}));g.append(clip);
      if(avatar?.think)g.append(E('image',{href:avatar.think,x:-r+2,y:-r+2,width:2*r-4,height:2*r-4,preserveAspectRatio:'xMidYMid slice','clip-path':`url(#${clipId})`}));
      else g.append(E('circle',{r:r-2,fill:'#28345d'}));
      g.append(E('circle',{r:r-1,fill:'none',stroke:rings[(p.seat-1)%8],'stroke-width':active?4:3}));
      if(p.id===this.callerShown){const badge=E('g',{class:'call-badge',transform:`translate(0,${r+9})`});badge.append(E('rect',{x:-24,y:-11,width:48,height:20,rx:10}));badge.append(E('text',{x:0,y:4,'text-anchor':'middle'},'CALL'));g.append(badge);}
      g.append(E('title',{},`${p.name}, space ${pos+1}${p.id===this.callerShown?' — has the call':''}`));
      this.tokenGroup.append(g);
      if(active)this.frontToken=g;
    }
    if(this.frontToken)this.tokenGroup.append(this.frontToken);
  }
  // Every 3D die has six physical faces. This is presentation only: the final
  // value is always read from the authoritative server state.
  createDie(value){
    const outer=document.createElement('div');outer.className='noggin-die-wrap';
    const cube=document.createElement('div');cube.className='noggin-die';
    const faces=[['front',1],['back',6],['right',3],['left',4],['top',2],['bottom',5]];
    const pips={1:[5],2:[1,9],3:[1,5,9],4:[1,3,7,9],5:[1,3,5,7,9],6:[1,3,4,6,7,9]};
    for(const [direction,faceValue] of faces){
      const face=document.createElement('div');face.className=`noggin-die-face die-${direction}`;
      for(const n of pips[faceValue]){
        const dot=document.createElement('i');dot.className='noggin-pip';
        dot.style.gridColumn=String((n-1)%3+1);dot.style.gridRow=String(Math.ceil(n/3));face.append(dot);
      }
      cube.append(face);
    }
    outer.append(cube);outer.dataset.result=String(value);
    return {outer,cube};
  }
  // Return the orientation which leaves the required face towards the audience.
  dieAngles(n){return ({1:[0,0],2:[-90,0],3:[0,-90],4:[0,90],5:[90,0],6:[0,180]})[n]||[0,0];}
  clearDiceTimers(){for(const id of this.diceTimers)clearTimeout(id);this.diceTimers=[];}
  showDie(numbers,tumble,onReveal=null,key=null,persist=false,customLabel=''){
    if(!Array.isArray(numbers)||!numbers.length)return;
    const values=numbers.filter(n=>Number.isInteger(n)&&n>=1&&n<=6);
    if(values.length!==numbers.length)return;
    const box=document.getElementById('diceOverlay');const tray=document.getElementById('diceTray');
    const text=document.getElementById('diceInfo');if(!box||!tray||!text)return;
    const identity=key||`roll-${numbers.join('-')}`;
    if(identity===this.diceKey&&!box.classList.contains('hidden'))return;
    this.diceKey=identity;
    this.clearDiceTimers();const seq=++this.diceSequence;
    const reduced=document.documentElement.classList.contains('reduce-motion')||
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const animate=Boolean(tumble&&!reduced);
    const dice=values.map(value=>this.createDie(value));
    tray.replaceChildren(...dice.map(d=>d.outer));
    tray.classList.toggle('double-roll',values.length===2);
    box.classList.remove('hidden');box.classList.toggle('dice-is-rolling',animate);
    text.textContent=animate?'ROLLING THE DICE…':(customLabel|| (values.length===2?'CHOOSE YOUR DIE':`IT'S A ${values[0]}!`));
    box.setAttribute('aria-label',`Dice roll: ${animate?'rolling':values.join(' and ')}`);
    for(const [i,{cube}] of dice.entries()){
      const [x,y]=this.dieAngles(values[i]);
      cube.style.transform=`rotateX(${x}deg) rotateY(${y}deg)`;
      if(animate&&typeof cube.animate==='function'){
        // Extra whole rotations keep the final face mathematically identical.
        cube.animate([
          {transform:'rotateX(-30deg) rotateY(22deg) rotateZ(-10deg) scale(.8)',offset:0},
          {transform:`rotateX(${390+x}deg) rotateY(${470+y}deg) rotateZ(32deg) scale(1.16)`,offset:.43},
          {transform:`rotateX(${790+x}deg) rotateY(${740+y}deg) rotateZ(-14deg) scale(.95)`,offset:.75},
          {transform:`rotateX(${1080+x}deg) rotateY(${1080+y}deg) rotateZ(0deg) scale(1)`,offset:1}
        ],{duration:1120+i*120,easing:'cubic-bezier(.21,.62,.28,1)',fill:'none'});
      }
    }
    this.onDiceFx?.('start');
    const finish=()=>{
      if(seq!==this.diceSequence)return;
      box.classList.remove('dice-is-rolling');
      text.textContent=customLabel?(values.length===2?`${customLabel} · ${values.join(' OR ')}`:customLabel):(values.length===2?`YOU ROLLED ${values[0]} & ${values[1]}`:`IT'S A ${values[0]}!`);
      box.setAttribute('aria-label',`Dice roll: ${values.join(' and ')}`);
      this.onDiceFx?.('land');
      onReveal?.();
      if(!persist)this.diceTimers.push(setTimeout(()=>{if(seq===this.diceSequence)this.hideDie();},650));
    };
    this.diceTimers.push(setTimeout(finish,animate?1240:0));
  }
  hideDie(){
    const box=document.getElementById('diceOverlay');if(!box)return;
    box.classList.add('hidden');box.classList.remove('dice-is-rolling');
    this.clearDiceTimers();this.diceSequence++;this.diceKey=null;
  }
  showLanding(move,players){
    const el=document.getElementById('landingFocus');
    const player=players.find(p=>p.id===move.playerId);
    if(!el||!player){this.presentationDone();return;}
    this.hideDie();
    const tile=this.data[move.to];
    el.replaceChildren();
    const img=document.createElement('img');img.alt='';img.src=this.avatars.find(a=>a.id===player.avatarId)?.think||'';
    const copy=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('p');
    title.textContent=`${player.name} landed on ${tile?.label||'space '+(move.to+1)}`;
    detail.textContent=move.detail||'';
    copy.append(title,detail);el.append(img,copy);el.classList.remove('hidden');
    this.moveAnimating=true;this.movingMove=move;
    clearTimeout(this.landingTimer);
    this.landingTimer=setTimeout(()=>{el.classList.add('hidden');this.moveAnimating=false;this.presentationDone();},2000);
  }
  animateMove(move,players){
    clearInterval(this.animTimer);
    if(document.documentElement.classList.contains('reduce-motion')||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      this.moveAnimating=false;this.paintTokens(this.latestState?.players||players);this.showLanding(move,players);return;
    }
    this.moveAnimating=true;this.movingMove=move;let step=0;
    this.paintTokens(players,{playerId:move.playerId,position:move.from});
    this.animTimer=setInterval(()=>{
      if(step>=move.path.length){clearInterval(this.animTimer);this.moveAnimating=false;this.paintTokens(this.latestState?.players||players);this.showLanding(move,players);return;}
      this.paintTokens(this.latestState?.players||players,{playerId:move.playerId,position:move.path[step++]});
      this.onHop?.(1+step*.085);
    },150);
  }
  updateClock(){if(this.latestState?.board?.paused){document.getElementById('challengeCountdown').textContent='⏸ CLOCK PAUSED';return;}if(this.clockAt){const remain=Math.max(0,Math.ceil((this.clockAt-(this.clockServer+Date.now()-this.clockLocal))/1000));document.getElementById('challengeCountdown').textContent=`${remain} SECONDS REMAINING`;}}
}
window.NogginBoardView=NogginBoardView;
