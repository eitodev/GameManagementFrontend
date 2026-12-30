# 遊戲營運後台

[![Frontend CI](https://github.com/eitodev/GameManagementFrontend/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/eitodev/GameManagementFrontend/actions/workflows/ci.yml?query=branch%3Adevelop)

遊戲營運後台的前端應用，已串接 FastAPI 後端的一鍵展示登入、一般登入、玩家、背包、貨幣、目錄、營運筆記、管理員、RBAC 與稽核 API。後端 repository：[eitodev/FastAPIServer](https://github.com/eitodev/FastAPIServer)。

> **公開 Demo：[demo.eitodev.com](https://demo.eitodev.com)** — Showcase 完整體驗／Viewer 低權限，皆可一鍵登入，資料每日重置。

## 環境需求

- Node.js 20.19+ 或 22.12+（Vite 6 執行需求）。
- npm 10+。
- 可用的後端 API；本機預設由 Vite proxy 轉送到 `http://127.0.0.1:8001`。

## 本機開發

先啟動後端，再執行：

```powershell
npm install
npm run dev
```

Vite 位於 `http://localhost:5173`。瀏覽器呼叫同源 `/api/v1/*`，Vite 將 `/api/*` 與 `/health` 轉送到 `VITE_API_PROXY_TARGET`。若後端不在 `127.0.0.1:8001`，可在啟動前設定：

```powershell
$env:VITE_API_PROXY_TARGET = "http://127.0.0.1:8000"
npm run dev
```

正式部署建議讓前端與 API 使用同一 HTTPS 網域，由反向代理處理 `/api/`。若 API 位於不同網域，可設定 `VITE_API_BASE_URL`，但後端也必須設定明確的 CORS allowlist。範例見 `.env.example`。

## 登入與權限

- 登入頁提供 Showcase／Viewer 一鍵登入，呼叫 Demo 專用 `POST /api/v1/auth/demo-login`；前端不保存 Demo 密碼。一般登入呼叫 `POST /api/v1/auth/login`。兩者成功後都呼叫 `GET /api/v1/auth/me` 取得角色與 `permission_codes`。
- Access Token 只保存在頁面記憶體，不寫入 localStorage、URL 或日誌；重新整理後需重新登入。
- 未登入存取後台會導向登入頁；API 回傳 401 時清除登入狀態，403 則保留登入並顯示權限不足。
- 資產異動由前端產生 UUID `operation_id`，並以待確認操作（pending operation）機制確保結果不明時可安全重試，設計見下方「資產操作冪等與待確認操作」。

### 展示模式：Showcase／Viewer 與系統預置

- **Showcase**：一鍵登入後可完整體驗後台功能（玩家、資產、目錄、營運筆記、管理員與 RBAC 等操作），但不能修改或刪除標示為「系統預置」（system-preset）的資料，例如系統預置玩家、目錄、筆記與系統角色；這類資料由系統預先建立，用來保證展示環境有穩定的範例內容。
- **Viewer**：一鍵登入的唯讀角色，只具備 `player:read` 權限，可瀏覽玩家相關資訊，不能執行任何異動。
- 不可用的操作不會直接消失，而是以鎖定按鈕呈現；點擊後會說明原因（例如權限不足，或目標為系統預置資料不可修改），讓訪客理解限制來自權限或保護規則，而非功能故障。實際權限判定仍以後端 RBAC 為準。

## 已串接功能

- 營運總覽：玩家總數、正常／停權玩家數、近期稽核紀錄。
- 玩家管理：新增、搜尋、篩選、排序、分頁、詳情、Email 修改、停權／解除停權與刪除訪客建立玩家；系統預置玩家顯示系統預置徽章且不可刪除。
- 玩家資產：背包、貨幣餘額、發放／扣除／消耗／調整、資產異動歷史。
- 遊戲目錄：道具與貨幣定義新增、查詢、修改、停用與刪除；系統預置目錄顯示系統預置徽章且不可修改。目錄搜尋只比對名稱與代碼。
- 營運筆記：記錄活動、維護與客服事項，可新增、查詢、查看、修改與刪除；系統預置筆記受保護。
- 管理員與 RBAC：管理員 CRUD、角色指派、自訂角色 CRUD 與分組 Permission 編輯；系統角色與受保護帳號不可被訪客破壞。
- 權限導覽：側邊欄依 Permission 顯示；直接進入無權限路由會顯示 403 說明並保留登入狀態。
- 稽核紀錄：依操作、資源、結果與日期查詢，並查看異動前後內容。

實際可見與可執行的操作仍由後端 RBAC 決定；前端權限判斷只用於介面顯示。

## 資產操作冪等與待確認操作

道具與貨幣異動需要避免「請求已送出但結果不明」時重複扣款或重複發放，因此前端採用待確認操作（pending operation）設計：

1. 使用者確認資產操作後，前端先產生 UUID `operation_id`，並在送出請求**之前**，先把這筆待確認操作（`operation_id` 與完整請求內容）持久化保存到瀏覽器本機，再呼叫後端 API。
2. 若網路錯誤、逾時或 5xx 導致結果不明，重試時必須使用**同一個 `operation_id` 與完全相同的請求內容（identical body）**重新送出，不可產生新的 `operation_id` 或修改數量、原因等欄位；後端以 `operation_id` 辨識同一筆操作，重送不會重複異動資產。
3. 待確認操作未解決前，介面鎖定**同一玩家＋同一資產**（same player + same asset）的後續資產操作，避免在結果未明時疊加新的異動；其他玩家或同一玩家的其他資產不受影響。
4. 若使用者決定放棄（abandon）一筆待確認操作，必須填寫放棄原因並再次確認；放棄只會移除瀏覽器本機的待確認紀錄，**不會**撤銷或影響後端可能已完成的操作，因此放棄前應先確認資產狀態。
5. 待確認紀錄只保存在目前瀏覽器的本機儲存（browser-local）：換裝置、換瀏覽器，或清除瀏覽器資料後，無法接續先前的待確認操作；此時應先查資產餘額與異動歷史確認結果，再決定是否重新操作。

## 驗證

```sh
npm run lint
npm test
npm run typecheck
npm run build
```

## 專案結構

```text
src/
  App.tsx                     應用版面與路由
  PlayersPage.tsx             玩家列表與詳情
  AssetPages.tsx              玩家背包、貨幣與交易歷史介面
  CatalogAudit.tsx            遊戲目錄與稽核紀錄
  CatalogEditor.tsx           道具與貨幣表單
  GovernancePage.tsx          管理員與角色頁面
  DocumentsPage.tsx           營運筆記
  HelpAndErrors.tsx           說明對話框、404 與錯誤邊界
  LockedAction.tsx            不可用操作按鈕與權限不足提示
  api.ts                      API 請求與資料型別
  auth.tsx                    登入狀態與介面權限
  pendingAssetOperations.ts   待確認資產操作（operation_id 持久化與安全重送）
  guideSteps.ts               展示導覽步驟定義
  asset-pages.css             資產頁面樣式
  *.css                       其他頁面與元件樣式
tests/                   前端單元測試
scripts/                 專案檢查工具
```

## 展示導覽

1. 從玩家管理查詢或建立玩家，開啟玩家詳情。
2. 查看背包與貨幣餘額，從資產操作視窗填寫原因。
3. 到異動歷史與稽核紀錄查看操作結果。
4. 使用遊戲目錄查詢道具與貨幣，並依可用功能操作管理頁面。

前端需搭配對應版本的 FastAPI 與 PostgreSQL 服務。API 連線設定與啟動方式見上方「本機開發」。

## 正式部署（Docker + Caddy）

根目錄 `Dockerfile` 以 Node 22 建置前端，再由 Caddy 提供靜態檔案與 SPA fallback，並將同源 `/api/*` 與 `/health` 反向代理到 compose 網路內的後端服務 `api:8000`。

- `DOMAIN=example.com`：Caddy 自動申請 HTTPS 憑證（DNS 需指向主機、80/443 需對外開放）。
- 未設定 `DOMAIN`：預設 `localhost`（Caddy 內部 CA 的 HTTPS，僅供本機驗證）；本機冒煙測試可設 `DOMAIN=http://localhost` 走純 HTTP。不要把 `DOMAIN` 設成空字串。
- 憑證與設定需以 volume 保存 `/data`、`/config`（compose 的 `caddy_data`／`caddy_config`），否則容器重建會重新申請憑證。
- 完整 compose 整合（後端、資料庫、每日重置）不在本 repo 範圍。

## 文件

- [前端設計規格](docs/frontend-design-spec.zh-TW.md)：產品定位、頁面規格、資產異動安全流程與 RBAC 前端規則等設計脈絡。

## License

本專案採用 [MIT License](LICENSE)。
