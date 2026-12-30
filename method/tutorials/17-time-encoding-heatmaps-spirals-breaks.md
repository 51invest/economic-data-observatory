---
slug: 17-time-encoding-heatmaps-spirals-breaks
order: 17
titleZh: 时间编码的陷阱：日历热力图、螺旋图与断点雷达
titleEn: Pitfalls of time encoding: calendar heatmaps, spirals and breakpoint radars
summaryZh: 把时间折叠成网格或螺旋很漂亮，但会隐藏缺失月份、改变间距感；断点检测是线索，不是自动结论。
summaryEn: Folding time into grids or spirals is attractive but can hide missing months and distort spacing; breakpoint detection is a clue, not an automatic conclusion.
updated: 2026-12-30
---

## 中文

线性时间轴最大的优点是间距与真实时间成比例；日历热力图把月份排成 12 列，适合发现季节性，但会打断连续时间的视觉节奏。读地球日历时，要先看每张图的色标范围是否一致，再检查空白格是“缺数据”还是“数值为零”。如果两个月份颜色相近但一个缺失、一个为零，图必须用不同填充或注释区分。

时间螺旋把年份绕成同心环：长序列被压缩到一张便签大小的图里，适合看长期趋势和周期叠加，但容易把“螺旋起点和终点”误认为周期本身。使用螺旋图时，应同时提供线性图或数据表入口，并明确每一圈对应多少年。冠军更替赛与记录追逐图关注排名变化，排名对少数头部经济体敏感，尾部排名的跳动通常不重要。

断点雷达用滚动均值或分段斜率寻找结构性变化，它只是提示“这里可能值得看”，不能自动证明政策、危机或统计口径变化造成了断点。任何断点都需要回到原始序列、对照事件史和来源说明；如果没有外部证据，报告中应写成“疑似断点/待核”，而不是断言。

## English

A linear time axis has one great virtue: spacing is proportional to real time. Calendar heatmaps arrange months in twelve columns, which helps reveal seasonality but interrupts continuous visual rhythm. When reading an earth calendar, first check whether every chart shares the same colour scale, then distinguish blank cells caused by missing data from cells whose value is zero. If two months look similar but one is missing and the other is zero, the chart must distinguish them with pattern or annotation.

A time spiral wraps years into rings: a long series fits on a note-sized chart and reveals trend plus cycle together, but readers may mistake the spiral's start and end for a cycle itself. Always provide a linear chart or data-table entry point, and state how many years each loop covers. Record-chasers and ranking views focus on rank changes; ranks are sensitive to a few leading economies, and movements in the tail usually matter less.

A breakpoint radar uses rolling means or segment slopes to flag structural change. It is a prompt to look closer, not proof that a policy, crisis or definition change caused the break. Every candidate breakpoint should be traced back to the raw series, event history and source notes. Without external evidence, label it “candidate breakpoint / to verify” rather than asserting a cause.