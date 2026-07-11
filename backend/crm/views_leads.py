"""
Lead / Opportunity API views for the CRM module.
Handles lead CRUD, status changes, scoring, conversion to customer, and detail with activities.
"""

import logging

from django.db import transaction as db_transaction
from rest_framework import generics, status, filters, views
from rest_framework.response import Response

from core.decorators import PermissionRequiredMixin

from .models import Lead
from .serializers import (
    LeadListSerializer,
    LeadCreateSerializer,
    LeadUpdateSerializer,
    LeadChangeStatusSerializer,
    LeadDetailWithActivitiesSerializer,
    LeadConvertSerializer,
    LeadScoreDetailSerializer,
)

logger = logging.getLogger(__name__)


# =============================================
# Lead / Opportunity CRUD Views
# =============================================

class LeadListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List sales leads/opportunities with filtering. POST: Create a lead (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'contact__first_name', 'contact__last_name', 'contact__company']
    ordering_fields = ['title', 'value', 'probability', 'status', 'pipeline_stage', 'expected_close_date', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return LeadCreateSerializer
        return LeadListSerializer

    def get_queryset(self):
        queryset = Lead.objects.select_related('contact', 'assigned_to')
        # Filter by status
        lead_status = self.request.query_params.get('status')
        if lead_status:
            queryset = queryset.filter(status=lead_status)
        # Filter by pipeline stage
        pipeline_stage = self.request.query_params.get('pipeline_stage')
        if pipeline_stage:
            queryset = queryset.filter(pipeline_stage=pipeline_stage)
        # Filter by assigned user
        assigned_to = self.request.query_params.get('assigned_to')
        if assigned_to:
            queryset = queryset.filter(assigned_to_id=assigned_to)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        lead = serializer.save()
        return Response({
            'message': 'تم إنشاء فرصة البيع بنجاح',
            'lead': LeadListSerializer(lead).data,
        }, status=status.HTTP_201_CREATED)


class LeadDetailView(PermissionRequiredMixin, generics.RetrieveUpdateAPIView):
    """GET: Lead details. PUT/PATCH: Update lead (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return LeadUpdateSerializer
        return LeadListSerializer

    def get_queryset(self):
        return Lead.objects.select_related('contact', 'assigned_to')

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        lead = serializer.save()
        return Response({
            'message': 'تم تحديث فرصة البيع بنجاح',
            'lead': LeadListSerializer(lead).data,
        })


class LeadDetailWithActivitiesView(PermissionRequiredMixin, views.APIView):
    """GET: Full lead details with all activities and timeline."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request, pk):
        try:
            lead = Lead.objects.select_related(
                'contact', 'contact__company_account', 'assigned_to'
            ).prefetch_related(
                'activities__completed_by'
            ).get(pk=pk)
        except Lead.DoesNotExist:
            return Response(
                {'error': 'فرصة البيع غير موجودة'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = LeadDetailWithActivitiesSerializer(lead)
        return Response(serializer.data)


class LeadChangeStatusView(PermissionRequiredMixin, views.APIView):
    """POST: Change lead status (admin only)."""
    permission_module = 'crm'
    permission_action = 'edit'


    def post(self, request, pk):
        try:
            lead = Lead.objects.select_related('contact', 'assigned_to').get(pk=pk)
        except Lead.DoesNotExist:
            return Response(
                {'error': 'فرصة البيع غير موجودة'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = LeadChangeStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data['status']
        pipeline_stage = serializer.validated_data.get('pipeline_stage')
        lost_reason = serializer.validated_data.get('lost_reason', '')

        # Validate status transitions
        valid_transitions = {
            'new': ['contacted', 'qualified', 'lost'],
            'contacted': ['qualified', 'proposal', 'lost'],
            'qualified': ['proposal', 'negotiation', 'lost'],
            'proposal': ['negotiation', 'won', 'lost'],
            'negotiation': ['won', 'lost'],
            'won': [],
            'lost': [],
        }
        allowed = valid_transitions.get(lead.status, [])
        if new_status not in allowed:
            return Response(
                {'error': f'لا يمكن الانتقال من "{lead.get_status_display()}" إلى "{dict(Lead.STATUS_CHOICES).get(new_status, new_status)}"'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        lead.status = new_status
        if pipeline_stage:
            lead.pipeline_stage = pipeline_stage
        if new_status == 'lost':
            lead.lost_reason = lost_reason
            if not pipeline_stage:
                lead.pipeline_stage = 'closed_lost'
        if new_status == 'won' and not pipeline_stage:
            lead.pipeline_stage = 'closed_won'
        lead.save()

        return Response({
            'message': 'تم تغيير حالة فرصة البيع بنجاح',
            'lead': LeadListSerializer(lead).data,
        })


# =============================================
# Lead Conversion
# =============================================

class LeadConvertToCustomerView(PermissionRequiredMixin, views.APIView):
    """POST: Convert a lead to a customer (admin only)."""
    permission_module = 'crm'
    permission_action = 'edit'


    def post(self, request, pk):
        try:
            lead = Lead.objects.select_related('contact', 'contact__company_account', 'assigned_to').get(pk=pk)
        except Lead.DoesNotExist:
            return Response(
                {'error': 'فرصة البيع غير موجودة'},
                status=status.HTTP_404_NOT_FOUND,
            )

        # Validate convertibility
        serializer = LeadConvertSerializer(data={}, context={'lead': lead})
        serializer.is_valid(raise_exception=True)

        # Prevent duplicate conversion
        if lead.status == 'won':
            return Response(
                {'error': 'تم تحويل فرصة البيع بالفعل'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with db_transaction.atomic():
            # Create a new customer from contact data
            from sales.models import Customer

            # Extract city/country from the CRM contact's company_account
            city = ''
            country = ''
            if hasattr(lead, 'contact') and lead.contact and hasattr(lead.contact, 'company_account') and lead.contact.company_account:
                city = getattr(lead.contact.company_account, 'city', '') or ''
                country = getattr(lead.contact.company_account, 'country', '') or ''

            customer = Customer.objects.create(
                name=f'{lead.contact.first_name} {lead.contact.last_name}'.strip(),
                email=lead.contact.email or '',
                phone=lead.contact.phone or lead.contact.mobile or '',
                address=city,
                city=city,
                country=country,
            )

            # Update lead status to "won"
            if lead.status != 'won':
                lead.status = 'won'
                lead.pipeline_stage = 'closed_won'
                lead.save(update_fields=['status', 'pipeline_stage', 'updated_at'])

        return Response({
            'message': 'تم تحويل فرصة البيع إلى عميل بنجاح',
            'customer': {
                'id': customer.id,
                'name': customer.name,
                'email': customer.email,
                'phone': customer.phone,
                'is_active': customer.is_active,
                'created_at': customer.created_at,
            },
            'lead': LeadListSerializer(lead).data,
        }, status=status.HTTP_201_CREATED)


# =============================================
# Lead Scoring
# =============================================

class LeadScoringView(PermissionRequiredMixin, views.APIView):
    """POST: Recalculate scores for all leads."""
    permission_module = 'crm'
    permission_action = 'view'


    def post(self, request):
        updated = 0
        for lead in Lead.objects.select_related('contact__company_account').iterator():
            lead.lead_score = 0  # Force recalculation
            lead.save(force_recalculate_score=True)
            updated += 1
        return Response({'message': f'تم تحديث درجات {updated} عميل محتمل بنجاح', 'updated_count': updated})


class LeadScoreDetailView(PermissionRequiredMixin, views.APIView):
    """GET: Detailed score breakdown for a specific lead."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request, pk):
        try:
            lead = Lead.objects.select_related('contact', 'assigned_to').get(pk=pk)
            serializer = LeadScoreDetailSerializer(lead)
            return Response(serializer.data)
        except Lead.DoesNotExist:
            return Response({'error': 'الفرصة غير موجودة'}, status=status.HTTP_404_NOT_FOUND)
