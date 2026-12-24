"""Ume's literary interludes."""
from math import cos, sin, pi

scenes = [
    ("Quiet chapter", "At last, a quiet paragraph.", 2, "Cue the sound effects!"),
    ("Tampered minutes", "Who put a chorus in my minutes?", 2, "It tested well at karaoke."),
    ("Runaway variable", "X has fled the equation.", 0, "…Check the other side."),
    ("Red pen sprint", "Your speech is down to one page.", 3, "Did you keep the part about you?"),
    ("Pressed flowers", "A garden between chapters.", 5, "So that's where my samples went."),
    ("Shelf control", "One more volume should fit.", 4, "The floor has filed an appeal."),
    ("Love letter", "No signature. Very mysterious.", 3, "Please ignore the team seal."),
    ("Deadline dash", "The bell can't interrupt a clause!", 5, "Try a semicolon."),
    ("Plot twist", "The detective missed a clue.", 0, "…Jam on page nine."),
    ("Ink tide", "My metaphor has sprung a leak.", 4, "Blot first. Explain later."),
    ("Reading light", "Just one more chapter.", 0, "…That's what you said at dusk."),
    ("Paper crane", "My first draft took flight.", 2, "Best release yet."),
    ("Council seal", "Approved. Approved. Absolutely not.", 2, "But we need a fog machine!"),
    ("Poetry recital", "I need a rhyme for ‘glance’.", 3, "Dance? With me?"),
    ("Index storm", "Every tab marks a key passage.", 4, "So does the cover, apparently."),
]

K, P, R, M = '#272037', '#fff1cf', '#ed576b', '#8adfd1'
V, G, B, A = '#9878ce', '#ffca5c', '#598ec7', '#af7660'


