"""Create a clean source archive; optionally include prebuilt web exports for local use."""
import argparse
import os
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
parser.add_argument("--with-web-build", action="store_true")
args = parser.parse_args()

# These are the maintained roots. Build output is deliberate, never accidental.
folders = ("client", "admin", "server", "docs", "downloads", "tests")
files = (".gitignore", ".dockerignore", ".env.example", "README.md",
         "Dockerfile", "render.yaml", "package.json", "package-lock.json",
         "Start Feasts at K.bat")
excluded_dirs = {".git", "node_modules", "dist", ".expo", "data", ".artifacts",
                 "__pycache__", ".pytest_cache", ".venv", "coverage"}
sensitive_extensions = {".pem", ".key", ".jks", ".keystore", ".p12", ".pfx", ".mobileprovision"}
def selected(path):
    rel = path.relative_to(root)
    in_export = rel.parts[:2] in (("client", "dist"), ("admin", "dist"))
    if in_export:
        if not args.with_web_build:
            return False
        # Exported font and icon assets deliberately use the node_modules path.
    elif any(part in excluded_dirs for part in rel.parts):
        return False
    if rel.parts[:2] == ("docs", "screenshots"):
        return False
    name = path.name
    if name.startswith(".env") and name != ".env.example":
        return False
    if name in (".npmrc", ".DS_Store", "Thumbs.db", "credentials.json"):
        return False
    if ".sqlite" in name or path.suffix in sensitive_extensions | {".db", ".db-wal", ".db-shm", ".log", ".pyc", ".tsbuildinfo", ".zip"}:
        return False
    if path.suffix == ".apk" and rel.as_posix() != "downloads/feasts-at-k.apk":
        return False
    return not path.is_symlink() and path.resolve() != args.output.resolve()

with ZipFile(args.output, "w", ZIP_DEFLATED) as archive:
    for name in files:
        path = root / name
        archive.write(path, Path(root.name) / name)
    for folder in folders:
        for directory, dirs, names in os.walk(root / folder):
            directory = Path(directory)
            rel = directory.relative_to(root)
            in_export = rel.parts[:2] in (("client", "dist"), ("admin", "dist"))
            dirs[:] = sorted(d for d in dirs if
                (d not in excluded_dirs or (args.with_web_build and
                 ((d == "dist" and rel.parts in (("client",), ("admin",))) or
                  (d == "node_modules" and in_export)))) and
                not (rel.parts == ("docs",) and d == "screenshots"))
            for name in sorted(names):
                path = directory / name
                if path.is_file() and selected(path):
                    archive.write(path, Path(root.name) / path.relative_to(root))

with ZipFile(args.output) as archive:
    assert archive.testzip() is None, "Archive failed integrity check"
    entries = set(archive.namelist())
    for app in ("client", "admin"):
        assert f"{root.name}/{app}/package-lock.json" in entries
        if args.with_web_build:
            assert f"{root.name}/{app}/dist/index.html" in entries, f"Build {app} first."
            for weight in ("400Regular", "500Medium", "600SemiBold", "700Bold"):
                assert any(name.startswith(f"{root.name}/{app}/dist/") and f"Geist_{weight}." in name and name.endswith(".ttf") for name in entries), f"Missing Geist {weight}"
        else:
            assert not any(name.startswith(f"{root.name}/{app}/dist/") for name in entries)
print(f"Verified {'web + source' if args.with_web_build else 'clean source'} release: {args.output.resolve()}")
