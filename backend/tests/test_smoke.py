import os

import django
from django.conf import settings

# Ensure Django settings are configured regardless of invocation directory or pytest plugins
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
if not settings.configured:
    django.setup()


def test_django_configured():
    """Verify that Django settings load correctly."""
    assert settings.SECRET_KEY is not None
    assert 'django.contrib.auth' in settings.INSTALLED_APPS


def test_backend_smoke():
    """Basic smoke test to ensure test runner executes cleanly."""
    assert True
