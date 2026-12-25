"""End-to-end benchmark. From sweep/ run python eval_plans.py dev|test|stress|extra old|new."""
import json,sys,subprocess
from pathlib import Path
import cv2 as cv, numpy as np
from playwright.sync_api import sync_playwright
if sys.argv[1:]==['summary']:
    import csv
    D=Path('../../output/sweep/recognition')
    rows=[]
    for version in ['old','new']:
        batch=[]
        for category,count in [('test',24),('stress',12),('extra',12)]:
            cases=json.loads((D/(category+'-'+version+'.json')).read_text())
            assert len(cases)==count
            batch.extend(dict(version=version,split=category,**r) for r in cases)
        assert len(set((r['seed'],r['style']) for r in batch))==48
        n=lambda key:sum(r[key] for r in batch)
        print(version,'wall F1',2*n('tp')/(n('pred')+n('gt')),'door recall',n('hit')/n('doors'),'room count',n('roomOK')/len(batch))
        rows.extend(batch)
    with (D/'recognition.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    sys.exit()
split,version=sys.argv[1:]
out=Path('../../output/sweep/recognition')
out.mkdir(parents=True,exist_ok=True)
def fixture(seed,style):
    rng=np.random.default_rng(seed)
    ri=lambda a,b:int(rng.integers(a,b))
    W,H=112,ri(72,95)
    wall=np.zeros((H,W),np.uint8)
    l,t,r,b=ri(4,10),ri(5,10),ri(101,109),H-ri(5,9)
    x,y=ri(40,67),ri(30,H-31)
    d=ri(2,4)
    wall[t:b,l:r]=1
    wall[t+d:b-d,l+d:r-d]=0
    doors=[]
    wall[t:b,x:x+d]=1
    for a,z in [(t+d,y),(y+d,b-d)]:
        v=ri(a+4,z-11)
        wall[v:v+8,x:x+d]=0
        doors.append([x+d/2,v+4])
    wall[y:y+d,l:x]=1
    v=ri(l+5,x-12)
    wall[y:y+d,v:v+8]=0
    doors.append([v+4,y+d/2])
    if seed%2:
        wall[y:y+d,x:r]=1
        v=ri(x+6,r-12)
        wall[y:y+d,v:v+8]=0
        doors.append([v+4,y+d/2])
    if (split=='test' and seed%3==1) or split=='extra':
        # Recess the upper right facade in a subset of unseen plans.
        wall[t:t+10,r-15:r]=0
        wall[t:t+10,r-15-d:r-15]=1
        wall[t+10:t+10+d,r-15-d:r]=1
    if seed%3==0:
        wall=wall.T.copy()
        doors=[p[::-1] for p in doors]
    H,W=wall.shape
    ink=cv.resize(wall,(W*8,H*8),interpolation=cv.INTER_NEAREST)
    if style in ('outline','faint-outline','blueprint'):
        ink=ink-cv.erode(ink,np.ones((5,5),np.uint8))
    paper=np.where(ink,40,250).astype(np.uint8)
    for i in range(8):
        a,z=ri(7,W-16),ri(8,H-15)
        if wall[z-1:z+10,a-2:a+13].any():continue
        cv.rectangle(paper,(8*a,8*z),(8*a+75,8*z+54),148,2)
        cv.putText(paper,str(ri(10,90)),(8*a,8*z+32),0,.55,110,1)
    cv.line(paper,(16,17),(8*W-16,17),140,1)
    cv.putText(paper,"12600",(8*W//2,15),0,.46,118,1)
    if style in ('faded','faint-outline'):
        paper=cv.GaussianBlur(paper,(7,7),2)
        paper=np.clip(159+.34*paper+rng.normal(0,3,paper.shape),0,255).astype(np.uint8)
    if style=='blueprint':paper=255-paper
    if style=='tilted':
        M=cv.getRotationMatrix2D((W*4,H*4),3,1)
        paper=cv.warpAffine(paper,M,(W*8,H*8),borderValue=250)
        truth=cv.warpAffine(cv.resize(wall,(W*8,H*8),interpolation=0),M,(W*8,H*8))
        wall=(cv.resize(truth*255,(W,H),interpolation=cv.INTER_AREA)>127).astype(np.uint8)
        doors=[list(M@np.array([u*8,v*8,1])/8) for u,v in doors]
    if split!='dev':
        paper=cv.resize(paper,(W*5+1,H*5+1),interpolation=cv.INTER_AREA)
        paper=cv.imdecode(cv.imencode('.jpg',paper,[cv.IMWRITE_JPEG_QUALITY,73])[1],0)
    return cv.imencode('.png',paper)[1].tobytes(),wall,doors
def score(a,seed,style):
    img,true,doors=fixture(seed,style)
    a.set_input_files('#file',dict(name='plan.png',mimeType='image/png',buffer=img))
    a.wait_for_function('!parser && !pendingImage && !loadingPlan.open && m.n===-1',timeout=60000)
    raw=a.evaluate('''()=>({walls:m.a.filter(o=>o.k==='墙体'),neural:!!m.neural,doors:m.openings||[],rooms:m.labels.length,closed:!layoutAudit().open&&!!g.total})''')
    pred=np.zeros_like(true)
    for o in raw['walls']:
        x,y,w,h=[o[k] for k in ['x','y','w','h']]
        pred[y:y+h,x:x+w]=1
    tp=int((true&pred).sum())
    pp=int(pred.sum());gt=int(true.sum())
    pairs=sorted((np.hypot(x-o['x']-o['w']/2,y-o['y']-o['h']/2),i,j) for i,(x,y) in enumerate(doors) for j,o in enumerate(raw['doors']))
    found=set();used=set()
    for dist,i,j in pairs:
        if dist<=3 and i not in found and j not in used:found.add(i);used.add(j)
    return dict(seed=seed,style=style,tp=tp,pred=pp,gt=gt,hit=len(found),openings=len(raw['doors']),doors=len(doors),closed=raw['closed'],neural=raw['neural'],roomOK=raw['rooms']==len(doors))
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="msedge")
    a=browser.new_page()
    a.on('dialog',lambda d:d.accept())
    errors=[]
    a.on('pageerror',lambda e:errors.append(str(e)))
    assert version in ('old','new') and split in ('dev','test','stress','extra')
    old=subprocess.check_output(['git','show','48b7b37:sweep/parse.js']) if version=='old' else None
    import http.server,threading
    class Local(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            if old and self.path.split('?')[0]=='/parse.js':
                self.send_response(200)
                self.send_header('Content-Type','text/javascript')
                self.send_header('Content-Length',str(len(old)))
                self.end_headers()
                self.wfile.write(old)
            else:super().do_GET()
    class Server(http.server.ThreadingHTTPServer):
        request_queue_size=64
    httpd=Server(('127.0.0.1',0),Local)
    threading.Thread(target=httpd.serve_forever,daemon=True).start()
    rows=[]
    for seed in (range(12,15) if split=='dev' else range(301,305) if split=="extra" else range(201,205) if split=="stress" else range(101,109)):
        for style in (['tilted','blueprint','faint-outline'] if split=='stress' else ['solid','faded','outline']):
            a.goto(f'http://127.0.0.1:{httpd.server_port}/')
            row=score(a,seed,style)
            assert not errors,errors
            rows.append(row)
            print(seed,style,round(2*row['tp']/(row['pred']+row['gt']),3),row['hit'],row['closed'],row['neural'],flush=True)
            (out/(split+'-'+version+'.json')).write_text(json.dumps(rows,indent=2))
    browser.close()
    httpd.shutdown()
