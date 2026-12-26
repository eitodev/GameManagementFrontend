# Game Management Platform — Frontend Design Specification

本規格供前端 UI/UX 與實作 Agent 使用。它依據目前的 `FRONTEND_AGENT_BRIEF.zh-TW.md` 與後端路由整理。實作前必須檢查前端 Repository，並以執行中後端 `/openapi.json` 確認 Request／Response；不要以文件取代實際 API 契約。

## 1. 產品定位與視覺方向

- 使用者介面文字一律採用繁體中文（包含導覽、按鈕、標題、錯誤／空白狀態及輔助說明）；API 路徑、欄位、程式碼、Permission code 等技術識別名稱保留原文。
- 產品名稱：**Game Operations Console**。
- 產品類型：遊戲營運後台（B2B operations console）。
- 視覺方向：深色營運控制台，深藍灰底色、紫藍互動色，綠色代表成功、紅色代表危險、橘色代表警告。
- 以資料表、狀態標籤、卡片、側邊抽屜及確認 Modal 呈現資訊。保持專業、易讀、高資訊密度；不要做成遊戲客戶端或商城。
- 固定側邊導覽、Topbar、主要內容區。玩家詳情使用獨立路由；Audit Log 次要詳情可用 Drawer。
- Desktop 優先，需支援基本 Responsive Layout、鍵盤操作及足夠色彩對比。避免只用顏色傳達狀態。
- 登入後的所有主要頁面持續顯示共用 Demo 提示。

### 共用 Demo 提示文案

> This is a shared demonstration environment. All visitors use the same Demo Admin account and shared game data. Your actions may affect other visitors. Data is periodically reset.

使用者看見的文案可在不改變語意下本地化。資產異動與停權確認畫面也要提醒操作會影響其他訪客。

## 2. 核心設計原則

1. **玩家是主要操作入口**：背包、貨幣、停權及交易歷史都應能從 Player Detail 直接進入。
2. **操作安全優先**：資產異動需要原因、確認、異動前後數值、request/operation 回執及安全重試。
3. **Demo 展示導向**：快速展示玩家管理、資產異動、RBAC、交易歷史與 Audit Log；清楚告知所有訪客共用帳號及資料。
4. **不把所有領域做成獨立 CRUD**：Inventory、Currencies 可以有輔助的全域查詢入口，但主要操作必須保留玩家脈絡並重用 Player Detail 流程。
5. **現有與未來功能分明**：不可將尚未實作的功能放進 UI 並暗示可用。

## 3. 資訊架構與導覽

```text
Game Operations Console
├── Overview
├── Players
│   ├── Player List
│   └── Player Detail
│       ├── Overview
│       ├── Inventory
│       ├── Currencies
│       ├── Inventory History
│       └── Currency History
├── Inventory (optional global lookup)
├── Currencies (optional global lookup)
├── Catalog (read-only)
│   ├── Items
│   └── Currency Definitions
├── Audit Logs
└── Global Services
    ├── Authentication / Session
    ├── Permission Guard (RBAC)
    ├── Shared Demo Warning
    ├── API Error Handler
    ├── Confirmation Dialog
    └── Operation Receipt
```

建議 Sidebar 順序：Overview、Players、Inventory、Currencies、Catalog、Audit Logs。Inventory／Currencies 是輔助入口，不能取代玩家詳情中的資產操作。玩家由遊戲系統建立，後台 UI 不提供新增玩家功能；Demo 帳號也沒有玩家刪除或 Catalog 寫入權限，不顯示這些操作。

## 4. 頁面規格

### 4.1 Login

- Logo／Game Ops 品牌名稱、Username、Password、Sign In。
- 清楚呈現共用 Demo 警告和資料定期重置說明。
- 可選顯示 API Health 狀態（`GET /health`）。
- 登入成功：呼叫 `POST /api/v1/auth/login` → 暫存 Access Token → 呼叫 `GET /api/v1/auth/me` 取得 `permission_codes` → 進入 Overview。
- Token 預設有效 30 分鐘，沒有 Refresh Token。逾期或收到 401 時清除 Token 並導回登入。
- Token 不得放入 URL、日誌、錯誤訊息或其他可分享的頁面內容。第一版可保存於記憶體；重新整理後重新登入。

### 4.2 Overview

目的：訪客登入後快速理解控制台能做什麼，並導向玩家管理主流程。

