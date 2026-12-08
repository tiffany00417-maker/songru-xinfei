/* =========================================================
   data.js：遊戲內容設定（文字、價格、解鎖條件都在這裡改）
   ========================================================= */
window.GAME = {

  /* ---------- 規則數字 ---------- */
  config: {
    stepsPerReward: 100,     // 每走幾步可以領一次
    coinsPerReward: 300,     // 每走滿 stepsPerReward 步可以領多少飛牛幣（100 步 = 300 幣）
    levelReward: 1000,       // 每過一關給多少飛牛幣（各關 levels/*.html 的 CONFIG.reward 也是 1000）
    stepSensitivity: 11.8,   // 計步靈敏度（越小越靈敏，約 11~13）
    dexReward: 100,          // 圖鑑每收集到一種新動物給多少飛牛幣
    staffPin: '2580',        // ★ 服務人員核銷折價券的密碼（只告訴牧場服務人員；改這裡就好）
    autoOpen: true,          // 走進關卡範圍時，自動跳出「關卡開啟」
  },

  /* ---------- 每日簽到：第 1～7 天各領多少飛牛幣（7 天一輪） ---------- */
  checkin: { rewards:[50, 80, 100, 120, 150, 200, 300] },

  /* ---------- 六個關卡（GPS 座標與地圖位置在 js/points.js） ---------- */
  levels: [
    { id:1, file:'levels/level1-rabbit.html',    name:'兔兔找找看',     area:'兔寶寶的家',
      play:'轉動手機找出躲在洞裡的兔子，往上滑丟胡蘿蔔，餵飽 3 隻就過關。',
      learn:'兔子天性警覺、喜歡躲在洞裡。親近牠們要「不驚擾、適量餵」。',
      fill:'lv_fill3' },
    { id:2, file:'levels/level2-lamb.html',      name:'小羊餵奶站',     area:'綿羊區',
      play:'看溫度計，加熱水或冷水把奶調到剛好的溫度，餵飽 3 隻小羊。',
      learn:'小羊喝的奶要溫度剛好，飼育員每天都細心照顧幼畜。',
      fill:'lv_fill1' },
    { id:3, file:'levels/level3-milking.html',   name:'牛媽媽擠ㄋㄟㄋㄟ', area:'乳牛媽媽的家',
      play:'左手、右手輪流按，用正確的「OK 手勢」擠奶，裝滿奶桶就過關。',
      learn:'一杯鮮奶背後有酪農的辛苦，要飲水思源、珍惜食物。',
      fill:'lv_fill0' },
    { id:4, file:'levels/level4-duck.html',      name:'鴨鴨過橋音樂會', area:'水域生態區',
      play:'聽旋律，敲出對應的鈴鐺，每答對一個音小鴨就往前走一格。',
      learn:'安靜聆聽環境的聲音，用耐心、不強迫的方式和水鳥相處。',
      fill:'lv_fill2' },
    { id:5, file:'levels/level5-poop.html',      name:'牛糞變黃金',     area:'乳牛育成區',
      play:'鏟起牛糞，轉身倒進黑水虻幼蟲飼養箱，看牠們把牛糞變成肥料。',
      learn:'黑水虻幼蟲能分解牛糞，讓廢棄物變成有機肥料（SDGs 12）。',
      fill:'lv_fill2', tint:'sepia(.5) saturate(1.6) hue-rotate(-15deg)' },
    { id:6, file:'levels/level6-butterfly.html', name:'蝴蝶攝影師',     area:'蝴蝶生態園區',
      play:'追著在花叢間飛舞的蝴蝶拍照，收集紫斑蝶、樺斑蝶、紋白蝶。',
      learn:'用拍照代替捕捉，認識台灣蝴蝶和蜜源植物（SDGs 15）。',
      fill:'lv_fill2', tint:'hue-rotate(200deg) saturate(.8)' },
  ],

  /* ---------- 商店：art 是素材檔名；wearAt 是穿在米米身上的位置（設計稿座標 x,y,寬） ---------- */
  shop: {
    wear: [
      { id:'w-hood',   name:'乳牛頭套',       price:2100, cat:'hat', art:'wear0', wearAt:[455,1215,360] },
      { id:'w-tee',    name:'Mooo! T-shirt',  price:2300, cat:'top', art:'wear1', wearAt:[505,1905,260] },
      { id:'w-bag',    name:'乳牛背包',       price:1900, cat:'acc', art:'wear2', wearAt:[225,1870,200] },
      { id:'w-suit',   name:'全身乳牛裝',     price:2500, cat:'top', art:'wear3', wearAt:[880,1830,200] },
      { id:'w-shorts', name:'乳牛短褲',       price:1800, cat:'top', art:'wear4', wearAt:[540,2180,220] },
      { id:'w-mask',   name:'乳牛眼罩',       price:1100, cat:'acc', art:'wear5', wearAt:[480,1470,320] },
    ],
    furn: [
      // spot：放進小窩時一開始的位置（設計稿座標：左上角 x, y, 寬）
      // layer：wall 掛在牆上、floor 放在地板、rug 地毯（貼在地板、永遠在最底下）
      { id:'f-sign',    name:'Moo! 告示牌',   price:2100, art:'furn0', spot:[740, 1060, 270], layer:'wall'  },
      { id:'f-rug',     name:'乳牛斑紋地毯',  price:2300, art:'furn1', spot:[460, 1540, 200], layer:'rug'   },
      { id:'f-milk',    name:'鮮奶瓶擺飾',    price:1900, art:'furn2', spot:[700, 1300, 125], layer:'floor' },
      { id:'f-curtain', name:'乳牛窗簾',      price:2500, art:'furn3', spot:[160, 1110, 270], layer:'wall'  },
      { id:'f-pillow',  name:'乳牛抱枕',      price:1800, art:'furn4', spot:[300, 1390, 220], layer:'floor' },
      { id:'f-frame',   name:'飛牛畫框',      price:1100, art:'furn5', spot:[420, 1010, 190], layer:'wall'  },
      // 牆壁、地板：買了可以換掉小窩的牆面和地面（圖案畫在 app.js 的 ROOM_STYLES，style 對應那裡的名字）
      { id:'wp-cowspot', name:'乳牛斑點壁紙',   price:1000, kind:'wall',  style:'cowspot' },
      { id:'wp-pasture', name:'牧場草原壁紙',   price:1000, kind:'wall',  style:'pasture' },
      { id:'wp-barn',    name:'紅色牛舍木板牆', price:1000, kind:'wall',  style:'barn' },
      { id:'wp-milk',    name:'鮮奶瓶壁紙',     price:1000, kind:'wall',  style:'milk' },
      { id:'wp-gingham', name:'飛牛格紋壁紙',   price:1000, kind:'wall',  style:'gingham' },
      { id:'fl-grass',   name:'青草地',         price:1000, kind:'floor', style:'grass' },
      { id:'fl-hay',     name:'乾草堆地板',     price:1000, kind:'floor', style:'hay' },
      { id:'fl-cow',     name:'乳牛斑紋地板',   price:1000, kind:'floor', style:'cow' },
      { id:'fl-tile',    name:'牛奶屋磁磚',     price:1000, kind:'floor', style:'tile' },
    ]
  },

  // 商店上方的小分類標籤（服飾看 cat；家具看 kind：沒有寫的就是「擺飾」）
  shopCats: {
    wear: [ ['all','全部'], ['hat','帽子'], ['top','衣服'], ['acc','配件'] ],
    furn: [ ['all','全部'], ['decor','擺飾'], ['wall','牆壁'], ['floor','地板'] ],
  },

  /* ---------- 圖鑑：labels 是影像辨識（ImageNet）的英文類別關鍵字 ----------
     sci：學名，圖鑑卡片會用它到 iNaturalist 抓中文名稱與維基百科介紹 */
  // 左邊兩個分頁：動物、植物（圖示畫在 app.js 的 DEX_ICONS）
  dexTabs: [
    { id:'animal', label:'動物' },
    { id:'plant',  label:'植物' },
  ],
  dex: [
    { id:'dog', sci:'Canis familiaris', tab:'animal', name:'牧場狗狗',
      labels:['dog','retriever','terrier','shepherd','collie','corgi','poodle','spaniel','husky','hound','pug','beagle','chihuahua','malamute','samoyed','pomeranian','dalmatian','schnauzer','setter','pointer','mastiff','bulldog','boxer','pinscher','papillon','sheepdog','kelpie','malinois','labrador','shih-tzu','maltese','basenji','akita','chow','spitz','dingo'],
      info:'狗狗的鼻子比人靈敏很多，靠氣味認識世界。想摸狗狗前，要先問主人，讓牠先聞聞你的手。' },
    { id:'rabbit', sci:'Oryctolagus cuniculus', tab:'animal', name:'兔子', labels:['rabbit','hare','angora'],
      info:'兔子的牙齒一輩子都會長，要靠啃牧草磨牙。大耳朵能聽很遠的聲音，也能幫忙散熱；受到驚嚇時會用後腳跺地。' },
    { id:'cow', sci:'Bos taurus', tab:'animal', name:'乳牛', labels:['ox','cow','bull','water buffalo'],
      info:'黑白花紋的荷蘭牛（荷士登牛）是台灣最常見的乳牛。乳牛要先生下小牛才會開始產乳，牠有四個胃，會反芻慢慢消化牧草。' },
    { id:'sheep', sci:'Ovis aries', tab:'animal', name:'綿羊', labels:['ram','sheep','bighorn','llama'],
      info:'綿羊的毛會一直長，每年要剪毛一次。羊群喜歡待在一起，離開同伴會覺得不安。' },
    { id:'duck', sci:'Anas platyrhynchos', tab:'animal', name:'鴨子', labels:['drake','duck','merganser','goose'],
      info:'鴨子的羽毛有油脂，所以下水不會濕透。小鴨孵出來後，會跟著第一眼看到的對象走。' },
    { id:'euploea', sci:'Euploea', tab:'animal', name:'紫斑蝶', butterfly:true, labels:[],
      info:'翅膀在陽光下會閃出藍紫色光澤。冬天會成群飛到南台灣溫暖的山谷過冬，形成「紫蝶幽谷」。' },
    { id:'danaus', sci:'Danaus chrysippus', tab:'animal', name:'樺斑蝶', butterfly:true, labels:['monarch'],
      info:'橘色翅膀配黑白邊。幼蟲吃有毒的馬利筋，讓身體帶有毒性，鳥兒就不敢吃牠。' },
    { id:'pieris', sci:'Pieris rapae', tab:'animal', name:'紋白蝶', butterfly:true, labels:['cabbage butterfly'],
      info:'白色翅膀上有黑色小斑點，幼蟲愛吃高麗菜等十字花科蔬菜，是菜園常見的蝴蝶。' },

    /* ---- 植物（牧場裡看得到的植物；種類請牧場確認，可以自由增減） ---- */
    { id:'kapok', sci:'Bombax ceiba', tab:'plant', name:'木棉', emoji:'🌺', labels:['buckeye','hip','pomegranate'],
      info:'春天時高高的樹枝上開滿橘紅色大花，花謝了以後會結果，果實裡的棉絮會隨風飄，以前被拿來做枕頭的填充物。' },
    { id:'lavender', sci:'Lavandula', tab:'plant', name:'薰衣草', emoji:'💜', labels:['lavender'],
      info:'紫色的小花一串一串長在莖上，聞起來香香的。牧場有薰衣草拍照區，記得只用眼睛和鼻子欣賞，不要摘喔！' },
    { id:'pasture', sci:'Cenchrus purpureus', tab:'plant', name:'牧草', emoji:'🌾', labels:['hay','corn','ear','rapeseed'],
      info:'乳牛每天要吃很多牧草！牧草曬乾以後叫「乾草」，可以存起來慢慢給牛吃，乳牛吃得飽，才能產出好喝的鮮奶。' },
    { id:'milkweed', sci:'Asclepias curassavica', tab:'plant', name:'馬利筋', emoji:'🌼', labels:[],
      info:'開紅黃色小花，是樺斑蝶寶寶（幼蟲）的食物。它的汁液有毒，幼蟲吃了以後身體也帶毒，鳥就不敢吃牠們。' },
    { id:'tung', sci:'Vernicia montana', tab:'plant', name:'油桐花', emoji:'🤍', labels:[],
      info:'苗栗的山上每年四、五月會開滿白色的油桐花，花落滿地像下雪一樣，被叫做「五月雪」。' },
  ],
  // 辨識結果裡出現這些字，就當作「是植物」，讓玩家從植物裡選
  dexAnyPlant:['flower','daisy','pot','plant','leaf','rapeseed','hay','corn','buckeye','hip','cardoon','artichoke','acorn','vase','sunflower','orchid','slipper','fig','strawberry'],
  dexAnyButterfly:['butterfly','admiral','ringlet','sulphur','lycaenid','monarch','cabbage'],

  /* ---------- 優惠券（need：完成幾關才解鎖） ---------- */
  coupons: [
    { id:'c-entry', name:'入園折扣券', desc:'下次入園門票折扣', need:0 },
    { id:'c-food',  name:'餐廳折價券', desc:'牧場餐廳消費折價', need:3 },
    { id:'c-milk',  name:'免費鮮奶兌換', desc:'兌換飛牛鮮奶一瓶', need:6 },
  ],

  /* ---------- 手作 DIY（level：完成哪一關解鎖） ---------- */
  diy: [
    { id:'d-pudding',  name:'香草烤布丁',  emoji:'🍮', level:2, desc:'用新鮮牛奶和雞蛋，烤出香濃滑順的布丁。' },
    { id:'d-cake',     name:'牛奶雞蛋糕',  emoji:'🧁', level:3, desc:'親手把麵糊倒進模具，烤出牛奶香的雞蛋糕。' },
    { id:'d-hotpot',   name:'鮮奶火鍋',    emoji:'🍲', level:5, desc:'用牧場鮮奶當湯底，煮一鍋暖暖的火鍋。' },
    { id:'d-icecream', name:'冰淇淋',      emoji:'🍦', level:6, desc:'搖一搖、攪一攪，做出自己的鮮奶冰淇淋。' },
  ],

  /* ---------- 聊天：常用句、表情（點一下就送出）、會被換成＊的字 ---------- */
  chatQuick: ['你好！👋', '一起去餵小羊吧！', '我過關了！🎉', '你的小窩好可愛！', '謝謝你～', '明天見！'],
  chatStickers: ['🐄', '🐑', '🐰', '🦆', '🦋', '🥛', '👍', '❤️', '😆'],
  chatBlock: ['笨蛋', '白痴', '白癡', '去死', '智障', '幹'],
  chatDemoReplies: ['哞～你好呀！', '我剛剛去餵小羊了 🐑', '你的小窩佈置得怎麼樣了？', '一起去找蝴蝶吧！🦋', '飛牛牧場的鮮奶超好喝 🥛', '哈哈哈 😆'],

  /* ---------- 示範好友：不用登入也會出現在好友列表，可以進去看小窩（展示用，不要可以整段刪掉） ---------- */
  demoFriends: [
    { friendId:'demo-ahmoo', name:'牧場小幫手阿哞', color:'#7f9f63', frame:2, done:6,
      replies:['哞～我是阿哞！', '今天的牧草特別香 🌾', '記得去擠ㄋㄟㄋㄟ喔！', '你看過蝴蝶園了嗎？🦋', '牛媽媽說你好～ 🐄'],
      room:[ { id:'f-rug', x:430, y:1560, w:230 }, { id:'f-pillow', x:470, y:1500, w:170 }, { id:'f-milk', x:760, y:1380, w:100 },
             { id:'f-sign', x:790, y:1090, w:220 }, { id:'f-frame', x:330, y:1080, w:150 }, { id:'f-curtain', x:150, y:1200, w:200 } ] },
    { friendId:'demo-xiaoyang', name:'小羊咩咩', color:'#8fb3c4', frame:0, done:3,
      room:[ { id:'f-pillow', x:650, y:1520, w:190, flip:true }, { id:'f-frame', x:880, y:1180, w:150 }, { id:'f-milk', x:420, y:1440, w:90 } ] },
  ],

  /* ---------- 頭像底色 ---------- */
  avatarColors: ['#c2611f','#d9883a','#e0a94a','#a9b56a','#7f9f63','#8fb3c4','#b58ab0','#d27a74','#9c7b5b'],

  /* ---------- 米米說的話 ---------- */
  mimi: [
    '嗨！我是米米，飛牛牧場的小導遊～',
    '走到園區的各個區域，關卡就會自動開啟喔！',
    '行走到一定的步數可賺取飛牛幣。',
    '飛牛幣可以到商店買衣服和家具，佈置你的小窩！',
    '看到動物時，打開圖鑑「掃描」牠，就能收集起來！',
    '完成關卡可以解鎖牧場的 DIY 手作體驗喔！',
  ],
};
