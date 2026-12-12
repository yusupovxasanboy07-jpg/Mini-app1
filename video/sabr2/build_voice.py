import wave, numpy as np, json
import sys; w=wave.open(sys.argv[1] if len(sys.argv)>1 else 'cfull.wav'); sr=w.getframerate(); x=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(np.float32)/32768; w.close()
m=json.load(open('segs_full.json'))
# card -> segment index ranges (1-based inclusive), card 5 = "Yöq, döstim"
CARDS=[(1,2),(3,6),(7,8),(9,11),(12,13),(15,16),(17,19),(20,25),(26,27),(28,28),(29,30),(31,31)]
PAD=.04; LEAD=1.4; TAIL=3.0
out=[np.zeros(int(LEAD*sr),np.float32)]; t=LEAD; tl=[]
def piece(a,b):
    s=x[int((a-PAD)*sr):int((b+PAD)*sr)].copy(); f=int(.01*sr); s[:f]*=np.linspace(0,1,f); s[-f:]*=np.linspace(1,0,f); return s
for ci,(s0,s1) in enumerate(CARDS):
    segs=[]
    for si in range(s0-1,s1):
        a,b=m[si]
        if si>s0-1:
            raw=a-m[si-1][1]
            gap = 1.15 if ci==4 else min(max(raw*.5,.18),.38)     # dramatic hold after "Yöq,"
            out.append(np.zeros(int(gap*sr),np.float32)); t+=gap
        p=piece(a,b); segs.append([round(t,3),round(t+len(p)/sr,3)]); out.append(p); t+=len(p)/sr
    tl.append({'segs':segs})
    if ci<len(CARDS)-1:
        raw=m[CARDS[ci+1][0]-1][0]-m[s1-1][1]
        gap = 1.7 if ci==3 else (1.1 if ci in (8,9) else min(max(raw*.5,.5),.75))   # tension before "Yöq", breath around climax
        out.append(np.zeros(int(gap*sr),np.float32)); t+=gap
out.append(np.zeros(int(TAIL*sr),np.float32)); t+=TAIL
y=np.concatenate(out)
w=wave.open(sys.argv[2] if len(sys.argv)>2 else 'voice_final.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(y,-1,1)*32767).astype(np.int16).tobytes()); w.close()
json.dump({'dur':round(t,2),'cards':tl},open(sys.argv[3] if len(sys.argv)>3 else 'timeline.json','w'))
print('voice length',round(t,2))
for i,c in enumerate(tl,1): print(i,c['segs'][0][0],'-',c['segs'][-1][1])