可展示玩家總數、狀態數量、最近玩家、最近異動與快速搜尋。現有 API 沒有 Dashboard Analytics endpoint：

- 可透過 `GET /players` 的 `total`，並搭配狀態篩選取得目前資料集的狀態數量；避免為了算統計而下載所有玩家。
- 可從 `GET /audit-logs` 取得最近操作。
- 統計數字可標示「Demo 資料」；不要使用硬編碼的 12,480 等示意數值冒充真實結果。
- 若 API 資料不適合提供某統計，顯示清楚的空狀態或省略該卡片；不要虛構 Analytics API。

Overview 是導覽頁，玩家管理與玩家資產流程才是展示重心。

### 4.3 Players

**列表：**

- 關鍵字搜尋 `player_code`／nickname／email。
- 篩選 status、level、registered date range。
- 排序 created_at、updated_at、level；升序／降序。
- 顯示 nickname + player_code、email、level、status、registered_at、last_login_at。
- UUID 可在詳情頁提供 Copy ID，不作列表主要識別欄位。
- 支援分頁、載入骨架、空結果、無搜尋結果、錯誤與重試。

API：`GET /api/v1/players`，`page` 從 1 開始，`page_size` 預設 20、上限 100；response 包含 `items`、`page`、`page_size`、`total`、`pages`。

**詳情：**路由建議 `/players/:playerId`，保持獨立可連結頁面。顯示 nickname、player_code、UUID、status、level、email、registered_at、last_login_at、ban_reason、banned_at。提供 Copy ID。

- Overview 區顯示玩家基本資料和帳號狀態。
- Inventory、Currencies、Inventory History、Currency History 使用 Tabs 或一致的區塊導覽。
- 按玩家狀態與權限顯示 Ban／Unban。
- 必須有原因欄位及二次確認。
- **禁止提供建立、編輯玩家 Profile 功能**：玩家由遊戲系統建立；目前 `PUT /players/{player_id}` route 已停用；nickname、level 等由遊戲內系統管理。後台 UI 只管理玩家帳號狀態與資產。

### 4.4 Player Inventory

在玩家詳情中顯示各道具、堆疊明細及總持有量。每筆 `PlayerInventory` row 代表一個堆疊；不可將單一 row 當成總持有量。顯示道具名稱、ID、是否可堆疊、max_stack、各 stack 數量及總數量。

- 查詢列表：`GET /api/v1/players/{player_id}/inventory`。
- 查詢道具持有明細：`GET /api/v1/players/{player_id}/inventory/items/{item_id}`。
- 查詢交易歷史：`GET /api/v1/players/{player_id}/inventory/history`。
- Grant／Remove／Adjust 使用共用資產操作流程。

### 4.5 Player Currencies

在玩家詳情中顯示貨幣定義、目前餘額及交易歷史。主要操作為 Grant、Consume、Adjust。

- 餘額：`GET /api/v1/players/{player_id}/currencies` 或 `.../currencies/{currency_id}`。
- 歷史：`GET /api/v1/players/{player_id}/currency-transactions`。
- 調整後餘額不得小於零；使用 API 實際回傳的餘額與交易紀錄。

### 4.6 Global Inventory / Currencies（輔助入口）

若提供全域入口，先用 Players API 搜尋／選擇玩家，再呼叫該玩家的 inventory/currencies endpoints。提供前往 Player Detail 的連結。不要建立另一套資產異動表單或假設後端有跨玩家的全域背包／貨幣 endpoint。

### 4.7 Catalog（唯讀）

使用 Items 與 Currency Definitions Tabs。顯示名稱、ID、描述、啟用狀態、Item 的 stackable/max_stack 等現有欄位；可在前端對 API 回傳的完整陣列做本地搜尋。提供查看與 Copy ID。

API：`GET /api/v1/items`、`GET /api/v1/items/{item_id}`、`GET /api/v1/currencies`、`GET /api/v1/currencies/{currency_id}`。Demo 只授予讀取權限；不提供 Create／Edit／Delete。

### 4.8 Audit Logs

