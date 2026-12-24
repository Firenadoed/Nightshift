"""Faculty field notes, one loop per lesson."""

scenes = [
    ("Snooze study", "Five minutes for science.", 3, "That's your third trial."),
    ("A promise", "Your first windowsill garden.", 0, "…I saved it a sunny spot."),
    ("Debugging", "Your bug has six legs.", 2, "Can it type?"),
    ("Lab escape", "Nobody move. He startles.", 3, "He just lapped me!"),
    ("In focus", "Come see the pond water.", 1, "It's a whole little city!"),
    ("Fieldwork", "Let it land on its own.", 0, "…Do I count as a flower?"),
    ("Double helix", "A spiral staircase for genes.", 2, "Is there a lift?"),
    ("Chalk orbit", "I never drop the chalk.", 4, "Check your other pocket."),
    ("Class pet", "He's taking attendance.", 1, "He slept through my name."),
    ("Fossil record", "Older than the school.", 2, "Even the computers?"),
    ("Night bloom", "She only opens after dark.", 4, "An honorary member, then."),
    ("Balancing diet", "Breakfast is important.", 3, "You're supposed to eat it."),
    ("Last bell", "Go on. I'll lock up.", 4, "I left the key in your mug."),
    ("Ocean lesson", "Jellyfish have no brains.", 0, "…Sounds restful."),
    ("Coffee weather", "Cloudy, with hints of cocoa.", 1, "Is that a forecast or a menu?"),
]

INK, CREAM, GOLD, ROSE = "#272037", "#fff1d2", "#ffbe52", "#ff7889"
LEAF, LIME, SKY, TEAL = "#39a686", "#a4e676", "#90def8", "#4e9bbb"
WAVE = (0, 1, 2, 3, 3, 2, 0, -1, -2, -3, -3, -2)
RISE = (0, 1, 2, 4, 6, 8, 9, 8, 6, 4, 2, 1)


