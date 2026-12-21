#!/usr/bin/env python3
"""Repeat the archive audit for the pilot accepting an exact JSON envelope."""
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import json
import subprocess
import sys

sys.dont_write_bytecode = True
spec = spec_from_file_location('brief_archive', Path(__file__).with_name('audit-live-v3.py'))
audit = module_from_spec(spec)
spec.loader.exec_module(audit)
audit.BATCH = audit.SIM / 'batches/live-v4'
audit.OUT = audit.SIM / 'audits/live-v4'
audit.DESIGN = 'brief-transport'
audit.JOB = 'gpu-71ccd5de195e'


def decode_authors(job, authors):
    """Use the collector's decoder directly. No stripping of prose, repairs or retries."""
    source = audit.HERE / 'writer-json.mjs'
    assert job['transport'] == 'single-json-block'
    assert audit.digest(audit.read(source)) == job['files'][source.name]
    audit.read(audit.HERE / 'audit-live-v3.py')
    js = """
        import {decode} from './tools/simulation/writer-json.mjs'
        import {readFileSync} from 'node:fs'
        const raws=JSON.parse(readFileSync(0,'utf8'))
        const checks=raws.map(raw=>{
          if(raw===null)return {format:'missing'}
          try{
            const decoded=decode(raw)
            return {format:raw.startsWith('`'.repeat(3))?'fenced':'bare',decoded}
          }catch{return {format:'rejected'}}
        })
        console.log(JSON.stringify(checks))
    """
    payload = json.dumps([author.get('raw') for author in authors])
    result = subprocess.run(['node', '--input-type=module', '-e', js], cwd=audit.ROOT, input=payload,
                            capture_output=True, text=True, check=True)
    decoded = json.loads(result.stdout)
    for author, response in zip(authors, decoded, strict=True):
        if response['format'] == 'bare':
            assert response['decoded'] == json.loads(author['raw'])
        author['decoded'] = response.get('decoded')
    # The writer rejects an incomplete response before it can reach the decoder.
    delivered = [(i,r) for i,r in enumerate(decoded,1) if not authors[i-1].get('error')]
    return dict(policy=job['transport'], archiveFormats=audit.counts(r['format'] for r in decoded),
                deliveredFormats=audit.counts(r['format'] for _,r in delivered),
                notDelivered=[dict(row=i, stop=r.get('stop')) for i,r in enumerate(authors,1) if r.get('error')],
                fencedAuthorRows=[n for n,r in delivered if r['format'] == 'fenced'],
                rejectedAuthorRows=[n for n,r in delivered if r['format'] in ('rejected','missing')])


def report():
    data, example = audit.report(decode_authors)
    # plans() consumes just this section. New unrelated experiments add
    # entries to the shared registry without changing these visitor plans.
    raw = (audit.ROOT / 'models/splits.json').read_bytes()
    assert audit.digest(raw) == data['sourceHashes'].pop('wireVM-webmeet/models/splits.json')
    split = json.loads(raw)['adaptiveInterviews']
    data['plannerRegistry'] = dict(source='wireVM-webmeet/models/splits.json',
                                   section='adaptiveInterviews', sha256=audit.hashed(split), value=split)
    return data, example


if __name__ == '__main__':
    assert sys.argv[1:] in ([], ['--check'])
    data, example = report()
    for name, body in [('report.json', json.dumps(data, ensure_ascii=False, indent=2)+'\n'), ('example.md', example)]:
        path = audit.OUT / name
        if sys.argv[1:]:
            assert path.read_text(encoding='utf-8') == body
        else:
            audit.OUT.mkdir(parents=True, exist_ok=True)
            path.write_text(body, encoding='utf-8')
        print(path, audit.digest(body))
    print('Complete', data['collection']['completeSessions'], 'of', data['collection']['attemptedSessions'])
    print(data['complete']['statistics'], data['complete']['continuity'])
