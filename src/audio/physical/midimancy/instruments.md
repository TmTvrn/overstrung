# Instrument source excerpts

These are the specific techniques for Claude to port from [the key and string voices](https://github.com/TmTvrn/MIDImancy/blob/d9002ff5b77bfad73f45a9e68fa1961350de5c6b/src/engine/tones-keys.js). They use the host's voice arrays, interpolation, scratch buses, oscillator helpers and sample clock. They are reference code. Do not import the workstation or run its scoring path.

## Shared modal, sympathetic and delay-line helpers

The physical engine already owns each string's state. Read the bridge loss, contact smoothing and energy-preserving grazing rotation here before editing `../modes.js`. A second delay string layered on all existing modes would double the note.

```js
// Keys and plucks.
// Decaying modes. Six numbers per mode from st[s]: cosine and sine parts, ratio
// to the note, decay per sample, left and right gain. k[c] is a common level.
// Each rotation follows the voice's pitch, so bends reach every partial.
const modeTurn=new Float64Array(2);
function modal(v,L,R,s,n,c){
 const z=v.st,g0=v.q[c],dg=(v.k[c]-g0)*spanStep,mid=v.w0+8*v.dw;
 for(let j=0;j<n;j+=2){
  const o=s+6*j,p=o+6,w=mid*z[o+2],w2=j+1<n?mid*z[p+2]:1;
  let d=w>.46?0:z[o+3],e=w2>.46?0:z[p+3];
  if(d===0&&e===0)continue;
  sincos(w,modeTurn,0);const rs=d*modeTurn[0],rc=d*modeTurn[1];
  sincos(w2,modeTurn,0);const us=e*modeTurn[0],uc=e*modeTurn[1];
  const a=d?z[o+4]:0,b=d?z[o+5]:0,a2=e?z[p+4]:0,b2=e?z[p+5]:0;
  let x=d?z[o]:0,y=d?z[o+1]:0,X=e?z[p]:0,Y=e?z[p+1]:0,g=g0;
  for(let i=0;i<SPAN;i++){
   const t=x*rc-y*rs,T=X*uc-Y*us;y=x*rs+y*rc;x=t;Y=X*us+Y*uc;X=T;g+=dg;
   L[i]+=g*(a*y+a2*Y);R[i]+=g*(b*y+b2*Y)
  }
  if(d){z[o]=x;z[o+1]=y}
  if(e){z[p]=X;z[p+1]=Y}
 }
}
// Fill one mode. t60 is in seconds; pan runs from -1 to 1.
function setMode(v,o,ratio,level,t60,pan){
 const z=v.st;z[o]=level;z[o+1]=0;z[o+2]=ratio;z[o+3]=Math.exp(-6.9078/(t60*sampleRate));
 z[o+4]=Math.sqrt(1-pan);z[o+5]=Math.sqrt(1+pan)
}
// Resonances driven by a signal, same layout, for sympathetic strings. The input
// is scaled by each mode's bandwidth, so long rings are no louder than short ones.
function sympathy(v,X,L,R,s,n,c){
 const z=v.st,g0=v.q[c],dg=(v.k[c]-g0)*spanStep,mid=v.w0+8*v.dw;
 for(let j=0;j<n;j++){
  const o=s+6*j,w=mid*z[o+2],d=z[o+3];
  if(w>.46||d===0)continue;
  sincos(w,modeTurn,0);
  const rs=d*modeTurn[0],rc=d*modeTurn[1],a=z[o+4],b=z[o+5];
  let x=z[o],y=z[o+1],g=g0;const u=6*(1-d);
  for(let i=0;i<SPAN;i++){const t=x*rc-y*rs+u*X[i];y=x*rs+y*rc;x=t;g+=dg;L[i]+=g*a*y;R[i]+=g*b*y}
  z[o]=x;z[o+1]=y
 }
}
// Mean delay of the buzz stage in samples, fitted to measurements at A2 to A4.
function buzzDelay(b){return b?1+1.7*b+3.8*b*b:0}
// Two strings side by side. Each is a delay with an all-pass for exact tuning
// and a three-point bridge filter for damping. The optional buzz rotates energy
// between the wave and one stored value, by an angle that follows the string's own
// sign. Like a curved sitar bridge it moves energy up the harmonics, and a
// rotation can never add any.
class SilkCourse{
 constructor(){
  const n=Math.ceil(sampleRate/15)+8;
  this.line=[new Float32Array(n),new Float32Array(n)];
  this.size=new Int32Array(2);this.at=new Int32Array(2);
  // Per string: fractional delay, all-pass memory (2), filter memory (2), buzz memory (2).
  this.s=new Float64Array(16)
 }
 // hard 0-1 is the pick; spot its place along the string.
 // buzz is the most the bridge will be asked for.
 pluck(v,cents,spot,hard,grit,buzz=0){
  for(let k=0;k<2;k++){
   const buf=this.line[k],period=sampleRate/(v.hz*2**((k?cents:-cents)/1200)),n=Math.max(4,Math.floor(period-1.5-buzzDelay(buzz))),o=8*k;
   this.size[k]=n;this.at[k]=0;this.s.fill(0,o,o+8);this.s[o]=period-1-n;
   let r=v.rng[0]+k*7919|0,mean=0,y=0;const p=clip(spot+(k?.013:0),.03,.5),c=.12+.88*hard*hard;
   for(let i=0;i<n;i++){
    const u=i/n;r=Math.imul(1664525,r)+1013904223|0;
    const tri=u<p?u/p:(1-u)/(1-p);
    y+=c*(tri*1.7+grit*r*4.656612873e-10-y);buf[i]=y;mean+=y
   }
   mean/=n;for(let i=0;i<n;i++)buf[i]-=mean;
   v.rng[0]=r
  }
 }
 // Add string k into X. loss is the bridge damping 0-.25, t60 the decay time.
 run(v,k,X,loss,t60,buzz){
  const buf=this.line[k],s=this.s,o=8*k,n=this.size[k],d=Math.max(.15,s[o]-buzzDelay(buzz)),a=(1-d)/(1+d),g=Math.exp(-6.9078/(v.hz*t60)),e=1-2*loss;
  const c=Math.sqrt(1-buzz*buzz);
  let at=this.at[k],x1=s[o+1],y1=s[o+2],d1=s[o+3],d2=s[o+4],w1=s[o+6];
  for(let i=0;i<SPAN;i++){
   const x=buf[at],y=a*(x-y1)+x1;x1=x;y1=y;
   let f=g*(e*d1+loss*(y+d2));d2=d1;d1=y;
   if(buzz){const b=w1>0?buzz:-buzz,q=b*f+c*w1;w1=c*f-b*w1;f=q}
   buf[at]=f;if(++at===n)at=0;X[i]+=f
  }
  this.at[k]=at;s[o+1]=x1;s[o+2]=y1;s[o+3]=d1;s[o+4]=d2;s[o+6]=w1
 }
}
// Where a key sits in the image: low notes lean left, high notes right.
function keyPan(v,depth){return depth*clip((v.note-62)/30,-1,1)}
```

## Velour

Use the relative fast and slow decays, velocity-dependent brightness and opposite stereo placement as starting points. Keep Overstrung's contact position, gesture and pitch. Skip the fixed key thumps when a real hammer recording already supplies them.

```js
// Velour. A felt piano heard from inside. Twelve stretched partials per note, each
// a pair of strings that beat and decay at different speeds across the image,
// a soft hammer and wood knock, and strings that go on ringing in sympathy.
silkPatch.velour={
 fx:[.55,.3,.18,.1,0],drift:0,
 begin(v){
  const b=v.brightness,m=v.motion,vel=v.velocity,lean=keyPan(v,.32);
  const stiff=.00022*2**((v.note-60)/14),reach=(1.7+7.5*b)*(.3+.9*vel)*2**((60-v.note)/40);
  const ring=8.5*2**((52-v.note)/21),base=Math.sqrt(1+stiff);
  for(let h=1;h<=12;h++){
   // Struck an eighth of the way along: every eighth partial is missing.
   const amp=Math.abs(Math.sin(Math.PI*h*.127))*Math.exp(-(h-1)/reach)/h**.35*(h===1?1.25:1);
   const ratio=h*Math.sqrt(1+stiff*h*h)/base,t60=ring/(1+.33*(h-1)),beat=(.00016+.00062*m)*(1+.13*h),side=(h&1?-1:1)*(.35+.5*Math.min(1,h/5));
   setMode(v,12*(h-1),ratio*(1-beat),.72*amp,.5*t60,clip(side+lean,-.95,.95));
   setMode(v,12*(h-1)+6,ratio*(1+beat),.42*amp,1.25*t60,clip(lean-side,-.95,.95))
  }
  // Wood under the keys, at fixed pitches.
  setMode(v,144,96/v.hz,.34*vel,.12,-.2);setMode(v,150,171/v.hz,.22*vel,.09,.3)
 },
 shape(v){
  const t=v.time,b=v.brightness,vel=v.velocity,k=v.k,m=v.motion;
  k[0]=1;
  k[1]=(.5+.9*b)*vel*Math.exp(-70*t);k[2]=420+2600*b*vel+v.hz;k[3]=.8;
  k[4]=.11*m*(1-Math.exp(-1.1*t))*Math.exp(-.32*t);k[5]=.8;k[6]=.75*k[4];k[7]=-.8;k[8]=.5*k[4];k[9]=.25;
 },
 render(v,L,R){
  busA.fill(0);busB.fill(0);hissInto(v,busA,1);hissInto(v,busB,1);
  svf(v,busA,busB,200,2,0);
  for(let i=0;i<SPAN;i++){L[i]+=busA[i];R[i]+=busB[i]}
  modal(v,L,R,0,26,0);
  tone(v,L,R,0,4,2);tone(v,L,R,1,6,3);tone(v,L,R,2,8,4)
 }
};
```

## Cedar and Sitara

Compare the decay of the pick hiss with the much longer regular string. Keep the palm mute and buzz experiments separate. The existing soundboard is shared across all wires.

```js
const cedarTouch=[{},{spot:.035},{spot:.5},{spot:.14,mute:true}],sitaraTouch=[{},{spot:.5},{spot:.14,mute:true}];
function palmTime(v){return .34+.36*v.brightness}

// Cedar. Two strings per note, a wooden body with fixed resonances and a harp-like
// octave that blooms after the pluck.
silkPatch.cedar={
 fx:[.5,.3,.12,.5,0],drift:0,
 begin(v){
  const b=v.brightness,m=v.motion;
  v.course.pluck(v,1.1+3.2*m,cedarTouch[v.form].spot??.13+.3*m*(.5+.5*v.spin),clip(.25+.55*b+.35*(v.velocity-.6)),(.12+.5*b)*v.velocity);
  setMode(v,0,2.0011,0,3.4,-.7);setMode(v,6,3.0017,0,2.7,.7);setMode(v,12,4.0031,0,2.1,-.45);setMode(v,18,.9995,0,4.2,.2)
 },
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,vel=v.velocity,k=v.k;
  k[0]=108;k[1]=4.5;k[2]=.55;k[3]=214;k[4]=5;k[5]=.5;k[6]=1240;k[7]=1.7;k[8]=.35+.4*b;
  k[9]=(.12+.6*b)*vel*Math.exp(-130*t);
  k[10]=(.16+.5*m)*(cedarTouch[v.form].mute?.12:1);k[11]=1
 },
 render(v,L,R){
  const b=v.brightness,c=v.course,muted=cedarTouch[v.form].mute,loss=muted?.24-.12*b:.2-.175*b,t60=muted?palmTime(v):clip(9*2**((55-v.note)/17)*(.45+.9*b),.5,12);
  busA.fill(0);busB.fill(0);c.run(v,0,busA,loss,t60,0);c.run(v,1,busB,loss,.8*t60,0);
  busC.fill(0);hissInto(v,busC,9);
  const lean=keyPan(v,.18),pl=.86*(1-lean),pr=.86*(1+lean);
  for(let i=0;i<SPAN;i++){
   const x=busA[i]+busC[i],y=.72*busB[i]+.7*busC[i];
   L[i]=pl*(x+.3*y);R[i]=pr*(y+.42*x);busA[i]=x;busB[i]=y;busC[i]=.5*(x+y)
  }
  sympathy(v,busC,L,R,0,4,10);
  // Three body resonances, slightly different on each side of the instrument.
  busC.set(busA);busD.set(busB);svf(v,busC,busD,30,0,1);pour(v,busC,busD,L,R,2);
  busC.set(busB);busD.set(busA);svf(v,busC,busD,34,3,1);pour(v,busC,busD,L,R,5);
  busC.set(busA);busD.set(busB);svf(v,busC,busD,38,6,1);pour(v,busC,busD,L,R,8)
 }
};
// Sitara. The curved bridge lets each string graze it, so the tone keeps climbing
// through its harmonics as the note rings. Seven sympathetic strings answer.
function sitaraBuzz(v,ease){return (.08+.42*v.brightness)*ease*Math.min(1,.0085/v.fund)}
const tarafRatio=Float64Array.from([1.0004,1.5,2.0013,3.0007,2.9968,4.0021,6.003]);
silkPatch.sitara={
 fx:[.5,.34,.1,.42,.3],drift:0,
 begin(v){
  const b=v.brightness;
  v.course.pluck(v,1.6+2.4*v.motion,sitaraTouch[v.form].spot??.07+.05*(1-v.velocity),clip(.45+.45*b+.3*(v.velocity-.6)),.25+.4*b,sitaraBuzz(v,1));
  for(let j=0;j<7;j++)setMode(v,6*j,tarafRatio[j],0,(4.4-.35*j)*2**((60-v.note)/40),(j&1?-1:1)*(.45+.07*j))
 },
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,vel=v.velocity,k=v.k;
  k[0]=(.12+.62*m)*(1-Math.exp(-6*t))*(sitaraTouch[v.form].mute?.12:1);
  k[1]=620+380*b;k[2]=2.6;k[3]=.75;k[4]=2350+1500*b+320*m*v.lfo;k[5]=2.1;k[6]=.5+.9*b;
  k[7]=(.2+.5*b)*vel*Math.exp(-160*t);
  // The bridge contact eases as the string's swing gets smaller.
  k[8]=sitaraBuzz(v,.35+.65*Math.exp(-.7*t))
 },
 render(v,L,R){
  const b=v.brightness,c=v.course,muted=sitaraTouch[v.form].mute,t60=muted?palmTime(v):clip(7*2**((58-v.note)/20),1,9),loss=muted?.2-.1*b:.075-.06*b,z=.5*(v.k[8]+v.q[8]);
  busA.fill(0);busB.fill(0);c.run(v,0,busA,loss,t60,z);c.run(v,1,busB,loss,t60,.92*z);
  busC.fill(0);hissInto(v,busC,7);
  for(let i=0;i<SPAN;i++){
   const x=busA[i]+busC[i],y=busB[i]+.6*busC[i];
   L[i]=.8*x+.3*y;R[i]=.8*y+.3*x;busC[i]=.5*(x+y)
  }
  sympathy(v,busC,L,R,0,7,0);
  busC.set(busA);busD.set(busB);svf(v,busC,busD,44,1,1);pour(v,busC,busD,L,R,3);
  svf(v,busA,busB,48,4,1);pour(v,busA,busB,L,R,6)
 }
};
```
