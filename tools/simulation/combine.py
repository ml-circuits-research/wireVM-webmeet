"""Export one policy with both learned argument projections, without requantizing."""
import json
import sys
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "models"))
from common.training.export import archive, packed


def read(path):
    with ZipFile(path) as files:
        return json.loads(files.read("manifest.json")), files.read("weights")


def compose(mode, context, folder):
    src = root / "models" / mode / "weights/candidates"
    sources = {}

    def load(family, key):
        path = src / family / f"{mode}-{key}-{context}.zip"
        meta = json.loads(path.with_suffix(".json").read_bytes())
        sources[key] = sha256(path.read_bytes()).hexdigest()
        assert sources[key] == meta["sha256"]
        info, body = read(path)
        assert info["mode"] == mode and info["context"] == context
        assert info["simulation"] == meta["params"]
        return path, info, body

    _, base, original = load("interleaved-v1", "interleaved")
    _, gain, weights = load("gain-100", "gain100")
    path, wide, role = load("role-fit-v1", "wide16")
    for model, body in [(gain, weights), (wide, role)]:
        assert all(model[k] == base[k] for k in ["dataset", "roles", "variant"])
        assert all(model["tensors"][k] == v for k, v in base["tensors"].items())
        assert body.startswith(original)
    assert set(gain["tensors"]) - set(base["tensors"]) == {"current.weight", "gain.weight"}
    assert set(wide["tensors"]) - set(base["tensors"]) == {"binding.weight"}
    for key in ["targetsSHA", "interruptDigest", "totalTurns", "decisions", "menu"]:
        assert gain["simulation"][key] == wide["simulation"][key]
    assert wide["simulation"]["source"] == sources["interleaved"]
    assert gain["simulation"]["approved"] == 3029
    projection = wide["tensors"]["binding.weight"]
    assert projection["offset"] == len(original)
    assert projection["shape"] == [(len(role) - len(original)) // 4]
    tensor = dict(projection, offset=len(weights))
    params = dict(gain["simulation"], corpus="joint100", source=sources["gain100"],
                  sources=sources, extraBoard=wide["simulation"]["extraBoard"])
    tensors = {**gain["tensors"], "binding.weight": tensor}
    info = dict(gain, simulation=params, tensors=tensors, binding=wide["binding"])
    dest = folder / f"{mode}-joint100-{context}.zip"
    assert not dest.exists()
    archive(dest, {"manifest.json": packed(info), "weights": weights + role[len(original):]})
    manifest, body = read(dest)
    assert manifest == info
    assert body[:len(weights)] == weights
    assert body[:len(original)] + body[len(weights):] == role
    checks = path.with_suffix(".checks.json").read_bytes()
    with dest.with_suffix(".checks.json").open("xb") as f:
        f.write(checks)
    result = dict(mode=mode, params=params, sha256=sha256(dest.read_bytes()).hexdigest(),
                  log=dict(baseBytes=len(original), gainBytes=len(weights)-len(original),
                           bindingBytes=len(role)-len(original), checks=sha256(checks).hexdigest()))
    with dest.with_suffix(".json").open("x") as f:
        json.dump(result, f, indent=2)
        f.write("\n")


if __name__ == "__main__":
    out = root / "runs/joint-100"
    out.mkdir(exist_ok=False)
    compose("toolVSS", "sum", out)
    compose("wireVSS", "copied", out)
