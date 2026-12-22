'use strict';
/* Un ticket de papier : il sort de l'imprimante, pend, se plie sous le doigt, se déchire et s'envole.
   Le papier est simulé pour de vrai (une grille de points reliés, sans étirement, qui garde la courbure du rouleau), éclairé et
   ombré par la puce graphique. Sans elle, ou si tu as demandé moins d'animations, le même ticket devient une carte à plat.

   PAPIER.creer(hote, {fente}) → {imprimer(image, l, h), encrer(image), prendre(x, y), tirer(x, y), lacher(vx, vy), jeter(sens),
     libre(), boite(), etat(), pas(ms), detruire()} ; tout est en pixels de l'écran, comptés depuis le coin de l'hôte. */
(function () {
  const {sin, cos, min, max, abs, sqrt, hypot, round, exp} = Math;
  const NX = 13,
    NY = 29,
    N = NX * NY,
    MUR = -46,
    LOIN = 1300,
    FIXE = 1 / 120;

  /* ---------- la feuille simulée ---------- */
  function feuille(l, h, x0, fente) {
    // l, h : taille ; x0 : bord gauche ; fente : hauteur de la bouche
    const dx = l / (NX - 1),
      dy = h / (NY - 1),
      dg = hypot(dx, dy),
      X = new Float32Array(N * 3),
      O = new Float32Array(N * 3),
      Q = new Float32Array(N * 3),
      fixe = new Uint8Array(N);
    const F = {X, Q, fixe, l, h, dx, dy, x0, fente, sorti: 0, attache: true, dechire: -1, sens: 1, tenu: null, vent: 0, t: 0, vif: 0};
    const y0 = (j) => fente + F.sorti - h + j * dy;
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const k = (j * NX + i) * 3;
        X[k] = O[k] = x0 + i * dx;
        X[k + 1] = O[k + 1] = y0(j);
        X[k + 2] = O[k + 2] = 0;
        fixe[j * NX + i] = 1;
        Q[k + 2] = 1;
      }
    // deux points gardent leur distance
    const lien = (a, b, d) => {
      const p = a * 3,
        q = b * 3,
        x = X[q] - X[p],
        y = X[q + 1] - X[p + 1],
        z = X[q + 2] - X[p + 2],
        n = sqrt(x * x + y * y + z * z) || 1e-6,
        fa = fixe[a] ? 0 : 1,
        fb = fixe[b] ? 0 : 1;
      if (!(fa + fb)) return;
      const e = (n - d) / n / (fa + fb);
      if (fa) {
        X[p] += x * e;
        X[p + 1] += y * e;
        X[p + 2] += z * e;
      }
      if (fb) {
        X[q] -= x * e;
        X[q + 1] -= y * e;
        X[q + 2] -= z * e;
      }
    };
    // trois points de suite gardent la courbure du rouleau (c) ; s dit à quel point le papier est raide
    const pli = (a, b, c, s, courbe) => {
      const p = a * 3,
        q = b * 3,
        r = c * 3;
      for (let k = 0; k < 3; k++) {
        const e = (X[q + k] - (X[p + k] + X[r + k]) * 0.5 + Q[q + k] * courbe) * s;
        if (!fixe[b]) X[q + k] -= e * 0.5;
        if (!fixe[a]) X[p + k] += e * 0.25;
        if (!fixe[c]) X[r + k] += e * 0.25;
      }
    };
    function normales() {
      for (let j = 0; j < NY; j++)
        for (let i = 0; i < NX; i++) {
          const g = (j * NX + max(0, i - 1)) * 3,
            d = (j * NX + min(NX - 1, i + 1)) * 3,
            u = (max(0, j - 1) * NX + i) * 3,
            b = (min(NY - 1, j + 1) * NX + i) * 3;
          const ax = X[d] - X[g],
            ay = X[d + 1] - X[g + 1],
            az = X[d + 2] - X[g + 2],
            bx = X[b] - X[u],
            by = X[b + 1] - X[u + 1],
            bz = X[b + 2] - X[u + 2];
          const nx = ay * bz - az * by,
            ny = az * bx - ax * bz,
            nz = ax * by - ay * bx,
            n = sqrt(nx * nx + ny * ny + nz * nz) || 1,
            k = (j * NX + i) * 3;
          Q[k] = nx / n;
          Q[k + 1] = ny / n;
          Q[k + 2] = nz / n;
        }
    }
    F.pas = () => {
      // un cent-vingtième de seconde
      const dt = FIXE;
      F.t += dt;
      let vif = 0;
      for (let j = 0; j < NY; j++) {
        const y = y0(j),
          dedans = F.attache && y <= fente + 0.01;
        for (let i = 0; i < NX; i++) {
          const a = j * NX + i;
          if (dedans && !(F.dechire >= 0 && (F.sens > 0 ? i : NX - 1 - i) <= F.dechire)) {
            const k = a * 3;
            O[k] = X[k];
            O[k + 1] = X[k + 1];
            O[k + 2] = X[k + 2];
            X[k] = x0 + i * dx;
            X[k + 1] = y;
            X[k + 2] = 0;
            fixe[a] = 1;
          } else fixe[a] = 0;
        }
      }
      const g = (F.attache ? 2100 : 1500) * dt * dt,
        w = F.vent * dt * dt;
      for (let a = 0; a < N; a++) {
        if (fixe[a]) continue;
        const k = a * 3,
          j = (a / NX) | 0;
        let vx = X[k] - O[k],
          vy = X[k + 1] - O[k + 1],
          vz = X[k + 2] - O[k + 2];
        // l'air freine la feuille de face, presque pas par la tranche : c'est lui qui la fait onduler
        const vn = (vx * Q[k] + vy * Q[k + 1] + vz * Q[k + 2]) * (F.attache ? 0.055 : 0.085);
        vx = (vx - Q[k] * vn) * 0.9965;
        vy = (vy - Q[k + 1] * vn) * 0.9965;
        vz = (vz - Q[k + 2] * vn) * 0.992;
        O[k] = X[k];
        O[k + 1] = X[k + 1];
        O[k + 2] = X[k + 2];
        X[k] += vx + w * 0.35 * sin(F.t * 1.7 + j * 0.21);
        X[k + 1] += vy + g;
        X[k + 2] += vz + w * (0.6 + sin(F.t * 1.1 + j * 0.33) + 0.6 * sin(F.t * 2.3 + a * 0.05));
        const v = vx * vx + vy * vy + vz * vz;
        if (v > vif) vif = v;
      }
      const T = F.tenu;
      if (T)
        for (let q = 0; q < T.L.length; q++) {
          const s = T.L[q],
            k = s.a * 3;
          if (fixe[s.a]) continue;
          const f = s.f * 0.55;
          X[k] += (T.x + s.dx - X[k]) * f;
          X[k + 1] += (T.y + s.dy - X[k + 1]) * f;
          X[k + 2] += (T.z - X[k + 2]) * f * 0.5;
        }
      for (let it = 0; it < 7; it++) {
        for (let j = 0; j < NY; j++)
          for (let i = 0; i < NX; i++) {
            const a = j * NX + i;
            if (j) lien(a - NX, a, dy);
            if (i) lien(a - 1, a, dx);
            if (i && j) {
              lien(a - NX - 1, a, dg);
              lien(a - NX, a - 1, dg);
            }
          }
        for (let j = 0; j < NY; j++) for (let i = 1; i < NX - 1; i++) pli(j * NX + i - 1, j * NX + i, j * NX + i + 1, 0.7, 0);
        for (let j = 1; j < NY - 1; j++) {
          const c = (dy * dy * 0.5) / (F.attache ? 760 - 560 * (j / NY) : 330);
          for (let i = 0; i < NX; i++) pli((j - 1) * NX + i, j * NX + i, (j + 1) * NX + i, F.attache ? 0.26 : 0.3, c);
        }
        // le papier ne s'étire pas : personne n'est plus loin de la bouche que la longueur qui en est sortie
        if (F.attache && F.dechire < 0)
          for (let a = 0; a < N; a++) {
            if (fixe[a]) continue;
            const i = a % NX,
              j = (a / NX) | 0,
              k = a * 3,
              lg = max(1, y0(j) - fente) * 1.004,
              x = X[k] - (x0 + i * dx),
              y = X[k + 1] - fente,
              z = X[k + 2],
              n = sqrt(x * x + y * y + z * z);
            if (n > lg) {
              const e = lg / n;
              X[k] = x0 + i * dx + x * e;
              X[k + 1] = fente + y * e;
              X[k + 2] = z * e;
            }
          }
      }
      for (let a = 0; a < N; a++) {
        const k = a * 3 + 2;
        if (X[k] < MUR + 3) {
          X[k] = MUR + 3;
          O[k] = X[k];
        }
        if (X[k] > 420) X[k] = 420;
      }
      normales();
      F.vif = sqrt(vif) / dt;
    };
    F.pousser = (vx, vy, tour) => {
      const cx = X[((NY >> 1) * NX + (NX >> 1)) * 3],
        cy = X[((NY >> 1) * NX + (NX >> 1)) * 3 + 1];
      for (let a = 0; a < N; a++) {
        const k = a * 3,
          rx = X[k] - cx,
          ry = X[k + 1] - cy;
        O[k] = X[k] - (vx - ry * tour) * FIXE;
        O[k + 1] = X[k + 1] - (vy + rx * tour) * FIXE;
        O[k + 2] = X[k + 2] - (abs(vx) * 0.1 + 40) * FIXE;
      }
    };
    F.freiner = () => {
      for (let k = 0; k < N * 3; k++) O[k] = X[k];
    };
    F.boite = () => {
      let a = 1e9,
        b = -1e9,
        c = 1e9,
        d = -1e9;
      for (let k = 0; k < N * 3; k += 3) {
        if (X[k + 1] < fente - 1 && F.attache) continue;
        a = min(a, X[k]);
        b = max(b, X[k]);
        c = min(c, X[k + 1]);
        d = max(d, X[k + 1]);
      }
      return {x: a, y: max(c, F.attache ? fente : c), l: max(0, b - a), h: max(0, d - max(c, F.attache ? fente : c))};
    };
    return F;
  }

  /* ---------- la lumière ---------- */
  const VS =
    'attribute vec3 p;attribute vec3 n;attribute vec2 u;uniform vec2 ec;uniform float D;varying vec3 vN;varying vec2 vU;varying vec3 vP;' +
    'void main(){float w=1.-p.z/D;vec2 c=p.xy-ec*.5;gl_Position=vec4(c.x*2./ec.x,-c.y*2./ec.y,-p.z*.0016*w,w);vN=n;vU=u;vP=p;}';
  const FS =
    'precision highp float;varying vec3 vN;varying vec2 vU;varying vec3 vP;uniform sampler2D I;uniform float fe,at,tx;uniform vec2 ec;uniform float D;uniform vec3 pap;' +
    'float dent(vec2 u){float a=abs(fract(u.x*tx)-.5)*2.;return u.y-(.0065+.0075*a);}' +
    'void main(){vec3 n=normalize(vN),V=normalize(vec3(ec*.5,D)-vP);float dos=step(dot(n,V),0.);if(dos>.5)n=-n;' +
    'if(dent(vU)<0.&&at<.5)discard;if(dent(vec2(vU.x,1.-vU.y))<0.)discard;' +
    'vec3 L=normalize(vec3(-.42,-.62,.78)),H=normalize(L+V);float d=max(dot(n,L),0.),r=max(dot(n,normalize(vec3(.8,.35,.5))),0.);' +
    'vec4 t=texture2D(I,vU);vec3 b=pap*(.97+.03*sin(vU.y*900.));vec3 c=mix(t.rgb,mix(b,texture2D(I,vU).rgb,.07),dos);' +
    'float o=mix(1.,smoothstep(-6.,46.,vP.y-fe),at*.62);c*=(.44+.62*d+.10*r)*o;c+=vec3(1.,.97,.90)*pow(max(dot(n,H),0.),30.)*.13*(1.-dos*.6);' +
    'c+=vec3(.10,.20,.22)*pow(1.-max(dot(n,V),0.),2.5)*.5;gl_FragColor=vec4(c,1.);}';
  const VO =
    'attribute vec3 p;attribute vec2 u;uniform vec2 ec,de;uniform float D,mur,ky;varying vec2 vU;varying float vH;' + // l'ombre sur le mur : nette au contact, floue de loin
    'void main(){float h=p.z-mur;vec3 q=vec3(p.xy+vec2(.40,.52)*h+de*h,mur);float w=1.-q.z/D;vec2 c=q.xy-ec*.5;gl_Position=vec4(c.x*2./ec.x,-c.y*2./ec.y,ky*w,w);vU=u;vH=p.y;}';
  const FO =
    'precision mediump float;uniform float a,fe,at;uniform vec2 ta;varying vec2 vU;varying float vH;void main(){if(at>.5&&vH<fe-2.)discard;' + // chaque passe a des bords doux : pas de marches visibles
    'vec2 q=min(vU,1.-vU)*ta;float b=smoothstep(0.,15.,q.x)*smoothstep(0.,15.,at>.5?ta.y*(1.-vU.y):q.y);gl_FragColor=vec4(0.,.012,.03,1.)*a*b;}';

  function enRelief(hote, o) {
    if (window.SANSGL) return null;
    const cv = document.createElement('canvas');
    cv.className = 'pp-toile';
    let gl = null;
    const op = {antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'default'};
    try {
      gl = cv.getContext('webgl', op) || cv.getContext('experimental-webgl', op);
    } catch (e) {
      gl = null;
    }
    if (!gl) return null;
    hote.appendChild(cv);
    let P1,
      P2,
      bP,
      bN,
      bU,
      bI,
      tex,
      nI = 0,
      F = null,
      img = null,
      etat = 'vide',
      reste = 0,
      perdu = false,
      L = 0,
      H = 0,
      d = 1,
      imp = null,
      prise = null,
      calme = 0,
      passes = 18,
      dmax = 2;
    const U = new Float32Array(N * 2),
      IDX = [];
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        U[(j * NX + i) * 2] = i / (NX - 1);
        U[(j * NX + i) * 2 + 1] = j / (NY - 1);
        if (i && j) {
          const a = j * NX + i;
          IDX.push(a - NX - 1, a - NX, a - 1, a - 1, a - NX, a);
        }
      }
    nI = IDX.length;
    const sh = (t, s) => {
      const q = gl.createShader(t);
      gl.shaderSource(q, s);
      gl.compileShader(q);
      if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('papier : ' + gl.getShaderInfoLog(q));
      return q;
    };
    const prog = (v, f, A, un) => {
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, v));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
      A.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      const u = {};
      un.forEach((k) => {
        u[k] = gl.getUniformLocation(p, k);
      });
      return {p, u};
    };
    function init() {
      P1 = prog(VS, FS, ['p', 'n', 'u'], ['ec', 'D', 'I', 'fe', 'at', 'pap', 'tx']);
      P2 = prog(VO, FO, ['p', 'n', 'u'], ['ec', 'D', 'de', 'mur', 'a', 'ky', 'fe', 'at', 'ta']);
      bP = gl.createBuffer();
      bN = gl.createBuffer();
      bU = gl.createBuffer();
      bI = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, bU);
      gl.bufferData(gl.ARRAY_BUFFER, U, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(IDX), gl.STATIC_DRAW);
      tex = gl.createTexture();
      if (img) charger();
    }
    function charger() {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      [
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR]
      ].forEach((x) => gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]));
    }
    function taille() {
      const r = hote.getBoundingClientRect();
      L = r.width;
      H = r.height;
      d = min(dmax, window.devicePixelRatio || 1);
      const w = round(L * d),
        h = round(H * d);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
    }
    function dessiner() {
      if (perdu || gl.isContextLost()) return;
      taille();
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clearDepth(1);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!F || etat === 'vide') return;
      gl.bindBuffer(gl.ARRAY_BUFFER, bP);
      gl.bufferData(gl.ARRAY_BUFFER, F.X, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bN);
      gl.bufferData(gl.ARRAY_BUFFER, F.Q, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bU);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.CULL_FACE);
      const at = F.attache && F.dechire < 0 ? 1 : 0;
      gl.useProgram(P2.p);
      gl.uniform2f(P2.u.ec, L, H);
      gl.uniform1f(P2.u.D, LOIN);
      gl.uniform1f(P2.u.mur, MUR);
      gl.uniform1f(P2.u.fe, F.fente);
      gl.uniform1f(P2.u.at, at);
      const K = passes;
      gl.uniform1f(P2.u.a, 0.68 / K);
      gl.uniform2f(P2.u.ta, F.l, F.h);
      for (let k = 0; k < K; k++) {
        const r = 0.3 * sqrt((k + 0.5) / K),
          t = k * 2.399963;
        gl.uniform2f(P2.u.de, r * cos(t), r * sin(t));
        gl.uniform1f(P2.u.ky, 0.99 - k * 0.004);
        gl.drawElements(gl.TRIANGLES, nI, gl.UNSIGNED_SHORT, 0);
      }
      gl.disable(gl.BLEND);
      gl.useProgram(P1.p);
      gl.uniform2f(P1.u.ec, L, H);
      gl.uniform1f(P1.u.D, LOIN);
      gl.uniform1i(P1.u.I, 0);
      gl.uniform1f(P1.u.fe, F.fente);
      gl.uniform1f(P1.u.at, at);
      gl.uniform1f(P1.u.tx, round(F.l / 9));
      gl.uniform3f(P1.u.pap, 0.955, 0.93, 0.875);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.drawElements(gl.TRIANGLES, nI, gl.UNSIGNED_SHORT, 0);
    }
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      perdu = true;
    });
    cv.addEventListener('webglcontextrestored', () => {
      try {
        init();
        perdu = false;
        dessiner();
      } catch (e) {
        perdu = true;
      }
    });
    try {
      init();
    } catch (e) {
      console.error(e);
      cv.remove();
      return null;
    }
    taille();
    const A = {
      vrai: true,
      toile: cv,
      imprimer(i, l, h, vite) {
        img = i;
        charger();
        taille();
        F = feuille(l, h, (L - l) / 2, o.fente());
        etat = 'imprime';
        reste = 0;
        imp = {t: 0, dur: vite ? 0.01 : 0.62};
        calme = 0;
        if (vite) {
          F.sorti = h;
          for (let k = 0; k < 90; k++) F.pas();
          etat = 'pend';
        }
        dessiner();
      },
      encrer(i) {
        img = i;
        if (!perdu) charger();
        calme = 0;
      },
      prendre(x, y) {
        if (!F || (etat !== 'pend' && etat !== 'tenu')) return false;
        let m = null,
          md = 1e9;
        const X = F.X;
        for (let a = 0; a < N; a++) {
          const k = a * 3,
            e = hypot(X[k] - x, X[k + 1] - y);
          if (e < md) {
            md = e;
            m = a;
          }
        }
        if (md > 40) return false;
        const i0 = m % NX,
          j0 = (m / NX) | 0,
          G = [];
        for (let a = 0; a < N; a++) {
          const e = hypot(((a % NX) - i0) * F.dx, (((a / NX) | 0) - j0) * F.dy);
          if (e < 52) G.push({a, f: exp((-e * e) / 900), dx: X[a * 3] - X[m * 3], dy: X[a * 3 + 1] - X[m * 3 + 1]});
        }
        F.tenu = {L: G, x, y, z: 64};
        prise = {x, y};
        etat = 'tenu';
        calme = 0;
        return true;
      },
      tirer(x, y) {
        if (!F || !F.tenu) return 0;
        F.tenu.x = x;
        F.tenu.y = y;
        calme = 0;
        const dx = x - prise.x,
          dy = y - prise.y;
        if (F.attache && F.dechire < 0 && (abs(dx) > min(150, L * 0.3) || dy > 90)) A.dechirer(dx >= 0 ? 1 : -1);
        return dx;
      },
      dechirer(s) {
        if (!F || F.dechire >= 0) return;
        F.sens = s;
        F.dechire = 0;
        if (o.dechire) o.dechire(s);
      },
      lacher(vx, vy) {
        if (!F || !F.tenu) return null;
        const dx = F.tenu.x - prise.x,
          dy = F.tenu.y - prise.y,
          X1 = dx + vx * 0.16,
          Y1 = dy + vy * 0.16;
        F.tenu = null;
        const parti = !F.attache || F.dechire >= 0;
        let s = null;
        if (parti || abs(X1) > min(150, L * 0.3) || Y1 > 150)
          s = abs(X1) > 46 && abs(X1) > Y1 * 0.55 ? (X1 > 0 ? 1 : -1) : Y1 > 40 || parti ? 0 : null;
        if (s == null) {
          etat = 'pend';
          return null;
        }
        A.jeter(s, vx, vy);
        return s;
      },
      jeter(s, vx, vy) {
        if (!F || etat === 'part' || etat === 'vide') return;
        if (F.dechire < 0) {
          F.sens = s || 1;
          F.dechire = NX;
        }
        F.dechire = NX;
        F.attache = false;
        F.tenu = null;
        const v = s ? s * max(900, abs(vx || 0) * 0.9) : (vx || 0) * 0.3;
        F.pousser(v, s ? min(-260, (vy || 0) * 0.6) : 420, s * 2.6);
        etat = 'part';
        imp = {t: 0};
        calme = 0;
      },
      souffler(v) {
        if (F) {
          F.vent = v;
          calme = 0;
        }
      },
      etat: () => etat,
      boite: () => (F && etat !== 'vide' ? F.boite() : null),
      feuille: () => F,
      anime: () => etat === 'imprime' || etat === 'part' || etat === 'tenu' || calme < 2.5,
      pas(ms) {
        // rend vrai tant qu'il y a quelque chose à dessiner
        if (!F || etat === 'vide') return false;
        const dt = min(0.05, ms / 1000);
        reste += dt;
        calme += dt;
        while (reste >= FIXE) {
          reste -= FIXE;
          if (etat === 'imprime') {
            imp.t += FIXE;
            const k = min(1, imp.t / imp.dur),
              pas = 26;
            F.sorti = min(F.h, ((Math.floor(k * pas) + min(1, ((k * pas) % 1) * 1.7)) / pas) * F.h);
            if (k >= 1) {
              F.sorti = F.h;
              etat = 'pend';
              calme = 0;
              if (o.imprime) o.imprime();
            }
          }
          if (F.dechire >= 0 && F.attache) {
            F.dechire += 0.9;
            if (F.dechire >= NX) F.attache = false;
          }
          F.vent = etat === 'pend' ? 26 * max(0, 1 - calme / 5) : 0;
          F.pas();
        }
        if (etat === 'part') {
          imp.t += dt;
          const b = F.boite();
          if (b.x > L + 20 || b.x + b.l < -20 || b.y > H + 20 || imp.t > 1.5) {
            etat = 'vide';
            F = null;
            dessiner();
            if (o.parti) o.parti();
            return false;
          }
        }
        dessiner();
        return A.anime();
      },
      alleger() {
        passes = 9;
        dmax = 1.5;
      }, // un appareil lent : moins de passes d'ombre, moins de pixels
      dessiner,
      detruire() {
        const x = gl.getExtension('WEBGL_lose_context');
        perdu = true;
        if (x) x.loseContext();
        cv.remove();
        F = null;
        etat = 'vide';
      }
    };
    return A;
  }

  /* ---------- la même chose à plat ---------- */
  function aPlat(hote, o) {
    const cv = document.createElement('div');
    cv.className = 'pp-plat';
    hote.appendChild(cv);
    let etat = 'vide',
      prise = null,
      x = 0,
      y = 0,
      t0 = 0,
      img = null;
    const doux = !(window.NEO && window.NEO.reduit);
    const poser = (d) => {
      cv.style.transition = d ? 'transform ' + d + 'ms cubic-bezier(.3,.7,.3,1),opacity ' + d + 'ms' : 'none';
      cv.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + (x * 0.05).toFixed(2) + 'deg)';
    };
    const fin = (f, ms) => {
      clearTimeout(t0);
      t0 = setTimeout(f, doux ? ms : 0);
    };
    const A = {
      vrai: false,
      toile: cv,
      imprimer(i, l, h, vite) {
        img = i;
        cv.innerHTML = '';
        i.style.width = l + 'px';
        i.style.height = h + 'px';
        cv.appendChild(i);
        cv.style.left = 'calc(50% - ' + l / 2 + 'px)';
        cv.style.top = o.fente() + 'px';
        cv.style.opacity = 1;
        x = y = 0;
        poser(0);
        etat = 'pend';
        if (doux && !vite) {
          cv.classList.remove('sort');
          void cv.offsetWidth;
          cv.classList.add('sort');
        }
        if (o.imprime) fin(o.imprime, 300);
      },
      encrer() {},
      prendre(a, b) {
        if (etat !== 'pend') return false;
        prise = {x: a, y: b};
        etat = 'tenu';
        return true;
      },
      tirer(a, b) {
        if (etat !== 'tenu') return 0;
        x = a - prise.x;
        y = max(-20, b - prise.y);
        poser(0);
        return x;
      },
      lacher(vx, vy) {
        if (etat !== 'tenu') return null;
        const X1 = x + vx * 0.16,
          Y1 = y + vy * 0.16,
          s = abs(X1) > 110 && abs(X1) > Y1 * 0.55 ? (X1 > 0 ? 1 : -1) : Y1 > 150 ? 0 : null;
        if (s == null) {
          x = y = 0;
          poser(240);
          etat = 'pend';
          return null;
        }
        A.jeter(s);
        return s;
      },
      jeter(s) {
        if (etat === 'part' || etat === 'vide') return;
        etat = 'part';
        x = s * (hote.clientWidth * 0.5 + 340);
        y = s ? 60 : hote.clientHeight;
        cv.style.opacity = doux ? 1 : 0;
        poser(doux ? 360 : 0);
        fin(() => {
          etat = 'vide';
          cv.innerHTML = '';
          if (o.parti) o.parti();
        }, 340);
      },
      dechirer() {},
      souffler() {},
      etat: () => etat,
      boite: () => {
        const a = cv.getBoundingClientRect(),
          b = hote.getBoundingClientRect();
        return img && etat !== 'vide' ? {x: a.left - b.left, y: a.top - b.top, l: a.width, h: a.height} : null;
      },
      anime: () => false,
      pas: () => false,
      alleger() {},
      dessiner() {},
      detruire() {
        clearTimeout(t0);
        cv.remove();
        etat = 'vide';
      }
    };
    return A;
  }
  window.PAPIER = {
    creer: (hote, o) => {
      const plat = o.plat || (window.NEO && window.NEO.reduit);
      return (!plat && enRelief(hote, o)) || aPlat(hote, o);
    },
    NX,
    NY
  };
})();
