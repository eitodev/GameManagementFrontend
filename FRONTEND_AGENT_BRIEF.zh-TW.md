# Game Management Platform：前端 UI/UX Agent 專案簡介

> 用途：提供給負責規劃前端資訊架構、操作流程與 UI/UX 心智圖的 AI Agent。請依照本文所列的「目前已存在功能」設計，不要把尚未實作的功能畫成可用頁面。API 規格以執行中的 `/openapi.json` 為準；後端 API 前綴是 `/api/v1`。

## 1. 專案定位

這是一個供作品集展示的遊戲營運後台 API，使用者是遊戲營運／管理人員。後端已提供登入驗證、角色權限、玩家管理、道具目錄、貨幣定義、玩家背包、玩家貨幣與稽核紀錄。前端是尚待設計及開發的新工作，應以管理操作清楚、安全、可追蹤為目標。

這不是完整遊戲客戶端，也不是遊戲伺服器。玩家的 nickname、level 等遊戲內資料由遊戲系統管理；目前管理後台不提供修改玩家檔案的 API。

## 2. Demo 使用情境與重要限制

- 對外展示採單一共用 Demo Admin 帳號；訪客不是各自獨立帳號，也沒有租戶／訪客資料隔離。
- 所有訪客看見同一套合成玩家及資產資料。訪客操作會彼此可見並可能互相影響。
- Demo 資料由管理者定期重置。UI 應在登入頁或主要版面明確說明「共用 Demo」、「操作會影響其他訪客」及資料重置提示；有破壞性或經濟異動的確認對話框亦應提醒這是共享展示資料。
- Demo Admin 使用受限的 `Demo Operator` 角色。可操作範圍見 RBAC 一節；不可管理 Admin、Role、Permission 或修改 Item／Currency 定義。
- Demo 可以查詢 Audit Log；API 會將 IP 位址及 User-Agent 回傳為 `null`。Audit Log 仍會顯示操作行為、目標資源、時間及可用的變更內容。
- 公開 Demo 憑證是展示用帳密，不代表真實的個人管理員身份。UI 不應讓訪客誤以為自己的操作只影響自己。

## 3. 主要使用者目標

管理員希望能：

1. 快速找到玩家並查看帳號狀態、註冊資訊及遊戲資產。
2. 查看玩家背包、道具持有量、貨幣餘額與異動歷史。
3. 以具備操作理由的流程發放、扣除或調整道具／貨幣，並理解操作後餘額。
4. 停權或解除停權玩家，留下原因。
5. 檢視操作稽核紀錄，以追溯是誰在何時對什麼資源做了什麼操作。
6. 在 RBAC 限制下看見可用功能，對無權限功能收到清楚的拒絕狀態。

## 4. 建議的資訊架構（供心智圖起點）

```mermaid
mindmap
  root((Game Management Demo))
    登入與工作階段
      管理員登入
      權限載入
      Token 到期與重新登入
      Demo 共用資料提示
    營運總覽
      玩家數量與狀態概覽
      最近玩家／異動導覽
      快速搜尋玩家
    玩家管理
      玩家列表
        關鍵字搜尋
        狀態／等級／註冊日期篩選
        分頁與排序
      玩家詳情
        基本資料
        帳號狀態
        背包分頁
        貨幣餘額
        道具交易歷史
        貨幣交易歷史
      停權與解除停權
        原因必填
        二次確認
    資產管理
      道具背包
        查看持有堆疊
        發放道具
        扣除道具
        調整數量
      玩家貨幣
        查看餘額
        發放貨幣
        消耗貨幣
        調整餘額
      操作回執與安全重試
    遊戲目錄（Demo 只讀）
      Item Catalog
      Currency Definition
    稽核
      Audit Log 列表
      操作詳情與篩選
    權限不足／錯誤狀態
      401 登入逾期
      403 無操作權限
      404 資料不存在
      409 衝突／重複操作
      422 欄位驗證失敗
```

此心智圖只是一個產品導覽起點，不要求採用固定側邊欄或固定頁面數量。Agent 可提出不同的導覽模型，但要保持玩家詳情與其資產操作之間的脈絡關係。

