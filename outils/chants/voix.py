# Chaque voix dit les cris et les syllabes, à partir de phonèmes
import onnxruntime as ort,numpy as np,sys,glob,json
R='raw/'
class V:
    def __init__(s,m):
        d='tts/vits-piper-'+m; f=glob.glob(d+'/*.onnx')[0]; o=ort.SessionOptions(); o.intra_op_num_threads=1
        s.s=ort.InferenceSession(f,o,providers=['CPUExecutionProvider']); c=json.load(open(f+'.json')); s.ids=c['phoneme_id_map']; s.n=c['num_speakers']; s.r=c['audio']['sample_rate']; s.names=[i.name for i in s.s.get_inputs()]
    def say(s,ph,sid,length,ns=.75,nw=.9):
        x=[1]+[0]
        for c in ph:
            if c not in s.ids: raise SystemExit('phonème absent '+c)
            x+=s.ids[c]+[0]
        x+=[2]; q={'input':np.array([x],dtype=np.int64),'input_lengths':np.array([len(x)],dtype=np.int64),'scales':np.array([ns,length,nw],dtype=np.float32)}
        if 'sid' in s.names: q['sid']=np.array([sid],dtype=np.int64)
        return s.s.run(None,q)[0].squeeze()
W={'fr':('alˈe le blˈø!',['fr_FR-siwis-medium','fr_FR-gilles-low']),'br':('bɾazˈiʊ!',['pt_BR-faber-medium','pt_BR-cadu-medium','pt_BR-jeff-medium']),'nl':('hˈɔlɑnt!',['nl_BE-nathalie-medium','nl_BE-rdh-medium','nl_NL-ronnie-medium','nl_NL-pim-medium']),
'hr':('xərʋˈaːtska!',['sl_SI-artur-medium']),'it':('itˈalja!',['es_ES-davefx-medium','es_ES-sharvard-medium','es_MX-ald-medium']),'ar':('aɾxentˈina!',['es_ES-davefx-medium','es_ES-sharvard-medium','es_MX-ald-medium']),'de':('dˈɔøtʃlant!',['de_DE-thorsten_emotional-medium'])}
EN={'fr':'ˈaleɪ leɪ blˈɜː!','br':'bɹazˈiːuː!','nl':'hˈɒlant!','hr':'hɜːvˈatska!','it':'iːtˈaliə!','ar':'ɑːhɛntˈiːnə!','de':'dˈɔɪtʃlant!','en':'ˈɪŋɡlənd!'}
part=sys.argv[1]; np.random.seed(1)
def out(t,k,name,ph,sid,l): np.savez(f'{R}{k}_{name}.npz',x=t.say(ph,sid,l),r=t.r)
if part=='nat':
    for k,(ph,ms) in W.items():
        for m in ms:
            t=V(m); N=max(5,14//len(ms))
            for i in range(N): out(t,k,f'{m}.{i}',ph,i%t.n,[1.2,1.35,1.1][i%3])
else:
    t=V('en_GB-vctk-medium'); p=int(part)
    for s in range(p,109,3):
        for i,x in enumerate(['lˈɑː!','lˈɑːː.','lˈɑːː!','lˈɔː!']): out(t,'la' if i<3 else 'lo',f'vctk.{s}.{i}',x,s,1.5)
        for k,x in EN.items():
            if k=='en' or s%5==0: out(t,k,f'vctk.{s}',x,s,1.2)
