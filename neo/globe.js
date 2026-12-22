'use strict';
/* La Terre vue de l'espace, à l'heure qu'il est : vraies images de la NASA, vraie nuit, vraies villes allumées, vraies étoiles derrière.
   GLOBE.creer(canvas) → {dessiner(E), poser(arcs), etats(L), pret} ; GLOBE.camera(E) donne aussi de quoi placer les étiquettes.
   Tout est en unités de Terre (rayon 1). Est = +x, nord = +y, méridien de Greenwich = +z. Aucune bibliothèque. */
(function () {
  const {sin, cos, sqrt, max, min, PI, acos, abs, hypot} = Math,
    R = PI / 180,
    D0 = 4.2; // la caméra est à 4,2 rayons
  const vec = (lat, lon) => {
    const p = lat * R,
      l = lon * R;
    return [cos(p) * sin(l), sin(p), cos(p) * cos(l)];
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    crx = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    nrm = (a) => {
      const n = hypot(...a) || 1;
      return [a[0] / n, a[1] / n, a[2] / n];
    };
  const ATL = [569 / 4096, 319 / 2048, 1729 / 4096, 682 / 2048]; // la partie de la carte livrée deux fois plus fine : l'Atlantique, de la Californie à l'Italie
  const NARC = 44; // morceaux par trajet

  /* ---------- la caméra ---------- */
  // C = {lat, lon, R (rayon à l'écran, en pixels), cx, cy, H}. Donne projeter(p) → [x, y, devant] et viser(x, y) → [lat, lon] ou null
  function camera(C) {
    const e = vec(C.lat, C.lon),
      r = nrm(crx([0, 1, 0], e)),
      u = crx(e, r),
      F = C.R * sqrt(D0 * D0 - 1);
    return {
      e,
      r,
      u,
      F,
      projeter(p) {
        const z = D0 - dot(p, e);
        return [C.cx + (F * dot(p, r)) / z, C.cy - (F * dot(p, u)) / z, visible(p, e), z];
      },
      viser(x, y) {
        const d = nrm([0, 1, 2].map((k) => -e[k] * F + r[k] * (x - C.cx) + u[k] * (C.cy - y))),
          b = D0 * dot(e, d),
          h = b * b - (D0 * D0 - 1);
        if (h < 0) return null;
        const t = -b - sqrt(h),
          p = [0, 1, 2].map((k) => e[k] * D0 + d[k] * t);
        return [Math.asin(max(-1, min(1, p[1]))) / R, Math.atan2(p[0], p[2]) / R];
      }
    };
  }
  // un point est-il devant la Terre ? (il peut être en altitude)
  function visible(p, e) {
    const d = [p[0] - e[0] * D0, p[1] - e[1] * D0, p[2] - e[2] * D0],
      L = hypot(...d),
      b = (D0 * (e[0] * d[0] + e[1] * d[1] + e[2] * d[2])) / L,
      h = b * b - (D0 * D0 - 1);
    return h < 0 || -b - sqrt(h) > L - 0.004;
  }
  // un trajet par le plus court chemin, un peu levé ; dv écarte les trajets qui partent de la même ville
  function trajet(a, z, haut, dv) {
    const w = max(0.001, acos(max(-1, min(1, dot(a, z))))),
      s = sin(w),
      n = nrm(crx(a, z)),
      P = [];
    for (let i = 0; i <= NARC; i++) {
      const t = i / NARC,
        k1 = sin((1 - t) * w) / s,
        k2 = sin(t * w) / s,
        q = nrm([0, 1, 2].map((k) => a[k] * k1 + z[k] * k2 + n[k] * dv * sin(PI * t))),
        h = 1.002 + haut * Math.pow(sin(PI * t), 0.86);
      P.push([q[0] * h, q[1] * h, q[2] * h]);
    }
    return P;
  }

  /* ---------- les programmes ---------- */
  const VPLEIN = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FTERRE = `precision highp float;
uniform vec2 C;uniform float F,lune,pr;uniform vec3 e,r,u,S,G;uniform vec4 on;uniform vec4 at;uniform sampler2D J,V,W,Q,J2,V2;
vec3 air(float c){return mix(vec3(1.,.42,.17),vec3(.30,.58,1.),smoothstep(-.10,.20,c));}
void main(){vec2 q=gl_FragCoord.xy-C;vec3 d=normalize(-e*F+r*q.x+u*q.y);float D=${D0.toFixed(1)},b=D*dot(e,d),h=b*b-(D*D-1.),px=sqrt(D*D-1.)/F;
 vec3 P=e*D-d*b;float rm=length(P);vec3 col=vec3(.0021,.0052,.0135);
 float a=max(rm-1.,0.);vec3 nP=P/rm;float cs=dot(nP,S),li=smoothstep(-.34,.22,cs);
 vec3 halo=air(cs)*li*(exp(-a*46.)*.72+exp(-a*11.)*.17)+vec3(.05,.10,.24)*exp(-a*26.)*.16;
 col+=halo;
 float bord=smoothstep(0.,1.5*px,1.-rm);
 if(h>0.){vec3 N=normalize(e*D+d*(-b-sqrt(h)));float la=asin(clamp(N.y,-1.,1.)),lo=atan(N.x,N.z);vec2 t=vec2(lo/6.2831853+.5,.5-la/3.14159265);
  vec2 t2=(t-at.xy)/at.zw;vec2 g=smoothstep(vec2(0.),vec2(.035),t2)*smoothstep(vec2(0.),vec2(.035),1.-t2);float k2=g.x*g.y;
  vec3 c=texture2D(J,t).rgb;float v=texture2D(V,t).r;if(k2>0.){c=mix(c,texture2D(J2,t2).rgb,k2);v=mix(v,texture2D(V2,t2).r,k2);}
  float eau=texture2D(W,t).r,e1=1./1024.;c*=c;
  float hx=texture2D(Q,t+vec2(e1,0.)).r-texture2D(Q,t-vec2(e1,0.)).r,hy=texture2D(Q,t+vec2(0.,e1*2.)).r-texture2D(Q,t-vec2(0.,e1*2.)).r;
  vec3 E=normalize(vec3(N.z,0.,-N.x)),No=cross(N,E),n=normalize(N-(E*hx-No*hy)*1.5*(1.-eau));
  float nl=dot(N,S),nb=dot(n,S),jour=smoothstep(-.06,.15,nl);vec3 vu=-d;float nv=max(dot(N,vu),0.);
  c=mix(c*1.22+.006,c*1.05+vec3(.004,.024,.056),eau);
  vec3 lu=c*jour*(.20+1.32*pow(max(nb,0.),.72));
  vec3 H=normalize(S+vu);float sp=pow(max(dot(N,H),0.),90.)*.10+pow(max(dot(N,H),0.),900.)*.62;lu+=vec3(1.,.86,.62)*sp*eau*jour;
  float cr=exp(-pow(nl/.085,2.));lu+=(c*2.4+.012)*vec3(1.,.40,.14)*cr*.75;
  float nu=1.-smoothstep(-.13,.05,nl);lu+=c*vec3(.026,.044,.086)*(.45+lune*.75)*nu+vec3(.0012,.0032,.0085)*nu;
  float vi=v*v*1.15+v*.10;lu+=(vec3(1.,.66,.30)*vi+vec3(1.,.93,.78)*vi*vi*.9)*nu*1.25;
  float fr=pow(1.-nv,3.1);lu+=air(nl)*smoothstep(-.30,.30,nl)*(fr*.62+.022);
  float ag=acos(clamp(dot(N,G),-1.,1.));for(int i=0;i<4;i++){float o=i==0?on.x:i==1?on.y:i==2?on.z:on.w;if(o>0.&&o<2.4){float ra=.012+o*.062;lu+=vec3(1.,.78,.34)*exp(-pow((ag-ra)/(.0024+px*1.2),2.))*exp(-o*1.55)*.95;}}
  col=mix(col,lu,bord);}
 col=col/(1.+col*.32);gl_FragColor=vec4(sqrt(max(col*pr,0.)),1.);}`;
  const VETOILE = `attribute vec4 a;uniform vec3 e,r,u;uniform vec2 K;uniform float te,pt,f;uniform vec3 Q;varying vec3 vc;varying float vs;
void main(){float l=a.x-te;vec3 s=vec3(cos(a.y)*sin(l),sin(a.y),cos(a.y)*cos(l));float z=-dot(s,e);vec2 o=vec2(dot(s,r),dot(s,u))/max(z,.12)*f;gl_Position=z<.12||length(o-Q.xy)<Q.z?vec4(2.,2.,2.,1.):vec4(o*K,0.,1.);
 float m=clamp((4.6-a.z)/5.6,0.,1.);vs=.30+m*1.15;gl_PointSize=pt*(1.9+m*m*5.);vc=mix(vec3(.62,.76,1.),vec3(1.,.80,.55),clamp(a.w*.72+.12,0.,1.));}`;
  const FETOILE = `precision mediump float;varying vec3 vc;varying float vs;uniform float pr;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);gl_FragColor=vec4(vc*vs*exp(-d*3.6)*pr,0.);}`;
  // un trajet : p et q = deux points qui se suivent ; c = (avancement, côté, , ) ; s = (éclat, mise en avant, départ de l'impulsion, panne)
  const VARC = `attribute vec3 p,q;attribute vec2 c;attribute vec4 s;uniform vec3 e,r,u;uniform vec2 K,L;uniform float F,ep;varying vec2 vt;varying vec4 vs;varying vec3 vP;
vec3 pj(vec3 a){float z=${D0.toFixed(1)}-dot(a,e);return vec3(dot(a,r)/z*F,dot(a,u)/z*F,z);}
void main(){vec3 a=pj(p),b=pj(q);vec2 t=b.xy-a.xy;t=normalize(t+vec2(1e-5,0.));vec2 n=vec2(-t.y,t.x);float w=ep*(1.+s.y*1.1);vec2 o=(a.xy+n*c.y*w)*K+L;gl_Position=vec4(o,0.,1.);vt=c;vs=s;vP=p;}`;
  const FARC = `precision highp float;varying vec2 vt;varying vec4 vs;varying vec3 vP;uniform vec3 e;uniform float T,tr,pr;
void main(){if(vt.x>tr)discard;vec3 d=vP-e*${D0.toFixed(1)};float L=length(d);d/=L;float b=${D0.toFixed(1)}*dot(e,d),h=b*b-${(D0 * D0 - 1).toFixed(2)};if(h>0.&&-b-sqrt(h)<L-.004)discard;
 float x=abs(vt.y),co=exp(-x*x*7.5),ha=exp(-x*x*1.9)-.15;vec3 c1=vec3(.30,.92,.86),c2=vec3(1.,.80,.40);vec3 c=mix(c1,c2,smoothstep(.45,1.,vt.x));
 float al=vs.x*(.30+.70*smoothstep(0.,.10,vt.x)*(1.-smoothstep(.94,1.,vt.x))+vs.y*.9);
 if(vs.w>.5){c=vec3(1.,.47,.38);al*=step(.5,fract(vt.x*26.));}
 vec3 o=c*(co*al+max(ha,0.)*al*.22);
 float a=(T-vs.z)/1.9;if(vs.z>=0.&&a>0.&&a<1.35){float k=a*1.04,z=vt.x-k,q=z<0.?exp(z*13.):exp(-z*z*9000.);o+=mix(vec3(.75,1.,.96),vec3(1.,.92,.70),vt.x)*q*(co*1.5+max(ha,0.)*.7)*(.35+vs.x);}
 if(tr<1.){float z=vt.x-tr;o+=vec3(.85,1.,.97)*exp(z*30.)*co*vs.x*1.4;}
 gl_FragColor=vec4(o*pr,0.);}`;
  const VPT = `attribute vec4 p;attribute vec2 s;uniform vec3 e,r,u;uniform vec2 K,L;uniform float F,pt;varying vec2 vs;
void main(){vec3 P=p.xyz;float z=${D0.toFixed(1)}-dot(P,e);vec2 o=vec2(dot(P,r),dot(P,u))/z*F;float v=dot(P,normalize(e*${D0.toFixed(1)}-P));gl_Position=v<.02?vec4(2.,2.,2.,1.):vec4(o*K+L,0.,1.);gl_PointSize=pt*p.w*(1.+s.x*.35);vs=vec2(s.x,s.y*smoothstep(.02,.16,v));}`;
  const FPT = `precision mediump float;varying vec2 vs;uniform float pr;void main(){vec2 q=gl_PointCoord*2.-1.;float d=length(q);vec3 c=vs.y>1.5?vec3(1.,.80,.36):vs.y>.75?vec3(.42,1.,.92):vec3(.36,.66,.68);float k=min(vs.y,1.);
 vec3 o=c*(exp(-d*d*9.)*.55+(1.-smoothstep(.26,.34,d))*.9)+vec3(1.)*(1.-smoothstep(.10,.17,d))*.8;gl_FragColor=vec4(o*k*pr*(1.-smoothstep(.8,1.,d)),0.);}`;

  const IMAGES = {J: 'jour', V: 'nuit', W: 'eau', Q: 'relief', J2: 'jour2', V2: 'nuit2'};
  const CACHE = {};
  let base = '';
  try {
    base = document.currentScript.src.replace(/[^/]*$/, '');
  } catch (e) {}
  function image(k) {
    return (
      CACHE[k] ||
      (CACHE[k] = new Promise((ok, non) => {
        const i = new Image();
        i.decoding = 'async';
        i.onload = () => {
          if (i.decode)
            i.decode().then(
              () => ok(i),
              () => ok(i)
            );
          else ok(i);
        };
        i.onerror = () => {
          delete CACHE[k];
          non(new Error('image ' + k));
        };
        i.src = base + 'monde/' + IMAGES[k] + '.webp';
      }))
    );
  }

  function creer(cv, quand) {
    // quand() : les images sont là, il faut redessiner
    let gl,
      P = {},
      Bf = {},
      X = {},
      perdue = false,
      arcs = 0,
      pts = 0,
      net = 0;
    const O = {prete: false, arrivee: 0};
    const co = (t, s) => {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('globe : ' + gl.getShaderInfoLog(x));
      return x;
    };
    const prog = (v, f) => {
      const p = gl.createProgram();
      gl.attachShader(p, co(gl.VERTEX_SHADER, v));
      gl.attachShader(p, co(gl.FRAGMENT_SHADER, f));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('globe : ' + gl.getProgramInfoLog(p));
      const U = {},
        A = {};
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
        const q = gl.getActiveUniform(p, i).name;
        U[q] = gl.getUniformLocation(p, q);
      }
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i < n; i++) {
        const q = gl.getActiveAttrib(p, i).name;
        A[q] = gl.getAttribLocation(p, q);
      }
      return {p, U, A};
    };
    const tampon = (d, m) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, d, m || gl.STATIC_DRAW);
      return b;
    };
    const lier = (b, L) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      const pas = L.reduce((s, x) => s + x[1], 0) * 4;
      let o = 0;
      L.forEach(([a, n]) => {
        if (a != null && a >= 0) {
          gl.enableVertexAttribArray(a);
          gl.vertexAttribPointer(a, n, gl.FLOAT, false, pas, o);
        }
        o += n * 4;
      });
    };
    const libre = (pr) => Object.values(pr.A).forEach((a) => gl.disableVertexAttribArray(a));
    function vide() {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
      return t;
    }
    function charger(k) {
      image(k)
        .then((i) => {
          if (perdue) return;
          const t = X[k];
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          if (++net === 4) {
            O.prete = true;
            O.arrivee = performance.now();
          }
          if (quand) quand();
        })
        .catch((e) => {
          console.warn(e.message);
        });
    }
    function init() {
      const o = {alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'default'};
      gl = cv.getContext('webgl', o) || cv.getContext('experimental-webgl', o);
      if (!gl) return false;
      const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      if (!hp || hp.precision < 23 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 2048) return false;
      P = {terre: prog(VPLEIN, FTERRE), etoile: prog(VETOILE, FETOILE), arc: prog(VARC, FARC), pt: prog(VPT, FPT)};
      Bf = {plein: tampon(new Float32Array([-1, -1, 3, -1, -1, 3]))};
      net = 0;
      O.prete = false;
      X = {};
      Object.keys(IMAGES).forEach((k) => {
        X[k] = vide();
      });
      Object.keys(IMAGES).forEach(charger);
      const E = String(window.ETOILES || '')
        .split(';')
        .filter(Boolean)
        .map((s) => s.split(',').map(Number));
      Bf.ciel = tampon(new Float32Array(E.flatMap((a) => [(a[0] / 10) * R, (a[1] / 10) * R, a[2] / 10, a[3] / 10])));
      Bf.nciel = E.length;
      return true;
    }
    if (window.SANSGL || !init()) return null;
    let gardes = null;
    cv.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      perdue = true;
      O.prete = false;
    });
    cv.addEventListener('webglcontextrestored', () => {
      try {
        perdue = false;
        if (!init()) perdue = true;
        else if (gardes) {
          poser(gardes.A, gardes.P);
          etats(gardes.S, gardes.V);
        }
      } catch (e) {
        perdue = true;
      }
      if (quand) quand();
    });
    // A : [{a, z, haut, dv}] trajets (points [x, y, z] de rayon 1) ; Pts : [{p, taille}]
    function poser(A, Pts) {
      gardes = Object.assign(gardes || {}, {A, P: Pts});
      if (perdue) return;
      arcs = A.length;
      pts = Pts.length;
      const V = new Float32Array(arcs * NARC * 6 * 8);
      let o = 0;
      A.forEach((g) => {
        const L = trajet(g.a, g.z, g.haut, g.dv),
          suiv = (i) => (i < NARC ? L[i + 1] : L[i].map((x, k) => 2 * x - L[i - 1][k]));
        const S = (i, c) => {
          const p = L[i],
            q = suiv(i);
          V.set([p[0], p[1], p[2], q[0], q[1], q[2], i / NARC, c], o);
          o += 8;
        };
        for (let i = 0; i < NARC; i++) {
          S(i, -1);
          S(i, 1);
          S(i + 1, -1);
          S(i + 1, -1);
          S(i, 1);
          S(i + 1, 1);
        }
      });
      [Bf.arc, Bf.sarc, Bf.pt, Bf.spt].forEach((b) => b && gl.deleteBuffer(b));
      Bf.arc = tampon(V);
      Bf.sarc = tampon(new Float32Array(max(1, arcs * NARC * 6 * 4)), gl.DYNAMIC_DRAW);
      Bf.pt = tampon(new Float32Array(Pts.flatMap((p) => [p.p[0], p.p[1], p.p[2], p.taille])));
      Bf.spt = tampon(new Float32Array(max(1, pts * 2)), gl.DYNAMIC_DRAW);
    }
    // S : par trajet [éclat, mis en avant, départ de l'impulsion (s, -1 = aucune), panne] ; V : par point [mis en avant, éclat (2 = chez toi)]
    function etats(S, V) {
      gardes = Object.assign(gardes || {}, {S, V});
      if (perdue || !Bf.sarc) return;
      const n = NARC * 6,
        d = new Float32Array(arcs * n * 4);
      for (let i = 0; i < arcs; i++) for (let k = 0; k < n; k++) d.set(S[i], (i * n + k) * 4);
      gl.bindBuffer(gl.ARRAY_BUFFER, Bf.sarc);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
      gl.bindBuffer(gl.ARRAY_BUFFER, Bf.spt);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(V.flat()));
    }
    function arc(i, s) {
      if (gardes && gardes.S) gardes.S[i] = s;
      if (perdue || !Bf.sarc || i >= arcs) return;
      const n = NARC * 6,
        d = new Float32Array(n * 4);
      for (let k = 0; k < n; k++) d.set(s, k * 4);
      gl.bindBuffer(gl.ARRAY_BUFFER, Bf.sarc);
      gl.bufferSubData(gl.ARRAY_BUFFER, i * n * 16, d);
    }
    function dessiner(E) {
      // E = {L, H, d, cam, soleil, sideral, lune, T, trace, ondes[4], but [x, y, z], calme}
      if (perdue || !gl) return;
      const w = Math.round(E.L * E.d),
        h = Math.round(E.H * E.d);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      const C = E.cam,
        K = camera(C),
        d = E.d,
        F = K.F * d,
        S = vec(E.soleil.lat, E.soleil.lon),
        x0 = C.cx * d,
        y0 = h - C.cy * d;
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      const pr = O.prete ? (E.calme ? 1 : min(1, (performance.now() - O.arrivee) / 500)) : 0;
      let p = P.terre;
      gl.useProgram(p.p);
      lier(Bf.plein, [[p.A.a, 2]]);
      const u = p.U;
      gl.uniform2f(u.C, x0, y0);
      gl.uniform1f(u.F, F);
      gl.uniform1f(u.lune, E.lune || 0);
      gl.uniform1f(u.pr, 0.25 + 0.75 * pr);
      gl.uniform3fv(u.e, K.e);
      gl.uniform3fv(u.r, K.r);
      gl.uniform3fv(u.u, K.u);
      gl.uniform3fv(u.S, S);
      gl.uniform3fv(u.G, E.but);
      gl.uniform4fv(u.on, E.ondes);
      gl.uniform4fv(u.at, ATL);
      Object.keys(IMAGES).forEach((k, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, X[k]);
        gl.uniform1i(u[k], i);
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      libre(p);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const kx = 2 / w,
        ky = 2 / h,
        ox = x0 * kx - 1,
        oy = y0 * ky - 1;
      // les étoiles, un peu resserrées pour que les constellations tiennent dans l'écran ; la Terre cache celles qui sont derrière
      p = P.etoile;
      gl.useProgram(p.p);
      lier(Bf.ciel, [[p.A.a, 4]]);
      gl.uniform3fv(p.U.e, K.e);
      gl.uniform3fv(p.U.r, K.r);
      gl.uniform3fv(p.U.u, K.u);
      gl.uniform2f(p.U.K, kx, ky);
      gl.uniform1f(p.U.te, E.sideral);
      gl.uniform1f(p.U.pt, d);
      gl.uniform1f(p.U.f, max(w, h) * 0.4);
      gl.uniform1f(p.U.pr, 1);
      gl.uniform3f(p.U.Q, x0 - w / 2, y0 - h / 2, C.R * d * 1.01);
      gl.drawArrays(gl.POINTS, 0, Bf.nciel);
      libre(p);
      if (arcs) {
        p = P.arc;
        gl.useProgram(p.p);
        lier(Bf.arc, [
          [p.A.p, 3],
          [p.A.q, 3],
          [p.A.c, 2]
        ]);
        lier(Bf.sarc, [[p.A.s, 4]]);
        gl.uniform3fv(p.U.e, K.e);
        gl.uniform3fv(p.U.r, K.r);
        gl.uniform3fv(p.U.u, K.u);
        gl.uniform2f(p.U.K, kx, ky);
        gl.uniform2f(p.U.L, ox, oy);
        gl.uniform1f(p.U.F, F);
        gl.uniform1f(p.U.ep, (E.ep || 2) * d);
        gl.uniform1f(p.U.T, E.T);
        gl.uniform1f(p.U.tr, E.trace == null ? 1.01 : E.trace);
        gl.uniform1f(p.U.pr, max(pr, 0.4));
        gl.drawArrays(gl.TRIANGLES, 0, arcs * NARC * 6);
        libre(p);
      }
      if (pts) {
        p = P.pt;
        gl.useProgram(p.p);
        lier(Bf.pt, [[p.A.p, 4]]);
        lier(Bf.spt, [[p.A.s, 2]]);
        gl.uniform3fv(p.U.e, K.e);
        gl.uniform3fv(p.U.r, K.r);
        gl.uniform3fv(p.U.u, K.u);
        gl.uniform2f(p.U.K, kx, ky);
        gl.uniform2f(p.U.L, ox, oy);
        gl.uniform1f(p.U.F, F);
        gl.uniform1f(p.U.pt, d);
        gl.uniform1f(p.U.pr, 1);
        gl.drawArrays(gl.POINTS, 0, pts);
        libre(p);
      }
    }
    return Object.assign(O, {
      poser,
      etats,
      arc,
      dessiner,
      lire(x, y) {
        const q = new Uint8Array(4);
        gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, q);
        return [...q];
      },
      perdue: () => perdue
    });
  }
  window.GLOBE = {creer, camera, vec, dot, trajet, visible, angle: (a, b) => acos(max(-1, min(1, dot(a, b)))), D0, NARC};
})();
