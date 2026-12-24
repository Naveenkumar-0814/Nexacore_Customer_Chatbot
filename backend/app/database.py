import threading
from supabase import Client, create_client
from app.config import get_settings

_thread_local = threading.local()


def get_supabase() -> Client:
    client = getattr(_thread_local, "supabase", None)
    if client is not None:
        return client
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise RuntimeError(
            "Supabase credentials are missing. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env."
        )
    client = create_client(settings.supabase_url, settings.supabase_service_role_key)
    _thread_local.supabase = client
    return client
