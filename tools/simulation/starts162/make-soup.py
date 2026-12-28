#!/usr/bin/env python3
"""Create a weight-averaged Model Soup archive from two compatible standalone textVSA archives
using the repository's own unpack/pack_weights helpers so quantization/layout stay 100% exact.

Usage: make-soup.py A.zip B.zip OUT.zip [ALPHA]
"""
import hashlib
import importlib.util
import json
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
spec = importlib.util.spec_from_file_location('mass', HERE / 'mass38/train.py')
mass = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mass)
f = mass.f


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as fp:
        for chunk in iter(lambda: fp.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def main():
    a_path, b_path, out_path = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(), Path(sys.argv[3]).resolve()
    alpha = float(sys.argv[4]) if len(sys.argv) > 4 else 0.5
    ia, wa = f.unpack(a_path)
    ib, wb = f.unpack(b_path)
    for k in ('mode', 'dataset', 'variant', 'roles', 'context', 'said', 'order', 'wires'):
        assert ia.get(k) == ib.get(k), f'Manifest mismatch on {k}: {ia.get(k)} != {ib.get(k)}'
    assert set(wa.keys()) == set(wb.keys()), f'Key mismatch: {set(wa)^set(wb)}'
    with zipfile.ZipFile(a_path, 'r') as za, zipfile.ZipFile(b_path, 'r') as zb:
        said_a, said_b = za.read('said'), zb.read('said')
        vocab_a, vocab_b = za.read('vocab.json'), zb.read('vocab.json')
        assert said_a == said_b, 'said bytes differ!'
        assert vocab_a == vocab_b, 'vocab.json bytes differ!'
    said_sha = hashlib.sha256(said_a).hexdigest()
    avg = {}
    for k in wa:
        assert wa[k].shape == wb[k].shape and wa[k].dtype == wb[k].dtype, f'Shape/dtype mismatch on {k}'
        avg[k] = ((1.0 - alpha) * wa[k].double() + alpha * wb[k].double()).to(wa[k].dtype)
    meta = dict(ia)
    meta.pop('tensors', None)
    meta['simulation'] = {
        **ia.get('simulation', {}),
        'soup': {
            'a': a_path.name,
            'aSha256': sha256_file(a_path),
            'b': b_path.name,
            'bSha256': sha256_file(b_path),
            'alpha': alpha,
            'shareA': round(1.0 - alpha, 6),
            'shareB': round(alpha, 6),
            'saidSha256': said_sha,
        }
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if out_path.exists():
        out_path.unlink()
    f.pack_weights(out_path, avg, meta)
    with zipfile.ZipFile(out_path, 'a') as zout:
        zout.writestr(zipfile.ZipInfo('said'), said_a, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        zout.writestr(zipfile.ZipInfo('vocab.json'), vocab_a, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(out_path, 'r') as zc:
        for zi in zc.infolist():
            assert zi.compress_type == zipfile.ZIP_DEFLATED, f'Bad compression on {zi.filename}: {zi.compress_type}'
    print(f'Wrote {out_path} ({out_path.stat().st_size} B, sha256={sha256_file(out_path)}, said={said_sha})')


if __name__ == '__main__':
    main()
