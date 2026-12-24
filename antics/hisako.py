"""Hisako Kotobuki's council and sports breaks."""

scenes = [
    ("Double booking", "I found room for one more shift!", 1, "That's the margin."),
    ("Pace setter", "Just one lap of the grounds!", 5, "I'll guard the finish line."),
    ("For Ume", "Ume, would you go out…", 1, "For more envelopes?"),
    ("Rebound", "I can dribble and take questions.", 2, "Can the ball answer one?"),
    ("Skip count", "How many was that?", 0, "…In base ten?"),
    ("Heavy lifting", "Budget cuts? I'll lift morale!", 4, "Bend at the knees."),
    ("Match point", "Ume, will you be my partner?", 1, "I left my racket at home."),
    ("Time out", "One blast means stop!", 5, "What wakes me back up?"),
    ("Pep squad", "Give me a U! Give me an M!", 2, "I know where this is going."),
    ("Best in class", "We won for teamwork!", 4, "Then let us carry it too."),
    ("Fancy footwork", "No hands, see?", 0, "…Your pen's still moving."),
    ("Ribbon routine", "It's a figure eight!", 0, "…Sideways, it's forever."),
    ("Opening remarks", "I'll keep this brief.", 2, "Should I start part two?"),
    ("Pit stop", "Water break, everyone!", 5, "Finally, my event."),
    ("Rain check", "Ume, there's room under here.", 1, "Then why are you getting wet?"),
]

K, W, R = "#272037", "#fffbdf", "#ef5268"
B, C, Y, O = "#4767bd", "#6fe4ed", "#ffdc58", "#ed893f"
wave = (0, 2, 3, 4, 3, 2, 0, -2, -3, -4, -3, -2)


