'use strict';
(async () => {
  const U = window.Noggin;
  const $ = U.el;
  const sessionKey = 'noggin-tv-session-v1';
  const socket = io({reconnection:true,reconnectionDelay:500,reconnectionDelayMax:3000});
  let avatars = [], activeRoom = null, priorCount = 0, boardView = null, currentState = null;
  const audio=new window.NogginSound();window.NogginTVAudio=audio;let lastFxKey='',pendingFx=null,beatFor=null,beatDone=false,beatSkip=false;
  const message = $('message');

  function error(text) {
    message.textContent = text;
    message.classList.toggle('hidden', !text);
  }
  function setConnected(value) {
    $('offline').classList.toggle('hidden', value);
    $('connectionLabel').textContent = value ? 'ON AIR' : 'OFFLINE';
    $('tvConnectionDot').classList.toggle('online', value);
    for (const el of document.querySelectorAll('.controls button,.controls select,.controls input')) {
      if (el.id === 'stageReady') continue;
      el.disabled = !value;
    }
    if (!value) $('stageReady').disabled = true;
  }
  const playSound=(pitch=1)=>audio.beep(550*pitch,.11,'sine');
  $('soundVolume').value=String(Math.round(audio.volume*100));
  $('soundVolume').oninput=e=>audio.setVolume(Number(e.target.value)/100);
  $('musicVolume').value=String(Math.round(audio.musicVolume*100));
  $('musicVolume').oninput=e=>audio.setMusicVolume(Number(e.target.value)/100);
  function updateMusicButton(){const on=!audio.musicMuted;$('musicButton').textContent=on?'♫ Music on':'♫ Music off';$('musicButton').setAttribute('aria-pressed',String(on));}
  $('musicButton').onclick=()=>{audio.setMusicMuted(!audio.musicMuted);updateMusicButton();};updateMusicButton();
  function updateSoundButton(){$('soundButton').textContent=!audio.enabled?'▶ Enable sound':audio.muted?'♫ Unmute TV':'♫ Mute TV';}
  $('soundButton').onclick=async()=>{try{const wasEnabled=audio.enabled;await audio.unlock();audio.setMuted(wasEnabled?!audio.muted:false);if(!audio.muted){audio.play('sfx-join');audio.startMusic(currentState?.phase==='lobby'?'lobby':currentState?.board?.step==='minigame'||currentState?.board?.step==='showdown'?'tension':'board');}updateSoundButton();}catch{error('Your browser blocked sound. Click the button again.');}};
  updateSoundButton();
  // A genuine key or pointer gesture may unlock Web Audio; browsers still decide.
  function enableSoundOnGesture() {
    if (audio.enabled || audio.muted === true && U.storageGet('noggin-muted') === 'true') return;
    audio.unlock().then(() => {
      audio.setMuted(false);
      updateSoundButton();
      audio.startMusic(currentState?.phase === 'lobby' ? 'lobby' : 'board');
    }).catch(() => {});
  }
  window.addEventListener('pointerdown',enableSoundOnGesture,{passive:true});
  window.addEventListener('keydown',enableSoundOnGesture);

  function showConfetti(){if(document.documentElement.classList.contains('reduce-motion'))return;
    const root=$('showFx');if(!root)return;root.replaceChildren();const colours=['#ffe478','#72ecf0','#ff7799','#c9a1ff','#a6f67a'];
    for(let i=0;i<65;i++){const bit=document.createElement('i');bit.className='confetti-bit';bit.style.left=`${(i*37)%100}%`;bit.style.setProperty('--bit',colours[i%colours.length]);bit.style.setProperty('--duration',`${2+(i%10)*.17}s`);root.append(bit);}
    setTimeout(()=>root.replaceChildren(),4200);
  }
  // Sound, voice and confetti for each new moment of the show. Held back while the
  // TV is still rolling the die or hopping a token, then fired the moment it lands.
  let lastVoiceKey='',lastRoundSaid=0,welcomed=false;
  function gameFx(state){const b=state.board;if(!b)return;
    if(boardView?.presenting()){pendingFx=state;return;}
    const key=[state.phase,b.step,b.turn,b.event?.text,b.minigame?.id,b.minigame?.roundKey,b.minigame?.phase,b.showdown?.kind,b.showdown?.phase].join('|');
    if(key===lastFxKey)return;lastFxKey=key;
    if(b.step==='showdown'&&b.showdown?.phase==='intro')audio.play('sfx-showdown');
    if(b.step==='minigame'&&b.minigame?.phase==='intro')audio.play('sfx-reel');
    // Q8: a short sting as each answer is revealed.
    if(b.step==='minigame'&&b.minigame?.phase==='reveal')audio.play('sfx-reel-stop');
    if(b.step==='result'){
       const deltas=Object.values(b.result?.deltas||{}),gain=Math.max(0,...deltas),loss=deltas.some(d=>d<0);
       const won=(b.result?.winners||[]).length>0||gain>0;
       if(won)audio.play('sfx-spark-gain');else if(loss)audio.play('sfx-crowd-aww');
       if(won&&gain>=3)showConfetti();else if(loss&&!document.documentElement.classList.contains('reduce-motion')){
         const board=$('boardCentre');board.classList.add('screen-shake');setTimeout(()=>board.classList.remove('screen-shake'),350);
       }
    }
    if(b.step==='finished'){audio.interruptVoice();audio.stopMusic();audio.play('mus-victory');showConfetti();}
    if(b.step==='await_roll'||b.step==='round_roll')audio.startMusic('board');
    if((b.step==='showdown'||b.step==='minigame')&&!audio.muted)audio.startMusic('tension');
    hostVoice(state);
  }
  function hostVoice(state){const b=state.board,say=(id,fb)=>audio.say(id,fb);
    const vkey=[b.step,b.turn,b.roundNumber,b.minigame?.id,b.minigame?.phase,b.showdown?.kind,b.showdown?.phase,b.result?.text].join('|');
    if(vkey===lastVoiceKey)return;lastVoiceKey=vkey;
    const newRound=(b.step==='round_roll'||(b.step==='await_roll'&&b.turnInRound===0))&&b.roundNumber!==lastRoundSaid;
    if(newRound){lastRoundSaid=b.roundNumber;
      if(!welcomed&&b.roundNumber===1){welcomed=true;say('welcome');return;}
      say(b.lastOrders?'last-orders':'round-start');return;}
    if(b.step==='minigame'&&b.minigame?.phase==='intro'){say(`game-${b.minigame.id}`,'game');return;}
    if(b.step==='showdown'&&b.showdown?.phase==='intro'){say(b.showdown.kind==='tiebreak'?'noggin-off':`showdown-${b.showdown.kind}`,'showdown');return;}
    if(b.step==='choose_category'){say('wildcard');return;}
    if(b.step==='challenge'&&b.challenge?.kind==='drain'){say('brain-drain');return;}
    if(b.step==='finished'){say('winner');return;}
    if(b.step==='result'){
      const type=boardView?.data?.[b.landing]?.type,deltas=Object.values(b.result?.deltas||{}),gain=Math.max(0,...deltas);
      const fromMove=b.lastMove&&b.stage!=='round-game'&&!b.round;
      if(fromMove&&['applause','pickpocket','steal','lift'].includes(type)){say(type);return;}
      if(gain>=3){say('verdict-big','verdict-gain');return;}
      if(gain>0){say('verdict-gain');return;}
      if(deltas.some(d=>d<0))say('verdict-loss');
    }
  }
  function drawRoster(state) {
    const area = $('roster');
    const previous = new Map([...area.querySelectorAll('img[data-owner]')].map(img => [img.dataset.owner, img]));
    area.replaceChildren();
    const bySeat = new Map(state.players.map(p => [p.seat,p]));
    for (let seat = 1; seat <= 8; seat++) {
      const p = bySeat.get(seat);
      const card = document.createElement('div');
      card.className = `seat ${p ? 'filled' : ''} ${p?.ready ? 'ready' : ''} ${p && !p.online ? 'offline' : ''}`;
      if (p) {
        const avatar = avatars.find(a => a.id === p.avatarId);
        if (avatar) {
          const owner = JSON.stringify([state.code, p.id, avatar.id]);
          const img = previous.get(owner) || document.createElement('img');
          if (!previous.has(owner)) {
            img.src = avatar.think;
            img.alt = avatar.name;
            img.dataset.owner = owner;
            img.dataset.avatar = avatar.id;
          }
          img.onerror = () => {img.remove();const circle=document.createElement('span');circle.className='placeholder';circle.textContent=U.initials(p.name);card.prepend(circle);};
          card.append(img);
        }
        const name = document.createElement('div');name.className='seat-label';name.textContent=p.name;card.append(name);
        const label = document.createElement('span');label.className='seat-detail';label.textContent=`SEAT ${seat} · ${avatar?.name || 'Contestant'}`;card.append(label);
        const flag = document.createElement('span');flag.className='seat-flag';flag.textContent=!p.online ? 'RECONNECTING' : p.ready ? 'READY' : 'GETTING READY';card.append(flag);
      } else {
        const marker = document.createElement('div'); marker.className='placeholder'; marker.textContent='✦'; card.append(marker);
        const label = document.createElement('div');label.className='seat-label';label.textContent=`SEAT ${seat}`;card.append(label);
      }
      area.append(card);
    }
  }

  function render(state) {
    if (!activeRoom || state.code !== activeRoom) return;
    currentState=state;window.__nogginStateAt=Date.now();
    touchSession(state);
    // The TV host can adjudicate an unlisted Bid to Win answer. Any phone that is
    // not in the duel can too (D10); neither duellist can, not even the VIP.
    let reviewPanel=document.getElementById('bidReviewPanel');
    if(!reviewPanel){
      reviewPanel=document.createElement('section');reviewPanel.id='bidReviewPanel';
      reviewPanel.setAttribute('aria-live','polite');
      reviewPanel.style.cssText='position:fixed;bottom:7rem;left:50%;transform:translateX(-50%);z-index:9999;background:#15142c;color:white;border:3px solid #ffe478;border-radius:16px;padding:16px;text-align:center;max-width:90vw;box-shadow:0 8px 30px #000b';
      document.body.append(reviewPanel);
    }
    const duel=state.board?.showdown;
    const pending=duel?.kind==='bid'&&duel.phase==='review'?duel.display?.review:null;
    reviewPanel.classList.toggle('hidden',!pending);
    // D6/D10: only rebuild when a NEW answer arrives, so a tap on ACCEPT is never lost.
    const reviewKey=pending?`${duel.roundKey}|${pending.answer}`:'';
    if(reviewPanel.dataset.key!==reviewKey){
      reviewPanel.dataset.key=reviewKey;
      reviewPanel.replaceChildren();
      if(pending){
        const heading=document.createElement('strong');heading.textContent='BID TO WIN · IS THIS A VALID ANSWER?';
        const category=document.createElement('p');category.textContent=duel.question||'';
        const answer=document.createElement('p');answer.style.cssText='font-size:1.6em;font-weight:900;margin:.3em 0';answer.textContent=`“${pending.text||pending.answer}”`;
        const note=document.createElement('p');note.style.cssText='opacity:.85;margin:.2em 0 .5em';note.textContent='Judge here, or on any phone that is not in the duel. The first decision counts.';
        reviewPanel.append(heading,category,answer,note);
        for(const [text,accept] of [['✓ ACCEPT',true],['✕ REJECT',false]]){
          const button=document.createElement('button');button.type='button';button.textContent=text;
          button.style.cssText='margin:5px;padding:12px 20px;min-height:48px;min-width:120px';
          button.onclick=async()=>{button.disabled=true;try{const response=await U.request(socket,'game:bid-review',{accept});render(response.state);error('');}catch(e){error(e.message);button.disabled=false;}};
          reviewPanel.append(button);
        }
      }
    }
    if ($('vipStatus')) $('vipStatus').textContent = state.vipName ? `★ VIP: ${state.vipName}` : 'VIP: waiting for first player';
    const playing=state.phase!=='lobby';document.body.classList.toggle('playing',playing);
    $('lobbyGrid').classList.toggle('hidden',playing);
    $('lobbyControls').classList.toggle('hidden',playing);
    $('gameStage').classList.toggle('hidden',!playing);
    if(playing){
      window.NogginLobbyAvatars.leave();
      const b=state.board||{};
      $('gameReset').classList.toggle('hidden',state.phase!=='finished');
      $('showPause').classList.toggle('hidden',state.phase!=='board'||(b.paused&&b.pauseReason!=='The TV host has paused the show.'));
      const resultVisible=b.step==='result'||b.minigame?.phase==='reveal'||b.showdown?.phase==='reveal';
      $('showPause').textContent=resultVisible?(b.paused?'▶ CONTINUE':'⏸ HOLD RESULT'):(b.paused?'▶ RESUME':'⏸ PAUSE');
      $('showPause').disabled=!socket.connected;
      $('showReport').disabled=!socket.connected;
      const active=state.players.find(p=>p.id===b.activeId);
      // D5: SKIP only appears while the show is actually waiting for an offline player.
      $('showSkip').classList.toggle('hidden',state.phase!=='board'||Boolean(active?.online)||!active||['result','finished'].includes(b.step)||!(b.paused&&b.pauseKind==='player'));
      $('showSkip').disabled=!socket.connected;
      if(boardView)boardView.render(state);
      if(!b.paused)gameFx(state);
      return;
    }
    if(audio.enabled&&!audio.muted)audio.startMusic('lobby');

    $('count').textContent = String(state.players.length);
    if (state.players.length > priorCount) audio.play('sfx-join');
    priorCount = state.players.length;
    drawRoster(state);
    window.NogginLobbyAvatars.update(state);
    $('rosterHelp').textContent = state.players.length < 2
      ? 'Need at least two contestants to play.'
      : state.canStart ? 'All contestants ready! Lobby check complete.' : 'Waiting for every contestant to tap READY on their phone…';
    $('stageReady').disabled = !state.canStart;
    $('stageReady').textContent = state.canStart ? '▶ START THE SHOW' : `WAITING FOR ${state.players.length < 2 ? '2 PLAYERS' : 'EVERYONE'}`;
    for(const [id,val] of [['rounds',state.settings.rounds??'auto'],['timerSpeed',state.settings.timerSpeed],['readyCheck',state.settings.readyCheck===false?'off':'on'],['rules',state.settings.rules||'classic'],['roundStyle',state.settings.roundStyle||'sequential']]) $(id).value=String(val);
    $('familyFriendly').checked=state.settings.familyFriendly;
    $('reduceMotion').checked=state.settings.reduceMotion;
    $('colourBlindSafe').checked=Boolean(state.settings.colourBlindSafe);
    document.documentElement.classList.toggle('reduce-motion',state.settings.reduceMotion);
  }
  function showCreated(result) {
    activeRoom = result.code;
    if(boardView)boardView.lastRevision=-1;
    $('roomCode').textContent = result.code.split('').join(' ');
    $('qrImage').src = result.qrDataUrl;
    $('joinUrl').textContent = result.joinUrl;
    $('joinUrl').title = result.joinUrl;
    $('hostStatus').textContent = `ROOM ${result.code} · HOSTED ON THIS DEVICE`;
    error(''); priorCount=0;
    render(result.state);
  }
  // D3: remember when this TV last saw its room, so a lost room can be explained.
  // Only a room seen in the last 3 hours counts as "tonight's game".
  const RECENT_MS = 3 * 60 * 60_000;
  let lastTouch = 0;
  function touchSession(state) {
    if (!activeRoom || state.code !== activeRoom || Date.now() - lastTouch < 30_000) return;
    const saved = U.readSession(sessionKey);
    if (!saved?.token || saved.code !== activeRoom) return;
    lastTouch = Date.now();
    U.saveSession(sessionKey, {...saved, lastSeen: lastTouch, phase: state.phase});
  }
  function showRestartBanner(newCode) {
    $('restartText').textContent = `The game server restarted — the previous game was lost. New room code: ${newCode}. Players: scan the new QR.`;
    $('restartBanner').classList.remove('hidden');
  }
  $('restartDismiss').onclick = () => $('restartBanner').classList.add('hidden');
  let hostRetry = null, hostStarting = false;
  async function startHost() {
    if (hostStarting) return;
    hostStarting = true; clearTimeout(hostRetry);
    try {
      const previous = U.readSession(sessionKey);
      let lostGame = false;
      if (previous?.code && previous?.token) {
        try {
          const result = await U.request(socket,'room:resume',{code:previous.code,token:previous.token,role:'host'});
          showCreated(result); return;
        } catch (err) {
          if (!['ROOM','AUTH'].includes(err.code)) {
            // A timeout or hiccup is not a lost room: keep the session and try again.
            error(`Reconnecting to room ${previous.code}… (${err.message})`);
            hostRetry = setTimeout(() => {if (socket.connected) startHost();}, 3000);
            return;
          }
          U.clearSession(sessionKey);
          lostGame = Number.isFinite(previous.lastSeen) && Date.now() - previous.lastSeen < RECENT_MS;
        }
      }
      try {
        const result = await U.request(socket,'room:create',{});
        U.saveSession(sessionKey,{code:result.code,token:result.token,lastSeen:Date.now(),phase:'lobby'});
        showCreated(result);
        if (lostGame) showRestartBanner(result.code);
      } catch(err) {error(err.message);}
    } finally {hostStarting = false;}
  }
  // D3: Render's free tier sleeps after a quiet spell. While a room is open, a tiny
  // request every 4 minutes counts as activity. It is cheap insurance, not a guarantee.
  setInterval(() => {
    if (!activeRoom || !['lobby','board'].includes(currentState?.phase)) return;
    fetch('/health', {cache: 'no-store'}).catch(() => {});
  }, 4 * 60_000);
  socket.on('server:restarting', () => {error('Server restarting, reconnecting… Keep this screen open.');$('connectionLabel').textContent='RECONNECTING…';});
  socket.on('connect', () => {setConnected(true);error('');startHost();});
  socket.on('disconnect', () => {setConnected(false);if ($('connectionLabel')) $('connectionLabel').textContent='DISCONNECTED · SERVER MAY BE WAKING';});
  socket.on('room:state', state => {if(activeRoom && state.code === activeRoom) render(state);});
  socket.on('game:stroke', stroke => {if (stroke.code === activeRoom) boardView?.appendSketchStroke(stroke);});
  socket.on('room:session-replaced', () => {error('This host session is open in another browser tab. Close this tab.');socket.disconnect();});
  socket.on('room:closed',() => {U.clearSession(sessionKey);activeRoom=null;error('Room was closed. Reload to create a new one.');});

  async function updateSettings(patch) {
    if (!activeRoom || !socket.connected) return;
    try {render((await U.request(socket,'room:settings',{patch})).state);error('');}
    catch(err){error(err.message);}
  }
  $('rules').onchange = e => updateSettings({rules:e.target.value});
  $('roundStyle').onchange = e => updateSettings({roundStyle:e.target.value});
  $('rounds').onchange = e => updateSettings({rounds:e.target.value==='auto'?'auto':Number(e.target.value)});
  $('timerSpeed').onchange = e => updateSettings({timerSpeed:e.target.value});
  $('readyCheck').onchange = e => updateSettings({readyCheck:e.target.value==='on'});
  window.addEventListener('noggin:start-now', async () => {try{const r=await U.request(socket,'game:start-now',{});render(r.state);error('');}catch(e){error(e.message);}});
  $('familyFriendly').onchange = e => updateSettings({familyFriendly:e.target.checked});
  $('reduceMotion').onchange = e => updateSettings({reduceMotion:e.target.checked});
  $('colourBlindSafe').onchange = e => updateSettings({colourBlindSafe:e.target.checked});
  $('newRoom').onclick = async () => {
    if (!socket.connected) return;
    if (!confirm('Close this room and disconnect every contestant?')) return;
    try {
      if (activeRoom) await U.request(socket,'room:close',{});
      U.clearSession(sessionKey); activeRoom=null;
      const result=await U.request(socket,'room:create',{});
      U.saveSession(sessionKey,{code:result.code,token:result.token,lastSeen:Date.now(),phase:'lobby'});showCreated(result);$('restartBanner').classList.add('hidden');
    } catch(err){error(err.message);}
  };
  $('showBackLobby').onclick=async()=>{
    if(!activeRoom||!socket.connected||!currentState||currentState.phase==='lobby')return;
    if(!confirm('Return all players to this room’s lobby? The current show, scores and progress will reset.'))return;
    try {const result=await U.request(socket,'game:lobby',{});render(result.state);error('');}
    catch(err){error(err.message);}
  };
  $('showPause').onclick=async()=>{
    if(!activeRoom||!socket.connected)return;
    const isManual=currentState?.board?.paused&&currentState.board.pauseReason==='The TV host has paused the show.';
    try{const result=await U.request(socket,isManual?'game:resume':'game:pause',{});render(result.state);error('');}
    catch(err){error(err.message);}
  };
  $('showReport').onclick=async()=>{
    if(!activeRoom||!socket.connected)return;
    try{
      const result=await U.request(socket,'game:report',{});
      const blob=new Blob([JSON.stringify(result.report,null,2)+'\n'],{type:'application/json'});
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');a.href=url;a.download=`NOGGIN-match-${activeRoom}-${new Date().toISOString().slice(0,10)}.json`;
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
      error('');
    }catch(e){error(e.message);}
  };
  $('showSkip').onclick=async()=>{
    if(!activeRoom||!socket.connected)return;
    const player=currentState?.players?.find(p=>p.id===currentState?.board?.activeId);
    if(!player||player.online||!confirm(`Skip ${player.name}'s turn because their phone is offline?`))return;
    try{const result=await U.request(socket,'game:skip-offline',{});render(result.state);error('');}
    catch(err){error(err.message);}
  };
  $('gameReset').onclick = ()=> $('newRoom').click();
  $('stageReady').onclick = async () => {
    if(!activeRoom||!socket.connected)return;
    try {const r=await U.request(socket,'game:start',{});render(r.state);error('');playSound();}
    catch(e){error(e.message);}
  };
  setInterval(()=>{boardView?.updateClock();if(!currentState?.board||audio.muted)return;
    const b=currentState.board;if(b.paused)return;const at=b.showdown?.deadline||b.minigame?.deadline||b.challenge?.deadline;
    if(!at)return;const sec=Math.ceil((at-(currentState.serverNow+Date.now()-((window.__nogginStateAt)||Date.now())))/1000);
    // D11: the countdown sound is one 3.8-second clip, so play it ONCE when 3 seconds
    // remain. Skip it for rounds shorter than 5 seconds (e.g. Colour Clash).
    const remainingMs=sec*1000;
    if(at!==beatFor){beatFor=at;beatDone=false;beatSkip=remainingMs<5000;}
    if(!beatSkip&&!beatDone&&sec>=1&&sec<=3){beatDone=true;audio.play('sfx-countdown');}
  },160);
  try {
    const response = await fetch('/shared/avatars.json');
    if(!response.ok)throw new Error('Avatar catalogue is missing.');
    avatars = await response.json();
    boardView = new window.NogginBoardView(avatars,playSound,stage=>audio.play(stage==='start'?'sfx-dice-roll':'sfx-dice-land',stage==='land'?'sfx-reel-stop':''));await boardView.initialize();
    boardView.onPresented=()=>{if(pendingFx){const st=pendingFx;pendingFx=null;if(!st.board?.paused)gameFx(st);}};
    drawRoster({players:[]});if(currentState)render(currentState);
  } catch(err){error(err.message);}
})();
