"""
URL patterns for the Sales module.
"""

from django.urls import path
from .views import (
    # Product views
    ProductListView,
    ProductDetailView,
    CustomerListView,
    CustomerDetailView,
    CustomerSoftDeleteView,
    SalesOrderListView,
    SalesOrderDetailView,
    SalesOrderCreateView,
    SalesOrderStatusView,
    SalesOrderUpdateView,
    SalesOrderDeleteView,
    SalesStatsView,
    CustomerExportView,
    SalesOrderExportView,
    # Sales Return views
    SalesReturnListView,
    SalesReturnDetailView,
    SalesReturnProcessView,
    SalesReturnUpdateView,
    # Delivery Order views
    DeliveryOrderListView,
    DeliveryOrderDetailView,
    DeliveryOrderStatusView,
    DeliveryOrderUpdateView,
)

urlpatterns = [
    # Product catalog
    path('products/', ProductListView.as_view(), name='product-list'),
    path('products/<int:pk>/', ProductDetailView.as_view(), name='product-detail'),

    # Sales statistics
    path('stats/', SalesStatsView.as_view(), name='sales-stats'),

    # Customer CRUD
    path('customers/', CustomerListView.as_view(), name='customer-list'),
    path('customers/<int:pk>/', CustomerDetailView.as_view(), name='customer-detail'),
    path('customers/<int:pk>/soft-delete/', CustomerSoftDeleteView.as_view(), name='customer-soft-delete'),

    # Sales Order operations
    path('orders/', SalesOrderListView.as_view(), name='order-list'),
    path('orders/create/', SalesOrderCreateView.as_view(), name='order-create'),
    path('orders/<int:pk>/', SalesOrderDetailView.as_view(), name='order-detail'),
    path('orders/<int:pk>/change-status/', SalesOrderStatusView.as_view(), name='order-change-status'),
    path('orders/<int:pk>/update/', SalesOrderUpdateView.as_view(), name='order-update'),
    path('orders/<int:pk>/delete/', SalesOrderDeleteView.as_view(), name='order-delete'),

    # Sales Returns
    path('returns/', SalesReturnListView.as_view(), name='return-list'),
    path('returns/<int:pk>/', SalesReturnDetailView.as_view(), name='return-detail'),
    path('returns/<int:pk>/process/', SalesReturnProcessView.as_view(), name='return-process'),
    path('returns/<int:pk>/update/', SalesReturnUpdateView.as_view(), name='return-update'),

    # Delivery Orders
    path('deliveries/', DeliveryOrderListView.as_view(), name='delivery-list'),
    path('deliveries/<int:pk>/', DeliveryOrderDetailView.as_view(), name='delivery-detail'),
    path('deliveries/<int:pk>/status/', DeliveryOrderStatusView.as_view(), name='delivery-status'),
    path('deliveries/<int:pk>/update/', DeliveryOrderUpdateView.as_view(), name='delivery-update'),

    # Export
    path('customers/export/', CustomerExportView.as_view(), name='customer-export'),
    path('orders/export/', SalesOrderExportView.as_view(), name='order-export'),
]
