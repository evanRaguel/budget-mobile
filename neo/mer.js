'use strict';
/* La mer de ton argent : ciel, mer et profondeur dessinés en une passe par la puce graphique.
   Le bord de l'eau est la courbe de ton solde (texture envoyée par coeur.js). Le fond de sable est à 0 €.
   MER.monter(canvas) puis MER.poser({...}) ; tout glisse en douceur, dort quand on ne le voit pas, et baisse sa finesse avant de perdre sa fluidité. */
(function () {
  const NB = 1024;
  const VS = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;
uniform vec2 R;uniform float T;uniform sampler2D D,N,W;
uniform float hz,nuit,nuages,pluie,zero,now,sel,plong,def,alerte,vent,pha,prof,fut,dore;
uniform vec3 sol,lun,cH,cB,cS,e1,e2,cF;
varying vec2 v;
const float NB=${NB}.,KV=1.25;
float asp;
vec4 lig(float x,float r){return texture2D(D,vec2((x+.5)/NB,r));}
vec2 d2(vec4 c){return vec2(c.r+c.g/255.,c.b+c.a/255.)*1.2-.1;}
// ciel sans disque ni nuage : sert aussi aux reflets
vec3 fond(vec2 p){float k=p.y/hz;
 vec3 c=mix(cH,cB,pow(clamp(k,0.,1.),2.5));c*=mix(.74,1.,smoothstep(.0,.92,k))*(1.-.18*clamp(-k,0.,1.));
 float vis=smoothstep(-.16,.03,sol.z),bas=(1.-smoothstep(.0,.35,sol.z));
 vec2 d=(p-sol.xy)*vec2(asp*mix(1.,.62,bas),mix(1.,1.35,bas));float r=length(d);
 c+=cS*vis*(exp(-r*5.)*(.20+.34*bas)+exp(-r*19.)*.40);
 c+=cS*bas*vis*smoothstep(.55,1.,k)*.16;
 vec2 m=(p-lun.xy)*vec2(asp,1.);c+=vec3(.42,.52,.72)*exp(-length(m)*7.5)*.42*nuit*lun.z;
 return c;}
float nue(vec2 q){return texture2D(N,q*.085+vec2(T*.0009,0.)).r*.66+texture2D(N,q*.27+vec2(T*.0016,.37)).g*.34;}
float mont(float x,float c,float l,float h){float d=(x-c)/l;return h*exp(-d*d);}
float pic(float x,float c,float l,float h){float d=abs(x-c)/l;return h*exp(-pow(d,1.35)*1.7);}
vec3 ciel(vec2 p){vec3 c=fond(p);
 float up=(hz-p.y)*KV;vec2 dir=vec2((p.x-.5)*asp*KV,1.);
 // disques
 vec2 d=(p-sol.xy)*vec2(asp,1.);float r=length(d);
 c=mix(c,vec3(1.,.985,.93)*1.12,(1.-smoothstep(.0215,.0235,r))*step(-.03,sol.z));
 vec2 m=(p-lun.xy)*vec2(asp,1.);float rm=length(m),R0=.023;
 if(rm<R0*1.04&&lun.z>0.){float lx=m.x/R0,ly=m.y/R0,z=sqrt(max(0.,1.-lx*lx-ly*ly));float an=(pha-.5)*6.28318;float li=smoothstep(-.10,.16,-lx*sin(an)+z*cos(an));float cr=.74+.42*texture2D(N,m*5.+.31).r;c=mix(c,vec3(1.,.985,.92)*cr,li*(.30+.70*nuit)*(1.-smoothstep(R0*.95,R0*1.03,rm)));}
 // nuages : une nappe vue en perspective
 vec2 q=dir/(up+.085);float dn=nue(q);float se=mix(.655,.40,nuages);float cv=smoothstep(se,se+.20,dn)*smoothstep(-.005,.10,up);
 vec2 vs=normalize(vec2((sol.x-p.x)*asp,.35)+1e-4);float om=clamp((dn-nue(q+vs*.55))*3.2+.55,0.,1.);
 vec3 cl=mix(mix(cH,cB,.55)*.92+.10,vec3(1.)*.96+cS*.10,om);cl=mix(cl,cl*mix(vec3(1.),cS*1.25+.25,.85),(1.-smoothstep(.02,.36,sol.z))*(1.-nuit));cl*=1.-.80*nuit;cl+=vec3(.16,.20,.30)*nuit*om*(.25+lun.z*.75);cl=mix(cl,vec3(.44,.49,.56)*(1.-.75*nuit),pluie*.75);
 c=mix(c,cl,cv*(.90-.25*(1.-smoothstep(.02,.16,up))));
 // îles : la Basse-Terre au loin, les Saintes plus près
 float x=(p.x-.5)*asp;float g=texture2D(N,vec2(x*1.7,.21)).r-.5,g2=texture2D(N,vec2(x*6.3,.61)).g-.5;
 float a1=pic(x,-.150,.115,.050)+pic(x,-.262,.10,.024)+pic(x,-.055,.055,.007)+pic(x,-.40,.13,.030)+pic(x,-.66,.20,.024);a1*=1.+g*.42+g2*.20;
 float a2=mont(x,.155,.034,.0185)+mont(x,.205,.026,.0125)+mont(x,.105,.022,.0075)+mont(x,.52,.06,.012);a2*=1.+g*.7+g2*.45;
 vec3 br=mix(cB,cH,.25);
 float i1=hz-a1+.0012;if(p.y>i1){float f=(hz-p.y)/max(a1,.001);vec3 ic=mix(br,vec3(.13,.27,.33)*(1.-.72*nuit),.50);ic*=.93+.22*texture2D(N,vec2(x*5.,p.y*13.)).r;ic=mix(ic,br*1.03,(1.-smoothstep(0.,.55,f))*.55);c=mix(c,ic,smoothstep(0.,1.5/R.y,p.y-i1));}
 float i2=hz-a2+.0010;if(p.y>i2){float f=(hz-p.y)/max(a2,.001);vec3 ic=mix(br,vec3(.05,.21,.20)*(1.-.74*nuit),.74);ic*=.82+.45*texture2D(N,vec2(x*14.,p.y*30.)).g;ic=mix(ic,br,(1.-smoothstep(0.,.35,f))*.35);c=mix(c,ic,smoothstep(0.,1.5/R.y,p.y-i2));}
 return c;}
vec3 mer(vec2 p){float z=max(p.y-hz,.0004),s=z*KV,di=1./s;
 vec2 w=vec2((p.x-.5)*asp*KV*di+def*2.2,di);
 float am=.55+.75*vent;
 vec4 a=texture2D(W,w*.30+vec2(T*.010,T*.028)),b=texture2D(W,vec2(w.y,-w.x)*.71+vec2(-T*.030,T*.017)),g=texture2D(W,w*.085+vec2(T*.004,T*.012));
 vec2 pe=((a.rg-.502)*1.05+(b.gr-.502)*vec2(.62,-.62)+(g.rg-.502)*.95)*am;
 vec3 V=normalize(vec3((p.x-.5)*asp*KV,-s,1.)),n=normalize(vec3(-pe.x,1.,-pe.y)),r=reflect(V,n);r.y=abs(r.y)+.004;
 float fr=.02+.98*pow(1.-clamp(dot(n,-V),0.,1.),5.);fr=min(fr,.92);
 vec2 q=vec2(.5+r.x/(max(r.z,.15)*asp*KV),hz-r.y/(max(r.z,.15)*KV));
 vec3 ci=fond(q);
 float lag=smoothstep(.015,.34,z+(texture2D(N,w*.043+.2).r-.5)*.17);
 float re=smoothstep(.50,.74,texture2D(N,w*vec2(.12,.10)+.55).g)*smoothstep(.05,.2,z);
 vec3 co=mix(e2,mix(e2,e1,.80),lag);co*=1.-.34*re;co*=.80+.42*a.b*b.b*2.;co+=e1*max(0.,pe.y)*.55*lag;
 vec3 c=mix(co,ci,fr);
 vec3 S=normalize(vec3((sol.x-.5)*asp*KV,max(hz-sol.y,.012)*KV,1.));float sp=max(dot(r,S),0.),vis=smoothstep(-.05,.04,sol.z)*(1.-.65*nuages*nuages)*(1.-pluie);
 c+=mix(cS,vec3(1.),.45)*vis*(pow(sp,900.)*3.2+pow(sp,120.)*.30);
 vec3 L=normalize(vec3((lun.x-.5)*asp*KV,max(hz-lun.y,.012)*KV,1.));float lp=max(dot(r,L),0.);c+=vec3(.80,.88,1.)*nuit*lun.z*(pow(lp,700.)*1.5+pow(lp,70.)*.13)*(1.-.6*nuages*nuages);
 float mou=smoothstep(.70,.86,a.b*.6+b.b*.45)*smoothstep(.02,.12,z)*(.10+.45*vent*vent);c+=vec3(.9,.97,1.)*mou*(1.-.75*nuit);
 c=mix(c,fond(vec2(p.x,hz*.985)),(1.-smoothstep(0.,.018,z))*.72);
 return c;}
vec3 sable(vec2 p,float ze){float f=max(p.y-ze,.0),di=.13/(f+.030);vec2 w=vec2((p.x-.5)*asp*di*1.6+def*1.35,di);
 vec4 a=texture2D(W,vec2(w.x*.35+w.y*.22,w.y*1.15)*.62);float ri=(a.g-.5)*.9;float gr=texture2D(N,w*1.9).a;
 float ca=min(texture2D(N,w*.40+vec2(T*.010,T*.006)).b,texture2D(N,w*.46+vec2(-T*.008,T*.009)+.4).b);
 vec3 s=mix(vec3(1.,.84,.60),vec3(1.,.74,.26),dore)*(.82+ri*.52+gr*.08);
 float jour=1.-.82*nuit;s*=mix(e1,vec3(1.),.80+.16*dore)*jour;float pe=texture2D(N,w*2.3+.13).a*texture2D(N,w*.9+vec2(T*.004,0.)).r;s+=vec3(1.,.86,.42)*smoothstep(.60,.80,pe)*dore*1.1;s+=mix(e1,vec3(1.,.97,.85),.72)*ca*(.55*(1.-nuit)*(1.-.6*nuages)+.10);
 return s;}
void main(){asp=R.x/R.y;vec2 p=v;float px=1./R.y;
 float u=clamp(p.x,0.,1.)*(NB-1.),iu=floor(u),fu=u-iu;
 vec2 h0=d2(lig(iu,.125)),h1=d2(lig(iu+1.,.125)),en=d2(lig(iu,.625))-plong;
 float X=p.x*asp;
 float on=(sin(X*24.+T*1.5)*.0017+sin(X*10.5-T*.95)*.0026+sin(X*43.+T*2.3)*.0009)*(1.+vent*.8+alerte*1.3);
 float F=mix(h0.x,h1.x,fu)+on-plong,Fb=mix(h0.y,h1.y,fu)+on*.6-plong,Fl=d2(lig(iu,.375)).x-plong,ze=zero;
 float pt=(h1.x-h0.x)*(NB-1.)/asp,co=1./sqrt(1.+pt*pt);
 float dv=p.y-F,dp=dv<0.?min(dv*co,p.y-en.x-on):max(dv*co,p.y-en.y-on); // distance au bord, droit sur la courbe et bornée par ses voisins
 float hh=hz-plong;vec3 c;
 if(dv<0.){vec2 pp=vec2(p.x,p.y+plong);
  c=pp.y<hz?ciel(pp):mer(pp);
  if(pp.y>hz)c*=1.-.30*exp(dp/.016)*(1.-.4*nuit);
  if(p.y>ze){vec3 s=vec3(.88,.77,.56)*(.75+.3*texture2D(N,vec2(X*3.,p.y*9.)).r)*(1.-.75*nuit);c=mix(s,vec3(.9,.25,.2),.35*alerte);}
 }else{
  float e=max(p.y-Fl,dp*.55);float fo=ze-p.y;
  float ab=1.-exp(-e*6.6),pr=1.-exp(-max(e+prof*1.1-.08,0.)*2.9);
  vec3 ea=mix(e1*.82,e2*.92,ab);ea=mix(ea,cF,pr);ea*=.93+.14*texture2D(N,vec2(X*.55+T*.004,p.y*.8)).r;
  // rayons de lumière
  float in1=(sol.x-.5)*.9*step(0.,sol.z);float ax=X+(p.y-Fl)*(.28-in1);
  float ra=texture2D(N,vec2(ax*.42+T*.0035,.13+T*.0021)).r*texture2D(N,vec2(ax*1.25-T*.006,.67)).g;ra=smoothstep(.17,.40,ra);
  float lu=(1.-.86*nuit)*(1.-.55*nuages)*exp(-prof*3.);
  ea+=mix(cS,e1,.62)*ra*exp(-e*3.0)*.42*lu;vec3 eau=ea;
  // récifs au loin, en transparence
  for(int i=0;i<2;i++){float fi=float(i);float xx=X*(.75+fi*.55)+def*(.45+fi*.45)+fi*3.7;float hr=(.030+.115*texture2D(N,vec2(xx*.31,.31+fi*.4)).r*texture2D(N,vec2(xx*.31,.31+fi*.4)).r*2.+.030*texture2D(N,vec2(xx*1.9,.8)).g)*(1.-fi*.30);float dr=p.y-(ze-hr+.022);
   vec3 rc=mix(ea,cF,.30+fi*.26);rc+=e1*.10*texture2D(N,vec2(xx*2.4,p.y*5.)).r*lu;ea=mix(ea,rc,smoothstep(0.,.006,dr)*(.62+fi*.14));}
  c=ea;
  // sable du fond (0 €), éclairé par la surface
  if(p.y>ze){float f=p.y-ze;vec3 s=sable(p,ze);float br=exp(-f*17.);float ob=1.-exp(-max(ze-Fl,0.)*1.0-prof*2.4);s=mix(s,mix(e2,cF,.4),ob*mix(.56,.26,dore));c=mix(s,mix(eau,ea,.45),br*.90);}
  else c+=e1*.10*exp(-fo*16.)*lu;
  // particules
  vec2 g=vec2(X*34.+sin(T*.25+p.y*7.)*.5+def*26.,p.y*34.+T*.22);vec2 gi=floor(g),gf=fract(g)-.5;vec4 al=texture2D(N,(gi+.5)/256.);float bu=(1.-smoothstep(.02,.10,length(gf-(al.rg-.5)*.7)))*step(.90,al.a);c+=vec3(.7,.95,1.)*bu*.20*(1.-.5*nuit);
  // fourchette basse après aujourd'hui
  if(p.x>now&&fut>0.){float dansB=step(p.y,Fb);float ha=smoothstep(.40,.60,abs(fract((p.x*R.x+p.y*R.y)/(R.y*.0135))-.5)*2.);c=mix(c,mix(e1,vec3(1.),.45),dansB*(.10+.07*ha)*fut);
   float tr=(1.-smoothstep(.0008,.0016+.6*px,abs(p.y-Fb)*co))*step(.45,fract(p.x*R.x/(R.y*.0090)))*step(F+4.*px,Fb);c=mix(c,vec3(1.,.72,.62),tr*.92*fut);}
  // caustiques sous la surface
  float cs=min(texture2D(N,vec2(X*.9+T*.012,p.y*1.5-T*.010)).b,texture2D(N,vec2(X*.8-T*.011,p.y*1.3+T*.013)+.37).b);c+=mix(e1,vec3(1.),.45)*cs*exp(-e*8.)*.30*lu;
  // lumière prise dans l'arête
  c+=mix(e1,vec3(1.),.30)*exp(-dp/.009)*(.34-.14*nuit);c+=vec3(.20,.85,1.)*nuit*exp(-dp/.020)*(.16+.22*texture2D(N,vec2(X*3.+T*.02,.4)).r);
 }
 // écume et arête
 float ec=texture2D(N,vec2(X*2.6+T*.013,dp*9.+.2)).r*.55+texture2D(N,vec2(X*8.-T*.02,dp*22.)).g*.45;
 float ra2=clamp(abs(pt)*.22,0.,1.);float la=.0055+.010*ra2+.004*vent;
 float mo=(1.-smoothstep(0.,la,abs(dp-la*.25)))*smoothstep(.44,.60,ec+.10*ra2);
 float ar=(1.-smoothstep(.4*px,2.3*px+.0010,abs(dp)));
 vec3 bo=mix(vec3(.97,1.,1.),vec3(1.,.42,.34),alerte*.9)*(1.-.22*nuit);
 if(F>-.02)c=mix(c,bo,clamp(ar*.92+mo*.50*(1.-.35*nuit),0.,1.));
 // pluie
 if(pluie>.02&&dv<0.){vec2 g=vec2(p.x*R.x/R.y*150.+p.y*22.,p.y*8.+T*6.5);float g1=texture2D(N,(floor(g)+.5)/256.).a;c+=vec3(.75,.84,.92)*step(.955-.06*pluie,g1)*(1.-smoothstep(.0,.5,abs(fract(g.x)-.5)))*.17*pluie;}
 c+=(texture2D(N,v*R/256.+fract(T*7.13)).a-.5)*.014;
 gl_FragColor=vec4(c,1.);}`;
  const VE =
    'attribute vec4 a;uniform vec2 R;uniform float T,al,dpr,pl;varying float o;varying vec3 k;void main(){gl_Position=vec4(a.x*2.-1.,1.-(a.y-pl)*2.,0.,1.);float m=a.z;gl_PointSize=max(1.5,(5.6-m*1.05))*dpr*.62;o=al*clamp(1.30-m*.22,.16,1.)*(.76+.24*sin(T*(2.+fract(a.x*91.7)*3.)+a.x*400.));k=mix(vec3(.70,.82,1.),vec3(1.,.82,.62),clamp(a.w*.7,0.,1.));}';
  const FE =
    'precision mediump float;varying float o;varying vec3 k;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);gl_FragColor=vec4(k,1.)*o*((1.-smoothstep(.05,.22,d))+.30*(1.-smoothstep(.1,.5,d)));}';
  // couleurs du ciel et de l'eau selon la hauteur du soleil (en degrés)
  const K = [
    // el, haut, bas, soleil, eau claire, eau profonde, fond
    [-18, '030817', '0b1c38', '000000', '0e5a72', '062a40', '020a15'],
    [-11, '0a1440', '31306a', '2a1a30', '10607a', '082f48', '020b18'],
    [-6, '16296a', 'a8557f', 'ff6f55', '18798f', '0a3e59', '03101e'],
    [-1, '27498f', 'f58a63', 'ff8a4a', '269aa6', '0c5573', '03182b'],
    [4, '3a74b8', 'ffb87c', 'ffb060', '30b6b6', '0d6684', '041d33'],
    [11, '2a78c4', 'e6dcc8', 'ffe0a0', '30cbc2', '0e7a9a', '05233b'],
    [24, '1566bd', 'a4d8ef', 'fff0cc', '27c4ba', '0b7a9e', '05273f'],
    [70, '1059b2', '97d3f0', 'fff8e2', '2bcdbf', '0b80a6', '052a44']
  ];
  const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255),
    KC = K.map((k) => [k[0]].concat(k.slice(1).map(hex)));
  const mixe = (a, b, f) => a + (b - a) * f;
  function teintes(el) {
    let i = 0;
    while (i < KC.length - 2 && el > KC[i + 1][0]) i++;
    const f = Math.max(0, Math.min(1, (el - KC[i][0]) / (KC[i + 1][0] - KC[i][0])));
    return KC[i].slice(1).map((c, j) => c.map((x, z) => mixe(x, KC[i + 1][j + 1][z], f)));
  }
  // ---- deux textures fabriquées au démarrage : bruits (N) et houle (W), toutes deux raccordables
  let graine = 7;
  const alea = () => {
    graine = (graine * 1664525 + 1013904223) >>> 0;
    return graine / 4294967296;
  };
  function bruits() {
    const S = 256,
      o = new Uint8Array(S * S * 4),
      perl = (per, g) => {
        // bruit de Perlin périodique, une octave
        const G = new Float32Array(per * per * 2);
        for (let i = 0; i < per * per; i++) {
          const a = g() * 6.28318;
          G[i * 2] = Math.cos(a);
          G[i * 2 + 1] = Math.sin(a);
        }
        const r = new Float32Array(S * S),
          k = per / S;
        for (let y = 0; y < S; y++) {
          const fy = y * k,
            iy = Math.floor(fy),
            ty = fy - iy,
            sy = ty * ty * ty * (ty * (ty * 6 - 15) + 10),
            y1 = (iy + 1) % per;
          for (let x = 0; x < S; x++) {
            const fx = x * k,
              ix = Math.floor(fx),
              tx = fx - ix,
              sx = tx * tx * tx * (tx * (tx * 6 - 15) + 10),
              x1 = (ix + 1) % per,
              a = (iy * per + ix) * 2,
              b = (iy * per + x1) * 2,
              c = (y1 * per + ix) * 2,
              d = (y1 * per + x1) * 2;
            const n0 = G[a] * tx + G[a + 1] * ty,
              n1 = G[b] * (tx - 1) + G[b + 1] * ty,
              n2 = G[c] * tx + G[c + 1] * (ty - 1),
              n3 = G[d] * (tx - 1) + G[d + 1] * (ty - 1);
            r[y * S + x] = mixe(mixe(n0, n1, sx), mixe(n2, n3, sx), sy);
          }
        }
        return r;
      };
    const fbm = (p0, oc) => {
      const r = new Float32Array(S * S);
      let a = 1,
        p = p0;
      for (let k = 0; k < oc; k++) {
        const l = perl(p, alea);
        for (let i = 0; i < r.length; i++) r[i] += l[i] * a;
        a *= 0.52;
        p *= 2;
      }
      let mn = 9,
        mx = -9;
      for (let i = 0; i < r.length; i++) {
        if (r[i] < mn) mn = r[i];
        if (r[i] > mx) mx = r[i];
      }
      for (let i = 0; i < r.length; i++) r[i] = (r[i] - mn) / (mx - mn);
      return r;
    };
    const r1 = fbm(4, 5),
      r2 = fbm(8, 4),
      Q = 9,
      P = [];
    for (let i = 0; i < Q * Q; i++) P.push([alea(), alea()]);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const i = y * S + x,
          fx = (x / S) * Q,
          fy = (y / S) * Q,
          ix = Math.floor(fx),
          iy = Math.floor(fy);
        let a = 9,
          b = 9;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const c = P[((iy + dy + Q) % Q) * Q + ((ix + dx + Q) % Q)],
              ux = ix + dx + c[0] - fx,
              uy = iy + dy + c[1] - fy,
              d = Math.sqrt(ux * ux + uy * uy);
            if (d < a) {
              b = a;
              a = d;
            } else if (d < b) b = d;
          }
        o[i * 4] = r1[i] * 255;
        o[i * 4 + 1] = r2[i] * 255;
        o[i * 4 + 2] = Math.pow(1 - Math.min(1, b - a), 5) * 255;
        o[i * 4 + 3] = alea() * 255;
      }
    return o;
  }
  function houle() {
    const S = 256,
      o = new Uint8Array(S * S * 4),
      H = new Float32Array(S * S),
      X = new Float32Array(S * S),
      Y = new Float32Array(S * S),
      T = 2 * Math.PI;
    for (let k = 0; k < 34; k++) {
      const m = 2 + Math.floor(Math.pow(alea(), 1.6) * 21),
        an = (alea() - 0.5) * 2.3 + Math.PI / 2,
        kx = Math.round(m * Math.cos(an)),
        ky = Math.round(m * Math.sin(an)),
        kk = Math.hypot(kx, ky);
      if (kk < 1) continue;
      const a = 1 / Math.pow(kk, 1.15),
        ph = alea() * T;
      const sx = [],
        cx = [],
        sy = [],
        cy = [];
      for (let i = 0; i < S; i++) {
        sx.push(Math.sin((T * kx * i) / S));
        cx.push(Math.cos((T * kx * i) / S));
        sy.push(Math.sin((T * ky * i) / S + ph));
        cy.push(Math.cos((T * ky * i) / S + ph));
      }
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const i = y * S + x,
            s = sx[x] * cy[y] + cx[x] * sy[y],
            c = cx[x] * cy[y] - sx[x] * sy[y];
          H[i] += a * s;
          X[i] += a * kx * c;
          Y[i] += a * ky * c;
        }
    }
    let mh = 0,
      mp = 0;
    for (let i = 0; i < S * S; i++) {
      mh = Math.max(mh, Math.abs(H[i]));
      mp = Math.max(mp, Math.abs(X[i]), Math.abs(Y[i]));
    }
    for (let i = 0; i < S * S; i++) {
      o[i * 4] = 127.5 + (X[i] / mp) * 127;
      o[i * 4 + 1] = 127.5 + (Y[i] / mp) * 127;
      o[i * 4 + 2] = 127.5 + (H[i] / mh) * 127;
      o[i * 4 + 3] = 255;
    }
    return o;
  }
  const NOMS = [
    'R',
    'T',
    'D',
    'N',
    'W',
    'hz',
    'nuit',
    'nuages',
    'pluie',
    'zero',
    'now',
    'sel',
    'plong',
    'def',
    'alerte',
    'vent',
    'pha',
    'prof',
    'fut',
    'dore',
    'sol',
    'lun',
    'cH',
    'cB',
    'cS',
    'e1',
    'e2',
    'cF'
  ];
  let gl,
    cv,
    prog,
    pet,
    U = {},
    UE = {},
    tampon,
    bufE,
    nbE = 0,
    tex,
    texN,
    texW,
    BR = null,
    HO = null,
    raf = 0,
    dernier = 0,
    q = 1,
    qmax = 1,
    lents = 0,
    vites = 0,
    vue = true,
    calme = false,
    temps = 0,
    pret = false,
    surImage = null,
    lenteur = null,
    avant = null,
    repos = 0,
    sale = true,
    bouge = false,
    perte = 0;
  const px = new Uint8Array(NB * 16);
  const E = {
      hz: 0.4,
      nuit: 0,
      nuages: 0.35,
      pluie: 0,
      vent: 0.3,
      zero: 0.88,
      now: 0.4,
      sel: 0.4,
      plong: 0,
      def: 0,
      prof: 0,
      fut: 1,
      dore: 0,
      alerte: 0,
      vraies: 1,
      sol: [0.5, 0.2, 0.5],
      lun: [0.2, 0.2, 0],
      pha: 0.5,
      c: teintes(28)
    },
    C = Object.assign({}, E);
  const DOUX = {hz: 9, nuit: 2, nuages: 1.5, pluie: 1.5, vent: 1.5, alerte: 3, fut: 6, dore: 2.5, vraies: 3},
    SEC = ['now', 'sel', 'plong', 'def', 'prof', 'zero', 'pha'];
  function comp(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('mer : ' + gl.getShaderInfoLog(s));
    return s;
  }
  function lier(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, comp(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, comp(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('mer : ' + gl.getProgramInfoLog(p));
    return p;
  }
  function texture(unite, l, h, d, rep) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unite);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, l, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, rep ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, rep ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
    if (rep) {
      gl.generateMipmap(gl.TEXTURE_2D);
      const x = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(6, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    return t;
  }
  function initGL() {
    gl = cv.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false
    });
    if (!gl) return false;
    prog = lier(VS, FS);
    pet = lier(VE, FE);
    NOMS.forEach((k) => {
      U[k] = gl.getUniformLocation(prog, k);
    });
    ['R', 'T', 'al', 'dpr', 'pl'].forEach((k) => {
      UE[k] = gl.getUniformLocation(pet, k);
    });
    tampon = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    bufE = gl.createBuffer();
    if (!BR) {
      graine = 7;
      BR = bruits();
      HO = houle();
    }
    texN = texture(1, 256, 256, BR, true);
    texW = texture(2, 256, 256, HO, true);
    tex = texture(0, NB, 4, px, false);
    return true;
  }
  function taille() {
    const d = Math.min(window.devicePixelRatio || 1, 2) * q,
      w = Math.max(2, Math.round(cv.clientWidth * d)),
      h = Math.max(2, Math.round(cv.clientHeight * d));
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    gl.viewport(0, 0, cv.width, cv.height);
  }
  const enc = (v, i) => {
    const x = Math.max(0, Math.min(1, (v + 0.1) / 1.2)) * 255,
      a = Math.floor(x);
    px[i] = a;
    px[i + 1] = Math.round((x - a) * 255);
  };
  const lis = new Float32Array(NB),
    lis2 = new Float32Array(NB);
  function flou(src, r) {
    // trois passages de moyenne glissante : courbe adoucie, pour la couleur de l'eau
    let a = src,
      b = lis;
    for (let p = 0; p < 3; p++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += a[Math.max(0, Math.min(NB - 1, k))];
      for (let i = 0; i < NB; i++) {
        b[i] = s / (2 * r + 1);
        s += a[Math.min(NB - 1, i + r + 1)] - a[Math.max(0, i - r)];
      }
      a = b;
      b = b === lis ? lis2 : lis;
    }
    return a;
  }
  function hauteurs(f, fb) {
    const l = flou(f, Math.round(NB * 0.028)),
      w = Math.max(4, Math.min(60, Math.round(NB * 0.02 * (cv ? cv.clientHeight / Math.max(1, cv.clientWidth) : 1))));
    for (let i = 0; i < NB; i++) {
      let mn = 9,
        mx = -9;
      for (let k = Math.max(0, i - w), z = Math.min(NB - 1, i + w); k <= z; k++) {
        if (f[k] < mn) mn = f[k];
        if (f[k] > mx) mx = f[k];
      }
      enc(f[i], i * 4);
      enc(fb[i], i * 4 + 2);
      enc(l[i], (NB + i) * 4);
      enc(mn, (NB * 2 + i) * 4);
      enc(mx, (NB * 2 + i) * 4 + 2);
    }
    sale = true;
    reveiller();
  }
  function image(t) {
    raf = 0;
    if (!vue || document.hidden) {
      dernier = 0;
      return;
    }
    // au repos, 30 images par seconde suffisent
    if (dernier && !calme && performance.now() - repos > 6000 && t - dernier < 30) {
      raf = requestAnimationFrame(image);
      return;
    }
    const duree = dernier ? (t - dernier) / 1000 : 0,
      dt = duree ? Math.min(duree > 0.25 ? 0.25 : 0.1, duree) : 0.016;
    dernier = t;
    if (!calme) temps += dt;
    const encore = avant ? avant(dt, temps) : false;
    dessiner(dt);
    if (encore) bouge = true;
    if (surImage) surImage(temps, dt);
    if (performance.now() - repos < 6000 || duree > 0.1) {
      if (dt > 0.024) {
        lents += lenteur ? lenteur(duree, q <= 0.42) : 1;
        vites = 0;
      } else {
        vites++;
        if (lents) lents -= 0.25;
      }
      if (lents > 14 && q > 0.42) {
        q = Math.max(0.42, q * (duree > 0.25 ? 0.4 : 0.8));
        lents = 0;
      } else if (vites > 400 && q < qmax) {
        q = Math.min(qmax, q * 1.15);
        vites = 0;
      }
    }
    if (!calme || bouge) raf = requestAnimationFrame(image);
  }
  function dessiner(dt) {
    bouge = false;
    for (const k in DOUX) {
      const f = calme ? 1 : 1 - Math.exp(-dt * DOUX[k]),
        d = E[k] - C[k];
      if (Math.abs(d) > 0.0015) {
        C[k] += d * f;
        bouge = true;
      } else C[k] = E[k];
    }
    SEC.forEach((k) => {
      C[k] = E[k];
    });
    const fc = calme ? 1 : 1 - Math.exp(-dt * 2.2);
    C.sol = C.sol.map((x, i) => mixe(x, E.sol[i], fc));
    C.lun = C.lun.map((x, i) => mixe(x, E.lun[i], fc));
    C.c = C.c.map((a, i) =>
      a.map((x, j) => {
        const y = mixe(x, E.c[i][j], fc);
        if (Math.abs(E.c[i][j] - x) > 0.003) bouge = true;
        return y;
      })
    );
    taille();
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (sale) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NB, 4, gl.RGBA, gl.UNSIGNED_BYTE, px);
      sale = false;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texN);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, texW);
    gl.uniform1i(U.D, 0);
    gl.uniform1i(U.N, 1);
    gl.uniform1i(U.W, 2);
    gl.uniform2f(U.R, cv.width, cv.height);
    gl.uniform1f(U.T, temps);
    ['hz', 'nuit', 'nuages', 'pluie', 'zero', 'now', 'sel', 'plong', 'def', 'alerte', 'vent', 'pha', 'prof', 'fut', 'dore'].forEach((k) => {
      if (U[k]) gl.uniform1f(U[k], C[k]);
    });
    gl.uniform3fv(U.sol, C.sol);
    gl.uniform3fv(U.lun, C.lun);
    ['cH', 'cB', 'cS', 'e1', 'e2', 'cF'].forEach((k, i) => gl.uniform3fv(U[k], C.c[i]));
    gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (nbE && C.nuit * C.vraies > 0.03 && C.plong < C.hz) {
      gl.useProgram(pet);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform2f(UE.R, cv.width, cv.height);
      gl.uniform1f(UE.T, calme ? 0 : temps);
      gl.uniform1f(UE.pl, C.plong);
      gl.uniform1f(UE.al, C.vraies * C.nuit * (1 - 0.75 * C.nuages * C.nuages) * (1 - C.pluie));
      gl.uniform1f(UE.dpr, cv.width / Math.max(1, cv.clientWidth));
      gl.bindBuffer(gl.ARRAY_BUFFER, bufE);
      const e = gl.getAttribLocation(pet, 'a');
      gl.enableVertexAttribArray(e);
      gl.vertexAttribPointer(e, 4, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, nbE);
    }
  }
  function reveiller() {
    repos = performance.now();
    if (pret && !raf && vue && !document.hidden) raf = requestAnimationFrame(image);
  }
  // la hauteur est vraie ; de gauche à droite, le soleil reste dans le tiers droit pour ne jamais passer derrière le chiffre
  const RD = Math.PI / 180,
    haut = (el, hz) => hz * (1 - 0.84 * Math.sin(el * RD)),
    cote = (az, el) => Math.sin(az * RD) * Math.cos(el * RD);
  const xAz = (az) => 0.5 + az / 156,
    yEl = (el, hz) => hz * (1 - el / 74);
  function ciel(t, lat, lon, meteo) {
    // place les astres et choisit les couleurs
    const A = window.ASTRES;
    if (!A) return null;
    const s = A.soleil(t, lat, lon),
      l = A.lune(t, lat, lon),
      hz = E.hz,
      jr = Math.max(0, Math.min(1, (s.el + 6) / 10)),
      ps = [0.8 + 0.1 * cote(s.az, s.el), haut(s.el, hz)],
      pl = [mixe(0.78 + 0.1 * cote(l.az, l.el), 0.15, jr), haut(l.el, hz)];
    E.sol = [ps[0], ps[1], s.el / 40];
    E.lun = [pl[0], pl[1], l.el > 0.5 ? 1 : 0];
    E.pha = l.phase;
    E.nuit = Math.max(0, Math.min(1, (-s.el - 1) / 11));
    E.c = teintes(s.el);
    if (meteo) {
      if (meteo.nuages != null) E.nuages = Math.max(0.12, meteo.nuages);
      if (meteo.pluie != null) E.pluie = meteo.pluie;
      if (meteo.vent != null) E.vent = meteo.vent;
      const g = E.pluie * 0.55 + Math.max(0, E.nuages - 0.7) * 0.7;
      if (g > 0)
        E.c = E.c.map((c, i) => {
          const m = (c[0] + c[1] + c[2]) / 3;
          return c.map((x) => mixe(x, m * (i < 2 ? 0.92 : 0.8), Math.min(0.75, g * (i < 2 ? 1 : 0.55))));
        });
    }
    if (gl) {
      const et = A.etoiles(t, lat, lon),
        a = new Float32Array(et.length * 4);
      nbE = 0;
      et.forEach((e) => {
        const x = xAz(e.az),
          y = yEl(e.el, hz);
        if (x < -0.02 || x > 1.02 || y < -0.02 || y > hz - 0.012) return;
        a[nbE * 4] = x;
        a[nbE * 4 + 1] = y;
        a[nbE * 4 + 2] = Math.max(0, e.mag);
        a[nbE * 4 + 3] = e.bv;
        nbE++;
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, bufE);
      gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW);
    }
    return {soleil: s, lune: l};
  }
  window.MER = {
    NB,
    E,
    C,
    teintes,
    ciel,
    hauteurs,
    reveiller,
    textures() {
      if (!BR) {
        graine = 7;
        BR = bruits();
        HO = houle();
      }
      return [BR, HO];
    }, // bruits et houle, prêtés à l'île
    monter(canvas, o) {
      cv = canvas;
      o = o || {};
      calme = !!o.calme;
      lenteur = o.lenteur || null;
      surImage = o.surImage || null;
      avant = o.avant || null;
      try {
        pret = initGL();
      } catch (e) {
        console.warn(e.message);
        pret = false;
      }
      if (pret) {
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          if (cv !== canvas) return; // la mer est passée sur une autre toile
          pret = false;
          clearTimeout(perte);
          perte = setTimeout(() => {
            if (!pret && o.perdu) o.perdu();
          }, 4000);
        });
        canvas.addEventListener('webglcontextrestored', () => {
          if (cv !== canvas) return;
          try {
            clearTimeout(perte);
            pret = initGL();
            sale = true;
            reveiller();
          } catch (e) {}
        });
        document.addEventListener('visibilitychange', () => {
          dernier = 0;
          if (!document.hidden) reveiller();
        });
      }
      return pret;
    },
    poser(o) {
      Object.assign(E, o);
      reveiller();
    },
    tout() {
      for (const k in E) C[k] = Array.isArray(E[k]) ? E[k].slice() : E[k];
    }, // sans transition
    visible(v) {
      vue = v;
      dernier = 0;
      if (v) reveiller();
    },
    calmer(v) {
      calme = v;
      reveiller();
    },
    finesse: () => q,
    pret: () => pret,
    temps: () => temps,
    onde(x, larg, haut) {
      const X = (x * larg) / haut,
        k = 1 + C.vent * 0.8 + C.alerte * 1.3;
      return (
        (Math.sin(X * 24 + temps * 1.5) * 0.0017 + Math.sin(X * 10.5 - temps * 0.95) * 0.0026 + Math.sin(X * 43 + temps * 2.3) * 0.0009) * k
      );
    },
    une(t) {
      temps = t;
      if (avant) avant(0.016, temps);
      if (pret) dessiner(0.016);
      if (surImage) surImage(temps, 0.016);
    } // une image exacte (tests, captures)
  };
})();
