"""ERP System URL Configuration - Phase 5.
Routes API endpoints to their respective apps.
"""

from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    # Django admin panel
    path('admin/', admin.site.urls),

    # Versioned API endpoints
    path('api/v1/', include('core.urls_api')),
    path('api/v1/', include('core.urls_reports')),
    path('api/v1/', include('core.urls_system')),
]

if settings.DEBUG:
    urlpatterns += [
        # DRF login/logout (optional, for browsable API)
        path('api-auth/', include('rest_framework.urls')),
    ]

if settings.DEBUG:
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
