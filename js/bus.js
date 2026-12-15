'use strict';
// ─────────────────────────────────────────────────────────────
//  Event bus. The rules (game.js / world.js) emit what happened;
//  presentation layers (fx.js, ui.js, scene.js) listen and react.
//  Handlers run synchronously, in registration order.
//
//  Events and payloads:
//    levelStart   { index, level }
//    stateChange  { from, to }
//    launch       { cx, cy, orient, fast }
//    armBreak     { rect:[x0,y0,x1,y1], by, shielded, lives }
//    armComplete  { rect }
//    capture      { x, y, cells, chain, pts, region:[cellIdx...], origin:[cx,cy]|null, center:[x,y] }
//    massive      { x, y, cells, center }
//    split        { x, y }
//    spawn        { x, y, type, fromBoss }
//    trapped      { enemy }
//    lockdown     { enemy }
//    startle      { enemy }
//    detonate     { x, y, kills, radius }
//    kill         { x, y, type }          enemy destroyed by a blast or a clear
//    pickup       { x, y, kind, value, color }
//    pickupSpawn  { x, y, color }
//    pickupExpire { x, y }
//    sparkDie     { x, y }
//    bossTele     { boss, volley, dur }    wind-up begins (boss.tele/teleMax/volley set)
//    bossSparks   { boss, n, ring }        one ring of a volley fired
//    bossHatch    { boss, type }
//    bossHurt     { boss }                 its territory shrank
//    bossPhase    { boss, phase }
//    bossCrushed  { boss }                 death throes begin
//    bossDefeated { x, y, bonus }
//    levelClear   { tally }
//    gameOver     {}
// ─────────────────────────────────────────────────────────────

const Bus = {
  handlers: {},
  on(ev, fn) { (this.handlers[ev] || (this.handlers[ev] = [])).push(fn); },
  emit(ev, data = {}) {
    const hs = this.handlers[ev];
    if (hs) for (const h of hs) h(data);
  },
};
