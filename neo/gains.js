'use strict';
/* L'oreille des pistes : « comment gagner de l'argent », « j'ai 15 minutes », « la prime Fortuneo », « les dates limites », « 150 € en heures de travail »,
   « combien demander à l'embauche », « que dire à mon opérateur », « la prime d'activité ». Chaque réponse montre le compte et ouvre le bon instrument.
   Rien n'est écrit à la main : gains, étapes, dates et faits viennent de tes fiches de veille, de ton contrat et de ton relevé. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    PT = () => window.PISTES,
    AP = () => window.APPELS,
    M = () => NEO.M;
  if (!C || !NEO.tresor || !window.PISTES) return;
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    TX = (t) => NEO.texte(t),
    TR = NEO.tresor,
    min = (n) => TR.TEMPS(n),
    jour = (d) => NEO.piste.jour(d),
    le = (d) => (/^\d/.test(jour(d)) ? 'le ' : '') + jour(d),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    bas = (s) => B().min1(s);
  const cadre = (o) =>
    Object.assign(
      {
        q: null,
        s0: '',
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
      },
      o
    );
  const actives = () =>
      PT()
        .liste(M())
        .filter((p) => p.active),
    sures = (L) => L.filter((p) => !p.inconnu && p.gain > 0).sort((x, y) => y.attendu - x.attendu || y.gain - x.gain);

  /* ---------- 1. reconnaître ---------- */
  // les mots qu'on dit pour chaque piste, en plus de son nom écrit dans la fiche ; {assureur} et {operateur} viennent de ta fiche privée
  const DITS = {
    'depot-garantie': 'caution|depot de garantie|ancien logement|ancienne residence|etat des lieux|residence etudiante',
    box: 'livebox|freebox|la box|ma box',
    covoiturage: 'covoiturage|covoiturer|covoit|karos|blablacar',
    'mobili-jeune': 'mobili|mobili jeune|action logement|aide au loyer',
    ppv: 'participation|ppv|prime de partage|interessement|partage de la valeur',
    'prime-carburant': 'prime carburant|prime essence|prime transport|prime de transport',
    'prime-vacances': 'prime vacances|prime de vacances',
    'syntec-minimum': 'syntec|minimum conventionnel|grille de salaire|ma position|salaire de licence|salaire d apprenti',
    'assureur-bonus':
      '{assureur}|petit rouleur|bonus {assureur}|prime {assureur}|assurance {assureur}|la {assureur}|releve du compteur|photo du compteur',
    'assureur-formule': 'formule {assureur}|formule d assurance|formule de mon assurance|tous risques|au tiers',
    'free-caraibe':
      'free caraibe|free|quitter {operateur}|partir de chez {operateur}|partir d {operateur}|changer de forfait|changer d operateur|forfait moins cher',
    'apple-etudiant': 'apple etudiant|apple music etudiant|tarif etudiant',
    noping: 'noping|no ping',
    'carte-etudiant': 'carte etudiant|carte d etudiant|repas a 1 euros|repas a un euro|crous',
    ladom: 'ladom|aide au billet|billet d avion',
    'frais-bancaires':
      'frais d incident|remboursement de mes frais|recuperer mes frais|frais bancaires|commissions d intervention|decouvert autorise|autorisation de decouvert|demander un decouvert|droit a un decouvert|peux avoir un decouvert|puis je avoir un decouvert',
    'livret-jeune': 'livret jeune',
    'vieux-comptes': 'vieux comptes|vieux compte|comptes oublies|comptes inactifs|ciclade',
    'autre-banque': 'autre banque|deuxieme banque|seconde banque|deuxieme compte|second compte',
    'remboursements-secu':
      'la secu|securite sociale|assurance maladie|ameli|remboursements sante|remboursement sante|remboursements de sante|remboursement de sante|remboursements medicaux',
    'mutuelle-travail': 'carte de mutuelle|carte mutuelle|mutuelle du travail|mutuelle de mon travail|mutuelle de l entreprise',
    'carte-seule':
      'carte seule|cotisation de la carte|cotisation carte|formule du compte|formule de mon compte|formule de ma banque|forfait bancaire|forfait de ma banque',
    boursobank: 'bourso|boursorama',
    'hello-one': 'hello bank|hello one',
    bforbank: 'bfor|bfor bank'
  };
  const VEUT =
      /\b(primes?|offres?|pistes?|iles?|gagn\w*|gains?|econom\w*|comment|bonus|aides?|quitter|partir|changer|recuper\w*|rendre|caution|demander|rapporte\w*|vaut|interessante?s?|avantag\w*|ouvrir|parrain\w*|etapes?|resili\w*|annul\w*|couper|stopper|c est quoi|ou en est|on en est|faut il|je dois faire quoi)\b/,
    PAYE =
      /\b(depens\w*|payer?|payes?|paye|coute\w*|achet\w*|achats?|preleve\w*|prelevements?|transactions?|operations?|combien chez|derniere fois|combien de fois|remboursee?s? (?:en|le|au))\b/;
  // le nom de ton assureur, de ton opérateur ou de ta banque, comme on le tape ; vide s'il n'est pas dans ta fiche
  const prive = (k) => PT().norm(B().PERSO[k]);
  const dits = (id) =>
    (DITS[id] || '').split('|').map((w) =>
      w.replace(/^(.*)\{(\w+)\}$/, (x, avant, k) => {
        const n = prive(k);
        return n && avant + n;
      })
    );
  function nommee(s) {
    let r = null;
    PT()
      .liste(M())
      .forEach((p) => {
        const nom = PT().norm(p.nom),
          seul = nom.replace(/^(?:ta|ton|tes|la|les?|l) /, ''), // « Ta mutuelle » : tu dis « ma mutuelle »
          W = dits(p.id)
            .concat(nom, seul, 'prime ' + nom, 'offre ' + nom, PT().norm(p.id))
            .filter((w) => w.length > 2);
        W.forEach((w) => {
          if (s.includes(' ' + w + ' ') && (!r || w.length > r.w.length)) r = {p, w};
        });
      });
    return r;
  }
  // ce que tu demandes à propos d'une piste : comment faire, jusqu'à quand, à quel prix, si c'est sûr, le temps que ça prend, ce que c'est
  const ANGLES = [
    [
      'droit',
      /\b(?:droit|eligible|conditions?|papiers?|justificatifs?|pieces?|documents?|dossier|(?:il )?(?:me |m en )?(?:faut|faudrait|faudra) (?:quoi|avoir quoi)|(?:ai |j ai )?besoin de quoi|(?:de quoi|qu est ce que) j ai besoin|(?:demandent?|exigent?)(?: ils)? (?:quoi|comme)|qu est ce qu (?:ils|il) (?:demandent?|exigent?))\b/
    ],
    [
      'comment',
      /\b(?:comment|(?:dois|faut|vais|peux|fais|je) (?:je |il |que je )?(?:faire |fasse )?quoi|faire quoi|quoi faire|(?:quelles?|les) (?:etapes?|demarches?)|par quoi|m y prendre)\b/
    ],
    [
      'argent',
      /^(?=.*\b(?:quand|dans combien de temps|quelle date|quel mois|bientot)\b)(?=.*\b(?:touche\w*|recois|recevr\w*|recuper\w*|verse\w*|virent|arriv\w*|l argent|rembours\w*|rend(?:u|ue|re|s|ent)?|aurai|aura|tombe\w*)\b)/
    ],
    ['temps', /\b(?:combien de temps|(?:ca|c est) (?:prend|dure|long)|en combien de (?:minutes|temps)|long a faire)\b/],
    [
      'date',
      /\b(?:jusqu\w*|quand|dates?|delais?|expire\w*|trop tard|encore (?:valable|temps|possible|bon)|derniere? (?:jour|delai)|se termine|limite)\b/
    ],
    [
      'sur',
      /\b(?:c est (?:fiable|vrai|serieux|risque)|fiable|arnaque\w*|risques?|piege\w*|serieux|certaine?|ca marche)\b|\bc est (?:vraiment |bien )?sure?$/
    ],
    [
      'prix',
      /\b(?:c est (?:vraiment |bien |toujours |a )?(?:combien|\d)|combien (?:ca |c )?(?:coute\w*|est)|coute\w*|prix|tarifs?|gratuite?|payante?|cher|(?:verse[rz]?|depose[rz]?|mettre|payer|laisser) (?:combien|quoi)|combien (?:il |je |faut |me |dois |doit |on |que |a |d argent )*(?:verse[rz]?|depose[rz]?|mettre|payer|placer|laisser))\b/
    ],
    ['quoi', /\b(?:c est quoi|qu est ce que c est|consiste|expliqu\w*|c est a dire|ca sert a quoi|en gros)\b/]
  ];
  const angleDe = (s) => {
    const n = s.trim(),
      a = ANGLES.find((x) => x[1].test(n));
    return a ? a[0] : null;
  };
  // un nom déjà connu de ton relevé : il faut dire ce que tu veux en faire (« covoiturage » tout seul reste le nom de sa piste)
  const enseigne = (w, seul) =>
    C.entites(' ' + w + ' ', M(), false).E.some((x) => x.t !== 'ville' && x.t !== 'zone' && !(x.famille && seul));
  const GR = [
    ['banque', /\b(bancaires?|banques?|ouvrir un compte|ouvrir des comptes|bienvenue)\b/, 'du côté des banques'],
    ['telephone', /\b(telephone|forfait|mobile|internet)\b/, 'sur ton téléphone'],
    ['voiture', /\b(voiture|assurance auto|assurance|essence|gazole|carburant|route)\b/, 'sur ta voiture'],
    ['logement', /\b(logement|loyer|appart\w*)\b/, 'sur ton logement'],
    ['abonnement', /\b(abonnements?|abos?)\b/, 'sur tes abonnements'],
    ['rh', /\b(employeur|patron|entreprise|boite|rh|travail|boulot|taff?)\b/, 'chez ton employeur'],
    ['aides', /\b(aides?|caf|etat|region|mairie)\b/, 'du côté des aides']
  ];
  const DUREES = {cinq: 5, dix: 10, quinze: 15, vingt: 20, trente: 30, quarante: 40, soixante: 60};
  function minutes(s) {
    let m = s.match(/ (\d{1,3}|cinq|dix|quinze|vingt|trente|quarante|soixante) (?:mins?|mn|minutes?)(?= )/);
    if (m) return DUREES[m[1]] || +m[1];
    if (/ quart d heure /.test(s)) return 15;
    if (/ demi heure /.test(s)) return 30;
    m = s.match(/ (\d|une|deux|trois) (?:h|heures?)(?: (\d{1,2}))?(?= )/);
    return m ? ({une: 1, deux: 2, trois: 3}[m[1]] || +m[1]) * 60 + (+m[2] || 0) : null;
  }
  const somme = (s) => {
    const m =
      s.match(/ (\d+(?:\.\d+)?) euros /) ||
      s.match(/ (?:pour|vaut|valent|vaudrait|fait|font|represente\w*|coute|a) (\d+(?:\.\d+)?) (?!h |heures?|min|mois|jours?|ans?|fois)/);
    return m ? +m[1] : null;
  };
  const QUI = [
    ['operateur', /\b(operateur|livebox|freebox|box)\b/],
    ['assureur', /\b(assurance|assureur)\b/],
    ['banque', /\b(banque|banquiere?|agence|conseillere?|frais)\b/],
    ['embauche', /\b(embauche|embaucher|recruteur|entretien|augmentation|salaire)\b/],
    ['rh', /\b(rh|ressources humaines|employeur|patronn?e?|chef|cheffe|entreprise|boite|paie)\b/]
  ];
  // à qui tu veux parler : par son métier, ou par le nom qu'il porte dans ta fiche privée
  const quiAppeler = (s) =>
    QUI.find(([id, re]) => {
      const n = prive(id);
      return re.test(s) || (n && s.includes(' ' + n + ' '));
    });
  const ENTREE =
    /\b(embauche|embauches?|embaucher|apres (?:le |mon |l )?(?:master|alternance|apprentissage|etudes?|diplome)|premier (?:vrai )?(?:salaire|cdi|emploi|job|poste)|en cdi)\b/;

  function lire(s0, q, prec) {
    const T = (re) => re.test(s0),
      K = (m, o) => cadre(Object.assign({q, s0, m}, o));
    let r;
    // ce qui prolonge la réponse d'avant : « et en 30 minutes ? », « et Fortuneo ? », « et 200 € ? »
    if (prec && T(/^ (?:et|ou|sinon|plutot|alors)\b/)) {
      if (prec.m === 'mission' && (r = minutes(s0))) return K('mission', {n: r});
      if (/^(piste|gagner|limites|mission)$/.test(prec.m) && (r = nommee(s0)) && !T(PAYE))
        return K('piste', {piste: r.p.id, angle: angleDe(s0)});
      if (prec.m === 'heures' && (r = somme(s0) || +(s0.match(/ (\d+(?:\.\d+)?) $/) || [])[1])) return K('heures', {prix: r});
      if (prec.m === 'appel' && (r = quiAppeler(s0))) return K('appel', {qui: r[0]});
      if (prec.m === 'gagner' && (r = GR.find((x) => T(x[1])))) return K('gagner', {grp: r[0]});
    }
    // une seconde offre d'embauche, avec un montant : le simulateur des futurs répond
    if (T(ENTREE) && !T(/\bcout\w*\b/) && (r = somme(s0))) {
      const h = +(NEO.futurs && B().simDefaut ? B().simDefaut(M()).embauche : 0) || 2000,
        plus = T(/\b(?:de plus|en plus|plus que prevu|supplementaires?)\b/),
        moins = T(/\b(?:de moins|en moins)\b/),
        v = plus ? h + r : moins ? h - r : r >= 1000 ? r : 0;
      if (v) return NEO.etsi.lire(C.norm('et si je suis embauché à ' + String(v).replace('.', ',') + ' € net'), q, null);
    }
    // tes heures de vie
    const w = /\b(travail\w*|boss\w*|trim\w*|boulot|taff?|job|ma vie|de vie|salaire|smic)\b/,
      h = /\b(combien d heures?|combien de temps|en heures?|en temps|heures? de|nombre d heures?|mes heures?|heures? au)\b/;
    if (
      T(
        /\b(?:taux|salaire) horaire\b|\b(?:de|par|a) l heure\b|\bpar heure\b|\bvaut (?:une|mon) heure\b|\b(?:une|mon) heure (?:de travail |de boulot |de taf )?(?:vaut|rapporte|me rapporte|me paye?)\b/
      ) &&
      T(/\b(gagn\w*|paye\w*|touche\w*|taux|salaire|vaut|rapporte\w*)\b/)
    )
      return K('heures');
    if (
      (T(h) && T(w)) ||
      T(/\b(?:\d euros|prix|ca|cout\w*) (?:\w+ )?en heures?\b/) ||
      T(/\b(?:travaill\w*|boss\w*) (?:combien|\w+ heures?) pour\b/) ||
      (T(/ (?:combien d heures?|nombre d heures?) (?:pour|coute\w*|represente\w*|vaut) | en heures? $|^ combien d heures? $/) &&
        !T(/ \d+ heures? | en une heure /))
    ) {
      const de =
        T(/\bdettes?\b/) && M().dettes && M().dettes.reste > 0
          ? ['Tes dettes', M().dettes.reste]
          : T(/\bloyer\b/) && B().simDefaut(M()).loyer > 0
            ? ['Ton futur loyer', +B().simDefaut(M()).loyer]
            : null;
      if (de) return K('heures', {prix: B().r2(de[1]), dit: de[0]});
      const t = s0
          .replace(
            / (?:combien d heures?|combien de temps|en heures?|heures? de travail|je travaille|travailler?|je bosse|bosser|de ma vie|ma vie|dois je|il faut|faut il|je dois|c est|ca fait|pour) /g,
            ' '
          )
          .replace(/ (?:combien d heures?|combien de temps|en heures?|je travaille|travailler?|pour) /g, ' '),
        pr = C.periodes(t, M(), false),
        en = C.entites(pr.s, M(), false).E.filter((x) => x.t === 'cat' || x.t === 'march' || x.t === 'grp');
      return K('heures', {prix: somme(s0), ents: en, per: pr.P.slice(0, 1)});
    }
    // un moment devant toi
    if (
      !T(PAYE) &&
      !T(w) &&
      T(/\b(j ai|avec|en|dispo\w*|devant moi|a tuer|libres?|pendant|dans)\b/) &&
      (r = minutes(s0)) &&
      r >= 3 &&
      r <= 240 &&
      C.periodes(s0, M(), true).P.length === 0
    )
      return K('mission', {n: r});
    // ce que tu as commencé, ce qui t'attend
    if (
      T(
        /\b(?:(?:mes|les|tes) demarches?|demarches? en cours|(?:mes|les) (?:demandes?|dossiers?) (?:en cours|en attente|envoyee?s?)|pistes? (?:commencees?|en cours|en attente|lancees?)|(?:j ai|tu as) (?:commence|lance|entame) (?:quoi|quelles?)|qu est ce que j ai (?:commence|lance|entame)|(?:mes |ma liste de |ma liste des |les |des )choses? a faire|ma liste|ma todo|mes taches?|(?:me |il )?reste (?:quoi |encore |t il )*a faire|(?:j ai|je n ai|j) (?:encore )?quoi a faire|qu est ce qui m attend|(?:a faire|je fais quoi) (?:cette semaine|aujourd hui|en premier|bientot))\b/
      ) &&
      !T(/\b(?:courses|envies?)\b/) &&
      !T(PAYE)
    )
      return K('demarches', {liste: T(/\b(?:a faire|ma liste|ma todo|taches?|m attend)\b/)});
    // ce que l'on t'a rapporté
    if (
      T(
        /\b(?:grace a (?:toi|l agent|mon agent|la page|tes pistes|ces pistes)|avec (?:tes|mes|les) pistes|tu m as (?:fait gagner|rapporte|fait economiser|fait recuperer)|(?:pistes?|primes?) (?:deja )?(?:touchees?|encaissees?|recues?)|mes gains|l argent (?:deja )?touche|combien (?:\w+ ){0,3}economisee?s?)\b/
      )
    )
      return K('touche');
    // un appel, un entretien
    if (
      (T(
        /\b(appel|appels|appeler|appelle|telephoner|rappeler|coup de fil|au telephone|quoi dire|que dire|dire (?:a|au|aux)|repeter|repetition|preparer|entrainer|entrainement|simulateur|simuler|negocier avec|parler (?:a|au|avec))\b/
      ) ||
        (T(/\bnegoci\w*\b/) && !T(/\bsalaire\b/))) &&
      !T(PAYE) &&
      ((r = quiAppeler(s0)) || T(/\b(simulateur|m entrainer|repeter|quoi dire)\b/))
    )
      return K('appel', {qui: r ? r[0] : null});
    if (
      T(
        / (?:comment|je peux|j aimerais|je veux|je voudrais|aide moi a) (?:faire )?(?:augmenter|monter|negocier|gonfler) (?:mon|ma|le|la) (?:salaire|paye|remuneration) /
      ) ||
      (T(/\b(?:combien|quel salaire|quoi|que|salaire)\b.*\b(?:demander|viser|reclamer|pretendre|negocier|esperer|valoir|vaux|vaut un)\b/) &&
        (T(ENTREE) || T(/\b(?:salaire|paye|developpeur|junior|master|marche)\b/))) ||
      T(
        /\bnegoci\w* (?:mon|le|un|son) salaire\b|\blevier\b.*\bsalaire\b|\bsalaire\b.*\blevier\b|\bje vaux combien\b|\bcombien je vaux\b|\bsalaire (?:d un |de )?(?:developpeur|dev|junior)\b/
      )
    )
      return K('negocier');
    // les dates limites
    if (
      T(
        /\b(?:dates? limites?|deadlines?|echeances? des (?:offres|primes|pistes)|dernier(?:e)? (?:jour|delai|chance)|avant qu il soit trop tard|trop tard|a ne pas rater|ne pas rater)\b/
      ) ||
      (T(/\b(?:expir\w*|se termin\w*|finissent|se finissent|prend fin|jusqu a quand)\b/) &&
        T(/\b(?:offres?|primes?|pistes?|bonus|aides?)\b/)) ||
      (T(/\b(?:expir\w*|perim\w*|(?:se )?termin\w*|fini(?:t|ssent))\b/) &&
        T(/\b(?:bientot|prochainement|cette semaine|ce mois(?: ci)?|en premier|le plus tot)\b/) &&
        T(/\b(?:qu est ce qui|quoi|qui|lesquel\w*|quelles?)\b/) &&
        !T(/\b(?:contrat|jeton|cle|carte|permis|dettes?|rembours\w*|pret|credit)\b/))
    ) {
      r = nommee(s0);
      return r ? K('piste', {piste: r.p.id, angle: 'date'}) : K('limites');
    }
    // une piste par son nom
    r = nommee(s0);
    if (
      r &&
      r.p.id === 'frais-bancaires' &&
      T(/\b(?:a venir|prochaine?s?|prevue?s?|vont tomber|va tomber|trop|beaucoup|normal\w*|reste|enveloppe)\b/)
    )
      r = null; // les frais qui arrivent ou qu'on juge, pas ceux à se faire rembourser
    // « j'ai combien sur mon deuxième compte ? » : ce qu'il y a dessus, pas ce que la piste peut rapporter
    if (r && r.p.id === 'autre-banque' && T(/\b(?:solde|(?:combien|quoi|reste|argent) (?:sur|dans|a))\b/))
      return C.comprendre("j'ai combien sur mes autres comptes ?", null, {});
    // « combien coûte tel forfait ? » : le prix de l'offre, tant que tu ne l'as encore jamais payée
    if (
      r &&
      T(PAYE) &&
      r.w.includes(' ') &&
      !enseigne(r.w) &&
      !NEO.contrats.nommes(' ' + r.w + ' ').length &&
      angleDe(s0) === 'prix' &&
      !T(/\b(?:m a|j ai|depuis|paye|depense\w*)\b/)
    )
      return K('piste', {piste: r.p.id, angle: 'prix'});
    // « j'ai droit à cette offre ? », « quels papiers pour… » : la phrase est entière, rien à deviner
    if (r && !T(PAYE) && angleDe(s0) === 'droit' && r.p.C.length) return K('piste', {piste: r.p.id, angle: 'droit', lu: 1});
    if (r && !T(PAYE) && !C.periodes(s0, M(), false).P.length && (T(VEUT) || !enseigne(r.w, s0.trim() === r.w) || r.w.includes(' ')))
      return K('piste', {piste: r.p.id, angle: angleDe(s0)});
    // ton contrat : quand il finit, ce qui vient après
    if (
      ((M().profil || {}).contrat || {}).fin &&
      (T(/\b(?:contrat|alternance|apprentissage)\b/) ||
        T(
          / quand .* (?:embauche\w*|(?:commence|debute|demarre|entre|rentre|attaque)\w* (?:en |mon |le |ma )?(?:master|m1|m2)|(?:mon |le )(?:master|m1|m2) (?:commence|debute|demarre)\w*) /
        ) ||
        (T(/ (?:mon embauche|le debut de mon master|la rentree (?:du|de mon|en) master) /) &&
          T(/ (?:quand|quelle date|quel jour|quel mois) /))) &&
      !T(/\b(?:assurance|telephone|forfait|bail|appartement|cherche\w*|trouver)\b/) &&
      !['operateur', 'assureur'].some((k) => prive(k) && s0.includes(' ' + prive(k) + ' ')) &&
      !(
        T(/ (?:depuis|avant) (?:que )?(?:\w+ ){0,2}(?:contrat|alternance|apprentissage) /) &&
        !T(/\b(?:combien de (?:temps|jours|mois|semaines)|quand)\b/)
      ) &&
      T(
        /\b(?:embauche\w*|master|m1|m2|fin|finir|finit|fini|expir\w*|termin\w*|arrete|jusqu\w*|quand|combien|rest\w*|commence\w*|debut|dates?|dure\w*|quels?|type|mon contrat)\b/
      )
    )
      return K('contrat', {suite: T(/ embauche/) ? 'embauche' : T(/ (?:master|m1|m2) /) ? 'master' : null});
    // un fait que ta veille connaît
    const f = savoirDe(s0);
    if (f) return K('savoir', {savoir: f});
    // une aide déjà vérifiée et qui n'est pas pour toi : la raison, tout de suite
    const z = ecarteeDe(s0);
    if (z) return K('pasdroit', {ecart: z, lu: 1});
    // tes papiers, toutes pistes confondues
    if (
      T(
        /^ (?:(?:quels?|c est quoi|liste|montre moi|donne moi|voir|combien de|les|mes|tous mes|ou sont|est ce que j ai) )*(?:les |mes |des |de )?(?:papiers?|justificatifs?|pieces justificatives|documents?)(?: (?:a (?:preparer|fournir|donner|avoir)|je dois (?:preparer|fournir|donner|avoir)|il (?:me )?faut|dois je preparer|pour (?:les |mes |ouvrir (?:un compte|des comptes|les comptes) ?)?(?:pistes?|banques?|primes?)?|sont (?:prets?|bons?)|prets?|qu il me faut))? $/
      ) &&
      PT().dossier(M()).L.length
    )
      return K('papiers', {lu: 1});
    if (T(/\b(?:comment|je veux|je voudrais|aide moi|conseils?|envie de)\b/) && T(/\b(?:de cote|epargner)\b/) && somme(s0) == null)
      return K('capacite');
    // « combien je peux gagner ce mois-ci ? » : ce qu'il y a à aller chercher, pas ce qui est déjà arrivé
    const quand = () => {
      const Z = C.periodes(s0, M(), true).P;
      return Z.length === 1 && !Z[0].tout && Z[0].b >= M().today ? Z[0] : null;
    };
    if (
      T(
        / combien (?:d argent )?(?:de plus )?(?:je peux|puis je|peux je|je pourrais|on peut|peut on) (?:encore |bien |vraiment |me |en |faire )*(?:gagner|gratter|recuperer|rentrer|rapporter) /
      ) &&
      !T(/ (?:20\d\d|apres|master|embauche\w*|diplome\w*|licence|salaire|paye|paie|metier|poste|patron|employeur|vie|toute ma) /) &&
      somme(s0) == null
    )
      return K('gagner', {grp: null, quand: quand()});
    // gagner de l'argent, en général ou dans un domaine
    const g = GR.find((x) => T(x[1])),
      arg = /\b(argent|sous|thunes?|tunes?|fric|oseille|euros|revenus?|money|ble)\b/;
    if (
      T(
        /\bargent (?:facile|qui dort|a prendre|a recuperer|a aller chercher|perdu|gratuit)\b|\b(?:devenir|etre) riche\b|\bm enrichir\b|\bopportunites?\b|\bbons? plans?\b|\bpistes?\b|\b(?:les|des|quelles|mes|toutes les) (?:primes?|aides)\b|\bprimes? (?:a prendre|bancaires?|de bienvenue|d ouverture)\b|\baides? (?:a demander|auxquelles?|possibles?)\b|\barrondir\b|\bgagner (?:plus|davantage)\b|\bfaire (?:plus )?rentrer\b/
      ) ||
      (T(/\bprimes?\b/) && T(/\b(?:comptes?|banques?|ouvrir|ouverture|bienvenue|parrainage|prendre)\b/)) ||
      (T(
        /\b(?:comment|ouu?|quoi|que|qu est ce que|aide moi|je veux|je voudrais|je peux|puis je|peux tu|trouve moi|donne moi|une idee|des idees|idees?)\b/
      ) &&
        T(/\b(?:gagner|trouver|gratter|recuperer|me faire|economiser|toucher)\b/) &&
        (T(arg) || g)) ||
      (g &&
        T(
          /^ (?:les |mes |des |quelles |quels )?(?:primes?|aides|economies|offres) |\b(?:economis\w*|faire des economies|payer moins|baisser|reduire)\b/
        )) ||
      T(/\b(?:je veux|je voudrais|comment|aide moi a) (?:\w+ )?(?:economiser|faire des economies)(?: $| (?:de l |plus|davantage|chaque))/)
    )
      return PAYE.test(s0.replace(/ (?:payer?|paye) moins(?: cher)? /, ' ')) ? null : K('gagner', {grp: g ? g[0] : null, quand: quand()});
    return null;
  }

  /* ---------- 2. ce que ta veille sait déjà ---------- */
  const FAITS = {
    'prime-activite': 'prime d activite|prime activite|prime pour l activite',
    smic: 'smic',
    livrets: 'livret a|lep|livret d epargne populaire|taux du livret|livrets',
    apl: 'apl|aide au logement|aides au logement|allocation logement',
    'contrat-telephone': 'contrat par telephone|demarchage|vente par telephone',
    'micro-entreprise':
      'micro entreprise|auto entrepreneur|autoentrepreneur|freelance|bosser a cote|travailler a cote|un job a cote|activite a cote',
    'salaire-junior': 'salaire junior|salaire developpeur|combien gagne un developpeur|salaire apres le master',
    carburant: 'prix du gazole|prix de l essence|prix du carburant|prix du diesel|prix du litre|prix a la pompe',
    'entrainement-ia': 'entrainer des ia|evaluer des ia|outlier|mercor|dataannotation|telus',
    'banques-dom': 'quelles banques acceptent|quelle banque accepte|banques en guadeloupe|banque en guadeloupe'
  };
  const docs = () => (M().D.veille || []).filter((v) => v.titre && v.statut !== 'archive');
  function savoirDe(s) {
    let r = null;
    docs()
      .slice()
      .sort((x, y) => (x.date < y.date ? 1 : -1))
      .forEach((v) => {
        (FAITS[PT().cle(v.id)] || '')
          .split('|')
          .filter(Boolean)
          .forEach((w) => {
            if (s.includes(' ' + w + ' ') && (!r || w.length > r.w.length)) r = {id: v.id, w};
          });
      });
    return r && !PAYE.test(s) ? r.id : null;
  }
  // les aides vérifiées et écartées : le nom entier, ce qui est entre parenthèses, ou chaque nom d'une liste
  const ecartees = () => (PT().ecartees ? PT().ecartees(M()) : []);
  function ecarteeDe(s) {
    let r = null;
    ecartees().forEach((x) => {
      const nom = String(x.nom),
        L = [nom.replace(/\(.*?\)/g, '')]
          .concat((nom.match(/\((.*?)\)/) || []).slice(1), /,/.test(nom) ? nom.split(',') : [])
          .map((w) =>
            PT()
              .norm(w)
              .trim()
              .replace(/ 20\d\d$/, '')
              .replace(/^(?:primes?|aides?|livrets?) (?:de |d |du |des |l )?(?=\w{3,}.*)/, '')
          )
          .filter((w) => w.length > 2 && !/^(?:activite|logement|au logement)$/.test(w));
      L.forEach((w) => {
        if (s.includes(' ' + w + ' ') && (!r || w.length > r.w.length)) r = {nom, w};
      });
    });
    return r &&
      !PAYE.test(s) &&
      (s.trim() === r.w ||
        r.w.includes(' ') ||
        /\b(?:droit|primes?|aides?|offres?|eligible|conditions?|demander|toucher|avoir|ouvrir|pourquoi|interessante?s?)\b/.test(s))
      ? r.nom
      : null;
  }
  // rien compris : peut-être qu'une fiche en parle (deux mots rares en commun au moins)
  function secours(s0, q) {
    if (PAYE.test(s0)) return null;
    const W = s0
      .trim()
      .split(' ')
      .filter((w) => w.length > 3 && !C.VIDES.has(w) && !/^\d/.test(w));
    if (W.length < 2) return null;
    let r = null,
      mx = 1;
    docs().forEach((v) => {
      const t = ' ' + PT().norm(v.titre + ' ' + (v.nom || '') + ' ' + (v.theme || '')) + ' ',
        n = new Set(W.filter((w) => t.includes(' ' + w.replace(/s$/, '')))).size;
      if (n > mx) {
        mx = n;
        r = v;
      }
    });
    if (!r) return null;
    const id = PT().cle(r.id),
      p = PT().trouver(M(), id);
    return cadre(p ? {q, s0, m: 'piste', piste: id, angle: angleDe(s0)} : {q, s0, m: 'savoir', savoir: r.id});
  }

  /* ---------- 3. répondre ---------- */
  const R = {},
    K2 = (c, m, o) => cadre(Object.assign({q: c.q, s0: '', m}, o || {})),
    SRC = () => {
      const L = actives()
        .map((p) => p.verifie)
        .filter(Boolean)
        .sort();
      return 'Gains, étapes et dates : tes fiches de veille' + (L.length ? ', la plus ancienne vérifiée le ' + B().fj(L[0]) : '') + '.';
    };
  const voir = (nom, k) => [nom, 'g-voir', ' data-k="' + k + '"'],
    fiche = (p) => ['Ouvrir la fiche', 'fp-fiche', ' data-id="' + e(p.id) + '"'];
  const rangee = (p, droite, sous) =>
    NEO.ligne(e(p.nom), droite, {puce: '#f1c45c', sous, act: 'fp-fiche', data: ' data-id="' + e(p.id) + '"'});
  R.gagner = (c) => {
    const b = B(),
      L = actives().filter((p) => !c.grp || p.groupe === c.grp),
      A = sures(L),
      Z = L.filter((p) => p.inconnu),
      g = GR.find((x) => x[0] === c.grp),
      v = b.r2(b.sum(A, (p) => p.gain)),
      a = b.r2(b.sum(A, (p) => p.attendu)),
      mn = PT().minutesDe(A.length ? A : L),
      m = c.grp ? A.find((p) => p.E.prochaine && p.E.prochaine.prevu <= M().today) : PT().meilleure(M()),
      li = L.map((p) => ({p, d: TR.limiteDe(p)}))
        .filter((x) => x.d)
        .sort((x, y) => (x.d < y.d ? -1 : 1))[0];
    if (!L.length)
      return {
        gros: 0,
        phrase: 'Rien à aller chercher ' + (g ? g[2] : 'en ce moment') + '.',
        ops: [],
        suites: c.grp ? [['Toutes les pistes', K2(c, 'gagner')]] : [],
        n: 0,
        source: SRC(),
        act: voir('Voir la rue des gains', 'tresor')
      };
    // « … ce mois-ci » : le total est sur un an ; dans la période, la seule rentrée sûre est ta paye
    const duMois = (z) => {
      const x = M(),
        L = [],
        noir = x.aveugle && z.a.slice(0, 7) <= x.cur;
      if (!noir)
        // une paye arrivée en avance n'est plus à venir
        for (let k = z.a.slice(0, 7) < x.payMois ? x.payMois : z.a.slice(0, 7); k <= z.b.slice(0, 7) && L.length < 13; k = b.nextM(k)) {
          const d = x.payeLe(k);
          if (d > x.today && d >= z.a && d <= z.b) L.push([d, x.salaireMois(k)]);
        }
      return (
        'Ce total est sur un an. ' +
        maj(e(z.nom)) +
        (L.length === 1
          ? ', la seule rentrée prévue est ta paye : ' + P(L[0][1]) + ', le ' + b.fj(L[0][0]) + ' au plus tard.'
          : L.length
            ? ', ' +
              b.plural(L.length, 'paye') +
              ' ' +
              (L.length > 1 ? 'sont prévues' : 'est prévue') +
              ' : ' +
              P(b.sum(L, (y) => y[1])) +
              '.'
            : noir
              ? ', je ne sais pas ce qui arrive : ta banque ne dit plus rien.'
              : ", aucune rentrée d'argent n'est prévue.")
      );
    };
    // « le plus rapide ? », « ce qui rapporte le plus ? » : une piste d'abord, puis les autres dans cet ordre
    if (c.tri && !c.quand) {
      const F = A.filter((p) => p.statut !== 'plustard'),
        // une piste qui ne vaut que quelques euros n'est pas « le plus rapide pour gagner de l'argent »
        V = F.filter((p) => p.attendu >= 20)
          .slice()
          .sort((x, y) => x.E.minutes - y.E.minutes || y.attendu - x.attendu),
        G = F.slice().sort((x, y) => y.attendu - x.attendu),
        O = c.tri === 'vite' && V.length ? V : G,
        x = O[0],
        y = c.tri === 'vite' ? G[0] : V[0],
        d = (p) =>
          '<b>' + e(p.nom) + '</b>, ' + min(p.E.minutes) + " pour jusqu'à " + P0(p.gain) + ' en un an, ' + TR.chances(p.cert) + '.';
      if (x)
        return {
          gros: x.gain,
          court: x.nom,
          phrase:
            (c.tri === 'vite' ? 'Le plus rapide : ' : 'Ce qui rapporte le plus : ') +
            d(x) +
            (y && y !== x ? (c.tri === 'vite' ? ' Ce qui rapporte le plus : ' : ' Le plus rapide : ') + d(y) : ''),
          notes: [
            x.E.prochaine ? 'Première étape de ' + e(x.nom) + ' : ' + TX(bas(x.E.prochaine.t)) + ', ' + min(x.E.prochaine.min) + '.' : '',
            'Les chances comptent : ' + P0(a) + " à attendre de toutes tes pistes d'ici un an."
          ],
          html:
            '<div class="n-liste">' +
            O.slice(0, 8)
              .map((p) => rangee(p, P0(p.gain), min(p.E.minutes) + ', ' + TR.chances(p.cert)))
              .join('') +
            '</div>',
          act: fiche(x),
          suites: [
            ["J'ai 15 minutes", K2(c, 'mission', {n: 15})],
            c.tri === 'vite'
              ? ['Ce qui rapporte le plus', K2(c, 'gagner', {tri: 'gros'})]
              : ['Le plus rapide', K2(c, 'gagner', {tri: 'vite'})],
            ['Toutes les pistes', K2(c, 'gagner')]
          ],
          ops: [],
          n: 0,
          source: SRC()
        };
    }
    return {
      gros: a,
      phrase: A.length
        ? '<b>' +
          P0(a) +
          "</b> à aller chercher d'ici un an " +
          (g ? g[2] : '') +
          ', en ' +
          min(mn) +
          ' au total. ' +
          (v - a >= 1 ? 'Si tout marche : ' + P0(v) + '.' : '')
        : b.plural(Z.length, 'piste') + ' ' + (g ? g[2] : '') + ', mais le gain reste à demander.',
      notes: [
        c.quand ? duMois(c.quand) : '',
        m ? 'Commence par ' + e(m.nom) + ' : ' + TX(bas(m.E.prochaine.t)) + ', ' + min(m.E.prochaine.min) + '.' : '',
        li ? 'Première date limite : ' + e(li.p.nom) + ', ' + le(li.d) + '.' : '',
        Z.length && A.length
          ? b.plural(Z.length, 'autre piste', 'autres pistes') +
            ' dont le gain reste à demander : ' +
            Z.map((p) => e(p.nom)).join(', ') +
            '.'
          : '',
        v - a >= 1 ? 'Chaque gain compte pour ses chances : 100 € à une chance sur deux comptent 50 €.' : ''
      ],
      graph: A.length
        ? {
            t: 'rang',
            L: A.slice(0, 8).map((p) => ({nom: p.nom, v: p.attendu, pc: p.attendu / A[0].attendu, c: K2(c, 'piste', {piste: p.id})}))
          }
        : null,
      act: voir('Voir la rue des gains', 'tresor'),
      suites: [
        ["J'ai 15 minutes", K2(c, 'mission', {n: 15})],
        ['Les dates limites', K2(c, 'limites')],
        c.grp ? ['Toutes les pistes', K2(c, 'gagner')] : ["Ce que ça m'a déjà rapporté", K2(c, 'touche')],
        ['Mon futur salaire', K2(c, 'negocier')]
      ],
      ops: [],
      n: 0,
      source: SRC()
    };
  };
  // les phrases de ta fiche, une par une
  const phrases = (t) =>
    (String(t || '').match(/[\s\S]+?(?:[.!?…](?=\s+[A-ZÀ-ÖØ-Þ0-9«"(]|\s*$)|$)/g) || []).map((x) => x.trim()).filter((x) => x.length > 8);
  const point = (t) => t.replace(/\s*[.…]?$/, '.');
  // le prix, ou la condition que tu cites : la phrase de la fiche qui en parle, avec tes mots
  function prixDe(p, q) {
    const nom = new Set(NEO.notes ? NEO.notes.jetons(p.nom + ' ' + p.titre) : []),
      W = (NEO.notes ? NEO.notes.jetons(q) : []).filter((w) => !nom.has(w) && !/^\d+$/.test(w)),
      v = (C.norm(q).match(/\d+(?:\.\d+)?/) || [])[0],
      dans = (t) => v != null && new RegExp('(?:^|[^\\d,.])' + v.replace('.', ',') + '(?![\\d]|,\\d)').test(t),
      L = phrases(p.resume)
        .concat(phrases(p.pourToi))
        .map((t, k) => {
          const J = NEO.notes ? NEO.notes.jetons(t) : [];
          return {t, k, n: /\d\s?€/.test(t) ? 1 : 0, w: W.filter((w) => J.includes(w)).length, v: dans(t) ? 1 : 0};
        })
        .filter((x) => x.n)
        .sort((x, y) => y.v - x.v || y.w - x.w || x.k - y.k),
      x = L[0];
    return x ? (x.v ? '<b>Oui.</b> ' : '') + TX(point(x.t)) : null;
  }
  // rend la réponse à ta question précise, ou rien si la fiche n'en sait rien
  function parAngle(c, p, l) {
    const b = B(),
      s = p.E.prochaine,
      ici = p.E.L.filter((x) => !x.conseil),
      f = ici.filter((x) => x.fait).length,
      reste = b.diffDays(M().today, l || M().today);
    if (c.angle === 'comment')
      return s ? (f ? 'La prochaine étape : <b>' : 'Commence par ça : <b>') + TX(bas(s.t)) + '</b>, ' + min(s.min) + '.' : null;
    // « je la récupère quand ? » : le jour où l'argent arriverait, si tu t'y mets maintenant
    if (c.angle === 'argent') {
      const x = ici.find((y) => y.type === 'recu' && !y.fait && y.prevu);
      return x ? '<b>Vers ' + le(x.prevu) + '</b>, ' + (f ? 'si tu continues maintenant' : "si tu commences aujourd'hui") + '.' : null;
    }
    // ouverte à temps : la fin de l'offre ne te concerne plus
    if (c.angle === 'date' && p.fin && !l && PT().commencee(p))
      return "<b>Plus aucune date à tenir</b> : tu as commencé avant la fin de l'offre, le " + b.fj(p.fin) + '.';
    // sans date de fin, la page le dit : la date de ton plan n'est pas celle de l'offre
    if (c.angle === 'date' && !p.fin)
      return (
        '<b>Aucune date de fin annoncée</b>' +
        (p.verifie ? ', vérifié le ' + b.fj(p.verifie) : '') +
        '.' +
        (l && s ? ' Dans ton plan, la prochaine date à tenir est ' + le(l) + '.' : '')
      );
    if (c.angle === 'date')
      return l
        ? "<b>Jusqu'" +
            (/^\d/.test(jour(l)) ? 'au ' : 'à ') +
            jour(l) +
            '</b> inclus' +
            (reste > 0 ? ', dans ' + b.plural(reste, 'jour') : ", c'est le dernier jour") +
            '.'
        : '<b>Aucune date de fin annoncée</b>' + (p.verifie ? ', vérifié le ' + b.fj(p.verifie) : '') + '.';
    if (c.angle === 'sur')
      return p.inconnu
        ? null
        : '<b>' +
            maj(TR.chances(p.cert)) +
            '</b>' +
            (p.verifie ? ", d'après ce que j'ai vérifié le " + b.fj(p.verifie) : '') +
            '.' +
            phrases(p.doute)
              .slice(0, 2)
              .map((t) => ' ' + TX(point(t)))
              .join('');
    if (c.angle === 'droit') return p.C.length ? '<b>' + e(p.nom) + '.</b> ' + TX(NEO.piste.ditConditions(p)) : null;
    if (c.angle === 'temps') return '<b>' + min(p.E.minutes) + '</b> en tout, en ' + b.plural(ici.length, 'étape') + '.';
    if (c.angle === 'prix') return prixDe(p, c.q);
    if (c.angle === 'quoi') {
      const L = phrases(p.resume);
      return L.length ? TX(L[0].length < 140 && L[1] && (L[0] + L[1]).length < 330 ? point(L[0]) + ' ' + point(L[1]) : point(L[0])) : null;
    }
    return null;
  }
  // les conditions d'une piste, ce qui te reste à faire en premier ; cocher se fait dans sa fiche
  const ETATS = {papier: ['à préparer', '#ffc766'], voir: ['à vérifier', '#ff8d78'], non: ['non', '#ff8d78'], ok: ['bon', '#46f0d2']},
    conditions = (p) =>
      '<div class="n-liste">' +
      ['non', 'papier', 'voir', 'ok']
        .map((k) =>
          p.C.filter((x) => x.etat === k)
            .map((x) =>
              NEO.ligne(TX(x.t), x.pret ? 'prêt' : ETATS[k][0], {
                puce: ETATS[k][1],
                sous: k === 'ok' || !x.n ? '' : TX(x.n),
                act: 'fp-fiche',
                data: ' data-id="' + e(p.id) + '"'
              })
            )
            .join('')
        )
        .join('') +
      '</div>';
  R.papiers = (c) => {
    const b = B(),
      D = PT().dossier(M()),
      prets = D.L.filter((x) => x.pret).length,
      reste = D.L.length - prets;
    if (!D.L.length) return R.gagner(c);
    return {
      gros: reste,
      phrase:
        (reste
          ? '<b>' +
            b.plural(reste, 'papier') +
            ' à préparer</b>, une seule fois' +
            (prets ? ' (' + b.plural(prets, 'déjà prêt', 'déjà prêts') + ')' : '')
          : '<b>Tout est prêt</b>') +
        '. Ils ouvrent ' +
        (D.P.length > 1 ? D.P.length + ' pistes' : e(D.P[0].nom)) +
        ', ' +
        P0(D.gain) +
        ' en jeu.',
      html:
        '<div class="n-liste">' +
        D.L.map((x) =>
          NEO.ligne(TX(x.t), x.pret ? 'prêt' : 'à préparer', {
            puce: ETATS[x.pret ? 'ok' : 'papier'][1],
            sous: 'Pour ' + e(b.etListe(x.L.map((p) => p.nom))),
            act: 'g-voir',
            data: ' data-k="papiers"'
          })
        ).join('') +
        '</div>',
      act: voir('Cocher ceux que tu as', 'papiers'),
      suites: [
        ['Les dates limites', K2(c, 'limites')],
        ['Toutes les pistes', K2(c, 'gagner')]
      ],
      ops: [],
      n: 0,
      source: SRC()
    };
  };
  R.pasdroit = (c) => {
    const x = ecartees().find((y) => y.nom === c.ecart);
    if (!x) return R.gagner(c);
    return {
      gros: 0,
      court: 'pas pour toi',
      phrase: '<b>' + e(NEO.typo(x.nom)) + ' : pas pour toi.</b> ' + TX(x.raison || ''),
      notes: [TX(x.revoir || '')].filter(Boolean),
      act: /^https:\/\//.test(x.lien || '') ? ['Voir la source', 'g-source', ' data-u="' + e(x.lien) + '"'] : null,
      suites: [
        ['Ce qui est pour moi', K2(c, 'gagner')],
        ['Les dates limites', K2(c, 'limites')]
      ],
      ops: [],
      n: 0,
      source: x.le ? 'Vérifié le ' + B().fj(x.le) + '.' : SRC(),
      court2: 'ma vérification'
    };
  };
  R.piste = (c) => {
    const b = B(),
      p = PT().trouver(M(), c.piste);
    if (!p) return R.gagner(c);
    const s = p.E.prochaine,
      l = TR.limiteDe(p),
      n = b.sum(
        p.E.L.filter((x) => !x.conseil),
        () => 1
      ),
      f = p.E.L.filter((x) => x.fait && !x.conseil).length,
      st = p.statut,
      touche = p.vu || p.dit;
    const dit =
        st === 'touchee'
          ? '<b>' +
            P(touche.v) +
            '</b> ' +
            (p.vu ? 'déjà arrivés sur ton compte' : "déjà touchés, d'après toi") +
            ' avec ' +
            e(PT().auMilieu(p.nom)) +
            '.'
          : st === 'ecartee'
            ? e(p.nom) + (p.ferme ? ' : ' + TX(bas(NEO.piste.ditConditions(p))) : " : tu l'as écartée.")
            : st === 'coulee'
              ? e(p.nom) + ' : la date limite est passée le ' + b.fj(p.fin) + '.'
              : p.inconnu
                ? e(p.nom) + ' : le gain reste <b>à demander</b>. Il faut ' + min(p.E.minutes) + ' pour le savoir.'
                : '<b>' +
                  P0(p.gain) +
                  "</b> d'ici un an avec " +
                  e(PT().auMilieu(p.nom)) +
                  (c.angle === 'sur' ? '' : ', ' + TR.chances(p.cert)) +
                  (c.angle === 'temps' ? '' : ', en ' + min(p.E.minutes)) +
                  '.',
      par = c.angle && !/^(?:touchee|ecartee|coulee)$/.test(st) ? parAngle(c, p, l) : null;
    const cles = p.inconnu ? [] : [['Le compte', P0(p.gain), TX(PT().calcul(M(), p))]];
    cles.push(['Avancement', f + ' sur ' + n, 'étapes']);
    if (l && p.active)
      cles.push([
        'Date limite',
        maj(jour(l)),
        b.diffDays(M().today, l) <= PT().URGENT ? 'dans ' + b.plural(b.diffDays(M().today, l), 'jour') : '',
        b.diffDays(M().today, l) <= PT().URGENT ? 'n-alerte' : ''
      ]);
    return {
      gros: p.gain,
      phrase: !par
        ? dit
        : par +
          (c.angle === 'comment' || p.inconnu
            ? ''
            : c.angle === 'droit'
              ? ' ' + P0(p.gain) + ' en jeu, ' + TR.chances(p.cert) + '.'
              : ' ' + dit.replace(/<\/?b>/g, '')),
      html: c.angle === 'droit' && p.C.length ? conditions(p) : '',
      cles,
      notes: [
        p.active && s && !(par && c.angle === 'comment')
          ? (f ? 'Prochaine étape : ' : 'Première étape : ') + TX(bas(s.t)) + (s.prevu > M().today ? ', ' + le(s.prevu) : '') + '.'
          : '',
        p.doute && !(par && c.angle === 'sur') ? '<b>Ce qui peut coincer.</b> ' + TX(p.doute) : '',
        p.plusTard && p.statut === 'plustard' ? 'À faire plus tard : ' + TX(p.plusTard) + '.' : ''
      ],
      act: fiche(p),
      suites: [
        ["J'ai 15 minutes", K2(c, 'mission', {n: 15})],
        ['Toutes les pistes', K2(c, 'gagner')],
        p.E.L.some((x) => x.appel && !x.fait)
          ? ["Préparer l'appel", K2(c, 'appel', {qui: p.E.L.find((x) => x.appel && !x.fait).appel})]
          : null
      ],
      ops: p.vu && p.vu.ops ? p.vu.ops.map((o) => NEO.base(M()).L.find((x) => x.o === o)).filter(Boolean) : [],
      n: 0,
      source: p.verifie ? 'Fiche vérifiée le ' + b.fj(p.verifie) + '.' : SRC()
    };
  };
  R.limites = (c) => {
    const b = B(),
      L = actives()
        .map((p) => ({p, d: TR.limiteDe(p)}))
        .filter((x) => x.d && x.d >= M().today)
        .sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : y.p.gain - x.p.gain));
    if (!L.length)
      return {
        gros: 0,
        phrase: 'Aucune date limite en ce moment.',
        ops: [],
        n: 0,
        suites: [['Toutes les pistes', K2(c, 'gagner')]],
        source: SRC()
      };
    const x = L[0],
      v = b.r2(
        b.sum(
          L.filter((y) => !y.p.inconnu),
          (y) => y.p.gain
        )
      );
    return {
      gros: L.length,
      phrase:
        'La plus proche : <b>' +
        le(x.d) +
        '</b>, ' +
        e(x.p.nom) +
        (x.p.inconnu ? '' : ' (' + P0(x.p.gain) + ')') +
        '.' +
        (L.length > 1 ? ' En tout, ' + P0(v) + ' ont une date limite.' : ''),
      html:
        '<div class="n-liste">' +
        L.map((y) =>
          rangee(
            y.p,
            y.p.inconnu ? 'à demander' : P0(y.p.gain),
            maj(jour(y.d)) + ' · ' + (b.diffDays(M().today, y.d) ? 'dans ' + b.plural(b.diffDays(M().today, y.d), 'jour') : 'dernier jour')
          )
        ).join('') +
        '</div>',
      act: voir('Voir ma route jour par jour', 'attaque'),
      suites: [
        ["J'ai 15 minutes", K2(c, 'mission', {n: 15})],
        ['Toutes les pistes', K2(c, 'gagner')]
      ],
      ops: [],
      n: 0,
      source: SRC()
    };
  };
  R.mission = (c) => {
    const b = B(),
      a = PT().attaque(M(), c.n),
      E = [].concat(...a.R.map((x) => x.L));
    if (!E.length)
      return {
        gros: 0,
        phrase:
          'En ' +
          min(c.n) +
          ', rien à faire tout de suite.' +
          (a.ferme && NEO.piste.plage(a.ferme.h) ? ' ' + e(a.ferme.p.nom) + ' répond ' + NEO.piste.plage(a.ferme.h) + '.' : ''),
        ops: [],
        n: 0,
        suites: [
          ['En une heure ?', K2(c, 'mission', {n: 60})],
          ['Toutes les pistes', K2(c, 'gagner')]
        ],
        source: SRC()
      };
    return {
      gros: a.attendu,
      phrase: 'En ' + min(c.n) + ' : ' + b.plural(E.length, 'étape') + ', pour <b>' + P0(a.attendu) + "</b> d'argent attendu.",
      html:
        '<div class="n-liste">' +
        E.map((x) =>
          NEO.ligne(TX(x.s.t), min(x.min), {
            puce: '#f1c45c',
            sous:
              e(
                [x.p]
                  .concat((x.avec || []).map((y) => y.p))
                  .map((p) => p.nom)
                  .join(', ')
              ) + (x.s.limite ? " · jusqu'" + (/^\d/.test(jour(x.s.limite)) ? 'au ' : 'à ') + jour(x.s.limite) : ''),
            act: 'at-etape',
            data: ' data-id="' + e(x.p.id) + '" data-s="' + e(x.s.id) + '"'
          })
        ).join('') +
        '</div>',
      act: ['Commencer, je te guide', 'g-mission', ' data-n="' + c.n + '"'],
      suites: [5, 15, 30, 60]
        .filter((n) => n !== c.n)
        .slice(0, 3)
        .map((n) => ['Et en ' + (n === 60 ? 'une heure' : n + ' minutes') + ' ?', K2(c, 'mission', {n})])
        .concat([['Les dates limites', K2(c, 'limites')]]),
      ops: [],
      n: 0,
      source: SRC()
    };
  };
  R.demarches = (c) => {
    // les pistes en route, puis la liste de choses à faire, par date
    const b = B(),
      auj = M().today,
      L = PT().liste(M()),
      en = L.filter((p) => p.statut === 'encours'),
      at = L.filter((p) => p.statut === 'attente'),
      lies = en.concat(at).map((p) => p.actionLiee),
      A = (M().D.actions || [])
        .filter((a) => !a.fait && !lies.includes(a.id))
        .sort((x, y) => String(x.echeance || '9').localeCompare(String(y.echeance || '9'))),
      q = (d) => (!d ? '' : d < auj ? 'en retard' : b.diffDays(auj, d) > 1 ? dit(b.fjs(d)) : NEO.dansJ(b.diffDays(auj, d))),
      dit = (t) => e(NEO.typo(t)),
      un = A[0] && NEO.choseCourte(A[0].texte)[0];
    // « en retard », « aujourd'hui », « cette semaine » : seulement ce qui tombe là, avec les dates
    if (c.quand) {
      const tel = c.quand === 'appels',
        jusque = tel ? '9999' : c.quand === 'retard' ? b.addDays(auj, -1) : c.quand === 'jour' ? auj : b.addDays(auj, 6),
        Z = A.filter((a) => a.echeance)
          .map((a) => ({d: a.echeance, t: NEO.choseCourte(a.texte)[0], act: 'dossier', data: ' data-v="accueil" data-ancre="actions"'}))
          .concat(
            en
              .filter((p) => p.E.prochaine && p.E.prochaine.prevu)
              .map((p) => ({
                d: p.E.prochaine.prevu,
                t: p.nom + ' : ' + p.E.prochaine.t,
                act: 'fp-fiche',
                data: ' data-id="' + e(p.id) + '"'
              }))
          )
          .filter((x) => !tel || /(?:^|: )(?:r?appel(?:er?|le)|t[ée]l[ée]phoner?)(?: |$)/i.test(x.t))
          .sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0)),
        D = Z.filter((x) => x.d <= jusque),
        T = D.filter((x) => x.d < auj),
        suite = Z.find((x) => x.d > jusque),
        jour = (d) => (d === auj ? "aujourd'hui" : 'le ' + b.fjj(d)),
        nom1 = (x) => dit(bas(x.t)) + (x.d < auj ? ' (prévu ' + jour(x.d) + ')' : c.quand === 'jour' ? '' : ' (' + jour(x.d) + ')'),
        ou = {retard: 'en retard', jour: "pour aujourd'hui", semaine: tel ? '' : "d'ici " + b.fjj(jusque), appels: 'à passer'}[c.quand],
        premieres = (D.length > 3 && c.quand !== 'retard' ? D.filter((x) => x.d >= auj).concat(T) : D).slice(0, 3);
      const argent = c.quand === 'jour' && C.REP.conseil ? C.REP.conseil(K2(c, 'conseil')) : null,
        geste = argent && (/^<b>(.+?)\.?<\/b>/.exec(argent.phrase) || [])[1];
      return {
        gros: D.length,
        // et ce qui sépare cette somme par jour de celle du haut de la page
        notes: geste ? ['Pour ton argent : ' + bas(geste) + '.'].concat((argent.notes || []).filter((x) => /juste à zéro/.test(x))) : [],
        court: D.length ? b.plural(D.length, 'chose') : 'rien',
        phrase:
          (D.length
            ? '<b>' +
              b.plural(D.length, tel ? 'appel' : 'chose') +
              ' ' +
              ou +
              '</b>' +
              (T.length && c.quand !== 'retard' ? (T.length === D.length ? ', en retard' : ', dont ' + T.length + ' en retard') : '') +
              ' : ' +
              premieres.map(nom1).join(' ; ') +
              (D.length > premieres.length ? ' ; et ' + b.plural(D.length - premieres.length, 'autre') : '') +
              '.'
            : c.quand === 'retard'
              ? "<b>Rien n'est en retard.</b>"
              : tel
                ? "<b>Aucun appel n'est prévu dans ta liste.</b>"
                : '<b>Rien ' + ou + '.</b>') +
          (suite && D.length < 3 ? ' Ensuite, ' + jour(suite.d) + ' : ' + dit(bas(suite.t)) + '.' : ''),
        html: D.length
          ? '<div class="n-liste">' +
            D.map((x) =>
              NEO.ligne(dit(maj(x.t)), x.d < auj ? 'en retard' : q(x.d), {
                puce: x.d < auj ? '#ff8d78' : '#8fceff',
                act: x.act,
                data: x.data
              })
            ).join('') +
            '</div>'
          : '',
        act: ['Ouvrir ma liste', 'dossier', ' data-v="accueil" data-ancre="actions"'],
        suites: [
          geste ? ['Et pour mon argent ?', K2(c, 'conseil')] : null,
          c.quand === 'semaine' ? null : ['Cette semaine', K2(c, 'demarches', {quand: 'semaine'})],
          ['Toute ma liste', K2(c, 'demarches', {quand: null})],
          ["J'ai 15 minutes", K2(c, 'mission', {n: 15})]
        ].filter(Boolean),
        ops: [],
        n: 0,
        source: 'Ta liste et tes pistes, triées par date.'
      };
    }
    const R1 = en
        .map((p) => {
          const s = p.E.prochaine;
          return rangee(p, s && s.prevu ? q(s.prevu) : P0(p.gain), s ? 'à faire : ' + bas(TX(s.t)) : '');
        })
        .concat(at.map((p) => rangee(p, p.inconnu ? 'à chiffrer' : P0(p.gain), 'en attente de la réponse'))),
      R2 = A.slice(0, Math.max(3, 8 - R1.length)).map((a) =>
        NEO.ligne(dit(maj(NEO.choseCourte(a.texte)[0])), q(a.echeance), {
          puce: a.echeance && a.echeance < auj ? '#ff8d78' : '#8fceff',
          act: 'dossier',
          data: ' data-v="accueil" data-ancre="actions"'
        })
      );
    return {
      gros: R1.length + A.length,
      court: b.plural(R1.length + A.length, 'chose'),
      phrase:
        (R1.length
          ? '<b>' +
            b.plural(R1.length, 'piste') +
            ' en route</b>' +
            (at.length ? ', dont ' + at.length + " en attente d'une réponse" : '') +
            '. '
          : c.liste && A.length
            ? ''
            : 'Aucune piste commencée. ') +
        (A.length
          ? '<b>' +
            b.plural(A.length, 'chose') +
            '</b> dans ta liste' +
            (un
              ? ', la première ' +
                (A[0].echeance
                  ? (A[0].echeance < auj
                      ? '(en retard)'
                      : /^(?:auj|dem)/.test(q(A[0].echeance))
                        ? q(A[0].echeance)
                        : 'le ' + b.fj(A[0].echeance)) + ' '
                  : '') +
                ': ' +
                dit(bas(un))
              : '') +
            '.'
          : "Rien d'autre à faire."),
      html:
        (R1.length ? '<h3>En route</h3><div class="n-liste">' + R1.join('') + '</div>' : '') +
        (R2.length ? '<h3>À faire</h3><div class="n-liste">' + R2.join('') + '</div>' : ''),
      act: ['Ouvrir ma liste', 'dossier', ' data-v="accueil" data-ancre="actions"'],
      suites: [
        ["J'ai 15 minutes", K2(c, 'mission', {n: 15})],
        ['Les dates limites', K2(c, 'limites')],
        ['Toutes les pistes', K2(c, 'gagner')]
      ],
      ops: [],
      n: 0,
      source: 'Ta liste et tes pistes, triées par date.'
    };
  };
  R.touche = (c) => {
    const k = PT().compteur(M());
    if (!k.L.length)
      return {
        gros: 0,
        phrase: "<b>Rien encore</b> : aucune piste n'est arrivée sur ton compte.",
        notes: ["Dès qu'une prime, un remboursement ou une facture en baisse apparaît dans tes opérations, je le compte ici tout seul."],
        ops: [],
        n: 0,
        act: voir('Voir la rue des gains', 'tresor'),
        suites: [
          ["J'ai 15 minutes", K2(c, 'mission', {n: 15})],
          ['Toutes les pistes', K2(c, 'gagner')]
        ],
        source: 'Lu dans tes ' + NEO.base(M()).L.length.toLocaleString('fr-FR') + ' opérations.'
      };
    return {
      gros: k.total,
      phrase: '<b>' + P(k.total) + '</b> touchés avec tes pistes.',
      html:
        '<div class="n-liste">' +
        k.L.map((x) => rangee(x.p, P(x.v, {signe: 1}), x.type === 'vu' ? 'vu sur ton compte' : "d'après toi")).join('') +
        '</div>',
      ops: [],
      n: 0,
      act: voir('Voir la rue des gains', 'tresor'),
      suites: [['Toutes les pistes', K2(c, 'gagner')]],
      source: k.dit ? P(k.vu) + ' vus sur ton compte, ' + P(k.dit) + ' notés par toi.' : 'Tout est vu sur ton compte.'
    };
  };
  // les euros en heures : la valeur en heures est protégée de la bascule « toute la page en heures »
  const H = (h) => '<b class="n-m" data-euros>' + NEO.heures.duree(h) + '</b>',
    eu = (v) => '<span data-euros>' + P(v) + '</span>';
  R.heures = (c) => {
    const b = B(),
      y = NEO.heures.paye(),
      emb = +(B().simDefaut ? B().simDefaut(M()) : {}).embauche || 0,
      z = emb ? NEO.heures.paye(emb) : null,
      an = String(M().traj.hireM || '').slice(0, 4);
    if (!y.taux) return {gros: 0, phrase: 'Il me manque ta paye pour faire ce calcul.', ops: [], n: 0, suites: []};
    const jrs = (h) => {
        const t = NEO.heures.semaines(h, y.sem);
        return t ? maj(t.replace(/^, /, '')) + '.' : '';
      },
      act = voir('Voir ta semaine de travail', 'heures'),
      src =
        'Ta paye ' +
        b.deM(M().cur) +
        ', ' +
        eu(y.net) +
        ', pour ' +
        (y.sem === Math.round(y.sem) ? y.sem : String(y.sem).replace('.', ',')) +
        ' heures par semaine.';
    if (c.prix == null && !c.ents.length)
      return {
        gros: y.taux,
        phrase:
          'Une heure de ton travail vaut ' +
          eu(y.taux)
            .replace('<span data-euros>', '<b data-euros>')
            .replace(/<\/span>$/, '</b>') +
          ", une fois l'impôt retiré.",
        notes: [
          z ? "Après l'embauche" + (an ? ' (' + an + ')' : '') + ', avec ' + P0(emb) + ' par mois : ' + eu(z.taux) + " de l'heure." : ''
        ],
        act,
        suites: [
          ['100 € en heures', K2(c, 'heures', {prix: 100})],
          ['Mes dettes en heures', M().dettes && M().dettes.reste > 0 ? K2(c, 'heures', {prix: b.r2(M().dettes.reste)}) : null]
        ],
        ops: [],
        n: 0,
        source: src
      };
    let v = c.prix,
      quoi = c.prix != null ? (c.dit ? e(c.dit) + ', ' : '') + eu(c.prix) : '',
      L = [];
    if (c.prix == null) {
      const per = c.per[0] || C.mPer(b.prevM(M().cur)),
        k = Object.assign({}, c, {m: 'depense', per: [per]});
      L = C.filtrer(k, per);
      v = C.valeur(k, L, false);
      quoi = eu(v) + ' ' + e(C.sujet(k, false)) + ' ' + e(per.nom);
      c.per = [per];
    }
    const h1 = v / y.taux;
    return {
      gros: h1,
      phrase: maj(quoi) + ' = ' + H(h1) + ' de ton travail.',
      notes: [jrs(h1), z ? "Après l'embauche, ce serait " + H(v / z.taux).replace(/<(\/?)b/g, '<$1span') + '.' : ''],
      act,
      suites: c.dit
        ? [['Mon taux horaire', K2(c, 'heures')]]
        : c.prix != null
          ? [
              ['Et ' + b.eur0(c.prix * 2) + ' ?', K2(c, 'heures', {prix: c.prix * 2})],
              ['Je peux dépenser ' + b.eur0(c.prix) + ' ?', K2(c, 'acheter', {prix: c.prix})],
              ['Mon taux horaire', K2(c, 'heures')]
            ]
          : [
              ['Et ce mois-ci ?', K2(c, 'heures', {ents: c.ents, per: [C.mPer(M().cur)]})],
              ['Mon taux horaire', K2(c, 'heures')]
            ],
      ops: L,
      n: 0,
      source: src
    };
  };
  R.negocier = (c) => {
    const b = B(),
      A = window.BUDGET_PLUS_API,
      L = NEO.levier,
      h = +B().simDefaut(M()).embauche,
      d = ((M().D.veille || []).find((v) => PT().cle(v.id) === 'salaire-junior') || {}).donnees,
      D = typeof d === 'string' ? JSON.parse(d.replace(/'/g, '"')) : d || {},
      lo = D.brut_bas ? A.netVerse(D.brut_bas * 12) : 0,
      hi = D.brut_haut ? A.netVerse(D.brut_haut * 12) : 0,
      pe = L.parEuro(),
      f = (v) => L.fin(v),
      quand = b.fml(M().traj.hireM);
    return {
      gros: pe,
      phrase:
        "Chaque euro de plus par mois à l'embauche vaut <b>" +
        P0(pe) +
        '</b> de plus fin 2034.' +
        (lo ? ' Un développeur junior touche entre ' + P0(lo) + ' et ' + P0(hi) + ' par mois en France, impôt déjà retiré.' : ''),
      cles: [
        ['Ta prévision', P0(h), 'par mois, dès ' + quand],
        hi
          ? ['Haut du marché', P0(hi), P(f(hi) - f(h), {signe: 1, rond: 1}) + ' fin 2034']
          : ['100 € de plus', P(f(h + 100) - f(h), {signe: 1, rond: 1}), 'fin 2034']
      ],
      notes: [
        lo
          ? 'Soit ' +
            b.eur0(D.brut_bas).replace(/\s*€/, '') +
            ' à ' +
            TX(b.eur0(D.brut_haut)) +
            ' brut par mois. Repères nationaux : rien de propre à la Guadeloupe.'
          : ''
      ],
      act: voir('Pousser le levier', 'levier'),
      suites: [
        [
          "100 € de plus à l'embauche",
          NEO.etsi.lire(C.norm('et si je suis embauché à ' + (h + 100) + ' € net'), "100 € de plus à l'embauche", null)
        ],
        ["Préparer l'entretien", K2(c, 'appel', {qui: 'embauche'})],
        ['Que gagne mon heure ?', K2(c, 'heures')]
      ],
      ops: [],
      n: 0,
      source: "Ta prévision jusqu'en 2034, enveloppes tenues, et la fiche salaire de ta veille."
    };
  };
  R.appel = (c) => {
    const b = B(),
      L = AP().liste(M()),
      S = ((window.BUDGET_PLUS_API || {}).REG ? window.BUDGET_PLUS_API.REG.get('appels', {}) : {}) || {},
      s = L.find((x) => x.id === c.qui);
    const rg = (x) =>
      NEO.ligne(TX(x.titre), S[x.id] ? 'ton record : ' + S[x.id].note + ' sur 100' : x.minutes + '\u00a0min', {
        puce: '#f1c45c',
        sous: TX(x.enjeuTxt),
        act: 'ap-ouvrir',
        data: ' data-sc="' + x.id + '"'
      });
    if (!s)
      return {
        gros: L.length,
        phrase: b.plural(L.length, 'conversation') + " à répéter avant de décrocher pour de vrai. Je joue l'autre, tu choisis tes phrases.",
        html: '<div class="n-liste">' + L.map(rg).join('') + '</div>',
        ops: [],
        n: 0,
        suites: [['Toutes les pistes', K2(c, 'gagner')]],
        source: 'Les faits de chaque conversation ont leur source dans la fiche.'
      };
    const H1 = s.horaires ? PT().horaires(s.horaires) : null;
    return {
      gros: s.enjeu,
      phrase: '<b>' + TX(s.titre) + '.</b> ' + TX(maj(s.enjeuTxt)) + '.',
      notes: [
        'Je joue ' +
          ({
            operateur: 'le service client',
            assureur: 'ton assurance',
            banque: 'ton conseiller',
            rh: 'les ressources humaines',
            embauche: 'ton responsable'
          }[s.id] || e(bas(s.qui))) +
          ', tu choisis tes phrases. À la fin : ce que tu as obtenu, ce que tu as laissé.',
        H1
          ? H1.ouvert
            ? "C'est ouvert maintenant" + (H1.jusque ? ", jusqu'à " + NEO.piste.hm(H1.jusque.h) : '') + '.'
            : H1.ouvre
              ? 'Fermé en ce moment. Ça répond ' + NEO.piste.plage(H1) + ', heure de Guadeloupe.'
              : ''
          : '',
        S[s.id] ? 'Ton record : ' + S[s.id].note + ' sur 100.' : ''
      ],
      act: ['Répéter la conversation', 'ap-ouvrir', ' data-sc="' + s.id + '"'],
      suites: [
        ['Les autres conversations', K2(c, 'appel', {qui: null})],
        ['Toutes les pistes', K2(c, 'gagner')]
      ],
      ops: [],
      n: 0,
      source: 'Les faits ont leur source dans la fiche.'
    };
  };
  R.contrat = (c) => {
    const b = B(),
      k = M().profil.contrat,
      t = M().today,
      j = b.diffDays(t, k.fin),
      n = b.diffDays(k.debut, k.fin) + 1,
      f = b.diffDays(k.debut, t) + 1,
      L = (M().profil.revenus || []).slice().sort((x, y) => (x.du < y.du ? -1 : 1)),
      s = L.find((x) => x.du > M().cur),
      a = L.find((x) => x.du > k.fin.slice(0, 7)),
      nom = k.type ? 'contrat ' + (/^[aeiouh]/i.test(k.type) ? "d'" : 'de ') + bas(k.type) : 'contrat',
      an = (d) => b.fj(d) + ' ' + d.slice(0, 4),
      // « quand je serai embauché ? », « mon master commence quand ? » : aucune date n'est signée, je dis celle de mes calculs
      hy = c.suite === 'embauche' ? M().traj.hireM : c.suite === 'master' && a ? String(a.du).slice(0, 7) : null;
    // « après mon master, je gagnerai combien ? » veut la somme ; « quand je serai embauché ? » veut la date
    const somme = / (?:combien|salaire|paye) /.test(c.s0 || ''),
      net = hy ? TX(b.eur0(M().salaireMois(hy))) + ' net par mois' : '';
    if (hy)
      return {
        gros: somme ? M().salaireMois(hy) : b.diffDays(t, hy + '-01'),
        phrase:
          (somme
            ? '<b>Environ ' +
              net +
              '</b>, dès ' +
              b.fml(hy) +
              (c.suite === 'embauche' ? ', après ton master' : ', avec ta première paye de master')
            : '<b>Je compte sur ' +
              b.fml(hy) +
              '</b>, ' +
              (c.suite === 'embauche' ? 'après ton master, à ' : 'pour ta première paye de master, environ ') +
              net) + ". C'est une hypothèse : rien n'est signé.",
        notes: [
          j >= 0 ? 'Ton ' + e(nom) + ' actuel se termine le ' + an(k.fin) + ', dans ' + b.plural(j, 'jour') + '.' : '',
          somme && c.suite === 'master' && M().traj.hireM
            ? 'Puis, une fois embauché, ' + TX(b.eur0(M().salaireMois(M().traj.hireM))) + ' par mois dès ' + b.fml(M().traj.hireM) + '.'
            : '',
          c.suite === 'embauche' ? 'Tu peux changer le salaire et la date dans « Futur » : tout se recalcule.' : ''
        ].filter(Boolean),
        act: ['Voir tes futurs', 'g-futur'],
        suites: [
          ["Combien viser à l'embauche ?", K2(c, 'negocier')],
          ['Quand ça ira mieux ?', K2(c, 'mieux')]
        ],
        ops: [],
        n: 0,
        court: somme ? net : maj(b.fml(hy)),
        source: 'Tes hypothèses de « Futur ».'
      };
    return {
      gros: j,
      phrase:
        j >= 0
          ? 'Ton ' + e(nom) + ' se termine le <b>' + an(k.fin) + '</b>, dans ' + b.plural(j, 'jour') + '.'
          : 'Ton ' + e(nom) + " s'est terminé le <b>" + an(k.fin) + '</b>.',
      cles: [
        ['Commencé', b.fj(k.debut), j >= 0 ? f + ' jours sur ' + n : an(k.debut)],
        s ? ['Prochaine paye', P0(b.n(s.net)), 'par mois, dès ' + b.fml(s.du)] : null
      ].filter(Boolean),
      notes: [
        a
          ? 'Pour la suite, je suppose ' +
            TX(b.eur0(b.n(a.net))) +
            ' par mois dès ' +
            b.fml(a.du) +
            '. ' +
            (/réel/.test(a.statut || '') ? '' : "C'est une hypothèse : rien n'est signé.")
          : ''
      ],
      act: ['Voir tes futurs', 'g-futur'],
      suites: [
        ['Mon futur salaire', K2(c, 'negocier')],
        ['Que vaut mon heure ?', K2(c, 'heures')]
      ],
      ops: [],
      n: 0,
      court: 'le ' + b.fjs(k.fin) + ' ' + k.fin.slice(0, 4),
      source: 'Ton contrat signé, noté dans ton profil.'
    };
  };
  R.savoir = (c) => {
    const v = docs().find((x) => x.id === c.savoir);
    if (!v) return R.gagner(c);
    const b = B(),
      d = v.verifie_le || v.date;
    return {
      gros: 0,
      phrase: '<b>' + TX(String(v.titre).replace(/\.$/, '')) + '.</b>',
      notes: [TX(v.pour_toi || ''), TX(v.resume || '')],
      act: /^https:\/\//.test(v.lien || '') ? ['Voir la source', 'g-source', ' data-u="' + e(v.lien) + '"'] : null,
      suites: [
        ['Toutes les pistes', K2(c, 'gagner')],
        ['Les dates limites', K2(c, 'limites')]
      ],
      ops: [],
      n: 0,
      source: 'Ta veille du ' + b.fj(d) + (v.source ? ' (' + e(v.source) + ')' : '') + '.',
      court: 'ma fiche'
    };
  };
  Object.keys(R).forEach((k) => {
    C.REP[k] = R[k];
  });

  /* ---------- 4. ce que j'ai compris, morceau par morceau ---------- */
  const NOMS = {
    gagner: 'Argent à aller chercher',
    piste: 'Piste',
    limites: 'Dates limites',
    mission: 'Que faire',
    touche: 'Argent touché',
    demarches: 'Tes démarches',
    heures: 'En heures de travail',
    negocier: 'Ton futur salaire',
    appel: 'Préparer un appel',
    contrat: 'Ton contrat',
    savoir: 'Ma veille',
    papiers: 'Tes papiers',
    pasdroit: 'Vérifié, pas pour toi'
  };
  const nomG = (g) => PT().GROUPES[g] || 'Toutes',
    nomP = (id) => (PT().trouver(M(), id) || {nom: id}).nom,
    nomA = (id) =>
      ({
        operateur: B().PERSO.operateur || 'Ton opérateur',
        assureur: B().PERSO.assureur || 'Ton assurance',
        banque: 'Ta banque',
        rh: 'Ton employeur',
        embauche: "L'embauche"
      })[id] || 'Tous';
  const TRIS = {vite: 'Le plus rapide', gros: 'Ce qui rapporte le plus'},
    QUANDS = {retard: 'En retard', jour: "Aujourd'hui", semaine: 'Cette semaine', appels: 'À appeler'};
  function compris(c) {
    const L = [{r: 'm', nom: NOMS[c.m]}];
    if (c.m === 'mission') L.push({r: 'mn', nom: min(c.n)});
    if (c.m === 'piste') L.push({r: 'pi', nom: nomP(c.piste)});
    if (c.m === 'gagner') L.push(c.tri ? {r: 'tr', nom: TRIS[c.tri]} : {r: 'gr', nom: nomG(c.grp)});
    if (c.m === 'demarches' && c.quand) L.push({r: 'dq', nom: QUANDS[c.quand]});
    if (c.m === 'appel') L.push({r: 'ap', nom: nomA(c.qui)});
    if (c.m === 'heures') {
      if (c.prix != null) L.push({r: 'x', nom: B().eur(c.prix)});
      else {
        c.ents.forEach((x, k) => L.push({r: 'e', k, nom: C.nomEnt(x)}));
        c.per.forEach((p, k) => L.push({r: 'p', k, nom: maj(p.nom.replace(/^en /, ''))}));
      }
    }
    return L;
  }
  function choix(c, x) {
    if (x.r === 'm')
      return ['gagner', 'mission', 'limites', 'demarches', 'touche', 'negocier', 'appel', 'heures'].map((m) => [
        NOMS[m] + (m === 'mission' ? ' en 15 minutes' : ''),
        K2(c, m, m === 'mission' ? {n: 15} : m === 'appel' ? {qui: null} : {}),
        c.m === m
      ]);
    if (x.r === 'tr')
      return Object.keys(TRIS)
        .map((k) => [TRIS[k], K2(c, 'gagner', {tri: k}), c.tri === k])
        .concat([['Toutes', K2(c, 'gagner'), false]]);
    if (x.r === 'dq')
      return Object.keys(QUANDS)
        .map((k) => [QUANDS[k], K2(c, 'demarches', {quand: k}), c.quand === k])
        .concat([['Toute la liste', K2(c, 'demarches'), false]]);
    if (x.r === 'mn') return [5, 10, 15, 30, 60, 120].map((n) => [min(n), K2(c, 'mission', {n}), c.n === n]);
    if (x.r === 'pi')
      return PT()
        .liste(M())
        .filter((p) => p.statut !== 'ecartee')
        .map((p) => [p.nom, K2(c, 'piste', {piste: p.id}), p.id === c.piste]);
    if (x.r === 'gr')
      return [['Toutes', K2(c, 'gagner'), !c.grp]].concat(
        GR.filter((g) => actives().some((p) => p.groupe === g[0])).map((g) => [nomG(g[0]), K2(c, 'gagner', {grp: g[0]}), c.grp === g[0]])
      );
    if (x.r === 'ap')
      return AP()
        .liste(M())
        .map((s) => [nomA(s.id), K2(c, 'appel', {qui: s.id}), s.id === c.qui]);
    return [];
  }

  /* ---------- 5. ouvrir le bon instrument ---------- */
  function aller(k) {
    // ferme la feuille, change d'espace si besoin, puis va jusqu'à l'instrument
    const f = () => {
      if (k === 'tresor') {
        NEO.glisser(0);
        return;
      }
      const t0 = Date.now(),
        g = () => {
          if (document.getElementById('b-' + k)) NEO.sommaire.aller(k);
          else if (Date.now() - t0 < 3000) setTimeout(g, 80);
        };
      g();
    };
    NEO.fermer(() => {
      if (NEO.espace !== 'gagner') {
        NEO.aller('gagner');
        setTimeout(f, 420);
      } else f();
    });
  }
  Object.assign(NEO.ACTES, {
    'g-voir': (b) => aller(b.dataset.k),
    'g-mission': (b) => NEO.attaque.lancer(+b.dataset.n),
    'g-source': (b) => {
      window.open(b.dataset.u, '_blank', 'noopener');
    },
    'g-futur': () => NEO.fermer(() => NEO.aller('futur'))
  });
  NEO.gains = {
    lire,
    secours,
    compris,
    choix,
    sait: (c) => !!R[c.m],
    nom: (c) =>
      compris(c)
        .map((x) => x.nom)
        .join(' · '),
    aller,
    nommee,
    connue: (s) => !!(nommee(s) || ecarteeDe(s)),
    NOMS
  };
})();