def draw(i, t, d, pose):
    a = t*pi/6
    s,c = sin(a), cos(a)
    lift = (0,1,3,6,9,11,12,11,9,6,3,1)[t]
    def line(points, color=K, width=1):
        d.line(points,color,width)
    def oval(x,y,w,h,color,edge=K):
        d.ellipse((x-w,y-h,x+w,y+h),color,edge)
    def box(x,y,w,h,color,edge=K):
        d.rectangle((x,y,x+w-1,y+h-1),color,edge)
    def poly(points,color):
        d.polygon(points,color,K)
    def sheet(x,y):
        box(x,y,23,27,P)
        box(x+4,y+3,10,2,B,None)
        for k in range(5):
            line([(x+4,y+8+k*3),(x+18-k%2*4,y+8+k*3)],A)
    def book(x,y):
        for j in (-1,1):
            poly([(x,y),(x+16*j,y-4),(x+16*j,y+13),(x,y+17)],R)
            poly([(x,y),(x+14*j,y-5),(x+14*j,y+10),(x,y+15)],P)
            for k in (3,6,9):
                line([(x+3*j,y+k),(x+11*j,y+k-3)],A)
        line([(x,y+5),(x,y+19)],B,2)
    def heart(x,y,color=R):
        poly([(x,y-2),(x+2,y-4),(x+5,y-4),(x+6,y),
              (x,y+6),(x-6,y),(x-5,y-4),(x-2,y-4)],color)
        line([(x-4,y-2),(x-3,y-3)],P)
    def note(x,y,color):
        box(x,y-12,3,13,color)
        poly([(x,y-13),(x+6,y-10),(x+6,y-6),(x,y-9)],color)
        oval(x-2,y,4,3,color)

    if i == 0:
        pose(7 if t not in (5,6,7) else 4,0,-(0,0,0,0,0,6,10,5,0,0,0,0)[t],round(4*s))
        x,y=75+round(4*c),54-3*t
        if t<5 or t>7:
            poly([(x-6,y+5),(x,y-4),(x+6,y+5),(x,y+2)],P)
            line([(x,y-3),(x,y+2)],A)
        else:
            for j in (-1,1):
                x=48+j*(22+lift)
                poly([(x-6,18),(x,22),(x+5,15),(x+4,25),(x+9,29),
                      (x+2,30),(x,40),(x-3,31),(x-9,32),(x-5,26)],G)
    elif i == 1:
        pose(7 if t<3 else 3 if s>0 else 6,round(4*s),-round(2*abs(s)),round(6*c))
        if t>=3:
            sheet(36+round(4*s),56)
        for j in range(3):
            u=(t+4*j)%12
            note(48+(22+u)*(-1 if j==1 else 1),64-4*u,(R,G,M)[j])
    elif i == 2:
        x,y=48+round(33*c),35-round(21*s)
        pose(7 if t in (0,1,11) else 3 if s>0 else 5 if t==9 else 6,
             round(5*c),0,round(-9*c),c<0)
        for j in (-1,1):
            p=[(x-6,y-7*j),(x+6,y+7*j)]
            line(p,K,5)
            line(p,R,3)
        for k in (2,3):
            b=a-k*pi/12
            oval(48+round(33*cos(b)),35-round(21*sin(b)),4-k,4-k,G)
        for y in (62,68):
            box(40,y,17,4,M)
    elif i == 3:
        pose((0,1,1,2,2,5)[t%6],round(4*s),0,round(-5*s))
        sheet(32,58)
        u=t%6
        x,y=35+3*u,66+3*(t//3)+u%2
        for k in range(t//3+1):
            line([(35,66+3*k),(x if k==t//3 else 51,66+3*k)],R,2)
        line([(x,y),(x+19,y-21)],K,6)
        line([(x+3,y-3),(x+18,y-20)],R,4)
        line([(x+14,y-15),(x+17,y-18)],G,4)
        poly([(x,y),(x+1,y-6),(x+6,y-1)],P)
    elif i == 4:
        pose(0 if lift<6 else 6,0,0,round(5*c))
        book(48,62)
        for j in (-1,1):
            x,y=48+j*(4+lift),66-3*lift+round(j*4*s)
            line([(48,70),(x,y)],K,3)
            line([(48,70),(x,y)],M)
            poly([(x,y+6),(x+7*j,y+5),(x+5*j,y+10)],M)
            for k in range(5):
                b=a+2*pi*k/5
                oval(x+round(5*cos(b)),y+round(5*sin(b)),3,3,R if j>0 else V)
            oval(x,y,3,3,G)
    elif i == 5:
        sway=round(6*s)
        pose(1 if s>0 else 2,-8+sway, -t%2,round(-6*s))
        for k,color in enumerate((B,R,G,V,M)):
            x=50+round(s*(k+1)*2)+k%2*3
            y=68-7*k+t%2
            box(x,y,28,8,color)
            box(x+4,y+2,23,4,P,None)
            line([(x+9,y+4),(x+23,y+4)],A)
        for j in (-1,1):
            line([(64+j*12+sway,34),(64+j*16+sway,29+t%3)],G,2)
    elif i == 6:
        pose(5 if lift>=9 else 0,round(3*s),0,round(5*s))
        y=65-lift//2
        box(33,y,31,18,P)
        poly([(33,y),(48,y+11-lift*2),(63,y)],'#ffa8a7')
        for j in (-1,1):
            line([(48+j*15,y+16),(48,y+6)],A)
        heart(48+round(4*s),y+8-3*lift)
        if lift>5:
            heart(75,50-lift*2,'#ff96af')
    elif i == 7:
        x=round(16*s)
        pose((1,4,2,0)[t%4],x,-5 if t%4==1 else 0,round(-10*c),c<0)
        for k in range(3):
            j=-1 if c>=0 else 1
            line([(48+x+j*22,55+6*k),(48+x+j*(27+(t+k)%4),55+6*k)],B,2)
        x=48+round(7*sin(3*a))
        oval(x,7,3,3,G)
        oval(x,21,4,4,A)
        poly([(x-10,20),(x-7,16),(x-6,10),(x-3,7),(x+3,7),
              (x+6,10),(x+7,16),(x+10,20)],G)
        line([(x-4,11),(x-5,16)],P,2)
    elif i == 8:
        pose(5 if s<0 else 3,-7+round(5*c),0,round(-8*c))
        sheet(53,58)
        oval(65,70,3,3,R,None)
        x,y=65+round(11*c),62+round(9*s)
        line([(x-7,y+7),(x-19,y+19)],K,6)
        line([(x-8,y+8),(x-18,y+18)],A,3)
        oval(x,y,12,12,G)
        oval(x,y,9,9,'#b0e8ee')
        line([(x-7,y),(x-5,y-4),(x-2,y-6)],P,2)
        if s>.45:
            oval(x+1,y+1,5,4,R)
            oval(x-2,y,1,1,P,None)
    elif i == 9:
        pose(3 if lift<5 else 4,-7,-lift,round(8*s))
        oval(68,87,10+lift,3,V)
        box(60,69,17,17,'#624a94')
        box(62,65,13,6,B)
        oval(68,65,7,2,K)
        box(63,74,11,8,P)
        oval(68,78,2,3,V)
        for j in range(-2,3):
            u=(t+abs(j))%12
            x,y=68+j*u,64-(11-u)*u+abs(j)*2
            oval(x,y,3,4,V)
            d.point((x-1,y-1),P)
    elif i == 10:
        x=74+round(7*s)
        line([(74,85),(81,55),(x,30)],K,4)
        line([(74,85),(81,55),(x,30)],B,2)
        box(65,84,21,5,B)
        poly([(x-7,35),(x+7,35),(88,79),(34,79)],'#ffe99477')
        oval(x,36,6,6,G)
        poly([(x-5,24),(x+5,24),(x+11,36),(x-11,36)],M)
        pose(5 if t in (5,6,7) else 7,-5,0,round(6*s))
        for j in (0,1):
            u=(t+6*j)%12
            oval(62+round(5*sin(u)),62-u*2,1,1,G,None)
    elif i == 11:
        x,y=48+round(29*c),37-round(19*s)
        pose(6 if s<0 else 3,round(3*c),-lift//3,round(-7*c),c<0)
        j=-1 if s>=0 else 1
        wing=round(12*sin(3*a+pi/4))
        poly([(x-14*j,y-6),(x+5*j,y),(x+10*j,y-10),
              (x+13*j,y-6),(x+10*j,y-7),(x+6*j,y+5),(x-3*j,y+5)],P)
        poly([(x-6*j,y),(x-10*j,y+wing),(x+5*j,y+4)],M)
        line([(x-4*j,y),(x+2*j,y+3)],B)
    elif i == 12:
        u=t%4
        y=(51,56,67,59)[u]
        x=35+13*(t//4)
        pose((3,0,5,0)[u],x-48,0,round(6*c))
        for k in range(3):
            box(28+13*k,67,14,18,P)
            line([(31+13*k,72),(38+13*k,72)],A)
            if t>=4*k+2:
                if k==2:
                    line([(57,76),(64,82)],R,2)
                    line([(64,76),(57,82)],R,2)
                else:
                    oval(35+13*k,79,4,4,None,R)
        box(x-3,y-9,7,13,A)
        oval(x,y-10,6,5,R)
        box(x-8,y+2,17,6,A)
        box(x-7,y+7,15,3,R)
    elif i == 13:
        pose(3 if s>0 else 6,round(4*s),-lift//4,round(6*s))
        line([(63,89),(63,56),(55,50)],K,3)
        box(54,87,19,4,B)
        oval(55,49,6,7,K)
        for k in (-3,0,3):
            line([(52,49+k),(58,49+k)],M)
        for j in (-1,1):
            u=(t+6*(j>0))%12
            x,y=48+j*(22+u),56-3*u
            if j>0: heart(x,y)
            else: note(x,y,V)
    else:
        pose(6 if lift>5 else 0,0,0,round(-4*s))
        for j in range(10):
            b=j*pi/5+a
            x,y=48+round((20+lift)*cos(b)),63+round((13+lift)*sin(b))
            w=round(9*cos(b))
            r=round(9*sin(b))
            q,p=round(3*sin(b)),round(3*cos(b))
            poly([(x-q,y+p),(x+q,y-p),(x+w+q,y+r-p),(x+w-q,y+r+p)],(G,M,R,V,B)[j%5])
        book(48,59)
