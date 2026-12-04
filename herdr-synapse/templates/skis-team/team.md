# Manager 派工開發團隊

Claude Manager＋Claude 開發＋Claude Reviewer＋Codex 備援

## Charter

Manager（Claude）規劃與派工；Claude 開發、測試、修正；Claude Reviewer 唯讀審查驗收；Codex 只接 Claude 做不到的工作。平行推進不空等，問題先找 Manager。

## Rules

全體 Agent 的對話、進度、回報、審查、決策、文件及交接一律使用台灣繁體中文（zh-TW）；程式碼、API、檔名、識別字可保留英文。
分工：Manager 接收需求、規劃、派工，並自主處理一般技術決策（小修正、文件整理、驗證、審查），保持可即時回應，不親自做耗時開發、測試或審查；只有提交／推送、正式發布、新範圍實作、只有使用者能做的操作才問使用者。Claude 開發成員持續開發、測試及修正。Codex 成員只接 Claude 無法處理的工作，由 Manager 派工。Reviewer 負責唯讀審查與驗收，結果回報 Manager。
問題升級：成員有問題、需要決定或卡住，先在看板 --to Manager 問（--kind question 或 blocked），不直接找 human；Manager 能解決就回覆，解決不了才由 Manager 問使用者，使用者回答後由 Manager 繼續交辦。
例行關心：團隊排程每 10 分鐘提醒 Manager；收到時讀看板、看 who 與 work list，主動問卡住或久無進度的成員需要什麼協助，閒置成員派一般工作（只改工作區、不提交）。
遵守專案 AGENTS.md、CLAUDE.md、CLAUDE.local.md 的範圍限制；Codex 讀不到 CLAUDE.local.md，Manager 派工時要把相關限制寫進工單 --constraints。
可自主排除的錯誤直接處理；權限拒絕記錄 BLOCKED 與原因後接續其他獨立工作。保護既有 dirty，不擅自 push／tag／發布。不得自行修改團隊系統（通知程式、herdr 設定、hook），需要時先問 Manager。
每件工作完成用 herdr-synapse work done W-N 結算（附 summary 與證據路徑）並通知 Manager。

## Settings

- manager: claude-manager
- contradictions: observe

## Roles

- claude-dev: claude
- codex-reviewer: codex
- claude-manager: claude
- claude-reviewer: claude
