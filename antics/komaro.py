"""Komaro's twelve-beat recess loops."""
from math import cos, sin, pi

scenes = [
    ("Anpan treaty", "I measured your half, Ume.", 1, "You gave me all the filling."),
    ("Instant answer", "…Forty-two. Next?", 1, "I only got as far as ‘if’!"),
    ("Loose leaves", "The forms got away again.", 3, "I'll cover the exits!"),
    ("Snooze button", "Five more factorial minutes…", 5, "See you in two hours."),
    ("Perfect circle", "I can do this in my sleep.", 2, "You just did."),
    ("Rice ball relay", "Lunch is a juggling act.", 4, "Please catch my share."),
    ("Small change", "It balances to the last yen.", 4, "Even the one on your head?"),
    ("Puddle proof", "Shortest path over a puddle…", 3, "Nice long jump!"),
    ("Cat census", "One cat. Two cats. One cat?", 5, "Try counting tails."),
    ("Orbit break", "The moon looks hungry.", 1, "You'd share with the moon?"),
    ("Tea time", "I timed the steep to a second.", 4, "And the nap to an hour."),
    ("Paper route", "Delivery by parabola.", 2, "My inbox has a dent."),
    ("Sweet roots", "I planted a jelly bean.", 5, "This changes my whole syllabus."),
    ("Skip count", "Two, four, six…", 3, "You're counting both feet!"),
    ("Blanket fort", "Quorum reached. Lights out.", 1, "Slide over, Secretary's here."),
]

K, W, Y, R, B, G = '#272037', '#fff6db', '#ffca59', '#ee6471', '#69cce7', '#62cb99'
S = '#91617a'


