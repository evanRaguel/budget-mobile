'use strict';
/* La vigie : elle regarde ton argent avant toi. Chaque veilleur surveille une seule chose et répond toujours :
   une alerte {niveau, titre, phrase, eur, j, sur, …} ou {calme: 'ce que j'ai vu'}. Le tri se fait en euros en jeu × urgence × fiabilité.
   rejouer(c) rejoue le veilleur sur tes mois passés quand c'est mesurable ; sinon il dit pourquoi il ne peut pas.
   Aucun réseau, aucun chiffre écrit à la main : tout vient du moteur (M), du temps (T) et de l'index (NEO.base). */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    num = (d) => window.TEMPS.num(d);
  const V = [],
    veille = (id, nom, quoi, voir, rejouer, o) => V.push(Object.assign({id, nom, quoi, voir, rejouer}, o || {}));
  NEO.veilleur = veille; // d'autres modules ajoutent le leur
  const net = (s) =>
      String(s || '')
        .replace(/\s*\([^)]*\)/g, '')
        .trim(),
    min1 = (s) => B().min1(s),
    maj1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const fois = (n, t) => n + ' fois sur ' + t,
    jr = (n) => B().plural(n, 'jour');
  const QUOT = () => B().QUOTIDIEN,
    quot = (o) => o.k === 'depense' && QUOT().indexOf(o.cat) >= 0;
  const PASSE = "Je ne peux pas le vérifier sur le passé : ce que tu devais payer à l'époque n'était pas noté.";
  // contexte partagé, construit une fois par jeu de données
  function contexte(M) {
    const b = B(),
      T = NEO.T,
      A = window.BUDGET_PLUS_API,
      A4 = window.BUDGET_PLUS4_API,
      X = NEO.base(M),
      sur = (f, d) => {
        try {
          return f();
        } catch (x) {
          console.error('vigie', x);
          return d;
        }
      };
    const S = sur(() => A4.abonnements(M), {actifs: [], annuels: [], alertes: [], totalMois: 0}),
      F4 = sur(() => A4.fraisBancaires(M), {L: [], evit: [], totEvit: 0}),
      O = sur(() => (window.PISTES ? window.PISTES.liste(M, T) : []), []),
      R = sur(() => A.forfaitGain(M), null);
    const env = (M.D.enveloppes || [])
      .filter((x) => x.type === 'variable' && b.n(x.budget) > 0 && !(x.debut && String(x.debut).slice(0, 7) > M.cur))
      .map((x) => {
        const d = Math.max(0, (M.stat[M.cur] || {cat: {}}).cat[x.categorie] || 0),
          bu = b.n(x.budget);
        return {cat: x.categorie, d, bu, r: b.r2(bu - d)};
      });
    return {
      b,
      M,
      T,
      X,
      F: M.fdm,
      S,
      F4,
      O,
      R,
      env,
      dits: [], // les sujets déjà dits par un veilleur : une note de l'agent n'y revient pas
      nj: b.dim(M.cur) - M.day + 1, // les jours du mois qui restent, aujourd'hui compris, comme partout dans la page
      j: (d) => num(String(d).slice(0, 10)) - num(M.today),
      pay: b.fj(M.payTient),
      moisD: (n) => {
        const L = [];
        let m = M.cur;
        for (let i = 0; i < n; i++) {
          m = b.prevM(m);
          if (m < M.months[0]) break;
          L.unshift(m);
        }
        return L;
      }
    };
  }

  // comparer un mois à d'autres n'a de sens qu'avec quelques jours vus par ta banque
  const tropTot = (M) => (M.vieux ? 'Je ne compare rien : ' + M.muet + '.' : "Trop tôt dans le mois pour juger : j'attends le 6.");
  // ta banque se tait et une paye a pu arriver depuis : prévoir à partir de ton vieux solde, ce serait inventer
  const sansVue = (M) => 'Je ne peux pas le prévoir : ' + M.aveugleDit + '.';
  // ce que tu as dépensé depuis son silence, je ne le vois pas
  const pasVu = (M) => "Je n'en sais rien : " + M.muet + '.';
  // la veille de la paye qui suit un jour donné : c'est là que le compte est au plus bas
  // les pistes d'argent : la même lecture que la rue des gains et le plan d'attaque
  const limiteP = (p) => window.PISTES.limite(p),
    dureeP = (m) => (m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '') : m + ' min'),
    chanceP = (p) => (NEO.tresor ? NEO.tresor.chances(p.cert) : Math.round(p.cert * 10) + ' chances sur 10'),
    gainP = (p) => (p.inconnu ? 'à demander' : P0(p.gain)),
    fichePi = (p) => ['Ouvrir la fiche', 'fp-fiche', 'id', p.id],
    filet = (c) => {
      const p = window.PISTES.filet(c.M);
      return p ? [['Demander un filet à ta banque', 'fp-fiche', 'id', p.id]] : [];
    };
  const veillePaye = (T, i) => {
    for (let k = i + 1; k < Math.min(T.N, i + 45); k++) if ((T.obl[k] || []).some((o) => o.type === 'paye')) return k - 1;
    return Math.min(T.N - 1, i + 30);
  };
  const plusBas = (S, a, z) => {
    let m = a;
    for (let i = a; i <= z; i++) if (S[i] < S[m]) m = i;
    return m;
  };

  /* ---------- jusqu'à la paye ---------- */
  veille(
    'manque',
    'Arriver à sec avant la paye',
    "Chaque jour, je rejoue les moments de ton passé qui ressemblent à aujourd'hui, et je compte ceux qui finissent sous zéro avant la paye.",
    (c) => {
      if (c.M.aveugle) return {calme: sansVue(c.M)};
      const F = c.F,
        S = F.scen,
        neg = S.filter((s) => s.soldePaye < 0).sort((x, y) => x.soldePaye - y.soldePaye);
      if (F.reste < 0 && (c.M.payJour || c.M.vieux)) return {calme: c.b.manque(c.M).dire(P(-F.reste))}; // le veilleur « Ta paye » le dit
      if (F.reste < 0)
        return {
          niveau: 'urgent',
          titre: 'Il va te manquer ' + P(-F.reste) + ' avant la paye',
          phrase: P(F.tot) + " sont déjà promis d'ici le " + c.pay + ', pour ' + P(c.M.solde) + ' ' + c.b.surCompte(c.M) + '.',
          eur: -F.reste,
          j: 0,
          sur: 1,
          cles: [
            ["Ce que tu as aujourd'hui", P(c.M.solde)],
            ['Déjà promis', P(F.tot), "d'ici le " + c.pay]
          ],
          actions: [['Voir ce qui doit sortir', 'demander', 'q', "ce qui tombe d'ici la paye"]]
        };
      const Z = c.b.suites(c.M),
        hab = S.find((s) => s.id === 'hab'),
        cles = S.map((s) => [maj1(e(s.nom)), P(s.soldePaye), P(s.parJour) + ' par jour', s.soldePaye < 0 ? 'n-alerte' : '']);
      if (Z && hab) {
        const r = Z.risqueDes(0, 0),
          ef = Z.effort(0, 0, c.b.SUR),
          d = c.b.addDays(c.M.payDate, -1),
          m = Z.bande(Math.max(0, Z.J1 - 1));
        // le premier jour sous zéro à ce rythme : le même que celui de « je passe sous zéro quand ? »
        let bas = null;
        for (let i = c.T.auj; hab.soldePaye < 0 && bas == null && i < c.T.paye; i++) if (c.T.Bas[i] < 0) bas = i;
        if (r <= c.b.SUR)
          return {
            calme: 'À ta façon habituelle, ' + c.b.risqueDit(c.M, r) + '. Tu y arriverais avec ' + P(hab.soldePaye) + '.'
          };
        return {
          niveau: r > 0.6 ? 'urgent' : 'attention',
          titre: maj1(c.b.chances(r)) + ' de passer sous zéro avant ta paye',
          phrase:
            "Si tu dépenses comme d'habitude, tu " +
            (bas == null ? '' : 'passes sous zéro le ' + c.b.fj(c.T.date(bas)) + ' et tu ') +
            'arrives au ' +
            c.pay +
            ' avec ' +
            P(hab.soldePaye) +
            '. ' +
            (ef == null
              ? "Même en ne dépensant plus rien, c'est trop juste."
              : 'À ' +
                P(F.parJour) +
                " par jour, tu finis pile à zéro si rien n'arrive. Pour être tranquille : " +
                P(ef * hab.parJour) +
                ' par jour, imprévus compris.'),
          eur: Math.max(15, -m.me, -m.lo * r),
          j: Math.max(0, c.M.joursAvantPaye - 7),
          sur: r,
          cles,
          note: 'La veille de ta paye, ' + c.b.fjj(d) + ', 8 chances sur 10 : entre ' + P0(m.lo) + ' et ' + P0(m.hi) + '.',
          actions: [['La météo de mon argent', 'meteo'], ...filet(c), ['Prouve-le', 'preuve', 'p', 'scen']]
        };
      }
      if (!neg.length)
        return {
          calme:
            'Tes trois rythmes arrivent au ' +
            c.pay +
            ' au-dessus de zéro. Le plus juste : ' +
            P(Math.min(...S.map((s) => s.soldePaye))) +
            '.'
        };
      const p = neg[0];
      return {
        niveau: neg.length > 1 ? 'attention' : 'info',
        titre: maj1(e(p.nom)) + ', il te manquerait ' + P(-p.soldePaye) + ' à la paye',
        phrase: 'Tu passes si tu restes sous ' + P(F.parJour) + " par jour jusqu'au " + c.pay + '.',
        eur: -p.soldePaye,
        j: c.M.joursAvantPaye - 7,
        sur: neg.length / S.length,
        cles,
        actions: [
          ['Et si je dépense moins ?', 'demander', 'q', 'combien je peux mettre de côté ?'],
          ['Prouve-le', 'preuve', 'p', 'reste']
        ]
      };
    },
    (c) => {
      // la même prévision, refaite chaque jour du passé sans regarder la suite
      const p = c.M.prev;
      if (!p) return PASSE;
      const r = p.bilan(c.F.jours);
      return {
        n: r.n,
        ok: r.ok,
        phrase:
          'La prévision derrière cette alerte, refaite chaque jour de ton passé : sur ' +
          jr(r.h) +
          ', sa fourchette avait raison ' +
          fois(r.ok, r.n) +
          '.'
      };
    }
  );
  veille(
    'creux',
    'Passer sous zéro dans les 60 jours',
    'Ton compte jour par jour, avec tes enveloppes et à ton rythme actuel.',
    (c) => {
      if (c.M.aveugle) return {calme: sansVue(c.M)};
      const T = c.T,
        z = veillePaye(T, T.auj + 60);
      let neg = null,
        mi = T.paye,
        ma = T.paye;
      for (let i = T.paye; i <= z; i++) {
        if (neg == null && T.Bas[i] < 0) neg = i;
        if (T.Bas[i] < T.Bas[mi]) mi = i;
        if (T.A[i] < T.A[ma]) ma = i;
      }
      if (neg == null) return {calme: "Au plus bas d'ici 60 jours : " + P0(T.Bas[mi]) + ' le ' + c.b.fj(T.date(mi)) + '.'};
      const dur = T.A[ma] < 0;
      // à ce rythme, le compte passe déjà sous zéro avant la paye : une autre alerte le dit, celle-ci raconte la suite
      let encore = false;
      for (let i = T.auj; i < T.paye; i++) if (T.Bas[i] < 0) encore = true;
      return {
        niveau: dur ? 'urgent' : 'attention',
        suit: encore && 'manque',
        titre: encore
          ? 'Après ta paye, de nouveau sous zéro le ' + c.b.fj(T.date(neg))
          : 'Sous zéro le ' + c.b.fj(T.date(neg)) + ' à ton rythme actuel',
        phrase:
          (encore ? 'À ton rythme actuel, tu descendrais à ' : 'Tu descendrais à ') +
          P0(T.Bas[mi]) +
          ' le ' +
          c.b.fj(T.date(mi)) +
          '. ' +
          (dur
            ? 'Même en tenant tes enveloppes : ' + P0(T.A[ma]) + ' le ' + c.b.fj(T.date(ma)) + '.'
            : "Si tu tiens tes enveloppes, ton plus bas d'ici le " + c.b.fj(T.date(z)) + ' sera ' + P0(T.A[ma]) + '.'),
        eur: -T.Bas[mi],
        j: neg - T.auj,
        sur: 0.7,
        ligne: [T.auj, z, mi],
        note:
          c.M.proj && c.M.plan && c.M.plan.base && c.M.proj.reel > c.M.plan.base.v
            ? 'Ta vie courante coûte environ ' +
              P0(c.M.proj.reel) +
              ' par mois en ce moment. Pour que tous tes mois passent, elle doit tenir dans ' +
              P0(c.M.plan.base.v) +
              '.'
            : '',
        cles: [
          ['À ton rythme actuel', P0(T.Bas[mi]), 'le ' + c.b.fj(T.date(mi)), 'n-alerte'],
          ['Enveloppes tenues', P0(T.A[ma]), 'au plus bas, le ' + c.b.fj(T.date(ma)), dur ? 'n-alerte' : '']
        ],
        actions: [['Voir ce jour dans la ville', 'jour', 'j', T.date(neg)], ...filet(c), ['Voir mon plan', 'dossier', 'v', 'cap']]
      };
    },
    () => PASSE
  );
  veille(
    'gros',
    'Un gros paiement qui approche',
    "Tout paiement d'au moins 80 € dans les 10 jours, et si ton compte peut le payer. Un remboursement a son propre veilleur.",
    (c) => {
      const T = c.T,
        L = [];
      for (let i = T.auj; i <= Math.min(T.N - 1, T.auj + 10); i++)
        (T.obl[i] || []).forEach((o) => {
          // une date déjà passée et un remboursement ont leur propre veilleur
          if (o.type !== 'paye' && o.type !== 'dette' && o.montant >= 80 && !o.retard) L.push({o, i});
        });
      if (!L.length) {
        let n = null;
        for (let i = T.auj + 11; i < T.auj + 60 && !n; i++)
          (T.obl[i] || []).forEach((o) => {
            if (!n && o.type !== 'paye' && o.type !== 'dette' && o.montant >= 80) n = {o, i};
          });
        // ta banque se tait : ce qui était prévu depuis est peut-être déjà parti
        const S = c.M.vieux
          ? NEO.aVerifier(c.M).filter((o) => o.type !== 'dette' && o.montant >= 80 && o.prevu > c.M.vuLe && o.prevu <= c.M.today)
          : [];
        return {
          calme: S.length
            ? 'Peut-être déjà partis : ' +
              c.b.etListe(S.map((o) => e(net(o.label)) + ' (' + P(o.montant) + ', le ' + c.b.fj(o.prevu) + ')')) +
              '.'
            : n
              ? "Rien d'ici 10 jours. Le suivant : " + e(net(n.o.label)) + ', ' + P(n.o.montant) + ' le ' + c.b.fj(T.date(n.i)) + '.'
              : "Rien d'ici 60 jours."
        };
      }
      L.sort((x, y) => y.o.montant - x.o.montant);
      const x = L[0],
        a = Math.min(T.A[x.i], T.Bas[x.i]),
        z = Math.max(T.A[x.i], T.Bas[x.i]),
        ok = a >= 0 || c.M.aveugle;
      return {
        niveau: ok ? 'attention' : 'urgent',
        titre: P(x.o.montant) + ' sortent ' + NEO.dansJ(x.i - T.auj),
        phrase:
          e(net(x.o.label)) +
          ', ' +
          c.b.fjj(T.date(x.i)) +
          '. ' +
          (c.M.aveugle
            ? 'Je ne sais pas si ton compte peut payer : ' + c.M.muet + '.'
            : ok
              ? 'Ton compte peut payer : il resterait ' + (P0(a) === P0(z) ? P0(a) : 'entre ' + P0(a) + ' et ' + P0(z)) + ' ce soir-là.'
              : 'À ton rythme actuel, il te manquerait ' + P(-a) + ' ce jour-là.'),
        eur: ok ? x.o.montant * 0.15 : -a,
        j: x.i - T.auj,
        sur: 1,
        cle: (x.o.e && x.o.e.id) || x.o.label,
        ligne: c.M.aveugle ? null : [T.auj, Math.min(T.N - 1, x.i + 20), x.i],
        cles: c.M.aveugle
          ? []
          : [
              ["Ce que tu as aujourd'hui", P(c.M.solde)],
              ['Le soir du paiement', P0(a) === P0(z) ? P0(a) : P0(a) + ' à ' + P0(z), 'selon ton rythme', ok ? '' : 'n-alerte']
            ],
        due: L.map((y) => y),
        actions: [['Voir ce jour dans la ville', 'jour', 'j', T.date(x.i)]]
      };
    },
    () => PASSE
  );
  veille(
    'rythme',
    'Ta vitesse de dépense',
    'Tes 7 derniers jours hors charges fixes et achats rares, face à ce que tu peux dépenser par jour.',
    (c) => {
      if (c.M.vieux) return {calme: 'Je ne mesure rien : ' + c.M.muet + '.'};
      const d0 = c.b.addDays(c.M.today, -7),
        rare = rares(c, c.b.addDays(d0, 1), c.M.today).map((y) => y.x),
        L = c.X.L.filter((x) => x.date > d0 && NEO.duQuotidien(x.o) && !rare.includes(x)),
        v = c.b.r2(-c.b.sum(L, (x) => x.v) / 7),
        lim = c.F.parJour,
        sans = rare.length
          ? ' Sans compter ' +
            (rare.length > 1 ? rare.length + ' achats rares' : e(rare[0].nom)) +
            ', ' +
            P(-c.b.sum(rare, (x) => x.v)) +
            '.'
          : '';
      if (!(lim > 0) || v <= lim * 1.05)
        return {calme: 'Ces 7 derniers jours : ' + P(Math.max(0, v)) + ' par jour, pour ' + P(Math.max(0, lim)) + ' possibles.' + sans};
      return {
        niveau: 'attention',
        titre: P(v) + ' par jour en ce moment, pour ' + P(lim) + ' possibles',
        phrase: "À garder cette vitesse jusqu'au " + c.pay + ', il te manquerait ' + P((v - lim) * c.F.jours) + '.' + sans,
        eur: (v - lim) * c.F.jours,
        j: 1,
        sur: 0.7,
        ops: L.filter((x) => x.v < 0).sort((x, y) => x.v - y.v),
        cles: [
          ['Ces 7 jours', P(v), 'par jour'],
          ['Ta limite', P(lim), "par jour, jusqu'au " + c.pay]
        ],
        actions: [['Où ça part ?', 'demander', 'q', 'où part mon argent ces 7 derniers jours ?']]
      };
    },
    (c) => {
      // la vitesse d'une semaine annonce-t-elle la fin du mois ?
      let n = 0,
        ok = 0;
      c.moisD(24).forEach((m) => {
        const u = NEO.habituel(c.M, m, (k) => totalQ(c, k, 1, 31));
        if (!u || u < 60) return;
        const dj = u / 30.4;
        [10, 17].forEach((j) => {
          const v = totalQ(c, m, j - 6, j) / 7;
          if (v < dj * 1.3) return;
          n++;
          if (totalQ(c, m, 1, 31) > u) ok++;
        });
      });
      return n < 5
        ? 'Pas assez de semaines rapides dans tes mois passés pour juger.'
        : {
            n,
            ok,
            phrase:
              'Rejoué sur 24 mois : ' +
              c.b.plural(n, 'semaine') +
              ' trop rapide' +
              (n > 1 ? 's' : '') +
              ', et le mois a fini au-dessus de ton habitude ' +
              fois(ok, n) +
              '.'
          };
    }
  );
  const totalQ = (c, m, a, z) =>
    -c.b.sum(
      (c.X.mois[m] || []).filter(
        (x) =>
          (quot(x.o) && +x.date.slice(8) >= (x.date.slice(0, 7) === m ? a : 99) && +x.date.slice(8) <= z) ||
          (quot(x.o) && x.date.slice(0, 7) !== m && a === 1)
      ),
      (x) => x.v
    );

  /* ---------- les enveloppes ---------- */
  /* Tes enveloppes, rejouées sur les mois finis depuis qu'elles existent */
  const ENVELOPPES_DEPUIS = '2026-12';
  const moisEnveloppes = (c) =>
    c.M.months
      .filter((m) => m >= ENVELOPPES_DEPUIS && m < c.M.cur && c.M.stat[m])
      .map((m) => ({
        m,
        trop: (c.M.D.enveloppes || [])
          .filter((x) => x.type === 'variable' && (c.M.stat[m].cat[x.categorie] || 0) > c.b.n(x.budget) + 0.5)
          .map((x) => ({cat: x.categorie, v: c.b.r2(c.M.stat[m].cat[x.categorie] - c.b.n(x.budget))}))
      }));
  const rejouerEnveloppes = (c) => {
    const L = moisEnveloppes(c);
    if (!L.length) return 'Tes enveloppes datent ' + c.b.deM(ENVELOPPES_DEPUIS) + ' : pas encore de mois fini à rejouer.';
    const d = L[L.length - 1],
      n = L.filter((x) => x.trop.length).length;
    return (
      (L.length > 1
        ? 'Sur ' + L.length + ' mois finis, ' + (n ? n + ' avec au moins une enveloppe dépassée' : 'aucune enveloppe dépassée') + '. '
        : '') +
      maj1(c.b.fml(d.m)) +
      ' : ' +
      (d.trop.length ? d.trop.map((x) => e(x.cat) + ' +' + P0(x.v)).join(', ') : 'aucune dépassée') +
      '.'
    );
  };
  veille(
    'depasse',
    'Enveloppe dépassée',
    'Chaque enveloppe variable, à chaque opération.',
    (c) => {
      const L = c.env.filter((x) => x.r < -0.5).sort((x, y) => x.r - y.r),
        av = c.env.filter((x) => x.r > 0),
        t = c.b.r2(-c.b.sum(L, (x) => x.r)),
        reste = c.b.r2(c.b.sum(av, (x) => x.r));
      if (!L.length && c.M.vieux) return {calme: c.M.jourVu ? 'Aucune dépassée.' : pasVu(c.M)};
      if (!L.length)
        return {calme: 'Aucune dépassée. Il reste ' + P0(reste) + ' dedans pour ' + (c.nj > 1 ? jr(c.nj) : "aujourd'hui") + '.'};
      return {
        niveau: 'attention',
        titre: c.b.plural(L.length, 'enveloppe dépassée', 'enveloppes dépassées') + ', ' + P(t) + ' de trop',
        phrase:
          L.slice(0, 3)
            .map((x) => e(x.cat) + ' +' + P0(-x.r).replace('+', ''))
            .join(', ') +
          (L.length > 3 ? ' et ' + c.b.plural(L.length - 3, 'autre') : '') +
          '. Ton budget par jour en tient déjà compte.',
        eur: t * 0.4,
        j: 0,
        sur: 1,
        cle: c.M.cur + L.map((x) => x.cat).join(),
        rangs: L.map((x) => ({
          nom: x.cat,
          v: -x.r,
          dit: '+' + c.b.eur(-x.r),
          pc: -x.r / -L[0].r,
          mal: true,
          act: () => NEO.fichePoste(x.cat)
        })),
        note: av.length
          ? 'Pour rattraper : ' +
            av
              .sort((x, y) => y.r - x.r)
              .slice(0, 3)
              .map((x) => e(x.cat) + ' a encore ' + P0(x.r))
              .join(', ') +
            '.'
          : 'Toutes les autres sont vides aussi.',
        actions: [['Toutes mes enveloppes', 'demander', 'q', 'mes enveloppes']]
      };
    },
    rejouerEnveloppes
  );
  veille(
    'tendance',
    'Enveloppe qui file trop vite',
    'Le total de fin de mois si tu continues à la même vitesse.',
    (c) => {
      const M = c.M,
        nm = c.b.dim(M.cur),
        L = c.env
          .filter((x) => QUOT().indexOf(x.cat) >= 0 && x.r >= -0.5 && x.d >= 10 && M.jourVu >= 6)
          .map((x) => Object.assign({p: (x.d / M.jourVu) * nm}, x))
          .filter((x) => x.p > x.bu * 1.1)
          .sort((x, y) => y.p - y.bu - (x.p - x.bu));
      if (!L.length)
        return {
          calme: M.jourVu < 6 ? tropTot(M) : "Les enveloppes encore ouvertes tiennent jusqu'au " + nm + '.'
        };
      return L.map((x) => ({
        niveau: 'info',
        titre: e(x.cat) + ' : ' + P0(x.p) + ' en fin de mois à cette vitesse',
        phrase:
          'Tu en es à ' + P(x.d) + ' sur ' + P(x.bu) + '. Il reste ' + P(x.r) + ' pour ' + (c.nj > 1 ? jr(c.nj) : "aujourd'hui") + '.',
        eur: x.p - x.bu,
        j: 4,
        sur: 0.6,
        cle: M.cur + x.cat,
        actions: [['Voir ce poste', 'poste', 'c', x.cat]]
      }));
    },
    (c) => {
      let n = 0,
        ok = 0,
        rate = 0;
      c.moisD(24).forEach((m) =>
        QUOT().forEach((cat) => {
          const f = (k, z) =>
              -c.b.sum(
                (c.X.mois[k] || []).filter(
                  (x) => x.cat === cat && x.k === 'depense' && (x.date.slice(0, 7) !== k || +x.date.slice(8) <= z)
                ),
                (x) => x.v
              ),
            u = NEO.habituel(c.M, m, (k) => f(k, 31));
          if (!u || u < 15) return;
          const d = f(m, 15),
            p = (d / 15) * c.b.dim(m),
            r = f(m, 31);
          if (d >= 10 && p > u * 1.3) {
            n++;
            if (r > u * 1.1) ok++;
          } else if (r > u * 1.3) rate++;
        })
      );
      return n < 5
        ? 'Pas assez de cas dans tes mois passés.'
        : {
            n,
            ok,
            phrase:
              'Rejoué au 15 de chacun de tes 24 derniers mois : ' +
              c.b.plural(n, 'alerte') +
              ', ' +
              ok +
              ' justes. ' +
              (rate ? c.b.plural(rate, 'dépassement') + " que je n'aurais pas vu" + (rate > 1 ? 's' : '') + ' venir à cette date.' : '')
          };
    }
  );
  veille(
    'bord',
    'Enveloppe presque vide',
    'Moins de 10 % dedans et plus de 5 jours à tenir.',
    (c) => {
      const L = c.env.filter((x) => x.r >= -0.5 && x.r <= x.bu * 0.1 && c.nj > 6);
      if (!L.length) return {calme: c.M.vieux && !c.M.jourVu ? pasVu(c.M) : 'Aucune enveloppe au bord.'};
      return {
        niveau: 'info',
        titre:
          L.length > 1
            ? c.b.plural(L.length, 'enveloppe') + ' presque vides'
            : e(L[0].cat) + ' : ' + (L[0].r > 0.5 ? 'plus que ' + P(L[0].r) : 'enveloppe vide'),
        phrase: L.map((x) => e(x.cat) + ' ' + P0(x.d) + ' sur ' + P0(x.bu)).join(', ') + '. Encore ' + jr(c.nj) + ' ce mois-ci.',
        eur: 12,
        j: 3,
        sur: 0.6,
        cle: c.M.cur + L.map((x) => x.cat).join(),
        actions: [['Voir ce poste', 'poste', 'c', L[0].cat]]
      };
    },
    rejouerEnveloppes
  );

  /* ---------- abonnements et contrats ---------- */
  veille(
    'hausse',
    'Abonnement qui augmente',
    'Le montant de chaque abonnement, à chaque prélèvement.',
    (c) => {
      const L = c.S.alertes.filter((x) => x.type === 'hausse');
      if (!L.length) return {calme: "Aucun prix n'a bougé depuis 100 jours. Total : " + P(c.S.totalMois) + ' par mois.'};
      return L.map((x) => ({
        niveau: 'attention',
        titre: e(x.nom || 'Un abonnement') + ' a augmenté',
        phrase: e(x.texte) + '.',
        eur: x.an || 12,
        j: 5,
        sur: 1,
        cle: x.date + x.nom,
        actions: [['Voir mes abonnements', 'demander', 'q', 'mes abonnements']]
      }));
    },
    () => 'Un prix qui change est lu tel quel sur ton relevé : rien à deviner, donc rien à rejouer.'
  );
  veille(
    'double',
    'Payé deux fois',
    "Deux paiements identiques au même endroit, à un jour d'écart au plus.",
    (c) => {
      const D = doubles(c, c.b.addDays(c.M.today, -45));
      if (!D.length) return {calme: 'Aucun paiement en double depuis 45 jours.'};
      const x = D[0],
        t = c.b.sum(D, (y) => y.v);
      return {
        niveau: 'info',
        titre: 'Deux fois ' + P(x.v) + ' chez ' + e(x.a.nom),
        phrase:
          'Le ' +
          c.b.fj(x.a.date) +
          (x.z.date === x.a.date ? ', le même jour' : ' et le ' + c.b.fj(x.z.date)) +
          ". Si tu n'as acheté qu'une fois, demande le remboursement." +
          (D.length > 1 ? ' Et ' + c.b.plural(D.length - 1, 'autre') + '.' : ''),
        eur: t,
        j: 2,
        sur: 0.2,
        cle: x.a.date + x.a.cle + x.v,
        ops: D.reduce((L, y) => L.concat([y.a, y.z]), [])
      };
    },
    (c) => {
      const D = doubles(c, ''),
        r = D.filter((x) =>
          c.X.L.some(
            (y) => y.v > 0 && Math.abs(y.v - x.v) < 0.005 && y.j >= x.z.j && y.j <= x.z.j + 30 && (y.cle === x.a.cle || y.cat === x.a.cat)
          )
        ).length;
      return D.length < 3
        ? 'Presque jamais arrivé depuis ' + c.b.fml(c.M.months[0]) + '.'
        : 'Depuis ' +
            c.b.fml(c.M.months[0]) +
            ' : ' +
            c.b.plural(D.length, 'paire') +
            ' de paiements identiques, ' +
            (r ? r + ' remboursée' + (r > 1 ? 's' : '') : 'aucune remboursée') +
            ". Le plus souvent, c'étaient deux vrais achats : je te le signale sans insister.";
    }
  );
  function doubles(c, d0) {
    const L = c.X.L.filter((x) => x.v <= -5 && x.date >= d0 && x.cle && x.type === 'carte' && x.k === 'depense'),
      R = [],
      pris = new Set();
    L.forEach((x, i) => {
      if (pris.has(x)) return;
      for (let k = i + 1; k < L.length && L[k].j - x.j <= 1; k++) {
        const y = L[k];
        if (!pris.has(y) && y.cle === x.cle && Math.abs(y.v - x.v) < 0.005) {
          pris.add(x);
          pris.add(y);
          R.push({a: x, z: y, v: -x.v});
          break;
        }
      }
    });
    return R.sort((x, y) => y.z.j - x.z.j || y.v - x.v);
  }
  veille(
    'absent',
    'Prélèvement attendu, pas venu',
    'Chaque prélèvement mensuel, 5 jours après sa date habituelle.',
    (c) => {
      const L = c.M.fixes.filter((r) => r.statut === 'pas vu' && r.expected && c.j(r.expected) <= -5);
      if (c.M.vieux) return {calme: pasVu(c.M)};
      if (!L.length) return {calme: 'Tous ceux ' + c.b.deMois(c.M.cur) + ' sont passés ou pas encore dus.'};
      return L.map((r) => ({
        niveau: 'info',
        titre: e(net(r.libelle)) + ' : prélèvement pas venu',
        phrase: P(r.montant) + ' attendus vers le ' + c.b.fj(r.expected) + ". Soit il a changé de date, soit il s'est arrêté.",
        eur: Math.max(4, r.montant),
        j: 6,
        sur: 0.6,
        cle: r.expected + r.libelle,
        actions: [['Voir ses paiements', 'vabo', 'k', String(c.M.fixes.indexOf(r))]]
      }));
    },
    (c) => {
      let n = 0,
        ok = 0,
        okm = 0;
      c.M.rec.forEach((r) => {
        const L = c.X.L.filter(
          (x) =>
            x.cat === r.cat &&
            x.v < 0 &&
            Math.abs(-x.v - r.montant) <= Math.max(1.2, r.montant * 0.16) &&
            Math.min(Math.abs(+x.date.slice(8) - r.jour), 31 - Math.abs(+x.date.slice(8) - r.jour)) < 9
        );
        for (let i = 1; i < L.length; i++) {
          const dj = L[i].j - L[i - 1].j;
          if (dj > 45) continue;
          n++;
          if (Math.abs(dj - c.b.dim(L[i - 1].date.slice(0, 7))) <= 3) ok++;
          if (Math.abs(L[i].v / L[i - 1].v - 1) < 0.03) okm++;
        }
      });
      return n < 5
        ? 'Pas assez de prélèvements pour juger.'
        : {
            n,
            ok,
            phrase:
              'Sur ' + n + ' prélèvements passés : la date était juste à 3 jours près ' + fois(ok, n) + ', le montant ' + fois(okm, n) + '.'
          };
    }
  );
  veille(
    'nouveau',
    'Nouvel abonnement',
    'Un paiement qui revient pour la première fois.',
    (c) => {
      const L = c.S.actifs.filter((x) => c.j(x.depuis) >= -62 && x.nb >= 2);
      if (!L.length) {
        const d = c.S.actifs.slice().sort((x, y) => (x.depuis < y.depuis ? 1 : -1))[0];
        return {
          calme: d
            ? 'Aucun depuis 2 mois. Le dernier arrivé : ' + e(d.nom) + ', en ' + c.b.fml(d.depuis.slice(0, 7)) + '.'
            : 'Aucun abonnement.'
        };
      }
      return L.map((x) => ({
        niveau: 'info',
        titre: 'Nouvel abonnement : ' + e(x.nom),
        phrase: P(x.montant) + ' par mois depuis le ' + c.b.fj(x.depuis) + ', soit ' + P0(x.montant * 12) + ' par an.',
        eur: x.montant * 4,
        j: 6,
        sur: 0.8,
        cle: x.nom + x.depuis
      }));
    },
    () => 'Rien à rejouer : je lis tes relevés, je ne devine pas.'
  );
  veille(
    'annuel',
    'Renouvellement annuel',
    'Ce qui se paie une fois par an, 45 jours avant.',
    (c) => {
      const L = c.S.annuels.filter((x) => x.prochain).sort((x, y) => (x.prochain < y.prochain ? -1 : 1)),
        p = L.filter((x) => c.j(x.prochain) >= 0 && c.j(x.prochain) <= 45);
      if (!p.length)
        return {
          calme: L.length
            ? 'Le prochain : ' +
              e(L[0].nom) +
              ', ' +
              P(L[0].montant) +
              ' vers le ' +
              c.b.fj(L[0].prochain) +
              ' ' +
              L[0].prochain.slice(0, 4) +
              '.'
            : 'Aucun paiement annuel repéré.'
        };
      return p.map((x) => ({
        niveau: 'attention',
        titre: e(x.nom) + ' se renouvelle ' + NEO.dansJ(c.j(x.prochain)),
        phrase: P(x.montant) + ' vers le ' + c.b.fj(x.prochain) + ". Résilie avant si tu ne t'en sers plus.",
        eur: x.montant,
        j: c.j(x.prochain) - 14,
        sur: 0.8,
        cle: x.nom + x.prochain
      }));
    },
    (c) =>
      c.S.annuels.length
        ? c.b.plural(c.S.annuels.length, 'paiement annuel vu', 'paiements annuels vus') + ' deux années de suite dans tes relevés.'
        : 'Pas encore deux années de suite à comparer.'
  );
  veille(
    'engagement',
    "Fin d'engagement",
    'Le jour où tu peux partir sans frais, 4 mois avant.',
    (c) => {
      const R = c.R;
      if (!R || !(R.prix > R.free)) return {calme: 'Aucun engagement connu.'};
      const j = c.j(R.fin),
        q = c.O.find((p) => p.id === 'free-caraibe'),
        qui = c.b.PERSO.operateur || 'Ton opérateur';
      if (q && /touchee|faite|attente|ecartee/.test(q.statut))
        return {calme: qui + ' : ' + (q.statut === 'ecartee' ? 'tu as choisi de rester.' : "c'est réglé.")};
      if (j > 125 || j < 0)
        return {calme: qui + ' : libre ' + (j < 0 ? 'depuis' : '') + ' le ' + c.b.fj(R.fin) + ' ' + R.fin.slice(0, 4) + '.'};
      return {
        niveau: 'info',
        titre: 'Libre de quitter ' + (c.b.PERSO.operateur || 'ton opérateur') + ' ' + NEO.dansJ(j),
        phrase:
          'Le ' +
          c.b.fj(R.fin) +
          '. Free Caraïbe est à ' +
          P(R.free) +
          ' par mois, contre ' +
          P(R.prix) +
          " aujourd'hui : " +
          P(R.prix - R.free) +
          ' de moins chaque mois' +
          (q && q.mois > 0 && q.mois < R.prix - R.free - 0.5 ? ', ' + P(q.mois) + ' si tu gardes ton numéro à côté' : '') +
          '.',
        eur: q ? q.gain : (R.prix - R.free) * 12,
        j: j - 30,
        sur: q ? q.cert : 0.7,
        cle: R.fin,
        cles: [
          ["Aujourd'hui", P(R.prix), 'par mois'],
          ['Ensuite', P(R.free), 'par mois']
        ].concat(q ? [["D'ici un an", P0(q.gain), chanceP(q)]] : []),
        actions: [q ? ['Voir comment faire', 'fp-fiche', 'id', q.id] : ['Voir comment faire', 'dossier', 'v', 'conseil']]
      };
    },
    () => 'La date vient de ton contrat : rien à rejouer.'
  );
  veille(
    'chevauche',
    'Deux abonnements pour la même chose',
    'Le même montant prélevé deux fois par mois au même endroit.',
    (c) => {
      const L = c.S.actifs.filter(
        (x) => x.fois >= 2 && c.M.rec.filter((r) => r.cat === x.cat && Math.abs(r.montant - x.montant) < 0.3 && r.paid).length >= 2
      );
      const n = c.S.actifs.length;
      if (!L.length) return {calme: n > 1 ? 'Aucun doublon parmi tes ' + n + ' abonnements.' : 'Aucun abonnement en double.'};
      return L.map((x) => ({
        niveau: 'info',
        titre: 'Deux fois ' + P(x.montant) + ' par mois chez ' + e(x.nom),
        phrase: "Si l'un des deux ne te sert pas, l'arrêter fait " + P(x.montant * 12) + ' de moins par an.',
        eur: x.montant * 12,
        j: 8,
        sur: 0.4,
        cle: x.nom
      }));
    },
    () => 'Rien à rejouer : je lis tes relevés, je ne devine pas.'
  );

  /* ---------- la banque ---------- */
  veille(
    'frais',
    "Frais d'incident",
    "Commissions d'intervention, rejets et agios.",
    (c) => {
      const L = c.F4.evit,
        d = L[L.length - 1],
        n = d ? c.b.diffDays(d.date, c.M.connuLe) : null;
      if (c.M.vieux && (!d || n > 35))
        return {
          calme: d ? 'Aucun depuis ' + jr(n) + '. Les derniers : ' + P(d.montant) + ' le ' + c.b.fj(d.date) + '.' : 'Aucun en un an.'
        };
      if (!d)
        return {
          niveau: 'bien',
          titre: "Aucun frais d'incident depuis un an",
          phrase: 'Rien payé pour un compte à sec.',
          eur: 10,
          j: 5,
          sur: 1,
          cle: c.M.cur
        };
      const t = c.F4.totEvit,
        pret = window.BUDGET_PLUS4_API.messageFrais(c.M),
        ops = L.map((x) => c.X.L.find((y) => y.date === x.date && y.o.libelle === x.libelle && Math.abs(-y.v - x.montant) < 0.005))
          .filter(Boolean)
          .reverse();
      if (n <= 35)
        return {
          niveau: 'attention',
          titre: P(d.montant) + ' de frais le ' + c.b.fj(d.date),
          phrase: 'Ta banque les prend quand un paiement passe sans argent en face. Total sur 12 mois : ' + P(t) + '.',
          eur: d.montant * 3,
          j: 1,
          sur: 1,
          cle: d.date,
          ops,
          actions: [
            pret && !pret.envoye
              ? ['Le message pour ta banque', 'fp-fiche', 'id', pret.p.id]
              : ['La lettre pour les faire rembourser', 'dossier', 'v', 'conseil']
          ]
        };
      return {
        niveau: 'bien',
        titre: jr(n) + " sans frais d'incident",
        phrase: 'Les derniers : ' + P(d.montant) + ' le ' + c.b.fj(d.date) + '. Tu en as payé ' + P(t) + ' en 12 mois.',
        eur: t / 12,
        j: 4,
        sur: 1,
        cle: c.M.cur + d.date,
        ops
      };
    },
    (c) => {
      const L = c.F4.evit;
      let n = 0,
        ok = 0;
      L.forEach((x) => {
        const i = c.T.idx(x.date);
        n++;
        let bas = false;
        for (let k = Math.max(0, i - 6); k <= i; k++) if (c.T.A[k] < 25) bas = true;
        if (bas) ok++;
      });
      return n < 3
        ? "Trop peu d'incidents pour apprendre quelque chose."
        : {n, ok, phrase: 'Tes ' + n + ' derniers incidents : ton compte était passé sous 25 € dans la semaine ' + fois(ok, n) + '.'};
    }
  );
  veille(
    'rejet',
    'Paiement refusé',
    'Les prélèvements que ta banque renvoie.',
    (c) => {
      const L = c.X.L.filter((x) => x.type === 'impaye' && c.j(x.date) >= -45);
      if (!L.length) {
        const a = c.X.L.filter((x) => x.type === 'impaye'),
          d = a[a.length - 1];
        return {
          calme: d
            ? 'Aucun depuis 45 jours. Le dernier : ' + c.b.fj(d.date) + ' ' + d.an + '.'
            : 'Aucun depuis ' + c.b.fml(c.M.months[0]) + '.'
        };
      }
      return {
        niveau: 'attention',
        titre: 'Un paiement a été refusé',
        phrase:
          e(L[L.length - 1].nom) +
          ', ' +
          P(Math.abs(L[L.length - 1].v)) +
          ' le ' +
          c.b.fj(L[L.length - 1].date) +
          ". Vérifie qu'il a été repayé.",
        eur: Math.abs(L[L.length - 1].v),
        j: 0,
        sur: 0.9,
        cle: L[L.length - 1].date,
        ops: L
      };
    },
    () => 'Rien à rejouer : je lis tes relevés, je ne devine pas.'
  );
  // ce que tu paies en santé, face à ce qui t'en est rendu : deux chiffres lus sur ton compte, jamais une estimation de ce qu'on te doit
  NEO.soinsRendus = (M) =>
    NEO.base(M).L.filter(
      (x) =>
        x.v > 0 &&
        (x.cat === 'Santé' ||
          NEO.SECU.test(x.txt) ||
          (/ (?:mutuelles?|complementaire sante) /.test(x.txt) && !/ assurances? (?!sante)/.test(x.txt)))
    );
  veille(
    'soins',
    'Remboursements de santé',
    "Ce que tu paies en santé sur un an, et ce que la Sécu ou une mutuelle t'en rend.",
    (c) => {
      if (c.M.vieux) return {calme: pasVu(c.M)};
      const du = c.b.addDays(c.M.connuLe, -365),
        L = c.X.L.filter((x) => x.cat === 'Santé' && x.v < 0 && x.date > du),
        paye = c.b.r2(-c.b.sum(L, (x) => x.v)),
        revenus = NEO.soinsRendus(c.M),
        der = revenus[revenus.length - 1],
        an = c.b.r2(
          c.b.sum(
            revenus.filter((x) => x.date > du),
            (x) => x.v
          )
        ),
        pistes = ['remboursements-secu', 'mutuelle-travail'].map((id) => c.O.find((p) => p.id === id)).filter(Boolean),
        ouvertes = pistes.filter((p) => p.active);
      if (an > 0)
        return {calme: P(an) + ' revenus sur ' + P(paye) + ' payés en un an. Le dernier : ' + P(der.v) + ' le ' + c.b.fj(der.date) + '.'};
      if (L.length < 3 || paye < 50) return {calme: paye > 0 ? P(paye) + ' payés en un an.' : 'Rien payé en un an.'};
      // tes démarches sont parties, ou tu as écarté ces pistes : plus rien à te redire
      if (pistes.length && !ouvertes.length)
        return {
          calme:
            P(paye) +
            ' payés en un an. ' +
            (pistes.some((p) => p.statut !== 'ecartee')
              ? "Tes demandes sont faites : j'attends le premier virement."
              : 'Tu as écarté cette piste.')
        };
      return {
        niveau: 'info',
        titre: P(paye) + " de santé en un an, rien n'est revenu",
        phrase:
          "Aucun virement de la Sécu ni d'une mutuelle sur ce compte" +
          (der ? ' depuis le ' + c.b.fj(der.date) + ' ' + der.date.slice(0, 4) : ' depuis ' + c.b.fml(c.M.months[0])) +
          (c.b.autreBanque(c.M) ? '. Il a pu en arriver sur ton autre banque, que je ne vois pas : ' : '. Une partie peut te revenir : ') +
          (ouvertes.length === 1 && ouvertes[0].id === 'mutuelle-travail'
            ? 'demande ta carte de mutuelle.'
            : 'regarde où la Sécu verse' + (ouvertes.length > 1 ? ', et demande ta carte de mutuelle.' : '.')),
        eur: paye * 0.3, // la part que la Sécu laisse à ta charge sur une consultation : de quoi trier, pas une promesse
        j: 10,
        sur: 0.5,
        cle: c.M.cur,
        cles: [
          ['Payé en santé', P(paye), 'en un an, ' + c.b.plural(L.length, 'fois', 'fois')],
          ['Revenu', P(0), 'Sécu ou mutuelle']
        ],
        ops: L.slice().reverse(),
        actions: ouvertes.length
          ? ouvertes.map((p) => [
              p.id === 'mutuelle-travail' ? 'Demander ma carte de mutuelle' : 'Regarder où la Sécu verse',
              'fp-fiche',
              'id',
              p.id
            ])
          : [['Voir ce poste', 'poste', 'c', 'Santé']]
      };
    },
    () => 'Rien à rejouer : je lis tes relevés, je ne devine pas.'
  );
  veille(
    'decouvert',
    'Compte à découvert',
    "Le solde de chaque soir, chaque achat compté le jour où tu l'as fait.",
    (c) => {
      const T = c.T;
      if (c.M.solde < 0)
        return {
          niveau: 'urgent',
          titre: c.M.vieux ? 'Le ' + c.b.fj(c.M.vuLe) + ', tu étais à ' + P(c.M.solde) : 'Tu es à ' + P(c.M.solde),
          phrase:
            (c.b.ecartBanque(c.M) > 0.004 ? "C'est le chiffre une fois tes derniers achats débités. " : '') +
            'Chaque paiement peut coûter 8 € de frais. ' +
            (c.M.aveugle ? 'Donne-moi ton solde : je saurai si ta paye a tout effacé.' : "Rien d'autre ne doit sortir avant la paye."),
          eur: 60 - c.M.solde,
          j: 0,
          sur: 1,
          cle: c.M.today
        };
      let n = 0,
        d = null;
      for (let i = Math.max(0, T.vu - 365); i <= T.vu; i++)
        if (T.A[i] < -0.005) {
          n++;
          d = i;
        }
      return {
        calme: n
          ? c.b.plural(n, 'soir') + ' sous zéro en un an. Le dernier : ' + c.b.fj(T.date(d)) + '.'
          : 'Pas un soir sous zéro depuis un an.'
      };
    },
    () => 'Le solde de chaque soir est recalculé au centime : rien à deviner.'
  );
  veille(
    'ancien',
    'Solde de la banque trop vieux',
    'La date du dernier solde donné par ta banque.',
    (c) => {
      const A = c.M.audit,
        d = c.M.soldes.length ? String(c.M.soldes[c.M.soldes.length - 1].date).slice(0, 10) : null,
        n = d ? -c.j(d) : 99;
      if (!c.M.vieux)
        return {calme: 'Le dernier date ' + (n <= 0 ? "d'aujourd'hui" : 'du ' + c.b.fj(d)) + (A ? ' : ' + P(A.banque) : '') + '.'};
      return {
        tete: 1, // tant que je ne vois plus ton compte, aucune autre alerte n'est sûre
        niveau: 'urgent',
        titre: "Ta banque n'a rien envoyé depuis " + jr(c.M.sansNouvelles),
        phrase:
          'Tous mes chiffres datent du ' +
          c.b.fj(c.M.vuLe) +
          ' : ce que tu as dépensé depuis me manque. Ouvre ta banque, donne-moi ton solde, et je recale tout.',
        eur: 15 + c.M.sansNouvelles * 3,
        j: 0,
        sur: 1,
        cle: c.M.vuLe,
        actions: [['Donner mon solde', 'ph-ouvrir', 't', 'solde ']]
      };
    },
    () => "Rien à rejouer : c'est une date."
  );
  veille(
    'ecart',
    'Un euro qui manque',
    'Ton solde recalculé, comparé à celui de ta banque.',
    (c) => {
      const A = c.M.audit;
      if (!A) return {calme: "J'attends un solde de ta banque."};
      if (A.explique) {
        const n = c.M.lues.reste.length + c.M.lues.reconnues.length;
        return {
          calme:
            'Juste au centime : ' +
            c.b.plural(A.nb, 'opération') +
            ' recalculées depuis ' +
            c.b.fml(A.baseMois) +
            (n ? ', dont ' + c.b.plural(n, 'somme lue', 'sommes lues') + ' dans ton solde en attendant le détail' : '') +
            '.'
        };
      }
      return {
        niveau: 'urgent',
        titre: P(Math.abs(A.ecart)) + " d'écart avec ta banque",
        phrase: c.M.lues.panne
          ? "Je n'ai pas réussi à relire ton solde : un de mes calculs s'est arrêté, ce n'est pas ton compte. Le défaut est noté pour Claude."
          : "Il manque une opération, ou une est en trop. Compare avec l'appli de ta banque.",
        eur: Math.abs(A.ecart) + 20,
        j: 0,
        sur: 1,
        cle: String(A.date) + A.ecart,
        actions: [['Voir les contrôles', 'frais', 'x', '']]
      };
    },
    (c) => {
      const T = (c.M.D.historique || []).filter((h) => h.solde_fin != null && h.mois < c.M.cur).length;
      return {
        n: T,
        ok: T,
        phrase:
          T + ' fins de mois rejouées : ' + (c.T.ecart < 0.005 ? 'toutes justes au centime.' : 'écart le plus grand ' + P(c.T.ecart) + '.')
      };
    }
  );
  veille(
    'sansdetail',
    'Argent parti sans détail',
    'Ta banque donne ton solde avant de dire ce qui est parti.',
    (c) => {
      const S = c.M.lues,
        L = S.reste.filter((o) => o.montant < 0);
      if (!L.length)
        return {
          calme: S.reconnues.length
            ? "Tout ce qui a quitté ton compte a un nom, même quand ta banque ne l'a pas encore dit."
            : 'Tout ce qui a quitté ton compte a un nom.'
        };
      return {
        niveau: S.sans >= 30 ? 'attention' : 'info',
        titre: P(S.sans) + ' partis sans détail',
        phrase:
          (L.length > 1 ? 'En ' + L.length + ' fois depuis le ' + c.b.fj(L[0].entre) : c.b.quandParti(L[0]).replace(/^e/, 'E')) +
          ". Ta banque n'a pas encore dit pourquoi. Si tu sais, dis-le : le mois sera juste tout de suite.",
        eur: 10 + S.sans,
        j: 1,
        sur: 0.8,
        cle: L.map((o) => o.id + o.montant).join(),
        actions: [["Dire ce que c'était", 'lue-ouvrir', 'x', '']],
        ops: c.X.L.filter((x) => L.includes(x.o)).reverse()
      };
    },
    () => 'Rien à rejouer.'
  );
  veille(
    'direct',
    'Banque en direct',
    'La lecture automatique de ton compte, plusieurs fois par jour.',
    (c) => {
      const q = c.b.BANQ && c.b.BANQ.etat;
      return {calme: q && q.etat === 'ok' ? 'Branchée.' : 'Pas encore branchée : elle attend ta connexion, à faire une fois.'};
    },
    () => 'Rien à rejouer.'
  );

  /* ---------- les opérations ---------- */
  veille(
    'inhabituel',
    "Dépense qui sort de l'ordinaire",
    'Au moins 40 € et trois fois ton passage habituel, ou plus que 95 % de tes achats.',
    (c) => {
      const L = rares(c, c.b.addDays(c.M.today, -10), c.M.today);
      if (!L.length) return {calme: "Rien d'étrange depuis 10 jours."};
      const x = L[0].x;
      return {
        niveau: 'info',
        titre: 'Dépense rare : ' + e(x.nom) + ', ' + P(-x.v),
        phrase: 'Le ' + c.b.fj(x.date) + ', ' + L[0].dit + '.',
        eur: -x.v * 0.3,
        j: 3,
        sur: 0.5,
        cle: x.date + x.cle + x.v,
        ops: L.map((y) => y.x)
      };
    },
    (c) => {
      const n = rares(c, c.b.addDays(c.M.today, -365), c.M.today).length;
      return "Sur les 12 derniers mois, j'aurais sonné " + c.b.plural(n, 'fois', 'fois') + '.';
    }
  );
  function rares(c, a, z) {
    const d0 = c.b.addDays(c.M.today, -365),
      achats = c.X.L.filter((x) => x.v < 0 && x.k === 'depense' && x.type === 'carte' && x.date >= d0)
        .map((x) => -x.v)
        .sort((x, y) => x - y),
      p95 = achats[Math.floor(achats.length * 0.95)] || 1e9;
    return c.X.L.filter((x) => x.v <= -40 && !x.rendu && x.k === 'depense' && x.type === 'carte' && x.date >= a && x.date <= z)
      .map((x) => {
        const L = x.cle ? c.X.marchands[x.cle].L.filter((y) => y.v < 0 && y !== x && y.date <= x.date) : [],
          med = L.length >= 3 ? c.b.median(L.map((y) => -y.v)) : 0;
        if (med && -x.v > med * 3) return {x, dit: 'contre ' + P(med) + " d'habitude"};
        // un loyer ou une assurance qui commence n'a rien d'une dépense rare : c'était prévu
        if (!med && -x.v >= p95 && c.b.groupOf(x.cat).nom !== 'Charges fixes') return {x, dit: "plus que 95 % de tes achats de l'année"};
        return null;
      })
      .filter(Boolean)
      .sort((x, y) => x.x.v - y.x.v);
  }
  veille(
    'identifier',
    'Opération à identifier',
    "Les paiements dont je ne sais pas encore ce que c'est.",
    (c) => {
      const S = new Set(c.b.sansReponse(c.M)),
        L = c.X.L.filter((x) => S.has(x.o) && !x.o.reconnue);
      if (!L.length) return {calme: "Aucune opération n'attend ta réponse."};
      const t = c.b.sum(L, (x) => Math.abs(x.v));
      return {
        niveau: 'info',
        titre: c.b.plural(L.length, 'opération') + ' à ranger',
        phrase:
          L.slice(-3)
            .reverse()
            .map((x) => e(net(x.nom)) + ' ' + P(x.v))
            .join(', ') + ". Touche-les pour me dire ce que c'est, je retiens.",
        eur: 14 + t * 0.2,
        j: 2,
        sur: 0.8,
        cle: L.map((x) => x.id || x.date + x.v).join(),
        actions: [["Les trier d'un geste", 'tri', 'k', 'nom']],
        ops: L.slice().reverse()
      };
    },
    () => 'Rien à rejouer.'
  );
  veille(
    'especes',
    "Retraits d'espèces",
    'Ce que tu retires, face à tes 6 derniers mois.',
    (c) => {
      const f = (m) =>
          -c.b.sum(
            (c.X.mois[m] || []).filter((x) => x.type === 'retrait' && x.v < 0),
            (x) => x.v
          ),
        v = f(c.M.cur),
        u = NEO.habituel(c.M, c.M.cur, f) || 0;
      if (c.M.vieux && !c.M.jourVu) return {calme: pasVu(c.M)};
      if (v < 40 || v < u * 1.5)
        return {calme: (v ? P0(v) + ' retirés' : 'Aucun retrait') + ' ce mois-ci' + (u ? ', pour ' + P0(u) + " d'habitude" : '') + '.'};
      return {
        niveau: 'info',
        titre: P0(v) + ' retirés en espèces ce mois-ci',
        phrase:
          (u ? "D'habitude : " + P0(u) + '. ' : '') + 'Je ne vois pas où partent les espèces : elles sortent de tes comptes sans détail.',
        eur: (v - u) * 0.3,
        j: 4,
        sur: 0.6,
        cle: c.M.cur,
        ops: (c.X.mois[c.M.cur] || []).filter((x) => x.type === 'retrait')
      };
    },
    () => 'Rien à rejouer : je lis tes relevés, je ne devine pas.'
  );

  /* ---------- dettes, paye, démarches, occasions ---------- */
  veille(
    'dette',
    'Prochain remboursement',
    "Si ton compte tient après l'avoir payé, jusqu'à la paye suivante.",
    (c) => {
      const T = c.T,
        u = c.b.dues(c.M, 'dette').find((y) => !y.retard), // celle qui a passé sa date a son propre veilleur
        x = u && u.e;
      if (!x) return {calme: c.M.dettes.reste > 0 ? 'Aucune autre date à venir.' : 'Tu ne dois plus rien à personne.'};
      const d = u.d,
        i = T.idx(d),
        m = c.b.n(x.montant),
        qui = e(x.beneficiaire || 'À rendre');
      if (c.j(d) > 60) return {calme: qui + ' : ' + P(m) + ' le ' + c.b.fj(d) + '.'};
      const z = veillePaye(T, i),
        ka = plusBas(T.A, i, z),
        kb = plusBas(T.Bas, i, z),
        a = T.A[ka],
        q = T.Bas[kb],
        ok = Math.min(a, q) >= 0,
        titre = P(m) + ' à rendre à ' + qui + ' ' + NEO.dansJ(c.j(d)),
        jour = [['Voir ce jour dans la ville', 'jour', 'j', d]],
        soir = Math.min(T.A[i], T.Bas[i]);
      if (c.M.aveugle)
        return {
          niveau: c.j(d) <= 10 ? 'attention' : 'info',
          titre,
          phrase: 'Je ne sais pas si ton compte peut payer : ' + c.M.muet + '.',
          eur: m * 0.15,
          j: c.j(d) - 14,
          sur: 0.7,
          cle: x.id || d,
          actions: jour
        };
      // dans les dix jours, et le compte ne peut pas payer ce soir-là
      if (c.j(d) <= 10 && soir < 0)
        return {
          niveau: 'urgent',
          titre,
          phrase: 'À ton rythme actuel, il te manquerait ' + P(-soir) + ' ce jour-là.',
          eur: -soir,
          j: c.j(d),
          sur: 1,
          cle: x.id || d,
          ligne: [T.auj, z, i],
          cles: [
            ["Ce que tu as aujourd'hui", P(c.M.solde)],
            ['Le soir du paiement', P0(soir), 'selon ton rythme', 'n-alerte']
          ],
          actions: jour
        };
      return {
        niveau: a >= 0 ? 'info' : 'attention',
        titre,
        phrase: ok
          ? "Ton compte tient ensuite jusqu'à la paye suivante : " + P0(Math.min(a, q)) + ' au plus bas.'
          : a >= 0
            ? 'À ton rythme actuel, tu serais ensuite à ' +
              P0(q) +
              ' avant la paye suivante. En tenant tes enveloppes, ça passe : ' +
              P0(a) +
              ' au plus bas.'
            : 'Tu serais ensuite sous zéro avant la paye suivante : ' + P0(a) + ' même en tenant tes enveloppes.',
        eur: a >= 0 ? m * 0.15 : -a,
        j: c.j(d) - 14,
        sur: 0.7,
        cle: x.id || d,
        ligne: [T.auj, z, i],
        cles: [
          ['Enveloppes tenues', P0(a), 'au plus bas, le ' + c.b.fj(T.date(ka)), a < 0 ? 'n-alerte' : ''],
          ['À ton rythme actuel', P0(q), 'au plus bas, le ' + c.b.fj(T.date(kb)), q < 0 ? 'n-alerte' : '']
        ],
        actions: jour
      };
    },
    () => PASSE
  );
  veille(
    'retard',
    'Somme qui a passé sa date',
    "Ce que tu devais payer et que ta banque n'a pas encore montré.",
    (c) => {
      // ce qui est tombé pendant que ta banque se taisait, je ne peux pas le savoir
      const L = c.b
        .dues(c.M)
        .filter((x) => x.retard && x.prevu < c.M.today && x.prevu <= c.M.vuLe)
        .sort((p, q) => q.v - p.v);
      if (!L.length) return {calme: 'Aucune : tout ce qui était prévu est passé, ou viendra à sa date.'};
      return L.map((x) => {
        const n = -c.j(x.prevu);
        return {
          niveau: n > 4 && !c.M.vieux ? 'attention' : 'info',
          titre: P(x.v) + ' prévus le ' + c.b.fj(x.prevu) + ', pas encore ' + (c.M.vieux ? 'vus' : 'passés'),
          phrase:
            (c.M.vieux
              ? 'Pas encore partis le ' + c.b.fj(c.M.vuLe) + ', dernier jour que ta banque a montré. '
              : n > 4
                ? "C'est plus long qu'un paiement normal. "
                : 'Un paiement met souvent un à trois jours à apparaître. ') +
            "Je garde cet argent de côté dans ton budget. S'il est déjà réglé, dis-le-moi.",
          eur: x.v * (n > 4 ? 0.4 : 0.12),
          j: 0,
          sur: 0.8,
          cle: (x.e.id || x.e.objet) + '|' + x.prevu,
          actions: [["C'est réglé ?", 'due-ouvrir', 'id', x.e.id || '']]
        };
      });
    },
    () => "Rien à rejouer : c'est une liste."
  );
  veille(
    'paye',
    'Ta paye',
    'Sa date, puis son montant face à ton contrat.',
    (c) => {
      const M = c.M,
        j = c.j(M.payDate),
        m = M.salaireMois(M.payMois),
        L = payes(c),
        d = L[L.length - 1],
        retard = M.payPerdue ? c.b.diffDays(M.payeLe(M.payPerdue), M.today) : M.payAttendue ? M.payRetard : -1;
      if (M.aveugle)
        return {
          niveau: 'attention',
          titre: 'Ta paye est peut-être arrivée',
          phrase:
            P(M.salaireMois(M.payDoute)) +
            ' attendus le ' +
            c.b.fjj(M.payDouteLe) +
            ', et ' +
            M.muet.replace(/, il y a .*/, '') +
            '. Donne-moi ton solde : je verrai si elle est là.',
          eur: M.salaireMois(M.payDoute),
          j: 0,
          sur: 0.9,
          cle: 'muet|' + M.payDoute,
          actions: [['Donner mon solde', 'ph-ouvrir', 't', 'solde ']]
        };
      if (retard >= 0)
        return {
          niveau: retard > 1 ? 'urgent' : 'attention',
          titre: retard ? "Ta paye n'est pas arrivée" : 'Ta paye ' + M.payDit,
          phrase:
            (retard
              ? 'Elle devait être là au plus tard le ' + c.b.fjj(M.payPerdue ? M.payeLe(M.payPerdue) : M.payPrevue) + ' : '
              : M.today === M.payPrevue
                ? "C'est le dernier jour habituel : "
                : "Ta banque n'a rien montré depuis : ") +
            P(M.payPerdue ? M.salaireMois(M.payPerdue) : m) +
            ' attendus.' +
            (M.payJour && c.F.reste < 0
              ? ' ' +
                P(c.F.tot) +
                ' doivent partir, pour ' +
                P(M.solde) +
                ' sur ton compte : sans elle, il manquerait ' +
                P(-c.F.reste) +
                '. Ne dépense rien avant de la voir.'
              : '') +
            (M.payPerdue
              ? ' Demande à ton employeur.'
              : retard
                ? ' En attendant, ton argent doit tenir trois jours de plus : je les ai comptés.'
                : '') +
            ' Si elle est sur ton compte, donne-moi ton solde.',
          eur: m,
          j: 0,
          sur: 0.9,
          cle: M.payPerdue || M.payMois,
          actions: [['Donner mon solde', 'ph-ouvrir', 't', 'solde ']]
        };
      if (d && c.j(d.date) >= -7 && Math.abs(-d.v + M.salaireMois(d.mois)) > M.salaireMois(d.mois) * 0.012) {
        // fiche déjà lue : la raison est connue, ce n'est plus une alerte
        const w = NEO.fiche && NEO.fiche.raisons(d.o),
          e = d.v - M.salaireMois(d.mois),
          tot = d.mois > d.date.slice(0, 7) ? ' Elle est venue en avance : la prochaine arrive le ' + c.pay + '.' : '';
        if (tot) c.dits.push({t: 'paye'});
        return {
          niveau: w ? 'info' : 'attention',
          titre: 'Paye reçue : ' + P(d.v) + ', ' + P(M.salaireMois(d.mois)) + ' attendus',
          phrase:
            (w
              ? "Ta fiche de paie l'explique : " + w.texte + '.'
              : "L'écart est de " + P(e, {signe: 1}) + '. Ouvre ta fiche de paie pour voir pourquoi.') + tot,
          eur: Math.abs(e) * (w ? 1 : 6),
          j: 1,
          sur: 0.9,
          cle: d.date,
          ops: [d],
          actions: w
            ? [['Voir le détail', 'demander', 'q', w.d < 0 ? 'pourquoi ma paye a baissé ?' : 'pourquoi ma paye a augmenté ?']]
            : undefined
        };
      }
      if (j <= 5)
        return {
          niveau: 'bien',
          titre: 'Ta paye arrive ' + NEO.dansJ(j),
          phrase: P(m) + ' attendus le ' + c.pay + '.',
          eur: 20,
          j: 3,
          sur: 1,
          cle: M.payDate
        };
      return {calme: 'Prochaine : ' + P0(m) + ' le ' + c.pay + ', ' + NEO.dansJ(j) + '.'};
    },
    (c) => {
      const L = payes(c),
        ok = L.filter((x) => Math.abs(x.v / c.M.salaireMois(x.mois) - 1) <= 0.012).length;
      return L.length < 2
        ? 'Pas encore assez de payes à comparer.'
        : {n: L.length, ok, phrase: L.length + ' payes reçues : montant attendu à 1 % près ' + fois(ok, L.length) + '.'};
    }
  );
  const payes = (c) => {
    const r = (c.M.profil.contrat || {}).debut || '';
    // une paye versée fin décembre est celle de janvier : on la compare au montant de janvier
    return c.X.L.filter((x) => (x.cat === 'Revenus' || x.cat === 'Salaire') && x.v > 500 && x.date > r).map((x) =>
      Object.assign({}, x, {mois: c.b.moisPaye(x.date)})
    );
  };
  // trop long : je coupe avant un « et », un « pour »… : un titre se tient tout seul, la suite est dans le détail. À défaut, au dernier mot entier
  const tenir = (q) => {
    const y = q.slice(0, 76),
      k = Math.max(...[' et ', ' puis ', ' pour ', ' avant ', ' dès ', ' quand ', ' avec ', ' sinon '].map((m) => y.lastIndexOf(m)));
    return k > 22 ? y.slice(0, k).replace(/[\s,;:]+$/, '') : y.replace(/\s\S*$/, '') + '…';
  };
  // une chose à faire en deux morceaux : l'essentiel, puis le détail
  const couper = (NEO.choseCourte = (t) => {
    const s0 = net(t),
      apres = (/^(?:après|une fois|dès)[^:]*(?=:\s)/i.exec(s0) || [''])[0].trim(),
      // « Fin janvier : … » annonce une date, « Finir janvier… : » dit déjà quoi faire
      s = s0.replace(/^(?:(?:avant|printemps|début|fin|après|une fois|dès|au plus tard)(?=\s)|mi-|à la|jusqu)[^:]*:\s*/i, ''),
      si = /^si /i.test(s) ? Math.max(0, s.indexOf(', ') + 2) : 0,
      k0 = s.slice(si).search(/ : |\. |, | > /),
      k = k0 < 0 ? -1 : k0 + si,
      q = k > 12 ? s.slice(0, k) : s,
      z = q.length > 78 ? tenir(q) : q,
      r = maj1(s.slice(q.length).replace(/^[\s,.:;>]+/, ''));
    return [z, (apres ? apres + '. ' : '') + (z !== q ? maj1(s) : r)];
  });
  veille(
    'faire',
    'Chose à faire bientôt',
    'Tes démarches, 3 jours avant leur date et quand elle est passée.',
    (c) => {
      const lies = c.O.filter(
          (p) => p.actionLiee && (/encours|attente/.test(p.statut) || (p.active && limiteP(p) && c.j(limiteP(p)) <= 21))
        ).map((p) => p.actionLiee),
        L = (c.M.D.actions || []).filter((a) => !a.fait && a.echeance && !lies.includes(a.id)).map((a) => ({a, j: c.j(a.echeance)})),
        p = L.filter((x) => x.j >= 0 && x.j <= 3).sort((x, y) => x.j - y.j),
        r = L.filter((x) => x.j < 0 && x.j > -30).sort((x, y) => y.j - x.j),
        R = [],
        act = [['Ouvrir la liste', 'dossier', 'v', 'conseil']],
        point = (t) => (!t ? '' : /[.!?…]$/.test(t) ? t : t + '.');
      p.forEach((x) => {
        // `fin` : après ce jour-là, elle ne sert plus à rien. La veille et le jour même, elle passe devant
        const f = x.a.fin ? c.j(x.a.fin) : 99,
          g = +x.a.gain || 0,
          quand = f < 0 || f > 1 ? NEO.dansJ(x.j) : f ? "jusqu'à demain" : "dernier jour aujourd'hui",
          [court, suite] = couper(x.a.texte),
          long = /…$/.test(court);
        c.dits.push({t: NEO.plat(x.a.texte), fin: x.a.fin || x.a.echeance});
        R.push({
          niveau: f > 1 ? 'info' : g >= 40 ? 'urgent' : 'attention',
          // une démarche trop longue pour un titre se lit entière dessous, une seule fois
          titre: long ? 'À faire ' + quand.replace(/^dernier jour /, '') : maj1(quand) + ' : ' + e(min1(court)),
          phrase: e(point(suite)) || "C'est dans ta liste de choses à faire.",
          eur: g || 25,
          j: x.j,
          sur: 0.8,
          cle: x.a.id,
          actions: act
        });
      });
      if (r.length)
        R.push({
          niveau: 'info',
          titre: c.b.plural(r.length, 'chose') + ' dont la date est passée',
          phrase:
            e(maj1(couper(r[0].a.texte)[0])) +
            (r.length > 1 ? ', et ' + c.b.plural(r.length - 1, 'autre') : '') +
            (r.length > 1 ? '. Coche ce qui est fait, laisse tomber le reste.' : ". Coche-la si c'est fait, ou laisse tomber."),
          eur: 14,
          j: 2,
          sur: 0.7,
          cle: r.map((x) => x.a.id).join(),
          actions: act
        });
      return R.length ? R : {calme: L.length ? 'Rien dans les 3 jours. ' + c.b.plural(L.length, 'chose') + ' plus tard.' : 'Rien à faire.'};
    },
    () => 'Rien à rejouer : ce sont des dates.'
  );
  veille(
    'offre',
    'Date limite qui approche',
    "Les dates limites de tes pistes d'argent, trois semaines avant.",
    (c) => {
      const L = c.O.filter((p) => p.active)
          .map((p) => ({p, d: limiteP(p)}))
          .filter((x) => x.d && c.j(x.d) >= 0)
          .sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : y.p.attendu - x.p.attendu)),
        V1 = L.filter((x) => c.j(x.d) <= 21);
      if (!V1.length)
        return {calme: L.length ? 'La prochaine : ' + e(L[0].p.nom) + ', le ' + c.b.fj(L[0].d) + '.' : 'Aucune date limite en ce moment.'};
      const x = V1[0],
        s = x.p.E.prochaine,
        v = c.b.sum(V1, (y) => y.p.gain),
        a = c.b.sum(V1, (y) => y.p.attendu),
        j = c.j(x.d),
        // celles qui finissent le même jour vont ensemble ; les suivantes, chacune avec le sien
        T1 = V1.filter((y) => y.d === x.d),
        apres = V1.slice(T1.length),
        nom = (L) => c.b.etListe(L.map((y) => e(y.p.nom))),
        jours = [...new Set(apres.map((y) => y.d))].map((d) => nom(apres.filter((y) => y.d === d)) + ' le ' + c.b.fj(d)),
        jeu = T1.some((y) => y.p.inconnu) ? 0 : c.b.sum(T1, (y) => y.p.gain);
      return {
        niveau: j <= 1 ? 'urgent' : j <= 5 ? 'attention' : 'info',
        titre:
          (T1.length > 2 ? T1.length + ' pistes' : nom(T1)) +
          ' : ' +
          (j > 1 ? "jusqu'au " + c.b.fj(x.d) : j ? "jusqu'à demain" : "dernier jour aujourd'hui") +
          (apres.length ? ', puis ' + (apres.length > 1 ? apres.length + ' autres' : 'une autre') : ''),
        phrase:
          (jeu ? P0(jeu) + ' en jeu. ' : '') +
          (s
            ? (T1.length > 1 ? "D'abord " + e(x.p.nom) + ' : ' + e(min1(s.t)) : e(s.t)) +
              (T1.length > 1 ? ', ' : ' : ') +
              dureeP(s.min) +
              '.'
            : '') +
          (jours.length ? ' Ensuite : ' + jours.slice(0, 3).join(', ') + (jours.length > 3 ? '…' : '.') : ''),
        eur: v,
        j: c.j(x.d) - 7,
        sur: v ? a / v : 0.5,
        cle: V1.map((y) => y.p.id + y.d).join(),
        cles: V1.slice(0, 6).map((y) => [e(y.p.nom), gainP(y.p), "jusqu'au " + c.b.fj(y.d), c.j(y.d) <= 5 ? 'n-alerte' : '']),
        actions: [fichePi(x.p), ['Voir ma route jour par jour', 'g-voir', 'k', 'attaque']]
      };
    },
    () => 'Rien à rejouer : ce sont des dates.'
  );
  veille(
    'etape',
    'Démarche commencée',
    "Les pistes que tu as commencées, le jour où l'étape suivante devient possible.",
    (c) => {
      const L = c.O.filter((p) => p.statut === 'encours' && p.E.prochaine),
        A = L.filter((p) => !p.E.prochaine.auto && p.E.prochaine.prevu <= c.M.today).sort((x, y) => y.attendu - x.attendu);
      if (!A.length)
        return {calme: L.length ? c.b.plural(L.length, 'piste') + " en route, rien à faire aujourd'hui." : 'Aucune piste commencée.'};
      const p = A[0],
        s = p.E.prochaine;
      return {
        niveau: 'info',
        titre: 'À toi : ' + e(min1(s.t)),
        phrase:
          e(p.nom) +
          (p.inconnu ? '' : ', ' + P0(p.gain) + ' en jeu') +
          ' : ' +
          dureeP(s.min) +
          '.' +
          (A.length > 1
            ? ' Ensuite : ' +
              A.slice(1, 4)
                .map((q) => e(q.nom))
                .join(', ') +
              '.'
            : ''),
        eur: p.gain || 30,
        j: s.limite ? c.j(s.limite) - 7 : 4,
        sur: Math.max(0.3, p.cert),
        cle: A.map((q) => q.id + q.E.prochaine.id).join(),
        actions: [fichePi(p)]
      };
    },
    () => "Rien à rejouer : tu n'avais pas encore de pistes."
  );
  veille(
    'arrivee',
    'Argent des pistes',
    'Les primes, les remboursements et les factures en baisse que je vois arriver sur ton compte.',
    (c) => {
      const k = window.PISTES ? window.PISTES.compteur(c.M) : {L: [], total: 0},
        L = k.L.filter((x) => x.type === 'vu' && c.j(String(x.date).length === 7 ? x.date + '-28' : x.date) >= -10);
      if (!L.length) return {calme: k.total ? P(k.total) + ' touchés depuis le début.' : "Rien d'arrivé pour l'instant."};
      const v = c.b.sum(L, (x) => x.v),
        ops = [].concat(...L.map((x) => (x.p.vu.ops || []).map((o) => c.X.L.find((y) => y.o === o)).filter(Boolean)));
      return {
        niveau: 'bien',
        titre: P(v) + ' arrivés avec ' + L.map((x) => e(window.PISTES.auMilieu(x.p.nom))).join(' et '),
        phrase: "Je l'ai vu sur ton compte. En tout, tes pistes t'ont rapporté " + P(k.total) + '.',
        eur: Math.min(v, 60),
        j: 3,
        sur: 1,
        cle: L.map((x) => x.p.id + x.v).join(),
        ops: ops.length ? ops : null,
        actions: [['Voir la rue des gains', 'g-voir', 'k', 'tresor']]
      };
    },
    () => "Rien à rejouer : tu n'avais pas encore de pistes."
  );
  veille(
    'levier',
    'Argent qui dort',
    'La piste sans date limite qui rapporte le plus.',
    (c) => {
      const engage = c.R && c.R.prix > c.R.free && c.j(c.R.fin) >= 0 && c.j(c.R.fin) <= 125,
        L = c.O.filter(
          (p) =>
            p.statut === 'faire' &&
            !p.inconnu &&
            p.gain > 0 &&
            !(limiteP(p) && c.j(limiteP(p)) <= 21) &&
            !(engage && p.id === 'free-caraibe') &&
            p.E.prochaine &&
            p.E.prochaine.prevu <= c.M.today
        ).sort((x, y) => y.attendu - x.attendu);
      if (!L.length) return {calme: "Rien de plus à commencer aujourd'hui."};
      const p = L[0],
        s = p.E.prochaine;
      return {
        niveau: 'info',
        titre: "Jusqu'à " + P0(p.gain) + " d'ici un an : " + e(p.nom),
        phrase: e(s.t) + ' : ' + dureeP(s.min) + '. ' + maj1(chanceP(p)) + '.',
        eur: p.gain,
        j: 20,
        sur: p.cert * 0.6,
        cle: p.id,
        note: p.doute ? e(p.doute) : '',
        cles: [
          ["D'ici un an", P0(p.gain)],
          ['Temps à y passer', dureeP(p.E.minutes)],
          ['Chances', chanceP(p), 'mon estimation']
        ],
        actions: [fichePi(p), ['Voir la rue des gains', 'g-voir', 'k', 'tresor']]
      };
    },
    () => "Rien à rejouer : c'est une estimation, la source est dans la fiche."
  );
  // une note déjà couverte par un autre veilleur : échéance, prélèvement, enveloppe ou personne à qui tu dois de l'argent
  const dejaVu = (c, id) => {
    const t = ' ' + NEO.plat(id) + ' ',
      // plus tes projets et la banque de ton ancienne épargne, nommés dans tes données
      L = ['essence', 'courses', 'tabac', 'enveloppe', 'epargne', 'maman']
        .concat(...c.b.PROJETS.map((p) => NEO.plat(p).split(' ')))
        .concat((String((c.M.profil || {}).epargne || '').match(/\b[A-Z]{3,}\b/g) || []).map((w) => NEO.plat(w)));
    (c.M.D.echeances || []).forEach((x) => {
      if (x.type === 'dette') L.push(...NEO.plat(x.beneficiaire).split(' '));
    });
    c.M.fixes.forEach((r) => L.push(...NEO.plat(r.cat).split(' ')));
    return L.some((w) => w.length > 3 && t.includes(w));
  };
  // le sujet d'une note est à la fin de son nom (« a-2026-12-23-paye »). Un veilleur vient de le dire, pour la même date : une seule fois suffit
  const dejaDit = (c, x) => {
    const w = NEO.plat(x.id)
      .split(' ')
      .filter((k) => k.length > 3 && !/^\d+$/.test(k));
    return w.length > 0 && c.dits.some((d) => (!d.fin || d.fin === x.fin) && w.every((k) => (' ' + d.t + ' ').includes(' ' + k + ' ')));
  };
  veille(
    'notes',
    'Notes de ton agent',
    "Ce que ton agent a écrit et qu'aucun veilleur ne couvre.",
    (c) => {
      const L = c.M.alertes.filter(
        (x) =>
          c.j(x.date) >= -10 &&
          !dejaVu(c, x.id) &&
          !dejaDit(c, x) &&
          !c.env.some((y) =>
            NEO.plat(y.cat)
              .split(' ')
              .some((w) => w.length > 3 && String(x.id).includes(w))
          )
      );
      if (!L.length) return {calme: 'Aucune note en attente.'};
      return L.map((x) => {
        const t = net(x.message),
          k = t.search(/[.!?](\s|$)/),
          plein = k > 0 && k < 90,
          ti = plein ? t.slice(0, k) : t.slice(0, 72).replace(/\s\S*$/, '') + '…';
        return {
          niveau: x.niveau === 'urgent' ? 'attention' : 'info',
          titre: e(maj1(ti)),
          phrase: e(plein && t.length > k + 3 ? t.slice(k + 1).trim() : t),
          eur: x.niveau === 'urgent' ? 60 : x.niveau === 'attention' ? 25 : 12,
          j: Math.max(0, -c.j(x.date) - 2),
          sur: 0.7,
          cle: x.id
        };
      });
    },
    () => "Rien à rejouer : c'est un message."
  );

  /* ---------- le dehors : les chiffres et les nouvelles qui décident d'une partie de ton compte ---------- */
  const MES = () => window.MESURES,
    DIT = (t) => e(NEO.typo(t)),
    mesures = (c) => (MES() ? MES().liste(c.M, MES().robotLu()) : []),
    VIDE = {calme: 'Pas encore de chiffres du dehors.'},
    dateA = (c, d) => c.b.fj(d) + (String(d).slice(0, 4) === c.M.today.slice(0, 4) ? '' : ' ' + String(d).slice(0, 4));
  const passage = (c, m, de) => {
    const i = MES().impact(c.M, m),
      q = i && i.curseur;
    if (!q || de == null) return null;
    const z = q.f(de);
    return z.per === 'mois' ? -z.v : null;
  }; // ce que le passage de l'ancienne valeur à la nouvelle change par mois
  veille(
    'dehors',
    'Un chiffre du dehors qui bouge',
    "Le SMIC, le gazole, le dollar, le prix de tes abonnements : dès qu'un chiffre change, je calcule ce que ça te fait par mois.",
    (c) => {
      const T = mesures(c);
      if (!T.length) return VIDE;
      const L = T.filter((m) => m.avant && !m.mois && m.depuis <= c.M.today && c.j(m.depuis) >= -10 && m.verdict !== 'desaccord')
          .map((m) => ({m, v: passage(c, m, m.avant.v)}))
          .filter((x) => x.v != null)
          .sort((x, y) => Math.abs(y.v) - Math.abs(x.v)),
        x = L[0];
      if (!x || Math.abs(x.v) < 2)
        return {
          calme:
            x && Math.abs(x.v) >= 0.01
              ? DIT(x.m.nom) +
                ' a bougé : ' +
                P(Math.abs(x.v)) +
                (x.v < 0 ? ' de plus' : ' de moins') +
                " par mois. Rien d'autre de récent."
              : "Rien n'a bougé ces 10 derniers jours."
        };
      return {
        niveau: x.v > 0 ? 'bien' : Math.abs(x.v) >= 8 ? 'attention' : 'info',
        titre: DIT(x.m.nom) + ' : ' + P(Math.abs(x.v)) + (x.v > 0 ? ' gagnés' : ' perdus') + ' par mois',
        phrase: DIT(
          'De ' +
            MES().ecrire(x.m, x.m.avant.v) +
            (x.m.cours ? ' le ' + dateA(c, x.m.avant.du) : '') +
            ' à ' +
            MES().ecrire(x.m) +
            (x.m.cours ? ' le ' : ' depuis le ') +
            dateA(c, x.m.depuis) +
            '.'
        ),
        eur: Math.abs(x.v) * 3,
        j: 2,
        sur: x.m.verdict === 'sur' ? 0.9 : 0.6,
        cle: x.m.id + (x.m.cours ? x.m.avant.du : x.m.depuis),
        cles: L.slice(0, 5).map((y) => [DIT(y.m.nom), DIT(MES().ecrire(y.m)), (y.v > 0 ? '+' : '−') + P(Math.abs(y.v)) + ' par mois']),
        actions: [['Voir ce chiffre', 'ms-ouvrir', 'id', x.m.id]]
      };
    },
    () => 'Rien à rejouer : la preuve est la liste des organismes qui donnent ce chiffre.'
  );
  veille(
    'bientot',
    'Un chiffre du dehors qui va bouger',
    'Les dates où un prix, un taux ou un salaire minimum peut changer, trois semaines avant.',
    (c) => {
      const L = mesures(c)
        .filter((m) => m.prochain && m.prochain.le && !m.prochain.stable && c.j(m.prochain.le) >= 0)
        .sort((x, y) => (x.prochain.le < y.prochain.le ? -1 : 1));
      if (!L.length) return VIDE;
      const F = L.filter((m) => m.prochain.v != null && c.j(m.prochain.le) <= 21),
        m = F[0],
        q = L[0];
      if (!m) return {calme: 'Le prochain : ' + DIT(q.nom) + ', ' + 'le ' + dateA(c, q.prochain.le) + '.'};
      const v = passage(c, Object.assign({}, m, {v: m.prochain.v}), m.v);
      return {
        niveau: 'info',
        titre:
          DIT(m.nom) +
          ' : ' +
          DIT((m.prochain.sens ? m.prochain.sens + ' ' : '') + MES().ecrire(m, m.prochain.v)) +
          ' le ' +
          dateA(c, m.prochain.le),
        phrase:
          DIT(m.prochain.t || '') + (v ? ' ' + P(Math.abs(v)) + (v > 0 ? ' de plus pour toi' : ' de moins pour toi') + ' par mois.' : ''),
        eur: v ? Math.abs(v) * 3 : 15,
        j: c.j(m.prochain.le) - 7,
        sur: 0.6,
        cle: m.id + m.prochain.le,
        actions: [['Voir ce chiffre', 'ms-ouvrir', 'id', m.id]]
      };
    },
    () => 'Rien à rejouer : ce sont des dates.'
  );
  veille(
    'nouvelle',
    'Une nouvelle qui te touche',
    'Ce que ton agent a lu ces 10 derniers jours, trié par ce que ça change sur ton compte.',
    (c) => {
      if (!window.FIL) return VIDE;
      const T = window.FIL.liste(c.M).filter((x) => x.avis !== 'non');
      if (!T.length) return {calme: "Aucune nouvelle pour l'instant."};
      const L = T.filter((x) => x.age <= 10),
        f = L.filter((x) => x.an >= 60 && x.effet.per === 'mois'),
        x = f[0];
      if (!x)
        return {
          calme: L.length ? c.b.plural(L.length, 'nouvelle') + ' en 10 jours, aucune ne pèse sur ton compte.' : 'Rien de neuf en 10 jours.'
        };
      const g = x.effet,
        bon = g.type === 'evite' || g.v > 0;
      return {
        niveau: bon ? 'bien' : 'info',
        titre: DIT(x.titre),
        phrase: P0(Math.abs(g.v)) + ' par mois ' + (g.type === 'evite' ? 'que tu gardes' : bon ? 'de gagnés' : 'en jeu') + '. ' + DIT(g.t),
        eur: Math.min(100, x.an / 12),
        j: 2,
        sur: 0.8,
        cle: x.id,
        note: x.suite && x.suite.le >= c.M.today ? 'La suite : le ' + dateA(c, x.suite.le) + ', ' + DIT(min1(x.suite.t)) + '.' : '',
        cles: f.slice(0, 4).map((y) => [DIT(y.titre), P0(Math.abs(y.effet.v)), 'par mois']),
        actions: [['Lire la nouvelle', 'fi-ouvrir', 'id', x.id]]
      };
    },
    () => "Rien à rejouer : c'est une lecture. Tes « Pas pour moi » servent à trier la suite."
  );
  veille(
    'source',
    'Une source qui se tait',
    'Chaque chiffre du dehors est lu à plusieurs endroits. Quand une page ne répond plus, les autres prennent le relais.',
    (c) => {
      const T = mesures(c);
      if (!T.length) return VIDE;
      const Q = MES().sante(c.M),
        d = Q.L.find((m) => m.verdict === 'desaccord'),
        g = Q.L.find((m) => m.verdict === 'gardee'),
        m = d || g,
        k = [...new Set(Q.pannes.map((x) => x.x.nom))];
      if (!m)
        return {
          calme: k.length
            ? DIT(k.slice(0, 2).join(' et ')) +
              (k.length > 1 ? ' ne répondent' : ' ne répond') +
              " plus. Aucun chiffre perdu, d'autres ont pris le relais."
            : 'Mes ' + Q.lectures + ' lectures ont toutes une réponse.'
        };
      return {
        niveau: 'attention',
        titre: d ? DIT(d.nom) + ' : deux sources se contredisent' : DIT(g.nom) + ' : plus personne ne répond',
        phrase: d
          ? 'Je garde ' + DIT(MES().ecrire(d)) + " et je cherche qui a raison. Ne décide rien là-dessus pour l'instant."
          : 'Je garde la dernière valeur sûre, ' + DIT(MES().ecrire(g)) + ', et je cherche une autre source.',
        eur: 20,
        j: 3,
        sur: 0.8,
        cle: m.id + m.verdict,
        cles: m.lectures
          .slice(0, 5)
          .map((x) => [
            DIT(x.nom),
            x.v == null ? 'muette' : DIT(MES().ecrire(m, x.v)),
            x.le ? 'lu le ' + c.b.fj(String(x.le).slice(0, 10)) : ''
          ]),
        actions: [['Voir qui dit quoi', 'ms-ouvrir', 'id', m.id]]
      };
    },
    () => 'Rien à rejouer : le journal des sources garde chaque panne et chaque remplacement.'
  );
  veille(
    'calculs',
    'Mes calculs face au dehors',
    "Le SMIC, les livrets, le minimum Syntec et l'impôt écrits dans mes calculs, comparés à ce que disent les sources.",
    (c) => {
      if (!mesures(c).length) return VIDE;
      const L = MES().ecarts(c.M),
        x = L[0];
      if (!x) return {calme: 'Mes calculs utilisent les mêmes chiffres que les sources.'};
      return {
        niveau: 'attention',
        titre: DIT(x.m.nom) + ' : mon calcul est en retard',
        phrase:
          'Les sources disent ' +
          DIT(MES().ecrire(x.m)) +
          ", j'utilise encore " +
          DIT(MES().ecrire(x.m, x.utilise)) +
          ' pour ' +
          DIT(x.ou) +
          '.',
        eur: 30,
        j: 2,
        sur: 0.9,
        cle: x.m.id + x.m.v,
        actions: [['Voir ce chiffre', 'ms-ouvrir', 'id', x.m.id]]
      };
    },
    () => 'Rien à rejouer : la comparaison est refaite à chaque ouverture.'
  );

  /* ---------- tes habitudes, et les bonnes nouvelles ---------- */
  veille(
    'jourcher',
    'Ton jour le plus cher',
    'Ce que tes achats te coûtent en moyenne chaque jour de la semaine, sur les 12 derniers mois.',
    (c) => {
      const T = c.b.semaineType(c.M),
        S = T.moy,
        o = [0, 1, 2, 3, 4, 5, 6].sort((x, y) => S[y] - S[x]),
        moy = S.reduce((x, y) => x + y, 0) / 7,
        wd = c.b.wd(c.M.today),
        dit = 'le ' + c.b.JOURSL[o[0]] + ', ' + P(S[o[0]]) + ' en moyenne';
      if (!T.net || (wd !== o[0] && (wd + 1) % 7 !== o[0]))
        return {calme: "C'est " + dit + (T.net ? '.' : ', mais aucun jour ne se détache vraiment.')};
      return {
        niveau: 'info',
        titre: (wd === o[0] ? "Aujourd'hui, " : 'Demain, ') + c.b.JOURSL[o[0]] + ' : ton jour le plus cher',
        phrase: P(S[o[0]]) + ' en moyenne, contre ' + P(moy) + ' les autres jours confondus.',
        eur: S[o[0]] - moy,
        j: 0,
        sur: 0.5,
        cle: c.M.today,
        actions: [['Voir chaque jour', 'demander', 'q', 'quel jour de la semaine je dépense le plus ?']]
      };
    },
    (c) => {
      const a = c.b.semaineType(c.M).moy,
        z = semaine(c, c.b.addDays(c.M.today, -728), c.b.addDays(c.M.today, -365)),
        t = [0, 1, 2, 3, 4, 5, 6].sort((x, y) => a[y] - a[x])[0],
        r = [0, 1, 2, 3, 4, 5, 6].sort((x, y) => z[y] - z[x]).indexOf(t) + 1;
      return c.j(c.M.months[0] + '-01') > -728
        ? 'Pas encore deux années pleines à comparer.'
        : "L'année d'avant, le " +
            c.b.JOURSL[t] +
            ' était ' +
            (r === 1 ? 'déjà ton jour le plus cher.' : 'ton ' + r + 'e jour le plus cher : cette habitude bouge.');
    }
  );
  function semaine(c, a, z) {
    const S = [0, 0, 0, 0, 0, 0, 0],
      N = [0, 0, 0, 0, 0, 0, 0];
    for (let j = num(a); j <= num(z); j++) N[(j + 4) % 7]++;
    c.X.L.forEach((x) => {
      if (x.date >= a && x.date <= z && c.b.dansLaSemaine(x.k, x.grp)) S[x.wd] -= x.v;
    });
    return S.map((v, k) => v / Math.max(1, N[k]));
  }
  veille(
    'mieux',
    'Un poste qui baisse',
    'Chaque poste au même jour du mois, face à tes 6 derniers mois.',
    (c) => {
      if (c.M.jourVu < 6) return {calme: tropTot(c.M)};
      const L = aujour(c)
        .filter((x) => x.u >= 25 && x.v <= x.u * 0.6)
        .sort((x, y) => y.u - y.v - (x.u - x.v));
      if (!L.length) return {calme: 'Pas de baisse nette ce mois-ci.'};
      const x = L[0];
      return {
        niveau: 'bien',
        titre: e(x.cat) + ' : ' + P0(x.u - x.v) + " de moins que d'habitude",
        phrase:
          P0(x.v) +
          ' au ' +
          c.M.jourVu +
          ' du mois, contre ' +
          P0(x.u) +
          " d'habitude à la même date." +
          (L.length > 1
            ? ' En baisse aussi : ' +
              L.slice(1, 3)
                .map((y) => e(y.cat))
                .join(', ') +
              '.'
            : ''),
        eur: (x.u - x.v) * 0.3,
        j: 4,
        sur: 0.8,
        cle: c.M.cur + x.cat,
        actions: [['Voir ce poste', 'poste', 'c', x.cat]]
      };
    },
    () => "Rien à rejouer : c'est un constat."
  );
  const aujour = (c) => {
    const f = (m, cat) =>
      -c.b.sum(
        (c.X.mois[m] || []).filter(
          (x) => x.cat === cat && (x.k === 'depense' || x.k === 'rembachat') && (x.date.slice(0, 7) < m || +x.date.slice(8) <= c.M.jourVu)
        ),
        (x) => x.v
      );
    return Object.keys(c.X.cats)
      .filter((k) => QUOT().indexOf(k) >= 0 || c.env.some((x) => x.cat === k))
      .map((cat) => ({cat, v: Math.max(0, f(c.M.cur, cat)), u: NEO.habituel(c.M, c.M.cur, (m) => f(m, cat)) || 0}));
  };
  veille(
    'rang',
    'La place de ce mois',
    'Ce que tu as dépensé au même jour, face à tes 12 derniers mois.',
    (c) => {
      if (c.M.jourVu < 6) return {calme: tropTot(c.M)};
      const f = (m) => NEO.bilan((c.X.mois[m] || []).filter((x) => x.date.slice(0, 7) < m || +x.date.slice(8) <= c.M.jourVu)).dep,
        L = c.moisD(12).map(f);
      if (L.length < 6) return {calme: "J'attends 6 mois d'historique."};
      const v = f(c.M.cur),
        r = L.filter((x) => x < v).length + 1,
        t = L.length + 1,
        med = c.b.median(L),
        dit = P0(v) + ' au ' + c.M.jourVu + ', contre ' + P0(med) + " d'habitude à la même date.";
      if (r <= 3)
        return {
          niveau: 'bien',
          titre:
            maj1(c.b.MOISL[+c.M.cur.slice(5) - 1]) +
            ' est ton ' +
            (r === 1 ? 'mois le moins cher' : r + 'e mois le moins cher') +
            ' sur ' +
            t,
          phrase: dit,
          eur: Math.max(0, med - v) * 0.2,
          j: 4,
          sur: 0.9,
          cle: c.M.cur
        };
      if (r >= t - 1)
        return {
          niveau: 'attention',
          titre:
            maj1(c.b.MOISL[+c.M.cur.slice(5) - 1]) +
            ' est ' +
            (r === t ? 'ton mois le plus cher' : 'ton 2e mois le plus cher') +
            ' sur ' +
            t,
          phrase: dit,
          eur: (v - med) * 0.4,
          j: 2,
          sur: 0.8,
          cle: c.M.cur,
          actions: [['Pourquoi ?', 'demander', 'q', "pourquoi ce mois-ci m'a coûté si cher ?"]]
        };
      return {calme: r + 'e mois le moins cher sur ' + t + '. ' + dit};
    },
    () => "Rien à rejouer : c'est un constat."
  );

  /* ---------- trier ---------- */
  const POIDS = {urgent: 3, attention: 1.25, info: 1, bien: 0.5};
  let der = null,
    R = null;
  const masques = () => NEO.ls('neo-masque') || {};
  let W = null; // la ronde en cours
  const partir = (M) => ({M, c: contexte(M), i: 0, tous: [], L: []});
  // ceux qui lisent tes opérations : quand ta banque se tait, « aucun » veut seulement dire « aucun jusque-là »
  const DE_LA_BANQUE =
    /^(depasse|bord|hausse|double|nouveau|annuel|chevauche|frais|rejet|soins|decouvert|ecart|sansdetail|inhabituel|identifier|especes)$/;
  function relever(w) {
    const v = V[w.i++];
    let r;
    try {
      r = v.voir(w.c);
    } catch (x) {
      console.error('veilleur ' + v.id, x);
      r = {calme: "Ce veilleur n'a pas pu travailler aujourd'hui.", panne: true};
    }
    const A = Array.isArray(r) ? r : [r];
    const vu = w.M.vieux && !A[0].panne && DE_LA_BANQUE.test(v.id) && !/ta banque n'a rien envoyé/.test(A[0].calme || '');
    const t = {
      v,
      calme: (A[0].calme || '') + (vu && A[0].calme ? " Vu jusqu'au " + B().fj(w.M.vuLe) + '.' : ''),
      panne: A[0].panne,
      alertes: []
    };
    w.tous.push(t);
    A.filter((x) => x.titre).forEach((x) => {
      x.v = v;
      x.id = v.id + '|' + (x.cle || '');
      x.score = (Math.max(0, x.eur) * x.sur * POIDS[x.niveau]) / (1 + Math.pow(Math.max(0, x.j) / 10, 1.3));
      t.alertes.push(x);
      w.L.push(x);
    });
  }
  function conclure(w) {
    const H = masques(),
      L = w.L;
    L.sort((x, y) => (y.tete || 0) - (x.tete || 0) || (y.niveau === 'urgent') - (x.niveau === 'urgent') || y.score - x.score);
    // une alerte qui raconte la suite d'une autre se lit juste après elle, jamais avant
    L.filter((x) => x.suit).forEach((x) => {
      const i = L.indexOf(x),
        k = L.findIndex((y) => y.v.id === x.suit);
      if (k > i) L.splice(k, 0, L.splice(i, 1)[0]);
    });
    R = {
      c: w.c,
      tous: w.tous,
      toutes: L,
      actifs: L.filter((x) => !H[x.id] && (x.score >= 2.5 || x.niveau === 'urgent')),
      masquees: L.filter((x) => H[x.id])
    };
    der = w.M;
    W = null;
    return R;
  }
  NEO.vigie = () => {
    const M = NEO.M;
    if (der === M && R) return R;
    if (!W || W.M !== M) W = partir(M);
    while (W.i < V.length) relever(W);
    return conclure(W);
  };
  NEO.vigiePrete = () => !!R && der === NEO.M;
  // après le premier dessin : la prévision se règle, puis chaque veilleur passe à son tour, sans jamais bloquer un geste
  NEO.calme.push(function ronde(M) {
    if (M.prev && !M.prev.prete()) {
      M.prev.avancer(12);
      return ronde;
    }
    NEO.meteo.reprendre(); // elle attendait ce réglage, que je l'aie fini ou qu'une autre carte en ait eu besoin avant moi
    if (NEO.vigiePrete()) return ronde.fin();
    if (!W || W.M !== M) {
      W = partir(M);
      return ronde;
    }
    const t0 = performance.now();
    while (W.i < V.length && performance.now() - t0 < 9) relever(W);
    if (W.i < V.length) return ronde;
    conclure(W);
    return ronde.fin();
  });
  NEO.calme[NEO.calme.length - 1].fin = () => {
    pastille();
    NEO.salir('maintenant', 'vigie');
    NEO.vigieFaite.forEach((f) => {
      try {
        f();
      } catch (x) {
        console.error('vigie', x);
      }
    });
  };
  const oublier = () => {
    R = null;
    der = null;
    W = null;
  };
  // un seuil posé, un repère ajouté : le veilleur concerné relit seul, les autres gardent leur réponse
  function relire(eux) {
    const w = {M: NEO.M, c: R.c, i: 0, tous: [], L: []},
      neuf = (x) => w.tous.find((t) => t.v === x.v);
    V.forEach((v, i) => {
      if (!eux(v.id)) return;
      w.i = i;
      relever(w);
      v._m = null;
    });
    conclure({
      M: NEO.M,
      c: R.c,
      tous: R.tous.map((x) => neuf(x) || x),
      L: R.toutes.filter((x) => !neuf(x)).concat(w.L)
    });
  }
  // masquer ou remettre une alerte ne demande aucun calcul : on refait seulement le tri
  const retrier = () => NEO.vigiePrete() && conclure({M: NEO.M, c: R.c, tous: R.tous, L: R.toutes});
  let relit = 0;
  const redire = () => {
    NEO.salir('maintenant', 'vigie');
    clearTimeout(relit);
    relit = setTimeout(pastille, 300);
  };
  NEO.vigieOublier = (id) => {
    if (id && NEO.vigiePrete()) relire((v) => v === id);
    else oublier();
    redire();
  };
  // une étape cochée, une piste écartée : ceux qui lisent tes pistes relisent dès que ton doigt est levé
  const DES_PISTES = /^(manque|creux|engagement|frais|soins|faire|offre|etape|arrivee|levier)$/;
  NEO.vigiePistes = () =>
    NEO.auCalme(() => {
      if (!NEO.vigiePrete()) {
        W = null; // la ronde en cours reprend du début, avec tes pistes d'aujourd'hui
        return;
      }
      R.c.O = window.PISTES.liste(NEO.M, NEO.T);
      relire((v) => DES_PISTES.test(v));
      redire();
    });
  NEO.vigieRejeu = (v) => {
    if (v._r && v._m === NEO.M) return v._r;
    let r;
    try {
      r = v.rejouer ? v.rejouer(NEO.vigie().c) : 'Rien à rejouer.';
    } catch (x) {
      console.error('rejeu ' + v.id, x);
      r = "Le contrôle sur le passé n'a pas marché.";
    }
    v._m = NEO.M;
    return (v._r = typeof r === 'string' ? {phrase: r} : r);
  };

  /* ---------- à l'écran ---------- */
  const ICO = {
      urgent: NEO.IC.alerte,
      attention: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.800v5M12 16h.01"/>',
      info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11.200V16M12 8h.01"/>',
      bien: NEO.IC.ok
    },
    MOT = {urgent: 'Urgent', attention: 'À surveiller', info: 'À savoir', bien: 'Bonne nouvelle'};
  const ligne = (x) =>
    '<button type="button" class="v-ligne v-' +
    x.niveau +
    '" data-act="alerte" data-id="' +
    e(x.id) +
    '"><span class="v-ic">' +
    NEO.svg(ICO[x.niveau], 22) +
    '</span><span class="v-tx"><b>' +
    x.titre +
    '</b><small>' +
    x.phrase +
    '</small></span><span class="n-chev">' +
    NEO.svg(NEO.IC.suite, 16) +
    '</span></button>';
  NEO.vigieListe = (n, L) => '<div class="v-liste">' + (L || NEO.vigie().actifs).slice(0, n).map(ligne).join('') + '</div>';
  let tout = false;
  NEO.module('maintenant', {
    id: 'vigie',
    ordre: 5,
    large: true,
    haut: 380,
    rendre: () => {
      if (!NEO.vigiePrete()) return NEO.attente('À savoir maintenant', 'Mes ' + V.length + ' veilleurs relisent tes comptes.', 380);
      const W = NEO.vigie(),
        L = W.actifs,
        mal = L.filter((x) => x.niveau !== 'bien'),
        bien = L.filter((x) => x.niveau === 'bien'),
        n = tout ? mal.length : 4;
      if (!L.length)
        return NEO.bloc(
          'Rien à signaler',
          'Mes ' + V.length + ' veilleurs ont tout regardé : rien ne demande ton attention.',
          '<button type="button" class="n-lien" data-act="espace" data-v="agent">Voir ce que je surveille</button>'
        );
      return NEO.bloc(
        'À savoir maintenant',
        mal.length ? 'Trié par argent en jeu et par urgence.' : 'Que du bon.',
        '<div class="v-liste">' +
          mal.slice(0, n).map(ligne).join('') +
          '</div>' +
          (mal.length > n
            ? '<button type="button" class="g-suite" data-act="v-tout">Voir ' +
              (mal.length - n > 1 ? 'les ' + (mal.length - n) + ' autres' : 'la dernière') +
              '</button>'
            : '') +
          (bien.length ? '<h3>Et ce qui va bien</h3><div class="v-liste">' + bien.slice(0, 3).map(ligne).join('') + '</div>' : ''),
        {c: 'v-carte'}
      );
    }
  });
  // tous les veilleurs tiennent en dix lignes : un point par veilleur, la ligne s'ouvre
  const GROUPES = [
    ["Jusqu'à la paye", 'manque creux gros retard rythme'],
    ['Tes enveloppes', 'depasse tendance bord'],
    ['Tes abonnements', 'hausse double absent nouveau annuel engagement chevauche'],
    ['La justesse de mes chiffres', 'calculs moteurs'],
    ['Ta banque', 'frais rejet decouvert ancien ecart sansdetail direct'],
    ['Tes opérations', 'inhabituel identifier especes soins'],
    ['Tes dettes et ta paye', 'dette paye'],
    ["Ce qu'il y a à faire", 'faire offre etape arrivee levier notes'],
    ['Le monde autour', 'dehors bientot nouvelle source'],
    ['Tes habitudes', 'epingle jalon jourcher mieux rang']
  ];
  const etatV = (t) =>
    t.panne
      ? 'ko'
      : !t.alertes.length
        ? ''
        : t.alertes.some((x) => x.niveau === 'urgent')
          ? 'ko'
          : t.alertes.every((x) => x.niveau === 'bien')
            ? 'bon'
            : 'on';
  const groupes = () => {
    const W = NEO.vigie(),
      vus = new Set(),
      G = GROUPES.map(([nom, ids]) => ({
        nom,
        L: ids
          .split(' ')
          .map((id) => W.tous.find((t) => t.v.id === id))
          .filter(Boolean)
      }));
    G.forEach((g) => g.L.forEach((t) => vus.add(t.v.id)));
    const R0 = W.tous.filter((t) => !vus.has(t.v.id));
    if (R0.length) G.push({nom: 'Le reste', L: R0});
    return G.filter((g) => g.L.length);
  };
  const detail = (t) =>
    '<details class="v-det" data-v="' +
    t.v.id +
    '"><summary><span class="v-pt ' +
    etatV(t) +
    '"></span><span class="v-tx"><b>' +
    e(t.v.nom) +
    '</b><small>' +
    (t.alertes.length ? t.alertes[0].titre + (t.alertes.length > 1 ? ', et ' + B().plural(t.alertes.length - 1, 'autre') : '') : t.calme) +
    '</small></span>' +
    NEO.svg('<path d="M7 10l5 5 5-5"/>', 18) +
    '</summary><div class="v-plus"></div></details>';
  // « 21 choses à savoir : 1 urgente, 3 à surveiller, 3 bonnes nouvelles »
  const compteDit = (A) => {
    const nb = (k) => A.filter((x) => x.niveau === k).length,
      u = nb('urgent'),
      a = nb('attention'),
      g = nb('bien'),
      D = [
        u ? u + (u > 1 ? ' urgentes' : ' urgente') : '',
        a ? a + ' à surveiller' : '',
        g ? B().plural(g, 'bonne nouvelle', 'bonnes nouvelles') : ''
      ].filter(Boolean);
    return B().plural(A.length, 'chose') + ' à savoir' + (D.length ? ' : ' + D.join(', ') : '');
  };
  NEO.module('agent', {
    id: 'veilleurs',
    ordre: 20,
    large: true,
    haut: 600,
    rendre: () => {
      const W = NEO.vigie(),
        n = W.toutes.length;
      return NEO.bloc(
        'Ce que je surveille',
        V.length + ' veilleurs, relancés à chaque nouvelle opération. ' + (n ? compteDit(W.toutes) + '.' : 'Rien à signaler.'),
        '<div class="v-grs">' +
          groupes()
            .map((g, k) => {
              const A = [].concat(...g.L.map((t) => t.alertes)).sort((x, y) => y.score - x.score);
              return (
                '<button type="button" class="v-gr" data-act="v-groupe" data-k="' +
                k +
                '"><span class="v-tx"><b>' +
                g.nom +
                '</b><small>' +
                (A.length ? A[0].titre + (A.length > 1 ? ', et ' + B().plural(A.length - 1, 'autre') : '') : 'Rien à signaler') +
                '</small></span><span class="v-pts" role="img" aria-label="' +
                B().plural(g.L.length, 'veilleur') +
                ', ' +
                (A.length ? compteDit(A) : 'rien à signaler') +
                '">' +
                g.L.map((t) => '<i class="' + etatV(t) + '"></i>').join('') +
                '</span></button>'
              );
            })
            .join('') +
          '</div>' +
          (W.masquees.length
            ? '<button type="button" class="n-lien" data-act="v-remettre">Remettre ' +
              (W.masquees.length > 1 ? 'les ' + W.masquees.length + ' choses masquées' : 'la chose masquée') +
              '</button>'
            : '')
      );
    }
  });
  document.addEventListener(
    'toggle',
    (ev) => {
      const d = ev.target;
      if (!d.classList || !d.classList.contains('v-det') || !d.open) return;
      const t = NEO.vigie().tous.find((x) => x.v.id === d.dataset.v),
        p = d.querySelector('.v-plus');
      if (!t || p.firstChild) return;
      const r = NEO.vigieRejeu(t.v);
      p.innerHTML =
        '<p>' +
        e(t.v.quoi) +
        '</p>' +
        (r.n
          ? '<div class="v-jauge" role="img" aria-label="' +
            Math.round((r.ok / r.n) * 100) +
            ' % juste"><i style="width:' +
            ((r.ok / r.n) * 100).toFixed(0) +
            '%"></i></div>'
          : '') +
        '<p class="n-note">' +
        r.phrase +
        '</p>' +
        (t.alertes.length ? '<div class="v-liste">' + t.alertes.map(ligne).join('') + '</div>' : '');
    },
    true
  );
  NEO.ficheVigie = (id) => {
    const x = NEO.vigie().toutes.find((y) => y.id === id);
    if (!x) return;
    const r = NEO.vigieRejeu(x.v),
      G = x.ligne ? {t: 'ligne', i0: x.ligne[0], i1: x.ligne[1], sel: x.ligne[2]} : x.rangs ? {t: 'rang', L: x.rangs} : null;
    NEO.feuille({
      titre: x.titre,
      classe: 'v-fiche v-' + x.niveau,
      html:
        '<p class="v-mot">' +
        NEO.svg(ICO[x.niveau], 20) +
        '<span>' +
        MOT[x.niveau] +
        '</span></p><p class="v-phrase">' +
        x.phrase +
        '</p>' +
        (x.note ? '<div class="d-notes"><p>' + x.note + '</p></div>' : '') +
        (G ? NEO.graphe(G) : '') +
        (x.cles ? NEO.cles(x.cles.map((k) => [k[0], k[1], k[2] || '', k[3] || ''])) : '') +
        (x.actions || x.lien
          ? '<div class="d-boutons">' +
            (x.actions || [])
              .map(
                (a, k) =>
                  '<button type="button" class="d-bt' +
                  (k ? '' : ' fort') +
                  '" data-act="' +
                  a[1] +
                  '" data-' +
                  a[2] +
                  '="' +
                  e(a[3]) +
                  '">' +
                  a[0] +
                  '</button>'
              )
              .join('') +
            (x.lien ? '<a class="d-bt" href="' + e(x.lien) + '" target="_blank" rel="noopener">Lire la source</a>' : '') +
            '</div>'
          : '') +
        (x.due && x.due.length > 1
          ? '<h3>Dans les 10 jours</h3><div class="n-liste">' + x.due.map((y) => NEO.ligneDue(y.o, y.i, 1)).join('') + '</div>'
          : '') +
        (x.ops && x.ops.length
          ? '<h3>' +
            (x.ops.length > 1 ? 'Les opérations' : "L'opération") +
            '</h3><div class="n-liste">' +
            x.ops
              .slice(0, 12)
              .map((y) => NEO.ligneOp(y.o, {date: 1}))
              .join('') +
            '</div>'
          : '') +
        '<h3>D\'où vient cette alerte</h3><p class="n-note">' +
        e(x.v.quoi) +
        '</p>' +
        (r.n
          ? '<div class="v-jauge" role="img" aria-label="' +
            Math.round((r.ok / r.n) * 100) +
            ' % juste"><i style="width:' +
            ((r.ok / r.n) * 100).toFixed(0) +
            '%"></i></div>'
          : '') +
        '<p class="n-note">' +
        r.phrase +
        '</p><button type="button" class="n-lien v-cacher" data-act="v-masquer" data-id="' +
        e(x.id) +
        '">Ne plus me montrer celle-ci</button>'
    });
  };
  Object.assign(NEO.ACTES, {
    'v-groupe': (b) => {
      const g = groupes()[+b.dataset.k];
      if (g)
        NEO.feuille({
          titre: g.nom,
          id: 'v-groupe-' + b.dataset.k,
          html:
            '<p class="n-note">Ouvre un veilleur pour voir ce qu\'il regarde et s\'il a eu raison par le passé.</p><div class="v-dets">' +
            g.L.map(detail).join('') +
            '</div>'
        });
    },
    alerte: (b) => NEO.ficheVigie(b.dataset.id),
    'v-tout': () => {
      tout = true;
      NEO.salir('maintenant');
    },
    vabo: (b) => NEO.ficheAbonnement(NEO.M.fixes[+b.dataset.k]),
    'v-masquer': (b) => {
      const H = masques();
      H[b.dataset.id] = NEO.M.today;
      const K = Object.keys(H);
      if (K.length > 80) K.slice(0, K.length - 80).forEach((k) => delete H[k]);
      NEO.ls('neo-masque', H);
      retrier();
      NEO.fermer(() => {
        NEO.salir();
        pastille();
        B().toast('Masquée. Tu la retrouves dans Agent, « Ce que je surveille ».');
      });
    },
    'v-remettre': () => {
      NEO.ls('neo-masque', {});
      retrier();
      NEO.salir();
      pastille();
    }
  });
  /* ---------- la pastille sous le grand chiffre ---------- */
  // la première alerte, gardée avec les données qui l'ont fait naître : elle revient tout de suite à l'ouverture suivante
  const cleP = () => [NEO.M.today, NEO.M.D.generated_at, NEO.M.solde, (NEO.M.D.events || []).length].join('|');
  function pastille() {
    const p = document.getElementById('n-vigie');
    if (!p) return;
    let x;
    if (NEO.vigiePrete()) {
      const y = NEO.vigie().actifs[0];
      x = y ? {id: y.id, niveau: y.niveau, titre: y.titre} : null;
      NEO.ls('neo-vigie', {cle: cleP(), x});
    } else {
      const g = NEO.ls('neo-vigie');
      if (g && g.cle === cleP()) x = g.x;
      else if (p.dataset.id && p.dataset.vide === '')
        return; // la précédente reste le temps de la ronde
      else x = {id: '', niveau: 'info', titre: 'Je relis tes comptes…'};
    }
    p.dataset.vide = x ? '' : '1';
    if (!x) {
      p.hidden = true;
      return;
    }
    p.className = 'v-past v-' + x.niveau;
    p.dataset.id = x.id;
    // sur un écran court, « avant ta paye » s'efface : la ligne juste au-dessus le dit déjà
    p.innerHTML =
      NEO.svg(ICO[x.niveau], 20) +
      '<span>' +
      x.titre.replace(/ avant ta paye$/, '<i class="v-fin">$&</i>') +
      '</span>' +
      NEO.svg(NEO.IC.suite, 15);
    p.hidden = !!window.HORIZON && Math.round(window.HORIZON.S.ct != null ? window.HORIZON.S.ct : window.HORIZON.S.c) !== NEO.T.auj;
    if (window.HORIZON) window.HORIZON.S.zt = null;
  }
  NEO.apres.push(() => pastille());
})();
