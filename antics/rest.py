"""Quiet loops made from the project's seated and standing sprite sheets."""
from math import cos, sin, tau
from PIL import Image, ImageDraw, ImageOps


def bake(public):
    actors = Image.open(public / 'actors.png').convert('RGBA')
    walk = Image.open(public / 'recess.png').convert('RGBA')
    frames = 48
    sheet = Image.new('RGBA', (56*6, 72*frames))
    ink = '#272037'
    for j in range(6):
        for t in range(frames):
            phase = tau*t/frames
            blink = t == 39
            lift = round(1-cos(2*phase))
            sway = 3*sin(phase)
            tile = Image.new('RGBA', (56, 72))
            d = ImageDraw.Draw(tile)
            if j < 2:
                # Sit with feet over the sofa edge. His book stays outside her silhouette.
                y = 6*112 if blink or not j else 0
                body = actors.crop((48*j, y, 48*j+48, y+48))
                if not j:
                    body.paste((0,0,0,0),(37,31,48,41))
                for x in (22, 32):
                    foot = x + 2 + (round(sway) if j else lift)
                    d.line((x, 49, foot, 64), ink, 7)
                    d.line((x, 49, foot, 64), '#494156', 4)
                    d.rounded_rectangle((foot-3, 62, foot+7, 67), 2, '#674758', ink)
                tile.alpha_composite(body, (4, 8-lift))
                if j:
                    d.polygon([(30,37),(41,41),(53,36),(53,50),(41,55),(30,51)], '#a0525b', ink)
                    d.line((32,39,41,42,51,38), '#ffefcb', 2)
                    d.line((41,43,41,53), ink)
                    if 19 <= t <= 29:
                        tip = 41+round(10*cos((t-19)*tau/20))
                        d.polygon([(41,42),(tip,30+abs(tip-41)//2),(tip,43),(41,52)], '#fff4d6', ink)
                        d.line((41,43,tip,32+abs(tip-41)//2), '#e9c395')
                else:
                    tile = ImageOps.mirror(tile).rotate(-10-sway, translate=(0,-3), resample=Image.Resampling.NEAREST)
                    if t < 30:
                        y = 17-t//2
                        d = ImageDraw.Draw(tile)
                        d.line((3,y,8,y,3,y+5,8,y+5), ink)
            else:
                x = 56*j
                # Phone, warm-up, pocket calculator and a mug beside the plant.
                body = walk.crop((x,0,x+56,72))
                if blink:
                    body.paste(walk.crop((x+21,389,x+39,395)), (21,21))
                brush = ImageDraw.Draw(body)
                def arm(left, tip, color):
                    shoulder = (19 if left else 36, 35)
                    brush.line((shoulder,tip),ink,9)
                    brush.line((shoulder,tip),color,6)
                    u,v=tip
                    brush.ellipse((u-3,v-3,u+3,v+3),'#ffdbbc',ink)
                # Keep the legs anchored while the shoulders and props move.
                brush.rectangle((37,33,55,50),(0,0,0,0))
                if j in (3,4):
                    brush.rectangle((9,34,17,50),(0,0,0,0))
                if j == 2:
                    v = 22+round(sway)
                    arm(False,(43,v+13),'#91a45c')
                    brush.rounded_rectangle((37,v,48,v+17),2,'#605777',ink)
                    brush.rectangle((39,v+2,46,v+13),'#8fe9df')
                    for n in range(3):
                        row = v+3+(4*n-t*20//frames)%10
                        brush.line((40,row,45,row), '#3879a5')
                    thumb = v+10+round(2*cos(phase*4))
                    brush.ellipse((44,thumb,48,thumb+4),'#ffdbbc',ink)
                if j == 3:
                    arm(True,(5,34+round(sway*3)),'#fff3d9')
                    arm(False,(50,34-round(sway*3)),'#fff3d9')
                    body = body.rotate(sway*2,center=(28,48),resample=Image.Resampling.NEAREST)
                if j == 4:
                    arm(False,(43,43),'#fff3df')
                    brush.rectangle((30,29,44,46),'#426a64',ink)
                    brush.rectangle((32,31,42,35),'#adf8c2')
                    for u in (33,37,41):
                        for v in (37,40,43):
                            brush.rectangle((u,v,u+1,v+1),'#ffcf69' if u==41 else '#fff4d6')
                    arm(True,(35+round(3*sin(phase*2)),42-round(2*cos(phase*8))),'#fff3df')
                if j == 5:
                    sip = round(4-4*cos(min(1,max(0,(14-abs(t-24))/10))*tau/2))
                    v = 34-sip
                    arm(False,(45,v+7),'#ece6ea')
                    brush.ellipse((40,v+2,48,v+9),'#faf1e2',ink)
                    brush.rectangle((31,v,43,v+12),'#d8d1e2',ink)
                    brush.ellipse((31,v-1,43,v+3),'#794c42',ink)
                    for u in (38,43):
                        steam = v-2-t%8
                        brush.line((u,steam,u+1,steam-2,u,steam-4),'#fff7dd',2)
                tile.alpha_composite(walk.crop((x,48,x+56,72)),(0,48))
                tile.alpha_composite(body.crop((0,0,56,51)),(0,-lift))
                if j in (2,5):
                    tile = ImageOps.mirror(tile)
            sheet.paste(tile, (56*j, 72*t))
    sheet.save(public / 'rest.png', optimize=True)
