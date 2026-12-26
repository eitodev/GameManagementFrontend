# 前端開發階段計畫

前端按階段交付；每一階段完成、回報和確認後，再進入下一階段。每個 Phase 都以後端實際 `/openapi.json` 為 API 契約，並保留 Repository 中未提交的既有修改。

| 階段 | 範圍 | 完成標準 | 狀態 |
|---|---|---|---|
| Phase 1 | 前端專案初始化、Theme、Dashboard Layout、導覽與路由 | Vite/React/TypeScript 專案可啟動；深色側邊導覽、Topbar、Demo 提示、桌面與窄螢幕版面；頁面路由有明確空狀態；API 尚未接入 | 完成 |
| Phase 2 | 登入、Auth Session、RBAC Guard | Login API 與 `/auth/me` 串接；記憶體 Token、逾期處理；依 permission_codes 控制頁面及動作；401/403 正確處理 | 本次略過 |
| Phase 3 | Players 列表、搜尋／篩選／排序／分頁、Player Detail、Ban/Unban | 使用真實 API；清楚呈現玩家狀態；停權操作要求原因及確認；沒有玩家 Profile 編輯 | 本機展示完成；真實 API 待接 |
| Phase 4 | Player Inventory、Player Currency、交易歷史與安全異動 | 真實資產 API；Grant/Remove/Adjust/Consume 確認及 Receipt；`operation_id` 原 Request 安全重送；同頁玩家脈絡 | 本機展示完成；真實 API 待接 |
| Phase 5 | Item／Currency Catalog 唯讀、Audit Logs | Catalog 無寫入按鈕；稽核篩選及詳情；Demo IP/User-Agent null 呈現；old/new values 可閱讀 | 本機展示完成；真實 API 待接 |
| Phase 6 | 整合與品質打磨 | Loading/Empty/Error/Retry、響應式及鍵盤操作；建置、lint、typecheck；展示提示、鍵盤操作與基本測試完成 | 本機展示完成；API 整合待接 |

## 目前工作範圍

目前完成 Phase 3、Phase 4、Phase 5 本機展示，以及登入頁介面。玩家及資產操作僅存在瀏覽器記憶體，重新整理後重設。真實 API 串接與登入權限流程仍待完成。

## Phase 1 工作記錄

- 初始檢查：根目錄只有 Python/FastAPI 專案，沒有前端 source 或 package manifest；Node 可執行，但 Windows 環境沒有 npm。
- 新建位置：`D:\AIDemo\Test1\GameManagementFrontend\`，與後端 `Server` 同層，避免混入 FastAPI Repository。
- 完成：建立 Vite/React/TypeScript 應用骨架、Dashboard shell、前端路由與可設定的本機 API proxy；完成 production build。
- 執行方式：前端 Repository 的 `README.md` 說明 npm 與 Docker Node 兩種啟動流程。當前本機 Vite 預覽網址為 `http://127.0.0.1:5173`。
- Phase 1 不含真實登入或業務資料；Overview 的指標使用破折號與明確說明，不會混淆為 API 數值。

## Phase 3 工作記錄

- 完成玩家列表、搜尋、狀態／等級／日期篩選、排序、分頁與詳情路由。
- 停權與解除停權提供原因確認視窗，僅變更本機展示資料。
- 已通過 TypeScript 與 Vite production build。真實 API 整合及操作稽核尚未驗證。


## Phase 4 工作記錄

- 新增玩家詳情資產分頁、道具堆疊摘要、貨幣餘額及本機異動歷史。
- 提供發放、扣除／消耗、調整的原因、數量驗證、確認與回執預覽。
- 背包與貨幣導覽提供玩家搜尋及資產摘要。操作僅更新本機展示資料，尚未串接真實 API、交易重試或稽核。


## Phase 5 工作記錄

- 完成道具及貨幣唯讀目錄，支援搜尋與詳情。
- 完成業務異動紀錄查詢、類型及日期篩選、分頁與前後值詳情。
- 紀錄來自本機玩家狀態與資產操作，重新整理後重設。真實稽核 API 尚未串接。


## Phase 6 工作記錄

- 加入頁面錯誤提示、找不到頁面、使用說明、跳至主要內容及窄螢幕側欄 Escape 關閉。
- 支援減少動態效果偏好與鍵盤焦點提示。
- 新增展示數量計算及分頁測試、基本程式碼檢查。
- 已以瀏覽器驗證玩家搜尋、說明視窗與 390px 側欄操作。
- 真實 API 與登入流程仍待整合。此階段不涵蓋後端端對端測試。

