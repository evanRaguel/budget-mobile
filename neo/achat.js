'use strict';
/* Je peux me l'acheter ? Un prix, une réponse, et ce qui la fonde.
   L'immeuble : chaque fenêtre est une suite possible de ton compte, tirée d'un moment de ta vie qui ressemble à aujourd'hui
   (moteur/prevoir.js, puis BUDGET.suites). Allumée, tu arrives à la paye suivante sans passer sous zéro.
   Les fenêtres sont rangées par ton solde le plus bas : plus le prix monte, plus l'immeuble s'éteint, étage par étage.
   Trois sortes : celles qui restent allumées, celles que cet achat éteint, celles qui étaient déjà éteintes sans lui. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const P = (v, o) => NEO.prix(v, o),
    bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const CLE = 'neo-achat',
    PRIX_MAX = 3000,
    HABITUEL = 1,
    COULEUR = {oui: '#46f0d2', juste: '#ffd36a', attends: '#ffd36a', non: '#ff8d78'};

  /* ---------- l'état ---------- */
  const U = {prix: 50, nom: '', mien: false, quand: 0, f: HABITUEL, sel: null, L: 0, H: 0, d: 1};
  let el = null,
    S = null,
    M0 = null,
    per = [],
    V0 = null,
    cv = null;

  /* ---------- le calcul ---------- */
  // d'aujourd'hui à la veille de la paye, puis d'une paye à l'autre
  function periodes() {
    const L = [{a: 0, z: S.fin(0)}];
    S.payes.forEach((t) => {
      if (t <= S.clair) L.push({a: t, z: S.fin(t)});
    });
    return L.map((p) => Object.assign(p, {debut: S.jour(p.a), paye: S.jour(p.z + 1), jours: p.z - p.a + 1}));
  }
  // pour chaque suite possible : ton solde le plus bas de la période, avant l'achat
  function creux(p, f) {
    const R = new Float64Array(S.n);
    for (let q = 0; q < S.n; q++) {
      let m = Infinity;
      const l = S.vie[q];
      for (let t = p.a; t <= p.z; t++) m = Math.min(m, S.connu[t] - f * l[t]);
      R[q] = m;
    }
    return R;
  }
  const part = (V, prix) => {
    let k = 0;
    for (let q = 0; q < V.length; q++) if (V[q] - prix < 0) k++;
    return k / V.length;
  };
  // le prix le plus haut qui laisse le risque sous la limite (0 si même gratuit c'est trop risqué)
  const plafond = (V, sur) => {
    const T = Float64Array.from(V).sort();
    return Math.max(0, T[Math.min(T.length - 1, Math.floor(sur * T.length + 1e-9))]);
  };
  const milieu = (V) => window.PREVOIR.quantile(Float64Array.from(V).sort(), 0.5);
  const parJour = () => NEO.M.fdm.hab.parJour * U.f;
  const niveau = (r) => (r <= B().SUR ? 'oui' : r <= 0.35 ? 'juste' : 'non');

  function juger() {
    const p = per[U.quand],
      r = part(V0, U.prix),
      s = part(V0, 0),
      // un prix peut aussi tenir dans ton budget du jour : aujourd'hui comme après une paye, les mêmes règles que partout
      le = (x) => (Math.abs(U.f - 1) > 0.012 ? null : (B().jugerAchatLe(NEO.M, U.prix, x.a, x.a) || [])[0]),
      W = U.quand ? le(p) : B().verdictAchat(NEO.M, U.prix, r, s, U.f),
      reste = U.quand && W && NEO.plusTard ? NEO.plusTard.tenu(W, U.prix) : null, // tes enveloppes tenues, ça passe
      n = reste != null ? 'juste' : W ? W.verdict : niveau(r);
    const apres = per.findIndex((x, k) => k > U.quand && (le(x) || {verdict: niveau(part(creux(x, U.f), U.prix))}).verdict === 'oui');
    return {
      p,
      r,
      s,
      jour: W && W.jour,
      mot: n === 'non' && apres >= 0 ? 'attends' : n,
      apres,
      reste,
      effort: r <= B().SUR ? null : S.effort(p.a, U.prix, B().SUR),
      max: plafond(V0, B().SUR)
    };
  }
  // la réponse courte du haut de la page : le même calcul, sans toucher à ce qui est réglé ici
  function essai(prix) {
    const s = B().suites(NEO.M);
    if (!s) return null;
    const av = [S, per, V0, U.prix, U.quand, U.f, U.nom];
    try {
      S = s;
      per = periodes();
      U.prix = prix;
      U.quand = 0;
      U.f = HABITUEL;
      U.nom = ' '; // « cet achat », et pas « lui »
      V0 = creux(per[0], 1);
      const j = juger(),
        F = NEO.M.fdm;
      return {
        mot: j.mot,
        dit: MOT[j.mot],
        phrase: phrase(j),
        jour: (F.reste - prix) / F.jours,
        max: j.max,
        apres: j.apres > 0 ? per[j.apres].debut : null
      };
    } finally {
      [S, per, V0, U.prix, U.quand, U.f, U.nom] = av;
    }
  }
  const jourDe = (d) => B().fj(d);
  const nomPaye = (d) => (d === NEO.M.payDate ? NEO.M.payNom : 'ta paye du ' + jourDe(d));
  const borne = (p) => nomPaye(p.paye);

  function phrase(j) {
    const b = B(),
      lui = U.nom ? 'cet achat' : 'lui',
      F = NEO.M.fdm;
    if (!U.quand && NEO.M.payJour && F.reste < 0) return b.manque(NEO.M).dire('<b>' + P(-F.reste) + '</b>');
    if (j.jour) return maj(b.achatDuJour(NEO.M, U.prix, j.jour, P)); // le danger de ton rythme se lit dans le conseil : ici, le ciel est court
    let h = maj(b.sousZero(j.r, 1)) + ' ' + (U.quand ? 'entre le ' + jourDe(j.p.debut) + ' et ' : 'avant ') + borne(j.p);
    if (b.chances(j.r) === b.chances(j.s)) h += ', avec ou sans ' + lui + '.';
    else h += ', contre ' + b.chances(j.s) + ' sans ' + lui + '.';
    return h;
  }
  function conseil(j) {
    const h = NEO.M.fdm.hab.parJour,
      b = B(),
      rythme = j.jour ? b.achatRythme(NEO.M, {risque: j.r, sans: j.s}, P, j.jour.apres) + ' ' : '';
    if (j.mot === 'oui' && !j.jour)
      return 'À ' + P(parJour()) + " par jour, tu peux aller jusqu'à <b>" + P(Math.floor(j.max), {rond: 1}) + '</b> sans danger.';
    let t =
      (j.apres >= 0 && !j.jour ? 'Après ' + nomPaye(per[j.apres].debut) + ', il passe. ' : '') +
      (j.reste != null
        ? 'Si tu tiens tes enveloppes, il te resterait ' + P(Math.round(j.reste), {rond: 1}) + ' juste avant ' + borne(j.p) + '. '
        : '');
    if (j.effort != null)
      return (
        rythme +
        t +
        (j.jour
          ? 'Pour être tranquille ensuite'
          : (j.s > b.SUR ? "Le problème, c'est ton rythme. " : '') + "Pour qu'il passe" + (U.quand ? '' : ' maintenant')) +
        ' : <b>' +
        P(j.effort * h) +
        " par jour</b> au plus d'ici " +
        borne(j.p) +
        ', au lieu de ' +
        P(h) +
        '.'
      );
    return j.jour
      ? rythme + 'Le reste du temps, garde ta carte au chaud : au moindre imprévu, tu passes sous zéro.'
      : t + "Même sans rien dépenser d'autre, il ne passe pas.";
  }

  /* ---------- des prix de ta vie ---------- */
  // un achat : ni abonnement ni charge, ni virement, ni retrait
  const achat = (o) => o.k === 'depense' && o.v < 0 && o.grp !== 'Charges fixes' && !/^(Virements|Retraits)/.test(o.cat);
  function reperes() {
    const b = B(),
      M = NEO.M,
      d0 = b.addDays(M.today, -183),
      C = {};
    NEO.base(M).L.forEach((o) => {
      if (achat(o) && o.date >= d0 && !/^(Tabac|À identifier)/.test(o.cat)) (C[o.cat] = C[o.cat] || []).push(-o.v);
    });
    const L = Object.keys(C)
      .filter((c) => C[c].length >= 4)
      .sort((x, y) => C[y].length - C[x].length)
      .slice(0, 4)
      .map((c) => ({nom: c, prix: Math.max(1, Math.round(b.median(C[c]))), type: 'vie'}));
    const A = window.BUDGET_PLUS_API,
      env =
        A && A.REG
          ? A.REG.get('envies', [])
              .filter((e) => !e.achete_le && b.n(e.prix) > 0)
              .slice(-4)
              .reverse()
          : [];
    return env.map((e) => ({nom: e.nom, prix: b.n(e.prix), type: 'envie'})).concat(L);
  }
  // après un achat du même prix, le compte est-il passé sous zéro avant la rentrée d'argent suivante ? et un jour ordinaire ?
  let chutes = null;
  function historique() {
    if (chutes && chutes.M === NEO.M) return chutes;
    const P0 = NEO.M.prev,
      T = NEO.T,
      n = P0.auj + 1,
      R = new Int8Array(n).fill(-1);
    let mn = Infinity,
      su = false,
      k = 0,
      z = 0;
    for (let i = P0.auj; i >= 0; i--) {
      if (i < P0.auj && P0.depuis[i + 1] === 0) {
        mn = Infinity;
        su = true;
      }
      mn = Math.min(mn, T.A[T.idx(P0.date(i))]);
      if (su) {
        R[i] = mn < 0 ? 1 : 0;
        k++;
        z += R[i];
      }
    }
    return (chutes = {M: NEO.M, R, base: k ? z / k : 0, jours: k});
  }
  function pareils() {
    const H = historique(),
      P0 = NEO.M.prev,
      i0 = NEO.T.idx(P0.date(0)),
      lo = U.prix * 0.7,
      hi = U.prix * 1.3,
      L = [];
    NEO.base(NEO.M).L.forEach((o) => {
      if (!achat(o) || -o.v < lo || -o.v > hi) return;
      const i = NEO.T.idx(o.date) - i0,
        r = i >= 0 && i < H.R.length ? H.R[i] : -1;
      if (r >= 0) L.push({o, r});
    });
    const k = L.filter((x) => x.r === 1).length;
    return {L, n: L.length, k, part: L.length ? k / L.length : 0, base: H.base, lo, hi};
  }

  /* ---------- les mots de l'écran ---------- */
  const MOT = {oui: 'Oui', juste: 'Juste', attends: 'Attends', non: 'Non'};
  function compte() {
    let passe = 0,
      lui = 0,
      deja = 0;
    for (let q = 0; q < S.n; q++) {
      if (V0[q] < 0) deja++;
      else if (V0[q] - U.prix < 0) lui++;
      else passe++;
    }
    return {passe, lui, deja};
  }
  function legende() {
    const c = compte();
    return (
      '<span><i class="u-b1"></i><b>' +
      c.passe +
      '</b> ' +
      (c.passe > 1 ? 'restent allumées' : 'reste allumée') +
      " jusqu'à la paye</span>" +
      '<span><i class="u-b2"></i><b>' +
      c.lui +
      '</b> ' +
      (c.lui > 1 ? "s'éteignent" : "s'éteint") +
      ' à cause de cet achat</span>' +
      '<span><i class="u-b3"></i><b>' +
      c.deja +
      '</b> ' +
      (c.deja > 1 ? 'étaient déjà éteintes' : 'était déjà éteinte') +
      ' sans lui</span>'
    );
  }
  function fenetre() {
    // la fenêtre touchée : de quel moment de ta vie elle vient
    const q = U.sel;
    if (q == null)
      return (
        '<p class="n-note">' +
        B().plural(S.n, 'fenêtre', 'fenêtres') +
        ", une par moment de ta vie qui ressemble à aujourd'hui. Touche une fenêtre, ou monte la cabine pour changer le prix.</p>"
      );
    const p0 = NEO.M.prev,
      p = per[U.quand],
      b = B(),
      d = p0.date(p0.jumeaux[q]),
      v = V0[q] - U.prix;
    let t = p.a;
    while (t < p.z && S.connu[t] - U.f * S.vie[q][t] - U.prix >= 0) t++;
    return (
      '<p><b>Comme après le ' +
      b.fj(d) +
      ' ' +
      d.slice(0, 4) +
      '.</b> ' +
      (v >= 0
        ? 'Tu arrives à la paye : au plus juste, il te reste ' + P(v, {rond: 1}) + '.'
        : 'Tu passes sous zéro le ' +
          b.fj(S.jour(t)) +
          " et tu descends jusqu'à " +
          P(v, {rond: 1}) +
          '.' +
          (V0[q] < 0 ? ' Même sans cet achat, tu y passais.' : '')) +
      '</p><button type="button" class="n-lien" data-act="u-ops">Voir ces jours-là</button>'
    );
  }
  function change(j) {
    // avant → après
    const b = B(),
      M = NEO.M,
      p = j.p,
      F = M.fdm,
      D = M.traj,
      med = p.a ? U.f * window.PREVOIR.quantile(Float64Array.from(S.vie, (l) => l[p.a - 1]).sort(), 0.5) : 0;
    const reste = p.a ? S.connu[p.z] - med : F.reste,
      jours = p.a ? p.jours : F.jours,
      sous = (x) => {
        let k = 0;
        for (let q = 0; q < S.n; q++) for (let t = p.a; t <= p.z; t++) if (S.connu[t] - U.f * S.vie[q][t] - x < 0) k++;
        return k / S.n;
      };
    const L = [
      ["Par jour, d'ici " + (p.a ? 'la paye suivante' : 'ta paye'), P(reste / jours), P((reste - U.prix) / jours)],
      ['Creux attendu avant la paye', P(milieu(V0), {rond: 1}), P(milieu(V0) - U.prix, {rond: 1})],
      ['Jours sous zéro, en moyenne', b.dec(sous(0), 1), b.dec(sous(U.prix), 1)]
    ];
    const k = D.first(D.A, 10000),
      A2 = D.A.map((v) => v - U.prix),
      k2 = D.first(A2, 10000);
    if (k && k2) L.push(['Tes 10 000 €, enveloppes tenues', b.fml(k), k2 === k ? 'pareil' : b.fml(k2)]);
    const API = window.BUDGET_PLUS_API,
      i = API && API.quandSansDanger ? API.quandSansDanger(D.A, U.prix) : -1;
    return (
      '<dl class="u-ch">' +
      L.map((x) => '<div><dt>' + x[0] + '</dt><dd><span>' + x[1] + '</span><i aria-hidden="true">→</i><b>' + x[2] + '</b></dd></div>').join(
        ''
      ) +
      '</dl>' +
      (i >= 0 && !j.jour
        ? '<p class="n-note">Sans jamais repasser sous zéro ensuite : à partir ' + b.deM(D.months[i]) + ', si tu tiens tes enveloppes.</p>'
        : '')
    );
  }
  function passe() {
    // ce qui s'est passé après tes achats du même prix
    const b = B(),
      Q = pareils(),
      e = Math.round(Q.part * 100),
      z = Math.round(Q.base * 100);
    if (Q.n < 5)
      return (
        '<h3>Tes achats du même prix</h3><p class="n-note">Tu n\'en as fait que ' +
        Q.n +
        ' en 3 ans : trop peu pour en tirer quelque chose.</p>'
      );
    const T0 = NEO.T.idx(Q.L[0].o.date),
      T1 = NEO.T.auj,
      w = 100 / 60,
      col = {};
    const pts = Q.L.map((x) => {
      const c = Math.min(59, Math.floor(((NEO.T.idx(x.o.date) - T0) / Math.max(1, T1 - T0)) * 60)),
        h = (col[c] = (col[c] || 0) + 1);
      return '<i class="' + (x.r ? 'non' : 'oui') + '" style="left:' + (c * w).toFixed(2) + '%;bottom:' + (h - 1) * 7 + 'px"></i>';
    }).join('');
    const haut = Math.max(...Object.values(col)) * 7 + 2;
    return (
      '<h3>Tes achats du même prix</h3><p class="u-pa">En 3 ans, <b>' +
      Q.n +
      ' achats</b> entre ' +
      P(Q.lo, {rond: 1}) +
      ' et ' +
      P(Q.hi, {rond: 1}) +
      '. Après ' +
      Q.k +
      " d'entre eux, ton compte est passé sous zéro avant ta rentrée d'argent suivante : <b>" +
      e +
      ' %</b>. Un jour ordinaire : ' +
      z +
      ' %.</p>' +
      '<div class="u-pts" style="height:' +
      haut +
      'px" role="img" aria-label="' +
      Q.k +
      ' achats sur ' +
      Q.n +
      ' suivis d\'un découvert">' +
      pts +
      '</div><p class="u-dates"><span>' +
      b.fml(Q.L[0].o.mois) +
      "</span><span>aujourd'hui</span></p>" +
      '<button type="button" class="n-lien" data-act="u-pareils">Voir ces ' +
      Q.n +
      ' achats</button>'
    );
  }

  /* ---------- le prix contre ton rythme ---------- */
  let front = null;
  function frontiere() {
    // pour chaque rythme, le prix le plus haut : sans danger, puis juste
    const p = per[U.quand],
      cle = U.quand;
    if (front && front.M === NEO.M && front.cle === cle) return front;
    const n = 57,
      h = NEO.M.fdm.hab.parJour,
      fm = Math.max(1.4, (NEO.M.fdm.parJour / h) * 1.1),
      L = [];
    for (let i = 0; i < n; i++) {
      const f = (i / (n - 1)) * fm,
        C = creux(p, f);
      L.push([f, plafond(C, B().SUR), plafond(C, 0.35)]);
    }
    return (front = {M: NEO.M, cle, L, fm, haut: L[0][2]});
  }
  const yMax = () => {
    const F = frontiere(),
      v = Math.max(F.haut * 1.04, U.prix * 1.12, 50);
    return [50, 100, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 4000].find((x) => x >= v) || v;
  };
  function plan() {
    const z = $('u-plan');
    if (!z) return;
    const F = frontiere(),
      W = z.clientWidth || 320,
      H = 214,
      g = 46,
      d = 10,
      h0 = 8,
      b0 = 26,
      ym = yMax(),
      hab = NEO.M.fdm.hab.parJour,
      b = B();
    const x = (f) => g + (f / F.fm) * (W - g - d),
      y = (v) => h0 + (1 - bor(v / ym, 0, 1)) * (H - h0 - b0),
      sol = y(0),
      trait = (k) => F.L.map((l) => x(l[0]).toFixed(1) + ' ' + y(l[k]).toFixed(1)).join('L');
    const n = niveau(part(V0, U.prix)),
      pasY = ym / 2,
      T = [
        [1, 'habitude'],
        [NEO.M.fdm.parJour / hab, 'limite']
      ].filter((t) => t[0] > 0 && t[0] <= F.fm);
    const mots = T.length === 2 && Math.abs(x(T[0][0]) - x(T[1][0])) < 72; // les deux repères se gênent : un au-dessus de l'autre
    z._x = (px) => bor(((px - g) / (W - g - d)) * F.fm, 0, F.fm);
    z._y = (py) => bor((1 - (py - h0) / (H - h0 - b0)) * ym, 0, ym);
    z.innerHTML =
      '<svg width="' +
      W +
      '" height="' +
      H +
      '" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" aria-hidden="true">' +
      '<rect x="' +
      g +
      '" y="' +
      h0 +
      '" width="' +
      (W - g - d) +
      '" height="' +
      (sol - h0) +
      '" rx="10" fill="rgba(255,141,120,.13)"/>' +
      '<path d="M' +
      x(0) +
      ' ' +
      sol +
      'L' +
      trait(2) +
      'L' +
      x(F.fm) +
      ' ' +
      sol +
      'Z" fill="rgba(255,211,106,.24)"/><path d="M' +
      x(0) +
      ' ' +
      sol +
      'L' +
      trait(1) +
      'L' +
      x(F.fm) +
      ' ' +
      sol +
      'Z" fill="rgba(70,240,210,.36)"/>' +
      '<path d="M' +
      trait(1) +
      '" fill="none" stroke="#46f0d2" stroke-width="2.500" stroke-linejoin="round"/>' +
      [pasY, ym]
        .map((v) => '<text x="' + (g - 7) + '" y="' + (y(v) + 5) + '" text-anchor="end" class="n-m">' + b.eur0(v) + '</text>')
        .join('') +
      '<text x="' +
      (g - 7) +
      '" y="' +
      (sol + 4) +
      '" text-anchor="end">0 €</text>' +
      T.map(
        (t, k) =>
          '<line x1="' +
          x(t[0]) +
          '" x2="' +
          x(t[0]) +
          '" y1="' +
          h0 +
          '" y2="' +
          sol +
          '" stroke="rgba(255,255,255,.4)" stroke-dasharray="3 4"/><text x="' +
          (x(t[0]) + (x(t[0]) > W - 82 ? -6 : 6)) +
          '" y="' +
          (h0 + 17 + (mots && k ? 20 : 0)) +
          '" text-anchor="' +
          (x(t[0]) > W - 82 ? 'end' : 'start') +
          '" class="u-rep">' +
          t[1] +
          '</text>'
      ).join('') +
      '<text x="' +
      x(0) +
      '" y="' +
      (H - 6) +
      '">0 €/jour</text><text x="' +
      (W - d) +
      '" y="' +
      (H - 6) +
      '" text-anchor="end">' +
      Math.round(F.fm * hab) +
      ' €/jour</text>' +
      '<path d="M' +
      g +
      ' ' +
      y(U.prix) +
      'H' +
      x(U.f) +
      'V' +
      sol +
      '" fill="none" stroke="#fff" stroke-opacity=".55"/><circle cx="' +
      x(U.f) +
      '" cy="' +
      y(U.prix) +
      '" r="13" fill="' +
      COULEUR[n] +
      '" stroke="#fff" stroke-width="3"/></svg>';
    // 100 = ta dépense par jour habituelle
    z.setAttribute('aria-valuemax', Math.max(200, Math.round(U.f * 100)));
    z.setAttribute('aria-valuenow', Math.round(U.f * 100));
    z.setAttribute('aria-valuetext', B().eur(parJour()) + ' par jour');
    const m = plafond(V0, B().SUR);
    $('u-lit').innerHTML =
      'À <b>' + P(parJour()) + '</b> par jour, le plus que tu peux prendre sans danger : <b>' + P(Math.floor(m), {rond: 1}) + '</b>.';
  }

  /* ---------- la scène : un immeuble, une fenêtre par suite possible ---------- */
  /* Peint une seule fois, toutes fenêtres allumées. Un volet par fenêtre s'ouvre ou se ferme ensuite, et lui seul :
     changer le prix ne redessine rien. */
  let rang = null, // rang[r] = la suite à la r-ième fenêtre, de la plus fragile (en bas) à la plus sûre
    ordre = null, // les mêmes soldes les plus bas, triés
    peinte = '',
    G0 = null;
  function ranger() {
    rang = Array.from({length: S.n}, (_, q) => q).sort((a, b) => V0[a] - V0[b] || a - b);
    ordre = rang.map((q) => V0[q]);
  }
  // la grille : des fenêtres assez grandes pour un doigt, l'ascenseur à droite, la rue en bas
  function grille() {
    const c = U.L < 520 ? 12 : U.L < 760 ? 15 : 20,
      l = Math.ceil(S.n / c),
      cage = U.L < 520 ? 52 : 64,
      x0 = U.L < 520 ? 12 : 26,
      w = (U.L - x0 - cage - 10) / c,
      h = Math.min(U.L < 520 ? 27 : 34, w * 1.18),
      rue = U.H - 30,
      bas = rue - 40; // le rez-de-chaussée : une entrée et des vitrines
    return {c, l, cage, x0, w, h, rue, bas, haut: bas - l * h, xa: x0 + c * w + 4};
  }
  const caseDe = (r) => {
    const k = Math.floor(r / G0.c);
    return [G0.x0 + (r % G0.c) * G0.w, G0.bas - (k + 1) * G0.h];
  };
  // la cabine est à la hauteur exacte où l'immeuble s'éteint : entre deux fenêtres, elle avance avec le prix
  function etage(prix) {
    let k = 0;
    while (k < S.n && ordre[k] < prix) k++;
    if (k >= S.n) return S.n;
    const a = k ? Math.max(0, ordre[k - 1]) : 0;
    return k + (ordre[k] > a ? bor((prix - a) / (ordre[k] - a), 0, 1) : 0);
  }
  function prixA(e) {
    const k = bor(Math.floor(e), 0, S.n - 1),
      a = k ? Math.max(0, ordre[k - 1]) : 0,
      z = Math.max(0, ordre[k]);
    return a + (z - a) * bor(e - k, 0, 1);
  }
  const yCabine = (e) => G0.bas - (bor(e, 0, S.n) / S.n) * (G0.l * G0.h) - 6;
  function peindre() {
    const V = window.VILLE;
    if (!cv || !U.L || !S || !V) return;
    G0 = grille();
    const cle = [U.L, U.H, U.d, S.n].join();
    if (cle === peinte) return;
    peinte = cle;
    const {css, bandeau, hasard, halo} = V,
      P1 = V.couleurs(-8, {nuages: 0.2}),
      d = U.d,
      {L, H} = U,
      {c, l, x0, w, h, rue, bas, haut, xa, cage} = G0,
      al = hasard(41),
      g = cv.getContext('2d');
    // le soir, toujours : une fenêtre allumée ne se voit bien que là
    V.ciel(cv, {
      L,
      H,
      d,
      P: P1,
      rue,
      nuages: 0.1,
      etoiles: Array.from({length: 46}, () => ({x: al() * L, y: al() * rue * 0.6, m: 1 + al() * 3.5, c: [255, 246, 228]}))
    });
    g.setTransform(d, 0, 0, d, 0, 0);
    [
      ['lointain', 186, 0.5],
      ['milieu', 122, 0]
    ].forEach(([f, ht, x]) => {
      const t = document.createElement('canvas'),
        p = Math.max(360, L);
      V[f](t, {p, l: L + 2, h: ht * 1.5, d, P: P1, e: 1.5});
      g.drawImage(t, 0, rue - ht * 1.5, L + 2, ht * 1.5);
      t.width = 0;
    });
    // le corps de l'immeuble, son toit et la cage d'ascenseur en verre
    const xb = x0 - 6,
      lb = c * w + 12,
      yt = haut - 12;
    halo(g, xb + lb / 2, haut + 40, lb * 0.75, [
      [0, 'rgba(255,170,110,.20)'],
      [1, 'rgba(255,170,110,0)']
    ]);
    g.fillStyle = bandeau(g, 0, yt, 0, rue, [
      [0, '#3b2d66'],
      [0.6, '#2a2050'],
      [1, '#1a1436']
    ]);
    g.fillRect(xb, yt, lb, rue - yt);
    g.fillStyle = '#57437f';
    g.fillRect(xb - 3, yt - 5, lb + 6, 6);
    g.fillStyle = 'rgba(255,214,150,.55)';
    g.fillRect(xb - 3, yt - 5, lb + 6, 1.2);
    // sur le toit : un château d'eau, deux blocs d'air, une antenne
    g.fillStyle = '#2a2050';
    g.fillRect(xb + lb * 0.14, yt - 13, 20, 9);
    g.fillRect(xb + lb * 0.14 + 28, yt - 11, 14, 7);
    g.fillRect(xb + lb * 0.7, yt - 24, 22, 14);
    [2, 9, 18].forEach((x) => g.fillRect(xb + lb * 0.7 + x, yt - 11, 2, 7));
    g.beginPath();
    g.moveTo(xb + lb * 0.7 - 2, yt - 24);
    g.lineTo(xb + lb * 0.7 + 11, yt - 32);
    g.lineTo(xb + lb * 0.7 + 24, yt - 24);
    g.fill();
    g.fillRect(xb + lb * 0.42, yt - 34, 1.6, 30);
    halo(g, xb + lb * 0.42 + 0.8, yt - 34, 7, [
      [0, 'rgba(255,110,90,.95)'],
      [0.25, 'rgba(255,90,80,.5)'],
      [1, 'rgba(255,90,80,0)']
    ]);
    // les fenêtres, allumées, avec la vie dedans
    for (let r = 0; r < c * l; r++) {
      const [x, y] = caseDe(r),
        a = al(),
        b = al();
      if (r % c === 0) {
        g.fillStyle = 'rgba(8,5,22,.34)'; // la corniche de l'étage
        g.fillRect(xb, y + h - 2.6, lb, 1.6);
        g.fillStyle = 'rgba(255,206,160,.10)';
        g.fillRect(xb, y + h - 1, lb, 1);
      }
      const fx = x + w * 0.13,
        fy = y + h * 0.14,
        fl = w * 0.74,
        fh = h * 0.64;
      g.fillStyle = '#140f2c';
      g.fillRect(fx - 1.2, fy - 1.2, fl + 2.4, fh + 2.4);
      if (r >= S.n) continue;
      const t = a < 0.62 ? ['#ffe9b0', '#ffb65c'] : a < 0.86 ? ['#fff3d2', '#ffd08a'] : ['#ffd9a0', '#ff945c'];
      g.fillStyle = bandeau(g, 0, fy, 0, fy + fh, [
        [0, t[0]],
        [1, t[1]]
      ]);
      g.fillRect(fx, fy, fl, fh);
      g.save();
      g.beginPath();
      g.rect(fx, fy, fl, fh);
      g.clip();
      g.fillStyle = 'rgba(96,38,28,.62)';
      if (b < 0.16) {
        // quelqu'un à sa fenêtre
        g.beginPath();
        g.arc(fx + fl * 0.5, fy + fh * 0.46, fh * 0.15, 0, 7);
        g.fill();
        g.beginPath();
        g.arc(fx + fl * 0.5, fy + fh * 1.02, fh * 0.34, 0, 7);
        g.fill();
      } else if (b < 0.3) {
        // une plante
        g.fillRect(fx + fl * 0.2, fy + fh * 0.78, fl * 0.24, fh * 0.22);
        g.fillStyle = 'rgba(38,84,58,.78)';
        [-0.5, 0, 0.5].forEach((k) => {
          g.beginPath();
          g.ellipse(fx + fl * (0.32 + k * 0.2), fy + fh * 0.58, fl * 0.07, fh * 0.24, k, 0, 7);
          g.fill();
        });
      } else if (b < 0.38) {
        // le chat
        g.beginPath();
        g.ellipse(fx + fl * 0.64, fy + fh * 0.88, fl * 0.17, fh * 0.18, 0, 0, 7);
        g.arc(fx + fl * 0.56, fy + fh * 0.66, fh * 0.1, 0, 7);
        g.fill();
        g.fillRect(fx + fl * 0.5, fy + fh * 0.52, 1.4, fh * 0.12);
        g.fillRect(fx + fl * 0.6, fy + fh * 0.52, 1.4, fh * 0.12);
      } else if (b < 0.62) {
        // des rideaux
        g.fillStyle = 'rgba(190,70,60,.34)';
        g.fillRect(fx, fy, fl * 0.22, fh);
        g.fillRect(fx + fl * 0.78, fy, fl * 0.22, fh);
      }
      g.restore();
      g.fillStyle = 'rgba(40,24,52,.55)';
      g.fillRect(fx + fl / 2 - 0.5, fy, 1, fh);
    }
    // le rez-de-chaussée : l'entrée et les vitrines
    g.fillStyle = '#120d28';
    g.fillRect(xb, bas + 4, lb, rue - bas - 4);
    const nv = Math.max(3, Math.round(lb / 74)),
      lv = lb / nv;
    for (let k = 0; k < nv; k++) {
      const x = xb + k * lv + 5,
        porte = k === Math.floor(nv / 2);
      g.fillStyle = bandeau(g, 0, bas + 12, 0, rue, [
        [0, porte ? '#ffe2a6' : ['#ff9e7a', '#ffd98a', '#c9adff', '#8fe0ff'][k % 4]],
        [1, porte ? '#c9793e' : '#3a2450']
      ]);
      g.fillRect(x + (porte ? lv * 0.24 : 0), bas + 14, porte ? lv * 0.4 : lv - 10, rue - bas - 15);
      if (!porte) {
        // un store rayé
        const n = 6,
          ls = (lv - 6) / n;
        for (let i = 0; i < n; i++) {
          g.fillStyle = i % 2 ? '#f6ead8' : ['#e0564f', '#c98a2c', '#7b57c9', '#2c86a8'][k % 4];
          g.beginPath();
          g.moveTo(x - 2 + i * ls, bas + 9);
          g.lineTo(x - 2 + (i + 1) * ls, bas + 9);
          g.lineTo(x - 2 + (i + 1) * ls, bas + 17);
          g.arc(x - 2 + (i + 0.5) * ls, bas + 17, ls / 2, 0, Math.PI);
          g.closePath();
          g.fill();
        }
      }
    }
    // la cage d'ascenseur
    g.fillStyle = 'rgba(150,170,255,.13)';
    g.fillRect(xa, yt, cage - 6, rue - yt);
    g.fillStyle = 'rgba(214,222,255,.34)';
    g.fillRect(xa, yt, 1.4, rue - yt);
    g.fillRect(xa + cage - 7.4, yt, 1.4, rue - yt);
    for (let k = 0; k <= l; k++) g.fillRect(xa, bas - k * h - 1, cage - 6, 1);
    g.fillStyle = 'rgba(214,222,255,.2)';
    g.fillRect(xa + (cage - 6) / 2 - 0.6, yt, 1.2, rue - yt);
    // la rue
    const t = document.createElement('canvas');
    V.rue(t, {p: 416, l: Math.ceil(L), h: H - rue + 27, t: 27, d, P: P1, e: 1, nuit: [11, 9, 25]});
    g.drawImage(t, 0, rue - 27, Math.ceil(L), H - rue + 27);
    t.width = 0;
    // les volets : un par fenêtre
    const z = $('u-imm');
    z.innerHTML = Array.from({length: S.n}, (_, r) => {
      const [x, y] = caseDe(r);
      return (
        '<i style="left:' +
        (x + w * 0.13 - 1.2).toFixed(1) +
        'px;top:' +
        (y + h * 0.14 - 1.2).toFixed(1) +
        'px;width:' +
        (w * 0.74 + 2.4).toFixed(1) +
        'px;height:' +
        (h * 0.64 + 2.4).toFixed(1) +
        'px"></i>'
      );
    }).join('');
    etats = null;
    const an = $('u-cabine');
    an.style.left = xa - 2 + 'px';
    an.style.width = cage - 2 + 'px';
  }
  let etats = null;
  // ferme ou rouvre les fenêtres dont le sort vient de changer, et celles-là seulement
  function eclairer() {
    const z = $('u-imm');
    if (!G0 || !z || !rang || z.childElementCount !== S.n) return;
    const neuf = rang.map((q, r) => (V0[q] < 0 ? 'deja' : V0[q] - U.prix < 0 ? 'lui' : '') + (q === U.sel ? ' sel' : '')),
      L = z.children;
    neuf.forEach((c, r) => {
      if (!etats || etats[r] !== c) L[r].className = c;
    });
    etats = neuf;
    placerAncre();
  }

  /* ---------- l'écran ---------- */
  const aPrix = (k) => {
    const v = Math.exp(Math.log(PRIX_MAX) * k);
    return v < 20
      ? Math.round(v)
      : v < 100
        ? Math.round(v / 2) * 2
        : v < 300
          ? Math.round(v / 5) * 5
          : v < 1000
            ? Math.round(v / 10) * 10
            : Math.round(v / 50) * 50;
  };
  const dePrix = (v) => Math.log(Math.max(1, v)) / Math.log(PRIX_MAX);
  const ACTIONS =
    '<div class="u-c6"><div class="d-boutons" id="u-actes"><button type="button" class="d-bt" data-act="u-envie">Garder dans mes envies</button><button type="button" class="d-bt" data-act="u-achete">Je l\'ai acheté</button></div>' +
    '<form class="u-form" id="u-form" hidden><input id="u-nom" type="text" maxlength="60" placeholder="C\'est quoi ?" aria-label="Nom de l\'envie"><button type="submit" class="d-bt fort">Garder</button></form></div>';
  function rendre(n) {
    S = B().suites(NEO.M);
    if (!S && NEO.M.aveugle) {
      n._pret = false; // la carte se remontera entière au prochain dessin
      n.hidden = false;
      return NEO.bloc("Je peux me l'acheter ?", '', NEO.sansSolde('Je ne peux pas te le dire.'));
    }
    if (!S) {
      n.innerHTML = '';
      n.hidden = true;
      return;
    }
    n.hidden = false;
    if (el !== n || !n._pret) {
      el = n;
      n._pret = true;
      peinte = '';
      const m = NEO.ls(CLE);
      if (m && m.prix > 0 && !U.mien) {
        U.prix = m.prix;
        U.nom = m.nom || '';
        U.mien = !!U.nom || U.prix !== 50; // le premier prix n'est qu'un exemple, et la carte le dit
      }
      n.innerHTML =
        '<div class="n-carte u-carte"><header><h2>Je peux me l\'acheter ?</h2></header>' +
        '<div class="u-g"><div class="u-c1"><div class="u-scene" id="u-scene"><canvas id="u-fond" aria-hidden="true"></canvas><div class="u-imm" id="u-imm" aria-hidden="true"></div>' +
        '<div class="u-haut"><p class="u-ex" id="u-ex"></p><label class="u-prix"><span class="u-sr">Prix, en euros</span><span class="u-boite"><i id="u-miroir" aria-hidden="true"></i><input id="u-prix" type="text" inputmode="decimal" autocomplete="off" maxlength="7" aria-label="Prix, en euros"></span><b aria-hidden="true">€</b></label><p class="u-mot" id="u-mot" aria-live="polite"></p><p class="u-phrase" id="u-phrase"></p></div>' +
        '<button type="button" class="u-cabine" id="u-cabine" role="slider" aria-label="La cabine : monte-la pour changer le prix" aria-valuemin="1" aria-valuemax="' +
        PRIX_MAX +
        '"><b id="u-cab"></b></button></div>' +
        '<div class="u-leg" id="u-leg"></div><div class="u-bat" id="u-bat"></div></div>' +
        '<div class="u-c5" id="u-passe"></div>' +
        ACTIONS +
        '</div><div class="u-d"><div class="u-c2"><div class="u-bloc"><input type="range" id="u-gl" min="0" max="1000" step="1" aria-label="Prix"><div class="d-pre u-pre" id="u-pre"></div></div><div class="w-duree u-quand" id="u-quand" role="group" aria-label="Quand"></div><p class="u-conseil" id="u-conseil"></p><div class="d-boutons" id="u-essai"></div></div>' +
        '<div class="u-c3"><h3>Le prix contre ton rythme</h3><p class="n-note" id="u-lit"></p><div class="u-plan" id="u-plan" tabindex="0" role="slider" aria-label="Dépense par jour" aria-valuemin="0"></div><p class="u-cle"><span><i style="background:#46f0d2"></i>sans danger</span><span><i style="background:#ffd36a"></i>juste</span><span><i style="background:#ff8d78"></i>trop risqué</span></p></div>' +
        '<div class="u-c4"><h3>Ce que ça change</h3><div id="u-change"></div></div></div></div>';
      cv = $('u-fond');
      gestes();
      if ('ResizeObserver' in window)
        new ResizeObserver(() => {
          mesurer();
          plan();
          if (ordre) {
            peindre();
            eclairer();
          }
        }).observe($('u-scene'));
    }
    if (M0 !== NEO.M) {
      M0 = NEO.M;
      per = periodes();
      U.quand = Math.min(U.quand, per.length - 1);
      U.sel = null;
      front = null;
    }
    $('u-pre').innerHTML = reperes()
      .map(
        (r) =>
          '<button type="button" class="d-mod" data-act="u-pris" data-v="' +
          r.prix +
          '" data-n="' +
          (r.type === 'envie' ? B().esc(r.nom) : '') +
          '">' +
          (r.type === 'envie' ? '★ ' : '') +
          B().esc(r.nom) +
          ' · ' +
          P(r.prix, {rond: 1}) +
          '</button>'
      )
      .join('');
    mesurer();
    tout();
  }
  function mesurer() {
    const z = $('u-scene');
    if (!z || !z.clientWidth || !z.clientHeight) return;
    U.L = z.clientWidth;
    U.H = z.clientHeight;
    U.d = Math.min(devicePixelRatio || 1, 2);
  }
  let lent = 0;
  function tout() {
    V0 = creux(per[U.quand], U.f);
    ranger();
    peindre();
    eclairer();
    const j = juger(),
      b = B(),
      ip = $('u-prix');
    U.mot = j.mot;
    if (document.activeElement !== ip) ip.value = U.prix % 1 ? b.dec(U.prix, 2) : String(U.prix);
    $('u-miroir').textContent = ip.value || '0';
    $('u-ex').textContent = U.mien ? '' : 'Un exemple. Écris ton prix :';
    $('u-mot').textContent = MOT[j.mot];
    $('u-mot').className = 'u-mot ' + j.mot;
    $('u-phrase').innerHTML = phrase(j);
    $('u-leg').innerHTML = legende();
    $('u-conseil').innerHTML = conseil(j);
    $('u-bat').innerHTML = fenetre();
    const g = $('u-gl'),
      i = Math.round(dePrix(U.prix) * 1000);
    if (+g.value !== i && document.activeElement !== g) g.value = i;
    g.setAttribute('aria-valuetext', b.eur(U.prix));
    g.style.setProperty('--k', i / 10 + '%');
    const an = $('u-cabine');
    an.setAttribute('aria-valuenow', U.prix);
    an.setAttribute('aria-valuetext', b.eur(U.prix));
    $('u-cab').textContent = NEO.pref.discret ? '•••' : b.eur0(U.prix);
    $('u-quand').innerHTML = per
      .map(
        (p, k) =>
          '<button type="button" data-act="u-quand" data-k="' +
          k +
          '" class="' +
          (k === U.quand ? 'on' : '') +
          '" aria-pressed="' +
          (k === U.quand) +
          '">' +
          (k ? 'Après le ' + jourDe(p.debut) : 'Maintenant') +
          '</button>'
      )
      .join('');
    const h = NEO.M.fdm.hab.parJour,
      E = [];
    if (j.effort != null && Math.abs(j.effort - U.f) > 0.012) E.push(['Voir à ' + P(j.effort * h) + ' par jour', j.effort, 1]);
    if (Math.abs(U.f - 1) > 0.012) E.push(['Revenir à mon habitude', 1, 0]);
    $('u-essai').innerHTML = E.map(
      (x) =>
        '<button type="button" class="d-bt' +
        (x[2] ? ' fort' : '') +
        '" data-act="u-f" data-f="' +
        x[1] +
        '"><span>' +
        x[0] +
        '</span></button>'
    ).join('');
    document
      .querySelectorAll('#u-pre .d-mod')
      .forEach((q) => q.classList.toggle('on', +q.dataset.v === U.prix && (!q.dataset.n || q.dataset.n === U.nom)));
    clearTimeout(lent);
    const suite = () => {
      plan();
      $('u-change').innerHTML = change(juger());
      $('u-passe').innerHTML = passe();
      if (U.mien) NEO.ls(CLE, {prix: U.prix, nom: U.nom});
    };
    if (!$('u-change').innerHTML) suite();
    else {
      plan();
      lent = setTimeout(suite, 90);
    }
  }
  function placerAncre() {
    const an = $('u-cabine');
    if (an && G0) an.style.transform = 'translate3d(0,' + yCabine(etage(U.prix)).toFixed(1) + 'px,0) translateY(-50%)';
  }
  function regler(o) {
    if (o.prix != null) U.prix = bor(B().r2(o.prix), 1, PRIX_MAX);
    if (o.prix != null || o.nom) U.mien = true;
    if (o.nom != null) U.nom = o.nom;
    if (o.f != null) U.f = bor(o.f, 0, 3);
    if (o.quand != null) U.quand = Math.max(0, per.length ? Math.min(o.quand, per.length - 1) : o.quand);
    if (el && el._pret && S) {
      tout();
    }
  }

  /* ---------- les gestes ---------- */
  function gestes() {
    const ip = $('u-prix'),
      g = $('u-gl'),
      an = $('u-cabine'),
      z = $('u-scene'),
      pl = $('u-plan');
    ip.addEventListener('input', () => {
      const v = parseFloat(ip.value.replace(/\s/g, '').replace(',', '.'));
      $('u-miroir').textContent = ip.value || '0';
      if (v > 0) regler({prix: v, nom: ''});
    });
    ip.addEventListener('focus', () => ip.select());
    ip.addEventListener('blur', () => tout());
    ip.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') ip.blur();
    });
    g.addEventListener('input', () => regler({prix: aPrix(+g.value / 1000), nom: ''}));
    let tire = null;
    an.addEventListener('pointerdown', (ev) => {
      tire = {y: ev.clientY, e: etage(U.prix), p: U.prix};
      an.classList.add('tenue');
      an.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    });
    an.addEventListener('pointermove', (ev) => {
      if (!tire || !G0) return;
      const haut = G0.l * G0.h,
        e = tire.e + ((tire.y - ev.clientY) / haut) * S.n,
        // au-dessus du toit, le prix continue de monter : trois euros par point
        v = e >= S.n ? Math.max(1, ordre[S.n - 1], tire.e >= S.n ? tire.p : 0) + ((e - Math.max(S.n, tire.e)) / S.n) * haut * 3 : prixA(e);
      regler({prix: Math.max(1, v < 100 ? Math.round(v) : Math.round(v / 5) * 5), nom: ''});
    });
    ['pointerup', 'pointercancel'].forEach((k) =>
      an.addEventListener(k, () => {
        tire = null;
        an.classList.remove('tenue');
      })
    );
    an.addEventListener('keydown', (ev) => {
      const p = U.prix < 100 ? 5 : 20,
        d = {ArrowUp: p, ArrowRight: p, ArrowDown: -p, ArrowLeft: -p, PageUp: p * 5, PageDown: -p * 5}[ev.key];
      if (d) {
        ev.preventDefault();
        ev.stopPropagation();
        regler({prix: Math.max(1, U.prix + d), nom: ''});
      }
    });
    z.addEventListener('click', (ev) => {
      // toucher une fenêtre : la plus proche du doigt
      if (ev.target.closest('.u-prix,.u-cabine') || !G0) return;
      const r = z.getBoundingClientRect(),
        px = ev.clientX - r.left,
        py = ev.clientY - r.top;
      let m = 26,
        k = null;
      rang.forEach((q, i) => {
        const [x, y] = caseDe(i),
          d = Math.hypot(x + G0.w / 2 - px, y + G0.h / 2 - py);
        if (d < m) {
          m = d;
          k = q;
        }
      });
      U.sel = k === U.sel ? null : k;
      $('u-bat').innerHTML = fenetre();
      eclairer();
    });
    // sur le plan : de côté, ton rythme ; en tirant le point, le prix aussi
    let pris = null;
    const poser = (ev) => {
      const r = pl.getBoundingClientRect(),
        f = pl._x(ev.clientX - r.left),
        v = pl._y(ev.clientY - r.top);
      regler(pris === 'tout' ? {f, prix: Math.max(1, v < 100 ? Math.round(v) : Math.round(v / 5) * 5), nom: ''} : {f});
    };
    pl.addEventListener('pointerdown', (ev) => {
      const c = pl.querySelector('circle').getBoundingClientRect();
      pris = Math.hypot(ev.clientX - c.left - 13, ev.clientY - c.top - 13) < 34 ? 'tout' : 'f';
      pl.style.touchAction = pris === 'tout' ? 'none' : '';
      pl.setPointerCapture(ev.pointerId);
      if (pris === 'f') poser(ev);
    });
    pl.addEventListener('pointermove', (ev) => {
      if (pris) poser(ev);
    });
    ['pointerup', 'pointercancel'].forEach((k) =>
      pl.addEventListener(k, () => {
        pris = null;
      })
    );
    pl.addEventListener(
      'touchstart',
      (ev) => {
        const c = pl.querySelector('circle').getBoundingClientRect(),
          t = ev.touches[0];
        if (Math.hypot(t.clientX - c.left - 13, t.clientY - c.top - 13) < 34) ev.preventDefault();
      },
      {passive: false}
    );
    pl.addEventListener('keydown', (ev) => {
      const h = NEO.M.fdm.hab.parJour,
        d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[ev.key];
      if (d) {
        ev.preventDefault();
        ev.stopPropagation();
        regler({f: Math.max(0, U.f + d / h)});
      }
    });
    $('u-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      garder();
    });
  }
  function garder() {
    const A = window.BUDGET_PLUS_API,
      nom = $('u-nom').value.trim();
    if (!nom) {
      B().toast('Il me faut un nom.');
      $('u-nom').focus();
      return;
    }
    if (!A || !A.REG) return;
    A.REG.set(
      'envies',
      A.REG.get('envies', []).concat([
        {id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nom, prix: U.prix, url: '', ajoute_le: NEO.M.today}
      ])
    );
    U.nom = nom;
    $('u-form').hidden = true;
    $('u-actes').hidden = false;
    $('u-nom').value = '';
    B().toast('Gardé : ' + nom + ', ' + B().eur(U.prix) + '.');
    if (el) rendre(el);
    if (NEO.salir) NEO.salir();
  }
  Object.assign(NEO.ACTES, {
    'u-pris': (b) => regler({prix: +b.dataset.v, nom: b.dataset.n || ''}),
    'u-quand': (b) => {
      U.sel = null;
      regler({quand: +b.dataset.k});
    },
    'u-f': (b) => regler({f: +b.dataset.f}),
    'u-ops': () => {
      const p = NEO.M.prev,
        u = p.jumeaux[U.sel],
        a = p.date(u + 1),
        z = p.date(u + per[U.quand].z + 1);
      NEO.feuilleOps(
        NEO.base(NEO.M).L.filter((o) => o.date >= a && o.date <= z),
        'Après le ' + B().fj(p.date(u)) + ' ' + p.date(u).slice(0, 4)
      );
    },
    'u-pareils': () => {
      const Q = pareils();
      NEO.feuilleOps(
        Q.L.map((x) => x.o),
        'De ' + B().eur0(Q.lo) + ' à ' + B().eur0(Q.hi)
      );
    },
    'u-envie': () => {
      $('u-actes').hidden = true;
      $('u-form').hidden = false;
      $('u-nom').value = U.nom;
      $('u-nom').focus();
    },
    // la saisie de la page, déjà remplie : il ne reste qu'à dire où
    'u-achete': () => NEO.phrase.ouvrir((U.prix % 1 ? U.prix.toFixed(2) : String(U.prix)).replace('.', ',') + ' € ' + (U.nom || '')),
    achat: (b) => {
      const v = +(b && b.dataset.v),
        va = () => {
          if (v > 0) regler({prix: v, nom: b.dataset.n || '', quand: +b.dataset.q || 0});
          NEO.sommaire.aller('achat');
        };
      NEO.fermer(() => {
        if (NEO.espace !== 'maintenant') NEO.aller('maintenant');
        va();
      });
    }
  });
  NEO.module('maintenant', {id: 'achat', ordre: 9, large: 1, haut: 1500, rendre});
  NEO.achat = {
    etat: U,
    regler,
    juger: () => juger(),
    essai,
    compte: () => compte(),
    pareils: () => pareils(),
    plafond: (k, f) => plafond(creux(per[k || 0], f == null ? 1 : f), B().SUR),
    periodes: () => per,
    // l'immeuble tel qu'il est à l'écran, pour les essais
    scene: () => ({
      n: S ? S.n : 0,
      grille: G0,
      etats: etats && etats.slice(),
      cabine: G0 && ordre ? yCabine(etage(U.prix)) : null,
      fenetre: (r) => (G0 ? caseDe(r) : null),
      suite: (r) => rang[r]
    })
  };
})();
