'use strict';
/* Lecteur de libellés bancaires : marchand, ville, type d'opération, et catégorie apprise sur tes 3 ans d'opérations.
   Le même fichier sert à la page (navigateur) et au robot de la banque (Node). Aucun appel réseau, aucune donnée ici :
   les villes et enseignes de ta vie sont dans reperes.json, dans ton dépôt privé (configurer).
   lire(libellé) → {type, marchand, cle, ville, zone, enLigne}
   apprendre(opérations, règles) → modèle ; classer(modèle, libellé, montant) → {cat, confiance, raison}
   evaluer(opérations, règles) → justesse mesurée en rejouant ton histoire dans l'ordre (chaque opération devinée avec celles d'avant). */
(function (racine, fabrique) {
  const api = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = api;
  racine.MARCHANDS = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const nu = (s) =>
    String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[’`]/g, "'")
      .replace(/\s+/g, ' ')
      .trim();

  /* ---------- repères personnels (villes, enseignes locales) : lus dans TON dépôt privé, jamais écrits ici ---------- */
  let VILLES = [],
    RESEAUX = [],
    LOCAUX = [];
  const ville = (v) => ({
    nom: v[0],
    lat: v[1],
    lon: v[2],
    zone: v[3],
    fin: new RegExp('(?:^|[ /*])(' + v[4] + ')(?:\\d{3,})?(?: ?/)?$'),
    debut: new RegExp('^(' + v[4] + ')(?= )'),
    dedans: new RegExp('[ (/*](' + v[4] + ')(?=[ )/,]|$)')
  });
  function configurer(R) {
    // R = reperes.json : {villes: [[nom, lat, lon, zone, motif]], marchands: [[motif, nom, 1 si vendu en ligne]], reseaux: [[motif, ville]], zones: {nom: {mots, nom, ici}}}
    if (!R) return api;
    api.reperes = R;
    const re = (x) => {
      try {
        return new RegExp(x);
      } catch (e) {
        return null;
      }
    };
    VILLES = (R.villes || [])
      .map((v) => {
        try {
          return ville(v);
        } catch (e) {
          return null;
        }
      })
      .filter(Boolean);
    LOCAUX = (R.marchands || []).map((x) => [re(x[0]), x[1], x[2]]).filter((x) => x[0]);
    RESEAUX = (R.reseaux || []).map((x) => [re(x[0]), x[1]]).filter((x) => x[0]);
    CACHE.clear();
    return api;
  }
  // sièges de paiement en ligne : ce n'est pas là que tu étais
  const EN_LIGNE =
    /\b(AMSTERDAM|CORK|DUBLIN(?: 2)?|ST JULIANS|WILMING\w*|LUXEMBOURG|LONDON|SAN FRANCISCO|ITUNES COM|MSBILL INFO|PAYLI\d+|ECOM)\b|\b(USD)\b|^(EPC|SHOTGUN|TICKET|EUR )/;

  /* ---------- marchands connus : plusieurs écritures, un seul nom ---------- */
  const NOMS = [
    [/^UBER ?\*? ?EATS/, 'Uber Eats'],
    [/^UBER ?\*? ?ONE/, 'Uber One'],
    [/^(UBR|UBER)/, 'Uber'],
    [/^DELIVEROO/, 'Deliveroo'],
    [/^APPLE\b|APPLE ?\.? ?COM/, 'Apple'],
    [/SNCF|OUIGO/, 'SNCF'],
    [/NAVIGO|^RATP/, 'RATP / Navigo'],
    [/^DOTT/, 'Dott'],
    [/BLABLACAR/, 'BlaBlaCar'],
    [/CARE?REFOUR/, 'Carrefour'],
    [/^LIDL/, 'Lidl'],
    [/^AUCHAN/, 'Auchan'],
    [/MONOPRIX/, 'Monoprix'],
    [/LE PETIT CASINO|PETIT CASINO/, 'Petit Casino'],
    [/^MAGASIN U|SUPER U|HYPER U/, 'Magasin U'],
    [/LEADER ?PRICE/, 'Leader Price'],
    [/MA?C ?DONALD/, "McDonald's"],
    [/BURGER KING/, 'Burger King'],
    [/^KFC/, 'KFC'],
    [/BRIOCHE DOREE/, 'Brioche Dorée'],
    [/^PLK|POPEYES/, 'Popeyes'],
    [/AMAZON PRIME/, 'Amazon Prime'],
    [/AMAZON|^AMZN/, 'Amazon'],
    [/SHEIN/, 'Shein'],
    [/PRIMARK/, 'Primark'],
    [/^TOTAL/, 'Total'],
    [/^STATION(?:[ -]SERVICE)?(?: (?:AUX?|A|DE|DU|EN)\b.*| [—–(].*|$)/, 'Station-service'],
    [/MICROSOFT|MSBILL/, 'Microsoft'],
    [/ANTHROPIC|CLAUDE ?\.?AI|^CLAUDE/, 'Claude'],
    [/GITHUB/, 'GitHub'],
    [/PLAYSTATION|SONY INTER/, 'PlayStation'],
    [/FORTNITE|^EPC\*/, 'Epic Games'],
    [/COINBASE/, 'Coinbase'],
    [/^PMU|\bPMU\b/, 'PMU'],
    [/ORANGE SA|^ORANGE\b/, 'Orange'],
    [/\bSFR\b/, 'SFR'],
    [/\bFREE\b/, 'Free'],
    [/\bSPB\b/, 'SPB'],
    [/\bMAIF\b/, 'MAIF'],
    [/\bUGC\b/, 'UGC'],
    [/CINEMA CGR|\bCGR\b/, 'CGR'],
    [/BASIC ?FIT/, 'Basic-Fit'],
    [/PHOTOMATON/, 'Photomaton'],
    [/LA POSTE|LAPOSTE/, 'La Poste'],
    [/EBAY/, 'eBay'],
    [/DOCTOLIB/, 'Doctolib'],
    [/^DECATHLON/, 'Decathlon'],
    [/^FDJ\b/, 'FDJ'],
    [/^HEMA\b/, 'Hema'],
    [/INTERMARCHE|^ITM\b/, 'Intermarché'],
    [/\bNYX\b/, 'NYX'],
    [/ROBLOX/, 'Roblox'],
    [/^BINANCE\b/, 'Binance'],
    [/^EXPRESSVPN\b/, 'ExpressVPN'],
    [/^BOOHOO\b/, 'Boohoo'],
    [/\bZARA\b/, 'Zara'],
    [/^PATHE\b/, 'Pathé'],
    [/^(VIR )?CAF D/, 'CAF'],
    [/^ANNUL REMBT\b/, 'Remboursement annulé'],
    [/^REMBT ACH\b/, "Remboursement d'achat"],
    [/^REGLT SINISTRE/, "Remboursement d'assurance"]
  ];
  const PETITS = new Set(['DE', 'DU', 'DES', 'LA', 'LE', 'LES', 'ET', 'A', 'AU', 'AUX', 'D', 'L', 'EN', 'SUR']);
  const beau = (w, i) => {
    const m = w.toLowerCase();
    return i && PETITS.has(w) ? m : m.replace(/^./, (c) => c.toUpperCase()).replace(/(['-])(\w)/g, (x, a, b) => a + b.toUpperCase());
  };
  // un libellé déjà écrit en clair garde ses mots tels quels : « Épicerie du marché », pas « Epicerie Du Marche » ; un relevé en capitales est remis en forme
  const joli = (s, clair) => {
    const A = {};
    (clair ? clair.match(/[A-Za-zÀ-ÖØ-öø-ÿ]+/g) || [] : []).forEach((w) => (A[nu(w)] = A[nu(w)] || []).push(w));
    const mot = (x) => (A[x].length > 1 ? A[x].shift() : A[x][0]); // « L'Étoile de l'Est » : chaque mot dans l'ordre où il est écrit
    return s
      .split(' ')
      .map((w, i) => {
        const L = w.toUpperCase().match(/[A-Z]+/g) || [];
        return L.length && L.every((x) => A[x]) ? w.toUpperCase().replace(/[A-Z]+/g, mot) : beau(w.toUpperCase(), i);
      })
      .join(' ')
      .replace(/^./, (c) => c.toUpperCase());
  };
  let ECRITS = {}; // l'enseigne écrite en clair une fois l'est partout : la même ligne de relevé en capitales prend ce nom

  const CACHE = new Map();
  function lire(libelle) {
    const k = String(libelle == null ? '' : libelle);
    let r = CACHE.get(k);
    if (r) return r;
    const clair = /[a-zà-ÿ]{3}/.test(k) ? k : '';
    let t = nu(k)
        .replace(/[«»“”"]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b[A-Z](?: [A-Z]){3,}\b/g, (m) => m.replace(/ /g, '')),
      type = 'carte',
      ville = null,
      enLigne = false;
    if (/^IMPAYE|^REJET/.test(t)) {
      type = 'impaye';
      t = t.replace(/^(IMPAYE|REJET)[ -]*/, '');
    }
    if (/^(VIR|VIREMENT)\b/.test(t)) type = type === 'impaye' ? type : 'virement';
    else if (/^(PRLV|PRELEVEMENT)\b/.test(t)) type = type === 'impaye' ? type : 'prelevement';
    else if (/^RETRAIT|\bDAB\b/.test(t)) type = 'retrait';
    else if (/^F (COTIS|FRAIS|COMM|REFAB|SAISIE)|^FRAIS|^COTIS|^COMMISSION|EUROCOMPTE|^COMPTE JEUNE$/.test(t)) type = 'frais';
    else if (/^(REM CHQ|REMISE)/.test(t)) type = 'cheque';
    else if (/^REMBT|^AVOIR|^REGLT SINISTRE/.test(t)) type = 'remboursement';
    // la banque écrit en capitales comment l'argent est parti ; dans un libellé réécrit en clair, « carte » n'est qu'une supposition
    const sur = type !== 'carte' || !/[a-zà-ÿ]{3}/.test(k) || /^(?:\d+ )?(?:PAIEMENTS?|ACHAT|FACTURE|PSC|CB)\b/.test(t);
    // un virement Wero ou Paylib finit par le petit mot de celui qui l'envoie : ce n'est pas son nom
    if (/^VIR INST/.test(t)) {
      const mot = / [a-zà-ÿ][^A-Z]*$/.exec(k);
      if (mot) t = t.slice(0, Math.max(8, t.length - mot[0].length)).trim();
      t = t.replace(/ PAYLIB \w*\d\w* .*$/, '');
    }
    const brut = t;
    // un libellé écrit en clair (« Enseigne (quartier, ville) — précision ») : la parenthèse et la précision ne font pas partie du nom
    if (/[a-zà-ÿ]{3}/.test(k)) {
      const court = t
        .replace(/ [—–] .*$/, ' ')
        .replace(/\([^()]*\)/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (/[A-Z]{3}/.test(court)) t = court;
    }
    t = t
      .replace(/\((.*?)\)/g, (m, a) => ' ' + a + ' ')
      .replace(/ *[—–] */g, ' ')
      .replace(/^(VIR(EMENT)?|PRLV|PRELEVEMENT)\b( SEPA| INST(ANTANE)?| RECU| EMIS)*( WERO| PAYLIB)?( DE| A| DEPUIS| VERS)?\b/, ' ')
      .replace(/^(PAIEMENT|ACHAT|FACTURE)( PAR)?( CB| PSC| CARTE| SANS CONTACT| MOBILE)*( \d{4,6}| \d{2}\/\d{2}(\/\d{2,4})?)?/, ' ')
      .replace(/^(\d+ )?PAIEMENTS?( PSC| CB)? \d{4}/, ' ')
      .replace(/^(PSC|CB)( \d{4}| \d{2}\/\d{2})?/, ' ')
      .replace(/^RETRAIT( DAB)?( \d{4})?/, ' ')
      .replace(/ (CARTE|CB) ?\*?\d{4}$/, '')
      .replace(/\b\d+ \d{2} (USD|EUR|GBP)\b.*$/, (m) => (/USD|GBP/.test(m) ? ' USD' : ''))
      .replace(/\s+/g, ' ')
      .trim();
    if (EN_LIGNE.test(brut) || LOCAUX.some((x) => x[2] && x[0].test(brut))) enLigne = true;
    if (type === 'carte' || type === 'retrait') {
      for (const v of VILLES) {
        const m = t.match(v.fin);
        if (m) {
          ville = v;
          const r2 = t.slice(0, m.index).trim();
          if (r2.length > 1) t = r2;
          else if (r2 === 'A') t = '';
          break;
        }
      }
      if (!ville)
        for (const v of VILLES) {
          const m = t.match(v.debut);
          if (m) {
            ville = v;
            t = t.slice(m[0].length).trim();
            break;
          }
        }
    }
    // libellé déjà réécrit en clair (« Station Ville — essence », « Supérette (Ville) ») : la ville est au milieu
    if (!ville && !enLigne && type === 'carte')
      for (const v of VILLES)
        if (v.dedans.test(brut)) {
          ville = v;
          t = t.replace(v.dedans, ' ').replace(/\s+/g, ' ').trim() || t;
          break;
        }
    // « Station aux Abymes » : la ville partie, le petit mot qui la portait part avec elle
    if (ville) t = t.replace(/(^| )(AUX?|A|EN|DE|DU|DES|LA|LE|LES|CHEZ|SUR)$/, '').trim();
    if (!ville && type === 'retrait') ville = VILLES.find((v) => v.dedans.test(brut)) || null; // le distributeur dit où tu étais
    if (enLigne) ville = null;
    else if (!ville && type !== 'virement') {
      const r0 = RESEAUX.find((x) => x[0].test(brut));
      if (r0) ville = VILLES.find((x) => x.nom === r0[1]) || null;
    }
    t = t
      .replace(/^(SUMUP|SC|ZETTLE|PAYPLUG|STRIPE|PAYPAL|SQ|TST|LYF|EUR) ?\*? ?-?/, (m) => (/^(PAYPAL|LYF)/.test(m) ? m : ''))
      .replace(/\bPAYLI\d+\b|\bUSD\b|[/*]+/g, ' ')
      .replace(/\b\d{5,}\S*/g, ' ')
      .replace(/\b(SAS|SARL|EURL|SNC|SELAS|STE)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    let nom = null;
    // un virement réécrit en clair (« Virement d'un proche ») garde le nom de la personne derrière le petit mot : la même que sur les relevés
    for (const [re, x] of LOCAUX.concat(NOMS))
      if (re.test(brut) || (type === 'virement' && t && re.test(t))) {
        nom = x;
        break;
      }
    if (!nom && type === 'virement')
      nom =
        joli(
          t
            .replace(/\b(MR|MME|MLLE|MLE|MADAME|MONSIEUR|M)\b\.?/g, ' ')
            .replace(/VIR DE .*/, '')
            .replace(/\s+/g, ' ')
            .trim()
        )
          .replace(/ ([a-z])$/, (m, a) => ' ' + a.toUpperCase() + '.')
          // « Ta Belle-Mere », en majuscules sans accents sur le relevé
          .replace(
            /^(T[ao]n?) (belle|beau|grand)[- ](mere|pere|frere|soeur)$/i,
            (m, a, x, y) => a + ' ' + x.toLowerCase() + '-' + {m: 'mère', p: 'père', f: 'frère', s: 'sœur'}[y.charAt(0).toLowerCase()]
          ) || 'Virement';
    if (type === 'virement' && !/[A-Za-zÀ-ÿ]{2}/.test(nom)) nom = 'Un numéro de téléphone';
    if (!nom && type === 'frais')
      nom = /COTIS|EUROCOMPTE|COMPTE JEUNE/.test(brut)
        ? 'Cotisation du compte'
        : /SAISIE/.test(brut)
          ? 'Frais de saisie'
          : /REFAB/.test(brut)
            ? 'Nouvelle carte'
            : /PAIE CB/.test(brut)
              ? "Frais d'achat en devise"
              : /COMM/.test(brut)
                ? "Commission d'intervention"
                : /IMP/.test(brut)
                  ? 'Frais de rejet'
                  : 'Frais bancaires';
    if (!nom && type === 'retrait') nom = "Retrait d'espèces";
    if (!nom && type === 'cheque') nom = 'Chèque encaissé';
    if (!nom && ville && (t.length < 2 || nu(ville.nom).replace(/[^A-Z]/g, '') === t.replace(/[^A-Z]/g, '')))
      nom = 'Commerce sans nom (' + ville.nom + ')';
    if (!nom && enLigne && /^(AMSTERDAM|CORK|DUBLIN(?: 2)?|LUXEMBOURG|LONDON|SAN FRANCISCO)$/.test(t))
      nom = 'Achat en ligne (' + joli(t) + ')';
    if (!nom)
      nom = joli(
        t
          .replace(/ \d{2,4}$/, '')
          .replace(/^(PHCIE|PHIE)\b/, 'PHARMACIE')
          .replace(/^(BOULANG|BOUL)\b/, 'BOULANGERIE')
          .trim() || brut,
        clair
      );
    const cle = nu(nom)
      .replace(/[^A-Z0-9]+/g, ' ')
      .trim();
    r = {
      type,
      get marchand() {
        return ECRITS[cle] || nom;
      },
      cle,
      ville: ville ? ville.nom : null,
      zone: ville ? ville.zone : null,
      lat: ville ? ville.lat : null,
      lon: ville ? ville.lon : null,
      enLigne,
      sur
    };
    CACHE.set(k, r);
    return r;
  }

  // à chaque lecture de tes comptes, avant tout calcul : ainsi un nom ne change jamais au milieu d'un total rangé par enseigne
  function nommer(ops) {
    const E = (ECRITS = {});
    const L = ops.filter((o) => /[a-zà-ÿ]{3}/.test(o.libelle || '')).map((o) => lire(o.libelle)),
      noms = L.map((r) => r.marchand);
    L.forEach((r, i) => {
      if (!E[r.cle]) E[r.cle] = noms[i];
    });
  }

  /* ---------- catégorie apprise ---------- */
  const MOTS = [
    [/PHARMAC|PHCIE|PHIE|DOCTEUR|\bDR\b|CABINET|DENTAIRE|LABO|OPTIC|KINE/, 'Santé'],
    [/TABAC|TIPARILLO/, 'Tabac'],
    [/STATION|\bVITO\b|\bTOTAL\b|\bRUBIS\b|\bSOL\b|\bESSO\b|CARBURANT/, 'Essence'],
    [
      /MARKET|EPICERIE|SUPERETTE|SUPERMARCHE|ALIMENT|CASH|BOULANG|\bBOUL\b|PATISSER|PRIMEUR|BOUCHER|LIBRE SERVICE|PAIN|ECOMAX|LEADER/,
      'Courses'
    ],
    [/KEBAB|BURGER|PIZZA|TACOS|SNACK|POULET|CHICK|SUSHI|RESTO|FOOD|GRILL|BUFFET|SANDWICH|WOK/, 'Restauration rapide'],
    [/\bBAR\b|\bPUB\b|BRASSERIE|CAFE|CLUB|CINEMA|LOUNGE|TAVERNE|PLAGE|BEACH|BOWLING|EVENT|CONCERT|RHUMERIE/, 'Sorties et loisirs'],
    [/COIFF|BARBER|HAIR|BEAUTE|PARFUM|VETEMENT|SHOES|MODE\b/, 'Coiffeur et vêtements'],
    [/PNEU|GARAGE|AUTO\b|MOTO|CONTROLE TECH|LAVAGE|PIECES/, 'Entretien voiture'],
    [/GAME|STEAM|NINTENDO|XBOX|PLAYSTATION/, 'Jeux vidéo'],
    [/PARKING|PEAGE|TAXI|BUS\b|TRAIN|KARULIS/, 'Transports'],
    [/ASSURANCE|MUTUELLE/, 'Assurance auto']
  ];
  const nomVille = (w) =>
    VILLES.some((v) =>
      nu(v.nom)
        .split(/[^A-Z0-9]+/)
        .includes(w)
    );
  const mots = (s) =>
    nu(s)
      .split(/[^A-Z0-9]+/)
      .filter(
        (w) =>
          w.length > 2 &&
          !/^\d+$/.test(w) &&
          !['VIR', 'INST', 'WERO', 'PRLV', 'SEPA', 'PAYLIB', 'CARTE', 'PAIEMENT', 'SUMUP', 'THE', 'LES', 'DES'].includes(w) &&
          !nomVille(w)
      );
  const jour = (d) => Date.parse(d + 'T12:00:00Z') / 864e5;
  function apprendre(ops, regles) {
    const M = {parM: {}, parMot: {}, n: 0, cats: {}, regles: []};
    // tes règles à toi (corrections devenues des règles) passent avant tout
    (regles || []).forEach((r) => {
      const m = nu(String(r.motif || '').replace(/\(.*?\)/g, ' ')).trim();
      if (m.length >= 4 && r.categorie && /[A-Za-z]{3}/.test(r.categorie))
        M.regles.push({
          mots: m.split(/[^A-Z0-9]+/).filter((w) => w.length > 2),
          cat: r.categorie,
          id: r.id || '',
          m: r.montant_min != null || r.montant_max != null ? [r.montant_min, r.montant_max] : null
        });
    });
    (ops || []).forEach((o) => ajouter(M, o));
    return M;
  }
  function ajouter(M, o) {
    const cat = o.categorie || o.cat;
    if (!cat || cat === 'À identifier' || cat === 'Autre') return;
    const l = lire(o.libelle),
      mt = +o.montant || 0,
      k = (mt < 0 ? '-' : '+') + l.cle;
    (M.parM[k] = M.parM[k] || []).push([cat, Math.abs(mt), jour(String(o.date).slice(0, 10))]);
    const s = mt < 0 ? '-' : '+';
    new Set(mots(o.libelle)).forEach((w) => {
      const x = (M.parMot[s + w] = M.parMot[s + w] || {});
      x[cat] = (x[cat] || 0) + 1;
    });
    M.cats[cat] = (M.cats[cat] || 0) + 1;
    M.n++;
  }
  const meilleur = (S) => {
    let tot = 0,
      a = null,
      va = 0;
    for (const c in S) {
      tot += S[c];
      if (S[c] > va) {
        va = S[c];
        a = c;
      }
    }
    return {cat: a, part: tot ? va / tot : 0, tot};
  };
  function classer(M, libelle, montant, date) {
    const l = lire(libelle),
      mt = +montant || 0,
      a = Math.abs(mt),
      W = mots(libelle),
      s = mt < 0 ? '-' : '+';
    for (const r of M.regles)
      if (
        r.mots.length &&
        r.mots.every((w) => W.includes(w) || l.cle.split(' ').includes(w)) &&
        (!r.m || ((r.m[0] == null || a >= r.m[0]) && (r.m[1] == null || a <= r.m[1])))
      )
        return {cat: r.cat, confiance: 0.99, raison: 'ta règle', marchand: l.marchand, ville: l.ville};
    if (l.type === 'frais')
      return {cat: 'Frais bancaires', confiance: 0.99, raison: 'frais de la banque', marchand: l.marchand, ville: null};
    if (l.type === 'retrait') return {cat: "Retraits d'espèces", confiance: 0.99, raison: 'retrait', marchand: l.marchand, ville: l.ville};
    const H = M.parM[s + l.cle];
    if (H && H.length) {
      // mêmes achats passés chez ce marchand : plus le montant est proche et plus c'est récent, plus ça compte
      const S = {},
        dj = date ? jour(date) : H[H.length - 1][2];
      H.forEach(([c, m, d]) => {
        const e = Math.log((a + 0.5) / (m + 0.5));
        S[c] = (S[c] || 0) + Math.exp(-(e * e) / 0.18) * Math.pow(0.5, Math.max(0, dj - d) / 270) + 0.004;
      });
      const b = meilleur(S);
      return {
        cat: b.cat,
        confiance: Math.min(0.99, b.part * (1 - 0.35 / (1 + H.length))),
        raison: H.length + ' achat' + (H.length > 1 ? 's' : '') + ' déjà classé' + (H.length > 1 ? 's' : '') + ' chez ' + l.marchand,
        marchand: l.marchand,
        ville: l.ville
      };
    }
    for (const [re, cat] of MOTS)
      if (mt < 0 && re.test(nu(libelle))) {
        // une station vend aussi des cigarettes : un paquet coûte entre 11 et 14 €
        if (cat === 'Essence' && a >= 11 && a <= 14)
          return {cat: 'Tabac', confiance: 0.7, raison: "station, prix d'un paquet", marchand: l.marchand, ville: l.ville};
        // « Assurance auto » devient le nom complet que cette dépense porte dans tes données
        const vraie = M.cats[cat] ? cat : Object.keys(M.cats).find((c) => c.startsWith(cat + ' ')) || cat;
        return {cat: vraie, confiance: 0.72, raison: 'mot reconnu dans le libellé', marchand: l.marchand, ville: l.ville};
      }
    const S = {};
    W.forEach((w) => {
      const x = M.parMot[s + w];
      if (x) {
        const t = Object.values(x).reduce((p, q) => p + q, 0);
        for (const c in x) S[c] = (S[c] || 0) + (x[c] / t) * Math.min(1, t / 3);
      }
    });
    const b = meilleur(S);
    if (b.cat && b.tot > 0.6)
      return {
        cat: b.cat,
        confiance: Math.min(0.7, 0.55 * b.part + 0.1),
        raison: "mots proches d'anciens achats",
        marchand: l.marchand,
        ville: l.ville
      };
    return {cat: 'À identifier', confiance: 0, raison: 'jamais vu', marchand: l.marchand, ville: l.ville};
  }
  // rejoue l'histoire dans l'ordre : chaque opération est devinée seulement avec celles d'avant, puis apprise
  function evaluer(ops, regles) {
    const O = (ops || []).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
      M = apprendre([], regles),
      R = {n: 0, juste: 0, sur: 0, surJuste: 0, inconnu: 0, parAn: {}, erreurs: [], tranches: [0, 0, 0, 0, 0].map(() => ({n: 0, ok: 0}))};
    O.forEach((o) => {
      const vrai = o.categorie || o.cat;
      if (!vrai || vrai === 'À identifier') return;
      if (M.n >= 60) {
        const c = classer(M, o.libelle, o.montant, o.date),
          ok = c.cat === vrai,
          an = String(o.date).slice(0, 4);
        R.n++;
        if (ok) R.juste++;
        const y = (R.parAn[an] = R.parAn[an] || {n: 0, ok: 0});
        y.n++;
        if (ok) y.ok++;
        if (c.cat === 'À identifier') R.inconnu++;
        else if (!ok) R.erreurs.push([o.date, o.libelle, o.montant, vrai, c.cat, +c.confiance.toFixed(2)]);
        if (c.confiance >= 0.8) {
          R.sur++;
          if (ok) R.surJuste++;
        }
        const q = R.tranches[Math.min(4, Math.floor(c.confiance * 5))];
        q.n++;
        if (ok) q.ok++;
      }
      ajouter(M, o);
    });
    R.justesse = R.n ? R.juste / R.n : 0;
    R.justesseSure = R.sur ? R.surJuste / R.sur : 0;
    R.partSure = R.n ? R.sur / R.n : 0;
    return R;
  }
  // « Station Ville », « Station aux Abymes » : le même nom sans la ville, quand elle s'écrit déjà à côté
  function sansVille(nom) {
    const t = String(nom),
      u = nu(t);
    if (u.length !== t.length) return t;
    for (const v of VILLES) {
      const m = v.dedans.exec(u);
      if (!m || m.index < 2) continue;
      const r = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length))
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/ (aux?|à|en|de|du|des|la|le|les|chez|sur)$/i, '');
      return /^station$/i.test(r) ? 'Station-service' : r.length > 2 ? r : t;
    }
    return t;
  }
  // un texte qui commence par le nom d'une enseigne ou d'une ville : ce nom garde sa majuscule, même au milieu d'une phrase
  const COMMUNS = /^(Magasin|Remboursement|Station|Total$)/;
  function propre(texte) {
    const t = String(texte);
    return NOMS.concat(LOCAUX).some(([, n]) => !COMMUNS.test(n) && debute(t, n)) || VILLES.some((v) => debute(t, v.nom));
  }
  const debute = (t, n) => n.length > 2 && t.indexOf(n) === 0 && !/[A-Za-zÀ-ÿ]/.test(t.charAt(n.length));
  const api = {lire, nommer, sansVille, propre, apprendre, ajouter, classer, evaluer, configurer, villes: () => VILLES, nu, joli};
  return api;
});
