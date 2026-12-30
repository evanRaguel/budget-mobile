'use strict';
/* Le film : tout ce que tu as payé en soixante secondes, dans la cité.
   Le montage est écrit par les données : il ralentit là où ta vie change, et ses phrases sortent de tes opérations.
   On touche l'image pour arrêter, on tourne la tête, on touche un immeuble pour ouvrir le paiement.
   NEO.film.ouvrir({jour, jusque, lire}) ; sans puce graphique, la même ville est dessinée à plat. */
(function () {
  const NEO = window.NEO,
    C = window.CITE,
    B = () => window.BUDGET,
    P = (v, o) => NEO.prix(v, o);
  const {sin, cos, abs, min, max, floor, round, PI, exp, atan2, sqrt} = Math;
  const bor = (v, a, b) => max(a, min(b, v)),
    mix = (a, b, k) => a + (b - a) * k,
    lisse = C.lisse;
  const DEPART = 50.5; // secondes : fin de l'histoire, début du grand tour
  const DUREE = 60;

  const nb = (v) => String(round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const $ = (id) => document.getElementById(id);
  const TRACES = {
    lire: '<path d="M8 5.200v13.600a.8.800 0 001.200.7l11-6.800a.8.800 0 000-1.400l-11-6.800a.8.800 0 00-1.200.7z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3.400"/>',
    avant: '<path d="M18 6l-8 6 8 6zM7 6v12" fill="currentColor"/>',
    apres: '<path d="M6 6l8 6-8 6zM17 6v12" fill="currentColor"/>',
    image:
      '<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><circle cx="9" cy="10" r="1.700"/><path d="M5 17l5-4.500 3.500 3 2.500-2 3.500 3.500"/>'
  };

  /* ---------- ce que le film raconte ---------- */
  // chaque phrase vient d'un calcul sur tes opérations ; o = l'immeuble ou la lanterne qu'elle montre
  function candidats(pl) {
    const b = B(),
      X = NEO.base(pl.M),
      T = pl.T,
      D = [],
      L = pl.L.slice().sort((p, q) => p.x.i - q.x.i);
    const dep = L.filter((o) => !o.flotte),
      recu = L.filter((o) => o.flotte && o.x.v > 0),
      n = pl.jours;
    const dire = (jour, poids, titre, sous, o) => {
      if (jour >= 0 && jour < n) D.push({jour, poids, titre, sous: sous || '', o: o || null});
    };
    const cher = (L2, f) => L2.reduce((a, o) => (!a || f(o) > f(a) ? o : a), null),
      qui = (o) => b.esc(o.x.nom);
    const jourDe = (i) => b.fj(T.date(i)) + ' ' + T.date(i).slice(0, 4);
    // ce que coûtait chaque époque, et qui la payait
    const DE = {
      paye: 'par ta paye',
      aide: 'par ' + b.PERSO.proche,
      caf: 'par la CAF',
      comptes: 'par tes autres comptes',
      proches: 'par tes proches',
      plus: 'par tes petits revenus',
      cheque: 'par tes chèques',
      rendu: 'par des remboursements',
      pret: 'par des prêts',
      depart: 'avec ce que tu avais déjà'
    };
    pl.epoques.forEach((c) => {
      const q = c.qui && c.qui[0],
        jour = max(0, c.ja - T.d0);
      if (c.jours >= 30)
        dire(
          jour,
          7.5,
          P(c.parMois, {rond: 1}) + ' par mois',
          q && DE[q.cle] && q.p >= 0.35
            ? 'payés à ' + round(q.p * 100) + ' % ' + DE[q.cle]
            : nb(c.nb) + ' opérations en ' + b.plural(max(1, round(c.mois)), 'mois', 'mois')
        );
      D[D.length - 1].epoque = c.i;
    });
    // les comptes ronds
    [500, 1000, 1500, 2000, 2500, 3000].forEach((k) => {
      if (X.L.length <= k + 40) return;
      const o = L.find((q) => q.x.i === k - 1);
      if (o) dire(o.jour, 7, 'Ta ' + nb(k) + '<sup>e</sup> opération', P(abs(o.x.v)) + ' chez ' + qui(o), o);
    });
    // les records
    const tour = cher(dep, (o) => o.h);
    if (tour)
      dire(
        tour.jour,
        10,
        'Ta plus haute tour : ' + P(-tour.x.v),
        nb(tour.h / C.ETAGE) + ' étages, ' + qui(tour) + ' (' + b.esc(b.min1(tour.x.cat)) + ')',
        tour
      );
    const seconde = cher(
      dep.filter((o) => o !== tour && abs(o.jour - tour.jour) > 60),
      (o) => o.h
    );
    if (seconde) dire(seconde.jour, 6, P(-seconde.x.v) + " d'un coup", qui(seconde) + ', le ' + jourDe(seconde.jour), seconde);
    const grande = cher(recu, (o) => o.x.v);
    if (grande) dire(grande.jour, 8, 'La plus grande lanterne : ' + P(grande.x.v), qui(grande), grande);
    // le fleuve
    let bas = 0,
      haut = 0,
      premier = -1,
      serie = 0,
      longue = 0,
      finLongue = 0;
    for (let i = 0; i < n; i++) {
      if (T.A[i] < T.A[bas]) bas = i;
      if (T.A[i] > T.A[haut]) haut = i;
      if (T.A[i] < 0) {
        if (premier < 0) premier = i;
        serie++;
        if (serie > longue) {
          longue = serie;
          finLongue = i;
        }
      } else serie = 0;
    }
    if (premier >= 0) {
      if (abs(premier - bas) > 12) dire(premier, 7, 'Premier jour sous zéro', jourDe(premier));
      dire(bas, 9, 'Le fleuve au plus bas : ' + P(T.A[bas]), 'le ' + jourDe(bas));
      if (longue >= 14 && abs(finLongue - bas) > 25)
        dire(finLongue - floor(longue / 2), 7, longue + " jours d'affilée sous zéro", "jusqu'au " + jourDe(finLongue));
    }
    dire(haut, 8, 'Le fleuve au plus haut : ' + P(T.A[haut], {rond: 1}), 'le ' + jourDe(haut));
    // les habitudes
    const parJour = {};
    dep.forEach((o) => {
      (parJour[o.jour] = parJour[o.jour] || []).push(o);
    });
    const J = Object.keys(parJour)
      .map(Number)
      .sort((p, q) => p - q);
    let trou = 0,
      debutTrou = 0;
    for (let k = 1; k < J.length; k++)
      if (J[k] - J[k - 1] - 1 > trou) {
        trou = J[k] - J[k - 1] - 1;
        debutTrou = J[k - 1] + 1;
      }
    if (trou >= 5) dire(debutTrou + floor(trou / 2), 6, trou + ' jours sans rien dépenser', 'à partir du ' + jourDe(debutTrou));
    const plein = J.reduce((a, j) => (parJour[j].length > parJour[a].length ? j : a), J[0]);
    if (parJour[plein] && parJour[plein].length >= 5)
      dire(
        plein,
        6,
        parJour[plein].length + ' paiements en un seul jour',
        P(-parJour[plein].reduce((s, o) => s + o.x.v, 0)) + ' le ' + jourDe(plein),
        cher(parJour[plein], (o) => o.h)
      );
    // les enseignes de toujours : la première fois
    const E = Object.values(X.marchands)
      .map((m) => ({m, L: dep.filter((o) => o.x.cle === m.cle)}))
      .filter((e) => e.m.cle && e.L.length >= 25)
      .sort((p, q) => q.L.length - p.L.length)
      .slice(0, 4);
    E.forEach((e, k) =>
      dire(
        e.L[0].jour,
        6.5 - k * 0.4,
        'Première fois : ' + b.esc(e.m.nom),
        e.L.length - 1 + ' autres ont suivi, ' + P(-e.L.reduce((s, o) => s + o.x.v, 0), {rond: 1}) + ' en tout',
        e.L[0]
      )
    );
    // la première paye du contrat en cours
    const ct = pl.M.profil && pl.M.profil.contrat,
      debut = ct && ct.debut ? T.idx(String(ct.debut).slice(0, 10)) : -1;
    const paye = debut > 0 && recu.find((o) => o.jour >= debut && o.source === 'paye' && o.x.v > 200);
    if (paye) dire(paye.jour, 9, 'Première paye du contrat : ' + P(paye.x.v), 'le ' + jourDe(paye.jour), paye);
    // le mois le plus cher
    const mois = pl.M.months
      .filter((m) => m < pl.M.cur)
      .map((m) => [m, pl.M.stat[m].dep])
      .sort((p, q) => q[1] - p[1])[0];
    if (mois)
      dire(
        T.idx(mois[0] + '-20'),
        6,
        b.fml(mois[0]).replace(/^./, (c) => c.toUpperCase()) + ', ton mois le plus cher',
        P(mois[1], {rond: 1}) + ' dépensés'
      );
    return D;
  }

  /* ---------- le montage : à quelle seconde passe chaque jour ---------- */
  let gardeM = null;
  function montage(pl) {
    if (gardeM && gardeM.pl === pl) return gardeM;
    const n = pl.jours,
      d0 = pl.T.d0,
      coupes = pl.epoques.map((c) => max(0, c.ja - d0)),
      debut = max(0, min(...pl.L.map((o) => o.jour)) - 1);
    // les plus fortes d'abord, assez loin les unes des autres et des titres géants
    let D = [];
    candidats(pl)
      .sort((p, q) => q.poids - p.poids)
      .forEach((d) => {
        const serre = D.some((e) => abs(e.jour - d.jour) < 16);
        if (!serre || d.epoque != null) D.push(d);
      });
    D.sort((p, q) => p.jour - q.jour);
    const M = {pl, debut, dires: [], cumul: new Float32Array(n + 1), tout: 1};
    const regler = () => {
      const f = new Float32Array(n).fill(1);
      const ralentir = (j, force, large) => {
        for (let i = max(0, floor(j - 3 * large)); i < min(n, j + 3 * large); i++) f[i] += force * exp(-(((i - j) / large) ** 2));
      };
      coupes.forEach((j, k) => {
        if (k) ralentir(j + 12, 4.2, 12);
      });
      ralentir(debut + 4, 13, 8);
      ralentir(n - 1, 4, 9);
      D.forEach((d) => ralentir(d.jour + 6, 1.5, 7));
      for (let i = 0; i < n; i++) M.cumul[i + 1] = M.cumul[i] + (i < debut ? 0 : f[i]);
      M.tout = M.cumul[n - 1];
    };
    M.temps = (S) => {
      if (S >= n - 1) return min(DUREE, DEPART + (S - n + 1) / 5);
      const i = floor(max(debut, S)),
        k = max(debut, S) - i;
      return (mix(M.cumul[i], M.cumul[i + 1], k) / M.tout) * DEPART;
    };
    M.jour = (t) => {
      if (t >= DEPART) return n - 1 + min(C.HALTE + 1, (t - DEPART) * 5);
      const v = (max(0, t) / DEPART) * M.tout;
      let a = debut,
        z = n - 1;
      while (z - a > 1) {
        const m = (a + z) >> 1;
        if (M.cumul[m] <= v) a = m;
        else z = m;
      }
      return a + bor((v - M.cumul[a]) / max(1e-6, M.cumul[a + 1] - M.cumul[a]), 0, 1);
    };
    // deux phrases ne se marchent jamais dessus : la plus faible s'efface, et le film se remonte
    for (let tour = 0; tour < 24; tour++) {
      regler();
      D.forEach((d) => {
        d.t = M.temps(d.jour) + (d.epoque != null ? 0.9 : 0.1);
      });
      D.sort((p, q) => p.t - q.t);
      let faible = null;
      D.forEach((d, k) => {
        if (d.t < 6.9) faible = faible || d;
        if (k && d.t - D[k - 1].t < 2.9) {
          const q = d.poids <= D[k - 1].poids ? d : D[k - 1];
          if (!faible || q.poids < faible.poids) faible = q;
        }
      });
      if (!faible) break;
      D = D.filter((d) => d !== faible);
    }
    const regle = (t, titre, sous) => ({t, titre, sous, poids: 9, o: null, jour: floor(M.jour(t))});
    M.dires = [
      regle(0.5, 'Chaque immeuble est un paiement', "Un étage, c'est 10 €"),
      regle(3.7, "Le fleuve, c'est ton compte", "Il suit ton solde. L'argent reçu flotte en lanternes")
    ].concat(D);
    // le cumul de chaque type de dépense, jour après jour
    M.sommes = C.GROUPES.map((g, k) => {
      const s = new Float32Array(n);
      pl.L.forEach((o) => {
        if (!o.flotte && o.g === k) s[o.jour] -= o.x.v;
      });
      for (let i = 1; i < n; i++) s[i] += s[i - 1];
      return s;
    });
    // on lève les yeux quand une tour approche
    const leve = new Float32Array(n + 40);
    pl.L.forEach((o) => {
      if (o.flotte || o.h < 60) return;
      for (let i = o.jour; i < min(n + 40, o.jour + 46); i++) leve[i] = max(leve[i], min(1, o.h / 240));
    });
    M.leve = leve.map((v, i) => {
      let s = 0,
        q = 0;
      for (let k = -10; k <= 10; k++)
        if (leve[i + k] != null) {
          s += leve[i + k];
          q++;
        }
      return s / q;
    });
    gardeM = M;
    return M;
  }

  /* ---------- l'état ---------- */
  const V = {
    pl: null,
    m: null,
    sc: null,
    bati: null,
    E: null,
    cv: null,
    ctx: null,
    t: 0,
    S: 0,
    joue: false,
    jusque: null,
    lacet: 0,
    tangage: 0,
    seul: -1,
    sel: null,
    q: 1,
    lents: 0,
    raf: 0,
    der: 0,
    touche: 0,
    el: null,
    fini: false,
    vus: ''
  };
  const portrait = () => V.E.L < V.E.H;
  const recul = () => (portrait() ? 128 : 112); // la ville sort de terre à cette distance devant toi

  /* ---------- la caméra ---------- */
  function camera(E) {
    const auj = V.pl.jours - 1,
      S = min(V.S, auj),
      z = -S * C.PAS + recul(),
      L = (q) => (C.milieu(q - 12) + C.milieu(q) + C.milieu(q + 12)) / 3;
    const cap = (q) => atan2(L(q - 115) * 0.86 - L(q) * 0.9, 115),
      c0 = cap(z),
      tourne = cap(z - 9) - cap(z + 9),
      leve = V.m.leve[floor(S)] || 0;
    let x = L(z) * 0.9,
      y = 13.6 + 2 * sin(S / 37) - 2.6 * leve,
      zz = z,
      lacet = c0,
      tangage = -0.045 + 0.15 * leve,
      roulis = V.joue ? -tourne * 0.55 : 0,
      fov = portrait() ? 66 : 50;
    E.tous = false;
    E.bru = 2.1e-6;
    E.lettres = portrait() ? 0.8 : 1;
    E.pres = portrait() ? [42, 62] : [34, 56];
    const f = lisse(DEPART + 0.7, DUREE - 1.6, V.t);
    if (f > 0) {
      // le grand tour : on monte, on se retourne, trois ans d'un seul regard
      const fin = -auj * C.PAS - 86,
        g = lisse(0.1, 0.96, f);
      zz = mix(z, fin, g);
      x = mix(x, C.milieu(fin) + 30, g);
      y = mix(y, portrait() ? 74 : 62, lisse(0, 0.9, f));
      lacet = mix(c0, PI + 0.13, g);
      tangage = mix(tangage, portrait() ? -0.2 : -0.17, f);
      roulis = sin(g * PI) * 0.05;
      fov = mix(fov, portrait() ? 70 : 54, f);
      E.tous = f > 0.5;
      E.bru = mix(2.1e-6, 4.6e-7, f);
      lacet += f * 0.035 * sin(V.E.T * 0.16);
    }
    lacet += V.lacet;
    tangage = bor(tangage + V.tangage, -0.9, 0.8);
    E.cam.o = [x, y, zz];
    E.cam.c = [x + sin(lacet) * cos(tangage) * 100, y + sin(tangage) * 100, zz - cos(lacet) * cos(tangage) * 100];
    E.cam.r = roulis;
    E.cam.fov = (fov * PI) / 180;
    // les jours en vue : devant toi, ou derrière quand tu te retournes
    const dos = abs(atan2(sin(lacet), cos(lacet))) > 0.95,
      jc = -zz / C.PAS;
    E.j0 = f > 0.05 ? 0 : max(0, floor(jc - (dos ? 480 : 14) / C.PAS));
    E.j1 = V.S + 1;
  }

  /* ---------- un instant du film ---------- */
  function poser(dt) {
    const E = V.E,
      pl = V.pl,
      n = pl.jours,
      s = bor(V.S, 0, n - 1),
      i = floor(s);
    E.S = V.S;
    E.solde = pl.T.A[i];
    let sous = 0;
    for (let k = i - 3; k <= i + 1; k++) if (k >= 0 && k < n && pl.T.A[k] < 0) sous++;
    const orage = sous >= 3 ? 0.82 : 0;
    E.orage = dt ? C.suivre(E.orage, orage, dt, 1.5) : orage;
    E.niv = dt ? C.suivre(E.niv, C.niveau(E.solde), dt, V.joue ? 2.6 : 7) : C.niveau(E.solde);
    E.vent = 0.36 + 0.5 * E.orage;
    C.eclairer(E, pl, s);
    if (E.orage > 0.02) E.soir = max(E.soir, E.orage * 0.8); // les fenêtres s'allument dans l'orage
    const d = V.sel || (dire() || {}).o;
    E.sel = d ? [d.bx, d.bz, 1] : [0, 0, 0];
    E.seul = V.seul;
    camera(E);
  }
  const dire = () => V.m.dires.find((d) => V.t >= d.t && V.t < d.t + 2.75) || null;

  function image(ms) {
    V.raf = 0;
    if (!V.el || !V.el.isConnected || document.hidden) {
      V.der = 0;
      return;
    }
    const calme = !V.joue && performance.now() - V.touche > 5000;
    if (calme && V.der && ms - V.der < 34) {
      V.raf = NEO.raf(image);
      return;
    }
    const dt = V.der ? min(0.1, (ms - V.der) / 1000) : 0.016;
    V.der = ms;
    avancer(dt);
    peindre(dt);
    if (!calme && V.sc) mesurer(dt);
    if (NEO.reduit && !V.joue) return;
    if (!V.joue && performance.now() - V.touche > 90000) return; // au repos depuis longtemps : la batterie d'abord
    V.raf = NEO.raf(image);
  }
  function mesurer(dt) {
    // un téléphone qui peine reçoit une image plus légère, jamais un film saccadé
    if (dt > 0.031) V.lents++;
    else if (V.lents > 0) V.lents -= 0.35;
    if (V.lents < 14) return;
    V.lents = 0;
    if (V.q > 0.62) V.q *= 0.84;
    else if (V.E.reflets) V.E.reflets = false;
    else if (V.E.ombres) V.E.ombres = false;
    else if (V.q > 0.42) V.q *= 0.84;
  }
  function reveiller() {
    V.touche = performance.now();
    if (!V.raf && V.el && V.m) {
      V.raf = NEO.raf(image);
    }
  }
  function avancer(dt) {
    V.E.T += dt;
    if (V.joue) {
      V.t = min(DUREE, V.t + dt);
      V.S = V.m.jour(V.t);
      if (NEO.son) NEO.son.suivre(floor(V.S), true); // la bande son : les gouttes des jours traversés, la mer derrière
      const k = exp(-dt * 4);
      V.lacet *= k;
      V.tangage *= k;
      if (V.jusque != null && V.S >= V.jusque) {
        V.S = V.jusque;
        V.t = V.m.temps(V.S);
        lire(false);
        V.jusque = null;
      }
      if (V.t >= DUREE) {
        lire(false);
        finir(true);
      }
    }
  }
  function peindre(dt) {
    const E = V.E;
    E.d = min(window.devicePixelRatio || 1, 2) * V.q;
    poser(dt);
    if (V.sc && V.sc.perdue()) {
      ecrits();
      return;
    }
    if (V.sc) V.sc.dessiner(E);
    else plat(V);
    ecrits();
  }

  /* ---------- ce qui s'écrit par-dessus ---------- */
  function ecrits() {
    const b = B(),
      pl = V.pl,
      i = floor(bor(V.S, 0, pl.jours - 1)),
      d = dire(),
      cle = i + '|' + (d ? d.t : '') + '|' + V.seul + '|' + V.joue + '|' + !!V.sel;
    $('ci-ici').style.transform = 'translateX(' + ((bor(V.S, 0, pl.jours - 1) / (pl.jours - 1)) * V.large).toFixed(1) + 'px)';
    if (cle === V.vus) return;
    V.vus = cle;
    const iso = pl.T.date(i),
      e = epoque(i),
      lieu = pl.lieux[i],
      v = pl.T.A[i];
    $('ci-j').textContent = b.fj(iso) + ' ' + iso.slice(0, 4);
    $('ci-ou').innerHTML =
      (lieu.nom ? b.esc(lieu.nom.replace(/^./, (c) => c.toUpperCase())) + '<br>' : '') + (e ? 'chapitre ' + (e.i + 1) : '');
    $('ci-s').innerHTML = P(v);
    $('ci-s').className = v < 0 ? 'neg' : '';
    $('ci-n').innerHTML =
      V.seul >= 0
        ? 'dont ' + b.esc(C.GROUPES[V.seul].toLowerCase()) + ' ' + P(V.m.sommes[V.seul][i], {rond: 1})
        : nb(pl.nombre[i]) + ' opération' + (pl.nombre[i] > 1 ? 's' : '');
    const z = $('ci-dire'),
      montrer = d && !V.sel && !V.fini;
    if (montrer && z.dataset.t !== String(d.t)) {
      z.dataset.t = d.t;
      z.innerHTML = '<b>' + d.titre + '</b>' + (d.sous ? '<span>' + d.sous + '</span>' : '');
    }
    z.classList.toggle('on', !!montrer);
    const f = $('ci-fil');
    f.setAttribute('aria-valuenow', i);
    f.setAttribute(
      'aria-valuetext',
      b.fjj(iso) +
        ' ' +
        iso.slice(0, 4) +
        ', solde ' +
        b.eur(v) +
        ', ' +
        pl.nombre[i] +
        ' opérations' +
        (e ? ', chapitre ' + (e.i + 1) + ' : ' + e.titre : '')
    );
  }
  const epoque = (i) => {
    const j = i + V.pl.T.d0;
    return V.pl.epoques.find((c) => j >= c.ja && j <= c.jb) || null;
  };

  /* ---------- lire, arrêter, aller ---------- */
  function lire(v) {
    V.joue = v && !NEO.reduit;
    V.der = 0;
    if (v) {
      choisir(null);
      if (V.t >= DUREE - 0.05) {
        V.t = 0;
        V.S = V.m.debut;
      }
      if (V.fini) finir(false);
    }
    if (V.el) {
      V.el.classList.toggle('joue', V.joue);
      const p = $('ci-jouer');
      p.innerHTML = NEO.svg(V.joue ? TRACES.pause : TRACES.lire, 26);
      p.setAttribute('aria-label', V.joue ? 'Arrêter' : 'Lancer le film');
    }
    reveiller();
  }
  function aller(S, garder) {
    // va à un jour précis, à l'arrêt
    V.S = bor(S, V.m.debut, V.pl.jours - 1);
    V.t = min(DEPART, V.m.temps(V.S));
    V.jusque = null;
    if (V.fini) finir(false);
    if (!garder && V.joue) lire(false);
    if (V.sel) choisir(null);
    reveiller();
  }
  function sauter(sens) {
    // d'une époque à l'autre
    const E = V.pl.epoques,
      d0 = V.pl.T.d0,
      i = floor(bor(V.S, 0, V.pl.jours - 1)),
      k = (epoque(i) || E[0]).i,
      debut = E[k].ja - d0;
    const n = sens > 0 ? k + 1 : i > debut + 40 ? k : k - 1;
    if (n >= E.length) {
      aller(V.pl.jours - 1, true);
      V.t = DEPART;
      if (NEO.reduit) {
        V.t = DUREE;
        finir(true);
      } else lire(true);
      return;
    }
    const j = bor(E[max(0, n)].ja - d0 + (V.joue ? 0 : NEO.reduit ? 34 : 12), 0, V.pl.jours - 1);
    aller(j, true);
    V.lacet = V.tangage = 0;
  }
  function finir(v) {
    V.fini = v;
    const z = $('ci-fin');
    if (!z) return;
    z.hidden = !v;
    V.el.classList.toggle('fini', v);
    if (!v) return;
    const M = V.pl.M,
      R = NEO.bilan(NEO.base(M).L),
      z0 = NEO.rouge();
    z.innerHTML =
      '<h2>' +
      nb(M.ops.length) +
      ' opérations, une ville</h2>' +
      NEO.cles([
        ['Dépensé', P(R.dep, {rond: 1}), 'depuis ' + B().fml(M.months[0])],
        ['Reçu', P(R.recu, {rond: 1}), 'prêts et virements à part'],
        ['Jours sous zéro', nb(z0.jours), 'sur ' + nb(z0.sur)],
        ['Chapitres', String(V.pl.epoques.length), 'trouvés par le calcul']
      ]) +
      '<div class="d-boutons"><button type="button" class="d-bt fort" data-ci="revoir">Revoir</button><button type="button" class="d-bt" data-act="chapitres">Les chapitres</button></div><p>Fais glisser pour regarder autour de toi.</p>';
  }

  /* ---------- toucher la ville ---------- */
  function sous(px, py) {
    // l'immeuble ou la lanterne sous le doigt, le plus proche d'abord
    let mieux = null,
      prof = 1e9;
    if (!V.sc) {
      for (const r of V.boites || [])
        if (px >= r[0] - 5 && px <= r[2] + 5 && py >= r[1] - 5 && py <= r[3] + 5 && r[4] < prof) {
          prof = r[4];
          mieux = r[5];
        }
      return mieux;
    }
    const E = V.E;
    for (const o of V.pl.L) {
      if (o.jour < E.j0 || o.jour > V.S || (V.seul >= 0 && (o.flotte || o.g !== V.seul))) continue;
      const y0 = o.flotte ? E.niv : 0.6,
        l = o.flotte ? 1.6 * o.e : o.larg / 2,
        p = (o.prof || o.larg) / 2;
      let x0 = 1e9,
        x1 = -1e9,
        h0 = 1e9,
        h1 = -1e9,
        w = 0,
        vu = true;
      for (let k = 0; k < 8 && vu; k++) {
        const q = V.sc.projeter(E, o.bx + (k & 1 ? l : -l), y0 + (k & 2 ? o.h : 0), o.bz + (k & 4 ? p : -p));
        if (!q) vu = false;
        else {
          x0 = min(x0, q[0]);
          x1 = max(x1, q[0]);
          h0 = min(h0, q[1]);
          h1 = max(h1, q[1]);
          w += q[2] / 8;
        }
      }
      const m = vu ? max(4, (26 - (x1 - x0)) / 2) : 0;
      if (vu && px >= x0 - m && px <= x1 + m && py >= h0 - m && py <= h1 + m && w < prof) {
        prof = w;
        mieux = o;
      }
    }
    return mieux;
  }
  function choisir(o) {
    V.sel = o;
    V.vus = '';
    const z = $('ci-lu');
    if (!z) return;
    z.hidden = !o;
    if (!o) return;
    const b = B(),
      et = round(o.h / C.ETAGE);
    z.style.setProperty('--p', o.flotte ? (NEO.SOURCES[o.source] || ['', '#9db6c6'])[1] : C.COUL[o.g]);
    z.innerHTML =
      '<i></i><span><b>' +
      b.esc(o.x.nom) +
      '</b><small>' +
      b.fjj(o.x.date) +
      ' ' +
      o.x.date.slice(0, 4) +
      '<br>' +
      (o.flotte ? 'argent reçu' : b.esc(o.x.cat) + (et >= 1 ? ', ' + b.plural(et, 'étage') : ", moins d'un étage")) +
      '</small></span><strong>' +
      P(o.x.v, {signe: o.x.v > 0}) +
      '</strong>' +
      NEO.svg(NEO.IC.suite, 18);
  }
  function gestes(z) {
    let bas = null;
    z.addEventListener('pointerdown', (ev) => {
      bas = {x: ev.clientX, y: ev.clientY, la: V.lacet, ta: V.tangage, d: 0};
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (e) {}
      reveiller();
    });
    z.addEventListener('pointermove', (ev) => {
      if (!bas) return;
      const dx = ev.clientX - bas.x,
        dy = ev.clientY - bas.y;
      bas.d = max(bas.d, abs(dx) + abs(dy));
      if (bas.d < 9) return;
      if (V.joue) lire(false);
      V.lacet = bor(bas.la - dx * 0.0052, -PI, PI);
      V.tangage = bor(bas.ta + dy * 0.0036, -0.62, 0.62);
      reveiller();
    });
    z.addEventListener('pointerup', (ev) => {
      const g = bas;
      bas = null;
      if (!g || g.d >= 9) return;
      const r = z.getBoundingClientRect(),
        o = sous(ev.clientX - r.left, ev.clientY - r.top);
      if (V.joue) {
        lire(false);
        if (o) choisir(o);
        return;
      }
      if (o) choisir(o);
      else if (V.sel) choisir(null);
      else if (!NEO.reduit) lire(true);
      reveiller();
    });
    z.addEventListener('pointercancel', () => {
      bas = null;
    });
  }
  function filet(z) {
    // la ligne du temps est la courbe de ton solde
    let pris = false;
    const viser = (ev) => {
      const r = z.getBoundingClientRect();
      aller(((ev.clientX - r.left - 14) / (r.width - 28)) * (V.pl.jours - 1));
    };
    z.addEventListener('pointerdown', (ev) => {
      pris = true;
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (e) {}
      viser(ev);
    });
    z.addEventListener('pointermove', (ev) => {
      if (pris) viser(ev);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      z.addEventListener(t, () => {
        pris = false;
      })
    );
  }
  function touches(ev) {
    if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) || ev.ctrlKey || ev.metaKey || ev.altKey || !V.m) return;
    const d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[ev.key];
    if (ev.key === ' ' || ev.key === 'k') {
      if (ev.key === ' ' && ev.target.closest('button')) return;
      if (NEO.reduit) sauter(1);
      else lire(!V.joue);
    } else if (d) aller(floor(V.S) + d);
    else if (ev.key === 'PageUp') sauter(1);
    else if (ev.key === 'PageDown') sauter(-1);
    else if (ev.key === 'Home') aller(V.m.debut);
    else if (ev.key === 'End') aller(V.pl.jours - 1);
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  }
  function tracerFilet() {
    // le solde de chaque jour, les époques en pointillé
    const z = $('ci-fil'),
      cv = z.querySelector('canvas'),
      l = z.clientWidth - 28,
      h = 40,
      d = min(2, window.devicePixelRatio || 1),
      A = V.pl.T.A,
      n = V.pl.jours;
    V.large = l;
    V.vus = '';
    if (l < 40) return;
    cv.width = l * d;
    cv.height = h * d;
    cv.style.width = l + 'px';
    cv.style.height = h + 'px';
    const g = cv.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, l, h);
    let mi = 0,
      ma = 100;
    for (let i = 0; i < n; i++) {
      mi = min(mi, A[i]);
      ma = max(ma, A[i]);
    }
    const y0 = mi < -5 ? h - 10 : h - 2,
      Y = (v) => (v >= 0 ? y0 - sqrt(v / ma) * (y0 - 3) : y0 + sqrt(v / min(-1, mi)) * (h - y0 - 1));
    const forme = () => {
      g.beginPath();
      g.moveTo(0, y0);
      for (let x = 0; x <= l; x++) g.lineTo(x, Y(A[round((x / l) * (n - 1))]));
      g.lineTo(l, y0);
      g.closePath();
    };
    const peint = (c, a, z2) => {
      g.save();
      g.beginPath();
      g.rect(0, a, l, z2 - a);
      g.clip();
      forme();
      g.fillStyle = c;
      g.fill();
      g.restore();
    };
    peint('rgba(110,226,240,.72)', 0, y0);
    peint('#ff8d78', y0, h);
    g.fillStyle = 'rgba(255,255,255,.8)';
    V.pl.epoques.forEach((c, k) => {
      if (k) {
        const x = ((c.ja - V.pl.T.d0) / (n - 1)) * l;
        g.fillRect(round(x) - 0.5, 0, 1.5, h);
      }
    });
  }

  /* ---------- la même ville, à plat, quand l'appareil n'a pas de puce graphique ---------- */
  const coul = (c, a) => 'rgba(' + c.map((v) => round(bor(v, 0, 1) * 255)).join(',') + ',' + (a == null ? 1 : a) + ')';
  function plat(Z) {
    // Z : la toile, la lumière, le plan, le jour ; le film s'en sert, les images des chapitres aussi
    const E = Z.E,
      pl = Z.pl,
      cv = Z.cv,
      d = E.d,
      L = E.L,
      H = E.H;
    if (cv.width !== round(L * d) || cv.height !== round(H * d)) {
      cv.width = round(L * d);
      cv.height = round(H * d);
    }
    const g = (Z.ctx = Z.ctx || cv.getContext('2d')),
      sol = H * 0.62,
      q = E.c,
      S = min(Z.S, pl.jours - 1),
      haut = L < H;
    const tout = lisse(DEPART + 0.7, DUREE - 1.6, Z.t || 0),
      px = mix(haut ? 5.2 : 8.5, (L - 40) / pl.jours, tout),
      ech = mix(haut ? 2.1 : 2.5, 1.1, tout);
    const X = (j) => mix(L * 0.8 + (j - S) * px, 20 + j * px, tout) + (Z.lacet || 0) * -140;
    g.setTransform(d, 0, 0, d, 0, 0);
    // le ciel et le soleil
    const gris = (c) => {
      const m = (c[0] + c[1] + c[2]) / 3;
      return c.map((v, k) => mix(v, m * [0.7, 0.78, 0.86][k], E.orage * 0.8));
    };
    const f = g.createLinearGradient(0, 0, 0, sol);
    f.addColorStop(0, coul(gris(q[0])));
    f.addColorStop(1, coul(gris(q[1])));
    g.fillStyle = f;
    g.fillRect(0, 0, L, sol + 2);
    if (E.elSol > -3 && E.orage < 0.5) {
      const sy = sol - (E.elSol / 40) * sol * 0.8,
        r = g.createRadialGradient(L * 0.6, sy, 4, L * 0.6, sy, 130);
      r.addColorStop(0, coul([1, 0.97, 0.86], 0.95));
      r.addColorStop(0.16, coul(q[2], 0.5));
      r.addColorStop(1, coul(q[2], 0));
      g.fillStyle = r;
      g.fillRect(0, 0, L, sol);
    }
    // les collines et l'herbe
    const jour = bor(0.35 + 0.65 * (1 - E.nuit), 0, 1),
      niv = sol + 8 - E.niv * 6,
      vert = E.sud > 0.5 ? [0.2, 0.42, 0.24] : [0.28, 0.38, 0.24];
    [
      [0.42, 0.1, 0.011, 0.35],
      [0.72, 0.055, 0.019, 0.7]
    ].forEach((c, k) => {
      g.fillStyle = coul(vert.map((v, i) => mix(gris(q[1])[i], v * jour, c[0])));
      g.beginPath();
      g.moveTo(0, sol + 3);
      for (let x = 0; x <= L + 10; x += 10) g.lineTo(x, sol + 2 - H * c[1] * (0.55 + 0.45 * sin((x + S * c[3]) * c[2] + k * 2)));
      g.lineTo(L + 10, sol + 3);
      g.fill();
    });
    g.fillStyle = coul(vert.map((v) => v * jour));
    g.fillRect(0, sol, L, H - sol);
    titrer(Z, g, tout);
    // la ville : la rive de derrière, puis celle de devant
    Z.boites = [];
    const seul = Z.seul == null ? -1 : Z.seul;
    const batir = (cote, base, fond) =>
      pl.L.forEach((o) => {
        if (o.flotte || o.cote !== cote || o.jour > Z.S + 1) return;
        const x = X((o.j * C.CASE) / C.PAS),
          l = max(1.2, (o.larg / C.PAS) * px * 0.96);
        if (x > L + 5 || x + l < -5) return;
        const k = 1 - (1 - bor((Z.S - o.jour) / C.HALTE, 0, 1)) ** 3,
          h = max(1.5, o.h * ech * k * (fond ? 0.82 : 1)),
          y = base - h,
          hors = seul >= 0 && o.g !== seul;
        g.globalAlpha = hors ? 0.22 : 1;
        g.fillStyle = coul((fond ? [0.58, 0.54, 0.51] : [0.95, 0.89, 0.8]).map((v) => v * jour * (1 - E.orage * 0.4)));
        g.fillRect(x, y, l, h);
        g.fillStyle = C.COUL[o.g];
        g.fillRect(x - 0.6, y - 2.4, l + 1.2, min(3.4, 1 + h * 0.2));
        if (l > 5 && h > 9 && tout < 0.5) {
          g.fillStyle = E.soir > 0.25 ? 'rgba(255,208,120,.92)' : 'rgba(30,50,70,.55)';
          for (let yy = base - 6; yy > max(-6, y + 4); yy -= 6.6)
            for (let xx = x + 2; xx < x + l - 2.5; xx += 4.6) if (((xx * 7 + yy * 13) | 0) % 5) g.fillRect(xx, yy, 2, 3);
        }
        if (E.sel[2] && E.sel[0] === o.bx && E.sel[1] === o.bz) {
          g.strokeStyle = '#46f0d2';
          g.lineWidth = 3;
          g.strokeRect(x - 3, y - 5, l + 6, h + 6);
        }
        if (!hors) Z.boites.push([x, y, x + l, base, fond ? 2 : 1, o]);
      });
    batir(-1, sol + 2, true);
    batir(1, sol + 10, false);
    g.globalAlpha = 1;
    // le fleuve et les lanternes
    const eau = g.createLinearGradient(0, niv, 0, H);
    eau.addColorStop(0, coul(gris(q[3].map((v) => v * jour))));
    eau.addColorStop(1, coul(gris(q[4].map((v) => v * jour))));
    g.fillStyle = eau;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= L + 8; x += 8) g.lineTo(x, niv + 14 + 2 * sin(x * 0.045 + E.T * 1.4));
    g.lineTo(L + 8, H);
    g.fill();
    pl.L.forEach((o) => {
      if (!o.flotte || o.jour > Z.S) return;
      const x = X(o.jour),
        e = (tout > 0.5 ? 2.4 : 6) * o.e,
        y = niv + 15 + (o.x.i % 5) * 7 + 1.5 * sin(E.T * 1.6 + o.x.i);
      if (x < -30 || x > L + 30) return;
      const lu = g.createRadialGradient(x, y - 0.9 * e, 0, x, y - 0.9 * e, 2.6 * e);
      lu.addColorStop(0, 'rgba(255,196,110,.5)');
      lu.addColorStop(1, 'rgba(255,196,110,0)');
      g.fillStyle = lu;
      g.fillRect(x - 2.6 * e, y - 3.5 * e, 5.2 * e, 5.2 * e);
      g.fillStyle = '#4b3328';
      g.fillRect(x - e, y - 2, 2 * e, max(2, e * 0.3));
      g.fillStyle = (NEO.SOURCES[o.source] || ['', '#9db6c6'])[1];
      g.beginPath();
      g.moveTo(x - 0.55 * e, y - 2);
      g.lineTo(x - 0.8 * e, y - 2 - 1.1 * e);
      g.lineTo(x - 0.5 * e, y - 2 - 1.9 * e);
      g.lineTo(x + 0.5 * e, y - 2 - 1.9 * e);
      g.lineTo(x + 0.8 * e, y - 2 - 1.1 * e);
      g.lineTo(x + 0.55 * e, y - 2);
      g.fill();
      g.fillStyle = 'rgba(255,240,200,.8)';
      g.fillRect(x - 0.16 * e, y - 2 - 0.8 * e, 0.32 * e, 0.6 * e);
      Z.boites.push([x - e, y - 2 - 1.9 * e, x + e, y + 3, 0, o]);
    });
  }
  function titrer(Z, g, tout) {
    // le titre de l'époque, derrière les immeubles
    const s = Z.E.sansSignes ? null : Z.pl.signes.filter((k) => k.jour <= Z.S && Z.S - k.jour < 46).pop(),
      L = Z.E.L,
      H = Z.E.H,
      p = min(54, L * 0.098);
    if (!s || tout > 0.2) return;
    g.textAlign = 'center';
    g.shadowColor = 'rgba(3,20,36,.6)';
    g.shadowBlur = 14;
    g.globalAlpha = lisse(0, 5, Z.S - s.jour) * (1 - lisse(34, 46, Z.S - s.jour));
    g.fillStyle = '#ffd98a';
    g.font = '700 condensed 19px Bricolage, Instrument, system-ui, sans-serif';
    g.fillText(s.sous || '', L / 2, H * 0.24 - p);
    g.fillStyle = '#fff';
    g.font = '760 condensed ' + p + 'px Bricolage, Instrument, system-ui, sans-serif';
    s.lignes.forEach((t, k) => g.fillText(t, L / 2, H * 0.24 + k * p * 0.96));
    g.globalAlpha = 1;
    g.shadowBlur = 0;
  }

  /* ---------- ouvrir ---------- */
  const PAGE = () =>
    '<div class="ci" id="ci"><div class="ci-toile" id="ci-toile" role="img" aria-label="Une ville au bord d\'un fleuve : chaque immeuble est un de tes paiements"></div>' +
    '<div class="ci-attente" id="ci-attente"><p class="n-etiq">Ton argent, le film</p><h2 id="ci-nb">Je bâtis ta ville</h2><div class="ci-jauge"><i id="ci-jauge"></i></div></div>' +
    '<div class="ci-haut"><p><b id="ci-j"></b><span id="ci-ou"></span></p><p class="ci-solde"><b id="ci-s"></b><span id="ci-n"></span></p></div>' +
    '<p class="ci-dire" id="ci-dire" aria-live="polite"></p>' +
    '<button type="button" class="x-lu ci-lu" id="ci-lu" data-ci="ouvrir" hidden></button>' +
    '<div class="ci-fin" id="ci-fin" hidden></div>' +
    '<div class="ci-bas"><div class="x-leg ci-leg" role="group" aria-label="Ne voir qu\'un type de dépense">' +
    C.GROUPES.map(
      (g, k) =>
        '<button type="button" data-ci="seul" data-k="' +
        k +
        '" aria-pressed="false" style="--p:' +
        C.COUL[k] +
        '"><i></i>' +
        g +
        '</button>'
    ).join('') +
    '</div>' +
    '<div class="ci-fil" id="ci-fil" role="slider" tabindex="0" aria-label="Le jour affiché" aria-valuemin="0" aria-valuemax="1" aria-valuenow="0"><canvas></canvas><i id="ci-ici"></i></div>' +
    '<div class="ci-cmd">' +
    (NEO.son ? NEO.son.bouton('ci-son') : '') +
    '<button type="button" class="n-rond" data-ci="avant" aria-label="Chapitre d\'avant">' +
    NEO.svg(TRACES.avant, 20) +
    '</button><button type="button" class="ci-jouer" id="ci-jouer" data-ci="jouer" aria-label="Lancer le film">' +
    NEO.svg(TRACES.lire, 26) +
    '</button><button type="button" class="n-rond" data-ci="apres" aria-label="Chapitre d\'après">' +
    NEO.svg(TRACES.apres, 20) +
    '</button><button type="button" class="n-rond ci-photo" data-ci="photo" aria-label="Garder cette image">' +
    NEO.svg(TRACES.image, 20) +
    '</button></div></div></div>';

  function tailler() {
    const r = V.el && V.el.getBoundingClientRect();
    if (!r || !r.width) return;
    V.E.L = r.width;
    V.E.H = r.height;
    tracerFilet();
    reveiller();
  }
  function brancher(c, retour, o) {
    V.el = c.querySelector('#ci');
    V.vus = '';
    c.closest('.n-pan').addEventListener('keydown', touches);
    gestes($('ci-toile'));
    filet($('ci-fil'));
    $('ci-fil').setAttribute('aria-valuemax', NEO.T.auj);
    V.el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-ci]');
      if (!b) return;
      const f = {
        jouer: () => (NEO.reduit ? sauter(1) : lire(!V.joue)),
        avant: () => sauter(-1),
        apres: () => sauter(1),
        revoir: () => {
          V.t = 0;
          V.S = V.m.debut;
          finir(false);
          if (NEO.reduit) aller(20);
          else lire(true);
        },
        seul: () => {
          const k = +b.dataset.k;
          V.seul = V.seul === k ? -1 : k;
          legende();
          reveiller();
        },
        ouvrir: () => {
          if (V.sel) NEO.ficheOperation(V.sel.x.o);
        },
        photo
      }[b.dataset.ci];
      if (f) f();
    });
    if (window.ResizeObserver) new ResizeObserver(tailler).observe(V.el);
    if (retour && V.m) {
      // de retour d'une fiche : la même image, au même jour
      $('ci-toile').appendChild(V.cv);
      $('ci-attente').remove();
      legende();
      tailler();
      lire(false);
      if (V.sel) choisir(V.sel);
      if (V.fini) finir(true);
      return;
    }
    preparer(o);
  }
  const legende = () =>
    V.el.querySelectorAll('.ci-leg button').forEach((b) => {
      const on = +b.dataset.k === V.seul;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  function preparer(o) {
    const pl = (V.pl = C.plan(NEO.M)),
      moi = V.el,
      toile = document.createElement('canvas');
    V.m = null;
    V.E = C.etat(pl);
    V.cv = toile;
    V.ctx = null;
    V.sc = null;
    V.seul = -1;
    V.sel = null;
    V.fini = false;
    V.q = 1;
    V.lents = 0;
    V.lacet = V.tangage = 0;
    V.joue = false;
    const total = pl.L.filter((x) => !x.flotte).length,
      ch = !window.SANSGL && !pl.bati ? C.chantier(pl) : null,
      lettres = document.fonts && document.fonts.load ? document.fonts.load('760 100px Bricolage').catch(() => {}) : null;
    const suite = () => {
      if (V.el !== moi || !moi.isConnected) return;
      if (ch) {
        const k = ch.avancer(NEO.reduit ? 40 : 11);
        $('ci-jauge').style.transform = 'scaleX(' + k.toFixed(3) + ')';
        $('ci-nb').textContent = nb(k * total) + ' immeubles';
        if (k < 1) {
          NEO.raf(suite);
          return;
        }
        pl.bati = ch.finir();
      }
      Promise.resolve(lettres).then(() => {
        if (V.el === moi && moi.isConnected) montrer(o || {});
      });
    };
    NEO.raf(suite);
  }
  function montrer(o) {
    try {
      V.sc = window.SANSGL ? null : C.creer(V.cv, V.pl, V.pl.bati);
    } catch (e) {
      console.warn(e);
      V.sc = null;
    }
    if (!V.sc && V.cv.getContext && !V.cv.getContext('2d')) {
      V.cv = document.createElement('canvas');
    }
    $('ci-toile').appendChild(V.cv);
    V.m = montage(V.pl);
    V.t = 0;
    V.S = 0;
    V.E.niv = C.niveau(V.pl.T.A[0]);
    tailler();
    V.S = V.m.debut;
    if (o.jour != null) aller(o.jour, true);
    else if (NEO.reduit) aller(V.m.debut + 24, true);
    V.jusque = o.jusque == null ? null : o.jusque;
    poser(0);
    peindre(0);
    $('ci-attente').classList.add('parti');
    setTimeout(
      () => {
        const a = $('ci-attente');
        if (a) a.remove();
      },
      NEO.reduit ? 0 : 500
    );
    lire(o.lire !== false);
  }
  function photo() {
    // l'image telle qu'elle est, sans les chiffres
    peindre(0);
    V.cv.toBlob(
      (bl) => {
        if (!bl) return;
        const nom = 'ma-ville-' + V.pl.T.date(floor(min(V.S, V.pl.jours - 1))) + '.jpg',
          f = window.File ? new File([bl], nom, {type: 'image/jpeg'}) : null;
        if (f && navigator.canShare && navigator.canShare({files: [f]})) {
          navigator.share({files: [f]}).catch(() => {});
          return;
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(bl);
        a.download = nom;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      },
      'image/jpeg',
      0.92
    );
  }
  function fermee() {
    if (V.raf) NEO.caf(V.raf);
    if (V.sc) V.sc.detruire();
    V.raf = 0;
    V.sc = null;
    V.el = null;
    V.cv = null;
    V.ctx = null;
    V.joue = false;
    V.sel = null;
  }
  function ouvrir(o) {
    if (!NEO.M) return;
    NEO.feuille({
      id: 'film',
      titre: 'Le film',
      entete: '<h2 class="u-sr">Le film</h2>',
      plein: true,
      classe: 'n-film',
      html: PAGE(),
      apres: (c, retour) => brancher(c, retour, o),
      fermee
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && V.el) {
      V.der = 0;
      reveiller();
    }
  });

  NEO.film = {ouvrir, montage, candidats, V, aller, lire, sauter, peindre, plat, sous, choisir, DEPART, DUREE};
  NEO.ACTES.film = (b) => ouvrir(b.dataset.j ? {jour: +b.dataset.j, jusque: b.dataset.a ? +b.dataset.a : null} : {});
})();
