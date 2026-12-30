# Foule : chaque voix est étirée et accordée à part (WORLD), puis placée à sa distance dans la tribune
import numpy as np,pyworld as pw,glob,sys,json,subprocess,soundfile as sf
from scipy.signal import resample_poly,fftconvolve,butter,sosfilt
from scipy.ndimage import gaussian_filter1d as smooth
R=24000;FP=5.0;W=''
S=json.load(open(__file__.rsplit('/',1)[0]+'/partitions.json' if '/' in __file__ else 'partitions.json'))
KEY=dict(zip(['France','Brésil','Pays-Bas','Croatie','Italie','Argentine','Allemagne','Angleterre'],['fr','br','nl','hr','it','ar','de','en']))
def load(f):
    q=np.load(f);r=int(q['r']);x=q['x'].astype(float);g=np.gcd(R,r);x=resample_poly(x,R//g,r//g);e=np.abs(x);on=np.where(smooth(e,120)>.06*smooth(e,120).max())[0];x=x[max(0,on[0]-400):on[-1]+600];return np.ascontiguousarray(x/(np.sqrt((x**2).mean())+1e-9)*.1)
FQ=np.fft.rfftfreq(pw.get_cheaptrick_fft_size(R),1/R)
EFFORT=10**(np.interp(FQ,[0,250,700,1500,3200,5000,12000],[-7,-4,0,5,7,3,-2])/10) # voix poussée : plus de médiums
def ana(x):
    f,t=pw.harvest(x,R,f0_floor=70,f0_ceil=500,frame_period=FP);sp=pw.cheaptrick(x,f,t,R);ap=pw.d4c(x,f,t,R);return f,sp,ap
def warp(sp,k):
    i=np.clip(np.arange(len(FQ))/k,0,len(FQ)-1);a=i.astype(int);b=np.minimum(a+1,len(FQ)-1);w=i-a;return sp[:,a]*(1-w)+sp[:,b]*w
def pick(M,i): a=np.clip(i.astype(int),0,len(M)-1);b=np.minimum(a+1,len(M)-1);w=(np.clip(i,0,len(M)-1)-a)[:,None];return M[a]*(1-w)+M[b]*w
def walk(rng,n,s,sig): w=smooth(rng.standard_normal(n+200),s)[100:n+100];return w/(w.std()+1e-9)*sig
def synth(f,sp,ap): return pw.synthesize(np.ascontiguousarray(f),np.ascontiguousarray(sp),np.ascontiguousarray(np.clip(ap,1e-4,1)),R,FP)
rng0=np.random.default_rng(5)
def ir(sec,pre,lp,seed):
    r=np.random.default_rng(seed);n=int(sec*R);t=np.arange(n)/R;x=r.standard_normal(n)*np.exp(-t*6.9/sec)*(1-np.exp(-t/.012));x=sosfilt(butter(2,lp,fs=R,output='sos'),x);x/=np.sqrt((x**2).sum());return np.concatenate([np.zeros(int(pre*R)),x])
NEAR=[ir(.22,.002,6500,i) for i in range(6)];HALL=ir(1.7,.03,3200,99)
def place(mix,x,at,g,rng):
    near=rng.random();e=NEAR[rng.integers(6)];d=.75-.45*near;y=np.concatenate([x*(1-d),np.zeros(len(e)-1)])+fftconvolve(x,e)*d*1.1
    if near<.6:y=sosfilt(butter(1,2600+3000*near,fs=R,output='sos'),y)
    i=int(at*R);
    if i<0:y=y[-i:];i=0
    n=min(len(y),len(mix)-i);mix[i:i+n]+=y[:n]*g
def finish(name,kind,mix,song,rng,bed):
    beat=60/song['bpm'];mix/=np.sqrt((mix[int(.3*R):]**2).mean());n=len(mix)
    b=np.zeros(n+R)
    for _ in range(46):
        x=bed[rng.integers(len(bed))];place(b,x,rng.uniform(-.3,n/R),rng.uniform(.3,1),rng)
    b=b[:n]/np.sqrt((b**2).mean());t=np.arange(n)/R;mix+=b*.16*np.clip(t/.4,0,1)
    ps=np.zeros(n)
    for c in song.get('clap') or []:
        for i in range(70):
            at=int((.25+c*beat+rng.normal(.03,.017))*R);m=int(.02*R)
            if at<0 or at+m>=n:continue
            f=rng.uniform(700,2400);x=rng.standard_normal(m)*np.exp(-np.arange(m)/(rng.uniform(.0015,.004)*R));x=sosfilt(butter(1,[f*.6,f*1.6],'band',fs=R,output='sos'),x);ps[at:at+m]+=x*rng.uniform(.2,1)
    if ps.any():mix+=ps/np.abs(ps).max()*8
    dr=np.zeros(n)
    for c in song.get('drum') or []:
        at=int((.27+c*beat+rng.normal(0,.006))*R);m=min(int(.4*R),n-at)
        if m>0:t=np.arange(m)/R;dr[at:at+m]+=np.sin(2*np.pi*(58*t+1.6*(1-np.exp(-t*30))))*np.exp(-t*11)*rng.uniform(.8,1)+sosfilt(butter(1,900,fs=R,output='sos'),rng.standard_normal(m))*np.exp(-t*60)*.4
    mix+=dr*1.5
    mix=mix*.8+fftconvolve(mix,HALL)[:n]*.5;mix=sosfilt(butter(2,90,'high',fs=R,output='sos'),mix)
    mix=np.tanh(mix/np.sqrt((mix**2).mean())*.17*1.1)/1.0;f=int(.5*R);mix[-f:]*=np.linspace(1,0,f)**1.5
    sf.write(f'{W}out/{KEY[name]}-{kind}.wav',mix,R)
def total(song): return .25+sum(q[2] for q in song['notes'])*60/song['bpm']+1.1
def singers():
    A=[]
    for s in rng0.permutation(109)[:46]:
        T=[]
        for v in range(3):
            f,sp,ap=ana(load(f'{W}raw/la_vctk.{s}.{v}.npz'));vo=np.where(f>0)[0]
            if len(vo)<30:continue
            e=smooth(np.sqrt(sp.sum(1)),2);a=vo[0];pk=a+int(np.argmax(e[a:vo[-1]]));good=np.where(e[pk:vo[-1]]>.35*e[pk])[0];z=pk+(good[-1] if len(good) else 10)
            if z-a<24:continue
            sp=sp/(e[:,None]**2+1e-12);lf=np.log(np.where(f>0,f,np.nan));T.append((sp*EFFORT,ap,a,z,np.nanmedian(f[a:z]),e/e[pk]))
        if T:A.append(T)
    return A
def air(name,A):
    song=S[name]['air'];beat=60/song['bpm'];n=int(total(song)*R);mix=np.zeros(n);rng=np.random.default_rng(sum(map(ord,name)))
    for T in A:
        fem=np.median([t[4] for t in T])>165;up=12 if fem else 0;N=int((total(song)-.6)*1000/FP);F=np.zeros(N);SP=np.full((N,len(FQ)),1e-14);AP=np.ones((N,len(FQ)))
        bias=rng.normal(0,.13)*(2.2 if rng.random()<.12 else 1);vib=rng.uniform(.03,.22);vr=rng.uniform(4.6,6);lag=rng.normal(.02,.022);pitch=np.full(N,np.nan);t=.25+lag;k=rng.uniform(.96,1.05);tired=rng.random(len(song['notes']))<.05;p0=None
        for i,(w,note,d) in enumerate(song['notes']):
            L=d*beat
            if w=='-':t+=L;continue
            sp,ap,a,z,_,e=T[rng.integers(len(T))];dt=rng.normal(0,.014);on=int((t+dt-.045)*200);m=int((L-rng.uniform(.01,.06))*200)
            if m<8 or on<0 or on+m>=N:t+=L;continue
            head=min(14,m//2);need=m-head;src=z-a-head
            if need<=src*1.3:q=np.linspace(0,min(src-1,max(need,src*.75)),need)
            else:q=src*.5+walk(rng,need,25,src*.16);q=np.minimum(q,src-1);b=min(need,int(src*.4));q[:b]=np.linspace(0,q[b-1] if b else 0,b)
            idx=np.concatenate([a+np.arange(head),a+head+np.clip(q,0,src-1)]);g=np.ones(m);g[:head]=np.clip(np.interp(idx[:head],np.arange(len(e)),e),.15,1);r=min(10,m//3);g[-r:]*=np.linspace(1,.12,r);g*=1+walk(rng,m,18,.08);g*=np.interp(np.arange(m),[0,20,m+21],[1,1,.8])
            if tired[i]:g*=.15
            x=np.arange(m)/200;nt=note+up+bias+rng.normal(0,.16)-rng.uniform(.3,1.6)*np.exp(-x/.045)
            if p0 is not None:nt+=(p0-note)*np.exp(-x/.03)*.6
            nt+=vib*np.sin(2*np.pi*vr*x+rng.uniform(0,6))*np.clip((x-.25)*3,0,1)+walk(rng,m,5,.07)+walk(rng,m,30,.08);F[on:on+m]=440*2**((nt-69)/12);SP[on:on+m]=warp(pick(sp,idx),k)*g[:,None]**2+1e-14;AP[on:on+m]=pick(ap,idx);p0=note;t+=L
        AP=np.clip(AP+np.clip((FQ-2500)/12000,0,.25),0,1)
        y=synth(F,SP,AP);y/=np.sqrt((y**2).mean())+1e-9;place(mix,y,0,np.exp(rng.normal(0,.45))*(.75 if fem else 1),rng)
    return mix,song,rng
def feat(sp): 
    c=pw.code_spectral_envelope(np.ascontiguousarray(sp),R,16)[:,:];c=c-c.mean(0);return c/(c.std()+1e-9)
def dtw(A,B): # pour chaque trame de A, la trame de B
    D=((A[:,None]-B[None])**2).sum(2);n,m=D.shape;C=np.full((n+1,m+1),1e18);C[0,0]=0
    for i in range(1,n+1):
        c=C[i-1];r=C[i];d=D[i-1]
        for j in range(1,m+1):r[j]=d[j-1]+min(c[j-1],c[j]+.8,r[j-1]+.8)
    i,j=n,m;P=np.zeros(n)
    while i>0 and j>0:
        P[i-1]=j-1;s=np.argmin([C[i-1,j-1],C[i-1,j],C[i,j-1]]);i-=s!=2;j-=s!=1
    return smooth(np.maximum.accumulate(P),3)
def cry(name):
    song=S[name]['cry'];beat=60/song['bpm'];k=KEY[name];n=int(total(song)*R);mix=np.zeros(n);rng=np.random.default_rng(sum(map(ord,name)));fs=sorted(glob.glob(f'{W}raw/{k}_*.npz'));en=[f for f in fs if 'vctk' in f];nat=[f for f in fs if 'vctk' not in f];en=list(rng.permutation(en))[:44 if k=='en' else 16];nat=nat or en[:9]
    V=[]
    for f in dict.fromkeys(nat+en):
        x=load(f)
        if .35<len(x)/R<1.5:V.append((f in nat,*ana(x)))
    nats=[v for v in V if v[0]];ref=sorted(nats,key=lambda v:len(v[1]))[len(nats)//2];FR=feat(ref[2])[::2]
    notes=[];
    for q in song['notes']:
        if q[0]=='-':break
        notes.append(q)
    word=sum(q[2] for q in notes)*beat;period=(word+song['notes'][len(notes)][2]*beat)
    for na,f,sp,ap in V:
        P=dtw(FR,feat(sp)[::2])*2;m=int(word*1.02*200);idx=np.interp(np.linspace(0,len(P)-1,m),np.arange(len(P)),P);vf=f[f>0]
        if len(vf)<20:continue
        med=np.median(vf);lf=np.interp(np.arange(len(f)),np.where(f>0)[0],np.log2(vf/med));e=np.sqrt(sp.sum(1));e=smooth(e,2);sp2=sp/(e[:,None]**2+1e-12)*(np.minimum(e/np.percentile(e,80),1.3)[:,None]**1.5)*EFFORT;v=np.interp(idx,np.arange(len(f)),(f>0)*1.)>.5
        for c in range((3 if len(nat)<10 else 2) if na and k!='en' else 1):
            fem=med>165;kk=rng.uniform(.93,1.08);base=(rng.normal(350,30) if fem else rng.normal(222,24))
            for rep in range(3):
                x=np.linspace(0,1,m);b=base*(1+.025*rep)*2**(np.interp(idx,np.arange(len(f)),lf)*.7+walk(rng,m,6,.008)+walk(rng,m,30,.02)-.25*np.clip(x-.75,0,1)*2-.12*np.exp(-x/.05));ft=np.where(v,b,0);y=synth(ft,warp(pick(sp2,idx),kk)+1e-14,np.clip(pick(ap,idx)+np.clip((FQ-2500)/12000,0,.25),0,1));y/=np.sqrt((y**2).mean())+1e-9
                place(mix,y,.2+rep*period+rng.normal(.02,.03),np.exp(rng.normal(0,.4))*(.8+.12*rep)*(1 if na else .55),rng)
    return mix,song,rng
bed=[load(f) for f in sorted(glob.glob(W+'raw/*vctk*.npz'))[::9]]
part=int(sys.argv[1]);A=None
names=list(KEY)
for i,nm in enumerate(names):
    if i%4!=part:continue
    if A is None:A=singers()
    if len(sys.argv)<3 or sys.argv[2]=='air':finish(nm,'air',*air(nm,A),bed)
    if len(sys.argv)<3 or sys.argv[2]=='cry':finish(nm,'cry',*cry(nm),bed)
