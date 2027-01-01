'use strict';
/* Les chiffres du dehors : SMIC, gazole, dollar, taux, offres… Un seul endroit pour les lire, les juger et dire ce qu'ils changent pour toi.
   Règle : un chiffre n'est « sûr » que si deux organismes différents donnent le même. Une source muette est remplacée par la suivante,
   et si plus personne ne répond, la dernière bonne valeur reste, avec sa date. Le robot du dépôt privé suit exactement la même règle. */
(function () {
  const B = () => window.BUDGET,
    A = () => window.BUDGET_PLUS_API || {};
  const jour = (s) => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? String(s).slice(0, 10) : null);
  // le jour d'une lecture, chez toi : après 20 h, la date universelle a déjà un jour d'avance sur la Guadeloupe (quatre heures de moins, toute l'année)
  const jourLu = (s) =>
    /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(String(s || '')) ? new Date(Date.parse(s) - 144e5).toISOString().slice(0, 10) : jour(s);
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

  /* ---------- le bon jour ---------- */
  // le même jour, n mois plus tard ; un 31 tombe le dernier jour des mois courts
  const plusMois = (d, n) => {
    const k = +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1 + n,
      a = Math.floor(k / 12),
      m = (k % 12) + 1,
      deux = (x) => String(x).padStart(2, '0');
    return a + '-' + deux(m) + '-' + deux(Math.min(+d.slice(8, 10), new Date(Date.UTC(a, m, 0)).getUTCDate()));
  };
  // un prix qui devait changer le 1er et que je lis le 2 vaut depuis le 1er : le rendez-vous donne la date, la lecture ne fait que la confirmer.
  // vu : le jour où le changement a été écrit ou vu pour la première fois ; loin de tout rendez-vous, c'est ce jour-là qui compte
  function leJour(p, vu, dernier) {
    const r = p && jour(p.le),
      n = (p && +p.tous) || 0;
    if (!r || !vu) return vu;
    const x = (n ? [r, plusMois(r, -n)] : [r]).find((d) => {
      const k = B().diffDays(d, vu);
      return d > dernier && k <= 10 && k >= (n === 1 ? -5 : -25);
    });
    return x || vu;
  }
  // le rendez-vous est passé et le chiffre relu : le suivant s'affiche tout de suite. lu : le dernier jour de lecture ; depuis : le jour du dernier changement
  function suivant(p, auj, lu, depuis) {
    const r = p && jour(p.le),
      fait = r && ((depuis && r <= depuis) || (r < auj && lu && r <= lu));
    if (!fait) return p;
    if (!(+p.tous > 0)) return null;
    let q = r;
    for (let k = 1; q <= auj || (depuis && q <= depuis); k++) q = plusMois(r, k * p.tous);
    return p.ensuite ? {le: q, tous: p.tous, t: p.ensuite, ensuite: p.ensuite} : {le: q, tous: p.tous};
  }
  // le dernier rendez-vous passé, ce jour où le chiffre a pu changer, et son âge en jours. ancien : sa valeur d'avant ; note : la nouvelle, si elle est notée ;
  // tot : combien de jours avant une page peut déjà l'annoncer ; frais : le temps que les pages en retard se mettent à jour.
  // « stable » : on sait d'avance qu'il ne bougera pas ce jour-là
  function rendezVous(p, H, auj) {
    const r = p && !p.stable && jour(p.le),
      n = (p && +p.tous) || 0;
    if (!r) return null;
    let k = 0;
    if (n > 0) {
      while (plusMois(r, k * n) > auj) k--;
      while (plusMois(r, (k + 1) * n) <= auj) k++;
    }
    const le = plusMois(r, k * n),
      age = B().diffDays(le, auj);
    if (age < 0) return null;
    const a = H.filter((x) => x.du < le).pop(),
      z = H[H.length - 1],
      note = z && z.du >= le ? z.v : null;
    return {le, age, tot: n === 1 ? 5 : 25, note, ancien: a ? a.v : null, frais: !!a && a.v !== note && age <= (note == null ? 10 : 60)};
  }

  /* ---------- l'indice des prix : un chiffre par mois, et toute son histoire ---------- */
  // les hausses citées en mots suivent l'indice, poste par poste
  const SOUS = {'énergie': '4007', 'alimentation': '4000', 'services': '4009', 'tabac': '4034'};
  function indice(serie) {
    const z = serie && prixLu(),
      Z = z && z.zones && z.zones[serie],
      T = Z && Z.series && Z.series['00'];
    if (!T) return null;
    const un = (V, k) => (V && V[k] && V[k - 12] ? Math.round((V[k] / V[k - 12] - 1) * 1000) / 10 : null),
      H = T.v.map((x, k) => ({du: Z.mois[k] + '-01', v: un(T.v, k)})).filter((x) => x.v != null);
    if (!H.length) return null;
    const k = Z.mois.indexOf(H[H.length - 1].du.slice(0, 7));
    return {
      H,
      v: H[H.length - 1].v,
      mois: Z.mois[k],
      maj: jour(Z.maj),
      lu: z.lu_le,
      u: z.adresse || 'https://www.insee.fr/',
      mots: (t) =>
        String(t || '').replace(/(énergie|alimentation|services|tabac)(\s)[+−-]\d+(?:,\d+)?(\s?%)/gi, (tout, nom, e, pc) => {
          const v = un((Z.series[SOUS[nom.toLowerCase()]] || {}).v, k);
          return v == null ? tout : nom + e + (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1).replace('.', ',') + pc;
        })
    };
  }

  /* ---------- l'annuaire : qui parle, et d'où ---------- */
  const LIEUX = {
    // siège lu dans les mentions légales de chaque site ; « France » quand la ville n'est pas certaine
    paris: [48.86, 2.35, 'Paris', 'France'],
    montrouge: [48.82, 2.32, 'Montrouge', 'France'],
    boulogne: [48.84, 2.24, 'Boulogne-Billancourt', 'France'],
    defense: [48.89, 2.24, 'La Défense', 'France'],
    levallois: [48.89, 2.29, 'Levallois-Perret', 'France'],
    issy: [48.82, 2.27, 'Issy-les-Moulineaux', 'France'],
    choisy: [48.76, 2.41, 'Choisy-le-Roi', 'France'],
    bussy: [48.84, 2.71, 'Bussy-Saint-Georges', 'France'],
    rennes: [48.11, -1.68, 'Rennes', 'France'],
    strasbourg: [48.58, 7.75, 'Strasbourg', 'France'],
    arcon: [46.95, 6.38, 'Arçon', 'France'],
    mehun: [47.14, 2.22, 'Mehun-sur-Yèvre', 'France'],
    poitiers: [46.58, 0.34, 'Poitiers', 'France'],
    sjars: [46.55, 0.5, "Saint-Julien-l'Ars", 'France'],
    niort: [46.32, -0.46, 'Niort', 'France'],
    ascq: [50.62, 3.14, "Villeneuve-d'Ascq", 'France'],
    france: [46.6, 2.4, 'France', 'France'],
    guadeloupe: [16.25, -61.55, 'Guadeloupe', 'Guadeloupe'],
    fdf: [14.6, -61.07, 'Fort-de-France', 'Martinique'],
    rome: [41.9, 12.49, 'Rome', 'Italie'],
    francfort: [50.11, 8.7, 'Francfort', 'Allemagne'],
    luxembourg: [49.63, 6.17, 'Luxembourg', 'Luxembourg'],
    bruxelles: [50.85, 4.35, 'Bruxelles', 'Belgique'],
    suisse: [46.9, 8.2, 'Suisse', 'Suisse'],
    nottingham: [52.95, -1.15, 'Nottingham', 'Angleterre'],
    dubai: [25.12, 55.38, 'Dubaï', 'Émirats arabes unis'],
    cupertino: [37.33, -122.03, 'Cupertino', 'Californie'],
    sf: [37.78, -122.39, 'San Francisco', 'Californie'],
    stlouis: [38.63, -90.2, 'Saint-Louis', 'Missouri'],
    ottawa: [45.42, -75.7, 'Ottawa', 'Canada'],
    montreal: [45.5, -73.57, 'Montréal', 'Canada'],
    toronto: [43.65, -79.38, 'Toronto', 'Canada']
  };
  const FUSEAU = {
    guadeloupe: 'America/Guadeloupe',
    fdf: 'America/Martinique',
    rome: 'Europe/Rome',
    nottingham: 'Europe/London',
    dubai: 'Asia/Dubai',
    cupertino: 'America/Los_Angeles',
    sf: 'America/Los_Angeles',
    stlouis: 'America/Chicago',
    ottawa: 'America/Toronto',
    montreal: 'America/Toronto',
    toronto: 'America/Toronto'
  }; // les autres vivent à l'heure de Paris
  const ANNUAIRE = {
    'service-public.gouv.fr': ['Service-public', 'paris'],
    'justice.fr': ['Justice.fr', 'paris'],
    'ameli.fr': ["L'Assurance Maladie", 'paris'],
    'april.fr': ['April', 'france'],
    'info.gouv.fr': ['Gouvernement', 'paris'],
    'code.travail.gouv.fr': ['Ministère du Travail', 'paris'],
    'travail-emploi.gouv.fr': ['Ministère du Travail', 'paris'],
    'economie.gouv.fr': ["Ministère de l'Économie", 'paris'],
    'insee.fr': ['Insee', 'montrouge'],
    'urssaf.fr': ['Urssaf', 'france'],
    'assemblee-nationale.fr': ['Assemblée nationale', 'paris'],
    'vie-publique.fr': ['Vie publique', 'paris'],
    'banque-france.fr': ['Banque de France', 'paris'],
    'bancaditalia.it': ["Banque d'Italie", 'rome'],
    'ecb.europa.eu': ['Banque centrale européenne', 'francfort'],
    'ec.europa.eu': ['Eurostat', 'luxembourg'],
    'arcep.fr': ['Arcep', 'paris'],
    'guadeloupe.gouv.fr': ['Préfecture de Guadeloupe', 'guadeloupe'],
    'labonnealternance.apprentissage.beta.gouv.fr': ['La bonne alternance', 'paris'],
    'francetravail.fr': ['France Travail', 'paris'],
    'actionlogement.fr': ['Action Logement', 'paris'],
    'ladom.fr': ['LADOM', 'paris'],
    'euroguidance-france.org': ['Euroguidance France', 'france'],
    'lafinancepourtous.com': ['La finance pour tous', 'paris'],
    'moneyvox.fr': ['MoneyVox', 'rennes'],
    'quechoisir.org': ['UFC-Que Choisir', 'paris'],
    'selectra.info': ['Selectra', 'paris'],
    'toutsurmesfinances.com': ['ToutSurMesFinances', 'france'],
    'francetransactions.com': ['FranceTransactions', 'bussy'],
    'meilleure-carte-bancaire.fr': ['Meilleure carte bancaire', 'france'],
    'pricebank.fr': ['Pricebank', 'sjars'],
    'jechange.fr': ['jechange.fr', 'paris'],
    'optionfinance.fr': ['Option Finance', 'france'],
    'euronews.com': ['Euronews', 'bruxelles'],
    'assurland.com': ['Assurland', 'france'],
    'calcunet.fr': ['Calcunet', 'france'],
    'prix-carburant.eu': ['prix-carburant.eu', 'choisy'],
    'leprixducarburant.com': ['leprixducarburant.com', 'france'],
    'hellio.com': ['Hellio', 'poitiers'],
    'lautomobiliste.fr': ["L'Automobiliste", 'france'],
    'payfit.com': ['PayFit', 'paris'],
    'juritravail.com': ['Juritravail', 'france'],
    'editions-tissot.fr': ['Éditions Tissot', 'france'],
    'lefebvre-dalloz.fr': ['Lefebvre Dalloz', 'france'],
    'legisocial.fr': ['LégiSocial', 'france'],
    'culture-rh.com': ['Culture RH', 'arcon'],
    'formulepaie.fr': ['Formule Paie', 'france'],
    'pyramideapp.fr': ['Pyramide', 'france'],
    'maxcompta.com': ['MaxCompta', 'france'],
    'travail-industrie.com': ['Travail Industrie', 'france'],
    'salairebrut-en-net.fr': ['Salaire brut en net', 'france'],
    'portail-autoentrepreneur.fr': ['Portail auto-entrepreneur', 'france'],
    'jobrise.io': ['JobRise', ''],
    'outlier.ai': ['Outlier', ''],
    'socialmag.news': ['Social Mag', ''],
    'clubic.com': ['Clubic', 'strasbourg'],
    'igen.fr': ['iGeneration', 'france'],
    'macg.co': ['MacGeneration', 'france'],
    'phonandroid.com': ['Phonandroid', 'paris'],
    'shango.media': ['Frandroid', 'france'],
    'siecledigital.fr': ['Siècle Digital', 'mehun'],
    'lemondeinformatique.fr': ['Le Monde informatique', 'levallois'],
    'livebox-news.com': ['Livebox News', 'france'],
    'rci.fm': ['RCI', 'fdf'],
    'maif.fr': ['MAIF', 'niort'],
    'boursobank.com': ['BoursoBank', 'boulogne'],
    'fortuneo.fr': ['Fortuneo', 'france'],
    'hellobank.fr': ['Hello bank!', 'paris'],
    'bforbank.com': ['BforBank', 'defense'],
    'monabanq.com': ['Monabanq', 'ascq'],
    'creditmutuel.fr': ['Crédit Mutuel', 'strasbourg'],
    'caraibe.free.fr': ['Free Caraïbe', 'paris'],
    'mobile.free.fr': ['Free', 'paris'],
    'orange.fr': ['Orange', 'issy'],
    'izly.fr': ['Izly', 'france'],
    'apple.com': ['Apple', 'cupertino'],
    'claude.com': ['Anthropic', 'sf'],
    'myunidays.com': ['UNiDAYS', 'nottingham'],
    'open-meteo.com': ['Open-Meteo', 'suisse'],
    'noping.com': ['NoPing', ''],
    'coinbase.com': ['Coinbase', ''],
    'binance.com': ['Binance', ''],
    'lescrous.fr': ['Les Crous', 'france'],
    'etudiant.gouv.fr': ['etudiant.gouv.fr', 'paris'],
    'la1ere.franceinfo.fr': ['Guadeloupe la 1ère', 'guadeloupe'],
    'guadeloupe.franceantilles.fr': ['France-Antilles', 'guadeloupe'],
    'outremers360.com': ['Outremers360', 'france'],
    '60millions-mag.com': ['60 Millions', 'paris'],
    'previssima.fr': ['Previssima', 'france'],
    'capital.fr': ['Capital', 'france'],
    'francetvinfo.fr': ['Franceinfo', 'paris'],
    'franceinfo.fr': ['Franceinfo', 'paris'],
    'lemonde.fr': ['Le Monde', 'paris'],
    'universfreebox.com': ['Univers Freebox', 'france'],
    'frandroid.com': ['Frandroid', 'france'],
    'developpez.com': ['Developpez.com', 'france'],
    'bing.com': ['Bing Actualités', ''],
    'msn.com': ['MSN', ''],
    'tf1info.fr': ['TF1 Info', 'boulogne'],
    'lerevenu.com': ['Le Revenu', 'france'],
    'leparisien.fr': ['Le Parisien', 'paris'],
    'syntec.fr': ['Fédération Syntec', 'paris'],
    'hellowork.com': ['HelloWork', 'rennes'],
    'zola.fr': ['Zola', 'france'],
    'kohenavocats.com': ['Kohen Avocats', 'france'],
    'fred.stlouisfed.org': ['Réserve fédérale de Saint-Louis', 'stlouis'],
    'open.er-api.com': ['ExchangeRate-API', ''],
    'presse-citron.net': ['Presse-citron', 'france'],
    'silicon.fr': ['Silicon', 'france'],
    'antilla-martinique.com': ['Antilla', ''],
    'zinfos974.com': ['Zinfos974', ''],
    'demarchesadministratives.fr': ['Démarches administratives', 'france'],
    'guichetemplois.gc.ca': ['Guichet-Emplois', 'ottawa'],
    'narcity.com': ['Narcity', 'montreal'],
    '2727coworking.com': ['2727 Coworking', 'montreal'],
    'pvtistes.net': ['PVTistes', 'toronto'],
    'iledefrance-mobilites.fr': ['Île-de-France Mobilités', 'paris'],
    '123loger.com': ['123 Loger', 'dubai']
  };
  const domaine = (u) => {
    const m = /^https?:\/\/([^/?#]+)/i.exec(u || '');
    return m ? m[1].toLowerCase().replace(/^www\./, '') : '';
  };
  function organisme(u) {
    // un site connu, ou son nom de domaine ; la ville seulement quand elle est sûre
    const d = domaine(u) || String(u || '').toLowerCase();
    let k = d;
    while (k && !ANNUAIRE[k]) k = k.includes('.') && k.split('.').length > 2 ? k.slice(k.indexOf('.') + 1) : '';
    return k ? {id: k, nom: ANNUAIRE[k][0], lieu: ANNUAIRE[k][1]} : {id: d, nom: d, lieu: ''};
  }

  const heureLa = (lieu, d) => {
    try {
      return new Intl.DateTimeFormat('fr-FR', {timeZone: FUSEAU[lieu] || 'Europe/Paris', hour: 'numeric', minute: '2-digit', hour12: false})
        .format(d || new Date())
        .replace(':', '\u00a0h\u00a0');
    } catch (e) {
      return '';
    }
  };

  /* ---------- le verdict ---------- */
  // L : [{org, v, le, etat}] (« essai » : une source trouvée par le chasseur, lue mais pas encore comptée) ; o : {tol, auj, vie (jours), coupees (organismes à ignorer), avant (dernière valeur sûre),
  // rdv (le dernier rendez-vous passé, voir rendezVous)}
  function juger(L, o) {
    o = o || {};
    const tol = o.tol == null ? 0.005 : o.tol,
      coupees = o.coupees || [],
      b = B(),
      age = (x) => (o.auj && x.le ? b.diffDays(String(x.le).slice(0, 10), o.auj) : 0);
    const R = (L || []).map((x, k) => {
      const y = Object.assign({k}, x),
        a = age(x),
        v = x.vie != null ? x.vie : o.vie;
      y.age = a;
      y.etat = coupees.includes(x.org)
        ? 'coupee'
        : x.etat === 'essai' && x.v != null
          ? 'essai'
          : x.etat === 'retard'
            ? 'retard'
            : x.etat === 'panne' || x.v == null || !isFinite(x.v)
              ? 'panne'
              : o.bornes && (x.v < o.bornes[0] || x.v > o.bornes[1])
                ? 'impossible'
                : v != null && a > v
                  ? 'vieille'
                  : 'ok';
      return y;
    });
    // un chiffre fixé à date. Dès que quelqu'un l'a relu, ou que le changement est noté, ce qui a été lu avant ce jour-là ne dit plus rien,
    // ni pour ni contre, sauf si c'était déjà le nouveau chiffre. L'ancien chiffre relu sur une page écrite bien avant date d'avant, lui aussi
    const D = o.rdv || null,
      pres = (v, w) => w != null && Math.abs(v - w) <= tol + 1e-9,
      tot = D && b.addDays(D.le, -D.tot),
      lu = (x) => (jourLu(x.le) || '') >= D.le,
      depuis = (x) => lu(x) && !(x.publie && x.publie < tot && (D.ancien == null || pres(x.v, D.ancien))),
      relu = !!D && R.some((x) => x.etat === 'ok' && depuis(x)),
      passe = !!D && (relu || D.note != null);
    if (passe)
      R.forEach((x) => {
        if (x.etat === 'ok' && !depuis(x) && !pres(x.v, D.note)) Object.assign(x, {role: 'avant', rdv: D.le});
      });
    const U = new Map();
    R.filter((x) => x.etat === 'ok' && !x.rdv).forEach((x) => {
      const a = U.get(x.org);
      if (!a || String(x.le) > String(a.le)) U.set(x.org, x);
    }); // un organisme ne compte qu'une fois : sa lecture la plus fraîche
    const G = [];
    [...U.values()]
      .sort((a, c) => String(c.le).localeCompare(String(a.le)) || a.k - c.k)
      .forEach((x) => {
        const g = G.find((q) => Math.abs(q.v - x.v) <= tol + 1e-9);
        if (g) g.L.push(x);
        else G.push({v: x.v, L: [x]});
      });
    // ces jours-là, une page pas encore à jour montre le chiffre d'avant. Elle cède devant le nouveau dès qu'il est noté, donné par deux organismes,
    // daté, ou à égalité. Plus nombreuses que lui, ces pages ne le font pas taire pour autant : je doute
    const z = passe && D.frais ? G.find((g) => pres(g.v, D.ancien)) : null,
      date = (g) => g.L.some((x) => x.publie && x.publie >= tot),
      cede = !!z && G.some((g) => g !== z && (pres(g.v, D.note) || g.L.length >= Math.min(2, z.L.length) || (date(g) && !date(z)))),
      doute = !!z && !cede && G.length > 1;
    if (cede) {
      z.L.forEach((x) => Object.assign(x, {role: 'avant', vieux: true}));
      G.splice(G.indexOf(z), 1);
    }
    // une lecture plus vieille que l'apparition du nouveau chiffre, vu chez deux organismes, ne compte pas contre lui
    const jl = (x) => String(x.le || '').slice(0, 10);
    G.forEach((g) => {
      g.n = g.L.length;
    });
    G.filter((h) => h.L.length >= 2).forEach((h) => {
      const t = h.L.map(jl).sort()[0];
      G.forEach((g) => {
        if (g !== h) g.n = Math.min(g.n, g.L.filter((x) => jl(x) >= t).length);
      });
    });
    G.sort((a, c) => c.n - a.n || String(c.L[0].le).localeCompare(String(a.L[0].le)) || a.L[0].k - c.L[0].k);
    // attend : le rendez-vous est passé et personne n'a relu ce chiffre. Dix jours après, des pages relues qui n'ont pas bougé suffisent
    const out = {
      lectures: R,
      vivantes: G.reduce((a, g) => a + g.L.length, 0),
      accord: [],
      contre: [],
      attend: !!D && !passe && G.length > 0 && !(D.age > 10 && R.some((x) => x.etat === 'ok' && lu(x)))
    };
    if (!G.length) {
      const g =
        o.avant ||
        R.filter((x) => x.v != null && x.etat !== 'impossible' && x.etat !== 'coupee' && x.etat !== 'essai').sort((a, c) =>
          String(c.le).localeCompare(String(a.le))
        )[0];
      return Object.assign(out, {verdict: 'gardee', v: g ? g.v : null, le: g ? g.le : null});
    }
    let g = G[0],
      verdict = doute
        ? 'desaccord'
        : g.n >= 2
          ? G.length > 1 && G[1].n === g.n
            ? 'desaccord'
            : 'sur'
          : G.length > 1
            ? 'desaccord'
            : 'seule';
    if (verdict === 'desaccord' && o.avant) {
      const m = G.find((q) => (doute || q.n === G[0].n) && pres(q.v, o.avant.v));
      if (m) g = m;
    }
    // quand un chiffre vient de changer, ceux qui l'ont lu avant ne sont pas contre lui : leur lecture date
    const debut = g.L.length >= 2 ? g.L.map(jl).sort()[0] : '',
      C = G.filter((q) => q !== g).flatMap((q) => q.L);
    g.L.forEach((x) => {
      x.role = 'accord';
    });
    C.forEach((x) => {
      x.role = jl(x) < debut ? 'avant' : 'contre';
    });
    return Object.assign(out, {
      verdict,
      v: g.v,
      le: g.L.map((x) => String(x.le))
        .sort()
        .pop(),
      accord: g.L,
      contre: C.filter((x) => x.role === 'contre')
    });
  }
  // pourquoi une lecture ne compte plus : faite avant le jour où le chiffre a pu changer, ou page pas encore à jour
  const depassee = (x) => (x.vieux ? "affiche encore l'ancien chiffre" : x.rdv ? 'avant le ' + B().fj(x.rdv) : 'avant le changement');
  const VERDICTS = {
    sur: ['Confirmé', '#46f0d2'],
    officielle: ['Source officielle', '#8fceff'],
    seule: ['Une seule source', '#ffd36a'],
    attend: ['À relire', '#ffd36a'],
    desaccord: ['En désaccord', '#ff8d78'],
    gardee: ['Valeur gardée', '#ff8d78']
  };

  /* ---------- les mesures ---------- */
  let CLE = '',
    LISTE = [];
  function liste(M, robot) {
    if (robot === undefined) robot = robotLu(); // les lectures du matin comptent partout, même pour qui oublie de les demander
    const D = (M.D && M.D.mesures) || [],
      prix = prixLu(),
      cle = [M.today, D.length, M.D.generated_at, robot && robot.lu_le, prix && prix.lu_le].join('|') + (window.__mesures || '');
    if (cle === CLE && LISTE._M === M) return LISTE;
    const X = new Map(((robot && robot.mesures) || []).map((x) => [x.id, x]));
    LISTE = D.map((d) => mesure(M, d, X.get(d.id)))
      .filter((x) => x.v != null)
      .sort((a, c) => a.ordre - c.ordre || a.nom.localeCompare(c.nom));
    LISTE._M = M;
    CLE = cle;
    return LISTE;
  }
  // l'agent et le robot lisent souvent la même page : une seule ligne par organisme, sa lecture la plus fraîche, celle qui compte
  function parOrganisme(L) {
    const R = new Map(),
      compte = (x) => (/^(ok|coupee)$/.test(x.etat) && x.v != null ? (x.role === 'avant' ? 1 : 2) : 0);
    L.forEach((x) => {
      const a = R.get(x.org);
      if (!a || compte(x) > compte(a) || (compte(x) === compte(a) && String(x.le || '') > String(a.le || ''))) R.set(x.org, x);
    });
    return [...R.values()];
  }
  // leur nom dans une phrase : « chez l'Insee », « la Banque de France »
  const ARTICLE = {
    Insee: "l'",
    Urssaf: "l'",
    Arcep: "l'",
    'Assemblée nationale': "l'",
    'Banque centrale européenne': 'la ',
    'Banque de France': 'la ',
    "Banque d'Italie": 'la ',
    'Préfecture de Guadeloupe': 'la ',
    'Fédération Syntec': 'la ',
    'Réserve fédérale de Saint-Louis': 'la ',
    Gouvernement: 'le ',
    'Ministère du Travail': 'le ',
    "Ministère de l'Économie": 'le '
  };
  // les banques « Crédit … » et les mutuelles d'assurance au nom fait de capitales
  const article = (n) => ARTICLE[n] || (/^Crédit /.test(n) ? 'le ' : /^M[A-Z]{3,5}$/.test(n) ? 'la ' : '');
  const leNom = (n) => article(n) + (/^(Gouvernement|Ministère|Préfecture|Fédération|Les )/.test(n) ? n[0].toLowerCase() + n.slice(1) : n);
  // ce que l'agent a noté, puis ce que le robot a vu depuis : chaque fait une seule fois
  const suite = (A, R) =>
    A.concat(
      (R || []).filter((x) => !A.some((y) => y.type === x.type && y.u === x.u && String(y.le).slice(0, 10) === String(x.le).slice(0, 10)))
    );
  function mesure(M, d, r, coupees) {
    const b = B(),
      L = (lire(d.lectures, []) || []).map((x) => {
        const o = organisme(x.u || x.org);
        return {
          org: o.id,
          nom: x.nom || o.nom,
          lieu: o.lieu,
          u: x.u,
          v: x.v == null ? null : +x.v,
          le: x.le,
          publie: jour(x.publie),
          par: x.par || 'agent',
          vie: x.vie,
          note: x.note || '',
          officiel: !!x.officiel,
          etat: x.etat,
          pourquoi: x.pourquoi || '',
          depuisPanne: jour(x.panne_depuis)
        };
      });
    const P = lire(d.param, {}) || {},
      I = indice(P.serie);
    if (r)
      (r.sources || [])
        .filter((s) => /^https?:\/\//.test((s && s.u) || ''))
        .forEach((s) => {
          const o = organisme(s.u || s.org);
          L.push({
            org: o.id,
            nom: s.nom || o.nom,
            lieu: o.lieu,
            u: s.u,
            v: s.etat === 'panne' ? null : s.v,
            le: s.le,
            par: 'robot',
            officiel: !!s.officiel,
            publie: jour(s.publie),
            etat: s.etat === 'panne' && /^affiche encore/.test(s.pourquoi || '') ? 'retard' : s.etat,
            pourquoi: s.pourquoi || '',
            depuisPanne: s.panne_depuis,
            vie: 3
          });
        });
    if (I) {
      // une page écrite avant l'indice parle d'un mois plus ancien : elle ne le confirme pas, et ne le contredit pas
      L.forEach((x) => {
        if (I.maj && x.v != null && !x.etat && String(x.publie || jourLu(x.le) || I.maj) < I.maj)
          Object.assign(x, {etat: 'retard', pourquoi: 'donne un mois plus ancien'});
      });
      L.unshift({
        org: 'insee.fr',
        nom: 'Insee',
        lieu: 'montrouge',
        u: I.u,
        v: I.v,
        le: I.lu,
        publie: I.maj,
        par: 'robot',
        officiel: true,
        note: "calculé sur l'indice " + b.deM(I.mois)
      });
    }
    const HD = (lire(d.histoire, []) || [])
        .map((x) => ({du: jour(x.du), v: x.v == null ? NaN : +x.v}))
        .filter((x) => x.du && isFinite(x.v))
        .sort((a, c) => a.du.localeCompare(c.du)),
      H = I ? HD.filter((x) => x.du < I.H[0].du).concat(I.H) : HD,
      bornes = lire(d.bornes, null),
      p = lire(d.prochain, null),
      z = H.length ? H[H.length - 1] : null,
      rdv = rendezVous(p, H, M.today);
    const J = juger(L, {
      tol: d.tolerance,
      auj: M.today,
      vie: d.vie == null ? 45 : d.vie,
      bornes,
      coupees,
      avant: z ? {v: z.v, le: z.du} : null,
      rdv
    });
    const m = Object.assign(
      {
        id: d.id,
        nom: d.nom || d.id,
        detail: d.detail || '',
        unite: d.unite || '',
        dec: d.dec == null ? 2 : d.dec,
        groupe: d.groupe || 'prix',
        ordre: d.ordre == null ? 50 : d.ordre,
        impact: d.impact || '',
        param: P,
        tol: d.tolerance == null ? 0.005 : d.tolerance,
        bornes,
        vie: d.vie == null ? 45 : d.vie,
        fin: jour(d.fin),
        rdv: p,
        rdvPasse: rdv && rdv.le,
        explique: I ? I.mots(d.explique) : d.explique || '',
        rythme: +d.rythme || 30,
        guet: (lire(d.guet, []) || []).map(jour).filter(Boolean).sort(),
        evenements: suite(lire(d.evenements, []) || [], r && r.evenements),
        histSource: I ? {n: 'Insee, indice des prix à la consommation', u: I.u} : lire(d.histoire_source, null),
        offre: !!d.offre,
        D: d,
        R: r || null
      },
      J
    );
    m.lu =
      L.filter((x) => x.le && x.v != null)
        .map((x) => String(x.le))
        .sort()
        .pop() || null;
    // un cours change tous les jours : la page n'en connaît que quelques jours, elle ne dit jamais « du 11 au 18 »
    m.cours = m.rythme <= 5 && !m.offre && H.length > 1;
    if (I) {
      // un chiffre par mois. Deux organismes en donnent déjà un autre, lu après l'indice : c'est la première estimation du mois d'après
      const tot = m.v != null && Math.abs(m.v - I.v) > m.tol + 1e-9;
      m.mois = tot ? b.nextM(I.mois) : I.mois;
      if (tot) H.push({du: m.mois + '-01', v: m.v});
      m.detail = m.detail.replace(/,[^,]*$/, '') + ', ' + b.fml(m.mois);
    } else if (m.cours && m.v != null) {
      const x = m.accord.find((y) => y.v === m.v) || m.accord[0],
        z = H[H.length - 1],
        j = (x && (x.publie || jourLu(x.le))) || z.du;
      m.detail = 'cours du ' + b.fj(j);
      if (j > z.du && m.v !== z.v) H.push({du: j, v: m.v});
    } else if (m.v != null && H.length && Math.abs(H[H.length - 1].v - m.v) > m.tol + 1e-9) {
      // le chiffre vient de changer : le jour écrit sur la page, celui où le robot l'a vu changer, sinon celui de la lecture
      const z = H[H.length - 1].du,
        vu = m.accord.map((x) => {
          const e = m.evenements.filter((y) => y.type === 'change' && y.u === x.u && String(y.le) > z).pop();
          return x.publie && x.publie > z && x.publie <= M.today ? x.publie : (e && jour(e.le)) || jourLu(x.le) || M.today;
        });
      H.push({du: jour(d.depuis) && jour(d.depuis) > z ? jour(d.depuis) : leJour(m.rdv, vu.sort()[0] || M.today, z), v: m.v});
    }
    m.badge = m.attend
      ? 'attend'
      : m.verdict === 'seule' && L.some((x) => x.officiel && x.org === m.accord[0].org)
        ? 'officielle'
        : m.verdict;
    // ce qu'un calcul peut prendre : le chiffre confirmé, ou donné par celui qui le fixe ; sinon le dernier qui l'a été, avec sa date
    m.tenu = m.v != null && (m.verdict === 'sur' || m.badge === 'officielle') ? {v: m.v, sur: true} : z ? {v: z.v, du: z.du} : null;
    m.histoire = H;
    const k = H.length - 1;
    m.depuis = k >= 0 ? H[k].du : jour(d.depuis);
    m.prochain = m.attend ? m.rdv : suivant(m.rdv, M.today, jourLu(m.lu), m.depuis);
    // le robot relit chaque matin ce qu'il sait lire : la prochaine lecture est la sienne, pas celle de l'agent
    m.robot =
      L.filter((x) => x.par === 'robot' && x.v != null && x.le && !/^(panne|essai)$/.test(x.etat || ''))
        .map((x) => jourLu(x.le))
        .sort()
        .pop() || null;
    m.relire = m.robot && b.diffDays(m.robot, M.today) <= 1 ? (m.robot === M.today ? b.addDays(M.today, 1) : M.today) : relire(m, M.today);
    m.avant = k >= 1 ? H[k - 1] : null;
    m.evol = m.avant ? +(m.v - m.avant.v).toFixed(Math.max(2, m.dec)) : null;
    m.evolPc = m.avant && m.avant.v ? (m.v / m.avant.v - 1) * 100 : null;
    return m;
  }
  // chaque chiffre a son rythme : relu tous les N jours, et le jour précis où il peut bouger
  function relire(m, auj) {
    if (!m.lu) return auj;
    const l = jourLu(m.lu),
      a = B().addDays(l, m.rythme),
      q = m.rdv || m.prochain, // le rendez-vous tel que l'agent l'a écrit : passé et pas encore relu, il compte toujours
      p = q && jour(q.le),
      g = m.guet
        .concat(p ? [p] : [])
        .filter((x) => x > l)
        .sort()[0];
    return g && g < a ? g : a;
  }
  const prixLu = () => {
    try {
      return window.NEO && window.NEO.capteur ? window.NEO.capteur('prix') : null;
    } catch (e) {
      return null;
    }
  };
  const trouver = (M, id) => liste(M, robotLu()).find((x) => x.id === id) || null;
  const robotLu = () => {
    try {
      return window.NEO && window.NEO.capteur ? window.NEO.capteur('mesures') : null;
    } catch (e) {
      return null;
    }
  };
  const sans = (M, m, coupees) => mesure(M, m.D, m.R, coupees); // la même mesure si ces organismes se taisaient
  function valeur(id, secours) {
    const M = window.__M || (window.NEO || {}).M;
    if (!M || !M.D) return secours;
    const m = trouver(M, id);
    return m && m.verdict === 'sur' ? m.v : secours;
  }
  // écrire une mesure : « 1 897,35 € », « 2,07 € », « 1,7 % »
  function ecrire(m, v) {
    const x = v == null ? m.v : v;
    if (x == null) return '?';
    const n = x.toLocaleString('fr-FR', {minimumFractionDigits: m.dec, maximumFractionDigits: m.dec}).replace(/\u202f/g, '\u00a0'),
      u = m.unite;
    return /^€|%|\$/.test(u) ? n + '\u00a0' + u.charAt(0) : u ? n + '\u00a0' + u : n;
  }

  // un taux qui passe de 1,5 % à 1,7 % gagne 0,2 point, pas 0,2 %
  function ecrireEcart(m, d) {
    const x = ecrire(m, Math.abs(d));
    return (d > 0 ? '+' : '−') + (/^%/.test(m.unite) ? x.replace(/\u00a0%$/, '\u00a0' + (Math.abs(d) >= 2 ? 'points' : 'point')) : x);
  }

  /* ---------- ce que ça change pour toi ---------- */
  function paye(M) {
    // ta paye est une part du SMIC : le taux et les retenues viennent de ta dernière vraie fiche
    const R = (M.profil && M.profil.revenus) || [],
      q = R.filter((x) => /réel/i.test(x.statut || '')).pop(),
      c = R.find((x) => String(x.du) <= B().nextM(M.cur) && B().nextM(M.cur) <= String(x.au || '9999')) || q,
      t = c && /(\d+(?:,\d+)?)\s*%\s*du SMIC/.exec(c.base || ''),
      s = q && /\(([\d\s\u00a0\u202f]+,\d\d)\s*€\)/.exec(q.base || '');
    if (!c || !t || !s) return null;
    const taux = parseFloat(t[1].replace(',', '.')) / 100,
      smic = parseFloat(s[1].replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')),
      sur = q.brut - smic / 2,
      ret = sur > 0 ? (q.brut - q.net) / sur : 0,
      sm = /\(([\d\s\u00a0\u202f]+,\d\d)\s*€\)/.exec(c.base || ''),
      // les vrais taux, quand ils ont été lus sur tes fiches de paie : la retraite et la CSG sur ce qui dépasse la moitié du SMIC,
      // et la CSG sur la mutuelle payée par l'employeur
      z = (M.profil && M.profil.retenues) || null;
    return {
      taux,
      ret,
      exact: !!z,
      compte: B().n(c.net) + B().n(c.resto), // avant la part des titres-restaurant
      resto: B().n(c.resto), // cette part : retirée de la paye, elle n'arrive pas sur le compte
      brut: c.brut,
      smicUtilise: sm ? parseFloat(sm[1].replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')) : null,
      brutDe: (x) => B().r2(taux * x),
      net: (brut, x) => {
        const d = Math.max(0, brut - x / 2);
        return brut - (z ? d * z.retraite + (d * z.part_csg + B().n(z.mutuelle)) * z.csg : ret * d);
      }
    };
  }
  function moisHabituel(M, cat) {
    // ce que ce poste te coûte par mois : ton budget s'il en a un, sinon la médiane des six derniers mois complets
    const e = (M.D.enveloppes || []).find((x) => x.categorie === cat && x.type === 'variable');
    if (e && B().n(e.budget) > 0) return B().n(e.budget);
    const L = M.months
      .filter((m) => m < M.cur)
      .slice(-6)
      .map((m) => ((M.stat[m] || {}).cat || {})[cat] || 0);
    return L.length ? B().r2(B().median(L)) : 0;
  }
  const IMPACTS = {
    smic(M, m) {
      const p = paye(M);
      if (!p) return null;
      const f = (x) => p.net(p.brutDe(x), x) - p.resto;
      return {
        mois: null,
        court: B().eur0(Math.round(f(m.v))) + ' de paye',
        t:
          'Ta paye est ' +
          Math.round(p.taux * 100) +
          '\u00a0% du SMIC : ' +
          B().eur(p.brutDe(m.v)) +
          ' brut, environ ' +
          B().eur0(Math.round(f(m.v))) +
          ' sur ton compte' +
          (p.resto > 0 ? ', ta part de la carte resto (' + B().eur0(p.resto) + ') une fois retirée.' : '.'),
        curseur: {
          nom: 'Si le SMIC passait à',
          min: Math.floor(m.v / 100 - 1) * 100,
          max: Math.floor(m.v / 100 + 3) * 100,
          pas: 5,
          f: (x) => ({v: f(x) - f(m.v), per: 'mois', t: 'Ta paye : environ ' + B().eur0(Math.round(f(x))) + ' par mois'})
        }
      };
    },
    gazole(M, m) {
      const h = moisHabituel(M, 'Essence'),
        l = h / m.v;
      return {
        court: h ? Math.round(l) + ' litres pour ' + B().eur0(h) : '',
        t:
          '30 € te donnent ' +
          (30 / m.v).toLocaleString('fr-FR', {maximumFractionDigits: 1}) +
          ' litres.' +
          (h ? ' Ton budget de ' + B().eur0(h) + ' par mois fait ' + Math.round(l) + ' litres.' : ''),
        curseur: h
          ? {
              nom: 'Si le litre passait à',
              min: 1.5,
              max: 2.8,
              pas: 0.01,
              f: (x) => ({v: -(x - m.v) * l, per: 'mois', t: Math.round(l) + ' litres : ' + B().eur(l * x) + ' par mois'})
            }
          : null
      };
    },
    dollar(M, m) {
      const D = +(m.param.dollars || 0),
        c = m.param.categorie,
        d = M.ops
          .filter((o) => o.cat === c && o.montant < 0)
          .sort((a, z) => a.date.localeCompare(z.date))
          .pop();
      if (!D) return null;
      return {
        court: (m.param.nom || 'Abonnement') + ' : ' + B().eur(D / m.v),
        t:
          (m.param.nom || 'Ton abonnement') +
          ' coûte ' +
          D +
          '\u00a0$ : environ ' +
          B().eur(D / m.v) +
          ' au cours du jour.' +
          (d ? ' Ton dernier prélèvement : ' + B().eur(-d.montant) + ' le ' + B().fj(d.date) + '.' : ''),
        curseur: {
          nom: 'Si un euro valait',
          min: 0.95,
          max: 1.25,
          pas: 0.005,
          f: (x) => ({v: D / m.v - D / x, per: 'mois', t: D + '\u00a0$ : ' + B().eur(D / x) + ' par mois'})
        }
      };
    },
    livret(M, m) {
      const plaf = +(m.param.plafond || 0);
      return {
        court: B().eur0(Math.round(10 * m.v)) + ' pour 1\u00a0000 €',
        t: '1\u00a0000 € laissés un an y gagnent ' + B().eur(10 * m.v) + '.' + (m.param.note ? ' ' + m.param.note : ''),
        curseur: {
          nom: 'Avec un taux de',
          min: 0,
          max: 6,
          pas: 0.1,
          f: (x) => ({v: 10 * x - 10 * m.v, per: 'an', t: '1\u00a0000 € y gagnent ' + B().eur(10 * x) + ' en un an'})
        },
        plafond: plaf
      };
    },
    syntec(M, m) {
      const p = paye(M),
        s = trouver(M, 'smic'),
        S = s ? s.v : p && p.smicUtilise;
      if (!p || !S) return null;
      const t = +(m.param.taux || 0.55),
        a = p.brutDe(S),
        f = (x) => {
          const br = Math.max(a, B().r2(t * x));
          return p.net(br, S) - p.net(a, S);
        },
        g = f(m.v);
      return {
        court: g > 0 ? '+' + B().eur0(Math.round(g)) + '/mois si tu y es' : 'rien de plus pour toi',
        t:
          'Si ta fiche dit « ' +
          (m.param.position || 'ETAM 2.3') +
          ' », ta paye se calcule là-dessus : ' +
          B().eur(B().r2(t * m.v)) +
          ' brut au lieu de ' +
          B().eur(a) +
          (g > 0 ? ', environ ' + B().eur0(Math.round(g)) + ' de plus par mois.' : ', donc rien ne change.'),
        curseur: {
          nom: 'Si ce minimum passait à',
          min: 1900,
          max: 2400,
          pas: 5,
          f: (x) => ({v: f(x), per: 'mois', t: Math.round(t * 100) + '\u00a0% : ' + B().eur(B().r2(t * x)) + ' brut par mois'})
        }
      };
    },
    bareme(M, m) {
      const I = A().impotAn;
      if (!I) return null;
      const h = M.traj ? M.profil.revenus.find((x) => String(x.du) <= M.traj.hireM && M.traj.hireM <= String(x.au || '9999')) : null,
        n = h ? h.net : 2000;
      return {
        court: M.profil && M.profil.contrat && String(M.profil.contrat.fin || '') < M.today ? 'déjà retiré' : 'rien à payer',
        t:
          M.profil &&
          M.profil.contrat &&
          /apprenti/i.test(String(M.profil.contrat.type || '')) &&
          !(String(M.profil.contrat.fin || '') < M.today)
            ? "Apprenti, tu n'en paies pas : ton salaire est exonéré jusqu'au SMIC annuel. À l'embauche, l'impôt est déjà retiré des montants que je t'affiche."
            : "L'impôt est déjà retiré des montants que je t'affiche.",
        curseur: {
          nom: 'Avec un salaire versé de',
          v0: n,
          unite: '€/mois',
          dec: 0,
          min: 1200,
          max: 4000,
          pas: 50,
          f: (x) => {
            let k = x;
            for (let i = 0; i < 40; i++) k = x + I(k * 12, true) / 12;
            const im = I(k * 12, true);
            return {v: null, per: 'an', t: im ? 'Impôt : ' + B().eur0(im) + ' par an, déjà retirés' : "Pas d'impôt à payer"};
          }
        }
      };
    },
    inflation(M, m) {
      const L = M.months
          .filter((x) => x < M.cur)
          .slice(-6)
          .map((x) => (M.stat[x] || {}).dep || 0),
        h = L.length ? B().median(L) : 0;
      return {
        court: h ? '+' + B().eur0(h - h / (1 + m.v / 100)) + ' par mois' : '',
        t:
          'Ce qui coûtait 100 € il y a un an en coûte ' +
          B().eur(100 + m.v) +
          '.' +
          (h ? ' Sur ' + B().eur0(h) + " de dépenses par mois, c'est " + B().eur0(h - h / (1 + m.v / 100)) + '.' : ''),
        curseur: {
          nom: 'Si les prix montaient de',
          min: -1,
          max: 8,
          pas: 0.1,
          f: (x) => ({v: (-h * x) / 100, per: 'mois', t: 'Dans un an, les mêmes achats : ' + B().eur0(h * (1 + x / 100)) + ' par mois'})
        }
      };
    },
    retenue(M, m) {
      // ce que ta dernière vraie fiche de paye dit de cette limite
      const R = (M.profil && M.profil.revenus) || [],
        q = R.filter((x) => /réel/i.test(x.statut || '')).pop(),
        s = q && /\(([\d\s\u00a0\u202f]+,\d\d)\s*€\)/.exec(q.base || '');
      if (!s) return null;
      const b = B(),
        h = m.histoire.filter((x) => x.du <= String(q.du).slice(0, 7) + '-31').pop() || m,
        l = h.v,
        sur = b.r2(q.brut - l);
      return {
        court: b.eur(b.r2(q.brut - q.net)) + ' retenus',
        t:
          sur > 0
            ? 'Sur ta fiche de ' +
              b.eur(q.brut) +
              ' brut, ' +
              b.eur(sur) +
              ' dépassaient la limite : ' +
              b.eur(b.r2(q.brut - q.net)) +
              " ont été retenus, tout le reste t'est revenu."
            : "Ta paye est sous la limite : rien n'est retenu."
      };
    },
    bce(M) {
      return {
        court: "pas d'effet direct",
        t: 'Aucun effet direct sur ton compte. Le prochain qui te touche : le Livret A du 1er août 2027.'.replace(
          'du 1er août 2027',
          M.today < '2027-08-01' ? 'du 1er août 2027' : 'suivant'
        )
      };
    },
    claude(M, m) {
      const c = m.param.categorie,
        L = M.ops
          .filter((o) => o.cat === c && o.montant < 0)
          .sort((a, z) => a.date.localeCompare(z.date))
          .slice(-3),
        d = trouver(M, 'dollar'),
        b = B();
      return {
        court: L.length ? b.eur(-L[L.length - 1].montant) + ' en ' + b.MOISL[+L[L.length - 1].date.slice(5, 7) - 1] : '',
        t:
          (L.length ? 'Tes derniers prélèvements : ' + L.map((o) => b.eur(-o.montant) + ' le ' + b.fj(o.date)).join(', ') + '. ' : '') +
          (d && d.v ? 'Au cours du jour, le prochain ferait ' + b.eur(m.v / d.v) + '.' : '')
      };
    },
    prixfrance(M) {
      // 2 % de hausse des prix font monter le SMIC, donc ta paye
      const p = paye(M),
        s = trouver(M, 'smic');
      if (!p || !s) return null;
      const f = (x) => p.net(p.brutDe(x), x),
        g = f(s.v * 1.02) - f(s.v);
      return {
        court: '2\u00a0% : +' + B().eur0(Math.round(g)) + ' de paye',
        t:
          'Dès que les prix prennent 2\u00a0% depuis la dernière hausse, le SMIC suit tout seul. Pour toi, 2\u00a0% font ' +
          B().eur0(Math.round(g)) +
          ' de plus par mois.'
      };
    },
    offre(M, m) {
      const p = window.PISTES ? window.PISTES.trouver(M, m.param.piste) : null;
      if (!p) return null;
      const j = m.fin ? B().diffDays(M.today, m.fin) : null;
      return {
        piste: p.id,
        court:
          p.statut === 'finie'
            ? 'fait'
            : p.statut === 'ecartee'
              ? 'écartée'
              : p.gain > 0
                ? '+' + B().eur0(p.gain) + ' pour toi'
                : 'une de tes pistes',
        t:
          (p.statut === 'finie'
            ? 'Fait.'
            : p.statut === 'ecartee'
              ? "Tu l'as écartée."
              : p.gain > 0
                ? 'Pour toi : ' + B().eur0(p.gain) + ' en un an' + (p.fraisAn > 0 ? ', ses frais déjà retirés.' : '.')
                : "C'est une de tes pistes.") + (j != null && j >= 0 ? ' Encore ' + B().plural(j, 'jour') + '.' : '')
      };
    },
    prix(M, m) {
      // un abonnement : le prix officiel face à ce que tu paies
      const paie = m.param.enveloppe
          ? B().n(((M.D.enveloppes || []).find((e) => e.categorie === m.param.enveloppe) || {}).budget)
          : +(m.param.paie || 0),
        d = B().r2(paie - m.v);
      return paie
        ? {
            court: 'tu paies ' + B().eur(paie),
            t:
              'Tu paies ' +
              B().eur(paie) +
              (d > 0.004
                ? ' : ' + B().eur(d) + ' de plus par mois.'
                : d < -0.004
                  ? ' : ' + B().eur(-d) + ' de moins que ce prix.'
                  : ', le même prix.'),
            mois: d,
            piste: m.param.piste || ''
          }
        : null;
    }
  };
  function impact(M, m) {
    const f = IMPACTS[m.impact];
    try {
      return f ? f(M, m) : null;
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  /* ---------- les chiffres utilisés par tes calculs sont-ils encore bons ? ---------- */
  function ecarts(M) {
    const L = liste(M, robotLu()),
      R = [],
      p = paye(M),
      E = A().ECO || {},
      S = A().SYNTEC || {},
      // ecrit : ce chiffre est écrit dans le programme, l'agent ne peut pas le changer (les autres viennent des données)
      add = (id, utilise, ou, ecrit) => {
        const m = L.find((x) => x.id === id);
        if (m && utilise != null && m.verdict === 'sur' && Math.abs(m.v - utilise) > m.tol + 1e-9) R.push({m, utilise, ou, ecrit: !!ecrit});
      };
    add('smic', p && p.smicUtilise, 'ta paye prévue');
    // le taux dont le calcul se sert vraiment (appliquer() l'a déjà remplacé), pas celui écrit au départ dans le programme
    add('livret-a', E.livretA != null ? E.livretA * 100 : null, 'ta trajectoire avec un livret');
    add('lep', E.lep != null ? E.lep * 100 : null, 'ta trajectoire avec un livret');
    const e = (S.etam || []).find((x) => /2\.3/.test(x[0]));
    add('syntec-23', e && e[1], 'le minimum Syntec', 1);
    add('bareme', E.bareme && E.bareme[0][0], "ton impôt après l'embauche", 1);
    return R;
  }
  function appliquer(M, E) {
    // un taux sûr remplace celui écrit dans la page ; l'ancien reste sous …0 pour pouvoir le dire
    if (!M || !M.D || !(M.D.mesures || []).length || !E) return;
    for (const [id, k] of [
      ['livret-a', 'livretA'],
      ['lep', 'lep']
    ]) {
      if (E[k + '0'] == null) E[k + '0'] = E[k];
      const m = liste(M, robotLu()).find((x) => x.id === id);
      E[k] = m && m.tenu ? B().r2(m.tenu.v * 1000) / 100000 : E[k + '0'];
    }
    // la source affichée sous la trajectoire suit le taux : son jour, et une page qui donne les deux livrets s'il y en a une
    const S = A().SRC,
      a = trouver(M, 'livret-a'),
      l = trouver(M, 'lep');
    if (!S || !S.livrets) return;
    S.livrets0 = S.livrets0 || S.livrets;
    S.livrets = S.livrets0;
    const du = a && a.tenu && (a.tenu.sur ? a.depuis : a.tenu.du);
    if (!du) return;
    const nom = 'Taux des livrets au ' + B().fj(du) + ' ' + du.slice(0, 4);
    if (!a.tenu.sur) {
      S.livrets = [nom, S.livrets0[1]];
      return;
    }
    const x = a.accord.find((y) => l && l.accord.some((z) => z.u === y.u)) || a.accord.find((y) => y.officiel) || a.accord[0];
    if (x && nom !== S.livrets0[0]) S.livrets = [nom, B().esc(x.u)];
  }

  const USAGES = {
    smic: 'Ta paye prévue, mois par mois.',
    'sans-retenue': "Le passage de ton brut à ton net d'apprenti.",
    'syntec-23': 'Le levier salaire et ta lettre à la paie.',
    bareme: "Ton salaire versé après l'embauche : l'impôt en est déjà retiré.",
    'livret-a': "Ta trajectoire jusqu'en 2034 avec un livret.",
    lep: "Ta trajectoire jusqu'en 2034 avec un livret.",
    gazole: 'Le nombre de litres que ton budget essence achète.',
    dollar: 'Ce que Claude te coûtera au prochain prélèvement.',
    'prix-guadeloupe': "L'inflation de tes propres achats, dans Explorer.",
    'prix-france': "L'inflation de tes propres achats, dans Explorer."
  };
  const usage = (m) => USAGES[m.id] || (m.param.piste ? 'Une enseigne de ta rue des gains.' : '');

  /* ---------- les thèmes : le même tri partout (la Terre, les chiffres, le fil) ---------- */
  const THEMES = [
    ['paye', 'Ta paye'],
    ['comptes', 'Tes comptes'],
    ['voiture', 'Ta voiture'],
    ['factures', 'Tes factures'],
    ['prix', 'Les prix'],
    ['aides', 'Tes aides'],
    ['projets', 'Tes projets']
  ];
  const TH = {
    assurance: 'voiture',
    telephonie: 'factures',
    banque: 'comptes',
    epargne: 'comptes',
    telephone: 'factures',
    abonnement: 'factures',
    economiser: 'factures',
    voiture: 'voiture',
    logement: 'aides',
    aides: 'aides',
    rh: 'paye',
    salaire: 'paye',
    revenus: 'paye',
    gagner: 'paye',
    emploi: 'paye',
    apprenti: 'paye',
    carriere: 'paye',
    paye: 'paye',
    comptes: 'comptes',
    factures: 'factures',
    prix: 'prix',
    courses: 'prix',
    projets: 'projets'
  };
  const THCALC = {
    bdf: 'prix',
    insee: 'prix',
    bqp: 'prix',
    bqpgouv: 'prix',
    livrets: 'comptes',
    epargne: 'comptes',
    patrimoine: 'comptes',
    bareme: 'paye',
    dom: 'paye',
    apprenti: 'paye',
    dev: 'paye',
    syntec: 'paye',
    d6222: 'paye',
    particip: 'paye',
    hsup: 'paye',
    mutuelle: 'paye',
    mutuelleDisp: 'paye',
    arcep: 'factures',
    carbu: 'voiture',
    loyers: 'projets',
    mtlSal: 'projets',
    mtlNet: 'projets',
    mtlLoyer: 'projets',
    stm: 'projets',
    navigo: 'projets',
    pvt: 'projets',
    change: 'projets'
  };
  const theme = (x) =>
    TH[
      String(x || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
    ] || null;

  /* ---------- toutes tes sources, une fois chacune ---------- */
  function sources(M, o) {
    o = o || {};
    const G = new Map(),
      auj = M.today;
    const mettre = (u, le, par, quoi, nom) => {
      const g = organisme(u);
      if (!g.id) return;
      let x = G.get(g.id);
      if (!x) G.set(g.id, (x = {id: g.id, nom: nom || g.nom, lieu: g.lieu, L: [], le: null, par: {}, th: {}}));
      const d = le ? String(le) : null;
      x.par[par] = 1;
      if (d && (!x.le || d > x.le)) x.le = d;
      if (quoi.th) x.th[quoi.th] = 1;
      if (!x.L.some((y) => y.type === quoi.type && y.id === quoi.id)) x.L.push(Object.assign({u, le: d, par}, quoi));
    };
    liste(M, o.robot || robotLu()).forEach((m) =>
      // la lecture qui compte d'abord : c'est elle que la source montre
      parOrganisme(m.lectures)
        .concat(m.lectures)
        .forEach((x) =>
          mettre(x.u || x.org, x.le, x.par, {
            type: 'mesure',
            id: m.id,
            t: m.nom,
            v: x.v,
            etat: x.etat,
            role: x.role,
            pourquoi: x.role === 'avant' ? depassee(x) : x.pourquoi,
            muette: !!x.depuisPanne || x.etat === 'panne',
            groupe: m.groupe,
            th: theme(m.groupe)
          })
        )
    );
    const P = window.PISTES ? new Map(window.PISTES.liste(M).map((p) => [p.vid, p])) : new Map();
    (M.D.veille || []).forEach((v) => {
      const le = jour(v.verifie_le) || jour(v.date),
        p = P.get(v.id),
        q = {
          type: p ? 'piste' : 'fiche',
          id: p ? p.id : v.id,
          t: p ? p.nom : v.titre,
          groupe: p ? p.groupe : 'info',
          th: theme(p && p.groupe) || theme(v.theme) || theme(v.categorie) || 'aides'
        };
      [v.lien]
        .concat((lire(v.sources, []) || []).map((s) => (s && s.u) || s))
        .filter((u) => /^https:/.test(u || ''))
        .forEach((u) => mettre(u, le, 'agent', q));
    });
    (M.D.fil || []).forEach((f) => {
      [lire(f.source, null)]
        .concat(lire(f.autres, []) || [])
        .filter((s) => s && /^https:/.test(s.u || ''))
        .forEach((s) =>
          mettre(s.u, jour(f.verifie_le) || jour(f.date), f.par || 'agent', {
            type: 'fil',
            id: f.id,
            t: f.titre,
            groupe: 'info',
            th: (lire(f.themes, []) || []).map(theme).filter(Boolean)[0] || 'prix'
          })
        );
    });
    const S = A().SRC || {};
    Object.keys(S).forEach((k) =>
      mettre(S[k][1], A().SRC_LE || null, 'agent', {type: 'calcul', id: k, t: S[k][0], groupe: 'calcul', th: THCALC[k] || 'projets'})
    );
    if (o.prix)
      mettre('https://bdm.insee.fr/', o.prix, 'robot', {
        type: 'prix',
        id: 'prix',
        t: 'Les prix en France et en Guadeloupe',
        groupe: 'prix',
        th: 'prix'
      });
    // les sites où le robot cherche ses titres : ceux qu'il a gardés ce matin, ou la page lue s'il n'y avait rien pour toi
    (o.titres || [])
      .filter((s) => !s.muet)
      .forEach((s) => {
        if (s.L.length)
          s.L.slice(0, 12).forEach((t) => mettre(s.u, o.lus, 'robot', {type: 'titre', id: t.id, t: t.t, groupe: 'info', th: t.th}, s.nom));
        else
          mettre(
            s.u,
            o.lus,
            'robot',
            {
              type: 'page',
              id: 'titres-' + s.id,
              t: B().plural(s.titres, 'titre lu', 'titres lus') + ' ce matin, aucun pour toi',
              groupe: 'info',
              th: null
            },
            s.nom
          );
      });
    if (o.meteo)
      mettre('https://open-meteo.com/', o.meteo, 'page', {
        type: 'meteo',
        id: 'meteo',
        t: 'La météo au-dessus de toi',
        groupe: 'info',
        th: null
      });
    return [...G.values()]
      .map((x) => {
        x.age = x.le ? Math.max(0, B().diffDays(jourLu(x.le), auj)) : null;
        x.par = Object.keys(x.par);
        x.th = Object.keys(x.th);
        return x;
      })
      .sort((a, c) => String(c.le).localeCompare(String(a.le)) || c.L.length - a.L.length || a.nom.localeCompare(c.nom));
  }
  // ce qui est arrivé à tes sources : panne, remplacement, nouvelle venue ; écrit au moment où c'est arrivé
  function evenements(M) {
    return liste(M, robotLu())
      .flatMap((m) =>
        m.evenements.map((e) => ({m, le: String(e.le), type: e.type, u: e.u, nom: e.nom || organisme(e.u).nom, t: e.t || ''}))
      )
      .sort((a, c) => c.le.localeCompare(a.le));
  }
  // l'agent et le robot lisent parfois la même page : elle ne se tait que si son dernier essai a échoué
  const muet = (x) => !!x.depuisPanne || x.etat === 'panne' || x.etat === 'vieille',
    essaye = (x) => String((muet(x) && x.par !== 'robot' && x.depuisPanne) || jourLu(x.le) || ''),
    repond = (m, x) => m.lectures.some((y) => y.org === x.org && !muet(y) && y.v != null && essaye(y) >= essaye(x));
  function sante(M) {
    // où en est chaque chiffre, et lesquels tomberaient si une seule source se taisait
    const L = liste(M, robotLu()),
      n = (k) => L.filter((m) => m.badge === k).length;
    return {
      L,
      n: L.length,
      sur: n('sur'),
      officielle: n('officielle'),
      seule: n('seule'),
      attend: n('attend'),
      desaccord: n('desaccord'),
      gardee: n('gardee'),
      pannes: L.flatMap((m) => m.lectures.filter((x) => muet(x) && !repond(m, x)).map((x) => ({m, x}))),
      fragiles: L.filter((m) => m.verdict !== 'sur'),
      lectures: L.reduce((a, m) => a + m.lectures.filter((x) => x.v != null).length, 0)
    };
  }
  window.MESURES = {
    usage,
    LIEUX,
    FUSEAU,
    heureLa,
    THEMES,
    theme,
    evenements,
    sante,
    relire,
    leJour,
    suivant,
    rendezVous,
    indice,
    ANNUAIRE,
    VERDICTS,
    organisme,
    leNom,
    parOrganisme,
    domaine,
    juger,
    depassee,
    liste,
    trouver,
    sans,
    valeur,
    ecrire,
    ecrireEcart,
    impact,
    ecarts,
    appliquer,
    sources,
    paye,
    moisHabituel,
    jourLu,
    robotLu
  };
})();
