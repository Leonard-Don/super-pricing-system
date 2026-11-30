"""
资产定价 support helpers
提取统计计算、结果解读和摘要生成逻辑，降低主引擎文件复杂度。
"""

from __future__ import annotations

import warnings
from datetime import datetime, timedelta
from typing import Any, Dict, Optional

import numpy as np
import pandas as pd
from scipy import stats as scipy_stats

from src.data.data_manager import DataManager
from src.data.providers.tushare_provider import TushareProvider


DEFAULT_FACTOR_PREMIA = {
    "market": 0.06,
    "size": 0.02,
    "value": 0.03,
}

FACTOR_PREMIUM_BOUNDS = {
    "market": (-0.12, 0.18),
    "size": (-0.08, 0.08),
    "value": (-0.08, 0.08),
}

# 按市场切换的因子估算参数。
#
# 资产定价引擎服务 A 股与美股两个市场：CAPM / FF 因子回归必须用标的所属
# 市场的指数与无风险利率，否则把 A 股收益回归到 S&P 500 得到的 beta/alpha
# 毫无金融意义。
#
# - ``market_index`` 是市场组合 (Mkt) 的代理指数代码。美股用 ``^GSPC``
#   (S&P 500)；A 股用沪深300 (CSI 300)。``DataManager.get_historical_data``
#   把 ``000300.SS`` 经 Yahoo provider 解析为沪深300 —— 与 ``^GSPC`` 同一条
#   取数路径，无需新增 provider。
# - ``risk_free_daily`` 是日频无风险利率，锚定各自 10 年期国债收益率
#   (美债 ~4% / 中国国债 ~2.5%) 再除以 252 个交易日，与 valuation_model 的
#   ``MARKET_PARAMS`` 口径一致。
MARKET_FACTOR_PARAMS: Dict[str, Dict[str, Any]] = {
    "US": {
        "market_index": "^GSPC",
        "index_label": "S&P 500",
        "risk_free_daily": 0.05 / 252,
    },
    "CN": {
        "market_index": "000300.SS",
        "index_label": "沪深300 (CSI 300)",
        "risk_free_daily": 0.025 / 252,
    },
}

_CN_MARKET_SUFFIXES = (".ss", ".sh", ".sz", ".bj")


def normalize_pricing_symbol(symbol: str) -> str:
    """Use the pricing provider's ticker spelling for mainland exchange aliases."""
    token = str(symbol or "").strip().upper()
    ts_code = TushareProvider.normalize_ts_code(token)
    if ts_code is None:
        return token
    return ts_code.removesuffix(".SH") + ".SS" if ts_code.endswith(".SH") else ts_code


def pricing_currency_symbol(symbol: str) -> str:
    ticker = symbol.strip().upper()
    if ticker == "^HSI" or ticker.endswith(".HK"):
        return "HK$"
    return "¥" if TushareProvider.normalize_ts_code(ticker) else "$"


def detect_market(symbol: str) -> str:
    """按代码形态判断标的所属市场：A 股返回 ``"CN"``，其余返回 ``"US"``。

    改编自 ``src.analytics.valuation_model._detect_market``。A 股代码带沪深/北交所
    后缀 (``600519.SH``、``000001.SZ``) 或为纯数字代码 (``600519``)；美股为字母
    代码 (``AAPL``、``^GSPC``)。港股 (``.HK``) 与无法识别的代码回退到 ``"US"`` ——
    资产定价引擎对它们只暴露美股因子集，但来源元数据会如实标注（见
    ``estimate_ff_factors``），不会冒充某个市场的官方因子库。
    """
    token = str(symbol or "").strip().lower()
    if token.endswith(_CN_MARKET_SUFFIXES):
        return "CN"
    core = token.split(".", 1)[0]
    if core and core.isdigit():
        return "CN"
    return "US"


def normalize_daily_index(data: pd.Series | pd.DataFrame) -> pd.Series | pd.DataFrame:
    """Normalize market time series to a tz-naive daily DatetimeIndex."""
    if data is None or data.empty:
        return data

    normalized = data.copy()
    index = pd.to_datetime(normalized.index)
    if getattr(index, "tz", None) is not None:
        index = index.tz_localize(None)
    normalized.index = index.normalize()
    return normalized.sort_index()


def period_to_days(period: str) -> int:
    """将 period 字符串转换为天数"""
    mapping = {"6mo": 180, "1y": 365, "2y": 730, "3y": 1095, "5y": 1825}
    return mapping.get(period, 365)


