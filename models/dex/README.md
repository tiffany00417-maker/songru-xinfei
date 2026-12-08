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

## 目前放的模型（2026-12）

- 骨幹：MobileNetV2（alpha 1.0）遷移學習＋微調後段，權重存成 float16，三個檔合計約 4.9 MB
- 14 個類別：13 個圖鑑 id ＋ `其他`
- 照片：iNaturalist（優先用「飛牛牧場/物種調查」專案的紀錄，再補全世界的研究級紀錄；牧場動物用含 casual 的紀錄；植物只抓開花照片），每類 150 張，並用 ImageNet 模型篩掉骨頭、腳印、幼蟲、太遠看不清的照片。`其他` 418 張：牧場裡不在圖鑑的物種、人、天空、建築、地面、室內等（iNaturalist、Openverse、Wikimedia Commons 的 CC 授權照片）
- 每類保留 20% 當測試集（訓練時沒看過），結果見 `report.txt`：整體 **89.5%**；最弱的是薰衣草（77%）、`其他`（82%）
- 已在瀏覽器用 TF.js 4.22、和 `js/app.js` 一樣的前處理驗證過，準確率一致

重新訓練的程式在 `tools/train-dex/`（fetch → fetch_commons → clean → train → export，需要 Python 3.11 + TensorFlow 2.15 + tensorflowjs）。
