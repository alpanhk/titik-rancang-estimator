"""Generate offline axonometric illustration from projected beams, slabs and grids."""
from pathlib import Path
svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 226" stroke="#c8d7de" fill="none" stroke-width=".55" stroke-linejoin="round">']
def at(x,y,z):
    return f'{185+x*30-y*19:.2f},{104+x*4.9+y*9.1-z*25:.2f}'
def poly(pts,fill,stroke='#c8d7de',width=.5):
    svg.append(f'<polygon points="{" ".join(at(*pt) for pt in pts)}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"/>')
def line(a,b,opacity=.68,width=.45,color='#cbd7dc'):
    svg.append(f'<path d="M{at(*a)}L{at(*b)}" opacity="{opacity}" stroke="{color}" stroke-width="{width}"/>')
def slab(x,y,z,w,h,t,face='#24313a',front='#354653',edge='#bac5cb'):
    a,b=x+w,y+h
    poly([(x,b,z),(a,b,z),(a,b,z-t),(x,b,z-t)],front,edge)
    poly([(a,y,z),(a,b,z),(a,b,z-t),(a,y,z-t)],'#1b2c36',edge)
    poly([(x,y,z),(a,y,z),(a,b,z),(x,b,z)],face,edge)
svg.append('<g stroke-dasharray="1.5 3">')
for x in range(-5,15):
    line((x,-5,0),(x,11,0),.42)
for y in range(-6,13):
    line((-5,y,0),(15,y,0),.42)
for x in [0,4,8]:
    for y in [0,3,6]:
        line((x,y,-2),(x,y,5),.45)
svg.append('</g>')
for i in range(9):
    for j in range(7):
        slab(i-.22,j-.23,.04,.44,.46,.15)
        slab(i-.1,j-.1,.24,.2,.2,.2)
for k in range(4):
    z=k+.28
    slab(-.23,-.25,z,8.46,6.5,.105,edge='#9dabb1')
    for i in range(9):
        line((i,-.22,z+.01),(i,6.23,z+.01),.8)
    for j in range(7):line((-.22,j,z+.01),(8.22,j,z+.01),.8)
    if k==3:
        for i in range(17):line((i/2,0,z+.025),(i/2,6,z+.025),.7)
        for j in range(13):line((0,j/2,z+.025),(8,j/2,z+.025),.7)
        for i in range(9):slab(i-.035,0,z+.08,.07,6,.07)
        for j in [0,3,6]:slab(0,j-.06,z+.11,8,.12,.1)
        slab(2,1,z+.42,2,1.7,.34)
        for i in range(12):line((2+i/6,1,z+.43),(2+i/6,2.7,z+.43))
        break
    for j in range(7):
        for i in range(9):
            if i%2==0 or j in (0,3,6):
                slab(i-.055,j-.055,z+.89,.11,.11,.89,front='#48555b')
    for i in range(49):
        x=i/6
        line((x,6.04,z+.08),(x,6.04,z+.83),.86,.38)
    for j in range(31):
        y=j/5
        line((8.04,y,z+.08),(8.04,y,z+.83),.82,.38)
    for off in [.08,.23,.8,.86]:
        line((0,6.04,z+off),(8.04,6.04,z+off))
        line((8.04,0,z+off),(8.04,6.04,z+off))
    for off in [0,.04]:
        line((-.23,6.26,z+off),(8.24,6.26,z+off),.97,.7,'#e6a368')
        line((8.24,-.25,z+off),(8.24,6.26,z+off),.97,.7,'#e6a368')
svg.append('</svg>')
out=Path(__file__).parent/'public/images/struktur-gedung.svg'
out.parent.mkdir(exist_ok=True,parents=True)
out.write_text('\n'.join(svg))
