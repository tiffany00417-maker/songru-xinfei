/* =========================================================
   data.js：遊戲內容設定（文字、價格、解鎖條件都在這裡改）
   ========================================================= */
window.GAME = {

  /* ---------- 規則數字 ---------- */
  config: {
    stepsPerReward: 100,     // 每走幾步可以領一次
    coinsPerReward: 1000,    // 每次領多少飛牛幣（報告書：100 步 = 1000 幣）
    stepSensitivity: 11.8,   // 計步靈敏度（越小越靈敏，約 11~13）
    dexReward: 100,          // 圖鑑每收集到一種新動物給多少飛牛幣
    autoOpen: true,          // 走進關卡範圍時，自動跳出「關卡開啟」
  },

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
      { id:'w-hood',   name:'乳牛頭套',       price:2100, art:'wear0', wearAt:[455,1215,360] },
      { id:'w-tee',    name:'Mooo! T-shirt',  price:2300, art:'wear1', wearAt:[505,1905,260] },
      { id:'w-bag',    name:'乳牛背包',       price:1900, art:'wear2', wearAt:[225,1870,200] },
      { id:'w-suit',   name:'全身乳牛裝',     price:2500, art:'wear3', wearAt:[880,1830,200] },
      { id:'w-shorts', name:'乳牛短褲',       price:1800, art:'wear4', wearAt:[540,2180,220] },
      { id:'w-mask',   name:'乳牛眼罩',       price:1100, art:'wear5', wearAt:[480,1470,320] },
    ],
    furn: [
      { id:'f-sign',    name:'Moo! 告示牌',   price:2100, art:'furn0' },
      { id:'f-rug',     name:'乳牛斑紋地毯',  price:2300, art:'furn1' },
      { id:'f-milk',    name:'鮮奶瓶擺飾',    price:1900, art:'furn2' },
      { id:'f-curtain', name:'乳牛窗簾',      price:2500, art:'furn3' },
      { id:'f-pillow',  name:'乳牛抱枕',      price:1800, art:'furn4' },
      { id:'f-frame',   name:'飛牛畫框',      price:1100, art:'furn5' },
    ]
  },

  /* ---------- 圖鑑：labels 是影像辨識（ImageNet）的英文類別關鍵字 ---------- */
  dexTabs: [
    { id:'dog',  label:'狗', icon:'dex_tab0' },
    { id:'bunny',label:'兔', icon:'dex_tab1' },
    { id:'cow',  label:'牛', icon:'dex_tab2' },
    { id:'sheep',label:'羊' },
    { id:'duck', label:'鴨' },
    { id:'fly',  label:'蝶' },
  ],
  dex: [
    { id:'dog', tab:'dog', name:'牧場狗狗',
      labels:['dog','retriever','terrier','shepherd','collie','corgi','poodle','spaniel','husky','hound','pug','beagle','chihuahua','malamute','samoyed','pomeranian','dalmatian','schnauzer','setter','pointer','mastiff','bulldog','boxer','pinscher','papillon','sheepdog','kelpie','malinois','labrador','shih-tzu','maltese','basenji','akita','chow','spitz','dingo'],
      info:'狗狗的鼻子比人靈敏很多，靠氣味認識世界。想摸狗狗前，要先問主人，讓牠先聞聞你的手。' },
    { id:'rabbit', tab:'bunny', name:'兔子', labels:['rabbit','hare','angora'],
      info:'兔子的牙齒一輩子都會長，要靠啃牧草磨牙。大耳朵能聽很遠的聲音，也能幫忙散熱；受到驚嚇時會用後腳跺地。' },
    { id:'cow', tab:'cow', name:'乳牛', labels:['ox','cow','bull','water buffalo'],
      info:'黑白花紋的荷蘭牛（荷士登牛）是台灣最常見的乳牛。乳牛要先生下小牛才會開始產乳，牠有四個胃，會反芻慢慢消化牧草。' },
    { id:'sheep', tab:'sheep', name:'綿羊', labels:['ram','sheep','bighorn','llama'],
      info:'綿羊的毛會一直長，每年要剪毛一次。羊群喜歡待在一起，離開同伴會覺得不安。' },
    { id:'duck', tab:'duck', name:'鴨子', labels:['drake','duck','merganser','goose'],
      info:'鴨子的羽毛有油脂，所以下水不會濕透。小鴨孵出來後，會跟著第一眼看到的對象走。' },
    { id:'euploea', tab:'fly', name:'紫斑蝶', butterfly:true, labels:[],
      info:'翅膀在陽光下會閃出藍紫色光澤。冬天會成群飛到南台灣溫暖的山谷過冬，形成「紫蝶幽谷」。' },
    { id:'danaus', tab:'fly', name:'樺斑蝶', butterfly:true, labels:['monarch'],
      info:'橘色翅膀配黑白邊。幼蟲吃有毒的馬利筋，讓身體帶有毒性，鳥兒就不敢吃牠。' },
    { id:'pieris', tab:'fly', name:'紋白蝶', butterfly:true, labels:['cabbage butterfly'],
      info:'白色翅膀上有黑色小斑點，幼蟲愛吃高麗菜等十字花科蔬菜，是菜園常見的蝴蝶。' },
  ],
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

  /* ---------- 好友（示範用；正式版需要後端資料庫） ---------- */
  friends: ['user00315','user10793','user12543','user00932'],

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
