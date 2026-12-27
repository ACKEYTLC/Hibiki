"""Read-only source audit, sample-indexed splitting, pristine local streaming copies."""
import argparse, collections, csv, hashlib, io, json, os, re, shutil, subprocess
from pathlib import Path
import soundfile as sf
from mutagen.flac import FLAC
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LIB = ROOT/'library'
PUB = ROOT/'public'
DATA = [
    ('modal','Nujabes-Modal Soul','Modal Soul',2005,'NJ · 01','#bc4927'),
    ('departure','Samurai Champloo','Departure',2004,'NJ · 02','#2a6588'),
    ('metaphor','Nujabes - Metaphorical','Metaphorical Music',2003,'NJ · 03','#ab5254'),
    ('hydeout','Nujabes - Hydeout','Hydeout Productions 2nd Collection',2007,'NJ · 04','#668181'),
    ('spirit','Nujabes - Spiritual','Spiritual State',2011,'NJ · 05','#317d66'),
    ('luv','Luv(sic)','Luv(sic) Hexalogy',2015,'NJ · 06','#9b6033')
]
# Locale/display metadata never replaces tags in original files.
TITLES={'departure-17':'四季ノ唄','modal-02':'Ordinary Joe','modal-03':'Reflection Eternal',
        'modal-04':'Luv(sic) Part 3','modal-05':'Music Is Mine','modal-08':'Thank You',
        'modal-09':"World’s End Rhapsody",'modal-11':'Flowers','modal-12':'Sea of Cloud',
        'modal-13':'Light on the Land','hydeout-14':'After Hanabi'}
SCENES={'modal-01':'feather','modal-03':'pigment','modal-10':'breath','departure-01':'cut',
        'departure-03':'lake','departure-17':'seasons','metaphor-03':'deck','metaphor-04':'clouds','hydeout-06':'stars',
        'hydeout-14':'hanabi','spirit-01':'dawn',**{f'luv-{i:02}':'letter' for i in range(1,7)}}

def write_json(file,data):
    tmp=file.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
    os.replace(tmp,file)

def pcm(file, bits):
    assert bits in (16,24)
    fmt='s%dle'%bits
    args=['ffmpeg','-nostdin','-v','error','-xerror','-i',str(file),'-map','0:a:0','-c:a','pcm_'+fmt,'-f',fmt,'-']
    h=hashlib.md5()
    with subprocess.Popen(args,stdout=subprocess.PIPE) as p:
        while b:=p.stdout.read(524288): h.update(b)
        if p.wait(): raise RuntimeError('decode error: '+str(file))
    return h.hexdigest()