## 5. 目前功能與 API 對照

API URL 一律在下列路徑前加 `/api/v1`。除健康檢查與登入外，API 需要 `Authorization: Bearer <access_token>`。所有 ID 為 UUID。

### 5.1 登入與管理員資訊

| 功能 | Method / Path | 說明 |
|---|---|---|
| 登入 | `POST /auth/login` | username/password；回傳 access token。錯誤帳密回 401。 |
| 目前登入者 | `GET /auth/me` | 回傳 id、username、email、合併後的 `permission_codes`。 |
| 健康檢查 | `GET /health` | 服務與 DB 健康狀態，不需登入。 |

Token 預設 30 分鐘到期，無 Refresh Token。設計登入狀態與逾期狀態時，應預期需要重新登入；不要把 Token 放入 URL、畫面、日誌或錯誤提示。

### 5.2 玩家管理

| 功能 | Method / Path | Permission |
|---|---|---|
| 玩家列表 | `GET /players` | `player:read` |
| 玩家詳情 | `GET /players/{player_id}` | `player:read` |
| 建立玩家 | `POST /players` | `player:create` |
| 刪除玩家 | `DELETE /players/{player_id}` | `player:delete` |
| 停權玩家 | `POST /players/{player_id}/ban` | `player:ban` |
| 解除停權 | `POST /players/{player_id}/unban` | `player:unban` |

玩家欄位包含系統 UUID、`player_code`、email（可空）、nickname、level、status（`active`／`suspended`／`banned`）、registered_at、last_login_at、banned_at、ban_reason、banned_by、created_at、updated_at。停權／解除停權需要原因。玩家由遊戲系統建立，後台 UI 不提供新增玩家入口。玩家更新 API `PUT /players/{player_id}` 已刻意停用；不可在 UI 提供修改 nickname、level 或玩家資料的表單。刪除玩家雖存在 API，但 Demo 角色沒有 `player:delete`，一般訪客會收到 403；前端也不應提供刪除玩家入口。

玩家列表查詢參數：

- `page`：從 1 開始；`page_size` 預設 20，最大 100。
- `keyword`：關鍵字搜尋（玩家識別碼、nickname、email）。
- `status`、`level`、`player_id`。
- `registered_after`、`registered_before`：含時區的日期時間。
- `sort_by`：`created_at`、`updated_at`、`level`；`sort_order`：`asc`、`desc`。
- 分頁回應：`items`、`page`、`page_size`、`total`、`pages`。

### 5.3 玩家背包與道具異動

| 功能 | Method / Path | Permission |
|---|---|---|
| 背包列表 | `GET /players/{player_id}/inventory` | `inventory:read` |
| 特定道具持有狀況 | `GET /players/{player_id}/inventory/items/{item_id}` | `inventory:read` |
| 背包交易歷史 | `GET /players/{player_id}/inventory/history` | `inventory:read` |
| 發放道具 | `POST /players/{player_id}/inventory/items/{item_id}/grant` | `inventory:grant` |
| 扣除道具 | `POST /players/{player_id}/inventory/items/{item_id}/remove` | `inventory:remove` |
| 調整道具數量 | `POST /players/{player_id}/inventory/items/{item_id}/adjust` | `inventory:adjust` |

每個 `PlayerInventory` row 代表一個堆疊；同一道具可有多個堆疊。Item Catalog 定義 `is_stackable` 與 `max_stack`（預設 9999；不可堆疊時為 1）。詳情應顯示堆疊及合計數量，避免把單一 row 誤解為整個道具總量。

異動 Request 必須包含由前端在使用者確認操作時產生的 UUID `operation_id`、數量（或數量差額）及非空 `reason`（最多 500 字）。Grant/remove 數量範圍 1–10000；adjust 差額不可為 0，絕對值最大 10000。回應含 `operation_id`、交易類型、異動量、`balance_before`、`balance_after`、reason、operator、request_id、時間。

### 5.4 玩家貨幣與交易

