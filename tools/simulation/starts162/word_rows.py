"""One learned row for each word of the list that shown-words.mjs makes from the data, for every policy that is fitted.

Until 26 December 2026 a word was looked up in a table of 16,384 rows by a hash of its place and its text: over a million different
things fell on them, 63 on a row, the numbers were random, and every fit held them fixed. Now a word has a row of its own, which
begins with what a language model learned of the word (word_meanings.py) and learns on. What a word brings beside its row, the fixed
code of its text read by a learned matrix, stays. A word is found by the code of its text, in small letters, with a capital or in
capitals, as the page finds it (models/common/network.mjs)."""
import importlib.util
from pathlib import Path
import numpy as np, torch

def code_of(text):
    h = 2166136261
    for b in text.encode(): h = ((h ^ b)*16777619) & 0xffffffff
    return h or 1

class Rows:
    def __init__(self, vocabulary):
        row_of = {}
        for form in (lambda w: w, lambda w: w[0].upper()+w[1:], lambda w: w.upper()):
            for i, w in enumerate(vocabulary, 1): row_of.setdefault(code_of('v'+form(w)), i)
        self.codes = np.array(sorted(row_of), np.uint32); self.places = np.array([row_of[c] for c in self.codes.tolist()], np.int32); self.literal = code_of('rvalue')
    def __call__(self, atoms, sizes):
        """The rows of the words of each wire, one wire after the other, and how many each wire has."""
        at = np.searchsorted(self.codes, atoms[:, 1]).clip(max=len(self.codes)-1)
        found = np.where((atoms[:, 0] == self.literal) & (self.codes[at] == atoms[:, 1]), self.places[at], 0)
        wire = np.repeat(np.arange(len(sizes)), sizes); assert len(wire) == len(found)
        return found[found > 0], np.bincount(wire[found > 0], minlength=len(sizes))

class Terms:
    """The rows of the wires of a pack, one after the other, padded only for the wires a batch asks for."""
    def __init__(self, flat, sizes, device):
        sizes = torch.as_tensor(sizes, dtype=torch.long, device=device); self.flat = torch.as_tensor(flat, dtype=torch.int32, device=device)
        self.sizes, self.starts = sizes.int(), sizes.cumsum(0) - sizes
    def __getitem__(self, where):
        n = self.sizes[where].long(); grid = torch.arange(max(1, int(n.max())), device=n.device); inside = grid < n[:, None]
        return self.flat[torch.where(inside, self.starts[where][:, None] + grid, 0).clamp_max(len(self.flat)-1)] * inside

def begin(vocabulary):
    spec = importlib.util.spec_from_file_location('word_meanings', Path(__file__).with_name('word_meanings.py')); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return torch.cat((torch.zeros(1, m.WIDTH), torch.from_numpy(m.meanings(vocabulary))))
