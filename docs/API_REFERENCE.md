# API参考文档

## 概述


    ## 宏观错误定价套利引擎

    ### 核心工作区
    - 💰 **定价研究**: CAPM / Fama-French 三因子 / DCF 估值 / Gap Analysis / 同行对比
    - 🛰️ **上帝视角 (GodEye)**: 宏观因子引擎 · 证据质量 · 政策雷达 · 结构性衰败 · 跨市场总览
    - 📂 **研究工作台**: 研究任务持久化 · 状态流转 · 深链重开 · 剧本联动
    - 🧪 **定价实验台 (Quant Lab)**: 估值历史 · 因子表达式 · 内部任务/告警 · 数据质量诊断

    ### 私有系统支撑能力
    - 📊 **内部跨市场复盘**: 模板推荐 · 组合验证 · 执行诊断
    - 🔗 **另类数据**: 供应链 · 治理 · 人事 · 政策源 · 实体统一
    - 🔌 **共享运行时支撑**: 行情诊断、历史快照兼容与本地回归脚本
    - ⚡ **高性能后端**: 异步处理、缓存、诊断与健康检查

    ### API版本
    - **当前版本**: v4.2.0
    - **API版本**: v1
    - **最后更新**: 2026-04-22

    ### 认证
    研究与只读分析接口默认允许开发态匿名访问；认证、基础设施和管理类接口支持
    Bearer JWT、Refresh Token 与 X-API-Key。生产环境必须配置 `AUTH_SECRET`，
    CORS 仅放行显式配置的 `FRONTEND_URL` / `CORS_ORIGINS`。

    ### 限制
    - 请求频率: 100次/分钟
    - 数据范围: 最多5年历史数据
    - 并发实验: 最多10个


**版本**: 4.2.0

## 基础信息

- **基础URL**: `http://localhost:8100`
- **认证方式**: 开发态研究/只读接口可匿名访问；认证、基础设施和管理类接口支持 Bearer JWT / Refresh Token / X-API-Key，生产环境必须配置 `AUTH_SECRET`
- **数据格式**: JSON
- **字符编码**: UTF-8

## API端点

> 本文档只生成 `super-pricing-system` 的私有系统边界。公开研究仓主能力
> （`/backtest/*`、`/realtime/*`、`/industry/*`、`/trade/*` 等）在本仓
> 仅作为历史快照、系统流重开和本地验证的内部支撑路由保留，不进入
> OpenAPI/Postman 主文档。

### Asset Pricing Research

#### POST /pricing/factor-model

**Factor Model Analysis**

因子模型分析（CAPM + Fama-French 三因子）

返回 Alpha、Beta、因子暴露度、R² 等指标

**请求体: **

参考模型: `PricingRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /pricing/valuation

**Valuation Analysis**

内在价值估值分析（DCF + 可比估值法）

返回 DCF 估值、可比估值、公允价值区间

**请求体: **

参考模型: `ValuationRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /pricing/valuation-sensitivity

**Valuation Sensitivity Analysis**

DCF 敏感性分析

允许覆盖折现率、增长率、终值增长率和估值权重，返回新的估值结果与敏感性矩阵。

**请求体: **

参考模型: `ValuationSensitivityRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /pricing/gap-analysis

**Gap Analysis**

定价差异分析（核心端点）

整合因子模型和估值模型，分析市价 vs 内在价值的偏差及驱动因素

**请求体: **

参考模型: `PricingRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /pricing/screener

**Pricing Screener**

定价候选池筛选

对一组标的运行定价差异分析，并按机会分排序返回。

**参数:**

- `capture_rankings` （可选）: 保存筛选排名供研究工作台使用

**请求体: **

