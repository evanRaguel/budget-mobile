'use strict';
/* Le fil : les nouvelles qui te touchent, triées par ce qu'elles changent sur ton compte. L'effet en euros est calculé ici, sur tes vrais chiffres ;
   la nouvelle elle-même (titre, source, date) vient de l'agent. « Pas pour moi » se retient et pèse sur les suivantes. */
(function () {
  const B = () => window.BUDGET,
    X = () => window.MESURES,
    NB = '\u00a0';
  const lire = (x, d) => {
    if (typeof x === 'string' && /^[[{]/.test(x)) {
      try {
        return JSON.parse(x);
      } catch (e) {
        return d;
      }
    }
    return x == null ? d : x;
  };
  const TYPES = {
    // nom, couleur, poids
    evite: ['Évité', '#b2ec7b', 3],
    gain: ['Bonne nouvelle', '#b2ec7b', 3],
    cout: ['Ça te coûte', '#ff8d78', 3],
    levier: ['À utiliser', '#ffd36a', 2.8],
    risque: ['À savoir', '#c9adff', 2.4],
    surveille: ['Je surveille', '#8fceff', 2],
    attente: ['À suivre', '#8fceff', 1.2],
    neutre: ['Sans effet', '#9db6c6', 0.6]
  };
  /* ---------- ce que chaque nouvelle change pour toi ---------- */
  // un chiffre vient de changer : l'ancien contre le nouveau, avec le calcul de son curseur
  const change = (id, pour) => (M) => {
    const m = X().trouver(M, id),
      i = m && m.avant && X().impact(M, m),
      c = i && i.curseur;
    if (!c) return null;
    const neuf = c.f(m.v),
      v = neuf.v - c.f(m.avant.v).v;
    return v ? {v, per: neuf.per, pour: pour || ''} : null;
  };
  const MILLE = 'pour 1' + NB + '000 € laissés un an';
  const EFFETS = {
    smic: change('smic'),
    'livret-a': change('livret-a', MILLE),
    lep: change('lep', MILLE),
    'claude-max'(M) {
      // le prix est en dollars : l'écart se paie en euros, au cours du jour
      const m = X().trouver(M, 'claude-max'),
        d = X().trouver(M, 'dollar');
      return m && m.avant && d && d.v ? {v: (m.avant.v - m.v) / d.v, per: 'mois'} : null;
    },
    'csg-master'(M) {
      // la CSG-CRDS (9,7 % sur 98,25 % du brut) sur la part aujourd'hui épargnée, dans le contrat qui suivra
      const c = M.profil && M.profil.contrat,
        s = X().trouver(M, 'smic'),
        R = (M.profil && M.profil.revenus) || [];
      if (!c || !s) return null;
      const m = B().nextM(String(c.fin).slice(0, 7)),
        r = R.find((q) => String(q.du) <= m && m <= String(q.au || '9999'));
      if (!r || !r.brut) return null;
      return {v: Math.min(r.brut, s.v / 2) * 0.9825 * 0.097, per: 'mois'};
    },
    livrets(M) {
      const l = X().trouver(M, 'livret-a'),
        p = l && l.prochain;
      return p && p.v != null ? {v: (p.v - l.v) * 10, per: 'an', pour: MILLE} : null;
    },
    gazole(M) {
      const g = X().trouver(M, 'gazole'),
        h = X().moisHabituel(M, 'Essence');
      return g && g.avant && h ? {v: (h / g.v) * (g.avant.v - g.v), per: 'mois'} : null;
    },
    inflation(M) {
      const m = X().trouver(M, 'prix-guadeloupe'),
        L = M.months
          .filter((x) => x < M.cur)
          .slice(-6)
          .map((x) => (M.stat[x] || {}).dep || 0),
        h = L.length ? B().median(L) : 0;
      return m && h ? {v: -(h - h / (1 + m.v / 100)), per: 'mois'} : null;
    },
    dollar(M, f) {
      const d = X().trouver(M, 'dollar');
      if (!d) return null;
      const a = d.histoire.filter((x) => x.du <= B().addDays(f.date, -85)).pop(),
        n = +(d.param.dollars || 0);
      return a && n ? {v: n / a.v - n / d.v, per: 'mois'} : null;
    },
    assurance(M) {
      const e = (M.D.enveloppes || []).find((x) => x.type === 'fixe' && /assurance auto/i.test(x.categorie));
      return e ? {v: -B().n(e.budget) * 0.03, v2: -B().n(e.budget) * 0.06, per: 'mois'} : null;
    }
  };
  function effet(M, f) {
    const e = lire(f.effet, {}) || {},
      F = e.cle && EFFETS[e.cle];
    let r = null;
    try {
      r = F ? F(M, f) : null;
    } catch (x) {
      console.error(x);
    }
    const T = TYPES[e.type] ? e.type : 'neutre';
    return Object.assign({type: T, nom: TYPES[T][0], coul: TYPES[T][1], t: e.t || '', v: null, per: ''}, r || {}); // v > 0 : bon pour toi ; pour « évité », v est ce que tu gardes
  }
  /* ---------- pourquoi cette nouvelle est là ---------- */
  function raison(M, f) {
    const b = B(),
      c = M.profil && M.profil.contrat,
      E = M.D.enveloppes || [],
      fixe = (re) => E.find((x) => x.type === 'fixe' && re.test(x.categorie));
    const R = {
      apprenti: () => c && "Tu es en contrat d'apprentissage jusqu'au " + b.fj(c.fin) + ' ' + String(c.fin).slice(0, 4) + '.',
      emploi: () => M.traj && 'Je compte sur une embauche en ' + b.fml(M.traj.hireM) + '.',
      assurance: () => {
        const e = fixe(/assurance auto/i);
        return e && 'Ton assurance auto coûte ' + b.eur0(b.n(e.budget)) + ' par mois.';
      },
      voiture: () => {
        const h = X().moisHabituel(M, 'Essence');
        return h && 'Tu as prévu ' + b.eur0(h) + ' de carburant par mois.';
      },
      telephone: () => {
        const e = fixe(/^t[ée]l[ée]phone/i);
        return e && 'Ton forfait te coûte ' + b.eur(b.n(e.budget)) + ' par mois.';
      },
      abonnement: () => "C'est un de tes abonnements.",
      epargne: () => 'Tu veux faire grossir ton compte.',
      courses: () => 'Tu fais tes courses en Guadeloupe.',
      aides: () => 'Je vérifie chaque aide à laquelle tu pourrais avoir droit.',
      paye: () => 'Ça peut changer ta paye.',
      factures: () => "C'est une de tes factures.",
      comptes: () => 'Tu veux faire grossir ton compte.',
      prix: () => 'Tu vis en Guadeloupe.'
    };
    // la raison la plus précise d'abord : ton contrat avant « ta paye », ton forfait avant « tes factures »
    const T = (lire(f.themes, []) || []).map(String);
    for (const k of Object.keys(R)) {
      if (!T.includes(k)) continue;
      const t = R[k]();
      if (t) return t;
    }
    return '';
  }
  /* ---------- le tri ---------- */
  const reg = () => {
    const R = (window.BUDGET_PLUS_API || {}).REG;
    return R ? R.get('fil', {}) || {} : {};
  };
  function noter(id, avis) {
    const R = (window.BUDGET_PLUS_API || {}).REG;
    if (!R) return;
    const x = Object.assign({}, reg());
    if (avis) x[id] = avis;
    else delete x[id];
    R.set('fil', x);
  }
  function liste(M) {
    const N = reg(),
      D = (M.D && M.D.fil) || [],
      th = {};
    D.forEach((f) => {
      const a = N[f.id];
      if (!a) return;
      (lire(f.themes, []) || []).forEach((t) => {
        th[t] = (th[t] || 0) + (a === 'non' ? -1 : 1);
      });
    });
    return D.map((f) => {
      const e = effet(M, f),
        age = Math.max(0, B().diffDays(String(f.date).slice(0, 10), M.today)),
        T = lire(f.themes, []) || [],
        s = lire(f.suite, null),
        j = s && s.le ? B().diffDays(M.today, s.le) : null,
        an = e.v == null ? 0 : Math.abs(e.v) * (e.per === 'mois' ? 12 : 1);
      let p = TYPES[e.type][2] + Math.min(3, Math.log10(1 + an)) * 1.4;
      p *= 0.45 + 0.55 * Math.exp(-age / 45);
      if (j != null && j >= 0 && j <= 21) p += 0.8;
      const g = T.reduce((a, t) => a + (th[t] || 0), 0);
      p *= Math.max(0.35, Math.min(1.6, 1 + g * 0.18));
      return {
        id: f.id,
        date: String(f.date).slice(0, 10),
        titre: f.titre,
        resume: f.resume || '',
        source: lire(f.source, null) || {},
        autres: lire(f.autres, []) || [],
        themes: T,
        th: [...new Set(T.map(X().theme).filter(Boolean))],
        effet: e,
        an,
        age,
        suite: s,
        dans: j,
        mesure: f.mesure || '',
        piste: f.piste || '',
        oppose: f.oppose || '',
        raison: raison(M, f),
        avis: N[f.id] || '',
        poids: p
      };
    }).sort((a, c) => c.poids - a.poids || c.date.localeCompare(a.date));
  }
  // ce que je vais vérifier, et quand : les suites des nouvelles et les prochaines lectures des chiffres qui ont une date précise
  function agenda(M, jours) {
    const L = liste(M)
      .filter((x) => x.suite && x.suite.le >= M.today)
      .map((x) => ({le: x.suite.le, t: x.suite.t, type: 'fil', id: x.id, sous: x.titre}));
    X()
      .liste(M, X().robotLu())
      .forEach((m) => {
        const p = m.prochain;
        if (
          p &&
          p.le &&
          p.le >= M.today &&
          !L.some((y) => y.le === p.le && y.sous && liste(M).find((f) => f.id === y.id && f.mesure === m.id))
        )
          L.push({
            le: p.le,
            t: m.nom + (p.v != null ? ' : ' + (p.sens ? p.sens + ' ' : '') + X().ecrire(m, p.v) + ' attendu' : ' : je relis'),
            type: 'mesure',
            id: m.id,
            sous: p.t || ''
          });
        if (m.fin && m.fin >= M.today) L.push({le: m.fin, t: m.nom + ' : dernier jour', type: 'mesure', id: m.id, sous: m.detail});
      });
    return L.filter((x) => jours == null || B().diffDays(M.today, x.le) <= jours).sort((a, c) => a.le.localeCompare(c.le));
  }
  window.FIL = {TYPES, liste, effet, raison, noter, agenda};
})();
