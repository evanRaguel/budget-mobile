'use strict';
/* Je le prends ? Un prix, une réponse, et ce qui la fonde.
   La flotte : chaque bateau est une suite possible de ton compte, tirée d'un moment de ta vie qui ressemble à aujourd'hui
   (moteur/prevoir.js, puis BUDGET.suites). Sa hauteur, c'est ton solde le plus bas avant la paye suivante. La vitre est à 0 €.
   Ton achat est une ancre : plus il est cher, plus elle descend, et elle tire toute la flotte du même nombre d'euros.
   Trois sortes de bateaux : ceux qui passent, ceux que cet achat fait couler, ceux qui coulaient déjà sans lui. */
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
  const G = 0.6180339887; // le nombre d'or : deux bateaux voisins en hauteur ne sont jamais côte à côte

  /* ---------- l'état ---------- */
  const U = {prix: 50, nom: '', mien: false, quand: 0, f: HABITUEL, sel: null, visible: false, L: 0, H: 0, d: 1, ech: 400};
  let el = null,
    S = null,
    M0 = null,
    per = [],
    V0 = null,
    X = null,
    cur = null,
    ech = 400,
    boucle = 0,
    dernier = 0,
    ecla = [],
    anc = 0,
    large = 100;
  let cv = null,
    gl = null,
    prog = null,
    tr = null,
    ctx = null,
    sprites = null;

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
  const jourDe = (d) => B().fj(d);
  const nomPaye = (d) => (d === NEO.M.payDate ? NEO.M.payNom : 'ta paye du ' + jourDe(d));
  const borne = (p) => nomPaye(p.paye);

  function phrase(j) {
    const b = B(),
      lui = U.nom ? 'cet achat' : 'lui',
      F = NEO.M.fdm;
    if (!U.quand && NEO.M.payJour && F.reste < 0) return b.manque(NEO.M).dire('<b>' + P(-F.reste) + '</b>');
    if (j.jour) return maj(b.achatDuJour(NEO.M, U.prix, j.jour, P)) + ' ' + b.achatRythme(NEO.M, {risque: j.r, sans: j.s}, P, j.jour.apres);
    let h = maj(b.sousZero(j.r, 1)) + ' ' + (U.quand ? 'entre le ' + jourDe(j.p.debut) + ' et ' : 'avant ') + borne(j.p);
    if (b.chances(j.r) === b.chances(j.s)) h += ', avec ou sans ' + lui + '.';
    else h += ', contre ' + b.chances(j.s) + ' sans ' + lui + '.';
    return h;
  }
  function conseil(j) {
    const h = NEO.M.fdm.hab.parJour,
      b = B();
    if (j.mot === 'oui' && !j.jour)
      return 'À ' + P(parJour()) + " par jour, tu peux aller jusqu'à <b>" + P(Math.floor(j.max), {rond: 1}) + '</b> sans danger.';
    let t =
      (j.apres >= 0 && !j.jour ? 'Après ' + nomPaye(per[j.apres].debut) + ', il passe. ' : '') +
      (j.reste != null
        ? 'Si tu tiens tes enveloppes, il te resterait ' + P(Math.round(j.reste), {rond: 1}) + ' juste avant ' + borne(j.p) + '. '
        : '');
    if (j.effort != null)
      return (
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
      ? 'Le reste du temps, garde ta carte au chaud : au moindre imprévu, tu passes sous zéro.'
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
      (c.passe > 1 ? 'arrivent' : 'arrive') +
      ' à la paye</span>' +
      '<span><i class="u-b2"></i><b>' +
      c.lui +
      '</b> ' +
      (c.lui > 1 ? 'coulent' : 'coule') +
      ' à cause de cet achat</span>' +
      '<span><i class="u-b3"></i><b>' +
      c.deja +
      '</b> ' +
      (c.deja > 1 ? 'coulaient' : 'coulait') +
      ' déjà sans lui</span>'
    );
  }
  function bateau() {
    // le bateau touché : de quel moment de ta vie il vient
    const q = U.sel;
    if (q == null)
      return (
        '<p class="n-note">' +
        B().plural(S.n, 'bateau', 'bateaux') +
        ", un par moment de ta vie qui ressemble à aujourd'hui. Touche un bateau, ou tire l'ancre pour changer le prix.</p>"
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
        ? 'Ce bateau arrive : au plus juste, il te reste ' + P(v, {rond: 1}) + '.'
        : 'Ce bateau coule le ' +
          b.fj(S.jour(t)) +
          " et descend jusqu'à " +
          P(v, {rond: 1}) +
          '.' +
          (V0[q] < 0 ? ' Il coulait déjà sans cet achat.' : '')) +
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

  /* ---------- la scène : ciel, mer en perspective, vitre à 0 € (WebGL) ---------- */
  const HZ = 0.405,
    VT = 0.575; // l'horizon et la vitre, en part de la hauteur
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;
uniform vec2 R;uniform float T,hz,vt,nuit,rouge,lune,phase;uniform vec3 cH,cB,cS,e1,e2,cF;uniform vec2 sol;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float f3(vec2 p){return n(p)*.55+n(p*2.03+7.1)*.3+n(p*4.1+3.7)*.15;}
float ra;
float grain(vec2 p,float s){vec2 i=floor(p),f=fract(p)-.5;float a=h(i),b=h(i+17.3);return step(s,a)*(1.-smoothstep(.05,.20,length(f-(vec2(b,h(i+5.1))-.5)*.5)))*(.45+.55*b);}
vec4 disque(vec2 d){
 float r=.036,l=length(d);vec2 q=d/r;float dehors=exp(-l*l*42.)*.20+exp(-l*l*420.)*.20;if(l>r*1.04)return vec4(vec3(.70,.80,1.)*dehors,0.);
 float z=sqrt(max(0.,1.-dot(q,q))),an=phase*6.28318;float e=smoothstep(-.10,.16,dot(vec3(q.x,-q.y,z),vec3(sin(an),0.,-cos(an))));
 float m=f3(q*1.7+4.),k=f3(q*5.+1.);vec3 c=vec3(.97,.95,.88)*(.62+.42*smoothstep(.30,.62,m))*(.90+.18*k);
 return vec4(mix(vec3(.05,.07,.12),c,e),(1.-smoothstep(r*.97,r*1.03,l)));}
vec3 ciel(vec2 v){
 float k=clamp(v.y/hz,0.,1.);vec3 c=mix(cH,cB,pow(k,1.5));vec2 d=(v-sol)*vec2(ra,1.);float g=dot(d,d);
 c+=cS*(exp(-g*22.)*.45+exp(-g*420.)*1.1)*(1.-nuit);
 float nu=smoothstep(.50,.86,f3(vec2(v.x*2.6*ra+T*.010,v.y*8.5+3.)));c=mix(c,mix(cB,vec3(1.),.45)*(1.-.80*nuit),nu*.45*smoothstep(.02,.35,k));
 c+=vec3(.86,.92,1.)*(grain(v*vec2(ra,1.)*62.,.90)+grain(v*vec2(ra,1.)*31.+9.,.93)*1.25)*nuit*(1.-nu*.8)*(1.-k*k)*(.75+.25*sin(T*2.+v.x*90.));
 if(lune>.5){vec4 m=disque(d);c=mix(c+m.rgb*(1.-m.a),m.rgb,m.a);}return c;}
void main(){
 vec2 v=gl_FragCoord.xy/R;v.y=1.-v.y;ra=R.x/R.y;float x=v.x*ra;
 float w=vt+(sin(x*9.+T*1.1)+sin(x*21.-T*.8)*.45)*.0042;vec3 c;
 if(v.y<hz)c=ciel(v);
 else if(v.y<w){
  float d=(v.y-hz)/(w-hz),z=1./(d+.045);vec2 q=vec2((v.x-.5)*ra*z,z);
  float a=f3(q*vec2(3.2,5.2)+vec2(T*.12,T*.55)),b=f3(q*vec2(7.,11.)-vec2(T*.16,-T*.8)),o=(a+b-.98)*smoothstep(0.,.20,d+.05);
  vec3 r=ciel(vec2(v.x+o*.06,hz*(.96-d*.55)-abs(o)*.05));vec3 eau=mix(e2,e1,clamp(.42+o*1.5,0.,1.));
  c=mix(eau,r,mix(.80,.24,smoothstep(0.,.9,d))*(.85+o*.5));
  float s=pow(max(0.,1.-abs(v.x-sol.x)*(4.2-d*1.6)),2.5)*smoothstep(.06,.30,o);c+=mix(cS*1.1,vec3(.75,.85,1.)*lune,nuit)*s*.85;
  c=mix(c,cB*.95+.03,(1.-smoothstep(0.,.10,d))*.55);
 }else{
  float y=(v.y-w)/(1.-w);c=mix(mix(e1,e2,.45)*.92,mix(e2,cF,.72),pow(clamp(y,0.,1.),.62));
  float l=x+y*.34,ry=smoothstep(.36,.80,f3(vec2(l*6.+T*.05,T*.07)))*smoothstep(.20,.75,f3(vec2(l*15.-T*.04,4.)));
  c+=e1*ry*pow(1.-y,1.6)*mix(.75,.22,nuit);
  float k=f3(vec2(x*13.+T*.25,y*15.-T*.12));c+=e1*smoothstep(.55,.78,k)*.26*exp(-y*6.5);
  c=mix(c,vec3(.52,.10,.09)*(.55+.45*(1.-y)),rouge*.20*smoothstep(.05,.9,y));
  vec2 g=vec2(x*17.+sin(T*.25+y*5.)*.35,y*9.-T*.05);c+=vec3(.7,.95,1.)*(grain(g,.80)*.16+grain(g*2.3+3.,.82)*.11);
  float so=.935+.022*sin(x*5.+1.)+.012*sin(x*13.);float sa=smoothstep(so,so+.012,y);c=mix(c,mix(vec3(.42,.36,.26),cF*2.2,.60)*(.55+.55*f3(vec2(x*26.,y*70.)))+e1*smoothstep(.55,.8,f3(vec2(x*11.+T*.2,y*26.)))*.05,sa*.80);
 }
 float t=abs(v.y-w)*R.y/R.x*ra;float li=(1.-smoothstep(.0012,.0044,t));c=mix(c,vec3(.93,1.,1.),li*.88);c+=e1*exp(-t*58.)*.20;
 c+=(h(gl_FragCoord.xy+fract(T)*91.)-.5)*.014;gl_FragColor=vec4(c,1.);}`;
  function initGL() {
    const O = {antialias: false, alpha: false, powerPreference: 'low-power'};
    if (window.SANSGL) return false;
    gl = cv.getContext('webgl', O) || cv.getContext('experimental-webgl', O);
    if (!gl) return false;
    const sh = (t, s) => {
      const q = gl.createShader(t);
      gl.shaderSource(q, s);
      gl.compileShader(q);
      if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q));
      return q;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    prog = {};
    ['R', 'T', 'hz', 'vt', 'nuit', 'rouge', 'cH', 'cB', 'cS', 'e1', 'e2', 'cF', 'sol', 'lune', 'phase'].forEach((k) => {
      prog[k] = gl.getUniformLocation(p, k);
    });
    return true;
  }
  let ciel = null,
    rouge = 0;
  function heure() {
    // la vraie lumière de l'heure qu'il est chez toi
    const s = window.ASTRES ? window.ASTRES.soleil(Date.now(), 16.25, -61.55).el : 30;
    ciel = {c: window.MER.teintes(s), nuit: bor((-s - 1) / 11, 0, 1), sol: [0.76, HZ * (0.95 - s / 32)]};
    const l = window.ASTRES ? window.ASTRES.lune(Date.now(), 16.25, -61.55) : null;
    ciel.lune = l && l.el > 0 && ciel.nuit > 0.3 ? 1 : 0;
    ciel.phase = l ? l.phase : 0.5;
    if (ciel.nuit > 0.3) ciel.sol = [0.8, HZ * bor(0.72 - ((l ? Math.max(0, l.el) : 0) / 90) * 0.5, 0.2, 0.72)];
  }
  function fond(ms) {
    if (!ciel) heure();
    const C = compteR(),
      cible = C;
    rouge += (cible - rouge) * 0.06;
    if (!gl) {
      secours();
      return;
    }
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(prog.R, cv.width, cv.height);
    gl.uniform1f(prog.T, NEO.reduit ? 20 : (ms / 1000) % 3600);
    gl.uniform1f(prog.hz, HZ);
    gl.uniform1f(prog.vt, VT);
    gl.uniform1f(prog.nuit, ciel.nuit);
    gl.uniform1f(prog.rouge, rouge);
    gl.uniform2f(prog.sol, ciel.sol[0], ciel.sol[1]);
    gl.uniform1f(prog.lune, ciel.lune);
    gl.uniform1f(prog.phase, ciel.phase);
    ['cH', 'cB', 'cS', 'e1', 'e2', 'cF'].forEach((k, i) => gl.uniform3fv(prog[k], ciel.c[i]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const compteR = () => (V0 ? part(V0, U.prix) : 0);
  function secours() {
    // sans 3D : le même décor, peint à plat
    const c = cv.getContext('2d');
    if (!c) return;
    const w = cv.width,
      h = cv.height,
      q = (v, k) => 'rgb(' + v.map((x) => Math.round(bor(x * (k || 1), 0, 1) * 255)).join() + ')',
      de = (a, b, L) => {
        const g = c.createLinearGradient(0, a, 0, b);
        L.forEach((x, i) => g.addColorStop(i / (L.length - 1), x));
        c.fillStyle = g;
        c.fillRect(0, a, w, b - a + 1);
      };
    de(0, h * HZ, [q(ciel.c[0]), q(ciel.c[1])]);
    de(h * HZ, h * VT, [q(ciel.c[1], 0.8), q(ciel.c[3], 0.9)]);
    de(h * VT, h, [q(ciel.c[3], 0.85), q(ciel.c[4]), q(ciel.c[5])]);
    c.fillStyle = 'rgba(235,255,255,.85)';
    c.fillRect(0, h * VT - 1, w, 2);
  }

  /* ---------- la flotte ---------- */
  function dessinerBateau(voile, coque, lisere) {
    // un voilier, dessiné une fois, posé ensuite 120 fois
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 112;
    const g = c.getContext('2d');
    g.scale(2, 2);
    g.lineJoin = 'round';
    g.fillStyle = voile[0];
    g.beginPath();
    g.moveTo(25, 6);
    g.quadraticCurveTo(38, 20, 41, 38);
    g.lineTo(25, 38);
    g.closePath();
    g.fill();
    g.fillStyle = voile[1];
    g.beginPath();
    g.moveTo(21.5, 11);
    g.quadraticCurveTo(14, 24, 8, 38);
    g.lineTo(21.5, 38);
    g.closePath();
    g.fill();
    g.strokeStyle = coque;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(23.3, 4);
    g.lineTo(23.3, 42);
    g.stroke();
    g.fillStyle = coque;
    g.beginPath();
    g.moveTo(5, 41);
    g.lineTo(44, 41);
    g.quadraticCurveTo(40, 53, 30, 53);
    g.lineTo(16, 53);
    g.quadraticCurveTo(8, 52, 5, 41);
    g.closePath();
    g.fill();
    g.fillStyle = lisere;
    g.fillRect(6, 42.5, 37, 2.6);
    return c;
  }
  function lutins() {
    sprites = {
      passe: dessinerBateau(['#ffffff', '#cdf6ee'], '#0b3347', '#46f0d2'),
      lui: dessinerBateau(['#ff8d78', '#ffb09f'], '#8c2f22', '#ffd9cf'),
      deja: dessinerBateau(['#86a5b6', '#a3bfcd'], '#3b5566', '#9db6c6')
    };
  }
  const PALIERS = [
    [100, 50],
    [150, 50],
    [200, 50],
    [300, 100],
    [400, 100],
    [600, 200],
    [800, 200],
    [1200, 300],
    [1600, 400],
    [2400, 600],
    [3200, 800],
    [4800, 1200]
  ];
  function viserEchelle() {
    // l'échelle ne change que par paliers : l'ancre reste sous le doigt
    const T = Float64Array.from(V0).sort(),
      bas = Math.max(90, -(window.PREVOIR.quantile(T, 0.03) - U.prix) * 1.04, U.prix * 1.12),
      k = PALIERS.find((x) => x[0] >= bas) || PALIERS[PALIERS.length - 1];
    U.ech = k[0];
    U.pas = k[1];
    const H = Float64Array.from(V0, (v) => v - U.prix)
      .filter((v) => v > 0)
      .sort();
    U.large = H.length ? Math.max(30, window.PREVOIR.quantile(H, 0.75)) : 100; // les bateaux qui passent se répartissent jusqu'à l'horizon
  }
  const vitre = () => U.H * VT,
    profond = () => U.H * (1 - VT) - 22;
  const yDe = (v) =>
    v >= 0
      ? vitre() - (U.H * (VT - HZ) - 4) * (1 - Math.exp((-v * 1.5) / large))
      : vitre() + 8 + Math.min(1.02, -v / ech) * (profond() - 8);
  const taille = () => bor((U.L - 70) / 11.5, 21, 34);
  const onde = (x, t) => (Math.sin((x / U.H) * 9 + t * 1.1) + Math.sin((x / U.H) * 21 - t * 0.8) * 0.45) * 0.0042 * U.H;
  function places() {
    // le rang d'un bateau choisit sa place : deux soldes proches tombent loin l'un de l'autre
    const O = Array.from({length: S.n}, (_, q) => q).sort((a, b) => V0[a] - V0[b] || a - b);
    X = new Float64Array(S.n);
    O.forEach((q, r) => {
      X[q] = (0.31 + r * G) % 1;
    });
  }
  // à droite, la place de l'ancre reste libre sous l'eau
  const xDe = (q, v) => 16 + X[q] * (U.L - 42 - (v >= 0 ? 0 : 62 * Math.min(1, -v / (ech * 0.07))));
  function flotte(ms, dt) {
    if (!ctx || !U.L || !V0) return false;
    const c = ctx,
      t = NEO.reduit ? 20 : ms / 1000,
      k = NEO.reduit ? 1 : 1 - Math.exp(-dt * 7),
      montre = !NEO.pref.discret;
    let bouge = false;
    if (Math.abs(ech - U.ech) > 0.5) {
      ech += (U.ech - ech) * k;
      bouge = true;
    } else ech = U.ech;
    if (Math.abs(large - U.large) > 0.5) {
      large += (U.large - large) * k;
      bouge = true;
    } else large = U.large;
    c.setTransform(U.d, 0, 0, U.d, 0, 0);
    c.clearRect(0, 0, U.L, U.H);
    if (!cur || cur.length !== S.n) {
      cur = new Float64Array(S.n);
      for (let q = 0; q < S.n; q++) cur[q] = NEO.reduit ? V0[q] - U.prix : V0[q];
    }
    for (let q = 0; q < S.n; q++) {
      const v = V0[q] - U.prix,
        a = cur[q];
      if (Math.abs(v - a) > 0.4) {
        cur[q] += (v - a) * k;
        bouge = true;
      } else cur[q] = v;
      if (a >= 0 !== cur[q] >= 0 && ecla.length < 40) ecla.push({x: xDe(q, 0), t: ms, bas: cur[q] < 0});
    }
    if (Math.abs(anc - U.prix) > 0.4) {
      anc += (U.prix - anc) * (NEO.reduit ? 1 : 1 - Math.exp(-dt * 11));
      bouge = true;
    } else anc = U.prix;
    // la règle : à droite, sous la vitre
    c.font = '600 14px Instrument, system-ui, sans-serif';
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    const pasR = U.pas;
    const ecrit = (s, x, y, f) => {
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(2,20,36,.75)';
      c.strokeText(s, x, y);
      c.fillStyle = f || '#dcecf3';
      c.fillText(s, x, y);
    };
    c.fillStyle = 'rgba(255,255,255,.16)';
    for (let v = pasR; v <= ech + 1; v += pasR) {
      const y = yDe(-v);
      if (y < U.H - 8) c.fillRect(0, y, U.L, 1);
    }
    // les bateaux, du plus loin au plus près
    const O = Array.from({length: S.n}, (_, q) => q).sort(
        (a, b) => (cur[a] >= 0) - (cur[b] >= 0) || (cur[a] >= 0 ? cur[b] - cur[a] : ((a * G) % 1) - ((b * G) % 1))
      ),
      w0 = taille();
    O.forEach((q) => {
      const v = cur[q],
        x = xDe(q, v),
        y = yDe(v),
        h = (q * G) % 1,
        sel = q === U.sel;
      let w, ang, al, sp;
      if (v >= 0) {
        const d = (y - U.H * HZ) / (U.H * (VT - HZ));
        w = w0 * (0.34 + 0.78 * d);
        ang = Math.sin(t * 1.2 + q * 1.7) * 0.045;
        al = 0.62 + 0.38 * d;
        sp = sprites.passe;
      } else {
        const e = Math.min(1, -v / (ech * 0.12)),
          loin = 0.62 + 0.38 * h;
        w = w0 * (1 - 0.36 * e) * loin;
        ang = (h - 0.5) * 1.5 * e + Math.sin(t * 0.7 + q) * 0.05;
        al = V0[q] < 0 ? 0.42 + 0.3 * loin : 1;
        sp = V0[q] < 0 ? sprites.deja : sprites.lui;
      }
      const o = v >= 0 ? onde(x, t) * (y / vitre()) : Math.sin(t * 0.8 + q * 2.1) * 1.6,
        ht = (w * 56) / 48;
      c.save();
      c.translate(x, y + o);
      if (v >= 0) {
        c.globalAlpha = 0.2 * al;
        c.save();
        c.scale(1, -0.5);
        c.drawImage(sp, -w / 2, -ht * 0.95, w, ht);
        c.restore();
      }
      c.rotate(ang);
      c.globalAlpha = al;
      c.drawImage(sp, -w / 2, -ht * (v >= 0 ? 0.8 : 0.55), w, ht);
      if (v >= 0 && ciel && ciel.nuit > 0.4) {
        c.globalAlpha = 0.9 * al;
        const g = c.createRadialGradient(0, -ht * 0.76, 0, 0, -ht * 0.76, w * 0.34);
        g.addColorStop(0, 'rgba(255,226,150,.95)');
        g.addColorStop(0.25, 'rgba(255,206,110,.5)');
        g.addColorStop(1, 'rgba(255,190,90,0)');
        c.fillStyle = g;
        c.fillRect(-w, -ht * 1.2, 2 * w, ht);
      }
      if (sel) {
        c.globalAlpha = 1;
        c.rotate(-ang);
        c.strokeStyle = '#ffd36a';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(0, -ht * (v >= 0 ? 0.3 : 0), Math.max(17, w * 0.8), 0, 7);
        c.stroke();
      }
      c.restore();
    });
    // ce qui vient de passer la vitre : un rond d'écume, et des bulles pour ceux qui coulent
    // sans animation, la scène se dessine à l'instant zéro : une éclaboussure d'avant n'y a plus sa place
    ecla = ecla.filter((s) => ms >= s.t && ms - s.t < 1500);
    ecla.forEach((s) => {
      const a = (ms - s.t) / 1500,
        y = vitre();
      c.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - a)).toFixed(2) + ')';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(s.x, y, 5 + a * 26, 1.5 + a * 4, 0, 0, 7);
      c.stroke();
      if (s.bas)
        for (let i = 0; i < 5; i++) {
          const b = (a * 1.3 + i * 0.17) % 1;
          c.fillStyle = 'rgba(220,250,255,' + (0.7 * (1 - a)).toFixed(2) + ')';
          c.beginPath();
          c.arc(s.x + Math.sin(i * 7 + b * 6) * 6, y + 34 * (1 - b), 1 + (i % 3) * 0.8, 0, 7);
          c.fill();
        }
    });
    if (ecla.length) bouge = true;
    // l'ancre : le poids de ton achat
    const xa = U.L - 42,
      ya = Math.min(U.H - 26, vitre() + 8 + Math.min(1.02, anc / ech) * (profond() - 8)),
      y0 = vitre() - 10;
    c.strokeStyle = 'rgba(255,255,255,.85)';
    c.lineWidth = 2;
    c.setLineDash([5, 3]);
    c.beginPath();
    c.moveTo(xa, y0);
    c.lineTo(xa, ya - 13);
    c.stroke();
    c.setLineDash([]);
    c.save();
    c.translate(xa, ya);
    c.shadowColor = 'rgba(0,0,0,.45)';
    c.shadowBlur = 10;
    c.fillStyle = COULEUR[U.mot] || '#fff';
    c.beginPath();
    c.arc(0, 0, 21, 0, 7);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = '#04182b';
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, -8, 3, 0, 7);
    c.moveTo(0, -5);
    c.lineTo(0, 11);
    c.moveTo(-5, -1);
    c.lineTo(5, -1);
    c.moveTo(-9, 4);
    c.quadraticCurveTo(-7, 11, 0, 11);
    c.quadraticCurveTo(7, 11, 9, 4);
    c.stroke();
    c.restore();
    c.textAlign = 'center';
    if (ya < U.H - 48) ecrit(B().eur0(U.prix), xa, ya + 35, '#fff');
    c.textAlign = 'left';
    ecrit('0 €', 10, vitre() - 13, '#fff');
    if (montre)
      for (let v = pasR; v <= ech + 1; v += pasR) {
        const y = yDe(-v);
        if (y < U.H - 12) ecrit(B().eur0(-v), 10, y - 10);
      }
    return bouge;
  }
  function image(ms) {
    boucle = 0;
    const n = U.visible && NEO.espace === 'maintenant' && !document.hidden;
    if (!n) return;
    const dt = Math.min(0.05, (ms - dernier) / 1000 || 0.016);
    if (ms - dernier >= 15) {
      dernier = ms;
      fond(ms);
      if (!flotte(ms, dt) && NEO.reduit) return;
    }
    boucle = requestAnimationFrame(image);
  }
  function veiller() {
    if (!boucle && U.visible && NEO.espace === 'maintenant' && !document.hidden) {
      dernier = performance.now() - 16;
      boucle = requestAnimationFrame(image);
    }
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
      return NEO.bloc('Je le prends ?', '', NEO.sansSolde('Je ne peux pas te le dire.'));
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
      gl = null;
      ctx = null;
      cur = null;
      const m = NEO.ls(CLE);
      if (m && m.prix > 0 && !U.mien) {
        U.prix = m.prix;
        U.nom = m.nom || '';
        U.mien = !!U.nom || U.prix !== 50; // le premier prix n'est qu'un exemple, et la carte le dit
      }
      n.innerHTML =
        '<div class="n-carte u-carte"><header><h2>Je le prends ?</h2></header>' +
        '<div class="u-g"><div class="u-c1"><div class="u-scene" id="u-scene"><canvas id="u-fond" aria-hidden="true"></canvas><canvas id="u-flotte" aria-hidden="true"></canvas>' +
        '<div class="u-haut"><p class="u-ex" id="u-ex"></p><label class="u-prix"><span class="u-sr">Prix, en euros</span><span class="u-boite"><i id="u-miroir" aria-hidden="true"></i><input id="u-prix" type="text" inputmode="decimal" autocomplete="off" maxlength="7" aria-label="Prix, en euros"></span><b aria-hidden="true">€</b></label><p class="u-mot" id="u-mot" aria-live="polite"></p><p class="u-phrase" id="u-phrase"></p></div>' +
        '<button type="button" class="u-ancre" id="u-ancre" role="slider" aria-label="L\'ancre : tire pour changer le prix" aria-valuemin="1" aria-valuemax="' +
        PRIX_MAX +
        '"></button></div>' +
        '<div class="u-leg" id="u-leg"></div><div class="u-bat" id="u-bat"></div></div>' +
        '<div class="u-c5" id="u-passe"></div>' +
        ACTIONS +
        '</div><div class="u-d"><div class="u-c2"><div class="u-bloc"><input type="range" id="u-gl" min="0" max="1000" step="1" aria-label="Prix"><div class="d-pre u-pre" id="u-pre"></div></div><div class="w-duree u-quand" id="u-quand" role="group" aria-label="Quand"></div><p class="u-conseil" id="u-conseil"></p><div class="d-boutons" id="u-essai"></div></div>' +
        '<div class="u-c3"><h3>Le prix contre ton rythme</h3><p class="n-note" id="u-lit"></p><div class="u-plan" id="u-plan" tabindex="0" role="slider" aria-label="Dépense par jour" aria-valuemin="0"></div><p class="u-cle"><span><i style="background:#46f0d2"></i>sans danger</span><span><i style="background:#ffd36a"></i>juste</span><span><i style="background:#ff8d78"></i>trop risqué</span></p></div>' +
        '<div class="u-c4"><h3>Ce que ça change</h3><div id="u-change"></div></div></div></div>';
      cv = $('u-fond');
      tr = $('u-flotte');
      try {
        if (!initGL()) gl = null;
      } catch (q) {
        console.warn(q.message);
        gl = null;
        cv.replaceWith(cv.cloneNode());
        cv = $('u-fond');
      }
      if (gl) {
        cv.addEventListener('webglcontextlost', (ev) => ev.preventDefault());
        cv.addEventListener('webglcontextrestored', () => {
          try {
            initGL();
          } catch (q) {
            gl = null;
          }
        });
      }
      ctx = tr.getContext('2d');
      if (!sprites) lutins();
      gestes();
      if ('IntersectionObserver' in window)
        new IntersectionObserver(
          (L) => {
            U.visible = L[L.length - 1].isIntersecting;
            if (U.visible) heure();
            veiller();
          },
          {rootMargin: '40px'}
        ).observe($('u-scene'));
      else U.visible = true;
      if ('ResizeObserver' in window)
        new ResizeObserver(() => {
          mesurer();
          plan();
          if (NEO.reduit) {
            fond(0);
            flotte(0, 1);
          }
        }).observe($('u-scene'));
    }
    if (M0 !== NEO.M) {
      M0 = NEO.M;
      per = periodes();
      U.quand = Math.min(U.quand, per.length - 1);
      U.sel = null;
      front = null;
      X = null;
      cur = null;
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
    ech = U.ech;
    large = U.large;
    veiller();
  }
  function mesurer() {
    const z = $('u-scene');
    if (!z || !z.clientWidth || !z.clientHeight) return;
    U.L = z.clientWidth;
    U.H = z.clientHeight;
    U.d = Math.min(devicePixelRatio || 1, 2);
    const k = gl ? Math.min(devicePixelRatio || 1, 1.25) : 1,
      w = Math.round(U.L * k),
      h = Math.round(U.H * k),
      w2 = Math.round(U.L * U.d),
      h2 = Math.round(U.H * U.d);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    if (tr.width !== w2 || tr.height !== h2) {
      tr.width = w2;
      tr.height = h2;
    }
  }
  let lent = 0;
  function tout() {
    V0 = creux(per[U.quand], U.f);
    if (!X) places();
    viserEchelle();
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
    $('u-bat').innerHTML = bateau();
    const g = $('u-gl'),
      i = Math.round(dePrix(U.prix) * 1000);
    if (+g.value !== i && document.activeElement !== g) g.value = i;
    g.setAttribute('aria-valuetext', b.eur(U.prix));
    g.style.setProperty('--k', i / 10 + '%');
    const an = $('u-ancre');
    an.setAttribute('aria-valuenow', U.prix);
    an.setAttribute('aria-valuetext', b.eur(U.prix));
    placerAncre();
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
    if (NEO.reduit && U.L) {
      fond(0);
      flotte(0, 1);
    }
  }
  function placerAncre() {
    const an = $('u-ancre');
    if (an && U.H) an.style.top = Math.min(U.H - 26, vitre() + 8 + Math.min(1.02, U.prix / U.ech) * (profond() - 8)) + 'px';
  }
  function regler(o) {
    if (o.prix != null) U.prix = bor(B().r2(o.prix), 1, PRIX_MAX);
    if (o.prix != null || o.nom) U.mien = true;
    if (o.nom != null) U.nom = o.nom;
    if (o.f != null) U.f = bor(o.f, 0, 3);
    if (o.quand != null) U.quand = Math.max(0, per.length ? Math.min(o.quand, per.length - 1) : o.quand);
    if (el && el._pret && S) {
      tout();
      veiller();
    }
  }

  /* ---------- les gestes ---------- */
  function gestes() {
    const ip = $('u-prix'),
      g = $('u-gl'),
      an = $('u-ancre'),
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
      tire = {y: ev.clientY, p: U.prix, e: U.ech};
      an.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    });
    an.addEventListener('pointermove', (ev) => {
      if (!tire) return;
      if (U.ech !== tire.e) tire = {y: ev.clientY, p: U.prix, e: U.ech};
      const v = tire.p + ((ev.clientY - tire.y) / (profond() - 8)) * U.ech;
      regler({prix: Math.max(1, v < 100 ? Math.round(v) : Math.round(v / 5) * 5), nom: ''});
    });
    ['pointerup', 'pointercancel'].forEach((k) =>
      an.addEventListener(k, () => {
        tire = null;
      })
    );
    an.addEventListener('keydown', (ev) => {
      const p = U.prix < 100 ? 5 : 20,
        d = {ArrowDown: p, ArrowRight: p, ArrowUp: -p, ArrowLeft: -p, PageDown: p * 5, PageUp: -p * 5}[ev.key];
      if (d) {
        ev.preventDefault();
        ev.stopPropagation();
        regler({prix: Math.max(1, U.prix + d), nom: ''});
      }
    });
    z.addEventListener('click', (ev) => {
      // toucher un bateau
      if (ev.target.closest('.u-prix,.u-ancre')) return;
      const r = z.getBoundingClientRect(),
        px = ev.clientX - r.left,
        py = ev.clientY - r.top;
      let m = 30,
        k = null;
      for (let q = 0; q < S.n; q++) {
        const v = V0[q] - U.prix,
          d = Math.hypot(xDe(q, v) - px, yDe(v) - (v >= 0 ? 7 : 0) - py);
        if (d < m) {
          m = d;
          k = q;
        }
      }
      U.sel = k === U.sel ? null : k;
      $('u-bat').innerHTML = bateau();
      veiller();
      if (NEO.reduit) flotte(0, 1);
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
    compte: () => compte(),
    pareils: () => pareils(),
    plafond: (k, f) => plafond(creux(per[k || 0], f == null ? 1 : f), B().SUR),
    periodes: () => per,
    image: (ms) => {
      fond(ms);
      cur = null;
      flotte(ms, 1);
    }
  };
})();