参考模型: `PricingScreenerRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /pricing/symbol-suggestions

**Pricing Symbol Suggestions**

股票代码/公司名搜索建议

**请求参数: **

- `q` （可选）: 无描述
- `limit` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /pricing/gap-history

**Pricing Gap History**

历史偏差时间序列，用于观察均值回归和情绪演化。

**请求参数: **

- `symbol` （必需）: 无描述
- `period` （可选）: 无描述
- `points` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /pricing/peers

**Pricing Peer Comparison**

同行估值对比，优先从扩展研究股票池中选择更接近的同行。

**请求参数: **

- `symbol` （必需）: 无描述
- `limit` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /pricing/benchmark-factors

**Get Benchmark Factors**

获取当前市场因子数据快照

返回最新的 Fama-French 三因子和市场指标

**响应: **

- **200**: Successful Response

---

### Alternative Data

#### GET /alt-data/snapshot

**另类数据作战快照**

**请求参数: **

- `refresh` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/signals

**另类数据统一信号**

**请求参数: **

- `category` （可选）: 无描述
- `timeframe` （可选）: 无描述
- `refresh` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/providers

**另类数据提供器状态**

**响应: **

- **200**: Successful Response

---

#### GET /alt-data/status

**另类数据治理状态**

**响应: **

- **200**: Successful Response

---

#### POST /alt-data/refresh

**手动刷新另类数据**

**请求参数: **

- `provider` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/history

**另类数据历史记录**

**请求参数: **

- `category` （可选）: 无描述
- `timeframe` （可选）: 无描述
- `limit` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/diagnostics/signals

**另类数据信号命中率与衰减诊断**

**请求参数: **

- `category` （可选）: 无描述
- `timeframe` （可选）: 无描述
- `limit` （可选）: 无描述
- `half_life_days` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/health

**另类数据组件健康清单**

Return the structured per-component verdict manifest at runtime.

This is the machine-readable mirror of the per-component verdict table
in ``docs/alt_data_audit.md`` § 2, overlaid with the actual
``last_refresh_at`` mtime of each provider's snapshot file. Consumers
can use this to answer *"which alt-data components are currently
PRODUCTION / WORKING-PROTOTYPE, and when did each last refresh"* without
parsing markdown.

**响应: **

- **200**: Successful Response

---

#### GET /alt-data/narrative

**另类数据 2-3 句要点摘要**

Return a deterministic 2-3 sentence narrative over the current alt-data layer.

Synthesis is strictly deterministic (no LLM call) and is driven by
the manager's ``latest_signals`` plus per-component snapshot mtime.
The response carries ``Cache-Control: max-age=300`` to mirror the
5-minute freshness budget; consumers polling more often than that
should expect the same payload back.

``industry`` is the Phase E2.1 extension that lets the Pricing Gap
page surface industry-scoped narrative alongside CAPM/FF3/DCF.

Documented in ``docs/alt_data_audit.md`` § 11 (Phase E2).

**请求参数: **

- `industry` （可选）: Optional industry label (e.g. ``新能源汽车``). When supplied, policy_radar signals are filtered to that industry and macro_hf inventory is filtered to commodities relevant to it. Industries without coverage return the degraded "本行业暂无显著另类数据信号" copy.

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/narrative/history

**另类数据要点摘要历史归档（最近 N 天）**

Return archived alt-data narratives over the last ``days`` days.

Backs the frontend "narrative trend" mini-view (see
``AltDataNarrativeTile`` > 查看历史 drawer). Reads from the JSONL
archive populated each time ``GET /alt-data/narrative`` is called
or a scheduled refresh runs. Sorted newest-first.

Documented in ``docs/alt_data_audit.md`` § 13 (Phase E4).

**请求参数: **

- `days` （可选）: Lookback window in days. Clamped to [1, 90]; default 14.
- `industry` （可选）: Optional industry label. When supplied, filters archived narratives to those originally generated with this ``industry`` scope. Empty / null matches every row.

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/composite-signals

**跨组件高置信复合信号**

Return cross-component composite signals over the current alt-data layer.

Synthesizes per-industry composite signals when 3+ of the 9 alt-data
providers agree on a direction. Output is deterministic for a given
snapshot — the detector itself is idempotent — and is sorted by
``conviction`` desc then ``aggregate_strength`` desc.

Documented in ``docs/alt_data_audit.md`` § 17 (Phase F4).

**请求参数: **

- `min_conviction` （可选）: Minimum conviction tier to return. ``high`` returns only the 4+ strong-component composites; ``medium`` returns 3+ component agreements; ``low`` includes informational 2-component agreements.
- `direction` （可选）: Optional direction filter (``bullish`` or ``bearish``). When absent, both directions are returned.
- `limit` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/composite-signals/history

**跨组件复合信号时间序列归档（最近 N 天）**

Return archived cross-component composite signals over the last ``days`` days.

Backs the frontend "composite signal trend" mini-view (see
``CompositeSignalTile`` > 查看历史 drawer). Reads from the JSONL
archive populated each time ``GET /alt-data/composite-signals`` is
called. Sorted newest-first.

Documented in ``docs/alt_data_audit.md`` § 18 (Phase F4.1).

**请求参数: **

- `days` （可选）: Lookback window in days. Clamped to [1, 90]; default 14.
- `industry` （可选）: Optional industry label (exact-match against ``target`` when ``target_kind == industry``). Empty / null matches every row.
- `min_conviction` （可选）: Optional minimum conviction tier (``high`` / ``medium`` / ``low``). When supplied, only archived signals at or above this tier are returned.

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/composite-signals-cluster-aware

**cluster-aware 跨组件复合信号 (Phase F8)**

Return cluster-aware composite signals over the current alt-data layer.

Re-counts agreements per redundancy cluster rather than per
provider, so a "HIGH conviction" emission genuinely means
"multiple independent information sources agree" rather than
"many redundant providers from the same derivation chain fired".

Cluster membership is sourced from the cross-provider correlation
analyzer (commit 4427016); when the analyzer can't build a matrix
(sparse archives / numpy unavailable) every provider falls into
its own singleton cluster, which collapses the cluster-aware tier
back to the legacy provider-vote tier — the "no evidence of
redundancy → treat as independent" fallback.

Documented in ``docs/alt_data_audit.md`` § 24 (Phase F8).

**请求参数: **

- `days_window` （可选）: Lookback window in days passed through to the correlation analyzer when it's invoked to build cluster membership. Clamped to [1, 90]; default 14.
- `min_conviction` （可选）: Minimum conviction tier under the cluster-aware ruleset. ``high`` returns only 3+ cluster-vote composites; ``medium`` returns 2+ cluster-vote agreements; ``low`` includes single-cluster signals (potentially many redundant providers from one derivation chain).
- `direction` （可选）: Optional direction filter (``bullish`` or ``bearish``). When absent, both directions are returned.
- `cluster_threshold` （可选）: |r_pearson| floor above which two providers are collapsed into the same cluster. Defaults to 0.85, the analyzer's canonical redundancy threshold.
- `limit` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/composite-signal-comparison

**legacy vs cluster-aware 复合信号对比 (Phase F8)**

Side-by-side comparison of legacy vs cluster-aware conviction tiers.

The most useful diagnostic surface: shows where the legacy
provider-vote logic over-counts redundant providers. Each row
surfaces both tiers for the same ``(industry, direction)`` pair;
``tier_changes`` is the filtered subset where the tier actually
moved (downgrades surface first, sorted by largest demotion).

Documented in ``docs/alt_data_audit.md`` § 24 (Phase F8).

**请求参数: **

- `days_window` （可选）: Lookback window in days passed through to the correlation analyzer when building cluster membership.
- `cluster_threshold` （可选）: |r_pearson| floor for collapsing providers into one cluster.

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/macro-briefing

**alt-data 宏观日报合成（5 段式 1 页摘要）**

Compose a deterministic 5-section macro daily briefing.

Synthesises a 1-page macro brief from **all 10 alt-data providers** plus
the composite signal detector. Unlike ``/alt-data/narrative`` (which
only covers policy_radar + macro_hf), this endpoint reads every
component and produces five sections: policy / capital_flow /
commodity / governance / composite.

Synthesis is strictly deterministic (no LLM call) and side-effect
free; the response carries ``Cache-Control: max-age=300``.

Documented in ``docs/alt_data_audit.md`` § 19 (Phase F5).

**请求参数: **

- `time_window_days` （可选）: Lookback window for the brief's '本周' framing. Clamped to [1, 30]; defaults to 7. Currently informational — per-provider signals already carry the latest aggregated view.

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/macro-briefing/history

**另类数据宏观日报时间序列归档（最近 N 天）**

Return archived macro briefings over the last ``days`` days.

Backs the frontend "macro briefing history" mini-view (see
``MacroBriefingTile`` > 查看本周历史 drawer). Reads from the JSONL
archive populated each time ``GET /alt-data/macro-briefing`` is
called. Sorted newest-first.

Documented in ``docs/alt_data_audit.md`` § 21 (Phase F5.2).

**请求参数: **

- `days` （可选）: Lookback window in days. Clamped to [1, 90]; default 14.
- `time_window_days` （可选）: Optional filter on the composer's stored ``time_window_days`` field. When supplied, only archived briefings generated with that exact window are returned. Empty / null matches every row.

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/macro-briefing-delta

**另类数据宏观日报今日 vs 昨日变化 (Phase F5.1)**

Compute the day-over-day delta on top of the macro daily briefing.

Composes today's briefing via the same deterministic pipeline as
``GET /alt-data/macro-briefing``, then attempts to reconstruct
yesterday's briefing from the archives. Returns a
:class:`MacroBriefingDelta` whose sections highlight what
intensified, reversed, appeared, or dropped vs the prior day.

When the prior day's briefing cannot be reconstructed the response
carries ``has_baseline=False`` and an :data:`EMPTY_DELTA_NOTE`
summary -- the empty-deltas surface intentionally degrades quietly
so the frontend can render a "no comparison available" tab.

Synthesis is strictly deterministic and side-effect free; the
response carries ``Cache-Control: max-age=300``.

Documented in ``docs/alt_data_audit.md`` § 20 (Phase F5.1).

**请求参数: **

- `date` （可选）: Reference date in ISO-8601 (YYYY-MM-DD). Defaults to today. Treats the value as the 'today' anchor — the diff baseline is the briefing one day earlier.

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/cross-archive-themes

**跨归档高置信长期叙事主题（Phase F6）**

Detect cross-archive high-conviction long-running narratives.

Synthesises themes that appear in MULTIPLE alt-data time-series
archives (E4 narrative, F4.1 composite signals, F5.2 macro
briefing) over MULTIPLE days. When the same industry surfaces on
all three archives for ≥3 days each, the conviction is HIGH --
materially stronger than any single archive alone.

Synthesis is strictly deterministic (no LLM call, no network I/O,
archive-only reads) and idempotent; the response carries
``Cache-Control: max-age=300``.

Documented in ``docs/alt_data_audit.md`` § 22 (Phase F6).

**请求参数: **

- `days_window` （可选）: Lookback window in days for the cross-archive scan. Clamped to [1, 90]; default 14.
- `min_conviction` （可选）: Minimum conviction tier to return. ``high`` returns themes that appear across all 3 archives with ≥3 days each; ``medium`` additionally returns 2-archive agreements with ≥3 days each; ``low`` additionally returns single-archive persistent industries with ≥5 days.

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/themes-with-diversity

**cross-archive themes × cluster diversity (Phase F9)**

Enrich cross-archive themes with provider-cluster diversity (Phase F9).

Each :class:`CrossArchiveTheme` carries archive-level attribution
(E4 narrative / F4.1 composite / F5.2 macro_briefing). This endpoint
resolves each theme's industry to the set of underlying alt-data
providers whose snapshot store records mention that industry over
the lookback window, then computes the cluster diversity payload
against the F7 redundancy clusters.

Honest framing: this makes echo-confirmations visible. A theme
touching 4 providers from 1 cluster is one signal repeated, not
four independent confirmations. The ``diversity_tier`` is the
headline figure; ``cluster_breakdown`` lets the consumer see which
cluster is dominating. The original ``conviction`` (HIGH/MEDIUM/LOW
persistence-based tier) is preserved -- the two axes are
**orthogonal**: a HIGH-conviction LOW-diversity theme is a
long-running signal from one derivation chain.

Synthesis is strictly deterministic (no LLM call, no network I/O).
Response carries ``Cache-Control: max-age=300``.

Documented in ``docs/alt_data_audit.md`` § 25 (Phase F9).

**请求参数: **

- `days_window` （可选）: Lookback window in days for the cross-archive theme scan + the industry-to-provider attribution scan. Clamped to [1, 90]; default 14.
- `min_conviction` （可选）: Minimum theme conviction tier to include. ``high`` returns only 3-archive themes; ``medium`` additionally returns 2-archive themes; ``low`` includes single-archive persistent industries. Mirrors the ``/cross-archive-themes`` endpoint's filter so the two surfaces stay consistent.
- `min_providers` （可选）: Drop themes whose provider attribution is below this floor. A theme with 0 attributed providers carries no diversity signal; set to 0 to keep all themes in the response.
- `cluster_threshold` （可选）: |r_pearson| floor above which two providers are collapsed into the same cluster. Defaults to 0.85, the F7 analyzer's canonical redundancy threshold.

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /alt-data/provider-correlation

**跨 provider 信号相关性分析 (Phase F7)**

Compute pairwise Pearson + Spearman correlations across alt-data providers.

Answers the question: of the 10 advertised providers, how many
actually carry **independent** information? Providers whose signals
move in lockstep (|r_pearson| > 0.85) collapse into one
"redundancy cluster" so the effective independent provider count
is the cluster count, not the headline 10.

Pairs with fewer than 5 aligned ``(industry, utc-day)``
observations emit ``NaN`` rather than a noisy correlation. The
response always carries the structurally-valid matrix shape so the
consumer doesn't need a fallback branch for sparse data.

Synthesis is strictly deterministic (numpy + scipy-style ranking
only, no network I/O); response carries
``Cache-Control: max-age=300``.

Documented in ``docs/alt_data_audit.md`` § 23.

**请求参数: **

- `days_window` （可选）: Lookback window in days for the per-provider (industry, day) vector extraction. Clamped to [1, 365]; default 30.

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

### Macro Mispricing

#### GET /macro/overview

**宏观错误定价总览**

**请求参数: **

- `refresh` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /macro/history

**宏观错误定价历史**

**请求参数: **

- `limit` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /macro/factor-backtest

**宏观因子历史验证**

**请求参数: **

- `benchmark` （可选）: 用于验证宏观信号方向的市场基准
- `period` （可选）: 基准价格历史区间
- `horizons` （可选）: 逗号分隔的 forward-return 天数
- `limit` （可选）: 最多读取的宏观历史快照数量

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

### Cross Market

#### GET /cross-market/templates

**Get cross-market demo templates**

**响应: **

- **200**: Successful Response

---

#### POST /cross-market/backtest

**Run cross-market backtest**

**请求体: **

参考模型: `CrossMarketBacktestRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

