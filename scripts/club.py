"""Nightshift clubroom and pixel animation source. python club.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageColor, ImageFilter
import random,math,sys
out=Path(__file__).resolve().parent.parent/'public'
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
def scene(f,studio=False):
 canvas(520,326);r=random.Random(8)
 def iso(u,v,h=0):return 260+u-v,96+round(.43*(u+v))-h
 def top(u,v,w,d,h,col,edge=ink):
  poly([iso(u,v,h),iso(u+w,v,h),iso(u+w,v+d,h),iso(u,v+d,h)],col,edge)
 def solid(u,v,w,d,h,height,colors):
  a,b,c=colors
  for x,y,q,t,color in [(u,v+d,u+w,v+d,b),(u+w,v,u+w,v+d,c)]:
   poly([iso(x,y,h),iso(q,t,h),iso(q,t,h+height),iso(x,y,h+height)],color)
  top(u,v,w,d,h+height,a)
 def shade(u,v,w,d):top(u,v,w,d,0,'#a5acb0',None)
 def table(u,v,w,d):
  shade(u+2,v+3,w,d)
  for x in (u+3,u+w-6):
   for y in (v+3,v+d-6):
    solid(x,y,3,3,0,24,('#87899a','#64647a','#52556e'))
  solid(u,v,w,d,22,5,('#eead6d','#b66b48','#895053'))
  line([iso(u,v+d,26),iso(u+w,v+d,26)],'#ffda91')
  for y in range(v+3,v+d,4):
   x=r.randrange(u+1,u+w-12)
   line([iso(x,y,27),iso(x+10,y,27)],r.choice(['#ffcd87','#dd955a']))
 def book(u,v,h,col):
  solid(u,v,12,16,h,2,(col,'#fff1d0','#d7c6b9'))
  line([iso(u+2,v+1,h+2),iso(u+2,v+14,h+2)],'#72576b')
 def mug(x,y):
  oval(x-1,y-7,7,7,'#ffe4b4');box(x-6,y-7,9,9,'#fff4d9')
  oval(x-6,y-9,9,5,'#8a4840');line([(x-4,y-4),(x-4,y-1)],'#edac80')
 def chair(x,y,side,swivel=False):
  # The chair remains in the room when its occupant stands up.
  oval(x-16,y-4,33,9,'#9299a4',None)
  if swivel:
   line([(x,y-12),(x,y-3)],ink,4)
   for dx,dy in [(-12,0),(12,0),(-5,3),(5,-4)]:
    line([(x,y-4),(x+dx,y+dy)],'#41445e',2)
    oval(x+dx-2,y+dy-1,4,4,'#464962')
  else:
   for dx,dy in [(-11,0),(0,4),(11,0)]:
    line([(x+dx,y-12),(x+dx,y+dy)],ink,3)
    line([(x+dx,y-12),(x+dx,y+dy-2)],'#8c98aa')
  oval(x-14,y-18,29,12,'#444966')
  oval(x-13,y-19,27,10,'#676e91')
  a=x+side*14;b=y-33-(7 if swivel else 0)
  line([(a,y-13),(a,b+7)],ink,3)
  g.rounded_rectangle((a-4,b,a+4,y-17),3,'#434b64',ink)
  line([(a+side,b+3),(a+side,y-20)],'#de7993' if swivel else '#9bb5ba',2)
 metal=('#edf0dc','#9eb6be','#718599')
 brown=('#ffcf85','#c7855b','#a26654')
 solid(0,0,248,248,-9,9,('#eef0cf','#73728e','#555977'))
 for u in range(0,248,31):
  for v in range(0,248,31):
   top(u,v,31,31,0,r.choice(['#d5dbcd','#dce1d5','#d3dcd5']),'#aebbbd')
 for v in (23,56,89,122):
  poly([iso(0,v),iso(0,v+28),iso(106,v+73),iso(106,v+45)],'#fff0c5',None)
 for u in range(0,249,31):
  line([iso(u,0),iso(u,248)],'#b2bcbc');line([iso(0,u),iso(248,u)],'#b2bcbc')
 for side in [-1,1]:
  def P(x,y):return (260+side*x,9+round(.43*x)+y)
  def rect(x,y,w,h,col,border=ink):
   poly([P(x,y),P(x+w,y),P(x+w,y+h),P(x,y+h)],col,border)
  rect(0,0,248,88,'#c6dbce' if side<0 else '#f0e7ca')
  rect(0,0,248,5,'#fff1ca');rect(0,82,248,6,'#728692')
  rect(0,78,248,3,'#a0b5ae',None);rect(244,0,4,88,'#94a3a5')
  if side<0:
   rect(6,7,151,54,'#553954')
   stops=['#6bbde3','#afdeec','#fff4c4','#ffe59b'] if not f else ['#242250','#3c4b9b','#dd79a7','#ffbb85']
   for x in range(9,155):
    for y in range(10,59):
     k=(y-10)/17;h=int(k);col=mix(stops[h],stops[h+1],k-h)
     if (x-100)**2+(y-32)**2<86:col='#fffec4'
     g.point(P(x,y),col)
   for _ in range(47):
    x=r.randint(11,142);y=r.randint(13,33)
    line([P(x,y),P(x+r.randrange(9),y)],'#fff9ea' if not f else '#a6a7fe')
   for layer in range(2):
    x=9
    while x<155:
     w=min(155-x,r.randint(5,14));h=r.randint(6,19)-layer*3
     col=r.choice(['#8d678f','#604779'] if f else ['#80a8b5','#82bfb4','#569999'])
     rect(x,58-h,w,h,col,None)
     for u in range(x+1,x+w-1,3):
      for v in range(61-h,58,4):
       if r.random()<.55:line([P(u,v),P(u,v+1)],r.choice(['#ffd194','#ee95ac','#997db9']))
     x+=w
   for x in [10,45,80,115,150]:
    rect(x,7,4,54,'#6c8695');line([P(x+1,9),P(x+1,59)],'#ffe5be')
   rect(6,59,153,4,'#ffc899');rect(6,18,151,3,'#fff0cb')
   for x in (8,134):
    poly([P(x,5),P(x+23,5),P(x+14,42),P(x+19,61),P(x+3,61),P(x+5,41)],'#f5c978')
    for i in (4,10,16):line([P(x+i,9),P(x+7+i//4,39),P(x+i,59)],'#fff0a5' if i!=10 else '#c88a5a',2)
    rect(x+4,39,12,4,'#6c9d96')
   for x in (182,212):
    rect(x,6,30,81,'#b18b70');rect(x+2,8,26,77,'#eed4a1')
    for y,h in [(10,12),(26,36)]:
     rect(x+4,y,22,h,'#88b4be');rect(x+6,y+2,18,h-5,'#bedcd8',None)
    rect(x+4,65,22,16,'#c69a72','#8e6861')
    rect(x+(24 if x==182 else 3),51,2,9,'#434056')
   oval(80,91,22,22,'#496174');oval(82,93,18,18,'#fff5d8')
   line([(91,95),(91,102),(96,105)],ink,2)
  else:
   if studio:continue
   rect(9,9,77,42,'#bb7552');rect(12,11,71,37,'#28565d')
   rect(8,50,80,3,'#ffce8a')
   for x in range(18,79,12):line([P(x,26),P(x,43)],'#648e88')
   for y in (26,34,43):line([P(18,y),P(78,y)],'#648e88')
   for x,y in [(20,29),(32,37),(56,29),(68,37)]:rect(x,y,7,2,'#ffcf8c',None)
   for i,ch in enumerate(['111100100100111','010101101101010','101101101101111','101111111111101','111100100100111','111010010010111','100100100100111']):
    for j,b in enumerate(ch):
     if b=='1':rect(20+i*8+2*(j%3),14+2*(j//3),1,1,'#fff6d4',None)
   for x,col in [(94,'#7195ca'),(116,'#e47e8c')]:
    rect(x,12,20,29,'#fff6db');rect(x+2,14,16,20,col,None)
    rect(x+5,18,8,6,'#ffdb81',None)
    poly([P(x+2,34),P(x+12,21),P(x+18,34)],'#754974',None)
    rect(x+5,37,10,1,'#967080',None)
   rect(142,8,40,36,'#99614a');rect(144,10,36,32,'#d99967',None)
   for x,y,col in [(146,13,'#ffffdf'),(163,15,'#ffa6a3'),(150,26,'#8bdfca'),(165,28,'#fffccc')]:
    rect(x,y,12,11,col,None);rect(x+5,y,2,2,'#b84451',None)
    for dy in (5,8):line([P(x+2,y+dy),P(x+9,y+dy)],'#936678')
 # Tea counter with a printer and kettle.
 if studio:bare=im.copy()
 table(5,5,75,24)
 solid(42,6,32,20,0,21,metal)
 solid(49,8,24,16,27,12,metal);solid(50,9,20,12,39,3,('#fff9ec','#a6b0be','#657187'))
 line([iso(53,24,35),iso(68,24,35)],ink,3);top(54,21,12,9,34,'#fff8dd')
 x,y=iso(19,15,28);oval(x-10,y-14,21,12,'#89a2ad');oval(x-8,y-16,14,17,'#fff3cf')
 box(x-6,y-17,10,3,'#627891');line([(x-7,y-8),(x-12,y-12),(x-7,y-12)],ink)
 mug(*iso(36,16,28))
 shade(175,6,69,28);solid(177,4,42,22,0,58,metal)
 for level in (3,21,39):
  poly([iso(179,26,level),iso(217,26,level),iso(217,26,level+16),iso(179,26,level+16)],'#4f5267')
  for u in range(180,216,4):
   x,y=iso(u,26,level);h=r.randint(10,15)
   box(x,y-h,3,h,r.choice(['#df8f7b','#dbbd73','#6cabac','#aca2c7']),None);box(x,y-h+3,3,1,'#fff2cc',None)
 solid(221,3,22,24,0,61,metal)
 for h in (52,55,58):line([iso(225,27,h),iso(239,27,h)],'#516379')
 box(*iso(225,27,35),3,9,'#41485a')
 for u,v,h in [(184,6,58),(218,33,0),(218,33,13)]:
  solid(u,v,20,16,h,13,brown);top(u+8,v,4,16,h+13,'#ffe5ae',None)
 # Sofa, penguin plush and rose pillow.
 if studio:
  im.paste(bare)
  table(5,5,51,24)
 shade(84,6,88,36)
 cream=('#fff2be','#f4ce9b','#cb937e')
 solid(85,6,84,33,1,12,cream)
 for u in (89,126):
  solid(u,6,37,8,12,22,cream);solid(u,14,37,23,13,4,cream)
 for u in (84,163):solid(u,9,7,31,5,18,cream)
 if studio:bare=im.copy()
 x,y=iso(102,22,18)
 oval(x-8,y-16,16,18,'#30334e');oval(x-6,y-12,12,13,'#fffae5')
 for dx in (-4,2):
  box(x+dx,y-10,2,2,ink,None);box(x+dx,y,4,2,'#f3a656',None)
 box(x-2,y-7,4,2,'#ffb35a',None)
 x,y=iso(153,22,17);poly([(x-9,y-14),(x+1,y-12),(x+9,y-16),(x+8,y-1),(x-7,y+1)],'#f0869a')
 line([(x-7,y-12),(x+1,y-10),(x+7,y-14)],'#ffb4ae')
 plant(473,209)
 if studio:im.paste(bare)
 # President's desk and two adjoining meeting tables.
 chair(174,152,-1,True)
 table(40,81,36,83);solid(70,87,3,72,4,18,metal)
 for i in range(3):book(48,141,27+i*2,['#759cbd','#ea7376','#ffe5b1'][i])
 mug(*iso(60,93,28))
 chair(278,168,1);chair(336,189,1)
 for v in (98,136):table(83,v,108,38)
 if not studio:
  for i in range(2):book(128,129,27+i*2,['#536d9a','#f9e9bf'][i])
  mug(*iso(181,133,28));mug(*iso(93,136,28))
 chair(173,224,-1);chair(242,253,-1)
 # Tan's dual displays at the open end of the room.
 table(207,102,35,73)
 for v in (107,138):
  solid(209,v+10,10,11,27,2,metal);solid(213,v+14,3,3,29,9,metal)
  solid(210,v,3,30,34,21,('#757c96','#42455e','#22283e'))
  def display(dx,h):return iso(213,v+dx,h)
  poly([display(2,36),display(28,36),display(28,53),display(2,53)],'#203757')
  for j in range(4):
   line([display(25,50-j*3),display(8+j*3,50-j*3)],['#66e4ca','#b0a4ff','#fa9f95','#88c7fd'][j])
 top(222,126,8,25,28,'#39435d');top(223,113,6,6,28,'#ee6d79')
 for v in range(128,150,3):line([iso(224,v,28),iso(228,v,28)],'#8d88ba')
 chair(382,249,1,True)
 if studio:bare=im.copy()
 oval(99,214,34,9,'#928c90',None);oval(104,207,26,14,'#f2a577')
 poly([(100,216),(100,204),(106,208),(113,204),(114,216),(109,219),(103,219)],'#ffc994')
 line([(102,213),(105,213)],ink);line([(109,213),(111,213)],ink)
 line([(128,213),(124,219),(114,219)],'#ffe1b8',2)
 if studio:im.paste(bare)
 if f:
  for y in range(326):
   for x in range(520):
    rr,gg,bb,alpha=im.getpixel((x,y))
    if not alpha:continue
    warm=max(0,1-math.hypot(x-210,y-173)/150,1-math.hypot(x-350,y-210)/72)
    im.putpixel((x,y),(int(rr*(.69+.28*warm)+12),int(gg*(.62+.23*warm)+6),int(bb*.86+29),alpha))
 if studio:return im
 im.save(out/f'room{f}.png')
def sprite(i,frame,band=None,head_only=False,offset=0):
 canvas(48,56)
 skin='#ffdbbc';shade='#e9a58f'
 base=['#ef9489','#753e43','#92cbaa','#8b4e38','#28263a','#393148'][i]
 mid=['#ffb0a0','#995855','#b9e8c4','#b4744d','#494253','#5e536a'][i]
 bright=['#ffdbb8','#d98970','#edffdb','#e9a871','#786784','#988297'][i]
 shadow=mix(base,'#291c39',.36)
 shirt=['#fff0df','#343144','#91a45c','#fff3d9','#fff3df','#ece6ea'][i]
 eye=['#39879c','#7d6552','#b28149','#997446','#8269a6','#7292a1'][i]
 if band:
  shadow,base,mid,bright,shirt,trim,eye=band
  if i==4:
   for side in (-1,1):
    root=22+side*13
    tip=22+side*21+offset
    poly([(root-2,11),(root+2,9),(tip+2,38),(tip,45),(tip-3,38)],base)
    line([(root,12),(tip,38)],mid,2)
 bob=int(frame in [2,3,4]);blink=frame==6
 # chair and legs
 oval(4,45,32,10,'#67495a');box(9,49,5,7,'#593e51')
 oval(10,40,27,11,'#343047')
 if band:
  if i in (0,2,3,5):
   end=[46,0,39,46,0,41][i]
   edge=(2 if i==3 else 5)+offset
   poly([(10,12),(edge+2,20),(edge+1,33),(edge,end),(13,end-5),(17,25)],shadow)
   poly([(11,16),(edge+3,22),(edge+2,end-3),(12,end-9),(14,24)],base,None)
   line([(10,20),(edge+4,26),(edge+3,end-8)],mid,2)
   if i==3:
    oval(1,10,12,19,base);line([(4,23),(4,15),(8,12)],mid,2)
   if i!=3:poly([(32,16),(37,19),(38,end-8),(30,end-11)],shadow)
  if i==1:poly([(8,14),(6,30),(12,34),(35,32),(38,23)],shadow)
 elif i==0:
  poly([(15,16),(7,18),(4,24),(4,36),(1,46),(10,43),(17,32)],shadow)
  poly([(10,20),(6,26),(6,39),(3,44),(11,38),(13,24)],base,None)
  line([(10,22),(7,30),(7,35)],bright)
 if not band and i==3:
  for x in [8,34]:
   poly([(x,12),(x-6,19),(x-6,26),(x-10 if x==8 else x+6,32),(x+1,29),(x+5,20),(x+3,14)],base)
   line([(x,16),(x-3,22),(x-3,25)],mid,2)
 if not band and i in [2,4,5]:
  poly([(10,15),(7,32),(4,39),(12,37),(13,41),(23,35),(32,38),(38,35),(36,15)],shadow)
  line([(10,25),(9,33),(7,36)],mid)
 poly([(10,48),(12,34),(17,30),(27,29),(33,34),(34,46),(25,49)],shirt)
 poly([(11,46),(15,35),(18,42),(25,47),(19,49)],mix(shirt,ink,.24),None)
 if band:
  if i in (1,2,3):
   for side in [-1,1]:
    poly([(27,35),(27+side*7,32),(27+side*6,38)],trim)
    line([(27,35),(27+side*3,42)],trim,2)
  elif i==4:
   poly([(17,31),(26,44),(31,31)],'#fff4eb')
   line([(25,33),(26,40)],trim,2)
   line([(15,37),(25,45),(31,37)],'#38354e')
  else:
   line([(26,32),(26,47)],trim)
   line([(14,35),(17,32),(26,36),(30,32)],trim,2)
 elif i in (0,3,4):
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
   if i==0 and not band:
    box(x-2,y-1,6,3,skin,None);box(x-2,y+2,6,1,ink,None)
   if i==5:box(x-2,y-1,6,2,skin,None)
  line([(x-2,y+7),(x,y+7)],'#fa9b8f')
 line([(27,27+bob),(29,27+bob)],'#a3555e')
 if i in (2,3,4):line([(26,26+bob),(28,28+bob),(30,26+bob)],'#984346')
 if i==1 and not band:
  for x in (17,29):box(x,17+bob,9,9,None)
  line([(25,21+bob),(29,21+bob)],ink)
 if band and i<4:
  fringe=[
   [(38,19),(33,15),(30,17),(32,12),(26,23),(25,14),(20,17),(20,13),(16,19),(15,31),(11,28)],
   [(38,20),(34,14),(30,17),(30,10),(25,22),(23,18),(18,16),(15,27),(11,30)],
   [(38,19),(34,14),(32,17),(28,12),(29,22),(24,17),(22,11),(20,16),(16,18),(15,30),(12,32)],
   [(38,19),(32,14),(32,18),(27,10),(23,16),(23,12),(19,18),(17,16),(16,28),(12,30)]
  ][i]
 elif i==1:fringe=[(38,16),(34,14),(33,17),(27,12),(29,17),(23,14),(17,18),(15,16),(14,23)]
 elif i==4:fringe=[(38,21),(35,17),(31,17),(30,13),(29,17),(23,17),(22,12),(21,17),(17,17),(16,29),(12,33)]
 elif i==5:fringe=[(38,24),(34,16),(30,14),(32,23),(27,19),(23,12),(18,18),(16,29),(11,34)]
 else:fringe=[(39,20),(34,16),(31,12),(31,17),(26,14),(24,10),(25,17),(20,15),(17,18),(16,26),(12,29)]
 face([(7,22),(7,13),(11,7),(17,4),(27,3),(34,6),(38,11)]+fringe+[(9,25)],base)
 face([(9,16),(12,10),(17,6),(26,5),(31,7),(22,7),(15,12)],mid,None)
 line([(15,10+bob),(19,8+bob),(22,8+bob)],bright,2)
 line([(26,8+bob),(28,9+bob)],bright,2)
 line([(12,16+bob),(11,21+bob)],mid,2)
 if band:
  if i==0:
   box(5,11+bob,6,6,'#86daec');box(4,16+bob,6,6,'#ffdc67')
   line([(6,12+bob),(9,12+bob)],'#efffff')
   box(27,27+bob,2,2,'#a3555e',None)
  if i==1:
   for y in (12,15):line([(13,y+bob),(18,y+bob+1)],ink)
  if i==3:face([(18,4),(22+offset,0),(24,5)],mid,shadow)
  if i==4:
   for x in (9,36):
    oval(x-3,8+bob,7,7,'#fff0f3',shadow)
    box(x-1,10+bob,3,3,'#eea9bc',None)
  if i==5:line([(9,13+bob),(14,16+bob)],'#9cf2cf',2)
 elif i==0:
  line([(18,5+bob),(11,2+bob),(8,3+bob)],base)
  box(6,16+bob,4,4,'#ffc283')
 elif i==1:face([(7,13),(5,9),(10,10),(16,5)],base)
 elif i==2:line([(33,10+bob),(36,12+bob)],'#f5c75b',2)
 elif i==3:box(7,12+bob,4,5,'#fce1ac')
 elif i==5:line([(12,18+bob),(10,24+bob),(12,33+bob)],mid)
 if head_only:return im.crop((0,0,48,31))
 if band and i==1:shirt='#343144'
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
if __name__=='__main__':
 for i in range(2):scene(i)
 if '--rooms-only' in sys.argv:sys.exit()
 frames=[]
 for f in range(8):
  sheet=Image.new('RGBA',(288,112))
  for i in range(6):
   char=sprite(i,f);pc=laptop(i,f)
   sheet.paste(char,(48*i,0));sheet.paste(pc,(48*i,56))
   if not f:char.crop((2,0,43,42)).save(out/f'avatar{i}.png')
  frames.append(sheet)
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
   # Wink only for the selfie, on the side the phone doesn't cover.
   box(21,21,6,6,skin,None);line([(22,22),(25,24),(22,25)],ink)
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
if __name__=='__main__':
 walksheet=Image.new('RGBA',(336,576))
 for j in range(8):
  for i in range(6):walksheet.paste(walk(i,j),(56*i,72*j))
 walksheet.save(out/'recess.png')
 steps=[]
 for k in [0,1,0,2,0,3,4,3,0,5,0,6,7,7]:
  pic=Image.new('RGB',(336,72),'#484160');strip=walksheet.crop((0,k*72,336,k*72+72))
  pic.paste(strip,mask=strip);steps.append(pic.resize((1344,288),0))
 steps[0].save(work/'Recess.gif',save_all=True,append_images=steps[1:],duration=165,loop=0)
