/* =========================================================
   store.js：遊戲存檔（全站共用：主遊戲、六個關卡都用這個）
   - 資料先存在手機瀏覽器 localStorage（當作快取，沒網路也能玩）
   - 登入帳號後，js/cloud.js 會把這裡的資料同步到雲端（Firebase），
     換手機、清掉瀏覽器、從主畫面圖示打開，都能拿回最新進度
   - 每次存資料都會記錄時間（_updated），同步時「比較新的那份」會留下來
   ========================================================= */
(function(){
  const PREFIX = 'feiniu_';
  // 只跟這支手機有關、不需要上傳的資料
  const DEVICE_KEYS = ['stepOn', 'navOn', '_owner', '_updated', 'pointsOverride', 'dexWiki'];   // dexWiki：圖鑑抓來的 iNaturalist 資料快取
  const listeners = [];

  function get(k){ try{ return localStorage.getItem(PREFIX+k); }catch(e){ return null; } }
  function set(k, v){
    try{
      localStorage.setItem(PREFIX+k, v);
      if(!DEVICE_KEYS.includes(k)){
        localStorage.setItem(PREFIX+'_updated', String(Date.now()));
        listeners.forEach(fn => { try{ fn(k); }catch(e){} });
      }
      return true;
    }catch(e){ return false; }
  }
  function allKeys(){ try{ return Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).map(k => k.slice(PREFIX.length)); }catch(e){ return []; } }

  const Store = {
    LEVELS: 6,   // 關卡總數
    START_COINS: 200,    // 新玩家一開始的飛牛幣

    /* 飛牛幣 */
    getCoins(){ const v = get('coins'); return v === null ? Store.START_COINS : (parseInt(v) || 0); },
    setCoins(n){ set('coins', Math.max(0, Math.floor(n))); return Store.getCoins(); },
    addCoins(n){ return Store.setCoins(Store.getCoins() + n); },
    /** 扣幣（商城用）。餘額不足回傳 false */
    spendCoins(n){
      if(Store.getCoins() < n) return false;
      Store.setCoins(Store.getCoins() - n); return true;
    },

    /* 過關紀錄 */
    markDone(level){ set('level'+level+'_done', '1'); },
    isDone(level){ return !!get('level'+level+'_done'); },
    doneCount(){ let c=0; for(let i=1;i<=Store.LEVELS;i++) if(Store.isDone(i)) c++; return c; },

    /* 其他資料（角色、配件等），存成 JSON */
    getJSON(k, fallback=null){ try{ const v=get(k); return v ? JSON.parse(v) : fallback; }catch(e){ return fallback; } },
    setJSON(k, obj){ return set(k, JSON.stringify(obj)); },

    /* ---------- 給 cloud.js 同步用 ---------- */
    /** 這份存檔是誰的（帳號 uid，或 'guest' 訪客） */
    owner(){ return get('_owner'); },
    setOwner(uid){ try{ localStorage.setItem(PREFIX+'_owner', uid); }catch(e){} },
    /** 最後一次修改的時間（毫秒） */
    updatedAt(){ return parseInt(get('_updated')) || 0; },
    /** 把整份存檔打包成物件（上傳用） */
    snapshot(){
      const out = {};
      allKeys().forEach(k => { if(!DEVICE_KEYS.includes(k)) out[k] = get(k); });
      return out;
    },
    /** 用雲端下載的存檔取代這支手機上的存檔 */
    restore(data, updatedAt){
      allKeys().forEach(k => { if(!DEVICE_KEYS.includes(k)) try{ localStorage.removeItem(PREFIX+k); }catch(e){} });
      Object.keys(data || {}).forEach(k => { if(!DEVICE_KEYS.includes(k) && data[k] != null) try{ localStorage.setItem(PREFIX+k, String(data[k])); }catch(e){} });
      try{ localStorage.setItem(PREFIX+'_updated', String(updatedAt || Date.now())); }catch(e){}
    },
    /** 是否玩過（有沒有值得保留的進度） */
    hasProgress(){ return Store.doneCount() > 0 || get('coins') !== null || !!get('owned'); },
    /** 存檔有變動時通知（cloud.js 用來自動上傳） */
    onChange(fn){ listeners.push(fn); },

    /** 測試用：清除所有飛牛相關資料 */
    reset(){
      allKeys().forEach(k => { try{ localStorage.removeItem(PREFIX+k); }catch(e){} });
    }
  };

  window.Store = Store;
})();