def read_fama_french_dataset(dataset: str, period: str) -> Dict[Any, pd.DataFrame]:
    """Read Kenneth French datasets while keeping third-party compatibility noise local."""
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", FutureWarning)
        warnings.filterwarnings(
            "ignore",
            message="distutils Version classes are deprecated.*",
            category=DeprecationWarning,
        )
        import pandas_datareader.data as web

        return web.DataReader(
            dataset,
            "famafrench",
            start=datetime.now() - timedelta(days=period_to_days(period)),
        )


def estimate_ff_factors(period: str, logger: Any, market: str = "US") -> pd.DataFrame:
    """市场感知的因子代理估算。

    用标的所属市场的指数代理 Mkt 因子：美股用 S&P 500，A 股用沪深300。SMB/HML
    仍由市场动量代理构造（中国市场没有可直接取数的官方 SMB/HML 因子集），但
    ``df.attrs["source"]`` 会如实写明所用市场，A 股因子绝不冒充美国
    Kenneth-French 因子库。

    Args:
        period: 估算窗口。
        logger: 日志器。
        market: ``"CN"`` (A 股) 或 ``"US"`` (美股，默认)。
    """
    params = MARKET_FACTOR_PARAMS.get(market, MARKET_FACTOR_PARAMS["US"])
    dm = DataManager()
    days = period_to_days(period)
    start = datetime.now() - timedelta(days=days)

    try:
        index_data = dm.get_historical_data(params["market_index"], start_date=start)
        if index_data.empty:
            return pd.DataFrame()

        mkt_rf = index_data["close"].pct_change().dropna()
        rf = params["risk_free_daily"]
        short_momentum = mkt_rf.rolling(5, min_periods=1).mean()
        medium_momentum = mkt_rf.rolling(20, min_periods=1).mean()
        long_momentum = mkt_rf.rolling(60, min_periods=1).mean()
        smb_proxy = ((short_momentum - medium_momentum) * 0.6).clip(-0.02, 0.02)
        hml_proxy = ((medium_momentum - long_momentum) * -0.5).clip(-0.02, 0.02)

        df = pd.DataFrame({
            "Mkt-RF": mkt_rf - rf,
            "SMB": smb_proxy,
            "HML": hml_proxy,
            "RF": rf,
        }, index=mkt_rf.index)
        df = normalize_daily_index(df)
        df.attrs["source"] = {
            "type": "market_proxy",
            "label": f"{params['index_label']} 市场代理估算",
            "market": market,
            "is_proxy": True,
            "warning": (
                f"Mkt 因子取自 {params['index_label']}；"
                "SMB/HML 采用市场动量代理构造，结果仅供参考。"
            ),
        }

        logger.info(f"Using proxy FF factors (estimated, market={market})")
        return df
    except Exception as exc:
        logger.error(f"因子数据估算失败: {exc}")
        return pd.DataFrame()


def estimate_ff5_factors(period: str, logger: Any, market: str = "US") -> pd.DataFrame:
    """五因子代理估算，保证结果可复现并显式标注为代理值（市场感知）。"""
    params = MARKET_FACTOR_PARAMS.get(market, MARKET_FACTOR_PARAMS["US"])
    ff3 = estimate_ff_factors(period, logger, market=market)
    if ff3.empty:
        return pd.DataFrame()

    mkt_series = ff3["Mkt-RF"]
    short_term = mkt_series.rolling(5, min_periods=1).mean()
    long_term = mkt_series.rolling(40, min_periods=1).mean()
    rmw_proxy = ((long_term - short_term) * 0.35).clip(-0.015, 0.015)
    cma_proxy = ((short_term - long_term) * 0.25).clip(-0.015, 0.015)
    df = ff3.copy()
    df["RMW"] = rmw_proxy
    df["CMA"] = cma_proxy
    df.attrs["source"] = {
        "type": "market_proxy",
        "label": f"{params['index_label']} 五因子代理估算",
        "market": market,
        "is_proxy": True,
        "warning": (
            f"Mkt 因子取自 {params['index_label']}；"
            "SMB/HML/RMW/CMA 采用市场趋势代理构造，结果仅供研究参考。"
        ),
    }
    return df


