'use strict';
/* Prouve-le : chaque chiffre s'ouvre et montre de quoi il est fait, jusqu'à l'opération lue sur ton relevé.
   Un nœud = {nom, v, u, op ('+' ou '÷'), L: [termes], ops, source, sur}. Un terme = {nom, v, sous, f: () => nœud, act}.
   À chaque étage, la page refait l'addition devant toi, en centimes : si elle ne tombe pas juste, elle l'écrit en rouge. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    c = (v) => Math.round(v * 100),
    $ = (id) => document.getElementById(id);
  const net = (s) =>
      String(s || '')
        .replace(/\s*\([^)]*\)/g, '')
        .trim(),
    jr = (n) => (n % 1 ? String(n).replace('.', ',') + ' jours' : B().plural(n, 'jour')),
    nbo = (n) => B().plural(n, 'opération');
  const LU = 'lu',
    CALC = 'calculé',
    PREVU = 'prévu',
    SUR = {
      lu: ['Lu', 'écrit noir sur blanc sur ton relevé ou dans un mail de ta banque'],
      'calculé': ['Calculé', 'une addition ou une division, refaite sur ton appareil'],
      'prévu': ['Prévu', "ce n'est pas encore arrivé : ça peut bouger"]
    };
  const F = {}; // id → nœud

  /* ---------- d'où vient chaque chiffre ---------- */
  const mois = (m) => B().fml(m),
    date = (d) => B().fj(String(d).slice(0, 10));

  function parPoste(ops, titre, extra) {
    // des opérations → un étage par poste
    const b = B(),
      G = {};
    ops.forEach((o) => {
      (G[o.cat] = G[o.cat] || []).push(o);
    });
    const K = Object.keys(G)
      .map((k) => ({k, L: G[k], v: b.r2(b.sum(G[k], (o) => o.montant))}))
      .sort((x, y) => x.v - y.v);
    return Object.assign(
      {
        nom: titre,
        v: b.r2(b.sum(ops, (o) => o.montant)),
        op: '+',
        sur: LU,
        L: K.map((x) => ({
          nom: x.k,
          v: x.v,
          sous: nbo(x.L.length),
          f: () => ({
            nom: x.k,
            v: x.v,
            op: '+',
            sur: LU,
            ops: x.L.slice().reverse(),
            source: 'Chaque ligne garde le libellé exact de ta banque : touche-la pour le voir.'
          })
        }))
      },
      extra || {}
    );
  }
  F.parJour = () => {
    const M = NEO.M,
      D = M.fdm;
    return {
      nom: 'Tu peux dépenser, par jour',
      v: D.parJour,
      op: '÷',
      sur: CALC,
      L: [
        {nom: 'Ce qui te reste', v: D.reste, sous: M.payJusqua, f: F.reste},
        {
          nom: 'Jours à tenir',
          v: D.jours,
          u: 'j',
          sous:
            (M.vieux ? 'du ' + date(M.vuLe) + ', dernier jour connu, au ' : "d'aujourd'hui au ") +
            date(B().addDays(M.payTient, -1)) +
            ' compris'
        }
      ],
      source: M.vieux
        ? M.muet.replace(/^t/, 'T') + ' : ce chiffre est celui de ce jour-là.'
        : M.payJour
          ? "Ta paye est attendue aujourd'hui : tant que je ne la vois pas, je compte jusqu'à demain."
          : M.payAttendue
            ? 'Ta paye devait arriver le ' + date(M.payPrevue) + " : tant qu'elle n'est pas là, je compte trois jours de plus."
            : 'Ta paye arrive ' + M.payQuand + ' (jamais un week-end) : je prends la date la plus tardive.'
    };
  };
  F.reste = () => {
    const M = NEO.M,
      D = M.fdm;
    return {
      nom: "Ce qui te reste jusqu'à la paye",
      v: D.reste,
      op: '+',
      sur: CALC,
      L: [
        {nom: 'Ce que tu as', v: M.solde, sous: dOu(M), f: F.solde},
        {
          nom: 'Déjà promis',
          v: -D.tot,
          sous: D.list.length ? B().plural(D.list.length, 'paiement') + ' avant la paye' : 'rien avant la paye',
          f: D.list.length ? F.promis : null
        }
      ]
    };
  };
  F.promis = () => {
    const M = NEO.M,
      T = NEO.T;
    return {
      nom: 'Ce qui doit sortir avant la paye',
      v: -M.fdm.tot,
      op: '+',
      sur: PREVU,
      L: M.fdm.list.map((o) => ({
        nom: net(o.label),
        v: -o.montant,
        sous: o.retard ? e(o.note || '') : date(o.date) + (o.type === 'fixe' ? ', prélèvement habituel' : ', échéance notée'),
        act: () => NEO.ficheEcheance(o, T.idx(String(o.date).slice(0, 10)))
      })),
      source: "Tes prélèvements qui reviennent chaque mois, et les échéances que tu m'as données."
    };
  };
  // ta banque dit-elle un autre chiffre que ce que tu as vraiment ?
  const autre = () => {
    const M = NEO.M,
      A = M.audit;
    return !!(A && A.explique && Math.abs(A.banque - M.solde) > 0.004);
  };
  // le solde de ta banque, puis ce qu'elle n'a pas encore retiré : les deux chiffres que tu peux comparer toi-même
  const dOu = (M) => {
    if (!autre()) return "aujourd'hui";
    const A = M.audit,
      d = B().r2(A.banque - M.solde);
    return d > 0 ? P(A.banque) + " d'après ta banque, moins " + P(d) + ' pas encore débités' : B().banqueDit(M, P);
  };
  const ceQue = (M) => (M.vieux ? 'Ce que tu avais' : 'Ce que tu as');
  F.solde = () => {
    const M = NEO.M,
      b = B(),
      A = M.audit;
    if (!A || !A.explique)
      return {
        nom: ceQue(M),
        v: M.solde,
        op: '+',
        sur: LU,
        L: [
          {
            nom: 'Dernier solde donné par ta banque',
            v: b.r2(M.solde + (M.provisoire || 0)),
            sous: M.soldeDate ? 'le ' + date(M.soldeDate) : ''
          }
        ].concat(M.provisoire ? [{nom: 'Dépenses que tu as saisies', v: -M.provisoire, sous: 'pas encore vues par la banque'}] : []),
        source: "Ta banque ne m'a pas encore permis de tout recalculer."
      };
    // des paiements pas encore débités : je pars du chiffre de ta banque, le calcul depuis son export vient après
    return autre() ? Object.assign(F.banque(), {plus: ["Refaire le calcul depuis l'export de ta banque", F.releve]}) : F.releve();
  };
  F.releve = () => {
    const M = NEO.M,
      b = B(),
      A = M.audit,
      L = M.ops.filter((o) => o.mois > A.baseMois);
    return {
      nom: ceQue(M),
      v: M.solde,
      op: '+',
      sur: CALC,
      L: [
        {nom: 'Fin ' + mois(A.baseMois), v: A.base, sous: 'export de ta banque'},
        {
          nom: nbo(L.length) + ' depuis',
          v: b.r2(b.sum(L, (o) => o.montant)),
          sous: 'tout ce qui est entré et sorti',
          f: () => parPoste(L, nbo(L.length) + ' depuis fin ' + mois(A.baseMois))
        }
      ],
      source:
        maj(b.banqueDit(M, P)) +
        ' au ' +
        date(A.date) +
        '.' +
        (autre() ? " La différence vient de paiements qu'elle n'a pas encore débités." : '')
    };
  };
  F.banque = () => {
    const M = NEO.M,
      b = B(),
      A = M.audit,
      L = (A && A.attente) || [],
      d = b.r2(M.solde - A.banque),
      t = b.r2(b.sum(L, (x) => b.n(x.montant))),
      prov = b.r2(-(M.provisoire || 0));
    const R = [{nom: 'Solde donné par ta banque', v: A.banque, sous: 'le ' + date(A.date)}].concat(
      L.map((x) => ({nom: net(x.libelle), v: b.n(x.montant), sous: date(x.date) + ', pas encore débité'}))
    );
    if (Math.abs(prov) > 0.004) R.push({nom: 'Dépenses que tu as dites', v: prov, sous: 'en attente de la banque'});
    const re = b.r2(d - t - (Math.abs(prov) > 0.004 ? prov : 0));
    if (Math.abs(re) > 0.004) R.push({nom: 'Autres paiements en attente', v: re, sous: 'écart restant'});
    return {
      nom: 'De ta banque à ton vrai solde',
      v: M.solde,
      op: '+',
      sur: CALC,
      L: R,
      source:
        'Ta banque met 1 à 3 jours à débiter un paiement par carte. Moi je le compte tout de suite.' +
        (/^ton appli/.test(b.banqueDit(M)) ? '' : ' Ton appli peut en avoir déjà retiré une partie.')
    };
  };
  // n'importe quel jour, passé ou futur
  F.jour = (i) => {
    const T = NEO.T,
      M = NEO.M,
      b = B(),
      d = T.date(i),
      m = d.slice(0, 7);
    if (i === T.auj) return M.fdm.reste >= 0 ? F.parJour() : F.reste();
    if (i < T.auj) {
      const p = b.prevM(m),
        i0 = T.idx(m + '-01'),
        L = [],
        clos = (x) => (M.D.historique || []).some((h) => h.mois === x && h.solde_fin != null), // ta banque a donné ce mois en entier
        bq = b.banqueLe(M, d);
      for (let k = i0; k <= i; k++) (T.ops[k] || []).forEach((o) => L.push(o));
      const s = b.r2(b.sum(L, (o) => o.montant));
      return {
        nom: 'Ce que tu avais le ' + date(d) + ' ' + d.slice(0, 4) + ' au soir',
        v: T.A[i],
        op: '+',
        sur: CALC,
        L: [
          {
            nom: p < M.months[0] ? 'Au départ de tes relevés' : 'Fin ' + mois(p),
            v: b.r2(T.A[i] - s) === b.r2(i0 > 0 ? T.A[i0 - 1] : T.A[i] - s) ? b.r2(T.A[i] - s) : T.A[i0 - 1],
            sous: p < M.months[0] || clos(p) ? 'export de ta banque' : 'refait depuis tes opérations'
          },
          {
            nom: L.length ? nbo(L.length) + (+d.slice(8) === 1 ? ' le 1er' : ' du 1er au ' + +d.slice(8)) : 'Aucune opération',
            v: s,
            sous: 'entrées et sorties',
            f: L.length ? () => parPoste(L, nbo(L.length) + ' en ' + mois(m)) : null
          }
        ],
        source:
          (clos(m) ? "L'export de ta banque pour " + mois(m) : 'Les alertes de ta banque, et ce que tu notes') +
          ". Chaque achat est compté le jour où tu l'as fait." +
          (bq && Math.abs(bq.v - T.A[i]) > 0.004
            ? ' ' + maj(bq.dit) + ' ' + P(bq.v) + ' : une carte est débitée un à trois jours après.'
            : '')
      };
    }
    const O = [],
      S = [];
    for (let k = T.auj + 1; k <= i; k++) (T.obl[k] || []).forEach((o) => (o.type === 'paye' ? S : O).push(Object.assign({i: k}, o)));
    const vS = b.r2(-b.sum(S, (o) => o.montant)),
      vO = b.r2(-b.sum(O, (o) => o.montant)),
      vie = b.r2(T.A[i] - M.solde - vS - vO),
      nj = i - T.auj,
      L = [{nom: M.vieux ? 'Ce que tu avais le ' + date(M.vuLe) : "Ce que tu as aujourd'hui", v: M.solde, f: F.solde}];
    if (S.length)
      L.push({
        nom: b.plural(S.length, 'paye'),
        v: vS,
        sous:
          S.length > 1 ? "jusqu'au " + date(T.date(S[S.length - 1].i)) + ' ' + T.date(S[S.length - 1].i).slice(0, 4) : date(T.date(S[0].i)),
        f: () =>
          groupes(
            S,
            b.plural(S.length, 'paye'),
            -1,
            "D'après ton contrat, puis des hypothèses écrites dans ton profil : elles changent quand ton contrat change."
          )
      });
    if (O.length)
      L.push({
        nom: b.plural(O.length, 'paiement') + ' prévu' + (O.length > 1 ? 's' : ''),
        v: vO,
        sous: 'prélèvements, dettes, échéances',
        f: () => groupes(O, "Ce qui doit sortir d'ici là", -1, 'Tes prélèvements habituels et les échéances connues.')
      });
    L.push({
      nom: 'Vie courante',
      v: vie,
      sous: (nj > 0 ? P(-vie / nj) + ' par jour sur ' + jr(nj) : '') + (i < T.paye ? ', ' + e(M.fdm.scen[0].nom) : ', tes enveloppes')
    });
    return {
      nom: 'Prévu le ' + date(d) + ' ' + d.slice(0, 4),
      v: T.A[i],
      op: '+',
      sur: PREVU,
      L,
      source: 'À ton rythme actuel, ce serait ' + P(T.Bas[i]) + '. Plus la date est loin, plus ça peut bouger.'
    };
  };
  function groupes(L, nom, s, source) {
    // une longue liste de paiements : par année, puis ligne à ligne
    const b = B(),
      T = NEO.T,
      li = (o) => ({
        nom: net(o.label),
        v: b.r2(s * o.montant),
        sous: date(T.date(o.i)) + ' ' + T.date(o.i).slice(0, 4),
        act: () => NEO.ficheEcheance(o, o.i)
      }),
      G = {};
    if (L.length <= 14) return {nom, v: b.r2(b.sum(L, (o) => s * o.montant)), op: '+', sur: PREVU, L: L.map(li), source};
    const an = T.date(L[0].i).slice(0, 4) !== T.date(L[L.length - 1].i).slice(0, 4) && L.length > 40;
    L.forEach((o) => {
      const d = T.date(o.i),
        k = an ? d.slice(0, 4) : d.slice(0, 7);
      (G[k] = G[k] || []).push(o);
    });
    return {
      nom,
      v: b.r2(b.sum(L, (o) => s * o.montant)),
      op: '+',
      sur: PREVU,
      source,
      L: Object.keys(G)
        .sort()
        .map((k) => {
          const v = b.r2(b.sum(G[k], (o) => s * o.montant)),
            t = an ? 'En ' + k : mois(k).replace(/^./, (x) => x.toUpperCase());
          return {nom: t, v, sous: b.plural(G[k].length, 'ligne'), f: () => groupes(G[k], t, s, source)};
        })
    };
  }
  F.scen = () => {
    const M = NEO.M,
      S = [M.fdm.hab].concat(M.fdm.scen.filter((s) => s !== M.fdm.hab));
    return {
      nom: "Ce qu'il te restera à la paye",
      v: S[0].soldePaye,
      op: '+',
      sur: PREVU,
      choix: S.map((s) => ({
        nom: s.nom,
        v: s.soldePaye,
        neud: () => ({
          v: s.soldePaye,
          L: [
            {nom: 'Ce qui te reste', v: M.fdm.reste, f: F.reste},
            {nom: "Tes dépenses d'ici là", v: -s.conso, sous: P(s.parJour) + ' par jour pendant ' + jr(M.fdm.jours), f: () => rythme(s)}
          ]
        })
      }))
    };
  };
  // « comme d'habitude » : la dépense du milieu sur les moments semblables, chacun ouvert sur ses vraies opérations
  function habitude(s) {
    const M = NEO.M,
      b = B(),
      P0 = M.prev,
      J = M.fdm.jours,
      v = b.r2(P0.mediane(J));
    const nj = (u) => {
      const d = P0.date(u);
      return b.fj(d) + ' ' + d.slice(0, 4);
    };
    const L = P0.departs(P0.auj, J, P0.jumeaux)
        .map((u) => ({u, v: P0.ecart(u, J)}))
        .sort((x, y) => x.v - y.v),
      mi = L.length / 2;
    const suite = (x) => {
      const a = P0.date(x.u + 1),
        z = P0.date(x.u + J),
        n = envers(
          parPoste(
            M.ops.filter((o) => o.date >= a && o.date <= z && (o.k === 'depense' || o.k === 'rembachat')),
            'Après le ' + nj(x.u) + ', ' + jr(J)
          ),
          'Tes vraies opérations de ces jours-là. Les prélèvements que je connaissais déjà sont retirés : je les compte à part, à leur date.'
        );
      const connu = b.r2(n.v - b.r2(x.v));
      if (Math.abs(connu) >= 0.01) {
        n.L = n.L.concat([{nom: 'Prélèvements déjà connus', v: -connu, sous: 'comptés à part, à leur date'}]);
        n.v = b.r2(x.v);
      }
      return n;
    };
    const milieu = () => ({
      nom: 'La dépense du milieu',
      v,
      op: 'milieu',
      rangs: L.map((x) => x.v),
      sur: CALC,
      L: L.slice(Math.max(0, Math.floor(mi) - 5), Math.ceil(mi) + 5).map((x) => ({
        nom: 'Après le ' + nj(x.u),
        v: b.r2(x.v),
        sous: jr(J),
        f: () => suite(x)
      })),
      source:
        'Les ' +
        L.length +
        ' moments vont de ' +
        P(L[0].v) +
        ' à ' +
        P(L[L.length - 1].v) +
        '. Voici les dix du milieu : touche un moment pour voir ses vraies opérations.'
    });
    return {
      nom: "Ta dépense par jour, comme d'habitude",
      v: s.parJour,
      op: '÷',
      sur: PREVU,
      L: [
        {nom: 'Sur ' + jr(J), v, sous: 'le milieu de ' + L.length + ' moments de ton passé', f: milieu},
        {nom: 'Jours', v: J, u: 'j'}
      ],
      source:
        "Les moments de ton passé qui ressemblent à aujourd'hui, plus tes 60 derniers jours. Tout est compté, même les imprévus et les achats en ligne."
    };
  }
  // tes enveloppes, ramenées au jour
  function enveloppes(s) {
    const M = NEO.M,
      b = B(),
      L = (M.D.enveloppes || []).filter((x) => x.type === 'variable');
    return {
      nom: 'Tes enveloppes, par jour',
      v: s.parJour,
      op: '÷',
      sur: CALC,
      L: [
        {
          nom: 'Tes enveloppes, pour un mois',
          v: s.base,
          sous: b.plural(L.length, 'enveloppe'),
          f: () => ({
            nom: 'Tes enveloppes, pour un mois',
            v: s.base,
            op: '+',
            sur: CALC,
            L: L.map((x) => ({nom: x.categorie, v: b.n(x.budget)})).sort((x, y) => y.v - x.v),
            source: 'Les sommes que tu te donnes chaque mois, poste par poste.'
          })
        },
        {nom: 'Un mois moyen', v: 30.4375, u: 'j'}
      ],
      source: "Si tu ne dépenses que ce que prévoient tes enveloppes, chaque jour d'ici la paye."
    };
  }
  function rythme(s) {
    if (s.id === 'hab') return habitude(s);
    if (s.id === 'env') return enveloppes(s);
    const M = NEO.M,
      b = B(),
      q = (o) => (o.k === 'depense' || o.k === 'rembachat') && b.groupOf(o.cat).nom !== 'Charges fixes',
      d60 = b.addDays(M.connuLe, -60),
      L = M.ops.filter((o) => q(o) && (s.id === '60' ? o.date > d60 && o.date <= M.connuLe : o.mois === s.m)),
      nj = s.id === '60' ? 60 : s.jours,
      t = b.r2(-b.sum(L, (o) => o.montant));
    return {
      nom: 'Ta dépense par jour ' + s.nom,
      v: s.parJour,
      op: '÷',
      sur: CALC,
      L: [
        {
          nom: 'Tout ce que tu as dépensé, sans tes charges fixes',
          v: t,
          sous: nbo(L.length),
          f: () => parPoste(L, 'Dépensé, sans tes charges fixes')
        },
        {nom: 'Jours', v: nj, u: 'j'}
      ],
      source: 'Tout est compté, même les imprévus, comme pour ton rythme habituel. Tes projets et tes dettes sont à part.'
    };
  }
  F.depMois = (m) => {
    const M = NEO.M;
    m = m || M.cur;
    const L = M.ops.filter((o) => o.mois === m && (o.k === 'depense' || o.k === 'rembachat')),
      n = parPoste(L, 'Dépensé en ' + mois(m));
    return envers(n, 'Sans les projets ni les dettes rendues, qui sont comptés à part.');
  };
  function envers(n, source) {
    const b = B();
    n.v = b.r2(-n.v);
    n.L.forEach((x) => {
      x.v = b.r2(-x.v);
      const f = x.f;
      x.f = () => {
        const y = f();
        y.v = b.r2(-y.v);
        y.neg = true;
        return y;
      };
    });
    n.source = source;
    return n;
  } // une dépense se lit en positif
  const jusque = (i, f) => {
    const T = NEO.T,
      i0 = T.idx(T.date(i).slice(0, 7) + '-01'),
      L = [];
    for (let k = i0; k <= i; k++)
      (T.ops[k] || []).forEach((o) => {
        if (f(o)) L.push(o);
      });
    return L;
  };
  F.depuis = (i) => {
    const T = NEO.T,
      d = T.date(i),
      L = jusque(i, (o) => o.k === 'depense' || o.k === 'rembachat');
    return envers(
      parPoste(L, 'Dépensé ' + B().duAu(d.slice(0, 8) + '01', d) + ' ' + d.slice(0, 4)),
      'Sans les projets ni les dettes rendues, qui sont comptés à part.'
    );
  };
  F.sept = (i) => {
    const S7 = NEO.sept(i),
      F0 = NEO.M.fdm;
    return envers(
      parPoste(S7.L, 'Dépensé du ' + date(NEO.T.date(Math.max(0, i - 6))) + ' au ' + date(NEO.T.date(i))),
      'Sans les prélèvements, les projets ni les dettes rendues.' +
        (F0.hab.id === 'hab' ? " D'habitude, sept jours te coûtent " + P(F0.hab.parJour * 7) + ', la médiane de ma prévision.' : '')
    );
  };
  F.gagne = (i) => {
    const T = NEO.T,
      d = T.date(i),
      L = jusque(i, (o) => o.k === 'revenu');
    return L.length
      ? parPoste(L, 'Gagné ' + B().duAu(d.slice(0, 8) + '01', d) + ' ' + d.slice(0, 4), {
          source: "Salaire, aides et chèques encaissés. L'argent prêté et les virements entre tes comptes n'en font pas partie."
        })
      : null;
  };
  F.sorti = (i) => {
    const T = NEO.T,
      d = T.date(i),
      L = (T.ops[i] || []).filter((o) => o.montant < 0 && o.k !== 'epargne_out');
    return L.length
      ? {
          nom: 'Sorti le ' + date(d) + ' ' + d.slice(0, 4),
          v: B().r2(-B().sum(L, (o) => o.montant)),
          op: '+',
          sur: LU,
          neg: true,
          ops: L.slice().reverse()
        }
      : null;
  };
  F.cat = (cat, m) => {
    const M = NEO.M,
      b = B();
    m = m || M.cur;
    const L = M.ops.filter((o) => o.mois === m && o.cat === cat && (o.k === 'depense' || o.k === 'rembachat'));
    return {nom: cat + ' en ' + mois(m), v: b.r2(-b.sum(L, (o) => o.montant)), op: '+', sur: LU, neg: true, ops: L.slice().reverse()};
  };
  F.paye = (m) => {
    const M = NEO.M,
      b = B();
    m = m || M.payMois;
    const r = (M.profil.revenus || []).find((x) => String(x.du) <= m && m <= String(x.au || '9999-12')),
      v = M.salaireMois(m);
    const nom = m === M.payMois ? 'Ta prochaine paye' : 'Ta paye ' + B().deM(m);
    if (!r || !r.brut)
      return {
        nom,
        v,
        op: '+',
        sur: PREVU,
        L: [{nom: 'Net supposé', v}],
        source: m >= M.traj.hireM ? 'Hypothèse de salaire après ton embauche, écrite dans ton profil.' : "D'après ta dernière paye."
      };
    return {
      nom,
      v,
      op: '+',
      sur: PREVU,
      L: [
        {nom: 'Brut', v: b.n(r.brut), sous: e(net(r.base || ''))},
        {
          nom: 'Cotisations estimées',
          v: b.r2(v + b.n(r.resto) - b.n(r.brut)),
          sous: 'environ ' + Math.round((1 - (v + b.n(r.resto)) / b.n(r.brut)) * 1000) / 10 + ' % du brut'
        },
        r.resto ? {nom: 'Ta part de la carte resto', v: -b.n(r.resto), sous: 'elle te rend plus que ça en repas remboursés'} : null
      ].filter(Boolean),
      source: maj(e(net(r.statut || ''))) + '.'
    };
  };
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    e2 = (s) => net(s);
  F.dettes = (i) => {
    const b = B(),
      T = NEO.T;
    if (i != null && i > T.auj) {
      const d = T.date(i),
        R = b
          .dues(NEO.M, 'dette')
          .filter((x) => x.d > d)
          .map((x) => x.e);
      return R.length
        ? {
            nom: 'Encore à rendre après le ' + date(d) + ' ' + d.slice(0, 4),
            v: b.r2(b.sum(R, (x) => b.n(x.montant))),
            op: '+',
            sur: PREVU,
            L: R.map((x) => ({
              nom: e2(x.beneficiaire || 'À rendre'),
              v: b.n(x.montant),
              sous: date(x.date) + ' ' + String(x.date).slice(0, 4)
            }))
          }
        : null;
    }
    const D = NEO.M.dettes,
      L = D.list.filter((x) => x.reste > 0);
    return {
      nom: 'Ce que tu dois',
      v: D.reste,
      op: '+',
      sur: LU,
      L: L.map((x) => ({
        nom: x.nom,
        v: x.reste,
        sous: b.plural((x.prochaines || []).length, 'versement') + ' à venir',
        f:
          x.prochaines && x.prochaines.length
            ? () => ({
                nom: 'À rendre à ' + x.nom,
                v: x.reste,
                op: '+',
                sur: PREVU,
                L: x.prochaines.map((y) => ({
                  nom: date(y.date) + ' ' + String(y.date).slice(0, 4),
                  v: b.n(y.montant),
                  sous: e(net(y.objet || '')) + (String(y.date).slice(0, 10) <= NEO.M.today ? ', pas encore passé' : '')
                }))
              })
            : null
      }))
    };
  };
  F.fin2034 = () => F.jour(NEO.T.N - 1);

  /* ---------- à l'écran : une équation par étage ---------- */
  let E = []; // étages ouverts : [{n, k (terme choisi), x (choix)}]
  const vaut = (t) => (t.u === 'j' ? jr(t.v) : P(t.v)),
    signe = (v) => (v < 0 ? '−' : '+'),
    nu = (v) => (v < 0 ? P(-v) : P(v));
  function verifier(n) {
    // l'addition refaite, en centimes
    if (n.op === '÷') {
      const q = n.L[0].v / n.L[1].v;
      return {ok: Math.abs(q - n.v) < 0.00501, dit: nu(n.L[0].v) + ' ÷ ' + String(n.L[1].v).replace('.', ',') + ' = ' + P(n.v)};
    }
    if (n.op === 'milieu') {
      const R = n.rangs,
        bas = R.filter((v) => v < n.v + 0.005).length,
        haut = R.filter((v) => v > n.v - 0.005).length;
      return {
        ok: Math.min(bas, haut) >= Math.floor(R.length / 2),
        dit: 'La moitié des ' + R.length + ' moments ont coûté moins, la moitié plus : le milieu est ' + P(n.v)
      };
    }
    const L = n.ops ? n.ops.map((o) => (n.neg ? -1 : 1) * o.montant) : n.L.map((t) => t.v),
      s = L.reduce((a, v) => a + c(v), 0);
    return {
      ok: s === c(n.v),
      dit:
        L.length > 3
          ? B().plural(L.length, 'ligne') + ' additionnées : ' + P(s / 100)
          : L.map((v, k) => (k ? ' ' + signe(v) + ' ' : v < 0 ? '−' : '') + nu(v)).join('') + (L.length > 1 ? ' = ' + P(s / 100) : ''),
      s: s / 100
    };
  }
  function etage(x, p) {
    const n = Object.assign({}, x.n, x.n.choix ? x.n.choix[x.x || 0].neud() : {});
    x.r = n;
    const vf = verifier(n),
      S = SUR[n.sur] || SUR['calculé'],
      mx = n.L && n.L.length > 3 ? Math.max(...n.L.map((t) => (t.u ? 0 : Math.abs(t.v)))) : 0;
    let h =
      '<section class="p-niv' +
      (p ? ' p-suite' : '') +
      (vf.ok ? '' : ' p-faux') +
      '" data-p="' +
      p +
      '"><p class="p-nom">' +
      e(n.nom) +
      '</p><p class="p-val">' +
      (n.u ? vaut(n) : P(n.v)) +
      '</p>';
    if (x.n.choix)
      h +=
        '<div class="p-choix" role="group" aria-label="Quel rythme ?">' +
        x.n.choix
          .map(
            (y, k) =>
              '<button type="button" class="' +
              (k === (x.x || 0) ? 'on' : '') +
              '" aria-pressed="' +
              (k === (x.x || 0)) +
              '" data-act="p-choix" data-p="' +
              p +
              '" data-k="' +
              k +
              '">' +
              e(y.nom) +
              '</button>'
          )
          .join('') +
        '</div>';
    if (n.L)
      h +=
        '<div class="p-termes">' +
        n.L.map((t, k) => {
          const b = t.f || t.act,
            on = x.k === k,
            sg = n.op === 'milieu' ? '' : n.op === '÷' ? (k ? '÷' : '') : k || t.v < 0 || mx ? signe(t.v) : '',
            g = b ? 'button' : 'div';
          return (
            '<' +
            g +
            (b
              ? ' type="button" data-act="p-ouvrir" data-p="' + p + '" data-k="' + k + '"' + (t.f ? ' aria-expanded="' + on + '"' : '')
              : '') +
            ' class="p-t' +
            (on ? ' on' : '') +
            '"><i class="p-sg' +
            (sg === '−' ? ' m' : '') +
            '">' +
            sg +
            '</i><span class="p-tn">' +
            e(t.nom) +
            (t.sous ? '<small>' + t.sous + '</small>' : '') +
            '</span><b class="n-m">' +
            (t.u === 'j' ? jr(t.v) : nu(t.v)) +
            '</b><span class="p-ch">' +
            (b ? NEO.svg(t.f ? '<path d="M7 10l5 5 5-5"/>' : NEO.IC.suite, 17) : '') +
            '</span>' +
            (mx
              ? '<u class="' +
                (sg === '−' ? 'm' : '') +
                '" style="width:' +
                Math.max(0.6, (Math.abs(t.v) / mx) * 100).toFixed(1) +
                '%"></u>'
              : '') +
            '</' +
            g +
            '>'
          );
        }).join('') +
        '</div>';
    if (n.ops)
      h +=
        '<div class="n-liste">' +
        n.ops
          .slice(0, x.tout ? 400 : 8)
          .map((o) => NEO.ligneOp(o, {date: 1}))
          .join('') +
        '</div>' +
        (n.ops.length > 8 && !x.tout
          ? '<button type="button" class="g-suite" data-act="p-tout" data-p="' + p + '">Voir les ' + n.ops.length + ' lignes</button>'
          : '');
    h +=
      '<p class="p-ok' +
      (vf.ok ? '' : ' p-ko') +
      '">' +
      NEO.svg(vf.ok ? NEO.IC.ok : NEO.IC.alerte, 18) +
      '<span>' +
      (vf.ok ? vf.dit : "L'addition donne " + P(vf.s || 0) + ' : il y a une erreur ici.') +
      '</span></p><p class="n-note p-src"><b>' +
      S[0] +
      '.</b> ' +
      (n.source || maj(S[1]) + '.') +
      '</p>';
    if (n.plus) h += '<button type="button" class="n-lien" data-act="p-plus" data-p="' + p + '">' + n.plus[0] + '</button>';
    return h + '</section>';
  }
  // les étages déjà ouverts ne rejouent pas leur entrée ; sur un grand écran ils se rangent en colonnes, sur un téléphone l'un sous l'autre
  let monteE = 0;
  function dessiner(descendre) {
    const z = $('p-zone');
    if (!z) return;
    z.innerHTML = E.map(etage).join('');
    [...z.children].forEach((s, k) => {
      if (k < monteE) s.style.animation = 'none';
    });
    monteE = E.length;
    if (!descendre) return;
    const s = z.lastElementChild,
      k = $('n-feuille').querySelector('.n-corps'),
      beh = NEO.reduit ? 'auto' : 'smooth';
    if (s && k)
      setTimeout(() => {
        if (innerWidth >= 900) k.scrollTo({left: k.scrollWidth, top: 0, behavior: beh});
        else
          k.scrollTo({top: Math.max(0, s.getBoundingClientRect().top - k.getBoundingClientRect().top + k.scrollTop - 74), behavior: beh});
      }, 30);
  }
  NEO.preuves = F;
  NEO.neud = (id, a, b) => (F[id] ? F[id](a, b) : null);
  NEO.prouver = verifier;
  NEO.preuve = (id, a, b) => {
    const M = NEO.M;
    // la ligne sous le grand chiffre dit ce que tu as et ce qui est promis : sa preuve commence par ces deux-là
    if (id === 'ligne') {
      const S = window.HORIZON && window.HORIZON.S;
      id = M.fdm.reste >= 0 && !M.vieux && (!S || Math.round(S.ct != null ? S.ct : S.c) === NEO.T.auj) ? 'reste' : 'ici';
    }
    if (id === 'ici') {
      const S = window.HORIZON && window.HORIZON.S;
      id = 'jour';
      a = S ? Math.round(S.ct != null ? S.ct : S.c) : NEO.T.auj;
    }
    const n = NEO.neud(id, a, b);
    if (!n) return;
    E = [{n}];
    monteE = 0;
    NEO.feuille({titre: "D'où vient ce chiffre", classe: 'n-preuve', html: '<div id="p-zone"></div>', apres: () => dessiner()});
  };
  Object.assign(NEO.ACTES, {
    preuve: (b) => NEO.preuve(b.dataset.p, b.dataset.a != null ? (/^\d+$/.test(b.dataset.a) ? +b.dataset.a : b.dataset.a) : undefined),
    'p-ouvrir': (b) => {
      const p = +b.dataset.p,
        k = +b.dataset.k,
        x = E[p],
        t = x.r.L[k];
      if (t.act) {
        t.act();
        return;
      }
      E = E.slice(0, p + 1);
      if (x.k === k) {
        x.k = null;
        dessiner();
        return;
      }
      x.k = k;
      E.push({n: t.f()});
      dessiner(true);
    },
    'p-choix': (b) => {
      const p = +b.dataset.p;
      E = E.slice(0, p + 1);
      E[p].x = +b.dataset.k;
      E[p].k = null;
      dessiner();
    },
    'p-tout': (b) => {
      E[+b.dataset.p].tout = true;
      dessiner();
    },
    'p-plus': (b) => {
      const p = +b.dataset.p;
      E = E.slice(0, p + 1);
      E[p].k = null;
      E.push({n: E[p].r.plus[1]()});
      dessiner(true);
    }
  });
})();
