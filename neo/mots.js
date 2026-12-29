'use strict';
/* « Les mots de la page » : chaque mot compliqué est souligné en pointillés la première fois qu'il apparaît dans une carte.
   On le touche : une phrase simple l'explique, puis un exemple avec tes vrais chiffres, lus dans le même moteur que le reste.
   « Je connais ce mot » : il n'est plus jamais souligné, sur aucun de tes appareils. L'agent répond aussi à « c'est quoi une médiane ? ».
   Un mot n'est souligné que dans une phrase, jamais dans un bouton ni dans un titre. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    A = () => window.BUDGET_PLUS_API,
    A4 = () => window.BUDGET_PLUS4_API,
    C = window.CERVEAU,
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    e = (s) => B().esc(s),
    maj = (t) => String(t).replace(/^./, (c) => c.toUpperCase());

  /* ---------- ce que chaque mot veut dire chez toi ---------- */
  const mesure = (id) => {
      const m = window.MESURES && window.MESURES.trouver(NEO.M, id);
      return m && m.verdict !== 'inconnu' && m.v != null ? window.MESURES.ecrire(m) : '';
    },
    // la dernière paye versée : une seule, même quand deux tombent le même mois
    paye = (M) => {
      const o = M.ops.filter(B().estPaye).pop();
      return o ? {d: o.date, v: o.montant} : null;
    },
    // la dernière paye d'un mois ordinaire : une absence ou une retenue à part ne sont pas des cotisations
    entiere = (M) => {
      const o = M.ops
        .filter(B().estPaye)
        .reverse()
        .find((x) => x.montant >= M.salaireMois(M.payMois) * 0.975 && !(NEO.fiche && (NEO.fiche.raisons(x) || {d: 0}).d < 0));
      return o ? {d: o.date, v: o.montant} : null;
    },
    // la dernière fiche de paie lue ; `nue` : sans absence ni retenue à part
    fichePaye = (nue) =>
      NEO.fiche
        ? NEO.fiche
            .fiches()
            .filter((f) => B().n(f.base) > 0 && B().n(f.net) > 0 && !(nue && (f.lignes || []).some((l) => B().n(l.v))))
            .pop() || null
        : null,
    frais = (M) => A4().fraisBancaires(M),
    contrat = (M) => M.profil.contrat || {},
    prochain = (M, quoi) => B().obligations(M, M.today, B().addDays(M.today, 60)).filter(quoi)[0],
    nomDe = (o) => (o.e && o.e.beneficiaire) || o.nu || o.label,
    jour = (d) => B().fj(d);

  /* ---------- quatre dessins, avec tes chiffres ---------- */
  function rang(M) {
    const L = M.habitude.mois.slice().sort((a, b) => a.ordinaire - b.ordinaire),
      n = L.length,
      mx = Math.max.apply(
        null,
        L.map((x) => x.ordinaire)
      );
    if (n < 3 || !mx) return '';
    const mil = (i) => i === Math.floor((n - 1) / 2) || i === Math.ceil((n - 1) / 2);
    return (
      '<div class="gl-rang" role="img" aria-label="Tes ' +
      n +
      ' derniers mois, du moins cher au plus cher">' +
      L.map(
        (x, i) =>
          '<div' +
          (mil(i) ? ' class="oui"' : '') +
          '><b>' +
          P0(x.ordinaire) +
          '</b><i style="height:' +
          Math.max(4, Math.round((x.ordinaire / mx) * 92)) +
          'px"></i><small>' +
          B().MOIS[+x.m.slice(5) - 1] +
          '</small></div>'
      ).join('') +
      '</div>'
    );
  }
  function bande(M) {
    const F = A().simulerFin(M);
    if (!F) return '';
    const lo = Math.min(F.p10, 0),
      hi = Math.max(F.p90, 0),
      x = (v) => (4 + ((v - lo) / (hi - lo || 1)) * 92).toFixed(1) + '%';
    return (
      '<div class="gl-bande" role="img" aria-label="Entre ' +
      B().eur0(F.p10) +
      ' et ' +
      B().eur0(F.p90) +
      '"><i style="left:' +
      x(F.p10) +
      ';right:' +
      (100 - parseFloat(x(F.p90))).toFixed(1) +
      '%"></i><u style="left:' +
      x(0) +
      '"><b>0 €</b></u><s style="left:' +
      x(F.p50) +
      '"></s></div><div class="gl-bouts"><span>' +
      P0(F.p10) +
      '</span><span>au milieu : ' +
      P0(F.p50) +
      '</span><span>' +
      P0(F.p90) +
      '</span></div>'
    );
  }
  function route(M) {
    // jusqu'au retour au-dessus de zéro, pour que le creux se voie ; toute la route s'il n'y en a pas
    const c = B().creux(M.traj.months, M.traj.A),
      T = c ? M.traj.A.slice(0, c.a + 4) : M.traj.A,
      n = T.length,
      lo = Math.min(0, Math.min.apply(null, T)),
      hi = Math.max.apply(null, T),
      x = (i) => (4 + (i / (n - 1)) * 292).toFixed(1),
      y = (v) => (84 - ((v - lo) / (hi - lo || 1)) * 76).toFixed(1),
      b = T.indexOf(Math.min.apply(null, T));
    return (
      '<svg class="gl-route" viewBox="0 0 300 96" role="img" aria-label="Ton solde, mois après mois"><path d="M4 ' +
      y(0) +
      'H296" class="z"/><text x="150" y="' +
      (y(0) - 6) +
      '" text-anchor="middle">0 €</text><path d="M' +
      T.map((v, i) => x(i) + ' ' + y(v)).join('L') +
      '" class="l"/><circle cx="' +
      x(b) +
      '" cy="' +
      y(T[b]) +
      '" r="5"/></svg><div class="gl-bouts"><span>' +
      maj(B().fml(M.traj.months[0])) +
      '</span><span>' +
      maj(B().fml(M.traj.months[n - 1])) +
      '</span></div>'
    );
  }
  function partage(M) {
    const f = fichePaye(1),
      k = f ? B().n(f.base) : contrat(M).brut_embauche,
      p = f ? {v: B().n(f.net), d: f.recue_le || f.payee_le} : entiere(M);
    if (!k || !p || !p.d || p.v > k) return '';
    const w = (p.v / k) * 100;
    return (
      '<div class="gl-part" role="img" aria-label="Le net dans le brut"><i style="width:' +
      w.toFixed(1) +
      '%"></i></div><div class="gl-bouts"><span>versé le ' +
      jour(p.d) +
      ' : ' +
      P(p.v) +
      '</span><span>retiré : ' +
      P(k - p.v) +
      '</span></div>'
    );
  }

  /* ---------- le dictionnaire ----------
     id : [mot affiché, ce qu'on cherche dans les textes (vide : jamais souligné), explication, chez toi (M), où aller, mots voisins, autres façons de le demander] */
  const G = {
    calcul: 'Les calculs de la page',
    banque: 'Ta banque',
    paye: 'Ta paye et ton contrat',
    aides: 'Les aides et les impôts',
    epargne: "L'argent de côté",
    contrats: 'Tes contrats et ton logement',
    page: 'Le fonctionnement de la page'
  };
  const L = [
    [
      'calcul',
      'mediane',
      'médiane',
      'médianes?',
      "Le chiffre du milieu. Range tout du plus petit au plus gros : une moitié est avant, une moitié est après. Un mois exceptionnel ne la fait presque pas bouger, alors qu'il fausse la moyenne.",
      (M) =>
        'Tes 6 derniers mois de vie courante, rangés : le milieu tombe à <b>' +
        P(M.habitude.mediane) +
        "</b>. C'est mon idée d'un mois ordinaire chez toi.",
      ['Voir mes habitudes', 'analyse', 'habnote'],
      ['fourchette', 'hypothese'],
      'valeur mediane',
      rang
    ],
    [
      'calcul',
      'fourchette',
      'fourchette',
      'fourchettes?',
      "Deux chiffres au lieu d'un seul. Le vrai résultat devrait tomber entre les deux. Plus elle est serrée, plus je suis sûr de moi.",
      (M) => {
        const F = A().simulerFin(M);
        return F
          ? 'La veille de ta paye, ton solde devrait tomber entre <b>' + P0(F.p10) + '</b> et <b>' + P0(F.p90) + '</b>, 8 fois sur 10.'
          : '';
      },
      ['Voir ma fin de mois', 'accueil', 'p-mc'],
      ['mediane', 'trajectoire'],
      '',
      bande
    ],
    [
      'calcul',
      'trajectoire',
      'trajectoire',
      'trajectoires?',
      'La route de ton solde, mois après mois, si rien ne change dans ta vie.',
      (M) => {
        const b = B().trajMin(M.traj, M.traj.months[0]);
        return (
          'Le point rouge est ton mois le plus bas : <b>' +
          P0(b.v) +
          '</b> ' +
          B()
            .deM(b.m)
            .replace(/^d(?:e |')/, 'en ') +
          '.'
        );
      },
      ['Voir ma trajectoire', 'cap', 'traj'],
      ['levier', 'hypothese'],
      '',
      route
    ],
    [
      'calcul',
      'levier',
      'levier',
      'leviers?',
      "Une décision qui fait bouger tout le reste : un forfait moins cher, une paye plus haute, une prime. Je les classe par ce qu'ils te rapportent.",
      (M) => {
        const p = window.PISTES.liste(M, NEO.T)
          .filter((x) => x.active && x.mois > 0)
          .sort((a, b) => b.mois * b.cert - a.mois * a.cert)[0];
        return p ? 'Le plus fort chez toi en ce moment : <b>' + e(p.nom || p.titre) + '</b>, ' + P0(p.mois) + ' de mieux chaque mois.' : '';
      },
      null,
      ['trajectoire', 'hypothese']
    ],
    [
      'calcul',
      'hypothese',
      'hypothèse',
      'hypothèses?',
      "Une chose que je suppose, parce que personne ne peut encore la savoir. Je l'écris toujours à côté du calcul, pour que tu puisses la changer.",
      null,
      ['Voir mes salaires prévus', 'cap', 'traj'],
      ['trajectoire', 'fourchette']
    ],
    [
      'calcul',
      'enveloppe',
      'enveloppe',
      'enveloppes?',
      'La somme que tu te donnes chaque mois pour un type de dépense. Une fois vide, tout ce que tu y ajoutes est pris ailleurs.',
      (M) => {
        const n = NEO.enveloppes(M);
        return 'Tu en as <b>' + B().plural(n.n, 'variable') + '</b>, pour <b>' + P(M.plan.env) + '</b> par mois en tout.';
      },
      ['Voir mes enveloppes', 'mois', 'env'],
      ['hors-enveloppe', 'plafond'],
      'budget par poste'
    ],
    [
      'calcul',
      'hors-enveloppe',
      'hors enveloppe',
      'hors[- ]enveloppes?|sans enveloppe',
      "Une dépense pour laquelle aucune enveloppe n'existe : rien n'était prévu pour elle.",
      (M) => {
        const h = B().horsEnveloppe(M, M.cur);
        return h.tot
          ? 'Ce mois-ci : <b>' + P(h.tot) + '</b>, surtout en ' + e(B().min1(h.L[0].c)) + '.'
          : 'Ce mois-ci : rien, tout avait une enveloppe.';
      },
      ['Voir mes enveloppes', 'mois', 'env'],
      ['enveloppe']
    ],
    [
      'calcul',
      'plafond',
      'plafond',
      'plafonds?',
      'Le maximum. Au-delà, ça ne monte plus : ni une aide, ni un intérêt, ni des frais, quand la loi en fixe un.',
      null,
      null,
      ['enveloppe', 'commission']
    ],
    [
      'calcul',
      'prorata',
      'prorata',
      'au prorata|prorata',
      'En proportion du temps passé : 3 mois sur 12 donnent un quart de la somme.',
      null,
      null,
      ['syntec']
    ],

    [
      'banque',
      'commission',
      "commission d'intervention",
      "commissions? d['’]interventions?",
      "Ce que ta banque te fait payer chaque fois qu'elle laisse passer un paiement alors qu'il n'y a plus assez sur ton compte.",
      (M) => {
        const f = frais(M);
        return f.totInterv ? "En 12 mois, elles t'ont coûté <b>" + P(f.totInterv) + '</b>.' : 'Aucune depuis 12 mois.';
      },
      ['Voir mes frais de banque', 'conseil', 'p4-frais'],
      ['incident', 'decouvert', 'rejet'],
      'commission|frais d intervention'
    ],
    [
      'banque',
      'rejet',
      'prélèvement rejeté',
      'prélèvements? rejetés?|rejets? de prélèvements?|frais de rejet',
      'La banque a refusé de payer un prélèvement parce que le compte était trop bas. Elle fait payer ce refus, et la facture reste à régler.',
      (M) => {
        const f = frais(M);
        return f.totRejet ? 'En 12 mois : <b>' + P(f.totRejet) + '</b> de frais de refus.' : 'Aucun depuis 12 mois.';
      },
      ['Voir mes frais de banque', 'conseil', 'p4-frais'],
      ['incident', 'prelevement', 'commission'],
      'rejet|rejete'
    ],
    [
      'banque',
      'incident',
      "frais d'incident",
      "frais d['’]incidents?(?: bancaires?)?",
      'Tout ce que la banque facture quand le compte est trop bas : commissions, prélèvements refusés, lettres.',
      (M) => {
        const f = frais(M);
        return f.totEvit ? 'En 12 mois : <b>' + P(f.totEvit) + '</b>. Ils se discutent : la lettre est prête.' : 'Aucun depuis 12 mois.';
      },
      ['Voir mes frais de banque', 'conseil', 'p4-frais'],
      ['commission', 'rejet', 'decouvert'],
      'incident|incident de paiement|incident bancaire|frais bancaires evitables'
    ],
    [
      'banque',
      'decouvert',
      'découvert',
      'découverts?',
      "Ton compte passe sous zéro, et tu dépenses alors l'argent de la banque. Elle te le fait payer.",
      (M) => {
        const T = NEO.T;
        let n = 0;
        while (n < T.auj && T.solde(T.auj - n) >= 0) n++;
        return n
          ? 'Ton compte est au-dessus de zéro depuis <b>' + B().plural(n, 'jour') + '</b>.'
          : 'Ton compte est sous zéro en ce moment.';
      },
      null,
      ['commission', 'incident'],
      'etre a decouvert|a decouvert'
    ],
    [
      'banque',
      'saisie',
      'saisie administrative',
      'saisies? administratives?',
      "Une administration à qui on doit de l'argent se fait payer directement sur le compte, par la banque.",
      null,
      ['Voir mes frais de banque', 'conseil', 'p4-frais'],
      ['incident'],
      'saisie|saisie sur compte|avis a tiers detenteur'
    ],
    [
      'banque',
      'echeance',
      'échéance',
      'échéances?|échéanciers?',
      "Le jour où une somme doit être payée. Un échéancier, c'est la liste de ces jours.",
      (M) => {
        const o = prochain(M, (x) => x.type === 'echeance' || x.type === 'dette');
        return o ? 'La prochaine : <b>' + P(o.montant) + '</b> le ' + jour(o.date) + ' (' + e(nomDe(o)) + ').' : '';
      },
      ['Voir ce qui arrive', 'avenir', 'next'],
      ['prelevement'],
      'echeancier|date d echeance'
    ],
    [
      'banque',
      'prelevement',
      'prélèvement',
      '',
      "Un paiement qu'une société vient chercher toute seule sur ton compte, parce que tu l'as autorisée une fois.",
      (M) => {
        const o = prochain(M, (x) => x.type === 'fixe');
        return o ? 'Le prochain : <b>' + e(nomDe(o)) + '</b>, ' + P(o.montant) + ' le ' + jour(o.date) + '.' : '';
      },
      ['Voir mes prélèvements', 'mois', 'fixes'],
      ['virement', 'rejet'],
      'prelevement automatique|prlv|prlv sepa|sepa|prelevement sepa'
    ],
    [
      'banque',
      'virement',
      'virement',
      '',
      "De l'argent envoyé d'un compte à un autre. C'est celui qui paie qui le décide ; pour un prélèvement, c'est celui qui encaisse.",
      (M) => {
        const o = NEO.base(M)
          .L.filter((x) => x.type === 'virement' && x.v > 0)
          .pop();
        return o ? 'Le dernier reçu : <b>' + P(o.v) + '</b>, ' + e(o.nom) + ', le ' + jour(o.date) + '.' : '';
      },
      null,
      ['prelevement', 'rib'],
      'vir|vir sepa|virement sepa|virement bancaire'
    ],
    [
      'banque',
      'rib',
      'RIB',
      '',
      "L'adresse de ton compte, avec son numéro, l'IBAN. Tu la donnes pour recevoir de l'argent ou pour autoriser un prélèvement. Elle ne montre pas ce qu'il y a sur ton compte.",
      null,
      null,
      ['virement', 'prelevement'],
      'iban|numero de compte|rib iban'
    ],
    [
      'banque',
      'sans-contact',
      'paiement sans contact',
      '',
      "Un paiement en posant ta carte ou ton téléphone sur l'appareil, sans taper de code. Avec la carte, au-dessus de 50 €, il faut le taper. Sur un relevé, il est souvent écrit « PSC ».",
      (M) => {
        const o = M.ops.filter((x) => x.montant < 0 && /sans contact|\bPSC\b/i.test(x.libelle + ' ' + (x.note || ''))).pop();
        return (
          (o ? 'le dernier que je connais : <b>' + P(-o.montant) + '</b>, le ' + jour(o.date) + '. Ta' : 'ta') +
          ' banque ne dit pas toujours lesquels le sont, donc je ne peux pas en faire le total.'
        );
      },
      null,
      ['terminal', 'prelevement'],
      'psc|sans contact|paiement psc|cb sans contact'
    ],
    [
      'banque',
      'terminal',
      'terminal de paiement',
      '',
      "L'appareil, ou le site, qui encaisse la carte pour un petit commerçant : SumUp, Zettle, PayPlug… Son nom passe devant sur ton relevé : le vrai vendeur, c'est ce qui est écrit après.",
      (M) => {
        const L = M.ops.filter((x) => x.montant < 0 && /\b(?:SUMUP|ZETTLE|IZETTLE|PAYPLUG|STRIPE)\b/i.test(x.libelle)),
          o = L[L.length - 1];
        return o ? 'Le dernier : <b>' + P(-o.montant) + '</b>, « ' + e(o.libelle) + ' », le ' + jour(o.date) + '.' : '';
      },
      null,
      ['sans-contact', 'virement'],
      'sumup|sum up|zettle|izettle|payplug|stripe|terminal|tpe'
    ],
    [
      'banque',
      'agios',
      'agios',
      'agios?',
      "Les intérêts que la banque prend quand ton compte est sous zéro. Plus c'est bas et plus ça dure, plus ils montent.",
      null,
      ['Voir mes frais de banque', 'conseil', 'p4-frais'],
      ['decouvert', 'commission'],
      'interets debiteurs|interets de decouvert'
    ],
    [
      'banque',
      'releve',
      'relevé de compte',
      '',
      "La liste officielle de tout ce qui est entré et sorti de ton compte, faite par ta banque. C'est elle qui a raison en cas de doute.",
      (M) =>
        'Les tiens sont lus et vérifiés au centime : <b>' +
        String(M.ops.length).replace(/(\d)(?=(\d{3})+$)/g, '$1\u202f') +
        ' opérations</b>.',
      ['Voir toutes mes opérations', 'ops', 'opmois'],
      ['prelevement'],
      'releve|releve bancaire'
    ],

    [
      'paye',
      'brut',
      'brut',
      'bruts?',
      "Ton salaire avant qu'on retire les cotisations. C'est le chiffre écrit sur ton contrat, pas celui qui arrive sur ton compte.",
      (M) => {
        const k = contrat(M).brut_embauche,
          p = paye(M),
          f = fichePaye(),
          neuf = f && Math.abs(B().n(f.base) - k) >= 1;
        return k && p
          ? 'Ton contrat dit <b>' +
              P(k) +
              '</b> brut' +
              (neuf ? " à l'embauche. Il suit le SMIC : ta fiche " + B().deM(f.mois) + ' dit <b>' + P(B().n(f.base)) + '</b>' : '') +
              '. Ta dernière paye versée : <b>' +
              P(p.v) +
              '</b>.'
          : '';
      },
      null,
      ['net', 'cotisations', 'smic'],
      'salaire brut|le brut et le net|brut et net|la difference entre brut et net|difference entre brut et net|difference entre le brut et le net',
      partage
    ],
    [
      'paye',
      'net',
      'net',
      'nets?',
      "Ce qui arrive vraiment sur ton compte, une fois les cotisations et l'impôt retirés. Partout dans cette page, « net » veut dire ça.",
      (M) => {
        const p = paye(M);
        return p ? 'Ta dernière paye : <b>' + P(p.v) + '</b> net, le ' + jour(p.d) + '.' : '';
      },
      null,
      ['brut', 'cotisations'],
      'salaire net|net a payer|net imposable',
      partage
    ],
    [
      'paye',
      'cotisations',
      'cotisations',
      'cotisations(?! (?:de|du) (?:carte|compte))',
      'Ce qui est retiré de ta paye pour la santé, la retraite et le chômage. Une partie est payée par ton employeur, en plus.',
      (M) => {
        const k = contrat(M).brut_embauche,
          p = entiere(M),
          f = fichePaye();
        if (f && f.cotisations != null)
          return 'Sur ta fiche ' + B().deM(f.mois) + ' : <b>' + P(B().n(f.cotisations)) + '</b>. Un apprenti en paye très peu.';
        return k && p && k > p.v
          ? 'Sur ta paye du ' + jour(p.d) + ' : <b>' + P(k - p.v) + '</b> retirés. Un apprenti en paye très peu.'
          : '';
      },
      null,
      ['brut', 'net', 'exonere'],
      'cotisation|cotisations sociales|charges sociales'
    ],
    [
      'paye',
      'exonere',
      'exonéré',
      'exonérée?s?|exonérations?',
      "Dispensé. Sur cette somme, il n'y a pas d'impôt, ou pas de cotisations, à payer.",
      null,
      null,
      ['cotisations', 'net'],
      'exoneration'
    ],
    [
      'paye',
      'smic',
      'SMIC',
      'smic',
      "Le salaire le plus bas autorisé par la loi. La paye d'un apprenti en est un pourcentage : quand il monte, elle monte.",
      (M) => {
        const m = mesure('smic'),
          t = contrat(M).taux;
        return (m ? 'En ce moment : <b>' + m + '</b> brut par mois.' : '') + (t ? ' Ton contrat : <b>' + e(t) + '</b>.' : '');
      },
      null,
      ['brut', 'position'],
      'salaire minimum'
    ],
    [
      'paye',
      'syntec',
      'Syntec',
      'syntec',
      "Les règles communes aux salariés de l'informatique et du conseil : salaires minimum, congés, primes. Elles s'ajoutent à la loi.",
      () => maj(B().PERSO.employeur || 'ton employeur') + ' doit les appliquer, à toi aussi.',
      null,
      ['convention', 'position', 'etam'],
      'la convention syntec'
    ],
    [
      'paye',
      'convention',
      'convention collective',
      'conventions? collectives?',
      'Les règles propres à un métier, signées par les syndicats et les patrons. Elles ajoutent des droits à ceux de la loi.',
      () => 'La tienne : <b>Syntec</b>.',
      null,
      ['syntec', 'position'],
      'convention|idcc'
    ],
    [
      'paye',
      'etam',
      'ETAM',
      'etam',
      'Employés, techniciens et agents de maîtrise. Ce sont tous les salariés qui ne sont pas cadres.',
      null,
      null,
      ['position', 'syntec']
    ],
    [
      'paye',
      'position',
      'position',
      'positions? syntec|positions? [123][.,]\\d',
      'Ta case dans la grille des salaires de ton métier : plus elle est haute, plus ton salaire minimum est haut.',
      () => 'Elle est écrite sur ta fiche de paye, à la ligne « position » ou « coefficient ».',
      null,
      ['syntec', 'etam', 'smic'],
      'position syntec|coefficient'
    ],
    [
      'paye',
      'recommandation',
      'recommandation patronale',
      'recommandations? patronales?|recommandation de la fédération',
      "Un conseil que le syndicat des patrons donne à ses entreprises. Celles qui en sont membres le suivent ; ce n'est pas une loi.",
      null,
      null,
      ['syntec', 'convention']
    ],
    [
      'paye',
      'cerfa',
      'CERFA',
      'cerfa',
      "Un formulaire officiel de l'État. Ici, c'est ton contrat d'apprentissage.",
      null,
      null,
      ['exclusivite'],
      'formulaire cerfa'
    ],
    [
      'paye',
      'exclusivite',
      "clause d'exclusivité",
      "clauses? d['’]exclusivité",
      "Une ligne du contrat qui interdit d'avoir un autre travail payé à côté.",
      (M) => {
        const t = contrat(M).exclusivite;
        return t ? 'Le tien : ' + e(B().min1(t)).replace(/\bcerfa\b/i, 'contrat') + '.' : '';
      },
      null,
      ['loyaute', 'cerfa'],
      'exclusivite'
    ],
    [
      'paye',
      'loyaute',
      'obligation de loyauté',
      'obligation de loyauté',
      "Même si rien n'est écrit, un salarié ne doit ni concurrencer son employeur, ni lui nuire.",
      null,
      null,
      ['exclusivite'],
      'loyaute'
    ],
    [
      'paye',
      'participation',
      'participation',
      "accords? de participation|participation(?=,? (?:ou d['’])?intéressement)",
      "Une part des bénéfices que l'entreprise partage avec ses salariés, apprentis compris.",
      null,
      null,
      ['interessement', 'abondement'],
      'la participation de l entreprise|accord de participation'
    ],
    [
      'paye',
      'interessement',
      'intéressement',
      'intéressements?',
      "Une prime versée à tous quand l'entreprise atteint un but fixé à l'avance.",
      null,
      null,
      ['participation', 'abondement']
    ],
    [
      'paye',
      'abondement',
      'abondement',
      'abondements?',
      "L'argent que ton employeur ajoute quand tu en mets de côté dans l'épargne de l'entreprise.",
      null,
      null,
      ['participation', 'interessement']
    ],
    [
      'paye',
      'solde-compte',
      'solde de tout compte',
      'soldes? de tout compte',
      "Tout ce que l'employeur te doit le dernier jour du contrat : dernière paye, congés non pris, primes.",
      (M) => (contrat(M).fin ? 'Ton contrat finit le <b>' + jour(contrat(M).fin) + ' ' + contrat(M).fin.slice(0, 4) + '</b>.' : ''),
      null,
      ['brut', 'prorata']
    ],

    [
      'aides',
      'apl',
      'APL',
      'apl',
      'Une aide de la CAF qui paye une partie du loyer. Elle dépend du logement et de ce que tu gagnes.',
      null,
      null,
      ['mobili', 'prime-activite'],
      'aide au logement|aides au logement'
    ],
    [
      'aides',
      'mobili',
      'Mobili-Jeune',
      'mobili[- ]jeunes?',
      'Une aide au loyer pour les moins de 30 ans en alternance, donnée par Action Logement.',
      (M) => {
        const p = window.PISTES.trouver(M, 'mobili-jeune');
        return p && p.active && p.mois > 0 ? "Pour toi : jusqu'à <b>" + P0(p.mois) + '</b> par mois une fois le bail à ton nom.' : '';
      },
      null,
      ['action-logement', 'apl'],
      'mobilijeune'
    ],
    [
      'aides',
      'action-logement',
      'Action Logement',
      'action logement',
      'Un organisme payé par les entreprises pour aider leurs salariés à se loger.',
      null,
      null,
      ['mobili']
    ],
    [
      'aides',
      'prime-activite',
      "prime d'activité",
      "primes? d['’]activité",
      'Une aide de la CAF qui complète les petits salaires, chaque mois.',
      null,
      null,
      ['apl', 'smic']
    ],
    [
      'aides',
      'quotient',
      'quotient familial',
      'quotient familial',
      "Les revenus de ton foyer divisés par son nombre de parts. Beaucoup d'aides s'en servent pour décider.",
      null,
      null,
      ['apl']
    ],
    [
      'aides',
      'ladom',
      'LADOM',
      'ladom',
      "L'agence de l'État qui aide les habitants d'outre-mer à voyager pour se former ou trouver un travail.",
      null,
      null,
      ['drom']
    ],
    [
      'aides',
      'drom',
      'DROM',
      'drom',
      "Les départements et régions d'outre-mer. Ce sont la Guadeloupe, la Martinique, la Guyane, La Réunion et Mayotte.",
      null,
      null,
      ['ladom']
    ],
    [
      'aides',
      'micro',
      'micro-entreprise',
      'micro-entreprises?',
      'La façon la plus simple de vendre un travail à son compte : tu déclares ce que tu encaisses, et tu en payes un pourcentage.',
      null,
      null,
      ['bnc', 'acre'],
      'micro entreprise|auto entrepreneur|autoentrepreneur|microentreprise'
    ],
    [
      'aides',
      'acre',
      'ACRE',
      'acre',
      'Une réduction des premières cotisations quand on crée sa micro-entreprise. Elle se demande au début.',
      null,
      null,
      ['micro', 'cotisations']
    ],
    [
      'aides',
      'bnc',
      'BNC',
      'bnc',
      "Bénéfices non commerciaux. C'est la case des impôts pour un service intellectuel vendu à son compte, comme le développement.",
      null,
      null,
      ['micro'],
      'benefices non commerciaux'
    ],

    [
      'epargne',
      'coussin',
      'coussin',
      'coussins?(?! de)',
      "L'argent que tu gardes pour les coups durs, sans y toucher : panne, facture oubliée, mois difficile.",
      (M) => 'Un mois normal te coûte <b>' + P0(B().moisNormal(M)) + "</b> : c'est la taille d'un premier coussin.",
      ['Voir où je vais', 'cap', 'cap'],
      ['livret-a', 'lep'],
      'coussin de securite|fonds d urgence|epargne de precaution|matelas'
    ],
    [
      'epargne',
      'livret-a',
      'Livret A',
      "livrets? a(?![-\\w’'])",
      "Un livret sans impôt et sans risque. L'argent se retire quand tu veux. L'État fixe son taux, le même dans toutes les banques.",
      () => (mesure('livret-a') ? 'Il rapporte <b>' + mesure('livret-a') + '</b> par an en ce moment.' : ''),
      null,
      ['lep', 'livret-jeune', 'inflation']
    ],
    [
      'epargne',
      'lep',
      'LEP',
      'lep',
      "Le livret d'épargne populaire. Comme le Livret A, mais mieux payé, et réservé aux revenus modestes.",
      () => (mesure('lep') ? 'Il rapporte <b>' + mesure('lep') + '</b> par an en ce moment.' : ''),
      null,
      ['livret-a', 'livret-jeune'],
      'livret d epargne populaire|livret epargne populaire'
    ],
    [
      'epargne',
      'livret-jeune',
      'Livret Jeune',
      'livrets? jeunes?',
      'Un livret sans impôt réservé aux 12-25 ans. Chaque banque fixe son taux : il vaut la peine de comparer.',
      null,
      null,
      ['livret-a', 'lep']
    ],
    [
      'epargne',
      'inflation',
      'inflation',
      'inflation',
      'La hausse des prix. Avec la même somme, tu achètes un peu moins.',
      () => (mesure('prix-guadeloupe') ? 'En Guadeloupe : <b>+' + mesure('prix-guadeloupe') + '</b> en un an.' : ''),
      null,
      ['livret-a', 'insee'],
      'la hausse des prix'
    ],
    [
      'epargne',
      'bce',
      'BCE',
      'bce|banque centrale européenne',
      'La Banque centrale européenne. Elle fixe le taux auquel les banques empruntent ; les livrets et les crédits suivent.',
      () => (mesure('bce') ? 'Son taux en ce moment : <b>' + mesure('bce') + '</b>.' : ''),
      null,
      ['livret-a', 'inflation'],
      'banque centrale|banque centrale europeenne'
    ],

    [
      'contrats',
      'engagement',
      'engagement',
      'engagements?(?! de)',
      'La durée pendant laquelle tu ne peux pas partir sans payer. Après, tu pars quand tu veux.',
      (M) => {
        const d = A4()
          .toutesDates(M)
          .find((x) => /engagement/i.test(x.texte));
        return d ? e(d.texte) + ' : <b>' + jour(d.date) + ' ' + d.date.slice(0, 4) + '</b>.' : '';
      },
      null,
      ['preavis', 'retractation'],
      'duree d engagement|sans engagement'
    ],
    [
      'contrats',
      'preavis',
      'préavis',
      'préavis',
      "Le temps qui passe entre le jour où tu préviens que tu pars et le jour où ça s'arrête vraiment.",
      null,
      null,
      ['engagement', 'caution']
    ],
    [
      'contrats',
      'retractation',
      'rétractation',
      'rétractations?',
      "Le droit de changer d'avis après un achat ou un contrat fait à distance, pendant quelques jours.",
      null,
      null,
      ['engagement'],
      'droit de retractation'
    ],
    [
      'contrats',
      'franchise',
      'franchise',
      'franchises?(?! en base)',
      "La part des réparations que l'assurance te laisse payer. Plus elle est haute, moins l'assurance coûte chaque mois.",
      null,
      null,
      ['plafond'],
      'franchise d assurance'
    ],
    [
      'contrats',
      'caution',
      'dépôt de garantie',
      'dépôts? de garantie',
      "La somme donnée en entrant dans un logement, souvent appelée caution. Le propriétaire la rend à la fin, moins ce qu'il prouve avoir dû réparer.",
      null,
      null,
      ['quittance', 'conciliateur'],
      'caution|la caution'
    ],
    [
      'contrats',
      'quittance',
      'quittance',
      'quittances?',
      'Le papier du propriétaire qui prouve que ton loyer a été payé. Il est gratuit : il suffit de le demander.',
      null,
      null,
      ['caution', 'apl'],
      'quittance de loyer'
    ],
    [
      'contrats',
      'conciliateur',
      'conciliateur',
      'conciliateurs?(?: de justice)?',
      "Une personne bénévole, nommée par la justice, qui aide deux personnes à se mettre d'accord. C'est gratuit.",
      null,
      null,
      ['caution'],
      'conciliateur de justice'
    ],
    [
      'contrats',
      'arcep',
      'Arcep',
      'arcep',
      "Le gendarme des téléphones et d'Internet en France. Il surveille les opérateurs et publie leurs règles.",
      null,
      null,
      ['engagement']
    ],

    [
      'page',
      'jeton',
      'jeton',
      'jetons?',
      'Un long code secret qui ouvre ta page, comme une clé. Il est rangé dans cet appareil et nulle part ailleurs.',
      null,
      null,
      ['depot', 'github'],
      'jeton github|token'
    ],
    [
      'page',
      'depot',
      'dépôt privé',
      'dépôts?(?: github)? privés?|(?:ton|le) dépôt(?! de| d)',
      "L'endroit fermé, chez GitHub, où sont rangées tes données. Il faut ton jeton pour l'ouvrir.",
      null,
      null,
      ['jeton', 'github'],
      'depot|depot github'
    ],
    [
      'page',
      'github',
      'GitHub',
      'github',
      'Un site où les développeurs rangent leurs fichiers. Il garde ta page et, dans un coin fermé, tes données.',
      null,
      null,
      ['depot', 'jeton']
    ],
    [
      'page',
      'moteur',
      'moteur de la page',
      'moteurs? de (?:la|ta) page|deuxième moteur|deux moteurs',
      "Le programme qui fait tous les calculs. Un deuxième, écrit à part, refait les mêmes. Si les deux ne sont pas d'accord, je te le dis.",
      null,
      ['Voir la vérification', 'accueil', 'p4-audit'],
      ['releve'],
      'moteur|le moteur'
    ],
    [
      'page',
      'widget',
      'widget',
      'widgets?',
      "Un petit cadre posé sur l'écran d'accueil de ton iPhone, qui montre tes chiffres sans ouvrir la page.",
      null,
      ["Voir comment l'installer", 'agent', 'p5-iphone'],
      ['jeton']
    ],
    [
      'page',
      'insee',
      'Insee',
      'insee',
      "L'organisme public qui mesure les prix, les salaires et la population en France.",
      null,
      null,
      ['inflation']
    ]
  ].map((x) => ({
    g: x[0],
    id: x[1],
    mot: x[2],
    re: x[3],
    def: x[4],
    toi: x[5],
    va: x[6],
    voisins: x[7] || [],
    dit: [NEO.plat(x[2]).trim()].concat(x[8] ? x[8].split('|') : []),
    dessin: x[9]
  }));
  const PAR = {};
  L.forEach((x) => (PAR[x.id] = x));

  /* ---------- souligner la première fois, dans chaque carte ---------- */
  const VUS = L.filter((x) => x.re),
    LETTRE = 'A-Za-z0-9À-ÖØ-öø-ÿœŒ',
    RE = new RegExp('(^|[^' + LETTRE + '])(?:(' + VUS.map((x) => x.re).join(')|(') + '))(?![' + LETTRE + '])', 'i'),
    ABRI =
      'button,a,summary,label,select,textarea,svg,h1,h2,h3,h4,pre,code,[data-act],[role=button],[role=slider],[role=switch],[role=tab],[role=status],[aria-live],[contenteditable],.gl,.n-m,.n-cache,.u-sr,.gl-non',
    PHRASE = 'p,small,.n-note';
  const sus = () => (A().REG ? A().REG.get('mots_sus', {}) : {}) || {};
  function poser(z) {
    if (!z || !NEO.M) return 0;
    const connus = sus(),
      vus = {};
    z.querySelectorAll('.gl').forEach((x) => (vus[x.dataset.m] = 1));
    const w = document.createTreeWalker(z, NodeFilter.SHOW_TEXT, null, false),
      T = [];
    let n;
    while ((n = w.nextNode())) if (n.data.length > 2 && RE.test(n.data)) T.push(n);
    let k = 0;
    T.forEach((t) => {
      const p = t.parentElement;
      if (!p || !p.closest(PHRASE) || p.closest(ABRI)) return;
      let reste = t,
        m,
        de = 0;
      while ((m = RE.exec(reste.data.slice(de)))) {
        const x = VUS[m.findIndex((v, i) => i > 1 && v !== undefined) - 2],
          a = de + m.index + m[1].length,
          mot = m[0].slice(m[1].length);
        if (vus[x.id] || connus[x.id]) {
          de = a + mot.length;
          continue;
        }
        vus[x.id] = 1;
        const milieu = reste.splitText(a),
          suite = milieu.splitText(mot.length),
          s = document.createElement('dfn'); // « span » a déjà un style dans plusieurs cartes
        s.className = 'gl';
        s.dataset.act = 'mot';
        s.dataset.m = x.id;
        s.tabIndex = 0;
        s.setAttribute('role', 'button');
        s.setAttribute('aria-label', mot + ' : que veut dire ce mot ?');
        milieu.parentNode.insertBefore(s, milieu);
        s.appendChild(milieu);
        k++;
        reste = suite;
        de = 0;
      }
    });
    return k;
  }
  function retirer(id) {
    document.querySelectorAll('.gl[data-m="' + id + '"]').forEach((s) => {
      const p = s.parentNode;
      while (s.firstChild) p.insertBefore(s.firstChild, s);
      p.removeChild(s);
      p.normalize();
    });
  }

  /* ---------- la fiche d'un mot, et la liste ---------- */
  const chez = (x) => {
    if (!x.toi || !NEO.M) return '';
    try {
      return x.toi(NEO.M) || '';
    } catch (z) {
      return '';
    }
  };
  function fiche(x) {
    const t = chez(x),
      s = !!sus()[x.id];
    let d = '';
    try {
      d = x.dessin && t ? x.dessin(NEO.M) : '';
    } catch (z) {}
    return (
      '<p class="d-phrase gl-non">' +
      NEO.texte(x.def) +
      '</p>' +
      (t ? '<div class="d-carte gl-toi"><h3>Chez toi</h3><p class="gl-non">' + t + '</p>' + d + '</div>' : '') +
      '<div class="d-boutons">' +
      (x.va
        ? '<button type="button" class="d-bt fort" data-act="dossier" data-v="' +
          x.va[1] +
          '" data-ancre="' +
          x.va[2] +
          '">' +
          x.va[0] +
          '</button>'
        : '') +
      (x.re
        ? '<button type="button" class="d-bt" data-act="mot-su" data-m="' +
          x.id +
          '" aria-pressed="' +
          s +
          '">' +
          (s ? 'Le souligner de nouveau' : 'Je connais ce mot') +
          '</button>'
        : '') +
      '</div><h3>Les mots voisins</h3><div class="n-liste">' +
      x.voisins.map((v) => ligne(PAR[v])).join('') +
      NEO.ligne('Tous les mots de la page', '', {sous: B().plural(L.length, 'mot') + ', rangés par sujet', act: 'mots'}) +
      '</div>'
    );
  }
  // la première phrase de l'explication, terminée proprement
  const bref = (x) => x.def.split(/[.:] /)[0].replace(/[\s.:;,]+$/, '') + '.';
  const ligne = (x) => NEO.ligne(maj(x.mot), '', {sous: e(bref(x)), act: 'mot', data: ' data-m="' + x.id + '"'});
  function ouvrir(id) {
    const x = PAR[id];
    if (!x) return;
    NEO.feuille({id: 'mot-' + id, titre: maj(x.mot), html: fiche(x)});
  }
  function liste(q) {
    const s = NEO.plat(q || '').trim(),
      ok = (x) => !s || (' ' + x.dit.join(' ') + ' ' + NEO.plat(x.def)).indexOf(s) >= 0;
    const h = Object.keys(G)
      .map((g) => {
        const X = L.filter((x) => x.g === g && ok(x)).sort((a, b) => a.mot.localeCompare(b.mot, 'fr'));
        return X.length ? '<h3>' + G[g] + '</h3><div class="n-liste">' + X.map(ligne).join('') + '</div>' : '';
      })
      .join('');
    return h || '<p class="n-note">Aucun mot ne correspond. Demande-le à ton agent : « c\'est quoi… ? »</p>';
  }
  function tous() {
    NEO.feuille({
      id: 'mots',
      titre: 'Les mots de la page',
      html:
        '<p class="n-note gl-non">Un mot souligné en pointillés se touche : il s\'explique, avec tes chiffres à toi. Ceux que tu connais ne sont plus soulignés.</p>' +
        '<input type="search" class="gl-ch" placeholder="Chercher un mot" aria-label="Chercher un mot" autocomplete="off" enterkeyhint="search"><div class="gl-l">' +
        liste('') +
        '</div>',
      apres: (c) => {
        const i = c.querySelector('.gl-ch');
        i.oninput = () => (c.querySelector('.gl-l').innerHTML = liste(i.value));
      }
    });
  }
  Object.assign(NEO.ACTES, {
    mot: (b) => ouvrir(b.dataset.m),
    mots: tous,
    'mot-su': (b) => {
      const id = b.dataset.m,
        R = A().REG,
        S = Object.assign({}, sus()),
        su = !S[id];
      if (su) {
        S[id] = NEO.M.today;
        retirer(id);
      } else delete S[id];
      R.set('mots_sus', S);
      b.setAttribute('aria-pressed', String(su));
      b.textContent = su ? 'Le souligner de nouveau' : 'Je connais ce mot';
      B().toast(su ? 'Noté : « ' + PAR[id].mot + ' » ne sera plus souligné.' : 'Il sera souligné de nouveau.');
    }
  });
  document.addEventListener('keydown', (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.classList.contains('gl')) {
      ev.preventDefault();
      ev.target.click();
    }
  });

  /* ---------- « c'est quoi une médiane ? » ---------- */
  const AVANT =
      /^ (?:(?:et|mais|dis moi|euh|au fait|alors) )*(?:c est quoi|c quoi|cest quoi|c koi|(?:que|qu est ce que) (?:veut dire|signifie|veulent dire|signifient)|qu est ce qu(?: e| est| un| une)?(?: c est qu| c est)?|qu est ce que(?: c est)?(?: que)?|(?:ca |cela )?(?:veut dire|signifie) quoi|definition|definis(?: moi)?|definir|explique(?: moi)?(?: ce que veut dire)?|(?:c est quoi |quel est )?le sens de|kesako) (?:(?:que |le mot |du mot |le terme )?(?:un |une |le |la |les |l |des |de la |de l |de |du |d |ce |cette )?)*/,
    APRES = / (?:(?:ca |cela )?(?:veut dire|signifie) quoi|c est quoi|c quoi|kesako|definition|c est a dire) $/,
    ART = /^(?:un |une |le |la |les |l |des |du |de la |de l |ta |ton |tes |mon |ma |mes )/;
  const connu = (t) => {
    const s = t.trim().replace(ART, '').trim(),
      nu = s.replace(/s( |$)/g, '$1');
    return s ? L.find((x) => x.dit.some((d) => d === s || d.replace(/s( |$)/g, '$1') === nu)) || null : null;
  };
  const cadre = (q, s0, x) => ({
    q,
    s0,
    m: 'mot',
    mot: x.id,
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
  });
  // combien on peut y mettre au plus : un chiffre officiel, avec sa page et sa date
  const PLAFONDS = {'livret-a': 22950, lep: 10000, 'livret-jeune': 1600},
    PAGE_PLAFONDS = 'https://www.economie.gouv.fr/particuliers/livrets-epargne-taux-conditions',
    LIVRET = '(livrets? a|lep|livrets? d epargne populaires?|livrets? jeunes?)',
    DIT_PLAFOND = new RegExp(
      ' (?:plafonds?|maximum|max|limite)(?: (?:de|d|des|du|la|le|un|mon|sur|pour|versements?|depots?))* ' +
        LIVRET +
        ' | combien (?:d argent )?(?:je peux|on peut|peut on|puis je|j ai le droit de) (?:mettre|verser|placer|deposer|epargner|garder)(?: au (?:max|maximum|plus)| d argent)* (?:sur|dans) (?:un |le |mon |ton )?' +
        LIVRET +
        ' '
    );
  function lire(s0, q) {
    // « combien sans contact », « je peux payer sans contact ? » : ce n'est pas un commerçant à chercher
    if (
      /^ (?:(?:combien |j ai |je |on |mes |les |mon |peux |peut |paye |paie |payer |depense |paiements? |achats? |depenses? |en |par )+)?sans contact $/.test(
        s0
      ) &&
      PAR['sans-contact']
    )
      return cadre(q, s0, PAR['sans-contact']);
    const p = DIT_PLAFOND.exec(s0),
      l = p && connu(p[1] || p[2]);
    if (l && PLAFONDS[l.id]) return Object.assign(cadre(q, s0, l), {plafond: 1});
    const a = AVANT.exec(s0),
      b = !a && APRES.exec(s0);
    if (!a && !b) return null;
    const x = connu(a ? s0.slice(a[0].length) : s0.slice(0, b.index));
    return x ? cadre(q, s0, x) : null;
  }
  // un mot tout seul, que rien d'autre n'a compris
  function secours(s0, q) {
    const x = connu(s0);
    return x ? cadre(q, s0, x) : null;
  }
  if (C) {
    C.REP.mot = (c) => {
      const x = PAR[c.mot],
        t = chez(x);
      if (c.plafond)
        return {
          gros: PLAFONDS[x.id],
          phrase: 'Tu peux verser <b>' + P0(PLAFONDS[x.id]) + '</b> au plus sur un ' + e(x.mot) + '. Les intérêts, eux, peuvent dépasser.',
          notes: t ? [t] : [],
          act: ['Lire la page officielle', 'g-source', ' data-u="' + PAGE_PLAFONDS + '"'],
          suites: ["C'est quoi « " + x.mot + ' » ?']
            .map((d) => [d, cadre(c.q, c.s0, x)])
            .concat(
              x.voisins
                .filter((v) => PLAFONDS[v])
                .map((v) => ['Et pour le ' + PAR[v].mot + ' ?', Object.assign(cadre(c.q, c.s0, PAR[v]), {plafond: 1})])
            ),
          source: "Ministère de l'Économie, page du 18 septembre 2026, relue le 23 décembre 2026.",
          ops: [],
          n: 0
        };
      return {
        gros: null,
        court: maj(x.mot),
        phrase: '<b>' + maj(e(x.mot)) + '</b> : ' + NEO.texte(B().min1(x.def)),
        notes: t ? ['Chez toi : ' + t] : [],
        act: x.va
          ? [x.va[0], 'dossier', ' data-v="' + x.va[1] + '" data-ancre="' + x.va[2] + '"']
          : ['Voir les mots voisins', 'mot', ' data-m="' + x.id + '"'],
        suites: x.voisins.slice(0, 3).map((v) => ["C'est quoi « " + PAR[v].mot + ' » ?', cadre(c.q, c.s0, PAR[v])]),
        ops: [],
        n: 0
      };
    };
  }
  if (NEO.trouvables)
    NEO.trouvables.push((M, plus) => {
      plus('mot', 'Les mots de la page', 'Dictionnaire', tous, {
        m: 'glossaire dictionnaire definition vocabulaire mots compliques lexique',
        d: 'Chaque mot compliqué, expliqué avec tes chiffres.',
        w: 9
      });
      L.forEach((x) =>
        plus('mot', maj(x.mot), 'Que veut dire ce mot ?', () => ouvrir(x.id), {m: x.dit.join(' ') + ' definition mot', d: x.def, w: 1})
      );
    });
  const nom = (c) => (c.plafond ? 'Plafond · ' : 'Le mot · ') + maj(PAR[c.mot].mot);
  NEO.mots = {
    poser,
    ouvrir,
    tous,
    lire,
    secours,
    L,
    chez: (id) => chez(PAR[id]),
    sait: (c) => c.m === 'mot' && !!PAR[c.mot],
    nom,
    compris: (c) => [{r: 'fixe', nom: nom(c)}],
    choix: () => []
  };
})();
