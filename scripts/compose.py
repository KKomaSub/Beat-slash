"""Render three original tracks. Rebuild from the repo root with numpy, scipy and ffmpeg."""
import numpy as np, subprocess
from scipy.signal import butter, sosfilt
from functools import lru_cache
S=32000
twopi=2*np.pi
rng=np.random.default_rng(262)
def noise(t,lo,hi):
 return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=S,output='sos'),rng.normal(size=t.shape))
def env(t,a,d,r):return (1-np.exp(-t/a))*np.exp(-t*d)*np.clip((t[-1]-t)/r,0,1)
def hz(k):return 440*2**((k-69)/12)
def sec(d):return np.arange(int(d*S))/S
def saw(x):return x/np.pi%2-1
def sine(x):return np.sin(x)
@lru_cache(None)
def note(v,k,d):
 t=sec(d); f=hz(k); x=twopi*f*t
 if v=='bells':
  a=(sine(x)+.39*sine(x*2.008)*np.exp(-5*t)+.24*sine(x*3.01)*np.exp(-7*t)+.33*sine(x*4.14)*np.exp(-12*t)+.2*sine(x*6.87)*np.exp(-20*t)) * env(t,.001,4.8,.11)
 elif v=='bass':
  a=np.tanh((sine(x+.4*sine(x)*np.exp(-8*t))+.35*sine(x*2)+.16*sine(x*3))*1.55)*env(t,.004,1.8,.042)
 elif v=='pad':
  a=(sine(x)+.44*sine(1.995*x)+.24*sine(3.004*x)+.42*sine(1.008*x))*.6*env(t,.065,.8,.15)
 elif v=='pluck':
  a=sine(x+(1.2*np.exp(-13*t)+.16)*sine(2*x))+.17*sine(.997*x)+.25*sine(2.004*x)
  a*=env(t,.002,6,.064)
 elif v=='chop':
  a=sine(x+.85*sine(x)*np.exp(-5*t))+.33*sine(2.006*x)+.27*sine(2.995*x)
  a*=env(t,.007,4,.067)
 elif v=='lead':
  p=x+.074*sine(34*t)
  a=(saw(p)+.68*saw(1.005*p)+.68*saw(p*.995)+.32*saw(2*p))*.38-.46*sine(p)
  a=sosfilt(butter(2,4900,fs=S,output='sos'),a)*env(t,.009,1.75,.08)
 return a
t=sec(.48)
kick=sine(twopi*(50*t+3.4*(1-np.exp(-42*t))+.39*(1-np.exp(-367*t))))
kick=np.tanh(kick*2.1)*env(t,.00065,9,.1)+.18*noise(t,1000,9000)*env(t,.0001,99,.1)
sn=.45*sine(twopi*(184*t+1.2*(1-np.exp(-40*t))))*np.exp(-22*t)
for delay in [0,.012,.024]:
 sn+=noise(t,1020,9900)*np.where(t>=delay,np.exp(-(t-delay)*(14 if delay>.018 else 105)),0)*.36
hat=noise(t,7400,15000)*env(t,.001,53,.01)
op=noise(t,5100,14800)*env(t,.001,16,.01)
bell=sum(sine(twopi*f*t)*rng.random() for f in [3811,4701,5100,6304,6466,8100,9993,11095])*env(t,.003,20,.025)*.23
# Chord roots and inversions
chords={
 'G':(31,[59,62,67,69]),'D':(38,[57,62,66,69]),'E':(40,[59,64,67,71]),'C':(36,[60,64,67,71]),'B':(35,[59,62,66,69]),'A':(33,[60,64,67,69]),'F':(29,[57,60,64,65]),'Dm':(38,[57,62,65,69]),'E7':(40,[59,62,68,71])}
songs=[
 ('jingle',128,32,['G','D','E','C','G','B','C','D'],[
  [79,83,86,-1,83,81,79,-1],[78,81,86,-1,88,-1,86,81],[83,-1,79,76,79,-1,83,86],[88,-1,-1,86,84,83,81,-1],
  [79,83,86,91,-1,90,86,83],[81,-1,78,81,83,-1,81,-1],[79,-1,84,83,79,76,79,-1],[81,83,86,-1,81,-1,78,81]]),
 ('moon',108,20,['F','G','E','A','Dm','G','C','C'],[
  [76,-1,72,69,-1,72,76,-1],[74,-1,71,74,-1,79,-1,74],[76,71,-1,67,71,-1,76,79],[81,-1,-1,76,72,71,69,-1],
  [77,-1,76,74,-1,69,74,-1],[74,71,67,-1,71,-1,74,79],[76,-1,79,-1,76,72,67,-1],[69,-1,71,72,-1,67,-1,71]]),
 ('neon',152,32,['A','F','C','G','A','F','Dm','E7'],[
  [69,69,76,72,-1,69,79,76],[77,-1,76,72,69,72,-1,65],[67,72,79,-1,76,72,76,79],[83,79,74,71,-1,74,79,-1],
  [81,-1,76,72,76,81,83,84],[81,77,72,69,72,76,77,81],[74,-1,77,-1,81,77,74,69],[71,74,76,-1,80,-1,83,-1]])]
