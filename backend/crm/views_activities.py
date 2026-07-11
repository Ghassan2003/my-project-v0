"""
Activity API views for the CRM module.
Handles lead activities, campaign activities, campaigns, and customer segments.
"""

import logging

from rest_framework import generics, status, filters, views
from rest_framework.response import Response
from django.db.models import Count

from core.decorators import PermissionRequiredMixin

from .models import (
    LeadActivity,
    CustomerSegment,
    Campaign,
    CampaignActivity,
)
from .serializers import (
    LeadActivityListSerializer,
    LeadActivityCreateSerializer,
    CustomerSegmentListSerializer,
    CustomerSegmentCreateSerializer,
    CustomerSegmentUpdateSerializer,
    CampaignListSerializer,
    CampaignCreateSerializer,
    CampaignUpdateSerializer,
    CampaignChangeStatusSerializer,
    CampaignActivityListSerializer,
    CampaignActivityCreateSerializer,
)

logger = logging.getLogger(__name__)


# =============================================
# Lead Activity Views
# =============================================

class LeadActivityListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List lead activities. POST: Create a lead activity (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['subject', 'description']
    ordering_fields = ['subject', 'activity_type', 'scheduled_at', 'completed', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return LeadActivityCreateSerializer
        return LeadActivityListSerializer

    def get_queryset(self):
        queryset = LeadActivity.objects.select_related('lead', 'completed_by')
        # Filter by lead (from URL pk first)
        lead = self.kwargs.get('pk')
        if lead:
            queryset = queryset.filter(lead_id=lead)
        elif self.request.query_params.get('lead'):
            queryset = queryset.filter(lead_id=self.request.query_params.get('lead'))
        # Filter by activity type
        activity_type = self.request.query_params.get('activity_type')
        if activity_type:
            queryset = queryset.filter(activity_type=activity_type)
        # Filter by completion status
        completed = self.request.query_params.get('completed')
        if completed is not None:
            queryset = queryset.filter(completed=completed.lower() == 'true')
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        activity = serializer.save()
        return Response({
            'message': 'تم إنشاء نشاط الفرصة بنجاح',
            'activity': LeadActivityListSerializer(activity).data,
        }, status=status.HTTP_201_CREATED)


class LeadActivityCompleteView(PermissionRequiredMixin, views.APIView):
    """POST: Mark a lead activity as completed (admin only)."""
    permission_module = 'crm'
    permission_action = 'edit'


    def post(self, request, pk):
        try:
            activity = LeadActivity.objects.select_related('lead', 'completed_by').get(pk=pk)
        except LeadActivity.DoesNotExist:
            return Response(
                {'error': 'نشاط الفرصة غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if activity.completed:
            return Response(
                {'error': 'هذا النشاط مكتمل مسبقاً'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        activity.completed = True
        activity.completed_by = request.user
        activity.save()

        return Response({
            'message': 'تم تحديد النشاط كمكتمل بنجاح',
            'activity': LeadActivityListSerializer(activity).data,
        })


# =============================================
# Customer Segment Views
# =============================================

class CustomerSegmentListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List customer segments. POST: Create a customer segment (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'description']
    ordering_fields = ['name', 'customer_count', 'discount_percentage', 'is_active', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CustomerSegmentCreateSerializer
        return CustomerSegmentListSerializer

    def get_queryset(self):
        queryset = CustomerSegment.objects.all()
        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        segment = serializer.save()
        return Response({
            'message': 'تم إنشاء شريحة العملاء بنجاح',
            'segment': CustomerSegmentListSerializer(segment).data,
        }, status=status.HTTP_201_CREATED)


class CustomerSegmentDetailView(PermissionRequiredMixin, generics.RetrieveUpdateDestroyAPIView):
    """GET: Customer segment details. PUT/PATCH: Update (admin only). DELETE: Delete (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit', 'delete': 'delete'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return CustomerSegmentUpdateSerializer
        return CustomerSegmentListSerializer

    def get_queryset(self):
        return CustomerSegment.objects.all()

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        segment = serializer.save()
        return Response({
            'message': 'تم تحديث شريحة العملاء بنجاح',
            'segment': CustomerSegmentListSerializer(segment).data,
        })

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# =============================================
# Campaign Views
# =============================================

class CampaignListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List marketing campaigns. POST: Create a campaign (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'description', 'target_audience']
    ordering_fields = ['name', 'campaign_type', 'status', 'start_date', 'budget', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CampaignCreateSerializer
        return CampaignListSerializer

    def get_queryset(self):
        queryset = Campaign.objects.select_related('assigned_to').annotate(
            activities_count=Count('activities')
        )
        # Filter by status
        campaign_status = self.request.query_params.get('status')
        if campaign_status:
            queryset = queryset.filter(status=campaign_status)
        # Filter by campaign type
        campaign_type = self.request.query_params.get('campaign_type')
        if campaign_type:
            queryset = queryset.filter(campaign_type=campaign_type)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        campaign = serializer.save()
        return Response({
            'message': 'تم إنشاء الحملة التسويقية بنجاح',
            'campaign': CampaignListSerializer(campaign).data,
        }, status=status.HTTP_201_CREATED)


class CampaignDetailView(PermissionRequiredMixin, generics.RetrieveUpdateAPIView):
    """GET: Campaign details. PUT/PATCH: Update campaign (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return CampaignUpdateSerializer
        return CampaignListSerializer

    def get_queryset(self):
        return Campaign.objects.select_related('assigned_to')

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        campaign = serializer.save()
        return Response({
            'message': 'تم تحديث الحملة التسويقية بنجاح',
            'campaign': CampaignListSerializer(campaign).data,
        })


class CampaignChangeStatusView(PermissionRequiredMixin, views.APIView):
    """POST: Change campaign status (admin only)."""
    permission_module = 'crm'
    permission_action = 'edit'


    def post(self, request, pk):
        try:
            campaign = Campaign.objects.select_related('assigned_to').get(pk=pk)
        except Campaign.DoesNotExist:
            return Response(
                {'error': 'الحملة التسويقية غير موجودة'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = CampaignChangeStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        campaign.status = serializer.validated_data['status']
        campaign.save()

        return Response({
            'message': 'تم تغيير حالة الحملة التسويقية بنجاح',
            'campaign': CampaignListSerializer(campaign).data,
        })


# =============================================
# Campaign Activity Views
# =============================================

class CampaignActivityListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List campaign activities. POST: Create a campaign activity (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['description']
    ordering_fields = ['activity_type', 'activity_date', 'created_at']
    ordering = ['-activity_date']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CampaignActivityCreateSerializer
        return CampaignActivityListSerializer

    def get_queryset(self):
        queryset = CampaignActivity.objects.select_related('campaign', 'contact')
        # Filter by campaign (from URL pk first)
        campaign = self.kwargs.get('pk')
        if campaign:
            queryset = queryset.filter(campaign_id=campaign)
        elif self.request.query_params.get('campaign'):
            queryset = queryset.filter(campaign_id=self.request.query_params.get('campaign'))
        # Filter by activity type
        activity_type = self.request.query_params.get('activity_type')
        if activity_type:
            queryset = queryset.filter(activity_type=activity_type)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        activity = serializer.save()
        return Response({
            'message': 'تم إنشاء نشاط الحملة بنجاح',
            'activity': CampaignActivityListSerializer(activity).data,
        }, status=status.HTTP_201_CREATED)
