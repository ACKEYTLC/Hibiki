"""Analysis only. Playback uses the original sample rate. No track audio in scores."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
from pathlib import Path
import argparse, base64, json, subprocess, hashlib, time
import numpy as np
from scipy import signal, ndimage as nd, fft
from accents import analyse_hits

ROOT=Path(__file__).resolve().parents[1]
FPS=80
RATE=16000
HOP=RATE//FPS
N=1024
FIELDS=['rms','low','mid','high','bright','attack','tone','drum','trend','hueX','hueY','silence']
freq=fft.rfftfreq(N,1/RATE)
window=np.hanning(N).astype('f')
chroma=np.zeros((len(freq),12),'f')
for i,f in enumerate(freq):
    if 92<f<3300: chroma[i,round(69+12*np.log2(f/440))%12]=1

def scale(x,lo=4,hi=97):
    l,h=np.percentile(x,[lo,hi])
    return np.clip((x-l)/max(h-l,1e-7),0,1)
def smooth(x,width):
    return nd.gaussian_filter1d(x,width*FPS,axis=0)
def extract(file):
    y=np.frombuffer(subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',str(file),
        '-map','0:a:0','-ac','1','-ar',str(RATE),'-f','f32le','-']),np.float32)
    frames=np.lib.stride_tricks.sliding_window_view(np.pad(y,N//2),N)[::HOP]
    pieces=[]
    for i in range(0,len(frames),1024):
        start=max(0,i-16)
        block=frames[start:i+1040]
        a=np.abs(fft.rfft(block*window))
        rms=np.sqrt((block**2).mean(1))
        bands=[np.sqrt((a[:,(freq>=x)&(freq<y)]**2).mean(1)) for x,y in [(25,160),(160,2200),(2200,7800)]]
        bright=(a@freq)/(a.sum(1)+1e-7)
        # Soft time/frequency median masks. Group bins to keep peak RAM low.
        reduced=a[:,:512].reshape(len(a),128,4).mean(2)
        tonal=nd.median_filter(reduced,size=(15,1))
        transient=nd.median_filter(reduced,size=(1,9))
        mask=tonal**2/(tonal**2+transient**2+1e-8)
        harm=a[:,:512]*np.repeat(mask,4,axis=1)
        tone=np.sqrt((harm[:,9:170]**2).sum(1))
        drum=np.sqrt(((reduced*(1-mask))**2).sum(1))
        pitch=harm@chroma[:512]
        flux=np.maximum(0,np.diff(np.log1p(a*4),axis=0,prepend=np.log1p(a[:1]*4)))
        out=np.column_stack([rms,*bands,bright,flux.mean(1),tone,drum,
                 flux[:,2:10].mean(1),flux[:,10:135].mean(1),flux[:,135:].mean(1),pitch])
        pieces.append(out[i-start:i-start+1024])
    return np.concatenate(pieces)

def beats(x,bass):
    env=np.maximum(0,x-smooth(x,.18)*.75)
    scores=signal.correlate(env-env.mean(),env-env.mean(),mode='full',method='fft')[len(x)-1:]
    lags=np.arange(int(FPS*60/140),int(FPS*60/67))
    v=(scores[lags]+.42*scores[2*lags]+.15*scores[4*lags])*np.exp(-.5*(np.log2(lags/52)/.6)**2)
    period=lags[v.argmax()]
    # Dynamic programming, local timing may depart from the autocorrelation peak.
    local=smooth(env,.018)+.15*bass
    local=local/(local.std()+1e-8)
    cost=np.zeros_like(local); parent=np.full(len(cost),-1)
    gaps=np.arange(int(period*.66),int(period*1.45)+1)
    penalty=85*np.log(gaps/period)**2
    for i,accent in enumerate(local):
        prev=i-gaps
        value=cost[prev]-penalty
        value[prev<0]=-1
        j=value.argmax()
        if value[j]>0: parent[i]=prev[j]
        cost[i]=accent+max(0,value[j])
    last=len(x)-period+cost[-period:].argmax()
    grid=[]
    while last>=0: grid.append(last); last=parent[last]
    grid=np.array(grid[::-1])
    phase=max(range(4),key=lambda p:np.mean(bass[grid[p::4]]+.2*env[grid[p::4]]))
    return grid,phase

def render(file,key):
    raw=extract(file)
    rms,low,mid,high,bright,flux,tone,drum,kick,mel,hat=raw[:,:11].T
    pitch=smooth(raw[:,11:],.18)
    pitch/=pitch.sum(1,keepdims=True)+1e-7
    angle=np.exp(1j*(np.arange(12)*7%12)*np.pi/6)
    vector=smooth(pitch@angle,.9)
    trend=scale(smooth(rms,4))
    level=lambda a:scale(np.sqrt(np.maximum(0,a)),2,99)
    fields=[level(rms),level(low),level(mid),level(high),scale(bright),scale(flux,5,99),level(tone),level(drum),trend,
            .5+.5*np.clip(vector.real*4,-1,1),.5+.5*np.clip(vector.imag*4,-1,1),np.float32(rms<.002)]
    matrix=np.column_stack(fields)
    attacks=scale(flux,15,99.7)
    accents=scale(kick,25,99.6)
    grid,phase=beats(attacks,accents)
    times=lambda v:np.round(v/FPS,4).tolist()
    def peaks(band,dist,threshold):
        f=scale(band,25,99.8)
        p=signal.find_peaks(f,distance=int(FPS*dist),prominence=.19,height=threshold)[0]
        return times(p)
    # Detect changes in 4-second contexts at both sides, snap to accented beats.
    features=np.column_stack([matrix[:,:8],pitch*2.5])
    blurred=nd.uniform_filter1d(features,4*FPS,axis=0)
    change=np.linalg.norm(np.roll(blurred,2*FPS,axis=0)-np.roll(blurred,-2*FPS,axis=0),axis=1)
    changes=signal.find_peaks(change,distance=13*FPS,prominence=.1)[0]
    changes=changes[(changes>7*FPS)&(changes<len(rms)-7*FPS)]
    picks=sorted(changes[change[changes].argsort()[-max(3,round(len(rms)/FPS/25)):]])
    bars=grid[phase::4]
    segments=np.array([bars[np.abs(bars-i).argmin()] for i in picks])
    matrix=nd.uniform_filter1d(matrix,4,axis=0)[::4]
    packed=np.round(matrix*255).astype('u1').tobytes()
    return dict(source=key,accents=analyse_hits(file),rate=FPS//4,fields=FIELDS,data=base64.b64encode(packed).decode(),
        bpm=round(60*FPS*(len(grid)-1)/(grid[-1]-grid[0]),2),beats=times(grid),barOffset=int(phase),
        sections=times(segments),peak=round(trend.argmax()/FPS,3),kicks=peaks(kick,.19,.46),
        notes=peaks(mel,.16,.43),onsets=peaks(flux,.09,.38),hats=peaks(hat,.11,.52))

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--all',action='store_true')
    ap.add_argument('--force',action='store_true')
    ap.add_argument('ids',nargs='*')
    args=ap.parse_args()
    start=time.time()
    out=ROOT/'public/scores';out.mkdir(exist_ok=True,parents=True)
    tracks=json.loads((ROOT/'library/audit.json').read_text('utf8'))['tracks']
    rev=hashlib.sha1(Path(__file__).read_bytes()+Path(__file__).with_name('accents.py').read_bytes()).hexdigest()[:8]
    for track in sorted(tracks,key=lambda t:t['scene']=='press'):
        name=track['id']
        if not (name in args.ids if args.ids else (args.all or track['scene']!='press')): continue
        dest=out/(name+'.json');key=rev+':'+track['decodedMD5']
        if not args.force and dest.exists() and json.loads(dest.read_text())['source']==key:continue
        score=render(ROOT/'library/audio'/(name+'.flac'),key)
        tmp=dest.with_suffix('.tmp')
        tmp.write_text(json.dumps(score,separators=(',',':')),encoding='utf8')
        os.replace(tmp,dest)
        print(round(time.time()-start),name,score['bpm'],score['sections'],flush=True)
