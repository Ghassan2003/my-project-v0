"""Report routing helpers for RIADAH ERP."""

from django.urls import path
from core import views as core_views

urlpatterns = [
    path('reports/pdf/<str:module>/', core_views.PDFReportView.as_view(), name='module-pdf-report'),
    path('reports/cash-flow/pdf/', core_views.CashFlowPDFView.as_view(), name='cash-flow-pdf'),
    path('reports/cash-flow/', core_views.CashFlowAPIView.as_view(), name='cash-flow-api'),
    path('reports/income-statement/enhanced/pdf/', core_views.EnhancedIncomeStatementPDFView.as_view(), name='enhanced-income-pdf'),
    path('reports/balance-sheet/enhanced/pdf/', core_views.EnhancedBalanceSheetPDFView.as_view(), name='enhanced-balance-pdf'),
    path('reports/sales-analytics/', core_views.SalesAnalyticsView.as_view(), name='sales-analytics'),
    path('reports/financial-analytics/', core_views.FinancialAnalyticsView.as_view(), name='financial-analytics'),
    path('reports/hr-analytics/', core_views.HRAnalyticsView.as_view(), name='hr-analytics'),
]