- Filter：actor_id、action、resource_type、resource_id、status、日期區間。
- Table：時間、actor、action、resource、resource_id、status、詳情。
- 詳情 Drawer：operation summary、actor、resource、reason、old_values、new_values、request_id、IP/User-Agent。
- old/new values 使用 JSON 或 Diff 呈現；依欄位白名單視覺化，其他資料採安全的結構化檢視。
- Demo API 的 IP／User-Agent 是 `null`，顯示 N/A，不把 null 當錯誤。
- Audit Log 只有讀取 API，沒有 update/delete API。

## 5. 資產異動安全流程

道具及貨幣異動共用流程：

```text
Input → Validation → Confirmation → Execute → Receipt
```

### 5.1 表單與確認

- 道具操作：Grant／Remove／Adjust。貨幣操作：Grant／Consume／Adjust。
- 顯示玩家、資產、當前數量、變更量、預計新數量、原因及共用 Demo 提醒。
- reason 必填、去除空白後不可為空，最多 500 字。
- 道具 Grant/Remove 數量為整數 1–10000；Adjust delta 為非零整數，絕對值最大 10000。
- 貨幣 Grant/Consume 是正整數；Adjust delta 不可為 0；不得造成負餘額。
- 目前餘額無法可靠讀取時不要顯示虛構的預估新餘額；讓 API 回應作為結果依據。
- 扣除／負向 Adjust 顯示明確危險語意並需要二次確認。

### 5.2 operation_id、重試與 Receipt

1. 使用者在最終確認時產生 UUID `operation_id`。
2. 保存 operation_id 及完整 Request Body 為 pending operation，再提交 API。
3. HTTP retry 必須重用完全相同的 operation_id 和 Request Body，不能每次 retry 重新產生 ID。
4. 若逾時／斷線而結果不明，明確提示結果未知，提供使用原始操作重試；不得直接建立新 operation_id。
5. 相同 operation_id + 相同操作內容會回傳既有交易而不重複異動；ID 搭配不同內容可能得到 409，需呈現衝突並停止自動重試。
6. 成功 Receipt 顯示 operation_id、交易類型、玩家、資產、變動量、balance_before、balance_after、reason、operator、created_at、request_id。
7. 收到明確成功回應後清除 pending operation；可提供複製 Operation ID／Request ID。

資產 API Request 的具體 Schema 與 idempotency 範圍必須以 OpenAPI 及後端實作核對。

## 6. RBAC 前端規則

登入後從 `/auth/me` 取得 permission_codes，由共用 Permission Guard 控制路由、選單和操作按鈕。不可把 Demo 權限集合硬編碼成永遠固定的前端真相；以 API 回傳為準。

Demo Operator 目前預期具備：

- `player:read`、`player:ban`、`player:unban`
- `item:read`、`currency:read`
- `inventory:read`、`inventory:grant`、`inventory:remove`、`inventory:adjust`
- `player_currency:read`、`player_currency:grant`、`player_currency:consume`、`player_currency:adjust`
- `currency_transaction:read`、`audit_log:read`

Demo 不授予玩家 create/delete、Admin/Role/Permission 管理、Catalog 寫入或 Documents CRUD。無權限選項可隱藏；若 API 回 403，保留登入狀態並顯示 Permission Denied。前端 Guard 是 UX，不是伺服器安全邊界。

## 7. API、錯誤與工作階段

- API Prefix：`/api/v1`。所有受保護 API 使用 Bearer Token。
- 開發環境建議使用 Vite `/api` proxy；部署建議前後端同一 HTTPS 網域，由 reverse proxy 路由 `/api/`。
- API 回傳 `X-Request-ID`；錯誤回報可顯示該值，不可洩露 Token、密碼或內部錯誤。

| 狀態 | UI 行為 |
|---|---|
| 400 | 顯示業務規則問題，保留可修正輸入。 |
| 401 | 清除 Token，導回登入；顯示工作階段到期訊息。 |
| 403 | 顯示權限不足，保留登入狀態。 |
| 404 | 顯示資料不存在／已移除，提供返回玩家頁。 |
| 409 | 顯示狀態或操作衝突；資產異動不可換新 operation_id 自動重送。 |
| 422 | 以欄位為單位顯示驗證訊息，保留其餘表單內容。 |
| 500 | 通用錯誤文案與 Request ID；不展示 traceback 或資料庫訊息。 |
| Network Error | 查詢可一般重試；資產異動需走原 operation_id 安全重試。 |

每個頁面需考慮 Loading/Skeleton、Empty、No Search Results、Error、Retry 與成功回饋。

