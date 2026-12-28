"""Pack the RGBA atlas into one native LibreSprite animation. No sequence import."""
from PIL import Image
from pathlib import Path
from struct import pack,unpack_from
from zlib import compress,decompress
import sys
base=Path(__file__).resolve().parent.parent
folder=base/'Sprites'
recess='--recess' in sys.argv
if recess:sys.argv.remove('--recess')
antics='--antics' in sys.argv
midnight='--midnight' in sys.argv
if midnight:
    import midnight as night
    sys.argv.remove('--midnight')
    W,H,N,frame_count=96,96,6,night.FRAMES
elif antics:
    sys.argv.remove('--antics')
    sheets=[Image.open(base/f'public/antics{j}.png').convert('RGBA') for j in range(6)]
    W,H,N=96,96,6
    frame_count=180
    assert all(sheet.size==(12*W,15*H) for sheet in sheets)
else:
    atlas=Image.open(base/('public/recess.png' if recess else 'public/actors.png')).convert('RGBA')
    W,H,N=(56,72,6) if recess else (48,56,12)
    frame_count=8
width,height=6*W,H*(N//6)
if not (antics or midnight):assert atlas.size==(width,height*frame_count)
def chunk(t,data):
    return pack('<IH',6+len(data),t)+data
def layer(n):
    name=(('Member ' if n<6 else 'Laptop ')+str(n%6+1)).encode()
    if antics:name=[b'Komaro',b'Ume',b'Tan',b'Hisako',b'Arisu',b'Hiratsuka'][n]
    if midnight:name=night.names[n].encode()
    return chunk(0x2004,pack('<6HB3xH',3,0,0,0,0,0,255,len(name))+name)
def tile(f,n):
    if midnight:return night.sprite(n,f)
    if antics:
        x=f%12*W;y=f//12*H
        return sheets[n].crop((x,y,x+W,y+H))
    x=n%6*W;y=f*height+n//6*H
    return atlas.crop((x,y,x+W,y+H))
def frame(f):
    pieces=[] if f else [layer(n) for n in range(N)]
    if midnight and not f:
        tags=[(0,7,b'Typing'),(8,15,b'Walking'),(16,night.SCENES-1,b'Idle')]
        for i,label in enumerate([b'Antic A',b'Antic B',b'Antic C']):
            start=night.SCENES+i*night.PER_SCENE
            tags.append((start,start+night.PER_SCENE-1,label))
        tags.append((night.LAPTOP,night.FRAMES-1,b'Terminals'))
        pieces.append(chunk(0x2018,pack('<H8x',len(tags))+b''.join(
            pack('<HHB8x4xH',a,b,0,len(label))+label for a,b,label in tags)))
    for n in range(N):
        pixels=compress(tile(f,n).tobytes())
        pieces.append(chunk(0x2005,pack('<HhhBH7xHH',n,n%6*W,n//6*H,255,2,W,H)+pixels))
    data=b''.join(pieces)
    return pack('<IHHH2xI',len(data)+16,0xf1fa,len(pieces),140,len(pieces))+data
def check(p):
    data=p.read_bytes()
    assert unpack_from('<I5H',data)==(len(data),0xa5e0,frame_count,width,height,32)
    pos=128;layers=0;prev={};verified={}
    for f in range(frame_count):
        size,magic,count,ms=unpack_from('<IHHH',data,pos)
        assert magic==0xf1fa and ms==140
        end=pos+size;pos+=16
        seen=set()
        for _ in range(count):
            sz,t=unpack_from('<IH',data,pos)
            z=data[pos+6:pos+sz];pos+=sz
            if t==0x2004:layers+=1
            if t!=0x2005:continue
            n,x,y,opacity,kind=unpack_from('<HhhBH',z)
            assert opacity==255
            if kind==1:
                img=prev[unpack_from('<H',z,16)[0],n]
            else:
                assert kind in (0,2)
                img=Image.frombytes('RGBA',unpack_from('<HH',z,16),decompress(z[20:]) if kind==2 else z[20:])
            prev[f,n]=img
            actual=Image.new('RGBA',(W,H))
            actual.paste(img,(x-n%6*W,y-n//6*H))
            assert actual.tobytes()==tile(f,n).tobytes(),(f,n)
            if midnight:verified[f,n]=actual
            seen.add(n)
        assert pos==end and len(seen)==N
    assert layers==N and pos==len(data)
    if midnight and len(sys.argv)>1:night.export(verified)
    print(f'Verified {frame_count} frames, {N} layers, {frame_count*N} pixel-exact cels:',p)
if __name__=='__main__':
    if len(sys.argv)>1:
        check(Path(sys.argv[1]))
    else:
        body=b''.join(frame(f) for f in range(frame_count))
        head=pack('<I5HIH8xB3xHBB',128+len(body),0xa5e0,frame_count,width,height,32,1,140,0,256,1,1)
        stem='MidnightBand' if midnight else 'Antics' if antics else 'Recess' if recess else 'Clubroom'
        p=folder/(stem+'.aseprite')
        if p.exists():
            import uuid
            p=folder/f'{stem}-{uuid.uuid4().hex[:10]}-edit.aseprite'
        with p.open('xb') as w:w.write(head.ljust(128,b'\0')+body)
        check(p)
        (folder/('latest-midnight.txt' if midnight else 'latest-antics.txt' if antics else 'latest-recess.txt' if recess else 'latest.txt')).write_text(p.as_posix(),encoding='utf8')
