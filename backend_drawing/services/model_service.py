import base64
import json
import re
import time
from io import BytesIO
from pathlib import Path

from fastapi import HTTPException
from PIL import Image

from core.config import Settings, get_settings
from core.logging import get_guest_session_id, log_event, log_exception
from core.storage import LocalStorage
from schemas.models import ArtworkSummary, ModelProject, ModelSource, ResetResult, SaveResult
from services.registry_service import RegistryService


class ModelCatalogService:
    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self.registry = RegistryService(self.settings)
        self.storage = LocalStorage()

    def list_processed_projects(self) -> list[ModelProject]:
        projects: list[ModelProject] = []
        if not self.settings.models_dir.exists():
            log_event("models_dir_missing", path=str(self.settings.models_dir))
            return projects

        for directory in sorted(self.settings.models_dir.iterdir()):
            if not directory.is_dir():
                continue

            project = self._build_project(directory)
            if project is not None:
                projects.append(project)

        return projects

    def list_source_models(self, processed_names: set[str]) -> list[ModelSource]:
        sources: list[ModelSource] = []
        if not self.settings.models_dir.exists():
            return sources

        for model_file in sorted(self.settings.models_dir.iterdir()):
            if model_file.suffix.lower() not in self.settings.allowed_model_extensions:
                continue
            if model_file.stem in processed_names:
                continue

            sources.append(
                ModelSource(
                    name=model_file.stem,
                    source_path=f"{self.settings.static_url}/target_models/{model_file.name}",
                    ext=model_file.suffix.lower(),
                )
            )

        return sources

    def list_models(self) -> list[ModelProject | ModelSource]:
        processed = self.list_processed_projects()
        processed_names = {project.name for project in processed}
        return [*processed, *self.list_source_models(processed_names)]

    def get_project(self, name: str, axis: str | None = None) -> ModelProject:
        directory = self.settings.models_dir / name
        if not directory.exists() or not directory.is_dir():
            log_event("model_project_missing", model=name, axis=axis, path=str(directory))
            raise HTTPException(status_code=404, detail=f"Project not found: {name}")

        project = self._build_project(directory, axis=axis)
        if project is None:
            log_event("model_project_metadata_missing", model=name, axis=axis, path=str(directory))
            if axis:
                raise HTTPException(
                    status_code=404,
                    detail=f"Project not found for axis '{axis}': {name}",
                )
            raise HTTPException(status_code=404, detail=f"Project not found: {name}")
        return project

    def save_paint(
        self,
        name: str,
        image_data_url: str,
        canvas_state_data_url: str | None,
        axis: str,
        owner_user_id: str | None = None,
    ) -> SaveResult:
        project_dir = self.settings.models_dir / name
        if not project_dir.exists():
            log_event("paint_save_project_missing", model=name, axis=axis, path=str(project_dir))
            raise HTTPException(status_code=404, detail=f"Project not found: {name}")

        painted_filename = f"painted_{axis}.png"
        canvas_state_filename = f"canvas_state_{axis}.png"

        image_size_bytes = len(image_data_url)
        canvas_state_size_bytes = len(canvas_state_data_url) if canvas_state_data_url else 0
        log_event(
            "paint_save_started",
            model=name,
            axis=axis,
            image_payload_size=image_size_bytes,
            canvas_state_payload_size=canvas_state_size_bytes,
            seam_expansion_applied=False,
        )
        self._decode_and_save(
            project_dir,
            image_data_url,
            painted_filename,
        )
        if canvas_state_data_url:
            self._decode_and_save(project_dir, canvas_state_data_url, canvas_state_filename)

        timestamp = int(time.time())
        painted_url = f"{self.settings.static_url}/target_models/{name}/{painted_filename}?t={timestamp}"
        canvas_state_url = (
            f"{self.settings.static_url}/target_models/{name}/{canvas_state_filename}?t={timestamp}"
            if canvas_state_data_url
            else None
        )
        artwork = self.registry.create_artwork(
            model=name,
            axis=axis,
            painted_url=painted_url,
            canvas_state_url=canvas_state_url,
            guest_session_id=get_guest_session_id() if owner_user_id is None else None,
            owner_user_id=owner_user_id,
        )
        log_event(
            "paint_save_completed",
            model=name,
            axis=axis,
            painted_file=painted_filename,
            canvas_state_file=canvas_state_filename if canvas_state_data_url else None,
            artwork_id=artwork["id"],
        )
        return SaveResult(
            status="ok",
            painted_url=painted_url,
            timestamp=timestamp,
            artwork_id=artwork["id"],
        )

    def reset_paint(self, name: str, axis: str) -> ResetResult:
        project_dir = self.settings.models_dir / name
        if not project_dir.exists():
            log_event("paint_reset_project_missing", model=name, axis=axis, path=str(project_dir))
            raise HTTPException(status_code=404, detail=f"Project not found: {name}")

        deleted_files: list[str] = []
        for filename in (f"painted_{axis}.png", f"canvas_state_{axis}.png"):
            target = project_dir / filename
            if self.storage.delete_file(target):
                deleted_files.append(filename)

        log_event("paint_reset_completed", model=name, axis=axis, deleted_files=deleted_files)
        return ResetResult(status="ok", timestamp=int(time.time()))

    def _decode_and_save(
        self,
        project_dir: Path,
        data_url: str,
        filename: str,
        expand_edges: bool = False,
        base_texture_path: Path | None = None,
    ) -> None:
        raw = re.sub(r"^data:image/\w+;base64,", "", data_url)
        try:
            decoded = base64.b64decode(raw)
        except ValueError as exc:
            log_event("paint_payload_invalid", filename=filename)
            raise HTTPException(status_code=400, detail="Invalid image payload.") from exc
        target = project_dir / filename
        if expand_edges:
            decoded = ModelCatalogService._expand_painted_texture_edges(
                decoded,
                base_texture_path=base_texture_path,
            )
        try:
            self.storage.write_bytes(target, decoded)
        except OSError as exc:
            log_exception("paint_write_failed", exc, path=str(target), filename=filename)
            raise HTTPException(status_code=500, detail="Paint could not be saved.") from exc

    @staticmethod
    def _expand_painted_texture_edges(
        image_bytes: bytes,
        base_texture_path: Path | None = None,
    ) -> bytes:
        image = Image.open(BytesIO(image_bytes)).convert("RGBA")
        width, height = image.size

        if base_texture_path is not None and base_texture_path.exists():
            base_image = Image.open(base_texture_path).convert("RGBA").resize((width, height))
        else:
            base_image = image.copy()

        src = image.load()
        base = base_image.load()
        expanded = image.copy()
        dst = expanded.load()

        changed_mask = [
            [src[x, y] != base[x, y] for x in range(width)]
            for y in range(height)
        ]

        # Expand the actually changed texels outward more aggressively so triangle
        # boundaries do not reveal the original base texture as visible mesh/grid lines.
        expansion_passes = 4
        neighbor_radius = 2

        for _ in range(expansion_passes):
            current = expanded.copy()
            current_px = current.load()
            next_mask = [row[:] for row in changed_mask]

            for y in range(height):
                for x in range(width):
                    if changed_mask[y][x]:
                        continue

                    changed_neighbors: list[tuple[int, int, int, int]] = []
                    for dy in range(-neighbor_radius, neighbor_radius + 1):
                        for dx in range(-neighbor_radius, neighbor_radius + 1):
                            if dx == 0 and dy == 0:
                                continue
                            nx = x + dx
                            ny = y + dy
                            if nx < 0 or ny < 0 or nx >= width or ny >= height:
                                continue
                            if changed_mask[ny][nx]:
                                changed_neighbors.append(current_px[nx, ny])

                    if not changed_neighbors:
                        continue

                    dominant = max(set(changed_neighbors), key=changed_neighbors.count)
                    dst[x, y] = dominant
                    next_mask[y][x] = True

            changed_mask = next_mask

        output = BytesIO()
        expanded.save(output, format="PNG")
        return output.getvalue()

    def _build_project(
        self,
        directory: Path,
        axis: str | None = None,
    ) -> ModelProject | None:
        metadata = self._load_metadata(directory, axis=axis)
        if metadata is None:
            return None

        base_url = f"{self.settings.static_url}/target_models/{directory.name}"
        source_url = self._resolve_source_url(directory, metadata)
        axis_name = metadata.get("axis", "front")
        painted_filename = f"painted_{axis_name}.png"
        canvas_state_filename = f"canvas_state_{axis_name}.png"
        painted_path = directory / painted_filename
        canvas_state_path = directory / canvas_state_filename
        return ModelProject(
            name=directory.name,
            axis=axis_name,
            symmetry_axis=metadata.get("symmetry_axis"),
            image_size=metadata.get("image_size", self.settings.default_image_size),
            texture_size=metadata.get(
                "texture_size",
                metadata.get("image_size", self.settings.default_image_size),
            ),
            source_path=source_url,
            model_path=f"{base_url}/{metadata.get('model_file', '')}",
            projection_image=f"{base_url}/{metadata.get('projection_image', '')}",
            reference_image=(
                f"{base_url}/{metadata['reference_image']}"
                if metadata.get("reference_image")
                else None
            ),
            projmap_image=(
                f"{base_url}/"
                f"{metadata.get('projmap_image') or metadata.get('uvmap_image', '')}"
            ),
            projection_mapping_data=(
                f"{base_url}/{metadata['projection_mapping_data']}"
                if metadata.get("projection_mapping_data")
                else None
            ),
            diffuse_texture_image=(
                f"{base_url}/{metadata['diffuse_texture_image']}"
                if metadata.get("diffuse_texture_image")
                else None
            ),
            painted_url=f"{base_url}/{painted_filename}" if painted_path.exists() else None,
            canvas_state_url=(
                f"{base_url}/{canvas_state_filename}" if canvas_state_path.exists() else None
            ),
            uv_mirror_pairs=metadata.get("uv_mirror_pairs", []),
        )

    def _resolve_source_url(self, directory: Path, metadata: dict) -> str | None:
        model_file = metadata.get("model_file")
        if not isinstance(model_file, str) or not model_file:
            return None

        root_source = self.settings.models_dir / model_file
        if root_source.exists():
            return f"{self.settings.static_url}/target_models/{model_file}"

        processed_source = directory / model_file
        if processed_source.exists():
            return f"{self.settings.static_url}/target_models/{directory.name}/{model_file}"

        return None

    def list_artworks(self, guest_session_id: str | None = None, owner_user_id: str | None = None) -> list[ArtworkSummary]:
        return [
            ArtworkSummary(**row)
            for row in self.registry.list_artworks(guest_session_id=guest_session_id, owner_user_id=owner_user_id)
        ]

    def get_artwork(self, artwork_id: str) -> ArtworkSummary:
        artwork = self.registry.get_artwork(artwork_id)
        if artwork is None:
            raise HTTPException(status_code=404, detail=f"Artwork not found: {artwork_id}")
        return ArtworkSummary(**artwork)

    @staticmethod
    def _load_metadata(directory: Path, axis: str | None = None) -> dict | None:
        if axis:
            metadata_files = [directory / f"mapping_{axis}.json"]
        else:
            preferred = directory / "mapping_front.json"
            metadata_files = [preferred] if preferred.exists() else sorted(directory.glob("mapping_*.json"))

        for metadata_file in metadata_files:
            if not metadata_file.exists():
                continue
            try:
                return json.loads(metadata_file.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError) as exc:
                log_exception(
                    "model_metadata_load_failed",
                    exc,
                    path=str(metadata_file),
                    axis=axis,
                )
                continue
        return None