| 功能 | Method / Path | Permission |
|---|---|---|
| 玩家所有貨幣餘額 | `GET /players/{player_id}/currencies` | `player_currency:read` |
| 指定貨幣餘額 | `GET /players/{player_id}/currencies/{currency_id}` | `player_currency:read` |
| 貨幣交易歷史 | `GET /players/{player_id}/currency-transactions` | `currency_transaction:read` |
| 發放貨幣 | `POST /players/{player_id}/currencies/{currency_id}/grant` | `player_currency:grant` |
| 消耗貨幣 | `POST /players/{player_id}/currencies/{currency_id}/consume` | `player_currency:consume` |
| 調整餘額 | `POST /players/{player_id}/currencies/{currency_id}/adjust` | `player_currency:adjust` |

貨幣使用整數餘額；consume 不可使餘額成為負數。異動同樣要求前端建立 `operation_id` 並提供非空原因，回應包含前後餘額及交易資訊。貨幣與道具歷史 API 支援分頁、資產 ID／交易類型及日期區間篩選。

### 5.5 Item / Currency Catalog

| Catalog | API | Demo 權限 |
|---|---|---|
| 道具定義 | `GET /items`、`GET /items/{item_id}` | 可查詢：`item:read`；新增／修改／刪除不可用 |
| 貨幣定義 | `GET /currencies`、`GET /currencies/{currency_id}` | 可查詢：`currency:read`；新增／修改／刪除不可用 |

Catalog 是遊戲基礎共用定義；Player Inventory 與 Player Currency 才是玩家持有資產。列表目前回傳完整陣列，無分頁。Demo 會放入合成 Healing Potion、Event Token、Phoenix Feather、Demo Gold、Demo Crystal 等資料。

### 5.6 Audit Log

| 功能 | Method / Path | Permission |
|---|---|---|
| 稽核列表 | `GET /audit-logs` | `audit_log:read` |
| 稽核詳情 | `GET /audit-logs/{log_id}` | `audit_log:read` |

列表支援分頁，以及 actor_id、action、resource_type、resource_id、status、created_after、created_before 篩選，預設新到舊。稽核紀錄為 append-only，沒有更新／刪除 API。Demo 回應的 `ip_address`、`user_agent` 為 null。異動 reason 與 old/new values 可協助管理員追溯操作。

### 5.7 其他後端功能（Demo 不提供操作權限）

後端另有 Admin Users、Roles、Permissions、Documents 等 API，但 Demo Operator 不具備管理管理員、角色、權限的權限。Documents 是早期基礎 CRUD，不是遊戲營運核心功能。不要因為 API 存在就把這些設計為 Demo 使用者可操作的功能。

## 6. Demo Operator 權限清單

Demo Operator 擁有以下 15 個 Permission：

- `player:read`、`player:ban`、`player:unban`
- `item:read`、`currency:read`
- `inventory:read`、`inventory:grant`、`inventory:remove`、`inventory:adjust`
- `player_currency:read`、`player_currency:grant`、`player_currency:consume`、`player_currency:adjust`
- `currency_transaction:read`、`audit_log:read`

下列功能不授權：玩家建立／刪除、管理員管理、角色／Permission 管理、Catalog 寫入、文件 CRUD、Super Admin。前端可用 `/auth/me` 的 `permission_codes` 隱藏或停用不適用的入口，但伺服器才是權限判定的最終來源。若 API 回 403，保留登入狀態並清楚說明無權限。

## 7. 關鍵操作流程與 UX 要求

### 玩家資產異動

1. 從玩家列表進入玩家詳情，確認玩家身份與狀態。
2. 選擇道具或貨幣及 grant／remove／adjust（貨幣為 grant／consume／adjust）。
3. 輸入正確單位的數量或差額，並填寫原因。
4. 在確認畫面顯示玩家、資產、操作類型、操作量、原因；在 Demo 情境提醒資料共用。
5. 點確認時產生 `operation_id`，將該 ID 與完整 request body 暫存為待完成操作。
6. 成功時展示交易回執與異動前後餘額／數量，更新頁面資料。
7. 若逾時或斷線、結果不明，保留原 `operation_id` 和原 Request Body，以相同資料重送；不可自動換新 ID。重複相同請求由 API 回傳既有交易而不重複異動；同 ID 配不同內容可能回 409。

