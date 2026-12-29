'use strict';
/* Reconnaître une question à la façon dont elle est dite. Aucun réseau, aucun envoi : tout se passe sur ton appareil.
   La page connaît quelques milliers de façons de demander (moteur/exemples.js), rangées par sorte de question. Chaque sorte a son
   profil : les mots et les suites de mots qui la distinguent des autres. Une question neuve ressemble plus ou moins à chaque profil.
   Ce fichier ne sait rien de tes chiffres : il ne voit que des mots, où les noms sont déjà remplacés par X, P, V, D et N. */
(function (G) {
  // des mots différents qui disent la même chose dans une question d'argent
  const FAMILLES = {
    argent:
      'argent thune thunes fric sous oseille ble pognon cash money moula tunes tune flouze monnaie liquidites radis rond ronds pepettes',
    depenser: 'depenser claquer cramer lacher flamber balancer griller debourser engloutir foutre foutu',
    depense: 'depenses achats conso consommation consommations achat',
    paye: 'paye paie salaire remuneration payes paies salaires',
    patron: 'patron employeur boite entreprise chef rh direction societe compta comptable boss responsable drh patronne',
    travail: 'travail boulot taf taff job travailler bosser bosse travaille metier travaillais bossais',
    cdi: 'cdi embauche embaucher embauchee embauches diplome diplomee diplomes developpeur',
    apprenti: 'apprenti apprentissage alternant alternance cfa apprentis',
    cher: 'cher chere chers cheres abuse excessif exagere exorbitant arnaque arnaques couteux couteuse vol',
    rouge: 'decouvert decouverts rouge negatif zero sec debiteur debit_solde',
    galere:
      'galere galerer galeres galerai difficulte merde dur dure tendu tendue serre chaud coince coincer souffrir ramer rame juste craint mal',
    reste: 'reste restera rester restant restait restent dispo disponible marge restes',
    epargne: 'epargne epargner economies economiser economie economise economiserais cote livret livrets placement placer tirelire place',
    rendre: 'rembourser rembourse rembourserai rendre rends rendu remboursement remboursements rendrai rembourses remboursee rend',
    dette: 'dette dettes',
    baisser: 'baisse baisser baissent diminue diminuer reduire reduis reduit chute descend descendre descendu degringole baisses',
    monter: 'augmente augmenter augmentation augmentent monte monter hausse grimpe grimper explose exploser augmentera',
    couper:
      'arreter arrete arretais stopper stoppe stop resilier resilie annuler annule couper coupe supprimer supprime enlever quitter quitte desabonner virer',
    abo: 'abonnement abonnements abo abos forfait forfaits',
    prelevement: 'prelevement prelevements preleve prelever debite debiter debitee preleves echeance echeances facture factures',
    frais: 'frais agios commission commissions taxe taxes taxer penalite penalites',
    banque: 'banque banques bancaire bancaires banquier',
    prime: 'prime primes bonus parrainage offre offres',
    gagner:
      'gagner gagne gagnerai gratter rapporter rapporte rapporterait recuperer toucher touche toucherai encaisser rapportent gagnes gagnerais touchais',
    demenager:
      'demenager demenagement appart appartement studio logement louer location emmenager installer logis coloc colocation independance',
    loyer: 'loyer loyers caution',
    manger: 'manger mange bouffe bouffer repas nourriture nourrir dejeuner diner gamelle manges',
    dehors: 'resto restos restaurant restaurants dehors',
    clope: 'clope clopes tabac cigarette cigarettes paquet paquets fumer fume fumes vapoteuse vapoter vape',
    essence: 'essence carburant gasoil sp95 litre litres pompe station reservoir plein pleins plomb',
    voiture: 'voiture caisse bagnole auto vehicule tuture',
    malade: 'malade maladie medecin docteur arret arrets',
    conge: 'conge conges rtt',
    pire: 'bas basse pire',
    haut: 'haut haute max maximum meilleur meilleure record',
    acheter: 'acheter achete offrir commander commande prendre payer_un',
    sante: 'mutuelle secu cpam ameli complementaire consultation dentiste lunettes',
    aide: 'aide aides droit droits caf apl allocation allocations subvention cheque_energie',
    bizarre: 'bizarre louche suspect anormal etrange fraude pirate piratee arnaquer inconnu doublon doublons',
    conseil: 'conseil conseils conseille conseilles conseiller plan astuce astuces idee idees recommande recommandes',
    virement: 'virement virements vire vires envoye envoie envoyer versement',
    plaisir: 'envie envies plaisir',
    finir: 'finir finis fini finit termine terminer boucler boucle finissent terminent fin',
    tenir: 'tenir tiens tenu tiendrai tiendra survivre tient',
    impot: 'impot impots fisc fiscal imposable declarer declaration',
    voyage: 'voyage vacances bateau',
    moyenne: 'moyenne habitude normalement generalement habituellement',
    riche: 'riche riches enrichis millionnaire fortune',
    verifie: 'sur sure fiable justes vrai trompes trompe',
    route: 'kilometres kilometre km roule rouler bornes trajet',
    bouger: 'change changer changera changerait bouge modifier difference different',
    souvent: 'souvent frequence frequente frequemment',
    demander: 'demander demande reclamer negocier'
  };
  const FAM = new Map();
  Object.keys(FAMILLES).forEach((f) => FAMILLES[f].split(' ').forEach((w) => FAM.has(w) || FAM.set(w, '#' + f)));
  // la fin d'un verbe dit le temps : « j'aurai » (futur), « j'aurais » (si), « j'avais » (avant)
  const FINS = [
    ['erions', 'C'],
    ['eraient', 'C'],
    ['erait', 'C'],
    ['erais', 'C'],
    ['erons', 'F'],
    ['eront', 'F'],
    ['erez', 'F'],
    ['erai', 'F'],
    ['eras', 'F'],
    ['era', 'F'],
    ['irai', 'F'],
    ['iras', 'F'],
    ['ira', 'F'],
    ['irons', 'F'],
    ['iront', 'F'],
    ['drai', 'F'],
    ['dra', 'F'],
    ['aient', 'I'],
    ['ais', 'I'],
    ['ait', 'I'],
    ['iez', 'I'],
    ['ions', ''],
    ['ement', ''],
    ['ees', ''],
    ['ee', ''],
    ['es', ''],
    ['er', ''],
    ['ez', ''],
    ['ent', ''],
    ['e', ''],
    ['s', ''],
    ['x', '']
  ];
  const MEMO = new Map();
  function racine(w) {
    let r = MEMO.get(w);
    if (r) return r;
    r = [w, ''];
    if (FAM.has(w)) r = [FAM.get(w), ''];
    else if (/^[a-z]/.test(w))
      for (const [f, t] of FINS)
        if (w.length - f.length >= 4 && w.endsWith(f)) {
          const c = w.slice(0, -f.length);
          r = [FAM.get(c) || FAM.get(c + 'e') || FAM.get(c + 'er') || FAM.get(w.slice(0, -1)) || c, t];
          break;
        }
    MEMO.set(w, r);
    return r;
  }
  /* Une question réduite : {j: ses mots, d: ses dates (« futM » : un mois à venir), t: ce que sont ses noms (« contrat », « banque »…)}.
     Ses traits : chaque mot, chaque suite de deux mots, chaque paire à un mot d'écart, le temps des verbes. */
  let POIDS_REGLES = 1; // ce que les règles ont lu pèse autant qu'un mot
  function traits(x) {
    const T = new Map(),
      plus = (k, v) => T.set(k, (T.get(k) || 0) + v),
      R = x.j.map(racine),
      t = ['^'].concat(
        R.map((r) => r[0]),
        '$'
      );
    R.forEach((r, i) => {
      plus('u:' + r[0], 1);
      if (r[0] !== x.j[i]) plus('m:' + x.j[i], 0.4);
      if (r[1]) T.set('t:' + r[1], 0.4);
    });
    for (let i = 0; i + 1 < t.length; i++) plus('b:' + t[i] + ' ' + t[i + 1], 1);
    for (let i = 0; i + 2 < t.length; i++) plus('s:' + t[i] + ' ' + t[i + 2], 0.5);
    (x.d || []).forEach((d) => T.set('p:' + d.slice(0, 3), 0.5));
    (x.t || []).forEach((d) => T.set('x:' + d, 0.6));
    if (x.r) T.set('r:' + x.r, POIDS_REGLES);
    return T;
  }

  /* ---------- apprendre : un seul passage pour les profils, puis quelques retouches ---------- */
  function* etapes(E, o) {
    o = Object.assign({tours: 6, pas: 0.06, marge: 0.15, mini: 1}, o || {});
    const cl = [],
      ix = new Map();
    E.forEach((x) => {
      if (!ix.has(x.id)) ix.set(x.id, cl.push(x.id) - 1);
    });
    const nc = cl.length,
      Y = E.map((x) => ix.get(x.id)),
      total = new Float64Array(nc),
      df = new Map(),
      F = [];
    for (let i = 0; i < E.length; i++) {
      const f = traits(E[i]);
      F.push(f);
      total[Y[i]]++;
      f.forEach((v, k) => {
        let d = df.get(k);
        if (!d) df.set(k, (d = {n: 0, c: new Map()}));
        d.n++;
        d.c.set(Y[i], (d.c.get(Y[i]) || 0) + 1);
      });
      if (i % 200 === 199) yield;
    }
    // un trait compte s'il est rare, et surtout s'il désigne peu de sortes
    const num = new Map(),
      poids = [],
      lt = Math.log(nc);
    df.forEach((d, k) => {
      if (d.n < o.mini && !/^[um]:/.test(k)) return;
      let s = 0,
        H = 0;
      d.c.forEach((v, c) => (s += v / total[c]));
      d.c.forEach((v, c) => {
        const p = v / total[c] / s;
        H -= p * Math.log(p);
      });
      num.set(k, poids.push(Math.log(1 + E.length / d.n) * (0.15 + 1 - H / lt)) - 1);
    });
    yield;
    const m = {cl, num, poids, nf: poids.length, M: null},
      X = [];
    for (let i = 0; i < F.length; i++) {
      X.push(vecteur(m, F[i]));
      if (i % 400 === 399) yield;
    }
    const nf = m.nf,
      M = new Float32Array(nc * nf),
      S = new Float32Array(nc * nf);
    X.forEach((x, i) => {
      for (let k = 0; k < x.i.length; k++) M[Y[i] * nf + x.i[k]] += x.v[k];
    });
    for (let c = 0; c < nc; c++) {
      let n = 0;
      for (let k = 0; k < nf; k++) n += M[c * nf + k] * M[c * nf + k];
      n = Math.sqrt(n) || 1;
      for (let k = 0; k < nf; k++) M[c * nf + k] /= n;
    }
    yield;
    // les retouches : quand un exemple ressemble trop à une autre sorte, on écarte les deux profils
    const s = new Float32Array(nc);
    for (let t = 0; t < o.tours; t++) {
      for (let i = 0; i < X.length; i++) {
        const x = X[i],
          y = Y[i];
        let w = -1,
          mw = -9;
        for (let c = 0; c < nc; c++) {
          let a = 0;
          for (let k = 0, b = c * nf; k < x.i.length; k++) a += M[b + x.i[k]] * x.v[k];
          s[c] = a;
          if (c !== y && a > mw) {
            mw = a;
            w = c;
          }
        }
        if (s[y] - mw < o.marge)
          for (let k = 0; k < x.i.length; k++) {
            M[y * nf + x.i[k]] += o.pas * x.v[k];
            M[w * nf + x.i[k]] -= o.pas * x.v[k];
          }
        if (i % 60 === 59) yield;
      }
      for (let k = 0; k < S.length; k++) S[k] += M[k];
      yield;
    }
    if (o.tours) for (let k = 0; k < S.length; k++) M[k] = S[k] / o.tours;
    yield;
    // les poids tiennent en entiers courts : deux fois moins de mémoire, sans qu'aucune réponse change
    let haut = 0;
    for (let k = 0; k < M.length; k++) if (Math.abs(M[k]) > haut) haut = Math.abs(M[k]);
    m.e = (haut || 1) / 32767;
    m.M = new Int16Array(M.length);
    for (let k = 0; k < M.length; k++) m.M[k] = Math.round(M[k] / m.e);
    m.n = E.length;
    return m;
  }
  function apprendre(E, o) {
    const g = etapes(E, o);
    let r = g.next();
    while (!r.done) r = g.next();
    return r.value;
  }
  // un mot jamais vu compte dans la longueur : une question pleine d'inconnues ne ressemble franchement à rien
  function vecteur(m, f) {
    const i = [],
      v = [];
    let n = 0;
    f.forEach((x, k) => {
      const j = m.num.get(k);
      if (j == null) {
        if (k[0] === 'u') n += 9 * x * x;
        return;
      }
      const y = x * m.poids[j];
      i.push(j);
      v.push(y);
      n += y * y;
    });
    n = Math.sqrt(n) || 1;
    return {i: Int32Array.from(i), v: Float32Array.from(v, (y) => y / n)};
  }
  /* ---------- reconnaître ---------- */
  function classer(m, x, beta) {
    const v = vecteur(m, traits(x)),
      L = [];
    let mx = -9;
    for (let c = 0; c < m.cl.length; c++) {
      let a = 0;
      for (let k = 0, b = c * m.nf; k < v.i.length; k++) a += m.M[b + v.i[k]] * v.v[k];
      a *= m.e;
      L.push([m.cl[c], a]);
      if (a > mx) mx = a;
    }
    let z = 0;
    L.forEach((y) => {
      y.push(Math.exp((beta || 14) * (y[1] - mx)));
      z += y[2];
    });
    return L.map((y) => ({id: y[0], s: y[1], p: y[2] / z})).sort((a, b) => b.p - a.p);
  }
  /* « combien j ai X D ; pas contrat » : la forme écrite d'une question réduite, dans moteur/exemples.js */
  const lire = (l) => {
      const [a, b] = l.split(' ; ');
      return {
        j: a.split(' '),
        d: (b || '').split(' ').filter((w) => /^(?:fut|pas|cur)/.test(w)),
        t: (b || '').split(' ').filter((w) => w && !/^(?:fut|pas|cur)/.test(w))
      };
    },
    ecrire = (x) => {
      const b = [].concat(x.d || [], x.t || []);
      return x.j.join(' ') + (b.length ? ' ; ' + b.join(' ') : '');
    };
  // moteur/exemples.js, déplié : une ligne par question, avec sa sorte et ce que les règles en lisent
  const exemples = (X) => {
    const L = [];
    Object.keys(X.lignes).forEach((id) =>
      X.lignes[id].split('|').forEach((l) => {
        const i = l.lastIndexOf('~');
        L.push(Object.assign(lire(l.slice(0, i)), {id, r: l.slice(i + 1)}));
      })
    );
    return L;
  };
  const API = {regler: (v) => (POIDS_REGLES = v), FAMILLES, racine, traits, etapes, apprendre, classer, lire, ecrire, exemples};
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else G.SENS = API;
})(typeof window !== 'undefined' ? window : globalThis);
