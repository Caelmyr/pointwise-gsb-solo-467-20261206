# Cushion Run 证据包索引（由 scripts/build-evidence.mjs 生成）

生成时间：2026-12-05T22:55:28.484Z

## 原件（旧终照与逐触原账，保留不改）
- `original/copper/end-ticket.png` / `contacts.csv` / `run.json` / `trajectory.json`
- `original/slate/end-ticket.png` / `contacts.csv` / `run.json` / `trajectory.json`
- 两张旧终照像素与 PNG 字节均相同：sha256 f6f4e6687859e3580c99bb0cbfda958b0f7f2ec6109187b79fff534f912dae4e
- `original/photo-vs-ledger.json` — 终照提供什么、缺少什么
- `original/ash/corner-check.json` + `original/ash/save-resume-proof-*`
- `original/ivory/` 为两拍零触原码存档

## 发球交接单
- `handover/handover-sheet.json` — 两条下发合规路 + 全部试跑台账 + 穷举搜索
- `handover/routes-comparison.json` / `route-search.json`
- `handover/hs-rush-n-halfbeat.save.json` + `halfbeat-resume-proof.json`
- `handover/adoption-speed.receipt.json` / `adoption-cushion.receipt.json`（密封采纳回执样张）
- `handover/immutability-check.json` / `shift-conclusion.json`

## 远导槽接台
- `groove/copper-witness.json` — 从 Copper 完跑原档读出的唯一上游见证
- `groove/card-high-read.json`（放行）/ `card-low-read.json`（退回）/ `card-mid-unread.json`（等读）
- `groove/clearance-high.svg` / `clearance-low.svg` / `clearance-unread.svg`
- `groove/groove-analysis.json` / `groove/shift-takeover-certificate.json`（接班证）

## 校验
- `MANIFEST.json` 列出全部文件字节数与 sha256（MANIFEST 自身除外）。
- 复跑：`node scripts/build-evidence.mjs`；测试：`node --test`。
