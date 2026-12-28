#!/usr/bin/env python3
"""Create a standalone textVSA archive from a SAID_FROM-trained archive by copying
`said` and `vocab.json` byte-for-byte from `models/textVSA/weights/starts162.zip`
and updating manifest.json['said'] to remove `shared: True` while preserving the exact
same quantized table digest (d97c1cc8...) so `smalltalk.zip` remains 100% compatible.

Usage: make-standalone.py IN_SHARED.zip OUT_STANDALONE.zip [SAID_SOURCE.zip]
"""
import hashlib
import json
import sys
import zipfile
from pathlib import Path

def main():
    in_zip = Path(sys.argv[1])
    out_zip = Path(sys.argv[2])
    src_zip = Path(sys.argv[3]) if len(sys.argv) > 3 else Path('models/textVSA/weights/starts162.zip')
    assert in_zip.exists(), f'Missing {in_zip}'
    assert src_zip.exists(), f'Missing {src_zip}'
    with zipfile.ZipFile(src_zip, 'r') as zs:
        said_bytes = zs.read('said')
        vocab_bytes = zs.read('vocab.json')
        src_manifest = json.loads(zs.read('manifest.json'))
    said_sha = hashlib.sha256(said_bytes).hexdigest()
    with zipfile.ZipFile(in_zip, 'r') as zi:
        manifest = json.loads(zi.read('manifest.json'))
        in_sha = manifest.get('said', {}).get('sha256')
        assert in_sha == said_sha, f'Digest mismatch: in={in_sha} src={said_sha}'
        manifest['said'] = {
            'pieces': src_manifest['said']['pieces'],
            'width': src_manifest['said']['width'],
            'noLiveSource': True,
        }
        weights_bytes = zi.read('weights')
    out_zip.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_zip, 'w') as zo:
        zo.writestr(zipfile.ZipInfo('manifest.json'), json.dumps(manifest, separators=(',', ':')).encode(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        zo.writestr(zipfile.ZipInfo('weights'), weights_bytes, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        zo.writestr(zipfile.ZipInfo('said'), said_bytes, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        zo.writestr(zipfile.ZipInfo('vocab.json'), vocab_bytes, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    out_sha = hashlib.sha256(out_zip.read_bytes()).hexdigest()
    print(f'Wrote {out_zip} ({out_zip.stat().st_size} bytes) sha256={out_sha} said_sha={said_sha}')

if __name__ == '__main__':
    main()
