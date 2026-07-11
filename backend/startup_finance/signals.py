"""Signals for startup_finance module.

MRR recalculation removed to avoid unnecessary DB queries on every
subscription save. Use a Celery task or view-level call instead.
"""