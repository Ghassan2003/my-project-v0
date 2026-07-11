"""
CRM views — barrel file for backward compatibility.
All views have been split into focused modules:
  - views_contacts.py: Companies and Contacts
  - views_leads.py: Leads/Opportunities
  - views_activities.py: Activities, Campaigns, Customer Segments
  - views_pipelines.py: Pipeline funnel and Sales analytics
  - views_opportunities.py: Quotations
  - views_reports.py: CRM stats, Export, Ticket/Commission stats
  - views_tickets.py: Tickets, SLA Policies, Comments
  - views_commissions.py: Commissions CRUD
"""

# Re-exports for backward compatibility
from .views_contacts import *  # noqa: F401, F403
from .views_leads import *  # noqa: F401, F403
from .views_activities import *  # noqa: F401, F403
from .views_pipelines import *  # noqa: F401, F403
from .views_opportunities import *  # noqa: F401, F403
from .views_reports import *  # noqa: F401, F403
from .views_tickets import *  # noqa: F401, F403
from .views_commissions import *  # noqa: F401, F403
