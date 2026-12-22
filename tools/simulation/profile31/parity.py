"""Reconstruct and checksum every experimental archive without requiring an installed model."""
import io
import json
from pathlib import Path
import zipfile
from archive import AUDIT, digest, parts


def verify(folder: Path):
    all_files = sorted(folder.glob("*.zip"))
    assert len(all_files) == 24
    for file in all_files:
        summary = json.loads((AUDIT/(file.stem+".json")).read_bytes())
        assert summary["delta"] == digest(file.read_bytes())
        recovered = parts(file)
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as z:
            for key, body in recovered.items():
                z.writestr(zipfile.ZipInfo(key),body,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
        actual = digest(buffer.getvalue())
        assert summary["sha256"] == actual, file
        print(file.stem,actual)


if __name__ == "__main__":
    verify(AUDIT/"delta")
