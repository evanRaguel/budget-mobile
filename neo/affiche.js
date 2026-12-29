'use strict';
/* L'affiche : une image à montrer, dessinée avec tes vraies opérations, et sans un seul montant, sans une enseigne, sans un lieu.
   Quatre dessins : « D'un seul trait » (un tour par mois, une bosse par jour où tu as payé), « Les toits » (une rue par mois),
   « La galaxie » (une étoile par opération), « L'horloge » (un rayon par jour). La taille d'une bosse est un rang, pas une somme : personne ne
   peut remonter au montant. Ici, dans la page, tu peux toucher le dessin : il te dit quel jour c'est. L'image, elle, reste muette. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id),
    DPI = Math.PI * 2;
  const {min, max, floor, sin, cos, sqrt, PI, exp, abs} = Math;

  /* ---------- 1. les couleurs ---------- */
  const SOMBRE = {
    'Charges fixes': '#3dacff',
    'Vie courante': '#46f0d2',
    Plaisirs: '#ff8a72',
    'Projets et dettes': '#8f66ef',
    Autres: '#d65ca0',
    or: '#ffd36a'
  };
  const CLAIR = {
    'Charges fixes': '#1f74c4',
    'Vie courante': '#0b9a80',
    Plaisirs: '#e2542f',
    'Projets et dettes': '#6b3fc9',
    Autres: '#b03078',
    or: '#a97400'
  };
  const TEINTES = {
    nuit: {
      nom: 'Nuit',
      haut: '#0b0a1c',
      bas: '#2a2160',
      encre: '#fbf9ff',
      doux: '#c5bfe0',
      trait: ['#8b78ff', '#46f0d2', '#ffe2a0'],
      G: SOMBRE
    },
    couchant: {
      nom: 'Couchant',
      haut: '#1b0c31',
      bas: '#7c2a4c',
      encre: '#fff4e8',
      doux: '#e7bfc4',
      trait: ['#c2487a', '#ff8d6b', '#ffe3a3'],
      G: SOMBRE
    },
    menthe: {
      nom: 'Menthe',
      haut: '#e6faf5',
      bas: '#9fe3dc',
      encre: '#063c4b',
      doux: '#2d6b78',
      trait: ['#0a5f7c', '#07917f', '#e2542f'],
      G: CLAIR
    },
    papier: {
      nom: 'Papier',
      haut: '#f8f3e7',
      bas: '#efe5cf',
      encre: '#1c2830',
      doux: '#5f6660',
      trait: ['#1c2830', '#1c2830', '#d9472b'],
      G: CLAIR
    },
    encre: {
      nom: 'Encre',
      haut: '#000000',
      bas: '#0a0a0c',
      encre: '#ffffff',
      doux: '#a8adb3',
      trait: ['#8d9298', '#ffffff', '#ffffff'],
      G: SOMBRE
    }
  };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const entre = (a, b, t) => {
    const p = hex(a),
      q = hex(b);
    return 'rgb(' + p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',') + ')';
  };
  // la couleur du temps : le plus ancien au début, aujourd'hui à la fin
  const temps = (T, t) => (t < 0.6 ? entre(T.trait[0], T.trait[1], t / 0.6) : entre(T.trait[1], T.trait[2], (t - 0.6) / 0.4));

  /* ---------- 2. les données : des jours et des opérations, avec un rang entre 0 et 1 au lieu d'une somme ---------- */
  const S = {
    dessin: 'trait',
    teinte: 'nuit',
    format: 'portrait',
    per: 'tout',
    titre: null,
    faits: null,
    D: null,
    points: [],
    choix: -1,
    tour: 0,
    pret: null
  };
  const paquet = (L) => {
    const s = L.slice().sort((a, b) => a - b);
    return (v) => {
      let a = 0,
        b = s.length;
      while (a < b) {
        const m = (a + b) >> 1;
        if (s[m] < v) a = m + 1;
        else b = m;
      }
      return s.length > 1 ? a / (s.length - 1) : 1;
    };
  };
  function donnees(per) {
    const M = NEO.M,
      b = B(),
      L = NEO.base(M).L,
      X = L.filter((x) => per === 'tout' || x.mois.slice(0, 4) === per),
      d0 = per === 'tout' ? L.reduce((d, x) => (x.date < d ? x.date : d), M.today) : per + '-01-01',
      fin = per === 'tout' || per === M.connuLe.slice(0, 4) ? M.connuLe : per + '-12-31';
    const n = b.diffDays(d0, fin) + 1,
      J = Array.from({length: n}, (x, i) => {
        const d = b.addDays(d0, i);
        return {i, d, v: 0, n: 0, g: {}, h: 0};
      }),
      O = [];
    L.forEach((x) => {
      const j = J[b.diffDays(d0, x.date)];
      if (j && b.estSortie(x.v, x.cat)) j.plein = 1; // projet ou dette rendue compris : ce jour-là, tu as payé
      if (j && x.k === 'depense' && x.v < 0) {
        j.v -= x.v;
        j.n++;
        j.g[x.grp] = (j.g[x.grp] || 0) - x.v;
      }
    });
    X.slice()
      .sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : 0))
      .forEach((x) => O.push({x, i: max(0, min(n - 1, b.diffDays(d0, x.date))), entre: x.v > 0, g: x.v > 0 ? 'or' : x.grp, v: abs(x.v)}));
    const rj = paquet(J.filter((j) => j.v > 0).map((j) => j.v)),
      ro = paquet(O.map((o) => o.v));
    J.forEach((j) => {
      if (j.v > 0) {
        const q = rj(j.v);
        j.h = 0.16 + 0.84 * q * q;
        j.c = Object.keys(j.g).sort((p, q2) => j.g[q2] - j.g[p])[0];
      }
    });
    O.forEach((o) => {
      o.r = ro(o.v);
    });
    const mois = [];
    J.forEach((j) => {
      const m = j.d.slice(0, 7);
      let q = mois[mois.length - 1];
      if (!q || q.m !== m) mois.push((q = {m, J: [], long: b.dim(m)}));
      q.J.push(j);
    });
    return {per, J, O, mois, n, d0, fin, faits: faits(J, O, mois, per)};
  }
  // ce que l'affiche peut dire : des nombres de jours et de fois, jamais une somme ni un nom d'enseigne
  function faits(J, O, mois, per) {
    const b = B(),
      nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f'),
      F = [],
      passe = J.filter((j) => j.d >= NEO.M.ops[0].date && (j.plein || j.d < NEO.M.today)), // ni avant ton historique, ni la journée en cours
      vides = passe.filter((j) => !j.plein).length;
    F.push({id: 'ops', n: nf(O.length), t: 'opérations'});
    let c = 0,
      pause = 0;
    passe.forEach((j) => {
      c = j.plein ? 0 : c + 1;
      pause = max(pause, c);
    });
    if (pause > 1) F.push({id: 'pause', n: pause + ' jours', t: "d'affilée sans rien payer"});
    F.push({id: 'vides', n: nf(vides), t: vides > 1 ? 'jours sans rien payer' : 'jour sans rien payer'});
    const W = Array.from({length: 7}, () => 0);
    J.forEach((j) => {
      W[b.wd(j.d)] += j.n;
    });
    const calme = W.indexOf(min(...W)),
      vif = W.indexOf(max(...W));
    F.push(
      {id: 'calme', n: 'le ' + b.JOURSL[calme], t: 'mon jour le plus calme'},
      {id: 'vif', n: 'le ' + b.JOURSL[vif], t: 'mon jour le plus agité'}
    );
    const E = new Set(O.filter((o) => !o.entre && o.x.cle).map((o) => o.x.cle)).size;
    if (E > 1) F.push({id: 'enseignes', n: nf(E), t: 'endroits différents'});
    const pleins = mois.filter((m) => m.J.length === m.long);
    if (pleins.length > 2) {
      const s = pleins.map((m) => m.J.filter((j) => !j.plein).length),
        i = s.indexOf(max(...s));
      F.push({
        id: 'sage',
        n: b.fml(pleins[i].m).replace(per === 'tout' ? '' : / \d{4}$/, ''),
        t: 'mon mois le plus sage, ' + s[i] + ' jours sans payer'
      });
    }
    const tot = O.filter((o) => !o.entre)
        .map((o) => o.v)
        .sort((p, q) => q - p),
      moitie = tot.reduce((s, v) => s + v, 0) / 2;
    let k = 0,
      s2 = 0;
    while (k < tot.length && s2 < moitie) s2 += tot[k++];
    if (tot.length > 60)
      F.push({id: 'moitie', n: '1 sur ' + Math.round(tot.length / k), t: 'de mes paiements pèse autant que tous les autres'});
    return F;
  }

  /* ---------- 3. les quatre dessins. Chacun remplit une boîte {x, y, w, h} et note où est chaque jour, pour le doigt ---------- */
  // la hauteur du trait à un instant donné : chaque jour payé fait une bosse douce
  function bosse(J, u) {
    let v = 0;
    for (let i = max(0, floor(u) - 2); i <= min(J.length - 1, floor(u) + 2); i++) {
      const d = (u - i - 0.5) / 0.46;
      if (J[i].h) v = max(v, J[i].h * exp(-d * d));
    }
    return v;
  }
  const DESSINS = {
    trait: {
      nom: "D'un seul trait",
      cle: "Un seul trait, du premier jour à aujourd'hui. Chaque tour est un mois, chaque bosse un jour où j'ai payé.",
      rond: 1,
      peindre(g, Z, T, D, p, note) {
        const cx = Z.x + Z.w / 2,
          cy = Z.y + Z.h / 2,
          R = min(Z.w, Z.h) / 2,
          n = D.mois.length,
          r0 = R * (n > 14 ? 0.07 : 0.16),
          am = n > 14 ? 1.75 : 1.2,
          pas = (R * 0.955 - r0) / (n + am),
          PASJ = 9,
          tot = D.J.length,
          stop = tot * p;
        g.lineCap = g.lineJoin = 'round';
        let k = 0;
        D.mois.forEach((m, im) =>
          m.J.forEach((j) => {
            const q = +j.d.slice(8) - 1;
            if (k > stop) return;
            const t = k / tot,
              fin = min(1, stop - k);
            g.beginPath();
            for (let s = 0; s <= PASJ * fin; s++) {
              const f = s / PASJ,
                a = (q + f) / m.long,
                h = bosse(D.J, k + f),
                r = r0 + pas * (im + a + h * am),
                an = a * DPI - PI / 2,
                x = cx + r * cos(an),
                y = cy + r * sin(an);
              if (s) g.lineTo(x, y);
              else g.moveTo(x, y);
            }
            g.strokeStyle = temps(T, t);
            g.lineWidth = max(R * 0.0024, pas * (0.15 + 0.3 * j.h));
            g.stroke();
            if (note) {
              const a = (q + 0.5) / m.long,
                r = r0 + pas * (im + a + j.h * am),
                an = a * DPI - PI / 2;
              note.push({x: cx + r * cos(an), y: cy + r * sin(an), j: j.i});
            }
            k++;
          })
        );
        if (p >= 1) {
          // aujourd'hui, au bout du trait, et les jours du mois tout autour
          const m = D.mois[n - 1],
            q = m.J.length / m.long,
            r = r0 + pas * (n - 1 + q),
            an = q * DPI - PI / 2;
          g.fillStyle = T.trait[2];
          g.beginPath();
          g.arc(cx + r * cos(an), cy + r * sin(an), max(3, pas * 0.42), 0, DPI);
          g.fill();
          g.font = '600 ' + (R * 0.05).toFixed(1) + 'px Instrument, system-ui, sans-serif';
          g.fillStyle = T.doux;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          ['1', '8', '15', '22'].forEach((s) => {
            const a2 = ((+s - 1) / 30.44) * DPI - PI / 2;
            g.fillText(s, cx + R * 1.0 * cos(a2), cy + R * 1.0 * sin(a2));
          });
        }
      }
    },
    toits: {
      nom: 'Les toits',
      cle: 'Une rue par mois, du 1er au 31, une maison par jour. Plus elle est haute, plus la journée a compté.',
      peindre(g, Z, T, D, p, note, fond) {
        const n = D.mois.length,
          marge = Z.w * (n > 14 ? 0.092 : 0.105),
          x0 = Z.x + marge,
          w = Z.w - marge,
          haut = min(3.6, 1.9 + n * 0.06),
          pas = Z.h / (n + haut - 0.6),
          am = pas * haut * 0.9,
          f = min(Z.w * 0.032, pas * 0.94),
          c = w / 31;
        D.mois.forEach((m, im) => {
          const q = max(0, min(1, (p * (n + 6)) / 6 - (im / 6) * (n > 14 ? 0.86 : 0.9))),
            y0 = Z.y + pas * haut + pas * im - pas * 0.4,
            t = n > 1 ? im / (n - 1) : 1,
            H = Array(31).fill(0);
          if (q <= 0) return;
          m.J.forEach((j) => (H[+j.d.slice(8) - 1] = j.h || 0));
          // la ligne des toits : une marche par jour, un petit trait plat les jours sans rien
          const ligne = () => {
            g.beginPath();
            g.moveTo(x0, y0);
            H.forEach((h, k) => {
              const y = y0 - am * h * q;
              g.lineTo(x0 + c * k, y);
              g.lineTo(x0 + c * (k + 1), y);
            });
            g.lineTo(x0 + w, y0);
          };
          ligne();
          g.lineTo(x0 + w, y0 + pas * 0.5);
          g.lineTo(x0, y0 + pas * 0.5);
          g.closePath();
          g.fillStyle = fond(y0 - pas * 0.2);
          g.fill();
          // les fenêtres allumées, tirées du numéro du jour : la même affiche est toujours la même
          const cx = c / 3.4,
            cy = max(cx * 1.35, pas * 0.2);
          g.fillStyle = temps(T, t);
          g.globalAlpha = 0.5 * q;
          H.forEach((h, k) => {
            const r = floor((am * h * q - cy * 0.5) / cy);
            for (let e = 0; e < r; e++)
              for (let s = 0; s < 2; s++)
                if (alea(im * 97 + k * 13 + e * 5 + s) > 0.42)
                  g.fillRect(x0 + c * k + cx * (0.6 + 1.25 * s), y0 - cy * (e + 0.85), cx * 0.7, cy * 0.48);
          });
          g.globalAlpha = 1;
          ligne();
          g.strokeStyle = temps(T, t);
          g.lineWidth = max(Z.w * 0.0022, pas * 0.07);
          g.lineJoin = 'miter';
          g.stroke();
          if (note) m.J.forEach((j) => note.push({x: x0 + (w * (+j.d.slice(8) - 0.5)) / 31, y: y0 - am * j.h * 0.7, j: j.i}));
          const mo = +m.m.slice(5),
            an = m.m.slice(0, 4),
            dit = n > 14 ? (mo === 1 || im === 0 ? an : '') : B().MOIS[mo - 1];
          if (dit && !(n > 14 && im === 0 && mo > 11)) {
            g.globalAlpha = q;
            g.font = '650 ' + max(f, Z.w * 0.024).toFixed(1) + 'px Bricolage, system-ui, sans-serif';
            g.fillStyle = T.doux;
            g.textAlign = 'left';
            g.textBaseline = 'alphabetic';
            g.fillText(dit, Z.x, y0);
            g.globalAlpha = 1;
          }
        });
      }
    },
    galaxie: {
      nom: 'La galaxie',
      cle: "Une étoile par opération. Au centre, la plus ancienne ; au bord, la dernière. En doré, ce que j'ai reçu.",
      rond: 1,
      peindre(g, Z, T, D, p, note) {
        const cx = Z.x + Z.w / 2,
          cy = Z.y + Z.h / 2,
          R = min(Z.w, Z.h) / 2,
          n = D.O.length,
          sombre = T.G === SOMBRE,
          inc = 0.62,
          tour = D.per === 'tout' ? 2.35 : 1.5,
          tilt = -0.42,
          ct = cos(tilt),
          st = sin(tilt),
          Q = spritesDe(T, sombre);
        g.save();
        g.globalCompositeOperation = sombre ? 'lighter' : 'multiply';
        if (sombre) {
          const h = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.55);
          h.addColorStop(0, T.trait[2] + '40');
          h.addColorStop(0.25, T.trait[1] + '1c');
          h.addColorStop(1, T.trait[1] + '00');
          g.fillStyle = h;
          g.fillRect(cx - R, cy - R, R * 2, R * 2);
        }
        const dense = min(1, 700 / n);
        D.O.forEach((o, i) => {
          const t = i / n;
          if (t > p) return;
          const a = alea(i * 7 + 3),
            b2 = alea(i * 13 + 5),
            c = alea(i * 29 + 11),
            d2 = alea(i * 17 + 2),
            bras = o.entre || a < 0.5 ? PI : 0,
            large = o.entre ? 0.5 : 1;
          const r = R * (0.05 + 0.93 * Math.pow(t, 0.66)) * (1 + (c - 0.5) * 0.2 * large),
            an = DPI * tour * Math.pow(t, 0.6) + bras + (b2 + d2 - 1) * (1.05 - 0.45 * t) * large + (1 - p) * 1.4,
            x1 = r * cos(an),
            y1 = r * sin(an) * inc,
            x = cx + x1 * ct - y1 * st,
            y = cy + x1 * st + y1 * ct;
          const s = R * (0.0034 + 0.03 * Math.pow(o.r, 6) + 0.006 * o.r) * (0.72 + 0.28 * dense),
            e = min(1, (p - t) * 12),
            q = Q[o.g] || Q.Autres,
            d = s * (sombre ? 5.2 : 2.4);
          if (sombre) {
            const nu = R * (0.16 + 0.2 * b2);
            g.globalAlpha = 0.045 * e * (0.3 + 0.7 * dense);
            g.drawImage(Q['nuage' + o.g] || Q.nuageAutres, x - nu / 2, y - nu / 2, nu, nu);
          }
          g.globalAlpha = (sombre ? 0.62 + 0.36 * dense : 0.85) * e;
          g.drawImage(q, x - d / 2, y - d / 2, d, d);
          if (note) note.push({x, y, j: o.i, o});
        });
        g.restore();
      }
    },
    horloge: {
      nom: "L'horloge",
      cle: "Un rayon par jour, le 1er janvier en haut. Sa couleur dit pour quoi j'ai payé.",
      rond: 1,
      peindre(g, Z, T, D, p, note) {
        const cx = Z.x + Z.w / 2,
          cy = Z.y + Z.h / 2,
          R = min(Z.w, Z.h) / 2,
          A = [...new Set(D.J.map((j) => j.d.slice(0, 4)))].filter((a) => D.J.filter((j) => j.d.startsWith(a)).length > 40),
          n = A.length,
          r0 = R * (n > 1 ? 0.3 : 0.4),
          ep = (R * 0.92 - r0) / n;
        g.lineCap = 'round';
        D.J.forEach((j) => {
          const ia = A.indexOf(j.d.slice(0, 4));
          if (ia < 0) return;
          const q = B().diffDays(j.d.slice(0, 4) + '-01-01', j.d),
            t = q / 366,
            e = max(0, min(1, (p * 1.25 - t) * 5));
          if (!e) return;
          const an = t * DPI - PI / 2,
            a = r0 + ep * ia + ep * 0.06,
            l = ep * 0.86 * (j.h || 0.018) * e,
            c = cos(an),
            s = sin(an);
          g.strokeStyle = j.h ? T.G[j.c] || T.G.Autres : T.doux;
          g.globalAlpha = j.h ? 1 : 0.4;
          g.lineWidth = ((a * DPI) / 366) * 0.78;
          g.beginPath();
          g.moveTo(cx + a * c, cy + a * s);
          g.lineTo(cx + (a + l) * c, cy + (a + l) * s);
          g.stroke();
          if (note) note.push({x: cx + (a + l * 0.6) * c, y: cy + (a + l * 0.6) * s, j: j.i});
        });
        g.globalAlpha = min(1, p * 2);
        g.fillStyle = T.doux;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '600 ' + (R * 0.05).toFixed(1) + 'px Instrument, system-ui, sans-serif';
        for (let m = 0; m < 12; m++) {
          const an = ((m + 0.5) / 12) * DPI - PI / 2;
          g.fillText(B().MOIS[m], cx + R * 0.985 * cos(an), cy + R * 0.985 * sin(an));
        }
        g.fillStyle = T.encre;
        g.font = '780 ' + (r0 * (n > 1 ? 0.62 : 0.72)).toFixed(1) + 'px Bricolage, system-ui, sans-serif';
        g.fillText(n > 1 ? n + ' ans' : A[0], cx, cy + r0 * 0.02);
        g.globalAlpha = 1;
      }
    }
  };
  const alea = (n) => {
    const x = sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - floor(x);
  };
  // une étoile toute faite par couleur : bien plus rapide que 1 800 dégradés
  const SPR = {};
  function spritesDe(T, sombre) {
    const cle = T.nom;
    if (SPR[cle]) return SPR[cle];
    const Q = {};
    Object.keys(T.G).forEach((k) => {
      const c = document.createElement('canvas'),
        N = 128;
      c.width = c.height = N;
      const g = c.getContext('2d'),
        d = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
      if (sombre) {
        d.addColorStop(0, '#ffffff');
        d.addColorStop(0.1, T.G[k]);
        d.addColorStop(0.22, T.G[k] + '66');
        d.addColorStop(0.5, T.G[k] + '18');
        d.addColorStop(1, T.G[k] + '00');
      } else {
        d.addColorStop(0, T.G[k]);
        d.addColorStop(0.8, T.G[k]);
        d.addColorStop(0.86, T.G[k] + '00');
        d.addColorStop(1, T.G[k] + '00');
      }
      g.fillStyle = d;
      g.fillRect(0, 0, N, N);
      Q[k] = c;
      const c2 = document.createElement('canvas'),
        M2 = 64;
      c2.width = c2.height = M2;
      const g2 = c2.getContext('2d'),
        d2 = g2.createRadialGradient(M2 / 2, M2 / 2, 0, M2 / 2, M2 / 2, M2 / 2);
      d2.addColorStop(0, T.G[k]);
      d2.addColorStop(0.45, T.G[k] + '55');
      d2.addColorStop(1, T.G[k] + '00');
      g2.fillStyle = d2;
      g2.fillRect(0, 0, M2, M2);
      Q['nuage' + k] = c2;
    });
    return (SPR[cle] = Q);
  }

  /* ---------- 4. la mise en page ---------- */
  const FORMATS = {
    portrait: {nom: 'Portrait', w: 1080, h: 1350},
    story: {nom: 'Story', w: 1080, h: 1920},
    carre: {nom: 'Carré', w: 1080, h: 1080},
    ecran: {nom: "Fond d'écran"}
  };
  // le fond d'écran a la taille exacte de l'appareil
  function taille(f) {
    if (f !== 'ecran') return FORMATS[f];
    const d = min(3, window.devicePixelRatio || 1),
      w = Math.round(screen.width * d),
      h = Math.round(screen.height * d),
      k = min(1, 2900 / max(w, h));
    return {w: Math.round(w * k), h: Math.round(h * k)};
  }
  const titreAuto = () => {
    const D = S.D,
      n = D.mois.length;
    if (S.per === 'tout') return n >= 34 ? 'Mes trois ans' : 'Mes ' + n + ' mois';
    return 'Mon année ' + S.per;
  };
  const choisis = () => S.D.faits.filter((f) => S.faits.has(f.id));
  function lignes(g, t, w) {
    const L = [];
    let c = '';
    String(t)
      .split(' ')
      .forEach((m) => {
        const s = c ? c + ' ' + m : m;
        if (c && g.measureText(s).width > w) {
          L.push(c);
          c = m;
        } else c = s;
      });
    if (c) L.push(c);
    return L;
  }
  // dessine toute l'affiche dans g, à la taille W × H. p : où en est le dessin (0 à 1). note : la liste des points à remplir
  function composer(g, W, H, p, note) {
    const T = TEINTES[S.teinte],
      D = S.D,
      dess = DESSINS[S.dessin],
      u = min(W, H) / 1080,
      m = 72 * u,
      ecran = S.format === 'ecran',
      large = W > H * 1.05,
      d = g.createLinearGradient(0, 0, 0, H);
    d.addColorStop(0, T.haut);
    d.addColorStop(1, T.bas);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = d;
    g.fillRect(0, 0, W, H);
    const fond = (y) => entre(T.haut, T.bas, max(0, min(1, y / H)));
    if (S.format === 'vignette') {
      dess.peindre(g, {x: W * 0.06, y: (H - W * 0.88) / 2, w: W * 0.88, h: W * 0.88}, T, D, p, note, fond);
      return;
    }
    if (ecran) {
      const c = large ? H * 0.78 : W * 0.9,
        z = {x: (W - c) / 2, y: large ? (H - c) / 2 : H * 0.6 - c / 2, w: c, h: c};
      if (S.dessin === 'toits') {
        z.x = W * 0.08;
        z.w = W * 0.84;
        z.y = H * 0.32;
        z.h = H * 0.52;
      }
      dess.peindre(g, z, T, D, p, note, fond);
      return;
    }
    const story = S.format === 'story',
      carre = S.format === 'carre',
      bordH = story ? 230 * u : m,
      bordB = story ? 250 * u : m * 0.86,
      F = choisis().slice(0, 3),
      q = max(0, min(1, (p - 0.55) / 0.3));
    // le bas : le titre, les faits, la clé de lecture. On le mesure d'abord, le dessin prend tout le reste
    const tt = S.titre || titreAuto(),
      lt = W - 2 * m;
    let st = (carre ? 74 : 96) * u;
    const police = (s) => '780 ' + s.toFixed(1) + 'px Bricolage, system-ui, sans-serif';
    g.font = police(st);
    let LT = lignes(g, tt, lt);
    while ((LT.length > 2 || LT.some((l) => g.measureText(l).width > lt)) && st > 40 * u) {
      st *= 0.92;
      g.font = police(st);
      LT = lignes(g, tt, lt);
    }
    const sf = (carre ? 38 : 46) * u,
      sp = (carre ? 23 : 25) * u,
      cw = (lt - (F.length - 1) * 30 * u) / (F.length || 1);
    g.font = '500 ' + sp.toFixed(1) + 'px Instrument, system-ui, sans-serif';
    const LF = F.map((f) => lignes(g, f.t, cw)),
      hf = F.length ? sf * 1.12 + max(...LF.map((l) => l.length)) * sp * 1.25 : 0;
    g.font = '500 ' + sp.toFixed(1) + 'px Instrument, system-ui, sans-serif';
    const LC = lignes(g, dess.cle, lt),
      hc = LC.length * sp * 1.36,
      ht = LT.length * st * 1.02,
      e1 = 26 * u,
      e2 = (F.length ? 30 : 0) * u,
      bloc = ht + e1 + hf + e2 + hc,
      haut = H - bordB - bloc;
    const zone = {x: m, y: bordH, w: W - 2 * m, h: haut - 44 * u - bordH};
    if (dess.rond) {
      const c = min(zone.w, zone.h);
      zone.x += (zone.w - c) / 2;
      zone.y += (zone.h - c) / 2;
      zone.w = zone.h = c;
    }
    dess.peindre(g, zone, T, D, p, note, fond);
    if (!q) return;
    g.globalAlpha = q;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    let y = haut + (1 - q) * 20 * u;
    g.fillStyle = T.encre;
    g.font = police(st);
    LT.forEach((l) => {
      y += st * 1.02;
      g.fillText(l, m, y - st * 0.16);
    });
    y += e1;
    F.forEach((f, i) => {
      const x = m + i * (cw + 30 * u);
      let s = sf;
      g.font = '720 ' + s.toFixed(1) + 'px Bricolage, system-ui, sans-serif';
      while (g.measureText(f.n).width > cw && s > 20 * u) {
        s *= 0.94;
        g.font = '720 ' + s.toFixed(1) + 'px Bricolage, system-ui, sans-serif';
      }
      g.fillStyle = T.trait[S.teinte === 'papier' ? 2 : 1];
      g.fillText(f.n, x, y + sf * 0.86);
      g.font = '500 ' + sp.toFixed(1) + 'px Instrument, system-ui, sans-serif';
      g.fillStyle = T.encre;
      LF[i].forEach((l, k) => g.fillText(l, x, y + sf * 1.12 + sp * (0.92 + k * 1.25)));
    });
    y += hf + e2;
    g.font = '500 ' + sp.toFixed(1) + 'px Instrument, system-ui, sans-serif';
    g.fillStyle = T.doux;
    LC.forEach((l, k) => g.fillText(l, m, y + sp * (0.95 + k * 1.36)));
    g.globalAlpha = 1;
  }

  /* ---------- 5. l'écran ---------- */
  const PER = () =>
    [['tout', 'Tout']].concat(
      [...new Set(NEO.M.months.map((m) => m.slice(0, 4)))]
        .reverse()
        .filter((a) => NEO.M.months.filter((m) => m.startsWith(a)).length > 5)
        .map((a) => [a, a])
    );
  const rang = (nom, L, val, act) =>
    '<div class="va-chips" role="group" aria-label="' +
    nom +
    '">' +
    L.map(
      ([k, t]) =>
        '<button type="button" data-act="' +
        act +
        '" data-k="' +
        k +
        '" aria-pressed="' +
        (k === val) +
        '" class="' +
        (k === val ? 'on' : '') +
        '">' +
        t +
        '</button>'
    ).join('') +
    '</div>';
  function ecran() {
    return (
      '<div class="af-g"><div class="af-cadre" id="af-cadre"><canvas id="af-toile" role="img" tabindex="0"></canvas><i id="af-point" hidden></i></div><p class="af-lu" id="af-lu" aria-live="polite">Touche le dessin : il te dit quel jour c\'est. L\'image, elle, ne le dira à personne.</p></div><div class="af-d">' +
      rang(
        'Dessin',
        Object.entries(DESSINS).map(([k, d]) => [k, d.nom]),
        S.dessin,
        'af-dessin'
      ) +
      '<div class="af-pal" role="group" aria-label="Couleurs">' +
      Object.entries(TEINTES)
        .map(
          ([k, t]) =>
            '<button type="button" data-act="af-teinte" data-k="' +
            k +
            '" aria-pressed="' +
            (k === S.teinte) +
            '" aria-label="' +
            t.nom +
            '" title="' +
            t.nom +
            '"><i style="background:linear-gradient(' +
            t.haut +
            ',' +
            t.bas +
            ')"><b style="background:' +
            t.trait[1] +
            '"></b><b style="background:' +
            t.trait[2] +
            '"></b></i></button>'
        )
        .join('') +
      '</div>' +
      rang(
        'Format',
        Object.entries(FORMATS).map(([k, f]) => [k, f.nom]),
        S.format,
        'af-format'
      ) +
      rang('Période', PER(), S.per, 'af-per') +
      '<div class="af-textes" id="af-textes"' +
      (S.format === 'ecran' ? ' hidden' : '') +
      '><label class="af-titre"><span>Ton titre</span><input id="af-titre" type="text" maxlength="60" autocomplete="off" enterkeyhint="done"></label><h3>Ce qu\'elle raconte <small>trois au plus</small></h3><div class="af-faits" id="af-faits"></div></div>' +
      '<p class="n-note va-pied">Aucun montant, aucune enseigne, aucun lieu. La taille d\'un trait est un rang : on ne peut pas retrouver une somme.</p></div><div class="va-bas"><button type="button" class="d-bt fort" id="af-go" data-act="af-go" disabled>Je prépare…</button></div>'
    );
  }
  const faitsHTML = () =>
    S.D.faits
      .map(
        (f) =>
          '<button type="button" data-act="af-fait" data-k="' +
          f.id +
          '" aria-pressed="' +
          S.faits.has(f.id) +
          '" class="' +
          (S.faits.has(f.id) ? 'on' : '') +
          '"><b>' +
          f.n +
          '</b> ' +
          f.t +
          '</button>'
      )
      .join('');
  function charger() {
    S.D = donnees(S.per);
    if (!S.faits) S.faits = new Set(['ops', 'pause', 'calme']);
    S.choix = -1;
  }
  function ouvrir(o) {
    o = o || {};
    ['dessin', 'teinte', 'format', 'per'].forEach((k) => {
      if (o[k]) S[k] = String(o[k]);
    });
    charger();
    NEO.feuille({
      id: 'affiche',
      titre: "L'affiche",
      large: 1,
      classe: 'n-va n-af',
      html: ecran(),
      apres: (c, retour) => {
        if (retour) c.innerHTML = ecran();
        brancher();
        montrer(!retour);
      },
      fermee: () => {
        S.tour++;
        S.ouvert = 0;
      }
    });
  }
  function brancher() {
    S.ouvert = 1;
    $('af-faits').innerHTML = faitsHTML();
    const ch = $('af-titre'),
      cv = $('af-toile');
    ch.value = S.titre || '';
    ch.placeholder = titreAuto();
    ch.oninput = () => {
      S.titre = ch.value.trim() || null;
      montrer(false);
    };
    ch.onkeydown = (ev) => {
      if (ev.key === 'Enter') ch.blur();
    };
    document.querySelectorAll('.n-af .va-chips .on').forEach((x) => NEO.centrer(x));
    const lire = (ev) => {
      const r = cv.getBoundingClientRect(),
        x = ((ev.clientX - r.left) * cv.width) / r.width,
        y = ((ev.clientY - r.top) * cv.height) / r.height;
      let m = 1e9,
        q = -1;
      S.points.forEach((p, i) => {
        const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d < m) {
          m = d;
          q = i;
        }
      });
      if (q >= 0 && sqrt(m) < cv.width * 0.09) designer(q);
    };
    cv.onpointerdown = (ev) => {
      S.tient = 1;
      lire(ev);
    };
    cv.onpointermove = (ev) => {
      if (ev.pointerType === 'mouse' || S.tient) lire(ev);
    };
    cv.onpointerup = cv.onpointercancel = () => {
      S.tient = 0;
    };
    cv.onkeydown = (ev) => {
      const n = S.points.length,
        d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 30, PageDown: -30}[ev.key];
      let q = S.choix;
      if (d) q = q < 0 ? n - 1 : max(0, min(n - 1, q + d));
      else if (ev.key === 'Home') q = 0;
      else if (ev.key === 'End') q = n - 1;
      else return;
      ev.preventDefault();
      ev.stopPropagation();
      designer(q);
    };
  }
  // le jour (ou l'opération) sous le doigt : dit ici, jamais écrit sur l'image
  function designer(q) {
    const p = S.points[q],
      cv = $('af-toile'),
      pt = $('af-point'),
      b = B();
    if (!p || !cv) return;
    S.choix = q;
    pt.hidden = false;
    pt.style.left = cv.offsetLeft + (p.x / cv.width) * cv.offsetWidth + 'px';
    pt.style.top = cv.offsetTop + (p.y / cv.height) * cv.offsetHeight + 'px';
    const j = p.o ? {d: p.o.x.date} : S.D.J[p.j],
      quand = b.fjj(j.d) + ' ' + j.d.slice(0, 4);
    $('af-lu').innerHTML = p.o
      ? '<b>' +
        NEO.texte(p.o.x.nom) +
        '</b>, ' +
        NEO.prix(p.o.v) +
        (p.o.entre ? ' reçus' : '') +
        ', ' +
        quand +
        '. <button type="button" class="n-lien" data-act="jour" data-j="' +
        j.d +
        '">Ce jour</button>'
      : '<b>' +
        quand.replace(/^./, (c) => c.toUpperCase()) +
        '</b> : ' +
        (j.n
          ? NEO.prix(j.v) +
            ' en ' +
            b.plural(j.n, 'paiement') +
            '. <button type="button" class="n-lien" data-act="jour" data-j="' +
            j.d +
            '">Ce jour</button>'
          : j.plein
            ? 'un projet ou une dette, à part de cette affiche. <button type="button" class="n-lien" data-act="jour" data-j="' +
              j.d +
              '">Ce jour</button>'
            : 'rien payé.');
  }
  // montre l'affiche dans la page (en la dessinant sous ses yeux la première fois), puis prépare la vraie image
  function montrer(anime) {
    const cv = $('af-toile'),
      cadre = $('af-cadre');
    if (!cv) return;
    const t = taille(S.format),
      n = ++S.tour,
      W0 = cadre.clientWidth || 340,
      Hmax = window.innerWidth >= 900 ? window.innerHeight - 300 : min(window.innerHeight * 0.56, 560),
      k = min(W0 / t.w, Hmax / t.h),
      d = min(2.5, window.devicePixelRatio || 1),
      w = Math.round(t.w * k),
      h = Math.round(t.h * k);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
    $('af-point').hidden = true;
    S.choix = -1;
    cv.setAttribute('aria-label', DESSINS[S.dessin].nom + '. ' + DESSINS[S.dessin].cle);
    const g = cv.getContext('2d');
    S.points = [];
    const fin = () => {
      S.points = [];
      composer(g, cv.width, cv.height, 1, S.points);
      preparer(n);
    };
    if (!anime || NEO.reduit || window.SANSFILM) {
      fin();
      return;
    }
    const t0 = performance.now(),
      D = 1900,
      pas = (z) => {
        if (n !== S.tour || !$('af-toile')) return;
        const q = min(1, (z - t0) / D),
          e = 1 - Math.pow(1 - q, 2.2);
        if (q >= 1) {
          fin();
          return;
        }
        composer(g, cv.width, cv.height, max(0.001, e));
        NEO.raf(pas);
      };
    const bt = $('af-go');
    bt.disabled = true;
    bt.textContent = 'Je dessine…';
    NEO.raf(pas);
  }
  function preparer(n) {
    const bt = $('af-go');
    if (!bt) return;
    S.pret = null;
    bt.disabled = true;
    bt.textContent = 'Je prépare…';
    setTimeout(() => {
      if (n !== S.tour) return;
      const t = taille(S.format),
        c = document.createElement('canvas');
      c.width = t.w;
      c.height = t.h;
      composer(c.getContext('2d'), t.w, t.h, 1);
      S.image = c;
      c.toBlob(async (bl) => {
        if (!bl || n !== S.tour) return;
        const u = new Uint8Array(await bl.arrayBuffer());
        if (n !== S.tour || !$('af-go')) return;
        S.pret = {nom: 'affiche-' + (S.per === 'tout' ? 'trois-ans' : S.per) + '-' + S.dessin + '.png', type: 'image/png', u};
        const z = $('af-go');
        z.disabled = false;
        z.textContent = (NEO.partageable([S.pret]) ? 'Envoyer ou enregistrer' : 'Télécharger') + ', ' + NEO.poidsFichier(u.length);
      }, 'image/png');
    }, 260);
  }
  async function partir() {
    if (!S.pret) return;
    const r = await NEO.emporter([S.pret], S.titre || titreAuto());
    S.dernier = r;
    if (r === 'partage') B().toast("C'est parti.");
    else if (r === 'telecharge') B().toast("L'affiche est dans tes téléchargements.");
  }
  function cocher(sel, k) {
    document.querySelectorAll('.n-af [data-act="' + sel + '"]').forEach((x) => {
      const on = x.dataset.k === k;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', on);
      if (on && sel !== 'af-teinte') NEO.centrer(x);
    });
  }
  Object.assign(NEO.ACTES, {
    affiche: (b) => {
      const d = (b && b.dataset) || {};
      ouvrir({dessin: d.d, per: d.p, format: d.f});
    },
    'af-go': partir,
    'af-dessin': (b) => {
      S.dessin = b.dataset.k;
      cocher('af-dessin', S.dessin);
      montrer(true);
    },
    'af-teinte': (b) => {
      S.teinte = b.dataset.k;
      cocher('af-teinte', S.teinte);
      montrer(false);
    },
    'af-format': (b) => {
      S.format = b.dataset.k;
      cocher('af-format', S.format);
      $('af-textes').hidden = S.format === 'ecran';
      montrer(false);
    },
    'af-per': (b) => {
      S.per = b.dataset.k;
      cocher('af-per', S.per);
      charger();
      $('af-faits').innerHTML = faitsHTML();
      $('af-titre').placeholder = titreAuto();
      montrer(true);
    },
    'af-fait': (b) => {
      const k = b.dataset.k;
      if (S.faits.has(k)) S.faits.delete(k);
      else {
        const L = S.D.faits.filter((f) => S.faits.has(f.id));
        if (L.length >= 3) S.faits.delete(L[0].id);
        S.faits.add(k);
      }
      $('af-faits').innerHTML = faitsHTML();
      montrer(false);
    }
  });
  NEO.affiche = {ouvrir, etat: S, donnees, composer, DESSINS, TEINTES, FORMATS, taille, designer};
  if (NEO.touches)
    NEO.touches.push({
      k: 'i',
      n: "L'affiche",
      court: 'Affiche',
      d: 'Une image de ta vie à montrer, sans un seul montant.',
      f: () => ouvrir({}),
      g: 'faire'
    });
})();
