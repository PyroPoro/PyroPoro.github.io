# Draws the tome: hand-wobbled ink outlines, flat fills, cel-shaded bands.
import math,random,re,sys
OUT=sys.argv[1]+'/assets/img/'
INK='#2b1245'
def noise(seed):
    r=random.Random(seed);ph=[(r.uniform(.002,.013),r.uniform(0,6.28),r.uniform(.3,1)) for _ in range(6)]
    n=sum(a for *_,a in ph)
    return lambda t:sum(a*math.sin(t*f*6.28+p) for f,p,a in ph)/n
def wob(pts,amp,seed,step=26,close=False):
    """Resample a polyline and push each point about, returned as a smooth path."""
    nx,ny=noise(seed),noise(seed+99);out=[];t=0
    P=pts+[pts[0]] if close else pts
    for (x0,y0),(x1,y1) in zip(P,P[1:]):
        L=math.hypot(x1-x0,y1-y0);k=max(1,int(L/step))
        for i in range(k):
            u=i/k;out.append((x0+(x1-x0)*u+amp*nx(t+u*L),y0+(y1-y0)*u+amp*ny(t+u*L)))
        t+=L
    if not close: out.append((P[-1][0]+amp*nx(t),P[-1][1]+amp*ny(t)))
    return smooth(out,close)
def smooth(p,close=False):
    n=len(p);g=(lambda i:p[i%n]) if close else (lambda i:p[max(0,min(n-1,i))])
    d=f'M{p[0][0]:.1f} {p[0][1]:.1f}'
    for i in range(n if close else n-1):
        a,b,c,e=g(i-1),g(i),g(i+1),g(i+2)
        d+=f'C{b[0]+(c[0]-a[0])/6:.1f} {b[1]+(c[1]-a[1])/6:.1f} {c[0]-(e[0]-b[0])/6:.1f} {c[1]-(e[1]-b[1])/6:.1f} {c[0]:.1f} {c[1]:.1f}'
    return d+('Z' if close else '')
def circ(cx,cy,r,amp,seed,n=40):
    f=noise(seed);return smooth([(cx+(r+amp*f(i*30))*math.cos(i/n*6.283),cy+(r+amp*f(i*30+7))*math.sin(i/n*6.283)) for i in range(n)],True)
def star(cx,cy,r,k=.36,n=4,rot=0):
    return 'M'+'L'.join(f'{cx+(r if i%2==0 else r*k)*math.sin(rot+i*math.pi/n):.1f} {cy-(r if i%2==0 else r*k)*math.cos(rot+i*math.pi/n):.1f}' for i in range(2*n))+'Z'
def moon(cx,cy,r,flip=1):
    # crescent; flip=1 opens to the right
    a=.75;px,py=r*math.cos(a)*flip,r*math.sin(a);o,n=(0,1) if flip>0 else (1,0)
    return f'M{cx+px:.1f} {cy-py:.1f}A{r} {r} 0 1 {o} {cx+px:.1f} {cy+py:.1f}A{r*.74:.1f} {r*.74:.1f} 0 1 {n} {cx+px:.1f} {cy-py:.1f}Z'
def save(n,vb,body,extra='preserveAspectRatio="none"'):
    s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" {extra}>{body}</svg>';open(OUT+n,'w').write(s);print(n,len(s))

