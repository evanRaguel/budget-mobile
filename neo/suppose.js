'use strict';
/* « Et si je ne paie pas ? », « si ma paye est en retard », « je suis malade », « ma voiture est en panne », « changer de banque » : les coups durs.
   D'abord ce que ça change sur ton compte, au centime, avec le même calcul que le reste de la page ; puis la règle officielle, avec son lien et sa date.
   « Et si… » sur des années reste dans etsi.js : ici, on parle des semaines qui viennent. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET;
  if (!NEO || !C || !NEO.etat) return;
  const E = NEO.etat,
    O = E.outils,
    M = () => NEO.M,
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    PX = O.PX,
    e = (s) => B().esc(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    cadre = (o) => O.cadre(Object.assign({m: 'suppose'}, o)),
    vers = O.vers,
    sup = (c, t, o) => vers(c, 'suppose', {sup: Object.assign({t}, o || {})});

  /* ---------- 1. les règles : une page officielle, sa date, et le jour où je l'ai relue ---------- */
  const PAGES = {
      voyage: [
        'https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/voyages-et-sejours-forfait-les-points-verifier',
        'Répression des fraudes (DGCCRF), page du 16 mars 2026'
      ],
      assurance: ['https://www.service-public.gouv.fr/particuliers/vosdroits/F2599', 'service-public.gouv.fr, fiche du 9 janvier 2026'],
      telephone: [
        'https://www.mediation-telecom.org/publications/fiches-pratiques/connaitre-les-consequences-en-cas-de-retard-ou-de-non-paiement-de-sa-facture',
        'médiation des communications électroniques'
      ],
      rejet: [
        'https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/frais-bancaires-transparence-tarifaire-et-limites-imposees',
        "ministère de l'Économie, page du 4 novembre 2026"
      ],
      salaire: ['https://www.service-public.gouv.fr/particuliers/vosdroits/F2308', 'service-public.gouv.fr, fiche du 21 juin 2023'],
      maladie: ['https://www.service-public.gouv.fr/particuliers/vosdroits/F3053', 'service-public.gouv.fr, fiche du 1er décembre 2026'],
      travail: ['https://www.service-public.gouv.fr/particuliers/vosdroits/F175', 'service-public.gouv.fr, fiche du 1er novembre 2026'],
      constat: ['https://www.service-public.gouv.fr/particuliers/vosdroits/F2149', 'service-public.gouv.fr, fiche du 8 juillet 2022'],
      banque: ['https://www.service-public.gouv.fr/particuliers/vosdroits/F33881', 'service-public.gouv.fr, fiche du 21 septembre 2026'],
      amende: ['https://www.service-public.gouv.fr/particuliers/vosdroits/F18509', 'service-public.gouv.fr, fiche du 20 novembre 2026']
    },
    officiel = (k) => ({
      act: ['Lire la règle officielle', 'g-source', ' data-u="' + PAGES[k][0] + '"'],
      source: 'Règle : ' + PAGES[k][1] + ', relue le 23 décembre 2026.'
    }),
    REJET = "Un prélèvement refusé coûte jusqu'à 20 € de frais, et la somme reste due.",
    pas = (t, d) => '<li><b>' + t + '</b> ' + d + '</li>',
    etapes = (L) => '<ol class="et-pas">' + L.map((x) => pas(x[0], x[1])).join('') + '</ol>';

  /* ---------- 2. reconnaître ---------- */
  const DATE_DITE =
    / (?:et |alors |du coup )?(?:(?:j aurais|j aurai|aurais je|aurai je|on aurait|on aura|il me resterait|il me restera|il me reste|je serais a|je serai a) combien ((?:[a-z0-9@]+ ){1,6})$|combien (?:j aurais|j aurai|aurais je|aurai je|il me resterait|il me restera|il me reste) ((?:(?!(?:si|quand) )[a-z0-9@]+ ){1,6}?)(?=si |$))/;
  const QUEUE =
      / (?:(?:et |alors |du coup )?(?:(?:qu est ce qui|qu est ce qu il|il|ca|que|quoi|on)(?: (?:se passe\w*|va se passer|arrive\w*|va arriver|fait|ferait|fera|change\w*|donne\w*|risque))(?: t il| t elle)?(?: quoi)?|(?:je |on )?risque(?: je)? quoi|(?:qu est ce que|quoi) (?:je|on) (?:risque|fais|dois faire|fait)|(?:je|on) (?:fais|fait|dois faire) quoi|que faire|quoi faire|c est grave|c est possible|c est quoi le risque|quoi|alors|du coup|ensuite|apres quoi|(?:combien )?(?:il |ca )?(?:me |m )?rester?(?:a|ait)?(?: t il| il)?(?: (?:combien|quoi|quelque chose|rien|assez|de quoi vivre|de l argent))?|(?:combien )?j aurai\w*(?: (?:combien|quoi|assez))?|combien (?:il |ca )?(?:me |m )?rester?(?:a|ait)?|ca passe|je (?:tiens|vais tenir|tiendrai\w*|m en sors)|je finis (?:le mois )?(?:a|avec) combien))+ $/,
    SI =
      / (?:meme si|si jamais|si|imagine que|imaginons que|admettons que|suppose que|supposons que|mettons que|quand) (?=(?:je|j|on|ma|mon|mes|la|le|l|les|il|elle|y|c|un|une) )/,
    MAINTENANT =
      '(?:maintenant|tout de suite|aujourd hui|ce soir|la maintenant|en avance|par avance|plus tot|avant l heure|avant la date|d un (?:seul )?coup|en une (?:seule )?fois|des maintenant|des aujourd hui|demain)',
    PERSONNES = '(?:mon|ma|mes|le|la|les|l) ?(?:patron\\w*|chef\\w*|boss|employeur|boite|entreprise|societe|rh|compta\\w*)',
    PAYER =
      '(?:paie|paye|payais|payer|paierai|depense|regle|reglais|regler|rembourse|remboursais|rembourser|rends|rend|rendais|rendre|verse|versais|verser|solde|solder)',
    JE = '(?:(?:je|j|on) )?',
    LE = '(?:(?:le|la|les|l|lui|leur|y|en) )?';
  const NON1 = new RegExp(
      '^' +
        JE +
        '(?:ne |n )?' +
        LE +
        '(' +
        PAYER +
        '|honore|fais|faisais|fait|vais|allais|va|pars|partais|part) (?:pas|plus|jamais|rien)(?: (.+))?$'
    ),
    NON2 = new RegExp(
      '^' +
        JE +
        '(?:ne |n )?(?:peux|peut|pouvais|arrive|arrivais|veux|veut|voulais|reussis|pourrai|pourrais) (?:pas|plus|jamais)(?: (?:a|de|d))? ' +
        LE +
        '(' +
        PAYER +
        '|faire|honorer)(?: (.+))?$'
    ),
    ANNULE = new RegExp(
      '^' +
        JE +
        LE +
        '(?:annule|annulais|annulerais|zappe|saute|laisse tomber|laissais tomber|renonce|renoncais|abandonne|abandonnais)(?: (?:a|au|aux))? (.+)$'
    ),
    ANNULE2 = /^(.+?) (?:est|etait|soit|sera|serait) annulee?s?$/,
    DECALE = new RegExp(
      '^' + JE + LE + '(?:repousse|repoussais|decale|decalais|reporte|reportais|retarde|retardais|recule|reculais|differe|differais) (.+)$'
    ),
    TARD = new RegExp(
      '^' +
        JE +
        LE +
        PAYER +
        '(?: (.+?))? (?:en retard|plus tard|trop tard|apres (?:ma |la )?(?:paye|paie)|le mois (?:prochain|d apres|suivant)|avec du retard)$'
    ),
    AVANCE = new RegExp(
      '^' +
        JE +
        '(?:(?:peux|peut|pourrais|veux|voudrais|dois|devrais|vaut mieux|faut il|ai interet a|aurais interet a) )?' +
        LE +
        '(' +
        PAYER +
        ')(?: (.+?))? ' +
        MAINTENANT +
        '$'
    ),
    TOUT_RENDRE = new RegExp(
      '^' +
        JE +
        '(?:rembourse|remboursais|rends|rend|rendais|regle|reglais|solde) (?:tout|toutes? mes dettes|mes dettes|tout ce que je dois)$'
    );
  // « mon patron me paye pas », « j'ai pas été payé », « j'ai toujours pas ma paye »
  const IMPAYE_MOI = new RegExp(
    '^(?:' +
      PERSONNES +
      ' (?:ne |n )?(?:m a |me |m )?(?:a |veut |va )?(?:toujours |encore )?(?:pas |plus )?(?:me )?(?:pa[iy]\\w*|verse\\w*|doit \\w+)(?: (?:pas|plus|jamais|toujours pas|encore|rien|ma paye|mon salaire|de l argent))*|(?:je |j |on )?(?:ne |n )?(?:m |me )?(?:a |ai |suis |est )(?:toujours |encore )?(?:pas|jamais) (?:encore |toujours )?(?:ete )?paye|(?:je |j )?(?:n )?ai (?:toujours |encore )?pas (?:encore |toujours )?(?:recu |eu |touche )?(?:ma paye|ma paie|mon salaire|la paye|le salaire))$'
  );
  const PAYE = /\b(?:(?:ma|mon|la|le) (?:paye|paie|salaire|virement de salaire)|(?:etre|suis|serais?|etais) paye|me paye\w*)\b/,
    RETARD =
      /\b(?:en retard|du retard|de retard|plus tard|(?:arriv|tomb|vien)\w* que (?:le|dans|la semaine)|pas a l heure|pas a temps|pas a la bonne date|(?:arrive|arrivait|arrivera|tombe|tombait|tombera|vient|venait|est|etait|soit) (?:toujours |encore )?(?:pas|jamais)|est (?:repoussee?|decalee?|retardee?)|tarde\w*)\b/;
  const MALADE =
      /\b(?:(?:suis|serais|etais|tombe|tombais|tomber|etre) (?:\w+ )?malade|(?:en|un|mon|d|l|les?|des) arrets?(?: de travail| maladie)?|arrets? (?:maladie|de travail)|(?:conge|jours?) maladie|(?:j ai|si j ai|avoir) (?:le covid|la grippe|une gastro|une operation)|hospitalis\w*)\b/,
    TRAVAIL = /\baccident (?:du|de|au) (?:travail|trajet|boulot|taf)\b/,
    ACCIDENT = /\b(?:accident\w*|accroch\w*|cartonn\w*|plante\w* (?:ma|la) voiture|me rentre dedans|suis rentre dans|constat)\b/,
    AUTO =
      '(?:voiture|caisse|bagnole|auto|vehicule|tuture|moteur|boite de vitesse|embrayage|batterie|frein|freins|pneu|pneus|courroie|turbo|alternateur)',
    PANNE = new RegExp(
      '\\b(?:' +
        AUTO +
        '(?: \\w+){0,2}? (?:en panne|tombe en panne|tombait en panne|lache\\w*|casse\\w*|creve\\w*|mort\\w*|meurt|hs|foutue?|foutus|demarre (?:pas|plus)|roule plus|marche (?:pas|plus))|(?:tombe|suis|tomber|etre) en panne|(?:une |grosse |la )?panne(?: de)?(?: ma| la)? ' +
        AUTO +
        '|(?:reparer|reparation\\w*|reparations? de|faire reparer|garage pour|devis pour) (?:de )?(?:ma |la |une |mon |le )?' +
        AUTO +
        ')\\b'
    ),
    TELEPHONE = /\b(?:telephone|tel|portable|smartphone|iphone|ecran)\b/,
    CASSE =
      /\b(?:casse\w*|pete\w*|brise\w*|fissure\w*|explose\w*|tombe (?:dans l eau|par terre)|hs|mort|foutu|marche (?:pas|plus)|s allume (?:pas|plus)|vole|volee|pique|perdu|perds|perte)\b/,
    AMENDE = /\b(?:amendes?|pv|contraventions?|proces verbal|flashee?|flasher|radar)\b/,
    BANQUE =
      /\b(?:chang\w* (?:de |ma |la )(?:banque|compte)|quitt\w* (?:ma |la )banque|(?:une )?autre banque|nouvelle banque|(?:partir|pars) (?:de |d )(?:ma |la )banque|mobilite bancaire|ouvrir un compte ailleurs|aller dans une autre banque)\b/,
    ROUGE =
      /\b(?:a decouvert|en decouvert|un decouvert|dans le rouge|sous zero|en negatif|dans le negatif|dans le moins|(?:ai|avais|a) plus (?:rien|d argent|de sous|une thune|de thunes?|un rond|un euro)|suis a (?:sec|zero))\b/,
    DEPASSE =
      /^(?:(?:je|j|on) )?(?:depasse|depassais|craque|craquais|explose|respecte pas|tiens pas aujourd hui)(?: (?:mon |le |ma |mes )?(?:budget|limite|journee|budget du jour|enveloppes?))?(?: (?:de|d) (\d+(?:\.\d+)?)(?: euros)?)?(?: (?:aujourd hui|ce soir))?$/,
    RIEN_DIT =
      / (?:sans (?:plus )?(?:rien )?(?:depenser|acheter|payer)(?: rien)?|(?:je|j|on) (?:ne |n )?(?:depense|achete)s? (?:plus )?rien)(?= )/,
    RIEN =
      /^(?:(?:je|j|on) )?(?:ne )?(?:depense|achete|paye|paie|depensais|achetais) (?:plus )?(?:rien|zero|0 euros?)(?: (?:d autres?(?: chose)?|de plus|en plus|du tout))?(?: (.+))?$/;

  const ACHETE = new RegExp(
      '^' +
        JE +
        '(?:m |me )?(?:depense|depensais|claque|claquais|achete|achetais|mets|mettais|retire|retirais|sors|prends|offre|offrais|paie|paye|payais|fais|faisais|craque|lache|donne|donnais|prete|pretais|rembourse|rends|verse|vire|envoie)(?: (?!pas |plus |rien )[a-z][a-z0-9]*){0,4}? (\\d+(?:\\.\\d+)?) euros(?!.* (?:par|chaque|tous les|toutes les) )(?: .*)?$'
    ),
    ENVIE =
      /^(?:je|j|on) (?:(?:pars|partais|part|vais) en (vacances|voyage|week end|weekend)|(?:m |me )?(?:achete|achetais|offre|offrais|prends|prenais|paye|paie) (?:une? |des |le |la |les |de la |du )?(.+))$/;

  // dit sans « si » : « je peux pas payer le voyage », « j'ai pas les moyens de payer l'assurance »
  const PEUX_PAS = new RegExp(
      '^' +
        JE +
        '(?:ne |n )?(?:(?:peux|peut|pourrai|arrive|arriverai|reussis) (?:pas|plus|jamais)(?: (?:a|de|d))?|ai (?:pas|plus)(?: assez)? (?:les moyens|de quoi|d argent|l argent|assez|assez d argent|la somme|le budget)(?: (?:de|d|pour))?) ' +
        LE +
        '(' +
        PAYER +
        '|honorer) (.+)$'
    ),
    PAIE = new RegExp('^' + JE + LE + PAYER + ' (.+)$'),
    // un appareil qui lâche se remplace : c'est une envie, forcée
    MATERIEL =
      /^(?:mon|ma|la|le|l|mes|les|j ai mon|j ai ma) ((?:pc|ordi\w*|mac\w*|frigo|refrigerateur|congelateur|machine a laver|lave linge|gaziniere|four|clim\w*|tele|television|console|ps\d|playstation|xbox\w*|switch|tablette|ipad\w*|montre|casque|ecouteurs|airpods\w*|matelas|canape|velo|scooter|moto)) (?:\w+ ){0,2}?(?:en panne|casse\w*|pete\w*|mort\w*|meurt|hs|foutue?|lache\w*|marche (?:pas|plus)|s allume (?:pas|plus))$/;

  const DEJA =
      /^(?:(?:est ce que|c est bon|je sais (?:plus|pas) si|tu sais si) )?(?:j ai|ai je|on a|j avais) (?:bien |deja |fini de |toujours |encore )*(?:paye|payer|regle|regler|rembourse|rembourser|rendu|rendre|verse|solde)(?: (?:l argent (?:a|de)|chez|a|au|aux))? (.+?)(?: (?:deja|ou pas|ou non|ou quoi|encore))?$/,
    MARQUE =
      /\b(netflix|spotify|disney(?: plus)?|amazon prime|prime video|canal(?: plus)?|deezer|youtube premium|crunchyroll|icloud|chat ?gpt|gemini|playstation plus|ps plus|game ?pass|nordvpn|uber one|deliveroo plus|basic ?fit|fitness park)\b/,
    ABO =
      /\b(?:pren\w+|abonn\w*|reabonn\w*|inscri\w*|souscri\w*|repren\w+)\b.*?\b(netflix|spotify|disney(?: plus)?|amazon prime|prime video|canal(?: plus)?|deezer|youtube premium|crunchyroll|icloud|chat ?gpt|gemini|playstation plus|ps plus|game ?pass|nordvpn|vpn|uber one|deliveroo plus|basic ?fit|fitness park|salle(?: de sport)?|gym|fitness|mutuelle|dazn|bein(?: sports?)?|rmc sport|fibre|box|abonnement\w*)\b/;

  // ce qui entoure le nom d'une somme
  const MOIS = 'janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre',
    DATEE = new RegExp(
      ' (?:ce mois(?: ci)?|cette (?:fois|annee|semaine)(?: ci)?|(?:pour |en |au mois de )?(?:' +
        MOIS +
        ')(?: prochain)?|(?:le |du )?mois prochain|la semaine prochaine|plus tard) $'
    );
  const NOYAU = (x) =>
    (' ' + (x || '') + ' ')
      .replace(DATEE, ' ')
      .replace(/ (?:a ma mere|ma mere|a la mere|la mere|ma maman) /g, ' maman ')
      .replace(
        / (?:l argent|argent|le remboursement|remboursement|remboursements|versements?|echeances?|mensualites?|sommes?|dettes?|sous|thunes?|fric|prochaine?s?|abonnements?|forfait|contrats?|solde|voyage de|sortie|(?:ce )?que je (?:lui |leur )?dois|a temps|a l heure|cette|ce|mois ci) (?=\w)/g,
        ' '
      )
      .replace(
        / (?:argent|remboursement|remboursements|versements?|echeances?|mensualites?|sommes?|dettes?|a temps|a l heure|sous|thunes?|fric|(?:ce )?que je (?:lui |leur )?dois) $/,
        ' '
      )
      .replace(/ +/g, ' ')
      .trim();
  const VAGUE = {
    test: (t) =>
      /^(?:(?:mes|les|le|la|l|ma|mon|tout|toutes?|tous|une?|des|de|d|a|au) )*(?:(?:factures?|prelevements?|charges?|dettes?|ca|credits?|impots?|echeances?) )?$/.test(
        t ? t + ' ' : ''
      )
  };
  // une somme déjà prévue, ou qu'on vient de payer : on garde ses mots, jamais son numéro, pour que la question tienne demain
  function somme(x) {
    const t = NOYAU(x);
    if (/\d|\beuros?\b/.test(t)) return null; // un montant n'est pas un nom
    if (VAGUE.test(t)) return /dette/.test(x || '') ? {tous: 'dettes'} : {tous: 'tout'};
    const D = E.aPayer(t);
    return D && (D.L || D.paye || D.fini) ? {W: t} : null;
  }
  // « ma paye a 3 jours de retard », « ma paye n'arrive que le 10 février » : le nombre de jours après la date où je l'attends
  function tard(h) {
    const m = M(),
      p = C.periodes(' ' + h + ' ', m, true).P.find((x) => x.a === x.b && x.a > (m.payJour || m.payDate));
    return p ? B().diffDays(m.payJour || m.payDate, p.a) : jours(h);
  }
  function jours(t) {
    const m = t.match(/(\d+) (jours?|semaines?|mois)/),
      s = t.match(/\b(?:une|toute la|la|cette) semaine\b/);
    return m
      ? +m[1] * (/^s/.test(m[2]) ? 7 : /^m/.test(m[2]) ? 30 : 1)
      : s
        ? 7
        : /\bquinz\w*|deux semaines\b/.test(t)
          ? 14
          : /\bun mois\b/.test(t)
            ? 30
            : 0;
  }
  /* « je peux déménager cet été ? », « combien il me faut pour prendre un appart ? » : la phrase entière doit parler de ça */
  const LOGIS =
      / (?:demenag\w*|emmenag\w*|m installer|(?:me )?(?:prendre|louer|avoir|trouver|payer|prends|loue) (?:un |une |mon |ma )?(?:propre |petite? |autre )?(?:appart\w*|studio|logement|chambre|coloc\w*|chez moi)|(?:partir|quitter|m en aller|pars|quitte|m en vais) (?:de |d )?(?:chez )?(?:ma mere|mes parents|maman|la maison)|(?:vivre|habiter) (?:tout )?seule?) /,
    LOGIS_MOTS = new Set(
      (
        'est ce que qu quand combien quel quelle c a au aux de d du des l la le les un une mon ma mes je j on y en et ou peux peut pourrai pourrais pourra puis vais va dois doit devrais faut faudrait faudra faudrais il me m ai aurai aurais ' +
        'moyens assez argent sous pour possible deja enfin vraiment ca cela coute couterait coutera cout prix budget loyer besoin avance mettre cote avoir demenager demenage demenagement demenagerai emmenager emmenage installer prendre ' +
        'louer trouver payer prends loue propre petit petite autre appart appartement studio logement chambre coloc colocation chez moi partir quitter aller pars quitte mere parents maman maison vivre habiter tout toute seul seule ' +
        'maintenant suite bientot tot tard plus euros par mois mensuel prevu date partir avec environ sur compte partiel'
      ).split(' ')
    );
  function versLogis(n, s0) {
    if (
      !LOGIS.test(n) ||
      / (?:si|pas|jamais|acheter|a coute|m a coute|ont coute|ai demenage|ai depense|ai paye|depuis|vendre) /.test(n) ||
      !NEO.futurs
    )
      return null;
    const Z = C.periodes(s0, M(), true);
    if (Z.P.length > 1) return null;
    const r = Z.s.replace(/¤/g, ' '),
      N = r.match(/\d+(?:\.\d+)?/g) || [];
    if (
      N.length > 1 ||
      !r
        .replace(/ \d+(?:\.\d+)? /g, ' ')
        .trim()
        .split(/ +/)
        .every((w) => !w || LOGIS_MOTS.has(w))
    )
      return null;
    const p = Z.P[0],
      o = {
        ton: / combien .*(?:faut|faudra|faudrait|besoin|avance|cote) /.test(n)
          ? 'avance'
          : / (?:coute|couterait|coutera|cout|prix) /.test(n)
            ? 'cout'
            : / quand /.test(n) && !/ (?:peux|peut|pourrai|pourrais|possible|puis) /.test(n)
              ? 'date'
              : 'peux'
      };
    if (N[0] && +N[0] >= 30) o.loyer = +N[0];
    if (p) {
      if (p.b < M().today) return null;
      o.a = p.a.slice(0, 7);
      o.b = p.b.slice(0, 7);
    } else if (/ (?:maintenant|tout de suite|deja) /.test(n)) {
      // un loyer qui commencerait au plus tôt : le mois prochain
      o.a = o.b = B().nextM(M().cur);
      o.tot = 1;
    }
    return o;
  }
  function lire(s0, q, prec) {
    if (!NEO.T || !M() || / depuis quand /.test(s0) || C.gagneDe(C.norm(q))) return null;
    let n = C.norm(q)
      .replace(/ (?:dis(?: moi)?|alors|bon|ben|bah|euh|du coup|stp|svp|s il te plait|en fait|par hasard|un jour) /g, ' ')
      .replace(/ +/g, ' ');
    const n0 = n;
    // « et si je ne paie pas le voyage, j'aurais combien fin 2027 ? » : la supposition d'un côté, la date demandée de l'autre
    const dq = n.match(DATE_DITE),
      Pq = dq && SI.test(n) ? C.periodes(' ' + (dq[1] || dq[2]) + ' ', M(), true).P : [],
      vise = Pq.length === 1 && (Pq[0].point || Pq[0].b) > M().today ? Pq[0].point || Pq[0].b : null;
    if (vise) n = n.replace(dq[0], ' ').replace(/ +/g, ' ');
    const i = n.match(SI),
      hyp = !!i,
      // la supposition, sans la question qui l'entoure
      h = (hyp ? n.slice(i.index + i[0].length) : n)
        .replace(/^ +/, '')
        .replace(/$/, ' ')
        .replace(/ +$/, ' ')
        .replace(QUEUE, ' ')
        .trim()
        .replace(/^(?:et|mais|donc|ok) /, ''),
      fait = (t, o) => cadre({q, s0, sup: Object.assign({t}, o || {})});
    if (!h || h.split(' ').length > 16) return null;
    let x;
    const lo = versLogis(n, s0);
    if (lo) return fait('logis', lo);
    // « sans rien dépenser, j'aurais combien fin janvier ? » : seulement ce qui est prévu, jusqu'à ce jour-là
    if (
      RIEN_DIT.test(n0) &&
      / (?:combien|quoi|solde|compte) /.test(n0) &&
      !/ (?:paye|paie|salaire|jours?|semaines?|record|serie|fois|deja) /.test(n0)
    ) {
      const p = C.periodes(s0, M(), true).P;
      if (p.length === 1 && (p[0].point || p[0].b) > M().today) return fait('jeune', {le: p[0].point || p[0].b});
    }
    // « si je compte le tabac, combien j'ai dépensé ? » : le total, avec lui dedans
    if (
      (x =
        n.match(/ si (?:j |je |on |tu )(?:compt|inclu|ajout)\w* (?!pas )(.+?) (combien .+?) $/) ||
        n.match(/^ (?:et )?()(combien .+?) si (?:j |je |on |tu )(?:compt|inclu|ajout)\w* (?!pas )(.+?) $/)) &&
      !/\d/.test(x[0])
    ) {
      const quoi = x[3] || x[1],
        Q = C.entites(' ' + quoi + ' ', M(), false).E.filter((y) => !y.corrige),
        r = Q.length ? C.comprendre(x[2], null, {}) : null;
      if (r && r.m === 'depense' && !r.ents.length) return Object.assign(r, {q, dont: Q});
    }
    // « si j'enlève le loyer, combien je dépense ? » : la même question, sans lui
    if (
      (x = n.match(
        / si (?:j |je |on |tu )(?:ne |n )?(?:(?:enlev|retir|exclu|ot|sort)\w* (?:pas )?|(?:compt|inclu|met)\w* pas )(.+?) (?:je depense combien|on depense combien|ca fait (?:quoi|combien)|il reste (?:quoi|combien)|c est combien|(combien .+?))(?: (?:par mois|du coup))? $/
      )) ||
      (x = n.match(
        /^ (?:et )?(?:()(combien .+?)) si (?:j |je |on |tu )(?:ne |n )?(?:(?:enlev|retir|exclu|ot|sort)\w* (?:pas )?|(?:compt|inclu|met)\w* pas )(.+?) $/
      ))
    ) {
      const quoi = x[3] || x[1],
        r =
          !/\d/.test(quoi) &&
          C.comprendre(
            (x[2] && !/ (?:il (?:me )?reste|j ai) ?/.test(' ' + x[2]) ? x[2] : 'combien je depense') +
              (/ par mois /.test(n) && !/par mois/.test(x[2] || '') ? ' par mois' : '') +
              ' sans ' +
              quoi,
            null,
            {}
          );
      if (r && ((r.sauf || []).length || (r.horsRien || []).length)) return Object.assign(r, {q});
    }
    const pays = (t, x, o) => {
      const S = somme(x);
      if (S && vise && t === 'impaye' && S.W) {
        const D = E.aPayer(S.W);
        // un contrat de tous les mois : l'arrêter ; une dette ou une somme prévue une fois : ne pas la payer
        if (D && D.L && !/^(?:dette|echeance)$/.test(D.L[0].o.type)) {
          const w = "et si j'arrête " + S.W + ", j'aurais combien " + (dq[1] || dq[2]).trim(),
            y = NEO.etsi.lire(C.norm(w), w, null);
          if (y) return Object.assign(y, {q, s0});
        }
        // ne pas payer de loyer, c'est rester là où tu es
        if (/\bloyer\b/.test(S.W)) {
          const w = "et si je n'ai pas de loyer, j'aurais combien " + (dq[1] || dq[2]).trim(),
            y = NEO.etsi.lire(C.norm(w), w, null);
          if (y) return Object.assign(y, {q, s0});
        }
        return fait(t, Object.assign(S, o || {}, {le: vise}));
      }
      return S ? fait(t, Object.assign(S, o || {})) : null;
    };
    // « si je ne paie jamais de loyer » : ne pas déménager, pas un impayé
    if (
      hyp &&
      /^(?:(?:je|j|on) )?(?:ne |n )?(?:paie|paye|payais|ai|avais|aurais) (?:jamais |pas |plus |aucun )+(?:de |d )?loyer$/.test(h)
    ) {
      const w = "et si je n'ai pas de loyer" + (vise ? ", j'aurais combien " + (dq[1] || dq[2]).trim() : ''),
        y = NEO.etsi.lire(C.norm(w), w, null);
      if (y) return Object.assign(y, {q, s0});
    }
    // la paye d'abord : « si ma paye n'arrive pas » n'est pas une facture
    if (
      ((PAYE.test(' ' + h + ' ') && RETARD.test(h)) || (IMPAYE_MOI.test(h) && /\b(?:pas|plus|jamais|rien|doit|retard)\b/.test(h))) &&
      !/\b(?:impot|combien|quand)\b/.test(n) &&
      !(NEO.etsi && NEO.etsi.sansPaye(s0))
    )
      // dite sans « si » alors que je ne l'attends pas encore : quand elle doit tomber, pas ce qui se passerait
      return hyp || M().payAttendue || M().payPerdue ? fait('retard', {n: tard(h) || 7, dit: tard(h) ? 1 : 0}) : vers({q}, 'paye', {s0});
    if (TELEPHONE.test(h) && CASSE.test(h) && !/\b(?:achet\w*|prix|combien|numero)\b/.test(n))
      return fait('mobile', {vol: /\b(?:vole|volee|pique|perdu|perds|perte)\b/.test(h) ? 1 : 0});
    if (TRAVAIL.test(h)) return fait('travail');
    if ((x = h.match(MATERIEL)) && !/\b(?:combien|depens\w*|paye)\b/.test(n)) {
      const k = E.lire(C.norm('je veux remplacer ' + x[1]), q, null);
      if (k && k.m === 'envie') return k;
    }
    if (
      hyp &&
      /\b(?:carte|cb|portefeuille|porte monnaie|portemonnaie|sac)\b/.test(h) &&
      /\b(?:vole\w*|pique\w*|perd\w*|pirat\w*|copie\w*)\b/.test(h)
    )
      return E.lire(C.norm(/\bperd\w*\b/.test(h) ? "j'ai perdu ma carte" : "on m'a volé ma carte"), q, null);
    if (
      PANNE.test(h) &&
      !/\bpanne (?:d essence|seche)\b/.test(h) &&
      !/\b(?:combien (?:j ai|ai je|a coute|ont coute)|depens\w*|paye)\b/.test(n)
    )
      return fait('panne');
    if (
      ACCIDENT.test(h) &&
      /\b(?:j ai|on a|si|j avais|je|on m|quelqu un|apres|que faire|quoi faire)\b/.test(n) &&
      !/\b(?:combien|depens\w*)\b/.test(n)
    )
      return fait('accident');
    if (MALADE.test(h) && !/\b(?:combien (?:j ai|ai je)|depens\w*|medecin|pharmacie)\b/.test(n))
      return fait('malade', jours(h) ? {n: jours(h)} : {n: 10, def: 1});
    if (
      AMENDE.test(h) &&
      (hyp || /^(?:j ai|je me suis|je viens de|on m a|je recois|j avais|que faire|c est quoi une amende|payer)/.test(h)) &&
      !/\b(?:combien (?:j ai|ai je|d)|depens\w*|paye)\b/.test(n)
    )
      return fait('amende');
    // « mon autre banque » est celle que tu as déjà, pas une nouvelle à prendre
    if (BANQUE.test(h.replace(/\b(?:mon|ton|l) autre banque\b/g, ' ')) && !/\b(?:depens\w*|combien)\b/.test(n)) return fait('banque');
    if (
      /^(?:a )?qui (?:peut|pourrait|voudrait|veut|je peux|je pourrais|puis je)(?: bien)? (?:me preter|m avancer|me filer|me donner|demander|emprunter)(?: (?:de l argent|des sous|du fric|de la thune|un peu|un pret|une avance|d argent))*$/.test(
        h.trim()
      )
    )
      return fait('credit');
    if (
      /\bcredit\b|\bemprunt\w*\b/.test(h) &&
      /\b(?:prends|prenais|prendre|fais|faire|demande|demander|emprunte|emprunter|contracte|contracter|souscris|souscrire|avoir|obtenir|droit)\b/.test(
        h
      ) &&
      !/\bcarte de credit\b/.test(h) &&
      !/^(?:j ai|je viens d) (?:deja )?emprunte\w* /.test(h) &&
      !(/ \d+(?:\.\d+)? euros /.test(n) && /\b(?:par|chaque|tous les) mois\b/.test(n))
    )
      return fait('credit');
    if (hyp && ROUGE.test(h) && !/\b(?:quand|combien|jamais ete)\b/.test(n)) return fait('rouge');
    if (
      /^(?:(?:je |on )?risque quoi|(?:qu est ce qui|il) se passe quoi|(?:qu est ce qui se passe|que se passe t il)|ca (?:coute|fait) (?:quoi|combien)|c est quoi le risque|c est grave)(?: \w+)?$/.test(
        h
      ) &&
      ROUGE.test(n)
    )
      return fait('rouge');
    if (
      /^(?:c est grave|ca craint|c est mal|que risque t on|qu est ce que je risque|je risque quoi) (?:d etre|d aller|en etant|a etre|de passer)\b/.test(
        h
      ) &&
      ROUGE.test(h)
    )
      return fait('rouge');
    if ((x = h.match(TOUT_RENDRE)) && hyp) return fait('avance', {tous: 'dettes'});
    if (
      hyp &&
      /^(?:(?:je|j|on) )?(?:ne )?(?:rembours\w*|rends?|rendais|paie|paye) (?:pas |plus )?(?:personne|mes dettes|ce que je dois)$/.test(h) &&
      /\b(?:personne|pas|plus)\b/.test(h)
    )
      return fait('impaye', {tous: 'dettes'});
    if ((x = h.match(AVANCE)) && (hyp || /\b(?:peux|peut|pourrais|veux|voudrais|dois|devrais|interet|vaut)\b/.test(h))) {
      const r =
        /^(?:rembours|rend|rends|solde)/.test(x[1]) && (!x[2] || VAGUE.test(NOYAU(x[2])))
          ? fait('avance', {tous: 'dettes'})
          : x[2]
            ? pays('avance', x[2])
            : null;
      if (r) return r;
    }
    if ((x = h.match(PEUX_PAS)) && x[2] && !/ (?:pas|plus) assez /.test(n)) {
      const r = pays('impaye', x[2], {dur: 1});
      if (r && r.sup.W) return r;
    }
    // « est-ce que j'ai payé mon téléphone ? » : oui ou non, quand, et la prochaine fois
    if ((x = h.match(DEJA)) && !/\bcombien\b/.test(n)) {
      const r = pays('regle', x[1]);
      if (r && r.sup.W) return r;
    }
    if (/\bpanne (?:d essence|seche)\b/.test(h)) return E.lire(C.norm("je peux mettre de l'essence"), q, null);
    if ((x = h.match(ABO)) && !/ \d+(?:\.\d+)? /.test(' ' + h + ' ') && (hyp || /\b(?:veux|voudrais|peux|aimerais|envie)\b/.test(h)))
      return fait('abo', {nom: (h.match(MARQUE) || x)[1]});
    if (!hyp) return null;
    if (/\b(?:arnaqu\w*|escro\w*|pirat\w*|hack\w*|fraud\w*)\b/.test(h)) return E.lire(C.norm('je me suis fait arnaquer'), q, null);
    if (/^(?:je|j) (?:meurs|mourais|mourrais|decede)\b/.test(h)) return fait('grave');
    if (
      /\b(?:meurt|mourait|mourrait|meurent|decede\w*|deces|est mort|est morte|disparait|enterrement)\b/.test(h) &&
      !/\b(?:telephone|voiture|pc|ordi\w*|batterie|tele)\b/.test(h)
    )
      return fait('grave');
    // « si je paie en retard » : le retard d'abord, ce n'est pas un objet à acheter
    if (/ (?:en retard|trop tard|avec du retard|apres (?:ma |la )?(?:paye|paie))$/.test(h) && (x = h.match(TARD)))
      return pays('decale', x[1], {ret: 1});
    if ((x = h.match(PAIE)) && !/\b(?:pas|plus|jamais|rien)\b/.test(h)) {
      const r = VAGUE.test(NOYAU(x[1])) && /dette|dois/.test(x[1]) ? fait('avance', {tous: 'dettes'}) : pays('avance', x[1]),
        d = x[1].match(new RegExp(' (?:en |au mois de )(' + MOIS + ')(?: prochain)?$')),
        k = d ? MOIS.split('|').indexOf(d[1]) + 1 : / (?:le )?mois prochain$/.test(x[1]) ? +B().nextM(M().cur).slice(5) : 0;
      if (r && r.sup.W && (k || / plus tard$/.test(x[1]))) return pays('decale', x[1], k ? {mo: k} : {});
      if (r) return r;
    }
    if ((x = h.match(ACHETE)) && !/\b(?:de plus|en plus|de moins|en moins|loyer|de cote)\b/.test(h)) {
      if (vise) return NEO.etsi.aUneDate(q, s0, +x[1], vise);
      const r = NEO.plusTard && NEO.plusTard.date(n);
      // dans des mois : ses années, mois par mois (etsi.js)
      return r && NEO.plusTard.loin(r.le) ? null : vers({q}, 'acheter', {s0, prix: +x[1], le: r ? r.le : null});
    }
    if (
      (x = h.match(ENVIE)) &&
      !/\b(?:appart\w*|logement|studio|chambre|coloc\w*|maison|credit|abonnement|risques?|temps|conges?|retraite|habitude|decision|pas|plus|jamais|rien)\b/.test(
        h
      ) &&
      !ABO.test(h)
    ) {
      const k = E.lire(C.norm('je veux ' + (x[1] ? 'partir en vacances' : 'acheter ' + x[2])), q, null);
      if (k && k.m === 'envie') return k;
    }
    if (
      /^(?:(?:je|j|on) )?(?:redui\w*|diminu\w*|baiss\w*|limite\w*|freine\w*) (?:un peu |beaucoup )?(?:mes |les |mon |la )?(?:depenses?|achats?|train de vie)$/.test(
        h
      )
    )
      return E.lire(C.norm('comment dépenser moins'), q, null);
    if (/^(?:(?:je|j|on) )?(?:ne )?(?:mets|met|mettais|garde|economise) (?:rien|pas) de cote$/.test(h)) return vers({q}, 'cote', {s0});
    if ((x = h.match(RIEN)) && !(x[1] && somme(x[1]) && somme(x[1]).W)) {
      const t = x[1] || '',
        fin = /\bpaye|paie|fin du mois\b/.test(t);
      if (vise) return / (?:paye|paie|salaire) /.test(dq[0]) ? fait('jeune', {n: 0}) : fait('jeune', {le: vise});
      if (!t || fin || jours(t) || /\b(?:demain|aujourd hui|ce soir|week end|weekend)\b/.test(t))
        return fait('jeune', {n: fin ? 0 : jours(t) || (/week/.test(t) ? 2 : /demain|aujourd|soir/.test(t) ? 1 : 7)});
    }
    if (/\bsans (?:rien )?(?:acheter|depenser|payer)(?: rien)?\b/.test(h) && !/\b(?:combien|record|serie)\b/.test(n)) {
      const d = /\bnoel\b/.test(h)
          ? M().today.slice(0, 4) + '-12-25'
          : /\b(?:nouvel an|reveillon)\b/.test(h)
            ? M().today.slice(0, 4) +
              (/\breveillon\b/.test(h) && !/\bnouvel an\b/.test(h) && M().today.slice(5) <= '12-24' ? '-12-24' : '-12-31')
            : null,
        k = d ? B().diffDays(M().today, d) + 1 : 0;
      return fait('jeune', {n: k > 0 && k < 31 ? k : jours(h) || (/\b(?:paye|paie|fin du mois)\b/.test(h) ? 0 : 7)});
    }
    if ((x = h.match(DEPASSE))) return fait('depasse', {v: x[1] ? +x[1] : 20});
    if ((x = h.match(/^(?:(?:je|j|on) )?(?:arrete|arretais|cesse) de (?:payer|rembourser|regler) (.+)$/))) {
      const r = pays('impaye', x[1]);
      if (r) return r;
    }
    if ((x = h.match(TARD))) return pays('decale', x[1], {ret: 1});
    if ((x = h.match(DECALE)))
      return pays(
        'decale',
        x[1].replace(
          / (?:au (?:mois|lendemain)|apres|d un|d une|de \d+|jusqu|a (?:plus tard|la fin|fin|la semaine|demain)|plus tard|en (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|\d+))(?: .*)?$/,
          ''
        )
      );
    if ((x = h.match(ANNULE) || h.match(ANNULE2))) return pays('impaye', x[1], {ann: 1});
    if ((x = h.match(NON1) || h.match(NON2))) {
      const paie = !/^(?:fai|fait|vais|allais|va|par)/.test(x[1]);
      if (/^(?:a temps|a l heure)$/.test(x[2] || '')) return fait('decale', {tous: 'tout', ret: 1});
      // « si je ne fais pas le voyage » : seulement si je connais cette somme
      const r = x[2] || paie ? pays('impaye', x[2]) : null;
      return r && (paie || r.sup.W) ? r : null;
    }
    return null;
  }

  /* ---------- 3. ce qu'on sait d'une somme ---------- */
  const mots = (t) =>
    NEO.plat(t)
      .split(' ')
      .filter((w) => w.length > 2);
  // de quelle famille elle est : la règle n'est pas la même pour un proche, une assurance ou un voyage
  function famille(o, W) {
    const b = B(),
      t = ' ' + NEO.plat([o.label, o.cat, o.e && o.e.beneficiaire, o.e && o.e.objet].filter(Boolean).join(' ')) + ' ',
      a = (x) => x && t.includes(' ' + NEO.plat(x).trim() + ' ');
    if (o.type === 'dette') return 'proche';
    if (/ assurance auto /.test(t) || (a(b.PERSO.assureur) && !/ telephone /.test(t))) return 'assurance';
    if (/ assurance /.test(t)) return 'rejet';
    if (/ (?:telephone|forfait|mobile|box|internet) /.test(t) || a(b.PERSO.operateur)) return 'telephone';
    if (
      / (?:croisiere|voyage|sejour|vacances|billets?|vol|hotel|location) /.test(t) ||
      b.PROJETS.some((p) => mots(p).some((w) => (W || []).includes(w)))
    )
      return 'voyage';
    return o.type === 'echeance' ? 'facture' : 'rejet';
  }
  const nomme = (t) =>
      maj(
        O.court(t)
          .replace(/,? celui (?:de |d'|du ).*$/i, '')
          .replace(/^(?:premier|prochain) (?:pr[ée]l[èe]vement|paiement|versement) (?:de la |de l'|de |du |d')?/i, '')
      ),
    qui = (o) => (o.type === 'dette' && o.e && o.e.beneficiaire ? o.e.beneficiaire : nomme(o.label)),
    // dans une liste, une facture se dit par celui qui l'envoie
    chez = (o) => (o.e && o.e.beneficiaire && famille(o) !== 'voyage' ? o.e.beneficiaire : qui(o)),
    mois1 = (d) => maj(B().fml(d.slice(0, 7)).split(' ')[0]),
    le = (d) => 'le ' + B().fj(d),
    // les sommes déjà versées, ou prêtées, pour la même chose
    lies = (W) => {
      const m = M(),
        dit = (y) => {
          const t = ' ' + NEO.plat(y.libelle + ' ' + (y.cat || '')) + ' ';
          return W.every((w) => t.includes(' ' + w.replace(/s$/, '')));
        };
      return {
        verse: m.ops.filter((y) => y.montant < 0 && y.k === 'projet' && dit(y)),
        prete: m.ops.filter((y) => y.montant > 0 && y.k === 'pret' && dit(y))
      };
    };
  const REGLE = {
    proche: () => "Rien d'automatique : c'est entre vous. Préviens avant la date, et fixez-en une autre.",
    voyage: () =>
      "Tu peux annuler jusqu'au départ, mais avec des frais : leur montant est écrit dans ton contrat. Il n'y a pas 14 jours pour changer d'avis. Tu peux aussi laisser ta place à quelqu'un, au plus tard 7 jours avant le départ.",
    assurance: () =>
      "Passé 10 jours, ton assureur peut t'envoyer une mise en demeure. Tu as alors 30 jours pour payer ; après, il peut arrêter ton contrat. Et rouler sans assurance est interdit.",
    telephone: () =>
      "Ton opérateur te prévient, puis peut couper la ligne, et l'abonnement continue d'être facturé. Si rien n'est réglé, il arrête le contrat, et ton numéro est perdu.",
    rejet: () => REJET,
    facture: () => "La somme reste due tant que tu n'as rien arrangé : préviens avant la date."
  };
  const pageDe = (f) => (PAGES[f] ? officiel(f) : f === 'rejet' ? officiel('rejet') : {});

  const EN_MOTS = {7: 'une semaine', 14: 'deux semaines', 21: 'trois semaines'},
    nomJours = (n) => (n === 0 ? "jusqu'à ta paye" : EN_MOTS[n] || B().plural(n, 'jour'));

  /* ---------- 4. les réponses ---------- */
  const R = {};
  function deja(c, D, x) {
    const b = B(),
      m = M();
    if (D.fini)
      return {
        gros: 0,
        court: 'déjà rendu',
        phrase: '<b>Tu ne dois plus rien à ' + e(D.fini.nom) + '.</b> Tu lui as rendu ' + PX(D.fini.rendu) + '.',
        ops: [],
        suites: O.suites(c, 'attend', 'jour'),
        n: 1
      };
    const L = lies(mots(x)),
      f = L.verse.length || b.PROJETS.some((p) => mots(p).some((w) => mots(x).includes(w))) ? 'voyage' : 'facture';
    return Object.assign(
      {
        gros: -D.paye.v,
        court: 'déjà payé',
        phrase: "<b>C'est déjà payé :</b> " + e(D.paye.nom) + ', ' + P(-D.paye.v) + ', ' + O.leJour(D.paye.date) + '.',
        notes: [
          f === 'voyage'
            ? 'Annuler maintenant : ' +
              REGLE.voyage().replace(/^Tu peux annuler jusqu'au départ, mais avec des frais/, 'possible, mais avec des frais')
            : '',
          O.prete(D),
          m.aveugle ? '' : maj(O.danger(E.ou()))
        ],
        due: D.rendre ? lignes({L: D.rendre}) : [],
        ops: NEO.base(m).L.filter((y) => D.paye.id && y.id === D.paye.id),
        suites: O.suites(c, 'attend', 'jour', 'risque'),
        n: 1
      },
      f === 'voyage' ? officiel('voyage') : {}
    );
  }
  /* ta banque se tait, et une paye a pu tomber depuis : la règle reste vraie, mais tout ce qui part de ton solde serait inventé */
  const peutEtre = (o, d) =>
    o.retard
      ? 'Prévu ' +
        le(o.prevu || d) +
        ', et pas vu passer : ' +
        (o.type === 'dette' ? "si tu l'as déjà rendu, dis-le-moi." : "c'est peut-être déjà parti.")
      : '';
  function regleSeule(c, D, notes, suites) {
    const b = B(),
      {i, o} = D.L[0],
      v = Math.abs(o.montant),
      f = famille(o, D.mots),
      t = REGLE[f](o),
      k = t.search(/[.:] /) + 1;
    return Object.assign(
      {
        gros: v,
        court: 'la règle, sans ton solde',
        phrase: k ? '<b>' + t.slice(0, k) + '</b>' + t.slice(k) : '<b>' + t + '</b>',
        notes: ['Ce que ça change sur ton compte, je ne peux pas te le dire : ' + M().muet + '.', peutEtre(o, T0().date(i))].concat(
          notes || []
        ),
        due: lignes(D),
        ops: [],
        suites: suites.concat(O.suites(c, 'attend')),
        n: D.L.length,
        prevu: true,
        muet: 1
      },
      pageDe(f)
    );
  }
  const T0 = () => NEO.T,
    sansSolde = (c, notes, plus) => {
      const s = C.sansVue(c);
      return Object.assign(s, plus || {}, {notes: (notes || []).concat(s.notes)});
    };
  const lignes = (D) => D.L.slice(0, 5).map((y) => Object.assign({}, y.o, {date: NEO.T.date(y.i)}));

  // « si je ne paie pas… », « si j'annule… »
  R.impaye = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      X = E.ou(),
      F = X.F,
      s = c.sup,
      D = s.W ? E.aPayer(s.W) : null;
    if (D && (D.paye || D.fini)) return deja(c, D, s.W);
    if (!D || !D.L) {
      const dettes = s.tous === 'dettes' && m.dettes.reste > 0,
        N = []
          .concat(
            ...m.dettes.list.map((y) => (y.prochaines || []).map((z) => ({nom: y.nom, d: String(z.date).slice(0, 10), v: b.n(z.montant)})))
          )
          .sort((y, z) => (y.d < z.d ? -1 : 1));
      if (dettes)
        return {
          gros: m.dettes.reste,
          court: "c'est entre vous",
          phrase:
            "<b>Rien ne tombe tout seul :</b> c'est de l'argent prêté par tes proches. Tu leur dois encore " + PX(m.dettes.reste) + '.',
          notes: [
            N[0]
              ? 'La première date : ' +
                PX(N[0].v) +
                ' à ' +
                e(N[0].nom) +
                ', ' +
                le(N[0].d) +
                '. Si ça ne passe pas, préviens avant, pas après.'
              : '',
            'Si vous changez la date, change-la aussi dans sa fiche : je recalcule tout.'
          ],
          due: N.slice(0, 5)
            .map((y) => {
              const i = T.idx(y.d),
                o = (T.obl[i] || []).find((z) => z.type === 'dette' && qui(z) === y.nom);
              return o ? Object.assign({}, o, {date: y.d}) : null;
            })
            .filter(Boolean),
          ops: [],
          suites: [['Tout rendre maintenant ?', sup(c, 'avance', {tous: 'dettes'})]].concat(O.suites(c, 'attend', 'quoi')),
          n: N.length,
          prevu: true
        };
      return Object.assign(officiel('rejet'), {
        gros: F.tot,
        court: 'des frais, et la somme reste due',
        phrase: '<b>La somme reste due</b>, et chaque prélèvement refusé peut te coûter <b>20 €</b> de frais.',
        notes: [
          F.tot
            ? "D'ici ta paye, " +
              b.plural(F.list.length, 'paiement') +
              ' : ' +
              P(F.tot) +
              ". Touche une ligne pour changer sa date si vous êtes d'accord."
            : 'Rien ne doit partir avant ta paye.',
          'Le mieux : prévenir avant la date. Un report se demande, un rejet se paie.'
        ],
        due: F.list,
        ops: [],
        suites: F.list
          .slice()
          .sort((y, z) => z.montant - y.montant)
          .slice(0, 2)
          .map((y) => [qui(y) + ' : ne pas payer ?', sup(c, 'impaye', {W: NEO.plat(qui(y)).trim()})])
          .concat(O.suites(c, 'quoi')),
        n: F.list.length,
        prevu: true
      });
    }
    const {i, o} = D.L[0],
      d = T.date(i),
      v = Math.abs(o.montant),
      avant = d < m.payDate || o.retard,
      f = famille(o, D.mots),
      L = lies(D.mots),
      r2 = b.r2,
      reste = r2(F.reste + v),
      S = m.aveugle ? null : b.suites(m),
      r = S ? S.risqueDes(0, -v) : null,
      nom = qui(o),
      seul = F.jours === 1,
      verse =
        f !== 'proche' && L.verse.length
          ? 'Tu as déjà versé ' +
            PX(-b.sum(L.verse, (y) => y.montant)) +
            ' pour ça' +
            (L.verse.length === 1 ? ', ' + O.leJour(L.verse[0].date) : '') +
            '.'
          : '',
      prete =
        f !== 'proche' && L.prete.length
          ? PX(b.sum(L.prete, (y) => y.montant)) + " t'ont été prêtés pour ça : annuler ne les efface pas."
          : '';
    if (m.aveugle && avant) return regleSeule(c, D, [verse, prete], [['La payer plus tard ?', sup(c, 'decale', {W: s.W})]]);
    // ce que ça donne au jour demandé : tout ce qui devait partir à ce nom d'ici là
    const auJour = () => {
      const zi = Math.min(T.idx(s.le), T.N - 1),
        jd = T.date(zi),
        quand =
          +jd.slice(8) === b.dim(jd.slice(0, 7))
            ? 'fin ' + (jd.slice(5, 7) === '12' && jd.slice(0, 4) !== m.today.slice(0, 4) ? jd.slice(0, 4) : b.fml(jd.slice(0, 7)))
            : 'le ' + b.fj(jd) + ' ' + jd.slice(0, 4),
        L2 = [];
      for (let k = T.auj + 1; k <= zi; k++)
        (T.obl[k] || []).forEach(
          (y) =>
            y &&
            y.montant > 0 &&
            (y === o || (o.type === 'dette' ? y.type === 'dette' && qui(y) === nom : !!o.e && y.e === o.e)) &&
            L2.push(y)
        );
      if (!L2.length) return '<b>' + maj(quand) + ', ça ne change rien :</b> cette somme part ' + le(d) + '. ';
      const g = b.r2(b.sum(L2, (y) => y.montant)),
        V = [T.Bas[zi], T.A[zi]].sort((y, z) => y - z),
        deux = V[1] - V[0] > 1;
      return (
        '<b>' +
        maj(quand) +
        ', tu aurais ' +
        PX(g) +
        ' de plus</b>' +
        (L2.length > 1 ? ' (' + L2.length + ' versements)' : '') +
        ' : ' +
        (deux
          ? 'entre ' +
            PX(Math.round(V[0] + g)) +
            ' et ' +
            PX(Math.round(V[1] + g)) +
            ', au lieu de ' +
            PX(Math.round(V[0])) +
            ' à ' +
            PX(Math.round(V[1]))
          : PX(Math.round(V[0] + g)) + ' au lieu de ' + PX(Math.round(V[0]))) +
        '. '
      );
    };
    const tete = s.le && !m.aveugle ? auJour() : '';
    const phrase = tete
      ? tete +
        (/ça ne change rien/.test(tete)
          ? ''
          : o.type === 'dette'
            ? 'Mais tu les devrais toujours.'
            : avant
              ? "Et d'ici ta paye, " + P(reste / F.jours) + ' par jour au lieu de ' + P(F.parJour) + '.'
              : '')
      : !avant
        ? '<b>Rien ne change avant ta paye :</b> cette somme part ' +
          le(d) +
          ', après elle. ' +
          (o.type === 'dette'
            ? 'Tu garderais ' + PX(v) + ' ce mois-là, mais tu les devrais toujours.'
            : mois1(d) + ' aurait ' + PX(v) + ' de plus.')
        : X.q
          ? reste >= 0
            ? '<b>Sans ces ' + PX(v) + ', il ne te manquerait plus rien :</b> il te resterait ' + P(reste) + " jusqu'à ta paye."
            : '<b>Même sans ces ' + PX(v) + '</b>, il te manquerait encore ' + P(-reste) + '.'
          : seul
            ? '<b>Sans ces ' + PX(v) + ', il te resterait ' + P(reste) + "</b> pour aujourd'hui, au lieu de " + P(F.reste) + '.'
            : '<b>Sans ces ' +
              PX(v) +
              ', tu aurais ' +
              P(reste / F.jours) +
              " par jour</b> jusqu'à ta paye, au lieu de " +
              P(F.parJour) +
              '.';
    return Object.assign(
      {
        gros: avant ? (seul || X.q ? reste : r2(reste / F.jours)) : v,
        court: avant ? '+' + (v % 1 ? b.eur(v) : b.eur0(v)) + ' avant ta paye' : 'rien ne change avant ta paye',
        phrase,
        notes: [
          REGLE[f](o),
          verse,
          prete,
          avant && !X.q && r != null && X.r != null && X.r - r > 0.05
            ? 'À ton rythme habituel, le risque de passer sous zéro irait de ' + b.chances(X.r) + ' à ' + b.chances(r) + '.'
            : ''
        ],
        due: lignes(D),
        ops: [],
        suites: [
          ['La payer plus tard ?', sup(c, 'decale', {W: s.W})],
          s.dur ? ["Quelqu'un pour m'aider", vers(c, 'aidants')] : ['La payer maintenant ?', sup(c, 'avance', {W: s.W})]
        ].concat(O.suites(c, 'attend', 'quoi')),
        n: D.L.length,
        prevu: true
      },
      pageDe(f)
    );
  };

  // « si je repousse… », « si je paie en retard »
  R.decale = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      F = m.fdm,
      s = c.sup,
      D = s.W ? E.aPayer(s.W) : null;
    if (D && (D.paye || D.fini)) return deja(c, D, s.W);
    if (!D || !D.L) return Object.assign(R.impaye(c), {court: 'des frais possibles'});
    const {i, o} = D.L[0],
      d = T.date(i),
      v = Math.abs(o.montant),
      avant = d < m.payDate || o.retard,
      f = famille(o, D.mots),
      seul = F.jours === 1,
      // la nouvelle date : juste après la paye, ou un mois plus tard
      vise = s.mo
        ? (s.mo >= +m.today.slice(5, 7) ? +m.today.slice(0, 4) : +m.today.slice(0, 4) + 1) + '-' + String(s.mo).padStart(2, '0')
        : null,
      n = avant ? b.addDays(m.payDate, 1) : b.mdate(vise && vise !== d.slice(0, 7) ? vise : b.nextM(d.slice(0, 7)), +d.slice(8)),
      p2 = b.payeLe ? b.payeLe(b.nextM(m.payMois)) : m.payeLe(b.nextM(m.payMois)),
      salaire = m.salaireMois(m.payMois),
      charges = avant
        ? b.sum(
            b.obligations(m, m.payDate, b.addDays(p2, -1)).filter((y) => y.montant > 0 && y.date >= m.payDate),
            (y) => y.montant
          )
        : 0,
      libre = b.r2(salaire - charges - v),
      mois = n.slice(0, 7),
      autres = avant
        ? []
        : (m.D.echeances || []).filter(
            (y) => y.statut !== 'payé' && y.statut !== 'annulé' && String(y.date).slice(0, 7) === mois && !(o.e && y.id === o.e.id)
          );
    if (m.aveugle && avant)
      return regleSeule(
        c,
        D,
        [o.e ? "Si vous êtes d'accord sur une autre date, change-la dans sa fiche, juste en dessous : je recalcule tout." : ''],
        [['Et si je ne paie pas ?', sup(c, 'impaye', {W: s.W})]]
      );
    if (vise && vise === d.slice(0, 7))
      return Object.assign(
        {
          gros: v,
          court: "c'est déjà prévu",
          phrase: "<b>C'est déjà ce qui est prévu :</b> " + PX(v) + ' ' + le(d) + '.',
          notes: [REGLE[f](o)],
          due: lignes(D),
          ops: [],
          suites: [['Et si je ne paie pas ?', sup(c, 'impaye', {W: s.W})]].concat(O.suites(c, 'attend', 'quoi')),
          n: 1,
          prevu: true
        },
        pageDe(f)
      );
    return Object.assign(
      {
        gros: avant && !seul ? b.r2((F.reste + v) / F.jours) : v,
        court: avant ? (libre >= 0 ? 'possible, mais serré après' : 'ça déplace le trou') : 'en ' + b.fml(mois),
        phrase: avant
          ? '<b>' +
            (F.reste + v >= 0 ? 'Avant ta paye, ça respire' : 'Même comme ça, il manque ' + P(-(F.reste + v))) +
            '</b>' +
            (F.reste + v >= 0
              ? seul
                ? ' : ' + P(F.reste + v) + ' au lieu de ' + P(F.reste)
                : ' : ' + P((F.reste + v) / F.jours) + ' par jour au lieu de ' + P(F.parJour)
              : '') +
            '. Mais ta paye (' +
            P0(salaire) +
            ') a déjà ' +
            P0(charges) +
            ' à payer' +
            ' : ces ' +
            PX(v) +
            ' en plus, il ' +
            (libre >= 0
              ? 'ne resterait que <b>' + P0(libre) + '</b> pour vivre tout le mois.'
              : 'manquerait <b>' + P0(-libre) + '</b> avant même de manger.')
          : '<b>' +
            maj(b.fml(mois)) +
            ' porterait la somme :</b> ' +
            PX(v) +
            (autres.length
              ? ', en plus de ' +
                b.etListe(
                  autres.map(
                    (y) => PX(b.n(y.montant)) + ' pour ' + e(y.type === 'dette' ? y.beneficiaire : nomme(y.objet || y.beneficiaire))
                  )
                )
              : '') +
            '. Avant ta paye, rien ne change.',
        notes: [
          REGLE[f](o),
          o.e ? "Si vous êtes d'accord sur une autre date, change-la dans sa fiche, juste en dessous : je recalcule tout." : ''
        ],
        due: lignes(D),
        ops: [],
        suites: [
          ['Et si je ne paie pas ?', sup(c, 'impaye', {W: s.W})],
          ['La payer maintenant ?', sup(c, 'avance', {W: s.W})]
        ].concat(O.suites(c, 'attend', 'quoi')),
        n: D.L.length,
        prevu: true
      },
      pageDe(f)
    );
  };

  // « si je rembourse maintenant », « si je paie en avance »
  R.avance = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      X = E.ou(),
      F = X.F,
      s = c.sup;
    if (s.tous) {
      const z = m.dettes.reste > 0 && s.tous === 'dettes' ? 'Tu dois encore ' + PX(m.dettes.reste) + ' à tes proches.' : '';
      return m.aveugle ? sansSolde(c, [z]) : C.REP.payer(vers(c, 'payer', {du: s.tous === 'dettes' ? {dettes: 1} : {tout: 1}}));
    }
    const D = E.aPayer(s.W);
    if (!D)
      return {gros: null, phrase: 'Je ne trouve plus cette somme dans ce qui est prévu.', ops: [], suites: O.suites(c, 'attend'), n: 0};
    if (D.paye || D.fini) return deja(c, D, s.W);
    const {i, o} = D.L[0],
      d = T.date(i),
      avant = d < m.payDate || o.retard,
      dette = o.type === 'dette' ? m.dettes.list.find((y) => y.nom === qui(o)) : null,
      v = dette ? dette.reste : Math.abs(o.montant),
      plusieurs = dette && (dette.prochaines || []).length > 1;
    if (m.aveugle)
      return sansSolde(
        c,
        [
          avant
            ? peutEtre(o, d)
            : 'Rien ne presse : ' +
              (plusieurs ? 'le prochain versement, ' + PX(Math.abs(o.montant)) + ', est prévu ' : PX(v) + ', prévus ') +
              le(d) +
              '.'
        ],
        {due: lignes(D)}
      );
    if (avant)
      return {
        gros: F.reste,
        court: m.solde >= v ? 'oui, rien ne change' : 'non',
        phrase:
          m.solde >= v
            ? '<b>Oui, et rien ne change :</b> ces ' +
              PX(v) +
              ' sont déjà mis de côté. Ton solde passerait à ' +
              P(m.solde - v) +
              ', et ' +
              (F.reste >= 0 ? 'il te resterait toujours ' + P(F.reste) : 'il te manquerait toujours ' + P(-F.reste)) +
              " jusqu'à ta paye."
            : '<b>Pas maintenant :</b> tu as ' + P(m.solde) + ' ' + b.surCompte(m) + ', et il faut ' + PX(v) + '.',
        notes: [maj(O.danger(X))],
        due: lignes(D),
        ops: [],
        suites: O.suites(c, 'attend', 'risque', 'jour'),
        n: 1,
        prevu: true
      };
    const apres = b.r2(F.reste - v),
      J = b.jugerAchat(m, v),
      oui = J && J.auj.risque <= b.SUR;
    return {
      gros: v,
      court: apres < 0 ? 'pas maintenant' : oui ? 'oui' : 'possible, mais risqué',
      phrase:
        (apres < 0
          ? '<b>Pas maintenant :</b> ' +
            (dette ? 'tu dois encore ' + PX(v) + ' à ' + e(dette.nom) : e(maj(qui(o))) + ', ' + PX(v)) +
            ', et il te manquerait ' +
            P(-apres) +
            ' avant ta paye.'
          : oui
            ? '<b>Oui, tu peux.</b> Il te resterait ' + P(apres) + " jusqu'à ta paye."
            : "<b>Tu as de quoi, mais c'est risqué.</b> Il ne te resterait que " +
              P(apres) +
              (F.jours > 1 ? ' pour ' + b.plural(F.jours, 'jour') : " pour aujourd'hui") +
              '.') +
        ' Rien ne presse : ' +
        (plusieurs ? 'le prochain versement, ' + PX(Math.abs(o.montant)) + ', est prévu ' : "c'est prévu ") +
        le(d) +
        '.',
      notes: [J && J.sur && J.sur.t > 0 && !oui ? 'Le premier jour où ça passe sans risque : ' + le(J.sur.date) + '.' : ''],
      due: lignes(D),
      ops: [],
      suites: O.suites(c, 'attend', 'risque', 'quoi'),
      n: D.L.length,
      prevu: true
    };
  };

  // « si ma paye arrive en retard »
  function sansPaye(n) {
    const b = B(),
      m = M(),
      p = m.payAttendue ? m.payPrevue : m.payDate, // le jour où elle devait tomber, même s'il est déjà passé
      prevu = b.ouvreDes(b.addDays(p, n)),
      d = prevu > m.today ? prevu : b.ouvreDes(b.addDays(m.today, n)),
      L = b.obligations(m, m.today, d).filter((y) => y.montant > 0),
      reste = b.r2(m.solde - b.sum(L, (y) => y.montant)),
      jours = Math.max(1, b.diffDays(m.today, d) + (m.vieux ? m.sansNouvelles : 0));
    return {p, d, reste, jours, parJour: b.r2(reste / jours), L, plus: L.filter((y) => y.date >= p)};
  }
  R.retard = (c) => {
    const b = B(),
      m = M(),
      F = m.fdm,
      n = c.sup.n || 7,
      Z = sansPaye(n),
      dur = nomJours(n),
      gros = Z.plus.slice().sort((x, y) => y.montant - x.montant),
      reflexe = [
        'Le bon réflexe : un message aux RH le jour même, puis un courrier recommandé. Ton employeur doit te payer une fois par mois, et tu as 3 ans pour réclamer.',
        'En attendant : dans la deuxième moitié du mois, tu peux demander un acompte : la moitié de ta paye, pour du travail déjà fait. Ton employeur ne peut pas te le refuser, et il le retire ensuite de ta paye.'
      ];
    if (m.aveugle) return Object.assign(officiel('salaire'), sansSolde(c, reflexe));
    return Object.assign(officiel('salaire'), {
      gros: Z.reste < 0 ? -Z.reste : Z.parJour,
      verdict: Z.reste < 0 ? 'non' : null,
      court: Z.reste < 0 ? 'il manquerait ' + b.eur(-Z.reste) : b.eur(Z.parJour) + ' par jour',
      phrase:
        (Z.reste < 0
          ? '<b>Il te manquerait ' + P(-Z.reste) + '</b>, même sans rien dépenser'
          : '<b>Il faudrait tenir avec ' + P(Z.parJour) + ' par jour</b>' + (F.reste >= 0 ? ' au lieu de ' + P(F.parJour) : '')) +
        ', si elle arrivait ' +
        dur +
        ' plus tard, ' +
        le(Z.d) +
        '.',
      notes: [
        Z.plus.length
          ? 'Entre les deux tombent ' +
            gros
              .slice(0, 3)
              .map((y) => e(chez(y)) + ' (' + PX(y.montant) + ')')
              .join(', ') +
            (gros.length > 3 ? ' et ' + b.plural(gros.length - 3, 'autre') : '') +
            '.'
          : '',
        c.sup.dit ? '' : "J'ai pris une semaine : touche-la pour changer.",
        m.payAttendue ? '' : "Je l'attends " + le(Z.p) + '.'
      ].concat(reflexe),
      due: Z.L,
      ops: [],
      suites: [
        n === 7 ? ['Et trois jours ?', sup(c, 'retard', {n: 3})] : ['Et une semaine ?', sup(c, 'retard', {n: 7})],
        ['Quand tombe ma paye ?', vers(c, 'paye')]
      ].concat(O.suites(c, 'moins', 'attend')),
      n: Z.L.length,
      prevu: true
    });
  };

  // « je suis malade », « si j'ai un accident du travail » : ce que l'Assurance Maladie verse, à partir de ton contrat
  function arret(n, at) {
    const b = B(),
      m = M(),
      k = m.profil && m.profil.contrat,
      brut = k ? b.n(k.brut_embauche) : 0,
      net = m.salaireMois(m.payMois);
    if (!brut || !net) return null;
    // maladie : les trois derniers bruts divisés par 91,25, la moitié, 43,67 € au plus ; accident du travail : le dernier brut divisé par 30,42, 60 %
    const ij = at ? Math.min(65.17, (brut / 30.42) * 0.6) : Math.min(43.67, ((brut * 3) / 91.25) * 0.5),
      payes = Math.max(0, n - (at ? 1 : 3)),
      perdu = (net / 30) * (at ? n - 1 : n);
    return {brut, net, ij, payes, perdu, perte: Math.max(0, perdu - payes * ij), debut: k.debut, fin: k.fin};
  }
  R.malade = (c) => {
    const b = B(),
      m = M(),
      n = c.sup.n || 10,
      A = arret(n, false),
      un = A && A.debut ? +A.debut.slice(0, 4) + 1 + A.debut.slice(4) : null;
    return Object.assign(officiel('maladie'), {
      gros: A ? A.perte : null,
      court: A ? 'environ ' + b.eur0(A.perte) + ' de moins' : 'les 3 premiers jours ne sont pas payés',
      phrase:
        "<b>Les 3 premiers jours ne sont pas payés</b>, puis l'Assurance Maladie verse la moitié de ton salaire" +
        (A
          ? ' : environ ' +
            P0(A.ij) +
            ' brut par jour. ' +
            maj(b.plural(n, 'jour')) +
            " d'arrêt : autour de <b>" +
            P0(A.perte) +
            ' de moins</b> sur ta paye.'
          : '.'),
      notes: [
        c.sup.def && A ? "J'ai pris 10 jours pour te donner un ordre de grandeur : dis-moi le vrai nombre." : '',
        "Donne ton arrêt à ton employeur et à l'Assurance Maladie dans les 48 heures.",
        un
          ? "Ton employeur n'est obligé de compléter qu'après un an chez lui" +
            (un > m.today ? ', le ' + b.fj(un) + ' ' + un.slice(0, 4) : '') +
            '. Ta convention collective peut prévoir mieux : demande aux RH.'
          : '',
        "Accident au travail, ou sur le trajet : c'est mieux payé, et dès le lendemain.",
        A
          ? 'Mon calcul : ' +
            b.plural(n, 'jour') +
            ' de paye (' +
            P0(A.perdu) +
            ') moins ' +
            b.plural(A.payes, 'jour') +
            " d'indemnités (" +
            P0(A.payes * A.ij) +
            '). Ta fiche de paye peut compter un peu autrement.'
          : ''
      ],
      ops: [],
      suites: [
        ['Un accident du travail ?', sup(c, 'travail', {n})],
        n === 10 ? ['Et 3 jours ?', sup(c, 'malade', {n: 3})] : ['Et 10 jours ?', sup(c, 'malade', {n: 10})]
      ].concat(O.suites(c, 'jour', 'attend')),
      n: 1,
      prevu: true
    });
  };
  R.travail = (c) => {
    const b = B(),
      n = c.sup.n || 10,
      A = arret(n, true),
      N = arret(n, false);
    return Object.assign(officiel('travail'), {
      gros: A ? A.perte : null,
      court: 'payé dès le lendemain',
      phrase:
        "<b>Pas de jours perdus :</b> ton employeur paie le jour de l'accident, puis l'Assurance Maladie verse 60 % de ton salaire dès le lendemain, 80 % à partir du 29e jour." +
        (A
          ? ' ' +
            maj(b.plural(n, 'jour')) +
            " d'arrêt : autour de <b>" +
            P0(A.perte) +
            ' de moins</b>' +
            (N ? ', contre ' + P0(N.perte) + ' pour une maladie.' : '.')
          : ''),
      notes: [
        "Dis-le à ton employeur le jour même, et fais-le constater par un médecin. C'est lui qui le déclare.",
        'Le trajet entre chez toi et ton travail compte aussi.'
      ],
      ops: [],
      suites: [['Et une maladie ?', sup(c, 'malade', {n})]].concat(O.suites(c, 'jour', 'attend')),
      n: 1,
      prevu: true
    });
  };

  // « ma voiture est en panne »
  R.panne = (c) => {
    const b = B(),
      m = M(),
      X = E.ou(),
      F = X.F,
      V = C.entites(' voiture ', m, false).E.filter((y) => y.t === 'cat'),
      L = V.length ? C.filtrer(vers(c, 'depense', {ents: V}), null).filter((y) => y.v < 0) : [],
      env = (m.D.enveloppes || []).find((y) => /entretien/i.test(y.categorie || '') && /voiture|auto/i.test(y.categorie || '')),
      s = m.aveugle ? C.sansVue(c) : null;
    return {
      gros: s ? null : Math.max(0, F.reste),
      court: s ? 'demande un devis' : X.q ? 'rien avant ta paye' : 'au plus ' + b.eur(Math.max(0, F.reste)) + ' avant ta paye',
      muet: s ? 1 : 0,
      phrase: s
        ? '<b>Ce que tu peux sortir avant ta paye, je ne peux pas te le dire :</b> ' + m.muet + '. Mais voilà par où commencer.'
        : X.q
          ? '<b>Rien avant ta paye :</b> ' + b.min1(O.danger(X))
          : '<b>Avant ta paye, tu peux sortir ' +
            P(F.reste) +
            ' au plus</b>, et il ne te resterait rien pour vivre ' +
            (F.jours > 1 ? 'pendant ' + b.plural(F.jours, 'jour') : "aujourd'hui") +
            '.',
      html: etapes([
        [
          'Avant le garage, ton assurance.',
          'Le dépannage et le remorquage sont parfois compris : le numéro est sur ta carte verte ou dans son appli.'
        ],
        ['Un devis écrit, avant de dire oui.', 'Demande ce qui est urgent et ce qui peut attendre.'],
        ['Donne-moi le prix.', 'Je te dis tout de suite si ça passe, et sinon à partir de quel jour.']
      ]),
      notes: [
        L.length
          ? 'Ta voiture (' +
            b.etListe(V.map((y) => e(C.nomEnt(y).replace(/^Ta /, 'ta ')))).replace(/^ta voiture$/, 'essence comprise') +
            ") t'a déjà coûté " +
            P(
              -b.sum(
                L.filter((y) => y.date >= b.addDays(m.today, -90)),
                (y) => y.v
              )
            ) +
            ' sur 90 jours.'
          : '',
        env
          ? 'Ton enveloppe « ' +
            e(env.categorie) +
            ' » prévoit ' +
            PX(b.n(env.budget)) +
            ' par mois : une grosse panne ne rentre pas dedans.'
          : ''
      ],
      act: ['Essayer un prix', 'achat', ' data-v="150" data-n="Réparation"'],
      ops: L.slice().reverse(),
      opsVu: 4,
      suites: [150, 300, 600]
        .map((v) => ['Une réparation à ' + b.eur0(v) + ' ?', vers(c, 'acheter', {prix: v})])
        .concat([['Mon argent de côté', vers(c, 'cote')]]),
      n: L.length,
      prevu: true
    };
  };
  R.accident = (c) =>
    Object.assign(officiel('constat'), {
      gros: null,
      court: "les gens d'abord, puis le constat",
      phrase:
        "<b>Les personnes d'abord.</b> Un blessé, même léger : appelle le 15, le 18 ou le 112, puis la police ou la gendarmerie, avant tout papier.",
      html: etapes([
        [
          'Le constat, sur place.',
          "À deux, avec l'autre conducteur. Prends des photos avant de bouger les voitures. Ne signe que ce qui est vrai."
        ],
        [
          'Ton assurance, sous 5 jours ouvrés.',
          "C'est le délai habituel : le tien est écrit dans ton contrat. Par mail, par courrier ou dans son appli."
        ],
        [
          "L'argent, après.",
          'Selon ton contrat, une partie peut rester à ta charge : la franchise. Demande son montant avant toute réparation.'
        ]
      ]),
      notes: ['Une douleur qui arrive quelques heures plus tard ? Va voir un médecin et préviens ton assurance.'],
      ops: [],
      suites: [
        ['Une voiture à réparer', sup(c, 'panne')],
        ['Un accident au travail ?', sup(c, 'travail')]
      ].concat(O.suites(c, 'jour')),
      n: 0
    });

  // « mon téléphone est cassé » : tu paies peut-être déjà pour ça
  R.mobile = (c) => {
    const b = B(),
      m = M(),
      r = m.rec.find((y) => /assurance.*t[ée]l[ée]phone/i.test(y.cat + ' ' + y.libelle)),
      L = r ? NEO.base(m).L.filter((y) => y.cat === r.cat && y.v < 0) : [],
      an = L[0],
      vol = !!c.sup.vol;
    return {
      gros: r ? b.r2(-b.sum(L, (y) => y.v)) : null,
      court: r ? (vol ? 'vois ce que ton assurance couvre' : 'il est assuré') : "pas d'assurance que je voie",
      phrase: r
        ? '<b>Ne paie rien tout de suite : ' +
          (vol ? 'tu as une assurance téléphone' : 'il est assuré') +
          '.</b> ' +
          e(O.court(r.libelle)) +
          ' te prend ' +
          P(r.montant) +
          ' par mois, ' +
          P(-b.sum(L, (y) => y.v)) +
          ' en tout depuis ' +
          b.fml(an.date.slice(0, 7)) +
          '.'
        : '<b>Je ne vois aucune assurance</b> pour ton téléphone sur ton relevé.',
      html: etapes(
        (vol
          ? [
              [
                'Bloque ta ligne.',
                "Appelle ton opérateur, puis coupe l'appareil à distance (« Localiser » sur iPhone). S'il payait à ta place, fais aussi opposition à ta carte."
              ],
              ['Porte plainte.', "L'assurance te demandera le récépissé."]
            ]
          : []
        ).concat([
          vol
            ? [
                'Vérifie ce que ton contrat couvre.',
                'La casse, le vol et la perte ne sont pas toujours tous les trois dedans. Le délai pour déclarer y est écrit aussi : quelques jours, souvent.'
              ]
            : ['Déclare-le vite.', 'Le délai est écrit dans ton contrat, et il est souvent de quelques jours.'],
          ['Demande la franchise.', "C'est ce qui reste à ta charge. Ne fais rien réparer avant leur accord."]
        ])
      ),
      ops: L.slice().reverse(),
      opsVu: 3,
      suites: [
        r && NEO.contrats
          ? ['Ce contrat', NEO.contrats.lire(' combien coute ' + NEO.plat(O.court(r.libelle)).trim() + ' ', r.libelle, null)]
          : null,
        ['Un téléphone à 150 € ?', vers(c, 'acheter', {prix: 150})]
      ]
        .filter(Boolean)
        .concat(O.suites(c, 'jour')),
      n: L.length
    };
  };

  // « j'ai une amende »
  R.amende = (c) => {
    const b = B(),
      m = M(),
      K = m.aveugle ? null : b.jugerAchat(m, 90);
    return Object.assign(officiel('amende'), {
      gros: 90,
      court: 'plus vite payée, moins chère',
      phrase:
        "<b>Vite payée, elle coûte moins cher.</b> Une amende de 135 € tombe à <b>90 €</b> dans les 15 jours, et monte à <b>375 €</b> si tu l'oublies.",
      cles: [
        ['Dans les 15 jours', P0(90), '30 jours si tu paies en ligne'],
        ["Jusqu'à 45 jours", P0(135), '60 jours si tu paies en ligne'],
        ['Après', P0(375), 'amende majorée', 'n-alerte']
      ],
      notes: [
        "C'est le barème le plus courant (téléphone au volant, feu rouge). Une amende de 35 € fait 22 €, puis 75 € ; une de 68 € fait 45 €, puis 180 €.",
        "Tu n'es pas d'accord ? Conteste dans les 45 jours, <b>sans payer</b> : payer, c'est accepter.",
        K
          ? "Sur ton budget : 90 € avant ta paye, c'est " +
            (K.verdict === 'oui'
              ? 'possible.'
              : K.jour
                ? b.plural(K.jour.n, 'jour') + ' de ce que tu peux dépenser.'
                : 'trop pour ce qui te reste.')
          : ''
      ],
      ops: [],
      suites: [90, 135].map((v) => [b.eur0(v) + ' avant ma paye ?', vers(c, 'acheter', {prix: v})]).concat(O.suites(c, 'jour')),
      n: 0
    });
  };

  // « changer de banque »
  R.banque = (c) => {
    const b = B(),
      m = M(),
      L = window.PISTES.liste(m)
        .filter((p) => p.groupe === 'banque' && p.active && p.gain > 0 && (p.etapes || []).some((y) => y.id === 'ouvrir'))
        .sort((x, y) => y.gain - x.gain),
      piste = (p) => {
        const k = NEO.gains.lire(C.norm('piste ' + p.nom), 'piste ' + p.nom, null);
        return k && k.m === 'piste' ? k : null;
      };
    return Object.assign(officiel('banque'), {
      gros: L.length ? L[0].gain : null,
      court: 'gratuit, en 22 jours ouvrés',
      phrase:
        "<b>C'est gratuit, et la nouvelle banque fait tout.</b> Tu signes un accord ; elle déplace ta paye et tes prélèvements en 22 jours ouvrés au plus." +
        (L.length
          ? ' En ce moment, ' +
            b.plural(L.length, 'banque') +
            ' te ' +
            (L.length > 1 ? 'paient' : 'paie') +
            ' pour venir : ' +
            b.etListe(L.map((p) => e(p.nom) + ' ' + P0(p.gain))) +
            '.'
          : ''),
      notes: [
        "Tu peux aussi ouvrir un compte ailleurs sans fermer le tien : les primes n'obligent pas à tout déplacer.",
        "Laisse un peu d'argent sur l'ancien compte pendant le passage : un prélèvement oublié s'y présenterait encore."
      ],
      ops: [],
      suites: L.slice(0, 3)
        .map((p) => [p.nom + ' : ' + b.eur0(p.gain), piste(p)])
        .filter((x) => x[1])
        .concat([['Mes frais bancaires', vers(c, 'frais')]]),
      n: L.length
    });
  };

  /* « quand est-ce que je peux déménager ? » : les mêmes courbes que « Tes futurs », avec un loyer qui commencerait à chaque mois possible.
     Ça passe quand aucune fin de mois ne tombe sous zéro à partir de là */
  function logis(loyer) {
    const b = B(),
      m = M(),
      S0 = b.simDefaut(m),
      L = loyer || S0.loyer,
      A = NEO.futurs.calcul({S: {depart: 'jamais'}}), // tes enveloppes tenues, sans loyer
      Z = NEO.futurs.calcul({S: {depart: 'jamais', vie: null}}), // ton rythme actuel
      mois = A.mois,
      apres = (V, i, k) => b.r2(V[k] - L * (k - i + 1)), // le loyer payé de i à k
      bas = (V, i) => {
        let w = i,
          n = 0;
        for (let k = i; k < V.length; k++) {
          const v = apres(V, i, k);
          if (v < apres(V, i, w)) w = k;
          if (v < -0.005) n++;
        }
        return {V, v: apres(V, i, w), quand: mois[w], n};
      },
      juge = (i) => {
        const a = bas(A.V, i),
          z = bas(Z.V, i),
          al = O.allures(a.v, z.v);
        return {i, m: mois[i], a, z, al, ok: al.oui || !!al.si, mieux: a.v >= z.v ? a : z, env: a.v >= z.v};
      },
      premier = (test) => {
        for (let i = 0; i < mois.length; i++) {
          const j = juge(i);
          if (test(j)) return j;
        }
        return null;
      };
    return {
      L,
      prevu: S0.depart !== 'jamais' && mois.includes(S0.depart) ? S0.depart : null,
      mois,
      apres,
      juge,
      un: premier((j) => j.ok),
      deux: premier((j) => j.al.oui)
    };
  }
  R.logis = (c) => {
    const b = B(),
      m = M(),
      s = c.sup;
    if (m.aveugle) return sansSolde(c, []);
    const G = logis(s.loyer),
      loy = '<b>' + P0(G.L) + '</b> de loyer',
      en = (x) => 'en ' + b.fml(x),
      des = (x) => (s.tot ? 'dès ' + b.fml(x) : en(x)), // « maintenant » : le mois prochain, au plus tôt
      meme = (j) => 'même en ' + (j.env ? 'tenant tes enveloppes' : 'gardant ton rythme actuel'),
      casse = (j) =>
        'tu finirais ensuite ' +
        (j.mieux.n > 1 ? j.mieux.n + ' mois' : 'un mois') +
        ' sous zéro, au pire ' +
        P0(j.mieux.v) +
        ' fin ' +
        b.fml(j.mieux.quand) +
        ', ' +
        meme(j),
      // le mois demandé : le premier qui passe, sinon le dernier de la période
      N = s.a ? G.mois.map((x, i) => i).filter((i) => G.mois[i] >= s.a && G.mois[i] <= s.b) : [],
      dem = s.a ? (N.length ? N.map(G.juge).find((j) => j.ok) || G.juge(N[N.length - 1]) : G.juge(0)) : null,
      vise = G.prevu ? G.juge(G.mois.indexOf(G.prevu)) : null,
      j = dem || (s.ton === 'avance' && vise) || G.un || vise || G.juge(0),
      manque = Math.max(0, -j.mieux.v),
      i0 = j.i,
      gain = i0 ? b.r2(j.mieux.V[i0] - j.mieux.V[i0 - 1]) : null, // ce qu'il reste d'un mois, sans loyer
      un = (x) => '<b>' + b.fml(x.m) + '</b>' + (x.al.si ? ', ' + x.al.si : '');
    let gros, court, phrase;
    if (s.ton === 'avance') {
      gros = Math.round(manque);
      court = manque ? null : "rien d'avance";
      phrase = manque
        ? '<b>Environ ' +
          P0(manque) +
          " d'avance</b> pour partir " +
          en(j.m) +
          ' avec ' +
          loy +
          ' sans jamais finir un mois sous zéro' +
          (j.env ? ', en tenant tes enveloppes' : ', en gardant ton rythme actuel') +
          '.'
        : "<b>Rien d'avance</b> si tu pars " +
          en(j.m) +
          (j.al.si ? ' et ' + j.al.si.replace(/^si /, 'que ') : '') +
          ' : avec ' +
          loy +
          ', tu ne finirais aucun mois sous zéro.';
    } else if (dem) {
      gros = j.mieux.v;
      court = j.ok ? (j.al.oui ? 'oui' : 'oui, ' + j.al.si) : 'pas ' + des(j.m);
      phrase = j.ok
        ? '<b>Oui, ' +
          des(j.m) +
          (j.al.si ? ', ' + j.al.si : '') +
          '.</b> Avec ' +
          loy +
          ', tu ne finirais aucun mois sous zéro. Le plus juste : ' +
          P0(j.mieux.v) +
          ' fin ' +
          b.fml(j.mieux.quand) +
          '.'
        : '<b>Pas ' + des(j.m) + '.</b> Avec ' + loy + ', ' + casse(j) + '.';
    } else {
      gros = G.L;
      court =
        s.ton === 'cout' ? P0(G.L) + ' par mois' : G.un ? maj(b.fml(G.un.m)) : "pas d'ici fin " + G.mois[G.mois.length - 1].slice(0, 4);
      phrase =
        (s.ton === 'cout'
          ? '<b>' + P0(G.L) + ' par mois</b>, soit ' + P0(G.L * 12) + ' par an. '
          : s.ton === 'date'
            ? "<b>Aucune date n'est fixée.</b> " + (G.prevu ? 'Mes calculs comptent sur ' + b.fml(G.prevu) + '. ' : '')
            : '') +
        (G.un
          ? (s.ton === 'peux' ? '<b>À partir ' + b.deM(G.un.m) + '</b>' : 'Ça passe à partir ' + b.deM(G.un.m)) +
            (G.un.al.si ? ', ' + G.un.al.si : '') +
            " : c'est le premier mois où " +
            loy +
            ' ne te font jamais finir un mois sous zéro.'
          : 'Avec ' + loy + ", ça ne passe à aucun moment d'ici fin " + G.mois[G.mois.length - 1].slice(0, 4) + '.');
    }
    const autre = G.deux && (!G.un || G.deux.i !== G.un.i) ? G.deux : null,
      V24 = G.mois.slice(i0, i0 + 24).map((x, k) => ({m: x, v: G.apres(j.mieux.V, i0, i0 + k)}));
    return {
      gros,
      court,
      phrase,
      notes: [
        ((dem && !j.ok) || (s.ton === 'avance' && manque)) && G.un
          ? (s.ton === 'avance' ? 'Sans avance, le premier mois où ça passe : ' : 'Le premier mois où ça passe : ') + un(G.un) + '.'
          : '',
        !dem && s.ton !== 'avance' && vise && G.un && vise.i !== G.un.i
          ? (s.ton === 'date' ? maj(en(vise.m)) + ', ' : 'Mes calculs comptent sur <b>' + b.fml(vise.m) + '</b> : ') +
            (vise.ok ? 'ça passe aussi, ' + (vise.al.si || 'à tes deux rythmes') : casse(vise)) +
            '.'
          : '',
        G.un && G.un.al.si
          ? (/enveloppes/.test(G.un.al.si) ? 'À ton rythme actuel' : 'En dépensant tout ce que prévoient tes enveloppes') +
            (autre ? ' : pas avant ' + b.fml(autre.m) + '.' : ", ça ne passe pas d'ici fin " + G.mois[G.mois.length - 1].slice(0, 4) + '.')
          : '',
        gain != null && gain > 0
          ? maj(en(j.m)) +
            ', un mois te laisserait ' +
            P0(gain) +
            ' sans loyer. Avec, ' +
            (gain - G.L >= 0
              ? 'il en resterait ' + P0(gain - G.L) + '.'
              : 'il manquerait ' + P0(G.L - gain) + ' chaque mois, à prendre sur ce que tu auras gardé avant.')
          : '',
        "Je n'ai compté ni caution, ni meubles, ni assurance du logement : je n'ai pas leurs prix."
      ].filter(Boolean),
      graph: V24.length > 5 ? {t: 'mois', signe: 1, L: V24} : null,
      ops: [],
      suites: [
        vise && vise.i !== j.i
          ? ['Et ' + en(vise.m) + ' ?', sup(c, 'logis', {ton: 'peux', a: vise.m, b: vise.m, loyer: s.loyer})]
          : G.un && G.un.i !== j.i
            ? ['Et ' + en(G.un.m) + ' ?', sup(c, 'logis', {ton: 'peux', a: G.un.m, b: G.un.m, loyer: s.loyer})]
            : null,
        s.ton === 'avance' ? null : ["Combien d'avance ?", sup(c, 'logis', Object.assign({}, s, {t: 'logis', ton: 'avance'}))],
        [
          'Et avec ' + b.eur0(Math.round(G.L * 1.4)) + ' de loyer ?',
          sup(c, 'logis', Object.assign({}, s, {t: 'logis', loyer: Math.round(G.L * 1.4)}))
        ],
        s.loyer ? null : ['Voir les deux courbes', C.comprendre('et si je déménage en ' + b.fml(j.m) + ' ?', null, {})],
        ['Gagner plus', vers(c, 'gagner')]
      ].filter((x) => x && x[1]),
      n: V24.length,
      prevu: true
    };
  };

  // « si je prends un crédit »
  R.credit = (c) => {
    const b = B(),
      m = M(),
      F = m.fdm,
      et = (v) => C.comprendre('et si je dépense ' + v + ' € de plus par mois', null, {});
    return {
      gros: m.dettes.reste,
      court: 'une charge de plus chaque mois',
      phrase:
        "<b>Un crédit, c'est une charge de plus chaque mois</b>, et tu rends toujours plus que ce qu'on t'a prêté." +
        (m.dettes.reste > 0 ? ' Tu dois déjà ' + PX(m.dettes.reste) + ' à tes proches.' : ''),
      notes: [
        'Dis-moi la mensualité : je te montre ce que ton compte devient, mois par mois.',
        'Ce que tes charges prennent déjà chaque mois : ' +
          P(
            b.sum(
              m.rec.filter((y) => y.montant > 0),
              (y) => y.montant
            )
          ) +
          ' de prélèvements, avant de vivre.',
        'Regarde le coût total et le taux (TAEG) avant la mensualité : une petite mensualité cache souvent un long crédit.'
      ],
      ops: [],
      suites: [30, 50, 100].map((v) => [b.eur0(v) + ' par mois ?', et(v)]).concat([['Mes dettes', vers(c, 'dettes')]]),
      n: 1,
      prevu: true
    };
  };

  // « si je suis à découvert, il se passe quoi ? »
  R.rouge = (c) => {
    const b = B(),
      m = M(),
      A = b.avanceFrais(m),
      X = E.ou();
    return Object.assign(officiel('rejet'), {
      gros: 80,
      court: 'des frais, vite',
      phrase:
        "<b>Ta banque te prend des frais :</b> jusqu'à 8 € par paiement passé sous zéro, 80 € par mois au plus. Un prélèvement refusé : jusqu'à 20 €. Et ta carte peut être refusée.",
      notes: [
        A
          ? 'Chez toi : <b>' +
            P(A.F.totEvit) +
            '</b> en un an, pour ' +
            b.plural(A.jours.length, 'jour') +
            '. Avec ' +
            P0(A.avance || A.rond) +
            " d'avance, tu n'aurais rien payé."
          : 'Chez toi : aucun frais de ce genre depuis un an.',
        m.aveugle ? '' : maj(O.danger(X)),
        "S'il manque quelques euros pour quelques jours, préviens ta banque avant : c'est là qu'elle peut faire un geste."
      ],
      ops: A
        ? NEO.base(m)
            .L.filter((y) =>
              A.L.some((z) =>
                z.id != null ? z.id === y.id : z.date === y.date && Math.abs(z.montant - y.v) < 0.005 && z.libelle === y.o.libelle
              )
            )
            .reverse()
        : [],
      opsVu: 4,
      suites: [
        ["Quand j'étais à découvert ?", vers(c, 'decouvert')],
        ['Mon découvert autorisé ?', vers(c, 'autorise')]
      ].concat(O.suites(c, 'moins', 'risque')),
      n: m.ops.length
    });
  };

  // ton solde un jour à venir, si rien d'autre ne sort que ce qui est prévu
  const jusquAu = (c, le0) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      i = Math.min(T.idx(le0), T.N - 1),
      le = T.date(i),
      G = {paye: {n: 0, v: 0}, sort: {n: 0, v: 0}},
      dit = (d) => 'le ' + b.fj(d) + (d.slice(0, 4) === m.today.slice(0, 4) ? '' : ' ' + d.slice(0, 4)),
      fin = +le.slice(8) === b.dim(le.slice(0, 7));
    let v = m.solde,
      bas = null;
    for (let k = T.auj + 1; k <= i; k++) {
      (T.obl[k] || []).forEach((o) => {
        if (!o) return;
        const g = o.montant < 0 ? G.paye : G.sort;
        g.n++;
        g.v += Math.abs(o.montant);
        v -= o.montant;
      });
      if (v < -0.005 && (!bas || v < bas.v)) bas = {v, d: T.date(k)};
    }
    v = b.r2(v);
    const quand = fin ? 'fin ' + b.fml(le.slice(0, 7)) : dit(le);
    return {
      gros: v,
      court: b.eur(v) + ' ' + quand,
      phrase:
        '<b>Tu aurais ' +
        P(v) +
        ' ' +
        quand +
        '</b> si rien ne sort à part ce qui est prévu : ' +
        [
          G.sort.n ? P(b.r2(G.sort.v)) + (G.sort.n > 1 ? ' à payer en ' + G.sort.n + ' fois' : ' à payer') : 'aucun paiement',
          G.paye.n ? P0(b.r2(G.paye.v)) + (G.paye.n > 1 ? ' de paye en ' + G.paye.n + ' fois' : ' de paye') : ''
        ]
          .filter(Boolean)
          .join(', et ') +
        '.',
      notes: [
        bas ? 'Même comme ça, tu passerais sous zéro en route : ' + P(b.r2(bas.v)) + ' ' + dit(bas.d) + '.' : '',
        'En vivant, compte plutôt ' +
          PX(Math.round(T.Bas[i])) +
          ' à ton rythme actuel' +
          (Math.abs(T.A[i] - T.Bas[i]) < 1 ? '.' : ', ou ' + PX(Math.round(T.A[i])) + ' en tenant tes enveloppes.')
      ],
      ops: [],
      ligne: [T.auj, i],
      suites: [
        ["Et jusqu'à la paye ?", sup(c, 'jeune', {n: 0})],
        [
          'Mon solde ' + quand + ' ?',
          C.comprendre('mon solde ' + (fin ? 'fin ' + b.fml(le.slice(0, 7)) : 'le ' + b.fj(le) + ' ' + le.slice(0, 4)), null, {})
        ]
      ].concat(O.suites(c, 'moins')),
      n: m.ops.length,
      prevu: true
    };
  };
  // « si je ne dépense rien pendant une semaine », « si je dépasse »
  R.jeune = (c) => {
    const b = B(),
      m = M(),
      X = E.ou(),
      F = X.F,
      n = c.sup.n && c.sup.n < F.jours ? c.sup.n : 0;
    if (m.aveugle) return sansSolde(c);
    if (c.sup.le) return jusquAu(c, c.sup.le);
    if (X.q)
      return {
        gros: X.q.v,
        court: 'ça ne suffit pas',
        phrase: '<b>Même sans rien dépenser</b>, ' + b.min1(O.danger(X)),
        notes: [O.vise(X)],
        due: F.list,
        ops: [],
        suites: O.suites(c, 'quoi', 'attend'),
        n: 1,
        prevu: true
      };
    const pj = n ? b.r2(F.reste / (F.jours - n)) : F.reste;
    return {
      gros: pj,
      verdict: 'oui',
      court: n ? b.eur(pj) + ' par jour ensuite' : b.eur(F.reste) + ' à la paye',
      phrase: n
        ? '<b>' +
          P(pj) +
          ' par jour ensuite</b>, au lieu de ' +
          P(F.parJour) +
          ' : ' +
          b.plural(n, 'jour') +
          ' sans rien dépenser, et tes ' +
          b.plural(F.jours - n, 'dernier jour', 'derniers jours') +
          ' avant ta paye respirent.'
        : '<b>Il te resterait ' + P(F.reste) + '</b> le jour de ta paye : tout ce qui doit tomber est déjà retiré.',
      notes: [
        'À ton rythme habituel, ' +
          (n
            ? b.plural(n, 'jour') + ' te ' + (n > 1 ? 'coûtent' : 'coûte') + ' ' + P(X.hab.parJour * n)
            : 'ces jours te coûteraient ' + P(X.hab.parJour * F.jours)) +
          '.'
      ],
      ops: [],
      suites: [['Ma plus longue série', vers(c, 'sans')]].concat(
        n ? [["Et jusqu'à la paye ?", sup(c, 'jeune', {n: 0})]] : [],
        O.suites(c, 'moins', 'jour')
      ),
      n: m.ops.length,
      prevu: true
    };
  };
  R.depasse = (c) => {
    const b = B(),
      m = M(),
      X = E.ou(),
      F = X.F,
      v = c.sup.v || 20,
      ap = F.jours > 1 ? b.r2((F.reste - F.parJour - v) / (F.jours - 1)) : b.r2(F.reste - F.parJour - v);
    if (m.aveugle)
      return sansSolde(c, [
        "Ton budget est un repère, pas une limite de ta banque. Ce qui coûte cher, c'est de passer sous zéro : là, elle prend des frais."
      ]);
    if (X.q)
      return {
        gros: X.q.v,
        court: 'il manque déjà',
        phrase: '<b>Il manque déjà de quoi payer ce qui est prévu :</b> ' + b.min1(O.danger(X)),
        notes: [O.vise(X)],
        due: F.list,
        ops: [],
        suites: O.suites(c, 'quoi', 'attend'),
        n: 1,
        prevu: true
      };
    return {
      gros: ap,
      court: F.jours > 1 && ap > 0 ? b.eur(ap) + ' par jour ensuite' : 'tu passes sous zéro',
      phrase:
        '<b>Rien ne se bloque :</b> ce budget est un repère, pas une limite de ta banque. ' +
        (F.jours < 2
          ? maj(PX(v)) + " de trop aujourd'hui, et tu passes sous zéro la veille de ta paye."
          : ap > 0
            ? maj(PX(v)) + " de trop aujourd'hui, et il te reste " + P(ap) + ' par jour ensuite, au lieu de ' + P(F.parJour) + '.'
            : maj(PX(v)) + " de trop aujourd'hui, et il ne te reste plus rien jusqu'à ta paye."),
      notes: ["Ce qui coûte cher, c'est de passer sous zéro : là, ta banque prend des frais.", maj(O.danger(X))],
      ops: [],
      suites: [
        ['Si je passe sous zéro ?', sup(c, 'rouge')],
        v === 20 ? ['Et 50 € de trop ?', sup(c, 'depasse', {v: 50})] : ['Et 20 € de trop ?', sup(c, 'depasse', {v: 20})]
      ].concat(O.suites(c, 'moins', 'risque')),
      n: m.ops.length,
      prevu: true
    };
  };
  // « est-ce que j'ai payé mon téléphone ? »
  R.regle = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      W = c.sup.W,
      D = E.aPayer(W);
    if (!D)
      return {gros: null, phrase: 'Je ne trouve plus cette somme dans ce qui est prévu.', ops: [], suites: O.suites(c, 'attend'), n: 0};
    if (D.fini) return deja(c, D, W);
    if (D.paye)
      return {
        gros: -D.paye.v,
        court: 'oui',
        phrase: '<b>Oui :</b> ' + e(D.paye.nom) + ', ' + P(-D.paye.v) + ', ' + O.leJour(D.paye.date) + '.',
        notes: [O.prete(D)],
        due: D.rendre ? lignes({L: D.rendre}) : [],
        ops: NEO.base(m).L.filter((y) => D.paye.id && y.id === D.paye.id),
        suites: O.suites(c, 'attend', 'jour'),
        n: 1
      };
    // « ma facture de téléphone » : l'opérateur, puis ce qui porte le même mot (l'assurance du téléphone) se dit à part
    const nomme1 = qui(D.L[0].o),
      autres = D.L.filter((y) => qui(y.o) !== nomme1),
      {i, o} = D.L.filter((y) => qui(y.o) === nomme1).sort((y, z) => y.i - z.i)[0],
      aussi = autres.length
        ? 'Sous le même mot, je vois aussi ' +
          e(qui(autres[0].o)) +
          ' : ' +
          PX(Math.abs(autres[0].o.montant)) +
          ' ' +
          le(T.date(autres[0].i)) +
          '.'
        : '',
      d = T.date(i),
      v = Math.abs(o.montant),
      note = 'Tu viens de la payer ? Touche la ligne en dessous : tu me dis comment, et je recalcule tout.';
    if (o.type === 'dette') {
      const k = m.dettes.list.find((y) => y.nom === qui(o));
      return {
        gros: k ? k.reste : v,
        court: 'pas encore tout',
        phrase:
          '<b>Pas encore.</b> ' +
          (k && k.rendu
            ? 'Tu as rendu ' + PX(k.rendu) + ' à ' + e(k.nom) + ', et il reste ' + PX(k.reste)
            : 'Tu dois encore ' + PX(k ? k.reste : v) + ' à ' + e(qui(o))) +
          '. Prochain versement : ' +
          PX(v) +
          ' ' +
          le(d) +
          '.',
        notes: [note],
        due: lignes(D),
        ops: [],
        suites: [
          ['La payer maintenant ?', sup(c, 'avance', {W})],
          ['Mes dettes', vers(c, 'dettes')]
        ].concat(O.suites(c, 'attend')),
        n: D.L.length,
        prevu: true
      };
    }
    // un prélèvement de chaque mois : le dernier passé, puis le prochain
    // le même abonnement par son nom d'abord ; à noms égaux, par son prix, puis par son jour
    const loin = (y) => Math.abs(b.n(y.montant) - v),
      jourE = (y) => Math.abs(+String(y.dernier || '').slice(8) - +d.slice(8)) || 0,
      porte = (y, L) => L.every((w) => (' ' + NEO.plat(y.nom) + ' ').includes(' ' + w.replace(/s$/, ''))),
      actifs = o.type === 'echeance' ? [] : window.BUDGET_PLUS4_API.abonnements(m).actifs,
      memes = actifs.filter((y) => porte(y, D.mots)),
      A =
        (memes.length ? memes : actifs.filter((y) => porte(y, mots(nomme(o.label)).slice(0, 1)))).sort(
          (y, z) => loin(y) - loin(z) || jourE(y) - jourE(z)
        )[0] || null,
      der =
        A && A.ops && A.ops.length
          ? A.ops
              .slice()
              .sort((y, z) => (y.date < z.date ? -1 : 1))
              .pop()
          : null,
      L = der ? NEO.base(m).L.filter((y) => A.ops.includes(y.o)) : [],
      V = o.type === 'echeance' ? lies(D.mots).verse : [],
      ceMois = d.slice(0, 7) === m.cur;
    // prévue, pas vue passer, et ta banque se tait : ni oui ni non
    if (m.vieux && o.retard)
      return {
        gros: v,
        court: 'je ne sais pas',
        phrase:
          '<b>Je ne sais pas.</b> ' +
          maj(PX(v)) +
          ' étaient prévus ' +
          le(o.prevu || d) +
          ', et ' +
          m.muet +
          '.' +
          (V.length
            ? ' Tu avais déjà versé ' + PX(-b.sum(V, (y) => y.montant)) + (V.length === 1 ? ', ' + O.leJour(V[0].date) : '') + '.'
            : der
              ? ' Le dernier que je vois : ' + P(-der.montant) + ' ' + le(der.date) + '.'
              : ''),
        notes: ["Regarde dans ton appli. Si c'est parti, touche la ligne en dessous : tu me dis comment, et je recalcule tout."],
        due: lignes(D),
        ops: L.slice().reverse(),
        opsVu: 3,
        suites: [['Et si je ne paie pas ?', sup(c, 'impaye', {W})]].concat(O.suites(c, 'attend')),
        n: Math.max(1, L.length),
        prevu: true,
        muet: 1
      };
    return {
      gros: der ? -der.montant : v,
      court: der && !ceMois ? 'oui' : V.length ? 'pas encore tout' : 'pas encore',
      phrase:
        der && !ceMois
          ? '<b>Oui, pour ' +
            b.fml(der.date.slice(0, 7)).split(' ')[0] +
            ' :</b> ' +
            P(-der.montant) +
            ' ' +
            le(der.date) +
            '. Le prochain : ' +
            PX(v) +
            ' ' +
            le(d) +
            '.'
          : '<b>Pas encore' +
            (V.length ? ' tout' : '') +
            ' :</b> ' +
            PX(v) +
            (o.retard ? ' attendus depuis ' + le(o.prevu || d) : ' ' + (d === m.today ? "aujourd'hui" : le(d))) +
            '.' +
            (V.length
              ? ' Tu as déjà versé ' + PX(-b.sum(V, (y) => y.montant)) + (V.length === 1 ? ', ' + O.leJour(V[0].date) : '') + '.'
              : der
                ? ' Le dernier : ' + P(-der.montant) + ' ' + le(der.date) + '.'
                : ''),
      notes: [der && !ceMois ? '' : note, aussi],
      due: lignes(D),
      ops: L.slice().reverse(),
      opsVu: 3,
      suites: [['Et si je ne paie pas ?', sup(c, 'impaye', {W})]].concat(O.suites(c, 'attend', 'jour')),
      n: Math.max(1, L.length),
      prevu: true
    };
  };

  // « si je prends Netflix » : ce n'est pas un achat, c'est chaque mois
  R.abo = (c) => {
    const b = B(),
      m = M(),
      W = String(c.sup.nom || ''),
      flou = /^(?:abonn|salle|gym|fitness$|mutuelle|fibre|box|vpn)/.test(W),
      X = C.entites(' ' + (/^(?:salle|gym|fitness$)/.test(W) ? 'basic fit' : W) + ' ', m, false)
        .E.filter((y) => y.t === 'march' && !y.corrige)
        .slice(0, 1),
      L = X.length ? C.filtrer(vers(c, 'depense', {ents: X}), null).filter((y) => y.v < 0) : [],
      der = L[L.length - 1],
      pris = der ? b.r2(b.median(L.slice(-6).map((y) => -y.v))) : 0,
      et = (v) => C.comprendre('et si je dépense ' + String(v).replace('.', ',') + ' € de plus par mois', null, {}),
      nom = flou ? '' : X.length ? C.nomEnt(X[0]) : W.replace(/^./, (y) => y.toUpperCase());
    return {
      gros: pris ? b.r2(pris * 12) : null,
      court: pris ? b.eur(pris * 12) + ' par an' : 'ça revient chaque mois',
      phrase:
        '<b>Un abonnement revient chaque mois</b>' +
        (pris
          ? ' : à ' + P(pris) + ', ' + (nom ? e(nom) + ' ferait ' : 'ça ferait ') + '<b>' + P(pris * 12) + ' par an</b>.'
          : ". Dis-moi son prix, et je te montre ce qu'il change, mois par mois."),
      notes: [
        der
          ? 'Tu y étais déjà : ' +
            b.plural(L.length, 'paiement') +
            ' chez ' +
            e(C.nomEnt(X[0])) +
            ', le dernier ' +
            O.leJour(der.date) +
            '.'
          : '',
        'Tes contrats prennent déjà ' +
          P(
            b.sum(
              m.rec.filter((y) => y.montant > 0),
              (y) => y.montant
            )
          ) +
          ' par mois.',
        "Avant de dire oui : l'engagement, le prix après la promotion, et comment on l'arrête."
      ],
      ops: L.slice().reverse(),
      opsVu: 3,
      suites: (pris ? [pris] : [])
        .concat([10, 15, 25].filter((v) => !pris || Math.abs(v - pris) > 3))
        .slice(0, 3)
        .map((v) => [(v % 1 ? b.eur(v) : b.eur0(v)) + ' par mois ?', et(v)])
        .concat([['Mes abonnements', vers(c, 'abos')]]),
      n: L.length,
      prevu: true
    };
  };

  // une supposition que personne n'a su lire : le montant ne se devine pas, le reste se calcule
  R.flou = (c) => {
    const et = (t) => C.comprendre(t, null, {});
    return {
      gros: null,
      court: 'dis-moi combien',
      phrase: '<b>Dis-moi ce que ça changerait pour ton argent</b>, et je calcule la suite, mois par mois.',
      notes: ["Le montant, je ne le devine pas. Un ordre de grandeur suffit : par mois, ou d'un seul coup."],
      ops: [],
      suites: [
        ['100 € de plus à payer par mois', et('et si je dépense 100 € de plus par mois')],
        ['100 € de plus qui rentrent', et('et si je gagne 100 € de plus par mois')],
        ['500 € à sortir', vers(c, 'acheter', {prix: 500})]
      ].filter((x) => x[1]),
      n: 0
    };
  };
  R.grave = (c) => ({
    gros: null,
    court: "ce n'est pas une question de chiffres",
    phrase: "<b>Ça, ce n'est pas une question de chiffres.</b> Si ça te travaille, parles-en à quelqu'un de confiance.",
    notes: ["Et si une partie de l'inquiétude, c'est l'argent, dis-moi ce qui changerait : je calcule le reste."],
    ops: [],
    suites: O.suites(c, 'attend', 'jour'),
    n: 0
  });
  // en tout dernier, quand toutes les autres lectures ont échoué
  function secours(n, q) {
    if (!NEO.T || !M() || !HYPO.test(n) || / \d+(?:\.\d+)? euros /.test(n)) return null;
    return cadre({
      q,
      s0: n,
      sup: {t: 'flou'},
      agent: "Je sais compter ce que ça change, pas le deviner : Claude peut t'aider à l'estimer."
    });
  }
  const HYPO =
    / (?:si|imagine que|imaginons que|admettons que|supposons que|suppose que|mettons que) (?=(?:je|j|on|ma|mon|mes|la|le|l|les|il|elle|y|un|une|c) )/;
  C.REP.suppose = (c) => (R[c.sup && c.sup.t] || R.rouge)(c);

  /* ---------- 5. se nommer, et changer un morceau du bout du doigt ---------- */
  const NOMS = {
      impaye: 'Et si tu ne paies pas',
      decale: 'Et si tu décales',
      avance: 'Et si tu paies maintenant',
      retard: 'Et si ta paye est en retard',
      malade: 'Arrêt maladie',
      travail: 'Accident du travail',
      panne: 'Voiture en panne',
      accident: 'Accident de voiture',
      mobile: 'Téléphone cassé ou perdu',
      amende: 'Une amende',
      banque: 'Changer de banque',
      credit: 'Prendre un crédit',
      logis: 'Déménager',
      rouge: 'Être à découvert',
      jeune: 'Ne rien dépenser',
      depasse: 'Dépasser ton budget',
      regle: 'Déjà payé ?',
      abo: 'Prendre un abonnement',
      flou: 'Et si',
      grave: 'Et si'
    },
    AUTRES = ['retard', 'malade', 'panne', 'rouge', 'banque'];
  const compris = (c) => {
    const s = c.sup || {t: 'rouge'},
      L = [{r: 'm', nom: s.ann ? 'Et si tu annules' : NOMS[s.t] || 'Et si'}],
      D = s.W && E.aPayer(s.W);
    if (s.W) L.push({r: 'fixe', nom: maj(D && D.L ? qui(D.L[0].o) : D && D.paye ? D.paye.nom : D && D.fini ? D.fini.nom : s.W)});
    if (s.tous) L.push({r: 'fixe', nom: s.tous === 'dettes' ? 'Tes dettes' : 'Tes prélèvements'});
    if (s.le)
      L.push({r: 'n', nom: "jusqu'au " + B().fj(s.le) + (s.le.slice(0, 4) === M().today.slice(0, 4) ? '' : ' ' + s.le.slice(0, 4))});
    else if (s.n != null) L.push({r: 'n', nom: nomJours(s.n)});
    if (s.v != null) L.push({r: 'n', nom: B().eur0(s.v)});
    if (s.nom && MARQUE.test(s.nom)) L.push({r: 'fixe', nom: maj(s.nom)});
    if (s.t === 'logis') {
      const S0 = B().simDefaut(M());
      L.push({r: 'lo', nom: B().eur0(s.loyer || S0.loyer) + ' de loyer'});
      L.push({r: 'la', nom: s.a ? (s.a === s.b ? B().fml(s.a) : B().fml(s.a) + ' à ' + B().fml(s.b)) : 'dès que ça passe'});
    }
    return L;
  };
  NEO.suppose = {
    lire,
    secours,
    compris,
    nom: (c) =>
      compris(c)
        .map((x) => x.nom)
        .join(' · '),
    choix: (c, x) => {
      const s = c.sup || {},
        met = (o) => vers(c, 'suppose', {sup: Object.assign({}, s, o)});
      if (x.r === 'n' && s.le) {
        const F = [0, 1, 2, 5, 11].map((k) => {
          let q = M().cur;
          for (let i = 0; i < k; i++) q = B().nextM(q);
          return q + '-' + String(B().dim(q)).padStart(2, '0');
        });
        return (s.t === 'jeune' ? [["Jusqu'à ta paye", sup(c, 'jeune', {n: 0}), false]] : []).concat(
          F.filter((d) => d > M().today).map((d) => ['Fin ' + B().fml(d.slice(0, 7)), met({le: d}), s.le === d])
        );
      }
      if (x.r === 'n')
        return s.v != null
          ? [10, 20, 50, 100].map((v) => [B().eur0(v), met({v}), s.v === v])
          : (s.t === 'jeune' ? [1, 2, 3, 7, 0] : s.t === 'retard' ? [2, 3, 7, 14] : [3, 5, 10, 21, 30]).map((n) => [
              nomJours(n),
              met({n}),
              s.n === n
            ]);
      if (x.r === 'lo') {
        // le loyer que tes calculs attendent, au milieu de montants ronds
        const v0 = B().simDefaut(M()).loyer;
        return Array.from(new Set([200, 400, 600, 800, v0, s.loyer || v0]))
          .filter((v) => v > 0)
          .sort((p, y) => p - y)
          .map((v) => [B().eur0(v), met({loyer: v}), (s.loyer || v0) === v]);
      }
      if (x.r === 'la') {
        const S0 = B().simDefaut(M()),
          n1 = B().nextM(M().cur),
          an = +M().cur.slice(0, 4),
          Q = Array.from(
            new Set([n1, S0.depart, an + 1 + '-09', an + 2 + '-01', an + 2 + '-09'].filter((y) => /^\d{4}-\d\d$/.test(y) && y >= n1))
          ).sort();
        return [['Dès que ça passe', met({a: null, b: null, ton: 'peux'}), !s.a]].concat(
          Q.map((y) => [B().fml(y), met({a: y, b: y, ton: 'peux'}), s.a === y && s.b === y])
        );
      }
      if (x.r !== 'm') return [];
      if (s.W)
        return [
          ['Déjà payé ?', sup(c, 'regle', {W: s.W}), s.t === 'regle'],
          ['Si je ne paie pas', sup(c, 'impaye', {W: s.W}), s.t === 'impaye'],
          ['Si je décale', sup(c, 'decale', {W: s.W}), s.t === 'decale'],
          ['Si je paie maintenant', sup(c, 'avance', {W: s.W}), s.t === 'avance']
        ];
      return AUTRES.map((t) => [NOMS[t], sup(c, t, t === 'retard' ? {n: 7} : t === 'malade' ? {n: 10} : {}), s.t === t]);
    },
    types: Object.keys(NOMS)
  };
})();
