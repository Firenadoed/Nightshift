"""Arisu Terui's twelve-tick treasurer routines."""

scenes = [
    ("Air fare", "Tan, why does stationery fly?", 2, "Express delivery?"),
    ("Lunch fund", "I tucked lunch in your bag.", 0, "…Two sets of chopsticks?"),
    ("Paper trail", "The receipt, Tan. All of it.", 2, "I'll get the other end."),
    ("Coin toss", "Heads, you do the dishes.", 2, "Both sides have heads!"),
    ("Rainy day", "I saved for a rainy day.", 1, "You even budgeted for wind."),
    ("Seal of approval", "Your book order's approved.", 1, "Even the sequels?"),
    ("Piggy bank", "Every little bit helps.", 0, "…He looks full."),
    ("Balancing act", "Books or sports equipment?", 3, "The team can lift books."),
    ("Emergency kit", "Hold still. You scraped it.", 3, "It's my lucky knee!"),
    ("Sale snip", "Half off the printing bill.", 2, "Which half of my face?"),
    ("Tea break", "Your tea's getting cold.", 1, "Just one more chapter."),
    ("Loose change", "Something jingles in here.", 2, "My backup tambourine!"),
    ("Price check", "One zero too many, Tan.", 2, "Great eye. Terrible news."),
    ("Gift wrap", "We all chipped in, Miss.", 5, "Oh. Keep the change, too."),
    ("Closing time", "The books are closed.", 3, "Now close your eyes, too."),
]

INK, PAPER, GOLD, RED = "#272037", "#fff5d8", "#ffc34e", "#ec5362"
MINT, BLUE, PINK = "#60d3ac", "#83c6ef", "#ff96ad"
SWAY = (0, 1, 2, 3, 2, 1, 0, -1, -2, -3, -2, -1)
LIFT = (0, 0, 1, 3, 5, 7, 8, 7, 5, 3, 1, 0)