for sid,(name,bpm,n,prog,mel) in enumerate(songs):
 beat=60/bpm
 N=round(beat*S*n*4)
 dry=np.zeros((N,2));wet=np.zeros_like(dry)
 def put(q,y,amp,pan=0,fx=False):
  i=round(q*S*beat); m=min(N-i,len(y))
  if m<=0:return
  dest=wet if fx else dry
  dest[i:i+m,0]+=amp*y[:m]*np.sqrt(1-pan)
  dest[i:i+m,1]+=amp*y[:m]*np.sqrt(1+pan)
 def hit(q,v,k,d,a,pan=0):put(q,note(v,k,round(beat*d,4)),a,pan,v!='bass')
 for b in range(n):
  q=4*b; u=b%8
  drop=(8<=b<16 or b>=n-8)
  quiet=(16<=b<20 and sid!=1) or b==0
  root,cs=chords[prog[u]]
  if u in [0,4] and b>0:
   t=sec(beat*2); put(q,noise(t,5100,14600)*np.exp(-4*t),.21,.2,True)
   t=sec(beat*2); put(q-2,noise(t,1800,8000)*(t/t[-1])**3,.15,-.2,True)
  for i in range(4):
   if not quiet or i%2==0:put(q+i,kick,.92)
   if i%2:put(q+i,sn,.61 if not quiet else .28,-.06,True)
   put(q+i+.5,op if drop else hat,.167 if drop else .128,.27)
   put(q+i,hat,.12,-.28)
   if sid==0:put(q+i+.5,bell,.146,-.34,True)
   if sid==2 and drop:
    for off in [.25,.75]:put(q+i+off,hat,.081,-.32)
   if u==7 and i==3:
    for off in [.25,.5,.75]:put(q+i+off,sn,.17+.38*off,.18)
   if not quiet:
    hit(q+i+.035,'bass',root,.48,.29)
    hit(q+i+.5,'bass',root+(12 if i%2==0 else 7 if i==3 else 0),.44,.31)
   elif i==0:hit(q+i,'bass',root,2,.29)
  for j,k in enumerate(cs):
   hit(q,'pad',k,4.17,.119 if quiet else .085,(j-1.5)*.44)
   if not quiet:
    for d in ([.5,1.5,2.5,3.5] if sid!=1 else [0,1.5,2.5]):
     hit(q+d,'chop',k,.46,.078+.018*drop,(j-1.5)*.35)
   if sid==0:hit(q+j,'bells',k+12,1.65,.052,.56)
  for j,k in enumerate(mel[u]):
   if k<0:continue
   a=q+j/2
   d=.95 if j<7 and mel[u][j+1]<0 else .54
   if sid==0:
    hit(a,'bells',k,2,.231)
    hit(a,'pluck',k-12,1.3,.128)
    if drop:hit(a,'lead',k-12,d,.173,-.07)
   elif sid==1:
    hit(a,'pluck',k,1.38,.285)
    hit(a,'bells',k+12,1,.103,-.19)
   else:
    hit(a,'lead' if not quiet else 'pluck',k,d,.256)
    hit(a,'pluck',k+12,1,.105,.32)
   if drop and j%2==0:hit(a+.25,'pluck',cs[(j//2+u)%4]+12,.77,.088,-.52)
 # Short stereo room, ping pong delays and light ducking on the kick.
 out=wet.copy()
 for a,p in [(.022,.081),(.036,.071),(.049,.05),(.093,.044),(.12,.044),(.75*beat,.149),(1.5*beat,.074),(2.25*beat,.039)]:
  j=round(a*S);out[j:]+=p*wet[:-j,::-1]
 x=np.arange(N)/S
 out*=1-.28*np.exp(-(x%beat)*12)[:,None]
 out+=dry
 out=sosfilt(butter(2,29,'highpass',fs=S,output='sos'),out,axis=0)
 out=np.tanh(out*1.08)*.89*np.clip((x[-1]-x)/.29,0,1)[:,None]
 print(name,round(N/S,2),'RMS',np.sqrt(np.mean(out**2)))
 subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(S),'-ac','2','-i','pipe:0','-c:a','libmp3lame','-b:a','128k','public/audio/'+name+'.mp3'],input=out.astype('float32').tobytes(),check=True)
