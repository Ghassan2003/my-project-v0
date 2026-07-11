"""
Contact and Company API views for the CRM module.
Handles company/account CRUD, contact CRUD, company contacts listing, and company stats.
"""

import logging

from rest_framework import generics, status, filters, views
from rest_framework.response import Response
from django.db.models import Sum, Count, Value, Q
from django.db.models.functions import Coalesce
from django.db.models.fields import DecimalField

from core.decorators import PermissionRequiredMixin

from .models import Company, Contact, Lead
from .serializers import (
    CompanyListSerializer,
    CompanyCreateSerializer,
    CompanyUpdateSerializer,
    CompanyDetailSerializer,
    ContactListSerializer,
    ContactCreateSerializer,
    ContactUpdateSerializer,
    ContactDetailSerializer,
    CompanyStatsSerializer,
)

logger = logging.getLogger(__name__)


# =============================================
# Company / Account Views
# =============================================

class CompanyListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List companies with filtering. POST: Create a company (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'name_en', 'industry', 'city', 'country', 'email', 'phone']
    ordering_fields = ['name', 'company_type', 'industry', 'city', 'country', 'annual_revenue', 'employee_count', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CompanyCreateSerializer
        return CompanyListSerializer

    def get_queryset(self):
        queryset = Company.objects.select_related('assigned_to').annotate(
            contacts_count=Count('contacts')
        )
        # Filter by company type
        company_type = self.request.query_params.get('company_type')
        if company_type:
            queryset = queryset.filter(company_type=company_type)
        # Filter by industry
        industry = self.request.query_params.get('industry')
        if industry:
            queryset = queryset.filter(industry__icontains=industry)
        # Filter by city
        city = self.request.query_params.get('city')
        if city:
            queryset = queryset.filter(city__icontains=city)
        # Filter by country
        country = self.request.query_params.get('country')
        if country:
            queryset = queryset.filter(country__icontains=country)
        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')
        # Filter by assigned user
        assigned_to = self.request.query_params.get('assigned_to')
        if assigned_to:
            queryset = queryset.filter(assigned_to_id=assigned_to)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        company = serializer.save()
        return Response({
            'message': 'تم إنشاء الشركة بنجاح',
            'company': CompanyDetailSerializer(company).data,
        }, status=status.HTTP_201_CREATED)


class CompanyDetailView(PermissionRequiredMixin, generics.RetrieveUpdateDestroyAPIView):
    """GET: Company details. PUT/PATCH: Update company (admin only). DELETE: Delete company (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit', 'delete': 'delete'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return CompanyUpdateSerializer
        return CompanyDetailSerializer

    def get_queryset(self):
        return Company.objects.select_related('assigned_to').annotate(
            contacts_count=Count('contacts')
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        company = serializer.save()
        return Response({
            'message': 'تم تحديث الشركة بنجاح',
            'company': CompanyDetailSerializer(company).data,
        })

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.is_active = False
        instance.save(update_fields=['is_active', 'updated_at'])
        return Response(status=status.HTTP_204_NO_CONTENT)


class CompanyContactsView(PermissionRequiredMixin, generics.ListAPIView):
    """GET: List contacts belonging to a specific company."""
    permission_module = 'crm'
    permission_action = 'view'

    serializer_class = ContactListSerializer

    def get_queryset(self):
        company_id = self.kwargs.get('pk')
        return Contact.objects.filter(
            company_account_id=company_id
        ).select_related('assigned_to', 'company_account').order_by('-created_at')


class CompanyStatsView(PermissionRequiredMixin, views.APIView):
    """GET: Stats for a specific company (total leads, won deals, revenue)."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request, pk):
        try:
            company = Company.objects.get(pk=pk)
        except Company.DoesNotExist:
            return Response(
                {'error': 'الشركة غير موجودة'},
                status=status.HTTP_404_NOT_FOUND,
            )

        # Contact IDs belonging to the company
        contact_ids = Contact.objects.filter(
            company_account=company
        ).values_list('id', flat=True)

        leads = Lead.objects.filter(contact_id__in=contact_ids)

        total_leads = leads.count()
        won_deals = leads.filter(status='won').count()
        lost_deals = leads.filter(status='lost').count()
        total_revenue = leads.filter(status='won').aggregate(
            total=Coalesce(
                Sum('value'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        )['total']
        active_pipeline_value = leads.filter(
            status__in=('new', 'contacted', 'qualified', 'proposal', 'negotiation')
        ).aggregate(
            total=Coalesce(
                Sum('value'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        )['total']

        stats_data = {
            'company_id': company.id,
            'company_name': company.name,
            'total_contacts': len(contact_ids),
            'total_leads': total_leads,
            'won_deals': won_deals,
            'lost_deals': lost_deals,
            'total_revenue': total_revenue,
            'active_pipeline_value': active_pipeline_value,
        }

        serializer = CompanyStatsSerializer(stats_data)
        return Response(serializer.data)


# =============================================
# Contact Views
# =============================================

class ContactListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List contacts. POST: Create a contact (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['first_name', 'last_name', 'email', 'company', 'phone', 'mobile']
    ordering_fields = ['first_name', 'last_name', 'company', 'status', 'source', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ContactCreateSerializer
        return ContactListSerializer

    def get_queryset(self):
        queryset = Contact.objects.select_related('assigned_to', 'company_account')
        # Filter by status
        contact_status = self.request.query_params.get('status')
        if contact_status:
            queryset = queryset.filter(status=contact_status)
        # Filter by source
        source = self.request.query_params.get('source')
        if source:
            queryset = queryset.filter(source=source)
        # Filter by assigned user
        assigned_to = self.request.query_params.get('assigned_to')
        if assigned_to:
            queryset = queryset.filter(assigned_to_id=assigned_to)
        # Filter by company/account
        company_account = self.request.query_params.get('company_account')
        if company_account:
            queryset = queryset.filter(company_account_id=company_account)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        contact = serializer.save()
        return Response({
            'message': 'تم إنشاء جهة الاتصال بنجاح',
            'contact': ContactListSerializer(contact).data,
        }, status=status.HTTP_201_CREATED)


class ContactDetailView(PermissionRequiredMixin, generics.RetrieveUpdateDestroyAPIView):
    """GET: Contact details. PUT/PATCH: Update contact (admin only). DELETE: Delete contact (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit', 'delete': 'delete'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return ContactUpdateSerializer
        return ContactDetailSerializer

    def get_queryset(self):
        return Contact.objects.select_related('assigned_to', 'company_account')

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        contact = serializer.save()
        return Response({
            'message': 'تم تحديث جهة الاتصال بنجاح',
            'contact': ContactDetailSerializer(contact).data,
        })

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.status = 'inactive'
        instance.save(update_fields=['status', 'updated_at'])
        return Response(status=status.HTTP_204_NO_CONTENT)