from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query

from core.auth import AuthContext, get_auth_context
from core.logging import get_guest_session_id, log_event
from schemas.models import ArtworkSummary
from services.model_service import ModelCatalogService


router = APIRouter()
catalog_service = ModelCatalogService()


@router.get("", response_model=list[ArtworkSummary], summary="List saved artworks")
async def list_artworks(
    auth: Annotated[AuthContext, Depends(get_auth_context)],
    guest_only: bool = Query(default=True),
) -> list[ArtworkSummary]:
    owner_user_id = auth.user_id
    guest_session_id = None if owner_user_id else get_guest_session_id() if guest_only else None
    artworks = catalog_service.list_artworks(guest_session_id=guest_session_id, owner_user_id=owner_user_id)
    log_event("artwork_list_loaded", count=len(artworks), guest_only=guest_only, owner_user_id=owner_user_id)
    return artworks


@router.get("/{artwork_id}", response_model=ArtworkSummary, summary="Get saved artwork")
async def get_artwork(
    artwork_id: str,
    auth: Annotated[AuthContext, Depends(get_auth_context)],
) -> ArtworkSummary:
    artwork = catalog_service.get_artwork(artwork_id)
    if artwork.owner_user_id and artwork.owner_user_id != auth.user_id:
        raise HTTPException(status_code=403, detail="Artwork access denied.")
    if not artwork.owner_user_id and artwork.guest_session_id and artwork.guest_session_id != get_guest_session_id():
        raise HTTPException(status_code=403, detail="Artwork access denied.")
    log_event("artwork_detail_loaded", artwork_id=artwork_id)
    return artwork
