"""Two time resolutions for the visual layer. Emits only envelopes and event weights."""
from pathlib import Path
import os, sys, json, subprocess, base64
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
import numpy as np
from scipy import signal, ndimage as nd, fft
from concurrent.futures import ThreadPoolExecutor

ROOT=Path(__file__).resolve().parents[1]
SR,FPS=24000,100
def norm(a,q=97.5):
    lo,hi=np.percentile(a,[4,q])
    return np.clip((a-lo)/(hi-lo+1e-6),0.,1.)

def features(y,n,edges):
    win=np.hanning(n).astype('f')
    x=np.lib.stride_tricks.sliding_window_view(np.pad(y,n//2),n)[::SR//FPS]
    freq=fft.rfftfreq(n,1/SR)
    spans=[slice(*freq.searchsorted(edge)) for edge in edges]
    data=[]
    for k in range(0,len(x),1024):
        left=max(k-3,0)
        z=np.abs(fft.rfft(x[left:k+1024]*win))*(128/n)
        log=np.log1p(z*7.1)
        delta=np.maximum(log[2:]-np.maximum(log[:-2],nd.maximum_filter1d(log[:-2],3,axis=1)*.82),0)
        onset=np.pad(delta,((2,0),(0,0)))
        bands=[]
        for span in spans:
            bands.extend([np.sqrt(np.mean(z[:,span]**2,axis=1)),np.mean(onset[:,span],axis=1)])
        data.append(np.stack(bands,axis=1)[k-left:])
    return np.concatenate(data).T

def analyse_hits(path):
    y=np.frombuffer(subprocess.check_output(['ffmpeg','-nostdin','-v','error','-threads','1','-i',str(path),
        '-map','0:a:0','-ac','1','-ar',str(SR),'-f','f32le','-']),np.float32)
    bass,lo,body,chest,reed,formant=features(y,2048,[(30,123),(123,294),(294,1620)])
    bite,clap,edge,metal,sheen,air=features(y,512,[(1140,3700),(3700,6580),(6580,11500)])
    def avg(x,s):return nd.gaussian_filter1d(x,s*FPS)
    def diff(x):
        z=norm(np.log1p(12*x),99.8)
        return norm(np.maximum(avg(z,.009)-avg(z,.077),0),99.5)
    def detect(x,dist,delay):
        # Local attack contrast preserves ghost notes against loud choruses.
        a=avg(x,.008)
        floor=avg(a,.183)
        contrast=np.maximum(a-floor*.98,0.)
        dev=np.sqrt(avg(contrast**2,2.04))
        weight=norm(contrast/(dev+.059),99.7)
        idx=signal.find_peaks(weight,prominence=.147,distance=int(dist*FPS),height=.224)[0]
        return [[max(0,round((int(i)-delay)/FPS,3)),round(float(weight[i]),3)] for i in idx]
    bassA=norm(lo,99.45);chestA=norm(chest,99.4)
    hatA=.68*norm(air,99.47)+.32*diff(sheen)
    hitA=.46*norm(clap,99.56)+.31*norm(metal,99.48)+.23*diff(bite)
    vowel=norm(formant,99.63)
    pressure=norm(avg(np.log1p(17*reed),.127),99)
    phrase=norm(avg(np.log1p(21*reed+7*bite),.63),99)
    loudness=norm(avg(np.log1p(14*bass),.064),99)
    airiness=norm(avg(np.log1p(31*sheen+14*edge),.081))
    bands=np.column_stack([pressure,phrase,loudness,airiness])
    return dict(rate=FPS//5,env=base64.b64encode(np.rint(255*bands[::5]).astype('u1').tobytes()).decode(),
        thump=detect((.56*bassA+.27*diff(bass)+.17*chestA)*(.3+.7*norm(bass))*(1-.22*hatA),.163,1),
        snap=detect(hitA*(.26+.43*chestA+.31*norm(bite))*(1-.29*bassA),.126,1),
        ticks=detect(hatA*(.42+.58*norm(sheen))*(1-.41*hitA),.072,1),
        inflection=detect((.55*vowel+.25*diff(reed)+.2*norm(clap))*(1-.49*hitA),.099,1))

def update(name):
    dst=ROOT/'public/scores'/(name+'.json')
    score=json.loads(dst.read_text())
    score['accents']=analyse_hits(ROOT/'library/audio'/(name+'.flac'))
    tmp=dst.with_suffix('.part')
    tmp.write_text(json.dumps(score,separators=(',',':')))
    os.replace(tmp,dst)
    print(name,len(score['accents']['snap']),flush=True)
if __name__=='__main__':
    names=sys.argv[1:] or [p.stem for p in sorted((ROOT/'public/scores').glob('*.json'))]
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(update,names))
