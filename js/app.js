/* =========================================================
   app.js：主遊戲（標題、主畫面、關卡、手作、商店、小窩、好友、圖鑑、個人資料、地圖、步數）
   資料都透過 Store（js/store.js）存在手機瀏覽器
   ========================================================= */
(function(){
'use strict';
const UI = window.UI_BOXES, G = window.GAME;
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const A = n => `assets/ui/${n}.webp`;
const DEBUG = /[?&]debug/.test(location.search);
if(DEBUG) document.body.classList.add('debug');
// 圓形按鈕裡的白色線條圖示（個人頁的「換頭像」和「改名字」用同一種樣式）
const ICON_PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M13.5 7l3 3"/></svg>';
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- 版面：設計稿 1242x2688 等比例縮放 ---------- */
const DW = 1242, DH = 2688;
let U = .3;
function layout(){
  const w = Math.min(innerWidth, innerHeight * DW / DH);
  U = w / DW;
  const st = $('#stage');
  st.style.width = w + 'px'; st.style.height = (w * DH / DW) + 'px';
  st.style.setProperty('--u', U + 'px');
}
const cu = v => `calc(var(--u)*${v})`;
function place(el, b){
  const [x, y, w, h] = b;
  el.style.left = cu(x); el.style.top = cu(y);
  if(w) el.style.width = cu(w);
  if(h) el.style.height = cu(h);
  el.classList.add('u');
  return el;
}
function img(name, box, cls=''){
  const i = document.createElement('img'); i.src = A(name); if(cls) i.className = cls;
  place(i, box || UI[name]); return i;
}
function hydrate(root=document){
  $$('[data-src]', root).forEach(e => e.src = A(e.dataset.src));
  $$('[data-ui]', root).forEach(e => { e.src = A(e.dataset.ui); place(e, UI[e.dataset.ui]); });
  $$('[data-ui-box]', root).forEach(e => place(e, UI[e.dataset.uiBox]));
  $$('[data-xy]', root).forEach(e => place(e, e.dataset.xy.split(',').map(Number)));
  $$('[data-go]', root).forEach(e => e.addEventListener('click', () => go(e.dataset.go)));
}

/* ---------- 共用：提示、彈出視窗、音效 ---------- */
let toastT;
function toast(msg, ms=1800){
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}
function modal(html, onReady){
  const m = $('#modal'), p = $('.paper', m);
  p.innerHTML = `<div class="x tap">×</div>` + html;
  m.classList.add('on');
  $('.x', p).onclick = closeModal;
  if(onReady) onReady(p);
  return p;
}
function closeModal(){ $('#modal').classList.remove('on'); }
$('#modal').addEventListener('click', e => { if(e.target.id === 'modal') closeModal(); });

let actx;
function beep(f=880, d=.12, type='triangle', v=.15){
  try{
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t+d);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t+d);
  }catch(e){}
}
const sfxGood = () => { beep(880); setTimeout(() => beep(1320, .18), 100); };
const sfxCoin = () => { beep(1500, .08, 'square', .06); setTimeout(() => beep(2000, .12, 'square', .06), 70); };
const sfxBad = () => beep(180, .2, 'square', .08);