def fetch_ff_factors(
    ff_cache: Dict[str, Any], period: str, logger: Any, market: str = "US"
) -> pd.DataFrame:
    """获取 Fama-French 三因子数据（市场感知），失败时回退到代理估算。

    Kenneth French Data Library 只发布美国因子。A 股 (``market="CN"``) 没有可
    直接取数的官方因子库，直接走市场感知的代理估算 —— 绝不把 A 股收益冒充为
    美国 Kenneth-French 因子集回归。
    """
    cache_key = f"ff3_{market}_{period}"
    if cache_key in ff_cache:
        cached = ff_cache[cache_key]
        if (datetime.now() - cached["ts"]).total_seconds() < 86400:
            return cached["data"]

    # Kenneth French 因子仅覆盖美国市场；A 股直接用市场感知的代理估算。
    if market != "US":
        df = estimate_ff_factors(period, logger, market=market)
        if not df.empty:
            ff_cache[cache_key] = {"data": df, "ts": datetime.now()}
        return df

    try:
        ff = read_fama_french_dataset("F-F_Research_Data_Factors_daily", period)
        df = ff[0] / 100.0
        df.index = pd.to_datetime(df.index)
        df = normalize_daily_index(df)
        df.attrs["source"] = {
            "type": "kenneth_french_library",
            "label": "Kenneth French Data Library",
            "market": "US",
            "is_proxy": False,
            "warning": "",
        }
        ff_cache[cache_key] = {"data": df, "ts": datetime.now()}
        logger.info(f"Fetched Fama-French factors: {len(df)} days")
        return df
    except Exception as exc:
        logger.warning(f"无法从 Kenneth French Library 获取因子数据: {exc}")
        return estimate_ff_factors(period, logger, market=market)


def fetch_ff5_factors(
    ff_cache: Dict[str, Any], period: str, logger: Any, market: str = "US"
) -> pd.DataFrame:
    """获取 Fama-French 五因子数据（市场感知），失败时回退到代理估算。"""
    cache_key = f"ff5_{market}_{period}"
    if cache_key in ff_cache:
        cached = ff_cache[cache_key]
        if (datetime.now() - cached["ts"]).total_seconds() < 86400:
            return cached["data"]

    # Kenneth French 因子仅覆盖美国市场；A 股直接用市场感知的代理估算。
    if market != "US":
        df = estimate_ff5_factors(period, logger, market=market)
        if not df.empty:
            ff_cache[cache_key] = {"data": df, "ts": datetime.now()}
        return df

    try:
        ff = read_fama_french_dataset("F-F_Research_Data_5_Factors_2x3_daily", period)
        df = ff[0] / 100.0
        df.index = pd.to_datetime(df.index)
        df = normalize_daily_index(df)
        df.attrs["source"] = {
            "type": "kenneth_french_library",
            "label": "Kenneth French 5-Factor Library",
            "market": "US",
            "is_proxy": False,
            "warning": "",
        }
        ff_cache[cache_key] = {"data": df, "ts": datetime.now()}
        return df
    except Exception as exc:
        logger.warning(f"无法从 Kenneth French Library 获取五因子数据: {exc}")
        return estimate_ff5_factors(period, logger, market=market)


def interpret_capm(alpha: float, beta: float, r2: float) -> Dict[str, str]:
    """CAPM 结果解读"""
    if alpha > 0.05:
        alpha_desc = "显著正Alpha，说明该股票相对市场有超额收益能力"
    elif alpha > 0:
        alpha_desc = "正Alpha，略跑赢市场基准"
    elif alpha > -0.05:
        alpha_desc = "负Alpha，略跑输市场基准"
    else:
        alpha_desc = "显著负Alpha，持续跑输市场"

    if beta > 1.5:
        beta_desc = "高Beta(>1.5)，波动远大于市场，进攻型股票"
    elif beta > 1:
        beta_desc = "Beta>1，波动略大于市场，具有一定攻击性"
    elif beta > 0.5:
        beta_desc = "Beta在0.5-1之间，波动小于市场，偏防御"
    else:
        beta_desc = "低Beta(<0.5)，波动远小于市场，防御型或特殊资产"

    if r2 > 0.7:
        r2_desc = "R²高，收益主要由市场系统性风险驱动"
    elif r2 > 0.4:
        r2_desc = "R²中等，市场因素解释部分收益波动"
    else:
        r2_desc = "R²低，收益主要由个股特质因素驱动"

    return {"alpha": alpha_desc, "beta": beta_desc, "r_squared": r2_desc}


