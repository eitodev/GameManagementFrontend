# 完整體驗展示開發進度

## 已完成

- Showcase／Viewer 一鍵登入，保留一般帳密登入；前端不保存 Demo 密碼。
- 權限導覽與直接路由 403 狀態；Viewer 只看得到玩家相關入口。
- 總覽完整體驗導覽與共用資料／定期重置提示。
- 玩家新增、查詢、Email 修改、停權／解除停權、刪除訪客建立玩家；系統預置玩家顯示系統預置徽章且不可刪除。
- 道具／貨幣目錄 CRUD；系統預置目錄顯示系統預置徽章且不可修改、停用或刪除。
- 目錄搜尋只比對名稱與代碼，搜尋 `c` 不會因 UUID 命中 Demo Gold。
- 管理員 CRUD 與角色指派；受保護帳號、Super Admin 與 Demo Showcase 指派限制已在介面標示並由後端強制。
- 自訂角色 CRUD 與分組 Permission 編輯；系統角色不可修改。
- 營運筆記 CRUD（沿用後端 Document API）；系統預置筆記受保護。
- 日期欄位保留右側數字鍵連續輸入 `YYYYMMDD` 的修正。

## 驗證

- `npm run lint`：通過。
- `npm test`：9 tests passed。
- `npm run typecheck`：通過。
- `npm run build`：通過，1613 modules transformed。

## 尚待本機驗收

- 合併回本機前端目錄並重啟 `game-operations-frontend-dev`。
- 後端完成 migration、seed、Showcase／Viewer 帳號建立與 reset 後，實際測試一鍵登入與主要 CRUD。
- 確認手機版主要頁面與日期數字鍵輸入。

- 全站不可用操作改為鎖定按鈕：點擊後顯示權限不足、系統預置資料或系統角色等具體原因；介面用詞統一為「系統預置」。
