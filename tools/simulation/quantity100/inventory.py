"""Read-only aggregate inventory of explicit VM number references in source archives.

No reader, VSS run, or prompt inspection. The output contains counts only.
Paths indicating evaluation, blind review or held data are skipped entirely.
"""
import gzip
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

data = Path(__file__).resolve().parents[4] / 'sop-llm-dataset' / 'datasets'
held = re.compile(r'(^|[./_-])(eval|evaluation|dev|development|test|tests|valid|validation|holdout|'
                  r'held|heldout|blind|sealed|review|reviewer|benchmark|benchmarks)([./_-]|$)', re.I)
type_name = b'vm.num'
instance = re.compile(rb'@[\w.-]+\s+vm\.num\s|["\x27]type["\x27]\s*:\s*["\x27]vm\.num["\x27]')


def inventory():
    counts = defaultdict(Counter)
    for path in data.rglob('*'):
        if not path.is_file() or path.suffix not in {'.json', '.csv', '.tsv', '.jsonl', '.gz'}:
            continue
        rel = path.relative_to(data)
        counter = counts[rel.parts[0]]
        if held.search(rel.as_posix()):
            counter['skippedPaths'] += 1
            continue
        counter['files'] += 1
        open_file = gzip.open if path.suffix == '.gz' else open
        mentions, instances = 0, 0
        with open_file(path, 'rb') as stream:
            for line in stream:
                counter['bytes'] += len(line)
                if type_name in line:
                    mentions += line.count(type_name)
                    instances += len(instance.findall(line))
        counter['mentions'] += mentions
        counter['instances'] += instances
        counter['filesMentioningType'] += int(mentions > 0)
    return dict(sorted(counts.items()))


if __name__ == '__main__':
    print(json.dumps(inventory(), indent=2))