### Research Workbench

#### GET /research-workbench/tasks

**获取研究工作台任务**

**请求参数: **

- `limit` （可选）: 无描述
- `type` （可选）: 无描述
- `status` （可选）: 无描述
- `source` （可选）: 无描述
- `view` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/tasks

**创建研究工作台任务**

**请求体: **

参考模型: `ResearchTaskCreateRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/tasks/bulk-update

**批量更新研究工作台任务**

**请求体: **

参考模型: `ResearchTaskBulkUpdateRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/tasks/from-screener

**从定价筛选器候选创建研究任务**

**请求体: **

参考模型: `ResearchTaskFromScreenerRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /research-workbench/tasks/{task_id}

**获取研究工作台任务详情**

**请求参数: **

- `task_id` （必需）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### PUT /research-workbench/tasks/{task_id}

**更新研究工作台任务**

**请求参数: **

- `task_id` （必需）: 无描述

**请求体: **

参考模型: `ResearchTaskUpdateRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### DELETE /research-workbench/tasks/{task_id}

**删除研究工作台任务**

**请求参数: **

- `task_id` （必需）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /research-workbench/tasks/{task_id}/timeline

**获取研究任务时间线**

**请求参数: **

- `task_id` （必需）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/tasks/{task_id}/comments

**为研究任务添加评论**