/* ---------- 玩家資料 ---------- */
function uid(){
  let id = Store.getJSON('uid');
  if(!id){ id = 'user' + String(Math.floor(Math.random()*100000)).padStart(5, '0'); Store.setJSON('uid', id); }
  return id;
}
const profile = () => Object.assign({ name:'小小探險家', color:G.avatarColors[0], frame:-1 }, Store.getJSON('profile', {}));
const saveProfile = p => Store.setJSON('profile', p);
const owned = () => Object.assign({ wear:[], furn:[] }, Store.getJSON('owned', {}));
const equipped = () => Store.getJSON('equipped', []);
const shopItem = id => [...G.shop.wear, ...G.shop.furn].find(i => i.id === id);
function codeFor(key){
  let h = 2166136261; for(const c of uid() + key){ h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return 'FN-' + (h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(0, 7);
}

/* ---------- 飛牛幣 ---------- */
function renderCoins(pop){
  const c = $('#coins'), v = String(Store.getCoins());
  c.textContent = v;
  c.style.fontSize = cu(v.length <= 4 ? 78 : v.length === 5 ? 62 : 50);
  c.style.letterSpacing = cu(v.length <= 4 ? 6 : 1);
  if(pop){ c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
}
function gain(n, why){
  Store.addCoins(n); renderCoins(true); sfxCoin();
  if(why) toast(`${why}\n+${n} 飛牛幣`);
}

/* ---------- 頭像 ---------- */
// fit：戴頭像框時把頭像縮小，讓「頭像＋框」整個塞在原本的格子裡（主畫面左上角用，才不會壓到飛牛幣和計步條）
function avatarHTML(p, fit){
  const ic = /^icon:(\d)$/.exec(p.color || '');
  let h = ic ? `<img src="${A('av_icon' + ic[1])}">`
    : `<div class="av-bg" style="background:${p.color}"></div><img src="${A('avatar_face')}"><img src="${A('avatar_line')}">`;
  if(p.frame >= 0){
    const pad = UI._frames[p.frame].pad;
    const fr = `<img class="av-frame" src="${A('frame' + p.frame)}" style="left:${-pad*100}%;top:${-pad*100}%;width:${(1+2*pad)*100}%;height:${(1+2*pad)*100}%">`;
    if(fit){ const k = 100 / (1 + 2 * pad), o = (100 - k) / 2;
      return `<div class="av-fit" style="left:${o}%;top:${o}%;width:${k}%;height:${k}%">${h}${fr}</div>`; }
    h += fr;
  } else if(fit){
    return `<div class="av-fit" style="left:11%;top:11%;width:78%;height:78%">${h}</div>`;
  }
  return h;
}
function renderAvatars(){
  const p = profile();
  $('#top-avatar').innerHTML = avatarHTML(p, true);
  $('#prof-avatar').innerHTML = avatarHTML(p);
  $('#av-preview').innerHTML = avatarHTML(p, true);
}

/* =========================================================
   畫面切換
   ========================================================= */
const NAV_SCREENS = ['home', 'levels', 'diy', 'shop', 'room', 'friends', 'dex'];
const NAV_OF = { home:'star', levels:'sword', diy:'hand', shop:'shop', room:'house' };
let current = null;
const onEnter = {}, onLeave = {};
function go(name, arg){
  if(current && onLeave[current]) try{ onLeave[current](); }catch(e){}
  closeModal(); setMenu(false);
  $$('.scr').forEach(s => s.classList.toggle('on', s.id === 's-' + name));
  $('#chrome').classList.toggle('on', NAV_SCREENS.includes(name));
  $$('.nav-item').forEach(n => n.classList.toggle('on', n.dataset.nav === NAV_OF[name]));
  current = name;
  if(onEnter[name]) onEnter[name](arg);
  if(name !== 'title') try{ history.replaceState(null, '', '#' + name); }catch(e){}
}

/* ---------- 下方分頁 ---------- */
// 五個圖示：一直保持上色、下面一直有手寫字；中心等距排在同一條線上，選中的稍微放大
const NAV_ROW = { cy:2482, h:150, labelY:2580, labelH:76 };
function buildNav(){
  const nav = $('#nav');
  // line：線稿、fill：上色的底（疊在線稿下面）；fillOff：底相對線稿的位移（照 PSD）
  const items = [
    { key:'sword', go:'levels', line:'nav_sword_up', fill:'nav_sword_sel', label:'txt_levels' },
    { key:'hand',  go:'diy',    art:'ic_hand', label:'txt_diy' },
    { key:'star',  go:'home',   line:'nav_star', fill:'nav_star_sel' },
    { key:'shop',  go:'shop',   line:'nav_shop_up', fill:'nav_shop_sel', label:'txt_shop' },
    { key:'house', go:'room',   line:'nav_house_up', fill:'nav_house_sel', label:'txt_room' },
  ];
  items.forEach((it, i) => {
    const cx = DW / 5 * (i + .5);
    const d = document.createElement('div'); d.className = 'nav-item'; d.dataset.nav = it.key;
    const g = document.createElement('div'); g.className = 'nav-ic';
    const base = UI[it.line || it.art] || [0, 0, 252, 256];   // ic_hand 沒有在 PSD 座標表裡（原圖 252x256）
    const k = NAV_ROW.h / base[3], w = base[2] * k;
    place(g, [cx - w / 2, NAV_ROW.cy - NAV_ROW.h / 2, w, NAV_ROW.h]);
    const add = (name, box) => { const im = document.createElement('img'); im.src = A(name); place(im, box); g.appendChild(im); };
    if(it.fill){ const f = UI[it.fill]; add(it.fill, [(f[0] - base[0]) * k, (f[1] - base[1]) * k, f[2] * k, f[3] * k]); }
    add(it.line || it.art, [0, 0, w, NAV_ROW.h]);
    d.appendChild(g);
    if(it.label){
      const L = document.createElement('img'); L.className = 'nav-lbl'; L.src = A(it.label);
      const lw = NAV_ROW.labelH * 300 / 155;
      place(L, [cx - lw / 2, NAV_ROW.labelY, lw, NAV_ROW.labelH]); d.appendChild(L);
    }
    const hit = document.createElement('div'); hit.className = 'hit tap';
    place(hit, [cx - DW / 10, 2385, DW / 5, 300]);
    hit.onclick = () => { beep(660, .06); go(it.go); };
    d.appendChild(hit); nav.appendChild(d);
  });
}

/* ---------- 選單（好友、圖鑑） ---------- */
let menuOpen = false;
function setMenu(on){
  menuOpen = on;
  $('#menu-btn').src = A(on ? 'menu_open' : 'menu_closed');
  place($('#menu-btn'), UI[on ? 'menu_open' : 'menu_closed']);
  $('#dropdown').classList.toggle('on', on);
}
$('#menu-btn').onclick = () => setMenu(!menuOpen);

/* =========================================================
   主畫面：米米、步數
   ========================================================= */
let lineIdx = 0;
function mimiLines(){
  const lines = [...G.mimi];
  const n = Store.doneCount();
  if(n === G.levels.length) lines.unshift('你完成了全部六關，太厲害了！記得去兌換免費鮮奶喔～');
  else if(n > 0) lines.push(`你已經完成 ${n} 關了，再 ${G.levels.length - n} 關就全破囉！`);
  return lines;
}
// 對話框平常藏起來，點米米才跳出來（過幾秒自己收起來）
let bubbleT;
function showBubble(on){
  clearTimeout(bubbleT);
  $('#s-home').classList.toggle('talking', on);
  if(on) bubbleT = setTimeout(() => showBubble(false), 7000);
}
function sayNext(jump){
  const lines = mimiLines();
  const wasOpen = $('#s-home').classList.contains('talking');
  // 第一次點：先說導航提示（如果有），之後輪流說米米的台詞
  const hint = !homeTalked && navHint();
  if(hint) $('#bubble-text').textContent = hint;
  else { if(wasOpen) lineIdx = (lineIdx + 1) % lines.length; $('#bubble-text').textContent = lines[lineIdx % lines.length]; }
  homeTalked = true;
  showBubble(true);
  if(jump){ if(window.Mimi3D && Mimi3D.ok) Mimi3D.jump(); else { const m = $('#mimi'); m.classList.remove('jump'); void m.offsetWidth; m.classList.add('jump'); } beep(990, .08); }
}
function renderWear(){
  const layer = $('#wear-layer'); layer.innerHTML = '';
  // 3D 米米：衣服直接穿在 3D 模型上（跟著米米一起動）
  if(window.Mimi3D){ Mimi3D.setWear(equipped().map(shopItem).filter(it => it && it.wear3d).map(it => ({ src:A(it.art), at:it.wear3d, aspect:UI[it.art][3] / UI[it.art][2] }))); if(Mimi3D.ok) return; }
  equipped().forEach(id => {
    const it = shopItem(id); if(!it || !it.wearAt) return;
    const [x, y, w] = it.wearAt, b = UI[it.art];
    layer.appendChild(img(it.art, [x, y, w, w * b[3] / b[2]]));
  });
}
onEnter.home = () => { renderWear(); homeTalked = false; showBubble(false); if(window.Mimi3D) Mimi3D.start(); renderSteps(); renderHomeNav(); renderCkBtn(); checkNewClears(); setTimeout(() => { if(!maybeCheckin()) maybeStepPopup(); }, 450); };
$('#mimi').onclick = () => sayNext(true);
$('#mimi3d').onclick = () => sayNext(true);
$('#bubble').onclick = $('#bubble-text').onclick = () => showBubble(false);
onLeave.home = () => { showBubble(false); if(window.Mimi3D) Mimi3D.stop(); };
window.addEventListener('mimi3d-ready', () => { renderWear(); if(current === 'home') Mimi3D.start(); });
$('#btn-map').onclick = () => go('map');

/* ---- 計步：用手機的加速度感測器，在畫面開著時計算步數 ---- */
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };   // 用台灣的日期（不是 UTC）
function stepState(){
  let s = Store.getJSON('steps', null);
  if(!s || s.date !== today()) s = { date:today(), count:0, claimed:0 };
  return s;
}
let steps = stepState(), stepOn = false;
function claimable(){ return Math.floor(steps.count / G.config.stepsPerReward) - steps.claimed; }
function renderSteps(){
  const chip = $('#step-chip'), per = G.config.stepsPerReward, pay = G.config.coinsPerReward;
  if(!stepOn && !DEBUG){ chip.innerHTML = `<span>點我開始計步，每走 ${per} 步領 ${pay} 飛牛幣</span>`; return; }
  const c = claimable(), rem = per - steps.count % per;
  chip.innerHTML = `今天 <b>${steps.count}</b> 步` +
    (c > 0 ? `<span class="claim">+${c * pay} 飛牛幣 領取</span>` : `<span>・再 ${rem} 步可領 ${pay} 幣</span>`) +
    (DEBUG ? `<span class="tag">測試 +50 步</span>` : '');
}
// 走滿 100 步才跳出「+300 飛牛幣」領取視窗（每滿一次跳一次）
let stepPopped = -1;
function maybeStepPopup(){
  const c = claimable();
  if(c <= 0 || current !== 'home' || $('#modal').classList.contains('on')) return;
  const idx = steps.claimed + c;
  if(idx === stepPopped) return;
  stepPopped = idx;
  const amount = c * G.config.coinsPerReward;
  sfxGood();
  modal(`<div class="step-pop">
      <h2>走滿 ${c * G.config.stepsPerReward} 步了！</h2>
      <div class="sp-amount"><img src="${A('ic_coin')}">+${amount}</div>
      <p style="text-align:center">飛牛幣</p></div>
    <div class="btns"><button class="btn" id="sp-claim">領取 +${amount} 飛牛幣</button></div>`,
  p => $('#sp-claim', p).onclick = () => { claimSteps(); closeModal(); });
}
function claimSteps(){
  steps = Object.assign(stepState(), { count:Math.max(steps.count, stepState().count) });
  const c = claimable(); if(c <= 0) return;
  steps.claimed += c; Store.setJSON('steps', steps);
  gain(c * G.config.coinsPerReward, `走了 ${steps.count} 步！`);
  renderSteps();
}
function addSteps(n){
  steps.count += n;
  if(steps.count % 10 === 0 || n > 1) Store.setJSON('steps', steps);
  if(current === 'home'){ renderSteps(); maybeStepPopup(); }
}
/* ---------- iPhone 的動作／方向感測權限 ----------
   iOS 規定 requestPermission() 一定要在「按下按鈕的當下」呼叫（前面不能先 await 別的東西），
   被拒絕一次之後 Safari 會記住，要照提示重新允許。 */
const needsSensorAsk = () => (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function')
  || (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function');
// 計步只要「動作」（DeviceMotion），指南針只要「方向」（DeviceOrientation）。
// 以前一次同時問兩個：iPhone 上第二個請求會在第一個視窗還沒關時被直接拒絕，
// 結果明明按了允許，還是顯示「沒有權限」。現在只問需要的那一個。
const sensorOK = { motion:false, orientation:false };
function askSensors(kind = 'motion'){
  const Ev = kind === 'motion' ? window.DeviceMotionEvent : window.DeviceOrientationEvent;
  if(sensorOK[kind] || !Ev || typeof Ev.requestPermission !== 'function') return Promise.resolve(true);
  let req;
  try{ req = Ev.requestPermission(); }catch(e){ req = Promise.reject(e); }   // 一定要在點擊當下直接呼叫
  return Promise.resolve(req).catch(() => 'denied').then(r => {
    sensorOK[kind] = r === 'granted';
    if(!sensorOK[kind]) sensorHelp();
    return sensorOK[kind];
  });
}
function sensorHelp(){
  sfxBad();
  modal(`<h2>需要「動作與方向」權限</h2>
    <p style="text-align:center">計步和指南針要用到手機的感測器。<br>剛剛沒有允許，Safari 會先記住這個選擇。</p>
    <div class="box"><b>iPhone 重新允許的方法</b>
      1. 從多工畫面把 Safari 完全滑掉關閉<br>
      2. 重新打開 Safari，回到這個遊戲<br>
      3. 再按一次計步或指南針，跳出詢問時按「允許」</div>
    <div class="box"><b>還是沒有跳出詢問？</b>
      到「設定 › App › Safari › 進階」，確認「動作與方向取用」是開著的，再照上面步驟試一次。</div>
    <div class="btns"><button class="btn" id="sh-ok">知道了</button></div>`,
  p => { $('#sh-ok', p).onclick = closeModal; });
}
async function startSteps(){
  if(stepOn) return true;
  if(!(await askSensors('motion'))) return false;
  if(!('DeviceMotionEvent' in window)){ toast('這台裝置不支援計步'); return false; }
  let smooth = 9.8, above = false, last = 0, got = false;
  window.addEventListener('devicemotion', e => {
    const a = e.accelerationIncludingGravity; if(!a || a.x == null) return;
    got = true;
    const mag = Math.hypot(a.x, a.y, a.z);
    smooth = smooth * .75 + mag * .25;
    const now = performance.now(), thr = G.config.stepSensitivity;
    if(!above && smooth > thr && now - last > 300){ above = true; last = now; addSteps(1); }
    else if(above && smooth < thr - 1.2) above = false;
  });
  stepOn = true; Store.setJSON('stepOn', true);
  setTimeout(() => { if(!got && current === 'home') toast('偵測不到動作感測器\n（電腦上無法計步）', 2500); }, 2500);
  renderSteps();
  return true;
}
$('#step-chip').onclick = async e => {
  steps = stepState();
  if(DEBUG && e.target.classList.contains('tag')){ addSteps(50); Store.setJSON('steps', steps); return; }
  if(!stepOn){ const ask = askSensors('motion');   // 在點擊當下就問權限
    if(!(await ask) || !(await startSteps())) return; }
  if(claimable() > 0) claimSteps();
  else toast(`再走 ${G.config.stepsPerReward - steps.count % G.config.stepsPerReward} 步\n就能領 ${G.config.coinsPerReward} 飛牛幣！`);
};
// Android 不需要權限，曾經開過就自動開始
if(Store.getJSON('stepOn') && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission !== 'function') startSteps();
setInterval(() => { if(stepOn) Store.setJSON('steps', steps); }, 5000);

/* =========================================================
   每日簽到（7 天一輪，獎勵在 data.js 的 checkin.rewards）
   - 每天第一次進到主畫面會自動跳出（註冊完成後也會馬上跳出第 1 天）
   - 漏簽不會歸零：下次簽到就領下一天的獎勵；第 7 天領完重新從第 1 天開始
   - 主畫面右上的日曆按鈕可以再打開
   ========================================================= */
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const CK = () => (G.checkin && G.checkin.rewards) || [50, 80, 100, 120, 150, 200, 300];
function ckState(){ return Object.assign({ last:'', count:0, total:0 }, Store.getJSON('checkin', {})); }
function ckCanClaim(){ return ckState().last !== localDay(); }
function ckToday(){ const s = ckState(); return ckCanClaim() ? (s.count % CK().length) + 1 : ((s.count - 1) % CK().length) + 1; }
let ckShownFor = '';
function maybeCheckin(){
  if(current !== 'home' || !ckCanClaim() || $('#modal').classList.contains('on')) return false;
  if(ckShownFor === localDay()) return false;
  ckShownFor = localDay();
  checkinModal(); return true;
}
function checkinModal(){
  const s = ckState(), can = ckCanClaim(), today = ckToday(), R = CK();
  // 這一輪已經簽過幾天
  const doneInCycle = can ? s.count % R.length : ((s.count - 1) % R.length) + 1;
  const cells = R.map((amt, i) => {
    const d = i + 1, done = d <= doneInCycle, isToday = d === today && can, big = d === R.length;
    return `<div class="ck-day ${done ? 'done' : ''} ${isToday ? 'today' : ''} ${big ? 'big' : ''}">
      <div class="ck-d">第 ${d} 天</div>
      <div class="ck-ic"><img src="${A('ic_coin')}"></div>
      <div class="ck-amt">+${amt}</div>
      ${done ? '<div class="ck-stamp">✓</div>' : ''}</div>`;
  }).join('');
  modal(`<h2>每日簽到</h2>
    <div class="sub">${can ? `今天是第 <b>${today}</b> 天，簽到領 ${R[today - 1]} 飛牛幣！` : '今天已經簽到了，明天再來喔！'}</div>
    <div class="ck-grid">${cells}</div>
    ${can ? `<div class="btns"><button class="btn" id="ck-go">簽到領 +${R[today - 1]} 飛牛幣</button></div>` : ''}
    <p class="ck-note">連續簽到 7 天有大獎！漏簽也不會歸零喔～（累積簽到 ${s.total} 天）</p>`,
  p => {
    const g = $('#ck-go', p); if(g) g.onclick = () => {
      const st = ckState(); if(st.last === localDay()) return;
      const day = (st.count % R.length) + 1, amt = R[day - 1];
      Store.setJSON('checkin', { last:localDay(), count:st.count + 1, total:st.total + 1 });
      const cell = $$('.ck-day', p)[day - 1];
      if(cell){ cell.classList.add('done', 'pop'); cell.classList.remove('today'); cell.insertAdjacentHTML('beforeend', '<div class="ck-stamp">✓</div>'); }
      g.disabled = true; g.textContent = '簽到成功！';
      gain(amt, `簽到第 ${day} 天！`);
      renderCkBtn();
      setTimeout(() => { if($('#modal').classList.contains('on')) closeModal(); setTimeout(maybeStepPopup, 300); }, 1300);
    };
  });
}
function renderCkBtn(){ const b = $('#ck-btn'); if(b) b.classList.toggle('dot', ckCanClaim()); }
$('#ck-btn').onclick = () => { beep(700, .05); checkinModal(); };

/* =========================================================
   關卡
   ========================================================= */
const LV_GAP = 430, LV_D = 330, LV_TOP = 120, LV_X = [381, 846];
function lvCenter(i){ // i：0 = 第一關（在最下面）
  const n = G.levels.length;
  return [LV_X[i % 2], LV_TOP + (n - 1 - i) * LV_GAP + LV_D / 2];
}
function buildLevels(){
  const map = $('#lv-map'), n = G.levels.length;
  const H = LV_TOP + (n - 1) * LV_GAP + LV_D + 300;
  map.style.height = cu(H);
  const pts = G.levels.map((_, i) => lvCenter(i));
  const start = [1000, H - 110];
  let d = `M${start[0]} ${start[1]} Q ${pts[0][0] + 380} ${start[1]} ${pts[0][0]} ${pts[0][1]}`;
  for(let i = 1; i < n; i++){
    const [x0, y0] = pts[i-1], [x1, y1] = pts[i], my = (y0 + y1) / 2;
    d += ` C ${x0} ${my}, ${x1} ${my}, ${x1} ${y1}`;
  }
  map.innerHTML = `<svg viewBox="0 0 ${DW} ${H}" preserveAspectRatio="none">
    <path d="${d}" fill="none" stroke="#1d1b18" stroke-width="9" stroke-dasharray="34 30" stroke-linecap="round"/>
    <circle cx="${start[0]}" cy="${start[1]}" r="34" fill="#1d1b18"/></svg>`;
  G.levels.forEach((L, i) => {
    const [cx, cy] = pts[i];
    const node = document.createElement('div'); node.className = 'lv-node tap';
    place(node, [cx - LV_D/2, cy - LV_D/2, LV_D, LV_D]);
    const fb = UI[L.fill], r = fb[3] / fb[2];
    const top = r > 1.1 ? -(r - 1) * 100 : 0, hh = r > 1.1 ? r * 100 : 100;
    // 還沒玩：白色圓圈＋數字；過關後才會出現彩色圖案和 ✓
    const done = Store.isDone(L.id);
    node.classList.toggle('is-done', done);
    node.innerHTML = (done ? `<img src="${A(L.fill)}" style="top:${top}%;height:${hh}%;${L.tint ? 'filter:' + L.tint : ''}">` : '<div class="todo-bg"></div>') +
      `<div class="ring"></div><div class="num">${L.id}</div>
      ${done ? '<div class="done">✓</div>' : ''}<div class="name">${esc(L.name)}</div>`;
    node.onclick = () => levelCard(L);
    map.appendChild(node);
  });
}
onEnter.levels = () => {
  buildLevels();
  const n = Store.doneCount();
  $('#lv-progress').innerHTML = '<span>' + (n === G.levels.length ? '六關全部完成！' : `已完成 ${n} / ${G.levels.length} 關・走到該區域就會自動開啟`) + '</span>';
  const firstTodo = G.levels.findIndex(L => !Store.isDone(L.id));
  const sc = $('#lv-scroll');
  requestAnimationFrame(() => {
    const y = lvCenter(firstTodo < 0 ? 0 : firstTodo)[1] * U - sc.clientHeight / 2;
    sc.scrollTop = Math.max(0, y);
  });
};
function levelCard(L){
  const done = Store.isDone(L.id);
  modal(`<h2>第 ${L.id} 關　${esc(L.name)}</h2>
    <div class="sub">${esc(L.area)}${done ? '　<span class="tag green">✓ 已完成</span>' : ''}</div>
    <div class="box"><b>怎麼玩</b>${esc(L.play)}</div>
    ${done ? `<div class="box"><b>米米小知識</b>${esc(L.learn)}</div>` : ''}
    <p style="text-align:center;font-size:calc(var(--u)*44);color:#7a6d62">${done ? '可以再玩一次，但飛牛幣已經領過囉（重玩不會再拿到）' : `走到「${esc(L.area)}」附近，關卡會自動開啟<br>第一次過關可以拿到 <b>${G.config.levelReward || 1000}</b> 飛牛幣`}</p>
    <div class="btns"><button class="btn ghost" id="lc-map">帶我去</button><button class="btn" id="lc-go">${done ? '再玩一次' : '出發！'}</button></div>`,
  p => {
    $('#lc-go', p).onclick = () => {
      const pt = P.get(L.id), here = Nav.fix && pt.lat != null && P.distanceM(Nav.fix, pt) <= pt.radius;
      location.href = L.file + (here ? '?arrived=1' : DEBUG ? '?skipgps' : '');
    };
    $('#lc-map', p).onclick = () => { Nav.target = L.id; go('map'); };
  });
}
function checkNewClears(){
  if(['login', 'title'].includes(current)) return;     // 等進到遊戲畫面再跳
  const seen = Store.getJSON('seenDone', []);
  const fresh = G.levels.filter(L => Store.isDone(L.id) && !seen.includes(L.id));
  if(!fresh.length) return;
  Store.setJSON('seenDone', [...seen, ...fresh.map(L => L.id)]);
  const L = fresh[fresh.length - 1];
  const coupons = G.coupons.filter(c => c.need > 0 && Store.doneCount() >= c.need && Store.doneCount() - fresh.length < c.need).map(c => c.name);
  setTimeout(() => {
    sfxGood(); renderCoins(true);
    modal(`<img class="big-pic" src="${A('mimi')}" style="max-height:calc(var(--u)*560)">
      <h2>第 ${L.id} 關完成！</h2>
      <p style="text-align:center">獲得 <b>+${fresh.length * (G.config.levelReward || 1000)}</b> 飛牛幣，米米幫你存進錢包了～</p>
      ${fresh.map(f => `<div class="box"><b>米米小知識${fresh.length > 1 ? `（第 ${f.id} 關）` : ''}</b>${esc(f.learn)}</div>`).join('')}
      ${coupons.length ? `<div class="box"><b>解鎖優惠券</b>${coupons.map(esc).join('、')}</div>` : ''}
      <div class="btns"><button class="btn" id="nc-ok">好耶！</button></div>`, p => $('#nc-ok', p).onclick = closeModal);
  }, 350);
}

/* =========================================================
   手作 DIY
   ========================================================= */
// 手作 DIY：用飛牛幣解鎖（價錢在 data.js 的 config.diyPrice），解鎖後到牧場 DIY 教室體驗；不送折價券
const diyOwned = () => Store.getJSON('diyOwned', []);
const diyDone = () => Store.getJSON('diyDone', []);
onEnter.diy = () => {
  const price = G.config.diyPrice || 2500;
  $('#diy-sub').innerHTML = `<div style="text-align:center;font-size:calc(var(--u)*46)">用 ${price} 飛牛幣解鎖牧場的 DIY 手作體驗</div>`;
  const own = diyOwned(), done = diyDone();
  $('#diy-list').innerHTML = G.diy.map(d => {
    const ok = own.includes(d.id), fin = done.includes(d.id);
    return `<div class="paper diy-card tap ${ok ? '' : 'locked'}" data-id="${d.id}">
      <div><h3>${esc(d.name)}</h3><p>${esc(d.desc)}</p>
      <div class="state">${fin ? '<span class="tag green">✓ 已完成</span>' : ok ? '<span class="tag green">已解鎖・點我看怎麼玩</span>' : `<img src="${A('ic_coin')}" style="width:calc(var(--u)*46);vertical-align:middle"> ${price} 飛牛幣解鎖`}</div></div></div>`;
  }).join('');
  $$('.diy-card').forEach(c => c.onclick = () => diyCard(G.diy.find(x => x.id === c.dataset.id)));
};
function diyCard(d){
  const price = G.config.diyPrice || 2500, ok = diyOwned().includes(d.id), fin = diyDone().includes(d.id);
  if(!ok){
    const enough = Store.getCoins() >= price;
    modal(`<h2>${esc(d.name)}</h2><p style="text-align:center">${esc(d.desc)}</p>
      <div class="box"><b>解鎖這個手作體驗</b>需要 ${price} 飛牛幣（你現在有 ${Store.getCoins()} 飛牛幣）</div>
      <div class="btns"><button class="btn" id="dy-buy" ${enough ? '' : 'disabled'}>${enough ? `用 ${price} 飛牛幣解鎖` : `還差 ${price - Store.getCoins()} 飛牛幣`}</button></div>`,
    p => { const b = $('#dy-buy', p); if(b) b.onclick = () => {
      if(!Store.spendCoins(price)){ sfxBad(); toast('飛牛幣不夠喔！'); return; }
      Store.setJSON('diyOwned', [...new Set([...diyOwned(), d.id])]);
      renderCoins(true); sfxGood(); toast(`解鎖「${d.name}」！`); closeModal(); renderDiyList(); diyCard(d);
    }; });
    return;
  }
  modal(`<h2>${esc(d.name)}</h2><p style="text-align:center">${esc(d.desc)}</p>
    <div class="box"><b>怎麼玩</b>規劃中</div>
    <div class="btns">${fin ? '<span class="tag green" style="font-size:calc(var(--u)*48)">✓ 已完成</span>' : '<button class="btn" id="dy-ok">知道了</button>'}</div>`,
  p => { const b = $('#dy-ok', p); if(b) b.onclick = closeModal; });
}
function renderDiyList(){ const m = $('#modal').classList.contains('on'); onEnter.diy(); if(m) $('#modal').classList.add('on'); }

/* =========================================================
   折價券兌換（玩家不能自己按「已使用」）
   有登入帳號：畫面顯示 QR code＋代碼
     → 服務人員用手機相機掃 QR（會打開 staff.html），或在 staff.html 輸入代碼
     → 服務人員按「確認兌換」後，玩家這邊的畫面會自動變成「已兌換」
   訪客／沒有網路的備用方式：服務人員在玩家手機上輸入密碼（data.js 的 config.staffPin）
   ========================================================= */
const couponsUsed = () => Store.getJSON('couponsUsed', {});
const PIN_LOCK = { fails:0, until:0 };
const fmtTime = t => new Date(t).toLocaleString('zh-TW', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false });
function staffUrl(code){ return new URL('staff.html', location.href.split('#')[0]).href + '#c=' + encodeURIComponent(code); }
function qrSVG(text){
  try{ const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize:4, margin:2, scalable:true }); }
  catch(e){ return ''; }
}
function markUsed(id, when){
  const u = couponsUsed(); if(u[id]) return false;
  u[id] = fmtTime(when || Date.now()); Store.setJSON('couponsUsed', u); return true;
}
let couponUnwatch = null;
function couponModal({ id, title, sub, body = '', where, onDone }){
  if(couponUnwatch){ couponUnwatch(); couponUnwatch = null; }
  const code = codeFor(id), me = FNCloud.user, used = couponsUsed()[id];
  const online = !!me;
  const p = modal(`<h2>${title}</h2><div class="sub">${esc(sub)}</div>${body}
    <div class="cp-qr ${used ? 'used' : ''}" id="cp-qr">${online && !used ? qrSVG(staffUrl(code)) : ''}</div>
    <div class="code ${used ? 'used' : ''}">${code}${used ? '<span class="stamp">已兌換</span>' : ''}</div>
    <p class="cp-msg" id="cp-msg">${used ? `已於 ${esc(used)} 兌換完成` : online ? esc(where) + '<br><small>服務人員掃描 QR code 或輸入代碼，兌換後這裡會自動顯示「已兌換」</small>' : esc(where)}</p>
    ${used ? '' : `<div class="btns"><button class="staff-link tap" id="cp-staff">服務人員在這支手機上核銷</button></div>`}
    ${!online && !used ? '<p class="cp-guest">登入帳號後，可以用 QR code 讓服務人員掃描兌換</p>' : ''}`,
  p => { const b = $('#cp-staff', p); if(b) b.onclick = () => staffPad(); });
  if(FNCloud.MODE === 'firebase' && online){ const b = $('#cp-staff', p); if(b) b.parentNode.remove(); }   // 雲端模式只用 QR／代碼核銷

  const showRedeemed = when => {
    const fresh = markUsed(id, when);
    if(!$('#modal').classList.contains('on') || !$('#cp-qr')) return;
    $('#cp-qr').classList.add('used'); $('#cp-qr').innerHTML = '<div class="cp-done">✓</div>';
    const c = $('#modal .code'); c.classList.add('used'); if(!$('.stamp', c)) c.insertAdjacentHTML('beforeend', '<span class="stamp">已兌換</span>');
    $('#cp-msg').innerHTML = `已於 ${esc(couponsUsed()[id])} 兌換完成`;
    const sb = $('#cp-staff'); if(sb) sb.parentNode.remove();
    if(fresh){ sfxGood(); toast('兌換成功！'); }
    if(onDone) onDone();
  };
  if(online && !used){
    const info = { uid:me.uid, friendId:me.friendId, couponId:id, couponName:title.replace(/<[^>]+>/g, '').trim(), playerName:profile().name };
    FNCloud.issueCoupon(code, info).then(c => {
      if(c && c.status === 'redeemed') showRedeemed(c.redeemedAt);
      couponUnwatch = FNCloud.watchCoupon(code, c2 => { if(c2 && c2.status === 'redeemed'){ showRedeemed(c2.redeemedAt); if(couponUnwatch){ couponUnwatch(); couponUnwatch = null; } } });
    }).catch(() => { const m = $('#cp-msg'); if(m) m.insertAdjacentHTML('beforeend', '<br><small style="color:#c0392b">現在連不上網路，請服務人員輸入代碼</small>'); });
  }

  function staffPad(){
    if(couponUnwatch){ couponUnwatch(); couponUnwatch = null; }
    let pin = '';
    const len = String(G.config.staffPin || '').length || 4;
    const back = () => couponModal({ id, title, sub, body, where, onDone });
    const p = modal(`<h2>服務人員核銷</h2><div class="sub">請服務人員輸入 ${len} 位數密碼</div>
      <div class="pin-dots">${'<i></i>'.repeat(len)}</div><div class="pin-msg"></div>
      <div class="pin-pad">${[1,2,3,4,5,6,7,8,9,'←',0,'返回'].map(k => `<button class="tap" data-k="${k}">${k}</button>`).join('')}</div>`);
    const dots = $$('.pin-dots i', p), msg = $('.pin-msg', p);
    const show = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
    $$('.pin-pad button', p).forEach(btn => btn.onclick = () => {
      const k = btn.dataset.k;
      if(k === '返回'){ back(); return; }
      if(k === '←'){ pin = pin.slice(0, -1); show(); return; }
      const wait = Math.ceil((PIN_LOCK.until - Date.now()) / 1000);
      if(wait > 0){ msg.textContent = `錯太多次，請 ${wait} 秒後再試`; sfxBad(); return; }
      if(pin.length >= len) return;
      pin += k; beep(700, .04); show();
      if(pin.length < len) return;
      if(pin === String(G.config.staffPin)){
        PIN_LOCK.fails = 0;
        markUsed(id);
        if(FNCloud.user) FNCloud.issueCoupon(code, { uid:FNCloud.user.uid, friendId:FNCloud.user.friendId, couponId:id, couponName:title, playerName:profile().name })
          .then(() => FNCloud.redeemCoupon(code, 'pin')).catch(() => {});
        sfxGood(); toast('核銷完成'); back();
        if(onDone) onDone();
      }else{
        PIN_LOCK.fails++;
        if(PIN_LOCK.fails >= 5){ PIN_LOCK.until = Date.now() + 60000; PIN_LOCK.fails = 0; }
        sfxBad(); msg.textContent = '密碼不對'; pin = '';
        const box = $('.pin-dots', p); box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
        setTimeout(show, 300);
      }
    });
  }
}
// 打開個人資料／手作時，順便問一下雲端：有沒有已經被服務人員兌換的券
async function refreshCouponStatus(ids, then){
  if(!FNCloud.user) return;
  let changed = false;
  await Promise.all(ids.map(async id => {
    if(couponsUsed()[id]) return;
    try{ const c = await FNCloud.getCoupon(codeFor(id)); if(c && c.status === 'redeemed' && markUsed(id, c.redeemedAt)) changed = true; }catch(e){}
  }));
  if(changed && then) then();
}
const _closeModal = closeModal;
closeModal = function(){
  if(couponUnwatch){ couponUnwatch(); couponUnwatch = null; }
  const was = $('#modal').classList.contains('on');
  _closeModal();
  // 在主畫面關掉視窗後（例如過關視窗），接著跳出今天的簽到或走路領幣
  if(was && current === 'home') setTimeout(() => { if(current === 'home' && !$('#modal').classList.contains('on')){ if(!maybeCheckin()) maybeStepPopup(); } }, 400);
};

/* =========================================================
   商店
   ========================================================= */
let shopTab = 'wear';
const shopCat = { wear:'all', furn:'all' };
const catOf = (it, tab) => tab === 'wear' ? (it.cat || 'top') : (it.kind || 'decor');
onEnter.shop = tab => { if(tab) shopTab = tab; renderShop(); };
// 商品的圖：牆壁／地板用「換上之後的小窩」當預覽圖
function itemArt(it, big){
  if(it.kind) return `<div class="style-prev ${big ? 'big' : ''}">${roomSVG(it.kind === 'wall' ? { wall:it.style } : { floor:it.style }, (big ? 'b' : 'p') + it.id, ROOM_VB)}</div>`;
  return `<img src="${A(it.art)}">`;
}
function renderShop(){
  const wear = shopTab === 'wear';
  // 服飾／家具分頁：兩個按鈕同樣大小、同樣高度、同一種字，選到的是黃色
  $('#tab-wear').classList.toggle('on', wear);
  $('#tab-furn').classList.toggle('on', !wear);
  // 小分類標籤
  const cats = (G.shopCats || {})[shopTab] || [['all', '全部']];
  $('#shop-cats').innerHTML = cats.map(([k, label]) => `<button class="tap ${shopCat[shopTab] === k ? 'on' : ''}" data-c="${k}">${esc(label)}</button>`).join('');
  $$('#shop-cats button').forEach(b => b.onclick = () => { shopCat[shopTab] = b.dataset.c; beep(760, .04); renderShop(); });
  const g = $('#shop-grid'); g.innerHTML = '';
  const own = owned()[shopTab], st = roomStyle();
  const list = G.shop[shopTab].filter(it => shopCat[shopTab] === 'all' || catOf(it, shopTab) === shopCat[shopTab]);
  list.forEach(it => {
    const using = it.kind && st[it.kind] === it.style;
    const c = document.createElement('div'); c.className = 'shop-cell tap';
    c.innerHTML = `<div class="art">${itemArt(it)}</div>
      <div class="price"><img src="${A('ic_coin')}">${it.price}</div>
      ${using ? '<span class="owned tag">使用中</span>' : own.includes(it.id) ? '<span class="owned tag green">已擁有</span>' : ''}`;
    c.onclick = () => itemCard(it);
    g.appendChild(c);
  });
  if(!list.length) g.innerHTML = '<div class="shop-empty">這個分類還沒有商品</div>';
  g.scrollTop = 0;
}
$('#tab-wear').onclick = () => { shopTab = 'wear'; beep(700, .05); renderShop(); };
$('#tab-furn').onclick = () => { shopTab = 'furn'; beep(700, .05); renderShop(); };
/** 換上牆壁／地板（null = 換回預設） */
function applyStyle(kind, style){
  const st = roomStyle(); st[kind] = style; Store.setJSON('roomStyle', st);
}
function stylePicker(){
  const st = roomStyle(), own = owned().furn;
  const row = kind => {
    const opts = [{ id:'default', name:kind === 'wall' ? '預設牆面' : '原木地板', style:null }, ...G.shop.furn.filter(it => it.kind === kind && own.includes(it.id))];
    return opts.map(o => `<div class="sp-opt tap ${(st[kind] || null) === o.style ? 'on' : ''}" data-k="${kind}" data-s="${o.style || ''}">
      <div class="style-prev">${roomSVG(kind === 'wall' ? { wall:o.style, floor:st.floor } : { wall:st.wall, floor:o.style }, 'sp' + kind + (o.style || 'd'), ROOM_VB)}</div>
      <div class="sp-nm">${esc(o.name)}</div></div>`).join('');
  };
  modal(`<h2>換牆壁・地板</h2>
    <div class="sp-h">牆壁</div><div class="sp-row">${row('wall')}</div>
    <div class="sp-h">地板</div><div class="sp-row">${row('floor')}</div>
    <p class="sp-tip">更多牆壁、地板可以到「商店 → 家具」購買</p>`, p => {
    $$('.sp-opt', p).forEach(o => o.onclick = () => {
      applyStyle(o.dataset.k, o.dataset.s || null); sfxGood();
      renderRoomBg(); stylePicker();
    });
  });
}
function itemCard(it){
  const kind = G.shop.wear.includes(it) ? 'wear' : 'furn';
  const has = owned()[kind].includes(it.id), coins = Store.getCoins();
  let btns;
  if(!has) btns = coins >= it.price
    ? `<button class="btn" id="ic-buy">用 ${it.price} 飛牛幣購買</button>`
    : `<button class="btn" disabled>飛牛幣不夠（還差 ${it.price - coins}）</button>`;
  else if(kind === 'wear') btns = `<button class="btn green" id="ic-wear">${equipped().includes(it.id) ? '脫下' : '讓米米穿上'}</button>`;
  else if(it.kind) btns = roomStyle()[it.kind] === it.style ? `<button class="btn" disabled>小窩正在使用</button>` : `<button class="btn green" id="ic-style">換到我的小窩</button>`;
  else btns = `<button class="btn green" id="ic-room">${roomItems().some(q => q.id === it.id) ? '到小窩調整位置' : '去小窩擺放'}</button>`;
  modal(`${it.kind ? itemArt(it, true) : `<img class="big-pic" src="${A(it.art)}">`}<h2>${esc(it.name)}</h2>
    <div class="sub">${it.price} 飛牛幣　｜　你有 ${coins} 幣</div>
    <div class="btns">${btns}</div>
    ${!has && coins < it.price ? '<p style="text-align:center;font-size:calc(var(--u)*42);color:#7a6d62">完成關卡、多走路，就能賺更多飛牛幣！</p>' : ''}`,
  p => {
    const buy = $('#ic-buy', p);
    if(buy) buy.onclick = () => {
      if(!Store.spendCoins(it.price)){ sfxBad(); return; }
      const o = owned(); o[kind].push(it.id); Store.setJSON('owned', o);
      renderCoins(true); sfxGood(); renderShop();
      if(kind === 'wear'){ closeModal(); toast(`買到「${it.name}」了！\n點它就能讓米米穿上`, 2200); return; }
      if(it.kind){
        modal(`${itemArt(it, true)}<h2>買到「${esc(it.name)}」了！</h2><p style="text-align:center">要現在換到你的小窩嗎？</p>
          <div class="btns"><button class="btn ghost" id="bd-later">等一下</button><button class="btn green" id="bd-style">換上去看看</button></div>`, q => {
            $('#bd-later', q).onclick = closeModal;
            $('#bd-style', q).onclick = () => { applyStyle(it.kind, it.style); go('room'); toast('小窩換新裝了！'); };
          });
        return;
      }
      modal(`<img class="big-pic" src="${A(it.art)}"><h2>買到「${esc(it.name)}」了！</h2>
        <p style="text-align:center">要現在就放進你的小窩嗎？</p>
        <div class="btns"><button class="btn ghost" id="bd-later">等一下</button><button class="btn green" id="bd-place">去小窩擺放</button></div>`, q => {
          $('#bd-later', q).onclick = closeModal;
          $('#bd-place', q).onclick = () => go('room', { place:it.id });
        });
    };
    const w = $('#ic-wear', p);
    if(w) w.onclick = () => {
      let e = equipped();
      e = e.includes(it.id) ? e.filter(x => x !== it.id) : [...e, it.id];
      Store.setJSON('equipped', e); closeModal(); go('home'); sayNext(true);
    };
    const sb = $('#ic-style', p);
    if(sb) sb.onclick = () => { applyStyle(it.kind, it.style); go('room'); toast('小窩換新裝了！'); };
    const r = $('#ic-room', p);
    if(r) r.onclick = () => go('room', { place:it.id });
  });
}

/* =========================================================
   小窩（Bondee 風格：空房間自己佈置）
   - 右下扳手 → 編輯模式，地板出現格子，下方是「還沒擺的家具」
   - 點下方家具（或在商店買完按「去小窩擺放」）→ 家具出現在房間：
     · 腳下的格子會亮起來：綠色 = 可以放、紅色 = 跟別的家具重疊
     · 四個方向箭頭：照房間的方向一次走一格（按住會一直走）；也可以直接拖曳，會自動對齊格子
     · 「轉向」：地上的家具換面向；牆上的家具換到另一面牆
     · 按綠色 ✓ 才算擺放完成（紅色格子時不能放）
   - 點已經擺好的家具 → 再次出現箭頭，可以重新調整
   ========================================================= */
const ROOM = UI.room;
// 房間的角（設計稿座標，跟 assets/ui/room.webp 對齊）
const RG = { TB:[621,766], TL:[131,1048], TR:[1111,1043], BL:[136,1606], BB:[621,1313], BR:[1109,1593], BF:[623,1885] };
const POLY = {
  floor:[RG.BL, RG.BB, RG.BR, RG.BF],
  wallL:[RG.TL, RG.TB, RG.BB, RG.BL],
  wallR:[RG.TB, RG.TR, RG.BR, RG.BB],
};
// 格子數：地板 8×8；每面牆橫 8 格、直 6 格
const GRID = { floor:[8, 8], L:[8, 6], R:[8, 6] };
const W_MIN = .6, W_MAX = 2;        // 可以縮放到原本大小的幾倍
const unitV = v => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
function inPoly(pt, poly){
  let inside = false;
  for(let i = 0, j = poly.length - 1; i < poly.length; j = i++){
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if(((yi > pt[1]) !== (yj > pt[1])) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/* ---- 格子座標：每一格用 {k:'floor'|'L'|'R', i, j} 表示 ---- */
// 地板：從後面的角 BB 出發，i 往右前（BR 方向）、j 往左前（BL 方向）
// 左牆：從 BL 出發，i 往後面的角（BB 方向）、j 往上
// 右牆：從 BB 出發，i 往右（BR 方向）、j 往上
const FRAME = {
  floor:{ o:RG.BB, a:sub(RG.BR, RG.BB), b:sub(RG.BL, RG.BB) },
  L:{ o:RG.BL, a:sub(RG.BB, RG.BL), b:sub(RG.TL, RG.BL) },
  R:{ o:RG.BB, a:sub(RG.BR, RG.BB), b:sub(RG.TB, RG.BB) },
};
function gridPt(k, u, v){ const f = FRAME[k]; return add(add(f.o, f.a, u), f.b, v); }
function cellCenter(c){ const [n, m] = GRID[c.k]; return gridPt(c.k, (c.i + .5) / n, (c.j + .5) / m); }
function cellPoly(c){
  const [n, m] = GRID[c.k];
  return [[c.i, c.j], [c.i + 1, c.j], [c.i + 1, c.j + 1], [c.i, c.j + 1]].map(([i, j]) => gridPt(c.k, i / n, j / m));
}
const sameCell = (a, b) => a && b && a.k === b.k && a.i === b.i && a.j === b.j;

/* =========================================================
   小窩的房間（牆壁＋地板）：用 SVG 即時畫出來，才能換壁紙和地板
   - 每面牆／地板先在「平面」上畫好圖案（牆：寬 1000×高 600；地板：1000×1000），
     再用 matrix 斜成房間的透視方向 → 圖案會跟著牆面、地面的方向
   - 想新增壁紙／地板：在 ROOM_STYLES 加一個畫法，再到 data.js 的商店加一個商品（style 填名字）
   ========================================================= */
const RS_INK = '#2b2622';
// 用固定的亂數，每次畫出來的手繪線條都一樣
function rsRand(seed){ let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
function rsBlob(cx, cy, r, seed, n = 9){
  const rnd = rsRand(seed), pts = [];
  for(let i = 0; i < n; i++){ const a = Math.PI * 2 * i / n, q = r * (.7 + rnd() * .45); pts.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q * .8]); }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for(let i = 0; i < n; i++){
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}
const ROOM_STYLES = {
  // ---- 牆壁：畫在 1000×600 的平面上（side = 'L' 左牆 / 'R' 右牆） ----
  wall:{
    plain:{ name:'預設牆面', body:(id, side) => `<rect width="1000" height="600" fill="${side === 'L' ? '#d6cfc2' : '#e8e2d7'}"/>` },
    cowspot:{ name:'乳牛斑點壁紙',
      defs:id => `<pattern id="${id}cs" width="330" height="240" patternUnits="userSpaceOnUse">
        <path d="${rsBlob(70, 60, 48, 3)}" fill="${RS_INK}"/><path d="${rsBlob(240, 160, 58, 7)}" fill="${RS_INK}"/>
        <path d="${rsBlob(250, 30, 22, 11)}" fill="${RS_INK}"/><path d="${rsBlob(90, 200, 26, 5)}" fill="${RS_INK}"/></pattern>`,
      body:id => `<rect width="1000" height="600" fill="#f8f5ef"/><rect width="1000" height="600" fill="url(#${id}cs)"/>` },
    pasture:{ name:'牧場草原壁紙',
      defs:id => `<linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3f2"/><stop offset="1" stop-color="#eef8fb"/></linearGradient>`,
      body:id => {
        let cows = '';
        [[230, 410], [610, 445], [830, 400]].forEach(([x, y], i) => {
          cows += `<g transform="translate(${x},${y}) scale(${i === 1 ? -1 : 1},1)"><g stroke="${RS_INK}" stroke-width="5" stroke-linejoin="round">
            <path d="M-34 0v26M-14 0v26M14 0v26M32 0v26" />
            <ellipse cx="0" cy="-2" rx="44" ry="26" fill="#fff"/><ellipse cx="46" cy="-18" rx="18" ry="15" fill="#fff"/></g>
            <path d="${rsBlob(-12, -6, 13, 20 + i)}" fill="${RS_INK}"/><ellipse cx="52" cy="-12" rx="8" ry="6" fill="#f4b8b8"/></g>`;
        });
        return `<rect width="1000" height="600" fill="url(#${id}sky)"/>
          <circle cx="160" cy="110" r="54" fill="#fff3b0"/>
          <g fill="#fff" opacity=".9"><ellipse cx="560" cy="110" rx="70" ry="26"/><ellipse cx="610" cy="96" rx="46" ry="30"/><ellipse cx="840" cy="170" rx="60" ry="20"/></g>
          <path d="M0 330 Q180 250 380 320 T760 300 T1000 310 V600 H0Z" fill="#b5d98a"/>
          <path d="M0 400 Q240 340 480 400 T1000 380 V600 H0Z" fill="#9ccb6a"/>
          ${cows}
          <g stroke="#8a5a2e" stroke-width="10" stroke-linecap="round">${Array.from({ length:11 }, (_, i) => `<path d="M${i * 100 + 20} 520v70"/>`).join('')}<path d="M0 540H1000M0 572H1000"/></g>`;
      } },
    barn:{ name:'紅色牛舍木板牆',
      defs:id => `<pattern id="${id}pl" width="90" height="600" patternUnits="userSpaceOnUse">
        <rect width="90" height="600" fill="#b84a3c"/><path d="M0 0V600" stroke="#8a3027" stroke-width="7"/>
        <circle cx="20" cy="140" r="5" fill="#8a3027"/><circle cx="62" cy="420" r="5" fill="#8a3027"/></pattern>`,
      body:id => `<rect width="1000" height="600" fill="url(#${id}pl)"/>
        <g stroke="${RS_INK}" stroke-width="5"><rect x="0" y="70" width="1000" height="34" fill="#f6efe3"/><rect x="0" y="500" width="1000" height="34" fill="#f6efe3"/></g>
        <g stroke="#f6efe3" stroke-width="22" stroke-linecap="square"><path d="M120 125 L330 480 M330 125 L120 480 M670 125 L880 480 M880 125 L670 480"/></g>` },
    milk:{ name:'鮮奶瓶壁紙',
      defs:id => `<pattern id="${id}mk" width="170" height="170" patternUnits="userSpaceOnUse">
        <g stroke="${RS_INK}" stroke-width="5" stroke-linejoin="round">
          <path d="M40 40h28v14l10 14v54q0 8-8 8H38q-8 0-8-8V68l10-14Z" fill="#fff"/><rect x="38" y="30" width="32" height="12" rx="3" fill="#6fb3d9"/>
          <rect x="33" y="82" width="42" height="22" fill="#d9ecf6" stroke-width="3"/></g>
        <circle cx="130" cy="125" r="7" fill="#9fcfe8"/><circle cx="125" cy="40" r="4" fill="#f2b8c6"/></pattern>`,
      body:id => `<rect width="1000" height="600" fill="#fff6e0"/><rect width="1000" height="600" fill="url(#${id}mk)"/>` },
    gingham:{ name:'飛牛格紋壁紙',
      defs:id => `<pattern id="${id}gh" width="80" height="80" patternUnits="userSpaceOnUse">
        <rect width="80" height="80" fill="#f3f8ea"/><rect width="40" height="80" fill="rgba(124,176,80,.28)"/><rect width="80" height="40" fill="rgba(124,176,80,.28)"/></pattern>
        <pattern id="${id}gc" width="320" height="240" patternUnits="userSpaceOnUse">
        <g transform="translate(120,100)" stroke="${RS_INK}" stroke-width="4"><ellipse cx="-22" cy="-16" rx="14" ry="8" fill="#fff"/><ellipse cx="22" cy="-16" rx="14" ry="8" fill="#fff"/>
          <ellipse cx="0" cy="0" rx="24" ry="22" fill="#fff"/><ellipse cx="0" cy="12" rx="17" ry="10" fill="#f4b8b8"/></g>
        <circle cx="113" cy="96" r="3" fill="${RS_INK}"/><circle cx="127" cy="96" r="3" fill="${RS_INK}"/></pattern>`,
      body:id => `<rect width="1000" height="600" fill="url(#${id}gh)"/><rect width="1000" height="600" fill="url(#${id}gc)"/>` },
  },
  // ---- 地板：畫在 1000×1000 的平面上 ----
  floor:{
    wood:{ name:'原木地板',
      body:() => { let b = ''; const rnd = rsRand(9);
        for(let i = 1; i < 10; i++){ b += `<path d="M${i * 100} 0V1000" stroke="#b48c63" stroke-width="5" opacity=".6"/>`;
          const y = 150 + rnd() * 700; b += `<path d="M${(i - 1) * 100} ${y.toFixed(0)}H${i * 100}" stroke="#b48c63" stroke-width="4" opacity=".5"/>`; }
        return `<rect width="1000" height="1000" fill="#d4ae84"/>${b}`; } },
    grass:{ name:'青草地',
      defs:id => `<pattern id="${id}gr" width="130" height="130" patternUnits="userSpaceOnUse">
        <g stroke="#6fa043" stroke-width="5" stroke-linecap="round" fill="none"><path d="M20 60q4-18 0-30M28 62q8-14 14-22M14 62q-6-12-12-18"/><path d="M90 120q4-18 0-30M98 122q8-14 14-22M84 122q-6-12-12-18"/></g>
        <circle cx="70" cy="30" r="7" fill="#fff"/><circle cx="70" cy="30" r="3" fill="#f3c74f"/><circle cx="115" cy="70" r="5" fill="#f6d36b"/></pattern>`,
      body:id => `<rect width="1000" height="1000" fill="#9fcd6c"/><rect width="1000" height="1000" fill="url(#${id}gr)"/>` },
    hay:{ name:'乾草堆地板',
      defs:id => { const rnd = rsRand(4); let st = '';
        for(let i = 0; i < 26; i++){ const x = rnd() * 140, y = rnd() * 140, a = rnd() * Math.PI, l = 18 + rnd() * 26;
          st += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l${(Math.cos(a) * l).toFixed(0)} ${(Math.sin(a) * l).toFixed(0)}" stroke="${i % 3 ? '#c9a240' : '#f6e29a'}" stroke-width="5" stroke-linecap="round"/>`; }
        return `<pattern id="${id}hy" width="140" height="140" patternUnits="userSpaceOnUse">${st}</pattern>`; },
      body:id => `<rect width="1000" height="1000" fill="#e6c467"/><rect width="1000" height="1000" fill="url(#${id}hy)"/>` },
    cow:{ name:'乳牛斑紋地板',
      defs:id => `<pattern id="${id}cf" width="420" height="380" patternUnits="userSpaceOnUse">
        <path d="${rsBlob(100, 90, 70, 31)}" fill="${RS_INK}"/><path d="${rsBlob(310, 260, 85, 37)}" fill="${RS_INK}"/><path d="${rsBlob(330, 60, 30, 41)}" fill="${RS_INK}"/></pattern>`,
      body:id => `<rect width="1000" height="1000" fill="#f7f4ee"/><rect width="1000" height="1000" fill="url(#${id}cf)"/>` },
    tile:{ name:'牛奶屋磁磚',
      defs:id => `<pattern id="${id}tl" width="250" height="250" patternUnits="userSpaceOnUse">
        <rect width="250" height="250" fill="#fbfaf4"/><rect width="125" height="125" fill="#cfe5f1"/><rect x="125" y="125" width="125" height="125" fill="#cfe5f1"/>
        <path d="M0 0H250V250" fill="none" stroke="#b9cfdc" stroke-width="4"/><path d="M125 0V250M0 125H250" stroke="#b9cfdc" stroke-width="3"/></pattern>`,
      body:id => `<rect width="1000" height="1000" fill="url(#${id}tl)"/>` },
  },
};
// 手繪感的邊線（固定亂數）
const RS_EDGES = (() => {
  const rnd = rsRand(4), wob = (a, b, n = 14) => {
    let d = `M${a[0]},${a[1]}`;
    for(let i = 1; i <= n; i++){ const t = i / n, j = i === n ? 0 : (rnd() - .5) * 2;
      d += ` L${(a[0] + (b[0] - a[0]) * t + j * .5).toFixed(1)},${(a[1] + (b[1] - a[1]) * t + j).toFixed(1)}`; }
    return d;
  };
  return [['TL','TB',9],['TB','TR',9],['TL','BL',9],['TR','BR',9],['TB','BB',8],['BL','BB',8],['BB','BR',8],['BL','BF',11],['BF','BR',11]]
    .map(([a, b, w]) => `<path d="${wob(RG[a], RG[b])}" stroke="${RS_INK}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
})();
const rsMat = (o, ax, ay, W, H) => `matrix(${(ax[0] - o[0]) / W},${(ax[1] - o[1]) / W},${(ay[0] - o[0]) / H},${(ay[1] - o[1]) / H},${o[0]},${o[1]})`;
/** 畫出整個房間。style = { wall:'cowspot', floor:'grass' }（沒有就是預設）；viewBox 可以只畫房間那一塊（商店預覽用） */
function roomSVG(style, key, viewBox){
  style = style || {};
  const W = ROOM_STYLES.wall[style.wall] || ROOM_STYLES.wall.plain, F = ROOM_STYLES.floor[style.floor] || ROOM_STYLES.floor.wood;
  const id = 'rs' + String(key).replace(/[^a-z0-9]/gi, '');
  const P = k => RG[k].join(',');
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const sh = [[RG.BL[0] + 25, RG.BL[1] + 34], [RG.BB[0], RG.BB[1] + 50], [RG.BR[0] - 25, RG.BR[1] + 34], [RG.BF[0], RG.BF[1] + 34]];
  const bh = 15, base = (a, b) => `<polygon points="${a.join(',')} ${b.join(',')} ${b[0]},${b[1] - bh} ${a[0]},${a[1] - bh}" fill="#f4efe6" stroke="${RS_INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
  const vb = viewBox || '0 0 1242 2688';
  return `<svg viewBox="${vb}" preserveAspectRatio="${viewBox ? 'xMidYMid meet' : 'none'}" xmlns="http://www.w3.org/2000/svg">
    <defs>${W.defs ? W.defs(id) : ''}${F.defs ? F.defs(id) : ''}
      <filter id="${id}bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="18"/></filter></defs>
    <polygon points="${sh.map(p => p.join(',')).join(' ')}" fill="rgba(60,40,25,.28)" filter="url(#${id}bl)"/>
    <g transform="${rsMat(RG.TL, RG.TB, RG.BL, 1000, 600)}">${W.body(id, 'L')}</g>
    <polygon points="${P('TL')} ${P('TB')} ${P('BB')} ${P('BL')}" fill="rgba(60,45,30,.08)"/>
    <g transform="${rsMat(RG.TB, RG.TR, RG.BB, 1000, 600)}">${W.body(id, 'R')}</g>
    <g transform="${rsMat(RG.BB, RG.BR, RG.BL, 1000, 1000)}">${F.body(id)}</g>
    <polygon points="${P('BL')} ${P('BB')} ${P('BR')} ${lerp(RG.BR, RG.BF, .06).join(',')} ${lerp(RG.BB, RG.BF, .06).join(',')} ${lerp(RG.BL, RG.BF, .06).join(',')}" fill="rgba(70,45,25,.12)"/>
    <polygon points="${P('TB')} ${RG.TB[0] - 34},${RG.TB[1] + 19} ${RG.BB[0] - 34},${RG.BB[1] + 19} ${P('BB')}" fill="rgba(70,55,40,.08)"/>
    ${base(RG.BL, RG.BB)}${base(RG.BB, RG.BR)}${RS_EDGES}</svg>`;
}
const roomStyle = () => Object.assign({ wall:null, floor:null }, Store.getJSON('roomStyle', {}));
const ROOM_VB = `${UI.room[0] - 10} ${UI.room[1] - 10} ${UI.room[2] + 20} ${UI.room[3] + 20}`;
let roomBgKey = '';
function renderRoomBg(){
  const st = roomStyle(), k = JSON.stringify(st);
  if(k === roomBgKey) return;
  roomBgKey = k; $('#room-bg').innerHTML = roomSVG(st, 'me');
}

const layerOf = it => it.layer || 'floor';
// 牆上的家具要貼著牆面：左牆往右上斜、右牆往右下斜（角度從房間的線算出來），寬度稍微壓扁一點
const WALL_ANG = {
  L:Math.atan2(RG.BB[1] - RG.BL[1], RG.BB[0] - RG.BL[0]),
  R:Math.atan2(RG.BR[1] - RG.BB[1], RG.BR[0] - RG.BB[0]),
};
const WALL_SX = .86;
function wallSideOf(it, p){ return p.cell && p.cell.k !== 'floor' ? p.cell.k : (anchorOf(it, p)[0] < RG.TB[0] ? 'L' : 'R'); }
function wallTransform(side, flip){ return `skewY(${(WALL_ANG[side] * 180 / Math.PI).toFixed(2)}deg) scaleX(${flip ? -WALL_SX : WALL_SX})`; }
// 已經畫成斜的素材（iso）：掛在「畫的那一面牆」就照原樣，掛到另一面牆就左右翻過來
function isoTransform(it, side, flip){ return ((side !== it.iso) !== !!flip) ? 'scaleX(-1)' : ''; }
const kindsOf = it => layerOf(it) === 'wall' ? ['L', 'R'] : ['floor'];
const furnH = (it, w) => w * UI[it.art][3] / UI[it.art][2];
const roomItems = () => Store.getJSON('room', []);
const saveRoom = list => Store.setJSON('room', list);
// 家具的「腳」：地上的看底部中間、地毯和牆上的看中心 → 這個點會對齊格子中心
function anchorOf(it, p){
  const h = furnH(it, p.w);
  return layerOf(it) === 'floor' ? [p.x + p.w / 2, p.y + h * .94] : [p.x + p.w / 2, p.y + h / 2];
}
function setAnchor(it, p, a){
  const h = furnH(it, p.w);
  p.x = a[0] - p.w / 2; p.y = layerOf(it) === 'floor' ? a[1] - h * .94 : a[1] - h / 2;
}
// 檢查家具有沒有整個在地板（或那一面牆）裡面
function fits(it, p, k){
  const h = furnH(it, p.w), L = layerOf(it), a = anchorOf(it, p);
  const poly = k === 'L' ? POLY.wallL : k === 'R' ? POLY.wallR : POLY.floor;
  let pts;
  if(L === 'floor') pts = [a, [p.x + p.w * .2, a[1]], [p.x + p.w * .8, a[1]]];
  else if(L === 'wall'){
    // 斜過的家具四個角（跟畫面上看到的一樣）
    const t = Math.tan(WALL_ANG[k] || 0), hw = p.w * WALL_SX / 2 * .9, hh = h / 2 * .88;
    pts = [a, ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => [a[0] + sx * hw, a[1] + sy * hh + t * sx * hw])];
  }else pts = [a, [p.x + p.w * .12, p.y + h * .12], [p.x + p.w * .88, p.y + h * .12], [p.x + p.w * .12, p.y + h * .88], [p.x + p.w * .88, p.y + h * .88]];
  return pts.every(q => inPoly(q, poly));
}
function placeAt(it, p, c){ setAnchor(it, p, cellCenter(c)); p.cell = { k:c.k, i:c.i, j:c.j }; return p; }
function tryCell(it, p, c){
  const [n, m] = GRID[c.k];
  if(c.i < 0 || c.j < 0 || c.i >= n || c.j >= m) return false;
  const q = placeAt(it, { ...p }, c);
  return fits(it, q, c.k) ? q : false;
}
/** 離某一點最近、而且放得下的格子（避開 avoid 裡的格子） */
function nearestCell(it, p, pt, avoid = []){
  let best = null, bd = Infinity;
  kindsOf(it).forEach(k => {
    const [n, m] = GRID[k];
    for(let i = 0; i < n; i++) for(let j = 0; j < m; j++){
      const c = { k, i, j }; if(avoid.some(a => sameCell(a, c))) continue;
      const q = tryCell(it, p, c); if(!q) continue;
      const cc = cellCenter(c), d = Math.hypot(cc[0] - pt[0], cc[1] - pt[1]);
      if(d < bd){ bd = d; best = q; }
    }
  });
  return best;
}
function cellOf(it, p){ return p.cell || (nearestCell(it, p, anchorOf(it, p)) || {}).cell || null; }
// 家具佔幾格（腳印）：依照家具在畫面上的寬高換算成格子數
const CELL_PX = { floor:[122, 122], L:[61, 93], R:[61, 93] };   // 一格在畫面上大約多寬、多高（設計稿單位）
function footprint(it, p){
  const c = p.cell; if(!c) return null;
  const [cw, ch] = CELL_PX[c.k], h = furnH(it, p.w);
  const hx = Math.max(.5, (layerOf(it) === 'rug' ? .55 : c.k === 'floor' ? .32 : .42) * p.w / cw);
  const hy = c.k === 'floor' ? hx : Math.max(.5, .42 * h / ch);
  return { k:c.k, layer:layerOf(it), ci:c.i + .5, cj:c.j + .5, hx, hy };
}
function overlaps(a, b){
  return a && b && a.k === b.k && a.layer === b.layer &&
    Math.abs(a.ci - b.ci) < a.hx + b.hx - .01 && Math.abs(a.cj - b.cj) < a.hy + b.hy - .01;
}
// 會互相擋住的家具：地毯跟地毯、地上跟地上、同一面牆上的
function others(exceptId){
  return roomItems().filter(q => q.id !== exceptId).map(q => {
    const it = shopItem(q.id); if(!it) return null;
    const p = { ...q, w:q.w || UI[it.art][2] }; p.cell = cellOf(it, p);
    return footprint(it, p);
  }).filter(Boolean);
}
const blocked = (it, p) => { const f = footprint(it, p); return !!f && others(p.id).some(o => overlaps(f, o)); };
function footPoly(f){
  const [n, m] = GRID[f.k], cl = (v, M) => Math.max(0, Math.min(M, v));
  const i0 = cl(f.ci - f.hx, n), i1 = cl(f.ci + f.hx, n), j0 = cl(f.cj - f.hy, m), j1 = cl(f.cj + f.hy, m);
  return [[i0, j0], [i1, j0], [i1, j1], [i0, j1]].map(([i, j]) => gridPt(f.k, i / n, j / m));
}
function furnSpot(it){
  const b = UI[it.art], s = it.spot || [ROOM[0] + ROOM[2] / 2 - b[2] / 2, ROOM[1] + ROOM[3] / 2 - b[3] / 2, b[2]];
  const p = { id:it.id, x:s[0], y:s[1], w:s[2], flip:false };
  // 先找預設位置附近「沒有被擋住」的格子
  const pt = anchorOf(it, p), list = [];
  kindsOf(it).forEach(k => { const [n, m] = GRID[k]; for(let i = 0; i < n; i++) for(let j = 0; j < m; j++){
    const q = tryCell(it, p, { k, i, j }); if(!q) continue;
    const cc = cellCenter(q.cell); list.push([Math.hypot(cc[0] - pt[0], cc[1] - pt[1]), q]);
  } });
  list.sort((a, b) => a[0] - b[0]);
  const free = list.find(([, q]) => !blocked(it, q));
  return (free || list[0] || [0, p])[1];
}
function zFor(it, p){
  const L = layerOf(it);
  if(L === 'rug') return 1;
  if(L === 'wall') return 3;
  return 10 + Math.round(anchorOf(it, p)[1]);
}

/** 畫出一組家具（自己的小窩、好友的小窩共用） */
function drawFurniture(layer, items, onTap){
  items.forEach(p => {
    const it = shopItem(p.id); if(!it || !UI[it.art]) return;
    const w = p.w || UI[it.art][2], h = furnH(it, w);
    const f = document.createElement('div');
    f.className = 'furn'; f.dataset.id = p.id;
    place(f, [p.x, p.y, w, h]);
    f.style.zIndex = zFor(it, { ...p, w });
    // 地毯：把圖轉 45 度再壓扁，看起來就像平鋪在等角的地板上
    // 牆上的家具：整個斜成牆面的方向（虛線框也會跟著斜）
    const isWall = layerOf(it) === 'wall';
    const tf = isWall ? '' : (layerOf(it) === 'rug' && !it.iso ? 'scaleY(.58) rotate(45deg) ' : '') + (p.flip ? 'scaleX(-1)' : '');
    if(isWall){ const side = wallSideOf(it, { ...p, w }); f.style.transform = it.iso ? isoTransform(it, side, p.flip) : wallTransform(side, p.flip); }
    f.innerHTML = `<img src="${A(it.art)}" draggable="false" style="${tf ? 'transform:' + tf : ''}">`;
    if(layerOf(it) === 'rug') f.classList.add('rug');
    f.addEventListener('pointerdown', e => onTap ? onTap(e, p, f) : wiggle(f));
    // 地上的家具：腳下畫一個貼在地板上的橢圓影子，看起來才像真的放在地上
    if(layerOf(it) === 'floor'){
      const a = anchorOf(it, { ...p, w }), rx = w * .4, ry = rx * .42;
      const sh = document.createElement('div'); sh.className = 'furn-shadow'; sh.dataset.for = p.id;
      place(sh, [a[0] - rx, a[1] - ry * 1.1, rx * 2, ry * 2]);
      sh.style.zIndex = zFor(it, { ...p, w }) - 1;
      layer.appendChild(sh);
    }
    layer.appendChild(f);
  });
}
const wiggle = el => el.animate([{ rotate:'0deg' }, { rotate:'-5deg' }, { rotate:'5deg' }, { rotate:'0deg' }], 350);

let editing = false, placing = null;   // placing = { p:正在擺的家具（暫存）, isNew }
onEnter.room = arg => {
  if(holdStop) holdStop();
  placing = null;
  editing = arg === 'edit' || !!(arg && arg.place);
  if(arg && arg.place) startPlacing(arg.place);
  renderRoom();
};
function startPlacing(id){
  const it = shopItem(id), cur = roomItems().find(q => q.id === id);
  if(!it) return;
  if(cur){
    const p = { ...cur, w:cur.w || UI[it.art][2] };
    placing = { p:nearestCell(it, p, anchorOf(it, p)) || p, isNew:false, orig:cur };
  }else placing = { p:furnSpot(it), isNew:true };
}
$('#btn-edit').onclick = () => {
  if(placing){ sfxBad(); toast('先按綠色 ✓ 完成擺放'); bumpCheck(); return; }
  beep(600, .06); editing = !editing; renderRoom();
  if(!editing) toast('小窩佈置好了！');
};
function bumpCheck(){ const c = $('#room-furn .rm-ok'); if(c){ c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } }

function gridSVG(showWalls){
  const lines = [];
  const fam = (k, n, m) => {
    for(let i = 1; i < n; i++) lines.push([gridPt(k, i / n, 0), gridPt(k, i / n, 1)]);
    for(let j = 1; j < m; j++) lines.push([gridPt(k, 0, j / m), gridPt(k, 1, j / m)]);
  };
  fam('floor', ...GRID.floor);
  if(showWalls){ fam('L', ...GRID.L); fam('R', ...GRID.R); }
  let hl = '';
  if(placing && placing.p.cell){
    const it = shopItem(placing.p.id), bad = blocked(it, placing.p), f = footprint(it, placing.p);
    hl = `<polygon class="cell-hl ${bad ? 'bad' : ''}" points="${footPoly(f).map(p => p.join(',')).join(' ')}"/>`;
  }
  return `<svg class="room-grid" viewBox="0 0 1242 2688" preserveAspectRatio="none">
    <polygon points="${POLY.floor.map(p => p.join(',')).join(' ')}" fill="rgba(255,255,255,.10)"/>
    ${lines.map(([a, b]) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`).join('')}${hl}</svg>`;
}

function renderRoom(){
  renderRoomBg();
  const layer = $('#room-furn');
  const wallItem = placing && layerOf(shopItem(placing.p.id)) === 'wall';
  layer.innerHTML = editing ? gridSVG(wallItem) : '';
  $('#s-room').classList.toggle('editing', editing);
  $('#s-room').classList.toggle('placing', !!placing);
  let list = roomItems();
  if(placing) list = [...list.filter(q => q.id !== placing.p.id), placing.p];
  drawFurniture(layer, list, (e, p, el) => {
    e.stopPropagation();
    if(!editing){ wiggle(el); return; }
    if(placing && placing.p.id !== p.id){ sfxBad(); toast('先按綠色 ✓ 完成擺放'); bumpCheck(); return; }
    if(!placing){ startPlacing(p.id); beep(800, .04); renderRoom(); }
    startDrag(e);
  });
  if(placing) drawPlaceUI(layer);

  const placed = roomItems(), own = owned().furn.filter(id => shopItem(id) && !shopItem(id).kind);
  const free = own.filter(id => !placed.some(p => p.id === id) && !(placing && placing.p.id === id));
  $('#room-tray').style.display = editing && !placing ? 'flex' : 'none';
  $('#room-tray').innerHTML = `<div class="ti ti-style tap" id="ti-style"><span></span><small>牆壁<br>地板</small></div>` + (free.length
    ? free.map(id => `<div class="ti tap" data-id="${id}"><img src="${A(shopItem(id).art)}"></div>`).join('')
    : `<div class="empty">${own.length ? '家具都擺好了！點家具可以再移動' : '還沒有家具，到商店逛逛吧'}</div>`);
  $('#ti-style').onclick = () => { beep(700, .05); stylePicker(); };
  $$('#room-tray .ti[data-id]').forEach(t => t.onclick = () => { startPlacing(t.dataset.id); beep(800, .06); renderRoom(); });
  $('#room-hint').style.display = editing ? 'none' : '';
  $('#room-hint').innerHTML = own.length
    ? (placed.length ? '點右下角的扳手，重新佈置小窩' : '你的小窩還空空的～點右下角的扳手開始佈置')
    : '到商店買家具，回來用扳手佈置你的小窩';
}

/* ---- 擺放中：方向箭頭、工具列、✓ ---- */
// 每個箭頭：格子怎麼動（di, dj），以及畫面上箭頭指的方向
function arrowDefs(it, p){
  const c = p.cell || { k:'floor' }, d = k => unitV(FRAME[c.k][k]);
  if(c.k === 'floor') return [
    { di:-1, dj:0, v:d('a').map(x => -x) },   // ↖
    { di:0, dj:-1, v:d('b').map(x => -x) },   // ↗
    { di:0, dj:1, v:d('b') },                 // ↙
    { di:1, dj:0, v:d('a') },                 // ↘
  ];
  return [
    { di:0, dj:1, v:[0, -1] }, { di:0, dj:-1, v:[0, 1] },
    { di:1, dj:0, v:d('a') }, { di:-1, dj:0, v:d('a').map(x => -x) },
  ];
}
function drawPlaceUI(layer){
  const p = placing.p, it = shopItem(p.id), h = furnH(it, p.w);
  const el = $(`.furn[data-id="${p.id}"]`, layer);
  const bad = blocked(it, p);
  if(el){ el.classList.add('sel'); el.classList.toggle('bad', bad); el.style.zIndex = 5000; }
  const shEl = $(`.furn-shadow[data-for="${p.id}"]`, layer); if(shEl) shEl.style.zIndex = 4999;
  const center = [p.x + p.w / 2, p.y + h / 2];
  const R = Math.hypot(p.w, h) / 2 * .82 + 70;
  arrowDefs(it, p).forEach(a => {
    const at = add(center, a.v, R);
    const b = document.createElement('button');
    b.className = 'rm-arrow tap';
    const S = 100; place(b, [at[0] - S / 2, at[1] - S / 2, S, S]);
    const deg = Math.atan2(a.v[1], a.v[0]) * 180 / Math.PI;
    b.innerHTML = `<svg viewBox="0 0 24 24" style="transform:rotate(${deg}deg)"><path d="M4 12h12M11 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    holdRepeat(b, () => step(a.di, a.dj));
    layer.appendChild(b);
  });
  // 工具列（在家具下面，太下面就放上面）
  const barW = 700, barH = 130;
  let by = p.y + h + R * .45 + 60; if(by + barH > 2330) by = Math.max(330, p.y - R * .45 - 60 - barH);
  const bx = Math.max(20, Math.min(1242 - barW - 20, center[0] - barW / 2));
  const bar = document.createElement('div'); bar.className = 'rm-bar';
  place(bar, [bx, by, barW, barH]);
  bar.innerHTML = `
    <button class="tap" data-a="turn">↻<small>轉向</small></button>
    <button class="tap" data-a="smaller">－<small>縮小</small></button>
    <button class="tap" data-a="bigger">＋<small>放大</small></button>
    <button class="tap" data-a="remove">⤓<small>收回</small></button>
    <button class="tap rm-ok ${bad ? 'is-bad' : ''}" data-a="ok"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  bar.addEventListener('pointerdown', e => e.stopPropagation());
  $$('button', bar).forEach(b => b.onclick = () => placeAction(b.dataset.a));
  layer.appendChild(bar);
}
// 按住箭頭會一直走；放開手指（在畫面任何地方）就停
// 注意：每走一步畫面會重畫、按鈕會換新，所以「放開」要聽整個視窗，不能只聽按鈕
let holdStop = null;
function holdRepeat(btn, fn){
  btn.addEventListener('pointerdown', e => {
    e.stopPropagation(); e.preventDefault();
    if(holdStop) holdStop();
    let t2 = null;
    const t1 = setTimeout(() => { t2 = setInterval(() => { if(!placing) return holdStop && holdStop(); fn(); }, 140); }, 350);
    holdStop = () => {
      clearTimeout(t1); clearInterval(t2); holdStop = null;
      ['pointerup', 'pointercancel', 'blur'].forEach(ev => removeEventListener(ev, holdStop0));
    };
    const holdStop0 = holdStop;
    ['pointerup', 'pointercancel', 'blur'].forEach(ev => addEventListener(ev, holdStop0));
    fn();
  });
}
/** 往某個方向走一格；牆上的家具走到牆角會換到另一面牆 */
function step(di, dj){
  if(!placing) return;
  const p = placing.p, it = shopItem(p.id), c = p.cell || cellOf(it, p);
  if(!c) return;
  let next = { k:c.k, i:c.i + di, j:c.j + dj };
  const [n] = GRID[c.k];
  if(c.k === 'L' && next.i >= n) next = { k:'R', i:0, j:c.j };
  else if(c.k === 'R' && next.i < 0) next = { k:'L', i:GRID.L[0] - 1, j:c.j };
  const q = tryCell(it, p, next);
  if(!q){ sfxBad(); if(holdStop) holdStop(); return; }
  placing.p = q; beep(520, .02, 'sine', .05); renderRoom();
}
function placeAction(a){
  if(holdStop) holdStop();
  if(!placing) return;
  const p = placing.p, it = shopItem(p.id);
  if(a === 'ok'){
    if(blocked(it, p)){ sfxBad(); toast('這一格已經有家具了\n換個位置吧！'); return; }
    const list = roomItems().filter(q => q.id !== p.id);
    list.push({ id:p.id, x:Math.round(p.x), y:Math.round(p.y), w:Math.round(p.w), flip:!!p.flip, cell:p.cell });
    saveRoom(list); placing = null; sfxGood(); toast('擺放完成！'); renderRoom(); return;
  }
  if(a === 'remove'){
    saveRoom(roomItems().filter(q => q.id !== p.id)); placing = null; beep(500, .06); toast(`「${it.name}」收回去了`); renderRoom(); return;
  }
  beep(700, .05);
  if(a === 'turn'){
    const c = p.cell;
    if(layerOf(it) === 'wall' && c){
      // 牆上的家具：轉到另一面牆（左右對稱的位置）
      const other = { k:c.k === 'L' ? 'R' : 'L', i:GRID.L[0] - 1 - c.i, j:c.j };
      const q = tryCell(it, p, other) || nearestCell(it, p, cellCenter(other));
      if(q) placing.p = q;
    }else p.flip = !p.flip;
  }
  if(a === 'bigger' || a === 'smaller'){
    const base = UI[it.art][2];
    const nw = Math.max(base * W_MIN, Math.min(base * W_MAX, p.w * (a === 'bigger' ? 1.15 : 1 / 1.15)));
    const q = p.cell && tryCell(it, { ...p, w:nw }, p.cell);
    if(Math.abs(nw - p.w) < .5 || !q){ sfxBad(); toast(a === 'bigger' ? '不能再大了' : '不能再小了'); return; }
    placing.p = q;
  }
  renderRoom();
}
function startDrag(e){
  const p0 = { ...placing.p }, it = shopItem(p0.id), sx = e.clientX, sy = e.clientY, a0 = anchorOf(it, p0);
  let moved = false, lastKey = '';
  const move = ev => {
    const dx = (ev.clientX - sx) / U, dy = (ev.clientY - sy) / U;
    if(!moved && Math.hypot(dx, dy) < 10) return;
    moved = true;
    const q = nearestCell(it, p0, [a0[0] + dx, a0[1] + dy]);   // 拖曳時自動對齊最近的格子
    if(!q) return;
    const key = `${q.cell.k}${q.cell.i},${q.cell.j}`;
    if(key === lastKey) return;
    lastKey = key;
    placing.p = q; beep(520, .015, 'sine', .04); renderRoom();
  };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

/* =========================================================
   好友（雙向）：輸入對方的好友 ID 加好友 → 兩個人的好友名單都會出現對方
   - 好友名單從 FNCloud.watchFriends 即時更新（Firebase 或本機模式）
   - data.js 的 demoFriends 是示範好友（展示用）
   ========================================================= */
let friendLinks = [], friendsUnwatch = null;
const profileCache = {};
const otherFid = l => (l.fids || []).find(x => x !== (FNCloud.user || {}).friendId) || '';
const isAccepted = l => (l.status || 'accepted') === 'accepted';
const friendIds = () => friendLinks.filter(isAccepted).map(otherFid).filter(Boolean);
const inRequests = () => friendLinks.filter(l => !isAccepted(l) && l.from !== (FNCloud.user || {}).uid).map(otherFid).filter(Boolean);
const outRequests = () => friendLinks.filter(l => !isAccepted(l) && l.from === (FNCloud.user || {}).uid).map(otherFid).filter(Boolean);
const chatSeen = () => Store.getJSON('chatSeen', {});
function unreadOf(fid){
  const me = FNCloud.user; if(!me) return 0;
  const demo = (G.demoFriends || []).find(d => d.friendId === fid);
  if(demo){ const m = demoChat()[fid] || []; const seen = chatSeen()[fid] || 0; return m.filter(x => x.from !== me.uid && x.at > seen).length; }
  const l = friendLinks.find(x => otherFid(x) === fid);
  return l && l.lastFrom && l.lastFrom !== me.uid && (l.lastAt || 0) > (chatSeen()[fid] || 0) ? 1 : 0;
}
function totalUnread(){ return [...friendIds(), ...(G.demoFriends || []).map(d => d.friendId)].reduce((n, f) => n + (unreadOf(f) ? 1 : 0), 0); }
function renderChatBadge(){
  const n = totalUnread();
  $$('.chat-badge').forEach(b => { b.textContent = n > 9 ? '9+' : n; b.style.display = n ? '' : 'none'; });
}
async function loadProfile(fid){
  if(profileCache[fid]) return profileCache[fid];
  try{ const pr = await FNCloud.getProfile(fid); if(pr) profileCache[fid] = pr; return pr; }catch(e){ return null; }
}
/** 登入後開始即時接收好友名單（對方加我，我這邊也會馬上出現） */
function startFriendWatch(){
  if(friendsUnwatch){ friendsUnwatch(); friendsUnwatch = null; }
  friendLinks = [];
  if(!FNCloud.user) return;
  let first = true;
  friendsUnwatch = FNCloud.watchFriends(list => {
    const before = first ? null : inRequests();
    friendLinks = list.sort((a, b) => (b.lastAt || b.createdAt || 0) - (a.lastAt || a.createdAt || 0));
    if(before && inRequests().some(f => !before.includes(f))) toast('有人想加你為好友！\n到好友頁看看', 2400);
    if(first){
      first = false;
      // 舊版存在自己存檔裡的好友 → 搬成雙向好友
      const old = [...(Store.getJSON('friends', []) || []), ...(Store.getJSON('friendsAdded', []) || [])].filter(x => /^user\d{5,6}$/.test(x));
      const have = friendIds();
      old.filter(f => !have.includes(f)).forEach(f => FNCloud.addFriend(f).catch(() => {}));
      if(old.length){ Store.setJSON('friends', []); try{ localStorage.removeItem('feiniu_friendsAdded'); }catch(e){} }
    }
    Promise.all(friendLinks.map(otherFid).filter(Boolean).map(loadProfile)).then(() => {
      if(current === 'friends') renderFriendList();
      if(current === 'chat' && !chatWith) renderChatList();
    });
    renderChatBadge();
  });
}
function friendRow(f, opts = {}){
  const av = avatarHTML({ color:f.color || G.avatarColors[0], frame:f.frame == null ? -1 : f.frame }, true);
  const un = unreadOf(f.friendId);
  return `<div class="friend-row tap" data-f="${esc(f.friendId)}">
    <div class="fav avatar">${av}</div>
    <div class="fmeta"><div class="fname">${esc(f.name || f.friendId)}${opts.demo ? ' <span class="tag">示範</span>' : ''}${un ? ' <span class="un-dot"></span>' : ''}</div>
      <div class="fsub">${opts.loading ? '讀取中…' : `${esc(f.friendId)}・過關 ${f.done || 0} / ${G.levels.length}`}</div></div>
    <div class="fgo">看小窩 ›</div></div>`;
}
function requestRow(fid, incoming){
  const f = profileCache[fid] || { friendId:fid };
  const av = avatarHTML({ color:f.color || G.avatarColors[0], frame:f.frame == null ? -1 : f.frame }, true);
  return `<div class="friend-row req-row" data-f="${esc(fid)}">
    <div class="fav avatar">${av}</div>
    <div class="fmeta"><div class="fname">${esc(f.name || fid)}</div>
      <div class="fsub">${incoming ? '想加你為好友' : '已送出邀請，等對方同意'}</div></div>
    <div class="req-btns">${incoming
      ? '<button class="btn req-yes tap">接受</button><button class="btn ghost req-no tap">拒絕</button>'
      : '<button class="btn ghost req-no tap">取消</button>'}</div></div>`;
}
function renderFriendList(){
  const me = FNCloud.user, ids = me ? friendIds() : [], demos = G.demoFriends || [];
  const inc = me ? inRequests() : [], out = me ? outRequests() : [];
  const list = $('#friend-list');
  list.innerHTML = (inc.length ? `<div class="fr-h">好友邀請</div>` + inc.map(id => requestRow(id, true)).join('') : '')
    + (out.length ? `<div class="fr-h">等待對方同意</div>` + out.map(id => requestRow(id, false)).join('') : '')
    + ((inc.length || out.length) && ids.length ? `<div class="fr-h">我的好友</div>` : '')
    + (ids.length || inc.length || out.length ? '' : `<div class="fr-empty">${me ? '還沒有好友～把上面的好友 ID 給朋友，<br>或在上面輸入朋友的 ID 送出好友邀請！' : ''}</div>`)
    + ids.map(id => friendRow(profileCache[id] || { friendId:id }, { loading:!profileCache[id] })).join('')
    + demos.map(d => friendRow(d, { demo:true })).join('');
  $$('.friend-row:not(.req-row)', list).forEach(r => r.onclick = () => go('visit', r.dataset.f));
  $$('.req-row', list).forEach(r => {
    const fid = r.dataset.f, name = (profileCache[fid] || {}).name || fid;
    const yes = $('.req-yes', r), no = $('.req-no', r);
    if(yes) yes.onclick = async () => { try{ await FNCloud.acceptFriend(fid); sfxGood(); toast(`和「${name}」成為好友了！`); }catch(e){ sfxBad(); toast(e.message || '失敗了，請稍後再試'); } };
    no.onclick = async () => { try{ await FNCloud.removeFriend(fid); toast(yes ? '已拒絕邀請' : '已取消邀請'); }catch(e){ sfxBad(); toast(e.message || '失敗了，請稍後再試'); } };
  });
  renderChatBadge();
}
onEnter.friends = () => {
  const me = FNCloud.user;
  $('#my-fid').innerHTML = me
    ? `我的好友 ID：<b>${esc(me.friendId)}</b> <span class="tap copy-id">複製</span>`
    : `<span class="tap" id="fr-login">登入帳號才能加好友 ›</span>`;
  const cp = $('#my-fid .copy-id'); if(cp) cp.onclick = () => { try{ navigator.clipboard.writeText(me.friendId); toast('已複製好友 ID\n傳給朋友，他就能加你'); }catch(e){ toast(me.friendId); } };
  const fl = $('#fr-login'); if(fl) fl.onclick = () => go('login');
  renderFriendList();
};
const fin = $('#friend-input');
const syncInput = () => { fin.style.background = (document.activeElement === fin || fin.value) ? '#7d8549' : 'transparent'; };
fin.addEventListener('focus', syncInput); fin.addEventListener('blur', syncInput); fin.addEventListener('input', syncInput);
const needLogin = () => { sfxBad(); toast('要先登入帳號才能加好友喔！'); setTimeout(() => go('login'), 900); };
fin.addEventListener('focus', () => { if(!FNCloud.user){ fin.blur(); needLogin(); } });
let searching = false;
async function searchFriend(){
  const me = FNCloud.user; if(!me){ needLogin(); return; }
  if(searching) return;
  const v = fin.value.replace(/\s/g, '').toLowerCase();
  if(!v){ fin.focus(); toast('請輸入好友 ID\n例如 user123456'); return; }
  if(!/^user\d{5,6}$/.test(v)){ sfxBad(); toast('請輸入好友 ID\n例如 user123456'); return; }
  if(v === me.friendId){ toast('這是你自己的 ID 喔！'); return; }
  if(friendIds().includes(v)){ toast('已經是好友了'); return; }
  if(outRequests().includes(v)){ toast('已經送出邀請了\n等對方同意喔'); return; }
  searching = true; toast('搜尋中…');
  try{
    const { pr, state } = await FNCloud.addFriend(v);
    profileCache[v] = pr;
    fin.value = ''; fin.blur(); syncInput(); sfxGood();
    toast(state === 'accepted' ? `「${pr.name || v}」也邀請過你\n你們成為好友了！`
      : state === 'already' ? '已經是好友了'
      : `已送出好友邀請給「${pr.name || v}」\n對方同意後就會成為好友`, 2600);
    if(current === 'friends') renderFriendList();
  }catch(err){ sfxBad(); toast(err.message || '加好友失敗，請稍後再試'); }
  finally{ searching = false; }
}
fin.addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); searchFriend(); } });
$('#friend-go').onclick = () => { beep(760, .05); searchFriend(); };
$('#chat-btn').onclick = () => { beep(760, .05); go('chat'); };

/* ---- 好友的小窩（只能看，不能改） ---- */
onEnter.visit = async fid => {
  const head = $('#visit-head'), foot = $('#visit-foot'), layer = $('#visit-furn');
  layer.innerHTML = ''; foot.innerHTML = ''; $('#visit-bg').innerHTML = roomSVG(null, 'vblank');
  const demo = (G.demoFriends || []).find(d => d.friendId === fid);
  head.innerHTML = `<div class="vh-name">讀取中…</div>`;
  let pr = demo || profileCache[fid];
  if(!pr) pr = await loadProfile(fid);
  else if(!demo) loadProfile(fid);
  if(current !== 'visit') return;
  if(!pr){ head.innerHTML = `<div class="vh-name">找不到這位好友</div>`; return; }
  head.innerHTML = `<div class="avatar vh-av">${avatarHTML({ color:pr.color || G.avatarColors[0], frame:pr.frame == null ? -1 : pr.frame }, true)}</div>
    <div><div class="vh-name">${esc(pr.name || fid)} 的小窩</div>
    <div class="vh-sub">${esc(pr.friendId)}・過關 ${pr.done || 0} / ${G.levels.length}${demo ? '・示範' : ''}</div></div>`;
  const room = pr.room || [];
  $('#visit-bg').innerHTML = roomSVG(pr.style, 'v' + fid);
  drawFurniture(layer, room, null);
  const isFriend = demo || (FNCloud.user && friendIds().includes(fid));
  foot.innerHTML = (isFriend && FNCloud.user ? `<button class="btn" id="vh-chat">跟${esc(pr.name || '好友')}聊天</button>` : '')
    + (room.length ? `<div class="vh-tip">點家具會動一下喔！</div>` : `<div class="vh-tip">${esc(pr.name || '好友')}的小窩還空空的～</div>`);
  const vc = $('#vh-chat'); if(vc) vc.onclick = () => go('chat', fid);
  if(!demo && FNCloud.user && friendIds().includes(fid)){
    foot.innerHTML += `<button class="tap vh-del" id="vh-del">刪除好友</button>`;
    const vc2 = $('#vh-chat'); if(vc2) vc2.onclick = () => go('chat', fid);
    $('#vh-del').onclick = () => modal(`<h2>刪除好友？</h2><p style="text-align:center">確定要把「${esc(pr.name || fid)}」從好友名單刪除嗎？<br>（聊天紀錄也會一起刪掉）</p>
      <div class="btns"><button class="btn ghost" id="dl-no">取消</button><button class="btn" id="dl-yes">刪除</button></div>`, p => {
        $('#dl-no', p).onclick = closeModal;
        $('#dl-yes', p).onclick = async () => { try{ await FNCloud.removeFriend(fid); }catch(e){} closeModal(); toast('已刪除好友'); go('friends'); };
      });
  }
};

/* =========================================================
   聊天（好友頁右下的聊天按鈕 → 選好友 → 對話）
   - 為了小朋友的安全：一則最多 60 個字，不能傳電話號碼、網址；常用句和表情可以直接點
   - 示範好友會自動回話（存在自己的存檔裡）
   ========================================================= */
let chatWith = null, chatUnwatch = null, chatMsgs = [];
const demoChat = () => Store.getJSON('demoChat', {});
const fmtChatTime = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('zh-TW', { hour:'2-digit', minute:'2-digit', hour12:false }) : `${d.getMonth() + 1}/${d.getDate()}`; };
function markSeen(fid){ const s = chatSeen(); s[fid] = Date.now(); Store.setJSON('chatSeen', s); renderChatBadge(); }
onEnter.chat = fid => {
  if(!FNCloud.user){ go('login'); return; }
  chatWith = fid || null;
  $('#s-chat').classList.toggle('in-room', !!chatWith);
  if(chatWith) openChatRoom(chatWith); else renderChatList();
};
onLeave.chat = () => { if(chatUnwatch){ chatUnwatch(); chatUnwatch = null; } chatWith = null; };
function chatPeople(){
  const ids = friendIds(), demos = G.demoFriends || [];
  const rows = ids.map(id => {
    const l = friendLinks.find(x => otherFid(x) === id) || {};
    return { fid:id, pr:profileCache[id] || { friendId:id }, last:l.lastText || '', at:l.lastAt || 0 };
  });
  demos.forEach(d => { const m = demoChat()[d.friendId] || [], last = m[m.length - 1]; rows.push({ fid:d.friendId, pr:d, demo:true, last:last ? last.text : '', at:last ? last.at : 0 }); });
  return rows.sort((a, b) => b.at - a.at);
}
function renderChatList(){
  $('#s-chat').classList.remove('in-room');
  $('#chat-head').innerHTML = `<button class="tap chat-back" id="chat-back">‹ 好友</button><div class="chat-title">聊天</div>`;
  $('#chat-back').onclick = () => go('friends');
  const rows = chatPeople();
  $('#chat-list').innerHTML = rows.length ? rows.map(r => `<div class="chat-row tap" data-f="${esc(r.fid)}">
      <div class="avatar ch-av">${avatarHTML({ color:r.pr.color || G.avatarColors[0], frame:-1 })}</div>
      <div class="ch-meta"><div class="ch-name">${esc(r.pr.name || r.fid)}${r.demo ? ' <span class="tag">示範</span>' : ''}</div>
        <div class="ch-last">${r.last ? esc(r.last) : '點一下開始聊天'}</div></div>
      <div class="ch-side">${r.at ? `<div class="ch-time">${fmtChatTime(r.at)}</div>` : ''}${unreadOf(r.fid) ? '<span class="un-dot"></span>' : ''}</div></div>`).join('')
    : `<div class="fr-empty">還沒有好友可以聊天～<br>先到好友頁加好友吧！</div>`;
  $$('.chat-row').forEach(r => r.onclick = () => { beep(760, .04); chatWith = r.dataset.f; $('#s-chat').classList.add('in-room'); openChatRoom(chatWith); });
}
function openChatRoom(fid){
  if(chatUnwatch){ chatUnwatch(); chatUnwatch = null; }
  const demo = (G.demoFriends || []).find(d => d.friendId === fid);
  const pr = demo || profileCache[fid] || { friendId:fid };
  $('#chat-head').innerHTML = `<button class="tap chat-back" id="chat-back">‹</button>
    <div class="avatar ch-av sm">${avatarHTML({ color:pr.color || G.avatarColors[0], frame:-1 })}</div>
    <div class="chat-title">${esc(pr.name || fid)}</div>`;
  $('#chat-back').onclick = () => { if(chatUnwatch){ chatUnwatch(); chatUnwatch = null; } chatWith = null; renderChatList(); };
  $('#chat-quick').innerHTML = [...(G.chatQuick || []).map(t => `<button class="tap q" data-t="${esc(t)}">${esc(t)}</button>`),
    ...(G.chatStickers || []).map(t => `<button class="tap st" data-t="${esc(t)}">${t}</button>`)].join('');
  $$('#chat-quick button').forEach(b => b.onclick = () => sendChat(b.dataset.t));
  chatMsgs = [];
  renderMsgs(pr);
  if(demo){
    const show = () => { chatMsgs = demoChat()[fid] || []; renderMsgs(pr); markSeen(fid); };
    show(); chatUnwatch = () => {}; openChatRoom._demoShow = show;
  }else{
    chatUnwatch = FNCloud.watchMsgs(fid, list => { chatMsgs = list; if(chatWith === fid){ renderMsgs(pr); markSeen(fid); } });
    markSeen(fid);
  }
}
function renderMsgs(pr){
  const me = FNCloud.user, box = $('#chat-msgs');
  let lastDay = '';
  box.innerHTML = chatMsgs.length ? chatMsgs.map(m => {
    const day = new Date(m.at).toLocaleDateString('zh-TW', { month:'numeric', day:'numeric' });
    const sep = day !== lastDay ? `<div class="msg-day">${day}</div>` : ''; lastDay = day;
    const mine = m.from === me.uid, big = /^\p{Extended_Pictographic}+$/u.test(m.text) && [...m.text].length <= 3;
    return `${sep}<div class="msg ${mine ? 'mine' : ''}"><div class="bubble ${big ? 'big' : ''}">${esc(m.text)}</div><div class="mt">${fmtChatTime(m.at).replace(/^\d+\/\d+$/, '')}</div></div>`;
  }).join('') : `<div class="msg-empty">跟${esc(pr.name || '好友')}打聲招呼吧！</div>`;
  box.scrollTop = box.scrollHeight;
}
// 為了安全：不能傳電話、網址、Email；不雅字會被換成＊
function checkChat(t){
  t = String(t || '').replace(/\s+/g, ' ').trim();
  if(!t) return { err:'' };
  if([...t].length > 60) return { err:'一次最多 60 個字喔' };
  if(/\d[\d\s\-]{6,}\d/.test(t) || /(https?:|www\.|\.com|\.tw|@|line\s*id)/i.test(t)) return { err:'為了安全，不能傳電話、網址或帳號喔！' };
  (G.chatBlock || []).forEach(w => { if(w) t = t.split(w).join('＊'.repeat([...w].length)); });
  return { text:t };
}
async function sendChat(raw){
  const fid = chatWith; if(!fid) return;
  const r = checkChat(raw);
  if(r.err !== undefined){ if(r.err){ sfxBad(); toast(r.err); } return; }
  const demo = (G.demoFriends || []).find(d => d.friendId === fid);
  $('#chat-input').value = '';
  if(demo){
    const all = demoChat(); const list = all[fid] = all[fid] || [];
    list.push({ from:FNCloud.user.uid, text:r.text, at:Date.now() }); Store.setJSON('demoChat', all);
    beep(900, .04); openChatRoom._demoShow && openChatRoom._demoShow();
    // 示範好友自動回話
    setTimeout(() => {
      const a2 = demoChat(), l2 = a2[fid] = a2[fid] || [];
      const lines = demo.replies || G.chatDemoReplies || ['哞～'];
      l2.push({ from:'demo', text:lines[Math.floor(Math.random() * lines.length)], at:Date.now() });
      if(l2.length > 100) a2[fid] = l2.slice(-100);
      Store.setJSON('demoChat', a2);
      if(chatWith === fid && current === 'chat'){ beep(1200, .05); openChatRoom._demoShow && openChatRoom._demoShow(); } else renderChatBadge();
    }, 900 + Math.random() * 900);
    return;
  }
  try{ await FNCloud.sendMsg(fid, r.text); beep(900, .04); }
  catch(e){ sfxBad(); toast(e.message || '傳送失敗，請稍後再試'); $('#chat-input').value = raw; }
}
$('#chat-send').onclick = () => sendChat($('#chat-input').value);
$('#chat-input').addEventListener('keydown', e => { if(e.key === 'Enter' && !e.isComposing){ e.preventDefault(); sendChat($('#chat-input').value); } });

/* =========================================================
   圖鑑＋掃描（影像辨識）
   ========================================================= */
let dexTab = G.dexTabs[0].id;
const dexPhotos = () => Store.getJSON('dexPhotos', {});
function dexHas(e){
  if(dexPhotos()[e.id]) return true;
  return !!(e.butterfly && (Store.getJSON('dex', {}).butterfly || []).includes(e.name));
}
const BF_COLOR = { euploea:'hue-rotate(230deg) saturate(1.4)', danaus:'none', pieris:'grayscale(1) brightness(1.6)' };
// 分頁圖示（手繪風格 SVG）
const DEX_ICONS = {
  animal:`<svg viewBox="0 0 100 100"><g stroke="#2b2622" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M18 34 Q4 30 6 42 Q10 50 24 46Z" fill="#f7f3ec"/><path d="M82 34 Q96 30 94 42 Q90 50 76 46Z" fill="#f7f3ec"/>
    <path d="M30 22 Q26 10 34 8 M70 22 Q74 10 66 8" fill="none"/>
    <path d="M22 40 Q22 18 50 18 Q78 18 78 40 L76 66 Q74 90 50 90 Q26 90 24 66Z" fill="#f7f3ec"/>
    <path d="M60 20 Q80 22 77 44 Q66 40 60 20Z" fill="#2b2622" stroke-width="2"/>
    <ellipse cx="50" cy="74" rx="22" ry="14" fill="#f4b8b8"/></g>
    <circle cx="38" cy="46" r="4.5" fill="#2b2622"/><circle cx="62" cy="46" r="4.5" fill="#2b2622"/>
    <ellipse cx="42" cy="74" rx="3.5" ry="5" fill="#2b2622"/><ellipse cx="58" cy="74" rx="3.5" ry="5" fill="#2b2622"/></svg>`,
  plant:`<svg viewBox="0 0 100 100"><g stroke="#2b2622" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M50 80 L50 44" fill="none"/>
    <path d="M50 52 Q24 54 16 30 Q42 26 50 52Z" fill="#9cc96b"/>
    <path d="M50 44 Q70 40 84 18 Q56 14 50 44Z" fill="#b6dc84"/>
    <path d="M24 74 Q50 66 76 74 L70 94 Q50 98 30 94Z" fill="#c98a55"/></g>
    <path d="M24 46 Q34 44 42 50" stroke="#6f9a45" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
};
function buildDexTabs(){
  const box = $('#dex-tabs'); box.innerHTML = '';
  G.dexTabs.forEach((t, i) => {
    const n = G.dex.filter(e => e.tab === t.id), got = n.filter(dexHas).length;
    const d = document.createElement('div'); d.className = 'dex-tab tap' + (t.id === dexTab ? ' on' : '');
    place(d, [56, 600 + i * 300, 280, 270]);
    d.innerHTML = `<div class="dt-ic">${DEX_ICONS[t.id] || ''}</div><div class="dt-lb">${esc(t.label)}</div><div class="dt-n">${got}/${n.length}</div>`;
    d.onclick = () => { dexTab = t.id; beep(700, .05); onEnter.dex(); };
    box.appendChild(d);
  });
}
onEnter.dex = () => {
  // 舊存檔：已經收集過的都算領過飛牛幣了
  if(Store.getJSON('dexPaid', null) === null) Store.setJSON('dexPaid', G.dex.filter(dexHas).map(e => e.id));
  buildDexTabs();
  const photos = dexPhotos(), plant = dexTab === 'plant';
  $('#dex-page').innerHTML = `<div class="dex-head">${plant ? '牧場植物' : '牧場動物'}</div>` + G.dex.filter(e => e.tab === dexTab).map(e => {
    const has = dexHas(e), ph = photos[e.id];
    let pic;
    if(ph) pic = `<div class="pic photo"><img src="${ph.photo}"></div>`;
    else if(has) pic = `<div class="pic unknown">${DEX_ICONS[e.tab] || ''}</div>`;
    else pic = `<div class="pic unknown">${DEX_ICONS[e.tab] || ''}<span class="q">?</span></div>`;
    return `<div class="dex-entry ${has ? 'tap' : ''}" data-id="${e.id}">${pic}
      <div><div class="nm">${has ? esc(e.name) : '？？？'}</div>
      <div class="info">${has ? esc(e.info.slice(0, 34)) + '…' : (e.butterfly ? '在「蝴蝶攝影師」關卡拍到，或用掃描收集' : `在牧場找到${plant ? '這種植物' : '牠'}，按右下角掃描拍照收集`)}</div></div></div>`;
  }).join('');
  $$('.dex-entry.tap').forEach(r => r.onclick = () => dexCard(G.dex.find(e => e.id === r.dataset.id)));
  $('#dex-count').textContent = `已收集 ${G.dex.filter(dexHas).length} / ${G.dex.length}`;
};
function dexCard(e){
  const ph = dexPhotos()[e.id];
  modal(`${ph ? `<img class="photo" src="${ph.photo}">` : ''}
    <h2>${esc(e.name)}</h2>${ph ? `<div class="sub">${ph.date} 拍照收集</div>` : ''}
    <div class="dex-more" id="dc-more"></div>
    <div class="btns"><button class="btn ghost" id="dc-photo">${ph ? '換一張照片' : '拍照收集'}</button><button class="btn ghost" id="dc-del">刪除</button></div>`,
  p => {
    $('#dc-photo', p).onclick = () => { scanFor = e.id; $('#scan-file').click(); };
    $('#dc-del', p).onclick = () => dexDelete(e);
    fillDexMore(e, $('#dc-more', p));
  });
}

// 刪除圖鑑：把照片和收集紀錄拿掉（飛牛幣每種只給一次，刪掉再收集不會重複拿）
function dexDelete(e){
  modal(`<h2>刪除「${esc(e.name)}」？</h2><p style="text-align:center">照片和收集紀錄會刪掉，之後可以再拍照收集。<br>（再收集不會重複拿到飛牛幣）</p>
    <div class="btns"><button class="btn ghost" id="dd-no">取消</button><button class="btn" id="dd-yes" style="background:var(--red);color:#fff">刪除</button></div>`,
  p => {
    $('#dd-no', p).onclick = () => dexCard(e);
    $('#dd-yes', p).onclick = () => {
      const ph = dexPhotos(); delete ph[e.id]; Store.setJSON('dexPhotos', ph);
      if(e.butterfly){ const d = Store.getJSON('dex', {}); d.butterfly = (d.butterfly || []).filter(n => n !== e.name); Store.setJSON('dex', d); }
      closeModal(); beep(300, .1); toast(`已刪除「${e.name}」`); if(current === 'dex') onEnter.dex();
    };
  });
}

/* ---- 圖鑑：從 iNaturalist 抓中文名、學名和維基百科介紹（抓過就存起來，離線也看得到） ---- */
const INAT = 'https://api.inaturalist.org/v1';
const DEX_WIKI_DAYS = 30;
const stripTags = h => { const d = document.createElement('div'); d.innerHTML = String(h || '').replace(/<br\s*\/?>/gi, '\n'); return (d.textContent || '').replace(/\(\s*\)|（\s*）/g, '').replace(/\s+\n/g, '\n').trim(); };
async function fetchJSON(url, ms = 9000){
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try{ const r = await fetch(url, { signal:ctl.signal }); if(!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally{ clearTimeout(t); }
}
async function loadDexWiki(e){
  const cache = Store.getJSON('dexWiki', {}), c = cache[e.id];
  if(c && Date.now() - c.t < DEX_WIKI_DAYS * 864e5) return c;
  try{
    const q = await fetchJSON(`${INAT}/taxa?q=${encodeURIComponent(e.sci)}&locale=zh-TW&per_page=10&is_active=true`);
    const hit = (q.results || []).find(x => (x.name || '').toLowerCase() === e.sci.toLowerCase()) || (q.results || [])[0];
    if(!hit) throw new Error('找不到物種');
    const d = await fetchJSON(`${INAT}/taxa/${hit.id}?locale=zh-TW`);
    const tx = (d.results || [])[0] || hit;
    const v = { t:Date.now(), id:tx.id, sci:tx.name, zh:tx.preferred_common_name || '', summary:stripTags(tx.wikipedia_summary).slice(0, 600),
      wiki:tx.wikipedia_url || '', obs:tx.observations_count || 0 };
    cache[e.id] = v; Store.setJSON('dexWiki', cache);
    return v;
  }catch(err){
    console.warn('iNaturalist', err);
    return c || null;   // 離線或抓不到：用之前存的；都沒有就只顯示米米的介紹
  }
}
async function fillDexMore(e, box){
  if(!box || !e.sci) return;
  box.innerHTML = `<div class="dm-load"><span class="spin ring"></span> 正在查更多資料…</div>`;
  const v = await loadDexWiki(e);
  if(!box.isConnected) return;
  if(!v){ box.innerHTML = `<div class="dm-load">連上網路後，這裡會有更多「${esc(e.name)}」的資料</div>`; return; }
  box.innerHTML = `    <div class="dm-name">${esc(v.zh || e.name)}<i>${esc(v.sci)}</i></div>
    ${v.summary ? `<p class="dm-txt">${esc(v.summary)}</p>` : '<p class="dm-txt">這個物種還沒有中文維基百科介紹。</p>'}
    ${v.obs ? `<div class="dm-obs">全世界的 iNaturalist 使用者已經記錄過 ${v.obs.toLocaleString('zh-TW')} 次</div>` : ''}
    <div class="dm-src">資料來源：<a href="https://www.inaturalist.org/taxa/${v.id}" target="_blank" rel="noopener">iNaturalist</a>${v.wiki ? ` / <a href="${esc(v.wiki)}" target="_blank" rel="noopener">Wikipedia</a>` : ' / Wikipedia'}（CC BY-SA）</div>`;
}
let scanFor = null;   // 從某個圖鑑項目按「拍照」→ 直接收進那一項
$('#btn-scan').onclick = () => {
  scanFor = null;
  modal(`<img class="big-pic" src="${A('mimi')}" style="max-height:calc(var(--u)*480)">
    <h2>拍照收集</h2><p style="text-align:center">在牧場看到動物或植物，<br>拍一張清楚的照片，米米會幫你認認看！</p>
    <div class="btns"><button class="btn" id="sc-go">拍照</button></div>
    <p style="text-align:center;font-size:calc(var(--u)*38);color:#9a8e84">拍的照片只存在你的圖鑑裡</p>`,
  p => $('#sc-go', p).onclick = () => $('#scan-file').click());
};
$('#scan-file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if(!f) return;
  let im;
  try{ im = await loadImage(f); }catch(err){ modal('<h2>讀不到這張照片</h2><p>換一張試試看</p>'); return; }
  const thumb = squareThumb(im, 320);
  if(scanFor){ const id = scanFor; scanFor = null; saveDex(id, thumb); return; }
  modal(`<h2><span class="spin ring"></span> 米米辨識中…</h2><p style="text-align:center" id="sc-msg">第一次要下載辨識模型，請稍等一下</p>`);
  let guess = null;
  try{ guess = await classify(im); }catch(err){ console.warn(err); }
  scanResult(thumb, guess);
};
function loadImage(file){
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
}
function squareThumb(im, size){
  const c = document.createElement('canvas'); c.width = c.height = size;
  const s = Math.min(im.naturalWidth, im.naturalHeight), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
  g.drawImage(im, (im.naturalWidth - s)/2, (im.naturalHeight - s)/2, s, s, 0, 0, size, size);
  return c.toDataURL('image/jpeg', .72);
}
function loadScript(src){
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
/* ---- 圖鑑專屬辨識模型（Teachable Machine 匯出的 TensorFlow.js 模型）----
   把 model.json、weights.bin、metadata.json 放到 models/dex/ 就會自動使用；沒有這些檔案就用原本的 MobileNet。
   類別名稱（metadata.json 的 labels）寫圖鑑的 id（例如 cow、danaus）、中文名（乳牛）或學名都可以；
   叫「其他」「other」「background」的類別代表「不是圖鑑裡的東西」。 */
const DEX_MODEL_DIR = 'models/dex/';
const DEX_SURE = .6, DEX_MAYBE = .12;   // 信心 ≥ 0.6 直接猜；比較低就列出前幾名讓玩家選
let dexModelP;
async function loadTf(){ if(!window.tf) await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js'); }
function getDexModel(){
  if(!dexModelP) dexModelP = (async () => {
    let meta;
    try{ const r = await fetch(DEX_MODEL_DIR + 'metadata.json', { cache:'no-cache' }); if(!r.ok) return null; meta = await r.json(); }catch(e){ return null; }
    await loadTf();
    const model = await tf.loadLayersModel(DEX_MODEL_DIR + 'model.json');
    const norm = x => String(x || '').trim().toLowerCase();
    const ids = (meta.labels || []).map(l => {
      const k = norm(l);
      if(['其他', 'other', 'others', 'background', 'none', '背景'].includes(k)) return null;
      const e = G.dex.find(d => norm(d.id) === k || norm(d.name) === k || norm(d.sci) === k);
      if(!e) console.warn('辨識模型的類別對不到圖鑑：', l);
      return e ? e.id : null;
    });
    return { model, ids, size:meta.imageSize || 224 };
  })().catch(e => { console.warn('自訂辨識模型載入失敗，改用 MobileNet', e); return null; });
  return dexModelP;
}
async function classifyDex(m, im){
  const probs = tf.tidy(() => {
    const px = tf.browser.fromPixels(im), [h, w] = px.shape, s = Math.min(h, w);
    const sq = px.slice([Math.floor((h - s) / 2), Math.floor((w - s) / 2), 0], [s, s, 3]);   // 置中裁成正方形（跟 Teachable Machine 一樣）
    const x = tf.image.resizeBilinear(sq, [m.size, m.size]).toFloat().div(127.5).sub(1).expandDims(0);
    return m.model.predict(x).dataSync();
  });
  const ranked = [...probs].map((p, i) => ({ id:m.ids[i], p })).sort((a, b) => b.p - a.p);
  console.log('圖鑑模型辨識結果', ranked.slice(0, 5));
  const top = ranked.filter(r => r.id && r.p >= DEX_MAYBE).slice(0, 3);
  if(ranked[0].id && ranked[0].p >= DEX_SURE) return { id:ranked[0].id, p:ranked[0].p, top };
  if(top.length) return { top, p:top[0].p };
  return null;   // 最可能是「其他」，或大家都很低：讓玩家自己選
}
let modelP;
function getModel(){
  if(!modelP) modelP = (async () => {
    await loadTf();
    if(!window.mobilenet) await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js');
    return mobilenet.load({ version:2, alpha:1.0 });
  })().catch(e => { modelP = null; throw e; });
  return modelP;
}
async function classify(im){
  const timeout = new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 25000));
  const dm = await Promise.race([getDexModel(), timeout]);
  if(dm) return classifyDex(dm, im);
  const model = await Promise.race([getModel(), timeout]);
  const preds = await model.classify(im, 5);
  console.log('辨識結果', preds);
  const score = {}; let bf = 0, plant = 0;
  preds.forEach(p => {
    const name = p.className.toLowerCase();
    G.dex.forEach(e => { if(e.labels.some(k => name.includes(k))) score[e.id] = (score[e.id] || 0) + p.probability; });
    if(G.dexAnyButterfly.some(k => name.includes(k))) bf += p.probability;
    if((G.dexAnyPlant || []).some(k => name.includes(k))) plant += p.probability;
  });
  const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
  if(best && best[1] > .12) return { id:best[0], p:best[1] };
  if(bf > .12) return { butterfly:true, p:bf };
  if(plant > .12) return { plant:true, p:plant };
  return null;
}
function scanResult(thumb, guess){
  const e = guess && guess.id ? G.dex.find(x => x.id === guess.id) : null;
  const group = (title, list) => list.length ? `<div class="choice-h">${title}</div><div class="choice">${list.map(x => `<button class="btn ghost" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : '';
  let animals = G.dex.filter(x => x.tab === 'animal'), plants = G.dex.filter(x => x.tab === 'plant');
  if(guess && guess.butterfly) animals = animals.filter(x => x.butterfly);
  const maybe = guess && !e && guess.top ? guess.top.map(t => G.dex.find(x => x.id === t.id)).filter(Boolean) : [];
  const plantFirst = (guess && guess.plant) || (e && e.tab === 'plant') || (!guess && dexTab === 'plant');
  modal(`<img class="photo" src="${thumb}">
    ${e ? `<h2>米米覺得這是…${esc(e.name)}！</h2><div class="btns"><button class="btn" data-id="${e.id}">對！收進圖鑑</button></div>
           <p style="text-align:center;font-size:calc(var(--u)*42);color:#7a6d62">不是的話，選選看是誰：</p>`
        : maybe.length ? `<h2>米米不太確定…是哪一個呢？</h2><div class="choice">${maybe.map(x => `<button class="btn" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>
           <p style="text-align:center;font-size:calc(var(--u)*42);color:#7a6d62">都不是的話，從下面選：</p>`
        : `<h2>${guess && guess.butterfly ? '是蝴蝶！是哪一種呢？' : guess && guess.plant ? '是植物！是哪一種呢？' : '米米認不出來…這是什麼呢？'}</h2>`}
    ${plantFirst ? group('植物', plants) + group('動物', animals) : group('動物', animals) + group('植物', plants)}
    <div class="btns"><button class="btn ghost" id="sc-again">重拍</button></div>`,
  p => {
    $$('[data-id]', p).forEach(b => b.onclick = () => saveDex(b.dataset.id, thumb));
    $('#sc-again', p).onclick = () => $('#scan-file').click();
  });
}
function saveDex(id, thumb){
  const e = G.dex.find(x => x.id === id), was = dexHas(e);
  const ph = dexPhotos(); ph[id] = { photo:thumb, date:new Date().toLocaleDateString('zh-TW') };
  if(!Store.setJSON('dexPhotos', ph)){ toast('儲存空間不足，照片沒有存到'); return; }
  closeModal(); dexTab = e.tab; if(current !== 'dex') go('dex'); else onEnter.dex();
  const paid = Store.getJSON('dexPaid', []);
  if(!was && !paid.includes(id)){ Store.setJSON('dexPaid', [...paid, id]); gain(G.config.dexReward || 100, `收集到「${e.name}」！`); }
  else toast(was ? `更新了「${e.name}」的照片` : `收集到「${e.name}」！`);
}

/* =========================================================
   個人資料、頭像、優惠券
   ========================================================= */
onEnter.profile = () => {
  renderAvatars();
  const p = profile();
  $('#prof-name').innerHTML = `<span>${esc(p.name)}</span><span class="badge tap" id="name-edit">${ICON_PEN}</span>`;
  $('#name-edit').onclick = editName;
  $('#prof-id').textContent = `我的好友 ID：${uid()}`;
  renderAccountBox();
  const n = Store.doneCount(), used = couponsUsed();
  $('#coupon-list').innerHTML = G.coupons.map(c =>
    `<div class="coupon tap ${n >= c.need ? '' : 'locked'} ${used[c.id] ? 'is-used' : ''}" data-id="${c.id}">${esc(c.name)}
      <small>${used[c.id] ? '✓ 已使用' : n >= c.need ? esc(c.desc) + '・點我出示' : `完成 ${c.need} 關解鎖（目前 ${n} 關）`}</small></div>`).join('');
  $$('.coupon').forEach(el => el.onclick = () => {
    const c = G.coupons.find(x => x.id === el.dataset.id);
    if(n < c.need){ sfxBad(); toast(`再完成 ${c.need - n} 關就能解鎖！`); return; }
    couponModal({ id:c.id, title:esc(c.name), sub:c.desc, where:'請出示這個畫面給服務人員', onDone:() => { if(current === 'profile') renderCouponList(); } });
  });
  refreshCouponStatus(G.coupons.filter(c => n >= c.need).map(c => c.id), () => { if(current === 'profile') renderCouponList(); });
};
function renderCouponList(){ const m = $('#modal').classList.contains('on'); onEnter.profile(); if(m) $('#modal').classList.add('on'); }
function editName(){
  modal(`<h2>改名字</h2><input id="nm-in" maxlength="10" value="${esc(profile().name)}"
      style="width:100%;font:inherit;font-size:calc(var(--u)*64);padding:calc(var(--u)*20);border:calc(var(--u)*5) solid var(--ink);border-radius:calc(var(--u)*24);text-align:center">
    <div class="btns"><button class="btn" id="nm-ok">儲存</button></div>`,
  p => {
    const i = $('#nm-in', p); setTimeout(() => i.focus(), 50);
    const ok = () => { const v = i.value.trim(); if(!v) return; const pr = profile(); pr.name = v; saveProfile(pr); closeModal(); onEnter.profile(); };
    $('#nm-ok', p).onclick = ok; i.onkeydown = e => { if(e.key === 'Enter') ok(); };
  });
}
$('#top-avatar').onclick = () => go('profile');
$('#prof-avatar').onclick = $('#prof-av-badge').onclick = () => go('avatar');

let avTab = 'av';
onEnter.avatar = () => {
  renderAvatars();
  const p = profile(), isAv = avTab === 'av';
  $('#av-tab-av img').src = A(isAv ? 'av_tab_av_on' : 'av_tab_av_off');
  $('#av-tab-fr img').src = A(isAv ? 'av_tab_fr_off' : 'av_tab_fr_on');
  $$('#s-avatar .av-lbl').forEach(e => e.remove());
  ['av_label_av', 'av_label_fr'].forEach((n, i) => {
    const l = img(n, null, 'av-lbl'); l.style.pointerEvents = 'none';
    l.style.opacity = (i === 0) === isAv ? 1 : .45; $('#s-avatar').appendChild(l);
  });
  const g = $('#av-grid'); g.innerHTML = ''; g.classList.toggle('fr', !isAv); g.classList.toggle('av', isAv);
  const opts = isAv ? [...G.avatarColors, 'icon:0', 'icon:1', 'icon:2', 'icon:3'].map(c => ({ color:c, frame:-1 })) : [-1, 0, 1, 2, 3].map(f => ({ color:p.color, frame:f }));
  opts.forEach(o => {
    const cell = document.createElement('div');
    const on = isAv ? o.color === p.color : o.frame === p.frame;
    cell.className = 'av-cell avatar tap' + (on ? ' on' : '');
    cell.style.position = 'relative';
    cell.innerHTML = avatarHTML({ ...p, ...o });
    cell.onclick = () => { saveProfile(isAv ? { ...profile(), color:o.color } : { ...profile(), frame:o.frame }); beep(800, .06); onEnter.avatar(); };
    g.appendChild(cell);
  });
};
$('#av-tab-av').onclick = () => { avTab = 'av'; onEnter.avatar(); };
$('#av-tab-fr').onclick = () => { avTab = 'fr'; onEnter.avatar(); };

/* =========================================================
   導航：GPS 定位 → 手繪地圖上的紅點、路線指引、走到關卡自動開啟
   座標都在 js/points.js
   ========================================================= */
const P = window.FNPoints;
const Nav = { fix:null, watch:null, sim:false, target:null, dismissed:{}, heading:null, err:'', compass:false };
const FAR_M = 1500;   // 離最近的關卡超過這個距離，就當作不在牧場

/* ---- GPS → 地圖座標：最小平方法算仿射轉換，再用反距離加權修正，讓每個關卡的座標剛好落在地圖圖示上 ---- */
function solveAffine(C){
  const rows = C.map(p => [p.lat, p.lng, 1]);
  const solve = col => {
    const M = [[0,0,0],[0,0,0],[0,0,0]], v = [0,0,0];
    rows.forEach((r, k) => { for(let i=0;i<3;i++){ v[i] += r[i]*C[k].map[col]; for(let j=0;j<3;j++) M[i][j] += r[i]*r[j]; } });
    for(let i=0;i<3;i++){
      let q = i; for(let k=i+1;k<3;k++) if(Math.abs(M[k][i]) > Math.abs(M[q][i])) q = k;
      [M[i], M[q]] = [M[q], M[i]]; [v[i], v[q]] = [v[q], v[i]];
      if(Math.abs(M[i][i]) < 1e-12) return null;
      for(let k=i+1;k<3;k++){ const f = M[k][i]/M[i][i]; for(let j=i;j<3;j++) M[k][j] -= f*M[i][j]; v[k] -= f*v[i]; }
    }
    const x = [0,0,0];
    for(let i=2;i>=0;i--){ let s = v[i]; for(let j=i+1;j<3;j++) s -= M[i][j]*x[j]; x[i] = s/M[i][i]; }
    return x;
  };
  const a = solve(0), b = solve(1);
  return a && b ? { a, b } : null;
}
let TF = null;
function buildTransform(){
  const C = P.all().filter(p => p.lat != null && p.map);
  TF = null;
  if(C.length < 3) return;
  const A = solveAffine(C); if(!A) return;
  const aff = (lat, lng) => [A.a[0]*lat + A.a[1]*lng + A.a[2], A.b[0]*lat + A.b[1]*lng + A.b[2]];
  const res = C.map(p => { const m = aff(p.lat, p.lng); return [p.map[0] - m[0], p.map[1] - m[1]]; });
  const fwd = (lat, lng) => {
    const m = aff(lat, lng); let wx = 0, wy = 0, ws = 0;
    C.forEach((p, i) => { const d = P.distanceM({lat, lng}, p); const w = 1 / (d*d + 25); wx += w*res[i][0]; wy += w*res[i][1]; ws += w; });
    return [m[0] + wx/ws, m[1] + wy/ws];
  };
  const det = A.a[0]*A.b[1] - A.a[1]*A.b[0];
  const lats = C.map(p => p.lat), lngs = C.map(p => p.lng);
  const box = { la0:Math.min(...lats), la1:Math.max(...lats), ln0:Math.min(...lngs), ln1:Math.max(...lngs) };
  const inv = (x, y) => { // 地圖 → GPS（電腦模擬用）：先在牧場範圍內粗找，再用牛頓法修正
    let lat = 0, lng = 0, best = Infinity;
    const pl = (box.la1 - box.la0) * .6 + 1e-4, pn = (box.ln1 - box.ln0) * .6 + 1e-4;
    for(let i=0;i<=60;i++) for(let j=0;j<=60;j++){
      const la = box.la0 - pl + (box.la1 - box.la0 + 2*pl) * i/60, ln = box.ln0 - pn + (box.ln1 - box.ln0 + 2*pn) * j/60;
      const [fx, fy] = fwd(la, ln), e = Math.hypot(fx - x, fy - y);
      if(e < best){ best = e; lat = la; lng = ln; }
    }
    const h = 1e-6;
    for(let k=0;k<20;k++){
      const [fx, fy] = fwd(lat, lng), ex = fx - x, ey = fy - y;
      if(Math.hypot(ex, ey) < .5) break;
      const [ax, ay] = fwd(lat + h, lng), [bx, by] = fwd(lat, lng + h);
      const j11 = (ax - fx)/h, j21 = (ay - fy)/h, j12 = (bx - fx)/h, j22 = (by - fy)/h, d = j11*j22 - j12*j21;
      if(!d) break;
      let dLat = ( j22*ex - j12*ey) / d, dLng = (-j21*ex + j11*ey) / d;
      const step = Math.hypot(dLat, dLng), cap = .0005;           // 一次最多修正約 50 公尺，避免跳太遠
      if(step > cap){ dLat *= cap/step; dLng *= cap/step; }
      lat -= dLat; lng -= dLng;
    }
    return { lat, lng };
  };
  // 1 公尺在地圖上大約幾個設計稿像素（畫 GPS 誤差圈用）
  const c = C[0], dLat = 10 / 111320, dLng = 10 / (111320 * Math.cos(c.lat * Math.PI / 180));
  const p0 = fwd(c.lat, c.lng), pN = fwd(c.lat + dLat, c.lng), pE = fwd(c.lat, c.lng + dLng);
  const ppm = (Math.hypot(pN[0]-p0[0], pN[1]-p0[1]) + Math.hypot(pE[0]-p0[0], pE[1]-p0[1])) / 20;
  TF = { fwd, inv, ppm };
}
buildTransform();

/* ---- 目標與距離 ---- */
function levelInfo(L){
  const p = P.get(L.id);
  if(!Nav.fix || p.lat == null) return { L, p, d:Infinity, brg:0 };
  return { L, p, d:P.distanceM(Nav.fix, p), brg:P.bearing(Nav.fix, p) };
}
function currentTarget(){
  const todo = G.levels.filter(L => !Store.isDone(L.id));
  if(Nav.target){ const L = G.levels.find(x => x.id === Nav.target); if(L) return levelInfo(L); }
  if(!todo.length) return null;
  const infos = todo.map(levelInfo);
  return Nav.fix ? infos.sort((a, b) => a.d - b.d)[0] : infos[0];
}
const fmtDist = d => d >= 1000 ? (d/1000).toFixed(1) + ' 公里' : Math.round(d) + ' 公尺';

/* ---- 開始定位 ---- */
function startNav(){
  if(Nav.watch !== null || Nav.sim) return;
  if(!('geolocation' in navigator)){ Nav.err = '這台裝置不支援定位'; renderNav(); return; }
  Nav.err = ''; renderNav();
  Nav.watch = navigator.geolocation.watchPosition(pos => {
    Store.setJSON('navOn', true);
    if(Nav.sim) return;
    onFix(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
  }, e => {
    Nav.err = e.code === 1 ? '沒有定位權限：請到手機設定允許瀏覽器使用位置' : '暫時抓不到 GPS 訊號，請到空曠的地方';
    if(e.code === 1){ navigator.geolocation.clearWatch(Nav.watch); Nav.watch = null; }
    renderNav();
  }, { enableHighAccuracy:true, maximumAge:2000, timeout:20000 });
}
function onFix(lat, lng, acc){
  Nav.fix = { lat, lng, acc }; Nav.err = '';
  renderNav(); checkArrive();
}

/* ---- 走到關卡：自動開啟 ---- */
function checkArrive(){
  if(!G.config.autoOpen || !Nav.fix || current === 'title') return;
  // 找出範圍內、還沒完成的關卡；範圍重疊時（例如羊區和牛媽媽）先開最近的
  const inside = [];
  for(const L of G.levels){
    const p = P.get(L.id); if(p.lat == null) continue;
    const d = P.distanceM(Nav.fix, p);
    if(d > p.radius + 20) delete Nav.dismissed[L.id];           // 走遠了，下次回來再提醒
    if(Store.isDone(L.id) || Nav.dismissed[L.id] || d > p.radius) continue;
    if(Nav.fix.acc > Math.max(p.radius * 2, 40)) continue;      // GPS 太不準時不觸發
    inside.push({ L, d });
  }
  inside.sort((a, b) => a.d - b.d);
  for(const { L } of inside){
    if($('#modal').classList.contains('on')) return;
    Nav.dismissed[L.id] = true;
    try{ navigator.vibrate && navigator.vibrate([200, 100, 200]); }catch(e){}
    sfxGood();
    modal(`<img class="big-pic" src="${A('mimi')}" style="max-height:calc(var(--u)*480)">
      <h2>你到了「${esc(L.area)}」！</h2>
      <div class="sub">第 ${L.id} 關　${esc(L.name)}　開啟了</div>
      <div class="box"><b>怎麼玩</b>${esc(L.play)}</div>
      <div class="btns"><button class="btn ghost" id="ar-later">等等再玩</button><button class="btn" id="ar-go">開始闖關！</button></div>`,
    pp => {
      $('#ar-go', pp).onclick = () => { location.href = L.file + '?arrived=1'; };
      $('#ar-later', pp).onclick = closeModal;
    });
    return;
  }
}

/* ---- 指南針（讓箭頭指向真實方向） ---- */
let compassOn = false;
async function startCompass(){
  if(!(await askSensors('orientation'))) return;   // askSensors 在點擊當下就呼叫 requestPermission
  if(compassOn) return; compassOn = true;
  const onOri = e => {
    let h = null;
    if(typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;            // iPhone
    else if(e.absolute && typeof e.alpha === 'number') h = (360 - e.alpha) % 360;        // Android
    if(h === null) return;
    const so = (screen.orientation && screen.orientation.angle) || 0;
    Nav.heading = (h + so) % 360; Nav.compass = true;
    if(current === 'map') renderArrow();
  };
  if('ondeviceorientationabsolute' in window) addEventListener('deviceorientationabsolute', onOri);
  else addEventListener('deviceorientation', onOri);
  setTimeout(() => { if(!Nav.compass) toast('這台裝置沒有指南針\n請看地圖上的紅色虛線'); }, 2000);
}

/* ---- 畫面：地圖 ---- */
function buildMapMarks(){
  const box = $('#map-marks'); box.innerHTML = '';
  const t = currentTarget();
  G.levels.forEach(L => {
    const p = P.get(L.id), [x, y] = p.map;
    const m = document.createElement('div');
    m.className = 'map-mark tap' + (Store.isDone(L.id) ? ' done' : '') + (t && t.L.id === L.id ? ' target' : '');
    m.style.left = cu(x); m.style.top = cu(y);
    m.innerHTML = `<span>${Store.isDone(L.id) ? '✓' : L.id}</span>`;
    m.onclick = e => { e.stopPropagation(); levelCard(L); };
    box.appendChild(m);
  });
}
function mePos(){
  if(!Nav.fix || !TF) return null;
  const near = Math.min(...P.levels().filter(p => p.lat != null).map(p => P.distanceM(Nav.fix, p)));
  if(near > FAR_M) return { far:near };
  return { xy:TF.fwd(Nav.fix.lat, Nav.fix.lng) };
}
function renderNav(){
  if(current === 'map') renderMap();
  if(current === 'home') renderHomeNav();
}
function renderMap(){
  buildMapMarks();
  const me = $('#me'), route = $('#map-route'), txt = $('#nav-text');
  const pos = mePos(), t = currentTarget();
  route.innerHTML = '';
  if(pos && pos.xy){
    const [x, y] = pos.xy, r = Math.max(30, Math.min(260, (Nav.fix.acc || 10) * TF.ppm));
    me.style.display = ''; me.style.left = cu(x); me.style.top = cu(y);
    $('.me-acc', me).style.cssText = `width:${cu(r*2)};height:${cu(r*2)};margin:${cu(-r)} 0 0 ${cu(-r)}`;
    $('.me-label', me).textContent = Nav.sim ? '模擬' : '你';
    if(t && t.d !== Infinity){
      const [tx, ty] = t.p.map;
      route.innerHTML = `<line x1="${x}" y1="${y}" x2="${tx}" y2="${ty}" stroke="#d83a2e" stroke-width="10" stroke-dasharray="26 20" stroke-linecap="round"/>`;
    }
  }else me.style.display = 'none';

  let html;
  if(!G.levels.some(L => !Store.isDone(L.id)) && !Nav.target) html = '<b>六關全部完成了！</b><br>到個人資料兌換免費鮮奶吧';
  else if(Nav.err) html = `<b>${esc(Nav.err)}</b><br><span class="tap link" id="nav-retry">再試一次</span>`;
  else if(Nav.watch === null && !Nav.sim) html = `<b>開啟定位，看看你在哪裡</b><br><span class="tap link" id="nav-retry">開啟定位</span>`;
  else if(!Nav.fix) html = '<b><span class="spin ring"></span> 定位中…</b><br>第一次可能要等 10 幾秒，到空曠的地方比較快';
  else if(!TF) html = '<b>地圖還沒校正</b><br>js/points.js 至少要有 3 個點的座標';
  else if(pos && pos.far) html = `<b>你目前不在牧場裡</b><br>離最近的關卡約 ${fmtDist(pos.far)}，到了園區就會顯示位置`;
  else if(t){
    const inside = t.d <= t.p.radius;
    html = inside
      ? `<b>你就在第 ${t.L.id} 關「${esc(t.L.area)}」！</b><br><span class="tap link" id="nav-play">開始闖關 ›</span>`
      : `<b>前往第 ${t.L.id} 關　${esc(t.L.name)}</b><br>${esc(t.L.area)}・往<b>${P.dirName(t.brg)}</b>走約 <b>${fmtDist(t.d)}</b>`
        + `<small>GPS 誤差約 ${Math.round(Nav.fix.acc)} 公尺${Nav.target ? '・<span class="tap link" id="nav-auto">改成自動選最近的</span>' : '・自動選最近的關卡'}</small>`;
  }else html = '';
  txt.innerHTML = html;
  const rt = $('#nav-retry'); if(rt) rt.onclick = () => { Nav.err = ''; startNav(); };
  const pl = $('#nav-play'); if(pl) pl.onclick = () => { location.href = t.L.file + '?arrived=1'; };
  const au = $('#nav-auto'); if(au) au.onclick = () => { Nav.target = null; renderMap(); };
  renderArrow();
  $('#btn-compass').style.display = Nav.compass ? 'none' : '';
  $('#btn-sim-off').style.display = Nav.sim ? '' : 'none';
}
function renderArrow(){
  const arrow = $('#nav-arrow'), t = currentTarget(), pos = mePos();
  if(!t || !pos || !pos.xy || t.d === Infinity || t.d <= t.p.radius){ arrow.style.visibility = 'hidden'; return; }
  arrow.style.visibility = '';
  let deg;
  if(Nav.compass && Nav.heading !== null) deg = t.brg - Nav.heading;          // 手機朝向 → 真實方向
  else { const [x, y] = pos.xy, [tx, ty] = t.p.map; deg = Math.atan2(tx - x, -(ty - y)) * 180 / Math.PI; } // 地圖上的方向
  arrow.style.transform = `rotate(${deg}deg)`;
  arrow.title = Nav.compass ? '照箭頭方向走' : '地圖上的方向';
}
onEnter.map = () => { startNav(); renderMap(); };
$('#btn-compass').onclick = startCompass;

/* ---- 主畫面：米米提示下一關在哪 ---- */
function navHint(){
  const t = currentTarget(), pos = mePos();
  if(!t || !pos || !pos.xy || t.d === Infinity) return null;
  if(t.d <= t.p.radius) return `你已經在「${t.L.area}」了！第 ${t.L.id} 關可以開始囉～`;
  return `第 ${t.L.id} 關「${t.L.area}」在${P.dirName(t.brg)}方約 ${fmtDist(t.d)}，點右下角指南針看地圖！`;
}
function renderHomeNav(){ const h = navHint(); if(h && !homeTalked && $('#s-home').classList.contains('talking')) $('#bubble-text').textContent = h; }
let homeTalked = false;

/* ---- 電腦模擬：網址加 ?debug，在地圖上點一下就把「你」移過去 ---- */
$('#s-map').addEventListener('click', e => {
  if(!DEBUG || !TF || e.target.closest('.tap, .paper, .map-mark')) return;
  const r = $('#stage').getBoundingClientRect();
  const x = (e.clientX - r.left) / U, y = (e.clientY - r.top) / U;
  if(y > 2300) return;
  Nav.sim = true; const ll = TF.inv(x, y);
  onFix(ll.lat, ll.lng, 6);
});
$('#btn-sim-off').onclick = () => { Nav.sim = false; Nav.fix = null; renderMap(); startNav(); };

/* ---- 座標採集（到牧場用）：網址加 ?debug，地圖右下「採集」 ---- */
$('#btn-collect').onclick = collectPanel;
function collectPanel(){
  const got = P.collected(), f = Nav.sim ? null : Nav.fix;
  const rows = [...G.levels.map(L => ({ id:String(L.id), name:`第 ${L.id} 關　${L.area}` })), { id:'entrance', name:'入口（幫地圖定位更準）' }]
    .map(r => `<button class="btn ghost cl-row" data-id="${r.id}" style="width:100%;text-align:left;margin-top:calc(var(--u)*16)">
      ${got[r.id] ? '✅' : '⬜'} ${esc(r.name)}${got[r.id] ? `<br><small style="font-size:calc(var(--u)*36);font-weight:400">${got[r.id].lat}, ${got[r.id].lng}（±${got[r.id].acc}m）</small>` : ''}</button>`).join('');
  modal(`<h2>座標採集</h2>
    <div class="sub">${f ? `目前 GPS 誤差 <b style="color:${f.acc <= 10 ? '#3d7a3a' : '#c9573f'}">±${Math.round(f.acc)} 公尺</b>（10 以內最好）` : '還沒有真實 GPS 定位（模擬位置不能採集）'}</div>
    <p style="font-size:calc(var(--u)*42);margin:0">走到關卡的位置，等誤差變小，再按那一關：</p>
    ${rows}
    <div class="btns"><button class="btn ghost" id="cl-clear">清除採集</button><button class="btn" id="cl-export">匯出</button></div>`,
  pp => {
    $$('.cl-row', pp).forEach(b => b.onclick = () => {
      if(!f){ sfxBad(); toast('要有真實 GPS 定位才能採集'); return; }
      if(f.acc > 25 && !confirm(`GPS 誤差 ±${Math.round(f.acc)} 公尺有點大，還是要存嗎？`)) return;
      P.save(b.dataset.id, f.lat, f.lng, f.acc); buildTransform(); sfxGood(); collectPanel();
    });
    $('#cl-clear', pp).onclick = () => { if(confirm('清除這支手機上採集的座標？')){ P.clearCollected(); buildTransform(); collectPanel(); } };
    $('#cl-export', pp).onclick = () => {
      const text = P.exportText();
      modal(`<h2>貼回 js/points.js</h2><div class="sub">把 POINTS 那一段整段換掉</div>
        <textarea readonly style="width:100%;height:calc(var(--u)*900);font:calc(var(--u)*32)/1.4 ui-monospace,monospace">${esc(text)}</textarea>
        <div class="btns"><button class="btn" id="cl-copy">複製</button></div>`,
      p3 => $('#cl-copy', p3).onclick = async () => {
        try{ await navigator.clipboard.writeText(text); toast('已複製'); }
        catch(e){ const t = $('textarea', p3); t.select(); document.execCommand('copy'); toast('已複製'); }
      });
    };
  });
}

// 已經允許過定位的話，一打開遊戲就開始定位（才能在走到關卡時自動開啟）
try{
  if(navigator.permissions) navigator.permissions.query({ name:'geolocation' }).then(s => { if(s.state === 'granted') startNav(); }).catch(() => {});
  else if(Store.getJSON('navOn')) startNav();
}catch(e){}

/* =========================================================
   登入／註冊（帳號系統在 js/cloud.js）
   用 Google 帳號登入（免費、不用記密碼）；第一次登入就會建立帳號，再取暱稱
   （手機簡訊驗證要另外付費，所以沒有放；Email 登入也拿掉，只留 Google）
   ========================================================= */
let lgBusy = false;
const LG_PANES = ['lg-main', 'lg-gsim', 'lg-name-pane'];
function lgShow(id){
  LG_PANES.forEach(p => { $('#' + p).hidden = p !== id; });
  $('#lg-err').textContent = '';
  const naming = id === 'lg-name-pane';
  $('#lg-title').textContent = naming ? '建立你的帳號' : '登入／註冊';
  $('#lg-sub').textContent = naming ? '最後一步！' : id === 'lg-main' ? '第一次登入就會自動建立帳號' : '';
  $('#lg-guest').hidden = naming;
  $('#login-card').scrollTop = 0;
}
onEnter.login = () => {
  lgShow(FNCloud.pending ? 'lg-name-pane' : 'lg-main');
  if(FNCloud.pending) $('#lg-who').textContent = '已用 ' + FNCloud.pending.label + ' 登入';
  const re = FNCloud.redirectError(); if(re) $('#lg-err').textContent = re.message;
};
async function lgRun(btn, fn){
  if(lgBusy) return;
  lgBusy = true; const t = btn && btn.textContent; if(btn){ btn.disabled = true; btn.textContent = '請稍候…'; }
  $('#lg-err').textContent = '';
  try{ await fn(); }
  catch(e){ $('#lg-err').textContent = e.message || '發生錯誤，請再試一次'; sfxBad(); }
  finally{ lgBusy = false; if(btn){ btn.disabled = false; btn.textContent = t; } }
}
// 登入成功之後：新帳號 → 取暱稱；舊帳號 → 載入存檔進遊戲
async function afterLogin(r){
  if(r.isNew){
    lgShow('lg-name-pane');
    $('#lg-who').textContent = '已用 ' + FNCloud.pending.label + ' 登入';
    setTimeout(() => $('#lg-name').focus(), 80);
    return;
  }
  await enterGame(false);
}
async function enterGame(isNew){
  const r = await FNCloud.startSync();
  ckShownFor = '';                 // 換了帳號：今天的簽到視窗要再跳一次
  startFriendWatch();
  try{ sessionStorage.setItem('feiniu_started', '1'); }catch(e){}
  refresh(); sfxGood(); go('home');
  toast(isNew ? `歡迎加入，${profile().name}！\n你的進度會自動存在帳號裡` : r === 'cloud' ? `歡迎回來，${profile().name}！\n已載入你的最新進度` : `歡迎回來，${profile().name}！`, 2600);
}
$$('#login-card .lg-back').forEach(b => b.onclick = () => { beep(600, .04); lgShow('lg-main'); });
$('#lg-google').onclick = () => {
  beep(700, .04);
  if(FNCloud.MODE !== 'firebase'){ lgShow('lg-gsim'); setTimeout(() => $('#lg-gmail').focus(), 80); return; }
  lgRun($('#lg-google'), async () => afterLogin(await FNCloud.signInGoogle()));
};
$('#lg-gsim-go').onclick = () => lgRun($('#lg-gsim-go'), async () => afterLogin(await FNCloud.signInGoogle($('#lg-gmail').value)));

$('#lg-name-go').onclick = () => lgRun($('#lg-name-go'), async () => {
  const name = $('#lg-name').value.trim();
  if(!name) throw new Error('請取一個暱稱');
  await FNCloud.finishSignup(name);
  await FNCloud.startSync();                 // 新帳號：從頭開始（關卡都還沒玩）
  const pr = profile(); pr.name = name; saveProfile(pr);
  $('#lg-name').value = '';
  await enterGame(true);
});
$('#lg-guest').onclick = () => {
  FNCloud.playAsGuest();
  try{ sessionStorage.setItem('feiniu_started', '1'); }catch(e){}
  refresh(); go('home');
  toast('訪客模式：進度只存在這支手機\n到個人資料可以隨時登入保存', 2600);
};

function renderAccountBox(){
  const box = $('#prof-acct'), me = FNCloud.user;
  const st = { saving:'儲存中…', saved:'已存到帳號', error:'還沒存到雲端（連上網路會自動再存）', loading:'讀取中…' }[FNCloud.status] || '';
  box.innerHTML = me
    ? `<div class="acct-line"><b>${esc(me.label)}</b><span class="acct-st">${st}</span></div>
       <button class="tap acct-btn" id="acct-out">登出</button>`
    : `<div class="acct-line">訪客（進度只存在這支手機）</div>
       <button class="tap acct-btn hot" id="acct-in">登入保存進度</button>`;
  const o = $('#acct-out'); if(o) o.onclick = () => modal(`<h2>要登出嗎？</h2>
      <p style="text-align:center">進度已經存在帳號裡，下次登入就能繼續玩。</p>
      <div class="btns"><button class="btn ghost" id="lo-no">取消</button><button class="btn" id="lo-yes">登出</button></div>`, p => {
        $('#lo-no', p).onclick = closeModal;
        $('#lo-yes', p).onclick = async () => {
          $('#lo-yes', p).disabled = true; await FNCloud.logout(); startFriendWatch(); closeModal();
          try{ sessionStorage.removeItem('feiniu_started'); }catch(e){}
          refresh(); go('login'); toast('已登出');
        };
      });
  const i = $('#acct-in'); if(i) i.onclick = () => go('login');
}
FNCloud.onStatus(() => { if(current === 'profile') renderAccountBox(); });

/* =========================================================
   標題與啟動
   ========================================================= */
let cloudReady = false;
$('#btn-start').onclick = async () => {
  beep(660, .08); setTimeout(() => beep(990, .12), 90);
  if(!cloudReady){ toast('載入中…'); await new Promise(r => { const t = setInterval(() => { if(cloudReady){ clearInterval(t); r(); } }, 100); }); }
  if(!FNCloud.user){ go('login'); return; }
  try{ sessionStorage.setItem('feiniu_started', '1'); }catch(e){}
  go('home');
  if(!Store.getJSON('welcomed')){
    Store.setJSON('welcomed', true);
    lineIdx = 0; $('#bubble-text').textContent = G.mimi[0];
  }
};

function refresh(){
  renderCoins(); renderAvatars(); steps = stepState();
  if(current && onEnter[current] && !['map', 'visit', 'login', 'title', 'chat'].includes(current)) onEnter[current]();
  checkNewClears();
}

layout(); addEventListener('resize', layout);
hydrate(); buildNav(); renderCoins(); renderAvatars(); uid();
// 第一次玩：把已完成的關卡記為已看過，避免一次跳很多視窗
if(!Store.getJSON('seenDone')) Store.setJSON('seenDone', []);

const start = (location.hash || '').slice(1);
let started = false; try{ started = !!sessionStorage.getItem('feiniu_started'); }catch(e){}
if(start && !['title', 'visit', 'login', 'chat'].includes(start) && document.getElementById('s-' + start) && (start === 'levels' || started)) go(start);
else go('title');
checkNewClears();
// 登入狀態確定後：有帳號就同步存檔（下載比較新的、或上傳手機上比較新的），再更新畫面
FNCloud.ready().then(async u => {
  if(u){ await FNCloud.startSync(); startFriendWatch(); refresh(); }
}).catch(e => console.warn(e)).finally(() => { cloudReady = true; });
addEventListener('pageshow', e => { if(e.persisted) refresh(); });

// 測試用：網址加 ?debug 會在主控台提供 FNDebug
if(DEBUG){
  window.FNDebug = {
    coins(n=5000){ Store.addCoins(n); renderCoins(true); },
    clear(id){ Store.markDone(id); refresh(); },
    reset(){ Store.reset(); location.reload(); },
    go,
    room:{ get placing(){ return placing; }, roomItems, shopItem, placeAt, renderRoom },
  };
  console.log('FNDebug：coins(5000)、clear(關卡編號)、reset()');
}
})();
