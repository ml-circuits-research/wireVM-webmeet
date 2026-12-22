"""Keep world and operation deltas separate using the original profile35 codec."""
from contextlib import contextmanager
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'profile35'))
import matrix
AUDIT=matrix.AUDIT.parent/'profile36'
OUT=matrix.OUT.parent/'profile36'


@contextmanager
def paths():
    # Reuse the exact serializer and reconstruction checks without changing any old files.
    previous=matrix.AUDIT,matrix.OUT
    try:
        matrix.AUDIT,matrix.OUT=AUDIT,OUT
        yield
    finally:
        matrix.AUDIT,matrix.OUT=previous


def save(*args):
    with paths():
        return matrix.save(*args)


def verify(name):
    with paths():
        matrix.verify(name)


if __name__=='__main__':
    files=sorted((AUDIT/'delta').glob('*.zip'))
    assert len(files)==6
    for file in files:verify(file.stem)
