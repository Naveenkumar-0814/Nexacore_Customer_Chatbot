from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.database import get_supabase

security = HTTPBearer(auto_error=False)


def require_staff_auth(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> dict:
    """Verify Supabase Auth access token (supports HS256, ES256, and rotated keys)."""
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header.",
        )

    token = credentials.credentials
    try:
        user_response = get_supabase().auth.get_user(token)
        user = getattr(user_response, "user", None)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired token.",
            )
        return {"sub": user.id, "email": user.email}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired token: {exc}",
        ) from exc

