'use strict';
/* La scène de l'île : ciel, mer, relief, maquettes, ombres portées et lumières, dessinés par la puce graphique (WebGL 1, sans bibliothèque).
   SCENE.creer(canvas, relief, atelier) puis scene.dessiner(E). Le relief ne bouge jamais : c'est la mer (E.niv) qui monte ou descend. */
(function () {
  const {sin, cos, tan, sqrt, hypot, max, min, PI, round} = Math;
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
  const VSOL = `attribute vec3 aP;attribute vec3 aN;uniform mat4 VP,LP;uniform float niv;varying vec3 vP,vN,vO;
void main(){vec3 P=vec3(aP.x,aP.y-niv,aP.z);vP=P;vN=aN;vO=(LP*vec4(P,1.)).xyz;gl_Position=VP*vec4(P,1.);}`;
  const FSOL =
    COMMUN +
    FOMBRE +
    `uniform float carte,pix,vent,niv;uniform vec3 amb;uniform float nivs[10];uniform vec4 lampe;varying vec3 vP,vN;
void main(){vec3 V=uO-vP;float D=length(V);V/=D;float y=vP.y;vec3 gn=normalize(vN);
 vec4 b1=texture2D(N,vP.xz*.0061),b2=texture2D(N,vP.xz*.034+.3),b3=texture2D(N,vP.xz*.16);
 float pente=sqrt(max(0.,1.-gn.y*gn.y))/max(gn.y,.1);
 vec3 n=normalize(gn+vec3(b2.r-.5+(b3.r-.5)*.5,0.,b2.g-.5+(b3.g-.5)*.5)*.62*smoothstep(.8,7.,y));
 float ndl=max(dot(n,uD),0.),s=y>-7.?ombre(ndl):1.;s*=1.-.36*smoothstep(.48,.70,nue(vP.xz*.0075+uD.xz*3.))*(1.-nuit);
 vec3 li=uL*ndl*s+amb*(.62+.38*n.y)+vec3(.05,.045,.03)*(1.-n.y)*(1.-nuit);
 // les matières, de la plage au sommet
 float al=y+(b2.g-.5)*3.2+(b1.r-.5)*2.;
 vec3 sable=mix(vec3(.93,.80,.58),vec3(1.,.93,.77),b3.r*.7+b2.r*.3);
 vec3 herbe=mix(vec3(.50,.64,.24),vec3(.24,.50,.21),smoothstep(.32,.66,b1.r*.6+b2.r*.4))*(.84+.34*b3.r);
 vec3 foret=mix(vec3(.08,.29,.16),vec3(.19,.44,.19),smoothstep(.25,.75,b3.g));
 vec4 b4=texture2D(N,vec2((vP.x-vP.z)*.021,(y+niv)*.050));vec3 roche=mix(vec3(.37,.31,.28),vec3(.68,.59,.50),clamp(b4.r*.75+b3.g*.35+.16*sin((y+niv)*.95+b1.r*9.)-.05,0.,1.));
 vec3 m=mix(sable,herbe,smoothstep(2.2,4.6,al));
 m=mix(m,foret,smoothstep(.44,.60,b1.g*.62+b2.r*.38)*smoothstep(5.,11.,al));
 m=mix(m,roche,smoothstep(.84,1.22,pente+(b2.b-.15)*.35)*smoothstep(1.2,3.6,al));
 float d=-y,dr=d/max(pente,.035);vec3 c; // dr : distance au rivage, en mètres
 if(d<1.2)m*=mix(1.,.70,(1.-smoothstep(.0,1.1,y))*(1.-smoothstep(.0,.9,d)));
 if(d>0.){
  vec3 so=mix(sable,vec3(.30,.34,.26),smoothstep(.50,.66,b2.r*.55+b1.g*.45)*smoothstep(1.6,4.5,d)*(1.-smoothstep(12.,26.,d))*.85);
  float ca=min(texture2D(N,vP.xz*.030+vec2(T*.010,T*.006)).b,texture2D(N,vP.xz*.036+vec2(-T*.008,T*.009)+.4).b);
  so=so*li+mix(e1,vec3(1.,.97,.85),.72)*ca*exp(-d*.16)*(.62*(1.-nuit)*(1.-.7*orage)+.06)*s;
  vec3 lw=mix(vec3(1.),vec3(.52,.60,.70),nuit*.4)*(.62+.42*max(uD.y,0.)*(1.-nuit)+.05*s);c=profond(so,d,V.y,gris(lw));
 }else c=m*li;
 // l'écume : la vague qui lèche la plage, puis deux rouleaux qui arrivent
 float on=b2.r*2.6+b1.g*7.,am=.7+vent*1.1;
 float x0=.9*sin(T*.62+on*2.1)*am+.4;float e0=(1.-smoothstep(.0,1.5+vent,abs(dr-x0)))*step(-3.5,dr);
 float ph=fract(dr/9.+T*.075+(b2.r-.5)*.9+(b1.g-.5)*1.3);float e1b=(1.-smoothstep(.0,.13,abs(ph-.5)))*(1.-smoothstep(4.,19.,dr))*step(1.2,dr)*smoothstep(.36,.6,b1.r*.5+b2.g*.5);
 float ec=clamp(e0*.95+e1b*(.55+.4*vent),0.,1.)*smoothstep(.22,.58,b3.r*.6+b2.g*.5);
 c=mix(c,vec3(.97,1.,1.)*(amb*1.05+uL*.55*max(uD.y,.25)),ec*step(-3.5,dr)*(1.-smoothstep(24.,40.,dr)));
 // en vue du ciel : les courbes de niveau, une par palier
 if(carte>.01){float w=pix*D*1.5;for(int i=0;i<10;i++){float z=nivs[i]-900.;if(z>-800.){float q=abs(y-z)/max(pente,.02);float de=step(.42,fract((atan(vP.x,vP.z))*22.));float k=(1.-smoothstep(w*.5,w*1.5,q))*(y>0.?1.:.4+.6*de);c=mix(c,vec3(1.),k*carte*(y>0.?.92:.62));}}}
 // la lampe du phare et des maisons éclaire la terre autour
 if(lampe.w>0.){float q=length(vP-lampe.xyz);c+=m*vec3(1.,.72,.36)*lampe.w*exp(-q/16.)*nuit;}
 vec3 ho=ciel0(normalize(vec3(-V.x,0.,-V.z)));c=mix(c,ho,1.-exp(-D*D*5.5e-8));
 gl_FragColor=vec4(gris(c)*mix(1.,.90,orage),1.);}`;
  const VOBJ = `attribute vec4 aB,aP,aN,aC;uniform mat4 VP,LP;uniform float niv,S,T,vent;uniform vec4 dep;uniform vec2 rot;uniform vec3 teinte;
varying vec3 vP,vN,vO;varying vec4 vC;
void main(){vec3 p=aP.xyz,n=aN.xyz,P;float g=aN.w;vC=aC;
 if(g>.0135)p.y+=aP.w*1.25*sin(T*5.2+dep.x*.3);else if(g>.005){p.z+=sin(T*5.5-p.x*1.05)*p.x*.13*(.5+vent);p.y-=p.x*p.x*.012;vC.rgb*=teinte*(.86+.22*sin(T*5.5-p.x*1.05+1.));}
 if(dep.w>0.){p=vec3(p.x*rot.x+p.z*rot.y,p.y,p.z*rot.x-p.x*rot.y);n=vec3(n.x*rot.x+n.z*rot.y,n.y,n.z*rot.x-n.x*rot.y);P=dep.xyz+p*dep.w;}
 else{float f=aB.w,q=clamp((S-f*.985)/(f*.015+30.),0.,1.),k=q<=0.?0.:1.-pow(1.-q,3.)+.2*sin(q*3.1416)*q;P=vec3(aB.x,aB.y-niv,aB.z)+p*k;
  float b=aP.w*k*(.35+vent);P.x+=b*sin(T*1.35+P.z*.09+aB.x)*1.1;P.z+=b*cos(T*1.05+P.x*.08)*.7;}
 vP=P;vN=n;vO=(LP*vec4(P,1.)).xyz;gl_Position=VP*vec4(P,1.);}`;
  const FOBJ =
    COMMUN +
    FOMBRE +
    `uniform vec3 amb;varying vec3 vP,vN;varying vec4 vC;
void main(){vec3 V=uO-vP;float D=length(V);V/=D;vec3 n=normalize(vN);if(dot(n,V)<0.)n=-n;
 float ndl=dot(n,uD),s=ombre(max(ndl,0.));vec3 li=uL*(max(ndl,0.)*.92+max(-ndl,0.)*.16+.06)*mix(.12,1.,s)+amb*(.74+.36*n.y);
 vec3 c=vC.rgb*li;c+=vC.rgb*vec3(1.05,.86,.60)*vC.a*mix(.05,1.25,max(nuit,orage*.55));
 if(vP.y<0.)c=profond(c,-vP.y,V.y,vec3(1.-.6*nuit));
 vec3 ho=ciel0(normalize(vec3(-V.x,0.,-V.z)));c=mix(c,ho,1.-exp(-D*D*5.5e-8));gl_FragColor=vec4(gris(c),1.);}`;
  const FPROF =
    'precision highp float;void main(){vec4 e=fract(vec4(1.,255.,65025.,16581375.)*gl_FragCoord.z);gl_FragColor=e-e.yzww*vec4(1./255.,1./255.,1./255.,0.);}';
  const VMER = 'attribute vec3 aP;uniform mat4 VP;varying vec3 vP;void main(){vP=aP;gl_Position=VP*vec4(aP,1.);}';
  const FMER =
    COMMUN +
    `uniform sampler2D W;uniform float vent;varying vec3 vP;
void main(){vec3 V=uO-vP;float D=length(V);V/=D;vec2 w=vP.xz*.0105;float am=(.34+.85*vent)/(1.+D*.0007);
 vec4 a=texture2D(W,w*1.9+vec2(T*.009,T*.019)),b=texture2D(W,vec2(w.y,-w.x)*4.3+vec2(-T*.026,T*.015)),g=texture2D(W,w*.43+vec2(T*.003,T*.007));
 vec2 pe=((a.rg-.502)*.95+(b.gr-.502)*vec2(.62,-.62)+(g.rg-.502)*1.05)*am;
 vec3 n=normalize(vec3(-pe.x,1.,-pe.y)),r=reflect(-V,n);r.y=abs(r.y)+.004;
 float fr=min(.02+.98*pow(1.-max(dot(n,V),0.),5.),.94);
 vec3 ci=ciel0(r);float vis=smoothstep(-.05,.04,uSol.y)*(1.-orage);
 float sp=max(dot(r,uSol),0.);vec3 ecl=mix(cS,vec3(1.),.45)*vis*(pow(sp,1100.)*3.4+pow(sp,150.)*.34);
 float lp=max(dot(r,uLun),0.);ecl+=vec3(.80,.88,1.)*nuit*lune*(1.-orage)*(pow(lp,800.)*1.7+pow(lp,80.)*.15);
 ecl+=e1*max(0.,pe.y)*.34*(1.-nuit*.7);
 float mou=smoothstep(.62,.82,a.b*.55+b.b*.30+g.b*.2)*vent*vent*.55;ecl+=vec3(.9,.97,1.)*mou*(1.-.7*nuit);
 vec3 ho=ciel0(normalize(vec3(-V.x,0.,-V.z)));float f=1.-exp(-D*D*5.5e-8);
 vec3 c=mix(ci*fr+ecl,ho,f);float al=mix(fr,1.,f);gl_FragColor=vec4(gris(c)*mix(1.,.92,orage),al);}`;
  const VETO =
    'attribute vec4 a;uniform mat4 VP;uniform vec3 uO;uniform float T,al,dpr;varying float o;varying vec3 k;void main(){gl_Position=VP*vec4(uO+a.xyz*8000.,1.);float m=floor(a.w)/10.,c=fract(a.w);gl_PointSize=max(1.5,(5.6-m*1.05))*dpr*.62;o=al*clamp(1.30-m*.22,.16,1.)*(.76+.24*sin(T*(2.+fract(a.x*91.7)*3.)+a.x*400.));k=mix(vec3(.70,.82,1.),vec3(1.,.82,.62),c);}';
  const FETO =
    'precision mediump float;varying float o;varying vec3 k;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);gl_FragColor=vec4(k,1.)*o*((1.-smoothstep(.05,.22,d))+.30*(1.-smoothstep(.1,.5,d)));}';
  const VLUM =
    'attribute vec4 a;attribute vec4 aC;uniform mat4 VP;uniform float ech;varying vec4 k;void main(){vec4 p=VP*vec4(a.xyz,1.);p.z-=.004*p.w;gl_Position=p;gl_PointSize=clamp(a.w*ech/p.w,2.,220.);k=aC;}';
  const FLUM =
    'precision mediump float;varying vec4 k;void main(){float d=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-d);gl_FragColor=vec4(k.rgb*k.a*(g*g*g*.9+(1.-smoothstep(.0,.16,d))*.9),0.);}';
  const VRAY = 'attribute vec4 a;uniform mat4 VP;varying float k;void main(){k=a.w;gl_Position=VP*vec4(a.xyz,1.);}';
  const FRAY = 'precision mediump float;varying float k;uniform vec3 col;void main(){gl_FragColor=vec4(col*k*k,0.);}';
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

  /* ---------- la scène ---------- */
  function creer(cv, relief, atelier, statiques, modeles) {
    let gl,
      P = {},
      B = {},
      texN,
      texW,
      texO,
      fbO,
      omb = false,
      cleO = '',
      nbE = 0,
      perdue = false;
    const sh = (t, s) => {
      const q = gl.createShader(t);
      gl.shaderSource(q, s);
      gl.compileShader(q);
      if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('île : ' + gl.getShaderInfoLog(q));
      return q;
    };
    function lier(nom, vs, fs, attrs, unis) {
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('île : ' + gl.getProgramInfoLog(p));
      const u = {};
      unis.concat(['VP', 'T']).forEach((k) => {
        u[k] = gl.getUniformLocation(p, k);
      });
      P[nom] = {p, u, n: attrs.length};
    }
    const COM = ['cH', 'cB', 'cS', 'e1', 'e2', 'cF', 'uSol', 'uLun', 'uL', 'uD', 'uO', 'nuit', 'orage', 'nua', 'lune', 'N'];
    const tampon = (d, t) => {
      const b = gl.createBuffer();
      gl.bindBuffer(t || gl.ARRAY_BUFFER, b);
      gl.bufferData(t || gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      return b;
    };
    function texture(d, l, h) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, l, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, d ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, d ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, d ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, d ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
      if (d) {
        gl.generateMipmap(gl.TEXTURE_2D);
        const x = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
        if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, min(4, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      }
      return t;
    }
    function init() {
      const o = {antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'default'};
      gl = cv.getContext('webgl', o) || cv.getContext('experimental-webgl', o);
      if (!gl || gl.getParameter(gl.MAX_VERTEX_ATTRIBS) < 4) return false;
      lier('ciel', VCIEL, FCIEL, ['a'], COM.concat(['bX', 'bY', 'bZ', 'phase']));
      lier('sol', VSOL, FSOL, ['aP', 'aN'], COM.concat(['LP', 'niv', 'OMB', 'omb', 'carte', 'pix', 'vent', 'amb', 'nivs', 'lampe']));
      lier(
        'obj',
        VOBJ,
        FOBJ,
        ['aB', 'aP', 'aN', 'aC'],
        COM.concat(['LP', 'niv', 'S', 'vent', 'dep', 'rot', 'teinte', 'OMB', 'omb', 'amb'])
      );
      lier('solP', VSOL, FPROF, ['aP', 'aN'], ['LP', 'niv']);
      lier('objP', VOBJ, FPROF, ['aB', 'aP', 'aN', 'aC'], ['LP', 'niv', 'S', 'vent', 'dep', 'rot', 'teinte']);
      lier('mer', VMER, FMER, ['aP'], COM.concat(['W', 'vent']));
      lier('eto', VETO, FETO, ['a'], ['uO', 'al', 'dpr']);
      lier('lum', VLUM, FLUM, ['a', 'aC'], ['ech']);
      lier('ray', VRAY, FRAY, ['a'], ['col']);
      lier('pluie', VCIEL, FPLUIE, ['a'], ['N', 'orage', 'asp']);
      B.plein = tampon(new Float32Array([-1, -1, 3, -1, -1, 3]));
      const S = new Float32Array(relief.tot * 4),
        Q = new Int8Array(S.buffer);
      for (let i = 0; i < relief.tot; i++) {
        S[i * 4] = relief.X[i];
        S[i * 4 + 1] = relief.Y[i];
        S[i * 4 + 2] = relief.Z[i];
        for (let k = 0; k < 3; k++) Q[i * 16 + 12 + k] = round(relief.N[i * 3 + k] * 127);
      }
      B.sol = tampon(S);
      B.solI = tampon(relief.I, gl.ELEMENT_ARRAY_BUFFER);
      B.obj = tampon(atelier);
      const K = 20,
        F = 40,
        M = [],
        I = [];
      for (let k = 0; k <= K; k++) {
        const r = k ? 14 * Math.pow(1.41, k) : 0;
        for (let q = 0; q < F; q++) M.push(r * sin((q / F) * 2 * PI), 0, r * cos((q / F) * 2 * PI));
      }
      for (let k = 0; k < K; k++)
        for (let q = 0; q < F; q++) {
          const a = k * F + q,
            b = k * F + ((q + 1) % F);
          I.push(a, a + F, b, b, a + F, b + F);
        }
      B.mer = tampon(new Float32Array(M));
      B.merI = tampon(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER);
      B.merN = I.length;
      B.eto = gl.createBuffer();
      B.lum = gl.createBuffer();
      B.ray = gl.createBuffer();
      const X = window.MER.textures();
      gl.activeTexture(gl.TEXTURE0);
      texN = texture(X[0], 256, 256);
      gl.activeTexture(gl.TEXTURE1);
      texW = texture(X[1], 256, 256);
      // la carte des ombres : la scène vue depuis le soleil
      gl.activeTexture(gl.TEXTURE2);
      texO = texture(null, OMBRE, OMBRE);
      fbO = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbO);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texO, 0);
      const rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, OMBRE, OMBRE);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      omb = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      cleO = '';
      nbE = 0;
      return true;
    }
    const actifs = (n) => {
      for (let i = 0; i < 4; i++)
        if (i < n) gl.enableVertexAttribArray(i);
        else gl.disableVertexAttribArray(i);
    };
    function user(nom, E) {
      // un programme et les réglages communs
      const q = P[nom],
        u = q.u;
      gl.useProgram(q.p);
      actifs(q.n);
      gl.uniform1f(u.T, E.T);
      if (u.VP) gl.uniformMatrix4fv(u.VP, false, E.VP);
      if (u.cH)
        ['cH', 'cB', 'cS', 'e1', 'e2', 'cF'].forEach((k, i) => {
          if (u[k]) gl.uniform3fv(u[k], E.c[i]);
        });
      if (u.uO) gl.uniform3fv(u.uO, E.oeil);
      if (u.uSol) gl.uniform3fv(u.uSol, E.sol);
      if (u.uLun) gl.uniform3fv(u.uLun, E.lun);
      if (u.uL) gl.uniform3fv(u.uL, E.lum);
      if (u.uD) gl.uniform3fv(u.uD, E.dir);
      if (u.amb) gl.uniform3fv(u.amb, E.amb);
      ['nuit', 'orage', 'nua', 'lune', 'vent', 'niv', 'S'].forEach((k) => {
        if (u[k]) gl.uniform1f(u[k], E[k]);
      });
      if (u.N) gl.uniform1i(u.N, 0);
      if (u.W) gl.uniform1i(u.W, 1);
      if (u.OMB) {
        gl.uniform1i(u.OMB, 2);
        gl.uniform1f(u.omb, omb && E.ombres ? 1 : 0);
      }
      if (u.LP) gl.uniformMatrix4fv(u.LP, false, E.LP);
      return u;
    }
    const lierSol = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, B.sol);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
      gl.vertexAttribPointer(1, 3, gl.BYTE, true, 16, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.solI);
    };
    const lierObj = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, B.obj);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 40, 0);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 16);
      gl.vertexAttribPointer(2, 4, gl.BYTE, true, 40, 32);
      gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 40, 36);
    };
    function objets(u, E, ombre) {
      gl.uniform4f(u.dep, 0, 0, 0, 0);
      gl.uniform2f(u.rot, 1, 0);
      if (u.teinte) gl.uniform3f(u.teinte, 1, 1, 1);
      if (statiques) gl.drawArrays(gl.TRIANGLES, 0, statiques);
      E.objets.forEach((o) => {
        if (o.e <= 0 || (ombre && o.sansOmbre)) return;
        const m = modeles[o.m];
        gl.uniform4f(u.dep, o.x, o.y, o.z, o.e);
        gl.uniform2f(u.rot, cos(o.a || 0), sin(o.a || 0));
        if (u.teinte) gl.uniform3fv(u.teinte, o.teinte || [1, 1, 1]);
        gl.drawArrays(gl.TRIANGLES, m[0], m[1]);
      });
    }
    function camera(E) {
      // l'œil, la cible, et l'endroit de l'écran où la cible doit tomber
      const c = E.cam,
        o = [c.cx + c.dist * cos(c.el) * sin(c.az), c.cy + c.dist * sin(c.el), c.cz + c.dist * cos(c.el) * cos(c.az)],
        v = regard(o, [c.cx, c.cy, c.cz]),
        a = E.L / E.H,
        ty = tan(c.fov / 2),
        tx = ty * a;
      E.oeil = o;
      E.VP = mul(persp(c.fov, a, max(0.8, c.dist * 0.03), 14000, E.tx, E.ty), v.m);
      E.bX = v.r.map((x) => x * tx);
      E.bY = v.u.map((x) => x * ty);
      E.bZ = v.f.map((x, i) => x - E.tx * E.bX[i] - E.ty * E.bY[i]);
      E.pix = (2 * ty) / E.H;
      const R = E.portee,
        d = E.dir,
        h = Math.abs(d[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0];
      E.LP = mul(plate(R, 1, R * 5), regard([d[0] * R * 2.5, d[1] * R * 2.5, d[2] * R * 2.5], [0, 0, 0], h).m);
    }
    const projeter = (E, x, y, z) => {
      const m = E.VP,
        w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w <= 0) return null;
      return [
        (0.5 + (0.5 * (m[0] * x + m[4] * y + m[8] * z + m[12])) / w) * E.L,
        (0.5 - (0.5 * (m[1] * x + m[5] * y + m[9] * z + m[13])) / w) * E.H,
        w
      ];
    };
    const rayon = (E, px, py) => {
      const a = (px / E.L) * 2 - 1,
        b = 1 - (py / E.H) * 2;
      return nrm([0, 1, 2].map((i) => E.bZ[i] + a * E.bX[i] + b * E.bY[i]));
    };
    function etoiles(L) {
      const a = new Float32Array(L.length * 4);
      L.forEach((e, i) => {
        a[i * 4] = e[0];
        a[i * 4 + 1] = e[1];
        a[i * 4 + 2] = e[2];
        a[i * 4 + 3] = round(max(0, e[3]) * 10) + min(0.98, max(0, e[4] * 0.7));
      });
      nbE = L.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, B.eto);
      gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    }
    function dessiner(E) {
      if (perdue || !gl || gl.isContextLost()) return false;
      camera(E);
      const w = max(2, round(E.L * E.d)),
        h = max(2, round(E.H * E.d));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texN);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texW);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, null);
      // les ombres ne changent que si la lumière, le niveau ou les objets changent
      const cle = E.ombres && omb ? [E.dir.map((x) => x.toFixed(3)), E.niv.toFixed(2), E.portee.toFixed(0), E.cleObjets].join() : '';
      if (cle && cle !== cleO) {
        cleO = cle;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbO);
        gl.viewport(0, 0, OMBRE, OMBRE);
        gl.clearColor(1, 1, 1, 1);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const vp = E.VP;
        E.VP = E.LP;
        user('solP', E);
        lierSol();
        gl.drawElements(gl.TRIANGLES, relief.I.length, gl.UNSIGNED_SHORT, 0);
        const u = user('objP', E);
        lierObj();
        objets(u, E, true);
        E.VP = vp;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.bindTexture(gl.TEXTURE_2D, texO);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(true);
      // l'image reste pleine partout : on écrit l'opacité une fois, puis plus personne n'y touche (certains navigateurs découpent mal ce qui passe sous une toile déclarée opaque)
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.colorMask(true, true, true, false);
      gl.depthMask(false);
      let u = user('ciel', E);
      gl.uniform3fv(u.bX, E.bX);
      gl.uniform3fv(u.bY, E.bY);
      gl.uniform3fv(u.bZ, E.bZ);
      gl.uniform1f(u.phase, E.phase);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.plein);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      if (nbE && E.nuit > 0.03 && E.orage < 0.9) {
        gl.blendFunc(gl.ONE, gl.ONE);
        u = user('eto', E);
        gl.uniform1f(u.al, E.nuit * (1 - 0.7 * E.nua * E.nua) * (1 - E.orage));
        gl.uniform1f(u.dpr, E.d);
        gl.bindBuffer(gl.ARRAY_BUFFER, B.eto);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.POINTS, 0, nbE);
      }
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      u = user('sol', E);
      gl.uniform1f(u.carte, E.carte);
      gl.uniform1f(u.pix, E.pix);
      gl.uniform1fv(u.nivs, E.nivs);
      gl.uniform4fv(u.lampe, E.lampe);
      lierSol();
      gl.drawElements(gl.TRIANGLES, relief.I.length, gl.UNSIGNED_SHORT, 0);
      u = user('obj', E);
      lierObj();
      objets(u, E, false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      user('mer', E);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.mer);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.merI);
      gl.drawElements(gl.TRIANGLES, B.merN, gl.UNSIGNED_SHORT, 0);
      gl.blendFunc(gl.ONE, gl.ONE);
      if (E.lampes.length) {
        const a = new Float32Array(E.lampes.length * 8);
        E.lampes.forEach((l, i) => a.set(l, i * 8));
        u = user('lum', E);
        gl.uniform1f(u.ech, h / (2 * tan(E.cam.fov / 2)));
        gl.bindBuffer(gl.ARRAY_BUFFER, B.lum);
        gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
        gl.drawArrays(gl.POINTS, 0, E.lampes.length);
      }
      if (E.rayons) {
        u = user('ray', E);
        gl.uniform3fv(u.col, E.rayons.col);
        gl.bindBuffer(gl.ARRAY_BUFFER, B.ray);
        gl.bufferData(gl.ARRAY_BUFFER, E.rayons.a, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, E.rayons.a.length / 4);
      }
      if (E.orage > 0.05) {
        gl.disable(gl.DEPTH_TEST);
        u = user('pluie', E);
        gl.uniform1f(u.asp, E.L / E.H);
        gl.bindBuffer(gl.ARRAY_BUFFER, B.plein);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.colorMask(true, true, true, true);
      return true;
    }
    if (window.SANSGL || !init()) return null;
    cv.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      perdue = true;
    });
    cv.addEventListener('webglcontextrestored', () => {
      try {
        P = {};
        B = {};
        perdue = !init();
      } catch (e) {
        perdue = true;
      }
    });
    return {dessiner, projeter, rayon, etoiles, camera, perdue: () => perdue || gl.isContextLost()};
  }
  window.SCENE = {creer, nrm, crx, mul, regard, persp, plate, GLSL: {COMMUN, FOMBRE, FPROF, VCIEL, FCIEL, VLUM, FLUM, FPLUIE}};
})();
