---
slug: 15-data-cards-and-svg
order: 15
titleZh: 数据卡与可下载 SVG：把一张图变成可分享的卡片
titleEn: Data cards and downloadable SVG: turning a chart into a shareable card
summaryZh: 数据卡把指标压缩成 4:5 竖版 SVG：标题、最新值、五大经济体对比、年份与来源都必须在一屏内可读。
summaryEn: A data card compresses an indicator into a 4:5 portrait SVG: title, latest value, five-economy comparison, year and source must all read on one screen.
updated: 2026-12-30
---

## 中文

数据卡的设计目标是“离线可读、无损缩放、来源不丢”。每张卡固定包含：中文或英文标题、最新可得值及单位、五个经济体（世界、中国、印度、美国、欧盟）的同期对比横条、各系列对应的年份、数据来源与口径提示。因为不同国家发布滞后不同，卡片显式标出每个系列自己的年份，不把不同年份拼成“严格同期排名”。

实现上优先使用内联 SVG 而不是位图：文字保持可选、可选择、可被屏幕阅读器读取，色弱用户也能依靠数值标签区分长短。生成时统一画布 1080×1350，使用有限的色板（背景、主色、强调色、辅助色），避免渐变过多导致打印或暗色模式失真。每张卡要提供可下载的 `.svg` 文件和指向指标详情页的链接，让读者能从图片回到完整数据表。

发布前检查三件事：文字是否溢出画布、长标题是否被截断、单位与年份是否与主站指标页一致。最新值缺失或有效样本不足五个经济体时，卡片应明确显示“数据不足”，而不是用 0 或旧值补齐。数据卡与图室共用同一套颜色语义和来源标注，读者在不同页面看到的是同一份事实。

## English

A data card aims to be readable offline, scale losslessly and keep provenance attached. Each card carries a Chinese or English title, the latest available value and unit, a horizontal comparison of five economies (World, China, India, United States, European Union), the year attached to each series, and a source and definition note. Because publication lags differ, the card prints each series' own year instead of pretending to build a strict same-year ranking.

Implementation favours inline SVG over bitmaps: text stays selectable and readable by screen readers, while value labels let colour-blind readers compare bar lengths. The canvas is consistently 1080×1350 with a small palette (background, primary, accent, secondary) so cards do not break in print or dark themes. Each card offers a downloadable `.svg` file and a link back to the indicator page so readers can return to the full data table.

Check three things before release: text overflow, long-title truncation, and whether units and years match the main indicator page. When the latest value is missing or fewer than five economies have data, show “data unavailable” rather than filling with zero or stale values. Data cards and visual rooms share the same colour semantics and source labels so readers see one set of facts across pages.