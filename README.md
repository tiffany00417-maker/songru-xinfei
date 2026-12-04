# 松入心扉｜飛牛牧場探險

結合 GPS 定位與 WebAR 的親子導覽遊戲。玩家跟著小導遊「米米」走進苗栗通霄飛牛牧場，到各個園區解開六個 AR 關卡，賺取飛牛幣佈置自己的小窩、收集動植物圖鑑、和好友互相拜訪聊天，還能兌換牧場的 DIY 體驗與折價券。

🔗 **線上遊玩：** <https://tiffany00417-maker.github.io/songru-xinfei/>（建議用手機開啟）

<p>
  <img src="docs/screenshots/home.webp" width="200" alt="主畫面">
  <img src="docs/screenshots/levels.webp" width="200" alt="關卡地圖">
  <img src="docs/screenshots/room.webp" width="200" alt="小窩">
  <img src="docs/screenshots/chat.webp" width="200" alt="好友聊天">
</p>

## 功能

| | |
|---|---|
| **六個 AR 關卡** | 兔兔找找看、小羊餵奶站、牛媽媽擠ㄋㄟㄋㄟ、鴨鴨過橋音樂會、牛糞變黃金、蝴蝶攝影師。走到園區範圍內關卡會自動開啟，第一次過關可得 500 飛牛幣 |
| **地圖導航** | 手繪園區地圖顯示玩家位置、目標方向與距離，支援指南針 |
| **計步與每日簽到** | 每走 100 步可領 300 飛牛幣；7 天一輪的簽到獎勵 |
| **商店** | 服飾（帽子／衣服／配件）與家具（擺飾／牆壁／地板），服飾可以讓米米穿上 |
| **小窩** | 等角視角的房間，家具依格子擺放，可移動、轉向、縮放；牆面家具會貼合牆的方向，可更換牛主題壁紙與地板 |
| **好友與聊天** | 用好友 ID 互加好友、拜訪對方的小窩、即時聊天（含常用句與表情，並過濾電話、網址等個人資訊） |
| **圖鑑** | 動物／植物兩類，現場拍照後以影像辨識協助判斷並收進圖鑑 |
| **手作 DIY 與折價券** | 過關解鎖牧場 DIY 體驗與優惠券；兌換時出示 QR code 或代碼，由服務人員在 `staff.html` 核銷 |
| **帳號** | Google 帳號登入，遊戲進度存在雲端，換手機也能接著玩；也可以先用訪客身分遊玩 |

<p>
  <img src="docs/screenshots/login.webp" width="160" alt="登入">
  <img src="docs/screenshots/place.webp" width="160" alt="擺放家具">
  <img src="docs/screenshots/shop.webp" width="160" alt="商店">
  <img src="docs/screenshots/dex.webp" width="160" alt="圖鑑">
</p>

## 使用技術

- HTML／CSS／JavaScript（不需要編譯，可直接部署在 GitHub Pages）
- [A-Frame](https://aframe.io/) — AR 關卡的 3D 場景與模型
- [Firebase](https://firebase.google.com/) Authentication＋Cloud Firestore — 帳號、存檔、好友、聊天、折價券
- TensorFlow.js MobileNet — 圖鑑拍照辨識
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)、[jsQR](https://github.com/cozmo/jsQR) — 折價券 QR code 產生與掃描

## 專案結構

```
index.html              主遊戲
staff.html              服務人員折價券核銷頁
levels/                 六個 AR 關卡
css/                    樣式
js/
  app.js                主遊戲（各畫面、小窩、好友聊天、圖鑑、地圖…）
  data.js               遊戲內容設定：關卡、商品、圖鑑、優惠券、簽到獎勵、聊天常用句
  points.js             六個關卡的 GPS 座標與觸發範圍
  store.js              存檔（全站共用）
  cloud.js              帳號、雲端同步、好友、聊天、折價券
  firebase-config.js    Firebase 專案設定
  ar-common.js          關卡共用功能（GPS、相機、過關）
  farm-models.js        關卡共用 3D 模型
  ui-boxes.js           設計稿素材座標
  vendor/               第三方套件
assets/ui/              介面素材
assets/src/             頭像框、頭像、房間的 SVG 原始檔
models/                 3D 模型（.glb）
firestore.rules         Firestore 安全規則
docs/screenshots/       截圖
```

## 在電腦上執行

1. 用 VS Code 的 Live Server（或任何靜態伺服器）開啟 `index.html`
2. 網址加上 `?debug` 會出現測試工具：計步旁的「測試 +50 步」、在地圖上點一下就能模擬位置；瀏覽器主控台可用 `FNDebug.coins(5000)`、`FNDebug.clear(3)`、`FNDebug.reset()`
3. 關卡網址加上 `?skipgps` 可以跳過定位，例如 `levels/level6-butterfly.html?skipgps`；滑鼠拖曳轉視角，`F` 或空白鍵是主要動作

> 還沒填 `js/firebase-config.js` 時，帳號、好友和聊天只會存在同一個瀏覽器裡，方便在電腦上測試。

## 設定 Firebase

1. 在 [Firebase 主控台](https://console.firebase.google.com) 建立專案
2. **Authentication → 登入方式**：開啟 Google
3. **Firestore Database**：建立資料庫（位置選 `asia-east1`），在「規則」貼上 `firestore.rules` 並發布
4. **專案設定 → 你的應用程式**：新增網頁應用程式，把 `firebaseConfig` 的內容填進 `js/firebase-config.js`
5. **Authentication → 設定 → 已授權網域**：加入網站網域（例如 `tiffany00417-maker.github.io`）
6. 服務人員帳號：用該 Google 帳號登入遊戲一次，到 Authentication 複製它的 UID，在 Firestore 新增集合 `staff`、文件 ID 填 UID，之後即可登入 `staff.html` 核銷

## 修改遊戲內容

大部分內容都集中在 `js/data.js`：關卡說明、商品與價格、商店分類、圖鑑項目、優惠券與解鎖條件、DIY、簽到獎勵、聊天常用句、米米的台詞、服務人員密碼（`config.staffPin`）。關卡的 GPS 座標在 `js/points.js`，可以在牧場用 `?debug` 模式的「📍 採集」功能重新取得。

## 待辦

- [ ] 到現場實測每一關的觸發距離（`js/points.js` 的 `radius`）
- [ ] 與牧場確認：小羊奶溫區間、牛糞處理方式（黑水虻）、蝴蝶與植物種類
- [ ] 第四關鴨子、第五關黑水虻幼蟲與飼養箱的 3D 模型
- [ ] 正式上線前移除關卡中的「模擬已抵達」按鈕、更換 `staffPin`
- [ ] iPhone（Safari）與 Android（Chrome）實機測試

## 團隊

松入心扉 專題小組
