"""Apply one of two frozen learned argument projections to a continued policy."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from transfer33.build import build
if __name__=='__main__':
    mode,arm,projection,seed=sys.argv[1:]
    build(mode,'balanced34',int(seed),arm=arm,projection=projection)
