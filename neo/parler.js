'use strict';
/* Tes phrases à toi : longues, sans point d'interrogation, avec le mot important au milieu.
   Chaque règle tient la phrase entière et la ramène à une question que la page sait calculer.
   Deux réponses qui manquaient aussi : « ma paye de tel mois est arrivée ? » et « je le prends maintenant ou en février ? ». */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    A = NEO && NEO.autrement;
  if (!A || !C) return;
  const {R, nu, cadre, connu} = A.outils,
    B = () => window.BUDGET,
    M = () => NEO.M,
    P = (v, o) => NEO.prix(v, o),
    e = (s) => B().esc(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    mini = (s) => s.charAt(0).toLowerCase() + s.slice(1),
    dem = (q) => C.comprendre(q, null, {tel: 1}),
    vers = (q, m, o) => ({cadre: cadre(Object.assign({q, s0: C.norm(q), m}, o || {}))}),
    lue = (q, autre) => {
      const c = dem(autre);
      return c ? {cadre: Object.assign(c, {q})} : null;
    },
    euros = (x) => String(x).replace('.', ',') + ' €',
    CONGE = (q, sous) => (NEO.fiche && NEO.fiche.conges && NEO.fiche.conges() ? vers(q, 'fiche', {ton: 'conges', sous}) : false), // sans fiche de paie, seul ton agent peut répondre
    // « telle marque ça m'a coûté combien » : quand aucun magasin, poste ou contrat ne porte ce nom, on le cherche mot pour mot
    inconnue = (nom, reste) => {
      const x = nom.replace(/^(?:et |mais |alors |donc )+/, '').trim();
      if (
        /^(?:ca|c|ce|il|elle|on|je|j|tu|qui|quoi|tout|le tout|en tout|combien|\d.*)$|\b(?:mon|ma|mes|le|la|les|l|un|une|des|ce|cette|qui|que|si|et|euros?|ca|va|vont|vas|vais|je|j|on|il|elle|tu|nous|quand|comment|pourquoi)\b/.test(
          x
        )
      )
        return null;
      if (C.periodes(' ' + x + ' ', M(), false).P.length) return null;
      const c = dem("combien j'ai dépensé en " + x + ' ?');
      if (!c || (c.ents || []).length || NEO.contrats.nommes(' ' + x + ' ').length) return null;
      const r = dem("combien j'ai dépensé chez " + x + (reste || '') + ' ?');
      if (!r) return null;
      // un nom court, ou fait d'un mot que la page prend pour autre chose (« plus ») : cherché tel quel
      if (!(r.mots || []).length && !(r.ents || []).length) Object.assign(r, {mots: [' ' + x + ' '], ignores: []});
      return {cadre: r};
    };
  const N = '(\\d+(?:\\.\\d+)?)',
    EU = '(?: euros| balles)?',
    NOMS_MOIS = 'janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre'.split(' '),
    MOIS = '(' + NOMS_MOIS.join('|') + ')',
    PAYE = '(?:ma|la|mon|le) (?:paye|paie|salaire) (?:du mois )?(?:de |d )?' + MOIS + '(?: (\\d{4}))?',
    LA = '(?: (?:deja|ou pas|ou non|la|maintenant|en ce moment|exactement|en fait))*',
    ROUGE = '(?:a decouvert|en negatif|dans le (?:rouge|negatif)|sous zero|a sec)';

  /* ---------- 1. ta paye d'un mois précis ---------- */
  // le mois dont tu parles : celui d'une paye déjà reçue, sinon le plus proche
  function moisDe(nom, an) {
    const k = NOMS_MOIS.indexOf(nom) + 1,
      deux = String(k).padStart(2, '0'),
      m = M(),
      L = NEO.fiche ? NEO.fiche.payes() : [];
    if (an) return an + '-' + deux;
    const y = +m.today.slice(0, 4),
      T = [y + 1, y, y - 1].map((z) => z + '-' + deux);
    return (
      T.find((z) => L.some((x) => x.tour === z || x.d.slice(0, 7) === z)) ||
      T.slice()
        .reverse()
        .find((z) => z >= m.cur) ||
      T[1]
    );
  }
  const payeDe = (q, nom, an, ton) => {
    const m = moisDe(nom, an);
    // celle qu'on attend encore : la réponse existe déjà, avec sa date
    if (m === M().payMois && !NEO.fiche.payes().some((x) => x.d.slice(0, 7) === m))
      return ton === 'recue' ? lue(q, 'ma paye est arrivée ?') : null;
    // deux payes tombées le même mois : la réponse d'origine les donne toutes les deux et explique ce qui les sépare
    if (ton !== 'recue' && NEO.fiche.payes().filter((x) => x.d.slice(0, 7) === m).length > 1) return null;
    return m > M().payMois ? null : vers(q, 'payemois', {mois: m, ton});
  };
  C.REP.payemois = (c) => {
    const b = B(),
      m = M(),
      L = NEO.fiche.payes(),
      tour = L.filter((x) => x.tour === c.mois),
      ici = L.filter((x) => x.d.slice(0, 7) === c.mois),
      T = ici.concat(tour.filter((x) => !ici.includes(x))).sort((x, y) => (x.d < y.d ? -1 : 1)),
      nom = b.fml(c.mois),
      le = (d) => 'le ' + b.fj(d) + (d.slice(0, 4) !== m.today.slice(0, 4) ? ' ' + d.slice(0, 4) : ''),
      suite = m.payAttendue || m.payPerdue || m.aveugle ? null : ['Ma prochaine paye', dem("c'est quand ma prochaine paye ?")],
      base = {
        jour: T.length ? T[T.length - 1].d : null,
        ops: NEO.base(m)
          .L.filter((x) => T.some((y) => y.o === x.o))
          .reverse(),
        suites: [suite, ['Toutes mes payes', dem('combien j’ai gagné par mois ?'.replace('’', "'"))]].filter((x) => x && x[1]),
        n: T.length
      };
    if (!T.length)
      return Object.assign(base, {
        gros: 0,
        court: 'non',
        phrase: '<b>Aucune paye</b> ne porte le mois de ' + nom + ' sur ton compte.',
        notes: [L.length ? 'La dernière : ' + P(L[L.length - 1].v) + ', ' + le(L[L.length - 1].d) + '.' : '']
      });
    const seule = T.length === 1,
      x = T[0],
      avance = (y) => y.d.slice(0, 7) < y.tour,
      dit = (y) =>
        '<b>' +
        P(y.v) +
        '</b> ' +
        le(y.d) +
        (avance(y) && y.tour !== c.mois ? ' (celle de début ' + b.MOISL[+y.tour.slice(5) - 1] + ', arrivée en avance)' : '');
    return Object.assign(base, {
      gros: b.r2(b.sum(T, (y) => y.v)),
      court: seule ? P(x.v) + ' ' + le(x.d) : b.plural(T.length, 'paye'),
      phrase:
        (c.ton === 'recue' ? '<b>Oui</b>' + (seule && avance(x) ? ', en avance' : '') + ' : ' : seule ? 'Ta paye de ' + nom + ' : ' : '') +
        (seule
          ? dit(x) + (c.ton !== 'recue' && avance(x) ? ', en avance' : '')
          : b.plural(T.length, 'paye') + ' en ' + nom + ', ' + T.map(dit).join(' et ')) +
        '.',
      notes: [
        (c.ton === 'recue' || (seule && avance(x) && c.mois >= m.cur)) && m.payDate > m.today && !m.payAttendue
          ? 'La prochaine : ' + P(m.salaireMois(m.payMois)) + ', le ' + b.fjj(m.payDate) + ' au plus tard.'
          : ''
      ].filter(Boolean)
    });
  };

  /* ---------- 1 ter. le mois à venir où il sort le plus ---------- */
  // chaque mois se compte comme dans « combien va sortir en mars ? » : ce qui est prévu, et tes achats de tous les jours
  C.REP.moischer = (c) => {
    const b = B(),
      m = M(),
      de = c.an && c.an + '-01' > m.cur ? c.an + '-01' : b.nextM(m.cur),
      L = [];
    for (let x = de; L.length < 12 && (!c.an || x.slice(0, 4) === c.an) && x <= '2034-12'; x = b.nextM(x)) {
      const per = C.periodes(' en ' + NEO.plat(b.fml(x)).trim() + ' ', m, true).P[0],
        k = per && cadre({q: c.q, s0: '', m: 'vivre', per: [per]}),
        v = k && C.REP.vivre(k);
      if (v && v.gros) L.push({m: x, v: v.gros, k});
    }
    const T = L.slice().sort((x, y) => y.v - x.v),
      a = T[0],
      z = T[T.length - 1];
    if (!a) return C.REP.record(cadre({q: c.q, s0: '', m: 'record', par: 'mois', per: []}));
    return {
      gros: a.v,
      court: b.fml(a.m) + ', environ ' + b.eur0(a.v),
      phrase: '<b>' + maj(b.fml(a.m)) + '</b> : environ <b>' + b.eur0(a.v) + '</b> à sortir, à ton rythme actuel.',
      cles: T.slice(1, 3)
        .map((x) => ['Ensuite', b.eur0(x.v), b.fml(x.m)])
        .concat(T.length > 3 ? [['Le plus léger', b.eur0(z.v), b.fml(z.m)]] : []),
      notes: ['Tout est compté : tes charges, tes dettes et tes achats de tous les jours. La paye est à part.'],
      ops: [],
      n: L.length,
      prevu: true,
      suites: [
        ['Ce qui sort en ' + b.fml(a.m), a.k],
        ['Ma fin de mois la plus basse', dem('quel mois va être le plus dur' + (c.an ? ' en ' + c.an : '') + ' ?')]
      ].filter((x) => x[1])
    };
  };

  /* ---------- 1 bis. l'heure où ta banque écrit ---------- */
  const mailsBanque = () => (M().D.soldes || []).filter((x) => /^\d\d:\d\d$/.test(x.heure || '') && /mail/i.test(x.source || ''));
  // la lecture des règles, gardée telle quelle : la phrase est entière, il n'y a rien à deviner
  const tient = (q, ...modes) => {
    const k = C.comprendre(q, null, {tel: 1});
    return k && modes.includes(k.m || 'depense') ? {cadre: Object.assign(k, {lu: 1})} : null;
  };
  // une somme mise de côté jusqu'à une date : la date telle que tu la dis. Un mois déjà commencé veut dire celui de
  // l'an prochain ; « en 2034 », toute l'année 2034
  const echeanceDite = (t) => {
    const m0 = M().cur,
      a0 = +m0.slice(0, 4),
      an = /\b(20[2-5]\d)\b/.exec(t),
      noms = 'janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre'.split(' '),
      k = noms.findIndex((x) => new RegExp('\\b' + x + '\\b').test(t)),
      n = /\b(?:en|dans|d ici|apres|au bout de|pendant) (\d+|un|une|deux|trois|quatre|cinq|six|dix) (ans?|annees?|mois|semaines?)\b/.exec(
        t
      ),
      fete = /\b(noel|ete|hiver|printemps|automne)\b/.exec(t);
    if (k >= 0) {
      const mm = '-' + String(k + 1).padStart(2, '0'),
        mo = B().fml((an ? an[1] : m0.slice(0, 4) + mm > m0 ? a0 : a0 + 1) + mm);
      return (/\bfin\b/.test(t) ? 'fin ' : 'en ') + (an || mm === m0.slice(4) ? mo : mo.replace(/ \d{4}$/, ''));
    }
    if (n) return 'dans ' + n[1] + ' ' + n[2].replace(/^annee/, 'an');
    if (an) return 'fin ' + an[1];
    if (/\b(?:annee|an) prochaine?\b/.test(t)) return 'fin ' + (a0 + 1);
    if (/\bfin (?:de )?(?:l |d |cette )?annee\b/.test(t)) return 'fin ' + (m0.slice(5) === '12' ? a0 + 1 : a0);
    return fete ? {noel: 'à noël', ete: 'cet été', hiver: 'cet hiver', printemps: 'au printemps', automne: 'cet automne'}[fete[1]] : '';
  };
  const deCote = (v, par, t, q) => {
    const quand = echeanceDite(t);
    let c = quand && dem('si je mets ' + v + ' € de côté par ' + par + ", j'aurai combien " + quand + ' ?');
    if (!c || c.m !== 'viser') c = dem('et si je mets ' + v + ' € de côté par ' + par + ' ?');
    return c && (c.m === 'viser' || (c.m === 'epargne' && c.par)) ? {cadre: Object.assign(c, {q, lu: 1})} : null;
  };
  // le mot par lequel se nomme ton prochain départ, si j'en connais un
  const depart = () => {
    const ev = NEO.contrats.evenements().find((x) => x.date >= M().today);
    return (
      ev && [...ev.mots].sort((x, y) => y.length - x.length).find((x) => (C.comprendre('la ' + x, null, {tel: 1}) || {}).m === 'contrats')
    );
  };
  // les primes : une ligne de fiche de paie, ou une somme reçue qui en porte le nom
  C.REP.primes = () => {
    const b = B(),
      F = NEO.fiche && NEO.fiche.primes ? NEO.fiche.primes() : {n: 0, L: []},
      R = M().ops.filter(
        (o) => o.montant > 0 && /\b(?:primes?|bonus|gratification)\b/i.test(b.min1(o.libelle || '')) && !/amazon/i.test(o.libelle || '')
      ),
      L = F.L.map((l) => [b.fml(l.mois) + (l.nom ? ', ' + e(l.nom) : ''), l.v]).concat(
        R.map((o) => [b.fj(o.date) + ' ' + o.date.slice(0, 4), o.montant])
      ),
      t = b.r2(b.sum(L, (x) => x[1])),
      vu = [F.n ? (F.n > 1 ? 'tes ' + F.n + ' fiches de paie' : 'ta fiche de paie') : '', 'ton compte'].filter(Boolean),
      suites = [
        ['Quelles primes je peux avoir ?', dem('quelles primes je peux avoir ?')],
        ['Ma dernière paye', dem('ma dernière paye')]
      ].filter((x) => x[1]);
    return L.length
      ? {
          gros: t,
          phrase: 'Tu as reçu <b>' + P(t) + '</b> de ' + (L.length > 1 ? 'primes, en ' + L.length + ' fois.' : 'prime.'),
          chiffres: L.map((x) => [x[0], P(x[1])]),
          notes: [],
          ops: R,
          n: L.length,
          suites
        }
      : {
          gros: null,
          court: 'aucune',
          phrase: '<b>Aucune prime reçue</b> : rien de ce nom sur ' + vu.join(', ni sur ') + '.',
          notes: ["Une prime comprise dans ta paye sans être nommée ne se voit pas d'ici."],
          ops: [],
          n: 0,
          suites
        };
  };
  C.REP.heurebanque = () => {
    const b = B(),
      L = mailsBanque().slice(-60),
      H = L.map((x) => x.heure).sort(),
      dit = (h) => +h.slice(0, 2) + ' h ' + h.slice(3),
      z = L[L.length - 1];
    if (!z) return null;
    return {
      gros: null,
      court: 'vers ' + dit(H[H.length >> 1]),
      phrase:
        H.length > 1 && H[0] !== H[H.length - 1]
          ? 'Entre <b>' + dit(H[0]) + '</b> et <b>' + dit(H[H.length - 1]) + '</b> du matin, sur tes ' + H.length + ' derniers mails.'
          : 'À <b>' + dit(H[0]) + '</b>, pour le seul mail que je connaisse.',
      notes: [
        'Le dernier : le ' + b.fj(z.date) + ' à ' + dit(z.heure) + ', avec ton solde de la veille au soir : ' + P(z.solde_banque) + '.'
      ],
      suites: [
        ['Mon solde', dem('mon solde')],
        ['Pourquoi ma banque dit autre chose ?', dem('pourquoi ma banque dit autre chose ?')]
      ].filter((x) => x[1]),
      ops: [],
      n: L.length
    };
  };

  /* ---------- 2. « maintenant ou en février ? » : le même achat, à deux moments ---------- */
  C.REP.achatquand = (c) => {
    const lire = (t) => C.repondre(dem('je peux acheter ' + c.quoi + ' à ' + euros(c.prix) + t + ' ?')),
      a = lire(''),
      z = lire(' ' + c.quand);
    if (!a || !z || !a.verdict || !z.verdict) return a || null;
    const oui = (r) => r.verdict !== 'non',
      reste = (r) => mini(String(r.phrase).replace(/^\s*<b>[^<]*<\/b>[.:]?\s*/, '')),
      quand = c.quand.replace(/^à la /, 'à la ');
    return {
      gros: c.prix,
      verdict: oui(a) || oui(z) ? 'oui' : 'non',
      court: oui(a) && oui(z) ? 'les deux' : oui(a) ? 'maintenant' : oui(z) ? quand : 'aucun des deux',
      phrase:
        '<b>' +
        (oui(a) && oui(z)
          ? 'Les deux passent.'
          : oui(a)
            ? 'Plutôt maintenant.'
            : oui(z)
              ? 'Plutôt ' + e(quand) + '.'
              : 'Ni maintenant, ni ' + e(quand) + '.') +
        '</b> Maintenant : ' +
        reste(a) +
        ' ' +
        maj(e(quand)) +
        ' : ' +
        reste(z),
      notes: (a.notes || []).filter((x) => /à partir d/.test(x)),
      ops: [],
      suites: [
        ['Seulement maintenant', a.cadre],
        ['Seulement ' + quand, z.cadre]
      ],
      n: 0
    };
  };

  /* ---------- 2 bis. « ça sert à quoi, l'espace Futur ? » : ce qu'on y trouve, et la porte ---------- */
  const PIECES = {
    maintenant: "ce qu'il te reste, par jour et jusqu'à ta paye, ce qui doit encore partir, et « Je peux me l'acheter ? »",
    explorer: 'toutes tes dépenses depuis le début, par poste, par magasin, par mois et sur une carte : tu touches, ça se trie',
    futur: "ton compte jour par jour jusqu'à fin 2034, le jour où il passe sous zéro, et ce qui change si tu bouges un réglage",
    gagner: "l'argent que tu peux aller chercher : chaque piste avec son gain, ses chances, ses étapes et sa date limite",
    agent: 'ce que ton agent a fait, tes alertes, les nouvelles qui te touchent, notre discussion et les réglages'
  };
  C.REP.espace = (c) => {
    const x = NEO.ESPACES.find((y) => y[0] === c.espace);
    return {
      gros: null,
      court: x[1],
      phrase: '<b>' + e(x[1]) + '</b>, c\u2019est '.replace('\u2019', "'") + PIECES[c.espace] + '.',
      notes: ['En bas de chaque espace, « Tout le détail » montre le reste.'],
      act: ['Ouvrir ' + x[1], 'p-espace', ' data-v="' + c.espace + '"'],
      suites: NEO.ESPACES.filter((y) => y[0] !== c.espace)
        .slice(0, 3)
        .map((y) => ["C'est quoi " + y[1] + ' ?', cadre({q: c.q, s0: '', m: 'espace', espace: y[0]})]),
      ops: [],
      n: 0
    };
  };
  NEO.ACTES['p-espace'] = (b) => NEO.fermer(() => NEO.aller(b.dataset.v));

  /* ---------- 2 ter. ton taux d'endettement, comme une banque le compte ---------- */
  const PLAFOND = 35; // la limite que les banques suivent en France, assurance comprise (règle du Haut Conseil de stabilité financière)
  C.REP.endettement = (c) => {
    const b = B(),
      m = M(),
      paye = m.salaireMois(m.payMois),
      cr = C.repondre(dem("j'ai un crédit ?")),
      aucun = !!cr && /^<b>Aucun crédit/.test(cr.phrase),
      L = NEO.contrats.liste().find((x) => /^loyer/i.test(x.nom) && x.montant > 0),
      loyer = L ? L.montant : 0,
      des = L && L.des && L.des > m.cur ? L.des : null,
      part = (v) => Math.round((v / paye) * 100);
    if (!aucun || !(paye > 0)) return null; // un crédit en cours demanderait sa mensualité : Claude la cherche avec toi
    return {
      gros: 0,
      court: '0 %',
      phrase:
        "<b>0 %</b> aujourd'hui : aucun crédit ne passe sur ton compte." +
        (loyer
          ? ' Avec ' +
            P(loyer, {rond: 1}) +
            ' de loyer' +
            (des ? ' dès ' + b.fml(des) : '') +
            ', une banque compterait <b>' +
            part(loyer) +
            ' %</b> de ta paye.'
          : ''),
      cles: [
        ['La limite des banques', PLAFOND + ' %', 'assurance comprise'],
        ['Soit, avec ta paye', P(b.r2((paye * PLAFOND) / 100), {rond: 1}), 'de charges par mois, au plus']
      ],
      notes: [
        m.dettes && m.dettes.reste > 0
          ? 'Ce que tu dois à tes proches (' +
            P(m.dettes.reste) +
            ") n'est pas un crédit : une banque ne le compte pas, mais il sort bien de ton compte."
          : ''
      ].filter(Boolean),
      suites: [
        ['Mes dettes', dem('combien il me reste à rembourser ?')],
        ['Quand je peux déménager ?', dem('quand je peux déménager ?')]
      ].filter((x) => x[1]),
      ops: [],
      n: 0
    };
  };

  /* ---------- 2 quater. le SMIC, de l'heure ---------- */
  C.REP.smicheure = () => {
    const b = B(),
      x = window.MESURES && window.MESURES.trouver(M(), 'smic'),
      moi = C.repondre(dem('combien je gagne de l heure ?')),
      v = x && b.r2(x.v / ((35 * 52) / 12));
    return (
      x && {
        gros: v,
        court: P(v) + ' brut',
        phrase: '<b>' + P(v) + "</b> brut de l'heure, soit " + P(x.v) + ' brut par mois pour 35 h.',
        notes: moi && moi.gros > 0 ? ['Une heure de ton travail à toi : ' + P(moi.gros) + ", une fois l'impôt retiré."] : [],
        suites: [
          ['Le SMIC par mois', dem('le smic')],
          ['Ma paye est juste ?', dem('est-ce que je suis bien payé ?')]
        ].filter((y) => y[1]),
        ops: [],
        n: 0
      }
    );
  };

  /* ---------- 3. les chiffres, avec ou sans « euros » ---------- */
  const chiffre = (x) => {
    const v = +x;
    return v > 0 ? NEO.etat.outils.chiffres(v, Math.abs(v - Math.round(v)) < 0.001) : [];
  };
  // « c'est quoi ce 1421 ? », « pourquoi tu dis que je serai à −1421 ? » : le chiffre d'abord, son calcul si tu le demandes
  function dire(q, x, comment) {
    const K = chiffre(x);
    if (comment && K[0] && /^(?:parJour|reste|promis)$/.test(K[0][2])) return lue(q, 'comment tu calcules mon budget par jour ?');
    return vers(q, 'ceci', {prix: +x, chose: false});
  }
  // « pourquoi 10 euros par jour ? » : une somme par jour que la page conseille ou mesure, jamais un vieux paiement du même montant
  const parJour = (q, x) => {
    const J = chiffre(x).find((y) => / par jour/.test(y[1]));
    return J && J[2] === 'scen' ? vers(q, 'ceci', {prix: J[0], chose: false, parjour: true}) : null;
  };
  // le moment, comme tu l'écris, et comme la page le lit
  const JOURS_ICI = {'aujourd hui': "aujourd'hui", 'ce week end': 'ce week-end', 'ce mois ci': 'ce mois-ci', 'ce mois': 'ce mois-ci'},
    QUAND_ICI =
      '(?:ce soir|ce midi|demain|aujourd hui|cette semaine|la semaine prochaine|ce week end|le week end prochain|ce mois ci|ce mois|le mois prochain|par jour|par semaine|par mois|(?:apres|avant|jusqu a|a) (?:la|ma) (?:prochaine )?paye|(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: prochain)?|(?:en |debut |fin |mi )?(?:' +
      NOMS_MOIS.join('|') +
      ')(?: \\d{4})?)',
    quandIci = (t) => {
      if (!t) return '';
      const k = NOMS_MOIS.findIndex((x) => new RegExp('(?:^| )' + x + '(?: |$)').test(t));
      if (k >= 0)
        return (/^(?:en|debut|fin|mi) /.test(t) ? '' : 'en ') + t.replace(NOMS_MOIS[k], B().MOISL[k]).replace(/^debut /, 'début ');
      return (
        JOURS_ICI[t] ||
        t
          .replace(/^jusqu a /, "jusqu'à ")
          .replace(/^apres /, 'après ')
          .replace(/^a (?=(?:la|ma) )/, 'à ')
      );
    },
    // un contrat que tu paies : le jour où tu peux partir ; tout le reste garde sa lecture
    finDe = (x) =>
      !/^(?:mois|semaine|annee|journee|week|jour|dettes?|remboursement|credit|contrat|alternance|apprentissage|master|formation|etudes)\b/.test(
        x
      ) && NEO.contrats.nommes(' ' + x + ' ').length
        ? 'quand je peux résilier mon ' + x + ' ?'
        : null;
  // « comment les avoir ? » : la première étape de la piste ; « c'est sûr ? » : ce que vaut ce chiffre
  const pisteDe = (q, x, comment) => {
    const k = chiffre(x).find((y) => y[2] && y[2].piste);
    return !k ? null : comment ? vers(q, 'piste', {piste: k[2].piste, angle: 'comment'}) : vers(q, 'ceci', {prix: +x, chose: false});
  };

  /* ---------- 4. les phrases ---------- */
  const quandDit = (t) => {
    // « février », « l'été », « ma prochaine paye » : la fin de la question, telle que la page la lit
    const k = NOMS_MOIS.indexOf(t);
    return k >= 0
      ? 'en ' + B().MOISL[k]
      : /paye|paie/.test(t)
        ? 'après ma paye'
        : /mois/.test(t)
          ? 'le mois prochain'
          : /ete/.test(t)
            ? 'cet été'
            : null;
  };
  const RECU = '(?:recue?|eue?|touchee?|percue?|versee?|viree?|payee?)',
    // « avant le voyage », « avant de partir en vacances » : un départ ou une chose prévue, pas une date
    MOMENT =
      '(?:(?:mon |le )?depart (?:en |pour |a |au |de )?|que je parte? (?:en |a |au )?|de partir (?:en |a |au )?)?(?:la |le |les |l |mon |ma |mes )?(?!\\d)(.{3,30})',
    avantQuoi = (sens, x) =>
      C.periodes(' ' + x + ' ', M(), true).P.length || /\b(?:debut|fin|milieu)\b/.test(x)
        ? null
        : 'ma paye arrive ' + sens + ' la ' + x + ' ?';
  const PAR = '(?:par|chaque|tous les|toutes les) (jour|semaine|mois|an)s?',
    DU = '(?:(?:le|la|les|l|mon|ma|mes|un|une|du|des|de|d) )*',
    // une charge connue de toi : un contrat, ou une chose qui se prélève
    // et quand plusieurs portent ce nom (deux assurances), la réponse les donne toutes
    charge = (x) => {
      const n = NEO.contrats ? NEO.contrats.nommes(' ' + x + ' ').length : 0;
      return n === 1
        ? "c'est quand le prochain prélèvement " + x + ' ?'
        : n > 1 && !/ et /.test(x)
          ? 'mes ' + x.replace(/s?$/, 's') + ' passent quand ?'
          : null;
    },
    // la lecture simple, gardée telle quelle quand elle dit bien ce qu'on attend
    tenir = (q, mode) => ((dem(q) || {}).m === mode ? lue(q, q) : null),
    dette = (x) => M().dettes.list.some((y) => y.reste > 0 && NEO.plat(x).includes(NEO.plat(y.nom).trim())),
    // « la semaine dernière », « en novembre » : rien d'autre que cette période, et elle est finie
    periodeFinie = (x) => {
      const r = C.periodes(' ' + x + ' ', M(), false);
      // « en février », dit en décembre : sans doute celui qui vient, pas celui d'il y a dix mois
      return (
        r.P.length === 1 &&
        !/[a-z]/.test(r.s) &&
        r.P[0].a < r.P[0].b &&
        r.P[0].b < M().today &&
        (/ \d{4} /.test(' ' + x + ' ') || B().diffDays(r.P[0].b, M().today) <= 62)
      );
    };
  R.unshift(
    // --- « je dépense 20 € de plus par semaine », « je vis avec 10 € par jour » : une supposition, dite sans « et si »
    [
      new RegExp(
        '^(?:si )?(?:je|j) (depense|vis avec|gagne|economise) ' + N + EU + '(?: (de plus|en plus|de moins|en moins))? ' + PAR + '$'
      ),
      (m) =>
        'et si je ' +
        (m[1] === 'depense' && !m[3] ? 'vis avec' : m[1].replace('depense', 'dépense').replace('economise', 'économise')) +
        ' ' +
        euros(m[2]) +
        (m[3] ? ' ' + m[3].replace('en ', 'de ') : '') +
        ' par ' +
        m[4] +
        ' ?'
    ],
    // --- « je prends un café à 2 € par jour » : ce que ça fait dans l'année
    [
      new RegExp('^(?:je|j|on) (?:me )?(?:prends?|achete|bois|boit|mange|paye|paie|fume) .{3,30} (?:a|pour) ' + N + EU + ' ' + PAR + '$'),
      (m) => euros(m[1]) + ' par ' + m[2] + ', ça fait combien par an ?'
    ],
    // --- « j'arrête le tabac et le resto »
    [/^(?:je|j) arrete (?:de |d )?(?!tout$|la$|ca$).{3,40}$/, (m, q) => ((dem('et si ' + q) || {}).m === 'si' ? 'et si ' + q : null)],
    // --- « et si je change rien ? » : la même chose que « si je continue comme ça »
    [
      /^(?:et )?si (?:(?:je|on|j) (?:ne |n )?(?:change|changeais|bouge|modifie|fais) rien(?: du tout| a rien)?|rien ne change|rien (?:ne )?changeait)$/,
      () => 'et si je continue comme ça ?'
    ],
    // --- « ça part quand mon assurance ? », « le forfait il passe quand ? »
    [
      new RegExp('^(?:ca|c|il|elle|ils) (?:part|passe|tombe|arrive|se preleve|est preleve)(?:nt|e|es)? quand ' + DU + '(.{3,24})$'),
      (m) => charge(m[1])
    ],
    [
      new RegExp('^' + DU + '(.{3,24}?) (?:ca |il |elle |ils )?(?:part|passe|tombe|arrive|se preleve|est preleve)(?:nt|e|es)? quand$'),
      (m) => charge(m[1])
    ],
    // --- « il faut que je paye le loyer j'aurai assez ? »
    [
      /^(?:il faut que je|je dois|faut que je) (?:paye|paie|payer|regle|regler) (.{3,30}?) (?:est ce que )?(?:et )?(?:je vais avoir|j (?:aurai|ai|aurais)|ca va|ca passe)(?: assez| de quoi| les moyens| passer)?$/,
      (m) => {
        const x = "j'ai assez pour payer " + m[1] + ' ?',
          r = dem(x);
        return r && r.m === 'payer' && ((r.du || {}).L || []).length ? x : null;
      }
    ],
    // --- « je peux me l'acheter ? » : le prix manque, la page dit jusqu'où tu peux aller
    [
      /^(?:est ce que )?(?:je|j) (?:peux|pourrais|pourrai|peut) (?:me |m )?(?:l |le |la |les )?(?:acheter|offrir|permettre|payer)(?: ca| cela)?$/,
      () => "je peux m'acheter un truc ?"
    ],
    // --- « et si ma paye baissait ? » : de combien ? « une mission à 80 € » : de l'argent en plus, une fois
    [
      /^si (?:ma|la|mon|le) (?:paye|paie|salaire) (?:baisse|baissait|diminue|diminuait|chute|chutait|augmente|augmentait|monte|montait|(?:est|etait) (?:plus|moins) (?:basse?|haute?|grande?|gros|grosse|petite?|elevee?))$/,
      (m, q) => tenir(q, 'si')
    ],
    [
      new RegExp(
        '^(?:est ce que )?(?:je|j) (?:(?:peux|pourrais|vais|dois) )?(?:faire|fais|prendre|prends|accepter|accepte|avoir) (?:une |un |la |le |des )?(?:petite? )?(?:mission|extra|service|remplacement|boulot|job|taf)s? (?:a|pour|de|qui paye|payee?) ' +
          N +
          EU +
          '$'
      ),
      (m, q) => tenir(q, 'si')
    ],
    // --- « combien j'ai payé en contrat … » : ce que le contrat t'a pris, pas sa date de fin
    [
      /^combien (?:est ce que )?j ai (?:deja )?(?:paye|depense|mis|donne|verse|laisse) (?:en |pour |a |sur |dans )?(?:le |mon |un |l )?(?:contrat|abonnement|forfait) (?:chez |de |d |a )?(.{3,20})$/,
      (m) => {
        const r = dem("combien j'ai dépensé chez " + m[1] + ' ?');
        return r && (r.ents || []).length ? "combien j'ai dépensé chez " + m[1] + ' ?' : null;
      }
    ],
    // --- « combien pour quelqu'un ? » : ce que tu as dépensé, sauf si tu lui dois de l'argent
    [
      /^(?:et )?combien (?:c est )?pour (.{3,20})$/,
      (m, q) => {
        const r = dem(q);
        return r && (r.m || 'depense') === 'depense' && (r.ents || []).length === 1 && !dette(m[1]) ? lue(q, q) : null;
      }
    ],
    // --- « montre-moi le graphique de novembre »
    [
      /^(?:(?:montre|donne|fais|affiche|dessine)(?: moi)? )?(?:le |un |la |les |mon |mes )?(?:graphiques?|graphes?|courbes?|diagrammes?|camemberts?) (?:de |d |du |des |en |pour |sur )(.{3,30})$/,
      (m, q) => {
        const r = dem('mes dépenses en ' + m[1]);
        return r &&
          (r.m || 'depense') === 'depense' &&
          ((r.ents || []).length || (r.per || []).length) &&
          !(r.ignores || []).length &&
          !(r.mots || []).length
          ? 'mes dépenses en ' + m[1]
          : null;
      }
    ],
    // --- « 5 € de pain hier et 20 € de courses » : plusieurs achats, chacun avec son prix et son poste
    [
      new RegExp(
        '^(?!.*\\b(?:si|combien|quand|quoi|quel(?:le)?s?|peux|peut|faut|veux|vais|va|aurai|gagne|recu|recois|touche|chaque|par|entre|ou|ouu|plus|moins|20\\d\\d|\\d+ (?:fois|jours?|mois|ans?|semaines?|heures?|litres?|km|kilometres?|personnes?))\\b).*\\b' +
          N +
          '\\b.*\\b' +
          N +
          '\\b'
      ),
      (m, q) => {
        const r = NEO.phrase && NEO.phrase.lire(q);
        return r &&
          r.genre === 'depense' &&
          r.bons.length > 1 &&
          r.bons.length === r.achats.length &&
          r.bons.every((z) => z.cat && z.cat !== 'À identifier')
          ? vers(q, 'noter', {dit: {g: 'depense', v: r.total}})
          : null;
      }
    ],
    // --- « 20 € de courses à tel endroit » : un achat et sa ville, pas une question sur la ville
    [
      new RegExp(
        '^(?!.*\\b(?:si|combien|quand|quoi|quel(?:le)?s?|peux|peut|faut|veux|vais|va|gagne|recu|recois|par|ou|ouu|plus|moins|(?:a|pour) ' +
          N +
          ' euros)\\b).*\\b' +
          N +
          ' euros\\b'
      ),
      (m, q) => {
        const r = NEO.phrase && NEO.phrase.lire(q),
          z = r && r.genre === 'depense' && r.achats.length === 1 ? r.bons[0] : null;
        return z &&
          z.montant >= 1 &&
          z.montant <= 150 &&
          z.cat &&
          z.cat !== 'À identifier' &&
          C.entites(C.norm(q), M(), false).E.some((x) => /^(?:ville|zone)$/.test(x.t))
          ? vers(q, 'noter', {dit: {g: 'depense', v: r.total}})
          : null;
      }
    ],
    // --- « t'as vu ma paye ? »
    [
      /^(?:t as|tu as|as tu|ta|tas|t a) (?:bien )?vu (?:que )?(?:j ai (?:recu|eu|touche) )?(?:ma|la|mon) (?:paye|paie|salaire)(?: (?:est |a ete )?(?:arrivee?|tombee?|la))?$/,
      () => 'ma paye est arrivée ?'
    ],
    // --- « repas à 1 euro » : la carte étudiante, si la piste existe
    [
      /^(?:(?:les?|des|un|mes) )?(?:repas|resto u|crous) (?:a |pour )(?:1|un) euros?(?: (?:au |du )?crous| etudiants?)*$/,
      (m, q) => tenir(q, 'piste')
    ],
    [/^qu est ce que l inflation$/, () => "c'est quoi l'inflation ?"],
    // --- « courses 80 € la semaine dernière » : déjà payé, à retrouver ou à dater
    [
      new RegExp(
        '^(?!.*\\b(?:je|on|tu|si|peux|combien|quand|achete|acheter|payer|prendre)\\b)(?:(.{3,25}?) (?:a |pour )?' +
          N +
          ' euros|' +
          N +
          ' euros (?:de |d |en |chez )(.{3,25}?)) ((?:la|le|les|en|au|cette|ce) .{3,30})$'
      ),
      (m, q) => {
        const x = m[1] || m[4],
          c = periodeFinie(m[5]) ? dem("combien j'ai dépensé en " + x + ' ?') : null;
        return c && (c.ents || []).length && !(c.ignores || []).length ? vers(q, 'noter', {dit: {g: 'depense', v: +(m[2] || m[3])}}) : null;
      }
    ],
    // --- « j'ai pris 20 € de courses et payé un café » : le deuxième n'a pas de prix, la dictée le dit
    [
      new RegExp(
        '^j ai (?:mis|paye|depense|claque|pris|laisse|sorti) ' +
          N +
          ' euros (?:de |d |en |chez |pour )?.{3,25} et (?:j ai )?(?:aussi )?(?:payer?|acheter?|pris|prendre) (?:un |une |des |du |le |la )?[a-z ]{3,25}$'
      ),
      (m, q) => vers(q, 'noter', {dit: {g: 'depense', v: +m[1]}})
    ],
    // --- « la paye de mars elle arrive avant les vacances ? » : si elle est déjà là, c'est oui ; sinon, l'ordre des deux dates
    [
      new RegExp(
        '^(?:est ce que )?(?:ma|la|mon|le) (?:prochaine? )?(?:paye|paie|salaire)(?: (?:du mois )?(?:de |d )?' +
          MOIS +
          ')?(?: (?:est ce qu )?(elle|il))? (?:arrive|arrivera|tombe|tombera|passe|passera|vient|viendra|sera la|est la|est versee?) (?:bien )?(avant ou apres|avant|apres) ' +
          MOMENT +
          '$'
      ),
      (m, q) => (m[1] || m[2] ? (m[1] && payeDe(q, m[1], null, 'recue')) || avantQuoi(m[3], m[4]) : null)
    ],
    [
      new RegExp('^(?:est ce que )?je (?:suis|serai|vais etre) (?:bien )?payee? (avant|apres) ' + MOMENT + '$'),
      (m) => avantQuoi(m[1], m[2])
    ],
    // --- « c'est quoi le mois le plus cher en 2027 ? » : le mois à venir où il sort le plus, pas un record du passé
    [
      /^(?:(?:c est|ce sera|ca sera|quel est|quel sera|dis moi|lequel est) )?(?:quoi |quel |dans quel |en quel )?(?:le |mon )?mois (?:(?:qui )?(?:va|vas|sera|serait|risque)(?: (?:d |de )?(?:me |m )?(?:etre|couter|coute))? |(?:ouu |que )?je vais (?:depenser|payer|sortir) )?(?:le |la )?plus(?: (?:chere?|charges?|couteux|depensier|lourd|d argent))?(?: a venir| pour moi| d argent)?(?: (?:en|de|pour|sur|dans|d ici)? ?(20\d\d|l an prochain|l annee prochaine|l annee qui vient|les prochains mois|les mois a venir|les mois qui viennent))?$/,
      (m, q, t) => {
        const futur = /\b(?:va|vas|sera|serait|risque|vais|a venir|prochaine?s?|qui viennent?)\b/.test(t),
          an = /^20/.test(m[1] || '') ? m[1] : /an prochain|annee/.test(m[1] || '') ? String(+M().cur.slice(0, 4) + 1) : null;
        return (an ? an > M().cur.slice(0, 4) || (futur && an === M().cur.slice(0, 4)) : futur) ? vers(q, 'moischer', {an}) : null;
      }
    ],
    // --- « combien je dépense le week-end par mois ? »
    [
      /^(?=.*\bcombien\b)(?=.*\bweek ?ends?\b)(?=.*\b(?:par|chaque|tous les) mois\b)(?!.*\ben moyenne le week)(?:(?:en|moyenne|par|chaque|tous|les?|mes|mois|combien|est|ce|que|je|on|me|depenses?|coute|coutent|claque|pendant|week|ends?|weekends?|d|argent) ?)+$/,
      () => 'combien je dépense par mois en moyenne le week-end ?'
    ],
    // --- « c'est quoi mon budget tenable ? »
    [
      /^(?:(?:c est quoi|quel est|c est combien|dis moi|donne moi) )?(?:mon |le |un )?budget (?:vraiment )?(?:tenable|realiste|raisonnable|faisable)(?: pour moi)?(?: par (?:jour|mois))?$/,
      (m, q, t) =>
        /par jour/.test(t) ? 'combien je peux dépenser par jour ?' : 'combien je peux dépenser par mois sans passer sous zéro ?'
    ],
    // --- « je veux 500 € en juin je mets combien par semaine ? »
    [
      new RegExp(
        '^(?:je (?:veux|voudrais|aimerais|vise)|il me faut) (?:avoir |mettre )?' +
          N +
          EU +
          ' (?:de cote )?(?:(?:pour|en|d ici|avant|fin) )+(.{3,20}?) (?:je (?:mets|dois mettre|garde|economise)|il faut(?: que je)? (?:mettre|mette)|ca fait|c est) combien (?:de cote )?par (jour|semaine|mois)$'
      ),
      (m) => 'je mets combien de côté par ' + m[3] + ' pour avoir ' + euros(m[1]) + ' en ' + m[2] + ' ?'
    ],
    // --- ta paye
    [
      new RegExp('^(?:j ai|on m a|il m a|ils m ont|mon (?:patron|employeur) m a) (?:(?:bien|deja|enfin) )*' + RECU + ' ' + PAYE + LA + '$'),
      (m, q) => payeDe(q, m[1], m[2], 'recue')
    ],
    [
      new RegExp(
        '^' +
          PAYE +
          ' (?:elle |il |)(?:est|a ete)(?: elle| t elle)? (?:(?:deja|bien|enfin) )*(?:arrivee?r?s?|tombee?r?|la|passee?r?|sur mon compte|' +
          RECU.slice(3) +
          LA +
          '$'
      ),
      (m, q) => payeDe(q, m[1], m[2], 'recue')
    ],
    [
      new RegExp('^combien (?:est ce que )?(?:j ai|on m a) ' + RECU + ' (?:pour|a|de|sur|en|avec) ' + PAYE + '$'),
      (m, q) => payeDe(q, m[1], m[2], 'combien')
    ],
    [
      new RegExp(
        '^(?:combien (?:etait|est|fait|faisait|a fait) |c (?:est|etait) combien |quand (?:est (?:arrivee?|tombee?)|j ai (?:eu|recu)) )?' +
          PAYE +
          '(?: (?:c est|c etait|elle est de|elle etait de|elle fait|elle faisait|faisait|etait de) combien| (?:elle )?est (?:arrivee?|tombee?) quand)?$'
      ),
      (m, q) => payeDe(q, m[1], m[2], 'combien')
    ],
    // --- ce qui va partir
    [
      /^(?:qu est ce qui|qu est ce qu on|qui est ce qui|c est quoi qui|c est quoi ce qui|quoi) (?:va|vas|vont|doit|doivent) (?:encore )?(?:etre|se faire|me) (?:prelever|preleves?|prelevee?s?|debiter|retirer) (?!.*\b(?:combien|pourquoi)\b)(.{4,34})$/,
      (m) => "qu'est-ce qui va être prélevé " + m[1] + ' ?'
    ],
    [
      /^(?:(?:j ai|il y a|y a|il me reste|me reste) )(?:encore |toujours )?(?:des |d autres |quelques |quelque |un |une )?(?:trucs?|choses?|factures?|paiements?|prelevements?|depenses?)? ?(?:encore )?(?:a (?:payer|regler)|qui (?:doivent|doit|vont|va) (?:encore )?(?:etre preleve\w*|tomber|passer|partir|sortir))(?: (avant|d ici|jusqu a|ce|cette) (.{3,28}))?$/,
      (m) => {
        const f = (m[1] || '') + ' ' + (m[2] || '');
        return /fin du mois|fin de mois|ce mois/.test(f)
          ? "qu'est-ce que je dois payer d'ici la fin du mois ?"
          : /cette semaine/.test(f)
            ? "qu'est-ce que je dois payer cette semaine ?"
            : /paye|paie/.test(f) || !m[1]
              ? "qu'est-ce que je dois payer avant ma paye ?"
              : "qu'est-ce que je dois payer " + m[1].replace('d ici', "d'ici") + ' ' + m[2] + ' ?';
      }
    ],
    // --- « c'est quoi ce chiffre ? »
    [
      new RegExp(
        '^(?:c est quoi|c quoi|detaille(?: moi)?|explique(?: moi)?|a quoi correspondent) (?:les |ces |le |mes )?' +
          N +
          EU +
          ' (?:que je dois (?:encore )?(?:payer|sortir|regler)|a payer|(?:de |deja )?promis|qui (?:doivent|vont|doit|va) (?:encore )?(?:partir|tomber|passer|sortir|etre preleves?))(?: .{3,30})?$'
      ),
      (m, q) => (chiffre(m[1]).some((x) => x[2] === 'promis') ? "qu'est-ce que je dois payer avant ma paye ?" : dire(q, m[1]))
    ],
    [
      new RegExp(
        '^(?:c est quoi|c quoi|a quoi (?:ca )?correspond(?:ent)?|d ou(?:u)? (?:vient|viennent|sort|sortent|tu sors)|ca veut dire quoi|que veut dire) (?:le |les |ces |ce |cet |ton |tes |mes |mon |des |cette )?(?:chiffre |montant |total |somme |solde )?(?:de |d |a )?' +
          N +
          EU +
          '(?: (?:par jour|par mois|par an|la|sur la page|en (?:' +
          NOMS_MOIS.join('|') +
          ')(?: \\d{4})?|en \\d{4}|que tu (?:affiches|dis|montres|mets)))*$'
      ),
      // une date, un âge, un numéro n'est pas une somme : la page doit montrer ce chiffre
      (m, q, t) => (/ par jour/.test(t) && parJour(q, m[1])) || (/ (?:euros|balles)/.test(t) || chiffre(m[1]).length ? dire(q, m[1]) : null)
    ],
    [
      new RegExp(
        '^(?:explique(?: moi)? |dis moi |montre(?: moi)? )?(?:comment (?:est ce que )?(?:tu (?:as )?(?:calcules?|calculer|trouves?|trouver|arrives? a|obtiens|fais)|on (?:arrive a|trouve|calcule))|pourquoi) (?:le |les |ces |ce |cet |mes |mon |a |seulement |que )*' +
          N +
          EU +
          '(?: (?:par jour|par mois|la|seulement))*$'
      ),
      // « par jour » : la somme conseillée si c'est elle que tu cites, sinon le chiffre du haut
      (m, q, t) => (/ par jour/.test(t) ? parJour(q, m[1]) : chiffre(m[1]).length ? dire(q, m[1], true) : null)
    ],
    [
      new RegExp(
        '^pourquoi (?:est ce que )?(?:tu (?:dis|penses|affiches|annonces|prevois|mets|crois|m annonces) )?(?:que )?(?:je|j|mon compte|mon solde|ca|on|il) (?:serai|serais|serait|sera|suis|est|vais etre|va etre|passe|descends?|tombe|aurai|aura|vais avoir|ai) (?:a |de |jusqu a |plus que |que )*' +
          N +
          EU +
          '(?: (?:en|fin|debut) (?:(?:' +
          NOMS_MOIS.join('|') +
          ') )?(?:\\d{4})?)?$'
      ),
      (m, q) => (chiffre(m[1]).length ? dire(q, m[1], true) : null)
    ],
    // --- « les N € de plus, c'est sûr ? » : la piste qui les donnerait
    [
      new RegExp(
        '^(?:(?:les|ces|mes) )?' +
          N +
          ' euros (?:de plus|en plus|supplementaires?)(?: (?:par mois|chaque mois|sur ma paye|sur mon salaire))*(?: (?:c est|ils sont|ca vient|je les|quand|comment|tu es|t es).{0,40})?$'
      ),
      (m, q, t) => pisteDe(q, m[1], /\bcomment\b/.test(t))
    ],
    [
      new RegExp(
        '^(?:c est sur (?:pour )?|(?:comment|quand) (?:est ce que )?(?:je |j )?(?:fais |faire |peux |pourrais |vais |)(?:pour )?(?:avoir|toucher|obtenir|recuperer|gagner|recevoir|aurai|aurais|toucherai|recevrai|aller chercher) )(?:les|ces|mes) ' +
          N +
          ' euros(?: (?:de plus|en plus|supplementaires?|par mois|chaque mois))*$'
      ),
      (m, q, t) => pisteDe(q, m[1], !/^c est sur/.test(t))
    ],
    // --- gagner plus : par où commencer
    [
      /^(?:c est quoi|quel(?:le)? est|qu est ce qui est|ce qui est|quoi de|c est quel(?:le)?) (?:la |le |l )?(?:piste |truc |chose |demarche |moyen |idee |action )?(?:la |le |de )?plus (rapide|vite|facile|simple|rentable|interessante?|gros|grosse)(?: a faire)?(?: (?:pour|a|dans|de) .{0,44}(?:argent|sous|thunes?|gagner|pistes?|tune|ble|fric|revenus?|euros)\b.{0,24})(?: (?:la|maintenant|en ce moment))*$/,
      (m, q) => vers(q, 'gagner', {grp: null, tri: /rent|inter|gros/.test(m[1]) ? 'gros' : 'vite'})
    ],
    [
      /^(?:quelle (?:est la )?piste|la piste|c est quoi la piste|quelle est ma piste) (?:est )?(?:la )?plus (rapide|facile|simple|rentable|interessante|grosse)(?: a faire)?$/,
      (m, q) => vers(q, 'gagner', {grp: null, tri: /rent|inter|gros/.test(m[1]) ? 'gros' : 'vite'})
    ],
    [
      /^(?:qu est ce qui|quoi|c est quoi qui|ce qui|quelle piste) (?:me |peut me |va me |pourrait me )?(?:rapporte(?:rait|r)?|fait gagner|faire gagner|gagne) le plus(?: (?:d argent|de sous|d euros))?( vite| rapidement| facilement)?(?: (?:en ce moment|maintenant|la))*$/,
      (m, q) => vers(q, 'gagner', {grp: null, tri: m[1] ? 'vite' : 'gros'})
    ],
    [
      /^(?:comment |je (?:veux|voudrais) |j ai besoin de |il faut que je |aide moi a )?(?:(?:je |on )?(?:peux |peut |fais (?:pour )?|faire (?:pour )?)?)?(?:gagner|gagne|faire|toucher|avoir) (?:de l argent|des sous|de la thune|des thunes|du fric)(?: en plus)? (?:vite|rapidement|facilement|tout de suite|maintenant|rapide)(?: (?:et )?(?:facilement|vite|sans effort|legalement))?$/,
      (m, q) => vers(q, 'gagner', {grp: null, tri: 'vite'})
    ],
    // --- ce qu'il y a à faire : en retard, aujourd'hui, cette semaine
    [
      /^(?:(?:je suis|on est|suis je) en retard (?:sur|dans|pour|de) quoi|(?:sur )?quoi (?:je suis|j ai|est) en retard|(?:qu est ce qu?e? ?(?:j ai|qui est|je suis|il y a)|c est quoi|ce qui est|qu est ce qui est) (?:que j ai )?en retard|(?:quelles?|quels?) (?:demarches?|choses?|trucs?|taches?|actions?) (?:sont|est|j ai|(?:il )?y a) en retard|(?:j ai|il y a|y a) (?:des (?:trucs?|choses?|demarches?|taches?)|quelque chose|un truc) en retard|(?:mes|les) (?:retards?|(?:demarches?|choses?|trucs?|taches?) en retard)|j ai (?:oublie (?:de faire )?(?:quoi|quelque chose|un truc)(?: a faire)?|rate (?:de faire (?:quoi|quelque chose|un truc)|quoi a faire)))(?: (?:dans|sur|de|pour) (?:ma liste|mes demarches|tout ca))?$/,
      (m, q) => vers(q, 'demarches', {quand: 'retard'})
    ],
    [
      /^(?:(?:c est quoi|quell?e?s? (?:sont|est)|donne(?: moi)?|montre(?: moi)?|voir|rappelle(?: moi)?) )?(?:les |mes |ma |la |l )?(?:choses?|trucs?|demarches?|taches?|priorites?|urgences?|essentiel)(?: (?:importante?s?|urgente?s?|a faire|que je dois faire|a regler|prioritaires?|a pas (?:rater|oublier|louper)))* (?:de |pour |du |d )?(cette semaine|la semaine|aujourd hui|jour|ce soir)$/,
      (m, q) => vers(q, 'demarches', {quand: /semaine/.test(m[1]) ? 'semaine' : 'jour'})
    ],
    [
      /^(?:qu est ce (?:que|qu) (?:je dois|j ai|il faut que je|je peux|on doit) (?:a )?(?:faire|fasse|regler)(?: d important| d urgent)?|je (?:dois|devrais) (?:faire|regler) quoi|j ai quoi (?:a faire|d important)|(?:quoi|qu est ce qui est|qu est ce qu il y a|c est quoi) (?:d |l )?(?:importante?s?|urgente?s?|a faire|essentiel|a pas (?:rater|oublier|louper))|qu est ce qui m attend|il faut que je fasse quoi|quoi faire)(?: (?:pour|de|dans))? (cette semaine|la semaine|aujourd hui|ce soir)$/,
      (m, q) => vers(q, 'demarches', {quand: /semaine/.test(m[1]) ? 'semaine' : 'jour'})
    ],
    // --- « qui je dois appeler en premier ? »
    [
      /^(?:(?:a )?qui (?:est ce que )?(?:je dois|il faut que je|faut que je|je|dois je)(?: faut)?|(?:c est quoi|quels sont|donne moi|montre moi)? ?(?:mes|les) (?:appels?|coups? de (?:fil|telephone)) ?(?:que je dois|a)?|je dois) ?(?:appeler?|appelle|telephoner?|passer|faire)?(?: (?:qui|a qui))?(?: (?:en premier|d abord|en priorite|cette semaine|maintenant|pour (?:commencer|gagner de l argent)))*$/,
      (m, q, t) => (/\b(?:appel\w*|telephon\w*|coups? de fil)\b/.test(t) ? vers(q, 'demarches', {quand: 'appels'}) : null)
    ],
    // --- la banque et la page
    [
      /^(?:(?:c est quoi|quelle est|c est quelle|explique(?: moi)?|d ouu? vient|pourquoi (?:il y a |y a )?) )(?:la |une |l |cette |cet |un )?(?:difference|ecart)(?: qu il y a)? entre .{4,60}$/,
      (m, q, t) =>
        /\b(?:banque|appli)\b/.test(t) && /\b(?:solde|vrai|reel|toi|page|ici|agent)\b/.test(t)
          ? "pourquoi mon solde n'est pas le même que celui de ma banque ?"
          : null
    ],
    [
      /^(?:(?:le|la|ton|ma|mes|les) )?(?:derniere?s? )(?:mails?|messages?|nouvelles?|infos?|releves?|alertes?|chiffres?|soldes?) (?:de |du )?(?:la |ma |ta )?banque (?:(?:il|elle|ils|c|ca) )?(?:datent?|est|etait|remontent?|c est)(?: il| elle)? ?(?:de |du |a )?(?:quand|combien de temps|quel jour)$/,
      () => 'de quand datent tes chiffres ?'
    ],
    [
      /^(?:quand (?:est ce que )?|c est quand que |a quand remonte )?(?:la |ma )?banque (?:elle )?(?:t|m) (?:a|as) (?:ecrit|parle|envoye|donne)(?: (?:un |des |ses? |mon |le )?(?:mails?|nouvelles?|infos?|chiffres?|solde|messages?))?(?: (?:quand|pour la derniere fois|la derniere fois))*$/,
      (m, q, t) => (/quand|derniere fois/.test(t) ? 'de quand datent tes chiffres ?' : null)
    ],
    [
      new RegExp(
        '^(?:(?:c est|c etait|a) quand |quand (?:est ce que |c est )?)?(?:que )?(?:la )?derniere fois (?:que |ou |ouu )?(?:j ai ete|j etais|je suis (?:passer?|aller?|tomber?|descendu)|mon compte (?:etait|a ete|est (?:passer?|tomber?)))(?: a| en| dans)? ?' +
          ROUGE.replace('(?:a ', '(?:(?:a )?').replace('|en ', '|(?:en )?') +
          '(?: (?:c est|c etait|remonte a) quand)?$'
      ),
      () => "quand est-ce que j'ai été à découvert pour la dernière fois ?"
    ],
    // --- une hausse de ta box : tes fiches n'en parlent pas, et celle de la box rendue répondrait à côté
    [
      /^(?:(?:la|ma|le|mon|l) )?(?:abonnement |forfait |prix de (?:la |ma |l )?)?(?:box|livebox|internet|wifi|fibre)(?: internet)? (?:(?:elle|il|ca|c) )?(?:(?:va|vas|vont|risque de) )?(?:augment\w*|(?:etre |devenir |couter )?plus cher\w*|monter?|coute(?:r)?(?: combien| plus))(?: .{2,20})?$/,
      () => false
    ],
    // --- ce que tu dépenses
    [
      /^(?=.*\bmoyenne\b)(?:en moyenne )?(?:je|j ai) (?:depenses?|depenser|claque|sors) (?:en moyenne )?combien (?:d argent |de sous )?par (jour|semaine|mois)(?: en moyenne)?$/,
      (m) => 'combien je dépense par ' + m[1] + ' en moyenne ?'
    ],
    [
      /^(combien (?:est ce que )?(?:je peux|j ai le droit de|je pourrais|on peut) (?:encore )?(?:depenser|claquer|mettre|sortir|prendre)(?: .{2,32}?)?) sans (?:(?:me|m) (?:mettre|retrouver|foutre|faire) .+|(?:etre|passer|finir|tomber|aller|risquer|avoir) .+|(?:galerer?|risques?|risquer|danger|problemes?|soucis?|stresser|stress|deconner|craindre|peur|abuser))$/,
      (m) =>
        m[1].replace('est ce que ', '').replace('j ai', "j'ai").replace('week end', 'week-end').replace('aujourd hui', "aujourd'hui") + ' ?'
    ],
    [
      /^(?:combien (?:(?:a|m a|ca m a|ca a) )?(?:coute(?:r|e)? |paye(?:r)? )?(?:pour )?)?(?:la |les |ma |mes |une )?(?:reparations?|repar(?:er|e)|revision|vidange|garage|mecano|garagiste)(?: (?:de |pour |du )?(?:la |ma |mon |l )?(?:voiture|auto|caisse|bagnole|vehicule))?(?: (?:c est|c etait|ca fait|ca a fait|ca a coute|m a coute|a coute|ca m a coute|ca coute|coutait|j ai paye|m avait coute) (?:combien|quoi))?$/,
      (m, q, t) => (/combien|quoi/.test(t) && !/^combien coute(?:r|e)? une? /.test(t) ? "combien j'ai payé au garage ?" : null)
    ],
    // --- acheter, déménager, gagner plus tard
    [
      new RegExp(
        '^(?:et )?si (?:je |j )(?:m )?(?:achete|acheter|achetes|achetais|prends?|prenais|commande|offre) (.{3,40}?) (?:a |pour |de )?' +
          N +
          EU +
          ' ((?:en|a|au|pour|dans|cet|cette|l|le) (?:' +
          NOMS_MOIS.join('|') +
          '|ete|noel|rentree|annee prochaine|an prochain|mois prochain|\\d{4})(?: \\d{4})?)(?: (?:ca|c est|je|il|on|tu).{2,30})?$'
      ),
      // un loyer revient chaque mois, et dans deux ans c'est une hypothèse, pas un achat : « et si … ? » s'en charge
      (m) =>
        /\b(?:appart\w*|studio|maison|logement|loyer|credit|pret|location|abonnement|forfait)\b/.test(m[1]) ||
        +(m[3].match(/\d{4}/) || [0])[0] > +M().today.slice(0, 4) + 1
          ? null
          : 'je peux acheter ' +
            m[1] +
            ' à ' +
            euros(m[2]) +
            ' ' +
            m[3].replace(/^l /, "l'").replace('ete', 'été').replace('noel', 'noël') +
            ' ?'
    ],
    [
      new RegExp(
        '^(?:(?:je|j) (?:le |la |l )?(?:prends?|achete|acheter|veux|voudrais|commande|peux (?:prendre|acheter)|devrais (?:prendre|acheter)|dois (?:prendre|acheter)|fais) |c est mieux (?:de prendre |d acheter )?|vaut mieux (?:prendre |acheter )?|il vaut mieux (?:prendre |acheter )?)?(.{3,40}?) (?:a |pour |de )?' +
          N +
          EU +
          ' (?:maintenant|tout de suite|aujourd hui|la|ce mois ci|de suite) (?:ouu?|plutot que) (?:(?:j attends?|attendre|plutot|alors|bien|je fais|patienter|plus tard|j attend) )*(?:(?:en|a|le|la|fin|debut|ma|mon|jusqu a|jusqu en|apres|cet|l|pour) )*((?:' +
          NOMS_MOIS.join('|') +
          ')|(?:prochaine )?(?:paye|paie)|mois prochain|ete)(?: .{2,20})?$'
      ),
      (m, q) => {
        const t = quandDit(m[3]);
        return t ? vers(q, 'achatquand', {quoi: NEO.etat.outils.telQuel(q, m[1].trim()), prix: +m[2], quand: t}) : null;
      }
    ],
    [
      new RegExp(
        '^(?:avec|pour) (?:un |mon )?loyer (?:a |de )' +
          N +
          EU +
          '(?: par mois)? (?:est ce que )?(?:je (?:tiens|vais tenir|m en sors|peux|suis bien)|ca (?:passe|va|tient)|c est (?:bon|possible|jouable|chaud|mort))$'
      ),
      (m) => 'quand je peux déménager avec ' + euros(m[1]) + ' de loyer ?'
    ],
    [
      new RegExp(
        '^(?:et )?si (?:je |j )(?:prends?|loue|louer|trouve|avais?|ai) (?:un |une |mon |ma |l )?(?:petit )?(?:appart|appartement|studio|logement|maison|coloc|colocation|loyer|chambre|t1|t2|f1|f2)(?: (?:a|de|pour|d))? ' +
          N +
          EU +
          '(?: (?:par mois|de loyer|de loyer par mois|le mois))?(?: (?:est ce que )?(?:je (?:tiens|vais tenir|m en sors|peux|suis bien)|ca (?:passe|va|fait quoi|donne quoi|tient|change quoi)|c est (?:bon|possible|jouable|chaud|mort)|tu en penses quoi))?$'
      ),
      // « je tiens ? » : à partir de quand ce loyer passe ; « ça change quoi ? » : ce qu'il te coûte au bout du chemin
      (m, q, t) =>
        / (?:avais?|ai) .*(?:euros|\d)(?: (?:par mois|de loyer|de loyer par mois|le mois))?$/.test(t)
          ? null // « et si j'avais un loyer de … ? », sans plus : « et si … ? » montre toute la suite
          : / (?:quoi)$/.test(t)
            ? 'et si je déménage avec ' + euros(m[1]) + ' de loyer ?'
            : 'quand je peux déménager avec ' + euros(m[1]) + ' de loyer ?'
    ],
    [
      /^(?:avec|en gagnant|en touchant|(?:et )?si (?:je|j) (?:gagne|gagnais|touche|touchais|ai|avais)|(?:et )?si (?:mon |j ai un )?(?:salaire|paye)(?: (?:est|etait|passe))?) (?:un |une |mon |a |de )*(?:(?:premier |futur )?(?:salaire|paye|cdi|boulot|job) )?(?:de |a )?(\d{4})(?: euros)?(?: (?:nets?|par mois|mensuels?|le mois))* (?:apres (?:mon |le |l )?(?:master|contrat|ecole|alternance|etudes) )?(?:j aurais? combien|combien (?:est ce que )?j aurais?|je serais? a combien|ca (?:donne|fait|me fait|ferait) (?:quoi|combien)|il me reste(?:ra|rait)? combien)(?: (?:en|fin|a la fin de|d ici|jusqu en) (\d{4}))?$/,
      (m) => (+m[1] >= 1200 && (!m[2] || +m[2] > +M().today.slice(0, 4)) ? 'et si mon premier salaire est de ' + m[1] + ' € net ?' : null)
    ],
    [
      /^(?:a la fin (?:de |du )?(?:mon |l )?(?:contrat|alternance|apprentissage)|apres (?:mon |le |l )?(?:contrat|alternance|apprentissage|master|diplome|etudes)|(?:une fois|quand je serai) (?:diplome|embauche)e?) (?:je (?:gagne|gagnerai|toucherai|toucherais|gagnerais|vais (?:gagner|toucher)|touche|serai paye)|j aurai(?: un salaire de)?|mon salaire (?:sera|est|ce sera)|ma paye (?:sera|ce sera)) (?:a |de )?combien(?: par mois)?$/,
      // après ce contrat vient le master ; après les études, l'embauche
      (m, q, t) =>
        vers(q, 'contrat', {
          suite: /^(?:a la fin|apres (?:mon |le |l )?(?:contrat|alternance|apprentissage))/.test(t) ? 'master' : 'embauche'
        })
    ],
    [
      /^(?:je (?:gagnerai|toucherai|vais (?:gagner|toucher)|serai paye)|j aurai(?: un salaire de)?|mon salaire (?:sera|ce sera)|ma paye (?:sera|ce sera)) (?:a |de )?combien(?: par mois)? (?:a la fin (?:de |du )?|apres |une fois |quand je serai |quand j aurai fini )(?:mon |le |l |la |mes )?(contrat|alternance|apprentissage|master|diplomee?|etudes|embauchee?)$/,
      (m, q) => vers(q, 'contrat', {suite: /^(?:contrat|alternance|apprentissage)$/.test(m[1]) ? 'master' : 'embauche'})
    ],
    [
      /^(?:c est )?(?:combien|quoi|quel est|c est quoi) (?:(?:est )?(?:le |la |au )?(?:smic|salaire|paye|minimum|salaire minimum|paye minimum) )?(?:(?:pour|d|de|chez) )?(?:(?:doit )?(?:gagner?|toucher?) )?(?:un |une |l |les )?(?:apprentie?s?|alternante?s?)(?: (?:doit |peut )?(?:gagner?|toucher?|gagnent|touchent))?(?: (?:de|en|a|la) .{2,24})?$/,
      () => 'combien doit toucher un apprenti ?'
    ],
    // « ma <modèle de ta voiture> me coûte combien ? » : c'est ta voiture (le modèle est lu dans ta fiche privée)
    [
      /^.*$/,
      (m, q, t) => {
        const w = C.norm(B().PERSO.modele || '').trim();
        if (w.length < 3 || !new RegExp('\\b(?:la|ma|une|cette) ' + w + '\\b').test(t)) return null;
        return t.replace(new RegExp('\\b(?:la|ma|une|cette) ' + w + '\\b(?: \\d)?'), 'ma voiture');
      }
    ],
    [
      new RegExp(
        '^(?:il )?(?:(?:faut|faudrait|va falloir)(?: que)?|je (?:dois|devrais|veux|voudrais|vais|compte|pense)|j aimerais|j ai envie de)(?: (?:je|absolument|vraiment|bientot|me|m))* ?(?:change|changer|achete|acheter|remplace|remplacer|repare|reparer|fasse|faire|refaire|prenne|prendre|paye|payer|offre|offrir) (?:mes |mon |ma |les |le |la |l |un |une |des )?(.{3,34}?) (?:a |pour |c est |ca coute |ca fait |il y en a pour |y en a pour )?' +
          N +
          EU +
          ' (?:c est |ca |je peux |ce sera |ca sera |ce serait )?(?:jouable|possible|faisable|bon|passe|passera|le faire|la faire|les faire)? ?(?:(?:a partir de|pour) )?quand$'
      ),
      (m, q) => 'quand je peux acheter ' + NEO.etat.outils.telQuel(q, m[1].trim()).replace(/^\d+ /, 'des ') + ' à ' + euros(m[2]) + ' ?'
    ],
    // --- un voyage : ce qu'il te faut sur place ; un départ dont personne ne connaît le prix reste pour Claude
    [
      /^(?:il (?:me |m en )?faut|il me faudra(?:it)?|faut|je dois (?:avoir|prevoir|garder|prendre)|il faut que j aie?s?|je prends) (?:combien|quoi comme (?:argent|budget))(?: d argent| de sous| en poche)? (?:pour|a|sur|pendant) ((?:la |le |ma |mon |l |les |mes )?(?:croisiere|voyage|vacances|depart|sejour))$/,
      (m) => 'combien je dois prévoir pour ' + m[1] + ' ?'
    ],
    [
      /^(?=.*\b(?:combien (?:il )?(?:me )?(?:faut|faudrait|faudra)|(?:il )?(?:me )?(?:faut|faudrait|faudra) combien)\b)(?:est ce que )?(?:je (?:peux|pourrais|voudrais|veux|vais)|on (?:peut|pourrait)|si je|j aimerais) (?:partir|aller|voyager|m envoler|rentrer|visiter)\b.{2,60}$/,
      (m, q, t) => (/\d/.test(t.replace(/\b20\d\d\b/g, '')) ? null : false)
    ],
    // « je change de téléphone, ça coûte combien ? » : personne n'a encore de prix, et ce n'est pas la hausse d'un contrat
    [
      /^(?:et )?(?:si )?(?:je|j|on) (?:change|changeais|prends?|prenais|achete|achetais|remplace|remplacais) (?:de |mon |ma |un (?:nouveau|autre) |une (?:nouvelle|autre) )(?!banque|forfait|operateur|assur)(\w{3,}) (?:ca |c est |combien ca )(?:me )?(?:(?:va|vas) (?:me )?)?(?:coute(?:r|rait)?|revient|fait|ferait)?(?: combien)?$/,
      () => false
    ],
    // --- « c'est normal que je sois à N € avant la paye ? » : ce chiffre est à l'écran, pas un achat
    [
      new RegExp(
        '^(?:c est (?:normal|grave|bon|bien|vrai)|pourquoi|comment ca se fait) (?:que |qu |d |de )?(?:(?:je|j) (?:sois|suis|serai|ai|aie|aurai|vais (?:etre|avoir)|finisse|finis)|etre|avoir|il (?:me )?(?:reste|restera)|mon (?:compte|solde) (?:est|soit|sera)) (?:a |plus que |que |de |seulement )*' +
          N +
          EU +
          ' (?:avant|a|la veille de|jusqu a|d ici|juste avant|a la veille de) (?:la |ma |mon |le )?(?:prochaine )?(?:paye|paie|salaire|fin du mois|fin de mois)$'
      ),
      (m, q) => (chiffre(m[1]).length ? dire(q, m[1], true) : null)
    ],
    // --- comment ne pas finir sous zéro ; ce que le découvert t'a coûté
    [
      /^(?:(?:comment (?:est ce que )?(?:(?:je|on) (?:peux |peut |dois |pourrais )?(?:fais|fait|faire|fasse)|faire|m y prendre|je m y prends)(?: pour)?|(?:je|on) (?:fais|fait) (?:comment|quoi) pour|aide moi a|comment|quoi faire pour) )(?:(?:ne )?(?:pas|plus|jamais)|eviter(?: de| d)?)(?: (?:etre|finir|tomber|passer|me retrouver|retomber|aller|re ?tomber))? ?(?:a |en |dans le |le |au |les |mes )?(?:decouverts?|negatif|rouge|sous zero|a sec)(?: .{2,30})?$/,
      () => 'comment éviter le découvert ?'
    ],
    [
      /^(?:(?:le|mon|mes|les) (?:decouverts?|passages? (?:a decouvert|en negatif))|etre a decouvert) (?:(?:ca|il|ils) )?(?:(?:me|m) )?(?:(?:a|ont) )?(?:coute(?:nt)?|revient) combien(?: .{2,24})?$|^combien (?:(?:me|m) )?(?:(?:a|ont) )?(?:coute(?:nt)?|rapporte a la banque) (?:le|mon|mes|les) (?:decouverts?|passages? (?:a decouvert|en negatif))(?: .{2,24})?$/,
      () => "combien j'ai payé de frais bancaires sur les 12 derniers mois ?"
    ],
    // --- « le plus cher par mois » : sur un an, un achat exceptionnel ne prend pas toute la place
    [
      /^(?:(?:qu est ce qui|qui est ce qui|c est quoi qui|c est quoi ce qui|quoi) (?:me )?(?:coute|prend|mange|bouffe) le plus(?: cher| d argent| de sous)?|(?:sur|dans) quoi (?:est ce que )?je (?:depense|mets|claque) le plus(?: d argent)?) (?:par mois|chaque mois|tous les mois|en moyenne|d habitude|en general|par mois en moyenne)$/,
      () => 'mes plus gros postes sur les 12 derniers mois ?'
    ],
    // --- « telle enseigne m'a prélevé 2 fois » : les paiements de ce mois-ci, un par un
    [
      /^(?:pourquoi )?(.{3,24}?) (?:me |m )(?:a |ont )?(?:encore )?(?:preleve|debite|pris|retire|fait payer)(?: de l argent| des sous)? (?:\d|deux|trois|plusieurs) fois(?: (?:ce mois ci|ce mois|pourquoi|la|c est normal))*$/,
      (m) => "combien de fois j'ai payé " + m[1] + ' ce mois-ci ?'
    ],
    // --- « janvier dernier j'étais à combien » : un solde, pas une dépense
    [
      new RegExp(
        '^(?:en |fin |debut |au mois de )?(' +
          NOMS_MOIS.join('|') +
          ')(?: (dernier|\\d{4}))? (?:j etais|j avais|mon (?:compte|solde) etait|il y avait|il me restait|j etais rendu) (?:a |de )?combien(?: sur (?:mon |le )compte)?$'
      ),
      (m) => {
        const k = NOMS_MOIS.indexOf(m[1]),
          j = M().today,
          an = /\d/.test(m[2] || '') ? m[2] : j.slice(0, 4) - (String(k + 1).padStart(2, '0') >= j.slice(5, 7) ? 1 : 0);
        return "combien j'avais en " + B().MOISL[k] + ' ' + an + ' ?';
      }
    ],
    // --- « c'est quand que je paye l'assurance » : la date d'un contrat, pas un paiement à faire aujourd'hui
    [
      /^(?:c est )?quand (?:est ce )?(?:que |qu )?(?:je|on) (?:paye|paie|dois payer|regle|vais payer|(?:me |m )?(?:preleve|debite)) (?:le |la |l |mon |ma |mes |les )?(?!combien|quoi)([a-z ]{3,28})$/,
      (m, q) => {
        const V = NEO.contrats.nommes(' ' + m[1].trim() + ' ');
        if (!V.length) return null;
        // « prélevée mon assurance », « prélevé mon forfait » : la forme que la page lit comme un contrat
        const L = ['prélevée', 'prélevé'].map((x) => 'quand est ' + x + ' mon ' + m[1].trim() + ' ?');
        return L.find((x) => (dem(x) || {}).m === 'contrats') || null;
      }
    ],
    // --- « quand je déménage je passe dans le rouge ? » : le mois où ton loyer commence
    [
      new RegExp(
        '^(?:quand|une fois que|des que|si) (?:je (?:demenage|demenagerai|paye|paierai|payerai|commence a payer|devrai payer|prends)|j (?:emmenage|ai|aurai|aurais)|on (?:emmenage|demenage|aura|a|prend))(?: (?:le|mon|un|notre|l) (?:loyer|appart|appartement|logement))? (?:est ce que )?(?:je|on|mon compte|ca) (?:passe|passera|serai|sera|suis|vais etre|vais passer|finis|finirai|tombe|tomberai) (?:pas )?' +
          ROUGE +
          '(?: (?:ou pas|ou non|direct|ou ca passe|du coup))?$'
      ),
      () => {
        const L = NEO.contrats.liste().find((x) => /loyer/i.test(x.nom) && x.des && x.des > M().cur);
        return L ? 'est-ce que je serai à découvert en ' + B().fml(L.des) + ' ?' : null;
      }
    ],
    // --- « si j'arrête … en janvier ? », et on est en janvier : c'est maintenant
    [
      new RegExp(
        '^(?:et )?si (?:je |j )(arrete|stoppe|coupe|supprime|enleve|resilie) (.{3,30}?) (?:en|au mois de|des|a partir de) (?:le mois de )?' +
          MOIS +
          '$'
      ),
      (m) =>
        NOMS_MOIS.indexOf(m[3]) + 1 === +M().today.slice(5, 7)
          ? 'et si ' + (/^[aeiou]/.test(m[1]) ? "j'" : 'je ') + m[1] + ' ' + m[2] + ' ?'
          : null
    ],
    // --- « si j'arrête … de <ce mois-ci> à février » : ça commence maintenant
    [
      new RegExp(
        '^(?:et )?si (?:je |j )(?:arrete|stoppe|coupe|supprime|enleve) (.{3,30}?) (?:de |d |entre )' +
          MOIS +
          ' (?:a|et|jusqu en|jusqu a) ' +
          MOIS +
          '$'
      ),
      (m) =>
        NOMS_MOIS.indexOf(m[2]) + 1 === +M().today.slice(5, 7) && m[2] !== m[3]
          ? "et si j'arrête " + m[1] + " jusqu'en " + m[3] + ' ?'
          : null
    ],
    // --- « si je coupe … en mars » : couper, c'est arrêter
    [
      /^(?:et )?si (?:je |j )(?:coupe|suspends|vire) (.{3,30}?) ((?:de |d |entre |en |jusqu |pendant |a partir d|des ).{3,30})$/,
      (m) => "et si j'arrête " + m[1] + ' ' + m[2] + ' ?'
    ],
    // --- « je peux payer en 3 fois ? », sans dire quoi
    [
      /^(?=.* fois)(?:et )?(?:est ce que )?(?:je|on|si|pour|en|payer|regler) .{0,40}fois(?: .{2,24})?$/,
      (m, q, t) => {
        const n = C.enFois(t);
        return n > 1 && !/^(?:et )?en /.test(t) ? vers(q, 'enfois', {n, prix: null}) : null;
      }
    ],
    // --- « sans rien dépenser j'aurais combien fin janvier ? »
    [
      /^(?:(?:en )?sans rien (?:depenser|acheter|payer|sortir)|(?:en ne depensant|si je depense|si je ne depense|si je sors|si j achete|en depensant) (?:plus |vraiment )?rien) (?:du tout )?(?:j aurai|j aurais|j ai|il me resterait|il me restera|il me reste|je serais? a|je serai a|ca me ferait) (?:combien|quoi)(?: (?:sur (?:mon |le )compte ))? ?((?:le |la |fin |debut |au |en |d ici |a la |a |avant |jusqu a |jusqu au )?.{0,32})$/,
      (m, q) => {
        const x = m[1].trim();
        const d = x
          ? /^(?:jusqu a|jusqu au|avant|d ici) /.test(x)
            ? x
                .replace(/^(?:avant|d ici) /, "jusqu'à ")
                .replace('jusqu a', "jusqu'à")
                .replace('jusqu au', "jusqu'au")
            : "jusqu'à " + x.replace(/^(?:a|en|au) /, '')
          : "jusqu'à ma paye";
        return "si j'achète rien " + d.replace("jusqu'à le ", "jusqu'au ") + " j'aurai combien ?";
      }
    ],
    // --- ta paye, comptée en jours
    [
      /^(?:(?:j ai|il (?:me )?reste|il y a|y a|c est dans|je dois tenir) combien de jours?|combien de jours? (?:il (?:me )?reste|j ai|il y a|y a)?) ?(?:avant|jusqu a|jusqu au|d ici) (?:la |ma |mon |le )?(?:prochaine? )?(?:paye|paie|salaire)$/,
      () => "c'est quand ma paye ?"
    ],
    [
      /^(?:j ai perdu combien|combien j ai perdu|(?:ca|la banque) m a (?:pris|coute) combien|combien (?:de sous |d argent )?j ai (?:donne|laisse)) (?:en|a cause des|avec les|dans les|de) (?:frais (?:bancaires?|de banque|de la banque)|frais|agios|commissions?)((?: .{2,24})?)$/,
      (m) => "combien j'ai payé de frais bancaires" + (m[1] || '') + ' ?'
    ],
    // --- la sûreté de ta banque : ce n'est pas un chiffre de ton relevé
    [
      /^(?:est ce que )?(?:mon |le )?(?:compte|argent)(?: (?:bancaire|en banque|a la banque))? (?:il )?est (?:bien )?(?:securise|protege|garanti|en securite|a l abri)(?: (?:ou pas|ou non|si la banque .{3,30}))?$/,
      () => false
    ],
    // --- arriver à une somme
    [
      new RegExp(
        '^(?:pour (?:avoir|atteindre|arriver a|mettre de cote|economiser) )' +
          N +
          EU +
          '(?: de cote)? (?:il (?:me )?(?:faut|faudra|faudrait) combien de (?:temps|mois|jours|annees)|combien de (?:temps|mois|jours|annees)(?: .{2,20})?|ca (?:prend|prendra|prendrait|met|mettra) combien de temps)$'
      ),
      (m) => "quand j'aurai " + m[1] + ' euros ?'
    ],
    [
      new RegExp(
        '^(?:et )?(?:si )?(?:j |je |on )?(?:investi\\w*|plac\\w*|epargn\\w*) ' +
          N +
          ' euros (?:par|chaque|tous les) mois(?: (?:ca|j aurai|j aurais|on a|il y a)?.{0,40})?$'
      ),
      (m, q) => deCote(m[1], 'mois', C.norm(q), q)
    ],
    // --- une marque que ton relevé ne connaît pas : « rien à ce nom », jamais le total de tout
    [
      /^(.{2,24}?) (?:ca |c )?(?:(?:m|me|nous|te|t) )?(?:(?:a|as|ont) )?(?:deja )?(?:coute(?:nt|r|e)?|revient|reviens|pris|bouffe) (?:a )?combien((?: .{2,30})?)$/,
      (m, q) => inconnue(m[1], m[2])
    ],
    [
      /^combien (?:est ce que )?(?:(?:m|me|nous) )?(?:(?:a|ont) )?(?:deja )?(?:coute(?:nt|r|e)?|revient|pris|bouffe) ((?!le |la |les |l |mon |ma |mes |ca|ce |cette |un |une |des ).{2,24}?)((?: (?:depuis|en|ce|cette|par|sur|au|le mois|l an).{2,28})?)$/,
      (m, q) => inconnue(m[1], m[2])
    ],
    // --- congés : payés ou pas ; combien j'en gagne
    [
      /^(?:et )?(?:si )?(?:je|j|on) (?:pose|prends?|mets|demande) (?:une|un|des|mes|quelques|deux|trois|\d+) (?:semaines?|jours?|conges?|vacances)(?: (?:de |en )?(?:conges?|vacances|repos|off))?(?: payes?)? (?:est ce que )?(?:ca |je |j |on |il |ils )?(?:(?:me|m|ne) )?(?:vais |va )?(?:perds?|perdre|perdrais|perdrai|suis|serai|serais|gagne|gagnerai|touche|toucherai|toucherais|coute|coutera|couterait|retire|retirera|retirent|enleve|enlevera|fait perdre|est|sera)(?: .{2,40})?$/,
      (m, q) => CONGE(q, /pay|remuner|touche|gagne/.test(C.norm(q).replace(/ (?:conges?|jours?) payes?/g, ' ')) ? 'payeoui' : 'paye')
    ],
    [
      /^(?:est ce que )?(?:(?:mes |les )?(?:conges?|vacances|jours? de (?:conges?|repos)) (?:(?:ils )?sont|c est) (?:bien )?(?:payee?s?|remuneree?s?)|(?:je suis|je serai|je serais|on est) (?:bien )?payee? (?:pareil |normalement |quand meme |aussi )?(?:pendant|quand je (?:suis en|prends)|si je (?:suis en|prends)|en) (?:mes |des |les |la )?(?:conges?|vacances|semaine de (?:conges?|vacances)))(?: .{2,20})?$/,
      (m, q) => CONGE(q, 'payeoui')
    ],
    [
      /^(?:(?:j ai|je) (?:gagne|cumule|prends|acquiers|acquis|ai) )?combien (?:de |d )?(?:jours? )?(?:de |d )?(?:conges?|vacances)(?: payes?)?(?: (?:est ce que )?(?:je|j) (?:gagne|cumule|prends|acquiers|ai))? (?:par|chaque|tous les) mois$/,
      (m, q) => CONGE(q, 'gain')
    ],
    // --- tes autres comptes : ce que tu m'en as dit
    [
      /^(?:(?:j ai|il y a|il me reste) (?:combien|quoi)|combien (?:j ai|il y a|il me reste)|c est quoi le solde) (?:d argent |de sous )?(?:sur|dans|de) (?:(?:mes|les) autres comptes|mon (?:autre|deuxieme|second) compte|(?:mon autre|ma (?:deuxieme|seconde)) banque)(?: .{2,20})?$/,
      () => "j'ai combien sur mon livret ?"
    ],
    [
      new RegExp(
        '^(?:(?:j ai|j aurais) besoin de|il me (?:faut|faudrait|manque)|je (?:dois|cherche a|veux) (?:trouver|avoir|gagner|recuperer)|il faut que je trouve|je cherche|comment (?:avoir|trouver|recuperer|gagner)|ouu trouver) ' +
          N +
          ' euros (?:avant|d ici|pour (?:le|la|demain|ce)|vite|rapidement|rapide|en urgence|en vitesse|tout de suite|maintenant|cette semaine|ce mois ci)(?: .{1,24})?$'
      ),
      (m, q) => vers(q, 'trouver', {somme: +m[1]})
    ],
    // --- se faire livrer : le poste, pas un mot inconnu
    [
      /^(?:j ai (?:fait|eu|pris|commande) )?combien (?:de |d )(?:fois (?:je me suis fait )?(?:livre\w*)|livraisons?)(?: j ai (?:fait|eu|prise?s?|commandee?s?))?(?: (?:a manger|de (?:repas|bouffe|nourriture)))?((?: (?:ce|cette|le|la|l|en|depuis|hier|sur|au).{2,28})?)$/,
      (m) => "combien de fois j'ai commandé en restauration rapide" + (m[1] || '') + ' ?'
    ],
    // --- « le jour où j'ai le moins d'argent dans le mois »
    [
      /^(?:quel(?:le)? (?:est )?(?:le )?|c est quel )?(?:jour|moment)(?: du mois)?(?: est ce)?(?: (?:que|ouu))? (?:j ai|il me reste|mon (?:compte|solde) (?:est|a)) (?:le )?(?:moins|plus bas|au plus bas|le plus bas)(?: (?:d argent|de sous))?(?: (?:dans le|du|ce|par) mois(?: ci)?)?$/,
      () => 'quel jour du mois mon compte est au plus bas ?'
    ],
    // --- la page elle-même
    [
      /^(?:(?:ca|il|elle) sert a quoi|a quoi (?:ca )?sert|c est quoi|qu est ce qu il y a dans|il y a quoi dans|qu est ce que c est|on (?:fait|trouve) quoi (?:dans|sur)|je (?:fais|trouve) quoi (?:dans|sur)|explique(?: moi)?) (?:l |le |la |les |un )?(?:(?:espace|onglet|ecran|page|partie|rubrique|menu|bouton) )?(maintenant|explorer|futur|gagner|agent)$|^(?:l |le |la )?(?:espace|onglet|ecran|partie|rubrique) (maintenant|explorer|futur|gagner|agent) (?:(?:ca|il) sert a quoi|c est quoi|c est pour quoi|on y fait quoi)$/,
      (m, q) => vers(q, 'espace', {espace: m[1] || m[2]})
    ],
    // --- ta situation, comme une banque la regarde
    [
      /^(?:c est quoi |quel est |c est combien |combien est |calcule(?: moi)? |donne(?: moi)? )?(?:mon |le |ton )?taux d endettement(?: (?:c est (?:quoi|combien)|actuel|maintenant))?$|^(?:je suis )?endette a combien$/,
      (m, q) => vers(q, 'endettement')
    ],
    [
      /^(?:c est quoi |quel est |c est combien |combien est |calcule(?: moi)? )?(?:mon |le )?taux d (?:epargne|economie)(?: c est (?:quoi|combien))?$/,
      () => "est-ce que j'économise ?"
    ],
    // --- « libre financièrement », c'est ton but : la réponse a ses dates
    [
      /^(?:(?:a quel age|quand|en quelle annee|dans combien de temps|c est quand que) )(?:est ce que )?(?:je (?:serai|serais|vais etre|pourrai etre|peux etre|suis)|j atteins?|j aurai) (?:enfin )?(?:libre|independant|autonome|(?:ma |la )?(?:liberte|independance))(?: financier\w*)?(?: avec (?:l |mon )argent)?$/,
      () => 'quand je serai riche ?'
    ],
    // --- « N % sur ma paye » : un pourcentage n'est pas une somme
    [
      /^(?=.*\b(?:paye|paie|salaire|smic|apprenti|contrat)\b).{8,80}$/,
      (m, q) =>
        /\d\s?(?:%|pour\s?cents?)/i.test(q) && !/\b(?:augment|hausse|baiss|si |plus|moins)/i.test(q)
          ? 'est-ce que je suis bien payé ?'
          : null
    ],
    // --- le SMIC, à l'heure
    [
      /^(?:c est (?:quoi|combien) |quel est |combien (?:est |c est )?|(?:le |la )?valeur du )?(?:le |du )?(?:(?:smic|salaire minimum)(?: (?:horaire|(?:a|de|par) l ?heure|par heure))|(?:taux |salaire )?horaire (?:du |au )?(?:smic|minimum))(?: (?:c est (?:quoi|combien)|combien|brut|net|en ce moment|actuel|maintenant))*$/,
      (m, q) => vers(q, 'smicheure')
    ],
    // --- « telle entreprise me doit de l'argent ? » : la piste qui en parle, s'il y a de quoi réclamer
    [
      /^(?:est ce que )?(?:l |la |le |mon |ma )?(.{3,24}?) (?:me |m )(?:doit|doivent|devrait|devait) (?:(?:encore|toujours) )?(?:de l argent|des sous|combien|quelque chose|un remboursement|de la thune)$/,
      (m, q) => {
        const w = m[1].trim();
        // ton employeur : la réponse existe déjà, avec ton contrat ; « qui », « on » : la question d'à côté
        if (
          /^(?:qui|on|il|elle|ils|elles|ca|quelqu un|combien on|est ce qu on|patron|employeur|boss|chef|boite|travail|boulot|entreprise|societe|taf)$/.test(
            w
          )
        )
          return null;
        if (B().PERSO.employeur && NEO.plat(B().PERSO.employeur).includes(w)) return "mon patron me doit de l'argent ?";
        const re = new RegExp('\\b' + w.replace(/[^a-z0-9 ]/g, '') + '\\b'),
          L = (window.PISTES ? window.PISTES.liste(M()) : []).filter(
            (x) =>
              x.active &&
              /penalite|reclam|rembours|recuper|rendue?|trop percu|caution|frais/.test(
                NEO.plat(x.nom + ' ' + x.titre + ' ' + x.resume + ' ' + x.pourToi)
              )
          ),
          // celle qui porte ce nom d'abord, puis celle qui en parle
          p = L.find((x) => re.test(NEO.plat(x.nom + ' ' + x.titre))) || L.find((x) => re.test(NEO.plat(x.resume)));
        return p ? vers(q, 'piste', {piste: p.id}) : "qui me doit de l'argent ?";
      }
    ],
    [
      /^(?:(?:je suis|j etais) (?:cense|suppose)(?: devoir)? (?:etre payee?|toucher|gagner|recevoir|avoir) (?:combien|quoi)|combien (?:est ce que )?je suis (?:cense|suppose) (?:etre payee?|toucher|gagner|recevoir)|(?:on|il|ils) (?:me |m )(?:doit|doivent|devrait|devraient) (?:payer|verser) combien)(?: (?:normalement|en vrai|par mois|chaque mois|au (?:travail|boulot)))*$/,
      () => 'combien je devrais gagner ?'
    ],
    // --- où j'en suis
    [/^(?:est ce que )?(?:j ai|je) (?:fait|fais) (?:des |un )?progres$/, () => 'est-ce que je progresse ?'],
    [
      /^(?:(?:c est|c etait) (?:quoi|quand|laquelle) |quelle (?:est|a ete|etait|fut) )?(?:ma |la )(pire|meilleure) semaine(?: (?:(?:c est|c etait|ce fut) (?:quoi|quand|laquelle|combien)|(?:de |cette |en )?.{0,14}(?:annee|an|20\d\d)))?$/,
      (m) => (m[1] === 'pire' ? 'ma semaine la plus chère' : "quelle semaine j'ai le moins dépensé ?")
    ],
    [
      /^pourquoi (?:est ce que )?(?:(?:je|j) (?:ai|n ai|me retrouve avec)|il (?:me )?(?:reste|y a)|mon (?:compte|solde) (?:a|est a)) (?:beaucoup |bien |tellement )?moins(?: (?:d argent|de sous|haut))?(?: (?:que|qu) (.{3,24}))?$/,
      (m) =>
        'pourquoi mon solde a baissé' +
        (/semaine/.test(m[1] || '')
          ? ' depuis la semaine dernière'
          : /mois/.test(m[1] || '')
            ? ' depuis le mois dernier'
            : /hier/.test(m[1] || '')
              ? ' depuis hier'
              : '') +
        ' ?'
    ],
    [
      /^(?:quel jour|c est quel jour(?: que)?|quel est le jour ouu)(?: est ce que)? je (?:depense|claque|sors) le (plus|moins)(?: d argent| de sous)?$/,
      (m) => 'quel jour de la semaine je dépense le ' + m[1] + ' ?'
    ],
    // --- « c'est quoi le solde de mon compte aujourd'hui » : le solde, pas la journée
    [
      /^(?:c est quoi |quel est |c est combien |combien (?:est )?|donne(?: moi)? |montre(?: moi)? |dis moi )?(?:le |mon )solde(?: (?:de|sur) (?:mon|le) compte| du compte| de la banque)?(?: (?:aujourd hui|maintenant|la|en ce moment|actuel|actuellement|du jour|ce soir|ce matin))*$/,
      () => 'mon solde'
    ],
    // --- « c'est possible de mettre 100 € de côté en janvier » : je peux ?
    [
      /^(?:c est|ce serait|c est pas|est ce) (?:possible|faisable|jouable|envisageable) (?:de |d )((?:me |m |se |s )?[a-z]+(?:er|ir|re) .{3,60})$/,
      (m) => 'je peux ' + m[1] + ' ?'
    ],
    // --- « j'ai 20 euros à claquer ou pas » : la somme est là, ou elle ne l'est pas
    [
      new RegExp(
        '^(?:la |est ce que |et )*(?:j ai|ai je|il me reste|j aurais) ' +
          N +
          ' euros? a (?:claquer|depenser|mettre|cramer|perdre|lacher)(?: (?:la|ce soir|aujourd hui|maintenant|ce week end|demain))*$'
      ),
      (m, q, t) => 'je peux dépenser ' + euros(m[1]) + (/ demain/.test(t) ? ' demain' : / week end/.test(t) ? ' ce week-end' : '') + ' ?'
    ],
    // --- « si j'achète un casque à 80 € je serai à découvert ? »
    [
      new RegExp(
        '^si (?:je|j|on) (?:me |m |nous )?(?:achete|acheter|prends|prend|paye|paie|commande|offre) (.{3,40}?) (?:a|pour) ' +
          N +
          '(?: euros)? (?:est ce que )?(?:je|ca|on|j) (?:serai|serais|suis|vais etre|vais finir|passe|passerai|finis|finirai|me mets|me met|va me mettre|me mettra|tombe|tomberai) (?:a decouvert|dans le rouge|en negatif|sous zero|en dessous de zero)$'
      ),
      (m) => 'je peux acheter ' + m[1] + ' à ' + euros(m[2]) + ' ?'
    ],
    // --- « combien ça me coûte d'être à découvert »
    [
      /^(?:combien )?(?:est ce que )?(?:ca |c est )?(?:me |m )?(?:coute|coutera|couterait|prend|prennent)(?: combien)? (?:d etre|de passer|de finir|d aller|quand je (?:suis|passe)|si je (?:suis|passe)) (?:a decouvert|dans le rouge|en negatif|sous zero)$/,
      () => 'il se passe quoi si je passe à découvert ?'
    ],
    // --- « j'ai combien de jours à tenir avec N euros »
    [
      new RegExp(
        '^(?:j ai|il (?:me )?reste|ca fait|ai je) combien de jours? (?:a|pour) (?:tenir|vivre|finir)(?: (?:avec|sur) ' +
          N +
          '(?: euros)?)?(?: (?:jusqu a|avant) (?:la|ma) (?:prochaine )?paye)?$'
      ),
      (m) => (m[1] ? 'avec ' + euros(m[1]) + ' je tiens combien de jours ?' : 'combien de jours avant la paye ?')
    ],
    // --- « si je mets 30 euros de côté par semaine j'aurai combien en décembre » : la période que tu dis, le mois que tu vises
    [
      new RegExp(
        '^(?:(?:et|alors|mais) )?(?:si )?(?:je |j |on )?(?:met(?:s|tais|tait)?|gard(?:e|ais|ait)|economis(?:e|ais|ait)|epargn(?:e|ais|ait)|plac(?:e|ais|ait)) ' +
          N +
          ' euros (?:de cote )?(?:par|chaque|tous les|toutes les) (jour|semaine|mois)s?(?: de cote)? (?:(?:j aurai|j aurais|on aura|on aurait|il y aura|j en aurai|j en aurais|ca (?:me )?(?:fait|fera|ferait)) (?:combien|quoi)|combien (?:j aurai|j aurais|on aura|ca (?:me )?(?:fait|fera|ferait)))(?: de cote| en tout| au total)?(?: (.{3,30}))?$'
      ),
      (m, q) => deCote(m[1], m[2], m[3] || '', q)
    ],
    // --- « j'ai plus rien pour manger ou ça va » : l'enveloppe des courses
    [
      /^(?:j ai|il me reste|on a) (?:plus rien|encore (?:quelque chose|de quoi|un peu)|rien) pour (?:manger|les courses|faire les courses|la bouffe|bouffer)(?: (?:ou (?:ca va|pas|quoi)|ce mois ci|la))*$/,
      () => 'combien il me reste pour les courses ?'
    ],
    // --- « c'est normal que j'ai que N sur mon compte » : ce qui l'a fait descendre
    [
      new RegExp(
        '^(?:c est |ce serait )?normal (?:que )?(?:j ai|je n ai|j aie|il (?:me )?reste|y ait|il y ait|y a|il y a) (?:plus )?(?:que |seulement |juste )' +
          N +
          '(?: euros)?(?: (?:sur|dans) (?:mon|le) compte)?(?: (?:la|en ce moment|aujourd hui))?$'
      ),
      () => 'pourquoi mon solde a baissé ?'
    ],
    // --- « combien je dois garder pour finir le mois tranquille »
    [
      /^combien (?:est ce qu(?:e|il) )?(?:je dois|il faut que je|faut que je|il me faut|faut|je devrais) (?:garder?|laisser?|conserver?|avoir|aie) (?:(?:sur|dans) (?:mon|le) compte )?pour (?:finir|terminer|passer|tenir|boucler) (?:le|mon|ce) mois(?: (?:tranquille\w*|sans (?:stress|probleme|souci|decouvert)|bien|correctement|ci))*$/,
      () => 'combien il me faut pour finir le mois ?'
    ],
    // --- « c'est quoi le plus gros truc que j'ai payé ce mois-ci »
    [
      /^(?:c est |c etait )?(?:quoi|quel est|quelle est|quel etait|quelle etait) (?:le|la|ma|mon) plus (?:gros|grosse|grand|grande|cher|chere) (truc|chose|machin|achat|paiement|depense|somme|montant)(?: (?:que |qu )?(?:j ai|je) (?:paye|achete|depense|fait|faite|claque|pris|prise|mis|lache))?(?: (ce mois ci|cette semaine|cette annee|hier|aujourd hui|le mois dernier|la semaine derniere|l annee derniere|(?:en|depuis) .{3,20}))?$/,
      (m) =>
        'mon plus gros ' +
        (m[1] === 'achat' ? 'achat' : 'paiement') +
        (m[2] ? ' ' + m[2].replace('mois ci', 'mois-ci').replace('aujourd hui', "aujourd'hui").replace('l annee', "l'année") : '') +
        ' ?'
    ],
    // --- « combien de temps avant que je sois à zéro »
    [
      /^(?:(?:dans|il (?:me )?reste|j ai|ca fait) )?combien de (?:temps|jours?|semaines?)(?: (?:il (?:me )?reste|j ai))? avant (?:que (?:je|mon compte) (?:sois|soit|tombe|passe|arrive|finisse)|d etre|de (?:tomber|passer|finir|arriver)|d arriver)(?: (?:a|dans le|en|a la))? (?:zero|sec|decouvert|rouge|negatif)$/,
      () => 'quand je serai à zéro ?'
    ],
    // --- « combien je paye de frais bancaires par an » : le total, pas un conseil
    [
      /^combien (?:est ce que )?(?:je|on|j ai|on a) (?:paye|depense|donne|laisse|lache|perds?|perdu|file)(?: (?:de|en|d))? (?:frais|agios|commissions)(?: (?:bancaires?|de (?:la |ma )?banque|a (?:la |ma )?banque))?(?: (par an|a l annee|par mois|cette annee|ce mois ci|en tout|au total|(?:en|depuis) .{3,32}))?$/,
      (m) => {
        const t = m[1] || '';
        if (/par mois/.test(t)) return 'combien je dépense en frais bancaires par mois ?';
        return (
          "combien j'ai dépensé en frais bancaires " +
          (/cette annee/.test(t)
            ? 'cette année'
            : /^(?:|par an|a l annee)$/.test(t)
              ? 'sur 12 mois'
              : /mois ci/.test(t)
                ? 'ce mois-ci'
                : /^(?:en tout|au total|depuis (?:que?|qu|le debut|toujours|l ouverture)(?: .*)?)$/.test(t)
                  ? 'depuis le début'
                  : t) +
          ' ?'
        );
      }
    ],
    // --- « si je vis avec 100 euros par semaine j'aurai combien fin janvier » : la même chose, comptée par jour
    [
      new RegExp(
        '^(?:(?:et|alors|mais) )?si (?:je|on) (?:vis|vivais|vivait|tiens|depense|depensais|depensait) (?:avec )?' +
          N +
          ' euros (?:par|chaque|toutes les) semaines? (.*\\b(?:combien|quoi)\\b.*\\b(?:fin|paye|paie|mois|reste\\w*|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\\b.*)$'
      ),
      (m) => 'et si je vis avec ' + B().eur(+m[1] / 7) + ' par jour, ' + m[2] + ' ?'
    ],
    // --- « le reste, tu le calcules comment » : le calcul lui-même, pas la source des chiffres
    [
      /^(?:(?:explique|dis|montre|detaille)(?: moi)? )?(?:(?:comment (?:est ce que )?(?:tu (?:calcules?|trouves?|fais pour (?:calculer|trouver))|(?:est|c est) calculee?|(?:on|ca se) calcule)|tu (?:calcules?|trouves?) comment|(?:le |ton )?(?:calcul|detail) (?:de|du|d)|d ouu? (?:vient|sort)) (?:le |mon |ce |de ce |du )?(?:reste|qu il me reste|qui me reste)|(?:le |mon )?reste (?:(?:c est|est|il est|tu le) )?(?:calculee?s?|trouves?) comment)(?: (?:a depenser|pour le mois|du mois|ce mois ci|la|exactement))*$/,
      () => "c'est quoi le reste ?"
    ],
    // --- « c'est quoi le sens de la vie » : la vie, pas son coût
    [/\bsens de (?:la|ma) vie\b/, () => false],
    // --- « il me reste combien sur le compte là » : le solde, pas le reste à dépenser
    [
      /^(?:(?:il )?(?:me |m en )?reste combien|combien (?:il )?(?:me )?reste(?: t il)?|(?:il )?y a combien|combien (?:il )?y a)(?: d argent| de sous| de thunes?)? (?:sur|dans|a) (?:le |mon |la |ma )(?:compte|banque|carte)(?: (?:en banque|la|maintenant|en ce moment|actuellement|aujourd hui))*$/,
      () => 'mon solde'
    ],
    // --- « c'est quoi les 40 euros d'hier » : ce paiement-là, la phrase est entière
    [
      new RegExp(
        '^(?:c est |c etait |c )?quoi (?:(?:encore|donc|deja) )?(?:ce|cette|ces|les|le|la|mes|mon) ' +
          N +
          '(?: euros)?(?: (?:d hier|d avant hier|d aujourd hui|de ce matin|d hier soir|(?:de |du |le )?(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: dernier| passe)?|(?:du|le) \\d{1,2}(?: [a-z]{3,9})?))+$'
      ),
      (m, q) => tient(q, 'ceci')
    ],
    // --- « je veux mettre 80 euros par mois en essence » : une enveloppe à changer, avec son montant
    [
      new RegExp(
        '^(?:je (?:veux|voudrais|aimerais|souhaite|vais)|j aimerais|on va|(?:il )?faut que je) (?:mettre|mette|passer a|passe a|consacrer|prevoir) ' +
          N +
          '(?: euros)?(?: max| maximum)? (?:par mois|chaque mois|tous les mois|mensuels?) (?:en|dans|pour|sur|de|d|a) (?:(?:la|le|les|l|mon|ma|mes) )?(.{3,30})$'
      ),
      (m) => {
        const x = 'mets mon budget ' + m[2] + ' à ' + euros(m[1]) + ' par mois',
          k = C.comprendre(x, null, {});
        return k && k.m === 'changer' ? x : null;
      }
    ],
    // --- « c'est quand mes prochaines vacances » : le départ que je connais, même dans trois mois
    [
      /^(?:(?:c est |c etait )?(?:quand|pour quand|dans combien de temps|bientot)(?: est ce que)?(?: c est| commencent?| sont| est| arrivent?)? (?:mon |ma |mes |le |les |la )(?:prochaine?s? )?(?:voyages?|vacances|departs?|sejours?)|(?:mon |ma |mes )(?:prochaine?s? )?(?:voyages?|vacances|departs?|sejours?) (?:(?:c est|est|sont|ca|il est|elles sont) )?(?:(?:pour )?quand|dans combien de temps)|(?:je|on) part quand(?: en (?:vacances|voyage))|quand (?:est ce que )?(?:je pars|on part)(?: en (?:vacances|voyage)))(?: deja)?$/,
      () => {
        const w = depart();
        return w ? "c'est quand la " + w + ' ?' : null;
      }
    ],
    // --- « j'ai touché combien de prime » : celles de tes fiches et de ton compte, jamais l'abonnement du même nom
    [
      /^(?:est ce que )?(?:j ai|on a|on m a|ils m ont|j)(?: deja| bien)? (?:touche|recu|eu|gagne|verse|donne|percu)(?: combien)?(?: de| d)?(?: une| des| ma| mes| la| les| un)? (?:primes?|bonus)(?: (?:au (?:boulot|travail|taf)|de fin d annee|cette annee|l an dernier|l annee derniere|en \d{4}|depuis .{3,25}|ou pas|deja))*$/,
      (m, q) => vers(q, 'primes')
    ],
    [
      /^combien (?:de |d )(?:primes?|bonus) (?:est ce que )?(?:j ai|on m a|ils m ont)(?: deja)? (?:touchee?s?|recue?s?|eue?s?|versee?s?|donnee?s?)(?: (?:au (?:boulot|travail|taf)|cette annee|l an dernier|l annee derniere|en \d{4}|depuis .{3,25}|deja))*$/,
      (m, q) => vers(q, 'primes')
    ],
    // --- « je peux poser des jours en janvier » : ce qu'il reste de congés
    [
      /^(?:je|on) (?:peux|peut|pourrais|pourrai) (?:poser|prendre) (?:des|un|une|quelques|mes|\d+) (?:jours?|conges?|semaines?|rtt)(?: de (?:conges?|vacances|repos))?(?: (?:en|au|le|a|pour|la|cette|ce|dans) .{2,25})?$/,
      () => 'combien de jours de congé il me reste ?'
    ],
    // --- « ça passe pour une facture en <mois> »
    [
      /^(?:est ce que )?(?:ca|c est) (?:passe|passera|va passer|le fait|va le faire|tient|bon) pour (?:payer )?((?:la|le|les|l|mon|ma|mes) .{3,45})$/,
      (m) => "j'ai assez pour payer " + m[1].replace(/^l /, "l'") + ' ?'
    ],
    // --- « mon forfait il coûte plus cher qu'avant »
    [
      /^(?:est ce que )?((?:mon|ma|mes|le|la|les|l) .{3,30}?) (?:il |elle |ils |elles )?(?:(?:me )?(?:coute|coutent|revient|reviennent)|est|sont|est devenue?|sont devenue?s) plus chere?s? qu (?:avant|au debut|a l epoque|il y a .{2,12})$/,
      (m) => m[1].replace(/^l /, "l'") + ' a augmenté ?'
    ],
    // --- « combien m'a coûté le permis ? » : cette chose-là, que je la connaisse ou pas
    [
      /^(?:combien (?:est ce que )?(?:ca )?(?:m a|nous a|m ont|nous ont) coutee?s? (?!d |de )(.{2,40})|(?!ca |cela |c est )(.{2,40}?) (?:ca |il |elle |ils |elles )?(?:m a|nous a|m ont|nous ont) coutee?s? combien)$/,
      (m, q) => {
        const k = C.comprendre(q, null, {tel: 1});
        return k && k.m === 'depense' ? {cadre: Object.assign(k, {lu: 1})} : null;
      }
    ],
    // --- « j'ai combien pour tenir » : par jour, jusqu'à la paye
    [
      /^(?:j ai|ai je|il me reste|on a|j aurai) (?:droit a )?combien pour (?:tenir|vivre|survivre|manger)(?: (?:jusqu a (?:la|ma) (?:prochaine )?paye|le mois|ce mois ci|d ici (?:la|ma) paye|la))*$/,
      () => 'combien je peux dépenser par jour ?'
    ],
    // --- « tu as bien pris mes 12 € de samedi » : est-ce que tu les vois
    [
      new RegExp(
        '^(?:est ce que )?(?:tu as|tu a|t as|ta|as tu) (?:bien |deja )?(?:pris|compte|note|vu|mis)(?: en compte)? (?:mes|les|mon|le|ma|la|l achat de|le paiement de) ' +
          N +
          '(?: euros)?(?: .{2,30})?$'
      ),
      (m) => "c'est quoi les " + euros(m[1]) + ' ?'
    ],
    // --- « pourquoi tu réponds pas » : c'est à ton agent que tu parles
    [
      /^(?:et |mais )?pourquoi (?:est ce que )?(?:tu|t) (?:ne |n |me |m )*(?:reponds?|repond|parles?|dis rien|dit rien|marches?|bugs?|beugs?|rames?|bloques?|as? pas (?:repondu|fait|vu|fini))\b.*$/,
      () => false
    ],
    // --- « c'est grave si je passe à découvert » : ce que ça coûte
    [
      /^(?:c est |est ce |ca craint |c est pas )?(?:grave|embetant|risque|genant|chaud|dangereux)? ?(?:que |si )(?:je|j|on) (?:passe|suis|finis|tombe|vais|serai) (?:a decouvert|dans le rouge|en negatif|sous zero)$/,
      (m, q, t) => (/grave|embetant|risque|genant|craint|chaud|dangereux/.test(t) ? 'il se passe quoi si je passe à découvert ?' : null)
    ],
    // --- « c'est quoi le truc le plus rentable à faire là »
    [
      /^(?:c est quoi |quel est |quelle est |donne moi |dis moi )?(?:le truc|la chose|la piste|l action|le plan|l idee|le) (?:la |le )?plus (?:rentable|simple|facile|rapide|sure?|efficace)(?: (?:a faire|pour (?:gagner|avoir|faire|recuperer) .{3,30}|que je (?:peux|puisse|dois) faire))?(?: (?:la|maintenant|tout de suite|aujourd hui|ce mois ci|cette semaine))*$/,
      () => 'la piste la plus rentable ?'
    ],
    // --- « j'ai tout payé le voyage », « ça me reste combien à payer sur le voyage » : un projet, soldé ou pas
    [
      /^(?:(?:est ce que )?(?:j ai|ai je|on a|c est bon j ai) (?:tout |fini de |deja |bien |completement )*(?:paye|payer|regle|solde|regler)|(?:il |ca )?(?:me |nous )?(?:reste|restera)(?: encore)? (?:combien|quoi|quelque chose)(?: encore)? a (?:payer|regler|mettre|verser)(?: encore)?|combien (?:il |ca )?(?:me |nous )?reste (?:encore )?a (?:payer|regler|mettre))(?: tout| tout sur)?(?: (?:sur|pour|de))? (?:la |le |les |l |mon |ma |mes )(.{3,30}?)(?: (?:en entier|entierement|completement|en tout|deja))*$/,
      (m) => {
        const E = connu(m[1]);
        if (!(E.length === 1 && E[0].t === 'cat' && B().PROJETS.includes(E[0].v[0]))) return null;
        const x = /(?:la|le|les|l|mon|ma|mes) .{3,30}$/
          .exec(m[0])[0]
          .replace(/^l /, "l'")
          .replace(/ (?:en entier|entierement|completement|en tout|deja)$/, '');
        // « j'ai payé le voyage ? » se lit déjà : seuls « tout payé », « fini de payer » et « il me reste combien » passent par ici
        if (/reste/.test(m[0])) {
          // encore une somme à venir : son montant et sa date, à côté de ce qui est déjà payé ; sinon, « c'est déjà payé »
          const q = "j'ai assez pour payer " + x + ' ?',
            du = (dem(q) || {}).du || {};
          return (du.L || []).length ? 'combien reste à payer pour ' + x + ' ?' : q;
        }
        return / (?:tout|fini|entier|entierement|completement)(?= |$)/.test(m[0]) ? "j'ai payé " + x + ' ?' : null;
      }
    ],
    // --- « où c'est que je claque le plus », « où est mon argent »
    [
      /^ouu c est qu[ei]? ?((?:je|j|on) .{3,50})$/,
      (m) => 'où est-ce que ' + m[1].replace(/\b(?:claque|crame|grille|gaspille)\b/, 'depense') + ' ?'
    ],
    [
      /^ouu (?:est|sont|elle est|il est) (?:passee?s? )?(?:tou(?:t|s|te|tes) )?(?:mon|mes|le|les|l) (?:argent|sous|thunes?|fric|ble|pognon)(?: (?:du mois|ce mois ci|de ce mois))?$/,
      () => 'où passe mon argent ?'
    ],
    // --- « ces prélèvements c'est quoi », « liste de mes prélèvements » : la même chose à l'endroit
    [
      /^(ces|ce|cet|cette) (prelevements?|abonnements?) (?:c est|correspond(?:ent)? a|ca correspond a|c etait) quoi$/,
      (m) => "c'est quoi " + m[1] + ' ' + m[2] + ' ?'
    ],
    [
      /^(?:(?:donne(?: moi)?|montre(?: moi)?|fais(?: moi)?|voir|je veux(?: voir)?) )?(?:la |une )?liste (?:complete )?(?:de |des )?(?:tous |toutes )?(?:mes |les )?(prelevements|abonnements)$/,
      (m) => 'mes ' + m[1]
    ],
    // --- « le prochain prélèvement c'est combien » : une date et une somme, pas une étiquette de boutique
    [
      /^(?:le |mon |ma |la |c est quoi (?:le |mon |ma |la )|c est combien (?:le |mon |ma |la )|combien (?:pour )?(?:le |mon |ma |la ))?prochaine? (prelevement|paiement|facture|echeance|debit)(?: (?:il |elle )?(?:c est|est|sera|sera de|est de|tombe))?(?: (?:combien|quand|quoi|le combien|de combien|et))*$/,
      () => "c'est quand le prochain prélèvement ?"
    ],
    // --- « ça fait combien 7 euros par jour de café sur un an » : la multiplication demandée, pas ta vraie moyenne
    [
      new RegExp(
        '^(?:(?:ca|si je (?:mets|depense|donne|claque)) (?:(?:fait|ferait|represente|revient a) combien )?)' +
          N +
          ' euros par (jour|semaine|mois) (?:de |d |en |pour |a |au )(?!(?:la |le )?fin).{2,24}? (?:sur|pendant|en|par|dans) (?:un |une |1 )?(an|annee|mois)(?: (?:ca|cela|c) (?:fait|ferait|revient a|represente|est) combien)?$'
      ),
      (m) => 'ça fait combien ' + euros(m[1]) + ' par ' + m[2] + ' sur un ' + (m[3] === 'mois' ? 'mois' : 'an') + ' ?'
    ],
    // --- « quand est-ce que je passe à N pour cent » : l'année d'apprentissage, pas un prix
    [
      /^(?:c est )?quand (?:est ce que |que )?(?:je|ma paye|mon salaire) (?:passe|passerai|passera|vais passer|va passer|monte|serai|suis)(?: paye)? a (\d{2,3})(?: pourcents?| pour ?cents?)?(?: du smic)?$/,
      (m, q) => (/%|pour ?-?cent|smic/i.test(q) && +m[1] >= 25 && +m[1] <= 100 ? 'quand je passe à ' + m[1] + ' % du smic ?' : null)
    ],
    // --- « si je garde ce rythme je finis à combien » : le rythme actuel, rien à supposer
    [
      /^si (?:je|on|ca) (?:gardes?|continues?|restes?|tiens|tient|suis|depense|reste)(?: a| sur| avec| dans)?(?: depenser)? (?:(?:ce|le|mon|cette|ma) (?:meme )?(?:rythme|allure|train|cadence)|comme ca|pareil|ainsi)(?: la)? (?!.*(?:zero|decouvert|rouge|negatif))((?:je|j|on|il me|ca|combien) .{4,60})$/,
      (m) => 'à mon rythme actuel ' + m[1] + ' ?'
    ],
    // --- « à quelle heure ma banque envoie le solde »
    [
      /^(?:(?:c est )?(?:vers |a )?quelle heure|(?:c est )?quand|a quel moment)(?: (?:est ce )?(?:que |qu ))? ?(?:arrive|(?:je |on )?(?:recois|recoit)|(?:elle )?envoie|m envoie|tombe|la banque|ma banque|le mail|le solde)(?: .{0,40})?$/,
      (m, q, t) =>
        /\b(?:mail|solde)\b/.test(t) &&
        /\bbanque\b/.test(t) &&
        !/\b(?:paye|paie|salaire|virement|prelevement)\b/.test(t) &&
        mailsBanque().length
          ? vers(q, 'heurebanque')
          : null
    ],
    // --- « j'ai le droit à combien ce week-end », « je suis à combien là »
    [
      new RegExp(
        '^(?:j ai|on a|ai je) (?:le )?droit (?:a|de (?:depenser|claquer|mettre)) (?:combien|quoi)(?: (?:d argent|de sous|de thunes?|de depenses?|comme budget))?(?: (' +
          QUAND_ICI +
          '))?(?: (?:la|encore|max|maximum))*$'
      ),
      (m) => 'combien je peux dépenser ' + (quandIci(m[1]) || 'par jour') + ' ?'
    ],
    [
      /^(?:(?:je|on) (?:suis|est)|j en suis|on en est)(?: rendue?)? a combien(?: d argent| de sous)?(?: (?:la|maintenant|en ce moment|actuellement|aujourd hui|au total|sur (?:mon|le) compte))*$/,
      () => 'mon solde'
    ],
    // --- « je peux me faire un resto à 35 ce soir », « me permettre une console à 450 en février » : un achat, même sans « euros »
    [
      new RegExp(
        '^(?:(?:je|on) (?:peux|peut|pourrais|pourrait|pourrai|pourra)|(?:il )?y a moyen (?:que (?:je|on) |de |d )?|j ai de quoi|j ai le droit de)(?: encore)? ?(?:(?:me|m|se|s|nous|te|t) )?(?:permettre|acheter|payer|offrir|faire|prendre|prenne|paye|paie|fasse|offre|achete|commander|commande|reserver|craquer pour|autoriser) (?:de |d )?((?:un|une|des|le|la|les|l|du|ce|cet|cette|ces|mon|ma|mes|deux|\\d+) .{2,40}?) (a|pour|de) ' +
          N +
          '(?: euros)?(?: (' +
          QUAND_ICI +
          '))?(?: (?:la|ou pas|sans probleme|tranquille|maintenant))*$'
      ),
      // « 2 places pour 20 euros » : le total ; « 2 places à 20 euros » : le prix de chacune
      (m, q, t) => {
        // tous les mois, pas une seule fois : un abonnement ne se juge pas comme un achat
        if (/\b(?:abonnements?|abos?|forfaits?|assurances?|mutuelle|loyers?|credits?|mensualites?|cotisations?)\b/.test(m[1])) return null;
        if (C.travail(' ' + t + ' ')) return null; // « faire une mission à 80 euros » : ce qu'elle rapporte
        const x =
          'je peux acheter ' + m[1] + (m[2] === 'pour' ? ' pour ' : ' à ') + euros(m[3]) + (m[4] ? ' ' + quandIci(m[4]) : '') + ' ?';
        return nu(x) === t ? null : x;
      }
    ],
    // --- « dis-moi s'il me reste assez pour l'essence » : la même question que « j'ai assez pour… »
    [
      /^(?:si )?(?:il me|me|il) reste(?: encore| toujours)? (?:assez|de quoi|suffisamment)(?: d argent| de sous| de thunes?| de budget)? (pour|payer) (.{3,50})$/,
      (m) => "j'ai assez pour " + (m[1] === 'payer' ? 'payer ' : '') + m[2] + ' ?'
    ],
    // --- « je dois combien à ma famille » : tous tes proches à la fois, aucun nom à chercher
    [
      /^(?:(?:je|on) (?:leur )?(?:dois|doit) (?:encore |toujours )?combien|combien (?:est ce que )?(?:je|on) (?:leur )?(?:dois|doit)(?: encore| toujours)?|(?:il me )?reste combien a (?:rendre|rembourser))(?: d argent| de sous)?(?: en tout| au total)? (?:a|aux|a toute|a tous|a tout) (?:ma |mes |la |les |le |l )?(?:famille|proches?|gens|monde|potes|amis|entourage)(?: (?:en tout|au total|encore|la))*$/,
      () => 'combien il me reste à rembourser ?'
    ],
    // --- « c'est bientôt la fin de mon assurance », « quand se termine mon forfait » : le jour où tu peux partir
    [
      /^(?:(?:c est )?(?:quand|bientot|pour quand|dans combien de temps) )?(?:que )?(?:(?:la )?fin (?:de |du |d )|(?:se termine|finit|s arrete|prend fin|expire) )(?:mon |ma |mes |le |la |l |les |cet |cette )?(?:contrat (?:de |d |du )|abonnement (?:a |de |d |du |chez )|engagement (?:de |d |du |chez )?)?(?:l |la |le )?([a-z].{2,28}?)(?: (?:c est (?:quand|bientot|pour quand)|bientot|ou pas|quand|arrive quand))*$/,
      (m) => finDe(m[1])
    ],
    [
      /^(?:mon |ma |mes |le |la |l |les )(?:contrat (?:de |d |du )|abonnement (?:a |de |d |du |chez )|engagement (?:de |d |du |chez )?)?(?:l |la |le )?([a-z].{2,28}?) (?:(?:il|elle|ca) )?(?:se termine|finit|s arrete|prend fin|expire|est fini|est finie|c est fini) (?:quand|bientot|a quelle date)(?: ou pas)?$/,
      (m) => finDe(m[1])
    ],
    // --- « faut que je trouve 200 euros », « où je peux trouver 200 balles »
    [
      new RegExp(
        '^(?:(?:il )?(?:faut|faudrait) (?:absolument |vraiment )?que je (?:trouve|gratte|chope|recupere|sorte)|je dois (?:absolument |vraiment )?(?:trouver|recuperer|gratter)|(?:ouu|comment) (?:est ce que )?(?:je (?:peux|pourrais) )?(?:trouver|gratter|choper|recuperer)|j ai besoin de trouver|aide moi a trouver) ' +
          N +
          ' euros(?: (?:de plus|en plus|vite|tres vite|vite fait|rapidement|en urgence|maintenant|la|ce mois ci|cette semaine|.{0,3}(?:avant|d ici|pour) .{2,24}))*$'
      ),
      (m, q) => vers(q, 'trouver', {somme: +m[1]})
    ],
    // --- « ça sert à quoi les enveloppes » : le mot expliqué, pas son contenu
    [
      /^(?:ca sert a quoi|a quoi (?:ca )?ser(?:t|vent)|c est quoi (?:le but|l interet|le principe|l utilite) (?:de|des|du|d)|quel est (?:le but|l interet|le principe) (?:de|des|du|d)) (?:une? |les? |la |l |des |mes |ces |tes )?([a-z]{4,20})$/,
      (m, q) => {
        const c = NEO.mots && NEO.mots.lire(' ' + m[1] + ' definition ', q);
        return c ? {cadre: c} : null;
      }
    ],
    // --- « c'est quoi ce truc de 90 euros chez … » : le nom compte autant que la somme
    [
      new RegExp(
        '^(?:c est quoi|c quoi|c etait quoi|a quoi correspond|explique(?: moi)?|d ouu vient) (?:ce|cet|cette|le|la|l|un|ces|les) (?:truc|machin|paiement|achat|prelevement|depense|debit|virement|operation|retrait|montant|somme)s?(?: la)? (?:de |a )?' +
          N +
          EU +
          '(?: la)? (?:a|au|aux|chez|de chez|sur|de|d|du|par) (?:la |le |l |les )?([a-z].{2,28}?)$'
      ),
      (m, q) => {
        if (C.periodes(' ' + m[2] + ' ', M(), false).P.length) return null;
        const E = connu(m[2]),
          v = +m[1];
        return E.length && C.filtrer(cadre({m: 'ceci', ents: E}), C.toutPer()).some((x) => Math.abs(Math.abs(x.v) - v) < 1)
          ? vers(q, 'ceci', {prix: v, chose: true, ents: E})
          : lue(q, 'mes paiements de ' + euros(v) + ' chez ' + m[2]);
      }
    ],
    // --- « j'ai droit à combien de resto ce mois-ci ? »
    [
      /^(?:j ai|on a) (?:le )?droit a (?:combien|quoi)(?: comme budget)? (?:de|d|en|pour|sur) (?!conges?|vacances|jours?|pause)(.{3,24}?)(?: (?:ce mois ci|ce mois|le mois|par mois|encore|la))*$/,
      (m) => 'combien il me reste en ' + m[1] + ' ce mois-ci ?'
    ],
    // « en noël cette année » : la fête, pas le poste des cadeaux
    [
      /^(.{0,60}\b(?:depense|mis|claque|coute|paye|laisse|lache)\b.{0,20}?) (?:en|a|pour|au|dans) (?:le |la |les )?(?:fetes? de )?noel(?: (?:cette annee|2026|la|en tout|au total))*$/,
      (m, q, t) => (/\bcombien\b/.test(t) ? "combien j'ai dépensé à noël ?" : null)
    ],
    // --- ce que la page ne peut pas savoir : des kilomètres, des pas, des heures dormies
    // « avec 50 € » et « par mois » se calculent ; ton compteur, lui, n'est écrit nulle part
    [
      /^(?!.*\b(?:avec (?!(?:un|mon|le) plein\b)|pour|par (?:mois|semaine|jour|an)|chaque)\b).*\b(?:combien (?:de |d )(?:km|kms|kilometres?|bornes)|(?:km|kms|kilometres?) (?:j ai|je|ce mois))\b.*$/,
      () => false
    ],
    // --- arrêter de fumer : la question est la tienne, la réponse est un chiffre
    [
      /^(?:(?:je|j) (?:veux|voudrais|aimerais|vais|pense a|compte)|si j|si je) (?:bien )?(?:arret\w*) (?:de fumer|la clope|la cigarette|les clopes|le tabac|les cigarettes)(?!.* (?:fin|debut|avant|d ici|jusqu|en 20\d\d|mois|semaine|noel|paye|paie|\d+ (?:ans?|jours?))\b)(?: .{0,40}\b(?:economis\w*|gagn\w*|combien|rapport\w*|fait|donne)\b.{0,20})$/,
      () => "et si j'arrête le tabac ?"
    ],
    // --- « j'ai un truc à payer le 7 janvier, c'est quoi ? »
    [
      new RegExp(
        '^(?:(?:j ai|il y a|y a) (?:un |une |des )?(?:trucs?|choses?|paiements?|prelevements?|factures?) (?:a payer |a regler |qui (?:tombe|part|passe|arrive)(?:nt)? )?|(?:c est quoi|quoi|qu est ce qui) (?:qui )?(?:tombe|part|passe|arrive) )(?:le )?(\\d{1,2}|1er) (' +
          NOMS_MOIS.join('|') +
          ')(?: (?:c est (?:quoi|combien)|combien|pour quoi))?$'
      ),
      (m) => {
        const j = M().today,
          k = String(NOMS_MOIS.indexOf(m[2]) + 1).padStart(2, '0') + '-' + String(parseInt(m[1], 10)).padStart(2, '0');
        return j.slice(0, 4) + '-' + k < j && k > '02-28' && j.slice(5) < '11-01'
          ? null
          : "qu'est-ce que je dois payer le " + m[1] + ' ' + B().MOISL[NOMS_MOIS.indexOf(m[2])] + ' ?';
      }
    ],
    // --- « rappelle-moi ce que je dois faire demain »
    [
      /^(?:(?:rappelle|dis|redis|montre|donne)(?: moi)? |c est quoi )?(?:ce que |ce qu |qu est ce que |les choses que |ma liste de ce que )(?:je dois|j ai a|il faut que je|je suis cense|il y a a|j avais a|je devais) ?(?:faire|fasse|regler)(?: (demain|aujourd hui|cette semaine|ce week end|la semaine prochaine|bientot|maintenant))?$/,
      (m) => "qu'est-ce que je dois faire " + (/demain|semaine|week/.test(m[1] || '') ? 'cette semaine' : "aujourd'hui") + ' ?'
    ],
    // --- où serrer
    [
      /^(?:sur quoi|dans quoi|sur quels? (?:trucs?|postes?|depenses?)) (?:est ce que )?(?:je (?:peux|pourrais|dois|devrais)|on peut|faut|il faut(?: que je)?) (?:encore |vraiment |bien )?(?:economiser?|faire (?:des )?economies?|couper?|reduire|reduise|baisser?|gratter|rogner?|ralentir|ralentisse|freiner?|diminuer?|me calmer?|faire (?:attention|un effort)|serrer)(?: (?:facilement|vite|sans (?:trop )?.{3,20}|un peu|en premier|d abord|ce mois ci|la|maintenant))*$/,
      () => 'où je peux faire des économies ?'
    ],
    // --- un conseil pour ce mois-ci
    [
      /^(?:qu est ce que |que |quoi |c est quoi que )?(?:tu (?:me )?conseill\w*|me conseill\w*(?: tu)?|tu (?:me )?recommand\w*|me recommand\w*(?: tu)?)(?: (?:quoi|de faire|la|maintenant|en ce moment|(?:pour |de faire )?(?:ce mois(?: ci)?|le mois|la fin du mois|mon (?:mois|budget|argent)|mes (?:sous|finances|comptes)|tenir)))*$/,
      () => 'que me conseilles-tu ?'
    ],
    // --- la page est-elle à jour, et l'achat de ce matin ?
    [
      /^(?:est ce que )?(?:tout |(?:la|ta|cette|ma) (?:page|appli|application) |(?:les|tes|mes|ces) (?:chiffres|comptes|donnees|infos) )(?:(?:est|sont|c est|elle est|ils sont|elles sont) )(?:bien |vraiment |toujours |deja )?a jour(?: (?:la|maintenant|ou pas|en ce moment|avec ma banque))*$/,
      () => "c'est à jour ?"
    ],
    [
      /^(?:pourquoi (?:est ce que )?)?(?:t|tu|ca|il|elle|on|la page|l appli) (?:(?:n|me|m) )?(?:a|as|ont|voit|vois|prend|prends|compte|comptes|affiche|affiches) (?:toujours )?pas (?:encore )?(?:vu |pris (?:en compte )?|compte |note |enregistre |mis |affiche |en compte )?((?:mon|mes|l|la|le|les|un) ?(?:achats?|paiements?|depenses?|courses?|pleins?|essence|tickets?|operations?)(?: .{2,30})?)$|^(?:je (?:ne )?(?:vois|trouve) pas|il manque|ou est passe|(?:n )?y a (?:toujours )?pas|on (?:ne )?voit pas) (?:encore |toujours )?((?:mon|mes|l|la|le|les) ?(?:achats?|paiements?|depenses?|courses?|pleins?|essence|tickets?|operations?)(?: .{2,30})?)$/,
      (m, q) => vers(q, 'pasencore', {per: C.periodes(C.norm(m[1] || m[2]), M(), false).P.slice(0, 1)})
    ],
    // « c'est une arnaque ? », « c'est fiable ? » à propos d'une de tes pistes : ses chances et ce qui peut coincer, pas « fais opposition »
    [
      /^(?=.*(?:\b(?:arnaques?|fiables?|serieu(?:x|ses?)|risquee?s?|dangereu(?:x|ses?)|legale?s?)\b|\bc est (?:vraiment |bien )?sure?$))(?!.*\b(?:me suis|m a|fait avoir|arnaque[er]|mon (?:patron|employeur))\b).{6,70}$/,
      (m, q, t) => {
        const r = NEO.gains && NEO.gains.nommee(' ' + t + ' ');
        return r ? vers(q, 'piste', {piste: r.p.id, angle: 'sur'}) : null;
      }
    ],
    // --- « les banques qui donnent de l'argent, c'est lesquelles ? »
    [
      /^(?:c est quoi |quelles sont |donne(?: moi)? |dis moi |c est lesquelles? )?(?:les |des |quelles? |de quelles? )?banques? (?:qui |ouu |est ce qui )?(?:me |nous |te )?(?:donn\w*|offr\w*|pai\w*|pay\w*|fil\w*|vers\w*|rapport\w*|recompens\w*) (?!.*\b(?:decouvert|credit|pret)\b).{3,50}$/,
      () => 'quelles banques donnent une prime ?'
    ],
    // --- comment tu vas
    [
      /^(?:(?:c est quoi|quel est|c est quel|dis moi) )?(?:mon |le |mes )(?:plus )?(?:gros |grand |vrai |principal |pire )?(?:problemes?|soucis?|pb|point faible)(?: (?:avec (?:mon |l )argent|d argent|financiers?|en ce moment|la|sur mon compte|maintenant|niveau argent))*$|^qu est ce qui (?:ne )?(?:va (?:pas|mal)|cloche|coince|deconne|pose probleme)(?: (?:avec (?:mon |l )argent|dans mes comptes|sur mon compte|dans mon budget|en ce moment|chez moi))*$/,
      () => "qu'est-ce qui est urgent ?"
    ],
    [
      /^(?:comment (?:je vais|je m en sors|va (?:mon compte|mon argent|mon budget)|vont (?:mes finances|mes comptes)|se portent? .{4,20})|(?:je vais|je m en sors) (?:bien|comment)|ca va|ca se passe bien)(?: (?:financierement|niveau (?:argent|budget|thune)|cote (?:argent|budget|finances?)|avec (?:mon |l )argent|mes finances|ce mois ci|en ce moment))*$/,
      (m, q, t) => (/financ|argent|budget|compte|sors|thune/.test(t) ? 'comment va mon mois ?' : null)
    ],
    [
      /^(?:est ce que )?ca va (?:aller|le faire|tenir|passer|suffire) jusqu ?(?:a|au|en) (.{3,24})$/,
      (m) => "je vais tenir jusqu'à " + m[1] + ' ?'
    ]
  );

  /* ---------- 4 bis. la même question, remise dans l'ordre ---------- */
  // « ma pire semaine c'était laquelle », « la caution je la récupère quand », « je veux savoir combien… » : tu mets le sujet devant et la question à la fin.
  // Quand la page n'a rien lu, elle réessaie avec la question en tête, puis sans l'entrée en matière. Rien n'est deviné : ce sont tes mots, déplacés.
  const EN_TETE =
      /^(?:(?:bon|alors|donc|et|mais|ok|okay|sinon|au fait|en fait|du coup|dis|euh|bah|stp|hey|wesh|frere|claude|par contre|j ai une question|une question) )+/,
    EN_QUEUE =
      /(?: (?:stp|svp|du coup|en fait|enfin|hein|en vrai|mdr|lol|wesh|frere|bro|alors|ou pas|ou non|ou quoi|oui ou non|nan|s il te plait|merci|exactement|au juste))+$/,
    AVANT =
      /^(?:je (?:veux|voudrais|souhaite|cherche a|aimerais) (?:bien |juste |aussi )?(?:voir|savoir|connaitre|comprendre|regarder|consulter)|j aimerais (?:bien |juste )?(?:voir|savoir|connaitre|comprendre|regarder)|fais (?:moi )?voir|rappelle(?: moi)?|dis moi(?: voir)?|(?:est ce que )?(?:tu peux|peux tu|tu pourrais) (?:me |m )?(?:dire|montrer|rappeler|expliquer|donner|sortir|trouver)|t (?:as|aurais) une idee (?:de|d)|tu (?:sais|connais)|explique(?: moi)?|montre(?: moi)?|donne(?: moi)?|j (?:ai besoin de|arrive pas a) (?:savoir|connaitre|voir|comprendre)) (?:juste |un peu )?/,
    QM = {combien: 'combien', quand: 'quand', ouu: 'ouu', qui: 'qui', comment: 'comment', pourquoi: 'pourquoi'};
  function tournures(q) {
    const t = A.outils.nu(q),
      V = [],
      add = (s) => {
        s = s.replace(/\s+/g, ' ').trim();
        if (s.length > 5 && s !== t && !V.includes(s)) V.push(s);
      };
    let x = t.replace(EN_TETE, '').replace(EN_QUEUE, '');
    add(x);
    x = x.replace(AVANT, '').replace(EN_TETE, '');
    add(x);
    let m = x.match(
      /^(.{3,60}?) (?:c est|c etait|ce sera|ca sera|c|est ce|ca fait|ca faisait) (?:(?:la|le|de|a|pour) )?(quoi|quel|quelle|quels|quelles|lequel|laquelle|lesquels|lesquelles|combien|quand|ouu|qui|comment|pourquoi)$/
    );
    if (m) {
      const k = QM[m[2]];
      if (k === 'combien') add('combien ' + m[1]);
      add((k && k !== 'combien' ? k + ' est ' : 'quel est ') + m[1]);
    }
    // « mes congés il m'en reste combien », « la caution je la récupère quand »
    m = x.match(
      /^(.{3,60}?) ((?:je|j|on|il|ils|elle|elles|ca)) ((?:(?:me|m|le|la|l|les|en|y|ai|a|ont|est|sont|vais|va|vont|peux|peut|dois|doit) )*)([a-z]+(?: [a-z]+)?) (combien|quand|ouu|comment|a qui|chez qui|avec qui)$/
    );
    if (m) {
      const milieu = m[3].replace(/\b(?:en|y|le|la|l|les) /g, '');
      add(m[5] + ' ' + m[2] + ' ' + milieu + m[4] + ' ' + (/^(?:reste|manque)/.test(m[4]) ? 'de ' : '') + m[1]);
      add(m[5] + ' ' + m[1]);
    }
    // « le prix du gazole », « date de ma paye » : un titre, pas une phrase
    m = x.match(/^(?:le |la |les )?(prix|date|montant|total|cout) (?:de |du |des |d )(.{3,50})$/);
    if (m) add((m[1] === 'date' ? 'quand ' : 'combien coute ') + m[2]);
    return V.slice(0, 5);
  }
  NEO.parler = {tournures};

  /* ---------- 5. leurs noms ---------- */
  const NOMS = {
      espace: (c) => (NEO.ESPACES.find((y) => y[0] === c.espace) || [])[1] || 'La page',
      endettement: () => "Ton taux d'endettement",
      smicheure: () => "Le SMIC de l'heure",
      payemois: (c) => 'Ta paye de ' + B().fml(c.mois),
      moischer: (c) => 'Le mois le plus cher' + (c.an ? ' en ' + c.an : ' à venir'),
      heurebanque: () => 'Le mail de ta banque',
      primes: () => 'Tes primes',
      achatquand: (c) => 'Maintenant ou ' + c.quand + ' ?'
    },
    {sait: sait0, compris: compris0, choix: choix0, nom: nom0} = A;
  A.sait = (c) => !!NOMS[c.m] || sait0(c);
  A.nom = (c) => (NOMS[c.m] ? NOMS[c.m](c) : nom0(c));
  A.compris = (c) => (NOMS[c.m] ? [{r: 'm', nom: NOMS[c.m](c)}] : compris0(c));
  A.choix = (c, x) => (NOMS[c.m] ? [] : choix0(c, x));
})();
