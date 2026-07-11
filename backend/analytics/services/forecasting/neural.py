import logging

"""Neural forecasting helpers for analytics.

Uses scikit-learn's MLPRegressor to train lightweight neural networks on
univariate time series data.
"""

import numpy as np
from sklearn.neural_network import MLPRegressor
from sklearn.preprocessing import StandardScaler

logger = logging.getLogger(__name__)


def _build_supervised(series, n_lags):
    values = np.asarray(series, dtype=float)
    if len(values) <= n_lags:
        return None, None

    X, y = [], []
    for i in range(n_lags, len(values)):
        X.append(values[i - n_lags:i])
        y.append(values[i])

    return np.asarray(X, dtype=float), np.asarray(y, dtype=float)


def fit_mlp_series(series, n_lags=12, hidden_layer_sizes=(64, 32), max_iter=1000):
    """Train an MLP on a univariate time series."""
    X, y = _build_supervised(series, n_lags)
    if X is None or len(X) < 2:
        return None

    x_scaler = StandardScaler()
    y_scaler = StandardScaler()
    X_scaled = x_scaler.fit_transform(X)
    y_scaled = y_scaler.fit_transform(y.reshape(-1, 1)).ravel()

    use_early_stopping = len(X) >= 20
    validation_fraction = 0.1 if len(X) >= 40 else 0.05
    model = MLPRegressor(
        hidden_layer_sizes=hidden_layer_sizes,
        activation='relu',
        solver='adam',
        max_iter=max_iter,
        early_stopping=use_early_stopping,
        validation_fraction=validation_fraction,
        n_iter_no_change=20,
        tol=1e-4,
        random_state=42,
    )
    model.fit(X_scaled, y_scaled)

    return {
        'model': model,
        'x_scaler': x_scaler,
        'y_scaler': y_scaler,
        'n_lags': n_lags,
    }


def predict_future(model_bundle, history, horizon=6):
    """Forecast future values autoregressively from the trained model."""
    model = model_bundle['model']
    x_scaler = model_bundle['x_scaler']
    y_scaler = model_bundle['y_scaler']
    n_lags = model_bundle['n_lags']

    history_values = np.asarray(history, dtype=float)
    if len(history_values) < n_lags:
        raise ValueError('Not enough history to forecast')

    window = history_values[-n_lags:].copy()
    predictions = []
    for _ in range(horizon):
        x = window.reshape(1, -1)
        x_scaled = x_scaler.transform(x)
        y_scaled = model.predict(x_scaled)
        y_pred = y_scaler.inverse_transform(y_scaled.reshape(-1, 1)).ravel()[0]
        predictions.append(y_pred)
        window = np.roll(window, -1)
        window[-1] = y_pred

    return np.array(predictions, dtype=float)


def _is_stable_prediction(predictions, history, max_multiplier=1000):
    if predictions is None or len(predictions) == 0:
        return False
    predictions = np.asarray(predictions, dtype=float)
    if not np.all(np.isfinite(predictions)):
        return False

    history = np.asarray(history, dtype=float)
    history_scale = max(np.nanmax(np.abs(history)), 1.0)
    bound = max(history_scale * max_multiplier, 1e8)
    if np.any(np.abs(predictions) > bound):
        return False

    return True


def safe_train_and_forecast(series, horizon=6, n_lags=12):
    """Train a neural model and forecast future points, returning None on failure."""
    model_bundle = fit_mlp_series(series, n_lags=n_lags)
    if model_bundle is None:
        return None

    try:
        predictions = predict_future(model_bundle, series, horizon=horizon)
    except Exception as e:
        logger.debug('Neural prediction failed: %s', e, exc_info=True)
        return None

    if not _is_stable_prediction(predictions, series):
        return None

    return predictions
