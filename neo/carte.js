'use strict';
/* La carte de ta vie : la Terre de nuit, éclairée par tes paiements sur place. Une lumière = un paiement, posée dans la ville où tu l'as fait.
   Les côtes du monde viennent de terre.js ; le détail de tes régions (communes, fleuves) de carte.json, dans ton dépôt privé.
   Les séjours viennent de NEO.sejours (base.js). La puce graphique dessine la boule ; sans elle, un dessin au trait prend le relais. */
(function () {
  const NEO = window.NEO,
    F = NEO.filtre,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o);
  const RAD = Math.PI / 180,
    RT = 6371,
    TG = 0.42; // rayon de la Terre en km ; demi-largeur du regard
  const bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    mixe = (a, b, f) => a + (b - a) * f,
    doux = (t) => t * t * (3 - 2 * t);
  const pas = (a, b, v) => doux(bor((v - a) / (b - a), 0, 1));
  const COUL = ['#3dacff', '#46f0d2', '#ffd36a', '#8f66ef', '#ff8a72', '#b1b0b8'];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const S = {vu: false, T: 0, L: 390, H: 560, d: 2, j: null, cam: null, vol: null, jeu: null, sel: -1, al: 0, lent: 0, proche: 0};
  const K = {}; // l'œil : tout ce qui sert à projeter, recalculé à chaque image
  let el,
    cv,
    gl,
    tc,
    ctx,
    noms,
    D = null,
    raf = 0,
    dernier = 0,
    reveil = 0,
    fonds = null,
    allumees = null,
    etiq = [],
    prog = {},
    tex = {},
    tampon = null;

  /* ---------- géométrie ---------- */
  const sc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vec = (lat, lon) => {
    const a = lat * RAD,
      o = lon * RAD,
      c = Math.cos(a);
    return [c * Math.sin(o), Math.sin(a), c * Math.cos(o)];
  };
  const est = (lon) => [Math.cos(lon * RAD), 0, -Math.sin(lon * RAD)];
  const nord = (lat, lon) => {
    const a = lat * RAD,
      o = lon * RAD;
    return [-Math.sin(a) * Math.sin(o), Math.cos(a), -Math.sin(a) * Math.cos(o)];
  };
  const angle = (a, b) => Math.acos(bor(sc(a, b), -1, 1));
  const versLL = (p) => ({lat: Math.asin(bor(p[1], -1, 1)) / RAD, lon: Math.atan2(p[0], p[2]) / RAD});
  function entre(a, b, t) {
    // sur l'arc le plus court
    const w = angle(a, b);
    if (w < 1e-9) return a;
    const s = Math.sin(w),
      x = Math.sin((1 - t) * w) / s,
      y = Math.sin(t * w) / s;
    return [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
  }
  function decoder(s, p) {
    // tracés écrits en écarts, une précision de 10^-p degré
    const L = [],
      f = Math.pow(10, -p);
    let i = 0,
      x = 0,
      y = 0;
    const un = () => {
      let r = 0,
        d = 0,
        c;
      do {
        c = s.charCodeAt(i++) - 63;
        r |= (c & 31) << d;
        d += 5;
      } while (c >= 32);
      return r & 1 ? ~(r >> 1) : r >> 1;
    };
    while (i < s.length) {
      x += un();
      y += un();
      L.push([x * f, y * f]);
    }
    return L;
  }
  function regarder() {
    // place l'œil : au sud du point visé, penché
    const c = S.cam,
      G = vec(c.lat, c.lon),
      E = est(c.lon),
      N = nord(c.lat, c.lon),
      s = Math.sin(c.p),
      k = Math.cos(c.p);
    K.G = G;
    K.r = E;
    K.o = G.map((g, i) => c.d * (g * k - N[i] * s));
    K.f = G.map((g, i) => -g * k + N[i] * s);
    K.u = G.map((g, i) => g * s + N[i] * k);
    K.e = G.map((g, i) => g + K.o[i]);
    K.c = 2 * c.d * k + c.d * c.d;
    K.foc = S.L / 2 / TG;
    K.cx = S.L / 2;
    K.cy = S.H * 0.55;
    K.ee = 1 + K.c;
  }
  function projeter(q, h) {
    // [x, y, profondeur, visible]
    const m = 1 + (h || 0),
      w = [q[0] * m - K.G[0] - K.o[0], q[1] * m - K.G[1] - K.o[1], q[2] * m - K.G[2] - K.o[2]],
      z = sc(w, K.f);
    if (z <= 1e-6) return [0, 0, z, false];
    let vu = sc(K.e, q) > 1;
    if (!vu && h) {
      const l = Math.hypot(w[0], w[1], w[2]),
        t = -sc(K.e, w) / l,
        r = K.ee - t * t;
      vu = r > 1 || l < t - Math.sqrt(1 - r);
    }
    return [K.cx + (K.foc * sc(w, K.r)) / z, K.cy - (K.foc * sc(w, K.u)) / z, z, vu];
  }
  const largeur = (km) => km / (2 * TG * RT); // distance de l'œil pour voir « km » de large

  /* ---------- tes endroits ---------- */
  function preparer() {
    const X = NEO.base(NEO.M),
      R0 = (window.MARCHANDS && window.MARCHANDS.reperes) || {},
      SJ = NEO.sejours(NEO.M);
    if (D && D.X === X && D.fonds === fonds) return false;
    const T = NEO.T,
      b = B(),
      V = {},
      L = [];
    (R0.villes || []).forEach((v) => {
      V[v[0]] = {nom: v[0], lat: v[1], lon: v[2], zone: v[3], q: vec(v[1], v[2]), L: [], v: 0};
    });
    X.L.forEach((x) => {
      const v = V[x.ville];
      if (v && !x.enLigne) {
        v.L.push(x);
        if (x.v < 0) v.v -= x.v;
      }
    });
    const villes = Object.values(V).filter((v) => v.L.length);
    // les paiements d'une ville se rangent en tournesol autour d'elle, du premier au dernier
    villes.forEach((v) => {
      v.dens = bor(5 / Math.sqrt(v.L.length), 0.3, 0.92);
      const E = est(v.lon),
        N = nord(v.lat, v.lon);
      v.L.forEach((x, k) => {
        const r = (0.2 * Math.sqrt(k + 0.4)) / RT,
          a = k * 2.399963,
          ex = Math.cos(a) * r,
          ny = Math.sin(a) * r,
          q = v.q.map((c, i) => c + E[i] * ex + N[i] * ny);
        L.push({x, v, q, r: bor(1.15 * Math.pow(Math.abs(x.v), 0.36), 1.5, 9), c: rgb(teinte(x)), a: 1, b: 1});
      });
    });
    const today = T.auj,
      num = window.TEMPS.num,
      noms = R0.zones || {};
    const sej = SJ.map((s, k) => {
      const n = SJ[k + 1],
        fin = n ? n.ja - 1 : num(NEO.M.connuLe),
        c = {};
      s.L.forEach((x) => {
        if (V[x.ville]) c[x.ville] = (c[x.ville] || 0) + 1;
      });
      const pr = Object.keys(c).sort((p, q) => c[q] - c[p])[0];
      return {
        k,
        zone: s.zone,
        nom: s.nom,
        a: s.a,
        z: n ? b.addDays(n.a, -1) : NEO.M.connuLe,
        ja: s.ja,
        jz: fin,
        jours: fin - s.ja + 1,
        ville: V[pr],
        n: s.L.length
      };
    });
    const Z = {};
    sej.forEach((s) => {
      const z = (Z[s.zone] = Z[s.zone] || {cle: s.zone, nom: (noms[s.zone] || {}).nom || 'à ' + s.zone, S: [], jours: 0});
      z.S.push(s);
      z.jours += s.jours;
    });
    Object.keys(V).forEach((k) => {
      const v = V[k];
      if (v.L.length && !Z[v.zone]) Z[v.zone] = {cle: v.zone, nom: (noms[v.zone] || {}).nom || 'à ' + v.zone, S: [], jours: 0};
    });
    const zones = Object.values(Z).sort((x, y) => y.jours - x.jours);
    zones.forEach((z, i) => {
      z.coul = COUL[Math.min(i, COUL.length - 1)];
      z.villes = villes.filter((v) => v.zone === z.cle);
      const n = z.villes.reduce((s, v) => s + v.L.length, 0) || 1;
      z.lat = z.villes.reduce((s, v) => s + v.lat * v.L.length, 0) / n;
      z.lon = z.villes.reduce((s, v) => s + v.lon * v.L.length, 0) / n;
      z.q = vec(z.lat, z.lon);
      z.v = z.villes.reduce((s, v) => s + v.v, 0);
      z.n = n;
      const f = fonds && fonds.fenetres.find((w) => w.nom === z.cle),
        k = Math.cos(z.lat * RAD) * 111.2;
      z.fen = f || null;
      z.court = z.cle.replace(/ et (sa|ses) .*$/, '');
      z.km = f ? (f.boite[2] - f.boite[0]) * k : Math.max(120, ...z.villes.map((v) => angle(v.q, z.q) * RT * 2.6));
      if (f) {
        z.vlat = mixe(z.lat, (f.boite[1] + f.boite[3]) / 2, 0.55);
        z.vlon = mixe(z.lon, (f.boite[0] + f.boite[2]) / 2, 0.55);
      } else {
        z.vlat = z.lat;
        z.vlon = z.lon;
      }
    });
    const vols = [],
      par = {};
    for (let k = 1; k < sej.length; k++) {
      const a = sej[k - 1],
        z = sej[k];
      if (!a.ville || !z.ville) continue;
      vols.push({k, a: a.ville.q, z: z.ville.q, w: angle(a.ville.q, z.ville.q), za: a.zone, zz: z.zone});
      const c = [a.ville.nom, z.ville.nom].sort().join('|');
      (par[c] = par[c] || {a: a.ville.q, z: z.ville.q, w: angle(a.ville.q, z.ville.q), n: 0, ca: Z[a.zone].coul, cz: Z[z.zone].coul}).n++;
    }
    const lo = zones.map((z) => z.lon),
      la = zones.map((z) => z.lat);
    D = {
      X,
      fonds,
      V,
      villes: villes.sort((x, y) => y.v - x.v),
      L,
      sej,
      zones,
      Z,
      vols,
      arcs: Object.values(par),
      km: vols.reduce((s, v) => s + v.w * RT, 0),
      j0: sej.length ? sej[0].ja : 0,
      j1: num(NEO.M.connuLe),
      mx: Math.max(...villes.map((v) => v.v), 1),
      globe: {
        lat: bor((Math.min(...la) + Math.max(...la)) / 2 - 1, -30, 40),
        lon: (Math.min(...lo) + Math.max(...lo)) / 2,
        d: 2.12,
        p: 0.1
      },
      today
    };
    return true;
  }
  const teinte = (x) => window.HORIZON.TEINTE[x.grp] || window.HORIZON.TEINTE.Autres;
  const vueZone = (z) => ({lat: z.vlat, lon: z.vlon, d: largeur(z.km * (z.fen && !z.fen.pleine ? 0.9 : 0.8)), p: 0.6}),
    vueVille = (v) => ({lat: v.lat, lon: v.lon, d: largeur(24), p: 0.7});
  const sejourA = (j) => {
    let r = D.sej[0];
    for (const s of D.sej) if (s.ja <= j) r = s;
    return r;
  };
  const perZone = (z) => ({
    a: z.S[0].a,
    b: z.S[z.S.length - 1].z,
    nom: 'quand tu étais ' + z.nom,
    seg: z.S.map((s) => ({a: s.a, b: s.z})),
    cle: 'zone:' + z.cle
  });

  /* ---------- les fonds de carte, peints une fois : rouge = terre, vert = côte, bleu = fleuves et communes ---------- */
  function peindre(w, n, m) {
    const c = document.createElement('canvas');
    c.width = n;
    c.height = m;
    const x = c.getContext('2d'),
      b = w.boite,
      X = (q) => ((q[0] - b[0]) / (b[2] - b[0])) * n,
      Y = (q) => ((b[3] - q[1]) / (b[3] - b[1])) * m;
    const tracer = (L, ferme) => {
      x.beginPath();
      L.forEach((l) => {
        let av = null;
        l.forEach((q, i) => {
          if (i && !(Math.abs(q[0] - av[0]) > 180)) x.lineTo(X(q), Y(q));
          else x.moveTo(X(q), Y(q));
          av = q;
        });
        if (ferme) x.closePath();
      });
    };
    x.fillStyle = w.pleine ? '#f00' : '#000';
    x.fillRect(0, 0, n, m);
    x.globalCompositeOperation = 'lighter';
    x.lineJoin = x.lineCap = 'round';
    const lire = (L) => (L || []).map((s) => (typeof s === 'string' ? decoder(s, w.p) : s)),
      terre = lire(w.terre),
      cote = w.cote ? lire(w.cote) : terre;
    if (terre.length) {
      tracer(terre, true);
      x.fillStyle = '#f00';
      x.fill('evenodd');
      if (w.niveau === 2) {
        x.strokeStyle = '#f00';
        x.lineWidth = 1.5;
        x.stroke();
      }
    }
    x.strokeStyle = '#010';
    [
      [w.fin * 9, '#001a00'],
      [w.fin * 4.5, '#003000'],
      [w.fin, '#00ff00']
    ].forEach(([l, s]) => {
      tracer(cote);
      x.lineWidth = l;
      x.strokeStyle = s;
      x.stroke();
    });
    if (w.bords) {
      tracer(lire(w.bords));
      x.strokeStyle = '#000060';
      x.lineWidth = w.niveau === 2 ? 3.2 : 1.3;
      x.stroke();
    }
    if (w.eau) {
      tracer(lire(w.eau));
      x.strokeStyle = '#0000ff';
      x.lineWidth = w.niveau === 2 ? 7 : 2;
      x.stroke();
    }
    return c;
  }
  function texture(cle, faire, rep) {
    if (tex[cle]) return tex[cle];
    const t = (tex[cle] = gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, faire());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  }
  const MONDE = () => ({boite: [-180, -90, 180, 90], p: 1, terre: window.TERRE || [], fin: 1.1});
  function fenetres() {
    // les deux fonds utiles d'ici : une vue large et la plus proche
    const F0 = (fonds && fonds.fenetres) || [],
      c = S.cam,
      dans = (f) => {
        const b = f.boite;
        return c.lon > b[0] - 0.5 && c.lon < b[2] + 0.5 && c.lat > b[1] - 0.5 && c.lat < b[3] + 0.5;
      };
    const dist = (f) => Math.hypot((f.boite[0] + f.boite[2]) / 2 - c.lon, (f.boite[1] + f.boite[3]) / 2 - c.lat),
      pr = (n) => F0.filter((f) => f.niveau === n && dans(f)).sort((x, y) => dist(x) - dist(y))[0];
    return [pr(1), pr(2)];
  }

  /* ---------- la puce graphique ---------- */
  const VP = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FP = `precision highp float;uniform vec2 C;uniform float D,foc,c,al,air,ee;uniform vec3 e,r,u,f,sol;uniform sampler2D M,A,Z;uniform vec4 bA,bZ;uniform vec2 pA;uniform float loin;
vec4 fen(sampler2D s,vec4 b,vec2 g,float p){vec2 q=vec2((g.x-b.x)/(b.z-b.x),(b.w-g.y)/(b.w-b.y)),m=min(q,1.-q);return vec4(texture2D(s,clamp(q,0.,1.)).rgb,p*smoothstep(0.,.06,min(m.x,m.y)));}
float pts(vec2 g,float s,float px){float l=floor(g.y/s)+.5,k=cos(l*s*.0174533),x=g.x*k/s+.5*mod(l-.5,2.);vec2 q=vec2(fract(x)-.5,fract(g.y/s)-.5)*s/px;return (1.-smoothstep(.55,1.55,length(q)));}
void main(){vec2 q=(gl_FragCoord.xy/D-C)/foc;vec3 v=normalize(f+r*q.x+u*q.y);float b=dot(v,e),h=b*b-c;
 if(b>0.||h<0.){float m=b>0.?9.:sqrt(max(0.,ee-b*b))-1.,k=exp(-m/air),j=smoothstep(-.35,.45,dot(normalize(e+v*max(0.,-b)),sol));vec3 s=mix(vec3(.05,.20,.34),vec3(.22,.62,.86),j)*k*(.55+.45*k);gl_FragColor=vec4(s,k*.85)*al;return;}
 float s=sqrt(h),t=c/(s-b);vec3 p=e+v*t;vec2 g=vec2(atan(p.x,p.z),asin(clamp(p.y,-1.,1.)))*57.29578;float inc=clamp(-dot(v,p),0.,1.),px=t/foc*57.29578;
 vec3 w=texture2D(M,vec2(g.x/360.+.5,.5-g.y/180.)).rgb;vec4 x=fen(A,bA,g,pA.x);x.g*=.45+.55*loin;x.b*=loin;w=mix(w,x.rgb,x.a);x=fen(Z,bZ,g,pA.y);w=mix(w,x.rgb,x.a);
 float j=smoothstep(-.16,.26,dot(p,sol)),n=log2(px*8.5),n0=floor(n),d=mix(pts(g,exp2(n0),px),pts(g,exp2(n0+1.),px),smoothstep(.12,.88,n-n0));
 vec3 mer=mix(vec3(.010,.050,.100),vec3(.026,.150,.240),j)*(.5+.5*inc),o=mix(vec3(.030,.112,.172),vec3(.062,.225,.300),j)*(.6+.4*inc);
 vec3 k=mix(mer,o,w.r);k+=w.r*d*mix(vec3(.11,.27,.36),vec3(.20,.44,.50),j)*(.35+.65*inc);k+=w.g*mix(vec3(.24,.66,.82),vec3(.36,.80,.90),j)*(.35+.65*inc);
 k+=smoothstep(.05,.30,w.b)*(1.-smoothstep(.42,.62,w.b))*vec3(.055,.15,.21);k=mix(k,vec3(.10,.42,.62),smoothstep(.55,.95,w.b)*.75);
 k+=pow(1.-inc,3.2)*mix(vec3(.05,.24,.38),vec3(.16,.52,.72),j);gl_FragColor=vec4(k,1.)*al;}`;
  const VL = `precision highp float;attribute vec4 a,c;uniform vec2 R;uniform float D;varying vec4 v;varying float n;void main(){gl_Position=vec4(a.x/R.x*2.-1.,1.-a.y/R.y*2.,0.,1.);float h=mix(4.4,2.7,smoothstep(2.,14.,a.z));n=1./h;gl_PointSize=max(3.,a.z*h*2.*D);v=vec4(c.rgb,a.w);}`;
  const FL = `precision mediump float;varying vec4 v;varying float n;void main(){vec2 p=gl_PointCoord*2.-1.;float d=length(p);if(d>1.)discard;float co=(1.-smoothstep(n*.72,n*1.1,d)),h=pow(1.-d,2.6)*.55;vec3 c=(v.rgb*(co*.9+h)+vec3(1.)*co*max(0.,1.-d/n*.95)*.55)*v.a;gl_FragColor=vec4(c,0.);}`;
  function initGL() {
    gl = cv.getContext('webgl', {alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false});
    if (!gl) return false;
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!hp || hp.precision < 23) {
      gl = null;
      return false;
    }
    const co = (t, s) => {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('carte : ' + gl.getShaderInfoLog(x));
      return x;
    };
    const lier = (vs, fs, U) => {
      const p = gl.createProgram();
      gl.attachShader(p, co(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, co(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('carte : ' + gl.getProgramInfoLog(p));
      const u = {};
      U.forEach((k) => {
        u[k] = gl.getUniformLocation(p, k);
      });
      return {p, u};
    };
    prog = {
      boule: lier(VP, FP, ['C', 'D', 'foc', 'c', 'al', 'air', 'ee', 'e', 'r', 'u', 'f', 'sol', 'M', 'A', 'Z', 'bA', 'bZ', 'pA', 'loin']),
      lum: lier(VL, FL, ['R', 'D'])
    };
    prog.boule.a = gl.getAttribLocation(prog.boule.p, 'a');
    prog.lum.a = gl.getAttribLocation(prog.lum.p, 'a');
    prog.lum.c = gl.getAttribLocation(prog.lum.p, 'c');
    prog.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, prog.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    prog.pts = gl.createBuffer();
    tex = {};
    return true;
  }
  const soleil = () => {
    const s = window.ASTRES.sousSoleil(Date.now());
    return vec(s.lat, s.lon);
  };
  // ce que chaque ville a reçu à l'instant montré : jusqu'à ce jour-là, et selon le filtre
  function compterVilles() {
    const jour = S.j == null ? 1e9 : S.j;
    D.villes.forEach((v) => {
      v.vis = 0;
      v.nv = 0;
      v.L.forEach((x) => {
        if (x.j <= jour && (!allumees || allumees.has(x.i))) {
          v.vis += Math.abs(x.v);
          v.nv++;
        }
      });
    });
  }
  function lumieres() {
    // place chaque lumière à l'écran ; de loin, une ville entière n'est qu'une lueur
    const n = D.villes.length + D.L.length;
    if (!tampon || tampon.length !== n * 8) tampon = new Float32Array(n * 8);
    const pr = (S.proche = 1 - pas(0.05, 0.5, S.cam.d)),
      gr = bor(0.62 * Math.pow(0.0125 / S.cam.d, 0.62), 0.4, 1.6),
      ser = pas(0.02, 0.005, S.cam.d);
    let k = 0;
    const jour = S.j == null ? 1e9 : S.j,
      met = (q, r, c, a) => {
        const s = projeter(q);
        if (!s[3] || a < 0.01 || s[0] < -40 || s[0] > S.L + 40 || s[1] < -40 || s[1] > S.H + 40) return null;
        tampon.set([s[0], s[1], r, a, c[0], c[1], c[2], 1], k++ * 8);
        return s;
      };
    compterVilles();
    D.villes.forEach((v) => {
      const m = v.vis,
        act = !allumees || v.nv;
      v.s = projeter(v.q);
      if (m || !act) met(v.q, 2.2 + 5.2 * Math.pow((m || 40) / D.mx, 0.32), [1, 0.86, 0.62], (act ? 0.95 : 0.12) * (1 - pr * 0.8) * S.al);
    });
    if (pr > 0.02)
      D.L.forEach((l) => {
        const d = jour - l.x.j;
        if (d < 0) {
          l.s = null;
          return;
        }
        const eclat = S.j != null && d < 12 ? 1.7 - d / 17 : 1;
        l.vis = !allumees || allumees.has(l.x.i);
        l.s = met(l.q, l.r * gr * eclat, l.c, (l.vis ? mixe(l.v.dens, 0.92, ser) : 0.08) * pr * S.al);
      });
    return k;
  }
  function dessiner() {
    regarder();
    const n = lumieres();
    if (!gl) {
      dessinerSans();
      return;
    }
    const [A, Z] = fenetres(),
      u = prog.boule.u,
      c = S.cam;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog.boule.p);
    gl.disable(gl.BLEND);
    const met = (i, t, s) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(s, i);
      },
      fd = (f) => texture(f.nom, () => peindre(Object.assign({fin: f.niveau === 2 ? 4.6 : 1.5}, f), 1024, 1024)),
      monde = texture('monde', () => peindre(MONDE(), 2048, 1024), true);
    met(0, monde, u.M);
    met(1, A ? fd(A) : monde, u.A);
    met(2, Z ? fd(Z) : monde, u.Z);
    gl.uniform4fv(u.bA, A ? A.boite : [0, 0, 1, 1]);
    gl.uniform4fv(u.bZ, Z ? Z.boite : [0, 0, 1, 1]);
    gl.uniform2f(u.pA, A ? 1 - pas(0.55, 1.1, c.d) : 0, Z ? 1 - pas(0.05, 0.12, c.d) : 0);
    gl.uniform1f(u.loin, pas(0.02, 0.09, c.d));
    gl.uniform2f(u.C, K.cx, S.H - K.cy);
    gl.uniform1f(u.D, S.d);
    gl.uniform1f(u.foc, K.foc);
    gl.uniform1f(u.c, K.c);
    gl.uniform1f(u.ee, K.ee);
    gl.uniform1f(u.al, S.al);
    gl.uniform1f(u.air, 0.004 + 0.045 * Math.min(1, c.d));
    ['e', 'r', 'u', 'f'].forEach((k) => gl.uniform3fv(u[k], K[k]));
    gl.uniform3fv(u.sol, S.sol || (S.sol = soleil()));
    gl.bindBuffer(gl.ARRAY_BUFFER, prog.quad);
    gl.enableVertexAttribArray(prog.boule.a);
    gl.vertexAttribPointer(prog.boule.a, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (prog.boule.a !== prog.lum.a && prog.boule.a !== prog.lum.c) gl.disableVertexAttribArray(prog.boule.a);
    gl.useProgram(prog.lum.p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER, prog.pts);
    gl.bufferData(gl.ARRAY_BUFFER, tampon.subarray(0, n * 8), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(prog.lum.a);
    gl.enableVertexAttribArray(prog.lum.c);
    gl.vertexAttribPointer(prog.lum.a, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(prog.lum.c, 4, gl.FLOAT, false, 32, 16);
    gl.uniform2f(prog.lum.u.R, S.L, S.H);
    gl.uniform1f(prog.lum.u.D, S.d);
    gl.drawArrays(gl.POINTS, 0, n);
  }
  const traces = new Map();
  function lignes(L, p) {
    let Q = traces.get(L);
    if (!Q) {
      Q = (L || []).map((s) => (typeof s === 'string' ? decoder(s, p) : s).map((g) => vec(g[1], g[0])));
      traces.set(L, Q);
    }
    return Q;
  }
  function dessinerSans() {
    // au trait, pour un appareil sans puce graphique
    const c = cv._2d || (cv._2d = cv.getContext('2d'));
    if (!c) return;
    c.setTransform(S.d, 0, 0, S.d, 0, 0);
    c.clearRect(0, 0, S.L, S.H);
    c.globalAlpha = S.al;
    const n = Math.sqrt(K.ee),
      a = K.e.map((x) => x / n),
      t = Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
      u = [a[1] * t[2] - a[2] * t[1], a[2] * t[0] - a[0] * t[2], a[0] * t[1] - a[1] * t[0]],
      lu = Math.hypot(...u),
      U = u.map((x) => x / lu),
      W = [a[1] * U[2] - a[2] * U[1], a[2] * U[0] - a[0] * U[2], a[0] * U[1] - a[1] * U[0]],
      k = 1 / n,
      r = Math.sqrt(1 - k * k);
    c.beginPath();
    for (let i = 0; i <= 90; i++) {
      const f = (i / 90) * Math.PI * 2,
        q = a.map((x, m) => (x * k + (U[m] * Math.cos(f) + W[m] * Math.sin(f)) * r) * 0.99999),
        s = projeter(q);
      if (i) c.lineTo(s[0], s[1]);
      else c.moveTo(s[0], s[1]);
    }
    c.fillStyle = '#161333';
    c.fill();
    c.strokeStyle = 'rgba(120,210,245,.5)';
    c.lineWidth = 1.5;
    c.stroke();
    const [A, Z] = fenetres(),
      trace = (L, p, coul, l) => {
        c.beginPath();
        lignes(L, p).forEach((Q) => {
          let av = false;
          Q.forEach((g) => {
            const o = projeter(g);
            if (o[3]) {
              if (av) c.lineTo(o[0], o[1]);
              else c.moveTo(o[0], o[1]);
            }
            av = o[3];
          });
        });
        c.strokeStyle = coul;
        c.lineWidth = l;
        c.stroke();
      };
    if (S.cam.d > 0.5 || !A) trace(window.TERRE, 1, 'rgba(120,205,240,.75)', 1);
    else {
      trace(A.cote, A.p, 'rgba(120,205,240,.8)', 1.2);
      trace(A.bords, A.p, 'rgba(175,167,209,.35)', 1);
    }
    if (Z && S.cam.d < 0.09) {
      trace(Z.cote, Z.p, 'rgba(130,220,250,.9)', 1.4);
      trace(Z.bords, Z.p, 'rgba(175,167,209,.28)', 1);
    }
    c.globalCompositeOperation = 'lighter';
    const k2 = tampon;
    for (let i = 0; i < k2.length / 8; i++) {
      const o = i * 8;
      if (!k2[o + 7]) continue;
      c.fillStyle = 'rgb(' + [4, 5, 6].map((m) => Math.round(k2[o + m] * 255)).join() + ')';
      c.globalAlpha = k2[o + 3] * 0.25;
      c.beginPath();
      c.arc(k2[o], k2[o + 1], k2[o + 2] * 2.1, 0, 7);
      c.fill();
      c.globalAlpha = k2[o + 3];
      c.beginPath();
      c.arc(k2[o], k2[o + 1], Math.max(0.8, k2[o + 2]), 0, 7);
      c.fill();
      k2[o + 7] = 0;
    }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
  }

  /* ---------- par-dessus : trajets, colonnes de lumière, endroit choisi ---------- */
  const hauteur = (w, t) => 0.17 * w * Math.sin(Math.PI * t);
  function arc(c, a, z, w, coul, l, t0, t1) {
    // un trajet entre deux villes, au-dessus du sol
    const n = Math.max(10, Math.ceil(w * 46));
    let av = false;
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = mixe(t0, t1, i / n),
        s = projeter(entre(a, z, t), hauteur(w, t));
      if (s[3]) {
        if (av) c.lineTo(s[0], s[1]);
        else c.moveTo(s[0], s[1]);
      }
      av = s[3];
    }
    c.strokeStyle = coul;
    c.lineWidth = l;
    c.stroke();
  }
  function traits() {
    const c = ctx;
    c.setTransform(S.d, 0, 0, S.d, 0, 0);
    c.clearRect(0, 0, S.L, S.H);
    if (!D) return;
    c.globalAlpha = S.al;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const d = S.cam.d,
      jeu = S.j != null,
      pl = mixe(0.3, 1, pas(0.02, 0.12, d));
    if (jeu)
      D.vols.forEach((v) => {
        if (D.sej[v.k].ja <= S.j)
          arc(c, v.a, v.z, v.w, 'rgba(220,214,244,' + ((D.sej[v.k].ja > S.j - 60 ? 0.5 : 0.16) * pl).toFixed(2) + ')', 1.4, 0, 1);
      });
    else
      D.arcs.forEach((v) =>
        arc(
          c,
          v.a,
          v.z,
          v.w,
          'rgba(220,214,244,' + (bor(0.18 + 0.08 * v.n, 0, 0.6) * pl).toFixed(2) + ')',
          (0.9 + 0.35 * v.n) * mixe(0.6, 1, pl),
          0,
          1
        )
      );
    // la comète refait tes trajets, dans l'ordre
    const co = S.comete;
    if (co && !NEO.reduit) {
      const v = D.vols[co.k],
        t1 = co.t,
        t0 = Math.max(0, t1 - 0.34);
      for (let i = 0; i < 9; i++) {
        const a = mixe(t0, t1, i / 9),
          z = mixe(t0, t1, (i + 1) / 9);
        arc(c, v.a, v.z, v.w, 'rgba(255,255,255,' + (0.05 + 0.85 * Math.pow(i / 8, 2)).toFixed(2) + ')', 1 + (2.2 * i) / 8, a, z);
      }
      const s = projeter(entre(v.a, v.z, t1), hauteur(v.w, t1));
      if (s[3]) {
        const g = c.createRadialGradient(s[0], s[1], 0, s[0], s[1], 11);
        g.addColorStop(0, 'rgba(255,255,255,.95)');
        g.addColorStop(0.3, 'rgba(190,238,255,.55)');
        g.addColorStop(1, 'rgba(206,199,239,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(s[0], s[1], 11, 0, 7);
        c.fill();
      }
    }
    // une colonne par ville : sa hauteur est l'argent laissé là
    const vis = pas(1.6, 0.35, d);
    if (vis > 0.02) {
      const H = 0.19 * d,
        mx = Math.max(1, ...D.villes.filter((v) => v.s && v.s[3]).map((v) => v.vis));
      D.villes
        .slice()
        .sort((a, b) => b.lat - a.lat)
        .forEach((v) => {
          if (!v.s || !v.s[3] || !v.vis) {
            v.t = v.s;
            return;
          }
          const h = H * Math.sqrt(v.vis / mx),
            t = projeter(v.q, h),
            z = D.Z[v.zone].coul;
          v.t = t;
          const g = c.createLinearGradient(v.s[0], v.s[1], t[0], t[1]);
          g.addColorStop(0, 'rgba(255,255,255,.0)');
          g.addColorStop(0.15, z + 'aa');
          g.addColorStop(1, '#ffffff');
          c.globalAlpha = S.al * vis;
          c.strokeStyle = g;
          c.lineWidth = bor(5 * Math.pow(v.vis / mx, 0.25), 1.6, 5);
          c.beginPath();
          c.moveTo(v.s[0], v.s[1]);
          c.lineTo(t[0], t[1]);
          c.stroke();
        });
      c.globalAlpha = S.al;
    } else
      D.villes.forEach((v) => {
        v.t = v.s;
      });
    const ici = jeu ? sejourA(S.j) : D.sej[D.sej.length - 1];
    if (ici && ici.ville) {
      const s = projeter(ici.ville.q);
      if (s[3]) {
        const q = NEO.reduit ? 0.4 : (S.T * 0.5) % 1;
        c.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - q)).toFixed(2) + ')';
        c.lineWidth = 1.8;
        c.beginPath();
        c.ellipse(s[0], s[1], 6 + q * 20, (6 + q * 20) * mixe(1, Math.cos(S.cam.p), 1), 0, 0, 7);
        c.stroke();
      }
    }
    if (S.sel >= 0 && D.L[S.sel].s) {
      const l = D.L[S.sel],
        s = projeter(l.q);
      c.strokeStyle = '#fff';
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(s[0], s[1], l.r + 6, 0, 7);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  /* ---------- les noms ---------- */
  function ecrireNoms() {
    // de loin les régions, de près les villes ; chaque nom se touche
    if (!D) return;
    const loin = S.cam.d > 0.9,
      cle = loin + '|' + (S.j == null ? '' : Math.floor(S.j / 6)) + '|' + (allumees ? allumees.size : '');
    if (cle === S.cleN) return;
    S.cleN = cle;
    compterVilles(); // la carte peut écrire ses noms avant sa première image, pendant que tu descends vers elle
    const L = loin
      ? D.zones
          .filter((z) => z.villes.length)
          .map((z) => ({nom: z.court, v: z.villes.reduce((s, v) => s + (v.vis || 0), 0), q: z.q, dim: z.cle, coul: z.coul, p: z.v}))
      : D.villes.map((v) => ({nom: v.nom, v: v.vis || 0, q: v.q, dim: v.nom, coul: D.Z[v.zone].coul, p: v.v, ville: v}));
    etiq = L;
    noms.innerHTML = L.map(
      (n, k) =>
        '<button type="button" class="x-nom t-nom cache" data-act="t-nom" data-k="' +
        k +
        '" aria-pressed="' +
        F.choisi('lieu', n.dim) +
        '"><b><i style="--p:' +
        n.coul +
        '"></i>' +
        e(n.nom) +
        '</b><small class="n-m">' +
        B().eur0(n.v) +
        '</small></button>'
    ).join('');
    etiq.forEach((n, k) => {
      n.el = noms.children[k];
      n.l = n.el.offsetWidth;
      n.h = n.el.offsetHeight;
      n.va = false;
    });
  }
  function placerNoms() {
    const Q = [],
      ht = S.tete || 110;
    etiq
      .slice()
      .sort((a, b) => b.p - a.p)
      .forEach((n) => {
        const s = n.ville ? n.ville.t || projeter(n.q) : projeter(n.q);
        let va = s && s[3] && n.v > 0;
        if (va) {
          const gx = s[0] - n.l / 2,
            gy = s[1] - n.h - (n.ville ? 7 : 12);
          n.el.style.transform = 'translate3d(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px,0)';
          va =
            gx > 4 &&
            gx + n.l < S.L - 4 &&
            gy > ht &&
            gy + n.h < S.H - 6 &&
            !(gx + n.l > S.L - 62 && gy + n.h > S.H - 168) &&
            !Q.some((q) => gx < q[0] + q[2] + 4 && gx + n.l > q[0] - 4 && gy < q[1] + q[3] + 2 && gy + n.h > q[1] - 2);
          if (va) Q.push([gx, gy, n.l, n.h]);
        }
        if (n.va !== va) {
          n.va = va;
          n.el.classList.toggle('cache', !va);
        }
      });
  }

  /* ---------- le regard : voler, tourner, s'approcher ---------- */
  function voler(but, dur) {
    const a = S.cam,
      qa = vec(a.lat, a.lon),
      qb = vec(but.lat, but.lon),
      w = angle(qa, qb);
    if (NEO.reduit || !S.vu) {
      S.cam = Object.assign({}, but);
      S.vol = null;
      apresVol();
      return;
    }
    const haut = Math.max(a.d, but.d, Math.min(1.9, w * 1.45));
    S.vol = {
      a: Object.assign({}, a),
      b: but,
      qa,
      qb,
      w,
      t: 0,
      dur: dur || bor(0.75 + w * 1.7 + Math.abs(Math.log(a.d / but.d)) * 0.16, 0.7, 2.6),
      haut
    };
    reveiller();
  }
  function apresVol() {
    S.cleN = '';
    ecrireNoms();
    reveiller();
  }
  function avancerVol(dt) {
    const v = S.vol;
    v.t = Math.min(1, v.t + dt / v.dur);
    const t = v.t < 0.5 ? 4 * v.t ** 3 : 1 - (-2 * v.t + 2) ** 3 / 2,
      m = versLL(entre(v.qa, v.qb, t)),
      lb = Math.log(v.haut),
      l0 = mixe(Math.log(v.a.d), Math.log(v.b.d), t),
      bosse = Math.sin(Math.PI * t) ** 1.2;
    S.cam = {
      lat: m.lat,
      lon: m.lon,
      d: Math.exp(Math.max(l0, mixe(l0, lb, bosse))),
      p: mixe(v.a.p, v.b.p, t) * (1 - 0.5 * bosse * bor(v.w, 0, 1))
    };
    if (v.t >= 1) {
      S.cam = Object.assign({}, v.b);
      S.vol = null;
      apresVol();
    }
  }
  function tourner(dx, dy) {
    const c = S.cam,
      k = c.d / K.foc / RAD;
    S.vol = null;
    c.lon = ((c.lon - (dx * k) / Math.max(0.25, Math.cos(c.lat * RAD)) + 540) % 360) - 180;
    c.lat = bor(c.lat + dy * k, -65, 75);
    bouger();
  }
  function approcher(f) {
    const c = S.cam;
    S.vol = null;
    c.d = bor(c.d / f, largeur(9), 2.6);
    c.p = mixe(0.1, 0.66, pas(1.2, 0.06, c.d));
    bouger();
  }
  function bouger() {
    arreter();
    S.cleN = S.cleN && S.cam.d > 0.9 === (S.cleN[0] === 't') ? S.cleN : '';
    ecrireNoms();
    reveiller();
  }

  /* ---------- le temps : la frise et le film ---------- */
  function aller(j, o) {
    // le jour montré ; null = toute ta vie
    S.j = j == null ? null : bor(j, D.j0, D.j1 + 0.99);
    if (!(o && o.film)) arreter();
    if (S.sel >= 0) lire(-1);
    if (S.j != null && !(o && o.sansVol)) {
      const s = sejourA(S.j);
      if (S.sejour !== s.k) {
        S.sejour = s.k;
        const z = D.Z[s.zone];
        voler(
          s.jours >= 12
            ? Object.assign(vueZone(z), {d: largeur(Math.max(z.km * 1.35, 110))})
            : Object.assign(vueZone(z), {d: largeur(430), p: 0.5})
        );
      }
    }
    if (S.j == null) S.sejour = -1;
    S.cleN = '';
    dire();
    reveiller();
  }
  function jouer() {
    // tout le film, en une minute environ
    if (S.jeu) {
      arreter();
      return;
    }
    S.jeu = {k: S.j == null || S.j >= D.j1 ? 0 : sejourA(S.j).k, t: 0};
    S.sejour = -1;
    aller(D.sej[S.jeu.k].ja, {film: 1});
    S.jeu.att = 0.5;
    marquer();
    reveiller();
  }
  function arreter() {
    if (S.jeu) {
      S.jeu = null;
      marquer();
    }
  }
  function marquer() {
    const b = $('t-jouer');
    if (b) {
      b.innerHTML = NEO.svg(S.jeu ? '<path d="M8 5.5v13M16 5.5v13"/>' : '<path d="M8 5l11 7-11 7z"/>', 22);
      b.setAttribute('aria-label', S.jeu ? 'Mettre en pause' : "Rejouer ta vie, du premier séjour à aujourd'hui");
      b.classList.toggle('on', !!S.jeu);
    }
  }
  function avancerFilm(dt) {
    const g = S.jeu,
      s = D.sej[g.k];
    if (S.vol) return;
    if (g.att > 0) {
      g.att -= dt;
      return;
    }
    const dur = NEO.reduit ? 1.3 : bor(0.35 + 0.15 * Math.sqrt(s.jours), 0.6, 2.2);
    g.t += dt / dur;
    S.j = mixe(s.ja, s.jz + 0.99, Math.min(1, g.t));
    dire();
    if (g.t < 1) return;
    if (g.k + 1 >= D.sej.length) {
      S.jeu = null;
      marquer();
      aller(null);
      voler(D.globe, 2.6);
      return;
    }
    g.k++;
    g.t = 0;
    g.att = 0.12;
    aller(D.sej[g.k].ja, {film: 1});
  }

  /* ---------- dire ---------- */
  const jours = (n) => B().plural(n, 'jour', 'jours'),
    dates = (a, z) => {
      const b = B(),
        an = a.slice(0, 4) === z.slice(0, 4),
        f = (d) => +d.slice(8) + ' ' + b.MOIS[+d.slice(5, 7) - 1];
      return a === z ? 'le ' + f(a) + ' ' + a.slice(0, 4) : f(a) + (an ? '' : ' ' + a.slice(0, 4)) + ' au ' + f(z) + ' ' + z.slice(0, 4);
    };
  const dansSejour = (x, s) => x.date >= s.a && x.date <= s.z;
  function dire() {
    if (!el || !D) return;
    const s = S.j == null ? null : sejourA(S.j),
      g = $('t-gros'),
      t = $('t-sous'),
      cle = s ? 's' + s.k + '|' + (F.actif() ? 1 : 0) : 'tout' + (allumees ? allumees.size : '');
    placerTete();
    if (cle === S.cleD) return;
    S.cleD = cle;
    if (s) {
      const L = F.liste('per').filter((x) => dansSejour(x, s)),
        v = F.val('per', L);
      g.textContent = D.Z[s.zone].court;
      t.innerHTML =
        e(dates(s.a, s.z)) + ', ' + jours(s.jours) + '<br>' + P(v, {rond: v >= 1000}) + ', soit ' + P(v / s.jours) + ' par jour';
    } else {
      const n = D.L.filter((l) => !allumees || allumees.has(l.x.i)).length,
        v = D.villes.filter((w) => w.L.some((x) => !allumees || allumees.has(x.i))).length;
      // un virement reçu n'a pas d'adresse : la carte le dit, au lieu de compter 0 ville et 0 paiement
      g.textContent = F.recu() && !n ? 'Sans lieu' : B().plural(v, 'ville');
      if (F.recu() && !n)
        t.innerHTML = "Un virement reçu n'a pas d'adresse.<br>Plus bas : ce que tu as reçu à chaque endroit où tu vivais.";
      else
        t.innerHTML =
          B().n(n).toLocaleString('fr-FR') +
          (n > 1 ? ' paiements' : ' paiement') +
          ' sur place' +
          (F.actif() ? ' dans ta sélection' : '') +
          '<br>' +
          (F.actif() ? '' : D.sej.length + ' séjours, ' + (Math.round(D.km / 1000) * 1000).toLocaleString('fr-FR') + ' km entre eux');
    }
  }
  function placerTete() {
    const p = $('t-tete-lec'),
      b = $('t-bande');
    if (!p || !b) return;
    const j = S.j == null ? D.j1 : S.j,
      f = bor((j - D.j0) / (D.j1 - D.j0), 0, 1);
    p.style.left = (f * 100).toFixed(2) + '%';
    b.classList.toggle('tout', S.j == null);
    const s = sejourA(j);
    b.setAttribute('aria-valuenow', String(Math.round(f * 100)));
    b.setAttribute('aria-valuetext', S.j == null ? 'Toute ta vie' : D.Z[s.zone].court + ', ' + dates(s.a, s.z));
  }
  function lire(i) {
    const b = $('t-lu');
    if (S.sel === i && i >= 0) return;
    S.sel = i;
    b.hidden = i < 0;
    if (i >= 0) {
      const x = D.L[i].x;
      b.innerHTML =
        '<i style="--p:' +
        teinte(x) +
        '"></i><span><b>' +
        e(x.nom) +
        '</b><small>' +
        e(B().fjs(x.date) + ' ' + x.date.slice(0, 4) + ' · ' + x.ville) +
        '</small></span><strong>' +
        P(x.v, {signe: x.v > 0}) +
        '</strong>' +
        NEO.svg(NEO.IC.suite, 18);
    }
    reveiller();
  }

  /* ---------- une image ---------- */
  const bouge = () => S.vol || S.jeu || S.al < 1 || S.va;
  function image(t) {
    raf = 0;
    if (!S.vu || document.hidden || !D) {
      dernier = 0;
      return;
    }
    if (NEO.enDefil()) {
      dernier = 0;
      raf = requestAnimationFrame(image);
      return;
    }
    const calme = performance.now() - reveil;
    if (dernier && calme > 2500 && !bouge() && t - dernier < 45) {
      raf = requestAnimationFrame(image);
      return;
    }
    const brut = dernier ? (t - dernier) / 1000 : 0.016,
      dt = Math.min(brut, S.lent > 1 ? 0.4 : 0.06);
    dernier = t;
    S.lent = brut > 0.09 ? Math.min(5, S.lent + 1) : Math.max(0, S.lent - 1);
    S.T += dt;
    if (S.al < 1) S.al = NEO.reduit ? 1 : Math.min(1, S.al + dt * 1.8);
    if (S.va) {
      S.va *= Math.exp(-dt * 4.2);
      if (Math.abs(S.va) < 6) S.va = 0;
      else {
        const c = S.cam;
        c.lon = ((c.lon - (S.va * dt * c.d) / K.foc / RAD / Math.max(0.25, Math.cos(c.lat * RAD)) + 540) % 360) - 180;
      }
    }
    if (S.vol) avancerVol(dt);
    if (S.jeu) avancerFilm(dt);
    if (S.comete) {
      const v = D.vols[S.comete.k];
      S.comete.t += dt / bor(0.9 + v.w * 1.6, 0.9, 2.6);
      if (S.comete.t > 1) S.comete = S.j != null ? null : {k: (S.comete.k + 1) % D.vols.length, t: 0};
    } else if (S.j == null && D.vols.length && S.al >= 1 && !NEO.reduit) S.comete = {k: 0, t: 0};
    dessiner();
    ecrireNoms();
    traits();
    placerNoms();
    if (NEO.reduit && !bouge()) return;
    if (calme > 20000 && !bouge()) return;
    raf = requestAnimationFrame(image);
  }
  function reveiller() {
    reveil = performance.now();
    if (!raf && S.vu && !document.hidden) raf = requestAnimationFrame(image);
  }

  /* ---------- toucher ---------- */
  function proche(x, y, tol) {
    let m = -1,
      d = tol;
    if (S.proche > 0.5)
      D.L.forEach((l, i) => {
        if (!l.s || !l.vis) return;
        const q = Math.max(0, Math.hypot(l.s[0] - x, l.s[1] - y) - l.r);
        if (q < d) {
          d = q;
          m = i;
        }
      });
    return m;
  }
  function lieu(dim) {
    const on = F.choisi('lieu', dim);
    F.basculer('lieu', dim);
    if (on) return;
    const v = D.V[dim],
      z = D.Z[dim];
    if (S.j == null) voler(v ? vueVille(v) : vueZone(z));
  }
  function gestes(z) {
    const pt = (ev) => {
      const r = z.getBoundingClientRect();
      return [ev.clientX - r.left, ev.clientY - r.top];
    };
    let d0 = null,
      pince = null;
    z.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('button')) return;
      const [x, y] = pt(ev);
      d0 = {x, y, px: x, py: y, t: NEO.heureDe(ev), souris: ev.pointerType === 'mouse', mv: false, vx: 0};
      S.va = 0;
    });
    z.addEventListener(
      'pointermove',
      (ev) => {
        const [x, y] = pt(ev);
        if (!d0) {
          if (ev.pointerType === 'mouse' && !ev.target.closest('button')) z.style.cursor = proche(x, y, 12) >= 0 ? 'pointer' : 'grab';
          return;
        }
        if (pince) return;
        if (!d0.mv && Math.hypot(x - d0.x, y - d0.y) > 7) d0.mv = true;
        if (d0.mv) {
          const t = NEO.heureDe(ev),
            dt = Math.max(8, t - d0.t);
          d0.vx = mixe(d0.vx, ((x - d0.px) / dt) * 1000, 0.5);
          d0.t = t;
          tourner(x - d0.px, d0.souris ? y - d0.py : 0);
          d0.px = x;
          d0.py = y;
        }
      },
      {passive: true}
    );
    const fin = (ev) => {
      const d = d0;
      d0 = null;
      if (!d || pince) return;
      if (d.mv) {
        if (Math.abs(d.vx) > 90 && !NEO.reduit && NEO.heureDe(ev) - d.t < 90) {
          S.va = bor(d.vx, -1600, 1600);
          reveiller();
        }
        return;
      }
      if (ev.type === 'pointercancel' || ev.target.closest('button')) return;
      const [x, y] = pt(ev),
        i = proche(x, y, d.souris ? 12 : 22);
      if (i >= 0) {
        if (S.sel === i) NEO.ficheOperation(D.L[i].x.o);
        else lire(i);
        return;
      }
      if (S.sel >= 0) {
        lire(-1);
        return;
      }
      let m = null,
        q = 30;
      D.villes.forEach((v) => {
        if (v.s && v.s[3]) {
          const k = Math.hypot(v.s[0] - x, v.s[1] - y);
          if (k < q) {
            q = k;
            m = v;
          }
        }
      });
      if (m) {
        if (S.cam.d > 0.5) voler(vueZone(D.Z[m.zone]));
        else voler(vueVille(m));
      }
    };
    z.addEventListener('pointerup', fin);
    z.addEventListener('pointercancel', fin);
    z.addEventListener('dblclick', (ev) => {
      if (!ev.target.closest('button')) approcher(2.2);
    });
    z.addEventListener(
      'wheel',
      (ev) => {
        if (!ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault();
        approcher(Math.exp(-ev.deltaY * 0.01));
      },
      {passive: false}
    );
    const deux = (ev) => {
      const [a, b] = ev.touches;
      return {
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
        d: Math.max(24, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
      };
    };
    z.addEventListener(
      'touchstart',
      (ev) => {
        if (ev.touches.length === 2) {
          ev.preventDefault();
          pince = deux(ev);
          d0 = null;
        }
      },
      {passive: false}
    );
    z.addEventListener(
      'touchmove',
      (ev) => {
        if (!pince || ev.touches.length !== 2) return;
        ev.preventDefault();
        const p = deux(ev);
        approcher(p.d / pince.d);
        tourner(p.x - pince.x, p.y - pince.y);
        pince = p;
      },
      {passive: false}
    );
    const lache = (ev) => {
      if (pince && ev.touches.length < 2)
        setTimeout(() => {
          pince = null;
        }, 60);
    };
    z.addEventListener('touchend', lache);
    z.addEventListener('touchcancel', lache);
    z.addEventListener('keydown', (ev) => {
      const k = {ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40]}[ev.key];
      if (k) {
        ev.preventDefault();
        ev.stopPropagation();
        tourner(k[0], k[1]);
      } else if (ev.key === '+' || ev.key === '=') approcher(1.6);
      else if (ev.key === '-') approcher(1 / 1.6);
      else if (ev.key === 'Escape') {
        if (S.sel >= 0) lire(-1);
        else {
          aller(null);
          voler(D.globe);
        }
      }
    });
  }
  function gestesFrise(z) {
    let tire = false;
    const met = (ev) => {
      const r = z.getBoundingClientRect();
      aller(mixe(D.j0, D.j1, bor((ev.clientX - r.left) / r.width, 0, 1)));
    };
    z.addEventListener('pointerdown', (ev) => {
      tire = true;
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (x) {}
      met(ev);
    });
    z.addEventListener('pointermove', (ev) => {
      if (tire) met(ev);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      z.addEventListener(t, () => {
        tire = false;
      })
    );
    z.addEventListener('keydown', (ev) => {
      const s = S.j == null ? D.sej.length : sejourA(S.j).k,
        k = {ArrowLeft: s - 1, ArrowRight: s + 1, Home: 0, End: D.sej.length}[ev.key];
      if (k == null) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          jouer();
        }
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      if (k >= D.sej.length) {
        aller(null);
        voler(D.globe);
      } else aller(D.sej[Math.max(0, k)].ja);
    });
  }

  /* ---------- ce que chaque endroit t'a coûté ---------- */
  function tableau() {
    const L = F.liste('per'),
      R = D.zones
        .filter((z) => z.jours)
        .map((z) => {
          const M = L.filter((x) => z.S.some((s) => dansSejour(x, s))),
            v = F.val('per', M),
            G = NEO.grouper(
              M.filter((x) => x.v < 0 && x.k === 'depense'),
              (x) => x.cat
            ).slice(0, 2);
          return {z, v, j: v / z.jours, G};
        }),
      mx = Math.max(0.01, ...R.filter((r) => r.z.jours >= 10).map((r) => r.j)),
      su = window.CERVEAU.sujet(F.etat(), F.recu());
    $('t-zones').innerHTML =
      '<h3>' +
      (F.recu() ? 'Ce que tu as reçu par jour, endroit par endroit' : "Ce que chaque endroit t'a coûté par jour") +
      '</h3><p class="n-note">' +
      (F.recu() ? 'Ce que tu as reçu' : su ? 'Tes dépenses ' + su : 'Tout ce que tu as dépensé') +
      ' pendant tes séjours, divisé par les jours passés là' +
      (F.recu() ? '' : ". C'est plus que les montants écrits sur la carte : eux ne comptent que ce que tu as payé sur place") +
      '. Touche un endroit : toute la page ne parle plus que de ces jours-là.</p>' +
      R.sort((a, b) => (b.z.jours >= 10) - (a.z.jours >= 10) || b.j - a.j)
        .map((r) => {
          const court = r.z.jours < 10,
            on = (F.etat().per[0] || {}).cle === 'zone:' + r.z.cle;
          return (
            '<button type="button" class="t-z' +
            (on ? ' on' : '') +
            (court ? ' court' : '') +
            '" data-act="t-zone" data-z="' +
            e(r.z.cle) +
            '" aria-pressed="' +
            on +
            '"><span class="t-h"><b><i style="--p:' +
            r.z.coul +
            '"></i>' +
            e(r.z.court) +
            '</b><strong>' +
            P(r.j) +
            '</strong></span><span class="t-b"><i style="width:' +
            bor((r.j / mx) * 100, 0, 100).toFixed(1) +
            '%"></i></span><small>' +
            e(jours(r.z.jours) + ' en ' + B().plural(r.z.S.length, 'séjour')) +
            ', ' +
            P(r.v, {rond: 1}) +
            (court ? ' : trop court pour comparer' : '') +
            (r.G.length && !F.etat().ents.length
              ? '. Surtout ' +
                r.G.map((g) =>
                  e(
                    F.nomCourt(g.cle).replace(/^./, (c) =>
                      /^[A-Z][a-zé]+$/.test(g.cle.split(' ')[0]) && !F.estNomPropre(g.cle) ? c.toLowerCase() : c
                    )
                  )
                ).join(' et ')
              : '') +
            '</small></button>'
          );
        })
        .join('') +
      '<button type="button" class="n-lien" data-act="t-liste">Voir tes ' +
      D.sej.length +
      ' séjours</button><p class="n-note">Retrouvés dans tes paiements en magasin : à deux ou trois jours près, parce que ta banque les date parfois plus tard.</p>';
  }
  function ficheSejours() {
    const L = D.sej
      .slice()
      .reverse()
      .map((s) => {
        const M = D.X.L.filter((x) => dansSejour(x, s)),
          v = NEO.bilan(M).dep;
        return NEO.ligne(e(D.Z[s.zone].court), P(v, {rond: 1}), {
          puce: D.Z[s.zone].coul,
          sous: e(dates(s.a, s.z)) + ', ' + jours(s.jours),
          dsous: P(v / s.jours) + ' par jour',
          act: 't-sejour',
          data: ' data-k="' + s.k + '"'
        });
      });
    NEO.feuille({
      titre: 'Tes ' + D.sej.length + ' séjours',
      html:
        '<p>Une ligne par endroit où tu es resté, du plus récent au plus ancien. Touche une ligne pour la voir sur la carte.</p><div class="n-liste">' +
        L.join('') +
        '</div><p class="n-note">Un passage isolé ne compte pas pour un séjour : il en faut trois au même endroit.</p>'
    });
  }

  /* ---------- la scène ---------- */
  function mesurer() {
    const z = $('t-scene');
    if (!z || !z.offsetWidth) return;
    S.L = z.offsetWidth;
    S.H = z.offsetHeight;
    S.d = Math.min(devicePixelRatio || 1, 2);
    [cv, tc].forEach((c) => {
      const w = Math.round(S.L * S.d),
        h = Math.round(S.H * S.d);
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
    });
    const t = $('t-tete');
    S.tete = t.offsetTop + t.offsetHeight + 4;
  }
  function frise() {
    const n = D.j1 - D.j0 + 1,
      an = [];
    for (let y = +D.sej[0].a.slice(0, 4) + 1; y <= +NEO.M.connuLe.slice(0, 4); y++) an.push(y);
    const f = (j) => (((j - D.j0) / n) * 100).toFixed(3) + '%';
    $('t-bande').innerHTML =
      '<span class="t-segs">' +
      D.sej
        .map(
          (s) => '<i style="left:' + f(s.ja) + ';width:' + ((s.jours / n) * 100).toFixed(3) + '%;background:' + D.Z[s.zone].coul + '"></i>'
        )
        .join('') +
      '</span>' +
      an.map((y) => '<em style="left:' + f(window.TEMPS.num(y + '-01-01')) + '">' + y + '</em>').join('') +
      '<u id="t-tete-lec"></u>';
  }
  async function chargerFonds() {
    const g = NEO.ls('neo-carte');
    if (g && g.X) {
      fonds = g.X;
    }
    const vieux = !g || Date.now() - g.at > 6048e5;
    if (!vieux || !B().tok()) return;
    try {
      const r = await B().gh('/contents/carte.json', null, null, true);
      if (!r.ok) return;
      const X = JSON.parse(await r.text());
      if (!X.fenetres) return;
      NEO.ls('neo-carte', {at: Date.now(), X});
      if (g && JSON.stringify(g.X) === JSON.stringify(X)) return;
      fonds = X;
      Object.keys(tex).forEach((k) => {
        if (k !== 'monde' && gl) {
          gl.deleteTexture(tex[k]);
          delete tex[k];
        }
      });
      if (el) {
        preparer();
        if (S.j == null && !S.vol) S.cleN = '';
        reveiller();
      }
    } catch (x) {}
  }
  function monter(n) {
    el = n;
    el.innerHTML =
      '<div class="t-scene" id="t-scene" tabindex="0" role="group" aria-label="Carte de tes paiements. Flèches : tourner. Plus et moins : s\'approcher. Échap : toute la carte."><canvas id="t-gl" aria-hidden="true"></canvas><canvas id="t-tr" aria-hidden="true"></canvas><div class="x-noms t-noms" id="t-noms"></div><div class="t-tete" id="t-tete"><h2>La carte de ta vie</h2><p class="t-gros n-m" id="t-gros"></p><p class="t-sous" id="t-sous"></p></div><div class="t-cmd"><button type="button" data-act="t-plus" aria-label="S\'approcher">' +
      NEO.svg('<path d="M12 5v14M5 12h14"/>', 22) +
      '</button><button type="button" data-act="t-moins" aria-label="S\'éloigner">' +
      NEO.svg('<path d="M5 12h14"/>', 22) +
      '</button><button type="button" data-act="t-globe" aria-label="Voir toute la carte">' +
      NEO.svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 2.6 3 14.4 0 17M12 3.5c-3 2.6-3 14.4 0 17"/>', 22) +
      '</button></div><button type="button" class="x-lu t-lu" id="t-lu" data-act="t-ouvrir" hidden></button></div><div class="t-frise"><button type="button" class="t-jouer" id="t-jouer" data-act="t-jouer"></button><div class="t-bande tout" id="t-bande" tabindex="0" role="slider" aria-label="Remonter le temps, séjour par séjour" aria-valuemin="0" aria-valuemax="100"></div></div><div class="t-zones" id="t-zones"></div>';
    cv = $('t-gl');
    tc = $('t-tr');
    ctx = tc.getContext('2d');
    noms = $('t-noms');
    try {
      if (!initGL()) gl = null;
    } catch (x) {
      console.warn(x.message);
      gl = null;
    }
    if (gl) {
      cv.addEventListener('webglcontextlost', (ev) => ev.preventDefault());
      cv.addEventListener('webglcontextrestored', () => {
        try {
          initGL();
          reveiller();
        } catch (x) {}
      });
    }
    gestes($('t-scene'));
    gestesFrise($('t-bande'));
    marquer();
    if ('IntersectionObserver' in window)
      new IntersectionObserver(
        (L) => {
          S.visible = L[L.length - 1].isIntersecting;
          veiller();
        },
        {rootMargin: '60px'}
      ).observe($('t-scene'));
    else {
      S.visible = true;
    }
    document.addEventListener('visibilitychange', () => {
      dernier = 0;
      reveiller();
    });
    let t = 0;
    addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        mesurer();
        reveiller();
      }, 120);
    });
  }
  function veiller() {
    const v = !!S.visible && NEO.espace === 'explorer';
    if (v === S.vu) return;
    S.vu = v;
    dernier = 0;
    if (v) {
      S.sol = null;
      reveiller();
    } else arreter();
  }
  function eclairer() {
    allumees = F.actif() ? new Set(F.liste().map((x) => x.i)) : null;
    S.cleN = '';
    S.cleD = '';
    if (S.sel >= 0 && allumees && !allumees.has(D.L[S.sel].x.i)) lire(-1);
    dire();
    tableau();
    reveiller();
  }
  function rendre(n) {
    if (!NEO.sejours(NEO.M).length) {
      n.hidden = true;
      return;
    }
    n.hidden = false;
    const neuf = !el || !el.isConnected || el !== n;
    if (!fonds) chargerFonds();
    if (neuf) monter(n);
    const chg = preparer();
    if (neuf || chg) frise();
    mesurer();
    if (!S.cam) S.cam = Object.assign({}, D.globe, {lon: D.globe.lon - 24, d: 2.5});
    if (neuf && S.j == null) {
      S.vu = S.vu || false;
      setTimeout(() => {
        if (S.j == null && !S.vol) voler(D.globe, 1.5);
      }, 60);
    }
    S.cleD = '';
    eclairer();
    veiller();
  }
  Object.assign(NEO.ACTES, {
    't-nom': (b) => {
      const n = etiq[+b.dataset.k];
      if (n) lieu(n.dim);
    },
    't-plus': () => approcher(1.8),
    't-moins': () => approcher(1 / 1.8),
    't-globe': () => {
      aller(null);
      voler(D.globe);
    },
    't-ouvrir': () => {
      if (S.sel >= 0) NEO.ficheOperation(D.L[S.sel].x.o);
    },
    't-jouer': jouer,
    't-liste': ficheSejours,
    't-zone': (b) => {
      const z = D.Z[b.dataset.z],
        on = (F.etat().per[0] || {}).cle === 'zone:' + z.cle;
      F.basculer('per', perZone(z));
      if (!on) {
        aller(null);
        voler(vueZone(z));
      }
    },
    't-sejour': (b) => {
      const s = D.sej[+b.dataset.k];
      NEO.fermer(() => {
        NEO.sommaire.aller('carte');
        aller(s.ja);
      });
    }
  });
  NEO.module('explorer', {
    id: 'carte',
    ordre: 25,
    large: 1,
    rendre,
    cadran: {
      nom: 'La carte de ta vie',
      signe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>',
      lire(M) {
        // toutes tes villes, ou celles de ta sélection
        const n = F.actif()
          ? new Set(
              F.liste()
                .filter((x) => x.ville)
                .map((x) => x.ville)
            ).size
          : Object.keys(NEO.base(M).villes).length;
        return n ? [String(n), (n > 1 ? 'villes' : 'ville') + ' où tu as payé'] : null;
      }
    }
  });
  F.sur(() => {
    if (el && D && el.isConnected) eclairer();
  });
  NEO.carte = {
    S,
    K,
    get D() {
      return D;
    },
    aller,
    jouer,
    voler,
    approcher,
    projeter,
    regarder,
    perZone,
    vueZone,
    lire,
    une(t) {
      S.vol = null;
      S.al = 1;
      S.T = t || 3;
      dessiner();
      S.cleN = '';
      ecrireNoms();
      traits();
      placerNoms();
    }
  };
})();
