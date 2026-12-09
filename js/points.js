/* =========================================================
   points.js：六關的 GPS 座標（主遊戲地圖、自動開關、各關卡共用）
   ---------------------------------------------------------
   ★ 到牧場後用「座標採集」把真實座標記下來，再貼回這裡：
     1. 手機打開 遊戲網址/?debug → 主畫面右下指南針 → 地圖
     2. 走到某一關的位置，等 GPS 誤差小於 10 公尺
     3. 按地圖下方「採集」裡的關卡編號，就會把目前位置存起來
     4. 六關都採完，按「匯出」→ 把整段文字貼進下面 POINTS，存檔上傳
   採集後在那支手機上會立刻生效（不用等上傳），方便當場測試。

   lat：緯度　lng：經度　radius：走進幾公尺內就算抵達（GPS 誤差約 5~15m，建議 25~35）
   map：這一關在手繪地圖上的位置（設計稿座標 x, y），用來把 GPS 換算到地圖上
   ========================================================= */
(function(){
  // 2026-12-03 在牧場用 Google 地圖採集的真實座標
  const POINTS = {
    1: { lat:24.440103, lng:120.744876, radius:30, map:[632,1271] },  // 兔寶寶的家
    2: { lat:24.440526, lng:120.746124, radius:30, map:[517,1108] },  // 綿羊生態區（和第 3 關只差約 27 公尺，範圍重疊時先開較近的）
    3: { lat:24.440633, lng:120.745880, radius:30, map:[559,1364] },  // 乳牛媽媽的家
    4: { lat:24.441389, lng:120.743083, radius:30, map:[483,1758] },  // 水域生態區
    5: { lat:24.441352, lng:120.746657, radius:30, map:[276,1033] },  // 乳牛育成區（牛糞變黃金）
    6: { lat:24.439657, lng:120.747680, radius:30, map:[470,904]  },  // 蝴蝶生態區
    // 出入口：不是關卡，只用來幫地圖定位更準
    entrance: { lat:24.442222, lng:120.740111, map:[733,1960] },
  };

  const KEY = 'feiniu_pointsOverride';
  function overrides(){ try{ return JSON.parse(localStorage.getItem(KEY)) || {}; }catch(e){ return {}; } }

  window.FNPoints = {
    /** 取得某一關（或 'entrance'）的座標；手機上採集過的會優先使用 */
    get(id){
      const o = overrides()[id];
      return Object.assign({}, POINTS[id], o ? { lat:o.lat, lng:o.lng } : {});
    },
    all(){ return Object.keys(POINTS).map(id => Object.assign({ id }, this.get(id))); },
    levels(){ return this.all().filter(p => p.id !== 'entrance'); },
    /** 座標採集：把目前位置存成某一關 */
    save(id, lat, lng, acc){
      const o = overrides(); o[id] = { lat:+lat.toFixed(6), lng:+lng.toFixed(6), acc:Math.round(acc), at:new Date().toLocaleString('zh-TW') };
      try{ localStorage.setItem(KEY, JSON.stringify(o)); }catch(e){}
    },
    collected(){ return overrides(); },
    clearCollected(){ try{ localStorage.removeItem(KEY); }catch(e){} },
    /** 匯出成可以直接貼回本檔案的文字 */
    exportText(){
      const name = { 1:'兔寶寶的家', 2:'綿羊生態區', 3:'乳牛媽媽的家', 4:'水域生態區', 5:'乳牛育成區', 6:'蝴蝶生態區' };
      const lines = Object.keys(POINTS).map(id => {
        const p = this.get(id), m = p.map;
        const ll = p.lat == null ? 'lat:null, lng:null' : `lat:${p.lat}, lng:${p.lng}`;
        const r = p.radius ? `, radius:${p.radius}` : '';
        return `    ${id === 'entrance' ? 'entrance' : id}: { ${ll}${r}, map:[${m[0]},${m[1]}] },${name[id] ? '  // ' + name[id] : '  // 出入口'}`;
      });
      return '  const POINTS = {\n' + lines.join('\n') + '\n  };';
    },
    distanceM(a, b){
      const R = 6371000, r = x => x * Math.PI / 180;
      const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
      const h = Math.sin(dLat/2)**2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng/2)**2;
      return 2 * R * Math.asin(Math.sqrt(h));
    },
    /** 從 a 走到 b 的方位角（0 = 正北，90 = 正東） */
    bearing(a, b){
      const r = x => x * Math.PI / 180;
      const y = Math.sin(r(b.lng - a.lng)) * Math.cos(r(b.lat));
      const x = Math.cos(r(a.lat)) * Math.sin(r(b.lat)) - Math.sin(r(a.lat)) * Math.cos(r(b.lat)) * Math.cos(r(b.lng - a.lng));
      return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    },
    dirName(deg){ return ['北','東北','東','東南','南','西南','西','西北'][Math.round(deg / 45) % 8]; },
  };
})();
