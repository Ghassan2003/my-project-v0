"""
Commission API views for the CRM module.
Handles commission CRUD operations.
"""

import logging

from rest_framework import generics, status, filters, views
from rest_framework.response import Response

from core.decorators import PermissionRequiredMixin

from .models import Commission
from .serializers import (
    CommissionListSerializer,
    CommissionCreateSerializer,
    CommissionUpdateSerializer,
)

logger = logging.getLogger(__name__)


class CommissionListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List commissions. POST: Create a commission (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['reference_number', 'salesperson__username', 'salesperson__first_name', 'salesperson__last_name']
    ordering_fields = ['salesperson', 'sale_type', 'status', 'commission_amount', 'period_year', 'period_month', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CommissionCreateSerializer
        return CommissionListSerializer

    def get_queryset(self):
        queryset = Commission.objects.select_related('salesperson')
        # Filter by status
        commission_status = self.request.query_params.get('status')
        if commission_status:
            queryset = queryset.filter(status=commission_status)
        # Filter by salesperson
        salesperson = self.request.query_params.get('salesperson')
        if salesperson:
            queryset = queryset.filter(salesperson_id=salesperson)
        # Filter by sale type
        sale_type = self.request.query_params.get('sale_type')
        if sale_type:
            queryset = queryset.filter(sale_type=sale_type)
        # Filter by period
        period_month = self.request.query_params.get('period_month')
        if period_month:
            queryset = queryset.filter(period_month=period_month)
        period_year = self.request.query_params.get('period_year')
        if period_year:
            queryset = queryset.filter(period_year=period_year)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        commission = serializer.save()
        return Response({
            'message': 'تم إنشاء العمولة بنجاح',
            'commission': CommissionListSerializer(commission).data,
        }, status=status.HTTP_201_CREATED)


class CommissionDetailView(PermissionRequiredMixin, generics.RetrieveUpdateAPIView):
    """GET: Commission details. PUT/PATCH: Update commission (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return CommissionUpdateSerializer
        return CommissionListSerializer

    def get_queryset(self):
        return Commission.objects.select_related('salesperson')

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        commission = serializer.save()
        return Response({
            'message': 'تم تحديث العمولة بنجاح',
            'commission': CommissionListSerializer(commission).data,
        })


class CommissionDeleteView(PermissionRequiredMixin, views.APIView):
    """DELETE: Delete a commission (admin only)."""
    permission_module = 'crm'
    permission_action = 'delete'


    def delete(self, request, pk):
        try:
            commission = Commission.objects.get(pk=pk)
        except Commission.DoesNotExist:
            return Response(
                {'error': 'العمولة غير موجودة'},
                status=status.HTTP_404_NOT_FOUND,
            )
        commission.delete()
        return Response({'message': 'تم حذف العمولة بنجاح'})