W,H=1000,1220
def page(name,side,seed):
    r=random.Random(seed);b=''
    X=(lambda x:x) if side=='l' else (lambda x:W-x)          # x=0 outer edge, x=W spine
    m=8
    # outer edge has a few torn nicks
    edge=[(X(m),m)]
    for y in sorted(r.sample(range(150,1050,90),4)): edge+=[(X(m),y-16),(X(m+r.randint(10,22)),y),(X(m),y+13)]
    edge+=[(X(m),H-m)]
    outline=wob([(X(W),m+4)]+edge+[(X(W),H-m-4)],7,seed)+'Z'
    b+=f'<defs><clipPath id="c"><path d="{outline}"/></clipPath></defs><path d="{outline}" fill="#f8e3ad"/><g clip-path="url(#c)">'
    # dry brush strokes, lighter and darker
    for i in range(26):
        x=r.uniform(-60,820);y=r.uniform(30,H-30);L=r.uniform(160,460);t=r.uniform(5,20);col=r.choice(['#fdf0c9','#fdf0c9','#f3d796'])
        top=wob([(x,y),(x+L,y+r.uniform(-14,14))],5,seed+i);
        b+=f'<path d="{top}" stroke="{col}" stroke-width="{t:.0f}" stroke-linecap="round" fill="none" opacity=".75"/>'
    # aged rim, two flat steps
    for w,col,sd in((74,'#f0cd86',1),(34,'#dda95b',2)):
        inner=[];f=noise(seed+sd*31)
        def bump(t): return w*(.62+.5*abs(f(t*1.6)))
        pts=[(X(bump(y)),y) for y in range(0,H+1,34)]
        b+=f'<path d="M{X(-20)} -20L{X(-20)} {H+20}'+'L'+smooth(pts[::-1])[1:]+f'Z" fill="{col}"/>'
        for yb,s in((0,1),(H,-1)):
            pts=[(x,yb+s*bump(x+2000)*.62) for x in range(-10,W+40,34)]
            b+=f'<path d="M-20 {yb-s*20}L'+smooth(pts)[1:]+f'L{W+30} {yb-s*20}Z" fill="{col}"/>'
    # cel shading into the spine
    for w,col,sd in((112,'#f0cd8a',5),(62,'#e0ae64',6),(24,'#b9783f',7)):
        pts=[(X(W-w-9*noise(seed+sd)(y*1.5)),y) for y in range(-20,H+41,60)]
        b+=f'<path d="M{X(W+10)} -20L'+smooth(pts)[1:]+f'L{X(W+10)} {H+20}Z" fill="{col}"/>'
    # stains and speckles
    for i in range(34):
        b+=f'<circle cx="{X(r.choice([r.uniform(14,56),r.uniform(896,985)])):.0f}" cy="{r.uniform(20,H-20):.0f}" r="{r.uniform(1.5,4.5):.1f}" fill="#dcaa61"/>'
    b+='</g>'
    # hatch ticks by the edges, like inked game art
    for i in range(9):
        y=r.uniform(80,H-120);
        for k in range(r.randint(3,5)): b+=f'<path d="M{X(16):.0f} {y+k*11:.0f}L{X(34+r.uniform(0,22)):.0f} {y+k*11-5:.0f}" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>'
    # ink frame with star and moon corners
    a,c=64,W-118;t,bt=64,H-64
    for (p,q,s) in(((a+62,t),(c-46,t),1),((a+62,bt),(c-46,bt),2),((a,t+62),(a,bt-62),3),((c,t+46),(c,bt-46),4)):
        b+=f'<path d="{wob([(X(p[0]),p[1]),(X(q[0]),q[1])],3.5,seed+s*13)}" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
        o=11
        p2=(p[0]+(o if s==3 else -o if s==4 else 14),p[1]+(o if s==1 else -o if s==2 else 14));q2=(q[0]+(o if s==3 else -o if s==4 else -14),q[1]+(o if s==1 else -o if s==2 else -14))
        b+=f'<path d="{wob([(X(p2[0]),p2[1]),(X(q2[0]),q2[1])],3,seed+s*17)}" fill="none" stroke="#c07a1a" stroke-width="2.500" stroke-linecap="round"/>'
    for cy,s in((t,1),(bt,-1)):
        x0=X(a);d=1 if side=='l' else -1
        # outer corners: moon in a curl
        b+=f'<path d="{moon(x0+d*12,cy+s*12,25,d)}" fill="#ffbe1a" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
        for (sx,sy) in((1,0),(0,1)):
            u=[(x0+d*(sx*(62-6*i*.0)+0),cy+s*(sy*62))]
            cur=[]
            for i in range(16):
                an=i/15*4.6;rr=15*(1-i/19)
                px=62+ -rr*math.sin(an);py=15-rr*math.cos(an)
                cur.append((x0+d*(px if sx else py),cy+s*(py if sx else px)))
            b+=f'<path d="{smooth(cur)}" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
        b+=f'<path d="{star(X(c-4),cy+s*4,26)}" fill="#ffbe1a" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
    # moon phases mid-margin on the outer edge
    b+=f'<path d="{outline}" fill="none" stroke="{INK}" stroke-width="7" stroke-linejoin="round"/>'
    save(name,f'0 0 {W} {H}',b)
