"""Restore identical policies without a GPU, torch or model access."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from web31.archive import archive,root
for mode,ctx in [('toolVSS','sum'),('wireVSS','copied')]:
    parent=root/f'models/{mode}/weights/candidates/exchanges-v1/{mode}-input4-{ctx}.zip'
    for seed in (731,732,733):
        schedules=[]
        for arm in ('backward','replay'):
            name=f'{mode}-stories35-input4-{arm}-{seed}'
            params=archive(parent,name,'stories35')
            assert params['seed']==seed and params['corpus']==arm and params['inputCondition']=='input4'
            schedules.append(params['schedule'])
        assert schedules[0]==schedules[1]
        print(mode,seed,schedules[0])
