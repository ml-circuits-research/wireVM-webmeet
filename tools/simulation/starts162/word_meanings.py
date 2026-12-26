"""The rows with which the words of a policy begin: what a language model learned of each word from much text.
usage: word_meanings.py SHOWN.json    says how near like words stand; whole.py calls meanings(words) at the start of every fit

A word becomes the mean of the rows of its pieces in the input table of ModernBERT-base (Answer.AI and LightOn, Apache 2.0),
768 numbers, brought down to 80 on the directions in which the lower-case words of that model differ most. The directions come from
that model alone, so a word has the same row whatever the list. The model runs only here, never on the page and never on a message."""
import json, sys
import numpy as np
REPO, WIDTH, LENGTH = 'answerdotai/ModernBERT-base', 80, 8.

def meanings(words):
    from huggingface_hub import hf_hub_download
    from safetensors import safe_open
    from transformers import AutoTokenizer
    get = lambda name: hf_hub_download(REPO, name, local_files_only=True)
    with safe_open(get('model.safetensors'), 'pt') as f:
        table = f.get_tensor(next(k for k in f.keys() if k.endswith('tok_embeddings.weight'))).double().numpy()
    tok = AutoTokenizer.from_pretrained(REPO, local_files_only=True)
    unit = lambda x: x/np.linalg.norm(x, axis=-1, keepdims=True).clip(1e-12)
    own = np.array(sorted(i for t, i in tok.get_vocab().items() if t.startswith('Ġ') and len(t) > 2 and t[1:].isascii() and t[1:].isalpha() and t[1:].islower()))
    centre = table[own].mean(0); near = unit(table[own]-centre)
    _, _, axes = np.linalg.svd(near-near.mean(0), full_matrices=False); axes = axes[:WIDTH]
    pieces = tok([' '+w for w in words], add_special_tokens=False)['input_ids']
    x = np.stack([table[p].mean(0) for p in pieces])
    return (LENGTH*unit((unit(x-centre)-near.mean(0)) @ axes.T)).astype(np.float32)

if __name__ == '__main__':
    words = json.load(open(sys.argv[1]))['words']; rows = meanings(words)/LENGTH; at = {w: i for i, w in enumerate(words)}
    like = [('delete', 'remove'), ('delete', 'erase'), ('connect', 'link'), ('connect', 'join'), ('bigger', 'larger'), ('smaller', 'shrink'), ('add', 'create'), ('undo', 'revert'), ('make', 'turn')]
    r = np.random.default_rng(0).integers(0, len(words), (4000, 2))
    print('like words', round(float(np.mean([rows[at[a]] @ rows[at[b]] for a, b in like if a in at and b in at])), 3), 'any two', round(float(np.abs((rows[r[:, 0]]*rows[r[:, 1]]).sum(1)).mean()), 3))
    for w in ('delete', 'connect', 'bigger', 'rename', 'swap'): print(w+':', ', '.join(words[i] for i in np.argsort(-(rows @ rows[at[w]]))[1:8]))
