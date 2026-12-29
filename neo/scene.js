'use strict';
/* Les outils du dessin en relief (WebGL 1, sans bibliothèque) : le ciel, la pluie, les lumières, les ombres et le calcul du point de vue.
   Ils servent à la cité du film « Tes trois ans » (neo/cite.js). */
(function () {
  const {tan, hypot} = Math;
  const OMBRE = 1024;

  /* ---------- les programmes ---------- */
  const COMMUN = `precision highp float;
uniform vec3 cH,cB,cS,e1,e2,cF,uSol,uLun,uL,uD,uO;
uniform float T,nuit,orage,nua,lune;
uniform sampler2D N;
float nue(vec2 q){return texture2D(N,q*.085+vec2(T*.0009,0.)).r*.66+texture2D(N,q*.27+vec2(T*.0016,.37)).g*.34;}
vec3 gris(vec3 c){return mix(c,vec3(dot(c,vec3(.34)))*vec3(.70,.78,.86),orage*.78);}
vec3 ciel0(vec3 d){float h=clamp(d.y,0.,1.),i=1.-h;
 vec3 c=mix(cH*mix(.78,1.,i*i),cB,pow(i,6.));
 float s=max(dot(d,uSol),0.),bas=(1.-smoothstep(.0,.34,uSol.y)),vis=smoothstep(-.16,.03,uSol.y)*(1.-orage*.9);
 c+=cS*vis*(pow(s,7.)*.10+pow(s,34.)*(.14+.30*bas)+pow(s,260.)*.40);
 c+=cS*bas*vis*pow(i,13.)*(.05+.24*pow(max(dot(normalize(d.xz+1e-5),normalize(uSol.xz+1e-5)),0.),4.));
 float m=max(dot(d,uLun),0.);c+=vec3(.42,.52,.72)*(pow(m,70.)*.30+pow(m,500.)*.35)*nuit*lune;
 return gris(c);}
`;
  const FOMBRE = `
uniform sampler2D OMB;uniform float omb;varying vec3 vO;
float dep(vec2 u){return dot(texture2D(OMB,u),vec4(1.,1./255.,1./65025.,1./16581375.));}
float ombre(float ndl){if(omb<.5)return 1.;vec3 o=vO*.5+.5;if(o.x<.01||o.x>.99||o.y<.01||o.y>.99||o.z>.999)return 1.;
 float b=.0012+.0042*(1.-ndl),p=1./${OMBRE}.;o.z-=b;
 return (step(o.z,dep(o.xy+p*vec2(-.8,-.3)))+step(o.z,dep(o.xy+p*vec2(.3,-.8)))+step(o.z,dep(o.xy+p*vec2(.8,.3)))+step(o.z,dep(o.xy+p*vec2(-.3,.8))))*.25;}
vec3 profond(vec3 c,float d,float inc,vec3 li){ // ce que l'eau laisse passer
 float l=d*(1.+.55/max(inc,.22));vec3 tr=exp(-l*vec3(.200,.052,.040));vec3 eau=mix(e2,e1,exp(-d*.115));eau=mix(eau,mix(e2,cF,.55),smoothstep(14.,64.,d));return c*tr+eau*(1.-tr)*li;}
`;
  const VCIEL = 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}';
  const FCIEL =
    COMMUN +
    `uniform vec3 bX,bY,bZ;uniform float phase;varying vec2 v;
void main(){vec3 d=normalize(bZ+v.x*bX+v.y*bY);vec3 c;
 if(d.y<0.){c=ciel0(normalize(vec3(d.x,0.,d.z)));gl_FragColor=vec4(c,1.);return;}
 c=ciel0(d);float vi=1.-orage;
 float a=dot(d,uSol);c=mix(c,vec3(1.,.985,.93)*1.1,smoothstep(.99952,.99966,a)*vi);
 if(lune>.5){vec3 r=normalize(cross(vec3(0.,1.,0.),uLun)),u=cross(uLun,r);float R0=.034;vec2 m=vec2(dot(d,r),dot(d,u))/R0;float q=dot(m,m);
  if(q<1.1&&dot(d,uLun)>0.){float z=sqrt(max(0.,1.-q)),an=(phase-.5)*6.28318;float li=smoothstep(-.10,.16,-m.x*sin(an)+z*cos(an)),cr=.74+.42*texture2D(N,m*.17+.31).r;c=mix(c,vec3(1.,.985,.92)*cr,li*(.30+.70*nuit)*(1.-smoothstep(.92,1.06,sqrt(q)))*vi);}}
 vec2 p=d.xz/(d.y+.09);float dn=nue(p),se=mix(.655,.36,nua),cv=smoothstep(se,se+.20,dn)*smoothstep(-.005,.09,d.y);
 vec2 vs=normalize(uD.xz+1e-4);float om=clamp((dn-nue(p+vs*.5))*3.2+.55,0.,1.);
 vec3 cl=mix(mix(cH,cB,.55)*.92+.10,vec3(.96)+cS*.10,om);cl=mix(cl,cl*mix(vec3(1.),cS*1.25+.25,.85),(1.-smoothstep(.02,.36,uSol.y))*(1.-nuit));
 cl*=1.-.80*nuit;cl+=vec3(.16,.20,.30)*nuit*om*(.25+lune*.75);cl=mix(cl,mix(vec3(.24,.29,.35),vec3(.50,.56,.62),om)*(1.-.72*nuit),orage);
 c=mix(c,cl,cv*(.92-.22*(1.-smoothstep(.02,.16,d.y))));
 c+=(texture2D(N,gl_FragCoord.xy/256.+fract(T*7.13)).a-.5)*.012;gl_FragColor=vec4(c,1.);}`;
  const FPROF =
    'precision highp float;void main(){vec4 e=fract(vec4(1.,255.,65025.,16581375.)*gl_FragCoord.z);gl_FragColor=e-e.yzww*vec4(1./255.,1./255.,1./255.,0.);}';
  const VLUM =
    'attribute vec4 a;attribute vec4 aC;uniform mat4 VP;uniform float ech;varying vec4 k;void main(){vec4 p=VP*vec4(a.xyz,1.);p.z-=.004*p.w;gl_Position=p;gl_PointSize=clamp(a.w*ech/p.w,2.,220.);k=aC;}';
  const FLUM =
    'precision mediump float;varying vec4 k;void main(){float d=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-d);gl_FragColor=vec4(k.rgb*k.a*(g*g*g*.9+(1.-smoothstep(.0,.16,d))*.9),0.);}';
  const FPLUIE = `precision highp float;varying vec2 v;uniform sampler2D N;uniform float T,orage,asp;
void main(){vec2 u=v*.5+.5;float q=0.;for(int i=0;i<2;i++){float f=1.+float(i)*.7;vec2 g=vec2(u.x*asp*120.*f+u.y*16.,u.y*6.*f+T*(5.6+float(i)));float h=texture2D(N,(floor(g)+.5)/256.).a;q+=step(.93,h)*(1.-smoothstep(.0,.5,abs(fract(g.x)-.5)))*(.20-.05*float(i));}gl_FragColor=vec4(vec3(.72,.82,.90)*q*orage,0.);}`;

  /* ---------- les matrices (colonnes d'abord) ---------- */
  const mul = (a, b) => {
    const r = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let l = 0; l < 4; l++)
        r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3];
    return r;
  };
  const nrm = (v) => {
      const l = hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    },
    crx = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    pts = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function regard(o, c, h) {
    const f = nrm([c[0] - o[0], c[1] - o[1], c[2] - o[2]]),
      r = nrm(crx(f, h || [0, 1, 0])),
      u = crx(r, f);
    return {
      m: new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -pts(r, o), -pts(u, o), pts(f, o), 1]),
      f,
      r,
      u
    };
  }
  const persp = (fy, a, n, f, tx, ty) => {
    const k = 1 / tan(fy / 2);
    return new Float32Array([k / a, 0, 0, 0, 0, k, 0, 0, -tx, -ty, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
  };
  const plate = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]);

  window.SCENE = {nrm, crx, mul, regard, persp, plate, GLSL: {COMMUN, FOMBRE, FPROF, VCIEL, FCIEL, VLUM, FLUM, FPLUIE}};
})();
