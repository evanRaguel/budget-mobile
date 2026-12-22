'use strict';
/* Tes contrats et ce qui doit tomber, demandés par leur nom : « combien coûte mon assurance », « quand passe mon forfait », « mon loyer », « le voyage ».
   Un contrat qui n'a pas encore commencé n'a aucune opération : sans ce module, la page répondait « aucune dépense ».
   Tout vient de tes enveloppes fixes, du calendrier (temps.js) et de tes opérations ; rien n'est supposé. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1});
  if (!NEO || !C) return;
  const e = (s) => B().esc(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- les contrats, un par nom ---------- */
  // mots trop vagues pour désigner un contrat : ils comptent s'ils accompagnent un mot précis, jamais seuls
  const VAGUES = new Set('auto voiture music max premier premiere prelevement solde part cotisation formule mois paiement'.split(' '));
  const AUTRES = {loyer: ['appart', 'appartement', 'logement'], telephone: ['mobile', 'portable'], auto: ['voiture']};
  const nu = (t) => String(t || '').replace(/\([^)]*\)/g, ' ');
  const motsDe = (t) =>
    C.norm(t)
      .trim()
      .split(' ')
      .filter((w) => w.length > 2 && !/^(ta|ton|tes|les|des|une|avec|pour|\d+)$/.test(w));
  let garde = null;
  function liste() {
    const M = NEO.M,
      T = NEO.T,
      b = B();
    if (garde && garde.M === M && garde.T === T) return garde.V;
    const V = [];
    (M.D.enveloppes || [])
      .filter((x) => x.type === 'fixe' && b.n(x.budget) > 0 && x.categorie !== 'Frais bancaires')
      .forEach((x) => {
        const mots = new Set(motsDe(x.categorie)),
          ops = M.ops.filter((o) => o.cat === x.categorie && b.n(o.montant) < 0);
        Object.keys(AUTRES).forEach((k) => {
          if (mots.has(k)) AUTRES[k].forEach((w) => mots.add(w));
        });
        if (mots.has('telephone') && !mots.has('assurance')) mots.add('forfait');
        V.push({
          id: 'f:' + x.categorie,
          nom: x.categorie,
          cat: x.categorie,
          mots,
          montant: b.n(x.budget),
          jour: x.jour,
          des: x.debut && x.debut > M.cur ? x.debut : null,
          note: x.note || '',
          ops,
          dates: [],
          mensuel: true
        });
      });
    for (let i = T.auj + 1; i < Math.min(T.N, T.auj + 400); i++)
      (T.obl[i] || []).forEach((o) => {
        if (o.type === 'paye' || o.type === 'dette') return;
        const m = motsDe(nu(o.label)),
          titre = nu(o.label).trim(),
          f =
            V.find((x) => x.titre === titre) ||
            V.find(
              (x) =>
                x.mensuel &&
                (x.cat === o.cat ||
                  (m.length > 1 && m.every((w) => x.mots.has(w) || VAGUES.has(w)) && m.some((w) => x.mots.has(w) && !VAGUES.has(w))))
            );
        const d = Object.assign({}, o, {date: T.date(i)});
        if (f) {
          f.dates.push(d);
          return;
        }
        const mots = new Set(m),
          fort = m.filter((w) => !VAGUES.has(w));
        if (!fort.length) return;
        const ops = NEO.base(M).L.filter((x) => x.v < 0 && !/^epargne/.test(x.k) && fort.some((w) => x.txt.includes(' ' + w))),
          detail = String(o.label).match(/\(([^)]*€[^)]*)\)/);
        V.push({
          id: 'e:' + o.label + d.date,
          nom:
            maj(
              nu(o.label)
                .split(/\s+/)
                .filter((w) => fort.includes(C.norm(w).trim()))
                .join(' ')
            ) || maj(fort.join(' ')),
          titre,
          cat: o.cat,
          jour: +d.date.slice(8),
          mots,
          montant: Math.abs(b.n(o.montant)),
          note: detail ? detail[1] : '',
          ops: ops.map((x) => x.o),
          dates: [d],
          mensuel: false
        });
      });
    V.forEach((x) => {
      if (!x.mensuel && x.dates.length > 2) {
        x.mensuel = true;
        x.des = null;
        x.nom = x.titre;
      }
    }); // ce qui revient chaque mois est un contrat, même sans enveloppe à lui
    garde = {M, T, V};
    return V;
  }

  /* ---------- la question ---------- */
  const PETITS = new Set(
    (
      'mon ma mes ton ta le la les l de du des d un une et est ce que qu c ca cela me m te t je j tu il elle on nous vous a au aux pour en par mois an annee chaque tous toute moi toi exactement ' +
      'quel quelle quels quelles quoi y s si va vais vont dis donc alors suis es chez avec'
    ).split(' ')
  );
  const VERBES = new Set(
    (
      'combien coute coutent coutera couteront couter cout prix tarif paie paye payer paierai payerai paiera depense quand passe passera passent preleve prelevee preleves prelevement prelever ' +
      'tombe tombera commence commencera commencer demarre debute debut montant mensualite mensuel facture abonnement contrat engage engagee engagement fin finit fini termine jusqu date revient revienne reviendra doit dois sera jour ' +
      'reste restent restant rester regler encore'
    ).split(' ')
  );
  const un = (w) => (w.length > 4 ? w.replace(/[sx]$/, '') : w); // « mes assurances » parle de tes contrats d'assurance
  function trouver(s) {
    // les contrats dont le nom colle le mieux à la question
    const W = s.trim().split(' '),
      L = liste()
        .map((x) => {
          const m = W.filter((w) => x.mots.has(w) || x.mots.has(un(w)));
          return {x, n: m.length, fort: m.some((w) => !VAGUES.has(w) && !VAGUES.has(un(w))), m};
        })
        .filter((y) => y.fort),
      mx = Math.max(0, ...L.map((y) => y.n));
    return {W, L: L.filter((y) => y.n === mx)};
  }
  const cadre = (o) =>
    Object.assign(
      {
        m: 'contrats',
        per: [],
        ents: [],
        mots: [],
        ignores: [],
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
  // « prix de Claude Max » : la question que dehors.js sait lire pour ce contrat, si je suis son prix public
  function prixDehors(x) {
    const q = ' prix de ' + C.norm(nu(x.nom)).trim() + ' ';
    return NEO.dehors && NEO.dehors.mesureDe && NEO.dehors.mesureDe(q) ? q : '';
  }
  function lire(s0, q, prec) {
    if (!NEO.T || /d[ée]pens/i.test(q || '')) return null; // « combien je dépense chez … » parle de l'historique
    let s = s0;
    const suite = prec && prec.m === 'contrats' && /^ (?:et|ou) /.test(s0);
    if (suite) s = s0.replace(/^ (?:et|ou) /, ' ');
    const {W, L} = trouver(s);
    if (!L.length) return null;
    const pris = new Set([].concat(...L.map((y) => y.m))),
      reste = W.filter((w) => !pris.has(w)),
      verbe = reste.some((w) => VERBES.has(w)) || / par (?:mois|an) /.test(s + ' ');
    if (!reste.every((w) => PETITS.has(w) || VERBES.has(w))) return null; // un seul mot inconnu, et ce n'est pas cette question-là
    // « le prix de Claude Max » : le prix public, quand je le suis dehors (dehors.js) ; « combien coûte » : ce que tu paies
    if (/ (?:prix|tarif) /.test(s) && !/ (?:mon|ma|mes|combien) /.test(s) && L.some((y) => prixDehors(y.x))) return null;
    // un nom d'entreprise tout seul garde son historique ; un contrat pas commencé n'en a pas
    if (!verbe && !suite && !L.some((y) => y.x.des || !y.x.mensuel || !y.x.ops.length)) return null;
    return cadre({q, s0, ids: L.map((y) => y.x.id)});
  }
  // une question d'avis sur un contrat (« est-ce que je dois changer d'assurance ») : les faits d'abord, l'avis ensuite
  function secours(s0, q) {
    if (!NEO.T || C.periodes(s0, NEO.M, false).P.length) return null;
    const {L} = trouver(s0);
    return L.length ? cadre({q, s0, ids: L.map((y) => y.x.id), large: true}) : null;
  }

  // « est-ce que je dois changer d'assurance » : le nom du contrat ne se lit pas comme une enseigne. « Pourquoi » demande plutôt l'histoire des paiements
  const avis = (s0, q) =>
    C.AVIS.test(s0) && !/\b(pourquoi|explique\w*)\b/.test(s0) && !/d[ée]pens/i.test(q || '') ? secours(s0, q) : null;

  /* ---------- la réponse ---------- */
  const jourDe = (d) => {
    const b = B();
    return b.fj(d) + (d.slice(0, 4) !== NEO.M.today.slice(0, 4) ? ' ' + d.slice(0, 4) : '');
  };
  const des = (x) =>
    !x.des ? '' : x.jour ? 'à partir du ' + jourDe(x.des + '-' + String(x.jour).padStart(2, '0')) : 'à partir de ' + B().fml(x.des);
  const paye = (x) => B().sum(x.ops, (o) => -B().n(o.montant));
  function moins(c, L) {
    // une piste vérifiée pour payer moins, s'il y en a une
    if (!NEO.gains) return null;
    const x = L.find((y) => y.mensuel);
    const g = x && NEO.gains.lire(C.norm('payer moins cher ' + nu(x.nom)), 'payer moins cher ' + x.nom, null);
    return g ? ['Payer moins', g] : null;
  }
  C.REP.contrats = (c) => {
    // « contrat » au singulier, c'est ton contrat de travail (cerveau.js)
    const b = B(),
      T = NEO.T,
      V = liste().filter((x) => c.ids.includes(x.id));
    if (!V.length) return null;
    const x = V[0],
      due = [].concat(...V.map((y) => y.dates)).sort((p, q) => (p.date < q.date ? -1 : 1)),
      pr = due[0],
      tout = ['Tout ce qui est prévu', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'prochain'})];
    const officiel = prixDehors(x);
    const base = {
      ops: [],
      n: b.sum(V, (y) => y.ops.length),
      due: due.slice(0, 4),
      jour: pr ? pr.date : null,
      source: 'Lu dans tes contrats, ton calendrier et ton relevé.'
    };
    if (V.length > 1) {
      const M1 = V.filter((y) => y.mensuel),
        t = b.sum(M1, (y) => y.montant);
      return Object.assign(base, {
        gros: t,
        phrase:
          '<b>' +
          P(t) +
          '</b> par mois en ' +
          b.plural(M1.length, 'contrat') +
          ' : ' +
          M1.map((y) => e(y.nom) + ' ' + P(y.montant) + (y.des ? ' (' + des(y) + ')' : '')).join(', ') +
          '.',
        cles: [['Par an', P0(t * 12), M1.some((y) => y.des) ? 'une fois tout commencé' : '']],
        suites: V.slice(0, 3)
          .map((y) => [nu(y.nom).trim(), cadre({q: c.q, s0: c.s0, ids: [y.id]})])
          .concat([tout])
      });
    }
    const tot = paye(x);
    if (!x.mensuel) {
      const deja = tot > 0.005 && /solde|reste|acompte/i.test(x.titre),
        der = !deja && x.ops[x.ops.length - 1]; // un solde s'ajoute à ce qui est déjà payé ; une consultation, non
      return Object.assign(base, {
        gros: x.montant,
        phrase: e(x.titre) + ' : <b>' + P(x.montant) + '</b> le ' + jourDe(pr.date) + ' (' + NEO.dansJ(T.idx(pr.date) - T.auj) + ').',
        court: P0(x.montant) + ' le ' + b.fjs(pr.date),
        notes: [
          deja
            ? 'Avec ' + P(tot) + ' déjà payés : ' + P(tot + x.montant) + ' en tout.'
            : der
              ? 'La dernière fois : ' + P(-b.n(der.montant)) + ', le ' + jourDe(der.date) + '.'
              : '',
          x.note ? 'Le détail : ' + e(x.note) + '.' : ''
        ],
        cles: deja
          ? [
              ['Déjà payé', P(tot), 'en ' + b.plural(x.ops.length, 'fois', 'fois')],
              ['Reste à payer', P(x.montant), 'le ' + jourDe(pr.date)]
            ]
          : [],
        suites: [tout]
      });
    }
    if (pr && / (?:quand|date|commence\w*|demarre|debut\w*|passe\w*|tombe\w*) /.test(c.s0)) {
      // on demande une date : la date d'abord
      return Object.assign(base, {
        gros: x.montant,
        court: b.fjs(pr.date),
        phrase:
          e(x.nom) +
          ' : ' +
          (x.des ? 'ça commence' : 'le prochain prélèvement passe') +
          ' <b>le ' +
          jourDe(pr.date) +
          '</b>, ' +
          NEO.dansJ(T.idx(pr.date) - T.auj) +
          '.',
        notes: [x.note ? e(x.note).replace(/\.?$/, '.') : ''],
        cles: [
          ['Montant', P(x.montant), 'chaque mois'],
          ['Par an', P0(x.montant * 12), ''],
          tot > 0.005 ? ['Déjà payé', P(tot), 'en ' + b.plural(x.ops.length, 'fois', 'fois')] : null
        ].filter(Boolean),
        suites: [tout]
      });
    }
    return Object.assign(base, {
      gros: x.montant,
      court: P(x.montant) + ' par mois',
      phrase:
        e(x.nom) + ' : <b>' + P(x.montant) + ' par mois</b>' + (x.des ? ' ' + des(x) : '') + ', soit ' + P0(x.montant * 12) + ' par an.',
      notes: [x.note ? e(x.note).replace(/\.?$/, '.') : ''],
      cles: [
        pr ? ['Prochain prélèvement', b.fj(pr.date), NEO.dansJ(T.idx(pr.date) - T.auj)] : null,
        tot > 0.005
          ? ['Déjà payé', P(tot), 'en ' + b.plural(x.ops.length, 'fois', 'fois')]
          : [
              'Déjà payé',
              'rien',
              x.des ? 'ça commence ' + des(x).replace(/^à partir (?:du|de) /, (m) => (m.endsWith('du ') ? 'le ' : 'en ')) : ''
            ]
      ].filter(Boolean),
      suites: [
        moins(c, V),
        officiel ? ['Le prix public', NEO.dehors.lire(officiel, officiel.trim(), null)] : null,
        tot > 0.005 ? ['Mois par mois', C.avec(cadre({q: c.q, s0: c.s0}), {m: 'evolution', ents: [{t: 'cat', v: [x.cat]}]})] : null,
        tout
      ].filter((y) => y && y[1])
    });
  };

  /* ---------- ce que j'ai compris, et ce qu'on peut changer ---------- */
  function compris(c) {
    return [{r: 'm', nom: 'Contrat'}].concat(
      liste()
        .filter((x) => c.ids.includes(x.id))
        .slice(0, 3)
        .map((x) => ({r: 'ct', nom: nu(x.nom).trim()}))
    );
  }
  const choix = (c, x) =>
    x.r === 'ct' ? liste().map((y) => [nu(y.nom).trim(), cadre({q: c.q, s0: c.s0, ids: [y.id]}), c.ids.includes(y.id)]) : [];
  NEO.contrats = {
    liste,
    lire,
    avis,
    secours,
    compris,
    choix,
    sait: (c) => c.m === 'contrats',
    nom: (c) =>
      compris(c)
        .map((x) => x.nom)
        .join(' · ')
  };
})();