def draw(i, t, d, pose):
    s, h = WAVE[t], RISE[t]
    box, oval, poly, line = d.rectangle, d.ellipse, d.polygon, d.line

    def dot(x, y, r, color):
        oval((x-r, y-r, x+r, y+r), color, INK)

    def shine(x, y, r):
        line((x-r, y, x+r, y), GOLD)
        line((x, y-r, x, y+r), GOLD)
        d.point((x, y), CREAM)

    def leaf(x, y, side, size):
        poly([(x, y), (x+side, y-5), (x+side*size, y-8),
              (x+side*(size-2), y-2), (x+side*3, y+1)], LIME, INK)
        line((x, y, x+side*(size-3), y-5), LEAF)

    def pot(x, y):
        poly([(x-10, y), (x+10, y), (x+7, y+13), (x-7, y+13)], "#cc674e", INK)
        box((x-12, y-2, x+12, y+3), "#ffac71", INK)
        line((x-6, y+5, x-5, y+10), "#ffac71", 2)

    if i == 0:
        pose(7 if t < 3 or t > 9 else 5, -3, h//3, -h)
        x, y = 77+s%2, 62-h//2
        for side in (-1, 1):
            dot(x+side*9, y-10, 5, ROSE)
            line((x+side*5, y+8, x+side*9, y+15), INK, 3)
        dot(x, y, 13, ROSE)
        dot(x, y, 10, CREAM)
        hand = (0, 4, 7, 8, 7, 4, 0, -4, -7, -8, -7, -4)
        line((x-5, y-3, x, y, x+hand[t], y-hand[(t+3)%12]), INK, 2)
        if h > 4:
            line((62, y-13, 58, y-18, 63, y-17, 60, y-23), GOLD, 2)
    elif i == 1:
        x, y = 51+2*h, 70-h
        pose(5 if h < 3 else 0 if h < 7 else 6, h//2, angle=-s)
        line((x, y, x, y-7-h), INK, 3)
        line((x, y, x, y-7-h), LEAF)
        leaf(x, y-5-h, 1, 6+h)
        leaf(x, y-4-h//2, -1, 7+h//2)
        pot(x, y)
        if h >= 6:
            shine(x+14, y-28, h-5)
    elif i == 2:
        x = (69, 75, 80, 81, 76, 65, 49, 33, 21, 26, 42, 58)[t]
        y = (43, 41, 33, 22, 14, 10, 9, 13, 23, 33, 21, 26)[t]
        pose(3 if t < 4 or t > 9 else 5, angle=-s, flip=7 <= t <= 9)
        for side in (-1, 1):
            for j in (-1, 0, 1):
                line((x+side*3, y+j*3, x+side*8, y+j*5+t%2), INK)
            if t%2:
                a = x+side*7
                oval((a-5, y-5, a+5, y+1), SKY, INK)
        dot(x, y-5, 3, INK)
        oval((x-5, y-4, x+5, y+7), LEAF, INK)
        line((x, y-3, x, y+6), INK)
        line((x-3, y-1, x-3, y+2), LIME)
    elif i == 3:
        # A second, smaller bound brings the frog back to the starting hand.
        x = (17, 22, 32, 45, 59, 72, 79, 73, 61, 46, 31, 21)[t]
        y = (79, 58, 32, 17, 26, 54, 79, 70, 65, 63, 65, 71)[t]
        pose(5 if t in (0, 6) else 4 if t > 6 else 6, -s, -h if t > 6 else 0, s)
        for a in (x-6, x+6):
            line((a, y+1, a, y+5+t%3, a+3, y+5+t%3), INK, 3)
            dot(a, y+2, 3, LEAF)
        oval((x-7, y-5, x+7, y+5), LIME, INK)
        for a in (x-4, x+4):
            dot(a, y-5, 3, LIME)
            d.point((a, y-5), INK)
        line((x-3, y, x+3, y), INK)
    elif i == 4:
        pose(0 if h < 4 else 5, h-6, h//3, -2*h)
        d.arc((58, 48, 85, 85), 270, 90, INK, 7)
        d.arc((58, 48, 85, 85), 270, 90, TEAL, 4)
        box((54, 84, 86, 89), TEAL, INK)
        box((54, 69, 78, 72), INK)
        box((56+s, 66, 69+s, 68), SKY, INK)
        y = 40+h
        poly([(51, y), (58, y-4), (71, y+10), (63, y+16)], CREAM, INK)
        line((50, y+1, 59, y-5), INK, 4)
        dot(76, 57, 6, TEAL)
        line((76, 57, 76+s, 53), CREAM, 2)
        if h > 5:
            shine(61+s, 64, h-5)
    elif i == 5:
        pose(6 if h < 6 else 3, s, angle=-s)
        x = (24, 20, 22, 30, 44, 59, 70, 74, 68, 55, 40, 29)[t]
        y = (45, 39, 26, 17, 13, 18, 33, 24, 13, 10, 14, 28)[t]
        w = (10, 6, 2, 7)[t%4]
        for side in (-1, 1):
            a = x+side*w
            oval((min(x, a), y-8, max(x, a), y+1), GOLD, INK)
            oval((min(x, a), y, max(x, a), y+6), ROSE, INK)
            if w > 4:
                dot(x+side*(w-3), y-4, 1, CREAM)
        line((x, y-4, x, y+4), INK, 2)
    elif i == 6:
        pose(3 if s >= 0 else 6, -7, angle=s)
        strands = [[], []]
        for j in range(17):
            a, y = WAVE[(j+t)%12]*3, 16+4*j
            line((75-a, y, 75+a, y), CREAM, 2)
            for k, x in enumerate((75-a, 75+a)):
                strands[k].append((x, y))
        for points, color in zip(strands, (ROSE, SKY)):
            line(points, INK, 5)
            line(points, color, 3)
            for x, y in points[::4]:
                dot(x, y, 2, color)
    elif i == 7:
        pose(3 if h < 4 else 0, angle=s)
        x, y = 67+3*s, 41-3*h
        a, b = WAVE[(t*2)%12]*2, WAVE[(t*2+3)%12]*2
        line((x-a, y-b, x+a, y+b), INK, 6)
        line((x-a, y-b, x+a, y+b), CREAM, 3)
        for j in range(1, 4):
            k = (t-j)%12
            dot(67+3*WAVE[k]-j, 41-3*RISE[k]+2*j, 1, CREAM)
    elif i == 8:
        pose(5 if h > 3 else 0, angle=s)
        y = 68+h//3
        line((56, y, 68, y-1, 73+s, y-9, 71+2*s, y-16), INK, 6)
        line((56, y, 68, y-1, 73+s, y-9, 71+2*s, y-16), GOLD, 4)
        oval((34, y-8, 65, y+6), GOLD, INK)
        poly([(29, y-2), (29, y-15), (35, y-10), (42, y-10),
              (48, y-15), (48, y-2), (42, y+3), (34, y+3)], GOLD, INK)
        for a in (34, 43):
            line((a-1, y-5, a+1, y-5), INK)
            if t in (0, 1):
                line((a, y-6, a, y-3), INK)
        d.point((38, y-2), INK)
        for a in (52, 56, 60):
            line((a, y-6, a-1, y-2), "#ae573c", 2)
    elif i == 9:
        pose(5 if h < 4 else 1, -4, angle=2*s)
        poly([(53, 80), (58, 63), (73, 56), (85, 62), (91, 81),
              (84, 89), (61, 89)], "#b99077", INK)
        spiral = [(62, 84), (80, 84), (85, 75), (82, 66), (72, 62),
                  (63, 67), (61, 75), (68, 80), (77, 78), (78, 71), (71, 69), (68, 73)]
        line(spiral, INK, 5)
        line(spiral, CREAM, 3)
        x, y = 62+2*h, 72+s
        line((x-23, y-10, x, y), INK, 6)
        line((x-23, y-10, x, y), "#c47749", 4)
        poly([(x-5, y+2), (x-2, y-6), (x+9, y-4), (x+5, y+7)], GOLD, INK)
        for j in range(3):
            d.point((x+10+j, y-2*j-t%3), CREAM)
    elif i == 10:
        pose(7 if h < 5 else 3, -6, angle=s)
        line((74, 76, 74, 37), INK, 4)
        line((74, 76, 74, 37), LEAF, 2)
        leaf(74, 65, 1, 13)
        leaf(74, 57, -1, 11)
        pot(74, 76)
        for j in range(0, 12, 2):
            x, y = 74+WAVE[j]*h//3, 37+WAVE[(j+3)%12]*h//3
            dot(x, y, 5, ROSE if j%4 else "#ffb8cf")
        dot(74, 37, 1+h//2, GOLD)
        if h > 5:
            shine(86, 20, h-5)
    elif i == 11:
        pose(6 if h < 6 else 4, 2*s, -h, 2*s)
        x, y = 48+s, 19-h
        line((x, y, x+2, y-9), INK, 2)
        oval((x-8, y-5, x+1, y+6), ROSE, INK)
        oval((x-1, y-5, x+8, y+6), ROSE, INK)
        line((x-2, y-3, x-2, y+4), ROSE, 3)
        line((x-5, y-2, x-5, y), CREAM, 2)
        oval((x+2, y-8, x+9, y-5), LIME, INK)
    elif i == 12:
        pose(3, angle=-s*2)
        x, y = 66+2*s, 41+abs(s)
        line((x, y, x+s, y+8), INK, 4)
        dot(x+4*s, y+20, 3, GOLD)
        poly([(x-4, y+5), (x+5, y+5), (x+8+s, y+14), (x+11+s, y+18),
              (x-10+s, y+18), (x-7+s, y+14)], GOLD, INK)
        line((x-3, y+8, x-4+s, y+14), CREAM, 2)
        if abs(s) >= 2:
            a = x+14 if s > 0 else x-14
            line((a, y+5, a+s, y+2), GOLD, 2)
            line((a, y+11, a+s, y+12), GOLD, 2)
    elif i == 13:
        pose(6 if s > 0 else 0, -8, angle=s)
        x, y = 74+s, 51-3*h
        for j in range(-2, 3):
            points = [(x+4*j+WAVE[(t+k+j)%12], y+3*k) for k in range(8)]
            line(points, INK, 3)
            line(points, SKY if j%2 else ROSE)
        w = 12+s
        d.pieslice((x-w, y-14, x+w, y+12), 180, 360, SKY, INK)
        oval((x-w, y-3, x+w, y+3), "#b5a2ed", INK)
        line((x-5, y-9, x-2, y-11), CREAM, 2)
        for j in range(3):
            dot(59-j*4, 80-(5*t+20*j)%60, 2, SKY)
    else:
        pose(7, s, angle=-s)
        x, y = 68+s, 21-h
        for j in range(3):
            k = (t+4*j)%12
            a, b = x-7+j*6, y+6+2*k
            line((a, b, a-1, b+3), "#ab6c52", 2)
        for a, b, r in ((-9, 0, 6), (0, -3, 8), (10, 0, 6)):
            dot(x+a, y+b, r, CREAM)
        box((x-10, y-4, x+10, y+4), CREAM)
        line((x-10, y+5, x+10, y+5), INK)
