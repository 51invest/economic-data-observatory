---
slug: 02-snapshots-and-raw-csv
order: 2
titleZh: 快照与原始 CSV：怎么保证可复算
titleEn: Snapshots and raw CSVs: making results reproducible
summaryZh: 把“抓取结果”与“加工结果”分开存放，保留原始 CSV 与哈希，任何人才能用一行命令复算同一张图。
summaryEn: Store fetched inputs separately from processed outputs, keep raw CSVs and hashes, and anyone can recompute the same chart with one command.
updated: 2026-12-22
---

## 中文

一个可靠的图表管线分三层：原始层、快照层、展示层。原始层保存从 FRED、BIS、交易所接口拿到的原始 CSV 或 JSON，不修改字段名、不删空行；快照层保存清洗后的指标 JSON，包含单位、频率、序列点和元数据；展示层只读快照，不直接联网。

原始文件要记录来源 URL、抓取时间和内容哈希（SHA-256）。哈希的作用不是加密，而是让你在半年后能确认“这份 CSV 还是当初那一份”。如果上游修订了历史值，新快照应当生成新日期目录，而不是悄悄改旧目录，这样博客、文章和图表引用才能对应到确定的版本。

清洗规则必须显式写出：缺失值是删除、补零还是插值；日频数据遇到周末和节假日如何处理；月频同比需要至少 12 个月历史；窗口统一截取最近 5 年还是 10 年。规则写在指标登记的 `methodZh`/`methodEn` 中，并在脚本里用同一个函数实现，避免“说明写一套、代码做一套”。

复算时先运行抓取脚本生成原始层，再运行加工脚本生成快照，最后运行站点构建。任何一步失败都要让构建失败，而不是用上一版结果静默兜底。这样发布出去的图，才能说清楚它是可复算的。

## English

A trustworthy chart pipeline has three layers: raw, snapshot and presentation. The raw layer stores CSV or JSON exactly as received from FRED, BIS or an exchange endpoint, without renaming fields or dropping blank rows. The snapshot layer holds cleaned indicator JSON with units, frequency, points and metadata. The presentation layer reads only snapshots and never fetches live data.

Every raw file records its source URL, fetch time and content hash (SHA-256). The hash is not encryption; it lets you confirm months later that a CSV is still the same file. If an upstream revision changes history, write a new dated snapshot directory instead of silently editing the old one, so articles and charts keep pointing at a fixed version.

Cleaning rules must be explicit: are missing values dropped, zero-filled or interpolated; how are weekends and holidays handled for daily series; does year-over-year require twelve months of history; is the window five or ten years. State these rules in `methodZh`/`methodEn`, implement them with shared functions, and avoid a mismatch between prose and code.

To reproduce, fetch raw inputs, build snapshots, then build the site. Any failed step must fail the build rather than silently falling back to a previous artefact. Only then can a published chart honestly be called reproducible.