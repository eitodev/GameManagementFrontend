# 遊戲營運控制台

遊戲管理平台的前端應用，已串接 FastAPI 後端的登入、玩家、背包、貨幣、目錄與稽核 API。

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

- 登入呼叫 `POST /api/v1/auth/login`，成功後呼叫 `GET /api/v1/auth/me` 取得管理員與 `permission_codes`。
- Access Token 只保存在頁面記憶體，不寫入 localStorage、URL 或日誌；重新整理後需重新登入。
- 未登入存取控制台會導向登入頁；API 回傳 401 時清除登入狀態，403 則保留登入並顯示權限不足。
- 資產異動由前端產生 UUID `operation_id`。網路錯誤或 5xx 導致結果不明時，介面保留同一個 ID 供安全重試。

## 已串接功能

- 營運總覽：玩家總數、正常／停權玩家數、近期稽核紀錄。
- 玩家管理：伺服器端搜尋、篩選、排序與分頁；玩家詳情、停權與解除停權。
- 玩家資產：背包、貨幣餘額、發放／扣除／消耗／調整、資產異動歷史。
- 遊戲目錄：道具與貨幣定義唯讀查詢。
- 稽核紀錄：依操作、資源、結果與日期查詢，並查看異動前後內容。

實際可見與可執行的操作仍由後端 RBAC 決定；前端權限判斷只用於介面顯示。

## 驗證

```sh
npm run lint
npm test
npm run typecheck
npm run build
```
