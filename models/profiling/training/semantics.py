"""Train a lightweight conversation classifier and embed the discovery prompts."""
from ratings import DATA,DEST
from text_probe import encoder
import csv,gzip,json,hashlib,random
import numpy as np
from sklearn.linear_model import LogisticRegression

WORLD=DATA/'worlds/profiling/discovery'
def examples():
    groups=json.loads((WORLD/'axes.json').read_text())
    acts=json.loads((DATA/'datasets/profiling/discovery/acts.json').read_text())
    axes=[a for g in groups for a in g['axes']]
    texts=[]
    for axis in axes:
        labels=axis['highExamples']+axis['lowExamples']
        acts['story'].extend(labels+axis['topics']+axis['examples'])
        texts.extend(labels+[axis['question']]+axis['topics']+axis['examples'])
    for folder in ['diagram/assistant/editor-circuits-v1/*/train/00000.csv.gz','knowledge/assistant/editor-capabilities-v1/knowledge/train-000.csv.gz']:
        pool=set()
        for path in sorted((DATA/'datasets').glob(folder))[:6]:
            with gzip.open(path,'rt') as f:
                for row in csv.DictReader(f):
                    if row.get('text') and ('tool.draw-' in row['calls'] or 'tool.knowledge-' in row['calls']):
                        pool.add(row['text'])
        acts['task'].extend(random.Random(718).sample(sorted(pool),min(len(pool),140)))
    pairs=[(k,s) for k,v in acts.items() for s in v]
    return axes,texts,pairs

def main():
    model=encoder()
    axes,texts,pairs=examples()
    x=model.encode(texts+[s for _,s in pairs],normalize_embeddings=True,batch_size=64)
    y=[k for k,_ in pairs]
    head=LogisticRegression(C=12,class_weight='balanced',max_iter=300,random_state=718).fit(x[len(texts):],y)
    polarity=json.loads((DATA/'datasets/profiling/discovery/polarity.json').read_text())
    topics=[topic for a in axes for topic in a['topics']]
    # Fit contrast pairs for each concept so the topic itself carries no polarity.
    views=[phrase.format(topic) for label in ('deny','affirm') for phrase in polarity[label] for topic in topics]
    phrases=model.encode(views,normalize_embeddings=True,batch_size=64)
    polarity_head=LogisticRegression(C=15,max_iter=300).fit(phrases,np.repeat([0,1],len(views)//2))
    payload=dict(polarity=dict(weight=polarity_head.coef_[0].round(6).tolist(),bias=float(polarity_head.intercept_[0])),layout=[a['id'] for a in axes],groups=hashlib.sha256((WORLD/'axes.json').read_bytes()).hexdigest(),
                 classes=head.classes_.tolist(),weights=head.coef_.round(6).tolist(),bias=head.intercept_.round(6).tolist(),
                 vectors=np.rint(x[:len(texts)]*1024).astype(np.int16).reshape(len(axes),11,-1).tolist())
    print('Act examples:',{k:y.count(k) for k in set(y)})
    DEST.mkdir(exist_ok=True)
    (DEST/'semantics.json').write_text(json.dumps(payload,separators=(',',':'))+'\n')
if __name__=='__main__':main()
