"""Tan Otori's twelve-tick recess loops."""

scenes = [
    ("Cover star", "The poster needed a face.", 4, "It needed a date."),
    ("On air", "Wave to our viewers!", 1, "Both of them can wait."),
    ("Roll bot", "Attendance runs itself.", 4, "It wants your excuse slip."),
    ("Air mail", "Drone delivery for Arisu!", 4, "Is that its own invoice?"),
    ("Hot spot", "Full bars if I stand here.", 5, "There goes my chair."),
    ("Bell remix", "Hear that bass drop?", 1, "I heard lunch end twice."),
    ("Bad signal", "I can be in two places.", 0, "…Both marked absent."),
    ("Launch party", "We hit a hundred likes!", 4, "You own ninety accounts."),
    ("Test flight", "Paperless by Friday!", 1, "That's my first draft!"),
    ("Boss fight", "One more life, please.", 5, "Try the biology lab."),
    ("Clickbait", "I'm a natural magnet.", 4, "For office supplies."),
    ("Bright idea", "What if we sell the bell?", 3, "Put it back, Tan."),
    ("Debugging", "I tell him all my bugs.", 5, "Does he bill by the quack?"),
    ("Projection", "Meet my digital twin.", 0, "…He looks quieter."),
    ("Sound check", "Can the back row hear me?", 3, "The next school voted yes."),
]

K, W, C, B = "#272037", "#fff9e8", "#62f5ec", "#4674cf"
P, Y, M, G = "#fc527c", "#ffda59", "#96e8b9", "#505177"
wave = (0, 2, 3, 4, 3, 2, 0, -2, -3, -4, -3, -2)


