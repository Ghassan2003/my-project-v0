"""
Train all 8 ML models and print results summary.
Runs synchronously (no Celery/Redis needed).
"""

import os, sys, time, logging, traceback

os.environ['DJANGO_SETTINGS_MODULE'] = 'core.settings.dev'
os.environ['DJANGO_SECRET_KEY'] = 'train'

import django
django.setup()

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(name)s] %(levelname)s: %(message)s')
logger = logging.getLogger('train_all')

# Track results
results = {}

def train_model(name, func, *args, **kwargs):
    """Run a single model training and track results."""
    print(f'\n{"="*60}')
    print(f'  🤖 Training: {name}')
    print(f'{"="*60}')
    start = time.time()
    try:
        result = func(*args, **kwargs)
        duration = int((time.time() - start) * 1000)
        result['duration_ms'] = duration
        results[name] = {'status': 'success', 'result': result}
        print(f'  ✅ {name} completed in {duration:,}ms')
        if isinstance(result, dict):
            for k, v in result.items():
                if k not in ('status',):
                    print(f'     • {k}: {v}')
        return result
    except Exception as e:
        duration = int((time.time() - start) * 1000)
        results[name] = {'status': 'error', 'error': str(e), 'duration_ms': duration}
        print(f'  ❌ {name} FAILED after {duration:,}ms: {e}')
        traceback.print_exc()
        return None


def main():
    total_start = time.time()
    print('╔' + '═'*60 + '╗')
    print('║  🧠 RIADAH ERP — ML Model Training Suite              ║')
    print('╚' + '═'*60 + '╝')

    # ── 1. Sales Forecast ──
    from analytics.services.forecasting.sales_forecast import run_sales_forecast
    train_model('تنبؤ المبيعات (Sales Forecast)', run_sales_forecast, months_ahead=6)

    # ── 2. Demand Forecast ──
    from analytics.services.forecasting.demand_forecast import run_demand_forecast
    train_model('تنبؤ الطلب (Demand Forecast)', run_demand_forecast, top_n=10, weeks_ahead=12)

    # ── 3. Cashflow Forecast ──
    from analytics.services.forecasting.cashflow_forecast import run_cashflow_forecast
    train_model('تنبؤ التدفق النقدي (Cashflow Forecast)', run_cashflow_forecast, months_ahead=6)

    # ── 4. Expense Anomaly Detection ──
    from analytics.services.anomaly.expense_anomaly import run_expense_anomaly
    train_model('كشف شذوذ المصروفات (Expense Anomaly)', run_expense_anomaly)

    # ── 5. Sales Anomaly Detection ──
    from analytics.services.anomaly.sales_anomaly import run_sales_anomaly
    train_model('كشف شذوذ المبيعات (Sales Anomaly)', run_sales_anomaly)

    # ── 6. Invoice Risk Classification ──
    from analytics.services.classification.invoice_risk import run_invoice_risk_classification
    train_model('تصنيف مخاطر الفواتير (Invoice Risk)', run_invoice_risk_classification)

    # ── 7. Customer Segmentation ──
    from analytics.services.clustering.customer_segmentation import run_customer_segmentation
    train_model('تجزئة العملاء RFM (Customer Segmentation)', run_customer_segmentation)

    # ── 8. Supplier Evaluation ──
    from analytics.services.clustering.supplier_evaluation import run_supplier_evaluation
    train_model('تقييم الموردين (Supplier Evaluation)', run_supplier_evaluation)

    # ── Summary ──
    total_duration = int((time.time() - total_start) * 1000)
    print(f'\n{"="*60}')
    print(f'  📊 TRAINING SUMMARY')
    print(f'{"="*60}')

    success_count = 0
    error_count = 0
    for name, info in results.items():
        status_icon = '✅' if info['status'] == 'success' else '❌'
        duration = info.get('duration_ms', 0)
        print(f'  {status_icon} {name:<45} {duration:>6,}ms')
        if info['status'] == 'success':
            success_count += 1
        else:
            error_count += 1

    print(f'{"─"*60}')
    print(f'  Total: {success_count + error_count} models | ✅ {success_count} success | ❌ {error_count} failed')
    print(f'  Total time: {total_duration:,}ms ({total_duration/1000:.1f}s)')
    print(f'{"="*60}')

    # DB counts
    from analytics.models import ForecastResult, AnomalyRecord, CustomerSegment, SupplierScore, ModelMetrics
    print(f'\n  📈 Database Records:')
    print(f'     Forecast Results:    {ForecastResult.objects.count()}')
    print(f'     Anomaly Records:     {AnomalyRecord.objects.count()}')
    print(f'     Customer Segments:  {CustomerSegment.objects.count()}')
    print(f'     Supplier Scores:     {SupplierScore.objects.count()}')
    print(f'     Model Metrics:       {ModelMetrics.objects.count()}')


if __name__ == '__main__':
    main()