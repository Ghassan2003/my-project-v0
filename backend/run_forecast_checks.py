import os
import sys

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings_legacy')

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import django
django.setup()

from analytics.services.forecasting.sales_forecast import run_sales_forecast
from analytics.services.forecasting.demand_forecast import run_demand_forecast
from analytics.services.forecasting.cashflow_forecast import run_cashflow_forecast

print('=== run_sales_forecast() ===')
result1 = run_sales_forecast()
print(result1)

print('=== run_demand_forecast() ===')
result2 = run_demand_forecast()
print(result2)

print('=== run_cashflow_forecast() ===')
result3 = run_cashflow_forecast()
print(result3)
