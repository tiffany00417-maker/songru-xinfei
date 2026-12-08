/* =========================================================
   firebase-config.js：雲端帳號與存檔的設定
   ---------------------------------------------------------
   還沒填之前，遊戲會用「本機模式」：註冊、登入、加好友、看好友小窩、
   折價券核銷都能用，但帳號只存在這一支手機的瀏覽器裡（適合測試、發表展示）。

   要讓玩家換手機也能登入、真的和別人加好友，照 README「設定 Firebase」
   建立 Firebase 專案，把下面的值換成你的專案設定就好（apiKey 不是密碼，可以公開）。
   ========================================================= */
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCpfWQzJOpN1nsRVf8FYpukCc8rQ3hxyFQ',
  authDomain: 'songru-xinfei.firebaseapp.com',
  projectId: 'songru-xinfei',
  storageBucket: 'songru-xinfei.firebasestorage.app',
  messagingSenderId: '240762156782',
  appId: '1:240762156782:web:d3b1340d8eebac0e68a5ff',
  measurementId: 'G-6HBEW8NC2C',
};
