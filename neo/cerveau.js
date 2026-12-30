'use strict';
/* Le cerveau : comprend une question en français et y répond avec tes vrais chiffres, sur ton appareil, sans réseau.
   comprendre(question, cadre précédent) → cadre {m: mesure, per: [périodes], ents: [entités], min, max, wd, prix, par, txt…}
   repondre(cadre) → {phrase, notes, cles, graph, ops, suites, source}
   Une seule règle de compte : celle du moteur (NEO.bilan = M.stat). Ce qu'il ne comprend pas, il le dit. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    plat = NEO.plat;
  const NMOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'],
    // « à la fin du mois de janvier », « au début du mois de mars » : fin janvier, début mars
    BOUT_DU_MOIS = new RegExp(
      '( jusqu a| d ici a)? (?:(?:au|a la|a|la|le) )?(fin|debut|milieu) (?:(?:du|de) )?(?:mois )?(?:de |d )?(' + NMOIS.join('|') + ')(?= )',
      'g'
    ),
    // « de début octobre à fin novembre » : une seule période, pas deux à comparer
    DE_BOUT_A_BOUT = new RegExp(
      ' (?:de|du|depuis|entre) (?:la )?(debut|mi|fin) (' +
        NMOIS.join('|') +
        ')( 20\\d\\d)?(?: (?:a|au|et|jusqu|jusqu a))?(?: la)? (debut|mi|fin) (' +
        NMOIS.join('|') +
        ')( 20\\d\\d)?(?= )',
      'g'
    ),
    deBoutABout = (m, x, m1, y1, z, m2, y2) =>
      x === 'debut' && z === 'fin'
        ? m1 === m2
          ? ' en ' + m1 + (y1 || y2 || '')
          : ' de ' + m1 + (y1 || '') + ' a ' + m2 + (y2 || '')
        : ' du ' +
          {debut: '1er', mi: 11, fin: 21}[x] +
          ' ' +
          m1 +
          (y1 || '') +
          ' au ' +
          {debut: 10, mi: 20, fin: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][NMOIS.indexOf(m2)]}[z] +
          ' ' +
          m2 +
          (y2 || ''),
    ABR = {janv: 0, jan: 0, fevr: 1, fev: 1, avr: 3, juil: 6, sept: 8, sep: 8, oct: 9, nov: 10, dec: 11},
    NJ = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const RM =
      '(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|janv|jan|fevr|fev|avr|juil|sept|sep|oct|nov|dec)',
    RY = '(20[2-3]\\d)',
    im = (w) => (ABR[w] != null ? ABR[w] : NMOIS.indexOf(w)),
    p2 = (n) => String(n).padStart(2, '0');
  const NB = {
    un: 1,
    une: 1,
    deux: 2,
    trois: 3,
    quatre: 4,
    cinq: 5,
    six: 6,
    sept: 7,
    huit: 8,
    neuf: 9,
    dix: 10,
    onze: 11,
    douze: 12,
    quinze: 15,
    vingt: 20,
    trente: 30,
    quarante: 40,
    cinquante: 50,
    soixante: 60,
    cent: 100,
    mille: 1000
  };
  const SMS = {
    cb: 'combien',
    cmb: 'combien',
    cbn: 'combien',
    cbien: 'combien',
    combi: 'combien',
    jai: 'j ai',
    g: 'j ai',
    jav: 'j ai',
    koi: 'quoi',
    kel: 'quel',
    kels: 'quels',
    pk: 'pourquoi',
    pq: 'pourquoi',
    pkoi: 'pourquoi',
    prkoi: 'pourquoi',
    pourkoi: 'pourquoi',
    qd: 'quand',
    kan: 'quand',
    kand: 'quand',
    ajd: 'aujourd hui',
    ajrd: 'aujourd hui',
    auj: 'aujourd hui',
    mtn: 'maintenant',
    tt: 'tout',
    ds: 'dans',
    we: 'week end',
    wk: 'week end',
    weekend: 'week end',
    weekends: 'week end',
    dps: 'depuis',
    depuit: 'depuis',
    bcp: 'beaucoup',
    moi: 'mois',
    eur: 'euros',
    euro: 'euros',
    balles: 'euros',
    balle: 'euros',
    ya: 'il y a',
    yavait: 'il y avait',
    dernie: 'dernier',
    vir: 'virement',
    desc: 'decembre',
    rest: 'reste',
    tjr: 'toujours',
    tjrs: 'toujours',
    tjs: 'toujours',
    toujour: 'toujours',
    jamai: 'jamais',
    jsuis: 'je suis',
    jsui: 'je suis',
    chuis: 'je suis',
    chui: 'je suis',
    jpeux: 'je peux',
    jpeut: 'je peux',
    jpourrai: 'je pourrais',
    jpourrais: 'je pourrais',
    jdoit: 'je dois',
    jdevrai: 'je devrais',
    jdevrais: 'je devrais',
    jveut: 'je veux',
    jvoudrai: 'je voudrais',
    jvoudrais: 'je voudrais',
    jprends: 'je prends',
    jprend: 'je prends',
    jviens: 'je viens',
    jvien: 'je viens',
    jmets: 'je mets',
    jmet: 'je mets',
    jfait: 'je fais',
    jvois: 'je vois',
    jcomprends: 'je comprends',
    jcomprend: 'je comprends',
    jcrois: 'je crois',
    jpense: 'je pense',
    jcherche: 'je cherche',
    jtrouve: 'je trouve',
    jreste: 'je reste',
    jperds: 'je perds',
    jrembourse: 'je rembourse',
    jrecois: 'je recois',
    jsors: 'je sors',
    jtiens: 'je tiens',
    jclaque: 'je claque',
    jmange: 'je mange',
    jroule: 'je roule',
    jfume: 'je fume',
    jcommande: 'je commande',
    jgarde: 'je garde',
    jpasse: 'je passe',
    jdemande: 'je demande',
    kest: 'qu est',
    keske: 'qu est ce que',
    kesque: 'qu est ce que',
    keskil: 'qu est ce qu il',
    keskon: 'qu est ce qu on',
    ke: 'que',
    ki: 'qui',
    kelle: 'quelle',
    kelles: 'quelles',
    koman: 'comment',
    koment: 'comment',
    coment: 'comment',
    commen: 'comment',
    pourqoi: 'pourquoi',
    pourquois: 'pourquoi',
    porkoi: 'pourquoi',
    jpe: 'je peux',
    jpeu: 'je peux',
    jdois: 'je dois',
    jdoi: 'je dois',
    jfais: 'je fais',
    jvais: 'je vais',
    jvai: 'je vais',
    jveux: 'je veux',
    jveu: 'je veux',
    jsais: 'je sais',
    jsai: 'je sais',
    jarrive: 'j arrive',
    jgagne: 'je gagne',
    jtouche: 'je touche',
    jdepense: 'je depense',
    jpaye: 'je paye',
    jpaie: 'je paie',
    dla: 'de la',
    dlargent: 'de l argent',
    avc: 'avec',
    pdt: 'pendant',
    vrmt: 'vraiment',
    qqch: 'quelque chose',
    bjr: 'bonjour',
    bsr: 'bonsoir',
    slt: 'salut',
    cv: 'ca va',
    argen: 'argent',
    arjen: 'argent',
    arjent: 'argent',
    conbien: 'combien',
    combient: 'combien',
    combin: 'combien',
    konbien: 'combien',
    kombien: 'combien',
    kombi: 'combien'
  };

  // l'apostrophe oubliée : « lannée », « jaurai », « dargent ». Seulement devant ces mots-là, et jamais quand le mot collé existe déjà (« dans », « mont », « tes »)
  const COLLES = {
    j: 'aurai aurais avais aurait etais aime aimerais aimerai arrete arretais arreterai arriverai arriverais achete acheterai acheterais achetais attends ecris economise economisais economiserais envoie envoyais espere essaie essaye oublie habite utilise epargne irai irais evite y en',
    l: 'annee an heure argent assurance abonnement abonnements achat anniversaire hiver ete essence electricite ecole epargne embauche employeur entreprise appart appartement agent appli application autre addition amende hotel hopital impot inflation ordi ordinateur essentiel enveloppe operation operateur ensemble ecart envoi avion avenir aide apl internet inscription interet internat argent argents',
    d: 'argent essence aide aides achat achats abonnement abonnements assurance avoir etre ici habitude hier avril aout octobre un autre autres electricite eau impot impots activite apl arreter acheter aller envoyer alcool accord embauche emploi especes euros heures economies economie economiser avance epargne',
    m: 'aider envoie avait avais acheter offrir etais inquiete arrive arriver abonner endetter en a aura aurait',
    t: 'avais aurais as',
    s: 'est arrete appelle en il',
    n: 'ai est avais y ont aurai etait etais arrive arrete a',
    c: 'est etait',
    qu: 'il on un une ils avec en',
    jusqu: 'a au aux en ici'
  };
  const DEJA_MOTS = /^(?:dan|ten|men|sen|tas|ma|na|sil|dune|lan|cest|deau|lete)$/;
  Object.keys(COLLES).forEach((p) =>
    COLLES[p].split(' ').forEach((w) => {
      if (!SMS[p + w] && !DEJA_MOTS.test(p + w)) SMS[p + w] = p + ' ' + w;
    })
  );
  Object.assign(SMS, {
    cest: 'c est',
    lannees: 'l annee',
    nest: 'n est',
    yen: 'il y en',
    ya: 'il y a',
    aujourdhui: 'aujourd hui',
    quelquun: 'quelqu un'
  });

  /* ---------- 1. une phrase propre ---------- */
  // les fautes d'accord qui changent le mot lu : « je doit », « je peut », « tout les midi », « j'ai regarder »
  const VERBES_ER =
      '(?:depens|pay|achet|cout|donn|gagn|touch|envoy|economis|rembours|pret|regard|all|arriv|pass|mang|trouv|compt|calcul|verifi|not|demand|oubli|command|retir|depos|chang|arret|augment|baiss|diminu|depass|laiss|rest|tomb|mont|rentr|claqu|cram|grill|lach|vers|transfer|factur|prelev|debit|credit|ajout|enlev|supprim|annul|resili|utilis|consomm|fum|jou|habit|voyag|empreint|emprunt)',
    // « se soir », « sa me coûte », « ses quoi » : le mot d'à côté dit lequel tu voulais
    CE_QUI =
      '(?:soir|matin|midi|mois|week end|moment|trimestre|semestre|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|jour|truc|machin|prelevement|paiement|virement|montant|chiffre|total|solde|compte|contrat|forfait|prix|qui|que|qu)',
    VERBE_CA =
      '(?:me|m|te|t|nous|fait|fera|ferait|passe|passera|passerait|coute|coutera|couterait|sert|marche|va|y est|change|changera|tient|tiendra|rapporte|rapportera|donne|vaut|depend|reste|part|tombe|vient|represente|suffit|suffira|baisse|monte|augmente|ne|n|veut|peut|doit|a|aide|existe|compte)',
    CEST_QUOI =
      '(?:quoi|quand|combien|qui|ou|ouu|pour|normal|bon|cher|trop|bien|vrai|sur|mon|ma|mes|le|la|les|un|une|bientot|preleve|prelever|paye|payer|deja|possible|grave|jouable)',
    ORTHO = [
      [new RegExp(' se (?=' + CE_QUI + ' )', 'g'), ' ce '],
      [new RegExp(' sa (?=' + VERBE_CA + ' )', 'g'), ' ca '],
      [/ (comme|avec|pour|quoi|et|tout|avant|apres|sans) sa $/, ' $1 ca '],
      [
        new RegExp('^ (?:(et|mais|bon|donc) )?(?:ses|ces|sais|sait|set) (?=' + CEST_QUOI + ' )'),
        (m, a) => ' ' + (a ? a + ' ' : '') + 'c est '
      ],
      [new RegExp(' c (?=(?:pas|' + CEST_QUOI.slice(3) + ' )', 'g'), ' c est '],
      [/ c est ou (?=(?:que|qu) )/g, ' c est ouu '],
      [
        / qu(avant|apres|hier|aujourdhui|aujourd|ici|ailleurs|ensuite|entre) /g,
        (m, a) => ' qu ' + (a === 'aujourdhui' ? 'aujourd hui' : a) + ' '
      ],
      [
        /^ ou (?=(?:est|sont|passe|passent|part|partent|va|vont|en (?:est|sont|suis|es)|c est qu[ei]?|ca (?:part|passe)|(?:je|j|on) (?:(?:ai|a) )?(?:depens|claqu|cram|perd|gaspill|grill|en suis)[a-z]*) )/,
        ' ouu '
      ],
      [/ sil (?=(?:me|te|y|faut|vous|nous|en|est|va|reste|ne|n|te) )/g, ' s il '],
      [/ lan (?=(?:prochain|dernier|passe|d apres) )/g, ' l an '],
      [/^ tes (?=(?:sur|certain|serieux|pret|la|fini|ouu|bete|dispo|nul|bon|fort) )/, ' t es '],
      [/^ tas (?=(?:vu|pris|compte|note|oublie|mis|fait|calcule|pas|bien|recu|trouve|deja) )/, ' t as '],
      [/ qu est (ke|que|qui) /g, (m, a) => ' qu est ce ' + (a === 'ke' ? 'que' : a) + ' '],
      [new RegExp(' etre ((?:(?:deja|bien|encore|tout) )*)(' + VERBES_ER + 'e)r(?= )', 'g'), ' etre $1$2'],
      [/ (je|j) (ne |n )?(?:doit|doi) /g, ' je $2dois '],
      [/ tu (ne |n )?(?:doit|doi) /g, ' tu $1dois '],
      [/ (je|tu) (ne |n )?(?:peut|peu|peus) /g, ' $1 $2peux '],
      [/ (je|tu) (ne |n )?(?:veut|veu|veus) /g, ' $1 $2veux '],
      [/ (je|tu) (ne |n )?(?:sait|sai) /g, ' $1 $2sais '],
      [/ je (ne |n )?fait /g, ' je $1fais '],
      [
        / je (ne |n )?(fini|reuss?i|choisi|grandi|parti|sorti|dorm) (?=(?:a|de|quand|combien|en|le|la|ou|pas|bien|mal|mon|ma|mes) )/g,
        ' je $1$2s '
      ],
      [/ tu (ne |n )?fait /g, ' tu $1fais '],
      [/ je sort /g, ' je sors '],
      [/ (?:frais|depenses?|couts?) fixes? /g, ' charges fixes '],
      [/ (\d+) (dernier|derniere) /g, ' $1 $2s '],
      [/ (\d+ dernieres) (depense|operation|course|sortie|paye) /g, ' $1 $2s '],
      [/ (\d+ derniers) (achat|paiement|mois|virement|retrait|plein) /g, (m, a, b) => ' ' + a + ' ' + b.replace(/s$/, '') + 's '],
      [new RegExp(' ma (' + VERBES_ER + 'e)r(?= )', 'g'), ' m a $1'],
      // « le voyage est entièrement payer ? », « c'est quand que ça a été rembourser ? »
      [
        new RegExp(
          ' (c )?(est|sont|ete|etait|etaient)((?: (?:deja|trop|bien|pas|jamais|tout|toute|encore|entierement|completement|totalement|enfin|vraiment|toujours))*) (' +
            VERBES_ER +
            'e)r(?= )',
          'g'
        ),
        (m, c, a, b, d) => (c ? m : ' ' + a + b + ' ' + d)
      ],
      [/ (j en suis|on en est|j en etais|on va|ca va) ou $/, ' $1 ouu '],
      [/ ma (pris|mis|fait|dit|rendu|preleve|pique|coute|donne|verse|vire|envoye|rembourse|prete) /g, ' m a $1 '],
      [/ tout les /g, ' tous les '],
      // « la semaine pro », « le mois pro » : prochain
      [/ (semaine|annee|fois) pro (?!max)/g, ' $1 prochaine '],
      [/ (mois|week end) pro (?!max)/g, ' $1 prochain '],
      // « j'avais dépensé combien en novembre ? » : la même question que « j'ai dépensé » ; à Noël, c'est celui d'avant
      [
        /^(?=.* j avais (?:depense|paye|claque|achete|debourse|crame) )(.* )(noel|reveillon|nouvel an) (?!de l annee|dernier|passe|\d)/,
        '$1$2 de l annee derniere '
      ],
      // (« et si j'avais acheté… » n'est pas arrivé : la phrase reste comme elle est)
      [/ (si )?j avais (depense|paye|claque|achete|debourse|crame) /g, (m, si, v) => (si ? m : ' j ai ' + v + ' ')],
      // « noël dernier » : celui d'il y a un an, pas la dernière fois
      [/ (noel|reveillon|nouvel an) (?:dernier|passe) /g, ' $1 de l annee derniere '],
      [/ toute les /g, ' toutes les '],
      [/ (tous les|chaque) (midi|matin|soir) /g, (m, a, b) => ' ' + a + ' ' + b + (a === 'chaque' ? '' : 's') + ' '],
      // « je devrai gagner combien ? » : ce qui serait normal, pas une promesse
      [/ je devrai (gagner|toucher|recevoir|avoir|etre paye) /g, ' je devrais $1 '],
      [
        new RegExp(
          ' (j ai|ai je|tu as|t as|as tu|il a|elle a|on a|nous avons|vous avez|ils ont|elles ont|m a|t a|m ont|l a|l ai|m as|l as|je suis|tu es|j etais|m avez)((?: (?:deja|trop|bien|pas|jamais|tout|beaucoup|encore|rien|plus|assez|vraiment|autant|mal|mieux))*) (' +
            VERBES_ER +
            'e)r(?= )',
          'g'
        ),
        ' $1$2 $3'
      ],
      // « quand est-ce que je… », « c'est quand que je… » : la même question que « quand je… »
      [/ (quand|combien|comment|pourquoi|ouu?) est ce (?:que |qu )/g, (m, a) => ' ' + (a === 'ou' ? 'ouu' : a) + ' '],
      [/ c est (quand|combien|ouu|pourquoi) (?:que |qu )/g, ' $1 ']
    ],
    orthographe = (s) => ORTHO.reduce((t, [re, par]) => t.replace(re, par), s);
  /* « vingt-cinq euros », « soixante et onze », « mille deux cents » : un nombre écrit en plusieurs mots est un seul nombre,
     lu comme dans la dictée (moteur/saisie.js). « douze euros cinquante » aussi. Un mot seul, sans euros, reste un mot. */
  const MOT_NB =
      '(?:une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|cents?|mille)',
    SUITE_NB = new RegExp('(^|[^a-z0-9])(' + MOT_NB + '(?:(?:[ -]+et)?[ -]+' + MOT_NB + ')+)(?![a-z0-9])', 'g'),
    SEUL_NB = new RegExp('(^|[^a-z0-9])(' + MOT_NB + ')(?= (?:euros?|balles)(?![a-z]))', 'g'),
    BOUT_NB = new RegExp('( (?:euros?|balles) )(' + MOT_NB + ')(?= (?:de|d|en|chez|a|au|pour|hier|ce|et|le|la|aujourd)[^a-z]| *$)', 'g'),
    lu = (w) => (window.SAISIE ? window.SAISIE.enLettres(w, 0) : null);
  function nombres(s) {
    if (!/euro|balles|vingt|trente|quarante|cinquante|soixante|cent|mille|dix|quatre/.test(s)) return s;
    return s
      .replace(SUITE_NB, (m, a, x) => {
        const W = x.split(/[ -]+/),
          L = [];
        while (W.length) {
          const y = lu(W);
          L.push(y && y.n > 1 ? String(y.v) : W[0]);
          W.splice(0, y && y.n > 1 ? y.n : 1);
        }
        return a + L.join(' ');
      })
      .replace(SEUL_NB, (m, a, x) => (lu([x]) ? a + lu([x]).v : m))
      .replace(BOUT_NB, (m, a, x) => (lu([x]) && lu([x]).v >= 10 && lu([x]).v < 100 ? a + lu([x]).v : m));
  }
  function norm(q) {
    let s =
      ' ' +
      String(q || '')
        .toLowerCase()
        .replace(/où/g, ' ouu ') +
      ' ';
    s = nombres(
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/œ/g, 'oe')
        .replace(/[\u00a0\u202f]/g, ' ')
    );
    s = s
      .replace(/(^|[^\d])(20\d\d)-(\d\d)-(\d\d)(?!\d)/g, '$1 @$2x$3x$4 ')
      .replace(
        /(^|[^\d])(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/g,
        (m, a, d, mo, y) => a + ' @' + (y.length === 2 ? '20' + y : y) + 'x' + p2(mo) + 'x' + p2(d) + ' '
      )
      .replace(/(^|[^\d])(\d{1,2})\/(20\d\d)(?!\d)/g, (m, a, mo, y) => a + ' ' + (NMOIS[+mo - 1] || '') + ' ' + y + ' ')
      .replace(/(^|[^\d])(\d{1,2})\/(\d{1,2})(?!\d)/g, (m, a, d, mo) => (NMOIS[+mo - 1] ? a + ' ' + +d + ' ' + NMOIS[+mo - 1] + ' ' : m));
    s = s
      .replace(/(^|[^\d.,])(\d{1,3}) (\d{3})(?!\d)/g, '$1$2$3')
      .replace(/(\d+),(\d{1,2})(?!\d)/g, '$1.$2')
      .replace(/(\d+) ?(?:€|euros?\b|balles\b|e(?=\d)) ?(\d{2})(?!\d)/g, '$1.$2 euros')
      .replace(/(\d+(?:\.\d+)?) ?k(?: ?€| ?euros?)?(?![a-z])/g, (m, a) => Math.round(+a * 1000) + ' euros ')
      .replace(/€/g, ' euros ')
      .replace(/(\d)([a-z])/g, (m, a, b) => (b === 'e' && /1er|\de /.test(m) ? m : b === 'x' ? m : a + ' ' + b))
      .replace(/1 er\b/g, '1er')
      .replace(/>=?/g, ' plus de ')
      .replace(/<=?/g, ' moins de ');
    s = s
      .replace(/[^a-z0-9.@]+/g, ' ')
      .replace(/\.(?!\d)|(^|[^\d])\./g, '$1 ')
      .replace(/ (mac|mc) ?do(nalds?)?( s)? /g, ' mcdonald s ')
      .replace(
        / (iphone|ipad|ps|playstation|galaxy|switch|gta|airpods|fifa|xbox|pixel) (\d{1,2})(?= (?!euros?|fois|mois|jours?))/g,
        ' $1$2'
      ) // « ps 5 », « iphone 15 » : un modèle, pas un prix
      .replace(/ week ?ends? /g, ' week end ')
      .replace(/ quelqu un /g, ' quelqu un ');
    let W = s
      .trim()
      .split(' ')
      .map((w, i, L) =>
        w === 'cb' && /^(par|en|ma|carte|paiement|paiements)$/.test(L[i - 1] || '')
          ? 'carte'
          : w === 'moi' && !/^(ce|le|du|par|au|chaque|mes|ces|dernier|\d+)$/.test(L[i - 1] || '')
            ? w
            : SMS[w] || w
      )
      .join(' ')
      .split(' ');
    W = W.join(' ')
      .replace(/\bjours? de (?:la )?semaine\b/g, 'joursemaine')
      .split(' ');
    W = W.map((w, i) =>
      NB[w] != null &&
      /^(jours?|semaines?|mois|ans?|annees?|euros|centimes?|fois|derniers?|dernieres?|prochains?|prochaines?|plus)$/.test(W[i + 1] || '') &&
      !(/^une?$/.test(w) && /^(derniere?s?|fois|prochaine?s?|plus)$/.test(W[i + 1]))
        ? String(NB[w])
        : w
    );
    // « 20 centimes », « 2 euros et 50 centimes » : des centimes, pas des euros
    return (' ' + W.join(' ') + ' ')
      .replace(BOUT_DU_MOIS, (m, a, x, mo) => (a || '') + ' ' + (x === 'milieu' ? 'mi' : x) + ' ' + mo)
      .replace(DE_BOUT_A_BOUT, (...x) => (/ (?:difference|ecart|compar[a-z]*) /.test(x[x.length - 1]) ? x[0] : deBoutABout(...x)))
      .replace(/ euros centimes?(?= )/g, ' euros')
      .replace(/ (\d+) euros (?:et )?(\d{1,2}) (?:centimes?|cts?|cents?)(?= )/g, (m, a, c) => ' ' + a + '.' + p2(+c) + ' euros')
      .replace(/ (\d{1,3}) (?:centimes?|cts?|cents?)(?= )/g, (m, c) => ' ' + +c / 100 + ' euros')
      .replace(/^.*$/, orthographe);
  }

  /* ---------- 2. les périodes ---------- */
  // la fin des noms de ville en deux mots, lue dans tes paiements : « depuis que je suis rentré à … »
  let FINS = '',
    FINSM = null;
  function finsDeVille(M) {
    if (FINSM === M) return FINS;
    FINSM = M;
    const L = new Set(
      Object.keys(NEO.base(M).villes)
        .map((v) => plat(v).trim().split(' ').slice(1).join(' '))
        .filter(Boolean)
    );
    FINS = L.size ? '(?: (?:' + Array.from(L).join('|') + '))?' : '';
    return FINS;
  }
  function periodes(s, M, fut) {
    const b = B(),
      auj = M.today,
      cur = M.cur,
      P = [];
    // « début du mois prochain », « à la fin du mois dernier » : le bout de ce mois-là, pas le mois entier
    s = s.replace(
      / (?:(?:au|a la|la|le) )?(debut|milieu|mi|fin) (?:du|de) mois (prochain|qui vient|suivant|d apres|dernier|passe|precedent|d avant)(?= )/g,
      (m, x, y) => {
        const k = /^(?:prochain|qui|suivant|d apres)/.test(y) ? b.nextM(cur) : b.prevM(cur);
        return ' ' + (x === 'milieu' ? 'mi' : x) + ' ' + NMOIS[+k.slice(5) - 1] + ' ' + k.slice(0, 4);
      }
    );
    // « du 1er janvier à aujourd'hui », « entre novembre et maintenant » : depuis ce jour-là, pas l'un en face de l'autre
    if (!/ (?:compar\w*|differences?|ecarts?) /.test(s))
      s = s.replace(
        new RegExp(
          ' (?:du|de|d|depuis|entre) ((?:le |l )?(?:debut (?:du |de |d )(?:l )?(?:mois|annee)|(?:debut |mi |fin )?' +
            RM +
            '(?: 20\\d\\d)?|(?:1er|\\d{1,2}) ' +
            RM +
            '(?: 20\\d\\d)?|(?:annee )?20\\d\\d)) (?:a|au|jusqu a|et) (?:aujourd hui|maintenant|ce jour|present)(?= )',
          'g'
        ),
        ' depuis $1'
      );
    // « l'année 2025 », « au début de l'année dernière », « à la fin de l'année 2028 » : une seule date, jamais une année en face d'une autre
    const an0 = +cur.slice(0, 4),
      jour0 = auj.slice(5),
      eu = !fut && / (?:avais|avait|restait|etait|ai|a) /.test(s),
      borne = (t) => / (?:depuis|avant|apres|ici|jusqu|partir)(?: (?:a|au|de|du|d|la|le|l))*$/.test(t);
    s = s.replace(
      new RegExp(' (' + NMOIS.join('|') + '|noel|ete|hiver|printemps|automne|rentree) (?:de |d )?(?:l )?annee (20[2-3]\\d)(?= )', 'g'),
      ' $1 $2'
    );
    s = s.replace(
      / (debut|milieu|mi|fin) (?:de |d )?(?:l |cette )?(?:annee|an)(?: (?:de )?(20[2-3]\d)| (derniere?|passee?|precedente|d avant|prochaine?|qui vient|suivante?))?(?= )/g,
      (m, x, y, z, off, t) => {
        const bout = x === 'milieu' ? 'mi' : x;
        if (y || z) return ' ' + bout + ' ' + (y || an0 + (/^(?:prochain|qui|suivant)/.test(z) ? 1 : -1));
        if (borne(t.slice(0, off))) return m; // « depuis le début de l'année », « avant la fin de l'année » : leurs règles, plus bas
        // celui qui vient, ou le dernier passé, selon le temps de la phrase
        const k =
          bout === 'debut'
            ? +(fut && jour0 > '03-31')
            : bout === 'mi'
              ? +(fut && jour0 > '07-31') - (eu && jour0 < '06-01')
              : -(eu && jour0 < '10-01');
        return ' ' + bout + ' ' + (an0 + k);
      }
    );
    s = s.replace(
      / (?:(de|sur|pendant|durant|en|pour|dans) )?(?:toute )?(?:l |cette )?annee (20[2-3]\d)(?= )/g,
      (m, x, y) => (x ? ' en ' : ' ') + y
    );
    // « au milieu du mois », « j'ai dépensé combien au début du mois ? » : ces jours-là, pas tout le mois
    s = s.replace(/ (debut|milieu|mi) du mois(?= )(?! (?:a|au|jusqu) )/g, (m, x, off, t) => {
      if (borne(t.slice(0, off))) return m;
      const d = +auj.slice(8),
        k = x === 'debut' ? (fut && d > 10 ? b.nextM(cur) : cur) : fut && d > 20 ? b.nextM(cur) : eu && d < 11 ? b.prevM(cur) : cur;
      return ' ' + (x === 'milieu' ? 'mi' : x) + ' ' + NMOIS[+k.slice(5) - 1] + ' ' + k.slice(0, 4);
    });
    // « en octobre, novembre et décembre » : trois mois qui se suivent
    s = s.replace(
      new RegExp(
        ' (?:de|d|en) (' +
          NMOIS.join('|') +
          ') (?:et )?(?:de |d |en )?(' +
          NMOIS.join('|') +
          ') et (?:de |d |en )?(' +
          NMOIS.join('|') +
          ')(?= )',
        'g'
      ),
      (m, x, y, z) => {
        const [i, j, k] = [x, y, z].map((w) => NMOIS.indexOf(w));
        return !/ (?:compar\w*|differences?|ecarts?) /.test(s) && j === (i + 1) % 12 && k === (j + 1) % 12 ? ' de ' + x + ' a ' + z : m;
      }
    );
    // « de décembre et novembre », « la différence entre novembre et décembre » : deux mois, pas tout ce qui les sépare
    s = s.replace(
      new RegExp(' (de|d|en|entre) (' + NMOIS.join('|') + ') et (?:de |d |en )?(' + NMOIS.join('|') + ')(?= )', 'g'),
      (m, x, y, z, off, tout) => {
        const i = NMOIS.indexOf(y),
          j = NMOIS.indexOf(z),
          deux = ' en ' + y + ' et en ' + z,
          // le dernier mois de ce nom ; suivis d'une année, les deux sont de celle-là
          ici = (k) => (k > +cur.slice(5) - 1 && !/^ \d{4} /.test(tout.slice(off + m.length)) ? k - 12 : k);
        if (/ (?:compar\w*|differences?|ecarts?) /.test(s)) return deux;
        if (x === 'entre') return m;
        // deux mois qui se suivent, dans un sens ou dans l'autre : leur total
        const d = ici(j) - ici(i);
        // « ce que j'ai reçu en janvier et février », demandé en janvier : ceux d'il y a un an, le second n'est pas encore venu
        if (d === -11 && !fut && / (?:j ai|on a|depenses?|depense|recu|gagne|touche) /.test(s)) {
          const an = +cur.slice(0, 4) - 1;
          return ' de ' + y + ' ' + an + ' a ' + z + ' ' + (j > i ? an : an + 1);
        }
        return d === 1 ? ' de ' + y + ' a ' + z : d === -1 ? ' de ' + z + ' a ' + y : x === 'en' || j === (i + 1) % 12 ? m : deux;
      }
    );
    // « samedi 19 décembre » : la date suffit, le jour de la semaine ne fait que la redire
    s = s.replace(
      new RegExp(
        ' (?:' + NJ.join('|') + ') (?=(?:le )?(?:1er|\\d{1,2}) (?:au |et (?:le )?(?:' + NJ.join('|') + ') \\d|' + NMOIS.join('|') + '))',
        'g'
      ),
      (m, off, t) => (/ (?:le|du|au|entre|et|ou)$/.test(' ' + t.slice(0, off)) ? ' ' : ' le ')
    );
    s = s.replace(/ le le (?=\d)/g, ' le ');
    // « ça a été cher » n'est pas l'été
    const saison = (x, off, t) =>
      x !== 'ete' || !t.slice(0, off).trim() || / (?:l|cet|en|d|un|mon|notre|pendant|durant)$/.test(' ' + t.slice(0, off));
    // « en août de l'année dernière », « à Noël l'an dernier » : un seul moment, pas un mois comparé à une année
    s = s.replace(
      new RegExp(
        ' (' +
          NMOIS.join('|') +
          '|noel|ete|hiver|printemps|automne|rentree)(?: (?:de|d|du))?(?: l)? (annee|an) (derniere?|passee?|precedente|d avant|prochaine?)(?= )',
        'g'
      ),
      (m, x, y, z, off, t) => (saison(x, off, t) ? ' ' + x + ' ' + (+cur.slice(0, 4) + (/^prochain/.test(z) ? 1 : -1)) : m)
    );
    // « noël m'a coûté cher l'an dernier ? » : séparés, c'est encore un seul moment, sauf quand la phrase compare
    s = s.replace(
      new RegExp(
        ' (' +
          NMOIS.join('|') +
          '|noel|hiver|printemps|automne)((?: (?!(?:' +
          NMOIS.join('|') +
          '|noel|ete|que|qu|comme|par|contre|vs|et|ou|depuis|avant|apres|plus|moins|autant|pareil|compare|\\d+) )\\w+){1,6}?) (?:de )?(?:l )?(?:annee|an) (?:derniere?|passee?|precedente)(?= )',
        'g'
      ),
      (m, x, y) => ' ' + x + ' ' + (+cur.slice(0, 4) - 1) + y
    );
    // « à la rentrée » : le 1er septembre pour un solde, tout le mois pour des dépenses
    s = s.replace(/ a la rentree(?: scolaire| des classes| de septembre)?(?: (?:de )?(\d{4}))?(?! d argent)(?= )/g, (m, y, off, t) => {
      if (/ (?:jusqu|ici)$/.test(t.slice(0, off))) return m;
      const an = y || +cur.slice(0, 4) + (fut ? (auj.slice(5) < '09-01' ? 0 : 1) : auj.slice(5) < '09-01' ? -1 : 0);
      return (/ (?:avais|avait|solde|compte|aurai|aura) /.test(t) ? ' le 1 septembre ' : ' en septembre ') + an;
    });
    s = s.replace(
      new RegExp(
        ' (?:l )?(?:annee|an) (derniere?|passee?|precedente|d avant|prochaine?) (?:en |au mois de |au mois d |a |pour |a la |pendant l |cet |cette )(' +
          NMOIS.join('|') +
          '|noel|ete|hiver|printemps|automne|rentree)(?= )',
        'g'
      ),
      (m, z, x) => ' ' + x + ' ' + (+cur.slice(0, 4) + (/^prochain/.test(z) ? 1 : -1))
    );
    const fin = (m) => m + '-' + p2(b.dim(m)),
      plusM = (m, k) => {
        let x = m;
        for (let i = 0; i < Math.abs(k); i++) x = k > 0 ? b.nextM(x) : b.prevM(x);
        return x;
      },
      lundi = (d) => b.addDays(d, -((b.wd(d) + 6) % 7));
    const enM = (m) => {
        const n = b.MOISL[+m.slice(5) - 1];
        return 'en ' + n + ' ' + m.slice(0, 4);
      },
      le = (d) => 'le ' + b.fj(d) + ' ' + d.slice(0, 4);
    const mMois = (m) => ({a: m + '-01', b: fin(m), mois: true, un: true, nom: enM(m), futur: m > cur}),
      mAn = (y) => ({a: y + '-01-01', b: y + '-12-31', mois: true, an: true, nom: 'en ' + y, futur: String(y) > cur.slice(0, 4)}),
      mJour = (d, nom) => ({a: d, b: d, jour: true, nom: nom || le(d), futur: d > auj}),
      mPl = (x, y, nom, o) => Object.assign({a: x, b: y, nom, futur: y > auj && x > auj}, o || {});
    const mPm = (x, y, nom) => {
      if (x > y) {
        const t = x;
        x = y;
        y = t;
      }
      return x === y
        ? mMois(x)
        : {
            a: x + '-01',
            b: fin(y),
            mois: true,
            nom: nom || (x.slice(0, 4) !== y.slice(0, 4) ? b.deM(x) : b.deMois(x)) + ' à ' + b.MOISL[+y.slice(5) - 1] + ' ' + y.slice(0, 4),
            futur: x > cur
          };
    };
    const proche =
      !fut && /\b(prelevements?|echeances?|a payer|solde|sur (?:mon|le) compte)\b/.test(s) && !/\b(j ai|a coute|etaient)\b/.test(s);
    const an = (k, y) => {
      if (y) return y + '-' + p2(k + 1);
      let m = cur.slice(0, 4) + '-' + p2(k + 1);
      if (proche) {
        const av = m <= cur ? m : plusM(m, -12),
          ap = plusM(av, 12),
          D = (x) => Math.abs((+x.slice(0, 4) - +cur.slice(0, 4)) * 12 + +x.slice(5) - +cur.slice(5));
        return D(ap) < D(av) ? ap : av;
      }
      if (fut) {
        if (m < cur) m = plusM(m, 12);
      } else if (m > cur) m = plusM(m, -12);
      return m;
    };
    const jr = (d, k, y) => {
        const m = an(k, y);
        return m + '-' + p2(Math.min(+d, b.dim(m)));
      },
      jm = (d) => {
        let m = cur;
        if (+d > +auj.slice(8) && !devant) m = b.prevM(m);
        else if (+d < +auj.slice(8) && devant) m = b.nextM(m);
        return m + '-' + p2(Math.min(+d, b.dim(m)));
      };
    const jourSem = (w, sens) => {
        const k = NJ.indexOf(w);
        let d = auj;
        do d = b.addDays(d, sens);
        while (b.wd(d) !== k);
        return d;
      },
      contrat = () => {
        let c = M.profil && M.profil.contrat;
        if (typeof c === 'string')
          try {
            c = JSON.parse(c);
          } catch (e) {
            c = null;
          }
        return c && c.debut ? String(c.debut).slice(0, 10) : null;
      };
    const tout = () => ({a: M.months[0] + '-01', b: auj, mois: true, tout: true, nom: 'depuis ' + b.fml(M.months[0])}),
      uni = (n, u) => (/^j/.test(u) ? [n, 'j'] : /^s/.test(u) ? [n * 7, 'j'] : /^m/.test(u) ? [n, 'm'] : [n * 12, 'm']);
    const der = (n, u, nom) => {
      const [k, t] = uni(+n, u);
      if (t === 'j')
        return mPl(
          b.addDays(auj, 1 - k),
          auj,
          nom || 'sur les ' + n + ' derniers ' + (/^s/.test(u) ? 'semaines' : 'jours').replace('derniers semaines', 'dernières semaines')
        );
      return Object.assign(
        mPm(
          plusM(cur, -(k - 1)),
          cur,
          nom ||
            (k === 12
              ? 'sur les 12 derniers mois'
              : /^a/.test(u)
                ? 'sur les ' + n + ' dernières années'
                : 'sur les ' + n + ' derniers mois')
        ),
        {glisse: true}
      );
    };
    // « avant vendredi », « d'ici le 5 », « jusqu'à Noël », « après le 10 », « entre Noël et le jour de l'an » :
    // la date qui suit, et de quel côté elle fait regarder
    const HIER =
        / (?:j ai|ai je|as tu|on a|avais|avait|avions|etait|etaient|a coute|ont coute|coutait|depensais|depensait|payais|restait|gagnais|touchais|eu) /,
      DEMAIN =
        / (?:prelevements?|echeances?|a payer|factures?|paiements?|dettes?|remboursements?|solde|compte|restera|budget|abonnements?) /,
      // « mes prélèvements cette semaine » : ceux qui viennent
      devant = fut || (!HIER.test(s) && / (?:prelevements?|echeances?|factures?|a payer|abonnements?|mon solde) /.test(s)),
      SEMAINE = /^ (?:le |ce )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: prochain| qui vient| dernier| passe)? $/,
      sansEn = (t) => t.replace(/ \(.*\)$/, '').replace(/^(?:en|à|dans|pendant) /, '');
    // un morceau de phrase qui n'est qu'une date, et rien d'autre
    const dateDe = (x, venir, k) => {
      const t = ' ' + x + ' ',
        w = t.match(SEMAINE),
        E = NEO.contrats && NEO.contrats.evenements ? NEO.contrats.evenements() : [],
        W = t
          .trim()
          .split(' ')
          .filter((y) => !/^(?:l[ae]?|les|m[ao]n?|mes|notre|en|de|du|jour)$/.test(y)),
        ev = W.length && E.find((y) => W.every((v) => y.mots.has(v)) && y.date > auj === venir),
        fin = / fin /.test(t);
      if (w) {
        const d = k === 'entre' && !venir && b.wd(auj) === NJ.indexOf(w[1]) ? auj : jourSem(w[1], venir ? 1 : -1);
        return {a: d, b: d, nom: w[1] + ' ' + b.fj(d)};
      }
      // « après le voyage » pas encore payé, « avant le téléphone » : le jour où la somme part
      if (venir && W.length && NEO.T && NEO.contrats && (!ev || (k === 'apres' && !/^(?:payé|annulé)$/.test(ev.e.statut)))) {
        const court = (u) => b.min1(String(u).replace(/\s*\(.*?\)/g, '')),
          du = NEO.contrats
            .nommes(t)
            .map((y) => ({y, d: (y.dates || []).filter((v) => v.date > auj).sort((p, q) => (p.date < q.date ? -1 : 1))[0]}))
            .filter((v) => v.d)
            .sort((p, q) => q.d.montant - p.d.montant)[0];
        if (du) return {a: du.d.date, b: du.d.date, nom: le(du.d.date) + ' (' + court(du.y.nom) + ')'};
        // quelqu'un à rembourser : la première somme à son nom
        if (/^(?:avant|apres)$/.test(k) && W.length < 3 && W.every((v) => v.length > 3 && !/^\d/.test(v)))
          for (let i = NEO.T.auj + 1; i < Math.min(NEO.T.N, NEO.T.auj + 430); i++) {
            const o = (NEO.T.obl[i] || []).find(
              (v) => v.e && v.type !== 'paye' && W.every((u) => (' ' + NEO.plat(v.e.beneficiaire || '') + ' ').includes(' ' + u + ' '))
            );
            if (o) return {a: NEO.T.date(i), b: NEO.T.date(i), nom: le(NEO.T.date(i)) + ' (' + court(o.e.objet) + ')'};
          }
      }
      if (ev) return {a: ev.date, b: ev.date, nom: le(ev.date) + ' (' + b.min1(ev.nom) + ')'};
      if (/^ (?:la )?rentree(?: scolaire| des classes)? $/.test(t)) {
        const y = +cur.slice(0, 4) + (venir ? (auj.slice(5) < '09-01' ? 0 : 1) : auj.slice(5) < '09-01' ? -1 : 0),
          d = y + '-09-01';
        return {a: d, b: d, nom: 'la rentrée (1er septembre ' + y + ')'};
      }
      if (/^ (?:le )?(?:1er|\d{1,2}) (?:du|de ce|de chaque) mois $/.test(t))
        return dateDe(x.replace(/ (?:du|de ce|de chaque) mois$/, ''), venir);
      if (!venir && / noel /.test(t)) {
        const d = (auj.slice(5) < (k === 'depuis' ? '12-25' : '12-01') ? cur.slice(0, 4) - 1 : cur.slice(0, 4)) + '-12-25';
        return {a: d, b: d, nom: 'Noël ' + d.slice(0, 4)};
      }
      const seul = (r) => (r && !r.s.replace(/¤/g, '').trim() ? r : null),
        r =
          venir &&
          NEO.plusTard &&
          (seul(NEO.plusTard.date(t)) || (/^ \d+ (?:jours?|semaines?|mois|ans?) $/.test(t) && seul(NEO.plusTard.date(' dans' + t))));
      if (r && r.le.fete) {
        const n = r.le.nom.replace(/^d'ici /, '');
        return {a: r.le.b, b: r.le.b, nom: /Noël|Nouvel An|Halloween/.test(n) ? n : n + ' (' + b.fj(r.le.b) + ')'};
      }
      if (r && / fin (?:du|de) (?:ce )?mois /.test(t)) return {a: r.le.a, b: r.le.b, nom: 'la fin du mois', fin};
      const bout = venir && t.match(/^ (?:la )?fin (?:de |d )(?:l |la |cette )?(annee|semaine) $/);
      if (bout) {
        const d = bout[1] === 'annee' ? cur.slice(0, 4) + '-12-31' : b.addDays(lundi(auj), 6);
        return {a: d, b: d, nom: 'la fin de ' + (bout[1] === 'annee' ? "l'année" : 'la semaine'), fin};
      }
      const z = seul(periodes(t, M, venir)),
        p = z && z.P.length === 1 ? z.P[0] : null;
      if (p && !p.tout && !p.glisse) {
        // « jusqu'à début 2028 », « depuis Pâques » : un jour, pas la période qui l'entoure
        const un = /^(?:début \d{4}|à Pâques) /.test(p.nom) && p.point;
        return {a: un || p.a, b: un || p.b, nom: sansEn(p.nom).replace(/ \([^)]*\)$/, ''), fin, mois: !!p.mois && !un};
      }
      return r ? {a: r.le.a, b: r.le.b, nom: sansEn(r.le.nom), fin} : null;
    };
    // le plus long début de phrase qui soit une date
    const dateAu = (t, venir, cote) => {
      const W = t.trim().split(' ').slice(0, 7);
      for (let k = W.length; k; k--) {
        const x = W.slice(0, k).join(' '),
          d = dateDe(x, venir, cote);
        if (d) return Object.assign(d, {mots: x});
      }
      return null;
    };
    const jusquA = (n) =>
        /^le /.test(n)
          ? "jusqu'au " + n.slice(3)
          : (/^(?:\d{4}|[a-zéû]+ \d{4})$/.test(n) && !/^(?:fin|début|mi) /.test(n) ? "jusqu'en " : "jusqu'à ") + n,
      partir = (n) => 'à partir ' + (/^le /.test(n) ? 'du ' + n.slice(3) : /^(?:avril|août|octobre)/.test(n) ? "d'" + n : 'de ' + n);
    const cote = (k, d, venir) => {
      if (k === 'apres' || k === 'a') {
        const x = k === 'apres' ? b.addDays(d.b, 1) : d.a;
        if (venir)
          return x > auj
            ? mPl(x, b.addDays(x, 29), 'dans les 30 jours ' + (k === 'a' ? partir(d.nom) : 'après ' + d.nom), {point: d.b})
            : null;
        return d.mois || k === 'a' || x > auj ? null : mPl(x, auj, 'après ' + d.nom);
      }
      // la fin d'une période compte dedans ; « avant » s'arrête la veille
      let z = d.fin || k === 'jusqu' ? d.b : k === 'avant' || d.a !== d.b ? b.addDays(d.a, -1) : d.b;
      if (venir) {
        const nom = (k === 'avant' ? 'avant ' : k === 'jusqu' ? '' : "d'ici ") + (k === 'jusqu' ? jusquA(d.nom) : d.nom);
        return z < auj ? null : z === auj ? mJour(auj, nom) : mPl(b.addDays(auj, 1), z, nom, {point: z, dici: true});
      }
      if (d.mois) return null; // « avant mars 2025 » : depuis le début, plus bas
      if (z > auj) z = auj;
      const x = z.slice(0, 8) + '01';
      return x === z ? mJour(z) : mPl(x, z, 'du 1er au ' + b.fj(z) + ' ' + z.slice(0, 4));
    };
    const memeJour = (m) => m + '-' + p2(Math.min(+auj.slice(8), b.dim(m)));
    // « depuis lundi », « depuis le 10 », « depuis la semaine dernière », « depuis Noël » : de ce jour-là à aujourd'hui
    const depuis = (s) => {
      const m = s.match(/ depuis (?=\S)/),
        t = m && s.slice(m.index + m[0].length);
      if (
        !m ||
        /^(?:que|toujours|quand|combien|longtemps|le debut|debut|une?|\d+|mon|ma|mes) (?!(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) )/.test(
          t
        )
      )
        return null;
      const d = dateAu(t, false, 'depuis');
      if (!d || d.a > auj) return null;
      const x = d.a.slice(0, 7);
      return {
        0: m[0] + d.mots + ' ',
        index: m.index,
        p: d.mois
          ? Object.assign(mPm(x, cur, 'depuis ' + b.fml(x)), {glisse: true})
          : d.a === auj
            ? mJour(auj, "aujourd'hui")
            : mPl(d.a, auj, 'depuis ' + d.nom)
      };
    };
    // « la première semaine de novembre », « les 10 premiers jours du mois », « la dernière semaine de janvier »
    const rang = (s) => {
      const m = s.match(
        new RegExp(
          ' (?:a la |pendant la |pendant les |durant la |dans les |les |la |des )?(?:(\\d+) )?(premier|premiere|1 ?ere|1 ?re|deuxieme|2 ?eme|2 ?e|seconde|troisieme|3 ?eme|3 ?e|quatrieme|4 ?eme|4 ?e|dernier|derniere)s? (?:(\\d+) )?(semaine|jour|quinzaine)s? (?:de |d |du )(?:(mois(?: (?:ci|dernier|passe|prochain))?|ce mois(?: ci)?)|(?:mois de |mois d )?' +
            RM +
            '(?: ' +
            RY +
            ')?) '
        )
      );
      if (!m) return null;
      const n = +(m[1] || m[3] || 1),
        o = m[2],
        mo = m[5] ? (/dernier|passe/.test(m[5]) ? b.prevM(cur) : /prochain/.test(m[5]) ? b.nextM(cur) : cur) : an(im(m[6]), m[7]),
        D = b.dim(mo),
        L = m[4] === 'quinzaine' ? 15 : m[4] === 'semaine' ? 7 * n : n,
        k = /^prem|^1/.test(o) ? 0 : /^deux|^2|^sec/.test(o) ? 1 : /^tro|^3/.test(o) ? 2 : /^qua|^4/.test(o) ? 3 : -1,
        un = m[4] === 'quinzaine' ? 15 : 7;
      if (m[4] === 'jour' && (k > 0 || (!m[1] && !m[3]))) return null;
      const x = k === 0 ? 1 : k > 0 ? un * k + 1 : m[4] === 'quinzaine' ? 16 : D - L + 1,
        y = k === 0 ? L : k > 0 ? (m[4] === 'quinzaine' ? D : un * (k + 1)) : D,
        W = ['première', 'deuxième', 'troisième', 'quatrième'],
        nom =
          (n > 1
            ? 'les ' +
              n +
              ' ' +
              (m[4] === 'jour' ? ['premiers jours ', 'derniers jours '] : ['premières semaines ', 'dernières semaines '])[k < 0 ? 1 : 0]
            : 'la ' + (k < 0 ? 'dernière' : W[k]) + ' ' + m[4] + ' ') + b.deM(mo);
      return {0: m[0], index: m.index, p: mPl(mo + '-' + p2(Math.max(1, x)), mo + '-' + p2(Math.min(D, y)), nom)};
    };
    const bornes = (s) => {
      const venir = fut || (!HIER.test(s) && DEMAIN.test(s));
      // « 2 jours avant Noël », « une semaine après ma paye » : ce jour-là
      const dec = s.match(/ (\d{1,2}) (jours?|semaines?) (avant|apres) (?=(\S.*))/);
      if (dec && !/ (?:il y a|depuis|dans|pendant|les|ces|tous les|par) $/.test(s.slice(0, dec.index + 1))) {
        const pz = /^j/.test(dec[2]) && !HIER.test(s) && dec[4].match(/^((?:ma |la |mon |le )?(?:prochaine? )?(?:paye|paie|salaire)) /),
          d = pz ? {a: M.payDate, b: M.payDate, nom: M.payNom || 'ta paye', mots: pz[1]} : dateAu(dec[4], venir),
          k = +dec[1] * (/^s/.test(dec[2]) ? 7 : 1);
        if (d && !d.mois) {
          const x = dec[3] === 'avant' ? b.addDays(d.a, -k) : b.addDays(d.b, k);
          return {
            0: dec[0] + d.mots + ' ',
            index: dec.index,
            p: mJour(
              x,
              'le ' +
                b.fj(x) +
                ' ' +
                x.slice(0, 4) +
                ' (' +
                b.plural(+dec[1], /^s/.test(dec[2]) ? 'semaine' : 'jour') +
                ' ' +
                (dec[3] === 'avant' ? 'avant' : 'après') +
                ' ' +
                d.nom +
                ')'
            )
          };
        }
      }
      // « entre vendredi et dimanche », « du 24 au 31 »
      const du = s.match(/ (?:du|entre le) (1er|\d{1,2}) (?:au|et le) (1er|\d{1,2}) (?!euros|fois|%|pourcent)/);
      if (du && !new RegExp('^' + RM.replace(/^\(/, '(?:') + ' ').test(s.slice(du.index + du[0].length))) {
        const v = [du[1], du[2]].map((x) => parseInt(x, 10));
        let x = cur + '-' + p2(Math.min(v[0], b.dim(cur))),
          m = v[1] < v[0] ? b.nextM(cur) : cur;
        if (v[1] >= v[0] ? (venir ? v[1] < +auj.slice(8) : v[0] > +auj.slice(8)) : !venir) {
          const k = venir ? b.nextM : b.prevM;
          x = k(cur) + x.slice(7);
          m = k(m);
        }
        const y = m + '-' + p2(Math.min(v[1], b.dim(m)));
        return {
          0: du[0],
          index: du.index,
          p: mPl(x, y, 'du ' + (x.slice(0, 7) === m ? (v[0] === 1 ? '1er' : v[0]) : b.fj(x)) + ' au ' + b.fj(y) + ' ' + y.slice(0, 4))
        };
      }
      const en = s.match(/ entre (\S+(?: \S+){0,4}?) et (?=(\S.*))/);
      if (en) {
        let d1 = dateDe(en[1], venir);
        const d2 = d1 && !d1.mois && dateAu(en[2], venir, 'entre'),
          j1 = en[1].match(/^(?:le )?(?:(1er|\d{1,2})|(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche))$/);
        if (d2 && !d2.mois && j1 && j1[1] && +parseInt(j1[1], 10) < +d2.a.slice(8)) {
          const x = d2.a.slice(0, 8) + p2(parseInt(j1[1], 10)); // « entre le 5 et le 20 février » : le même mois
          d1 = {a: x, b: x, nom: le(x)};
        } else if (d2 && !d2.mois && j1 && j1[2] && !venir) {
          let x = b.addDays(d2.a, -1);
          while (b.wd(x) !== NJ.indexOf(j1[2])) x = b.addDays(x, -1);
          d1 = {a: x, b: x, nom: j1[2] + ' ' + b.fj(x)};
        }
        if (d2 && !d2.mois && venir && d1.a > d2.b && /^(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)$/.test(d2.mots)) {
          d2.a = d2.b = b.addDays(d2.a, 7);
          d2.nom = d2.mots + ' ' + b.fj(d2.a);
        }
        // « entre le 5 et le 12 janvier 2027 » : le mois et l'année se disent une fois
        const n1 = d1 && d1.nom.match(/^(le (?:1er|\d{1,2})) (\S+) (\d{4})$/),
          n2 = d2 && String(d2.nom).match(/^le (?:1er|\d{1,2}) (\S+) (\d{4})$/);
        if (n1 && n2 && n1[3] === n2[2]) d1.nom = n1[1] + (n1[2] === n2[1] ? '' : ' ' + n1[2]);
        if (d2 && !d2.mois && d1.a < d2.b)
          return {0: en[0] + d2.mots + ' ', index: en.index, p: mPl(d1.a, d2.b, 'entre ' + d1.nom + ' et ' + d2.nom)};
      }
      // « combien j'avais avant ma paye ? » : la dernière reçue, pas la prochaine
      const py =
        (/ derniere? (?:paye|paie|salaire) /.test(s) || (!venir && (HIER.test(s) || / depuis /.test(s)))) &&
        s.match(
          new RegExp(
            ' (avant|apres|depuis|(?:a )?(?:la )?veille de|(?:le )?jour de) (?:(?:que |d )?(?:j ai (?:ete )?|j aie (?:ete )?|avoir (?:ete )?|etre )?(?:payee?|(?:eu|recu|touche) (?:la |ma |mon )(?:paye|paie|salaire))|(?:la |ma |mon |que (?:la |ma ))(?:derniere? )?(?:paye|paie|salaire)(?: (?:est |soit )?(?:arrivee?|tombee?))?)(?: (?:de |d |du mois de |du mois d )' +
              RM +
              ')? '
          )
        );
      if (py) {
        const V = [
            ...new Set(
              NEO.base(M)
                .L.filter((o) => o.k === 'revenu' && o.v > 300 && /^(?:Revenus|Salaire)$/.test(o.cat) && o.date <= auj)
                .map((o) => o.date)
            )
          ].sort(),
          k = py[2] ? V.map((v) => +v.slice(5, 7) - 1).lastIndexOf(im(py[2])) : V.length - 1,
          d = V[k],
          x = V[k - 1];
        if (d) {
          const n = 'ta paye du ' + b.fj(d) + ' ' + d.slice(0, 4),
            z = b.addDays(d, -1);
          return {
            0: py[0],
            index: py.index,
            p: / ?(?:avant|veille)/.test(py[1])
              ? mPl(
                  x || z.slice(0, 8) + '01',
                  z,
                  x ? 'entre ta paye du ' + b.fj(x) + ' et celle du ' + b.fj(d) + ' ' + d.slice(0, 4) : 'avant ' + n,
                  {point: z, soir: 'la veille de ' + n}
                )
              : mPl(d, auj, 'depuis ' + n, py[1] !== 'depuis' ? {point: d, soir: 'le jour de ' + n} : {})
          };
        }
      }
      const re = / (avant|d ici(?: a)?|jusqu(?: a| au| en)?|apres|a partir (?:de|du|d)) (?=\S)/g;
      for (let m = re.exec(s); m; m = re.exec(s)) {
        const t0 = s.slice(m.index + m[0].length),
          t = (/ (?:au|du)$/.test(m[1]) && /^(?:1er|\d{1,2}) (?!jours?|semaines?|mois|ans?|euros)/.test(t0) ? 'le ' : '') + t0, // « jusqu'au 31 »
          k = m[1].split(' ')[0],
          av = s.slice(0, m.index);
        re.lastIndex = m.index + 1;
        if (
          (k === 'apres' && /^demain /.test(t)) ||
          (/^(?:hier|aujourd hui|maintenant|present|la|quand|que|ce soir|ce matin|midi) (?!fin |semaine |noel |rentree )/.test(t) &&
            !/^la \S/.test(t)) ||
          / d$/.test(av) ||
          (k === 'jusqu' && / (?:depuis|entre|de|du|d) (?:le )?(?:\d|[a-z]+ (?:\d{4} )?$)/.test(av + ' '))
        )
          continue;
        const d = dateAu(t, venir, k),
          p = d && cote(k, d, venir);
        if (p) return {0: m[0] + (t === t0 ? d.mots : d.mots.slice(3)) + ' ', index: m.index, p};
      }
      return null;
    };
    // « en novembre jusqu'au 15 », « en 2025 jusqu'au 29 décembre », « cette année après juin » : une période coupée à un jour,
    // pas deux périodes à comparer. Un jour ou un mois qui n'est pas dedans n'est pas une coupe
    const coupee = (s) => {
      const m =
          !fut &&
          s.match(
            new RegExp(
              ' (?:(?:en|au mois de|du mois de|mois de|de|d|pour|sur|dans) )?(?:' +
                RM +
                '(?: ' +
                RY +
                ')?|(?:le |du |au |ce )?mois (dernier|passe|precedent|d avant)|(ce mois(?: ci)?)|(cette annee)|((?:l an|l annee) (?:derniere?|passee?))|(?:l annee )?' +
                RY +
                ') (jusqu|avant|apres|depuis|a partir)(?: (?:au|a|en|du|de|d))?(?: le| la fin de| fin| debut)?(?: (1er|\\d{1,2})(?: ' +
                RM +
                ')?| ' +
                RM +
                ')(?= (?!euros|fois|%|jours?|semaines?|mois|ans?|20\\d\\d))'
            )
          ),
        ou = m && m[8],
        jour = m && m[9] && parseInt(m[9], 10),
        mois = m && (m[10] || m[11]);
      if (!m) return null;
      const an1 = m[5] ? cur.slice(0, 4) : m[6] ? String(+cur.slice(0, 4) - 1) : m[7],
        x = an1 ? null : m[4] ? cur : m[3] ? b.prevM(cur) : an(im(m[1]), m[2]),
        c0 = an1 ? mois && an1 + '-' + p2(im(mois) + 1) : x;
      // une année se coupe à un mois ou à une date, un mois à l'un de ses jours
      if (!c0 || (!an1 && (!jour || (mois && x.slice(5) !== p2(im(mois) + 1)))) || (jour && jour > b.dim(c0))) return null;
      const da = jour ? c0 + '-' + p2(jour) : c0 + '-01',
        db = jour ? da : fin(c0),
        a0 = an1 ? an1 + '-01-01' : x + '-01',
        z0 = [an1 ? an1 + '-12-31' : fin(x), auj].sort()[0],
        a = ou === 'apres' ? b.addDays(db, 1) : ou === 'depuis' || ou === 'a partir' ? da : a0,
        z = ou === 'jusqu' ? [db, auj].sort()[0] : ou === 'avant' ? b.addDays(da, -1) : z0;
      if (a > z || a < a0) return null;
      const pleins = an1 && !jour && a.slice(8) === '01' && z === fin(z.slice(0, 7)),
        dit = (d) => b.fj(d).replace(/^1 /, '1er ');
      return {
        0: m[0] + ' ',
        index: m.index,
        p: pleins
          ? mPm(a.slice(0, 7), z.slice(0, 7))
          : a === z
            ? mJour(a)
            : mPl(a, z, 'du ' + (a.slice(0, 7) === z.slice(0, 7) ? dit(a).split(' ')[0] : dit(a)) + ' au ' + b.fj(z) + ' ' + z.slice(0, 4))
      };
    };
    const R = [
      [coupee, (m) => m.p],
      // « d'ici juin », « d'ici la fin de l'année » : de demain jusqu'à cette date
      [
        new RegExp(
          ' d ici (?:a )?(?:la |le |l |au )?(?:(debut|mi|fin) (?:de la |de l |du mois de |du |de |d |l |le |la )?)?(?:(mois|annee|semaine)( prochaine?)?|' +
            RM +
            '(?: ' +
            RY +
            ')?|' +
            RY +
            '|(noel)) '
        ),
        (m) => {
          const q = m[1],
            y0 = +cur.slice(0, 4);
          let z, nom;
          if (m[2]) {
            const n = m[3] && q === 'fin' ? 1 : 0,
              w = b.addDays(lundi(auj), 6 + 7 * n);
            z = m[2] === 'mois' ? fin(plusM(cur, n)) : m[2] === 'annee' ? y0 + n + '-12-31' : w;
            nom =
              (m[3] && !n ? '' : 'la fin ') +
              {
                mois: m[3] ? (n ? 'du ' : 'le ') + 'mois prochain' : 'du mois',
                annee: m[3] ? (n ? 'de ' : '') + "l'année prochaine" : "de l'année",
                semaine: m[3] ? (n ? 'de ' : '') + 'la semaine prochaine' : 'de la semaine'
              }[m[2]];
          } else if (m[7]) {
            z = (cur + auj.slice(7) > y0 + '-12-25' ? y0 + 1 : y0) + '-12-25';
            nom = 'Noël';
          } else if (m[6]) {
            z = q === 'fin' ? m[6] + '-12-31' : q === 'mi' ? m[6] + '-06-30' : +m[6] - 1 + '-12-31';
            nom = (q === 'fin' ? 'fin ' : q === 'mi' ? 'mi-' : q ? 'début ' : '') + m[6];
          } else {
            const k = p2(im(m[4]) + 1);
            let x = (m[5] || y0) + '-' + k;
            if (!m[5] && (q === 'fin' || q === 'mi' ? x < cur : x <= cur)) x = y0 + 1 + '-' + k;
            z = q === 'fin' ? fin(x) : q === 'mi' ? x + '-15' : b.addDays(x + '-01', -1);
            nom = (q === 'fin' ? 'fin ' : q === 'mi' ? 'mi-' : q ? 'début ' : '') + b.fml(x);
          }
          return z > auj ? mPl(b.addDays(auj, 1), z, "d'ici " + nom, {point: z, dici: true}) : null;
        }
      ],
      [depuis, (m) => m.p],
      [bornes, (m) => m.p],
      [rang, (m) => m.p],
      [
        / (?:d ici |dans |sur |pour |pendant |durant |au cours des )?(?:les |ces |des |mes )(?:(\d+) )?(prochaine?s )?(jours?|semaines?|mois)( prochaine?s| a venir| qui viennent| qui arrivent)? /,
        (m) => {
          if (!m[2] && !m[4] && !(m[1] && /^ dans les /.test(m[0]))) return null;
          const u = m[3][0],
            n = +(m[1] || (u === 'j' ? 7 : 3)),
            z = u === 'm' ? memeJour(plusM(cur, n)) : b.addDays(auj, u === 's' ? 7 * n : n);
          return mPl(
            b.addDays(auj, 1),
            z,
            'dans les ' + n + (u === 's' ? ' prochaines semaines' : u === 'm' ? ' prochains mois' : ' prochains jours'),
            {point: z}
          );
        }
      ],
      [
        new RegExp(' (?:entre le|du|de|entre) @(\\S+) (?:et le|au|a|et) @(\\S+) '),
        (m) => {
          const x = m[1].replace(/x/g, '-'),
            y = m[2].replace(/x/g, '-');
          return mPl(x, y, 'du ' + b.fj(x) + ' ' + x.slice(0, 4) + ' au ' + b.fj(y) + ' ' + y.slice(0, 4));
        }
      ],
      [
        new RegExp(' (?:depuis|a partir du|apres) (?:le )?@(\\S+) '),
        (m) => {
          const x = m[1].replace(/x/g, '-');
          return mPl(x, auj, 'depuis ' + le(x));
        }
      ],
      [
        new RegExp(' (?:avant|jusqu au|jusqu a) (?:le )?@(\\S+) '),
        (m) => {
          const x = m[1].replace(/x/g, '-');
          return mPl(M.months[0] + '-01', b.addDays(x, -1), 'avant ' + le(x));
        }
      ],
      [/ (?:le |du |au )?@(\S+) /, (m) => mJour(m[1].replace(/x/g, '-'))],
      // « la semaine du 7 décembre » : du lundi au dimanche, pas ce seul jour
      [
        new RegExp(
          ' (?:(?:de |pendant |durant |sur )?(?:la |cette ))?semaine du (?:(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) )?(?:(1er|\\d{1,2})(?: ' +
            RM +
            '(?: ' +
            RY +
            ')?)?|@(\\S+))(?= )(?! (?:au|a|et le|euros) ) '
        ),
        (m) => {
          const d = m[4] ? m[4].replace(/x/g, '-') : m[2] ? jr(parseInt(m[1], 10), im(m[2]), m[3]) : jm(parseInt(m[1], 10)),
            l = lundi(d),
            z = b.addDays(l, 6);
          return mPl(
            l,
            !fut && l <= auj && z > auj ? auj : z,
            'la semaine du ' + b.fj(l) + (l.slice(0, 4) === auj.slice(0, 4) ? '' : ' ' + l.slice(0, 4))
          );
        }
      ],
      [
        new RegExp(
          ' (?:entre le|du|de|entre) (1er|\\d{1,2})(?: ' +
            RM +
            ')?(?: ' +
            RY +
            ')? (?:et le|au|a|et) (1er|\\d{1,2}) ' +
            RM +
            '(?: ' +
            RY +
            ')? '
        ),
        (m) => {
          const y = jr(parseInt(m[4], 10), im(m[5]), m[6]);
          let x = jr(parseInt(m[1], 10), im(m[2] || m[5]), m[3] || y.slice(0, 4));
          if (x > y) x = +x.slice(0, 4) - 1 + x.slice(4);
          return mPl(x, y, 'du ' + b.fj(x) + ' au ' + b.fj(y) + ' ' + y.slice(0, 4));
        }
      ],
      [
        new RegExp(' (?:entre|de|d|depuis) ' + RM + '(?: ' + RY + ')? (?:et|a|au|jusqu en|jusqu a) ' + RM + '(?: ' + RY + ')? '),
        (m) => {
          let y = an(im(m[3]), m[4]),
            x = p2(im(m[1]) + 1);
          x = m[2] ? m[2] + '-' + x : y.slice(0, 4) + '-' + x;
          if (x > y) x = plusM(x, -12);
          return Object.assign(mPm(x, y), {entre: / entre /.test(m[0])});
        }
      ],
      [
        new RegExp(' (?:depuis|a partir de|a partir du) (?:le )?(1er|\\d{1,2}) ' + RM + '(?: ' + RY + ')? '),
        (m) => {
          const x = jr(parseInt(m[1], 10), im(m[2]), m[3]);
          return mPl(x, auj, 'depuis ' + le(x));
        }
      ],
      [
        new RegExp(' (?:depuis|a partir de|a partir d) (?:debut |le debut de |le mois de |la fin de |fin )?' + RM + '(?: ' + RY + ')? '),
        (m) => {
          const x = an(im(m[1]), m[2]);
          return Object.assign(mPm(x, cur, 'depuis ' + b.fml(x)), {glisse: true});
        }
      ],
      [
        new RegExp(' (?:depuis|a partir de) (?:(?:le )?(?:tout )?debut (?:de )?|l annee )?' + RY + ' '),
        (m) => Object.assign(mPm(m[1] + '-01', cur, 'depuis janvier ' + m[1]), {glisse: true})
      ],
      [
        / depuis (?:le )?debut de (?:l |cette )?annee | depuis janvier /,
        () => Object.assign(mPm(cur.slice(0, 4) + '-01', cur, 'depuis janvier ' + cur.slice(0, 4)), {glisse: true})
      ],
      [/ depuis (?:le )?debut du mois /, () => mMois(cur)],
      [
        / depuis (?:que )?(?:j ai |je |mon |ma |le debut de )(?:commence |suis |mon |ma )?(?:en )?(?:salaire|contrat|travail|travaille|taf|boulot|bosse|apprentissage|alternance|embauche|premiere paye) /,
        () => {
          const c = contrat();
          return c ? mPl(c, auj, 'depuis ton contrat (' + b.fj(c) + ' ' + c.slice(0, 4) + ')') : null;
        }
      ],
      [
        new RegExp(
          ' depuis (?:que je (?:suis|sois) (?:rentree?|rentrer|revenue?|de retour)|que (?:j|je) (?:habite|vis) (?:ici|la|de nouveau ici)|mon (?:retour|arrivee|demenagement))' +
            '(?: (?:ici|la|chez (?:moi|ma mere|mes parents)|au pays|(?:en|a|au|aux) (?!' +
            NMOIS.join('|') +
            '|moyenne|tout|cash)[a-z]+' +
            finsDeVille(M) +
            '))? '
        ),
        () => {
          const S = NEO.sejours ? NEO.sejours(M) : [],
            k = S.filter((x) => x.ici).slice(-1)[0];
          return k && k.a > M.months[0] + '-31' ? mPl(k.a, auj, 'depuis ton retour (' + b.fj(k.a) + ' ' + k.a.slice(0, 4) + ')') : null;
        }
      ],
      [
        / (?:depuis (?:toujours|le debut|tout le temps)|de tous les temps|toute ma vie|de toute ma vie|sur toute la periode|en tout et pour tout) /,
        tout
      ],
      [
        / (?:sur |pendant |durant |ces |les |mes |des |au cours des |sur les |dans les )*(\d+) (?:derniers|dernieres) (jours|semaines|mois|ans|annees) /,
        (m) => der(m[1], m[2])
      ],
      [
        / (?:sur |ces |les |sur les )*(\d+) (jours|semaines|mois|ans|annees) (?:derniers|dernieres|passes|passees|ecoules) /,
        (m) => der(m[1], m[2])
      ],
      [/ (?:depuis|sur|en) (\d+) (jours?|semaines?|mois|ans?|annees?) /, (m) => der(m[1], m[2])],
      [/ sur (?:l annee ecoulee|un an|1 an|douze mois) /, () => der(12, 'mois')],
      [/ (?:les|ces) derniers mois /, () => der(6, 'mois')],
      [/ (?:ces derniers jours|ces jours ci|recemment|dernierement) /, () => der(14, 'jours', 'sur les 14 derniers jours')],
      [
        / il y a (\d+) (jours?|semaines?|mois|ans?|annees?) /,
        (m) => {
          const [k, t] = uni(+m[1], m[2]);
          if (t === 'j') {
            const d = b.addDays(auj, -k);
            return Object.assign(mJour(d), {});
          }
          const mo = plusM(cur, -k),
            d = mo + '-' + p2(Math.min(+auj.slice(8), b.dim(mo)));
          return Object.assign(mMois(mo), {point: d});
        }
      ],
      [
        / dans (\d+) (jours?|semaines?|mois|ans?|annees?) /,
        (m) => {
          const [k, t] = uni(+m[1], m[2]);
          const mo = plusM(cur, t === 'j' ? 0 : k),
            d = t === 'j' ? b.addDays(auj, k) : mo + '-' + p2(Math.min(+auj.slice(8), b.dim(mo)));
          return mJour(d);
        }
      ],
      [/ avant hier /, () => mJour(b.addDays(auj, -2), 'avant-hier')],
      [/ (?:hier soir|hier) /, () => mJour(b.addDays(auj, -1), 'hier')],
      [/ apres demain /, () => mJour(b.addDays(auj, 2), 'après-demain')],
      [/ demain /, () => mJour(b.addDays(auj, 1), 'demain')],
      [/ (?:aujourd hui|ce jour|ce soir|ce matin|today) /, () => mJour(auj, "aujourd'hui")],
      [
        / (?:la )?(?:semaine (?:derniere|passee|precedente|d avant)|derniere semaine) /,
        () => {
          const l = b.addDays(lundi(auj), -7);
          return mPl(l, b.addDays(l, 6), 'la semaine dernière');
        }
      ],
      [
        / (?:la )?semaine prochaine /,
        () => {
          const l = b.addDays(lundi(auj), 7);
          return mPl(l, b.addDays(l, 6), 'la semaine prochaine');
        }
      ],
      [
        / (?:cette semaine|la semaine en cours|de la semaine) /,
        () => mPl(lundi(auj), devant ? b.addDays(lundi(auj), 6) : auj, 'cette semaine')
      ],
      [
        / (?:le |du )?(?:week end (?:dernier|passe)|dernier week end) /,
        () => {
          const l = lundi(auj),
            s0 = b.wd(auj) === 0 ? b.addDays(l, -2) : b.addDays(l, -2);
          return mPl(s0, b.addDays(s0, 1), 'le week-end dernier');
        }
      ],
      [
        / ce week end /,
        () => {
          const l = lundi(auj),
            w = b.wd(auj),
            s0 = b.addDays(l, w === 6 || w === 0 || devant ? 5 : -2);
          return mPl(s0, b.addDays(s0, 1), w === 6 || w === 0 || devant ? 'ce week-end' : 'le week-end dernier');
        }
      ],
      [/ (?:le |du |au )?(?:mois (?:dernier|passe|precedent|d avant)|dernier mois) /, () => mMois(b.prevM(cur))],
      [/ (?:le |du |au )?mois prochain /, () => mMois(b.nextM(cur))],
      [/ (?:fin du mois|fin de mois|fin de ce mois|la fin du mois) /, () => mJour(fin(cur), 'fin ' + b.fml(cur))],
      [/ (?:ce mois ci|ce mois|du mois en cours|le mois en cours|mois en cours|mois actuel|du mois) /, () => mMois(cur)],
      [
        / (?:l |de l |d l )?(?:annee (?:derniere|passee|precedente|d avant)|an (?:dernier|passe)|derniere annee) /,
        () => mAn(+cur.slice(0, 4) - 1)
      ],
      [/ (?:l |de l )?(?:annee prochaine|an prochain) /, () => mAn(+cur.slice(0, 4) + 1)],
      [/ (?:fin (?:de l |d )?annee|la fin de l annee) /, () => mJour(cur.slice(0, 4) + '-12-31', 'fin ' + cur.slice(0, 4))],
      [/ (?:cette annee|l annee en cours|de l annee|l annee) /, () => mAn(cur.slice(0, 4))],
      [
        / (?:(?:pour |pendant |durant |a )?(?:les |aux )|(?:depenses|cadeaux|budget|periode|repas) (?:des |de )(?:les )?)fetes(?: de (?:noel|fin d annee|la fin d annee))? /,
        () => {
          const y = auj.slice(5) >= '12-15' || fut ? cur.slice(0, 4) : +cur.slice(0, 4) - 1;
          return mPl(y + '-12-15', y + '-12-31', 'pendant les fêtes (du 15 au 31 décembre ' + y + ')');
        }
      ],
      // le jour même, ou la veille
      [
        new RegExp(' (?:le |la |du |de la |au |a la )?(jour|matin|midi|soir|veille|reveillon) de noel(?: ' + RY + ')? '),
        (m) => {
          const j = /^(?:veille|reveillon)$/.test(m[1]) ? '-12-24' : '-12-25',
            y = m[2] || an0 + (fut ? +(an0 + j < auj) : -(an0 + j > auj));
          return mJour(y + j);
        }
      ],
      // « le réveillon » tout court : celui qui vient, ou le dernier passé ; le jour de l'an est le premier de l'année
      [
        new RegExp(
          ' (?:a |pour |au |du |de )?(?:le |la |l |ce )?(reveillon|nouvel an|saint sylvestre|st sylvestre|(?:jour|premier|soir) de l an)(?: (?:du nouvel an|du jour de l an|de l an|du 31(?: decembre)?|de la (?:saint|st) sylvestre))?(?: ' +
            RY +
            ')? '
        ),
        (m) => {
          const an = +cur.slice(0, 4),
            seul = / reveillon (?!du |de )/.test(m[0]),
            un = /^(?:jour|premier) /.test(m[1]),
            J = (m[2] ? [+m[2]] : [an - 1, an, an + 1]).flatMap((y) =>
              un ? [y + '-01-01'] : seul ? [y + '-12-24', y + '-12-31'] : [y + '-12-31']
            ),
            passe =
              !fut &&
              / (?:j ai|j avais|m a|a coute|etait|avait|on a|depense[rs]? au|depensais) /.test(s) &&
              !/ (?:peux|pourrai|vais) /.test(s),
            j = passe ? J.filter((d) => d <= auj).pop() : J.find((d) => d >= auj) || J[J.length - 1];
          return j
            ? mJour(
                j,
                (un ? "le jour de l'an (" : seul ? 'au réveillon (' : 'au nouvel an (') +
                  b.fj(j) +
                  (j.slice(0, 4) === cur.slice(0, 4) ? '' : ' ' + j.slice(0, 4)) +
                  ')'
              )
            : null;
        }
      ],
      [
        new RegExp(' (?:a |pour |au )?noel(?: ' + RY + '| (prochain))? '),
        (m) => {
          // passé le 25, le Noël qui vient est celui de l'année prochaine
          const y = m[1] || (m[2] || fut ? an0 + +(jour0 > '12-25') : an0 - +(jour0 < '12-15'));
          return mPl(y + '-12-15', y + '-12-31', 'à Noël ' + y + ' (du 15 au 31 décembre)');
        }
      ],
      [
        new RegExp(
          ' (?:l |cet |en |de l |d |pendant l |durant l )?(ete|hiver|printemps|automne)(?: ' + RY + '| (dernier|derniere|passe|prochain))? '
        ),
        (m) => {
          if (m[1] === 'ete' && /^ ete $/.test(m[0]) && s.trim() !== 'ete') return null;
          const S = {
            ete: ['07', '08', "pendant l'été"],
            printemps: ['04', '05', 'pendant le printemps'],
            automne: ['10', '11', "pendant l'automne"],
            hiver: ['01', '02', "pendant l'hiver"]
          }[m[1]];
          let y = +(m[2] || cur.slice(0, 4));
          if (!m[2] && m[3] === 'prochain') y += y + '-' + S[0] > cur ? 0 : 1;
          else if (!m[2] && !fut && (m[3] ? y + '-' + S[1] >= cur : y + '-' + S[0] > cur))
            y--; // « l'hiver dernier », dit en janvier ou en février : pas celui-ci
          else if (!m[2] && fut && y + '-' + S[1] < cur) y++; // « cet été », dit en décembre pour plus tard
          // « mes prélèvements cet été », dit en juin : celui qui vient, il est plus près que l'autre
          if (
            !m[2] &&
            !m[3] &&
            devant &&
            !fut &&
            y + '-' + S[1] < cur &&
            b.diffDays(auj, y + 1 + '-' + S[0] + '-01') < b.diffDays(y + '-' + S[1] + '-28', auj)
          )
            y++;
          const x = y + '-' + S[0],
            z = y + '-' + S[1];
          return Object.assign(mPm(x, z), {nom: S[2] + ' ' + y + ' (' + b.MOISL[+S[0] - 1] + ' et ' + b.MOISL[+S[1] - 1] + ')'});
        }
      ],
      [
        new RegExp(' (?:avant|jusqu en|jusqu a) ' + RM + '(?: ' + RY + ')? '),
        (m) => {
          const x = an(im(m[1]), m[2]),
            av = / avant /.test(m[0]);
          return mPm(M.months[0], av ? b.prevM(x) : x, (av ? 'avant ' : "jusqu'à ") + b.fml(x));
        }
      ],
      [
        new RegExp(' (?:avant|jusqu en) ' + RY + ' '),
        (m) =>
          mPm(
            M.months[0],
            / avant /.test(m[0]) ? +m[1] - 1 + '-12' : m[1] + '-12',
            (/ avant /.test(m[0]) ? 'avant ' : "jusqu'à fin ") + m[1]
          )
      ],
      [
        new RegExp(' apres ' + RM + '(?: ' + RY + ')? '),
        (m) => {
          const x = an(im(m[1]), m[2]);
          return mPm(b.nextM(x), cur, 'après ' + b.fml(x));
        }
      ],
      [
        new RegExp(' (?:le |du |au |pour le )?(1er|\\d{1,2}) ' + RM + '(?: ' + RY + ')? '),
        (m) => mJour(jr(parseInt(m[1], 10), im(m[2]), m[3]))
      ],
      [
        new RegExp(' (?:a la |la )?(debut|mi|fin) (?:de |d |du mois de )?' + RM + '(?: ' + RY + ')? '),
        (m) => {
          const x = an(im(m[2]), m[3]),
            z = b.dim(x),
            Q = {debut: [1, 10], mi: [11, 20], fin: [21, z]}[m[1]];
          return Object.assign(mPl(x + '-' + p2(Q[0]), x + '-' + p2(Q[1]), {debut: 'début ', mi: 'mi-', fin: 'fin '}[m[1]] + b.fml(x)), {
            point: x + '-' + p2(m[1] === 'debut' ? 1 : m[1] === 'mi' ? 15 : z)
          });
        }
      ],
      [new RegExp(' (?:(?:a )?la )?fin (?:de |d )?' + RY + ' '), (m) => mJour(m[1] + '-12-31', 'fin ' + m[1])],
      // « au premier trimestre », « au dernier semestre 2025 » : trois ou six mois, et je dis lesquels
      [
        new RegExp(
          ' (?:(?:au|le|du|sur le|pendant le|dans le|en) )?(?:(1 ?er|premier|2 ?e(?:me)?|deuxieme|second|3 ?e(?:me)?|troisieme|4 ?e(?:me)?|quatrieme|dernier|prochain|ce) (trimestre|semestre)|(trimestre|semestre) (dernier|passe|precedent|d avant|prochain|qui vient|en cours))(?: (?:de )?' +
            RY +
            ')? '
        ),
        (m) => {
          const w = m[1] || m[4],
            L = (m[2] || m[3]) === 'trimestre' ? 3 : 6,
            nb = 12 / L,
            k0 = Math.floor((+cur.slice(5) - 1) / L),
            rang = /^\d/.test(w) ? +w[0] - 1 : {premier: 0, deuxieme: 1, second: 1, troisieme: 2, quatrieme: 3}[w];
          let y = +(m[5] || an0),
            // « le dernier trimestre » : celui qui se termine ce mois-ci, sinon celui d'avant
            k =
              rang != null
                ? rang
                : w === 'dernier' && m[1]
                  ? m[5]
                    ? nb - 1
                    : k0 - +(+cur.slice(5) % L !== 0)
                  : k0 + (/^(?:prochain|qui vient)$/.test(w) ? 1 : /^(?:ce|en cours)$/.test(w) ? 0 : -1);
          if (k >= nb && rang != null) return null;
          if (rang != null && !m[5]) y += fut && k < k0 ? 1 : !fut && k > k0 ? -1 : 0;
          if (k < 0) y -= 1;
          if (k >= nb) y += 1;
          k = (k + nb) % nb;
          const x = y + '-' + p2(k * L + 1),
            z = y + '-' + p2(k * L + L);
          return mPm(
            x,
            z,
            'au ' +
              ['1er', '2e', '3e', '4e'][k] +
              ' ' +
              (m[2] || m[3]) +
              ' ' +
              y +
              ' (' +
              b.deMois(x) +
              ' à ' +
              b.MOISL[+z.slice(5) - 1] +
              ')'
          );
        }
      ],
      // les autres fêtes : celle de l'année dite, sinon la dernière passée, ou celle qui vient
      [
        new RegExp(
          ' (?:(?:a|au|pour|le jour de|le week end de) )?(?:la )?(paques|toussaint|(?:saint|st) valentin|halloween|pentecote|ascension)(?: ' +
            RY +
            '| (derniere?|passee?|prochaine?))? '
        ),
        (m) => {
          if (/ (?:vacances?|conges?|soldes?) (?:de |d )?$/.test(s.slice(0, m.index + 1))) return null;
          const w = m[1].slice(0, 3),
            le1 = (y) =>
              w === 'paq'
                ? b.paques(y)
                : w === 'pen'
                  ? b.addDays(b.paques(y), 49)
                  : w === 'asc'
                    ? b.addDays(b.paques(y), 39)
                    : y + {tou: '-11-01', hal: '-10-31'}[w] || y + '-02-14',
            apres = m[3] ? /^p\w*n/.test(m[3]) : fut;
          let y = +(m[2] || an0);
          if (!m[2] && apres && le1(y) < auj) y++;
          if (!m[2] && !apres && le1(y) > auj) y--;
          const d = le1(y),
            n =
              {paq: 'à Pâques', pen: 'à la Pentecôte', asc: "à l'Ascension", tou: 'à la Toussaint', hal: 'à Halloween'}[w] ||
              'à la Saint-Valentin';
          return w === 'paq'
            ? mPl(
                b.addDays(d, -2),
                b.addDays(d, 1),
                n + ' ' + y + ' (du ' + b.fj(b.addDays(d, -2)) + ' au ' + b.fj(b.addDays(d, 1)) + ')',
                {
                  point: d
                }
              )
            : mJour(d, n + ' (' + b.fj(d) + ' ' + y + ')');
        }
      ],
      // « début 2026 », « mi-2026 » : un jour pour un solde, quelques mois pour des dépenses, et je dis lesquels
      [
        new RegExp(' (?:(?:au|en|a la|la|le) )?(?:tout )?(debut|mi) (?:de |d )?' + RY + ' '),
        (m) =>
          m[1] === 'debut'
            ? Object.assign(mPm(m[2] + '-01', m[2] + '-03', 'début ' + m[2] + ' (de janvier à mars)'), {point: m[2] + '-01-01'})
            : Object.assign(mPm(m[2] + '-06', m[2] + '-07', 'mi-' + m[2] + ' (juin et juillet)'), {point: m[2] + '-06-30'})
      ],
      [
        new RegExp(
          ' (?:en |de |d |du mois de |au mois de |pour |le mois de |mois de |du mois d |au mois d )?' +
            RM +
            '(?: (?:de )?' +
            RY +
            '| (dernier|passe|prochain))? '
        ),
        (m) => {
          if (m[1] === 'sept' && / sept [a-z]/.test(m[0] + 'x')) return null;
          let x = an(im(m[1]), m[2]);
          // dits en décembre, « décembre dernier » et « décembre prochain » sont ceux d'à côté, pas celui-ci
          if (m[3] === 'prochain') while (x <= cur) x = plusM(x, 12);
          else if (m[3]) while (x >= cur) x = plusM(x, -12);
          return mMois(x);
        }
      ],
      [new RegExp(' (?:en |de |pour |l annee |annee |sur |d )*' + RY + ' '), (m) => mAn(m[1])],
      [
        / (?:avant (?:la |ma |de toucher ma )?(?:prochaine )?(?:paye|paie)|d ici (?:la |ma )?(?:paye|paie)|jusqu a (?:la |ma )?(?:prochaine )?(?:paye|paie)) /,
        () => mPl(b.addDays(auj, 1), b.addDays(M.payDate, -1), 'avant ' + M.payNom, {paye: true})
      ],
      [
        / apres (?:la |ma )?(?:prochaine )?(?:paye|paie) (?!(?:de|du|d) )/,
        () => mPl(M.payDate, b.addDays(M.payDate, 7), 'dans la semaine après ' + M.payNom, {paye: true})
      ],
      [
        / (?:a |le jour de )(?:la |ma )(?:prochaine )?(?:paye|paie) /,
        () => mJour(M.payDate, 'le jour de ta paye (' + b.fj(M.payPrevue) + ')')
      ],
      [
        / (?:la )?veille de (?:la |ma )?(?:paye|paie) /,
        () => mJour(b.addDays(M.payDate, -1), 'la veille de ta paye (' + b.fj(b.addDays(M.payDate, -1)) + ')')
      ],
      [
        new RegExp(' (?:le |du )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) (?:dernier|passe) '),
        (m) => mJour(jourSem(m[1], -1), m[1] + ' dernier')
      ],
      [
        new RegExp(' (?:le )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) prochain '),
        (m) => mJour(jourSem(m[1], 1), m[1] + ' prochain')
      ],
      // « combien j'ai dépensé lundi ? » : ce lundi-là ; « le lundi », « les lundis », « lundi ou samedi » : tous
      [
        (s) => {
          const m = s.match(
            / (\S+) (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: (?:soir|matin|midi|apres midi))? (?!prochain |dernier |passe |ou |et |que |\d)/
          );
          return m && !/^(?:le|les|un|des|du|chaque|tous|ou|et|que|mes|au|semaine)$/.test(m[1])
            ? {0: m[0].slice(m[1].length + 1), index: m.index + m[1].length + 1, w: m[2]}
            : null;
        },
        (m) => {
          const d = jourSem(m.w, devant || (!HIER.test(s) && DEMAIN.test(s)) ? 1 : -1);
          return mJour(d, m.w + ' ' + b.fj(d));
        }
      ],
      [
        / (?:le |du )(1er|\d{1,2})(?= (?!euros|fois|%|pourcent|derni|jours|mois))/,
        (m) => (parseInt(m[1], 10) >= 1 && parseInt(m[1], 10) <= 31 ? mJour(jm(parseInt(m[1], 10))) : null)
      ]
    ];
    const rv = NEO.jalons && NEO.jalons.periodes(s);
    if (rv) {
      P.push(Object.assign(rv.p, {pos: rv.de}));
      s = s.slice(0, rv.de) + ' ¤ ' + s.slice(rv.a).replace(/^ */, '');
    } // « depuis la voiture » : un repère de vie vaut une date
    for (let t = 0; t < 4; t++) {
      let ok = false;
      for (const [re, f] of R) {
        const m = typeof re === 'function' ? re(s) : s.match(re);
        if (!m) continue;
        const p = f(m);
        if (!p) continue;
        p.pos = m.index;
        P.push(p);
        s =
          s.slice(0, m.index) +
          (/ (?:et|ou|vs|contre) /.test(' ' + m[0].trim().split(' ')[0] + ' ') ? ' ' : '') +
          ' ¤ ' +
          s.slice(m.index + m[0].length).replace(/^ */, '');
        s = s.replace(/  +/g, ' ');
        ok = true;
        break;
      }
      if (!ok) break;
    }
    P.sort((x, y) => x.pos - y.pos);
    if (
      fut &&
      P.length === 2 &&
      P[0].un &&
      P[1].un &&
      b.nextM(P[0].a.slice(0, 7)) === P[1].a.slice(0, 7) &&
      !/ (?:ou|vs|contre|entre|difference|compar\w*|plus|moins) /.test(s)
    )
      P.splice(0, 2, Object.assign(mPm(P[0].a.slice(0, 7), P[1].a.slice(0, 7)), {pos: P[0].pos}));
    return {s, P, tout, mMois, mAn, mJour, der, plusM};
  }

  /* ---------- 3. de quoi tu parles : postes, enseignes, villes ---------- */
  const SYN = [
    [
      ['Tabac'],
      'tabac|tabacs|clope|clopes|cigarette|cigarettes|cig|garette|garettes|cigare|cigares|fumer|fume|fumes|fumee|paquet de clopes|paquets de clopes|paquet de cigarettes|paquets de cigarettes|paquet|paquets|clop|clops'
    ],
    [
      ['Essence'],
      'essence|gasoil|gazole|diesel|carburant|plein|pleins|plein d essence|pleins d essence|pompe|station service|station essence|sans plomb|je roule|je conduis'
    ],
    [['Courses'], 'courses|course|supermarche|supermarches|epicerie|epiceries|boulangerie|boulangeries|pain|provisions'],
    [
      ['Restauration rapide'],
      'fast food|fast foods|fastfood|fastfoods|restauration rapide|restauration|restau|restaus|kebab|kebabs|tacos|burger|burgers|pizza|pizzas|snack|snacks|resto|restos|restaurant|restaurants|sushi|sushis|mange|manges'
    ],
    [
      ['Courses', 'Restauration rapide'],
      'bouffe|nourriture|manger|alimentaire|alimentation|bouffer|graille|repas|la bouffe',
      'en nourriture (courses et restauration rapide)'
    ],
    [
      ['Sorties et loisirs'],
      'sortie|sorties|sorties et loisirs|loisir|loisirs|bar|bars|soiree|soirees|boite|boites|cinema|cinemas|cine|fete|fetes|sortir|je sors|on sort'
    ],
    [['Jeux vidéo'], 'jeux video|jeu video|jeux videos|jeu|jeux|gaming|console|consoles|je joue'],
    [['Transports'], 'transport|transports'],
    [['Téléphone'], 'telephone|telephones|forfait|forfaits|forfait mobile|telephonie|mobile|portable|tel', 'en téléphone'],
    [['Téléphone et internet'], 'internet|box|box internet|fibre|wifi|adsl'],
    [['Assurance téléphone'], 'assurance telephone|assurance du telephone|assurance portable|assurance mobile|assurance de telephone'],
    [['Apple Music + iCloud'], 'apple music|icloud|musique'],
    [['Claude Max'], 'claude max|claude|ia|intelligence artificielle|abonnement claude'],
    [
      ['Coiffeur et vêtements'],
      'coiffeur|coiffeurs|barbier|coiffure|vetement|vetements|fringue|fringues|habits|habit|sape|sapes|chaussures|chaussure|baskets|cheveux'
    ],
    [['Shopping et équipement'], 'shopping|equipement|equipements|materiel'],
    [
      ['Santé'],
      'sante|medecin|medecins|docteur|docteurs|pharmacie|pharmacies|medicament|medicaments|dentiste|psy|psychiatre|hopital|consultation|consultations'
    ],
    [['Sport'], 'sport|salle de sport|la salle|muscu|musculation|gym|fitness'],
    [
      ['Frais bancaires'],
      'frais bancaires|frais de banque|frais de la banque|frais|agios|commissions|commission d intervention|commissions d intervention|penalites|rejets|frais de rejet'
    ],
    [['Logement et énergie'], 'logement|electricite|energie|courant|gaz|facture d electricite|factures d electricite'],
    [['Assurance auto', 'Assurance téléphone'], 'assurance|assurances', 'en assurances'],
    [['Assurance auto'], 'assurance auto|assurance voiture|assurance de la voiture|assurance de voiture'],
    [
      ['Entretien voiture'],
      'entretien voiture|entretien de la voiture|entretien|garage|pneu|pneus|reparation|reparations|vidange|controle technique|mecanicien|garagiste'
    ],
    [
      ["Jeux d'argent et crypto"],
      'jeux d argent|jeu d argent|pari|paris sportifs|loto|crypto|cryptos|bitcoin|casino|grattage|jeux a gratter'
    ],
    [['Études'], 'etudes|etude|ecole|lycee|scolarite'],
    [['Cadeaux'], 'cadeau|cadeaux'],
    [['Voyages'], 'voyage|voyages|hotel|hotels|vacances'],
    [["Retraits d'espèces"], 'retrait|retraits|retire|retires|especes|liquide|distributeur|dab|retraits d especes|retrait d especes'],
    [['Aides (CAF)'], 'caf|apl|la caf'],
    [
      ['À identifier'],
      'a identifier|non identifie|non identifies|non identifiees|inconnu|inconnus|inconnue|inconnues|pas identifie|pas identifiees'
    ],
    [['Abonnements et achats en ligne'], 'achats en ligne|achat en ligne']
  ];
  /* un mot plus précis que son poste : la pharmacie n'est pas toute la santé, une pizza n'est pas tous tes restos. Quand le nom du
     magasin le dit (« Pharmacie… », « … Kebab », une grande enseigne), seuls ces paiements répondent.
     [clé, les mots dits, le poste, ce qui le prouve dans le nom, dans la phrase, en titre] */
  const ETROITS = [
      ['pharmacie', 'pharmacie|pharmacies|medicament|medicaments', 'Santé', 'pharma', 'en pharmacie', 'Pharmacie'],
      [
        'medecin',
        'medecin|medecins|docteur|docteurs|consultation|consultations',
        'Santé',
        '\\b(?:dr|docteurs?|medecins?|medicale?|cabinet|consultations?|doctolib|generaliste|psychiatre)\\b',
        'chez le médecin',
        'Médecin'
      ],
      ['psy', 'psy|psychiatre', 'Santé', 'psych', 'chez le psy', 'Psy'],
      ['dentiste', 'dentiste', 'Santé', 'dentiste|dentaire|orthodon|stomato', 'chez le dentiste', 'Dentiste'],
      ['hopital', 'hopital', 'Santé', 'hopital|hospital|clinique|\\bch[ur]\\b', "à l'hôpital", 'Hôpital'],
      [
        'cinema',
        'cinema|cinemas|cine',
        'Sorties et loisirs',
        'cine|\\bugc\\b|\\bpathe\\b|\\bcgr\\b|megarama|kinepolis|gaumont|\\bmk2\\b',
        'au cinéma',
        'Cinéma'
      ],
      [
        'boulangerie',
        'boulangerie|boulangeries|pain',
        'Courses',
        'boulang|\\bpain\\b|\\bbread\\b|patisser|viennois|brioche|\\bpaul\\b|marie blachere|mie caline',
        'en boulangerie',
        'Boulangerie'
      ],
      ['kebab', 'kebab|kebabs', 'Restauration rapide', 'kebab|\\bdoner\\b|\\bberliner\\b', 'en kebabs', 'Kebabs'],
      ['pizza', 'pizza|pizzas', 'Restauration rapide', 'pizz|\\bdomino', 'en pizzas', 'Pizzas'],
      [
        'burger',
        'burger|burgers',
        'Restauration rapide',
        'burger|mc ?donald|\\bmcdo|king marcel|five guys|big fernand|\\bquick\\b',
        'en burgers',
        'Burgers'
      ],
      ['tacos', 'tacos', 'Restauration rapide', '\\bo?tacos?\\b', 'en tacos', 'Tacos'],
      ['sushi', 'sushi|sushis', 'Restauration rapide', 'sushi|\\bmaki', 'en sushis', 'Sushis'],
      ['pneu', 'pneu|pneus', 'Entretien voiture', 'pneu|euromaster', 'en pneus', 'Pneus'],
      [
        'crypto',
        'crypto|cryptos|bitcoin',
        "Jeux d'argent et crypto",
        'coinbase|binance|crypto|bitcoin|kraken|bitpanda|bitstack|bitvavo',
        'en crypto',
        'Crypto'
      ],
      [
        'loto',
        'loto|grattage|jeux a gratter',
        "Jeux d'argent et crypto",
        '\\bfdj\\b|loto|francaise des jeux|illiko',
        'à la loterie',
        'Loterie'
      ],
      [
        'pari',
        'pari|paris sportifs',
        "Jeux d'argent et crypto",
        '\\bpmu\\b|winamax|betclic|unibet|parions|zebet|\\bbwin\\b',
        'en paris sportifs',
        'Paris sportifs'
      ],
      ['casino', 'casino', "Jeux d'argent et crypto", 'casino', 'au casino', 'Casino']
    ],
    // ceux que le nom d'un magasin ne dit pas toujours : tout le poste répond, et je le précise
    FLOUS = new Set(
      (
        'bar bars boite boites soiree soirees snack snacks supermarche supermarches epicerie epiceries vetement vetements fringue fringues habits habit sape sapes chaussures chaussure baskets ' +
        'coiffeur coiffeurs barbier coiffure cheveux console consoles electricite courant gaz garage mecanicien garagiste reparation reparations vidange hotel hotels'
      ).split(' ')
    ),
    // « combien j'ai mangé de pizzas ? » : le verbe ne dit pas quoi
    VERBE_SEUL = /^(?:manges?|sortir|je sors|on sort|fumer|fumes?|je joue|je roule|je conduis)$/;
  /* des choses que ta banque ne nomme jamais : elle donne le magasin, pas ce que tu y prends. Chacune a pourtant un poste le plus proche,
     qui sert à deviner le poste d'une dépense dictée et à répondre autre chose que « zéro » ou « tout » */
  const OBJETS = [
    [
      'Courses',
      'lait|eau|jus|soda|coca|biere|vin|rhum|whisky|vodka|champagne|alcool|viande|poulet|poisson|legume|fruit|riz|pates|oeuf|fromage|yaourt|beurre|farine|sucre|chocolat|gateau|gateaux|bonbon|chips|biscuit|cereale|glace|surgeles|conserve|epice|sopalin|mouchoir|eponge|menage|menager|lessive|shampoing|shampooing|savon|dentifrice|deodorant|rasoir|hygiene|croquette|litiere|baguette|croissant'
    ],
    ['@enfant', 'couche|biberon|poussette|doudou|jouet|creche|nounou|babysitter|sitter|puericulture'],
    ['Restauration rapide', 'cantine|livraison|dejeuner|diner|brunch'],
    ['Voyages', 'avion|airbnb|auberge|camping'],
    [
      'Sorties et loisirs',
      'concert|musee|theatre|spectacle|bowling|karting|billard|piscine|parc|zoo|plage|discotheque|festival|match|stade|plongee|excursion|paintball|cafe|verre|apero|aperitif|cocktail|chicha'
    ],
    [
      'Santé',
      'lunettes|lentille|opticien|optique|ophtalmo|ophtalmologue|kine|osteo|osteopathe|labo|laboratoire|analyse|radio|irm|scanner|vaccin|ambulance|urgence|infirmier|infirmiere|doliprane|sirop|soin|ordonnance|gynecologue|pediatre|dermato|dermatologue|orthodontiste|preservatif'
    ],
    ['Transports', 'parking|parcmetre|stationnement|peage|autoroute|velo|ferry|navette'],
    ['Entretien voiture', 'batterie|courroie|frein|plaquette|amortisseur|ampoule|lavage|embrayage|jante|carrosserie|revision'],
    [
      'Shopping et équipement',
      'meuble|matelas|lit|canape|chaise|table|frigo|refrigerateur|machine|aspirateur|television|tele|tv|ventilateur|clim|climatiseur|ordinateur|ordi|pc|ecran|souris|clavier|cable|chargeur|casque|ecouteurs|enceinte|tablette|informatique|hightech|high|electronique|electromenager|outil|bricolage|quincaillerie|jardinage|livre|bd|manga|papeterie|valise|sac|montre|bijou|bijoux|drap|serviette|vaisselle|casserole|poele|deco|decoration|fleur|plante|bougie'
    ],
    ['Jeux vidéo', 'manette|skin|fortnite|steam|nintendo|switch|xbox|fifa'],
    [
      'Coiffeur et vêtements',
      'tshirt|pantalon|jean|robe|chemise|pull|veste|manteau|maillot|short|calecon|chaussette|casquette|maquillage|cosmetique|manucure|ongle|epilation|tatouage|piercing|coupe|beaute'
    ],
    ['Abonnements et achats en ligne', 'application|appli|logiciel|film|serie|streaming|hebergement|domaine'],
    ['Études', 'formation|fourniture|cahier|stylo|cartable|photocopie|inscription'],
    ['Cadeaux', 'anniversaire|mariage'],
    ['', 'chat|chien|chaton|chiot|animal|animaux|croquette|litiere|veterinaire|veto|poisson|lapin|hamster|oiseau']
  ];
  let OBJ = null;
  // le poste le plus proche d'une chose, parmi ceux de ton budget
  const objet = (w) => {
    if (!OBJ) {
      OBJ = new Map();
      OBJETS.forEach(([k, m]) => m.split('|').forEach((x) => OBJ.set(x, k)));
    }
    const k = OBJ.get(w) || OBJ.get(w.replace(/[sx]$/, ''));
    if (!k) return null;
    const M = NEO.M,
      connu = new Set(Object.keys(NEO.base(M).cats).concat((M.D.enveloppes || []).map((e) => e.categorie)));
    if (k === '@enfant') return connu.has((B().PERSO || {}).enfant) ? B().PERSO.enfant : null;
    return B().nomsDe(k, connu)[0] || null;
  };
  // une chose de tous les jours, avec ou sans poste : « chat » dans un virement, c'est le nom de quelqu'un
  const estObjet = (w) => (objet(w), OBJ.has(w) || OBJ.has(w.replace(/[sx]$/, '')));
  /* un mot de ta question, comme tu l'as écrit : « chèques », pas « cheques » */
  const ditsDe = (q) => {
      const D = {};
      String(q || '')
        .split(/[\s,;:!?.()"«»/]+/)
        .forEach((t0) => {
          const t = t0.replace(/^(?:[dlcjnmts]|qu)['’]/i, '').replace(/['’]$/, '');
          t.split('-')
            .concat(t)
            .forEach((u) => {
              const k = NEO.plat(u).trim();
              if (k && k !== u && !D[k]) D[k] = u.length > 3 && u === u.toUpperCase() ? u.toLowerCase() : u;
            });
        });
      return D;
    },
    ditDe = (c, w) => (c.dits && c.dits[w.trim()]) || w.trim(),
    enMots = (c) => (c.chose ? c.chose.dit : c.mots.map((w) => ditDe(c, w)).join(' '));
  const GRP = [
    ['Charges fixes', 'charges fixes|charge fixe|depenses fixes|fixes', 'en charges fixes'],
    ['Vie courante', 'vie courante|vie de tous les jours|depenses courantes|quotidien', 'en vie courante'],
    ['Plaisirs', 'plaisir|plaisirs|kiff|kiffs|se faire plaisir|me faire plaisir', 'en plaisirs']
  ];
  // un moyen de transport nomme ses transporteurs, pas toute la catégorie : « train » ne compte ni le bus ni la trottinette
  const FAMILLES = [
    [
      /^(sncf|ouigo|trainline|ter|tgv|inoui|eurostar|thalys|trenitalia|renfe|deutsche bahn)\b/,
      'train|trains|billet de train|billets de train|gare',
      'en train'
    ],
    [
      /^(tcl|ratp|navigo|fil bleu|divia|stas|tbm|tisseo|rtm|tam|star|tan|naolib|ilevia|karu ?lis|cts|lignes? d azur|t2c|twisto|astuce|semitan|transpole|idelis|stan|soleia|tag|m reso|sibra|bibus|setram|irigo|zest|palmbus|spl r|spl relation|agence tpv|flixbus|blablacar bus)\b/,
      'bus|metro|tram|tramway|transports en commun|ticket de metro|tickets de metro|ticket de bus|tickets de bus|abonnement de transport',
      'en bus, métro et tram'
    ],
    [/^(dott|trotte|lime|tier|voi|bird|pony|velib|velo v|cyclocity)\b/, 'trottinette|trottinettes|velo en libre service', 'en trottinette'],
    [/^(uber|bolt|heetch|g7|freenow|marcel|kapten)(?! eats?| one)\b/, 'taxi|taxis|vtc|chauffeur', 'en taxi et VTC'],
    [/^(blablacar|karos|klaxit)(?! bus)\b/, 'covoiturage|covoiturages', 'en covoiturage'],
    [
      /^(air |corsair|french bee|transavia|easyjet|ryanair|volotea|vueling|klm|lufthansa|level|delta air|american airlines|iberia|tap portugal)/,
      'avion|avions|billet d avion|billets d avion|vol|vols',
      'en avion'
    ]
  ];
  const ALIAS = {
    'mcdonald s': 'MCDONALD S',
    mcdonald: 'MCDONALD S',
    mcdonalds: 'MCDONALD S',
    'uber eat': 'UBER EATS',
    ubereats: 'UBER EATS',
    ubereat: 'UBER EATS',
    carouf: 'CARREFOUR',
    carrouf: 'CARREFOUR',
    bk: 'BURGER KING',
    psn: 'PLAYSTATION',
    'playstation store': 'PLAYSTATION',
    ps5: 'PLAYSTATION',
    navigo: 'RATP NAVIGO',
    ratp: 'RATP NAVIGO'
  };
  // les noms de lieux ne sont pas dans ce fichier public : ils viennent des repères privés {zones: {nom: {mots, nom, ici}}}
  const zonesR = () => ((window.MARCHANDS && window.MARCHANDS.reperes) || {}).zones || {},
    HEXA = 'metropole|hexagone|l hexagone|en france';
  // des mots bien écrits qui ressemblent à une enseigne : « expire » n'est pas « L'Empire », « clause » n'est pas « Claude »
  // les mots de la famille et des amis
  const GENS = new Set(
    'frere freres soeur soeurs pere peres papa mere meres mamie mamies papi papis papy oncle oncles tante tantes cousin cousins cousine cousines neveu neveux niece nieces copain copains copine copines ami amis amie amies pote potes voisin voisins voisine voisines collegue collegues'.split(
      ' '
    )
  );
  const JUSTES = new Set(
    'annule annuler annulee appel appels appeler augmentation augmentations bouton boutons celles clair claires clause clauses consultes controle controles controler courante courte courts courtois demarche demarcher demarches demande demandes depend dependre developpement developpeur developpeurs devine deviner dimanche dimanches divise diviser duree durees entreprise entreprises entretiens espace espaces etudiant etudiante etudiants etudie expire expirent expirer expiration express ferai feter files fixer fixee fixees grace grille habite habites imprevu imprevus interdit interdite interets interet interne internes jeune jeunes libere liberer libres litre litres livre livres marge marges masse meteo metre metres mobilite module montrent page pages parmi piste pistes plain point points porte portes possible prevision previsions prive privee privees probable probables producteur recue recues remet remettre reparti restera resterait resterai saisie saisies saisir saisis salarie salaries sortis traine trait traits transfert transferts versement versements vital vitale vraiment'.split(
      ' '
    )
  );
  // un nom d'enseigne qui est aussi un mot courant ne compte que derrière « chez », « à » ou « station »
  const AMBIGU = new Set(
    'total paul courir splash oasis francois triangle victoria heat loisirs boulange areas los cabinet pharmacie virement t drift orange apple free arti aliv pacific label king plus maison comptoir express market boutique sport casino deezer vital centre place jardin commission frais cotisation retrait cheque compte carte achat commerce remboursement nouvelle numero telephone essence toi ton pneu tabac bar station rose'.split(
      ' '
    )
  );
  ['orange', 'apple', 'free'].forEach((x) => AMBIGU.delete(x));
  const VIDES = new Set(
    'tenu tenue tenus tenues libre libres rappelle rappelles rappeler redis redire vis vit vivre vivres vivais survivre bouge bouges bouger bougent stagne dehors vont vais devrait devraient risque risquent explosent explosion exploses explosee explosees depasse depasses depassee depassees depasser restera resteront resterait je tu il elle on nous vous ils j t m s l d n c qu y en le la les un une des du de au aux a et ou ouu mais donc car ni or que qui quoi dont quand comment combien pourquoi quel quelle quels quelles est es suis sont etait etais ete etre sera serait serai ai as avais avait avons ont aurai aurais aura avoir eu ce cet cette ces ca cela ceci mon ma mes ton ta tes son sa ses leur leurs moi toi lui me te se si ne pas plus moins tres trop peu bien mal tout toute tous toutes chaque autre autres meme memes encore deja jamais toujours souvent parfois environ peu pres presque seulement juste dans sur sous avec sans pour par chez vers entre depuis pendant avant apres jusque jusqu contre comme alors aussi ainsi puis ensuite enfin voila voici oui non ok stp svp merci salut bonjour coucou hey dis dit dire donne donner donnes montre montrer montres affiche afficher voir vois regarde veux voudrais peux peut puis pouvoir pourrais savoir sais fais fait faire faut falloir mets mettre met prend prendre prends vais va aller allez passe passer passent parti partis part parts argent sous thune thunes fric ble pognon euros euro montant montants somme sommes total totaux chiffre chiffres depense depenses depenser depensais depensee depensees coute coutent couter coutes cout couts coutait paye payes payer payee paie paies achat achats achete acheter achetes acheteee claque claquer crame cramer sorti gaspille gaspiller lache lacher utilise recu recus recoit recois recevoir touche touches toucher gagne gagner gagnes entre rentre rentrer revenu revenus salaire salaires solde soldes compte comptes banque bancaire reste rester restent restant disponible budget budgets enveloppe enveloppes fois nombre nb operation operations transaction transactions paiement paiements mouvement mouvements ligne lignes liste moyenne moyen moyennes general habitude habituel habituellement normal normalement typique mois jour jours semaine semaines an ans annee annees date dates periode heure heures matin soir nuit premier premiere premiers premieres dernier derniere derniers dernieres prochain prochaine prochains prochaines plusieurs gros grosse grosses grand grande grands petit petite petits cher chere chers cheres max maximum min minimum record top pire meilleur meilleure mieux bas haut eleve eleves pic compare comparer comparaison comparatif rapport difference differences ecart ecarts versus vs evolution evolue evoluer evolution courbe tendance graphique historique detail details repartition poste postes categorie categories classement marchand marchands magasin magasins enseigne enseignes boutique boutiques endroit endroits lieu lieux ville villes quelle augmente augmentes augmenter baisse baisser explose exploser autant beaucoup truc trucs chose choses question reponse calcule calculer estime estimer resume resumer bilan recap recapitulatif raconte explique expliquer dette dettes dois devoir doit doivent rembourser rembourse rendre rends rendu abonnement abonnements abo abos prelevement prelevements automatique automatiques mensuel mensuels mensuelle echeance echeances prevu prevue prevus venir tomber tombe tombent passera decouvert negatif rouge zero epargne epargner economise economiser economies economie cote garder garde possible envie besoin projet projets combien ouvre ouvrir page ecran onglet aide aider maintenant aujourd hui hier demain actuel actuellement cours temps suite fin debut milieu moitie quart facture factures ticket tickets carte cartes virement virements vire virer envoye envoyer envoie envoyes ligne internet magasinage quelqu personne gens effectue effectuer realise realiser enregistre faites notamment surtout concernant niveau cadre type genre sorte vraiment exactement precisement genre pris prise prix valeur vaut tarif arrive atteindre atteint avoir faudra faudrait dessus dessous superieur superieure superieurs superieures inferieur inferieure inferieurs inferieures moins minimale ailleurs partout nulle part lequel laquelle lesquels laquelles autour jusqu aurait auront seras serais seront plutot rien aucun aucune personne note noter ferme es ier eme ieme er alle allee alles venu venue mis mise retire retires retirer eu bu mange manges joue joues commande commandes commander prends regarder trouve trouver cherche chercher truc bidule combien deja vu oublie oublier bon alors est ce quoi c weekend week end joursemaine tenir tiens fini finir finis vient sortir boucler manquer salut bonsoir pourcent pourcentage taux proportion parait semble permet permettre offrir payerai achete quotidiennement hebdomadaire annuel annuelle annuels par bientot prochainement tantot imminent imminente imminents imminentes incessamment arriver arrivent arrivera arriveront partir partira partiront sortira sortiront sortant preleve prelever preleves prelevee prelevees debite debiter debites debitee restait restaient restais pourrai change changes changer changent attend attends attendre attendu attendus attendue attendues suivant suivante suivants suivantes futur future futurs devra devrai devrais devront durera durer finirai tiendra tiendrai pourra pourras pourront instant moment moments journee journees matinee regler regle regles reglee reglees globalement generalement ordinaire ordinairement regulierement recemment lendemain surlendemain synthese apercu vue correct serein please objectif objectifs cible pense penses penser penserais avis opinion trouves logique raisonnable abuse exagere inquietant inquietante anormal anormale grave augmentent augmentee augmentees baissent baissee baissees diminue diminuent diminuer diminues double doublent doubler triple grimpe grimpent grimper monte montent monter gonfle gonflent chute chutent recule reculent tellement enormement tant excessif excessive excessives davantage analyse analyser juge juges juger commente bizarre'.split(
      ' '
    )
  );
  let LEX = null,
    LEXM = null;
  function lexique(M) {
    if (LEXM === M) return LEX;
    const X = NEO.base(M),
      b = B(),
      P = b.PERSO || {},
      amb = new Set(AMBIGU),
      L = new Map(),
      prio = new Map(),
      connu = new Set(Object.keys(X.cats).concat((M.D.enveloppes || []).map((e) => e.categorie)));
    Object.keys(X.villes).forEach((v) =>
      plat(v)
        .split(' ')
        .forEach((w) => {
          if (w.length > 3) amb.add(w);
        })
    );
    const met = (ph, e, p) => {
      ph = plat(ph);
      if (!ph) return;
      if (prio.has(ph) && prio.get(ph) >= p) return;
      prio.set(ph, p);
      L.set(ph, e);
    };
    const reels = (L0) => [].concat(...L0.map((c) => B().nomsDe(c, connu)));
    connu.forEach((c) => {
      if (c !== 'Revenus' && c !== 'Salaire') met(c, {t: 'cat', v: [c]}, 5);
    });
    SYN.forEach(([cats, mots, nom]) => {
      const v = reels(cats);
      if (v.length) mots.split('|').forEach((w) => met(w, {t: 'cat', v, nom}, 4));
    });
    GRP.forEach(([g, mots, nom]) => mots.split('|').forEach((w) => met(w, {t: 'grp', v: [g], nom}, 4)));
    if (P.voiture) {
      const v = reels(['Essence', 'Entretien voiture', 'Assurance auto']),
        nom = 'pour ta voiture (' + v.map((c) => c.replace(/ \(.*/, '').toLowerCase()).join(', ') + ')';
      ['voiture', 'auto', 'caisse', 'bagnole', P.voiture].forEach((w) => met(w, {t: 'cat', v, nom, voiture: true}, 4));
    }
    if (P.enfant && connu.has(P.enfant))
      ['mon fils', 'fils', 'mon enfant', 'mon petit', 'mon bebe', 'bebe', P.enfant].forEach((w) =>
        met(w, {t: 'cat', v: [P.enfant], nom: 'pour ' + P.enfant}, 5)
      );
    const G = Object.values(X.marchands),
      mots = {};
    G.forEach((g) => {
      new Set(plat(g.nom).split(' ')).forEach((w) => {
        // « mon frère » n'est pas « Untel et Frères »
        if (w.length >= 5 && !GENS.has(w)) (mots[w] = mots[w] || []).push(g);
      });
    });
    const ent = (g) => ({t: 'march', v: [g.cle], nom: null, g});
    G.forEach((g) => {
      const n = plat(g.nom),
        x0 = g.L[0];
      // le virement de ton loyer n'est pas une personne : c'est la charge de ce nom
      if (
        x0 &&
        x0.grp === 'Charges fixes' &&
        g.L.every((o) => o.type === 'virement' && o.cat === x0.cat) &&
        (plat(x0.cat) + ' ').startsWith(n + ' ')
      )
        return met(n, {t: 'cat', v: [x0.cat]}, 4);
      met(n, ent(g), amb.has(n) ? 1 : 3 + Math.min(0.9, g.L.length / 100));
      const court = plat(g.nom.replace(/\(.*?\)/g, ''));
      if (court !== n && court.length > 2) met(court, ent(g), 3);
      g.nom.split(' / ').forEach((x) => {
        if (plat(x) !== n) met(x, ent(g), 3);
      });
      const sans = n.replace(/^(le|la|les|l) /, '');
      if (sans !== n && sans.length > 4) met(sans, ent(g), 2);
    });
    Object.keys(mots).forEach((w) => {
      if (amb.has(w) || VIDES.has(w)) return;
      const L2 = mots[w];
      if (L2.length === 1) met(w, ent(L2[0]), 2);
      else if (L2.length <= 4 && !/^(chez|boul|market|cash|super|pizza|sushi|kebab|poulet)/.test(w))
        met(w, {t: 'march', v: L2.map((g) => g.cle), nom: 'chez « ' + w + ' »'}, 1.5);
    });
    // « la console » : si tes paiements la nomment, c'est l'objet que tu cherches, pas la boutique de jeux
    const nommee = (a) => a === 'ps5' && X.L.some((x) => x.cle !== ALIAS[a] && x.txt.includes(' ' + a + ' '));
    for (const a in ALIAS) if (X.marchands[ALIAS[a]] && !nommee(a)) met(a, ent(X.marchands[ALIAS[a]]), 4.5);
    FAMILLES.forEach(([re, mots, nom]) => {
      const v = G.filter((g) => re.test(plat(g.nom))).map((g) => g.cle);
      if (v.length) mots.split('|').forEach((w) => met(w, {t: 'march', v, nom, famille: true, g: X.marchands[v[0]]}, 4.5));
    });
    if (connu.has('Revenus') || connu.has('Salaire'))
      ['salaire', 'salaires', 'paye', 'paie', 'paies', 'fiche de paie'].forEach((w) =>
        met(w, {t: 'cat', v: ['Revenus', 'Salaire'], nom: 'de salaire', salaire: true}, 5)
      );
    const MM = X.marchands[plat(P.proche).toUpperCase()];
    ['maman', 'ma mere', 'ma maman', 'mere', 'daronne', 'ma daronne'].forEach((w) => {
      if (MM) met(w, ent(MM), 5);
      else
        met(
          w,
          {
            t: 'cat',
            v: [...connu].filter((c) => / maman$/.test(c)),
            nom: 'avec ta mère',
            maman: true
          },
          5
        );
    });
    // « ma belle-mère », « ma grand-mère » : ce n'est pas ta mère. Sans opération à ce nom, il n'y a rien à compter
    ['belle mere', 'grand mere'].forEach((w) => {
      const nom = 'Ta ' + w.replace(' mere', '-mère'),
        cle = '¤' + w.toUpperCase(),
        g = G.find((x) => plat(x.nom).replace(/^ta /, '') === w) || {cle, nom, L: [], cats: {}, fantome: 1};
      ['', 'ma ', 'la '].forEach((d) => met(d + w, ent(g), 5));
    });
    Object.keys(X.villes).forEach((v) => {
      met(v, {t: 'ville', v: [v]}, 6);
      met(v.replace(/^(Le|Les|La) /, ''), {t: 'ville', v: [v]}, 6);
    });
    const Z = zonesR();
    Object.keys(Z).forEach((z) => {
      if (X.zones[z] && Z[z].mots) Z[z].mots.split('|').forEach((w) => met(w, {t: 'zone', v: [z], nom: Z[z].nom}, 6));
    });
    if (Object.keys(Z).some((z) => Z[z].ici))
      HEXA.split('|').forEach((w) =>
        met(w, {t: 'zone', v: Object.keys(X.zones).filter((z) => !(Z[z] && Z[z].ici)), nom: "dans l'Hexagone"}, 6)
      );
    LEX = {L, prio, amb, max: 6, cles: Array.from(L.keys())};
    LEXM = M;
    return LEX;
  }
  function entites(s, M, enCours) {
    const X = lexique(M),
      W = s.trim().split(' '),
      E = [],
      libres = [];
    let i = 0;
    while (i < W.length) {
      let ok = false;
      for (let k = Math.min(X.max, W.length - i); k > 0 && !ok; k--) {
        const ph = W.slice(i, i + k).join(' '),
          e = X.L.get(ph);
        if (!e) continue;
        const av = W[i - 1] || '';
        if (X.amb.has(ph) && X.prio.get(ph) <= 1 && !/^(chez|station|magasin)$/.test(av)) continue;
        if (VIDES.has(ph) && e.t === 'march' && !/^(chez|station)$/.test(av)) continue;
        if (/^(achat|achats) en ligne$/.test(ph) && /sur internet/.test(s)) continue;
        E.push(Object.assign({mot: ph, pos: i}, e));
        i += k;
        ok = true;
      }
      if (!ok) {
        libres.push({w: W[i], i});
        i++;
      }
    }
    // ce qui reste : une faute de frappe, le début d'un nom, ou un mot à chercher dans les libellés
    const mots = [],
      libre = (t) => !!t && t !== '¤' && !/^[\d@]/.test(t) && !VIDES.has(t),
      pris = new Set(),
      face = /\b(?:plus|moins|autant)\b.*\bqu(?:e|i)? /.test(s); // « plus dans un magasin que dans un autre »
    // un nom en plusieurs mots se cherche entier, sinon « super » trouve la supérette et « price » devient « prime »
    libres.forEach(({w, i: pos}, k) => {
      if (
        !(/^(?:chez|magasin|enseigne)$/.test(W[pos - 1] || '') || (face && /^(?:a|au)$/.test(W[pos - 1] || ''))) ||
        !libre(w) ||
        pris.has(pos)
      )
        return;
      const S = [w];
      while (libres[k + S.length] && libres[k + S.length].i === pos + S.length && libre(W[pos + S.length])) S.push(W[pos + S.length]);
      if (
        S.length < 2 ||
        X.cles.some((x) => !x.includes(' ') && w.length >= 5 && x[0] === w[0] && X.prio.get(x) > 1 && NEO.ecart(w, x, 1) <= 1)
      )
        return;
      S.forEach((_, j) => pris.add(pos + j));
      mots.push(S.join(' '));
    });
    libres.forEach(({w, i: pos}) => {
      if (pris.has(pos)) return;
      if (w === '¤' || w.length < 3 || /^\d/.test(w) || /^@/.test(w) || VIDES.has(w)) return;
      const dernier = pos === W.length - 1,
        X1 = X.cles;
      if (enCours && dernier) {
        const c = X1.filter((x) => x.startsWith(w) && X.prio.get(x) > 1).sort(
          (x, y) => X.prio.get(y) - X.prio.get(x) || x.length - y.length
        )[0];
        if (c) {
          E.push(Object.assign({mot: c, pos, partiel: true}, X.L.get(c)));
          return;
        }
      }
      let best = null,
        bd = 9;
      // « films », « taxes », « châteaux » : des mots bien écrits, pas « fils », « taxis » et « cadeaux » avec une faute ; seul un pluriel les rapproche
      const juste = JUSTES.has(w),
        courant = !juste && !!window.COURANTS && window.COURANTS.has(w),
        // « j'habitais » n'est pas « habits » mal écrit : une terminaison de verbe se garde
        verbe = w.length > 5 && (w.match(/(?:er(?:ai|as|a|ons|ez|ont|ais|ait|aient)|ais|ait|aient|iez)$/) || [])[0];
      if (w.length >= 5 && !juste)
        for (const x of X1) {
          if (
            x.includes(' ') ||
            (x[0] !== w[0] && !(/^f/.test(w) ? /^ph/.test(x) : /^s[ei]/.test(w) ? /^c[ei]/.test(x) : /^[kq]/.test(w) && /^c/.test(x))) ||
            X.prio.get(x) <= 1 ||
            (verbe && !x.endsWith(verbe)) ||
            (courant && w + 's' !== x && x + 's' !== w && w + 'x' !== x && x + 'x' !== w)
          )
            continue;
          const t = w.length >= 8 ? 2 : 1,
            d = NEO.ecart(w, x, t);
          if (d <= t && (d < bd || (d === bd && X.prio.get(x) > X.prio.get(best)))) {
            bd = d;
            best = x;
          }
        }
      if (!best && !juste && !courant && w.length >= 5)
        for (const v of VIDES) if (v.length >= 5 && v[0] === w[0] && NEO.ecart(w, v, 1) <= 1) return; // « depencer » : un mot courant mal écrit
      // un mot inconnu devant, et le second qui ressemble à une autre enseigne : c'est un seul nom
      const suite = best && X.L.get(best).t === 'march' && W[pos - 1] && mots[mots.length - 1] === W[pos - 1];
      if (suite) mots[mots.length - 1] += ' ' + w;
      else if (best) E.push(Object.assign({mot: best, pos, corrige: w}, X.L.get(best)));
      else mots.push(w);
    });
    E.sort((x, y) => x.pos - y.pos);
    const cleE = (x) => x.t + '|' + x.v.join('|');
    // « en essence et chez un tel » : un « et » entre les deux, et ils s'ajoutent (voir `termes`). On retient à qui il se joint :
    // la même enseigne reprise seule, plus loin, ne traîne pas ce « et »
    E.forEach((x, i) => {
      const a = E[i - 1];
      if (a && W.slice(a.pos + (a.corrige ? 1 : a.mot.split(' ').length), x.pos).some((w) => /^(?:et|ou|plus|puis)$/.test(w)))
        x.et = E.find((y) => cleE(y) === cleE(a)).pos + 1;
    });
    // « combien j'ai mangé au resto » : deux mots, un seul poste
    const seuls = E.filter((x, i) => {
      const j = E.findIndex((y) => cleE(y) === cleE(x));
      if (j < i && x.mot !== E[j].mot) E[j].aussi = (E[j].aussi || []).concat(x.mot);
      return j === i;
    });
    return {E: seuls, mots};
  }
  /* ---------- 4. ce que tu demandes ---------- */
  const ECRANS = [
    ['mon mois|le mois en detail', 'dossier', 'mois'],
    ['mon cap|cap|objectifs|mes objectifs', 'dossier', 'cap'],
    ['veille|la veille|actualites', 'dossier', 'veille'],
    ['bilans|mes bilans|bilans ecrits', 'dossier', 'bilans'],
    ['toutes les operations|les operations|mes operations|releve', 'dossier', 'ops'],
    ['a venir|calendrier|agenda', 'dossier', 'avenir'],
    ['analyse|analyses', 'dossier', 'analyse'],
    ['conseiller|conseils', 'dossier', 'conseil'],
    ['reglages|discussion|parametres|messages', 'dossier', 'agent'],
    ['ma banque|banque en direct', 'dossier', 'agent', 'p6-banque'],
    ['aujourd hui en detail|accueil', 'dossier', 'accueil'],
    ['explorer', 'espace', 'explorer'],
    ['futur|le futur|mon futur|avenir|mon avenir|c est quoi mon (?:futur|avenir)', 'espace', 'futur'],
    ['gagner|opportunites|carte au tresor|rue des gains|enseignes?|pistes', 'espace', 'gagner'],
    ['plan d attaque', 'gagner', 'attaque'],
    ['(?:mes |les |tes )?papiers|mon dossier', 'gagner', 'papiers'],
    ['simulateur d appel|simulateur', 'gagner', 'appel'],
    ['levier salaire|levier', 'gagner', 'levier'],
    ['semaine de travail', 'gagner', 'heures'],
    ['agent|mon agent', 'espace', 'agent'],
    ['maintenant|la ville|ma ville|la mer', 'espace', 'maintenant']
  ];
  const RECU =
      /\b(recu|recus|recois|recevoir|recevais|touche|touches|toucher|gagne|gagnes|gagner|gagnais|encaisse|rentre|rentres|rentree|rentrees|revenu|revenus|salaire|salaires|verse|verses|m a (?:donne|envoye|vire|verse|prete|rembourse|file|rendu)|m ont (?:donne|envoye|vire|verse|prete|rembourse|rendu)|t a (?:donne|envoye))\b/,
    DEP =
      /\b(depens\w*|cout\w*|paye|payes|payer|claqu\w*|cram\w*|sorti|gaspill\w*|lach\w*|achet\w*|achats?|flamb\w*|consomm\w*|perd\w*|mis dans|facture\w*|parti|debit\w*)\b/;
  // les écrans qui se jouent, demandés comme on les demande à quelqu'un : « fais-moi le point », « raconte-moi ma vie », « le film »
  const VOEU =
    '^ (?:(?:montre|lance|joue|ouvre|mets|fais|donne|dis|raconte|affiche)(?: moi| nous)? |(?:je (?:veux|voudrais) |on peut |tu peux )(?:voir |revoir |me (?:montrer|faire|raconter|lancer) )?|(?:re)?voir )?';
  const JEUX = [
    [
      /(?:qu est ce qui a change |quoi de neuf |ce qui a change )?(?:depuis )?(?:ma |la )derniere (?:visite|fois que je suis venue?)/,
      'visite',
      'Depuis ta dernière visite'
    ],
    [/(?:le |mon |un )?film(?: de ma vie)?/, 'film', 'Le film de ta vie'],
    [
      /(?:a |au |faire |(?:re)?joue[rz]? (?:a |au )?|commence(?:r)? |continue(?:r)? |reprend(?:s|re) )?(?:(?:la |ma |une )?traversee(?: en (?:bateau|mer))?|(?:la |ma )?ligne (?:2034|de metro)|(?:le |mon )?metro(?: aerien)?|(?:le |un )?(?:petit )?jeu(?: du (?:bateau|metro|train)| de la (?:mer|ligne)| de mon avenir)?|(?:le |un )?simulateur(?: de vie)?)/,
      'traversee',
      'La ligne 2034'
    ],
    [/(?:ma vie(?: en points?)?|mon histoire(?: en points?)?|l histoire de (?:ma vie|mon compte))/, 'recit', 'Ta vie en points'],
    [
      /(?:le |un |mon )?(?:point(?: du jour| de la journee)?|briefing(?: du (?:jour|matin))?|resume (?:du jour|de la journee))/,
      'point',
      'Le point du jour'
    ],
    [/(?:les |mes )?(?:chapitres|epoques)(?: de ma vie)?/, 'chapitres', 'Les chapitres de ta vie'],
    [/(?:le )?chapitre (\d{1,2})/, 'chapitre', 'Le chapitre'],
    [
      /(?:le |les )?(?:mur des chiffres|deux moteurs(?: un verdict)?|deuxieme moteur|second moteur|verdict(?: des deux moteurs)?)/,
      'verdict',
      'Le mur des chiffres'
    ],
    [/(?:le |mon )?(?:grand livre|livre de comptes?)|(?:la |ma )?(?:balance comptable|comptabilite)/, 'ju-balance', 'Le grand livre'],
    [/(?:essaie de |essayer de |je veux )?(?:le |te )tromper/, 'verdict-tromper', 'Essaie de le tromper'],
    [
      /(?:(?:une |l |mon |ma )affiche|(?:une )?(?:image|photo) (?:a partager|a montrer|sans (?:les )?montants?)|(?:un )?fond d ecran)(?: .*)?/,
      'affiche',
      "L'affiche"
    ],
    [/(?:allume(?:r)? )?(?:la |une )?lampe(?: .*)?|(?:le )?mode (?:bus|lampe)/, 'lampe', 'La lampe'],
    [
      /(?:ouvre |lance |allume |mets (?:toi )?(?:en )?|passe (?:toi )?en )?(?:le |un |l )?(?:mode )?(?:phare|ecran de veille|mode veille|plein ecran|mode bureau|horloge|tableau vivant)/,
      'bureau',
      'Le mode bureau'
    ],
    [
      /(?:cache|cacher|floute|flouter|masque|masquer)(?: moi)?(?: tout| (?:tous )?(?:les |mes )?(?:montants?|chiffres|sous|comptes?))?|(?:le )?mode discret/,
      'cacher',
      'Cacher'
    ],
    [/(?:la |ma )?valise/, 'valise', 'La valise']
  ].map((x) => [new RegExp(VOEU + x[0].source + ' $')].concat(x.slice(1)));
  /* « est-ce normal de dépenser autant en… ? », « tu penses quoi de mes… ? » : la question demande une comparaison, pas une addition */
  // « plus en resto que ¤ » : la période dite est celle d'en face
  const QUE_AVANT = / (?:plus|moins|autant) (?:\S+ ){0,6}qu(?:e|en|au|a)? ¤/;
  function jugement(s, c) {
    const T = (re) => re.test(s),
      tout = !c.ents.length;
    if (c.per.length > 1 || c.min != null || c.max != null) return null;
    // ta paye a bougé ?
    if (
      T(/\b(?:je gagne|salaires?|revenus?|(?:ma|la|mes) payes?)\b/) &&
      T(
        /\b(?:augment(?!er\b)\w*|baiss(?!er\b)\w*|va augmenter|va baisser|monte|bouge|bouger|change|changer|stagne)\b|\bgagne (?:plus|moins|mieux)(?= ¤| $| qu (?:avant|il|l an)| maintenant| en ce moment)/
      ) &&
      !T(/\b(?:comment|pourquoi|combien|peux|pourrais|faire|demander|negocier|obtenir|ouu)\b/)
    )
      return 'paye';
    // « j'ai gagné plus que d'habitude en novembre ? », « c'est normal, ce que j'ai reçu ? » : l'argent reçu, en face de ce qu'il en rentre d'ordinaire
    if (
      c.prix == null &&
      !c.type &&
      !c.mots.length &&
      T(RECU) &&
      !T(DEP) &&
      !T(/\b(?:combien|pourquoi|comment|quand|qui|ouu|plus (?:gros|grosse|grand|grande)\w*|dernier\w*|premier\w*|rembours\w*|rend\w*)\b/)
    ) {
      const h = / (?:plus|davantage|mieux) (?:\S+ ){0,3}qu(?:e|a)? (?:d habitude|l habitude|la normale|la moyenne) /.test(s)
        ? 'hausse'
        : / moins (?:\S+ ){0,3}qu(?:e|a)? (?:d habitude|l habitude|la normale|la moyenne) /.test(s)
          ? 'baisse'
          : / (?:normale?s?|logique|comme d habitude) /.test(s)
            ? 'normal'
            : null;
      if (h) {
        c.sens = 'recu';
        return h;
      }
    }
    if (c.ents.some((x) => x.salaire)) return null;
    // « 700 € par mois, c'est trop ? »
    if (
      tout &&
      c.prix != null &&
      T(/\b(?:par|chaque) mois\b|\bmensuel/) &&
      T(/\b(?:normale?s?|beaucoup|trop|enorme|raisonnable|correct|abuse|exagere)\b/) &&
      !T(/\b(?:je peux|puis je|acheter|payer|prendre|mettre|gagne\w*|loyer)\b/)
    )
      return 'prix';
    // tout le budget : seulement quand la phrase parle bien de ce que tu dépenses
    if (
      tout &&
      (c.prix != null ||
        c.type ||
        c.wd ||
        c.enLigne ||
        c.par ||
        !T(/\b(?:depens\w*|claque)\b|\b(?:vais|va) payer plus\b/) ||
        T(/\b(?:recu\w*|gagn\w*|salaire|paye|plus gros\w*|qui|chez|ouu|jours?|semaine)\b/))
    )
      return null;
    // deux choses mises face à face, un superlatif, un conseil demandé : ils ont déjà leur réponse
    if (
      T(
        /\b(?:autant|plus|moins) (?:\S+ ){0,4}qu(?:e|en|au|a)? (?!avant |d habitude |la normale |la moyenne |l habitude |prevu |mon |ma |mes )/
      ) ||
      (c.ents.length > 1 && T(/ (?:plus|moins) .* ou /)) ||
      T(/\b(?:le|la|les|mon|ma|mes) (?:[a-z]+ )?(?:plus|moins) (?:chere?s?|gros|grosses?|elevee?s?)\b|\ble (?:plus|moins)\b/) ||
      T(
        /\b(?:comment|peux|puis|pourrais|veux|voudrais|faut|dois|aide)\b.*\b(?:baisser|diminuer|reduire|limiter|depenser|eviter|acheter|payer)\b/
      ) ||
      T(/\b(?:pourquoi|comment ca se fait|qu est ce qui|combien de fois|quand)\b/)
    )
      return null;
    if (c.prix != null)
      return T(/\b(?:normal\w*|beaucoup|trop|cher|chere|enorme|abuse|exagere|raisonnable|correct)\b/) &&
        !T(/\b(?:je peux|puis je|acheter|achete|offrir|payer|prendre|envie|ce soir|demain)\b|^ (?:un|une|ce|cet|cette) /)
        ? 'prix'
        : null;
    // « le prix du tabac va augmenter ? » : l'avenir d'un poste, pas une étiquette
    if (
      T(/\bprix\b|\btarifs?\b/) &&
      !(c.ents.some((x) => x.t === 'cat') && T(/\b(?:va|vont|devrait|risque)\b (?:\w+ ){0,2}(?:augment|baiss|mont|diminu|grimp)/))
    )
      return null;
    if (
      T(
        /\b(?:tu (?:en )?penses?|penses tu|tu (?:en )?trouves?|trouves tu|ton (?:avis|opinion|analyse)|analyses?(?: moi)?|juges?|commentes?|que dis tu|tu (?:en )?dis quoi|t en (?:penses|dis) quoi)\b/
      ) &&
      !T(/\bchang\w+ d avis\b/)
    )
      return T(/\btrop\b/) ? 'trop' : 'avis';
    if (T(/\b(?:normale?s?|logique)\b/) && !T(/\ben temps normal\b/)) return 'normal';
    // « c'est grave ? » : « oui » voudrait dire que ça va mal, pas que c'est comme d'habitude
    if (T(/\b(?:abusee?s?|exageree?s?|inquietante?s?|anormale?s?|bizarres?|graves?)\b/)) return 'grave';
    if (
      T(
        /\b(?:trop|beaucoup|enormement|excessi\w*|tellement|autant|tant|gaspill\w*)\b|\b(?:coute\w*|revien\w*|est|sont|c est) (?:vraiment |tres |si |super )?chere?s?\b/
      ) &&
      !T(/\bcombien\b.*\bpar\b/)
    )
      return 'trop';
    if (
      T(
        /\b(?:augment\w*|explos\w*|grimp\w*|monte(?:nt|e|es|r)?|gonfl\w*|doubl\w*|tripl\w*|baiss\w*|diminu\w*|chut\w*|recul\w*|de plus en plus|de moins en moins|qu avant|davantage|elevee?s?)\b|\bdepense\w* (?:plus|moins) (?:en|pour|dans|de|d|chez|a|au|aux|qu)\b|\bdepense\w* (?:plus|moins)(?= ¤| $| maintenant| en ce moment)|\b(?:vais|va) payer plus\b/
      )
    )
      return (
        (c.avenir = T(
          /\b(?:va|vont|vais|devrait|devraient|risque|risquent)\b (?:\w+ ){0,3}(?:augment|baiss|mont|diminu|grimp|explos|chut|depens|recul|payer plus)/
        )
          ? 1
          : 0),
        T(/\b(?:baiss\w*|diminu\w*|chut\w*|recul\w*|de moins en moins|moins (?:en|pour|dans|de|d|chez|a|au|aux|qu\w*)|depense\w* moins)\b/)
          ? 'baisse'
          : 'hausse'
      );
    return null;
  }
  // « entre le tabac et l'essence, lequel… ? » : deux choses côte à côte, pas leur total
  const FACE_A_FACE =
    / entre .* et .* (?:plus|moins|lequel|laquelle|lesquels|lesquelles|difference|ecart) | (?:plus|moins|lequel|laquelle|difference|ecart) .* entre .* et | ou .* (?:lequel|laquelle|plus|moins) | (?:lequel|laquelle) .* ou /;
  // « mon plus gros achat en resto ou en courses » : un seul paiement, dans l'un ou l'autre
  const UN_GROS = / (?:plus|moins) (?:gros\w*|grand\w*|petit\w*|enorme\w*) /;
  // « qu'est-ce qui me coûte le plus cher ? » : le classement de tes postes
  const COUTE_LE_PLUS =
    / (?:qu est ce qui|c est quoi qui|ce qui|quoi) (?:a |m a |me |nous |nous a |m avait )?(?:cout\w*|revient|revenait|pese) (?:\S+ ){0,2}le (?:plus|moins) /;
  function mesurer(s, c, M) {
    s = s.replace(/ claude max(?= )/g, ' claude'); // « max » fait partie du nom : ce n'est pas « le plus gros »
    for (const x of JEUX) {
      const m = (c.s0 || s).match(x[0]);
      if (m && NEO.ACTES && NEO.ACTES[x[1]]) {
        c.ecran = ['', 'acte', x[1], m[1] ? {k: String(Math.max(0, +m[1] - 1))} : {}, x[2]];
        return 'ouvrir';
      }
    }
    // « comment on joue à la ligne 2034 ? », « c'est quoi la traversée ? » (son ancien nom) : son écran l'explique ; un billet de bateau garde sa réponse
    if (
      / (?:(?:la|ma|cette) traversee|(?:la|ma|cette) ligne (?:2034|de metro)) /.test(c.s0 || s) &&
      !/ (?:coute\w*|cout|prix|tarif|cher|chere|billet|pour (?:aller|les|la|marie)|vers|achete\w*|paye\w*|depense\w*|euros?|¤) /.test(
        c.s0 || s
      ) &&
      NEO.ACTES &&
      NEO.ACTES.traversee
    ) {
      c.ecran = ['', 'acte', 'traversee', {}, 'La ligne 2034'];
      return 'ouvrir';
    }
    const son = NEO.son && NEO.M && NEO.son.lire(c.s0 || s);
    if (son) {
      c.ecran = ['', 'acte', son.act, son.data, son.nom];
      return 'ouvrir';
    }
    const T = (re) => re.test(s),
      p = c.per[0],
      futur = !!p && (p.a > M.today || !!p.futur),
      passe = !!p && !futur,
      ent = c.ents.length > 0,
      cats = c.ents.some((e) => e.t === 'cat');
    if (T(/^ (combien|quoi|alors|et alors|resume moi|dis moi) $/)) return 'reste';
    if (
      T(
        /^ (aide|aide moi|help|que (?:peux|sais) tu(?: faire)?|tu (?:peux|sais) (?:faire quoi|repondre a quoi)|comment (?:ca marche|te parler)|quoi demander|exemples?) $/
      )
    )
      return 'aide';
    const o = s.match(
      /^ (?:ouvre|ouvrir|va (?:a|sur|dans|au)|aller (?:a|sur|dans|au)|montre(?: moi)?|affiche(?: moi)?|emmene moi (?:a|sur|dans)|page|ecran|onglet)?(?: (?:l |la |le |les |mon |ma |mes )?(?:ecran |page |onglet )?)?(.+?) $/
    );
    if (o && !p && !c.prix) {
      const nu = o[1].trim(),
        x =
          ECRANS.find((e) => e[0].split('|').includes(nu)) ||
          ECRANS.find((e) => e[0].split('|').includes(nu.replace(/^(?:l|la|le|les|mon|ma|mes) /, '')));
      if (x) {
        c.ecran = x;
        return 'ouvrir';
      }
    }
    if (T(/^ (salut|bonjour|bonsoir|coucou|hello|hey|yo|wesh|cc|slt|bjr)(?: (?:ca va|toi|mon agent|l agent))? $/)) return 'salut';
    const jg = jugement(s, c);
    if (jg) {
      c.ton = jg;
      return 'normal';
    }
    if (
      T(
        /\b(que faire|quoi faire|je dois faire quoi|que dois je faire|qu est ce que je (?:dois|devrais) faire|important|importants|a savoir|urgent|urgents|urgence|priorites?|alertes?|un probleme|des problemes|tout va bien)\b/
      )
    )
      return 'vigie';
    if (T(/\b(fiable|fiables|a jour|confiance|mise a jour|fraicheur|t es sur|tu es sur|verifie|exact|exacts)\b/) && !ent) return 'fiab';
    // ce que ta banque n'a pas encore détaillé, et ce que je n'ai pas su ranger
    if (
      !c.prix &&
      T(/\bsans (?:details?|nom|libelle|explication)\b|\bpas (?:de|encore de|encore le) details?\b|\b(?:non|pas) identifiee?s?\b/) &&
      !T(/\b(?:virements?|commerces?)\b/)
    )
      return 'sansnom';
    // « j'ai été payé quand ? », « ma dernière paye, c'était quand ? » : celle qui est passée, pas la prochaine
    if (
      !c.prix &&
      T(/\b(?:quand|quel jour|date)\b/) &&
      !T(/\b(?:depuis quand|pas|jamais|si)\b/) &&
      (T(
        /\b(?:ai|a t on|a|as|ont) (?:je |t il |deja |bien |enfin )*(?:ete payee?|(?:recu|touche|eu|percu) (?:ma|la|mon|le) (?:derniere? )?(?:paye|paie|salaire))\b/
      ) ||
        T(/\bdernier(?:e)? (?:paye|paie|salaire)\b/) ||
        T(
          /\b(?:est|etait) (?:elle |il )?(?:deja |bien |enfin )*(?:tombee?|arrivee?|passee?|versee?|recue?|rentree?) (?:quand )?(?:ma|la|mon|le) (?:paye|paie|salaire)\b/
        ) ||
        T(
          /\b(?:paye|paie|salaire)\b.*\b(?:est|etait) (?:elle |il )?(?:deja |bien |enfin )*(?:tombee?|arrivee?|passee?|versee?|recue?|rentree?)\b/
        ))
    ) {
      c.sens = 'recu';
      c.ents = [{t: 'cat', v: ['Revenus', 'Salaire'], nom: 'de salaire', salaire: true}];
      c.mots = [];
      return 'dernier';
    }
    // « combien je suis payé ? », « j'ai été payé en novembre ? » : ce que tu touches, pas ce que tu dépenses
    if (
      !c.prix &&
      !T(/\b(?:quand|quel jour|date|si|pas|jamais)\b/) &&
      T(/\b(?:suis|es|ai ete|as ete|etais|serai|etre) (?:deja |bien |enfin |encore )?payee?s?\b/) &&
      (p || T(/\b(?:combien|cb)\b/))
    ) {
      c.mots = [];
      if (p || T(/\bai ete\b/)) {
        c.sens = 'recu';
        c.ents = [{t: 'cat', v: ['Revenus', 'Salaire'], nom: 'de salaire', salaire: true}];
        return p ? 'recu' : 'dernier';
      }
      return 'paye';
    }
    // « ma paye est arrivée ? », « est-ce que j'ai été payé ? » : oui ou non, pas une addition
    if (
      !p &&
      !T(/\b(?:quand|quel jour|combien|avant|apres)\b/) &&
      (T(
        /\b(?:paye|paie|salaire)\b.*\b(?:est|etait) (?:elle |il )?(?:deja |bien |enfin )*(?:arrivee?|tombee?|passee?|versee?|recue?|rentree?|la)\b/
      ) ||
        T(
          /\b(?:ai|a t on|a) (?:je |t il |deja |bien |enfin )*(?:ete payee?|recu (?:ma|la|mon|le) (?:paye|paie|salaire)|touche (?:ma|la|mon|le) (?:paye|paie|salaire))\b/
        ) ||
        T(/^ (?:c est bon |alors |et )?(?:ma |la |mon |le )?(?:paye|paie|salaire) (?:arrivee?|tombee?|passee?|versee?|recue?) $/))
    ) {
      c.arrivee = true;
      return 'paye';
    }
    if (
      c.prix &&
      T(/\b(quand|combien de temps|dans combien|quelle date|a partir de quand)\b/) &&
      T(/\b(j aurai|aurai je|j arrive\w*|attein\w*|j aurais|avoir|serai|de cote|economis\w*|epargn\w*)\b/) &&
      !T(/\bachet\w*|payer\b/)
    )
      return 'atteindre';
    if (c.prix && T(/^ (?:mon |un |l |nouvel )?(?:objectif|but|cible) (?:c est |est |de |d |a )*\d/)) return 'atteindre';
    if (c.prix && T(/\b(de cote|epargn\w*|economis\w*|mets|mettre|mettais|gardais|garde|garder|placer|(?:je|on) place)\b/) && !passe)
      return 'epargne';
    // « combien il me restera à la fin du mois ? », même demandé le dernier jour
    if (
      !ent &&
      !c.prix &&
      !cats &&
      T(/ il (?:me |te )?rester(?:a|ait) /) &&
      !T(
        /\b(?:payer|rembourser|rendre|mois|semaines?|jours?) (?:a|avant|d ici)\b.*\b(?:payer|rembourser|rendre)\b| a (?:payer|rembourser|rendre) /
      )
    ) {
      if (p && p.b <= M.today) c.per = [];
      return 'solde';
    }
    // « j'ai fini à combien le mois dernier ? » : le solde du dernier jour, pas une addition de dépenses
    if (
      !ent &&
      !c.prix &&
      T(/\bj ai (?:fini|termine|boucle|cloture)\b.*\ba combien\b|\ba combien j ai (?:fini|termine|boucle|cloture)\b/) &&
      (!p || p.b < M.today)
    ) {
      if (!p) c.per = [mPer(B().prevM(M.cur))];
      c.mots = [];
      return 'solde';
    }
    if (!c.prix && T(/\b(peux|puis|pourrais|capable|possible)\b.*\b(de cote|epargner|economiser)\b|\bcapacite d epargne\b/))
      return 'capacite';
    if (
      c.prix &&
      T(/\b(transactions?|operations?|paiements?|depenses|achats|prelevements?|virements?)\b/) &&
      !T(/\b(puis je|je peux|peux je|possible)\b/)
    )
      return 'depense';
    if (
      c.prix &&
      !passe &&
      !T(/\b(combien|j ai (?:deja )?(?:depense|paye|achete))\b/) &&
      (T(
        /\b(achet\w*|payer|permettre|offrir|prendre|puis je|je peux|peux je|je peut|on peut|possible|depenser|craquer|commander|me faire|passe|abuse|raisonnable|j ai envie|je veux|je voudrais|ca fait beaucoup|il me faut|j ai besoin|je me (?:prends|prend|fais|offre|commande|depense)|je (?:prends|commande))\b/
      ) ||
        T(/^ (?:et )?une? [a-z0-9]+(?: [a-z0-9]+){0,3} (?:a |pour )?\d+(?:\.\d+)? euros $/) || // « une pizza 12 € » : on me demande si ça passe
        (!ent && !c.mots.length && !c.min && !DEP.test(s) && !RECU.test(s)))
    )
      return 'acheter';
    // « je serai à découvert avant ma paye ? », « je vais finir à découvert ? » : oui ou non, et quand ; pas la liste de ce qui doit partir
    const rouge = T(/\b(decouverts?|negatif|dans le rouge|sous (?:le )?zero|a sec|en dessous de zero|moins que zero)\b/),
      dVoir = T(/\b(?:vais|va|serai\w*|sera|risque\w*|finirai|finira|passerai|passera|tomberai|aurai)\b/),
      dPasse = T(
        /\b(combien de|derniere?s?|dernierement|etais|etait|ai (?:deja )?ete|ai (?:deja )?fini|suis (?:deja )?(?:alle|passe|tombe)|depuis|le pire|record|frais)\b/
      );
    if (
      rouge &&
      !dPasse &&
      !c.prix &&
      (p ? !p.tout && (p.paye || (dVoir && p.b >= M.today)) : dVoir && T(/\b(?:finir|finirai|terminer|boucler)\b/))
    )
      return 'souszero';
    if (
      T(
        /\b(tenir|je tiens|finir le mois|finir a combien|finis a combien|vais finir|passer le mois|boucler|m en sortir|m en sors|ca va passer|manquer|va manquer)\b/
      ) ||
      (p && /^(le jour|la veille) de ta paye/.test(p.nom) && T(/\b(restera\w*|reste|aurai|j aurai)\b/))
    )
      return 'tenir';
    // « qu'est-ce que je dois payer bientôt ? » : ce qui va partir du compte, pas ce qui est dû à des proches
    if (
      (!passe || p.b >= M.today) &&
      !ent &&
      T(
        /\b(?:je dois|dois je|on doit|doit on) (?:encore |bientot )?payer\b|\bj ai (?:quoi |encore |bientot )*a payer\b|\bfaut (?:encore |bientot )?(?:que je (?:paye|paie|depense)|payer)\b/
      ) &&
      !T(/\b(?:rembours\w*|rendre|dettes?|a qui)\b/)
    ) {
      c.mots = [];
      return 'prochain';
    }
    // « combien je rembourse par mois ? » : le calendrier de ce que tu dois, pas la moyenne de tes dépenses
    if (
      !passe &&
      c.prix == null &&
      c.ents.every((x) => (x.t === 'march' && x.g) || (x.t === 'cat' && x.v.join() === 'Remboursement')) &&
      T(/ (?:je (?:dois |devrai |vais )?(?:rembours\w*|rends|rendre)|mes remboursements?|mes dettes) /) &&
      T(/ (?:par|chaque|tous les) mois | mois (?:par|apres) mois /) &&
      !T(/ (?:m a|m ont|caf|banque|secu\w*|mutuelle) /)
    ) {
      c.mots = [];
      c.ents = c.ents.filter((x) => x.t === 'march');
      return 'dettes';
    }
    // « combien il me reste, mois par mois ? » : tes fins de mois
    if (!ent && c.prix == null && !futur && T(/ mois (?:par|apres) mois /) && T(/ (?:reste|solde|compte) /) && !T(DEP)) return 'solde';
    if (
      T(
        /\b(dettes?|je dois(?! faire| (?!encore |rendre |rembourser |payer |verser |donner )\w{2,}(?:er|ir|re|oir) )|dois je(?! faire| (?!encore |rendre |rembourser |payer |verser |donner )\w{2,}(?:er|ir|re|oir) )|je devais|doit on|a rendre|a rembourser|fini de (?:rembourser|payer))\b/
      ) &&
      !passe
    )
      return 'dettes';
    // « je rembourse mon frère quand ? », « combien de temps pour le rembourser ? » : ce qu'il te reste à rendre, pas la dernière fois
    if (
      ent &&
      !passe &&
      c.prix == null &&
      NEO.M.dettes &&
      dettesDe(c).length &&
      c.ents.every((x) => x.t === 'march') &&
      T(/ (?:rembourse|rembourser|rends|rend|rendre|rendrai|rembourserai) /) &&
      T(/ (?:quand|quel jour|quelle date|combien de temps|combien de mois) /) &&
      !T(/ (?:(?:me|m) (?:a |ont |avait )?(?:rembours|rend)\w*|derniere?|j ai|on a|a t|deja|hier) /)
    )
      return 'dettes';
    // « mes 3 dernières payes », « quand sont tombées mes payes ? » : la liste, chacune avec sa date
    if (
      T(/ salaires /) &&
      !futur &&
      c.ents.every((x) => x.salaire) &&
      T(/ (?:dernieres?|dates?|liste|(?:combien|nombre) de|(?:sont|etaient|ont ete) (?:\S+ )?(?:tombe|arrive|passe|verse|paye|recu)\w*) /)
    ) {
      c.ignores = (c.ignores || []).filter((w) => !/^(?:tombe|arrive|passe|verse|recu|date|liste)/.test(w));
      return 'evolution';
    }
    if (
      T(/\b(paye|paie|salaire|salaires|payes)\b/) &&
      !DEP.test(s.replace(/\b(paye|payes|paie)\b/g, '')) &&
      (T(
        /\b(quand|prochaine?s?|date|je vais|va (?:etre|tomber|arriver)|sera|quel jour|arrive|jours? avant|dans combien|jusqu a|c est quoi|quel est|quelle est|combien est|a venir|prevue?s?|attendue?s?)\b/
      ) ||
        (!passe &&
          !T(/\b(recu|touche|eu)\b/) &&
          /^ (?:c est |et |ma |mon |la |le |quand |combien |de |quel |est |salaire |paye |paie |prochaine |net )*$/.test(
            s.replace(/ (salaire|paye|paie)(?= )/, '')
          )))
    )
      return 'paye';
    if (
      T(
        /\b(prochaine?s?|va tomber|vont tomber|va passer|vont passer|doit tomber|doit passer|doivent passer|a venir|prevue?s?|echeances?|reste a payer|encore a payer|ce qui tombe|qui tombe|qu est ce qui tombe|va partir|vont partir|(?:prelevements?|factures?|paiements?|echeances?|charges?) (?:qui )?(?:arrive\w*|vont arriver|va arriver)|m attend\w*|je vais payer|je dois payer|prelevements? a venir|passe quand|quand passe|est preleve|sera preleve)\b/
      ) ||
      (futur && (DEP.test(s) || T(/\b(prelevements?|paiements?|virements?|charges?|factures?)\b/))) ||
      (p &&
        !p.tout &&
        !p.mois &&
        (p.b > M.today || (p.b === M.today && / (?:avant|d ici|jusqu a|jusqu au) /.test(c.s0 || ''))) &&
        T(/\b(?:prelevements?|factures?|echeances?)\b/) &&
        !T(/\b(?:ai|as|a t on|etaient|ont) /)) ||
      (p && !p.tout && p.b > M.today && T(/ (?:qu est ce qui|il y a quoi qui|quoi qui|ce qui) (?:passe|tombe|arrive|part|sort) /)) ||
      T(/ (?:part|passe|tombe) (?:en premier|d abord|bientot) /) ||
      (futur && p.paye && !/reste|peux|aurai|solde|touch|recev|gagn/.test(s)) ||
      // « mes courses la semaine prochaine » : ce que ton rythme annonce
      (futur &&
        cats &&
        c.prix == null &&
        !T(/\b(?:reste|restant|restent|restera|peux|puis|enveloppes?|budgets?|achet\w*|soldes?|aurai|si|evit\w*|sans|economis\w*)\b/))
    )
      return 'prochain';
    if (
      (T(/\b(enveloppes?|budgets?)\b/) && !T(/\bbudget (?:du|par) jour\b/)) ||
      (cats && c.prix == null && T(/\b(reste|restant|restent|restera|resterait)\b/)) ||
      T(/\b(j ai depasse|qu est ce que j ai depasse|depassements?)\b/)
    )
      return 'enveloppe';
    if (
      T(
        /\b(il me reste|me reste|reste t il|reste il|il reste combien|reste combien|combien il reste|reste a vivre|reste a depenser|disponible|(?:peux|puis|peut|pourrais) (?:je )?(?:encore )?(?:depenser|claquer|cramer|retirer)|chiffre du jour|budget (?:du|par) jour|depenser aujourd hui|vraiment libre|argent libre|libre(?! service)|combien par jour)\b/
      ) &&
      !T(/\brestait\b/) &&
      !(passe && !p.un && !p.jour)
    )
      return p && p.futur && p.jour && !p.paye && p.b > M.today ? 'solde' : 'reste'; // « il me reste combien à la fin du mois ? » : ce que tu auras ce jour-là
    if (
      T(/\b(plus bas|plus haut|plus riche|plus pauvre|plus a sec|au plus bas|au plus haut)\b/) ||
      (T(/\b(solde|compte)\b/) && T(/\b(maximum|minimum|record|max|min)\b/)) ||
      T(
        /\b(?:avais|avait|ai (?:deja )?eu|etais) (?:le |la )?(?:plus|moins) (?:d argent|de sous|de tunes?|de thunes?|de fric|de ble|riche|pauvre)\b/
      )
    )
      return 'extreme';
    if (T(/\b(decouverts?|negatif|dans le rouge|sous zero|a sec|en dessous de zero|moins que zero)\b/)) {
      const derriere = T(
          /\b(combien de|derniere?s?|dernierement|etais|etait|ai (?:deja )?ete|suis (?:deja )?(?:alle|passe|tombe)|depuis|le pire|record|frais)\b/
        ),
        devant = T(
          /\b(quand|vais|va|serai\w*|sera|peux|peut|pourrai\w*|risque\w*|passe\w*|prochaine?|encore|bientot|eviter|finir|tombe\w*|jamais|avant)\b/
        );
      return !passe && !derriere && (futur || devant) ? 'souszero' : 'decouvert';
    }
    // « quand est-ce que je serai riche ? » : la question vaut une vraie réponse, avec des dates
    if (
      T(/\b(?:riche|millionnaire|fortune)\b/) &&
      !T(/\b(?:plus|moins) riche\b/) &&
      !ent &&
      T(/\b(?:quand|comment|devenir|deviendrai|deviens|serai|sera|suis|etre|jour|vais|jamais)\b|^ (?:riche|millionnaire) $/)
    ) {
      c.mots = [];
      return 'riche';
    }
    if (
      T(
        /\b(sans (?:rien )?(?:depenser|depense|depenses|acheter|payer)|zero depense|0 depense|aucune depense|rien depense|jours? (?:a|de) zero)\b/
      )
    )
      return 'sans';
    // « combien de jours sans tabac », « ma plus longue série sans resto »
    if (
      ent &&
      T(/\b(?:jours?|semaines?|mois|temps|series?|longtemps|periode|record)\b.* sans /) &&
      !T(/ (?:par|ce|chaque) (?:jour|semaine|mois) sans /)
    )
      return 'sans';
    if (
      !DEP.test(s) &&
      !RECU.test(s) &&
      (T(
        /\b(solde|soldes|sur (?:mon|le) compte|en banque|mon compte|compte en banque|compte bancaire|j ai combien|combien ai je|combien j avais|j avais combien|combien avais je|combien j aurai|j aurai combien|combien aurai je|combien je vais avoir|je vais avoir combien|il me restait|restait)\b/
      ) ||
        T(/^ (?:et )?combien (?:j ai|j aurai|j avais|d argent|de sous|de thunes?)(?: ¤| en | le | a | hier| fin|$| $)/) ||
        T(/\bcombien (?:d argent|de sous|de thunes?|de fric) (?:j ai|il me reste|ai je|j avais|j aurai)\b/) ||
        (!ent &&
          !c.mots.length &&
          p &&
          (p.futur || p.point) &&
          !p.un &&
          !T(/\b(?:prelev|factur|paiement|depens|achat|virement|retrait|charge|echeance|abonnement|bilan|recap)/) &&
          s.replace(/[^a-z]/g, '').length < 30))
    )
      return 'solde';
    // « mes contrats » au pluriel : ce qui part tout seul chaque mois ; « mon contrat », c'est le travail
    if (T(/\b(abonnements?|abos?|contrats|prelevements? (?:mensuels?|automatiques?))\b/) && (!passe || (p.b > M.today && !p.mois))) {
      // « mes abonnements en février » : ceux qui partent ce mois-là
      if (p && !p.tout && !p.glisse && p.b > M.today && !c.ents.length && T(/ (?:abonnements?|abos?) /) && (M.rec || []).length) {
        c.ents = [{t: 'cat', v: B().postesFixes(M, p.b.slice(0, 7)), nom: 'en abonnements', abos: true}];
        c.type = null;
        return 'prochain';
      }
      return 'abos';
    }
    const deuxE = !!deuxPareils(c.ents) || termes(c.ents, 1).length > 1;
    const gros1 = T(UN_GROS);
    if (deuxE && T(FACE_A_FACE) && !T(/ pourquoi /) && !gros1) return 'comparer';
    if (T(COUTE_LE_PLUS) && !c.ents.length && !c.mots.length) {
      c.par = 'cat';
      return 'top';
    }
    // la suite des mois, pas une moyenne
    if (T(/ (?:mois (?:par|apres) mois|de mois en mois|au fil des mois) /) && !T(/ (?:pourquoi|compar\w*) /)) {
      if (!ent && T(/ (?:payes?|paies?|salaires?) /)) {
        c.sens = 'recu';
        c.ents = [{t: 'cat', v: ['Revenus', 'Salaire'], nom: 'de salaire', salaire: true}];
        c.mots = [];
      }
      return 'evolution';
    }
    if (
      T(/\b(pourquoi|qu est ce qui (?:a |m a |me )?(?:augment\w*|explos\w*|cout\w*|chang\w*|fait)|comment ca se fait|explique|expliquer)\b/)
    )
      return T(/\b(par jour|chiffre|reste|ce montant)\b/) && !passe ? 'prouver' : 'pourquoi';
    if (T(/\b(d ouu? (?:ca |il |elle )?(?:vient|sort)|comment (?:tu |est |c est )?calcule|prouve|preuve|detaille le calcul)\b/))
      return 'prouver';
    if (
      (c.per.length > 1 && !T(/\bentre\b/)) ||
      T(/\b(compar\w*|par rapport|versus|vs|contre|difference|que d habitude|qu avant)\b/) ||
      (T(/\b(plus|moins|autant) qu(?:e|en|au|a)?\b/) && (c.per.length || ent)) ||
      (c.per.length === 1 && !c.per[0].futur && T(QUE_AVANT)) ||
      (deuxE && !gros1 && T(/\b(plus|moins|autant) (?:\S+ ){1,5}qu(?:e|en|au|a)?\b/)) ||
      (deuxE && !gros1 && T(/\b(ou|vs|contre|et)\b/) && T(/\b(plus|moins|compar\w*|ou|vs|contre)\b/))
    )
      return 'comparer';
    if (
      T(
        /\b((?:par|chaque|tous les|toutes les|dans un|dans une|sur un|sur une) (?:mois|semaines?|jours?|an|ans|annees?)|en moyenne|en general|d habitude|normalement)\b/
      ) &&
      T(/\b(combien|nombre)\b/)
    ) {
      // sans « par mois » ni « combien de fois » : le prix d'une fois
      if (
        ent &&
        !p &&
        !c.ents.some((x) => x.salaire) &&
        !T(RECU) &&
        !T(
          / (?:(?:par|chaque|tous les|toutes les|dans un|dans une|sur un|sur une) (?:mois|semaines?|jours?|an|ans|annees?)|en moyenne) | combien d(?:e|) /
        ) &&
        / (?:paie|paye|payes|coute|coutent|revient|laisse|prend) /.test(norm(c.q || ''))
      )
        c.une = 1;
      c.enNb = T(
        /\b(combien de fois|nombre|combien d (?:operations?|achats?)|combien de (?:paiements?|passages?|trajets?|virements?|retraits?|pleins?|paquets?|clopes|commandes?|visites?|transactions?|prelevements?|kebabs?|burgers?|pizzas?))\b/
      );
      return 'moyenne';
    }
    if (
      T(
        /\b(combien de fois|combien d (?:operations?|achats?)|nombre d?e?|nb d?e?|combien de (?:paiements?|passages?|trajets?|virements?|retraits?|courses|pleins?|paquets?|clopes|commandes?|visites?|transactions?|jours? de|prelevements?|kebabs?|burgers?|pizzas?))\b/
      )
    )
      return 'nombre';
    if (T(/\b(j etais ouu?|ouu? (?:est ce que )?j etais|ouu? etais je|j etais dans quelle)\b/)) return 'lieu';
    if (T(/\b(quel mois|mois le plus|meilleur mois|pire mois|mois record|mois ouu?|mois le moins|quels mois)\b/)) {
      c.par = 'mois';
      return 'record';
    }
    if (T(/\bjoursemaine\b/)) {
      c.par = 'jsem';
      return 'top';
    }
    if (
      T(/\b(quel jour|jour ouu?|journee la plus|pire jour|jour le plus|plus grosse journee|jour record)\b/) &&
      !T(/\b(passe|tombe|preleve|prelevee?s?|prelevement)\b/)
    ) {
      c.par = 'jour';
      return 'record';
    }
    if (
      T(
        /\b(quelles? semaines? (?:est (?:la |ma )|j ai|m a|a ete|c etait|ouu)|semaine (?:la plus|la moins|record|ouu?)|pires? semaines?|meilleures? semaines?|plus grosse semaine)\b/
      )
    ) {
      c.par = 'sem';
      return 'record';
    }
    if (T(/\b(quelle annee|annee la plus|annee le plus|annee ouu?)\b/)) {
      c.par = 'an';
      return 'record';
    }
    if (
      T(
        /\b(quelles? villes?|par villes?|dans quelles? villes?|quels? (?:endroits?|lieux?)|ouu (?:est ce que )?(?:j|je|ai|tu|on)|ou (?:est ce que )?(?:je|j ai|ai je) )\b/
      ) &&
      !T(/\bouu (?:part|passe|va)\b/)
    ) {
      c.par = T(/\b(villes?|endroits?|lieux?)\b/) || ent ? 'ville' : 'march';
      if (T(/\bmagasins?|enseignes?|marchands?\b/)) c.par = 'march';
      if (T(/\bouu\b/) && !T(/\bvilles?\b/))
        c.par =
          c.ents.some((e) => e.t !== 'march') || T(/\b(magasins?|enseignes?|marchands?|boutiques?|commerces?|restos?|restaurants?)\b/)
            ? 'march'
            : 'ville';
      return 'top';
    }
    if (
      T(
        /\b(chez qui|quels? (?:magasins?|marchands?|enseignes?|boutiques?|commerces?)|par (?:magasins?|marchands?|enseignes?)|top (?:\d+ )?(?:des |de mes |de |mes )?(?:magasins?|marchands?|enseignes?|commerces?)|(?:magasins?|marchands?|enseignes?) (?:prefere\w*|ou))\b/
      )
    ) {
      c.par = 'march';
      return 'top';
    }
    if (
      T(
        /\b(ouu (?:part|passe|va|vont|passent|est parti|est passe|est passee|sont passes|sont partis)|ou (?:part|passe|va|vont|passent) (?:mon|mes|tout|l)|(?:part|partent|passe|passent|va|vont|file) (?:ouu|ou (?!pas|non|quoi|bien|alors)(?:mon|mes|tout|l|cet|ce))|(?:argent|sous|fric|thunes?|paye|salaire) (?:ca |il )?(?:part|passe|va|file) ouu?|dans quoi|sur quoi|en quoi|repartition|(?:ce |quoi |c est quoi )qui (?:me |m )?(?:coute|part|bouffe|mange|prend|sort) (?:le plus|cher|le plus cher|trop cher|le plus d argent)|quels? (?:postes?|categories?)|par (?:postes?|categories?)|postes?|categories?|top)\b/
      ) &&
      !T(/^ (?:a |chez )?la poste $/)
    ) {
      c.par = 'cat';
      return T(/\btop\b.*\b(depenses?|achats?|paiements?|operations?)\b/) ? 'gros' : 'top';
    }
    if (
      T(
        /\b(plus (?:gros|grosse|grosses|grand|grande|grands|grandes|cher|chere|chers|cheres|eleve|elevee|elevees|couteux|couteuse)|maximum|max|enormes?|grosses? depenses?|gros achats?)\b/
      )
    )
      return 'gros';
    if ((T(/\b(quand|c etait quand)\b/) && !T(/\b(premiere?|1ere|1er|depuis quand)\b/)) || T(/\b(dernieres?|derniers?)\b/))
      return 'dernier';
    if (T(/\b(premiere?s?|1ere|1er|depuis quand|la toute premiere)\b/)) return 'premier';
    if (T(/\b(mois par mois|annee par annee|semaine par semaine|evolution|evolue\w*|courbe|tendance|graphique|historique|au fil)\b/))
      return 'evolution';
    if (T(/\b(pourcent|pourcentage|quelle part|proportion|part (?:du|de|des|d))\b/)) return 'part';
    if (
      T(
        /\b(moyenne|moyennes|moyen|en general|d habitude|habituel\w*|typique|normalement|en temps normal|(?:par|chaque|tous les|toutes les|dans l|dans un|sur un|sur une) (?:mois|semaines?|jours?|an|ans|annees?))\b/
      )
    )
      return 'moyenne';
    if (T(/\b(bilan|resume|resumer|recap\w*|comment (?:ca )?s est passe\w*|c etait comment|raconte|se resume)\b/)) return 'bilan';
    if (T(RECU) && !(ent && T(/\bje (?:lui )?(?:ai )?(?:donne|envoye|vire)\b/))) return 'recu';
    if (
      p &&
      !ent &&
      !c.type &&
      !c.wd &&
      !c.enLigne &&
      !c.mots.length &&
      !c.min &&
      !c.max &&
      !DEP.test(s) &&
      !T(/\b(combien|operations?|paiements?|transactions?|liste|total)\b/)
    )
      return p.jour ? 'jour' : 'bilan';
    if (
      ent ||
      c.min != null ||
      c.max != null ||
      c.wd ||
      c.type ||
      c.enLigne ||
      c.mots.length ||
      DEP.test(s) ||
      (T(/\b(combien|total|operations?|paiements?|transactions?|mouvements?|liste)\b/) &&
        (p || T(/\b(operations?|paiements?|transactions?|mouvements?)\b/)))
    )
      return 'depense';
    return null;
  }
  // un mot tapé se cherche au début d'un mot du libellé ; court, il doit être entier (« vie » n'est pas « Vieilly »)
  const aMot = (x, w) => {
      w = w.trim();
      return x.txt.includes(' ' + w + (w.length < 5 ? ' ' : ''));
    },
    ARG =
      /\b(combien|chez|euros?|prix|cout\w*|achet\w*|achats?|paie\w*|paye\w*|paiements?|operations?|virements?|retraits?|argent|sous|thunes?|fric|compte|banque|magasins?|boutiques?|mois|annee|semaine|fois|dernier\w*|premier\w*)\b/;
  const LIENS =
    /^ (et|puis|alors|sinon|pareil|idem|la meme chose|meme chose|meme question|en|pour|chez|a|avec|dans|sur|depuis|ce|cette|le|la|les|l)\b/;
  // d'abord les « et si… », puis les pistes d'argent, puis tes opérations ; si rien ne va, une fiche de ta veille en parle peut-être
  // une question qui demande un avis, une raison ou une méthode : les chiffres de l'appareil sont justes, mais ils n'y répondent pas
  const AVIS =
    /\b(pourquoi|conseill\w*|ton avis|tu penses|tu en penses|devrais|dois je|faut il|il faut que|vaut il mieux|le mieux|meilleur\w* (?:facon|moyen|solution|choix)|comment (?:faire|je fais|je peux|puis je|gagner|eviter|economiser|reduire|payer moins|negocier)|explique\w*|ca vaut le coup|est ce une bonne|bonne idee|strategie|que faire|quoi faire)\b|\bje dois (?!combien|encore|rendre|rembourser|payer|quoi|a )\w{2,}(?:er|ir|re|oir)\b/;
  /* « et si… » que personne n'a su lire : tes dépenses passées n'y répondent pas. Mieux vaut dire que je n'ai pas compris que répondre à côté. */
  const HYPO =
      / (?:et |mais |meme |que |alors |donc |ou )?(?:si|imagine que|imaginons que|admettons que|supposons que|suppose que|mettons que) (?=(?:je|j|on|ma|mon|mes|la|le|l|les|il|elle|y|un|une|c) )/,
    PASSE_DIT =
      / (?:dis(?: moi)?|sais|savoir|voir|verifie\w*|regarde\w*|cherche\w*|demande\w*) si | si (?:je|j|on|tu) (?:(?:l |les |la |le |y )?(?:ai|a|avais|as) (?:deja |bien |encore )?(?:paye\w*|depense\w*|recu\w*|achete\w*|rembourse\w*|eu|verse\w*|envoye\w*|donne\w*|mis|ete|fait|vire\w*|touche\w*|gagne\w*)|regarde|compte|additionne|enleve|retire|prends en compte|compare|exclus|ignore|dois) /,
    HISTOIRE =
      /^(?:depense|recu|nombre|moyenne|gros|dernier|premier|top|record|evolution|part|comparer|prochain|bilan|jour|enveloppe|dettes|abos)$/;
  const supposer = (c, q) => {
    if (!c || c.rythme || !HISTOIRE.test(c.m)) return c;
    const n = norm(q);
    // « … et le week-end d'après » : après quoi ? Je ne compare pas n'importe quoi
    if (/ (?:et|puis) (?:le |la )?(?:week end|semaine|mois|jour) (?:d apres|suivante?|d avant) /.test(n)) return null;
    return HYPO.test(n) && !PASSE_DIT.test(n) ? null : c;
  };
  // « l'assurance en février », « je paie quoi en janvier ? » : sans année, ce mois est devant toi si quelque chose t'y attend
  const RACONTE =
      / (?:j ai|on a|tu as|m a|m ont|t a|l a|avais|avait|avions|ont|etait|etaient|coutait|coutaient|payais|depensais|mettais|recevais|dernier|derniere|derniers|dernieres|passee?s?|deja|depuis|quel mois|quelle annee) /,
    PAIE = / (?:je|on|il) (?:vais |va |faut |dois |doit )?(?:paie|paye|payer|paierai|payerai|dois|regle|regler)(?= )/;
  const PAYE_MOI =
      / (?:(?:je|tu) (?:serai|seras|vais etre|vas etre|suis|es) paye\w*|(?:va|vont|doit|doivent) (?:me |te )?(?:payer|verser)|me payer) /,
    // « qui me paye ? », « qui m'a donné de l'argent ? » : le verbe dit de quel argent il s'agit
    QUI_DONNE =
      / qui (?:(?:est ce )?qui )?(?:(?:va|vont|doit|doivent|devait) )?(?:(?:me|m|te|t) )(?:a |ont |avait |va |vont |doit |doivent |aura )?(?:deja |encore |bien )?(paye|payes|payee|paie|paient|payent|payer|verse|versent|verser|donne|donnent|donner|envoie|envoient|envoye|envoyer|vire|virent|virer|file|filer|passe|prete|pretent|preter|rembourse|remboursent|rembourser|rend|rendu|rendre)(?= )/,
    M_ATTEND =
      / (?:m attend(?:ent)?|(?:est|sont) prevue?s?|doi(?:t|vent) (?:partir|sortir|tomber|passer)|va (?:partir|sortir|tomber|passer)|vont (?:partir|sortir|tomber|passer)) /,
    RDV = / (?:rendez vous|rdv) /,
    FINIR = / (?:finis|finit|finir|finirai|termine|terminer|terminerai) /,
    COMBIEN = 'combien (?:d argent |de sous |de thunes? |d euros |de fric |de liquide |de cash )?',
    VIVRE = new RegExp(
      ' (?:pour (?:vivre|tenir|survivre)|il (?:me |te )?(?:faut|faudra|faudrait) (?:combien|compter)|' +
        COMBIEN +
        '(?:il |faut il |il me |il te )?(?:me |te )?(?:faut|faudra|faudrait)|besoin de combien|' +
        COMBIEN +
        '(?:j ai|ai je|tu as) besoin|combien .{0,12}besoin par mois|(?:garder|laisser|prevoir) pour (?:finir|terminer|manger|passer)|mois de vie|coute ma vie|cout de ma vie|ma vie (?:me |m )?coute\\w*|train de vie(?!.* (?:augment|baiss|mont|chang|evolu|normal|trop|explos)\\w* )) '
    ),
    // ta paye suffit-elle, combien faut-il gagner, combien faut-il d'avance : trois façons de demander si tu t'en sors
    SUFFIT =
      / (?:(?:paye|salaire|revenus?) (?:me |te |ne me |ne )?(?:suffi\w*|couvr\w*)|(?:vivre|vis|tenir|tiens|m en sortir|m en sors) (?:avec|de|sur) (?:mon |ma |mes |ce |cette |un |une )?(?:seule? )?(?:paye|salaire|smic|revenus?)|(?:gagne|gagner|touche|toucher) (?:assez|suffisamment)|(?:gagne|gagner) (?:bien |assez |correctement |mal |vraiment )*ma vie|(?:paye|salaire|revenus?) (?:est |sont |n est pas )?(?:elle |il )?(?:assez|suffisante?s?)|assez (?:d argent )?(?:chaque mois |par mois )?pour vivre) /,
    GAGNER =
      / (?:combien (?:je |il )?(?:dois|devrais|faut|faudrait|faudra)(?: je| il)?(?: que)?(?: je)? (?:gagner|gagne|toucher|touche)|(?:quel|quelle|quels) (?:salaire|paye|revenus?)(?: minimum)? (?:il )?(?:me |te )?(?:faut|faudrait|faudra)|(?:salaire|paye|revenu) minimum pour (?:vivre|tenir|m en sortir)|combien (?:il )?(?:faut|faudrait) gagner) (?!.*(?: pour (?:m acheter|me payer|l acheter|acheter|payer|partir|passer|avoir)| (?:gagner|toucher) (?:d argent )?(?:en )?plus) )/,
    ASSEZ =
      / (?:j ai|ai je|j aurai|il (?:me |m en )?reste) (?:bien |encore )?assez (?:d argent |de sous |d euros )?(?:$|pour (?:finir|tenir|terminer|arriver|aller|passer)|jusqu|ce mois|la )| (?:solde|compte|argent|budget) (?:me |va |est |sera |il )*(?:suffi\w*|assez) | ca (?:me |nous )?(?:(?:va|devrait|pourrait|pourra|peut) (?:me |nous )?suffire|suffi(?:ra|rait)|suffit (?:pour (?:finir|tenir|terminer|arriver|aller|passer)|jusqu)) /,
    CALME = / (?:pour etre|pour rester|pour vivre|pour me sentir|etre) (?:tranquille|a l aise|serein\w*|en securite|bien) /,
    GARDER = / (?:laisse|laisser|garde|garder|avoir|faut) (?:de cote )?(?:au moins |au minimum |minimum )?(?:sur|dans) (?:mon|le) compte /,
    DEPENSERA =
      / (?:(?:vais|va|vas|vont|allons) (?:me |te |nous |m )?(?:depenser|couter|debourser|claquer|partir)|(?:argent|combien) (?:il |ca )?(?:va|vont|doit|devrait) (?:sortir|partir)|coutera) /;
  // le week-end qui vient, ou celui où tu es
  function leWeekEnd() {
    const b = B(),
      auj = NEO.M.today,
      w = b.wd(auj),
      a = b.addDays(auj, w === 0 ? -1 : 6 - w);
    return {a, b: b.addDays(a, 1), nom: 'ce week-end'};
  }
  // tes payes à venir dans une période : mois, date au plus tard, montant
  function payesDans(per) {
    const M = NEO.M,
      L = [];
    for (let m = M.payMois, k = 0; k < 240; k++, m = B().nextM(m)) {
      const d = M.payeLe(m);
      if (d > per.b) break;
      if (d >= per.a) L.push({m, d, v: M.salaireMois(m)});
    }
    return L;
  }
  // la paye attendue dans cette période, et déjà arrivée en avance
  function enAvance(per) {
    return (NEO.fiche ? NEO.fiche.payes() : []).filter((x) => {
      const d = x.tot ? NEO.M.payeLe(x.tour) : '';
      return d && (d > NEO.M.today || x.tour === NEO.M.cur) && d >= per.a && (!per.b || d <= per.b);
    })[0];
  }
  // le mois en cours, dont la paye est arrivée le mois d'avant : rien n'y viendra plus
  const dejaServi = (per) =>
    !!per &&
    !!per.mois &&
    !per.an &&
    per.a <= NEO.M.today &&
    per.b >= NEO.M.today &&
    !!enAvance(per) &&
    !NEO.M.ops.some((o) => B().estPaye(o) && o.date >= per.a && o.date <= per.b);
  const avance = (x) =>
    'celle de début ' + B().MOISL[+x.tour.slice(5) - 1] + ' est arrivée en avance, le ' + B().fj(x.d) + ' (' + P(x.v) + ').';
  /* « combien je vais toucher avant ma paye ? », « quand est-ce que je vais recevoir de l'argent ? » : ce qui doit rentrer.
     « Rien de prévu » n'est pas « rien reçu ». La phrase entière doit parler de ça, sinon elle demande autre chose */
  // « j'ai gagné », « on m'a donné », « c'est rentré » : c'est fait, la paye qui vient n'est pas la réponse
  const DEJA_RENTRE =
    / (?:j ai|ai je|on a|m a|m ont|t a|a t on) (?:(?:deja|bien|encore|enfin|pas|vraiment|reellement) )*(?:gagne|touche|recu|encaisse|percu|eu|donne|verse|vire|envoye|paye|rembourse|rentre|prete|file|aide|rapporte)(?:e|es|s)? | (?:est|sont) (?:deja |bien |enfin )?(?:rentree?s?|arrivee?s?|tombee?s?) | (?:gagnais|touchais|recevais|gagnait|rentrait) /;
  const RENTRE =
      / (?:toucher|recevoir|gagner|encaisser|percevoir|rentrer|toucherai|recevrai|gagnerai|encaisserai|percevrai|rentrera|rentreront|recois|touche|gagne|encaisse|rentre|rentrent|rentrees?|entrees?) /,
    RENTRE_MOTS = new Set(
      (
        'combien quand est ce cette que c quoi qu qui quel quelle quels quelles je j on il y a ai t vais va vont dois doit doivent devrais devrait devraient me m moi mon ma mes nos toucher recevoir gagner encaisser percevoir rentrer ' +
        'toucherai recevrai gagnerai encaisserai percevrai rentrera rentreront recois touche gagne encaisse rentre rentrent rentree rentrees entree entrees argent sous thune thunes fric tune tunes de d du des l le la les un une en au aux ' +
        'compte sur ici euros prevu prevue prevus prevues prochain prochaine prochaines prochainement bientot encore deja normalement a quelque quelques chose choses autre autres rien tout total entrer entrent dans pour et avant seulement'
      ).split(' ')
    );
  /* « il me manque combien ? », « je vais être à court ? », « j'ai pas assez d'argent » : la phrase entière doit parler de ça */
  const MANQUE = / (?:manque|manquer|manquera|manquerait|manquait|a court|(?:pas|plus) (?:assez|suffisamment)) /,
    MANQUE_MOTS = new Set(
      (
        'est ce que qu combien quelle somme de d du des l la le les argent sous fric thune thunes euros il ca on va vas vont vais risque devrait pourrait me m nous je j n ne ai suis manque manquer manquera manquerait etre serai court ' +
        't encore en tout au aux total a assez pas plus suffisamment quoi pour finir tenir terminer boucler arriver aller passer jusqu bout fin mois semaine ci ma mon mes paye salaire prochaine actuellement maintenant toujours mais et deja manquait ete environ que juste'
      ).split(' ')
    );
  function manqueArgent(n, c, s) {
    const M = NEO.M,
      // « il me manque 50 € » : tu as fait ton compte, je refais le mien en face
      dit = n.match(/ me manqu\w+ (?:encore |environ |que |juste )*(\d+(?:\.\d+)?) euros(?= )/);
    // « il manque de l'argent sur mon compte » : une somme partie sans toi
    if (
      / (?:il )?(?:y a )?(?:de l argent|\d+(?:\.\d+)? euros|des sous)? ?(?:qui )?manque (?:de l argent |des sous |de la thune |\d+(?:\.\d+)? euros )?(?:sur|dans) (?:mon|le) compte (?:en banque )?$/.test(
        n
      ) &&
      !/ (?:me|combien|pour) /.test(n)
    )
      return {m: 'louche', per: []};
    if (
      !MANQUE.test(n) ||
      (c && ((c.prix != null && !dit) || c.ents.length || /^(?:perdu|vol|louche|aidants|detresse)$/.test(c.m) || (c.m === 'noter' && !dit)))
    )
      return null;
    // il faut parler d'argent : « combien », « argent », « il me manque », ou « assez pour finir »
    if (
      !/ (?:combien|somme|argent|sous|fric|thunes?|euros|court|me manqu\w+|(?:assez|suffisamment) (?:pour (?:finir|tenir|terminer|boucler|aller|arriver|passer)|jusqu)) /.test(
        n
      )
    )
      return null;
    const eu = / manquait /.test(n),
      Z = periodes(s, M, !eu);
    if (
      Z.P.length > 1 ||
      !(dit ? Z.s.replace(/ \d+(?:\.\d+)? euros(?= )/, ' ') : Z.s)
        .replace(/¤/g, ' ')
        .trim()
        .split(/ +/)
        .every((w) => !w || MANQUE_MOTS.has(w))
    )
      return null;
    const p = Z.P[0];
    // « combien il me manquait en novembre ? » : ton solde le plus bas, ces jours-là
    if (eu || (p && p.b < M.today)) {
      const x = eu && p && p.a <= M.today ? comprendre0(' mon solde le plus bas ', null, {}) : null;
      return x && x.m === 'extreme' ? Object.assign({}, x, {per: [p]}) : null;
    }
    // au-delà de ta paye, ce qui compte est le moment le plus bas
    if (p && p.a > M.today && p.b >= M.payDate && !p.paye) {
      const x = comprendre0(' mon solde le plus bas ', null, {});
      return x && x.m === 'extreme' ? Object.assign({}, x, {per: [p]}) : null;
    }
    return {m: 'manque', per: [], dit: dit ? +dit[1] : null};
  }
  function rentrees(n, c, s) {
    const M = NEO.M;
    const de = (c && c.ents.filter((x) => !x.salaire)) || [],
      Z = periodes(s, M, true),
      p = Z.P.length === 1 ? Z.P[0] : null;
    // « combien maman va m'envoyer ? », « … recevoir de la CAF ? » : quelqu'un, et l'avenir
    if (
      de.length === 1 &&
      !c.prix &&
      !c.mots.length &&
      Z.P.length < 2 &&
      (!p || p.b > M.today) &&
      (estPers({ents: de}) ||
        (de[0].t === 'cat' && de[0].v.every((k) => /^(?:caf|aides?|revenus en plus)(?: |$)/.test(NEO.plat(k).trim())))) &&
      (/ (?:va|vont|doit|doivent|devrait|devraient) (?:encore |bientot |aussi )*(?:me|m) (?:re)?(?:envoyer|donner|verser|virer|filer|rembourser|rendre|preter|aider) /.test(
        n
      ) ||
        / (?:vais|dois|devrais) (?:encore |bientot |aussi )*(?:toucher|recevoir|avoir|encaisser|percevoir) /.test(n))
    )
      return {m: 'recu', venir: 1, ents: de, per: p ? [p] : []};
    if (!RENTRE.test(n) || DEJA_RENTRE.test(n) || (c && (c.prix || c.mots.some((w) => !RENTRE_MOTS.has(w.trim())) || de.length)))
      return null;
    if (
      Z.P.length > 1 ||
      !Z.s
        .replace(/¤/g, ' ')
        .trim()
        .split(/ +/)
        .every((w) => !w || RENTRE_MOTS.has(w))
    )
      return null;
    const fut = / (?:vais|va|vont|dois|doit|doivent|devrais|devrait|devraient|prevue?s?|prochaine?s?|bientot|prochainement) /.test(n);
    if (!p)
      return fut && / (?:quand|prevue?s?|prochaine?s?|bientot|prochainement|rentrees?|entrees?) /.test(n) ? {m: 'paye', per: []} : null;
    if (p.b < M.today || !(fut || p.a > M.today || (p.b > M.today && / (?:avant|d ici|jusqu) /.test(n)))) return null;
    const V = payesDans({a: p.a > M.today ? p.a : M.today, b: p.b});
    if (V.length) return {m: 'paye', per: [p]};
    // une paye qu'on attend encore : c'est elle, la réponse
    if (M.aveugle || M.payAttendue || M.payPerdue || M.payJour) return {m: 'paye', per: []};
    return {m: 'recu', venir: 1, per: [p]};
  }
  function rienAVenir(c) {
    const M = NEO.M,
      b = B();
    if (c.ents.length) {
      const La = filtrer(avec(c, {venir: null, per: []}), null).filter((x) => x.v > 0),
        d = La[La.length - 1],
        qui = sujet(avec(c, {venir: null}), true);
      return {
        gros: 0,
        court: 'rien de prévu',
        phrase:
          '<b>Rien de prévu</b> ' +
          qui +
          (c.per[0] ? ' ' + nomPer(c.per[0]) : '') +
          '.' +
          (d ? ' La dernière fois : ' + P(d.v) + ', le ' + b.fj(d.date) + ' ' + d.date.slice(0, 4) + '.' : ''),
        notes: [
          M.aideFinie && c.ents[0].v.includes(NEO.plat(b.PERSO.proche).toUpperCase().trim())
            ? "L'aide " + e(b.deN(b.PERSO.proche)) + ' est finie depuis que tu as ton salaire.'
            : '',
          La.length
            ? 'En tout, tu as reçu ' +
              P(b.sum(La, (x) => x.v)) +
              ' ' +
              qui +
              ' depuis ' +
              b.fml(M.months[0]) +
              ', en ' +
              fois(La.length) +
              '.'
            : '',
          "Je ne connais que ta paye. Un virement de quelqu'un, je le verrai quand il arrivera."
        ].filter(Boolean),
        ops: La.slice().reverse(),
        suites: [
          ['Ma prochaine paye', avec(c, {m: 'paye', venir: null, per: [], ents: []})],
          ["Qui m'envoie de l'argent ?", avec(c, {m: 'recu', venir: null, qui: 'tous', per: [], ents: []})]
        ],
        n: La.length
      };
    }
    const per = c.per[0],
      L = NEO.base(M).L.filter((x) => x.v > 0 && x.date >= per.a && x.date <= per.b && /^(?:revenu|pret)$/.test(x.k)),
      R = NEO.bilan(L),
      gagne = b.r2((R.salaire || 0) + (R.aides || 0) + (R.extra || 0)),
      n = NEO.T.paye - NEO.T.auj,
      paye = '<b>' + P(M.salaireMois(M.payMois)) + '</b>, le ' + b.fjj(M.payDate) + ' au plus tard (' + NEO.dansJ(n) + ')';
    return {
      gros: 0,
      court: 'rien de prévu',
      phrase: / paye /.test(' ' + NEO.plat(per.nom) + ' ')
        ? 'Rien de prévu avant ta paye : ' + paye + '.'
        : (L.length && !/^(?:d'ici|avant|jusqu)/.test(per.nom) ? 'Plus rien' : 'Rien') +
          ' de prévu ' +
          nomPer(per) +
          ". La prochaine rentrée d'argent, c'est ta paye : " +
          paye +
          '.',
      notes: [
        gagne || R.prets
          ? 'Déjà reçu ' +
            nomPer(per) +
            ' : ' +
            [gagne ? P(gagne) : '', R.prets ? P(R.prets) + ' prêtés, à rendre' : ''].filter(Boolean).join(' et ') +
            '.'
          : '',
        ((x) => (x ? maj(avance(x)) : ''))(enAvance(per)),
        "Je ne connais que ta paye. Un remboursement ou un virement de quelqu'un, je le verrai quand il arrivera."
      ].filter(Boolean),
      ops: L.slice().reverse(),
      jour: M.payDate,
      preuve: 'paye',
      suites: [
        ['Ma prochaine paye', avec(c, {m: 'paye', venir: null, per: []})],
        ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', venir: null, per: []})],
        ["Qui m'envoie de l'argent ?", avec(c, {m: 'recu', venir: null, qui: 'tous', per: []})]
      ],
      n: L.length
    };
  }
  // « je suis payé demain ? », « ma paye tombe avant le 5 ? », « … avant le téléphone ? » : ce que tu dis, face à la date que j'attends
  const MA_PAYE_VIENT =
      '^ (?:et |mais |alors |du coup |donc )?(?:je (?:suis|serai|vais etre|devrais etre|peux etre) (?:bien |deja |enfin )*payee?|(?:on|ils?|mon patron|mon employeur) (?:me|va me|vont me|doit me) (?:payer?|paie|payent|versent?|verser|virent?|virer)|(?:ma |mon |la |le )(?:prochaine? )?(?:paye|paie|salaire|virement de (?:paye|salaire))(?: (?:c est|est|sera|arrivera?|arrive|tombera?|tombe|vient|viendra|va|doit|devrait|peut|la|deja|bien|arriver|tomber|etre|venir|dessus|sur mon compte))+)',
    PAYE_JOUR = new RegExp(MA_PAYE_VIENT + '((?: (?:avant|pour|vers|des|apres|d ici|au plus tard|pile|juste))*) $'),
    PAYE_AVANT = new RegExp(
      MA_PAYE_VIENT +
        ' (avant|apres|a temps pour|assez tot pour) (?:que |de (?:payer|rembourser|rendre)(?: a)? |le (?:prelevement|paiement) (?:d |de |du |des )?)?(.+?)(?: (?:part|parte|passe|tombe|arrive|soit prelevee?))? $'
    );
  // « combien je peux dépenser ce week-end ? », « il me reste combien jusqu'à vendredi ? », « j'ai combien pour la semaine ? »
  const PEUX_COMBIEN =
      / (?:peu[xt]|puis|pourrai[st]?) (?:je |on |encore |bien |vraiment |me permettre (?:de )?)*(?:depenser|claquer|cramer|retirer|sortir|utiliser|flamber|combien|permettre|mettre(?= (?:dans|pour|sur|en|a) (?!cote))) | combien (?:j ai|ai je|on a) (?:encore )?(?:le droit (?:de|a)|a depenser|pour|de budget) | (?:j ai|ai je|on a) (?:encore )?(?:le droit (?:de|a) (?:depenser )?)?combien (?:a depenser|pour|de budget|d argent pour) /,
    RESTE_COMBIEN =
      / (?:il me rester?a?|me reste t il|reste t il) .*(?:d ici|jusqu (?:a|au|en)|avant|pour|a depenser) | (?:d ici|jusqu (?:a|au|en)|avant|pour) .*(?:il me rester?a?|me reste t il|reste t il) /,
    BUDGET_DE =
      /^ (?:quel (?:est |sera )?|c est quoi )?(?:mon |le |un )?budget (?:max(?:imum)? |d argent |dispo(?:nible)? )*(?:pour |de |du |d |jusqu (?:a |au |en )|d ici |avant |ce |cette |ces )/,
    MOTS_RESTE = new Set(
      (
        'combien quelle quel quoi somme montant budget est sera c je on j il peux peut peu puis pourrai pourrais pourrait ai a as au aux de d du des l la le les mon ma mes me moi en par pour et alors sinon ok ' +
        'depenser claquer cramer retirer sortir utiliser flamber permettre mettre dans sur offrir faire tenir vivre finir terminer passer avoir rester reste restera t encore bien vraiment droit maximum max maxi argent sous thune thunes fric euros ' +
        'dispo disponible libre jusqu sans risque danger maintenant jour jours chaque comme juste ici'
      ).split(' ')
    );
  // la période demandée, et rien d'autre dans la phrase
  function peuxLe(n) {
    const M = NEO.M,
      b = B();
    // « qu'est-ce que je peux m'acheter avant Noël ? »
    // « combien je peux mettre dans un cadeau pour maman ? » : l'enveloppe, et ton budget du jour
    const cad = n.match(
      / combien (?:est ce que )?(?:je peux|puis je|peux je|on peut|je pourrais) (?:encore )?mettre (?:dans|pour|sur) (.+) $/
    );
    if (cad && !periodes(n, M, true).P.length) {
      const X = entites(' ' + cad[1] + ' ', M),
        E = X.E.filter((x) => x.t === 'cat' && !x.corrige);
      if (E.length === 1 && X.E.every((x) => x === E[0] || x.t === 'march')) return {poste: E};
    }
    const quoi =
      / (?:qu est ce que|quoi|que|combien) (?:.* )?(?:je peux|puis je|peux je|on peut) (?:encore )?(?:m |me )?(?:acheter|offrir|payer|prendre) | je peux (?:encore )?(?:m |me )?(?:acheter|offrir|payer|prendre) quoi /.test(
        n
      );
    if (
      !quoi &&
      (!/ (?:combien|budget|quel(?:le)? (?:somme|montant)) /.test(n) ||
        !(PEUX_COMBIEN.test(n) || (RESTE_COMBIEN.test(n) && !/ \d+ (?:jours?|semaines?) (?:avant|apres) /.test(n)) || BUDGET_DE.test(n)))
    )
      return null;
    const Z = periodes(n, M, true),
      d = !Z.P.length && NEO.plusTard ? NEO.plusTard.date(n) : null,
      W = / (?:ce |le |mon |pour ce |pour le )*week end /,
      S = / (?:par|pour (?:la|ma|une)) semaine /,
      F = / (?:finir|terminer|passer) (?:le |mon )?mois /;
    let s = n,
      p = null;
    if (Z.P.length === 1 && !Z.P[0].tout && !Z.P[0].glisse) {
      p = Z.P[0];
      s = Z.s;
      const f = /Noël/.test(p.nom) && p.a <= M.today && !p.dici && NEO.plusTard.date(n);
      if (f && f.le.fete) p = {a: M.today, b: f.le.b, nom: f.le.nom, dici: true};
    } else if (Z.P.length) return null;
    else if (W.test(n)) {
      p = leWeekEnd();
      s = n.replace(W, ' ');
    } else if (S.test(n)) {
      p = / par semaine /.test(n)
        ? {a: M.today, b: b.addDays(M.today, 6), nom: 'par semaine', chaque: 7}
        : {a: M.today, b: b.addDays(M.today, 6), nom: 'sur 7 jours'};
      s = n.replace(S, ' ');
    } else if (F.test(n)) {
      p = Object.assign(mPer(M.cur), {nom: "d'ici la fin du mois"});
      s = n.replace(F, ' ');
    } else if (/ par mois /.test(n)) {
      p = {a: b.addDays(M.today, 1), b: M.plan.rows[M.plan.rows.length - 1].m + '-28', nom: 'par mois', chaque: 1};
      s = n.replace(' par mois ', ' ');
    } else if (d) {
      p = d.le;
      s = d.s;
    }
    if (!p || (p.b < M.today && !p.paye)) return null;
    let E = [];
    if (quoi) s = s.replace(/ (?:qu|que|ce|m|acheter|offrir|payer|prendre)(?= )/g, ' ');
    if (
      s
        .replace(/¤/g, ' ')
        .trim()
        .split(/ +/)
        .some((w) => w && !MOTS_RESTE.has(w))
    ) {
      // « … en tabac cette semaine ? » : c'est l'enveloppe qui répond
      const X = entites(s.replace(/¤/g, ' '), M);
      E = X.E.filter((x) => x.t === 'cat' && !x.corrige);
      if (E.length !== 1 || X.E.length !== 1 || X.mots.some((w) => !MOTS_RESTE.has(w))) return null;
    }
    if (E.length) return {poste: E, pour: p};
    if (p.b === M.today) return {tout: 1}; // le dernier jour : c'est ton budget d'aujourd'hui
    // « d'ici ma paye » : c'est la réponse de tous les jours
    if (p.paye && p.b < M.payDate) return {tout: 1};
    // le mois ou la semaine déjà commencés : ce qui en reste
    return p.a <= M.today && p.b === b.mdate(M.cur, 31) ? Object.assign({}, p, {nom: "d'ici la fin du mois"}) : p;
  }
  function payeLe(n) {
    const b = B(),
      M = NEO.M,
      auj = M.today,
      ce = / (?:aujourd hui|ce (?:soir|matin|midi)|cet apres midi|dans la journee) /,
      r = ce.test(n) ? {le: {a: auj, b: auj, nom: "aujourd'hui"}, s: n.replace(ce, ' ')} : NEO.plusTard && NEO.plusTard.date(n),
      net0 = (t) => t.replace(/ (?:quand|est ce que|bien|normalement) /g, ' '),
      x = r && net0(r.s).match(PAYE_JOUR);
    if (!x) {
      // un contrat, un rendez-vous ou une personne à rembourser
      const y = net0(n).match(PAYE_AVANT);
      if (!y) return null;
      const mot = ' ' + y[2].trim() + ' ';
      if (/^ (?:mes|tous mes|les|toutes mes) (?:prelevements?|factures?|charges|abonnements?|paiements?|contrats?) $/.test(mot))
        return {tout: 1};
      const K = NEO.contrats
          .nommes(mot)
          .map((k) => {
            // une somme en retard garde sa vraie date : je n'annonce pas « demain »
            const Z = (k.dates || []).filter((z) => z.date >= auj && z.montant > 0);
            return {nom: k.nom, d: Z.find((z) => !z.retard) || Z[0]};
          })
          .filter((k) => k.d)
          .map((k) => ({nom: k.nom, date: k.d.retard ? k.d.prevu || k.d.date : k.d.date, v: k.d.montant, retard: !!k.d.retard})),
        D = b
          .dues(M, 'dette')
          .filter(
            (z) =>
              z.d >= auj &&
              NEO.plat(z.e.beneficiaire || '')
                .split(' ')
                .some((w) => w.length > 2 && mot.includes(' ' + w + ' '))
          )
          .map((z) => ({nom: z.e.beneficiaire, date: z.d, v: z.v}));
      // un voyage déjà payé : plus rien à verser, mais il a un jour
      const V = NEO.contrats
          .evenements()
          .filter((z) => z.date >= auj && mot.split(' ').some((w) => w && z.mots.has(w)))
          .map((z) => ({nom: z.nom, date: z.date, v: 0})),
        quoi = K.concat(D).sort((p, q1) => (p.date < q1.date ? -1 : 1))[0] || V[0];
      return quoi ? {quoi, avant: y[1] !== 'apres', nom: quoi.nom} : null;
    }
    const le = r.le,
      mot = (x[1] || '').trim(),
      nu = le.nom.replace(/^d'ici /, ''),
      suit = le.nom.match(/^dans les \d+ jours (après .+)$/);
    // « avant mon assurance », « après le 5 » : la date a emporté son petit mot
    if (/^avant /.test(le.nom)) return {a: auj, b: le.b, nom: le.nom};
    if (suit) return {apres: true, a: le.a, b: null, nom: suit[1]};
    const avant = /\bavant\b/.test(mot) || (le.fete && / avant /.test(n)),
      apres = /\bapres\b/.test(mot);
    // tout un mois ou plus : c'est « combien je vais toucher en janvier ? »
    if (!avant && !apres && b.diffDays(le.a, le.b) > 10) return null;
    const jusque = avant || le.fete || /ici/.test(mot + le.nom);
    return {
      apres,
      a: apres ? b.addDays(le.b, 1) : jusque ? auj : le.a,
      b: apres ? null : avant ? b.addDays(le.fete ? le.b : le.a, -1) : le.b,
      nom: (avant ? 'avant ' : apres ? 'après ' : '') + (avant || apres ? nu : le.nom)
    };
  }
  /* « combien j'ai dépensé en alcool ? » : ta banque ne connaît pas ce mot. Donner le total de tout serait faux, et zéro aussi :
     la question garde sa chose, et la réponse dit ce qui est su */
  const PLEINS = [
    [/^dettes?$/, {t: 'cat', v: ['Remboursement'], nom: 'en dettes rendues'}],
    [/^(?:factures?|charges?)$/, {t: 'grp', v: ['Charges fixes'], nom: 'en charges fixes (factures et abonnements)'}],
    [/^banques?$/, {t: 'cat', v: ['Frais bancaires'], nom: 'en frais bancaires'}],
    [
      /^(?:indispensables?|utiles?|necessaires?|essentiels?|obligatoires?)$/,
      {
        t: 'grp',
        v: ['Charges fixes', 'Vie courante'],
        nom: 'en charges fixes et vie courante',
        note: 'Je compte tes contrats, les courses, le carburant, la santé, les transports et la voiture.'
      }
    ],
    [/^(?:inutiles?|superflue?s?|futiles?|betises|conneries|gaspill\w*)$/, () => futile()]
  ];
  // « gaspillé », « inutile » : c'est toi qui juges. Je compte tes plaisirs, sans ceux que tu m'as demandé de ne pas toucher
  const futile = () => {
    const b = B(),
      rac = (t) => NEO.plat(String(t)).trim().split(' ')[0],
      I = (NEO.M.profil.intouchables || []).map(rac),
      T = (b.GROUPES.find((g) => g.nom === 'Plaisirs') || {cats: []}).cats.filter((k) => NEO.base(NEO.M).cats[k]),
      G = T.filter((k) => I.includes(rac(k))),
      V = T.filter((k) => !G.includes(k)),
      hors = G.length ? ' hors ' + b.etListe(G.map((k) => b.min1(k).replace(/ et .*/, ''))) : '';
    return {
      t: 'cat',
      v: V,
      nom: 'en plaisirs' + hors,
      futile: 1,
      note: "« Inutile », c'est toi qui décides. Je compte " + b.etListe(V.map((k) => e(b.min1(k)))) + '.'
    };
  };
  function chosesDites(c, s0, q) {
    // « resto et livraison » : le second mot est déjà dans le poste du premier
    if (c.ignores.length && c.ents.length)
      c.ignores = c.ignores.filter((w) => {
        const k = objet(w);
        return !k || !c.ents.some((x) => x.t === 'cat' && x.v.includes(k));
      });
    const plein = (z) => (typeof z[1] === 'function' ? z[1]() : Object.assign({}, z[1]));
    if (
      / petite?s? (?:depenses?|achats?|paiements?|sommes?|trucs?|montants?) /.test(s0) &&
      c.prix == null &&
      c.min == null &&
      c.max == null
    ) {
      const autres = (w) => !/^(?:petite?s?|trucs?)$/.test(w);
      c.max = 10;
      c.petit = 1;
      c.mots = c.mots.filter(autres);
      c.ignores = c.ignores.filter(autres);
      return;
    }
    // « j'ai payé » donne aussi le mot « paye », qui s'en va plus loin
    if (c.ents.some((x) => !x.salaire) || c.mots.length || c.face || c.type || c.prix != null || c.min != null || c.max != null) return;
    // « mes factures en janvier », demandé en décembre : celles qui arrivent, pas celles d'il y a un an
    const p0 = c.per[0],
      cur = +NEO.M.cur.slice(5),
      tour = (n) => (n + 12) % 12 || 12,
      proche =
        !!p0 &&
        !!p0.un &&
        p0.a.slice(0, 7) < NEO.M.cur &&
        !/ (?:ai|as|a|ont|avais|etaient|depens\w*|cout\w*|pay\w*|debit\w*) /.test(s0) &&
        !/ 20\d\d | dernier| passe/.test(s0) &&
        tour(+p0.a.slice(5, 7) - cur) < tour(cur - +p0.a.slice(5, 7));
    if (proche && / (?:factures?|charges?) /.test(s0)) {
      c.ignores = c.ignores.filter((w) => !/^(?:factures?|charges?)$/.test(w));
      c.proche = 1;
    }
    const avenir =
        proche ||
        c.per.some((p) => p.futur || p.a > NEO.M.today) ||
        / (?:dois|doit|doivent|vais|va|vont|reste|restent|prochaine?s?|a payer|a venir|aurai|faudra|faut|encore) /.test(s0),
      m = avenir
        ? null
        : s0.match(/ (?:en|d|de|des|mes|les|ma|la|quelles|toutes) (?:grosses )?(factures?|charges?) /) &&
            (c.per.length ||
              DEP.test(s0) ||
              /^ (?:(?:c est|cest) quoi |quelles? (?:sont|est) |montre(?: moi)? |voir |la liste (?:de )?|toutes )*(?:mes|les) (?:grosses )?(?:factures?|charges?) $/.test(
                s0
              ))
          ? s0.match(/ (factures?|charges?) /)
          : s0.match(/ (?:ai|je|coute\w*|ont) .*(?: en| d| de| des| mes| les| pour| ma| la) (dettes?|banques?) /) ||
            (c.per.length && s0.match(/ (gaspill\w*) /)),
      x = m && PLEINS.find((y) => y[0].test(m[1]));
    if (x) {
      c.ents = [plein(x)];
      c.ignores = c.ignores.filter((w) => w !== m[1]);
      return;
    }
    if (!DEP.test(s0)) return;
    const y = c.ignores.length === 1 && PLEINS.find((z) => z[0].test(c.ignores[0])),
      fils = (B().PERSO || {}).enfant;
    if (y || (fils && c.ignores.length === 1 && /^(?:enfants?|gosses?|gamins?)$/.test(c.ignores[0]) && NEO.base(NEO.M).cats[fils])) {
      c.ents = [y ? plein(y) : {t: 'cat', v: [fils], nom: 'pour ' + fils}];
      c.ignores = [];
      return;
    }
    // un contrat pas encore commencé (« en loyer ») : c'est lui qui répond
    const V = c.ignores.length === 1 && c.per.length < 2 ? NEO.contrats.nommes(' ' + c.ignores[0] + ' ') : [];
    if (V.length && V.every((z) => z.id.startsWith('f:'))) {
      c.ents = Array.from(new Set(V.map((z) => z.cat))).map((k) => ({t: 'cat', v: [k]}));
      c.cont = V.map((z) => z.id);
      c.pasNe = V.every((z) => z.des && !z.ops.length);
      c.ignores = [];
      return;
    }
    const L = c.ignores.filter((w) =>
      new RegExp(' (?:en|de|d|du|des|pour|les?|la|l|aux?|mon|ma|mes|un|une|ce|cet|cette|ces) (?:\\S+ )?' + w + ' ').test(s0)
    );
    if (!L.length || c.ignores.length > 2) return;
    // le mot comme tu l'as écrit, avec ses accents
    const T = String(q || '')
        .split(/[\s,;:!?.()"«»]+/)
        .map((t) => t.replace(/^(?:[dlcjnmts]|qu)['’]/i, ''))
        .filter(Boolean),
      i = T.findIndex((t) => NEO.plat(t) === L[0]),
      j = T.findIndex((t) => NEO.plat(t) === L[L.length - 1]);
    c.chose = {mots: L, dit: i >= 0 && j >= i && j - i < 4 ? T.slice(i, j + 1).join(' ') : L.join(' ')};
    c.mots = L;
    c.ignores = c.ignores.filter((w) => !L.includes(w));
  }
  const RARES = / (?:imprevue?s?|exceptionnel(?:le)?s?|inhabituel(?:le)?s?|hors (?:de l )?(?:ordinaire|commun|norme)) /;
  const CHOSE_OK =
    /^(?:depense|nombre|moyenne|gros|dernier|premier|evolution|normal|comparer|part|jour|bilan|enveloppe|top|prochain|pourquoi|sans|record|vivre)$/;
  const rienDe = (c) => {
    const b = B(),
      M = NEO.M,
      per = c.per[0] && c.per[0].a <= M.today ? c.per[0] : null,
      g0 = c.chose.mots.map(objet).find(Boolean),
      g = c.chose.cat || g0,
      d = g ? null : NEO.deviner(c.chose.mots, 0, M.today, {}),
      cat = g || (d && d.p >= 0.7 && d.cat !== 'À identifier' ? d.cat : null),
      c2 = cat ? avec(c, {m: 'depense', chose: null, mots: [], ents: [{t: 'cat', v: [cat]}]}) : null,
      p2 = per || der12();
    return {
      gros: 'Introuvable',
      phrase:
        'Aucun paiement ne porte le mot « ' +
        e(c.chose.dit) +
        ' »' +
        (per ? ' ' + nomPer(per) : '') +
        '. Ta banque me donne le nom du magasin, jamais ce que tu y achètes.',
      notes: [
        c2
          ? 'Le poste le plus proche : <b>' +
            e(cat) +
            '</b>, ' +
            ((v) => (v > 0.005 ? P(v) : 'rien'))(valeur(c2, filtrer(c2, p2))) +
            ' ' +
            nomPer(p2) +
            '.'
          : '',
        // un animal ne s'achète pas toutes les semaines : ses croquettes, si
        'Pour suivre ça, note tes achats avec leur nom (« 12 € ' +
          (OBJ.get(c.chose.mots[0].replace(/[sx]$/, '')) === '' ? 'de croquettes' : e(B().deN(c.chose.dit))) +
          ' ») : je les retrouverai.'
      ],
      vide: true,
      ops: [],
      suites: [
        c2 ? [cat, avec(c2, {per: per ? [per] : []})] : null,
        ['Toutes mes dépenses', avec(c, {m: 'depense', chose: null, mots: [], per: per ? [per] : []})]
      ].filter(Boolean),
      n: 0
    };
  };
  /* « combien m'ont coûté mes abonnements en novembre ? » : quand tous les mots parlent d'eux ou du temps, c'est d'eux qu'il s'agit,
     jamais de toutes tes dépenses */
  const ABO = / (?:abonnements|abos|(?:d|en|quel) abonnement) /,
    ABO_MOTS = new Set(
      (
        'abonnements abonnement abos mes les des mon ma me m d de du en au aux le la l un une et combien quels quel quelles quelle est sont ce ces ca que c quoi j ai je tu t on a ont as moi y il qu qui pour comme ' +
        'coute coutent coutaient coutait coutes couter cout couts paye payes payee payees paie paies payer depense depenses depensais depenser sort sorti sortis sortir parti partis partir part partent ' +
        'va vais vont doit doivent dois devrai passe passes passer passent tombe tombent tomber debite debites preleve preleves tout tous toutes total liste voir montre dis donne deja encore reste restent restant ' +
        'bien actuels actuel avais avait avaient etaient eu nombre bilan recap par mois an argent venir ¤'
      ).split(' ')
    ),
    ABO_FUT = / (?:va|vais|vont|doit|doivent|dois|devrai|partent|tombent|passent|reste|restent|restant|venir) /,
    ABO_FAIT =
      / (?:ai|as|ont|a|avais|avait|avaient|etaient|coutaient|coutait|deja|payes|payees|sortis|partis|passes|debites|preleves|depensais) /;
  function abonne(n, s, M) {
    if (!ABO.test(s)) return null;
    const f = periodes(s, M, true),
      h = periodes(s, M, false);
    if (
      f.P.length > 1 ||
      !f.s
        .trim()
        .split(/ +/)
        .every((w) => ABO_MOTS.has(w))
    )
      return null;
    let p = null;
    // « de février à mars » : ce « a » n'est pas celui de « a payé »
    const fait = ABO_FAIT.test(f.s),
      p1 = f.P[0],
      // « en février et en mars » : les deux, dans le passé aussi
      p0 =
        p1 && h.P.length > 1 && h.P.every((x) => x.mois)
          ? Object.assign({}, h.P[0], {b: h.P[h.P.length - 1].b, un: false, nom: p1.nom.replace(/ 20\d\d$/, ' ' + h.P[0].a.slice(0, 4))})
          : h.P[0];
    if (p1 && p0 && !p1.tout) {
      const venir = ABO_FUT.test(s) && !fait;
      // en cours : ce qui est passé, puis ce qui reste ; sinon la plus proche, dans le sens de la phrase
      p =
        p0.a <= M.today && p0.b >= M.today && !venir
          ? p0
          : p1.a > M.today && !fait && (venir || p0.b >= M.today || B().diffDays(M.today, p1.a) <= B().diffDays(p0.b, M.today))
            ? p1
            : venir && p1.b > M.today
              ? p1
              : p0;
    } else if (/ (?:reste|restent|restant) /.test(s))
      p = {a: B().addDays(M.today, 1), b: M.cur + '-' + p2(B().dim(M.cur)), nom: "d'ici la fin du mois", futur: true, dici: true};
    if (p && (p.a > M.today || (p.b > M.today && ABO_FUT.test(s) && !fait)))
      return {m: 'prochain', per: [p], ents: [{t: 'cat', v: B().postesFixes(M, p.b.slice(0, 7)), nom: 'en abonnements', abos: true}]};
    return {m: 'abos', per: p ? [p] : [], ents: []};
  }
  // « combien j'ai déjà remboursé ? », « combien j'ai rendu à… en décembre ? », « combien on m'a prêté ? » : tes dettes, pas tous tes achats
  const J_AI_RENDU = / (?:j ai|ai je|on a) (?:deja |encore |bien |enfin )*(?:rendu|rembourse)(?:e|es|s)? /,
    M_A_PRETE = / (?:m|nous) (?:a|ont|avait|avaient) (?:deja |bien |encore )*(?:prete|avance)(?:e|es|s)? /;
  function rendus(n, c, s) {
    const M = NEO.M,
      D = M.dettes,
      r = J_AI_RENDU.test(n),
      p = !r && M_A_PRETE.test(n);
    if (!/ (?:combien|quoi|en tout|au total|quelle somme) /.test(n) || (c && c.prix != null)) return null;
    // « combien j'ai prêté ? » : ton compte ne sait pas ce qu'on te doit
    if (/ j ai (?:deja )?prete(?:s|e|es)? /.test(n) && NEO.etat) return {m: 'doit'};
    if (!(r || p) || !D || !D.list.length) return null;
    const dit = (x) => {
        const w = NEO.plat(x.nom).trim();
        return / belle mere /.test(n) ? /belle/.test(w) : w === 'maman' ? / (?:maman|mere|daronne) /.test(n) : n.includes(' ' + w + ' ');
      },
      L = D.list.filter(dit),
      Z = periodes(s, M, false),
      per = Z.P.length === 1 ? Z.P[0] : null,
      autre = c && c.ents.some((x) => !(x.t === 'march' && L.length) && !(x.t === 'cat' && x.v.every((v) => v === 'Remboursement')));
    if ((autre && !(L.length && c.ents.every((x) => x.t !== 'zone' && x.t !== 'ville'))) || Z.P.length > 1) return null;
    // quelqu'un à qui tu ne dois rien, ou un magasin : ce n'est pas une dette
    if (
      !L.length &&
      ((c && c.mots.some((w) => !/^(?:rendu|rembourse|prete|avance|dette)/.test(w))) || / a (?:ma|mon|la|le|un|une) /.test(n))
    )
      return null;
    if (p) return per ? null : {m: 'dettes', prete: 1, noms: L.map((x) => x.nom)};
    return {m: 'dettes', rendu: 1, noms: L.map((x) => x.nom), per: per && !per.tout ? [per] : []};
  }
  function versDemain(c, q, prec) {
    const M = NEO.M,
      T = NEO.T;
    if (!M || !T || !NEO.contrats) return null;
    // « mon patron me paye assez ? », « combien je devrais gagner ? » : la loi, déjà lue ; vivre avec est proposé en dessous
    if (
      c &&
      (c.m === 'bienpaye' ||
        c.m === 'repete' ||
        c.m === 'allure' ||
        c.m === 'viser' ||
        c.m === 'mieux' ||
        (NEO.autrement && NEO.autrement.sait(c)) ||
        (c.m === 'conseil' && c.ton) ||
        (c.m === 'contrats' && c.jourj) ||
        (c.m === 'suppose' && c.sup && (c.sup.t === 'logis' || c.sup.le)))
    )
      return c;
    const n = auFutur(norm(q)),
      s = lue(q);
    const ab =
      !(prec && /^ (?:et|ou|puis|sinon|alors) /.test(n)) &&
      (!c || !/^(?:moins|contrats|contrat|si|neuf|conseil|piste|gagner|negocier|limite|mot)$/.test(c.m))
        ? abonne(n, s, M)
        : null;
    if (ab)
      return Object.assign(avec(c || {s0: s}, ab), {
        q,
        s0: s,
        ignores: [],
        mots: [],
        sens: null,
        type: null,
        wd: null,
        par: null,
        prix: null
      });
    if (prec && /^ (?:et|ou|puis|sinon|alors) /.test(n)) return null;
    const ra = !(c && /^(?:rendu|noter)$/.test(c.m)) && rendus(n, c, s);
    if (ra)
      return Object.assign(
        avec(c || {s0: s}, Object.assign({per: [], ents: [], mots: [], sens: null, type: null, wd: null, par: null, prix: null}, ra)),
        {q, s0: s, ignores: []}
      );
    const mq = manqueArgent(n, c, s);
    if (mq)
      return Object.assign(
        avec(c || {s0: s}, Object.assign({ents: [], mots: [], sens: null, type: null, wd: null, par: null, prix: null}, mq)),
        {q, s0: mq.s0 || s, ignores: []}
      );
    const re = rentrees(n, c, s);
    if (re)
      return Object.assign(
        avec(
          c || {s0: s},
          Object.assign({ents: [], mots: [], sens: re.venir ? 'recu' : null, type: null, wd: null, par: null, prix: null}, re)
        ),
        {q, s0: s, ignores: []}
      );
    // là où tu vis, d'après tes paiements
    const ici = NEO.sejours(M).filter((x) => x.ici)[0];
    // « combien il faut pour vivre à Marseille ? », « la vie y est plus chère ? » : une journée là-bas, à côté d'une journée ici
    if (ici && / (?:vivre|vie) /.test(n) && / (?:combien|chere?|coute\w*|coutait|cout|prix|plus|moins) /.test(n)) {
      const loin = entites(periodes(s, M, true).s, M).E.filter((x) => /^(?:zone|ville)$/.test(x.t) && !x.v.includes(ici.zone));
      if (loin.length === 1)
        return Object.assign(
          avec(c || {s0: s}, {m: 'comparer', vie: 1, per: [], ents: [loin[0], {t: 'zone', v: [ici.zone]}], mots: [], sens: null}),
          {q, s0: s, ignores: []}
        );
    }
    // « j'ai assez pour finir le mois ? », « mon solde suffit ? », « ça suffit ? » : tenir jusqu'à la paye
    if (
      (ASSEZ.test(n) ||
        (/\?/.test(q) && /^ (?:et )?(?:est ce que )?ca (?:me |nous )?suffit(?: vraiment| bien| encore| quand meme| la)* $/.test(n))) &&
      !(c && (c.prix || c.ents.length))
    )
      return Object.assign(avec(c || {s0: s}, {m: 'tenir', per: [], ents: [], mots: [], sens: null}), {q, s0: s, ignores: []});
    // « j'ai des rendez-vous ? » : ceux qui ont une somme à payer
    const rdv =
      RDV.test(n) && !/ (?:paye|regle|eu|depense|coute|rate|manque|derniere?s?|passe|fait|chez le coiffeur|garage|banque)\w* /.test(n);
    // « mon patron va me payer quand ? » : c'est ta paye
    const pile = payeLe(n);
    // « ma paye arrive avant mes prélèvements ? » : ce qui part d'ici là
    if (pile && pile.tout) return Object.assign(comprendre("qu'est-ce qui part avant ma paye ?", null, {}), {q});
    const pd = c && c.prix ? null : peuxLe(n);
    if (pd && (pd.tout || pd.poste))
      return Object.assign(
        avec(c || {s0: s}, {
          m: pd.poste ? 'enveloppe' : 'reste',
          pour: pd.pour || null,
          per: [],
          ents: pd.poste || [],
          mots: [],
          sens: null,
          type: null,
          wd: null,
          par: null
        }),
        {q, s0: s, ignores: []}
      );
    if (pd)
      return Object.assign(
        avec(c || {s0: s}, {m: 'reste', pd: 1, per: [pd], ents: [], mots: [], sens: null, type: null, wd: null, par: null}),
        {q, s0: s, ignores: []}
      );
    if (pile)
      return Object.assign(
        avec(c || {s0: s}, {m: 'paye', pile, per: [], ents: [], mots: [], sens: null, qui: null, arrivee: false, type: null, wd: null}),
        {q, s0: s, ignores: []}
      );
    if (
      / (?:patron|boss|chef|employeur|boite|entreprise) (?:va |doit |vont )(?:bientot |enfin )?(?:me|m) (?:payer|verser|virer) | (?:va|doit|vont) (?:bientot |enfin )?(?:me|m) (?:payer|verser|virer) (?:mon |ma |l )?(?:patron|boss|chef|employeur|boite|entreprise) /.test(
        n
      )
    ) {
      const p = c && c.per.length === 1 ? c.per[0] : null,
        // « en janvier », et elle est déjà là : ce que tu as reçu
        la =
          p &&
          p.a <= M.today &&
          !payesDans({a: M.today, b: p.b}).length &&
          NEO.base(M).L.some((x) => x.k === 'revenu' && /^(?:Revenus|Salaire)$/.test(x.cat) && x.date >= p.a && x.date <= p.b);
      return Object.assign(
        avec(
          c || {s0: s},
          la
            ? {m: 'recu', qui: 'paye', per: [p], ents: [], mots: [], sens: 'recu', type: null}
            : {m: 'paye', per: p ? [p] : [], ents: [], mots: [], sens: null}
        ),
        {q, s0: s, ignores: []}
      );
    }
    const qd = !(c && c.m === 'doit') && n.match(QUI_DONNE);
    if (qd) {
      const Z0 = periodes(n, M, / (?:va|vont|doit|doivent) /.test(qd[0])),
        rest = Z0.s
          .replace(QUI_DONNE, ' ')
          .replace(
            / (?:¤|c|est|de|d|l|du|des|mon|ma|mes|un|une|argent|sous|thunes?|fric|salaire|paye|paie|virements?|quoi|deja|en|le|la|ca|chaque|tous|les|mois|plus|encore|dernierement|recemment)(?= )/g,
            ''
          ),
        sorte =
          / (?:salaire|paye|paie|payer) /.test(n.replace(QUI_DONNE, ' ')) || /^pa(?:y|i)/.test(qd[1])
            ? 'paye'
            : /^pret/.test(qd[1])
              ? 'pret'
              : /^ren?/.test(qd[1])
                ? 'rendu'
                : 'tous',
        p = Z0.P.length === 1 ? Z0.P[0] : null;
      if (!rest.trim() && Z0.P.length < 2) {
        // « qui va me payer en janvier ? » : ta paye à venir, si elle n'est pas déjà là
        const V =
            p && /^(?:paye|tous)$/.test(sorte) && !/ (?:m|t) (?:a|ont|avait) /.test(qd[0]) && p.b > M.today && !M.aveugle
              ? payesDans({a: p.a > M.today ? p.a : M.today, b: p.b})
              : [],
          vu =
            p &&
            NEO.base(M).L.some((x) => x.k === 'revenu' && (x.cat === 'Revenus' || x.cat === 'Salaire') && x.date >= p.a && x.date <= p.b);
        return Object.assign(
          avec(
            c || {s0: s},
            V.length && !vu
              ? {m: 'paye', per: [p], ents: [], mots: [], sens: null}
              : {m: 'recu', qui: sorte, per: p ? [p] : [], ents: [], mots: [], sens: 'recu', type: null, wd: null, prix: null}
          ),
          {q, s0: s, ignores: []}
        );
      }
    }
    if (
      RACONTE.test(
        rdv ? n.replace(/ j ai /, ' ') : n.replace(/ j ai (?=besoin |(?:bien |encore |pas |plus )?(?:assez|suffisamment) )/, ' ')
      )
    )
      return null;
    const Z = periodes(s, M, true),
      p1 = Z.P.length === 1 && !Z.P[0].jour && !Z.P[0].tout ? Z.P[0] : null,
      p0 = c && c.per.length === 1 ? c.per[0] : null,
      attend = M_ATTEND.test(s) && (!c || !c.ents.length || (c.ents.length === 1 && / argent /.test(n)));
    // « combien il me reste si j'achète une place de ciné à 15 € ? » : cet achat, et ce qui reste d'abord
    if (
      c &&
      c.prix != null &&
      c.m === 'reste' &&
      !c.per.length &&
      / si (?:je |j )(?:m |me )?(?:re)?(?:fais|prends|achete|vais|mange|paie|paye|depense|offre|commande|mets|sors) /.test(n)
    )
      return Object.assign(avec(c, {m: 'acheter', per: [], mots: [], par: null, type: null}), {q, s0: s, ignores: []});
    // « combien il me reste si je fais le plein ? », « … après les courses ? » : au prix que tu y mets d'habitude
    const ach =
      !(c && (c.prix != null || c.per.length || c.m === 'si')) &&
      / combien /.test(n) &&
      / (?:reste|restera|resterait|aurai|aurais|aura) /.test(n) &&
      n.match(
        / (?:si (?:je |j )(?:m |me )?(?:re)?(?:fais|prends|achete|vais|mange|fume|mets|paie|paye|depense)|apres(?: avoir (?:fait|achete|pris|mange|paye|ete))?) (.*)$/
      );
    if (ach) {
      const x = entites(' ' + ach[1], M, null).E.filter(
          (v) => v.t === 'march' || (v.t === 'cat' && v.v.length === 1 && B().QUOTIDIEN.includes(v.v[0]))
        ),
        // « si je vais au ciné » : le prix du ciné, pas celui de toutes tes sorties
        y = x.length === 1 ? precis({m: 'depense', ents: x, mots: [], sauf: null, sens: null}, ach[1], true).ents : x,
        k = y.length === 1 && usuel(y[0]) ? y : x,
        u = k.length === 1 && usuel(k[0]);
      if (u)
        return Object.assign(avec(c || {s0: s}, {m: 'acheter', prix: u.v, usuel: u, per: [], ents: k, mots: [], min: null, max: null}), {
          q,
          s0: s,
          ignores: []
        });
    }
    // « à combien je finis janvier ? » : c'est ton solde ce jour-là
    if (
      / combien /.test(n) &&
      ((FINIR.test(n) && !/ (?:garder|laisser|prevoir|faut|faudra|faudrait|besoin) /.test(n)) ||
        (/ (?:restera|resterait|aurai|aurais) /.test(n) &&
          c &&
          c.m === 'depense' &&
          (vide(c) || c.mots.every((w) => /^rester/.test(w))) &&
          !c.ents.length)) &&
      !VIVRE.test(n) &&
      !/ (?:payer|rembourser|dettes?|contrats?|engagement) /.test(n)
    ) {
      const f = p1 && p1.b > M.today ? p1 : null,
        r =
          f || !Z.P.length
            ? comprendre0(
                ' il me restera combien ' + (f ? 'fin ' + (f.an ? f.a.slice(0, 4) : B().fml(f.b.slice(0, 7))) : 'a la fin du mois'),
                null,
                {}
              )
            : null;
      if (r) return Object.assign(r, {q, ignores: []});
      // le dernier jour du mois, « à la fin du mois » c'est maintenant
      if (p1 && p1.b === M.today && c && c.m !== 'solde')
        return Object.assign(avec(c || {s0: s}, {m: 'solde', per: [], ents: [], mots: []}), {q, s0: s, ignores: []});
    }
    // « combien je vais dépenser en janvier ? », « combien il me faut pour vivre ? » : le prévu et le quotidien ensemble
    const V = NEO.contrats.nommes(Z.s),
      // « pour vivre ici » : là où tu vis déjà, c'est toi
      E = ((c && c.ents) || []).filter((x) => !(ici && /^(?:zone|ville)$/.test(x.t) && x.v.every((v) => v === ici.zone))),
      vit =
        / (?:pour (?:vivre|tenir|survivre|finir|terminer)|besoin|vie) /.test(n) &&
        !E.length &&
        (!c || c.mots.every((w) => /^(?:vivre|tenir|survivre|besoin|argent|ici|vie|train|garder|laisser|prevoir|cout|coute)$/.test(w))),
      p9 =
        !Z.P.length && / (?:finir|terminer) (?:le |mon )?mois /.test(n)
          ? mPer(M.cur)
          : / pour (?:la|ma|une) semaine /.test(n) && !Z.P.length
            ? {a: B().addDays(M.today, 1), b: B().addDays(M.today, 7), nom: 'sur les 7 prochains jours'}
            : / pour (?:le |mon )?week end /.test(n) && !Z.P.length
              ? leWeekEnd()
              : p0 && p0.b > M.today
                ? p0
                : p1 && p1.b > M.today
                  ? p1
                  : Z.P.length === 1 && Z.P[0].jour && Z.P[0].a > M.today
                    ? Z.P[0]
                    : null,
      // « combien je vais rembourser en 2027 ? », « combien je vais économiser cette année ? »
      rend = / (?:vais|va|dois|devrai|faut|faudra|reste a) (?:me |lui |leur |en |encore )*(?:rembourser|rendre) /.test(n),
      cote =
        / (?:vais|peux|pourrai|pourrais|arriverai a|vais pouvoir) (?:reussir a )?(?:economiser|epargner|mettre de cote|mettre (?:de l )?argent de cote) /.test(
          n
        ),
      seul =
        V.length || (c && (c.ignores || []).length)
          ? false
          : !c ||
            (!c.mots.length &&
              (!c.ents.length ||
                (/ (?:argent|combien) (?:il |ca )?(?:va|vont|doit|devrait) (?:sortir|partir) /.test(n) && c.ents.length === 1)));
    const vivre = (o) =>
      Object.assign(
        avec(c || {s0: s}, Object.assign({m: 'vivre', per: p9 ? [p9] : [], ents: [], mots: [], wd: null, sens: null}, o || {})),
        {q, s0: s, ignores: []}
      );
    if (!(c && c.prix) && !V.length && !E.some((x) => !x.salaire) && !/ (?:si|pourquoi) /.test(n)) {
      if (GAGNER.test(n))
        return vivre({per: [], gagne: / (?:gagner|gagne|toucher|touche) (?:d argent )?(?:en |de )?plus /.test(n) ? 2 : 1});
      if (SUFFIT.test(n)) return vivre({per: [], suffit: 1});
      if (CALME.test(n) && / (?:combien|faut|besoin) /.test(n)) return vivre({per: [], calme: 1});
      if (GARDER.test(n) && / combien /.test(n) && !Z.P.length)
        return vivre({per: [periodes(' avant ma paye ', M, true).P[0]].filter(Boolean)});
    }
    // la veille de la paye, « d'ici la paye » n'a plus un seul jour entier devant lui : il reste aujourd'hui
    if (
      c &&
      c.per.length === 1 &&
      (c.per[0].a > c.per[0].b ||
        (!c.per[0].tout && c.per[0].b === M.today && (DEPENSERA.test(n) || (c.per[0].jour && / (?:avant|d ici) /.test(n))))) &&
      !c.prix &&
      !V.length &&
      (DEPENSERA.test(n) || VIVRE.test(n))
    )
      return Object.assign(avec(c, {m: 'reste', per: [], ents: [], mots: []}), {q, s0: s, ignores: []});
    // un but que je ne sais pas chiffrer (« combien je dois gagner pour partir ? ») : mieux vaut le demander à l'agent
    if (
      c &&
      c.m === 'recu' &&
      !c.prix &&
      / (?:dois|devrais|faut|faudrait|faudra) (?:que )?(?:je )?(?:gagner|gagne|toucher|touche) .*pour /.test(n)
    )
      return false;
    // « combien il me faut pour tout rembourser ? »
    if (VIVRE.test(n) && / (?:rembourser|rendre) /.test(n) && !(c && c.prix))
      return vivre({m: 'dettes', ents: E.filter((x) => x.t === 'march')});
    if ((seul || vit) && VIVRE.test(n) && !/ (?:si|j economise|gagner|toucher|recevoir) /.test(n))
      return p9 || !Z.P.length || (Z.P.length === 1 && Z.P[0].glisse) ? vivre() : null;
    // « combien il me faut pour manger ? » : ce que ce poste te demande chaque mois
    if (
      VIVRE.test(n) &&
      c &&
      E.length &&
      E.length === c.ents.length &&
      E.every((x) => /^(?:cat|march|grp)$/.test(x.t)) &&
      /^(?:depense|prochain|moyenne)$/.test(c.m) &&
      !V.length &&
      !c.mots.length &&
      !(c.ignores || []).length &&
      !c.prix &&
      (p9 || !Z.P.length)
    ) {
      // une somme notée une seule fois (un rendez-vous, un solde à payer) répond mieux qu'un rythme
      const f =
        !p9 &&
        c.ents.length === 1 &&
        c.ents[0].v.length === 1 &&
        dus(c, T.auj + 1, T.auj + 90).some((x) => /^(?:echeance|dette)$/.test(x.o.type));
      return f ? vivre({m: 'prochain', ents: c.ents, per: [], rdv: 1}) : vivre({ents: c.ents});
    }
    if (seul && p9 && (DEPENSERA.test(n) || (c && c.m === 'prochain' && / (?:mes|les) depenses /.test(n))))
      return Object.assign(avec(c || {s0: s}, {m: 'vivre', per: [p9], ents: [], mots: []}), {q, s0: s, ignores: []});
    if (p9 && rend && !V.length)
      return Object.assign(
        avec(c || {s0: s, ents: []}, {m: 'dettes', per: [p9], ents: ((c && c.ents) || []).filter((x) => x.t === 'march'), mots: []}),
        {q, s0: s, ignores: []}
      );
    // le dernier jour de la période : il ne reste qu'aujourd'hui
    if (!p9 && rend && !V.length && Z.P.length === 1 && Z.P[0].a <= M.today && B().diffDays(M.today, Z.P[0].b) >= -1)
      return Object.assign(
        avec(c || {s0: s, ents: []}, {
          m: 'dettes',
          per: [Object.assign({}, Z.P[0], {a: M.today, b: M.today, jour: true, mois: false, un: false})],
          ents: ((c && c.ents) || []).filter((x) => x.t === 'march'),
          mots: []
        }),
        {q, s0: s, ignores: []}
      );
    if (p9 && cote && !(c && c.prix))
      return Object.assign(avec(c || {s0: s}, {m: 'vivre', cote: 1, per: [p9], ents: [], mots: []}), {q, s0: s, ignores: []});
    // « combien va me coûter ce contrat en 2027 ? », l'année entamée : ce qui est passé et ce qui vient
    if (
      p9 &&
      V.length &&
      V.every((x) => x.id.startsWith('f:')) &&
      p9.a <= M.today &&
      !p9.jour &&
      (DEPENSERA.test(n) || / (?:vais|va|faudra) (?:me |encore )*(?:payer|couter) /.test(n))
    )
      return Object.assign(
        avec(c || {s0: s}, {
          m: 'vivre',
          per: [p9],
          ents: Array.from(new Set(V.map((x) => x.cat))).map((k) => ({t: 'cat', v: [k]})),
          mots: []
        }),
        {q, s0: s, ignores: []}
      );
    // « combien va me coûter la voiture en 2027 ? » : ses prélèvements et ses achats
    if (
      p9 &&
      !p9.jour &&
      !V.length &&
      c &&
      c.ents.length &&
      !c.mots.length &&
      !(c.ignores || []).length &&
      !c.prix &&
      DEPENSERA.test(n) &&
      /^(?:depense|prochain)$/.test(c.m)
    )
      return Object.assign(avec(c, {m: 'vivre', per: [p9]}), {q, s0: s, ignores: []});
    if (
      c &&
      !/^(?:depense|recu|bilan|nombre|gros|prochain|paye)$/.test(c.m) &&
      !(attend && c.m === 'demarches') &&
      !(rdv && c.m === 'dernier')
    )
      return null;
    // « ma paye en mars », « combien je vais gagner en 2027 ? » : ce qui doit arriver, pas « rien reçu »
    if (PAYE_MOI.test(n) && c && c.m === 'depense' && p0 && p0.b < M.today && / 20\d\d /.test(n))
      return Object.assign(
        avec(c, {m: 'recu', sens: 'recu', ents: [{t: 'cat', v: ['Revenus', 'Salaire'], nom: 'de salaire', salaire: true}], mots: []}),
        {q, s0: s, ignores: []}
      );
    // « combien je suis payé en moyenne ? » : la moyenne de tes payes, pas la prochaine
    if (c && c.m === 'paye' && !c.per.length && !Z.P.length && / (?:moyenne|moyen) /.test(n)) {
      const y = comprendre0('mon salaire moyen', null, {});
      if (y && y.m === 'moyenne') return Object.assign(y, {q, s0: s});
    }
    // « ma paye en janvier », et aucune n'y est attendue : quand elle vient, pas « rien reçu » l'an d'avant
    if (
      p1 &&
      (p1.a > M.today || dejaServi(p1)) &&
      !(c && c.arrivee) &&
      !DEJA_RENTRE.test(n) &&
      !M.aveugle &&
      !M.payAttendue &&
      !M.payPerdue &&
      !payesDans(p1).length &&
      !/paye/.test(p1.nom) &&
      (PAYE_MOI.test(n) ||
        (c && (c.m === 'paye' || (c.ents.length && c.ents.every((x) => x.salaire) && /^(?:recu|prochain|depense)$/.test(c.m)))))
    )
      return Object.assign(
        avec(c || {s0: s}, {
          m: 'paye',
          pile: {a: p1.a, b: p1.b, nom: p1.nom, aucune: 1},
          per: [],
          ents: [],
          mots: [],
          sens: null,
          qui: null,
          arrivee: false,
          type: null,
          wd: null
        }),
        {q, s0: s, ignores: []}
      );
    if (
      c &&
      c.m === 'paye' &&
      !c.arrivee &&
      p0 &&
      p0.a <= M.today &&
      !p0.tout &&
      !payesDans(p0).length &&
      !(p1 && p1.a > M.today && payesDans(p1).length)
    )
      return Object.assign(
        avec(c, {m: 'recu', sens: 'recu', ents: [{t: 'cat', v: ['Revenus', 'Salaire'], nom: 'de salaire', salaire: true}], mots: []}),
        {q, s0: s, ignores: []}
      );
    if (
      p1 &&
      p1.b >= M.today &&
      !(c && c.arrivee) &&
      !(DEJA_RENTRE.test(n) && c && c.m === 'recu') &&
      (PAYE_MOI.test(n) || (c && (c.m === 'paye' || c.ents.some((x) => x.salaire) || (c.m === 'recu' && vide(c)))))
    ) {
      const V = payesDans(p1),
        futur = / (?:vais|va|vont|serai|sera|seront|aurai|gagnerai|toucherai|recevrai|prochaine?|quand|20\d\d) /.test(n),
        // la même question tournée vers le passé (ou vers ce qui est déjà passé de la période) trouve-t-elle une paye ?
        vu = p0
          ? NEO.base(M).L.some((x) => x.k === 'revenu' && (x.cat === 'Revenus' || x.cat === 'Salaire') && x.date >= p0.a && x.date <= p0.b)
          : false;
      if (
        V.length &&
        (p1.a > M.today
          ? futur || !vu || / (?:gagne|touche|recois) /.test(n)
          : (!vu && !M.aveugle) || (futur && !/ 20\d\d /.test(n.replace(/ (?:vais|va|vont) .*/, ''))))
      )
        return Object.assign(avec(c || {s0: s}, {m: 'paye', per: [p1], ents: [], mots: [], sens: null}), {
          q,
          s0: s,
          ignores: [],
          hier: vu && !futur ? c : null
        });
    }
    // « qu'est-ce qui m'attend en mars ? », « mes prélèvements en février » : tout ce qui doit partir
    if (
      p1 &&
      p1.a > M.today &&
      !V.length &&
      (attend || (c && c.m === 'bilan' && / (?:prelevements?|charges|factures|echeances|paiements) /.test(s)))
    )
      return Object.assign(avec(c || {s0: s}, {m: 'prochain', per: [p1], ents: [], mots: []}), {q, s0: s, ignores: []});
    if (c && c.m === 'bilan' && p1 && / (?:abonnements?|abos?) /.test(s))
      return Object.assign(avec(c, {m: 'abos', per: [], ents: [], mots: []}), {q, s0: s, ignores: []});
    if (rdv && (!c || !c.per.length || p1) && (!c || c.ents.every((x) => x.v.includes('Santé'))) && (!c || !c.mots.length))
      return Object.assign(
        avec(c || {s0: s}, {m: 'prochain', per: p1 && p1.a > M.today ? [p1] : [], ents: [{t: 'cat', v: ['Santé']}], mots: [], rdv: 1}),
        {q, s0: s, ignores: []}
      );
    if (
      c &&
      (c.min != null || c.max != null || c.prix != null || c.wd || c.par || c.enLigne || (c.m === 'bilan' && !(c.ignores || []).length))
    )
      return null;
    const // un contrat a son poste ; une somme prévue une seule fois garde le nom que tu lui donnes
      postes =
        V.length && V.every((x) => x.id.startsWith('f:'))
          ? Array.from(new Set(V.map((x) => x.cat))).map((k) => ({t: 'cat', v: [k]}))
          : null;
    // il n'a pas encore commencé : « en janvier », c'est celui qui vient
    if (c && c.m === 'prochain' && c.per[0] && c.per[0].b < M.today && p1 && p1.a > M.today && !/ (?:20\d\d|derniere?|passee?) /.test(n))
      return Object.assign(
        avec(c, {per: [p1], ents: postes || c.ents, mots: postes ? [] : c.mots, cont: postes ? V.map((x) => x.id) : c.cont}),
        {q, s0: s, ignores: []}
      );
    if (c && c.m === 'prochain')
      return postes && c.ents.length + c.mots.length + (c.ignores || []).length
        ? Object.assign(avec(c, {ents: postes, mots: [], cont: V.map((x) => x.id)}), {q, s0: s, ignores: []})
        : null;
    // « mon loyer en janvier 2026 » : il n'existait pas encore, et on le dit
    if (!c && postes && p1 && p1.b < M.today && !V.some((x) => x.ops.length))
      return Object.assign(avec({s0: s}, {m: 'prochain', per: [p1], ents: postes, mots: [], cont: V.map((x) => x.id)}), {
        q,
        s0: s,
        ignores: []
      });
    const f = p1 && p1.mois && p1.a > M.today ? p1 : null;
    // « mon assurance en janvier », dit le 4 : rien n'est encore passé, mais je sais quand ça tombe
    const court = p1 && p1.mois && p1.a <= M.today && p1.b > M.today ? p1 : null;
    if (court && (!c || /^(?:depense|recu)$/.test(c.m))) {
      const prel = / (?:prelevements?|charges|factures|echeances) /.test(s), // « mes prélèvements en janvier » : tous
        // « mes prélèvements en 2026 », dit fin décembre : l'année est derrière toi, c'est elle que tu demandes
        faite = p1.an && B().diffDays(M.today, p1.b) < 183,
        X =
          postes ||
          (c && !c.mots.length && !(c.ignores || []).length
            ? c.ents.length
              ? c.ents
              : PAIE.test(n) || (prel && !faite)
                ? []
                : null
            : null);
      // la banque se tait : est-ce passé ? Je ne sais pas ; la réponse le dit, avec ce qui était prévu
      if (X && M.aveugle)
        return postes
          ? Object.assign(avec(c || {q, s0: s, per: [], mots: []}, {m: 'depense', per: [court], ents: X, mots: [], sens: null}), {
              q,
              s0: s,
              ignores: []
            })
          : null;
      if (X) {
        const x = Object.assign(avec(c || {q, s0: s}, {m: 'prochain', per: [court], ents: X, mots: [], sens: null, type: null}), {
          q,
          s0: s,
          ignores: [],
          cont: V.map((y) => y.id)
        });
        // « en pharmacie ce mois-ci ? » : ta prochaine consultation n'est pas la pharmacie
        const vus = postes ? x : avec(x, {ents: precis({m: 'depense', ents: X, mots: [], sauf: null, sens: null}, q, true).ents});
        if (
          !(X.length && filtrer(avec(x, {m: 'depense', cont: null}), court).length) &&
          (dus(vus, T.auj + 1, T.idx(court.b)).length || (postes && !V.some((y) => y.ops.length)))
        )
          return x;
      }
    }
    // un mot du contrat cherché au hasard dans les libellés : son poste en sait plus
    const mieux = () => {
      const march = c && !c.mots.length && c.ents.some((x) => x.t === 'march'), // « mon assurance » : une enseigne de ce nom, ou tes deux contrats ?
        y = postes && c && c.m === 'depense' && (c.mots.length || march) ? avec(c, {ents: postes, mots: []}) : null,
        n1 = y ? filtrer(y, p0).length : 0,
        n0 = y ? filtrer(c, p0).length : 0;
      return n1 && (march ? n1 > n0 : n1 >= n0) ? Object.assign(y, {q, s0: s, ignores: []}) : null;
    };
    if (!f) return mieux();
    // ce mois-ci d'il y a un an est-il plus près ?
    const b = B(),
      dit = (!!p0 && p0.a > M.today) || / 20\d\d /.test(n), // « le mois prochain », « juin 2027 » ne laissent pas le choix
      hier = b.addDays((+f.a.slice(0, 4) - 1 + f.a.slice(4, 8) + '01').slice(0, 10), 30),
      pres = dit || b.diffDays(M.today, f.a) < b.diffDays(hier, M.today);
    const cad = (E) => {
      const x = avec(c || {q, s0: s, per: [], ents: [], mots: []}, {m: 'prochain', per: [f], ents: E, mots: []});
      return Object.assign(x, {q, s0: s, ignores: [], hier: p0 && !dit ? c : null, cont: V.map((y) => y.id)});
    };
    if (postes && (pres || !V.some((x) => x.ops.length))) return cad(postes);
    if (!c || !pres) return mieux();
    if (c.ents.length && !c.mots.length) {
      const x = cad(c.ents);
      return dus(x, T.idx(f.a), T.idx(f.b)).length || (!filtrer(c, p0).length && dus(x, T.auj + 1, T.auj + 430).length) ? x : null;
    }
    return vide(c) && !(c.ignores || []).length && PAIE.test(n) ? cad([]) : mieux();
  }
  const QUAND_X =
      / (?:(?:c est|ce sera|ca sera|ca tombe|ca commence) (?:quand|quel jour)|(?:quand|quel jour) (?:est ce que )?(?:c est|est|sont|ce sera|tombent?|commencent?|debutent?)) (?:que )?(?:c est )?(?:(?:le|la|les|l|mon|ma|mes|ton|notre|nos) )?(\S.*?) $/,
    DE_COMPTE =
      / (?:pay\w*|paie|salaire|prelev\w*|achats?|achet\w*|depens\w*|operations?|mouvements?|virements?|fois|decouvert|retraits?|factures?|echeances?|dettes?|fin|compte|argent|sous|derni\w*|prochain\w*|solde|rembours\w*|rend\w*|contrat|abonnements?|budget|enveloppes?|riche|jours?|mois|semaines?|annees?|plus|moins|zero|rouge|negatif|je|j|on|tu|que) /;
  // « c'est quand la rentrée ? », « c'est quand les soldes ? » : une date que tes comptes ne disent pas. Je ne réponds pas autre chose
  const SANS_DATE =
    / (?:avant|apres|d ici(?: a)?|jusqu (?:a|au|aux)|pendant|depuis|durant) (?:la |le |les |l |mon |ma |mes |nos |notre |son |sa )?(?:fin (?:de |du |des |d )(?:la |le |les |l |mon |ma |mes |nos )?)?(?:vacances|rentree|examens?|exams?|partiels?|bac|mariage|naissance|stage|permis|soldes|ramadan|concours) /;
  const A_DATER = / (?:controle technique|contre visite|vidange|revision|visite medicale|carte grise|vaccins?) /;
  const dateAbsente = (c, q) => {
    if (c && !c.per.length && SANS_DATE.test(norm(q))) return true;
    if (!c || !/^(?:dernier|prochain|solde)$/.test(c.m) || c.per.length || c.rdv || (c.cont && c.cont.length)) return false;
    const n = norm(q).replace(/ (?:ferie|jour ferie) $/, ' ferie '),
      x = n.match(QUAND_X);
    // « c'est quand le contrôle technique ? » : une date à venir, pas ton dernier achat pour la voiture
    if (
      x &&
      A_DATER.test(' ' + x[1] + ' ') &&
      !(NEO.M.D.echeances || []).some(
        (y) => y.statut !== 'annulé' && String(y.date).slice(0, 10) >= NEO.M.today && A_DATER.test(' ' + NEO.plat(y.objet) + ' ')
      )
    )
      return true;
    if (!x || (DE_COMPTE.test(' ' + x[1] + ' ') && !/ (?:ferie|soldes) /.test(' ' + x[1] + ' '))) return false;
    return !c.ents.length || c.mots.length > 0 || / (?:fetes?|scolaires?) /.test(n);
  };
  // « en janvier et le mois d'avant », « la semaine du 21 et la semaine d'avant » : la période qui précède celle que tu viens de nommer
  const AVANT_CA =
    /(\s(?:et|puis|contre|avec|ou|que|par\s+rapport\s+(?:à|a|au))\s+)(?:(?:à|a|en|pour)\s+)?(?:celle\s+|celui\s+)?(?:la\s+|le\s+|l['’]\s*)?(semaine|mois|jour|ann[ée]e)\s+(?:d['’]?\s*avant|pr[ée]c[ée]dente?)(?=\W|$)/i;
  // « combien il me restera après avoir payé 50 € ? » : un achat à venir, pas un souvenir
  const APRES_PRIX =
    /\s(?:apr[èe]s\s+(?:avoir|que\s+j['’]\s*(?:ai|aurai))|une\s+fois\s+que\s+j['’]\s*(?:ai|aurai)|quand\s+j['’]\s*aurai)\s+(?:pay|d[ée]pens|achet|sorti|claqu|mis|pris)(?:[ée]e?s?|s)?\s+(?:un\s+(?:truc|achat)\s+(?:[àa]|de)\s+|pour\s+)?(?=\d)/i;
  // « pour Noël, en novembre » : les cadeaux de ce mois-là, pas une comparaison entre deux périodes
  const POUR_NOEL = /(\s)(?:pour|en)\s+(?:la\s+)?no[eë]l(?=\s|[?!.,]|$)/i,
    MOIS_DIT =
      /(?:^|[\s'’])(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|ce mois|mois dernier|cette ann[ée]e|cette semaine|semaine derni[èe]re)(?=\s|[?!.,-]|$)/i;
  const nommerAvant = (q000) => {
    const q00 =
      POUR_NOEL.test(String(q000 || '')) && MOIS_DIT.test(String(q000)) && /d[ée]pens|mis|pay[ée]|co[uû]t/i.test(q000)
        ? String(q000).replace(POUR_NOEL, '$1en cadeaux')
        : q000;
    const q = /(?:rest|aurai)/i.test(String(q00 || '')) ? String(q00).normalize('NFC').replace(APRES_PRIX, " si j'achète un truc à ") : q00,
      b = B(),
      m = String(q || '')
        .normalize('NFC')
        .match(AVANT_CA);
    if (!m) return q;
    const P = periodes(lue(q.normalize('NFC').slice(0, m.index)), NEO.M, false).P,
      p = P.length === 1 ? P[0] : null,
      k = m[2].toLowerCase(),
      jm = (d) => +d.slice(8) + ' ' + b.MOISL[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4),
      dit = !p
        ? ''
        : k === 'mois' && p.mois
          ? 'en ' + b.fml(b.prevM(p.a.slice(0, 7)))
          : k === 'semaine' && / semaine /.test(' ' + p.nom + ' ') && !p.glisse
            ? 'la semaine du ' + jm(b.addDays(p.a, -7))
            : k === 'jour' && p.jour
              ? 'le ' + jm(b.addDays(p.a, -1))
              : /^ann/.test(k) && p.an
                ? 'en ' + (+p.a.slice(0, 4) - 1)
                : '';
    return dit ? q.normalize('NFC').replace(m[0], (/rapport/i.test(m[1]) ? ' par rapport à ' : m[1]) + dit) : q;
  };
  // « 2 places à 20 € » : 20 € la place, donc 40 € ; « 2 places pour 20 € » : 20 € en tout. La dictée compte pareil
  const NOMBRES = {
      deux: 2,
      trois: 3,
      quatre: 4,
      cinq: 5,
      six: 6,
      sept: 7,
      huit: 8,
      neuf: 9,
      dix: 10,
      onze: 11,
      douze: 12,
      quinze: 15,
      vingt: 20
    },
    NB_LOT = '(\\d{1,2}|' + Object.keys(NOMBRES).join('|') + ')',
    // ce qui se compte sans s'acheter à la pièce : un poids, une taille, une durée, des gens
    PAS_PIECE =
      '(?!(?:fois|jours?|nuits? de|mois|ans?|ann[ée]es?|semaines?|heures?|min|minutes?|euros?|balles?|centimes?|personnes?|gens|g|gr|grammes?|kg|kilos?|l|cl|ml|litres?|cm|mm|m|m2|m[èe]tres?|pouces?|go|gb|to|mo|watts?|ch|cv|km|places? de (?:stationnement|parking))(?=\\s))',
    PRIX_DIT = '(\\d+(?:[.,]\\d{1,2})?)\\s*(?:€|euros?|balles?|eur)(?![a-zà-ÿ])',
    PIECE =
      "(?:\\s+(?:chacune?s?|(?:la\\s+)?pi[èe]ce|l['’]\\s*unit[ée]|l['’]\\s*une?|par\\s+(?:personne|t[êe]te)|le\\s+(?:paquet|litre))(?![a-zà-ÿ]))",
    AVANT_LOT =
      '(^\\s*|(?:acheter|offrir|prendre|payer|commander|ach[èe]te|prends|paye|paie|offre|commande|veux|voudrais|envie\\s+de|pour|et|avec|plus)\\s+)',
    LOT = [
      new RegExp(AVANT_LOT + NB_LOT + '\\s+' + PAS_PIECE + "([a-zà-ÿœ][a-zà-ÿœ'’ -]{1,38}?)\\s+(?:à|a)\\s+" + PRIX_DIT + PIECE + '?', 'i'),
      new RegExp(
        AVANT_LOT + NB_LOT + '\\s+' + PAS_PIECE + "([a-zà-ÿœ][a-zà-ÿœ'’ -]{1,38}?)(?:\\s+(?:pour|de)|\\s*[,:])?\\s+" + PRIX_DIT + PIECE,
        'i'
      ),
      new RegExp(AVANT_LOT + '(?:en\\s+)?' + NB_LOT + '\\s*(?:x|×|\\*|fois)\\s*()' + PRIX_DIT + PIECE + '?', 'i')
    ],
    // « 30 litres de gazole à 1,90 € » : le prix du litre ; « 2 kilos de poulet à 8 € le kilo » aussi, quand c'est dit
    LITRES = new RegExp(
      AVANT_LOT +
        "(\\d{1,3}(?:[.,]\\d{1,2})?)\\s*(litres?|l|kilos?|kg)\\s+(?:de\\s+|d['’]\\s*)([a-zà-ÿœ][a-zà-ÿœ' ’-]{1,24}?)\\s+(?:à|a)\\s+" +
        PRIX_DIT +
        '(\\s*(?:le|du|par|\\/)\\s*(?:litre|l|kilo|kg)(?![a-zà-ÿ]))?',
      'i'
    ),
    // déjà acheté : c'est la dictée qui lit
    ACHETE =
      /(?:^|[\s'’])(?:ai|a|avons|as)\s+(?:\S+\s+)?(?:achet|pay|pris|d[ée]pens|command|claqu|mis|offert)|^\s*(?:note|ajoute|enregistre|marque|compte)[\s-]/i;
  const lotDe = (q0) => {
    const q = String(q0 || '').normalize('NFC');
    if (ACHETE.test(q)) return null;
    const g = q.match(LITRES);
    if (g && (g[6] || /^l/i.test(g[3]))) {
      const n = +g[2].replace(',', '.'),
        u = +g[5].replace(',', '.');
      // « 5 litres de lait à 6 € » : à plus de 3 € le litre sans que ce soit dit, c'est le prix de tout
      if (n > 0 && u > 0 && (g[6] || u < 3.5) && !/combien|\bf(?:ait|ont)\b|co[uû]te/i.test(q))
        return {
          n,
          u,
          par: /^l/i.test(g[3]) ? 'le litre' : 'le kilo',
          q: q.replace(g[0], g[1] + 'du ' + g[4] + ' à ' + String(B().r2(n * u)).replace('.', ',') + ' €')
        };
    }
    for (const R of LOT) {
      const m = q.match(R);
      if (!m) continue;
      const n = NOMBRES[m[2].toLowerCase()] || +m[2],
        u = +m[4].replace(',', '.'),
        t = B().r2(n * u);
      if (n < 2 || !(u > 0)) continue;
      return {n, u, q: q.replace(m[0], m[1] + (m[3] ? 'des ' + m[3] + ' à ' : '') + String(t).replace('.', ',') + ' €')};
    }
    return null;
  };
  // « 2 places de ciné à 20 € pièce, soit 40 € » : le prix compté se lit toujours en entier
  const lotDit = (c) => (c.fois && B().r2(c.fois.n * c.fois.u) === c.prix ? c.fois : null),
    quoiA = (c, nom) => {
      const l = lotDit(c),
        x = l && (l.u % 1 ? P(l.u) : B().eur0(l.u));
      return l
        ? nom
          ? nom + ' à ' + x + ' ' + (l.par || 'pièce') + ', soit '
          : B().dec(l.n) + ' × ' + x + ', soit '
        : nom
          ? nom + ' à '
          : '';
    };
  /* « pourquoi ? », « combien de fois ? », « c'est normal ? » tout court : on parle encore de la réponse d'avant.
     Seules, ces questions ne nomment rien ; y répondre sur tout ton argent, ce serait répondre à côté. */
  const SUR_LE_PASSE =
      /^(?:depense|recu|nombre|moyenne|gros|dernier|premier|top|record|evolution|part|comparer|normal|pourquoi|rare|sans|jour|moins)$/,
    COURTES = [
      [
        'pourquoi',
        /^ (?:pourquoi|comment ca se fait|a cause de quoi|c est du a quoi|ca vient de quoi)(?: (?:ca|cela|pas|autant|tant|si peu|aussi peu|c est autant|(?:c est )?(?:(?:si|aussi|tres) )?(?:cher|haut|bas|eleve|peu)))? $/
      ],
      [
        'hausse',
        /^ (?:est ce que )?(?:(?:ca|cela|c est|c est en train|j en depense|j en mets) )?(?:(?:a|d|de) )?(?:augmente\w*|monte\w*|grimpe\w*|explose\w*|plus en plus|plus qu avant|en hausse)(?: (?:en ce moment|non|ou pas))? $/
      ],
      [
        'baisse',
        /^ (?:est ce que )?(?:(?:ca|cela|c est|c est en train|j en depense|j en mets) )?(?:(?:a|d|de) )?(?:baisse\w*|diminue\w*|descend\w*|chute\w*|moins en moins|moins qu avant|en baisse)(?: (?:en ce moment|non|ou pas))? $/
      ],
      [
        'trop',
        /^ (?:ca )?(?:est ce que )?(?:(?:c est|c etait|est ce|ca fait|je trouve ca|tu trouves ca) )?(?:pas )?(?:(?:un peu|vraiment|tres|si|quand meme) )?(?:trop|trop cher|cher|beaucoup|enorme|eleve)(?: (?:ca|non|quand meme|pour moi|hein|ou pas|ou non))* $/
      ],
      [
        'grave',
        /^ (?:ca )?(?:est ce que )?(?:(?:c est|c etait|est ce) )?(?:pas )?(?:(?:un peu|vraiment|tres|si|quand meme) )?(?:abuse|exagere|grave|inquietant|bizarre|anormal)(?: (?:ca|non|quand meme|pour moi|hein|ou pas|ou non))* $/
      ],
      [
        'avis',
        /^ (?:ca )?(?:est ce que )?(?:c est|c etait|est ce) (?:bien|pas mal|bon|mauvais)(?: (?:ca|non|quand meme|pour moi|hein|ou pas|ou non))* $|^ (?:tu en penses quoi|t en penses quoi|qu en penses tu|ton avis) $/
      ],
      [
        'normal',
        /^ (?:ca )?(?:est ce que )?(?:(?:c est|c etait|est ce) )?(?:pas )?(?:dans la )?(?:norme|normale?s?|logique|raisonnable|correct|peu)(?: (?:ca|non|quand meme|pour moi|hein|ou pas|ou non))* $/
      ],
      [
        'nombre',
        /^ (?:(?:ca fait|c est|c etait|soit|en) )?combien de (?:fois|paiements|achats|passages|operations)(?: (?:ca|en tout|au total))* $/
      ],
      [
        'moyenne',
        /^ (?:(?:ca|cela|c est|soit) )?(?:(?:me |m )?(?:fait|revient a|coute|donne) )?(?:combien )?(?:(?:en moyenne )?(?:par|chaque|tous les|toutes les) (?:mois|semaines?|jours?|ans?|annees?)(?: en moyenne)?|en moyenne|la moyenne)(?: (?:combien|ca fait combien|ca donne quoi|c est combien))? $/
      ],
      ['evolution', /^ (?:mois (?:par|apres) mois|l evolution|evolution|au fil des mois|dans le temps) $/],
      [
        'gros',
        /^ (?:(?:c est|c etait) quoi |quel(?:le)? (?:est|etait) )?(?:le|la|les|mon|ma|mes) plus (?:gros\w*|cher\w*|grande?s?|elevee?s?)(?: (?:achats?|paiements?|depenses?|operations?|fois|note|addition|ticket))? $/
      ],
      [
        'derniere',
        /^ (?:c etait |c est )?(?:quand |a quand remonte |ca remonte a quand )?(?:la|ma|le|mon) derni(?:ere|er)(?: (?:fois|achat|paiement))?(?: c etait quand)? $/
      ],
      [
        'premiere',
        /^ (?:c etait |c est )?(?:quand )?(?:la|ma|le|mon) premi(?:ere|er)(?: (?:fois|achat|paiement))?(?: c etait quand)? $|^ depuis quand(?: ca)? $/
      ],
      [
        'quand',
        /^ (?:(?:c etait|c est|ca remonte a|a partir de|pour|c est pour) )?quand(?: ca)? $|^ (?:c etait |c est )?(?:a )?(?:quel jour|quelle date|quelles dates|quels jours|quel mois) $|^ dans combien de temps $/
      ],
      [
        'ou',
        /^ (?:(?:c est|c etait) )?(?:ouu|ouu ca|chez qui|(?:dans |chez )?quel(?:le)?s? (?:magasins?|endroits?|boutiques?|enseignes?|restos?|commerces?))(?: (?:ca|c etait|surtout))? $/
      ],
      ['qui', /^ (?:(?:c est|c etait|ca vient) )?(?:qui|qui ca|de qui|par qui|a qui)(?: ca)? $/],
      [
        'hors',
        /^ (?:sans|hors|sauf|a part|en dehors de|excepte|et sans) (?:ca|cela|lui|eux|elle)(?: (?:ca fait combien|combien|c est combien))? $|^ (?:tout )?le reste $/
      ],
      [
        'arret',
        /^ si (?:j |je n |je )(?:arret\w*|stopp\w*|en (?:prends|achete|mets) plus|y vais plus|en fais plus)(?: (?:ca|tout|completement|d un coup))* $/
      ],
      [
        'moins',
        /^ (?:(?:comment|je fais comment pour|on fait comment pour|que faire pour|quoi faire pour)(?: (?:faire(?: pour)?|je (?:peux|fais(?: pour)?)|on (?:peut|fait(?: pour)?)))?|je peux|on peut) (?:faire moins|reduire|baisser|diminuer|limiter|(?:en )?(?:depenser|payer|mettre|acheter|consommer) moins|economiser)(?: (?:ca|la dessus|la dedans|cela))? $/
      ],
      [
        'combien',
        /^ (?:(?:ca|cela|c est|c etait|j en ai eu pour|pour) )?(?:(?:m a |m avait |me |a )?(?:fait|coutait|coute|donne|represente) )?combien(?: (?:ca |cela )?(?:m a |me |a )?(?:fait|coute|donne))?(?: (?:en tout|au total|ca))? $|^ (?:en tout|au total|total)(?: (?:ca fait combien|combien|c est combien))? $/
      ],
      [
        'part',
        /^ (?:(?:ca fait|c est|soit) )?(?:quelle part|quel pourcentage|combien (?:en )?pour ?cents?)(?: (?:de mon budget|du total|du mois))? $/
      ],
      [
        'liste',
        /^ (?:montre|montre moi|fais voir|voir|affiche|affiche moi|liste|liste moi|la liste|donne (?:moi )?la liste|detaille|detaille moi|le detail|les details|details?|en detail|c est lesquel\w*|c etait lesquel\w*|lesquel\w*|quoi|quoi par exemple|comme quoi|c est quoi|c etait quoi|par exemple|dis m en plus|plus de details?)(?: (?:ca|les|tout|exactement))* $/
      ],
      ['avant', /^ (?:juste )?(?:avant|avant ca|auparavant|la periode d avant|celui d avant|celle d avant) $/],
      [
        'la',
        /^ (?:maintenant|en ce moment|actuellement|ces temps ci|ce mois ci|ce mois|la maintenant)(?: ca donne quoi| c est combien)? $/
      ],
      ['depuis', /^ (?:depuis|depuis ca|depuis ce temps|ensuite) $/]
    ];
  // la période juste avant celle-là, aussi longue
  const unCranAvant = (p) => {
    const b = B(),
      m0 = NEO.M.months[0],
      num = window.TEMPS.num;
    if (!p || p.tout || p.seg) return null;
    if (p.an) return +p.a.slice(0, 4) > +m0.slice(0, 4) ? aPer(+p.a.slice(0, 4) - 1) : null;
    if (p.mois) {
      const k = lesMois(p.a.slice(0, 7), p.b.slice(0, 7)).length,
        z = b.prevM(p.a.slice(0, 7)),
        a = reculM(z, k - 1);
      return a < m0
        ? null
        : k === 1
          ? mPer(z)
          : {a: a + '-01', b: z + '-' + p2(b.dim(z)), mois: true, nom: 'sur les ' + k + " mois d'avant"};
    }
    const sem = /semaine/.test(p.nom || ''),
      n = sem ? 7 : num(p.b) - num(p.a) + 1,
      a = b.addDays(p.a, -n),
      z = b.addDays(p.a, -1),
      an = z.slice(0, 4) === NEO.M.today.slice(0, 4) ? '' : ' ' + z.slice(0, 4);
    return a < m0 + '-01'
      ? null
      : n === 1
        ? {a, b: a, jour: true, nom: jourAn(a)}
        : {a, b: z, nom: (sem ? 'la semaine du ' + b.fj(a) : 'du ' + b.fj(a) + ' au ' + b.fj(z)) + an};
  };
  let repAvant = null; // la réponse d'avant, relue une fois : ses boutons et ce qu'elle montre
  // ce qui parle de ton argent d'aujourd'hui : « pourquoi ? » y demande d'où vient le chiffre
  const DU_JOUR = /^(?:acheter|reste|tenir|envie|repete|limite|manque|solde|etat|prouver)$/,
    SANS_SUJET = /^(?:salut|merci|aide|ouvrir|qui|nul)$/, // rien n'a été demandé avant : la petite question se lit seule
    PEU = 'pourquoi il me reste si peu ?',
    ARRETER = 'quels abonnements je peux arrêter ?',
    PAR_MOIS_DU = 'combien je rembourse par mois ?',
    ROUGE = {
      pourquoi: 'pourquoi je suis souvent à découvert ?',
      derniere: "c'est quand la dernière fois que j'étais à découvert ?",
      nombre: "combien de fois j'ai été à découvert ?"
    },
    /* après tes abonnements, tes dettes ou ta paye, la même petite question en appelle une autre, entière : elle est posée telle quelle.
       1 : la réponse d'avant le dit déjà. Ce qui n'est pas là ne s'invente pas : la question part chez ton agent. */
    APRES = {
      abos: {
        hausse: 'mes abonnements ont augmenté ?',
        baisse: 'mes abonnements ont augmenté ?',
        normal: 'mes abonnements ont augmenté ?',
        trop: ARRETER,
        avis: ARRETER,
        moins: ARRETER,
        gros: 'quel est mon abonnement le plus cher ?',
        arret: "et si j'arrête tous mes abonnements ?",
        part: 'quelle part de ma paye part en abonnements ?',
        evolution: 'mes abonnements sur les 12 derniers mois',
        avant: 'mes abonnements le mois dernier',
        moyenne: 1,
        nombre: 1
      },
      dettes: {
        moyenne: PAR_MOIS_DU,
        evolution: PAR_MOIS_DU,
        nombre: PAR_MOIS_DU,
        gros: 'quelle est ma plus grosse dette ?',
        avant: "combien j'ai déjà remboursé ?",
        derniere: "combien j'ai déjà remboursé ?",
        ou: 1,
        qui: 1
      },
      gagne: {
        pourquoi: 'pourquoi je suis si peu payé ?',
        normal: 'je suis bien payé ?',
        trop: 'je suis bien payé ?',
        grave: 'je suis bien payé ?',
        avis: 'je suis bien payé ?',
        hausse: 'ma paye a augmenté ?',
        baisse: 'ma paye a augmenté ?',
        evolution: 'mes payes mois par mois',
        derniere: 'ma dernière paye',
        avant: 'ma dernière paye',
        quand: "c'est quand ma prochaine paye ?",
        moyenne: 1
      },
      paye: {evolution: 'mes payes mois par mois', derniere: 'ma dernière paye', avant: 'ma dernière paye', moyenne: 'mon salaire moyen'},
      bienpaye: {pourquoi: 'pourquoi je suis si peu payé ?', evolution: 'mes payes mois par mois'},
      vivre: {normal: 'mon salaire suffit ?', trop: 'mon salaire suffit ?', avis: 'mon salaire suffit ?', pourquoi: 1},
      decouvert: ROUGE,
      souszero: ROUGE,
      extreme: {pourquoi: ROUGE.pourquoi},
      progres: {pourquoi: 'où passe mon argent ?'},
      riche: {pourquoi: 'où passe mon argent ?'},
      mieux: {
        pourquoi: 'pourquoi je suis souvent à sec ?',
        moins: ARRETER,
        normal: 1,
        grave: 1,
        avis: 1,
        trop: 1,
        evolution: 1,
        derniere: 1
      },
      viser: {pourquoi: 1, normal: 1, trop: 1, avis: 1, moins: ARRETER, evolution: 1},
      mesure: {hausse: 1, baisse: 1, evolution: 1},
      prochain: {gros: 1, nombre: 1, ou: 1, qui: 1},
      contrats: {nombre: 1, ou: 1, qui: 1},
      contrat: {nombre: 1, ou: 1, qui: 1}
    };
  function courte(q, prec) {
    const t = norm(q)
      .replace(/^ (?:(?:et|mais|alors|ok|oui|non|ah|bon|donc|du coup|d accord) )+/, ' ')
      .replace(/ (?:(?:stp|svp|exactement|en fait|au juste|alors|du coup|s il te plait) )+$/, ' ');
    if (t.length < 4 || t.trim().split(' ').length > 9) return undefined;
    // « et par semaine ? », « et pour 1000 € ? » après une épargne à faire : le même compte, un détail changé
    const vs = prec.m === 'viser' && NEO.viser && NEO.viser.lire(norm(q), q, prec);
    if (vs) return Object.assign(vs, {suite: true, suivi: 1});
    if (!repAvant || repAvant.c !== prec || repAvant.M !== NEO.M)
      repAvant = {c: prec, M: NEO.M, R: prec.m === 'ouvrir' ? null : repondre(Object.assign({}, prec))};
    const R0 = repAvant.R,
      bt = ((R0 && R0.suites) || []).find((x) => norm(x[0]) === t);
    if (bt) return Object.assign({}, bt[1], {q, suite: true}); // le bouton qui dit la même chose
    const x = COURTES.find((y) => y[1].test(t));
    if (!x) return undefined;
    const k = x[0],
      m = prec.m || 'depense',
      dit = (prec.per || []).slice(0, 1),
      devant = !!prec.venir || !!prec.avenir || !!(dit[0] && dit[0].futur),
      nomme = !!(prec.ents || []).length,
      passe = !devant && (SUR_LE_PASSE.test(m) || m === 'bilan' || (/^(?:enveloppe|tarif|objet)$/.test(m) && nomme)),
      recu = prec.sens === 'recu' || m === 'recu',
      dq = m === 'acheter' ? prec.q || q : q, // le nom de l'achat se lit dans la question d'avant
      encore = Object.assign({}, prec, {q: dq, suivi: 1}),
      unite = (t.match(/ (?:par|chaque|tous les|toutes les) (mois|semaine|jour|an)/) || [])[1] || 'mois',
      // une question entière, à la place des deux mots tapés
      relire = (z) => {
        const c = precis(comprendre1(z, null, {}), z);
        return c ? Object.assign(c, {q, suite: true, suivi: 1}) : null;
      };
    if (!passe) {
      if (SANS_SUJET.test(m)) return undefined;
      // « mon plus gros achat ? », « ce mois-ci ? » : entières, elles se lisent seules
      if (
        (/^(?:gros|derniere|premiere)$/.test(k) && / (?:achats?|paiements?|depenses?|operations?|tickets?|additions?|notes?) /.test(t)) ||
        (k === 'la' && / ce mois/.test(t))
      )
        return undefined;
      if (k === 'la') return Object.assign({}, encore, {per: [], le: null, quand: 0, pile: null});
      if (m === 'vivre' && k === 'moyenne') return relire('combien il me faut pour vivre par ' + unite + ' ?');
      const y = (APRES[m === 'contrats' && prec.tous ? 'abos' : m] || {})[k];
      if (y) return y === 1 ? encore : relire(y);
      // un seul contrat : « et si je l'arrête ? », « ça a augmenté ? »
      const un =
        /^contrats?$/.test(m) && (prec.ids || []).length === 1 && NEO.contrats
          ? NEO.contrats.liste().find((z) => z.id === prec.ids[0])
          : null;
      if (un && /^(?:arret|hausse|baisse|normal|trop)$/.test(k)) {
        const c = relire(k === 'arret' ? "et si j'arrête " + un.nom + ' ?' : un.nom + ' a augmenté ?');
        return c && (k === 'arret' ? c.m === 'si' : /^contrats?$/.test(c.m)) ? c : null;
      }
      if (DU_JOUR.test(m)) {
        const achat = m === 'acheter' && prec.prix != null,
          loin = !!prec.le || !!prec.quand || !!prec.pd || dit.length > 0; // une date ou une durée demandée : le chiffre du jour n'explique rien
        if (k === 'pourquoi' || (k === 'liste' && !achat)) return loin ? encore : relire(PEU);
        if (/^(?:normal|trop|grave|avis)$/.test(k))
          return loin || /^(?:acheter|envie|repete|tenir)$/.test(m) ? encore : relire("je vais tenir jusqu'à ma paye ?");
        if (k === 'quand')
          return achat
            ? avec(prec, {q: dq, s0: t, suite: true, suivi: 1, quand: 1, restant: 0, per: [], le: null})
            : m === 'envie'
              ? null
              : encore;
        if (k === 'combien') return achat && !loin ? avec(prec, {q: dq, s0: t, suite: true, suivi: 1, restant: 1}) : encore;
        if (k === 'moyenne')
          return m === 'repete'
            ? encore
            : /^(?:acheter|envie|prouver)$/.test(m)
              ? null
              : relire('combien je peux dépenser par ' + unite + ' ?');
        if (k === 'evolution') return m === 'solde' ? relire('mon solde mois par mois') : null;
        if (k === 'hors') return /^(?:acheter|envie|repete)$/.test(m) ? relire('combien il me reste ?') : null;
        if (k === 'avant') return achat && loin ? avec(prec, {q: dq, suite: true, suivi: 1, per: [], le: null, quand: 0}) : null;
        if (k === 'moins')
          return NEO.etat
            ? NEO.etat.outils.vers(avec(prec, {q, suite: true, ents: [], mots: [], per: [], prix: null}), 'moins', {ents: []})
            : null;
        return null;
      }
      return /^(?:combien|quand|liste)$/.test(k) ? encore : null;
    }
    const seul = /^(?:gros|dernier|premier)$/.test(m) && !(prec.n > 1) && !prec.plu, // un seul paiement : la réponse d'avant dit déjà où, quand et combien
      un1 = seul && R0 && (R0.ops || [])[0],
      // le mois ou le jour trouvé : c'est de lui qu'on parle
      trouve =
        m !== 'record' || !R0
          ? null
          : R0.jour
            ? {a: R0.jour, b: R0.jour, jour: true, nom: 'le ' + B().fj(R0.jour) + ' ' + R0.jour.slice(0, 4)}
            : ((((R0.suites || []).find((y) => y[0] === 'Pourquoi ?') || [])[1] || {}).per || [])[0] || null,
      // le premier du classement : c'est lui qui vient d'être nommé
      tete =
        m === 'top' &&
        /^(?:pourquoi|hausse|baisse|trop|grave|avis|normal|nombre|moyenne|evolution|derniere|premiere|quand|ou|hors|arret|moins|combien|part)$/.test(
          k
        ) &&
        R0 &&
        R0.graph
          ? ((R0.graph.L || [])[0] || {}).c
          : null,
      sujetTete = tete && ((tete.ents || []).length || tete.wd != null) ? tete : null,
      g1 = un1 && un1.cle && !nomme ? NEO.base(NEO.M).marchands[un1.cle] : null,
      ents = sujetTete ? tete.ents || [] : g1 && !/^(?:gros|liste)$/.test(k) ? [{t: 'march', v: [un1.cle], g: g1}] : prec.ents || [],
      Pd = dit.length ? dit : m === 'enveloppe' ? [mPer(NEO.M.cur)] : m === 'objet' ? [toutPer()] : (R0 && R0.cadre && R0.cadre.pus) || [],
      P = trouve ? [trouve] : g1 && !dit.length ? [] : Pd,
      long = dit.filter((p) => p.an || (p.mois && !p.un && !p.tout && lesMois(p.a.slice(0, 7), p.b.slice(0, 7)).length > 2)),
      argent = recu ? 'recu' : 'depense',
      p0 = P[0],
      f = (o) =>
        avec(
          prec,
          Object.assign(
            {
              q,
              s0: t,
              suite: true,
              suivi: 1,
              par: null,
              tri: null,
              moins: 0,
              ton: null,
              prix: null,
              qui: null,
              face: null,
              we: null,
              liste: 0,
              ents,
              chose: null
            },
            recu ? {sens: 'recu'} : {},
            sujetTete ? {wd: tete.wd != null ? tete.wd : prec.wd, mots: tete.mots || prec.mots || []} : {},
            m === 'gros' && prec.type === 'achat' ? {type: null} : {},
            o
          )
        );
    if (seul && /^(?:quand|ou|qui|combien|liste)$/.test(k)) return encore;
    switch (k) {
      case 'pourquoi': {
        // « mon jour le plus cher ? », « pourquoi ? » : ce que tu as payé ce jour-là
        if (trouve && trouve.jour) return f({m: argent, liste: 1, per: P});
        // « ma dernière dépense ? », « pourquoi ? » : ce qu'est ce paiement
        if (seul) {
          const c = un1 ? relire("c'est quoi " + un1.nom + ' ?') : null;
          return c && c.m === 'objet' ? c : null;
        }
        // l'argent reçu : de qui il vient
        if (recu) return ents.length ? null : f({m: 'recu', qui: 'tous', per: P});
        return f({m: 'pourquoi', per: trouve ? P : dit});
      }
      case 'normal':
      case 'trop':
      case 'grave':
      case 'avis':
      case 'hausse':
      case 'baisse':
        return f({m: 'normal', ton: k, per: trouve ? P : dit});
      case 'nombre':
        return f({m: 'nombre', per: P});
      case 'moyenne':
        return f({m: 'moyenne', par: unite, per: long});
      case 'evolution':
        return f({m: 'evolution', per: long});
      case 'gros':
        return f({m: 'gros', per: P});
      case 'derniere':
        return trouve ? null : f({m: 'dernier', per: [], depSeul: recu || ents.length || (prec.mots || []).length ? 0 : 1});
      case 'premiere':
        return trouve ? null : f({m: 'premier', per: []});
      case 'quand':
        return trouve || m === 'tarif' ? encore : f({m: 'dernier', per: dit});
      case 'ou':
      case 'qui':
        if (recu) return ents.length ? encore : f({m: 'recu', qui: 'tous', per: P});
        return estPers(Object.assign({}, prec, {ents}))
          ? encore
          : f({m: 'top', par: ents.some((y) => y.t === 'march') ? 'ville' : 'march', per: P});
      case 'hors':
        return ents.length && !trouve && !(prec.sauf || []).length
          ? f({
              m: /^(?:nombre|moyenne|gros)$/.test(m) ? m : argent,
              par: m === 'moyenne' ? prec.par : null,
              ents: [],
              mots: [],
              sauf: ents,
              per: g1 ? dit : Pd
            })
          : null;
      case 'arret': {
        const w = ents.length === 1 && !recu ? ents[0].mot || nomEnt(ents[0]) : '',
          c = w ? relire("et si j'arrête " + w) : null;
        return c && c.m === 'si' ? c : null;
      }
      case 'moins': {
        // ce que tu n'achètes plus ne se réduit pas : là, la réponse parle de tout ton budget
        const vit = (y) => {
          const z = f({m: 'depense', ents: [y], per: []});
          return valeur(z, filtrer(z, {a: B().addDays(NEO.M.connuLe, -89), b: NEO.M.connuLe})) >= 1;
        };
        return NEO.etat && !recu
          ? NEO.etat.outils.vers(f({per: []}), 'moins', {
              ents: ents
                .filter((y) => y.t === 'cat')
                .slice(0, 1)
                .filter(vit)
            })
          : null;
      }
      case 'combien':
        return trouve || /^(?:enveloppe|tarif)$/.test(m) ? encore : f({m: argent, per: P});
      case 'part':
        return trouve || recu || !(ents.length || (prec.mots || []).length) ? null : f({m: 'part', per: P});
      case 'liste':
        return f({m: argent, liste: 1, per: P});
      case 'avant': {
        const z = /^(?:tarif|objet)$/.test(m) ? null : unCranAvant(p0);
        return !z ? null : trouve || m === 'enveloppe' ? f({m: argent, per: [z]}) : avec(prec, {q, suite: true, suivi: 1, per: [z]});
      }
      case 'la': {
        if (/^(?:tarif|objet)$/.test(m)) return encore;
        // après une année, l'année en cours ; après une semaine, cette semaine : la même taille de période
        const M = NEO.M,
          w =
            / ce mois/.test(t) || !p0
              ? null
              : p0.an
                ? aPer(+M.cur.slice(0, 4))
                : p0.jour
                  ? {a: M.today, b: M.today, jour: true, nom: "aujourd'hui"}
                  : /semaine/.test(p0.nom || '')
                    ? periodes(' cette semaine ', M, false).P[0]
                    : null;
        return trouve ? f({m: argent, per: [w || mPer(VUM())]}) : avec(prec, {q, suite: true, suivi: 1, per: [w || mPer(VUM())]});
      }
      case 'depuis': {
        if (trouve || !p0 || p0.glisse || p0.tout || p0.b >= VU()) return null;
        const a = B().addDays(p0.b, 1);
        return avec(prec, {
          q,
          suite: true,
          suivi: 1,
          per: [a === NEO.M.cur + '-01' ? mPer(NEO.M.cur) : {a, b: NEO.M.today, nom: 'depuis le ' + B().fj(a)}]
        });
      }
    }
    return undefined;
  }
  function comprendre(q0, prec, o) {
    const c = comprendre2(q0, prec, o);
    // une réponse qui laisse de côté un mot important n'est pas une réponse
    return c && NEO.familier && !(o || {}).re && !(o || {}).tel && !NEO.familier.garde(c, q0, prec) ? null : c;
  }
  function comprendre2(q0, prec, o) {
    const re = (o || {}).re || 0,
      // deux réécritures au plus : au-delà, deux règles se renverraient la balle
      A = (o || {}).tel || re > 2 ? null : NEO.autrement,
      net = A && A.propre && !re ? A.propre(q0) : null;
    // « en vrai », « ou pas » : des mots qui ne demandent rien
    if (net) {
      const r = comprendre2(net, prec, Object.assign({}, o, {re: 1}));
      return r && Object.assign(r, {q: q0});
    }
    // une tournure lue de travers autrefois : la même question, dite simplement, ou la réponse qui lui manquait
    const au = A ? A.dire(q0) : null,
      ra =
        au && typeof au === 'object'
          ? A.pour(au, q0)
          : au
            ? comprendre2(au, null, {re: re + 1})
            : A && au !== false
              ? A.lire(norm(q0), q0, prec)
              : null;
    if (au === false) return null; // seul ton agent peut répondre
    if (ra) return Object.assign(ra, {q: q0, lu: 1}); // lue en entier : aucun mot n'est resté de côté
    const l = lotDe(q0),
      q = nommerAvant(l ? l.q : q0),
      k = prec && !(o || {}).neuf ? courte(q, prec) : undefined,
      c = k !== undefined ? k : precis(comprendre1(q, prec, o), q);
    if (c && l && c.prix != null) c.fois = {n: l.n, u: l.u, par: l.par || null};
    // une question sur l'avenir n'a jamais « la dernière fois » pour réponse : elle part à l'agent
    if (c && c.m === 'dernier' && DEMAIN_DIT.test(norm(q0))) return null;
    // « quand je pourrai m'acheter une télé à 400 € ? » : c'est une date qui est demandée
    if (
      c &&
      c.m === 'acheter' &&
      c.prix != null &&
      !c.per.length &&
      !c.le &&
      / (?:quand|dans combien de temps|dans combien de mois|quel mois|quelle date|quel jour|a partir de quel (?:mois|jour|moment)|il faut attendre combien|combien de temps (?:avant|pour)) /.test(
        norm(q0)
      )
    )
      c.quand = 1;
    // « combien il me restera si je paie 50 € ? » : la réponse, c'est ce qui reste
    if (
      c &&
      c.m === 'acheter' &&
      c.prix != null &&
      !c.quand &&
      / (?:combien|que|quoi) (?:\w+ ){0,4}?rest(?:e|er|era|erait|erai|ait)(?= )| rest(?:e|er|era|erait) (?:\w+ ){0,2}?combien(?= )/.test(
        norm(q0)
      )
    )
      c.restant = 1;
    return q === q0 || !c ? c : Object.assign(c, {q: q0});
  }
  // « il me donne combien ? », sans avoir nommé personne : je ne sais pas de qui tu parles
  const DE_QUI =
    / (?:il|elle|ils|elles) (?:me|m|nous) (?:a |ont )?(?:donne|verse|envoie|envoye|file|vire|passe|prete|rend|rendu|rembourse|doit|doivent|paye|paie)(?:nt|ent|s)? |(?=.* quand ) on me (?:rend|rendra|rembourse|remboursera) /;
  // « quand je pourrai aller au resto ? » demande demain, pas la dernière fois
  const POURRAI = /^ (?:et |alors |mais )?quand (?:est ce que |c est que )?(?:je|j) (?:pourrai|pourrais|vais pouvoir) /;
  const DEMAIN_DIT =
    / quand (?:est ce que |c est que |que )?(?:(?:je|j|on|il|elle|ca|ce|c) |(?:mon|ma|mes|le|la|les|l) \w+ )(?:ne |m |me |y |n )?(?:\w+(?:rai|ras|ra|rons|ront)|vais|va|vont) /;
  // « combien j'avais ? », « combien j'aurai à … ? », sans un jour que je sache lire : surtout pas ton solde d'aujourd'hui.
  // Sauf « ce soir », « une fois tout payé », ou rien du tout (« combien il me restera ? ») : là, c'est bien lui.
  const DECOR =
      / (?:sur|dans) (?:le|la|l|mon|ma|mes) (?:compte|banque|poche|appli)\w*(?: bancaire| courant)?(?= )| (?:au (?:final|total|bout)|a la (?:fin|banque)|en (?:tout|banque))(?= )/g,
    TOUT_PAYE =
      / (?:(?:une )?fois|quand j aurai|apres avoir) (?:\w+ ){0,3}?(?:payer?s?|payees?|regler?|reglees?)(?= )| apres (?:les |mes |toutes (?:les |mes ))?(?:charges|factures|prelevements|paiements)(?= )/,
    CE_SOIR = / (?:ce soir|ce midi|ce matin|cette nuit|cet aprem|cet apres midi|tout a l heure|aujourd hui|maintenant)(?= )/;
  function jourPerdu(s) {
    if (TOUT_PAYE.test(s) || CE_SOIR.test(s)) return false;
    if (/ (?:avais|avait|restait|etait) /.test(s)) return true;
    return (
      / (?:aurai|aura|restera) /.test(s) &&
      / (?:a|au|aux|en|le|la|les|l|pour|pendant|vers|lors|avant|apres|depuis|ici|debut|fin|mi|dans|quand) \w/.test(s.replace(DECOR, ' '))
    );
  }
  function comprendre1(q, prec, o) {
    const s1 = norm(q);
    if (!prec && POURRAI.test(s1)) {
      const r = comprendre1('je peux ' + s1.replace(POURRAI, '').trim(), null, o);
      if (r && /^(?:envie|capacite|acheter|dettes|payer|suppose|plustard|contrats)$/.test(r.m))
        return Object.assign(r, {q, s0: s1}, r.m === 'acheter' && !r.le ? {quand: 1} : {});
    }
    if (!prec && DE_QUI.test(norm(q)) && !entites(lue(q), NEO.M, false).E.length && !(NEO.etsi && NEO.etsi.alEndroit(norm(q)))) return null;
    const rv = NEO.contrats && NEO.contrats.rdv(norm(q), q);
    if (rv) return rv;
    const c0 = supposer(comprendre0(q, prec, o || {}), q),
      v = versDemain(c0, q, prec),
      c1 = v === false ? null : v || c0,
      c = dateAbsente(c1, q)
        ? Object.assign(
            avec(c1, {
              m: 'contrats',
              ids: [],
              jourj: 'inconnu',
              per: [],
              ents: [],
              mots: [],
              ignores: [],
              agent: "Cette date n'est pas dans tes comptes : ton agent peut la chercher et te répondre."
            }),
            {q}
          )
        : c1;
    if (c && c.m === 'solde' && !c.per.length && !prec && jourPerdu(s1)) return null;
    if (c && /^(?:acheter|envie)$/.test(c.m) && !c.ents.length && c.mots.length === 1 && c.mots[0] === 'ps5') {
      const E = entites(' playstation ', NEO.M, false).E;
      if (E.length) Object.assign(c, {ents: E, mots: []});
    }
    // un mot du dictionnaire, tout seul, qu'aucune opération ne porte : on l'explique au lieu de répondre « rien trouvé »
    if (c && c.m === 'depense' && c.mots.length && !c.ents.length && NEO.mots) {
      const x = NEO.mots.secours(norm(q), q);
      if (x && !filtrer(c).length) return x;
    }
    return (
      c ||
      (NEO.gains && NEO.gains.secours(norm(q), q)) ||
      (NEO.contrats && NEO.contrats.secours(lue(q), q)) ||
      (NEO.mots && NEO.mots.secours(norm(q), q)) ||
      (NEO.etat && NEO.etat.secours(lue(q), q)) ||
      (NEO.suppose && NEO.suppose.secours(norm(q), q)) ||
      null
    );
  }
  // tes mots à toi, appris une fois (« clopes » = tabac) : remplacés avant toute lecture, chez toi comme chez Claude
  const appris = (s) => {
    const R = (window.BUDGET_PLUS_API || {}).REG,
      W = R ? R.get('mots', null) : null;
    if (W)
      Object.keys(W).forEach((m) => {
        if (s.includes(' ' + m + ' ')) s = s.split(' ' + m + ' ').join(norm(W[m]));
      });
    return s;
  };
  // « je paie » est une dépense, « ma paie » un salaire : le verbe est remplacé avant qu'on les confonde
  // et le nom de ta banque, écrit en toutes lettres, vaut « la banque »
  const maBanque = (s) => {
    const b = NEO.plat(B().PERSO.banque || '').trim();
    return b
      ? s.replace(new RegExp(' (?:(au|a la|chez|sur le|dans le)|(du|de la|de|d)|le|la|mon|ma)? ?' + b + '(?= )', 'g'), (x, a, de) =>
          a ? ' a la banque' : de ? ' de la banque' : ' la banque'
        )
      : s;
  };
  // « j'ai assez (d'argent) », « il me reste de quoi », « combien il me manque » : la question de savoir si ça passe
  const AI_ASSEZ =
      '(?: est ce que)?(?: (?:j ai|je n ai|ai je|j aurai|aurai je|j aurais|on a|on aura|il (?:me |m en )?reste(?:ra)?)(?: bien| encore| toujours| deja| vraiment| t il| pas| plus)* (?:assez|suffisamment|de quoi)| (?:combien |quelle somme )?(?:d argent |de sous )?(?:est ce que |est ce qu )?(?:il |ca )?(?:va |risque de )?(?:me |m )?manqu(?:e|er|era|erait)(?: t il| il)?(?: combien| quoi| encore| en tout| environ| \\d+(?:\\.\\d+)? euros)*)(?: d argent| de l argent| de sous| des sous| de thunes?| de fric| d euros| sur (?:mon|le) compte| en banque| en ce moment| maintenant| la)*',
    FAIRE_QUOI =
      'payer|regler|rembourser|rendre|acheter|m acheter|me payer|me prendre|m offrir|offrir|commander|louer|reparer|changer|remplacer|partir|voyager|manger|sortir|fumer|boire|jouer|prendre|preter|donner|envoyer|faire (?!le mois|la semaine|jusqu)[a-z]+|aller (?!jusqu|a la fin|au bout|au \\d)[a-z]+',
    PAS_ACHAT =
      '(?:(?:le|la|les|l|ce|cette|mon|ma|tout le|toute la|un|une|la fin|fin|des) )?(?:mois|semaines?|annee|ans?|fin|jours?|journee|reste|paye|paie|salaire|moment|instant|avenir|vacances|ete|hiver|printemps|automne|rentree|soir|midi|matin|nuit)|moi|toi|nous|lui|elle|ca|cela|que|qu|quoi|qui|quand|combien|finir|tenir|terminer|boucler|arriver|aller|passer|vivre|survivre|atteindre|etre|rester|avoir|mettre|economiser|epargner|garder|me|m|se|s|ne|pas|plus|en|y|pouvoir|commencer|continuer|investir|demenager|emmenager|habiter|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|aujourd|\\d+ (?:jours?|mois|semaines?|ans?)';
  const CE_QUE_TU_FAIS = {
    fumer: 'tabac',
    'la clope': 'tabac',
    rouler: 'essence',
    conduire: 'essence',
    sortir: 'sorties',
    'manger dehors': 'restauration rapide',
    'commander a manger': 'restauration rapide',
    'commande a manger': 'restauration rapide',
    'me faire livrer': 'restauration rapide',
    'faire livrer a manger': 'restauration rapide',
    'manger au resto': 'restauration rapide',
    'manger au restaurant': 'restauration rapide',
    'faire les courses': 'courses',
    'faire mes courses': 'courses',
    'faire le plein': 'essence'
  };
  const FUTURS = [
      // une rentrée d'argent : de l'argent reçu, ou ta prochaine paye
      [/ prochaines? (?:rentrees?|entrees?) d argent(?= )/, ' prochaine paye'],
      [/ (?:rentrees?|entrees?) d argent (?:a venir|prevues?|qui arrivent)(?= )/, ' payes a venir'],
      [/ (?:(?:rentrees?|entrees?|arrivees?) d argent|versements? recus?)(?= )/, ' argent recu'],
      // « mes payes », « combien de paies » : le nom, pas le verbe
      [
        / (mes|ces|nos|dernieres|premieres|prochaines|\d+|combien de|nombre de|(?:total|somme|dates?|liste|montants?) (?:de |des )(?:mes )?) (?:payes|paies)(?= )/g,
        ' $1 salaires'
      ],
      [/ fiches? de (?:payes?|paies?|salaires?)(?= )/g, ' fiche de paie'],
      // « mon solde chaque fin de mois » : un mois après l'autre, pas la fin de celui-ci
      [
        / (solde|compte|reste|argent|fric|sous)((?: (?!(?:chaque|toutes) )\S+){0,3}) (?:a |en )?(?:(?:chaque|toutes les) fins? de mois|(?:la )?fins? de chaque mois)(?= )/,
        ' $1$2 mois par mois'
      ],
      // « combien ça me coûte de fumer par an ? » : ce que tu y mets, pas le prix d'une chose
      [
        new RegExp(
          ' (?:combien (?:est ce que )?(?:ca |cela )?(?:me |m )?coute(?: ca)?|(?:ca |cela )(?:me |m )?coute combien)(?: par (mois|an|semaine|jour))? (?:de |le fait de )?(' +
            Object.keys(CE_QUE_TU_FAIS).join('|') +
            ')(?= (?:$|par |en |sur |depuis |chaque ))'
        ),
        (x, u, v) => ' combien je depense en ' + CE_QUE_TU_FAIS[v] + (u ? ' par ' + u : '')
      ],
      // « de qui j'ai reçu de l'argent ? » : qui t'en a envoyé
      [/ de qui (?:est ce que )?(?:j ai|je|ai je) (?:deja |bien )?(?:recu|recois|touche|eu|percu)(?= )/, ' qui m a envoye'],
      // « combien j'économise sans le ciné ? » : et si tu arrêtais
      [
        / combien (?:est ce que )?(?:j economis\w*|je gagnerais|je mettrais de cote|j aurais en plus|ca (?:me )?(?:fait|ferait|donne|donnerait|rapporte|rapporterait) (?:d economies?|en plus)?)(?: (par mois|par an|en un an|sur un an|par semaine|par jour|chaque mois|chaque annee))? ?(?:sans|en arretant|en stoppant|si j arretais) (?=[a-z])/,
        (x, u) => ' combien j economiserais' + (u ? ' ' + u : '') + ' si j arrete '
      ],
      // « combien j'aurais dépensé en novembre sans le resto ? » : le total, sans lui
      [
        / (?:j aurais|on aurait) (depense|paye|claque|sorti)(?:e|s|es)?(?= )/,
        (x, v, i, t) => (/ (?:sans|hors|sauf|a part) /.test(t) && !/ si (?:j|je|on) /.test(t) ? ' j ai ' + v : x)
      ],
      // « ma console » : par son vrai nom, si tes paiements le portent
      [/ (ma|la|cette) console(?= )/, (m, a) => (NEO.base(NEO.M).L.some((x) => x.txt.includes(' ps5 ')) ? ' ' + a + ' ps5' : m)],
      // « combien j'ai consommé de gazole ? » : des litres
      [
        / (?:combien (?:est ce que )?)?j ai consomme (?:combien )?(?:de |d )(gazole|gasoil|diesel|essence|carburant)(?= )/,
        ' combien de litres de $1 j ai mis'
      ],
      // « mon virement est arrivé ? », sans dire de qui : ta paye
      [/ (?:mon|le) virement (?=(?:est|a ete) (?:deja |bien |enfin )*(?:arrive|tombe|recu|rentre|la) )/, ' ma paye '],
      [/ (recu|touche) (?:mon|le) virement(?= (?:$|ce mois|cette semaine|hier|aujourd))/, ' $1 ma paye'],
      [/ (?:depens|debours|claqu)er(?:ai|as|a|ons|ont)(?= )/g, ' vais depenser'],
      [/ gagner(?:ai|as|a|ons)(?= )/g, ' vais gagner'],
      [/ toucher(?:ai|as|a|ons)(?= )/g, ' vais toucher'],
      [/ recevr(?:ai|as|a|ons)(?= )/g, ' vais recevoir'],
      [/ (?:il |ca )?(?:va|vas) (?:me |m |te )?rester(?= )/, ' il me restera'],
      // « après avoir payé le voyage », « une fois le téléphone passé », « avant de rembourser quelqu'un » : après, avant cette somme
      [
        / (?:apres (?:avoir|que j (?:ai|aurai))|une fois que j (?:ai|aurai)|quand j aurai) (?:paye|regle|rembourse|rendu|verse|solde)e?s? (?:a )?(?!tout |mes dettes )(?=[a-z])/,
        ' apres '
      ],
      [
        / une fois ((?:(?:la|le|les|l|mon|ma|mes) )?(?!que |tout |paye|passe|le mois )(?:[a-z]{3,} ){1,3})(?:payee?s?|reglee?s?|passee?s?|partie?s?|rembours(?:e|ee|es|ees))(?= )/,
        ' apres $1'
      ],
      [/ avant (?:de |d )(?:payer|regler|rembourser|rendre|partir (?:en|a|au|pour))(?: a)? (?!tout |mes dettes )(?=[a-z])/, ' avant '],
      [
        / (?:apres (?:avoir|que j (?:ai|aurai))|une fois que j (?:ai|aurai)|quand j aurai) (?:paye|depense|achete|sorti|mis|claque|pris)e?s? (?:un truc a |un achat de |pour )?(?=\d)/,
        ' si j achete un truc a '
      ],
      [/ avant (?:de partir|mon depart|notre depart|qu on parte) (?=$|combien |je |il )/, ' avant le depart '],
      // « quand je pourrai m'acheter un canapé ? », sans prix : jusqu'où tu peux aller, et quand
      [
        / (?:c est )?quand (?:est ce que |c est que |que )?(je|on) (?:pourrai|pourrais|pourra|pourrait|peux|peut|vais pouvoir|va pouvoir) ((?:m |me |nous )?(?:acheter|offrir|payer|prendre|commander|permettre) (?:un|une|des|le|la|les|du|de) )(?!.*\d)/,
        ' je peux $2'
      ],
      // « avec 200 € de plus par mois, ça donne quoi ? » : de l'argent en plus, pas un achat
      [
        /^ (?:(?:et|mais|alors|ou) )*(?:si )?avec (\d+(?:\.\d+)?) euros de plus (par|chaque|tous les|toutes les) (mois|semaine|jour|an)s?(?= )/,
        ' et si j ai $1 euros de plus $2 $3'
      ],
      // « je peux me faire plaisir ? » : un achat dont le prix n'est pas dit
      [
        / (je|on) (peux|peut|pourrai|pourrais|pourra|pourrait|vais pouvoir|va pouvoir) (?:me |nous |se )?faire (?:un |des )?(?:petits? |gros )?plaisirs?(?= (?:$|en |ce |cette |aujourd|demain|avant |apres |quand ))/,
        ' $1 $2 m acheter un truc'
      ],
      // « quand je serai libéré de mes dettes ? », « quand est-ce que je gagnerai plus ? »
      [
        / (?:suis|serai|sera|etre) (?:enfin )?(?:libre|liberee?|debarrassee?|quitte|sortie?) (?:de |d )(?:toutes )?(?:mes |ces |les )?dettes(?= )/,
        ' aurai fini de rembourser mes dettes'
      ],
      [
        / quand (?:est ce que |c est que )?(?:je|j) (?:toucherai|gagnerai|serai paye|vais (?:toucher|gagner|etre paye)) (?:plus|mieux|davantage)(?= $)/,
        ' quand je serai augmente'
      ],
      // « je peux tout rembourser ? », « rendre tout ce que je dois » : tes dettes ; « tout payer » : ce qui doit tomber
      [
        / (je|on) (peux|peut|pourrai|pourrais|pourrait|vais pouvoir) (?:tout (?:rembourser|rendre)|(?:rembourser|rendre) (?:tout le monde|tout(?: ce que je (?:leur )?dois)?|tout mon argent))(?: (?:d un coup|d un seul coup|maintenant|aujourd hui|en une fois|tout de suite))*(?= (?:$|en |cette |cet |ce |la semaine |le mois |au |d ici |avant |jusqu|demain ))/,
        ' $1 $2 rembourser mes dettes'
      ],
      [
        / (je|on) (peux|peut|pourrai|pourrais|pourrait|vais pouvoir) (?:tout (?:payer|regler)|(?:payer|regler) tout(?: ce que je dois| ce qui arrive)?)(?= (?:$|en |cette |cet |ce |la semaine |le mois |au |d ici |avant |jusqu|demain ))/,
        ' $1 $2 payer tout'
      ],
      // « j'ai moins d'argent que prévu » : ce que le mois a coûté, en face d'un mois habituel
      [
        /^ (?:mais )?(?:pourquoi )?(?:est ce que )?(?:j ai|il me reste|je me retrouve avec|il y a|c est) (?:beaucoup |un peu |bien |encore )?(?:moins|plus) (?:d argent |de sous |bas |haut )?(?:sur (?:mon|le) compte )?que (?:prevu|ce que je pensais|je (?:le )?(?:pensais|croyais)|j (?:avais )?prev\w+)(?: (?:pourquoi|ce mois ci|ce mois))* $/,
        () => (NEO.M && NEO.M.day < 8 ? ' pourquoi le mois dernier ' : ' pourquoi ce mois ci ')
      ],
      // « j'ai assez pour payer mon loyer ? », « il me manque combien pour un resto ? » : est-ce que je peux, tout simplement
      [new RegExp(AI_ASSEZ + ' pour (?:tout payer|payer tout|tout regler|tout) '), ' je peux payer tout '],
      [
        new RegExp(AI_ASSEZ + '(?: pour)? (?:manger|(?:me |nous )?nourrir(?: (?:mon|ma|mes|le|la|les|tout le) [a-z]+)?)(?= )'),
        ' je peux acheter a manger '
      ],
      [new RegExp(AI_ASSEZ + '(?: pour)? (?=(?:' + FAIRE_QUOI + ') )'), ' je peux '],
      [
        new RegExp(
          AI_ASSEZ +
            ' pour (?:le |la |ce |cette |les )?(demain|ce soir|ce midi|week end|semaine prochaine|mois prochain|noel|fetes|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?= )'
        ),
        (x, k) =>
          ' combien je peux depenser ' +
          ({
            'week end': 'ce week end',
            'semaine prochaine': 'la semaine prochaine',
            'mois prochain': 'le mois prochain',
            noel: 'd ici noel',
            fetes: 'pendant les fetes',
            demain: k,
            'ce soir': k,
            'ce midi': k
          }[k] || 'en ' + k)
      ],
      [new RegExp(AI_ASSEZ + ' pour (?!(?:' + PAS_ACHAT + ') )(une?|des|\\d+) (?=[a-z])'), ' je peux me payer $1 '],
      [
        new RegExp(AI_ASSEZ + ' pour (?!(?:' + PAS_ACHAT + ') )(?=(?:(?:le|la|les|l|du|de la|de l|mon|ma|mes|ce|cette|cet) )?[a-z]{2,} )'),
        ' je peux payer '
      ]
    ],
    auFutur = (s) => FUTURS.reduce((t, x) => t.replace(x[0], x[1]), s);
  // « mon patron m'a payé en novembre ? », c'est « j'ai été payé en novembre ? »
  const PATRON =
    / (?:(?:mon|ma|le|la|ton|ta) )?(?:patron|boss|chef|employeur|boite|entreprise) (?:m a|m ont|t a) (?:deja |bien |enfin )?(?:payee?|verse|vire)(?: (?:mon|ma|le|la) (?:salaire|paye|paie))?(?= )/;
  /* « la CAF m'a filé combien ? », « mon oncle me donne combien par mois ? », « j'ai encaissé » : de l'argent qui entre, ou qui sort.
     C'est la personne et le sens qui comptent, pas le verbe : il n'en reste qu'un dans chaque sens */
  const DE_L_ARGENT =
      /^ (?:$|combien |quoi |\d|en |au |depuis |hier |ce |cette (?:annee|semaine) |cet |l an |l annee |l ete |l hiver |la semaine |le mois |chaque |par |de l argent |des sous |d argent |du fric |jusqu |avant |apres |entre )/,
    COMBIEN_DIT = / (?:combien|argent|sous|fric|thunes?|euros?) /,
    SOUVENT_DIT = / (?:combien|par mois|chaque mois|tous les mois|par semaine|par an|en moyenne|d habitude) /,
    QUI_DONNE_PAS =
      /^(?:mutuelle|secu|tu|ca|cela|vous|page|agent|appli|application|site|qui|que|quoi|on|il|elle|ils|elles|tout|rien|patron|boss|chef|employeur|boite|entreprise|travail|boulot|taf|job)$/;
  const quelSens = (s) =>
    s
      .replace(
        / (?:m a|me|m) (?:rapporte|rapportait|donne)( combien)? (?:mon |le )(?:travail|boulot|taf|job|metier|contrat|alternance|apprentissage)(?= )/,
        (x, k, i, t) => (k || '') + (/ (?:par|chaque|tous les) mois /.test(t) ? ' je gagne' : ' j ai recu de salaire')
      )
      .replace(
        / (?:mon |le )(?:travail|boulot|taf|job|metier|alternance|apprentissage) (?:m a|me|m) (?:rapporte|rapportait|donne)(?= )/,
        (x, i, t) => (/ (?:par|chaque|tous les) mois /.test(t) ? ' je gagne' : ' j ai recu de salaire')
      )
      // « on m'a payé ? » : ta paye
      .replace(/ on m a ((?:deja |bien |enfin )*)paye(?:e|es|s)?(?= )/, (x, adv, i, t) =>
        /^ (?:$|combien|quand|en |ce |cette |hier|aujourd|le |au )/.test(t.slice(i + x.length)) &&
        !/^ le (?!\d)/.test(t.slice(i + x.length))
          ? ' j ai ete ' + adv + 'paye'
          : x
      )
      .replace(
        / (m a|m ont|m avait|m avaient|nous a|nous ont) ((?:deja |bien |encore |enfin |toujours )*)(verse|file|refile|transfere|credite|depanne|alloue|attribue|avance|fourni|aide|rapporte|passe|glisse|lache|accorde|apporte|ramene|paye|regle|offert)(?:e|es|s)?(?= )/g,
        (x, a, adv, v, i, t) => {
          const suite = DE_L_ARGENT.test(t.slice(i + x.length)),
            qui = (t.slice(0, i).match(/ ([a-z0-9]+)$/) || [])[1] || '';
          if (/^(?:ca|cela|page|agent|appli)$/.test(qui) || / (?:pret|credit|decouvert|delai|remise|reduction)s? /.test(t)) return x;
          const ok = /^(?:verse|file|refile|transfere|credite|depanne|alloue|attribue|avance)$/.test(v)
            ? true
            : /^(?:paye|regle|offert)$/.test(v)
              ? suite && qui !== 'on' // « on m'a payé ? », c'est ta paye
              : v === 'aide'
                ? suite
                : COMBIEN_DIT.test(t);
          return ok ? ' ' + a + ' ' + adv + 'envoye' : x;
        }
      )
      .replace(
        / ([a-z0-9]+) (?:me|m|nous) (?:donne|verse|file|refile|envoie|vire|passe|aide|rapporte|paie|paye|transfere|avance|offre|prete|rend|rembourse|donnait|versait|filait|envoyait|virait|passait|aidait|rapportait|payait|transferait|avancait|offrait|pretait|rendait|remboursait)(?:nt|ent)?(?= )/g,
        (x, qui, i, t) =>
          !QUI_DONNE_PAS.test(qui) && qui !== 'combien' && SOUVENT_DIT.test(t) && !/ (?:va|vont|demain|bientot|prochaine?s?) /.test(t)
            ? ' ' + qui + ' m a envoye'
            : x
      )
      .replace(
        / combien (?:me|nous) (?:donne|verse|file|envoie|vire|passe|rapporte|donnait|versait|filait|envoyait)(?:nt|ent)?(?= (?:ma|mon|la|le) (?!travail|boulot|taf|job|patron|boss|chef|employeur|boite|entreprise|page|appli))/,
        ' combien m a envoye'
      )
      .replace(/ caf (?:me |m )?(?:verse|donne|paye|paie|vire|envoie)(?= (?:combien|quoi) )/, ' caf m a envoye')
      .replace(/ j ai ((?:deja |bien |enfin )*)(?:encaisse|percu|empoche|recupere|obtenu|ramasse)(?:e|es|s)?(?= )/g, (x, adv, i, t) => {
        const r = t.slice(i + x.length);
        return / cheques? /.test(t) || !(DE_L_ARGENT.test(r) || /^ (?:de |d )/.test(r)) ? x : ' j ai ' + adv + 'recu';
      })
      .replace(/ j ai ((?:deja |bien |enfin )*)(?:verse|transfere|file|refile|vire)(?:e|es|s)?(?= )/g, ' j ai $1envoye')
      .replace(
        / j ai ((?:deja |bien |enfin )*)(investi|flambe|balance|grille|debourse|consacre|consomme|laisse)(?:e|es|s)?(?= )/g,
        (x, adv, v, i, t) =>
          (v === 'consomme' && / (?:litres?|essence|gazole|gasoil|carburant|eau|electricite) /.test(t)) ||
          (v === 'laisse' &&
            (/ (?:compte|cote|pourboires?) /.test(t) ||
              !(DE_L_ARGENT.test(t.slice(i + x.length)) || /^ (?:chez|dans) /.test(t.slice(i + x.length)))))
            ? x
            : ' j ai ' + adv + 'depense'
      )
      .replace(/ (mes|tous mes|les) versements(?= )/, ' $1 virements');
  const lue = (q) =>
    quelSens(maBanque(appris(auFutur(norm(q)))).replace(PATRON, ' j ai ete paye'))
      .replace(
        / (?:quoi|(?:qu est )?ce qui) (?:doit|doivent|devrait|devraient) (?:encore |bientot |normalement )*(?:sortir|partir|tomber|passer|etre (?:preleve|debite|paye)s?)(?= )/,
        ' je dois payer quoi'
      )
      .replace(
        / (ce qui|quoi|qui|combien|combien ca|argent|paiements?|prelevements?|factures?|sommes?) (va|vont|doit|doivent|devrait|devraient) ((?:encore |bientot |normalement )*)sortir(?= )/g,
        ' $1 $2 $3partir'
      )
      // « et si je garde le même train de vie à l'embauche ? » est un réglage des futurs, pas une question sur mes dépenses
      .replace(/ (?:mon |ton |notre |le )?(?:train|niveau) de vie(?= )/, (x, i, t) =>
        / (?:si|imagine\w*|suppos\w*|admettons) (?:je|j|on|nous|mon|ma|mes|le|la|l|c) /.test(t) &&
        !/ (?:dis(?: moi)?|sais(?: pas| plus)?|savoir|voir|demande\w*) si /.test(t)
          ? x
          : ' mes depenses'
      )
      .replace(/ (?:rendez vous|rdv)(?= )/g, (x, i, t) =>
        / (?:docteur|medecin|dentiste|psy|consultation|coiffeur|garage|banque|kine|sante) /.test(t) ? '' : ' consultation'
      )
      .replace(/ (je|tu|on|il|elle|ils|elles)( (?:la|le|les|y|en|lui|leur))? pa[iy]e(?:s|nt)?(?= )/g, ' $1$2 depense')
      // « plus à Marseille qu'ici », « plus ici qu'à Marseille » : ici, c'est là où tu vis en ce moment
      .replace(/ qu ici(?= )| (?:plus|moins|autant) ici(?= qu )/, (t) => {
        const S = NEO.M && NEO.sejours ? NEO.sejours(NEO.M) : [],
          z = S.length ? norm(S[S.length - 1].nom).trimEnd() : '';
        return z ? t.replace(' ici', z) : t;
      });
  /* « combien je dépense sans le tabac », « hors courses », « à part le voyage » : tout, sauf ça */
  const HORS =
      /^(.*? )(?:sans (?:compter|prendre en compte|inclure|mettre)|sans|hors|sauf|hormis|excepte|mis a part|a part|en dehors (?:de|des|du|d)|en enlevant|en retirant|en excluant) (.+)$/,
    SANS_LUI =
      / (?:j aurais|j aurai|aurais je|aurai je|on aurait|on aura|il me resterait|il me restera|je serais a|je serai a) (?!(?:\w+ )?(?:depense|paye|gagne|recu|mis|economise|claque|sorti|achete)(?= ))/,
    // les réponses qui passent toutes par le même filtre : elles savent laisser un poste de côté
    SAUF_OK = /^(?:depense|recu|nombre|moyenne|gros|dernier|premier|top|record|evolution|part|comparer|pourquoi|normal)$/;
  function horsDe(s, M) {
    const m = s.match(HORS);
    // « 12 jours sans resto » : une série de jours, pas un poste à enlever
    if (
      !m ||
      / si (?:j|je|on|tu) /.test(s) ||
      (/ (?:jours?|semaines?|week end|mois|serie|longtemps|affilee|temps|tenir|tenu|rester|vivre|passer|passe|payer|paye) $/.test(m[1]) &&
        !/ (?:par|chaque|ce|cette|tous les|toutes les|dernier|dernieres|derniers) \w+ $/.test(m[1]))
    )
      return null;
    const W = m[2].trim().split(' '),
      fin = W.findIndex((w) => /^(?:combien|je|j|on|ca|c|quel\w*|quand|ouu|est|il|depuis|moyenne)$/.test(w)),
      n = Math.min(7, fin < 0 ? W.length : fin),
      lis = (k) => {
        const Z = entites(' ' + W.slice(0, k).join(' ') + ' ', M, false);
        return Object.assign(Z, {E: Z.E.filter((x) => !x.corrige)});
      };
    if (n < 1) return null;
    const Z = lis(n);
    let k = 1;
    if (!Z.E.length) return Z.mots.length && !/^sans [a-z]+$/.test(m[2]) ? {rien: Z.mots} : null;
    while (k < n && lis(k).E.length < Z.E.length) k++;
    return {E: Z.E, mots: W.slice(0, k).join(' '), q: m[1] + W.slice(k).join(' ')};
  }
  // « si je rembourse 100 € par mois à mon frère, j'ai fini quand ? » : ce que je dois, à ce rythme
  function rendreParMois(s, q) {
    const D = NEO.M.dettes,
      m = s.match(
        / (?:je|j|on) (?:(?:dois|devais|vais|peux|pouvais|pourrais|veux) )?(?:rembours\w*|rends|rend|rendais|rendre) (?!compte)(?:[a-z]+ ){0,4}?(\d+(?:\.\d+)?) euros (?:[a-z]+ ){0,4}?(?:par|chaque|tous les|toutes les) (mois|semaines?)(?= )/
      );
    if (!m || !D || !(D.reste > 0) || !(+m[1] > 0) || / (?:me|m) (?:rembours|rend)/.test(s)) return null;
    const c = {
      q,
      s0: s,
      m: 'dettes',
      per: [],
      ents: entites(s, NEO.M, false).E.filter((x) => x.t === 'march' && x.g),
      mots: [],
      ignores: [],
      rythme: {v: +m[1], u: /^s/.test(m[2]) ? 'semaine' : 'mois'}
    };
    return dettesDe(c).length ? c : null;
  }
  const DIS_MOI_SI =
    /^(?: \w+){0,3} (?:dis(?: moi)?|dire|sais|savoir|voir|verifie\w*|regarde\w*|cherche\w*) si ((?:\w+ ){0,4}?(?:m a|m ont|j ai|a ete|ont ete|est (?:deja |bien )?(?:arrive|tombe|passe|parti|venu)\w*|sont (?:deja |bien )?(?:arrive|tombe|passe|parti)\w*) .*)$/;
  // « une mission à 80 € », « je travaille le samedi à 90 € » : de l'argent gagné par un travail, jamais un achat
  const TRAVAIL =
      / (?:missions?|petits? (?:boulots?|jobs?)|extras?|heures? sup\w*|interim|baby sitting|freelance|(?:je|j) (?:re)?(?:travaill|boss)\w*|travailler|bosser|(?:samedis|dimanches|week ends|weekends|heures) (?:de (?:travail|boulot) )?(?:a|pour) \d\S*) /,
    CONSOMME =
      / (?:mang|boi[sre]|buv|fum|achet|offr|cout|depens|command|dejeun|reserv)\w* | (?:cafes?|restos?|repas|sandwichs?|kebabs?) | (?:je|on) (?:me |nous )?pa[iy]e\w* /,
    gagneDe = (h) => TRAVAIL.test(h) && !CONSOMME.test(h) && / \d+(?:\.\d+)? euros /.test(h);
  function comprendre0(q, prec, o) {
    const M = NEO.M,
      s0 = lue(q),
      brut = s0.trim();
    if (!brut) return null;
    // « et si on me donne 100 € » : de l'argent qui rentre, « et si je donne 50 € par mois » : de l'argent qui sort
    const dit = !o.endroit && NEO.etsi && NEO.etsi.alEndroit(s0),
      ren = dit && comprendre0(dit, prec, Object.assign({}, o, {endroit: 1}));
    if (ren) return Object.assign(ren, {q, s0: dit});
    // « dis-moi si ma tante m'a envoyé 100 € » : une question sur ce qui s'est passé
    const di = s0.match(DIS_MOI_SI),
      rd = di && !/ combien /.test(s0) && comprendre0('est ce que ' + di[1], prec, o);
    if (rd) return Object.assign(rd, {q});
    // « et si j'arrête le tabac, je passe sous zéro quand ? » : une hypothèse, et le premier jour sous zéro avec elle
    const rz = NEO.etsi && NEO.etsi.zeroSi(s0) && NEO.etsi.lire(s0, q, prec);
    if (rz && rz.m === 'si' && rz.si.zero) return rz;
    // « sans le resto, j'aurais combien ? » : une vie sans lui, pas un poste laissé de côté dans un total
    const sansLui = / sans /.test(s0) && SANS_LUI.test(s0);
    if (
      sansLui &&
      !o.hors &&
      NEO.etsi &&
      !/ depuis /.test(s0) &&
      periodes(s0, M, true).P.some((p) => p.b > (p.paye ? M.payDate : M.today))
    ) {
      // une somme prévue une seule fois, ou une dette : ne pas la payer ; tout le reste : l'arrêter
      const z = NEO.etsi.sansQuoi(s0),
        w = z && 'et si je ne paie pas ' + z.quoi + ' ' + z.q,
        x = w && NEO.suppose && NEO.suppose.lire(norm(w), w, null),
        y = x && (x.m === 'si' || (x.sup && x.sup.le)) ? x : NEO.etsi.lire(s0, q, prec);
      if (y && (y.m === 'si' || y.m === 'suppose')) return Object.assign(y, {q, s0});
    }
    const hx = o.hors ? null : horsDe(s0, M);
    if (hx && hx.E) {
      const r = comprendre0(hx.q, prec, Object.assign({}, o, {hors: 1}));
      if (r && !sansLui && SAUF_OK.test(r.m)) return Object.assign(r, {q, s0, sauf: hx.E});
      // « combien il me reste sans le voyage ? » : comme si je ne le payais pas
      const k =
        r &&
        /^(?:reste|tenir|solde|etat)$/.test(r.m) &&
        NEO.suppose &&
        NEO.suppose.lire(norm('et si je ne paie pas ' + hx.mots), 'et si je ne paie pas ' + hx.mots, null);
      if (k && k.m === 'suppose' && k.sup.W) return Object.assign(k, {q, s0});
      // « combien il me reste sans le tabac ? » : ce que ça change d'arrêter, d'ici ta paye comme « il me reste »
      const w =
          "et si j'arrête " +
          hx.mots +
          (sansLui
            ? ' ' + hx.q.trim()
            : r && /^(?:reste|tenir)$/.test(r.m) && !M.payAttendue
              ? ", j'aurais combien la veille de ma paye"
              : ''),
        y = r && (/^(?:reste|tenir|allure)$/.test(r.m) || (sansLui && r.m === 'solde')) && NEO.etsi && NEO.etsi.lire(norm(w), w, null);
      // sans date à venir, « sans le tabac, il me resterait combien aujourd'hui ? » rejoue ton passé, plus loin
      if (y && y.m === 'si' && (r.m !== 'solde' || y.si.le || y.si.m)) return Object.assign(y, {q, s0});
    }
    // « combien j'ai dépensé en 2026 sans les impôts ? » : un mot que ton compte ne connaît pas ne change ni la question, ni le total
    if (hx && hx.rien && !sansLui && !hx.rien.includes('contact')) {
      const x = s0.match(/^(.*?) (?:sans|hors|sauf|a part)(?: compter)?(?: (?:les?|la|l|mes|mon|ma|des?|du|d|une?))*((?: \S+)+) $/),
        W = x ? x[2].trim().split(' ') : [],
        // « hors impôts et taxes » : les deux
        k = W.findIndex((w, i) => !hx.rien.includes(w) && !(i && /^(?:et|ou|ni)$/.test(w) && hx.rien.includes(W[i + 1]))),
        n = k < 0 ? W.length : k,
        dits = W.slice(0, n).filter((w) => hx.rien.includes(w)),
        // « dépenser sans compter » : rien n'est mis de côté
        r =
          dits.some((w) => w !== 'compter') && x[1].trim().split(' ').length > 1
            ? comprendre0(x[1] + ' ' + W.slice(n).join(' ') + ' ', prec, Object.assign({}, o, {hors: 1}))
            : null;
      if (r && (SAUF_OK.test(r.m) || /^(?:reste|solde|tenir|allure)$/.test(r.m)) && !(r.ignores || []).length)
        return Object.assign(r, {q, s0, horsRien: dits});
    }
    const ry = rendreParMois(s0, q);
    if (ry) return ry;
    const mc = NEO.viser && NEO.viser.lire(s0, q, prec); // mettre de côté pour avoir une somme
    if (mc) return mc;
    const al = NEO.allure && NEO.allure.lire(s0, q, prec); // tes rythmes, et ce qu'ils laissent à ta paye
    if (al) return al;
    // « je peux faire une mission à 80 € ? » : ce qu'elle rapporterait
    const ga =
      NEO.etsi && !/ si /.test(s0) && gagneDe(s0) && /^ (?:est ce que )?(?:je|on) (?:peux|peut|pourrais|vais|veux|voudrais|fais) /.test(s0);
    if (ga) {
      const r = NEO.etsi.lire(' et si' + s0, q, null);
      if (r && r.m === 'si') return r;
    }
    const cd = NEO.suppose && NEO.suppose.lire(s0, q, prec); // « et si je ne paie pas… », « ma voiture est en panne » : les coups durs
    if (cd) return cd;
    const fi = NEO.fiche && NEO.fiche.lire(s0, q, prec); // ta fiche de paie, ta carte resto, ta mutuelle
    if (fi) return fi;
    const pt = NEO.plusTard && NEO.plusTard.lire(s0, q, prec); // un achat, mais pas aujourd'hui
    if (pt) return pt;
    // « et si le gazole augmente de 10 %, j'aurais combien en 2030 ? » : ton solde ce jour-là, pas le prix du litre ;
    // « et si je prends un café à 2 € par jour, j'aurais combien fin juin ? » : ton solde aussi, pas ce que le café coûte
    const lj =
      / si /.test(s0) && / (?:j aurais?|aurais? je|il me rester\w+|je serais? a) /.test(s0) && NEO.etsi && NEO.etsi.lire(s0, q, prec);
    if (lj && lj.m === 'si' && (lj.si.le || lj.si.m)) return lj;
    const et = NEO.etat && NEO.etat.lire(s0, q, prec); // les questions toutes simples ensuite : chacune est reconnue en entier
    if (et) return et;
    const mt = NEO.mots && NEO.mots.lire(norm(q), q);
    if (mt) return mt;
    const vl = NEO.valise && NEO.valise.lire(s0, q);
    if (vl) return vl;
    const af = NEO.autrefois && NEO.autrefois.lire(s0, q);
    if (af) return af;
    const rv = NEO.jalons && NEO.jalons.lire(s0, q);
    if (rv) return rv;
    const ct = NEO.contrats && NEO.contrats.lire(s0, q, prec);
    if (ct) return ct;
    const dh = NEO.dehors && NEO.dehors.lire(s0, q, prec);
    if (dh) return dh;
    const si = NEO.etsi && NEO.etsi.lire(s0, q, prec);
    if (si) return si;
    const pg = NEO.gains && NEO.gains.lire(s0, q, prec);
    if (pg) return pg;
    const tf = NEO.etat && NEO.etat.tarif(s0, q); // « combien coûte un kebab ? »
    if (tf) return tf;
    const av = NEO.contrats && NEO.contrats.avis(s0, q);
    if (av) return av;
    const fut =
      /\b(aurai|aurais|sera|serai|serais|va|vont|vais|prochaine?s?|prevue?s?|tombera?|tomber|(?:ce |c )qui (?:tombe|passe|part)|quoi qui (?:tombe|passe|part)|qui tombent|(?:reste|encore) a payer|(?:dois|doit|faut|vais) (?:encore |bientot )?payer|quoi a payer|faut (?:encore |bientot )?que je (?:paye|paie|depense)|dans \d+|demain|a venir|finirai|restera|pourrai)\b/.test(
        s0
      ) && !/\b(j ai depense|ai je depense|etait|avais|j ai eu)\b/.test(s0);
    const pr = periodes(s0, M, fut);
    if (
      !pr.P.length &&
      / (?:en tout|au total depuis|depuis le depart|jusqu a (?:maintenant|present|aujourd hui)) /.test(pr.s) &&
      !/\b(dois|dette|dettes|reste|solde|compte)\b/.test(pr.s)
    )
      pr.P.push(Object.assign(pr.tout(), {pos: 0}));
    const c = {
      q,
      s0,
      dits: ditsDe(q),
      per: pr.P,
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
    };
    let s = pr.s;
    const prends = (re, f) => {
      const m = s.match(re);
      if (m && f(m) !== false) {
        s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length);
        return true;
      }
      return false;
    };
    prends(/ (?:entre|de) (\d+(?:\.\d+)?)(?: euros)? (?:et|a) (\d+(?:\.\d+)?) euros(?= )/, (m) => {
      c.min = Math.min(+m[1], +m[2]);
      c.max = Math.max(+m[1], +m[2]);
    });
    prends(
      / (?:de )?(?:plus de|superieure?s? a|au dessus de|au moins|minimum|depassant|depassent|depasse) (\d+(?:\.\d+)?)(?: euros)?(?= (?!fois|jours?|mois|ans?|semaines?|\d))/,
      (m) => {
        c.min = +m[1];
      }
    );
    prends(
      / (?:de )?(?:moins de|inferieure?s? a|en dessous de|maximum|max|au plus) (\d+(?:\.\d+)?)(?: euros)?(?= (?!fois|jours?|mois|ans?|semaines?|\d))/,
      (m) => {
        c.max = +m[1];
      }
    );
    if (
      !prends(/ (?:a |de |pour )?(\d+(?:\.\d+)?) euros(?= )/, (m) => {
        c.prix = +m[1];
      })
    )
      prends(
        / (?:a|pour|coute|depenser|mettre|payer|de cote|epargner|acheter|claquer) (\d+(?:\.\d+)?)(?= (?!fois|jours?|mois|ans?|semaines?|derni|premi|plus|operations?|achats?|depenses?|er\b))/,
        (m) => {
          c.prix = +m[1];
        }
      );
    const nn =
      s.match(
        / (?:les |mes |des |top )?(\d{1,2}) (?:derniers|dernieres|plus|premiers|premieres|operations|achats|depenses|magasins|marchands|postes)(?= )/
      ) || s.match(/ top (\d{1,2})(?= )/);
    if (nn) c.n = +nn[1];
    prends(
      / (?:le |les |tous les |chaque |mes |du |des |un )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?(?: soirs?)?(?= )/,
      (m) => {
        c.wd = [NJ.indexOf(m[1])];
      }
    );
    prends(/ (?:le |les |mes |des |chaque |du |tous les )?week end(?= )/, () => {
      c.wd = [6, 0];
    });
    prends(/ en semaine(?= )/, () => {
      c.wd = [1, 2, 3, 4, 5];
    });
    if (/ (?:en ligne|sur internet|sur le net|sur le web)(?= )/.test(s) && !/achats? en ligne/.test(s))
      prends(/ (?:en ligne|sur internet|sur le net|sur le web)(?= )/, () => {
        c.enLigne = true;
      });
    prends(/ (?:(?:par|en|avec|a) (?:ma |la )?(?:carte|cb)(?: bancaire| bleue)?|carte bancaire|carte bleue)(?= )/, () => {
      c.type = 'carte';
    });
    prends(/ (?:impayes?|rejetes?|prelevements? rejetes?|refuses?)(?= )/, () => {
      c.type = 'impaye';
    });
    if (/ virements?(?= )/.test(s) && !/\b(dernier|premier|prochain)\b/.test(s0)) c.type = 'virement';
    if (/ prelevements?(?= )/.test(s) && pr.P.length && !pr.P[0].futur) c.type = 'prelevement';
    const en = entites(s, M, o.enCours);
    c.ents =
      c.type === 'virement'
        ? en.E.filter(
            (x) =>
              !(
                x.t === 'cat' &&
                x.v.every((v) => /^Virements? /.test(v)) &&
                !/\b(?:a|de|vers|pour) \w/.test(s0.replace(/^.*\bvirements?\b/, ''))
              )
          )
        : en.E;
    if (c.type === 'carte' && c.ents.some((x) => x.t === 'cat' && x.v[0] === "Retraits d'espèces")) c.type = null; // on retire toujours avec sa carte
    // un nom qu'on demande n'est jamais laissé de côté, même s'il n'est nulle part
    const chezLui = (w) => (' ' + s0 + ' ').includes(' chez ' + w + ' ') && !c.ents.length;
    // un mot de tous les jours n'est pas la personne du même nom qui t'a fait un virement
    const desGens = (w) =>
      estObjet(w) &&
      NEO.base(M)
        .L.filter((x) => aMot(x, w))
        .every((x) => x.type === 'virement');
    c.mots = en.mots.filter((w) => chezLui(w) || (NEO.base(M).L.some((x) => aMot(x, w)) && !desGens(w)));
    c.ignores = en.mots.filter((w) => !c.mots.includes(w));
    // « plus chez l'un que chez l'autre ? » : l'autre n'est nulle part, et c'est déjà une réponse
    if (c.ents.length === 1 && c.ents[0].t !== 'zone' && /\b(?:plus|moins|autant)\b.*\bqu(?:e|i)? |\b(?:ou|vs|contre|entre)\b/.test(s0)) {
      const w = c.ignores.find((x) =>
        [' chez ', ' a ', ' au ', ' en ', ' ou ', ' vs ', ' contre ', ' et '].some((p) => (' ' + s0 + ' ').includes(p + x + ' '))
      );
      if (w) {
        // un nom en deux mots reste entier
        const W = brut.split(' '),
          N = [w];
        for (let k = W.indexOf(w) + 1; k > 0 && N.length < 4 && c.ignores.includes(W[k]); k++) N.push(W[k]);
        c.face = N.join(' ');
        c.ignores = c.ignores.filter((x) => !N.includes(x));
      }
    }
    // « sans le loyer » quand il n'y en a pas : rien à enlever, et rien d'incompris
    if (hx && hx.rien && c.ignores.length && c.ignores.every((w) => hx.rien.includes(w))) {
      c.horsRien = c.ignores.filter((w) => w !== 'compter');
      c.ignores = [];
    }
    chosesDites(c, s0, q);
    if (!c.ents.length && !c.mots.length && !c.per.length && c.prix == null && c.ignores.length && !DEP.test(s0)) {
      if (brut.split(' ').length > 2 && !ARG.test(s0)) c.etranger = true;
      c.mots = c.ignores;
      c.ignores = [];
      // « lunettes », « combien je mets dans la bière ? »
      if (!c.etranger && c.mots.length < 3 && c.mots.every(estObjet)) c.chose = {mots: c.mots, dit: enMots(c)};
    }
    if (/\b(par|chaque|tous les) mois\b|mois par mois|\bmensuel/.test(s0)) c.par = 'mois';
    else if (/\b(par|chaque|toutes les) semaines?\b|hebdo/.test(s0)) c.par = 'semaine';
    else if (/\b(par|chaque|tous les) jours?\b|quotidien/.test(s0)) c.par = 'jour';
    else if (/\b(par|chaque|tous les|dans l) (an|ans|annee)\b|annee par annee|\bannuel/.test(s0)) c.par = 'an';
    c.ents = c.ents.filter(
      (x) =>
        !x.salaire ||
        /\b(salaires?|paies?|fiche de paie)\b/.test(pr.s) ||
        (/\bpaye\b/.test(pr.s) && /\b(ma|la|quand|prochaine|derniere|de) paye\b/.test(pr.s))
    );
    // l'argent venu d'un proche : « combien ma tante m'a donné »
    if (/\b(m a|m ont|t a) \w+|\b(de la part|recu de|venant)\b/.test(s0) && RECU.test(s0)) c.sens = 'recu';
    if (/\b(j ai|je lui ai|lui ai|j avais|je) (?:deja )?(?:donne|envoye|vire|verse|rembourse|rendu|prete|file)\b/.test(s0)) c.sens = 'dep';
    // « combien j'ai envoyé en novembre ? », sans dire à qui : tes virements, pas toutes tes dépenses
    if (
      c.sens === 'dep' &&
      !c.ents.length &&
      !c.mots.length &&
      !c.type &&
      c.prix == null &&
      / j ai (?:deja |bien )*(?:donne|envoye) /.test(s0)
    )
      c.type = 'virement';
    c.m = c.face
      ? 'comparer'
      : c.pasNe
        ? 'prochain'
        : c.proche
          ? 'bilan'
          : !c.ents.length && RARES.test(s0) && (c.per.length || DEP.test(s0))
            ? 'rare'
            : c.ents.some((x) => x.futile) && / combien /.test(s0)
              ? 'depense'
              : mesurer(pr.s, c, M);
    // « quel poste me coûte le moins ? » : le même classement, lu par le bas
    if (c.m === 'top' && / (?:le|les) moins /.test(s0)) c.moins = 1;
    // « j'ai gagné plus en novembre qu'en octobre ? » : ce qui est entré, pas ce qui est sorti
    if (/^(?:comparer|dernier|premier)$/.test(c.m) && !c.sens && RECU.test(s0) && !DEP.test(s0)) c.sens = 'recu';
    // « plus en courses que la semaine dernière ? » : cette semaine, en face
    if (c.m === 'comparer' && c.per.length === 1 && !c.per[0].mois && !c.per[0].seg && c.per[0].b < M.today && QUE_AVANT.test(pr.s)) {
      const p = c.per[0],
        t = p.jour ? ' aujourd hui ' : / week end/.test(' ' + NEO.plat(p.nom)) ? ' ce week end ' : dureeJ(p) === 7 ? ' cette semaine ' : '',
        x = t && periodes(t, M, false).P[0];
      if (x && x.a !== p.a) c.per = [x, p];
      // un mardi, « ce week-end » est encore le dernier : lui, contre celui d'avant
      else if (x) c.per = [p, {a: B().addDays(p.a, -7), b: B().addDays(p.b, -7), nom: "le week-end d'avant"}];
    }
    if (c.m === 'paye') {
      const DE_PAYE = /^(?:tomb|arriv|pass|vers|rentr|recu|vir|credit|encaiss|donn|pay|touch|retard)/;
      c.ignores = c.ignores.filter((w) => !DE_PAYE.test(w));
      c.mots = c.mots.filter((w) => !DE_PAYE.test(w));
    }
    if (c.m === 'rare')
      Object.assign(c, {
        chose: null,
        mots: [],
        ignores: c.ignores.filter((w) => !RARES.test(' ' + w + ' ') && !/^(?:hors|ordinaire|commun|norme)$/.test(w))
      });
    // « combien j'aurai à Noël ? » : le solde d'un jour, pas de deux semaines
    if (c.m === 'solde')
      c.per = c.per.map((p) => {
        const d = /^à Noël \d{4}/.test(p.nom) ? p.nom.slice(7, 11) + '-12-25' : null;
        if (p.soir) return {a: p.point, b: p.point, jour: true, nom: p.soir};
        if (d) return {a: d, b: d, jour: true, nom: 'à Noël ' + d.slice(0, 4), futur: d > M.today};
        // « il me restera combien à la fin de la semaine, en janvier ? » : le dernier jour, même si elle a commencé
        if ((fut || / mon solde /.test(s0)) && !p.jour && !p.point && p.a <= M.today && p.b > M.today)
          return Object.assign({}, p, {point: p.b});
        if (/^dans les 30 jours /.test(p.nom)) return Object.assign({}, p, {nom: p.nom.slice(18)}); // « après le 10 » : ce jour-là, payé
        return p;
      });
    // « combien j'ai dépensé fin 2025 ? » : les trois derniers mois de cette année-là, et je dis lesquels, pas le seul 31 décembre
    if (/^(?:depense|recu|nombre|moyenne|gros|dernier|premier|top|part|evolution|comparer|normal|bilan|prochain)$/.test(c.m))
      c.per = c.per.map((p) => {
        const y = p.jour && /^fin 20\d\d$/.test(p.nom) && p.nom.slice(4);
        return y
          ? {a: y + '-10-01', b: y + '-12-31', mois: true, nom: p.nom + " (d'octobre à décembre)", futur: y + '-10' > M.cur, pos: p.pos}
          : p;
      });
    // « je dépense plus après ma paye ? » : la semaine qui suit chaque paye en face des autres jours, jamais la semaine d'après la prochaine
    if (
      !fut &&
      !c.ents.some((x) => !/^(?:Revenus|Salaire)$/.test((x.v || [])[0])) &&
      / (?:depense|claque|crame|flambe)s? /.test(s0) &&
      / (?:plus|moins|trop|autant) /.test(s0) &&
      / (?:apres|(?:la|ma) semaine (?:de|d apres|qui suit)|quand je (?:recois|touche)) (?:la |ma |mon )?(?:paye|paie|salaire) /.test(s0) &&
      !/ (?:j ai|je (?:vais|peux|dois)|derniere|prochaine) /.test(s0)
    ) {
      c.m = 'semainepaye';
      c.sens = null;
      c.ents = [];
      c.per = [];
      c.mots = [];
    }
    // ce qui n'a pas commencé ne se compare à rien : « contre rien » n'est pas une réponse
    if (c.m === 'normal' && !fut) c.per = c.per.filter((p) => !p.futur);
    // « je dépense plus le week-end que la semaine ? » : un jour de l'un en face d'un jour de l'autre
    if (
      / week end /.test(s0) &&
      / semaine /.test(s0) &&
      !/ semaine (?:derniere|prochaine|passee|d avant|d apres) /.test(s0) &&
      /\b(?:plus|moins|autant)\b.*\bqu(?:e|i)? |\b(?:ou|vs|contre|entre)\b/.test(s0)
    ) {
      c.m = 'comparer';
      c.we = 1;
      c.wd = null;
      c.per = c.per.filter((p) => p.an || p.un || p.tout);
    }
    if (c.m === 'prouver') c.mots = []; // « d'où sort ce montant » : « sort » n'est pas un magasin
    if (c.m === 'sans')
      ['ignores', 'mots'].forEach((k) => {
        c[k] = (c[k] || []).filter((w) => !/^(?:longue?s?|series?|records?|affilee|suite|periode)$/.test(w));
      });
    if (c.m === 'dernier' && / (?:derniers|dernieres) /.test(' ' + s0 + ' ')) c.plu = 1; // « mes dernières opérations » : la liste, pas une seule
    if (c.m === 'dernier' && c.sens !== 'recu' && / (?:depenses?|achats?|paiements?) /.test(' ' + s0 + ' ')) c.depSeul = 1;
    if (
      (c.etranger && (!c.m || c.m === 'depense')) ||
      (c.ignores.length &&
        !prec &&
        !o.enCours &&
        !ARG.test(s0) &&
        !DEP.test(s0) &&
        brut.split(' ').length > 3 &&
        /^(bilan|jour|depense|solde|top)$/.test(c.m || 'depense'))
    )
      return null;
    if (c.m === 'bilan' && (c.ignores.length || c.mots.length) && !c.per.length) return null;
    if (
      c.m === 'depense' &&
      c.ents.length &&
      !c.sens &&
      c.ents.every((x) => {
        // un poste ou un nom qui n'a jamais fait que rentrer (« remboursement d'assurance ») : on parle d'argent reçu
        const G = x.t === 'cat' ? x.v.map((v) => NEO.base(M).cats[v]) : x.t === 'march' ? [x.g] : [];
        return (
          G.length > 0 &&
          G.every(
            (g) => g && g.L.length && (g.L.every((y) => y.v > 0) || (x.t === 'cat' && !(g.dep > 0) && g.L.some((y) => y.k === 'revenu')))
          )
        );
      })
    ) {
      c.m = 'recu';
      c.sens = 'recu';
    }
    if (c.ents.some((x) => x.salaire)) {
      c.sens = 'recu';
      if (c.m === 'depense') c.m = 'recu';
    }
    // « souvent », « le plus de fois » : on classe par nombre de passages, pas par euros
    if (
      c.m === 'top' &&
      /\b(souvent|frequen\w*|le plus de fois|combien de fois|habitudes?|je vais|je suis alle|je passe)\b/.test(s0) &&
      !/\b(depens\w*|euros|cher|chere|cout\w*|argent)\b/.test(s0)
    )
      c.tri = 'nb';
    if (c.m === 'gros' && /\bachats?\b/.test(s0) && !c.type && !c.ents.length) c.type = 'achat';
    // une question qui prolonge la précédente : on garde ce qui n'a pas changé
    const suite =
      prec &&
      !o.neuf &&
      (/^ (et|puis|sinon|pareil|idem|la meme|meme)\b/.test(s0) ||
        (LIENS.test(s0) &&
          s0.trim().split(' ').length <= 5 &&
          (!c.m || c.m === 'bilan' || c.m === 'jour' || (c.m === 'depense' && !DEP.test(s0) && !/\bcombien\b/.test(s0)))));
    if (suite) {
      const nu = !c.m || (/^(bilan|jour|depense|solde)$/.test(c.m) && !DEP.test(s0) && !/\b(combien|solde|bilan|compte)\b/.test(s0));
      if (nu) {
        c.m = prec.m;
        c.par = c.par || prec.par;
        c.n = c.n || prec.n;
        c.sens = c.sens || prec.sens;
        if (c.prix == null) c.prix = prec.prix;
      }
      const autre = (e) =>
        c.ents.some(
          (x) =>
            x.t === e.t ||
            (x.t === 'cat' && e.t === 'march') ||
            (x.t === 'march' && e.t === 'cat') ||
            (/ville|zone/.test(x.t) && /ville|zone/.test(e.t))
        );
      c.ents = c.ents.concat(prec.ents.filter((e) => !autre(e)));
      if (!c.per.length) {
        c.per = prec.per.slice(0, 1);
      }
      if (c.min == null) c.min = prec.min;
      if (c.max == null) c.max = prec.max;
      if (!c.wd) c.wd = prec.wd;
      if (!c.type) c.type = prec.type;
      if (!c.sauf && prec.sauf) c.sauf = prec.sauf;
      c.enLigne = c.enLigne || prec.enLigne;
      if (!c.mots.length && !c.ents.length) c.mots = prec.mots;
      c.suite = true;
    }
    return c.m ? c : c.ents.length || c.per.length || c.mots.length ? Object.assign(c, {m: 'depense', faible: true}) : null;
  }
  /* ---------- 5. les réponses ---------- */
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    PX = (v) => (Math.abs(v - Math.round(v)) < 0.005 ? P0(v) : P(v)), // une somme exacte : ronde si elle l'est, au centime sinon
    e = (s) => B().esc(s),
    nbr = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f'),
    fois = (n) => nbr(n) + ' fois',
    maj = (s) => s.replace(/^(<[^>]+>)*(\S)/, (m) => m.slice(0, -1) + m.slice(-1).toUpperCase()),
    deN = (s) => (/^[aeiouyhàâéèêîôû]/i.test(s) ? "d'" : 'de ') + s,
    moy = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0),
    pcs = (x) => (x >= 0 ? '+' : '−') + Math.abs(Math.round(x * 100)) + ' %',
    nul = (x) => !Math.round(x * 100), // un écart de zéro ne s'écrit pas « +0 % »
    pcf = (x) => (x > 2 ? Math.round(x + 1) + ' fois plus' : pcs(x)), // « +901 % » ne dit rien à personne
    parP = (x) => (nul(x) ? '' : ' (' + pcf(x) + ')');
  const EN = {
    Tabac: 'en tabac',
    Courses: 'en courses',
    Essence: 'en essence',
    Transports: 'en transports',
    'Restauration rapide': 'en restauration rapide',
    'Sorties et loisirs': 'en sorties et loisirs',
    'Jeux vidéo': 'en jeux vidéo',
    Santé: 'en santé',
    Sport: 'en sport',
    'Frais bancaires': 'en frais bancaires',
    'Shopping et équipement': 'en shopping et équipement',
    'Coiffeur et vêtements': 'en coiffeur et vêtements',
    Téléphone: 'en téléphone',
    'Téléphone et internet': 'en téléphone et internet',
    'Assurance téléphone': 'en assurance de téléphone',
    'Apple Music + iCloud': 'pour Apple Music et iCloud',
    'Claude Max': 'pour Claude Max',
    'Abonnements et achats en ligne': 'en abonnements et achats en ligne',
    'Assurance auto': "pour l'assurance de ta voiture",
    Loyer: 'pour ton loyer',
    'Entretien voiture': 'en entretien de voiture',
    "Jeux d'argent et crypto": "en jeux d'argent et crypto",
    Études: 'en études',
    Cadeaux: 'en cadeaux',
    Voyages: 'en voyages',
    "Retraits d'espèces": "en retraits d'espèces",
    'Aides (CAF)': 'de la CAF',
    'À identifier': 'en opérations à identifier',
    'Logement et énergie': 'en logement et énergie',
    'Virements à des proches': 'en virements à des proches',
    Remboursement: 'en dettes rendues',
    'Virement interne': 'entre tes comptes'
  };
  const enCat = (c) =>
    B().parNom(EN, c) ||
    (c === (B().PERSO || {}).enfant
      ? 'pour ' + c
      : B().PROJETS.includes(c)
        ? 'pour ton projet « ' + c + ' »'
        : /^(Virements?|Remboursements?|Chèques) /.test(c)
          ? 'en ' + c.charAt(0).toLowerCase() + c.slice(1)
          : 'en « ' + c + ' »');
  // « Chez qui ? » n'a de sens que si la question ne nomme ni un magasin, ni quelqu'un
  const plusieurs = (c) => !c.ents.some((x) => x.t === 'march' || personne(x));
  const personne = (x) =>
      x.t === 'march' &&
      x.g &&
      (!!x.g.fantome || (x.g.L.length > 0 && x.g.L.every((o) => o.type === 'virement') && !/^Toi,|^Ton livret/.test(x.g.nom))),
    minN = (g) => (/^(Ta|Ton|Tes|Un|Une) /.test(g.nom) ? g.nom.charAt(0).toLowerCase() + g.nom.slice(1) : g.nom);
  const nomEnt = (x) =>
    x.etroit
      ? (ETROITS.find((y) => y[0] === x.etroit) || [])[5] || x.v[0]
      : x.t === 'march'
        ? x.famille
          ? maj(x.nom.replace(/^en /, ''))
          : x.v.length > 1
            ? x.nom.replace(/^chez /, '')
            : x.g.nom
        : x.t === 'ville'
          ? x.v[0]
          : x.t === 'zone'
            ? x.nom
              ? x.nom.replace(/^(en|dans la|dans) /, '').replace(/^./, (m) => m.toUpperCase())
              : x.v[0]
            : x.t === 'grp'
              ? x.v[0]
              : x.abos
                ? 'Abonnements'
                : x.voiture
                  ? 'Ta voiture'
                  : x.salaire
                    ? 'Salaire'
                    : x.v.length > 1
                      ? x.v.join(', ')
                      : x.v[0];
  const aVille = (v) =>
    window.HORIZON && window.HORIZON.aVille
      ? window.HORIZON.aVille(v)
      : /^Le /.test(v)
        ? 'au ' + v.slice(3)
        : /^Les /.test(v)
          ? 'aux ' + v.slice(4)
          : 'à ' + v;
  const dire = (x, recu) =>
    x.t === 'cat'
      ? x.nom || x.v.map(enCat).join(' et ')
      : x.t === 'march'
        ? x.famille || x.v.length > 1
          ? x.nom
          : personne(x)
            ? recu
              ? deN(minN(x.g))
              : 'à ' + minN(x.g)
            : /^Remboursement/.test(x.g.nom)
              ? 'en ' + minN(x.g).replace(/^R/, 'r')
              : 'chez ' + x.g.nom
        : x.t === 'ville'
          ? aVille(x.v[0])
          : x.t === 'zone'
            ? x.nom || (zonesR()[x.v[0]] || {}).nom || 'dans la zone « ' + x.v[0] + ' »'
            : x.nom;
  const JS = ['le dimanche', 'le lundi', 'le mardi', 'le mercredi', 'le jeudi', 'le vendredi', 'le samedi'],
    TY = {virement: 'par virement', prelevement: 'en prélèvements', carte: 'par carte', impaye: 'en paiements rejetés', achat: "d'achats"};
  function sujet(c, recu) {
    // une même sorte se joint par « et » (« chez l'un et chez l'autre »), deux sortes se croisent (« en courses chez un tel »)
    const un = (E) => {
      const S = [];
      E.forEach((x) => {
        const y = S.find((z) => z.t === x.t);
        if (y) y.L.push(e(dire(x, recu)));
        else S.push({t: x.t, L: [e(dire(x, recu))]});
      });
      return S;
    };
    // d'abord ce qui est nommé, puis où : « en essence et chez un tel, dans telle ville »
    const N = c.ents.filter((x) => NOMMES.test(x.t)),
      ou = c.ents.filter((x) => !NOMMES.test(x.t)),
      croix = (S) => S.map((z) => B().etListe(z.L)).join(' ');
    let t = [B().etListe(termes(N).flatMap((g) => ((S) => (S.length === 1 ? S[0].L : [croix(S)]))(un(g)))), croix(un(ou))]
      .filter(Boolean)
      .join(' ');
    if (c.type) t += ' ' + (c.type === 'virement' && recu ? 'par virement' : TY[c.type]);
    if (c.enLigne) t += ' en ligne';
    if (c.wd) t += ' ' + (c.wd.length === 2 ? 'le week-end' : c.wd.length === 5 ? 'en semaine' : JS[c.wd[0]]);
    if (c.mots.length) t += ' avec ' + (/ /.test(enMots(c)) ? 'les mots' : 'le mot') + ' « ' + e(enMots(c)) + ' »';
    if (c.min != null && c.max != null) t += ' en paiements de ' + P0(c.min) + ' à ' + P0(c.max);
    else if (c.min != null) t += ' en paiements de plus de ' + (c.min % 1 ? P(c.min) : P0(c.min));
    else if (c.max != null) t += ' en paiements de moins de ' + (c.max % 1 ? P(c.max) : P0(c.max));
    if (c.prix != null && c.m === 'depense') t += ' en paiements de ' + P(c.prix) + ' pile';
    const h = horsDit(c);
    if (h) t += ' ' + e(h);
    return t.trim();
  }
  const horsDit = (c) =>
    c.sauf && c.sauf.length && SAUF_OK.test(c.m)
      ? (c.sauf.every(personne) ? 'sans compter ' : 'hors ') +
        B().etListe(
          c.sauf.map((x) =>
            x.t === 'cat' || x.t === 'grp' ? B().min1(nomEnt(x)) : x.t === 'march' && x.v.length === 1 && x.g ? minN(x.g) : nomEnt(x)
          )
        )
      : '';
  // un filtre qui ne nomme rien (période, jour de semaine, montant) garde la règle de la dépense : projets et dettes à part, et les morceaux font toujours le total
  const sansNom = (c) => !c.ents.length && !c.mots.length && !c.type && !c.enLigne && !(c.prix != null && c.m === 'depense');
  const nomPer = (p) => (p ? e(p.nom) : ''),
    vide = (c) =>
      !c.ents.length &&
      !c.mots.length &&
      c.min == null &&
      c.max == null &&
      !c.wd &&
      !c.type &&
      !c.enLigne &&
      !(c.prix != null && c.m === 'depense');
  const NOMM = {
    depense: 'Dépenses',
    recu: 'Argent reçu',
    nombre: 'Combien de fois',
    moyenne: 'Moyenne',
    gros: 'Plus gros paiements',
    dernier: 'Dernière fois',
    premier: 'Première fois',
    top: 'Classement',
    record: 'Record',
    evolution: 'Évolution',
    comparer: 'Comparaison',
    pourquoi: 'Pourquoi',
    normal: 'Normal ou pas',
    solde: 'Solde',
    reste: 'Ce qui te reste',
    tenir: "Jusqu'à la paye",
    enveloppe: 'Enveloppes',
    prochain: 'À venir',
    vivre: 'Ce qui va partir',
    paye: 'Paye',
    dettes: 'Dettes',
    abos: 'Abonnements',
    decouvert: 'Découvert',
    souszero: 'Sous zéro',
    riche: 'Devenir riche',
    extreme: 'Solde extrême',
    sans: 'Jours sans dépense',
    semainepaye: 'Ta semaine de paye',
    acheter: 'Achat',
    epargne: 'Mettre de côté',
    atteindre: 'Atteindre',
    capacite: 'Mettre de côté',
    part: 'Part',
    bilan: 'Bilan',
    jour: 'Ce jour-là',
    vigie: 'À savoir',
    aide: 'Aide',
    fiab: 'Fiabilité',
    sansnom: 'Sans détail',
    prouver: 'Preuve',
    ouvrir: 'Écran',
    salut: 'Bonjour',
    lieu: "Où j'étais"
  };
  const ailleurs = (c) =>
    c.m === 'choix' && NEO.sens
      ? NEO.sens
      : c.m === 'suppose' && NEO.suppose
        ? NEO.suppose
        : NEO.etat && NEO.etat.sait(c)
          ? NEO.etat
          : NEO.mots && NEO.mots.sait(c)
            ? NEO.mots
            : NEO.jalons && NEO.jalons.sait(c)
              ? NEO.jalons
              : c.m === 'valise'
                ? NEO.valise
                : c.m === 'autrefois'
                  ? NEO.autrefois
                  : c.m === 'contrats'
                    ? NEO.contrats
                    : c.m === 'fiche' || c.m === 'allure' || c.m === 'viser' || c.m === 'mieux'
                      ? NEO[c.m]
                      : NEO.autrement && NEO.autrement.sait(c)
                        ? NEO.autrement
                        : c.m === 'si'
                          ? NEO.etsi
                          : NEO.gains && NEO.gains.sait(c)
                            ? NEO.gains
                            : NEO.dehors && NEO.dehors.sait(c)
                              ? NEO.dehors
                              : null; // les « et si… » et les pistes savent se nommer elles-mêmes
  const nommer = (c) => {
      const x = ailleurs(c);
      return x ? x.nom(c) : SEUL.test(c.m) ? nomSeul(c) : nommer0(c);
    },
    // la question a parfois un nom plus juste que sa mesure
    titre0 = (c) =>
      c.m === 'moyenne' && c.une
        ? 'Prix habituel'
        : c.m === 'reste' && c.pd
          ? 'Ce que tu peux dépenser'
          : c.m === 'recu' && c.venir
            ? 'Ce qui va rentrer'
            : c.m === 'recu' && c.qui
              ? {
                  paye: 'Qui te paye ?',
                  pret: "Qui t'a prêté de l'argent ?",
                  rendu: "Qui t'a remboursé ?",
                  tous: "Qui t'envoie de l'argent ?"
                }[c.qui]
              : c.m === 'vivre' && c.cote
                ? 'Mettre de côté'
                : c.m === 'acheter' && c.quand
                  ? "Quand je pourrai l'acheter ?"
                  : c.m === 'vivre' && c.avecV
                    ? 'Vivre avec ' + B().eur0(c.avecV) + ' ?'
                    : c.m === 'vivre' && c.suffit
                      ? 'Ta paye suffit ?'
                      : c.m === 'vivre' && (c.gagne || (!c.per.length && !c.calme))
                        ? "Ce qu'il te faut"
                        : c.m === 'vivre' && c.calme
                          ? 'Pour être tranquille'
                          : c.ton === 'paye'
                            ? 'Ta paye a bougé ?'
                            : c.m === 'normal' && c.avenir
                              ? 'Ta tendance'
                              : c.we
                                ? 'Week-end ou semaine ?'
                                : NOMM[c.m] || c.m,
    nommer0 = (c) =>
      [titre0(c)]
        .concat(
          c.prix != null ? [B().eur(c.prix)] : [],
          c.ton === 'paye' ? [] : (c.m === 'paye' ? c.ents.filter((x) => !x.salaire) : c.ents).map(nomEnt),
          [horsDit(c)],
          c.mots.length ? ['« ' + enMots(c) + ' »'] : [],
          c.wd ? [c.wd.length === 2 ? 'week-ends' : c.wd.length === 5 ? 'en semaine' : JS[c.wd[0]].replace('le ', '') + 's'] : [],
          c.m === 'acheter' || c.le
            ? c.le
              ? [c.le.nom.replace(/^en /, '')]
              : []
            : c.per.map((p) => p.nom.replace(/^(en|sur les|sur|pendant) /, ''))
        )
        .filter(Boolean)
        .join(' · ');
  const avec = (c, o) => elargir(Object.assign({}, c, {q: null, suite: false, suivi: 0, faible: false, defaut: false, n: null}, o));
  /* le mot précis ne vaut que pour ce qui se lit dans tes paiements passés. Une enveloppe, un rythme ou une prévision parlent du poste entier. */
  const ETROIT_OK = /^(?:depense|nombre|moyenne|gros|dernier|premier|top|record|evolution|part|comparer|jour)$/,
    ETR = {},
    etroitDe = (k) => ETR[k] || (ETR[k] = new RegExp((ETROITS.find((x) => x[0] === k) || [])[3] || '$^')),
    // le nom du magasin seulement : le poste, lui, est écrit dans toutes ses lignes
    nomLu = (x) => ' ' + NEO.plat([x.nom, (x.o || {}).libelle, (x.o || {}).precision].filter(Boolean).join(' ')) + ' ',
    memeEnt = (x, y) => x.t === y.t && x.v.join('|') === y.v.join('|'),
    entier = (x) => (x.etroit || x.flou || x.recs ? {mot: x.mot, pos: x.pos, t: x.t, v: x.v} : x);
  function elargir(c) {
    return c && c.ents && c.ents.some((x) => x.etroit || x.flou) && !ETROIT_OK.test(c.m || 'depense')
      ? Object.assign({}, c, {ents: c.ents.map(entier).filter((x, i, L) => L.findIndex((y) => memeEnt(x, y)) === i)})
      : c;
  }
  // « la pharmacie », « une pizza » : ces magasins-là quand leur nom le dit, sinon tout le poste
  function precis(c, q, tous) {
    if (!c || !c.ents || !(c.ents.length || (c.sauf || []).length) || c.sens === 'recu') return c;
    // « je dépense plus en kebab ou en pizza ? » : deux mots d'un même poste se comparent entre eux
    const dite = ' ' + NEO.plat(q || '') + ' ';
    if (
      c.ents.length === 1 &&
      (c.ents[0].aussi || []).length &&
      ((c.m === 'normal' && / (?:plus|moins|autant) .* (?:ou|que|qu) /.test(dite)) ||
        (/^(?:normal|gros|top|pourquoi|depense)$/.test(c.m) && FACE_A_FACE.test(dite) && !/ pourquoi /.test(dite) && !UN_GROS.test(dite)))
    ) {
      const k = precis(Object.assign({}, c, {m: 'comparer', ton: null}), q);
      if (k.ents.filter((x) => x.etroit).length > 1) return k;
    }
    if (!ETROIT_OK.test(c.m || 'depense')) return elargir(c);
    const X = NEO.base(NEO.M),
      deux = / (?:et|ou|plus|que) /.test(dite),
      rien = [],
      lis = (L, hors) =>
        [].concat(
          ...L.map((x) => {
            const W = x.t === 'cat' && x.v.length === 1 && x.mot && !x.etroit && !x.flou ? [x.mot].concat(x.aussi || []) : null;
            if (!W) return [x];
            const N0 = W.filter((w) => !VERBE_SEUL.test(w)),
              N = N0.length ? N0 : W,
              R = N.map((w) => ({w, r: ETROITS.find((y) => y[2] === x.v[0] && y[1].split('|').includes(w))})),
              ok = R.filter((y) => y.r),
              f = N.find((w) => FLOUS.has(w));
            if (!ok.length || (ok.length < R.length && deux)) return [f && !hors ? Object.assign({}, x, {flou: ditDe(c, f)}) : x];
            const S = ok.filter((y, i) => ok.findIndex((z) => z.r === y.r) === i),
              la = tous ? S : S.filter((y) => X.L.some((l) => l.v < 0 && l.cat === y.r[2] && etroitDe(y.r[0]).test(nomLu(l))));
            if (hors && !la.length) return [x];
            S.forEach((y) => la.includes(y) || rien.push({w: y.w, cat: y.r[2]}));
            return la.map((y) => Object.assign({}, x, {mot: y.w, aussi: undefined, nom: y.r[4], etroit: y.r[0]}));
          })
        ),
      E = lis(c.ents, false),
      H = c.sauf && c.sauf.length ? lis(c.sauf, true) : c.sauf,
      c2 = Object.assign({}, c, {ents: E, sauf: H});
    if (!rien.length) return c2;
    if (E.length) return Object.assign(c2, {ignores: (c.ignores || []).concat(rien.map((y) => y.w))});
    // un mot que ta banque n'a jamais écrit : je ne réponds pas par le poste entier
    const W = rien.map((y) => y.w);
    return Object.assign(c2, {
      mots: (c.mots || []).concat(W),
      chose: W.some((w) => X.L.some((l) => aMot(l, w))) ? c.chose : {mots: W, dit: B().etListe(W.map((w) => ditDe(c, w))), cat: rien[0].cat}
    });
  }

  /* Ce que la phrase ajoute, et ce qu'elle croise. « Des courses chez un tel » : l'un dans l'autre, un seul terme.
     « En essence et chez un tel », deux abonnements : deux termes, qui s'additionnent. `face` : on les compare, sans « et » */
  const NOMMES = /^(?:cat|grp|march)$/,
    CHAMP = {cat: 'cat', grp: 'grp', march: 'cle'};
  function termes(E, face) {
    const N = E.filter((x) => NOMMES.test(x.t)),
      autres = E.filter((x) => !NOMMES.test(x.t)),
      joint = (x, i) => i > 0 && !!x.et && x.et === N[i - 1].pos + 1;
    if (N.length < 2 || N.every((x) => x.t === N[0].t) || !(face || N.some(joint))) return [E];
    const G = [[N[0]]];
    N.forEach((x, i) => i && (joint(x, i) && x.t !== N[i - 1].t ? G.push([x]) : G[G.length - 1].push(x)));
    // « l'essence, tel abonnement et tel autre » : une liste, puisque rien n'est jamais les deux à la fois
    const L = NEO.base(NEO.M).L,
      croise = (g) =>
        L.some((o) => Array.from(new Set(g.map((x) => x.t))).every((t) => g.some((x) => x.t === t && x.v.includes(o[CHAMP[t]]))));
    return G.flatMap((g) => (g.every((x) => x.t === g[0].t) || croise(g) ? [g] : g.map((x) => [x]))).map((g) => g.concat(autres));
  }
  // chaque chose nommée, à part : pour dire ce que chacune pèse
  const chacune = (c) => {
    const autres = c.ents.filter((x) => !NOMMES.test(x.t)),
      L = termes(c.ents.filter((x) => NOMMES.test(x.t))).flatMap((g) => (g.every((x) => x.t === g[0].t) ? g.map((x) => [x]) : [g]));
    return L.length > 1 ? L.map((g) => g.concat(autres)) : [];
  };
  function filtrer(c, per, o) {
    o = o || {};
    const X = NEO.base(NEO.M),
      G = {},
      TT = o.sansEnt || c.ents.length < 2 ? [] : termes(c.ents);
    if (TT.length > 1) {
      const vus = new Set(TT.flatMap((E) => filtrer(Object.assign({}, c, {ents: E}), per, o)));
      return X.L.filter((x) => vus.has(x));
    }
    let L = X.L;
    if (!o.sansEnt)
      c.ents.forEach((x) => {
        const s = (G[x.t] = G[x.t] || new Set());
        x.v.forEach((v) => s.add(v));
      });
    const pm = per && per.mois ? [per.a.slice(0, 7), per.b.slice(0, 7)] : null,
      wd = c.wd ? new Set(c.wd) : null,
      W = c.mots.map((w) => ' ' + w),
      pile = c.prix != null && /^(?:depense|nombre)$/.test(c.m) ? c.prix : null,
      H = c.sauf && SAUF_OK.test(c.m) ? c.sauf : null,
      // le mot précis, poste par poste ; dit aussi en entier, le poste reste entier
      Z = {};
    if (!o.sansEnt) {
      c.ents.forEach((x) => x.etroit && x.v.forEach((v) => (Z[v] = Z[v] || []).push(etroitDe(x.etroit))));
      c.ents.forEach((x) => x.t === 'cat' && !x.etroit && x.v.forEach((v) => delete Z[v]));
    }
    return L.filter((x) => {
      if (
        H &&
        H.some(
          (y) =>
            y.v.includes(x[{cat: 'cat', grp: 'grp', march: 'cle', ville: 'ville', zone: 'zone'}[y.t]]) &&
            (!y.etroit || etroitDe(y.etroit).test(nomLu(x)))
        )
      )
        return false;
      if (
        pm
          ? x.mois < pm[0] || x.mois > pm[1]
          : per && (x.date < per.a || x.date > per.b || (per.seg && !per.seg.some((s) => x.date >= s.a && x.date <= s.b)))
      )
        return false;
      if (x.k === 'epargne_in' || x.k === 'epargne_out') {
        if (!(G.cat && G.cat.has(x.cat)) && !(G.march && G.march.has(x.cle))) return false;
      }
      if (G.cat && !G.cat.has(x.cat)) return false;
      if (Z[x.cat] && !Z[x.cat].some((r) => r.test(nomLu(x)))) return false;
      if (G.grp && !G.grp.has(x.grp)) return false;
      if (G.march && !G.march.has(x.cle)) return false;
      if (G.ville && !G.ville.has(x.ville)) return false;
      if (G.zone && !G.zone.has(x.zone)) return false;
      if (wd && !wd.has(x.wd)) return false;
      const a = Math.abs(x.v);
      if ((c.min != null || c.max != null || pile != null) && c.sens !== 'recu' && x.v > 0) return false;
      if (c.min != null && a < c.min) return false;
      if (c.max != null && a > c.max) return false;
      if (pile != null && Math.abs(a - pile) > 0.005) return false;
      if (
        c.type &&
        (c.type === 'achat' ? x.type === 'virement' || x.type === 'retrait' || x.type === 'frais' || x.k === 'dette' : x.type !== c.type)
      )
        return false;
      if (c.enLigne && !x.enLigne) return false;
      return !W.length || W.every((w) => aMot(x, w));
    });
  }
  const estPers = (c) => (c.ents.length > 0 && c.ents.every(personne)) || (c.type === 'virement' && !c.ents.some((x) => x.t !== 'march'));
  // la valeur d'un groupe : rien de nommé = la dépense du moteur ; un poste, une enseigne, un lieu ou un mot = tout ce qui correspond, remboursements déduits ; une personne = ce que tu lui as envoyé
  function valeur(c, L, recu) {
    const R = NEO.bilan(L);
    if (recu)
      return estPers(c) || c.ents.length
        ? B().r2(
            B().sum(
              L.filter((x) => x.v > 0),
              (x) => x.v
            )
          )
        : R.recu;
    if (estPers(c)) return R.sortie;
    return sansNom(c) ? R.dep : R.tout;
  }
  const compte = (c, L, recu) =>
    recu
      ? L.filter((x) => x.v > 0 && (c.ents.length || x.k === 'revenu')).length
      : sansNom(c)
        ? NEO.bilan(L).nbDep
        : L.filter((x) => x.v < 0).length;
  const montrables = (c, L, recu) =>
    L.filter((x) =>
      recu
        ? x.v > 0 && (c.ents.length || c.mots.length || x.k === 'revenu')
        : sansNom(c)
          ? x.k === 'depense' || x.k === 'rembachat'
          : estPers(c)
            ? x.v < 0
            : true
    )
      .slice()
      .reverse();
  function lesMois(a, z) {
    const b = B(),
      R = [];
    let m = a;
    for (let i = 0; i < 120 && m <= z; i++) {
      R.push(m);
      m = b.nextM(m);
    }
    return R;
  }
  function parMois(c, ms, recu, enNb) {
    const G = {};
    filtrer(c, {a: ms[0] + '-01', b: ms[ms.length - 1] + '-28', mois: true}).forEach((x) => (G[x.mois] = G[x.mois] || []).push(x));
    return ms.map((m) => ({m, v: G[m] ? (enNb ? compte(c, G[m], recu) : valeur(c, G[m], recu)) : 0, nb: G[m] ? compte(c, G[m], recu) : 0}));
  }
  // le dernier jour que ta banque a montré, et le mois qu'elle n'a pas fini de montrer : aujourd'hui et ce mois-ci tant qu'elle parle
  const VU = () => NEO.M.connuLe || NEO.M.today,
    VUM = () => (NEO.M.vieux ? VU().slice(0, 7) : NEO.M.cur),
    // le dernier jour d'une durée quand je compte des jours : une durée en mois va au bout de son mois, et jamais après le dernier jour qui compte
    boutPer = (per) => {
      const m = per.b.slice(0, 7),
        z = per.mois ? m + '-' + String(B().dim(m)).padStart(2, '0') : per.b,
        c = B().jourCompte(NEO.M);
      return z > c ? c : z;
    };
  const reculM = (m, k) => {
      for (let i = 0; i < k; i++) m = B().prevM(m);
      return m;
    },
    mPer = (m) => {
      const b = B();
      return {a: m + '-01', b: m + '-' + p2(b.dim(m)), mois: true, un: true, nom: 'en ' + b.fml(m), futur: m > NEO.M.cur};
    },
    aPer = (y) => ({a: y + '-01-01', b: y + '-12-31', mois: true, an: true, nom: 'en ' + y, futur: false}),
    toutPer = () => ({a: NEO.M.months[0] + '-01', b: NEO.M.today, mois: true, tout: true, nom: 'depuis ' + B().fml(NEO.M.months[0])});
  const der12 = (complets) => {
    const M = NEO.M,
      z = complets ? B().prevM(VUM()) : VUM(),
      a = reculM(z, 11);
    return {
      a: (a < M.months[0] ? M.months[0] : a) + '-01',
      b: z + '-28',
      mois: true,
      glisse: true,
      nom: 'sur les 12 derniers mois' + (complets ? ' complets' : '')
    };
  };
  function graphMois(c, per, recu, enNb) {
    // un mois choisi → ses 12 derniers mois ; une plage → ses mois
    const M = NEO.M,
      un = per && per.a.slice(0, 7) === per.b.slice(0, 7),
      z = !per || per.tout || per.b.slice(0, 7) > VUM() ? VUM() : per.b.slice(0, 7);
    let a = un ? reculM(z, 11) : !per ? reculM(z, 11) : per.a.slice(0, 7);
    if (a < M.months[0]) a = M.months[0];
    const ms = lesMois(a, z),
      S = parMois(c, ms, recu, enNb);
    if (S.filter((x) => x.v).length < 1 || S.length < 2) return null;
    return {
      t: 'mois',
      L: S.map((x) => ({
        m: x.m,
        v: x.v,
        nb: x.nb,
        on: un && x.m === z,
        enCours: x.m === VUM(),
        c: avec(c, {m: enNb ? 'nombre' : recu ? 'recu' : 'depense', per: [mPer(x.m)], sens: recu ? 'recu' : c.sens})
      })),
      nb: !!enNb
    };
  }
  const finPer = (c, per) =>
    per && per.un && per.a.slice(0, 7) === VUM()
      ? ", pour l'instant"
      : per && per.an && per.a.slice(0, 4) === VUM().slice(0, 4)
        ? ", pour l'instant"
        : '';
  const dateDe = (x) =>
    'le ' +
    B().fj(x.date) +
    ' ' +
    x.date.slice(0, 4) +
    (x.mois && x.mois !== x.date.slice(0, 7) ? ' (compté en ' + B().fml(x.mois) + ')' : '');
  const sources = (n, plus) => 'Calculé sur ' + B().plural(n, 'opération') + ', sur ton appareil' + (plus ? '. ' + plus : '') + '.';
  function parDefaut(c, per) {
    if (c.per.length) return c.per[0];
    c.defaut = true;
    c.pus = [per];
    return per;
  }

  const REP = {};
  // une moyenne par mois où le dernier n'est pas fini : c'est dit
  const surMois = (ms) => {
    const z = ms[ms.length - 1],
      t = NEO.M.today;
    return (
      'sur ' +
      ms.length +
      ' mois' +
      (z === t.slice(0, 7) && +t.slice(8, 10) < B().dim(z) ? ', ' + B().MOISL[+z.slice(5) - 1] + ' pas fini' : '')
    );
  };
  // « en novembre et décembre » : le total, puis chaque mois
  function chaqueMois(c, per, recu) {
    const ms = per.mois && !per.seg && !per.tout ? lesMois(per.a.slice(0, 7), per.b.slice(0, 7)).filter((m) => m <= VUM()) : [];
    if (ms.length !== 2 && ms.length !== 3) return '';
    // une paye arrivée avant son mois, et les deux mois sont là : dire où elle est
    const x =
      recu &&
      vide(c) &&
      ms
        .map(
          (m) =>
            B()
              .payesPour(NEO.M, [m])
              .hors.filter((y) => ms.includes(y.mois))[0]
        )
        .filter(Boolean)[0];
    return (
      maj(
        B().etListe(
          ms.map((m) => {
            const v = valeur(c, filtrer(c, mPer(m)), recu);
            return (Math.abs(v) < 0.005 ? 'rien' : P(v)) + ' en ' + B().fml(m).replace(/ \d+$/, '');
          })
        )
      ) +
      (ms[ms.length - 1] === VUM() ? ", pour l'instant" : '') +
      '.' +
      (x ? ' Ta paye arrivée en avance le ' + B().fj(x.o.date) + ' est comptée en ' + B().MOISL[+x.o.mois.slice(5) - 1] + '.' : '')
    );
  }
  /* « du 1er au 29 décembre » compte les jours où tu as payé ; « décembre » compte ce que ta banque a débité en décembre.
     Un achat de fin novembre débité en décembre est dans l'un, pas dans l'autre : quand ça change la somme, je le dis */
  function auBord(c, per) {
    const b = B(),
      m = per.a.slice(0, 7);
    if (per.a.slice(8) !== '01' || per.b.slice(0, 7) !== m) return '';
    const nomM = b.MOISL[+m.slice(5) - 1],
      apres = b.MOISL[+b.nextM(m).slice(5) - 1],
      avant = b.MOISL[+b.prevM(m).slice(5) - 1],
      A = valeur(
        c,
        filtrer(c, mPer(m)).filter((x) => x.date < per.a)
      ),
      Z = valeur(
        c,
        filtrer(c, per).filter((x) => x.mois > m)
      );
    return [
      Math.abs(A) >= 0.5
        ? 'Le mois ' + b.deMois(m) + ', lui, compte aussi ' + P(A) + ' payés fin ' + avant + ' et débités en ' + nomM + '.'
        : '',
      Math.abs(Z) >= 0.5 ? P(Z) + ' payés ces jours-là ont été débités en ' + apres + " : c'est là que le mois les compte." : ''
    ]
      .filter(Boolean)
      .join(' ');
  }
  REP.depense = (c) => {
    const b = B(),
      M = NEO.M,
      categ = c.ents.some((x) => x.t === 'cat' || x.t === 'grp') && !c.ents.some((x) => /march|ville|zone/.test(x.t)),
      per = parDefaut(
        c,
        vide(c) || c.petit || (categ && !c.wd && valeur(c, filtrer(c, mPer(M.cur))) > 0)
          ? mPer(M.cur)
          : (categ || c.wd) && !(c.ents.some((x) => x.etroit) && valeur(c, filtrer(c, der12())) < 0)
            ? der12()
            : toutPer()
      ),
      L = filtrer(c, per),
      v = valeur(c, L),
      n = compte(c, L),
      R = NEO.bilan(L),
      su = sujet(c),
      pers = estPers(c),
      notes = [],
      suites = [];
    let ref = null;
    if (!L.length) {
      const La = filtrer(c, null);
      return {
        gros: 0,
        phrase: 'Aucune dépense ' + su + ' ' + nomPer(per) + '.',
        notes: La.length
          ? [
              (() => {
                const Lb = La.filter((x) => x.date < per.a && x.v < 0),
                  d = Lb[Lb.length - 1];
                return d ? 'La précédente : ' + P(-d.v) + ', ' + e(d.nom) + ', le ' + b.fj(d.date) + ' ' + d.date.slice(0, 4) + '.' : '';
              })()
            ]
          : c.mots.length
            ? [
                "Je n'ai rien trouvé avec ce " +
                  (c.mots.some((w) => / /.test(w)) || c.mots.length > 1 ? 'nom' : 'mot') +
                  ' dans tes ' +
                  nbr(M.ops.length) +
                  ' opérations.'
              ]
            : [],
        vide: !La.length,
        graph: La.length ? graphMois(c, null) : null,
        ops: [],
        suites: La.length ? [['Depuis le début', avec(c, {per: [toutPer()]})]] : [],
        n: 0
      };
    }
    const recus = Math.abs(v) < 0.005 && L.every((x) => x.v > 0 && x.k !== 'rembachat') ? b.sum(L, (x) => x.v) : 0;
    const verbe = pers ? 'envoyé' : 'dépensé',
      // « combien j'ai dépensé hier ? », le jour où tu as payé un voyage : « 0,00 € » aurait l'air faux
      seulsAPart = Math.abs(v) < 0.005 && sansNom(c) && !c.petit && (R.projets || 0) + (R.dettes || 0) > 0.005 && !R.rembourse,
      phrase = recus
        ? 'Aucune dépense ' +
          su +
          ' ' +
          nomPer(per) +
          ' : tu as reçu <b>' +
          P(recus) +
          '</b>' +
          (L.length > 1 ? ', en ' + fois(L.length) : '') +
          '.'
        : v < -0.005
          ? ((sorti, rendu) =>
              sorti > 0.005
                ? 'Tu as ' + verbe + ' <b>' + P(sorti) + '</b> ' + su + ' ' + nomPer(per) + ", et on t'a rendu <b>" + P(rendu) + '</b>.'
                : 'Aucune dépense ' + su + ' ' + nomPer(per) + ", et on t'a rendu <b>" + P(rendu) + '</b>.')(
              b.sum(
                L.filter((x) => x.v < 0),
                (x) => -x.v
              ),
              b.sum(
                L.filter((x) => x.v > 0),
                (x) => x.v
              )
            )
          : seulsAPart
            ? maj(nomPer(per)) +
              ', tu as payé <b>' +
              P((R.projets || 0) + (R.dettes || 0)) +
              '</b> ' +
              (R.projets && R.dettes ? 'de projets et de dettes' : R.projets ? 'pour tes projets' : 'de dettes') +
              ", et rien d'autre."
            : 'Tu as ' + verbe + ' <b>' + P(v) + '</b> ' + su + ' ' + nomPer(per) + (n > 1 ? ', en ' + fois(n) : '') + finPer(c, per) + '.';
    // plusieurs choses nommées : ce que chacune pèse dans la somme
    const C1 = pers ? [] : chacune(c);
    if (C1.length > 1 && C1.length < 6 && v > 0.005) {
      const V = C1.map((E) => {
          const f = avec(c, {ents: E}),
            N = E.filter((x) => NOMMES.test(x.t));
          return {nom: N.length === 1 ? nomEnt(N[0]) : maj(sujet(f)), v: valeur(f, filtrer(f, per))};
        }).sort((x, y) => y.v - x.v),
        double = b.r2(b.sum(V, (x) => x.v) - v) > 0.01;
      notes.push(
        V.map((x) => e(x.nom) + ' : ' + (x.v > 0.005 ? P(x.v) : 'rien')).join(', ') +
          '.' +
          (double ? " Ce qui est dans les deux n'est compté qu'une fois." : '')
      );
    }
    c.ents.forEach((x) => x.note && notes.push(x.note));
    if (c.petit && !per.tout) {
      const La = filtrer(c, der12()),
        va = valeur(c, La);
      if (va > 1 && !(per.mois && per.a <= der12().a))
        notes.push(
          'Sur un an, ces petites sommes font <b>' + P0(va) + '</b> en ' + fois(compte(c, La)) + ', soit ' + P0(va / 12) + ' par mois.'
        );
    }
    // une chose pas finie de payer : ce qui reste dû fait partie de son prix
    if (c.mots.length && per.b >= M.today) {
      const D = b.dues(M).filter((z) => c.mots.every((w) => (' ' + NEO.plat(z.e.objet || '') + ' ').includes(' ' + w.trim() + ' '))),
        t = b.sum(D, (z) => z.v);
      if (D.length)
        notes.push(
          'Il te reste <b>' +
            P(t) +
            '</b> à payer' +
            (D.length === 1
              ? (D[0].e.beneficiaire ? ' à ' + e(D[0].e.beneficiaire) : '') + ', le ' + b.fj(D[0].d) + ' ' + D[0].d.slice(0, 4)
              : ' en ' + fois(D.length)) +
            (v > 0 ? ' : <b>' + P(v + t) + '</b> en tout.' : '.')
        );
    }
    const bord = pers || per.mois || per.jour ? '' : auBord(c, per);
    if (bord) notes.push(bord);
    // « combien je dépense le week-end ? » : un loyer qui tombe un samedi n'est pas un achat de week-end
    if (c.wd && !c.ents.length && !c.mots.length && !c.type) {
      const f = b.r2(
        -b.sum(
          L.filter((x) => (x.k === 'depense' || x.k === 'rembachat') && x.grp === 'Charges fixes'),
          (x) => x.v
        )
      );
      if (f > 0.5)
        notes.push(
          'Dont ' + P(f) + ' de charges fixes, qui tombent le jour choisi par la banque. Tes achats seuls : <b>' + P(b.r2(v - f)) + '</b>.'
        );
    }
    if (seulsAPart) notes.push(R.projets && R.dettes ? aPart(R) : 'Je compte ces sommes à part de ce que tu dépenses pour vivre.');
    else if (sansNom(c) && (R.projets || R.dettes) && !c.petit) notes.push(aPart(R));
    // « combien par carte » compte aussi les projets et les dettes : sans le dire, la somme dépasse celle du mois
    else if (c.type && !c.ents.length && !c.mots.length && (R.projets || R.dettes))
      notes.push(
        'Dont ' +
          [R.projets ? PX(R.projets) + ' de projets' : '', R.dettes ? PX(R.dettes) + ' de dettes rendues' : '']
            .filter(Boolean)
            .join(' et ') +
          ', que je compte à part quand tu demandes ce que tu dépenses.'
      );
    if (c.dont && c.dont.length && !c.ents.length) {
      const f = avec(c, {dont: null, ents: c.dont});
      notes.push('Dont <b>' + P(valeur(f, filtrer(f, per))) + '</b> ' + sujet(f) + '.');
    }
    const parM = v > 0.005 && !seulsAPart ? chaqueMois(c, per) : '';
    if (parM) notes.unshift(parM);
    if (!pers && v > -0.005 && R.rembourse > 0.005) notes.push('Remboursements déjà retirés : ' + P(R.rembourse) + '.');
    // un abonnement payé par carte n'est pas un prélèvement pour ta banque : je le dis, sinon le compte paraît faux
    if (c.type === 'prelevement' && !c.ents.length && !c.mots.length) {
      // les vrais abonnements seulement : un téléphone acheté chez le même marchand n'en est pas un
      const K = (NEO.abos ? NEO.abos(M) : [])
        .map((a) => ({
          nom: a.nom.replace(/, celui du \d+$/, ''),
          // un mois entier se compte par mois de budget, comme le total du dessus
          L: a.L.filter(
            (x) =>
              x.type === 'carte' &&
              x.v < 0 &&
              (per.mois ? x.mois >= per.a.slice(0, 7) && x.mois <= per.b.slice(0, 7) : x.date >= per.a && x.date <= per.b)
          )
        }))
        .filter((a) => a.L.length);
      if (K.length)
        notes.push(
          "Tes abonnements payés par carte n'y sont pas : " +
            b.etListe(
              K.map((a) => e(a.nom)),
              4
            ) +
            ', ' +
            P(b.sum(K, (a) => b.sum(a.L, (x) => -x.v))) +
            ' de plus.'
        );
    }
    if (pers) {
      const r = valeur(c, L, true);
      if (r)
        notes.push(
          "Dans l'autre sens, tu as reçu " + P(r) + ', soit ' + P(Math.abs(v - r)) + (v >= r ? ' envoyés' : ' reçus') + ' de plus.'
        );
      // « qui est … ? » : ce que tu lui dois encore compte autant que le passé
      const D = c.ents.some((x) => x.t === 'march' && x.g) ? dettesDe(c).filter((x) => x.reste > 0.005) : [],
        du = c.ents.length === 1 ? D[0] : null;
      if (!du && D.length)
        notes.push('Tu dois encore rendre ' + b.etListe(D.map((x) => '<b>' + P(x.reste) + '</b> à ' + e(aLui(x.nom)))) + '.');
      if (du)
        notes.push(
          'Tu dois encore lui rendre <b>' +
            P(du.reste) +
            '</b>' +
            (du.prochaines && du.prochaines[0] ? ', prochain versement le ' + b.fj(String(du.prochaines[0].date).slice(0, 10)) : '') +
            '.'
        );
    }
    if (c.wd && !per.jour) {
      let k = 0;
      const z = window.TEMPS.num(boutPer(per));
      for (let j = window.TEMPS.num(per.a < M.months[0] + '-01' ? M.months[0] + '-01' : per.a); j <= z; j++)
        if (c.wd.includes((j + 4) % 7)) k++;
      const t = NEO.bilan(filtrer(avec(c, {wd: null, m: 'depense'}), per)).dep;
      if (k)
        notes.push(
          P(v / (c.wd.length === 2 ? k / 2 : k)) +
            ' par ' +
            (c.wd.length === 2 ? 'week-end' : c.wd.length === 5 ? 'jour de semaine' : JS[c.wd[0]].replace('le ', '')) +
            ' en moyenne' +
            (vide(avec(c, {wd: null})) && t > 0 ? ', ' + Math.round((v / t) * 100) + ' % de tes dépenses' : '') +
            '.'
        );
    }
    if (per.un && !pers) {
      const m = per.a.slice(0, 7),
        med = habitude(c, M, m),
        env =
          m === M.cur && c.ents.length === 1 && c.ents[0].t === 'cat' && c.ents[0].v.length === 1 && !c.ents[0].etroit
            ? NEO.enveloppe(c.ents[0].v[0])
            : null;
      if (env) ref = {v: env, nom: 'enveloppe'};
      if (med >= 10 && (!env || (med > env * 0.5 && med < env * 2))) {
        const d = v / med - 1;
        if (!env) ref = {v: med, nom: 'habituel'};
        notes.push(
          'Ton mois habituel : ' +
            P0(med) +
            (m === VUM()
              ? '. Tu en es à ' +
                (v / med > 3 ? b.dec(v / med) + ' fois ça' : Math.round((v / med) * 100) + ' %') +
                ', au jour ' +
                +VU().slice(8) +
                ' sur ' +
                b.dim(m) +
                '.'
              : v / med > 3
                ? ', soit ' + b.dec(v / med) + ' fois plus.'
                : nul(d)
                  ? ", c'est pareil."
                  : ', soit ' + pcf(d) + '.')
        );
      }
    }
    if (per.an && !pers) {
      const y = +per.a.slice(0, 4),
        cur = y === +VU().slice(0, 4),
        Lp = filtrer(c, aPer(y - 1)),
        vp = cur
          ? valeur(
              c,
              // un achat du 31 décembre débité en janvier compte dans la nouvelle année, l'an dernier comme cette année
              Lp.filter((x) => +x.date.slice(0, 4) < y - 1 || x.date.slice(5) <= VU().slice(5))
            )
          : valeur(c, Lp);
      if (vp > 0.5 && y - 1 + '-01' >= M.months[0])
        notes.push(
          (cur ? 'Au même jour en ' : 'En ') +
            (y - 1) +
            ' : ' +
            P0(vp) +
            (nul(v / vp - 1) ? ", c'est pareil." : ', soit ' + pcf(v / vp - 1) + '.')
        );
    }
    if (per.b >= M.today && !pers)
      c.ents
        .filter((x) => x.t === 'cat')
        .forEach((x) =>
          (M.D.enveloppes || []).forEach((en) => {
            if (en.type === 'fixe' && en.debut && en.debut > M.cur && x.v.includes(en.categorie) && notes.length < 4)
              notes.push(
                'À partir ' + b.deM(en.debut.slice(0, 7)) + " s'ajoute " + e(en.categorie) + ' : <b>' + P(b.n(en.budget)) + '</b> par mois.'
              );
          })
        );
    const cles = [];
    if (n > 1 && v > 0.004) cles.push(['Par paiement', P(v / n), 'en moyenne']);
    const g = L.filter((x) => x.v < 0 && !x.rendu && (vide(c) ? x.k === 'depense' : true)).sort((x, y) => x.v - y.v)[0];
    if (g && n > 1) cles.push(['Le plus gros', P(-g.v), e(g.nom) + ', ' + b.fjs(g.date)]);
    if (!per.un && !per.jour && per.mois) {
      const ms = lesMois(
        per.a.slice(0, 7) < L[0].mois ? L[0].mois : per.a.slice(0, 7),
        per.b.slice(0, 7) > M.cur ? M.cur : per.b.slice(0, 7)
      );
      if (ms.length > 1) {
        cles.push(['Par mois', P0(v / ms.length), surMois(ms)]);
        ref = {v: v / ms.length, nom: 'moyenne'};
      }
    }
    if (!vide(c) && !pers) {
      const t = NEO.bilan(
        filtrer(avec(c, {ents: [], mots: [], min: null, max: null, wd: null, type: null, enLigne: false, prix: null, m: 'depense'}), per)
      )[sansNom(c) ? 'dep' : 'tout'];
      if (t > 0 && v / t < 0.995) cles.push(['Part de tes sorties', Math.round((v / t) * 100) + ' %', nomPer(per)]);
    }
    if (per.un && c.ents.length === 1 && c.ents[0].t === 'cat' && c.ents[0].v.length === 1 && !c.ents[0].etroit) {
      const en = (M.D.enveloppes || []).find((x) => x.categorie === c.ents[0].v[0]);
      if (en && per.a.slice(0, 7) === M.cur) {
        const r = b.n(en.budget) - v;
        cles.push(['Enveloppe', r >= 0 ? 'reste ' + P(r) : P(-r) + ' en trop', 'sur ' + P(b.n(en.budget)), r < 0 ? 'n-alerte' : '']);
      }
    }
    if (c.per.length && !per.tout) suites.push(['Depuis le début', avec(c, {per: [toutPer()]})]);
    if (!per.un) suites.push(['Ce mois-ci', avec(c, {per: [mPer(M.cur)]})]);
    if (!per.an) suites.push(['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(M.cur.slice(0, 4))]})]);
    if (per.an && +per.a.slice(0, 4) - 1 + '-12' >= M.months[0])
      suites.push(['Et en ' + (+per.a.slice(0, 4) - 1) + ' ?', avec(c, {per: [aPer(+per.a.slice(0, 4) - 1)]})]);
    if (plusieurs(c)) suites.push(['Chez qui ?', avec(c, {m: 'top', par: 'march', per: [per]})]);
    if (c.ents.some((x) => /ville|zone|march/.test(x.t)) && !pers)
      suites.push(['Pour quoi ?', avec(c, {m: 'top', par: 'cat', per: [per]})]);
    if (per.un && vide(c)) suites.push(['Pourquoi ?', avec(c, {m: 'pourquoi', per: [per]})]);
    if (!vide(c)) suites.push(['La dernière fois', avec(c, {m: 'dernier', per: []})]);
    const graph = per.jour || (!per.mois && !per.seg && dureeJ(per) <= 62) ? graphJours(c, per) : graphMois(c, per);
    if (graph && graph.t === 'mois' && ref) graph.ref = ref;
    return {gros: v, phrase, notes, cles, graph, ops: montrables(c, L), suites, n: L.length};
  };
  // une habitude demande du recul : une voiture achetée ce mois-ci n'a pas encore de « mois habituel »
  const habitude = (c, M, m) => {
    const V = [],
      med = NEO.habituel(M, m, (k) => {
        const v = valeur(c, filtrer(c, mPer(k)));
        V.push(v);
        return v;
      }),
      R = V.slice(0, 3);
    if (med == null || !c.ents.length) return med;
    return V.filter((v) => v > 0.5).length >= 4 && med * 3 >= B().sum(R, (v) => v) / R.length ? med : null;
  };
  const dureeJ = (p) => (p.seg || [p]).reduce((n, s) => n + window.TEMPS.num(s.b) - window.TEMPS.num(s.a) + 1, 0); // une période en plusieurs séjours ne compte que ses vrais jours
  function graphJours(c, per, recu) {
    const b = B(),
      n = dureeJ(per);
    if (per.seg || n < 2 || n > 62) return null;
    const G = {};
    filtrer(c, per).forEach((x) => (G[x.date] = G[x.date] || []).push(x));
    const L = [];
    for (let k = 0; k < n; k++) {
      const d = b.addDays(per.a, k);
      if (d > VU()) break;
      L.push({d, v: G[d] ? valeur(c, G[d], recu) : 0});
    }
    return L.some((x) => x.v) && L.length > 1 ? {t: 'jours', L} : null;
  }
  // « qui m'a prêté de l'argent ? » : tout ce qu'on t'a prêté, même ce qui n'est pas passé par ton compte
  const quiPrete = (c) => {
    const b = B(),
      D = NEO.M.dettes,
      L = D.list.slice().sort((x, y) => y.total - x.total),
      V = NEO.base(NEO.M).L.filter((x) => x.k === 'pret' && x.v > 0),
      tot = b.r2(b.sum(L, (x) => x.total));
    return {
      gros: tot,
      court: L.length === 1 ? aLui(L[0].nom) : b.plural(L.length, 'personne', 'personnes'),
      phrase: maj(b.etListe(L.map((x) => '<b>' + e(aLui(x.nom)) + '</b>, ' + P(x.total)))) + '.',
      notes: [
        D.reste > 0
          ? (D.rendu > 0 ? 'Tu as déjà rendu ' + P(D.rendu) + ' : il te reste ' : 'Il te reste ') +
            P(D.reste) +
            ' à rendre' +
            (D.rendu > 0 ? '' : ", rien n'est encore rendu") +
            '.'
          : 'Tout est rendu.',
        V.length
          ? 'Sur ton compte, ' +
            (V.length > 1
              ? "j'en vois " + V.length + ' arriver, ' + P(b.sum(V, (x) => x.v)) + ' en tout.'
              : "j'en vois un arriver : " + P(V[0].v) + ', le ' + b.fj(V[0].date) + ' ' + V[0].date.slice(0, 4) + '.')
          : ''
      ],
      ops: V.slice().reverse(),
      opsVu: V.length || 6,
      n: L.length,
      suites: [
        ['Ce que je dois', avec(c, {m: 'dettes', qui: null, per: [], sens: null})],
        D.rendu > 0 ? ["Combien j'ai déjà rendu ?", avec(c, {m: 'dettes', qui: null, per: [], sens: null, rendu: 1, noms: []})] : null,
        ["Qui d'autre m'envoie de l'argent ?", avec(c, {qui: 'tous', per: []})]
      ].filter(Boolean)
    };
  };
  // qui t'envoie de l'argent : un nom par personne, le prêt et l'argent rendu dits à part
  const quiDonne = (c) => {
    if (c.qui === 'pret' && !c.per.length && NEO.M.dettes && NEO.M.dettes.list.length) return quiPrete(c);
    const b = B(),
      M = NEO.M,
      dit = c.per.length > 0,
      per = dit
        ? parDefaut(c, toutPer())
        : c.qui === 'tous'
          ? {a: b.addDays(M.connuLe, -91), b: M.today, nom: 'sur les 3 derniers mois'}
          : toutPer(),
      paye = (x) => x.k === 'revenu' && (x.cat === 'Revenus' || x.cat === 'Salaire'),
      sorte = {paye, pret: (x) => x.k === 'pret', rendu: (x) => x.k === 'rembachat', tous: (x) => /^(?:revenu|pret|rembachat)$/.test(x.k)}[
        c.qui
      ],
      T = NEO.base(M).L.filter((x) => x.v > 0 && sorte(x)),
      L = T.filter((x) => x.date >= per.a && x.date <= per.b),
      maman = plat(b.PERSO.proche).toUpperCase(),
      nomDe = (x) => (paye(x) && b.PERSO.employeur ? b.PERSO.employeur : x.cle === maman ? b.PERSO.proche : x.nom),
      G = [];
    L.forEach((x) => {
      const nom = nomDe(x);
      let g = G.find((y) => y.nom === nom);
      if (!g) G.push((g = {nom, v: 0, n: 0, pret: 0, rendu: 0, cle: x.cle}));
      g.v = b.r2(g.v + x.v);
      g.n++;
      if (x.k === 'pret') g.pret = b.r2(g.pret + x.v);
      if (x.k === 'rembachat') g.rendu = b.r2(g.rendu + x.v);
    });
    G.sort((x, y) => y.v - x.v);
    const der = T[T.length - 1],
      // ce qui te revient d'un magasin est un remboursement ; un prêt, il faudra le rendre
      quoi = (g) =>
        g.pret
          ? g.pret === g.v
            ? ', un prêt à rendre'
            : ', dont ' + P(g.pret) + ' prêtés'
          : g.rendu === g.v && c.qui === 'tous'
            ? ", de l'argent rendu"
            : '',
      V =
        !per.tout && per.b >= M.today && !M.aveugle && c.qui !== 'pret' && c.qui !== 'rendu'
          ? payesDans(dit ? per : {a: M.today, b: M.payDate})
          : [],
      seul = c.qui === 'paye' && G.length === 1,
      autres = b.r2(
        b.sum(
          NEO.base(M).L.filter((x) => x.k === 'epargne_in' && x.v > 0 && x.date >= per.a && x.date <= per.b),
          (x) => x.v
        )
      );
    return {
      gros: G.length ? b.r2(b.sum(G, (g) => g.v)) : null,
      court: G.length ? maj(G[0].nom) : 'personne',
      phrase: !G.length
        ? '<b>Personne</b> ' + (M.aveugle && per.b > M.connuLe ? 'que je connaisse, ' : '') + nomPer(per) + finPer(c, per) + '.'
        : seul && !dit
          ? '<b>' + e(G[0].nom) + '</b> te verse ta paye. La dernière : <b>' + P(der.v) + '</b>, le ' + b.fj(der.date) + '.'
          : maj(nomPer(per)) +
            ' : ' +
            G.slice(0, 5)
              .map((g) => '<b>' + e(g.nom) + '</b>, ' + P(g.v) + (g.n > 1 ? ' en ' + fois(g.n) : '') + quoi(g))
              .join(' ; ') +
            '.',
      notes: [
        !G.length && der
          ? 'La dernière fois : ' + e(nomDe(der)) + ', ' + P(der.v) + ', le ' + b.fj(der.date) + ' ' + der.date.slice(0, 4) + '.'
          : '',
        V.length ? 'À venir : ta paye de ' + P(V[0].v) + ', le ' + b.fjj(V[0].d) + ' au plus tard.' : '',
        c.qui === 'tous' && autres > 0.5
          ? P(autres) + " sont aussi venus de tes autres comptes : ce n'est pas quelqu'un qui te les donne."
          : '',
        M.aideFinie && G.some((g) => g.cle === maman && g.v > g.pret)
          ? "L'aide " + e(b.deN(b.PERSO.proche)) + ' est finie depuis que tu as ton salaire.'
          : '',
        G.length > 5 ? 'Et ' + (G.length - 5) + ' autres, dans la liste.' : ''
      ].filter(Boolean),
      ops: L.slice().reverse(),
      n: L.length,
      suites: [
        c.qui !== 'tous'
          ? ["Qui d'autre m'envoie de l'argent ?", avec(c, {qui: 'tous', per: []})]
          : ['Et ma paye ?', avec(c, {m: 'paye', qui: null, per: [], sens: null})],
        dit ? ['Depuis le début', avec(c, {per: [toutPer()]})] : ['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(+M.cur.slice(0, 4))]})],
        c.qui === 'pret' || G.some((g) => g.pret) ? ['Ce que je dois', avec(c, {m: 'dettes', qui: null, per: [], sens: null})] : null
      ].filter(Boolean)
    };
  };
  // « est-ce qu'on m'a remboursé 20 € ? » : cette somme-là, est-elle arrivée, et quand
  function recuPile(c) {
    const b = B(),
      M = NEO.M,
      per = parDefaut(c, toutPer()),
      // « 1 200 € » pour un virement de 1 200,40 € : une somme ronde se dit sans ses centimes
      marge = c.prix % 1 ? 0.005 : 0.995,
      A = filtrer(c, per).filter((x) => x.v > 0),
      L = A.filter((x) => Math.abs(x.v - c.prix) < marge),
      d = L[L.length - 1],
      qui = c.ents.length || c.mots.length || horsDit(c) ? ' ' + sujet(c, true) : '',
      quand = per.tout ? '' : ' ' + nomPer(per),
      an = (x) => jourAn(x.date);
    // la plus proche en dessous ou au-dessus, pour qui se souvient mal de la somme
    const pres = d ? null : A.reduce((x, y) => (x && Math.abs(x.v - c.prix) <= Math.abs(y.v - c.prix) ? x : y), null);
    return {
      gros: d ? d.v : 0,
      court: d ? 'Oui' : 'Non',
      phrase: d
        ? (/ qui /.test(c.s0 || '') ? '<b>' + e(d.nom) + '</b> : ' : '<b>Oui</b>, ') +
          P(d.v) +
          ' reçus' +
          qui +
          ' ' +
          an(d) +
          (L.length > 1 ? '. En tout, ' + fois(L.length) + quand : '') +
          '.'
        : '<b>Non</b>, je ne vois pas ' + P(c.prix) + ' reçus' + qui + quand + '.',
      notes: [
        d && !qui && !/ qui /.test(c.s0 || '') ? 'Libellé : ' + e(d.nom) + '.' : '',
        pres && Math.abs(pres.v - c.prix) <= c.prix * 0.3
          ? 'La somme la plus proche : ' + P(pres.v) + ', ' + an(pres) + ' (' + e(pres.nom) + ').'
          : '',
        !d && M.aveugle ? "Ta banque ne m'a rien donné de neuf depuis le " + b.fj(M.connuLe) + '.' : ''
      ],
      ops: L.slice().reverse(),
      suites: [
        [qui ? "Tout ce que j'ai reçu" + qui : "Tout ce que j'ai reçu", avec(c, {prix: null, per: [toutPer()], sens: 'recu'})],
        ['En ' + M.cur.slice(0, 4), avec(c, {prix: null, per: [aPer(+M.cur.slice(0, 4))], sens: 'recu'})]
      ],
      n: L.length
    };
  }
  /* Une paye arrivée avant son mois gonfle la période où elle tombe, et manque à celle qu'elle paye : la note qui le dit.
     L : les opérations comptées ; v : leur total ; dans : le début de la phrase, quand « dedans » ne suffit pas */
  // un mois où une paye d'un autre mois est arrivée en plus de la sienne
  const deuxPayes = (g) =>
    B()
      .payesPour(NEO.M, [g.k])
      .hors.some((x) => g.L.some((y) => y.o === x.o));
  function noteAvance(c, per, L, v, dans) {
    const b = B();
    if (!per || per.tout || per.futur) return '';
    const bref = !per.mois && dureeJ(per) < 28;
    if (bref && L.length) return ''; // dans une semaine, une paye est une paye ; rien reçu : elle est peut-être arrivée avant
    const q = b.payesPour(NEO.M, lesMois(per.a.slice(0, 7), per.b.slice(0, 7))),
      h = q.hors.filter((x) => L.some((y) => y.o === x.o)),
      a = (per.mois && vide(c)) || (!c.mots.length && c.ents.length && c.ents.every((x) => x.salaire)) ? q.avance[0] : null;
    if (h.length)
      return (
        (dans || 'Dedans') +
        ', ta paye du ' +
        b.fj(h[0].o.date) +
        ' (' +
        P(h[0].o.montant) +
        ') est arrivée en avance. Sans elle : ' +
        P(b.r2(v - b.sum(h, (x) => x.o.montant))) +
        '.'
      );
    return a
      ? 'Ta paye ' +
          b.deMois(a.mois) +
          ' est arrivée avant : ' +
          P(a.o.montant) +
          ', le ' +
          b.fj(a.o.date) +
          ' ' +
          a.o.date.slice(0, 4) +
          '.'
      : '';
  }
  // « ma paye de janvier », arrivée avant janvier : la voilà, plutôt que « rien reçu en janvier »
  function payeAvant(c) {
    const b = B(),
      p = c.per[0],
      m = p && p.mois && p.a.slice(0, 7) === p.b.slice(0, 7) ? p.a.slice(0, 7) : null,
      seule = c.ents.length === 1 && c.ents[0].salaire && !c.mots.length && c.prix == null && c.min == null && c.max == null;
    if (!m || !seule || NEO.M.ops.some((o) => b.estPaye(o) && o.date.slice(0, 7) === m)) return null;
    const x = b.payesPour(NEO.M, [m]).avance[0];
    if (!x) return null;
    const der = NEO.M.ops.filter(b.estPaye).pop() === x.o,
      R = der ? payeBouge(avec(c, {m: 'normal', ton: 'paye', s0: '', per: []})) : {};
    return {
      gros: x.o.montant,
      phrase:
        'Ta paye ' +
        b.deM(m) +
        ' est arrivée en avance, le ' +
        b.fj(x.o.date) +
        ' ' +
        x.o.date.slice(0, 4) +
        ' : <b>' +
        P(x.o.montant) +
        '</b>.',
      notes: [(R.raison || '').replace(/^La dernière/, 'Elle')].filter(Boolean),
      ops: NEO.base(NEO.M).L.filter((y) => y.o === x.o),
      suites: [
        ['Mes payes en ' + x.o.date.slice(0, 4), avec(c, {s0: ' salaires ', per: [aPer(x.o.date.slice(0, 4))]})],
        ['Ma prochaine paye', avec(c, {m: 'paye', s0: '', ents: [], per: [], sens: null})]
      ],
      n: 1
    };
  }
  REP.recu = (c) => {
    if (c.qui) return quiDonne(c);
    if (c.venir) return rienAVenir(c);
    const tot = payeAvant(c);
    if (tot) return tot;
    // « mes payes en 2024 » : chacune, pas seulement leur total
    if (
      c.ents.length === 1 &&
      c.ents[0].salaire &&
      !c.mots.length &&
      c.prix == null &&
      / salaires /.test(c.s0 || '') &&
      !/ (?:combien|totale?|somme|en tout|cumul\w*) /.test(c.s0)
    ) {
      const R = mesPayes(c);
      if (R) return R;
    }
    if (c.prix != null) return recuPile(c);
    const b = B(),
      M = NEO.M,
      per = parDefaut(c, c.ents.length || c.mots.length ? toutPer() : mPer(M.cur)),
      L = filtrer(c, per),
      v = valeur(c, L, true),
      n = compte(c, L, true),
      R = NEO.bilan(L),
      qui = c.ents[0],
      pers = !!qui && estPers(c),
      brut = !qui && (!!c.type || !!c.mots.length), // « mes virements reçus » : tout ce qui est arrivé par là, prêts compris
      notes = [],
      cles = [];
    let phrase;
    if (!v)
      phrase =
        (pers
          ? maj(e(minN(qui.g))) + " ne t'a rien envoyé "
          : "Tu n'as rien reçu " + (qui || brut || horsDit(c) ? sujet(c, true) + ' ' : '')) +
        nomPer(per) +
        '.';
    else if (pers) phrase = maj(e(minN(qui.g))) + " t'a envoyé <b>" + P(v) + '</b> ' + nomPer(per) + (n > 1 ? ', en ' + fois(n) : '') + '.';
    else
      phrase =
        'Tu as ' +
        (qui || brut ? 'reçu' : 'gagné') +
        ' <b>' +
        P(v) +
        '</b> ' +
        (qui || brut || horsDit(c) ? sujet(c, true) + ' ' : '') +
        nomPer(per) +
        finPer(c, per) +
        '.';
    if (!c.ents.length) {
      if (R.salaire)
        cles.push([
          'Salaires',
          P0(R.salaire),
          nbr(L.filter((x) => x.cat === 'Revenus' || x.cat === 'Salaire').length) +
            ' versement' +
            (L.filter((x) => x.cat === 'Revenus' || x.cat === 'Salaire').length > 1 ? 's' : '')
        ]);
      if (R.aides) cles.push(['Aides', P0(R.aides), 'famille, CAF, chèques']);
      if (R.extra) cles.push(['Revenus en plus', P0(R.extra), '']);
      if (R.prets)
        notes.push(
          brut ? 'Dont ' + P(R.prets) + ' prêtés, à rendre.' : 'Plus ' + P(R.prets) + ' prêtés : à rendre, donc pas compté comme gagné.'
        );
      if (R.rembourse && !brut)
        notes.push(P(R.rembourse) + " de remboursements d'achats sont comptés en moins dans tes dépenses, pas ici.");
      if (!per.un && v) {
        const ms = lesMois(
          per.a.slice(0, 7) < M.months[0] ? M.months[0] : per.a.slice(0, 7),
          per.b.slice(0, 7) > M.cur ? M.cur : per.b.slice(0, 7)
        );
        cles.push(['Par mois', P0(v / ms.length), surMois(ms)]);
      }
    } else {
      const env = R.sortie;
      if (pers && env)
        notes.push(
          "Dans l'autre sens, tu as envoyé " + P(env) + ', soit ' + P(Math.abs(v - env)) + (v >= env ? ' reçus' : ' envoyés') + ' de plus.'
        );
      const d = L.filter((x) => x.v > 0).pop(),
        prete = b.sum(
          L.filter((x) => x.k === 'pret' && x.v > 0),
          (x) => x.v
        );
      // « combien … m'a rendu ? » : aucun de ces virements n'est noté comme un remboursement, et on le dit
      if (pers && / m a (?:deja |bien |encore )*(?:rendu|rembourse)/.test(c.s0 || '') && !L.some((x) => x.k === 'rembachat'))
        notes.unshift(
          "Aucun n'est noté comme un remboursement : " +
            (L.length && L.every((x) => x.k === 'revenu' && /^(?:Revenus|Salaire)$/.test(x.cat))
              ? "c'est ta paye."
              : "c'était une aide" + (prete ? ' ou un prêt.' : '.'))
        );
      if (pers && prete) notes.push('Dont ' + P(prete) + ' prêtés, à rendre.');
      if (d)
        notes.push('Le dernier : ' + P(d.v) + ' le ' + b.fj(d.date) + ' ' + d.date.slice(0, 4) + (d.k === 'pret' ? ', un prêt' : '') + '.');
      if (M.aideFinie && qui && qui.v[0] === plat(B().PERSO.proche).toUpperCase())
        notes.push('Cette aide est finie depuis que tu as ton salaire.');
      if (n > 1) cles.push(['En moyenne', P(v / n), 'par versement']);
    }
    if (!per.tout && per.b > M.today && !brut && c.ents.every((x) => x.salaire)) {
      const V = payesDans(per);
      if (V.length)
        notes.push(
          "D'ici la fin " +
            (per.an ? "de l'année" : per.mois ? 'du mois' : 'de cette période') +
            ', il doit encore rentrer ' +
            (V.length > 1
              ? 'environ ' + P0(b.sum(V, (x) => x.v)) + ' de paye, en ' + b.plural(V.length, 'versement')
              : P(V[0].v) + ' de paye') +
            '.'
        );
    }
    const suites = [];
    if (!per.tout) suites.push(['Depuis le début', avec(c, {per: [toutPer()], sens: 'recu'})]);
    [0, 1, 2].forEach((k) => {
      const y = +M.cur.slice(0, 4) - k;
      if (!(per.an && per.a.slice(0, 4) === String(y))) suites.push(['En ' + y, avec(c, {per: [aPer(y)], sens: 'recu'})]);
    });
    const avant = pers ? '' : noteAvance(c, per, L, v);
    if (avant) notes.unshift(avant);
    const parM = v > 0.005 ? chaqueMois(c, per, true) : '';
    if (parM) notes.unshift(parM);
    return {gros: v, phrase, notes, cles, graph: graphMois(c, per, true), ops: montrables(c, L, true), suites, n: L.length};
  };
  REP.nombre = (c) => {
    const b = B(),
      M = NEO.M,
      per = parDefaut(c, toutPer()),
      recu = c.sens === 'recu',
      L = filtrer(c, per),
      n = compte(c, L, recu),
      v = valeur(c, L, recu),
      notes = [],
      J = Array.from(new Set(L.filter((x) => (recu ? x.v > 0 : x.v < 0)).map((x) => x.j))).sort((x, y) => x - y);
    if (J.length > 2) notes.push('En moyenne tous les ' + b.dec((J[J.length - 1] - J[0]) / (J.length - 1)) + ' jours.');
    if (c.ents.some((x) => x.t === 'cat' && x.v[0] === 'Tabac'))
      notes.push('Je compte les passages en caisse : la banque ne dit pas combien de paquets il y avait.');
    return {
      gros: n,
      phrase:
        (n ? '<b>' + (vide(c) ? nbr(n) + (recu ? ' versement' : ' paiement') + (n > 1 ? 's' : '') : fois(n)) + '</b> ' : 'Jamais ') +
        sujet(c, recu) +
        ' ' +
        nomPer(per) +
        (n ? ', pour ' + P(v) + ' en tout' : '') +
        finPer(c, per) +
        '.',
      notes,
      cles:
        n > 1
          ? [
              ['Par fois', P(v / n), 'en moyenne'],
              [
                'Dernière fois',
                b.fjs(J.length ? L[L.length - 1].date : M.today),
                J.length ? NEO.dansJ(J[J.length - 1] - window.TEMPS.num(M.today)) : ''
              ]
            ]
          : [],
      graph: graphMois(c, per, recu, true),
      ops: montrables(c, L, recu),
      suites: [
        ['Combien en euros ?', avec(c, {m: recu ? 'recu' : 'depense', per: [per]})],
        ['Mois par mois', avec(c, {m: 'evolution', per: []})]
      ].concat(
        per.tout
          ? [['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(M.cur.slice(0, 4))]})]]
          : [['Depuis le début', avec(c, {per: [toutPer()]})]]
      ),
      n: L.length
    };
  };
  // ce que prévoient tes enveloppes pour ces postes à partir du mois prochain : une moyenne passée ne dit rien d'une charge qui vient de commencer
  function prevuPour(c) {
    const M = NEO.M,
      b = B(),
      m = b.nextM(M.cur),
      cats = new Set([].concat(...c.ents.map((x) => (x.t === 'cat' ? x.v : ['?']))));
    if (
      !cats.size ||
      c.ents.some((x) => x.etroit) ||
      cats.has('?') ||
      cats.has('Revenus') ||
      c.mots.length ||
      c.wd ||
      c.min != null ||
      c.max != null ||
      c.type ||
      c.enLigne
    )
      return null;
    const L = (M.D.enveloppes || []).filter((x) => cats.has(x.categorie) && b.n(x.budget) > 0 && (!x.debut || x.debut <= m));
    return L.length ? {m, L, v: b.sum(L, (x) => b.n(x.budget)), neuf: L.some((x) => x.debut && x.debut > M.cur)} : null;
  }
  // tout a commencé ce mois-ci : une moyenne, ou un « par an », serait inventé
  function tropTot(c, L, v, n, recu, enN) {
    const b = B(),
      M = NEO.M,
      pv = recu || enN ? null : prevuPour(c),
      d = L.reduce((a, x) => (x.date < a ? x.date : a), L[0].date);
    return {
      gros: v,
      phrase:
        '<b>' +
        (enN ? fois(n) : P(v)) +
        '</b>' +
        (sujet(c, recu) ? ' ' + sujet(c, recu) : '') +
        ' depuis le ' +
        b.fj(d) +
        ' : trop tôt pour une moyenne honnête.' +
        (pv ? ' Ton enveloppe prévoit <b>' + P(pv.v) + '</b> par mois.' : ''),
      notes: ['Je ne vois rien avant le ' + b.fj(d) + ' : il me faut un mois complet, et trois pour en être sûr.'],
      cles: [
        ['Ce mois-ci', enN ? fois(n) : P(v), enN ? '' : fois(n)],
        pv ? ['Ton enveloppe', P0(pv.v), 'par mois'] : null,
        pv ? ['Sur un an', P0(pv.v * 12), 'si tu la tiens'] : null
      ].filter(Boolean),
      ops: montrables(c, L, recu),
      suites: [
        ['Ce mois-ci', avec(c, {m: recu ? 'recu' : 'depense', par: null, per: [mPer(M.cur)]})],
        ['Mes enveloppes', avec(c, {m: 'enveloppe', per: [], ents: [], par: null})]
      ],
      n: L.length
    };
  }
  // une fois l'habitude changée, la moyenne d'un an ne dit plus ce que ça coûte aujourd'hui
  const allure = (c, x, par) => {
    const b = B();
    if (c.ents.length !== 1 || c.ents[0].t !== 'cat' || c.ents[0].etroit || !c.defaut || !/^(?:mois|an)$/.test(par)) return '';
    const V = c.ents[0].v,
      r = b.parMois90(NEO.M, (o) => V.includes(o.cat) && (o.k === 'depense' || o.k === 'rembachat')),
      m = par === 'an' ? x / 12 : x;
    return r > 10 && Math.abs(r - m) > 0.4 * Math.max(r, m)
      ? 'En ce moment, tu es plutôt à ' + P0(r) + ' par mois, soit ' + P0(r * 12) + ' par an.'
      : '';
  };
  // « mon salaire moyen en 2026 ? » : une moyenne de payes, sans compter les mois où tu n'en avais pas
  function payeMoyenne(c) {
    const b = B(),
      M = NEO.M,
      per = c.per[0],
      L = filtrer(avec(c, {sens: 'recu'}), per).filter((x) => x.v > 0 && x.k === 'revenu'),
      // une paye arrivée en avance compte pour le mois suivant : deux payes en décembre restent deux payes
      TOUR = new Map((NEO.fiche ? NEO.fiche.payes() : []).map((x) => [x.o, x.tour])),
      tour = (x) => TOUR.get(x.o) || x.mois,
      ms = Array.from(new Set(L.map(tour)));
    if (c.per.length > 1) return null;
    // aucune paye dans cette période : pas de moyenne à zéro
    if (!L.length)
      return per.b >= M.today && REP.gagne
        ? REP.gagne(avec(c, {m: 'gagne', ents: [], per: [], sens: null}))
        : {
            gros: 0,
            vide: true,
            phrase: 'Aucune paye ' + nomPer(per) + '.',
            ops: [],
            n: 0,
            suites: [['Ma prochaine paye', avec(c, {m: 'paye', ents: [], per: [], sens: null})]]
          };
    const t = b.r2(b.sum(L, (x) => x.v)),
      V = ms.map((k) => {
        const Y = L.filter((x) => tour(x) === k);
        return {m: Y[0].mois, v: b.r2(b.sum(Y, (x) => x.v))};
      }),
      mx = V.slice().sort((x, y) => y.v - x.v)[0],
      debut = String(((M.profil || {}).contrat || {}).debut || '').slice(0, 10),
      d0 = L[0].date,
      // la toute première paye d'un contrat commencé en cours de mois ne couvre que quelques jours
      bout = debut && debut <= d0 && b.diffDays(debut, d0) < 25 && +debut.slice(8) > 3 && V.length > 1 ? V[0] : null,
      net = bout ? b.r2((t - bout.v) / (V.length - 1)) : null;
    return {
      gros: b.r2(t / V.length),
      court: 'par paye',
      phrase:
        '<b>' +
        P(t / V.length) +
        '</b> net par mois de paye ' +
        nomPer(per) +
        ' : ' +
        P(t) +
        ' en ' +
        b.plural(V.length, 'paye', 'payes') +
        '.',
      notes: [
        bout
          ? 'La première, ' +
            P(bout.v) +
            ', ne payait que quelques jours : ton contrat commençait le ' +
            b.fj(debut) +
            '. Sans elle : ' +
            P(net) +
            '.'
          : '',
        V.length > 1 && !bout && V.some((x) => mx.v - x.v > 0.005) ? 'La plus haute : ' + P(mx.v) + ', en ' + b.fml(mx.m) + '.' : ''
      ],
      ops: L.slice().reverse(),
      n: L.length,
      suites: [
        ['Ma prochaine paye', avec(c, {m: 'paye', ents: [], per: [], sens: null})],
        ['Tout ce que je gagne', avec(c, {m: 'gagne', ents: [], per: [], sens: null})]
      ]
    };
  }
  // « combien je paie d'habitude au resto ? » : ce que coûte une fois, pas un mois entier
  function uneFois(c) {
    const b = B(),
      M = NEO.M,
      z = b.addDays(M.connuLe, -365),
      L = filtrer(avec(c, {m: 'depense', per: []}), null).filter((o) => o.v < 0 && o.k === 'depense' && o.date >= z),
      V = L.map((o) => -o.v).sort((x, y) => x - y),
      d = L[L.length - 1];
    if (V.length < 3) return null;
    const med = b.r2(b.median(V)),
      q1 = V[Math.floor(V.length * 0.25)],
      q3 = V[Math.floor(V.length * 0.75)];
    return {
      gros: med,
      phrase: "D'habitude, tu payes <b>" + P(med) + '</b> ' + sujet(c) + ' : le milieu de tes ' + V.length + ' paiements en un an.',
      notes: [
        V.length > 5 && q3 > q1 + 0.005
          ? 'La moitié sont entre ' + P(q1) + ' et ' + P(q3) + '.'
          : 'De ' + P(V[0]) + ' à ' + P(V[V.length - 1]) + '.',
        'Le dernier : ' + P(-d.v) + ', ' + jourAn(d.date) + '.'
      ],
      ops: L.slice().reverse(),
      opsVu: 4,
      suites: [
        ['Et par mois ?', avec(c, {m: 'moyenne', par: 'mois', per: [], une: 0})],
        ['Combien de fois ?', avec(c, {m: 'nombre', per: [], une: 0})]
      ].concat(
        // un repas, une sortie : la question d'après est toujours la même
        !M.aveugle && c.ents.length === 1 && L.every((o) => /^(?:Restauration rapide|Sorties et loisirs)$/.test(o.cat))
          ? [['À ce prix, je peux ?', comprendre('je peux dépenser ' + Math.max(1, Math.round(med)) + ' euros ?', null, {})]]
          : []
      ),
      n: V.length
    };
  }
  REP.moyenne = (c) => {
    if (c.une) {
      const R = uneFois(c);
      if (R) return R;
    }
    if (!c.per.length && (c.par || 'mois') === 'mois' && c.ents.length === 1 && c.ents[0].salaire && !c.mots.length && REP.gagne) {
      // « mon salaire moyen » : les payes de ton contrat, pas celles d'un ancien travail
      const d = String(((NEO.M.profil || {}).contrat || {}).debut || '').slice(0, 10),
        x = d && NEO.fiche ? NEO.fiche.payes().filter((y) => y.d >= d) : [],
        R = x.length > 1 ? payeMoyenne(avec(c, {per: [{a: d, b: NEO.M.today, nom: 'depuis le début de ton contrat'}]})) : null;
      return R || REP.gagne(avec(c, {m: 'gagne', ents: [], per: []}));
    }
    if (c.per.length && (c.par || 'mois') === 'mois' && c.ents.length === 1 && c.ents[0].salaire && !c.mots.length) {
      const R = payeMoyenne(c);
      if (R) return R;
    }
    const b = B(),
      M = NEO.M,
      num = window.TEMPS.num,
      s = c.s0 || '',
      recu = c.sens === 'recu' || (RECU.test(s) && !DEP.test(s)),
      par = c.par || 'mois',
      enN = !!c.enNb,
      prem = (filtrer(c, null)[0] || {}).mois;
    let per = c.per[0] || null;
    if (!per) {
      per = der12(true);
      c.defaut = true;
      if (prem && prem > per.a.slice(0, 7)) per = {a: prem + '-01', b: per.b, mois: true, nom: 'depuis ' + b.fml(prem)};
      if (per.a > per.b) per = mPer(M.cur);
    }
    const L = filtrer(c, per),
      n = compte(c, L, recu),
      z = per.b > VU() ? VU() : per.b,
      a0 = per.a < M.months[0] + '-01' ? M.months[0] + '-01' : per.a,
      fin = per.mois && z.slice(0, 7) < VUM() ? z.slice(0, 7) + '-' + b.dim(z.slice(0, 7)) : z,
      jours = Math.max(
        1,
        per.seg
          ? per.seg.reduce((n, s) => n + Math.max(0, num(s.b < fin ? s.b : fin) - num(s.a > a0 ? s.a : a0) + 1), 0)
          : num(fin) - num(a0) + 1
      ),
      ms = lesMois(a0.slice(0, 7), z.slice(0, 7)),
      S = parMois(c, ms, recu, enN).map((x) => x.v),
      // la moyenne de mois entiers : une paye arrivée en avance n'y compte qu'avec son mois
      q = recu && !enN && vide(c) && per.mois && !per.seg ? b.payesPour(M, ms) : {plus: 0, avance: []},
      v = enN ? n : b.r2(valeur(c, L, recu) + q.plus),
      notes = [q.dit || (q.avance.length ? q.place : '')].filter(Boolean);
    const F = (x) => (enN ? b.dec(x) + ' fois' : P(x)),
      F0 = (x) => (enN ? fois(Math.round(x)) : P0(x));
    // « combien je dépense en moyenne le week-end ? » : un week-end, pas la somme des week-ends d'un mois
    const parWe = !!c.wd && c.wd.length === 2 && !enN && par === 'mois' && !/ (?:par|chaque|au|du|dans le|tous les) mois /.test(s);
    let x, u;
    if (/\b(par fois|panier|ticket moyen|par passage|par paiement|par achat)\b/.test(s)) {
      x = valeur(c, L, recu) / Math.max(1, n);
      u = 'par passage';
    } else if (par === 'jour') {
      x = v / jours;
      u = 'par jour';
    } else if (par === 'semaine') {
      x = (v / jours) * 7;
      u = 'par semaine';
    } else if (par === 'an') {
      x = (v / jours) * 365.25;
      u = 'par an';
    } else if (parWe) {
      x = (v / jours) * 7;
      u = 'par week-end';
    } else if (per.seg) {
      x = ((v / jours) * 365.25) / 12;
      u = 'par mois';
    } else {
      x = v / ms.length;
      u = 'par mois';
      if (S.length > 3) {
        const mx = Math.max(...S);
        notes.push(
          (b.median(S) < 0.5
            ? 'Un mois sur deux, rien. Le plus haut : '
            : 'Un mois sur deux est à ' + F0(b.median(S)) + ' ou moins. Le plus haut : ') +
            F0(mx) +
            ', en ' +
            b.fml(ms[S.indexOf(mx)]) +
            (recu && vide(c) && M.ops.filter((o) => b.estPaye(o) && o.mois === ms[S.indexOf(mx)]).length > 1 ? ', avec deux payes' : '') +
            '.'
        );
      }
    }
    const ab =
      !enN && c.ents.length === 1 && c.ents[0].t === 'cat' && c.ents[0].v.length === 1 && !c.ents[0].etroit
        ? M.fixes.filter((r) => r.cat === c.ents[0].v[0])
        : [];
    if (ab.length && c.defaut) {
      const pm = b.sum(ab, (r) => r.montant);
      if (par === 'an') {
        x = pm * 12;
        u = "par an, au prix d'aujourd'hui,";
      }
      notes.push('Prix actuel : ' + P(pm) + ' par mois, soit ' + P0(pm * 12) + ' par an.');
    }
    if (ms[ms.length - 1] === VUM() && par === 'mois' && ms.length > 1)
      notes.push("Le mois en cours n'est pas fini : il tire la moyenne vers le bas.");
    if (vide(c) && !recu && !enN) notes.push('Hors projets et dettes rendues.');
    if (recu && M.aideFinie && c.ents.some((x) => x.t === 'march' && x.v && x.v[0] === NEO.plat(b.PERSO.proche).toUpperCase().trim()))
      notes.push('Cette aide est finie depuis que tu as ton salaire.');
    if (!recu && !enN && !ab.length && !parWe) notes.unshift(allure(c, x, par));
    // la moyenne d'un mois ne dit pas le prix d'une fois
    const us =
      !recu &&
      !enN &&
      c.defaut &&
      c.ents.length === 1 &&
      !c.mots.length &&
      !ab.length &&
      !/ (?:par fois|panier|ticket moyen|par passage|par paiement|par achat) /.test(s)
        ? uneFois(c)
        : null;
    if (us) notes.push('Un paiement ordinaire : ' + P(us.gros) + '.');
    if (c.defaut && prem === M.cur && !vide(c) && L.length) return tropTot(c, L, v, n, recu, enN);
    const pv = c.defaut && !recu && !enN && (u === 'par mois' || u === 'par an') ? prevuPour(c) : null,
      fx = u === 'par an' ? 12 : 1,
      vt = (M.D.profil && M.D.profil[0] && M.D.profil[0].voiture) || {};
    const ecart = pv ? Math.abs(pv.v * fx - x) / Math.max(pv.v * fx, x, 0.01) : 0,
      loin = ecart > 0.4,
      recente =
        ecart > 0.12 && vt.achetee_le > per.a && pv.L.some((y) => /voiture|auto|essence/i.test(y.categorie))
          ? 'Ta voiture date du ' + b.fj(vt.achetee_le) + " : les mois d'avant ne la comptent pas."
          : '';
    // une charge qui commence, une voiture toute neuve pour toi : ce qui compte, c'est le mois qui vient, charges et achats
    if ((loin && pv.neuf) || recente) {
      const r = vivreDe(avec(c, {m: 'vivre', per: []}));
      if (r && r.gros > 0)
        return Object.assign(r, {
          phrase: pv.neuf ? r.phrase.replace(/\.$/, '') + ', à partir ' + b.deM(pv.m) + '.' : r.phrase,
          notes: ["Sur les 12 derniers mois complets, c'était " + P(x) + ' ' + u + (fx > 1 ? '. ' : ' en moyenne. ') + recente].concat(
            r.notes
          ),
          graph: graphMois(c, per, recu, enN),
          ops: montrables(c, L, recu),
          n: Math.max(1, L.length),
          suites: [
            ['Mois par mois', avec(c, {m: 'evolution', per: []})],
            ['Ce mois-ci', avec(c, {m: 'depense', par: null, per: [mPer(M.cur)]})]
          ]
        });
    }
    // une enveloppe est un but, pas une mesure : elle ne passe devant la moyenne que si une charge n'a pas encore commencé
    if (loin && !pv.neuf)
      notes.unshift(
        recente,
        'Ton enveloppe : ' +
          P(pv.v) +
          ' par mois.' +
          (() => {
            const v0 = valeur(c, filtrer(c, mPer(M.cur)));
            return v0 > pv.v * 1.02 ? ' Ce mois-ci, tu en es déjà à ' + P(v0) + '.' : '';
          })()
      );
    if (loin && pv.neuf) {
      const plus = pv.L.map((y) => ({y, v: valeur(c, filtrer(avec(c, {ents: [{t: 'cat', v: [y.categorie]}]}), mPer(M.cur)))})).filter(
        (z) => z.v > b.n(z.y.budget) * 1.02
      );
      notes.unshift(
        "Sur les 12 derniers mois complets, c'était " + P(x) + ' ' + u + (fx > 1 ? '. ' : ' en moyenne. ') + recente,
        plus.length
          ? "C'est si tu tiens tes enveloppes. Ce mois-ci : " +
              plus.map((z) => e(z.y.categorie) + ' déjà à ' + P(z.v) + ' pour ' + P(b.n(z.y.budget)) + ' prévus').join(', ') +
              '.'
          : ''
      );
      return {
        gros: pv.v * fx,
        phrase:
          'Compte <b>' +
          (fx > 1 ? P0(pv.v * fx) : P(pv.v)) +
          '</b> ' +
          u +
          ' ' +
          sujet(c) +
          ' à partir ' +
          b.deM(pv.m) +
          (fx > 1 ? ', soit ' + P(pv.v) + ' par mois' : '') +
          '.',
        notes,
        cles:
          pv.L.length > 1
            ? pv.L.slice(0, 3)
                .map((y) => [e(y.categorie.replace(/ \([^)]*\)/, '')), P0(b.n(y.budget)), 'par mois'])
                .concat([['Par an', P0(pv.v * 12), '']])
            : [
                ['Par an', P0(pv.v * 12), 'à ce rythme'],
                ["Jusqu'ici", P(x / fx), 'par mois en moyenne']
              ],
        graph: graphMois(c, per, recu, enN),
        ops: montrables(c, L, recu),
        suites: [
          ['Mois par mois', avec(c, {m: 'evolution', per: []})],
          ['Ce mois-ci', avec(c, {m: 'depense', par: null, per: [mPer(M.cur)]})]
        ],
        n: L.length,
        source: 'Ce que prévoient tes enveloppes, comparé à ' + b.plural(L.length, 'opération') + '.'
      };
    }
    return {
      gros: x,
      phrase:
        (/aujourd/.test(u) ? '' : 'En moyenne ') +
        '<b>' +
        F(x) +
        '</b> ' +
        u +
        (sujet(c, recu) ? (' ' + sujet(c, recu)).replace(parWe ? / le week-end$/ : /^$/, '') : '') +
        ' ' +
        nomPer(per) +
        '.',
      notes,
      cles: [
        ['Total', F0(v), nomPer(per)],
        ['Par an', F0((v / jours) * 365.25), 'à ce rythme'],
        enN ? ['À chaque fois', P(valeur(c, L, recu) / Math.max(1, n)), 'en moyenne'] : ['Par jour', P(v / jours), '']
      ],
      graph: graphMois(c, per, recu, enN),
      ops: montrables(c, L, recu),
      suites: [
        ['Mois par mois', avec(c, {m: 'evolution', per: []})],
        ['Les plus gros', avec(c, {m: 'gros', per: [per]})],
        enN
          ? ['En euros', avec(c, {enNb: false, per: [per]})]
          : plusieurs(c)
            ? ['Chez qui ?', avec(c, {m: 'top', par: 'march', per: [per]})]
            : null
      ].filter(Boolean),
      n: L.length
    };
  };
  REP.gros = (c) => {
    const b = B(),
      M = NEO.M,
      recu = c.sens === 'recu' || (RECU.test(c.s0 || '') && !DEP.test(c.s0 || '')),
      per = parDefaut(c, toutPer()),
      L0 = filtrer(c, per)
        .filter((x) => (recu ? x.v > 0 : x.v < 0))
        .sort((x, y) => Math.abs(y.v) - Math.abs(x.v) || (x.date < y.date ? 1 : -1)),
      gardes = L0.filter((x) => !x.rendu),
      L = gardes.length ? gardes : L0, // un achat rendu n'est le plus gros que s'il n'y en a pas d'autre
      k = c.n || 5,
      T = L.slice(0, k);
    if (!T.length)
      return {
        gros: 0,
        phrase: 'Aucun paiement ' + sujet(c) + ' ' + nomPer(per) + '.',
        ops: [],
        n: 0,
        suites: [['Depuis le début', avec(c, {per: [toutPer()]})]]
      };
    const g = T[0],
      s = b.sum(T, (x) => Math.abs(x.v)),
      t = b.sum(L, (x) => Math.abs(x.v)),
      r = L0[0].rendu && (L0[0] === g || L0[0].v < g.v - 0.004) ? L0[0] : null; // plus gros encore, mais rendu : dit, jamais caché
    return {
      gros: Math.abs(g.v),
      phrase:
        'Ton plus gros ' +
        (recu ? 'versement reçu ' : c.type === 'achat' ? 'achat ' : 'paiement ') +
        (c.type === 'achat' ? sujet(avec(c, {type: null})) : sujet(c, recu)) +
        ' ' +
        nomPer(per) +
        ' : <b>' +
        P(Math.abs(g.v)) +
        '</b>, ' +
        e(g.nom) +
        ', ' +
        dateDe(g) +
        '.',
      notes: [
        T.length > 1 ? 'Les ' + T.length + ' plus gros font ' + P0(s) + ', soit ' + Math.round((s / t) * 100) + ' % du total.' : '',
        !r
          ? ''
          : r === g
            ? "On t'a rendu cette somme " + (r.rendu === r.date ? 'le jour même' : 'le ' + b.fj(r.rendu)) + '.'
            : 'Je ne compte pas ' +
              P(-r.v) +
              ' chez ' +
              e(r.nom) +
              ', ' +
              dateDe(r) +
              ' : on te les a rendus ' +
              (r.rendu === r.date ? 'le jour même' : 'le ' + b.fj(r.rendu)) +
              '.'
      ].filter(Boolean),
      ops: L,
      opsVu: k,
      trie: true,
      suites: [
        ['Les 10 plus gros', avec(c, {n: 10, per: [per]})],
        ['Ce mois-ci', avec(c, {per: [mPer(M.cur)]})],
        per.tout ? ['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(M.cur.slice(0, 4))]})] : ['Depuis le début', avec(c, {per: [toutPer()]})]
      ],
      n: L.length
    };
  };
  REP.dernier = (c) => {
    const b = B(),
      M = NEO.M,
      recu = c.sens === 'recu',
      per = c.per[0] || null;
    let L = filtrer(c, per).filter((x) => (recu ? x.v > 0 : c.depSeul ? x.v < 0 : vide(c) || (c.plu && c.type) ? true : x.v < 0));
    if (!L.length) L = filtrer(c, per);
    if (!L.length)
      return {
        gros: 0,
        vide: true,
        phrase: c.ents.some((x) => x.salaire)
          ? 'Aucune paye ' + (per ? nomPer(per) : 'pour le moment') + '.'
          : 'Je ne trouve rien ' + sujet(c) + (per ? ' ' + nomPer(per) : '') + '.',
        ops: [],
        n: 0,
        suites: []
      };
    const soin =
        c.ents.length === 1 &&
        c.ents[0].t === 'cat' &&
        c.ents[0].v.includes('Santé') &&
        / (?:consultations?|medecins?|docteurs?|toubib|doctolib) /.test(c.s0 || ''),
      Ls = soin
        ? L.filter((x) =>
            / (?:consult\w*|docteur|dr|medecin|doctolib|cabinet) /.test(
              ' ' + NEO.plat(String((x.o || {}).libelle || '') + ' ' + String((x.o || {}).precision || '')) + ' '
            )
          )
        : [];
    if (Ls.length) L = Ls;
    const d = L[L.length - 1],
      j = NEO.dansJ(d.j - window.TEMPS.num(M.today)),
      J = Array.from(new Set(L.map((x) => x.j))).sort((x, y) => x - y),
      ec =
        J.length > 2
          ? b.median(
              J.slice(-13)
                .map((x, k, T) => (k ? x - T[k - 1] : null))
                .filter((x) => x != null)
            )
          : 0,
      sal = c.ents.some((x) => x.salaire),
      deLui = recu && !sal && !vide(c) && d.v > 0, // de l'argent reçu de quelqu'un ou d'un organisme
      liste = (c.plu || c.n > 1) && L.length > 1 ? L.slice(-(c.n || 8)) : null,
      ouV = d.ville && !d.nom.includes(d.ville) ? ' ' + aVille(d.ville) : '';
    if (liste) {
      const so = -b.sum(liste, (x) => Math.min(0, x.v)),
        en = b.sum(liste, (x) => Math.max(0, x.v));
      return {
        gros: recu ? en : so || en,
        phrase:
          (vide(c)
            ? 'Tes ' + liste.length + (recu ? ' derniers versements reçus' : ' dernières ' + (c.depSeul ? 'dépenses' : 'opérations'))
            : 'Les ' + liste.length + ' dernières fois ' + sujet(c, recu)) +
          ', depuis ' +
          dateDe(liste[0]) +
          ' : ' +
          [so ? '<b>' + P(so) + '</b> payés' : '', en ? '<b>' + P(en) + '</b> reçus' : ''].filter(Boolean).join(' et ') +
          '.',
        cles: [
          ['La plus récente', P(Math.abs(d.v)), e(d.nom.split(' — ')[0]) + ', ' + j],
          ['En tout', fois(L.length), 'depuis ' + b.fml(L[0].date.slice(0, 7))]
        ],
        ops: L.slice().reverse(),
        opsVu: liste.length,
        jour: d.date,
        suites: vide(c)
          ? [['Ce mois-ci', avec(c, {m: 'depense', per: [mPer(M.cur)], n: null, plu: 0, depSeul: 0})]]
          : [
              ['Combien en tout ?', avec(c, {m: 'depense', per: [toutPer()], n: null, plu: 0})],
              ['Mois par mois', avec(c, {m: 'evolution', n: null, plu: 0})]
            ],
        n: L.length
      };
    }
    return {
      gros: Math.abs(d.v),
      phrase: sal
        ? (per && per.mois ? 'Ta paye ' + b.deM(d.date.slice(0, 7)) : 'Ta dernière paye') +
          ' : <b>' +
          P(Math.abs(d.v)) +
          '</b>, ' +
          dateDe(d) +
          ' (' +
          j +
          ').'
        : deLui
          ? 'Le dernier ' +
            (estPers(c) ? 'virement ' : 'versement ') +
            sujet(c, true) +
            ' : <b>' +
            P(d.v) +
            '</b>, le ' +
            b.fj(d.date) +
            ' ' +
            d.date.slice(0, 4) +
            ' (' +
            j +
            ').'
          : (vide(c)
              ? recu
                ? 'Ton dernier versement reçu : '
                : c.depSeul
                  ? 'Ta dernière dépense : '
                  : 'Ta dernière opération : '
              : Ls.length
                ? 'Ta dernière consultation payée : '
                : 'La dernière fois ' + sujet(c, recu) + ' : ') +
            '<b>' +
            j +
            '</b>, le ' +
            b.fj(d.date) +
            ' ' +
            d.date.slice(0, 4) +
            '. ' +
            P(Math.abs(d.v)) +
            (c.ents.some((x) => x.t === 'march' && x.v.length === 1) ? '' : ', ' + e(d.nom)) +
            e(ouV) +
            '.',
      notes: sal
        ? [
            'La prochaine : ' +
              P(M.salaireMois(M.payMois)) +
              ', ' +
              (M.payJour ? 'elle ' + M.payDit : M.payAttendue ? 'attendue depuis le ' + b.fj(M.payPrevue) : 'le ' + b.fj(M.payDate)) +
              '.'
          ]
        : deLui && estPers(c)
          ? // l'argent d'un proche n'est pas une habitude : ni rythme, ni « prochaine fois »
            [
              d.k === 'pret' ? "C'est un prêt : il est compté dans ce que tu dois rendre." : '',
              L.length > 1
                ? 'Avant : ' + P(L[L.length - 2].v) + ', le ' + b.fj(L[L.length - 2].date) + ' ' + L[L.length - 2].date.slice(0, 4) + '.'
                : ''
            ].filter(Boolean)
          : ec >= 1.5
            ? [
                // plus vu depuis trois fois son écart : ce n'est plus une habitude
                (b.diffDays(d.date, M.today) > ec * 3 ? "Avant, c'était tous les " : "D'habitude tous les ") +
                  (ec < 10 ? b.dec(ec) : Math.round(ec)) +
                  ' jours.'
              ].concat(
                ec < 120 && ec > 1.5 && !vide(c)
                  ? Ls.length && NEO.contrats && NEO.contrats.prochainRdv()
                    ? ['La prochaine est notée : ' + NEO.contrats.prochainRdv() + '.']
                    : b.addDays(d.date, Math.round(ec)) > M.today && ec < 120
                      ? ['À ce rythme, la prochaine tomberait vers le ' + b.fj(b.addDays(d.date, Math.round(ec))) + '.']
                      : []
                  : []
              )
            : [],
      cles: [
        ['En tout', fois(L.length), 'depuis ' + b.fml(L[0].date.slice(0, 7))],
        vide(c) ? null : ['Total', P0(b.sum(L, (x) => Math.abs(x.v))), ''] // sans sujet, payé et reçu ne s'additionnent pas
      ].filter(Boolean),
      ops: L.slice().reverse(),
      opsVu: c.n || 6,
      jour: d.date,
      suites: vide(c)
        ? [['Ce mois-ci', avec(c, {m: recu ? 'recu' : 'depense', per: [mPer(M.cur)], depSeul: 0})]]
        : [
            ['Combien en tout ?', avec(c, {m: recu ? 'recu' : 'depense', per: [toutPer()]})],
            ['La première fois', avec(c, {m: 'premier'})],
            ['Mois par mois', avec(c, {m: 'evolution'})]
          ],
      n: L.length
    };
  };
  REP.premier = (c) => {
    const b = B(),
      M = NEO.M,
      L = filtrer(c, c.per[0]).filter((x) => (c.sens === 'recu' ? x.v > 0 : vide(c) || x.v < 0));
    if (!L.length) return {gros: 0, vide: true, phrase: 'Je ne trouve rien ' + sujet(c) + '.', ops: [], n: 0, suites: []};
    const d = L[0],
      an = (window.TEMPS.num(M.today) - d.j) / 365.25;
    return {
      gros: Math.abs(d.v),
      phrase:
        (vide(c)
          ? c.sens === 'recu'
            ? 'Ton tout premier versement reçu, dans ce que je connais : '
            : 'Ta toute première opération connue : '
          : 'La première fois ' + sujet(c, c.sens === 'recu') + ' : ') +
        '<b>le ' +
        b.fj(d.date) +
        ' ' +
        d.date.slice(0, 4) +
        '</b>. ' +
        P(Math.abs(d.v)) +
        (c.ents.some((x) => x.t === 'march' && x.v.length === 1) ? '' : ', ' + e(d.nom)) +
        (d.ville && !d.nom.includes(d.ville) ? ' ' + e(aVille(d.ville)) : '') +
        '.',
      notes: [
        an >= 1
          ? 'Il y a ' + b.dec(an) + ' ans. Tes relevés commencent en ' + b.fml(M.months[0]) + '.'
          : 'Il y a ' + b.plural(Math.round(an * 365.25), 'jour') + '.'
      ],
      cles: [
        ['Depuis', fois(L.length), ''],
        ['Total', P0(b.sum(L, (x) => Math.abs(x.v))), '']
      ],
      ops: L,
      opsVu: 5,
      jour: d.date,
      suites: [
        ['La dernière fois', avec(c, {m: 'dernier'})],
        ['Combien en tout ?', avec(c, {m: 'depense', per: [toutPer()]})]
      ],
      n: L.length
    };
  };
  REP.top = (c) => {
    const b = B(),
      M = NEO.M,
      recu = c.sens === 'recu',
      // un mois de quatre jours, ou dont la banque n'a rien dit, n'a pas encore de premier poste
      per = parDefaut(
        c,
        c.par === 'jsem' || c.tri === 'nb' || c.moins || (vide(c) && (+M.today.slice(8) < 5 || VUM() < M.cur))
          ? der12()
          : vide(c)
            ? mPer(M.cur)
            : toutPer()
      ),
      par = c.par || 'cat',
      bas = c.moins && c.tri !== 'nb',
      hebdo = par === 'jsem' && vide(c),
      surPlace = c.tri === 'nb' && !c.enLigne && /^(march|ville|jsem)$/.test(par),
      L0 = filtrer(c, per),
      L = L0.filter((x) => !(surPlace && x.enLigne && L0.some((y) => !y.enLigne && y.v < 0))).filter((x) =>
        recu
          ? x.v > 0
          : hebdo
            ? b.dansLaSemaine(x.k, x.grp)
            : x.k === 'depense' || x.k === 'rembachat' || x.k === 'projet' || (!vide(c) && x.k === 'dette')
      ),
      // un projet se paie une fois : il ne fait pas du mardi un jour cher ; ailleurs, sa part est dite
      proj =
        recu || !vide(c) || par === 'cat'
          ? 0
          : b.r2(
              -b.sum(
                L0.filter((x) => x.k === 'projet'),
                (x) => x.v
              )
            ),
      F =
        {
          cat: (x) => x.cat,
          march: (x) => x.cle,
          ville: (x) => x.ville || (x.enLigne ? 'En ligne' : ''),
          jsem: (x) => x.wd,
          zone: (x) => x.zone
        }[par] || ((x) => x.cat),
      X = NEO.base(M);
    let G = recu
      ? (() => {
          const O = {};
          L.forEach((x) => {
            const k = F(x);
            if (k) (O[k] = O[k] || {cle: k, L: [], v: 0, nb: 0}).L.push(x);
          });
          return Object.values(O)
            .map((g) => {
              g.v = b.r2(b.sum(g.L, (x) => x.v));
              g.nb = g.L.length;
              return g;
            })
            .sort((x, y) => y.v - x.v);
        })()
      : NEO.grouper(L, F);
    G = G.filter((g) => g.v > 0.005);
    const tot = b.sum(G, (g) => g.v);
    if (!G.length)
      return {
        gros: 0,
        phrase: 'Rien ' + sujet(c, recu) + ' ' + nomPer(per) + '.',
        ops: [],
        n: 0,
        suites: [['Depuis le début', avec(c, {per: [toutPer()]})]]
      };
    if (par === 'jsem') {
      const nJ = [0, 0, 0, 0, 0, 0, 0],
        a = window.TEMPS.num(per.a < M.months[0] + '-01' ? M.months[0] + '-01' : per.a),
        z = window.TEMPS.num(boutPer(per));
      for (let j = a; j <= z; j++) nJ[(j + 4) % 7]++;
      G.forEach((g) => {
        g.tot = g.v;
        g.v = b.r2(g.v / Math.max(1, nJ[g.cle]));
      });
      G.sort((x, y) => y.v - x.v);
    }
    // « quel jour je dépense le plus ? » se lit de deux façons : le jour de la semaine, et une journée précise
    const pic = par === 'jsem' && !recu && !bas && c.tri !== 'nb' ? NEO.grouper(L, (x) => x.date).sort((x, y) => y.v - x.v)[0] : null,
      parNb = c.tri === 'nb',
      totN = b.sum(G, (g) => g.nb);
    if (parNb) G.sort((x, y) => y.nb - x.nb || y.v - x.v);
    if (bas) G.reverse();
    const mx = Math.max(...G.map((g) => (parNb ? g.nb : g.v))),
      nom = (g) => (par === 'march' ? (X.marchands[g.cle] || {}).nom || g.cle : par === 'jsem' ? b.JOURSL[g.cle] : g.cle),
      sur = (g) =>
        par === 'cat'
          ? {t: 'cat', v: [g.cle]}
          : par === 'march'
            ? {t: 'march', v: [g.cle], g: X.marchands[g.cle]}
            : par === 'ville' && g.cle !== 'En ligne'
              ? {t: 'ville', v: [g.cle]}
              : null,
      g0 = G[0],
      mot =
        {
          cat: bas ? 'le poste qui te coûte le moins est ' : 'ton premier poste est ',
          march: "c'est ",
          ville: "c'est ",
          jsem: 'ton jour le ' + (bas ? 'moins' : 'plus') + ' cher est le '
        }[par] || '';
    const lieuDe = (g) =>
      e(
        par === 'ville'
          ? g.cle === 'En ligne'
            ? 'en ligne'
            : aVille(g.cle)
          : par === 'march'
            ? 'chez ' + nom(g)
            : par === 'jsem'
              ? 'le ' + nom(g)
              : enCat(g.cle)
      );
    const phrase = parNb
      ? maj(nomPer(per)) +
        ", c'est <b>" +
        lieuDe(g0) +
        '</b> que tu ' +
        (par === 'cat' ? 'paies' : 'vas') +
        ' le plus souvent' +
        (sujet(c, recu) ? ' ' + sujet(c, recu) : '') +
        ' : ' +
        fois(g0.nb) +
        ' sur ' +
        nbr(totN) +
        ', ' +
        Math.round((g0.nb / totN) * 100) +
        ' %.'
      : par === 'jsem'
        ? 'En moyenne, ' + mot + '<b>' + nom(g0) + '</b> : ' + P(g0.v) + ' ' + sujet(c) + ' ' + nomPer(per) + '.'
        : maj(nomPer(per)) +
          ', ' +
          (par === 'cat'
            ? mot + '<b>' + e(nom(g0)) + '</b>'
            : mot +
              '<b>' +
              e(par === 'ville' ? (g0.cle === 'En ligne' ? 'en ligne' : aVille(g0.cle)) : 'chez ' + nom(g0)) +
              '</b> que tu ' +
              (recu ? 'reçois' : 'dépenses') +
              (bas ? ' le moins ' : ' le plus ') +
              sujet(c, recu)) +
          ' : ' +
          P(g0.v) +
          ', ' +
          (bas ? 'en ' + fois(g0.nb) + '.' : Math.round((g0.v / tot) * 100) + ' % du total.');
    const sansV = par === 'ville' ? L.filter((x) => !F(x) && x.v < 0).length : 0,
      k = c.n || 8,
      // le mois en cours peut être celui d'un voyage : sur un an, ce n'est pas la même tête
      an = c.defaut && vide(c) && par === 'cat' && !recu && !parNb && per.un ? der12(true) : null,
      GA = an
        ? NEO.grouper(
            filtrer(c, an).filter((x) => x.k === 'depense' || x.k === 'rembachat'),
            (x) => x.cat
          )
            .filter((g) => g.v > 0.005)
            .slice(0, 3)
        : [];
    return {
      gros: parNb ? g0.nb : g0.v,
      phrase,
      notes: [
        pic ? 'Ta journée la plus chère sur cette période : le ' + b.fjj(pic.cle) + ' ' + pic.cle.slice(0, 4) + ', ' + P(pic.v) + '.' : '',
        sansV
          ? b.plural(sansV, 'paiement') +
            ' sans ville connue (virements, prélèvements) ' +
            (sansV > 1 ? 'ne sont' : "n'est") +
            ' pas dans ce classement.'
          : '',
        proj > 0.5 && !parNb && (hebdo || !bas)
          ? hebdo
            ? 'Tes achats seulement : ni ' + P0(proj) + ' de projets, ni tes prélèvements, qui tombent le jour choisi par la banque.'
            : 'Dont ' + P0(proj) + ' de projets.'
          : hebdo && !recu && !parNb
            ? 'Tes achats seulement : tes prélèvements tombent le jour choisi par la banque.'
            : '',
        surPlace && L0.length > L.length && L0.some((x) => x.enLigne) && !L.some((x) => x.enLigne)
          ? "Les achats en ligne ne comptent pas ici : tu n'y vas pas."
          : '',
        GA.length > 1
          ? 'Sur un an, dans ta vie de tous les jours, ' +
            (GA[0].cle === g0.cle ? "c'est aussi " : "c'est plutôt ") +
            b.etListe(
              GA.map((g, i) => e(b.min1(g.cle.replace(/\s*\(([^)]*)\)/, ' $1'))) + ' (' + P0(g.v / 12) + (i ? ')' : ' par mois)'))
            ) +
            '.'
          : ''
      ].filter(Boolean),
      graph: {
        t: 'rang',
        L: G.slice(0, k).map((g) => {
          const s = sur(g);
          return {
            nom: maj(nom(g)),
            v: g.v,
            nb: g.nb,
            pc: parNb ? g.nb / mx : g.v / mx,
            dit: parNb ? fois(g.nb) : null,
            part: parNb ? g.nb / totN : par === 'jsem' ? null : g.v / tot,
            teinte: par === 'cat' ? (window.HORIZON || {TEINTE: {}}).TEINTE[b.groupOf(g.cle).nom] : null,
            c: s
              ? avec(c, {m: recu ? 'recu' : 'depense', par: null, ents: c.ents.filter((x) => x.t !== s.t).concat([s]), per: [per]})
              : par === 'jsem'
                ? avec(c, {m: 'depense', par: null, wd: [+g.cle], per: [per]})
                : null
          };
        }),
        reste:
          G.length > k
            ? {n: G.length - k, v: b.r2(b.sum(G.slice(k), (g) => g.v)), c: avec(c, {n: Math.min(40, G.length), per: [per]})}
            : null
      },
      ops: [],
      suites: [
        ['cat', 'Par poste'],
        ['march', 'Par enseigne'],
        ['ville', 'Par ville'],
        ['jsem', 'Par jour de la semaine']
      ]
        .filter((x) => x[0] !== par)
        .map((x) => [x[1], avec(c, {par: x[0], per: [per]})])
        .concat(pic ? [['Mes journées les plus chères', avec(c, {m: 'record', par: 'jour', per: [toutPer()], s0: ''})]] : [])
        .concat([[parNb ? 'En euros' : 'En nombre de fois', avec(c, {tri: parNb ? null : 'nb', per: [per]})]])
        .concat(
          per.an || per.tout ? [] : [['Sur un an', avec(c, {per: [der12()]})]],
          per.tout ? [] : [['Depuis le début', avec(c, {per: [toutPer()]})]]
        ),
      n: L.length
    };
  };
  REP.record = (c) => {
    const b = B(),
      M = NEO.M,
      par = c.par || 'mois',
      recu = c.sens === 'recu' || (RECU.test(c.s0 || '') && !DEP.test(c.s0 || '')),
      min = /\b(moins|meilleur|minimum|plus bas|economise)\b/.test(c.s0 || ''),
      per0 = c.per[0] || toutPer(),
      per = par === 'jour' && per0.mois ? Object.assign({}, per0, {mois: false}) : per0, // un jour de novembre est daté de novembre
      L = filtrer(c, per),
      lundi = (d) => b.addDays(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7)),
      F = {mois: (x) => x.mois, an: (x) => x.an, jour: (x) => x.date, sem: (x) => lundi(x.date)}[par],
      O = {};
    L.forEach((x) => (O[F(x)] = O[F(x)] || []).push(x));
    let G = Object.keys(O)
      .map((k) => ({k, v: valeur(c, O[k], recu), L: O[k]}))
      .filter((g) => par !== 'mois' || (g.k !== M.months[0] && (!min || g.k < VUM())))
      .filter((g) => par !== 'an' || g.k !== M.months[0].slice(0, 4))
      // une semaine entamée ne peut pas être la moins chère
      .filter((g) => par !== 'sem' || !min || (b.addDays(g.k, 6) <= VU() && g.k > lundi(M.months[0] + '-31')))
      .sort((x, y) => (min ? x.v - y.v : y.v - x.v));
    if (min) G = G.filter((g) => g.v > 0);
    if (!G.length) return {gros: 0, phrase: 'Pas assez de données ' + sujet(c) + '.', ops: [], n: 0, suites: []};
    const g = G[0],
      nomSem = (k) => {
        const z = b.addDays(k, 6);
        return 'du ' + (k.slice(0, 7) === z.slice(0, 7) ? +k.slice(8) : b.fj(k)) + ' au ' + b.fj(z) + ' ' + z.slice(0, 4);
      },
      nom = (k) => (par === 'mois' ? b.fml(k) : par === 'an' ? k : par === 'sem' ? nomSem(k) : 'le ' + b.fjj(k) + ' ' + k.slice(0, 4)),
      rg = c.rang ? G.findIndex((x) => x.k === c.rang) : -1;
    // « novembre, c'est mon pire mois ? » : sa place parmi tous, et ce que les projets y changent
    if (c.rang) {
      if (rg < 0) return null;
      const x = G[rg],
        ici = x.k === M.cur,
        T = {};
      NEO.base(M).L.forEach((o) => {
        if (o.v && /^(?:depense|rembachat|projet|dette)$/.test(o.k) && O[o.mois]) T[o.mois] = (T[o.mois] || 0) - o.v;
      });
      const tt = T[x.k] || 0,
        pl = Object.keys(T).filter((k) => k !== M.months[0] && T[k] > tt + 0.005).length;
      return {
        gros: x.v,
        court: rg ? 'non' : 'oui',
        phrase:
          (rg ? '<b>Non.</b> ' : '<b>Oui.</b> ') +
          b.min1(nom(x.k)).replace(/^./, (y) => y.toUpperCase()) +
          ' est ' +
          (rg ? 'le ' + (rg + 1) + 'e mois le plus cher' : 'le plus cher') +
          ' sur ' +
          G.length +
          (ici ? ", pour l'instant" : '') +
          ' : ' +
          P(x.v) +
          '.',
        notes: [
          rg ? 'Le premier : ' + nom(g.k) + ', ' + P(g.v) + '.' : G[1] ? 'Ensuite : ' + nom(G[1].k) + ', ' + P(G[1].v) + '.' : '',
          tt > x.v + 0.5
            ? 'Sans les projets ni les dettes rendues. Avec eux, ' + P(tt) + ' : ' + (pl ? 'le ' + (pl + 1) + 'e.' : 'le premier.')
            : 'Projets et dettes rendues à part.'
        ].filter(Boolean),
        graph: (() => {
          const y = graphMois(c, toutPer(), false);
          if (y) y.L.forEach((z) => (z.on = z.m === x.k));
          return y;
        })(),
        ops: montrables(c, x.L, false),
        suites: [
          ['Pourquoi ?', avec(c, {m: 'pourquoi', rang: null, per: [mPer(x.k)]})],
          ['Tous mes mois', avec(c, {rang: null, s0: ''})]
        ],
        n: x.L.length
      };
    }
    const pp =
        par === 'jour'
          ? {a: g.k, b: g.k, jour: true, nom: 'le ' + b.fj(g.k) + ' ' + g.k.slice(0, 4)}
          : par === 'sem'
            ? {a: g.k, b: b.addDays(g.k, 6), nom: nomSem(g.k)}
            : par === 'an'
              ? aPer(g.k)
              : mPer(g.k),
      // les jours à zéro ne sont pas des records : ils se comptent à part
      zero =
        par === 'jour' && min && !recu && vide(c)
          ? REP.sans(avec(c, {m: 'sans', per: c.per})).gros || 0
          : par === 'sem' && min && !recu
            ? (() => {
                // les semaines entières sans une seule dépense, entre la première et la dernière connue
                let k = Object.keys(O).sort()[0],
                  x = 0;
                for (; b.addDays(k, 6) <= VU(); k = b.addDays(k, 7)) if (!O[k]) x++;
                return x;
              })()
            : 0;
    return {
      gros: g.v,
      phrase:
        (zero > 1
          ? '<b>' +
            b.plural(zero, par === 'sem' ? 'semaine' : 'jour') +
            '</b> sans rien dépenser ' +
            nomPer(per) +
            '. Parmi les autres, ' +
            (par === 'sem' ? 'ta semaine la ' : 'ton jour le ')
          : par === 'mois'
            ? 'Ton mois le '
            : par === 'an'
              ? 'Ton année la '
              : par === 'sem'
                ? 'Ta semaine la '
                : 'Ton jour le ') +
        (recu ? (min ? 'plus maigre' : 'plus riche') : (min ? 'moins ' : 'plus ') + (par === 'an' || par === 'sem' ? 'chère' : 'cher')) +
        (sujet(c) ? ' ' + sujet(c, recu) : '') +
        ' : <b>' +
        nom(g.k) +
        '</b>, ' +
        P(g.v) +
        '.',
      notes: (recu && !min ? [noteAvance(c, pp, g.L, g.v, maj(pp.nom))].filter(Boolean) : []).concat(
        G.length > 1
          ? [
              'Ensuite : ' +
                G.slice(1, 4)
                  .map(
                    (x) =>
                      nom(x.k) +
                      ' (' +
                      (x.v < 10 ? P(x.v) : P0(x.v)) +
                      (recu && par === 'mois' && deuxPayes(x) ? ', avec deux payes' : '') +
                      ')'
                  )
                  .join(', ') +
                '.'
            ]
          : [],
        vide(c) && !recu ? ['Hors projets et dettes rendues.'] : []
      ),
      graph:
        par === 'mois'
          ? (() => {
              const x = graphMois(c, toutPer(), recu);
              if (x)
                x.L.forEach((y) => {
                  y.on = y.m === g.k;
                });
              return x;
            })()
          : null,
      ops: montrables(c, g.L, recu),
      jour: par === 'jour' ? g.k : null,
      suites: [['Pourquoi ?', avec(c, {m: 'pourquoi', per: [pp]})]]
        .slice(0, par === 'jour' ? 0 : 1)
        .concat([[min ? 'Le plus cher' : 'Le moins cher', avec(c, {s0: min ? '' : ' moins '})]]),
      n: g.L.length
    };
  };
  // « mes payes » : chacune avec sa date, puis ce qui est attendu
  function mesPayes(c) {
    const b = B(),
      p = c.per[0] && !c.per[0].tout ? c.per[0] : null,
      T0 = filtrer(avec(c, {m: 'recu', sens: 'recu', per: []}), null).filter((x) => x.v > 0.5 && x.k === 'revenu'),
      n = c.n || (/ (?:derniers|dernieres) /.test(c.s0 || '') ? 3 : 0),
      a = reculM(VUM(), 11),
      toutes = / (?:toutes|tous|liste|depuis le debut) /.test(c.s0 || ''),
      L0 = T0.filter((x) =>
        p
          ? p.mois
            ? x.mois >= p.a.slice(0, 7) && x.mois <= p.b.slice(0, 7)
            : x.date >= p.a && x.date <= p.b
          : n || toutes || c.per[0] || x.mois >= a
      ),
      L = n ? L0.slice(-n) : L0;
    if (!L.length) return null;
    const an = (d) => (d.slice(0, 4) === L[L.length - 1].date.slice(0, 4) ? '' : ' ' + d.slice(0, 4)),
      d = L[L.length - 1],
      t = b.r2(b.sum(L, (x) => x.v)),
      nuP = p ? nomPer(p) : c.per[0] || toutes ? 'depuis ' + b.fml(L[0].mois) : 'sur les 12 derniers mois',
      // une année finie ne parle pas de tes prochaines payes
      vieux = d !== T0[T0.length - 1],
      R = vieux ? {} : payeBouge(avec(c, {m: 'normal', ton: 'paye', s0: '', per: []})),
      nb = / (?:combien|nombre) de salaires /.test(c.s0 || ''), // « combien de payes ? » : le nombre d'abord
      parM = {};
    L.forEach((x) => (parM[x.mois] = b.r2((parM[x.mois] || 0) + x.v)));
    const ms = lesMois(L[0].mois, d.mois);
    return {
      gros: L.length > 4 ? b.r2(t / L.length) : d.v,
      court: nb ? b.plural(L.length, 'paye') : null,
      phrase:
        L.length === 1
          ? (n || !p ? 'Ta dernière paye' : 'Une seule paye ' + nuP) +
            ' : <b>' +
            P(d.v) +
            '</b>, le ' +
            b.fj(d.date) +
            ' ' +
            d.date.slice(0, 4) +
            '.'
          : L.length < 5
            ? (nb
                ? '<b>' + L.length + ' payes</b> ' + nuP
                : 'Tes ' + (n ? L.length + ' dernières ' : '') + 'payes' + (p && p.an ? ' ' + nuP : '')) +
              ' : ' +
              b.etListe(
                L.map(
                  (x, k) =>
                    (k === L.length - 1 && !nb ? '<b>' + P(x.v) + '</b>' : P(x.v)) +
                    ' le ' +
                    b.fj(x.date) +
                    (k === L.length - 1 && !(p && p.an) ? ' ' + x.date.slice(0, 4) : an(x.date))
                )
              ) +
              '.'
            : b.plural(L.length, 'paye') +
              ' ' +
              (n ? 'depuis ' + dateDe(L[0]).replace(/^le /, 'le ') : nuP) +
              ' : <b>' +
              P(b.r2(t / L.length)) +
              '</b> en moyenne. La première, ' +
              P(L[0].v) +
              ' le ' +
              b.fj(L[0].date) +
              ' ' +
              L[0].date.slice(0, 4) +
              ' ; la dernière, ' +
              P(d.v) +
              ' le ' +
              b.fj(d.date) +
              ' ' +
              d.date.slice(0, 4) +
              '.',
      notes: [
        L.length > 1 ? 'En tout : ' + P(t) + '.' : '',
        p && p.mois
          ? ((q) => (q.hors.length || q.avance.length ? q.place : ''))(b.payesPour(NEO.M, lesMois(p.a.slice(0, 7), p.b.slice(0, 7))))
          : '',
        R.raison || ''
      ].concat(
        (R.notes || []).filter(
          (x, k) => k !== 1 || L.some((y) => b.prevM(y.mois) === String((NEO.M.profil.contrat || {}).debut || '').slice(0, 7))
        )
      ),
      graph:
        ms.length > 1 && ms.length < 25
          ? {
              t: 'mois',
              L: ms.map((m) => ({
                m,
                v: parM[m] || 0,
                nb: parM[m] ? 1 : 0,
                on: m === d.mois,
                c: avec(c, {m: 'recu', s0: '', sens: 'recu', n: null, per: [mPer(m)]})
              }))
            }
          : null,
      ops: L.slice().reverse(),
      opsVu: 6,
      suites: (vieux ? [['Toutes mes payes', avec(c, {m: 'evolution', s0: '', n: null, per: [toutPer()]})]] : []).concat(
        R.suites || [['Ma prochaine paye', avec(c, {m: 'paye', s0: '', ents: [], per: [], sens: null})]]
      ),
      n: L.length
    };
  }
  REP.evolution = (c) => {
    if (c.ents.length === 1 && c.ents[0].salaire && !c.mots.length) {
      const R = mesPayes(c);
      if (R) return R;
      return REP.recu(avec(c, {m: 'recu', sens: 'recu'}));
    }
    const b = B(),
      M = NEO.M,
      recu = c.sens === 'recu' || (RECU.test(c.s0 || '') && !DEP.test(c.s0 || ''));
    let a = reculM(VUM(), 23);
    const pr = (filtrer(c, null)[0] || {}).mois;
    if (!pr) return {gros: 0, vide: true, phrase: 'Je ne trouve rien ' + sujet(c) + '.', ops: [], n: 0, suites: []};
    if (a < pr) a = pr;
    const per = c.per[0] && !c.per[0].un ? c.per[0] : {a: a + '-01', b: VUM() + '-28', mois: true, nom: 'depuis ' + b.fml(a)},
      ms = lesMois(
        per.a.slice(0, 7) < M.months[0] ? M.months[0] : per.a.slice(0, 7),
        per.b.slice(0, 7) > VUM() ? VUM() : per.b.slice(0, 7)
      ),
      S = parMois(c, ms, recu),
      pl = S.filter((x) => x.m < VUM()),
      r3 = pl.slice(-3),
      av = pl.slice(-9, -3),
      // une paye arrivée en avance ne gonfle pas la moyenne : elle compte avec son mois
      payes = (Q) =>
        recu && vide(c) && Q.length
          ? b.payesPour(
              M,
              Q.map((x) => x.m)
            )
          : {plus: 0, avance: []},
      moyP = (Q) => moy(Q.map((x) => x.v)) + payes(Q).plus / Math.max(1, Q.length),
      x3 = moyP(r3),
      xa = moyP(av),
      now = S.find((x) => x.m === VUM()),
      d = xa > 0.5 ? x3 / xa - 1 : null,
      quoi = sujet(c, recu) || (recu ? 'tes revenus' : 'tes dépenses'),
      // une année ou une plage déjà finie se raconte entière : sa moyenne, d'où elle part, où elle arrive
      fini = !!c.per[0] && !now && S.length > 2,
      bout = (x) => ({m: x.m, v: b.r2(x.v + payes([x]).plus)}),
      p1 = bout(S[0]),
      p9 = bout(S[S.length - 1]),
      q3 = payes(fini ? S : r3),
      paye = q3.dit || (q3.avance.length ? q3.place : ''),
      tot = now ? payes([now]) : {avance: []},
      der = S.filter((x) => Math.abs(x.v) > 0.5).pop(),
      mois = (m) => (fini && per.an ? b.fml(m).replace(/ \d+$/, '') : b.fml(m));
    return {
      gros: fini ? moyP(S) : x3,
      phrase: fini
        ? maj(quoi) +
          ' ' +
          nomPer(per) +
          ' : <b>' +
          P0(moyP(S)) +
          ' par mois</b> en moyenne, de ' +
          P0(p1.v) +
          ' en ' +
          mois(p1.m) +
          ' à ' +
          P0(p9.v) +
          ' en ' +
          mois(p9.m) +
          '.'
        : Math.abs(x3) < 0.5
          ? '<b>Rien</b> ' +
            (sujet(c, recu) || (recu ? 'de reçu' : 'de dépensé')) +
            ' sur les 3 derniers mois complets' +
            (xa > 0.5
              ? ', contre ' + P0(xa) + " par mois sur les 6 mois d'avant."
              : der
                ? '. Le dernier mois où ça a compté : ' + b.fml(der.m) + ', ' + P(der.v) + '.'
                : '.')
          : maj(quoi) +
            ' : <b>' +
            P0(x3) +
            ' par mois</b> sur les 3 derniers mois complets' +
            (d == null
              ? ''
              : ', ' +
                (Math.abs(d) < 0.05
                  ? "comme les 6 mois d'avant"
                  : d > 2
                    ? pcf(d) + " que les 6 mois d'avant"
                    : pcs(d) + " par rapport aux 6 mois d'avant")) +
            '.',
      notes: [
        paye,
        now
          ? (M.vieux ? 'En ' + b.fml(now.m) : 'Ce mois-ci') +
            ", pour l'instant : " +
            (Math.abs(now.v) < 0.005 ? 'rien' : P(now.v)) +
            (tot.hors && tot.hors.length ? ', avec ta paye arrivée en avance le ' + b.fj(tot.hors[0].o.date) : '') +
            '.' +
            (tot.avance.length ? ' Ta paye est arrivée en avance, le ' + b.fj(tot.avance[0].o.date) + '.' : '')
          : ''
      ].filter(Boolean),
      graph: graphMois(c, per, recu),
      ops: [],
      suites: recu
        ? [
            ['Quel mois a rapporté le plus ?', avec(c, {m: 'record', par: 'mois', per: [], sens: 'recu'})],
            ['En moyenne ?', avec(c, {m: 'moyenne', per: [], sens: 'recu'})],
            c.ents.length ? null : ['De qui ?', avec(c, {m: 'recu', qui: 'tous', per: c.per, sens: 'recu'})]
          ].filter(Boolean)
        : [
            ['Quel mois a coûté le plus ?', avec(c, {m: 'record', par: 'mois', per: []})],
            ['En moyenne ?', avec(c, {m: 'moyenne', per: []})],
            plusieurs(c) ? ['Chez qui ?', avec(c, {m: 'top', par: 'march', per: []})] : null
          ].filter(Boolean),
      n: b.sum(S, (x) => x.nb)
    };
  };
  REP.part = (c) => {
    const b = B(),
      M = NEO.M,
      per = parDefaut(c, der12()),
      L = filtrer(c, per),
      v = valeur(c, L),
      nu = avec(c, {ents: [], mots: [], wd: null, min: null, max: null, type: null, enLigne: false}),
      R = NEO.bilan(filtrer(nu, per)),
      t = sansNom(c) ? R.dep : R.tout,
      x = t ? v / t : 0;
    return {
      gros: x,
      phrase: maj(sujet(c) || 'tout') + ' : <b>' + b.dec(x * 100) + ' %</b> de ce qui est sorti ' + nomPer(per) + '.',
      notes: [
        P(v) + ' sur ' + P(t) + (!sansNom(c) && (R.projets || R.dettes) ? ', projets et dettes rendues compris' : '') + '.',
        x > 0.01 ? 'Sur 100 € qui sortent, ' + P0(x * 100) + ' partent là.' : '',
        ...(() => {
          const et = c.ents.length === 1 && c.ents[0].etroit ? avec(c, {ents: [entier(c.ents[0])]}) : null,
            tp = et ? valeur(et, filtrer(et, per)) : 0;
          return tp > v + 0.005
            ? ['Dans le poste « ' + e(et.ents[0].v[0]) + ' » (' + P(tp) + "), c'est <b>" + b.dec((v / tp) * 100) + ' %</b>.']
            : [];
        })()
      ].filter(Boolean),
      graph: graphMois(c, per),
      ops: montrables(c, L),
      suites: [
        ['Tous les postes', avec(nu, {m: 'top', par: 'cat', per: [per]})],
        ['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(M.cur.slice(0, 4))]})]
      ],
      n: L.length
    };
  };
  // deux groupes comparés poste par poste : où se fait la différence. Mêmes opérations que le total, sinon les lignes ne s'additionnent plus
  function ecarts(c, La, Lb) {
    const b = B(),
      sans = sansNom(c),
      G = {};
    const put = (L, k) =>
      L.forEach((x) => {
        if (!(x.k === 'depense' || x.k === 'rembachat' || (x.k === 'projet' && !sans))) return;
        const g = (G[x.cat] = G[x.cat] || {cat: x.cat, a: 0, b: 0});
        g[k] -= x.v;
      });
    put(La, 'a');
    put(Lb, 'b');
    return Object.values(G)
      .map((g) => ({cat: g.cat, a: b.r2(g.a), b: b.r2(g.b), d: b.r2(g.a - g.b)}))
      .filter((g) => Math.abs(g.d) > 0.5)
      .sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  }
  // ce que le total laisse de côté, avec son montant : un voyage payé ce mois-là ne disparaît pas sans un mot
  const horsTotal = (La, Lz, A, Z) => {
    const b = B(),
      dit = (L, p) => {
        const R = NEO.bilan(L),
          T = [R.projets > 0.005 ? P(R.projets) + ' de projets' : '', R.dettes > 0.005 ? P(R.dettes) + ' de dettes rendues' : ''].filter(
            Boolean
          );
        return T.length ? T.join(' et ') + ' ' + nomPer(p) : '';
      },
      T = [dit(La, A), dit(Lz, Z)].filter(Boolean);
    return T.length ? 'À part, hors de ce total : ' + b.etListe(T) + '.' : 'Aucun projet ni dette rendue de chaque côté.';
  };
  const auJour = (L, per, k) => {
    return L.filter((x) => {
      const j = window.TEMPS.num(x.date < per.a ? per.a : x.date) - window.TEMPS.num(per.a);
      return j < k;
    });
  };
  // les mêmes jours de la semaine, huit semaines de suite : une semaine commencée mardi se compare à huit débuts de semaine
  // le mot qui ouvre la réponse : la question dit ce qu'on attend, l'écart dit le reste. Sur tout un budget, dix pour cent se voient
  function verdictDe(ton, v, ref, min, part) {
    const r = ref > 0.5 ? v / ref - 1 : v > 0.5 ? 1 : 0,
      net = Math.abs(v - ref) >= (min == null ? 25 : min) && Math.abs(r) >= (part || 0.1);
    if (ton === 'hausse' || ton === 'baisse') {
      const s = ton === 'hausse' ? r : -r;
      return net ? (s > 0 ? 'Oui.' : "Non, c'est l'inverse.") : s > 0.02 ? 'À peine.' : "Non, c'est stable.";
    }
    return net
      ? r > 0
        ? "C'est plus que d'habitude."
        : (ton === 'grave' ? "Non, c'est même" : "C'est") + " moins que d'habitude."
      : (ton === 'normal' ? "Oui, c'est" : ton === 'grave' ? "Non, c'est" : "C'est") + ' ton niveau habituel.';
  }
  // de l'argent qui rentre peut monter, baisser ou être comme d'habitude ; il n'est jamais « trop »
  const JUGE_RECU = /^(?:hausse|baisse|normal)$/;
  const ouvreSur = (c, v, ref, recu, min, part) =>
    c.ton && (!recu || JUGE_RECU.test(c.ton)) ? '<b>' + verdictDe(c.ton, v, ref, min, part) + '</b> ' : '';
  function commeDhabitude(c, p, recu) {
    const b = B(),
      M = NEO.M,
      num = window.TEMPS.num,
      fin = p.b > VU() ? VU() : p.b,
      n = num(fin) - num(p.a) + 1,
      total = num(p.b) - num(p.a) + 1,
      pas = Math.ceil(total / 7) * 7,
      de = NEO.base(M).L[0].date,
      per = (k) => ({
        a: b.addDays(p.a, -k * pas),
        b: b.addDays(fin, -k * pas),
        nom: 'du ' + b.fj(b.addDays(p.a, -k * pas)) + (n > 1 ? ' au ' + b.fj(b.addDays(fin, -k * pas)) : '')
      }),
      W = [8, 7, 6, 5, 4, 3, 2, 1].map(per).filter((x) => x.a >= de),
      V = W.map((x) => valeur(c, filtrer(c, x), recu)),
      med = b.median(V),
      ici = Object.assign({}, p, {b: fin}),
      cours = p.b >= M.today,
      La = filtrer(c, ici),
      va = valeur(c, La, recu),
      mx = Math.max(va, ...V, 1),
      jl = (iso) => JS[b.wd(iso)].replace('le ', ''),
      quoi = W.length + ' ' + (total === 1 ? jl(p.a) + 's' : pas === 7 ? 'semaines' : 'périodes de ' + total + ' jours');
    return {
      gros: va,
      phrase:
        ouvreSur(c, va, med, recu, Math.max(5, (25 * total) / 30), 0.15) +
        maj(nomPer(p)) +
        ', tu ' +
        (cours ? 'en es à <b>' : 'as ' + (recu ? 'reçu' : 'dépensé') + ' <b>') +
        P(va) +
        '</b>' +
        (sujet(c, recu) ? ' ' + sujet(c, recu) : '') +
        ', contre ' +
        P(med) +
        " d'habitude" +
        (n > 1 && n < 7 ? ' sur les mêmes jours' : '') +
        (med > 0.5 ? parP(va / med - 1) : '') +
        '.',
      notes: [
        "D'habitude = le milieu de tes " + quoi + " d'avant" + (n > 1 && n < 7 ? ', du ' + jl(p.a) + ' au ' + jl(fin) : '') + '.',
        vide(c) && !recu ? 'Hors projets et dettes rendues.' : ''
      ].filter(Boolean),
      graph: {
        t: 'rang',
        L: W.map((x, k) => ({nom: maj(x.nom), v: V[k], pc: V[k] / mx, c: avec(c, {m: recu ? 'recu' : 'depense', per: [x]})})).concat([
          {nom: maj(p.nom), v: va, pc: va / mx, on: true, c: avec(c, {m: recu ? 'recu' : 'depense', per: [p]})}
        ])
      },
      ops: montrables(c, La, recu),
      suites: [
        ["Ce mois-ci par rapport à d'habitude", avec(c, {per: []})],
        ['Mes plus gros paiements', avec(c, {m: 'gros', per: [p]})]
      ],
      n: La.length
    };
  }
  const genre = (t) => (t === 'ville' || t === 'zone' ? 'lieu' : t); // une ville et une région se comparent
  // la sorte de choses nommée deux fois : « mes courses chez l'un ou chez l'autre » compare deux enseignes, pas les courses
  const deuxPareils = (E) => E.map((x) => genre(x.t)).find((g, i, A) => A.indexOf(g) !== i) || null;
  // ce que tu dépenses les jours où tu es quelque part : la somme des tickets d'une ville ne dit rien du coût de la vie là-bas
  function surPlace(x) {
    if (!NEO.sejours || genre(x.t) !== 'lieu') return null;
    const b = B(),
      X = NEO.base(NEO.M),
      Zs = x.t === 'zone' ? x.v : Array.from(new Set(X.L.filter((o) => x.v.includes(o.ville)).map((o) => o.zone))),
      S = NEO.sejours(NEO.M).filter((s) => Zs.includes(s.zone));
    if (!S.length) return null;
    const nj = b.sum(S, (s) => s.jb - s.ja + 1),
      v = -b.sum(
        X.L.filter((o) => (o.k === 'depense' || o.k === 'rembachat') && S.some((s) => o.j >= s.ja && o.j <= s.jb)),
        (o) => o.v
      );
    return {nj, pj: v / nj, nom: S[0].nom};
  }
  // poste par poste, un mois en face des six d'avant ; s'il court encore, tous s'arrêtent au même jour
  function postesFace(c, m0) {
    const b = B(),
      M = NEO.M,
      cours = m0 === VUM(),
      jv = +VU().slice(8),
      ms = lesMois(reculM(m0, 6), b.prevM(m0)).filter((m) => m >= M.months[0]),
      lire = (m) => (cours ? auJour(filtrer(c, mPer(m)), mPer(m), jv) : filtrer(c, mPer(m))),
      cats = {};
    ms.concat([m0]).forEach((x) =>
      lire(x).forEach((o) => {
        if (/^(depense|rembachat)$/.test(o.k)) {
          const g = (cats[o.cat] = cats[o.cat] || {cat: o.cat, H: {}, a: 0});
          if (x === m0) g.a -= o.v;
          else g.H[x] = (g.H[x] || 0) - o.v;
        }
      })
    );
    return {
      ms,
      cours,
      jv,
      med: b.median(ms.map((m) => valeur(c, lire(m)))),
      G: Object.values(cats)
        .map((g) => {
          const h = b.median(ms.map((x) => g.H[x] || 0));
          return {cat: g.cat, a: b.r2(g.a), b: b.r2(h), d: b.r2(g.a - h)};
        })
        .filter((g) => Math.abs(g.d) > 1)
        .sort((x, y) => Math.abs(y.d) - Math.abs(x.d))
    };
  }
  function weekSemaine(c) {
    const b = B(),
      M = NEO.M,
      per = parDefaut(c, der12()),
      f = (wd) => avec(c, {we: null, m: 'depense', wd, per: [per]}),
      a = [per.a, M.months[0] + '-01'].sort()[1],
      z = window.TEMPS.num(boutPer(per)),
      J = [0, 0, 0, 0, 0, 0, 0];
    for (let j = window.TEMPS.num(a); j <= z; j++) J[(j + 4) % 7]++;
    // rien de nommé : tes achats seulement, les prélèvements ne passent jamais le week-end et fausseraient la comparaison
    const lus = (wd) => filtrer(f(wd), per).filter((x) => !vide(c) || b.dansLaSemaine(x.k, x.grp)),
      de = (wd) => {
        const L = lus(wd),
          v = valeur(f(wd), L);
        return {
          L,
          v,
          j: b.r2(
            v /
              Math.max(
                1,
                b.sum(wd, (k) => J[k])
              )
          )
        };
      },
      W = de([6, 0]),
      S = de([1, 2, 3, 4, 5]),
      s = c.s0 || '',
      x = s.indexOf(' week end ') < s.indexOf('semaine') ? W.j - S.j : S.j - W.j, // ce que la question suppose, dans l'ordre où elle le dit
      pres = Math.abs(W.j - S.j) < Math.max(W.j, S.j) * 0.08,
      vrai = / moins /.test(s) ? x < 0 : x > 0,
      T = W.v + S.v,
      R = [1, 2, 3, 4, 5, 6, 0].map((k) => ({k, v: J[k] ? b.r2(valeur(f([k]), lus([k])) / J[k]) : 0})).sort((p, q) => q.v - p.v);
    c.pus = [per];
    return {
      gros: Math.max(W.j, S.j),
      court: P(W.j) + ' contre ' + P(S.j),
      phrase:
        '<b>' +
        (pres
          ? 'Presque pareil.'
          : !/\b(?:plus|moins|autant)\b.*\bqu(?:e|i)? /.test(s)
            ? W.j > S.j === !/ moins /.test(s)
              ? 'Le week-end.'
              : 'En semaine.'
            : / autant /.test(s)
              ? 'Pas autant.'
              : vrai
                ? 'Oui.'
                : "Non, c'est l'inverse.") +
        '</b> ' +
        maj(nomPer(per)) +
        ', un jour de week-end ' +
        (per.b < VU() ? "t'a coûté" : 'te coûte') +
        ' <b>' +
        P(W.j) +
        '</b> en moyenne, et un jour de semaine <b>' +
        P(S.j) +
        '</b>.',
      notes: [
        'En tout : ' +
          P0(W.v) +
          ' le week-end' +
          (T > 0 ? ' (' + Math.round((W.v / T) * 100) + ' %)' : '') +
          ' et ' +
          P0(S.v) +
          ' en semaine' +
          (vide(c) ? ', tes achats seulement : un prélèvement tombe le jour choisi par la banque.' : '.'),
        R[0].v > 0
          ? 'Ton jour le plus cher : ' +
            JS[R[0].k] +
            ', ' +
            P(R[0].v) +
            ' en moyenne. Le moins cher : ' +
            JS[R[6].k] +
            ', ' +
            P(R[6].v) +
            '.'
          : ''
      ],
      ops: [],
      suites: [
        ['Le week-end', f([6, 0])],
        ['En semaine', f([1, 2, 3, 4, 5])]
      ],
      n: W.L.length + S.L.length
    };
  }
  // la même mesure que la carte « Tes moments à risque » (plus.js) : un seul calcul, un seul chiffre
  REP.semainepaye = (c) => {
    const b = B(),
      M = NEO.M,
      A = window.BUDGET_PLUS_API,
      R = A && A.memo(M, 'moments', () => A.moments(M));
    if (!R) return {gros: 0, phrase: "Je n'ai pas encore vu assez de payes pour comparer.", notes: [], ops: [], n: 0};
    const h = Math.round((R.apres / (R.reste || 1) - 1) * 100),
      moins = / moins /.test(c.s0 || ''),
      pres = Math.abs(h) <= 10,
      d = b.r2((R.apres - R.reste) * 7);
    return {
      gros: b.r2(R.apres),
      court: P(R.apres) + ' contre ' + P(R.reste),
      phrase:
        '<b>' +
        (pres ? 'Presque pareil.' : h > 0 === !moins ? 'Oui.' : "Non, c'est l'inverse.") +
        '</b> La semaine qui suit ta paye, tu dépenses <b>' +
        P(R.apres) +
        '</b> par jour, contre <b>' +
        P(R.reste) +
        '</b> les autres jours' +
        (pres ? '.' : ' : ' + Math.abs(h) + ' % de ' + (h > 0 ? 'plus' : 'moins') + ', ' + P0(Math.abs(d)) + ' sur la semaine.'),
      notes: [
        'Vie courante et plaisirs, sur ' +
          b.plural(R.jours, 'jour') +
          ' depuis ta paye du ' +
          b.fj(R.depuis) +
          ' ' +
          R.depuis.slice(0, 4) +
          '.'
      ],
      ops: [],
      suites: [
        ['Week-end ou semaine ?', comprendre('week-end ou semaine ?', null, {})],
        ['Quel jour je dépense le plus ?', comprendre('quel jour de la semaine je dépense le plus ?', null, {})]
      ].filter((x) => x[1]),
      n: R.jours
    };
  };
  REP.comparer = (c) => {
    const b = B(),
      M = NEO.M,
      recu = c.sens === 'recu',
      T0 = c.ents.length ? deuxPareils(c.ents) || genre(c.ents[0].t) : null,
      // « l'essence ou le fast-food ? » : deux sortes différentes se comparent aussi, terme par terme
      TF = termes(c.ents, 1),
      meme = TF.length > 1 ? TF.map((g) => g.filter((x) => NOMMES.test(x.t))) : c.ents.filter((x) => genre(x.t) === T0).map((x) => [x]),
      ditE = (E) => (E.length === 1 ? dire(E[0], recu) : E.map((x) => dire(x, recu)).join(' ')),
      nomE = (E) => E.map(nomEnt).join(', ');
    if (c.we) return weekSemaine(c);
    if (c.face && meme.length === 1) {
      const per = parDefaut(c, der12()),
        f = avec(c, {m: recu ? 'recu' : 'depense', per: [per]}),
        L = filtrer(f, per),
        k = compte(f, L, recu);
      return {
        gros: valeur(f, L, recu),
        phrase:
          '<b>« ' +
          e(c.face) +
          " » n'est nulle part</b> dans tes " +
          nbr(M.ops.length) +
          ' opérations. ' +
          maj(e(dire(c.ents[0], recu))) +
          ' : ' +
          (k
            ? '<b>' + P(valeur(f, L, recu)) + '</b> ' + nomPer(per) + ', en ' + b.plural(k, 'fois', 'fois')
            : 'rien non plus ' + nomPer(per)) +
          '.',
        ops: montrables(f, L),
        suites: [
          ['Depuis le début', avec(c, {face: null, m: 'depense', per: [toutPer()]})],
          ['Mois par mois', avec(c, {face: null, m: 'evolution', per: [per]})]
        ],
        n: k || 1
      };
    }
    if (meme.length > 1 && c.per.length < 2) {
      const per = parDefaut(c, T0 === 'lieu' ? toutPer() : der12()),
        R = meme
          .map((E) => {
            const f = avec(c, {
                m: recu ? 'recu' : 'depense',
                ents: c.ents.filter((y) => !meme.some((g) => g.includes(y))).concat(E),
                per: [per]
              }),
              L = filtrer(f, per);
            return {x: E[0], E, f, L, v: valeur(f, L, recu), n: compte(f, L, recu)};
          })
          .sort((x, y) => y.v - x.v);
      if (!R.some((r) => r.v))
        return {
          gros: null,
          court: 'rien',
          phrase:
            maj(nomPer(per)) + ', <b>rien</b>' + (per.b > VU() ? ' encore' : '') + ' : ni ' + R.map((r) => e(ditE(r.E))).join(' ni ') + '.',
          ops: [],
          suites: [
            per.an
              ? ['En ' + (+per.a.slice(0, 4) - 1), avec(c, {per: [aPer(+per.a.slice(0, 4) - 1)]})]
              : ['Depuis le début', avec(c, {per: [toutPer()]})]
          ],
          n: 0
        };
      const Q = T0 === 'lieu' && !recu && !c.per.length ? R.map((r) => surPlace(r.x)).filter(Boolean) : [],
        place = Q.length === R.length && Q.length === 2 && Q[0].nom !== Q[1].nom ? Q.slice().sort((x, y) => y.pj - x.pj) : null,
        unMois = (q) => P0(q.pj * 30.4375);
      // « la vie est plus chère à Marseille ? » : ce que coûte une journée sur place, pas le total des années
      if (c.vie && place)
        return {
          gros: place[0].pj,
          court: place[0].nom,
          phrase:
            'Une journée ' +
            e(place[0].nom) +
            ' te coûtait <b>' +
            P0(place[0].pj) +
            '</b>, contre <b>' +
            P0(place[1].pj) +
            '</b> ' +
            e(place[1].nom) +
            '.',
          notes: [
            'Les jours où tu y es, achats du quotidien compris : ' +
              place.map((q) => b.plural(q.nj, 'jour') + ' ' + e(q.nom)).join(', ') +
              '.',
            'Sur un mois entier : environ ' + unMois(place[0]) + ' contre ' + unMois(place[1]) + '.'
          ],
          graph: {
            t: 'rang',
            L: place.map((q) => ({nom: maj(q.nom), v: q.pj, dit: P0(q.pj) + ' par jour', pc: q.pj / place[0].pj, c: avec(c, {vie: 0})}))
          },
          ops: [],
          suites: [
            ['Le total de chaque endroit', avec(c, {vie: 0})],
            ['Combien il me faut ici par mois ?', avec(c, {m: 'vivre', ents: [], per: [], vie: 0})]
          ],
          n: place[0].nj + place[1].nj,
          jours: true
        };
      return {
        gros: R[0].v,
        phrase:
          maj(nomPer(per)) +
          ", c'est <b>" +
          e(ditE(R[0].E)) +
          '</b> que tu ' +
          (recu ? 'reçois' : 'dépenses') +
          ' le plus : ' +
          P(R[0].v) +
          ', contre ' +
          R.slice(1)
            .map((r) => (r.v > 0.005 ? P(r.v) : 'rien') + ' ' + e(ditE(r.E)) + (r.v < -0.005 ? " (on t'a même rendu " + P(-r.v) + ')' : ''))
            .join(' et ') +
          '.',
        notes: (place
          ? [
              'Les jours où tu y es, tout compris : ' +
                Q.map((q) => '<b>' + P0(q.pj) + '</b> par jour ' + e(q.nom) + ' (' + b.plural(q.nj, 'jour') + ')').join(', ') +
                '.'
            ]
          : []
        ).concat(R.filter((r) => r.n > 1).map((r) => maj(e(nomE(r.E))) + ' : ' + fois(r.n) + ', ' + P(r.v / r.n) + ' à chaque fois.')),
        graph: {t: 'rang', L: R.map((r) => ({nom: nomE(r.E), v: r.v, nb: r.n, pc: R[0].v ? r.v / R[0].v : 0, c: r.f}))},
        ops: [],
        suites: [
          per.tout ? ['Sur les 12 derniers mois', avec(c, {per: [der12()]})] : ['Depuis le début', avec(c, {per: [toutPer()]})],
          ['Combien de fois ?', avec(c, {m: 'nombre', per: [per]})]
        ],
        n: b.sum(R, (r) => r.L.length)
      };
    }
    let A,
      Z,
      note = '',
      norm0 = false;
    const s = c.s0 || '',
      norm = /\b(d habitude|habituel\w*|normale?|normalement|en temps normal|mes habitudes)\b/.test(s);
    // une semaine, un week-end, un jour : contre les mêmes jours des huit semaines d'avant, jamais contre un mois entier
    if (c.per.length === 1 && !c.per[0].mois && !c.per[0].seg && c.per[0].a <= M.today) return commeDhabitude(c, c.per[0], recu);
    if (c.per.length > 1) {
      A = c.per[0];
      Z = c.per[1];
      if (A.a < Z.a && /\b(par rapport|depuis)\b/.test(s)) {
        const t = A;
        A = Z;
        Z = t;
      }
    } else if (c.per.length === 1 && c.per[0].un && (norm || c.ton) && c.per[0].a <= M.today) {
      A = c.per[0];
      norm0 = true;
    } else if (c.per.length === 1) {
      const p = c.per[0];
      if (p.un && p.a.slice(0, 7) === M.cur) {
        A = p;
        Z = mPer(b.prevM(M.cur));
      } else if (p.an) {
        A = aPer(p.a.slice(0, 4) === M.cur.slice(0, 4) ? p.a.slice(0, 4) : M.cur.slice(0, 4));
        Z = A.a === p.a ? aPer(+p.a.slice(0, 4) - 1) : p;
      } else {
        A = mPer(M.cur);
        Z = p;
      }
    } else {
      A = mPer(VUM());
      norm0 = true;
    }
    c.pus = norm0 ? [A] : [A, Z];
    if (norm0) {
      const m0 = A.a.slice(0, 7),
        encours = m0 === VUM(),
        jv = +VU().slice(8),
        ms = lesMois(reculM(m0, 6), b.prevM(m0)).filter((m) => m >= M.months[0]),
        V = ms.map((m) => valeur(c, encours ? auJour(filtrer(c, mPer(m)), mPer(m), jv) : filtrer(c, mPer(m)), recu)),
        med = b.median(V),
        La = filtrer(c, A),
        va = valeur(c, La, recu),
        verdict = !c.ton || (recu && !JUGE_RECU.test(c.ton)) || (encours && jv < 5) ? '' : verdictDe(c.ton, va, med),
        PF = verdict && !recu && sansNom(c) ? postesFace(c, m0) : null,
        dits = (L, s) => b.etListe(L.slice(0, 3).map((g) => e(b.min1(g.cat)) + ' ' + s + P0(Math.abs(g.d)))),
        haut = PF ? PF.G.filter((g) => g.d >= 10) : [],
        bas = PF ? PF.G.filter((g) => g.d <= -10) : [],
        pr = M.proj || {};
      return {
        gros: va,
        phrase:
          (verdict ? '<b>' + verdict + '</b> ' : '') +
          (encours
            ? M.vieux
              ? 'Le ' + b.fj(VU()) + ', tu en étais à <b>'
              : 'Au jour ' + jv + ' du mois, tu en es à <b>'
            : maj(nomPer(A)) + ', tu as ' + (recu ? 'reçu' : 'dépensé') + ' <b>') +
          P(va) +
          '</b> ' +
          sujet(c, recu) +
          ', contre ' +
          P0(med) +
          " d'habitude" +
          (encours ? ' au même moment' : '') +
          (med > 0.5 && !(encours && jv < 5) ? parP(va / med - 1) : '') +
          '.',
        notes: [
          encours && jv < 5 ? 'Trop tôt pour en tirer quelque chose : le mois vient de commencer.' : '',
          haut.length ? 'Ce qui monte : ' + dits(haut, '+') + '.' : '',
          bas.length ? 'Ce qui baisse : ' + dits(bas, '−') + '.' : '',
          PF && /^(?:normal|trop|avis|grave)$/.test(c.ton) && pr.budVar > 0 && pr.reel > pr.budVar * 1.1
            ? 'Mais ton habitude est au-dessus de ton budget : <b>' +
              P0(pr.reel) +
              '</b> par mois pour vivre sur 90 jours, pour ' +
              P0(pr.budVar) +
              " d'enveloppes."
            : '',
          "D'habitude = la médiane des " + b.plural(ms.length, 'mois', 'mois') + " d'avant" + (encours ? ', arrêtés au même jour.' : '.')
        ],
        graph: {
          t: 'rang',
          L: ms
            .map((m, k) => ({nom: b.fml(m), v: V[k], c: avec(c, {m: recu ? 'recu' : 'depense', ton: null, per: [mPer(m)]})}))
            .concat([{nom: b.fml(m0), v: va, on: true, c: avec(c, {m: recu ? 'recu' : 'depense', ton: null, per: [A]})}])
            .map((x, k, T) => Object.assign(x, {pc: x.v / Math.max(...T.map((y) => y.v), 1)}))
        },
        ops: montrables(c, La, recu),
        suites: [
          recu ? ['De qui ?', avec(c, {m: 'recu', qui: 'tous', ton: null, per: [A]})] : ['Pourquoi ?', avec(c, {m: 'pourquoi', per: [A]})],
          PF && NEO.etat && !/^(?:baisse)$/.test(c.ton) ? ['Dépenser moins', NEO.etat.outils.vers(c, 'moins')] : null
        ].filter(Boolean),
        n: La.length
      };
    }
    let La = filtrer(c, A),
      Lz = filtrer(c, Z);
    // une semaine entamée s'arrête à aujourd'hui : elle se compare au même nombre de jours de l'autre
    const enC = (p) =>
        p.a <= VU() && (p.b > VU() || (/ semaine /.test(' ' + p.nom + ' ') && !p.glisse && p.b >= VU() && b.diffDays(p.a, p.b) < 6)),
      plein = [valeur(c, La, recu), valeur(c, Lz, recu)];
    let k = null,
      tot = '';
    if (enC(A) !== enC(Z) && !(nul(plein[0]) && nul(plein[1]))) {
      k = window.TEMPS.num(VU()) - window.TEMPS.num((enC(A) ? A : Z).a) + 1;
      // quatre jours de janvier ne disent rien de l'année
      const n = dureeJ(enC(A) ? Z : A);
      tot = n >= 300 && k < 15 ? "l'année" : n >= 28 && k < 5 ? 'le mois' : n === 7 && k < 2 ? 'la semaine' : '';
      La = auJour(La, A, k);
      Lz = auJour(Lz, Z, k);
      note =
        "Pour comparer ce qui est comparable, je m'arrête au même jour des deux côtés (" +
        b.plural(k, 'jour') +
        '). Au complet : ' +
        P(plein[0]) +
        ' ' +
        nomPer(A) +
        ' et ' +
        P(plein[1]) +
        ' ' +
        nomPer(Z) +
        '.';
    }
    const va = valeur(c, La, recu),
      vz = valeur(c, Lz, recu),
      d = b.r2(va - vz),
      E = recu ? [] : ecarts(c, La, Lz),
      un = c.ents.length && c.ents.every((x) => x.t === 'cat' && x.v.length === 1),
      mot =
        c.q && !/ (?:combien|pourquoi|difference|ecart) /.test(s)
          ? (s.match(/ (plus|moins) (?:\S+ ){0,8}qu(?:e|en|au|a)? /) || [])[1]
          : null,
      ouvre = tot
        ? ''
        : mot
          ? '<b>' + verdictDe(mot === 'plus' ? 'hausse' : 'baisse', va, vz, 2, 0.05) + '</b> '
          : ouvreSur(c, va, vz, recu),
      fait = recu ? 'reçu' : 'dépensé',
      // sept lignes, puis tout le reste en une seule : la somme des lignes fait l'écart annoncé
      autres = (() => {
        const n = E.length - 7;
        if (n < 2 || !sansNom(c)) return [];
        const a = b.r2(va - b.sum(E.slice(0, 7), (g) => g.a)),
          z = b.r2(vz - b.sum(E.slice(0, 7), (g) => g.b));
        return [{nom: 'Les ' + n + ' autres postes', v: b.r2(a - z), a, b: z, c: avec(c, {m: 'top', par: 'cat', per: [A]})}];
      })(),
      // la période finie est coupée au même jour que l'autre : son chiffre n'est pas son total
      coupee = (p) => (k != null && p === (enC(A) ? Z : A) ? ' au même moment' : ''),
      // plus de remboursements que d'achats : le total est négatif, et ça se dit
      rendu = (v) => (v < -0.005 ? " (on t'a même rendu " + P(-v) + ')' : '');
    return {
      gros: va,
      phrase:
        nul(va) && nul(vz)
          ? 'Rien ' + fait + ' ' + [sujet(c, recu), nomPer(A) + coupee(A)].filter(Boolean).join(' ') + ', ni ' + nomPer(Z) + coupee(Z) + '.'
          : ouvre +
            (va < 0.005 ? "Tu n'as <b>rien</b> " + fait + ' ' : 'Tu as ' + fait + ' <b>' + P(va) + '</b> ') +
            sujet(c, recu) +
            ' ' +
            nomPer(A) +
            coupee(A) +
            rendu(va) +
            ', contre ' +
            (vz < 0.005 ? 'rien' : '<b>' + P(vz) + '</b>') +
            ' ' +
            nomPer(Z) +
            coupee(Z) +
            rendu(vz) +
            (va < 0.005 || vz < 0.005
              ? '.'
              : ' : ' +
                (Math.abs(d) < 0.5
                  ? 'pareil'
                  : P(Math.abs(d)) + ' de ' + (d > 0 ? 'plus' : 'moins') + (vz > 0.5 ? parP(va / vz - 1) : '')) +
                '.'),
      notes: [
        tot ? 'Trop tôt pour en tirer quelque chose : ' + tot + ' vient de commencer.' : '',
        recu ? noteAvance(c, A, La, va, maj(A.nom)) || noteAvance(c, Z, Lz, vz, maj(Z.nom)) : '',
        note,
        vide(c) && !recu ? horsTotal(La, Lz, A, Z) : ''
      ].filter(Boolean),
      graph:
        un || !E.length
          ? {
              t: 'rang',
              L: [
                [A, va],
                [Z, vz]
              ].map((x) => ({
                nom: maj(x[0].nom.replace(/^en /, '')),
                v: x[1],
                pc: x[1] / Math.max(va, vz, 1),
                c: avec(c, {m: recu ? 'recu' : 'depense', per: [x[0]]})
              }))
            }
          : {
              t: 'ecarts',
              L: E.slice(0, E.length === 8 ? 8 : 7)
                .map((g) => ({
                  nom: g.cat,
                  v: g.d,
                  a: g.a,
                  b: g.b,
                  c: avec(c, {m: 'comparer', ents: c.ents.filter((x) => x.t !== 'cat').concat([{t: 'cat', v: [g.cat]}]), per: [A, Z]})
                }))
                .concat(autres),
              noms: [A.nom, Z.nom]
            },
      ops: montrables(c, La, recu),
      suites: [
        [maj(A.nom.replace(/^en /, '')), avec(c, {m: recu ? 'recu' : 'depense', per: [A]})],
        [maj(Z.nom.replace(/^en /, '')), avec(c, {m: recu ? 'recu' : 'depense', per: [Z]})]
      ],
      n: La.length + Lz.length
    };
  };
  /* « est-ce normal ? », « je dépense trop en… ? », « mes … ont augmenté ? », « c'est beaucoup, 90 € de … ? » :
     un chiffre tout seul ne répond pas. Il se lit en face de l'habitude et de l'enveloppe, et on dit d'où vient l'écart. */
  function moisFace(c, m0) {
    const b = B(),
      M = NEO.M,
      cours = m0 === VUM(),
      jv = +VU().slice(8),
      ms = lesMois(reculM(m0, 6), b.prevM(m0)).filter((m) => m >= M.months[0]),
      L = filtrer(c, mPer(m0)),
      V = ms.map((m) => {
        const G = cours ? auJour(filtrer(c, mPer(m)), mPer(m), jv) : filtrer(c, mPer(m));
        return {m, v: Math.max(0, valeur(c, G)), n: compte(c, G)};
      }),
      med = b.median(V.map((x) => x.v)) || 0,
      moy = V.length ? b.sum(V, (x) => x.v) / V.length : 0,
      moyen = med < 5 && moy >= 5, // une dépense qui ne revient pas chaque mois : le milieu serait zéro
      ref = b.r2(moyen ? moy : med),
      v = b.r2(valeur(c, L)),
      d = b.r2(v - ref);
    return {
      m0,
      cours,
      jv,
      L,
      V,
      v,
      n: compte(c, L),
      ref,
      moyen,
      d,
      sens: d >= 5 && v > ref * 1.2 ? 1 : d <= -5 && v < ref * 0.8 ? -1 : 0
    };
  }
  // un nouveau rythme : depuis tel mois, chaque mois fini dépasse le double des quatre d'avant
  function palier(c, m0) {
    const b = B(),
      M = NEO.M,
      H = lesMois(reculM(m0, 12), b.prevM(m0))
        .filter((m) => m >= M.months[0])
        .map((m) => ({m, v: Math.max(0, valeur(c, filtrer(c, mPer(m))))})),
      moy = (L) => b.sum(L, (x) => x.v) / L.length;
    let top = null; // plusieurs débuts possibles : celui du plus grand saut
    for (let k = Math.max(4, H.length - 5); k <= H.length - 2; k++) {
      const av = moy(H.slice(k - 4, k)),
        L = H.slice(k);
      if (L.every((x) => x.v >= av * 2 + 10) && (!top || moy(L) - av > top.v - top.avant + 0.5))
        top = {m: H[k].m, v: b.r2(moy(L)), avant: b.r2(av), L};
    }
    return top;
  }
  // d'où vient l'écart : un seul gros paiement, plus de paiements, ou des paiements plus gros
  function ecartDe(F) {
    const b = B(),
      A = F.L.filter((x) => x.v < 0 && !x.rendu).sort((x, y) => x.v - y.v),
      g = A[0],
      n0 = b.median(F.V.map((x) => x.n)) || 0,
      nb = b.sum(F.V, (x) => x.n),
      t0 = nb ? b.sum(F.V, (x) => x.v) / nb : 0,
      t = F.n ? F.v / F.n : 0,
      N0 = Math.round(n0),
      dis = N0
        ? ', au lieu ' + (N0 === 1 ? "d'un seul" : 'de ' + N0) + " d'habitude"
        : F.n > 1
          ? ", alors qu'il n'y en a presque jamais"
          : '';
    if (!F.sens || !F.n) return '';
    if (F.sens > 0 && g && -g.v >= F.d * 0.7 && F.v + g.v <= F.ref * 1.2 + 5)
      return (
        (F.n > 1 ? "Un seul paiement fait l'écart : " : "C'est un seul paiement : ") +
        e(g.nom) +
        ', <b>' +
        P(-g.v) +
        '</b>, le ' +
        b.fj(g.date) +
        '.'
      );
    const parNb = (F.n - n0) * t0,
      parPrix = (t - t0) * F.n;
    if (F.sens > 0 ? parNb >= parPrix && F.n - n0 >= 1 : parNb <= parPrix && n0 - F.n >= 1)
      return 'Tu as payé ' + (F.sens > 0 ? 'plus' : 'moins') + ' souvent : <b>' + b.plural(F.n, 'paiement') + '</b>' + dis + '.';
    if (t0 && (F.sens > 0 ? t > t0 * 1.15 : t < t0 * 0.85))
      return 'Chaque paiement est plus ' + (F.sens > 0 ? 'gros' : 'petit') + ' : <b>' + P(t) + '</b> en moyenne, au lieu de ' + P(t0) + '.';
    return '';
  }
  // l'enveloppe des postes nommés, quand chacun en a une
  const enveloppeDe = (c) => {
    const L = c.ents.length === 1 && c.ents[0].t === 'cat' && !c.ents[0].etroit ? c.ents[0].v.map((k) => NEO.enveloppe(k) || 0) : [];
    // un poste sans enveloppe dans le lot, et la comparaison ne veut plus rien dire
    return L.length && L.every((x) => x > 0) ? B().sum(L, (x) => x) : 0;
  };
  /* « … a augmenté depuis juin ? », « je dépense plus depuis que je travaille ? » : ton rythme d'après en face de ton rythme d'avant,
     ramenés tous les deux à un mois. Une période de six mois ne se compare pas à un seul mois. */
  function avantApres(c, per) {
    const b = B(),
      M = NEO.M,
      num = window.TEMPS.num,
      de = M.months[0] + '-01',
      fini = per.b < VU(), // « cet été » : une période fermée, en face de ce qui la précède
      z1 = fini ? per.b : VU(),
      n = num(z1) - num(per.a) + 1,
      b0 = b.addDays(per.a, -1),
      a0 = [b.addDays(per.a, -183), de].sort()[1],
      n0 = num(b0) - num(a0) + 1;
    if (n < 45 || n0 < 45) return null; // trop court d'un côté : quelques gros paiements feraient la réponse
    const Pa = {a: per.a, b: z1},
      Pz = {a: a0, b: b0},
      La = filtrer(c, Pa),
      Lz = filtrer(c, Pz),
      mens = (v, k) => b.r2((v * 30.4375) / k),
      v = mens(valeur(c, La), n),
      v0 = mens(valeur(c, Lz), n0),
      parCat = (L, k) => {
        const G = {};
        L.forEach((o) => {
          if (/^(depense|rembachat)$/.test(o.k)) G[o.cat] = (G[o.cat] || 0) - o.v;
        });
        return (cat) => mens(G[cat] || 0, k);
      },
      Ga = parCat(La, n),
      Gz = parCat(Lz, n0),
      E = c.ents.length
        ? []
        : Array.from(new Set(La.concat(Lz).map((o) => o.cat)))
            .map((cat) => ({cat, d: b.r2(Ga(cat) - Gz(cat))}))
            .filter((g) => Math.abs(g.d) >= 10)
            .sort((x, y) => Math.abs(y.d) - Math.abs(x.d)),
      dits = (L, s) => b.etListe(L.slice(0, 3).map((g) => e(b.min1(g.cat)) + ' ' + s + P0(Math.abs(g.d)))),
      haut = E.filter((g) => g.d > 0),
      bas = E.filter((g) => g.d < 0),
      // la même saison, un an plus tôt
      an =
        fini && b.addDays(per.a, -365) >= de ? mens(valeur(c, filtrer(c, {a: b.addDays(per.a, -365), b: b.addDays(z1, -365)})), n) : null,
      ms = lesMois(a0.slice(0, 7), VUM()),
      H = ms.map((m) => Math.max(0, valeur(c, filtrer(c, mPer(m))))),
      mx = Math.max(...H, 1),
      nm = Math.round(n0 / 30.4375),
      fa = compte(c, La) / (n / 30.4375),
      fz = compte(c, Lz) / (n0 / 30.4375);
    c.pus = [per];
    return {
      gros: v,
      court: P0(v) + ' par mois',
      phrase:
        '<b>' +
        (c.ents.length ? verdictDe(c.ton, v, v0, 5, 0.2) : verdictDe(c.ton, v, v0)) +
        '</b> ' +
        maj(nomPer(per)) +
        ', ' +
        (v < 0.5
          ? '<b>rien</b> ' + sujet(c)
          : (estPers(c) ? (fini ? 'tu as envoyé' : 'tu envoies') : fini ? 'tu as dépensé' : 'tu dépenses') +
            ' <b>' +
            P0(v) +
            '</b> par mois ' +
            (sujet(c) || 'en moyenne')) +
        ', contre ' +
        (v0 < 0.5 ? 'rien' : P0(v0)) +
        ' sur ' +
        (nm > 1 ? 'les ' + nm + " mois d'avant" : "le mois d'avant") +
        (v0 >= 10 && v > 0.5 ? (v > v0 * 3 ? ' (' + b.dec(Math.round(v / v0)) + ' fois plus)' : ' (' + pcs(v / v0 - 1) + ')') : '') +
        '.',
      notes: [
        haut.length ? 'Ce qui monte, par mois : ' + dits(haut, '+') + '.' : '',
        bas.length ? 'Ce qui baisse, par mois : ' + dits(bas, '−') + '.' : '',
        c.ents.length && Math.abs(fa - fz) >= 1
          ? (fini ? 'Tu payais ' : 'Tu payes ') +
            (fa > fz ? 'plus' : 'moins') +
            ' souvent : ' +
            (Math.round(fa) ? Math.round(fa) + ' fois par mois' : 'presque jamais') +
            (Math.round(fz) ? ', au lieu de ' + Math.round(fz) : ", alors qu'avant c'était rare") +
            '.'
          : '',
        an != null ? 'La même période, un an plus tôt : ' + (an < 0.5 ? 'rien' : P0(an) + ' par mois') + '.' : '',
        'Mesuré sur ' +
          b.plural(n, 'jour') +
          ' en face des ' +
          n0 +
          " jours d'avant, ramenés à un mois." +
          (sansNom(c) ? ' Projets et dettes rendues à part.' : '')
      ],
      graph: {
        t: 'rang',
        L: ms.map((m, k) => ({
          nom: b.fml(m),
          v: H[k],
          pc: H[k] / mx,
          on: m >= per.a.slice(0, 7) && m <= z1.slice(0, 7),
          c: avec(c, {m: 'depense', per: [mPer(m)]})
        }))
      },
      ops: montrables(c, La),
      opsVu: 5,
      suites: [
        ["Ce mois-ci, c'est normal ?", avec(c, {ton: 'normal', per: []})],
        ['Mois par mois', avec(c, {m: 'evolution', per: [der12()]})]
      ],
      n: La.length + Lz.length
    };
  }
  // « 700 € par mois, c'est trop ? » : en face de ton mois habituel, de ton budget et de ta paye
  function tropTout(c) {
    const b = B(),
      M = NEO.M,
      z = avec(c, {prix: null, per: []}),
      v = c.prix,
      V = lesMois(reculM(M.vuMois, 6), b.prevM(M.vuMois))
        .filter((m) => m >= M.months[0])
        .map((m) => ({m, v: valeur(z, filtrer(z, mPer(m)))})),
      hab = b.r2(b.median(V.map((x) => x.v)) || 0),
      fixe = b.r2(b.sum(M.fixes, (r) => r.montant)),
      vie = (M.proj || {}).budVar || 0,
      prevu = b.r2(fixe + vie),
      paye = M.salaireMois(M.payMois),
      k = hab ? v / hab : 1,
      inv = /\b(?:normale?s?|raisonnables?|corrects?|logique)\b/.test(c.s0 || ''),
      mx = Math.max(v, ...V.map((x) => x.v), 1);
    return {
      gros: v,
      phrase:
        '<b>' +
        (v > prevu * 1.05 && prevu > 0
          ? inv
            ? "Pour toi c'est courant, mais c'est plus que ton budget."
            : 'Oui, par rapport à ton budget.'
          : k > 1.1
            ? "C'est plus que d'habitude."
            : inv
              ? 'Oui, ça tient dans ton budget.'
              : 'Non, ça tient dans ton budget.') +
        '</b> Ton budget prévoit <b>' +
        P0(prevu) +
        '</b> par mois : ' +
        P0(vie) +
        " d'enveloppes et " +
        P0(fixe) +
        " de prélèvements. D'habitude, tu en dépenses " +
        P0(hab) +
        '.',
      notes: [
        paye > 0
          ? 'Ta paye fait ' +
            P0(paye) +
            ' : avec ' +
            P(v) +
            ' de dépenses, il ' +
            (paye - v >= 0 ? 'en resterait ' + P0(paye - v) : 'manquerait ' + P0(v - paye)) +
            ', avant les projets et les dettes.'
          : '',
        (() => {
          const N = NEO.contrats ? NEO.contrats.liste().filter((x) => x.mensuel && x.des && x.des <= b.nextM(b.nextM(M.cur))) : [];
          return N.length
            ? "S'ajoute bientôt : " +
                b.etListe(N.map((x) => e(b.min1(x.nom)) + ', ' + P0(x.montant) + ' par mois à partir ' + b.deM(x.des))) +
                '.'
            : '';
        })(),
        "D'habitude = le milieu de tes " + b.plural(V.length, 'mois', 'mois') + " d'avant, projets et dettes à part."
      ],
      graph: {
        t: 'rang',
        L: V.map((x) => ({nom: b.fml(x.m), v: x.v, pc: x.v / mx, c: avec(z, {m: 'depense', per: [mPer(x.m)]})})).concat([
          {nom: 'Ta question', v, pc: v / mx, on: true}
        ])
      },
      ops: [],
      suites: [
        ["Ce mois-ci, c'est normal ?", avec(z, {ton: 'normal'})],
        NEO.etat ? ['Dépenser moins', NEO.etat.outils.vers(c, 'moins')] : null
      ].filter(Boolean),
      n: M.ops.length
    };
  }
  // « mon salaire a augmenté ? », « je gagne plus qu'avant ? » : la paye vraiment versée, et ce qui est attendu ensuite
  function payeBouge(c) {
    // les fiches de paie lues disent aussi pourquoi
    const F =
      NEO.fiche &&
      !/ (?:quand|va|vont|sera|serait|bientot|prochaine?s?|gagne\w*|revenus?|avant|annees?|ans?) /.test(c.s0 || '') &&
      NEO.fiche.bouge(c);
    if (F) return F;
    const b = B(),
      M = NEO.M,
      // une paye arrivée en avance compte dans le mois où je l'attendais
      tot = NEO.fiche ? NEO.fiche.payes().filter((x) => x.tot) : [],
      S = M.months
        .concat(tot.map((x) => x.tour).filter((m) => m > M.cur))
        .filter((m) => (m <= VUM() && M.stat[m] && M.stat[m].salaire > 0.5) || tot.some((x) => x.tour === m))
        .map((m) => ({
          m,
          v: b.r2((M.stat[m] ? M.stat[m].salaire : 0) + b.sum(tot, (x) => (x.tour === m ? x.v : 0) - (x.d.slice(0, 7) === m ? x.v : 0)))
        }))
        .filter((x) => x.v > 0.5);
    if (!S.length) return REP.recu(avec(c, {m: 'recu', sens: 'recu'}));
    const d = S[S.length - 1];
    let k = S.length - 1;
    // quelques euros d'un mois sur l'autre, ce n'est pas une augmentation : la même paye, à 2,5 % près
    while (k > 0 && S[k - 1].m === b.prevM(S[k].m) && Math.abs(S[k - 1].v - d.v) < d.v * 0.025) k--;
    const deb = S[k],
      nb = S.length - k,
      pr = k > 0 && S[k - 1].m === b.prevM(deb.m) ? S[k - 1] : null,
      x = pr ? b.r2(d.v - pr.v) : 0,
      neuf = nb === 1 && pr, // elle vient de bouger
      suite = (M.profil.revenus || []).filter((r) => r.du > d.m && b.n(r.net) > 0 && Math.abs(b.n(r.net) - d.v) >= 1).slice(0, 3),
      avant = lesMois(reculM(deb.m, 6), b.prevM(deb.m)).filter((m) => M.stat[m]),
      a0 = avant.length ? b.r2(b.sum(avant, (m) => M.stat[m].salaire + (M.stat[m].aides || 0) + (M.stat[m].extra || 0)) / avant.length) : 0,
      mo = (m) => b.fml(m),
      // une paye arrivée en avance se nomme par son jour : « en janvier », personne ne l'a vue arriver
      enTot = (m) => {
        const x = tot.find((y) => y.tour === m);
        return x ? 'le ' + b.fj(x.d) : '';
      },
      deb0 = String((M.profil.contrat || {}).debut || '').slice(0, 7),
      L = S.slice(-12),
      mx = Math.max(...L.map((y) => y.v), 1),
      egales = S.slice(k),
      memes = egales.every((y) => Math.abs(y.v - d.v) < 0.5),
      quand = / quand /.test(c.s0 || ''),
      // ce que ton contrat donne en ce moment, si ta dernière paye était à part (une absence)
      act = (M.profil.revenus || []).find((r) => r.du <= d.m && d.m <= (r.au || '9999')),
      ref = act && b.n(act.net) > 0 && Math.abs(b.n(act.net) - d.v) >= d.v * 0.025 ? b.n(act.net) : d.v,
      futur = suite.length && (quand || / (?:va|vont|sera|bientot|prochaine\w*) /.test(c.s0 || '')),
      // « elle va augmenter en janvier ? » : la réponse est pour ce mois-là, pas pour le jour où elle bougera
      vise = futur && !quand && c.per && c.per[0] && !c.per[0].tout && c.per[0].b > M.today ? c.per[0] : null,
      pasLa = vise && (suite[0].du > vise.b || suite[0].du.slice(0, 7) < vise.a.slice(0, 7)),
      // ta première paye, d'un mois commencé en route
      part = pr && deb0 && b.prevM(pr.m) === deb0 && pr.v < d.v * 0.85 && String(M.profil.contrat.debut).slice(8) > '05' ? pr : null,
      plusHaut = suite.length ? b.r2(b.n(suite[0].net) - ref) : 0,
      baisse = / (?:baiss\w*|diminu\w*|moins) /.test(c.s0 || ''), // la question attend l'inverse
      tr = (m) => (S.find((y) => y.m === m) || {v: 0}).v + ((M.stat[m] || {}).aides || 0) + ((M.stat[m] || {}).extra || 0),
      // « je gagne plus qu'avant ? » : tout ce qui rentre, depuis tes payes complètes, en face des six mois d'avant ton contrat
      Av =
        / (?:gagne|revenus?) /.test(c.s0 || '') && deb0 && deb0 > reculM(d.m, 12) && deb0 < deb.m
          ? lesMois(reculM(deb0, 6), b.prevM(deb0)).filter((m) => M.stat[m])
          : [],
      rA = Av.length ? b.r2(b.sum(Av, tr) / Av.length) : 0,
      // tes payes complètes depuis ton contrat : la première ne l'est pas quand il commence en cours de mois
      pleines = Av.length ? S.filter((y) => y.m > (String(M.profil.contrat.debut).slice(8) > '05' ? b.nextM(deb0) : deb0)) : [],
      rB = pleines.length ? b.r2(b.sum(pleines, (y) => tr(y.m)) / pleines.length) : 0;
    return {
      gros: futur ? b.n(suite[0].net) : d.v,
      phrase: pasLa
        ? '<b>Non, pas ' +
          nomPer(vise) +
          '.</b> ' +
          (suite[0].du > vise.b
            ? 'Elle ' + (plusHaut > 0 ? 'monte' : 'baisse') + ' en ' + mo(suite[0].du) + " : j'attends "
            : "J'attends ") +
          '<b>' +
          P0(b.n(suite[0].net)) +
          '</b> par mois, contre ' +
          P(ref) +
          " aujourd'hui."
        : futur
          ? '<b>' +
            (plusHaut > 0
              ? baisse
                ? 'Non, elle monterait, en '
                : quand
                  ? 'En '
                  : 'Oui, en '
              : baisse
                ? quand
                  ? 'En '
                  : 'Oui, en '
                : 'Non, elle baisserait, en ') +
            mo(suite[0].du) +
            ".</b> J'attends <b>" +
            P0(b.n(suite[0].net)) +
            '</b> par mois, contre ' +
            P(ref) +
            " aujourd'hui (" +
            (plusHaut > 0 ? '+' : '−') +
            P0(Math.abs(plusHaut)) +
            ').'
          : rA > 0.5 && rB > 0.5
            ? '<b>' +
              (Math.abs(rB - rA) < rA * 0.05 ? 'À peu près pareil.' : rB > rA === !baisse ? 'Oui.' : "Non, c'est l'inverse.") +
              '</b> Il rentre <b>' +
              P0(rB) +
              '</b> par mois depuis ' +
              mo(pleines[0].m) +
              ', contre ' +
              P0(rA) +
              ' en moyenne sur les ' +
              Av.length +
              ' mois avant ton contrat, aides comprises.'
            : neuf
              ? '<b>' +
                (x > 0 ? (baisse ? 'Non, elle a monté.' : 'Oui.') : baisse ? 'Oui.' : 'Non, elle a baissé.') +
                '</b> Ta paye ' +
                (enTot(d.m) ? 'reçue ' + enTot(d.m) : b.deM(d.m)) +
                ' : <b>' +
                P(d.v) +
                '</b>, contre ' +
                P(pr.v) +
                ' ' +
                (enTot(pr.m) || 'en ' + mo(pr.m)) +
                ' (' +
                (x > 0 ? '+' : '−') +
                P(Math.abs(x)) +
                ').'
              : memes
                ? '<b>Non, elle ne bouge pas.</b> Ta paye fait <b>' +
                  P(d.v) +
                  '</b> depuis ' +
                  mo(deb.m) +
                  (nb > 1 ? ' : ' + b.plural(nb, 'paye') + ' pareilles' : '') +
                  '.'
                : '<b>Pas vraiment.</b> Depuis ' +
                  mo(deb.m) +
                  ', ta paye ne bouge que de quelques euros : ' +
                  b.etListe(egales.slice(-3).map((y) => P(y.v) + ' en ' + b.fml(y.m).replace(/ \d+$/, ''))) +
                  '.',
      notes: [
        // la paye d'aujourd'hui, puis la suivante : une partie de l'écart n'est que la carte resto, que je ne compte plus après ce contrat
        futur && act && b.n(act.resto) > 0 && !(b.n(suite[0].resto) > 0)
          ? "Aujourd'hui, " +
            P0(b.n(act.resto)) +
            ' de ta paye vont sur ta carte resto. Sans elle, tu passes de ' +
            P0(b.n(act.net) + b.n(act.resto)) +
            ' à ' +
            P0(b.n(suite[0].net)) +
            '.'
          : '',
        suite.length
          ? (futur ? 'Et ensuite : ' : "Ce que j'attends ensuite : ") +
            b.etListe(
              (futur && suite.length > 1 ? suite.slice(1) : suite).map((r) => '<b>' + P0(b.n(r.net)) + '</b> à partir ' + b.deM(r.du))
            ) +
            '. ' +
            (suite.every((r) => /^r[ée]el/.test(r.statut || '')) ? '' : 'Une estimation, tant que ta fiche de paie ne le confirme pas.')
          : '',
        part && !futur
          ? 'En ' +
            mo(part.m).replace(/ \d+$/, '') +
            ', ' +
            P(part.v) +
            ' : ton contrat commençait le ' +
            b.fj(String(M.profil.contrat.debut).slice(0, 10)) +
            ", ce mois-là n'était pas complet."
          : '',
        a0 > 0.5 && !pr
          ? 'Avant, ' +
            b.deM(avant[0]) +
            ' à ' +
            mo(avant[avant.length - 1]) +
            ', il rentrait ' +
            P0(a0) +
            ' par mois en moyenne, aides comprises.'
          : ''
      ],
      graph:
        L.length > 1
          ? {
              t: 'rang',
              L: L.map((y) => ({
                nom: b.fml(y.m),
                v: y.v,
                pc: y.v / mx,
                on: y.m === d.m,
                c: avec(c, {m: 'recu', sens: 'recu', per: [mPer(y.m)]})
              }))
            }
          : null,
      ops: filtrer(avec(c, {m: 'recu', sens: 'recu', ents: c.ents.filter((y) => y.salaire)}), null).filter(
        (o) => o.v > 0 && /^(?:Revenus|Salaire)$/.test(o.cat)
      ),
      opsVu: 4,
      suites: [
        ['Ma prochaine paye', avec(c, {m: 'paye', ents: [], per: [], sens: null})],
        NEO.etat ? ['Gagner plus', NEO.etat.outils.vers(c, 'gagner')] : null
      ].filter(Boolean),
      n: S.length
    };
  }
  REP.normal = (c) => {
    if (c.ton === 'paye') return payeBouge(c);
    // « mes dépenses vont augmenter ? » : les charges qui commencent, avec leur date
    if (c.avenir && vide(c) && NEO.contrats) return NEO.contrats.avenirTout(c);
    // de l'argent reçu : jamais les enveloppes ni les postes de dépense, le même temps d'avant
    if (c.sens === 'recu') {
      const p = c.per[0],
        long = p && p.mois && !p.un,
        z = !long ? null : p.an ? (p.b < NEO.M.today ? aPer(+p.a.slice(0, 4) - 1) : null) : unCranAvant(p);
      if (long && !p.an && !z) return REP.recu(avec(c, {m: 'recu'}));
      return REP.comparer(avec(c, {m: 'comparer', per: z ? [p, z] : p ? [p] : []}));
    }
    let p0 = c.per[0] || null;
    if (c.prix != null) return vide(avec(c, {prix: null})) ? tropTout(c) : tropCher(c);
    // « depuis le 1er de ce mois » : c'est le mois en cours ; « depuis juin » : avant et après
    if (p0 && !p0.un && !p0.an && !p0.tout && p0.a <= VU()) {
      if (p0.a === VUM() + '-01') p0 = Object.assign(mPer(VUM()), {nom: p0.nom});
      else {
        const r = avantApres(c, p0);
        if (r) return r;
      }
    }
    const b = B(),
      M = NEO.M;
    // une semaine, un jour, une année : les mêmes jours d'avant, ou l'année d'avant
    if (vide(c) || (p0 && !p0.un))
      return p0 && p0.an && !vide(c)
        ? REP.pourquoi(avec(c, {m: 'pourquoi'}))
        : REP.comparer(
            avec(c, {m: 'comparer', per: p0 && p0.an && p0.b < M.today ? [p0, aPer(+p0.a.slice(0, 4) - 1)] : p0 ? [p0] : c.per})
          );
    const ton = c.ton || 'normal',
      moins = ton === 'baisse' || (ton === 'pourquoi' && /\b(?:baiss\w*|diminu\w*|chut\w*|recul\w*|moins)\b/.test(c.s0 || '')),
      jeune = !p0 && +VU().slice(8) < 5, // un mois qui commence ne se juge pas : on regarde le dernier mois fini
      m1 = p0 ? p0.a.slice(0, 7) : jeune ? b.prevM(VUM()) : VUM(),
      F1 = moisFace(c, m1),
      Fa = !p0 && !jeune && !moins && ton !== 'avis' && F1.sens <= 0 && b.prevM(m1) >= M.months[0] ? moisFace(c, b.prevM(m1)) : null,
      haut = Fa && Fa.sens > 0 ? Fa : null, // ce n'est pas ce mois-ci qui a grimpé, c'est le dernier
      F = haut || F1,
      pal0 = haut || moins ? null : palier(c, F.m0),
      pal = pal0 && F.v >= pal0.v * 0.5 ? pal0 : null,
      fort = !!pal && F.v > pal.v * 1.6, // au-dessus même de ce rythme-là
      env = enveloppeDe(c),
      cat = c.ents.length === 1 && c.ents[0].t === 'cat' && c.ents[0].v.length === 1 ? c.ents[0].v[0] : null,
      quoi = sujet(c),
      pers = estPers(c),
      mo = (m) => b.fml(m).replace(/ \d+$/, m.slice(0, 4) === M.today.slice(0, 4) ? '' : '$&'), // l'année ne se dit que si ce n'est pas celle-ci
      peu = F.V.filter((x) => x.v > 0.5).length < 2 && !pal,
      pf = (M.D.profil && M.D.profil[0]) || {},
      achat = String((pf.voiture || {}).achetee_le || '').slice(0, 10),
      debut = String((pf.contrat || {}).debut || '').slice(0, 10),
      auto = !!cat && /voiture|auto|essence/i.test(cat),
      sur = env > 0 && F.v > env + 0.5,
      va = env > 0 && !sur && F.cours && F.jv >= 10 && F.n > 3 ? (F.v / F.jv) * b.dim(F.m0) : 0, // à ce rythme, la fin du mois : deux paiements ne font pas un rythme
      tient = !!cat && !!NEO.etat && NEO.etat.outils.tient(cat),
      E0 = env % 1 ? P(env) : P0(env),
      notes = [];
    if (!p0) {
      c.defaut = true;
      c.pus = [mPer(F.m0)];
    }
    const g = (t) => '<b>' + t + '</b> ',
      face = !env
        ? ''
        : sur
          ? g('Oui, par rapport à ton enveloppe.')
          : va > env * 1.05
            ? g('Pas encore, mais à ce rythme ton enveloppe sera dépassée.')
            : g('Non, tu es dans ton enveloppe.'),
      MOT = {
        normal: () =>
          pal
            ? g(fort ? "Non, c'est plus que ton rythme depuis " + mo(pal.m) + '.' : "C'est ton rythme depuis " + mo(pal.m) + '.')
            : haut
              ? g((M.vieux ? 'Pas en ' + mo(m1) : 'Pas ce mois-ci') + ', mais ' + mo(F.m0) + ' était haut.')
              : peu && F.sens > 0
                ? g("Difficile à dire : c'est nouveau.")
                : F.sens > 0
                  ? g("Non, c'est plus que d'habitude.")
                  : F.sens < 0
                    ? g("C'est même moins que d'habitude.")
                    : g("Oui, comme d'habitude."),
        trop: () =>
          haut
            ? MOT.normal()
            : face ||
              (pal || F.sens > 0
                ? g("C'est nettement plus qu'avant.")
                : F.sens < 0
                  ? g("Non, moins que d'habitude.")
                  : g("Non, comme d'habitude.")),
        grave: () =>
          haut
            ? MOT.normal()
            : sur || va > env * 1.05
              ? MOT.avis()
              : pal
                ? g(
                    fort
                      ? "À surveiller : c'est plus que ton rythme depuis " + mo(pal.m) + '.'
                      : "Pas vraiment : c'est ton rythme depuis " + mo(pal.m) + '.'
                  )
                : F.sens > 0
                  ? g("À surveiller : c'est plus que d'habitude.")
                  : g(F.sens < 0 ? "Non, c'est même moins que d'habitude." : "Non, c'est comme d'habitude."),
        hausse: () =>
          pal
            ? g('Oui, depuis ' + mo(pal.m) + '.')
            : haut
              ? g((M.vieux ? 'Pas en ' + mo(m1) : 'Pas ce mois-ci') + ' : ' + mo(F.m0) + ', oui.')
              : F.sens > 0
                ? g('Oui.')
                : F.sens < 0
                  ? g("Non, c'est l'inverse.")
                  : g("Non, c'est stable."),
        baisse: () => (pal || F.sens > 0 ? g("Non, c'est l'inverse.") : F.sens < 0 ? g('Oui.') : g("Non, c'est stable.")),
        avis: () =>
          sur
            ? g('À surveiller : ton enveloppe est dépassée.')
            : va > env * 1.05
              ? g('À surveiller : à ce rythme, ton enveloppe sera dépassée.')
              : !env && F.sens > 0
                ? g('À surveiller : ça grimpe.')
                : pal || F.sens > 0
                  ? g('Ça tient dans ton enveloppe, mais ça a grimpé.')
                  : F.sens < 0
                    ? g("Plutôt bien : moins que d'habitude.")
                    : g("Rien à signaler : comme d'habitude."),
        pourquoi: () => (haut || pal || F.sens ? '' : g("Ça n'a pas bougé."))
      },
      dernier =
        F.v < 0.5
          ? filtrer(c, null)
              .filter((x) => x.v < 0)
              .pop()
          : null;
    const contre = F.V.length
      ? ', contre ' + P0(F.ref) + (F.moyen ? ' en moyenne' : " d'habitude") + (F.cours ? ' à la même date' : '')
      : '';
    // une nouvelle de ton fil en parle peut-être : elle passe avant ma tendance
    const nv =
      c.avenir && cat && NEO.dehors
        ? NEO.dehors.nouvelleSur(
            {Courses: ['prix'], 'Logement et énergie': ['énergie', 'électricité']}[cat] ||
              (/^assurance/i.test(cat) && ['assurance']) ||
              cat.split(/[ ,]+| et /).slice(0, 2)
          )
        : null;
    if (nv && nv.effet && nv.effet.t) notes.unshift(NEO.texte(nv.effet.t));
    let phrase =
      (c.avenir
        ? (nv ? g(NEO.texte(nv.titre) + '.') + "C'est une nouvelle du " + b.fj(nv.date) + '. ' : g("Je ne devine pas l'avenir.")) +
          'Ta tendance : en '
        : MOT[ton]() + 'En ') +
      mo(F.m0) +
      ', ' +
      (F.v < 0.5
        ? '<b>rien</b> ' +
          quoi +
          (F.cours ? " pour l'instant" : '') +
          (F.ref >= 1 ? contre : dernier ? " ; la dernière fois, c'était le " + b.fjj(dernier.date) + ', ' + P(-dernier.v) : '')
        : (pers ? 'tu as envoyé <b>' : F.cours && !M.vieux ? 'tu en es à <b>' : 'tu as dépensé <b>') +
          P(F.v) +
          '</b> ' +
          quoi +
          (pal
            ? '. Depuis ' +
              mo(pal.m) +
              ", c'est environ <b>" +
              P0(pal.v) +
              '</b> par mois ; avant, ' +
              (pal.avant < 0.5 ? 'rien' : P0(pal.avant))
            : peu && F.v >= 5
              ? ", et presque rien les mois d'avant"
              : contre)) +
      '.';
    if (haut)
      notes.push(
        (M.vieux ? 'En ' + mo(m1) + ' : ' : 'Ce mois-ci : ') +
          (F1.v > 0.5
            ? P(F1.v) +
              (F1.cours ? ' au ' + b.fj(VU()) : '') +
              ', contre ' +
              P0(F1.ref) +
              (F1.moyen ? ' en moyenne' : " d'habitude") +
              ' à la même date.'
            : M.vieux
              ? 'rien.'
              : "rien pour l'instant.")
      );
    const pq = !pal ? ecartDe(F) : fort ? ((t) => (/un seul paiement/i.test(t) ? t : ''))(ecartDe(F)) : '';
    if (pq) notes.push(pq);
    if (pal) {
      // trois mois de suite qui montent : la pente compte autant que le chiffre
      const S = pal.L.concat(F.cours ? [{m: F.m0, v: F.v}] : []);
      if (S.length > 2 && S.every((x, k) => !k || x.v > S[k - 1].v * 1.05))
        notes.push('Et ça monte : ' + b.etListe(S.map((x) => P0(x.v) + ' en ' + mo(x.m))) + (F.cours ? ", qui n'est pas fini." : '.'));
      if (auto && debut && debut.slice(0, 7) >= b.prevM(pal.m) && debut.slice(0, 7) <= pal.m)
        notes.push("C'est le moment où ton contrat a commencé, le " + b.fj(debut) + '.');
    }
    if (
      auto &&
      achat &&
      F.sens > 0 &&
      achat.slice(0, 7) > reculM(F.m0, 6) &&
      achat.slice(0, 7) <= F.m0 &&
      !(pal && pal.m < achat.slice(0, 7))
    )
      notes.push('Ta voiture date du ' + b.fj(achat) + " : les mois d'avant ne la comptent pas.");
    if (env) {
      const r = b.r2(env - F.v),
        manque = pal ? b.r2(pal.v - env) : 0;
      notes.push(
        F.m0 === M.cur || F.cours
          ? 'Ton enveloppe : ' +
              E0 +
              ' par mois' +
              (r < -0.5 ? ', dépassée de <b>' + P(-r) + '</b>' : r < 0.5 ? ', utilisée pile' : ', il en reste <b>' + P(r) + '</b>') +
              '.' +
              (va > env * 1.05 && manque <= 5 ? ' À ce rythme, tu finirais ' + mo(F.m0) + ' à environ ' + P0(va) + '.' : '') +
              (manque > 5 ? ' Elle est trop petite pour ce rythme : il manque environ ' + P0(manque) + ' chaque mois.' : '')
          : 'Ton enveloppe est de ' +
              E0 +
              ' par mois : ' +
              mo(F.m0) +
              (r < -0.5 ? ' était <b>' + P(-r) + '</b> au-dessus.' : ' était dedans.')
      );
    } else if (cat && !prevuPour(c) && /^(?:Vie courante|Plaisirs)$/.test(b.groupOf(cat).nom) && F.v >= 0.5)
      notes.push("Aucune enveloppe n'est prévue pour ça : c'est pris sur ton argent libre.");
    if (tient && /^(?:trop|normal|avis|grave)$/.test(ton))
      notes.push("Tu m'as dit que ça compte pour toi : je compare, je ne te pousse pas à couper.");
    if (contre && !pal && !(peu && F.v >= 5) && F.ref >= 1)
      notes.push(
        (F.moyen ? 'En moyenne = ' : "D'habitude = le milieu des ") +
          (F.moyen ? 'sur les ' : '') +
          b.plural(F.V.length, 'mois', 'mois') +
          " d'avant" +
          (F.cours ? ', arrêtés au ' + F.jv + '.' : '.')
      );
    else if (F.cours && F.V.some((x) => x.v > 0.5))
      notes.push('Sur les barres, chaque mois est arrêté au ' + F.jv + ', pour comparer pareil.');
    const mx = Math.max(F.v, ...F.V.map((x) => x.v), 1),
      r90 = b.r2((valeur(c, filtrer(c, {a: b.addDays(M.connuLe, -89), b: M.connuLe})) * 30.4375) / 90);
    return {
      gros: F.v,
      court: F.v < 0.5 ? 'rien' : null,
      phrase,
      notes,
      cles: [
        F.n ? ['Par paiement', P(F.v / F.n), b.plural(F.n, 'paiement')] : null,
        r90 > 0.5 ? ['En ce moment', P0(r90), 'par mois, sur 90 jours'] : null
      ].filter(Boolean),
      graph:
        mx > 1
          ? {
              t: 'rang',
              L: F.V.map((x) => ({nom: b.fml(x.m), v: x.v, nb: x.n, pc: x.v / mx, c: avec(c, {m: 'depense', per: [mPer(x.m)]})})).concat([
                {nom: b.fml(F.m0), v: F.v, nb: F.n, pc: Math.max(0, F.v) / mx, on: true, c: avec(c, {m: 'depense', per: [mPer(F.m0)]})}
              ])
            }
          : null,
      ops: montrables(c, F.L),
      opsVu: 5,
      suites: [
        ['Mois par mois', avec(c, {m: 'evolution', per: [der12()]})],
        cat && !tient && F.v > 0.5 && NEO.etat ? ['Dépenser moins là-dedans', NEO.etat.outils.vers(c, 'moins', {ents: c.ents})] : null,
        cat === 'Courses' && NEO.inflation ? ['Et les prix ?', comprendre('mon inflation', null, {})] : null,
        cat === 'Essence' ? ['Et le prix à la pompe ?', comprendre('prix du gazole', null, {})] : null,
        ['La dernière fois', avec(c, {m: 'dernier', per: []})]
      ].filter((x) => x && x[1]),
      n: F.L.length
    };
  };
  // « c'est beaucoup, 70 € d'essence ? » : en face d'un paiement ordinaire, d'un mois ordinaire et de l'enveloppe
  function tropCher(c) {
    const b = B(),
      M = NEO.M,
      z = avec(c, {prix: null}),
      A = filtrer(z, {a: b.addDays(M.connuLe, -364), b: M.connuLe}).filter((x) => x.v < 0),
      un = A.length >= 4 ? b.r2(b.median(A.map((x) => -x.v))) : null,
      parMoisDit = /\b(?:par|chaque|au|du|ce|le) mois\b|\bmensuel/.test(c.s0 || ''),
      F = moisFace(z, VUM()),
      pal = palier(z, VUM()),
      V = lesMois(reculM(M.vuMois, 6), b.prevM(M.vuMois))
        .filter((m) => m >= M.months[0])
        .map((m) => Math.max(0, valeur(z, filtrer(z, mPer(m))))),
      med = b.median(V) || 0,
      hab = b.r2(pal ? pal.v : med >= 5 ? med : V.length ? b.sum(V, (x) => x) / V.length : 0),
      env = enveloppeDe(z),
      E0 = env % 1 ? P(env) : P0(env),
      quoi = sujet(z);
    // la somme demandée est justement celle du mois : on juge le mois
    const inv =
        /\b(?:normale?s?|raisonnables?|corrects?|logique|honnete)\b/.test(c.s0 || '') &&
        !/\b(?:trop|beaucoup|pas (?:tres |vraiment |tellement )?(?:normal|raisonnable|correct|logique))\b/.test(c.s0 || ''),
      ON = (t) => (inv ? (/^Non/.test(t) ? t.replace(/^Non/, 'Oui') : t.replace(/^Oui/, 'Non')) : t);
    if (Math.abs(F.v - c.prix) <= 0.5 && F.n > 0)
      return REP.normal(Object.assign(avec(z, {ton: inv ? 'normal' : 'trop', per: []}), {m: 'normal'}));
    const suites = [
        ['Je peux me le permettre ?', avec(z, {m: 'acheter', prix: c.prix, per: []})],
        ['Je dépense trop là-dedans ?', avec(z, {ton: 'trop', per: []})],
        ['Mois par mois', avec(z, {m: 'evolution', per: [der12()]})]
      ],
      pm = hab >= 1 && (parMoisDit || (un != null ? c.prix > un * 4 : med >= 5));
    if (un == null && !pm) {
      const L = A.slice().reverse();
      return {
        gros: c.prix,
        phrase: L.length
          ? 'Je manque de recul : en un an, tu as payé ' +
            (L.length === 1 ? 'une seule fois' : b.plural(L.length, 'fois', 'fois')) +
            ' ' +
            quoi +
            ' : ' +
            b.etListe(L.slice(0, 3).map((x) => '<b>' + P(-x.v) + '</b> le ' + b.fj(x.date))) +
            '.'
          : "Je n'ai rien pour comparer : tu n'as rien payé " + quoi + ' depuis un an.',
        notes: [
          env
            ? 'Ton enveloppe : ' + E0 + ' par mois' + (c.prix > env + 0.5 ? ', tu la dépasserais de <b>' + P(c.prix - env) + '</b>.' : '.')
            : ''
        ],
        ops: A,
        opsVu: 5,
        suites,
        n: A.length
      };
    }
    const ref = pm ? hab : un,
      k = c.prix / ref,
      plus = A.filter((x) => -x.v >= c.prix - 0.005),
      trop = pm && env && c.prix > env * 1.05,
      face =
        k >= 1.75
          ? '<b>' + b.dec(Math.round(k * 10) / 10).replace(/,0+$/, '') + ' fois</b> '
          : k > 1.2
            ? 'un peu plus que '
            : k >= 0.8
              ? 'à peu près '
              : 'moins que ',
      nom = pm ? (pal ? 'ton mois depuis ' + b.fml(pal.m).replace(/ \d+$/, '') : 'ton mois habituel') : 'ton paiement habituel';
    return {
      gros: c.prix,
      phrase:
        '<b>' +
        ON(
          trop
            ? inv
              ? "Oui, c'est au-dessus de ton enveloppe."
              : 'Oui, par rapport à ton enveloppe.'
            : k >= 1.75
              ? "Oui, pour toi c'est beaucoup."
              : k > 1.2
                ? "Un peu plus que d'habitude."
                : k >= 0.8
                  ? "Non, c'est comme d'habitude."
                  : "Non, c'est même moins que d'habitude."
        ) +
        '</b> ' +
        P(c.prix) +
        (pm ? ' par mois ' : " d'un coup ") +
        quoi +
        ", c'est " +
        face +
        nom +
        ' (' +
        P(ref) +
        ')' +
        (env && c.prix > env + 0.5 ? ', et <b>' + P(c.prix - env) + '</b> au-dessus de ton enveloppe du mois (' + E0 + ')' : '') +
        '.',
      notes: [
        pm
          ? ''
          : plus.length
            ? "Ça t'est arrivé " + b.plural(plus.length, 'fois', 'fois') + ' en un an, sur ' + b.plural(A.length, 'paiement') + '.'
            : 'En un an, aucun de tes ' + b.plural(A.length, 'paiement') + " n'a été aussi gros.",
        env && c.prix <= env + 0.5
          ? 'Ton enveloppe : ' + E0 + ' par mois. Ça en prendrait ' + Math.round((c.prix / env) * 100) + ' %.'
          : '',
        F.v > 0.5 ? 'Ce mois-ci, tu en es à ' + P(F.v) + ' ' + quoi + '.' : '',
        pm
          ? pal
            ? ''
            : 'Mois habituel = ' + (med >= 5 ? 'le milieu' : 'la moyenne') + ' des ' + V.length + " mois d'avant."
          : 'Paiement habituel = le milieu de tes ' + b.plural(A.length, 'paiement') + ' des 12 derniers mois.'
      ],
      ops: plus.sort((x, y) => x.v - y.v),
      opsVu: 5,
      trie: true,
      suites,
      n: A.length
    };
  }
  const aPart = (R) =>
    R && (R.projets || R.dettes)
      ? 'À part : ' +
        [R.projets ? PX(R.projets) + ' de projets' : '', R.dettes ? PX(R.dettes) + ' de dettes rendues' : ''].filter(Boolean).join(' et ') +
        '.'
      : '';
  REP.pourquoi = (c) => {
    const b = B(),
      M = NEO.M,
      per = parDefaut(c, mPer(VUM()));
    // un poste, une enseigne : son mois en face de ses habitudes, et d'où vient l'écart
    if (per.un && c.ents.length) {
      const k = avec(c, {m: 'pourquoi', ton: 'pourquoi', per: c.defaut ? [] : c.per}),
        r = REP.normal(k);
      if (k.pus) c.pus = k.pus;
      return r;
    }
    if (!per.un && !per.an) return REP.normal(avec(c, {m: 'normal', ton: 'pourquoi', per: [per]}));
    if (!per.un) {
      const y = +per.a.slice(0, 4);
      return REP.comparer(avec(c, {m: 'comparer', per: [aPer(y), aPer(y - 1)]}));
    }
    const m = per.a.slice(0, 7),
      L = filtrer(c, per),
      v = valeur(c, L),
      {ms: av, cours, jv, med, G} = postesFace(c, m);
    if (av.length < 3) return Object.assign(REP.depense(c), {notes: ["Pas assez de mois avant celui-là pour dire si c'est beaucoup."]});
    const up = G.filter((g) => g.d > 0),
      d = b.r2(v - med),
      gros = L.filter((x) => x.k === 'depense' && !x.rendu)
        .sort((x, y) => x.v - y.v)
        .slice(0, 3);
    const memeDate = cours ? "d'habitude à la même date" : 'ton mois habituel',
      phrase =
        d > 0.5
          ? (cours
              ? (M.vieux ? 'Le ' + b.fj(VU()) + ', tu en étais à' : 'Au ' + b.fj(VU()) + ', tu en es à') + ' <b>'
              : maj(b.fml(m)) + " t'a coûté <b>") +
            P(v) +
            '</b> ' +
            sujet(c) +
            ', ' +
            P0(d) +
            ' de plus que ' +
            memeDate +
            ' (' +
            P0(med) +
            ')' +
            (up.length
              ? '. Ça vient surtout de : ' +
                up
                  .slice(0, 3)
                  .map((g) => '<b>' + e(g.cat) + '</b> (' + P(g.d, {signe: 0, rond: 1}).replace('>', '>+') + ')')
                  .join(', ')
              : '') +
            '.'
          : maj(b.fml(m)) +
            (cours ? " n'est pas plus cher que d'habitude" : " n'a pas été plus cher que d'habitude") +
            ' : <b>' +
            P(v) +
            '</b> ' +
            sujet(c) +
            (cours ? ' au ' + b.fj(VU()) : '') +
            ', contre ' +
            P0(med) +
            (cours ? " d'habitude à la même date." : ' pour ton mois habituel.');
    return {
      gros: v,
      phrase,
      notes: [
        gros.length
          ? 'Les trois plus gros paiements : ' + gros.map((x) => e(x.nom) + ' ' + P(-x.v) + ' (' + b.fjs(x.date) + ')').join(', ') + '.'
          : '',
        // l'argent parti ailleurs que dans la vie de tous les jours : sinon « pas plus cher que d'habitude » ne dit pas où il est passé
        sansNom(c) ? aPart(M.stat[m]) : '',
        (cours ? "D'habitude" : 'Mois habituel') +
          ' = la médiane des ' +
          b.plural(av.length, 'mois', 'mois') +
          " d'avant, poste par poste" +
          (cours ? ', arrêtés au ' + jv + '.' : '.')
      ].filter(Boolean),
      graph: {
        t: 'ecarts',
        L: G.slice(0, 7).map((g) => ({
          nom: g.cat,
          v: g.d,
          a: g.a,
          b: g.b,
          c: avec(c, {m: 'depense', ents: [{t: 'cat', v: [g.cat]}], per: [per]})
        })),
        noms: [b.fml(m), "d'habitude"]
      },
      ops: L.filter((x) => x.k === 'depense').sort((x, y) => x.v - y.v),
      opsVu: 5,
      trie: true,
      suites: [
        ["Comparer au mois d'avant", avec(c, {m: 'comparer', per: [per, mPer(b.prevM(m))]})],
        ['Tous les postes', avec(c, {m: 'top', par: 'cat', per: [per]})]
      ],
      n: L.length
    };
  };
  REP.bilan = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      per = parDefaut(c, mPer(M.cur));
    if (per.futur || per.a > M.today) return REP.solde(c);
    const L = filtrer(c, per),
      R = NEO.bilan(L),
      z = per.b > VU() ? VU() : per.b,
      i = T.idx(z),
      i0 = Math.max(0, T.idx(per.a < M.months[0] + '-01' ? M.months[0] + '-01' : per.a) - 1),
      G = NEO.grouper(
        L.filter((x) => /^(depense|rembachat|projet)$/.test(x.k)),
        (x) => x.cat
      ).filter((g) => g.v > 0),
      s1 = T.A[i],
      s0 = T.A[i0],
      gg = L.filter((x) => x.v < 0 && !x.rendu && x.k !== 'epargne_out').sort((x, y) => x.v - y.v)[0];
    if (!L.length)
      return {
        gros: 0,
        phrase:
          per.b < M.months[0]
            ? "Je n'ai aucune opération " + nomPer(per) + '. Tes relevés commencent en ' + b.fml(M.months[0]) + '.'
            : 'Rien ' +
              nomPer(per) +
              (per.b >= M.today ? ", pour l'instant" : '') +
              '.' +
              (M.vieux
                ? ' ' + maj(M.muet) + '.'
                : M.ops.length
                  ? ' Ta dernière opération : le ' + b.fj(M.ops[M.ops.length - 1].date) + '.'
                  : ''),
        ops: [],
        n: 0,
        suites: []
      };
    return {
      gros: R.dep,
      phrase:
        maj(nomPer(per)) +
        (R.dep > 0.004 ? ', tu as dépensé <b>' + P(R.dep) + '</b>' : ", tu n'as <b>rien</b> dépensé") +
        (R.recu > 0.004 ? ' et gagné <b>' + P(R.recu) + '</b>' : R.dep > 0.004 ? ', et rien gagné' : ', ni gagné') +
        finPer(c, per) +
        '.',
      notes: [
        noteAvance(c, per, L, R.recu, 'Dans ce que tu as gagné'),
        R.projets || R.dettes
          ? 'À part : ' +
            [
              R.projets ? P0(R.projets) + ' de projets' : '',
              R.dettes ? P0(R.dettes) + ' de dettes rendues' : '',
              R.prets ? P0(R.prets) + ' prêtés' : ''
            ]
              .filter(Boolean)
              .join(', ') +
            '.'
          : R.prets
            ? P0(R.prets) + ' prêtés, à rendre.'
            : '',
        Math.abs(R.entre) > 0.5
          ? R.entre > 0
            ? P0(R.entre) + ' sont venus de tes autres comptes.'
            : P0(-R.entre) + ' sont partis vers tes autres comptes.'
          : ''
      ].filter(Boolean),
      cles: [
        ['Ton compte', P(s1), z === M.today ? "aujourd'hui" : 'le ' + b.fjs(z)],
        ['Sur la période', P(s1 - s0, {signe: 1}), 'de différence'],
        G[0] ? ['Premier poste', P0(G[0].v), e(G[0].cle)] : null,
        gg ? ['Plus gros paiement', P0(-gg.v), e(gg.nom)] : null
      ].filter(Boolean),
      graph: {
        t: 'rang',
        L: G.slice(0, 6).map((g) => ({
          nom: g.cle,
          v: g.v,
          nb: g.nb,
          pc: g.v / G[0].v,
          part:
            g.v /
            Math.max(
              1,
              b.sum(G, (x) => x.v)
            ),
          teinte: (window.HORIZON || {TEINTE: {}}).TEINTE[b.groupOf(g.cle).nom],
          c: avec(c, {m: 'depense', ents: [{t: 'cat', v: [g.cle]}], per: [per]})
        }))
      },
      jour: per.un ? z : null,
      ops: montrables(c, L),
      suites: (per.un
        ? [
            ['Pourquoi ?', avec(c, {m: 'pourquoi', per: [per]})],
            ["Et le mois d'avant ?", avec(c, {per: [mPer(b.prevM(per.a.slice(0, 7)))]})],
            ['Le même mois un an avant', avec(c, {per: [mPer(reculM(per.a.slice(0, 7), 12))]})]
          ]
        : []
      )
        .filter((x) => !x[1].per[0] || x[1].per[0].a.slice(0, 7) >= M.months[0])
        .concat([['Les plus gros paiements', avec(c, {m: 'gros', per: [per]})]])
        .concat(plusieurs(c) ? [['Chez qui ?', avec(c, {m: 'top', par: 'march', per: [per]})]] : []),
      n: L.length
    };
  };
  REP.jour = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      per = c.per[0],
      i = T.idx(per.a);
    if (per.a > M.today) return REP.solde(c);
    if (i < 0) return {gros: 0, phrase: 'Tes relevés commencent en ' + b.fml(M.months[0]) + '.', ops: [], n: 0, suites: []};
    const E = T.etat(i),
      L = filtrer(avec(c, {ents: []}), per);
    return {
      gros: E.jour,
      phrase:
        maj(per.nom === "aujourd'hui" || per.nom === 'hier' ? per.nom : 'le ' + b.fjj(per.a) + ' ' + per.a.slice(0, 4)) +
        (E.jour ? ', <b>' + P(E.jour) + '</b> sont sortis' + (E.ville ? ', ' + e(aVille(E.ville)) : '') : ", rien n'est sorti") +
        // un seul paiement ce jour-là : son nom, tout de suite
        (E.jour && L.filter((o) => o.v < 0).length === 1 ? ' : ' + e(NEO.joli(L.find((o) => o.v < 0).o)) : '') +
        (per.a === M.today ? '. Tu as ' : '. Tu avais ') +
        P(E.solde) +
        b.ceSoirLa(M, per.a, E.solde, P),
      notes: M.fdm.list
        .filter((x) => x.retard && x.prevu === per.a)
        .slice(0, 2)
        .map(
          (x) => 'Prévu ce jour-là, pas encore passé : ' + e(x.label.replace(/\s*\([^)]*\)/g, '')) + ', ' + P(Math.abs(x.montant)) + '.'
        ),
      ops: L.slice().reverse(),
      opsVu: 12,
      jour: per.a,
      suites: [['Le mois entier', avec(c, {m: 'bilan', per: [mPer(per.a.slice(0, 7))]})]],
      n: L.length
    };
  };
  // « mon solde mois par mois » : ce qu'il restait le dernier soir de chaque mois
  const PAR_FIN_DE_MOIS =
    / (?:mois (?:par|apres) mois|de mois en mois|au fil des mois|evolution|evolue\w*|courbe|historique|graphique|(?:chaque|toutes les) fins? de mois|fins? de chaque mois|tous les mois|chaque mois) /;
  function soldeParMois(c, per) {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      z = b.prevM(VUM()),
      choisi = per && per.mois && !per.un ? per : null,
      soir = (m) => m + '-' + p2(b.dim(m)),
      ms = (choisi ? lesMois(choisi.a.slice(0, 7), choisi.b.slice(0, 7)) : lesMois(reculM(z, 11), z)).filter(
        (m) => m >= M.months[0] && m <= z
      ),
      V = ms.map((m) => ({m, v: b.r2(T.solde(T.idx(soir(m))))}));
    if (V.length < 2) return null;
    const haut = V.reduce((x, y) => (y.v > x.v ? y : x)),
      bas = V.reduce((x, y) => (y.v < x.v ? y : x)),
      der = V[V.length - 1],
      rouge = V.filter((x) => x.v < 0).length;
    return {
      gros: der.v,
      phrase:
        'Fin ' +
        b.fml(der.m) +
        ', tu avais <b>' +
        P(der.v) +
        '</b>' +
        (haut === der || bas === der
          ? ', la plus ' +
            (haut === der ? 'haute' : 'basse') +
            ' de ' +
            (choisi ? 'ces ' + V.length : 'tes ' + V.length + ' dernières') +
            ' fins de mois. La plus ' +
            (haut === der ? 'basse : ' + P(bas.v) + ', fin ' + b.fml(bas.m) : 'haute : ' + P(haut.v) + ', fin ' + b.fml(haut.m)) +
            '.'
          : '. Sur ' +
            V.length +
            ' fins de mois, la plus haute : ' +
            P(haut.v) +
            ', fin ' +
            b.fml(haut.m) +
            '. La plus basse : ' +
            P(bas.v) +
            ', fin ' +
            b.fml(bas.m) +
            '.'),
      notes: [
        rouge
          ? b.plural(rouge, 'fin') + ' de mois sous zéro' + (rouge > 1 && rouge === V.length ? ' : toutes.' : ', sur ' + V.length + '.')
          : 'Aucune sous zéro.',
        (M.vieux ? 'Le ' + b.fj(M.vuLe) + ', tu avais ' : "Aujourd'hui, tu as ") + P(M.solde) + '.'
      ],
      graph: {
        t: 'mois',
        signe: 1,
        L: V.map((x) => ({m: x.m, v: x.v, c: avec(c, {s0: '', per: [{a: soir(x.m), b: soir(x.m), jour: true, nom: 'fin ' + b.fml(x.m)}]})}))
      },
      ops: [],
      preuve: 'solde',
      jour: soir(der.m),
      suites: [
        ['Mon solde le plus bas', comprendre('mon solde le plus bas', null, {})],
        [
          'Et à la fin du mois ?',
          avec(c, {s0: '', per: [{a: soir(M.cur), b: soir(M.cur), jour: true, nom: 'fin ' + b.fml(M.cur), futur: true}]})
        ]
      ].filter((x) => x[1]),
      n: V.length
    };
  }
  REP.solde = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      F = M.fdm,
      per = c.per[0];
    if (PAR_FIN_DE_MOIS.test(c.s0 || '')) {
      const R = soldeParMois(c, per);
      if (R) return R;
    }
    if (!per || (per.b >= M.today && per.a <= M.today && !per.point && !(per.un && per.futur))) {
      const d = b.ecartBanque(M);
      return {
        gros: M.solde,
        // « j'ai combien sur mon compte ? » : le chiffre de ta banque d'abord, puis ce qu'elle n'a pas encore retiré
        phrase:
          (d > 0.004 && !M.vieux
            ? maj(b.banqueDit(M, P)) +
              ', mais ' +
              P(d) +
              (d < 2 ? " n'est pas encore débité" : ' ne sont pas encore débités') +
              ' : tu as vraiment <b>' +
              P(M.solde) +
              '</b>.'
            : (M.vieux ? 'Le ' + b.fj(M.vuLe) + ', tu avais <b>' : 'Tu as <b>') + P(M.solde) + '</b> ' + b.surCompte(M) + '.') +
          (M.payPerdue && M.vieux
            ? ''
            : ' Une fois payé ce qui doit tomber avant la paye, il te ' +
              (F.reste < 0 ? 'manqu' : 'rest') +
              (M.vieux ? 'ait' : 'e') +
              ' <b>' +
              P(Math.abs(F.reste)) +
              '</b>.'),
        notes: [
          d < -0.004
            ? maj(b.banqueDit(M, P)) + " : j'ai déjà ajouté ce que tu viens de recevoir."
            : d > 0.004 && M.vieux
              ? maj(b.banqueDit(M, P)) + " : j'ai déjà retiré ce qui n'était pas encore débité."
              : d > 0.004 && !/^ton appli/.test(b.banqueDit(M))
                ? 'Ton appli peut en avoir déjà retiré une partie.'
                : '',
          M.lues.sans ? P(M.lues.sans) + " sont partis sans détail : ta banque n'a pas encore dit pourquoi." : ''
        ].filter(Boolean),
        jour: M.today,
        ligne: [Math.max(0, T.vu - 30), T.paye + 20],
        ops: [],
        preuve: 'solde',
        suites: [
          ['Combien par jour ?', avec(c, {m: 'reste', per: []})],
          [
            'Et à la fin du mois ?',
            avec(c, {
              per: [
                {a: M.cur + '-' + p2(b.dim(M.cur)), b: M.cur + '-' + p2(b.dim(M.cur)), jour: true, nom: 'fin ' + b.fml(M.cur), futur: true}
              ]
            })
          ],
          [
            'Il y a un an ?',
            avec(c, {
              per: [
                {
                  a: +M.today.slice(0, 4) - 1 + M.today.slice(4),
                  b: +M.today.slice(0, 4) - 1 + M.today.slice(4),
                  jour: true,
                  nom: 'il y a un an'
                }
              ]
            })
          ]
        ],
        n: M.ops.length
      };
    }
    const d = per.point || per.b,
      i = T.idx(d),
      dit = maj(
        per.point && per.un
          ? 'le ' + b.fj(d) + ' ' + d.slice(0, 4)
          : per.jour
            ? /^(hier|avant-hier|demain|après-demain|fin|le jour|la veille|il y a)/.test(per.nom)
              ? per.nom
              : 'le ' + b.fj(d) + ' ' + d.slice(0, 4)
            : 'le ' + b.fj(d) + ' ' + d.slice(0, 4)
      );
    if (i < 0) return {gros: 0, phrase: 'Tes relevés commencent en ' + b.fml(M.months[0]) + '.', ops: [], n: 0, suites: []};
    if (i > T.N - 1)
      return {
        gros: 0,
        phrase: "Je calcule jusqu'à fin 2034, pas plus loin.",
        ops: [],
        n: 0,
        suites: [['Fin 2034', avec(c, {per: [{a: '2034-12-31', b: '2034-12-31', jour: true, futur: true, nom: 'fin 2034'}]})]]
      };
    if (i <= T.auj) {
      const E = T.etat(i),
        L = NEO.base(M).L.filter((x) => x.date === d);
      if (E.muet)
        return {
          gros: M.solde,
          court: 'je ne sais pas',
          phrase:
            '<b>Je ne sais pas.</b> ' +
            maj(M.muet) +
            '. Ce jour-là, tu avais <b>' +
            P(M.solde) +
            "</b> : c'est le dernier solde que je connais.",
          notes: ['Donne-moi le solde que ta banque affiche : je recale tout, et je te réponds pour de bon.'],
          ops: [],
          muet: 1,
          suites: [['Ma paye est arrivée ?', avec(c, {m: 'paye', arrivee: true, per: [], ents: []})]],
          n: M.ops.length
        };
      // le 1er d'un mois, « Mon mois » part du solde du matin : « au début du mois », c'est lui
      const matin = /-01$/.test(d) && i > 0 ? T.etat(i - 1).solde : E.solde,
        bouge = Math.abs(matin - E.solde) >= 0.005,
        debut = bouge && / debut /.test(' ' + (c.s0 || '') + ' '),
        S0 = debut ? matin : E.solde;
      return {
        gros: S0,
        phrase: dit + (debut ? ' au matin' : '') + ', tu avais <b>' + P(S0) + '</b>' + b.ceSoirLa(M, debut ? T.date(i - 1) : d, S0, P),
        notes: [
          bouge && d !== M.today
            ? debut
              ? 'Le soir : ' + P(E.solde) + (L.length ? ', après ' + b.plural(L.length, 'opération') : '') + '.'
              : "C'est ton solde du soir. Le matin : " + P(matin) + '.'
            : '',
          Math.abs(M.solde - S0) < 0.005
            ? M.vieux || d === M.today
              ? ''
              : "C'est pareil aujourd'hui."
            : (M.vieux ? 'Le ' + b.fj(M.vuLe) : "Aujourd'hui") + ' : ' + P(M.solde) + ', soit ' + P(M.solde - S0, {signe: 1}) + '.'
        ].filter(Boolean),
        jour: debut ? T.date(i - 1) : d,
        ligne: [Math.max(0, i - 45), Math.min(T.N - 1, i + 45)],
        ops: L,
        suites: [
          ['Ce mois-là', avec(c, {m: 'bilan', per: [mPer(d.slice(0, 7))]})],
          [
            'Un an plus tôt',
            avec(c, {per: [{a: +d.slice(0, 4) - 1 + d.slice(4), b: +d.slice(0, 4) - 1 + d.slice(4), jour: true, nom: ''}]})
          ]
        ].filter((x) => x[1].per[0].a >= M.months[0]),
        n: M.ops.length
      };
    }
    // sans nouvelles de ta banque, une paye de plus ou de moins change tout sur quelques mois
    if (M.aveugle && i <= T.auj + 100) return sansVue(c);
    const x = T.A[i],
      y = T.Bas[i],
      pres = Math.abs(x - y) < 5,
      loin = i > T.auj + 190;
    return {
      gros: x,
      bas: Math.min(x, y),
      court: pres ? P0(x) : P0(Math.min(x, y)) + ' à ' + P0(Math.max(x, y)),
      phrase:
        dit +
        ', tu devrais avoir ' +
        (pres ? 'environ <b>' + P0(x) + '</b>' : 'entre <b>' + P0(Math.min(x, y)) + '</b> et <b>' + P0(Math.max(x, y)) + '</b>') +
        '.',
      notes: [
        pres ? 'Enveloppes tenues ou rythme actuel : à cette date, ça ne change presque rien.' : NEO.etat.outils.allures(x, y).note,
        y < 0 ? 'À ton rythme actuel, tu passes sous zéro.' : x < 0 ? 'Si tu dépenses toutes tes enveloppes, tu passes sous zéro.' : '',
        loin ? "Au-delà de six mois, tout dépend de tes contrats et de tes hypothèses : c'est un ordre de grandeur." : ''
      ].filter(Boolean),
      jour: d,
      ligne: [T.auj, Math.min(T.N - 1, i + Math.max(10, Math.round((i - T.auj) * 0.25)))],
      ops: [],
      suites: [
        ['Et fin 2034 ?', avec(c, {per: [{a: '2034-12-31', b: '2034-12-31', jour: true, futur: true, nom: 'fin 2034'}]})],
        [
          "Ce qui tombe d'ici là",
          avec(c, {m: 'prochain', per: [{a: b.addDays(M.today, 1), b: d, nom: "d'ici le " + b.fj(d), futur: true}]})
        ]
      ],
      n: M.ops.length
    };
  };
  // ce que tu peux dépenser chaque mois jusqu'à z sans jamais passer sous zéro : les mois du moteur, puis les suivants calculés pareil
  function tenableJusque(z) {
    const b = B(),
      M = NEO.M,
      L = M.proj.rows.filter((r) => r.m <= z);
    if (!L.length) L.push(M.proj.rows[0]);
    for (let m = b.nextM(L[L.length - 1].m); m <= z; m = b.nextM(m))
      L.push({
        m,
        salaire: M.salaireMois(m),
        fixe: b.sum(b.obligations(M, b.addDays(m + '-01', -1), b.mdate(m, 31)), (o) => o.montant),
        ech: 0,
        det: 0
      });
    return b.vieTenable(L, M.proj.base);
  }
  // « combien je peux dépenser ce week-end ? » : ton budget du jour jusqu'à la paye, puis ce qui tient tous les mois
  function restePour(c) {
    const b = B(),
      M = NEO.M,
      F = M.fdm,
      auj = M.today,
      per = c.per[0],
      S = b.suites(M);
    if (!per || per.b <= auj || !S || M.vieux || b.diffDays(auj, per.b) > 560) return null;
    const i1 = b.diffDays(auj, per.b),
      // « d'ici vendredi » part de maintenant : aujourd'hui compte
      i0 = per.dici || per.a <= auj ? 0 : b.diffDays(auj, per.a),
      n = i1 - i0 + 1,
      avant = Math.max(0, Math.min(i1, F.jours - 1) - i0 + 1),
      apres = n - avant,
      nom = nomPer(per),
      veille = b.fj(b.addDays(M.payDate, -1)),
      hab = F.scen[1],
      cote = F.tot ? P(F.tot) + ' sont déjà mis de côté pour ' + b.plural(F.list.length, 'paiement') + ' à venir.' : '',
      suites = [
        ['Ce qui doit partir', avec(c, {m: 'prochain', pd: 0})],
        ['Ce que je vais dépenser', avec(c, {m: 'vivre', pd: 0})],
        ['Combien par jour ?', avec(c, {m: 'reste', pd: 0, per: []})]
      ];
    if (per.chaque) suites.splice(0, 2);
    if (per.chaque === 7 && F.reste >= 0) {
      const T7 = tenableJusque(M.plan.rows[M.plan.rows.length - 1].m),
        mois = b.r2((T7.v * 84) / 365.25);
      if (!apres || T7.v < 1)
        return {
          gros: b.r2(F.parJour * 7),
          phrase:
            'Tu peux dépenser <b>' + P(b.r2(F.parJour * 7)) + "</b> par semaine jusqu'au " + veille + ' : ' + P(F.parJour) + ' par jour.',
          notes: [
            'Après ta paye, environ ' + P0(mois) + " par semaine : c'est ce que tu peux tenir tous les mois.",
            "D'habitude, tu dépenses " + P(b.r2(hab.parJour * 7)) + ' par semaine.'
          ],
          ops: [],
          due: F.list,
          preuve: 'parJour',
          suites,
          n: M.ops.length
        };
      return {
        gros: mois,
        phrase:
          'Tu peux dépenser environ <b>' + P0(mois) + "</b> par semaine : c'est ce que tu peux tenir tous les mois sans passer sous zéro.",
        notes: [
          "Jusqu'à " + M.payNom + ', ton budget est de ' + P(F.parJour) + ' par jour.',
          "D'habitude, tu dépenses " + P(b.r2(hab.parJour * 7)) + ' par semaine.'
        ],
        ops: [],
        suites,
        n: M.ops.length
      };
    }
    if (F.reste < 0 && !apres) return null; // il manque déjà de l'argent : c'est la réponse
    if (!apres) {
      const v = n === F.jours ? F.reste : b.r2(F.parJour * n),
        plus = i0 > 0 && n > 1 ? b.r2(F.parJour * i0) : 0;
      return {
        gros: v,
        phrase:
          v < 0.005
            ? '<b>Rien</b> ' + nom + " : tout ce que tu as est déjà réservé jusqu'à " + M.payNom + '.'
            : n === 1
              ? maj(nom) + ', tu peux dépenser <b>' + P(v) + "</b>, ton budget d'une journée."
              : 'Tu peux ' +
                (i0 ? '' : 'encore ') +
                'dépenser <b>' +
                P(v) +
                '</b> ' +
                nom +
                ' : ' +
                P(F.parJour) +
                ' par jour pendant ' +
                b.plural(n, 'jour') +
                (i0 ? '' : ", aujourd'hui compris") +
                '.',
        notes: [
          plus ? "Ce que tu ne dépenses pas avant s'ajoute : jusqu'à " + P(b.r2(v + plus)) + " si tu ne dépenses rien d'ici là." : '',
          v >= 0.005
            ? "D'habitude, tu en dépenses " + P(b.r2(hab.parJour * n)) + (n > 1 ? ' (' + P(hab.parJour) + ' par jour).' : '.')
            : '',
          cote
        ].filter(Boolean),
        ops: [],
        due: F.list,
        preuve: 'parJour',
        suites,
        n: M.ops.length
      };
    }
    const T = tenableJusque(
        per.b.slice(0, 7) < M.plan.rows[M.plan.rows.length - 1].m ? M.plan.rows[M.plan.rows.length - 1].m : per.b.slice(0, 7)
      ),
      jour = b.r2((T.v * 12) / 365.25),
      // d'une paye à l'autre, sans rien garder pour la suite
      k = Math.max(F.jours, i0),
      fin = k <= S.clair ? S.fin(k) : null,
      max = fin == null ? 0 : b.r2((S.connu[fin] - S.connu[F.jours - 1]) / (fin - F.jours + 1)),
      long = per.chaque || n > 45,
      debut = F.reste > 0 ? F.parJour : 0,
      v = long ? T.v : debut * avant + jour * apres,
      suite = maj(b.fml(T.worst));
    const reel = Math.round(M.proj.reel),
      env = Math.round(M.proj.budVar);
    if (T.v < 1)
      return {
        gros: 0,
        phrase: "<b>Rien, si on regarde plus loin :</b> même sans aucun achat, il manquerait de l'argent en " + b.fml(T.worst) + '.',
        notes: ['Avant ta paye, ton budget est de ' + P(debut) + ' par jour.'],
        ops: [],
        suites,
        n: M.ops.length
      };
    return {
      gros: v,
      phrase: long
        ? (per.chaque ? 'Tu peux dépenser' : maj(nom) + ', tu peux dépenser') +
          ' environ <b>' +
          P0(v) +
          '</b> par mois sans passer sous zéro.'
        : n === 1
          ? maj(nom) + ', tu peux dépenser environ <b>' + P(jour) + '</b>.'
          : maj(nom) +
            ', tu peux dépenser environ <b>' +
            P0(v) +
            '</b> : ' +
            (avant
              ? (debut ? P(debut) + (avant > 1 ? ' par jour' : '') : 'rien') +
                (avant > 1 || i0 ? " jusqu'au " + veille : " aujourd'hui") +
                ', puis '
              : '') +
            P(jour) +
            ' par jour' +
            (avant ? ' après ta paye' : '') +
            '.',
      notes: [
        (long ? '' : "C'est le rythme que tu peux tenir tous les mois : environ " + P0(T.v) + ' par mois. ') +
          suite +
          ' est le mois le plus serré.',
        !long && max > jour + 1 && i1 <= (fin || 0)
          ? 'Au plus : ' + P(max) + " par jour jusqu'à la paye suivante, mais sans rien garder pour les mois d'après."
          : '',
        'À ton rythme actuel, tu dépenses ' + P0(reel) + ' par mois. Tes enveloppes en prévoient ' + P0(env) + '.'
      ].filter(Boolean),
      ops: [],
      suites,
      n: M.ops.length
    };
  }
  REP.reste = (c) => {
    const b = B(),
      M = NEO.M,
      F = M.fdm,
      pour = c.pd ? restePour(c) : null;
    if (pour) return pour;
    if (F.reste < 0)
      return {
        gros: F.reste,
        phrase: b.manque(M).dire('<b>' + P(-F.reste) + '</b>'),
        notes: [
          P(F.tot) + ' doivent partir, pour ' + P(M.solde) + ' ' + b.surCompte(M) + '.',
          M.payJour ? 'Avec elle, il te resterait ' + P(F.reste + M.salaireMois(M.payMois)) + '.' : ''
        ].filter(Boolean),
        ops: [],
        due: F.list,
        preuve: 'reste',
        suites: [['Ce qui doit tomber', avec(c, {m: 'prochain', per: []})]],
        n: M.ops.length
      };
    return {
      gros: F.parJour,
      phrase: M.vieux
        ? 'Le ' +
          b.fj(M.vuLe) +
          ', il te restait ' +
          P(F.reste) +
          ' pour ' +
          b.plural(F.jours, 'jour') +
          ', soit <b>' +
          P(F.parJour) +
          "</b> par jour jusqu'au " +
          b.fj(b.addDays(M.payTient, -1)) +
          '.'
        : F.jours === 1
          ? 'Tu peux dépenser <b>' + P(F.reste) + "</b> aujourd'hui, dernier jour avant ta paye."
          : 'Tu peux dépenser <b>' +
            P(F.parJour) +
            "</b> par jour jusqu'au " +
            b.fj(b.addDays(M.payDate, -1)) +
            '. Il te reste ' +
            P(F.reste) +
            ' pour ' +
            b.plural(F.jours, 'jour') +
            '.',
      notes: [
        F.tot ? P(F.tot) + ' sont déjà mis de côté pour ' + b.plural(F.list.length, 'paiement') + ' à venir.' : '',
        maj(e(F.scen[1].nom)) + ' (' + P(F.scen[1].parJour) + ' par jour), tu arrives à la paye avec ' + P(F.scen[1].soldePaye) + '.'
      ].filter(Boolean),
      ops: [],
      due: F.list,
      preuve: 'parJour',
      suites: [
        ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', per: []})],
        ['Et en tabac ?', null],
        ['Mes enveloppes', avec(c, {m: 'enveloppe', per: [], ents: []})]
      ].filter((x) => x[1]),
      n: M.ops.length
    };
  };
  REP.tenir = (c) => {
    const b = B(),
      M = NEO.M,
      F = M.fdm,
      L = F.scen,
      S = b.suites(M),
      hab = L.find((x) => x.id === 'hab') || L[1],
      r = S ? S.risqueDes(0, 0) : null,
      ef = S ? S.effort(0, 0, b.SUR) : null,
      r0 = S && M.prev.bilan(F.jours),
      q = b.manque(M);
    if (q)
      return {
        gros: F.reste,
        court: M.payJour ? 'oui, avec ta paye' : 'non',
        phrase: (M.payJour ? '<b>Oui, dès que ta paye est là.</b> ' : '<b>Non.</b> ') + q.dire('<b>' + P(q.v) + '</b>'),
        notes: [
          P(F.tot) + ' doivent partir, pour ' + P(M.solde) + ' ' + b.surCompte(M) + '.',
          M.payJour
            ? 'Ne dépense rien avant de la voir. Avec elle, il te resterait ' + P(F.reste + M.salaireMois(M.payMois)) + '.'
            : 'Regarde si une de ces sommes peut attendre ta paye.'
        ],
        ops: [],
        due: F.list,
        jour: b.addDays(M.payDate, -1),
        preuve: 'reste',
        suites: [['Ce qui doit tomber', avec(c, {m: 'prochain', per: [], ents: []})]],
        n: M.ops.length
      };
    const mot =
      r == null
        ? hab.soldePaye >= 0
          ? "Oui, tu tiens jusqu'à la paye"
          : 'Non, pas à ce rythme'
        : r <= b.SUR
          ? "Oui, tu tiens jusqu'à la paye"
          : r <= 0.5
            ? "Ce n'est pas gagné"
            : 'Non, pas à ta façon habituelle';
    return {
      gros: hab.soldePaye,
      phrase:
        mot +
        '. ' +
        (r == null ? '' : maj(b.risqueDit(M, r, 1)) + '. ') +
        'La veille, tu aurais ' +
        L.slice(0, 3)
          .map((x) => '<b>' + P(x.soldePaye) + '</b> ' + e(x.nom))
          .join(', ') +
        '.',
      notes: [
        'À ' +
          P(F.parJour) +
          " par jour, tu finis pile à zéro si rien n'arrive" +
          (ef != null && ef < 1 ? '. Pour être tranquille, vise ' + P(ef * hab.parJour) + ', imprévus compris' : '') +
          '.',
        r0 && r0.n
          ? 'Cette prévision a été rejouée sur ' +
            r0.n +
            ' jours de ton passé : sa fourchette avait raison ' +
            Math.round(r0.part * 100) +
            ' fois sur 100.'
          : '',
        NEO.etat ? NEO.etat.outils.finMois(c) : ''
      ].filter(Boolean),
      ops: [],
      due: F.list,
      ligne: [NEO.T.auj, NEO.T.paye + 3],
      jour: b.addDays(M.payDate, -1),
      preuve: 'scen',
      suites: [
        ['Combien par jour ?', avec(c, {m: 'reste', per: []})],
        ['Mes enveloppes', avec(c, {m: 'enveloppe', per: [], ents: []})]
      ],
      n: M.ops.length
    };
  };
  REP.enveloppe = (c) => {
    const b = B(),
      M = NEO.M,
      // « j'ai tenu mon budget en novembre ? » : un mois fini, avec ses chiffres à lui
      passe =
        c.per.length === 1 &&
        c.per[0].mois &&
        !c.per[0].an &&
        c.per[0].a.slice(0, 7) === c.per[0].b.slice(0, 7) &&
        c.per[0].b.slice(0, 7) < M.cur,
      mo = passe ? c.per[0].a.slice(0, 7) : M.cur,
      L = (M.D.enveloppes || []).map((x) => {
        const d = Math.max(0, (M.stat[mo] || {cat: {}}).cat[x.categorie] || 0);
        return {x, d, bu: b.n(x.budget), r: b.r2(b.n(x.budget) - d)};
      }),
      cats = [].concat(...c.ents.filter((x) => x.t === 'cat').map((x) => x.v)),
      S = L.filter((g) => cats.includes(g.x.categorie)),
      nj = b.dim(M.cur) - M.day + 1, // aujourd'hui compris
      // « … en courses ce week-end ? » : et ton budget de ces jours-là, tous achats compris
      Rp = c.pour && c.pour.b > M.today ? restePour(avec(c, {per: [c.pour], ents: []})) : null,
      pour =
        Rp && Rp.gros > 0
          ? 'Tous achats compris, ton budget ' +
            e(c.pour.nom) +
            ' est ' +
            (/environ/.test(Rp.phrase)
              ? "d'environ " + P0(Rp.gros) + (/par mois/.test(Rp.phrase) ? ' par mois' : '')
              : 'de ' + P(Rp.gros)) +
            '.'
          : '',
      // sans période dite : ce que tu peux dépenser par jour, tous achats compris
      Rj =
        !pour && / peu[xt]? | puis | pourrais /.test(norm(c.q || '')) && !M.aveugle && M.fdm.reste > 0
          ? 'Tous achats compris, tu peux dépenser ' + P(M.fdm.parJour) + (M.fdm.jours > 1 ? " par jour jusqu'à ta paye." : " aujourd'hui.")
          : '',
      cad = (g) => avec(c, {m: 'depense', ents: [{t: 'cat', v: [g.x.categorie]}], per: [mPer(M.cur)]}),
      // une enveloppe pleine n'est pas de l'argent libre : ce qui reste avant ta paye peut être plus petit
      libre = (r) => {
        const v = M.fdm.reste,
          q = b.manque(M);
        if (M.aveugle || !(r > 0.005) || v >= r - 0.005) return '';
        return q
          ? "Mais cet argent n'est pas vraiment libre. " + maj(q.dire('<b>' + P(q.v) + '</b>'))
          : 'Mais ' + (M.payJour ? '' : 'avant ta paye, ') + 'il ne te reste que <b>' + P(v) + '</b> en tout.';
      };
    if (passe && (S.length || !cats.length)) {
      const V = (S.length ? S : L.filter((g) => g.x.type === 'variable')).sort((x, y) => x.r - y.r),
        t = V.filter((g) => g.r < -0.005),
        s = norm(c.q || c.s0 || ''),
        tenu = / (?:tenu|tenue|tenues|tiens|respecte|respectee?s?|dans les clous|bon) /.test(s),
        ouiNon = tenu ? !t.length : t.length > 0,
        demande = tenu || / (?:depasse|depassee?s?|explose|explosee?s?|crame|cramee?s?) /.test(s),
        trop = b.sum(t, (g) => -g.r),
        reste = b.sum(V, (g) => Math.max(0, g.r));
      if (!(M.stat[mo] && M.stat[mo].ops && M.stat[mo].ops.length)) return sansVue(c);
      return {
        gros: t.length ? -trop : reste,
        court: demande ? (ouiNon ? 'oui' : 'non') : null,
        phrase:
          (demande ? '<b>' + (ouiNon ? 'Oui' : 'Non') + '</b>. ' : '') +
          maj(b.deMois ? 'en ' + b.fml(mo) : c.per[0].nom) +
          ', ' +
          (S.length
            ? P(b.sum(V, (g) => g.d)) +
              ' dépensés ' +
              sujet(c) +
              ' pour une enveloppe de ' +
              P(b.sum(V, (g) => g.bu)) +
              ' : <b>' +
              (t.length ? P(trop) + ' de trop' : P(reste) + ' de moins') +
              '</b>.'
            : t.length
              ? '<b>' +
                b.plural(t.length, 'enveloppe') +
                ' dépassée' +
                (t.length > 1 ? 's' : '') +
                '</b> sur ' +
                V.length +
                ', de ' +
                P(trop) +
                ' en tout : ' +
                b.etListe(
                  t.map((g) => e(g.x.categorie) + ' (' + P(-g.r) + ')'),
                  4
                ) +
                '.'
              : 'aucune enveloppe dépassée : il en restait <b>' + P(reste) + '</b>.'),
        notes: ["Comparé à tes enveloppes d'aujourd'hui, pas à celles de l'époque si elles ont changé."],
        graph: S.length
          ? undefined
          : {
              t: 'rang',
              L: V.map((g) => ({
                nom: g.x.categorie,
                v: g.d,
                dit: g.r < -0.005 ? P(-g.r) + ' en trop' : 'il restait ' + P(g.r),
                pc: g.bu ? Math.min(1, g.d / g.bu) : 1,
                mal: g.r < -0.005,
                c: avec(c, {m: 'depense', ents: [{t: 'cat', v: [g.x.categorie]}], per: [mPer(mo)]})
              }))
            },
        ops: S.length ? montrables(c, filtrer(c, mPer(mo))) : [],
        suites: [
          ['Et ce mois-ci ?', avec(c, {per: []})],
          ['Le bilan ' + b.deM(mo), avec(c, {m: 'bilan', ents: []})]
        ],
        n: M.stat[mo].ops.length
      };
    }
    if (cats.length && !S.length)
      return {
        gros: 0,
        phrase:
          pour || Rj
            ? "Tu n'as pas d'enveloppe " + sujet(c) + '. ' + (pour || Rj)
            : "Tu n'as pas d'enveloppe " + sujet(c) + '. Ce mois-ci, tu y as mis ' + P(valeur(c, filtrer(c, mPer(M.cur)))) + '.',
        notes: [pour || Rj ? 'Ce mois-ci, tu y as mis ' + P(valeur(c, filtrer(c, mPer(M.cur)))) + '.' : ''].filter(Boolean),
        ops: montrables(c, filtrer(c, mPer(M.cur))),
        n: 0,
        suites: (pour ? [['Mon budget ' + c.pour.nom, avec(c, {m: 'reste', pd: 1, pour: null, per: [c.pour], ents: []})]] : []).concat([
          ['Mes enveloppes', avec(c, {ents: [], per: [], pour: null})]
        ])
      };
    // un mois dont ta banque n'a encore rien montré : pleines, elles mentiraient
    if (M.vieux && !M.jourVu)
      return {
        gros: b.sum(S.length ? S : L.filter((g) => g.x.type === 'variable'), (g) => g.bu),
        court: 'je ne sais pas',
        phrase: '<b>Je ne sais pas.</b> ' + maj(M.muet) + ' : rien ' + b.deM(M.cur) + " ne m'est encore parvenu.",
        notes: ['Donne-moi le solde que ta banque affiche : je recale tout.'],
        ops: [],
        muet: 1,
        suites: [['Mois par mois', avec(c, {m: 'evolution', per: []})]],
        n: 0
      };
    if (S.length) {
      const d = b.sum(S, (g) => g.d),
        bu = b.sum(S, (g) => g.bu),
        r = b.r2(bu - d);
      return {
        gros: r,
        phrase:
          r >= 0
            ? 'Il te reste <b>' + P(r) + '</b> ' + sujet(c) + ' ce mois-ci, sur une enveloppe de ' + P(bu) + '.'
            : 'Tu as dépassé ton enveloppe ' + sujet(c) + ' de <b>' + P(-r) + '</b> : ' + P(d) + ' dépensés sur ' + P(bu) + '.',
        notes: [libre(r), r > 0 && nj > 1 ? 'Soit ' + P(r / nj) + ' par jour pendant ' + b.plural(nj, 'jour') + '.' : '', pour].filter(
          Boolean
        ),
        ops: montrables(c, filtrer(c, mPer(M.cur))),
        jauge: bu ? d / bu : 0,
        suites: [
          ['Mois par mois', avec(c, {m: 'evolution', per: []})],
          ['Toutes mes enveloppes', avec(c, {ents: [], per: []})]
        ],
        n: filtrer(c, mPer(M.cur)).length
      };
    }
    const V = L.filter((g) => g.x.type === 'variable').sort((x, y) => x.r - y.r),
      t = V.filter((g) => g.r < -0.005),
      q = /depasse/.test(c.s0 || '');
    return {
      gros: b.sum(V, (g) => Math.max(0, g.r)),
      phrase: t.length
        ? '<b>' +
          b.plural(t.length, 'enveloppe') +
          ' dépassée' +
          (t.length > 1 ? 's' : '') +
          '</b> : ' +
          t.map((g) => e(g.x.categorie) + ' (' + P(-g.r) + ' en trop)').join(', ') +
          '.' +
          (q ? '' : ' Il reste ' + P(b.sum(V, (g) => Math.max(0, g.r))) + ' dans les autres.')
        : 'Aucune enveloppe dépassée. Il reste <b>' +
          P(b.sum(V, (g) => g.r)) +
          '</b> en tout pour ' +
          (nj > 1 ? b.plural(nj, 'jour') : "aujourd'hui") +
          '.',
      notes: [libre(b.r2(b.sum(V, (g) => Math.max(0, g.r))))].filter(Boolean),
      graph: {
        t: 'rang',
        L: V.map((g) => ({
          nom: g.x.categorie,
          v: g.d,
          dit: g.r < -0.005 ? P(-g.r) + ' en trop' : 'reste ' + P(g.r),
          pc: g.bu ? Math.min(1, g.d / g.bu) : 1,
          mal: g.r < -0.005,
          c: cad(g)
        }))
      },
      ops: [],
      suites: [['Combien par jour ?', avec(c, {m: 'reste', per: []})]],
      n: (M.stat[M.cur] || {ops: []}).ops.length
    };
  };
  // ce qui doit tomber entre deux jours, pour ce que la question nomme
  function dus(c, a, z) {
    // « le remboursement à mon frère » : ce que tu lui rends à lui, pas tous tes remboursements
    if (c.ents.some(personne))
      c = Object.assign({}, c, {ents: c.ents.filter((x) => !(x.t === 'cat' && x.v.every((v) => /^Rembours/.test(v))))});
    const T = NEO.T,
      R = [],
      cats = new Set([].concat(...c.ents.filter((x) => x.t === 'cat').map((x) => x.v))),
      noms = c.ents
        .filter((x) => x.t === 'march')
        .map((x) => ' ' + NEO.plat(x.g ? x.g.nom.replace(/\(.*/, '') : '') + ' ')
        .concat(c.mots.map((w) => ' ' + w));
    // une échéance est rangée sous son propre libellé (« Solde du voyage »), pas sous le poste (« Voyage ») : tous les mots du poste doivent s'y lire
    const motsCat = [...cats]
        .map((x) =>
          NEO.plat(x)
            .split(' ')
            .filter((w) => w.length > 3)
        )
        .filter((L) => L.length),
      dansLibelle = (t) => motsCat.some((L) => L.every((w) => t.includes(' ' + w))),
      // « mes charges fixes en 2027 » : ce qui se prélève chaque mois, et les contrats qui commencent
      grps = new Set([].concat(...c.ents.filter((x) => x.t === 'grp').map((x) => x.v))),
      duGroupe = (o) =>
        grps.size > 0 &&
        (grps.has(B().groupOf(o.cat).nom) ||
          (o.e && grps.has(B().groupOf(B().posteDue(NEO.M, o.e) || o.cat).nom)) ||
          (grps.has('Charges fixes') && o.type === 'fixe') ||
          (grps.has('Projets et dettes') && o.type === 'dette')),
      gens = c.ents.length > 0 && c.ents.every(personne);
    for (let i = Math.max(0, a); i <= Math.min(T.N - 1, z); i++)
      (T.obl[i] || []).forEach((o) => {
        if (o.type === 'paye' || (c.rdv && !o.e)) return;
        if (c.ents.length || c.mots.length) {
          // un achat aidé par un proche se paie au magasin, pas au proche : une personne ne se lit pas entre parenthèses
          const nu = (x) => (gens ? String(x || '').replace(/\([^)]*\)/g, ' ') : x),
            t = ' ' + NEO.plat([nu(o.label), nu(o.cat), o.e && o.e.beneficiaire].filter(Boolean).join(' ')) + ' ',
            cm = c.ents.some(
              // ce qu'une personne t'a payé un jour ne dit rien de ce que tu lui dois : pour elle, seul son nom compte
              (x) =>
                x.t === 'march' && x.g && !personne(x) && Object.keys(x.g.cats).includes(o.cat) && !/virement|abonnement|achat/i.test(o.cat)
            );
          if (
            !cats.has(o.cat) &&
            !duGroupe(o) &&
            !(o.e && cats.has(B().posteDue(NEO.M, o.e))) &&
            !dansLibelle(t) &&
            !noms.some((w) => w.trim() && t.includes(w)) &&
            !cm &&
            !(noms.some((w) => /ta mere/.test(w)) && /maman|mere/.test(t) && !/belle mere/.test(t))
          )
            return;
          // « la pharmacie » : ta prochaine consultation n'en est pas une
          if (c.ents.length && c.ents.every((x) => x.etroit) && !c.ents.some((x) => etroitDe(x.etroit).test(t))) return;
        }
        R.push({i, o});
      });
    return R;
  }
  // « mes abonnements en juin » : ce qui aura commencé d'ici là se dit, sinon le total ne ressemble pas à celui d'aujourd'hui
  function nouveaux(c, R) {
    if (!c.ents.some((x) => x.abos)) return '';
    const b = B(),
      M = NEO.M,
      deja = new Set(M.fixes.map((r) => r.cat)),
      G = {};
    R.forEach((x) => {
      const k = x.o.pour || (x.o.e ? b.posteDue(M, x.o.e) : '') || x.o.cat;
      if (!deja.has(k) && c.ents.some((y) => y.t === 'cat' && y.v.includes(k))) G[k] = (G[k] || 0) + Math.abs(x.o.montant);
    });
    const L = Object.keys(G).sort((x, y) => G[y] - G[x]);
    return L.length ? "Avec ce qui aura commencé d'ici là : " + b.etListe(L.map((k) => e(b.min1(k)) + ', ' + P(G[k]))) + '.' : '';
  }
  REP.prochain = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      per = c.per[0],
      a = per ? Math.max(T.auj + 1, T.idx(per.a)) : T.auj + 1,
      z = per ? Math.min(T.N - 1, T.idx(per.b)) : c.ents.length ? Math.min(T.N - 1, T.auj + 400) : T.auj + 60,
      // une somme en retard n'est pas « prévue demain » : elle peut passer d'un jour à l'autre
      Q = per && per.a <= b.addDays(M.today, 1) && per.b >= M.today ? dus(c, T.auj + 1, T.auj + 1).filter((x) => x.o.retard) : [],
      // la banque se tait depuis : peut-être déjà passée, je ne la compte pas
      Q2 = Q.filter((x) => M.vieux && x.o.prevu > M.vuLe),
      Q1 = Q.filter((x) => !Q2.includes(x)),
      R1 = dus(c, a, z).filter((x) => !per || !x.o.retard),
      R = per && !per.jour && R1.length ? Q1.concat(R1) : R1,
      dit1 = (x) =>
        e(
          b.min1(
            String(x.o.label)
              .replace(/\s*\([^)]*\)/g, '')
              .split(/\s+·\s+/)[0]
          )
        ) +
        ', ' +
        P(Math.abs(x.o.montant)) +
        (x.o.prevu ? ' (prévu ' + (x.o.prevu === M.today ? "aujourd'hui" : 'le ' + b.fj(x.o.prevu)) + ')' : ''),
      // ce qui est prévu aujourd'hui n'est pas en retard : la banque a encore la journée pour le passer
      duJour = Q1.length > 0 && Q1.every((x) => x.o.prevu === M.today),
      enTout = duJour ? "prévus aujourd'hui, pas encore passés : " : "en retard, qui peuvent passer d'un jour à l'autre : ",
      enUn = duJour ? "prévu aujourd'hui, pas encore passé : " : "en retard, qui peut passer d'un jour à l'autre : ",
      nomme = duJour ? (x) => dit1(x).replace(" (prévu aujourd'hui)", '') : dit1,
      tard = Q1.length
        ? (R.length && !per.jour
            ? 'Dont ' + (Q1.length > 1 ? Q1.length + ' ' + enTout : 'un ' + enUn)
            : Q1.length > 1
              ? Q1.length +
                (duJour
                  ? " paiements prévus aujourd'hui peuvent aussi passer : "
                  : " paiements en retard peuvent aussi passer d'un jour à l'autre : ")
              : duJour
                ? "Un paiement prévu aujourd'hui peut aussi passer : "
                : "Un paiement en retard peut aussi passer d'un jour à l'autre : ") +
          b.etListe(Q1.map(nomme), 3) +
          '.'
        : '';
    // « cet abonnement la semaine prochaine ? », quand celui d'avant n'est pas encore passé
    const Qe =
        per && per.a > b.addDays(M.today, 1) && (c.ents.length || c.mots.length)
          ? dus(c, T.auj + 1, T.auj + 1).filter((x) => x.o.retard)
          : [],
      encore = Qe.length
        ? (Qe.length > 1 ? 'Pas encore passés : ' : 'Pas encore passé : ') +
          b.etListe(Qe.slice(0, 3).map(dit1)) +
          '.' +
          (M.vieux ? " Ta banque n'a rien envoyé depuis le " + b.fj(M.vuLe) + '.' : '')
        : '';
    if (!R.length) {
      // rien cette semaine : dire quand vient le suivant
      let s = c.ents.length && (per || c.rdv) ? dus(c, T.auj + 1, T.auj + 430).filter((x) => !x.o.retard)[0] || null : null;
      if (per && !c.ents.length && !c.mots.length)
        for (let i = z + 1; i < Math.min(T.N, z + 62) && !s; i++) {
          const o = (T.obl[i] || []).find((x) => x.type !== 'paye' && !x.retard);
          if (o) s = {i, o};
        }
      // « l'essence en janvier » : des achats, sans date. Ton rythme et ton enveloppe répondent
      const kx = c.ents.length === 1 && c.ents[0].t === 'cat' && !c.mots.length ? c.ents[0].v : null,
        r90 = kx ? b.parMois90(M, (o) => kx.includes(o.cat) && (o.k === 'depense' || o.k === 'rembachat')) : 0,
        ev = kx && kx.length === 1 ? NEO.enveloppe(kx[0]) : null,
        // une semaine n'est pas un mois : ton rythme, ramené aux jours demandés
        nj = per && !per.mois && per.b ? window.TEMPS.num(per.b) - window.TEMPS.num(per.a) + 1 : 0,
        part = nj > 6 && nj < 28 ? (r90 * nj) / 30.4375 : 0;
      if (!s && !c.rdv && (r90 > 3 || (ev > 0 && kx)))
        return {
          gros: r90 > 3 ? part || r90 : ev,
          phrase:
            (r90 > 3 && part
              ? 'À ton rythme, environ <b>' +
                P0(Math.max(1, part)) +
                '</b> ' +
                sujet(c) +
                ' ' +
                nomPer(per) +
                (ev > 0 ? ', pour une enveloppe de ' + (ev % 1 ? P(ev) : P0(ev)) + ' par mois' : '')
              : r90 > 3
                ? 'À ton rythme, environ <b>' +
                  P0(r90) +
                  '</b> par mois ' +
                  sujet(c) +
                  (ev > 0 ? ', pour une enveloppe de ' + (ev % 1 ? P(ev) : P0(ev)) : '')
                : 'Ton enveloppe : <b>' + (ev % 1 ? P(ev) : P0(ev)) + '</b> par mois ' + sujet(c)) + '.',
          notes: [
            "Ce sont des achats, pas un prélèvement : rien n'a de date " + (per ? nomPer(per) : 'dans les 60 prochains jours') + '.',
            r90 > 3 ? 'Ton rythme : tes 90 derniers jours.' : ''
          ],
          ops: [],
          n: 1,
          suites: [
            ['Mes dernières dépenses', avec(c, {m: 'dernier', per: []})],
            ['Tout ce qui est prévu', avec(c, {ents: [], mots: [], per: []})]
          ]
        };
      if (c.rdv && !s)
        return {
          gros: 0,
          court: 'aucun',
          phrase: '<b>Aucun rendez-vous noté</b>' + (per ? ' ' + nomPer(per) : '') + '.',
          notes: ['Je ne connais que ceux qui ont une somme à payer.'],
          ops: [],
          n: 0,
          suites: [
            ['Mes dépenses de santé', avec(c, {m: 'depense', per: [], rdv: 0})],
            ['Tout ce qui est prévu', avec(c, {ents: [], mots: [], per: [], rdv: 0})]
          ]
        };
      // « mon loyer en janvier » : il n'a pas commencé, sa date et son prix sont la réponse
      const dep = per && c.cont && NEO.contrats.depart(c.cont);
      if (dep && dep.des > per.a.slice(0, 7))
        return {
          gros: 0,
          court: 'rien',
          phrase: '<b>Rien ' + nomPer(per) + '.</b> ' + e(dep.nom) + ' : ' + P(dep.montant) + ' par mois ' + dep.quand + '.',
          notes: [],
          ops: [],
          n: 1,
          suites: [['Tout ce qui est prévu', avec(c, {ents: [], mots: [], per: []})]]
        };
      return {
        gros: 0,
        phrase:
          'Rien de prévu ' +
          (c.ents.length || c.mots.length ? sujet(c) + ' ' : '') +
          (per ? nomPer(per) : 'dans les 60 prochains jours') +
          (tard ? ', mais ' + b.min1(tard).replace('peuvent aussi', 'peuvent').replace('peut aussi', 'peut') : '.'),
        notes: [
          encore,
          flou(Q2),
          s
            ? 'Le prochain : ' +
              e(b.min1(String(s.o.label).replace(/\s*\([^)]*\)/g, ''))) +
              ', ' +
              P(Math.abs(s.o.montant)) +
              ', le ' +
              b.fj(T.date(s.i)) +
              (T.date(s.i).slice(0, 4) === M.today.slice(0, 4) ? '' : ' ' + T.date(s.i).slice(0, 4)) +
              '.'
            : ''
        ],
        ops: [],
        due: Q1.length ? Q1.map((x) => Object.assign({}, x.o, {date: T.date(x.i)})) : null,
        n: Q1.length,
        suites: [['Tout ce qui est prévu', avec(c, {ents: [], mots: [], per: []})]]
      };
    }
    const f = R[0],
      // le mois en cours : ce qui est déjà passé n'est plus à payer
      quand =
        per &&
        (per.a <= M.today && per.b > M.today && (per.an || per.mois)
          ? "d'ici la fin " + (per.an ? "de l'année" : per.a.slice(0, 7) === per.b.slice(0, 7) ? 'du mois' : 'de cette période')
          : nomPer(per)),
      tot = b.sum(R, (x) => Math.abs(x.o.montant)),
      sansP = (o) => String(o.label).replace(/\s*\([^)]*\)/g, ''),
      lab = (o) => e(sansP(o)),
      // ce que le libellé cache entre parenthèses (« tant de toi + tant d'un proche ») se dit quand on demande ce que c'est
      detail = R.length === 1 && (String(f.o.label).match(/\(([^)]*€[^)]*)\)/) || [])[1];
    return {
      gros: tot,
      phrase: per
        ? R.length === 1
          ? maj(quand) +
            (per.jour ? '' : ', un seul paiement') +
            ' : ' +
            e(b.min1(sansP(f.o))) +
            ', <b>' +
            P(tot) +
            '</b>' +
            (f.o.retard && f.o.note ? ', ' + b.min1(e(f.o.note)) : per.jour ? '' : ', le ' + b.fj(T.date(f.i))) +
            '.'
          : maj(quand) +
            ', <b>' +
            P(tot) +
            '</b> doivent partir en ' +
            b.plural(R.length, 'paiement') +
            (R.length < 4
              ? ' : ' + b.etListe(R.map((x) => e(b.min1(sansP(x.o).split(/\s+·\s+/)[0])) + ', ' + P(Math.abs(x.o.montant))))
              : '') +
            '.'
        : 'Prochain paiement : <b>' +
          lab(f.o) +
          '</b>, ' +
          P(Math.abs(f.o.montant)) +
          ', ' +
          (f.o.retard
            ? (f.o.note || '').replace(/^./, (x) => x.toLowerCase()) + '.'
            : 'le ' + b.fj(T.date(f.i)) + ' (' + NEO.dansJ(f.i - T.auj) + ').'),
      notes:
        per || R.length < 2 || c.ents.length
          ? [
              detail ? 'Le détail : ' + e(detail) + '.' : '',
              nouveaux(c, R),
              tard,
              encore,
              flou(Q2),
              // « prochain paiement de l'assurance » quand tu en as deux
              !per && c.cont && c.cont.length > 1 && R.some((x) => x.o.cat !== f.o.cat)
                ? 'Puis : ' +
                  ((x) => e(b.min1(sansP(x.o))) + ', ' + P(Math.abs(x.o.montant)) + ', le ' + b.fj(T.date(x.i)))(
                    R.find((x) => x.o.cat !== f.o.cat)
                  ) +
                  '.'
                : '',
              per && per.mois && per.a <= M.today && !c.ents.length && !c.mots.length
                ? ((L) =>
                    L.length
                      ? 'Déjà partis depuis le 1er : ' + P(-b.sum(L, (x) => x.v)) + ', en ' + b.plural(L.length, 'paiement') + '.'
                      : '')(
                    NEO.base(M).L.filter(
                      (x) => x.o.mois === per.a.slice(0, 7) && x.v < 0 && (x.grp === 'Charges fixes' || /^(?:projet|dette)$/.test(x.k))
                    )
                  )
                : '',
              // une semaine où la paye tombe aussi : le dire, sinon la liste fait peur pour rien
              per && !per.jour && !c.ents.length && !c.mots.length && !M.payAttendue
                ? ((V) =>
                    V.length > 1
                      ? 'Tes payes doivent arriver aussi : environ ' +
                        P0(b.sum(V, (x) => x.v)) +
                        ' en ' +
                        b.plural(V.length, 'versement') +
                        '.'
                      : V.length
                        ? 'Ta paye doit arriver aussi : ' +
                          P0(V[0].v) +
                          ', le ' +
                          b.fj(V[0].m === M.payMois ? M.payPrevue : V[0].d) +
                          (V[0].m === M.payMois ? '' : ' au plus tard') +
                          '.'
                        : per.a > M.today && !M.aveugle && !/paye/.test(per.nom) && enAvance(per)
                          ? 'Aucune paye ' +
                            nomPer(per) +
                            ' : ' +
                            avance(enAvance(per)) +
                            ' La prochaine : le ' +
                            b.fjj(M.payDate) +
                            ' au plus tard.'
                          : '')(payesDans(per))
                : ''
            ]
          : ['Dans les 60 jours qui viennent : ' + b.plural(R.length, 'paiement') + ', ' + P(tot) + ' en tout.'],
      ops: [],
      due: R.slice(0, 40).map((x) => Object.assign({}, x.o, {date: T.date(x.i)})),
      jour: T.date(f.i),
      suites: [
        [
          'Avant la paye',
          avec(c, {
            ents: [],
            mots: [],
            per: [{a: b.addDays(M.today, 1), b: b.addDays(M.payDate, -1), nom: 'avant ' + M.payNom, futur: true}]
          })
        ],
        ['Le mois prochain', avec(c, {ents: [], mots: [], per: [mPer(b.nextM(M.cur))]})]
      ],
      n: R.length,
      prevu: true
    };
  };
  // un poste, un commerçant, « ta voiture » : ses prélèvements à venir et ses achats à ton rythme
  // la période d'une question sur l'avenir ; sans période, un mois comme les autres : le deuxième qui vient, quand ce qui doit commencer a commencé
  const PAR_AN = {jour: 12 / 365.25, semaine: 84 / 365.25, an: 12};
  function devantToi(c) {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      un = !c.per.length,
      per = un ? mPer(b.nextM(b.nextM(M.cur))) : c.per[0],
      i0 = Math.max(T.auj, T.idx(per.a) - 1),
      i1 = Math.max(i0, Math.min(T.N - 1, T.idx(per.b))),
      encours = !un && per.a <= M.today;
    return {
      un,
      per,
      i0,
      i1,
      encours,
      // la banque se tait et une paye a pu arriver : ce qui était prévu depuis a peut-être déjà passé
      noir: !!M.aveugle && !un,
      k: (un && PAR_AN[c.par]) || 1,
      u: (un && {jour: 'par jour', semaine: 'par semaine', an: 'par an'}[c.par]) || 'par mois',
      mois:
        !encours && (per.mois || per.an)
          ? (+per.b.slice(0, 4) - +per.a.slice(0, 4)) * 12 + (+per.b.slice(5, 7) - +per.a.slice(5, 7)) + 1
          : (i1 - i0) / 30.4375,
      reste:
        "D'ici la fin " +
        (per.an
          ? "de l'année"
          : per.mois
            ? 'du mois'
            : /semaine/.test(per.nom)
              ? 'de la semaine'
              : /week-end/.test(per.nom)
                ? 'du week-end'
                : /fêtes/.test(per.nom)
                  ? 'des fêtes'
                  : 'de cette période')
    };
  }
  const flou = (L) =>
    L.length
      ? (L.length > 1 ? L.length + ' paiements prévus ces derniers jours (' : 'Un paiement prévu ces derniers jours (') +
        P0(B().sum(L, (x) => x.o.montant)) +
        (L.length > 1
          ? ") ne sont pas comptés : je ne sais pas s'ils sont déjà passés."
          : ") n'est pas compté : je ne sais pas s'il est déjà passé.")
      : '';
  function vivreDe(c) {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      {un, per, i0, i1, encours, noir, k, u, mois, reste} = devantToi(c),
      tous = dus(c, i0 + 1, i1).filter((x) => !un || /^(?:fixe|prevu)$/.test(x.o.type)),
      R = noir ? tous.filter((x) => !x.o.retard) : tous,
      prevu = b.sum(R, (x) => x.o.montant) * k,
      // ce qu'un contrat prélève n'est pas un achat : il est déjà dans les paiements prévus
      fixes = new Set(
        NEO.contrats
          .liste()
          .filter((x) => x.mensuel)
          .map((x) => x.cat)
      ),
      achat = (x) => !fixes.has(x.cat) && (x.k === 'depense' || x.k === 'rembachat'),
      c1 = avec(c, {m: 'depense', per: []}),
      nj = Math.min(90, b.diffDays(M.ops[0].date, VU()) + 1),
      r90 = (-b.sum(filtrer(c1, {a: b.addDays(VU(), 1 - nj), b: VU()}).filter(achat), (x) => x.v) * 30.4375) / nj,
      postes = c.ents.every((x) => x.t === 'cat')
        ? Array.from(new Set([].concat(...c.ents.map((x) => x.v)))).filter((y) => !fixes.has(y))
        : [],
      pleins = postes.filter((y) => NEO.enveloppe(y) > 0),
      env = b.sum(pleins, (y) => NEO.enveloppe(y)),
      D = encours && !noir ? filtrer(c1, per) : [],
      deja = -b.sum(D, (x) => x.v),
      ach = Math.max(0, r90) * mois * k,
      tot = Math.round(prevu) + Math.round(ach),
      su = sujet(c),
      // seulement des paiements : combien ; seulement des achats : à quel rythme ; les deux : la part de chacun
      partage =
        prevu > 0.5 && ach > 0.5
          ? ' : <b>' +
            P0(prevu) +
            '</b> ' +
            (un ? 'de charges' : 'déjà prévus' + (R.length > 1 ? ' (' + b.plural(R.length, 'paiement') + ')' : '')) +
            ' et <b>' +
            P0(ach) +
            "</b> d'achats, à ton rythme actuel"
          : prevu > 0.5
            ? !un && R.length > 1
              ? ', en ' + b.plural(R.length, 'paiement')
              : ''
            : ', à ton rythme actuel';
    if (tot < 1 && !(deja > 0.5)) {
      const z = filtrer(c1, toutPer())
        .filter((x) => x.v < 0)
        .pop();
      return {
        gros: 0,
        court: 'je ne sais pas',
        phrase: 'Je ne peux pas le deviner : rien ' + su + ' ces 90 derniers jours.',
        notes: [
          env > 0 ? 'Ton enveloppe prévoit ' + (env % 1 ? P(env) : P0(env)) + ' par mois.' : '',
          z ? 'La dernière fois : ' + P(-z.v) + ', le ' + b.fj(z.date) + ' ' + z.date.slice(0, 4) + '.' : ''
        ].filter(Boolean),
        ops: [],
        n: 1,
        suites: [
          ['Depuis le début', avec(c, {m: 'depense', per: [toutPer()]})],
          ['Et tout compris ?', avec(c, {m: 'vivre', ents: [], per: c.per})]
        ]
      };
    }
    return {
      gros: (deja > 0 ? Math.round(deja) : 0) + tot,
      phrase: un
        ? 'Compte environ <b>' + P0(tot) + '</b> ' + u + ' ' + su + partage + '.'
        : deja > 0.5
          ? '<b>' +
            P(deja) +
            '</b> déjà partis ' +
            su +
            ' ' +
            nomPer(per) +
            '. ' +
            reste +
            ', ' +
            (tot < 1 ? 'rien de plus à ton rythme actuel' : 'encore environ <b>' + P0(tot) + '</b>' + partage) +
            '.'
          : (encours ? reste : maj(nomPer(per))) +
            ', environ <b>' +
            P0(tot) +
            '</b> ' +
            su +
            partage +
            '.' +
            (encours && !noir ? " Rien de parti pour l'instant." : ''),
      notes: [
        r90 > 3
          ? un || (Math.abs(r90 * mois - r90) < 1 && !prevu && !encours)
            ? 'Ton rythme : tes 90 derniers jours.'
            : 'Ton rythme : ' + P0(r90) + ' par mois, vu sur tes 90 derniers jours.'
          : '',
        env > 0
          ? pleins.length > 1
            ? 'Tes enveloppes : ' +
              P0(env) +
              ' par mois' +
              (mois > 1.5 ? ', soit ' + P0(env * mois + prevu) + ' avec les paiements prévus' : '') +
              '.'
            : 'Ton enveloppe' +
              (postes.length > 1 ? ' ' + e(pleins[0]) : '') +
              ' : ' +
              (env % 1 ? P(env) : P0(env)) +
              ' par mois' +
              (mois > 1.5 ? ', soit ' + P0(env * mois) : '') +
              '.'
          : '',
        noir ? flou(tous.filter((x) => x.o.retard)) : '',
        i1 - T.auj > 190 ? "Au-delà de six mois, c'est un ordre de grandeur." : ''
      ].filter(Boolean),
      ops: D.slice().reverse(),
      opsVu: 0.5,
      due: un ? null : R.slice(0, 40).map((x) => Object.assign({}, x.o, {date: T.date(x.i)})),
      jour: un ? null : T.date(i1),
      n: R.length + D.length || 1,
      prevu: true,
      suites: [
        ['Mes dernières dépenses', avec(c, {m: 'dernier', per: []})],
        ['Et tout compris ?', avec(c, {m: 'vivre', ents: [], per: c.per})],
        ['Mois par mois', avec(c, {m: 'evolution', per: [der12()], par: 'mois'})]
      ]
    };
  }
  // « il me faut combien pour être tranquille ? » : l'avance qui manque sur ton compte jusqu'à la paye
  function vivreCalme(c) {
    const b = B(),
      M = NEO.M,
      S = b.suites(M);
    if (!S) return sansVue(c);
    const hab = M.fdm.hab,
      calme = (x) => S.risqueDes(0, -x) <= b.SUR,
      ef = S.effort(0, 0, b.SUR);
    let x = 0;
    if (!calme(0)) {
      let a = 0,
        z = 20000;
      while (z - a > 1) {
        const m = (a + z) / 2;
        if (calme(m)) z = m;
        else a = m;
      }
      x = Math.ceil(z / 5) * 5;
    }
    return {
      gros: x,
      court: x ? null : 'rien de plus',
      phrase: x
        ? 'Il te faudrait environ <b>' +
          P0(x) +
          '</b> de plus sur ton compte pour arriver tranquille à ' +
          M.payNom +
          ', à ton rythme habituel.'
        : '<b>Rien de plus.</b> À ton rythme habituel, tu arrives tranquille à ' + M.payNom + '.',
      notes: [
        maj(b.risqueDit(M, S.risqueDes(0, 0))) + '.',
        x && ef != null && ef < 1 ? 'Sans argent en plus : vise ' + P(ef * hab.parJour) + ' par jour, imprévus compris.' : '',
        'Tranquille veut dire : moins de 15 chances sur 100 de passer sous zéro avant la paye.'
      ].filter(Boolean),
      ops: [],
      due: M.fdm.list,
      jour: b.addDays(M.payDate, -1),
      preuve: 'scen',
      n: M.ops.length,
      suites: [
        ["Je tiens jusqu'à la paye ?", avec(c, {m: 'tenir', per: [], calme: 0})],
        ['Combien il me faut par mois ?', avec(c, {m: 'vivre', per: [], calme: 0})]
      ]
    };
  }
  // « combien je vais dépenser en janvier ? », « combien il me faut pour vivre ? » : ce qui est prévu ET tes achats de tous les jours, sur la même ligne du temps que tes soldes
  REP.vivre = (c) => {
    if (c.ents.length) return vivreDe(c);
    if (c.calme) return vivreCalme(c);
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      {un, per, i0, i1, encours, noir, k, u, mois, reste} = devantToi(c),
      R = [],
      perdus = [];
    let paye = 0,
      seules = 0;
    for (let i = i0 + 1; i <= i1; i++)
      (T.obl[i] || []).forEach((o) => {
        if (o.type === 'paye') paye -= o.montant;
        else if (un && !/^(?:fixe|prevu)$/.test(o.type)) seules += o.montant;
        else (noir && o.retard ? perdus : R).push({i, o});
      });
    const prevu = b.sum(R, (x) => x.o.montant) * k,
      // ce que la ligne du temps retire chaque jour, une fois la paye et les sommes prévues mises à part
      achats = (Y) => Math.max(0, Y[i0] + paye - Y[i1] - prevu / k - seules) * k,
      hab = noir ? M.plan.reel * mois : achats(T.Bas),
      env = noir ? M.plan.env * mois : achats(T.A),
      // un mois ou une année se compte comme partout : par mois de budget
      dans = (x) =>
        per.mois || per.an ? x.mois >= per.a.slice(0, 7) && x.mois <= per.b.slice(0, 7) : x.date >= per.a && x.date <= M.today,
      D = encours && !noir ? NEO.base(M).L.filter((x) => /^(?:depense|rembachat|projet|dette)$/.test(x.k) && dans(x)) : [],
      de = (y) => b.sum(D, (x) => (y.test(x.k) ? -x.v : 0)),
      deja = de(/./),
      rond = Math.round,
      // le total est la somme de ce qui est affiché
      tot = rond(prevu) + rond(hab),
      totA = rond(prevu) + rond(env),
      tes = "d'achats de tous les jours",
      part =
        '<b>' +
        P0(prevu) +
        '</b> ' +
        (un ? 'de charges' : 'déjà prévus' + (R.length > 1 ? ' (' + b.plural(R.length, 'paiement') + ')' : '')) +
        ' et <b>' +
        P0(hab) +
        '</b> ' +
        tes,
      detail = part + ', à ton rythme actuel',
      // rien de prévu : il ne reste que tes achats
      seulement = '<b>' + P0(hab) + '</b> ' + tes + ", à ton rythme actuel. Aucun paiement n'est prévu",
      suite = c.avecV || (un ? M.salaireMois(per.a.slice(0, 7)) : paye);
    // « combien je vais économiser en 2027 ? » : ce que ton compte gagne ou perd
    if (c.cote) {
      if (M.aveugle && i0 <= T.auj + 100) return sansVue(c);
      const gB = T.Bas[i1] - T.Bas[i0],
        gA = T.A[i1] - T.A[i0],
        dit = (v) => (v >= 0 ? 'ton compte gagnerait <b>' + P0(v) + '</b>' : 'ton compte perdrait <b>' + P0(-v) + '</b>');
      return {
        gros: gB,
        court: gB >= 1 ? 'environ ' + b.eur0(gB) : 'rien à ce rythme',
        phrase: (gB >= 1 ? '' : '<b>Rien, à ton rythme actuel.</b> ') + (encours ? reste : maj(nomPer(per))) + ', ' + dit(gB) + '.',
        notes: [
          (gA < gB ? 'En dépensant tes enveloppes en entier, ' : 'En tenant tes enveloppes, ') + dit(gA).replace(/<\/?b>/g, '') + '.',
          'Tout est compté : ta paye, tes charges, tes dettes et tes achats.',
          Math.max(gA, gB) < 1 ? "Pour mettre de côté, il faut gagner plus ou dépenser moins : regarde l'onglet Gagner." : ''
        ].filter(Boolean),
        ops: [],
        jour: T.date(i1),
        n: 1,
        prevu: true,
        suites: [
          ['Ce qui va partir', avec(c, {cote: 0})],
          ['Combien je peux mettre de côté ?', avec(c, {m: 'capacite', per: [], cote: 0})]
        ]
      };
    }
    if (un) {
      // une charge qui commence plus tard change la réponse : on le dit tout de suite, avec la paye de ce mois-là
      const N = NEO.contrats
          .liste()
          .filter((x) => x.mensuel && x.des > per.a.slice(0, 7))
          .sort((x, y) => (x.des < y.des ? -1 : 1)),
        m1 = N.length && N[0].des,
        plus = b.sum(N, (x) => (x.des === m1 ? x.montant : 0)),
        moisTot = k === 1 ? tot : rond(prevu / k) + rond(hab / k),
        moisA = k === 1 ? totA : rond(prevu / k) + rond(env / k),
        d = suite - moisTot,
        ecart = (v) => (Math.abs(v) < 0.5 ? "juste ce qu'il faut" : P0(Math.abs(v)) + (v > 0 ? ' de plus' : ' de moins'));
      return {
        gros: tot,
        court: c.suffit ? (d >= 50 ? 'oui' : d >= 0 ? 'tout juste' : 'pas à ce rythme') : null,
        phrase:
          c.gagne === 2
            ? (d >= 0 ? '<b>Rien de plus</b>, pour un mois ordinaire' : 'Environ <b>' + P0(-d) + '</b> de plus par mois') +
              ' : il te coûte environ ' +
              P0(moisTot) +
              ', pour ' +
              P0(suite) +
              ' de paye.'
            : c.avecV
              ? '<b>' +
                (d >= 50 ? 'Oui.' : d >= 0 ? 'Tout juste.' : 'Non, pas à ton rythme actuel.') +
                '</b> Un mois ordinaire te coûte environ <b>' +
                P0(moisTot) +
                '</b> : avec ' +
                P0(suite) +
                ', il ' +
                (d >= 0 ? 'resterait ' : 'manquerait ') +
                P0(Math.abs(d)) +
                '.'
              : c.suffit
                ? '<b>' +
                  (d >= 50 ? 'Oui.' : d >= 0 ? 'Tout juste.' : 'Non, pas à ton rythme actuel.') +
                  '</b> Un mois ordinaire te coûte environ <b>' +
                  P0(moisTot) +
                  '</b>, pour <b>' +
                  P0(suite) +
                  '</b> de paye' +
                  (Math.abs(d) < 0.5 ? '' : ' : il ' + (d > 0 ? 'reste ' : 'manque ') + P0(Math.abs(d))) +
                  '.'
                : (c.gagne ? 'Il te faut environ <b>' : 'Environ <b>') +
                  P0(tot) +
                  '</b> ' +
                  u +
                  (c.gagne ? ' pour vivre' : '') +
                  ' : ' +
                  detail +
                  '.',
        notes: [
          c.suffit || c.gagne === 2 ? maj(part.replace(/<\/?b>/g, '')) + ', à ton rythme actuel.' : '',
          Math.abs(env - hab) * (1 / k) > 5
            ? env < hab
              ? c.suffit
                ? 'En tenant tes enveloppes : ' +
                  P0(moisA) +
                  ', il ' +
                  (suite >= moisA ? 'resterait ' : 'manquerait ') +
                  P0(Math.abs(suite - moisA)) +
                  '.'
                : 'En tenant tes enveloppes : ' + P0(totA) + ' au lieu de ' + P0(tot) + '.'
              : 'Tu dépenses moins que tes enveloppes : pleines, elles feraient ' + P0(totA) + '.'
            : '',
          c.suffit || c.gagne === 2
            ? ''
            : k === 1
              ? 'Ta paye : ' + P0(suite) + ' par mois, soit ' + ecart(d) + '.'
              : 'Par mois : ' + P0(moisTot) + ', pour ' + P0(suite) + ' de paye.',
          'Dettes, projets et achats exceptionnels non comptés.',
          plus > 0
            ? maj(b.deM(m1).replace(/^(?:de |d')/, 'à partir ' + (/^d'/.test(b.deM(m1)) ? "d'" : 'de '))) +
              ', ' +
              b.min1(e(N[0].nom.replace(/\s*\([^)]*\)/g, ''))) +
              ' : ' +
              P0(plus) +
              ' de plus. Il te faudra alors environ ' +
              P0(moisTot + plus) +
              ' par mois, pour ' +
              P0(M.salaireMois(m1)) +
              ' de paye' +
              (M.salaireMois(m1) < moisTot + plus - 1 ? ' : il manquera ' + P0(moisTot + plus - Math.round(M.salaireMois(m1))) : '') +
              '.'
            : ''
        ].filter(Boolean),
        ops: [],
        n: R.length,
        prevu: true,
        suites: [
          c.avecV
            ? ['Et avec ma paye ?', avec(c, {per: [], avecV: null})]
            : (c.suffit || c.gagne) && NEO.etat
              ? ['Suis-je bien payé ?', avec(c, {m: 'bienpaye', ton: 'juge', per: [], par: null, suffit: 0, gagne: 0})]
              : null,
          ['Combien je dépense par mois ?', avec(c, {m: 'moyenne', per: [], par: 'mois', suffit: 0, gagne: 0})],
          ['Combien pour être tranquille ?', avec(c, {per: [], par: null, suffit: 0, gagne: 0, calme: 1})],
          ["Jusqu'à la paye", avec(c, {m: 'reste', per: [], par: null, suffit: 0, gagne: 0})]
        ].filter(Boolean)
      };
    }
    // la veille de la paye : « environ 0 € » ne veut rien dire
    if (tot < 1 && !noir && !(deja > 0.5) && i1 - i0 < 3)
      return {
        gros: 0,
        court: 'rien de plus',
        phrase: '<b>Rien de plus.</b> ' + (encours ? reste : maj(nomPer(per))) + ", aucun paiement n'est prévu.",
        notes: [
          M.joursAvantPaye === 1 ? 'Ta paye arrive demain, au plus tard.' : '',
          M.fdm.reste > 0 ? "Aujourd'hui, tu peux encore dépenser " + P(M.fdm.parJour) + '.' : ''
        ].filter(Boolean),
        ops: [],
        n: 1,
        prevu: true,
        suites: [
          ["Jusqu'à la paye", avec(c, {m: 'reste', per: [], par: null})],
          ['Et un mois ordinaire ?', avec(c, {per: []})]
        ]
      };
    return {
      gros: (deja > 0 ? rond(deja) : 0) + tot,
      phrase:
        deja > 0.5
          ? '<b>' +
            P0(deja) +
            '</b> sont déjà partis. ' +
            reste +
            ', encore environ ' +
            (prevu > 0.5 ? '<b>' + P0(tot) + '</b> : ' + detail : seulement) +
            '.'
          : (encours ? reste : maj(nomPer(per))) +
            ', environ ' +
            (prevu > 0.5 ? '<b>' + P0(tot) + '</b> vont partir : ' + detail : seulement) +
            '.',
      notes: [
        deja > 0.5 && de(/projet|dette/) > 0.5
          ? 'Dans ce qui est parti : ' +
            b.etListe(
              [
                [/depense|rembachat/, 'de dépenses'],
                [/projet/, 'de projets'],
                [/dette/, 'de dettes rendues']
              ]
                .filter((x) => Math.abs(de(x[0])) > 0.5)
                .map((x) => P0(de(x[0])) + ' ' + x[1])
            ) +
            '.'
          : '',
        noir ? flou(perdus) : '',
        Math.abs(env - hab) > 5
          ? env < hab
            ? 'En tenant tes enveloppes : ' + P0(totA) + ' au lieu de ' + P0(tot) + '.'
            : 'Tu dépenses moins que tes enveloppes : pleines, elles feraient ' + P0(totA) + '.'
          : '',
        // avant la paye, la vraie question est ce qu'il restera sur le compte
        !paye && !M.aveugle ? 'À ce rythme, ton compte serait à ' + P0(T.Bas[i1]) + ' ' + (per.jour ? 'ce soir-là' : 'à la fin') + '.' : '',
        suite > 0
          ? 'Il doit rentrer ' +
            P0(suite) +
            ' de paye' +
            (Math.abs(suite - tot) < 0.5
              ? ", juste ce qu'il faut"
              : ', soit ' + P0(Math.abs(suite - tot)) + (suite > tot ? ' de plus' : ' de moins') + ' que ce qui doit partir') +
            '.'
          : '',
        R.some((x) => x.o.type === 'dette')
          ? 'Dont ' + P0(b.sum(R, (x) => (x.o.type === 'dette' ? x.o.montant : 0))) + ' de dettes à rendre.'
          : '',
        i1 - i0 > 190 ? "Au-delà de six mois, tout dépend de tes contrats et de tes hypothèses : c'est un ordre de grandeur." : ''
      ].filter(Boolean),
      ops: D.slice().reverse(),
      opsVu: 0.5,
      due: R.slice(0, 40).map((x) => Object.assign({}, x.o, {date: T.date(x.i)})),
      jour: T.date(i1),
      n: R.length + D.length,
      prevu: true,
      suites: [
        per.b > M.today
          ? [
              "J'aurai combien ?",
              avec(c, {
                m: 'solde',
                per: [{a: per.b, b: per.b, nom: 'le ' + b.fj(per.b) + ' ' + per.b.slice(0, 4), jour: true, futur: true}]
              })
            ]
          : null,
        R.length ? ['Les paiements prévus', avec(c, {m: 'prochain', per: [per]})] : null,
        ['Et un mois ordinaire ?', avec(c, {per: []})]
      ].filter(Boolean)
    };
  };
  // d'où vient le montant d'une paye pas encore arrivée : ton contrat, ou une hypothèse écrite dans ton profil
  function sourcePaye(V) {
    const b = B(),
      H = (NEO.M.profil.revenus || []).filter(
        (r) => /^hypoth/i.test(String(r.statut || '')) && V.some((x) => x.m >= r.du && (!r.au || x.m <= r.au))
      ),
      h = H[0];
    return [].concat(
      V.some((x) => !H.some((r) => x.m >= r.du))
        ? ["Montant calculé depuis ton contrat : il change avec le SMIC et ton année d'apprentissage."]
        : [],
      h
        ? [
            (V[0].m >= h.du
              ? "C'est une hypothèse, pas un montant promis. "
              : 'À partir ' + b.deM(h.du) + ", c'est une hypothèse, pas un montant promis. ") +
              (h.base ? 'Elle repose sur ceci : « ' + NEO.texte(String(h.base)) + ' ».' : '')
          ]
        : []
    );
  }
  // la paye d'un mois à venir, déjà arrivée : elle manque aux versements annoncés
  function avanceA(per) {
    const b = B(),
      x = b.payesPour(NEO.M, lesMois(per.a.slice(0, 7), per.b.slice(0, 7))).avance[0];
    return x ? ['Ta paye est déjà arrivée, en avance, le ' + b.fj(x.o.date) + ' : ' + P(x.o.montant) + '. Je ne la compte pas ici.'] : [];
  }
  function payesA(c, per, V, L) {
    const b = B(),
      D = L.filter((x) => x.date >= per.a && x.date <= per.b),
      dj = b.sum(D, (x) => x.v),
      av = b.sum(V, (x) => x.v),
      un = V.length === 1 && !D.length,
      // les paliers : tant par mois, puis tant à partir de tel mois
      G = V.reduce((A, x) => {
        const g = A[A.length - 1];
        if (!g || Math.abs(g.v - x.v) >= 0.5) A.push({v: x.v, m: x.m});
        return A;
      }, []);
    return {
      gros: un ? av : dj + av,
      phrase: un
        ? 'Ta paye ' + b.deM(V[0].m) + ' : <b>' + P(av) + '</b>, le ' + b.fjj(V[0].d) + ' au plus tard.'
        : maj(nomPer(per)) +
          ', environ <b>' +
          P0(dj + av) +
          '</b> de paye' +
          (dj ? ' : ' + P0(dj) + ' déjà arrivés, ' + P0(av) + ' à venir.' : ', en ' + b.plural(V.length, 'versement') + '.'),
      notes: [].concat(
        un
          ? []
          : [
              maj(
                G.slice(0, 4)
                  .map((g, i) => (i ? 'puis ' + P0(g.v) + ' à partir ' + b.deM(g.m) : P0(g.v) + ' par mois' + (dj ? ' pour la suite' : '')))
                  .join(', ')
              ) + '.'
            ],
        un ? [] : avanceA(per),
        sourcePaye(V),
        "Je ne compte que ta paye : rien d'autre n'est annoncé."
      ),
      cles: V.slice(0, 6).map((x) => [maj(b.fml(x.m)), P0(x.v), 'le ' + b.fj(x.d) + ' au plus tard']),
      ops: D.slice().reverse(),
      jour: V[0].d,
      preuve: 'paye',
      suites: [
        ['Ma prochaine paye', avec(c, {m: 'paye', per: [], hier: null})],
        ['Ce qui doit partir', avec(c, {m: 'prochain', per: [per], hier: null})],
        ["Combien j'ai gagné cette année ?", avec(c, {m: 'recu', per: [aPer(NEO.M.cur.slice(0, 4))], ents: [], sens: 'recu', hier: null})]
      ],
      n: V.length + D.length
    };
  }
  REP.paye = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      L = NEO.base(M).L.filter((x) => x.k === 'revenu' && (x.cat === 'Revenus' || x.cat === 'Salaire')),
      p1 = !c.arrivee && c.per && c.per[0] && c.per[0].b >= M.today ? c.per[0] : null,
      V1 = p1 ? payesDans(p1) : [];
    if (V1.length && (V1.length > 1 || V1[0].m !== M.payMois || L.some((x) => x.date >= p1.a && x.date <= p1.b)))
      return payesA(c, p1, V1, L);
    const d = L[L.length - 1],
      v = M.salaireMois(M.payMois),
      n = T.paye - T.auj,
      // arrivée : celle de ce mois-ci pendant ses deux premières semaines, ou celle du mois prochain déjà là
      tot = d && NEO.fiche ? NEO.fiche.payes().find((x) => x.o === d.o && x.tot) : null,
      la = c.arrivee && d && !M.payAttendue && !M.payPerdue && b.diffDays(tot ? M.payeLe(tot.tour) : d.date, M.today) <= 14 ? d : null,
      v0 = M.payPerdue ? M.salaireMois(M.payPerdue) : v,
      attente = M.aveugle
        ? 'Ta paye de <b>' +
          P(M.salaireMois(M.payDoute)) +
          '</b> était attendue le ' +
          b.fjj(M.payDouteLe) +
          ', et ' +
          M.muet +
          '. Donne-moi ton solde : je verrai si elle est là.'
        : M.payPerdue
          ? 'Ta paye de <b>' +
            P(v0) +
            '</b> était attendue le ' +
            b.fjj(M.payeLe(M.payPerdue)) +
            ". Je ne l'ai jamais vue passer. Si elle est sur ton compte, donne-moi ton solde ; sinon, demande à ton employeur."
          : M.payJour
            ? 'Ta paye de <b>' + P(v) + '</b> ' + M.payDit + '. Si elle est sur ton compte, donne-moi ton solde.'
            : M.payAttendue
              ? 'Ta paye de <b>' + P(v) + '</b> était attendue le ' + b.fjj(M.payPrevue) + " et n'est pas encore sur ton compte."
              : '';
    if (c.arrivee)
      return {
        gros: la ? la.v : M.aveugle ? M.salaireMois(M.payDoute) : v0,
        court: la ? 'oui' : M.aveugle ? 'je ne sais pas' : M.payPerdue ? 'non' : 'pas encore',
        phrase: la
          ? '<b>Oui</b>' +
            (tot ? ', en avance' : '') +
            ' : ' +
            (la.o.environ ? 'environ ' + P(la.v, {rond: 1}) + ', lus dans ton solde' : P(la.v)) +
            ', le ' +
            b.fjj(la.date) +
            '.' +
            (tot ? " C'est celle de début " + b.MOISL[+tot.tour.slice(5) - 1] + '.' : '')
          : attente
            ? (M.aveugle ? '<b>Je ne sais pas.</b> ' : M.payPerdue ? '<b>Non.</b> ' : '<b>Pas encore.</b> ') + attente
            : "<b>Pas encore</b>, et c'est normal : " + P(v) + ' le ' + b.fjj(M.payDate) + ' au plus tard (' + NEO.dansJ(n) + ').',
        notes: [
          la && la.o.environ ? 'Ta banque donnera le chiffre exact avec le détail.' : '',
          la
            ? 'La prochaine : ' + P(v) + ', le ' + b.fjj(M.payDate) + ' au plus tard.'
            : d
              ? 'La dernière : ' + P(d.v) + ' le ' + b.fj(d.date) + '.'
              : ''
        ].filter(Boolean),
        ops: L.slice().reverse(),
        jour: la ? la.date : M.payDate,
        preuve: 'paye',
        suites: [
          ['Ma prochaine paye', avec(c, {arrivee: false})],
          ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', per: [], ents: [], arrivee: false})]
        ],
        n: L.length
      };
    if (c.pile && !M.payAttendue) {
      const X = c.pile,
        S = [];
      for (let m = M.payMois, k = 0; k < 40; k++, m = b.nextM(m))
        S.push({m, tot: k ? b.jourOuvre(m, M.payRangs.tot) : M.payDateMin, tard: M.payeLe(m), v: M.salaireMois(m)});
      const quoi = X.quoi,
        z = X.b || '9999',
        // la paye la plus proche de la date dite, avant ou après
        apresDite = S.find((s) => s.tard >= X.a),
        avantDite = S.filter((s) => s.tard < X.a).pop(),
        y =
          quoi || X.apres || !apresDite
            ? S[0]
            : avantDite && X.b && apresDite.tot > z && b.diffDays(avantDite.tard, X.a) <= b.diffDays(z, apresDite.tot)
              ? avantDite
              : apresDite,
        un = y.tot === y.tard,
        jl = b.fjj(y.tard),
        entre = un
          ? 'le ' + jl
          : 'entre le ' + (y.tot.slice(0, 7) === y.tard.slice(0, 7) ? b.fjj(y.tot).replace(/ [^ ]+$/, '') : b.fjj(y.tot)) + ' et le ' + jl,
        arrive = 'Ta paye de <b>' + P(y.v) + '</b> arrive ' + entre,
        dans = ' (' + NEO.dansJ(b.diffDays(M.today, y.tot)) + (un ? '' : ' au plus tôt') + ').';
      let T1;
      const tot = X.aucune ? enAvance(X) : null;
      if (X.aucune)
        T1 = [
          'aucune',
          '<b>Aucune paye ' +
            e(X.nom) +
            '.</b> ' +
            (tot ? maj(avance(tot)) + ' ' : '') +
            'La prochaine : <b>' +
            P(S[0].v) +
            '</b>, ' +
            entre +
            dans
        ];
      else if (quoi) {
        const part =
            ' ' +
            e(quoi.nom) +
            ' : ' +
            (quoi.v ? P(quoi.v) : '') +
            (quoi.retard
              ? ', prévu le ' +
                b.fjj(quoi.date) +
                (M.vieux ? ". Ta banque n'a rien envoyé depuis : je ne sais pas si c'est passé." : ', pas encore passé.')
              : (quoi.v ? ' ' : '') + 'le ' + b.fjj(quoi.date) + '.'),
          k = y.tard < quoi.date ? 'avant' : y.tot > quoi.date ? 'apres' : 'pile';
        T1 =
          k === 'pile'
            ? ['à un jour près', '<b>Ça se joue à un jour près.</b> ' + arrive + '.' + part]
            : (k === 'avant') === X.avant
              ? ['oui', '<b>Oui.</b> ' + arrive + '.' + part]
              : ['non', '<b>Non, ta paye arrive ' + (k === 'avant' ? 'avant' : 'après') + '.</b> ' + arrive + '.' + part];
      } else if (
        M.aveugle &&
        M.payPerdue &&
        M.payeLe(M.payPerdue) <= z &&
        (M.payeLe(M.payPerdue) >= X.a || (/^(?:en |ce mois)/.test(X.nom || '') && X.a.slice(0, 7) === M.payPerdue))
      )
        T1 = [
          'peut-être déjà là',
          '<b>Peut-être déjà là.</b> Celle ' +
            b.deMois(M.payPerdue) +
            ' était attendue le ' +
            b.fjj(M.payeLe(M.payPerdue)) +
            ' : ta banque se tait depuis le ' +
            b.fj(M.vuLe) +
            ', je ne sais pas si elle est arrivée. La suivante arrive ' +
            entre +
            '.'
        ];
      else if (d && X.b && /^(?:en |ce mois)/.test(X.nom || '') && d.date.slice(0, 7) === X.b.slice(0, 7) && y.tot > z)
        // « je vais être payé ce mois-ci ? », et la paye du mois est déjà là
        T1 = ['déjà reçue', "<b>C'est déjà fait :</b> " + P(d.v) + ' le ' + b.fj(d.date) + '. La suivante arrive ' + entre + dans];
      else
        T1 =
          y.tot >= X.a && y.tard <= z
            ? ['oui', '<b>Oui.</b> ' + arrive + '.']
            : y.tard < X.a
              ? ['non, plus tôt', '<b>Non, plus tôt.</b> ' + arrive + dans]
              : y.tot > z
                ? ['non', '<b>Non, pas ' + e(X.nom) + '.</b> ' + arrive + dans]
                : X.a === X.b && y.tard === X.a
                  ? ['oui, au plus tard', '<b>Oui, au plus tard.</b> ' + arrive + '.']
                  : ['peut-être', '<b>Peut-être.</b> ' + arrive + '.'];
      return {
        gros: y.v,
        court: T1[0],
        phrase: T1[1],
        notes: [
          M.payPerdue && T1[0] !== 'peut-être déjà là'
            ? 'Celle du ' + b.fj(M.payeLe(M.payPerdue)) + " : je ne l'ai pas vue passer" + (M.aveugle ? ', ta banque se tait.' : '.')
            : '',
          maj(M.payHabitude) + ". Le week-end et les jours fériés bancaires, aucun virement n'arrive.",
          d && T1[0] !== 'déjà reçue' && !tot ? 'La dernière : ' + P(d.v) + ' le ' + b.fj(d.date) + '.' : ''
        ].filter(Boolean),
        ops: L.slice().reverse(),
        jour: y.tard,
        preuve: 'paye',
        suites: [
          ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', pile: null})],
          y === S[0] && y.tard > M.today
            ? ["Qu'est-ce qui part avant ?", comprendre("qu'est-ce qui part avant ma paye ?", null, {})]
            : null,
          ['Suis-je bien payé ?', avec(c, {m: 'bienpaye', pile: null, ton: 'juge'})]
        ].filter(Boolean),
        n: L.length
      };
    }
    return {
      gros: v,
      phrase: M.payAttendue
        ? attente
        : 'Ta prochaine paye : <b>' + P(v) + '</b>, le ' + b.fjj(M.payDate) + ' au plus tard (' + NEO.dansJ(n) + ').',
      notes: [
        maj(M.payHabitude) + ". Le week-end et les jours fériés bancaires, aucun virement n'arrive.",
        d ? 'La dernière : ' + P(d.v) + ' le ' + b.fj(d.date) + '.' : '',
        M.payPerdue
          ? 'Celle du ' + b.fj(M.payeLe(M.payPerdue)) + " : je ne l'ai pas vue passer" + (M.aveugle ? ', ta banque se tait.' : '.')
          : '',
        "Montant calculé depuis ton contrat : il change avec le SMIC et ton année d'apprentissage."
      ].filter(Boolean),
      cles: [0, 1, 2].map((k) => {
        let m = M.payMois;
        for (let i = 0; i < [0, 6, 12][k]; i++) m = b.nextM(m);
        return [maj(b.fml(m)), P0(M.salaireMois(m)), k === 0 ? 'prochaine' : m >= M.traj.hireM ? 'hypothèse après embauche' : 'prévue'];
      }),
      ops: L.slice().reverse(),
      jour: M.payDate,
      preuve: 'paye',
      suites: [
        ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', per: [], ents: []})],
        ["Combien j'ai gagné cette année ?", avec(c, {m: 'recu', per: [aPer(M.cur.slice(0, 4))], ents: [], sens: 'recu'})]
      ],
      n: L.length
    };
  };
  // ce que tu dois encore : à la personne nommée, ou à tout le monde
  function dettesDe(c) {
    const q = c.ents.filter((x) => x.t === 'march' && x.g).map((x) => NEO.plat(x.g.nom)),
      V = (NEO.M.dettes.list || []).map((x, k) => Object.assign({k}, x)).filter((x) => x.reste > 0);
    return q.length
      ? V.filter((x) =>
          q.some((n) => {
            const t = NEO.plat(x.nom);
            return t.includes(n) || n.includes(t) || (n === 'ta mere' && /maman|mere/.test(t) && !/belle/.test(t));
          })
        )
      : V;
  }
  // « à Untel », « au garage », « pour la console » : ce que la question nomme et qu'aucune dette ne porte. L'objet du prêt compte aussi
  function aQuiDois(c) {
    const s = c.s0 || '',
      juste = (w) => new RegExp(' (?:a|au|aux|pour|envers|payer|solder) (?:mon |ma |mes |l |le |la |les |un |une )?' + w + ' ').test(s),
      W = c.mots.filter((w) => juste(NEO.plat(w))),
      N = c.ents.filter((x) => x.mot && juste(x.mot)),
      ex = !W.length && !N.length && / (?:a|envers) mon ex /.test(s);
    if (!W.length && !N.length && !ex) return null;
    const T = W.map((w) => NEO.plat(w)).concat(N.map((x) => x.mot)),
      noms = T.length
        ? (NEO.M.dettes.list || [])
            .filter(
              (x) =>
                x.reste > 0 &&
                T.every((w) =>
                  (x.prochaines || []).some((y) =>
                    (' ' + NEO.plat([y.objet, y.beneficiaire].filter(Boolean).join(' ')) + ' ').includes(' ' + w + ' ')
                  )
                )
            )
            .map((x) => x.nom)
        : [];
    return noms.length ? {noms} : {dit: ex ? 'envers ton ex' : sujet(avec(c, {per: []}))};
  }
  // à qui : « ta mère », « ta tante », ou le prénom tel que tu l'as écrit
  const aLui = (nom) =>
      /^maman$/i.test(nom)
        ? B().PERSO.proche
        : /^(?:belle[- ]m[èe]re|m[èe]re|tante|s[œo]e?ur|belle[- ]s[œo]e?ur|grand[- ]m[èe]re|cousine|copine|m[ée]m[ée])$/i.test(nom)
          ? 'ta ' + nom.toLowerCase()
          : /^(?:papa|p[èe]re|beau[- ]p[èe]re|oncle|fr[èe]re|grand[- ]p[èe]re|cousin|copain)$/i.test(nom)
            ? 'ton ' + nom.toLowerCase().replace('papa', 'père')
            : nom,
    jourAn = (d) => 'le ' + B().fj(d) + (String(d).slice(0, 4) === NEO.M.today.slice(0, 4) ? '' : ' ' + String(d).slice(0, 4));
  // ce que tu as déjà rendu : en tout, à quelqu'un, ou sur une période
  function dejaRendu(c) {
    const b = B(),
      M = NEO.M,
      D = M.dettes,
      L = D.list.filter((x) => !c.noms.length || c.noms.includes(x.nom)),
      per = (c.per || [])[0] || null,
      F = [].concat(
        ...L.map((x) =>
          (x.faits || [])
            .map((o) => ({x, o, v: -b.n(o.montant), d: String(o.date).slice(0, 10), m: o.mois}))
            .concat((x.autrement || []).map((y) => ({x, v: b.n(y.montant), d: String(y.date).slice(0, 10), m: String(y.date).slice(0, 7)})))
        )
      ),
      // un mois entier suit le mois du budget, comme partout ailleurs
      dans = (y) => !per || (per.mois || per.an ? y.m >= per.a.slice(0, 7) && y.m <= per.b.slice(0, 7) : y.d >= per.a && y.d <= per.b),
      V = F.filter(dans),
      t = b.r2(b.sum(V, (y) => y.v)),
      reste = b.r2(b.sum(L, (x) => x.reste)),
      total = b.r2(b.sum(L, (x) => x.total)),
      un = L.length === 1 && c.noms.length ? L[0] : null,
      pro = []
        .concat(...L.map((x) => (x.prochaines || []).map((y) => ({x, d: String(y.date).slice(0, 10), v: b.n(y.montant)}))))
        .sort((p, q) => (p.d < q.d ? -1 : 1))[0],
      qui = L.map((x) => [
        x,
        b.r2(
          b.sum(
            V.filter((y) => y.x === x),
            (y) => y.v
          )
        )
      ]).filter((y) => y[1] > 0),
      S = new Set(V.map((y) => y.o).filter(Boolean)),
      suivant = pro ? 'Prochain versement : ' + P(pro.v) + ' à ' + e(aLui(pro.x.nom)) + ', ' + jourAn(pro.d) + '.' : '',
      quand = per ? ' ' + nomPer(per) : '';
    return {
      gros: t,
      phrase: per
        ? t > 0
          ? 'Tu as rendu <b>' +
            P(t) +
            '</b>' +
            (un ? ' à ' + e(aLui(un.nom)) : '') +
            quand +
            (qui.length > 1
              ? ' : ' + b.etListe(qui.map((y) => P(y[1]) + ' à ' + e(aLui(y[0].nom))))
              : !un && qui.length
                ? ', à ' + e(aLui(qui[0][0].nom))
                : '') +
            '.'
          : '<b>Rien rendu</b>' + (un ? ' à ' + e(aLui(un.nom)) : '') + quand + '.'
        : t > 0
          ? reste > 0
            ? 'Tu as déjà rendu <b>' +
              P(t) +
              '</b>' +
              (un ? ' à ' + e(aLui(un.nom)) : '') +
              ' sur ' +
              P(total) +
              '. Il te reste ' +
              P(reste) +
              ' à rendre.'
            : '<b>Tout est rendu</b>' + (un ? ' à ' + e(aLui(un.nom)) : '') + ' : ' + P(t) + '.'
          : '<b>Rien encore' + (un ? ' à ' + e(aLui(un.nom)) : '') + ' :</b> il te reste ' + P(reste) + ' à rendre.',
      notes: [
        !un && !per && qui.length > 1
          ? qui
              .map((y) => e(maj(aLui(y[0].nom))) + ' : ' + P(y[1]) + (y[0].reste > 0 ? ' sur ' + P(y[0].total) : ', tout est rendu') + '.')
              .join(' ')
          : '',
        per && reste > 0 ? 'Il te reste ' + P(reste) + ' à rendre en tout.' : '',
        suivant
      ],
      ops: S.size
        ? NEO.base(M)
            .L.filter((x) => S.has(x.o))
            .reverse()
        : [],
      preuve: 'dettes',
      n: V.length,
      suites: [
        ["Ce qu'il me reste à rendre", avec(c, {rendu: null, per: [], ents: c.ents})],
        per ? ['Depuis le début', avec(c, {per: []})] : null
      ].filter(Boolean)
    };
  }
  REP.dettes = (c) => {
    const b = B(),
      M = NEO.M,
      D = M.dettes;
    if (c.rendu && D) return dejaRendu(c);
    // « combien … m'a prêté ? » : le prêt d'abord, puis ce qu'il en reste, même s'il est fini
    if (c.prete && D && D.list.length) {
      const Lp = c.noms && c.noms.length ? D.list.filter((x) => c.noms.includes(x.nom)) : D.list,
        tp = b.r2(b.sum(Lp, (x) => x.total)),
        rr = b.r2(b.sum(Lp, (x) => x.rendu)),
        rs = b.r2(tp - rr),
        seul = c.noms && c.noms.length === 1,
        R = rs > 0 ? REP.dettes(avec(c, {prete: null})) : dejaRendu(avec(c, {prete: null, rendu: 1, noms: c.noms || []}));
      return Object.assign(R, {
        gros: tp,
        court: null,
        phrase:
          (seul ? e(maj(aLui(c.noms[0]))) + " t'a prêté" : "On t'a prêté") +
          ' <b>' +
          P(tp) +
          '</b>' +
          (rs <= 0
            ? ', et tu as tout rendu.'
            : rr > 0
              ? '. Tu en as déjà rendu ' + P(rr) + ', il reste ' + P(rs) + '.'
              : ". Rien n'est encore rendu."),
        // plusieurs prêteurs : chacun, avec sa somme
        notes: (!seul && Lp.length > 1
          ? [Lp.map((x) => e(maj(aLui(x.nom))) + ' : ' + P(x.total) + (x.reste > 0 ? '' : ', tout est rendu') + '.').join(' ')]
          : []
        ).concat(R.notes || []),
        suites: (rs > 0 ? [["Ce qu'il me reste à rendre", avec(c, {prete: null})]] : []).concat(R.suites || [])
      });
    }
    if (!D || D.reste <= 0) return {gros: 0, phrase: 'Tu ne dois plus rien à personne.', ops: [], n: 0, suites: []};
    const q = c.ents.filter((x) => x.t === 'march' && x.g),
      sel =
        c.noms && c.noms.length
          ? D.list.map((x, k) => Object.assign({k}, x)).filter((x) => c.noms.includes(x.nom) && x.reste > 0)
          : dettesDe(c);
    // « je dois combien à Untel ? » : un nom que je ne connais pas n'a pas droit au total de tout le monde
    const inconnu = q.length || (c.noms && c.noms.length) ? null : aQuiDois(c);
    if (inconnu && inconnu.noms) return REP.dettes(Object.assign({}, c, {noms: inconnu.noms, mots: [], ents: []}));
    if ((q.length && !sel.length) || inconnu)
      return {
        gros: 0,
        phrase: inconnu ? '<b>Rien.</b> Je ne vois aucune dette ' + inconnu.dit + '.' : 'Tu ne dois rien ' + sujet(c) + '.',
        notes: [
          'En tout, il te reste ' +
            P(D.reste) +
            ' à rendre, à ' +
            b.etListe(D.list.filter((x) => x.reste > 0).map((x) => e(aLui(x.nom)))) +
            '.'
        ],
        ops: [],
        n: 0,
        suites: [['Toutes mes dettes', avec(c, {ents: [], mots: []})]]
      };
    const r = b.r2(b.sum(sel, (x) => x.reste)),
      pr = []
        .concat(
          ...sel.map((x) =>
            (x.prochaines || []).map((y) => ({e: y, date: String(y.date).slice(0, 10), montant: b.n(y.montant), nom: x.nom}))
          )
        )
        .sort((x, y) => (x.date < y.date ? -1 : 1)),
      der = pr[pr.length - 1],
      pp = c.per && c.per[0] && (c.per[0].b > M.today || (c.per[0].a === M.today && c.per[0].b === M.today)) ? c.per[0] : null,
      dp = pp ? pr.filter((x) => x.date >= pp.a && x.date <= pp.b) : [];
    // « combien je vais rembourser en 2027 ? »
    if (pp) {
      const parQui = sel.map((x) => [x.nom, dp.filter((y) => y.nom === x.nom)]).filter((x) => x[1].length),
        s = b.sum(dp, (x) => x.montant);
      return {
        gros: s,
        phrase: dp.length
          ? maj(nomPer(pp)) +
            ', <b>' +
            P(s) +
            '</b> à rendre' +
            (parQui.length > 1 ? ' : ' : '') +
            b.etListe(
              parQui.map(
                (x) =>
                  (parQui.length > 1 ? P(b.sum(x[1], (y) => y.montant)) : '') +
                  ' à ' +
                  e(aLui(x[0])) +
                  (x[1].length > 1 ? ' en ' + b.plural(x[1].length, 'fois', 'fois') : ', le ' + b.fj(x[1][0].date))
              )
            ) +
            '.'
          : 'Rien à rendre ' + nomPer(pp) + (q.length ? ' ' + sujet(c) : '') + '.',
        notes: [
          'En tout, il te reste ' + P(r) + ' à rendre' + (der ? ", jusqu'au " + b.fj(der.date) + ' ' + der.date.slice(0, 4) : '') + '.'
        ],
        cles: dp.slice(0, 6).map((x) => [e(x.nom), P(x.montant), 'le ' + b.fj(x.date) + ' ' + x.date.slice(0, 4)]),
        ops: [],
        preuve: 'dettes',
        jour: dp[0] ? dp[0].date : null,
        suites: [
          ['Toutes mes dettes', avec(c, {per: [], ents: []})],
          ['Ce qui va partir', avec(c, {m: 'vivre', ents: []})]
        ],
        n: dp.length,
        prevu: true
      };
    }
    // « combien je rembourse par mois ? » : chaque mois a sa somme, et les mois pareils se disent ensemble
    if (pr.length && !c.rythme && / (?:par|chaque|tous les) mois | mois (?:par|apres) mois /.test(c.s0 || '')) {
      const V = lesMois(pr[0].date.slice(0, 7), der.date.slice(0, 7))
          .map((m) => ({m, L: pr.filter((x) => x.date.slice(0, 7) === m)}))
          .filter((x) => x.L.length)
          .map((x) => Object.assign(x, {v: b.r2(b.sum(x.L, (y) => y.montant))})),
        S = [];
      V.forEach((x) => {
        const z = S[S.length - 1];
        if (z && Math.abs(z.v - x.v) < 0.005 && b.nextM(z.b) === x.m) {
          z.b = x.m;
          z.n++;
        } else S.push({a: x.m, b: x.m, v: x.v, n: 1});
      });
      let an = '';
      // l'année ne se redit que quand elle change
      const mo = (m) => {
          const t = m.slice(0, 4) === an ? b.fml(m).replace(/ \d+$/, '') : b.fml(m);
          an = m.slice(0, 4);
          return t;
        },
        dit = (x) =>
          P(x.v) +
          (x.n === 1
            ? ' en ' + mo(x.a)
            : x.n === 2
              ? ' par mois en ' + mo(x.a) + ' et ' + mo(x.b)
              : ' par mois ' +
                (x.a.slice(0, 4) === x.b.slice(0, 4) ? b.deMois(x.a) : b.deM(x.a)) +
                ' à ' +
                ((an = x.a.slice(0, 4) === x.b.slice(0, 4) ? '' : an), mo(x.b))),
        D = S.map(dit),
        vs = V.map((x) => x.v),
        lo = Math.min(...vs),
        hi = Math.max(...vs);
      return {
        gros: S.length === 1 ? S[0].v : null,
        court: S.length === 1 ? null : 'de ' + P0(lo) + ' à ' + P0(hi),
        phrase:
          (S.length === 1 && S[0].n > 1
            ? 'Tu rends <b>' + P(S[0].v) + "</b> par mois, jusqu'en " + b.fml(S[0].b)
            : (S.length > 1 ? '<b>Ça change selon le mois.</b> ' : 'Tu rends ') +
              (D.length > 1 ? D.slice(0, -1).join(', ') + ', puis ' + D[D.length - 1] : D[0])) + '.',
        notes: [
          'En tout, il te reste ' + P(r) + ' à rendre, en ' + b.plural(pr.length, 'versement') + '.',
          sel.length > 1
            ? sel
                .map(
                  (x) =>
                    e(maj(aLui(x.nom))) +
                    ' : ' +
                    P(x.reste) +
                    (((x.prochaines || []).length > 1 && ', en ' + x.prochaines.length + ' fois') || '')
                )
                .join('. ') + '.'
            : ''
        ],
        graph:
          V.length > 1 ? {t: 'mois', L: V.map((x) => ({m: x.m, v: x.v, nb: x.L.length, c: avec(c, {s0: '', per: [mPer(x.m)]})}))} : null,
        ops: [],
        preuve: 'dettes',
        jour: pr[0].date,
        suites: [
          ['Toutes mes dettes', avec(c, {s0: '', per: [], ents: []})],
          ["Combien j'ai déjà rendu ?", avec(c, {s0: '', rendu: 1, noms: c.noms || (q.length ? sel.map((x) => x.nom) : []), per: []})]
        ],
        n: pr.length,
        prevu: true
      };
    }
    // « ma plus grosse dette ? »
    const taille = / plus petite? | moins (?:grosse?|grande?|lourde?|elevee?) /.test(c.s0 || '')
      ? 'petite'
      : / plus (?:grosse?|grande?|lourde?|elevee?) /.test(c.s0 || '')
        ? 'grosse'
        : null;
    if (taille && sel.length) {
      const X = sel.slice().sort((x, y) => (taille === 'grosse' ? y.reste - x.reste : x.reste - y.reste)),
        x0 = X[0];
      return {
        gros: x0.reste,
        phrase:
          (sel.length > 1 ? 'Ta plus ' + taille + ' dette : ' : "Tu n'as plus qu'une dette : ") +
          '<b>' +
          P(x0.reste) +
          '</b> à rendre à ' +
          e(aLui(x0.nom)) +
          (sel.length > 1 ? ', sur ' + P(r) + ' en tout' : '') +
          '.',
        notes: [
          X.length > 1 ? 'Ensuite : ' + b.etListe(X.slice(1, 4).map((x) => e(aLui(x.nom)) + ', ' + P(x.reste))) + '.' : '',
          (x0.prochaines || []).length
            ? 'Prochain versement : ' + P(b.n(x0.prochaines[0].montant)) + ', ' + jourAn(String(x0.prochaines[0].date).slice(0, 10)) + '.'
            : ''
        ],
        graph: {
          t: 'rang',
          L: X.map((x) => ({
            nom: x.nom,
            v: x.reste,
            pc: x.reste / Math.max(...X.map((y) => y.reste)),
            dit: 'reste ' + P(x.reste),
            dette: x.k
          }))
        },
        ops: [],
        preuve: 'dettes',
        suites: [
          ['Toutes mes dettes', avec(c, {s0: '', per: [], ents: []})],
          ['Combien par mois ?', avec(c, {s0: ' par mois ', per: [], ents: []})]
        ],
        n: pr.length,
        prevu: true
      };
    }
    // « si je rembourse 100 € par mois » : combien de versements, et le dernier
    if (c.rythme && r > 0) {
      const {v, u} = c.rythme,
        nb = Math.ceil(b.r2(r / v) - 0.0001),
        a_ = q.length ? ' ' + sujet(c) : '';
      let fin = M.cur;
      if (u === 'mois') for (let i = 0; i < Math.min(nb, 1200); i++) fin = b.nextM(fin);
      else fin = b.addDays(M.today, Math.min(nb, 5000) * 7).slice(0, 7);
      return {
        gros: null,
        court: u === 'mois' ? b.plural(nb, 'mois', 'mois') : b.plural(nb, 'semaine'),
        phrase:
          'À <b>' +
          P(v) +
          '</b> par ' +
          u +
          ', tu aurais tout rendu' +
          a_ +
          ' en <b>' +
          (u === 'mois' ? b.plural(nb, 'mois', 'mois') : b.plural(nb, 'semaine')) +
          '</b>, en ' +
          b.fml(fin) +
          '.',
        notes: [
          'Il te reste ' +
            P(r) +
            ' à rendre' +
            a_ +
            (der ? ', et ton plan finit le ' + b.fj(der.date) + ' ' + der.date.slice(0, 4) : '') +
            '.',
          'Cet argent est déjà compté dans tes prévisions : ce rythme change les dates, pas ce que tu auras au bout.'
        ],
        cles: pr.slice(0, 4).map((x) => ['Prévu ' + jourAn(x.date), P(x.montant), e(maj(aLui(x.nom)))]),
        ops: [],
        preuve: 'dettes',
        jour: pr[0] ? pr[0].date : null,
        suites: [
          ['Ce que je dois' + a_, avec(c, {rythme: null, s0: ''})],
          ['Combien par mois ?', avec(c, {rythme: null, s0: ' par mois '})]
        ],
        n: pr.length,
        prevu: true
      };
    }
    const quand = der && /\b(quand|fini|finir|date|combien de temps)\b/.test(c.s0 || '');
    return {
      gros: r,
      phrase: quand
        ? 'Tu auras fini de rembourser' +
          (q.length ? ' ' + sujet(c).replace(/^à /, '') : '') +
          ' le <b>' +
          b.fj(der.date) +
          ' ' +
          der.date.slice(0, 4) +
          "</b>. D'ici là, il reste " +
          P(r) +
          ' à rendre.'
        : 'Il te reste <b>' +
          P(r) +
          '</b> à rendre' +
          (q.length ? ' ' + sujet(c) : '') +
          (der ? ", et c'est fini le " + b.fj(der.date) + ' ' + der.date.slice(0, 4) : '') +
          '.',
      notes: pr[0]
        ? [
            'Prochain versement : ' +
              P(pr[0].montant) +
              ' à ' +
              e(aLui(pr[0].nom)) +
              ', ' +
              b.quandDu(M, pr[0].e) +
              (pr[0].date > M.today ? ' ' + pr[0].date.slice(0, 4) : '') +
              '.'
          ]
        : [],
      graph: {
        t: 'rang',
        L: sel.map((x) => ({
          nom: x.nom,
          v: x.reste,
          pc: x.rendu + x.reste ? x.rendu / (x.rendu + x.reste) : 0,
          dit: 'reste ' + P(x.reste),
          dette: x.k
        }))
      },
      ops: [],
      preuve: 'dettes',
      jour: pr[0] ? pr[0].date : null,
      suites: [["Combien j'ai déjà rendu ?", avec(c, {rendu: 1, noms: c.noms || (q.length ? sel.map((x) => x.nom) : []), per: []})]],
      n: pr.length,
      prevu: true
    };
  };
  /* ce que les abonnements ont vraiment coûté sur une période : les mêmes paiements que l'orbite, arrêtés compris */
  const abosPasses = (c, p, parM) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      R = NEO.abos(M).filter((a) => a.L.length),
      W = new Set(filtrer(avec(c, {m: 'depense', ents: [], mots: []}), p)),
      G = R.map((a) => ({a, L: a.L.filter((x) => W.has(x))}))
        .filter((g) => g.L.length)
        .map((g) => Object.assign(g, {v: b.r2(-b.sum(g.L, (x) => x.v))}))
        .sort((x, y) => y.v - x.v),
      t = b.r2(b.sum(G, (g) => g.v)),
      N = b.sum(G, (g) => g.L.length),
      dans = new Set([].concat(...R.map((a) => a.L))),
      // chez les mêmes, mais ce n'est pas l'abonnement : on le dit plutôt que de le cacher
      RC = new Set(M.fixes.map((r) => r.cat).filter((k) => k !== 'Frais bancaires')),
      X = [...W].filter((x) => x.v < 0 && RC.has(x.cat) && !dans.has(x)),
      an = G.filter((g) => g.a.an),
      FX = M.fixes, // celles de tes relevés, et celles qui viennent de commencer
      FP = b.postesFixes(M, p.b.slice(0, 7)), // et celles qui auront commencé avant la fin de la période
      deFX = (o) => /^(?:fixe|prevu|echeance)$/.test(o.type) && FP.includes(o.pour || (o.e ? b.posteDue(M, o.e) : '') || o.cat),
      suite = p.b > M.today && !/^depuis /.test(p.nom),
      V =
        suite && !M.aveugle
          ? dus(avec(c, {ents: [], mots: [], per: []}), T.auj + 1, Math.min(T.N - 1, T.idx(p.b))).filter((x) => deFX(x.o))
          : [],
      v = b.r2(b.sum(V, (x) => Math.abs(x.o.montant))),
      nx =
        suite && !V.length && !M.aveugle ? dus(avec(c, {ents: [], mots: [], per: []}), T.auj + 1, T.auj + 45).find((x) => deFX(x.o)) : null,
      // combien de mois entiers dans la période : de quoi donner une moyenne
      pleins = p.mois || p.an ? lesMois(p.a.slice(0, 7), p.b.slice(0, 7)).filter((m) => m < M.cur && m > M.months[0]) : [],
      // « mois par mois » : la même somme, un mois après l'autre
      parMois = (m) =>
        b.r2(
          -b.sum(G, (g) =>
            b.sum(
              g.L.filter((x) => x.mois === m),
              (x) => x.v
            )
          )
        ),
      VM = parM && pleins.length > 2 ? pleins.map((m) => ({m, v: parMois(m)})) : [],
      hautM = VM.length ? VM.reduce((x, y) => (y.v > x.v ? y : x)) : null,
      basM = VM.length ? VM.reduce((x, y) => (y.v < x.v ? y : x)) : null,
      q = nomPer(p),
      nomX = (o) => e(o.label.split(' (')[0]);
    const jm =
      pleins.length > 1
        ? b.r2(
            b.sum(
              G,
              (g) =>
                -b.sum(
                  g.L.filter((x) => pleins.includes(x.mois)),
                  (x) => x.v
                )
            ) / pleins.length
          )
        : 0;
    return {
      gros: t,
      phrase:
        (N
          ? "Tes abonnements t'ont coûté <b>" + P(t) + '</b> ' + q + ', en ' + (N > 1 ? N + ' paiements' : 'un seul paiement') + '.'
          : "Aucun abonnement n'est passé " + q + '.') +
        (V.length
          ? ' Encore <b>' +
            P(v) +
            '</b> à venir : ' +
            b.etListe(
              V.map((x) => nomX(x.o) + ' (' + P(Math.abs(x.o.montant)) + ')'),
              3
            ) +
            '.'
          : nx && N
            ? " Plus aucun d'ici le " + b.fj(p.glisse ? M.cur + '-' + p2(b.dim(M.cur)) : p.b) + '.'
            : ''),
      notes: [
        jm
          ? 'En moyenne, <b>' +
            P(jm) +
            '</b> par mois entier.' +
            (hautM
              ? ' Le mois le plus haut : ' +
                b.fml(hautM.m) +
                ', ' +
                P(hautM.v) +
                '. Le plus bas : ' +
                b.fml(basM.m) +
                ', ' +
                P(basM.v) +
                '.'
              : '')
          : '',
        an.length ? 'Dedans, payé une fois par an : ' + b.etListe(an.map((g) => e(g.a.nom) + ', ' + P(g.v))) + '.' : '',
        nouveaux({ents: [{t: 'cat', v: FP, abos: true}]}, V),
        "Aujourd'hui, tu en as " + FX.length + ' en cours : ' + P(b.sum(FX, (r) => r.montant)) + ' par mois.',
        X.length
          ? 'Chez les mêmes, en dehors de ces abonnements : ' +
            b.etListe(X.slice(0, 3).map((x) => e(NEO.joli(x.o)) + ', ' + P(-x.v) + ' le ' + b.fj(x.date))) +
            (X.length > 3 ? ', entre autres.' : '.')
          : '',
        nx
          ? 'Le prochain : ' +
            nomX(nx.o) +
            ', ' +
            P(Math.abs(nx.o.montant)) +
            ', ' +
            (nx.o.retard && nx.o.prevu ? 'prévu le ' + b.fj(nx.o.prevu) + ', pas encore passé' : 'le ' + b.fj(T.date(nx.i))) +
            '.'
          : ''
      ],
      graph: VM.length
        ? {
            t: 'mois',
            L: VM.concat(p.b >= M.cur + '-01' ? [{m: M.cur, v: parMois(M.cur)}] : []).map((x) => ({
              m: x.m,
              v: x.v,
              nb: b.sum(G, (g) => g.L.filter((y) => y.mois === x.m).length),
              enCours: x.m === M.cur,
              c: avec(c, {m: 'abos', s0: '', per: [mPer(x.m)]})
            }))
          }
        : G.length
          ? {
              t: 'rang',
              L: G.map((g) => ({
                nom: g.a.nom,
                v: g.v,
                pc: g.v / G[0].v,
                dit: P(g.v) + (g.L.length > 1 ? ', ' + g.L.length + ' fois' : ', le ' + b.fj(g.L[0].date)) + (g.a.vit ? '' : ', arrêté'),
                abo: g.a.rec >= 0 ? g.a.rec : undefined
              }))
            }
          : null,
      ops: [].concat(...G.map((g) => g.L)).sort((x, y) => y.i - x.i),
      suites: [
        ["Mes abonnements aujourd'hui", avec(c, {m: 'abos', per: []})],
        ['Lesquels arrêter ?', comprendre('quels abonnements je peux arrêter', null, {})],
        N ? ['Toutes mes dépenses', avec(c, {m: 'depense'})] : null
      ].filter((x) => x && x[1]),
      n: N,
      due: V.length ? V.map((x) => Object.assign({}, x.o, {date: T.date(x.i)})) : null
    };
  };
  REP.abos = (c) => {
    const s = c.s0 || '',
      parM = / (?:mois (?:par|apres) mois|de mois en mois|au fil des mois|evolution|evolue\w*|courbe) /.test(s);
    if (c.per[0] && c.per[0].a <= NEO.M.today) return abosPasses(c, c.per[0], parM);
    if (parM && NEO.abos) return abosPasses(c, der12(), true);
    const b = B(),
      M = NEO.M,
      L = M.fixes.slice().sort((x, y) => y.montant - x.montant),
      t = b.sum(L, (r) => r.montant),
      nomR = (r) =>
        e(
          String(r.libelle)
            .replace(/ \([^)]*\)/g, '')
            .replace(/, (celui du \d+(?:er)?)$/, ' ($1)')
        ),
      // « lequel est le plus cher ? » : on le nomme, avec son poids ; « quelle part de ma paye ? » : un pourcentage
      cher = L.length > 1 ? (s.match(/ (plus|moins) (?:cher\w*|gros\w*|eleve\w*|couteu\w*) /) || [])[1] : null,
      Lc = cher ? L.filter((r) => Math.abs(r.montant - (cher === 'plus' ? L[0] : L[L.length - 1]).montant) < 0.005) : [],
      suivants = cher === 'plus' ? L.filter((r) => !Lc.includes(r)).slice(0, 2) : [],
      paye =
        / (?:part|pourcentage|pourcent|proportion) /.test(s) && / (?:payes?|paies?|salaires?|revenus?) /.test(s)
          ? M.salaireMois(M.payMois)
          : 0,
      pv = L.filter((r) => r.statut === 'pas vu'),
      // ceux qui ne sont pas encore commencés : sans eux, la somme d'aujourd'hui trompe
      F = (M.D.enveloppes || [])
        .filter((x) => x.type === 'fixe' && x.debut && b.n(x.budget) > 0 && String(x.debut).slice(0, 7) > M.cur)
        .sort((x, y) => (x.debut < y.debut ? -1 : 1)),
      bientot = b.sum(F, (x) => b.n(x.budget));
    return {
      gros: cher ? Lc[0].montant : t,
      court: !cher && paye > 0 ? Math.round((t / paye) * 100) + ' %' : null,
      phrase: cher
        ? (Lc.length > 1 ? 'Les ' + cher + ' chers : ' : 'Le ' + cher + ' cher : ') +
          '<b>' +
          b.etListe(Lc.map(nomR)) +
          '</b>, ' +
          P(Lc[0].montant) +
          (Lc.length > 1 ? ' chacun par mois' : ' par mois') +
          ', soit ' +
          Math.max(1, Math.round((b.sum(Lc, (r) => r.montant) / t) * 100)) +
          ' % de tes prélèvements réguliers (' +
          P(t) +
          ').'
        : paye > 0
          ? '<b>' +
            Math.round((t / paye) * 100) +
            ' %</b> de ta paye part en abonnements et prélèvements réguliers : ' +
            P(t) +
            ' sur ' +
            P(paye) +
            '.'
          : '<b>' + b.plural(L.length, 'abonnement') + '</b> et prélèvements réguliers : ' + P(t) + ' par mois, ' + P0(t * 12) + ' par an.',
      notes: [
        suivants.length ? 'Ensuite : ' + b.etListe(suivants.map((r) => nomR(r) + ' à ' + P(r.montant))) + '.' : '',
        F.length && cher !== 'moins'
          ? 'Bientôt en plus : ' +
            b.etListe(
              F.map(
                (x) =>
                  e(b.min1(x.categorie)) +
                  ', ' +
                  P(x.budget) +
                  ' par mois à partir ' +
                  (x.jour ? 'du ' + b.fj(x.debut + '-' + p2(x.jour)) : b.deMois(x.debut))
              )
            ) +
            '.' +
            (paye > 0 && !cher ? ' Ça ferait ' + Math.round(((t + bientot) / paye) * 100) + ' % de ta paye.' : '')
          : '',
        pv.length && !cher && !(paye > 0) ? 'Pas vu ce mois-ci : ' + pv.map((r) => e(r.libelle)).join(', ') + '.' : '',
        ((x) =>
          x && !M.aveugle && !cher && !(paye > 0)
            ? 'Le prochain : ' +
              e(x.o.label.split(' (')[0]) +
              ', ' +
              P(Math.abs(x.o.montant)) +
              ', ' +
              (x.o.retard && x.o.prevu ? 'prévu le ' + b.fj(x.o.prevu) + ', pas encore passé' : 'le ' + b.fj(NEO.T.date(x.i))) +
              '.'
            : '')(
          dus(avec(c, {ents: [], mots: [], per: []}), NEO.T.auj + 1, NEO.T.auj + 40).find(
            (x) => /^(?:fixe|prevu|echeance)$/.test(x.o.type) && L.some((r) => r.cat === (x.o.pour || x.o.cat))
          )
        )
      ],
      graph: {
        t: 'rang',
        L: L.map((r) => ({
          nom: r.libelle,
          v: r.montant,
          pc: r.montant / L[0].montant,
          dit:
            P(r.montant) +
            (r.statut === 'payé'
              ? ', payé'
              : r.statut === 'attendu'
                ? ', à venir'
                : r.statut === 'imminent'
                  ? ', pas encore passé'
                  : ', pas vu'),
          mal: r.statut === 'pas vu',
          abo: r.annonce ? undefined : M.rec.indexOf(r),
          act: r.annonce ? () => NEO.ficheAbonnement(r) : undefined
        }))
      },
      ops: [],
      suites: [['Prochain prélèvement', avec(c, {m: 'prochain', per: [], ents: []})]],
      n: L.length,
      prevu: true
    };
  };
  // jours sous zéro, creux et sommets, jours sans dépense : lus jour par jour dans ton histoire
  const plageJ = (per) => {
    const T = NEO.T;
    return per ? [Math.max(0, T.idx(per.a)), Math.min(T.vu, T.idx(per.b))] : [0, T.vu];
  };
  const suitesDe = (i0, i1, f) => {
    let best = [0, -1],
      n = 0,
      tot = 0,
      a = i0;
    for (let i = i0; i <= i1; i++) {
      if (f(i)) {
        tot++;
        if (!n) a = i;
        n++;
        if (n > best[0]) best = [n, a];
      } else n = 0;
    }
    return {tot, best, fin: n};
  };
  /* devant toi : le premier jour sous zéro, à ton rythme puis enveloppes tenues, ou dans la période demandée */
  REP.souszero = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      F = M.fdm,
      p = c.per[0] && c.per[0].b > M.today ? c.per[0] : null,
      i0 = p ? Math.max(T.auj + 1, T.idx(p.a)) : T.auj + 1,
      i1 = p ? Math.min(T.N - 1, T.idx(p.b)) : T.N - 1,
      premier = (V) => {
        for (let i = i0; i <= i1; i++) if (V[i] < -0.005) return i;
        return -1;
      },
      bas = (V) => {
        let k = i0;
        for (let i = i0; i <= i1; i++) if (V[i] < V[k]) k = i;
        return k;
      },
      dit = (i) => b.fj(T.date(i)) + (T.date(i).slice(0, 4) === (p ? p.a : M.today).slice(0, 4) ? '' : ' ' + T.date(i).slice(0, 4)),
      deja = (V, k) => k === i0 && i0 > T.auj + 1 && V[i0 - 1] < -0.005, // la période commence alors que le compte est déjà sous zéro
      k1 = premier(T.Bas),
      k2 = premier(T.A),
      S = b.suites(M),
      r = S ? S.risqueDes(0, 0) : null,
      hab = F.scen.find((x) => x.id === 'hab') || F.scen[1],
      avantPaye = (i) => i >= 0 && T.date(i) < M.payDate,
      C = !p && NEO.creux ? NEO.creux.phrase() : null,
      ou = p ? maj(nomPer(p)) + ' : ' : '';
    // « je serai à découvert en janvier ? » attend oui ou non, puis le jour ; « quand ? » attend le jour
    const seul = p && i0 === i1,
      ouiNon =
        / (?:je|on|mon compte|mon solde|ca) /.test(c.s0 || '') && !/ (?:quand|date|quel jour|combien|a partir de|jusqu a) /.test(c.s0),
      depuisLe = (V) => {
        let i = i0;
        while (i > T.auj + 1 && V[i - 1] < -0.005) i--;
        return i;
      },
      dansP = (V, k) =>
        k < 0
          ? seul
            ? 'tu aurais ' + P(V[i0])
            : 'ton plus bas serait ' + P(V[bas(V)]) + ', le ' + dit(bas(V))
          : seul
            ? 'tu aurais <b>' + P(V[i0]) + '</b>'
            : deja(V, k)
              ? 'tu y es déjà, depuis le <b>' + dit(depuisLe(V)) + '</b>'
              : 'tu passes sous zéro le <b>' +
                dit(k) +
                '</b>' +
                (avantPaye(k) ? ', ' + b.plural(b.diffDays(T.date(k), M.payDate), 'jour') + ' avant ta paye' : '');
    let phrase;
    if (M.solde < 0)
      phrase =
        'Tu y es déjà : ' +
        P(M.solde) +
        ' ' +
        b.surCompte(M) +
        '. ' +
        (M.payJour
          ? "Ta paye est attendue aujourd'hui."
          : M.payAttendue
            ? 'Ta paye devait arriver le ' + b.fj(M.payPrevue) + '.'
            : 'Ta paye arrive le ' + b.fj(M.payDate) + '.');
    else if (p && ouiNon)
      // la réponse suit ton rythme actuel, ce qui arrivera si rien ne change ; tes enveloppes tenues à côté
      phrase =
        '<b>' +
        (k1 >= 0 ? 'Oui' : 'Non') +
        '</b>. À ton rythme actuel, ' +
        dansP(T.Bas, k1) +
        '. En tenant tes enveloppes, ' +
        (k1 >= 0 !== k2 >= 0 ? (k2 >= 0 ? 'oui : ' : 'non : ') : '') +
        dansP(T.A, k2) +
        '.';
    else if (k1 < 0 && k2 < 0)
      phrase =
        ou +
        (ouiNon ? '<b>Non</b>. ' : '') +
        (p ? 'non' : "Jamais d'ici fin " + T.date(T.N - 1).slice(0, 4)) +
        ', ni à ton rythme actuel, ni enveloppes tenues.';
    else
      phrase =
        ou +
        // si rien ne change, c'est ton rythme actuel qui répond
        (!p && ouiNon ? (k1 < 0 ? '<b>Non</b>. ' : '<b>Oui</b>. ') : '') +
        (k1 < 0
          ? p
            ? 'pas à ton rythme actuel'
            : 'Pas à ton rythme actuel, si tout se passe comme prévu'
          : deja(T.Bas, k1)
            ? 'à ton rythme actuel, <b>tu y es déjà le ' + dit(k1) + '</b>'
            : (p ? 'à ton rythme actuel, tu y passes le <b>' : 'À ton rythme actuel, le <b>') +
              dit(k1) +
              '</b>' +
              (avantPaye(k1) ? ', ' + b.plural(b.diffDays(T.date(k1), M.payDate), 'jour') + ' avant ta paye' : '')) +
        '. ' +
        // dépenser toutes ses enveloppes peut coûter plus que son rythme actuel : c'est alors elles qui font passer sous zéro
        (k2 >= 0 && (k1 < 0 || k2 < k1) ? 'Si tu dépenses toutes tes enveloppes, ' : 'Si tu tiens tes enveloppes, ') +
        (k2 >= 0 && (k1 < 0 || k2 < k1) && !deja(T.A, k2)
          ? 'le <b>' + dit(k2) + '</b>.'
          : k2 < 0
            ? p
              ? 'non : ton plus bas serait ' + P(T.A[bas(T.A)]) + ', le ' + dit(bas(T.A)) + '.'
              : 'jamais.'
            : deja(T.A, k2)
              ? 'aussi.'
              : k2 === k1
                ? 'le même jour.'
                : (p ? 'le <b>' : 'pas avant le <b>') + dit(k2) + '</b>.');
    return {
      gros: k1 < 0 ? T.A[bas(T.A)] : T.Bas[k1],
      court: k1 < 0 ? 'Non' : maj(dit(k1)),
      phrase,
      notes: [
        (!p || p.paye) && r != null ? maj(b.risqueDit(M, r)) + '.' : '',
        F.reste < 0
          ? p
            ? ''
            : b.manque(M).dire(P(-F.reste))
          : !p || avantPaye(k1)
            ? "Pour ne pas y passer d'ici ta paye : " + P(F.parJour) + ' par jour au maximum. Ton habitude : ' + P(hab.parJour) + '.'
            : '',
        C
          ? 'Même enveloppes tenues, ' +
            b.plural(C.C.n, 'fin') +
            ' de mois sous zéro' +
            (C.C.de === C.C.a
              ? ', ' + b.fml(M.traj.months[C.C.de]) + ', à '
              : ' entre ' + b.fml(M.traj.months[C.C.de]) + ' et ' + b.fml(M.traj.months[C.C.a]) + ", jusqu'à ") +
            P0(C.C.v) +
            ' : ' +
            P0(C.C.plus) +
            ' de plus par mois ' +
            (C.C.n > 1 ? 'les effacent toutes.' : "l'effacent.")
          : ''
      ].filter(Boolean),
      act: C ? ['Voir le creux à passer', 'creux', ''] : null,
      cles: [
        ['À ton rythme', k1 < 0 ? 'Jamais' : maj(dit(k1)), k1 < 0 ? '' : 'premier jour sous zéro'],
        ['Enveloppes tenues', k2 < 0 ? 'Jamais' : maj(dit(k2)), k2 < 0 ? '' : 'premier jour sous zéro'],
        ['La veille de ta paye', P(hab.soldePaye), "comme d'habitude"]
      ],
      ligne: [T.auj, Math.min(T.N - 1, p ? i1 : T.paye + 3)],
      jour: k1 >= 0 && (p || avantPaye(k1)) ? T.date(k1) : null,
      ops: [],
      suites: [
        ['Combien par jour ?', avec(c, {m: 'reste', per: []})],
        ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', per: []})],
        k1 >= 0 && window.PISTES && window.PISTES.filet(M)
          ? ['Demander un filet à ma banque', avec(c, {m: 'piste', piste: 'frais-bancaires', per: []})]
          : null,
        ['Mes jours sous zéro passés', avec(c, {m: 'decouvert', per: []})]
      ].filter(Boolean),
      n: M.ops.length
    };
  };
  /* « quand est-ce que je serai riche ? » : les mêmes paliers et les mêmes dates que ta ville en 2034 */
  REP.riche = (c) => {
    const b = B(),
      M = NEO.M,
      t = M.traj,
      I = NEO.ville34,
      L = I ? I.paliers().filter((p) => p.v > M.solde) : [],
      date = (V, v) => {
        let i = V.length;
        while (i > 0 && V[i - 1] >= v) i--;
        return i < V.length ? i : -1;
      },
      dits = L.map((p) => ({p, k: date(t.A, p.v), k2: date(t.B, p.v)})),
      ici = dits.filter((x) => x.k >= 0),
      haut = ici[ici.length - 1],
      nomP = (x) => (x.p.nom ? x.p.nom + ' (' + P0(x.p.v) + ')' : P0(x.p.v)),
      fin = t.A[t.A.length - 1];
    return {
      gros: fin,
      phrase:
        '« Riche », personne ne peut fixer le chiffre à ta place. Mais ton chemin a des dates : ' +
        (haut ? '<b>' + P0(haut.p.v) + '</b> en <b>' + b.fml(t.months[haut.k]) + '</b>' : '<b>' + P0(fin) + '</b>') +
        ', si tu tiens tes enveloppes.',
      notes: [
        haut && haut.k2 < 0 ? 'À ton rythme actuel, ce palier-là ne vient pas avant fin 2034 : la différence, ce sont tes enveloppes.' : '',
        haut && t.months[haut.k] >= t.hireM
          ? "Presque tout se joue à l'embauche, prévue vers " +
            b.fml(t.hireM) +
            " : c'est là que chaque euro de salaire négocié compte des dizaines de fois."
          : '',
        "C'est l'argent sur ton compte, sans compter ni placements ni héritage, que je ne connais pas."
      ].filter(Boolean),
      cles: dits
        .filter((x) => x.k >= 0)
        .slice(0, 6)
        .map((x) => [
          nomP(x),
          maj(b.fml(t.months[x.k])),
          x.k2 < 0 ? 'pas avant 2035 à ton rythme' : x.k2 === x.k ? 'aux deux rythmes' : maj(b.fml(t.months[x.k2])) + ' à ton rythme'
        ]),
      act: haut ? ['Voir ta ville à cette date', 'l-date', ' data-x="' + (haut.k + 1) + '" data-f="tenir"'] : null,
      ops: [],
      suites: [
        [
          'Et avec 100 € de plus par mois ?',
          avec(c, {m: 'si', prix: null, si: {dits: [{k: 'plus', v: 100, u: null}], cible: haut ? haut.p.v : 10000}})
        ],
        ["Combien viser à l'embauche ?", avec(c, {m: 'negocier', prix: null})],
        ['Par où commencer ?', avec(c, {m: 'gagner', prix: null})]
      ],
      n: M.ops.length
    };
  };
  REP.decouvert = (c) => {
    const b = B(),
      T = NEO.T,
      per = c.per[0] || toutPer(),
      [i0, i1] = plageJ(per),
      S = suitesDe(i0, i1, (i) => T.A[i] < -0.005);
    let mn = i0;
    for (let i = i0; i <= i1; i++) if (T.A[i] < T.A[mn]) mn = i;
    const fr = NEO.bilan(filtrer(avec(c, {ents: [{t: 'cat', v: ['Frais bancaires']}], mots: [], m: 'depense', prix: null}), per)).dep,
      ms = {};
    for (let i = i0; i <= i1; i++) {
      const m = T.date(i).slice(0, 7);
      ms[m] = (ms[m] || 0) + (T.A[i] < -0.005 ? 1 : 0);
    }
    let k = i1;
    while (k >= i0 && T.A[k] >= -0.005) k--;
    const K = Object.keys(ms),
      // « c'est quand la dernière fois ? » : la date d'abord
      quand = S.tot && / dernieres? (?:fois|jour|date|decouvert)| dernierement /.test(c.s0 || '');
    let k0 = k,
      kb = k;
    while (quand && k0 > i0 && T.A[k0 - 1] < -0.005) k0--;
    for (let i = k0; quand && i <= k; i++) if (T.A[i] < T.A[kb]) kb = i;
    const leJ = (i) => 'le ' + b.fj(T.date(i)) + (T.date(i).slice(0, 4) !== NEO.M.today.slice(0, 4) ? ' ' + T.date(i).slice(0, 4) : '');
    return {
      gros: S.tot,
      court: quand ? leJ(k) : undefined,
      phrase: quand
        ? '<b>' +
          leJ(k).replace('le', 'Le') +
          '</b>, ' +
          (k < T.auj ? 'il y a ' + b.plural(T.auj - k, 'jour') : "aujourd'hui") +
          ' : ton compte a fini à ' +
          P(T.A[k]) +
          '. ' +
          (k > k0
            ? 'Tu étais sous zéro depuis ' + leJ(k0) + (T.A[kb] < T.A[k] - 0.005 ? ', au pire à ' + P(T.A[kb]) : '') + '.'
            : 'Un seul jour.')
        : S.tot
          ? 'Tu as fini <b>' +
            b.plural(S.tot, 'journée') +
            '</b> sous zéro ' +
            nomPer(per) +
            '. Le pire : ' +
            P(T.A[mn]) +
            ', le ' +
            b.fj(T.date(mn)) +
            ' ' +
            T.date(mn).slice(0, 4) +
            '.'
          : 'Aucune journée sous zéro ' + nomPer(per) + '.',
      notes: S.tot
        ? [
            'La plus longue période : ' +
              b.plural(S.best[0], 'jour') +
              ' de suite, à partir du ' +
              b.fj(T.date(S.best[1])) +
              ' ' +
              T.date(S.best[1]).slice(0, 4) +
              '.',
            fr > 0 ? 'Frais bancaires sur la même période : ' + P(fr) + '.' : '',
            i1 - k > 0 ? 'La dernière remonte à ' + b.plural(i1 - k, 'jour') + '.' : 'Tu y es en ce moment.'
          ].filter(Boolean)
        : [],
      graph:
        S.tot && K.length > 1
          ? {t: 'mois', jours: true, L: K.map((m) => ({m, v: ms[m], c: avec(c, {m: 'bilan', per: [mPer(m)], ents: []})}))}
          : null,
      ops: [],
      jour: S.tot ? T.date(mn) : null,
      suites: [
        ['Mes frais bancaires', avec(c, {m: 'depense', ents: [{t: 'cat', v: ['Frais bancaires']}], per: [per]})],
        ['Mon solde le plus haut', avec(c, {m: 'extreme', s0: ' plus haut ', per: []})]
      ],
      n: i1 - i0 + 1,
      jours: true
    };
  };
  REP.extreme = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      bas =
        /\b(bas|pauvre|sec|minimum|min|moins d argent|moins de \w+|moins riche)\b/.test(c.s0 || '') && !/\bmoins pauvre\b/.test(c.s0 || ''),
      per = c.per[0],
      fut = per && per.b > M.today && per.a > M.today;
    let i0,
      i1,
      A = T.A;
    if (fut) {
      if (M.aveugle) return sansVue(c);
      i0 = Math.max(T.auj + 1, T.idx(per.a));
      i1 = Math.min(T.N - 1, T.idx(per.b));
      // rien n'est sûr si loin : les deux allures, sans les centimes
      const pire = (Y) => {
          let z = i0;
          for (let i = i0; i <= i1; i++) if (bas ? Y[i] < Y[z] : Y[i] > Y[z]) z = i;
          return z;
        },
        unAn = per.a.slice(0, 4) === per.b.slice(0, 4),
        dit = (Y, z) => 'environ <b>' + P0(Y[z]) + '</b> le ' + b.fj(T.date(z)) + (unAn ? '' : ' ' + T.date(z).slice(0, 4)),
        kb = pire(T.Bas),
        ka = pire(T.A);
      return {
        gros: T.Bas[kb],
        phrase:
          'Ton solde le plus ' +
          (bas ? 'bas' : 'haut') +
          ' ' +
          nomPer(per) +
          ' : ' +
          dit(T.Bas, kb) +
          ', à ton rythme actuel. Si tu tiens tes enveloppes : ' +
          dit(T.A, ka) +
          '.',
        notes: [
          (M.vieux ? 'Le ' + b.fj(M.vuLe) : "Aujourd'hui") + ' : ' + P(M.solde) + '.',
          i1 - T.auj > 190 ? "Au-delà de six mois, c'est un ordre de grandeur : tout dépend de tes contrats et de tes hypothèses." : ''
        ].filter(Boolean),
        jour: T.date(kb),
        ligne: [Math.max(0, kb - 30), Math.min(T.N - 1, kb + 30)],
        ops: [],
        suites: [[bas ? 'Le plus haut' : 'Le plus bas', avec(c, {s0: bas ? ' plus haut ' : ' plus bas '})]],
        n: i1 - i0 + 1,
        prevu: true,
        jours: true
      };
    } else [i0, i1] = plageJ(per);
    let k = i0,
      plus = null; // ta banque a pu écrire plus haut : un paiement par carte n'y était pas encore débité
    for (let i = i0; i <= i1; i++) if (bas ? A[i] < A[k] : A[i] > A[k]) k = i;
    for (let i = i0; !bas && i <= i1; i++) {
      const q = b.banqueLe(M, T.date(i));
      if (q && q.v > (plus ? plus.v : A[k]) + 0.004) plus = q;
    }
    return {
      gros: A[k],
      phrase:
        'Ton solde le plus ' +
        (bas ? 'bas' : 'haut') +
        ' ' +
        (per ? nomPer(per) : 'depuis ' + b.fml(M.months[0])) +
        ' : <b>' +
        P(A[k]) +
        '</b>, le ' +
        b.fj(T.date(k)) +
        ' ' +
        T.date(k).slice(0, 4) +
        '.',
      notes: [
        plus
          ? (plus.releve ? 'Ton relevé' : 'Le mail de ta banque') +
            ' du ' +
            b.fj(plus.le) +
            (plus.releve ? ' dit ' : ' disait ') +
            P(plus.v) +
            ', avant de débiter des achats que tu avais déjà faits.'
          : '',
        (M.vieux ? 'Le ' + b.fj(M.vuLe) : "Aujourd'hui") + ' : ' + P(M.solde) + '.'
      ].filter(Boolean),
      jour: T.date(k),
      ligne: [Math.max(0, k - 30), Math.min(T.N - 1, k + 30)],
      ops: NEO.base(M).L.filter((x) => x.date === T.date(k)),
      suites: [
        ['Jours à découvert', avec(c, {m: 'decouvert'})],
        [bas ? 'Le plus haut' : 'Le plus bas', avec(c, {s0: bas ? ' plus haut ' : ' plus bas '})]
      ],
      n: i1 - i0 + 1,
      jours: true
    };
  };
  REP.sans = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      per = c.per[0] || toutPer(),
      [du, i1] = plageJ(per),
      i0 = Math.max(du, M.ops.length ? T.idx(M.ops[0].date) : T.auj), // avant ta première opération connue, je ne sais rien
      // rien de nommé : tes jours sans aucune dépense ; un poste ou une enseigne : tes jours sans lui
      un = c.ents.length > 0,
      Q = un ? filtrer(avec(c, {m: 'depense', per: []}), null) : NEO.base(M).L.filter((x) => b.estSortie(x.v, x.cat)),
      J = new Set(Q.filter((x) => x.v < 0).map((x) => x.j - T.d0)),
      // aujourd'hui n'est pas fini : il ne compte que si tu as déjà payé
      encours = i1 >= T.auj && !J.has(T.auj),
      fin = encours ? T.auj - 1 : i1,
      nom = un
        ? (c.ents.every((x) => x.t === 'cat') ? 'sans dépense ' : 'sans rien payer ') + sujet(avec(c, {m: 'depense', per: []}))
        : 'sans dépense',
      record = /\b(?:plus longue?|record|serie|longtemps|d affilee|de suite)\b/.test(c.s0 || ''),
      S = suitesDe(i0, fin, (i) => !J.has(i)),
      n = fin - i0 + 1;
    let k = T.vu;
    while (k >= 0 && !J.has(k)) k--;
    const suite = T.auj - 1 - k; // les jours finis depuis le dernier paiement
    if (n < 1)
      return {
        gros: 0,
        phrase:
          "<b>Rien n'est sorti de ton compte aujourd'hui</b>" +
          (un ? ' ' + sujet(avec(c, {m: 'depense', per: []})) : '') +
          ", pour l'instant.",
        notes: [suite > 0 ? 'Avant ça : ' + b.plural(suite, 'jour') + ' de suite ' + nom + '.' : ''].filter(Boolean),
        ops: [],
        suites: [['Ce mois-ci', avec(c, {per: [mPer(M.cur)]})]],
        n: 1,
        jours: true
      };
    const serie = b.plural(S.best[0], 'jour') + ', à partir du ' + b.fj(T.date(S.best[1])) + ' ' + T.date(S.best[1]).slice(0, 4) + '.',
      total =
        '<b>' + b.plural(S.tot, 'jour') + ' ' + nom + '</b> ' + nomPer(per) + ', soit ' + Math.round((S.tot / n) * 100) + ' % des jours.';
    return {
      gros: record ? S.best[0] : S.tot,
      phrase: record ? 'Ta plus longue série ' + nom + ' : <b>' + serie.replace(',', '</b>,') : total,
      notes: [
        record ? total.replace(/<\/?b>/g, '') : 'Ta plus longue série : ' + serie,
        // une période finie ne dit rien d'aujourd'hui
        M.vieux || per.b < M.today
          ? ''
          : k >= T.auj
            ? un
              ? "Le dernier, c'est aujourd'hui."
              : "Tu as dépensé aujourd'hui."
            : (suite > 0
                ? 'En ce moment : ' + b.plural(suite, 'jour') + ' de suite' + (un && k >= 0 ? ', depuis le ' + b.fj(T.date(k)) : '') + '. '
                : '') + "Aujourd'hui n'est pas fini, il n'est pas compté."
      ],
      ops: un
        ? Q.filter((x) => x.v < 0)
            .slice(-5)
            .reverse()
        : [],
      jour: T.date(S.best[1]),
      suites: [
        ['Ce mois-ci', avec(c, {per: [mPer(M.cur)]})],
        ['En ' + M.cur.slice(0, 4), avec(c, {per: [aPer(M.cur.slice(0, 4))]})]
      ],
      n,
      jours: true
    };
  };
  /* ---------- décider ---------- */
  // « un pull à 25 € » → « un pull » : tes mots à toi, avec leurs accents
  const DIT_ACHAT =
    /(?:^\s*|(?:acheter|offrir|prendre|payer|commander|craquer(?: pour)?|permettre|achète|prends|paye|paie|veux|voudrais|envie (?:de|d['’])|pour)\s+)((?:un|une|des|du|de la|de l['’]|le|la|les|mon|ma|mes|ce|cette|ces|d['’]|\d+)\s*(?:[a-z]\d{1,2}(?=\s)|[^\d€?!.,;]){2,40}?)(?:\s+(?:à|a|pour|de|qui (?:coûte|coute|vaut))\s*|\s*[:,(]\s*|\s+)\d/i;
  const NB_NOM =
      '\\d{1,2}(?=\\s+(?!(?:€|euros?|balles?|eur|x|×|fois)(?![a-zà-ÿ]))[a-zà-ÿ])|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze',
    NOM_PRIX = new RegExp(
      "(?:^\\s*|(?:acheter|offrir|prendre|payer|commander|craquer(?:\\s+pour)?|permettre|ach[èe]te|prends|prenais|paye|paie|veux|voudrais|envie\\s+(?:de|d['’])|pour)\\s+)((?:un|une|des|du|de\\s+la|de\\s+l['’]|le|la|les|mon|ma|mes|ce|cette|ces|" +
        NB_NOM +
        ")(?=[\\s'’])[^€?!;]{1,60})$",
      'i'
    );
  const devantPrix = (c) => {
    if (c.prix == null) return null;
    const q = String(c.q || '').normalize('NFC'),
      V = [c.prix].concat(c.fois ? c.fois.u : []),
      R = /\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?/g;
    let m,
      p = -1;
    while ((m = R.exec(q)))
      if (
        V.includes(+m[0].replace(/\s/g, '').replace(',', '.')) &&
        !/^\s*(?:pro|max|plus|pouces?|go|gb|to|litres?|l|kg|places?|pi[èe]ces?)(?![a-zà-ÿ])/i.test(q.slice(m.index + m[0].length))
      )
        p = m.index;
    if (p < 1) return null;
    const x = q
      .slice(0, p)
      .replace(/\s*(?:\s(?:à|a|pour|de|qui\s+(?:coûte|coute|vaut))|[:,(])\s*$/i, '')
      .match(NOM_PRIX);
    return x && x[1].trim().replace(/\s+/g, ' ');
  };
  const nomAchat = (c) => {
    const x = c.q && String(c.q).match(DIT_ACHAT),
      t = devantPrix(c) || (x && x[1].trim());
    // PS5, TV, PC : un sigle s'écrit en capitales
    return (
      t &&
      !/^(?:l[aà]\s+(?:j['’]?\s?ai|je|j|on|il|y['’]?\s?a|c|maintenant)(?:\s.*)?|truc|un truc|une? (?:chose|achat|depense|dépense)|quelque chose|(?:la |le |les |l['’])?(?:semaine|mois|jour|année|fin|début|week-end)(?: (?:du|de|de la|des))?|\d[\d.,\s]*(?:€|euros?|eur|balles?)(?:\s.*)?)$/i.test(
        t
      )
        ? e(t)
        : c.mots.length
          ? e(enMots(c))
          : ''
    )
      .replace(/(^|[\s'’])ps (\d)(?=\s|$)/gi, '$1ps$2')
      .replace(/(^|[\s'’])(ps\d|tv|pc|cd|dvd|usb)(?=\s|$)/gi, (x, a, z) => a + z.toUpperCase())
      .replace(/(^|[\s'’])i(phone|pad|mac)(?=\s|$)/gi, (x, a, z) => a + 'i' + z.charAt(0).toUpperCase() + z.slice(1).toLowerCase());
  };
  // ce que tu mets d'habitude dans un achat : le paiement du milieu, sur un an
  function usuel(x) {
    const M = NEO.M,
      b = B(),
      T0 = NEO.base(M).L.filter(
        (o) =>
          o.v < 0 &&
          o.k === 'depense' &&
          (x.t === 'cat' ? x.v.includes(o.cat) && (!x.etroit || etroitDe(x.etroit).test(nomLu(o))) : x.g && o.cle === x.g.cle)
      ),
      an = T0.filter((o) => o.date >= b.addDays(M.connuLe, -365)),
      // un mot précis, payé deux fois dans l'année : ses dix derniers paiements disent encore son prix
      vieux = an.length < 3 && !!x.etroit,
      L = (vieux ? T0.slice(-10) : an).map((o) => -o.v);
    return L.length >= 3 || (vieux && L.length) ? Object.assign({v: b.r2(b.median(L)), n: L.length}, vieux ? {vieux: 1} : {}) : null;
  }
  REP.acheter = (c) => {
    const b = B(),
      M = NEO.M,
      v = c.prix,
      F = M.fdm,
      r = b.r2(F.reste - v),
      pj = b.r2(r / F.jours),
      s0 = b.r2(F.scen[0].soldePaye - v),
      s1 = b.r2(F.scen[1].soldePaye - v),
      J = b.jugerAchat(M, v),
      S = b.suites(M),
      ok = J ? J.verdict === 'oui' : s0 >= 30 && s1 >= 0,
      juste = J ? J.verdict === 'juste' : s0 >= 0,
      ef = S && !ok ? S.effort(0, v, b.SUR) : null,
      A = M.traj.A,
      B2 = M.traj.B,
      sur = (Z) => {
        let mn = Infinity,
          k = -1;
        for (let i = Z.length - 1; i >= 0; i--) {
          mn = Math.min(mn, Z[i]);
          if (mn - v >= 0) k = i;
          else break;
        }
        return k;
      },
      k = sur(A),
      k2 = sur(B2);
    const lui =
        / (?:retirer|retrait|retire|preter|prete|donner|donne|envoyer|envoie|virer|vire|virement|verse|verser|rembourser|rembourse|rendre|rends) /.test(
          c.s0 || ''
        )
          ? 'ça'
          : 'cet achat',
      nom = nomAchat(c),
      quoi = quoiA(c, nom),
      L = filtrer(avec(c, {m: 'depense', ents: [], mots: [], prix: v}), null),
      dj = J && J.jour,
      bon = J && !ok && !dj ? b.premierOui(M, v) : null,
      en0 = c.ents.find((x) => (x.t === 'cat' && x.v.length === 1) || (x.t === 'march' && x.g)),
      poste = !en0 ? null : en0.t === 'cat' ? en0.v[0] : Object.keys(en0.g.cats).sort((x, y) => en0.g.cats[y] - en0.g.cats[x])[0],
      env = poste && (M.D.enveloppes || []).find((x) => x.type !== 'fixe' && x.categorie === poste && b.n(x.budget) > 0),
      // ce que l'enveloppe du poste en dit : elle peut être déjà vide alors que le compte suit
      face = () => {
        if (!env) return '';
        const z = b.r2(
            b.n(env.budget) -
              valeur(
                Object.assign(avec(c, {m: 'depense', prix: null, mots: [], per: []}), {ents: [{t: 'cat', v: [poste]}]}),
                filtrer(avec(c, {m: 'nombre', prix: null, mots: [], ents: [{t: 'cat', v: [poste]}]}), mPer(M.cur))
              )
          ),
          n = 'Ton enveloppe ' + e(b.min1(poste));
        return z < -0.5
          ? n + ' est déjà dépassée de <b>' + P(-z) + '</b> ce mois-ci.'
          : v > z + 0.5
            ? z < 0.5
              ? n + ' est déjà vide ce mois-ci.'
              : 'Il ne reste que ' +
                P(z) +
                ' dans ton enveloppe ' +
                e(b.min1(poste)) +
                ' ce mois-ci : tu la dépasserais de <b>' +
                P(v - z) +
                '</b>.'
            : 'Ça rentre dans ton enveloppe ' + e(b.min1(poste)) + ' : il y resterait ' + P(b.r2(z - v)) + ' ce mois-ci.';
      },
      // et d'habitude, tu y laisses combien à chaque fois ?
      fois2 = () => {
        if (!poste || !b.QUOTIDIEN.includes(poste)) return ''; // des chaussures en face d'une coupe de cheveux, ça ne dit rien
        const A1 = filtrer(avec(c, {m: 'nombre', prix: null, mots: [], per: [], ents: [{t: 'cat', v: [poste]}]}), {
            a: b.addDays(M.connuLe, -364),
            b: M.connuLe
          })
            .filter((x) => x.v < 0)
            .map((x) => -x.v),
          un = A1.length >= 4 ? b.median(A1) : 0;
        return un && v >= un * 1.75
          ? "C'est <b>" +
              b.dec(Math.round((v / un) * 10) / 10).replace(/,0+$/, '') +
              ' fois</b> ton paiement habituel en ' +
              e(b.min1(poste)) +
              ' (' +
              P(un) +
              ').'
          : '';
      };
    return {
      gros: v,
      verdict: ok ? 'oui' : juste ? 'juste' : 'non',
      phrase:
        (dj
          ? (ok ? '<b>Oui</b>, ' : '<b>Juste</b> : ') + quoi + b.achatDuJour(M, v, dj, P)
          : ok
            ? '<b>Oui</b>, ' + quoi + P(v) + ', ça passe.'
            : juste
              ? '<b>Juste</b> : ' +
                quoi +
                P(v) +
                (/^(?:des|deux|trois|quatre|cinq|mes|les|ces|\d+) /.test(nom) ? ' passent' : ' passe') +
                (r > 3 * F.parJour ? ', mais ça serre.' : ', mais tu finis ric-rac.')
              : '<b>Pas maintenant.</b> ' + maj(quoi) + P(v) + ", c'est trop avant la paye.") +
        (J && !dj
          ? ' Passer sous zéro avant ta paye : <b>' +
            b.chances(J.auj.risque) +
            '</b>' +
            (b.chances(J.auj.risque) === b.chances(J.auj.sans)
              ? ', avec ou sans ' + lui + '.'
              : ' avec ' + lui + ', ' + b.chances(J.auj.sans) + ' sans.')
          : '') +
        (r >= 0
          ? ' Il te resterait ' +
            P(r) +
            (F.jours > 1 ? ', soit ' + P(pj) + ' par jour au lieu de ' + P(F.parJour) + '.' : " pour aujourd'hui.")
          : ' Il te manquerait ' + P(-r) + '.'),
      notes: [
        c.usuel
          ? 'Je compte <b>' +
            P(lotDit(c) ? c.fois.u : v) +
            '</b>' +
            (lotDit(c) ? ' à chaque fois' : '') +
            ', ' +
            (c.usuel.n === 1
              ? 'ton seul paiement de ce genre.'
              : "ce que tu y mets d'habitude : le milieu de tes " +
                c.usuel.n +
                (c.usuel.vieux ? ' derniers paiements.' : ' paiements en un an.'))
          : '',
        dj ? b.achatRythme(M, J.auj, P) : '',
        ef && r >= 0 && F.jours > 1
          ? 'Pour que ça passe sans danger : pas plus de ' + P(ef * F.scen[1].parJour) + " par jour jusqu'à la paye."
          : '',
        bon ? 'Le premier jour où ça passe : le ' + b.fjj(bon.date) + '.' : '',
        'À la paye, tu arriverais avec ' + P(s0) + ' ' + e(F.scen[0].nom) + ', ou ' + P(s1) + ' ' + e(F.scen[1].nom) + '.',
        ok || dj || (v < 200 && env && v <= b.n(env.budget))
          ? face()
          : v < 200 && env && v > b.n(env.budget)
            ? 'Ton enveloppe ' +
              e(b.min1(poste)) +
              ' : ' +
              P0(b.n(env.budget)) +
              ' par mois. À lui seul, il en prend ' +
              b.plural(Math.ceil(v / b.n(env.budget)), 'mois', 'mois') +
              '.'
            : v < 200
              ? F.parJour > 0 && F.jours > 3 && v > F.parJour * 1.5
                ? "C'est " + b.plural(Math.ceil(v / F.parJour - 1e-9), 'jour') + ' de ton budget en une fois.'
                : ''
              : k >= 0
                ? 'Sans jamais passer sous zéro ensuite : à partir ' +
                  b.deM(M.traj.months[k]) +
                  ' si tu tiens tes enveloppes' +
                  (k2 >= 0 && k2 !== k ? ', ' + b.fml(M.traj.months[k2]) + ' à ton rythme actuel' : '') +
                  '.'
                : 'Même en tenant tes enveloppes, pas sans passer sous zéro avant fin 2034.',
        fois2()
      ].filter(Boolean),
      ops: [],
      due: ok ? [] : F.list,
      cles: [
        ['Reste après', P(r), "jusqu'à la paye", r < 0 ? 'n-alerte' : ''],
        ['Par jour', P(pj), 'au lieu de ' + P(F.parJour), pj < 0 ? 'n-alerte' : '']
      ],
      act: ["Voir si je peux me l'acheter", 'achat', ' data-v="' + v + '" data-n="' + nom + '"'],
      suites: [
        lotDit(c)
          ? ["Et si c'est " + (c.fois.u % 1 ? b.eur(c.fois.u) : b.eur0(c.fois.u)) + ' en tout ?', avec(c, {prix: c.fois.u, fois: null})]
          : dj && dj.n === 1
            ? null
            : ['La moitié ?', avec(c, {prix: b.r2(v / 2)})],
        ok || !NEO.plusTard ? null : NEO.plusTard.apresPaye(c),
        // un petit achat se juge aujourd'hui ; un gros, dans le temps
        dj
          ? ['Combien par jour ?', avec(c, {m: 'reste', prix: null, mots: [], ents: [], per: []})]
          : !ok && lui !== 'ça' && NEO.plusTard && !c.quand
            ? ['Quand je pourrai ?', avec(c, {quand: 1})]
            : [
                lui === 'ça' ? 'Et dans un an ?' : "Et si je l'achète dans un an ?",
                avec(c, {m: 'si', prix: null, mots: [], ents: [], per: [], si: {dits: [{k: 'achat', v, m: M.traj.months[11]}]}})
              ],
        dj
          ? ['Est-ce que je vais tenir ?', avec(c, {m: 'tenir', prix: null, mots: [], ents: [], per: []})]
          : ["Quand j'aurai " + b.eur0(v) + ' ?', avec(c, {m: 'atteindre'})]
      ].concat(L.length ? [['Mes paiements de ' + b.eur(v), avec(c, {m: 'depense', ents: [], mots: [], per: [toutPer()]})]] : []),
      n: M.ops.length
    };
  };
  // « pour de bon » : le premier mois après lequel ton compte ne repasse plus dessous (la même règle que ta ville en 2034 et tes futurs)
  REP.atteindre = (c) => {
    const b = B(),
      M = NEO.M,
      v = c.prix,
      t = M.traj,
      f = (Z) => {
        let i = Z.length;
        while (i > 0 && Z[i - 1] >= v) i--;
        return i < Z.length ? i : -1;
      },
      k = f(t.A),
      k2 = f(t.B),
      k0 = t.A.findIndex((x) => x >= v),
      an = (i) => b.fml(t.months[i]);
    if (M.solde >= v)
      return {
        gros: v,
        phrase:
          'Tu as déjà plus que ' +
          P(v) +
          ' : ' +
          P(M.solde) +
          ' ' +
          b.surCompte(M) +
          '. Mais quand tout ce qui doit tomber avant la paye sera payé, il te ' +
          (M.fdm.reste < 0 ? 'manquera ' : 'restera ') +
          P(Math.abs(M.fdm.reste)) +
          '.',
        ops: [],
        n: 0,
        suites: [['Je peux dépenser ' + b.eur0(v) + ' ?', avec(c, {m: 'acheter'})]]
      };
    return {
      gros: v,
      phrase:
        k < 0
          ? 'Pas avant fin 2034, même en tenant tes enveloppes.'
          : 'Tu aurais ' +
            P(v) +
            ' sur ton compte en <b>' +
            an(k) +
            '</b> si tu tiens tes enveloppes' +
            (k2 < 0 ? ', et pas avant fin 2034 à ton rythme actuel' : k2 === k ? '' : ', en <b>' + an(k2) + '</b> à ton rythme actuel') +
            '.',
      act: k < 0 ? null : ['Voir ta ville à cette date', 'l-date', ' data-x="' + (k + 1) + '" data-f="tenir"'],
      notes: [
        "C'est l'argent sur ton compte à la fin du mois, pas de l'argent mis de côté.",
        k0 >= 0 && k0 !== k
          ? 'Tu y passerais une première fois en ' +
            an(k0) +
            ', avant de redescendre' +
            (k < 0 ? '' : ' : la date donnée est celle où tu y restes') +
            '.'
          : '',
        k >= 0 && t.months[k] >= t.hireM ? 'Ça dépend de ton embauche après le master, prévue vers ' + b.fml(t.hireM) + '.' : ''
      ].filter(Boolean),
      jour: k >= 0 ? b.mdate(t.months[k], b.dim(t.months[k])) : null,
      ligne: k >= 0 ? [NEO.T.auj, Math.min(NEO.T.N - 1, NEO.T.idx(b.mdate(t.months[k], b.dim(t.months[k]))) + 60)] : null,
      ops: [],
      suites: [
        ['Et avec 100 € de plus par mois ?', avec(c, {m: 'si', prix: null, si: {dits: [{k: 'plus', v: 100, u: null}], cible: v}})],
        ['Et ' + b.eur0(v * 2) + ' ?', avec(c, {prix: v * 2})],
        [
          'Et fin 2034 ?',
          avec(c, {m: 'solde', prix: null, per: [{a: '2034-12-31', b: '2034-12-31', jour: true, futur: true, nom: 'fin 2034'}]})
        ]
      ],
      n: M.ops.length
    };
  };
  REP.epargne = (c) => {
    const b = B(),
      M = NEO.M,
      v = c.prix,
      parM = c.par === 'semaine' ? (v * 52) / 12 : c.par === 'jour' ? (v * 365.25) / 12 : c.par === 'an' ? v / 12 : v,
      un = !c.par,
      t = M.traj,
      base = M.plan.base.v;
    if (un) {
      const x = REP.acheter(Object.assign({}, c, {m: 'acheter', mots: []}));
      x.phrase = x.phrase
        .replace('ça passe', 'tu peux les mettre de côté')
        .replace('passe, mais', "à mettre de côté, c'est possible, mais");
      return x;
    }
    const f = (Z) => {
        for (let i = 0; i < Z.length; i++) if (Z[i] - parM * (i + 1) < 0) return i;
        return -1;
      },
      k = f(t.A),
      k2 = f(t.B),
      m5 = parM * 60,
      // jusqu'à la fin du plan : combien de fois tu mets la somme, compté comme « j'aurai combien fin 2034 ? » (viser.js)
      bout = t.months[t.months.length - 1],
      fois = Math.floor(
        b.diffDays(M.today, bout + '-' + String(b.dim(bout)).padStart(2, '0')) / {jour: 1, semaine: 7, mois: 30.4375, an: 365.25}[c.par] +
          0.05
      );
    return {
      gros: parM * 12,
      phrase:
        P(v) +
        ' par ' +
        (c.par === 'mois' ? 'mois' : c.par) +
        ', ça fait <b>' +
        P0(parM * 12) +
        '</b> en un an et ' +
        P0(m5) +
        ' en 5 ans.',
      notes: [
        'Entre maintenant et ' +
          b.fml(M.plan.rows[M.plan.rows.length - 1].m) +
          ', ta vie courante doit déjà tenir en ' +
          P0(base) +
          ' par mois : avec ça, il resterait ' +
          P0(base - parM) +
          '.',
        k < 0
          ? 'Enveloppes tenues, ton compte ne passe jamais sous zéro.'
          : 'Même enveloppes tenues, ton compte passe sous zéro en ' + b.fml(t.months[k]) + '.',
        k2 < 0 ? '' : 'À ton rythme actuel, il passe sous zéro en ' + b.fml(t.months[k2]) + '.'
      ].filter(Boolean),
      ops: [],
      cles: [
        ['En un an', P0(parM * 12), ''],
        ["D'ici fin " + bout.slice(0, 4), P0(v * fois), b.plural(fois, 'fois', 'fois')]
      ],
      suites: [
        ['Et ' + b.eur0(v * 2) + ' ?', avec(c, {prix: v * 2, par: c.par})],
        ['Et ' + b.eur0(v / 2) + ' ?', avec(c, {prix: b.r2(v / 2), par: c.par})],
        ['Combien je peux mettre ?', avec(c, {m: 'capacite', prix: null})]
      ],
      n: M.ops.length
    };
  };
  REP.capacite = (c) => {
    const b = B(),
      M = NEO.M,
      p = M.plan,
      base = p.base.v,
      env = p.env,
      reel = p.reel,
      z = p.rows[p.rows.length - 1].m,
      f = (Z, x) => {
        for (let i = 0; i < Z.length; i++) if (Z[i] - x * (i + 1) < 0) return false;
        return true;
      };
    let x = 0;
    while (x < 3000 && f(M.traj.A, x + 5)) x += 5;
    const d = b.r2(base - env),
      vrai = reel && !M.vieux ? b.r2(base - reel) : 0;
    return {
      gros: Math.max(0, d, vrai),
      phrase:
        d > 5
          ? "Jusqu'en " + b.fml(z) + ', tu peux mettre <b>' + P0(d) + ' par mois</b> de côté en tenant tes enveloppes.'
          : vrai > 5
            ? 'Oui, <b>' +
              P0(vrai) +
              ' par mois</b>, si tu continues comme en ce moment : tu vis avec ' +
              P0(reel) +
              ' par mois, moins que tes enveloppes (' +
              P0(env) +
              ').'
            : "Jusqu'en " +
              b.fml(z) +
              ', <b>rien de sûr</b> : ta vie courante doit tenir en ' +
              P0(base) +
              ' par mois et tes enveloppes font déjà ' +
              P0(env) +
              '.',
      notes: [
        reel && !(d <= 5 && vrai > 5) ? 'Ton rythme réel : ' + P0(reel) + ' par mois.' : '',
        x > 0
          ? "Sur toute la période jusqu'à fin 2034, enveloppes tenues, " + P0(x) + ' par mois passeraient sans jamais aller sous zéro.'
          : 'Ce qui débloque tout : tes dettes finies, puis ton embauche.'
      ].filter(Boolean),
      ops: [],
      suites: [
        ['Mes dettes', avec(c, {m: 'dettes', ents: []})],
        ['Si je mets 20 € par mois ?', avec(c, {m: 'epargne', prix: 20, par: 'mois'})]
      ],
      n: M.ops.length
    };
  };
  REP.lieu = (c) => {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      per = c.per[0] || mPer(M.cur),
      [i0, i1] = plageJ(per),
      V = {};
    let n = 0;
    for (let i = i0; i <= i1; i++)
      if (T.ville[i]) {
        V[T.ville[i]] = (V[T.ville[i]] || 0) + 1;
        n++;
      }
    const K = Object.keys(V).sort((x, y) => V[y] - V[x]);
    if (!K.length)
      return {gros: 0, phrase: 'Aucun paiement par carte ne me dit où tu étais ' + nomPer(per) + '.', ops: [], n: 0, suites: []};
    return {
      gros: V[K[0]],
      phrase:
        maj(nomPer(per)) +
        ', tu étais ' +
        (per.jour ? '' : 'surtout ') +
        '<b>' +
        e(aVille(K[0])) +
        '</b>' +
        (K.length > 1
          ? ', et aussi ' +
            K.slice(1, 4)
              .map((v) => e(aVille(v)))
              .join(', ')
          : '') +
        '.',
      notes: ["D'après la ville écrite sur tes paiements par carte."],
      graph:
        K.length > 1
          ? {
              t: 'rang',
              L: K.slice(0, 6).map((v) => ({
                nom: v,
                v: V[v],
                dit: b.plural(V[v], 'jour'),
                pc: V[v] / V[K[0]],
                c: avec(c, {m: 'depense', ents: [{t: 'ville', v: [v]}], per: [per]})
              }))
            }
          : null,
      ops: [],
      jour: per.a < M.months[0] ? null : per.a,
      suites: [["Ce que j'y ai dépensé", avec(c, {m: 'top', par: 'ville', per: [per]})]],
      n,
      jours: true
    };
  };
  /* ---------- le reste ---------- */
  REP.fiab = () => {
    const b = B(),
      M = NEO.M,
      A = M.audit,
      V = NEO.verdict,
      J = V ? V.juger() : null;
    return {
      gros: 1,
      phrase: M.vieux
        ? "Non, pas aujourd'hui : " + M.muet + '.'
        : A && A.explique
          ? 'Oui : ' +
            b.plural(A.nb, 'opération') +
            ' recalculées depuis ' +
            b.fml(A.baseMois) +
            ' retombent au centime sur le solde de ta banque.'
          : A
            ? 'Il y a un écart de ' + P(A.ecart) + " avec ta banque que je n'explique pas encore."
            : "Je n'ai pas encore de solde de ta banque à comparer.",
      notes: [
        M.lues.reste.length + M.lues.reconnues.length
          ? 'Dont ' +
            b.plural(M.lues.reste.length + M.lues.reconnues.length, 'somme lue', 'sommes lues') +
            " dans ton solde : ta banque n'a pas encore donné leur détail" +
            (M.lues.sans ? ', et ' + P(M.lues.sans) + ' restent sans nom' : '') +
            '.'
          : '',
        J ? 'Un deuxième moteur a refait ' + V.nf(J.n) + " chiffres de la page d'une autre façon : " + V.texte(J) + '.' : '',
        A && A.date ? 'Dernier solde de la banque : ' + b.fj(String(A.date).slice(0, 10)) + '.' : ''
      ].filter(Boolean),
      ops: [],
      act: J ? ['Voir le mur des chiffres', 'verdict'] : ['Voir tous les contrôles', 'frais'],
      preuve: 'solde',
      suites: [],
      n: A ? A.nb : 0
    };
  };
  REP.sansnom = () => {
    const b = B(),
      M = NEO.M,
      S = M.lues,
      L = NEO.base(M).L,
      R = L.filter((x) => x.o.reconnue === 'reste').reverse(),
      Q = new Set(b.sansReponse(M)),
      I = L.filter((x) => Q.has(x.o) && !x.o.reconnue).reverse(),
      ranger =
        b.plural(I.length, I.some((x) => x.v > 0) ? 'opération' : 'paiement') +
        " que je n'ai pas su ranger : " +
        I.slice(0, 4)
          .map((x) => e(x.nom) + ' ' + P(x.v))
          .join(', ') +
        '.';
    return {
      gros:
        S.sans ||
        -b.sum(
          I.filter((x) => x.v < 0),
          (x) => x.v
        ),
      phrase: S.sans
        ? '<b>' +
          P(S.sans) +
          '</b> sont partis sans détail depuis le ' +
          b.fj(S.reste.filter((o) => o.montant < 0)[0].entre) +
          " : ta banque a donné ton solde, pas encore ce que c'était."
        : I.length
          ? (S.recu ? '' : 'Ta banque a tout détaillé. ') + 'Il reste <b>' + ranger.replace(' que', '</b> que')
          : S.recu
            ? '<b>' + P(S.recu) + "</b> sont arrivés sans détail : ta banque a donné ton solde, pas encore d'où ça vient."
            : 'Tout ce qui a bougé sur ton compte a un nom.',
      notes: [
        S.recu && (S.sans || I.length) ? P(S.recu) + ' sont arrivés sans détail.' : '',
        S.sans && I.length ? 'Et ' + ranger : '',
        S.sans ? 'Quand le détail arrivera, il prendra leur place : rien ne sera compté deux fois.' : ''
      ].filter(Boolean),
      ops: R.concat(I),
      act: S.sans ? ["Dire ce que c'était", 'lue-ouvrir', ''] : I.length ? ["Les trier d'un geste", 'tri', 'data-k="nom"'] : null,
      suites: [],
      n: R.length + I.length
    };
  };
  const nomEcran = (c) =>
    c.ecran
      ? c.ecran[4] ||
        (NEO.NOMV || {})[c.ecran[2]] ||
        (NEO.ESPACES.find((x) => x[0] === c.ecran[2]) || [])[1] ||
        {
          tresor: 'La rue des gains',
          attaque: "Plan d'attaque",
          appel: "Le simulateur d'appel",
          heures: 'Ta semaine de travail',
          levier: 'Le levier salaire'
        }[c.ecran[2]] ||
        c.ecran[2]
      : null;
  // un écran à ouvrir, l'aide, un bonjour, la fiabilité : leur nom suffit, les mots de la question n'y ajoutent rien
  const SEUL = /^(?:ouvrir|aide|salut|fiab|vigie)$/,
    nomSeul = (c) => nomEcran(c) || NOMM[c.m] || c.m;
  REP.ouvrir = (c) => ({
    gros: 0,
    phrase: "J'ouvre « " + nomEcran(c) + ' ».',
    ecran: c.ecran,
    ops: [],
    suites: [],
    n: 0
  });
  REP.prouver = (c) => Object.assign(REP.reste(avec(c, {m: 'reste', per: []})), {ouvrePreuve: 'parJour'});
  REP.vigie = (c) => {
    const L = NEO.vigie ? NEO.vigie().actifs : [];
    if (!L.length)
      return {
        gros: 0,
        phrase: "Rien d'urgent. Je surveille tes comptes et je te préviens.",
        ops: [],
        suites: [['Combien par jour ?', avec(c, {m: 'reste', per: []})]],
        n: NEO.M.ops.length
      };
    return {
      gros: L.length,
      phrase: '<b>' + L[0].titre + '.</b> ' + L[0].phrase,
      notes:
        L.length > 1
          ? [
              'Ensuite : ' +
                L.slice(1, 4)
                  .map((x) => B().min1(x.titre))
                  .join(' ; ') +
                '.'
            ]
          : [],
      ops: [],
      vigie: true,
      suites: [],
      n: NEO.M.ops.length
    };
  };
  REP.salut = (c) => {
    const M = NEO.M,
      F = M.fdm;
    return Object.assign(REP.reste(avec(c, {m: 'reste', per: []})), {
      phrase:
        'Salut. ' +
        (F.reste >= 0
          ? 'Tu peux dépenser <b>' + P(F.parJour) + "</b> aujourd'hui, et il te reste " + P(F.reste) + " jusqu'à la paye."
          : 'Attention. ' + B().manque(M).dire(P(-F.reste)))
    });
  };
  REP.aide = (c) => ({
    gros: 0,
    phrase: "Demande-moi n'importe quoi sur ton argent, comme tu parles. Je réponds tout de suite, sans réseau.",
    exemples: true,
    ops: [],
    suites: [],
    n: 0
  });

  // ta banque se tait et une paye a pu arriver depuis : tout ce qui part de ton solde d'aujourd'hui serait inventé. Je dis ce que je sais, et ce qu'il me faut
  const DU_SOLDE = /^(reste|tenir|souszero|acheter|etat|conseil|perdu|envie|limite|payer|manque)$/;
  function sansVue(c) {
    const b = B(),
      M = NEO.M,
      q = b.manque(M);
    return {
      gros: M.payPerdue ? M.solde : M.fdm.reste,
      court: 'je ne sais pas',
      phrase:
        '<b>Je ne peux pas te le dire.</b> ' +
        maj(M.aveugleDit) +
        '. Ce jour-là, ' +
        (M.payPerdue
          ? 'tu avais <b>' + P(M.solde) + '</b> ' + b.surCompte(M) + '.'
          : (q ? 'il allait te manquer <b>' + P(q.v) : 'il te restait <b>' + P(M.fdm.reste)) + '</b> ' + M.payJusqua + '.'),
      notes: ['Donne-moi le solde que ta banque affiche : je recale tout, et je te réponds pour de bon.'],
      ops: [],
      due: NEO.aVerifier(M),
      muet: 1,
      suites: [
        ['Ma paye est arrivée ?', avec(c, {m: 'paye', arrivee: true, per: [], ents: []})],
        ['Ce qui doit tomber', avec(c, {m: 'prochain', per: [], ents: []})]
      ],
      n: M.ops.length
    };
  }

  // d'une période commencée après son dernier message, je ne sais rien non plus : « aucune dépense » serait faux. Ce que tu as noté toi-même compte quand même
  const DU_PASSE =
      /^(?:depense|recu|nombre|moyenne|gros|top|part|comparer|pourquoi|bilan|jour|sans|evolution|lieu|decouvert|extreme|dernier|premier|record)$/,
    EN_ENTIER = /^(?:moyenne|part|comparer|pourquoi|sans|lieu|decouvert|extreme)$/;
  function inconnue(c) {
    const M = NEO.M,
      p = M.vieux && DU_PASSE.test(c.m) && (c.pus || c.per).find((x) => x.a > VU() && x.a <= M.today);
    return p && (EN_ENTIER.test(c.m) || !filtrer(c, p).length) ? p : null;
  }
  // ce qui devait passer pendant le silence, pour ce que la question nomme
  function etaitPrevu(c, p, recu) {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      court = (o) =>
        e(
          b.min1(
            String(o.label)
              .replace(/\s*\([^)]*\)/g, '')
              .split(/\s+·\s+/)[0]
          )
        );
    if (recu) {
      const d = M.payDouteLe;
      return d && d >= p.a && d <= p.b && c.ents.every((x) => x.salaire)
        ? 'Ta paye était attendue le ' + b.fj(d) + ' : ' + P0(M.salaireMois(M.payDoute)) + '.'
        : '';
    }
    if (c.min != null || c.max != null || c.wd || c.enLigne || (c.mots.length && c.m !== 'depense')) return '';
    const L = dus(avec(c, {rdv: 0}), T.auj, T.auj + 3).filter((x) => x.o.retard && x.o.prevu >= p.a && x.o.prevu <= p.b);
    if (!L.length) return '';
    return L.length > 3
      ? "C'était prévu : " + b.plural(L.length, 'paiement') + ', ' + P(b.sum(L, (x) => Math.abs(x.o.montant))) + ' en tout.'
      : "C'était prévu : " +
          b.etListe(L.map((x) => court(x.o) + ', ' + P(Math.abs(x.o.montant)) + (p.jour ? '' : ', le ' + b.fj(x.o.prevu)))) +
          '.';
  }
  function sansNouvelles(c, p) {
    const b = B(),
      M = NEO.M,
      recu = c.m === 'recu' || c.sens === 'recu',
      compte = /^(?:depense|recu|nombre|gros|top|dernier|premier)$/.test(c.m),
      d =
        compte &&
        filtrer(c, null)
          .filter((x) => x.date < p.a && (recu ? x.v > 0 : x.v < 0))
          .pop(),
      quoi = recu
        ? 'ce que tu as reçu'
        : /^(?:bilan|jour)$/.test(c.m)
          ? "ce qui s'est passé"
          : c.m === 'lieu'
            ? 'où tu étais'
            : /^(?:decouvert|extreme)$/.test(c.m)
              ? 'où en était ton compte'
              : 'ce que tu as dépensé ' + sujet(c.type === 'achat' ? avec(c, {type: null}) : c);
    return {
      gros: null,
      court: 'je ne sais pas',
      phrase: '<b>Je ne sais pas</b> ' + quoi + ' ' + nomPer(p) + ' : ' + M.muet + '.',
      notes: [
        /^(?:depense|recu|jour|bilan)$/.test(c.m) ? etaitPrevu(c, p, recu) : '',
        d ? 'La dernière que je connais : ' + P(Math.abs(d.v)) + ', ' + e(d.nom) + ', le ' + b.fj(d.date) + '.' : '',
        'Donne-moi le solde que ta banque affiche : je recale tout.'
      ],
      ops: [],
      muet: 1,
      suites: [
        ['En ' + b.fml(VUM()), avec(c, {m: /^(?:recu|bilan|gros|top|nombre)$/.test(c.m) ? c.m : 'depense', per: [mPer(VUM())]})],
        ['Ma paye est arrivée ?', avec(c, {m: 'paye', arrivee: true, per: [], ents: []})]
      ],
      n: M.ops.length
    };
  }

  // « la pharmacie » : à quoi je me fie, et ce que fait tout le poste ; « le coiffeur » : pourquoi c'est tout le poste
  function motPrecis(c, R) {
    const E = c.ents || [],
      et = E.filter((x) => x.etroit),
      P1 = (c.pus || c.per || [])[0] || null;
    if (c.chose || !ETROIT_OK.test(c.m || 'depense')) return [];
    const N = E.filter((x) => x.flou).map(
      (x) => 'Ta banque ne dit pas ce qui était « ' + e(x.flou) + ' » : je compte tout le poste « ' + e(x.v[0]) + ' ».'
    );
    if (!et.length || c.m === 'dernier' || c.m === 'premier') return N;
    let tout = '';
    if ((c.m || 'depense') === 'depense' && et.length === E.length && et.every((x) => x.v[0] === et[0].v[0])) {
      const k = avec(c, {ents: [entier(et[0])]}),
        t = valeur(k, filtrer(k, P1));
      if (t > Math.abs(R.gros || 0) + 0.005) {
        tout = ' Tout le poste « ' + e(et[0].v[0]) + ' » : <b>' + P(t) + '</b>.';
        R.suites = [['Tout le poste ' + et[0].v[0], avec(k, {per: c.per})]].concat(R.suites || []);
      }
    }
    return N.concat('Je me fie au nom du magasin.' + tout);
  }
  // avant tes relevés, « rien vu » ne veut pas dire « rien dépensé » : la réponse le dit
  const avantTout = (c) => ({
      gros: 0,
      phrase:
        "Je n'ai aucune opération " + c.per.map(nomPer).join(' ni ') + '. Tes relevés commencent en ' + B().fml(NEO.M.months[0]) + '.',
      ops: [],
      n: 0,
      suites: [['Depuis le début', avec(c, {per: [toutPer()]})]]
    }),
    tropVieux = (c) => c.per.length > 0 && c.per.every((p) => p && p.b && p.b < NEO.M.months[0] + '-01');
  function repondre(c) {
    if (!c) return null;
    c = elargir(c);
    const t0 = performance.now();
    let R;
    try {
      delete c.pus;
      R =
        c.chose && c.mots.length && CHOSE_OK.test(c.m || 'depense')
          ? rienDe(c)
          : NEO.M.aveugle && DU_SOLDE.test(c.m)
            ? sansVue(c)
            : (REP[c.m] || REP.depense)(c);
      const inc = inconnue(c);
      if (inc) R = sansNouvelles(c, inc);
      if (R && !R.gros && !(R.ops || []).length && !ailleurs(c) && tropVieux(c)) R = avantTout(c);
    } catch (x) {
      console.error('cerveau ' + c.m, x);
      return null;
    }
    if (!R) return null;
    R.m = c.m;
    R.cadre = c;
    R.nom = nommer(c);
    if (c.liste && (R.ops || []).length > 1) {
      R.opsVu = 60;
      R.phrase = 'Les voici. ' + R.phrase;
    }
    R.phrase = lier(
      String(R.phrase || '')
        .replace(/ {2,}/g, ' ')
        .replace(/ ([.,])/g, '$1')
        .trim()
    );
    R.notes = (R.notes || []).filter(Boolean).concat(motPrecis(c, R)).map(lier);
    // ta banque se tait : la réponse le dit et propose de recaler, sauf si elle ne regarde pas ton compte ou seulement un passé déjà connu
    const x = ailleurs(c),
      P1 = c.pus || c.per,
      connu = !R.muet && P1.length && P1.every((p) => p.b && p.b <= VU());
    if (
      NEO.M.vieux &&
      !connu &&
      (!x ||
        x === NEO.etsi ||
        x === NEO.etat ||
        (x === NEO.suppose && /^(?:impaye|decale|avance|retard|panne|jeune|depasse)$/.test(c.sup.t))) &&
      !/^(vigie|aide|ouvrir|salut|mot|vol|aidants|detresse|autorise|merci|nul|qui|origine|prive|doit|date|avale|refus|bienpaye|tarif|mesure)$/.test(
        c.m
      )
    ) {
      // déjà dit dans la réponse : une fois suffit
      const dit = [R.phrase].concat(R.notes).some((t) => NEO.plat(t).includes(NEO.plat(NEO.M.muet)));
      if (c.m !== 'fiab' && !R.muet && !dit)
        R.notes.unshift('Attention : ' + NEO.M.muet + ". Je ne sais rien de ce qui s'est passé après.");
      R.act = R.act || ['Donner mon solde', 'ph-ouvrir', 'data-t="solde "'];
    }
    R.cles = R.cles || [];
    R.ops = R.ops || [];
    // « en janvier » peut aussi vouloir dire celui d'avant
    if (c.hier && c.hier.per.length) R.suites = [[maj(nomPer(c.hier.per[0]).replace(/&#39;/g, "'")), c.hier]].concat(R.suites || []);
    R.suites = (R.suites || []).filter((x) => x && x[1]).slice(0, 5);
    if ((c.ignores || []).length && c.m !== 'ouvrir' && c.m !== 'acheter')
      R.notes.push(
        "Je n'ai pas tenu compte de " +
          B().etListe(c.ignores.map((w) => '« ' + e(ditDe(c, w)) + ' »')) +
          ' : ' +
          (c.ignores.length > 1 ? 'ces mots ne sont' : / /.test(c.ignores[0]) ? "ce nom n'est" : "ce mot n'est") +
          ' dans aucune de tes opérations.'
      );
    if (c.horsRien && c.horsRien.length)
      R.notes.push(
        'Rien à enlever pour ' +
          B().etListe(c.horsRien.map((w) => '« ' + e((NEO.etat && c.q && NEO.etat.outils.telQuel(c.q, w)) || w) + ' »')) +
          ' : ' +
          (c.horsRien.length > 1 ? 'ces mots ne sont' : "ce mot n'est") +
          ' dans aucune de tes opérations.'
      );
    R.source =
      R.source ||
      (R.jours
        ? 'Calculé sur ' + nbr(R.n) + ' jours de compte, sur ton appareil.'
        : R.prevu
          ? 'Calculé sur ce qui est connu : contrats, prélèvements habituels, échéances.'
          : R.n
            ? sources(R.n)
            : '');
    R.compris = comprisDe(c);
    R.court = R.court || courtDe(R);
    R.ms = performance.now() - t0;
    return R;
  }
  const lier = (t) =>
    String(t)
      .replace(/ ([:;?!»])/g, '\u00a0$1')
      .replace(/« /g, '«\u00a0'); // la ponctuation double ne passe jamais seule à la ligne
  const courtDe = (R) => {
    const m = R.phrase.match(/<b>(.*?)<\/b>/),
      t = m ? m[1].replace(/[\s\u00a0]*[.:,;]$/, '') : '';
    if (R.m === 'tenir') {
      const S = NEO.M.fdm.scen,
        k = S.filter((x) => x.soldePaye < 0).length;
      return !k ? 'oui' : k === S.length ? 'non' : 'ça dépend';
    }
    if (R.m === 'reste') {
      // la même unité que la réponse : par jour, par semaine, par mois, ou pour ces jours-là
      const u = R.phrase.match(/<\/b>( par (?:jour|semaine|mois))/);
      return (
        (R.gros < 0 ? 'manque ' + P(-R.gros) : t.replace(/^Rien.*/, 'rien') + (u ? u[1] : '')) +
        (NEO.M.vieux ? ', le ' + B().fjs(NEO.M.vuLe) : '')
      );
    }
    if (R.m === 'fiab')
      return NEO.M.vieux
        ? 'non, chiffres du ' + B().fjs(NEO.M.vuLe)
        : NEO.M.audit && NEO.M.audit.explique
          ? 'oui, au centime'
          : 'à vérifier';
    if (R.m === 'paye') return P0(R.gros) + ' le ' + B().fjs(NEO.M.payPrevue);
    if (/^(vigie|aide|ouvrir|salut)$/.test(R.m)) return '';
    return t || (typeof R.gros === 'string' ? R.gros.toLowerCase() : R.gros ? P(R.gros) : '');
  };
  // ce que j'ai compris, morceau par morceau : chaque morceau se touche pour être changé
  const comprisDe = (c) => {
      const x = ailleurs(c);
      return x ? x.compris(c) : comprisDe0(c);
    },
    comprisDe0 = (c) =>
      SEUL.test(c.m)
        ? [{r: 'm', nom: nomSeul(c)}]
        : [{r: 'm', nom: titre0(c)}].concat(
            c.ton === 'paye' ? [] : c.ents.map((x, k) => ({r: 'e', k, nom: nomEnt(x), corrige: x.corrige})),
            horsDit(c) ? [{r: 'h', nom: horsDit(c).replace(/^./, (m) => m.toUpperCase())}] : [],
            c.mots.length ? [{r: 'w', nom: '« ' + enMots(c) + ' »'}] : [],
            c.prix != null ? [{r: 'x', nom: B().eur(c.prix)}] : [],
            c.min != null || c.max != null
              ? [
                  {
                    r: 'b',
                    nom:
                      c.min != null && c.max != null
                        ? 'de ' + B().eur0(c.min) + ' à ' + B().eur0(c.max)
                        : c.min != null
                          ? 'plus de ' + B().eur0(c.min)
                          : 'moins de ' + B().eur0(c.max)
                  }
                ]
              : [],
            c.wd
              ? [{r: 'd', nom: c.wd.length === 2 ? 'week-ends' : c.wd.length === 5 ? 'en semaine' : JS[c.wd[0]].replace('le ', '') + 's'}]
              : [],
            c.m === 'acheter' || c.le
              ? [{r: 'q', nom: (c.le ? c.le.nom.replace(/^en /, '') : "aujourd'hui").replace(/^./, (m) => m.toUpperCase())}]
              : c.per.map((p, k) => ({r: 'p', k, nom: p.nom.replace(/^en /, '').replace(/^./, (m) => m.toUpperCase())}))
          );
  // les réponses qui fouillent ton relevé avec tes mots : là, un mot qui ne ramène rien change tout
  const CHERCHEUR =
    /^(?:depense|moyenne|nombre|premier|dernier|passe|recu|evolution|record|top|gros|part|dettes|pourquoi|comparer|normal)$/;
  const PAYER =
    / (?:depens\w*|pay\w*|paie\w*|coute\w*|combien|achet\w*|achats?|preleve\w*|vire\w*|recu\w*|mis|claque\w*|total|debit\w*|operations?|transactions?|fois|rembours\w*) /;
  /* Après une première question, « et en novembre ? » se lit avec elle ; « c'est quand que je suis payé ? » se lit seule.
     Une phrase entière ne dépend jamais de ce qui la précède, et une suite dont rien n'a été compris ne répète pas la réponse d'avant. */
  const PARLE = /^(?:q|s0|m|ton|dits|dit|ignores|suivi|defaut|large|agent|lu|verbe)$/, // ce qui vient des mots tapés, pas de ce qui est demandé
    simples = (o) =>
      o && typeof o === 'object'
        ? Object.keys(o)
            .filter((k) => !PARLE.test(k) && o[k] && !(k === 'suite' && o[k] === true) && /^(?:string|number|boolean)$/.test(typeof o[k]))
            .sort()
            .map((k) => [k, o[k]])
        : o || 0,
    trace = (c) =>
      JSON.stringify([
        c.m,
        c.ton || '',
        (c.ents || []).map((x) => x.t + ':' + nomEnt(x)),
        (c.per || []).map((p) => p.a + '/' + p.b),
        c.mots || [],
        [c.prix, c.min, c.max, c.wd, c.sauf].map((x) => (x == null ? null : x)),
        c.le ? c.le.nom : '',
        c.quand || 0,
        c.sup || 0,
        c.fois || 0,
        simples(c), // à qui, quel groupe, quelle piste, combien de minutes
        simples(c.si)
      ]),
    BOUT =
      /^(?:et|ou|mais|plutot|sans|avec|pareil|meme|du coup|alors|donc|ok|oui|non|sinon|en|depuis|la semaine|le mois|l an|la|ca|cela|c est (?:ca|la|lui|elle|normal|beaucoup|grave|sur|vrai|bien|bon|trop)) /,
    // « je le prends en mars », « je peux la payer » : le mot désigne ce dont on parlait
    RENVOI =
      / (?:(?:je|on|tu|j|il|elle) (?:le|la|l|les|en|y) (?!(?:mois|semaine|annee|fin|debut|jour|week|plus|moins)\b)[a-z]+|(?:peux|peut|dois|doit|vais|veux|faut|pour|de|d) (?:le|la|l|les|en) [a-z]+(?:er|ir|oir|dre|tre|vre)|ca|cela|celui|celle|ceux|lui|dedans|dessus) /,
    ET = /^(?:et|mais|donc|alors|du coup|sinon|ok|bon) /,
    // « et combien en tabac ? » garde le mois d'avant ; « et quand j'aurai 300 € de côté ? » n'a besoin de personne
    entiere = (n0, s, c, n = n0.replace(ET, '')) =>
      n.split(' ').length > 3 &&
      (n === n0 || !(/^si /.test(n) || CHERCHEUR.test(s.m) || /^(?:bilan|acheter)$/.test(s.m))) &&
      !BOUT.test(n + ' ') &&
      !RENVOI.test(' ' + n + ' ') &&
      !(s.ignores || []).length &&
      (s.m !== 'envie' || c.m !== 'acheter') &&
      (s.m === 'bilan'
        ? /\b(?:bilan|resume|recap\w*|point)\b/.test(n)
        : !CHERCHEUR.test(s.m) || (s.ents || []).length > 0 || (s.mots || []).length > 0 || s.prix != null),
    // « je peux le payer en 3 fois ? »
    ENFOIS =
      /^(?:et )?(?:(?:est ce que )?(?:je|on) (?:peux|peut|pourrais|pourrait) |si (?:je |j |on )|pour )?(?:(?:le|la|l|les|ca) )?(?:(?:pay|paie|regl|pren|achet)\w* )?(?:(?:le|la|l|les|ca) )?en (\d{1,2}|deux|trois|quatre|cinq|six|dix|douze|plusieurs) fois(?: (?:sans frais|c est possible|possible|(?:ca (?:fait|ferait|donne) )?combien(?: par mois)?))?$/,
    EN_FOIS = {deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, dix: 10, douze: 12, plusieurs: 3},
    lireSuite = (q, prec, o) => {
      const n = norm(q).trim(),
        k = n.split(' ').length;
      if (prec && !(o || {}).neuf && prec.prix != null && /^(?:acheter|envie|enfois)$/.test(prec.m)) {
        const f = n.match(ENFOIS);
        if (f && (EN_FOIS[f[1]] || +f[1]) > 1) return avec(prec, {q, s0: norm(q), m: 'enfois', n: EN_FOIS[f[1]] || +f[1], ignores: []}); // le mot inconnu a déjà été dit au premier achat
      }
      let c = comprendre(q, prec, o);
      if (!prec || (o || {}).neuf) return c;
      const s = comprendre(q, null, o);
      // « compare avec octobre » : la même chose, à un autre moment
      if (
        c &&
        c.m === 'comparer' &&
        !(c.ents || []).length &&
        (prec.ents || []).length &&
        /^(?:et )?(?:(?:tu peux|peux tu) )?(?:(?:le|la|les) )?compar\w* (?:(?:ca|cela|le|la|les) )?(?:avec|a|au|aux) /.test(n)
      ) {
        const p = (prec.per || []).length === 1 ? prec.per[0] : null,
          z = (c.per || [])[(c.per || []).length - 1],
          jours = (x) => B().diffDays(x.a, x.b),
          // « courses en novembre », puis « compare à l'an dernier » : novembre de l'an dernier, pas toute l'année
          autre = !p || !z ? z : jours(z) > 300 && jours(p) < 200 ? (p.mois ? mPer(z.a.slice(0, 4) + p.a.slice(4, 7)) : null) : z;
        if (!p || !z || autre) return avec(c, {ents: prec.ents, mots: prec.mots || [], per: p && autre ? [p, autre] : c.per});
      }
      if (!c) return s;
      if (trace(c) === trace(prec)) return s || (k > 3 ? null : c);
      // le poste nommé a disparu de la suite ; « et pour la voiture ? » après « gagner plus » en a fait un groupe de pistes
      if (s && (s.ents || []).length > 0 && !(c.ents || []).length && !(c.grp || c.qui || c.piste || c.theme || c.mesure)) return s;
      if (s && entiere(n, s, c)) return s;
      // un achat ou une paye qui répond mot pour mot la même chose n'a pas entendu la suite
      if (c.m === prec.m && /^(?:acheter|paye)$/.test(c.m) && !(o || {}).enCours) {
        const X = (z) => JSON.stringify([z.prix, z.le ? z.le.nom : '', z.quand || 0, z.fois || 0, z.par || '', z.ton || '']),
          pareil = c.m === 'acheter' ? X(c) === X(prec) : ((a, b) => !!a && !!b && a.phrase === b.phrase)(repondre(c), repondre(prec));
        if (pareil) return s || (k > 3 ? null : c);
      }
      // rien de sûr quand elle est seule, et un mot pris au hasard avec la suite : Claude
      if (!s && k > 4 && (c.mots || []).length && !(c.ents || []).length) return null;
      if (!s && /^(?:il|elle|ils|elles) (?:me |m )/.test(n) && !estPers(prec)) return null;
      return c;
    };
  // les règles lisent, les exemples vérifient : quand ils ne sont pas d'accord, neo/sens.js tranche ou demande
  const C_ENFOIS = (t) => {
    const f = t.match(ENFOIS);
    return f ? EN_FOIS[f[1]] || +f[1] : 0;
  };
  const demander = (q, prec, o) => {
    const c0 = lireSuite(q, prec, o),
      d = NEO.sens ? NEO.sens.decider(q, c0, prec, o) : {c: c0};
    let R = d.c ? repondre(d.c) : null;
    // rien lu : la même question, remise dans l'ordre (neo/parler.js). Une réponse n'est gardée que si tous ses mots ont servi
    if (!R && NEO.parler && !(o || {}).enCours) {
      for (const t of NEO.parler.tournures(q)) {
        const c = comprendre(t, prec, o),
          r = c && !(c.ignores || []).length && !c.agent ? repondre(c) : null;
        if (r && !r.vide && ((r.ops || []).length || !(c.mots || []).length)) {
          c.q = q;
          R = r;
          break;
        }
      }
    }
    /* rien lu, rien trouvé avec tes mots, un mot pris au hasard d'un relevé sans parler de dépense, ou une chose que seul ton agent sait faire :
       d'abord ce qui est déjà écrit là-dessus dans tes notes (neo/notes.js) */
    if (NEO.notes && !(o || {}).enCours) {
      const k = (R && R.cadre) || {},
        mots = (k.mots || []).length > 0 && CHERCHEUR.test(R.m || k.m || ''),
        // un mot seul (« mes chèques ») cherche dans le relevé ; une phrase entière qui n'y parle pas de payer, non
        hasard =
          mots &&
          norm(q).trim().split(' ').length > 3 &&
          k.m === 'depense' &&
          !(k.ents || []).length &&
          !(k.per || []).length &&
          k.prix == null &&
          !PAYER.test(norm(q));
      if (!R || (mots && !(R.ops || []).length) || hasard || k.absent || (k.agent && !/^(?:noter|changer)$/.test(k.m))) {
        const n = NEO.notes.pour(q),
          r = n && (!(hasard || k.agent) || n.part >= 0.72) && repondre(n);
        if (r) return r;
      }
    }
    if (R && d.relu) {
      R.relu = d.relu;
      if (d.autre) R.suites = [['Plutôt : ' + nommer(d.autre).replace(/&#39;/g, "'"), d.autre]].concat(R.suites).slice(0, 5);
    }
    return R;
  };
  window.CERVEAU = {
    travail: (h) => TRAVAIL.test(h) && !CONSOMME.test(h),
    AVIS,
    enFois: C_ENFOIS,
    CHERCHEUR,
    objet,
    norm,
    jourPerdu,
    tesMots: (s) => maBanque(appris(s)),
    periodes,
    entites,
    lexique,
    comprendre,
    mesurer,
    repondre,
    demander,
    filtrer,
    valeur,
    compte,
    nommer,
    avec,
    sujet,
    enCat,
    nomEnt,
    // « la pharmacie », « un burger » : les magasins qui portent ce nom, sinon tout le poste ; un mot jamais payé reste, il compte zéro
    preciser: (E, q) => precis({m: 'depense', ents: E, mots: [], sauf: null, sens: null}, q, true).ents,
    entier,
    uneFois,
    dus,
    dettesDe,
    horsDit,
    sansVue,
    nomAchat,
    usuel,
    gagneDe,
    CONSOMME,
    // ce que tu peux dépenser chaque mois sans jamais passer sous zéro, sur les mois du plan
    tenable: () => tenableJusque(NEO.M.plan.rows[NEO.M.plan.rows.length - 1].m),
    quoiA,
    termes,
    aLui,
    lotDit,
    mPer,
    aPer,
    toutPer,
    der12,
    nomPer,
    parMois,
    REP,
    ECRANS,
    NMOIS,
    NJ,
    VIDES,
    ailleurs
  };
})();
