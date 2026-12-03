'use strict';

window.NogginLobbyAvatars = (() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const playing = new Map();
  let room = null;
  let roomReducedMotion = false;
  let contestants = new Map();
  let idleTimer = 0;
  let lastLaugh = null;

  function stop(id) {
    const reaction = playing.get(id);
    if (!reaction) return;
    playing.delete(id);
    clearTimeout(reaction.timer);
    for (const [image, original] of reaction.originals) image.src = original;
  }

  function quiet() {
    clearTimeout(idleTimer);
    for (const id of playing.keys()) stop(id);
  }

  function canAnimate() {
    return room && !document.hidden && !roomReducedMotion && !reducedMotion.matches;
  }

  function react(id, gesture) {
    const portraits = [...document.querySelectorAll(`#lobbyCast img[data-avatar="${id}"], #roster img[data-avatar="${id}"]`)];
    if (!portraits.length || !canAnimate()) return;
    stop(id);
    const originals = new Map(portraits.map(image => [image, image.src]));
    const reaction = {originals, timer: 0};
    playing.set(id, reaction);
    const pose = new Image();
    pose.onload = () => {
      if (playing.get(id) !== reaction) return;
      for (const image of originals.keys()) image.src = pose.src;
      reaction.timer = setTimeout(() => stop(id), 1550);
    };
    pose.onerror = () => { if (playing.get(id) === reaction) stop(id); };
    pose.src = `/avatars/lobby/${id}-${gesture}.webp`;
  }

  function scheduleLaugh() {
    clearTimeout(idleTimer);
    if (!canAnimate()) return;
    idleTimer = setTimeout(() => {
      const cast = [...document.querySelectorAll('#lobbyCast img[data-avatar]')];
      const choices = cast.map(image => image.dataset.avatar).filter(id => id !== lastLaugh);
      if (!playing.size && choices.length) {
        lastLaugh = choices[Math.floor(Math.random() * choices.length)];
        react(lastLaugh, 'laugh');
      }
      scheduleLaugh();
    }, 8500 + Math.random() * 4500);
  }

  function update(state) {
    if (roomReducedMotion !== state.settings.reduceMotion) {
      roomReducedMotion = state.settings.reduceMotion;
      visibilityChanged();
    }
    if (room !== state.code) {
      quiet();
      contestants.clear();
      room = state.code;
      scheduleLaugh();
    }
    const next = new Map();
    let greeted = false;
    for (const player of state.players) {
      if (!player.avatarId) continue;
      const id = String(player.avatarId);
      next.set(player.id, id);
      if (player.online && contestants.get(player.id) !== id) {
        react(id, 'wave');
        greeted = true;
      }
    }
    contestants = next;
    if (greeted) scheduleLaugh();
  }

  function leave() {
    quiet();
    room = null;
    contestants.clear();
  }

  function visibilityChanged() {
    quiet();
    scheduleLaugh();
  }
  reducedMotion.addEventListener('change', visibilityChanged);
  document.addEventListener('visibilitychange', visibilityChanged);
  return {update, leave};
})();
