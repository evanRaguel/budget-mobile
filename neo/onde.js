(function () {
  'use strict';
  /* « Des ronds dans l'eau » : une nappe d'eau vue au ras de la surface. Chaque goutte y fait de vraies ondes, qui avancent,
   se croisent et s'additionnent. L'eau est simulée ici, case par case, en trois couleurs à la fois : les ronds gardent la
   teinte de la goutte. La carte graphique ne fait que l'éclairer. Sans elle, les ronds sont dessinés à plat. */
  const S3 = () => window.SCENE,
    borne = (v, a, z) => Math.min(z, Math.max(a, v));
  const oeil = {h: 1.35, f: 1.732, horizon: 0.5}; // hauteur de l'œil, focale (60 degrés), place de l'horizon entre -1 (bas) et 1 (haut)
  const lin = (c) => Math.pow(c / 255, 2.2),
    TEINTES = {};
  const teinte = (hex) => TEINTES[hex] || (TEINTES[hex] = [1, 3, 5].map((k) => lin(parseInt(hex.slice(k, k + 2), 16))));

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;
uniform vec2 R;uniform float T;uniform vec4 cam,G,M;uniform vec3 Lu;uniform sampler2D N,C;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float b(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
vec2 pente(vec2 p){float e=.12,o=b(p);return vec2(b(p+vec2(e,0.))-o,b(p+vec2(0.,e))-o)/e;}
const vec3 LUNE=vec3(.1212,.1593,.9798),LX=vec3(.9924,0.,-.1228),LY=vec3(-.01956,.98721,-.15808);
vec3 ciel(vec3 d){
 float y=max(d.y,0.),x=M.x,k=.5+.5*Lu.z,voile=1.-.82*x;
 vec3 c=mix(vec3(.0085,.052,.082),vec3(.0009,.0048,.0145),smoothstep(0.,.40,y));
 c=mix(c,vec3(.011,.014,.024)*(1.25-y),x*.8);
 float l=max(dot(d,LUNE),0.);
 c+=vec3(.60,.86,.96)*(pow(l,700.)*.34+pow(l,60.)*.055+pow(l,8.)*.007)*voile*(.12+.88*k);
 vec2 q=vec2(dot(d,LX),dot(d,LY))/.0265;float e=dot(q,q);
 if(e<1.&&l>.9){vec3 n=vec3(q,sqrt(1.-e));float jour=smoothstep(-.05,.22,dot(n,Lu));
  c=mix(c,vec3(.95,.97,.92)*(.92-.30*b(q*2.3+7.))*(.35+.65*voile),(1.-smoothstep(.90,1.,e))*(jour*.985+.015));}
 c=mix(c,vec3(.46,.175,.026)*(1.-.45*x),M.z*exp(-y*7.5)*.88);
 return c;}
void main(){
 vec2 p=(gl_FragCoord.xy*2.-R)/R.y;vec3 d=normalize(vec3(p,cam.y));
 d.yz=vec2(d.y*cam.w-d.z*cam.z,d.y*cam.z+d.z*cam.w);
 vec3 c;vec2 n=vec2(0.);
 if(d.y>-.0015){
  c=ciel(d);vec2 q=vec2(atan(d.x,d.z),d.y)*62.,i=floor(q);float s=h(i);vec2 o=vec2(fract(s*41.),fract(s*97.))*.6+.2;
  c+=vec3(.7,.86,1.)*step(.93,s)*(1.-smoothstep(0.,.085,length(fract(q)-o)))*(.12+.88*pow(fract(s*917.),3.))*smoothstep(.01,.16,d.y)*(1.-M.x)*.8;
 }else{
  float t=-cam.x/d.y;vec2 P=d.xz*t;vec2 uv=vec2(P.x/(2.*G.x)+.5,(P.y-G.y)/(G.z-G.y));vec3 o=vec3(0.);
  float bord=smoothstep(0.,.04,uv.x)*(1.-smoothstep(.96,1.,uv.x))*smoothstep(0.,.02,uv.y)*(1.-smoothstep(.93,1.,uv.y));
  if(bord>0.){n=(texture2D(N,uv).xy-.50196)*2.6*bord;o=texture2D(C,uv).rgb*bord;o-=.62*min(o.r,min(o.g,o.b));}
  float loin=exp(-P.y*.10);
  vec2 w=pente(P*1.6+vec2(T*.22,-T*.30))+.6*pente(P*3.9-vec2(T*.34,T*.18));
  n+=w*(.010+.20*M.x)*loin;
  vec3 m=normalize(vec3(-n.x,1.,-n.y)),r=reflect(d,m);r.y=abs(r.y);
  float F=.03+.97*pow(1.-clamp(dot(-d,m),0.,1.),5.);
  vec3 fond=mix(vec3(.0007,.0170,.0240),vec3(.0020,.0058,.0105),M.x)*(.45+.85*exp(-P.y*.20));
  c=mix(fond,ciel(r),clamp(F*1.2,0.,1.));
  c+=o*o*(.85+2.4*F)+o*.045;
  c=mix(c,ciel(vec3(d.x,.002,d.z)),1.-exp(-P.y*P.y*.0032));
 }
 if(M.y>.004){
  vec2 q=p*vec2(2.2,3.2)+n*1.4;float k=1.-abs(b(q+vec2(T*.35,T*.12))*2.-1.),k2=1.-abs(b(q*1.7-vec2(T*.28,T*.2))*2.-1.);
  float haut=smoothstep(-1.1,1.1,p.y);
  vec3 e=mix(vec3(.0008,.0035,.0085),vec3(.004,.030,.042),haut*haut)+vec3(.05,.19,.21)*pow(k*k2,6.)*haut*haut;
  c=mix(c,c*.26+e,M.y);
 }
 c*=1.-.22*dot(p*vec2(R.y/R.x,1.)*.7,p*vec2(R.y/R.x,1.)*.7);
 c=1.-exp(-c*2.3*M.w);
 gl_FragColor=vec4(pow(c,vec3(.4545))+(h(gl_FragCoord.xy)-.5)/255.,1.);}`;

  /* ---------- la nappe : une équation d'onde sur une grille ---------- */
  function nappe(nx, nz) {
    let a = new Float32Array(nx * nz * 3),
      z = new Float32Array(nx * nz * 3);
    const som = new Float32Array(nx * nz),
      w3 = nx * 3,
      TN = new Uint8Array(nx * nz * 4).fill(128),
      TC = new Uint8Array(nx * nz * 4),
      O = {nx, nz, TN, TC, amorti: 0.985, repos: 0},
      SOURCES = [];
    // une goutte ne tape pas une seule fois : l'eau rebondit au même endroit, et chaque rebond fait un rond
    O.goutte = (x, y, c, force, rayon) => {
      SOURCES.push({x, y, c, force, rayon, n: 0});
      if (SOURCES.length > 40) SOURCES.shift();
      O.repos = 0;
    };
    const rebonds = () => {
      for (let i = SOURCES.length - 1; i >= 0; i--) {
        const q = SOURCES[i],
          u = q.n++;
        if (u > 26) {
          SOURCES.splice(i, 1);
          continue;
        }
        O.poser(q.x, q.y, q.c, q.force * 0.3 * Math.cos(u * 0.62) * Math.exp(-u * 0.095), q.rayon);
      }
    };
    O.pas = () => {
      // chaque case suit la moyenne de ses voisines, avec un peu de perte
      if (SOURCES.length) rebonds();
      const D = O.amorti;
      let vif = 0;
      for (let j = 1; j < nz - 1; j++) {
        const m = Math.min(j, nz - 1 - j),
          pj = m < 7 ? 0.86 + 0.02 * m : 1;
        let i = (j * nx + 1) * 3;
        const fin = i + (nx - 2) * 3;
        for (; i < fin; i++) {
          let v = ((z[i - 3] + z[i + 3] + z[i - w3] + z[i + w3]) * 0.5 - a[i]) * D * pj;
          if (v < 1e-4 && v > -1e-4) v = 0;
          else vif++;
          a[i] = v;
        }
        for (let k = 1; k < 7; k++) {
          const q = 0.86 + 0.02 * k,
            l = (j * nx + k) * 3,
            r = (j * nx + nx - 1 - k) * 3;
          a[l] *= q;
          a[l + 1] *= q;
          a[l + 2] *= q;
          a[r] *= q;
          a[r + 1] *= q;
          a[r + 2] *= q;
        }
      }
      const t = a;
      a = z;
      z = t;
      O.repos = vif ? 0 : O.repos + 1;
    };
    O.poser = (x, y, c, force, rayon) => {
      // x et y en cases ; c : la couleur ; force : la hauteur de l'éclaboussure
      const r = Math.ceil(rayon * 2.2),
        X = Math.round(x),
        Y = Math.round(y);
      O.repos = 0;
      for (let j = Math.max(1, Y - r); j <= Math.min(nz - 2, Y + r); j++)
        for (let i = Math.max(1, X - r); i <= Math.min(nx - 2, X + r); i++) {
          const h = force * Math.exp(-((i - x) * (i - x) + (j - y) * (j - y)) / (rayon * rayon)),
            k = (j * nx + i) * 3;
          z[k] -= h * c[0];
          z[k + 1] -= h * c[1];
          z[k + 2] -= h * c[2];
        }
    };
    O.ligne = (y, c, force) => {
      O.repos = 0;
      for (let j = 0; j < 5; j++)
        for (let i = 1; i < nx - 1; i++) {
          const k = ((y + j) * nx + i) * 3,
            h = force * Math.sin(((j + 0.5) / 5) * Math.PI);
          z[k] += h * c[0];
          z[k + 1] += h * c[1];
          z[k + 2] += h * c[2];
        }
    };
    O.textures = () => {
      for (let i = 0, k = 0; i < som.length; i++, k += 3) som[i] = z[k] + z[k + 1] + z[k + 2];
      for (let j = 1; j < nz - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const q = j * nx + i,
            p = q * 4,
            k = q * 3,
            dx = (som[q + 1] - som[q - 1]) * 84 + 128,
            dy = (som[q + nx] - som[q - nx]) * 84 + 128;
          TN[p] = dx < 0 ? 0 : dx > 255 ? 255 : dx;
          TN[p + 1] = dy < 0 ? 0 : dy > 255 ? 255 : dy;
          for (let c = 0; c < 3; c++) {
            const v = z[k + c] * 330;
            TC[p + c] = v < 0 ? 0 : v > 255 ? 255 : v;
          }
        }
    };
    O.hauteur = (x, y) => {
      const k = (Math.round(y) * nx + Math.round(x)) * 3;
      return z[k] + z[k + 1] + z[k + 2];
    };
    return O;
  }

  /* ---------- la caméra, commune aux deux versions ---------- */
  function camera(L, H) {
    const an = Math.atan(oeil.horizon / oeil.f),
      si = Math.sin(an),
      co = Math.cos(an),
      Z0 = 1.1,
      Z1 = 12.5;
    const demi = (z) => ((z * (L / H)) / oeil.f / co) * 1.02; // ce que l'écran montre en largeur à cette distance
    const ecran = (x, z) => {
      const y = -oeil.h,
        yc = y * co + z * si,
        zc = -y * si + z * co;
      return {x: ((x / zc) * oeil.f * H) / 2 + L / 2, y: H / 2 - ((yc / zc) * oeil.f * H) / 2, k: (oeil.f * H) / 2 / zc};
    };
    const monde = (px, py) => {
      const dx = (px - L / 2) / (H / 2),
        dy = -(py - H / 2) / (H / 2),
        f = oeil.f,
        y = dy * co - f * si,
        z = dy * si + f * co;
      if (y > -0.02) return null;
      const t = -oeil.h / y;
      return {x: dx * t, z: z * t};
    };
    return {si, co, Z0, Z1, demi, ecran, monde, X: Math.max(2.2, demi(8.5))};
  }
  const PROF = (p) => 2.7 + 5.4 * p; // de tout près (0) au large (1)

  // la vraie lune de ce soir-là : sous les tropiques, le croissant est couché, éclairé par en dessous
  const eclaire = (phase) => {
    const a = 2 * Math.PI * (phase == null ? 0.5 : phase),
      k = Math.abs(Math.sin(a));
    return [(phase > 0.5 ? -0.5 : 0.5) * k, -0.866 * k, -Math.cos(a)];
  };

  /* ---------- la version éclairée ---------- */
  function creer(cv) {
    if (window.SANSGL || !window.WebGLRenderingContext) return null;
    const g = cv.getContext('webgl', {alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power'});
    if (!g) return null;
    let P = null,
      U = {},
      tn,
      tc,
      W = null,
      C = null,
      L = 0,
      H = 0,
      perdu = false,
      reste = 0;
    const sh = (t, s) => {
      const x = g.createShader(t);
      g.shaderSource(x, s);
      g.compileShader(x);
      if (!g.getShaderParameter(x, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(x));
      return x;
    };
    function monter() {
      P = g.createProgram();
      g.attachShader(P, sh(g.VERTEX_SHADER, VS));
      g.attachShader(P, sh(g.FRAGMENT_SHADER, FS));
      g.linkProgram(P);
      if (!g.getProgramParameter(P, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(P));
      g.useProgram(P);
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
      g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
      const a = g.getAttribLocation(P, 'a');
      g.enableVertexAttribArray(a);
      g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
      U = {};
      ['R', 'T', 'cam', 'G', 'M', 'Lu', 'N', 'C'].forEach((n) => {
        U[n] = g.getUniformLocation(P, n);
      });
      const tex = () => {
        const t = g.createTexture();
        g.bindTexture(g.TEXTURE_2D, t);
        [
          [g.TEXTURE_MIN_FILTER, g.LINEAR],
          [g.TEXTURE_MAG_FILTER, g.LINEAR],
          [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
          [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]
        ].forEach(([k, v]) => g.texParameteri(g.TEXTURE_2D, k, v));
        return t;
      };
      tn = tex();
      tc = tex();
      if (W) allouer();
    }
    const allouer = () => {
      [
        [tn, W.TN, 0],
        [tc, W.TC, 1]
      ].forEach(([t, d, u]) => {
        g.activeTexture(g.TEXTURE0 + u);
        g.bindTexture(g.TEXTURE_2D, t);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, W.nx, W.nz, 0, g.RGBA, g.UNSIGNED_BYTE, d);
      });
    };
    const cperdu = (e) => {
        e.preventDefault();
        perdu = true;
      },
      crendu = () => {
        perdu = false;
        monter();
      };
    cv.addEventListener('webglcontextlost', cperdu);
    cv.addEventListener('webglcontextrestored', crendu);
    monter();
    const O = {gl: true, perdue: () => perdu};
    O.taille = (l, h, d) => {
      L = l;
      H = h;
      cv.width = Math.round(l * d);
      cv.height = Math.round(h * d);
      g.viewport(0, 0, cv.width, cv.height);
      const neuf = camera(l, h);
      if (C && Math.abs(neuf.X - C.X) < 0.01) {
        C = neuf;
        return;
      }
      C = neuf;
      const pas = l < h ? 0.047 : 0.068,
        nx = Math.min(300, Math.round((2 * C.X) / pas)),
        nz = Math.round((C.Z1 - C.Z0) / ((2 * C.X) / nx));
      W = nappe(nx, Math.min(250, nz));
      allouer();
    };
    const cases = (x, z) => [(x / (2 * C.X) + 0.5) * W.nx - 0.5, ((z - C.Z0) / (C.Z1 - C.Z0)) * W.nz - 0.5];
    O.lieu = (voie, prof) => {
      const z = PROF(prof),
        x = voie * C.demi(z) * 0.86,
        e = C.ecran(x, z);
      return {x, z, px: e.x, py: e.y, k: e.k};
    };
    O.goutte = (voie, prof, hex, force) => {
      if (!W) return;
      const p = O.lieu(voie, prof),
        q = cases(p.x, p.z);
      W.goutte(q[0], q[1], teinte(hex), 0.9 + 2.6 * force, 1.3 + 1.7 * force);
    };
    O.toucher = (px, py, hex, force) => {
      const m = W && C.monde(px, py);
      if (!m || m.z > C.Z1 * 0.9) return null;
      const q = cases(m.x, m.z);
      W.goutte(q[0], q[1], teinte(hex || '#bfefff'), 0.9 + 2.4 * force, 1.3 + 1.6 * force);
      return m;
    };
    O.vague = (hex, force) => {
      if (W) W.ligne(8, teinte(hex), force);
    };
    O.avancer = (dt) => {
      if (!W) return 0;
      reste = Math.min(reste + dt * 60, 3.99);
      let n = 0;
      while (reste >= 1) {
        if (W.repos < 40) W.pas();
        reste--;
        n++;
      }
      return n;
    };
    O.dessiner = (E) => {
      if (perdu || !W) return;
      W.textures();
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_2D, tn);
      g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, W.nx, W.nz, g.RGBA, g.UNSIGNED_BYTE, W.TN);
      g.activeTexture(g.TEXTURE1);
      g.bindTexture(g.TEXTURE_2D, tc);
      g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, W.nx, W.nz, g.RGBA, g.UNSIGNED_BYTE, W.TC);
      g.uniform1i(U.N, 0);
      g.uniform1i(U.C, 1);
      g.uniform2f(U.R, cv.width, cv.height);
      g.uniform1f(U.T, E.t % 600);
      g.uniform4f(U.cam, oeil.h, oeil.f, C.si, C.co);
      g.uniform4f(U.G, C.X, C.Z0, C.Z1, 0);
      g.uniform4f(U.M, E.x, E.sous, E.or, 1);
      const s = eclaire(E.lune);
      g.uniform3f(U.Lu, s[0], s[1], s[2]);
      g.drawArrays(g.TRIANGLES, 0, 3);
    };
    O.calme = () => !W || W.repos >= 40;
    O.nappe = () => W;
    O.detruire = () => {
      cv.removeEventListener('webglcontextlost', cperdu);
      cv.removeEventListener('webglcontextrestored', crendu);
      const x = g.getExtension('WEBGL_lose_context');
      if (x) x.loseContext();
    };
    return O;
  }

  /* ---------- la version à plat : les mêmes ronds, en ellipses ---------- */
  function plat(cv) {
    const g = cv.getContext('2d');
    let L = 0,
      H = 0,
      C = null,
      d = 1,
      A = [];
    const O = {gl: false, perdue: () => false};
    O.taille = (l, h, q) => {
      L = l;
      H = h;
      d = q;
      cv.width = Math.round(l * q);
      cv.height = Math.round(h * q);
      C = camera(l, h);
    };
    O.lieu = (voie, prof) => {
      const z = PROF(prof),
        x = voie * C.demi(z) * 0.86,
        e = C.ecran(x, z);
      return {x, z, px: e.x, py: e.y, k: e.k};
    };
    const ajouter = (px, py, k, hex, force) => {
      A.push({px, py, k, hex, force, a: 0});
      if (A.length > 60) A.shift();
    };
    O.goutte = (voie, prof, hex, force) => {
      const p = O.lieu(voie, prof);
      ajouter(p.px, p.py, p.k, hex, force);
    };
    O.toucher = (px, py, hex, force) => {
      const m = C.monde(px, py);
      if (!m || m.z > 11) return null;
      ajouter(px, py, C.ecran(m.x, m.z).k, hex || '#bfefff', force);
      return m;
    };
    O.vague = (hex, force) => {
      A.push({plan: 1, hex, force, a: 0});
    };
    O.avancer = (dt) => {
      A.forEach((x) => {
        x.a += dt;
      });
      A = A.filter((x) => x.a < (x.plan ? 2.4 : 1.7));
      return 1;
    };
    O.dessiner = (E) => {
      g.setTransform(d, 0, 0, d, 0, 0);
      const h = (H / 2) * (1 - oeil.horizon),
        ciel = g.createLinearGradient(0, 0, 0, h),
        eau = g.createLinearGradient(0, h, 0, H),
        s = E.sous,
        m = (a, b) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(s, E.x * 0.6))).join() + ')';
      ciel.addColorStop(0, m([5, 20, 38], [6, 14, 26]));
      ciel.addColorStop(1, m([38, 104, 128], [30, 46, 66]));
      eau.addColorStop(0, m([32, 92, 112], [16, 34, 50]));
      eau.addColorStop(1, m([4, 30, 46], [3, 10, 20]));
      g.fillStyle = ciel;
      g.fillRect(0, 0, L, h + 1);
      g.fillStyle = eau;
      g.fillRect(0, h, L, H - h);
      const q = eclaire(E.lune),
        u = C.ecran(1.2, 9.7 / 1.0),
        lx = u.px == null ? u.x : u.px,
        ly = h * 0.36,
        r = 17;
      g.save();
      g.translate(lx, ly);
      g.beginPath();
      g.arc(0, 0, r, 0, 6.2832);
      g.clip();
      g.fillStyle = 'rgba(200,225,235,.10)';
      g.fillRect(-r, -r, 2 * r, 2 * r);
      g.rotate(Math.atan2(-q[1], q[0]));
      g.fillStyle = 'rgba(238,246,244,' + (0.92 * (1 - 0.6 * Math.max(s, E.x))).toFixed(2) + ')';
      g.beginPath();
      g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
      g.ellipse(0, 0, r * Math.abs(q[2]), r, 0, Math.PI / 2, -Math.PI / 2, q[2] < 0);
      g.fill();
      g.restore();
      if (E.or > 0.01) {
        g.globalAlpha = E.or * 0.5;
        const o = g.createLinearGradient(0, h - 90, 0, h + 90);
        o.addColorStop(0, 'rgba(255,200,100,0)');
        o.addColorStop(0.5, 'rgba(255,205,110,1)');
        o.addColorStop(1, 'rgba(255,200,100,0)');
        g.fillStyle = o;
        g.fillRect(0, h - 90, L, 180);
        g.globalAlpha = 1;
      }
      A.forEach((x) => {
        g.strokeStyle = x.hex;
        if (x.plan) {
          const p = C.ecran(0, 1.6 + x.a * 4.4);
          g.globalAlpha = 0.7 * (1 - x.a / 2.4);
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(0, p.y);
          g.lineTo(L, p.y);
          g.stroke();
          return;
        }
        for (let q = 0; q < 3; q++) {
          const a = x.a - q * 0.16;
          if (a <= 0) continue;
          const r = a * 1.25 * x.k;
          g.globalAlpha = Math.max(0, (0.5 + 0.5 * x.force) * Math.exp(-a * 2.3) * (1 - 0.6 * s));
          g.lineWidth = 1 + 2 * x.force;
          g.beginPath();
          g.ellipse(x.px, x.py, r, r * 0.34, 0, 0, 6.2832);
          g.stroke();
        }
      });
      g.globalAlpha = 1;
    };
    O.calme = () => !A.length;
    O.detruire = () => {
      A = [];
    };
    return O;
  }
  window.ONDE = {creer, plat, nappe, camera, teinte, eclaire, PROF};
})();
