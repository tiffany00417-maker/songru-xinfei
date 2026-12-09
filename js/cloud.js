/* =========================================================
   cloud.js：帳號（Google／手機號碼／Email 註冊登入）、雲端存檔、好友、折價券核銷
   ---------------------------------------------------------
   兩種模式，用法完全一樣：
   - Firebase 模式：js/firebase-config.js 填好之後自動啟用。
       · Google 登入、Email 登入：Firebase 免費方案就能用
       · 手機號碼登入（簡訊驗證碼）：Firebase 要升級成 Blaze 方案，簡訊按則計費
   - 本機模式：還沒填 Firebase 時使用。帳號存在這支手機的瀏覽器，
       Google 登入、簡訊驗證碼都是「模擬」的（驗證碼會直接顯示在畫面上），用來測試和展示。

   登入流程（跟一般手遊一樣，第一次登入就等於註冊）：
     signInGoogle() / phoneSend(手機) → phoneConfirm(驗證碼) / emailLogin / emailRegister
       → 回傳 { isNew }：isNew 代表第一次來，要先 finishSignup(暱稱) 才算註冊完成
     startSync()  → 下載／上傳存檔，之後有變動自動上傳
   ========================================================= */
(function(){
  'use strict';
  const cfg = window.FIREBASE_CONFIG || {};
  const MODE = (cfg.apiKey && cfg.projectId && window.firebase) ? 'firebase' : 'local';
  const MAX_SAVE = 900 * 1024;                   // Firestore 一份文件上限 1 MB

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const err = (code, msg) => Object.assign(new Error(msg), { code });
  const newFriendId = () => 'user' + String(Math.floor(Math.random() * 1000000)).padStart(6, '0');

  function checkEmail(e){
    e = String(e || '').trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw err('bad-email', 'Email 格式不對，例如 abc@gmail.com');
    return e;
  }
  function checkPassword(p){
    if(String(p || '').length < 6) throw err('bad-password', '密碼至少要 6 個字');
    return String(p);
  }
  /** 手機號碼轉成國際格式：0912345678 → +886912345678 */
  function normPhone(p){
    p = String(p || '').replace(/[\s\-()]/g, '');
    if(/^09\d{8}$/.test(p)) return '+886' + p.slice(1);
    if(/^\+8869\d{8}$/.test(p)) return p;
    if(/^\+\d{8,15}$/.test(p)) return p;
    throw err('bad-phone', '手機號碼格式不對，例如 0912345678');
  }
  /** 畫面上顯示用：+886912345678 → 0912-***-678 */
  function maskPhone(p){
    const m = /^\+886(9\d{2})(\d{3})(\d{3})$/.exec(p || '');
    return m ? `0${m[1]}-***-${m[3]}` : String(p || '').replace(/\d(?=\d{3})/g, '*');
  }
  const loginLabel = u => u.method === 'phone' ? '手機 ' + maskPhone(u.login) : (u.method === 'google' ? 'Google ' : 'Email ') + u.login;

  /* =====================================================
     本機模式
     ===================================================== */
  const L = {
    k: { users:'fnacct_users2', saves:'fnacct_saves', profiles:'fnacct_profiles', coupons:'fnacct_coupons', session:'fnacct_session2' },
    read(k, fb){ try{ return JSON.parse(localStorage.getItem(k)) || fb; }catch(e){ return fb; } },
    write(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ return false; } },
    hash(s){ let h = 2166136261; for(const c of s){ h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); },
  };
  let localPhone = null;   // 模擬簡訊：{ phone, code }
  const local = {
    _sessionUser(){ const s = L.read(L.k.session, null); return s ? L.read(L.k.users, {})[s] || null : null; },
    async ready(){ return local._sessionUser(); },
    _signIn(key, method, login, extra){
      const users = L.read(L.k.users, {});
      let u = users[key], isNew = false;
      if(!u){ u = users[key] = { uid:'local-' + L.hash(key) + key.length, method, login, ...extra }; isNew = true; }
      L.write(L.k.users, users); L.write(L.k.session, key);
      return { raw:u, isNew:isNew || !u.friendId };
    },
    async signInGoogle(simEmail){
      // 本機模式沒有真的 Google，用輸入的 Gmail 模擬
      const e = checkEmail(simEmail);
      return local._signIn('g:' + e, 'google', e);
    },
    async phoneSend(phone){
      const p = normPhone(phone);
      const code = String(Math.floor(100000 + Math.random() * 900000));
      localPhone = { phone:p, code };
      return { simulatedCode:code, phone:p };
    },
    async phoneConfirm(code){
      if(!localPhone) throw err('no-code', '請先取得驗證碼');
      if(String(code).trim() !== localPhone.code) throw err('wrong-code', '驗證碼不對');
      const p = localPhone.phone; localPhone = null;
      return local._signIn('p:' + p, 'phone', p);
    },
    async emailRegister(email, password){
      const e = checkEmail(email); checkPassword(password);
      if(L.read(L.k.users, {})['e:' + e]) throw err('taken', '這個 Email 已經註冊過了，請直接登入');
      return local._signIn('e:' + e, 'email', e, { salt:e, pw:L.hash(e + password) });
    },
    async emailLogin(email, password){
      const e = checkEmail(email), u = L.read(L.k.users, {})['e:' + e];
      if(!u || u.pw !== L.hash(u.salt + password)) throw err('wrong', 'Email 或密碼不對');
      return local._signIn('e:' + e, 'email', e);
    },
    async finishSignup(name){
      const key = L.read(L.k.session, null), users = L.read(L.k.users, {}), u = key && users[key];
      if(!u) throw err('no-user', '請重新登入');
      if(!u.friendId){
        const profiles = L.read(L.k.profiles, {}); let fid;
        do{ fid = newFriendId(); }while(profiles[fid]);
        u.friendId = fid;
      }
      u.name = name; L.write(L.k.users, users);
      return u;
    },
    async logout(){ try{ localStorage.removeItem(L.k.session); }catch(e){} },
    async loadSave(uid){ return L.read(L.k.saves, {})[uid] || null; },
    async writeSave(uid, data, updatedAt){
      const all = L.read(L.k.saves, {}); all[uid] = { data, updatedAt };
      if(!L.write(L.k.saves, all)) throw err('quota', '手機儲存空間不足');
    },
    async publishProfile(p){ const all = L.read(L.k.profiles, {}); all[p.friendId] = p; L.write(L.k.profiles, all); },
    async getProfile(fid){ return L.read(L.k.profiles, {})[fid] || null; },
    async getCoupon(code){ return L.read(L.k.coupons, {})[code] || null; },
    async issueCoupon(code, info){
      const all = L.read(L.k.coupons, {});
      if(!all[code]){ all[code] = { ...info, code, status:'issued', issuedAt:Date.now() }; L.write(L.k.coupons, all); }
      return all[code];
    },
    async redeemCoupon(code, by){
      const all = L.read(L.k.coupons, {}), c = all[code];
      if(!c) throw err('not-found', '找不到這張折價券');
      if(c.status === 'redeemed') throw err('used', '這張已經兌換過了');
      Object.assign(c, { status:'redeemed', redeemedAt:Date.now(), redeemedBy:by || 'staff' }); L.write(L.k.coupons, all);
      return c;
    },
    watchCoupon(code, cb){
      let last = '';
      const check = () => { const c = L.read(L.k.coupons, {})[code]; const s = JSON.stringify(c || null); if(s !== last){ last = s; cb(c || null); } };
      check();
      const t = setInterval(check, 1000);
      const on = e => { if(e.key === L.k.coupons) check(); };
      addEventListener('storage', on);
      return () => { clearInterval(t); removeEventListener('storage', on); };
    },
    /* ---- 好友（雙向）＋聊天 ---- */
    _links(){ return L.read('fnacct_links', {}); },
    async getLink(pid){ return local._links()[pid] || null; },
    async addLink(pid, data){ const all = local._links(); all[pid] = Object.assign(all[pid] || {}, data, { members:data.members, fids:data.fids }); L.write('fnacct_links', all); },
    async removeLink(pid){ const all = local._links(); delete all[pid]; L.write('fnacct_links', all); const m = L.read('fnacct_msgs', {}); delete m[pid]; L.write('fnacct_msgs', m); },
    watchLinks(uid, cb){
      let last = '';
      const check = () => { const list = Object.entries(local._links()).filter(([, v]) => (v.members || []).includes(uid)).map(([id, v]) => ({ id, ...v }));
        const s = JSON.stringify(list); if(s !== last){ last = s; cb(list); } };
      check(); const t = setInterval(check, 1000); const on = e => { if(e.key === 'fnacct_links') check(); };
      addEventListener('storage', on); return () => { clearInterval(t); removeEventListener('storage', on); };
    },
    async sendMsg(pid, msg){
      const m = L.read('fnacct_msgs', {}); (m[pid] = m[pid] || []).push(msg); if(m[pid].length > 200) m[pid] = m[pid].slice(-200);
      L.write('fnacct_msgs', m);
      const all = local._links(); if(all[pid]){ Object.assign(all[pid], { lastText:msg.text, lastAt:msg.at, lastFrom:msg.from }); L.write('fnacct_links', all); }
    },
    watchMsgs(pid, cb){
      let last = -1;
      const check = () => { const list = L.read('fnacct_msgs', {})[pid] || []; if(list.length !== last){ last = list.length; cb(list.slice(-100)); } };
      check(); const t = setInterval(check, 800); const on = e => { if(e.key === 'fnacct_msgs') check(); };
      addEventListener('storage', on); return () => { clearInterval(t); removeEventListener('storage', on); };
    },
    // 本機模式的服務人員：用 data.js 的 staffPin
    async staffLogin(pin){ if(String(pin) !== String((window.GAME && GAME.config.staffPin) || '')) throw err('wrong', '密碼不對'); return true; },
  };

  /* =====================================================
     Firebase 模式
     ===================================================== */
  let fb = null, phoneConfirmation = null, recaptcha = null;
  function F(){
    if(fb) return fb;
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
    fb = { auth:firebase.auth(app), db:firebase.firestore(app) };
    try{ fb.auth.languageCode = 'zh-TW'; }catch(e){}
    return fb;
  }
  const fbErr = e => {
    const map = {
      'auth/email-already-in-use':'這個 Email 已經註冊過了，請直接登入',
      'auth/invalid-credential':'Email 或密碼不對', 'auth/wrong-password':'Email 或密碼不對', 'auth/user-not-found':'Email 或密碼不對',
      'auth/invalid-login-credentials':'Email 或密碼不對', 'auth/invalid-email':'Email 格式不對',
      'auth/too-many-requests':'嘗試太多次了，請稍後再試', 'auth/network-request-failed':'連不上網路，請檢查網路',
      'auth/weak-password':'密碼至少要 6 個字',
      'auth/popup-closed-by-user':'登入視窗被關掉了，再試一次', 'auth/cancelled-popup-request':'登入視窗被關掉了，再試一次',
      'auth/popup-blocked':'瀏覽器擋住了登入視窗，請允許彈出視窗後再試',
      'auth/unauthorized-domain':'這個網址還沒加進 Firebase「已授權網域」（見 README）',
      'auth/operation-not-allowed':'Firebase 還沒開啟這種登入方式（見 README）',
      'auth/invalid-phone-number':'手機號碼格式不對', 'auth/invalid-verification-code':'驗證碼不對',
      'auth/code-expired':'驗證碼過期了，請重新傳送', 'auth/quota-exceeded':'今天的簡訊額度用完了，請改用其他方式登入',
      'auth/billing-not-enabled':'手機簡訊登入需要 Firebase Blaze 方案（見 README），請先用 Google 或 Email 登入',
      'auth/captcha-check-failed':'機器人驗證失敗，請重新整理再試',
      'permission-denied':'沒有權限（請檢查 Firestore 安全規則）', 'unavailable':'連不上網路，請稍後再試',
    };
    return err(e.code || 'error', map[e.code] || e.message || '發生錯誤');
  };
  const methodOf = u => {
    const pid = (u.providerData && u.providerData[0] && u.providerData[0].providerId) || '';
    return pid === 'google.com' ? 'google' : pid === 'phone' || u.phoneNumber ? 'phone' : 'email';
  };
  async function fbUser(u){
    const s = await F().db.collection('accounts').doc(u.uid).get();
    const d = s.exists ? s.data() : {};
    const method = methodOf(u);
    return { raw:{ uid:u.uid, method, login:method === 'phone' ? u.phoneNumber : u.email || '', friendId:d.friendId || '', name:d.name || u.displayName || '' }, isNew:!s.exists };
  }
  const inAppBrowser = () => /Line\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(navigator.userAgent);
  const cloud = {
    async ready(){
      // 手機上 Google 登入用「跳轉」的方式，回來時先拿結果
      try{ await F().auth.getRedirectResult(); }catch(e){ cloud._redirectErr = fbErr(e); }
      return new Promise(res => {
        const off = F().auth.onAuthStateChanged(async u => { off(); try{ res(u ? (await fbUser(u)).raw : null); }catch(e){ res(null); } });
      });
    },
    async signInGoogle(){
      if(inAppBrowser()) throw err('in-app', 'LINE／FB 內建瀏覽器不能用 Google 登入，請點右上角「用瀏覽器開啟」（Safari 或 Chrome）');
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt:'select_account' });
      try{
        const r = await F().auth.signInWithPopup(provider);
        return await fbUser(r.user);
      }catch(e){
        if(e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment'){
          await F().auth.signInWithRedirect(provider);    // 會離開頁面，回來時 ready() 會接手
          return new Promise(() => {});
        }
        throw fbErr(e);
      }
    },
    async phoneSend(phone, recaptchaEl){
      const p = normPhone(phone);
      try{
        if(!recaptcha) recaptcha = new firebase.auth.RecaptchaVerifier(recaptchaEl, { size:'invisible' }, firebase.app());
        phoneConfirmation = await F().auth.signInWithPhoneNumber(p, recaptcha);
        return { phone:p };
      }catch(e){
        try{ recaptcha && recaptcha.clear(); }catch(x){} recaptcha = null;
        if(e.code === 'auth/billing-not-enabled' || /BILLING/i.test(e.message || '')) throw fbErr({ code:'auth/billing-not-enabled' });
        throw fbErr(e);
      }
    },
    async phoneConfirm(code){
      if(!phoneConfirmation) throw err('no-code', '請先取得驗證碼');
      try{ const r = await phoneConfirmation.confirm(String(code).trim()); phoneConfirmation = null; return await fbUser(r.user); }
      catch(e){ throw fbErr(e); }
    },
    async emailRegister(email, password){
      const e = checkEmail(email); checkPassword(password);
      try{ const r = await F().auth.createUserWithEmailAndPassword(e, password); return await fbUser(r.user); }
      catch(x){ throw fbErr(x); }
    },
    async emailLogin(email, password){
      const e = checkEmail(email);
      try{ const r = await F().auth.signInWithEmailAndPassword(e, password); return await fbUser(r.user); }
      catch(x){ throw fbErr(x); }
    },
    async finishSignup(name){
      const u = F().auth.currentUser; if(!u) throw err('no-user', '請重新登入');
      const db = F().db, info = await fbUser(u);
      if(info.raw.friendId){
        await db.collection('accounts').doc(u.uid).set({ name }, { merge:true });
        return { ...info.raw, name };
      }
      let fid;
      // 好友 ID 不能重複：用交易確認沒人用過再佔用
      for(let i = 0; i < 8; i++){
        const cand = newFriendId(), ref = db.collection('profiles').doc(cand);
        const ok = await db.runTransaction(async t => {
          if((await t.get(ref)).exists) return false;
          t.set(ref, { uid:u.uid, friendId:cand, name, updatedAt:Date.now() }); return true;
        }).catch(e => { throw fbErr(e); });
        if(ok){ fid = cand; break; }
      }
      if(!fid) throw err('error', '建立好友 ID 失敗，請再試一次');
      const method = methodOf(u), login = method === 'phone' ? u.phoneNumber : u.email || '';
      await db.collection('accounts').doc(u.uid).set({ friendId:fid, name, method, login, createdAt:Date.now() }).catch(e => { throw fbErr(e); });
      return { uid:u.uid, method, login, friendId:fid, name };
    },
    async logout(){ await F().auth.signOut(); },
    async loadSave(uid){ const s = await F().db.collection('saves').doc(uid).get(); return s.exists ? s.data() : null; },
    async writeSave(uid, data, updatedAt){ try{ await F().db.collection('saves').doc(uid).set({ data, updatedAt }); }catch(e){ throw fbErr(e); } },
    async publishProfile(p){ try{ await F().db.collection('profiles').doc(p.friendId).set(p); }catch(e){ throw fbErr(e); } },
    async getProfile(fid){ const s = await F().db.collection('profiles').doc(fid).get(); return s.exists ? s.data() : null; },
    async getCoupon(code){ try{ const s = await F().db.collection('coupons').doc(code).get(); return s.exists ? s.data() : null; }catch(e){ throw fbErr(e); } },
    async issueCoupon(code, info){
      const ref = F().db.collection('coupons').doc(code);
      const s = await ref.get(); if(s.exists) return s.data();
      const c = { ...info, code, status:'issued', issuedAt:Date.now() };
      await ref.set(c); return c;
    },
    async redeemCoupon(code, by){
      const ref = F().db.collection('coupons').doc(code);
      try{
        return await F().db.runTransaction(async t => {
          const s = await t.get(ref);
          if(!s.exists) throw err('not-found', '找不到這張折價券');
          const c = s.data(); if(c.status === 'redeemed') throw err('used', '這張已經兌換過了');
          const upd = { status:'redeemed', redeemedAt:Date.now(), redeemedBy:by || 'staff' };
          t.update(ref, upd); return { ...c, ...upd };
        });
      }catch(e){ throw e.code && !e.code.includes('/') && e.code !== 'permission-denied' ? e : fbErr(e); }
    },
    watchCoupon(code, cb){ return F().db.collection('coupons').doc(code).onSnapshot(s => cb(s.exists ? s.data() : null), () => {}); },
    /* ---- 好友（雙向）＋聊天：links/{兩人的好友ID}，訊息在 links/{id}/msgs ---- */
    async getLink(pid){ try{ const d = await F().db.collection('links').doc(pid).get(); return d.exists ? d.data() : null; }catch(e){ throw fbErr(e); } },
    async addLink(pid, data){ try{ await F().db.collection('links').doc(pid).set(data, { merge:true }); }catch(e){ throw fbErr(e); } },
    async removeLink(pid){ try{ await F().db.collection('links').doc(pid).delete(); }catch(e){ throw fbErr(e); } },
    watchLinks(uid, cb){
      return F().db.collection('links').where('members', 'array-contains', uid)
        .onSnapshot(q => cb(q.docs.map(d => ({ id:d.id, ...d.data() }))), e => console.warn('好友讀取失敗', e));
    },
    async sendMsg(pid, msg){
      const ref = F().db.collection('links').doc(pid);
      try{
        await ref.collection('msgs').add(msg);
        await ref.update({ lastText:msg.text, lastAt:msg.at, lastFrom:msg.from });
      }catch(e){ throw fbErr(e); }
    },
    watchMsgs(pid, cb){
      return F().db.collection('links').doc(pid).collection('msgs').orderBy('at', 'desc').limit(100)
        .onSnapshot(q => cb(q.docs.map(d => d.data()).reverse()), e => console.warn('訊息讀取失敗', e));
    },
    // Firebase 模式的服務人員：用 Google 帳號登入，而且這個帳號要在 Firestore 的 staff 名單裡
    async staffLogin(){
      const r = await cloud.signInGoogle();
      const s = await F().db.collection('staff').doc(r.raw.uid).get().catch(() => null);
      if(!s || !s.exists){ const uid = r.raw.uid; await cloud.logout(); throw err('not-staff', '這個 Google 帳號還不是服務人員（請把 UID 加進 staff 名單：' + uid + '）'); }
      return r.raw;
    },
    async isStaff(){
      const u = F().auth.currentUser; if(!u) return false;
      const s = await F().db.collection('staff').doc(u.uid).get().catch(() => null);
      return !!(s && s.exists);
    },
  };

  const B = MODE === 'firebase' ? cloud : local;
  const pubUser = u => u ? { uid:u.uid, method:u.method, login:u.login, label:loginLabel(u), friendId:u.friendId, name:u.name } : null;

  /* =====================================================
     存檔同步
     ===================================================== */
  let me = null, synced = false, syncing = false, pushT = null, lastPush = 0, status = 'idle', statusCb = null;
  const setStatus = s => { status = s; if(statusCb) try{ statusCb(s); }catch(e){} };

  function snapshotForCloud(){
    let data = Store.snapshot();
    if(JSON.stringify(data).length > MAX_SAVE){
      // 太大的話先拿掉圖鑑照片（收集紀錄還在）
      try{ const ph = JSON.parse(data.dexPhotos || '{}'); Object.values(ph).forEach(v => delete v.photo); data = { ...data, dexPhotos:JSON.stringify(ph) }; }catch(e){}
    }
    return data;
  }
  function publicProfile(){
    const p = Store.getJSON('profile', {}) || {};
    return {
      uid:me.uid, friendId:me.friendId,
      name:p.name || me.name || '玩家',
      color:p.color || null, frame:p.frame == null ? -1 : p.frame,
      room:Store.getJSON('room', []), style:Store.getJSON('roomStyle', null), equipped:Store.getJSON('equipped', []),
      done:Store.doneCount(), updatedAt:Date.now(),
    };
  }
  async function pushNow(){
    if(!me || !synced) return;
    clearTimeout(pushT); pushT = null;
    const updatedAt = Store.updatedAt() || Date.now();
    setStatus('saving');
    try{
      await B.writeSave(me.uid, snapshotForCloud(), updatedAt);
      await B.publishProfile(publicProfile());
      lastPush = updatedAt; setStatus('saved');
    }catch(e){ setStatus('error'); console.warn('雲端存檔失敗', e); }
  }
  function schedulePush(){ if(!me || !synced || syncing) return; clearTimeout(pushT); pushT = setTimeout(pushNow, 1500); }
  Store.onChange(schedulePush);
  // 沒有先下載比對過，絕對不上傳（避免舊手機的資料蓋掉雲端比較新的進度）
  addEventListener('pagehide', () => { if(me && synced && Store.updatedAt() > lastPush) pushNow(); });
  document.addEventListener('visibilitychange', () => { if(document.hidden && me && synced && Store.updatedAt() > lastPush) pushNow(); });

  /**
   * 登入後呼叫：決定要用雲端的存檔還是手機上的存檔，回傳 'cloud' | 'local' | 'new'
   *  - 手機上的存檔是別的帳號的 → 換成雲端的
   *  - 同一個帳號：哪一份比較新就用哪一份（例如在關卡裡過關，回來時手機比較新 → 上傳）
   *  - 新帳號 → 從頭開始（不會帶入訪客或別人的進度）
   */
  async function startSync(){
    if(!me) return 'none';
    syncing = true; setStatus('loading');
    let result;
    try{
      const remote = await B.loadSave(me.uid);
      const owner = Store.owner();
      if(owner !== me.uid){
        if(remote) { Store.restore(remote.data, remote.updatedAt); result = 'cloud'; }
        else { Store.restore({}, Date.now()); result = 'new'; }       // 新帳號：一律從頭開始（關卡都還沒玩、DIY 都還沒解鎖）
        Store.setOwner(me.uid);
      }else if(remote && remote.updatedAt > Store.updatedAt()){
        Store.restore(remote.data, remote.updatedAt); result = 'cloud';
      }else result = 'local';
      Store.setJSON('uid', me.friendId);
      const p = Store.getJSON('profile', {}) || {};
      if(!p.name && me.name){ p.name = me.name; Store.setJSON('profile', p); }
      syncing = false; synced = true;
      if(result !== 'cloud' || !remote) await pushNow(); else { lastPush = remote.updatedAt; setStatus('saved'); B.publishProfile(publicProfile()).catch(() => {}); }
    }catch(e){
      syncing = false; setStatus('error'); console.warn('同步失敗', e); result = 'error';
    }
    return result;
  }

  let pending = null;   // 已經用 Google／手機／Email 登入，但還沒取暱稱（第一次來）
  function afterSignIn(r){
    if(r.isNew){ pending = r.raw; me = null; return { isNew:true }; }
    pending = null; me = pubUser(r.raw); return { isNew:false };
  }
  window.FNCloud = {
    MODE, maskPhone, normPhone,
    get user(){ return me; },
    get pending(){ return pending ? pubUser(pending) : null; },
    get status(){ return status; },
    onStatus(fn){ statusCb = fn; },
    async ready(){
      const raw = await B.ready();
      if(raw && !raw.friendId){ pending = raw; me = null; } else { pending = null; me = pubUser(raw); }
      return me;
    },
    redirectError:() => B._redirectErr || null,
    signInGoogle:simEmail => B.signInGoogle(simEmail).then(afterSignIn),
    phoneSend:(phone, recaptchaEl) => B.phoneSend(phone, recaptchaEl),
    phoneConfirm:code => B.phoneConfirm(code).then(afterSignIn),
    emailRegister:(e, p) => B.emailRegister(e, p).then(afterSignIn),
    emailLogin:(e, p) => B.emailLogin(e, p).then(afterSignIn),
    /** 第一次登入：取暱稱、拿到好友 ID，才算註冊完成 */
    async finishSignup(name){
      name = String(name || '').trim();
      if(!name) throw err('no-name', '請取一個暱稱');
      const raw = await B.finishSignup(name); pending = null; me = pubUser(raw); return me;
    },
    async logout(){
      if(me && synced && Store.updatedAt() > lastPush) await pushNow();
      await B.logout(); me = null; pending = null; synced = false;
      Store.reset(); Store.setOwner('guest');      // 登出後清掉手機上的進度，下一個人不會看到
    },
    playAsGuest(){ if(Store.owner() && Store.owner() !== 'guest'){ Store.reset(); } Store.setOwner('guest'); },
    startSync, pushNow,
    getProfile:fid => B.getProfile(String(fid || '').trim().toLowerCase()),
    getCoupon:code => B.getCoupon(code),
    issueCoupon:(code, info) => B.issueCoupon(code, info),
    redeemCoupon:(code, by) => B.redeemCoupon(code, by),
    watchCoupon:(code, cb) => B.watchCoupon(code, cb),
    staffLogin:(...a) => B.staffLogin(...a),
    /* ---- 好友：雙方都看得到（加好友時建立一筆兩個人共用的資料） ---- */
    pairId:fid => [me.friendId, fid].sort().join('_'),
    // 加好友＝送出邀請（status:'pending'，from＝送邀請的人）；對方按「接受」才變成 'accepted'
    // 舊資料沒有 status 的，當作已經是好友
    async addFriend(fid){
      if(!me) throw err('no-user', '請先登入');
      fid = String(fid || '').trim().toLowerCase();
      const pr = await B.getProfile(fid);
      if(!pr) throw err('not-found', '找不到這個好友 ID');
      if(pr.uid === me.uid) throw err('self', '這是你自己的 ID 喔！');
      const fids = [me.friendId, fid].sort(), pid = fids.join('_');
      const ex = await B.getLink(pid);
      if(ex && (ex.status || 'accepted') === 'accepted') return { pr, state:'already' };
      if(ex && ex.from !== me.uid){ await FNCloud.acceptFriend(fid, ex); return { pr, state:'accepted' }; }
      if(ex) return { pr, state:'sent' };
      const members = fids[0] === me.friendId ? [me.uid, pr.uid] : [pr.uid, me.uid];
      await B.addLink(pid, { members, fids, from:me.uid, status:'pending', createdAt:Date.now() });
      return { pr, state:'sent' };
    },
    /** 接受對方的好友邀請 */
    async acceptFriend(fid, ex){
      if(!me) throw err('no-user', '請先登入');
      const pid = [me.friendId, fid].sort().join('_');
      ex = ex || await B.getLink(pid);
      if(!ex) throw err('not-found', '這個邀請已經取消了');
      await B.addLink(pid, { members:ex.members, fids:ex.fids, from:ex.from, status:'accepted', acceptedAt:Date.now() });
    },
    /** 刪除好友／拒絕邀請／取消自己送出的邀請 */
    async removeFriend(fid){ if(me) await B.removeLink([me.friendId, fid].sort().join('_')); },
    /** 即時收到我的好友名單（cb 拿到 [{ id, fids, lastText, lastAt, lastFrom, ... }]） */
    watchFriends(cb){ return me ? B.watchLinks(me.uid, cb) : () => {}; },
    async sendMsg(fid, text){
      if(!me) throw err('no-user', '請先登入');
      await B.sendMsg([me.friendId, fid].sort().join('_'), { from:me.uid, fromFid:me.friendId, text, at:Date.now() });
    },
    watchMsgs(fid, cb){ return me ? B.watchMsgs([me.friendId, fid].sort().join('_'), cb) : () => {}; },
    isStaff:() => B.isStaff ? B.isStaff() : Promise.resolve(false),
    _sleep:sleep,
  };
})();
