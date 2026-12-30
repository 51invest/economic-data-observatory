---
slug: 20-release-audit-1512-indicators
order: 20
titleZh: 发布前审计：1512 项指标的交叉校验与上线清单
titleEn: Pre-release audit: cross-checking 1,512 indicators and the launch checklist
summaryZh: 数据量越大，越要把审计做成清单：台账、构建、页面断言、Terminal 同步和线上抽查逐项通过再发布。
summaryEn: As data grows, auditing must become a checklist: ledger, build, page assertions, Terminal sync and live spot checks all pass before release.
updated: 2026-12-30
---

## 中文

以 1,512 项指标发布为例，发布前至少跑五层检查。第一层是来源台账：`audit:sources` 输出指标数、cleared 来源数、错误与警告；任何未登记来源或许可缺失都要在提交前修复。第二层是快照一致性：合并后的指标数等于各快照之和减去重复 id，每个指标都有中英文标题、单位、频率、方法与限制字段，原始文件哈希可重算。

第三层是站点构建：`npm run check` 通过，`npm run build:charts` 退出码为 0，并核对生成的 HTML 页面数、指标目录数和图室页面数；中英文页面都要存在。第四层是自动测试：`test:new-sites` 断言页面中的指标总数、卡片数量与数据文件一致；Terminal 的 `smoke.mjs` 验证 1,512 项数据渲染、筛选、详情弹层和图室路由均无报错。

第五层是 Terminal 首屏与分片：启动只加载 `catalog.json`，按需加载 `series/*.json` 分片；在本地和线上分别测量首屏可交互时间，并检查 Network 面板没有一次性下载完整 `macro.json`。上线后抽查 `charts.51invest.com/rooms/`、一个图室详情页和 `terminal.51invest.com` 的数据条数，确认 Pages 部署完成且缓存版本已更新。把每一步的命令、时间与结果写入执行报告，未完成项留在清单中。

## English

For a 1,512-indicator release, run at least five layers of checks. Layer one is the source ledger: `audit:sources` reports indicator count, cleared sources, errors and warnings; fix any unregistered source or missing licence before committing. Layer two is snapshot consistency: merged indicator count equals the sum of snapshots minus duplicate IDs, and every indicator has bilingual titles, units, frequency, method and limits fields, with raw hashes reproducible.

Layer three is the site build: `npm run check` passes, `npm run build:charts` exits 0, and the generated HTML page count, indicator directory count and room page count are verified in both Chinese and English. Layer four is automated testing: `test:new-sites` asserts that page totals and card counts match the data files; Terminal's `smoke.mjs` verifies that 1,512 indicators render, filters and detail modals work, and room routes produce no errors.

Layer five is Terminal first screen and sharding: boot loads only `catalog.json` and fetches `series/*.json` shards on demand; measure time-to-interactive locally and live, and check the Network panel does not download the full `macro.json` on load. After deployment, spot-check `charts.51invest.com/rooms/`, one room detail page and the data count on `terminal.51invest.com`, confirming Pages deployment finished and asset versions updated. Record each command, time and result in the execution report, and leave unfinished items on the checklist.