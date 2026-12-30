---
slug: 10-rebuild-observatory-from-scratch
order: 10
titleZh: 复刻教程：从零重建数据观象台（以 29 指标最小示例）
titleEn: Rebuild tutorial: reconstructing an observatory from scratch (29-indicator minimal example)
summaryZh: 从空目录开始，按“来源登记—抓取—清洗—快照—构建—检查”的顺序，可以复刻同一套图表站。
summaryEn: Starting from an empty folder, follow register, fetch, clean, snapshot, build and check to reproduce the same observatory site.
updated: 2026-12-22
---

## 中文

第一步，建立目录。内容仓至少包含 `data/raw/<日期>/` 存放原始 CSV，`data/snapshots/<日期>/indicators.json` 存放快照，`scripts/` 存放抓取脚本，`docs/` 存放登记与说明。把日期写进路径，避免不同批次混在一起。

第二步，登记指标。为每个指标写 id、中英文标题、分组、单位、频率、来源机构、来源链接、许可说明、计算方法和读图边界。先登记再抓取，可以避免“抓到了数据才硬凑说明”。

第三步，抓取原始文件。FRED 公开 CSV 可以用 `https://fred.stlouisfed.org/graph/fredgraph.csv?id=<SERIES>` 获取，不需要密钥。保存响应原文并计算哈希；如果请求失败，脚本应重试并最终报错退出，不要写空文件。

第四步，清洗并生成快照。实现统一函数：解析日期与数值、剔除缺失、按窗口截取、计算同比或利差。对日频数据，保留实际交易日，不补周末；对月频同比，至少保留 12 个月历史再计算。

第五步，本地构建。运行 `npm run sync:content` 把内容仓同步到核心暂存区，再运行 `npm run build:charts` 生成图表站。检查产物中指标页、方法页、搜索索引和数据 JSON 是否齐全，链接是否可访问。

第六步，发布前检查。核对指标数量、每图序列非空、单位与图例一致、来源与许可完整、双语文本无缺失，并运行链接审计与浏览器回归。把抓取日期、检查结果和已知限制写进公开的来源与复核说明。至此，一张可复算、可追溯、可维护的数据观象台才算完成。

## English

Step one: create folders. The content repository needs `data/raw/<date>/` for original CSVs, `data/snapshots/<date>/indicators.json` for processed snapshots, `scripts/` for fetchers and `docs/` for registers and notes. Put dates in paths so batches never mix.

Step two: register indicators before fetching. For each, write id, bilingual title, group, unit, frequency, publisher, source URL, licence note, calculation method and reading limits. Registering first prevents inventing explanations after seeing the data.

Step three: fetch raw files. FRED public CSV is available at `https://fred.stlouisfed.org/graph/fredgraph.csv?id=<SERIES>` without a key. Save the response verbatim and hash it; retry transient failures and exit with an error rather than writing empty files.

Step four: clean and snapshot. Implement shared functions for parsing, dropping missing data, windowing and computing YoY or spreads. For daily data keep actual trading days and do not fill weekends; for monthly YoY keep at least twelve months of history.

Step five: build locally. Run `npm run sync:content` to stage the content repository, then `npm run build:charts` to generate the site. Verify indicator pages, the method page, search index and data JSON exist, and that links resolve.

Step six: pre-publication checks. Confirm indicator counts, non-empty series, unit/legend consistency, complete sources and licences, and bilingual copy. Run link audits and browser regression, then record fetch date, results and limitations in the public source and review notes. A reproducible, traceable observatory is then complete.