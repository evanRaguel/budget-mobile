'use strict';
/* Les réponses qui manquaient, demandées en vrai :
   « pourquoi mon paiement n'est pas encore là ? », « mon opérateur est déjà passé ce mois-ci ? », « pourquoi mon solde a baissé ? »,
   « je veux changer mon budget courses ». Et quelques phrases entières ramenées à la question qu'elles posent. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    A = NEO && NEO.autrement;
  if (!A || !C) return;
  const {R, cadre, connu} = A.outils,
    B = () => window.BUDGET,
    M = () => NEO.M,
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    e = (s) => B().esc(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    dem = (q) => C.comprendre(q, null, {}),
    suites = (L) => L.map((x) => [x[0], dem(x[1] || x[0])]).filter((x) => x[1]);

  /* ---------- « pourquoi mon paiement n'est pas encore là ? » ---------- */
  // le premier et le deuxième jour ouvré après un achat : ta banque débite une carte à ce moment-là, jamais le jour même
  const debits = (iso) => {
    const b = B(),
      un = b.ouvreDes(b.addDays(iso, 1));
    return [un, b.ouvreDes(b.addDays(un, 1))];
  };
  C.REP.pasencore = (c) => {
    const b = B(),
      m = M(),
      jour = c.per[0] && c.per[0].jour ? c.per[0].a : m.today,
      [un, deux] = debits(jour),
      dit = (iso) => (iso === m.today ? "aujourd'hui" : iso === b.addDays(m.today, 1) ? 'demain' : 'le ' + b.fjj(iso)),
      retard = deux < m.today,
      d = m.ops.filter((o) => o.montant && !o.interne && o.date <= m.today).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
    return {
      gros: 0,
      court: retard ? 'à vérifier' : '1 à 2 jours ouvrés',
      phrase: retard
        ? 'Il devrait déjà être là : un paiement par carte met <b>1 à 2 jours ouvrés</b>, et ' +
          (c.per[0] ? 'le ' + b.fj(jour) : 'cet achat') +
          ' est plus vieux que ça.'
        : "C'est normal : ta banque met <b>1 à 2 jours ouvrés</b> à débiter une carte. Un achat " +
          (jour === m.today ? "d'aujourd'hui" : jour === b.addDays(m.today, -1) ? "d'hier" : 'du ' + b.fj(jour)) +
          ' arrive ici ' +
          dit(un) +
          ' ou ' +
          dit(deux) +
          '.',
      notes: [
        "Tu n'es pas obligé d'attendre : note-le, ton budget en tient compte tout de suite, et je ne le compte jamais deux fois.",
        m.vieux
          ? ''
          : 'Dernières nouvelles de ta banque : le ' +
            b.fj(m.vuLe) +
            (d
              ? '. La dernière ligne que je connais : ' +
                e(d.libelle || d.precision || '') +
                ', ' +
                P(Math.abs(d.montant)) +
                ', le ' +
                b.fj(d.date) +
                '.'
              : '.')
      ].filter(Boolean),
      act: ['Le noter maintenant', 'ph-ouvrir', 'data-t=""'],
      suites: suites([['Mes derniers paiements'], ['Mes chiffres sont à jour ?', "c'est à jour ?"]]),
      ops: [],
      n: 0,
      prevu: 0
    };
  };

  /* ---------- « qu'est-ce qui n'est pas encore débité ? », « pourquoi ma banque affiche plus que toi ? » ---------- */
  const attente = () => ((M().audit && M().audit.attente) || []).map((t) => t.id).filter(Boolean),
    leJour = (iso) => (iso === M().today ? "aujourd'hui" : iso === B().addDays(M().today, 1) ? 'demain' : 'le ' + B().fjj(iso)),
    // quand un achat déjà fait devrait quitter ton compte
    bientot = (iso) => {
      const [un, deux] = debits(iso),
        t = M().today;
      if (debits(debits(deux)[1])[0] < t) return "Il a beaucoup de retard, c'est rare : il peut encore passer, ou ne jamais être débité.";
      if (deux < t) return 'Il a un peu de retard, ça arrive autour des jours fériés.';
      return 'Il devrait passer ' + (un >= t ? leJour(un) + ' ou ' + leJour(deux) : deux === t ? leJour(t) : "d'ici " + leJour(deux)) + '.';
    };
  C.REP.enroute = (c) => {
    const b = B(),
      m = M(),
      A = m.audit;
    if (!A || !A.explique) return C.REP.faux(c);
    const ids = new Set(attente()),
      dites = new Set(m.ops.filter((o) => o.dictee && !o.reconnue).map((o) => o.id)),
      L = NEO.base(m)
        .L.filter((o) => o.id && (ids.has(o.id) || dites.has(o.id)))
        .sort((x, y) => (x.date < y.date ? 1 : -1)),
      sorti = L.filter((o) => o.v < 0),
      recu = b.r2(b.sum(L, (o) => Math.max(0, o.v))),
      somme = b.r2(b.sum(sorti, (o) => -o.v)),
      // les cartes seulement : le plus tard où ta banque devrait toutes les avoir débitées
      tard = sorti.reduce((x, o) => (ids.has(o.id) && debits(o.date)[1] > x ? debits(o.date)[1] : x), ''),
      lu = (c.vus || []).find((v) => v >= 10 && Math.abs(v - A.banque) >= 1 && Math.abs(v - m.solde) >= 1),
      affiche = maj(b.banqueDit(m, P)) + ' (le ' + b.fj(A.date) + ')';
    return {
      gros: somme,
      court: sorti.length ? P(somme) : 'rien',
      phrase: sorti.length
        ? '<b>' +
          b.plural(sorti.length, 'paiement') +
          ', ' +
          P(somme) +
          '.</b> ' +
          affiche +
          (recu
            ? '. Une fois tout passé, ' + P(recu) + ' déjà reçus compris'
            : " parce qu'elle ne les a pas encore débités. Je les ai déjà retirés") +
          ' : tu as <b>' +
          P(m.solde) +
          '</b>.'
        : '<b>Rien.</b> ' +
          affiche +
          (recu
            ? ' et ' + P(recu) + ' déjà reçus ne sont pas encore dedans : tu as <b>' + P(m.solde) + '</b>.'
            : ', et je retombe dessus au centime.'),
      notes: [
        tard
          ? "Ta banque débite une carte le premier ou le deuxième jour ouvré après l'achat, jamais un week-end ni un jour férié. " +
            (tard >= m.today ? 'Tout devrait être passé ' + leJour(tard) + '.' : 'Ceux-là prennent un peu de retard, ça arrive.')
          : '',
        lu
          ? 'Tu lis ' + P(lu) + ' en ce moment ? Donne-moi ce chiffre : je recale tout.'
          : "Ton appli montre un autre chiffre ? Donne-le-moi : je recale tout et je te montre l'écart."
      ].filter(Boolean),
      act: ['Donner mon solde', 'ph-ouvrir', ' data-t="solde "'],
      preuve: 'solde',
      suites: suites([['Mes derniers paiements'], ['Tout ce qui va partir', "qu'est-ce qui va partir avant ma paye ?"]]),
      ops: L,
      opsVu: 12,
      n: L.length
    };
  };

  /* ---------- « c'est déjà passé ? » ---------- */
  const lignes = (c, per) =>
    C.filtrer({m: 'depense', ents: c.ents, mots: [], per: []}, per || null)
      .filter((o) => o.v < 0)
      .sort((x, y) => (x.date < y.date ? 1 : -1));
  C.REP.passe = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      per = c.per[0] || C.mPer(m.cur),
      L = lignes(c, per),
      tout = L.length ? L : lignes(c, null),
      x = c.ents[0],
      nom = c.nom || C.nomEnt(x),
      der = L[0] || tout[0],
      apres = C.dus({m: 'prochain', ents: c.ents, mots: [], per: []}, T.auj, T.N - 1)[0],
      ici = c.per[0] ? c.per[0].nom : 'ce mois-ci',
      le = (iso) =>
        iso === m.today
          ? "aujourd'hui"
          : iso === b.addDays(m.today, -1)
            ? 'hier'
            : 'le ' + b.fj(iso) + (iso.slice(0, 4) === m.today.slice(0, 4) ? '' : ' ' + iso.slice(0, 4));
    const suite = apres ? 'Le prochain : ' + P(Math.abs(apres.o.montant)) + ', ' + le(T.date(apres.i)) + '.' : '';
    // jamais payé, et déjà prévu : ni « oui » ni « non », ça n'a pas commencé
    if (!tout.length && apres)
      return {
        gros: 0,
        court: 'pas encore',
        phrase:
          '<b>Rien encore</b> ' +
          C.sujet({m: 'depense', ents: c.ents, mots: [], per: [], sauf: null}) +
          '. ' +
          suite.replace('Le prochain', 'Le premier'),
        notes: [],
        ops: [],
        suites: suites([['Tout ce qui va partir', "qu'est-ce qui va partir avant ma paye ?"]]),
        n: 0
      };
    if (!L.length)
      return {
        gros: 0,
        court: 'non',
        phrase:
          '<b>Non</b>, rien ' +
          (x.t === 'march' || x.t === 'cat' ? C.sujet({m: 'depense', ents: c.ents, mots: [], per: [], sauf: null}) + ' ' : '') +
          e(ici) +
          '.' +
          (apres ? ' ' + suite.replace('Le prochain', 'Prévu') : der ? '' : " Je n'en ai jamais vu passer."),
        notes: [
          der ? 'Le dernier : ' + P(-der.v) + ', ' + le(der.date) + '.' : '',
          per.b >= m.today && der && B().diffDays(der.date, m.today) < 400
            ? 'Un paiement par carte met 1 à 2 jours ouvrés à arriver ici.'
            : ''
        ].filter(Boolean),
        ops: tout.slice(0, 6),
        suites: suites([['Tout ce qui va partir', "qu'est-ce qui va partir avant ma paye ?"]]),
        n: tout.length
      };
    const s = b.r2(L.reduce((t, o) => t - o.v, 0));
    // payé, mais ta banque ne l'a pas encore débité : ce n'est pas « oui »
    if (attente().includes(der.id))
      return {
        gros: -der.v,
        court: 'pas encore débité',
        phrase:
          '<b>Pas encore débité.</b> Tu as payé ' +
          P(-der.v) +
          ' ' +
          le(der.date) +
          ", mais ta banque ne l'a pas encore passé. Je l'ai déjà retiré de ton solde.",
        notes: [bientot(der.date), L.length > 1 ? 'En tout ' + e(ici) + ' : ' + P(s) + ' en ' + L.length + ' fois.' : ''].filter(Boolean),
        ops: L.slice(0, 12),
        suites: suites([
          ["Ce qui n'est pas encore débité", "qu'est-ce qui n'est pas encore débité ?"],
          ['Tout ce qui va partir', "qu'est-ce qui va partir avant ma paye ?"]
        ]),
        n: L.length
      };
    return {
      gros: -der.v,
      court: 'oui, ' + le(der.date).replace(/^le /, 'le '),
      phrase:
        '<b>Oui</b>, ' +
        le(der.date) +
        ' : ' +
        P(-der.v) +
        (L.length > 1 ? '. En tout ' + e(ici) + ' : ' + P(s) + ' en ' + L.length + ' fois' : '') +
        '.' +
        (suite ? ' ' + suite : ''),
      notes: [],
      ops: L.slice(0, 12),
      suites: suites([
        ['Combien par mois ?', 'combien me coûte ' + nom + ' par mois ?'],
        ['Tout ce qui va partir', "qu'est-ce qui va partir avant ma paye ?"]
      ]),
      n: L.length
    };
  };

  /* ---------- « pourquoi mon solde a baissé ? », « … a monté ? » : du plus haut, ou du plus bas, des trente derniers jours à maintenant ---------- */
  C.REP.baissesolde = (c) => {
    const b = B(),
      T = NEO.T,
      monte = c.ton === 'monte',
      p0 = c.per[0],
      p = p0 && p0.a && T.idx(p0.a) > 0 && T.idx(p0.a) <= T.vu ? p0 : null,
      z = p && p.b && T.idx(p.b) < T.vu ? T.idx(p.b) : T.vu; // un mois fini s'arrête à son dernier jour
    let a = Math.max(1, z - 30);
    if (p) a = Math.max(1, T.idx(p.a) - 1);
    else for (let i = a; i <= z; i++) if (monte ? T.A[i] < T.A[a] : T.A[i] > T.A[a]) a = i;
    const d = b.r2(T.A[z] - T.A[a]),
      bouge = monte ? d : -d, // ce qu'il a pris dans le sens demandé
      d0 = T.date(a),
      d1 = T.date(z),
      ici = z === T.vu,
      dedans = NEO.base(M()).L.filter((o) => o.date > d0 && o.date <= d1),
      aToi = (o) => /^(?:interne|epargne_in|epargne_out)$/.test(o.k),
      L = dedans.filter((o) => !aToi(o)),
      X = b.r2(b.sum(dedans.filter(aToi), (o) => o.v)), // de tes autres comptes, ou vers eux
      sorti = L.filter((o) => o.v < 0).sort((x, y) => x.v - y.v),
      rentre = L.filter((o) => o.v > 0).sort((x, y) => y.v - x.v),
      S = b.r2(sorti.reduce((t, o) => t - o.v, 0)),
      E = b.r2(rentre.reduce((t, o) => t + o.v, 0)),
      dit = (o) => e(o.nom) + ' ' + P(Math.abs(o.v)) + ' (' + b.fjs(o.date) + (o.k === 'pret' ? ', un prêt à rendre' : '') + ')',
      venu = rentre.reduce((R, o) => {
        const x = R.find((y) => y.nom === o.nom);
        if (x) x.n++;
        else R.push({nom: o.nom, n: 1});
        return R;
      }, []),
      // une paye arrivée avant son mois : elle doit tenir plus longtemps qu'une autre
      tot = rentre.find((o) => b.payesPour(M(), [o.date.slice(0, 7)]).hors.some((x) => x.o === o.o && x.mois > o.date.slice(0, 7))),
      avance =
        tot && ici && M().payDate && !M().aveugle && tot.o === M().ops.filter(b.estPaye).pop()
          ? 'Ta paye est arrivée en avance, le ' +
            b.fj(tot.date) +
            " : elle doit tenir jusqu'à la prochaine, vers le " +
            b.fj(M().payDate) +
            '.'
          : '',
      cles = [
        ['Rentré', P(E), E ? b.etListe(venu.slice(0, 2).map((x) => e(x.nom) + (x.n > 1 ? ' (' + x.n + ' fois)' : ''))) : ''],
        ['Sorti', P(S), b.plural(sorti.length, 'paiement')]
      ],
      autres = Math.abs(X) >= 0.5 ? [['Tes autres comptes', P(X, {signe: 1}), X > 0 ? 'venus de là' : 'partis là-bas']] : [],
      suite = suites([
        ['Combien il me reste avant ma paye ?'],
        monte ? ['Quand est-ce que je passe sous zéro ?'] : ["Qu'est-ce qui me coûte le plus ?"]
      ]);
    if (bouge < 1)
      return {
        gros: T.A[z],
        phrase:
          "Il n'a pas " +
          (monte ? 'monté' : 'baissé') +
          ' : ' +
          (p
            ? P(T.A[a]) + ' le ' + b.fj(d0) + ', <b>' + P(T.A[z]) + '</b> ' + (ici ? "aujourd'hui" : 'le ' + b.fj(d1)) + '.'
            : '<b>' + P(T.A[z]) + "</b> aujourd'hui, son plus " + (monte ? 'bas' : 'haut') + ' des trente derniers jours.'),
        notes: [
          E ? 'Ce qui est rentré : ' + b.etListe(rentre.slice(0, 2).map(dit)) + '.' : '',
          S ? 'Ce qui est sorti : ' + P(S) + '.' : ''
        ].filter(Boolean),
        ops: (monte ? rentre : sorti).slice(0, 6),
        ligne: [a, z],
        suites: suites([['Combien il me reste avant ma paye ?'], ['Quand est-ce que je passe sous zéro ?']]),
        n: L.length
      };
    const gros = monte ? rentre : sorti;
    return {
      gros: monte ? bouge : -bouge,
      court: (monte ? '+' : '−') + b.eur0(bouge),
      phrase:
        (p
          ? ici
            ? 'Depuis le ' + b.fj(d0)
            : 'Du ' + b.fj(d0) + ' au ' + b.fj(d1)
          : 'Depuis son plus ' + (monte ? 'bas' : 'haut') + ', le ' + b.fj(d0)) +
        ', ton solde est passé de ' +
        P(T.A[a]) +
        ' à ' +
        P(T.A[z]) +
        ' : <b>' +
        P(bouge) +
        ' de ' +
        (monte ? 'plus' : 'moins') +
        '</b>.',
      cles: (monte ? cles : cles.reverse()).concat(autres),
      notes: [gros.length ? 'Les plus gros : ' + b.etListe(gros.slice(0, 3).map(dit)) + '.' : '', monte ? avance : ''].filter(Boolean),
      ops: gros,
      trie: 1,
      ligne: [a, z],
      suites: suite,
      n: L.length
    };
  };

  /* ---------- « je veux changer mon budget courses » : c'est ton agent qui change une enveloppe ---------- */
  C.REP.changer = (c) => {
    const b = B(),
      m = M(),
      x = c.ents.find((y) => y.t === 'cat'),
      env = x ? (m.D.enveloppes || []).find((y) => x.v.includes(y.categorie)) : null,
      voulu = c.vers;
    if (!env)
      return {
        gros: 0,
        phrase:
          'Dis-moi laquelle et le nouveau montant, par exemple « mon budget ' +
          e(((m.D.enveloppes || []).find((y) => y.type === 'variable' && y.budget > 0) || {categorie: 'courses'}).categorie.toLowerCase()) +
          ' passe à 80 € ». Ton agent la change à son prochain passage.',
        notes: x ? ["Tu n'as pas d'enveloppe " + C.enCat(x.v[0]) + '.'] : [],
        ops: [],
        suites: suites([['Mes enveloppes'], ['Combien je peux dépenser par mois ?']]),
        n: 0
      };
    const moy = b.r2(lignes(c, C.der12()).reduce((t, o) => t - o.v, 0) / 12);
    return {
      gros: env.budget,
      phrase:
        'Ton enveloppe ' +
        e(env.categorie.toLowerCase()) +
        ' est à <b>' +
        P(env.budget) +
        ' par mois</b>. ' +
        (voulu
          ? 'La passer à ' + P0(voulu) + " : c'est ton agent qui le fait, touche « Demander à Claude »."
          : 'Donne le nouveau montant (« mon budget ' +
            e(env.categorie.toLowerCase()) +
            ' passe à ' +
            b.eur0(Math.max(10, Math.round(env.budget / 10) * 10 - 10)) +
            ' ») et ton agent la change.'),
      notes: [moy ? 'En vrai, sur douze mois, tu y mets ' + P0(moy) + ' par mois.' : ''].filter(Boolean),
      ops: [],
      suites: suites([['Mes enveloppes'], ['Combien je peux dépenser par mois ?']]),
      n: 0
    };
  };

  /* ---------- « il me reste quoi après le voyage ? » : le jour du départ est connu, celui du retour non ---------- */
  C.REP.retour = (c) => {
    const b = B(),
      x = NEO.contrats.evenements().find((y) => y.e.id === c.jourj),
      an = x && x.date.slice(0, 4),
      r = x && C.repondre(dem("combien j'aurai le " + b.fj(x.date) + ' ' + an + ' ?') || {});
    if (!r) return null;
    const poche = C.repondre(cadre({q: '', s0: '', m: 'bord', jourj: x.e.id}));
    return Object.assign({}, r, {
      notes: ["C'est le jour du départ : la date du retour, je ne l'ai pas. Donne-la à ton agent, et je compte jusque-là."]
        .concat(
          poche && poche.gros ? ['Sur place, garde environ ' + P0(poche.gros) + ' : ils ne sont pas comptés ici.'] : [],
          r.notes || []
        )
        .slice(0, 3),
      suites: suites([
        ["Combien d'argent de poche ?", "combien d'argent de poche pour " + x.nom + ' ?'],
        ['Combien je peux dépenser par jour ?']
      ])
    });
  };

  /* ---------- « tu as regardé mon compte quand ? » ---------- */
  C.REP.vubanque = () => {
    const b = B(),
      m = M(),
      g = m.D.generated_at ? new Date(m.D.generated_at) : null,
      jour = m.vuLe || m.today,
      bq = m.audit ? m.audit.banque : null;
    return {
      gros: m.solde,
      court: 'le ' + b.fj(jour),
      phrase:
        '<b>Le ' +
        b.fj(jour) +
        '.</b> ' +
        maj(b.quiDit(m.audit && m.audit.source)) +
        ' disait alors <b>' +
        P(bq == null ? m.solde : bq) +
        '</b>.',
      notes: [
        bq != null && Math.abs(bq - m.solde) > 0.005
          ? 'Ton vrai solde : ' + P(m.solde) + ', une fois comptés les paiements pas encore passés.'
          : '',
        m.vieux ? maj(m.muet) + '.' : 'Elle donne son solde une fois par jour, le matin. Entre deux, je compte ce que tu notes.',
        g && !isNaN(g)
          ? 'Tes chiffres ont été refaits ' + (NEO.quand ? NEO.quand(g) : 'le ' + b.fj(m.D.generated_at.slice(0, 10))) + '.'
          : ''
      ].filter(Boolean),
      ops: [],
      suites: suites([['Mes chiffres sont justes ?', "c'est fiable ?"], ['Mes derniers paiements']]),
      n: 0
    };
  };

  /* ---------- « si je dépense 30 € aujourd'hui, j'aurai combien par jour demain ? » : le calcul de « Et demain ? » ---------- */
  C.REP.lendemain = (c) => {
    const F = M().fdm,
      hab = Math.round(F.hab.parJour),
      x = c.v == null ? hab : c.v,
      L = NEO.demain.suite(x),
      d = B().r2(L[0] - F.parJour),
      n = L.length,
      non = L[0] < -0.004;
    return {
      gros: Math.max(0, L[0]),
      court: 'par jour, demain',
      phrase: non
        ? '<b>Plus rien.</b> Avec ' +
          P(x) +
          " dépensés aujourd'hui, il manquerait " +
          P(B().r2(x - F.reste)) +
          ' pour payer ce qui est déjà promis.'
        : (c.v == null ? "En dépensant aujourd'hui comme d'habitude (" + P0(x) + ')' : 'Avec ' + P(x) + " dépensés aujourd'hui") +
          ', tu auras <b>' +
          P(L[0]) +
          ' par jour</b> demain' +
          (Math.abs(d) < 0.005 ? ", comme aujourd'hui." : ' : ' + P(Math.abs(d)) + (d > 0 ? ' de plus' : ' de moins') + " qu'aujourd'hui."),
      notes: [
        non || x <= 0
          ? ''
          : L[n - 1] < 0
            ? 'Autant chaque jour, et il ne reste plus rien avant la fin de la semaine.'
            : 'Autant chaque jour pendant ' + n + ' jours : ' + P(L[n - 1]) + ' par jour ensuite.',
        x > 0 ? 'Rien dépensé : ' + P(NEO.demain.suite(0)[0]) + ' par jour demain.' : ''
      ].filter(Boolean),
      act: ['Régler au doigt', 'mo-vers', 'data-e="maintenant" data-b="recette"'],
      ops: [],
      suites: suites([
        ['Combien par jour ?', 'combien je peux dépenser par jour ?'],
        ["Jusqu'à la paye", 'combien il me restera avant ma paye ?']
      ]),
      n: 0
    };
  };

  /* ---------- « combien de temps je tiens avec 1 000 € ? » ---------- */
  C.REP.dure = (c) => {
    const b = B(),
      m = M(),
      v = c.v,
      hab = m.fdm.hab.parJour,
      env = m.fdm.scen[0].parJour,
      fixes = (m.proj.rows[1] ? m.proj.rows[1].fixe : 0) / 30.4375,
      J = (r) => (r > 0 ? Math.floor(v / r) : 0),
      n = J(hab),
      dit = (k) => (k > 730 ? 'plus de deux ans' : b.plural(k, 'jour'));
    return {
      gros: null,
      court: dit(n),
      phrase:
        '<b>' +
        dit(n) +
        '</b> à ton rythme habituel, ' +
        P(hab) +
        ' par jour' +
        (n && n <= 730 ? " : jusqu'au " + b.fj(b.addDays(m.today, n)) : '') +
        '.',
      notes: [
        env > 0 && Math.abs(env - hab) > 0.5 ? 'En tenant tes enveloppes, ' + P(env) + ' par jour : ' + dit(J(env)) + '.' : '',
        fixes > 0 ? 'En payant aussi tes charges fixes, ' + P0(fixes * 30.4375) + ' par mois : ' + dit(J(hab + fixes)) + '.' : ''
      ].filter(Boolean),
      ops: [],
      suites: suites([
        ["Je tiens jusqu'à ma paye ?", "je tiens jusqu'à ma paye ?"],
        ['Combien par jour ?', 'combien je peux dépenser par jour ?']
      ]),
      n: 0
    };
  };

  /* ---------- « un téléphone à 700 € en 10 fois » : la mensualité, ce qu'elle prend, et quand il passe d'un seul coup ---------- */
  C.REP.enfois = (c) => {
    const b = B(),
      m = M();
    // sans prix, la seule chose utile est de le demander
    if (c.prix == null)
      return {
        gros: null,
        court: 'il me faut le prix',
        phrase: '<b>Donne-moi le prix</b>, je te dis ce que ça prendrait chaque mois en ' + c.n + ' fois.',
        notes: ['Payer en plusieurs fois ne le rend pas moins cher : regarde les frais.'],
        ops: [],
        suites: [],
        n: 0
      };
    const F = m.fdm,
      par = b.r2(c.prix / c.n),
      paye = m.salaireMois(m.payMois),
      x = C.comprendre("quand je pourrai m'acheter un truc à " + String(c.prix).replace('.', ',') + ' € ?', null, {tel: 1}),
      r = x && C.repondre(x);
    return {
      gros: par,
      court: 'par mois pendant ' + c.n + ' mois',
      phrase:
        '<b>' +
        P(par) +
        ' par mois</b> pendant ' +
        c.n +
        ' mois' +
        (paye > 0 ? ' : ' + Math.max(1, Math.round((par / paye) * 100)) + ' % de ta paye' : '') +
        '.' +
        (F.reste >= 0
          ? " D'ici ta paye du " +
            b.fj(m.payDate) +
            (F.reste - par >= 0
              ? ', une seule mensualité te laisserait ' + P((F.reste - par) / F.jours) + ' par jour, au lieu de ' + P(F.parJour) + '.'
              : ', il te manquerait déjà ' + P(par - F.reste) + '.')
          : ' Et il te manque déjà ' + P(-F.reste) + ' avant ta paye.'),
      notes: [
        'Payer en plusieurs fois ne le rend pas moins cher : regarde les frais, et chaque mois commence avec ' + P(par) + ' en moins.',
        r && r.court ? "D'un seul coup, sans danger : " + r.court + '.' : ''
      ].filter(Boolean),
      ops: [],
      suites: suites([
        ["D'un seul coup, quand ?", "quand je pourrai m'acheter un truc à " + String(c.prix).replace('.', ',') + ' € ?'],
        ['Mes abonnements']
      ]),
      n: 0
    };
  };

  /* ---------- « annule la dernière dépense » : seulement ce que tu as noté toi-même ---------- */
  C.REP.annulernote = () => {
    const b = B(),
      L = NEO.phrase ? NEO.phrase.attente() : [],
      o = L[0];
    return {
      gros: 0,
      court: L.length ? b.plural(L.length, 'dépense notée', 'dépenses notées') : 'rien à annuler',
      phrase: o
        ? 'Ta dernière dépense notée : <b>' + e(NEO.joli(o)) + '</b>, ' + P(-o.montant) + ', le ' + b.fj(o.date) + '. Tu peux la retirer.'
        : "<b>Rien à annuler</b> : aucune dépense notée par toi n'attend ta banque.",
      notes: [
        "Une opération de ta banque ne s'efface pas : elle a vraiment eu lieu. Si elle est mal rangée, touche-la pour la changer de catégorie."
      ],
      act: o ? ['Choisir laquelle retirer', 'ph-ouvrir', 'data-t="annule "'] : null,
      ops: [],
      suites: suites([
        ['Mes dernières opérations', 'mes dernières opérations'],
        ["C'est bizarre ?", 'il y a un paiement bizarre ?']
      ]),
      n: 0
    };
  };

  /* ---------- « tu regardes mon compte tous les jours ? » : quand la banque écrit, quand la page se met à jour ---------- */
  C.REP.horaires = () => {
    const b = B(),
      m = M(),
      vu = m.vuLe || m.connuLe;
    return {
      gros: 0,
      court: 'chaque matin',
      phrase:
        '<b>Oui, tous les jours.</b> Ta banque écrit chaque matin, avec ton solde de la veille au soir. Tes chiffres sont relus toutes les heures, de 7 h à 23 h.',
      notes: [
        vu ? 'Dernières nouvelles de ta banque : le ' + b.fjj(vu) + '.' : '',
        "Un paiement par carte met 1 à 2 jours ouvrés à arriver : note-le toi-même si tu veux qu'il compte tout de suite."
      ].filter(Boolean),
      act: ['Donner mon solde', 'ph-ouvrir', 'data-t="solde "'],
      ops: [],
      suites: suites([
        ['Je peux te croire ?', 'tes chiffres sont fiables ?'],
        ["Un paiement n'est pas là", "pourquoi mon paiement n'est pas encore là ?"]
      ]),
      n: 0
    };
  };

  /* ---------- « qui je rembourse en premier ? » : la prochaine dette, puis les autres ---------- */
  C.REP.premierdu = () => {
    const b = B(),
      m = M(),
      L = []
        .concat(
          ...m.dettes.list.map((d) =>
            (d.prochaines || []).slice(0, 1).map((x) => ({nom: d.nom, date: x.date, v: Math.abs(b.n(x.montant))}))
          )
        )
        .filter((x) => x.date)
        .sort((x, y) => (x.date < y.date ? -1 : 1));
    if (!L.length)
      return {gros: 0, court: 'aucune dette', phrase: 'Tu ne dois plus rien à personne.', notes: [], ops: [], suites: [], n: 0};
    const dit = (x) => P(x.v) + ' à ' + e(C.aLui(x.nom)) + ', le ' + b.fj(x.date);
    return {
      gros: L[0].v,
      court: 'à ' + C.aLui(L[0].nom) + ', le ' + b.fjs(L[0].date),
      phrase: "<b>D'abord " + dit(L[0]) + '</b>.' + (L.length > 1 ? ' Ensuite ' + b.etListe(L.slice(1, 4).map(dit)) + '.' : ''),
      notes: ["Je suis l'ordre des dates : aucune de tes dettes n'a d'intérêts que je connaisse, payer plus tôt ne fait rien gagner."],
      ops: [],
      suites: suites([['Combien je dois en tout ?'], ['Je pourrai payer ?', 'je pourrai rembourser ' + C.aLui(L[0].nom) + ' à temps ?']]),
      n: L.length
    };
  };

  /* ---------- « combien je roule par mois ? » : ce que le carburant du dernier mois permet de faire ---------- */
  C.REP.kmmois = (c) => {
    const k = {jour: 1, semaine: 7, an: 365}[c.par] || 0,
      sur = (j) => C.REP.km(Object.assign({}, c, {dose: B().r2((c.dose * j) / 30)})),
      r = k ? sur(k) : C.REP.km(c),
      an = sur(365),
      // ce que tu as annoncé à ton assureur, noté dans la piste qui en parle
      p = (M().D.veille || []).find((v) => v.donnees && +v.donnees.km_max > 0),
      max = p ? +p.donnees.km_max : 0,
      dit = max ? String(max).replace(/\B(?=(\d{3})+$)/g, '\u202f') + ' km' : '';
    return Object.assign(r, {
      phrase: r.phrase.replace(' km</b>', ' km par ' + (c.par || 'mois') + '</b>'),
      notes: [
        max && an
          ? an.kms[1] <= max
            ? 'Sur un an, tu restes sous les ' + dit + ' annoncés à ton assureur.'
            : '<b>Attention :</b> sur un an, ça ' +
              (an.kms[0] > max ? 'dépasse' : 'peut dépasser') +
              ' les ' +
              dit +
              ' annoncés à ton assureur. Regarde ton compteur avant de lui répondre.'
          : '',
        'Compté sur ce que tu as mis en carburant ces 30 derniers jours : ' + P(c.dose) + '. Ton compteur, lui, dit le vrai chiffre.'
      ]
        .concat(r.notes || [])
        .filter(Boolean)
    });
  };

  /* ---------- « je gagne combien par jour ? » ---------- */
  C.REP.gagnejour = () => {
    const b = B(),
      y = NEO.heures.paye(), // la même heure de travail que partout ailleurs
      j = y.sem / 5;
    if (!y.taux) return null;
    return {
      gros: b.r2(y.taux * j),
      court: 'par jour travaillé',
      phrase:
        '<b>' +
        P(b.r2(y.taux * j)) +
        " par jour de travail</b>, une fois l'impôt retiré : " +
        b.dec(j) +
        ' heures à ' +
        P(b.r2(y.taux)) +
        '.',
      notes: [
        'Étalé sur tous les jours, week-ends compris : ' + P(b.r2((y.net * 12) / 365.25)) + ' par jour.',
        'Compté sur ' + P(y.net) + ' par mois, pour ' + b.dec(y.sem) + ' heures par semaine.'
      ],
      ops: [],
      suites: suites([
        ['Et une heure ?', "combien je gagne de l'heure ?"],
        ['Par an ?', 'combien je gagne par an ?']
      ]),
      n: 0
    };
  };

  /* ---------- « quelle part de ma paye part en courses ? » : ce que tu y mets en ce moment, face à ce qui arrive sur ton compte ---------- */
  C.REP.partpaye = (c) => {
    const b = B(),
      v = NEO.etsi.rythmeDe(c.ents),
      p = M().salaireMois(M().payMois),
      nom = C.sujet(cadre({m: 'depense', ents: c.ents}));
    if (!(p > 0)) return null;
    const x = v / p;
    return {
      gros: x,
      court: b.dec(x * 100) + ' % de ta paye',
      phrase:
        v < 0.5
          ? maj(nom) + ' : <b>presque rien</b> en ce moment.'
          : maj(nom) + ' : <b>' + b.dec(x * 100) + ' %</b> de ta paye, soit ' + P0(v) + ' par mois sur ' + P0(p) + '.',
      notes: ["D'après tes 90 derniers jours connus, ramenés à un mois."],
      ops: [],
      suites: suites([
        ['Et mes abonnements ?', 'quelle part de ma paye part en abonnements ?'],
        ['Mois par mois', 'mes dépenses ' + String(nom).replace(/<[^>]+>/g, '') + ' mois par mois']
      ]),
      n: 0
    };
  };
  // « … en abonnements » : tout ce qui part tout seul ; sinon ce que la phrase nomme
  function partDePaye(x) {
    if (/\b(?:abonnements?|prelevements?|charges|factures?)\b/.test(x))
      return {cadre: cadre({m: 'abos', s0: ' quelle part de ma paye part en abonnements '})};
    const E = connu(x.replace(/^(?:en|dans|au|aux|pour|chez|a la|a l|a) /, '')).filter(
      (y) => /^(?:cat|march|grp)$/.test(y.t) && !(y.t === 'cat' && y.v.includes('Salaire'))
    );
    return E.length ? {cadre: cadre({m: 'partpaye', ents: E})} : null;
  }

  /* ---------- « j'ai oublié de payer quelque chose ? » : ce qui est en retard, à ma connaissance ---------- */
  C.REP.oubli = () => {
    const b = B(),
      m = M(),
      L = (m.D.echeances || [])
        .filter((x) => x.statut === 'à payer' && x.date && x.date < m.today && x.date <= (m.vuLe || m.today))
        .sort((x, y) => (x.date < y.date ? -1 : 1)),
      dit = (x) => e(x.objet || x.beneficiaire) + ', ' + P(Math.abs(b.n(x.montant))) + ', prévu le ' + b.fj(x.date),
      tot = b.sum(L, (x) => Math.abs(b.n(x.montant))),
      p = b.obligations(m, b.addDays(m.today, 1), b.addDays(m.today, 60))[0];
    return {
      gros: b.r2(tot),
      court: L.length ? b.plural(L.length, 'paiement en retard', 'paiements en retard') : 'rien en retard',
      phrase: L.length
        ? '<b>' +
          b.plural(L.length, 'paiement prévu et pas vu partir', 'paiements prévus et pas vus partir') +
          '</b> : ' +
          b.etListe(L.slice(0, 4).map(dit)) +
          '.'
        : '<b>Rien en retard</b>, à ma connaissance : tout ce qui était prévu est passé.',
      notes: [
        p ? 'Le prochain : ' + e(p.nu || p.label) + ', ' + P(Math.abs(p.montant)) + ', le ' + b.fj(p.date) + '.' : '',
        "Je ne connais que ce que tu m'as donné et ce que ta banque montre : une facture reçue par courrier, je ne la vois pas."
      ].filter(Boolean),
      ops: [],
      suites: suites([
        ['Tout ce qui doit partir', "qu'est-ce qui doit partir avant ma paye ?"],
        ['Un paiement pas encore là', "pourquoi mon paiement n'est pas encore là ?"]
      ]),
      n: L.length
    };
  };

  /* ---------- « je suis mieux que l'année dernière à la même date ? » : le compte, les dettes, les dépenses ---------- */
  C.REP.mieuxqu = () => {
    const b = B(),
      m = M(),
      j = String(+m.today.slice(0, 4) - 1) + m.today.slice(4),
      a = b.soldeLe(m, j),
      z = m.solde,
      L = NEO.base(m).L.filter((o) => o.v < 0 && !/^(?:projet|dette|interne|epargne_in|epargne_out)$/.test(o.k)),
      som = (de, au) =>
        b.r2(
          -b.sum(
            L.filter((o) => o.date >= de && o.date <= au),
            (o) => o.v
          )
        ),
      s0 = som(j.slice(0, 7) + '-01', j),
      s1 = som(m.today.slice(0, 7) + '-01', m.today);
    if (a == null || !isFinite(a)) return null;
    const mieux = z - a;
    return {
      gros: b.r2(mieux),
      court: mieux > 0 ? 'oui, côté compte' : 'non, côté compte',
      phrase:
        '<b>' +
        (mieux > 0 ? 'Oui' : 'Non') +
        ', côté compte</b> : ' +
        P(z) +
        " aujourd'hui, contre " +
        P(a) +
        ' le ' +
        b.fj(j) +
        ' ' +
        j.slice(0, 4) +
        '.',
      notes: [
        m.dettes.reste > 0 ? 'Mais tu dois ' + P(m.dettes.reste) + ' à tes proches : une partie de cet argent est à rendre.' : '',
        'Tes dépenses du mois, au même jour : ' + P(s1) + ' cette année, ' + P(s0) + " l'an dernier."
      ].filter(Boolean),
      ops: [],
      suites: suites([
        ["Je dépense plus que l'an dernier ?", "je dépense plus que l'année dernière ?"],
        ['Mon solde le plus haut', "mon solde le plus haut, c'était quand ?"]
      ]),
      n: 0
    };
  };

  /* ---------- « le voyage va me mettre dans le rouge ? », « l'assurance va me mettre à découvert ? » ---------- */
  C.REP.rouge = (c) => {
    const b = B(),
      m = M(),
      F = m.fdm,
      hab = b.r2(F.reste - F.hab.parJour * F.jours),
      env = b.r2(m.proj.base),
      R = c.voyage ? C.repondre(cadre({q: '', s0: '', m: 'bord', jourj: c.voyage})) : null,
      v = c.montant || 0,
      dit =
        'à ton rythme habituel (' + P(F.hab.parJour) + ' par jour), la veille de ta paye du ' + b.fj(m.payDate) + ', tu serais à ' + P(hab);
    let phrase, court;
    if (R) {
      const paye = (R.notes || []).find((x) => /Tout est payé/.test(x));
      if (!paye) return null;
      const somme = (paye.match(/Tout est payé\s*:\s*(.*?)\.?$/) || [])[1];
      phrase =
        '<b>Pas elle</b>, tout est déjà payé' +
        (somme ? ' (' + somme + ')' : '') +
        (hab < 0 ? ". Le danger, c'est le reste : " + dit + '.' : '. Et ' + dit + '.');
      court = 'pas elle, tout est payé';
    } else if (hab >= 0) {
      phrase = '<b>Non</b> : ' + e(c.nomme) + ', ' + P(v) + ', est déjà compté, et ' + dit + '.';
      court = 'non';
    } else if (hab + v >= 0) {
      phrase = '<b>Oui, à ton rythme habituel</b> : ' + dit + '. Sans ' + e(c.nomme) + ' (' + P(v) + '), tu finirais à ' + P(hab + v) + '.';
      court = 'oui, à ton rythme';
    } else {
      phrase = '<b>Pas à elle seule</b> : ' + dit + '. Même sans ' + e(c.nomme) + ' (' + P(v) + '), tu finirais à ' + P(hab + v) + '.';
      court = 'pas à elle seule';
    }
    return {
      gros: hab,
      court,
      phrase,
      notes: [
        'En tenant tes enveloppes, tu arriverais à la paye avec ' + P(env) + '.',
        R ? 'Garde environ 100 € pour les dépenses sur place : ton budget ne les compte pas encore.' : ''
      ].filter((x, i) => x && (i !== 1 || (R && /Environ 100/.test(R.phrase)))),
      ops: [],
      suites: suites(
        [
          ["Combien d'argent de poche ?", "combien d'argent de poche pour le voyage ?"],
          ['Comment tenir ?', "comment tenir jusqu'à la paye ?"]
        ].slice(R ? 0 : 1)
      ),
      n: 0
    };
  };

  /* ---------- « je finis le mois dans le vert ? » : la même réponse que « à découvert ? », dans l'autre sens ---------- */
  C.REP.vert = (c) => {
    const b = B(),
      m = M(),
      r = C.REP.souszero(Object.assign({}, c, {s0: ' je serai a decouvert '})),
      envers = {Oui: 'Non', Non: 'Oui', 'oui : ': 'non : ', 'non : ': 'oui : '},
      S = b.suites(m),
      p = c.per[0];
    return Object.assign(r, {
      phrase: r.phrase
        .replace(/<b>(Oui|Non)<\/b>/, (x, y) => '<b>' + envers[y] + '</b>')
        .replace(/(En tenant tes enveloppes, )(oui : |non : )/, (x, a, y) => a + envers[y]),
      notes: [
        S && p && p.b < m.payDate && S.risqueDes(0, 0) >= b.SUR
          ? "Le plus dur vient après : d'ici ta paye du " +
            b.fj(m.payDate) +
            ', à ton rythme habituel, ' +
            b.chances(S.risqueDes(0, 0)) +
            ' de passer sous zéro.'
          : ''
      ]
        .filter(Boolean)
        .concat(r.notes || [])
        .slice(0, 3)
    });
  };

  /* ---------- « combien de restos je peux me faire ? » : ce qui reste une fois la vie courante payée, au prix habituel ---------- */
  C.REP.combienfois = (c) => {
    const b = B(),
      m = M(),
      F = m.fdm,
      u = c.usuel,
      n = (x) => Math.max(0, Math.floor((x + 1e-6) / u.v)),
      env = F.scen[0],
      hab = F.scen[1],
      a = c.v != null ? n(c.v) : n(env.soldePaye),
      h = n(hab.soldePaye),
      fois = (k) => (k ? b.plural(k, 'fois', 'fois') : 'aucune fois');
    return {
      gros: null,
      court: fois(a),
      phrase:
        c.v != null
          ? '<b>' +
            maj(fois(a)) +
            '</b> avec ' +
            P(c.v) +
            ', à ' +
            P(u.v) +
            ' chacun' +
            (a && c.v - a * u.v > 0.005 ? ' : il te resterait ' + P(c.v - a * u.v) : '') +
            '.'
          : '<b>' +
            maj(fois(a)) +
            "</b> d'ici ta paye du " +
            b.fj(m.payDate) +
            '. En tenant tes enveloppes, ' +
            (env.soldePaye > 0
              ? 'il te resterait ' +
                P(env.soldePaye) +
                ' ce jour-là' +
                (a ? ' : de quoi payer ' + fois(a) + ' ' + P(u.v) + '.' : ', moins que ' + P(u.v) + '.')
              : 'tu arrives déjà sous zéro ce jour-là.'),
      notes: [
        'Je compte <b>' +
          P(u.v) +
          "</b> à chaque fois, ce que tu y mets d'habitude : le milieu de tes " +
          u.n +
          (u.vieux ? ' derniers paiements.' : ' paiements en un an.'),
        c.v == null
          ? 'À ton rythme habituel, ' +
            P(hab.parJour) +
            ' par jour : ' +
            (h ? fois(h) + '.' : 'aucune, tu passerais déjà sous zéro avant la paye.')
          : ''
      ].filter(Boolean),
      ops: [],
      suites: suites([
        ['Et 1 par semaine ?', 'je peux acheter un ' + (c.ents[0].mot || C.nomEnt(c.ents[0])) + ' par semaine ?'],
        ['Combien par jour ?', 'combien je peux dépenser par jour ?']
      ]),
      n: 0
    };
  };

  /* ---------- « pourquoi je paye deux fois la même chose ? » : chaque prélèvement de cet abonnement, avec son jour ---------- */
  const memes = (E) =>
    M()
      .rec.filter((r) => (E.t === 'cat' ? E.v.includes(r.cat) : C.norm(r.libelle).includes(' ' + E.mot + ' ')))
      .sort((x, y) => x.jour - y.jour);
  C.REP.plusieursfois = (c) => {
    const b = B(),
      L = memes(c.ents[0]),
      nom = C.nomEnt(c.ents[0]),
      J = L.filter((r, i) => L.some((s, k) => k !== i && Math.abs(s.montant - r.montant) < 0.01));
    return {
      gros: b.sum(L, (r) => r.montant),
      court: 'par mois, en ' + b.plural(L.length, 'prélèvement'),
      phrase:
        '<b>' +
        (L.length === 1 ? 'Je ne vois qu' + "'" + 'un seul prélèvement' : maj(b.plural(L.length, 'prélèvement')) + ' différents') +
        '</b> par mois pour ' +
        e(nom) +
        ' : ' +
        b.etListe(
          L.map((r) => e(r.libelle.replace(/,? celui du \d+$/, '')) + ', ' + P(r.montant) + ' le ' + (r.jour === 1 ? '1er' : r.jour))
        ) +
        '.',
      notes: [
        J.length > 1 && !J.some((r) => b.manquant(M(), r))
          ? (J.length === 2 ? 'Deux' : J.length) +
            ' sont au même prix (le ' +
            J.map((r) => (r.jour === 1 ? '1er' : r.jour)).join(' et le ') +
            "). S'il y en a un de trop, c'est " +
            P0(J[0].montant * 12) +
            ' par an.'
          : '',
        // attendu ce mois-ci, tes comptes ont été lus depuis, et il n'y est pas : peut-être déjà arrêté
        L.some((r) => r.statut === 'pas vu')
          ? 'Pas vu ce mois-ci : ' +
            b.etListe(L.filter((r) => r.statut === 'pas vu').map((r) => 'celui du ' + r.jour + ' (' + P(r.montant) + ')')) +
            ". S'il ne revient pas le mois prochain, il est sans doute arrêté."
          : J.filter((r) => b.manquant(M(), r))
              .map((r) => 'Celui du ' + (r.jour === 1 ? '1er' : r.jour) + " n'est pas passé le mois dernier : il est peut-être arrêté.")
              .join(' ')
      ].filter(Boolean),
      ops: [],
      suites: suites([['Mes abonnements'], ['Combien ça me coûte ?', 'combien me coûte ' + nom + ' par mois ?']]),
      n: L.length
    };
  };

  /* ---------- « mes prochaines grosses dépenses » : ce qui est écrit pour les trois mois qui viennent, du plus gros au plus petit ---------- */
  C.REP.grosvenir = (c) => {
    const b = B(),
      T = NEO.T,
      fin = Math.min(T.N - 1, T.auj + 92),
      L = C.dus(cadre({q: c.q, s0: c.s0, m: 'prochain'}), T.auj + 1, fin)
        .filter((x) => x.o.montant < 0 || x.o.type)
        .map((x) => ({
          i: x.i,
          o: x.o,
          v: Math.abs(x.o.montant),
          nom:
            x.o.type === 'dette' && x.o.e && x.o.e.beneficiaire
              ? 'à rendre à ' + C.aLui(x.o.e.beneficiaire)
              : String(x.o.label)
                  .replace(/\s*\([^)]*\)/g, '')
                  .split(/\s+·\s+/)[0]
        }))
        .sort((p, q) => q.v - p.v || p.i - q.i),
      G = L.slice(0, 5),
      tot = b.r2(b.sum(L, (x) => x.v));
    if (!G.length)
      return {gros: 0, court: 'rien', phrase: "<b>Rien de prévu</b> d'ici le " + b.fj(T.date(fin)) + '.', ops: [], suites: [], n: 0};
    const g = G[0];
    return {
      gros: g.v,
      court: P(g.v),
      phrase:
        'La plus grosse : <b>' +
        P(g.v) +
        '</b>' +
        (g.o.type === 'dette' ? ' ' : ', ') +
        e(b.min1(g.nom)) +
        ', le ' +
        b.fj(T.date(g.i)) +
        '.',
      notes: [
        G.length > 1
          ? 'Puis : ' +
            b.etListe(
              G.slice(1, 4).map((x) => P(x.v) + (x.o.type === 'dette' ? ' ' : ', ') + e(b.min1(x.nom)) + ' (' + b.fj(T.date(x.i)) + ')')
            ) +
            '.'
          : '',
        "En tout, d'ici le " + b.fj(T.date(fin)) + ' : ' + P(tot) + ' en ' + b.plural(L.length, 'paiement') + ' déjà prévus.'
      ].filter(Boolean),
      due: G.slice()
        .sort((p, q) => p.i - q.i)
        .map((x) => Object.assign({}, x.o, {date: T.date(x.i)})),
      ops: [],
      suites: suites([
        ['Tout ce qui doit partir', 'ce qui doit partir'],
        ['Mes dettes', 'combien je dois en tout ?']
      ]),
      n: L.length
    };
  };

  /* ---------- « la vie est plus chère ici que là-bas ? » : un mois sur place contre un mois sur place ---------- */
  // le total des tickets d'une ville ne dit rien du coût de la vie : tout dépend du temps passé là-bas
  C.REP.deuxvies = (c) => {
    const b = B(),
      Z = c.ents.slice(0, 2),
      K = c.ents.slice(2),
      V = Z.map((z) => NEO.familier.vie(z, K)),
      [x, y] = V,
      d = x.mois - y.mois,
      cher = d > 0 ? x : y,
      autre = d > 0 ? y : x,
      pareil = Math.abs(d) < cher.mois * 0.05,
      quoi = K[0] ? ' ' + C.sujet(cadre({m: 'depense', ents: K})) : '',
      oui = c.vers ? (c.vers === 'plus' ? d > 0 : d < 0) : null,
      [un, deux] = oui === null && !pareil ? [cher, autre] : [x, y],
      parCat = (v) =>
        v.L.reduce((T, o) => {
          T[o.cat] = (T[o.cat] || 0) - (o.v / v.nj) * 30.4375;
          return T;
        }, {}),
      A1 = parCat(cher),
      A2 = parCat(autre),
      ecarts = Object.keys(A1)
        .map((k) => ({k, d: A1[k] - (A2[k] || 0)}))
        .filter((g) => g.d >= 10)
        .sort((p, q) => q.d - p.d)
        .slice(0, 3),
      nd = V.map((v) => v.nj);
    return {
      gros: cher.mois,
      court: pareil ? 'pareil' : oui === null ? cher.nom : oui ? 'oui' : 'non',
      phrase:
        '<b>' +
        (pareil
          ? 'À peu près pareil.</b> Environ '
          : oui === null
            ? maj(e(cher.nom)) + '</b> : environ '
            : (oui ? 'Oui.' : "Non, c'est l'inverse.") + '</b> Environ ') +
        '<b>' +
        P0(un.mois) +
        '</b> par mois' +
        quoi +
        (oui === null && !pareil ? '' : ' ' + e(un.nom)) +
        ', contre <b>' +
        P0(deux.mois) +
        '</b> ' +
        e(deux.nom) +
        '.',
      notes: [
        ecarts.length && !pareil && !K.length
          ? 'Ce qui coûtait plus ' +
            e(cher.nom) +
            ' : ' +
            b.etListe(ecarts.map((g) => e(g.k.toLowerCase()) + ' (+' + P0(g.d) + ' par mois)')) +
            '.'
          : '',
        'Tout ce qui est sorti les jours où tu y étais (' +
          b.plural(nd[0], 'jour') +
          ' et ' +
          nd[1] +
          '), achats en ligne et factures compris. Hors projets et dettes rendues.'
      ].filter(Boolean),
      graph: {
        t: 'rang',
        L: [cher, autre].map((v) => ({
          nom: maj(v.nom),
          v: v.mois,
          dit: P0(v.mois) + ' par mois',
          pc: v.mois / cher.mois,
          c: cadre({q: c.q, s0: c.s0, m: 'sejour', ents: [Z[V.indexOf(v)]].concat(K)})
        }))
      },
      ops: [],
      suites: V.map((v, i) => ['Ma vie ' + v.nom, cadre({q: c.q, s0: c.s0, m: 'sejour', ents: [Z[i]].concat(K)})]),
      n: nd[0] + nd[1],
      jours: true
    };
  };
  // les endroits où tu as vécu que la phrase nomme, dans l'ordre ; « ici » est celui d'aujourd'hui
  const zoneDe = (x) => (x.t === 'zone' ? x.v[0] : (NEO.base(M()).L.find((o) => x.v.includes(o.ville)) || {}).zone || ''),
    enZone = (s) => ({t: 'zone', v: [s.zone], nom: s.nom, mot: '', pos: 0}),
    chezToi = () =>
      NEO.sejours(M())
        .filter((s) => s.ici)
        .pop();
  function lieuxDits(t) {
    const s = chezToi(),
      L = connu(t).filter((x) => x.t === 'ville' || x.t === 'zone');
    if (s && /\bici\b/.test(t) && !L.some((x) => zoneDe(x) === s.zone)) {
      const x = enZone(s);
      L.splice(/\bici\b.*\b(?:qu|que|ou|contre)\b/.test(t) ? 0 : L.length, 0, x);
    }
    return L.filter((x) => (NEO.familier.vie(x) || {nj: 0}).nj > 20);
  }
  // l'autre endroit, quand la phrase n'en nomme qu'un : chez toi, ou celui où tu es resté le plus longtemps
  function ailleurs(x) {
    const s = chezToi(),
      z = zoneDe(x),
      T = {};
    if (s && s.zone !== z) return enZone(s);
    NEO.sejours(M()).forEach((k) => k.zone !== z && ((T[k.zone] = T[k.zone] || {k, n: 0}).n += k.jb - k.ja + 1));
    const g = Object.values(T).sort((p, q) => q.n - p.n)[0];
    return g && g.n > 20 ? enZone(g.k) : null;
  }
  const VOC_VIE = new Set(
    (
      'est ce que la vie coute coutait coutent me ca c tout je on depense depensais claque vis vivre vivais plus moins cher chere chers cheres beaucoup vraiment bien nettement qu avant d que ' +
      'depuis suis habite ici bas en a dans au aux region de du pour moi le l argent sous mon ma mes quotidien et y elle encore par mois jour maintenant aujourd hui ou ouu quand j habitais etais on ' +
      'sont etait etaient coutaient chez moi compare comparaison entre difference autant pareil budget depenses combien quoi les plutot'
    ).split(' ')
  );
  function deuxLieux(m, q, t) {
    if (/\d|\b(?:si|gagne\w*|recois|touche\w*|combien de fois|souvent|billet|avion|loyer|tenir|en moyenne)\b/.test(t)) return null;
    const S = C.norm(q);
    if (C.periodes(S, M(), false).P.length) return null;
    const E = connu(t),
      K = E.filter((x) => x.t === 'cat' || x.t === 'grp'),
      Z = lieuxDits(t),
      dits = E.filter((x) => x.t === 'ville' || x.t === 'zone');
    if (!Z.length || Z.length > 2 || K.length > 1 || E.some((x) => x.t === 'march') || dits.length > Z.length) return null;
    // rien d'autre dans la phrase : un mot inconnu, et c'est peut-être une autre question
    const vus = new Set(E.flatMap((x) => String(x.mot).split(' ')));
    if (t.split(' ').some((w) => !VOC_VIE.has(w) && !vus.has(w))) return null;
    const sens = (t.match(/\b(plus|moins)\b/) || [])[1],
      deux = Z.length === 2;
    if (deux) {
      if (zoneDe(Z[0]) === zoneDe(Z[1])) return null;
      const qu = /\b(?:plus|moins)\b.*\bqu(?:e|i)? /.test(t) && !/\bou\b/.test(t);
      return {cadre: cadre({q, s0: S, m: 'deuxvies', vers: qu ? sens : null, ents: Z.concat(K)})};
    }
    if (!sens || /\b(?:le|la|les|au|ne|n) (?:plus|moins)\b|\b(?:combien|quoi|ouu)\b/.test(t)) return null;
    // « je dépense plus là-bas qu'avant ? » parle de deux moments, pas de deux endroits, sauf si tu y es
    if (/\bqu avant\b/.test(t) && !/\b(?:ici|depuis que je)\b/.test(t)) return null;
    const o = ailleurs(Z[0]);
    return o ? {cadre: cadre({q, s0: S, m: 'deuxvies', vers: sens, ents: [Z[0], o].concat(K)})} : null;
  }

  // les contrats nommés quelque part dans la phrase, sous leur premier nom : « mon opérateur… pour un forfait » n'en nomme qu'un
  const contratsDits = (t) => {
    const K = new Map();
    connu(t)
      .filter((x) => /^(?:cat|march)$/.test(x.t))
      .forEach((x) => NEO.contrats.nommes(' ' + (x.corrige || x.mot) + ' ').forEach((y) => K.has(y.id) || K.set(y.id, C.nomEnt(x))));
    return Array.from(new Set(K.values()));
  };

  // un contrat pas encore prélevé n'a aucun paiement à son nom : il se reconnaît à ses propres mots
  const contratsLus = (t) => {
    const L = contratsDits(t);
    return L.length || !NEO.contrats ? L : Array.from(new Set(NEO.contrats.nommes(' ' + t + ' ').map((k) => k.nom)));
  };

  // un contrat qui n'a encore rien pris : le loyer à venir, l'assurance qui commence
  const pasCommence = (t) => {
    const L = NEO.contrats ? NEO.contrats.nommes(' ' + t + ' ') : [];
    return L.length === 1 && L[0].des && !(L[0].ops || []).length ? L[0].nom : null;
  };

  /* ---------- les phrases qui y mènent ---------- */
  const TRAJET =
      '(?:apres|a la fin d(?:e|u)|au retour d(?:e|u)|en (?:rentrant|revenant) d(?:e|u)|une fois (?:rentree?|revenue?) d(?:e|u)|(?:quand|lorsque) (?:je|on) (?:rentre|rentrerai|rentrera|reviens|revient|reviendrai|reviendra|serai rentree?|sera rentre) d(?:e|u))',
    COMBIEN =
      '(?:(?:combien|il|me|m|reste|restera|resterait|restait|je|j|on|aurai|aura|ai|suis|serai|sera|a|quoi|d|argent|sur mon compte|solde|mon|ca|donne|donnera|fait|fera|est ce que|qu est ce qu|qu|en) ?)+';
  // un travail par semaine compte cinq jours, pas sept
  const TAF =
    /\b(?:au (?:travail|boulot|bureau|taf|taff)|a l (?:entreprise|agence)|(?:quand|les jours ouu) je (?:travaille|bosse)|jours? (?:de travail|travailles?|ouvres?))\b/;
  const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'],
    PASSE = '(?:passee?|prelevee?|payee?|payer|debitee?|parti|partie|tombee?|retiree?|pris|prise|sortie?|regle|reglee|encaisse|encaissee)',
    QUAND =
      '(?: (?:ce mois ci|ce mois|sur mon compte|du compte|en \\w+(?: \\d{4})?|cette semaine|hier|aujourd hui|ou pas encore|ou pas|ou non|pas encore|au moins|ou (?:est ce que )?(?:c est|ca reste|c) (?:encore |toujours )?(?:a venir|pas (?:encore )?(?:fait|passe|paye)|en attente|a payer|pour bientot)|ou (?:ca|il|elle) (?:va|arrive|doit)(?: (?:arriver|passer|tomber|venir|encore passer))?))*';
  const EST = '(?:est ce que |c est |c est quoi |c quoi |quoi |dis moi |montre moi |voir )?',
    MANGE =
      '(?:part|partira|partent|doit partir|doivent partir|va partir|vont partir|sera preleve|va etre preleve|est preleve|m est preleve|on me preleve|on va me prelever|on me prend|on va me prendre)';
  const ENTREE =
      /\b(?:loyers?|salaires?|payes?|paies?|primes?|virements?|prets?|credits?|remboursements?|cheques?|rentrees?|cadeaux? recu)\b/,
    VERBE = {
      fais: 'faire',
      vais: 'aller',
      va: 'aller',
      fait: 'faire',
      prends: 'prendre',
      prend: 'prendre',
      mange: 'manger',
      sors: 'sortir',
      sort: 'sortir',
      pars: 'partir',
      part: 'partir',
      commande: 'commander',
      achete: 'acheter',
      'm achete': 'acheter',
      's achete': 'acheter',
      paye: 'payer',
      bois: 'boire'
    },
    QUAND_ =
      '(?: (?:ce soir|ce midi|demain|demain soir|aujourd hui|ce week end|cette semaine|ce mois ci|maintenant|(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: soir)?))?',
    PASSE_ =
      '(?:ca va|ca passe|ca irait|ca ira|ca va aller|c est bon|c est ok|c est possible|c est jouable|c est faisable|c est large|ca le fait|ca craint|c est grave|c est chaud|c est trop|c est raisonnable|c est abuse|je peux|on peut|je suis large|je suis bien|(?:tu |t )en (?:penses|dis) quoi)',
    // la prochaine fois qu'un contrat ou un achat nommé doit partir
    prochaine = (mot) => {
      const E = connu(mot).filter((x) => x.t === 'cat' || x.t === 'march'),
        T = NEO.T,
        K = NEO.contrats.nommes(' ' + mot + ' ').find((x) => x.dates && x.dates.length),
        d = K && K.dates.map((y) => y.date).find((x) => x > M().today);
      // le nom du contrat, sans celui de l'assureur entre parenthèses
      if (d) return {d, nom: E.length ? mot : C.norm(K.nom.replace(/\s*\(.*?\)/g, '')).trim()};
      if (!E.length) return null;
      const L = C.dus(cadre({q: mot, s0: C.norm(mot), m: 'prochain', ents: E}), T.auj + 1, Math.min(T.N - 1, T.auj + 62));
      return L.length ? {d: T.date(L[0].i), nom: mot} : null;
    };
  const demainSi = (v) => (NEO.demain && NEO.demain.parle() ? {cadre: cadre({m: 'lendemain', v})} : null);
  R.unshift(
    // « j'ai payé combien de loyer ? », « l'assurance m'a pris combien ? » : pas encore, et voici quand
    [
      /^(?:j ai |on a |jai |ils ont |est ce que j ai )?(?:deja )?(?:paye|verse|donne|depense|mis|regle|pris)e?s? combien (?:de |d |a |pour |chez |en |au |aux )?(?:la |le |l |les |mon |ma |mes )?(.{3,30}?)(?: (?:pour l instant|en tout|au total|deja|jusqu ici))?$/,
      (m) => (pasCommence(m[1]) ? pasCommence(m[1]) + ' est déjà passé ?' : null)
    ],
    [
      /^combien (?:est ce que )?(?:j ai |on a |jai )(?:deja )?(?:paye|verse|donne|depense|mis|regle)e?s? (?:de |d |a |pour |chez |en |au |aux )?(?:la |le |l |les |mon |ma |mes )?(.{3,30}?)(?: (?:pour l instant|en tout|au total|deja|jusqu ici))?$/,
      (m) => (pasCommence(m[1]) ? pasCommence(m[1]) + ' est déjà passé ?' : null)
    ],
    [
      /^(?:la |le |l |les |mon |ma |mes )?(.{3,30}?) (?:(?:il|elle|ils|elles) )?(?:m a|m ont) (?:deja )?(?:pris|coute|prelevee?|preleve|retire|debite)(?: combien)?(?: (?:combien|pour l instant|en tout|au total|deja|jusqu ici))*$/,
      (m) => (pasCommence(m[1]) ? pasCommence(m[1]) + ' est déjà passé ?' : null)
    ],
    [
      /^(?:combien (?:est ce que )?(?:je|j|on) (?:depense|paye|mets|met|donne|verse|claque)|(?:je|j|on) (?:depense|paye|mets|met|donne|verse|claque) combien) (?:de |d |a |pour |chez |en |dans |au |aux )?(?:la |le |l |les |mon |ma |mes )?(.{3,30}?)(?: (?:par mois|chaque mois|tous les mois))?$/,
      (m) => (pasCommence(m[1]) ? 'combien je paye ' + pasCommence(m[1]) + ' par mois ?' : null)
    ],
    [
      /^(?:elle|il|ils|ca) (?:me )?(?:coute|revient a|revient|prend) combien (?:la |le |l |les |mon |ma |mes )?(.{3,30}?)(?: (?:par (?:mois|an)|a l annee|au mois|au total|en tout|finalement|en fait|du coup))*$/,
      (m) => (pasCommence(m[1]) ? "c'est combien par an " + pasCommence(m[1]) + ' ?' : null)
    ],
    // « et si mon forfait coûtait 20 € ? », « si je paye mon opérateur 20 € au lieu de 40 » : son prix change
    [
      /^(?:et )?si (?:(?:le prix de |la facture de |la facture )?(?:la |le |l |d |mon |ma )?(.{3,30}?) (?:me |ne )?(?:coute|coutait|couterait|vaut|valait|est|etait|serait|fait|faisait|revient|revenait|descend|tombe)(?: plus que| que)?(?: a)?|(?:je|j|on) (?:paye|payais|paie|payerais|payait) (?:plus que |que )?(?:la |le |l |mon |ma )?(.{3,30}?)(?: a| que| plus que| seulement)?) (\d+(?:[.,]\d+)?) euros(?: (?:par mois|le mois|seulement|au lieu de .+?))*(?: (?:(?:j |je |ca )?(?:economise|economiserais|gagne|gagnerais|change|changerait|fait|ferait|me fait)(?: combien| quoi)?))?$/,
      (m) => {
        const x = m[1] || m[2],
          k = NEO.contrats ? NEO.contrats.nommes(' ' + x + ' ') : [];
        return k.length === 1 && /^f:/.test(k[0].id) ? 'et si ' + x + ' passe à ' + m[3].replace('.', ',') + ' € par mois ?' : null;
      }
    ],
    // « et si je quitte mon assurance ? », « sans l'assurance j'aurais combien ? » : elle n'a pas commencé, ça change la suite
    [
      /^(?:et )?(?:si (?:je|j|on) (?:quitte|arrete(?: de payer)?|laisse tomber|lache|prends? (?:pas|plus)|garde (?:pas|plus)|reste pas (?:chez|a)|pars de(?: chez)?|me barre de(?: chez)?|avais (?:pas|jamais)(?: pris)?|n avais (?:pas|jamais)(?: pris)?)|sans) (?:de |d )?(?:la |le |l |les |mon |ma |mes )?(.{3,30}?)((?: (?:en|des|debut|fin) (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?: 20\d\d)?)?)(?: (?:j aurai|j aurais|il me reste|il me resterait|ca change|ca ferait|ca me fait|ca fait) (?:combien|quoi)((?: (?:a la |)(?:fin|debut) (?:\w+|du mois|de l annee))?))?$/,
      (m) => {
        const k = pasCommence(m[1]);
        if (!k) return null;
        if (/^loyer/i.test(k) && !m[2])
          return (m[3] ? "si je n'avais pas de loyer j'aurais combien" + m[3] : "et si je n'avais pas de loyer") + ' ?';
        return (m[3] ? "si j'arrête " + k + (m[2] || '') + " j'aurai combien" + m[3] : "et si j'arrête " + k + (m[2] || '')) + ' ?';
      }
    ],
    // « la vie est plus chère ici ? », « je dépense plus là-bas qu'ici ? »
    [
      /^(?=.*\b(?:plus|moins|ou|contre|entre|difference|autant|pareil|comparaison)\b)(?=.*\b(?:cher|cheres?|chers|coute\w*|depens\w*|vie|vivre|vis|vivais|claque\w*|budget)\b).{10,90}$/,
      deuxLieux
    ],
    // « j'ai dépensé combien là-bas par mois ? », « je vis avec combien ici ? » : ce que coûte un mois sur place
    [
      /^(?=.*\b(?:par mois|chaque mois|vis|vivais|vivre)\b)(?=.*\b(?:combien|quoi|budget)\b)(?=.*\b(?:depens\w*|coute\w*|claque\w*|vis|vivre|vivais|vie|budget)\b)(?!.*(?:\d|\b(?:si|peux|peut|pourrai\w*|faut|faudrait|reste|gagne\w*|loyer|en moyenne)\b)).{8,70}$/,
      (m, q, t) => {
        const E = connu(t),
          Z = lieuxDits(t),
          K = E.filter((x) => x.t === 'cat' || x.t === 'grp');
        if (
          Z.length !== 1 ||
          K.length > 1 ||
          E.length > K.length + 1 ||
          E.some((x) => x.t === 'march') ||
          C.periodes(C.norm(q), M(), false).P.length
        )
          return null;
        return {cadre: cadre({q, s0: C.norm(q), m: 'sejour', ents: Z.concat(K)})};
      }
    ],
    // « combien m'a coûté la voiture depuis que je l'ai ? » : depuis qu'elle est à toi
    [
      /^(?=.*\b(?:voiture|auto|caisse|bagnole)\b)(.{8,70}?) (?:depuis que je l ai(?: achetee?| eue?)?|depuis (?:l achat|son achat|que je l ai prise?))$/,
      (m) => (M().profil.voiture ? m[1] + " depuis que j'ai la voiture ?" : null)
    ],
    // « je peux mettre de l'argent de côté ce mois-ci ? » : combien, tout de suite
    [
      /^(?:est ce que )?(?:je|on) (?:peux|peut|pourrai|pourrais|pourra|pourrait|vais pouvoir|arriverai a|arrive a) (?:mettre|garder|epargner|economiser)(?: (?:un peu|quelque chose|un truc|de l argent|d argent|des sous|du fric|des thunes|de la thune))*(?: de cote)?(?: (ce mois ci|ce mois|le mois prochain|en [a-z]+|cette annee|bientot))?$/,
      (m, q, t) =>
        /de cote|epargner|economiser/.test(t)
          ? 'combien je peux mettre de côté ' + (m[1] && m[1] !== 'bientot' ? m[1] : 'par mois') + ' ?'
          : null
    ],
    // « combien je paie d'impôts ? », « quand je paie mes impôts ? »
    [
      /^(?:(?:quand|combien|a partir de quand) )?(?:est ce que )?(?:je|on) (?:paye|paie|dois payer|vais payer|payerai|paierai|devrai payer) (?:combien )?(?:mes |les |des |d |l |un |de |quoi comme )?impots?(?: sur le revenu)?(?: (?:quand|combien|cette annee|par an))?$/,
      (m, q, t) => (t === 'je vais payer des impots' ? null : 'je vais payer des impôts ?')
    ],
    // « combien j'ai payé pour le voyage ? » : le voyage, pas l'argent de poche
    [
      /^(?=.*\b(?:j ai|m a|on a)\b)(?=.*\b(?:combien|quoi)\b)(?=.*\b(?:depense|paye|mis|coute|claque|donne|laisse|verse)\b)(?!.*\b(?:reste|encore|pendant|sur place|a bord|par|si|deja|fois|projets?)\b).{8,70}$/,
      (m, q, t) => {
        // « payé » n'est pas ta paye
        const E = connu(t).filter((x) => !(x.t === 'cat' && B().REVENUS.includes(x.v[0])));
        return E.length === 1 && E[0].t === 'cat' && B().PROJETS.includes(E[0].v[0]) && !C.periodes(C.norm(q), M(), false).P.length
          ? "combien m'a coûté " + E[0].mot + ' ?'
          : null;
      }
    ],
    // « ça fait combien de temps que j'ai pas été payé ? »
    [
      /^(?:il y a |ca fait |depuis )?(?:combien de temps|longtemps) (?:que )?(?:je n ai|j ai|on m a|on ne m a|on m|je suis) ?(?:pas |plus |ete )*(?:eu (?:de |ma )?)?(?:paye|paie|salaire)e?$/,
      () => "quand j'ai été payé la dernière fois ?"
    ],
    [
      /^(?:c est quoi |quelles? (?:est|sont) |montre moi |voir )?(?:mes |les |ma |la )?(?:prochaine?s? (?:plus )?gross?e?s? (?:depenses?|factures?|sommes?|paiements?|sorties?)|(?:plus )?gross?e?s? (?:depenses?|factures?|sommes?|paiements?) (?:a venir|qui (?:arrivent|viennent|arrive|vient)|qui m attendent|prevue?s?|bientot))$/,
      (m, q) => ({cadre: cadre({q, s0: C.norm(q), m: 'grosvenir'})})
    ],
    // « et si je dépense rien en janvier ? », « et si on me paye pas en février ? »
    [
      /^(?:et )?si (?:je|on) (?:ne |n )?(?:depensais?|depense|achete|achetais?|achetait|depensait) (?:plus )?rien (?:en|pendant|au mois de|tout le mois de|de tout le mois de) ([a-z]+)$/,
      (m) => (MOIS.includes(m[1]) ? 'et si je vis avec 0 € en ' + m[1] + ' ?' : null)
    ],
    [
      /^(?:et )?si (?:on|mon patron|mon employeur|ma boite|ils|l entreprise) (?:ne )?me (?:paye|paie|paient|payent|verse|payait|paye) (?:pas|plus|rien)(?: (?:en|au mois de) ([a-z]+)| le mois prochain)?$/,
      (m, q, t) =>
        MOIS.includes(m[1])
          ? "et si je n'ai pas de paye en " + m[1] + ' ?'
          : / le mois prochain$/.test(t)
            ? "et si je n'ai pas de paye en " + B().fml(B().nextM(M().cur)).split(' ')[0] + ' ?'
            : "et si je n'ai pas ma paye ?"
    ],
    // « et si je rembourse Untel plus tard ? », « … en mars au lieu de février, ça change quoi ? »
    [
      /^(?:et )?si (?:je |on )(?:rembourse|rends l argent a|rends son argent a|rends|rend|decale|repousse|reporte|paye|paie) (?:le remboursement (?:de |a |d )?)?(.{2,25}?) (?:(?:d|de) (?:un|une|deux|trois|\d+) (?:mois|semaines?|jours?)|(?:un|deux|trois|\d+) (?:mois|semaines?|jours?) (?:plus tard|apres)|plus tard|le mois d apres|le mois prochain)$/,
      (m) => 'si je paye ' + m[1] + ' plus tard ?'
    ],
    [
      /^(?:et )?(?:si )?(?:je |on )(?:rembourse|rends l argent a|rends son argent a|rends|rend|paye|paie) (.{2,25}?) (?:en|au mois de) ([a-z]+) (?:au lieu de|et pas en|plutot qu en) [a-z]+(?: (?:ca|cela) (?:change|fait) quoi| c est grave| ca (?:pose|fait) (?:un )?probleme)?$/,
      (m) => (MOIS.includes(m[2]) ? 'si je paye ' + m[1] + ' en ' + m[2] + ' ?' : null)
    ],
    // « après mon master j'aurai combien ? », « combien j'aurai à 30 ans ? » : ces dates-là sont dans ton contrat et ton profil
    [
      /^(?=.*\b(?:combien|quoi)\b)(?=.*\b(?:j aurai|je serai|il me restera|j aurais)\b)(?=.*\b(?:apres (?:mon |le |ma |la )?(?:master|etudes|licence|alternance|apprentissage)|(?:a la )?fin (?:de mes|du|de mon|de ma) (?:etudes|master|licence|alternance|apprentissage)|quand j aurai (?:fini|mon) (?:mes |mon )?(?:etudes|master|diplome))\b).{12,80}$/,
      () => (M().traj && M().traj.hireM ? "combien j'aurai fin " + B().fml(M().traj.hireM) + ' ?' : null)
    ],
    [
      /^(?:et )?(?:combien (?:j aurai|je serai|il me restera)|j aurai combien|je serai a combien)(?: d argent| sur mon compte)? (?:a |a mes |pour mes |quand j aurai )(\d{2})(?: ans)?$/,
      (m) => {
        const n = String((M().profil || {}).ne_le || ''),
          d = /^\d{4}-\d\d-\d\d$/.test(n) ? +n.slice(0, 4) + +m[1] + n.slice(4) : '';
        return d > M().today && d < '2035' ? "combien j'aurai le " + B().fj(d) + ' ' + d.slice(0, 4) + ' ?' : null;
      }
    ],
    [
      /^quelles? (?:primes?|bonus) (?:est ce que )?(?:je|on) (?:peux|peut|pourrais|pourrai) (?:avoir|toucher|recevoir|demander|recuperer|gratter|obtenir)(?: .{0,25})?$/,
      () => 'quelles primes je peux avoir ?'
    ],
    [
      /^(?:combien (?:d argent |de sous )?|qu est ce que |quoi )(?:j ai |il me reste |je peux |on a )?(?:a )?(?:recuperer|encaisser)(?: quelque part)?$|^(?:j ai|il y a) (?:de l argent|des sous) a recuperer$/,
      () => "qui me doit de l'argent ?"
    ],
    // « ma banque affiche pas le même solde »
    [
      /^(?=.*\b(?:solde|chiffre|montant|somme|compte|total)\b)(?=.*\b(?:banque|appli|application|vrai|reel|bancaire)\b)(?=.*\b(?:different|differente|differents|pas pareils?|pas le meme|pas la meme|pas les memes|correspond\w* pas|colle pas|autre chose|autre chiffre|autre montant)\b).{12,90}$/,
      () => 'mon solde est faux'
    ],
    [
      /^(?:(?:tu as|t as|vous avez) (?:oublie|loupe|rate|zappe)|il (?:te )?manque|tu (?:ne )?(?:vois|comptes|as) pas) (?:une|un|ma|mon|des|mes|la|le|l) ?(?:depense|paiement|achat|operation|depenses|achats|paiements|operations|ticket|plein)(?: .{0,20})?$/,
      () => "pourquoi mon paiement n'est pas encore là ?"
    ],
    // « c'est quoi cette dépense de 12 euros ? »
    [
      /^(?:c est quoi|c etait quoi|a quoi correspond|d ouu? vient|explique(?: moi)?) (?:cette|la|le|ce|cet|l|mon|ma|les) (?:depense|achat|paiement|operation|debit|prelevement|truc|somme|montant|facture)s? (?:de|a) (\d+(?:\.\d+)?)(?: euros)?$/,
      (m) => "c'est quoi ce paiement de " + m[1].replace('.', ',') + ' € ?'
    ],
    // « le paiement du 22, c'était quoi ? » : une date, pas un prix
    [
      /^(?=.*\b(?:quoi|correspond)\b)(?:c est quoi |c etait quoi |a quoi correspond )?(?:le |la |les |mon |ma |mes |ce |cette |l )?(?:paiements?|depenses?|achats?|prelevements?|operations?|debits?|trucs?) (?:du |de la |de l |d |de )?(\d{1,2}(?:er)?(?: [a-z]+)?(?: \d{4})?|hier|avant hier)(?: (?:c est|c etait|ca correspond a|c) quoi| correspond a quoi)?$/,
      (m) => {
        const dit = ' ' + (/^\d/.test(m[1]) ? 'le ' : '') + m[1] + ' ',
          p = C.periodes(dit, M(), false).P[0],
          f = C.periodes(dit, M(), true).P[0];
        // « le truc du 7 janvier », dit fin décembre : celui qui vient
        if (f && f.a > M().today && B().diffDays(M().today, f.a) < 62 && / [a-z]{3}/.test(m[1])) return null;
        return p && p.jour && p.a <= M().today && M().ops.some((o) => o.date === p.a) ? "qu'est-ce qui s'est passé " + p.nom + ' ?' : null;
      }
    ],
    // « c'est quoi Untel ? », un nom lu sur le relevé sans être un marchand connu : son dernier paiement
    [
      /^(?:c est quoi|c est qui|qu est ce que c est|a quoi correspond)(?: que)?(?: le| la| ce| l)?(?: truc| paiement| nom)? ([a-z][a-z0-9]{2,14})$/,
      (m, q) => {
        if (connu(m[1]).length || C.VIDES.has(m[1]) || (NEO.mots && NEO.mots.lire(C.norm(q), q))) return null;
        const L = NEO.base(M()).L.filter((o) =>
          (' ' + NEO.plat((o.o || {}).libelle || '') + ' ' + NEO.plat((o.o || {}).note || '') + ' ').includes(' ' + m[1] + ' ')
        );
        return L.length && L.length < 4 && new Set(L.map((o) => o.cle)).size === 1
          ? "c'est quoi ce paiement de " + String(Math.abs(L[L.length - 1].v)).replace('.', ',') + ' € ?'
          : null;
      }
    ],
    // la peur du découvert, dite comme on la dit
    [
      /^(?:j ai (?:trop |vraiment )?peur|je m inquiete|je stresse|je flippe|je crains|je redoute|j angoisse) (?:de |d |que |a l idee de )?(?:ne )?(?:pas (?:y )?(?:tenir|arriver|m en sortir|finir)|finir (?:a decouvert|dans le rouge|sous zero)|etre (?:a decouvert|dans le rouge|sous zero|juste|a sec|en galere)|manquer)(?: (.{3,25}))?$/,
      (m) => 'je vais être à découvert' + (m[1] ? ' ' + m[1] : '') + ' ?'
    ],
    [
      /^(?:a partir de |a )?(?:quel jour|quelle date|quand) (?:je|on) (?:suis|serai|passe|tombe|tomberai|finis|finirai|vais etre|vais passer|vais tomber|vais finir) (?:a |dans le |en |sous )(?:decouvert|rouge|negatif|zero)$/,
      () => 'quand est-ce que je passe sous zéro ?'
    ],
    [
      /^(?:et )?(?:(?:a decouvert|dans le rouge|sous zero) de combien|de combien (?:je |on )(?:serai|serais|suis|vais etre|passe|passerai|tombe|tomberai|vais passer|vais tomber) (?:a decouvert|dans le rouge|sous zero|en negatif)|(?:je serai|je vais etre|je tombe|je descends|je vais descendre) (?:(?:a decouvert|dans le rouge|sous zero) )?(?:de|jusqu a) combien)$/,
      () => "mon solde le plus bas d'ici la paye ?"
    ],
    // les agios sont des frais bancaires
    [
      /^(?=.*\bagios?\b)(?!c est quoi (?:les |des |un |l )?agios?$|.*\b(?:veut dire|veulent dire|definition|explique\w*|signifie\w*)\b).{5,80}$/,
      (m, q, t) => {
        const x = t
          .replace(/\bd agios?\b/, 'de frais bancaires')
          .replace(/\b(?:les |des |mes |ces )?agios?\b/, 'frais bancaires')
          .replace(/ chez moi$/, '')
          .replace(/depuis que j ai (?:mon|ce) compte/, 'depuis le debut');
        return /^(?:c est combien |combien (?:font |coutent )?)?(?:de )?frais bancaires$/.test(x)
          ? 'combien la banque me prend de frais ?'
          : x + ' ?';
      }
    ],
    [
      /^(?:c est quoi|comment (?:marche|fonctionne|ca marche|avoir|demander|obtenir|je demande)|explique(?: moi)?) (?:un |l |une |le )?(?:acompte|avance)(?: (?:sur|de) (?:mon |le |la |ma )?(?:salaire|paye|paie))?$/,
      () => 'je peux demander un acompte ?'
    ],
    [
      /^comment (?:je (?:fais|peux faire) (?:pour )?|faire (?:pour )?|on fait (?:pour )?|je peux )?(?:avoir|gagner|trouver|recuperer|toucher|gratter) (\d+)(?: euros)? de plus$/,
      (m) => 'trouve-moi ' + m[1] + ' €'
    ],
    // une aide précise que la page ne calcule pas : ton agent la cherche
    [
      /^(?=.*\b(?:rsa|prime de noel|cheque energie|bourse|crous|visale|mobili jeune)\b)(?=.*\b(?:droit|avoir|toucher|touche|demander|recevoir|eligible|marche)\b).{6,70}$/,
      // … sauf si elle est déjà vérifiée : une de tes pistes, ou une aide écartée avec sa raison
      (m, q, t) => (NEO.gains && NEO.gains.connue(' ' + t + ' ') ? null : false)
    ],
    [
      /^(?:combien )?(?:je|on) (?:gagne|touche)(?: combien)? (?:par an|a l annee|chaque annee|sur l annee|sur un an|en un an)(?: en tout)?$/,
      () => 'combien je vais gagner en ' + M().payMois.slice(0, 4) + ' ?'
    ],
    [
      /^(?:combien |qu est ce qu |c est combien ce qu )?il me (?:reste|restera|resterait)(?: combien| quoi)? (?:apres avoir|une fois(?: que j ai)?|quand j aurai|quand j ai) tout payer? (?:(?:en|pour|au mois de|fin) ([a-z]+)|le mois prochain)$/,
      (m) => (!m[1] ? "combien j'aurai à la fin du mois prochain ?" : MOIS.includes(m[1]) ? "combien j'aurai fin " + m[1] + ' ?' : null)
    ],
    // « je veux acheter une moto à 1 500 € » : est-ce que ça passe ?
    [
      /^(?:je|on) (?:veux|voudrais|veut|voudrait|vais|va|compte|pense|aimerais|aimerait) (?:m |me |s |se )?(?:acheter|prendre|offrir|commander|payer) (un |une |des |le |la |l |les |mon |ma |mes )(.{2,30}?) (?:a|pour|de) (\d+(?:\.\d+)?)(?: euros)?$/,
      (m) =>
        /\b(?:mois|par|sur|credit)\b/.test(m[2]) ? null : "je peux m'acheter " + m[1] + m[2] + ' à ' + m[3].replace('.', ',') + ' € ?'
    ],
    // « j'ai acheté quoi sur tel site ? » : un nom de marchand, jamais vu ou non
    [
      /^(.*\b(?:achete|depense|paye|commande|pris|claque|mis|laisse)\b.*?) sur (?!(?:mon|ma|mes|le|la|les|l|un|une|ce|cette|ces|deux|trois|internet|place|compte|carte|credit|ligne|tout|toute|combien|quoi|moi|\d+)\b)([a-z][a-z0-9]{2,}(?: [a-z0-9]{2,})?)$/,
      (m) => (connu(m[2]).length || C.periodes(' ' + m[2] + ' ', M(), false).P.length ? null : m[1] + ' chez ' + m[2] + ' ?')
    ],
    // « je peux mettre 30 litres de gazole ? » : un achat, au prix dit ou au prix maximum du jour
    [
      /^(?:est ce que )?(?:je (?:peux|pourrais)|on peut) (?:me )?(?:mettre|prendre|remettre|acheter) (\d+(?:\.\d+)?) litres?(?: (?:de |d )?(essence|gazole|gasoil|diesel|carburant|sans plomb))?(?: a (\d+(?:\.\d+)?)(?: euros)?(?: (?:le|du) litre)?)?$/,
      (m) => {
        const g = window.MESURES ? MESURES.trouver(M(), 'gazole') : null,
          u = m[3] ? +m[3] : g && g.v;
        return u > 0 && u < 3.5
          ? 'je peux acheter ' +
              m[1].replace('.', ',') +
              ' litres de ' +
              (m[2] || 'carburant') +
              ' à ' +
              String(u).replace('.', ',') +
              ' € le litre ?'
          : null;
      }
    ],
    // « combien de litres j'ai mis la dernière fois ? » : le dernier plein, au prix maximum du litre
    [
      /^(?=.*\blitres?\b)(?=.*\b(?:derniere? fois|dernier plein|la derniere|dernier passage)\b).{8,70}$/,
      () => {
        const o = NEO.base(M())
          .L.filter((x) => x.cat === 'Essence' && x.v < 0)
          .pop();
        return o ? B().eur(-o.v) + " d'essence ça fait combien de litres ?" : null;
      }
    ],
    [
      /^(?:un |le |mon |faire (?:le |un ))plein (?:d essence |ca |me |il )*(?:coute|revient|fait)(?: a)? combien(?: en moyenne| d habitude)?$|^combien (?:ca )?me (?:coute|revient) (?:un |le |mon )plein(?: d essence)?$/,
      () => "combien je paye en essence d'habitude ?"
    ],
    // « le tabac va augmenter en 2027 ? » : la nouvelle, pas ta tendance d'une année qui n'a pas commencé
    [
      /^(?:est ce que )?(?:le |la |les |l )?(?:prix (?:du |de la |des |de l |d ))?(.{3,30}?) (?:va|vont) (?:encore |bientot )?(augmenter|baisser|monter|couter plus cher|couter moins cher)(?: (?:en|au|a|des|a partir de|l annee|le mois|bientot|cette).{0,25})$/,
      (m, q, t) => {
        const E = connu(m[1]);
        return E.length === 1 &&
          E[0].t === 'cat' &&
          !B().REVENUS.includes(E[0].v[0]) &&
          C.periodes(' ' + t + ' ', M(), true).P.some((p) => p.b > M().today)
          ? 'le prix ' + NEO.familier.duDe(m[1]) + ' va ' + (/baisser|moins/.test(m[2]) ? 'baisser' : 'augmenter') + ' ?'
          : null;
      }
    ],
    // « je peux arrêter mon forfait ? » : la date où l'engagement finit
    [
      /^(?:est ce que )?(?:je|on) (?:peux|peut|pourrais|pourrai) (?:deja )?(?:arreter|resilier|annuler|quitter|couper|stopper) (?:de payer )?(?:mon |ma |mes |le |la |l |les )?(.{3,30}?)(?: maintenant| quand| sans frais| tout de suite| gratuitement)?$/,
      (m) => {
        const E = connu(m[1]).filter((x) => /^(?:cat|march)$/.test(x.t));
        // le nom du vendeur, quand la phrase le dit : « mon forfait chez Untel »
        // un contrat qui n'a encore rien prélevé n'est connu que par son nom
        if (!E.length)
          return NEO.contrats.nommes(' ' + m[1] + ' ').length === 1 ? "je suis engagé jusqu'à quand chez " + m[1] + ' ?' : null;
        return contratsDits(m[1]).length === 1
          ? "je suis engagé jusqu'à quand chez " + (E.find((x) => x.t === 'march') || E[0]).mot + ' ?'
          : null;
      }
    ],
    [
      /^(?:est ce que )?(?:je|on) (?:peux|peut|pourrais|devrais|dois|vais) arreter (?:de fumer|le tabac|la clope|les (?:clopes|cigarettes))$/,
      () => "et si j'arrête le tabac ?"
    ],
    [
      /^(?=.*\b(?:forfait|abonnement (?:tel|telephone|mobile)|operateur)\b)(?=.*\b(?:le|les) moins chers?\b).{8,70}$/,
      () => 'un forfait moins cher ?'
    ],
    // « combien je dépense quand je sors ? »
    [
      /^(?=.*\bquand (?:je|on) (sors|sort|vais au resto|va au resto|mange dehors|vais au cine\w*|vais boire un (?:verre|coup)|fais la fete)\b)(?=.*\bcombien\b)(?=.*\b(?:depense|coute|claque|paye|laisse|mets)\b).{8,70}$/,
      (m) => 'combien je paye en ' + (/resto|mange/.test(m[1]) ? 'restauration rapide' : 'sorties') + " d'habitude ?"
    ],
    // « combien d'argent pour la semaine ? », « combien pour ce week-end ? »
    [
      /^(?:j ai )?combien (?:d argent |de budget |d euros |de sous |a depenser )?pour (.{3,30})$/,
      (m) => {
        const x = m[1]
            .replace(/^la semaine$/, 'cette semaine')
            .replace(/^le week end$/, 'ce week end')
            .replace(/^(?:le|finir le) mois$/, 'ce mois ci')
            .replace(/^la journee$/, 'aujourd hui'),
          per = C.periodes(' ' + x + ' ', M(), true);
        return per.P.length === 1 && !per.P[0].tout && per.P[0].b >= M().today && !per.s.replace(/[¤\s]/g, '')
          ? 'combien je peux dépenser ' + x + ' ?'
          : null;
      }
    ],
    [
      /^(?:c est quoi |c est combien |quel est |combien (?:est|fait) |donne moi )?(?:mon |le |ton )?reste a vivre$/,
      () => 'combien il me reste ?'
    ],
    [
      /^(?:qu est ce que je dois|je dois|qu est ce que j ai a|j ai quoi a|c est quoi ce que je dois|il faut que je) (?:faire|fasse)(?: quoi)? (?:cette semaine|aujourd hui|demain|en ce moment|ce week end|ces jours ci|bientot)$/,
      () => "qu'est-ce que j'ai à faire cette semaine ?"
    ],
    [
      /^quand (?:je |on )?(?:(?:vais|dois|devrai|commence a|vais commencer a) )?(?:payer|paye|paie|commence)(?: a payer)? (?:un |le |mon |du )?loyer$/,
      () => 'mon loyer commence quand ?'
    ],
    // « un resto à 30 € ce soir, ça va ? », « des baskets à 80 €, c'est bon ? » : un achat, sans verbe
    [
      new RegExp(
        '^((?:une?|des|le|la|les|\\d+) [a-z][a-z0-9 ]{2,28}?) (?:a|de|pour) (\\d+(?:\\.\\d+)?)(?: euros)?(' + QUAND_ + ') ' + PASSE_ + '$'
      ),
      (m) => (ENTREE.test(m[1]) ? null : 'je peux acheter ' + m[1] + ' a ' + m[2] + ' euros' + m[3] + ' ?')
    ],
    // « un resto à 30 € ce soir ? »
    [
      new RegExp('^(?:et )?((?:une?|des|\\d+) [a-z][a-z0-9 ]{2,28}?) (?:a|de|pour) (\\d+(?:\\.\\d+)?)(?: euros)?(' + QUAND_ + ')$'),
      (m, q) =>
        ENTREE.test(m[1]) ||
        !/\?\s*$/.test(q) ||
        (!m[3] &&
          !/\b(?:resto|restaurant|cine|cinema|jeu|jeux|plein|vetements?|chaussures|baskets|concert|soiree|verre|coiffeur)\b/.test(m[1]))
          ? null
          : 'je peux acheter ' + m[1] + ' a ' + m[2] + ' euros' + m[3] + ' ?'
    ],
    // « combien il me reste si j'enlève tout ce qui doit partir ? »
    [
      /^(?:il me (?:reste|restera(?:it)?) combien|combien (?:il )?(?:me )?(?:reste|restera(?:it)?)(?: t il)?|(?:j ai|j aurai|il y a) combien|combien (?:j ai|j aurai|il y a|d argent j ai))(?: vraiment| de vrai| de libre)? (?:si (?:j|je|on|tu) (?:enleves?|retires?|deduis|deduit|comptes? (?:pas|plus))|en (?:enlevant|retirant|deduisant|comptant)|une fois|apres avoir (?:enleve|retire|paye|deduit)|sans compter|sans)(?: (?:enlevee?s?|retiree?s?|payee?s?|passee?s?))? ?(?:tout|toutes?|tous)? ?(?:ce qui (?:doit|va|reste a) (?:partir|tomber|passer|payer|etre preleve)|ce que je dois (?:encore )?payer|(?:les |mes )(?:prelevements|charges(?: fixes)?|factures|abonnements|paiements? a venir|depenses fixes))(?: (?:a venir|payee?s?|passee?s?|enlevee?s?|avant (?:la|ma) paye))?$/,
      () => 'combien il me reste avant ma paye ?'
    ],
    // « le voyage va me mettre dans le rouge ? »
    [
      /^(?:est ce que )?(.{3,30}?) (?:va|vont|ca va) me (?:mettre|faire (?:passer|tomber|finir)) (?:dans (?:le rouge|la merde|la galere|le mal)|a decouvert|sous zero|a sec|en negatif)$/,
      (m) => {
        const V = NEO.contrats ? NEO.contrats.evenements() : [],
          v =
            V.find((x) => Array.from(x.mots || []).some((w) => new RegExp('\\b' + w + '\\b').test(m[1]))) ||
            (/^(?:le |mon |ce )?voyage$|^(?:les |mes )?vacances$/.test(m[1]) ? V[0] : null);
        if (v) return {cadre: cadre({m: 'rouge', voyage: v.e.id, nomme: v.nom})};
        const k = NEO.contrats
          ? NEO.contrats
              .nommes(' ' + m[1] + ' ')
              .slice()
              .sort((x, y) => (y.montant || 0) - (x.montant || 0))
          : [];
        return k.length && k[0].montant > 0
          ? {cadre: cadre({m: 'rouge', nomme: String(k[0].nom).replace(/ \([^)]*\)$/, ''), montant: k[0].montant})}
          : null;
      }
    ],
    // « c'est normal que l'assurance soit aussi chère ? », « pourquoi c'est si cher, le téléphone ? »
    [
      /^(?:c est normal|est ce (?:que c est )?normal|pourquoi|comment ca se fait)(?: que)? (?:c est (?:si|aussi|tellement) (chere?) (.{2,28})|(.{2,28}?) (?:soit|est|sont|soient|coute|coutent|c est) (?:aussi|si|tellement|autant)(?: chere?s?| elevee?s?)?)$/,
      (m, q, t) => {
        const k = /\b(?:cher|chere|cheres|chers|elevee?s?|autant)\b/.test(t) ? contratsLus(m[2] || m[3]) : [];
        return k.length ? k[k.length - 1] + ", c'est trop cher ?" : null;
      }
    ],
    // « combien mettre de côté pour ce que je dois à quelqu'un ? » : la date où tu les dois
    [
      /^(?:combien (?:il (?:me )?faut(?: que je mette)?|je (?:dois|devrais)(?: mettre)?)|combien|il (?:me )?faut(?: que je mette)? combien|je (?:dois|devrais) mettre combien)(?: d argent)?(?: mettre)? de cote (?:par mois )?(?:pour|afin de) (?:rembourser |rendre |payer )?(?:les |mes )?(?:(\d+(?:\.\d+)?)(?: euros)? )?(?:de |a |d |que je dois a |pour )?(.{3,20})$/,
      (m) => {
        const qui = NEO.familier.dette(m[2]) || NEO.familier.dette('a ' + m[2]),
          d = qui && M().dettes.list.find((x) => x.nom === qui),
          p = d && (d.prochaines || []).find((x) => !m[1] || Math.abs(Math.abs(B().n(x.montant)) - +m[1]) < 0.5);
        return p && p.date > M().today
          ? 'combien je dois mettre de côté par mois pour avoir ' +
              String(Math.abs(B().n(p.montant))).replace('.', ',') +
              ' € le ' +
              B().fj(p.date) +
              ' ?'
          : null;
      }
    ],
    // « pourquoi cet abonnement est à 12 € et pas 10 ? »
    [
      /^pourquoi (.{2,28}?) (?:c est|coute|est a|est|me coute|me prend|a augmente a|c etait) (\d+(?:\.\d+)?)(?: euros)?(?: et pas| au lieu de| plutot que| pas) (\d+(?:\.\d+)?)(?: euros)?$/,
      (m) => (contratsLus(m[1]).length === 1 ? 'le prix de ' + contratsLus(m[1])[0] + ' a augmenté ?' : null)
    ],
    // « je peux prendre un deuxième abonnement à 20 € ? » : chaque mois, pas une fois
    [
      /^(?:est ce que )?(?:je (?:peux|pourrais)|on peut|j aimerais|je veux|je voudrais) (?:prendre|m abonner|souscrire|me prendre|avoir|ajouter)(?: a)? (?:un |une )?(?:autre |nouvel |nouvelle |nouveau |deuxieme |second |seconde |2 eme |2 e )?(abonnement|forfait|salle(?: de sport| de muscu)?|assurance|box)(?: [a-z ]{2,20}?)? (?:a|de|pour) (\d+(?:\.\d+)?)(?: euros)?(?: par mois)?$/,
      (m) => 'et si je prends un abonnement à ' + m[2].replace('.', ',') + ' € par mois ?'
    ],
    // « c'est quoi qui part en premier en janvier ? »
    [
      /^(?:c est quoi |quoi |qu est ce )?(?:(?:ce )?qui (?:part|tombe|passe|sera preleve|est preleve)(?: est ce)?|le) (?:en premier|d abord|premier (?:prelevement|paiement|truc)(?: qui (?:part|tombe|passe))?)(?: (?:en|de|d) (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre))?$/,
      (m) =>
        !m[1] ||
        (B()
          .deMois(B().nextM(M().cur))
          .indexOf(B().MOISL ? B().MOISL[+B().nextM(M().cur).slice(5) - 1] : '-') >= 0 &&
          NEO.plat(B().fml(B().nextM(M().cur)))
            .trim()
            .startsWith(m[1]))
          ? "c'est quoi mon prochain prélèvement ?"
          : null
    ],
    // « quand je serai à zéro si je continue comme ça ? »
    [
      /^(?:(?:c est )?quand(?: que| est ce que)?|a partir de quand|dans combien de temps|quel jour) (?:je|j) (?:(?:serai|suis|vais etre|arrive|arriverai|tombe|tomberai|passe|passerai) (?:a (?:zero|sec|decouvert|0)|sous zero|dans le rouge)|(?:aurai|ai|vais avoir) plus (?:rien|d argent|un rond|de sous))(?: sur mon compte)?(?: (?:si je continue(?: comme ca| a ce rythme| ainsi)?|a ce rythme(?: la)?|comme ca|en continuant comme ca|a mon rythme))*$/,
      () => 'quand est-ce que je passe sous zéro ?'
    ],
    // « je gagne combien par jour ? »
    [
      /^(?:je (?:gagne|touche|suis payee?)|combien (?:je (?:gagne|touche|suis payee?)|ca me fait)|ca me fait combien|je me fais)(?: combien)?(?: a peu pres| environ| net| en net)? (?:par jour|a la journee|la journee|pour une journee|une journee)(?: de (?:travail|boulot|taf))?$/,
      () => ({cadre: cadre({m: 'gagnejour'})})
    ],
    // « Noël m'a coûté cher, l'année dernière ? »
    [
      /^(?:est ce que )?(noel|le nouvel an|le reveillon|paques|la saint valentin) (?:il |ca )?(?:m a|nous a|m avait) coute (?:cher|combien|beaucoup)(?: (l annee derniere|l an dernier|en \d{4}|cette annee))?$/,
      (m) => 'combien j ai depense a ' + m[1].replace(/^le /, 'le ') + (m[2] ? ' ' + m[2].replace(/^l a/, "l'a") : '') + ' ?'
    ],
    // « ma mère, je lui ai déjà rendu quelque chose ? »
    [
      /^(?:est ce que |et )?(?:(.{2,20}?) (?:je|j) (?:lui|l|leur) (?:ai|avais)(?: deja)?|(?:j ai|je t ai)(?: deja)?) (?:rendu|rembours\w*|redonne\w*)(?: (?:quelque chose|combien|un truc|de l argent|des sous|un peu|deja))*(?: (?:a |pour )?([a-z ]{2,20}?))?(?: ou pas| deja)?$/,
      (m, q, t) => {
        const qui = NEO.familier.dette(m[1] || m[2] || '') || NEO.familier.dette('a ' + (m[1] || m[2] || ''));
        if (!qui) return null;
        if (/\b(?:combien|quelque chose|un truc|un peu)\b/.test(t)) return "j'ai remboursé combien à " + C.aLui(qui) + ' ?';
        return m[1] ? "j'ai remboursé " + C.aLui(qui) + ' ?' : null; // dite simplement, la question a déjà sa réponse : oui ou pas encore
      }
    ],
    // « combien j'aurai économisé si je fume plus pendant un an ? »
    [
      /^(?:combien (?:j (?:aurai|aurais|economise|economiserai|economiserais)|je (?:gagne|gagnerai|gagnerais)|ca me (?:ferait|fait|fera))(?: (?:economise\w*|economiser|gagne\w*|mis de cote|d economies?|en plus))?|(?:j|je) (?:economise|gagne|economiserais) combien) si je (?:ne )?fume (?:pas|plus)(?: du tout)?(?: (?:pendant|durant|en|sur|par) .{2,12})?$/,
      () => "j'économise combien si j'arrête le tabac ?"
    ],
    // « combien coûte un plein ? » : ce que tu y mets d'habitude
    [
      /^(?=.*\b(?:me|mon|ma) )(?:combien (?:ca )?(?:me )?(?:coute|vaut|fait)|c est combien|ca (?:me )?(?:coute|fait) combien) (?:un |le |mon )?plein(?: (?:d essence|de gazole|de gasoil|de (?:la|ma) voiture|pour (?:la|ma) voiture|chez moi))?$/,
      () => "combien je paye en essence d'habitude ?"
    ],
    // « j'ai oublié de payer un truc ? »
    [
      /^(?:est ce qu il y a |il y a |y a t il |est ce que |y a )?(?:(?:un truc|quelque chose|une facture|des trucs|un paiement|des paiements|des factures) (?:que )?)?(?:j ai|j aurais) (?:rien )?(?:oublie\w*|zappe\w*|loupe\w*|rate\w*)(?: (?:de |a )?(?:payer|regler|rembourser))?(?: (?:quelque chose|un truc|une facture|des trucs|des factures|un paiement))?$/,
      () => ({cadre: cadre({m: 'oubli'})})
    ],
    [
      /^(?:est ce que )?(?:j ai|je suis|il y a|y a t il|y a)(?: un| des| en)? (?:retards?|impayes?|paiements? en retard|factures? en retard|en retard)(?: (?:de|sur|dans) (?:paiements?|mes paiements|mes factures|un paiement|une facture|quelque chose))?$/,
      () => ({cadre: cadre({m: 'oubli'})})
    ],
    // « combien par week-end ? »
    [
      /^(?:combien je (?:depense|claque|mets)|je (?:depense|claque|mets) combien)(?: a peu pres| environ| en moyenne)? (?:par|chaque|tous les|a chaque) (?:week end|weekend|we)s?(?: en moyenne)?$/,
      () => 'combien je dépense en moyenne le week-end ?'
    ],
    // « combien il me restera quand j'aurai tout remboursé ? »
    [
      /^(?:combien (?:il me restera(?:it)?|j aurai|d argent j aurai)|(?:il me restera(?:it)?|j aurai) combien)(?: sur mon compte)? (?:quand|une fois que|apres (?:que|avoir)|une fois)(?: j aurai| j ai| avoir)? ?(?:tout|toutes mes dettes|mes dettes|fini de (?:tout )?)? ?(?:rembourse\w*|rendu\w*|rendre)(?: tout(?:es)?(?: mes dettes)?| mes dettes| tout le monde)?$/,
      () => {
        const f =
          M().dettes.fin ||
          []
            .concat(...M().dettes.list.map((x) => (x.prochaines || []).map((y) => y.date)))
            .sort()
            .slice(-1)[0];
        return f ? "combien j'aurai le " + B().fj(f) + ' ' + f.slice(0, 4) + ' ?' : null;
      }
    ],
    [
      /^(?:une fois |quand j aurai |apres avoir )(?:tout |fini de (?:tout )?)?(?:rembourse\w*|rendu\w*|rendre)(?: tout(?:es)?(?: mes dettes)?| mes dettes| tout le monde)? (?:(?:il me restera(?:it)?|j aurai) combien|combien (?:il me restera(?:it)?|j aurai))(?: sur mon compte)?$/,
      () => {
        const f = []
          .concat(...M().dettes.list.map((x) => (x.prochaines || []).map((y) => y.date)))
          .sort()
          .slice(-1)[0];
        return f ? "combien j'aurai le " + B().fj(f) + ' ' + f.slice(0, 4) + ' ?' : null;
      }
    ],
    // « je suis mieux que l'année dernière à la même date ? »
    [
      /^(?:est ce que )?(?:je (?:suis|m en sors|vais|gere)|j en suis|c est|ma situation est) (?:mieux|moins bien|plus riche|plus a l aise|plus large)(?: gere\w*)? (?:que|qu) (?:l annee derniere|l an dernier|l annee d avant|il y a un an)(?: (?:a la meme (?:date|periode)|a (?:la )?meme epoque|au meme moment|a cette periode|a noel))?$/,
      () => ({cadre: cadre({m: 'mieuxqu'})})
    ],
    // ce que ton compte ne dit pas : le trajet d'une journée, une ligne coupée
    [
      /^(?:qu est ce qui se passe|qu est ce qu il se passe|il se passe quoi|ca fait quoi|je risque quoi) si .{2,20} (?:me|m) (?:coupe|coupent|resilie|suspend|suspendent|bloque|bloquent)\b/,
      () => false
    ],
    [
      /^(?:c est )?quand (?:est ce )?(?:que )?j ai le plus (?:d argent|de sous|de thunes?)(?: (?:dans|sur|pendant) (?:le|un) mois)?$/,
      () => "mon solde le plus haut, c'était quand ?"
    ],
    // « y'a un truc que je ne comprends pas : … » : la question vient après
    [
      /^(?:mais |et |bon )?(?:il )?y a (?:un|une|quelque) (?:truc|chose) (?:que je (?:ne )?(?:comprends?|pige|capte|saisis?)(?: pas| plus| pas bien)?|bizarre|qui (?:me )?(?:va pas|chiffonne|derange)) (?:c est (?:que )?)?(.{8,})$/,
      (m) => m[1]
    ],
    // « tel abonnement a déjà été payé ? » : un contrat, pas la paye
    [
      /^(.{3,30}?)(?: il| elle| ils| elles| ca)? (?:a|ont|est|sont)(?: t il| t elle)? (?:deja |bien )?(?:ete )?(?:deja |bien )?(?:payer|payee?s?|prelever|prelevee?s?|debiter|debitee?s?)(?: ce mois ci| ce mois| ou pas| ou non)?$/,
      (m) => {
        const k = contratsLus(m[1]);
        // un projet se paye en une ou deux fois : « fini, ou combien il reste » répond mieux
        return k.length === 1 && !connu(m[1]).some((x) => x.t === 'cat' && B().PROJETS.includes(x.v[0]))
          ? k[0] + ' est déjà passé ce mois-ci ?'
          : null;
      }
    ],
    // « mon assurance, ils commencent à prendre quand ? », « … va me prendre combien et à quelle date ? »
    [
      /^(?:quand (?:est ce que )?|a quelle date (?:est ce que )?|quel jour (?:est ce que )?)?(.{3,30}?)(?: il| ils| elle| elles| ca| on)? (?:me |m )?(?:(?:commencent?|va commencer|vont commencer)(?: a (?:me )?(?:prendre|prelever|debiter|facturer|payer))?|prend|prennent|prelevent?|debitent?|(?:va|vont) (?:me )?(?:prendre|prelever|debiter|tomber|passer|partir))(?: (?:combien|quand|et|a quelle date|quel jour|le combien|c est|mon argent|l argent|de l argent))*$/,
      (m, q, t) =>
        /\b(?:quand|date|quel jour|le combien)\b/.test(t) && contratsLus(m[1]).length === 1
          ? "c'est quand le prochain prélèvement " + contratsLus(m[1])[0] + ' ?'
          : null
    ],
    // « à quoi ça sert, cet abonnement ? »
    [
      /^(?:a quoi (?:ca |il |elle )?sert (.{2,30})|(.{2,30}?) (?:ca |il |elle )?sert a quoi|a quoi ca (?:me )?sert (.{2,30}))$/,
      (m) => {
        const k = contratsLus(m[1] || m[2] || m[3]);
        return k.length === 1 ? "c'est quoi " + k[0] + ' ?' : null;
      }
    ],
    // « combien j'économise si je passe chez un autre opérateur ? » : la piste qui porte ce nom
    [
      /^(?:(?:combien )?(?:j|je) (?:economiserais?|economiserai|economise|gagne|gagnerais?|gagnerai)(?: combien)?|ca me fer(?:ait|a) (?:economiser|gagner) combien|combien ca me fer(?:ait|a) (?:economiser|gagner)) si je (?:passe|passais|vais|allais|change|changeais|pars|partais|prends|prenais)(?: pour| chez| a| au)? (.{3,30})$/,
      (m) => {
        const r = NEO.gains && NEO.gains.nommee(' ' + m[1] + ' ');
        if (r && r.p) return r.p.nom + ', ça vaut le coup ?';
        return /operateur|forfait/.test(m[1])
          ? 'comment payer moins cher mon téléphone ?'
          : /assur/.test(m[1])
            ? 'comment payer moins cher mon assurance ?'
            : null;
      }
    ],
    // « pourquoi 800 et pas 900 ? » : deux payes, ou le net et ce qui arrive
    [
      /^pourquoi (?:j ai (?:eu |touche |recu )?|je touche |c est |on m a (?:donne |verse |paye )?)?(\d{3,4})(?: euros)?(?: et)? (?:et pas|au lieu de|pas|plutot que) (\d{3,4})(?: euros)?$/,
      (m) => {
        const b = B(),
          L = NEO.fiche && NEO.fiche.payes ? NEO.fiche.payes().map((x) => Math.floor(x.v)) : [],
          p = M().salaireMois(M().payMois),
          vu = (v) => L.some((x) => Math.abs(x - v) <= 1),
          pres = (v, w) => w > 0 && Math.abs(v - w) <= 2;
        if (vu(+m[1]) && vu(+m[2])) return +m[1] < +m[2] ? 'pourquoi ma paye a baissé ?' : 'pourquoi ma paye a augmenté ?';
        return b.n(p) > 0 && (pres(+m[1], p) || pres(+m[2], p)) ? 'combien je gagne net ?' : null;
      }
    ],
    // de l'argent prêté à quelqu'un n'est pas un achat
    [
      /^(?:hier |ce matin |tout a l heure )?(?:j ai|je viens de|j avais|je dois) (?:pret(?:e|er|ee)|avance[r]?|depanne[r]?) .*\b(?:potes?|amis?|amies?|copains?|collegues?|voisine?s?|cousine?s?|quelqu un|mecs?|gars|connaissances?)\b/,
      () => false
    ],
    // « le 13e mois », « combien d'heures sup » : rien de tout ça ne se lit sur un compte
    [/\b(?:13|treizieme) ?(?:e|eme|ieme)? mois\b/, () => false],
    [
      /^(?:est ce que )?(?:mes |les |j ai (?:fait |des |combien d )?|combien d |on me paye (?:mes |les )?)(?:heures? (?:sup\w*|en plus))\b/,
      () => false
    ],
    [
      /^(?:c est quand|quand (?:est ce que )?(?:commencent|debutent|sont|c est)?|(?:les|a quand) )(?: ?(?:les|des))? ?(?:prochaine?s? )?soldes(?: (?:d hiver|d ete|en \w+|ici|chez nous|commencent quand|c est quand))*$/,
      () => false
    ],
    // « c'est quoi l'abonnement à 12 € ? »
    [
      /^(?:c est quoi|c quoi|ca correspond a quoi|a quoi correspond) (?:le|la|l|les|ce|cet|cette|ces) ?(?:abonnement|prelevement|truc|paiement|achat|retrait|virement|depense|montant|somme|debit|operation|ligne)?s? ?(?:a|de) (\d+(?:\.\d+)?)(?: euros| balles)?$/,
      (m) => "c'est quoi ce paiement de " + m[1].replace('.', ',') + ' € ?'
    ],
    // « les 100 € de ma carte » : ce que l'employeur y a mis
    [
      /^(?:c est quoi |c quoi |d ouu viennent |a quoi servent )?(?:les|mes|ces) (\d+(?:\.\d+)?)(?: euros)? (?:de|d|sur|chez) (?:la |ma |l )?(.{2,25})$/,
      (m) => {
        const k = (M().profil || {}).carte_resto,
          nom = k && NEO.plat(String(k.nom || k.marque || '')).trim(),
          tot = k && k.verse && k.verse.length ? B().sum(k.verse, (x) => B().n(x.total)) : 0;
        return k &&
          (/^(?:carte resto|carte|tickets? resto)$/.test(m[2]) ||
            (nom && m[2] === nom) ||
            (NEO.fiche && NEO.fiche.carte && NEO.fiche.carte(' ' + m[2] + ' ')))
          ? 'combien il y a sur ma carte resto ?'
          : null;
      }
    ],
    // « mon argent va durer combien de temps ? », « je tiens combien de temps comme ça ? »
    [
      /^(?:(?:mon argent|mes sous|ma thune|mon solde|ce que j ai|ca|ce qu il me reste|ce qui me reste) (?:va |vont |peut |peuvent )?(?:me )?(?:durer|tenir|dure|durent|tient|tiennent)|(?:je|on) (?:peux |peut |vais |va )?(?:tenir|tiens|tient)) (?:combien de temps|jusqu a quand|encore combien de temps|longtemps)(?: (?:a ce rythme|a mon rythme|comme ca|encore|la|si je continue(?: comme ca)?))*$/,
      () => 'quand est-ce que je passe sous zéro ?'
    ],
    // « combien de repas je peux payer avec la carte ? »
    [
      /^combien de (?:repas|restos?|fois|plats?|kebabs?|sandwich\w*|menus?|courses) .*\b(?:avec|sur) (?:la|ma) carte(?: resto| restaurant| ticket\w*(?: resto\w*)?)?$/,
      (m, q, t) => ((M().profil || {}).carte_resto && !/carte (?:bleue|bancaire)/.test(t) ? 'combien il y a sur ma carte resto ?' : null)
    ],
    // « payer la dette d'abord ou mettre de côté ? »
    [
      /^(?:c est quoi (?:le )?mieux|(?:est ce que )?(?:c est|ce serait|il vaut) mieux(?: de| d)?|vaut mieux|je (?:dois|devrais)|je ferais mieux de) (?:rembourser|payer|finir|solder) (?:la |ma |mes |les )dettes?(?: d abord| en premier| maintenant)? ou (?:bien )?(?:de )?(?:garder|mettre|economiser|epargner|attendre)\b.*$/,
      () => {
        const d = M()
          .dettes.list.slice()
          .sort((x, y) => y.reste - x.reste)[0];
        return d ? 'et si je rembourse ' + C.aLui(d.nom) + ' plus vite ?' : null;
      }
    ],
    // « la dernière chose que j'ai payée »
    [
      /^(?:c est quoi |c etait quoi |quelle est |quel est |montre moi )?(?:la |le |ma |mon )?(?:derniere?|dernier) (?:chose|truc|achat|depense|machin|paiement)(?: que j ai (?:paye\w*|achete\w*|fait\w*|depense\w*|pris\w*))?(?: c est quoi| c etait quoi)?$/,
      () => "c'est quoi ma dernière dépense ?"
    ],
    // « depuis que je suis en apprentissage, j'ai gagné combien ? » : le début du contrat
    [
      /^(.*?) ?\bdepuis (?:que (?:je suis (?:en apprentissage|apprentie?|en alternance|alternante?|en contrat)|(?:je|j) (?:bosse|ai commence)(?: ici| la| a (?:bosser|travailler|taffer)| mon (?:contrat|apprentissage))?)|(?:le debut de )?mon (?:apprentissage|alternance))\b ?(.*)$/,
      (m) => {
        const x = (m[1] + ' ' + m[2])
          .replace(/\ben tout\b/, ' ')
          .replace(/ +/g, ' ')
          .trim();
        return ((M().profil || {}).contrat || {}).debut && x ? x + ' depuis mon contrat ?' : null;
      }
    ],
    // « la voiture me coûte combien en tout ? » : depuis que tu l'as
    [
      /^(.{2,30}?) (?:ca )?me (?:coute|revient)(?: a)? combien (?:en tout|au total)$/,
      (m) => (connu(m[1]).length ? m[1] + " m'a coûté combien en tout ?" : null)
    ],
    // « mes charges fixes en février ? » : celles qui viennent, sauf si la phrase regarde derrière ou parle de ce mois-ci
    [
      new RegExp(
        '^(?!.*\\b(?:j ai (?!de )|ai je|avais|etait|etaient|a ete|ont ete|dernier\\w*|passee?|coutaient|habitu\\w*|d habitude|moyenne|si|sans|arret\\w*|resili\\w*|supprim\\w*|coup\\w*|pourquoi|part|pourcentage|trop|normal\\w*|compar\\w*|plus|moins)\\b)(?:.{0,40} )?charges fixes(?: (?:ca|elles|vont|me|sont|c|est|font|feront|couteront|coutent|faire|combien|de))* (?:en|de|d|pour|au mois de|du mois de) (' +
          MOIS.join('|') +
          ')(?: (20\\d\\d))?(?: (?:ca|c|est|elles|font|fera|fait|feront|combien|quoi))*$'
      ),
      (m, q, t) => {
        const mo = moisQuiVient(m[1], m[2]),
          futur = m[2] || /\b(?:vont|font|fera|feront|couteront|vais|devrai)\b/.test(t);
        // sans année, le mois le plus proche : en décembre, « novembre » est derrière et « mars » devant
        if (!mo || mo <= M().cur || (!futur && mo > Array.from({length: 6}).reduce((x) => B().nextM(x), M().cur))) return null;
        return 'les charges fixes ' + B().deM(mo) + ' ?';
      }
    ],
    // « mes dettes en mars ? » : le mois de mars qui vient
    [
      new RegExp(
        '^(?:mes |les )?(?:dettes?|remboursements?)(?: a (?:rendre|payer))? (?:en|de|d|pour|au mois de|du mois de) (' +
          MOIS.join('|') +
          ')(?: (20\\d\\d))?$'
      ),
      (m) => {
        const mo = moisQuiVient(m[1], m[2]);
        return mo ? 'combien je dois rendre en ' + m[1] + ' ' + mo.slice(0, 4) + ' ?' : null;
      }
    ],
    // « mes charges fixes par mois ? », « total de mes prélèvements par mois ? » : ce qui part tout seul, au prix d'aujourd'hui
    [
      /^(?:(?:combien|le total|total|le montant|montant|c est quoi|ca fait combien) )?(?:(?:de|d|des|du|j ai de|j ai|je paye de|je paye|font|fait|coutent|me coutent|sont) )*(?:mes |les )?(?:charges(?: fixes)?|prelevements)(?: (?:automatiques?|mensuel(?:le)?s?))?(?: (?:par mois|en tout|chaque mois|tous les mois|au total|du mois|c est combien|ca fait combien))+$/,
      () => "c'est quoi mes abonnements ?"
    ],
    // « quelle part de ma paye part en courses ? », « le tabac, c'est combien de ma paye ? »
    [
      /^(?:quelle part|quel pourcentage|combien(?: de pour ?cents?| de pourcentage)?) (?:de |d )?(?:ma |mon |la )?(?:paye|paie|salaire) (?:(?:que |est ce que )?(?:je |j )?(?:part|passe|va|vont|partent|passent|mets?|depense|claque|donne|laisse|utilise) )(.{3,40})$/,
      (m) => partDePaye(m[1])
    ],
    [
      /^(.{3,40}?) (?:c est|ca fait|ca represente|ca prend|ca mange|represente(?:nt)?|pesent?|prennent|prend|mangent?) (?:quelle part|quel pourcentage|combien(?: de pour ?cents?)?) (?:de|dans|sur) (?:ma |mon )?(?:paye|paie|salaire)$/,
      (m) => partDePaye(m[1])
    ],
    // « mes abonnements, c'est quelle part de ma paye ? »
    [
      /^(?:mes |les )?(?:abonnements?|prelevements?|charges(?: fixes)?)(?: et (?:prelevements?|abonnements?))? (?:c est|ca fait|ca represente|represente(?:nt)?|pesent?|prennent|mangent) (?:quelle part|quel pourcentage|combien(?: de pourcents?| de %)?|combien) (?:de|dans|sur) (?:ma |mon )?(?:paye|paie|salaire|budget)$/,
      () => ({cadre: cadre({m: 'abos', s0: ' quelle part de ma paye part en abonnements '})})
    ],
    // « un téléphone à 700 € en 10 fois ? »
    [
      /^(?!.*\b(?:j ai|j avais|a ete|ont ete|il y a|combien j|cote|economis\w*|epargn\w*|gagn\w*|avoir|reunir|atteindre|trouver|rembours\w*|rendre|depens\w*|vivre|tenir)\b)(?:.{0,60}?)\b(\d+(?:\.\d+)?)(?: euros)?(?: a (?:payer|regler))? en (\d{1,2}|deux|trois|quatre|dix|douze) (?:fois|mensualites?|mois)\b(?: (?:sans frais|ca (?:fait|donne) (?:combien|quoi)(?: par mois)?|c est (?:combien|possible|bon|jouable|mieux)(?: par mois)?|par mois|je peux|ca passe|ca va|combien par mois))*$/,
      (m) => {
        const n = {deux: 2, trois: 3, quatre: 4, dix: 10, douze: 12}[m[2]] || +m[2];
        return n > 1 && +m[1] > n ? {cadre: cadre({m: 'enfois', prix: +m[1], n})} : null;
      }
    ],
    // « annule la dernière dépense » : ce que tu as noté toi-même
    [
      /^(?:tu peux |peux tu |je (?:veux|voudrais|peux) |comment (?:je peux |on peut )?)?(?:annule[rsz]?|supprime[rsz]?|efface[rsz]?|enleve[rsz]?|retire[rsz]?|oublie[rsz]?)(?: moi)? (?:la |ma |cette |l |les |mes )?(?:derniere |dernieres )?(?:depense|operation|saisie|ligne|note|entree|truc)s?(?: (?:que j ai|que je viens de|notee?s?|ajoutee?s?|d avant|de tout a l heure).*)?$/,
      () => ({cadre: cadre({m: 'annulernote'})})
    ],
    // « tu regardes mon compte tous les jours ? », « à quelle heure ma banque se met à jour ? »
    [
      /^(?:est ce que )?(?:tu (?:regardes?|verifies?|lis|suis|surveilles?|consultes?|checkes?|passes?)(?: sur)? (?:mon |mes |le |les )?(?:comptes?|banque|solde|operations?|chiffres?)?(?: .*)?(?:tous les (?:jours|matins|soirs)|chaque (?:jour|matin|soir|heure)|souvent|tous les combien|quand|a quelle heure|toutes les heures|tout le temps)|(?:a quelle heure|quand|tous les combien|tu|ca|la page|l appli|ma banque|mon solde|mon compte)(?: est ce que)?(?: (?:tu|ma banque|mon solde|mon compte|la page|l appli|ca|c est|les chiffres|mes chiffres))?(?: (?:te|se|est|sont))? (?:mets?|met|mis|mise?s?|actualises?|actualisee?s?|rafraichi\w*) a jour(?: (?:quand|a quelle heure|tous les jours|tous les combien|chaque jour|le matin))?|(?:a quelle heure|quand|tous les combien) (?:tu|ma banque|la page|l appli)(?: (?:te|se|t|s))? actualise\w*)$/,
      () => ({cadre: cadre({m: 'horaires'})})
    ],
    // « qui je rembourse en premier ? »
    [
      /^(?:c est )?(?:qui|quoi|quelle dette|laquelle|a qui)(?: est ce que)? je (?:rembourse|paye|paie|rends|dois (?:rembourser|payer|rendre)|regle)(?: l argent)? (?:en premier|d abord|en priorite)$/,
      () => (M().dettes.reste > 0 ? {cadre: cadre({m: 'premierdu'})} : null)
    ],
    // « combien je roule par mois ? »
    [
      /^(?:combien (?:de (?:km|kms|kilometres?|bornes) (?:je|j)(?: est ce que je)? (?:fais|parcours|roule)|je (?:roule|fais de (?:km|kms|kilometres?|bornes)))|je (?:roule|fais) combien(?: de (?:km|kms|kilometres?|bornes))?)(?: (?:par (?:mois|semaine|jour|an)|en un mois|a peu pres|en moyenne|environ))*$/,
      (m, q, t) => {
        const b = B(),
          v = b.r2(
            b.sum(
              NEO.base(M()).L.filter((o) => o.v < 0 && o.cat === 'Essence' && o.date > b.addDays(M().today, -30)),
              (o) => -o.v
            )
          );
        return v > 0 ? {cadre: cadre({m: 'kmmois', n: null, dose: v, par: (t.match(/ par (semaine|jour|an)\b/) || [])[1] || null})} : null;
      }
    ],
    // « je vais finir le mois dans le vert ? »
    [
      /^(?:est ce que )?(?:je|on) (?:vais |va )?(?:finir|finis|finit|terminer|termine|passer|reste|rester|etre|suis|serai) (?:bien )?(le mois|ce mois ci|ce mois|l annee|fin \w+|a la fin du mois|\w+)? ?(?:dans le|en|au) (vert|positif|plus)(?: (?:a la fin du mois|fin du mois|ce mois ci))?$/,
      (m) => {
        const fin = m[1] && !/mois|^bien$/.test(m[1]) ? m[1].replace(/^(?:fin )?/, 'fin ') : 'fin du mois',
          P0_ = C.periodes(' ' + (/l annee/.test(fin) ? 'fin de l annee' : fin) + ' ', M(), true).P[0];
        return P0_ && P0_.b > M().today ? {cadre: cadre({m: 'vert', per: [Object.assign({}, P0_, {a: P0_.b})]})} : null;
      }
    ],
    // « combien je gagnerai dans 3 ans ? » : la paye de ce mois-là
    [
      /^(?:combien (?:je (?:gagnerai|toucherai|serai paye|vais gagner|vais toucher)|on me paiera)|je (?:gagnerai|toucherai|serai paye|vais gagner) combien)(?: par mois)? dans (\d+|un|une) (ans?|annees?|mois)$/,
      (m) => {
        const k = (/^une?$/.test(m[1]) ? 1 : +m[1]) * (/^mois/.test(m[2]) ? 1 : 12);
        let x = M().cur;
        for (let i = 0; i < k && k <= 96; i++) x = B().nextM(x);
        return k <= 96 ? 'combien je gagnerai en ' + B().fml(x) + ' ?' : null;
      }
    ],
    // « qu'est-ce qui a le plus augmenté depuis septembre ? »
    [
      /^(?:qu est ce qui|c est quoi qui|quoi|quelles? depenses?|quel poste) (?:a|ont|m a) (?:le |la )?plus (augmente|baisse|monte|diminue|grimpe)( .+)?$/,
      (m) => "qu'est-ce qui a " + (/baisse|diminue/.test(m[1]) ? 'baissé' : 'augmenté') + (m[2] || '') + ' ?'
    ],
    // « quel jour mon salaire tombe ? », « janvier, je serai payé combien ? »
    [
      /^(?:quel jour|a quelle date|vers quelle date) (?:est ce que )?(?:mon |ma |le |la )(?:salaire|paye|paie) (?:tombe|arrive|passe|est verse\w*|vient)$/,
      () => "c'est quand ma prochaine paye ?"
    ],
    [
      /^(?:en |pour |au mois de )?(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) (?:je|j) (?:serai|suis|vais etre) paye combien$/,
      (m) => 'combien va faire ma paye de ' + m[1] + ' ?'
    ],
    // « j'ai pas été payé en janvier, c'est normal ? »
    [
      /^j ai (?:pas|rien) (?:ete payee?|eu (?:ma |de )?(?:paye|paie|salaire)|touche(?: (?:ma |de )?(?:paye|paie|salaire))?|recu (?:ma |de )?(?:paye|paie|salaire))(?: (?:en|de|pour|au mois de))? (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|ce mois ci)(?: (?:c est|est ce que c est|est ce) (?:normal|grave|bizarre))?(?: pourquoi)?$/,
      (m) => "j'ai pas reçu ma paye de " + m[1]
    ],
    // « les 50 €, c'est passé ? »
    [
      /^(?:les|mes|le) (\d+(?:\.\d+)?)(?: euros)? (?:c est|ca c est|ils sont|est|sont|a ete|ont ete)(?: bien| deja)? (?:passee?s?|partie?s?|prelevee?s?|debitee?s?|payee?s?)(?: quand)?$/,
      (m) => "c'est quoi ce paiement de " + m[1].replace('.', ',') + ' € ?'
    ],
    // « tu te bases sur quoi ? »
    [
      /^(?:tu (?:te bases?|calcules?|sais|fais)|t as calcule|tu as calcule|ca vient|ca sort) (?:sur quoi|comment|avec quoi|d ouu?|d apres quoi|ca comment)(?: (?:pour|que|je|tout|tes|ces|ce|ca) .*)?$/,
      (m, q, t) =>
        /\bpar jour\b/.test(t) ? 'pourquoi ce chiffre par jour ?' : /\bpaye|salaire\b/.test(t) ? null : "d'où viennent ces chiffres ?"
    ],
    // « c'est mieux de rembourser ou de garder l'argent ? »
    [
      /^(?:c est quoi (?:le )?mieux|(?:est ce que )?(?:c est|ce serait|il vaut) mieux(?: de)?|vaut mieux|je (?:dois|devrais)|je ferais mieux de)(?: entre)? rembourser (.{3,20}?)(?: d abord| maintenant| tout de suite)? ou (?:bien )?(?:de )?(?:garder|mettre|economiser|epargner|attendre|laisser|faire|avancer)\b.*$/,
      (m) => {
        const qui = NEO.familier.dette(m[1]);
        return qui ? 'et si je rembourse ' + C.aLui(qui) + ' plus vite ?' : null;
      }
    ],
    // « combien mettre de côté pour le loyer ? »
    [
      /^(?:combien (?:il (?:me )?faut(?: que je mette)?|il faudrait(?: que je mette)?|je (?:dois|devrais)(?: mettre)?)|il (?:me )?faut(?: que je mette)? combien)(?: d argent)?(?: mettre)? de cote (?:pour|avant) (?:le |mon |un |l |de )?(?:loyer|appart\w*|demenag\w*|logement|partir|caution|studio|maison)$/,
      () => 'il me faut combien de côté pour déménager ?'
    ],
    // « combien j'aurai le 31 si je sors pas ? »
    [
      /^(?:il me restera(?:it)? combien|combien il me restera(?:it)?|combien j aurais?|j aurais? combien|combien j aurai) (?:le (?:30|31|28)(?: \w+)?|fin (?:du mois|\w+)|a la fin du mois) (?:si je (?:ne )?sors (?:pas|plus)|sans (?:sortir|(?:les |mes )?sorties))$/,
      (m, q, t) => {
        const x = t.match(/janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre/);
        return "combien j'aurai fin " + (x ? x[0] : B().MOISL ? B().MOISL[+M().cur.slice(5) - 1] : 'du mois') + ' sans sorties ?';
      }
    ],
    [/^(?:et )?si je (?:ne )?sors (?:pas|plus)(?: du tout)?$/, () => "et si j'arrête les sorties ?"],
    [
      /^(?:et )?si je (?:ne )?(?:mange|bouffe) (?:pas|plus) (?:dehors|au resto|a l exterieur)(?: du tout)?$/,
      () => "et si j'arrête les restos ?"
    ],
    [/^(?:et )?si je (?:ne )?fume (?:pas|plus)(?: du tout)?$/, () => "et si j'arrête le tabac ?"],
    // « et si je dépense rien en sorties ? »
    [
      /^(?:et )?si je (?:ne )?(?:depense|mets|claque|achete) (?:plus rien|rien|zero|0)(?: du tout)? (?:en|dans|pour|au|aux) (?:les |le |la |l )?(.{3,24})$/,
      (m) =>
        connu(m[1]).some((y) => y.t === 'cat' || y.t === 'march') && !C.periodes(' ' + m[1] + ' ', M(), true).P.length
          ? "et si j'arrête " + m[1] + ' ?'
          : null
    ],
    // « je peux me payer 2 cinés ? », « faire 3 pleins ce mois-ci ? », « aller 2 fois au resto ? » : autant de fois ton prix habituel, jamais 2 €
    [
      new RegExp(
        '^(?:est ce que )?(?:je|on) (?:peux|peut|pourrais|pourrai|pourra) (?:me |m |nous |encore )*(?:permettre|payer|offrir|faire|refaire|acheter|prendre|commander|aller) (?:encore )?(?:(\\d{1,2}) (?:fois (?:a |au |aux |a la |chez )?)?((?!euros|jours?|mois|semaines?|ans?|heures?)[a-z][a-z ]{2,28}?)|(?:a |au |aux |a la |a l |chez )?([a-z][a-z ]{2,28}?) (\\d{1,2}) fois)(' +
          QUAND_ +
          ')$'
      ),
      (m) => {
        const n = +(m[1] || m[4]),
          mot = m[2] || m[3];
        if (n < 2 || /\b(?:a|de|pour) \d|\beuros?\b|\bpar\b|\bchaque\b|\btous les\b|\bpersonnes?\b/.test(mot)) return null;
        const lis = (w) => C.comprendre('je peux acheter un ' + w + m[5] + ' ?', null, {tel: 1}),
          k0 = lis(mot),
          k = k0 && k0.ents.length ? k0 : lis(mot.replace(/s(?= |$)/g, '')),
          u = k && /^(?:acheter|envie)$/.test(k.m) && k.ents.length === 1 && C.usuel(k.ents[0]);
        if (!k || !/^(?:acheter|envie)$/.test(k.m)) return null;
        return {
          cadre: u
            ? C.avec(k, {
                m: 'acheter',
                prix: B().r2(n * u.v),
                fois: {n, u: u.v, par: null},
                usuel: u,
                mots: [],
                min: null,
                max: null,
                lu: 1
              })
            : Object.assign(k, {lu: 1})
        };
      }
    ],
    // « combien de restos je peux me faire ? », « … avec 50 € ? »
    [
      /^(?:combien de (?!temps|jours|mois|semaines|fois par|euros)(?:(fois) )?(.{3,24}?) (?:je|on) (?:peux|peut|pourrais|pourrai) (?:me |m |nous |encore )*(?:permettre|payer|offrir|faire|acheter|prendre|aller)|combien de fois (?:je|on) (?:peux|peut|pourrais|pourrai) (?:me |m |nous |encore )*(?:permettre|payer|offrir|faire|acheter|prendre|aller|manger) (?:a |au |aux |a la |a l |chez |le |la |les |un |une )?(.{3,24}?))(?: avec (\d+(?:\.\d+)?)(?: euros)?)?(?: (?:ce mois ci|d ici (?:a )?(?:ma |la )?paye|avant ma paye|jusqu a ma paye|encore|maintenant|cette semaine))?$/,
      (m) => {
        const mot = (m[3] || m[2]).replace(/s(?= |$)/g, ''),
          k = m[1] && !m[3] ? null : C.comprendre('je peux acheter un ' + mot + ' ?', null, {tel: 1}),
          u = k && /^(?:acheter|envie)$/.test(k.m) && k.ents.length === 1 && C.usuel(k.ents[0]);
        return u ? {cadre: cadre({m: 'combienfois', ents: k.ents, usuel: u, v: m[4] ? +m[4] : null})} : null;
      }
    ],
    // « si je fais le plein demain, ça passe ? », « si je vais au resto ce soir, c'est bon ? »
    [
      new RegExp('^(?:et )?si (?:je |on )(' + Object.keys(VERBE).join('|') + ') (.{3,40}?) ' + PASSE_ + '$'),
      (m) =>
        /\bpar (?:jour|semaine|mois|an)\b|\brien\b|\btous les\b|\bchaque\b/.test(m[2]) || ENTREE.test(m[2])
          ? null
          : 'je peux ' + VERBE[m[1]] + ' ' + m[2] + ' ?'
    ],
    // « il me reste combien après l'assurance ? » : le solde, une fois ce prélèvement parti
    [
      /^(?:(?:il me (?:reste|restera|resterait)|j aurai|j ai|j aurais|il reste|ca me laisse|je serai a|je suis a) combien|combien (?:il me (?:reste|restera|resterait)|j aurai|j ai|j aurais|ca me laisse|me reste t il))(?: sur mon compte)? (?:apres|une fois)(?: avoir paye)? (?:l |le |la |les |mon |ma |mes )?(.{2,30}?)(?: (?:payee?s?|passee?s?|partie?s?))?$/,
      (m, q, t) => {
        const y = ENTREE.test(m[1].replace(/loyers?/, '')) ? null : prochaine(m[1]);
        if (!y) return null;
        // un contrat qui commence bien plus tard : sa date d'abord
        if (y.d > B().addDays(M().today, 62)) return "c'est quand mon " + y.nom + ' ?';
        const dit = 'combien il me restera après ' + y.nom + ' ?';
        return / (?:combien il me restera|combien j aurai) apres (?:l |le |la |les |mon |ma |mes )?/.test(' ' + t) &&
          t.endsWith(' ' + y.nom)
          ? null
          : dit;
      }
    ],
    // « si je prends un abonnement à la salle à 25 € » : une somme de plus chaque mois
    [
      /^(?:et )?(?:si (?:je|on) (?:prends|prenais|souscris|m abonne a|me prends|reprends|paye|ajoute|mets)|je peux (?:prendre|me prendre|souscrire|m abonner a|ajouter)) (?:un |une |l |le |la )?((?:abonnement|abo|forfait|mutuelle|assurance|salle de sport|salle de muscu|salle)(?: .{2,30}?)?) (?:a|de|pour) (\d+(?:\.\d+)?)(?: euros)?(?: (?:par mois|mensuels?|chaque mois|tous les mois))?(?: ca (?:va|passe|change quoi|donne quoi|fait quoi))?$/,
      (m, q, t) =>
        /\bpar an\b|\bpar semaine\b|\bau lieu\b/.test(t) || (/^(?:abonnement|abo)$/.test(m[1]) && / par mois/.test(t))
          ? null
          : 'et si je prends un abonnement à ' + m[2].replace('.', ',') + ' € par mois ?'
    ],
    // « combien de temps je tiens avec 1 000 € ? », « 1 000 €, ça me dure combien de temps ? »
    [
      /^(?:combien (?:de (?:temps|jours|mois) (?:je (?:tiens|tiendrais|tiendrai|peux tenir|vis|peux vivre)|ca (?:me )?(?:dure|durerait|tient|fait))|(?:je (?:tiens|tiendrais|peux tenir)) de (?:temps|jours|mois)) avec (\d+)(?: euros)?|(?:je (?:tiens|tiendrais|peux tenir|vis|peux vivre)|ca (?:me )?(?:dure|tient)) combien de (?:temps|jours|mois) avec (\d+)(?: euros)?|avec (\d+)(?: euros)? (?:je (?:tiens|tiendrais|peux tenir|vis)) (?:combien de (?:temps|jours|mois)|jusqu a quand)|(\d+)(?: euros)? (?:ca )?(?:me )?(?:dure|durent|dureraient|tient|fait tenir) combien de (?:temps|jours|mois))$/,
      (m) => ({cadre: cadre({m: 'dure', v: +(m[1] || m[2] || m[3] || m[4])})})
    ],
    // « mon opérateur m'a pris combien depuis septembre ? »
    [
      /^(.{2,28}?) m (?:a|ont) (?:pris|preleve|coute|debite|pompe|facture|ponctionne) combien((?: .{3,30})?)$/,
      (m) => {
        const E = connu(m[1]).filter((x) => x.t === 'cat' || x.t === 'march');
        return E.length === 1 && !/\b(?:ca|tu|vous|mere|maman|pere|papa)\b/.test(m[1])
          ? "combien j'ai dépensé " + (E[0].t === 'march' ? 'chez ' : 'en ') + C.nomEnt(E[0]) + m[2] + ' ?'
          : null;
      }
    ],
    // « j'ai une amende de 35 €, je fais comment ? » : une somme à sortir
    [
      new RegExp(
        '^j ai (une?|mon|ma|le|la) (?:(?:petite?|grosse?) )?(.{3,24}?) (?:a|de) (\\d+(?:\\.\\d+)?)(?: euros)?(?: (?:a payer|a regler|qui arrive))?(' +
          QUAND_ +
          ') (?:je fais comment|comment je fais|je fais quoi|je peux payer|je peux la payer|je peux le payer|' +
          PASSE_ +
          ')$'
      ),
      (m) =>
        ENTREE.test(m[2]) || /\b(?:recu|gagne|depense|paye|dette|budget|retard|decouvert)\b/.test(m[2])
          ? null
          : 'je peux payer ' + m[1] + ' ' + m[2] + ' a ' + m[3] + ' euros' + m[4] + ' ?'
    ],
    // « j'arrête le tabac, je gagne combien ? »
    [
      /^(?:si )?j arrete ((?:de |d |le |la |l |les |mon |ma |mes )?.{2,30}?) (?:je |j |ca me |ca )(?:gagne|economise|recupere|fait gagner|fait economiser|fait|rapporte|aurai|aurais|gagnerais|economiserais) (?:combien|quoi)(?: (?:par mois|par an))?$/,
      (m) => "et si j'arrête " + m[1] + ' ?'
    ],
    // « j'ai pas mangé dehors depuis quand ? » : la dernière fois
    [
      /^(?:(?:j ai|je n ai|je suis|je ne suis) (?:pas|plus) (.{3,40}?) depuis (?:quand|combien de temps)|(?:depuis (?:quand|combien de temps)|ca fait combien de temps que) (?:est ce que )?(?:j ai|je n ai|je suis|je ne suis) (?:pas|plus) (.{3,40}?))$/,
      (m) => "c'est quand la dernière fois que j'ai " + (m[1] || m[2]).replace(/ (?:de |d |du |des )/, ' ') + ' ?'
    ],
    // « combien je gagnerais si j'étais à 78 % ? »
    [
      /^(?:combien (?:je|j) (?:gagnerais|toucherais|gagnerai|serais paye|aurais|ferais)|(?:je|j) (?:gagnerais|toucherais|serais paye|aurais|gagnerai) combien|(?:ca|ce) (?:ferait|serait) combien ma paye)(?: (?:si j etais|si on me payait|si j etais paye|si je passais))?(?: (?:a|avec))? (\d{2,3})(?: (?:pour ?cent|pourcents?))?(?: du smic)?$/,
      (m, q) => (/%|pour ?cent/i.test(q) && +m[1] >= 25 && +m[1] <= 110 ? {cadre: cadre({m: 'bienpaye', ton: 'pc', v: +m[1]})} : null)
    ],
    // « c'est quand que je passe à la 3e année ? » : ce que ton année change à ta paye
    [
      /^(?:quand |c est quand )?(?:je passe|je serai|je vais passer|je suis)(?: paye)? (?:a la|en|a) (?:2 ?e|3 ?e|2 ?eme|3 ?eme|deuxieme|troisieme|seconde) annee(?: quand)?$/,
      () => 'je suis bien payé ?'
    ],
    // « c'est quoi la meilleure chose à faire là maintenant ? »
    [
      /^(?:c est quoi |quelle est |quel est |dis moi |quoi )?(?:la meilleure chose|le mieux|le plus urgent|le plus important|la priorite|la premiere chose|le truc le plus (?:important|urgent)|de plus urgent)(?: a faire)?(?: pour moi)?(?: (?:la|maintenant|tout de suite|aujourd hui|en ce moment))*(?: c est quoi)?$/,
      () => 'je fais quoi maintenant ?'
    ],
    // « combien j'aurai de côté dans un an ? » : rien n'est mis à part, c'est ton compte
    [
      /^(?:combien (?:j aurai|j aurais)(?: d argent)? de cote|(?:j aurai|j aurais) combien de cote) (dans .{3,20}|en .{3,20}|fin .{3,20}|a noel.{0,20}|a la fin .{3,20})$/,
      (m) => "combien j'aurai " + m[1] + ' ?'
    ],
    // « quel jour j'ai le moins d'argent ? » : ton solde le plus bas, pas ton jour le moins cher
    [
      /^(?:quel jour|c est quand que|quand est ce que|quand|a quel moment) (?:j ai|je suis) (?:le moins (?:d argent|de sous|de thunes?|riche)|le plus (?:pauvre|bas))(?: (?:sur mon compte|dans le mois|du mois))?$/,
      () => 'mon solde le plus bas ?'
    ],
    // « le téléphone, il finit d'être payé quand ? » : il se paie avec le forfait, jusqu'à la fin de l'engagement
    [
      /^(?:(?:le |mon |l )?(?:tel|telephone|portable|iphone)(?: (?:il|c))? (?:finit|fini|est fini|sera fini|termine)(?: (?:d etre|de|d))?(?: (?:paye|payer))? quand|quand (?:j aurai|j ai|est ce que j aurai) (?:fini|termine) de payer (?:le |mon |l )?(?:tel|telephone|portable|iphone))$/,
      () => {
        const k =
          NEO.contrats && (NEO.contrats.nommes('telephone') || []).find((x) => /t[ée]l[ée]phone/i.test(x.cat) && !/assurance/i.test(x.cat));
        return k && !M().dettes.list.some((d) => d.reste > 0 && /t[ée]l[ée]phone|iphone/i.test(d.nom + ' ' + (d.objet || '')))
          ? "je suis engagé jusqu'à quand chez " + (B().PERSO.operateur || 'mon opérateur') + ' ?'
          : null;
      }
    ],
    // « pourquoi je paye deux fois la même chose ? »
    [
      /^(?:pourquoi (?:(?:je (?:paye|paie|suis preleve par|suis debite par|suis preleve)|on me (?:prend|preleve|debite)|j ai) (.{2,24}?)|(.{2,20}?) (?:me (?:preleve|debite|prend|prelevent)|passe)) (?:deux|2|trois|3|plusieurs) (?:fois|prelevements?)|pourquoi (?:je suis|on m a) (?:preleve|debite) (?:deux|2|trois|3|plusieurs) fois (?:par|pour|chez) (.{2,24}?))(?: (?:par mois|ce mois ci|dans le mois|chaque mois))?$/,
      (m) => {
        const E = connu(m[1] || m[2] || m[3]).filter((x) => x.t === 'cat' || x.t === 'march');
        return E.length === 1 && memes(E[0]).length ? {cadre: cadre({m: 'plusieursfois', ents: E})} : null;
      }
    ],
    // « si je dépense 30 € aujourd'hui, j'aurai combien par jour demain ? », « combien par jour demain si je claque 30 € aujourd'hui ? », « et demain, combien par jour ? »
    [
      /^(?:et )?(?:si )?(?:je |on )(?:depense|depensais?|claque|claquais?|mets|mettais?|lache|sors|crame|flambe|utilise|fais) (\d+(?:\.\d+)?)(?: euros| balles| de plus)* aujourd hui (?=.*\b(?:combien|quoi|change)\b)(?=.*\b(?:demain|par jour)\b)(?!.*\b(?:semaine|mois|paye|an|annee|solde|compte)\b).{4,60}$/,
      (m) => demainSi(+m[1])
    ],
    [
      /^(?:(?:j aurai|j ai|j aurais|il me reste|il me restera|il me resterait|ca fait|ca fera|ca me fait|on a) )?combien (?:(?:j aurai|j aurais|j ai|il me reste|il me restera|il me resterait|je pourrai depenser|je peux depenser|ca fait|ca fera) )?(?:(?:par jour )?demain|par jour) si (?:je |on )(?:depense|depensais?|claque|claquais?|mets|mettais?|lache|sors|crame|flambe|utilise|fais) (\d+(?:\.\d+)?)(?: euros| balles)* aujourd hui$/,
      (m) => demainSi(+m[1])
    ],
    [
      /^(?:et )?(?:demain (?:j aurai|j ai|j aurais|il me restera|il me reste|ca fera|ca fait|ce sera|je pourrai depenser) combien par jour|combien (?:(?:j aurai|j ai|il me restera|ca fera|ca fait) )?par jour demain|demain combien par jour|demain (?:c est|ce sera) combien par jour)$/,
      () => demainSi(null)
    ],
    // « et si je ne dépense rien jusqu'au réveillon ? » : autant de jours sans rien, aujourd'hui compris
    [
      /^(?:et )?si (?:je|on) (?:ne |n )?(?:depensais?|depense|achete|achetais?|achetait|depensait) (?:plus )?rien (?:jusqu a |jusqu au |jusqu en |d ici |avant |jusqu aux )(?!la paye|la paie|ma paye|ma paie|le salaire|mon salaire)(.{3,30})$/,
      (m) => {
        const b = B(),
          g = NEO.plusTard && NEO.plusTard.date(C.norm('avant ' + m[1])),
          p = C.periodes(' ' + m[1] + ' ', M(), true).P[0],
          j = g && g.le && g.le.fete ? g.le.b : p && !p.tout ? (p.jour ? p.a : p.b) : null,
          n = j ? b.diffDays(M().today, j) + 1 : 0;
        return n < 2
          ? null
          : n >= M().fdm.jours
            ? "et si je ne dépense rien jusqu'à la paye ?"
            : 'et si je ne dépense rien pendant ' + n + ' jours ?';
      }
    ],
    // « si j'avais 1200 de paye, je serais à combien fin juin ? »
    [
      /^(?:et )?si (?:j avais|j ai|j aurais|je (?:touchais|touche|recevais|recois|gagnais|gagne)|on me (?:donnait|payait|donne|paye)|(?:ma paye|mon salaire) (?:etait|est|passait|passe)(?: a| de)?) (\d{3,5}(?:\.\d+)?)(?: euros)? (?:de |comme |en )?(?:paye|paie|salaire|net)s?(?: par mois| net| nets| chaque mois)?(?: (.{4,60}))?$/,
      (m, q, t) =>
        /\b(?:de plus|en plus|une fois)\b/.test(t) ? null : 'et si je gagne ' + m[1] + ' € par mois' + (m[2] ? ', ' + m[2] : ' ?')
    ],
    // « tu as regardé mon compte quand ? », « mes chiffres datent de quand ? »
    ...[
      /^(?:(?:c est |c etait )?(?:quand|quel jour|a quelle heure)|(?:c est |c etait )?(?:quand )?(?:la |ta )?derniere fois(?: que)?|depuis quand)(?: est ce)?(?: que)? (?:tu as|t as|tu l as|tu m as|tu) (?:deja )?(?:regarde\w*|lu|lis|vu|vois|verifie\w*|consulte\w*|releve\w*|actualise\w*|mis a jour|mets a jour)(?: a jour)? (?:mon|mes|le|les|ma) (?:compte|comptes|solde|banque|operations?|chiffres?|depenses?)(?: (?:en banque|bancaire|pour la derniere fois|la derniere fois))?$/,
      /^(?:est ce que )?(?:tu as|t as|tu) (?:deja )?(?:regarde\w*|lu|lis|vu|vois|verifie\w*|consulte\w*|releve\w*|actualise\w*|mis a jour|mets a jour) (?:mon|mes|le|les|ma) (?:compte|comptes|solde|banque|operations?|chiffres?|depenses?)(?: (?:c est |c etait )?(?:quand|quel jour|a quelle heure|il y a combien de temps|quand la derniere fois|pour la derniere fois quand))$/,
      /^(?:mon solde|mes chiffres|les chiffres|tes chiffres|mes donnees|mes comptes|ces chiffres|le solde|mes infos) (?:il |ils |elles |ca )?(?:date|datent|remonte|remontent|vient|sont) (?:de |a |d )?(?:quand|quel jour|quelle date)$|^(?:de quand|a quand) (?:date|datent|remonte|remontent) (?:mon solde|mes chiffres|les chiffres|tes chiffres|mes donnees|ces chiffres|le solde|mes comptes)$/
    ].map((re) => [re, (m, q) => ({cadre: cadre({q, s0: C.norm(q), m: 'vubanque'})})]),
    // « je suis à combien de dépenses ce mois-ci ? », « j'en suis à combien en tabac ? »
    [
      /^(?:je|j en|on|on en) (?:suis|est) (?:rendue? )?a combien (?:de |d |en |niveau |sur |pour )(.{3,45})$/,
      (m) => {
        const x = m[1].replace(/^(?:les |la |le |l |mes )/, '');
        if (/^depenses?\b/.test(x)) return "combien j'ai dépensé" + x.replace(/^depenses?/, '') + ' ?';
        return connu(x).some((y) => y.t === 'cat' || y.t === 'march') ? "combien j'ai dépensé en " + x + ' ?' : null;
      }
    ],
    // les plus courtes : « mes charges fixes », « quoi à payer ? », « où économiser ? »
    [
      new RegExp('^' + EST + 'mes (?:charges(?: fixes| mensuelles| du mois)?|frais fixes|prelevements(?: automatiques| mensuels)?)$'),
      () => 'mes abonnements'
    ],
    [
      /^(?:quoi|qu est ce que j ai|j ai quoi|il y a quoi|y a quoi|qu est ce qu il y a) (?:a|comme choses? a|encore a) payer(?: bientot)?$/,
      () => 'ce qui doit partir'
    ],
    [
      /^(?:(?:ouu?|comment|sur quoi) (?:je peux |on peut |je pourrais )?|je (?:veux|voudrais) |j aimerais |aide moi a )(?:economiser|faire des economies|gratter|rogner)$/,
      () => 'où je peux dépenser moins ?'
    ],
    [
      /^(?:ca|est ce que ca|c) (?:va passer|passe|passera|le fait|va le faire|tient|tiendra) (?:jusqu a|jusqu au|pour) (?:la |ma |mon )?(?:paye|paie|salaire|fin du mois|bout du mois)$/,
      () => "je vais tenir jusqu'à la paye ?"
    ],
    // « combien part demain ? », « combien doit partir le mois prochain ? », « on me prend combien le 5 janvier ? »
    ...[
      [new RegExp('^combien ' + MANGE + ' (.{3,30})$'), 1],
      [new RegExp('^(?:il |ca )?' + MANGE + ' combien (.{3,30})$'), 1],
      [new RegExp('^(.{3,30}?) (?:il |ca )?' + MANGE + ' combien$'), 1]
    ].map(([re, k]) => [
      re,
      (m) => {
        const per = C.periodes(' ' + m[k] + ' ', M(), true),
          p = per.P[0];
        return per.P.length === 1 && !p.tout && p.b > M().today && !per.s.replace(/[¤\s]/g, '')
          ? "qu'est-ce qui doit partir " + m[k] + ' ?'
          : null;
      }
    ]),
    [
      /^(?:j ai |il me reste |il reste )?(?:combien|quoi) (?:d argent |de sous |de fric )?(?:j ai |il me reste |il reste )?en poche$|^(?:j ai |il me reste )(?:combien|quoi) en poche$/,
      () => "combien j'ai sur mon compte ?"
    ],
    // « combien d'argent de poche ? » : celui du voyage qui vient
    [
      /^(?:il me faut |je prends |je dois prendre |je prevois )?combien (?:d argent |d euros |de sous )?de poche(?: (?:pour|a|en|sur|pendant) .{3,30})?$/,
      (m, q, t) => {
        const x = NEO.familier.voyage(t) || NEO.familier.voyage('voyage');
        return x ? "combien d'argent de poche pour " + x.nom.replace(/^(?:D[ée]part|Retour) (?:en|pour|à|au|de) /i, '') + ' ?' : null;
      }
    ],
    // « combien d'argent en tabac ce mois-ci ? » : ce que tu y as mis, pas ce qu'il y a sur ton compte
    [
      /^combien d (?:argent|euros|sous|fric|thunes?) (en|chez|pour|dans) (.{3,40})$/,
      (m) =>
        connu(m[2]).some((x) => x.t === 'cat' || x.t === 'march' || x.t === 'grp') && !NEO.familier.voyage(m[2])
          ? "combien j'ai dépensé " + m[1] + ' ' + m[2] + ' ?'
          : null
    ],
    // « mon solde a baissé pourquoi ? », « qu'est-ce qui a fait baisser mon compte ? »
    [
      /^(?:mon |le )?(?:solde|compte)(?: (?:du|de mon|en banque) ?(?:compte)?)? (?:a|est) (?:baisse|chute|descendu|diminue|change|fondu)e? pourquoi$|^(?:qu est ce qui|c est quoi qui) (?:a fait|fait) (?:baisser|chuter|descendre|fondre|bouger) (?:mon |le )(?:solde|compte)$/,
      () => 'pourquoi mon solde a baissé ?'
    ],
    [
      /^(?:le |c est quand le |c etait quand le )?(?:jour|moment) (?:ouu? |auquel )?j avais (?:le |eu le )?moins(?: d argent| sur mon compte)*$/,
      () => "mon solde le plus bas, c'était quand ?"
    ],
    [
      /^je (?:ne )?(?:vois|trouve|retrouve) (?:pas|plus) (?:mon|le|ce) (?:paiement|achat|depense|debit)$/,
      () => "pourquoi mon paiement n'est pas encore là ?"
    ],
    [
      /^(?:est ce qu |il y a |y a )?(?:un|mon|le) virement (?:est|a ete) (?:arrive|recu|tombe|verse)(?: sur mon compte)?$/,
      (m, q, t) => (/\bmon\b/.test(t) ? null : "j'ai reçu un virement ?")
    ],
    // « quand je rembourse Untel ? », « quand part l'assurance ? »
    [
      /^(?:c est )?(?:quand|quel jour|a quelle date) (?:est ce que )?je (?:rembourse|rends|rend|dois rendre|vais rembourser|vais rendre) (?:l argent (?:a|de) |a )?(?:ma |mon |mes )?(.{3,25}?)$/,
      (m) => {
        const D = NEO.familier.dette(m[1]);
        return D ? 'quand je dois rembourser ' + D + ' ?' : null;
      }
    ],
    [
      /^(?:c est )?(?:quand|quel jour|a quelle date) (?:est ce que |que )?(?:part|partira|sera preleve|est preleve) (?:le |la |les |l |mon |ma |mes )?(.{2,30}?)$/,
      (m) => {
        const k = contratsDits(m[1]);
        return k.length === 1 ? "c'est quand le prochain prélèvement " + k[0] + ' ?' : null;
      }
    ],
    // « après le voyage, il me reste quoi ? », « combien j'aurai en rentrant de vacances ? »
    ...[
      [new RegExp('^(?:et )?' + TRAJET + ' (?:(?:la|le|l|ma|mon|mes|les|notre) )?(\\w{3,}(?: \\w{3,})?)(?: ' + COMBIEN + ')?$'), 1],
      [new RegExp('^' + COMBIEN + ' ?' + TRAJET + ' (?:(?:la|le|l|ma|mon|mes|les|notre) )?(.{3,20}?)$'), 1]
    ].map(([re, k]) => [
      re,
      (m, q) => {
        const x = NEO.familier.voyage(m[k]);
        return x ? {cadre: cadre({q, s0: C.norm(q), m: 'retour', jourj: x.e.id})} : null;
      }
    ]),
    // « le voyage est payé ? » : celui qui vient
    [
      /^(?:est ce que )?(?:j ai (?:tout |fini de )?(?:paye|payer) )?(?:le |la |les |mon |mes |tout le |l )?(voyage|vacances|sejour|week end)(?: (?:est|sont|a ete) (?:deja |bien |tout |entierement |completement )*(?:payee?s?|reglee?s?|soldee?s?))?$/,
      (m, q, t) => {
        const x = /paye|regle|solde/.test(t) && NEO.familier.voyage(m[1]);
        return x ? x.nom.replace(/^(?:D[ée]part|Retour) (?:en|pour|à|au|de) /i, '') + ' est payé ?' : null;
      }
    ],
    // « il me reste combien sur la console ? » : elle porte le nom de la personne à qui tu la dois
    [
      /^(?=.*\b(?:reste|restait|dois|doit|devais|payer|paye|rembours\w*|rendre|rendu|fini|finie|solde|encore)\b)(?!.*\b(?:acheter|achete|offrir|prendre|vendre|\d+)\b).{6,60}$/,
      (m, q, t) => {
        const x = NEO.familier.objetDu(t);
        if (!x) return null;
        return /\b(?:fini|finie|encore|payee?)\b/.test(t) && !/\bcombien\b/.test(t)
          ? "est-ce que je dois encore de l'argent à " + x.qui + ' ?'
          : /\bquand\b/.test(t)
            ? 'quand je dois rembourser ' + x.qui + ' ?'
            : 'combien je dois à ' + x.qui + ' ?';
      }
    ],
    // « je mange au travail à 8 € par jour, ça fait combien par mois ? », « 8 € par jour travaillé, ça fait combien par an ? »
    [
      /^(?:et )?(?:si )?(?:(?:je |on )(?:.+?) (?:a |pour )?)?(\d+(?:\.\d+)?)(?: euros)? (?:par jour|le midi|chaque midi|tous les midis|chaque jour|tous les jours|par repas)(?: .{2,30}?)? (?:ca |cela )(?:fait|fera|ferait|me coute|me coutera|me couterait|coute|represente)(?: combien)?(?: (?:par|chaque|en) (mois|an|annee|semaine))?(?: combien)?$/,
      (m, q, t) =>
        TAF.test(t)
          ? B().eur(Math.round(+m[1] * 500) / 100) +
            ' par semaine, ça fait combien par ' +
            (m[2] === 'annee' ? 'an' : m[2] || 'mois') +
            ' ?'
          : null
    ],
    // « et si je mange au travail à 8 € par jour ? » : cinq jours par semaine
    [
      /^(?:et )?si (?:je |on )(.+?) (?:a |pour )?(\d+(?:\.\d+)?)(?: euros)?(?: (?:par jour|le midi|chaque midi|tous les midis|chaque jour|tous les jours|par repas))(?: .{2,30})?$/,
      (m, q, t) => (TAF.test(t) ? 'et si je dépense ' + B().eur(Math.round(+m[2] * 500) / 100) + ' de plus par semaine ?' : null)
    ],
    // « mon opérateur est déjà passé ? », « mon abonnement a déjà été payé ? », « est-ce que l'assurance est passée ? »
    [
      new RegExp(
        '^(?:est ce que |c est bon )?(?:l |le |la |les |mon |ma |mes )?(.{2,30}?) (?:(?:c |ca |il |elle )?(?:est|a|sont|ont)|c est|s est) (?:deja |bien |enfin )?(?:ete |fait )?(?:deja )?' +
          PASSE +
          QUAND +
          '$'
      ),
      (m, q, t) => {
        if (/\b(?:paye|salaire|paie|virement|combien|quand|pourquoi|qui|quoi|solde)\b/.test(m[1])) return null;
        const E = connu(m[1]).filter((x) => x.t === 'cat' || x.t === 'march'),
          nom = E.length === 1 ? NEO.plat(C.nomEnt(E[0])).trim() : '';
        // un voyage ou une dette : ces sommes-là se cochent, une autre réponse sait le faire
        if (!nom || B().PROJETS.includes(E[0].v[0]) || M().dettes.list.some((d) => NEO.plat(d.nom).trim() === nom)) return null;
        return {cadre: cadre({q, s0: C.norm(q), m: 'passe', ents: E, per: C.periodes(C.norm(q), M(), false).P.slice(0, 1)})};
      }
    ],
    // « le voyage est entièrement payé ? », « elle est remboursée ? », « le solde du voyage est passé ? » : fini, ou combien il reste
    [
      /^(?:est ce que )?((?:le )?(?:solde|reste|dernier (?:paiement|versement)) (?:de |du |d ))?((?:le |la |les |l |mon |ma |mes )?.{3,25}?)(?: c| ca| il| elle)? (?:est|sont|a ete|ont ete)((?: (?:deja|bien|tout|toute|entierement|completement|totalement|enfin))*) (payee?s?|reglee?s?|soldee?s?|remboursee?s?|passee?s?|debitee?s?|prelevee?s?)(?: (?:en entier|en totalite|completement|entierement|totalement|jusqu au bout))?(?: ou pas| ou non)?$/,
      (m) => {
        const rend = /^rembours/.test(m[4]);
        if (!m[1] && /^(?:pass|debit|prelev)/.test(m[4])) return null;
        const d = NEO.familier.dette(m[2]) || (rend ? NEO.familier.dette('a ' + m[2]) : null);
        if (d) return "j'ai déjà remboursé " + d + ' ?';
        if (rend) return null;
        const fait = "j'ai déjà payé " + m[2] + ' ?';
        if ((C.comprendre(fait, null, {tel: 1}) || {}).m === 'suppose') return fait;
        return (m[1] || m[3]) && connu(m[2]).length === 1 ? m[2] + ' est payé ?' : null;
      }
    ],
    // « qu'est-ce qui va être débité ? », « quels prélèvements vont passer ? » : ce qui va tomber, pas ce qui est déjà payé
    [
      /^(?:et )?(?:qu est ce qui|c est quoi ce qui|quoi|combien|quels? (?:prelevements?|paiements?)|quelles? (?:factures?|sommes?)) (?:va|vont|doit|doivent) (?:encore |bientot )?(?:me |m )?(?:(?:etre )?(?:debitee?s?|prelevee?s?)|passer)(?: (?:bientot|encore|sur mon compte|de mon compte|prochainement))*(?: (cette semaine|la semaine prochaine|ce mois ci|demain|avant ma paye))?$/,
      (m) => "qu'est-ce qui doit partir " + (m[1] || 'avant ma paye').replace('mois ci', 'mois-ci') + ' ?'
    ],
    // « qu'est-ce qui n'est pas encore débité ? », « quels paiements sont en attente ? », « combien j'ai de paiements en cours ? »
    [
      /^(?:(?:qu est ce qui|c est quoi|quels?|quelles?|qu est ce que|montre(?: moi)?|liste(?: moi)?|donne(?: moi)?|affiche(?: moi)?|voir|il y a|y a|combien|j ai|quoi|sont|les|des|mes|de|d|ce qui|ceux qui|tous|toutes|l|encore) )*(?:(?:paiements?|achats?|depenses?|operations?|cartes?|transactions?|argent|sous|trucs?|choses?|quoi|combien) )?(?:(?:de|sur|par|a) (?:ma |la )?(?:banque|carte) )?(?:qui )?(?:n )?(?:(?:est|sont|a|ont) )?(?:(?:toujours )?pas (?:encore |toujours )?(?:ete )?(?:debitee?s?|prelevee?s?|passee?s?)|en (?:attente|cours|suspens))(?: (?:de debit|sur (?:mon|le) compte|(?:a|par|sur|dans) (?:ma |la )?banque))?$/,
      (m, q, t) =>
        /\b(?:cours|suspens)$/.test(t) && !/\b(?:paiements?|achats?|operations?|transactions?|cartes?)\b/.test(t)
          ? null
          : {cadre: cadre({q, s0: C.norm(q), m: 'enroute'})}
    ],
    // « qu'est-ce que la banque n'a pas encore passé ? », « combien la banque doit encore me prendre ? », « pourquoi rien n'est débité depuis Noël ? »
    [
      /^(?:(?:qu est ce que|combien|quoi|quels? paiements?|pourquoi|il y a combien que) )?(?:ma |la )?banque (?:(?:me |m )?(?:n )?a (?:toujours )?(?:pas|rien) (?:encore |toujours )?|(?:me )?doit (?:encore )?(?:me )?|va (?:encore )?(?:me )?)(?:passee?|debitee?r?|pris|prendre|prelevee?r?|compte|retire(?:r)?)(?: depuis .{3,20})?$/,
      (m, q) => ({cadre: cadre({q, s0: C.norm(q), m: 'enroute'})})
    ],
    [
      /^(?:pourquoi (?:rien n est|il n y a rien de|aucun (?:paiement|achat) n est|mes (?:paiements|achats) ne sont(?: toujours)? pas) (?:encore )?(?:debitee?s?|passee?s?|prelevee?s?)(?: (?:depuis|sur|par|a) .{3,20})?|quand (?:est ce que )?(?:mes|les) (?:paiements?|achats?|depenses?|cartes?) (?:vont|seront|va)(?: etre)? (?:passer|debitee?s?|partir|prelevee?s?|passee?s?))$/,
      (m, q) => ({cadre: cadre({q, s0: C.norm(q), m: 'enroute'})})
    ],
    // « pourquoi ma banque affiche plus que toi ? », « mon appli dit 1000 et toi 900 », « c'est pas le même solde que ma banque »
    [
      /^(?:(?:pourquoi|comment ca se fait que|t es sur(?: de mon solde)?|mais) )*(?:(?:mon |le )?solde (?:de |sur ))?(?:(?:ma|la|mon|l) ?)(?:banque|appli(?:cation)?(?: (?:de )?(?:ma |la |du |de )?(?:banque|credit \w+))?|compte (?:en ligne|bancaire)) (?:(?:me |m )?(?:dit|affiche|montre|indique|donne|met|a)|est) (?:que j ai )?(?:(\d+(?:\.\d+)?)(?: euros)?|plus|moins|autre chose|un autre (?:chiffre|solde|montant)|(?:pas )?(?:le meme(?: (?:chiffre|solde|montant))?|la meme chose|pareil)|different)(?: (?:que|et|alors que|mais|ici|sur)(?: pas)?(?: (?:toi|ici|la page|tu|moi|la|dis|affiches?|montres?))*(?: \d+(?:\.\d+)?)?(?: euros)?)?$/,
      (m, q, t) => ({cadre: cadre({q, s0: C.norm(q), m: 'enroute', vus: (t.match(/\d+(?:\.\d+)?/g) || []).map(Number)})})
    ],
    [
      /^(?:pourquoi )?(?:c est |(?:le |mon |ton |ce )?(?:solde|chiffre|montant) (?:est |n est )?)(?:pas (?:le meme|pareil|egal)(?: (?:solde|chiffre|montant))?|different) (?:que |de |sur |qu a |a )(?:celui de |celui sur |sur )?(?:ma|la|mon|l) ?(?:banque|appli(?:cation)?(?: (?:de )?(?:ma |la )?banque)?)$/,
      (m, q) => ({cadre: cadre({q, s0: C.norm(q), m: 'enroute'})})
    ],
    // « pourquoi mon paiement n'est pas encore là ? », « mon achat d'hier n'apparaît pas »
    [
      /^(?:pourquoi (?:est ce que )?)?(?:mon|mes|le|un|l|ma|cet|ce) ?(?:dernier |dernieres? )?(?:paiements?|achats?|depenses?|plein|operations?|tickets?|course|transaction)(?: (?:d|de|du|chez|en|a|au|par) .{2,25}?)? (?:(?:n )?(?:est|sont|s est) (?:toujours |tjrs )?pas (?:encore )?(?:la|affichee?s?|apparue?s?|passee?s?|visibles?|arrivee?s?|dedans|comptee?s?|enregistree?s?|sur la page|dans la liste|a jour)|(?:n )?(?:apparait|apparaissent|s affiche|s affichent|se voit|arrive) (?:toujours )?pas(?: encore)?)$/,
      (m, q) => ({cadre: cadre({q, s0: C.norm(q), m: 'pasencore', per: C.periodes(C.norm(q), M(), false).P.slice(0, 1)})})
    ],
    [
      /^(?:combien de temps|ca|un paiement|une? (?:achat|carte)) .{0,30}(?:met|mettent|prend|faut)(?: .{0,30})? (?:a |pour )(?:arriver|passer|apparaitre|s afficher|etre debitee?)(?: .{0,20})?$/,
      (m, q) => ({cadre: cadre({q, s0: C.norm(q), m: 'pasencore', per: []})})
    ],
    // « pourquoi mon solde a baissé ? », « pourquoi mon compte descend ? »
    [
      /^(?:pourquoi|comment ca se fait que|qu est ce qui fait que) (?:est ce que )?(?:mon solde|mon compte|le solde|j ai|mon argent)(?: (?:est|a|n|ne|s est|fait que))* ?(?:(?:autant|tellement|encore|bien|beaucoup|de|d un coup|d argent) )*(?:baisse|baisser|descend|descendu|descendre|diminue|diminuer|chute|chuter|fondu|fond|plonge|degringole|moins)(?: .{0,30})?$/,
      (m, q) => ({
        cadre: cadre({
          q,
          s0: C.norm(q),
          m: 'baissesolde',
          per: C.periodes(C.norm(q), M(), false)
            .P.filter((p) => p.a <= M().today)
            .slice(0, 1)
        })
      })
    ],
    // « pourquoi mon solde a monté ? », « pourquoi j'ai autant d'argent ? », « d'où vient l'argent sur mon compte ? »
    [
      /^(?:(?:pourquoi|comment ca se fait que|qu est ce qui fait que) (?:est ce que )?(?:(?:mon solde|mon compte|le solde|le compte|mon argent)(?: (?:est|a|n|ne|s est|fait que))* ?(?:(?:autant|tellement|encore|bien|beaucoup|d un coup|aussi|si|plus) )*(?:monte|monter|remonte|remonter|augmente|augmenter|grimpe|grimper|haut|eleve|rempli)(?: .{0,30})?|(?:j|il y|y|on) (?:ai|a) (?:(?:autant|tant|tellement) d argent(?: sur (?:mon|le) compte)?|plus d argent (?:que|qu) .{2,30}))|d ouu (?:ca |il )?(?:vient|viennent|sort|sortent) (?:tout |tous )?(?:cet|l|mon|ces|les) (?:argent|sous)(?: (?:sur|de) (?:mon|le) compte| que j ai(?: sur (?:mon|le) compte)?)?)(?: (?:maintenant|en ce moment|ce mois ci))?$/,
      (m, q) => ({
        cadre: cadre({
          q,
          s0: C.norm(q),
          m: 'baissesolde',
          ton: 'monte',
          // « que le mois dernier », « que d'habitude » : une comparaison, pas le mois à expliquer
          per: / que? /.test(C.norm(q))
            ? []
            : C.periodes(C.norm(q), M(), false)
                .P.filter((p) => p.a <= M().today)
                .slice(0, 1)
        })
      })
    ],
    // « changer mon budget courses », « passer mon budget sorties à 80 € », « mon budget courses passe à 80 € »
    [
      /^(?:(?:je|on) (?:veux|voudrais|veut|aimerais|peux|peut|dois|souhaite) |comment (?:je |on )?(?:peux |peut |fait pour |faire pour )?|il faut |faut )?(?:changer|change|modifier|modifie|augmenter|augmente|baisser|baisse|monter|monte|reduire|reduis|passer|passe|mettre|mets|fixer|regler) (?:mon |mes |le |l |ma |les |la )?(?:budget|budgets|enveloppes?)(?: (?:de |du |des |d |pour |le |la |les |l |mon |mes )*(.+?))??(?: (?:a|de) (\d+(?:\.\d+)?)(?: euros)?(?: par mois)?)?$/,
      (m, q) => changer(m[1], m[2], q)
    ],
    [
      /^(?:mon|le) budget (.+?) (?:passe|monte|descend|doit passer) a (\d+(?:\.\d+)?)(?: euros)?(?: par mois)?$/,
      (m, q) => changer(m[1], m[2], q)
    ],
    // « dis-moi si je peux sortir », « tu crois que je vais tenir ? » : la question est dedans. Suivie d'une conséquence, c'est un « et si »
    [
      /^(?:\w+ ){0,3}?(?:dis(?: moi)?|dit moi|me dire|savoir|me demand(?:e|ais)|verifie\w*|regarde\w*|voir) si ((?:je|j|on|mon|ma|mes|il|elle|ils|c|ca|y|les|la|le|l|cette|ce|cet) .{4,80})$/,
      (m) =>
        /\b(?:combien|quand|quoi|quel\w*|comment|pourquoi|(?:ca|cela) (?:donne|fait|change|ferait|changerait|me)|j aurais?|il me rester\w*|je (?:passe|tombe|finis|finirai|serai|serais)(?:rais?)?|ce serait)\b/.test(
          m[1]
        )
          ? null
          : m[1] + ' ?'
    ],
    [
      /^(?:est ce que |a ton avis )?(?:tu|vous) (?:penses?|crois|croyez|pensez) (?:que |qu )((?:je|j|on|mon|ma|mes|il|elle|c|ca|les|la|le|l) .{4,80})$/,
      (m) => m[1] + ' ?'
    ],
    // « j'ai pas reçu ma paye de janvier, c'est normal ? » : est-elle venue, quand, et quand vient la suivante
    [
      new RegExp(
        '^(?:pourquoi |comment ca se fait que )?(?:(?:je|j) (?:n )?ai|on (?:ne )?m a|ils (?:ne )?m ont|(?:je|j) (?:n )?aurai|y a|(?:je|j) vois) (?:toujours |tjrs |encore )*pas (?:encore |toujours )*(?:recu |eu |touche |vu |verse )?(?:ma |mon |la |le |de )(?:paye|paie|salaire)(?: (?:de |d |du mois de |du mois d |en |pour )?(' +
          MOIS.join('|') +
          '))?(?: (?:c est normal|est ce que c est normal|normal|c est grave|encore|ce mois ci|ce mois|sur mon compte|pourquoi|ou pas))*$'
      ),
      (m) => (m[1] ? 'je serai payé en ' + m[1] + ' ?' : 'ma paye est arrivée ?')
    ],
    [
      new RegExp(
        '^(?:pourquoi |comment ca se fait que )?(?:ma |mon |la |le )(?:paye|paie|salaire)(?: (?:de |d |du mois de )(' +
          MOIS.join('|') +
          '))? (?:n )?est (?:toujours |tjrs )?pas (?:encore |toujours )?(?:la|arrivee?|tombee?|passee?|versee?)(?: (?:c est normal|normal|pourquoi))*$'
      ),
      (m) => (m[1] ? 'je serai payé en ' + m[1] + ' ?' : 'ma paye est arrivée ?')
    ],
    // « j'ai 1000 sur mon compte et toi tu dis 900 », « pourquoi mon compte affiche 1000 ? » : le chiffre de ta banque, avant les paiements en route
    [
      /^(?=.*\b(?:compte|banque|appli|application|solde|toi|tu (?:dis|affiches?|montres?|mets)|la page|ici)\b)\D*(\d{2,5}(?:\.\d+)?)\D*(?:(\d{2,5}(?:\.\d+)?)\D*)?$/,
      (m, q) => {
        const A = M().audit,
          pres = (x, v) => Math.abs(+x - v) < 1;
        if (!A || !A.explique || Math.abs(A.banque - M().solde) < 1) return null;
        const lui = pres(m[1], A.banque) || (m[2] && pres(m[2], A.banque)),
          moi = m[2] && (pres(m[1], M().solde) || pres(m[2], M().solde));
        return lui && (moi || (!m[2] && /^(?:mais )?(?:pourquoi|comment ca se fait|c est normal)\b/.test(m[0])))
          ? {cadre: cadre({q, s0: C.norm(q), m: 'enroute'})}
          : null;
      }
    ],
    // « j'ai 900 sur l'appli de la banque » : le solde que tu lis
    [
      /^(?:la )?j ai (\d+(?:\.\d+)?)(?: euros)? (?:sur|dans) (?:mon |l |ma |la )(?:appli(?:cation)?|banque)(?: (?:de )?(?:ma |la )?banque)?$/,
      (m) => "j'ai " + m[1].replace('.', ',') + ' € sur mon compte'
    ],
    // « j'ai 900 sur mon compte et toi tu dis 600 » : l'écart entre le compte et ce qui te reste
    [
      /^(?=.*\b(?:pourquoi|comprends?|pareil|pas bon|difference|alors|mais|au lieu|et toi|si j ai|normal)\b).*?\b(\d{2,5}(?:\.\d+)?)\b.*?\b(\d{2,5}(?:\.\d+)?)\b.*$/,
      (m) => {
        const f = M().fdm || {},
          pres = (x, v) => Math.abs(+x - v) < Math.max(1, Math.abs(v) * 0.02),
          duo = (x, y) => pres(x, M().solde) && pres(y, f.reste);
        return f.reste > 0 && Math.abs(M().solde - f.reste) > 5 && (duo(m[1], m[2]) || duo(m[2], m[1]))
          ? 'pourquoi ce chiffre par jour ?'
          : null;
      }
    ],
    // « 20 € par semaine en moins sur les courses, ça donne quoi ? »
    [
      /^(?:et )?(?:si (?:je |on )?(?:mets|met|mettais|depense|depensais|enleve|retire|fais|avais) )?(\d+(?:\.\d+)?)(?: euros)?(?: (?:par|chaque|toutes les|tous les) (semaine|mois|jour)s?)? (?:en|de) (moins|plus)(?: (?:par|chaque) (semaine|mois|jour))?(?: (?:sur|en|dans|pour|au niveau d(?:e|u|es)|cote) (?:le |la |les |l |mon |ma |mes )?(.{2,25}?))?(?: (?:par|chaque) (semaine|mois|jour))?(?: (?:ca|cela) (?:me )?(?:donne|fait|change|ferait|donnerait|changerait)(?: quoi| combien| beaucoup)?(?: .{0,20})?)?$/,
      (m) => {
        const E = m[5] ? connu(m[5]).filter((x) => x.t === 'cat') : [],
          par = m[2] || m[4] || m[6];
        // « 50 € de plus par mois », sans dire où : de l'argent qui rentre, une autre règle le lit
        if ((m[5] && E.length !== 1) || !par || (m[3] === 'plus' && !E.length)) return null;
        return (
          'et si je dépense ' + m[1] + ' € de ' + m[3] + ' par ' + par + (E.length ? ' en ' + C.nomEnt(E[0]).toLowerCase() : '') + ' ?'
        );
      }
    ],
    // « je fume beaucoup, combien je gagnerais si je divise par deux ? » : ce que la phrase nomme, divisé par deux
    [
      /^.*\bsi (?:je |j |on )?(?:le |la |les |l |en )?(?:divise|divisais|reduis|reduisais|coupe|coupais|baisse|baissais|fume|fumais|mange|mangeais|depense|depensais) (?:ca |cela |tout |tout ca )?(?:par (?:deux|2)|de moitie|la moitie|moitie moins|deux fois moins|2 fois moins)(?: .{0,20})?$/,
      (m, q, t) => {
        const E = connu(t).filter((x) => x.t === 'cat');
        return E.length === 1 ? 'et si je divise ' + C.nomEnt(E[0]).toLowerCase() + ' par deux ?' : null;
      }
    ],
    // « il faut que je paye l'assurance le 7, est-ce que j'aurai assez ? »
    [
      /^(?:il )?(?:faut|faudra|fallait) (?:que je |que j )?(?:paye|paie|payer|regle|regler|rembourse|rembourser) ((?:le |la |les |l |mon |ma |mes )?)(.{2,30}?)(?: (?:le (?:1er|\d{1,2})(?: \w+)?|en \w+|la semaine prochaine|bientot|demain|dans \d+ jours|avant ma paye))? (?:et )?(?:est ce que )?(?:j aurai|j ai|j aurais|je vais avoir|il me reste) (?:assez|de quoi|les sous|l argent|assez d argent|ce qu il faut)(?: .{0,20})?$/,
      (m) => {
        // « l'assurance » peut en nommer deux : dite comme toi, la réponse prend celle qui vient
        const E = connu(m[2]),
          n = E.length === 1 ? C.nomEnt(E[0]) : '';
        if (!E.length) return null;
        // une enveloppe n'est pas une facture : ce qu'il en reste
        if (E.length === 1 && E[0].t === 'cat' && (M().D.enveloppes || []).some((x) => x.type === 'variable' && x.categorie === E[0].v[0]))
          return 'il me reste combien en ' + n.toLowerCase() + ' ?';
        return 'je pourrai payer ' + (n && !n.includes(',') ? n : m[1].replace(/^l $/, "l'") + m[2]) + ' ?';
      }
    ],
    // « noël m'a coûté cher ? », « octobre m'a coûté combien ? »
    [
      /^(.{3,30}?) (?:m a|nous a|a|ca m a) (?:vraiment |bien |tellement |si |trop )?coutee? (?:(?:tres |trop |si |vraiment |plus )?chere?|combien|beaucoup)(?: .{0,12})?$/,
      (m, q) => {
        const s0 = C.norm(q),
          Z = C.periodes(s0, M(), false),
          reste = Z.s
            .replace(/¤/g, ' ')
            .replace(
              /\b(?:m|nous|a|ca|vraiment|bien|tellement|si|trop|tres|plus|coutee?|chere?|combien|beaucoup|est|ce|que|le|la|les|mois|de|d|en|au)\b/g,
              ' '
            )
            .trim();
        return Z.P.length === 1 && !reste && Z.P[0].a <= M().today && !/^pourquoi/.test(m[1])
          ? "combien j'ai dépensé " + Z.P[0].nom.replace(/ \(.*\)$/, '') + ' ?'
          : null;
      }
    ],
    // « … m'a pris 80 €, c'est pas un peu cher ? » : le prix du contrat nommé
    [
      /^(?!.*\b(?:combien|quand|pourquoi|comment|resilier|payer)\b).{4,70}\b(?:cher|chere|abuse|exagere)\b.{0,20}$/,
      (m, q, t) => {
        const k = contratsDits(t);
        return k.length === 1 && /\b(?:pris|preleve|\d+ euros?)\b/.test(t) && !/\b(?:avant|augmente|plus chere?)\b/.test(t)
          ? k[0] + ", c'est trop cher ?"
          : null;
      }
    ],
    // « j'ai combien de trajets de tram ? » : combien de fois, pas combien sur le compte
    [
      /^(?:j ai|j avais|on a|ca fait) (?:fait |eu |pris |paye )?combien de (?:trajets?|tickets?|passages?|voyages?|achats?|paiements?|repas|visites?|commandes?) (?:de |d |du |des |en |au |a la |chez |a )+(.{2,25})$/,
      (m) => (connu(m[1]).length === 1 ? "combien de fois j'ai payé " + m[1] + ' ?' : null)
    ],
    // « tu as compté les 100 € que je dois à un ami ? » : quand et combien, tels que les prévisions les comptent
    [
      /^(?:est ce que )?(?:tu as|t as|tu|vous avez) (?:bien |deja |au moins )?(?:pris en compte|prends en compte|compte|comptes|pense a|penses a|prevu|prevois|inclus|mis|retire|enleve) (?:que |qu )?(.{4,80})$/,
      (m0) => {
        // « … dans tes calculs » : ce bout-là ne nomme rien
        const m = [0, m0[1].replace(/ (?:dans|pour) (?:tes?|ton|le|les|la) (?:calculs?|previsions?|budget|reste|compte|chiffres?)$/, '')],
          D = M().dettes.list.filter(
            (x) => x.reste > 0 && connu(m[1]).some((y) => NEO.plat(C.nomEnt(y)).includes(NEO.plat(C.aLui ? C.aLui(x.nom) : x.nom).trim()))
          )[0],
          k = contratsDits(m[1]);
        if (D) return 'quand je dois rembourser ' + D.nom + ' ?';
        return k.length ? "c'est quand le prochain prélèvement " + k[0] + ' ?' : null;
      }
    ],
    // « j'ai reçu ma paye, je fais quoi en premier ? »
    [
      /^(?:j ai |je viens d |on a )(?:recu|eu|avoir|recevoir|touche|toucher) (?:ma |mon |la |le )?(?:paye|paie|salaire)(?: (?:et|alors|donc|du coup))? (?:maintenant )?(?:je fais quoi|j en fais quoi|je commence par quoi|par quoi je commence|qu est ce que (?:je|j en) fais|je paye quoi|que faire|je dois faire quoi)(?: .{0,25})?$/,
      () => 'je fais quoi maintenant ?'
    ],
    // « mes charges fixes, ça monte à combien ? »
    [
      /^(?:ca (?:monte|fait|s eleve|revient) (?:a )?combien |c est (?:quoi|combien) |combien (?:font|coutent|j ai de|je paye de|ca fait) |(?:le |mon )?total de )(?:mes |les |de )?charges(?: fixes)?(?: (?:par mois|en tout|chaque mois))*$|^(?:mes |les )charges(?: fixes)?(?: (?:ca|c est|elles))?(?: (?:monte|montent|fait|font|est))?(?: a)? (?:combien|quoi)(?: .{0,15})?$/,
      () => "c'est quoi mes abonnements ?"
    ],
    // « le virement de mon oncle, il date de quand ? », « la CAF m'a payé quand ? » : la dernière fois que cet argent est entré
    [
      /^(?=.*\b(?:virements?|vire|viree?s?|versement|verse|envoye|donne|paye|aide|rembourse|recu)\b)(?=.*\b(?:quand|date|dates|remonte|derniere fois|dernier|combien de temps)\b).{8,80}$/,
      (m, q, t) => {
        // « quand j'ai envoyé de l'argent à maman ? » : celui qui sort, un autre jour
        if (
          /\b(?:va|vont|vais|aurai|prochaine?|sera|dois|doit|rendre|rembourser|premiere?|combien (?:elle|il|m))\b|\bj ai (?:deja |encore )?(?:envoye|vire|donne|verse|paye|rembourse)\b|\bje (?:lui )?(?:ai|paye)\b/.test(
            t
          )
        )
          return null;
        const E = connu(t).filter((x) => x.t === 'march');
        if (
          E.length !== 1 ||
          !/\b(?:virements?|versement|argent|recu)\b|\b(?:m|me|m a|m ont) (?:a |ont )?(?:vire|verse|envoye|donne|paye|aide|rembourse)/.test(
            t
          )
        )
          return null;
        const c = cadre({q, s0: C.norm(q), m: 'dernier', sens: 'recu', ents: E});
        return C.filtrer(c, null).some((x) => x.v > 0) ? {cadre: c} : null;
      }
    ],
    // « ça fait combien de temps que je paye … ? », « depuis combien de temps je suis chez … ? »
    [
      /^(?:ca fait (?:combien de temps|combien de mois|longtemps|combien d annees)|depuis combien de temps)(?: que)?(?: est ce que)? (?:je|on) (?:paye|paie|suis (?:chez|abonnee? a|client (?:de|chez)|a)|vais (?:chez|a|au)|ai) (?:le |la |les |l |mon |ma |mes |un |une )?(.{2,25})$/,
      (m) => (connu(m[1]).length === 1 ? "c'est quand mon premier paiement " + m[1] + ' ?' : null)
    ],
    // « quand je suis libre chez … ? » : la fin de l'engagement, pas l'argent libre
    [
      /^(?:(?:quand|a partir de quand|depuis quand) (?:est ce que )?)?(?:je|on) (?:suis|serai|est|sera|peux etre|pourrai etre) (?:enfin )?(?:libre|libere|degage|desengage)(?: quand)? (?:chez|avec|de|d|du|vis a vis de) (.{2,25}?)(?: quand)?$/,
      (m) => (NEO.contrats.nommes(' ' + m[1] + ' ').length ? "je suis engagé jusqu'à quand chez " + m[1] + ' ?' : null)
    ],
    // ce que la question veut dire, en plus simple
    [/^pourquoi ce chiffre(?: par jour)?$/, () => 'pourquoi ' + B().eur0(M().fdm.parJour) + ' par jour ?'],
    [/^je vais ouu? le plus(?: souvent)?$/, () => 'où je vais le plus souvent ?'],
    [
      /^(?:comment )?(?:faire |demander |obtenir |avoir )?(?:a |de |la |une |mon |ma )*(?:corriger|correction|rectifier|rectification|regulariser|regularisation)(?: (?:de|d|sur))? (?:ma|mon|la|le) (?:paye|paie|salaire|fiche de paye|fiche de paie|bulletin)$/,
      () => 'je suis bien payé ?'
    ],
    [
      /^(?:quand|c est quand que|dans combien de temps|a quelle date) (?:est ce que )?(?:j aurai|j ai|je vais avoir) (?:fini (?:de )?)?tout (?:rembourser|rembourse|rendre|rendu|paye|payer)$/,
      () => "quand j'aurai fini de rembourser mes dettes ?"
    ],
    [
      /^(?:est ce que )?(?:je|j) (?:pourrai|peux|vais pouvoir|vais arriver a|aurai de quoi|aurai assez pour) (?:rembourser|rendre (?:son argent |l argent )?a) (.{3,25}?)(?: a temps| comme prevu| a la date prevue| le jour j)$/,
      (m) => (connu(m[1]).length ? 'je pourrai payer ' + m[1].replace(/^a /, '') + ' ?' : null)
    ]
  );
  function changer(nom, vers, q) {
    const E = nom ? connu(nom).filter((x) => x.t === 'cat') : [];
    if (nom && !E.length) return null;
    return {
      cadre: cadre({
        q,
        s0: C.norm(q),
        m: 'changer',
        ents: E.slice(0, 1),
        vers: vers ? +vers : null,
        agent: vers ? 'Ton agent change une enveloppe à ta demande.' : ''
      })
    };
  }

  /* ---------- tes dettes à une date : ce que tu rends ce mois-là, ou ce que tu devras encore après ---------- */
  // « en mars » dit avec « je dois » : le mois de mars qui vient, jamais celui d'avant
  const moisQuiVient = (nom, an) => {
    const m = M(),
      k = String(MOIS.indexOf(nom) + 1).padStart(2, '0'),
      y = +m.cur.slice(0, 4),
      mo = an ? an + '-' + k : [y, y + 1].map((a) => a + '-' + k).find((x) => x >= m.cur);
    return mo >= m.cur && mo <= '2034-12' ? mo : null;
  };
  C.REP.dettefin = (c) => {
    const b = B(),
      L = M().dettes.list.filter((x) => x.reste > 0 && (!c.noms.length || c.noms.includes(x.nom))),
      seul = L.length === 1 ? L[0].nom : null,
      V = []
        .concat(
          ...L.map((x) => (x.prochaines || []).map((y) => ({nom: x.nom, date: String(y.date).slice(0, 10), v: Math.abs(b.n(y.montant))})))
        )
        .sort((x, y) => (x.date < y.date ? -1 : 1)),
      avant = V.filter((x) => x.date <= c.fin),
      der = V[V.length - 1],
      total = b.r2(b.sum(L, (x) => x.reste)),
      rendu = b.r2(b.sum(avant, (x) => x.v)),
      r = b.r2(total - rendu),
      quand = 'fin ' + b.fml(c.fin.slice(0, 7)),
      a = seul ? ' à ' + e(C.aLui(seul)) : '';
    if (!L.length) return null;
    return {
      gros: r,
      court: 'encore à rendre',
      phrase:
        r < 0.01
          ? '<b>Plus rien</b> : ' + quand + ', tout sera rendu' + a + ', si tu paies aux dates prévues.'
          : maj(quand) + ', il te restera <b>' + P(r) + '</b> à rendre' + a + ', si tu paies aux dates prévues.',
      notes: [
        avant.length
          ? "D'ici là, tu rends " +
            P(rendu) +
            (avant.length === 1
              ? (seul ? '' : ' à ' + e(C.aLui(avant[0].nom))) + ', le ' + b.fj(avant[0].date) + '.'
              : avant.length < 5
                ? ' : ' + b.etListe(avant.map((x) => P(x.v) + (seul ? '' : ' à ' + e(C.aLui(x.nom))) + ' le ' + b.fj(x.date))) + '.'
                : ', en ' + b.plural(avant.length, 'fois', 'fois') + '.')
          : "Rien n'est prévu d'ici là : la première somme part le " + b.fj(V[0].date) + ' ' + V[0].date.slice(0, 4) + '.',
        "Aujourd'hui, tu dois " +
          P(total) +
          a +
          (der ? '. Le dernier versement : le ' + b.fj(der.date) + ' ' + der.date.slice(0, 4) : '') +
          '.'
      ],
      cles: avant.slice(-6).map((x) => [e(x.nom), P(x.v), 'le ' + b.fj(x.date) + ' ' + x.date.slice(0, 4)]),
      ops: [],
      preuve: 'dettes',
      suites: suites([['Combien je dois en tout ?'], ['Quand tout est rendu ?', "quand j'aurai fini de rembourser mes dettes ?"]]),
      n: avant.length,
      prevu: true
    };
  };
  const RENDS =
      '(?:(?:je|j|on) (?:dois|doit|devrai|devra|devrais|rends|rend|rembourse|rembourserai|rendrai|vais (?:rendre|rembourser|devoir))(?: (?:encore|toujours|rendre|rembourser))* combien|combien (?:est ce que )?(?:je|j|on) (?:dois|doit|devrai|devra|devrais|rends|rend|rembourse|rembourserai|rendrai|vais (?:rendre|rembourser|devoir))|(?:il )?(?:me )?(?:reste|restera|restera t il|resterait) combien(?: a (?:rendre|rembourser))|combien (?:il )?(?:me )?(?:reste|restera|resterait)(?: t il)? a (?:rendre|rembourser))',
    ENCORE = '((?: (?:encore|toujours|rendre|rembourser))*)',
    RENDS_LE = new RegExp(
      '^(?:et )?' +
        RENDS +
        ENCORE +
        '((?: a (?:la |le |l |ma |mon |mes )?[a-z][a-z -]{1,22}?)?) (?:(en|fin|a la fin (?:de|du mois de|d)|apres|au mois de|debut|a partir de) (' +
        MOIS.join('|') +
        ')(?: (20\\d\\d))?|(?:a la |en )?fin (?:(?:de |d )?(?:l )?(annee)|(?:de |en )?(20\\d\\d)))$'
    ),
    // « combien je devrai début 2028 ? », « à la fin de l'année prochaine ? » : ce qui reste dû ce jour-là, jamais un solde
    RENDS_AN = new RegExp(
      '^(?:et )?' +
        RENDS +
        ENCORE +
        '((?: a (?!la (?:debut|milieu|mi|fin) )(?:la |le |l |ma |mon |mes )?[a-z][a-z -]{1,22}?)?) (?:(?:a la|au|en) )?(?:tout )?(debut|milieu|mi|fin) (?:(?:de |d )?(?:l )?annee )?(?:de )?(?:(20\\d\\d)|(prochaine))$'
    );
  R.unshift(
    [
      RENDS_AN,
      (m, q, t) => {
        if (
          !/\b(?:devrai|devra|devrais|reste|restera|resterait|encore|toujours)\b/.test(t) ||
          !M().dettes ||
          !M().dettes.list.some((x) => x.reste > 0)
        )
          return null;
        const y = +(m[4] || +M().cur.slice(0, 4) + 1),
          fin = m[3] === 'debut' ? y - 1 + '-12-31' : y + (m[3] === 'fin' ? '-12-31' : '-06-30'),
          qui = m[2].trim() ? NEO.familier.dette(m[2].trim().replace(/^a /, '')) : null;
        if (m[2].trim() && !qui) return null;
        return fin < M().today ? null : {cadre: cadre({q, s0: C.norm(q), m: 'dettefin', noms: qui ? [qui] : [], fin})};
      }
    ],
    // « je dépense plus au début ou à la fin du mois ? », « quelle semaine du mois je dépense le plus ? » : une habitude, pas ce mois-ci en face de rien
    [
      /^(?:est ce que )?(?:(?:a )?quel(?:le)? (?:moment|semaine|periode|partie) (?:du|de) mois .{0,30}(?:plus|moins)|(?:je|on) (?:depense|claque|paye|paie|lache|sors) (?:toujours |souvent |beaucoup )?(?:plus|moins)(?: d argent)? (?:au|en|a la) (?:debut|milieu|fin) (?:(?:du|de) mois(?: (?:ou|qu) .{3,30})?|ou (?:au|en|a la) (?:debut|milieu|fin) (?:du|de) mois))$/,
      () => false
    ],
    [
      RENDS_LE,
      (m, q, t) => {
        const an0 = m[6] ? M().cur.slice(0, 4) : m[7],
          mo = an0 ? moisQuiVient('decembre', an0) : moisQuiVient(m[4], m[5]);
        if (!mo || !M().dettes || !M().dettes.list.some((x) => x.reste > 0)) return null;
        const qui = m[2].trim() ? NEO.familier.dette(m[2].trim().replace(/^a /, '')) : null;
        // quelqu'un à qui tu ne dois plus rien : c'est la réponse, quel que soit le mois
        if (m[2].trim() && !qui) {
          const c = dem('combien je dois' + m[2] + ' ?');
          return c && c.m === 'dettes' ? 'combien je dois' + m[2] + ' ?' : null;
        }
        // « combien je dois rembourser début février ? », « fin février ? » : ce qui part ces jours-là, pas tout le mois ni ce qui restera
        if (
          !an0 &&
          /^(?:debut|fin|a la fin)/.test(m[3]) &&
          /\b(?:rends|rend|rembourse|rembourserai|rendrai|(?:dois|doit|vais) (?:rendre|rembourser))\b/.test(t) &&
          !/\b(?:encore|toujours|reste|restera|resterait)\b/.test(t)
        )
          return null;
        const apres = an0 || /^(?:fin|a la fin|apres)/.test(m[3]) || /\b(?:devrai|devra|reste|restera|resterait|encore|toujours)\b/.test(t);
        if (apres) {
          // « début juin » : ce qui reste dû la veille
          const fin = /^debut/.test(m[3] || '') ? B().addDays(mo + '-01', -1) : mo + '-' + String(B().dim(mo)).padStart(2, '0');
          return fin < M().today ? null : {cadre: cadre({q, s0: C.norm(q), m: 'dettefin', noms: qui ? [qui] : [], fin})};
        }
        const an = mo.slice(0, 4),
          le = ' en ' + m[4] + ' ' + an + ' ?';
        if (qui) return 'je dois rendre combien' + m[2] + le;
        return (
          (/\b(?:rends|rend|rembourse|rembourserai|rendrai|rendre|rembourser)\b/.test(t)
            ? 'combien je dois rendre'
            : 'combien je dois payer') + le
        );
      }
    ],
    // « et si j'étais à 78 % ? », « si on me payait 80 % du SMIC, j'aurais combien fin juin ? » : la paye qui irait avec
    [
      /^(?:et )?si (?:j etais(?: paye)?|je suis(?: paye)?|je serais(?: paye)?|je passe|je passais|on me (?:payait|paye|paie|passe|passait|mettait|met)|ils me (?:payaient|payent|paient|passent|passaient)|(?:ma paye|ma paie|mon salaire) (?:passe|passait|etait|est|monte|montait))(?: (?:bien|enfin|vraiment))?(?: (?:a|de|au))? (\d{2,3})(?: (?:pour ?cent|pourcents?))?(?: du smic)?(?: au lieu (?:de|des|d) \d{2}(?: (?:pour ?cent|pourcents?))?)?((?: (?:a partir de|des|en) (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?: 20\d\d)?)?)(?: (?:(?:j aurais?|j aurai|il me resterait|il me restera|je finirais?|j ai) combien|combien (?:j aurais?|j aurai|il me resterait|il me restera))( (?:fin|en|a|d ici) .{2,16})?)?(?: ca (?:change|changerait|ferait|fait) (?:quoi|combien))?$/,
      (m, q) => {
        const v = +m[1];
        if (!/%|pour ?cent/i.test(q) || v < 25 || v > 110 || !C.REP.bienpaye) return null;
        const r = C.REP.bienpaye(cadre({q, s0: C.norm(q), m: 'bienpaye', ton: 'pc', v})),
          g = r && r.gros > 0 ? Math.round(r.gros) : 0,
          c = g ? dem('et si je gagne ' + g + ' € par mois' + m[2] + (m[3] ? " j'aurais combien" + m[3] : '') + ' ?') : null;
        if (!c || c.m !== 'si') return null;
        // dès ta prochaine paye concernée, et jamais moins que ce qui est déjà prévu ensuite
        const x = c.si.dits.find((y) => y.k === 'paye'),
          nx = B().nextM(M().cur);
        if (!x) return null;
        if (!x.m) x.m = nx < M().payMois ? M().payMois : nx;
        x.mini = 1;
        return {cadre: Object.assign(c, {smic: {v, g}})};
      }
    ]
  );
  // d'où vient ce salaire-là, dit une fois en tête des notes
  const si0 = C.REP.si;
  if (si0)
    C.REP.si = (c) => {
      const r = si0(c),
        p = c.smic && c.si && c.si.dits.find((x) => x.k === 'paye' && Math.abs(x.v - c.smic.g) < 1);
      return !r || !p
        ? r
        : Object.assign(r, {
            notes: [
              'À ' +
                c.smic.v +
                '\u00a0% du SMIC, il arrive environ <b>' +
                P0(c.smic.g) +
                "</b> par mois sur ton compte, ta part de la carte resto retirée. Aujourd'hui : " +
                P0(M().salaireMois(M().payMois)) +
                '.'
            ].concat(r.notes || [])
          });
    };

  const NOMS = {
      lendemain: () => 'Et demain ?',
      dettefin: (c) =>
        'Encore à rendre' + (c.noms.length === 1 ? ' · ' + maj(C.aLui(c.noms[0])) : '') + ' · fin ' + B().fml(c.fin.slice(0, 7)),
      enfois: (c) => 'En ' + c.n + ' fois' + (c.prix != null ? ' · ' + B().eur(c.prix) : ''),
      annulernote: () => 'Annuler une dépense notée',
      horaires: () => 'Quand la page se met à jour',
      premierdu: () => 'Qui rembourser en premier ?',
      kmmois: (c) => 'Tes kilomètres par ' + (c.par || 'mois'),
      gagnejour: () => 'Ce que tu gagnes par jour',
      partpaye: (c) => 'Part de ta paye · ' + B().etListe(c.ents.slice(0, 3).map(C.nomEnt)),
      oubli: () => 'Rien oublié ?',
      mieuxqu: () => "Mieux que l'an dernier ?",
      rouge: (c) => 'Dans le rouge ? · ' + (c.nomme || 'le voyage'),
      vert: (c) => 'Dans le vert ? · ' + (c.per[0] ? c.per[0].nom : ''),
      combienfois: (c) => 'Combien de fois ? · ' + C.nomEnt(c.ents[0]),
      dure: (c) => 'Combien de temps durent ' + B().eur0(c.v) + ' ?',
      plusieursfois: (c) => 'Prélevé plusieurs fois · ' + C.nomEnt(c.ents[0]),
      grosvenir: () => 'Tes plus gros paiements à venir',
      vubanque: () => 'Dernières nouvelles de ta banque',
      chantier: () => 'Le chantier',
      deuxvies: (c) => {
        const [x, y] = c.ents.slice(0, 2).map((z) => (NEO.familier.vie(z) || {}).nom || '');
        return 'Vivre ' + x + ' ou ' + y + (c.ents[2] ? ' · ' + C.nomEnt(c.ents[2]) : '');
      },
      pasencore: () => 'Un paiement pas encore arrivé',
      enroute: () => 'Pas encore débité',
      passe: (c) => 'Déjà passé ? · ' + C.nomEnt(c.ents[0]),
      baissesolde: (c) => 'Pourquoi ton solde a ' + (c.ton === 'monte' ? 'monté' : 'baissé'),
      retour: (c) =>
        'Après ' +
        ((NEO.contrats.evenements().find((y) => y.e.id === c.jourj) || {}).nom || 'le voyage').replace(/^Départ (?:en|pour|à|au) /, 'ta '),
      changer: (c) => 'Changer une enveloppe' + (c.ents[0] ? ' · ' + C.nomEnt(c.ents[0]) : '')
    },
    {sait: sait0, compris: compris0, choix: choix0, nom: nom0, pour: pour0} = A;
  A.pour = (x, q) => (x.cadre ? x.cadre : pour0(x, q)); // une règle peut rendre la question déjà lue
  A.sait = (c) => !!NOMS[c.m] || sait0(c);
  A.nom = (c) => (NOMS[c.m] ? NOMS[c.m](c) : nom0(c));
  A.compris = (c) => (NOMS[c.m] ? [{r: 'm', nom: maj(NOMS[c.m](c))}] : compris0(c));
  A.choix = (c, x) => (NOMS[c.m] ? [] : choix0(c, x));
})();