def split_cue(folder):
    cue=next(folder.glob('*.cue'))
    src=next(folder.glob('*.flac'))
    text=cue.read_text('utf-8-sig')
    matches=re.findall(r'TRACK (\d+) AUDIO\s+TITLE "(.*?)"[\s\S]*?INDEX 01 (\d+):(\d+):(\d+)',text)
    original=FLAC(src)
    rate=original.info.sample_rate
    bits=original.info.bits_per_sample
    assert rate%75==0 and len(matches)==text.count('TRACK ')==14
    starts=[((int(m)*60+int(s))*75+int(f))*rate//75 for _,_,m,s,f in matches]+[original.info.total_samples]
    assert starts[0]==0 and all(a<b for a,b in zip(starts,starts[1:]))
    src_hash=pcm(src,bits)
    if original.info.md5_signature: assert src_hash==f'{original.info.md5_signature:032x}'
    h=hashlib.md5()
    files=[]
    with sf.SoundFile(src) as source:
        for (number,title,*_),start,end in zip(matches,starts,starts[1:]):
            dest=LIB/'audio'/f'modal-{number}.flac'
            tmp=dest.with_suffix('.work')
            with sf.SoundFile(tmp,'w',rate,source.channels,format='FLAC',subtype=source.subtype) as out:
                remain=end-start
                while remain:
                    block=source.read(min(65536,remain),dtype='int32')
                    if not len(block): raise ValueError('short read')
                    out.write(block)
                    remain-=len(block)
            a=FLAC(tmp)
            if original.tags: a.update(original.tags)
            a.update(title=title,tracknumber=number,tracktotal=str(len(matches)),album='Modal Soul',
                     artist='Nujabes',albumartist='Nujabes',date='2005',cue_start_sample=str(start))
            a.save()
            assert a.info.total_samples==end-start
            os.replace(tmp,dest)
            files.append(dest)
            for block in sf.blocks(dest,blocksize=65536,dtype='int32',always_2d=True):
                h.update(block.astype('<i4').view('uint8').reshape(-1,4)[:,4-bits//8:].tobytes())
    assert h.hexdigest()==src_hash, 'PCM mismatch after concatenation'
    shutil.copy2(cue,LIB/'Modal Soul.cue')
    write_json(LIB/'split.json',dict(source=src.name,startSamples=starts[:-1],totalSamples=starts[-1],
                sourcePCM=src_hash,concatenatedPCM=h.hexdigest(),rate=rate,bits=bits))
    print('CUE exact match',src_hash,flush=True)
    return files

def cover(key,folder,files):
    inventory=[]; options=[]
    def inspect(data,label,front):
        with Image.open(io.BytesIO(data)) as im:
            w,h=im.size
        inventory.append(dict(source=label,width=w,height=h,front=front))
        if front: options.append((min(w,h),len(data),label,data))
    for file in folder.rglob('*'):
        if file.suffix.lower() in {'.png','.jpg','.jpeg','.webp'}:
            inspect(file.read_bytes(),str(file.relative_to(folder)), 'cover' in file.stem.lower() and 'back' not in file.stem.lower())
    for file in files:
        for p in FLAC(file).pictures:
            inspect(p.data,str(file.name)+' #'+str(p.type),p.type in (0,3))
    if not options and key=='departure':
        inspect((LIB/'covers/departure.jpg').read_bytes(),'Victor VICL-61411 (official jacket)',True)
    _,_,name,data=max(options,key=lambda a:a[:2])
    with Image.open(io.BytesIO(data)) as im:
        raw=LIB/'covers'/(key+('.png' if im.format=='PNG' else '.jpg'))
        if not raw.exists() or raw.read_bytes()!=data: raw.write_bytes(data)
        im.thumbnail((1536,1536),Image.Resampling.LANCZOS)
        im.convert('RGB').save(PUB/'covers'/(key+'.webp'),quality=95,method=5)
    return dict(used=name,images=inventory)

def main(base):
    for d in [LIB/'audio',LIB/'covers',PUB/'covers']: d.mkdir(exist_ok=True,parents=True)
    albums=[]; audit=[]; covers={}; hashes=collections.defaultdict(list); cueFiles={}
    for key,prefix,name,year,cat,ink in DATA:
        folder=next(d for d in base.iterdir() if d.name.startswith(prefix) and d.is_dir())
        print(key,flush=True)
        cueFiles[key]=[(p.name,len(re.findall(rb'(?m)^FILE ',p.read_bytes()))) for p in folder.rglob('*.cue')]
        files=split_cue(folder) if key=='modal' else sorted(folder.rglob('*.flac'))
        covers[key]=cover(key,folder,files)
        tracks=[]
        for i,file in enumerate(files,1):
            id=f'{key}-{i:02}'
            dest=LIB/'audio'/(id+'.flac')
            if file!=dest:
                if not dest.exists() or hashlib.file_digest(dest.open('rb'),'sha256').digest()!=hashlib.file_digest(file.open('rb'),'sha256').digest():
                    shutil.copyfile(file,dest.with_suffix('.work'))
                    os.replace(dest.with_suffix('.work'),dest)
            a=FLAC(dest); info=a.info
            tag=lambda k,d='':a.get(k,[d])[0]
            digest=pcm(dest,info.bits_per_sample)
            if info.md5_signature: assert digest==f'{info.md5_signature:032x}', file
            hashes[digest].append(id)
            raw=tag('title',file.stem)
            artist=tag('artist','Nujabes')
            disc=int(tag('discnumber','1').split('/')[0]); no=int(tag('tracknumber',str(i)).split('/')[0])
            title=re.split(r'\s*\(feat(?:uring)?\.?\s*',raw,flags=re.I)
            credit=title[1].rstrip(')').strip().replace('Starr&Akin','Starr & Akin') if len(title)>1 else ''
            if key=='luv' and i<=6: credit='Shing02'
            if id=='departure-17': artist='MINMI'
            t=dict(id=id,title=TITLES.get(id,title[0]),artist=artist,credit=credit,disc=disc,no=no,
                   duration=round(info.length,5),bits=info.bits_per_sample,rate=info.sample_rate,scene=SCENES.get(id,'press'))
            tracks.append(t)
            audit.append(dict(**t,source=str(file.relative_to(base)) if key!='modal' else str(next(folder.glob('*.flac')).relative_to(base)),
               album=tag('album'),sourceTitle=raw,sourceArtist=tag('artist'),samples=info.total_samples,channels=info.channels,
               bytes=dest.stat().st_size,decodedMD5=digest,embeddedMD5=bool(info.md5_signature),pictures=len(a.pictures)))
            print(id, end=' ',flush=True)
        print(flush=True)
        albums.append(dict(id=key,name=name,year=year,cat=cat,ink=ink,tracks=tracks))
    write_json(LIB/'audit.json',dict(tracks=audit,covers=covers,cues=cueFiles,duplicates=[v for v in hashes.values() if len(v)>1]))
    with (LIB/'tracks.csv').open('w',encoding='utf-8-sig',newline='') as f:
        output=csv.DictWriter(f,fieldnames=list(audit[0])); output.writeheader(); output.writerows(audit)
    write_json(PUB/'index.json',albums)
    print(len(audit),'tracks',len(hashes),'unique',round(sum(t['duration'] for t in audit),2),'seconds')

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--source',type=Path,default=ROOT.parent)
    main(ap.parse_args().source.resolve())

