"""Product demand forecasting using neural networks."""
import logging
import time
import pandas as pd
import numpy as np

from analytics.services.data_extractor import get_product_demand
from analytics.services.forecasting.base import (
    evaluate_forecast, save_model_metrics, save_forecast_results
)
from analytics.services.forecasting.neural import safe_train_and_forecast, fit_mlp_series, predict_future

logger = logging.getLogger(__name__)


def _forecast_product(demand_series, weeks_ahead=12):
    """Forecast demand for a single product using a neural model."""
    if len(demand_series) < 8:
        return None, None

    demand_series = demand_series.asfreq('W').fillna(0)
    try:
        lag_count = min(8, max(2, len(demand_series) - 2))
        forecast_values = safe_train_and_forecast(demand_series, horizon=weeks_ahead, n_lags=lag_count)
        if forecast_values is None:
            raise ValueError('Neural forecast unstable or insufficient data')

        forecast = pd.Series(forecast_values, index=pd.date_range(
            start=demand_series.index[-1] + pd.DateOffset(weeks=1),
            periods=weeks_ahead,
            freq='W'
        ))
        std_err = demand_series.diff().abs().mean() or demand_series.std()
        lower = forecast - 1.96 * std_err
        upper = forecast + 1.96 * std_err
        return pd.DataFrame({
            'ds': forecast.index,
            'yhat': forecast.values,
            'yhat_lower': lower.values,
            'yhat_upper': upper.values,
        }), None
    except Exception as exc:
        logger.warning('Demand neural forecast failed: %s', exc)
        return None, None


def run_demand_forecast(top_n=20, weeks_ahead=12):
    """Run demand forecasting for top products."""
    start_time = time.time()
    logger.info("Starting demand forecast for top %d products...", top_n)

    df = get_product_demand(top_n=top_n)
    if df.empty:
        logger.warning("No demand data available")
        return {'status': 'insufficient_data'}

    total_predictions = 0
    forecasted_products = 0

    for product_name in df['product_name'].unique():
        product_df = df[df['product_name'] == product_name].copy()
        demand_series = product_df.set_index('week')['quantity']

        forecast_df, model_bundle = _forecast_product(demand_series, weeks_ahead)
        if forecast_df is not None:
            save_forecast_results(
                'demand', 'weekly', forecast_df,
                entity_id=None, entity_name=str(product_name)
            )
            total_predictions += len(forecast_df)
            forecasted_products += 1

    duration_ms = int((time.time() - start_time) * 1000)
    logger.info("Demand forecast complete: %d predictions for top %d products, %dms", total_predictions, top_n, duration_ms)

    return {
        'status': 'success',
        'products_forecasted': forecasted_products,
        'total_predictions': total_predictions,
        'duration_ms': duration_ms
    }