page('page-left.svg','l',11);page('page-right.svg','r',47)

# Stack of pages under the open spread
b=''
for i,o in enumerate((0,11,22,33)):
    b+=f'<path d="{wob([(o,o*.35+2),(2000-o,o*.35+2),(2000-o,1240-(33-o)*.0-o),(o,1240-o)],5,60+i,close=True)}" fill="{["#c98f4b","#eac27a","#d3a05a","#f3d694"][i]}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'
save('stack.svg','-6 -6 2012 1254',b)

# Leather: a flat painted tile that repeats
T=360;r=random.Random(5);b=f'<rect width="{T}" height="{T}" fill="#125a63"/>'
def tile(d): return ''.join(f'<use href="#x" x="{x}" y="{y}"/>' for x in(0,) for y in(0,))
for i in range(30):
    x,y=r.uniform(30,T-30),r.uniform(30,T-30);R0=r.uniform(8,26);b+=f'<path d="{circ(x,y,R0,5,i,14)}" fill="{r.choice(["#10535c","#14606a"])}"/>'
for i in range(22):
    x,y=r.uniform(12,T-34),r.uniform(12,T-14);b+=f'<path d="M{x:.0f} {y:.0f}q8 {r.uniform(-7,7):.0f} 18 {r.uniform(-4,4):.0f}" stroke="#0a3a44" stroke-width="3" stroke-linecap="round" fill="none"/>'
save('leather.svg',f'0 0 {T} {T}',b,f'width="{T}" height="{T}"')

# Magic circle
r=random.Random(3);b=f'<g fill="none" stroke="{INK}" stroke-linecap="round" stroke-linejoin="round">'
b+=f'<path d="{circ(300,300,286,3,1)}" stroke-width="6"/><path d="{circ(300,300,244,3,2)}" stroke-width="4"/><path d="{circ(300,300,128,3,3)}" stroke-width="4"/><path d="{circ(300,300,112,2,4)}" stroke-width="3"/>'
for k in(0,1):
    p=[(300+242*math.sin(a+k*math.pi/4),300-242*math.cos(a+k*math.pi/4)) for a in(math.pi/4+i*math.pi/2 for i in range(4))]
    b+=f'<path d="{wob(p,2.5,8+k,close=True)}" stroke-width="4"/>'
R=['M-7-11V11M-7-9 7-2-7 4','M0-12V12M0-4 8-11M0 3-8-5','M-7-11 7 11M7-11-7 11','M-7 11V-11L7 11V-11','M0-12-8 0 0 12 8 0Z','M-6-11V11M-6-11 7-4M-6-2 7 5','M-8 10 0-11 8 10M-4 2H4','M0-12V12M-8-5 0-12 8-5','M6-11-6-3 6 4-6 11']
for i in range(28):
    a=i/28*360
    if min(abs((a-q+180)%360-180) for q in(0,90,180,270))<17: continue
    b+=f'<path transform="rotate({a:.1f} 300 300) translate(300 35)" d="{R[i%9]}" stroke-width="4"/>'
b+='</g>'
save('circle.svg','0 0 600 600',b,'')

