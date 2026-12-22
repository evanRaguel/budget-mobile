'use strict';
/* Les filtres croisés : une seule sélection pour tout l'espace Explorer. Toucher un graphique filtre les autres à l'image suivante.
   La sélection est un « cadre » du cerveau (période, entités, jour de semaine, montants) : mêmes règles, mêmes totaux que ses réponses.
   Chaque graphique lit la liste filtrée par tout sauf par lui-même (liste('per'), liste('cat')…) : on voit toujours les autres choix possibles. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o);
  const vide = () => ({
    q: null,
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
    m: 'depense'
  });
  const ENT = {grp: ['grp'], cat: ['cat'], march: ['march'], lieu: ['ville', 'zone']}; // dimension → types d'entité du cerveau
  // des noms courts pour les étiquettes étroites ; le nom complet reste partout ailleurs
  const COURTS = {
      'Abonnements et achats en ligne': 'Abonnements',
      'Shopping et équipement': 'Shopping',
      'Sorties et loisirs': 'Sorties',
      'Restauration rapide': 'Restos rapides',
      'Virements à des proches': 'Proches',
      'Téléphone et internet': 'Internet',
      'Coiffeur et vêtements': 'Coiffeur, habits',
      'Logement et énergie': 'Logement',
      "Retraits d'espèces": 'Espèces',
      'Apple Music + iCloud': 'Apple Music',
      'Virement interne': 'Entre tes comptes',
      'Virements reçus': 'Reçu de proches',
      "Jeux d'argent et crypto": "Jeux d'argent",
      'Entretien voiture': 'Entretien auto',
      'Remboursements reçus': 'Remboursé'
    },
    // un contrat se reconnaît au nom de l'entreprise : « Téléphone (opérateur) » → « opérateur »
    nomCourt = (c) =>
      COURTS[c] ||
      String(c)
        .replace(/^(?:Téléphone|Assurance auto) \((.+)\)$/, '$1')
        .replace(/^Assurance téléphone /, 'Assurance '),
    estNomPropre = (c) => {
      const n = nomCourt(c);
      return String(c).includes('(' + n + ')') || /^(Apple|Claude)\b/.test(n) || n === window.BUDGET.PERSO.enfant;
    };
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  let S = vide(),
    pile = [],
    ecoutes = [],
    memo = new Map(),
    base = null,
    prevu = 0;

  /* ---------- lire ---------- */
  function sans(dim) {
    // le même cadre, sans une de ses dimensions
    if (!dim) return S;
    const c = Object.assign({}, S, {ents: S.ents});
    if (dim === 'per') c.per = [];
    else if (dim === 'wd') c.wd = null;
    else if (dim === 'montant') {
      c.min = null;
      c.max = null;
    } else if (dim === 'sens') c.sens = null;
    else if (dim === 'mots') c.mots = [];
    else if (ENT[dim]) c.ents = S.ents.filter((x) => !ENT[dim].includes(x.t));
    return c;
  }
  const nu = (c) =>
    !c.per.length && !c.ents.length && !c.mots.length && c.min == null && c.max == null && !c.wd && !c.type && !c.enLigne && !c.sens;
  const actif = () => !nu(S);
  const SENS = {
    dep: (x) => x.k === 'depense' || x.k === 'rembachat' || x.k === 'projet' || x.k === 'dette',
    recu: (x) => x.k === 'revenu',
    deux: (x) => x.k !== 'epargne_in' && x.k !== 'epargne_out'
  };
  function liste(dim) {
    // les opérations de la sélection (sans la dimension donnée), gardées en mémoire jusqu'au prochain changement
    const X = NEO.base(NEO.M);
    if (X !== base) {
      base = X;
      memo.clear();
    }
    const k = dim || '';
    let L = memo.get(k);
    if (L) return L;
    const c = sans(dim);
    L = nu(c) ? X.L.filter(SENS.deux) : C.filtrer(c, c.per[0] || null);
    if (c.sens) L = L.filter(SENS[c.sens]);
    memo.set(k, L);
    return L;
  }
  const recu = () => S.sens === 'recu';
  // la valeur d'un morceau : la règle du cerveau. Rien de choisi = la dépense du moteur ; un choix = tout ce qui correspond
  const valeur = (L, c) => C.valeur(c || S, L, recu()),
    compte = (L, c) => C.compte(c || S, L, recu());
  // un groupe dans un graphique (un mois, un poste…) : compté comme si on l'avait touché. Les mois, les jours et les tranches font toujours le total affiché
  const NOMMENT = {cat: 1, grp: 1, march: 1, lieu: 1, mots: 1, type: 1},
    val1 = (L) => (recu() ? NEO.bilan(L).recu : NEO.bilan(L).tout),
    nb1 = (L) => L.reduce((n, x) => n + (recu() ? x.v > 0 : x.v < 0), 0);
  const val = (dim, L) => (NOMMENT[dim] ? val1(L) : C.valeur(sans(dim), L, recu())),
    nb = (dim, L) => (NOMMENT[dim] ? nb1(L) : C.compte(sans(dim), L, recu()));

  /* ---------- nommer ---------- */
  const nomPer = (p) => p.nom.replace(/^(en|sur les|sur|le) /, ''),
    montant = (c) => {
      const b = B(),
        f = (v) => (v % 1 && v % 1 < 0.985 ? b.eur(v) : b.eur0(Math.round(v)));
      /* 9,99 veut dire « jusqu'à 10 » */ return c.min != null && c.max != null
        ? f(c.min) + ' à ' + f(c.max)
        : c.min != null
          ? 'plus de ' + f(c.min)
          : 'moins de ' + f(c.max);
    };
  const nomWd = (w) =>
    w.length === 2 && w.includes(0) && w.includes(6)
      ? 'week-end'
      : w.length === 5 && !w.includes(0) && !w.includes(6)
        ? 'en semaine'
        : w.length > 2 && w.length < 7
          ? w.map((x) => JOURS[x].slice(0, 3)).join(', ')
          : w.map((x) => JOURS[x]).join(' et ');
  const teinteEnt = (x) => {
    const H = window.HORIZON.TEINTE,
      g = x.t === 'grp' ? x.v[0] : x.t === 'cat' ? B().groupOf(x.v[0]).nom : x.t === 'march' && x.g ? x.g.L[0].grp : null;
    return g ? H[g] || H.Autres : null;
  };
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function puces() {
    // [{dim, nom, teinte}]
    const L = [];
    if (S.sens)
      L.push({dim: 'sens', nom: S.sens === 'recu' ? 'Argent reçu' : 'Argent dépensé', teinte: S.sens === 'recu' ? '#ffd36a' : null});
    S.ents.forEach((x) => {
      L.push({dim: Object.keys(ENT).find((d) => ENT[d].includes(x.t)), v: x.v[0], nom: C.nomEnt(x), teinte: teinteEnt(x)});
    });
    if (S.mots.length) L.push({dim: 'mots', nom: '« ' + S.mots.join(' ') + ' »'});
    if (S.per[0]) L.push({dim: 'per', nom: maj(nomPer(S.per[0]))});
    if (S.wd) L.push({dim: 'wd', nom: maj(nomWd(S.wd))});
    if (S.min != null || S.max != null) L.push({dim: 'montant', nom: maj(montant(S))});
    if (S.type)
      L.push({
        dim: 'type',
        nom: {virement: 'Virements', prelevement: 'Prélèvements', carte: 'Carte', impaye: 'Rejetés', achat: 'Achats'}[S.type] || S.type
      });
    if (S.enLigne) L.push({dim: 'type', nom: 'En ligne'});
    return L;
  }
  const pucesHTML = () =>
    puces()
      .map(
        (x) =>
          '<button type="button" class="f-puce" data-act="f-oter" data-d="' +
          x.dim +
          '" aria-label="Retirer le filtre ' +
          e(x.nom) +
          '">' +
          (x.teinte ? '<i style="--p:' + x.teinte + '"></i>' : '') +
          '<span>' +
          e(x.nom) +
          '</span>' +
          NEO.svg(NEO.IC.croix, 15) +
          '</button>'
      )
      .join('') +
    (S.ents.length === 1 && S.ents[0].t === 'march' && S.ents[0].v.length === 1
      ? '<button type="button" class="f-puce f-tout" data-act="march" data-k="' + e(S.ents[0].v[0]) + '">Sa fiche</button>'
      : '') +
    (puces().length > 1 ? '<button type="button" class="f-puce f-tout" data-act="f-vider">Tout effacer</button>' : '');
  // la phrase sous le grand chiffre
  function resume() {
    const M = NEO.M,
      L = liste(),
      v = valeur(L),
      n = compte(L),
      p = S.per[0],
      per = p ? p.nom : 'depuis ' + B().fml(M.months[0]),
      su = C.sujet(S, recu()),
      pers = S.ents.length && S.ents.every((x) => x.t === 'march' && x.g && x.g.L.every((o) => o.type === 'virement'));
    return {v, n, L, verbe: recu() ? 'reçu' : pers ? 'envoyé' : 'dépensé', sujet: su, per};
  }

  /* ---------- changer ---------- */
  function changer(f, o) {
    const av = S;
    S = Object.assign({}, S, {ents: S.ents.slice()});
    f(S);
    if (!(o && o.sansPile)) {
      pile.push(av);
      if (pile.length > 40) pile.shift();
    }
    memo.clear();
    dire();
  }
  function dire() {
    if (prevu) return;
    prevu = requestAnimationFrame(() => {
      prevu = 0;
      ecoutes.forEach((f) => {
        try {
          f(S);
        } catch (x) {
          console.error(x);
        }
      });
    });
  }
  const memeEnt = (x, t, v) => x.t === t && x.v.length === 1 && x.v[0] === v;
  function entite(dim, v) {
    const X = NEO.base(NEO.M);
    if (dim === 'march') return {t: 'march', v: [v], g: X.marchands[v]};
    if (dim === 'lieu') return X.villes[v] ? {t: 'ville', v: [v]} : {t: 'zone', v: [v]};
    return {t: dim, v: [v]};
  }
  const choisi = (dim, v) =>
    dim === 'per'
      ? !!S.per[0] && (S.per[0].seg ? S.per[0].seg.some((s) => s.a <= v.b && s.b >= v.a) : S.per[0].a <= v.a && S.per[0].b >= v.b)
      : dim === 'wd'
        ? !!S.wd && S.wd.includes(v)
        : dim === 'montant'
          ? S.min === v[0] && S.max === v[1]
          : dim === 'sens'
            ? S.sens === v
            : S.ents.some((x) => ENT[dim].includes(x.t) && x.v.includes(v));
  // toucher une valeur la choisit ; la toucher encore l'enlève ; en toucher une autre la remplace. o.ajoute : garde aussi les autres
  function basculer(dim, v, o) {
    const seul = !(o && o.ajoute);
    changer((s) => {
      if (dim === 'per') s.per = s.per[0] && s.per[0].a === v.a && s.per[0].b === v.b ? [] : [v];
      else if (dim === 'sens') s.sens = s.sens === v ? null : v;
      else if (dim === 'montant') {
        const m = s.min === v[0] && s.max === v[1];
        s.min = m ? null : v[0];
        s.max = m ? null : v[1];
      } else if (dim === 'wd') {
        const w = s.wd || [],
          y = w.includes(v);
        s.wd = seul ? (y && w.length === 1 ? null : [v]) : y ? w.filter((x) => x !== v) : w.concat(v);
        if (s.wd && (!s.wd.length || s.wd.length === 7)) s.wd = null;
      } else {
        const T = ENT[dim],
          y = s.ents.some((x) => T.includes(x.t) && x.v.includes(v));
        if (seul)
          s.ents = s.ents
            .filter((x) => !T.includes(x.t) && !(dim === 'grp' && x.t === 'cat') && !(dim === 'cat' && x.t === 'grp'))
            .concat(y ? [] : [entite(dim, v)]);
        else s.ents = y ? s.ents.filter((x) => !(T.includes(x.t) && x.v.includes(v))) : s.ents.concat(entite(dim, v));
      }
    });
  }
  function poser(dim, v) {
    changer((s) => {
      if (dim === 'per') s.per = v ? [v] : [];
      else if (dim === 'wd') s.wd = v && v.length && v.length < 7 ? v : null;
      else if (dim === 'montant') {
        s.min = v ? v[0] : null;
        s.max = v ? v[1] : null;
      } else if (dim === 'sens') s.sens = v;
      else if (dim === 'mots') s.mots = v || [];
      else {
        s.ents = s.ents.filter((x) => !ENT[dim].includes(x.t));
        if (v != null) s.ents.push(entite(dim, v));
      }
    });
  }
  const oter = (dim) =>
    changer((s) => {
      Object.assign(s, sans(dim));
      if (dim === 'type') {
        s.type = null;
        s.enLigne = false;
      }
    });
  const vider = () => {
    if (actif())
      changer((s) => {
        Object.assign(s, vide());
      });
  };
  // un cadre venu du cerveau ou d'une fiche devient la sélection
  function cadre(c, o) {
    changer((s) => {
      Object.assign(s, vide(), {
        per: c.per && c.per[0] && !c.per[0].tout ? [c.per[0]] : [],
        ents: (c.ents || []).slice(),
        mots: (c.mots || []).slice(),
        min: c.min == null ? null : c.min,
        max: c.max == null ? null : c.max,
        wd: c.wd || null,
        type: c.type || null,
        enLigne: !!c.enLigne,
        sens: c.sens === 'recu' || c.m === 'recu' ? 'recu' : null
      });
    }, o);
  }
  const annuler = () => {
    if (!pile.length) return;
    S = pile.pop();
    memo.clear();
    dire();
  };
  // une période à partir de deux dates, avec le bon nom : un mois, une année, une plage
  function periode(a, z) {
    const b = B(),
      M = NEO.M;
    if (a > z) {
      const t = a;
      a = z;
      z = t;
    }
    if (a === z) return {a, b: z, jour: true, nom: 'le ' + b.fj(a) + ' ' + a.slice(0, 4), futur: a > M.today};
    const ma = a.slice(0, 7),
      mz = z.slice(0, 7),
      plein = a.slice(8) === '01' && +z.slice(8) >= Math.min(b.dim(mz), mz === M.cur ? M.day : 31);
    if (plein && ma === mz) return C.mPer(ma);
    if (plein && ma.slice(5) === '01' && ma.slice(0, 4) === mz.slice(0, 4) && (mz.slice(5) === '12' || mz === M.cur))
      return C.aPer(ma.slice(0, 4));
    if (plein)
      return {
        a,
        b: mz + '-' + b.dim(mz),
        mois: true,
        nom:
          'de ' +
          b.MOISL[+ma.slice(5) - 1] +
          (ma.slice(0, 4) !== mz.slice(0, 4) ? ' ' + ma.slice(0, 4) : '') +
          ' à ' +
          b.MOISL[+mz.slice(5) - 1] +
          ' ' +
          mz.slice(0, 4),
        futur: false
      };
    return {
      a,
      b: z,
      nom: 'du ' + b.fj(a) + (a.slice(0, 4) !== z.slice(0, 4) ? ' ' + a.slice(0, 4) : '') + ' au ' + b.fj(z) + ' ' + z.slice(0, 4),
      futur: false
    };
  }
  // l'ouvrir ailleurs : dans les étoiles, ou dans la bouche du cerveau
  const auCiel = (c) => {
    cadre(c);
    NEO.fermer(() => {
      if (NEO.espace !== 'explorer') NEO.aller('explorer');
      else NEO.glisser(0);
    });
  };
  Object.assign(NEO.ACTES, {
    'f-oter': (b) => oter(b.dataset.d),
    'f-vider': () => vider(),
    'f-annuler': () => annuler(),
    'f-demander': () =>
      NEO.demander(null, Object.assign({}, S, {per: S.per.length ? S.per : [C.toutPer()], m: recu() ? 'recu' : 'depense'})),
    'f-ops': () => {
      const r = resume();
      NEO.feuilleOps(r.L, maj((r.sujet || 'toutes tes opérations') + ' ' + r.per));
    }
  });
  // ce que pèse une liste, en une ligne : dépensé, projets, dettes et reçu ne se mélangent jamais
  function pese(L) {
    const R = NEO.bilan(L);
    return [
      [R.dep, 'dépensés'],
      [R.projets, 'de projets'],
      [R.dettes, 'de dettes rendues'],
      [R.recu, 'reçus'],
      [R.prets, 'prêtés']
    ]
      .filter((x) => Math.abs(x[0] || 0) > 0.004)
      .map((x) => NEO.prix(x[0]) + ' ' + x[1])
      .join(', ');
  }
  // la liste des opérations, par paquets de 40
  NEO.feuilleOps = (L, titre) => {
    let n = 40,
      tri = 'date';
    const b = B(),
      T = L.slice().sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : y.i - x.i)),
      G = L.slice().sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
    const dessin = (z) => {
      const O = tri === 'date' ? T : G;
      z.querySelector('#f-liste').innerHTML =
        O.slice(0, n)
          .map((x) => NEO.ligneOp(x.o, {date: 1}))
          .join('') || '<p class="n-vide">Aucune opération.</p>';
      const s = z.querySelector('#f-suite');
      s.hidden = O.length <= n;
      s.textContent = 'Voir ' + Math.min(40, O.length - n) + ' de plus sur ' + O.length;
      z.querySelectorAll('[data-tri]').forEach((x) => {
        x.classList.toggle('on', x.dataset.tri === tri);
        x.setAttribute('aria-pressed', String(x.dataset.tri === tri));
      });
    };
    NEO.feuille({
      id: 'f-ops',
      titre: e(titre),
      html:
        '<div class="f-seg" role="group" aria-label="Trier"><button type="button" data-tri="date">Les plus récentes</button><button type="button" data-tri="gros">Les plus grosses</button></div><p class="n-note">' +
        b.plural(L.length, 'opération') +
        (L.length && pese(L) ? ' : ' + pese(L) : '') +
        '</p><div class="n-liste" id="f-liste"></div><button type="button" class="g-suite" id="f-suite"></button><div class="d-boutons"><button type="button" class="d-bt" id="f-emporter">Emporter cette liste</button></div>',
      apres: (z) => {
        z.querySelector('#f-emporter').onclick = () => NEO.valise.ouvrir({liste: {L, titre}});
        if (!L.length) z.querySelector('#f-emporter').hidden = true;
        z.querySelectorAll('[data-tri]').forEach((x) => {
          x.onclick = () => {
            tri = x.dataset.tri;
            n = 40;
            dessin(z);
          };
        });
        z.querySelector('#f-suite').onclick = () => {
          n += 40;
          dessin(z);
        };
        dessin(z);
      }
    });
  };
  NEO.filtre = {
    etat: () => S,
    liste,
    valeur,
    compte,
    val,
    val1,
    nb1,
    nb,
    recu,
    actif,
    nu,
    puces,
    pucesHTML,
    resume,
    basculer,
    poser,
    oter,
    vider,
    cadre,
    annuler,
    choisi,
    periode,
    auCiel,
    sur: (f) => {
      ecoutes.push(f);
    },
    dire,
    nomCourt,
    estNomPropre,
    JOURS
  };
  NEO.apres.push(() => {
    memo.clear();
    base = null;
    S.ents.forEach((x) => {
      if (x.t === 'march') x.g = NEO.base(NEO.M).marchands[x.v[0]] || x.g;
    });
    dire();
  });
})();
