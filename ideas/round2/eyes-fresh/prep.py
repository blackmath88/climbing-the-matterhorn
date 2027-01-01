import json,os,random,subprocess,hashlib,collections
from concurrent.futures import ThreadPoolExecutor as T
K=json.load(open('repo/pdf-tests-fresh/key.json'));K=K if isinstance(K,list) else next(v for v in K.values() if isinstance(v,list))
R=random.Random(20270101)
def tag(e):
  r=subprocess.run(['venv/bin/python3','tagsx.py','out-fresh-1/'+os.path.basename(e['file'])],capture_output=True,text=True); return r.stdout if r.returncode==0 else 'ERR '+r.stderr[-300:]
with T(4) as t: tags=dict(zip([e['id'] for e in K],t.map(tag,K)))
print('tag errors',[(i,x[-160:]) for i,x in tags.items() if x.startswith('ERR')][:3],sum(x.startswith('ERR') for x in tags.values()))
pr=collections.defaultdict(list)
for e in K:
  if e.get('pairId') and not e.get('control'): pr[e['pairId']].append(e)
print('pairs with same tag text',[(p,v[0]['condition'],v[0]['mechanism']) for p,v in pr.items() if tags[v[0]['id']]==tags[v[1]['id']]])
# readers 0-3: the two files of a pair go to different readers
g={};n=[0]*4
for p in R.sample(sorted(pr),len(pr)):
  a,b=R.sample(pr[p],2); q=sorted(range(4),key=lambda i:(n[i],R.random()))[:2]; g[a['id']],g[b['id']]=q; n[q[0]]+=1; n[q[1]]+=1
for e in R.sample(K,len(K)):
  if e['id'] not in g: i=min(range(4),key=lambda i:n[i]); g[e['id']]=i; n[i]+=1
M={}
used=set()
def nid():
  while True:
    x='%04d'%R.randrange(10000)
    if x not in used: used.add(x); return x
jobs=[]
for e in R.sample(K,len(K)):
  i=nid(); M[i]=e['id']; d=f"blind/reader{g[e['id']]+1}"; os.makedirs(d,exist_ok=True); open(f'{d}/{i}.tags.txt','w').write(tags[e['id']]); jobs.append(('out-fresh-1/'+os.path.basename(e['file']),f'{d}/{i}'))
with T(4) as t: list(t.map(lambda j:subprocess.run(['pdftoppm','-r','75','-png',*j],check=True),jobs))
json.dump(M,open('sealed/map.json','w')); print('files per reader',n)
