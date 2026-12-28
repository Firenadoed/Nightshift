"""Pack the Midnight studio layers, or export a saved LibreSprite project."""
from pathlib import Path
from PIL import Image, ImageDraw
from struct import pack, unpack_from
from zlib import compress, decompress
from random import Random
import sys,uuid
from room_stations import base,public,chunk,scene
import club

W,H=576,360
ink='#14152e';cyan='#60f7ef';pink='#fa7dc6';gold='#ffd184';ice='#d2faff'
violet='#846ddc';navy='#262345';steel='#514f80'
def art():
    layers={}
    def layer(name):
        nonlocal pen
        layers[name]=Image.new('RGBA',(W,H))
        pen=ImageDraw.Draw(layers[name])
    def rect(x,y,w,h,c,o=None):pen.rectangle((x,y,x+w-1,y+h-1),c,o)
    def line(x,y,X,Y,c,w=1):pen.line((x,y,X,Y),c,w)
    def shape(points,c,o=ink):pen.polygon(points,c,o)
    def ellipse(x,y,w,h,c,o=ink):pen.ellipse((x,y,x+w-1,y+h-1),c,o)
    pen=None
    rng=Random(44)
    shell,walls=scene(1,0,club.scene(1,studio=True))[:2]
    shell.alpha_composite(walls)
    # Preserve the original isometric grid and all desk hit targets.
    r,g,b,a=shell.split()
    cool=Image.merge('RGBA',(r.point(lambda v:8+v*.41),g.point(lambda v:8+v*.52),
                               b.point(lambda v:20+v*.64),a))
    layers['Indigo room']=cool
    layer('City after midnight')
    # A new skyline anchored to each window pane.
    for x in range(152,264):
        top=round(152-x*.43)
        for k in range(44):
            v=k/44
            pen.point((x,top+k),(int(32+149*v*v),int(39+39*v),int(111+80*v),255))
    for i in range(65):
        x=rng.randrange(153,259)
        pen.point((x,round(153-x*.43)+rng.randrange(23)),rng.choice([ice,pink,cyan]))
    ellipse(180,77,18,18,'#ffe4c9',None)
    ellipse(184,75,15,15,'#4d418c',None)
    for x in range(152,263,8):
        h=rng.randint(7,22)
        y=round(195-x*.43)-h
        rect(x,y,8,h-2,rng.choice([navy,'#3a386d','#30357b']))
        if h>17:line(x+4,y,x+4,y-5,navy);rect(x+4,y-6,1,1,pink)
        for k in range(2,h-4,4):
            for m in [1,4]:
                if rng.random()<.7:rect(x+m,y+k,2,2,rng.choice([cyan,pink,gold,steel]))
    for x in [152,172,206,242,262]:
        y=round(152-x*.43)
        rect(x,y,2,44,ink);rect(x+2,y,1,43,'#786fab')
    for k in [0,42]:
        line(152,87+k,263,39+k,ink,2)
    line(151,132,264,83,cyan)
    line(292,21,530,121,'#9e83fa',2)
    line(42,202,130,164,'#7779dc')
    line(17,221,288,337,'#9582db');line(288,337,559,221,'#509ebc')
    # Distinct midnight sign, drawn in the right wall's projection.
    layer('Neon sign and QA display')
    shape([(299,30),(373,62),(373,101),(299,70)],ink,violet)
    font={'M':[17,27,21,17,17,17,17],'I':[7,2,2,2,2,2,7],
          'D':[14,9,9,9,9,9,14],'N':[17,25,25,21,19,19,17],
          'G':[15,16,16,19,17,17,15],'H':[17,17,17,31,17,17,17],
          'T':[31,4,4,4,4,4,4]}
    pos=309
    for ch in 'MIDNIGHT':
        bits=font[ch];w=max(bits).bit_length()
        for y,row in enumerate(bits):
            for x in range(w):
                if row&(1<<(w-1-x)):
                    u=pos+x
                    rect(u,42+int((u-299)*.43)+2*y,1,2,cyan if pos<334 else pink)
        pos+=w+2
    for i in range(3):
        line(310+i*17,65+i*7,323+i*17,70+i*7,[pink,violet,cyan][i])
    for x,y in [(304,37),(363,66),(365,90)]:
        line(x-2,y,x+2,y,ice);line(x,y-2,x,y+2,ice)
    # Mixing console: signal lights and individual faders.
    shape([(264,188),(284,178),(307,188),(287,198)],navy,ink)
    for i in range(6):
        x,y=270+i*3,188+round(i*1.4)
        line(x,y,x+9,y-4,'#8381ac')
        k=[3,6,1,5,3,7][i]
        line(x+k-1,y-k//2-1,x+k+1,y-k//2,ice)
        rect(x+12,y-6,2,2,pink if i%3==1 else cyan)
    for x,y,X,Y,c in [(201,191,304,235,pink),(165,165,198,179,cyan),(323,241,355,255,cyan),
                      (356,255,421,228,violet),(335,211,361,200,cyan),(366,198,391,187,pink)]:
        line(x,y,X,Y,c)
    # Black kitten with amber eyes and a curled tail.
    layer('Cat and lounge')
    ellipse(126,211,33,16,'#39365b',None)
    ellipse(134,211,24,13,navy)
    line(155,221,160,219,ink,3);line(161,218,161,214,ink,3)
    shape([(128,210),(133,214),(138,214),(143,210),(143,221),(140,224),(131,224),(128,222)],navy)
    for x in [131,138]:rect(x,218,3,2,gold)
    rect(135,221,2,1,pink);line(146,213,151,214,violet)
    for x,y,c in [(364,146,'#724686'),(405,163,'#405890')]:
        ellipse(x-23,y-14,47,29,c)
        ellipse(x-21,y-11,42,20,'#373362',None)
        line(x-19,y+7,x-4,y+13,pink if x<380 else cyan)
    layer('Espresso bar')
    # A tray of set lists beside the coffee maker.
    shape([(305,95),(319,89),(334,95),(320,103)],navy)
    shape([(308,94),(319,89),(331,94),(320,99)],ice)
    for i in range(3):line(315+i*3,94+i,320+i*3,92+i,steel)
    shape([(305,94),(320,100),(334,94),(334,99),(320,105),(305,99)],steel)
    line(309,98,317,101,pink)
    rect(280,68,20,24,navy,ink);rect(282,70,16,5,steel)
    rect(282,77,16,12,ink);rect(283,71,7,2,cyan);rect(296,71,2,2,pink)
    rect(287,76,6,4,'#9594b9');rect(286,83,8,6,ice);rect(287,82,6,2,'#794550')
    rect(294,84,3,4,ice);rect(282,90,16,1,cyan)
    layer('Drinks cooler and tour prints')
    # A vinyl clock and a wall-mounted sunburst guitar clear of the door.
    ellipse(108,96,23,23,ink,cyan)
    ellipse(111,99,17,17,None,steel);ellipse(115,103,9,9,pink)
    line(119,107,119,99,ice);line(119,107,125,110,ice)
    rect(119,107,2,2,gold)
    line(23,146,37,140,ink,3)
    ellipse(18,170,18,19,'#be487b');ellipse(22,164,15,14,pink)
    ellipse(22,173,11,12,gold,None)
    line(26,178,34,138,ink,5);line(26,178,34,138,'#ce9871',2)
    rect(31,135,6,9,gold,ink);rect(23,178,7,3,ice,ink)
    for k in range(3):rect(30,136+k*3,2,1,ice)
    # Band passes and a low shelf of record sleeves under them.
    for i,c in enumerate([pink,cyan,gold,violet]):
        x,y=432+11*i,88+5*i
        shape([(x,y),(x+9,y+4),(x+9,y+20),(x,y+16)],navy,c)
        ellipse(x+2,y+5,6,6,c,None);line(x+2,y+12,x+7,y+14,ice)
    shape([(447,137),(459,132),(482,142),(470,148)],steel)
    shape([(470,148),(482,142),(482,178),(470,184)],navy)
    shape([(447,137),(470,148),(470,184),(447,173)],ink)
    for i in range(7):
        x=449+i*3
        for k in range(2):
            y=141+round(i*1.4)+k*16
            rect(x,y,2,13,[violet,steel,pink,cyan,gold][(i+k*3)%5])
            rect(x,y+3,2,1,ice)
    def cabinet(x,y,w,h,c):
        shape([(x,y),(x+13,y-6),(x+w+13,y+3),(x+w,y+9)],steel)
        shape([(x+w,y+9),(x+w+13,y+3),(x+w+13,y+h+3),(x+w,y+h+9)],navy)
        shape([(x,y),(x+w,y+9),(x+w,y+h+9),(x,y+h)],'#363459')
        line(x+1,y+2,x+w-1,y+10,c)
        line(x+1,y+h-2,x+w-1,y+h+6,c)
    cabinet(485,128,29,66,cyan)
    for i in range(3):
        for k in range(4):
            x=488+6*k;y=137+i*11+2*k
            rect(x,y,6,10,ink);rect(x+1,y+2,4,7,[pink,gold,blue,cyan][(k+i)%4])
            rect(x+2,y+3,1,4,ice)
    line(491,181,507,186,ink,5);rect(506,175,5,6,pink)
    shape([(486,194),(514,203),(526,197),(526,208),(512,215),(486,207)],navy)
    line(514,203,514,213,ink)
    # Tour prints on the gallery rail.
    for x,y,c in [(382,66,pink),(404,76,cyan)]:
        shape([(x,y),(x+19,y+8),(x+19,y+36),(x,y+28)],navy,c)
        ellipse(x+4,y+10,11,12,c)
        ellipse(x+7,y+13,5,6,ink)
        line(x+3,y+24,x+15,y+29,ice)
    return layers

blue='#6aa1fb'
def build():
    layers=art()
    parts=[]
    for name in layers:
        s=name.encode()
        parts.append(chunk(0x2004,pack('<6HB3xH',3,0,0,0,0,0,255,len(s))+s))
    for i,img in enumerate(layers.values()):
        parts.append(chunk(0x2005,pack('<HhhBH7xHH',i,0,0,255,2,W,H)+compress(img.tobytes())))
    data=b''.join(parts)
    name=base/'Sprites'/f'MidnightStudio-{uuid.uuid4().hex[:10]}-edit.aseprite'
    with name.open('xb') as out:
        out.write(pack('<I5HIH8xB3xHBB',144+len(data),0xa5e0,1,W,H,32,1,140,0,256,1,1).ljust(128,b'\0'))
        out.write(pack('<IHHH2xI',16+len(data),0xf1fa,len(parts),140,len(parts))+data)
    print(name.as_posix())
def export(path):
    data=Path(path).read_bytes()
    assert unpack_from('<I5H',data)==(len(data),0xa5e0,1,W,H,32)
    pos=144
    result=Image.new('RGBA',(W,H))
    count=0
    while pos<len(data):
        size,kind=unpack_from('<IH',data,pos)
        z=data[pos+6:pos+size];pos+=size
        if kind!=0x2005:continue
        n,x,y,opacity,encoding=unpack_from('<HhhBH',z)
        assert n==count and opacity==255 and encoding in (0,2)
        img=Image.frombytes('RGBA',unpack_from('<HH',z,16),decompress(z[20:]) if encoding else z[20:])
        result.alpha_composite(img,(x,y));count+=1
    assert count==6
    result.save(public/'midnight-studio.png')
if __name__=='__main__':
    export(sys.argv[1]) if len(sys.argv)>1 else build()