def draw(i, t, d, pose):
    s, c = wave[t], wave[(t+3)%12]
    a = min(t,12-t)
    line = d.line

    def box(x,y,w,h,color,edge=K):
        d.rectangle((x,y,x+w-1,y+h-1),color,edge)

    def ball(x,y,r,color):
        d.ellipse((x-r,y-r,x+r,y+r),color,K)

    def star(x,y,r):
        line((x-r,y,x+r,y),Y,2)
        line((x,y-r,x,y+r),Y,2)
        box(x-1,y-1,3,3,W,None)

    def heart(x,y):
        d.polygon([(x-5,y-2),(x-3,y-4),(x,y-2),(x+3,y-4),
                   (x+5,y-2),(x+5,y),(x,y+5),(x-5,y)],R,K)
        line((x-3,y-2,x-2,y-2),W)

    if i == 0:
        pose(7 if a<3 else 3, -a, angle=s)
        box(67,41,25,32,W)
        box(67,41,25,8,R)
        for j in range(3):
            box(71+7*j,38,3,7,B)
        for j in range(6):
            x,y = 70+10*(j%2),51+7*(j//2)
            box(x,y,8,6,"#aed3ef",None)
            if j<a:
                line((x,y+2,x+3,y+4,x+7,y-1),R,2)
        star(78,32,2+a//2)
    elif i == 1:
        # Depth changes at the near and far turns of the track.
        for x in (9,86):
            d.polygon([(x,71),(x-6,87),(x+6,87)],O,K)
            box(x-3,79,7,3,W,None)
            box(x-7,86,15,4,O)
        pose((1,4,2,1,4,2)[t%6], 4*s, c-5-(t%3==1)*5,
             angle=-2*c, flip=3<t<=9)
        f = -1 if 3<t<=9 else 1
        for j in range(3):
            x = 48+4*s-f*(23+j%2*4)
            line((x,48+6*j,x-f*(5+a),48+6*j),C,2)
    elif i == 2:
        pose((0,0,6,6,6,0,5,5,5,0,0,0)[t], s, angle=-a)
        x,y = 48+3*s,65-a
        box(x-11,y-7,23,15,W)
        line((x-10,y-6,x,y+1,x+10,y-6),K)
        heart(x,y+1)
        if 1<t<10:
            heart(68+c,37-3*t)
        if 4<=t<=8:
            line((35+s,47,40+s,47),R,2)
            line((53+s,47,58+s,47),R,2)
    elif i == 3:
        pose((6,0,1,5,1,0,6,0,2,5,2,0)[t], s, angle=-s)
        x,y = 48+7*s, (57,60,69,81,69,60)[t%6]
        ball(x,y,9,O)
        line((x-8,y,x+8,y),K)
        line((x-s,y-8,x+s,y+8),K)
        for j in (-1,1):
            line((x+j*6,y-6,x+j*4,y,x+j*6,y+6),K)
        if t%6==3:
            line((x-14,85,x-11,88),Y,2)
            line((x+14,85,x+11,88),Y,2)
    elif i == 4:
        rope = [(48+8*wave[j],54+(9 if c>0 else 12)*abs(wave[(j+3)%12])*c//4)
                for j in range(-3,4)]
        if t>=6:
            line(rope,R,2)
        pose((4,4,6,6,0,5,5,0,6,6,4,4)[t], dy=-max(0,3*c))
        if t<6:
            line(rope,R,2)
        for x in (16,80):
            line((x,54,x+(7 if x<48 else -7),52-max(0,3*c)),K,3)
    elif i == 5:
        y = (70,70,58,49,32,18,15,16,20,37,55,67)[t]
        pose((5,5,0,6,3,4,4,4,3,6,0,5)[t], dy=-max(0,a-3))
        box(5,y-2,86,5,"#99a6c4")
        for x in (13,82):
            box(x-5,y-9,11,19,B)
            box(x-2,y-12,5,25,R)
        if a>3:
            star(29,10,a-1)
            star(66,10,a-1)
    elif i == 6:
        pose((2,2,0,3,3,6,1,1,0,5,5,2)[t], s, angle=-2*s)
        x,y = 77+c,38-3*s
        line((62+s,60,x,y+6),K,5)
        line((62+s,60,x,y+6),B,3)
        d.ellipse((x-9,y-12,x+9,y+12),W,K)
        for j in (-4,0,4):
            line((x+j,y-9,x+j,y+9),B)
            line((x-7,y+2*j,x+7,y+2*j),B)
        d.ellipse((x-9,y-12,x+9,y+12),outline=R,width=3)
        u,v = 9+11*a,26-2*c*c//3-2*a
        ball(u,v,4,"#c8ec55")
        line((u-2,v-2,u,v,u-2,v+2),W)
    elif i == 7:
        pose(3 if a>3 else 0, -4, angle=4-a*2)
        y = 48+c
        line((38,54,47,67,58,y),B,2)
        box(53,y-2,17,6,Y)
        ball(68,y+1,6,Y)
        box(66,y-2,5,5,O)
        for j in (-1,0,1):
            line((77,y+j*4,79+2*a,y+j*(6+a)),R,2)
    elif i == 8:
        pose(4 if abs(s)>=3 else 6, s, -2*abs(s), angle=-s)
        for j in (-1,1):
            x,y = 48+27*j+s,50-2*abs(s)+j*3*c
            for k in range(12):
                h = (k+t)%12
                u,v = x+wave[h]*3,y+wave[(h+3)%12]*3
                line((x,y,u,v),K,4)
                line((x,y,u,v),(Y,R,W)[k%3],2)
            ball(x,y,5,R)
    elif i == 9:
        pose((5,0,6,3,4,4,4,4,4,3,6,0)[t], dy=-a, angle=s)
        x,y = 48+s,57-8*a
        for j in (-1,1):
            ball(x+j*9,y+5,5,Y)
            ball(x+j*9,y+5,2,O)
        box(x-2,y+10,5,10,Y)
        box(x-8,y+18,17,5,K)
        box(x-5,y+19,11,3,Y,None)
        d.polygon([(x-10,y),(x+10,y),(x+7,y+10),(x,y+15),(x-7,y+10)],Y,K)
        line((x-6,y+2,x-4,y+8),W,2)
        star(x+13,y-2,2+a//2)
    elif i == 10:
        pose((1,1,4,0,2,2,2,2,4,0,1,1)[t], s,-abs(s),angle=2*s,flip=t>=6)
        x,y = 48+6*c,80-9*abs(s)
        ball(x,y,9,W)
        d.polygon([(x,y-4),(x+4,y-1),(x+2,y+3),(x-2,y+3),(x-4,y-1)],K)
        for j in (0,3,6,9):
            h = (j+t)%12
            ball(x+2*wave[h],y+2*wave[(h+3)%12],1,K)
    elif i == 11:
        pose(3,s,angle=-2*s,flip=c<0)
        pts = []
        for j in range(12):
            h = (t-j)%12
            pts.append((48+9*wave[h],23+4*wave[2*h%12]))
        line((48+s+(20 if c>=0 else -20),43,*pts[0]),K,3)
        line(pts,K,5)
        line(pts,R,3)
        line(pts[:4],Y,2)
    elif i == 12:
        pose(7 if a<3 else 3,s,angle=-s)
        line((33,64,31,51,38+s,47),K,3)
        ball(38+s,47,4,"#52506b")
        box(23,61,50,29,"#a45545")
        box(19,59,58,6,"#db884c")
        box(28,67,40,20,"#783f43")
        ball(48,77,8,Y)
        d.polygon([(42,74),(48,77),(54,74),(48,82)],B)
        for j in (-1,1):
            line((73,42+j*4,78+a,42+j*(5+a)),Y,2)
    elif i == 13:
        pose(6 if a>=3 else 5, -s, angle=s)
        for j in (-1,1):
            x,y = 48+26*j-s,53+j*3*c
            box(x-4,y-10,9,7,B)
            box(x-7,y-5,15,24,C)
            box(x-6,y+1,13,10,W)
            box(x-2,y+2,5,8,B,None)
            line((x-4,y+5,x+4,y+5),B,3)
            line((x-4,y-3,x-4,y-1),W,2)
            star(x+6*j,y-10,2+a//2)
    else:
        x,y = 44+2*s,17+c
        for j in range(10):
            u,v = 4+j*9,(j*17+8*t)%96
            if 2<=v<=88 and (v<y or abs(u-x)>32):
                line((u,v,u-2,v+5),C,2)
        pose(1 if s>0 else 2 if s<0 else 0, 4+s, angle=-s)
        line((x,y-11,x,65,x+4,69,x+8,65),K,3)
        for j in range(4):
            u = x-32+16*j
            d.polygon([(x,y-8),(u,y+6),(u+8,y+3),(u+16,y+6)],
                      R if j%2 else W,K)
        heart(x+15,y+16)
