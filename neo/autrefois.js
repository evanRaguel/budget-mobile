'use strict';
/* « Et si tu avais… » : l'écran du passé rejoué. Deux vies partent du même jour : la tienne et celle où tu aurais suivi
   une autre règle. Entre les deux, une corde par achat que l'autre toi n'a pas fait. Le calcul est dans moteur/autrefois.js ;
   ici on lit tes phrases, on dessine, et on dit ce que ça change. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    A = window.AUTREFOIS,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const NB = '\u00a0',
    e = (s) => B().esc(s),
    bor = (v, a, z) => Math.min(z, Math.max(a, v)),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    PC = (c, o) => P(c / 100, o);
  const pile = (v) => (Math.abs(v % 1) > 0.004 ? P(v) : P0(v)),
    nu = (v) => (Math.abs(v % 1) > 0.004 ? B().eur(v) : B().eur0(v));
  const cadre = (o) =>
    Object.assign(
      {
        q: null,
        s0: '',
        per: [],
        ents: [],
        mots: [],
        min: null,
        max: null,
        prix: null,
        wd: null,
        par: null,
        type: null,
        enLigne: false,
        n: null,
        sens: null
      },
      o
    );

  /* ---------- 1. le passé, prêt à être rejoué ---------- */
  let prep = null;
  function taux() {
    // les taux relevés par ton agent, et ceux écrits dans le moteur s'il n'a pas pu les lire
    const x = (NEO.M.D.mesures || []).find((m) => m.id === 'livret-a'),
      H = x && Array.isArray(x.histoire) ? x.histoire : [];
    const L = H.filter((h) => h.du && h.v > 0).map((h) => [h.du, h.v / 100]);
    return L.length && L[0][0] <= '2023-12-01' ? L : A.TAUX;
  }
  function passe() {
    const X = NEO.base(NEO.M),
      T = NEO.T;
    if (prep && prep.X === X && prep.T === T) return prep;
    const L = X.L,
      j0 = L.reduce((m, x) => Math.min(m, T.idx(x.date)), T.auj);
    const items = L.map((x) => ({i: x.i, j: T.idx(x.date), mois: x.mois, v: x.v, k: x.k, type: x.type, lib: x.o.libelle}));
    const Q = A.preparer({A: T.A, j0, auj: T.auj, iso: (j) => T.date(j), L: items, taux: taux()});
    prep = {X, T, P: Q, L, par: new Map(L.map((x) => [x.i, x])), S: new Map()};
    return prep;
  }
  const PAYE = /^(?:Revenus|Salaire)$/;
  function viser(r) {
    // les opérations qu'une règle touche
    const p = passe(),
      k = r.t + (r.recu ? 'r' : '') + (r.paye ? 'p' : '') + JSON.stringify(r.f || 0);
    if (p.S.has(k)) return p.S.get(k);
    let L = null;
    if (r.t === 'paye' || r.paye) L = p.L.filter((x) => x.v > 0 && PAYE.test(x.cat));
    else if (/^(?:moins|plafond|ote)$/.test(r.t)) {
      const f = cadre(Object.assign({m: 'depense'}, r.f)),
        nomme = f.ents.length || f.mots.length || f.type || f.enLigne;
      L = C.filtrer(f, null).filter((x) =>
        r.recu ? x.k === 'revenu' : x.k === 'depense' || x.k === 'rembachat' || (nomme && x.k === 'projet')
      );
    }
    const S = L && new Set(L.map((x) => x.i));
    p.S.set(k, S);
    return S;
  }
  const compiler = (R) => R.map((r) => Object.assign({}, r, {S: viser(r)}));
  const rejouer = (R, o) => A.rejouer(passe().P, compiler(R), o);

  /* ---------- 2. dire une règle ---------- */
  const parU = (r) => ({semaine: ' par semaine', jour: ' par jour'})[r.u || r.par] || ' par mois';
  const anDe = (d) => B().fj(d) + ' ' + d.slice(0, 4),
    jourDe = (k) => anDe(passe().P.J[k].iso);
  const part = (r) => (r.pc >= 100 ? '' : r.pc === 50 ? 'deux fois moins' : Math.round(r.pc) + NB + '% de moins');
  const DIT = {
    // la règle en entier, après « Et si »
    moins: (r) =>
      (r.recu
        ? r.pc >= 100
          ? "tu n'avais <b>rien reçu</b> "
          : 'tu avais reçu <b>' + part(r) + '</b> '
        : r.pc >= 100
          ? "tu n'avais <b>rien dépensé</b> "
          : 'tu avais dépensé <b>' + part(r) + '</b> ') + (r.su || ''),
    plafond: (r) => "tu n'avais jamais dépassé <b>" + pile(r.max) + parU(r) + '</b> ' + (r.su || ''),
    ote: (r) => 'tu avais dépensé <b>' + pile(r.v) + ' de moins' + parU(r) + '</b> ' + (r.su || ''),
    avance: (r) => 'tu avais eu <b>' + pile(r.v) + " d'avance</b>",
    une: (r) =>
      (r.v < 0 ? 'tu avais dépensé <b>' + pile(-r.v) + ' de plus</b> le ' : 'tu avais eu <b>' + pile(r.v) + ' de plus</b> le ') + anDe(r.d),
    gain: (r) => (r.v < 0 ? 'tu avais dépensé <b>' + pile(-r.v) : 'tu avais gagné <b>' + pile(r.v)) + ' de plus' + parU(r) + '</b>',
    paye: (r) => 'ta paye avait été de <b>' + pile(r.v) + ' par mois</b>',
    cote: (r) =>
      r.par === 'arrondi'
        ? "tu avais gardé <b>l'arrondi à l'euro du dessus</b> de chaque paiement"
        : r.par === 'entree'
          ? 'tu avais mis de côté <b>' + r.pc + NB + '% de chaque ' + (r.paye ? 'paye' : 'rentrée') + '</b>'
          : 'tu avais mis <b>' +
            pile(r.v) +
            ' de côté</b> ' +
            (r.par === 'une' ? 'le ' + anDe(r.d) : {semaine: 'chaque semaine', jour: 'chaque jour'}[r.par] || 'chaque mois')
  };
  const COURT = {
    // la même, en étiquette
    moins: (r) => (r.recu ? 'Sans rien recevoir ' : r.pc >= 100 ? 'Rien ' : maj(part(r)) + ' ') + (r.su || 'en tout'),
    plafond: (r) => nu(r.max) + parU(r) + ' au plus ' + (r.su || 'en tout'),
    ote: (r) => nu(r.v) + ' de moins' + parU(r) + ' ' + (r.su || ''),
    avance: (r) => nu(r.v) + " d'avance au départ",
    une: (r) => nu(Math.abs(r.v)) + (r.v < 0 ? ' dépensés le ' : ' de plus le ') + anDe(r.d),
    gain: (r) => (r.v < 0 ? nu(-r.v) + ' dépensés en plus' : nu(r.v) + ' de plus') + parU(r),
    paye: (r) => 'Une paye de ' + nu(r.v) + ' par mois',
    cote: (r) =>
      r.par === 'arrondi'
        ? "L'arrondi à l'euro, de côté"
        : r.par === 'entree'
          ? r.pc + NB + '% de chaque ' + (r.paye ? 'paye' : 'rentrée') + ', de côté'
          : nu(r.v) + ' de côté ' + (r.par === 'une' ? 'le ' + anDe(r.d) : parU(r).trim())
  };
  const CLAIR = {'&#39;': "'", '&quot;': '"', '&lt;': '<', '&gt;': '>', '&amp;': '&'};
  const court = (r) =>
      COURT[r.t](r)
        .replace(/<[^>]+>/g, '')
        .replace(/&(?:#39|quot|lt|gt|amp);/g, (m) => CLAIR[m])
        .trim(), // du texte nu : à protéger avant l'écran
    quand = (r) => (r.nomPer ? ' ' + r.nomPer : '');
  const question = (R) => 'Et si ' + R.map((r) => DIT[r.t](r).trim() + quand(r)).join(', et si ') + NB + '?';

  /* ---------- 3. ce que l'autre toi raconte ---------- */
  function faits(R, regles) {
    const p = passe(),
      b = B(),
      L = [],
      n = p.P.n,
      sem = n / 7,
      depense = R.touches.filter((t) => t.y.c < 0).reduce((s, t) => s + t.s, 0);
    L.push(['Jours sous zéro', String(R.zero.apres), 'au lieu de ' + R.zero.avant, R.zero.apres > R.zero.avant ? 'n-alerte' : '']);
    L.push(
      R.frais.n
        ? ['Frais évités', PC(R.frais.c), b.plural(R.frais.n, 'frais de découvert', 'frais de découvert')]
        : ['Frais évités', PC(0), 'aucun des ' + p.P.frais.prouves + ' frais de découvert']
    );
    L.push(['Au plus bas', PC(R.bas.apres.c), 'au lieu de ' + PC(R.bas.avant.c), R.bas.apres.c < R.bas.avant.c ? 'n-alerte' : '']);
    if (R.verse > 0 && !regles.some((r) => r.meme)) {
      const M = rejouer(regles.map((r) => (r.t === 'cote' ? Object.assign({}, r, {meme: 1}) : r)));
      L.push([
        'Sans dépenser moins',
        PC(M.gain, {signe: 1}),
        M.reprises.n ? 'tu aurais repris dedans ' + b.plural(M.reprises.n, 'fois', 'fois') : 'le même argent, rangé ailleurs'
      ]);
      if (R.interets.credites + R.interets.aVenir > 0)
        L.push(['Intérêts du livret', PC(R.interets.credites), PC(R.interets.aVenir, {signe: 1}) + ' le 31 décembre']);
    } else if (depense > 0) {
      const V = rejouer(regles, {livret: true}),
        i = V.interets.credites + V.interets.aVenir;
      if (i > 0) L.push(['Posé sur un livret A', PC(i, {signe: 1}), "d'intérêts en plus"]);
      L.push(["L'effort", PC(depense / sem), 'de moins par semaine']);
    }
    return L;
  }
  function bilan(R) {
    // la phrase qui résume, en clair
    const a = PC(passe().P.A[passe().P.n - 1]),
      t = PC(R.total);
    return (
      (Math.abs(R.gain) < 1
        ? "Tu aurais <b>exactement pareil</b> aujourd'hui : " + a
        : 'Tu aurais <b>' + t + "</b> aujourd'hui, au lieu de " + a) +
      (R.pot > 0 ? ', dont ' + PC(R.pot) + ' sur un livret A' : '') +
      '.'
    );
  }
  function preuves(R, regles) {
    // d'où viennent les euros
    const b = B(),
      L = [],
      F = passe().P.frais,
      vus = R.touches.length;
    if (vus)
      L.push(
        b.plural(
          vus,
          regles.some((r) => r.pc < 100 || r.t !== 'moins') ? 'opération réduite' : 'opération en moins',
          regles.some((r) => r.pc < 100 || r.t !== 'moins') ? 'opérations réduites' : 'opérations en moins'
        ) + ", une par une. Le reste de ta vie n'a pas bougé."
      );
    if (R.frais.n)
      L.push(
        "Un frais de découvert n'existe plus quand le compte rejoué est au-dessus de zéro ce jour-là. Tes " +
          F.prouves +
          ' frais sont tous tombés un jour sous zéro.'
      );
    if (regles.some((r) => r.t === 'cote' && !r.meme))
      L.push("Ici, l'argent mis de côté n'est pas dépensé ailleurs. Quand le compte manque, l'autre toi reprend dans son livret.");
    if (R.zero.apres > R.zero.avant) L.push('La banque aurait sans doute ajouté des frais : je ne les invente pas.');
    return L;
  }
  function vignette(R, w, h) {
    // le dessin fixe des deux vies, pour une réponse ou un bloc
    const Q = passe().P,
      n = Q.n,
      pas = Math.max(1, Math.floor(n / 190)),
      lo = Math.min(0, ...Q.A, ...R.T),
      hi = Math.max(...Q.A, ...R.T, 1);
    const X = (k) => ((k / (n - 1)) * w).toFixed(1),
      Y = (c) => (h - 4 - ((c - lo) / (hi - lo)) * (h - 10)).toFixed(1),
      a = [],
      t = [];
    for (let k = 0; k < n; k += pas) {
      a.push(X(k) + ' ' + Y(Q.A[k]));
      t.push(X(k) + ' ' + Y(R.T[k]));
    }
    a.push(X(n - 1) + ' ' + Y(Q.A[n - 1]));
    t.push(X(n - 1) + ' ' + Y(R.T[n - 1]));
    const c = R.gain < 0 ? '#ff8d78' : '#ffd36a';
    return (
      '<svg class="au-vig" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" preserveAspectRatio="none" role="img" aria-label="Ton compte et celui de l\'autre toi, de 2023 à aujourd\'hui">' +
      '<path d="M' +
      t.join('L') +
      'L' +
      a.slice().reverse().join('L') +
      'Z" fill="' +
      c +
      '" fill-opacity=".2"/><path d="M0 ' +
      Y(0) +
      'H' +
      w +
      '" stroke="#b2e4fa" stroke-opacity=".3" vector-effect="non-scaling-stroke"/>' +
      '<path d="M' +
      a.join('L') +
      '" fill="none" stroke="#b4b0c6" stroke-width="1.4" vector-effect="non-scaling-stroke"/><path d="M' +
      t.join('L') +
      '" fill="none" stroke="' +
      c +
      '" stroke-width="2.2" vector-effect="non-scaling-stroke"/></svg>'
    );
  }
  const legende =
    '<p class="au-leg"><span><i style="background:#b4b0c6"></i>Toi</span><span><i style="background:#ffd36a"></i>L\'autre toi</span></p>';

  /* ---------- 4. des règles toutes prêtes ---------- */
  let props = null;

  function idees() {
    // calculées sur tes opérations, jamais sur ce que tu tiens à garder
    if (props && props.M === NEO.M && props.X === passe().X) return props.L;
    const b = B(),
      M = NEO.M,
      p = passe(),
      garde = ((M.profil || {}).intouchables || []).map((t) => NEO.plat(String(t)).trim().split(' ')[0]).filter(Boolean),
      tabou = (c) => garde.some((w) => (' ' + NEO.plat(c) + ' ').includes(' ' + w));
    const G = {};
    p.L.forEach((x) => {
      if (x.k === 'depense' || x.k === 'rembachat') G[x.cat] = (G[x.cat] || 0) - x.v;
    });
    const plaisirs = Object.keys(G).filter((c) => b.groupOf(c).nom === 'Plaisirs' && !tabou(c)),
      cat = (c) => ({f: {ents: [{t: 'cat', v: [c], nom: c}]}, su: C.sujet(cadre({m: 'depense', ents: [{t: 'cat', v: [c]}]}))});
    const L = [],
      m = A.matelas(p.P);
    if (m.n) L.push({t: 'avance', v: m.c / 100});
    plaisirs
      .concat(Object.keys(G).filter((c) => /^Abonnements/.test(c)))
      .filter((c) => G[c] > 150)
      .forEach((c) => L.push(Object.assign({t: 'moins', pc: 50}, cat(c))));
    L.push({
      t: 'moins',
      pc: 100,
      su: 'en plaisirs de plus de ' + P0(50) + ', sorties à part',
      f: {ents: [{t: 'cat', v: plaisirs, nom: 'Plaisirs'}], min: 50}
    });
    L.push({t: 'cote', par: 'entree', pc: 10}, {t: 'cote', par: 'arrondi'});
    const R = L.map((r) => ({r, g: rejouer([r]).gain})),
      un = R[0] && R[0].r.t === 'avance' ? [R[0]] : [];
    props = {M, X: p.X, L: un.concat(R.filter((x) => x !== un[0] && x.g > 0).sort((x, y) => y.g - x.g))};
    return props.L;
  }

  /* ---------- 5. comprendre une phrase ---------- */
  const AUX = '(?:avais|avait|etais|etait|aurais)',
    ENTRE =
      '(?:(?:pas|jamais|rien|plus|toujours|tout|toute|moins|mieux|vraiment|juste|seulement|bien|deja|plutot|un|peu|beaucoup|fois|moitie|deux|trois|quatre|\\d+(?:\\.\\d+)?|pourcent|euros|par|mois|semaine|chaque|completement|totalement|carrement|directement|enfin|aussi|au|maximum) )*';
  const VERBES = {
    cote: 'mis|epargne|economise|place|garde|conserve|verse|bloque|vire',
    gagne: 'gagne|touche|recu|eu|percu|encaisse|travaille|bosse',
    stop: 'arrete|stoppe|supprime|resilie|coupe|evite|saute|annule|zappe|renonce|quitte|laisse',
    limite: 'limite|plafonne|depasse|bloque|restreint|tenu',
    arrondi: 'arrondi',
    achat: 'achete|commande|offert|pris|loue|craque',
    aide: 'aide|soutenu|depanne|donne|prete|envoye|verse',
    autre: 'ete|commence|fait|vecu|passe|change|demenage|reste|appris|investi|joue|eteint|suivi|respecte|divise|reduit|baisse|diminue',
    depense:
      'depense|mange|paye|paie|fume|bu|roule|conduit|voyage|sorti|claque|utilise|consomme|mis|parti|parie|dine|dejeune|grignote|gaspille'
  };
  const PARTI = Object.keys(VERBES)
    .map((k) => VERBES[k])
    .join('|');
  const PASSE = new RegExp(
    ' (?:si|imagine|imaginons|suppose|mettons|disons|que)(?: que)? (?:(?:je|j|on|tu|elle|ma mere|maman|ma famille|mes parents|la caf|la banque|chaque \\w+|mes \\w+|tous mes \\w+|ma paye|ma paie|mon salaire) )?(?:(?:n|ne|m|me|l|les|la|le|y|en|t|te|s|se) ){0,3}' +
      AUX +
      ' ' +
      ENTRE +
      '(' +
      PARTI +
      ')(?:e|s|es)? '
  );
  const SANS =
    / (?:j aurais|on aurait|aurais je|il me resterait|je serais a)\b.* sans (?!rien|compter|probleme|toucher|depenser\b)| sans (?!rien|compter)(?!.*\b(?:jusqu|avant la paye|d ici|fin du mois)\b).* (?:j aurais|aurais je|il me resterait|je serais a) /;
  const REJOUE =
    / (?:rejoue|rejouer|refais|refaire|remonte|recommence) (?:moi )?(?:mes|mon|le|les|ma|ces|tout) (?:\w+ ){0,3}(?:sans|avec|en) /;
  const MATELAS =
    / (?:quelle?|combien (?:de |d )?|de quelle|de combien (?:de |d )?)(?:\w+ ){0,4}(?:avance|marge|matelas|coussin|reserve|reserves)(?= ).*\b(?:decouvert|decouverts|zero|negatif|rouge|faut|falla\w*|fallu|manqu\w*|aurait|aurais|garder|besoin|frais)\b| combien (?:il )?(?:me |m )(?:manquait|a manque|aurait fallu|fallait)\b.*\b(?:decouvert|decouverts|zero|negatif|rouge|frais)\b/;
  const COURS =
    /\b(?:bitcoin\w*|btc|ethereum|crypto\w*|bourse|actions?|etf|cac|nasdaq|or physique|lingot\w*|immobilier|scpi|trading|forex|invest\w*)\b/;
  const UNITE = / (?:(?:par|chaque|tous les|toutes les|a la|au|la|le) )(mois|semaines?|jours?|an|ans|annees?)(?= )/;
  const parMois = (v, u) =>
    B().r2(!u || /^mois/.test(u) ? v : /^sem/.test(u) ? (v * 52) / 12 : /^jour/.test(u) ? (v * 365.25) / 12 : v / 12);
  const VERBE_DIT = [
    [/ (?:fume|clope)(?= )/, 'tabac'],
    [/ (?:mange|dine|dejeune)(?: \w+){0,2}? (?:dehors|au resto\w*|au fast food|a l exterieur)(?= )/, 'restauration rapide'],
    [/ (?:roule|conduit)(?= )/, 'essence'],
    [/ (?:sorti|sortie)s?(?= )/, 'sorties'],
    [/ voyage(?= )/, 'voyages'],
    [/ joue (?:au loto|au casino|aux paris|a des paris|en ligne au poker)(?= )/, 'jeux d argent'],
    [/ joue(?= )/, 'jeux video']
  ];
  const VIDE =
    / (?:combien|aurais je|j aurais|j en serais|je serais|a combien|ou|ouu|sur mon compte|sur le compte|en banque|aujourd hui|maintenant|actuellement|de cote|et|si|que|imagine|moins|plus|de moins|de plus|en moins|en plus|maximum|max|seulement|juste|du tout|completement|totalement|au total|en tout|quoi|donc|alors|stp|svp|sans|par (?:deux|trois|quatre|2|3|4)|ca (?:ferait|donnerait|fait|donne)|qu est ce que|la moitie|moitie|(?:deux |trois )?(?:tiers|quarts?)|divise|reduit|fois|pourcent|euros?|jamais|pas|rien|toujours|tout|trop|autant|de|du|des|d|a|mes|mon|ma|mis|depense|depenses|depenser|achete|acheter|achats?|fait|ete|eu|j|je|n|ne|m|me|on|tu|avais|avait|etais|etait|aurais)(?= )/g;

  function partDe(s) {
    // « deux fois moins », « 30 % de », « rien »
    let m;
    if ((m = s.match(/ (\d+(?:\.\d+)?) pourcent /))) return bor(+m[1], 1, 100);
    if (/ (?:deux|2) fois moins | (?:la )?moitie | divis\w* (?:\w+ ){0,4}par (?:deux|2) /.test(s)) return 50;
    if (/ (?:trois|3) fois moins | divis\w* (?:\w+ ){0,4}par (?:trois|3) /.test(s)) return 200 / 3;
    if (/ (?:quatre|4) fois moins | (?:trois quarts?) | divis\w* (?:\w+ ){0,4}par (?:quatre|4) /.test(s)) return 75;
    if (/ (?:deux|2) tiers /.test(s)) return 200 / 3;
    if (/ un tiers (?:de |en )?moins | (?:d )?un tiers /.test(s)) return 100 / 3;
    if (/ un quart (?:de |en )?moins | (?:d )?un quart /.test(s)) return 25;
    return 0;
  }
  const ABOS = () =>
    Array.from(new Set((NEO.M.rec || []).map((r) => r.cat))).filter((c) => !/^Frais/.test(c) && passe().L.some((x) => x.cat === c));
  function cible(o, recu, borne) {
    // « au mcdo le dimanche » : les mêmes mots que pour toutes les autres questions
    let s = ' ' + o.trim() + ' ';
    for (let i = 0; i < 3; i++) s = s.replace(VIDE, ' ').replace(/ +/g, ' ');
    if (!s.trim() && !borne) return {f: null, su: ''};
    if (/^ (?:abonnements?|prelevements? reguliers?) $/.test(s)) {
      const L = ABOS();
      return L.length
        ? {f: {ents: [{t: 'cat', v: L, nom: 'Tes abonnements'}]}, su: 'pour tes abonnements (' + L.map(e).join(', ') + ')'}
        : {rate: 'abonnements'};
    }
    // « tel » : un filtre à lire, pas une question posée ; aucune tournure toute faite ne doit la prendre
    const c = C.comprendre('combien j ai ' + (recu ? 'recu ' : 'depense ') + (s.trim() + (borne || '')).trim(), null, {tel: 1});
    const dit = c && (c.ents.length || c.mots.length || c.min != null || c.max != null || c.wd || c.type || c.enLigne || c.prix != null);
    if (!dit) return {rate: s.trim()};
    const f = {
      ents: c.ents.map((x) => Object.assign({t: x.t, v: x.v, nom: C.nomEnt(x)}, x.etroit ? {etroit: x.etroit} : null)),
      mots: c.mots
    };
    ['min', 'max', 'prix', 'wd', 'type', 'enLigne'].forEach((k) => {
      if (c[k] != null && c[k] !== false) f[k] = c[k];
    });
    return {f, su: C.sujet(Object.assign({}, c, {m: 'depense'}), recu)};
  }
  const VERBE = new RegExp(' (?:' + PARTI + ')(?:e|s|es)?(?= )'),
    VERBES_TOUS = new RegExp(VERBE.source, 'g');
  const HAUT = / (?:a )?(?:de )?(?:plus de|au dessus de|superieure?s? a|depassant) (\d+(?:\.\d+)?)(?: euros)?(?= )/,
    BASSE = / (?:a )?(?:de )?(?:moins de|en dessous de|inferieure?s? a) (\d+(?:\.\d+)?)(?: euros)?(?= )/;
  function lireCote(o) {
    // « 50 € par mois de côté », « 10 % de chaque paye »
    if (o.neg) return null;
    if (o.pc)
      return {t: 'cote', par: 'entree', pc: Math.min(100, Math.round(o.pc)), paye: / (?:paye|paie|salaire)s? /.test(o.s) ? 1 : undefined};
    if (!o.m) return {demande: 'cote'};
    if (!o.u) return {t: 'cote', par: 'une', v: o.m, d: o.date};
    const par = o.u === 'an' ? 'mois' : o.u;
    return {t: 'cote', par, v: o.u === 'an' ? parMois(o.m, 'an') : o.m};
  }
  function lirePlafond(o) {
    // « pas plus de 60 € par mois en resto »
    if (!o.m || !/^(?:mois|semaine)$/.test(o.u || '')) return {demande: 'plafond'};
    const q = cible(
      o.reste
        .replace(/ (?:limite|plafonne|depasse|bloque|restreint|tenu)e?s?(?= )/g, ' ')
        .replace(/ (?:pas plus|au plus)(?= )/g, ' ')
        .replace(VERBES_TOUS, ' ')
    );
    return q.rate ? {rate: q.rate} : {t: 'plafond', max: o.m, u: o.u === 'semaine' ? 'semaine' : undefined, f: q.f, su: q.su};
  }
  function lireRentree(o) {
    // « 100 € de plus par mois », « 1 000 € par mois », « 500 € en mars », « sans l'aide de mes parents »
    if (o.neg) {
      const mere = / (?:ma mere|maman) /.test(o.s),
        q = cible(
          o.reste
            .replace(new RegExp(' (?:' + VERBES.aide + '|' + VERBES.gagne + ')e?s?(?= )', 'g'), ' ')
            .replace(/ (?:ma mere|maman) /, ' ') + (mere ? 'de ma mere ' : ''),
          true
        );
      return q.f ? {t: 'moins', pc: 100, recu: 1, f: q.f, su: q.su} : {rate: q.rate || 'cette aide'};
    }
    if (!o.m) return {demande: 'gain'};
    if (o.u)
      return o.plus
        ? {t: 'gain', v: o.u === 'an' ? parMois(o.m, 'an') : o.m, u: /^(?:semaine|jour)$/.test(o.u) ? o.u : undefined}
        : {t: 'paye', v: parMois(o.m, o.u)};
    return o.date ? {t: 'une', v: o.m, d: o.date} : {t: 'avance', v: o.m};
  }
  function lireDepense(o) {
    // tout le reste parle de dépenses
    let mot = '';
    for (const [re, w] of VERBE_DIT)
      if (re.test(o.s)) {
        mot = ' ' + w + ' ';
        o.reste = o.reste.replace(re, ' ');
        break;
      }
    const net = (t) => t.replace(VERBES_TOUS, ' ') + mot,
      haut = o.s.match(HAUT),
      bas = o.s.match(BASSE),
      borne = haut || bas;
    if (o.m && !borne && !o.neg && (o.moins || o.plus)) {
      const q = cible(net(o.reste));
      if (q.rate) return {rate: q.rate};
      const sem = o.u === 'semaine' ? 'semaine' : undefined;
      if (o.moins) return {t: 'ote', v: o.u && !sem ? parMois(o.m, o.u) : o.m, u: sem, f: q.f, su: q.su};
      return o.u
        ? {t: 'gain', v: -(o.u === 'an' ? parMois(o.m, 'an') : o.m), u: /^(?:semaine|jour)$/.test(o.u) ? o.u : undefined}
        : {t: 'une', v: -o.m, d: o.date};
    }
    if (o.m && !borne && !o.neg && !o.pc && !o.est('stop')) return {t: 'une', v: -o.m, d: o.date};
    const q = borne
      ? cible(net(o.s.replace(haut ? HAUT : BASSE, ' ')), false, (haut ? ' plus de ' + haut[1] : ' moins de ' + bas[1]) + ' euros')
      : cible(net(o.reste));
    if (q.rate) return {rate: q.rate};
    const tout = o.neg || o.est('stop') || / sans /.test(o.s);
    if (!o.pc && !tout) return / moins /.test(o.s) ? {demande: 'moins', f: q.f, su: q.su} : null;
    if (!q.f && !o.pc && !/ rien /.test(o.s)) return null;
    return {t: 'moins', pc: o.pc || 100, f: q.f, su: q.su, stop: o.est('stop') ? 1 : undefined};
  }
  function morceau(s, per) {
    // une proposition, une règle
    if (/ (?:au lieu d\w*|plutot qu\w*|a la place d\w*) /.test(s)) return {demande: 'echange'};
    const v = (s.match(VERBE) || [''])[0].trim(),
      est = (k) => new RegExp('^(?:' + VERBES[k] + ')(?:e|s|es)?$').test(v),
      pen = s.replace(/ \d+(?:\.\d+)? pourcent (?:de |d )?/, ' ');
    const mt = pen.match(/ (\d+(?:\.\d+)?)(?: euros?)?(?= )/),
      un = ((s.match(UNITE) || [])[1] || '').replace(/s$/, (x) => x);
    const o = {
      s,
      est,
      v,
      pc: partDe(s),
      m: mt ? +mt[1] : 0,
      date: per && per.a,
      u: !un ? null : /^mois/.test(un) ? 'mois' : /^sem/.test(un) ? 'semaine' : /^jour/.test(un) ? 'jour' : 'an',
      neg: / (?:pas|jamais|rien|aucune?|zero|sans) /.test(s) && !/ pas plus /.test(s),
      plus: / (?:de plus|en plus|supplementaires?) /.test(s),
      moins: / (?:de moins|en moins) /.test(s),
      reste: pen.replace(/ \d+(?:\.\d+)?(?: euros?)?(?= )/, ' ').replace(UNITE, ' ')
    };
    if (/ (?:arrondi\w*|l arrondi) /.test(s)) return {t: 'cote', par: 'arrondi'};
    const cote =
      (/ de cote /.test(s) && !/ (?:laisse|passe) de cote /.test(s)) ||
      /^(?:epargne|economise|place|bloque)e?s?$/.test(v) ||
      / (?:sur (?:un|mon|le) livret|en epargne) /.test(s);
    if (cote) return lireCote(o);
    if (
      est('limite') ||
      / (?:pas plus de|maximum|max|au plus|plafond\w*|jamais (?:depense|depasse)) .*(?:par|chaque|la|le) (?:mois|semaine) /.test(s)
    )
      return lirePlafond(o);
    const aide = / (?:aides?|caf|allocations?|apl|virements? de ma|cheques?) /.test(s) || est('aide'),
      salaire = / (?:etais|etait|ete) (?:\w+ )?(?:paye|paie|embauche)/.test(s) || / (?:ma paye|ma paie|mon salaire) /.test(s);
    if (o.neg ? aide : est('gagne') || est('aide') || salaire) return lireRentree(o);
    return lireDepense(o);
  }
  function lire(s0, q) {
    if (MATELAS.test(s0)) return cadre({q, s0, m: 'autrefois', au: {matelas: 1, R: []}});
    const m = s0.match(PASSE),
      sans = !m && (SANS.test(s0) || REJOUE.test(s0));
    if (!m && !sans) return null;
    if (sans && / (?:si|quand) /.test(s0) && !REJOUE.test(s0)) return null;
    // « combien j'aurais économisé sans le tabac en 2026 ? » : ce que tu aurais de plus aujourd'hui
    if (sans)
      s0 = s0.replace(
        / (j aurais|aurais je|on aurait) (?:pu )?(?:economise|epargne|garde|mis de cote|mis)(?:e|es|s|r)?(?: d argent| de cote)?(?= )/,
        ' $1'
      );
    let s = /%|pour ?cents?/i.test(q || '') ? C.norm(String(q).replace(/(\d+(?:[.,]\d+)?)\s*(?:%|pour ?cents?\b)/gi, '$1 pourcent ')) : s0;
    if (COURS.test(s) && !/ (?:frais|abonnement\w*) /.test(s)) return cadre({q, s0, m: 'autrefois', au: {cours: 1, R: []}});
    const an = C.periodes(
        s.replace(
          / (?:a partir (?:de|du|d)|a compter (?:de|du|d)|des)(?= (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|le \d|20\d\d|l an|@))/g,
          ' depuis '
        ),
        NEO.M,
        false
      ),
      ilya = s.match(/ il y a (un|une|\d+) (ans?|mois) /);
    // « sans le resto, j'aurais combien en 2034 ? » : une date à venir n'est pas le passé rejoué
    if (sans && an.P.some((p) => p.a > NEO.M.today)) return null;
    an.s = an.s.replace(/ ¤(?= )/g, ' ');
    let per = an.P[0] && !an.P[0].futur ? an.P[0] : null;
    if (sans && per && per.jour && per.a === NEO.M.today) per = null; // « j'aurais combien aujourd'hui ? » : le jour où on compte, pas celui qu'on rejoue
    if (ilya) {
      const n = /^un/.test(ilya[1]) ? 1 : +ilya[1],
        d = NEO.M.today,
        m = /^an/.test(ilya[2]) ? n * 12 : n;
      let q = d.slice(0, 7);
      for (let i = 0; i < m; i++) q = B().prevM(q);
      const j = q + '-' + String(Math.min(+d.slice(8), B().dim(q))).padStart(2, '0');
      per = {a: j, b: d, nom: 'depuis le ' + anDe(j), net: 1};
    }
    if (m)
      an.s = an.s
        .replace(/^.*? (?=(?:si|imagine|imaginons|suppose|mettons|disons) )/, ' ')
        .replace(/ (?:combien|j aurais combien|ou j en serais|ouu j en serais|j en serais ouu?)(?= )/g, ' ');
    const D = an.s
      .split(
        / (?:et|puis)(?: que)?(?: si)?(?= (?:(?:je|j|que|on|n) |(?:pas|rien|jamais|mis|depense|garde|epargne|economise|achete|arrete|limite|gagne|supprime|resilie|sans) ))/
      )
      .map((x) => morceau(' ' + x.trim() + ' ', per))
      .filter(Boolean);
    const enfant = (B().PERSO || {}).enfant,
      intime = enfant && an.s.includes(' ' + NEO.plat(enfant).trim() + ' ') && / (?:eu|connu) /.test(an.s);
    const R = D.filter((r) => r.t),
      manque = D.find((r) => r.demande || r.rate);
    if (intime) return cadre({q, s0, m: 'autrefois', au: {intime: 1, R: []}});
    if (!R.length) return m || manque ? cadre({q, s0, m: 'autrefois', au: {flou: manque || {}, R: []}}) : null;
    if (enfant && R.some((r) => r.t === 'moins' && r.pc === 100 && r.f && (r.f.ents || []).some((x) => x.v.includes(enfant))))
      return cadre({q, s0, m: 'autrefois', au: {intime: 1, R: []}});
    const P0J = passe().P.J[0].iso;
    R.forEach((r) => {
      if (r.t === 'une' || r.par === 'une') {
        if (!r.d) {
          r.d = r.t === 'une' ? B().addDays(NEO.M.today, -365) : P0J;
          r.vague = r.t === 'une' ? 1 : undefined;
        }
        if (r.d < P0J) r.d = P0J;
      } else if (per && r.t !== 'avance')
        Object.assign(r, {
          de: per.a > P0J ? per.a : undefined,
          a: !r.stop && per.b < NEO.M.today ? per.b : undefined,
          nomPer: r.stop && !per.net && !/^depuis/.test(per.nom) ? 'depuis ' + B().fml(per.a.slice(0, 7)) : per.nom
        });
      delete r.stop;
    });
    return cadre({q, s0, m: 'autrefois', au: {R}});
  }

  /* ---------- 6. répondre ---------- */
  const EXEMPLES = [
    "Et si j'avais mangé deux fois moins au resto ?",
    "Et si j'avais mis 10 % de chaque paye de côté ?",
    "Et si je n'avais payé aucun frais bancaire ?"
  ];
  const MANQUE = {
    moins: 'Dis-moi <b>de combien</b> : la moitié, 30 %, ou rien du tout.',
    plafond: 'Dis-moi le montant et la durée, par exemple « 60 € par mois ».',
    echange: "Je ne sais pas ce que l'autre choix t'aurait coûté. Dis-moi seulement ce que tu enlèves, ou un montant.",
    cote: 'Dis-moi <b>combien</b> : 50 € par mois, ou 10 % de chaque paye.',
    gain: 'Dis-moi <b>combien</b> : 100 € de plus par mois, par exemple.'
  };
  const dansC = (c, au) => C.avec(c, {m: 'autrefois', au}),
    bouton = (R) => ' data-r="' + e(JSON.stringify(R)) + '"';
  const creux = () => {
    // le point le plus bas des douze prochains mois, si tu tiens ton plan
    const T = NEO.T,
      fin = Math.min(T.N - 1, T.auj + 365);
    let k = T.auj + 1;
    for (let j = k; j <= fin; j++) if (T.A[j] < T.A[k]) k = j;
    return {v: T.A[k], d: T.date(k)};
  };
  function repMatelas(c) {
    const m = A.matelas(passe().P),
      b = B();
    if (!m.n)
      return {
        gros: 0,
        phrase: 'Aucun frais de découvert dans tes opérations : <b>il ne te manquait rien</b>.',
        notes: [],
        ops: [],
        suites: [],
        n: passe().L.length
      };
    const R = [{t: 'avance', v: m.c / 100}],
      x = rejouer(R),
      z = creux();
    return {
      gros: m.c / 100,
      phrase:
        'Avec <b>' +
        PC(m.c) +
        "</b> d'avance au départ, tes " +
        b.plural(m.n, 'frais de découvert', 'frais de découvert') +
        " n'auraient jamais existé : " +
        PC(m.frais) +
        '.',
      cles: faits(x, R).slice(0, 3),
      notes: [
        'Et devant toi : si tu tiens ton plan, ton point le plus bas est à ' +
          P(z.v) +
          ' le ' +
          anDe(z.d) +
          (z.v < 0 ? '. Garde au moins ' + P(-z.v) + " d'avance ce jour-là." : '.')
      ],
      html: legende + vignette(x, 340, 96),
      act: ['Rejouer mes 3 ans', 'autrefois', bouton(R)],
      ops: [],
      suites: [["Avec 200 € d'avance", dansC(c, {R: [{t: 'avance', v: 200}]})]],
      n: passe().L.length
    };
  }
  C.REP.autrefois = (c) => {
    const au = c.au,
      b = B(),
      vide = {gros: 0, ops: [], suites: [], n: 0, notes: [], court: ''},
      essais = EXEMPLES.map((q) => [q, C.comprendre(q)]).filter((x) => x[1]);
    if (au.matelas) return repMatelas(c);
    if (au.intime)
      return Object.assign(vide, {
        phrase: "Celle-là, je ne la rejoue pas. Ce n'est pas une dépense, c'est " + (b.PERSO.enfant || 'ta famille') + '.'
      });
    if (au.cours)
      return Object.assign(vide, {
        phrase: "Je n'ai pas les cours de l'époque dans tes données, et je ne conseille pas de placement.",
        notes: ['Ce que je sais rejouer au centime : la même somme mise de côté sur un livret A.'],
        suites: [['50 € de côté par mois', dansC(c, {R: [{t: 'cote', par: 'mois', v: 50}]})]]
      });
    if (au.flou) {
      const f = au.flou,
        q =
          f.demande === 'moins' && f.f
            ? [25, 50, 100].map((pc) => [
                pc === 100 ? 'Rien du tout' : pc === 50 ? 'La moitié' : pc + NB + '% de moins',
                dansC(c, {R: [{t: 'moins', pc, f: f.f, su: f.su}]})
              ])
            : essais;
      return Object.assign(vide, {
        phrase: f.rate
          ? 'Je ne trouve pas « ' + e(f.rate) + ' » dans tes opérations, alors je ne rejoue rien.'
          : MANQUE[f.demande] || 'Je sais rejouer tes dépenses, tes rentrées et ton épargne, mais pas ça.',
        notes: f.rate || !f.demande ? ['Dis-le avec un poste, une enseigne ou un montant.'] : [],
        suites: q
      });
    }
    const R = au.R,
      x = rejouer(R),
      L = faits(x, R),
      S = [],
      touche = R.find((r) => r.t === 'moins');
    const rien = !x.touches.length && !x.verse && Math.abs(x.gain) < 1;
    if (rien)
      return Object.assign(vide, {
        phrase: "<b>Rien ne change</b> : aucune opération n'est concernée " + (R[0].nomPer || '') + '.',
        suites: R[0].nomPer
          ? [['Depuis le début', dansC(c, {R: R.map((r) => Object.assign({}, r, {de: undefined, a: undefined, nomPer: undefined}))})]]
          : [],
        n: passe().L.length
      });
    if (touche && !touche.recu)
      [100, 50, 25]
        .filter((pc) => pc !== touche.pc)
        .slice(0, 2)
        .forEach((pc) =>
          S.push([
            pc === 100 ? 'Et rien du tout ?' : pc === 50 ? 'Et la moitié ?' : 'Et ' + pc + NB + '% de moins ?',
            dansC(c, {R: R.map((r) => (r === touche ? Object.assign({}, r, {pc}) : r))})
          ])
        );
    if (R.length < 3 && !R.some((r) => r.t === 'cote'))
      S.push(['Et 10 % de côté en plus ?', dansC(c, {R: R.concat({t: 'cote', par: 'entree', pc: 10})})]);
    const n = [R.some((r) => r.vague) ? "J'ai pris il y a un an, jour pour jour : touche la règle pour changer la date." : '']
      .concat(preuves(x, R))
      .filter(Boolean);
    const ops = x.touches
      .filter((t) => Math.abs(t.s) > 0)
      .map((t) => passe().par.get(t.y.i))
      .reverse();
    return {
      gros: x.gain / 100,
      verdict: null,
      phrase: bilan(x) + ' <b class="' + (x.gain < 0 ? 'au-moins' : 'au-or') + '">' + PC(x.gain, {signe: 1}) + '</b>',
      cles: L.slice(0, 4),
      html: legende + vignette(x, 340, 96),
      notes: n,
      act: ['Voir les deux vies', 'autrefois', bouton(R)],
      ops,
      suites: S,
      n: passe().L.length,
      court: PC(x.gain, {signe: 1}) + " aujourd'hui"
    };
  };

  /* ---------- 7. changer une règle du bout du doigt ---------- */
  const PER = () => {
    const M = NEO.M,
      y = +M.today.slice(0, 4),
      L = [['Depuis le début', {}]];
    for (let a = +passe().P.J[0].iso.slice(0, 4) + 1; a <= y; a++)
      L.push(['En ' + a, {de: a + '-01-01', a: a < y ? a + '-12-31' : undefined, nomPer: 'en ' + a}]);
    L.push(['Depuis un an', {de: B().addDays(M.today, -365), nomPer: 'depuis un an'}]);
    return L;
  };
  const CRAN = {
    // [mini, maxi, pas] du curseur, et la valeur qu'il règle
    moins: () => ['pc', 5, 100, 5],
    plafond: (r) => ['max', 0, Math.max(100, Math.ceil(r.max / 50) * 100), 5],
    ote: (r) => ['v', 5, Math.max(100, Math.ceil(r.v / 50) * 100), 5],
    avance: (r) => ['v', 0, Math.max(500, Math.ceil(r.v / 250) * 500), 10],
    une: (r) => [
      'v',
      r.v < 0 ? Math.min(-500, -Math.ceil(-r.v / 250) * 500) : 0,
      r.v < 0 ? 0 : Math.max(500, Math.ceil(r.v / 250) * 500),
      10
    ],
    gain: (r) => (r.v < 0 ? ['v', Math.min(-300, r.v * 2), 0, 10] : ['v', 10, Math.max(500, Math.ceil(r.v / 250) * 500), 10]),
    paye: (r) => ['v', 300, Math.max(2500, r.v), 10],
    cote: (r) =>
      r.par === 'entree'
        ? ['pc', 1, 40, 1]
        : r.par === 'arrondi'
          ? null
          : ['v', 5, Math.max(r.par === 'une' ? 2000 : 300, Math.ceil(r.v / 50) * 100), 5]
  };
  const VAL = (r) =>
    r.t === 'moins'
      ? r.pc >= 100
        ? 'plus rien'
        : Math.round(r.pc) + NB + '% de moins'
      : r.t === 'cote' && r.par === 'entree'
        ? r.pc + NB + '% de chaque ' + (r.paye ? 'paye' : 'rentrée')
        : r.t === 'plafond'
          ? pile(r.max) + parU(r)
          : r.t === 'ote'
            ? pile(r.v) + ' de moins' + parU(r)
            : r.t === 'avance'
              ? pile(r.v) + " d'avance"
              : r.t === 'gain' || r.t === 'paye' || r.par === 'mois'
                ? pile(r.v) + ' par mois'
                : pile(Math.abs(r.v));
  function choix(c, x) {
    // les puces d'une réponse : [texte, cadre, choisi, classe]
    const R = c.au.R || [],
      L = [],
      mets = (r, o) => dansC(c, {R: R.map((q) => (q === r ? Object.assign({}, q, o) : q))});
    if (x.r === 'pa')
      return PER().map(([t, o]) => [
        t,
        dansC(c, {
          R: R.map((r) =>
            /^(?:une|avance)$/.test(r.t) || r.par === 'une' ? r : Object.assign({}, r, {de: o.de, a: o.a, nomPer: o.nomPer})
          )
        }),
        (R[0].nomPer || '') === (o.nomPer || '')
      ]);
    if (x.r === 'm')
      return idees()
        .slice(0, 6)
        .map((o) => [maj(court(o.r)), dansC(c, {R: [o.r]}), R.length === 1 && court(R[0]) === court(o.r)]);
    const r = R[x.k];
    if (!r) return L;
    if (R.length > 1) L.push(['Retirer', dansC(c, {R: R.filter((q) => q !== r)}), false, 'non']);
    if (r.t === 'moins' && !r.recu)
      [10, 25, 50, 75, 100].forEach((pc) => L.push([pc === 100 ? 'Rien du tout' : pc + NB + '%', mets(r, {pc}), r.pc === pc]));
    else if (r.par === 'entree') [5, 10, 15, 20, 30].forEach((pc) => L.push([pc + NB + '%', mets(r, {pc}), r.pc === pc]));
    else if (r.v != null || r.max != null) {
      const k = r.t === 'plafond' ? 'max' : 'v',
        v = r[k],
        p = Math.abs(v) >= 500 ? [-200, -50, 50, 200] : [-50, -10, 10, 50];
      p.forEach((d) => {
        const w = B().r2(v < 0 ? v - d : v + d);
        if (v < 0 ? w < 0 : w > 0) L.push([(d > 0 ? '+' : '−') + Math.abs(d) + NB + '€', mets(r, {[k]: w})]);
      });
    }
    if (r.t === 'une' || r.par === 'une')
      [
        ['Il y a un an', -365],
        ['Il y a deux ans', -730]
      ].forEach(([t, d]) => {
        const q = B().addDays(NEO.M.today, d);
        L.push([t, mets(r, {d: q, vague: undefined}), r.d === q]);
      });
    return L;
  }
  const compris = (c) =>
    [{r: 'm', nom: c.au.matelas ? "L'avance qui manquait" : 'Et si tu avais'}].concat(
      (c.au.R || []).map((r, k) => ({r: 'h', k, nom: court(r)})),
      (c.au.R || []).some((r) => !/^(?:une|avance)$/.test(r.t) && r.par !== 'une')
        ? [{r: 'pa', nom: maj(c.au.R[0].nomPer || 'depuis le début')}]
        : []
    );

  /* ---------- 8. la harpe : deux vies, une corde par achat qui change ---------- */
  const S = {
    R: [],
    sel: 0,
    x: null,
    k: null,
    W: 0,
    H: 0,
    d: 1,
    n: 0,
    raf: 0,
    vue: [],
    av: null,
    t0: 0,
    y: [0, 1],
    ya: [0, 1],
    yb: [0, 1],
    cordes: [],
    course: 0,
    duree: 0,
    tete: 0,
    passee: 0,
    dernier: 0,
    zone: null,
    cv: null,
    ctx: null,
    ro: null
  };
  const G = {g: 28, d: 20, h: 16, b: 30},
    OR = '255,211,106',
    CORAIL = '255,141,120',
    CIEL = '143,220,255',
    FILM = 2400,
    LENTE = 9500;
  const X = (k) => G.g + (k / (S.n - 1)) * (S.W - G.g - G.d),
    kx = (x) => bor(Math.round(((x - G.g) / (S.W - G.g - G.d)) * (S.n - 1)), 0, S.n - 1);
  const Y = (c) => S.H - G.b - ((c - S.y[0]) / (S.y[1] - S.y[0])) * (S.H - G.b - G.h),
    doux = (p) => 1 - Math.pow(1 - bor(p, 0, 1), 3);
  function bornes(x) {
    let lo = 0,
      hi = 1000;
    const Q = passe().P;
    for (let k = 0; k < Q.n; k++) {
      lo = Math.min(lo, Q.A[k], x.T[k]);
      hi = Math.max(hi, Q.A[k], x.T[k]);
    }
    return [lo - (hi - lo) * 0.03, hi + (hi - lo) * 0.05];
  }
  function tendre(x) {
    // un jour où quelque chose change, une corde
    const J = new Map(),
      de = (k) => {
        let c = J.get(k);
        if (!c) J.set(k, (c = {k, s: 0, L: [], frais: 0, cote: 0, plus: 0, a: 0, t: 0, nee: 0}));
        return c;
      };
    x.touches.forEach((t) => {
      const c = de(t.y.k);
      c.s += t.s;
      c.L.push(t);
    });
    x.frais.L.forEach((y) => {
      de(y.k).frais -= y.c;
    });
    x.cote.forEach((v, k) => {
      if (v) de(k).cote = v;
    });
    x.plus.forEach((v, k) => {
      if (v) de(k).plus = v;
    });
    return [...J.values()].sort((a, b) => a.k - b.k);
  }
  function poser(R, o) {
    // change les règles : la courbe glisse de l'ancienne à la nouvelle
    const x = rejouer(R),
      avait = S.x && S.vue.length === passe().P.n;
    S.av = avait ? S.vue.slice() : null;
    S.ya = avait ? S.y.slice() : null;
    S.R = R;
    S.x = x;
    S.n = passe().P.n;
    S.yb = bornes(x);
    S.cordes = tendre(x);
    S.t0 = NEO.reduit || (o && o.net) || !avait ? -1e9 : performance.now();
    if (!avait || NEO.reduit) S.vue = x.T.slice();
    S.sel = bor(S.sel, 0, R.length - 1);
    bouger();
  }
  const bouger = () => {
    if (!S.raf && S.cv) S.raf = NEO.raf(dessiner);
  };
  function mesurer() {
    const z = S.zone;
    if (!z || !z.clientWidth) return false;
    S.W = z.clientWidth;
    S.H = z.clientHeight;
    S.d = Math.min(2.5, window.devicePixelRatio || 1);
    S.cv.width = Math.round(S.W * S.d);
    S.cv.height = Math.round(S.H * S.d);
    S.cv.style.width = S.W + 'px';
    S.cv.style.height = S.H + 'px';
    return true;
  }
  function chemin(g, V, a, b, neuf) {
    // une courbe entre deux jours
    if (neuf) g.moveTo(X(a), Y(V[a]));
    const p = a < b ? 1 : -1;
    for (let k = a; k !== b + p; k += p) g.lineTo(X(k), Y(V[k]));
  }
  const pasDe = () => {
    const h = S.y[1] - S.y[0];
    return [10000, 20000, 50000, 100000, 200000, 500000, 1000000, 2000000].find((p) => h / p <= 4.2) || 5000000;
  };
  function graduer(g) {
    const pas = pasDe();
    g.font = '500 14px Instrument,sans-serif';
    g.textBaseline = 'alphabetic';
    g.lineWidth = 1;
    for (let v = 0; v < S.y[1]; v += pas) {
      const y = Math.round(Y(v)) + 0.5;
      g.strokeStyle = v ? 'rgba(222,217,244,.10)' : 'rgba(222,217,244,.42)';
      g.beginPath();
      g.moveTo(v ? 0 : 20, y);
      g.lineTo(S.W, y);
      g.stroke();
    }
    g.textAlign = 'center';
    const J = passe().P.J;
    for (let a = +J[0].iso.slice(0, 4) + 1; a <= +J[S.n - 1].iso.slice(0, 4); a++) {
      const k = J.findIndex((j) => j.iso === a + '-01-01'),
        x = X(k),
        z = J.findIndex((j) => j.iso === a + 1 + '-01-01'),
        w = X(z < 0 ? S.n - 1 : z) - x;
      g.fillStyle = 'rgba(195,190,214,.5)';
      g.fillRect(x, S.H - G.b, 1, 7);
      g.fillStyle = '#c3bed6';
      if (w > 44) g.fillText(String(a), x + w / 2, S.H - 8);
    }
  }
  function chiffrer(g) {
    // les montants de l'échelle, par-dessus, cernés de nuit pour rester lisibles
    if (NEO.pref.discret) return;
    const pas = pasDe();
    g.font = '600 14px Instrument,sans-serif';
    g.textAlign = 'left';
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(12,10,29,.92)';
    g.fillStyle = '#d7d3e4';
    g.fillText('0', 7, Math.round(Y(0)) + 5);
    for (let v = pas; v < S.y[1]; v += pas) {
      const y = Math.round(Y(v)) - 6;
      if (y < 14) continue;
      const t = B().eur0(v / 100);
      g.strokeText(t, 8, y);
      g.fillText(t, 8, y);
    }
  }
  function dessiner(t) {
    S.raf = 0;
    if (!S.cv || !S.cv.isConnected || !S.W || !S.x) return;
    const Q = passe().P,
      R = S.x,
      g = S.ctx,
      n = S.n,
      q = S.av ? doux((t - S.t0) / 520) : 1;
    let encore = q < 1;
    for (let k = 0; k < n; k++) S.vue[k] = q < 1 ? S.av[k] + (R.T[k] - S.av[k]) * q : R.T[k];
    S.y = q < 1 ? [S.ya[0] + (S.yb[0] - S.ya[0]) * q, S.ya[1] + (S.yb[1] - S.ya[1]) * q] : S.yb;
    if (S.course) {
      const p = bor((t - S.course) / S.duree, 0, 1);
      S.tete = Math.round(p * (n - 1));
      encore = true;
      avancer(t);
      if (p >= 1) finir();
    }
    const fin = S.course ? S.tete : n - 1,
      V = S.vue,
      moins = R.gain < 0,
      teinte = moins ? CORAIL : OR;
    g.setTransform(S.d, 0, 0, S.d, 0, 0);
    g.clearRect(0, 0, S.W, S.H);
    graduer(g);
    // sous zéro : ce que tu as vraiment vécu
    g.save();
    g.beginPath();
    g.rect(0, Y(0), S.W, S.H);
    g.clip();
    g.fillStyle = 'rgba(' + CORAIL + ',.5)';
    g.beginPath();
    g.moveTo(X(0), Y(0));
    chemin(g, Q.A, 0, fin);
    g.lineTo(X(fin), Y(0));
    g.fill();
    g.restore();
    // la voile entre les deux vies
    const d = g.createLinearGradient(0, G.h, 0, S.H - G.b);
    d.addColorStop(0, 'rgba(' + (moins ? CORAIL : '255,190,84') + ',.26)');
    d.addColorStop(1, 'rgba(255,141,120,.07)');
    g.fillStyle = d;
    g.beginPath();
    chemin(g, V, 0, fin, true);
    chemin(g, Q.A, fin, 0);
    g.fill();
    // les cordes
    const fort = S.cordes.length > 420 ? 0.26 : S.cordes.length > 160 ? 0.36 : 0.5,
      tracer = (choisi, coul) => {
        g.strokeStyle = coul;
        g.beginPath();
        for (const c of S.cordes) {
          if (c.k > fin) break;
          if (!choisi(c)) continue;
          const x = X(c.k),
            y0 = Y(Q.A[c.k]),
            h = c.nee ? doux((t - c.nee) / 420) : 1,
            y1 = y0 + (Y(V[c.k]) - y0) * h;
          let w = 0;
          if (h < 1) encore = true;
          if (c.a) {
            const u = t - c.t;
            w = c.a * Math.exp(-u / 240) * Math.sin(u / 17);
            if (u > 1100) c.a = 0;
            else encore = true;
          }
          g.moveTo(x, y0);
          if (w) g.quadraticCurveTo(x + w, (y0 + y1) / 2, x, y1);
          else g.lineTo(x, y1);
        }
        g.stroke();
      };
    g.lineWidth = 1;
    tracer((c) => !c.frais && !c.a, 'rgba(' + (moins ? CORAIL : '255,226,160') + ',' + fort + ')');
    tracer((c) => c.frais && !c.a, 'rgba(' + CIEL + ',.6)');
    g.lineWidth = 1.6;
    tracer((c) => c.a, 'rgba(255,240,205,.95)');
    // les deux vies
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.lineWidth = 1.5;
    g.strokeStyle = '#b4b0c6';
    g.beginPath();
    chemin(g, Q.A, 0, fin, true);
    g.stroke();
    g.beginPath();
    chemin(g, V, 0, fin, true);
    g.lineWidth = 9;
    g.strokeStyle = 'rgba(' + teinte + ',.13)';
    g.stroke();
    g.lineWidth = 2.4;
    g.strokeStyle = moins ? '#ff8d78' : '#ffe09a';
    g.stroke();
    const k = S.course ? fin : S.k == null ? n - 1 : S.k,
      x = X(k);
    if (S.k != null || S.course) {
      g.strokeStyle = 'rgba(255,255,255,.4)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, G.h - 8);
      g.lineTo(x, S.H - G.b);
      g.stroke();
    }
    [
      [Q.A[k], '#dedbe9'],
      [V[k], moins ? '#ff8d78' : '#ffd36a']
    ].forEach(([c, coul]) => {
      g.beginPath();
      g.arc(x, Y(c), 5.5, 0, 7);
      g.fillStyle = coul;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#0b0a1c';
      g.stroke();
    });
    chiffrer(g);
    if (encore) bouger();
  }
  function avancer(t) {
    // la course : les cordes naissent au passage, le compteur et les deux soldes suivent la tête
    const Q = passe().P,
      R = S.x;
    for (const c of S.cordes) {
      if (c.k <= S.passee || c.k > S.tete) continue;
      c.nee = t;
      c.a = 6;
      c.t = t;
      if (NEO.son && NEO.son.corde) NEO.son.corde(c);
      if (t - S.dernier > 640) {
        S.dernier = t;
        S.dit = quoi(c);
      }
    }
    S.passee = S.tete;
    const z = $('au-n');
    if (z) z.innerHTML = PC(R.T[S.tete] - Q.A[S.tete], {signe: 1});
    if (S.duree === LENTE) dire(S.tete, null, S.dit);
  }
  function courir(duree) {
    if (NEO.reduit) {
      S.k = null;
      ecrire();
      return;
    }
    S.k = null;
    S.course = performance.now();
    S.duree = duree;
    S.tete = 0;
    S.passee = -1;
    S.dernier = 0;
    S.dit = '';
    if (duree === LENTE) $('au-s').textContent = 'Regarde tes 3 ans défiler.';
    S.cordes.forEach((c) => {
      c.nee = 0;
      c.a = 0;
    });
    bouton3();
    bouger();
  }
  function finir() {
    S.course = 0;
    S.cordes.forEach((c) => {
      c.nee = c.nee && c.nee > performance.now() - 420 ? c.nee : 0;
    });
    ecrire();
    bouton3();
  }
  const bouton3 = () => {
    const b = $('au-course');
    if (b) b.textContent = S.course && S.duree === LENTE ? 'Arrêter' : 'Rejouer mes 3 ans';
  };

  /* ---------- 9. lire un jour ---------- */
  const nomOp = (t) => e(passe().par.get(t.y.i).nom) + ' ' + PC(Math.abs(t.s));
  function quoi(c) {
    // ce qui a changé ce jour-là
    if (!c) return '';
    const L = c.L.slice().sort((a, b) => Math.abs(b.s) - Math.abs(a.s)),
      D = [];
    if (L.length)
      D.push(
        (S.x.gain < 0 && L[0].s < 0 ? '' : 'En moins : ') +
          L.slice(0, 2).map(nomOp).join(', ') +
          (L.length > 2 ? ' et ' + (L.length - 2) + ' de plus' : '')
      );
    if (c.frais) D.push('Frais de découvert évité : ' + PC(c.frais));
    if (c.cote) D.push(PC(c.cote) + ' mis de côté');
    if (c.plus) D.push(PC(c.plus, {signe: 1}) + ' ce jour-là');
    return D.slice(0, 2).join('. ');
  }
  function dire(k, c, texte) {
    const Q = passe().P,
      z = $('au-lu');
    if (!z) return;
    const der = k === S.n - 1 && !S.course;
    z.innerHTML =
      '<p class="au-j"><b>' +
      (der ? "Aujourd'hui" : maj(jourDe(k))) +
      '</b><span>' +
      (der && S.k == null ? '' : PC(S.x.T[k] - Q.A[k], {signe: 1})) +
      '</span></p><p class="au-d"><span><i style="background:#b4b0c6"></i>Toi ' +
      PC(Q.A[k]) +
      '</span><span><i style="background:' +
      (S.x.gain < 0 ? '#ff8d78' : '#ffd36a') +
      '"></i>L\'autre toi ' +
      PC(S.x.T[k]) +
      '</span></p><p class="au-c">' +
      (texte != null ? texte : c ? quoi(c) : S.x.livret[k] > 0 ? 'Dont ' + PC(S.x.livret[k]) + ' sur son livret.' : '') +
      '</p>';
    if (S.cv) {
      S.cv.setAttribute('aria-valuenow', k);
      S.cv.setAttribute(
        'aria-valuetext',
        jourDe(k) + (NEO.pref.discret ? '' : ', toi ' + B().eur(Q.A[k] / 100) + ", l'autre toi " + B().eur(S.x.T[k] / 100))
      );
    }
  }
  const corde = (k) => S.cordes.find((c) => c.k === k);
  const astuce = () =>
    'Glisse ton doigt : une corde, ' +
    (S.cordes.some((c) => c.L.length)
      ? 'un achat.'
      : S.cordes.some((c) => c.cote)
        ? 'une mise de côté.'
        : S.cordes.some((c) => c.frais)
          ? 'un frais évité.'
          : 'un jour qui change.');
  function viserJour(px, tenu) {
    // le doigt s'accroche à la corde la plus proche, et fait vibrer celles qu'il traverse
    let k = kx(px),
      m = null;
    for (const c of S.cordes) {
      const d = Math.abs(X(c.k) - px);
      if (d < 7 && (!m || d < m.d)) m = {d, c};
    }
    if (m) k = m.c.k;
    if (k === S.k && tenu) return;
    const a = S.k == null ? k : S.k,
      t = performance.now();
    if (S.course) finir();
    if (!NEO.reduit)
      for (const c of S.cordes)
        if (c.k >= Math.min(a, k) && c.k <= Math.max(a, k)) {
          if (!c.a || t - c.t > 160) {
            c.a = 7 * (k >= a ? 1 : -1);
            c.t = t;
            if (NEO.son && NEO.son.corde) NEO.son.corde(c);
          }
        }
    S.k = k;
    dire(k, corde(k));
    bouger();
  }

  /* ---------- 10. l'écran ---------- */
  function reglage() {
    // une règle, un curseur
    const R = S.R,
      g = R.length > 1 ? A.parRegle(passe().P, compiler(R)) : null,
      r = R[S.sel],
      cr = r && CRAN[r.t](r),
      v = r && cr ? r[cr[0]] : 0,
      borne = r && !/^(?:une|avance)$/.test(r.t) && r.par !== 'une';
    return (
      (g
        ? '<div class="au-regles">' +
          R.map(
            (x, k) =>
              '<div class="au-rg' +
              (k === S.sel ? ' on' : '') +
              '"><button type="button" data-act="au-choisir" data-k="' +
              k +
              '" aria-pressed="' +
              (k === S.sel) +
              '"><span>' +
              e(court(x)) +
              (x.nomPer ? '<small>' + maj(e(x.nomPer)) + '</small>' : '') +
              '</span><b>' +
              PC(g[k], {signe: 1, rond: 1}) +
              '</b></button><button type="button" class="au-x" data-act="au-retirer" data-k="' +
              k +
              '" aria-label="Retirer cette règle">' +
              NEO.svg(NEO.IC.croix, 18) +
              '</button></div>'
          ).join('') +
          '</div>'
        : '') +
      (cr
        ? '<label class="au-cur"><span id="au-v">' +
          VAL(r) +
          '</span><input type="range" id="au-r" min="' +
          cr[1] +
          '" max="' +
          cr[2] +
          '" step="' +
          cr[3] +
          '" value="' +
          v +
          '" aria-label="Régler : ' +
          e(court(r)) +
          '" style="--p:' +
          jauge(cr, v) +
          '%"></label>'
        : '') +
      (borne
        ? '<div class="va-chips au-per" role="group" aria-label="La période">' +
          PER()
            .map(
              ([t, o], k) =>
                '<button type="button" class="' +
                ((r.nomPer || '') === (o.nomPer || '') ? 'on' : '') +
                '" data-act="au-per" data-k="' +
                k +
                '" aria-pressed="' +
                ((r.nomPer || '') === (o.nomPer || '')) +
                '">' +
                t +
                '</button>'
            )
            .join('') +
          (r.nomPer && !PER().some(([, o]) => o.nomPer === r.nomPer)
            ? '<button type="button" class="on" aria-pressed="true">' + maj(e(r.nomPer)) + '</button>'
            : '') +
          '</div>'
        : '')
    );
  }
  const jauge = (cr, v) => (((bor(v, cr[1], cr[2]) - cr[1]) / Math.max(1, cr[2] - cr[1])) * 100).toFixed(1);
  function suite() {
    const x = S.x,
      b = B(),
      n = x.touches.length,
      s = futur(),
      pl = garder(),
      B1 = [];
    if (n)
      B1.push(
        '<button type="button" class="d-bt" data-act="au-ops">Voir ' + (n > 1 ? 'les ' + n + ' opérations' : "l'opération") + '</button>'
      );
    if (s) B1.push('<button type="button" class="d-bt" data-act="demander" data-q="' + e(s) + '">Et à partir de maintenant ?</button>');
    if (pl)
      B1.push(
        '<button type="button" class="d-bt" data-act="au-garder" data-c="' +
          e(pl.c) +
          '" data-v="' +
          pl.v +
          '"><span>Le tenir : ' +
          P0(pl.v) +
          ' par semaine</span></button>'
      );
    const L = idees().filter((o) => !S.R.some((r) => court(r) === court(o.r))),
      mx = Math.max(1, ...L.map((o) => o.g));
    return (
      (B1.length ? '<div class="d-boutons">' + B1.join('') + '</div>' : '') +
      '<h3>Essaie une autre règle</h3><form class="au-f" id="au-f"><label for="au-q2">Et si j\'avais…</label><input type="text" id="au-q2" autocomplete="off" enterkeyhint="go" placeholder="mangé deux fois moins dehors"><button type="submit" class="d-bt">Rejouer</button></form><p class="n-note au-non" id="au-non" role="status"></p><div class="au-idees">' +
      L.map(
        (o) =>
          '<div class="au-i"><button type="button" data-act="au-idee" data-r="' +
          e(JSON.stringify(o.r)) +
          '"><span>' +
          e(court(o.r)) +
          '</span><b>' +
          PC(o.g, {signe: 1, rond: 1}) +
          '</b><i style="width:' +
          Math.max(2, (o.g / mx) * 100).toFixed(1) +
          '%"></i></button>' +
          (S.R.length < 4
            ? '<button type="button" class="au-plus" data-act="au-ajouter" data-r="' +
              e(JSON.stringify(o.r)) +
              '" aria-label="Ajouter à la règle en cours : ' +
              e(court(o.r)) +
              '">' +
              NEO.svg(NEO.IC.plus, 20) +
              '</button>'
            : '') +
          '</div>'
      ).join('') +
      '</div>' +
      '<details class="au-det"><summary>D\'où viennent ces chiffres</summary>' +
      preuves(x, S.R)
        .map((t) => '<p>' + t + '</p>')
        .join('') +
      '<p>Je ne devine pas ce que tu aurais fait de cet argent : je compte seulement ce qui change.</p>' +
      (x.verse || S.R.some((r) => r.t !== 'avance')
        ? '<p>Livret A : ' +
          taux()
            .filter((q) => q[0] >= '2023-02')
            .map((q) => b.dec(q[1] * 100, 1) + NB + '%')
            .join(', puis ') +
          ', par quinzaine entière, intérêts versés le 31 décembre.</p>'
        : '') +
      '</details>'
    );
  }
  function recent(r) {
    // ce que la règle pèserait par mois en ce moment, d'après les trois derniers mois complets
    const S0 = viser(r),
      M = NEO.M,
      b = B();
    if (!S0) return 0;
    const L = [1, 2, 3].reduce((q) => q.concat(b.prevM(q.length ? q[q.length - 1] : M.cur)), []);
    return b.r2(
      -b.sum(
        passe().L.filter((x) => S0.has(x.i) && L.includes(x.mois)),
        (x) => x.v
      ) / 3
    );
  }
  function futur() {
    // la même règle, posée sur demain
    const r = S.R[S.sel];
    if (!r || r.recu) return '';
    const v =
      r.t === 'moins'
        ? (recent(r) * r.pc) / 100
        : r.t === 'ote'
          ? parMois(r.v, r.u)
          : r.par === 'mois'
            ? r.v
            : r.par === 'entree'
              ? (NEO.M.salaireMois(B().nextM(NEO.M.cur)) * r.pc) / 100
              : 0;
    return v >= 1
      ? 'Et si je dépense ' + Math.round(v) + ' € de moins par mois ?'
      : r.t === 'gain' && r.v > 0
        ? 'Et si je gagne ' + Math.round(r.v) + ' € de plus par mois ?'
        : '';
  }
  function garder() {
    // un poste entier : la règle devient un plafond par semaine, déjà suivi par la page
    const r = S.R[S.sel];
    if (!r || !r.f || r.recu || !((r.t === 'moins' && r.pc < 100) || r.t === 'plafond')) return null;
    const E = r.f.ents || [];
    if (
      E.length !== 1 ||
      E[0].t !== 'cat' ||
      E[0].v.length !== 1 ||
      r.f.min != null ||
      r.f.max != null ||
      r.f.wd ||
      (r.f.mots || []).length
    )
      return null;
    const v = r.t === 'plafond' ? (r.u === 'semaine' ? r.max : (r.max * 12) / 52) : (((recent(r) * (100 - r.pc)) / 100) * 12) / 52;
    return v >= 1 ? {c: E[0].v[0], v: Math.round(v)} : null;
  }
  function ecrire() {
    // tous les textes, d'après l'état
    const z = $('au');
    if (!z || !S.x) return;
    const x = S.x;
    z.classList.toggle('bas', x.gain < 0);
    $('au-q').innerHTML = question(S.R);
    if (!S.course) {
      $('au-n').innerHTML = PC(x.gain, {signe: 1});
      $('au-s').innerHTML = bilan(x);
      if (S.k == null) {
        dire(S.n - 1);
        $('au-lu').querySelector('.au-c').textContent = astuce();
      } else dire(S.k, corde(S.k));
    }
    $('au-faits').innerHTML = NEO.cles(faits(x, S.R));
  }
  function tout() {
    ecrire();
    $('au-regl').innerHTML = reglage();
    $('au-suite').innerHTML = suite();
    brancherC();
  }
  function brancherC() {
    const r = $('au-r');
    if (r)
      r.addEventListener('input', () => {
        const q = S.R[S.sel],
          cr = CRAN[q.t](q);
        q[cr[0]] = +r.value;
        r.style.setProperty('--p', jauge(cr, +r.value) + '%');
        if (S.course) finir();
        poser(S.R, {net: 1});
        $('au-v').innerHTML = VAL(q);
        ecrire();
      });
    if (r)
      r.addEventListener('change', () => {
        $('au-suite').innerHTML = suite();
        if (S.R.length > 1) $('au-regl').innerHTML = reglage();
        brancherC();
      });
    const f = $('au-f');
    if (f && !f._pret) {
      f._pret = 1;
      f.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const t = $('au-q2').value.trim();
        if (t) parler(t);
      });
    }
  }
  function parler(t) {
    // sa règle, avec ses mots
    const s = C.norm(t),
      c = lire(s, t) || lire(C.norm("et si j'avais " + t), "et si j'avais " + t);
    if (c && c.au.R.length) {
      $('au-q2').blur();
      changer(c.au.R);
      return;
    }
    if (c && c.au.matelas) {
      changer([{t: 'avance', v: A.matelas(passe().P).c / 100}]);
      return;
    }
    const r = c && C.repondre(c);
    $('au-non').innerHTML = r ? r.phrase : "Je n'ai pas compris cette règle. Dis-la avec un poste, une enseigne ou un montant.";
  }
  function changer(R, o) {
    S.sel = R.length - 1;
    S.k = null;
    if (S.course) finir();
    poser(
      R.map((r) => Object.assign({}, r)),
      o
    );
    tout();
    const z = $('au'),
      h = z && z.closest('.n-corps');
    if (h && h.scrollTop > 60) h.scrollTo({top: 0, behavior: NEO.reduit ? 'auto' : 'smooth'});
  }
  function toucher(cv) {
    let x0 = 0,
      y0 = 0,
      sur = false,
      tenu = false;
    const pos = (ev) => ev.clientX - cv.getBoundingClientRect().left;
    cv.addEventListener('pointerdown', (ev) => {
      if (ev.button) return;
      x0 = ev.clientX;
      y0 = ev.clientY;
      sur = true;
      tenu = false;
      if (ev.pointerType === 'mouse') {
        tenu = true;
        try {
          cv.setPointerCapture(ev.pointerId);
        } catch (z) {}
        viserJour(pos(ev));
      }
    });
    cv.addEventListener('pointermove', (ev) => {
      if (!sur) return;
      if (!tenu) {
        const dx = Math.abs(ev.clientX - x0);
        if (dx < 5 || dx < Math.abs(ev.clientY - y0)) return;
        tenu = true;
        try {
          cv.setPointerCapture(ev.pointerId);
        } catch (z) {}
      }
      viserJour(pos(ev), true);
    });
    ['pointerup', 'pointercancel'].forEach((k) =>
      cv.addEventListener(k, (ev) => {
        if (sur && !tenu && k === 'pointerup') viserJour(pos(ev));
        sur = false;
        tenu = false;
      })
    );
    cv.addEventListener('keydown', (ev) => {
      const d = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 30, PageDown: -30, Home: -1e5, End: 1e5}[ev.key];
      if (!d) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (S.course) finir();
      let k = S.k == null ? S.n - 1 : S.k;
      if (Math.abs(d) === 1) {
        const L = d > 0 ? S.cordes : S.cordes.slice().reverse(),
          c = ev.shiftKey ? null : L.find((q) => (d > 0 ? q.k > k : q.k < k));
        k = c ? c.k : k + d;
      } else k += d;
      S.k = bor(k, 0, S.n - 1);
      const c = corde(S.k);
      if (c && !NEO.reduit) {
        c.a = 7;
        c.t = performance.now();
        if (NEO.son && NEO.son.corde) NEO.son.corde(c);
      }
      dire(S.k, c);
      bouger();
    });
  }
  function ouvrir(R) {
    const L = R && R.length ? R : S.R.length ? S.R : [idees()[0] ? idees()[0].r : {t: 'cote', par: 'entree', pc: 10}];
    Object.assign(S, {k: null, sel: L.length - 1, course: 0, x: null, vue: []});
    NEO.feuille({
      id: 'autrefois',
      titre: 'Et si tu avais…',
      plein: true,
      classe: 'n-au',
      entete: ' ',
      html:
        '<div class="au" id="au"><div class="au-scene">' +
        (NEO.son ? NEO.son.bouton('au-son') : '') +
        '<div class="au-tete"><h2 class="au-q" id="au-q"></h2><p class="au-n" id="au-n"></p><p class="au-s" id="au-s"></p></div><div class="au-lu" id="au-lu"></div><div class="au-zone" id="au-zone"><canvas id="au-toile" tabindex="0" role="slider" aria-label="Le jour que tu regardes" aria-valuemin="0"></canvas></div></div>' +
        '<div class="au-cote"><div id="au-regl"></div><div class="d-boutons au-bts"><button type="button" class="d-bt fort" data-act="au-course" id="au-course">Rejouer mes 3 ans</button></div><div id="au-faits"></div><div id="au-suite"></div></div></div>',
      apres: (c, retour) => {
        S.zone = $('au-zone');
        S.cv = $('au-toile');
        S.ctx = S.cv.getContext('2d');
        toucher(S.cv);
        poser(L.length && !retour ? L.map((r) => Object.assign({}, r)) : S.R, {net: 1});
        S.cv.setAttribute('aria-valuemax', S.n - 1);
        tout();
        const go = () => {
          if (!S.cv) return;
          if (!mesurer()) {
            NEO.raf(go);
            return;
          }
          if (!retour) courir(FILM);
          bouger();
        };
        go();
        if (window.ResizeObserver) {
          S.ro = new ResizeObserver(() => {
            if (S.zone && S.zone.clientWidth && (S.zone.clientWidth !== S.W || S.zone.clientHeight !== S.H)) {
              mesurer();
              bouger();
            }
          });
          S.ro.observe(S.zone);
        }
      },
      fermee: () => {
        if (S.raf) NEO.caf(S.raf);
        S.raf = 0;
        S.course = 0;
        if (S.ro) S.ro.disconnect();
        S.ro = null;
        S.cv = S.zone = S.ctx = null;
      }
    });
  }
  const lireR = (b) => {
    try {
      return [].concat(JSON.parse(b.dataset.r));
    } catch (x) {
      return null;
    }
  };
  Object.assign(NEO.ACTES, {
    autrefois: (b) => ouvrir(b && b.dataset && b.dataset.r ? lireR(b) : null),
    'au-idee': (b) => changer(lireR(b)),
    'au-ajouter': (b) => changer(S.R.concat(lireR(b))),
    'au-choisir': (b) => {
      S.sel = +b.dataset.k;
      tout();
    },
    'au-retirer': (b) => changer(S.R.filter((r, k) => k !== +b.dataset.k)),
    'au-per': (b) => {
      const o = PER()[+b.dataset.k][1];
      S.R[S.sel] = Object.assign({}, S.R[S.sel], {de: o.de, a: o.a, nomPer: o.nomPer});
      if (S.course) finir();
      poser(S.R);
      tout();
    },
    'au-course': () => {
      if (S.course && S.duree === LENTE) finir();
      else courir(LENTE);
    },
    'au-ops': () =>
      NEO.feuilleOps(
        S.x.touches.map((t) => passe().par.get(t.y.i)).sort((a, z) => (a.date < z.date ? 1 : -1)),
        'Ce qui change'
      ),
    'au-garder': (b) => {
      const R = window.BUDGET_PLUS_API.REG,
        Q = Object.assign({}, R.get('plafonds', {}));
      Q[b.dataset.c] = +b.dataset.v;
      R.set('plafonds', Q);
      B().toast('Plafond posé : ' + b.dataset.v + ' € par semaine. Je te préviens avant.');
    }
  });

  /* ---------- 11. dans « Explorer » ---------- */
  const FOURCHE =
    '<path d="M3.5 16.500c5 0 5.500-.5 8-4.500 2.300-3.700 4.500-5.500 8.500-5.500"/><path d="M11 12.800c1.800 2.600 4.500 3.700 9 3.700" stroke-opacity=".55"/><path d="M17 3.500l3.200 3L17 9.500"/>';
  NEO.module('explorer', {
    id: 'autrefois',
    ordre: 8,
    haut: 520,
    cadran: {
      nom: 'Et si tu avais…',
      signe: FOURCHE,
      lire: () => {
        const o = idees()[0];
        return o
          ? [
              PC(o.g, {signe: 1, rond: 1}),
              o.r.t === 'avance' ? "aujourd'hui, avec " + P(o.r.v) + " d'avance au départ" : "aujourd'hui, si : " + e(court(o.r))
            ]
          : null;
      }
    },
    rendre: () => {
      const L = idees();
      if (!L.length)
        return NEO.bloc('Et si tu avais…', '', '<p class="d-phrase">Il me faut plus d\'opérations pour rejouer ton passé.</p>');
      const o = L[0],
        x = rejouer([o.r]),
        m = o.r.t === 'avance',
        b = B();
      return NEO.bloc(
        'Et si tu avais…',
        'Tes 3 ans rejoués avec une autre règle, opération par opération.',
        '<button type="button" class="au-carte" data-act="autrefois" data-r="' +
          e(JSON.stringify([o.r])) +
          '"><span class="au-p">' +
          (m ? 'Avec <b>' + PC(x.C[0] - passe().P.A[0]) + "</b> d'avance au départ" : e(court(o.r))) +
          '</span><strong>' +
          PC(x.gain, {signe: 1}) +
          '</strong><span class="au-p">' +
          (m
            ? b.plural(x.zero.apres, 'jour') + ' sous zéro au lieu de ' + x.zero.avant + ', et ' + PC(x.frais.c) + ' de frais jamais payés.'
            : "sur ton compte aujourd'hui.") +
          '</span>' +
          vignette(x, 340, 110) +
          '</button>' +
          legende +
          '<div class="au-idees">' +
          L.slice(1, 5)
            .map(
              (q) =>
                '<div class="au-i"><button type="button" data-act="autrefois" data-r="' +
                e(JSON.stringify([q.r])) +
                '"><span>' +
                e(court(q.r)) +
                '</span><b>' +
                PC(q.g, {signe: 1, rond: 1}) +
                '</b><i style="width:' +
                Math.max(2, (q.g / Math.max(1, L[1].g)) * 100).toFixed(1) +
                '%"></i></button></div>'
            )
            .join('') +
          '</div><div class="d-boutons"><button type="button" class="d-bt fort" data-act="autrefois" data-r="' +
          e(JSON.stringify([L[1] ? L[1].r : o.r])) +
          '">Rejouer mon passé</button><button type="button" class="d-bt" data-act="demander" data-q="Quelle avance il me faut pour ne plus être à découvert ?">Quelle avance garder ?</button></div>',
        {c: 'au-bloc'}
      );
    }
  });
  if (NEO.touches)
    NEO.touches.push({
      k: 'b',
      n: 'Et si tu avais…',
      court: 'Et si',
      d: 'Tes 3 ans rejoués avec une autre règle.',
      f: () => ouvrir(null),
      g: 'voir'
    });
  NEO.autrefois = {
    lire,
    compris,
    choix,
    nom: (c) => (c.au.matelas ? "L'avance qui manquait" : 'Et si tu avais : ' + (c.au.R || []).map(court).join(', ')),
    sait: (c) => c.m === 'autrefois',
    ouvrir,
    etat: S,
    rejouer,
    passe,
    idees,
    question,
    court,
    viser,
    faits,
    changer,
    courir,
    poser,
    parler
  };
})();
