import os
os.environ['DJANGO_SETTINGS_MODULE'] = 'core.settings'
import django
django.setup()
from analytics.services.data_extractor import get_cashflow_data
from analytics.services.forecasting.cashflow_forecast import _forecast_component

cashflow = get_cashflow_data().rename(columns={'month': 'ds'}).set_index('ds').resample('MS').sum().fillna(0)
print('CASHFLOW DF')
print(cashflow)
print('dtypes', cashflow.dtypes)

for col in ['inflow', 'outflow', 'net']:
    series = cashflow[col]
    print('---', col, 'len', len(series), 'dtype', series.dtype)
    forecast_df = _forecast_component(series, months_ahead=6)
    print('forecast_df is None?', forecast_df is None)
    if forecast_df is not None:
        print(forecast_df)
        print('forecast dtypes', forecast_df.dtypes)
        print('yhat sample', forecast_df['yhat'].tolist())
        print('lower sample', forecast_df['yhat_lower'].tolist())
        print('upper sample', forecast_df['yhat_upper'].tolist())
