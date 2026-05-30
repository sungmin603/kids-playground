import shutil
from pathlib import Path


class LocalStorage:
    def exists(self, path: Path) -> bool:
        return path.exists()

    def ensure_dir(self, path: Path) -> None:
        path.mkdir(parents=True, exist_ok=True)

    def read_text(self, path: Path) -> str:
        return path.read_text(encoding="utf-8")

    def write_text(self, path: Path, value: str) -> None:
        self.ensure_dir(path.parent)
        path.write_text(value, encoding="utf-8")

    def write_bytes(self, path: Path, value: bytes) -> None:
        self.ensure_dir(path.parent)
        path.write_bytes(value)

    def delete_file(self, path: Path) -> bool:
        if not path.exists():
            return False
        path.unlink()
        return True

    def copy_file(self, source: Path, target: Path) -> None:
        self.ensure_dir(target.parent)
        shutil.copy2(source, target)
