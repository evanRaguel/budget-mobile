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
  // une nouvelle parle du changement de SA date : le prix qui bouge encore en janvier ne réécrit pas ce que décembre a changé.
  // Je prends la marche la plus proche, de douze jours avant la nouvelle à un mois et demi après (une hausse s'annonce avant d'arriver)
  function marche(m, f, apres) {
    const H = (m && m.histoire) || [];
    let r = null;
    for (let k = 1; k < H.length; k++) {
      const n = B().diffDays(String(f.date).slice(0, 10), H[k].du);
      if (n >= -12 && n <= (apres || 45) && (!r || Math.abs(n) < Math.abs(r.n))) r = {n, v: H[k].v, de: H[k - 1].v};
    }
    return r;
  }
  // le cours connu ce jour-là
  const cours = (m, d) => (m && m.histoire.filter((x) => x.du <= d).pop()) || null;
  // l'ancien chiffre contre le nouveau, avec le calcul de son curseur
  const change = (id, pour) => (M, f) => {
    const m = X().trouver(M, id),
      p = marche(m, f),
      i = p && X().impact(M, m),
      c = i && i.curseur;
    if (!c) return null;
    const neuf = c.f(p.v),
      v = neuf.v - c.f(p.de).v;
    return v ? {v, per: neuf.per, pour: pour || ''} : null;
  };
  const MILLE = 'pour 1' + NB + '000 € laissés un an';
  const EFFETS = {
    smic: change('smic'),
    'livret-a': change('livret-a', MILLE),
    lep: change('lep', MILLE),
    'claude-max'(M, f) {
      // le prix est en dollars : l'écart se paie en euros, au cours de ce jour-là
      const p = marche(X().trouver(M, 'claude-max'), f),
        d = p && X().trouver(M, 'dollar'),
        c = d && (cours(d, String(f.date).slice(0, 10)) || d);
      return c && c.v ? {v: (p.de - p.v) / c.v, per: 'mois'} : null;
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
    livrets(M, f) {
      // avant la date, le taux attendu ; après, le vrai
      const l = X().trouver(M, 'livret-a'),
        q = marche(l, f, 75),
        p = l && l.prochain;
      return q ? {v: (q.v - q.de) * 10, per: 'an', pour: MILLE} : p && p.v != null ? {v: (p.v - l.v) * 10, per: 'an', pour: MILLE} : null;
    },
    gazole(M, f) {
      const p = marche(X().trouver(M, 'gazole'), f),
        h = X().moisHabituel(M, 'Essence');
      return p && h ? {v: (h / p.v) * (p.de - p.v), per: 'mois'} : null;
    },
    inflation(M, f) {
      // l'Insee publie un mois vers la fin du suivant : je prends celui que la nouvelle pouvait connaître, pas le dernier sorti
      const m = X().trouver(M, 'prix-guadeloupe'),
        L = M.months
          .filter((x) => x < M.cur)
          .slice(-6)
          .map((x) => (M.stat[x] || {}).dep || 0),
        h = L.length ? B().median(L) : 0,
        d = String(f.date).slice(0, 10),
        q = m && m.mois && m.histoire.filter((x) => B().nextM(x.du.slice(0, 7)) + '-21' <= d).pop(),
        t = q || m;
      return t && h ? {v: -(h - h / (1 + t.v / 100)), per: 'mois'} : null;
    },
    dollar(M, f) {
      // le cours du jour de la nouvelle contre celui de trois mois plus tôt
      const m = X().trouver(M, 'dollar'),
        d = String(f.date).slice(0, 10),
        a = m && cours(m, B().addDays(d, -85)),
        z = m && cours(m, d),
        n = m && +(m.param.dollars || 0);
      return a && z && n ? {v: n / a.v - n / z.v, per: 'mois'} : null;
    },
    assurance(M, f) {
      // la hausse écrite dans le titre, « entre 3 et 6 % de plus » : une autre nouvelle d'assurance n'annonce pas de hausse, donc pas de montant
      const e = (M.D.enveloppes || []).find((x) => x.type === 'fixe' && /assurance auto/i.test(x.categorie)),
        q = /(\d+(?:,\d+)?)(?:\s*%)?\s*(?:et|à)\s*(\d+(?:,\d+)?)\s*% de plus/.exec(f.titre || ''),
        k = (t) => (-B().n(e.budget) * parseFloat(t.replace(',', '.'))) / 100;
      return e && q ? {v: k(q[1]), v2: k(q[2]), per: 'mois'} : null;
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
