---
slug: 19-raw-api-to-snapshot-provenance
order: 19
titleZh: 从原始 API 到可复现快照：抓取、哈希与许可台账
titleEn: From raw APIs to reproducible snapshots: fetching, hashing and licence ledgers
summaryZh: 每个指标都要能回答三个问题：来自哪个接口或文件、原始文件哈希是什么、许可是否允许展示与再分发。
summaryEn: Every indicator must answer three questions: which API or file it came from, what the raw file's hash is, and whether the licence allows display and redistribution.
updated: 2026-12-30
---

## 中文

可复现的数据管线分四步。第一步是抓取与留档：每个来源对应一个脚本或一组参数，原始 JSON/CSV 保存到 `data/raw/<snapshot>/`，不改内容、不手改数字。第二步是规范化快照：把不同来源的响应转换成统一的 `indicators.json` 结构，保留原单位、频率、序列键和来源 ID；多条序列（世界、中国、美国等）按原返回顺序写入。

第三步是哈希与台账：为每个原始文件计算 SHA-256，写入快照和 `registry.json`；台账同时记录 publisher、dataset、来源链接、许可名称与链接、条款日期、署名要求、商业使用与再分发边界。第四步是审计：`audit:sources` 逐项检查每个指标都能在台账中查到来源与许可，检查原始文件哈希是否匹配，以及是否存在未登记的来源。

抓取失败时要显式记录原因，不能用旧快照悄悄补齐，也不能把需要登录或禁止再分发的内容混入公开仓。快照更新后要保留旧快照，按 id 合并时给每个指标标注所属快照日期；这样读者才能区分“新抓取的值”和“历史保留的值”。

## English

A reproducible data pipeline has four steps. First, fetch and archive: every source has a script or parameter set, and raw JSON/CSV files are stored under `data/raw/<snapshot>/` without editing content or numbers by hand. Second, normalise into a snapshot: translate each response into the common `indicators.json` shape, preserving original unit, frequency, series keys and source ID; multi-series indicators (World, China, United States and so on) keep their original order.

Third, hash and ledger: compute SHA-256 for every raw file and write it into the snapshot and `registry.json`; the ledger records publisher, dataset, source link, licence name and link, terms date, attribution, commercial-use and redistribution boundaries. Fourth, audit: `audit:sources` verifies that every indicator maps to a registered source and licence, checks raw-file hashes, and flags any unregistered source.

When a fetch fails, record the reason explicitly. Do not quietly backfill from an older snapshot, and never place content that requires login or forbids redistribution into the public repository. Keep old snapshots when new ones arrive, and tag each merged indicator with its snapshot date so readers can distinguish newly fetched values from historically retained ones.