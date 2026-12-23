"""Nightshift clubroom and pixel animation source. python club.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageColor, ImageFilter
import random,math
out=Path(__file__).parent/'public'
work=out.parent/'Sprites'
work.mkdir(exist_ok=True)
ink='#272037'
def canvas(w,h):
 global im,g
 im=Image.new('RGBA',(w,h));g=ImageDraw.Draw(im)
def poly(coords,col,line=ink):g.polygon(coords,col,line)
def line(coords,col,w=1):g.line(coords,col,w)
def box(x,y,w,h,col,edge=ink):g.rectangle([x,y,x+w-1,y+h-1],col,edge)
def oval(x,y,w,h,col,edge=ink):g.ellipse([x,y,x+w-1,y+h-1],col,edge)
def mix(a,b,f):return tuple(round(x*(1-f)+y*f) for x,y in zip(ImageColor.getrgb(a),ImageColor.getrgb(b)))
def plant(x,y):
 oval(x-12,y-3,23,7,'#584455',None)
 poly([(x-7,y-13),(x+7,y-13),(x+5,y),(x-4,y)],'#dda289')
 box(x-5,y-10,3,9,'#ffd4a9',None)
 oval(x-8,y-16,17,7,'#8a5262')
 for i,t in enumerate([-1,.75,-.38,.18,1,-.75,.4]):
  a,b=x+round(15*t),y-round(35-abs(t)*9+(i%3)*3)
  poly([(x,y-12),(a-4,b+8),(a,b),(a+5,b+6),(x+3,y-12)],['#259996','#3dbda0','#288477'][i%3])
  line([(x,y-13),(a,b+3)],'#95e6ac')
def scene(f):
 canvas(520,326);r=random.Random(8)
 def iso(u,v):return round(260+u-v),round(202+.43*(u+v))
 a,b,c,d=iso(-122,-122),iso(122,-122),iso(122,122),iso(-122,122)
 for v in [b,d]:
  poly([v,c,(260,315),(v[0],v[1]+8)],'#453752')
  line([(v[0],v[1]+3),(260,310)],'#b28791')
 for i in range(24):
  l=-122+i*244/24
  for j in range(-1,6):
   q=max(-122,-122+j*49+12*(i%4))
   t=min(122,-122+(j+1)*49+12*(i%4))
   if q>=t:continue
   col=mix('#c28870' if not f else '#836886','#594465',r.random()*.28+.04)
   poly([iso(q,l),iso(t,l),iso(t,l+10.3),iso(q,l+10.3)],col,'#796079' if f else '#865960')
   line([iso(q+1,l+1),iso(t-1,l+1)],mix('#ffdeb2', '#946882',.6 if not f else .86))
   if t-q>20:line([iso(q+7,l+6),iso(q+16,l+6)],mix('#6d505c','#d58467',.45))
 for side in [-1,1]:
  def P(x,y):return (260+side*x,9+round(.43*x)+y)
  def rect(x,y,w,h,col,border=ink):
   poly([P(x,y),P(x+w,y),P(x+w,y+h),P(x,y+h)],col,border)
  rect(0,0,244,88,'#ddb69e' if not f else '#8981ad')
  rect(0,0,244,5,'#fed5ba' if not f else '#bbaad4')
  rect(0,66,244,21,'#996461')
  for x in range(3,244,8):line([P(x,67),P(x,86)],'#7b5360')
  rect(0,63,244,5,'#ca906a');rect(0,84,244,5,'#67465a')
  if side<0:
   rect(6,7,211,54,'#553954')
   stops=['#51559b','#d084be','#ffac8c','#ffe0a5'] if not f else ['#242250','#3c4b9b','#7769ba','#ec86b3']
   for x in range(9,215):
    for y in range(10,59):
     k=(y-10)/17;h=int(k);col=mix(stops[h],stops[h+1],k-h)
     if (x-139)**2+(y-32)**2<112:col='#fff1b2' if not f else '#cce8ff'
     g.point(P(x,y),col)
   for _ in range(47):
    x=r.randint(11,203);y=r.randint(13,33)
    line([P(x,y),P(x+r.randrange(9),y)],'#fdb5ad' if not f else '#a6a7fe')
   for layer in range(2):
    x=9
    while x<215:
     w=min(215-x,r.randint(5,14));h=r.randint(6,21)-layer*3
     col=r.choice(['#8d678f','#996984'] if not layer else ['#534574','#604779','#443967'])
     rect(x,58-h,w,h,col,None)
     for u in range(x+1,x+w-1,3):
      for v in range(61-h,58,4):
       if r.random()<.55:line([P(u,v),P(u,v+1)],r.choice(['#ffd194','#ee95ac','#997db9']))
     x+=w
   for x in [10,51,92,133,174,214]:
    rect(x,7,4,54,'#754c61');line([P(x+1,9),P(x+1,59)],'#ffe5be')
    line([P(x+6,22),P(x+16,15)],'#ffd4c3')
   rect(6,59,213,4,'#ffc899')
   for x in (8,197):
    poly([P(x,5),P(x+23,5),P(x+14,42),P(x+19,61),P(x+3,61),P(x+5,41)],'#8d75ab')
    line([P(x+4,9),P(x+9,37),P(x+10,59)],'#c299c7',2)
    rect(x+4,39,12,4,'#ffca90')
   oval(19,122,22,23,'#fff2ce');line([(30,126),(30,133),(35,135)],ink,2)
  else:
   # chalkboard with hand-lettered club name
   rect(12,11,137,48,'#9d6656');rect(15,13,131,43,'#25464d');rect(16,14,129,41,'#355960')
   rect(11,57,140,4,'#f6bd84')
   letters={'C':'111100100100111','O':'111101101101111','D':'110101101101110','E':'111100110100111','L':'100100100100111','U':'101101101101111','B':'110101110101110','A':'010101111101101','R':'110101110101101','T':'111010010010010'}
   for i,ch in enumerate('CODE CLUB' if not f else 'ART CLUB'):
    for n,value in enumerate(letters.get(ch,'')):
     if value=='1':rect(32+i*10+(n%3)*2,23+2*(n//3),1,1,'#faecc8',None)
   line([P(31,38),P(118,38)],'#f49f9b')
   for x in [32,64,94]:
    rect(x,44,4,4,None,'#ffeeb4');line([P(x+7,46),P(x+22,46)],'#c1edda')
   for x,y in [(131,23),(124,35),(137,42),(21,18)]:
    line([P(x-3,y),P(x+3,y)],'#fcd695');line([P(x,y-3),P(x,y+3)],'#fcd695')
   rect(105,54,15,4,'#efbc7c')
   rect(157,12,45,43,'#80565a');rect(159,14,41,39,'#c58964')
   for x,y,col in [(162,18,'#ffcf8a'),(181,30,'#c2ecd2'),(165,35,'#e7dfec'),(184,16,'#e6a1b4')]:
    rect(x,y,13,14,col,None);rect(x+5,y,2,2,'#b05064',None)
    for k in [5,8,10]:line([P(x+2,y+k),P(x+9,y+k)],'#967a89')
   rect(210,12,25,32,'#fff0cb');rect(212,15,21,16,'#c7899d')
   poly([P(212,30),P(225,21),P(233,30)],'#695794')
   for v in [35,39]:line([P(214,v),P(230,v)],'#926773')
 # bookcase
 for u in [-83,58]:
  z=-103
  def edge(t,j,h):x,y=iso(u+t,z+j);return x,y-h
  poly([edge(0,0,33),edge(37,0,33),edge(37,15,33),edge(0,15,33)],'#dda474')
  poly([edge(0,15,33),edge(37,15,33),edge(37,15,0),edge(0,15,0)],'#53394e')
  poly([edge(37,0,33),edge(37,15,33),edge(37,15,0),edge(37,0,0)],'#865764')
  for t in [0,16]:
   for i in range(10):
    x,y=edge(2+i*3.4,15,t+2);box(x,y-11,3,11,r.choice(['#edb27d','#b58093','#72afa2','#c2bbe0']),None)
    box(x,y-9,2,1,'#ffe0ba',None)
   line([edge(0,15,t+1),edge(37,15,t+1)],'#c58266',2)
 plant(43,200);plant(472,195)
 # table with wood edge and inset joints
 def T(a,b,h=0):return round(260+a-b),round(203+(a+b)*.43)-h
 for u in [-122,122]:
  for v in [-45,45]:
   x,y=T(u,v);box(x-4,y-25,9,27,'#664354');box(x-3,y-26,3,25,'#ba7760',None)
 for h,col in [(22,'#794853'),(25,'#a96250'),(29,'#db9064'),(31,'#ecaf77')]:
  poly([T(-133,-52,h),T(133,-52,h),T(133,52,h),T(-133,52,h)],col)
 for v in range(-50,51,10):
  line([T(-132,v,31),T(132,v,31)],'#ce815f')
  line([T(-132,v+1,31),T(132,v+1,31)],'#ffcb88')
  for j in range(5):
   u=r.randint(-129,100);line([T(u,v+5,31),T(u+18,v+5,31)],'#e49b69')
 for u in [-44,44]:
  line([T(u,52,31),T(u,-52,31)],'#986050')
  x,y=T(u,0,31)
  for i in range(3):
   poly([(x-12,y-i*3),(x,y-6-i*3),(x+11,y-i*3),(x,y+6-i*3)],['#6f8bcc','#cf625d','#ffebbe'][i])
 for u in [-118,-12,115]:
  x,y=T(u,1,31);oval(x-3,y-7,9,7,'#c27b65');box(x-7,y-9,9,11,'#fff2cc')
  oval(x-7,y-11,9,5,'#783e3a')
 oval(218,276,33,9,'#644758',None);oval(222,268,26,14,'#f2a577')
 poly([(218,277),(218,265),(224,269),(231,265),(232,277),(227,280),(221,280)],'#ffc994')
 line([(220,274),(223,274)],ink);line([(227,274),(229,274)],ink)
 line([(246,274),(242,280),(232,280)],'#ffe1b8',2)
 im.save(out/f'room{f}.png')
def sprite(i,frame):
 canvas(48,56)
 skin='#ffdbbc';shade='#e9a58f'
 base=['#ef9489','#753e43','#92cbaa','#8b4e38','#28263a','#393148'][i]
 mid=['#ffb0a0','#995855','#b9e8c4','#b4744d','#494253','#5e536a'][i]
 bright=['#ffdbb8','#d98970','#edffdb','#e9a871','#786784','#988297'][i]
 shadow=mix(base,'#291c39',.36)
 shirt=['#fff0df','#343144','#91a45c','#fff3d9','#fff3df','#ece6ea'][i]
 eye=['#39879c','#7d6552','#b28149','#997446','#8269a6','#7292a1'][i]
 bob=int(frame in [2,3,4]);blink=frame==6
 # chair and legs
 oval(4,45,32,10,'#67495a');box(9,49,5,7,'#593e51')
 oval(10,40,27,11,'#343047')
 if i==0:
  poly([(15,16),(7,18),(4,24),(4,36),(1,46),(10,43),(17,32)],shadow)
  poly([(10,20),(6,26),(6,39),(3,44),(11,38),(13,24)],base,None)
  line([(10,22),(7,30),(7,35)],bright)
 if i==3:
  for x in [8,34]:
   poly([(x,12),(x-6,19),(x-6,26),(x-10 if x==8 else x+6,32),(x+1,29),(x+5,20),(x+3,14)],base)
   line([(x,16),(x-3,22),(x-3,25)],mid,2)
 if i in [2,4,5]:
  poly([(10,15),(7,32),(4,39),(12,37),(13,41),(23,35),(32,38),(38,35),(36,15)],shadow)
  line([(10,25),(9,33),(7,36)],mid)
 poly([(10,48),(12,34),(17,30),(27,29),(33,34),(34,46),(25,49)],shirt)
 poly([(11,46),(15,35),(18,42),(25,47),(19,49)],mix(shirt,ink,.24),None)
 if i in (0,3,4):
  poly([(12,34),(17,30),(27,37),(31,31),(33,35),(28,41)],'#344056')
  line([(15,34),(27,39),(32,34)],'#91b2ba')
  box(26,39,3,6,'#42587a',None)
 elif i==1:
  box(19,29,11,6,'#27283b')
  for y in [34,39,44]:box(26,y,2,2,'#efbb79',None)
 elif i==2:
  poly([(13,33),(25,37),(30,32),(32,38),(27,41),(16,38)],'#465a45')
  line([(25,35),(25,47)],ink)
 else:poly([(19,31),(26,46),(31,31)],'#3f4867')
 # head
 def face(points,col,stroke=ink):poly([(x,y+bob) for x,y in points],col,stroke)
 oval(7,4+bob,31,28,base)
 face([(13,14),(34,12),(37,18),(36,26),(32,30),(24,32),(16,29),(12,23)],skin)
 line([(15,21+bob),(18,27+bob),(25,30+bob)],shade)
 for x in (20,31):
  y=19+bob
  if blink:line([(x-1,y+3),(x+3,y+3)],ink,2)
  else:
   box(x-1,y,5,6,'#fff8e8',None);box(x,y,4,6,ink,None);box(x+1,y+3,2,2,eye,None)
   line([(x-2,y),(x+3,y)],ink,2);box(x,y+1,2,2,'white',None)
   if i==0:
    box(x-2,y-1,6,3,skin,None);box(x-2,y+2,6,1,ink,None)
   if i==2 and x==31:
    box(x-2,y-1,7,7,skin,None);line([(x+2,y+1),(x-1,y+3),(x+2,y+4)],ink)
   if i==5:box(x-2,y-1,6,2,skin,None)
  line([(x-2,y+7),(x,y+7)],'#fa9b8f')
 line([(27,27+bob),(29,27+bob)],'#a3555e')
 if i in (2,3,4):line([(26,26+bob),(28,28+bob),(30,26+bob)],'#984346')
 if i==1:
  for x in (17,29):box(x,17+bob,9,9,None)
  line([(25,21+bob),(29,21+bob)],ink)
 if i==1:fringe=[(38,16),(34,14),(33,17),(27,12),(29,17),(23,14),(17,18),(15,16),(14,23)]
 elif i==4:fringe=[(38,21),(35,17),(31,17),(30,13),(29,17),(23,17),(22,12),(21,17),(17,17),(16,29),(12,33)]
 elif i==5:fringe=[(38,24),(34,16),(30,14),(32,23),(27,19),(23,12),(18,18),(16,29),(11,34)]
 else:fringe=[(39,20),(34,16),(31,12),(31,17),(26,14),(24,10),(25,17),(20,15),(17,18),(16,26),(12,29)]
 face([(7,22),(7,13),(11,7),(17,4),(27,3),(34,6),(38,11)]+fringe+[(9,25)],base)
 face([(9,16),(12,10),(17,6),(26,5),(31,7),(22,7),(15,12)],mid,None)
 line([(15,10+bob),(19,8+bob),(22,8+bob)],bright,2)
 line([(26,8+bob),(28,9+bob)],bright,2)
 line([(12,16+bob),(11,21+bob)],mid,2)
 if i==0:
  line([(18,5+bob),(11,2+bob),(8,3+bob)],base)
  box(6,16+bob,4,4,'#ffc283')
 if i==1:face([(7,13),(5,9),(10,10),(16,5)],base)
 if i==2:line([(33,10+bob),(36,12+bob)],'#f5c75b',2)
 if i==3:box(7,12+bob,4,5,'#fce1ac')
 if i==5:line([(12,18+bob),(10,24+bob),(12,33+bob)],mid)
 for j in range(2):
  x=16+j*13;y=37-j*4+(2 if frame%2==j else 0)
  face([(x-2,36-j*3),(x+3,35-j*3),(x+7,y),(x+11,y),(x+11,y+6),(x+4,y+7),(x-1,y+5)],shirt)
  box(x+10,y+bob,7,5,skin);box(x+7,y+bob,3,6,'#3d4256' if i in (0,3,4) else shadow,None)
 return im.copy()
def laptop(i,frame):
 canvas(48,56)
 poly([(2,37),(20,29),(46,40),(28,49)],'#514664')
 poly([(2,35),(20,27),(46,38),(28,47)],'#c9c4de')
 for j in range(4):line([(11+j*3,34-j),(29+j*3,42-j)],'#393959')
 poly([(18,27),(19,8),(46,20),(45,39)],'#302e49')
 poly([(21,25),(22,12),(43,21),(42,34)],'#17283f')
 accent=['#83eacf','#ffa9bb','#9ab1ff','#f8bb72','#d4a2ff','#6fcaf7'][i]
 if frame==7:
  line([(29,22),(32,23),(35,24)],'#6e769e')
 else:
  for j in range(4):
   x=23+(j%2)*2;y=15+j*3+(j%2)
   n=((i+j)*3%9)+4 if j!=3 else 3+frame*2
   line([(x,y),(x+n,y+round(n*.43))],accent if j%2==0 else '#a09aca')
   if j==3 and frame%2==0:box(x+n+1,y+round(n*.43),1,2,'white',None)
 return im.copy()
for i in range(2):scene(i)
frames=[]
for f in range(8):
 sheet=Image.new('RGBA',(288,112))
 for i in range(6):
  char=sprite(i,f);pc=laptop(i,f)
  sheet.paste(char,(48*i,0));sheet.paste(pc,(48*i,56))
  if not f:char.crop((2,0,43,42)).save(out/f'avatar{i}.png')
 frames.append(sheet)
 # Keep the frames in memory: sequential filenames trigger the editor's import wizard.
atlas=Image.new('RGBA',(288,896))
for j,f in enumerate(frames):atlas.paste(f,(0,j*112))
atlas.save(out/'actors.png')
preview=[]
for frame in frames:
 pic=Image.new('RGB',frame.size,'#44405c');pic.paste(frame,mask=frame)
 preview.append(pic.resize((1152,448),0))
preview[0].save(work/'Club preview.gif',save_all=True,append_images=preview[1:],duration=150,loop=0)

def walk(i,f):
 canvas(56,72)
 # Standing, two strides, waving, jumping, crouching, arms out, signature prop.
 top=['#fff0df','#343144','#91a45c','#fff3d9','#fff3df','#ece6ea'][i]
 bottom=['#37425a','#2d2939','#3c3445','#354451','#343c52','#8d6158'][i]
 sock=['#3c2e3f','#363048','#352938','#fff5dc','#f8e4d8','#8d6158'][i]
 skin='#ffdbbc'
 h=[0,1,-1,0,-2,8,0,0][f]
 for k in range(2):
  x=22+k*10
  dx=([-5,6] if f in (1,4) else [6,-5] if f==2 else [-4,4] if f==5 else [0,0])[k]
  y=65-(4 if (f==1 and not k or f==2 and k) else 0)
  line([(x,48+h),(x+dx,y)],ink,8);line([(x,48+h),(x+dx,y)],sock,5)
  oval(x+dx-4,y-2,11,6,'#44334a' if i!=2 else '#f6e3bb')
  line([(x+dx-2,y+2),(x+dx+4,y+2)],'#ae9097')
 poly([(18,40+h),(35,40+h),(39,53+h),(14,53+h)],bottom)
 if i in (0,3,4):
  for x in [18,23,28,33]:line([(x,46+h),(x-1,52+h)],'#545a75')
 poly([(17,33+h),(25,29+h),(35,32+h),(37,47+h),(15,47+h)],top)
 if i in (0,3,4):
  poly([(16,34+h),(22,31+h),(30,36+h),(34,32+h),(36,35+h),(30,42+h)],'#324260')
  line([(30,38+h),(31,46+h)],'#56728a',2)
 elif i==1:
  for y in [37,41,45]:box(29,y+h,2,2,'#eeb575',None)
 elif i==2:
  line([(17,40+h),(36,40+h)],'#435946',3)
  line([(29,33+h),(29,46+h)],ink)
 else:poly([(21,31+h),(33,32+h),(34,47+h),(25,47+h)],'#3a4156')
 for k in range(2):
  x=17+k*18
  tx,ty=[[(15,47),(39,47)],[(23,46),(42,45)],[(10,46),(30,45)],[(12,46),(46,23)],[(6,21),(47,21)],[(24,46),(46,47)],[(4,32),(50,32)],[(15,47),(40,32)]][f][k]
  line([(x,35+h),(tx,ty+h)],ink,8);line([(x,35+h),(tx,ty+h)],top,6)
  oval(tx-3,ty+h-3,7,7,skin)
 head=frames[6 if f==5 else 0].crop((i*48,0,i*48+48,31))
 im.alpha_composite(head,(3,2+h))
 if i==0:
  poly([(9,18+h),(6,24+h),(5,38+h),(2,45+h),(11,41+h),(14,22+h)],'#fba699')
  line([(10,24+h),(8,38+h)],'#ffcead',2)
 if f==7:
  if i==0:
   oval(34,26,14,10,'#e59255');line([(37,28),(43,28)],'#ffdb95',2)
   for x in [38,40,42]:g.point((x,30),'#945337')
  elif i==1:
   poly([(26,29),(34,31),(43,28),(43,40),(34,42),(26,40)],'#984b51')
   line([(27,30),(34,32),(42,29)],'#fff6cc',2);line([(34,32),(34,41)],'#4b324e')
  elif i==2:
   box(35,16,12,18,'#61657e');box(37,18,8,12,'#8fe9df')
   line([(48,17),(53,13)],'#ffdf69',2);line([(49,21),(54,22)],'#ffeb99')
  elif i==3:
   box(29,27,15,16,'#ffbc64');box(31,29,11,12,'#fffae0')
   for y in [31,34,37]:line([(33,y),(39,y)],'#546484')
   box(34,26,6,4,'#7a6271')
  elif i==4:
   box(30,26,14,17,'#426a64');box(32,28,10,5,'#adf8c2')
   for x in [33,36,39]:
    for y in [34,37,40]:box(x,y,2,2,'#ffcf69' if x==39 else '#f3eecf',None)
  else:
   oval(42,31,8,8,'#f9e8c8');box(33,28,12,13,'#d8d1e2');oval(33,27,12,5,'#794c42')
   line([(40,24),(38,22),(40,18)],'#fce6cf')
 if f==3:line([(47,14),(49,10)],'#ffef9b',2)
 return im.copy()
walksheet=Image.new('RGBA',(336,576))
for j in range(8):
 for i in range(6):walksheet.paste(walk(i,j),(56*i,72*j))
walksheet.save(out/'recess.png')
steps=[]
for k in [0,1,0,2,0,3,4,3,0,5,0,6,7,7]:
 pic=Image.new('RGB',(336,72),'#484160');strip=walksheet.crop((0,k*72,336,k*72+72))
 pic.paste(strip,mask=strip);steps.append(pic.resize((1344,288),0))
steps[0].save(work/'Recess.gif',save_all=True,append_images=steps[1:],duration=165,loop=0)
