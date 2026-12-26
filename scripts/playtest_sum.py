import json,sys
for m in ('thorough','quick'):
    try: r=json.load(open(f'{sys.argv[1]}/whole_{m}.json'))
    except Exception as e: print(m,e); continue
    G={'chapters':[], 'days':[], 'places':[], 'old':[]}
    for k,v in r['parts'].items(): G['chapters' if k[:3]=='ch ' else 'days' if k[:4]=='day ' else 'old' if k.endswith(' old') else 'places'].append(v)
    print('==',m,r['phase'],r['cur'],'real',r['real'],'wipes',r['wipes'],'stuck',r['stuck'],'errs',r['errs'][:3]); tot={}
    for n,L in G.items():
        s={k:sum(x[k] for x in L) for k in ('t','scene','fight','walk','empty','still','dist')}
        for k in s: tot[k]=tot.get(k,0)+s[k]
        print(f"{n:9}{len(L):3}",*[f"{k} {s[k]/1800:.0f}m" for k in ('t','scene','fight','walk','empty','still')],f"{s['dist']/1000:.1f}km")
    print('TOTAL h',round(tot['t']/108000,2),*[f"{k} {tot[k]/tot['t']*100:.0f}%" for k in ('scene','fight','walk','empty','still')],f"{tot['dist']/1000:.0f}km",'finds',r['finds'])
    P=r.get('people')
    if P: print('PEOPLE',*[f'{k} {len(P[k])}' for k in ('appear','vanish','jump','cutjump','twice','nobody')],'most at once',P['most'],'different people seen',len(P['seen'])); [print('  ',k,x) for k in ('appear','vanish','jump','cutjump','twice','nobody') for x in P[k][:8]]; print('VILLAGE',r.get('village'))