# Spot illustrations
S=f'stroke="{INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"'
def fix(b): return re.sub(r'stroke-width="7"( stroke-linejoin="round" stroke-linecap="round") stroke-width="(\d+)"',r'stroke-width="\2"\1',b)
def sparkle(x,y,s,c='#ffbe1a'): return f'<path d="{star(x,y,s)}" fill="{c}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'
# anvil with a glowing blade and hammer
b=f'''<path d="M150 330H430L404 372H180Z" fill="#5b3a7a" {S}/><path d="M212 262H362C350 296 366 312 392 332H186C212 312 226 296 212 262Z" fill="#6f4a92" {S}/><path d="M70 188C120 192 150 188 172 186H440V218C420 246 380 262 340 266H236C170 262 104 236 70 188Z" fill="#8c63b3" {S}/><path d="M178 196H430" stroke="#c9a5ea" stroke-width="8" stroke-linecap="round"/>
<path d="M150 158 470 146 540 160 470 178 150 180Z" fill="#ff6a13" {S}/><path d="M176 169 500 161" stroke="#ffd34d" stroke-width="8" stroke-linecap="round"/><path d="M84 158H150V180H84Z" fill="#2f8f8a" {S}/><path d="M150 138V198" {S} stroke-width="16"/>
<g transform="rotate(30 330 116)"><path d="M320 96H338V-52H320Z" fill="#b5702c" {S}/><path d="M276 88H382V144H276Z" fill="#9aa3c7" {S}/><path d="M288 102H368" stroke="#dfe4f7" stroke-width="8" stroke-linecap="round"/></g>
<path d="M236 128 214 96M268 118 262 74M400 124 432 92M432 134 472 116" stroke="#ff9d1f" stroke-width="8" stroke-linecap="round"/>'''+sparkle(190,66,20)+sparkle(500,92,24)+sparkle(238,40,12,'#ff6a13')
save('anvil.svg','50 -50 510 430',fix(b),'')
# potions, candle, mushroom shelf
b=f'''<path d="M40 330H620V362H40Z" fill="#b5702c" {S}/><path d="M60 344H380M420 348H590" stroke="#e0a052" stroke-width="6" stroke-linecap="round"/>
<path d="M112 130H164V196C206 214 222 246 218 278C214 312 190 328 138 328S62 312 58 278C54 246 70 214 112 196Z" fill="#fff1c4" {S}/><path d="M64 262C96 246 122 276 152 262S196 252 214 262C222 306 196 324 138 324S56 306 64 262Z" fill="#a11be0"/><path d="M104 106H172V136H104Z" fill="#b5702c" {S}/><circle cx="112" cy="292" r="9" fill="#e59bff"/><circle cx="156" cy="284" r="6" fill="#e59bff"/><path d="M84 238C90 222 102 214 112 210" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none"/>
<path d="M290 160H330V214L378 314C382 324 376 328 366 328H254C244 328 238 324 242 314L290 214Z" fill="#fff1c4" {S}/><path d="M268 270C292 260 312 280 352 266L372 312C376 322 372 324 364 324H256C248 324 244 322 248 312Z" fill="#12a594"/><path d="M280 138H340V164H280Z" fill="#b5702c" {S}/><circle cx="300" cy="300" r="8" fill="#9df5e2"/><circle cx="326" cy="288" r="5" fill="#9df5e2"/>
<path d="M430 210H492V328H430Z" fill="#fff1c4" {S}/><path d="M430 210C430 240 446 236 448 252C450 270 462 262 462 246C462 234 480 240 492 226V210Z" fill="#ffe08a" {S} stroke-width="5"/><path d="M461 208V190" {S}/><path d="M461 118C492 152 488 188 461 190C434 188 430 152 461 118Z" fill="#ff8a1f" {S}/><path d="M461 154C474 168 472 184 461 184C450 184 448 168 461 154Z" fill="#ffe14d"/>
<path d="M552 268H582C580 296 586 312 594 328H542C550 312 556 296 552 268Z" fill="#fff1c4" {S}/><path d="M514 272C514 222 546 204 568 204S622 222 622 272C592 284 544 284 514 272Z" fill="#d6322c" {S}/><circle cx="548" cy="244" r="10" fill="#fff1c4"/><circle cx="584" cy="232" r="8" fill="#fff1c4"/><circle cx="596" cy="260" r="7" fill="#fff1c4"/>'''+sparkle(232,96,20)+sparkle(392,120,14,'#e59bff')+sparkle(548,150,18)
save('potions.svg','28 80 608 296',fix(b),'')
# cookie on the run
b=f'''<path d="{circ(200,180,122,5,21)}" fill="#e8a64d" {S}/><path d="M112 236C150 300 262 296 300 226C292 276 244 300 196 298C156 296 126 272 112 236Z" fill="#c47c2c"/>'''+''.join(f'<path d="{circ(x,y,q,3,i,12)}" fill="#5e2d1c" stroke="{INK}" stroke-width="5"/>' for i,(x,y,q) in enumerate([(140,120,15),(250,96,13),(276,200,16),(188,250,14),(120,206,10),(212,70,8)]))+f'''<path d="M160 166V184M220 160V178" {S} stroke-width="12"/><path d="M168 210C184 226 208 222 220 206" fill="none" {S}/><path d="M20 130H60M8 180H56M24 232H64" {S}/>'''+sparkle(346,84,18)
save('cookie.svg','0 40 380 270',fix(b),'')
# staff painting a glyph
b=f'''<path d="M236 52 330 214H142Z" fill="none" stroke="#e59bff" stroke-width="30" stroke-linejoin="round" stroke-linecap="round"/><path d="M322 200 330 214H142L236 52 300 162" fill="none" stroke="#a11be0" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/><path d="M322 200 330 214H142L236 52 300 162" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
<path d="M352 214 486 372" stroke="{INK}" stroke-width="30" stroke-linecap="round"/><path d="M352 214 486 372" stroke="#b5702c" stroke-width="16" stroke-linecap="round"/><path d="M372 230 420 286" stroke="#e0a052" stroke-width="5" stroke-linecap="round"/>
<path d="M352 236C312 236 290 206 304 172C316 146 346 142 362 158" fill="none" stroke="{INK}" stroke-width="28" stroke-linecap="round"/><path d="M352 236C312 236 290 206 304 172C316 146 346 142 362 158" fill="none" stroke="#b5702c" stroke-width="14" stroke-linecap="round"/>
<path d="M336 160 362 190 344 222 318 194Z" fill="#a11be0" {S}/><path d="M337 176 342 206" stroke="#f0c4ff" stroke-width="6" stroke-linecap="round"/>'''+sparkle(120,120,20)+sparkle(400,110,24)+sparkle(180,36,13,'#e59bff')+sparkle(392,176,12,'#e59bff')+sparkle(96,248,12,'#e59bff')
save('staff.svg','70 0 440 400',fix(b),'')
# sealed letter and quill
b=f'''<path d="M60 130 440 118 452 352 66 360Z" fill="#fff1c4" {S}/><path d="M66 358 206 236M450 350 306 232" {S} fill="none"/><path d="M60 130C140 200 200 250 254 254C310 250 372 192 440 118Z" fill="#f3d796" {S}/>
<path d="{circ(254,252,46,5,31,16)}" fill="#d6322c" {S}/><path d="{circ(254,252,30,2,33,16)}" fill="none" stroke="#8f1a1a" stroke-width="5"/><path d="{star(254,252,22)}" fill="#ffbe1a" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>
<path d="M392 214C400 132 440 60 512 24C520 88 500 160 420 212Z" fill="#a11be0" {S}/><path d="M430 176 452 170M444 142 472 136M462 108 492 102" {S} stroke-width="5"/><path d="M500 44C460 90 420 160 384 268" fill="none" {S}/>'''+sparkle(110,76,22)+sparkle(318,66,16,'#e59bff')+sparkle(516,236,20)
save('letter.svg','40 4 510 376',fix(b),'')
