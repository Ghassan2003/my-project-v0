"""
URL patterns for the CRM module.
"""

from django.urls import path

# Import from split view modules for explicit dependency tracking
from .views_contacts import (
    CompanyListView,
    CompanyDetailView,
    CompanyContactsView,
    CompanyStatsView,
    ContactListView,
    ContactDetailView,
)
from .views_leads import (
    LeadListView,
    LeadDetailView,
    LeadDetailWithActivitiesView,
    LeadChangeStatusView,
    LeadConvertToCustomerView,
    LeadScoringView,
    LeadScoreDetailView,
)
from .views_activities import (
    LeadActivityListView,
    LeadActivityCompleteView,
    CampaignListView,
    CampaignDetailView,
    CampaignChangeStatusView,
    CampaignActivityListView,
    CustomerSegmentListView,
    CustomerSegmentDetailView,
)
from .views_pipelines import (
    PipelineFunnelView,
    SalesForecastView,
    SalesStageAnalyticsView,
    TopRepsView,
    LeadSourceDistributionView,
)
from .views_opportunities import (
    QuotationListView,
    QuotationDetailView,
    QuotationDeleteView,
    QuotationConvertView,
)
from .views_reports import (
    CRMStatsView,
    CRMExportView,
    TicketStatsView,
    CommissionStatsView,
)
from .views_tickets import (
    SLAPolicyListView,
    SLAPolicyDetailView,
    SLAPolicyDeleteView,
    TicketListView,
    TicketDetailView,
    TicketDeleteView,
    TicketAssignView,
    TicketResolveView,
    TicketCommentListView,
)
from .views_commissions import (
    CommissionListView,
    CommissionDetailView,
    CommissionDeleteView,
)

urlpatterns = [
    # CRM Stats
    path('stats/', CRMStatsView.as_view(), name='crm-stats'),

    # Companies / Accounts
    path('companies/', CompanyListView.as_view(), name='crm-companies'),
    path('companies/<int:pk>/', CompanyDetailView.as_view(), name='crm-company-detail'),
    path('companies/<int:pk>/contacts/', CompanyContactsView.as_view(), name='crm-company-contacts'),
    path('companies/<int:pk>/stats/', CompanyStatsView.as_view(), name='crm-company-stats'),

    # Contacts
    path('contacts/', ContactListView.as_view(), name='crm-contacts'),
    path('contacts/<int:pk>/', ContactDetailView.as_view(), name='crm-contact-detail'),

    # Leads / Opportunities
    path('leads/', LeadListView.as_view(), name='crm-leads'),
    path('leads/<int:pk>/', LeadDetailView.as_view(), name='crm-lead-detail'),
    path('leads/<int:pk>/detail/', LeadDetailWithActivitiesView.as_view(), name='crm-lead-detail-with-activities'),
    path('leads/<int:pk>/change-status/', LeadChangeStatusView.as_view(), name='crm-lead-change-status'),
    path('leads/<int:pk>/score/', LeadScoreDetailView.as_view(), name='lead-score-detail'),
    path('leads/scoring/recalculate/', LeadScoringView.as_view(), name='lead-scoring-recalculate'),

    # Lead Activities
    path('leads/<int:pk>/activities/', LeadActivityListView.as_view(), name='crm-lead-activities'),
    path('leads/activities/<int:pk>/complete/', LeadActivityCompleteView.as_view(), name='crm-lead-activity-complete'),

    # Customer Segments
    path('segments/', CustomerSegmentListView.as_view(), name='crm-segments'),
    path('segments/<int:pk>/', CustomerSegmentDetailView.as_view(), name='crm-segment-detail'),

    # Campaigns
    path('campaigns/', CampaignListView.as_view(), name='crm-campaigns'),
    path('campaigns/<int:pk>/', CampaignDetailView.as_view(), name='crm-campaign-detail'),
    path('campaigns/<int:pk>/change-status/', CampaignChangeStatusView.as_view(), name='crm-campaign-change-status'),

    # Campaign Activities
    path('campaigns/<int:pk>/activities/', CampaignActivityListView.as_view(), name='crm-campaign-activities'),

    # Export
    path('export/', CRMExportView.as_view(), name='crm-export'),

    # Lead Conversion
    path('leads/<int:pk>/convert/', LeadConvertToCustomerView.as_view(), name='crm-lead-convert'),

    # Pipeline Funnel
    path('pipeline/funnel/', PipelineFunnelView.as_view(), name='crm-pipeline-funnel'),

    # Sales Forecast
    path('sales-forecast/', SalesForecastView.as_view(), name='crm-sales-forecast'),

    # Sales Stage Analytics
    path('sales-stage-analytics/', SalesStageAnalyticsView.as_view(), name='crm-sales-stage-analytics'),

    # SLA Policies
    path('sla-policies/', SLAPolicyListView.as_view(), name='crm-sla-policies'),
    path('sla-policies/<int:pk>/', SLAPolicyDetailView.as_view(), name='crm-sla-policy-detail'),
    path('sla-policies/<int:pk>/delete/', SLAPolicyDeleteView.as_view(), name='crm-sla-policy-delete'),

    # Tickets
    path('tickets/', TicketListView.as_view(), name='crm-tickets'),
    path('tickets/<int:pk>/', TicketDetailView.as_view(), name='crm-ticket-detail'),
    path('tickets/<int:pk>/delete/', TicketDeleteView.as_view(), name='crm-ticket-delete'),
    path('tickets/<int:pk>/assign/', TicketAssignView.as_view(), name='crm-ticket-assign'),
    path('tickets/<int:pk>/resolve/', TicketResolveView.as_view(), name='crm-ticket-resolve'),
    path('ticket-stats/', TicketStatsView.as_view(), name='crm-ticket-stats'),

    # Ticket Comments
    path('tickets/<int:ticket_id>/comments/', TicketCommentListView.as_view(), name='crm-ticket-comments'),

    # Quotations
    path('quotations/', QuotationListView.as_view(), name='crm-quotations'),
    path('quotations/<int:pk>/', QuotationDetailView.as_view(), name='crm-quotation-detail'),
    path('quotations/<int:pk>/delete/', QuotationDeleteView.as_view(), name='crm-quotation-delete'),
    path('quotations/<int:pk>/convert/', QuotationConvertView.as_view(), name='crm-quotation-convert'),

    # Top Reps
    path('top-reps/', TopRepsView.as_view(), name='crm-top-reps'),

    # Lead Sources
    path('lead-sources/', LeadSourceDistributionView.as_view(), name='crm-lead-sources'),

    # Commissions
    path('commissions/', CommissionListView.as_view(), name='crm-commissions'),
    path('commissions/<int:pk>/', CommissionDetailView.as_view(), name='crm-commission-detail'),
    path('commissions/<int:pk>/delete/', CommissionDeleteView.as_view(), name='crm-commission-delete'),
    path('commission-stats/', CommissionStatsView.as_view(), name='crm-commission-stats'),
]