Reason 必須清楚呈現於確認畫面及歷史紀錄。不可只用顏色表示 grant／扣除，需同時使用文字、符號或標籤；扣除和負向調整要突出其影響與確認步驟。

### Ban / Unban

使用明確的玩家狀態標籤和理由欄位。對已停權玩家不顯示可再次停權的正常操作；對未停權玩家不顯示解除停權操作。即使 UI 有隱藏按鈕，仍需將 API 的 409／403 作為可能狀態處理。

## 8. 例外、載入與空資料狀態

| HTTP | 前端建議 |
|---|---|
| 401 | Token 缺漏、無效或到期；清除工作階段並導回登入。 |
| 403 | 權限不足；保留登入狀態，顯示操作不允許。 |
| 404 | 玩家／資產不存在或已刪除；提供返回列表的方式。 |
| 409 | 重複／衝突操作或狀態不符；保留可修正欄位，勿自動建立新 operation_id 重送。 |
| 422 | 欄位驗證失敗；對應表單欄位顯示訊息，不清除其他輸入。 |
| 400 | 業務規則或篩選條件錯誤；顯示可理解的原因。 |
| 500 | 顯示一般伺服器錯誤及 `X-Request-ID`，不展示內部錯誤或機密。 |
| 網路錯誤 | 區分一般查詢重試和資產異動的安全重送；異動保留原 payload 與 operation_id。 |

列表需涵蓋 skeleton/loading、空結果、無搜尋結果、載入失敗與重試狀態。使用者清除篩選後應能容易回到全體玩家。

## 9. 視覺與內容設計方向

- 整體像成熟的 B2B 遊戲營運後台，而非玩家向遊戲商店或行銷首頁。
- 優先呈現高資訊密度表格、明確狀態標籤、可掃讀的數字與交易前後差額；同時保留足夠留白、易讀字級與鍵盤操作能力。
- 用中性底色承載大量資料，將停權、扣除、負向調整等高風險狀態以一致的語意色與文字標示。
- UUID 適合做複製／詳情資訊，不適合作為列表主要識別內容；優先顯示 player_code、nickname、狀態與註冊日期。
- 不假設有 dashboard 統計 API。若設計總覽卡片，需標註需要由前端呼叫列表 API 聚合或未來新增 API，不應假裝已有專用分析 endpoint。
- Demo 的共享提示、重置提示與操作理由要放在使用者會看見的流程中，不要只藏在文件或頁尾。

## 10. 技術與整合邊界

- 前端只透過 REST API 與服務互動；不可直接連 PostgreSQL。
- 開發時可將 Vite `/api` proxy 指向 API。展示部署建議同源 HTTPS 網域，由反向代理處理 `/api/`。
- 目前 Demo Compose 的 API 位址為 `http://127.0.0.1:8001`，Swagger 為 `/docs`；這是本機位址，並非已發布的公網網站。
- API 回傳 `X-Request-ID`，前端可在支援回報時呈現此 ID；不可回傳 token 或密碼。
- API 查詢契約可能持續演進；交付心智圖時請區分「現有功能」和「建議新增／未來功能」，後者不得描述為已可操作。

## 11. 建議交付給專案負責人的設計成果

請產出：

1. 產品功能心智圖：涵蓋登入、玩家、背包、貨幣、Catalog 只讀、Audit Log、權限拒絕與錯誤狀態。
2. 主要導覽結構與頁面／抽屜／Modal 關係。
3. 玩家列表到玩家詳情的核心任務流程。
4. Grant／remove／adjust 及 ban／unban 的確認與回饋流程。
5. Demo 共用資料、操作互相可見、定期重置及操作人身份共用的風險提示位置。
6. 依據 API 權限的功能可見性規則，以及 401／403／404／409／422／500 狀態設計。
7. 明確列出心智圖中哪些節點對應現有 API，哪些屬於未來建議。

不要將租戶隔離、獨立訪客帳號、玩家檔案編輯、玩家交易／付費、商店、活動、任務、公告、AI Agent 或分析報表描述成目前已實作的功能。
