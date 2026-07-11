"""
Quotation (Sales Opportunity) API views for the CRM module.
Handles quotation CRUD, deletion, and conversion to sales orders.
"""

import logging

from rest_framework import generics, status, filters, views
from rest_framework.response import Response
from django.db.models import Count

from core.decorators import PermissionRequiredMixin

from .models import Quotation
from .serializers import (
    QuotationListSerializer,
    QuotationCreateSerializer,
    QuotationUpdateSerializer,
    QuotationDetailSerializer,
)

logger = logging.getLogger(__name__)


class QuotationListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List quotations. POST: Create a quotation (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['quote_number', 'company__name', 'contact__first_name', 'contact__last_name']
    ordering_fields = ['quote_number', 'status', 'valid_until', 'total_amount', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return QuotationCreateSerializer
        return QuotationListSerializer

    def get_queryset(self):
        queryset = Quotation.objects.select_related(
            'company', 'contact', 'lead', 'created_by'
        ).annotate(
            items_count=Count('items')
        )
        # Filter by status
        quote_status = self.request.query_params.get('status')
        if quote_status:
            queryset = queryset.filter(status=quote_status)
        # Filter by company
        company = self.request.query_params.get('company')
        if company:
            queryset = queryset.filter(company_id=company)
        # Filter by conversion to sales order
        converted = self.request.query_params.get('converted_to_order')
        if converted is not None:
            queryset = queryset.filter(converted_to_order=converted.lower() == 'true')
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        quotation = serializer.save()
        return Response({
            'message': 'تم إنشاء عرض السعر بنجاح',
            'quotation': QuotationListSerializer(quotation).data,
        }, status=status.HTTP_201_CREATED)


class QuotationDetailView(PermissionRequiredMixin, generics.RetrieveUpdateAPIView):
    """GET: Full quotation details with items. PUT/PATCH: Update quotation (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return QuotationUpdateSerializer
        return QuotationDetailSerializer

    def get_queryset(self):
        return Quotation.objects.select_related(
            'company', 'contact', 'lead', 'created_by'
        ).prefetch_related(
            'items'
        ).annotate(
            items_count=Count('items')
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        quotation = serializer.save()
        return Response({
            'message': 'تم تحديث عرض السعر بنجاح',
            'quotation': QuotationDetailSerializer(quotation).data,
        })


class QuotationDeleteView(PermissionRequiredMixin, views.APIView):
    """DELETE: Delete a quotation (admin only)."""
    permission_module = 'crm'
    permission_action = 'delete'


    def delete(self, request, pk):
        try:
            quotation = Quotation.objects.get(pk=pk)
        except Quotation.DoesNotExist:
            return Response(
                {'error': 'عرض السعر غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )
        quotation.delete()
        return Response({'message': 'تم حذف عرض السعر بنجاح'})


class QuotationConvertView(PermissionRequiredMixin, views.APIView):
    """POST: Convert a quotation to a sales order (admin only)."""
    permission_module = 'crm'
    permission_action = 'edit'


    def post(self, request, pk):
        try:
            quotation = Quotation.objects.select_related(
                'company', 'contact', 'lead', 'created_by'
            ).get(pk=pk)
        except Quotation.DoesNotExist:
            return Response(
                {'error': 'عرض السعر غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if quotation.converted_to_order:
            return Response(
                {'error': 'تم تحويل هذا العرض إلى أمر بيع مسبقاً'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if quotation.status not in ('accepted', 'sent'):
            return Response(
                {'error': 'يمكن تحويل العروض المقبولة أو المرسلة فقط'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        quotation.converted_to_order = True
        quotation.status = 'accepted'
        quotation.save()

        return Response({
            'message': 'تم تحويل عرض السعر إلى أمر بيع بنجاح',
            'quotation': QuotationDetailSerializer(quotation).data,
        })
