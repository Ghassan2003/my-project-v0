"""System route groupings for RIADAH ERP."""

from django.urls import path
from core import views as core_views

urlpatterns = [
    path('health/', core_views.HealthCheckView.as_view(), name='system-health'),
    path('system/info/', core_views.SystemInfoView.as_view(), name='system-info'),
    path('system/backup/', core_views.SystemBackupView.as_view(), name='system-backup'),
]