**请求参数: **

- `task_id` （必需）: 无描述

**请求体: **

参考模型: `ResearchTaskCommentCreateRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### DELETE /research-workbench/tasks/{task_id}/comments/{comment_id}

**删除研究任务评论**

**请求参数: **

- `task_id` （必需）: 无描述
- `comment_id` （必需）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/tasks/{task_id}/snapshot

**追加研究任务快照**

**请求参数: **

- `task_id` （必需）: 无描述

**请求体: **

参考模型: `ResearchTaskSnapshotCreateRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/board/reorder

**批量更新研究工作台看板顺序**

**请求体: **

参考模型: `ResearchWorkbenchReorderRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /research-workbench/briefing/distribution

**获取每日简报分发配置**

**响应: **

- **200**: Successful Response

---

#### PUT /research-workbench/briefing/distribution

**保存每日简报分发配置**

**请求体: **

参考模型: `ResearchBriefingDistributionRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/briefing/dry-run

**记录每日简报 dry-run 分发**

**请求体: **

参考模型: `ResearchBriefingDryRunRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/briefing/send

**发送每日简报到通知通道**

**请求体: **

参考模型: `ResearchBriefingSendRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /research-workbench/stats

**获取研究工作台统计**

**响应: **

- **200**: Successful Response

---

#### GET /research-workbench/alt-data-candidates

**列出另类数据候选研究任务**

**请求参数: **

- `state` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/alt-data-candidates/refresh

**基于最新另类数据信号刷新候选队列**

**响应: **

- **200**: Successful Response

---

#### POST /research-workbench/alt-data-candidates/{candidate_id}/convert

**将另类数据候选转换为研究工作台任务**

**请求参数: **

- `candidate_id` （必需）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/alt-data-candidates/{candidate_id}/dismiss

**忽略一条另类数据候选**

**请求参数: **

- `candidate_id` （必需）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /research-workbench/alt-data-candidates/{candidate_id}/snooze

**暂时延后一条另类数据候选**

**请求参数: **

- `candidate_id` （必需）: 无描述

**请求体: **

参考模型: `AltDataCandidateSnoozeRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

### Quant Lab

#### GET /quant-lab/trading-journal

**交易日志与绩效追踪**

**请求参数: **

- `profile_id` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### PUT /quant-lab/trading-journal

**更新交易日志扩展信息**

**请求参数: **

- `profile_id` （可选）: 无描述

**请求体: **

参考模型: `TradingJournalUpdateRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /quant-lab/alerts

**智能告警编排中心**

**请求参数: **

- `profile_id` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### PUT /quant-lab/alerts

**更新智能告警编排**

**请求参数: **

- `profile_id` （可选）: 无描述

**请求体: **

参考模型: `AlertOrchestrationUpdateRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /quant-lab/alerts/action

**确认、暂缓或关闭告警动作**

**请求参数: **

- `profile_id` （可选）: 无描述

**请求体: **

参考模型: `AlertActionResolutionRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /quant-lab/alerts/publish

**发布统一告警事件并执行级联动作**

**请求参数: **

- `profile_id` （可选）: 无描述

**请求体: **

参考模型: `AlertEventPublishRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /quant-lab/data-quality

**数据质量可观测平台**

**响应: **

- **200**: Successful Response

---

#### POST /quant-lab/valuation-lab

**估值历史与多模型集成**

**请求体: **

参考模型: `ValuationLabRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /quant-lab/valuation-lab/async

**异步提交估值实验任务**

**请求体: **

参考模型: `ValuationLabRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /quant-lab/factor-expression

**自定义因子表达式**

**请求体: **

参考模型: `FactorExpressionRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /quant-lab/factor-expression/async

**异步提交自定义因子表达式任务**

**请求体: **

参考模型: `FactorExpressionRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

### Infrastructure

#### GET /infrastructure/status

**基础设施状态**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/tasks

**提交异步任务**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `TaskRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/tasks

**查看任务队列**

**请求参数: **

- `limit` （可选）: 无描述
- `cursor` （可选）: 无描述
- `status` （可选）: 无描述
- `execution_backend` （可选）: 无描述
- `task_view` （可选）: 无描述
- `sort_by` （可选）: 无描述
- `sort_direction` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/tasks/{task_id}

**查看任务状态**

**请求参数: **

- `task_id` （必需）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/tasks/{task_id}/cancel

**取消异步任务**

**请求参数: **

- `task_id` （必需）: 无描述
- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/rate-limits

**更新按用户 / 按端点限流规则**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `RateLimitUpdateRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/config-versions

**保存配置版本**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `ConfigVersionRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/config-versions

**读取配置版本**

**请求参数: **