## 8. 建議的前端模組界線

以下為可調整的參考，不要求照抄，但需將 API 通訊、領域 UI 和共用狀態分開：

```text
src/
├── app/                 # app entry、router、providers
├── layouts/             # AuthLayout、DashboardLayout
├── components/
│   ├── layout/          # Sidebar、Topbar、DemoWarningBanner
│   ├── common/          # DataTable、Pagination、Badge、Dialog、Drawer
│   ├── player/          # PlayerHeader、Profile、StatusActions、AssetTabs
│   ├── inventory/       # Stack list、item operation UI
│   ├── currency/        # Balance list、currency operation UI
│   ├── audit/           # Table、filters、detail drawer、diff viewer
│   └── operation/       # Shared form、confirmation、receipt、operation manager
├── pages/               # route-level composition
├── services/            # API client and domain API clients
├── hooks/               # auth、permission、pagination
├── types/               # API contracts
└── utils/               # date/number formatting and error handling
```

`OperationManager` 或同等機制集中管理 pending idempotent 操作，不要分散在不同 Modal。避免沒有實際用途的過度抽象。

## 9. 建議路由

| Frontend route | 頁面 | 條件 |
|---|---|---|
| `/login` | Login | Public |
| `/overview` | Overview | Authenticated |
| `/players` | Players | `player:read` |
| `/players/:playerId` | Player Detail | `player:read` |
| `/inventory` | Inventory lookup (optional) | `inventory:read` |
| `/currencies` | Currency lookup (optional) | `player_currency:read` |
| `/catalog` | Catalog | `item:read` 或 `currency:read` |
| `/audit-logs` | Audit Logs | `audit_log:read` |

## 10. Scope 邊界

### 本期前端目標

- Login / Authentication、Overview、Players List / Detail、Ban / Unban。
- Inventory 查詢及 Grant / Remove / Adjust。
- Player Currency 查詢及 Grant / Consume / Adjust。
- Item／Currency Catalog 唯讀、Audit Log 查詢。
- RBAC Guard、Operation ID 安全重試、共用 Demo UX、全域錯誤處理。

### 不在目前範圍

AI Agent／自然語言 CRUD、專用 Analytics API、活動／任務／公告／商店、支付、玩家資料編輯、多租戶／獨立訪客、Admin／Role／Permission 管理。不要建立假的操作頁面。

## 11. 分階段實作與驗收

| Phase | 範圍 | 驗收重點 |
|---|---|---|
| 1 | 專案檢查、初始化、Theme、Layout、Router | Sidebar／Topbar／Responsive／路由正常，沒有破壞現有檔案。 |
| 2 | Login、Auth、RBAC | 可以登入、取得 `/auth/me`，依權限控制頁面，401/403 行為正確。 |
| 3 | Players、Player Detail、Ban/Unban | 搜尋／篩選／排序／分頁／詳情及原因確認流程正確；沒有 Edit Profile。 |
| 4 | Inventory、Currencies | 查詢、各種異動、operation_id 安全重試、Receipt 正確。 |
| 5 | Catalog、Audit Logs | Catalog 唯讀；Audit 篩選、詳情與 Demo null PII 正確呈現。 |
| 6 | 整合打磨 | 空／錯誤／載入狀態、鍵盤與 Responsive、build/lint/typecheck 和 API 整合檢查。 |

每階段先檢查 Repository、讀 OpenAPI、核對 Schema，再實作並回報新增／修改檔案、驗收結果及未解決問題。不要一次生成所有功能。

## 12. 給實作 Agent 的起始指令

> 請先檢查目前 Repository 和執行中的後端 `/openapi.json`，確認前端是否已存在、技術棧、API Request/Response Schema 及可用權限。依照 `FRONTEND_DESIGN_SPEC.md` 實作 Phase 1（專案初始化、Theme、Layout、Router），不要同時實作後續 Phase。保留既有程式與使用者變更，不猜測 API。完成後執行適用的 lint、typecheck、build，回報檔案變更、測試結果、API 規格差異及待辦，再等待進入 Phase 2。

## 13. 設計參考

視覺可參考現代深色 SaaS Dashboard、遊戲營運工具與資料密集型管理介面。外部範例只作視覺靈感，不直接複製品牌、資產或版型；實際 UI 應符合上方現有 API、RBAC 與 Demo 限制。
