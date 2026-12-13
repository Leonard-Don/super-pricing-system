"""
内在价值估值模型
实现 DCF（现金流折现）和可比公司估值法，提供公允价值区间分析
"""

import logging
from typing import Dict, Any, Optional

from src.analytics.asset_pricing_support import normalize_pricing_symbol, pricing_currency_symbol
from src.analytics.valuation_support import (
    benchmark_warnings,
    build_dcf_scenario_configs,
    build_sensitivity_matrix,
    cached_peer_benchmark,
    first_present_float,
    monte_carlo_valuation,
    resolve_current_price,
    run_dcf_case,
)
from src.data.data_manager import DataManager

logger = logging.getLogger(__name__)

DEFAULT_SECTOR_BENCHMARKS = {
    "Technology": {"pe": 28, "pb": 6.0, "ps": 7.0, "ev_ebitda": 20, "ev_revenue": 8.0, "peg": 1.8},
    "Healthcare": {"pe": 22, "pb": 4.0, "ps": 5.0, "ev_ebitda": 15, "ev_revenue": 5.5, "peg": 1.6},
    "Financial Services": {"pe": 14, "pb": 1.5, "ps": 3.0, "ev_ebitda": 10, "ev_revenue": 4.0, "peg": 1.3},
    "Consumer Cyclical": {"pe": 20, "pb": 3.5, "ps": 2.5, "ev_ebitda": 14, "ev_revenue": 2.8, "peg": 1.5},
    "Consumer Defensive": {"pe": 22, "pb": 4.0, "ps": 2.8, "ev_ebitda": 15, "ev_revenue": 3.2, "peg": 1.7},
    "Energy": {"pe": 12, "pb": 1.8, "ps": 1.6, "ev_ebitda": 7, "ev_revenue": 1.7, "peg": 1.1},
    "Industrials": {"pe": 18, "pb": 3.0, "ps": 2.2, "ev_ebitda": 12, "ev_revenue": 2.5, "peg": 1.4},
    "Real Estate": {"pe": 30, "pb": 2.0, "ps": 4.0, "ev_ebitda": 18, "ev_revenue": 6.0, "peg": 1.5},
    "Utilities": {"pe": 18, "pb": 2.0, "ps": 2.3, "ev_ebitda": 12, "ev_revenue": 3.0, "peg": 1.2},
    "Communication Services": {"pe": 20, "pb": 3.0, "ps": 3.2, "ev_ebitda": 12, "ev_revenue": 3.6, "peg": 1.5},
    "Basic Materials": {"pe": 15, "pb": 2.0, "ps": 1.8, "ev_ebitda": 9, "ev_revenue": 2.0, "peg": 1.2},
}
DEFAULT_BENCHMARK = {"pe": 20, "pb": 3.0, "ps": 2.5, "ev_ebitda": 13, "ev_revenue": 3.0, "peg": 1.5}
US_PEER_BENCHMARK_SYMBOLS = [
    "AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "AMD", "AVGO", "NFLX",
    "PLTR", "SNOW", "CRM", "ORCL", "ADBE", "TSLA", "JPM", "GS", "XOM",
    "CVX", "NEE", "UNH", "PFE", "LLY", "COST", "WMT", "HD", "CAT",
]
CN_PEER_BENCHMARK_SYMBOLS = [
    "600519.SH", "601318.SH", "600036.SH", "600900.SH", "600276.SH",
    "600030.SH", "600887.SH", "601012.SH", "601899.SH", "600028.SH",
    "601166.SH", "600309.SH", "000858.SZ", "300750.SZ", "000333.SZ",
    "002594.SZ", "000001.SZ", "002415.SZ", "300059.SZ", "0700.HK",
    "9988.HK", "3690.HK", "1810.HK", "0941.HK",
]

# 按市场切换的 DCF / 可比估值参数。无风险利率锚定各自 10 年期国债收益率
# （美股用美债、A 股/港股用中国国债），peer universe 各用本地可比公司。
MARKET_PARAMS: Dict[str, Dict[str, Any]] = {
    "US": {
        "risk_free_rate": 0.04,
        "market_premium": 0.06,
        "peer_symbols": US_PEER_BENCHMARK_SYMBOLS,
    },
    "CN": {
        "risk_free_rate": 0.025,
        "market_premium": 0.06,
        "peer_symbols": CN_PEER_BENCHMARK_SYMBOLS,
    },
}

