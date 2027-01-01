import json,sys,os,glob,subprocess,collections
from concurrent.futures import ThreadPoolExecutor as T
n=sys.argv[1]; K=json.load(open('repo/pdf-tests-fresh/key.json'));K=K if isinstance(K,list) else next(v for v in K.values() if isinstance(v,list))
P={os.path.basename(p):p for p in glob.glob('out-fresh-1/**/*.pdf',recursive=True)}
if n=='ideas-b': cmd=None
def run(e):
  r=subprocess.run(['node',f'checks-{n}/checks/check.mjs',P[os.path.basename(e['file'])]],capture_output=True,text=True,timeout=60)
  try: return e,json.loads(r.stdout)
  except Exception: return e,{'error':(r.stdout+r.stderr)[:200]}
with T(3) as t: R=list(t.map(run,K))
json.dump([[e['id'],v] for e,v in R],open(f'fresh-{n}.json','w'))
hit=[];al=[];other=collections.Counter();err=[]
for e,v in R:
  if 'findings' not in v: err.append((e['file'],v['error'][:90])); continue
  f={x['condition'] for x in v['findings']}
  if e['expected']=='fail':
    if e['condition'] in f: hit.append(e['condition'])
    for c in f-{e['condition']}: other[c]+=1
  elif f: al.append((e['condition'],sorted(f),[x['why'][:110] for x in v['findings']][0]))
print(f'{n}: found {len(hit)}/54 {dict(collections.Counter(hit))}; alarm files {len(al)}/81; other findings in broken files {dict(other)}; errors {len(err)} {err[:2]}')
for a in al[:7]: print('    ',a)
