"""Midnight Development Club. Native LibreSprite cells use a common foot anchor (48,92)."""
from PIL import Image, ImageDraw
from pathlib import Path
from math import sin, cos, tau
if __package__:
    from . import club
else:
    import club

public = Path(__file__).resolve().parents[1]/'public'
names = ['Bocchi','Ryo','Kita','Nijika','Aoba','Mei']
# Hair: shadow, base, light, specular; jacket, trim, iris.
colors = [
    '954665 e688ac ffb4cb ffe5ea f498ae fff4ef 62bedc',
    '263255 405986 6486b9 a1bfdf f3eef0 292941 cecd57',
    '8e3338 cc4744 f6715b ffac8d fbecd7 e65362 a8cd42',
    'aa6c30 e8b54e ffe58b fff9c5 fff7f0 d63e5c d56a48',
    '786899 b8afe4 d8d3f7 fffaff 494568 f2bdcf a974cb',
    '153448 235663 34857c 78cdb0 627096 b6f0aa 88cd96',
]
ink=club.ink; skin='#ffdbbc'; blush='#fa9b8f'; shade='#e9a58f'
white='#fff4db'; mint='#67ffe0'; gold='#ffcd66'; pink='#ff79ad'; blue='#6fabff'
def canvas():
    global image,d
    image=Image.new('RGBA',(96,96))
    d=ImageDraw.Draw(image)
def box(x,y,w,h,c,o=None,r=0):
    d.rounded_rectangle((x,y,x+w-1,y+h-1),radius=r,fill=c,outline=o)
def oval(x,y,w,h,c,o=None):
    d.ellipse((x,y,x+w-1,y+h-1),fill=c,outline=o)
def poly(points,c,o=None):
    d.polygon(points,fill=c,outline=o)
def line(points,c,w=1):
    d.line(points,fill=c,width=w)
def star(x,y,c=gold,r=3):
    line([(x-r,y),(x+r,y)],c)
    line([(x,y-r),(x,y+r)],c)
    box(x-1,y-1,3,3,c);box(x,y,1,1,white)

def head(j,x,y,t,blink):
    sway=round(2*sin(t))
    if j==4:
        for side in (-1,1):
            tip=x+side*22+sway
            poly([(x+side*16,y+4),(tip-2,y+27),(tip+2,y+33),
                  (tip+3,y+26),(x+side*18,y+3)],pal[1],ink)
            line([(x+side*17,y+6),(tip,y+25)],pal[2],2)
    if j in (0,2,3,5):
        tip=x-20+sway
        end=y+[28,0,19,29,0,23][j]
        poly([(x-18,y+5),(x-12,y+6),(x-11,end-5),(tip,end)],pal[0],ink)
        line([(x-16,y+8),(tip+2,end-4)],pal[1],3)
        line([(x-16,y+8),(tip+2,end-8)],pal[2])
    face=club.sprite(j,6 if blink else 0,pal,head_only=True,offset=sway)
    image.alpha_composite(face,(x-23,y-18))

def hand(a,b,c):
    line([a,b],ink,10);line([a,b],c,7)
    oval(b[0]-3,b[1]-3,7,7,skin,ink)

