'use strict';
/* « Et si… » : une hypothèse dite avec tes mots devient un futur complet, calculé par le même moteur que les Futurs parallèles,
   mois par mois jusqu'en décembre 2034. Chaque morceau compris règle un seul réglage, et se touche pour être changé.
   Ce qui n'est pas compris n'est jamais deviné : la question repart alors dans le cerveau ordinaire. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    FU = NEO.futurs,
    NB = '\u00a0';
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    e = (s) => B().esc(s),
    eur = (v) => (Math.abs(v % 1) > 0.004 ? B().eur(v) : B().eur0(v)),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- 1. séparer l'hypothèse de la question ---------- */
  const DEBUT =
    / (?:et si|si|imagine(?: que)?|imaginons(?: que)?|suppose(?: que)?|supposons(?: que)?|admettons(?: que)?|mettons(?: que)?|disons(?: que)?) (?=(?:je|j|on|mon|ma|mes|l|la|le|un|une|demain|tout|il|y|c|\w+(?: \w+){0,3} (?:passe\w*|augment\w*|baiss\w*|mont\w*|descend\w*|cout\w*)) )/;
  const GERONDIF = / en (?=(?:gagnant|touchant|depensant|vivant|restant|arretant|supprimant|payant|vendant|divisant|travaillant) )/;
  const FIN =
    / (?:combien|quand|est ce que|qu est ce|j aurai|j aurais|j en serai|je serai|je serais|ca (?:donne|fait|ferait|fera|change|changerait|donnerait)|a quelle date|quelle date|je finis|je finirai|aurai je|puis je|peux je|il me) /;
  const AURAIS = / (?:j aurais|j aurai|aurais je|aurai je|il me resterait|il me restera|je serais a|je serai a) /,
    SANS_QUOI =
      /^(.*?) sans (?!rien |compter |probleme |toucher |depenser )((?:(?!(?:j|combien|aurais|aurai|il|je|en|fin|d|dans|a) )\S+ ){1,6})(.*)$/;
  const sansQuoi = (s) => {
    const k = AURAIS.test(s) && s.match(SANS_QUOI);
    return k && C.periodes(s, NEO.M, true).P.some((p) => String(p.b || p.a) > NEO.M.today)
      ? {
          quoi: k[2].trim().replace(/^(?:payer|rembourser|rendre|regler|devoir)(?: l argent)?(?: (?:a|de|du))? /, ''),
          q: (k[1] + ' ' + k[3]).replace(/\s+/g, ' ').trim()
        }
      : null;
  };
  function decouper(s) {
    let m = s.match(DEBUT),
      d;
    if (m) d = m.index + m[0].length - 1;
    else {
      m = s.match(GERONDIF);
      // « sans le resto, j'aurais combien en 2034 ? » : la même hypothèse, dite sans « si »
      const k = !m && sansQuoi(s);
      if (k) return {h: /\bloyer\b/.test(k.quoi) ? ' je n ai pas de loyer ' : ' j arrete ' + k.quoi + ' ', q: ' ' + k.q + ' '};
      if (!m) return null;
      d = m.index + 3;
    }
    let h = s.slice(d),
      q = s.slice(0, m.index + 1);
    const f = h.slice(1).search(FIN);
    if (f >= 0) {
      q += h.slice(f + 1);
      h = h.slice(0, f + 2);
    }
    return {h, q};
  }

  /* qui donne, qui prend : « on me donne 100 € par mois » est de l'argent qui rentre, « on me prélève 50 € » de l'argent qui sort */
  const N_EUROS = '(\\d+(?:\\.\\d+)?) euros',
    RYTHME_DIT = '(?:par|chaque|tous les|toutes les) (?:mois|semaines?|jours?|ans?|annees?)',
    AUTRUI = '((?:(?!(?:je|j|tu|t|me|m|ne|n|et|si|que|qu|puis|mais|il|ca) )[a-z]+ ){1,5}|(?:il|ca) )(?:me|m) (?:a |ont |avait |avaient )?',
    ON_DONNE = new RegExp(
      ' ' +
        AUTRUI +
        '(?:re)?(?:donn\\w*|fil(?:e\\w*|ai\\w*)|vers\\w*|envoi\\w*|envoy\\w*|vir\\w*|offr\\w*|aid\\w*|gliss\\w*|pass\\w*|rend\\w*|rembours\\w*) (?:(?:encore|aussi|toujours|environ|bien|de|d) )*(?=' +
        N_EUROS +
        '(?: |$))',
      'g'
    ),
    ON_PREND = new RegExp(
      ' ' +
        AUTRUI +
        '(?:prelev\\w*|pren\\w*|retir\\w*|enlev\\w*|vol\\w*|factur\\w*|reclam\\w*|piqu\\w*|debit\\w*) (?:(?:encore|aussi|toujours|environ) )*' +
        N_EUROS +
        '(?: (?:de|en) plus)?( ' +
        RYTHME_DIT +
        ')?(?: (?:de|en) plus)?(?= |$)',
      'g'
    ),
    AIDE = new RegExp(
      ' j (?:ai|avais|aurais|aurai|obtiens|obtenais) ' +
        N_EUROS +
        ' (?:d|de) (?:aides?|allocations?|allocs?|bourse|pension|primes?|rente)(?= )',
      'g'
    ),
    // « je reçois 100 € de ma tante tous les mois » : le rythme, tout de suite après la somme
    RECU_DE = new RegExp(
      '( (?:rec\\w+|gagn\\w*|touch\\w*) ' +
        N_EUROS +
        ') ((?:de|d|par|avec|grace a) (?!plus |moins )(?:[a-z]+ ){1,4}?)(' +
        RYTHME_DIT +
        ')(?= |$)',
      'g'
    ),
    JE_DONNE = new RegExp(
      ' (?:je|j|on) (?:(?:dois|devais|vais|veux|voulais|continue a|commence a) )?(?:re)?(?:donn\\w*|vers\\w*|envoi\\w*|envoy\\w*|vir\\w*|fil\\w*|pret\\w*|offr\\w*) ' +
        N_EUROS +
        '((?: (?!pour )[a-z]+){0,5}?) (' +
        RYTHME_DIT +
        ')(?! pour )(?= |$)',
      'g'
    ),
    CREDIT = new RegExp(
      ' (?:je|j|on) (?:(?:dois|devais|vais) )?(?:pay\\w*|paie\\w*|depens\\w*|rembours\\w*) ' +
        N_EUROS +
        '(?=(?: [a-z]+)* (?:credits?|prets?|emprunts?|impots?)(?: |$))((?: [a-z]+){0,5}?) (' +
        RYTHME_DIT +
        ')(?= |$)',
      'g'
    ),
    LIVRET = /\b(?:livrets?|compte epargne|epargne|ldds|pel|cel|lep|assurance vie)\b/,
    SON_LOYER = /(?:^| )(?:ma|mon|mes|elle|quelqu un|on me|la|le) (?:[a-z]+ )?(?:me )?(?:pay|pai|prend en charge)\w* .*\bloyer\b/;
  const sens = (h) =>
    h
      .replace(ON_DONNE, ' je recois ')
      .replace(ON_PREND, (x, a, v, f) => (f ? ' je depense ' + v + ' euros de plus' + f : ' je perds ' + v + ' euros'))
      .replace(AIDE, ' je recois $1 euros')
      .replace(RECU_DE, '$1 $4 $3')
      .replace(JE_DONNE, (x, v, a, f) => (LIVRET.test(h) ? x : ' je depense ' + v + ' euros de plus ' + f))
      .replace(CREDIT, ' je depense $1 euros de plus $3');

  // la même phrase, le sens de l'argent remis à l'endroit, pour tous ceux qui répondent (null : rien à changer)
  const DIS_SI = / (?:dis(?: moi)?|dire|sais(?: pas| plus)?|savoir|voir|verifie\w*|regarde\w*|cherche\w*|demande\w*) si /,
    SUPPOSE = / (?:si|imagine|imaginons|suppose|supposons|admettons|mettons|disons) /;
  const alEndroit = (s) => {
    const t = s.replace(/ s (?=ils? )/g, ' si '),
      k = DIS_SI.test(t) ? -1 : t.search(SUPPOSE),
      h = k < 0 ? '' : sens(t.slice(k));
    return k >= 0 && h !== t.slice(k) ? t.slice(0, k) + h : null;
  };

  /* ---------- 2. reconnaître chaque morceau ---------- */
  const MT =
    /(\d+(?:\.\d+)?)( (?:euros?|balles))?((?: (?:de plus|en plus|supplementaires?|de moins|en moins|nets?|bruts?|seulement|max|maximum|environ))*)(?! (?:jours?|mois|ans?|annees?|semaines?|fois|heures?|personnes?|km|kilometres?|pour cent|pourcent)\b)(?: (?:par|chaque|la|tous les|toutes les|a l|au|le|l) (mois|semaines?|jours?|ans?|annees?)(?= ))?((?: (?:de plus|en plus|supplementaires?|de moins|en moins|nets?|bruts?))*)(?: de (loyer|salaire))?/g;
  const parMois = (v, u) => B().r2(!u || u === 'mois' ? v : u === 'semaine' ? (v * 52) / 12 : u === 'jour' ? (v * 365.25) / 12 : v / 12),
    unite = (u) => (!u || /^mois/.test(u) ? null : /^sem/.test(u) ? 'semaine' : /^jour/.test(u) ? 'jour' : 'an'),
    // « 5 € de moins par jour en mars » : 31 jours, pas un mois moyen
    men = (d) =>
      d.m && d.m === d.z && /^(?:jour|semaine)$/.test(d.u || '')
        ? B().r2((d.v * B().dim(d.m)) / (d.u === 'jour' ? 1 : 7))
        : parMois(d.v, d.u),
    // « 2 € par jour » se compte au vrai nombre de jours, pas en mois moyens : ce que ça fait en un jour (null : une somme par mois)
    auJour = (d) =>
      !/^(?:plus|moins|depplus|depmoins|poste|vie)$/.test(d.k) || (d.m && d.m === d.z)
        ? null
        : d.u === 'jour'
          ? d.v
          : d.u === 'semaine'
            ? d.v / 7
            : null;
  const LOGER = /\b(?:loyer|appart\w*|logement|studio|chambre|coloc\w*|louer|loue|louais)\b/,
    STOP =
      /\b(?:arret\w*|stopp\w*|suppri\w*|enlev\w*|resili\w*|sans|lach\w*|(?:prends|paie|paye|mange|fume|bois|depense|achete|vais|joue|sors|roule|command|regarde)\w* plus|plus de|plus d|zero)\b/g,
    DEMI =
      /\b(?:(?:la )?moitie(?: de| du| des)?|divis\w*(?: mes| le| la| les| mon| ma)?(?: \w+){0,5}? par (?:deux|2)|divis\w* par (?:deux|2)|(?:deux|2) fois moins(?: de| d)?)\b/g;
  const ABOS =
    /^ (?:(?:je|j|on|tous|toutes|mes|les|nos|l ensemble de|la totalite de|mon|ma|d|de|des) )*(?:abonnements?|abos?|prelevements?)(?: (?:mensuels?|reguliers?|automatiques?))* $/;
  const FAMILLE =
      /\b(?:rest\w*|vis|vivais|vivre|habit\w*|log\w*) (?:\w+ ){0,3}(?:chez|avec) (?:ma mere|maman|mon pere|papa|mes parents|ma famille|ma tante|ma grand mere|mes grands parents)\b/,
    PARTIR =
      /\b(?:pars|partais|partir|demenag\w*|quitt\w*|(?:prends|prenais|ai|avais|trouve|trouvais|loue|louais) (?:un |mon |une |ma )?(?:propre )?(?:appart\w*|logement|studio|chambre|coloc\w*))\b/;
  const RIEN =
      /\b(?:continue|continuais|reste|restais) (?:comme ca|ainsi|pareil|a ce rythme|sur ce rythme)\b|\b(?:depense|depensais|continue|continuais|vis|vivais|fais|faisais) (?:toujours |encore )?(?:comme|pareil que|autant que) (?:d habitude|maintenant|en ce moment)\b|\brythme actuel\b|\b(?:change|changeais|bouge|bougeais|fais|faisais) rien\b|\b(?:tiens|tenais|respecte\w*) (?:pas|jamais|plus) (?:mes |les |mon |le |ma )?(?:enveloppes?|budgets?)\b/,
    TENIR = /\b(?:tiens|tenais|respect\w*|garde|gardais) (?:bien )?(?:mes |les |toutes mes |mon |le )?(?:enveloppes?|budgets?)\b/,
    AUGMENTE = /\b(?:(?:suis|serais?|etais|sois) augmentee?|m augment\w*|une augmentation|augmentation de)\b/,
    // « si je réduis mes courses » : sans chiffre, je prends la moitié, et ça se touche
    REDUIRE =
      /\b(?:redui\w*|diminu\w*|limite|limitais|freine|freinais|leve le pied sur|fais attention a) (?=(?:un peu |beaucoup )?(?:mes|mon|ma|les|le|la|au|aux) )/,
    // de l'argent qu'on te donne
    DONNE = /\b(?:me|m) (?:re)?(?:donn\w*|fil\w*|vers\w*|envoi\w*|envoy\w*|vir\w*|aid\w*|pret\w*|offr\w*|rembours\w*|rend\w*)\b/;
  const TRAIN = /\btrain de vie\b/,
    GAGNE = /\b(?:gagn\w*|touch\w*|recev\w*|recoi\w*|recu|encaiss\w*|herit\w*|vend\w*|rapport\w*|rembours\w*)\b/,
    BOULOT =
      /\b(?:embauch\w*|salaire|cdi|cdd|premier (?:poste|job|emploi|boulot)|(?:ma|une|la) (?:paye|paie)|(?:me|m|est|suis|etais) (?:paye|paie|paient|payent)|apres (?:mon|le|mes) (?:master|etudes?|contrat|alternance|diplome))\b/,
    FIN_ETUDES = /\b(?:embauch\w*|cdi|premier (?:poste|job|emploi|boulot)|master|etudes?|diplome|apres mon contrat)\b/;
  const ACHAT =
      /\b(?:achet\w*|achat|offr\w*|voiture|scooter|moto|permis|voyage\w*|vacances|craqu\w*|command\w*|depens\w*|pay\w*|paie|cout\w*|prends|prendre|me fais|ordi\w*|telephone|console)\b/,
    VIVRE = /\b(?:depens\w*|vi[st]|vivre|vivais|vivant|vie courante|budget|limit\w*|tiens|tenais|m en sors)\b/,
    VIVRE_AVEC = / (?:vi[st]|viv\w+|survi\w*|m en sors|tiens|tenais) (?:avec|sur) /,
    JOB =
      /\b(?:revenus? en plus|a cote|freelance|missions?|petit boulot|job\w*|boulot|travail|heures? sup\w*|prime|complement|travaill\w*|boss\w*)\b/;

  // ce qu'on fait dit où part l'argent
  const VERBES = [
    [/\bfum\w*\b/g, 'tabac'],
    [/\bmang\w* (?:dehors|au resto|au restaurant|au fast food)\b/g, 'restauration rapide'],
    [/\b(?:roul\w*|condui\w*)\b/g, 'essence'],
    [/\b(?:sors|sort|sortais|sortir)\b/g, 'sorties']
  ];

  /* une petite somme qui revient : « un café à 1,20 € par jour », « un resto à 15 € une fois par semaine », « 11 € tous les 2 jours ».
     v = ce que ça coûte à chaque fois (null si aucun prix n'est dit), n fois par u, nb fois par mois,
     dem = l'unité demandée (« … ça fait combien par an ? »), mots = la chose nommée, E = son poste quand il existe */
  const UNITE = {jour: 'jour', journee: 'jour', semaine: 'semaine', mois: 'mois', an: 'an', annee: 'an'},
    PAR_MOIS = {jour: 365.25 / 12, semaine: 52 / 12, mois: 1, an: 1 / 12},
    UNE = (x) => (/^une?$/.test(x) ? 1 : +x),
    fr = (x) => x.replace('week end', 'week-end').replace('weekend', 'week-end'),
    RYTHMES = [
      [
        / (\d+|une?) (?:seule )?fois (?:par|chaque|tous les|toutes les|la|le|dans la|dans le|a la|a l) (jour|journee|semaine|mois|an|annee)s?(?= )/,
        (m) => [UNE(m[1]), UNITE[m[2]], (UNE(m[1]) === 1 ? 'une' : m[1]) + ' fois par ' + UNITE[m[2]]]
      ],
      [/ (\d+) (jours|soirs|midis|matins) (?:par|chaque) (semaine|mois)(?= )/, (m) => [+m[1], m[3], m[1] + ' ' + m[2] + ' par ' + m[3]]],
      [
        / (tous|toutes) les (\d+) (jour|semaine|mois|an)s?(?= )/,
        (m) => [1 / m[2], m[3], m[1] + ' les ' + m[2] + ' ' + m[3].replace(/s?$/, 's')]
      ],
      [
        / (un|une|1) (jour|semaine|mois) sur (\d+)(?= )/,
        (m) => [1 / m[3], m[2], (m[2] === 'semaine' ? 'une ' : 'un ') + m[2] + ' sur ' + m[3]]
      ],
      [
        / (?:du lundi au vendredi|en semaine|(?:tous |toutes )?(?:les )?jours (?:de (?:travail|boulot|cours|semaine)|ouvres))(?= )/,
        () => [5, 'semaine', 'du lundi au vendredi']
      ],
      [
        / (?:tous les|toutes les|chaque) (matin|midi|soir|nuit|jour)s?(?= )/,
        (m) => [1, 'jour', (m[1] === 'nuit' ? 'toutes' : 'tous') + ' les ' + m[1] + 's']
      ],
      [
        / (?:tous les|chaque) (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|week end|weekend)s?(?= )/,
        (m) => [1, 'semaine', 'tous les ' + fr(m[1]) + 's']
      ],
      [
        / (?:par|chaque|tous les|toutes les|a la|a l|au) (jour|journee|semaine|mois|an|annee)s?(?= )/,
        (m) => [1, UNITE[m[1]], 'par ' + UNITE[m[1]]]
      ],
      [/ le (week end|weekend)(?= )/, () => [1, 'semaine', 'chaque week-end']]
    ],
    // ce qui parle d'autre chose qu'une petite dépense : une rentrée, un loyer, un crédit, un prix qui change, un souvenir
    AUTRE_SUJET =
      /\b(?:gagn\w*|touch\w*|recoi\w*|recev\w*|salaire|paye|paie|revenus?|loyers?|lou(?:e|er|ais)|appart\w*|logement|studio|chambre|coloc\w*|embauche|cdi|cdd|job|boulot|cote|epargn\w*|economis\w*|livret|plac\w*|invest\w*|rembours\w*|rend\w*|dettes?|dois|doit|credit|emprunt\w*|pret\w*|augment\w*|baiss\w*|passe\w*|chang\w*|negoci\w*|renegoci\w*|(?:de|en) (?:plus|moins)|moins|rappel\w*|jusqu|avant|apres|depuis|hier|dernie\w*|prochain\w*|ai|avais|as|a (?:depense|paye|achete)|solde|budget|enveloppes?|rest(?:e|er|era|ait|erait|ent|ant)|vis|vivre|vivais|tenir|tiens|limite\w*|maman|mere)\b/,
    MUETS =
      /^(?:combien|quel|quelle|ca|cela|c|ce|est|sont|serait|fait|font|fera|ferait|coute|coutent|coutera|couterait|me|m|te|se|moi|revient|reviendrait|represente|representerait|total|totale|en|tout|au|aux|si|et|alors|du|de|des|d|je|j|on|prends|prenais|prendre|achete|achetais|acheter|m acheter|fume|fumais|fumer|bois|buvais|boire|mange|mangeais|manger|vais|allais|aller|sors|sortais|fais|faisais|faire|offre|offrir|depense|depenser|depensais|mets|mettais|mettre|claque|claquer|peux|peut|pourrais|pourrai|puis|permettre|payer|m abonner|abonner|abonne|souscrire|souscris|inscrire|inscris|un|une|le|la|les|l|mon|ma|mes|a|chez|par|sur|pour|trop|raisonnable|possible|passe|bien|beaucoup|cher|chere|abuse|grave|que|qu|environ|euros|juste|comme|truc|chose|quand|meme|toujours|chaque|fois|vraiment|argent|somme|petit|petite|¤|\d+(?:\.\d+)?)$/;
  function cadence(h0) {
    let h = ' ' + String(h0).trim() + ' ',
      dem = null,
      f = null;
    const demande = (x, u) => ((dem = UNITE[u]), x);
    // « ça fait combien par an ? », « par mois, ça fait combien ? » : l'unité demandée, pas le rythme
    h = h
      .replace(
        / combien ((?:(?:ca|cela|je|j|on|me|m|en|de|d|depense|depenserais|claque|coute|couterait|fait|ferait|revient|represente|argent|euros|tout|total) )*)(?:par|sur|pour|en|a l|au|dans)(?: une?| l| le| la)? (an|annee|mois|semaine|jour|journee)s?(?= )/,
        (x, a, u) => demande(' combien ' + a.trim(), u)
      )
      .replace(
        /^ (?:et |alors )?(?:par|sur)(?: une?| l| le| la)? (an|annee|mois|semaine|jour|journee) ((?:ca|cela) (?:me |m )?(?:fait|ferait|coute|couterait|revient|represente)(?: a)? combien|combien (?:ca|cela))(?= )/,
        (x, u, a) => demande(' ' + a, u)
      );
    for (const [R, g] of RYTHMES) {
      const m = h.match(R);
      if (!m) continue;
      const [n, u, dit] = g(m);
      f = {n, u, dit, nb: n * PAR_MOIS[u]};
      h = h.replace(m[0], ' ¤');
      break;
    }
    if ((!f && !dem) || AUTRE_SUJET.test(h)) return null;
    h = h.replace(/ (?:mang\w*|dejeun\w*|din(?:e|er|ais)) (?:dehors|a l exterieur|en ville)(?= )/, ' un resto');
    const px =
      h.match(
        / (?:(?:a|pour|de|qui coute|coute|vaut|au prix de) )?(\d+(?:\.\d+)?) euros(?: (?:chacune?s?|(?:la )?piece|l unite|l une?|le paquet|le litre))?(?= )/
      ) || h.match(/ (?:a|pour) (\d+\.\d{1,2})(?= )/);
    if (px) h = h.replace(px[0], ' ¤');
    h = h
      .replace(/ paquets? de (?=[a-z])/, ' un ')
      .replace(/ paquets?(?= )/, ' tabac')
      .replace(/ pleins?(?= )/, ' essence')
      .replace(/ soirees?(?= )/, ' sorties');
    const mots = h
      .trim()
      .split(/\s+/)
      .filter((x) => !MUETS.test(x));
    if (mots.length > 4) return null;
    const nomme =
        mots.length &&
        new RegExp(
          '(?:^| (?:un|une|des|du|de la|de l|le|la|les|l|au|aux|a la|a l|chez|en|pour|mon|ma|mes|prends|prendre|prenais|abonne a|abonner a|inscrire a|inscris a|souscrire a|souscris a|\\d+)) (?:petite? )?' +
            mots[0] +
            '(?= )'
        ).test(h),
      q = nomme && h.match(new RegExp(' (une?|\\d+) (?:petite? )?' + mots[0] + '(?= )'));
    if (mots.length && !nomme) return null;
    return Object.assign(
      {v: px ? +px[1] : null, dem, mots, qte: q ? UNE(q[1]) : 0, E: mots.length ? dePoste(mots.join(' ')) : null},
      f || {n: 0, u: null, dit: '', nb: 0}
    );
  }
  // « un café », « 2 cafés », « une salle de sport » : la chose avec tes mots à toi et leurs accents
  const NOM_DIT =
      /(?:^|[\s'’(])((?:une?|des|du|de la|les?|la|mon|ma|mes|\d{1,2}|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\s+(?!(?:fois|jours?|semaines?|mois|ans?|ann[ée]es?|soirs?|midis?|matins?|week|total|tout|euros?)(?=\W|$))[a-zà-ÿœ][^\d€?!.,;]{1,40}?)(?=\s+(?:à|a|pour|par|chaque|tous|toutes|une\s+fois|un\s+jour|une\s+semaine|du\s+lundi|en\s+semaine|le\s+week|ça|ca|c['’]|co[uû]te|me\s+co|fait|de(?=\s+\d)|\d)(?=\W|\d|$)|\s*[?!.,;(]|\s*$)/i,
    // « netflix à 13,99 € par mois », « si je prends netflix à 13,99 € » : un nom sans article
    NOM_NU =
      /\b(?:prends|prendre|prenais|prend|m['’]abonne\s+(?:à|a)|m['’]abonner\s+(?:à|a)|souscrire\s+(?:à|a))\s+([a-zà-ÿœ][a-zà-ÿœ' ’+-]{1,28}?)\s+(?:à|a|pour)\s+\d/i,
    NOM_SEUL =
      /^\s*(?!(?:et|si|je|j|on|est|ça|ca|c|combien|un|une|des|du|le|la|les)(?=\W))([a-zà-ÿœ][a-zà-ÿœ' ’+-]{1,28}?)\s+(?:à|a|pour)\s+\d/i;
  const nomDit = (q, x) => {
    const s = String(q || '').normalize('NFC'),
      m = x.mots.length && (s.match(NOM_NU) || s.match(NOM_DIT) || s.match(NOM_SEUL));
    return m ? m[1].trim() : x.E ? x.E.map(C.nomEnt).join(' et ') : '';
  };
  const redit = (q, x) => {
    const n = nomDit(q, x);
    // « 3 € par jour en café » : 3 € de café par jour
    const en =
      !n &&
      x.mots.length &&
      String(q || '')
        .normalize('NFC')
        .match(/\s(?:en|de|d['’]|pour)\s*(?:(?:les?|la|mes|mon|ma)\s+)?([a-zà-ÿœ][a-zà-ÿœ' ’-]{1,30}?)\s*(?:[?!.,;(]|$)/i);
    if (en)
      return (
        B().eur(x.v) +
        ' ' +
        B().deN(en[1].trim().replace(/\s+(?:par|chaque|tous les|toutes les)\s+(?:mois|jours?|semaines?|ans?)$/i, '')) +
        ' ' +
        x.dit
      );
    if (x.v == null) return (n ? n + ' ' : '') + x.dit;
    return (n ? n + (x.qte > 1 ? ' pour ' : ' à ') : '') + B().eur(x.v) + ' ' + x.dit;
  };
  // la même chose, dite aux réglages : un poste connu change de rythme, le reste s'ajoute
  const revient = (x, dit) => {
    const u = x.u === 'mois' ? null : x.u,
      v = B().r2(x.v * x.n);
    return x.E && x.E[0].t !== 'grp' ? Object.assign(part(x.E, 1), {k: 'poste', v, u}) : {k: 'depplus', v, u, dit};
  };
  // les fins de mois d'ici un an, avec et sans, en tenant tes enveloppes puis à ton rythme actuel
  const duo = (d) =>
    ['tenir', 'actuel'].map((ref) => {
      const FU = NEO.futurs,
        avec = FU.calcul({S: regler({dits: [d], ref})}),
        sans = FU.calcul({S: ref === 'actuel' ? {vie: null} : {}});
      return {avec: avec.V.slice(0, 12), sans: sans.V.slice(0, 12), mois: avec.mois.slice(0, 12)};
    });

  function morceaux(h) {
    // chaque proposition est lue à part : sa date ne déborde pas sur la suivante
    const L = h.split(/ (?:et|puis|mais)(?: (?:que|qu|si))?(?= (?:je|j|on|mon|ma|mes|l|la|le) )/).map((x) => ' ' + x.trim() + ' '),
      D = [];
    let av = null, // la proposition d'avant, et la place de ses morceaux
      seul = ''; // un début qui ne se comprend pas sans la suite : « je divise le tabac », « et le resto par deux »
    for (let x of L) {
      if (seul && !av) x = seul.trimEnd() + ' et' + x.trimEnd() + ' ';
      const d = proposition(x);
      if (!d && !av) seul = x;
      if (d) {
        av = {x, i: D.length};
        D.push(...d);
      } else if (av && D.slice(av.i).every((z) => z.k === 'sans')) {
        // « j'arrête le tabac et le resto » : le second n'a pas de verbe à lui, il suit le premier
        const y = av.x.trimEnd() + ' et' + x.trimEnd() + ' ',
          z = proposition(y);
        if (z && z.every((w) => w.k === 'sans')) {
          D.splice(av.i, D.length, ...z);
          av.x = y;
        }
      }
    }
    return D.length ? D : null;
  }
  // « 4 samedis par mois à 90 € » : 360 € par mois ; « 90 € le samedi » : 90 € par semaine
  const JOURS =
    '(?:samedis?|dimanches?|lundis?|mardis?|mercredis?|jeudis?|vendredis?|week ends?|weekends?|soirs?|jours?|journees?|fois|missions?|heures?)';
  const compter = (h) =>
    h
      .replace(
        new RegExp(
          ' (\\d+) ' +
            JOURS +
            ' (?:par|chaque) (mois|semaine) (?:a|pour) (\\d+(?:\\.\\d+)?) euros(?: (?:chacune?|l un|l une|par ' +
            JOURS +
            '|la journee|le samedi))?(?= )',
          'g'
        ),
        (q, n, u, v) => (/ (?:samedi|dimanche|week|soir|mission|heure)/.test(q) ? ' mission ' : ' ') + B().r2(n * v) + ' euros par ' + u
      )
      // « 2 missions à 80 € en mars » : 160 €
      .replace(
        / (\d+) (?:missions?|heures?|samedis?|dimanches?|week ends?|weekends?) (?:a|pour) (\d+(?:\.\d+)?) euros(?: (?:chacune?|l une?|l heure|de l heure))?(?= (?!par |chaque |le |la |l ))/g,
        (q, n, v) => ' mission ' + B().r2(n * v) + ' euros'
      )
      .replace(/ (?:par|le|chaque|tous les) (?:samedis?|dimanches?|week ends?|weekends?)(?= )/g, ' par semaine')
      .replace(/ par semaine (?:pour|a) (\d+(?:\.\d+)?) euros(?= )/, ' $1 euros par semaine');
  const SANS_PAYE =
    / (?:(?:ai|avais|aurai|aurais|recois|recevais|recoive|touche|touchais|percois|vois) (?:pas|jamais|plus|aucune)(?: (?:de|la|ma|mon|cette|une))? (?:paye|paie|salaire)|(?:suis|sera[is]|serais|etais) (?:pas|jamais|plus) payee?|(?:paye|paie|salaire) (?:ne |n )?(?:tombe|tombait|arrive|arrivait|vient|venait|passe|est) (?:pas|jamais)(?: (?:versee?|arrivee?|tombee?|la))?|(?:saute|rate|perds|perdais|manque|loupe) (?:une|ma|cette|la) (?:paye|paie)|(?:sans|pas de) (?:ma |mon |une |cette )?(?:paye|paie|salaire))(?= )/;
  // une paye qui manque, avec un mois nommé ou une date demandée : ce n'est plus seulement un retard
  const sansPaye = (s) => SANS_PAYE.test(s) && (/ (?:combien|reste\w*) /.test(s) || C.periodes(s, NEO.M, true).P.some((x) => x.mois));
  function proposition(h) {
    h = compter(h).replace(/ ([a-z]{2,})\d+(?= )/g, ' $1'); // « une ps5 à 500 € » : le 5 fait partie du nom, pas du prix
    const M = NEO.M,
      b = B();
    let duree = 0;
    h = h.replace(/ (?:pendant|durant|sur) (\d+) (mois|ans?|annees?)(?= )/, (q, n, u) => {
      duree = +n * (/^m/.test(u) ? 1 : 12);
      return '';
    });
    const an = C.periodes(h.replace(/ (?:a partir (?:de|du|d)|a compter (?:de|du|d)|des|depuis) /g, ' en '), M, true),
      p = an.P[0],
      n1 = b.nextM(M.cur),
      t = an.s.replace(
        /(\d+(?:\.\d+)?)( euros| balles)? (?:de|d|en) (?!plus|moins|cote|loyer|salaire|supp)\w+(?: (?!de|en|par|chaque|d|tous|toutes)\w+)? ((?:de|en) (?:moins|plus))/g,
        '$1$2 $3'
      ),
      D = [],
      g0 = h.replace(/ a partir (?=de |du |d )/g, ' des '),
      // « dès mars » court jusqu'au bout ; « de mars à juin » s'arrête en juin ; « des missions » n'est pas une date
      des =
        / (?:a partir|a compter|depuis) | des (?:le |la |l |ma |mon )?(?:mois|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|prochaine?|paye|paie|rentree|printemps|ete|automne|hiver|an|annee|demain|maintenant|20\d\d|\d)\b/.test(
          h
        );
    let mois = null,
      jusque = false;
    if (p) {
      jusque = /^jusqu/.test(p.nom);
      mois = jusque ? b.nextM(String(p.b).slice(0, 7)) : String(p.a).slice(0, 7);
      if (mois > '2034-12') mois = '2034-12';
    }
    // le premier mois que tes prévisions peuvent changer : celui de ta prochaine paye, ou le suivant si elle est déjà tombée
    const paye = M.payDate.slice(0, 7) < n1 ? M.payDate.slice(0, 7) : n1,
      tard = mois && !jusque && mois > paye ? mois : null,
      // « en février et mars » : jusqu'au dernier mois nommé, s'ils se suivent
      bout = p
        ? an.P.slice(1)
            .reduce((z, x) => (x.a === b.addDays(z, 1) ? x.b : z), String(p.b))
            .slice(0, 7)
        : null,
      avance = (m, k) => {
        for (let i = 0; i < k; i++) m = b.nextM(m);
        return m;
      },
      somme = (k, v, u) => {
        const d = {k, v, u: unite(u)};
        if (k === 'paye' && tard) d.m = tard;
        return /^(plus|moins|depmoins|depplus|vie|loyer|embauche)$/.test(k) ? dater(d) : d;
      },
      // « vivre avec 300 € en mars », « 100 € de moins en mars » : ce mois-là, et lui seul.
      // Un loyer, un arrêt ou une somme « par mois » qui commence en mars continue après ; « de mars à juin » s'arrête en juin
      dater = (d) => {
        const du = tard || ((mois === paye || (mois > M.cur && deSuite(d))) && !jusque && !des ? mois : null),
          seul =
            d.k === 'vie' ||
            // « 100 € de moins en mars », « 5 € de moins par jour en mars » : ce mois-là ; « 100 € de moins par mois en mars » : à partir de mars
            (/^(plus|moins|depmoins|depplus)$/.test(d.k) &&
              (/^(?:jour|semaine)$/.test(d.u || '') || (!d.u && !/ (?:par|chaque|tous les) mois | mensuel/.test(h))));
        if (tard) d.m = tard;
        // un loyer ou une embauche dès le tout premier mois possible : sans ça, ils commenceraient à la date déjà prévue
        else if (mois === paye && !jusque && /^(?:loyer|embauche)$/.test(d.k)) d.m = mois;
        // ce qui commence tout de suite, sauf si tu donnes le mois : « j'arrête le tabac en janvier » laisse décembre comme il est
        else if (mois && mois > M.cur && !jusque && deSuite(d)) d.m = mois;
        if (duree) d.z = avance(d.m || n1, duree - 1);
        else if (jusque) d.z = String(p.b).slice(0, 7);
        else if (du && !des && d.k !== 'embauche' && (seul || bout > du) && bout < '2034-12' && (d.k !== 'loyer' || /^de /.test(p.nom)))
          Object.assign(d, {m: du, z: bout}); // « mon loyer passe à 400 € en 2028 » : il y reste
        return d;
      };
    if (/\b(?:paye|paie|fin de mois|fin du mois)\b/.test(h) && /\b(?:jusqu|avant|d ici)\b/.test(h)) return courtTerme(h);
    // « je déménage en mai », dit en mai : à partir du mois prochain
    if (p && !tard && !jusque && !p.an && PARTIR.test(g0) && !/\b(?:vacances|voyage)\b/.test(h) && !/ \d+(?:\.\d+)? euros /.test(h))
      return [{k: 'depart', m: n1, def: 1}];
    // c'est pour maintenant : le conseil d'achat répond mieux, sauf pour de l'argent reçu ou perdu
    const recue = / \d+(?:\.\d+)? euros /.test(h) && (GAGNE.test(h) || DONNE.test(h) || / perd\w* /.test(h) || C.gagneDe(h)),
      ceMois = tard || (mois && !jusque && mois > M.cur ? mois : null);
    if (p && !tard && !jusque && mois < paye && !p.an && !recue) return null;
    if (RIEN.test(h)) return [{k: 'actuel'}];
    if (TENIR.test(h)) return [{k: 'tenir'}];
    const po = poste(h);
    if (po) return [po];
    if (/\bvend\w*\b/.test(h) && /\b(?:voiture|auto|caisse|bagnole)\b/.test(h)) {
      const V = C.entites(' voiture ', M, false).E.filter((x) => x.t === 'cat');
      if (V.length) D.push(Object.assign(part(V, 1), {vend: 1}));
    }
    if (
      FAMILLE.test(h) ||
      /\b(?:pas|jamais|aucun|sans|zero) (?:de |payer (?:de )?)?loyer\b/.test(h) ||
      /\b(?:pars|partais|demenage\w*|quitte\w*) (?:pas|jamais)\b/.test(h)
    )
      D.push(jusque || duree ? {k: 'depart', m: duree ? avance(n1, duree) : mois} : {k: 'jamais'});
    else if (PARTIR.test(g0) && (tard || (p && p.an)) && !/\b(?:vacances|voyage)\b/.test(h))
      D.push({k: 'depart', m: mois < n1 ? n1 : mois});
    else if (!p && CHEZ_MOI.test(h) && !/ \d+(?:\.\d+)? euros /.test(h)) D.push({k: 'depart', m: n1, def: 1}); // sans date : le mois prochain, et la date se touche
    if (
      /\bmeme train de vie\b|\btrain de vie (?:ne )?(?:change|bouge|augmente|monte) (?:pas|rien)\b|\btrain de vie (?:identique|stable|pareil)\b/.test(
        h
      )
    )
      D.push({k: 'hausse', v: 0});
    // « si je n'ai pas ma paye en mars », « si je saute une paye » : une paye qui manque, pas un emploi perdu
    if (
      SANS_PAYE.test(h) &&
      !/ \d+(?:\.\d+)? euros /.test(h) &&
      (p || !/ (?:plus|jamais) /.test(h) || / (?:une|ma|cette) (?:paye|paie) /.test(h))
    ) {
      let nb = duree || 1;
      const m0 = tard || M.payDate.slice(0, 7);
      if (!duree && p && !des && !jusque) for (let x = m0; x < bout && nb < 12; x = b.nextM(x)) nb++; // « en mars et avril »
      if (!duree && des) nb = 3;
      return [{k: 'sanspaye', nb, m: m0, dit: !!duree || !des, une: nb === 1 ? 1 : 0}];
    }
    if (
      /\b(?:perd\w*|vire\w*|licenci\w*|demission\w*|chomage|(?:plus|pas) de (?:travail|boulot|salaire|paye|job))\b/.test(h) &&
      !/ \d+ euros /.test(h)
    )
      return [{k: 'sanspaye', nb: duree || 3, m: tard || M.payDate.slice(0, 7), dit: !!duree}];
    const ta = tarif(h, t);
    if (ta) return [ta];
    // « un café à 1,20 € par jour » : une chose nommée, un prix, un rythme
    // « des missions à 80 € par semaine » : de l'argent gagné, plus bas
    const ca = !tard && !duree && !jusque && !C.gagneDe(h) && cadence(h);
    if (ca && ca.v != null && ca.nb && ca.mots.length) return [Object.assign(revient(ca, ''), {ca})];
    MT.lastIndex = 0;
    let m,
      fin = 0;
    while ((m = MT.exec(t))) {
      const g = ' ' + t.slice(fin, m.index).trim() + ' ',
        v = +m[1],
        q = (m[3] || '') + (m[5] || ''),
        u = m[4],
        plus = /plus|supp/.test(q) || / (?:plus|(?:augment|mont)\w*(?: encore)?) de $/.test(g),
        moins = /moins/.test(q) || / (?:moins|(?:baiss|diminu|descend|redui)\w*) de $/.test(g),
        net = /net/.test(q),
        ap = ' ' + t.slice(m.index + m[0].length, m.index + m[0].length + 22) + ' ',
        w = parMois(v, unite(u));
      fin = m.index + m[0].length;
      if (!m[2] && v < 20 && !TRAIN.test(g)) continue;
      if (/brut/.test(q)) {
        D.push({k: 'brut'});
        continue;
      }
      if (TRAIN.test(g) && !m[2] && v <= 100) {
        D.push({k: 'hausse', v});
        continue;
      }
      if ((plus || moins) && /\bloyer\b/.test(g)) {
        const L0 = b.n(b.simDefaut(M).loyer);
        if (L0) {
          D.push({k: 'loyer', v: Math.max(0, b.r2(L0 + (plus ? v : -v))), u: null});
          continue;
        }
      } // « mon loyer augmente de tant » : au-dessus de celui que ta prévision compte
      // « si mon assurance augmente de tant » : c'est le prix de ce contrat qui change
      if (
        (plus || moins) &&
        / (?:augment|mont|baiss|diminu|descend)\w*(?: encore)? de $/.test(g) &&
        !/\b(?:salaire|paye|paie|revenus?)\b/.test(g)
      ) {
        const ch = charge(h, g, 1);
        if (ch) {
          D.push(Object.assign(ch, {v: Math.max(0, b.r2(ch.de + (plus ? w : -w)))}));
          continue;
        }
      }
      if (m[6] === 'loyer' || (LOGER.test(g) && !plus && !moins)) {
        D.push(somme('loyer', v, u));
        continue;
      }
      if (!u && (plus || moins) && / (?:ai|avais|aurais|perds|perdais) (?:\w+ )?$/.test(g)) {
        D.push({k: plus ? 'recu' : 'perte', v, m: ceMois});
        continue;
      }
      if (/ perd\w* (?:\w+ )?$/.test(g)) {
        D.push(u ? somme('moins', v, u) : {k: 'perte', v, m: ceMois});
        continue;
      }
      if ((plus || moins) && !/\b(?:depens\w*|cout\w*)\b/.test(g) && / (?:a|des|pour|apres|lors de) (?:l|mon) embauche /.test(h)) {
        D.push(somme('embauche', b.r2((b.n(b.simDefaut(M).embauche) || 2000) + (plus ? v : -v)), u));
        continue;
      } // « 100 € de plus à l'embauche » : au-dessus de ce que ta prévision compte déjà
      if (plus || moins) {
        const rev = /\b(?:gagn\w*|touch\w*|salaire|paye|paie|recoi\w*|recev\w*|revenus?|rentr\w*)\b/.test(g) || AUGMENTE.test(g),
          dep = /\b(?:depens\w*|cout\w*|claqu\w*|consomm\w*)\b/.test(g) || (!rev && / (?:augment|mont)\w*(?: encore)? de $/.test(g));
        D.push(somme(plus ? (dep ? 'depplus' : 'plus') : rev ? 'moins' : 'depmoins', v, u));
        continue;
      }
      if (DONNE.test(g)) {
        D.push(u ? somme('plus', v, u) : {k: 'recu', v, m: ceMois, pret: /\bpret\w*\b/.test(g)});
        continue;
      }
      if ((C.gagneDe(h) || ((JOB.test(g) || JOB.test(ap)) && !C.CONSOMME.test(h))) && !/\bpremier\b/.test(g) && w < 900) {
        D.push(u ? somme('plus', v, u) : {k: 'recu', v, m: ceMois});
        continue;
      }
      if (net || m[6] === 'salaire' || BOULOT.test(g) || (JOB.test(g) && !C.CONSOMME.test(h)) || (u && GAGNE.test(g))) {
        // en dessous de ce que je compte déjà à l'embauche, c'est ta paye d'ici là qui change
        if (w >= Math.max(1500, (b.n(b.simDefaut(M).embauche) || 2000) * 0.98) || (FIN_ETUDES.test(h) && w >= 600))
          D.push(somme('embauche', v, u));
        else if (w >= M.salaireMois(n1) * 0.98) D.push(somme('paye', v, u));
        else if (u) D.push(somme('plus', v, u));
        continue;
      }
      if (
        u &&
        !LOGER.test(g) &&
        /\b(?:pren(?:d|ds|ais|ait)|abonn\w*|inscri\w*|souscri\w*|ajout\w*|credit|emprunt\w*|mensualites?)\b/.test(g)
      ) {
        D.push(somme('depplus', v, u));
        continue;
      } // un abonnement, un crédit : une dépense de plus, tous les mois
      // « vivre avec 300 € de janvier à mars » : par mois, sans avoir à le dire
      if (VIVRE.test(g) && (u || (VIVRE_AVEC.test(h) && (p ? !p.jour && !p.paye && !p.tout && p.b > M.today : v >= 100)))) {
        D.push(somme('vie', v, u));
        continue;
      }
      if (GAGNE.test(g) && !/\bde cote\b/.test(h)) {
        D.push({k: 'recu', v, m: ceMois});
        continue;
      }
      if (ACHAT.test(g + ap) && tard) {
        D.push({k: 'achat', v, m: tard});
        continue;
      }
    }
    if (!D.length) {
      const moinsDe = REDUIRE.test(h) && !/ \d+(?:\.\d+)? euros /.test(h),
        demi = DEMI.test(h) || moinsDe;
      DEMI.lastIndex = 0;
      if (demi || STOP.test(h)) {
        STOP.lastIndex = 0;
        const quoi =
            ' ' +
            VERBES.reduce(
              (s, x) => s.replace(x[0], x[1]),
              t
                .replace(DEMI, (x) => (/^divis/.test(x) ? x.replace(/^divis\w*| par (?:deux|2)$/g, ' ') : ' '))
                .replace(REDUIRE, ' ')
                .replace(/ (?:un peu|beaucoup) /g, ' ')
            )
              .replace(/\bdivis\w*\b/g, ' ')
              .replace(STOP, ' ')
              .replace(/ +/g, ' ')
              .trim() +
            ' ',
          E = C.preciser(
            C.entites(quoi, M, false).E.filter(
              (x, i, A) => /^(cat|march|grp)$/.test(x.t) && A.findIndex((y) => y.t === x.t && y.v.join() === x.v.join()) === i
            ),
            quoi
          );
        // « tous mes abonnements » : ceux que je vois passer chaque mois
        if (!E.length && ABOS.test(quoi)) D.push(dater(Object.assign(tousAbos(demi ? 0.5 : 1), moinsDe ? {def: 1} : {})));
        if (E.length) D.push(dater(Object.assign(part(abonne(E, h, !demi), demi ? 0.5 : 1), moinsDe ? {def: 1} : {})));
      }
      STOP.lastIndex = 0;
    }
    return D.length ? D : null;
  }
  const CHEZ_MOI =
    /\b(?:demenag\w*|(?:prends|prenais|trouve|trouvais|loue|louais|ai|avais) (?:un |mon |une |ma )(?:propre )?(?:appart\w*|logement|studio|chambre|coloc\w*)|(?:pars|partais|quitt\w*) (?:de )?(?:chez (?:ma mere|maman|mon pere|mes parents)|la maison)|(?:vis|habite|vivais) seule?)\b/;
  /* un poste qui prend une autre valeur : « 10 € d'essence par semaine », « le resto tous les jours », « un paquet par jour ».
     Sans prix dit, je prends ton prix habituel : la moitié de tes achats de l'année sont plus chers, l'autre moitié moins. */
  const UN = {un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7},
    FOIS = {jour: 30.4375, semaine: 52 / 12, mois: 1},
    PETIT = '(?:le |la |les |l |mes |mon |ma |des |du )?',
    CHAQUE = '(?:par|chaque|tous les|toutes les)',
    TEMPS = '(jours?|semaines?|mois|ans?|annees?)';
  const DEPOSTE = new RegExp(
      ' (\\d+(?:\\.\\d+)?)(?: euros)? (?:de|d|en|pour|dans|au|aux|a la|a l|chez) ' + PETIT + '([a-z0-9 ]+?) ' + CHAQUE + ' ' + TEMPS + ' '
    ),
    PARPOSTE = new RegExp(
      ' (\\d+(?:\\.\\d+)?)(?: euros)? ' + CHAQUE + ' ' + TEMPS + ' (?:de|d|en|pour|dans|au|aux|a la|a l|chez) ' + PETIT + '([a-z0-9 ]+?) $'
    ),
    NFOIS =
      / (\d+|une?|deux|trois|quatre|cinq|six|sept) (?:fois|paquets?|restos?|pleins?|soirees?|sorties?) (?:par|chaque|tous les) (jour|semaine|mois)s? /,
    TOUS =
      / (?:(?:tous les|chaque|par) (jours?|soirs?|midis?|matins?)|(?:tous les|toutes les|chaque|le|par) (?:week ends?|weekends?|semaines?|lundis?|mardis?|mercredis?|jeudis?|vendredis?|samedis?|dimanches?)) /;
  const dePoste = (t) => {
    const Z = C.entites(
      ' ' +
        VERBES.reduce((s, x) => s.replace(x[0], x[1]), t)
          .replace(/ +/g, ' ')
          .trim() +
        ' ',
      NEO.M,
      false
    );
    return Z.mots.length || !Z.E.length || Z.E.length > 5 || !Z.E.every((x) => /^(?:cat|march|grp)$/.test(x.t))
      ? null
      : abonne(C.preciser(Z.E, t), t);
  };
  function poste(h) {
    if (
      /\b(?:de plus|en plus|supplementaires?|de moins|en moins|gagn\w*|touch\w*|recoi\w*|loyer|de cote|salaire|paye|epargn\w*|economis\w*)\b/.test(
        h
      )
    )
      return null;
    let m = h.match(DEPOSTE),
      v,
      u,
      nom;
    if (m) [, v, nom, u] = m;
    else if ((m = h.match(PARPOSTE))) [, v, u, nom] = m;
    if (m) {
      const E = dePoste(nom);
      return E ? Object.assign(part(E, 1), {k: 'poste', v: +v, u: unite(u)}) : null;
    }
    if (/ euros /.test(h)) return null;
    m = h.match(NFOIS);
    const x = m || h.match(TOUS);
    if (!x) return null;
    const un = m ? m[2] : x[1] ? 'jour' : 'semaine',
      nf = m ? UN[m[1]] || +m[1] : 1,
      nb = nf * FOIS[un],
      E = dePoste(
        h
          .replace(x[0], m && / (?:paquets?|restos?|pleins?|soirees?|sorties?) /.test(x[0]) ? ' ' + x[0].trim().split(' ')[1] + ' ' : ' ')
          .replace(/ paquets? /, ' tabac ')
          .replace(/ pleins? /, ' essence ')
          .replace(/ soirees? /, ' sorties ')
          .replace(
            / (?:je|j|on|vais|va|allais|mange|mangeais|prends|prenais|achete|achetais|fais|faisais|bois|buvais|commande|commandais|me|m|dehors|au|a|chez|la|le|un|une|du|de) (?=\S)/g,
            ' '
          )
          .replace(
            / (?:je|j|on|vais|va|allais|mange|mangeais|prends|prenais|achete|achetais|fais|faisais|bois|buvais|commande|commandais|me|m|dehors|au|a|chez|la|le|un|une|du|de) (?=\S)/g,
            ' '
          )
      );
    if (!E) return null;
    // ton prix habituel pour ça, sur un an
    const T0 = C.filtrer(cadre({m: 'depense', ents: E}), null).filter((o) => o.v < 0 && o.k === 'depense'),
      an = T0.filter((o) => o.date >= B().addDays(NEO.M.connuLe, -365)),
      L = an.length > 2 || !E.some((y) => y.etroit) ? an : T0.slice(-10),
      med = L.length > 2 || (L.length && E.some((y) => y.etroit)) ? B().r2(B().median(L.map((o) => -o.v))) : 0;
    // « deux fois par semaine » se compte comme « 35 € par semaine » : au vrai nombre de jours
    return med
      ? Object.assign(part(E, 1), {k: 'poste', v: B().r2(med * nf), u: unite(un), nb, med}, L.length < 3 ? {peu: L.length} : {})
      : null;
  }
  // « si le tabac augmente », « si les courses prennent 5 % », « si l'essence baisse de 10 % » : les prix bougent, pas tes habitudes
  const PRIX_BOUGE =
    / (?:si|imagine que|imaginons que|admettons que|supposons que|suppose que|mettons que) (?:(?:le |les )?prix (?:du |de la |des |de l |d |de )?|le |la |les |l |mon |ma |mes )?([a-z0-9 ]+?) (augment\w*|mont\w*|flamb\w*|explos\w*|doubl\w*|tripl\w*|(?:devien\w*|cout\w*|est|sont) plus chere?s?|prend|prennent|grimp\w*|baiss\w*|diminu\w*|(?:devien\w*|cout\w*|est|sont) moins chere?s?)(?: encore)?(?: (?:de )?(\d+(?:\.\d+)?)(?: (euros?|pour cent|pourcent))?)?(?: (?:par|le|au|a chaque|chaque) (paquet|litre|mois|achat|plein|fois))?(?= |$)/;
  function cherte(n, pc) {
    const m = n.match(PRIX_BOUGE);
    if (
      !m ||
      /\b(?:salaire|paye|paie|loyer|revenus?|budget|solde|aides?|bourse|smic|impots?|train de vie|depenses?|decouvert|dettes?|je|on|tu|patron|assurance|forfait)\b/.test(
        m[1]
      )
    )
      return null;
    const E = dePoste(m[1]);
    if (!E) return null;
    const bas = /^(?:baiss|diminu)|moins/.test(m[2]),
      euros = m[3] && /^euro/.test(m[4] || ''),
      d = part(E, 1);
    if (m[3] && !euros && !pc && !/cent/.test(m[4] || '')) return null;
    let v = /^doubl/.test(m[2]) ? 100 : /^tripl/.test(m[2]) ? 200 : m[3] ? +m[3] : 10,
      o = {};
    if (euros) {
      const b = B(),
        depuis = b.addDays(NEO.M.connuLe, -90),
        A = C.filtrer(cadre({m: 'depense', ents: E}), null).filter((y) => y.v < 0 && y.k === 'depense' && y.date > depuis),
        k = (A.length * 30.4375) / 90,
        par = m[5] || '',
        e1 = +m[3];
      if (!k || d.r < 0.5 || par === 'litre') return null; // le prix d'un litre : neo/dehors.js
      // « mes courses augmentent de 20 € » : par mois. « Le tabac prend 1 € » : à chaque achat. Le partage : 40 % d'un achat habituel
      if (par === 'mois' || (!par && e1 > 0.4 * b.median(A.map((y) => -y.v)))) {
        if (bas && e1 >= d.r) return null;
        v = Math.max(1, Math.round((e1 * 100) / d.r));
        return Object.assign(d, {part: ((bas ? 1 : -1) * e1) / d.r, cher: bas ? -v : v, mens: e1});
      }
      o = {fois: +m[3], nbm: k};
      v = Math.max(1, Math.round((k * +m[3] * 100) / d.r));
      return Object.assign(d, {part: ((bas ? 1 : -1) * k * +m[3]) / d.r, cher: bas ? -v : v}, o);
    }
    return Object.assign(d, {part: ((bas ? 1 : -1) * v) / 100, cher: bas ? -v : v, def: m[3] || /^(?:doubl|tripl)/.test(m[2]) ? 0 : 1});
  }
  // « si je passe chez Free à 20 € », « si mon forfait passe à 25 € » : le prix d'aujourd'hui se lit dans tes charges
  const OPERATEUR = /\b(?:free|sosh|red|sfr|bouygues|orange|digicel|only|lebara|syma|prixtel|la poste mobile|coriolis|auchan telecom)\b/;
  function charge(h, t, large) {
    let E = C.entites(
      ' ' +
        t
          .replace(/\b(?:passe\w*|chang\w*|vais|prends|trouve|chez|augment\w*|mont\w*|baiss\w*|diminu\w*|descend\w*|encore|de)\b/g, ' ')
          .replace(/ +/g, ' ')
          .trim() +
        ' ',
      NEO.M,
      false
    ).E.filter((x) => /^(cat|march)$/.test(x.t));
    const op =
        OPERATEUR.test(h) ||
        /\b(?:forfait|operateur|abonnement (?:telephone|mobile)|(?:mon|le|ma) (?:telephone|mobile|ligne) (?:passe|descend|baisse|augmente|monte))\b/.test(
          h
        ),
      tel = (NEO.M.D.enveloppes || []).find((q) => q.type === 'fixe' && /^T[ée]l[ée]phone/.test(q.categorie || ''));
    if (op && tel) E = [{t: 'cat', v: [tel.categorie]}];
    else {
      // une charge prévue mais pas encore payée n'est dans aucune opération : on la cherche dans tes enveloppes
      const L = (NEO.M.D.enveloppes || [])
        .filter((q) => q.type === 'fixe')
        .map((q) => ({
          q,
          n: C.norm(q.categorie)
            .split(' ')
            .filter((w) => w.length > 2 && h.includes(' ' + w + ' ')).length
        }))
        .filter((q) => q.n)
        .sort((x, y) => y.n - x.n || B().n(y.q.budget) - B().n(x.q.budget));
      // « mon assurance », quand tu en as deux : la plus chère, et le titre dit laquelle
      if (L.length && (large || L.length < 2 || L[0].n > L[1].n)) E = [{t: 'cat', v: [L[0].q.categorie]}];
    }
    if (E.length !== 1) return null;
    E = abonne(E, h, true);
    const p = part(E, 1),
      q = E[0].t === 'cat' && (NEO.M.D.enveloppes || []).find((x) => x.type === 'fixe' && x.categorie === E[0].v[0]),
      // le prix de tes derniers prélèvements, le même que partout ; l'enveloppe quand rien n'est encore passé
      de = p.fixe && p.f ? p.f : q ? B().n(q.budget) : 0;
    if (de < 1) return null;
    return {
      k: 'tarif',
      de,
      m: q && String(q.debut || '') > NEO.M.cur ? String(q.debut).slice(0, 7) : null,
      nom: nomPris(E[0]),
      ents: E
    };
  }
  function tarif(h, t) {
    const m = t.match(/ (?:a|pour) (\d+(?:\.\d+)?) euros(?: (?:par|le) mois)? /);
    if (
      !m ||
      !/\b(?:passe\w*|chang\w*|baiss\w*|descend\w*|augment\w*|monte|renegoci\w*|negoci\w*|vais|prends|trouve)\b/.test(h) ||
      /\bloyer\b|\bchang\w* de (?:telephone|mobile|voiture|ordi\w*|pc|console|tele)\b/.test(h)
    )
      return null;
    const x = charge(h, t.replace(m[0], ' '));
    return x && Object.assign(x, {v: +m[1]});
  }
  // « 10 € par jour jusqu'à la paye » : pas besoin de 2034, le compte est vite fait
  function courtTerme(h) {
    const m = h.match(/(\d+(?:\.\d+)?)(?: euros)? (?:par|chaque|le|la|tous les) (jours?|semaines?)/);
    return m ? [{k: 'jour', v: B().r2(/^s/.test(m[2]) ? m[1] / 7 : +m[1])}] : null;
  }

  /* ce que pèse un poste ou une enseigne. Face à ton rythme actuel : la même règle que le moteur (tes 90 derniers jours connus, ramenés à un mois).
   Face à tes enveloppes : ce qu'elles prévoient pour lui. Un abonnement ou une charge compte pareil des deux côtés */
  // le prix d'un seul prélèvement, quand la question n'en nomme qu'un dans son poste
  const nomPris = (y) => (y.recs ? B().etListe(Array.from(new Set(y.recs.map((r) => r.replace(/, celui du .*/, ''))))) : C.nomEnt(y)),
    laDedans = (E, cat, nom) => {
      const x = (E || []).find((y) => y.recs && y.v.includes(cat));
      return !x || x.recs.includes(nom);
    };
  /* « si j'arrête » un abonnement : ce prélèvement-là, pas tout le poste où il est rangé.
     Une marque qu'on arrête : ses abonnements, pas ce qu'on y a acheté un jour */
  function abonne(E, h, arret) {
    const K = NEO.contrats,
      REC = NEO.M.rec || [];
    if (!K || !E) return E;
    return E.map((x) => {
      const cats =
          x.t === 'cat'
            ? x.v
            : x.t === 'march' && arret && x.mot
              ? K.nommes(' ' + x.mot + ' ')
                  .filter((y) => y.mensuel)
                  .map((y) => y.cat)
              : [],
        tous = REC.filter((r) => cats.includes(r.cat));
      if (!tous.length) return x;
      const R = K.prelevements(cats, h),
        y = x.t === 'cat' ? x : {t: 'cat', v: Array.from(new Set(cats)), mot: x.mot, pos: x.pos};
      return R.length && R.length < tous.length ? Object.assign({}, y, {recs: R.map((r) => r.libelle)}) : y;
    });
  }
  function part(E0, x) {
    const M = NEO.M,
      b = B(),
      REC = M.rec || [],
      // « toutes mes charges fixes » : celles que ton plan compte, une par une, sans les achats en ligne d'un seul jour
      E = E0.map((y) =>
        y.t === 'grp' && y.v.length === 1 && y.v[0] === 'Charges fixes'
          ? Object.assign({}, y, {
              t: 'cat',
              v: Array.from(
                new Set(REC.map((r) => r.cat).concat((M.D.enveloppes || []).filter((q) => q.type === 'fixe').map((q) => q.categorie)))
              )
            })
          : y
      ),
      m1 = b.prevM(M.vuMois),
      m2 = b.prevM(m1),
      L = C.filtrer(cadre({m: 'depense', ents: E}), null),
      fixe = (o) => b.groupOf(o.cat).nom === 'Charges fixes',
      som = (F, m) =>
        -b.sum(
          L.filter((o) => o.mois === m && F(o)),
          (o) => o.v
        ),
      vie = (o) => (o.k === 'depense' || o.k === 'rembachat') && !fixe(o),
      env = (c, t) => (M.D.enveloppes || []).find((q) => q.type === t && q.categorie === c);
    const seul = (c) =>
        NEO.base(M)
          .L.filter((o) => o.cat === c && o.mois >= m2)
          .every((o) => L.includes(o)),
      dedans = new Set(L.filter(vie).map((o) => o.o)),
      r = Math.max(
        0,
        b.parMois90(M, (o) => dedans.has(o))
      );
    let f = 0,
      n = 0;
    new Set(L.filter((o) => fixe(o) && o.mois >= m2).map((o) => o.cat)).forEach((c) => {
      // le prix de tes derniers prélèvements, celui que ton plan compte ; l'enveloppe quand je n'en connais aucun
      const q = env(c, 'fixe'),
        p = b.sum(
          REC.filter((r) => r.cat === c && laDedans(E, c, r.libelle)),
          (r) => r.montant
        );
      f +=
        (seul(c) && (p || (q && b.n(q.budget)))) || (som((o) => fixe(o) && o.cat === c, m1) + som((o) => fixe(o) && o.cat === c, m2)) / 2;
    });
    new Set(
      E.filter((q) => q.t === 'cat')
        .flatMap((q) => q.v)
        .concat(L.filter((o) => vie(o) && o.mois >= m2).map((o) => o.cat))
    ).forEach((c) => {
      const q = env(c, 'variable');
      if (q)
        n +=
          E.some((y) => y.t !== 'march' && !y.etroit && (y.v.includes(c) || y.t === 'grp')) || seul(c)
            ? b.n(q.budget)
            : Math.min(b.n(q.budget), r);
    });
    // une charge qui a une date de début et n'a encore rien pris : dès ce mois-ci si elle a commencé, sinon quand elle commencera
    const neuves = (M.D.enveloppes || []).filter(
        (q) =>
          q.type === 'fixe' &&
          q.debut &&
          E.some((y) => y.t === 'cat' && !y.etroit && y.v.includes(q.categorie)) &&
          !REC.some((y) => y.cat === q.categorie) &&
          !L.some((o) => o.cat === q.categorie)
      ),
      venir = neuves.filter((q) => String(q.debut).slice(0, 7) > M.cur);
    neuves.filter((q) => !venir.includes(q)).forEach((q) => (f += b.n(q.budget)));
    return {
      k: 'sans',
      r: b.r2(r),
      f: b.r2(f),
      n: b.r2(n),
      venir: venir.map((q) => ({v: b.n(q.budget), m: String(q.debut).slice(0, 7), nom: q.categorie})),
      part: x,
      ents: E,
      nom: B().etListe(E0.map(nomPris)),
      fixe: (f > 0 || venir.length > 0) && r < 0.5,
      m1,
      m2
    };
  }
  // tous les prélèvements réguliers d'un coup : leur prix d'aujourd'hui
  function tousAbos(x) {
    const b = B(),
      L = NEO.M.fixes;
    return Object.assign(part([{t: 'cat', v: Array.from(new Set(L.map((r) => r.cat))), nom: 'en abonnements'}], x), {
      r: 0,
      n: 0,
      f: b.r2(b.sum(L, (r) => r.montant)),
      fixe: true,
      abos: L.length,
      venir: [],
      nom: 'tes abonnements'
    });
  }
  // ce que tu y mets chaque mois en ce moment
  const rythmeDe = (E) => {
    const d = part(E, 1);
    return B().r2(d.r + d.f);
  };
  const poids = (d, reel) =>
    d.mens && Math.abs(d.part) !== 1 ? (d.cher > 0 ? -d.mens : d.mens) : B().r2(d.part * (d.f + (reel ? d.r : d.n)));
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

  /* ---------- 3. des morceaux aux réglages du simulateur ---------- */
  const mD = (m) => 'en ' + B().fml(m),
    par = (d) => (d.m && d.m === d.z && !d.u ? '' : ' par ' + (d.u || 'mois')),
    // « en mars 2027 », « de mars à juin 2027 », « dès mars 2027 », « jusqu'en juin 2027 »
    dates = (d) =>
      d.m && d.z
        ? d.m === d.z
          ? ' en ' + B().fml(d.m)
          : ' ' + (d.m.slice(0, 4) === d.z.slice(0, 4) ? B().deMois(d.m) : B().deM(d.m)) + ' à ' + B().fml(d.z)
        : (d.m ? ' dès ' + B().fml(d.m) : '') + (d.z ? " jusqu'en " + B().fml(d.z) : '');
  const frequence = (n) =>
    n > 30
      ? 'tous les jours'
      : n < 4
        ? B().plural(Math.round(n), 'fois', 'fois') + ' par mois'
        : B().plural(Math.round((n * 12) / 52), 'fois', 'fois') + ' par semaine';
  // un loyer qui s'arrête : ensuite, celui que tes prévisions comptent déjà, ou aucun
  const apres = (d) => {
    const S0 = d.z && B().simDefaut(NEO.M);
    return !S0 ? '' : S0.depart !== 'jamais' && S0.loyer > 0 && S0.depart <= B().nextM(d.z) ? ', puis ' + eur(S0.loyer) : ', puis aucun';
  };
  const DIT = {
    plus: (d) => eur(d.v) + ' de plus' + par(d) + dates(d),
    moins: (d) => eur(d.v) + ' de revenus en moins' + par(d) + dates(d),
    depmoins: (d) => eur(d.v) + ' de dépenses en moins' + par(d) + dates(d),
    depplus: (d) => (d.dit ? d.dit : eur(d.v) + ' de dépenses en plus' + par(d)) + dates(d),
    vie: (d) => 'vivre avec ' + eur(d.v) + par(d) + dates(d),
    embauche: (d) => 'embauche à ' + eur(d.v) + ' net' + (d.u ? par(d) : '') + ' en ' + B().fml(d.m || NEO.M.traj.hireM),
    paye: (d) => 'salaire de ' + eur(d.v) + (d.u ? par(d) : '') + (d.m ? ' dès ' + B().fml(d.m) + ',' : '') + " jusqu'à l'embauche",
    loyer: (d) => 'loyer de ' + eur(d.v) + dates(d) + apres(d),
    depart: (d) => 'ton logement ' + mD(d.m),
    jamais: () => 'pas de loyer',
    hausse: (d) => (d.v ? 'train de vie +' + d.v + NB + "% à l'embauche" : "même train de vie à l'embauche"),
    achat: (d) => (d.dit ? d.dit + ' à ' : 'achat de ') + eur(d.v) + (d.m ? ' ' + mD(d.m) : ''),
    recu: (d) => eur(d.v) + ' reçus ' + mD(d.m || NEO.M.cur),
    perte: (d) => eur(d.v) + ' en moins, une fois, ' + mD(d.m || NEO.M.cur),
    sanspaye: (d) => (d.une ? 'sans ta paye ' + B().deM(d.m) : B().plural(d.nb, 'mois', 'mois') + ' sans salaire dès ' + B().fml(d.m)),
    tarif: (d) => d.nom + ' à ' + eur(d.v) + ' au lieu de ' + eur(d.de),
    sans: (d) =>
      d.mens
        ? d.nom + ', ' + eur(d.mens) + (d.cher > 0 ? ' de plus' : ' de moins') + ' par mois'
        : d.cher
          ? d.nom +
            (d.cher === 100 ? ' deux fois plus cher' : ' ' + Math.abs(d.cher) + NB + '% ' + (d.cher > 0 ? 'plus cher' : 'moins cher'))
          : (d.part < 0.4 ? 'un quart de moins : ' : d.part < 1 ? 'moitié moins : ' : 'sans ') +
            d.nom.replace(/^T(?=(?:a|on|es) )/, 't') +
            dates(d),
    poste: (d) => d.nom + ' ' + (d.nb ? frequence(d.nb) : 'à ' + eur(d.v) + par(d)),
    tenir: () => 'tu tiens tes enveloppes',
    actuel: () => 'tu continues comme ça',
    jour: (d) => eur(d.v) + " par jour jusqu'à la paye"
  };
  // à quoi on compare : ce qui touche à ta façon de vivre se compare à ton rythme actuel, le reste à tes enveloppes
  const BASE = /^(tenir|actuel)$/,
    parRapport = (H) => {
      const q = H.dits.find((d) => BASE.test(d.k));
      return q
        ? q.k === 'tenir'
          ? 'actuel'
          : 'tenir'
        : H.ref ||
            (H.dits.some((d) => /^(depmoins|depplus|vie)$/.test(d.k) || (/^(?:sans|poste)$/.test(d.k) && !d.fixe)) ? 'actuel' : 'tenir');
    };
  function regler(H) {
    // un seul réglage par morceau ; les sommes par mois s'ajoutent ; tout le reste est identique des deux côtés
    const S = {},
      nx = B().nextM(NEO.M.cur),
      S0 = B().simDefaut(NEO.M),
      L = [],
      date = (d, v) => L.push(Object.assign({v: B().r2(v), du: d.m || nx}, d.z ? {au: d.z} : {})),
      // « 5 € par jour dès mars » : chaque mois au vrai nombre de ses jours
      dateJ = (d, s) =>
        auJour(d) == null ? date(d, s * men(d)) : L.push(Object.assign({v: 0, j: s * auJour(d), du: d.m || nx}, d.z ? {au: d.z} : {}));
    let x = 0,
      vie;
    H.dits.forEach((d) => {
      const s = {plus: 1, depmoins: 1, sans: 1, moins: -1, depplus: -1}[d.k];
      if (s && d.k !== 'sans') {
        if (d.m || d.z) dateJ(d, s);
        else x += s * men(d);
      }
      if (d.k === 'vie') {
        if (d.m || d.z) S.vieM = Object.assign({v: men(d), du: d.m || nx}, d.z ? {au: d.z} : {});
        else vie = men(d);
      }
      if (d.k === 'embauche') {
        S.embauche = men(d);
        if (d.m && d.m !== NEO.M.traj.hireM) S.embaucheM = d.m;
      }
      if (d.k === 'paye' && d.m) {
        // « un boulot à 1 500 € en 2028 » : ton salaire d'ici là, puis celui-là jusqu'à l'embauche
        // `mini` : au moins ce salaire-là, une paye déjà prévue plus haute reste comme elle est
        for (let m = d.m; m < NEO.M.traj.hireM; m = B().nextM(m)) {
          const v = B().r2(men(d) - NEO.M.salaireMois(m));
          if (!d.mini || v > 0) L.push({v, du: m, au: m});
        }
      } else if (d.k === 'paye') S.paye = men(d);
      if (d.k === 'loyer' && d.z) {
        // de juin à août : ces mois-là seulement, le reste de tes prévisions ne bouge pas
        const du = d.m || nx,
          deja = S0.depart !== 'jamais' && S0.depart <= d.z ? S0.depart : null;
        if (!deja || du < deja) L.push({v: B().r2(-men(d)), du, au: deja ? B().prevM(deja) : d.z});
        if (deja) L.push({v: B().r2(S0.loyer - men(d)), du: du > deja ? du : deja, au: d.z});
      } else if (d.k === 'loyer') {
        if (d.m && S0.depart !== 'jamais' && d.m > S0.depart && !H.dits.some((q) => q.k === 'depart')) date(d, S0.loyer - men(d));
        else {
          S.loyer = men(d);
          if (d.m) S.depart = d.m;
        }
      }
      if (d.k === 'depart') S.depart = d.m;
      if (d.k === 'jamais') S.depart = 'jamais';
      if (d.k === 'hausse') S.hausse = d.v;
      if (d.k === 'achat') {
        S.achat = d.v;
        S.achatM = d.m || nx;
      }
      if (d.k === 'recu') {
        S.achat = -d.v;
        S.achatM = d.m || NEO.M.cur;
      }
      if (d.k === 'perte') {
        S.achat = d.v;
        S.achatM = d.m || NEO.M.cur;
      }
      if (d.k === 'tarif') {
        if (d.m) date(d, d.de - d.v);
        else x += d.de - d.v;
      }
      if (d.k === 'sanspaye') {
        let m = d.m;
        for (let i = 0; i < d.nb; i++) {
          L.push({v: B().r2(-NEO.M.salaireMois(m)), du: m, au: m});
          m = B().nextM(m);
        }
      }
    });
    const q = H.dits.find((d) => BASE.test(d.k));
    if (vie !== undefined) S.vie = vie;
    else if (q ? q.k === 'actuel' : parRapport(H) === 'actuel') S.vie = null;
    H.dits.forEach((d) => {
      if (d.k === 'sans') {
        const p = poids(d, S.vie === null);
        if (d.m || d.z) date(d, p);
        else x += p;
        // ce qui change de prix plus tard, tant que l'arrêt dure
        (d.venir || []).forEach((y) => {
          const du = d.m && d.m > y.m ? d.m : y.m;
          if (!d.z || du <= d.z) L.push(Object.assign({v: B().r2(y.v * d.part), du}, d.z ? {au: d.z} : {}));
        });
      }
      if (d.k === 'poste') x += poids(d, S.vie === null) - men(d);
    });
    // ce qui commence tout de suite compte aussi d'ici ta paye, au jour le jour : l'écart avec les mois entiers entre une fois, avec ton premier mois
    const m1 = NEO.M.traj.months[0],
      tot = H.dits.filter(
        (d) => deSuite(d) || (!d.m && (d.k === 'tarif' || (m1 === NEO.M.cur && /^(?:plus|moins|depplus|depmoins)$/.test(d.k))))
      );
    if (tot.length && !NEO.M.aveugle && NEO.T && NEO.T.M === NEO.M) {
      const reel = S.vie === null,
        i = NEO.T.idx(m1 + '-' + B().dim(m1));
      let fait = 0;
      for (let m = nx; m <= m1; m = B().nextM(m))
        tot.forEach((d) => {
          if (d.z && m > d.z) return;
          fait +=
            d.k === 'sans'
              ? poids(d, reel) +
                B().sum(
                  (d.venir || []).filter((y) => y.m <= m),
                  (y) => y.v * d.part
                )
              : d.k === 'poste'
                ? poids(d, reel) - men(d)
                : d.k === 'tarif'
                  ? d.de - d.v
                  : (/^(?:plus|depmoins)$/.test(d.k) ? 1 : -1) * (d.z && auJour(d) != null ? auJour(d) * B().dim(m) : men(d));
        });
      const v = B().r2(decale({dits: tot}, reel, i).g(i) - fait);
      // moins de 50 centimes : compté, mais pas la peine de le dire
      if (Math.abs(v) >= 0.01) L.push(Object.assign({v, du: m1, au: m1}, Math.abs(v) < 0.5 ? {fin: 1} : {avant: 1}));
    }
    // une somme par jour ou par semaine : chaque mois au vrai nombre de ses jours, 28 ou 31, jamais 30,44
    if (!NEO.M.aveugle) {
      const m2 = B().nextM(m1),
        hM = NEO.M.traj.hireM,
        cher = 1 + (NEO.M.traj.infl || 0),
        nb = B().dim(m1),
        pas = (s, d, du, au, k) =>
          du <= (au || '9999-12') && L.push(Object.assign({v: B().r2(-s * k * men(d)), j: s * k * auJour(d), du, fin: 1}, au ? {au} : {}));
      H.dits.forEach((d) => {
        const j = auJour(d);
        if (j == null) return;
        const s = {plus: 1, depmoins: 1, moins: -1, depplus: -1, poste: -1, vie: -1}[d.k];
        if (d.k !== 'vie') {
          if (!d.m && !d.z) pas(s, d, m2, null, 1);
          return;
        }
        // vivre avec tant par jour : le mois de ta paye ne compte que depuis elle ; à l'embauche, ton train de vie monte
        const de = d.m && d.m > m2 ? d.m : m2,
          J = NEO.M.fdm.jours,
          n1 = nb - +NEO.M.payDate.slice(8) + 1,
          v1 = B().r2(B().r2(men(d) / 30.4375) * J + (men(d) * n1) / nb - j * (J + n1));
        if (!d.m && Math.abs(v1) >= 0.01) L.push({v: v1, du: m1, au: m1, fin: 1});
        if (hM && hM > de) {
          pas(s, d, de, d.z && d.z < hM ? d.z : B().prevM(hM), 1);
          if (!d.z || d.z >= hM) pas(s, d, hM, d.z, cher);
        } else pas(s, d, de, d.z, hM ? cher : 1);
      });
    }
    if (x) S.extra = B().r2(x);
    if (L.length) S.plus = L;
    return S;
  }
  const nomDe = (H) => maj(H.dits.map((d) => DIT[d.k](d)).join(', '));

  /* ---------- 4. lire une question ---------- */
  // le jour demandé : « à la fin du mois », « le 15 janvier » se calculent au jour près ; plus loin, la fin du mois demandé
  const jourDit = (z) => {
    const b = B(),
      cur = NEO.M.cur,
      m = String(z).slice(0, 7);
    // une paye arrivée en avance laisse un mois entier devant : « fin janvier » est alors avant le premier mois de tes prévisions
    const pres = m === cur || (m === b.nextM(cur) && +z.slice(8) < b.dim(m)) || z <= NEO.M.payDate || m < NEO.M.traj.months[0];
    return z > NEO.M.today && pres ? {le: z} : m > cur ? {m} : {};
  };
  // la veille de ta paye, « avant ma paye » c'est ta paye elle-même
  const jourP = (p) =>
    p ? jourDit(p.paye && p.b <= NEO.M.today && NEO.M.payDate > NEO.M.today ? NEO.M.payDate : String(p.point || p.b || p.a)) : {};
  const jourDe = (s) => jourP(C.periodes(s, NEO.M, true).P[0]);
  // « …, je passe sous zéro quand ? », « … je serai à découvert avant ma paye ? », « … je tiens jusqu'à quand ? » : la question porte sur le premier jour sous zéro
  const ZERO_NU =
      '(?:(?:en )?(?:sous|dessous(?: de| du)?) (?:le |la )?(?:barre du )?(?:zero|0)|(?:a|en|au) decouvert|dans le rouge|(?:en|dans le|au) negatif|a sec)',
    ZERO = new RegExp(' ' + ZERO_NU + ' '),
    TIENS = / (?:je|on) (?:(?:vais|peux|peut|pourrais?|pourrai) )?(?:tiens|tient|tiendrais?|tiendrait|tiendra|tenir) /,
    DIT_ZERO = new RegExp(
      ' (?:(?:quand|a partir de quand|des quand|quel jour|a quelle date|combien de temps|jusqu a quand) )?(?:est ce )?(?:que |qu )?(?:' +
        '(?:je|j|on|mon compte|mon solde|ca) (?:(?!(?:je|j|on|si|et|que|qu) )[a-z]+ ){1,4}?' +
        ZERO_NU +
        '|(?:je|on) (?:(?:vais|peux|peut|pourrais?|pourrai) )?(?:tiens|tient|tiendrais?|tiendrait|tiendra|tenir)(?= (?:quand|combien|jusqu|longtemps|encore|le mois|bon|sans|si|$)))(?= )'
    );
  // « et si j'arrête le tabac, je passe sous zéro quand ? » : l'hypothèse d'un côté, la question de l'autre, dans les deux sens
  function zeroSi(s) {
    const m = s.match(DIT_ZERO);
    if (!m) return null;
    const a = s.slice(0, m.index + 1),
      suite = s.slice(m.index + m[0].length),
      SANS = /^ (?:(?:et|mais|alors) )*sans (?!rien |compter |toucher |depenser |(?:ma |la |une )?(?:paye|paie|salaire) )(.+) $/,
      sans = a.match(SANS),
      // « je tiens jusqu'à quand sans le tabac ? »
      fin = suite.match(
        /^((?: (?!sans )\S+){0,4}) sans (?!rien |compter |toucher |depenser |(?:ma |la |une )?(?:paye|paie|salaire) )(.+) $/
      );
    if (sans) return {h: ' si j arrete ' + sans[1] + ' ', q: s.slice(m.index)};
    if (fin && !/ si /.test(s)) return {h: ' si j arrete ' + fin[2] + ' ', q: a + m[0].trim() + fin[1] + ' '};
    if (a.trim().split(' ').length > 2 && (DEBUT.test(a) || GERONDIF.test(a))) return {h: a, q: s.slice(m.index)};
    return DEBUT.test(suite) || GERONDIF.test(suite) ? {h: suite, q: a + m[0].trim() + ' '} : null;
  }
  const zeroDit = (q) => {
    const t = ' ' + String(q).trim() + ' ',
      b = B(),
      M = NEO.M,
      sous = ZERO.test(t);
    if (!sous && !TIENS.test(t)) return null;
    const p = C.periodes(t, M, true).P[0],
      quand = / (?:quand|date|quel jour|combien de temps|longtemps|a partir de) /.test(t);
    return {
      zero: quand ? 'quand' : 'oui',
      tient: !sous,
      // « je vais tenir ? » : jusqu'à la paye
      zp:
        !p && (sous || quand || M.payDate <= M.today)
          ? null
          : (!p || p.paye) && M.payDate > M.today
            ? {a: b.addDays(M.today, 1), b: b.addDays(M.payDate, -1), paye: 1}
            : p.b > M.today
              ? {a: sous ? p.a : b.addDays(M.today, 1), b: p.b, nom: p.nom}
              : null
    };
  };
  // « si j'achète une télé à 300 €, j'aurais combien à la fin du mois ? » : ton solde ce jour-là, l'achat fait
  const aUneDate = (q, s0, v, z) => {
    const nom = C.nomAchat({q, prix: v, mots: [], dits: []}).replace(/&#39;/g, "'");
    return cadre({q, s0, m: 'si', si: Object.assign({dits: [{k: 'achat', v, m: null, dit: /&/.test(nom) ? '' : nom}]}, jourDit(z))});
  };
  function lire(s0, q, prec) {
    if (prec && prec.m === 'si' && prec.si) {
      const m = s0.match(
        /^ (?:(?:et|ou|plutot|sinon|alors|avec|a|pour|si c est|si c etait) )*(\d+(?:\.\d+)?)(?: euros)?(?: (?:par mois|de plus|de moins|net))*(?: ?)$/
      );
      if (m) {
        const D = prec.si.dits.map((d) => Object.assign({}, d)),
          d = D.find((x) => x.v != null && x.k !== 'sans');
        if (d) {
          d.v = +m[1];
          return cadre({q, s0, m: 'si', si: Object.assign({}, prec.si, {dits: D})});
        }
      }
    }
    if (/\b(?:paye|paie|fin (?:de|du) mois)\b/.test(s0) && /\b(?:jusqu|avant|d ici)\b/.test(s0)) {
      const J = courtTerme(s0);
      if (J) return cadre({q, s0, m: 'si', si: Object.assign({dits: J}, zeroSi(s0) && zeroDit(s0))});
    }
    const ch = cherte(C.norm(q), /%|pour ?cents?/i.test(q));
    if (ch)
      return cadre({
        q,
        s0,
        m: 'si',
        si: Object.assign({dits: [ch]}, / (?:j aurais?|aurais? je|il (?:me )?rest\w+|je serais? a) /.test(s0) ? jourDe(s0) : {})
      });
    // « 50 € de plus par mois », sans verbe : de l'argent qui rentre, sauf si c'est « de moins »
    const nu = C.norm(q)
      .trim()
      .match(
        /^(?:(?:et|avec|ou) )?(\d+(?:\.\d+)? euros (?:(?:de|en) (plus|moins) (?:par|chaque|tous les) (?:mois|ans?|semaines?|jours?)|(?:par|chaque|tous les) (?:mois|ans?|semaines?|jours?) (?:de|en) (plus|moins)))$/
      );
    const zs = nu ? null : zeroSi(s0),
      c = nu
        ? {h: ' je ' + (nu[2] === 'plus' || nu[3] === 'plus' ? 'gagne ' : 'depense ') + nu[1] + ' ', q: ' '}
        : decouper(zs ? zs.h : s0);
    if (!c) return null;
    if (zs) c.q = zs.q.trimEnd() + ' ' + c.q.trimStart();
    // « si je verse 100 € par mois sur mon livret » : c'est mettre de côté
    const li =
        LIVRET.test(c.h) && c.h.match(new RegExp(' (?:je|j|on) (?:[a-z]+ ){1,2}?' + N_EUROS + '(?: [a-z]+)*? (' + RYTHME_DIT + ')(?= )')),
      ep = li && !/ (?:prends|retire\w*|sors) /.test(c.h) && C.comprendre('si je mets ' + li[1] + ' € de côté ' + li[2], null, {});
    if (ep && ep.m === 'epargne') return Object.assign(ep, {q, s0});
    if (SON_LOYER.test(c.h)) return cadre({q, s0, m: 'si', si: {dits: [], brut: / \d+(?:\.\d+)? euros /.test(c.h) ? 'flou' : 'combien'}});
    c.h = sens(c.h);
    let D = morceaux(c.h);
    // « si j'achète un vélo à 300 €, je passe sous zéro quand ? » : le vélo en moins sur ton compte, dès demain
    const px = zs && !D && ACHAT.test(c.h) && c.h.match(/ (\d+(?:\.\d+)?) euros /g);
    if (px && px.length === 1) {
      const v = parseFloat(px[0]),
        nom = C.nomAchat({q, prix: v, mots: [], dits: []}).replace(/&#39;/g, "'");
      if (v > 0) D = [{k: 'achat', v, m: null, dit: /&/.test(nom) ? '' : nom}];
    }
    if (!D) {
      const t = c.h,
        nb = / \d+(?:\.\d+)? euros /.test(t);
      return !/\b(?:de cote|epargn\w*|economis\w*|plac\w*|virement)\b/.test(t) &&
        (nb ? !ACHAT.test(t) : GAGNE.test(t) || JOB.test(t) || BOULOT.test(t) || AUGMENTE.test(t) || DONNE.test(t)) &&
        !C.periodes(t, NEO.M, true).P.length
        ? cadre({q, s0, m: 'si', si: {dits: [], brut: nb ? 'flou' : 'combien'}})
        : null;
    }
    if (D.some((d) => d.k === 'brut') || (/%|pour ?cents?/i.test(q) && !D.some((d) => d.k === 'hausse')))
      return cadre({q, s0, m: 'si', si: {dits: [], brut: D.some((d) => d.k === 'brut') ? 'brut' : 'pc'}});
    D.forEach((d) => {
      if (d.ca && d.k === 'depplus') d.dit = redit(q, d.ca);
      delete d.ca;
    });
    const H = {dits: D.filter((d, i) => D.findIndex((x) => x.k === d.k) === i || /^(plus|moins|depmoins|depplus|sans)$/.test(d.k))};
    if (H.dits.filter((d) => /^(achat|recu|perte)$/.test(d.k)).length > 1)
      H.dits = H.dits.filter(
        (d, i) => !/^(achat|recu|perte)$/.test(d.k) || H.dits.findIndex((q) => /^(achat|recu|perte)$/.test(q.k)) === i
      ); // une seule grosse somme à la fois
    const de = H.dits.find((d) => d.k === 'depart'),
      lo = H.dits.find((d) => d.k === 'loyer');
    if (de && lo && lo.m === de.m) delete lo.m; // « un logement à 350 € en septembre » : une seule date
    // la question posée avec : une date (« fin 2030 ») ou une somme à atteindre (« quand j'aurai 10 000 € »)
    const an = C.periodes(c.q, NEO.M, true),
      p = an.P[0],
      a = an.s.match(/ (\d+(?:\.\d+)?) euros /);
    if (a && /\b(?:quand|date|combien de temps|j aurai|j aurais|atteind\w*|arriv\w*|avoir)\b/.test(c.q)) H.cible = +a[1];
    else if (zeroDit(c.q)) return cadre({q, s0, m: 'si', si: Object.assign(H, zeroDit(c.q))});
    else if (p) Object.assign(H, jourP(p));
    // « … par an ? » : ce que ça change chaque année, avant ce que ça donne au bout
    const u =
      !H.cible && !H.m && !H.le && c.q.match(/ (?:par|chaque|en une?|sur une?|tous les|toutes les) (an|annee|mois|semaine|jour)s?(?= )/);
    if (u) H.par = UNITE[u[1]];
    // « combien j'économiserais sans le tabac ? » : chaque mois d'abord, puis au bout
    else if (!H.cible && !H.m && !H.le && / (?:j economis\w*|je gagnerais|je mettrais de cote|ca (?:me |m )?(?:fait|ferait)) /.test(c.q))
      H.par = 'mois';
    return cadre({q, s0, m: 'si', si: H});
  }

  /* ---------- 5. répondre ---------- */
  const depuis = (V, v) => {
    let k = V.length;
    while (k > 0 && V[k - 1] >= v) k--;
    return k < V.length ? k : -1;
  }; // premier mois après lequel on ne repasse plus dessous
  const ecartMois = (a, z) => {
    const n = z - a;
    return n > 0 ? B().plural(n, 'mois', 'mois') + ' plus tôt' : n < 0 ? B().plural(-n, 'mois', 'mois') + ' plus tard' : 'même mois';
  };
  // un jour tout proche : au jour le jour, sur la même courbe que ton solde, sans attendre le mois prochain
  // ce que la courbe « à ton rythme » compte pour vivre d'ici la fin d'un mois, comparé à ta moyenne de 90 jours
  function allureVers(m) {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      i = Math.min(T.idx(m + '-' + b.dim(m)), T.N - 1),
      j = i - T.auj;
    if (!(j > 0) || !(M.proj.reel > 0.5)) return 1;
    let s = 0;
    for (let k = T.auj + 1; k <= i; k++) (T.obl[k] || []).forEach((o) => (s += o ? o.montant : 0));
    return ((M.solde + M.proj.cachees - s - T.Bas[i]) * 30.4375) / j / M.proj.reel;
  }
  // ce qui s'arrête ou change de rythme commence tout de suite ; une somme par mois, le mois prochain
  const deSuite = (d) =>
    !d.m && (/^(?:sans|poste)$/.test(d.k) || (/^(?:plus|moins|depplus|depmoins)$/.test(d.k) && /^(?:jour|semaine)$/.test(d.u || '')));
  /* un « et si », jour par jour jusqu'au jour n : g(i) = ce qu'il ajoute ou retire à ta courbe au jour i.
     Le même calcul sert la semaine prochaine, « je passe sous zéro quand ? » et les mois lointains : aux fins de mois, il retombe sur tes prévisions refaites. */
  function decale(H, reel, n) {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      t0 = T.auj,
      W = reel ? T.Bas : T.A,
      total = reel ? M.proj.reel : M.proj.budVar,
      cher = 1 + (M.traj.infl || 0),
      veille = Math.max(t0, T.paye - 1),
      iH = Math.max(veille + 1, M.traj.hireM ? T.idx(M.traj.hireM + '-01') : Infinity),
      finCur = T.idx(M.cur + '-' + b.dim(M.cur)),
      nx = b.nextM(M.cur),
      tombe = new Float64Array(n + 2),
      payes = [];
    for (let k = t0 + 1; k <= n; k++) {
      tombe[k] = k > t0 + 1 ? tombe[k - 1] : 0;
      (T.obl[k] || []).forEach((o) => {
        if (!o) return;
        tombe[k] += o.montant;
        if (o.type === 'paye') payes.push({i: k, v: -o.montant});
      });
    }
    // ce que la courbe compte pour vivre, de demain au jour k ; à l'embauche ton train de vie monte, mais un poste que tu arrêtes reste compté au prix d'aujourd'hui
    const brut = (k) => (k <= t0 ? 0 : M.solde + M.proj.cachees - tombe[k] - W[k]),
      vecu = (k) => (k < iH ? brut(k) : brut(iH - 1) + (brut(k) - brut(iH - 1)) / cher),
      // combien de mois de demain au jour k : au jour le jour jusqu'à ta paye (autant de jours que le budget du jour), puis un mois entier compte pour un
      jourPlein = M.fdm.jours / Math.max(1, T.paye - 1 - t0) / 30.4375,
      m1 = M.traj.months[0],
      finM1 = T.idx(m1 + '-' + b.dim(m1)),
      part1 = (finM1 - veille) / b.dim(m1), // le mois de ta paye ne compte que depuis elle
      nMois = (k) => {
        if (k <= t0) return 0;
        if (k <= veille) return (k - t0) * jourPlein;
        const a = M.fdm.jours / 30.4375; // aujourd'hui compris, même si ta paye est pour demain
        if (k <= finM1) return a + (k - veille) / b.dim(m1);
        const z = T.date(k),
          m = z.slice(0, 7);
        return a + part1 + (+m.slice(0, 4) - +m1.slice(0, 4)) * 12 + (+m.slice(5) - +m1.slice(5)) - 1 + +z.slice(8) / b.dim(m);
      },
      nMoisCher = (k) => (k < iH ? nMois(k) : nMois(iH - 1) + (nMois(k) - nMois(iH - 1)) * cher),
      // combien de jours de demain au jour k ; aujourd'hui compte aussi, réparti jusqu'à ta paye comme sur tes courbes
      nJours = (k) => (k <= t0 ? 0 : k <= veille ? ((k - t0) * M.fdm.jours) / (veille - t0) : M.fdm.jours + k - veille),
      nJoursCher = (k) => (k < iH ? nJours(k) : nJours(iH - 1) + (nJours(k) - nJours(iH - 1)) * cher),
      // un changement daté ne compte que de son premier à son dernier mois
      du = (d) => (d.m ? Math.max(t0, T.idx(d.m + '-01') - 1) : t0),
      au = (d, k) => (d.z ? Math.min(k, T.idx(d.z + '-' + b.dim(d.z))) : k),
      entre = (f, d, k) => {
        const x = du(d),
          y = au(d, k);
        return y <= x ? 0 : f(y) - f(x);
      },
      partDe = (d, v, k) => (total > 0.5 ? (entre(vecu, d, k) * v) / total : 0),
      auProrata = (d, v, k) => v * entre(nMois, d, k),
      // une somme par jour : tant de jours, tant de fois ; à partir d'une date, un jour est un jour
      jours = (d, k, f) => auJour(d) * (f || du(d) <= t0 ? entre(f || nJours, d, k) : Math.max(0, au(d, k) - du(d))),
      // une somme par mois : au prorata des jours tant que la date est proche, sans dépasser un mois ; ensuite mois par mois, comme dans tes prévisions
      somme = (d, v, k) => {
        const z = T.date(k),
          mz = z.slice(0, 7);
        if (d.m && d.m === d.z) return d.m <= mz ? v : 0;
        if (auJour(d) != null) return jours(d, k);
        if (deSuite(d)) return auProrata(d, v, k);
        if (!d.m && k <= finCur) return auProrata(d, v, k);
        // la paye de ce mois-ci est encore à venir : il compte, pour les jours qui restent, puis chaque mois entier
        const ici = !d.m && m1 === M.cur ? auProrata(d, v, finCur) : 0;
        const de = d.m || nx,
          a = d.z && d.z < mz ? d.z : mz;
        if (a < de) return ici;
        const pleins = (+a.slice(0, 4) - +de.slice(0, 4)) * 12 + (+a.slice(5) - +de.slice(5)),
          dernier = a < mz ? 1 : +z.slice(8) / b.dim(mz);
        if (!d.m && !ici && !pleins && dernier < 1) return v * Math.min(1, Math.max(dernier, nMois(k)));
        return ici + v * (pleins + dernier);
      },
      chute = (d, f) => {
        // un prélèvement change le jour où il tombe, pas un peu chaque jour
        const L = C.dus(cadre({m: 'prochain', ents: d.ents}), du(d) + 1, n)
          .filter((y) => laDedans(d.ents, y.o.cat, y.o.nu || y.o.label))
          .sort((x, y) => x.i - y.i);
        return (k) => {
          let t = 0;
          for (const y of L) {
            if (y.i > au(d, k)) break;
            t += f(y);
          }
          return t;
        };
      },
      P = [];
    H.dits.forEach((d) => {
      const des = d.m || '';
      if (d.k === 'sans') {
        const seul = d.mens && Math.abs(d.part) !== 1,
          s = seul ? (d.cher > 0 ? -1 : 1) : d.part,
          D = d.f > 0 || (d.venir || []).length ? chute(d, (y) => (seul ? d.mens : y.o.montant)) : null;
        if (D) P.push((k) => s * D(k));
        if (!seul || !(d.f > 0)) P.push((k) => s * partDe(d, seul ? d.mens : reel ? d.r : d.n, k));
      } else if (d.k === 'poste' && d.fixe && d.f > 0.5) {
        const D = chute(d, (y) => y.o.montant / d.f);
        P.push((k) => D(k) * (d.part * d.f - men(d)));
      } else if (d.k === 'poste')
        P.push(
          auJour(d) == null
            ? (k) => partDe(d, poids(d, reel) - d.part * d.f, k) + auProrata(d, d.part * d.f - men(d), k)
            : (k) => partDe(d, poids(d, reel) - d.part * d.f, k) + auProrata(d, d.part * d.f, k) - jours(d, k)
        );
      else if (d.k === 'vie')
        P.push(
          auJour(d) == null
            ? (k) => entre(brut, d, k) - men(d) * entre(nMoisCher, d, k)
            : (k) => entre(brut, d, k) - jours(d, k, nJoursCher)
        );
      else if (d.k === 'plus' || d.k === 'depmoins') P.push((k) => somme(d, men(d), k));
      else if (d.k === 'moins' || d.k === 'depplus') P.push((k) => -somme(d, men(d), k));
      else if (d.k === 'tarif') {
        // un forfait qui change de prix : le jour où il tombe
        const L = d.ents
          ? C.dus(cadre({m: 'prochain', ents: d.ents}), t0 + 1, Math.min(T.N - 1, t0 + 100)).filter((y) =>
              laDedans(d.ents, y.o.cat, y.o.nu || y.o.label)
            )
          : [];
        P.push(
          L.length && L.every((y) => Math.abs(y.o.montant - d.de) < 1.01) ? chute(d, () => d.de - d.v) : (k) => somme(d, d.de - d.v, k)
        );
      } else if (d.k === 'recu') P.push((k) => (k > t0 && T.date(k).slice(0, 7) >= des ? d.v : 0));
      else if (d.k === 'perte' || d.k === 'achat') P.push((k) => (k > t0 && T.date(k).slice(0, 7) >= des ? -d.v : 0));
      else if (d.k === 'paye' || d.k === 'sanspaye') {
        // une autre paye jusqu'à l'embauche ; ou une paye, deux payes qui n'arrivent pas
        // « et si je gagnais 1 200 € ? » : dès le mois prochain, la paye de ce mois-ci est déjà faite
        let L = payes.filter((o) => (d.m || d.k !== 'paye' ? !d.m || T.date(o.i).slice(0, 7) >= d.m : T.date(o.i).slice(0, 7) > M.cur));
        L =
          d.k === 'paye'
            ? L.filter((o) => o.i < iH).map((o) => ({i: o.i, v: d.mini ? Math.max(0, men(d) - o.v) : men(d) - o.v}))
            : L.slice(0, d.nb || 1).map((o) => ({i: o.i, v: -o.v}));
        P.push((k) => {
          let t = 0;
          for (const o of L) {
            if (o.i > k) break;
            t += o.v;
          }
          return t;
        });
      }
    });
    // un loyer, un départ, une embauche : tes prévisions refaites avec, lues le même jour
    const R = H.dits.filter((d) => /^(?:loyer|depart|jamais|embauche|hausse)$/.test(d.k));
    if (R.length && n > finCur) {
      const S = regler({dits: R});
      delete S.vie;
      const T2 = window.TEMPS.construire(b.simuler(M, Object.assign({}, b.simDefaut(M), S))),
        W2 = reel ? T2.Bas : T2.A;
      P.push((k) => (k > finCur ? W2[k] - W[k] : 0));
    }
    // « si je tiens mes enveloppes », « si je continue comme ça » : l'autre courbe, pas la même
    const X = H.dits.some((d) => d.k === 'tenir') ? T.A : H.dits.some((d) => d.k === 'actuel') ? T.Bas : null;
    if (X) P.push((k) => X[k] - W[k]);
    return {g: (k) => (k <= t0 ? 0 : b.sum(P, (f) => f(k))), brut};
  }
  function bientot(H, reel) {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      i = Math.min(T.idx(H.le), T.N - 1),
      j = i - T.auj,
      fin = +H.le.slice(8) === b.dim(H.le.slice(0, 7)),
      w = reel ? T.Bas[i] : T.A[i],
      total = reel ? M.proj.reel : M.proj.budVar,
      D = decale(H, reel, i);
    return {
      w,
      v: b.r2(w + D.g(i)),
      j,
      // d'ici cette date, la courbe compte plus (ou moins) que ta moyenne de 90 jours : de combien
      ech: reel && total > 0.5 && j > 0 ? (D.brut(i) * 30.4375) / j / total : 1,
      quand:
        !M.vieux && H.le === M.payDate
          ? 'le jour de ta paye'
          : !M.vieux && H.le === b.addDays(M.payDate, -1)
            ? 'la veille de ta paye'
            : fin
              ? 'fin ' + b.fml(H.le.slice(0, 7))
              : 'le ' + b.fj(H.le) + (H.le.slice(0, 4) === M.today.slice(0, 4) ? '' : ' ' + H.le.slice(0, 4))
    };
  }
  C.REP.si = (c) => {
    const H = c.si,
      b = B(),
      M = NEO.M;
    if (H.brut)
      return {
        gros: 0,
        phrase: {
          pc: "Dis-moi la somme en euros par mois plutôt qu'un pourcentage : je calcule le reste.",
          brut: 'Dis-moi le montant <b>net</b> par mois, celui qui arrive sur ton compte : je ne devine pas le net à partir du brut.',
          combien: 'Dis-moi <b>combien</b>, en euros, et je calcule tout le reste.',
          flou: "Je vois la somme, mais pas ce qu'elle change. Dis-moi si tu la <b>gagnes</b>, si tu la <b>dépenses</b> ou si tu l'<b>économises</b>, et si c'est chaque mois."
        }[H.brut],
        notes:
          H.brut === 'combien' || H.brut === 'flou'
            ? [
                'Par exemple : « et si je gagne 100 € de plus par mois », « si je dépense 50 € de moins par mois » ou « si je reçois 500 € en juin ».'
              ]
            : [],
        ops: [],
        suites: [],
        n: 0,
        prevu: true,
        court: ''
      };
    // ta banque se tait et une paye a pu arriver depuis : à quelques semaines, un solde serait inventé
    if (M.aveugle && (H.le || (H.m && b.diffDays(M.today, H.m + '-' + b.dim(H.m)) <= 100))) return C.sansVue(c);
    if (H.zero) return sousZero(c);
    const J = H.dits.find((d) => d.k === 'jour');
    if (J) return jour(c, J.v);
    const S = regler(H),
      r = parRapport(H),
      x = FU.calcul({S}),
      y = FU.calcul({S: r === 'actuel' ? {vie: null} : {}}),
      V = x.V,
      W = y.V,
      ms = x.mois,
      n = V.length,
      k = H.m ? Math.max(0, Math.min(n - 1, ms.indexOf(H.m) < 0 ? (H.m < ms[0] ? 0 : n - 1) : ms.indexOf(H.m))) : n - 1,
      pr = H.le ? bientot(H, r === 'actuel') : null,
      vk = pr ? pr.v : V[k],
      wk = pr ? pr.w : W[k],
      d = vk - wk,
      quand = pr ? pr.quand : 'fin ' + (ms[k].slice(5) === '12' ? ms[k].slice(0, 4) : b.fml(ms[k]));
    const un = NEO.ville34 ? NEO.ville34.paliers()[0].v : 780,
      i1 = depuis(V, un),
      i2 = depuis(W, un),
      bas = V.reduce((q, v, i) => (v < V[q] ? i : q), 0),
      fm = (i) => (i < 0 ? 'pas avant 2035' : b.fml(ms[i])),
      face = (i, j) =>
        i < 0 && j < 0 ? "comme aujourd'hui" : j < 0 ? "au lieu d'après 2034" : i < 0 ? 'au lieu ' + b.deM(ms[j]) : ecartMois(i, j),
      sz = H.dits.find((q) => q.k === 'sans');
    const reel = S.vie === null,
      pz = sz ? poids(sz, reel) : 0;
    // un mot précis que tes paiements n'ont jamais porté
    const jamais =
      sz && sz.ents && sz.ents.length && sz.ents.every((y) => y.etroit) && !C.filtrer(cadre({m: 'depense', ents: sz.ents}), null).length;
    // rien aujourd'hui, mais ton plan le compte bientôt : l'assurance qui commence le mois prochain, le loyer à venir
    const bientotLa = sz && (sz.venir || []).length > 0,
      arrive = bientotLa ? sz.venir.map((y) => e(y.nom) + ', ' + P(y.v * sz.part) + ' par mois dès ' + b.fml(y.m)).join(' ; ') + '.' : '';
    if (sz && H.dits.length === 1 && Math.abs(pz) < (sz.cher ? 0.01 : 1) && !(bientotLa && Math.abs(d) >= 0.5))
      return {
        gros: 0,
        phrase: bientotLa
          ? "Rien ne changerait d'ici là : ça commence après."
          : jamais
            ? 'Rien ne changerait : aucun paiement ne porte ce nom depuis ' + b.fml(M.months[0]) + '.'
            : reel || sz.r < 1
              ? "Rien ne changerait : tu n'y mets presque plus rien en ce moment."
              : 'Rien ne changerait : tes enveloppes ne prévoient déjà rien pour ça.',
        notes: bientotLa
          ? ['Ce que tu arrêterais : ' + arrive]
          : jamais
            ? []
            : ['Sur ' + b.fml(sz.m2) + ', ' + b.fml(sz.m1) + ' et ce mois-ci : ' + P(sz.r + sz.f) + ' par mois.'],
        ops: [],
        suites: jamais
          ? [['Tout le poste ' + sz.ents[0].v[0], C.avec(c, {si: Object.assign({}, H, {dits: [part([C.entier(sz.ents[0])], sz.part)]})})]]
          : reel
            ? []
            : [['Face à ton rythme actuel', C.avec(c, {si: Object.assign({}, H, {ref: 'actuel'})})]],
        n: 0,
        prevu: true,
        court: 'rien'
      };
    const sous = (A) => A.slice(0, k + 1).filter((v) => v < 0).length,
      s1 = pr ? 0 : sous(V),
      s2 = pr ? 0 : sous(W);
    // partir de chez toi : la date que je compte déjà, et la vraie question derrière, « est-ce que je peux ? »
    const lg = H.dits.find((q) => q.k === 'depart'),
      d0 = b.simDefaut(M).depart;
    let phrase;
    if (H.cible) {
      const a = depuis(V, H.cible),
        z = depuis(W, H.cible);
      phrase =
        a < 0
          ? P0(H.cible) + ' : <b>pas avant 2035</b>, même comme ça.' + (z >= 0 ? " Sans rien changer, c'était " + fm(z) + '.' : '')
          : P0(H.cible) +
            ' pour de bon en <b>' +
            fm(a) +
            '</b>' +
            (z < 0
              ? ", au lieu d'après 2034."
              : a === z
                ? ', le même mois que sans rien changer.'
                : ', ' + ecartMois(a, z) + ' (' + fm(z) + ' sinon).');
    } else
      phrase =
        Math.abs(d) < 1
          ? '<b>Aucune différence</b> ' + quand + ' : ' + P0(vk) + ' dans les deux cas.'
          : '<b>' +
            P(d, {signe: 1, rond: 1}) +
            '</b> ' +
            maj(quand) +
            ', tu aurais ' +
            P0(vk) +
            ' au lieu de ' +
            P0(wk) +
            // la base de la comparaison, dans la phrase : deux « et si » n'ont pas toujours la même
            (H.dits.some((q) => BASE.test(q.k)) ? '' : r === 'actuel' ? ' à ton rythme actuel' : ' en tenant tes enveloppes') +
            '.';
    // ce que ça change à chaque fois, une fois en route : le même écart d'un mois sur l'autre
    let gros = Math.abs(d);
    const eff = H.par && n > 2 ? b.r2(V[n - 1] - W[n - 1] - (V[n - 2] - W[n - 2])) : 0;
    if (Math.abs(eff) >= 0.5 && !H.cible) {
      const par = (u) => P(b.r2(eff / PAR_MOIS[u]), Math.abs(eff / PAR_MOIS[u]) >= 100 ? {signe: 1, rond: 1} : {signe: 1}) + ' par ' + u;
      phrase =
        '<b>' +
        par(H.par) +
        '</b>, soit ' +
        par(H.par === 'an' ? 'mois' : 'an').replace(/\+/, '') +
        '. ' +
        phrase.replace(/^<b>.*?<\/b> (?=Fin )/, '');
      gros = Math.abs(b.r2(eff / PAR_MOIS[H.par]));
    }
    const ecart = (v) => (v > 0 && Math.abs(v - 1) > 0.04 ? v : 1),
      ech = pr ? ecart(pr.ech) : 1,
      // les premiers mois, la courbe suit ton allure jusqu'à la paye, plus rapide que ta moyenne : le chiffre dit est celui qui est compté
      echVie = pr ? ech : H.m && r === 'actuel' && k < 6 && !H.dits.some((q) => q.m) ? ecart(allureVers(ms[k])) : 1,
      // « 70 € par mois » sur 90 jours, mais 90 € d'ici cette date : le chiffre qui a servi, puis l'autre
      moment = (v, f) =>
        echVie === 1 || v - f < 0.5
          ? P(v) + ' par mois' + (f && v - f < 0.5 ? '.' : ", d'après tes 90 derniers jours.")
          : 'environ ' + P0(f + (v - f) * echVie) + ' par mois (' + P(v) + ' en moyenne sur tes 90 derniers jours).';
    const nn = [
      !sz
        ? ''
        : bientotLa && !sz.cher && Math.abs(pz) < 1
          ? (sz.part < 0.4 ? 'Le quart de ce que ton plan' : sz.part < 1 ? 'La moitié de ce que ton plan' : 'Ton plan') +
            ' compte pour ça : ' +
            arrive
          : sz.cher
            ? (reel || sz.fixe ? 'En ce moment, tu y mets ' : 'Tes enveloppes prévoient ') +
              P(poids(Object.assign({}, sz, {part: 1, mens: 0}), reel)) +
              ' par mois. ' +
              (sz.mens
                ? 'Avec ' +
                  eur(sz.mens) +
                  ' de ' +
                  (sz.cher > 0 ? 'plus' : 'moins') +
                  ', ce serait ' +
                  P(poids(Object.assign({}, sz, {part: 1, mens: 0}), reel) - pz)
                : sz.fois
                  ? eur(sz.fois) +
                    ' de ' +
                    (sz.cher > 0 ? 'plus' : 'moins') +
                    ' à chaque achat, ' +
                    b.plural(Math.max(1, Math.round(sz.nbm)), 'fois', 'fois') +
                    ' par mois'
                  : sz.cher === 100
                    ? 'Le double'
                    : Math.abs(sz.cher) + NB + '% de ' + (sz.cher > 0 ? 'plus' : 'moins')) +
              (sz.mens
                ? '.'
                : ", c'est <b>" + P(Math.abs(pz)) + ' de ' + (sz.cher > 0 ? 'plus' : 'moins') + ' chaque mois</b>, si tu achètes autant.')
            : (sz.part < 0.4 ? 'Le quart de ce que ' : sz.part < 1 ? 'La moitié de ce que ' : 'Ce que ') +
              (sz.fixe && !sz.abos
                ? 'ton plan compte pour ça : ' + P(pz) + ' par mois.'
                : reel || sz.fixe
                  ? 'tu y mets en ce moment : ' + (sz.abos ? P(pz) + ' par mois.' : moment(pz, sz.fixe ? 0 : sz.part * sz.f))
                  : 'tes enveloppes prévoient pour ça : ' + P(pz) + ' par mois.'),
      'Comparé à ' +
        (r === 'actuel'
          ? echVie === 1
            ? 'ton rythme actuel, ' + P0(M.proj.reel) + ' par mois pour vivre.'
            : 'ton rythme actuel, environ ' +
              P0(M.proj.reel * echVie) +
              " par mois pour vivre d'ici là. Tes 90 derniers jours en moyenne : " +
              P0(M.proj.reel) +
              '.'
          : 'tes enveloppes tenues, ' + P0(M.proj.budVar) + ' par mois pour vivre.'),
      s1 === s2
        ? s1 && lg
          ? b.plural(s1, 'fin de mois', 'fins de mois') + " sous zéro d'ici là, comme dans ce que je compte déjà."
          : ''
        : s1
          ? b.plural(s1, 'fin de mois', 'fins de mois') +
            " sous zéro d'ici là, " +
            (s2 ? 'au lieu de ' + s2 : 'contre aucune sans ça') +
            '.'
          : 'Plus aucune fin de mois sous zéro, au lieu de ' + s2 + '.'
    ];
    // « et si je gagne 1 300 € » à une date d'avant la première paye concernée : dire laquelle sera la première
    const py = H.dits.find((q) => q.k === 'paye' || q.k === 'embauche');
    if (py && !H.cible && Math.abs(d) < 1) {
      const m0 = py.m || b.nextM(M.cur),
        m1 = m0 < M.payMois ? M.payMois : m0;
      if (m1 > (pr ? String(H.le.b || H.le).slice(0, 7) : ms[k]))
        nn.unshift('Ta première paye à ce montant serait celle ' + b.deMois(m1) + ' : elle arrive après.');
    }
    const sp = H.dits.find((q) => q.k === 'sanspaye'),
      ta = H.dits.find((q) => q.k === 'tarif'),
      ps = H.dits.find((q) => q.k === 'poste'),
      dp = H.dits.find((q) => q.k === 'depart' && q.def),
      em = H.dits.find((q) => q.k === 'embauche'),
      deja = em && !em.m && Math.abs(men(em) - (b.n(b.simDefaut(M).embauche) || 2000)) < 1;
    if (ps) {
      const av = poids(ps, reel);
      nn.unshift(
        (ps.nb
          ? 'À ' +
            P(ps.med) +
            ' la fois, ' +
            (ps.peu ? "d'après " + (ps.peu === 1 ? 'ton seul paiement' : 'tes ' + ps.peu + ' paiements') : 'ton prix habituel') +
            ', ça fait <b>' +
            P(men(ps)) +
            ' par mois</b>. '
          : 'Ça fait <b>' + P(men(ps)) + ' par mois</b>. ') +
          (av < 0.5
            ? reel || ps.fixe
              ? "En ce moment, tu n'y mets rien"
              : 'Tes enveloppes ne prévoient rien pour ça'
            : reel || ps.fixe
              ? 'En ce moment, tu y mets ' + (reel ? moment(av, ps.part * ps.f) : P(av) + ' par mois.')
              : 'Tes enveloppes prévoient ' + P(av) + ' par mois.') +
          (av < 0.5 ? (reel ? ", d'après tes 90 derniers jours." : '.') : '')
      );
    }
    if (bientotLa && (sz.cher || Math.abs(pz) >= 1)) nn.splice(1, 0, 'Je retire aussi ce qui arrive : ' + arrive);
    const pc = sz || ps,
      et = pc && pc.ents ? pc.ents.filter((y) => y.etroit || y.recs) : [],
      fl = pc && pc.ents ? pc.ents.find((y) => y.flou) : null;
    if (et.some((y) => y.etroit)) nn.push('Je me fie au nom du magasin.');
    if (fl) nn.push('Ta banque ne dit pas ce qui était « ' + e(fl.flou) + ' » : je compte tout le poste « ' + e(fl.v[0]) + ' ».');
    if (sz && !sz.cher && sz.part > 0 && NEO.contrats && (sz.fixe || sz.f > 0))
      nn.push(
        ...NEO.contrats
          .engages(sz.ents)
          .map((y) => e(y.nom) + " : engagé jusqu'au " + e(y.le) + '. Partir avant coûte des frais, que ce calcul ne compte pas.')
      );
    if (sz && sz.def)
      nn.unshift(
        sz.cher ? "J'ai pris " + Math.abs(sz.cher) + NB + '% : touche-les pour changer.' : "J'ai pris la moitié : touche-la pour changer."
      );
    if (sz && sz.vend)
      nn.push(
        (H.dits.some((q) => q.k === 'recu') ? '' : "Dis-moi à combien tu la vends, je l'ajoute. ") +
          "Tes trajets d'après (bus, covoiturage, taxi) ne sont pas comptés."
      );
    if (dp) nn.unshift("J'ai pris " + b.fml(dp.m) + ' : touche la date pour la changer.');
    if (lg && d0 <= M.cur)
      nn.unshift(
        'Ton loyer est déjà compté depuis ' + b.fml(d0) + ' : ' + P0(S.loyer != null ? S.loyer : b.simDefaut(M).loyer) + ' par mois.'
      );
    else if (lg && lg.m === d0)
      nn.unshift(
        "C'est la date que je compte déjà : " + b.fml(d0) + ', avec ' + P0(S.loyer != null ? S.loyer : b.simDefaut(M).loyer) + ' de loyer.'
      );
    // un montant par mois entre dès le mois prochain, même s'il est sans paye ; « vivre avec X € » commence aujourd'hui
    const nus = H.m && !pr && k < 3 ? H.dits.filter((q) => !q.m && /^(sans|poste|vie|plus|moins|depplus|depmoins)$/.test(q.k)) : [];
    if (nus.length)
      nn.push(
        nus.every((q) => q.k === 'vie' || deSuite(q)) || M.traj.months[0] === M.cur
          ? "Compté dès aujourd'hui."
          : 'Compté à partir ' + b.deM(b.nextM(M.cur)) + '.'
      );
    if (deja) nn.unshift("C'est ce que je compte déjà, à partir " + b.deM(M.traj.hireM) + ', après ton contrat.');
    if (H.dits.some((q) => q.pret)) nn.unshift("Un prêt se rend : je ne compte ici que l'argent qui arrive.");
    if (sp)
      nn.unshift(
        (sp.dit ? '' : "J'ai pris " + b.plural(sp.nb, 'mois', 'mois') + ' : touche-les pour changer. ') +
          "Sans compter le chômage ni une prime : je n'invente pas ce que tu toucherais."
      );
    if (c.inconnus)
      nn.unshift('« ' + c.inconnus.map(b.esc).join(' », « ') + ' » : rien à enlever, je ne vois aucun paiement à ce nom sur ton compte.');
    if (ta)
      nn.unshift(
        (ta.m ? 'Prévu à ' + P(ta.de) + ' par mois dès ' + b.fml(ta.m) + ' : ' : 'Tu paies ' + P(ta.de) + " par mois aujourd'hui : ") +
          (ta.v <= ta.de ? P(ta.de - ta.v) + ' de moins' : P(ta.v - ta.de) + ' de plus') +
          ' chaque mois, ' +
          P((ta.v <= ta.de ? 1 : -1) * (ta.de - ta.v) * 12) +
          ' par an. Sans compter des frais pour partir.'
      );
    const D1 = H.dits.find((q) => q.v != null && !q.nb && !/^(sans|hausse)$/.test(q.k)),
      autre = (o) => C.avec(c, {si: Object.assign({}, H, 'm' in o ? {le: null, zero: null, zp: null} : {}, o)}),
      avecV = (v) => autre({dits: H.dits.map((q) => (q === D1 ? Object.assign({}, q, {v: b.r2(v)}) : q))}),
      Q = [];
    if (lg) {
      const k = C.comprendre('je peux déménager en ' + b.fml(lg.m) + ' ?', null, {});
      if (k && k.m === 'suppose') Q.push(['Est-ce que je peux ?', k]);
    }
    if (deja) Q.push(['Et dès maintenant ?', autre({dits: H.dits.map((q) => (q === em ? Object.assign({}, q, {m: b.nextM(M.cur)}) : q))})]);
    if (ps && ps.nb)
      [7, 3, 1]
        .filter((k) => Math.abs(rythmer(ps, k).nb - ps.nb) > 0.5)
        .slice(0, 2)
        .forEach((k) =>
          Q.push([
            k === 7 ? 'Tous les jours ?' : b.plural(k, 'fois', 'fois') + ' par semaine ?',
            autre({dits: H.dits.map((q) => (q === ps ? rythmer(q, k) : q))})
          ])
        );
    if (D1) {
      const sal = /^(embauche|paye)$/.test(D1.k);
      (D1.v
        ? [sal ? D1.v + 200 : D1.v * 2, sal ? D1.v - 200 : D1.v / 2]
        : D1.u === 'jour'
          ? [5, 10]
          : D1.u === 'semaine'
            ? [50, 100]
            : [200, 400]
      ).forEach((v) => Q.push(['Et ' + eur(v) + ' ?', avecV(v)]));
    }
    if (D1 && D1.k === 'plus')
      Q.push(['Et si je les dépense ?', autre({dits: H.dits.map((q) => (q === D1 ? Object.assign({}, q, {k: 'depplus'}) : q))})]);
    if (et.length && et.every((y) => y.v[0] === et[0].v[0]))
      Q.push([
        'Tout le poste ' + et[0].v[0],
        autre({dits: H.dits.map((q) => (q === pc ? Object.assign({}, q, part([C.entier(et[0])], q.part), {k: q.k}) : q))})
      ]);
    if (sz && sz.part === 1 && !sz.vend)
      Q.push(['La moitié ?', autre({dits: H.dits.map((q) => (q === sz ? Object.assign({}, q, {part: 0.5}) : q))})]);
    if (pr) Q.push(['Et fin 2034 ?', autre({cible: null, m: null})]);
    if (!H.cible) Q.push(["Quand j'aurai 10 000 € ?", autre({cible: 10000, m: null})]);
    else Q.push(['Et fin 2034 ?', autre({cible: null, m: null})]);
    if (!H.dits.some((q) => BASE.test(q.k)))
      Q.push(r === 'actuel' ? ['Face à tes enveloppes', autre({ref: 'tenir'})] : ['Face à ton rythme actuel', autre({ref: 'actuel'})]);
    return {
      gros,
      verdict: H.cible ? null : d > 0.99 ? 'oui' : d < -0.99 ? 'non' : null,
      phrase,
      notes: nn,
      cles: pr
        ? [
            ['Dans ' + b.plural(pr.j, 'jour'), P0(vk), 'avec ça'],
            ['Sinon', P0(wk), r === 'actuel' ? 'à ton rythme actuel' : 'en tenant tes enveloppes']
          ]
        : [
            ['Dans un an', P0(V[11]), Math.abs(V[11] - W[11]) < 0.5 ? 'comme sans rien changer' : 'au lieu de ' + P0(W[11])],
            ["Un mois d'avance", maj(fm(i1)), face(i1, i2)],
            ['Le plus bas', P0(V[bas]), mD(ms[bas]), V[bas] < 0 ? 'n-alerte' : '']
          ],
      graph: pr ? null : {t: 'deux', V, W, mois: ms, sel: H.cible && depuis(V, H.cible) >= 0 ? depuis(V, H.cible) : k, cible: H.cible || 0},
      act: ['Le garder dans tes futurs', 'futurs', ' data-s="' + e(JSON.stringify({S, nom: nomDe(H).slice(0, 48)})) + '"'],
      ops: [],
      suites: Q,
      n: M.ops.length,
      prevu: true
    };
  };
  /* « et si je fais ça, je passe sous zéro quand ? » : le premier jour sous zéro avec ça, à côté de celui que ta courbe donne sans rien changer */
  function sousZero(c) {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      Z = c.si,
      // « 20 € par jour » : ta façon de vivre, dès aujourd'hui
      H = Object.assign({}, Z, {
        zero: null,
        zp: null,
        m: null,
        le: null,
        cible: null,
        par: null,
        dits: Z.dits.map((d) => (d.k === 'jour' ? Object.assign({}, d, {k: 'vie', u: 'jour'}) : d))
      }),
      R0 = C.REP.si(Object.assign({}, c, {si: H}));
    if (M.solde < 0) return C.REP.souszero(Object.assign({}, c, {m: 'souszero', si: null, per: []}));
    const p = Z.zp,
      i0 = p ? Math.max(T.auj + 1, T.idx(p.a)) : T.auj + 1,
      i1 = Math.max(i0, p ? Math.min(T.N - 1, T.idx(p.b)) : T.N - 1),
      jour1 = !!p && i0 === i1, // un seul jour demandé : ton solde ce jour-là
      lire = (reel) => {
        const W = reel ? T.Bas : T.A,
          D = decale(H, reel, i1),
          x = {
            avec: -1,
            sans: -1,
            bas: i0,
            v0: Infinity,
            w: W[i0],
            S: regler(Object.assign({}, H, {ref: reel ? 'actuel' : 'tenir'})),
            reel
          };
        // le premier jour de la série sous zéro en cours : elle peut avoir commencé avant la période demandée
        let ra = -1,
          rs = -1;
        for (let i = T.auj + 1; i <= i1 && (x.avec < 0 || x.sans < 0); i++) {
          const v = b.r2(W[i] + D.g(i));
          ra = v < -0.005 ? (ra < 0 ? i : ra) : -1;
          rs = W[i] < -0.005 ? (rs < 0 ? i : rs) : -1;
          if (i < i0) continue;
          if (x.avec < 0) x.avec = ra;
          if (x.sans < 0) x.sans = rs;
          if (v < x.v0) {
            x.v0 = v;
            x.bas = i;
          }
        }
        const k = Math.max(i0, x.avec);
        x.v = x.avec < 0 ? x.v0 : b.r2(W[k] + D.g(k));
        return x;
      },
      a = lire(true),
      t = lire(false),
      an0 = M.today.slice(0, 4),
      an = (i) => T.date(i).slice(0, 4),
      dit = (i, sansAn) => b.fj(T.date(i)) + (an(i) === an0 || sansAn ? '' : ' ' + an(i)),
      bout = p
        ? p.paye
          ? "d'ici ta paye"
          : Z.zp.nom
            ? C.nomPer(Z.zp).replace(/^jusqu(?:'|&#39;)(à|au) /, (x, w) => "d'ici " + (w === 'au' ? 'le ' : ''))
            : "d'ici le " + dit(i1)
        : "d'ici fin " + an(T.N - 1),
      // la même façon de vivre sur les deux courbes : une seule réponse
      seule = H.dits.some((d) => BASE.test(d.k) || (d.k === 'vie' && !d.m && !d.z)),
      depuis = (i) => (i < i0 ? 'depuis le ' : 'le '),
      face = (x, seul) =>
        jour1
          ? 'tu aurais ' +
            (seul ? P(x.v) : '<b>' + P(x.v) + '</b>') +
            (Math.abs(x.v - x.w) < 0.5 ? ', comme sans rien changer' : ' au lieu de ' + P(x.w))
          : x.avec < 0
            ? (seul ? 'jamais ' : 'tu ne passes ' + (x.sans < 0 ? '<b>pas sous zéro</b> ' : '<b>plus sous zéro</b> ')) +
              bout +
              (x.sans < 0
                ? ', comme sans rien changer'
                : x.sans < i0
                  ? ', alors que sans rien changer tu y serais depuis le ' + dit(x.sans)
                  : ', au lieu du ' + dit(x.sans))
            : (x.avec < i0 ? 'tu y es déjà, depuis ' : seul ? '' : 'tu passes sous zéro ') +
              (x.sans < 0
                ? '<b>le ' + dit(x.avec) + '</b>, alors que sans ça tu ne passes pas sous zéro ' + bout
                : x.avec === x.sans
                  ? '<b>le ' + dit(x.avec) + '</b>, comme sans rien changer'
                  : '<b>le ' +
                    dit(x.avec, an(x.avec) === an(x.sans)) +
                    '</b> au lieu du ' +
                    dit(x.sans) +
                    ', ' +
                    b.plural(Math.abs(x.avec - x.sans), 'jour') +
                    (x.avec > x.sans ? ' plus tard' : ' plus tôt')),
      // « je passe sous zéro ? » et « je tiens ? » : le même calcul, la réponse inverse
      oui = Z.zero === 'oui' ? (a.avec >= 0 !== !!Z.tient ? '<b>Oui</b>. ' : '<b>Non</b>. ') : '',
      tenir = H.dits.find((d) => BASE.test(d.k));
    let phrase;
    if (seule) {
      const y = [a, t].map((x) => (jour1 ? P(x.w) : x.sans < 0 ? 'pas ' + bout : depuis(x.sans) + dit(x.sans)));
      phrase =
        oui +
        (!tenir ? 'Comme ça, ' : tenir.k === 'tenir' ? 'En tenant tes enveloppes, ' : 'À ton rythme actuel, ') +
        (jour1
          ? 'tu aurais <b>' + P(a.v) + '</b>.'
          : a.avec < 0
            ? 'tu ne passes <b>jamais sous zéro</b> ' + bout + '.'
            : (a.avec < i0 ? 'tu es déjà sous zéro, depuis ' : 'tu passes sous zéro ') + '<b>le ' + dit(a.avec) + '</b>.') +
        (tenir
          ? tenir.k === 'tenir'
            ? ' À ton rythme actuel : ' + y[0] + '.'
            : ' En tenant tes enveloppes : ' + y[1] + '.'
          : y[0] === y[1]
            ? ' Sans rien changer : ' + y[0] + '.'
            : ' Sans rien changer : ' + y[0] + ' à ton rythme actuel, ' + y[1] + ' en tenant tes enveloppes.');
    } else phrase = oui + 'À ton rythme actuel, ' + face(a) + '. En tenant tes enveloppes, ' + face(t, 1) + '.';
    const FU = NEO.futurs,
      // les fins de mois sous zéro d'ici 2034, avec et sans, sur la même courbe
      fins = [a, t].map((x) => {
        const f = FU.calcul({S: x.S}).sous,
          s = FU.calcul({S: x.reel ? {vie: null} : {}}).sous;
        return {f, s};
      }),
      dc = (i) => (i < 0 ? 'Jamais' : maj('le ' + dit(i))),
      sous = (x) => (x.avec === x.sans ? 'comme sans rien changer' : x.sans < 0 ? 'jamais sans ça' : 'au lieu du ' + dit(x.sans)),
      m0 = a.avec >= 0 ? T.date(a.avec).slice(0, 7) : null,
      G =
        R0.graph && R0.graph.mois
          ? Object.assign({}, R0.graph, {cible: 0, sel: m0 ? Math.max(0, R0.graph.mois.indexOf(m0)) : R0.graph.mois.length - 1})
          : null;
    return Object.assign({}, R0, {
      gros: a.v,
      court: a.avec < 0 ? 'Jamais' : dc(a.avec),
      verdict: seule
        ? a.avec < 0
          ? 'oui'
          : null
        : a.avec === a.sans
          ? null
          : a.avec < 0 || (a.sans >= 0 && a.avec > a.sans)
            ? 'oui'
            : 'non',
      phrase,
      notes: R0.notes
        .filter((x) => !/^Comparé à |sous zéro|^Compté (?:dès|à partir)/.test(x))
        .concat(
          a.avec < 0 && !jour1
            ? ['Au plus bas' + (seule ? '' : ', à ton rythme actuel') + ' : ' + P(a.v0) + ', le ' + dit(a.bas) + '.']
            : [],
          p
            ? []
            : [
                seule
                  ? (fins[0].f ? b.plural(fins[0].f, 'fin de mois', 'fins de mois') : 'Aucune fin de mois') + " sous zéro d'ici 2034."
                  : "Fins de mois sous zéro d'ici 2034 : " +
                    (fins[0].f || 'aucune') +
                    (fins[0].f === fins[0].s
                      ? ', comme sans rien changer, à ton rythme actuel ; '
                      : ' au lieu de ' + fins[0].s + ' à ton rythme actuel ; ') +
                    (fins[1].f || 'aucune') +
                    (fins[1].f === fins[1].s
                      ? ', comme sans rien changer, en tenant tes enveloppes.'
                      : ' au lieu de ' + fins[1].s + ' en tenant tes enveloppes.')
              ]
        )
        .filter(Boolean),
      cles: seule
        ? [
            ['Comme ça', dc(a.avec), 'premier jour sous zéro'],
            ['À ton rythme', dc(a.sans), 'sans rien changer'],
            ['Enveloppes tenues', dc(t.sans), 'sans rien changer']
          ]
        : [
            ['À ton rythme', dc(a.avec), sous(a)],
            ['Enveloppes tenues', dc(t.avec), sous(t)]
          ],
      graph: G,
      jour: a.avec >= 0 && T.date(a.avec) < M.payDate ? T.date(a.avec) : null,
      suites: [['Et fin 2034 ?', C.avec(c, {si: Object.assign({}, H)})]].concat(
        (R0.suites || [])
          .filter((x) => x[1] && x[1].m === 'si' && !x[1].si.cible && !/^(?:Et fin 2034|Face à)/.test(x[0]))
          .map((x) => [x[0], C.avec(c, {si: Object.assign({}, x[1].si, {zero: Z.zero, zp: Z.zp})})])
      )
    });
  }
  function jour(c, v) {
    const b = B(),
      F = NEO.M.fdm,
      r = b.r2(F.reste - v * F.jours),
      S = b.suites(NEO.M),
      avecV = (x) => C.avec(c, {si: {dits: [{k: 'jour', v: b.r2(x)}]}});
    return {
      gros: r,
      verdict: r >= 0 ? 'oui' : 'non',
      phrase: '<b>' + (r >= 0 ? 'Reste ' + P(r) : 'Manque ' + P(-r)) + '</b> à ' + NEO.M.payNom + ', si tu dépenses ' + P(v) + ' par jour.',
      notes: [
        'Tout ce qui doit encore tomber est déjà retiré. Pour arriver pile à zéro : ' + P(F.parJour) + ' par jour.',
        S ? 'Ton rythme habituel : ' + P(F.scen[1].parJour) + ' par jour.' : ''
      ],
      cles: [
        ['Sur ' + b.plural(F.jours, 'jour'), P(v * F.jours), 'dépensés'],
        ['Il reste', P(F.reste), 'avant de dépenser']
      ],
      ops: [],
      due: F.list,
      suites: [
        ['Et ' + eur(v / 2) + ' ?', avecV(v / 2)],
        ['Et ' + eur(v * 2) + ' ?', avecV(v * 2)]
      ],
      n: NEO.M.ops.length,
      prevu: true
    };
  }

  /* ---------- 6. changer un morceau du bout du doigt ---------- */
  // « trois fois par semaine » : le même prix, un autre rythme
  const rythmer = (d, k) => {
    const jour = k === 7;
    return Object.assign({}, d, {nb: jour ? FOIS.jour : k * FOIS.semaine, v: B().r2(d.med * (jour ? 1 : k)), u: jour ? 'jour' : 'semaine'});
  };
  function choix(c, x) {
    // [texte, cadre, choisi, classe]
    const H = c.si,
      b = B(),
      L = [],
      met = (o) => C.avec(c, {si: Object.assign({}, H, 'm' in o ? {le: null, zero: null, zp: null} : {}, o)});
    if (x.r === 'm') {
      const r = parRapport(H);
      return (
        H.dits.some((q) => BASE.test(q.k))
          ? []
          : [
              ['Face à tes enveloppes', met({ref: 'tenir'}), r === 'tenir'],
              ['Face à ton rythme actuel', met({ref: 'actuel'}), r === 'actuel']
            ]
      ).concat(
        [
          ['Fin 2034', null],
          ['Dans un an', NEO.M.traj.months[11]],
          ['Fin 2030', '2030-12']
        ]
          .map((q) => [q[0], met({m: q[1], cible: null}), !H.zero && !H.cible && !H.le && (H.m || null) === q[1]])
          .concat([['Le jour où je passe sous zéro', met({m: null, cible: null, zero: 'quand'}), !!H.zero]])
      );
    }
    const d = H.dits[x.k],
      mets = (o) => met({dits: H.dits.map((q) => (q === d ? Object.assign({}, q, o) : q))});
    if (H.dits.length > 1) L.push(['Retirer', met({dits: H.dits.filter((q) => q !== d)}), false, 'non']);
    if (!d) return L;
    if (d.nb)
      [1, 2, 3, 5, 7].forEach((k) =>
        L.push([
          k === 7 ? 'tous les jours' : b.plural(k, 'fois', 'fois') + ' par semaine',
          mets(rythmer(d, k)),
          Math.abs(d.nb - rythmer(d, k).nb) < 0.5
        ])
      );
    if (d.v != null && !d.nb && d.k !== 'sans' && d.k !== 'hausse') {
      const p = /^(embauche|paye)$/.test(d.k)
        ? [-200, -100, 100, 200]
        : d.v >= 1000
          ? [-500, -100, 100, 500]
          : d.k === 'jour'
            ? [-5, -1, 1, 5]
            : [-50, -10, 10, 50];
      p.forEach((v) => {
        if (d.v + v > 0) L.push([(v > 0 ? '+' : '−') + Math.abs(v) + NB + '€', mets({v: b.r2(d.v + v)})]);
      });
      if (!/^(embauche|paye)$/.test(d.k)) L.push(['moitié', mets({v: b.r2(d.v / 2)})], ['double', mets({v: b.r2(d.v * 2)})]);
    }
    if (d.k === 'sanspaye') [1, 2, 3, 6, 12].forEach((v) => L.push([b.plural(v, 'mois', 'mois'), mets({nb: v, dit: true}), d.nb === v]));
    if (d.k === 'hausse') [0, 10, 20, 30, 50].forEach((v) => L.push(['+' + v + NB + '%', mets({v}), d.v === v]));
    if (d.k === 'sans' && d.cher)
      [5, 10, 20, 50, 100].forEach((v) =>
        L.push([
          (d.cher > 0 ? '+' : '−') + v + NB + '%',
          mets({cher: d.cher > 0 ? v : -v, part: (d.cher > 0 ? -v : v) / 100, def: 0, fois: 0, mens: 0}),
          Math.abs(d.cher) === v && !d.mens
        ])
      );
    else if (d.k === 'sans')
      L.push(
        ['Tout arrêter', mets({part: 1}), d.part === 1],
        ['Moitié moins', mets({part: 0.5, def: 0}), d.part < 1 && d.part > 0.4],
        ['Un quart de moins', mets({part: 0.25, def: 0}), d.part < 0.4]
      );
    if (d.m)
      [-12, -3, 3, 12].forEach((v) => {
        let m = d.m;
        for (let i = 0; i < Math.abs(v); i++) m = v > 0 ? b.nextM(m) : b.prevM(m);
        let z = d.z;
        for (let i = 0; z && i < Math.abs(v); i++) z = v > 0 ? b.nextM(z) : b.prevM(z);
        if (m > NEO.M.cur && m <= '2034-12')
          L.push([
            Math.abs(v) === 12 ? (v > 0 ? 'un an plus tard' : 'un an plus tôt') : v > 0 ? '3 mois plus tard' : '3 mois plus tôt',
            mets(z ? {m, z} : {m})
          ]);
      });
    return L;
  }
  NEO.etsi = {
    lire,
    alEndroit,
    cadence,
    rythmeDe,
    sansQuoi,
    sansPaye,
    aUneDate,
    nomDit,
    redit,
    revient,
    duo,
    choix,
    morceaux,
    regler,
    decale,
    zeroSi,
    nom: (c) => (c.si.brut ? 'Et si' : 'Et si : ' + c.si.dits.map((d) => DIT[d.k](d)).join(', ')),
    compris: (c) => [{r: 'm', nom: 'Et si'}].concat(c.si.dits.map((d, k) => ({r: 'h', k, nom: maj(DIT[d.k](d))})))
  };
})();