- `config_type` （必需）: 无描述
- `config_key` （必需）: 无描述
- `owner_id` （可选）: 无描述
- `limit` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/config-versions/diff

**对比配置版本**

**请求参数: **

- `config_type` （必需）: 无描述
- `config_key` （必需）: 无描述
- `from_version` （必需）: 无描述
- `to_version` （必需）: 无描述
- `owner_id` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/config-versions/restore

**从历史配置恢复为新版本**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `ConfigRestoreRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/notifications/test

**测试通知通道**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `NotificationRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/notifications/channels

**保存通知渠道**

**请求体: **

参考模型: `NotificationChannelRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### DELETE /infrastructure/notifications/channels/{channel_id}

**删除通知渠道**

**请求参数: **

- `channel_id` （必需）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/auth/token

**签发本地研究令牌**

**请求体: **

参考模型: `TokenRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/auth/login

**本地用户密码登录**

**请求体: **

参考模型: `LoginRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/auth/refresh

**使用 refresh token 刷新访问令牌**

**请求体: **

参考模型: `RefreshRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/oauth/token

**OAuth2 Password / Refresh Token 交换**

**请求体: **

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/auth/users

**查看本地用户目录**

**响应: **

- **200**: Successful Response

---

#### POST /infrastructure/auth/users

**创建或更新本地用户**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `AuthUserRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/auth/oauth/providers

**查看 OAuth Provider 配置**

**响应: **

- **200**: Successful Response

---

#### POST /infrastructure/auth/oauth/providers

**创建或更新 OAuth Provider**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `OAuthProviderRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/auth/oauth/providers/sync-env

**从环境变量同步 OAuth Provider**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/auth/oauth/providers/{provider_id}/diagnostics

**诊断 OAuth Provider 配置**

**请求参数: **

- `provider_id` （必需）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/auth/oauth/providers/{provider_id}/authorize

**生成 OAuth 授权链接**

**请求参数: **

- `provider_id` （必需）: 无描述

**请求体: **

参考模型: `OAuthAuthorizationRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/auth/oauth/providers/{provider_id}/exchange

**交换 OAuth 授权码**

**请求参数: **

- `provider_id` （必需）: 无描述

**请求体: **

参考模型: `OAuthExchangeRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/auth/oauth/providers/{provider_id}/callback

**OAuth 登录回调**

**请求参数: **

- `provider_id` （必需）: 无描述
- `code` （可选）: 无描述
- `state` （可选）: 无描述
- `error` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/auth/sessions/{session_id}/revoke

**撤销 refresh session**

**请求参数: **

- `session_id` （必需）: 无描述
- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/auth/policy

**更新认证策略**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `AuthPolicyRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/persistence/records

**写入持久化记录**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `RecordRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/persistence/records

**读取持久化记录**

**请求参数: **

- `record_type` （可选）: 无描述
- `limit` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/persistence/diagnostics

**查看数据库 / TimescaleDB 接入诊断**

**响应: **

- **200**: Successful Response

---

#### POST /infrastructure/persistence/bootstrap

**初始化 PostgreSQL / TimescaleDB 持久化结构**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `PersistenceBootstrapRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/persistence/migration/preview

**预览 SQLite fallback -> PostgreSQL 迁移**

**请求参数: **

- `sqlite_path` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/persistence/migration/run

**执行 SQLite fallback -> PostgreSQL 迁移**

**请求参数: **

- `authorization` （可选）: 无描述
- `x-api-key` （可选）: 无描述

**请求体: **

参考模型: `PersistenceMigrationRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### POST /infrastructure/persistence/timeseries

**写入时序记录**

**请求体: **

参考模型: `TimeSeriesRequest`

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /infrastructure/persistence/timeseries

**读取时序记录**

**请求参数: **

- `series_name` （可选）: 无描述
- `symbol` （可选）: 无描述
- `limit` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

### System

#### GET /system/status

**系统状态检查**

系统状态检查接口

Args:
    detailed: 是否执行详细检查 (默认 False，仅返回基础资源使用情况)

**请求参数: **

- `detailed` （可选）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /system/performance

**获取性能指标概览**

获取性能指标

**响应: **

- **200**: Successful Response

---

#### GET /system/health-check

**综合健康检查**

综合健康检查

**响应: **

- **200**: Successful Response

---

#### GET /system/metrics

**获取详细性能指标**

获取性能指标

**响应: **

- **200**: Successful Response

---

#### GET /system/alerts/summary

**获取告警摘要**

获取告警摘要

**响应: **

- **200**: Successful Response

---

#### POST /system/alerts/{alert_index}/resolve

**解决告警**

解决告警

**请求参数: **

- `alert_index` （必需）: 无描述

**响应: **

- **200**: Successful Response
- **422**: Validation Error

---

#### GET /system/dependencies

**依赖项连通性检查**

检查所有外部依赖项的连通性
包括：yfinance API、缓存系统、ML模型等

**响应: **

- **200**: Successful Response

---

### 健康检查

#### GET /health

**基础健康检查**

基础健康检查接口

**响应: **

- **200**: Successful Response

---

### 未分类

#### GET /

**Root**

根路径

**响应: **

- **200**: Successful Response

---

## 内部支撑路由说明

本仓运行时仍挂载部分与 `quant-trading-system` 共享的底层能力，用于历史研究快照、
深链重开和本地回归脚本。这些路由不会进入当前 OpenAPI/Postman 主文档；
如果要开发公开的回测、实时行情、行业热度或交易工作台，请切换到同级目录中的
`quant-trading-system`。

## 数据模型

### AlertActionResolutionRequest

**字段: **

- `alert_id` (unknown): 无描述
- `action` (string): 无描述
- `note` (unknown): 无描述
- `snoozed_until` (unknown): 无描述
- `source_action_id` (unknown): 无描述

### AlertEventPublishRequest

**字段: **

- `source_module` (string): 无描述
- `rule_name` (string): 无描述
- `symbol` (string): 无描述
- `severity` (string): 无描述
- `message` (string): 无描述
- `condition_summary` (string): 无描述
- `condition` (unknown): 无描述
- `trigger_value` (unknown): 无描述
- `threshold` (unknown): 无描述
- `rule_ids` (array): 无描述
- `notify_channels` (array): 无描述
- `create_workbench_task` (boolean): 无描述
- `workbench_task_type` (string): 无描述
- `workbench_status` (string): 无描述
- `persist_event_record` (boolean): 无描述
- `cascade_actions` (array): 无描述

