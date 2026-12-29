'use strict';
/* La constellation : chaque opération est une étoile. Sa taille est le montant, sa couleur le poste ; l'argent reçu est en or.
   Sept rangements (temps, mois, semaine, postes, enseignes, lieux, montants) calculés une fois ; la puce graphique fait glisser les étoiles de l'un à l'autre.
   Toucher une étoile la lit, toucher un nom filtre toute la page, pincer agrandit. Les étoiles hors de la sélection s'éteignent sans disparaître. */
(function () {
  const NEO = window.NEO,
    F = NEO.filtre,
    H = window.HORIZON,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id),
    e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o);
  const bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    mixe = (a, b, f) => a + (b - a) * f,
    doux = (t) => t * t * (3 - 2 * t),
    OR = '#ffd36a',
    GRIS = '#b1b0b8',
    SANS_LIEU = 'Sans lieu',
    TAU = Math.PI * 2,
    OA = 2.399963,
    SOMBRE = 0.11;
  const MODES = [
    ['temps', 'Temps'],
    ['mois', 'Mois'],
    ['semaine', 'Semaine'],
    ['postes', 'Postes'],
    ['enseignes', 'Enseignes'],
    ['lieux', 'Lieux'],
    ['montants', 'Montants']
  ];
  const VS = `precision highp float;attribute vec3 a,b;attribute vec4 c,s;uniform vec2 R,O,C0;uniform float k,kv,T,Z,D,ti,ro,al;varying vec4 v;varying vec3 g;
void main(){float g0=abs(s.w);float t=clamp(k*1.4-s.z*.4,0.,1.);t=t*t*(3.-2.*t);vec2 d=b.xy-a.xy,p=mix(a.xy,b.xy,t)+vec2(-d.y,d.x)*sin(t*3.14159)*(.06+.24*g0);
 float ec=mix(a.z,b.z,t),vi=mix(s.x,s.y,kv);if(ti>.001){float q=cos(ro),r=sin(ro);p=vec2(p.x*q-p.y*r,p.x*r+p.y*q);float z=p.y*sin(ti);p.y*=cos(ti);float f=1./(1.-z/1100.);p*=f;ec*=f;}
 p=(p-O)*Z;vec2 q=(C0+p)/R;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);
 if(s.w<0.){gl_PointSize=c.w*ec*pow(Z,.8)*2.*D;v=vec4(c.rgb,vi*vi*.075*al);g=vec3(1.,0.,1.);return;}
 float r=c.w*ec*pow(Z,.72)*(.62+.38*vi),h=mix(4.6,2.7,smoothstep(2.,14.,r));gl_PointSize=max(3.,r*h*2.*D);
 v=vec4(c.rgb,vi*al*(.86+.14*sin(T*(.8+2.6*g0)+g0*41.)));g=vec3(1./h,smoothstep(5.,13.,r)*step(.6,vi),0.);}`;
  const FS = `precision mediump float;varying vec4 v;varying vec3 g;void main(){vec2 p=gl_PointCoord*2.-1.;float d=length(p);if(d>1.)discard;vec3 c;
 if(g.z>.5){float f=(1.-d)*(1.-d);c=v.rgb*f*v.a;}
 else{float n=g.x,co=(1.-smoothstep(n*.78,n*1.10,d)),h=pow(1.-d,2.7)*.62,bl=co*max(0.,1.-d/n*.95);float ra=g.y*(exp(-abs(p.x)*26.)*exp(-abs(p.y)*3.2)+exp(-abs(p.y)*26.)*exp(-abs(p.x)*3.2))*(1.-d)*.75;
  c=(v.rgb*(co*.92+h)+vec3(1.)*(bl*.55)+mix(v.rgb,vec3(1.),.6)*ra)*v.a;}
 gl_FragColor=vec4(c,clamp(max(c.r,max(c.g,c.b)),0.,1.));}`;
  const S = {
    mode: 'temps',
    k: 1,
    dur: 1.15,
    kv: 1,
    Z: 1,
    ox: 0,
    oy: 0,
    Zc: 1,
    oxc: 0,
    oyc: 0,
    sel: -1,
    ti: 0,
    ro: 0,
    al: 0,
    vu: false,
    T: 0,
    L: 390,
    H: 700,
    d: 2,
    ne: false
  };
  let el,
    cv,
    gl,
    tc,
    ctx,
    noms,
    prog,
    buf,
    A = {},
    U = {},
    raf = 0,
    dernier = 0,
    reveil = 0,
    O = [],
    N = 0,
    NG = 150,
    V = null,
    pos = null,
    D = null,
    cache = {},
    cleD = '',
    sale = true,
    traitSale = true,
    allumees = null,
    zone = {x: 0, y: 0, w: 390, h: 400},
    listeN = [];
  const teinte = (x) =>
      x.k === 'revenu' ? OR : x.k === 'pret' || x.k === 'epargne_in' || x.k === 'epargne_out' ? GRIS : H.TEINTE[x.grp] || H.TEINTE.Autres,
    rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255),
    hasard = (i) => {
      const x = Math.sin(i * 127.1 + 11.7) * 43758.5453;
      return x - Math.floor(x);
    };

  /* ---------- les étoiles ---------- */
  function preparer() {
    const X = NEO.base(NEO.M);
    if (O === X.L) return false;
    O = X.L;
    N = O.length;
    const n = N + NG,
      av = pos;
    V = new Float32Array(n * 14);
    pos = {
      ax: new Float32Array(N),
      ay: new Float32Array(N),
      ae: new Float32Array(N),
      bx: new Float32Array(N),
      by: new Float32Array(N),
      be: new Float32Array(N),
      v0: new Float32Array(N),
      v1: new Float32Array(N).fill(1),
      rt: new Float32Array(N),
      r: new Float32Array(N)
    };
    const g = S.L > 900 ? 1.25 : 1;
    O.forEach((x, i) => {
      pos.r[i] = bor(1.3 * Math.pow(Math.abs(x.v), 0.4), 1.6, 23) * g;
    });
    const G = [];
    for (let i = 0; i < NG; i++) G.push(Math.floor(hasard(i + 900) * N));
    pos.gaz = G;
    if (av && av.bx.length && av.bx.length <= N) for (const k of ['ax', 'ay', 'ae', 'bx', 'by', 'be', 'v0', 'v1']) pos[k].set(av[k]);
    cache = {};
    cleD = '';
    allumees = null;
    S.sel = -1;
    return true;
  }
  const temps01 = (i) => doux(bor(S.k * 1.4 - pos.rt[i] * 0.4, 0, 1)),
    PH = (i) => 0.06 + 0.24 * hasard(i);
  function ou(i) {
    const t = temps01(i),
      p = pos,
      dx = p.bx[i] - p.ax[i],
      dy = p.by[i] - p.ay[i],
      s = Math.sin(t * Math.PI) * PH(i);
    return [p.ax[i] + dx * t - dy * s, p.ay[i] + dy * t + dx * s, mixe(p.ae[i], p.be[i], t)];
  }
  function televerser() {
    const p = pos,
      mettre = (o, i, r, gr) => {
        V[o] = p.ax[i];
        V[o + 1] = p.ay[i];
        V[o + 2] = p.ae[i];
        V[o + 3] = p.bx[i];
        V[o + 4] = p.by[i];
        V[o + 5] = p.be[i];
        const c = rgb(teinte(O[i]));
        V[o + 6] = c[0];
        V[o + 7] = c[1];
        V[o + 8] = c[2];
        V[o + 9] = r;
        V[o + 10] = p.v0[i];
        V[o + 11] = p.v1[i];
        V[o + 12] = p.rt[i];
        V[o + 13] = gr;
      };
    for (let k = 0; k < NG; k++) mettre(k * 14, p.gaz[k], (S.L > 900 ? 46 : 30) + 26 * hasard(k), -Math.max(0.001, hasard(p.gaz[k])));
    for (let i = 0; i < N; i++) mettre((NG + i) * 14, i, p.r[i], hasard(i));
    if (gl) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, V, gl.DYNAMIC_DRAW);
    }
    sale = false;
  }

  /* ---------- les rangements : chacun rend une place par étoile, des noms à toucher et un dessin de fond ---------- */
  const parCle = (f) => {
    const G = {};
    O.forEach((x, i) => {
      const k = f(x);
      if (k == null || k === '') return;
      (G[k] = G[k] || []).push(i);
    });
    return G;
  };
  const neuf = () => ({x: new Float32Array(N), y: new Float32Array(N), e: new Float32Array(N).fill(1), noms: [], liens: []});
  // les groupes à nommer, les plus fournis d'abord. Avec « Argent reçu », seulement ceux qui en ont versé : les autres afficheraient tous 0 €
  function lesGroupes(f, max, garde) {
    const recu = F.recu(),
      G = parCle((x) => (recu && x.k !== 'revenu' ? null : f(x)));
    return {
      G,
      C: Object.keys(G)
        .filter(garde || (() => true))
        .sort((x, y) => G[y].length - G[x].length)
        .slice(0, max)
    };
  }
  // toutes les étoiles qui n'ont pas trouvé de groupe
  const horsGroupe = (G, C) => {
    const mis = new Uint8Array(N);
    C.forEach((c) => G[c].forEach((i) => (mis[i] = 1)));
    return O.map((x, i) => i).filter((i) => !mis[i]);
  };
  const court = (s, n) => (s.length > n ? s.slice(0, n - 1).trim() + '…' : s);
  const larg = (t) => {
    ctx.font = '650 14px Instrument, system-ui, sans-serif';
    return ctx.measureText(t).width;
  };
  const RANG = {'Charges fixes': 0, 'Vie courante': 1, Plaisirs: 2, 'Projets et dettes': 3, Autres: 4},
    couche = (x) => (x.k === 'revenu' ? 6 : /^epargne|^pret/.test(x.k) ? 5 : RANG[x.grp] == null ? 4 : RANG[x.grp]);
  // un disque (centre à dx, y ; rayon r) touche-t-il un nom (largeur l, haut t, hauteur h) ?
  const coupe = (dx, y, r, l, t, h) => {
    const qx = Math.max(0, dx - l / 2),
      qy = y < t ? t - y : y > t + h ? y - t - h : 0;
    return qx * qx + qy * qy < r * r;
  };
  // des amas ronds, le plus gros au centre, sans que ni eux ni leurs noms ne se touchent
  function amas(R, G, W, Ht) {
    const K = 1.95,
      ax = Math.sqrt(W / Ht),
      ay = 1 / ax,
      mes = G.map((g) => {
        let s = 0;
        g.L.forEach((i) => {
          s += pos.r[i] * pos.r[i];
        });
        g.L.sort((i, j) => pos.r[j] - pos.r[i]);
        return {s: s * K, l: larg(g.nom) + 8};
      });
    let a1 = 0,
      a2 = 0;
    mes.forEach((m) => {
      a1 += Math.PI * m.s;
      a2 += m.l * 38 + 300;
    });
    let ech = Math.min(1.5, Math.sqrt(Math.max(0.05, (0.8 * W * Ht - a2) / a1))),
      P0 = null;
    const foyer = [
      [0, 0],
      [-0.2, 0],
      [0.2, 0.06],
      [0, -0.2]
    ];
    for (let t = 0; t < 72 && !P0; t++, ech *= t % 4 ? 1 : 0.92) {
      const [fx, fy] = foyer[t % 4];
      P0 = [];
      for (let k = 0; k < G.length; k++) {
        const Rk = Math.sqrt(mes[k].s) * ech + 3,
          l = mes[k].l,
          h = 37;
        let ok = null;
        for (let j = 0; j < 5200; j++) {
          const q = 4.2 * Math.sqrt(j),
            an = j * OA,
            x = fx * W + Math.cos(an) * q * ax,
            y = fy * Ht + Math.sin(an) * q * ay;
          if (Math.abs(x) + Math.max(Rk, l / 2) > W / 2 || y - Rk < -Ht / 2 || y + Rk + h > Ht / 2) {
            if (q > Math.max(W, Ht)) break;
            continue;
          }
          let bon = true;
          for (let z = 0; z < P0.length && bon; z++) {
            const o = P0[z],
              dx = Math.abs(x - o.x),
              dy = y - o.y;
            if (dx * dx + dy * dy < (Rk + o.R + 5) * (Rk + o.R + 5)) bon = false;
            else if (dx < (l + o.l) / 2 + 4 && Math.abs(y + Rk + h / 2 - (o.y + o.R + h / 2)) < h) bon = false;
            else if (coupe(dx, y, Rk, o.l, o.y + o.R, h) || coupe(dx, o.y, o.R, l, y + Rk, h)) bon = false;
          }
          if (bon) {
            ok = {x, y, R: Rk, l};
            break;
          }
        }
        if (!ok) {
          P0 = null;
          break;
        }
        P0.push(ok);
      }
      if (P0) P0.ech = ech;
    }
    if (!P0) {
      const c = Math.ceil(Math.sqrt((G.length * W) / Ht)),
        l = Math.ceil(G.length / c);
      ech = 0.4;
      P0 = G.map((g, k) => ({
        x: (((k % c) + 0.5) / c - 0.5) * W,
        y: ((Math.floor(k / c) + 0.4) / l - 0.5) * Ht,
        R: Math.sqrt(mes[k].s) * ech + 3,
        l: mes[k].l
      }));
      P0.ech = ech;
    }
    G.forEach((g, k) => {
      const o = P0[k];
      let s = 0;
      g.L.forEach((i, j) => {
        const a = pos.r[i] * pos.r[i] * K * P0.ech * P0.ech,
          q = j ? Math.sqrt(s + a / 2) : 0,
          an = j * OA + k;
        s += a;
        R.x[i] = o.x + Math.cos(an) * q;
        R.y[i] = o.y + Math.sin(an) * q;
        R.e[i] = P0.ech;
      });
      R.noms.push({
        nom: g.nom,
        dim: g.dim,
        v: g.v,
        L: g.L,
        x: o.x,
        y: o.y + o.R + 1,
        cx: o.x,
        cy: o.y,
        R: o.R,
        p: 1000 - k,
        teinte: g.teinte,
        sommes: true
      });
    });
    return P0;
  }
  function voieLactee(R, L, W, Ht, nom) {
    const a = -0.62,
      c = Math.cos(a),
      s = Math.sin(a),
      D0 = Math.hypot(W, Ht) * 0.62;
    L.forEach((i) => {
      const u = (hasard(i + 5) * 2 - 1) * D0,
        n = ((hasard(i + 77) + hasard(i + 131) + hasard(i + 199)) / 1.5 - 1) * Math.min(W, Ht) * 0.3;
      R.x[i] = u * c - n * s;
      R.y[i] = u * s + n * c;
      R.e[i] = 0.4;
    });
  }
  const DISP = {
    // une galaxie : un tour = un an, du centre (ta première opération) au bord (aujourd'hui)
    temps(W, Ht) {
      const R = neuf(),
        b = B(),
        num = window.TEMPS.num,
        an = (iso) => {
          const y = +iso.slice(0, 4),
            a = num(y + '-01-01');
          return y + (num(iso) - a) / (num(y + 1 + '-01-01') - a);
        },
        t0 = an(O[0].date),
        t1 = an(NEO.M.today),
        Rm = Math.min(W / 2 - 30, Ht / 2 - 16),
        r0 = Rm * 0.25,
        pas = (Rm - r0) / (t1 - t0),
        G = parCle((x) => x.date),
        rayon = (t) => r0 + (t - t0) * pas,
        angle = (t) => (t % 1) * TAU - Math.PI / 2,
        ech = bor(Rm / 200, 0.62, 1.15) * 0.62;
      for (const d in G) {
        const t = an(d),
          q = rayon(t),
          a = angle(t);
        G[d]
          .sort((i, j) => pos.r[j] - pos.r[i])
          .forEach((i, k) => {
            const s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * pas * 0.13,
              rr = q + bor(s, -pas * 0.42, pas * 0.42);
            R.x[i] = Math.cos(a) * rr;
            R.y[i] = Math.sin(a) * rr;
            R.e[i] = ech;
          });
      }
      b.MOIS.forEach((m, k) => {
        const a = angle((k + 0.5) / 12);
        R.noms.push({nom: m, x: Math.cos(a) * (Rm + 17), y: Math.sin(a) * (Rm + 12), c: 'x-mois', p: 10, centre: true, fixe: true});
      });
      for (let y = +O[0].date.slice(0, 4) + 1; y <= +NEO.M.today.slice(0, 4); y++)
        R.noms.push({nom: String(y), dim: 'an', v: String(y), x: 0, y: -rayon(y) - (S.L > 900 ? 0 : 0), c: 'x-an', p: 900, centre: true});
      R.bout = [Math.cos(angle(t1)) * Rm, Math.sin(angle(t1)) * Rm];
      R.fond = (c, X, Y, Z) => {
        c.lineWidth = 1;
        c.strokeStyle = 'rgba(215,209,242,.16)';
        c.beginPath();
        for (let t = t0; t <= t1 + 0.001; t += 0.008) {
          const a = angle(t),
            q = rayon(t),
            x = X(Math.cos(a) * q),
            y = Y(Math.sin(a) * q);
          if (t === t0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
        c.strokeStyle = 'rgba(215,209,242,.09)';
        c.beginPath();
        for (let k = 0; k < 12; k++) {
          const a = angle(k / 12);
          c.moveTo(X(Math.cos(a) * r0 * 0.9), Y(Math.sin(a) * r0 * 0.9));
          c.lineTo(X(Math.cos(a) * (Rm + 6)), Y(Math.sin(a) * (Rm + 6)));
        }
        c.stroke();
      };
      R.pouls = R.bout;
      return R;
    },
    // une ligne d'horizon : une colonne par mois, une étoile par opération
    mois(W, Ht) {
      const R = neuf(),
        b = B(),
        M = NEO.M,
        ms = M.months.filter((m) => m <= M.cur),
        G = parCle((x) => x.mois),
        n = ms.length,
        larC = W / n,
        par = Math.max(1, Math.floor(larC / 10)),
        base = Ht / 2 - 30,
        mx = Math.max(...ms.map((m) => Math.ceil((G[m] || []).length / par))),
        pas = Math.min(9, (Ht - 62) / mx);
      ms.forEach((m, k) => {
        (G[m] || [])
          .sort((i, j) => couche(O[i]) - couche(O[j]) || pos.r[j] - pos.r[i])
          .forEach((i, q) => {
            const u = q % par,
              l = Math.floor(q / par);
            R.x[i] = (k + 0.5) * larC - W / 2 + ((u - (par - 1) / 2) * larC * 0.86) / par;
            R.y[i] = base - (l + 0.6) * pas;
            R.e[i] = bor(pas / 7.5, 0.45, 0.9);
          });
      });
      const X = NEO.base(M),
        T = ms
          .map((m) => [m, NEO.bilan(X.mois[m] || [])[F.recu() ? 'recu' : 'dep']])
          .sort((x, y) => y[1] - x[1])
          .slice(0, W > 600 ? 3 : 2);
      T.forEach(([m], k) => {
        const c = ms.indexOf(m),
          h = Math.ceil((G[m] || []).length / par) * pas;
        R.noms.push({
          nom: b.MOIS[+m.slice(5) - 1] + ' ' + m.slice(2, 4),
          dim: 'per',
          v: m,
          L: G[m],
          x: bor((c + 0.5) * larC - W / 2, -W / 2 + 40, W / 2 - 40),
          y: base - h - 44,
          cx: (c + 0.5) * larC - W / 2,
          cy: 0,
          R: 60,
          p: 500 - k,
          sommes: true
        });
      });
      ms.forEach((m, k) => {
        if (m.slice(5) === '01')
          R.noms.push({
            nom: m.slice(0, 4),
            dim: 'an',
            v: m.slice(0, 4),
            x: k * larC - W / 2 + (Math.min(12, n - k) * larC) / 2,
            y: base + 8,
            c: 'x-an',
            p: 900
          });
      });
      R.bandes = {x0: -W / 2, larC, base, ms};
      R.fond = (c, X2, Y) => {
        c.strokeStyle = 'rgba(215,209,242,.30)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(X2(-W / 2), Y(base));
        c.lineTo(X2(W / 2), Y(base));
        ms.forEach((m, k) => {
          if (m.slice(5) === '01') {
            c.moveTo(X2(k * larC - W / 2), Y(base));
            c.lineTo(X2(k * larC - W / 2), Y(base + 26));
          }
        });
        c.stroke();
      };
      return R;
    },
    semaine(W, Ht) {
      const R = neuf(),
        G = parCle((x) => x.wd),
        ordre = [1, 2, 3, 4, 5, 6, 0],
        lc = W / 7,
        mx = Math.max(...ordre.map((d) => (G[d] || []).length)),
        base = Ht / 2 - 46;
      let c = 15,
        par = 1;
      for (; c > 3; c -= 0.25) {
        par = Math.max(1, Math.floor((lc * 0.84) / c));
        if (Math.ceil(mx / par) * c <= Ht - 60) break;
      }
      ordre.forEach((d, k) => {
        const L = (G[d] || []).sort((i, j) => couche(O[i]) - couche(O[j]) || pos.r[j] - pos.r[i]),
          x0 = (k + 0.5) * lc - W / 2;
        L.forEach((i, q) => {
          const l = Math.floor(q / par),
            u = q % par;
          R.x[i] = x0 + (u - (par - 1) / 2) * c;
          R.y[i] = base - (l + 0.5) * c;
          R.e[i] = bor(c / 11, 0.45, 1.1);
        });
        R.noms.push({
          nom: B().JOURS[d],
          dim: 'wd',
          v: d,
          L,
          x: x0,
          y: base + 6,
          cx: x0,
          cy: 0,
          R: lc * 0.8,
          p: 800 - k,
          sommes: true,
          rond: true
        });
      });
      R.fond = (g, X, Y) => {
        g.strokeStyle = 'rgba(215,209,242,.28)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(X(-W / 2), Y(base + 2));
        g.lineTo(X(W / 2), Y(base + 2));
        g.stroke();
      };
      return R;
    },
    postes(W, Ht) {
      const R = neuf(),
        {G, C} = lesGroupes((x) => x.cat, W > 600 ? 24 : 14),
        L = C.map((c) => ({nom: court(F.nomCourt(c), 21), dim: 'cat', v: c, L: G[c], teinte: teinte(O[G[c][0]])}));
      amas(R, L, W, Ht);
      voieLactee(R, horsGroupe(G, C), W, Ht);
      return R;
    },
    enseignes(W, Ht) {
      const X = NEO.base(NEO.M),
        R = neuf(),
        {G, C: tete} = lesGroupes(
          (x) => x.cle,
          W > 600 ? 26 : 14,
          (k) => !/^Toi, /.test(X.marchands[k].nom)
        ),
        dans = new Set(tete);
      amas(
        R,
        tete.map((c) => ({nom: court(X.marchands[c].nom, 19), dim: 'march', v: c, L: G[c], teinte: teinte(O[G[c][0]])})),
        W,
        Ht
      );
      voieLactee(R, horsGroupe(G, tete), W, Ht);
      // tes circuits : un trait entre deux enseignes où tu passes le même jour
      const J = {},
        Q = {};
      O.forEach((x) => {
        if (x.v < 0 && dans.has(x.cle) && x.type === 'carte' && !x.enLigne) (J[x.date] = J[x.date] || new Set()).add(x.cle);
      });
      for (const d in J) {
        const a = [...J[d]].sort();
        for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) Q[a[i] + '|' + a[j]] = (Q[a[i] + '|' + a[j]] || 0) + 1;
      }
      R.liens = Object.entries(Q)
        .filter((x) => x[1] >= 3)
        .sort((x, y) => y[1] - x[1])
        .slice(0, W > 600 ? 26 : 16)
        .map(([k, n]) => {
          const [a, z] = k.split('|'),
            n1 = R.noms[tete.indexOf(a)],
            n2 = R.noms[tete.indexOf(z)];
          return {x0: n1.cx, y0: n1.cy, r0: n1.R, x1: n2.cx, y1: n2.cy, r1: n2.R, n};
        });
      return R;
    },
    lieux(W, Ht) {
      const R = neuf(),
        recu = F.recu(),
        // un virement n'a pas de lieu : l'argent reçu forme alors un seul groupe, qui le dit
        {G, C} = lesGroupes((x) => x.ville || (recu ? SANS_LIEU : null), W > 600 ? 24 : 14),
        L = C.map((c) => ({nom: court(c, 21), dim: c === SANS_LIEU ? null : 'lieu', v: c, L: G[c], teinte: recu ? OR : '#8fceff'}));
      amas(R, L, W, Ht);
      voieLactee(R, horsGroupe(G, C), W, Ht);
      return R;
    },
    // du plus petit au plus gros : une étoile par paiement, rangée par hauteur
    montants(W, Ht) {
      const R = neuf(),
        lg = (v) => Math.log10(Math.max(0.5, v)),
        y0 = Ht / 2 - 16,
        y1 = -Ht / 2 + 16,
        m0 = lg(0.5),
        m1 = lg(Math.max(...O.map((x) => Math.abs(x.v)))),
        Yv = (v) => y0 + ((y1 - y0) * (lg(v) - m0)) / (m1 - m0),
        nl = Math.floor((y0 - y1) / 7),
        G = {},
        x0 = W > 600 ? 0 : 6,
        large = W * (W > 600 ? 0.62 : 0.6);
      O.forEach((x, i) => {
        const l = Math.round(((y0 - Yv(Math.abs(x.v))) / (y0 - y1)) * nl);
        (G[l] = G[l] || []).push(i);
      });
      const mx = Math.max(...Object.values(G).map((L) => L.length)),
        sx = Math.min(12, large / mx);
      for (const l in G) {
        G[l]
          .sort((i, j) => couche(O[i]) - couche(O[j]) || i - j)
          .forEach((i, k) => {
            const n = G[l].length;
            R.x[i] = x0 + (k - (n - 1) / 2) * Math.min(12, Math.max(sx, Math.min(12, (large * 0.5) / n)));
            R.y[i] = y0 - (l * (y0 - y1)) / nl;
            R.e[i] = 0.72;
          });
      }
      const TR = [
        [null, 4.99],
        [5, 14.99],
        [15, 49.99],
        [50, 199.99],
        [200, null]
      ];
      TR.forEach(([a, z], k) => {
        const L = [];
        O.forEach((x, i) => {
          const v = Math.abs(x.v);
          if ((a == null || v >= a) && (z == null || v <= z)) L.push(i);
        });
        const va = a == null ? 1.5 : a * 1.05,
          vz = z == null ? 700 : z,
          y = Yv(Math.sqrt(va * vz));
        R.noms.push({
          nom: a == null ? 'Moins de 5 €' : z == null ? '200 € et plus' : a + ' à ' + Math.round(z) + ' €',
          dim: 'montant',
          v: [a, z],
          L,
          x: W / 2 - 2,
          y: y - 18,
          cx: 0,
          cy: y,
          R: Ht * 0.16,
          p: 700 - k,
          sommes: true,
          droite: true
        });
      });
      R.fond = (c, X, Y) => {
        c.font = '600 14px Instrument, system-ui, sans-serif';
        c.textBaseline = 'middle';
        c.textAlign = 'left';
        [1, 10, 100, 1000].forEach((v) => {
          const y = Y(Yv(v));
          c.strokeStyle = 'rgba(215,209,242,.16)';
          c.beginPath();
          c.moveTo(X(-W / 2) + 52, y);
          c.lineTo(X(W / 2), y);
          c.stroke();
          c.fillStyle = 'rgba(210,235,248,.86)';
          c.fillText(v === 1000 ? '1 000 €' : v + ' €', X(-W / 2), y);
        });
      };
      return R;
    }
  };
  // ces vues nomment d'autres groupes quand on ne regarde que l'argent reçu
  const nomRange = (m) => m + (F.recu() && /^(mois|postes|enseignes|lieux)$/.test(m) ? ' recu' : '');
  function disposer(m) {
    const cle = [zone.w, zone.h].join();
    if (cle !== cleD) {
      cache = {};
      cleD = cle;
    }
    const c = nomRange(m);
    return cache[c] || (cache[c] = DISP[m](zone.w, zone.h));
  }

  /* ---------- changer de rangement ---------- */
  function ranger(m, o) {
    o = o || {};
    if (!N) return;
    const nx = disposer(m),
      p = pos;
    for (let i = 0; i < N; i++) {
      const [x, y, ec] = o.depuis ? o.depuis(i) : ou(i);
      p.ax[i] = x;
      p.ay[i] = y;
      p.ae[i] = ec;
    }
    D = nx;
    S.mode = m;
    S.range = nomRange(m);
    p.bx.set(nx.x);
    p.by.set(nx.y);
    p.be.set(nx.e);
    for (let i = 0; i < N; i++) p.rt[i] = o.retard ? o.retard(i) : hasard(i + 400);
    S.k = NEO.reduit || o.net ? 1 : 0;
    S.dur = o.dur || 1.15;
    S.Zc = 1;
    S.oxc = 0;
    S.oyc = 0;
    sale = true;
    traitSale = true;
    S.sel = -1;
    ecrireNoms();
    lire(-1);
    marquer();
    reveiller();
  }
  function marquer() {
    document.querySelectorAll('#x-modes [data-m]').forEach((b) => {
      const on = b.dataset.m === S.mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      if (on && S.vu) NEO.centrer(b);
    });
  }
  // la sélection allume ses étoiles, éteint les autres ; un nom choisi rapproche le regard
  function eclairer() {
    if (!N) return;
    if (S.range && S.range !== nomRange(S.mode)) ranger(S.mode);
    const act = F.actif(),
      T = temps01V(),
      set = act ? new Set(F.liste().map((x) => x.i)) : null;
    for (let i = 0; i < N; i++) {
      pos.v0[i] = mixe(pos.v0[i], pos.v1[i], T);
      pos.v1[i] = !set || set.has(i) ? 1 : SOMBRE;
    }
    allumees = set;
    S.kv = NEO.reduit ? 1 : 0;
    sale = true;
    traitSale = true;
    const k =
      D && act
        ? D.noms.find((n) => n.R && n.dim !== 'an' && n.dim !== 'per' && n.dim !== 'wd' && n.dim !== 'montant' && F.choisi(n.dim, n.v))
        : null;
    if (k) {
      S.Zc = bor((0.4 * Math.min(zone.w, zone.h)) / k.R, 1, 3.4);
      S.oxc = k.cx;
      S.oyc = k.cy + 8 / S.Zc;
    } else if (S.auNom) {
      S.Zc = 1;
      S.oxc = 0;
      S.oyc = 0;
    }
    S.auNom = !!k;
    if (S.sel >= 0 && set && !set.has(S.sel)) lire(-1);
    ecrireNoms(true);
    reveiller();
  }
  const temps01V = () => doux(bor(S.kv, 0, 1));

  /* ---------- les noms ---------- */
  function ecrireNoms(val) {
    if (!D) return;
    const dims = {},
      somme = (n) => {
        const k = n.dim === 'per' ? 'per' : n.dim;
        const st = dims[k] || (dims[k] = new Set(F.liste(k).map((x) => x.i)));
        const L = n.L.filter((i) => st.has(i) && (n.dim !== 'montant' || F.recu() || O[i].v < 0)).map((i) => O[i]),
          v = F.val(n.dim, L);
        if (F.recu() || !/^(cat|march)$/.test(n.dim)) return v;
        const r = B().sum(
          L.filter((x) => x.v > 0 && x.k !== 'rembachat'),
          (x) => x.v
        );
        return r > Math.abs(v) ? -r : v;
      }; // qui te donne plus qu'il ne te coûte s'affiche en plus
    listeN = D.noms;
    noms.innerHTML = D.noms
      .map((n, k) => {
        const on =
            n.dim &&
            (n.dim === 'an'
              ? F.choisi('per', window.CERVEAU.aPer(n.v)) && !(F.etat().per[0] || {}).tout
              : n.dim === 'per'
                ? F.choisi('per', window.CERVEAU.mPer(n.v))
                : F.choisi(n.dim, n.v)),
          t = n.dim ? 'button type="button" data-act="x-nom"' : 'span';
        let v = '';
        if (n.sommes) {
          const s = somme(n);
          v = '<small class="n-m">' + (s < 0 ? '+' : '') + B().eur0(Math.abs(s)) + '</small>';
          n.nul = !s;
        }
        return (
          '<' +
          t +
          ' class="x-nom' +
          (n.c ? ' ' + n.c : '') +
          (on ? ' on' : '') +
          (n.nul ? ' nul' : '') +
          (n.droite ? ' x-dr' : '') +
          '" data-k="' +
          k +
          '"' +
          (n.dim ? ' aria-pressed="' + !!on + '"' : '') +
          '><b>' +
          e(n.nom) +
          '</b>' +
          v +
          '</' +
          t.split(' ')[0] +
          '>'
        );
      })
      .join('');
    listeN.forEach((n, k) => {
      n.el = noms.children[k];
      n.l = 0;
    });
    if (!val) noms.classList.add('part');
    placerNoms(true);
  }
  const XE = (x) => zone.x + zone.w / 2 + (x - S.ox) * S.Z,
    YE = (y) => zone.y + zone.h / 2 + (y - S.oy) * S.Z;
  function placerNoms(mesure) {
    // ceux qui se chevauchent s'effacent, le plus important reste
    if (mesure)
      listeN.forEach((n) => {
        n.l = n.el.offsetWidth;
        n.h = n.el.offsetHeight;
      });
    const Q = [];
    listeN
      .slice()
      .sort((a, b) => b.p - a.p)
      .forEach((n) => {
        const x = XE(n.x),
          y = YE(n.centre ? n.y : n.R && n.cy !== 0 ? n.cy + (n.y - n.cy) : n.y),
          gx = n.droite ? x - n.l : x - n.l / 2,
          gy = n.centre ? y - n.h / 2 : y;
        n.el.style.transform = 'translate3d(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px,0)';
        const hors = gx < -4 || gx + n.l > S.L + 4 || gy < zone.y - 26 || gy + n.h > zone.y + zone.h + 26,
          co = Q.some((q) => gx < q[0] + q[2] - 3 && gx + n.l > q[0] + 3 && gy < q[1] + q[3] - 3 && gy + n.h > q[1] + 3),
          va = !hors && !co;
        if (va) Q.push([gx, gy, n.l, n.h]);
        if (n.va !== va) {
          n.va = va;
          n.el.classList.toggle('cache', !va);
        }
      });
  }

  /* ---------- une image ---------- */
  function initGL() {
    gl = cv.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default'
    });
    if (!gl) return false;
    const co = (t, s) => {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('étoiles : ' + gl.getShaderInfoLog(x));
      return x;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, co(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, co(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('étoiles : ' + gl.getProgramInfoLog(prog));
    buf = gl.createBuffer();
    ['a', 'b', 'c', 's'].forEach((k) => {
      A[k] = gl.getAttribLocation(prog, k);
    });
    ['R', 'O', 'C0', 'k', 'kv', 'T', 'Z', 'D', 'ti', 'ro', 'al'].forEach((k) => {
      U[k] = gl.getUniformLocation(prog, k);
    });
    sale = true;
    return true;
  }
  function dessiner() {
    if (sale) televerser();
    if (!gl) {
      dessinerSans();
      return;
    }
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    [
      ['a', 3, 0],
      ['b', 3, 12],
      ['c', 4, 24],
      ['s', 4, 40]
    ].forEach(([k, n, o]) => {
      gl.enableVertexAttribArray(A[k]);
      gl.vertexAttribPointer(A[k], n, gl.FLOAT, false, 56, o);
    });
    gl.uniform2f(U.R, S.L, S.H);
    gl.uniform2f(U.O, S.ox, S.oy);
    gl.uniform2f(U.C0, zone.x + zone.w / 2, zone.y + zone.h / 2);
    gl.uniform1f(U.k, S.k);
    gl.uniform1f(U.kv, temps01V());
    gl.uniform1f(U.T, NEO.reduit ? 0 : S.T);
    gl.uniform1f(U.Z, S.Z);
    gl.uniform1f(U.D, S.d);
    gl.uniform1f(U.ti, S.ti);
    gl.uniform1f(U.ro, S.ro);
    gl.uniform1f(U.al, S.al);
    gl.drawArrays(gl.POINTS, 0, NG + N);
  }
  function dessinerSans() {
    // sans puce graphique : mêmes étoiles, une seule passe par couleur ; deux voisines se fondent sans virer au blanc
    const c = cv._2d || (cv._2d = cv.getContext('2d'));
    if (!c) return;
    c.setTransform(S.d, 0, 0, S.d, 0, 0);
    c.clearRect(0, 0, S.L, S.H);
    const t = temps01V(),
      G = {};
    for (let i = 0; i < N; i++) {
      const [x, y, ec] = ou(i),
        v = mixe(pos.v0[i], pos.v1[i], t) * S.al;
      if (v < 0.02) continue;
      const r = pos.r[i] * ec * Math.pow(S.Z, 0.72) * (0.62 + 0.38 * v),
        X = XE(x),
        Y = YE(y);
      if (X < -20 || X > S.L + 20 || Y < -20 || Y > S.H + 20) continue;
      const k = teinte(O[i]) + '|' + Math.max(1, Math.round(v * 6));
      (G[k] = G[k] || []).push(X, Y, r);
    }
    const passe = (Q, f) => {
      c.beginPath();
      for (let i = 0; i < Q.length; i += 3) {
        const r = f(Q[i + 2]);
        if (!r) continue;
        c.moveTo(Q[i] + r, Q[i + 1]);
        c.arc(Q[i], Q[i + 1], r, 0, 6.2832);
      }
      c.fill();
    };
    Object.keys(G).forEach((k) => {
      const [col, v] = k.split('|');
      c.fillStyle = col;
      c.globalAlpha = (+v / 6) * 0.17;
      passe(G[k], (r) => (r > 1.6 ? r * 1.9 : 0));
    });
    Object.keys(G).forEach((k) => {
      const [col, v] = k.split('|');
      c.fillStyle = col;
      c.globalAlpha = (+v / 6) * 0.86;
      passe(G[k], (r) => Math.max(0.9, r * 0.86));
    });
    c.globalAlpha = 1;
  }
  function traits() {
    // repères, liens, étoile choisie
    const c = ctx,
      k = S.k < 1 ? doux(bor((S.k - 0.72) / 0.28, 0, 1)) : 1;
    c.setTransform(S.d, 0, 0, S.d, 0, 0);
    c.clearRect(0, 0, S.L, S.H);
    if (!D || S.ti > 0.05) return;
    c.globalAlpha = k * S.al;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (D.fond) D.fond(c, XE, YE, S.Z);
    if (D.liens.length && !F.actif()) {
      const mx = D.liens[0].n;
      D.liens.forEach((l) => {
        const dx = l.x1 - l.x0,
          dy = l.y1 - l.y0,
          q = Math.hypot(dx, dy) || 1,
          a = l.r0 / q,
          z = 1 - l.r1 / q;
        if (z <= a) return;
        c.strokeStyle = 'rgba(228,223,246,' + (0.2 + (0.5 * l.n) / mx).toFixed(2) + ')';
        c.lineWidth = 1 + (2.2 * l.n) / mx;
        c.beginPath();
        c.moveTo(XE(l.x0 + dx * a), YE(l.y0 + dy * a));
        c.lineTo(XE(l.x0 + dx * z), YE(l.y0 + dy * z));
        c.stroke();
      });
    }
    // peu d'étoiles choisies : un trait les relie dans l'ordre du temps, c'est leur constellation
    if (allumees && allumees.size > 1 && allumees.size <= 80 && (S.mode === 'temps' || S.mode === 'mois') && S.k >= 1) {
      const L = [...allumees].sort((a, b) => a - b),
        Q = L.map((i) => [XE(pos.bx[i]), YE(pos.by[i])]),
        t = bor(S.kl == null ? 1 : S.kl, 0, 1) * (Q.length - 1);
      const trace = () => {
        c.beginPath();
        c.moveTo(Q[0][0], Q[0][1]);
        for (let i = 1; i < Q.length && i - 1 < t; i++) {
          const f = Math.min(1, t - i + 1);
          c.lineTo(mixe(Q[i - 1][0], Q[i][0], f), mixe(Q[i - 1][1], Q[i][1], f));
        }
        c.stroke();
      };
      c.strokeStyle = 'rgba(218,212,243,.16)';
      c.lineWidth = 5;
      trace();
      c.strokeStyle = 'rgba(214,242,255,.72)';
      c.lineWidth = 1.3;
      trace();
    }
    // de près, les grosses étoiles disent leur montant
    if (S.k >= 1 && S.Z > 1.3) {
      c.font = '700 14px Instrument, system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      let n = 0;
      for (let i = 0; i < N && n < 24; i++) {
        if (allumees && !allumees.has(i)) continue;
        const r = pos.r[i] * pos.be[i] * Math.pow(S.Z, 0.72);
        if (r < 17) continue;
        const x = XE(pos.bx[i]),
          y = YE(pos.by[i]);
        if (x < 0 || x > S.L || y < zone.y || y > zone.y + zone.h) continue;
        n++;
        c.fillStyle = '#0b0a1c';
        c.fillText(NEO.pref.discret ? '•••' : B().eur0(Math.abs(O[i].v)), x, y);
      }
    }
    if (D.pouls && S.mode === 'temps' && !allumees) {
      const x = XE(D.pouls[0]),
        y = YE(D.pouls[1]),
        q = NEO.reduit ? 0.4 : (S.T * 0.45) % 1;
      c.strokeStyle = 'rgba(255,255,255,' + (0.75 * (1 - q)).toFixed(2) + ')';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(x, y, 5 + q * 16, 0, 7);
      c.stroke();
    }
    if (S.sel >= 0) {
      const i = S.sel,
        [x0, y0, ec] = ou(i),
        x = XE(x0),
        y = YE(y0),
        r = pos.r[i] * ec * Math.pow(S.Z, 0.72) + 7;
      c.strokeStyle = '#fff';
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.28)';
      c.lineWidth = 7;
      c.beginPath();
      c.arc(x, y, r + 4, 0, 7);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  function image(t) {
    raf = 0;
    if (!S.vu || document.hidden) {
      dernier = 0;
      return;
    }
    if (NEO.enDefil()) {
      dernier = 0;
      raf = requestAnimationFrame(image);
      return;
    }
    const calme = performance.now() - reveil;
    if (dernier && calme > 2500 && t - dernier < 45) {
      raf = requestAnimationFrame(image);
      return;
    }
    const brut = dernier ? (t - dernier) / 1000 : 0.016;
    dernier = t;
    S.lent = brut > 0.09 ? Math.min(5, (S.lent || 0) + 1) : Math.max(0, (S.lent || 0) - 1);
    if (S.lent > 3 && bouge()) auBout();
    avancer(Math.min(brut, S.lent > 1 ? 0.5 : 0.06));
    dessiner();
    if (traitSale || (D && D.pouls && S.mode === 'temps' && !allumees)) {
      traits();
      traitSale = false;
    }
    if (NEO.reduit && !bouge()) return;
    if (calme > 20000 && !bouge()) return; // personne ne la touche : elle garde sa dernière image
    raf = requestAnimationFrame(image);
  }
  const bouge = () =>
    S.k < 1 ||
    S.kv < 1 ||
    S.ti > 0.001 ||
    S.al < 1 ||
    (S.kl != null && S.kl < 1) ||
    Math.abs(S.Zc - S.Z) > 0.002 ||
    Math.abs(S.oxc - S.ox) > 0.1 ||
    Math.abs(S.oyc - S.oy) > 0.1;
  // appareil trop lent pour animer 1 800 étoiles : quatre images lentes de suite et on montre tout de suite l'arrivée, plutôt qu'un ralenti
  function auBout() {
    S.k = 1;
    S.kv = 1;
    S.ti = 0;
    S.ro = 0;
    S.al = 1;
    if (S.kl != null) S.kl = 1;
    S.Z = S.Zc;
    S.ox = S.oxc;
    S.oy = S.oyc;
    noms.classList.remove('part');
    traitSale = true;
    placerNoms(true);
  }
  function avancer(dt) {
    S.T += dt;
    const b0 = bouge();
    if (S.al < 1) S.al = NEO.reduit ? 1 : Math.min(1, S.al + dt * 1.6);
    if (S.k < 1) {
      S.k = Math.min(1, S.k + dt / S.dur);
      if (S.k > 0.7) noms.classList.remove('part');
    } else noms.classList.remove('part');
    if (S.kv < 1) S.kv = Math.min(1, S.kv + dt / 0.38);
    if (S.kl != null && S.kl < 1 && S.k >= 1) S.kl = Math.min(1, S.kl + dt / 0.9);
    if (S.ti > 0) {
      const f = Math.exp(-dt * 2.1);
      S.ti = S.ti < 0.012 ? 0 : S.ti * f;
      S.ro = S.ti ? S.ro * f : 0;
    }
    const f = NEO.reduit ? 1 : 1 - Math.exp(-dt * 7);
    const z0 = S.Z;
    S.Z = Math.abs(S.Zc - S.Z) < 0.002 ? S.Zc : Math.exp(mixe(Math.log(S.Z), Math.log(S.Zc), f));
    S.ox = Math.abs(S.oxc - S.ox) < 0.1 ? S.oxc : mixe(S.ox, S.oxc, f);
    S.oy = Math.abs(S.oyc - S.oy) < 0.1 ? S.oyc : mixe(S.oy, S.oyc, f);
    if (b0) {
      traitSale = true;
      if (z0 !== S.Z || S.ox !== S.oxc) placerNoms();
    }
  }
  function reveiller() {
    reveil = performance.now();
    if (!raf && S.vu && !document.hidden) raf = requestAnimationFrame(image);
  }

  /* ---------- toucher ---------- */
  function proche(x, y, tol) {
    let m = -1,
      d = 1e9;
    for (let i = 0; i < N; i++) {
      if (allumees && !allumees.has(i)) continue;
      const dx = XE(pos.bx[i]) - x,
        dy = YE(pos.by[i]) - y,
        r = pos.r[i] * pos.be[i] * Math.pow(S.Z, 0.72),
        q = Math.max(0, Math.hypot(dx, dy) - r);
      if (q < d || (q === d && r < 6)) {
        d = q;
        m = i;
      }
    }
    return d <= tol ? m : -1;
  }
  function lire(i) {
    const b = $('x-lu');
    if (S.sel === i && i >= 0) return;
    S.sel = i;
    traitSale = true;
    if (!b) return;
    b.hidden = i < 0;
    el.classList.toggle('x-lit', i >= 0);
    if (i >= 0) {
      const x = O[i];
      b.innerHTML =
        '<i style="--p:' +
        teinte(x) +
        '"></i><span><b>' +
        e(x.nom) +
        '</b><small>' +
        e(B().fjs(x.date) + ' ' + x.date.slice(0, 4) + ' · ' + (x.ville || x.cat)) +
        '</small></span><strong>' +
        P(x.v, {signe: x.v > 0}) +
        '</strong>' +
        NEO.svg(NEO.IC.suite, 18);
    }
    reveiller();
  }
  function toucherCiel(x, y, tactile) {
    const i = proche(x, y, tactile ? 30 : 16);
    if (i >= 0) {
      lire(i);
      return;
    }
    const q = D && D.bandes;
    if (q) {
      const u = (x - zone.x - zone.w / 2 - q.x0) / q.larC;
      if (u >= 0 && u < q.ms.length && y > zone.y) {
        F.basculer('per', window.CERVEAU.mPer(q.ms[Math.floor(u)]));
        return;
      }
    }
    if (S.sel >= 0) lire(-1);
    else if (S.Z > 1.02) dezoomer();
  }
  const dezoomer = () => {
    S.Zc = 1;
    S.oxc = 0;
    S.oyc = 0;
    S.auNom = false;
    reveiller();
  };
  function zoomA(z, x, y, net) {
    z = bor(z, 1, 9);
    const cx = zone.x + zone.w / 2,
      cy = zone.y + zone.h / 2,
      wx = S.oxc + (x - cx) / S.Zc,
      wy = S.oyc + (y - cy) / S.Zc;
    S.oxc = wx - (x - cx) / z;
    S.oyc = wy - (y - cy) / z;
    if (z <= 1.001) {
      S.oxc = 0;
      S.oyc = 0;
    }
    S.Zc = z;
    S.auNom = false;
    if (net) {
      S.Z = z;
      S.ox = S.oxc;
      S.oy = S.oyc;
      placerNoms();
    }
    traitSale = true;
    reveiller();
  }
  function gestes(z) {
    const pt = (ev) => {
      const r = el.getBoundingClientRect();
      return [ev.clientX - r.left, ev.clientY - r.top];
    };
    let d0 = null,
      mv = false,
      glisse = null,
      pince = null;
    z.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('button')) return;
      const [x, y] = pt(ev);
      d0 = {x, y, t: performance.now(), id: ev.pointerId};
      mv = false;
      glisse = ev.pointerType === 'mouse' && S.Z > 1.02 ? {x, y, ox: S.oxc, oy: S.oyc} : null;
    });
    z.addEventListener(
      'pointermove',
      (ev) => {
        const [x, y] = pt(ev);
        if (d0 && Math.hypot(x - d0.x, y - d0.y) > 7) mv = true;
        if (glisse && mv) {
          S.oxc = S.ox = glisse.ox - (x - glisse.x) / S.Z;
          S.oyc = S.oy = glisse.oy - (y - glisse.y) / S.Z;
          placerNoms();
          traitSale = true;
          reveiller();
          return;
        }
        if (pince) return;
        if (ev.pointerType === 'mouse' ? !d0 && !ev.target.closest('button') : d0 && mv) {
          const i = proche(x, y, ev.pointerType === 'mouse' ? 13 : 36);
          if (i >= 0) lire(i);
          z.style.cursor = i >= 0 ? 'pointer' : S.Z > 1.02 ? 'grab' : 'default';
        }
      },
      {passive: true}
    );
    const fin = (ev) => {
      const d = d0;
      d0 = null;
      glisse = null;
      if (!d || mv || pince || ev.type === 'pointercancel') return;
      if (ev.target.closest('button')) return;
      const i = S.sel,
        [x, y] = pt(ev);
      if (ev.pointerType === 'mouse' && i >= 0 && proche(x, y, 13) === i) {
        NEO.ficheOperation(O[i].o);
        return;
      }
      toucherCiel(x, y, ev.pointerType !== 'mouse');
    };
    z.addEventListener('pointerup', fin);
    z.addEventListener('pointercancel', fin);
    z.addEventListener('dblclick', (ev) => {
      if (ev.target.closest('button')) return;
      const [x, y] = pt(ev);
      zoomA(S.Zc > 2.4 ? 1 : S.Zc * 2.2, x, y);
    });
    z.addEventListener(
      'wheel',
      (ev) => {
        if (!ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault();
        const [x, y] = pt(ev);
        zoomA(S.Zc * Math.exp(-ev.deltaY * 0.012), x, y, true);
      },
      {passive: false}
    );
    // deux doigts : agrandir et déplacer ; un doigt laisse la page défiler
    const deux = (ev) => {
      const r = el.getBoundingClientRect(),
        [a, b] = ev.touches;
      return {
        x: (a.clientX + b.clientX) / 2 - r.left,
        y: (a.clientY + b.clientY) / 2 - r.top,
        d: Math.max(24, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
      };
    };
    z.addEventListener(
      'touchstart',
      (ev) => {
        if (ev.touches.length === 2) {
          ev.preventDefault();
          const p = deux(ev);
          pince = {p, Z: S.Z, ox: S.ox, oy: S.oy};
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
        const p = deux(ev),
          Z = bor((pince.Z * p.d) / pince.p.d, 0.8, 9),
          cx = zone.x + zone.w / 2,
          cy = zone.y + zone.h / 2,
          wx = pince.ox + (pince.p.x - cx) / pince.Z,
          wy = pince.oy + (pince.p.y - cy) / pince.Z;
        S.Z = S.Zc = Z;
        S.ox = S.oxc = wx - (p.x - cx) / Z;
        S.oy = S.oyc = wy - (p.y - cy) / Z;
        S.auNom = false;
        placerNoms();
        traitSale = true;
        reveiller();
      },
      {passive: false}
    );
    const lache = (ev) => {
      if (pince && ev.touches.length < 2) {
        setTimeout(() => {
          pince = null;
        }, 60);
        if (S.Z < 1.08) dezoomer();
      }
    };
    z.addEventListener('touchend', lache);
    z.addEventListener('touchcancel', lache);
    z.addEventListener('keydown', (ev) => {
      const L = allumees ? [...allumees].sort((a, b) => a - b) : null,
        n = L ? L.length : N,
        q = S.sel < 0 ? n - 1 : L ? L.indexOf(S.sel) : S.sel,
        s = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -10, ArrowDown: 10, Home: -1e6, End: 1e6}[ev.key];
      if (s) {
        ev.preventDefault();
        ev.stopPropagation();
        const k = S.sel < 0 ? n - 1 : bor(q + s, 0, n - 1);
        lire(L ? L[k] : k);
        const x = O[S.sel];
        $('x-dit').textContent = x.nom + ', ' + (NEO.pref.discret ? 'montant caché' : B().eur(x.v)) + ', ' + B().fjj(x.date);
      } else if (ev.key === 'Enter' && S.sel >= 0) {
        ev.preventDefault();
        NEO.ficheOperation(O[S.sel].o);
      } else if (ev.key === 'Escape') {
        if (S.sel >= 0) lire(-1);
        else if (S.Zc > 1.02) dezoomer();
        else F.vider();
      }
    });
  }

  /* ---------- la scène ---------- */
  function mesurer() {
    if (!el || !el.offsetWidth) return;
    S.L = el.offsetWidth;
    S.H = el.offsetHeight;
    S.d = Math.min(devicePixelRatio || 1, 2);
    [cv, tc].forEach((c) => {
      const w = Math.round(S.L * S.d),
        h = Math.round(S.H * S.d);
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
    });
    const t = $('x-tete'),
      p = $('x-pied'),
      cote = NEO.couche(), // téléphone couché : la spirale tient à droite du texte
      gr = S.L > 700,
      x0 = cote ? t.offsetLeft + t.offsetWidth + 8 : gr ? (innerWidth >= 900 ? 140 : 20) : 12,
      y0 = cote ? 52 : t.offsetTop + t.offsetHeight + 4,
      y1 = p.offsetTop - 8,
      av = zone;
    zone = {x: x0, y: y0, w: S.L - x0 - (gr ? 20 : 12), h: Math.max(180, y1 - y0)};
    traitSale = true;
    return av.w !== zone.w || av.h !== zone.h;
  }
  function redimensionner() {
    if (!N || !S.ne) return;
    if (mesurer()) {
      D = null;
      ranger(S.mode, {net: true});
      eclairer();
    }
    reveiller();
  }
  function monter(n) {
    el = n;
    el.className = 'x-heros';
    el.innerHTML =
      '<p class="u-sr" id="x-dit" aria-live="polite"></p><div class="x-ciel" id="x-ciel" tabindex="0" role="group" aria-label="Tes opérations en étoiles. Flèches : d\'une opération à l\'autre. Entrée : ouvrir."><canvas id="x-gl" aria-hidden="true"></canvas><canvas id="x-traits" aria-hidden="true"></canvas><div class="x-noms part" id="x-noms"></div></div><div class="x-tete" id="x-tete"><h1 class="n-etiq" id="x-etiq"></h1><p class="x-grand n-m" id="x-grand"></p><button type="button" class="x-sous" data-act="f-ops" id="x-sous"></button><div class="f-puces" id="x-puces"></div></div><button type="button" class="x-lu" id="x-lu" data-act="x-ouvrir" hidden></button><div class="x-pied" id="x-pied"><div class="x-leg" id="x-leg" role="group" aria-label="Filtrer par couleur"></div><div class="x-modes" id="x-modes" role="group" aria-label="Ranger les étoiles">' +
      MODES.map((m) => '<button type="button" data-act="x-mode" data-m="' + m[0] + '">' + m[1] + '</button>').join('') +
      '</div></div>';
    cv = $('x-gl');
    tc = $('x-traits');
    ctx = tc.getContext('2d');
    noms = $('x-noms');
    try {
      if (!initGL()) gl = null;
    } catch (x) {
      console.warn(x.message);
      gl = null;
    }
    if (gl) {
      cv.addEventListener('webglcontextlost', (ev) => {
        ev.preventDefault();
      });
      cv.addEventListener('webglcontextrestored', () => {
        try {
          initGL();
          reveiller();
        } catch (x) {}
      });
    }
    gestes($('x-ciel'));
    const vis = (v) => {
      S.visible = v;
      veiller();
    };
    if ('IntersectionObserver' in window)
      new IntersectionObserver((L) => vis(L[L.length - 1].isIntersecting), {rootMargin: '40px'}).observe(el);
    else vis(true);
    document.addEventListener('visibilitychange', () => {
      dernier = 0;
      reveiller();
    });
    let t = 0;
    addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(redimensionner, 120);
    });
  }
  function veiller() {
    const v = S.visible !== false && NEO.espace === 'explorer';
    if (v === S.vu) return;
    S.vu = v;
    dernier = 0;
    if (v) reveiller();
  }
  function entrer(M, T, n) {
    // appelé à l'arrivée dans Explorer et à chaque nouvelle donnée
    if (!el) monter(n);
    S.visible = S.visible == null ? true : S.visible;
    veiller();
    chiffre();
    const nv = preparer(),
      taille = mesurer();
    if (!S.ne) {
      S.ne = true;
      for (let i = 0; i < N; i++) {
        pos.v0[i] = pos.v1[i] = 1;
      }
      S.ti = NEO.reduit ? 0 : 1.12;
      S.ro = NEO.reduit ? 0 : -1.9;
      S.al = NEO.reduit ? 1 : 0.4;
      /* tout part du centre, ta première opération, et se déroule jusqu'à aujourd'hui */ ranger('temps', {
        depuis: (i) => {
          const a = hasard(i) * 6.2832,
            r = Math.sqrt(hasard(i + 900)) * 34;
          return [Math.cos(a) * r, Math.sin(a) * r, 0.34];
        },
        retard: (i) => i / N,
        dur: 1.7
      });
      if (F.actif()) eclairer();
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
      setTimeout(
        () =>
          ['enseignes', 'postes', 'lieux'].forEach((m) =>
            idle(() => {
              if (N) disposer(m);
            })
          ),
        2400
      );
      if (document.fonts && document.fonts.ready)
        document.fonts.ready.then(() => {
          if (listeN.length) placerNoms(true);
        });
    } else if (nv || taille) {
      ranger(S.mode, {net: true});
      eclairer();
    } else reveiller();
  }
  entrer.tient = true;
  function chiffre() {
    if (!el) return;
    const r = F.resume(),
      b = B(),
      act = F.actif(),
      R0 = act ? null : NEO.bilan(r.L);
    $('x-etiq').textContent = 'Tu as ' + r.verbe;
    NEO.compter($('x-grand'), r.v, (x) => (Math.abs(r.v) >= 1000 ? b.eur0(Math.round(x)) : b.eur(x)));
    $('x-sous').innerHTML =
      (r.sujet ? r.sujet + ' ' : '') +
      e(r.per) +
      ', <span class="n-m">en ' +
      b.plural(r.n, 'fois', 'fois') +
      NEO.svg('<path d="M7 10l5 5 5-5"/>', 16) +
      '</span>' +
      (R0 && R0.projets + R0.dettes > 0
        ? '<small>' + P(R0.projets + R0.dettes, {rond: 1}) + ' de projets et dettes à part, ' + P(R0.recu, {rond: 1}) + ' reçus</small>'
        : '');
    $('x-puces').innerHTML = F.pucesHTML();
    if (innerHeight <= 640) redimensionner(); // ici la place des puces dépend de ce qu'elles contiennent
    const lib = F.liste('grp').filter((x) => !F.etat().ents.some((n) => n.t === 'cat')),
      G = {};
    lib.forEach((x) => {
      if (x.k === 'revenu') G.OR = (G.OR || 0) + 1;
      else if (H.TEINTE[x.grp]) G[x.grp] = (G[x.grp] || 0) + 1;
    });
    $('x-leg').innerHTML =
      Object.keys(H.TEINTE)
        .map((g) => {
          const on = F.choisi('grp', g);
          return (
            '<button type="button" data-act="x-grp" data-g="' +
            e(g) +
            '" aria-pressed="' +
            on +
            '" class="' +
            (on ? 'on' : '') +
            '"><i style="--p:' +
            H.TEINTE[g] +
            '"></i>' +
            e(g) +
            '</button>'
          );
        })
        .join('') +
      '<button type="button" data-act="x-recu" aria-pressed="' +
      F.recu() +
      '" class="' +
      (F.recu() ? 'on' : '') +
      '"><i style="--p:' +
      OR +
      '"></i>Argent reçu</button>';
  }
  function legende() {
    const L = [
      [
        'Une étoile, une opération',
        'Plus elle est grosse, plus le montant est grand. Il y en a ' +
          N.toLocaleString('fr-FR') +
          ', depuis ' +
          B().fml(NEO.M.months[0]) +
          '.'
      ],
      ['Un tour, un an', "En vue Temps, le centre est ta première opération, le bord est aujourd'hui. Même direction, même saison."],
      ['Les noms filtrent', 'Touche « Carrefour » ou « 2025 » : toute la page ne parle plus que de ça. Touche encore pour revenir.'],
      [
        'Les traits',
        "En vue Enseignes, un trait relie deux endroits où tu passes le même jour. Avec un filtre en vue Temps, il relie tes passages dans l'ordre."
      ]
    ];
    NEO.feuille({
      titre: 'Lire tes étoiles',
      html:
        '<div class="n-liste">' +
        L.map((x) => NEO.ligne(x[0], '', {sous: x[1]})).join('') +
        '</div><h3>Les couleurs</h3><ul class="n-pts">' +
        Object.keys(H.TEINTE)
          .map((k) => '<li><i style="--p:' + H.TEINTE[k] + '"></i>' + k + '</li>')
          .join('') +
        '<li><i style="--p:' +
        OR +
        '"></i>Argent reçu</li><li><i style="--p:' +
        GRIS +
        '"></i>Entre tes comptes, prêts</li></ul><h3>Les gestes</h3><div class="n-liste">' +
        NEO.ligne('Toucher une étoile', 'la lire') +
        NEO.ligne('Glisser de côté', "passer d'étoile en étoile") +
        NEO.ligne('Pincer', 'agrandir') +
        '</div>'
    });
  }
  Object.assign(NEO.ACTES, {
    'x-mode': (b) => {
      if (b.dataset.m !== S.mode) {
        ranger(b.dataset.m);
        eclairer();
      } else dezoomer();
    },
    'x-ouvrir': () => {
      if (S.sel >= 0) NEO.ficheOperation(O[S.sel].o);
    },
    'x-grp': (b) => F.basculer('grp', b.dataset.g),
    'x-recu': () => F.basculer('sens', 'recu'),
    'x-nom': (b) => {
      const n = listeN[+b.dataset.k];
      if (!n || !n.dim) return;
      if (n.dim === 'an') F.basculer('per', window.CERVEAU.aPer(n.v));
      else if (n.dim === 'per') F.basculer('per', window.CERVEAU.mPer(n.v));
      else F.basculer(n.dim, n.v);
    }
  });
  F.sur(() => {
    if (!el || !S.ne) return;
    S.kl = NEO.reduit ? 1 : 0;
    chiffre();
    eclairer();
  });
  NEO.ENTREES.explorer = entrer;
  NEO.constellation = {
    S,
    MODES,
    ranger,
    lire,
    zoomA,
    dezoomer,
    legende,
    proche,
    eclairer,
    reveiller,
    position: (i) => [XE(pos.bx[i]), YE(pos.by[i])],
    etoiles: () => O,
    noms: () => listeN,
    une(t) {
      S.kl = 1;
      S.T = t || 3;
      if (noms) {
        auBout();
        dessiner();
        traits();
      }
    },
    veiller
  };
})();
