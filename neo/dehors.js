'use strict';
/* Le cerveau sait ce qui se passe dehors : « le SMIC est à combien ? », « et si le gazole passe à 2,30 € ? », « 100 dollars en euros », « quoi de neuf ? », « tu lis quoi ? ».
   Chaque valeur vient de MESURES et de FIL : la même que sur la Terre, le tableau et la fiche. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    X = () => window.MESURES,
    FI = () => window.FIL;
  if (!NEO || !C) return;
  const B = () => window.BUDGET,
    M = () => NEO.M,
    e = (s) => B().esc(s),
    dit = (t) => e(NEO.typo(t)),
    TX = (t) => NEO.texte(t),
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    bas = (s) => B().min1(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const L0 = () => (X() ? X().liste(M(), X().robotLu()) : []),
    an = (d) => B().fj(d) + (d.slice(0, 4) === M().today.slice(0, 4) ? '' : ' ' + d.slice(0, 4)),
    le = (d) => {
      const j = B().diffDays(M().today, d);
      return j === 0 ? "aujourd'hui" : j === 1 ? 'demain' : 'le ' + an(d);
    };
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
      ),
    K2 = (c, m, o) => cadre(Object.assign({q: c.q, m}, o || {}));

  /* ---------- 1. reconnaître ---------- */
  const MOTS = {
    // les façons de nommer chaque chiffre, sans accents
    smic: 'smic|salaire minimum',
    'sans-retenue': 'part sans retenue|exoneration (?:des |d )?apprentis?|seuil d exoneration|cotisations (?:des |d )?apprentis?',
    'syntec-23': 'minimum syntec|grille syntec|syntec 2 3|etam 2 3|minimum (?:de ma |de la )?convention(?: collective)?',
    bareme:
      'bareme|seuil (?:de l |d )?(?:impots?|imposition)|tranches? (?:de l |d )?impots?|(?:a partir de combien|quand) (?:je paye|je paie|on paye|on paie|paye t on) (?:des |de l )?impots?',
    'livret-a': 'livrets? a|taux (?:du|des) livrets?|livrets',
    lep: 'lep|livret d epargne populaire',
    bce: 'bce|banque centrale(?: europeenne)?|taux directeurs?',
    gazole:
      'gazole|gasoil|diesel|prix (?:du|de l|de|a la|au) (?:carburant|essence|litre|pompe)|litres? (?:de|d) (?:gazole|gasoil|diesel|essence|carburant)|a la pompe|(?:carburant|essence) (?:est |c est )?a combien|a combien (?:est|c est) (?:l |le )?(?:essence|carburant)|combien coute (?:l |le )?(?:essence|carburant)(?= $)|(?:prix (?:du|d un)|combien (?:coute )?(?:le|un)|c est combien (?:le|un)) plein(?: (?:d essence|de gazole|de carburant))?|(?:essence|carburant|plein|pompe|station)(?: (?:la|le|les|l|qui|est|a|au|soit|essence|service))* (?:moins|pas) chere?s?|(?:moins|pas) chere?s? (?:(?:pour|en|l|le|la|du|d|de|mon|faire) )*(?:essence|carburant|plein|pompe|station)',
    dollar: 'dollars?|taux de change|cours de l euro|euro en dollars?',
    'claude-max': '(?:prix|tarif) (?:de |du |d )?(?:l )?(?:abonnement )?claude(?: max)?',
    'apple-music': '(?:prix|tarif) (?:de |du |d )?(?:l )?(?:abonnement )?apple(?: music)?',
    'prix-france': 'inflation (?:en france|francaise|nationale)|prix en france',
    'prix-guadeloupe':
      'inflation|hausse des prix|les prix (?:augmentent|montent|ont (?:augmente|monte)|vont (?:augmenter|monter|baisser|grimper)|en guadeloupe)|cout de la vie|vie chere'
  };
  const RE = Object.keys(MOTS).map((k) => [k, new RegExp(' (?:' + MOTS[k] + ') ')]);
  // « combien j'ai dépensé en… », « mes heures au SMIC », « mon inflation » : d'autres instruments répondent
  const SORTI =
    /\b(depens\w*|achete\w*|preleve\w*|prelevements?|transactions?|operations?|combien chez|derniere fois|combien de fois|heures?|mon inflation|primes?|versements?|vire|virements?|clarifi\w*|mes factures?)\b|\b(?:j ai|je t ai|on a) (?:mis|pris|paye|claque|donne)\b|\bme coute\w*\b/;
  const TH = [
    ['paye', /\b(paye|paie|salaire|contrat|apprentis?|alternance|boulot|emploi|embauche)\b/],
    ['comptes', /\b(banques?|comptes?|epargne|livrets?|placements?)\b/],
    ['voiture', /\b(voiture|essence|gazole|assurance|carburant|auto)\b/],
    ['factures', /\b(telephone|forfait|abonnements?|factures?|orange|free|apple|claude)\b/],
    ['prix', /\b(prix|courses|inflation|tabac|vie chere)\b/],
    ['aides', /\b(aides?|caf|apl|prime d activite)\b/],
    ['projets', /\b(projets?|quebec|montreal|canada|voyages?)\b/]
  ];
  const nombre = (s) => {
    const m =
      s.match(
        / (?:a|de|au|vaut|valait|coute|coutait|passe|passait|monte|montait|tombe|tombait|descend|descendait|atteint|atteignait|etait) (?:a )?(\d+(?:\.\d+)?) /
      ) ||
      s.match(/ (\d+(?:\.\d+)?) (?:euros?|dollars?|pour cent|pourcents?|litres?) /) ||
      s.match(/ (\d+(?:\.\d+)?) /);
    return m ? +m[1] : null;
  };
  // « augmente de 2 % », « baisse de 10 centimes » : la valeur visée part de celle d'aujourd'hui
  function vise(q, s, m) {
    const r =
      /\b(augment\w*|mont\w*|hausse|prend\w*|prenait|gagn\w*|baiss\w*|descend\w*|perd\w*|chut\w*|diminu\w*) (?:encore )?(?:de )?(\d+(?:[.,]\d+)?)\s*(%|pour cent|€|euros?|centimes?|cts?|points?|\$|dollars?)?/.exec(
        String(q || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[\u00a0\u202f]/g, ' ')
      );
    if (r) {
      const x = parseFloat(r[2].replace(',', '.')),
        u = r[3] || '',
        g = /^(baiss|descend|perd|chut|diminu)/.test(r[1]) ? -1 : 1,
        d = /^(cent|ct)/.test(u) ? x / 100 : /^(%|pour)/.test(u) && !/^%/.test(m.unite) ? (m.v * x) / 100 : x;
      const usd = m.id === 'dollar' && / dollars? (?:\w+ )?(?:augment|mont|prend|prenait|gagn|baiss|descend|perd|chut|diminu)/.test(s);
      if (usd) return /^(cent|ct|€|eur)/.test(u) ? 1 / (1 / m.v + g * (/^c/.test(u) ? x / 100 : x)) : m.v / (1 + (g * x) / 100);
      return m.v + g * d;
    }
    // le nombre écrit en lettres : « prend vingt centimes »
    const l =
      / (augment\w*|mont\w*|prend\w*|grimp\w*|baiss\w*|descend\w*|perd\w*|diminu\w*) (?:encore )?(?:de )?(\d+(?:\.\d+)?) euros /.exec(s);
    if (l) return m.v + (/^(?:baiss|descend|perd|diminu)/.test(l[1]) ? -1 : 1) * +l[2];
    return nombre(s);
  }
  // une valeur sans rapport avec ce chiffre (« le SMIC à 2 € ») n'est pas une hypothèse
  const possible = (m, v) => {
    const i = X().impact(M(), m),
      q = i && i.curseur;
    return v != null && q && v >= q.min * 0.4 && v <= q.max * 2.5 ? Math.round(v * 1e4) / 1e4 : null;
  };
  function mesureDe(s) {
    let r = null;
    const D = L0();
    RE.forEach(([k, re]) => {
      const m = re.exec(s);
      if (m && D.some((x) => x.id === k) && (!r || m[0].length > r.l)) r = {id: k, l: m[0].length};
    });
    return r && r.id;
  }
  // « si l'essence prend 20 centimes », « c'est combien le litre ? », « combien de litres j'ai mis ? » : le prix d'un litre à la pompe
  function litre(s0, q, K) {
    const T = (re) => re.test(s0),
      li = T(/ litres? /);
    if (
      !T(/ (?:essence|gazole|gasoil|diesel|carburants?|pleins?|pompe|litres?) /) ||
      (li && T(/ litres? (?:de |d )(?!essence|gazole|gasoil|diesel|carburant)/))
    )
      return null;
    const m = X().trouver(M(), 'gazole');
    if (!m || !(m.v > 0)) return null;
    if (T(/ (?:si|et si|imagine que) .*(?:augment|mont|prend|prenn|grimp|flamb|baiss|diminu|descend|perd|pass|tomb|est a|etait a)/)) {
      const x = s0.match(/ (\d+(?:\.\d+)?) euros /);
      if (!x || !(li || +x[1] <= 1)) return null;
      const z = possible(m, vise(q, s0, m));
      return K('mesure', z != null ? {mesure: 'gazole', si: z} : {mesure: 'gazole'});
    }
    const eu = s0.match(/ (\d+(?:\.\d+)?) euros /),
      lt = s0.match(/ (\d+(?:\.\d+)?) litres? /);
    if (T(/ combien de litres? /))
      return eu
        ? K('mesure', {mesure: 'gazole', combien: +eu[1], unite: '€'})
        : K('mesure', {
            mesure: 'gazole',
            litres: 1,
            per: C.periodes(s0, M(), false)
              .P.filter((p) => !p.futur)
              .slice(0, 1)
          });
    if (lt && !eu && T(/ (?:combien|coute\w*|fait|font|prix) /)) return K('mesure', {mesure: 'gazole', combien: +lt[1], unite: 'L'});
    if (T(/ (?:combien|prix|cout\w*|vaut|c est quoi) .*litre /) && !T(/ \d+(?:\.\d+)? (?:euros|litres?) /))
      return K('mesure', {mesure: 'gazole'});
    return null;
  }
  // la presse du matin et la tournée du robot
  const PRESSE =
    /\b(?:la une|a la une|la presse|revue de presse|les journaux|ton journal|mon journal|(?:les|des|tes|quels?) (?:gros )?titres(?! de (?:sejour|transport|propriete)))\b/;
  const TOURNEE =
    /\b(?:robots?|(?:la|ta|sa) tournee|combien de pages|quelles? pages?|pages? (?:lues?|ouvertes?)|(?:tu as|as tu|t as) lu (?:quoi|combien))\b/;
  function lire(s0, q, prec) {
    if (!X() || !L0().length) return null;
    const T = (re) => re.test(s0),
      K = (m, o) => cadre(Object.assign({q, s0, m}, o)),
      th = () => (TH.find((x) => T(x[1])) || [])[0] || null;
    if (prec && prec.m === 'mesure') {
      // « et le LEP ? », « et à 2,50 € ? », « qui le dit ? »
      if (T(/^ (?:qui (?:le |la )?dit|c est sur|t es sur|tu es sur|et c est sur|quelles? sources?|source|lu ou|tu l as lu ou)\b/))
        return K('mesure', {mesure: prec.mesure, qui: true});
      if (T(/^ (?:et|ou|sinon|alors)\b/) && !T(SORTI)) {
        const k = mesureDe(s0),
          v = nombre(s0);
        if (k) return K('mesure', {mesure: k});
        const pm = X().trouver(M(), prec.mesure),
          z = v != null && pm ? possible(pm, vise(q, s0, pm)) : null;
        if (z != null) return K('mesure', {mesure: prec.mesure, si: z});
      }
    }
    const lt = litre(s0, q, K);
    if (lt) return lt;
    if (prec && /^(?:nouvelles|neuf)$/.test(prec.m) && T(/^ (?:et|ou|sinon|sur|pour)\b/) && th()) return K('nouvelles', {theme: th()});
    if (
      NEO.inflation &&
      T(
        /\b(?:mon|ma|mes|ton) (?:propre )?(?:inflation|hausse des prix|panier)\b|\b(?:mes|tes) prix (?:\w+ ){0,3}(?:augmente\w*|monte\w*|baisse\w*|plus chere?s?|pris combien)\b|\b(?:mes|tes|les) (?:achats|courses) (?:\w+ ){0,3}(?:plus chere?s?|pris combien)\b|\bprix (?:de|des) (?:mes |les |tes )?(?:achats|courses)\b|\b(?:inflation|hausse des prix) (?:a|pour) moi\b|\b(?:est ce que )?tout (?:augmente|devient plus cher)\b|\bvie (?:est|devient) (?:plus |trop )?chere (?:pour moi)?\b/
      )
    )
      return K('perso');
    if (window.MATIN && window.MATIN.titres(M())) {
      // le sujet nommé, s'il est à la une ; sinon son thème ; sinon le sujet quand même, pour dire qu'il n'y a rien
      const su = window.MATIN.sujetDit(s0),
        la = su && window.MATIN.sujets(M()).some((g) => g.nom === su),
        quoi = la || !th() ? {sujet: su, theme: null} : {sujet: '', theme: th()};
      if (T(PRESSE)) return K('titres', quoi);
      if (prec && prec.m === 'titres' && T(/^ (?:et|ou|sinon|sur|pour)\b/) && (su || th())) return K('titres', quoi);
      if (T(TOURNEE) && !T(/\b(?:cuisine|aspirateur|tondeuse|depens\w*|achete\w*|paye|coute\w*)\b/)) return K('tournee');
    }
    // « l'essence va augmenter ? », « le SMIC va monter ? » : personne ne le sait ; je dis où on en est, et quand ça peut bouger
    const va =
        T(/ (?:va|vont|devrait|devraient|risque|peut|quand) .*(?:augment|mont|grimp|baiss|diminu|descend|chang|boug)\w* /) &&
        (!T(/ (?:ma|mes|mon) /) || T(/ impots? /)),
      k = T(SORTI)
        ? null
        : va && T(/ impots? /) && X().trouver(M(), 'bareme')
          ? 'bareme'
          : mesureDe(s0) ||
            (va && T(/ (?:essence|gazole|gasoil|diesel|carburants?|sans plomb) /) && X().trouver(M(), 'gazole') ? 'gazole' : null);
    if (k && va && !/\d/.test(s0)) return K('mesure', {mesure: k, avenir: 1});
    // « je vais payer des impôts ? », « combien d'impôts je paie ? » : ta situation d'abord
    if (
      T(/ (?:impots?|imposable|impose) /) &&
      T(/ (?:pay\w*|combien|impose|imposable|dois|quand) /) &&
      !T(/ (?:declar\w*|fiscale?|foncier|locaux?|locale) /) &&
      X().trouver(M(), 'bareme')
    )
      return K('mesure', {mesure: 'bareme', impot: 1});
    if (k) {
      const mk = X().trouver(M(), k),
        v = nombre(s0),
        si = T(/^ (?:et )?si\b| (?:passait|montait|tombait|descendait|valait|coutait|atteignait|si jamais) /);
      if (si) {
        const z = v != null ? possible(mk, vise(q, s0, mk)) : null;
        return K('mesure', z != null ? {mesure: k, si: z} : {mesure: k});
      }
      if (v != null && (k === 'dollar' || k === 'gazole' || k === 'livret-a' || k === 'lep') && T(/ euros? | dollars? | litres? /))
        return K('mesure', {mesure: k, combien: v, unite: T(/ \d+(?:\.\d+)? dollars? /) ? '$' : T(/ \d+(?:\.\d+)? litres? /) ? 'L' : '€'});
      if (!C.periodes(s0, M(), false).P.some((p) => !p.futur && p.b < M().cur + '-01') || T(/\b(?:etait|valait|coutait)\b/))
        return K('mesure', {mesure: k});
    }
    if (
      T(
        /\b(?:combien de|quelles?|tes|les) (?:sources?|sites?|organismes?)\b|\bd ou (?:viennent|sortent|tu sors|tu tires|tires tu) (?:tes|les) (?:infos?|informations?|nouvelles)\b|\bou (?:est ce que )?tu (?:lis|cherches|regardes|t informes)\b|\btu lis (?:quoi|ou|quels?)\b|\bou lis tu\b|\bsources? (?:qui (?:ne )?(?:repond\w*|marche\w*)|en panne|muettes?)\b/
      )
    )
      return K('sources');
    if (
      T(
        /\b(?:tu guettes|guettes tu|que guettes|tu attends quoi|qu est ce que tu attends|qu attends tu|prochaines? (?:annonces?|nouvelles?|dates? (?:a surveiller|importantes?))|tu vas (?:verifier|relire|surveiller) quoi|qu est ce qui va changer|que va t il se passer|bientot du nouveau)\b/
      )
    )
      return K('guet');
    if (
      T(
        /\b(?:quoi de neuf|du neuf|quoi de nouveau|du nouveau|des nouveautes|quelles? nouveautes?|les nouveautes|les actus?|des actus?|quelles? actus?|actus?|l actu|l actualite|les actualites|actualites|les infos|les news|des news|news|dernieres (?:nouvelles|infos)|(?:des|les|quelles?|tes) nouvelles|que se passe t il|qu est ce qui se passe|il se passe quoi|ca parle de quoi)\b/
      ) &&
      !T(/ apres (?:la |ma )?(?:paye|paie) /) &&
      !T(/\b(?:depenses?|operations?|depuis (?:hier|ma|la) )/)
    )
      return K('nouvelles', {theme: th()});
    return null;
  }

  /* ---------- 2. répondre ---------- */
  const R = {},
    tuile = (m) => (NEO.chiffres && NEO.chiffres.tuile ? '<div class="ms-seul">' + NEO.chiffres.tuile(m) + '</div>' : ''),
    voirM = (m) => ['Voir ce chiffre', 'ms-ouvrir', ' data-id="' + e(m.id) + '"'],
    voirA = (nom, k) => [nom, 'de-voir', ' data-k="' + k + '"'];
  const EX = {
    smic: [2000, 'Et si le SMIC passait à 2 000 € ?'],
    gazole: [2.4, 'Et si le gazole passait à 2,40 € ?'],
    dollar: [1.15, 'Et si un euro valait 1,15 $ ?'],
    'livret-a': [3, 'Et si le Livret A passait à 3 % ?'],
    lep: [4, 'Et si le LEP passait à 4 % ?'],
    'syntec-23': [2100, 'Et si ce minimum passait à 2 100 € ?']
  };
  const quiDit = (m) => 'Lu chez ' + liste(m.accord.map((x) => X().leNom(x.nom))) + (m.lu ? ', le ' + B().fj(X().jourLu(m.lu)) : '') + '.',
    liste = (L) => {
      const U = [...new Set(L)].map((x) => dit(x));
      return U.length > 1 ? U.slice(0, -1).join(', ') + ' et ' + U[U.length - 1] : U[0] || '';
    };
  const VOISINS = {
    smic: ['syntec-23', 'sans-retenue'],
    'livret-a': ['lep', 'bce'],
    lep: ['livret-a', 'bce'],
    bce: ['livret-a'],
    gazole: ['prix-guadeloupe'],
    dollar: ['claude-max'],
    'claude-max': ['dollar'],
    'prix-guadeloupe': ['prix-france', 'gazole'],
    'prix-france': ['prix-guadeloupe', 'smic'],
    bareme: ['smic'],
    'sans-retenue': ['smic'],
    'syntec-23': ['smic'],
    'apple-music': ['dollar']
  };
  R.mesure = (c) => {
    const b = B(),
      m = X().trouver(M(), c.mesure);
    if (!m) return null;
    const i = X().impact(M(), m),
      q = i && i.curseur,
      V = X().VERDICTS[m.badge],
      suites = [
        q && EX[m.id] && c.si == null ? [EX[m.id][1], K2(c, 'mesure', {mesure: m.id, si: EX[m.id][0]})] : null,
        c.qui ? null : ['Qui le dit ?', K2(c, 'mesure', {mesure: m.id, qui: true})]
      ]
        .concat(
          (VOISINS[m.id] || []).map((k) => {
            const x = X().trouver(M(), k);
            return x ? [x.nom, K2(c, 'mesure', {mesure: k})] : null;
          }),
          [['Quoi de neuf ?', K2(c, 'nouvelles')]]
        )
        .filter(Boolean)
        .slice(0, 4);
    const base = {gros: m.v, ops: [], n: 0, act: voirM(m), suites, source: quiDit(m), court: X().ecrire(m)},
      val = '<b>' + dit(X().ecrire(m)) + '</b>';
    if (c.qui)
      return Object.assign(base, {
        gros: m.accord.length,
        court: b.plural(m.accord.length, 'organisme'),
        phrase:
          dit(m.nom) +
          ' : ' +
          (m.accord.length > 1
            ? '<b>' + m.accord.length + ' organismes</b> donnent la même valeur, ' + dit(X().ecrire(m)) + '.'
            : m.badge === 'officielle'
              ? "une seule source, mais c'est elle qui fixe ce chiffre."
              : "une seule source pour l'instant, je cherche la deuxième."),
        html:
          '<div class="n-liste">' +
          X()
            .parOrganisme(m.lectures)
            .map((x) =>
              NEO.ligne(dit(x.nom), x.v == null ? 'muette' : dit(X().ecrire(m, x.v)), {
                puce: m.accord.includes(x) ? V[1] : x.v == null || x.depuisPanne ? '#ff8d78' : '#b4b0c6',
                sous:
                  (x.le ? 'lu ' + le(X().jourLu(x.le)) : '') +
                  (x.role === 'avant' ? ', ' + X().depassee(x) : x.etat === 'retard' && x.v != null ? ', ' + x.pourquoi : ''),
                act: 'ms-ouvrir',
                data: ' data-id="' + e(m.id) + '"'
              })
            )
            .join('') +
          '</div>'
      });
    if (c.impot && i && i.t) {
      const D = String(i.t).split(/\. (?=[A-ZÀÉÈÊÎÔ])/);
      return Object.assign(base, {
        gros: 0,
        court: null,
        phrase: '<b>' + TX(D[0].replace(/\.$/, '')) + '.</b>',
        notes: D.slice(1)
          .map((x) => TX(x.replace(/\.$/, '') + '.'))
          .concat([
            'Ce qui ne paie rien : ' +
              dit(X().ecrire(m)) +
              (m.detail ? ' ' + dit(/^(?:par|brut|sur)\b/.test(m.detail) ? m.detail : '(' + m.detail + ')') : '') +
              '.'
          ])
      });
    }
    if (c.avenir) {
      const jr = M().today,
        p = m.prochain && m.prochain.le && m.prochain.le >= jr ? m.prochain : null,
        ecrit = m.depuis && m.depuis > jr, // le changement est déjà publié, il attend sa date
        av = m.avant && m.avant.v != null && m.avant.v !== m.v && !/^prix-/.test(m.id) ? m.avant.v : null;
      return Object.assign(base, {
        phrase:
          '<b>' +
          (m.id === 'bareme'
            ? ecrit && av != null && m.v > av
              ? "Non, plutôt l'inverse"
              : "Rien ne l'annonce"
            : ecrit
              ? 'Oui, ' + le(m.depuis)
              : p && p.v != null
                ? maj(dit((p.sens ? p.sens + ' ' : '') + X().ecrire(m, p.v))) + ' attendu ' + le(p.le)
                : p
                  ? (p.stable ? 'Pas ' : 'Réponse ') + le(p.le)
                  : 'Je ne le devine pas') +
          '.</b> ' +
          (m.id === 'bareme'
            ? 'La part de ton revenu qui ne paie rien ' + (ecrit ? 'passe à ' + val + ' ' + le(m.depuis) : 'est de ' + val)
            : maj(dit(m.nom)) + ' : ' + val + (ecrit ? '' : " aujourd'hui")) +
          (av != null
            ? ', contre ' +
              dit(X().ecrire(m, av)) +
              (ecrit
                ? ' jusque-là'
                : m.cours
                  ? ' ' + le(m.avant.du)
                  : m.depuis === jr
                    ? " jusqu'à hier"
                    : m.depuis
                      ? ' avant ' + le(m.depuis)
                      : ' avant')
            : '') +
          '.',
        notes: [
          p && p.t ? TX(p.t) : ecrit ? '' : 'Je le surveille, et je te dis quand il bouge.',
          p && p.n ? 'Lu chez ' + dit(p.n) + '.' : '',
          i && i.t ? TX(i.t) : ''
        ]
      });
    }
    if (c.si != null && q) {
      const r = q.f(c.si),
        d = b.r2(r.v),
        per = r.per === 'mois' ? ' par mois' : ' par an';
      return Object.assign(base, {
        gros: d,
        court: (d >= 0 ? '+' : '−') + b.eur(Math.abs(d)),
        phrase:
          maj(dit(q.nom.replace(/^Si /, 'si '))) +
          ' ' +
          dit(X().ecrire(m, c.si)) +
          ' : ' +
          (Math.abs(d) < 0.005 ? '<b>rien ne change</b> pour toi.' : '<b>' + P(d, {signe: 1}) + per + '</b>.'),
        notes: [TX(maj(r.t.replace(/\.$/, '')) + '.'), "Aujourd'hui : " + dit(X().ecrire(m)) + '.'],
        suites: [[m.nom, K2(c, 'mesure', {mesure: m.id})]].concat(suites.slice(0, 3))
      });
    }
    if (c.litres) {
      // tes litres : ce que tu as payé, au prix du litre ce jour-là (le même plafond dans toutes les stations)
      // chaque plein est compté au prix de son jour : toute l'histoire des prix sert, pas seulement les deux derniers
      const auj = M().today,
        HP = m.histoire.length ? m.histoire : [{du: auj.slice(0, 8) + '01', v: m.v}],
        k0 = HP.length - 1,
        d0 = HP[0].du,
        pe = (c.per || [])[0] || null,
        dv = pe ? (pe.a > d0 ? pe.a : d0) : HP[Math.max(0, k0 - 1)].du,
        fv = pe && pe.b < auj ? pe.b : auj,
        marche = (j) => {
          let k = 0;
          HP.forEach((x, i) => {
            if (x.du <= j) k = i;
          });
          return k;
        },
        L = C.filtrer(cadre({m: 'depense', ents: C.entites(' essence ', M(), false).E.slice(0, 1)}), null).filter(
          (y) => y.v < 0 && y.k === 'depense' && y.date >= dv && y.date <= fv
        ),
        quand = fv < dv ? '' : fv < auj ? ' ' + b.duAu(dv, fv) : ' depuis le ' + b.fj(dv),
        prixDit = [...new Set(L.map((y) => marche(y.date)))]
          .sort((x, y) => y - x)
          .map((k) => {
            // « tel prix en décembre », « tel autre depuis le 1er février » : d'où vient chaque litre
            const du = HP[k].du,
              au = k < k0 ? b.addDays(HP[k + 1].du, -1) : null,
              mois = au && du.slice(8) === '01' && au === b.addDays(b.nextM(du.slice(0, 7)) + '-01', -1);
            return (
              dit(X().ecrire(m, HP[k].v)) +
              (!au
                ? ' depuis le ' + b.fj(du)
                : mois
                  ? ' en ' + (b.diffDays(du, auj) > 300 ? b.fml(du.slice(0, 7)) : b.MOISL[+du.slice(5, 7) - 1])
                  : ' ' + b.duAu(du, au))
            );
          }),
        nb = L.reduce((a, y) => a - y.v / HP[marche(y.date)].v, 0),
        tot = b.r2(L.reduce((a, y) => a - y.v, 0)),
        lo = nb.toLocaleString('fr-FR', {maximumFractionDigits: nb < 10 ? 1 : 0});
      return Object.assign(base, {
        gros: nb,
        court: lo + ' litres',
        phrase:
          fv < dv
            ? "Je n'ai pas le prix du litre avant le " + b.fj(d0) + ' : je ne peux pas compter tes litres.'
            : L.length
              ? 'Environ <b>' + lo + ' litres</b>' + quand + ', pour ' + P(tot) + ' en ' + b.plural(L.length, 'fois', 'fois') + '.'
              : 'Aucun plein vu' + quand + '.',
        notes: [
          !L.length ? '' : 'Compté au prix maximum du gazole, le même dans toute la Guadeloupe : ' + b.etListe(prixDit, 4) + '.',
          'Ta banque ne donne pas les litres : seulement la somme.'
        ],
        ops: L,
        suites: [
          [m.nom, K2(c, 'mesure', {mesure: m.id})],
          ['Tes dépenses en essence', cadre({m: 'depense', ents: C.entites(' essence ', M(), false).E.slice(0, 1)})]
        ].concat(suites.slice(0, 2))
      });
    }
    if (c.combien != null) {
      // convertir avec le chiffre du jour
      const n = c.combien,
        f2 = (v, u) =>
          v.toLocaleString('fr-FR', {maximumFractionDigits: 2, minimumFractionDigits: v % 1 ? 2 : 0}).replace(/\u202f/g, '\u00a0') +
          '\u00a0' +
          u;
      let t = '',
        g = 0;
      if (m.id === 'dollar') {
        g = c.unite === '$' ? n / m.v : n * m.v;
        t = c.unite === '$' ? f2(n, '$') + ' = <b>' + P(g) + '</b>' : P(n) + ' = <b>' + f2(b.r2(g), '$') + '</b>';
      } else if (m.id === 'gazole') {
        g = c.unite === 'L' ? n * m.v : n / m.v;
        t =
          c.unite === 'L'
            ? f2(n, n > 1 ? 'litres' : 'litre') + ' de gazole = <b>' + P(g) + '</b>'
            : P(n) + ' de gazole = <b>' + f2(Math.round(g * 10) / 10, 'litres') + '</b>';
      } else {
        g = (n * m.v) / 100;
        t = P(n) + ' laissés un an sur un ' + dit(m.nom) + ' rapportent <b>' + P(g) + '</b>';
      }
      return Object.assign(base, {
        gros: g,
        court:
          m.id === 'gazole' && c.unite !== 'L'
            ? Math.round(g) + ' litres'
            : m.id === 'dollar' && c.unite !== '$'
              ? f2(b.r2(g), '$')
              : b.eur(g),
        phrase: t + '.',
        notes: [dit(m.nom) + ' : ' + dit(X().ecrire(m)) + (m.detail ? ', ' + dit(m.detail) : '') + '.']
      });
    }
    const h = m.prochain,
      N = [
        // « où est l'essence la moins chère ? » : ce que je sais, et ce que je n'ai pas
        m.id === 'gazole' && / (?:moins|pas) chere?s? /.test(c.s0 || '')
          ? "C'est un plafond, le même partout en Guadeloupe : aucune station ne peut vendre plus cher. Le prix de chaque station, je ne l'ai pas."
          : '',
        i && i.t ? TX(i.t) : '',
        m.avant && m.depuis && m.depuis <= M().today
          ? (m.mois ? 'En ' + b.fml(m.avant.du.slice(0, 7)) : m.cours ? 'Le ' + an(m.avant.du) : 'Avant le ' + an(m.depuis)) +
            ' : ' +
            dit(X().ecrire(m, m.avant.v)) +
            '.'
          : '',
        h && h.stable
          ? 'La suite : ' + TX(bas(h.t || ''))
          : h && h.le
            ? 'La suite, ' +
              le(h.le) +
              ' : ' +
              (h.v != null ? dit((h.sens ? h.sens + ' ' : '') + X().ecrire(m, h.v)) + ' attendu. ' : '') +
              TX(h.t || '')
            : '',
        m.badge === 'sur'
          ? ''
          : m.badge === 'attend'
            ? 'Il a pu changer ' + le(m.rdvPasse) + ", et je ne l'ai pas encore relu."
            : dit(V[0]) + '.'
      ];
    if (m.param.voir && NEO.inflation)
      base.act = ['Voir ta hausse des prix à toi', 'mo-vers', ' data-e="explorer" data-b="' + e(m.param.voir) + '"'];
    return Object.assign(base, {
      phrase:
        dit(m.nom) +
        ' : ' +
        val +
        (m.detail ? ' ' + dit(/^(?:par|brut|sur)\b/.test(m.detail) ? m.detail : '(' + m.detail + ')') : '') +
        '.',
      notes: N,
      html: tuile(m)
    });
  };
  const effetL = (x) => {
    const g = NEO.filNeuf.gros(x.effet);
    if (x.effet.v2 != null) {
      const v = Math.max(Math.abs(x.effet.v), Math.abs(x.effet.v2));
      return "<small>jusqu'à</small> " + (x.effet.v < 0 ? '−' : '+') + (v < 10 ? P(v) : P0(v)) + ' <small>par ' + x.effet.per + '</small>';
    }
    return g.b + (g.s && /mois|an/.test(g.s) ? ' <small>' + (/mois/.test(g.s) ? 'par mois' : 'par an') + '</small>' : '');
  };
  R.nouvelles = (c) => {
    const b = B(),
      T = FI()
        .liste(M())
        .filter((x) => x.avis !== 'non'),
      L = T.filter((x) => !c.theme || x.th.includes(c.theme)),
      nom = c.theme ? bas((X().THEMES.find((t) => t[0] === c.theme) || [])[1] || '') : '',
      x = L[0],
      autres = X()
        .THEMES.filter((t) => t[0] !== c.theme && T.some((y) => y.th.includes(t[0])))
        .slice(0, 3)
        .map((t) => [t[1], K2(c, 'nouvelles', {theme: t[0]})]);
    if (!x)
      return {
        gros: 0,
        court: 'rien',
        phrase: 'Rien de neuf' + (nom ? ' sur ' + nom : '') + '.',
        ops: [],
        n: 0,
        act: voirA('Voir le fil', 'fil'),
        suites: autres.concat([['Ce que tu guettes', K2(c, 'guet')]]),
        source: 'Le fil de ton agent.'
      };
    const g = x.effet;
    return {
      gros: L.length,
      court: b.plural(L.length, 'nouvelle'),
      phrase:
        '<b>' +
        dit(x.titre) +
        '.</b>' +
        (g.v != null && g.v2 == null
          ? ' ' +
            maj(P0(Math.abs(g.v))) +
            ' ' +
            (g.per === 'mois' ? 'par mois' : 'par an') +
            ' ' +
            (g.type === 'evite' ? 'que tu gardes' : g.v > 0 ? 'de mieux' : 'de moins pour toi') +
            '.'
          : ''),
      html:
        (g.t ? '<p class="de-t">' + TX(g.t) + '</p>' : '') +
        (L.length > 1
          ? '<h3>Et ' +
            b.plural(L.length - 1, 'autre', 'autres') +
            (nom ? ' sur ' + nom : '') +
            '</h3><div class="n-liste">' +
            L.slice(1, 6)
              .map((y) =>
                NEO.ligne(dit(y.titre), y.effet.v == null ? '' : effetL(y), {
                  puce: y.effet.coul,
                  sous: dit((y.source.n || '') + ', ' + an(y.date)),
                  act: 'fi-ouvrir',
                  data: ' data-id="' + e(y.id) + '"'
                })
              )
              .join('') +
            '</div>'
          : ''),
      act: ['Lire la première', 'fi-ouvrir', ' data-id="' + e(x.id) + '"'],
      suites: [['Ce que tu guettes', K2(c, 'guet')]].concat(autres),
      ops: [],
      n: 0,
      source: dit(x.source.n || 'Ton agent') + ', ' + an(x.date) + '. Triées par ce que chacune change sur ton compte.'
    };
  };
  R.guet = (c) => {
    const b = B(),
      L = FI().agenda(M()),
      x = L[0];
    if (!x)
      return {
        gros: 0,
        court: 'rien',
        phrase: 'Aucune date en vue.',
        ops: [],
        n: 0,
        act: voirA('Voir le fil', 'fil'),
        suites: [['Quoi de neuf ?', K2(c, 'nouvelles')]],
        source: 'Le fil de ton agent.'
      };
    return {
      gros: L.length,
      court: b.plural(L.length, 'date'),
      phrase: '<b>' + b.plural(L.length, 'date') + '</b> à surveiller. La première, ' + le(x.le) + ' : ' + dit(x.t) + '.',
      html:
        '<div class="n-liste">' +
        L.slice(0, 8)
          .map((y) =>
            NEO.ligne(dit(y.t), dit(b.fjs(y.le)), {
              puce: '#8fceff',
              sous: b.diffDays(M().today, y.le) ? 'dans ' + b.plural(b.diffDays(M().today, y.le), 'jour') : "aujourd'hui",
              act: y.type === 'fil' ? 'fi-ouvrir' : 'ms-ouvrir',
              data: ' data-id="' + e(y.id) + '"'
            })
          )
          .join('') +
        '</div>',
      act: voirA('Voir tout ce que je guette', 'guet'),
      suites: [
        ['Quoi de neuf ?', K2(c, 'nouvelles')],
        ['Quelles sources tu lis ?', K2(c, 'sources')]
      ],
      ops: [],
      n: 0,
      source: 'Dates lues dans les fiches et les nouvelles de ton agent.'
    };
  };
  R.sources = (c) => {
    const Q = X().sante(M()),
      S = NEO.monde ? NEO.monde.sources() : X().sources(M()),
      k = [...new Set(Q.pannes.map((p) => p.x.nom))],
      h = S.filter((x) => x.le && x.age <= 1).length;
    return {
      gros: S.length,
      court: S.length + ' sources',
      phrase:
        '<b>' +
        S.length +
        ' sources</b> lues pour toi. ' +
        Q.sur +
        ' chiffres sur ' +
        Q.n +
        ' sont confirmés par deux organismes au moins.',
      cles: [
        ['Lues depuis hier', String(h), 'sur ' + S.length],
        ['Chiffres sûrs', Q.sur + ' sur ' + Q.n, Q.officielle ? Q.officielle + ' de plus par leur source officielle' : ''],
        ['Muettes', String(k.length), k.length ? liste(k.slice(0, 2)) : 'aucune', '']
      ],
      notes: [k.length ? 'Quand une page ne répond plus, une autre prend le relais : aucun chiffre perdu.' : ''],
      act: voirA('Voir la Terre et tes sources', 'monde'),
      suites: [
        ['Quoi de neuf ?', K2(c, 'nouvelles')],
        ['Ce que tu guettes', K2(c, 'guet')],
        ['Le SMIC ?', K2(c, 'mesure', {mesure: 'smic'})]
      ],
      ops: [],
      n: 0,
      source: 'Chaque lecture garde son adresse et sa date.'
    };
  };
  R.perso = (c) => {
    // la hausse des prix pesée par ses propres achats : le même calcul que l'instrument d'Explorer
    const b = B(),
      I = NEO.inflation.calculer(NEO.capteur('prix')),
      pc = (v) =>
        dit(
          (v < 0 ? '−' : '+') +
            (Math.abs(v) * 100).toLocaleString('fr-FR', {minimumFractionDigits: 1, maximumFractionDigits: 1}) +
            '\u00a0%'
        ),
      voir = ['Voir ta hausse des prix à toi', 'mo-vers', ' data-e="explorer" data-b="inflation"'],
      suites = [
        ['Les prix en Guadeloupe', K2(c, 'mesure', {mesure: 'prix-guadeloupe'})],
        ['Les prix en France', K2(c, 'mesure', {mesure: 'prix-france'})],
        ['Quoi de neuf ?', K2(c, 'nouvelles')]
      ];
    if (!I)
      return {
        gros: 0,
        court: 'pas encore',
        phrase: "Les prix de l'Insee ne sont pas encore arrivés sur cet appareil : ils viennent avec la connexion.",
        act: voir,
        suites,
        ops: [],
        n: 0,
        source: "Les indices de l'Insee."
      };
    const L = I.postes.filter((p) => Math.abs(p.eur) >= 0.05).slice(0, 5);
    return {
      gros: b.r2(I.an * 1000) / 10,
      court: pc(I.an),
      phrase:
        'Tes prix à toi ont pris <b>' +
        pc(I.an) +
        '</b> en un an' +
        (I.cout > 0.5 ? ' : ' + P0(I.cout) + ' de plus par mois pour les mêmes achats' : '') +
        '.',
      notes: ['Les trois comparent ' + b.fml(I.fin) + ' à ' + b.fml(I.unAn(I.fin)) + ' : le dernier mois publié pour la Guadeloupe.'],
      cles: [
        ['Toi', pc(I.an), 'tes achats'],
        ['Guadeloupe', pc(I.anGP), 'indice officiel'],
        ['France', pc(I.anFR), 'indice officiel']
      ],
      html: L.length
        ? '<h3>Ce qui pèse le plus</h3><div class="n-liste">' +
          L.map((p) =>
            NEO.ligne(e(NEO.filtre.nomCourt ? NEO.filtre.nomCourt(p.cat) : p.cat), (p.eur >= 0 ? '+' : '−') + P(Math.abs(p.eur)), {
              puce: p.eur > 0 ? '#ff8d78' : '#46f0d2',
              sous: 'prix ' + pc(p.h) + ', effet par mois',
              act: 'i-poste',
              data: ' data-k="' + e(p.cat) + '"'
            })
          ).join('') +
          '</div>'
        : '',
      act: voir,
      suites,
      ops: [],
      n: 0,
      source: "Les indices de l'Insee, pesés par tes douze derniers mois d'achats."
    };
  };
  const SUITES_M = (c) => [
    ['La tournée du robot', K2(c, 'tournee')],
    ['Quoi de neuf ?', K2(c, 'nouvelles')],
    ['Ce que tu guettes', K2(c, 'guet')]
  ];
  R.titres = (c) => {
    // la une de ce matin, entière ou sur un sujet
    const b = B(),
      A = window.MATIN,
      T = A && A.titres(M()),
      source = "Les titres lus par ton robot. Un titre n'est pas un fait : seuls ceux marqués « vérifié » l'ont été.";
    if (!T)
      return {
        gros: 0,
        court: 'pas encore',
        phrase: "La une de ce matin n'est pas encore arrivée sur cet appareil : elle vient avec la connexion.",
        ops: [],
        n: 0,
        act: voirA('Voir le fil', 'fil'),
        suites: SUITES_M(c),
        source
      };
    const S = A.sujets(M(), {theme: c.theme}).filter((g) => (!c.sujet || g.nom === c.sujet) && !g.ecarte),
      n = S.reduce((a, g) => a + g.L.length, 0),
      g = S[0];
    const sur = c.sujet ? ' sur « ' + dit(c.sujet) + ' »' : c.theme ? ' sur ' + dit(bas(nomT(c.theme))) : '',
      lus = T.sites.reduce((a, s) => a + (s.titres || 0), 0);
    if (!g)
      return {
        gros: 0,
        court: 'aucun titre',
        phrase: 'Aucun titre' + sur + ' ' + A.moment(M(), T.lu_le) + ', sur ' + b.plural(lus, 'lu') + '.',
        ops: [],
        n: 0,
        act: voirA('Voir la une', 'une'),
        suites: SUITES_M(c),
        source
      };
    const chez = NEO.matin.chezToi(g);
    return {
      gros: n,
      court: b.plural(n, 'titre'),
      phrase:
        '<b>' +
        b.plural(n, 'titre') +
        '</b>' +
        sur +
        ', sur ' +
        b.plural(lus, 'lu') +
        ' ' +
        A.moment(M(), T.lu_le) +
        '. ' +
        (S.length > 1 ? 'Le plus fort pour toi' : 'Le principal') +
        ' : « ' +
        NEO.matin.titre(g.une.t) +
        ' ».',
      notes: chez ? [chez.nom + ' : ' + chez.h] : [],
      html:
        S.length > 1
          ? '<div class="n-liste">' + S.slice(0, 6).map(NEO.matin.ligne).join('') + '</div>'
          : '<ul class="mt-liens">' + NEO.matin.liens(g, 6) + '</ul>',
      act: S.length > 1 ? voirA('Voir la une', 'une') : ['Ouvrir ce sujet', 'mt-ouvrir', ' data-id="' + e(g.une.id) + '"'],
      suites: SUITES_M(c),
      ops: [],
      n: 0,
      source
    };
  };
  R.tournee = (c) => {
    // ce que le robot a lu, page par page
    const b = B(),
      A = window.MATIN,
      P = A && A.passage(M()),
      T = A && A.titres(M()),
      source = 'La trace que ton robot laisse à chaque passage.',
      suites = [
        ['La une de ce matin', K2(c, 'titres')],
        ['Mes sources', K2(c, 'sources')],
        ['Quoi de neuf ?', K2(c, 'nouvelles')]
      ];
    if (!P)
      return {
        gros: 0,
        court: 'pas encore',
        phrase: "La tournée du matin n'est pas encore arrivée sur cet appareil.",
        ops: [],
        n: 0,
        act: voirA('Voir la Terre et tes sources', 'monde'),
        suites: suites.slice(1),
        source
      };
    const C0 = P.L.filter((q) => q.id && q.etat !== 'ecartee'),
      bons = C0.filter((q) => q.E[2]).length;
    return {
      gros: P.n,
      court: b.plural(P.n, 'page'),
      phrase:
        maj(A.moment(M(), P.lu_le)) +
        ', ton robot a ouvert <b>' +
        b.plural(P.n, 'page') +
        '</b> sur ' +
        b.plural(P.sites, 'site') +
        (P.duree ? ' en ' + Math.round(P.duree) + ' secondes' : '') +
        '. ' +
        dit(A.bilan(P)),
      cles: [
        [
          'Chiffres relus',
          bons + ' sur ' + C0.length,
          P.retards.length ? b.plural(P.retards.length, 'page') + ' en retard' : 'tous à jour'
        ],
        [
          'Titres gardés',
          String(T ? T.L.length : 0),
          T
            ? 'sur ' +
              b.plural(
                T.sites.reduce((a, s) => a + (s.titres || 0), 0),
                'lu'
              )
            : ''
        ],
        [
          'Pages nouvelles',
          String(P.essais.length + P.ecartees.length),
          P.essais.length ? b.plural(P.essais.length, "à l'essai", "à l'essai") : 'aucune gardée'
        ]
      ],
      act: voirA('Voir la tournée', 'tournee'),
      suites,
      ops: [],
      n: 0,
      source
    };
  };
  Object.keys(R).forEach((k) => {
    C.REP[k] = R[k];
  });

  /* ---------- 3. ce que j'ai compris ---------- */
  const NOMS = {
      mesure: 'Chiffre du dehors',
      nouvelles: 'Nouvelles',
      guet: 'Ce que je guette',
      sources: 'Mes sources',
      perso: 'Ta hausse des prix',
      titres: 'La presse de ce matin',
      tournee: 'La tournée du robot'
    },
    nomT = (t) => (t ? (X().THEMES.find((x) => x[0] === t) || [])[1] : 'Tout');
  function compris(c) {
    const L = [{r: 'm', nom: NOMS[c.m]}];
    if (c.m === 'mesure') {
      const m = X().trouver(M(), c.mesure);
      L.push({r: 'me', nom: m ? m.nom : c.mesure});
      if (c.si != null && m) L.push({r: 'si', nom: X().ecrire(m, c.si)});
    }
    if (c.m === 'nouvelles') L.push({r: 'th', nom: nomT(c.theme)});
    if (c.m === 'titres') L.push({r: 'su', nom: c.sujet || nomT(c.theme)});
    return L;
  }
  function choix(c, x) {
    if (x.r === 'm')
      return Object.keys(NOMS).map((m) => [NOMS[m], K2(c, m, m === 'mesure' ? {mesure: c.mesure || 'smic'} : {}), c.m === m]);
    if (x.r === 'me')
      return L0()
        .filter((m) => !m.offre)
        .map((m) => [m.nom, K2(c, 'mesure', {mesure: m.id}), m.id === c.mesure]);
    if (x.r === 'th')
      return [['Tout', K2(c, 'nouvelles'), !c.theme]].concat(
        X()
          .THEMES.filter((t) =>
            FI()
              .liste(M())
              .some((y) => y.th.includes(t[0]))
          )
          .map((t) => [t[1], K2(c, 'nouvelles', {theme: t[0]}), c.theme === t[0]])
      );
    if (x.r === 'su') {
      // un thème, ou un sujet de la une
      const S = window.MATIN.sujets(M()) || [];
      return [['Tout', K2(c, 'titres'), !c.theme && !c.sujet]].concat(
        X()
          .THEMES.filter((t) => S.some((g) => g.th === t[0]))
          .map((t) => [t[1], K2(c, 'titres', {theme: t[0]}), c.theme === t[0]]),
        S.filter((g) => g.nom)
          .slice(0, 8)
          .map((g) => [g.nom, K2(c, 'titres', {sujet: g.nom}), c.sujet === g.nom])
      );
    }
    if (x.r === 'si') {
      const m = X().trouver(M(), c.mesure),
        i = m && X().impact(M(), m),
        q = i && i.curseur;
      if (!q) return [];
      return [0.25, 0.5, 0.75, 1].map((f) => {
        const v = Math.round((m.v + (q.max - m.v) * f) / q.pas) * q.pas;
        return [X().ecrire(m, v), K2(c, 'mesure', {mesure: m.id, si: v}), Math.abs(v - c.si) < 1e-9];
      });
    }
    return [];
  }
  function aller(k) {
    // la Terre, ou une carte de l'espace Agent
    const id = {guet: 'fil', une: 'une', tournee: 'journal'}[k] || 'fil';
    NEO.fermer(() => {
      if (NEO.espace !== 'agent') NEO.aller('agent');
      if (k === 'monde') {
        setTimeout(() => NEO.glisser(0), 60);
        return;
      }
      if (k === 'guet' || k === 'fil') NEO.ACTES['fi-vue']({dataset: {v: k === 'guet' ? 'guet' : 'toi'}});
      const t0 = Date.now(),
        g = () => {
          if (document.getElementById('b-' + id)) NEO.sommaire.aller(id);
          else if (Date.now() - t0 < 3000) setTimeout(g, 80);
        };
      setTimeout(g, 420);
    });
  }
  NEO.ACTES['de-voir'] = (b) => aller(b.dataset.k);
  // la nouvelle de ton fil qui parle du prix de cette chose-là, si elle est récente
  const PRIX_N = / (?:hausses?|baisses?|augment\w*|perd|gagne|pris|prix|cher|de plus|de moins|passe a|ajoute|monte\w*) /;
  function nouvelleSur(mots) {
    const b = B(),
      W = mots.map((w) => NEO.plat(w).trim()).filter((w) => w.length > 3);
    if (!FI() || !W.length) return null;
    return (
      FI()
        .liste(M())
        .filter((x) => x.avis !== 'non' && x.date <= M().today && b.diffDays(x.date, M().today) <= 120)
        .map((x) => {
          const t = ' ' + NEO.plat(x.titre) + ' ';
          return {x, n: PRIX_N.test(t) ? W.filter((w) => t.includes(' ' + w)).length : 0};
        })
        .filter((y) => y.n)
        .sort((y, z) => z.n - y.n || (y.x.date < z.x.date ? 1 : -1))
        .map((y) => y.x)[0] || null
    );
  }
  NEO.dehors = {
    nouvelleSur,
    lire,
    compris,
    choix,
    sait: (c) => !!R[c.m],
    nom: (c) =>
      compris(c)
        .map((x) => x.nom)
        .join(' · '),
    mesureDe,
    aller
  };
})();
