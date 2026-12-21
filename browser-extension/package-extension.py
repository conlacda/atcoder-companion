from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile


def main():
    browser_extension = Path(__file__).resolve().parent
    source = browser_extension / "chrome-extension"
    output = browser_extension / "dist"
    manifests = {"chrome": "manifest.json", "firefox": "firefox_manifest.json"}

    shared_files = []
    for path in sorted(source.rglob("*")):
        relative = path.relative_to(source)
        if not path.is_file() or any(part.startswith(".") for part in relative.parts):
            continue
        if relative.as_posix() in manifests.values() or relative.suffix.lower() in {".md", ".markdown"}:
            continue
        shared_files.append((path, relative.as_posix()))

    output.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=output) as temporary:
        archives = []
        for browser, manifest in manifests.items():
            archive = Path(temporary) / f"atcoder-companion-{browser}.zip"
            with ZipFile(archive, "w", ZIP_DEFLATED) as zip_file:
                zip_file.write(source / manifest, "manifest.json")
                for path, name in shared_files:
                    zip_file.write(path, name)
            archives.append(archive)

        for archive in archives:
            destination = output / archive.name
            archive.replace(destination)
            print(destination)


if __name__ == "__main__":
    main()
