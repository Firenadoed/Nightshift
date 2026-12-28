"""Build a fresh, layered LibreSprite project for the extended room.

Run with Sprites/StudyHall.aseprite to export the current hand-edited layout.
Without arguments this packs a fresh copy of the original station study.
Never overwrites a source project. Coordinates use the new 576x360 frame.
"""
import sys
import uuid
from pathlib import Path
from struct import pack, unpack_from
from zlib import compress, decompress
from PIL import Image, ImageDraw

base = Path(__file__).resolve().parents[1]
public = base / 'public'
W, H = 576, 360
names = ['Extended floor', 'Walls and furniture', 'Terminal', 'QA bench',
         'Inbox', 'Field notebook', 'Art rail', 'Plants', 'Signals']


def scene(night, frame, old=None):
    layers = [Image.new('RGBA', (W, H)) for _ in names]
    d = ImageDraw.Draw(layers[0])
    tile, seam, edge = ('#a19ac9','#8078aa','#615884') if night else ('#dad9d0','#aaa9ad','#807f9b')
    ink = '#29233f'
    d.polygon([(12,214),(288,91),(564,214),(564,229),(288,352),(12,229)],edge,ink)
    d.polygon([(288,341),(564,218),(564,229),(288,352)],'#4f486b',ink)
    d.polygon([(12,218),(288,95),(564,218),(288,341)],tile,ink)
    for i in range(1, 11):
        x, y = round(i*27.6), round(i*12.3)
        d.line((12+x,218+y,288+x,95+y),seam)
        d.line((564-x,218+y,288-x,95+y),seam)
    wall = '#b8a1d8' if night else '#ffe9c3'
    for x, sign in [(12,1),(564,-1)]:
        d.polygon([(x,218),(x,133),(x+sign*37,117),(x+sign*37,201)],wall,ink)
        for y, col in [(134,ink),(138,'#91566a'),(212,edge),(216,ink)]:
            d.line((x,y,x+sign*37,y-16),col,2)
    if old is None:old = Image.open(public / f'room{night}.png').convert('RGBA')
    # Drop the old front fascia where the new floor continues.
    for x in range(old.width):
        line = round(311-abs(x-260)*.434)
        for y in range(line,old.height):
            old.putpixel((x,y),(0,0,0,0))
    layers[1].paste(old,(28,5))
    cream, wood, dark, light, mint = '#ffedbc','#d58253','#824756','#ffbb72','#80e1bc'
    def rect(x,y,w,h,c,b=None):
        d.rectangle((x,y,x+w-1,y+h-1),c,b)
    def box(x,y,w,h,c,side,top):
        d.polygon([(x,y),(x+w,y-w//3),(x+w+10,y-w//3+5),(x+10,y+5)],top,ink)
        d.polygon([(x,y),(x+10,y+5),(x+10,y+h+5),(x,y+h)],side,ink)
        d.polygon([(x+10,y+5),(x+w+10,y-w//3+5),(x+w+10,y-w//3+5+h),(x+10,y+5+h)],c,ink)
    def wall_panel(x,y,w,h):
        for i in range(w):
            dy=y+round(i*.434)
            rect(x+i,dy,1,h,ink)
            if 1<i<w-2: rect(x+i,dy+2,1,h-4,'#706883')
            if 3<i<w-4: rect(x+i,dy+4,1,h-8,'#1b3348')
    d = ImageDraw.Draw(layers[2])
    wall_panel(379,63,47,31)
    for i in range(4):
        x,y=386+i*9,84+i*4
        rect(x,y-9,6,10,'#254858')
        for j in range([3,5,2,4][i]):
            rect(x,y-j*3,5,2,[mint,'#f8cf75','#a8bdfa',mint][i])
    d = ImageDraw.Draw(layers[3])
    d.ellipse((415,248,484,265),'#30244c55')
    for x,y in [(418,242),(430,249),(479,229)]: rect(x,y,4,15,dark,ink)
    box(416,240,55,5,wood,dark,light)
    box(431,212,27,21,'#c6c1cc','#857992',cream)
    for i in range(21):
        x,y=444+i,218-i//3
        rect(x,y,1,14,ink)
        if 0<i<20: rect(x,y+1,1,12,'#244356')
    for j in range(3):
        d.line((448,222+j*3,454+j*2,220+j*3),mint)
    box(438,238,19,2,'#ac9cb4','#887895',cream)
    box(419,231,9,3,cream,dark,'#ffebc9')
    rect(468,218,6,10,wood,ink)
    for i in range(3): d.line((469+i*2,220,468+i*3,212+i),['#ffdb7f','#aa4855',ink][i])
    d = ImageDraw.Draw(layers[4])
    d.ellipse((225,299,271,310),'#30244c55')
    box(226,284,30,16,wood,dark,light)
    box(227,280,28,4,'#d55749',dark,cream)
    for y in (289,295):
        d.line((240,y,261,y-7),dark,2)
        rect(249,y-4,5,2,cream)
    d = ImageDraw.Draw(layers[5])
    box(223,142,14,3,'#386673',ink,'#73b3ad')
    d.line((228,142,239,139),cream)
    rect(237,144,3,6,'#e65455')
    d = ImageDraw.Draw(layers[6])
    for x,y in [(60,197),(92,183),(77,195)]: rect(x,y,3,14,wood,ink)
    for i in range(38):
        y=168-round(i*.434)
        rect(58+i,y,1,31,ink)
        if 1<i<36: rect(58+i,y+2,1,27,wood)
        if 4<i<33 and i not in (18,19):
            rect(58+i,y+6,1,18,cream)
            rect(58+i,y+8,1,12,'#87b6d6' if i<18 else '#ec9395')
            rect(58+i,y+13+i%5,1,6,'#538977' if i<18 else '#96628d')
    d = ImageDraw.Draw(layers[7])
    for x,y in [(25,211),(542,210),(325,310)]:
        d.ellipse((x-10,y-3,x+13,y+3),'#30244c66')
        rect(x-6,y-13,13,13,wood,ink)
        rect(x-8,y-14,17,4,light,ink)
        for dx,dy,c in [(-9,18,'#377473'),(11,19,'#418674'),(2,28,'#62a486'),(-5,24,'#88bf79'),(6,16,'#579774')]:
            d.polygon([(x,y-12),(x+dx-4,y-dy+3),(x+dx,y-dy-4),(x+dx+4,y-dy+3)],c,ink)
    d = ImageDraw.Draw(layers[8])
    for i,x,y in [(6,13,31),(3,38,-7)]:
        shifted=Image.new('RGBA',(W,H))
        shifted.paste(layers[i],(x,y))
        layers[i]=shifted
    # A full-size transparent cel keeps the signal layer editable in LibreSprite.
    rect(414,103,3,2,mint)
    rect(499,220,2,2,mint)
    for i in range(frame+1): rect(483+i*4,221-i,3,1,mint)
    if night:
        for layer in layers[2:8]:
            alpha=layer.getchannel('A')
            layer.paste((67,43,148,255),(0,0,W,H),alpha.point(lambda a: 75 if a else 0))
            layer.putalpha(alpha)
    return layers


def chunk(kind, data):
    return pack('<IH',6+len(data),kind)+data


def build():
    frames = []
    for f in range(8):
        chunks = []
        if not f:
            for name in names:
                chunks.append(chunk(0x2004,pack('<6HB3xH',3,0,0,0,0,0,255,len(name))+name.encode()))
            tags = pack('<H8x',2)
            for i,label in enumerate([b'Day',b'Evening']):
                tags += pack('<HHB8x4xH',i*4,i*4+3,0,len(label))+label
            chunks.append(chunk(0x2018,tags))
        for n,l in enumerate(scene(f//4,f%4)):
            chunks.append(chunk(0x2005,pack('<HhhBH7xHH',n,0,0,255,2,W,H)+compress(l.tobytes())))
        body = b''.join(chunks)
        frames.append(pack('<IHHH2xI',16+len(body),0xf1fa,len(chunks),240,len(chunks))+body)
    data=b''.join(frames)
    path=base/'Sprites'/f'Stations-{uuid.uuid4().hex[:10]}-edit.aseprite'
    with path.open('xb') as out:
        out.write(pack('<I5HIH8xB3xHBB',128+len(data),0xa5e0,8,W,H,32,1,240,0,256,1,1).ljust(128,b'\0')+data)
    print(path.as_posix())


def export(path):
    data=Path(path).read_bytes()
    assert unpack_from('<I5H',data)==(len(data),0xa5e0,8,W,H,32)
    pos=128
    prev={}
    visible=[]
    leds=Image.new('RGBA',(40*4,24*2))
    for f in range(8):
        size,magic,count,ms=unpack_from('<IHHH',data,pos)
        assert magic==0xf1fa
        pos+=16
        composite=Image.new('RGBA',(W,H))
        for _ in range(count):
            size,t=unpack_from('<IH',data,pos)
            z=data[pos+6:pos+size]
            pos+=size
            if t==0x2004:
                visible.append(bool(unpack_from('<H',z)[0]&1))
            if t!=0x2005: continue
            n,x,y,opacity,kind=unpack_from('<HhhBH',z)
            img=prev[unpack_from('<H',z,16)[0],n] if kind==1 else Image.frombytes('RGBA',unpack_from('<HH',z,16),decompress(z[20:]) if kind==2 else z[20:])
            prev[f,n]=img
            if not visible[n]: continue
            composite.alpha_composite(img,(x,y))
            if n==8:
                signals=Image.new('RGBA',(W,H))
                signals.paste(img,(x,y))
                leds.paste(signals.crop((356,189,396,213)),(f%4*40,f//4*24))
        if f%4==0:
            composite.save(public/f'studio{f//4}.png')
    assert len(prev)==72 and pos==len(data)
    leds.save(public/'station-leds.png')
    print('Verified 72 cels; exported day and evening.')

if __name__=='__main__':
    if '--signals' in sys.argv:
        # Full-canvas starting layer for drawing the status strip in LibreSprite.
        name=b'Desk markers'
        layer=chunk(0x2004,pack('<6HB3xH',3,0,0,0,0,0,255,len(name))+name)
        cel=chunk(0x2005,pack('<HhhBH7xHH',0,0,0,255,2,128,16)+compress(bytes(128*16*4)))
        data=pack('<IHHH2xI',16+len(layer+cel),0xf1fa,2,140,2)+layer+cel
        path=base/'Sprites'/f'Signals-{uuid.uuid4().hex[:10]}-edit.aseprite'
        with path.open('xb') as out:
            out.write(pack('<I5HIH8xB3xHBB',128+len(data),0xa5e0,1,128,16,32,1,140,0,256,1,1).ljust(128,b'\0')+data)
        print(path.as_posix())
    else:
        export(sys.argv[1]) if len(sys.argv)>1 else build()