_CN_MARKET_SUFFIXES = (".ss", ".sh", ".sz", ".bj", ".hk")


def _detect_market(symbol: str) -> str:
    """按代码形态判断标的所属市场：A 股 / 港股返回 ``"CN"``，其余返回 ``"US"``。

    A 股 / 港股代码带交易所后缀（``600519.SH``、``0700.HK``）或为纯数字代码
    （``600519``）；美股为字母代码（``AAPL``）。无法识别时回退到 ``"US"``。
    """
    token = str(symbol or "").strip().lower()
    if token.endswith(_CN_MARKET_SUFFIXES):
        return "CN"
    core = token.split(".", 1)[0]
    if core and core.isdigit():
        return "CN"
    return "US"


class ValuationModel:
    """
    内在价值估值引擎
    整合 DCF 和可比估值法，输出公允价值区间
    """

    def __init__(self):
        self.data_manager = DataManager()
        self._peer_benchmark_cache: Dict[str, Dict[str, Any]] = {}
        self._benchmark_cache_ttl = 3600

    def analyze(self, symbol: str, overrides: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        综合估值分析

        Args:
            symbol: 股票代码

        Returns:
            包含 DCF、可比估值和综合公允价值的字典
        """
        return self._analyze(symbol, overrides, include_sensitivity=False)

    def _analyze(
        self, symbol: str, overrides: Optional[Dict[str, Any]], *, include_sensitivity: bool,
    ) -> Dict[str, Any]:
        symbol = normalize_pricing_symbol(symbol)
        try:
            fundamentals = self.data_manager.get_fundamental_data(symbol)

            if "error" in fundamentals:
                reason = f"基本面数据获取失败: {fundamentals['error']}"
                return {"symbol": symbol, "error": reason} if include_sensitivity else self._empty_result(reason)

            market = _detect_market(symbol)
            price_info = resolve_current_price(self.data_manager, symbol, fundamentals, logger)
            current_price = price_info.get("price", 0)
            if current_price <= 0:
                reason = "无法获取当前价格"
                return {"symbol": symbol, "error": reason} if include_sensitivity else self._empty_result(reason)

            # DCF 估值
            dcf_result = self._dcf_valuation(fundamentals, current_price, overrides=overrides, market=market)
            monte_carlo_result = monte_carlo_valuation(fundamentals, current_price, dcf_result, logger)

            # 可比估值法
            comparable_result = self._comparable_valuation(symbol, fundamentals, current_price, market=market)

            # 综合估值
            fair_value = self._composite_valuation(dcf_result, comparable_result, overrides=overrides)

            # 估值判断
            valuation_status = self._assess_valuation_status(current_price, fair_value)

            valuation = {
                "symbol": symbol,
                "company_name": fundamentals.get("company_name", ""),
                "sector": fundamentals.get("sector", ""),
                "industry": fundamentals.get("industry", ""),
                "current_price": round(current_price, 2),
                "current_price_source": price_info.get("source", "unavailable"),
                "current_price_as_of": price_info.get("as_of"),
                "fundamentals_report_date": fundamentals.get("report_date") or None,
                "analysis_overrides": overrides or {},
                "dcf": dcf_result,
                "monte_carlo": monte_carlo_result,
                "comparable": comparable_result,
                "fair_value": fair_value,
                "valuation_status": valuation_status,
                "summary": self._generate_summary(current_price, fair_value, valuation_status, symbol)
            }
            if not include_sensitivity:
                return valuation

            anchor = dcf_result.get("sensitivity_anchor")
            if not anchor:
                return {"symbol": symbol, "error": dcf_result.get("error", "DCF 估值不可用")}

            def evaluate_case(case_overrides: Dict[str, Any]) -> float | None:
                case_dcf = self._dcf_valuation(fundamentals, current_price, overrides=case_overrides, market=market)
                return self._composite_valuation(case_dcf, comparable_result, overrides=case_overrides).get("mid")

            return {
                "symbol": symbol,
                "base": valuation,
                "applied_overrides": valuation["analysis_overrides"],
                "sensitivity_matrix": build_sensitivity_matrix(
                    overrides=overrides,
                    anchor=anchor,
                    evaluate_case=evaluate_case,
                    base_fair_value=fair_value["mid"],
                ),
            }

        except Exception as e:
            logger.error(f"估值分析出错 {symbol}: {e}", exc_info=True)
            return {"symbol": symbol, "error": str(e)} if include_sensitivity else self._empty_result(str(e))

    def _dcf_valuation(self, fundamentals: Dict, current_price: float, overrides: Optional[Dict[str, Any]] = None, market: str = "US") -> Dict[str, Any]:
        """
        DCF 现金流折现估值

        使用简化的两阶段 DCF 模型:
        - 阶段1: 高增长期 (5年)
        - 阶段2: 永续增长期 (终值)
        """
        try:
            market_cap = float(fundamentals.get("market_cap") or 0)
            enterprise_value = float(fundamentals.get("enterprise_value") or 0)
            pe = fundamentals.get("pe_ratio", 0)
            revenue_growth = fundamentals.get("revenue_growth", 0)
            beta = fundamentals.get("beta", 1.0)
            total_debt = float(fundamentals.get("total_debt") or 0)
            total_cash = float(fundamentals.get("total_cash") or 0)
            revenue = float(fundamentals.get("revenue") or 0)
            operating_margin = first_present_float(fundamentals, "operating_margin", "profit_margin", default=0.18)
            shares_outstanding = float(fundamentals.get("shares_outstanding") or 0)
            current_assets = float(fundamentals.get("current_assets") or 0)
            current_liabilities = float(fundamentals.get("current_liabilities") or 0)

            if market_cap <= 0 or pe <= 0:
                return {"error": "缺少关键财务数据（市值或PE）", "intrinsic_value": None}

            # 估算当前净利润
            earnings = market_cap / pe if pe > 0 else 0
            if earnings <= 0:
                return {"error": "净利润为负，DCF不适用", "intrinsic_value": None}

            if shares_outstanding <= 0 and current_price > 0:
                shares_outstanding = market_cap / current_price

            free_cash_flow = float(fundamentals.get("free_cash_flow") or 0)
            operating_cash_flow = float(fundamentals.get("operating_cash_flow") or 0)
            capital_expenditure = abs(float(fundamentals.get("capital_expenditure") or 0))
            normalized_fcf = free_cash_flow
            input_notes = []
            if normalized_fcf <= 0 and operating_cash_flow > 0:
                normalized_fcf = operating_cash_flow - capital_expenditure
                if normalized_fcf > 0:
                    input_notes.append(
                        "资本开支缺失，估算自由现金流时按零扣减。"
                        if fundamentals.get("capital_expenditure") in (None, "")
                        else "自由现金流由经营现金流减资本开支估算。"
                    )
            if normalized_fcf <= 0:
                normalized_fcf = earnings * 0.8
                input_notes.append("可用自由现金流缺失或非正，采用估算净利润的 80%。")
            if all(fundamentals.get(key) in (None, "") for key in ("operating_margin", "profit_margin")):
                input_notes.append("利润率缺失，采用 18% 的默认营业利润率。")
            if fundamentals.get("capital_expenditure") in (None, ""):
                input_notes.append("资本开支缺失，预测采用默认资本开支率。")

            working_capital = current_assets - current_liabilities
            working_capital_intensity = max(0.0, min(0.25, (working_capital / revenue) if revenue > 0 else 0.03))
            capex_ratio = max(0.01, min(0.18, (capital_expenditure / revenue) if revenue > 0 and capital_expenditure > 0 else 0.04))
            cash_conversion = normalized_fcf / max(revenue * max(operating_margin, 0.05), 1.0) if revenue > 0 else 0.8
            cash_conversion = max(0.45, min(0.95, cash_conversion))
            equity_bridge = {
                "enterprise_value_anchor": enterprise_value if enterprise_value > 0 else market_cap + total_debt - total_cash,
                "net_debt": total_debt - total_cash,
                "shares_outstanding": shares_outstanding,
                "working_capital": working_capital,
                "working_capital_intensity": working_capital_intensity,
                "capex_ratio": capex_ratio,
                "cash_conversion": cash_conversion,
            }
            revenue_base = revenue if revenue > 0 else max(earnings / max(fundamentals.get("profit_margin") or 0.2, 0.05), 1.0)

            overrides = overrides or {}

            # WACC 估算 —— 按市场选用无风险利率与市场溢价
            market_params = MARKET_PARAMS.get(market, MARKET_PARAMS["US"])
            risk_free_rate = market_params["risk_free_rate"]
            market_premium = market_params["market_premium"]
            cost_of_equity = risk_free_rate + beta * market_premium
            wacc = max(cost_of_equity * 0.85, 0.06)  # 简化WACC (假设少量债务)

            # 增长率
            if revenue_growth and revenue_growth > 0:
                growth_rate = min(revenue_growth, 0.30)  # 上限30%
            else:
                growth_rate = 0.05  # 默认5%

            terminal_growth = 0.025  # 永续增长率 2.5%
            base_wacc = float(overrides.get("wacc", wacc))
            base_growth = float(overrides.get("initial_growth", growth_rate))
            base_terminal_growth = float(overrides.get("terminal_growth", terminal_growth))
            base_fcf_margin = float(overrides.get("fcf_margin", cash_conversion))
            scenario_configs = build_dcf_scenario_configs(
                base_wacc=base_wacc,
                base_growth=base_growth,
                base_terminal_growth=base_terminal_growth,
                base_fcf_margin=base_fcf_margin,
            )

            scenario_results = [
                run_dcf_case(
                    normalized_fcf=normalized_fcf,
                    revenue_base=revenue_base,
                    operating_margin=operating_margin,
                    current_price=current_price,
                    scenario=config,
                    equity_bridge=equity_bridge,
                )
                for config in scenario_configs
            ]
            base_case = next((item for item in scenario_results if item["name"] == "base"), scenario_results[0])

            return {
                "intrinsic_value": base_case["intrinsic_value"],
                "enterprise_value": base_case["enterprise_value"],
                "pv_fcfs": base_case["pv_fcfs"],
                "pv_terminal": base_case["pv_terminal"],
                "terminal_pct": base_case["terminal_pct"],
                "assumptions": base_case["assumptions"],
                "input_notes": input_notes,
                "projected_fcfs": base_case["projected_fcfs"],
                "premium_discount": base_case["premium_discount"],
                "scenarios": [
                    {
                        "name": item["name"],
                        "label": item["label"],
                        "description": item["description"],
                        "intrinsic_value": item["intrinsic_value"],
                        "premium_discount": item["premium_discount"],
                        "assumptions": item["assumptions"],
                    }
                    for item in scenario_results
                ],
                "scenario_range": {
                    "low": min(item["intrinsic_value"] for item in scenario_results if item["intrinsic_value"] is not None),
                    "high": max(item["intrinsic_value"] for item in scenario_results if item["intrinsic_value"] is not None),
                },
                "confidence_weight": 0.55,
                "equity_bridge": {
                    "net_debt": round(float(equity_bridge["net_debt"]), 0),
                    "shares_outstanding": round(float(equity_bridge["shares_outstanding"]), 0) if equity_bridge["shares_outstanding"] else None,
                    "capex_ratio": round(float(capex_ratio), 4),
                    "working_capital_intensity": round(float(working_capital_intensity), 4),
                },
                "sensitivity_anchor": base_case["assumptions"],
            }

        except Exception as e:
            logger.error(f"DCF 估值出错: {e}")
            return {"error": str(e), "intrinsic_value": None}

    def _comparable_valuation(self, symbol: str, fundamentals: Dict, current_price: float, market: str = "US") -> Dict[str, Any]:
        """
        可比公司估值法
        使用 P/E、EV/EBITDA、EV/Revenue、PEG、P/B 等倍数法
        """
        try:
            pe = fundamentals.get("pe_ratio", 0)
            forward_pe = fundamentals.get("forward_pe", 0)
            peg = fundamentals.get("peg_ratio", 0)
            pb = fundamentals.get("price_to_book", 0)
            ps = fundamentals.get("price_to_sales", 0)
            ev_ebitda = fundamentals.get("enterprise_to_ebitda", 0)
            ev_revenue = fundamentals.get("enterprise_to_revenue", 0)
            market_cap = fundamentals.get("market_cap", 0)
            sector = fundamentals.get("sector", "")
            benchmark = cached_peer_benchmark(
                symbol=symbol,
                fundamentals=fundamentals,
                peer_benchmark_cache=self._peer_benchmark_cache,
                benchmark_cache_ttl=self._benchmark_cache_ttl,
                cached_fundamentals=self.data_manager.get_fundamental_data,
                static_sector_benchmarks=DEFAULT_SECTOR_BENCHMARKS,
                default_benchmark=DEFAULT_BENCHMARK,
                peer_symbols=MARKET_PARAMS.get(market, MARKET_PARAMS["US"])["peer_symbols"],
            )

            valuations = []

            # P/E 倍数估值
            if pe > 0 and market_cap > 0:
                pe_fair_value = (benchmark["pe"] / pe) * current_price
                valuations.append({
                    "method": "P/E 倍数法",
                    "current_multiple": round(pe, 2),
                    "benchmark_multiple": benchmark["pe"],
                    "fair_value": round(pe_fair_value, 2),
                    "weight": 0.4
                })

            # Forward P/E 估值
            if forward_pe > 0:
                fpe_fair_value = (benchmark["pe"] * 0.9 / forward_pe) * current_price  # Forward通常打折
                valuations.append({
                    "method": "Forward P/E 倍数法",
                    "current_multiple": round(forward_pe, 2),
                    "benchmark_multiple": round(benchmark["pe"] * 0.9, 2),
                    "fair_value": round(fpe_fair_value, 2),
                    "weight": 0.3
                })

            # P/B 倍数估值
            if pb > 0:
                pb_fair_value = (benchmark["pb"] / pb) * current_price
                valuations.append({
                    "method": "P/B 倍数法",
                    "current_multiple": round(pb, 2),
                    "benchmark_multiple": benchmark["pb"],
                    "fair_value": round(pb_fair_value, 2),
                    "weight": 0.3
                })

            if ps > 0:
                ps_fair_value = (benchmark["ps"] / ps) * current_price
                valuations.append({
                    "method": "P/S 倍数法",
                    "current_multiple": round(ps, 2),
                    "benchmark_multiple": benchmark["ps"],
                    "fair_value": round(ps_fair_value, 2),
                    "weight": 0.2,
                })

            if ev_ebitda > 0:
                ev_fair_value = (benchmark["ev_ebitda"] / ev_ebitda) * current_price
                valuations.append({
                    "method": "EV/EBITDA 倍数法",
                    "current_multiple": round(ev_ebitda, 2),
                    "benchmark_multiple": benchmark["ev_ebitda"],
                    "fair_value": round(ev_fair_value, 2),
                    "weight": 0.25,
                })

            if ev_revenue > 0:
                ev_revenue_fair_value = (benchmark["ev_revenue"] / ev_revenue) * current_price
                valuations.append({
                    "method": "EV/Revenue 倍数法",
                    "current_multiple": round(ev_revenue, 2),
                    "benchmark_multiple": benchmark["ev_revenue"],
                    "fair_value": round(ev_revenue_fair_value, 2),
                    "weight": 0.22,
                })

            if peg and peg > 0:
                peg_fair_value = (benchmark["peg"] / peg) * current_price
                valuations.append({
                    "method": "PEG 倍数法",
                    "current_multiple": round(peg, 2),
                    "benchmark_multiple": benchmark["peg"],
                    "fair_value": round(peg_fair_value, 2),
                    "weight": 0.18,
                })

            if not valuations:
                return {"error": "缺少估值所需的财务指标", "fair_value": None}

            # 加权计算公允价值
            total_weight = sum(v["weight"] for v in valuations)
            weighted_fv = sum(v["fair_value"] * v["weight"] for v in valuations) / total_weight

            return {
                "fair_value": round(weighted_fv, 2),
                "sector": sector,
                "sector_benchmark": benchmark,
                "benchmark_source": benchmark.get("source_key", "static_sector_template"),
                "benchmark_peer_count": benchmark.get("peer_count", 0),
                "benchmark_peer_symbols": benchmark.get("peer_symbols", []),
                "methods": valuations,
                "confidence_weight": round(min(0.65, 0.18 * len(valuations)), 2),
                "warnings": benchmark_warnings(benchmark),
                "premium_discount": round((current_price - weighted_fv) / weighted_fv * 100, 1) if weighted_fv > 0 else None
            }

        except Exception as e:
            logger.error(f"可比估值出错: {e}")
            return {"error": str(e), "fair_value": None}

    def _composite_valuation(self, dcf: Dict, comparable: Dict, overrides: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """综合估值：整合 DCF 和可比估值"""
        overrides = overrides or {}
        values = []
        weights = []

        dcf_val = dcf.get("intrinsic_value")
        if dcf_val and dcf_val > 0:
            values.append(dcf_val)
            weights.append(float(overrides.get("dcf_weight", dcf.get("confidence_weight", 0.5))))

        comp_val = comparable.get("fair_value")
        if comp_val and comp_val > 0:
            values.append(comp_val)
            weights.append(float(overrides.get("comparable_weight", comparable.get("confidence_weight", 0.5))))

        if not values:
            return {"mid": None, "low": None, "high": None, "method": "无可用估值数据"}

        # 归一化权重
        total_w = sum(weights)
        fair_value = sum(v * w for v, w in zip(values, weights)) / total_w

        dcf_scenario_values = [
            float(item.get("intrinsic_value"))
            for item in (dcf.get("scenarios") or [])
            if item.get("intrinsic_value")
        ]
        comparable_values = [
            float(item.get("fair_value"))
            for item in (comparable.get("methods") or [])
            if item.get("fair_value")
        ]
        range_candidates = dcf_scenario_values + comparable_values
        if not range_candidates:
            range_candidates = [float(fair_value)]

        if len(range_candidates) == 1:
            low = round(fair_value * 0.85, 2)
            high = round(fair_value * 1.15, 2)
            range_basis = "fallback_band"
        else:
            low = round(min(range_candidates), 2)
            high = round(max(range_candidates), 2)
            if dcf_scenario_values and comparable_values:
                range_basis = "dcf_scenarios_and_multiples"
            elif dcf_scenario_values:
                range_basis = "dcf_scenarios"
            elif len(comparable_values) > 1:
                range_basis = "comparable_method_span"
            else:
                range_basis = "valuation_span"

        return {
            "mid": round(fair_value, 2),
            "low": low,
            "high": high,
            "method": "DCF + 可比估值加权" if len(values) == 2 else ("DCF" if dcf_val else "可比估值"),
            "dcf_weight": round((weights[0] / total_w), 2) if dcf_val else 0,
            "comparable_weight": round((weights[-1] / total_w), 2) if comp_val else 0,
            "range_basis": range_basis,
        }

    def build_sensitivity_analysis(self, symbol: str, overrides: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self._analyze(symbol, overrides, include_sensitivity=True)

    def _assess_valuation_status(self, current_price: float, fair_value: Dict) -> Dict[str, Any]:
        """评估估值状态"""
        mid = fair_value.get("mid")
        if not mid or mid <= 0:
            return {"status": "unknown", "deviation": 0, "label": "数据不足"}

        deviation = (current_price - mid) / mid

        if deviation < -0.25:
            status, label = "severely_undervalued", "严重低估"
        elif deviation < -0.10:
            status, label = "undervalued", "低估"
        elif deviation < 0.10:
            status, label = "fairly_valued", "合理估值"
        elif deviation < 0.25:
            status, label = "overvalued", "高估"
        else:
            status, label = "severely_overvalued", "严重高估"

        return {
            "status": status,
            "deviation": round(deviation, 4),
            "deviation_pct": round(deviation * 100, 1),
            "label": label,
            "in_fair_range": fair_value.get("low", 0) <= current_price <= fair_value.get("high", float("inf"))
        }

    def _generate_summary(self, current_price: float, fair_value: Dict, status: Dict, symbol: str = "") -> str:
        """生成估值摘要"""
        mid = fair_value.get("mid")
        if not mid:
            return "估值数据不足"

        label = status.get("label", "未知")
        dev_pct = status.get("deviation_pct", 0)
        method = fair_value.get("method", "")

        currency = pricing_currency_symbol(symbol)
        direction = "溢价" if dev_pct > 0 else "折价"
        return (
            f"当前价格{currency}{current_price:.2f}，{method}公允价值{currency}{mid:.2f}，"
            f"{direction}{abs(dev_pct):.1f}%（{label}）"
        )

    def _empty_result(self, reason: str) -> Dict[str, Any]:
        return {
            "symbol": "",
            "company_name": "",
            "current_price": 0,
            "current_price_source": "unavailable",
            "dcf": {"error": reason, "intrinsic_value": None},
            "comparable": {"error": reason, "fair_value": None},
            "fair_value": {"mid": None, "low": None, "high": None},
            "valuation_status": {"status": "unknown", "label": reason},
            "summary": reason
        }
