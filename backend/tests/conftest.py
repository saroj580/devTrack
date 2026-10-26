import pytest
from django.core.cache import cache


@pytest.fixture(autouse=True)
def setup_test_settings(settings):
    """
    Ensure all tests use the in-memory email backend so tests run instantly
    and never block on external network calls.
    """
    settings.EMAIL_BACKEND = 'django.core.mail.backends.locmem.EmailBackend'


@pytest.fixture(autouse=True)
def reset_throttle_cache():
    """Clear DRF throttle history so request counts never leak between tests."""
    cache.clear()
    yield
    cache.clear()
