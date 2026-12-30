# Pose chaque chant de out/ sur une vraie foule de stade (reel/<numéro Freesound>.mp3), puis écrit js/chant-*.js
import numpy as np,subprocess,json,base64,os,sys
from concurrent.futures import ThreadPoolExecutor
ICI=os.path.dirname(os.path.abspath(__file__));JS=os.path.join(ICI,'..','..','js');S=json.load(open(ICI+'/partitions.json'));R=24000
# équipe : code, puis (enregistrement, début en secondes) pour le cri et pour l'air ; des passages sans autre chant net
BEDS={'France':('fr',('353418',5),('353418',16)),'Brésil':('br',('822769',90),('822769',100)),'Pays-Bas':('nl',('353418',28),('353418',44)),'Croatie':('hr',('263679',0),('263679',8)),
'Italie':('it',('263679',9),('263679',1)),'Argentine':('ar',('822769',0),('822769',8)),'Angleterre':('en',('196284',9),('654084',1)),'Allemagne':('de',('353418',35),('353418',8))}
def lis(f,*o): return np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error',*o,'-i',f,'-ac','1','-ar',str(R),'-f','f32le','-']),'<f4').astype(float)
rms=lambda x:np.sqrt((x**2).mean())
def fait(nom):
    k,*lits=BEDS[nom];d={}
    for kind,(num,t0) in zip(('cry','air'),lits):
        v=lis(f'out/{k}-{kind}.wav');n=len(v);b=lis(f'reel/{num}.mp3','-ss',str(t0),'-t',str(n/R+.5))
        assert len(b)>=n,(nom,kind,'ambiance trop courte',len(b)/R,n/R)
        b=b[:n]-b[:n].mean();X=np.fft.rfft(b);f=np.fft.rfftfreq(n,1/R);b=np.fft.irfft(X*(f/90)**2/(1+(f/90)**2),n);t=np.arange(n)/R
        e=np.clip(t/.6,0,1)*np.clip((n/R-t)/1.8,0,1);m=v/rms(v)+b/rms(b)*e*.89;m=np.tanh(m/rms(m)*.18);o=f'out/{k}-{kind}-mix'
        subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(R),'-ac','1','-i','-','-b:a','64k','-map_metadata','-1',o+'.mp3'],input=m.astype('<f4').tobytes(),check=True)
        d[kind]={'bpm':S[nom][kind]['bpm'],'mp3':base64.b64encode(open(o+'.mp3','rb').read()).decode()}
    open(f'{JS}/chant-{k}.js','w').write(f'Chants.add({json.dumps(nom,ensure_ascii=False)}, {json.dumps(d)});\n')
with ThreadPoolExecutor(4) as p: list(p.map(fait,BEDS))
