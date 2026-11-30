# 右邊是什麼｜實價雷達

開車停紅燈時，用手機 GPS 與行進方向判斷右手邊的建物，顯示該社區／建案的實價登錄（單價扣車位、總價區間、房型、最近成交、車位）。

- 資料：內政部實價登錄開放資料（每 10 天發布）、台北市與新北市門牌位置數值資料
- 範圍：新北中和、永和、新店；台北文山（改 `scripts/build.js` 開頭可加區）
- 更新：GitHub Actions 每天台灣時間 06:30 自動執行 `scripts/build.js`
- 社區名稱與總戶數：由 Gemini 依 `docs/todo-gemini.txt` 查詢後寫入 `docs/communities.json`
