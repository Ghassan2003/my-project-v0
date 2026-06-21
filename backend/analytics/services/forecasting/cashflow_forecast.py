"""Cash flow forecasting using neural network models."""
import logging
import time
import pandas as pd
import numpy as np

from analytics.services.data_extractor import get_cashflow_data
from analytics.services.forecasting.base import (
    save_model_metrics, save_forecast_results
)
from analytics.services.forecasting.neural import fit_mlp_series, predict_future

logger = logging.getLogger(__name__)


def _is_valid_forecast(forecast_df, series):
    if forecast_df is None or forecast_df.empty:
        return False

    values = forecast_df['yhat'].to_numpy(dtype=float)
    if not np.all(np.isfinite(values)):
        return False

    threshold = max(abs(series).max() * 1000, 1e8)
    return np.all(np.abs(values) < threshold)


def _fallback_cashflow_forecast(series, months_ahead):
    last_value = float(series.iloc[-1])
    avg_change = series.pct_change().replace([np.inf, -np.inf], 0).fillna(0).mean()
    if np.isnan(avg_change):
        avg_change = 0.0

    values = []
    for _ in range(months_ahead):
        last_value = last_value * (1 + float(avg_change))
        values.append(last_value)

    forecast = pd.Series(
        values,
        index=pd.date_range(
            start=series.index[-1] + pd.DateOffset(months=1),
            periods=months_ahead,
            freq='MS'
        )
    )
    std_err = series.diff().abs().mean() or series.std()
    lower = forecast - 1.96 * std_err
    upper = forecast + 1.96 * std_err

    return pd.DataFrame({
        'ds': forecast.index,
        'yhat': forecast.values,
        'yhat_lower': lower.values,
        'yhat_upper': upper.values,
    })


def _forecast_component(series, months_ahead=6, n_lags=8):
    if len(series) < 4:
        return None

    effective_lags = min(n_lags, max(2, len(series) - 2))
    try:
        model_bundle = fit_mlp_series(series, n_lags=effective_lags)
        if model_bundle is not None:
            forecast_df = _build_cashflow_forecast(series, model_bundle, months_ahead)
            if _is_valid_forecast(forecast_df, series):
                return forecast_df
            logger.warning('Cashflow neural forecast unstable for component %s, using fallback', series.name)
        else:
            logger.warning('Cashflow neural training produced no model for %s', series.name)
    except Exception as exc:
        logger.warning('Cashflow neural forecast failed for component %s: %s', series.name, exc)

    return _fallback_cashflow_forecast(series, months_ahead)


def _build_cashflow_forecast(series, model_bundle, months_ahead):
    forecast_values = predict_future(model_bundle, series.values, horizon=months_ahead)
    forecast = pd.Series(
        forecast_values,
        index=pd.date_range(
            start=series.index[-1] + pd.DateOffset(months=1),
            periods=months_ahead,
            freq='MS'
        )
    )
    std_err = series.diff().abs().mean() or series.std()
    lower = forecast - 1.96 * std_err
    upper = forecast + 1.96 * std_err

    return pd.DataFrame({
        'ds': forecast.index,
        'yhat': forecast.values,
        'yhat_lower': lower.values,
        'yhat_upper': upper.values,
    })


def run_cashflow_forecast(months_ahead=6):
    """Run cash flow forecasting."""
    start_time = time.time()
    logger.info("Starting cash flow forecast...")

    df = get_cashflow_data()

    if len(df) < 4:
        logger.warning("Insufficient data for cash flow forecast")
        return {'status': 'insufficient_data', 'records': len(df)}

    df = df.rename(columns={'month': 'ds'})
    df = df.set_index('ds')
    df = df.resample('MS').sum().fillna(0)

    results = {}
    for col in ['inflow', 'outflow', 'net']:
        series = df[col]
        forecast_df = _forecast_component(series, months_ahead=months_ahead)
        if forecast_df is not None:
            save_forecast_results('cashflow', 'monthly', forecast_df, entity_name=col)
            results[col] = len(forecast_df)
        else:
            results[col] = 0

    duration_ms = int((time.time() - start_time) * 1000)
    logger.info("Cash flow forecast complete: %s, %dms", results, duration_ms)

    return {
        'status': 'success',
        'components': results,
        'duration_ms': duration_ms
    }
