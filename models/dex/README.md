# 圖鑑專屬辨識模型

把 Teachable Machine（圖像專案）匯出的 **TensorFlow.js** 檔案放在這個資料夾，遊戲的圖鑑「掃描」就會自動改用它：

- `model.json`
- `weights.bin`
- `metadata.json`

沒有這些檔案時，遊戲會照舊使用 MobileNet。

## 類別名稱怎麼取

`metadata.json` 裡的 `labels`（也就是 Teachable Machine 的類別名稱）寫下面任一種，就會對到圖鑑項目：

- 圖鑑 id，例如 `cow`、`danaus`、`milkweed`（見 `js/data.js` 的 `dex`）
- 中文名，例如 `乳牛`、`樺斑蝶`
- 學名，例如 `Bos taurus`

另外建議放一個叫 `其他`（或 `other`、`background`）的類別，放牧場裡常見但不在圖鑑的東西（人、建築、地面、天空…）。

## 信心門檻（js/app.js）

- 第一名的機率 ≥ 0.6：米米直接猜「這是…」
- 比較低：列出機率 ≥ 0.12 的前 3 名讓玩家選，下面還是可以選全部項目
