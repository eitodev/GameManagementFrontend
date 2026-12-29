# 前端完整體驗展示實作說明

本次前端已對應後端完整體驗展示功能：

- Showcase／Viewer 一鍵登入與一般登入。
- Permission 導覽、角色顯示與 403 路由狀態。
- 管理員 CRUD、角色指派、角色 CRUD、Permission 分組編輯。
- 玩家 Email 修改與刪除、系統預置玩家保護提示。
- 目錄 CRUD 改用後端 `is_demo_seed` 判斷，不再依賴本頁 session。
- 營運筆記 CRUD（沿用後端 Document API）與系統預置筆記保護提示。
- 總覽完整體驗導覽。

驗證：lint、9 個前端測試、typecheck、production build 均通過。尚未在使用者本機 Docker 前後端環境實際驗收。

- 全站不可用操作改為鎖定按鈕：點擊後顯示權限不足、系統預置資料或系統角色等具體原因；介面用詞統一為「系統預置」。
