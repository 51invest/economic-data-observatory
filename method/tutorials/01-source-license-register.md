---
slug: 01-source-license-register
order: 1
titleZh: 数据来源与许可登记：先把出处写清楚
titleEn: Source and licence registers: write provenance first
summaryZh: 每一个图表指标都应能回答“来自哪里、何时抓取、许可如何、谁负责更新”，否则再漂亮的曲线也不能发布。
summaryEn: Every chart indicator must answer where it came from, when it was fetched, under what licence, and who maintains it — or it should not ship.
updated: 2026-12-22
---

## 中文

图表站的第一条规矩是来源可追溯。指标登记表至少包含：指标 id、中英文标题、数据频率、原始发布机构、二级聚合源（如 FRED）、来源链接、抓取日期、许可摘要、更新频率和负责人。缺任何一项，就不应进入快照。

许可登记要区分“原始发布机构”与“转载/聚合平台”。例如 FRED 上的美国国债收益率原始来自美联储 H.15，BIS 数据原始来自各国央行与统计机构；引用时要同时写明两层来源，不能把“FRED 提供”当作唯一出处。非商业免费展示是我们的使用边界，因此每条指标都要明确是否允许再分发、是否允许商业使用。

抓取日期是版本的一部分。宏观数据会修订，网页接口也会改口径；同一条曲线在不同日期抓取可能不同。我们把抓取日写入快照目录名和 `retrievedAt` 字段，并在方法页展示更新说明。复刻时请固定快照，不要用“最新值”覆盖历史版本。

最后，登记表不是形式主义。它是发布前检查的输入：脚本据此检查 id 是否唯一、链接是否可访问、许可字段是否为空、单位是否与数据列一致。来源写不清楚的指标，宁可不上，也不要用一条看起来很像真的合成曲线替代。 本仓把登记表同时保存为机器可读的 `data-sources/registry.json`（1,580 条，字段包括来源、频率、单位、许可与展示边界），发布前检查脚本可直接读取；2026-12-29 已覆盖全部 1,580 项指标的中英文许可字段（含新增 11 项世界银行 WDI 主题指标）。

## English

The first rule of the observatory is traceable provenance. Each indicator register entry needs an id, bilingual title, frequency, original publisher, secondary aggregator (such as FRED), source URL, fetch date, licence summary, update cadence and owner. If any field is missing, the indicator does not enter the snapshot.

Licence notes must separate the original publisher from the aggregator. FRED hosts US Treasury yields originally published in the Federal Reserve H.15 release; BIS series originate with national central banks and statistical agencies. Cite both layers rather than treating the aggregator as the sole source. Our display is non-commercial and free, so every indicator states whether redistribution and commercial use are allowed.

The fetch date is part of the version. Macro data get revised and web endpoints change definitions; the same curve fetched on different dates may differ. We encode the snapshot date in the folder name and the `retrievedAt` field, then show the update note on the method page. When reproducing, pin the snapshot instead of overwriting history with the latest value.

Finally, the register is an input to pre-publication checks. Scripts verify unique ids, reachable links, non-empty licence fields and units that match the data columns. If provenance cannot be stated clearly, leave the indicator out rather than replacing it with a plausible-looking synthetic curve. The register is also stored in machine-readable form at `data-sources/registry.json` (1,580 entries with source, frequency, unit, licence and display boundary fields) so pre-publication checks can read it directly; all 1,580 indicators now have bilingual licence fields as of 2026-12-30.