"""Select entire original training sessions for replay. No development examples."""
import sys,json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'models/common/training'))
from data import training_groups
for group in training_groups(['diagram','profiling','knowledge','misc'],['train']):
    if any('tool.dialog-reply' in r['calls'] for r in group) and any('tool.draw-' in r['calls'] for r in group):
        print(json.dumps(group,ensure_ascii=False))