### AlertOrchestrationUpdateRequest

**字段: **

- `composite_rules` (array): 无描述
- `channels` (array): 无描述
- `module_alerts` (array): 无描述
- `history_entry` (unknown): 无描述
- `history_updates` (array): 无描述

### AltDataCandidate

**字段: **

- `candidate_id` (string): 无描述
- `source_component` (string): 无描述
- `signal_type` (string): 无描述
- `industry` (string): 无描述
- `headline` (string): 无描述
- `impact_score` (number): 无描述
- `mentions` (integer): 无描述
- `generated_at` (string): 无描述
- `state` (string): 无描述
- `snoozed_until` (unknown): 无描述
- `evidence_link` (object): 无描述
- `last_seen_at` (string): 无描述
- `converted_task_id` (unknown): 无描述

### AltDataCandidateActionResponse

**字段: **

- `success` (boolean): 无描述
- `data` (unknown): 无描述
- `error` (unknown): 无描述

### AltDataCandidateConvertData

**字段: **

- `candidate` (unknown): 无描述
- `task` (object): 无描述
- `task_id` (string): 无描述
- `duplicate` (boolean): 无描述

### AltDataCandidateConvertResponse

**字段: **

- `success` (boolean): 无描述
- `data` (unknown): 无描述
- `error` (unknown): 无描述

### AltDataCandidateListResponse

**字段: **

- `success` (boolean): 无描述
- `data` (array): 无描述
- `total` (integer): 无描述
- `error` (unknown): 无描述

### AltDataCandidateReconcileStats

**字段: **

- `added` (integer): 无描述
- `updated` (integer): 无描述
- `pruned` (integer): 无描述
- `total` (integer): 无描述

### AltDataCandidateRefreshData

**字段: **

- `stats` (unknown): 无描述
- `pending` (array): 无描述

### AltDataCandidateRefreshResponse

**字段: **

- `success` (boolean): 无描述
- `data` (unknown): 无描述
- `total` (integer): 无描述
- `error` (unknown): 无描述

### AltDataCandidateSnoozeRequest

**字段: **

- `hours` (integer): 无描述

### AuthPolicyRequest

**字段: **

- `required` (boolean): 无描述

### AuthUserRequest

**字段: **

- `subject` (string): 无描述
- `password` (unknown): 无描述
- `role` (string): 无描述
- `display_name` (string): 无描述
- `enabled` (boolean): 无描述
- `scopes` (array): 无描述
- `metadata` (object): 无描述

### Body_issue_oauth_token_infrastructure_oauth_token_post

**字段: **

- `grant_type` (string): 无描述
- `username` (unknown): 无描述
- `password` (unknown): 无描述
- `refresh_token` (unknown): 无描述
- `scope` (string): 无描述

### ConfigRestoreRequest

**字段: **

- `config_type` (string): 无描述
- `config_key` (string): 无描述
- `version` (integer): 无描述
- `owner_id` (string): 无描述

### ConfigVersionRequest

**字段: **

- `config_type` (string): 无描述
- `config_key` (string): 无描述
- `payload` (object): 无描述
- `owner_id` (string): 无描述

### CrossMarketAllocationConstraints

**字段: **

- `max_single_weight` (unknown): 无描述
- `min_single_weight` (unknown): 无描述

### CrossMarketAsset

**字段: **

- `symbol` (string): Ticker symbol, e.g. XLU
- `asset_class` (string): 无描述
- `side` (string): 无描述
- `weight` (unknown): 无描述

### CrossMarketBacktestRequest

**字段: **

- `assets` (array): 无描述
- `template_context` (unknown): 无描述
- `allocation_constraints` (unknown): 无描述
- `strategy` (string): 无描述
- `construction_mode` (string): 无描述
- `parameters` (object): 无描述
- `min_history_days` (integer): 无描述
- `min_overlap_ratio` (number): 无描述
- `start_date` (unknown): 无描述
- `end_date` (unknown): 无描述
- `initial_capital` (number): 无描述
- `commission` (number): 无描述
- `slippage` (number): 无描述

### CrossMarketBacktestResponse

**字段: **

- `success` (boolean): 无描述
- `data` (unknown): 无描述
- `error` (unknown): 无描述

### CrossMarketTemplateAsset

**字段: **

- `symbol` (string): Ticker symbol, e.g. XLU
- `asset_class` (string): 无描述
- `side` (string): 无描述
- `weight` (unknown): 无描述

### CrossMarketTemplateContext

**字段: **

- `template_id` (unknown): 无描述
- `template_name` (unknown): 无描述
- `theme` (unknown): 无描述
- `allocation_mode` (unknown): 无描述
- `bias_summary` (unknown): 无描述
- `bias_strength_raw` (unknown): 无描述
- `bias_strength` (unknown): 无描述
- `bias_scale` (unknown): 无描述
- `bias_quality_label` (unknown): 无描述
- `bias_quality_reason` (unknown): 无描述
- `base_recommendation_score` (unknown): 无描述
- `recommendation_score` (unknown): 无描述
- `base_recommendation_tier` (unknown): 无描述
- `recommendation_tier` (unknown): 无描述
- `ranking_penalty` (unknown): 无描述
- `ranking_penalty_reason` (unknown): 无描述
- `input_reliability_label` (unknown): 无描述
- `input_reliability_score` (unknown): 无描述
- `input_reliability_lead` (unknown): 无描述
- `input_reliability_posture` (unknown): 无描述
- `input_reliability_reason` (unknown): 无描述
- `input_reliability_action_hint` (unknown): 无描述
- `department_chaos_label` (unknown): 无描述
- `department_chaos_score` (unknown): 无描述
- `department_chaos_top_department` (unknown): 无描述
- `department_chaos_reason` (unknown): 无描述
- `department_chaos_risk_budget_scale` (unknown): 无描述
- `policy_execution_label` (unknown): 无描述
- `policy_execution_score` (unknown): 无描述
- `policy_execution_top_department` (unknown): 无描述
- `policy_execution_reason` (unknown): 无描述
- `policy_execution_risk_budget_scale` (unknown): 无描述
- `people_fragility_label` (unknown): 无描述
- `people_fragility_score` (unknown): 无描述
- `people_fragility_focus` (unknown): 无描述
- `people_fragility_reason` (unknown): 无描述
- `people_fragility_risk_budget_scale` (unknown): 无描述
- `source_mode_label` (unknown): 无描述
- `source_mode_dominant` (unknown): 无描述
- `source_mode_reason` (unknown): 无描述
- `source_mode_risk_budget_scale` (unknown): 无描述
- `structural_decay_radar_label` (unknown): 无描述
- `structural_decay_radar_display_label` (unknown): 无描述
- `structural_decay_radar_score` (unknown): 无描述
- `structural_decay_radar_action_hint` (unknown): 无描述
- `structural_decay_radar_risk_budget_scale` (unknown): 无描述
- `structural_decay_radar_top_signals` (array): 无描述
- `bias_highlights_raw` (array): 无描述
- `bias_highlights` (array): 无描述
- `bias_actions` (array): 无描述
- `signal_attribution` (array): 无描述
- `driver_summary` (array): 无描述
- `dominant_drivers` (array): 无描述
- `core_legs` (array): 无描述
- `support_legs` (array): 无描述
- `theme_core` (unknown): 无描述
- `theme_support` (unknown): 无描述
- `execution_posture` (unknown): 无描述
- `base_assets` (array): 无描述
- `raw_bias_assets` (array): 无描述

