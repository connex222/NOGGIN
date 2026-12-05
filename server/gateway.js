'use strict';
const {GameRooms, LobbyError, normalizeCode, safeTokenEquals} = require('./rooms');
const {AttemptLimiter} = require('./limiter');
const {joinUrl} = require('./network');
const {isIP} = require('node:net');

function attachGateway(io, {rooms = new GameRooms(), limiter = new AttemptLimiter(), QRCode} = {}) {
  if (!QRCode) throw new Error('Pass a QR generator to attachGateway.');
  const bindings = new Map();
  const roomSockets = new Map();
  const MAX_PAYLOAD = 512;
  // Abuse limits. Home-network and loopback addresses are exempt so a family on
  // one Wi-Fi network (or the local Windows launcher) is never limited.
  const MAX_CONNECTIONS_PER_ADDRESS = 20;
  const MAX_ROOMS_PER_ADDRESS = 3;
  const EVENTS_PER_SECOND = 20, EVENT_BURST = 40, OVERFLOWS_BEFORE_DISCONNECT = 200;
  const connectionsByIp = new Map();
  const buzzTimers = new Map();
  // Respect a verified reverse proxy (e.g. Render), otherwise use the direct socket IP.
  // The proxy appends the address it saw, so only the right-most entry is trustworthy;
  // entries to its left are whatever the client chose to send.
  function clientIp(socket) {
    const directIp = socket.handshake.address || socket.request.socket?.remoteAddress || 'unknown';
    if (!process.env.RENDER && process.env.TRUST_PROXY !== '1') return directIp;
    const forwarded = socket.handshake.headers?.['x-forwarded-for'] || socket.request.headers?.['x-forwarded-for'];
    const last = typeof forwarded === 'string' ? forwarded.split(',').at(-1).trim() : '';
    return isIP(last) ? last : directIp;
  }
  const isLocalAddress = a => !a || a === 'unknown' || a === '::1' ||
    /^(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)|^(f[cd][0-9a-f]{2}|fe80):/i.test(a);
  const buckets = new WeakMap();

  function broadcast(code) {
    if (!rooms.rooms.has(code)) return;
    for (const socketId of roomSockets.get(code) || []) {
      const bound = bindings.get(socketId);
      if (!bound) continue;
      io.to(socketId).emit('room:state', rooms.state(code, bound.role === 'host',
        bound.role === 'player' ? bound.playerId : null));
    }
  }
  function unbind(socketId) {
    const old = bindings.get(socketId);
    if (!old) return;
    bindings.delete(socketId);
    const ids = roomSockets.get(old.code);
    if (ids) {
      ids.delete(socketId);
      if (!ids.size) roomSockets.delete(old.code);
    }
  }
  function leaveBinding(socket) {
    const old = bindings.get(socket.id);
    if (!old) return;
    rooms.disconnect(old.code, socket.id);
    socket.leave(old.code);
    unbind(socket.id);
    broadcast(old.code);
  }
  function bind(socket, code, role, playerId = null) {
    const old = bindings.get(socket.id);
    if (old && old.code !== code) leaveBinding(socket);
    bindings.set(socket.id, {code, role, playerId});
    if (!roomSockets.has(code)) roomSockets.set(code, new Set());
    roomSockets.get(code).add(socket.id);
    socket.join(code);
  }
  function getBound(socket, role) {
    const bound = bindings.get(socket.id);
    if (!bound || (role && bound.role !== role)) throw new LobbyError('AUTH', 'Not connected to the correct room.');
    return bound.code;
  }
  const baseWrap = (socket, fn, maxPayload=512) => async (payload, callback) => {
    if (typeof callback !== 'function') return;
    // Token bucket per connection: normal play sends a few events a second, a
    // script hammering one event would otherwise re-broadcast full state each time.
    let bucket = buckets.get(socket);
    if (!bucket) buckets.set(socket, bucket = {tokens: EVENT_BURST, at: Date.now(), overflows: 0});
    const now = Date.now();
    bucket.tokens = Math.min(EVENT_BURST, bucket.tokens + (now - bucket.at) * EVENTS_PER_SECOND / 1000);
    bucket.at = now;
    if (bucket.tokens < 1) {
      if (++bucket.overflows >= OVERFLOWS_BEFORE_DISCONNECT) socket.disconnect?.(true);
      callback({ok: false, code: 'RATE', message: 'Slow down a little and try again.'});
      return;
    }
    bucket.tokens -= 1;
    try {
      if (payload === null || typeof payload !== 'object' || Array.isArray(payload) || Buffer.byteLength(JSON.stringify(payload), 'utf8') > maxPayload) {
        throw new LobbyError('INPUT', 'Invalid request.');
      }
      const response = await fn(payload);
      callback({ok: true, ...response});
    } catch (error) {
      callback({ok: false, code: (error.code && typeof error.code==='string') ? error.code : 'SERVER', message: (error.code && typeof error.code==='string') ? error.message : 'The server could not process that. Please retry.'});
    }
  };

  io.on('connection', socket => {
    const wrap = (fn, maxPayload) => baseWrap(socket, fn, maxPayload);
    const ip = clientIp(socket);
    const open = (connectionsByIp.get(ip) || 0) + 1;
    connectionsByIp.set(ip, open);
    let counted = true;
    const release = () => {
      if (!counted) return;
      counted = false;
      const left = (connectionsByIp.get(ip) || 1) - 1;
      if (left > 0) connectionsByIp.set(ip, left); else connectionsByIp.delete(ip);
    };
    if (open > MAX_CONNECTIONS_PER_ADDRESS && !isLocalAddress(ip)) {
      release();
      socket.emit('server:busy', {message: 'Too many connections from your network.'});
      socket.disconnect?.(true);
      return;
    }
    socket.on('room:create', wrap(async () => {
      if (bindings.has(socket.id)) throw new LobbyError('AUTH', 'You already have a room.');
      if (!limiter.allow(`${ip}:create`, 4)) throw new LobbyError('RATE', 'Too many new rooms. Wait one minute.');
      const local = isLocalAddress(ip);
      if (!local && [...rooms.rooms.values()].filter(r => r.creatorIp === ip).length >= MAX_ROOMS_PER_ADDRESS) {
        throw new LobbyError('RATE', 'Your network already has several rooms open. Close one first.');
      }
      // QR generation is transactional: no orphan room on a failed encoder.
      const result = rooms.create(socket.id);
      if (!local) rooms.rooms.get(result.code).creatorIp = ip;
      try {
        const link = joinUrl(socket.request, result.code);
        const qrDataUrl = await QRCode.toDataURL(link, {margin: 2, errorCorrectionLevel: 'M', width: 256, color: {dark: '#13213C', light: '#FFFFFFFF'}});
        bind(socket, result.code, 'host');
        broadcast(result.code);
        return {...result, joinUrl: link, qrDataUrl};
      }catch(error){rooms.rooms.delete(result.code);throw error;}
    }));

    socket.on('room:peek', wrap(async ({code}) => {
      const ip = clientIp(socket);
      if (!limiter.allow(`${ip}:peek`, 12)) throw new LobbyError('RATE', 'Too many room lookups. Wait one minute.');
      const roomCode = normalizeCode(code);
      if (rooms.find(roomCode).phase !== 'lobby') throw new LobbyError('PHASE', 'That show has already started. Ask the host for a new room.');
      return {state: rooms.state(roomCode)};
    }));

    socket.on('room:join', wrap(async ({code, name, avatarId}) => {
      const ip = clientIp(socket);
      if (!limiter.allow(`${ip}:join`, 32)) throw new LobbyError('RATE', 'Too many join attempts. Wait one minute and try again.');
      if (bindings.has(socket.id)) throw new LobbyError('AUTH', 'Leave your current room first.');
      const result = rooms.join({code, name, avatarId, socketId: socket.id});
      bind(socket, result.code, 'player',result.playerId);
      broadcast(result.code);
      return result;
    }));

    async function hostLink(roomCode) {
      const link=joinUrl(socket.request,roomCode);
      const qrDataUrl=await QRCode.toDataURL(link,{margin:2,errorCorrectionLevel:'M',width:256,color:{dark:'#13213C',light:'#FFFFFFFF'}});
      return {joinUrl:link,qrDataUrl};
    }

    socket.on('room:resume', wrap(async ({code, token, role}) => {
      // Resume answers must not reveal which room codes exist, so it is rate
      // limited and a missing room looks the same as a wrong token.
      if (!limiter.allow(`${clientIp(socket)}:resume`, 60)) throw new LobbyError('RATE', 'Too many reconnect attempts. Wait one minute.');
      try { rooms.find(code); } catch (_) {
        throw new LobbyError('AUTH', role === 'host' ? 'Your host session is no longer available.' : 'Your previous seat is no longer available. Please join again.');
      }
      const existing = bindings.get(socket.id);
      if (existing) {
        // D1: the same connection asking for the same seat again (for example a
        // second resume once the page has finished loading) is confirmed, not
        // rejected. Anything else still has to leave its current session first.
        const same = rooms.confirmSeat({code, token, role, socketId: socket.id});
        if (!same || same.code !== existing.code || same.role !== existing.role) {
          throw new LobbyError('BOUND','Leave your current session before resuming another.');
        }
        return {...same, ...(same.role === 'host' ? await hostLink(same.code) : {})};
      }
      // Validate the host token and generate the QR BEFORE taking the session
      // over. A QR encoder failure must not strand the original host socket.
      let extra = {};
      if (role === 'host') {
        const previous=rooms.find(code);
        if (!safeTokenEquals(token,previous.hostToken)) throw new LobbyError('AUTH','Your host session is no longer available.');
        extra=await hostLink(previous.code);
      }
      const result = rooms.resume({code, token, role, socketId: socket.id});
      if (result.oldSocketId && result.oldSocketId !== socket.id) {
        const older = io.sockets.sockets.get(result.oldSocketId);
        if (older) { older.emit('room:session-replaced'); older.leave(result.code); }
        unbind(result.oldSocketId);
      }
      bind(socket, result.code, result.role,result.playerId||null);
      broadcast(result.code);
      return {...result, ...extra};
    }));

    socket.on('room:avatar', wrap(async ({avatarId}) => {
      const code = getBound(socket, 'player');
      const state = rooms.setAvatar(code, socket.id, avatarId);
      broadcast(code); return {state};
    }));

    socket.on('room:ready', wrap(async ({ready}) => {
      const code = getBound(socket, 'player');
      const state = rooms.setReady(code, socket.id, ready);
      broadcast(code); return {state};
    }));

    socket.on('room:settings', wrap(async ({patch}) => {
      const code = getBound(socket);
      const state = rooms.setSettings(code, socket.id, patch);
      broadcast(code); return {state};
    }));

    socket.on('game:report', wrap(async () => {const code=getBound(socket);return {report:rooms.getMatchReport(code,socket.id)};}));
    socket.on('game:lobby', wrap(async () => {const code=getBound(socket);const state=rooms.backToLobby(code,socket.id);broadcast(code);return {state};}));
    socket.on('game:pause', wrap(async () => {const code=getBound(socket);const state=rooms.pauseGame(code,socket.id);broadcast(code);return {state};}));
    socket.on('game:resume', wrap(async () => {const code=getBound(socket);const state=rooms.resumeGame(code,socket.id);broadcast(code);return {state};}));
    socket.on('game:skip-offline', wrap(async () => {const code=getBound(socket);const state=rooms.skipDisconnectedGame(code,socket.id);broadcast(code);return {state};}));
    socket.on('game:start', wrap(async () => {const code=getBound(socket);const state=rooms.startGame(code,socket.id);broadcast(code);return {state};}));
    socket.on('game:roll', wrap(async () => {const code=getBound(socket,'player');const state=rooms.rollGame(code,socket.id);broadcast(code);return {state};}));
    socket.on('game:pick-die', wrap(async ({index}) => {const code=getBound(socket,'player');const state=rooms.pickGameDie(code,socket.id,index);broadcast(code);return {state};}));
    socket.on('game:choose', wrap(async ({targetId,category,action,option}) => {const code=getBound(socket,'player');const state=rooms.chooseGame(code,socket.id,{targetId,category,action,option});broadcast(code);return {state};}));
    socket.on('game:answer', wrap(async ({choice}) => {const code=getBound(socket,'player');const state=rooms.answerGame(code,socket.id,choice);broadcast(code);return {state};}));
    socket.on('game:cheer', wrap(async ({targetId}) => {const code=getBound(socket,'player');const state=rooms.cheerGame(code,socket.id,targetId);broadcast(code);return {state};}));
    socket.on('game:bid-review', wrap(async ({accept}) => {const code=getBound(socket);const state=rooms.adjudicateBid(code,socket.id,accept);broadcast(code);return {state};}));
    socket.on('game:ready', wrap(async () => {const code=getBound(socket,'player');const state=rooms.readyGame(code,socket.id);broadcast(code);return {state};}));
    socket.on('game:start-now', wrap(async () => {const code=getBound(socket);const state=rooms.startNowGame(code,socket.id);broadcast(code);return {state};}));
    socket.on('game:input', wrap(async ({value,roundKey}) => {const code=getBound(socket,'player');const state=rooms.inputGame(code,socket.id,value,roundKey);broadcast(code);
      // D7: settle a Buzzer collection window on time instead of waiting for the next 250 ms sweep.
      const until=rooms.rooms.get(code)?.board?.showdown?.buzzWindowUntil;
      // One pending settle per room, however many inputs arrive in the window.
      if(until&&buzzTimers.get(code)!==until){buzzTimers.set(code,until);const wait=Math.max(0,until-Date.now())+5;setTimeout(()=>{if(buzzTimers.get(code)===until)buzzTimers.delete(code);if(!rooms.rooms.has(code))return;
        // A sweep touches every room, so push every change it made, not just this room's.
        for(const c of rooms.sweep()){if(rooms.rooms.has(c))broadcast(c);else io.to(c).emit('room:closed');}},wait).unref?.();}
      return {state};}));
    socket.on('game:draw', wrap(async ({points,roundKey}) => {
      const code = getBound(socket, 'player');
      // rooms.drawGame validates the session, round, role, deadline and points.
      const state = rooms.drawGame(code, socket.id, points, roundKey);
      const mini = state.board?.minigame;
      const strokeCount = mini?.display?.strokes?.length;
      // Only TV hosts require live drawing updates. A new/reconnecting TV
      // receives all previous strokes from its ordinary state snapshot.
      if (mini?.id === 'sketch-sabotage' && mini.phase === 'play' && strokeCount) {
        for (const socketId of roomSockets.get(code) || []) {
          if (bindings.get(socketId)?.role === 'host') {
            io.to(socketId).emit('game:stroke', {code, roundKey, index: strokeCount - 1, points});
          }
        }
      }
      return {state};
    }, 4096));

    socket.on('room:leave', wrap(async () => {
      const code = getBound(socket, 'player');
      rooms.leave(code, socket.id);
      unbind(socket.id);
      socket.leave(code);
      broadcast(code);
      return {};
    }));

    socket.on('room:close', wrap(async () => {
      const code = getBound(socket);
      rooms.close(code, socket.id);
      io.to(code).emit('room:closed');
      for (const id of [...(roomSockets.get(code) || [])]) unbind(id);
      io.in(code).socketsLeave(code);
      return {};
    }));

    socket.on('disconnect', () => { release(); leaveBinding(socket); });
  });

  const interval = setInterval(() => {
    const changed = rooms.sweep();
    for (const code of changed) if (rooms.rooms.has(code)) broadcast(code); else io.to(code).emit('room:closed');
    limiter.sweep();
  }, 250);
  interval.unref?.();
  return {rooms, limiter, stop: () => clearInterval(interval)};
}
module.exports = {attachGateway};
