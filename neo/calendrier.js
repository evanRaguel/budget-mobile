'use strict';
/* Trois ans sur une page : un carreau par jour, une bande par année, une ligne par semaine.
   Les carreaux lisent la sélection d'Explorer : toucher un poste ailleurs repeint le calendrier, toucher un jour ici filtre tout le reste.
   Trois lectures : l'argent (dépensé ou reçu), le solde du soir, le nombre de fois. Les montants restent en HTML pour que le mode discret les floute. */
(function () {
  const NEO = window.NEO,
    F = NEO.filtre,
    H = window.TEMPS,
    B = () => window.BUDGET;
  const $ = (id) => document.getElementById(id),
    esc = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    bor = (v, a, b) => Math.max(a, Math.min(b, v));
  const BLEUS = ['#3e3871', '#645aae', '#9286c6', '#86caff', '#e9f6ff'],
    ORS = ['#55441c', '#86702f', '#bd993e', '#ffd36a', '#fff3d4'];
  const SOLDES = ['#ff8d78', '#a4574c', '#504890', '#9286c6', '#b5ddff'],
    PALIERS = [-200, 0, 100, 500];
  const d2 = (x) => String(x).padStart(2, '0');
  const RIEN = 'rgba(202,196,231,.10)',
    AVENIR = 'rgba(202,196,231,.035)',
    NOMBRES = [
      'Zéro',
      'Un an',
      'Deux ans',
      'Trois ans',
      'Quatre ans',
      'Cinq ans',
      'Six ans',
      'Sept ans',
      'Huit ans',
      'Neuf ans',
      'Dix ans'
    ];
  const G = {
    mode: 'v',
    J: [],
    j0: 0,
    j1: 0,
    ans: [],
    s: 12,
    W: 0,
    H: 0,
    gauche: 40,
    vide: 14,
    haut: 26,
    niv: null,
    avant: null,
    onde: null,
    vu: -1,
    raf: 0,
    debut: null,
    fin: null
  };
  let zone, cv, ctx, bulle;

  /* ---------- les jours ---------- */
  const lundi = (an) => {
    const j = H.num(an + '-01-01');
    return j - ((j + 3) % 7);
  }; // le lundi de la semaine du 1er janvier
  function lire() {
    const M = NEO.M,
      X = NEO.base(M),
      J = [];
    let j0 = Infinity;
    X.L.forEach((x) => {
      if (x.j < j0) j0 = x.j;
    });
    const j1 = H.num(M.connuLe); // au-delà, un carreau vide voudrait dire « rien vu », pas « rien dépensé »
    for (let j = j0; j <= j1; j++) J.push({j, L: null, v: 0, n: 0, solde: NEO.T.A[j - NEO.T.d0]});
    F.liste('per').forEach((x) => {
      const d = J[x.j - j0];
      if (d) (d.L = d.L || []).push(x);
    });
    // rien de choisi : un jour « où tu dépenses » est un jour où l'argent est sorti, projet et dette rendue compris, comme partout ailleurs
    const E = F.etat(),
      tout = !F.recu() && !E.ents.length && !E.mots.length;
    J.forEach((d) => {
      if (d.L) {
        d.v = F.val('per', d.L);
        d.n = F.nb('per', d.L);
        d.plein = d.n > 0 || (tout && d.L.some((x) => B().estSortie(x.v, x.cat)));
      }
    });
    G.J = J;
    G.j0 = j0;
    G.j1 = j1;
    // une année qui commence par deux semaines à peine se range au-dessus de la suivante
    const a0 = +H.iso(j0).slice(0, 4),
      a1 = +H.iso(j1).slice(0, 4),
      petite = H.num(a0 + 1 + '-01-01') - j0 <= 31 && a1 > a0;
    G.ans = [];
    for (let a = petite ? a0 + 1 : a0; a <= a1; a++)
      G.ans.push({an: a, lun: lundi(a), de: a === a0 + 1 && petite ? j0 : H.num(a + '-01-01'), a: H.num(a + '-12-31')});
  }
  // des paliers ronds, un cinquième des jours dans chacun
  function paliers() {
    if (G.mode === 'solde') return PALIERS;
    const V = G.J.map((d) => (G.mode === 'n' ? d.n : d.v))
      .filter((v) => v > 0.004)
      .sort((a, b) => a - b);
    if (!V.length) return [];
    if (G.mode === 'n') return [2, 3, 4, 6].filter((x) => x <= V[V.length - 1]);
    const rond = (v) => {
      const u = Math.pow(10, Math.floor(Math.log10(v)) - 1),
        k = v / u;
      return Math.round(k < 20 ? k : k < 50 ? Math.round(k / 2) * 2 : Math.round(k / 5) * 5) * u;
    };
    return [0.2, 0.4, 0.6, 0.8]
      .map((q) => rond(V[Math.min(V.length - 1, Math.floor(q * V.length))]))
      .filter((x, k, L) => x > V[0] && (!k || x > L[k - 1]));
  }
  function niveaux() {
    // -1 = rien ce jour-là, sinon 0 à 4
    const Q = (G.Q = paliers()),
      dec = G.mode === 'solde' ? 0 : 4 - Q.length;
    return G.J.map((d) => {
      const v = G.mode === 'solde' ? d.solde : G.mode === 'n' ? d.n : d.v;
      if (G.mode !== 'solde' && v <= 0.004) return -1;
      let k = 0;
      while (k < Q.length && v >= Q[k] - 0.004) k++;
      return k + dec;
    });
  }
  const teintes = () => (G.mode === 'solde' ? SOLDES : F.recu() ? ORS : BLEUS);

  /* ---------- la place de chaque jour ---------- */
  function mesurer() {
    const L = zone.clientWidth,
      n = G.ans.length,
      d = Math.min(3, window.devicePixelRatio || 1);
    G.vide = L > 400 ? 20 : 13;
    G.s = bor(Math.floor(((L - G.gauche - G.vide * (n - 1)) / (7 * n)) * 4) / 4, 11.5, 15.5);
    G.ligne0 = G.ans[0].de < G.ans[0].lun ? Math.floor((G.ans[0].de - G.ans[0].lun) / 7) : 0;
    G.W = Math.max(L, G.gauche + n * 7 * G.s + (n - 1) * G.vide);
    G.H = G.haut + (53 - G.ligne0) * G.s + 4;
    const marge = Math.max(0, (L - (G.gauche + n * 7 * G.s + (n - 1) * G.vide)) / 2);
    G.x0 = G.gauche + marge;
    cv.style.width = G.W + 'px';
    cv.style.height = G.H + 'px';
    cv.width = Math.round(G.W * d);
    cv.height = Math.round(G.H * d);
    G.d = d;
  }
  const bande = (j) => {
    for (let k = 0; k < G.ans.length; k++) if (j >= G.ans[k].de && j <= G.ans[k].a) return k;
    return -1;
  };
  function place(j) {
    const k = bande(j);
    if (k < 0) return null;
    const r = j - G.ans[k].lun,
      l = Math.floor(r / 7);
    return [G.x0 + k * (7 * G.s + G.vide) + (r - l * 7) * G.s, G.haut + (l - G.ligne0) * G.s];
  }
  function jourA(x, y) {
    // le jour sous le doigt
    const p = 7 * G.s + G.vide,
      k = Math.floor((x - G.x0 + G.vide / 2) / p);
    if (k < 0 || k >= G.ans.length) return -1;
    const c = bor(Math.floor((x - G.x0 - k * p) / G.s), 0, 6),
      l = Math.floor((y - G.haut) / G.s) + G.ligne0,
      j = G.ans[k].lun + l * 7 + c;
    return j >= Math.max(G.j0, G.ans[k].de) && j <= Math.min(G.j1, G.ans[k].a) ? j : -1;
  }

  /* ---------- dessiner ---------- */
  function carreaux(c, niv) {
    const s = G.s,
      t = s - (s > 13 ? 2 : 1.5),
      r = 2.5,
      C = teintes(),
      L = [[], [], [], [], [], []],
      pose = (x, y) => {
        c.moveTo(x + r, y);
        c.lineTo(x + t - r, y);
        c.quadraticCurveTo(x + t, y, x + t, y + r);
        c.lineTo(x + t, y + t - r);
        c.quadraticCurveTo(x + t, y + t, x + t - r, y + t);
        c.lineTo(x + r, y + t);
        c.quadraticCurveTo(x, y + t, x, y + t - r);
        c.lineTo(x, y + r);
        c.quadraticCurveTo(x, y, x + r, y);
      };
    G.J.forEach((d, i) => {
      L[niv[i] + 1].push(d.j);
    });
    L.forEach((J, k) => {
      if (!J.length) return;
      c.fillStyle = k ? C[k - 1] : RIEN;
      c.beginPath();
      J.forEach((j) => {
        const p = place(j);
        if (p) pose(p[0], p[1]);
      });
      c.fill();
    });
    c.fillStyle = AVENIR;
    c.beginPath();
    for (let j = G.j1 + 1; j <= G.ans[G.ans.length - 1].a; j++) {
      const p = place(j);
      if (p) pose(p[0], p[1]);
    }
    c.fill();
  }
  function calque(niv) {
    const o = document.createElement('canvas');
    o.width = cv.width;
    o.height = cv.height;
    const c = o.getContext('2d');
    c.scale(G.d, G.d);
    carreaux(c, niv);
    return o;
  }
  function reperes(c) {
    // années, mois, limites de mois, payes, sélection
    const s = G.s,
      pol = getComputedStyle(document.body).fontFamily || 'sans-serif',
      e = B(),
      P0 = F.etat().per[0],
      bout = (j) => {
        const p = place(j);
        return p;
      };
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    c.font = '700 15px Instrument,' + pol;
    c.fillStyle = '#f9f9fc';
    G.ans.forEach((a, k) => {
      const p = place(Math.max(a.de, G.j0));
      c.fillText(a.an, G.x0 + k * (7 * s + G.vide), p[1] - 8);
    });
    c.strokeStyle = 'rgba(237,234,249,.42)';
    c.lineWidth = 1;
    c.beginPath();
    G.ans.forEach((a) => {
      for (let m = 1; m < 12 + (a.de < H.num(a.an + '-01-01') ? 1 : 0); m++) {
        const j = m === 12 ? H.num(a.an + '-01-01') : H.num(a.an + '-' + d2(m + 1) + '-01');
        const p = bout(j),
          x0 = p[0] - ((j - a.lun) % 7) * s;
        const u = 0.75;
        if (p[0] > x0 + 1) {
          c.moveTo(x0, p[1] + s - u);
          c.lineTo(p[0] - u, p[1] + s - u);
          c.lineTo(p[0] - u, p[1] - u);
        } else c.moveTo(p[0], p[1] - u);
        c.lineTo(x0 + 7 * s - 1.5, p[1] - u);
      }
    });
    c.stroke();
    c.font = '600 14px Instrument,' + pol;
    c.fillStyle = '#c3bed6';
    c.textAlign = 'right';
    const a = G.ans[Math.min(1, G.ans.length - 1)];
    e.MOIS.forEach((nom, m) => {
      const p = place(H.num(a.an + '-' + d2(m + 1) + '-15'));
      if (p) c.fillText(nom.replace('.', '').slice(0, 4), G.x0 - 7, p[1] + s * 0.5 + 5);
    });
    if (G.ligne0 < 0) c.fillText(e.MOIS[11].replace('.', ''), G.x0 - 7, G.haut + s * 1.4);
    c.fillStyle = '#ffd36a';
    c.strokeStyle = '#0b0a1c';
    c.lineWidth = 1.25;
    NEO.base(NEO.M).L.forEach((x) => {
      if (x.k !== 'revenu' || !/^(Revenus|Salaire)$/.test(x.cat)) return;
      const p = place(x.j);
      if (!p) return;
      c.beginPath();
      c.arc(p[0] + s - 3.6, p[1] + 2.4, s > 13 ? 3 : 2.6, 0, 7);
      c.fill();
      c.stroke();
    });
    const RV = NEO.jalons ? NEO.jalons.liste() : [];
    RV.forEach((r) => {
      const p = place(H.num(r.d));
      if (!p) return;
      const x = p[0] + 1.5,
        y = p[1] + s - 3; // tes repères de vie : un fanion planté dans le carreau
      c.lineCap = 'round';
      c.strokeStyle = '#0b0a1c';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y - 20);
      c.stroke();
      c.strokeStyle = '#fff';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y - 20);
      c.stroke();
      c.fillStyle = '#46f0d2';
      c.strokeStyle = '#0b0a1c';
      c.lineWidth = 1.25;
      c.beginPath();
      c.moveTo(x, y - 21);
      c.lineTo(x + 13, y - 17);
      c.lineTo(x, y - 12);
      c.closePath();
      c.stroke();
      c.fill();
    });
    if (P0) {
      const ja = Math.max(G.j0, H.num(P0.a)),
        jb = Math.min(G.j1, H.num(P0.b));
      c.fillStyle = 'rgba(14,12,33,.70)';
      if (jb >= ja && !(ja <= G.j0 && jb >= G.j1)) {
        G.J.forEach((d) => {
          if (d.j >= ja && d.j <= jb) return;
          const p = place(d.j);
          if (p) c.fillRect(p[0] - 0.5, p[1] - 0.5, s, s);
        });
        if (jb - ja < 7) {
          c.strokeStyle = '#46f0d2';
          c.lineWidth = 2.5;
          for (let j = ja; j <= jb; j++) {
            const p = place(j);
            if (p) c.strokeRect(p[0] - 1, p[1] - 1, s + 0.5, s + 0.5);
          }
        }
      }
    }
    if (G.debut != null && G.fin != null) {
      c.strokeStyle = '#fff';
      c.lineWidth = 2;
      for (let j = Math.min(G.debut, G.fin); j <= Math.max(G.debut, G.fin); j++) {
        const p = place(j);
        if (p) c.strokeRect(p[0] - 0.5, p[1] - 0.5, s - 0.5, s - 0.5);
      }
    } else if (G.vu >= 0) {
      const p = place(G.vu);
      if (p) {
        c.strokeStyle = '#fff';
        c.lineWidth = 2;
        c.strokeRect(p[0] - 1, p[1] - 1, s + 0.5, s + 0.5);
      }
    }
  }
  function image(t) {
    G.raf = 0;
    if (!cv || !cv.isConnected) return;
    const o = G.onde,
      k = o ? bor((t - o.t0) / 620, 0, 1) : 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (o && k < 1) {
      // la nouvelle image s'ouvre en onde depuis le point touché
      const R = o.R * (1 - Math.pow(1 - k, 2.2)) * G.d,
        x = o.x * G.d,
        y = o.y * G.d;
      ctx.drawImage(G.avant, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, R, 0, 7);
      ctx.clip();
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(G.niv, 0, 0);
      ctx.restore();
      ctx.strokeStyle = 'rgba(237,234,249,' + (0.55 * (1 - k)).toFixed(3) + ')';
      ctx.lineWidth = 2.5 * G.d;
      ctx.beginPath();
      ctx.arc(x, y, R, 0, 7);
      ctx.stroke();
    } else {
      G.onde = null;
      ctx.drawImage(G.niv, 0, 0);
    }
    ctx.setTransform(G.d, 0, 0, G.d, 0, 0);
    reperes(ctx);
    if (G.onde) G.raf = requestAnimationFrame(image);
  }
  const redessiner = () => {
    if (!G.raf) G.raf = requestAnimationFrame(image);
  };

  /* ---------- lire un jour ---------- */
  function montrer(j, tenir) {
    G.vu = j;
    if (j < 0) {
      bulle.hidden = true;
      redessiner();
      return;
    }
    const d = G.J[j - G.j0],
      p = place(j),
      iso = H.iso(j),
      b = B(),
      L = d.L || [];
    const paie = L.some((x) => x.k === 'revenu'),
      recu = F.recu();
    bulle.innerHTML =
      '<b>' +
      esc(b.fjj(iso)) +
      ' ' +
      iso.slice(0, 4) +
      '</b><span>' +
      (d.n || Math.abs(d.v) > 0.004
        ? P(d.v) + ', ' + b.plural(d.n, 'fois', 'fois')
        : recu
          ? 'rien reçu'
          : F.actif() && L.length === 0
            ? 'rien ce jour-là'
            : paie
              ? 'aucune dépense'
              : 'aucune dépense') +
      '</span><small>le soir, ton compte : ' +
      P(d.solde, {rond: 1}) +
      '</small>' +
      (tenir && L.length
        ? '<button type="button" class="k-voir" data-act="k-jour" data-j="' +
          iso +
          '">Voir ' +
          (L.length > 1 ? 'les ' + L.length + ' opérations' : "l'opération") +
          '</button>'
        : '');
    bulle.hidden = false;
    bulle.classList.toggle('tenu', !!tenir);
    const l = bulle.offsetWidth,
      h = bulle.offsetHeight,
      sc = $('k-def').scrollLeft,
      x = p[0] - sc;
    bulle.style.left = bor(x + G.s / 2 - l / 2, 0, zone.clientWidth - l) + 'px';
    bulle.style.top = (p[1] - h - 9 < -30 ? p[1] + G.s + 9 : p[1] - h - 9) + 'px';
    redessiner();
  }
  function brancher() {
    const pos = (ev) => {
      const r = cv.getBoundingClientRect();
      return jourA(ev.clientX - r.left, ev.clientY - r.top);
    };
    cv.addEventListener('pointermove', (ev) => {
      if (ev.pointerType !== 'mouse') return;
      const j = pos(ev);
      if (G.debut != null) {
        if (j >= 0 && j !== G.fin) {
          G.fin = j;
          bulle.hidden = true;
          redessiner();
        }
        return;
      }
      cv.style.cursor = j >= 0 ? 'pointer' : 'default';
      if (j !== G.vu) montrer(j);
    });
    cv.addEventListener('pointerleave', () => {
      if (G.debut == null && !bulle.classList.contains('tenu')) montrer(-1);
    });
    cv.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType !== 'mouse' || ev.button) return;
      const j = pos(ev);
      if (j >= 0) {
        G.debut = j;
        G.fin = j;
      }
    });
    addEventListener('pointerup', (ev) => {
      if (G.debut == null) return;
      const a = G.debut,
        z = G.fin;
      G.debut = G.fin = null;
      if (a !== z) {
        G.saute = true;
        setTimeout(() => {
          G.saute = false;
        }, 60);
        origine(z);
        F.poser('per', F.periode(H.iso(Math.min(a, z)), H.iso(Math.max(a, z))));
      }
      redessiner();
    });
    cv.addEventListener('click', (ev) => {
      if (G.saute) return;
      const r = cv.getBoundingClientRect(),
        x = ev.clientX - r.left,
        y = ev.clientY - r.top,
        j = jourA(x, y);
      if (j >= 0) {
        choisir(j);
        return;
      }
      if (y < G.haut + (G.ligne0 < 0 ? 2 * G.s : 0)) {
        const k = Math.floor((x - G.x0 + G.vide / 2) / (7 * G.s + G.vide));
        if (G.ans[k]) annee(G.ans[k].an);
        return;
      }
      montrer(-1);
    });
    cv.addEventListener('keydown', (ev) => {
      const d = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -30, PageDown: 30}[ev.key];
      if (d) {
        ev.preventDefault();
        ev.stopPropagation();
        const j = bor((G.vu < 0 ? G.j1 : G.vu) + (G.vu < 0 ? 0 : d), G.j0, G.j1);
        montrer(j);
        dire(j);
      } else if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        if (G.vu >= 0) choisir(G.vu);
      }
    });
    $('k-def').addEventListener(
      'scroll',
      () => {
        bulle.hidden = true;
      },
      {passive: true}
    );
  }
  const origine = (j) => {
    const p = place(j);
    if (p) G.touche = [p[0], p[1]];
  };
  function choisir(j) {
    origine(j);
    const iso = H.iso(j),
      S = F.etat().per[0],
      deja = S && S.a === iso && S.b === iso;
    F.basculer('per', F.periode(iso, iso));
    if (deja) montrer(-1);
    else montrer(j, true);
    dire(j);
  }
  function annee(a) {
    origine(H.num(a + '-06-15'));
    F.basculer('per', window.CERVEAU.aPer(String(a)));
    montrer(-1);
  }
  const dire = (j) => {
    const o = $('k-dit');
    if (o) o.textContent = bulle.hidden ? B().fjj(H.iso(j)) : bulle.innerText.replace(/\n+/g, ', ');
  };

  /* ---------- ce que le calendrier raconte ---------- */
  function rythme() {
    // sur combien de jours ça arrive, dans la période choisie ; aujourd'hui n'est pas fini, il ne compte que si c'est déjà arrivé
    const p = F.etat().per[0],
      de = p ? Math.max(G.j0, H.num(p.a)) : G.j0,
      a0 = p ? Math.min(G.j1, H.num(p.b)) : G.j1,
      a = a0 === H.num(NEO.M.today) && !(G.J[a0 - G.j0] || {}).plein ? a0 - 1 : a0,
      N = a - de + 1;
    if (N < 8) return null;
    let avec = 0;
    for (let j = de; j <= a; j++) if (G.J[j - G.j0].plein) avec++;
    const pc = Math.round((avec / N) * 100);
    return {de, a, N, avec, dit: pc < 1 && avec ? 'moins de 1 %' : pc + ' %'};
  }
  function faits() {
    const b = B(),
      S = F.etat(),
      R = rythme(),
      L = [];
    if (!R) return '';
    const {de, a, N} = R;
    let pause = null,
      serie = null,
      c0 = 0,
      c1 = 0,
      gros = null;
    const recu = F.recu(),
      nomme = S.ents.length || S.mots.length,
      su = nomme ? window.CERVEAU.sujet(S, recu) : '',
      prendre = (o, n, j) => (!o || n > o.n ? {n, a: j - n + 1, b: j} : o);
    for (let j = de; j <= a; j++) {
      const d = G.J[j - G.j0];
      if (d.plein) {
        c1++;
        c0 = 0;
        serie = prendre(serie, c1, j);
      } else {
        c0++;
        c1 = 0;
        pause = prendre(pause, c0, j);
      }
      if (d.v > 0 && (!gros || d.v > gros.v)) gros = d;
    }
    const du = (o) => F.periode(H.iso(o.a), H.iso(o.b)).nom,
      data = (o) => ' data-a="' + H.iso(o.a) + '" data-b="' + H.iso(o.b) + '"';
    if (gros)
      L.push(
        NEO.ligne(recu ? 'Ton plus beau jour' : 'Ton jour le plus cher', P(gros.v, {rond: gros.v >= 100}), {
          sous: esc(b.fjj(H.iso(gros.j)) + ' ' + H.iso(gros.j).slice(0, 4)),
          act: 'k-aller',
          data: data({a: gros.j, b: gros.j})
        })
      );
    if (pause && pause.n > 1)
      L.push(
        NEO.ligne(recu ? 'Ta plus longue attente' : 'Ta plus longue pause' + (nomme ? '' : ' sans dépenser'), b.plural(pause.n, 'jour'), {
          sous: esc(du(pause)),
          act: 'k-aller',
          data: data(pause)
        })
      );
    if (serie && serie.n > 2)
      L.push(
        NEO.ligne('Ta plus longue série', b.plural(serie.n, 'jour') + ' de suite', {
          sous: esc(du(serie)),
          act: 'k-aller',
          data: data(serie)
        })
      );
    L.push(
      NEO.ligne(recu ? "Jours avec de l'argent reçu" : nomme ? 'Jours où ça arrive' : 'Jours où tu dépenses', R.dit, {
        sous: b.plural(R.avec, 'jour') + ' sur ' + N.toLocaleString('fr-FR') + (su ? ', ' + esc(su) : '')
      })
    );
    return L.join('');
  }
  function pied() {
    // sous chaque bande : le total de l'année et sa moyenne par jour, comparable même quand l'année n'est pas finie
    const b = B(),
      P0 = F.etat().per[0],
      T = {};
    F.liste('per').forEach((x) => {
      (T[x.an] = T[x.an] || []).push(x);
    });
    const ans = [];
    for (let a = +H.iso(G.j0).slice(0, 4); a <= +H.iso(G.j1).slice(0, 4); a++) ans.push(a);
    const montre = ans.filter((a) => a >= G.ans[0].an),
      J = (a) => Math.min(G.j1, H.num(a + '-12-31')) - Math.max(G.j0, H.num(a + '-01-01')) + 1;
    const V = montre.map((a) => {
      const L = T[a] || [];
      return {a, v: L.length ? F.val('per', L) : 0, n: L.length ? F.nb('per', L) : 0, j: J(a)};
    });
    const autre = ans.filter((a) => a < G.ans[0].an && T[a]),
      reste = autre.length ? F.val('per', [].concat(...autre.map((a) => T[a]))) : 0;
    $('k-reste').innerHTML =
      reste > 0.004 && G.mode !== 'n' ? 'Et ' + P(reste, {rond: 1}) + ' dans les premiers jours, en décembre ' + autre[0] + '.' : '';
    return V.map((x) => {
      const on = P0 && P0.a === x.a + '-01-01' && P0.b === x.a + '-12-31';
      return (
        '<button type="button" class="k-an' +
        (on ? ' on' : '') +
        '" data-act="k-an" data-a="' +
        x.a +
        '" aria-pressed="' +
        !!on +
        '"><b>' +
        x.a +
        '</b><strong>' +
        (G.mode === 'n' ? x.n.toLocaleString('fr-FR') + ' fois' : P(x.v, {rond: 1})) +
        '</strong><small>' +
        (G.mode === 'n' ? b.dec((x.n / x.j) * 7) + '/semaine' : P(x.v / x.j, {rond: 1}) + '/jour') +
        '</small></button>'
      );
    }).join('');
  }
  function legende() {
    const Q = G.Q,
      C = teintes(),
      dec = G.mode === 'solde' ? 0 : 4 - Q.length,
      T = C.slice(dec),
      nom = (v) => (G.mode === 'n' ? String(v) : B().eur0(v));
    if (!Q.length && G.mode !== 'solde') return '';
    return (
      '<div class="k-ech' +
      (G.mode === 'n' ? '' : ' n-m') +
      '" aria-hidden="true">' +
      (G.mode === 'solde' ? '' : '<i class="rien"></i>') +
      T.map((c, k) => '<i style="background:' + c + '">' + (k < Q.length ? '<u>' + nom(Q[k]) + '</u>' : '') + '</i>').join('') +
      '</div><p class="k-cle"><span class="k-or"></span>jour de paye' +
      (NEO.jalons && NEO.jalons.liste().length ? '<span class="k-fan"></span>repère de vie' : '') +
      '</p>'
    );
  }

  /* ---------- le module ---------- */
  NEO.module('explorer', {
    id: 'calendrier',
    ordre: 20,
    haut: 980,
    cadran: {
      nom: 'Jour par jour',
      signe:
        '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.500 3v4M15.500 3v4M8.500 14h.01M12 14h.01M15.500 14h.01"/>',
      lire() {
        lire();
        const r = rythme();
        return r
          ? [r.dit, F.recu() ? 'des jours ont une rentrée' : F.actif() ? 'des jours sont concernés' : 'des jours ont une dépense']
          : null;
      }
    },
    rendre: (el) => {
      if (!el._pret) {
        el._pret = true;
        el.innerHTML = NEO.bloc(
          '<span id="k-titre"></span>',
          '<span id="k-note"></span>',
          '<div class="f-seg" id="k-seg" role="group" aria-label="Ce que montrent les carreaux">' +
            [
              ['v', 'Argent'],
              ['n', 'Fois'],
              ['solde', 'Solde']
            ]
              .map((x) => '<button type="button" data-act="k-mode" data-m="' + x[0] + '">' + x[1] + '</button>')
              .join('') +
            '</div><div class="k-leg" id="k-leg"></div><div class="k-zone" id="k-zone"><div class="k-def" id="k-def"><canvas id="k-toile" tabindex="0" role="application" aria-label="Calendrier de tes jours. Flèches pour changer de jour, Entrée pour le choisir."></canvas></div><div class="k-bulle" id="k-bulle" hidden></div></div><div class="k-ans" id="k-ans"></div><p class="n-note" id="k-reste"></p><div class="n-liste" id="k-faits"></div><output class="n-cache" id="k-dit" aria-live="polite"></output>'
        );
        zone = $('k-zone');
        cv = $('k-toile');
        ctx = cv.getContext('2d');
        bulle = $('k-bulle');
        G.L = 0;
        brancher();
      }
      maj();
    }
  });
  function maj() {
    if (!zone || !zone.isConnected) return;
    lire();
    const ans = Math.max(1, Math.round((G.j1 - G.j0) / 365.25)),
      taille = zone.clientWidth + '|' + G.ans.length + '|' + G.ligne0,
      neuf = taille !== G.taille;
    if (neuf) {
      mesurer();
      G.taille = zone.clientWidth + '|' + G.ans.length + '|' + G.ligne0;
      $('k-def').scrollLeft = G.W;
    }
    const niv = niveaux(),
      t = teintes()[4] + niv.join('');
    if (neuf || t !== G.cle) {
      const av = G.niv;
      G.niv = calque(niv);
      G.cle = t;
      if (av && !neuf && !NEO.reduit && !document.hidden) {
        const p = G.touche || [G.W / 2, 0],
          x = p[0],
          y = p[1];
        G.avant = av;
        G.onde = {
          x,
          y,
          t0: performance.now(),
          R: Math.max(Math.hypot(x, y), Math.hypot(G.W - x, y), Math.hypot(x, G.H - y), Math.hypot(G.W - x, G.H - y))
        };
      }
    }
    G.touche = null;
    redessiner();
    const S = F.etat(),
      nomme = F.actif(),
      su = window.CERVEAU.sujet(S, F.recu());
    $('k-titre').textContent = (NOMBRES[ans] || ans + ' ans') + ' sur une page';
    $('k-note').innerHTML =
      'Un carreau, un jour. ' +
      (G.mode === 'solde'
        ? 'Sa couleur est ton solde du soir : corail quand tu étais à découvert.'
        : (F.recu()
            ? 'Plus il est clair, plus tu as reçu'
            : G.mode === 'n'
              ? 'Plus il est clair, plus tu as payé de fois'
              : 'Plus il est clair, plus tu as dépensé') +
          (su ? ' ' + esc(su) : '') +
          '.') +
      (nomme || G.mode === 'solde' ? '' : ' Touche-le pour tout filtrer.');
    $('k-ans').innerHTML = pied();
    $('k-ans').style.gridTemplateColumns = 'repeat(' + $('k-ans').children.length + ',minmax(0,1fr))';
    $('k-leg').innerHTML = legende();
    $('k-faits').innerHTML = faits();
    document.querySelectorAll('#k-seg button').forEach((b) => {
      const on = b.dataset.m === G.mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    if (!S.per[0] || !S.per[0].jour) {
      bulle.hidden = true;
      bulle.classList.remove('tenu');
      G.vu = -1;
    }
  }
  Object.assign(NEO.ACTES, {
    'k-mode': (b) => {
      G.mode = b.dataset.m;
      maj();
    },
    'k-an': (b) => annee(+b.dataset.a),
    'k-aller': (b) => {
      const a = b.dataset.a,
        z = b.dataset.b;
      origine(H.num(a));
      F.poser('per', F.periode(a, z));
      if (a === z) setTimeout(() => montrer(H.num(a), true), 60);
      const r = zone.getBoundingClientRect(),
        p = place(H.num(a));
      if (p && (r.top + p[1] < 90 || r.top + p[1] > innerHeight - 160))
        NEO.glisser(() => zone.getBoundingClientRect().top + scrollY + place(H.num(a))[1] - innerHeight * 0.4);
    },
    'k-jour': (b) => {
      const j = H.num(b.dataset.j),
        d = G.J[j - G.j0];
      NEO.feuilleOps(d.L || [], B().fjj(b.dataset.j) + ' ' + b.dataset.j.slice(0, 4));
    }
  });
  F.sur(() => {
    const z = $('b-calendrier');
    if (!z || !z._pret) return;
    if (z._vu !== false && NEO.espace === 'explorer') maj();
    else z._sale = true;
  });
  let att = 0;
  addEventListener('resize', () => {
    clearTimeout(att);
    att = setTimeout(() => {
      if (zone && zone.isConnected && zone.clientWidth && NEO.M) maj();
    }, 160);
  });
  NEO.calendrier = {G, jourA, place, maj, choisir, montrer};
})();
