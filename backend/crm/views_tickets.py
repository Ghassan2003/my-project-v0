"""
Ticket and SLA Policy API views for the CRM module.
Handles support tickets, ticket comments, SLA policies, ticket assignment and resolution.
"""

import logging

from rest_framework import generics, status, filters, views
from rest_framework.response import Response
from django.db.models import Count
from django.utils import timezone

from core.decorators import PermissionRequiredMixin

from .models import SLAPolicy, Ticket, TicketComment
from .serializers import (
    SLAPolicyListSerializer,
    SLAPolicyCreateSerializer,
    SLAPolicyUpdateSerializer,
    TicketListSerializer,
    TicketCreateSerializer,
    TicketUpdateSerializer,
    TicketDetailSerializer,
    TicketAssignSerializer,
    TicketResolveSerializer,
    TicketCommentListSerializer,
    TicketCommentCreateSerializer,
)

logger = logging.getLogger(__name__)


# =============================================
# SLA Policy Views
# =============================================

class SLAPolicyListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List SLA policies. POST: Create an SLA policy (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'description']
    ordering_fields = ['name', 'priority', 'first_response_time', 'resolution_time', 'is_active', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return SLAPolicyCreateSerializer
        return SLAPolicyListSerializer

    def get_queryset(self):
        queryset = SLAPolicy.objects.annotate(
            tickets_count=Count('tickets')
        )
        # Filter by priority
        priority = self.request.query_params.get('priority')
        if priority:
            queryset = queryset.filter(priority=priority)
        # Filter by active status
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            queryset = queryset.filter(is_active=is_active.lower() == 'true')
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        sla_policy = serializer.save()
        return Response({
            'message': 'تم إنشاء سياسة SLA بنجاح',
            'sla_policy': SLAPolicyListSerializer(sla_policy).data,
        }, status=status.HTTP_201_CREATED)


class SLAPolicyDetailView(PermissionRequiredMixin, generics.RetrieveUpdateAPIView):
    """GET: SLA policy details. PUT/PATCH: Update SLA policy (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return SLAPolicyUpdateSerializer
        return SLAPolicyListSerializer

    def get_queryset(self):
        return SLAPolicy.objects.annotate(
            tickets_count=Count('tickets')
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        sla_policy = serializer.save()
        return Response({
            'message': 'تم تحديث سياسة SLA بنجاح',
            'sla_policy': SLAPolicyListSerializer(sla_policy).data,
        })


class SLAPolicyDeleteView(PermissionRequiredMixin, views.APIView):
    """DELETE: Delete an SLA policy (admin only)."""
    permission_module = 'crm'
    permission_action = 'delete'


    def delete(self, request, pk):
        try:
            sla_policy = SLAPolicy.objects.get(pk=pk)
        except SLAPolicy.DoesNotExist:
            return Response(
                {'error': 'سياسة SLA غير موجودة'},
                status=status.HTTP_404_NOT_FOUND,
            )
        sla_policy.delete()
        return Response({'message': 'تم حذف سياسة SLA بنجاح'})


# =============================================
# Ticket Views
# =============================================

class TicketListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List support tickets with filtering. POST: Create a ticket (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['ticket_number', 'subject', 'description', 'contact__first_name', 'contact__last_name']
    ordering_fields = ['ticket_number', 'subject', 'status', 'priority', 'category', 'assigned_to', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return TicketCreateSerializer
        return TicketListSerializer

    def get_queryset(self):
        queryset = Ticket.objects.select_related(
            'contact', 'company', 'assigned_to', 'sla_policy'
        ).annotate(
            comments_count=Count('comments')
        )
        # Filter by status
        ticket_status = self.request.query_params.get('status')
        if ticket_status:
            queryset = queryset.filter(status=ticket_status)
        # Filter by priority
        priority = self.request.query_params.get('priority')
        if priority:
            queryset = queryset.filter(priority=priority)
        # Filter by category
        category = self.request.query_params.get('category')
        if category:
            queryset = queryset.filter(category=category)
        # Filter by assigned user
        assigned_to = self.request.query_params.get('assigned_to')
        if assigned_to:
            queryset = queryset.filter(assigned_to_id=assigned_to)
        # Filter by company
        company = self.request.query_params.get('company')
        if company:
            queryset = queryset.filter(company_id=company)
        # Filter by SLA policy
        sla_policy = self.request.query_params.get('sla_policy')
        if sla_policy:
            queryset = queryset.filter(sla_policy_id=sla_policy)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ticket = serializer.save(created_by=request.user)
        return Response({
            'message': 'تم إنشاء تذكرة الدعم بنجاح',
            'ticket': TicketListSerializer(ticket).data,
        }, status=status.HTTP_201_CREATED)


class TicketDetailView(PermissionRequiredMixin, generics.RetrieveUpdateAPIView):
    """GET: Full ticket details with comments. PUT/PATCH: Update ticket (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return TicketUpdateSerializer
        return TicketDetailSerializer

    def get_queryset(self):
        return Ticket.objects.select_related(
            'contact', 'company', 'assigned_to', 'sla_policy', 'created_by'
        ).prefetch_related(
            'comments__created_by'
        ).annotate(
            comments_count=Count('comments')
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        ticket = serializer.save()
        return Response({
            'message': 'تم تحديث تذكرة الدعم بنجاح',
            'ticket': TicketDetailSerializer(ticket).data,
        })


class TicketDeleteView(PermissionRequiredMixin, views.APIView):
    """DELETE: Delete a support ticket (admin only)."""
    permission_module = 'crm'
    permission_action = 'delete'


    def delete(self, request, pk):
        try:
            ticket = Ticket.objects.get(pk=pk)
        except Ticket.DoesNotExist:
            return Response(
                {'error': 'تذكرة الدعم غير موجودة'},
                status=status.HTTP_404_NOT_FOUND,
            )
        ticket.delete()
        return Response({'message': 'تم حذف تذكرة الدعم بنجاح'})


class TicketAssignView(PermissionRequiredMixin, views.APIView):
    """POST: Assign a ticket to a user (admin only)."""
    permission_module = 'crm'
    permission_action = 'edit'


    def post(self, request, pk):
        try:
            ticket = Ticket.objects.select_related(
                'contact', 'company', 'assigned_to', 'sla_policy'
            ).get(pk=pk)
        except Ticket.DoesNotExist:
            return Response(
                {'error': 'تذكرة الدعم غير موجودة'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = TicketAssignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        from users.models import User
        try:
            user = User.objects.get(pk=serializer.validated_data['assigned_to'])
        except User.DoesNotExist:
            return Response(
                {'error': 'المستخدم غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        ticket.assigned_to = user
        if not ticket.first_response_at:
            ticket.first_response_at = timezone.now()
        ticket.save()

        return Response({
            'message': 'تم تسند التذكرة بنجاح',
            'ticket': TicketDetailSerializer(ticket).data,
        })


class TicketResolveView(PermissionRequiredMixin, views.APIView):
    """POST: Resolve a support ticket (admin only)."""
    permission_module = 'crm'
    permission_action = 'edit'


    def post(self, request, pk):
        try:
            ticket = Ticket.objects.select_related(
                'contact', 'company', 'assigned_to', 'sla_policy'
            ).get(pk=pk)
        except Ticket.DoesNotExist:
            return Response(
                {'error': 'تذكرة الدعم غير موجودة'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if ticket.status in ('resolved', 'closed'):
            return Response(
                {'error': 'هذه التذكرة تم حلها أو إغلاقها مسبقاً'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = TicketResolveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        ticket.status = 'resolved'
        ticket.resolution = serializer.validated_data['resolution']
        ticket.resolved_at = timezone.now()
        ticket.save()

        return Response({
            'message': 'تم حل التذكرة بنجاح',
            'ticket': TicketDetailSerializer(ticket).data,
        })


# =============================================
# Ticket Comment Views
# =============================================

class TicketCommentListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List ticket comments. POST: Add a comment (admin only)."""
    permission_module = 'crm'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['created_at']
    ordering = ['created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return TicketCommentCreateSerializer
        return TicketCommentListSerializer

    def get_queryset(self):
        ticket_id = self.kwargs.get('ticket_id')
        queryset = TicketComment.objects.select_related('created_by').filter(
            ticket_id=ticket_id
        )
        # Filter internal comments only
        is_internal = self.request.query_params.get('is_internal')
        if is_internal is not None:
            queryset = queryset.filter(is_internal=is_internal.lower() == 'true')
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = serializer.save(
            created_by=request.user,
            ticket_id=self.kwargs['ticket_id'],
        )
        return Response({
            'message': 'تم إضافة التعليق بنجاح',
            'comment': TicketCommentListSerializer(comment).data,
        }, status=status.HTTP_201_CREATED)
