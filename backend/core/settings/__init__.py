"""Core settings package for RIADAH ERP.

This package is an optional replacement target for a future refactor of
`backend/core/settings.py` into a multi-file configuration layout.
"""

from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent.parent

# Default entrypoint for Django settings import.
# This file remains a thin wrapper while the project is refactored.

ENVIRONMENT = os.environ.get('DJANGO_ENV', 'dev').lower()

if ENVIRONMENT == 'prod':
    from .prod import *  # noqa: F401, F403
else:
    from .dev import *  # noqa: F401, F403