### FactorExpressionRequest

**字段: **

- `symbol` (string): 无描述
- `expression` (string): 无描述
- `period` (string): 无描述
- `preview_rows` (integer): 无描述

### HTTPValidationError

**字段: **

- `detail` (array): 无描述

### LoginRequest

**字段: **

- `subject` (string): 无描述
- `password` (string): 无描述
- `expires_in_seconds` (integer): 无描述
- `refresh_expires_in_seconds` (integer): 无描述

### NotificationChannelRequest

**字段: **

- `id` (string): 无描述
- `type` (string): 无描述
- `label` (string): 无描述
- `enabled` (boolean): 无描述
- `settings` (object): 无描述

### NotificationRequest

**字段: **

- `channel` (string): 无描述
- `payload` (object): 无描述

### OAuthAuthorizationRequest

**字段: **

- `frontend_origin` (string): 无描述
- `redirect_uri` (string): 无描述

### OAuthExchangeRequest

**字段: **

- `code` (string): 无描述
- `state` (string): 无描述
- `redirect_uri` (string): 无描述
- `expires_in_seconds` (integer): 无描述
- `refresh_expires_in_seconds` (integer): 无描述

### OAuthProviderRequest

**字段: **

- `provider_id` (string): 无描述
- `label` (string): 无描述
- `provider_type` (string): 无描述
- `enabled` (boolean): 无描述
- `client_id` (string): 无描述
- `client_secret` (unknown): 无描述
- `auth_url` (unknown): 无描述
- `token_url` (unknown): 无描述
- `userinfo_url` (unknown): 无描述
- `redirect_uri` (string): 无描述
- `frontend_origin` (string): 无描述
- `scopes` (array): 无描述
- `auto_create_user` (boolean): 无描述
- `default_role` (string): 无描述
- `default_scopes` (array): 无描述
- `subject_field` (string): 无描述
- `display_name_field` (string): 无描述
- `email_field` (string): 无描述
- `extra_params` (object): 无描述
- `metadata` (object): 无描述

### PersistenceBootstrapRequest

**字段: **

- `enable_timescale_schema` (boolean): 无描述

### PersistenceMigrationRequest

**字段: **

- `sqlite_path` (unknown): 无描述
- `dry_run` (boolean): 无描述
- `include_records` (boolean): 无描述
- `include_timeseries` (boolean): 无描述
- `dedupe_timeseries` (boolean): 无描述
- `record_limit` (unknown): 无描述
- `timeseries_limit` (unknown): 无描述

### PricingRequest

**字段: **

- `symbol` (string): 股票代码，如 AAPL
- `period` (string): 分析周期: 6mo, 1y, 2y, 3y, 5y

### PricingScreenerRequest

**字段: **

- `symbols` (array): 候选股票代码列表
- `period` (string): 分析周期: 6mo, 1y, 2y, 3y, 5y
- `limit` (integer): 返回前 N 个结果
- `max_workers` (integer): 并行执行数

### RateLimitRuleRequest

**字段: **

- `id` (unknown): 无描述
- `pattern` (string): 无描述
- `requests_per_minute` (integer): 无描述
- `burst_size` (integer): 无描述
- `enabled` (boolean): 无描述

### RateLimitUpdateRequest

**字段: **

- `default_requests_per_minute` (integer): 无描述
- `default_burst_size` (integer): 无描述
- `rules` (array): 无描述

### RecordRequest

**字段: **

- `record_type` (string): 无描述
- `record_key` (string): 无描述
- `payload` (object): 无描述
- `record_id` (unknown): 无描述

### RefreshRequest

**字段: **

- `refresh_token` (string): 无描述
- `expires_in_seconds` (integer): 无描述
- `refresh_expires_in_seconds` (integer): 无描述

### ResearchBriefingDistributionRequest

**字段: **

- `enabled` (boolean): 无描述
- `send_time` (string): 无描述
- `timezone` (string): 无描述
- `weekdays` (array): 无描述
- `notification_channels` (array): 无描述
- `default_preset_id` (string): 无描述
- `presets` (array): 无描述
- `to_recipients` (string): 无描述
- `cc_recipients` (string): 无描述
- `team_note` (string): 无描述

### ResearchBriefingDryRunRequest

**字段: **

- `subject` (string): 无描述
- `body` (string): 无描述
- `current_view` (string): 无描述
- `headline` (string): 无描述
- `summary` (string): 无描述
- `to_recipients` (string): 无描述
- `cc_recipients` (string): 无描述
- `team_note` (string): 无描述
- `task_count` (integer): 无描述
- `channel` (string): 无描述

### ResearchBriefingEmailPreset

**字段: **

- `id` (string): 无描述
- `name` (string): 无描述
- `to_recipients` (string): 无描述
- `cc_recipients` (string): 无描述

