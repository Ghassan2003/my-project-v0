"""Sales revenue forecasting using neural networks and fallback models."""
import logging
import time
import pandas as pd
import numpy as np
from statsmodels.tsa.holtwinters import ExponentialSmoothing

from analytics.services.data_extractor import get_monthly_sales
from analytics.services.forecasting.base import (
    train_test_split_time_series, evaluate_forecast,
    save_model_metrics, save_forecast_results
)
from analytics.services.forecasting.neural import safe_train_and_forecast, fit_mlp_series, predict_future

logger = logging.getLogger(__name__)


def run_sales_forecast(months_ahead=6):
    """Run sales forecasting and save results.
    Uses a neural network for monthly forecasting when sufficient data exists.
    Falls back to Holt-Winters or simple growth when needed.
    """
    start_time = time.time()
    logger.info("Starting sales forecast...")

    df = get_monthly_sales()
    if len(df) < 4:
        logger.warning("Insufficient data for sales forecast (need at least 4 months)")
        return {'status': 'insufficient_data', 'records': len(df)}

    df = df.rename(columns={'month': 'ds', 'total_amount': 'y'})
    df = df.set_index('ds')
    df = df.resample('MS').sum().fillna(0)

    train, test = train_test_split_time_series(df.reset_index(), 'ds', 'y', test_ratio=0.15)
    train_series = train.set_index('ds')['y']

    model_name = 'MLP Neural Forecast'
    forecast = None
    lower = None
    upper = None

    if len(train_series) >= 8:
        try:
            lag_count = min(12, max(2, len(train_series) - 2))
            forecast_values = safe_train_and_forecast(train_series, horizon=months_ahead, n_lags=lag_count)
            if forecast_values is not None:
                forecast = pd.Series(forecast_values, index=pd.date_range(
                    start=df.index[-1] + pd.DateOffset(months=1),
                    periods=months_ahead,
                    freq='MS'
                ))
                std_err = train_series.diff().abs().mean() or train_series.std()
                lower = forecast - 1.96 * std_err
                upper = forecast + 1.96 * std_err
            else:
                raise ValueError('Neural forecast unstable or insufficient data')
        except Exception as exc:
            logger.warning('Neural forecast failed: %s; falling back to Holt-Winters', exc)
            model_name = 'Holt-Winters Fallback'
            forecast, lower, upper = _holt_winters_forecast(train_series, months_ahead)
    else:
        model_name = 'Holt-Winters Fallback'
        forecast, lower, upper = _holt_winters_forecast(train_series, months_ahead)

    forecast_df = pd.DataFrame({
        'ds': forecast.index,
        'yhat': forecast.values,
        'yhat_lower': lower.values,
        'yhat_upper': upper.values,
    })

    metrics = {}

    save_forecast_results('sales', 'monthly', forecast_df)

    duration_ms = int((time.time() - start_time) * 1000)
    save_model_metrics(
        model_type='sales_forecast',
        model_version=model_name.lower().replace(' ', '_'),
        training_samples=len(train),
        duration_ms=duration_ms,
        metrics_dict=metrics
    )

    logger.info("Sales forecast complete: %d predictions, %s, %dms", len(forecast_df), model_name, duration_ms)

    return {
        'status': 'success',
        'model': model_name,
        'predictions': len(forecast_df),
        'metrics': metrics,
        'duration_ms': duration_ms
    }


def _holt_winters_forecast(train_series, months_ahead):
    try:
        if len(train_series) >= 12:
            model = ExponentialSmoothing(
                train_series,
                trend='add',
                seasonal='add',
                seasonal_periods=12,
                damped_trend=True
            )
        else:
            model = ExponentialSmoothing(
                train_series,
                trend='add',
                seasonal=None,
                damped_trend=True
            )
        fitted = model.fit(optimized=True)
        forecast = fitted.forecast(steps=months_ahead)
        residuals = train_series - fitted.fittedvalues
        std_err = residuals.std()
        lower = forecast - 1.96 * std_err
        upper = forecast + 1.96 * std_err
        return forecast, lower, upper
    except Exception as exc:
        avg_growth = train_series.pct_change().dropna().mean()
        last_value = train_series.iloc[-1]
        forecast_values = []
        val = last_value
        for _ in range(months_ahead):
            val = val * (1 + avg_growth) if not np.isnan(avg_growth) else val * 1.1
            forecast_values.append(val)
        forecast = pd.Series(forecast_values, index=pd.date_range(
            start=train_series.index[-1] + pd.DateOffset(months=1),
            periods=months_ahead,
            freq='MS'
        ))
        std_err = train_series.std()
        lower = forecast - 1.96 * std_err
        upper = forecast + 1.96 * std_err
        return forecast, lower, upper