def interpret_ff3(alpha: float, mkt: float, smb: float, hml: float) -> Dict[str, str]:
    """FF3 结果解读"""
    interpretations: Dict[str, str] = {}

    if mkt > 1.2:
        interpretations["market"] = "高市场敏感度，牛市跑赢、熊市跑输"
    elif mkt < 0.8:
        interpretations["market"] = "低市场敏感度，受大盘影响较小"
    else:
        interpretations["market"] = "市场敏感度适中，基本跟随大盘"

    if smb > 0.3:
        interpretations["size"] = "偏小盘风格，受小盘股溢价驱动"
    elif smb < -0.3:
        interpretations["size"] = "偏大盘风格，体现大盘股特征"
    else:
        interpretations["size"] = "规模因子暴露中性"

    if hml > 0.3:
        interpretations["value"] = "偏价值风格，受高账面市值比因子驱动"
    elif hml < -0.3:
        interpretations["value"] = "偏成长风格，表现类似低账面市值比股票"
    else:
        interpretations["value"] = "价值/成长风格中性"

    if alpha > 0.03:
        interpretations["alpha"] = "三因子模型下仍有显著正Alpha，存在额外收益来源"
    elif alpha < -0.03:
        interpretations["alpha"] = "三因子模型下Alpha为负，风险调整后表现不佳"
    else:
        interpretations["alpha"] = "Alpha接近零，收益可被三因子充分解释"

    return interpretations


def interpret_ff5(alpha: float, mkt: float, smb: float, hml: float, rmw: float, cma: float) -> Dict[str, str]:
    interpretations = interpret_ff3(alpha, mkt, smb, hml)
    if rmw > 0.2:
        interpretations["profitability"] = "盈利能力因子暴露为正，更接近高质量/高盈利企业特征"
    elif rmw < -0.2:
        interpretations["profitability"] = "盈利能力因子暴露为负，更接近低质量或盈利波动较大的企业"
    else:
        interpretations["profitability"] = "盈利能力因子暴露中性"

    if cma > 0.2:
        interpretations["investment"] = "投资因子暴露为正，更接近保守投资风格"
    elif cma < -0.2:
        interpretations["investment"] = "投资因子暴露为负，更接近激进扩张风格"
    else:
        interpretations["investment"] = "投资因子暴露中性"

    return interpretations


def generate_factor_summary(capm: Dict[str, Any], ff3: Dict[str, Any], ff5: Optional[Dict[str, Any]] = None) -> str:
    """生成因子模型分析摘要"""
    parts = []

    if "error" not in capm:
        beta = capm.get("beta", 1)
        alpha_pct = capm.get("alpha_pct", 0)
        if beta > 1:
            parts.append(f"Beta={beta:.2f}(高于市场)")
        else:
            parts.append(f"Beta={beta:.2f}(低于市场)")
        parts.append(f"CAPM Alpha={alpha_pct:.1f}%")

    if "error" not in ff3:
        loadings = ff3.get("factor_loadings", {})
        if loadings.get("size", 0) > 0.2:
            parts.append("偏小盘风格")
        elif loadings.get("size", 0) < -0.2:
            parts.append("偏大盘风格")
        if loadings.get("value", 0) > 0.2:
            parts.append("偏价值风格")
        elif loadings.get("value", 0) < -0.2:
            parts.append("偏成长风格")
        ff3_alpha = ff3.get("alpha_pct", 0)
        parts.append(f"FF3 Alpha={ff3_alpha:.1f}%")

    if ff5 and "error" not in ff5:
        loadings = ff5.get("factor_loadings", {})
        if abs(float(loadings.get("profitability", 0))) > 0.2:
            parts.append("盈利能力暴露显著")
        if abs(float(loadings.get("investment", 0))) > 0.2:
            parts.append("投资风格暴露显著")

    return "，".join(parts) if parts else "因子分析数据不足"


def factor_source_meta(ff_factors: pd.DataFrame) -> Dict[str, Any]:
    source = ff_factors.attrs.get("source", {}) if ff_factors is not None else {}
    return {
        "type": source.get("type", "unknown"),
        "label": source.get("label", "来源未知"),
        # 标的所属市场 (CN / US / unknown)。调用方据此确认 A 股因子绝不会
        # 被冒充为美国 Kenneth-French 因子集。
        "market": source.get("market", "unknown"),
        "is_proxy": bool(source.get("is_proxy")),
        "warning": source.get("warning", ""),
    }