### ResearchBriefingSendRequest

**字段: **

- `subject` (string): 无描述
- `body` (string): 无描述
- `current_view` (string): 无描述
- `headline` (string): 无描述
- `summary` (string): 无描述
- `to_recipients` (string): 无描述
- `cc_recipients` (string): 无描述
- `team_note` (string): 无描述
- `task_count` (integer): 无描述
- `channel` (string): 无描述
- `channels` (array): 无描述

### ResearchTaskBulkUpdateRequest

**字段: **

- `task_ids` (array): 无描述
- `status` (unknown): 无描述
- `comment` (string): 无描述
- `author` (string): 无描述

### ResearchTaskCommentCreateRequest

**字段: **

- `author` (string): 无描述
- `body` (string): 无描述

### ResearchTaskCreateRequest

**字段: **

- `type` (string): 无描述
- `title` (string): 无描述
- `status` (string): 无描述
- `source` (string): 无描述
- `symbol` (string): 无描述
- `template` (string): 无描述
- `note` (string): 无描述
- `board_order` (unknown): 无描述
- `context` (object): 无描述
- `snapshot` (unknown): 无描述
- `refresh_priority_event` (unknown): 无描述

### ResearchTaskFromScreenerCandidate

**字段: **

- `symbol` (string): 无描述
- `company_name` (string): 无描述
- `primary_view` (string): 无描述
- `screening_score` (unknown): 无描述
- `confidence` (string): 无描述
- `gap_pct` (unknown): 无描述
- `period` (string): 无描述

### ResearchTaskFromScreenerRequest

**字段: **

- `candidates` (array): 无描述
- `source` (string): 无描述
- `filters` (unknown): 无描述

### ResearchTaskRefreshPriorityEvent

**字段: **

- `reason_key` (string): 无描述
- `reason_label` (string): 无描述
- `severity` (string): 无描述
- `lead` (string): 无描述
- `detail` (string): 无描述
- `urgency_score` (unknown): 无描述
- `priority_weight` (unknown): 无描述
- `recommendation` (string): 无描述
- `summary` (string): 无描述

### ResearchTaskReorderItem

**字段: **

- `task_id` (string): 无描述
- `status` (string): 无描述
- `board_order` (integer): 无描述
- `refresh_priority_event` (unknown): 无描述

### ResearchTaskScreenerFilters

Originating screener filter context preserved on saved tasks.

Lets the workbench answer "which view/threshold surfaced this candidate?"
long after the screener UI's local state is gone. Extra keys are allowed
so future filter dimensions ride through without a schema bump.

**字段: **

- `filter` (string): 无描述
- `sector_filter` (string): 无描述
- `min_score` (unknown): 无描述
- `universe_size` (unknown): 无描述
- `period` (string): 无描述

### ResearchTaskSnapshot

**字段: **

- `headline` (string): 无描述
- `summary` (string): 无描述
- `highlights` (array): 无描述
- `payload` (object): 无描述
- `saved_at` (string): 无描述

### ResearchTaskSnapshotCreateRequest

**字段: **

- `snapshot` (unknown): 无描述
- `refresh_priority_event` (unknown): 无描述

### ResearchTaskUpdateRequest

**字段: **

- `status` (unknown): 无描述
- `title` (unknown): 无描述
- `note` (unknown): 无描述
- `board_order` (unknown): 无描述
- `context` (unknown): 无描述
- `snapshot` (unknown): 无描述
- `refresh_priority_event` (unknown): 无描述

### ResearchWorkbenchReorderRequest

**字段: **

- `items` (array): 无描述

### TaskRequest

**字段: **

- `name` (string): 无描述
- `payload` (object): 无描述
- `execution_backend` (string): 无描述

### TimeSeriesRequest

**字段: **

- `series_name` (string): 无描述
- `symbol` (string): 无描述
- `timestamp` (string): 无描述
- `value` (unknown): 无描述
- `payload` (object): 无描述

### TokenRequest

**字段: **

- `subject` (string): 无描述
- `role` (string): 无描述
- `expires_in_seconds` (integer): 无描述
- `refresh_expires_in_seconds` (integer): 无描述

### TradingJournalUpdateRequest

**字段: **

- `notes` (object): 无描述
- `strategy_lifecycle` (array): 无描述

### ValidationError

**字段: **

- `loc` (array): 无描述
- `msg` (string): 无描述
- `type` (string): 无描述
- `input` (unknown): 无描述
- `ctx` (object): 无描述

### ValuationLabRequest

**字段: **

- `symbol` (string): 无描述
- `period` (string): 无描述
- `peer_symbols` (array): 无描述
- `peer_limit` (integer): 无描述

### ValuationRequest

**字段: **

- `symbol` (string): 股票代码

### ValuationSensitivityRequest

**字段: **

- `symbol` (string): 股票代码
- `wacc` (unknown): 覆盖 WACC
- `initial_growth` (unknown): 覆盖初始增长率
- `terminal_growth` (unknown): 覆盖终值增长率
- `fcf_margin` (unknown): 覆盖现金流转化率
- `dcf_weight` (unknown): 覆盖 DCF 权重
- `comparable_weight` (unknown): 覆盖可比估值权重

## 错误代码

| 状态码 | 说明 |
|--------|------|
| 200 | 请求成功 |
| 400 | 请求参数错误 |
| 404 | 资源不存在 |
| 422 | 请求数据验证失败 |
| 500 | 服务器内部错误 |

## 示例

### 运行定价差异分析

```bash
curl -X POST "http://localhost:8100/pricing/gap-analysis" \
     -H "accept: application/json" \
     -H "Content-Type: application/json" \
     -d '{
       "symbol": "AAPL",
       "period": "1y"
     }'
```

### 运行定价实验台估值实验

```bash
curl -X POST "http://localhost:8100/quant-lab/valuation-lab" \
     -H "accept: application/json" \
     -H "Content-Type: application/json" \
     -d '{
       "symbol": "AAPL",
       "period": "1y",
       "peer_symbols": ["MSFT", "NVDA", "GOOGL"],
       "peer_limit": 6
     }'
```

## 更新日志

完整版本记录请查看 [`CHANGELOG.md`](CHANGELOG.md)。

## 支持

如有问题，请联系技术支持或查看项目文档。
