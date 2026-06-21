"""API route groupings for RIADAH ERP."""

from django.urls import path, include
from core import views as core_views

urlpatterns = [
    path('dashboard/stats/', core_views.DashboardStatsView.as_view(), name='dashboard-stats'),
    path('dashboard/live-stats/', core_views.DashboardLiveStatsView.as_view(), name='dashboard-live-stats'),
    path('auth/', include('users.urls')),
    path('sales/', include('sales.urls')),
    path('purchases/', include('purchases.urls')),
    path('accounting/', include('accounting.urls')),
    path('hr/', include('hr.urls')),
    path('documents/', include('documents.urls')),
    path('projects/', include('projects.urls')),
    path('notifications/', include('notifications.urls')),
    path('audit-log/', include('auditlog.urls')),
    path('maintenance/', include('maintenance.urls')),
    path('videos/', include('videos.urls')),
    path('payroll/', include('payroll.urls')),
    path('invoicing/', include('invoicing.urls')),
    path('pos/', include('pos.urls')),
    path('payments/', include('payments.urls')),
    path('attachments/', include('attachments.urls')),
    path('tenders/', include('tenders.urls')),
    path('import-export/', include('importexport.urls')),
    path('equip-maint/', include('equipmaint.urls')),
    path('crm/', include('crm.urls')),
    path('analytics/', include('analytics.urls')),
    path('chatbot/', include('chatbot.urls')),
    path('startup-finance/', include('startup_finance.urls')),
]
