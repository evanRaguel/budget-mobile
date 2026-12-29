'use strict';
/* Tes rythmes, demandés simplement : « c'est quoi mon rythme ? », « si je tiens mes enveloppes, il me reste combien à la paye ? »,
   « et si je continue comme en novembre ? », « et si je vis avec 300 € en janvier ? ».
   Ce sont les rythmes de la carte « Jusqu'à la paye » : tout ce que tu dépenses, sauf les charges fixes, déjà retirées de ce qui te reste. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    M = () => NEO.M,
    P = (v, o) => NEO.prix(v, o),
    e = (s) => B().esc(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  if (!NEO || !C) return;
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
        sens: null,
        m: 'allure'
      },
      o
    );
  const vers = (c, ton, o) => cadre(Object.assign({q: c.q, s0: c.s0, ton}, o));

  /* ---------- 1. comprendre ---------- */
  const NOMS = 'janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre',
    RY = '(?:rythmes?|allures?|vitesse|cadence)',
    PAYE = '(?:la |ma |le |mon )?(?:prochaine? )?(?:paye|paie|salaire)',
    // « de novembre », « ce mois-ci », « le mois dernier »
    QUAND =
      '(?:(?:de|d|du|en|pour|au|sur) )?(?:ce mois(?: ci)?|(?:le )?mois (?:ci|dernier|passe|d avant)|(?:le )?dernier mois|(?:le mois (?:de|d) )?(?:' +
      NOMS +
      ')(?: 20\\d\\d)?)',
    ENTREE = '(?:et |mais |alors |au fait |dis moi |donne moi |montre moi |affiche |voir |je veux |voir |savoir |connaitre )*',
    MIEN = new RegExp(
      '^ ' +
        ENTREE +
        '(?:c est quoi |quel(?:le)?s? (?:est|sont|etait|etaient) |quel(?:le)? )?(?:mon|mes|ma) ' +
        RY +
        '(?: (?:de|des|en) (?:mes )?(?:depenses?|vie|consommation))?(?: (?:actuel\\w*|moyen\\w*|en ce moment|aujourd hui|maintenant|jusqu ici))*(?: ' +
        QUAND +
        ')? $'
    ),
    AQUEL = new RegExp(
      '^ ' +
        ENTREE +
        '(?:a|sur) quel(?:le)? ' +
        RY +
        ' (?:est ce que )?(?:je|j|on) (?:depense\\w*|depensais|vis|vivais|vais|suis|consomme\\w*|claque\\w*)(?: (?:mon argent|mes sous|en ce moment|actuellement|maintenant))*(?: ' +
        QUAND +
        ')? $'
    ),
    AQUEL2 = new RegExp(
      '^ ' +
        ENTREE +
        '(?:je|on) (?:depense\\w*|vis|vais|suis|consomme\\w*) (?:mon argent )?(?:a|sur) quel(?:le)? ' +
        RY +
        '(?: ' +
        QUAND +
        ')? $'
    ),
    BON = new RegExp(
      '^ ' +
        ENTREE +
        '(?:est ce que )?(?:mon|ma|ce) ' +
        RY +
        ' (?:est|va|te (?:semble|parait))(?: (?:il|elle|t il|t elle))?(?: (?:trop|assez|plutot|bien))?(?: (?:bon|bonne|ok|normale?|elevee?|haute?|rapide|correcte?|tenable|raisonnable|inquietante?|dangereu\\w+|vite|fort))? $'
    ),
    CHANGE = new RegExp(
      '^ ' +
        ENTREE +
        '(?:est ce que )?(?:mon|ma) ' +
        RY +
        ' (?:a|est)(?: t il| t elle)?(?: (?:beaucoup|bien|vraiment|un peu))? (?:change\\w*|monte\\w*|augmente\\w*|baisse\\w*|ralenti\\w*|accelere\\w*|diminue\\w*|empire\\w*)(?: (?:ce mois(?: ci)?|depuis le mois dernier|recemment))? $'
    ),
    // les façons de dépenser qu'on peut nommer
    ENV =
      /\b(?:tiens|tenais|tenant|tenir|respect\w*|gard(?:e|ais|ant)|suivant|reste dans|restais dans) (?:bien |a |toutes? |juste )*(?:mes|mon|les|le) (?:enveloppes?|budgets?|plafonds?)\b/,
    HAB =
      /\bcomme (?:d hab(?:itude)?|habituellement|maintenant|en ce moment|actuellement|ca|cela)\b|\b(?:continue|continuais|continuer) (?:ainsi|pareil)\b|\b(?:a|au|sur) (?:ce|mon|meme|le meme) (?:rythme|allure|vitesse|cadence)(?: habituel\w*| actuel\w*| normal\w*| la)?\b|\bma facon habituelle\b/,
    COMME = '(?:comme|pareil qu|autant qu|' + RY + ')',
    MOIS1 = new RegExp('\\b' + COMME + ' (?:au |le |du |en |de |d |mois de |mois d )*(' + NOMS + ')\\b(?: (20\\d\\d))?'),
    MOIS0 = new RegExp('\\b' + COMME + ' (?:au |le |du |de )*(?:mois (?:dernier|passe|d avant|precedent)|dernier mois)\\b'),
    CEMOIS = new RegExp('\\b' + COMME + ' (?:de |du |au |pour )*(?:ce mois(?: ci)?|mois ci)\\b'),
    PARJOUR = /\b(\d+(?:\.\d+)?)(?: (?:euros?|balles))? (?:par|chaque|le|la|tous les|toutes les) (jours?|journee|semaines?|mois)\b/,
    DEPENSER = /\b(?:depens\w*|vi[st]|vivre|vivais|vivant|tiens|tenais|limit\w*|budget|maximum|max|claque\w*|flamb\w*)\b/,
    VIVRE = new RegExp(
      '\\b(?:vi[st]|vivre|vivais|vivant|survi\\w*|m en sors|tiens|tenais|tenir) (?:avec |sur )?(?:que |seulement |juste )*(\\d+(?:\\.\\d+)?)(?: (?:euros?|balles))?(?: (?:par mois|max\\w*|seulement))* (?:en|pour|tout|au mois de|au mois d|sur|pendant|durant|le mois de|le mois d) (?:le mois de |tout )?(' +
        NOMS +
        ')\\b(?: (20\\d\\d))?'
    ),
    // « vivre avec 300 € jusqu'à la paye »
    TOTAL = new RegExp(
      '\\b(?:vi[st]|vivre|vivais|vivant|survi\\w*|m en sors|tiens|tenais|tenir) (?:avec |sur )(?:que |seulement |juste )*(\\d+(?:\\.\\d+)?)(?: (?:euros?|balles))? (?:jusqu a|d ici|avant|pour finir jusqu a) ' +
        PAYE +
        ' '
    ),
    CIBLE = new RegExp(
      '\\b(?:a|avant|jusqu a|d ici|pour|le jour de|au jour de|juste avant|la veille de|au moment de|veille) ' +
        PAYE +
        '\\b|\\b(?:quand|lorsque) (?:' +
        PAYE +
        ' (?:arrive\\w*|tombe\\w*|sera)|j aurai ' +
        PAYE +
        '|je (?:touche\\w*|recois|recevrai) ' +
        PAYE +
        ')'
    ),
    RESTER =
      /\b(?:reste\w*|j aurais?|j ai|aurais?|je serais?|serais? je|je finis|je finirais?|j arrive|j arriverais?|il y aura|il manquer\w*|me manquer\w*)\b/,
    // « combien il me restera à la paye ? », rien d'autre dans la phrase
    SEULE = new RegExp(
      '^ ' +
        ENTREE +
        '(?:(?:il |i )?(?:me |va me )?(?:reste\\w*|j aurai|je serai a|j arriverai a) )?combien (?:est ce qu? )?(?:d argent )?(?:(?:il |i )?(?:va )?(?:me |m en )?(?:reste\\w*)|j aurais?|j ai|je serais?|aurai je|me restera t il)?(?: encore)?(?: sur (?:mon|le) compte)?(?: d argent)? (?:la veille de|a|avant|juste avant|quand|le jour de|pour) ' +
        PAYE +
        '(?: arrive\\w*| tombe\\w*)? $'
    ),
    SEULE2 = new RegExp(
      '^ ' +
        ENTREE +
        '(?:(?:il |i )?(?:va )?(?:me |m en )?(?:reste\\w*)|j aurais?|je serais?(?: a)?|j arriverais?(?: a)?) (?:a )?combien (?:la veille de|a|avant|juste avant|quand|le jour de|pour) ' +
        PAYE +
        '(?: arrive\\w*| tombe\\w*)? $'
    ),
    SEULE3 = new RegExp(
      '^ ' +
        ENTREE +
        '(?:a|avant|la veille de|juste avant) ' +
        PAYE +
        ' (?:(?:il |i )?(?:me |va me )(?:reste\\w*)|j aurais?|je serais?(?: a)?) (?:a )?combien $'
    ),
    // « combien il me reste avant la paye ? » : ce que tu peux encore dépenser, pas ce qu'il restera ce jour-là
    ENCORE = / reste(?:nt)? .*\b(?:avant|pour)\b/,
    // « combien je peux dépenser par mois jusqu'en juin ? » : la somme qui tient tous les mois
    SOMME = / (?:combien|quel(?:le)? (?:budget|somme)) /,
    POUVOIR = / (?:je peux|je pourrais?|puis je|on peut|me permettre|le droit de) /,
    HORIZON = / (?:jusqu (?:a|en|au)|d ici|pendant|cette annee|en 20\d\d|l an prochain|l annee prochaine) /,
    // « quel budget par mois je peux tenir ? »
    BUDGET =
      / quel budget (?:par mois |mensuel |chaque mois )?(?:est ce que )?(?:je peux |je pourrais? |puis je |on peut )(?:me permettre|tenir|avoir|garder)(?: (?:par|chaque|tous les) mois)? $/;
  // « et en novembre ? », « et le mois dernier ? » après une réponse sur tes rythmes
  const SUITE = new RegExp('^ (?:et |sinon )?(?:celui |comme |au rythme )?' + QUAND + ' $');
  const num = (m, a) => {
    const k = NOMS.split('|').indexOf(m) + 1,
      mm = (k < 10 ? '0' : '') + k;
    return a ? a + '-' + mm : mm;
  };
  // « comme en novembre » : le plus récent déjà commencé
  const passe = (m, a) => {
      const an = +M().cur.slice(0, 4);
      return a ? num(m, a) : num(m, an) > M().cur ? num(m, an - 1) : num(m, an);
    },
    // « en janvier » : le prochain
    futur = (m, a) => {
      const an = +M().cur.slice(0, 4);
      return a ? num(m, a) : num(m, an) < M().cur ? num(m, an + 1) : num(m, an);
    };
  // le mois nommé dans « mon rythme de novembre »
  function moisDit(h) {
    if (/\bmois (?:dernier|passe|d avant)\b|\bdernier mois\b/.test(h)) return B().prevM(M().cur);
    const m = h.match(new RegExp('\\b(' + NOMS + ')\\b(?: (20\\d\\d))?'));
    return m ? passe(m[1], m[2]) : /\bce mois\b|\bmois ci\b/.test(h) ? M().cur : null;
  }
  // de quelle façon de dépenser on parle
  function facon(h) {
    let m = h.match(PARJOUR);
    if (m && DEPENSER.test(h)) return {al: 'libre', v: B().r2(/^j/.test(m[2]) ? +m[1] : /^s/.test(m[2]) ? m[1] / 7 : m[1] / 30.4375)};
    if (ENV.test(h)) return M().fdm.scen[0].id === 'env' ? {al: 'env'} : null;
    if (MOIS0.test(h)) return {al: 'mois', mo: B().prevM(M().cur)};
    m = h.match(MOIS1);
    if (m) return {al: 'mois', mo: passe(m[1], m[2])};
    if (CEMOIS.test(h)) return {al: 'mois', mo: M().cur};
    return HAB.test(h) ? {al: 'hab'} : null;
  }
  const connu = (mo) => mo >= M().months[0] && mo <= M().vuMois;
  function lire(s0, q, prec) {
    if (!M() || !M().fdm || !M().fdm.scen || !M().fdm.scen.length) return null;
    const h = s0,
      b = B(),
      fait = (o) => cadre(Object.assign({q, s0}, o));
    if (MIEN.test(h) || AQUEL.test(h) || AQUEL2.test(h)) {
      const mo = moisDit(h);
      return mo && !connu(mo) ? null : fait({ton: 'mien', mo});
    }
    if (BON.test(h)) return fait({ton: 'mien', avis: 1});
    if (CHANGE.test(h)) return fait({ton: 'mien', bouge: 1});
    if ((SEULE.test(h) || SEULE2.test(h) || SEULE3.test(h)) && (!ENCORE.test(h) || / juste avant /.test(h)))
      return fait({ton: 'paye', al: 'tous'});
    // « et si je vis avec 300 € en janvier ? »
    const tt = h.match(TOTAL);
    if (tt) return fait({ton: 'paye', al: 'total', v: +tt[1], oui: / (?:je peux|possible|suffit|assez) /.test(h)});
    const w = h.match(VIVRE);
    if (w && !/ \d+(?:\.\d+)?(?: euros?)? .* \d+(?:\.\d+)? euros? /.test(h)) {
      const mo = futur(w[2], w[3]);
      if (
        mo > M().cur &&
        b.mdate(mo, 31) < M().payDate &&
        !new RegExp(w[2] + '(?: 20\\d\\d)? (?:et|a|jusqu) (?:en |a )?(?:' + NOMS + ') ').test(h)
      )
        return fait({ton: 'paye', al: 'mois1', v: +w[1], mo, oui: / (?:je peux|possible|suffit|assez) /.test(h)});
      // « je peux vivre avec 300 € en mars ? » : comme tous les mois
      const r = mo > M().cur && !/ si /.test(h) ? C.comprendre('je peux vivre avec ' + w[1] + ' € par mois ?', null, {}) : null;
      if (r && r.m === 'vivre') return Object.assign(r, {q, s0});
    }
    if (
      (BUDGET.test(h) && / mois | mensuel /.test(h)) ||
      (SOMME.test(h) &&
        POUVOIR.test(h) &&
        HORIZON.test(h) &&
        / (?:par|chaque|tous les) mois | mensuel/.test(h) &&
        / (?:depens\w*|permettre|vivre|claquer) /.test(h))
    ) {
      const r = C.comprendre('combien je peux dépenser par mois ?', null, {});
      if (r) return Object.assign(r, {q, s0});
    }
    // la suite d'une réponse sur tes rythmes : « et en novembre ? », « et d'habitude ? », « et mes enveloppes ? »
    const suite = prec && prec.m === 'allure' && h.trim().split(' ').length < 9;
    if (suite) {
      const r = h.match(SUITE),
        mo = r && moisDit(h);
      if (r && mo && connu(mo)) return fait(prec.ton === 'mien' ? {ton: 'mien', mo} : {ton: 'paye', al: 'mois', mo, le: prec.le});
      if (/^ (?:et |sinon )?(?:comme )?d habitude $/.test(h)) return fait({ton: 'paye', al: 'hab', le: prec.le});
      if (/^ (?:et |sinon )?(?:avec |si je tiens |en tenant )?(?:mes|les) enveloppes $/.test(h) && M().fdm.scen[0].id === 'env')
        return fait({ton: 'paye', al: 'env', le: prec.le});
      const v = h.match(/^ (?:et |sinon )?(?:a |avec |si je depense )?(\d+(?:\.\d+)?)(?: euros?)? (?:par|chaque) jours? $/);
      if (v) return fait({ton: 'paye', al: 'libre', v: +v[1], le: prec.le});
    }
    const f = facon(h);
    if (!f || (f.al === 'mois' && !connu(f.mo))) return null;
    if (/\b(?:enveloppes? de|achet\w*|gagn\w*|salaire de)\b/.test(h)) return null;
    // une date d'ici la paye : « fin janvier », « le 15 janvier »
    const an = C.periodes(h.replace(MOIS1, ' ').replace(MOIS0, ' ').replace(CEMOIS, ' '), M(), true),
      p = an.P.find((x) => x.b >= M().today && !(x.chaque || x.par)),
      paye = CIBLE.test(h) || (p && p.paye);
    // « 10 € par jour jusqu'à la paye » : le simulateur le dit déjà
    if (f.al === 'libre' && !(paye && RESTER.test(h) && !/\b(?:jusqu a|d ici|avant)\b/.test(h))) {
      if (!(p && !paye && p.b < M().payDate && p.b > M().today && RESTER.test(h))) return null;
    }
    if (paye) return fait(Object.assign({ton: 'paye'}, f));
    if (p && p.b < M().payDate && p.b > M().today && (p.jour || /^(?:fin|d ici|jusqu)/.test(C.norm(p.nom || '').trim())))
      return fait(Object.assign({ton: 'paye', le: p.b}, f));
    // « si je continue comme ça, je suis à combien fin juin ? » : au-delà de ta paye, la courbe de tes prévisions
    if (p && !p.paye && p.b > M().payDate && /^(?:hab|env)$/.test(f.al) && (RESTER.test(h) || / je suis (?:a|en) /.test(h)))
      return fait(Object.assign({ton: 'paye', le: p.b, loin: 1}, f));
    if (p) return null;
    // « et si je continue comme en novembre ? » : sans date, jusqu'à la paye ; « comme ça » et « mes enveloppes » vont jusqu'en 2034
    return f.al === 'mois' && (/ si | et comme | et au rythme |^ (?:au|a l|a la) /.test(h) || suite)
      ? fait(Object.assign({ton: 'paye'}, f))
      : null;
  }

  /* ---------- 2. calculer ---------- */
  // au-delà de la prochaine paye, il y a deux courbes : enveloppes tenues, ou ton rythme actuel. Celle qu'on demande passe devant
  function loin(c) {
    const b = B(),
      T = NEO.T,
      i = T.idx(c.le),
      le = 'le ' + b.fj(c.le) + ' ' + c.le.slice(0, 4),
      r = C.repondre(cadre({q: c.q, s0: '', m: 'solde', per: [{a: c.le, b: c.le, jour: true, nom: le, futur: true}]})),
      env = c.al === 'env',
      dit = (x) => (x ? 'si tu tiens tes enveloppes' : 'à ton rythme actuel'),
      val = (x) => NEO.prix((x ? T.A : T.Bas)[i], {rond: 1});
    if (!r || r.muet || M().aveugle || !(i > T.auj && i < T.N)) return r;
    return Object.assign({}, r, {
      gros: b.r2((env ? T.A : T.Bas)[i]),
      court: val(env),
      phrase: maj(dit(env)) + ', tu aurais environ <b>' + val(env) + '</b> sur ton compte ' + le + '.',
      notes: [maj(dit(!env)) + ' : ' + val(!env) + '.'].concat((r.notes || []).slice(1).filter((x) => !/sous zéro/.test(x))),
      suites: [
        [
          env ? 'Et à mon rythme actuel ?' : 'Et si je tiens mes enveloppes ?',
          vers(c, 'paye', {al: env ? 'hab' : 'env', le: c.le, loin: 1})
        ]
      ].concat((r.suites || []).slice(0, 2))
    });
  }
  // chaque façon de dépenser : son nom, sa somme par jour
  function allure(c) {
    const L = M().fdm.scen,
      s = (id) => L.find((x) => x.id === id);
    if (c.al === 'env') return {s: s('env'), pj: s('env').parJour, dit: 'si tu tiens tes enveloppes', nom: 'enveloppes tenues'};
    if (c.al === 'hab') {
      const x = s('hab') || s('60');
      return {
        s: x,
        pj: x.parJour,
        dit: x.id === 'hab' ? "si tu dépenses comme d'habitude" : 'à ton rythme des 60 derniers jours',
        nom: x.nom
      };
    }
    if (c.al === 'mois') {
      const x = L.find((y) => y.m === c.mo) || B().rythmeMois(M(), c.mo),
        an = c.mo.slice(0, 4) !== M().cur.slice(0, 4) || c.mo.slice(0, 4) !== B().prevM(M().cur).slice(0, 4);
      return {
        s: x,
        pj: x.parJour,
        dit: 'si tu dépenses comme en ' + (an ? B().fml(c.mo) : B().MOISL[+c.mo.slice(5) - 1]),
        nom: 'comme en ' + B().fml(c.mo)
      };
    }
    if (c.al === 'libre') return {pj: c.v, dit: 'à ' + P(c.v) + ' par jour', nom: B().eur(c.v) + ' par jour', nu: 1};
    return null;
  }
  // ton solde un jour d'ici la paye, à tant par jour. « Comme d'habitude » a sa propre courbe, plus rapide au début ; toute autre
  // allure est une droite, comme celle de tes enveloppes : même départ, mêmes paiements prévus, même nombre de jours comptés
  function solde(d, pj) {
    const T = NEO.T,
      i = T.idx(d),
      F = M().fdm,
      a = F.scen[0].parJour,
      h = F.scen[1].parJour;
    if (Math.abs(pj - h) < 0.004 && Math.abs(pj - a) >= 0.004) return B().r2(T.Bas[i]);
    return B().r2(T.A[i] + (a - pj) * (F.jours / Math.max(1, T.paye - 1 - T.auj)) * (i - T.auj));
  }
  const aPaye = (pj) => B().r2(M().fdm.reste - B().r2(pj * M().fdm.jours));
  // le premier jour sous zéro d'ici la paye
  function sousLe(pj) {
    const T = NEO.T;
    for (let i = T.auj + 1; i < T.paye; i++) {
      const d = T.date(i);
      if (solde(d, pj) < 0) return d;
    }
    return null;
  }
  const reste = (v) => (v < 0 ? 'il te manquerait <b>' + P(-v) + '</b>' : 'il te resterait <b>' + P(v) + '</b>'),
    a = (d) => (d ? 'le ' : 'la veille de ta paye du ') + B().fj(d || M().payDate);

  /* ---------- 3. répondre ---------- */
  const TONS = {
    paye(c) {
      const b = B(),
        m = M(),
        F = m.fdm;
      if (m.aveugle) return C.sansVue(c);
      if (c.loin) return loin(c);
      if (b.manque(m) || m.payJour || m.payPerdue) return C.REP.tenir(cadre({q: c.q, s0: c.s0, m: 'tenir'}));
      const deja = F.tot ? 'Ce qui doit encore tomber avant ta paye (' + P(F.tot) + ') est déjà retiré.' : '',
        L = F.scen,
        env = L.find((x) => x.id === 'env'),
        hab = L.find((x) => x.id === 'hab') || L[1],
        autres = (sauf) =>
          L.filter((x) => x !== sauf)
            .map((x) => maj(e(x.nom)) + ' (' + P(x.parJour) + ' par jour) : ' + P(x.soldePaye))
            .join('. ') + '.',
        base = {
          ops: [],
          due: F.list,
          ligne: [NEO.T.auj, NEO.T.paye + 3],
          jour: c.le || b.addDays(m.payDate, -1),
          preuve: 'scen',
          n: m.ops.length
        };
      if (c.al === 'tous') {
        const S = b.suites(m),
          r = S ? S.risqueDes(0, 0) : null,
          s = m.salaireMois(m.payMois),
          x = env || L[0];
        return Object.assign(base, {
          gros: x.soldePaye,
          bas: Math.min(x.soldePaye, hab.soldePaye),
          court:
            NEO.prix(Math.min(x.soldePaye, hab.soldePaye), {rond: 1}) + ' à ' + NEO.prix(Math.max(x.soldePaye, hab.soldePaye), {rond: 1}),
          phrase:
            maj(reste(x.soldePaye)) +
            ' la veille de ta paye du ' +
            b.fj(m.payDate) +
            ' ' +
            e(x.nom) +
            ', et ' +
            (hab.soldePaye < 0 === x.soldePaye < 0 ? '<b>' + P(Math.abs(hab.soldePaye)) + '</b>' : reste(hab.soldePaye)) +
            ' ' +
            e(hab.nom) +
            '.',
          notes: [
            r == null ? '' : maj(b.risqueDit(m, r, 1)) + '.',
            L.filter((y) => y !== x && y !== hab)
              .map((y) => maj(e(y.nom)) + ' : ' + P(y.soldePaye))
              .join('. ') + '.',
            deja,
            s > 0 ? "Ces chiffres s'arrêtent la veille : ta paye, environ " + NEO.prix(s, {rond: 1}) + ', vient en plus.' : ''
          ].filter((t) => t && t !== '.'),
          suites: [
            ['Combien par jour ?', cadre({q: c.q, s0: c.s0, m: 'reste'})],
            ['Et si je dépense 10 € par jour ?', vers(c, 'paye', {al: 'libre', v: 10})]
          ]
        });
      }
      if (c.al === 'total') {
        const v = b.r2(F.reste - c.v),
          pj = b.r2(c.v / F.jours);
        return Object.assign(base, {
          gros: v,
          phrase:
            (c.oui ? (v >= 0 ? '<b>Oui</b>, si tu tiens. ' : '<b>Non.</b> ') : '') +
            '<b>' +
            P(c.v) +
            "</b> jusqu'à ta paye, c'est " +
            P(pj) +
            ' par jour pendant ' +
            b.plural(F.jours, 'jour') +
            ' : ' +
            reste(v) +
            ' ' +
            a() +
            '.',
          notes: [
            "D'habitude, tu dépenses " + P(hab.parJour) + ' par jour, soit ' + NEO.prix(hab.parJour * F.jours, {rond: 1}) + " d'ici là.",
            deja
          ].filter(Boolean),
          preuve: 'reste',
          suites: [
            env ? ['Et si je tiens mes enveloppes ?', vers(c, 'paye', {al: 'env'})] : null,
            ["Et comme d'habitude ?", vers(c, 'paye', {al: 'hab'})],
            ['Combien par jour ?', cadre({q: c.q, s0: c.s0, m: 'reste'})]
          ].filter(Boolean)
        });
      }
      if (c.al === 'mois1') {
        // « 300 € en janvier » : ce mois-là seulement ; les autres jours, tes enveloppes
        const nj = b.dim(c.mo),
          pj = b.r2(c.v / nj),
          x = env || L[0],
          v = b.r2(x.soldePaye + b.r2(x.parJour * nj) - c.v),
          mm = b.MOISL[+c.mo.slice(5) - 1];
        return Object.assign(base, {
          gros: v,
          phrase:
            (c.oui ? (v >= 0 ? '<b>Oui</b>, si tu tiens. ' : '<b>Non.</b> ') : '') +
            '<b>' +
            P(c.v) +
            '</b> en ' +
            mm +
            ", c'est " +
            P(pj) +
            ' par jour : ' +
            reste(v) +
            ' ' +
            a() +
            ', au lieu de ' +
            P(x.soldePaye) +
            ' ' +
            e(x.nom) +
            '.',
          notes: [
            "D'habitude, tu dépenses " + P(hab.parJour) + ' par jour, soit ' + NEO.prix(hab.parJour * nj, {rond: 1}) + ' sur ' + mm + '.',
            'Les jours hors ' + mm + ' sont comptés à ' + P(x.parJour) + ', tes enveloppes. ' + deja
          ],
          suites: [
            [
              'Et ' + b.eur0(Math.round(c.v / 2 / 10) * 10) + ' ?',
              vers(c, 'paye', Object.assign({}, c, {v: Math.round(c.v / 2 / 10) * 10}))
            ],
            ["Et comme d'habitude ?", vers(c, 'paye', {al: 'hab'})],
            ['Combien par jour ?', cadre({q: c.q, s0: c.s0, m: 'reste'})]
          ]
        });
      }
      const x = allure(c),
        v = c.le ? solde(c.le, x.pj) : x.s && x.s.soldePaye != null ? x.s.soldePaye : aPaye(x.pj),
        z = v < 0 || c.le ? sousLe(x.pj) : null,
        // la façon de dépenser à laquelle on compare : tes enveloppes, ou ton habitude quand on parle déjà d'elles
        y = c.al === 'env' ? hab : env || hab;
      return Object.assign(base, {
        gros: v,
        phrase:
          maj(x.dit) +
          (x.nu ? '' : ', ' + P(x.pj) + ' par jour') +
          ', ' +
          (c.le ? 'tu aurais <b>' + P(v) + '</b> sur ton compte ' : reste(v) + ' ') +
          a(c.le) +
          '.',
        notes: [
          z && (!c.le || z <= c.le) ? 'Tu passerais sous zéro le ' + b.fj(z) + '.' : '',
          'Pour arriver à ta paye pile à zéro : ' + P(F.parJour) + ' par jour. ' + deja,
          c.le || c.al === 'mois' || c.al === 'libre'
            ? maj(e(y.nom)) + ' (' + P(y.parJour) + ' par jour) : ' + P(c.le ? solde(c.le, y.parJour) : y.soldePaye) + '.'
            : autres(x.s),
          c.al === 'mois' && x.s.jours < 5
            ? 'Ce mois ne compte encore que ' + b.plural(x.s.jours, 'jour') + ' : ce rythme peut beaucoup bouger.'
            : ''
        ].filter(Boolean),
        preuve: x.s && L.indexOf(x.s) >= 0 && !c.le ? 'scen' : 'reste',
        suites: [
          c.al !== 'env' && env ? ['Et si je tiens mes enveloppes ?', vers(c, 'paye', {al: 'env', le: c.le})] : null,
          c.al !== 'hab' ? ["Et comme d'habitude ?", vers(c, 'paye', {al: 'hab', le: c.le})] : null,
          c.al !== 'libre' ? ['Et 10 € par jour ?', vers(c, 'paye', {al: 'libre', v: 10, le: c.le})] : null,
          ['Combien par jour ?', cadre({q: c.q, s0: c.s0, m: 'reste'})]
        ].filter(Boolean)
      });
    },
    mien(c) {
      const b = B(),
        m = M(),
        F = m.fdm,
        L = F.scen,
        cur = L.find((x) => x.id === 'cur'),
        prev = L.find((x) => x.id === 'prev'),
        env = L.find((x) => x.id === 'env'),
        hab = L.find((x) => x.id === 'hab' || x.id === '60'),
        x = c.mo ? L.find((y) => y.m === c.mo) || b.rythmeMois(m, c.mo) : cur,
        ici = x.m === m.cur && !m.vieux,
        O = NEO.base(m).L.filter(
          (o) => o.mois === x.m && o.v < 0 && (o.k === 'depense' || o.k === 'rembachat') && o.grp !== 'Charges fixes'
        ),
        peut = !m.aveugle && !m.payPerdue && F.reste > 0 && !m.payJour,
        nomM = (k) => 'en ' + (k.slice(0, 4) === m.cur.slice(0, 4) ? b.MOISL[+k.slice(5) - 1] : b.fml(k));
      const fait =
        maj(nomM(x.m)) + ', tu ' + (ici ? 'dépenses' : 'dépensais') + ' <b>' + P(x.parJour) + ' par jour</b>, charges fixes à part';
      let phrase = fait + '.',
        court = '';
      if (c.bouge) {
        const d = prev.parJour ? Math.round(((cur.parJour - prev.parJour) * 100) / prev.parJour) : null;
        phrase =
          (Math.abs(cur.parJour - prev.parJour) < 0.5
            ? '<b>Non, presque pas.</b> '
            : cur.parJour < prev.parJour
              ? '<b>Oui, il a baissé.</b> '
              : '<b>Oui, il a monté.</b> ') +
          maj(nomM(cur.m)) +
          ', ' +
          P(cur.parJour) +
          ' par jour, contre ' +
          P(prev.parJour) +
          ' ' +
          nomM(prev.m) +
          (d ? ' : ' + (d > 0 ? '+' : '−') + Math.abs(d) + ' %' : '') +
          '.';
      } else if (c.avis && peut) {
        const ok = cur.parJour <= F.parJour;
        phrase =
          (ok ? '<b>Oui, il tient.</b> ' : '<b>Non, trop vite.</b> ') +
          fait +
          (ok ? ', et il te reste <b>' : ", mais il ne t'en reste que <b>") +
          P(F.parJour) +
          "</b> par jour jusqu'à ta paye du " +
          b.fj(m.payDate) +
          '.';
      }
      return {
        gros: x.parJour,
        court,
        phrase,
        notes: [
          [
            hab && hab !== x ? maj(e(hab.nom)) + ' : ' + P(hab.parJour) : '',
            env ? 'Tes enveloppes : ' + P(env.parJour) : '',
            !c.bouge && prev !== x ? maj(b.fml(prev.m)) + ' : ' + P(prev.parJour) : ''
          ]
            .filter(Boolean)
            .join('. ') + '.',
          peut && !c.avis ? "Jusqu'à ta paye du " + b.fj(m.payDate) + ', il te reste ' + P(F.parJour) + ' par jour.' : '',
          'Compté : ' + P(Math.max(0, x.base)) + ' en ' + b.plural(x.jours, 'jour') + ". Tes projets et tes dettes n'y sont pas."
        ].filter(Boolean),
        ops: O,
        opsVu: 4,
        suites: [
          peut ? ['À ce rythme, il me reste combien à la paye ?', vers(c, 'paye', {al: 'mois', mo: x.m})] : null,
          peut && env ? ['Et si je tiens mes enveloppes ?', vers(c, 'paye', {al: 'env'})] : null,
          c.mo !== prev.m ? ['Et ' + b.fml(prev.m) + ' ?', vers(c, 'mien', {mo: prev.m})] : null
        ].filter(Boolean),
        n: m.ops.length
      };
    }
  };
  C.REP.allure = (c) => (TONS[c.ton] ? TONS[c.ton](c) : null);

  /* ---------- 4. les titres et les choix ---------- */
  const jourDit = (c) => (c.le ? 'Le ' + B().fj(c.le) + (c.loin ? ' ' + c.le.slice(0, 4) : '') : 'À ta paye');
  const nomAl = (c) =>
      c.loin
        ? c.al === 'env'
          ? 'enveloppes tenues'
          : 'ton rythme actuel'
        : c.al === 'tous'
          ? 'toutes tes façons de dépenser'
          : c.al === 'total'
            ? B().eur0(c.v) + ' en tout'
            : c.al === 'mois1'
              ? B().eur0(c.v) + ' en ' + B().fml(c.mo)
              : allure(c).nom,
    nom = (c) =>
      c.ton === 'mien' ? 'Ton rythme' + (c.mo ? ' · ' + B().fml(c.mo) : '') : jourDit(c) + (c.al === 'tous' ? '' : ' · ' + nomAl(c));
  const compris = (c) =>
      c.ton === 'mien'
        ? [
            {r: 'm', nom: 'Ton rythme'},
            {r: 'mo', nom: B().fml(c.mo || M().fdm.scen.find((x) => x.id === 'cur').m)}
          ]
        : [
            {r: 'm', nom: jourDit(c)},
            {r: 'al', nom: nomAl(c)}
          ],
    choix = (c, x) => {
      const m = M(),
        L = m.fdm.scen;
      if (x.r === 'm')
        return [
          ['Ton rythme', vers(c, 'mien'), c.ton === 'mien'],
          ['Ce qui reste à ta paye', vers(c, 'paye', {al: 'tous'}), c.ton === 'paye']
        ];
      if (x.r === 'mo')
        return m.months
          .filter((k) => k <= m.vuMois)
          .slice(-12)
          .reverse()
          .map((k) => [B().fml(k), vers(c, 'mien', {mo: k}), k === (c.mo || L.find((y) => y.id === 'cur').m)]);
      if (c.loin)
        return ['env', 'hab'].map((al) => [
          al === 'env' ? 'Enveloppes tenues' : 'Ton rythme actuel',
          vers(c, 'paye', {al, le: c.le, loin: 1}),
          c.al === al
        ]);
      return x.r === 'al'
        ? [['Toutes', vers(c, 'paye', {al: 'tous'}), c.al === 'tous']].concat(
            L.map((y) => {
              const o = y.m ? {al: 'mois', mo: y.m} : {al: y.id === 'env' ? 'env' : 'hab'};
              return [maj(y.nom), vers(c, 'paye', Object.assign({le: c.le}, o)), c.al === o.al && (!o.mo || o.mo === c.mo)];
            })
          )
        : [];
    };
  NEO.allure = {lire, sait: (c) => c.m === 'allure', compris, choix, nom, solde, aPaye};
})();
