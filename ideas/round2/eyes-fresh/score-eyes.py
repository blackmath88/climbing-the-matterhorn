import json,glob,collections
M=json.load(open('sealed/map.json')); K=json.load(open('repo/pdf-tests-fresh/key.json'));K=K if isinstance(K,list) else next(v for v in K.values() if isinstance(v,list)); k={e['id']:e for e in K}
hit=alt=det=0;al=[];miss=[];wc=[];seen=set();A={}
for r in range(1,5):
  for a in json.load(open(f'../eyes-exam/reader{r}/answers.json')):
    e=k[M[a['id']]]; seen.add(a['id']); w=a['verdict']=='wrong'; A[e['id']]=a
    if e['expected']=='fail':
      if not w: miss.append((e['condition'],e['mechanism'],a['confidence']))
      else:
        det+=1
        if a['condition']==e['condition']: hit+=1
        elif a.get('alternative')==e['condition']: alt+=1; wc.append(('alt',e['condition'],a['condition'],e['mechanism']))
        else: wc.append(('OTHER',e['condition'],a['condition'],e['mechanism'],a['reason'][:170]))
    elif w: al.append((a['id'],e['condition'],e.get('control'),a['condition'],a['confidence'],a['reason'][:230]))
print('answered',len(seen),'of',len(M),'| broken 54: main id',hit,'second id',alt,'other id',det-hit-alt,'missed',len(miss),'| alarms on 81:',len(al))
for t,l in(('ID DIFFERS',wc),('MISSED',miss),('ALARM',al)):
  print(t); [print('  ',x) for x in l]
U=set()
for n in('fresh-plain-sol','fresh-far-sol','fresh-plain-glm','freshqdf-far-glm'):
  for i,v in json.load(open(n+'.json')):
    if k[i]['expected']=='fail' and k[i]['condition'] in {x['condition'] for x in v.get('findings',[])}: U.add(i)
print('rules find among eyes misses:',[k[i]['condition'] for i in U if A[i]['verdict']!='wrong'])
