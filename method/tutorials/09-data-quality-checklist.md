---
slug: 09-data-quality-checklist
order: 9
titleZh: 数据质量检查清单：发布前最后一道闸门
titleEn: Data quality checklist: the last gate before publication
summaryZh: 重复日期、异常跳变、单位错误、断点和修订是五类高频事故；用脚本检查，再人工抽看。
summaryEn: Duplicate dates, extreme jumps, unit errors, breaks and revisions are five frequent failures; automate checks, then inspect samples.
updated: 2026-12-22
---

## 中文

发布前至少检查八项。第一，日期：是否严格递增、有无重复、时间格式是否统一为 YYYY-MM-DD。第二，缺失：空值比例是否异常，末值是否过旧，最新交易日与抓取日期差距是否合理。第三，单位：脚本检查元数据单位与序列量级是否匹配，例如百分比序列不应出现 30000 这种量级。

第四，异常跳变：计算相邻点变化率，超过阈值（如日频 ±30%、月频 ±50%）的点要列出人工确认，区分真实事件与数据错误。第五，断点与口径变化：指数重新定基、分类改版、交易所更换数据源都会造成水平跳变，需要脚注说明。第六，修订：宏观数据会被回溯修订，保留快照日期并在方法页说明。

第七，序列一致性：同一指标的多条序列（价格、成交量、MA）日期轴必须对齐，缺失值用显式 `null` 而非 0。第八，展示检查：单位、图例、脚注、来源链接、双语文本和替代文本是否齐全。任何一项出现错误，应阻止构建而不是带着疑问上线。

自动化脚本应输出结构化报告，记录检查时间、指标数量、失败条目与警告条目。警告可以带说明发布，失败必须修复。这样每次更新都有可追溯的质量记录。

## English

Eight checks belong before publication. First, dates: strictly increasing, no duplicates, unified as YYYY-MM-DD. Second, missing values: abnormal gaps, stale last observations, and whether the latest trading day is plausibly close to the fetch date. Third, units: script checks that metadata units match series magnitude, so a percentage series never contains a value like 30000.

Fourth, extreme jumps: compute adjacent percentage changes and list points beyond thresholds (for example ±30% daily or ±50% monthly) for review, separating real events from data errors. Fifth, breaks and definition changes: rebasing, reclassification or a changed provider can shift levels and needs a footnote. Sixth, revisions: macro series get revised; keep snapshot dates and explain them.

Seventh, series consistency: price, volume and moving-average series in one indicator must share the same date axis, with missing values as explicit `null`, not zero. Eighth, presentation: units, legend, footnotes, source links, bilingual copy and alt text all present. Any failed check blocks the build rather than shipping uncertainty.

Automated checks should write a structured report with timestamp, indicator count, failures and warnings. Warnings may ship with a note; failures must be fixed. Every update then leaves a traceable quality record.