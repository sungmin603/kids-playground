import base64
import json
import time
import urllib.request
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Annotated, Any

from fastapi import Depends, Header, HTTPException

from core.config import Settings, get_settings
from core.logging import get_guest_session_id, log_event


@dataclass(frozen=True)
class AuthContext:
    user_id: str | None
    guest_session_id: str | None
    roles: tuple[str, ...] = field(default_factory=tuple)
    email: str | None = None
    auth_type: str = "guest"

    @property
    def is_authenticated(self) -> bool:
        return self.user_id is not None


async def get_auth_context(
    authorization: Annotated[str | None, Header(alias="Authorization")] = None,
    settings: Settings = Depends(get_settings),
) -> AuthContext:
    if not authorization:
        if settings.auth_required:
            raise HTTPException(status_code=401, detail="Authentication required.")
        return AuthContext(user_id=None, guest_session_id=get_guest_session_id(), roles=("guest",))

    if not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization header.")

    token = authorization.split(" ", 1)[1].strip()
    claims = verify_cognito_token(token, settings)
    roles = extract_roles(claims)
    context = AuthContext(
        user_id=str(claims.get("sub")),
        guest_session_id=get_guest_session_id(),
        roles=roles,
        email=claims.get("email") if isinstance(claims.get("email"), str) else None,
        auth_type="cognito",
    )
    log_event("auth_context_resolved", user_id=context.user_id, roles=list(context.roles), auth_type=context.auth_type)
    return context


def require_authenticated_user(auth: Annotated[AuthContext, Depends(get_auth_context)]) -> AuthContext:
    if not auth.is_authenticated:
        raise HTTPException(status_code=401, detail="Authentication required.")
    return auth


def require_admin(auth: Annotated[AuthContext, Depends(get_auth_context)]) -> AuthContext:
    settings = get_settings()
    if settings.app_env == "local" and not settings.auth_required:
        return auth
    if not any(role in {"admin", "super_admin"} for role in auth.roles):
        raise HTTPException(status_code=403, detail="Permission denied.")
    return auth


def verify_cognito_token(token: str, settings: Settings) -> dict[str, Any]:
    try:
        import jwt  # type: ignore[import-not-found]
    except ImportError as exc:
        if settings.app_env == "local":
            return decode_unverified_claims(token)
        raise HTTPException(status_code=500, detail="JWT verification dependency is not installed.") from exc

    issuer = settings.cognito_issuer or build_cognito_issuer(settings)
    if not issuer or not settings.cognito_app_client_id:
        if settings.app_env == "local":
            return decode_unverified_claims(token)
        raise HTTPException(status_code=500, detail="Cognito configuration is incomplete.")

    try:
        header = jwt.get_unverified_header(token)
        key = get_jwks_key(issuer, header.get("kid"))
        return jwt.decode(
            token,
            key=key,
            algorithms=["RS256"],
            audience=settings.cognito_app_client_id,
            issuer=issuer,
        )
    except Exception as exc:  # noqa: BLE001 - auth failures are intentionally normalized
        raise HTTPException(status_code=401, detail="Invalid or expired token.") from exc


def build_cognito_issuer(settings: Settings) -> str | None:
    if not settings.cognito_user_pool_id:
        return None
    return f"https://cognito-idp.{settings.aws_region}.amazonaws.com/{settings.cognito_user_pool_id}"


@lru_cache(maxsize=8)
def fetch_jwks(issuer: str) -> dict[str, Any]:
    with urllib.request.urlopen(f"{issuer}/.well-known/jwks.json", timeout=5) as response:
        return json.loads(response.read().decode("utf-8"))


def get_jwks_key(issuer: str, kid: str | None) -> Any:
    try:
        import jwt  # type: ignore[import-not-found]
    except ImportError as exc:
        raise HTTPException(status_code=500, detail="JWT verification dependency is not installed.") from exc

    jwks = fetch_jwks(issuer)
    for key in jwks.get("keys", []):
        if key.get("kid") == kid:
            return jwt.algorithms.RSAAlgorithm.from_jwk(json.dumps(key))
    raise HTTPException(status_code=401, detail="JWT signing key not found.")


def decode_unverified_claims(token: str) -> dict[str, Any]:
    parts = token.split(".")
    if len(parts) < 2:
        raise HTTPException(status_code=401, detail="Invalid token.")
    raw_payload = parts[1] + "=" * (-len(parts[1]) % 4)
    try:
        claims = json.loads(base64.urlsafe_b64decode(raw_payload.encode("utf-8")).decode("utf-8"))
    except (ValueError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=401, detail="Invalid token.") from exc
    exp = claims.get("exp")
    if isinstance(exp, (int, float)) and exp < time.time():
        raise HTTPException(status_code=401, detail="Token expired.")
    if "sub" not in claims:
        raise HTTPException(status_code=401, detail="Token subject is missing.")
    return claims


def extract_roles(claims: dict[str, Any]) -> tuple[str, ...]:
    groups = claims.get("cognito:groups")
    if isinstance(groups, list):
        return tuple(str(group) for group in groups)
    role = claims.get("custom:role") or claims.get("role")
    if isinstance(role, str) and role:
        return (role,)
    return ("member",)