def draw(i, t, d, pose):
    a = t*pi/6
    s, c = sin(a), cos(a)
    h = (0, 0, 1, 4, 7, 9, 10, 9, 7, 4, 1, 0)[t]
    def oval(x, y, w, r, color, edge=K):
        d.ellipse((x-w, y-r, x+w, y+r), color, edge)
    def box(x, y, w, r, color, edge=K):
        d.rectangle((x, y, x+w-1, y+r-1), color, edge)
    def line(points, color=K, width=1):
        d.line(points, color, width)
    def poly(points, color):
        d.polygon(points, color, K)
    def star(x, y, n=3):
        poly([(x,y-n-1),(x+1,y-1),(x+n,y),(x+1,y+1),
              (x,y+n+1),(x-1,y+1),(x-n,y),(x-1,y-1)], Y)
    def bun(x, y):
        oval(x,y,8,6,'#dc7840')
        oval(x,y-1,7,4,'#ffb857',None)
        line([(x-5,y-2),(x-3,y-3),(x,y-3)], W)
        for j in (-2,1,3):
            d.point((x+j,y+j%2), S)

    if i == 0:
        pose(7 if h < 2 else 6, 0, -h//4, round(3*s))
        if h >= 2:
            for sign in (-1,1):
                x, y = 48+sign*(8+h), 58-h//3
                bun(x,y)
                oval(x-sign*5,y,3,5,W)
                oval(x-sign*5,y+1,2,3,'#8b4052')
            if h > 6:
                star(76,48, h-6)
    elif i == 1:
        pose(5 if t in (0,1,10,11) else 3 if h > 3 else 0, -4, -h//3, -h//2)
        x,y = 72, 40-2*h
        d.rounded_rectangle((x-13,y-10,x+13,y+9), 4, W, K)
        poly([(x-9,y+8),(x-12,y+14),(x-3,y+8)], W)
        line([(x-5,y-6),(x-10,y+1),(x-2,y+1)], K, 2)
        line([(x-5,y-6),(x-5,y+6)], K, 2)
        line([(x+2,y-4),(x+4,y-6),(x+8,y-6),(x+10,y-4),
              (x+10,y-2),(x+2,y+5),(x+11,y+5)], R, 2)
        star(15,36+round(7*s),2+t%3)
    elif i == 2:
        pose((0,1,3,6,6,4,2,5,5,5,2,1)[t], round(6*s), -5 if t==5 else 0, round(-9*s))
        for j in range(3):
            u = (t+4*j)%12
            x,y = 48+round((u*3+3)*(-1 if j==1 else 1)), 59-4*u+u*u//2
            q = round(3*sin(u))
            poly([(x-6,y-5+q),(x+5,y-5-q),(x+6,y+6-q),(x-5,y+6+q)],W)
            for k in (-2,1,4):
                line([(x-3,y+k+q//2),(x+3,y+k-q//2)], S)
    elif i == 3:
        x,y = 74+round(2*sin(5*a)), 76-h
        pose(5 if t<4 or t>8 else 4, -5, -h if t in range(4,9) else 0, round(7*c))
        for j in (-1,1):
            oval(x+7*j,y-9,5,4,R)
            line([(x+5*j,y+6),(x+8*j,y+11)],K,2)
        oval(x,y,11,11,R)
        oval(x,y,8,8,W)
        line([(x-4,y-3),(x,y),(x+round(6*s),y-round(6*c))],K,2)
        if h>3:
            for j in (-1,1):
                line([(x+j*12,y-10),(x+j*16,y-14)],Y,2)
    elif i == 4:
        pose(3 if s<0 else 6, -10+round(3*c), 0, round(7*s))
        x,y = 74+round(14*c), 58+round(14*s)
        oval(74,58,14,14,None,B)
        line([(74,58),(65,35+round(4*s)),(x,y)],K,3)
        line([(74,58),(65,35+round(4*s)),(x,y)],W)
        oval(65,35+round(4*s),3,3,R)
        star(x,y)
    elif i == 5:
        pose(6 if t%4 else 4, round(3*sin(3*a)), -3 if not t%4 else 0, round(5*c))
        for j in range(3):
            u = (t+4*j)%12
            x = 48+round(31*cos(u*pi/6))
            y = 58-round(46*sin(u*pi/6)) if u<=6 else 58+round(9*abs(sin(u*pi/6)))
            poly([(x-8,y+5),(x-2,y-6),(x+2,y-6),(x+8,y+5),(x+6,y+7),(x-6,y+7)],W)
            box(x-3,y,7,7,'#415160')
            d.point((x-3,y-1),S)
    elif i == 6:
        pose(6,round(3*s),0,round(7*s))
        for j in (-1,1):
            x,y = 48+21*j, 59-round(4*j*s)
            for k in range(3):
                oval(x,y-3*k,7,2,Y)
                line([(x-4,y-3*k),(x-1,y-3*k)],W)
        x,y = 48+round(5*s), 21-h
        oval(x,y,1+round(5*abs(c)),6,Y)
        line([(x,y-3),(x,y+3)],'#b86842',2)
    elif i == 7:
        oval(48,88,22,4,B)
        oval(48,88,15,2,None,W)
        x = (-23,-22,-18,-10,0,11,19,23,22,14,0,-15)[t]
        lift = (0,1,7,13,16,12,6,0,1,8,13,8)[t]
        pose(4 if lift>3 else 5 if lift==0 else 2,x,-lift,round(9*s),t>=8)
        for j in (-1,1):
            u = (t+(0 if j<0 else 5))%12
            if u<5:
                oval(48+j*(19+3*u),85-4*u+u*u//2,2,3,B)
    elif i == 8:
        pose(5 if c<0 else 1 if s>0 else 2,round(9*s),0,round(8*s),s<0)
        for j in (-1,1):
            x,y = 48+j*(28+round(6*c)), 83-round(3*abs(s+j*.5))
            fur = Y if j<0 else '#9992bf'
            line([(x,y+4),(x+10*j,y+2),(x+12*j,y-6),(x+j*(11+round(3*s)),y-9)],K,4)
            poly([(x-8,y-7),(x-3,y-4),(x+3,y-4),(x+8,y-7),(x+7,y+4),
                  (x+4,y+6),(x-5,y+6),(x-8,y+3)],fur)
            for k in (-3,3):
                line([(x+k,y),(x+k,y+int(c>0))],K)
            d.point((x,y+2),R)
    elif i == 9:
        x,y = 48+round(35*c), 42+round(30*s)
        oval(48,42,35,30,None,'#c1a8ec')
        def moon():
            oval(x,y,9,9,Y)
            for u,v in [(-3,-4),(4,0),(-2,4)]:
                oval(x+u,y+v,2,2,'#e59a4b',None)
        if s<0: moon()
        pose(7 if s>=0 else 3,round(3*c),-round(3*abs(s)),round(-7*c),c<0)
        if s>=0: moon()
        star(48-round(35*c),42-round(30*s))
    elif i == 10:
        pose(5 if h>7 else 0,round(2*s),0,round(h*.7))
        oval(49,76,19,4,W)
        oval(61,67,6,5,None,K)
        box(38,60,22,15,B)
        oval(49,60,11,3,'#984933')
        line([(44,61),(56,61),(58,66+h//2)],W)
        box(55,65+h//2,6,5,Y)
        for j in (0,1):
            u=(t+6*j)%12
            x,y=43+11*j,56-u
            line([(x,y),(x+round(3*s),y-3),(x-1,y-6)],W,2)
    elif i == 11:
        pose((5,1,3,3,6,6,0,2,2,1,1,5)[t],-8+round(4*s),0,round(-8*s))
        x,y = (48,56,64,72,80,83,78,68,55,41,33,39)[t], (65,51,36,25,21,29,43,55,62,68,71,69)[t]
        j=1 if t<6 or t==11 else -1
        poly([(x-10*j,y-6),(x+10*j,y),(x-9*j,y+6),(x-5*j,y)],W)
        poly([(x-5*j,y),(x+10*j,y),(x-2*j,y+7)],B)
        line([(x-14*j,y),(x-20*j,y+2)],B,2)
    elif i == 12:
        pose(5 if h<4 else 3 if h>8 else 0,-9,0,-h)
        y=77-4*h
        line([(73,80),(73,y)],G,3)
        for j in (-1,1):
            poly([(73,y+9),(73+j*11,y+3),(73+j*8,y+10),(73,y+13)],G)
        for k in range(5):
            b=k*2*pi/5+a
            oval(73+round(7*cos(b)),y+round(7*sin(b)),4,4,R)
        oval(73,y,5,5,Y)
        poly([(61,75),(85,75),(81,90),(65,90)],'#d57754')
        box(60,73,27,6,'#ffa472')
    elif i == 13:
        lift=(0,0,1,2,4,8,11,8,4,2,1,0)[t]
        rope=[(48+round(33*cos(k*pi/20)),57-lift-round((44*c+6)*sin(k*pi/20))) for k in range(21)]
        if c>0: line(rope,K,3); line(rope,R)
        pose(4 if lift>=4 else 6,0,-lift,round(4*s))
        if c<=0: line(rope,K,3); line(rope,R)
        for j in (-1,1):
            line([(48+j*20,57-lift),(48+j*33,57-lift)],K,4)
            line([(48+j*21,57-lift),(48+j*32,57-lift)],Y,2)
    else:
        pose(5 if h>=2 else 0,round(3*s),0,round(8*s))
        y=65-h
        d.rounded_rectangle((21,y,75,90),7,'#9984da',K)
        box(22,y+3,53,6,'#decbff')
        for x in (31,48,65):
            star(x,y+16,4)
        u=(t+3)%12
        oval(69+u,41-2*u,2+u//3,2+u//3,None,B)
