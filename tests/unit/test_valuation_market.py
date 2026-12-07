"""Market-aware DCF parameter tests (H3).

The DCF model historically hardcoded US parameters -- a US Treasury risk-free
rate and a US peer universe -- and applied them to every symbol regardless of
market. The model now detects the market from the symbol shape and uses
market-appropriate WACC inputs and comparable peers.
"""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
import pandas as pd

from src.analytics import asset_pricing
from src.analytics.asset_pricing_support import normalize_pricing_symbol, pricing_currency_symbol
from src.analytics.valuation_model import MARKET_PARAMS, ValuationModel, _detect_market
from src.data import data_manager
from src.utils import cache


def test_valuation_retries_failed_fundamentals_and_expires_success(monkeypatch):
    class Clock(datetime):
        current = datetime(2026, 1, 15, tzinfo=timezone.utc)

        @classmethod
        def now(cls, tz=None):
            return cls.current.astimezone(tz) if tz else cls.current.replace(tzinfo=None)

    def quarter(year, month, day):
        return datetime(year, month, day, tzinfo=timezone.utc).timestamp()

    ticker = Mock(side_effect=[
        RuntimeError("upstream unavailable"),
        SimpleNamespace(info={"mostRecentQuarter": quarter(2025, 9, 30), "currentPrice": 100}),
        SimpleNamespace(info={"mostRecentQuarter": quarter(2025, 12, 31), "currentPrice": 110}),
    ])
    monkeypatch.setattr(data_manager.yf, "Ticker", ticker)
    monkeypatch.setattr(cache, "datetime", Clock)
    model = ValuationModel()
    model.data_manager.get_latest_price = Mock(return_value={"error": "no live quote"})
    model.data_manager.get_historical_data = Mock(return_value=pd.DataFrame())
    monkeypatch.setattr(model, "_comparable_valuation", lambda *_args, **_kwargs: {})

    assert "upstream unavailable" in model.analyze("aapl")["summary"]
    assert model.analyze("AAPL")["fundamentals_report_date"] == "2025-09-30"
    assert model.analyze("aapl")["fundamentals_report_date"] == "2025-09-30"
    assert ticker.call_count == 2

    Clock.current += timedelta(minutes=31)
    assert model.analyze("AAPL")["fundamentals_report_date"] == "2025-12-31"
    assert ticker.call_count == 3


@pytest.mark.parametrize(
    ("symbol", "normalized", "currency"),
    [
        ("600519", "600519.SS", "¥"),
        ("600519.SH", "600519.SS", "¥"),
        ("600519.SS", "600519.SS", "¥"),
        (" sz000858 ", "000858.SZ", "¥"),
        ("0700.HK", "0700.HK", "HK$"),
        ("^HSI", "^HSI", "HK$"),
        ("AAPL", "AAPL", "$"),
    ],
)
def test_pricing_symbols_preserve_market_currency(symbol, normalized, currency):
    assert normalize_pricing_symbol(symbol) == normalized
    assert pricing_currency_symbol(normalized) == currency


@pytest.mark.parametrize(
    ("market", "source"),
    [("CN", "沪深300代理"), ("US", "Kenneth French 或 S&P 500 代理")],
)
def test_factor_errors_identify_unavailable_market_source(monkeypatch, market, source):
    monkeypatch.setattr(asset_pricing, "_fetch_ff_factors", lambda *args, **kwargs: pd.DataFrame())
    engine = asset_pricing.AssetPricingEngine()
    returns = pd.Series(dtype=float)
    assert source in engine._run_capm(returns, "1y", market)["error"]
    assert source in engine._run_ff3(returns, "1y", market)["error"]


@pytest.mark.parametrize(
    ("symbol", "expected_market"),
    [
        ("600519.SH", "CN"),
        ("000858.SZ", "CN"),
        ("0700.HK", "CN"),
        ("600519", "CN"),
        ("AAPL", "US"),
        ("GOOGL", "US"),
        ("TEST", "US"),
        ("", "US"),
    ],
)
def test_detect_market_classifies_by_symbol_shape(symbol, expected_market):
    assert _detect_market(symbol) == expected_market


def test_china_market_uses_a_lower_risk_free_rate_than_us():
    """A-share / HK valuations must anchor to China's sovereign yield, which is
    materially below the US Treasury yield."""
    assert MARKET_PARAMS["CN"]["risk_free_rate"] < MARKET_PARAMS["US"]["risk_free_rate"]


def test_dcf_applies_a_lower_wacc_for_china_than_us():
    """Same fundamentals, different market -> China's lower sovereign yield must
    flow through to a lower WACC and therefore a higher intrinsic value."""
    fundamentals = {
        "market_cap": 1_000.0,
        "enterprise_value": 1_000.0,
        "pe_ratio": 10.0,
        "revenue": 1_000.0,
        "profit_margin": 0.25,
        "operating_margin": 0.18,
        "shares_outstanding": 10.0,
        "beta": 1.0,
        "free_cash_flow": 120.0,
    }
    model = ValuationModel()

    us = model._dcf_valuation(dict(fundamentals), current_price=100.0, market="US")
    cn = model._dcf_valuation(dict(fundamentals), current_price=100.0, market="CN")

    assert "error" not in us and "error" not in cn
    assert cn["sensitivity_anchor"]["wacc"] < us["sensitivity_anchor"]["wacc"]
    assert cn["intrinsic_value"] > us["intrinsic_value"]