def draw(i, t, d, pose):
    s, h = SWAY[t], LIFT[t]
    box, oval, poly, line = d.rectangle, d.ellipse, d.polygon, d.line

    def glint(x, y, r, color=GOLD):
        line((x-r, y, x+r, y), color)
        line((x, y-r, x, y+r), color)
        d.point((x, y), PAPER)

    def coin(x, y, w=5):
        oval((x-w, y-5, x+w, y+5), GOLD, INK)
        if w >= 3:
            oval((x-w+2, y-3, x+w-2, y+3), outline="#c97438")
        line((x, y-2, x, y+1), PAPER)

    def page(x, y, w, height):
        box((x, y, x+w, y+height), PAPER, INK)
        for j in range(4, height-2, 4):
            line((x+3, y+j, x+w-3-j%3, y+j), "#90798a")

    if i == 0:
        x, y = 48+9*s, 15-h
        pose(7 if t < 4 or t > 8 else 3, angle=-s)
        for a in (x-9, x+9):
            line((a, y, a, y+5), INK, 2)
            r = (6, 2, 5)[t%3]
            line((a-r, y, a+r, y), INK, 2)
        box((x-11, y+3, x+11, y+6), MINT, INK)
        box((x-5, y+4, x+5, y+11), BLUE, INK)
        oval((x-2, y+5, x+2, y+9), RED if t%2 else PAPER, INK)
    elif i == 1:
        x, y = 48+3*h, 64-h
        pose((0, 0, 1, 1, 6, 6, 6, 6, 6, 2, 2, 0)[t], h, angle=-h//2)
        box((x-14, y-6, x+14, y+7), RED, INK)
        box((x-12, y-4, x+2, y+3), PAPER, INK)
        oval((x-7, y-3, x-3, y+1), RED)
        for j, c in enumerate((MINT, GOLD, MINT)):
            oval((x+3+j%2*4, y-5+j*2, x+8+j%2*4, y+j*2), c, INK)
        if h >= 5:
            glint(x+10, y-13, h-4)
    elif i == 2:
        pose(7 if h < 3 else 6, -h, angle=s)
        x = 62+h
        page(x, 50, 14, 8+4*h)
        line((x+3, 54+4*h, x+11, 54+4*h), RED, 2)
        if h >= 5:
            box((x-4, 49+4*h, x+16, 56+4*h), PAPER, INK)
            oval((x+12, 49+4*h, x+18, 56+4*h), "#dec9b5", INK)
    elif i == 3:
        y = (65, 58, 42, 29, 19, 13, 11, 13, 19, 29, 42, 58)[t]
        pose(0 if t == 0 else 3 if y >= 29 else 6, angle=-s)
        coin(66+2*s, y, (5, 3, 1, 3)[t%4])
        if y < 20:
            glint(78, y-2, 5-abs(t-6))
    elif i == 4:
        x = 48+s*2
        for j in range(9):
            a, b = 8+10*j, (7*t+13*j)%84
            if b < 15 or abs(a-48) > 27:
                line((a, b, a-2, b+5), BLUE, 2)
        line((63+s, 22, 63+s, 67), INK, 3)
        pose(1 if s > 0 else 2 if s < 0 else 0, s, angle=-s)
        poly([(x-35, 26), (x-27, 15), (x-12, 9), (x, 7), (x+16, 10),
              (x+29, 17), (x+35, 26), (x+17, 23), (x, 26), (x-17, 23)], RED, INK)
        poly([(x-17, 23), (x, 7), (x+17, 23), (x, 26)], PINK, INK)
        line((x, 4, x, 7), INK, 2)
    elif i == 5:
        drop = (0, 1, 4, 10, 19, 24, 24, 20, 12, 6, 2, 0)[t]
        pose(3 if drop < 10 else 5 if drop >= 20 else 0, 2, angle=-drop//5)
        page(59, 70, 26, 20)
        if 5 <= t <= 10:
            oval((65, 73, 79, 86), PAPER, RED, 2)
            line((68, 79, 71, 82, 76, 76), RED, 2)
        y = 47+drop
        oval((67, y-11, 77, y), RED, INK)
        box((63, y-2, 81, y+4), "#ad6249", INK)
        if drop == 24:
            glint(87, 68, 3)
    elif i == 6:
        pose(3 if t < 7 else 5 if t < 10 else 0, -3, angle=-h//2)
        y = 75-(0, 0, 0, 0, 0, 0, 1, 4, 5, 2, 0, 0)[t]
        if t < 7:
            coin(67+t, 38+t*t//2)
        for x in (65, 78):
            box((x, y+7, x+4, y+13), PINK, INK)
        oval((59, y-12, 87, y+10), PINK, INK)
        poly([(79, y-7), (85, y-15), (86, y-3)], PINK, INK)
        box((84, y-2, 91, y+4), "#ee708a", INK)
        line((68, y-10, 77, y-10), INK, 2)
        d.point((81, y-3), INK)
        line((59, y, 55, y-4, 57, y-6, 59, y-5), INK)
    elif i == 7:
        pose(6, angle=-2*s)
        line((17, 52-2*s, 77, 52+2*s), INK, 3)
        for x, y in ((17, 52-2*s), (77, 52+2*s)):
            line((x-11, y+19, x, y, x+11, y+19), INK)
            if x == 17:
                for j, c in enumerate((RED, MINT)):
                    box((x-8, y+14-j*5, x+8, y+19-j*5), c, INK)
                    line((x-5, y+16-j*5, x+6, y+16-j*5), PAPER)
            else:
                oval((x-7, y+5, x+7, y+19), "#ff9951", INK)
                line((x, y+6, x, y+18), INK)
                line((x-6, y+12, x+6, y+12), INK)
            poly([(x-12, y+19), (x+12, y+19), (x+7, y+23), (x-7, y+23)], GOLD, INK)
    elif i == 8:
        pose(5 if h < 3 else 1 if h < 6 else 6, -h, h//3, -s)
        box((10, 72, 34, 89), PAPER, INK)
        box((16, 67, 28, 72), MINT, INK)
        line((22, 75, 22, 86), RED, 4)
        line((16, 80, 27, 80), RED, 4)
        x, y = 50+3*h, 70-2*h
        d.rounded_rectangle((x-11, y-4, x+11, y+4), 4, "#ffc598", INK)
        box((x-4, y-3, x+4, y+3), PAPER, "#ab655a")
        for a in (x-8, x+8):
            line((a, y-1, a, y+1), "#ab655a")
    elif i == 9:
        pose(0 if h < 2 else 6, -h, angle=s)
        page(55, 54, 34, 20)
        for a in range(57, 88, 4):
            d.point((a, 64), RED)
        x, gap = 48+4*h, 2+abs(s)*2
        for sign in (-1, 1):
            y = 64+sign*gap
            oval((x-11, y-4, x-3, y+4), RED, INK)
            oval((x-9, y-2, x-5, y+2), PAPER, INK)
            poly([(x-4, y), (x+13, 64-sign*gap), (x+2, 65)], "#b6d6e3", INK)
        box((x-1, 63, x+1, 65), GOLD, INK)
    elif i == 10:
        x, y = 48+2*s, 64-h
        pose(1 if s > 0 else 2 if s < 0 else 0, 2*s, -h//3, s)
        box((x-19, y, x+19, y+4), "#a46554", INK)
        for a in (x-10, x+8):
            oval((a+3, y-9, a+9, y-3), PAPER, INK)
            box((a-5, y-10, a+5, y), MINT, INK)
            oval((a-5, y-12, a+5, y-8), "#ac623d", INK)
            line((a, y-14, a+s, y-18, a, y-22), PAPER, 2)
    elif i == 11:
        pose(4 if h >= 3 else 5, s, -h, -2*s)
        x, y = 68+s, 55-2*h
        poly([(x-9, y), (x-5, y-13), (x+6, y-13), (x+10, y)], "#b3628b", INK)
        box((x-10, y-3, x+11, y+1), GOLD, INK)
        for j in range(3):
            k = (t+4*j)%12
            if 1 <= k <= 10:
                coin(x+10*(j-1), y+3+k*4, 2+k%3)
    elif i == 12:
        pose(7 if h < 3 else 3, -5, angle=-s)
        x, y = 72+s, 39+h
        poly([(x-10, y), (x, y-9), (x+11, y), (x+11, y+21), (x-10, y+21)], GOLD, INK)
        oval((x-2, y-4, x+2, y), INK)
        for a in (x-7, x-1, x+5):
            oval((a, y+6, a+4, y+15), PAPER, INK)
        line((x+3, y+17, x+3+h, y+17-2*h), RED, 2)
    elif i == 13:
        pose(6 if h > 3 else 0, dy=-h//3, angle=s)
        box((32, 65, 64, 86), MINT, INK)
        box((45, 65, 51, 86), RED, INK)
        y = 65-2*h
        for a in (42, 54):
            oval((a-6, y-10, a+6, y-2), RED, INK)
            oval((a-3, y-8, a+3, y-5), PINK)
        box((29, y-4, 67, y+2), MINT, INK)
        box((44, y-5, 52, y+2), RED, INK)
        if h > 3:
            for a in (23, 73):
                glint(a, y+3, h-3)
    else:
        pose(5 if h >= 5 else 0, angle=s)
        page(47, 59, 20, 23)
        w = 20-5*h
        if w > 0:
            page(47-w, 59, w, 23)
        else:
            box((47, 59, 47-w, 82), "#337973", INK)
            if w < -8:
                box((50, 63, 44-w, 69), GOLD, INK)
        line((47, 58, 47, 83), INK, 2)
        if h >= 7:
            glint(73, 57, h-4)
