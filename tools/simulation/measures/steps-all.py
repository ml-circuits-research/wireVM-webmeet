import sys,json,importlib.util,re
sp=importlib.util.spec_from_file_location('st','/tmp/claude-1000/s/004332530541/scratchpad/steps.py');st=importlib.util.module_from_spec(sp);sp.loader.exec_module(st)
C='../nlu-demo/benchmarks/webmeet/cases/context/starts162/'
for n in sys.argv[1:]:
    T=[0,0,0]
    for s in ['taught-phrasings','graph-requests','references','turns','heldout-wordings']:
        cases=st.read(C+s+'.jsonl')
        for r in json.load(open(f'runs/v36/m/{n}/sets/{s}.json'))['rows']:
            v=st.steps(cases[r['id']],r)
            for k in range(3):T[k]+=v[k]
    for r in json.load(open(f'runs/v36/m/{n}/sets/edits.json'))['rows']:
        for k,q in enumerate(('done','ignored','wrong')):T[k]+=r.get(q,0)
    t=sum(T);print(n,t,[round(100*x/t,1) for x in T])