def annualized_factor_premia(ff_factors: Optional[pd.DataFrame], trading_days: int = 252) -> Dict[str, Any]:
    """
    基于当前窗口的因子数据动态估算年化因子溢价。

    优先使用真实 Kenneth French 因子；若当前窗口数据不足或仅有代理值，则回退到长期默认假设。
    """
    source_meta = factor_source_meta(ff_factors)
    fallback = {
        "values": DEFAULT_FACTOR_PREMIA.copy(),
        "source": "long_term_defaults",
        "label": "长期默认因子溢价",
        "window_days": 0,
        "is_proxy": bool(source_meta.get("is_proxy")),
    }
    if ff_factors is None or ff_factors.empty or source_meta.get("is_proxy"):
        return fallback

    columns = {
        "market": "Mkt-RF",
        "size": "SMB",
        "value": "HML",
    }
    clean = ff_factors[[column for column in columns.values() if column in ff_factors.columns]].dropna()
    if len(clean) < 30:
        return fallback

    values = {}
    for key, column in columns.items():
        if column not in clean.columns:
            values[key] = DEFAULT_FACTOR_PREMIA[key]
            continue
        annualized = float(clean[column].mean() * trading_days)
        low, high = FACTOR_PREMIUM_BOUNDS[key]
        values[key] = float(np.clip(annualized, low, high))

    return {
        "values": values,
        "source": "rolling_realized_window",
        "label": "滚动窗口年化因子溢价",
        "window_days": int(len(clean)),
        "is_proxy": False,
    }


def safe_linear_prediction(design_matrix: np.ndarray, coeffs: np.ndarray) -> np.ndarray:
    matrix = np.asarray(design_matrix, dtype=np.float64)
    weights = np.asarray(coeffs, dtype=np.float64)
    with np.errstate(over="ignore", invalid="ignore", divide="ignore"):
        predicted = matrix @ weights
    return np.nan_to_num(predicted, nan=0.0, posinf=0.0, neginf=0.0)


def safe_regression_metrics(
    y: np.ndarray,
    design_matrix: np.ndarray,
    coeffs: np.ndarray,
) -> tuple[np.ndarray, np.ndarray, float]:
    target = np.nan_to_num(np.asarray(y, dtype=np.float64), nan=0.0, posinf=0.0, neginf=0.0)
    predicted = safe_linear_prediction(design_matrix, coeffs)
    residuals = np.nan_to_num(target - predicted, nan=0.0, posinf=0.0, neginf=0.0)
    ss_res = float(np.sum(residuals ** 2))
    centered = target - float(target.mean()) if target.size else target
    ss_tot = float(np.sum(centered ** 2))
    r_squared = 1 - ss_res / ss_tot if ss_tot > 0 else 0.0
    return predicted, residuals, float(np.clip(r_squared, -1.0, 1.0))


def ols_statistics(y: np.ndarray, design_matrix: np.ndarray, coeffs: np.ndarray) -> Dict[str, Any]:
    _, residuals, _ = safe_regression_metrics(y, design_matrix, coeffs)
    sample_size = len(y)
    param_count = design_matrix.shape[1]
    degrees_of_freedom = max(sample_size - param_count, 1)
    sigma_squared = float(np.sum(residuals ** 2) / degrees_of_freedom)

    xtx_inv = np.linalg.pinv(design_matrix.T @ design_matrix)
    standard_errors = np.sqrt(np.clip(np.diag(sigma_squared * xtx_inv), a_min=1e-12, a_max=None))
    t_stats = np.divide(coeffs, standard_errors, out=np.zeros_like(coeffs), where=standard_errors > 0)
    p_values = 2 * (1 - scipy_stats.t.cdf(np.abs(t_stats), degrees_of_freedom))
    lagged = residuals[:-1]
    shifted = residuals[1:]
    autocorr = float(np.corrcoef(lagged, shifted)[0, 1]) if len(residuals) > 2 and np.std(residuals) > 0 else 0.0
    durbin_watson = float(np.sum(np.diff(residuals) ** 2) / np.sum(residuals ** 2)) if np.sum(residuals ** 2) > 0 else 0.0

    return {
        "standard_errors": standard_errors,
        "t_stats": t_stats,
        "p_values": p_values,
        "residual_diagnostics": {
            "autocorr_lag1": round(autocorr, 4),
            "durbin_watson": round(durbin_watson, 4),
        },
    }


def empty_asset_pricing_result(reason: str) -> Dict[str, Any]:
    return {
        "symbol": "",
        "period": "",
        "data_points": 0,
        "capm": {"error": reason},
        "fama_french": {"error": reason},
        "fama_french_five_factor": {"error": reason},
        "attribution": {"error": reason},
        "summary": reason,
    }