def prop(kind,x,y,t):
    a=round(3*sin(t));b=round(9*cos(t))
    if kind in ('guitar','bass','rhythm'):
        c={'guitar':'#302938','bass':white,'rhythm':'#48b9db'}[kind]
        edge=gold if kind=='guitar' else ink
        oval(x-16,y-7,17,18,c,edge);oval(x-7,y-9,12,14,c,edge)
        line([(x-6,y+1),(x+20,y-10+a)],ink,5)
        line([(x-6,y+1),(x+20,y-10+a)],gold,2)
        box(x+18,y-13+a,7,6,c,ink,1)
        for k in range(3):box(x+18+k*2,y-14+a,1,2,white)
        box(x-9,y-1,3,7,white,ink)
        box(x-13,y+1,2,4,gold)
        oval(x-6,y-2+a,6,6,skin,ink);oval(x+10,y-6+a//2,5,5,skin,ink)
    if kind=='keys':
        box(x-17,y-6,35,14,navy,ink,2)
        for i in range(10):
            box(x-15+i*3,y-2,3,8,mint if i==5+a else white,ink)
            if i%7 not in (2,6):box(x-13+i*3,y-2,2,4,ink)
        for i in range(4):box(x-14+i*4,y-5,3,2,pink if i==a%4 else gold)
    if kind=='snare':
        box(x-12,y-2,25,11,pink,ink,2)
        for i in range(5):box(x-10+i*5,y,2,7,white)
        oval(x-12,y-6,25,9,white,ink)
        for i in (-1,1):line([(x+i*13,y-9+i*a),(x+i*3,y-5-i*a)],gold,2)
    if kind=='mic':
        line([(x-3,y+6),(x+5,y-8)],ink,5)
        line([(x-3,y+6),(x+5,y-8)],violet,2)
        oval(x,y-12,11,11,'#8f9ccc',ink);line([(x+2,y-10),(x+8,y-4)],white,2)
    if kind=='shake':
        for i in (-1,1):
            line([(x+i*8,y+4),(x+i*12,y-7+i*a)],gold,3)
            oval(x+i*12-4,y-14+i*a,10,13,mint if i==1 else pink,ink)
            box(x+i*12-3,y-9+i*a,8,2,white)
    if kind=='pad':
        box(x-10,y-4,21,11,'#534671',ink,4)
        box(x-7,y+1,6,2,white);box(x-5,y-1,2,6,white)
        for i,c in enumerate([pink,mint]):box(x+3+i*3,y-i*2,3,3,c)
    if kind=='music':
        for i in range(2):
            u=x+i*8;v=y-i*6+a
            oval(u,v,5,4,mint);line([(u+4,v),(u+4,v-7),(u+7,v-6)],mint,2)
    if kind=='tablet':
        box(x-10,y-8,22,16,'#352f58',ink,2)
        box(x-8,y-6,18,11,'#8f70ca');star(x+a,y,pink,4)
        line([(x+3+a,y+2),(x+11+a,y-9)],white,2)
    if kind=='check':
        box(x-7,y-10,15,20,white,ink,2);box(x-4,y-11,9,4,blue,ink)
        for i in range(3):
            box(x-2,y-4+4*i,7,1,shade)
            if i<=1+a//2:line([(x-6,y-4+4*i),(x-5,y-3+4*i),(x-3,y-5+4*i)],'#21998e')
    if kind=='gear':
        for k in range(4):
            dx=round(9*cos(t+k*tau/8));dy=round(9*sin(t+k*tau/8))
            line([(x-dx,y-dy),(x+dx,y+dy)],gold,4)
        oval(x-7,y-7,15,15,gold,ink);oval(x-3,y-3,7,7,ink)
    if kind=='coffee':
        oval(x+1,y-2,9,8,None,white)
        box(x-5,y-4,11,12,mint,ink,2);box(x-4,y-3,9,2,'#643d50')
        line([(x,y-6),(x+a,y-10),(x,y-15)],white)
    if kind=='heart':
        poly([(x,y+6),(x-7,y),(x-7,y-4),(x-3,y-6),(x,y-3),
              (x+4,y-6),(x+7,y-4),(x+7,y)],pink,ink);box(x-5,y-3,3,2,white)
    if kind=='bug':
        for i in (-3,0,3):line([(x-9,y+i),(x+9,y+i)],ink,2)
        oval(x-6,y-6,13,13,pink,ink);box(x-1,y-4,2,10,ink)
        for u in (-4,3):box(x+u,y-2,2,2,white)
    if kind=='bolt':
        poly([(x+1,y-10),(x-7,y+1),(x,y+1),(x-3,y+10),(x+8,y-3),(x+3,y-3)],gold,ink)
    if kind=='book':
        for u in (-10,0):
            box(x+u,y-7,11,16,white,ink,2);box(x+u+1,y-4,9,12,'#446688')
            box(x+u+3,y,5,1,mint)
    if kind=='cat':
        poly([(x-8,y+3),(x-8,y-9),(x-3,y-5),(x+3,y-5),(x+8,y-9),(x+8,y+4),(x+4,y+7),(x-5,y+7)],'#373055',ink)
        for u in (-5,3):box(x+u,y-1,3,2,gold)
    if kind=='rocket':
        poly([(x-6,y+5),(x,y-10),(x+6,y+5)],white,ink)
        oval(x-2,y-2,5,5,blue,ink);box(x-2,y+6,5,5+a,gold)
    if kind=='dice':
        box(x-6,y-6,13,13,white,ink,3)
        for i in range(1+(b+9)//4):box(x-4+i%3*3,y-4+i//3*5,2,2,shade)
    if kind=='paint':
        for k,c in enumerate([mint,pink,gold,blue]):
            star(x+round(cos(t+k*1.57)*10),y+round(sin(t+k*1.57)*10),c,3)
    if kind=='sleep':
        for i in range(2):
            u=x+i*7;v=y-i*8+a
            line([(u,v),(u+5,v),(u,v+5),(u+5,v+5)],white)

navy='#302a50';violet='#9173d9'
idle=['guitar','music','mic','sticks','tablet','coffee']
tricks=[['guitar','shy','peace'],['bass','dice','peace'],['rhythm','heart','peace'],
        ['snare','sticks','peace'],['wave','tablet','paint'],['mic','cat','book']]
IDLE=48
PER_SCENE=24
SCENES=16+IDLE
LAPTOP=SCENES+3*PER_SCENE
FRAMES=LAPTOP+8
def sprite(j,f):
    global pal
    canvas()
    pal=['#'+s for s in colors[j].split()]
    dark,base,light,glint,coat,trim,iris=pal
    if f<8 or f>=LAPTOP:
        cell=club.sprite(j,f,pal) if f<8 else club.laptop(j,f-LAPTOP)
        image.paste(cell,(24,36))
        return image
    walk=f<16;rest=16<=f<SCENES;play=SCENES<=f<LAPTOP
    t=tau*((f-8)/8 if walk else (f-16)/IDLE if rest else (f-SCENES)/PER_SCENE)
    sit=rest and j<2
    mode=tricks[j][(f-SCENES)//PER_SCENE] if play else idle[j]
    jump=round(max(0,sin(t))*7) if play and mode in ['rocket','bolt','heart','music','paint'] else 0
    x=48+(round(3*sin(t)) if play else 0)
    y=(48 if sit else 40)-jump
    bob=round(1-cos(2*t)) if rest else round(sin(t)*2)
    if play and mode=='shy':
        x+=round(2*sin(4*t))
        bob+=round(5*(1-cos(t)))
    if j==5 and rest:bob+=round(sin(t))
    for side in (-1,1):
        u=x+side*5
        foot=u+(3+round(3*sin(t)) if sit else round(side*7*sin(t)) if walk else 0)
        v=91-jump-(3 if sit else 0)-(max(0,round(4*side*cos(t))) if walk else 0)
        line([(u,y+29),(foot,v-3)],ink,8)
        sock=['#393749','#343144','#ffe5d3','#fff3dc','#fffaff','#46374b'][j]
        line([(u,y+29),(foot,v-3)],sock,5)
        oval(foot-4,v-5,11,6,'#6b91c3' if j==4 else '#44334a',ink)
        line([(foot-2,v-1),(foot+4,v-1)],'#ae9097')
        if j==4:box(foot+3,v-4,2,2,ink)
    y+=bob
    box(x-10,y+10,21,23,coat,ink,5)
    box(x-9,y+29,19,3,dark);box(x-7,y+29,15,1,trim)
    box(x+2,y+14,1,15,ink)
    poly([(x-10,y+12),(x-7,y+18),(x+2,y+21),(x+9,y+14)],trim,ink)
    box(x-3,y+20,1,5,white);box(x+5,y+20,1,5,white)
    if j<=4:
        poly([(x-9,y+28),(x+9,y+28),(x+12,y+35),(x-12,y+35)],'#333651',ink)
        for i in range(-8,10,5):line([(x+i,y+29),(x+i,y+34)],'#505272')
        if j==0:
            box(x-8,y+12,17,16,coat)
            line([(x+2,y+14),(x+2,y+28)],white)
            for i in (-8,8):box(x+i,y+15,2,12,white)
        elif j==4:
            box(x-8,y+14,17,15,coat)
            poly([(x-5,y+12),(x+2,y+23),(x+7,y+12)],white,ink)
            line([(x+1,y+14),(x+2,y+20)],trim,2)
            line([(x-7,y+19),(x+2,y+25),(x+8,y+18)],navy)
        else:
            for side in (-1,1):
                poly([(x+2,y+17),(x+2+side*7,y+14),(x+2+side*6,y+20)],trim,ink)
                line([(x+2,y+17),(x+2+side*3,y+24)],trim,2)
    head(j,x,y,t,(rest and f==16+39) or (play and mode=='shy') or (play and (f-SCENES)%PER_SCENE==18))
    sleeve='#363649' if j==1 else coat
    if walk:
        for side in (1,-1):hand((x+side*8,y+18),(x+side*10-round(side*6*sin(t)),y+30),sleeve)
    else:
        a=round(sin(t*2 if rest else t)*3)
        raised=mode in ('peace','wave') or (play and mode in ('dice','heart','rocket','paint','sleep'))
        if mode!='shy':
            for side in ((-1,) if raised else (1,-1)):
                hand((x+side*8,y+18),(x+5+side*7,y+24+a),sleeve)
        if mode=='shy':
            for side in (-1,1):
                hand((x+side*8,y+20),(x+2+side*5,y+6),coat)
                line([(x+side*21,y-5),(x+side*23,y+1),(x+side*21,y+7)],blue,2)
        elif mode=='wave':
            u=x+19+round(3*sin(t*2))
            v=y-6+round(2*cos(t*2))
            hand((x+8,y+18),(x+21,y+10),coat)
            hand((x+21,y+10),(u,v),coat)
            line([(u-2,v-4),(u+2,v-4)],skin,2)
            star(x-21,y-8+a,trim)
        elif mode=='peace':
            u,v=x+19,y+9+a
            hand((x+9,y+19),(u,v),sleeve)
            for side in (-1,1):
                for c,w in [(ink,4),(skin,2)]:line([(u+side,v-1),(u+side*4,v-8)],c,w)
            star(x-20,y-6+a,gold)
        elif mode=='sticks':
            for side in (-1,1):
                u=x+5+side*7;v=y+24+a
                line([(u,v),(u+side*(4+a),v-16)],ink,3)
                line([(u,v),(u+side*(4+a),v-16)],gold,2)
        elif play:
            u=x+28+round(3*cos(t));v=y-9+round(9*sin(t))
            if mode in ('music','sleep'):u-=4
            if mode in ['pad','tablet','check','book','cat']:u,v=x+6,y+22+a
            if mode in ('guitar','bass','rhythm','snare','mic','shake'):
                u,v=x+2,y+24
                if mode=='mic':u,v=x+13,y+17+a
                prop('music',x+24,y+2,t)
            else:hand((x+8,y+18),(x+14,y+9+a),sleeve)
            prop(mode,u,v,t)
            for k in (-1,1):star(x-21,y+8*k+a,trim,2+(a>0))
        elif mode=='music':prop(mode,x+12,y-6,t*2)
        elif mode=='mic':prop(mode,x+12,y+18+a,t)
        else:prop(mode,x+(1 if mode=='guitar' else 5),y+23+a,t)
    return image

def export(cels):
    work=Image.new('RGBA',(288,896));walk=Image.new('RGBA',(336,576))
    rest=Image.new('RGBA',(336,72*IDLE));antics=Image.new('RGBA',(1152,96*18*PER_SCENE//12))
    for j in range(6):
        for f in range(FRAMES):
            im=cels[f,j]
            if f<8 or f>=LAPTOP:
                work.paste(im.crop((24,36,72,92)),(j*48,(f%LAPTOP)*112+56*(f>=LAPTOP)))
            elif f<16:walk.paste(im.crop((20,20,76,92)),(j*56,(f-8)*72))
            elif f<SCENES:rest.paste(im.crop((20,20,76,92)),(j*56,(f-16)*72))
            else:antics.paste(im,((f-SCENES)%12*96,(3*j*PER_SCENE//12+(f-SCENES)//12)*96))
        cels[0,j].crop((26,36,67,78)).save(public/f'avatar{6+j}.png')
    for im,label in [(work,'actors'),(walk,'walk'),(rest,'rest'),(antics,'antics')]:
        im.save(public/f'midnight-{label}.png')