def draw(i, t, d, pose):
    s, c = wave[t], wave[(t+3) % 12]
    a = min(t, 12-t)
    line = d.line

    def box(x, y, w, h, color, edge=K):
        d.rectangle((x, y, x+w-1, y+h-1), color, edge)

    def dot(x, y, r, color, edge=K):
        d.ellipse((x-r, y-r, x+r, y+r), color, edge)

    def spark(x, y, r, color=Y):
        line((x-r, y, x+r, y), color)
        line((x, y-r, x, y+r), color)
        box(x-1, y-1, 3, 3, W, None)

    def heart(x, y):
        d.polygon([(x-5,y-2),(x-3,y-4),(x,y-2),(x+3,y-4),
                   (x+5,y-2),(x+5,y),(x,y+5),(x-5,y)], P, K)
        line((x-3,y-2,x-2,y-2), W)

    if i == 0:
        x, y = 4, 53-5*a
        pose((7,7,0,6,6,3,3,3,6,6,0,7)[t], a, angle=-s)
        box(x,y,26,34,W)
        box(x+2,y+2,22,25,B)
        box(x+6,y+19,14,8,"#617e43")
        box(x+5,y+7,16,14,"#ffd6bf")
        box(x+4,y+4,18,7,M)
        line((x+7,y+9,x+7,y+14), M, 3)
        line((x+11,y+14,x+11,y+15), K)
        line((x+16,y+14,x+18,y+14), K)
        line((x+13,y+17,x+15,y+17), P)
        box(x+4,y+29,18,3,P,None)
        spark(25,y+5,2+a//2)
    elif i == 1:
        pose(3 if 4 <= t <= 6 else 7, s, angle=c)
        dot(79,12,4,P if a < 4 else W)
        for k in (0, 4, 8):
            n = (t+k)%12
            heart(79+wave[n],68-4*n)
    elif i == 2:
        x = 75+c
        pose((0,0,3,3,6,6,5,5,5,0,0,0)[t], -3, angle=s)
        for j in (-6,6):
            dot(x+j,85,4,G)
            line((x+j,85,x+j+s//2,85+c//2), W)
        box(x-9,69,19,15,B)
        y = 55+s
        line((x,y,x+s,y-7), K, 2)
        dot(x+s,y-7,2,P)
        box(x-11,y,23,16,W)
        box(x-8,y+3,17,9,K)
        for j in (-4,4):
            box(x+j-1,y+6,3,3,C if a < 4 else P,None)
        line((x-4,76,x-1,79,x+5,73), Y, 2)
    elif i == 3:
        x, y = 48+7*s, 13+c
        pose(3 if s>=0 else 6, s, angle=-2*s, flip=s<0)
        for j in (-10,10):
            line((x+j,y-4,x+j,y+1,x,y+1), K, 2)
            r = (7,3,5)[t%3]
            box(x+j-r,y-6,2*r+1,3,C)
        box(x-7,y-3,15,9,G)
        dot(x,y+1,3,C)
        box(x-5,y+6,11,8,Y)
        line((x,y+7,x,y+12), W, 2)
    elif i == 4:
        pose((1,1,0,3,3,0,2,2,0,7,7,0)[t], 2*s, -abs(c)//2, angle=s)
        x = 48+2*s
        dot(x,18,2,C)
        for j in range(3):
            r = 6+4*j
            d.arc((x-r,18-r,x+r,18+r),220,320,C if j<=a//2 else G,3)
    elif i == 5:
        pose(6 if t%3 else 5, s, angle=-2*s)
        box(15,66,66,21,G)
        for x in (29,67):
            dot(x,76,9,K)
            dot(x,76,6,B)
            line((x,76,x+s,76-c), W, 2)
            dot(x,76,2,P)
        for j in range(4):
            h = 6+wave[(t+3*j)%12]
            box(41+4*j,82-h,3,h,(C,Y,P,M)[j],None)
        for x,n in ((14,t),(79,(t+6)%12)):
            y = 55-3*n
            dot(x,y,3,Y)
            line((x+2,y,x+2,y-10,x+7,y-8), Y, 2)
    elif i == 6:
        pose((0,1,2,5,4,6)[t%6], 2*s, -a, angle=c)
        for j in range(9):
            x = 8+(t*11+j*19)%58
            y = 22+7*j
            box(x,y,12+j%4*4,2,C if j%2 else P,None)
            box(x+7,y+2,9,2,K,None)
    elif i == 7:
        pose((5,5,0,4,4,4,6,6,3,3,0,5)[t], dy=-(0,0,1,7,12,8,4,1,0,0,0,0)[t])
        d.polygon([(8,78),(13,52),(29,62)],Y,K)
        line((11,65,18,70), P, 4)
        for j in range(18):
            n = (t-j%3)%12
            x = 20+(j%6-1)*n*3//2
            y = 54-n*(12+j%3)+n*n*2//3
            if 3 <= y <= 52:
                box(x,y,2+n%3,4-n%3,(P,Y,C,M)[j%4],None)
    elif i == 8:
        x, y = 48+8*s, 16+2*c
        pose(3 if t<4 else 5 if t<9 else 1, -s, angle=2*s)
        f = 1 if c>=0 else -1
        d.polygon([(x+12*f,y),(x-11*f,y-6),(x-6*f,y+6),(x-2*f,y+2)],W,K)
        line((x-6*f,y+5,x-5*f,y,x+10*f,y), B)
        line((x-12*f,y+2,x-15*f,y+2), C)
    elif i == 9:
        pose(5 if a<2 else 6, s, angle=-2*s)
        x,y = 48+s,63+c
        box(x-15,y,31,12,G)
        for j in (-12,12):
            box(x+j-3,y+7,7,9,G)
        line((x-12,y+5,x-6,y+5), W, 2)
        line((x-9,y+2,x-9,y+8), W, 2)
        dot(x+7,y+7,2,P if t%2 else Y)
        dot(x+11,y+4,2,C)
        for j in range(3):
            if j<3-a//2:
                heart(34+14*j,12)
    elif i == 10:
        pose(6, -3, angle=s)
        x,y = 60,55+s
        line((x+11,y,x,y,x,y+14,x+11,y+14), K, 7)
        line((x+11,y,x,y,x,y+14,x+11,y+14), P, 5)
        for j in (0,14):
            box(x+9,y+j-3,6,7,W)
        for j in range(3):
            u,v = 88-2*a,32+24*j+(1-j)*4*a
            d.rounded_rectangle((u-3,v,u+3,v+10),3,outline=G,width=2)
    elif i == 11:
        pose(5 if a<2 else 3, dy=-a//2, angle=s)
        dot(48,12,8,Y if a>1 else G)
        box(44,18,9,5,B)
        line((45,11,48,15,51,11), W, 2)
        for j in (-1,1):
            for k in (-1,0,1):
                line((48+j*11,12+k*6,48+j*(12+a),12+k*(6+a)), Y, 2)
    elif i == 12:
        pose(5 if c>0 else 0, -4, angle=-a)
        x,y = 76+s,72+c
        d.ellipse((x-12,y-4,x+11,y+9), Y,K)
        dot(x-6,y-7,7,Y)
        box(x-16,y-7,7,4,"#ff8951")
        dot(x-8,y-9,1,K)
        line((x-3,y+2,x+2,y+4,x+7,y), "#e89138",2)
        for n in (t,(t+6)%12):
            dot(78+wave[n],52-3*n,2+n//4,None,C)
    elif i == 13:
        pose(3 if s>0 else 0, -10, angle=s)
        box(61,82,29,7,G)
        box(65,81,21,3,C)
        y = 42+s
        d.polygon([(66,80),(62,y),(88,y),(84,80)],B)
        box(65,y-8,21,18,C)
        box(64,y-9,23,6,M)
        for j in (-5,5):
            box(74+j,y,3,4,K)
        box(68,y+10,15,15,C)
        line((69,y+12,61,y+15,60,y+8+c), C, 3)
        for h in range(y-8+t%4,79,4):
            line((63,h,87,h), B)
    else:
        pose(6 if a>2 else 0, -7, angle=c)
        y = 55+s
        box(51,y,6,15,G)
        box(48,y-6,14,12,Y)
        d.polygon([(58,y-5),(74,y-13),(74,y+13),(58,y+5)],W,K)
        box(72,y-13,5,27,P)
        for j in (0,1):
            r = 7+(t+6*j)%12
            d.arc((74-r,y-r,74+r,y+r),310,410,Y,3)
