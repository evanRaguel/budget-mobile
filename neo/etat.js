'use strict';
/* L'oreille du débutant : les questions toutes simples, celles qu'on pose à un ami et pas à une appli.
   « ça va ? », « c'est grave ? », « y a un truc bizarre ? », « c'est quoi ce truc de 20 € ? », « quoi de neuf ? », « je fais quoi ? », « comment dépenser moins ? ».
   D'abord une réponse franche, puis les chiffres qui la prouvent, puis ce qu'on peut faire.
   Rien n'est supposé : tout sort du même calcul que le reste de la page, et les règles des banques viennent de pages officielles relues à la date écrite. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    PT = () => window.PISTES,
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    // une somme exacte : ronde si elle l'est, au centime sinon
    PX = (v) => (Math.abs(v - Math.round(v)) < 0.005 ? P0(v) : P(v));
  if (!NEO || !C) return;
  const M = () => NEO.M,
    e = (s) => B().esc(s),
    TX = (t) => NEO.texte(t),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    cadre = (o) =>
      Object.assign(
        {
          m: 'etat',
          per: [],
          ents: [],
          mots: [],
          ignores: [],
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
      ),
    vers = (c, m, o) => cadre(Object.assign({q: c.q, s0: '', m}, o || {}));

  /* ---------- 1. ce qui entoure la question sans rien y changer ---------- */
  const DEVANT =
      /^(?:dis(?: moi)?|alors|bon|ben|bah|euh|heu|hey|he|eh|ah|oh|ok|okay|stp|svp|s il te plait|franchement|honnetement|sincerement|serieusement|serieux|en gros|en vrai|en fait|au fait|du coup|et|mais|donc|bref|sinon|juste|genre|enfin|attends?|frere|frerot|bro|mec|wesh|wsh|claude|salut|coucou|bonjour|bonsoir|hello|yo|en ce moment|actuellement|maintenant|aujourd hui|la(?= (?:je|j|on|c|ca|il|tu) )) (?=\S)/,
    DERRIERE =
      / (?:stp|svp|s il te plait|en ce moment|actuellement|maintenant|aujourd hui|ce mois ci|ce mois|du coup|alors|en vrai|ou pas|ou quoi|ou non|ou bien|en fait|au final|finalement|franchement|serieux|claude|frere|bro|mec|merci|hein|nan|pour l instant|pour le moment|d apres toi|selon toi|a ton avis|la|dis moi|tu crois|tu penses|ou)$/;
  function nettoie(s00) {
    // « c'est normal, ce prix pour Claude ? » : ici Claude est un abonnement, pas la personne à qui tu parles
    const s0 = s00.replace(/ (pour|de|d|chez|sur|abonnement|mon|coute|coutent|paie|paye|depense) claude(?= )/g, ' $1 claudeabo');
    let s =
      ' ' +
      s0
        .trim()
        .replace(/ +/g, ' ')
        .replace(
          /\bc (?=(?:quoi|grave|normal|bon|ok|chaud|mort|tendu|la|pas|fini|foutu|mal|cuit|serre|limite|bizarre|louche)\b)/g,
          'c est '
        ) +
      ' ';
    s = s
      .replace(/ (?:qu|quest|ques|kes) (?:est )?ce qu(?:e|i)? /g, ' quoi ')
      .replace(/ (?:est ce qu(?:e|i)?|est ce que|esk|eske|esque|esqe|es ce que|est que) /g, ' ')
      .replace(
        / (?:(?:tu|t) (?:crois|penses|trouves|dirais|sais) (?:que|qu|si)|j ai l impression (?:que|qu)|je (?:ne )?(?:sais|savais) pas si|je me demande si|je (?:voudrais|veux|voulais) savoir si|(?:tu )?peux(?: tu)? me dire si|dis moi si) /g,
        ' '
      )
      .replace(/ ai je /g, ' j ai ')
      .replace(/ (?:puis|peux) je /g, ' je peux ')
      .replace(/ (suis|dois|devrais|vais|risque|fais|gere|perds|gaspille|depense) je /g, ' je $1 ')
      .replace(/ (?:il )?y (?:a|aurait|avait)(?: t il)? /g, ' il y a ')
      .replace(/ est ce (?!qu)/g, ' c est ')
      .replace(/ (je|j|tu|t|il|ca|sa|on|rien|c) (?:ne|n) /g, ' $1 ')
      .replace(/ sa (?=(?:va|vas|craint|roule|baigne|devient|se)\b)/g, ' ca ')
      .replace(/ ca vas /g, ' ca va ')
      .trim();
    for (let i = 0; i < 6; i++) {
      const x = s.replace(DEVANT, '').replace(DERRIERE, '');
      if (x === s) break;
      s = x;
    }
    return s;
  }

  /* ---------- 2. les tournures, chacune entière : une question précise garde sa réponse précise ---------- */
  const re = (s) => new RegExp('^' + s + '$'),
    ADV =
      '(?: (?:vraiment|trop|tres|super|hyper|si|aussi|encore|toujours|plutot|un peu|assez|completement|totalement|carrement|deja|quand meme|tant que ca|plus|bien|en|la))*',
    // « avec mon argent », « sur mon compte en banque », « côté budget »
    CPT =
      '(?: (?:sur|avec|cote|niveau|au niveau de|pour|dans|de|du|d|en|a|mon|mes|ma|le|la|les|l|tout|tous|toutes|compte|comptes|argent|budget|finances?|banque|bancaires?|financiere?|financierement|sous|fric|thunes?|tunes?|situation|portefeuille|gestion|depenses|question|moi))*',
    MAL =
      '(?:grave|inquietant|alarmant|critique|catastrophique|dangereux|preoccupant|flippant|chaud|tendu|mort|foutu|cuit|rape|fini|serre|limite|risque|mauvais|mauvais signe|mal|mal barre|mal parti|(?:la |une |un )?(?:grosse )?(?:merde|galere|panade|mouise|deche|dech|hess|cata|catastrophe|misere|crise|bordel|enfer))',
    LE_COMPTE = '(?:mon compte|mes comptes|le compte|mon budget|mes finances|mon argent|ma situation|la situation|mon cas)',
    DANS =
      'dans (?:la |une |de |le |l )?(?:grosse |sacree |bonne |beaux? )?(?:merde|galere|panade|mouise|deche|dech|hess|sauce|difficulte|cata|draps?|misere|caca|petrin|embarras)';
  const TONS = [
    [
      'peur',
      re('(?:c est|ca devient|ca va etre|' + LE_COMPTE + ' (?:est|sont))' + ADV + ' ' + MAL + CPT),
      re(
        '(?:c est |' + LE_COMPTE + ' (?:est|sont) )?pas (?:terrible|top|bon|ouf|fou|genial|la joie|la fete|brillant|normal du tout)' + CPT
      ),
      re('(?:grave|inquietant|tendu|chaud)' + CPT),
      re(
        '(?:ca|' +
          LE_COMPTE +
          ')(?: va| vont)? (?:craint|pue|sent mauvais|sent pas bon|(?:trop |tres |si |plutot )?mal|pas(?: bien| fort| trop| du tout)?|se presente mal|s annonce mal|part en vrille)' +
          CPT
      ),
      re(
        '(?:je|on) (?:dois|devrais|peux|doit|devrait|vais)(?: pas)? (?:m |me |s |se |nous )?(?:en faire|inquieter|paniquer|stresser|flipper|angoisser|avoir peur|faire du souci|faire des cheveux blancs)' +
          CPT
      ),
      re(
        '(?:faut|il faut|faut il|il faudrait|de quoi|il y a de quoi)(?: que je)? (?:m |me |s |se )?(?:inquiet\\w*|paniqu\\w*|stress\\w*|flipp\\w*|angoiss\\w*|avoir peur|faire du souci|en faire)' +
          CPT
      ),
      re(
        '(?:je|on) (?:suis|est|vais etre)' +
          ADV +
          ' (?:mal|mal barre|mal parti|mal embarque|en galere|en danger|en difficulte|en crise|foutu|cuit|mort|ruine|fichu|grille|a la rue|a la ramasse|' +
          DANS +
          ')' +
          CPT
      ),
      re('(?:il y a )?(?:rien de|pas de|aucun|un) (?:trop |tres |bien )?(?:grave|mechant|inquietant|alarmant|catastrophique|danger)' + CPT)
    ],
    [
      'soutien',
      /^(?:je|on|j) (?:galere|rame|coule|stresse|flippe|panique|angoisse|craque|desespere|m inquiete|me fais du souci|ai peur|ai un peu peur|ai la trouille|ai des soucis d argent|ai des problemes d argent|en peux plus|m en sors pas|m en sors plus|y arrive pas|y arrive plus|arrive pas a m en sortir)(?: .{0,30})?$/,
      /^ca (?:m )?(?:inquiete|stresse|angoisse|fait peur|me fait peur|me stresse)$/,
      /^(?:j en ai marre|c est dur|c est trop dur)(?: .{0,30})?$/,
      /^(?:au secours|a l aide|sos|aidez moi|aide moi|help me|j ai besoin d aide|je suis au bout|j en peux plus)$/
    ],
    [
      'calme',
      re('(?:ca|sa|tout|' + LE_COMPTE + ') (?:va|vont|roule|baigne|gaze|se passe|se porte|se portent|se presente)' + ADV + CPT),
      re(
        '(?:tout |' +
          LE_COMPTE +
          ' )?(?:c est |est |sont )?(?:ok|bon|en ordre|nickel|carre|clean|sous controle|au vert|bien|sain|sains|stable)' +
          CPT
      ),
      re(
        '(?:je|on) (?:suis|est|reste)' +
          ADV +
          ' (?:tranquille|a l aise|large|bon|ok|en securite|a l abri|safe|peinard|pepere|serein|stable|solide|au large|dans les clous|dans le vert|dans les temps|sur la bonne voie)' +
          CPT
      ),
      re('(?:je|on) (?:suis|est) (?:vraiment |plutot |assez )?bien' + CPT),
      re(
        '(?:je|on) (?:peux|peut|pourrais|vais pouvoir)(?: (?:enfin|vraiment|encore|un peu))* (?:dormir|souffler|respirer|me detendre|me poser|etre|me relacher|profiter|vivre|partir)(?: (?:tranquille|tranquillement|serein|serenement|en paix|normalement|un peu|sur mes deux oreilles))*'
      )
    ],
    [
      'comment',
      re('comment (?:ca |il |elle )?(?:va|vont|vas|se porte|se portent|se passe|se presente)(?: t il| t elle)?' + CPT),
      re('(?:ca|' + LE_COMPTE + ') (?:va|vont|se porte|se portent|se passe|se presente|donne|dit) (?:comment|quoi)' + CPT),
      re('comment (?:je|on) (?:m en sors|s en sort|me debrouille|gere|m en tire|me situe|me porte)' + ADV + CPT),
      re('(?:je|on) (?:me debrouille|gere|m en tire|assure|m en sors)' + ADV + '(?: (?:bien|mal|comment|correctement))' + CPT),
      re('(?:je|on) (?:gere|assure)' + ADV + CPT),
      re('tu (?:me trouves|trouves que je suis) (?:comment|bien|bon)' + CPT),
      re('(?:tu (?:en )?penses quoi|que penses tu|quoi tu penses|tu trouves comment)(?: (?:de|du))?(?: tout ca)?' + CPT),
      re('(?:(?:donne|mets|fais)(?: moi)? )?(?:ma |une |mon |un )(?:note|score|evaluation)' + CPT),
      re('(?:note|evalue|juge)(?: moi)?(?: mon budget| ma gestion| mes finances)?'),
      /^je suis (?:bon|mauvais|nul|doue) (?:en|avec|pour)(?: .{0,25})?$/
    ],
    [
      'risque',
      re('(?:je|on) risque(?: (?:quoi|de quoi|gros|rien|quelque chose|beaucoup))?' + CPT),
      re('(?:quoi|que|qu) (?:je|on) risque' + CPT),
      re(
        '(?:quels? (?:sont )?|c est quoi |il y a |quoi comme )?(?:(?:les|mes|mon|le|des|un|plus gros|principaux) )*(?:risques?|dangers?|menaces?)' +
          CPT
      ),
      /^(?:c est quoi )?(?:le |au )pire(?: (?:qui (?:peut|pourrait) (?:m )?arriver|des cas|cas|scenario|scenario possible|il se passe quoi|ca donne quoi|quoi|ca fait quoi))*$/,
      /^(?:quoi|que|qu) (?:peut|pourrait|risque de) (?:mal tourner|m arriver|arriver|deraper|coincer|mal se passer)$/,
      /^il (?:peut|pourrait|risque de) (?:m )?(?:arriver|se passer) quoi$/,
      /^(?:a quoi )?je dois (?:faire attention|me mefier|surveiller)(?: a quoi| de quoi| quoi)?$/,
      /^(?:a quoi )?(?:il )?faut(?: il)? (?:faire attention|se mefier|surveiller)(?: a quoi| de quoi| quoi)?$/
    ],
    [
      'rouge',
      re(
        '(?:je|on|' +
          LE_COMPTE +
          ') (?:suis|est|sont)' +
          ADV +
          ' (?:dans le rouge|a decouvert|en decouvert|en negatif|negatif|dans le negatif|en dessous de zero|sous zero|a sec|fauche|en rouge|dans le moins|en moins|a zero|vide|sans argent|sans rien|sans le sou|sur la paille|pauvre)' +
          CPT
      ),
      /^j ai (?:plus|pas|encore|toujours|meme plus|presque plus)(?: (?:rien|un rond|un sou|une thune|une tune|beaucoup d argent|assez d argent|d argent|de l argent|de sous|des sous|de thunes?|de fric|de quoi vivre))(?: sur mon compte| de cote)?$/,
      /^il (?:me )?reste (?:plus )?rien(?: .{0,20})?$/
    ],
    [
      'bilan',
      re(
        '(?:(?:c est quoi|quelle est|comment est|montre(?: moi)?|donne(?: moi)?|fais(?: moi)?|dis(?: moi)?|explique(?: moi)?|resume(?: moi)?|je veux(?: voir)?|voir|analyse|decris) )?(?:ma |la |une? |l |mes |mon |les |le )?(?:situation|synthese|vue d ensemble|vue globale|vue generale|etat des lieux|topo|tableau d ensemble|point complet)(?: (?:actuelle|complete|complet|globale|generale|rapide|precise))*' +
          CPT
      ),
      re('(?:j|on|je) (?:en )?(?:suis|est) ouu' + CPT),
      re('ouu (?:j|on|je) (?:en )?(?:suis|est)' + CPT),
      re('ouu en (?:je suis|suis je|est on|on est|est|sont)' + CPT),
      re(LE_COMPTE + ' en (?:est|sont) ouu'),
      re('(?:c est quoi |donne(?: moi)? |montre(?: moi)? )?(?:l )?etat (?:de|du|d)' + CPT),
      /^(?:montre(?: moi)? |parle(?: moi)? de |voir )?(?:mes finances|les finances|mes comptes)$/,
      /^(?:en (?:deux|2|trois|3) mots|en bref|l essentiel|va a l essentiel|fais court|(?:dis|raconte|explique|montre)(?: moi)? tout|raconte(?: moi)?)$/
    ]
  ];
  const D1 = '(?: (?:deja|juste|un peu|vraiment|encore|d abord|en premier))*';
  const RAPPEL =
    /^(?:(?:est ce que )?(?:tu peux|peux tu|tu pourrais|pourrais tu|il faut|il faudrait|je veux|je voudrais|j aimerais) (?:que tu )?)?(?:me |m )?(?:rappel(?:le|les|er)(?: moi)?|previen(?:s|nes)(?: moi)?|prevenir|alerter?(?: moi)?|(?:mets|met|mettre|pose|poser|cree|creer|programme|programmer|ajoute|ajouter|fais|faire)(?: moi)? (?:un |une |des |les )?(?:rappels?|alarmes?|alertes?|notifications?|notifs?))(?: (.+))?$/;
  const SIMPLES = [
    [
      'objet',
      {rib: 1, ents: []},
      /^(?:(?:c est quoi|ouu (?:est|je trouve|trouver)|(?:donne|trouve|montre|affiche|envoie|telecharge)(?: moi)?|il me faut|j ai besoin de|comment (?:avoir|trouver|telecharger)) )?(?:mon|le) (?:rib|iban|numero de compte|releve d identite bancaire)(?: (?:de )?(?:la |ma )?banque)?$/
    ],
    [
      'refus',
      {ton: 'plafond'},
      /^(?:(?:c est|c|cest) (?:quoi|combien)|quel est|quels sont|combien (?:est|fait|vaut)|je (?:connais|sais) pas|j ai atteint|j ai depasse|j ai explose)?(?: ?(?:le|les|mon|mes) )?plafonds?(?: de (?:paiement|retrait|depense)s?)?(?: (?:de|sur) (?:ma |la )?(?:carte|cb)(?: bancaire| bleue)?| carte| cb)$/,
      /^(?:(?:c est|c|cest) quoi |quel est )?(?:le |mon )plafond de (?:paiement|retrait)$/,
      /^(?:combien )?(?:je|on) (?:peux|peut) (?:retirer|payer|depenser) (?:combien )?(?:au (?:max|maximum) |au plus )?(?:avec ma (?:carte|cb)|par carte|au distributeur|en liquide)(?: (?:au (?:max|maximum)|au plus|par jour|par semaine|par mois|en une fois|combien))*$/
    ],
    [
      'neuf',
      {},
      /^(?:quoi de (?:neuf|nouveau|beau)|(?:il y a )?(?:du|quelque chose de|un truc de|rien de) (?:nouveau|neuf)|(?:des|tes) nouvelles|(?:des|les|tes) nouveautes|(?:quoi|que) il y a de (?:nouveau|neuf)|du mouvement|(?:il y a )?des changements)(?: depuis .{2,40}| pour moi| sur mon compte)?$/,
      /^(?:quoi j ai|j ai) (?:rate|loupe|manque)(?: (?:quoi|quelque chose|un truc|un episode))?(?: depuis .{2,40})?$/,
      /^(?:quoi|ca|il) (?:a|s est|est) (?:change|bouge|passe)(?: (?:quoi|quelque chose|beaucoup))?(?: depuis (?:hier|avant hier|ce matin|hier soir|tout a l heure|la derniere fois|ma derniere visite|la semaine derniere|que je suis (?:venu|passe)))?$/,
      /^(?:quoi )?il s est passe(?: (?:quoi|quelque chose))?(?: (?:sur mon compte|depuis .{2,40}|hier|cette nuit|ce matin))?$/
    ],
    // « comment je fais pour tenir ? », « comment finir le mois ? » : que faire, dans l'ordre
    [
      'conseil',
      {ton: 'tenir'},
      re(
        'comment (?:est ce que )?(?:(?:je|on) (?:peux|peut|vais|va|dois|doit|pourrais|fais|fait|ferais) (?:bien )?(?:faire )?|faire )?(?:pour )?(?:reussir a |arriver a |parvenir a )?(?:tenir|finir|terminer|boucler|passer|survivre|arriver|aller)(?: (?:jusqu|jusque|a|au|la|le|les|ma|mon|ce|cette|mes|fin|du|de|bout|mois|semaine|ci|fetes|paye|salaire|prochaine?|avec|si peu|ca|sans|argent|d argent|\\d+|proprement|tranquille))*'
      )
    ],
    [
      'conseil',
      {ton: 'decouvert'},
      /^comment (?:.{0,26} )?(?:eviter|echapper|sortir|ne (?:pas|plus|jamais)|pas|plus|jamais|rester) (?:.{0,24} )?(?:decouvert|rouge|zero|negatif|sec|agios?)(?: (?:ce mois ci|ce mois|cette semaine|tout le temps|chaque mois|encore|avant ma paye|a la fin du mois|en fin de mois))*$/
    ],
    [
      'conseil',
      {},
      /^(?:(?:donne|file|t as|tu as|aurais tu|il me faut|j ai besoin d)(?: moi)? )?(?:un|des|tes|ton|d un|quels?) (?:petits? |bons? |meilleure?s? )?(?:conseils?|astuces?|recommandations?)(?: (?:pour moi|perso|personnalises?|du jour|financiers?|budget))*$/,
      /^(?:tu me conseilles|que me conseilles tu|quoi tu me conseilles|tu me recommandes|tu proposes|tu me proposes)(?: (?:quoi|de faire quoi|comme conseil))?$/,
      /^(?:tu ferais quoi|que ferais tu|quoi tu ferais|tu ferais comment)(?: (?:a ma place|toi|si tu etais moi))*$/,
      re(
        '(?:je fais quoi|je fais comment|que faire|quoi faire|on fait quoi|je dois faire quoi|que dois je faire|que je dois faire|quoi je (?:dois|peux|devrais|pourrais) faire|je peux faire quoi|je devrais faire quoi|il faut faire quoi|il faut que je fasse quoi|faut faire quoi|que je peux faire)' +
          D1 +
          CPT
      ),
      /^(?:(?:par|je commence par|on commence par) (?:quoi|ouu)|par (?:quoi|ouu) (?:je |on )?(?:commence|commencer|demarrer|dois commencer|je dois commencer))$/,
      /^(?:(?:c est quoi|quelle est|quelles sont) )?(?:la|ma|mes|les|le) (?:priorites?|plus urgent|plus important|premiere chose a faire)$/,
      re(
        '(?:aide moi a |comment )(?:m en sortir|gerer|mieux gerer|bien gerer|gerer mieux|redresser la barre|remonter la pente|m organiser|tenir mon budget)' +
          CPT
      )
    ],
    [
      'moins',
      {},
      re(
        '(?:(?:comment|ouu) )?(?:je (?:peux|pourrais|dois|devrais|veux|voudrais) |aide moi a )?(?:mieux )?(?:reduire|baisser|diminuer|limiter|optimiser|ameliorer|reduire un peu)(?: (?:mes|mon|les|le) (?:depenses|budget|frais|charges|sorties d argent))'
      ),
      re(
        '(?:(?:comment|ouu) )?(?:je (?:peux|pourrais|dois|devrais|veux|voudrais) |aide moi a )?(?:depenser (?:un peu )?moins|moins depenser|moins claquer)' +
          CPT
      ),
      /^(?:(?:c est quoi|quelles sont|montre(?: moi)?|ouu sont) )?(?:mes |les |des )?(?:depenses|achats|frais|trucs|paiements) (?:inutiles?|superflue?s?|evitables?|pas necessaires?|qui servent a rien|que je pourrais eviter|de trop)$/,
      /^(?:ouu |combien |comment |quoi )?(?:je|j|on) (?:gaspille|ai gaspille|jette|perds)(?: (?:ouu|combien|quoi|mon argent|de l argent|beaucoup|trop))*$/,
      /^(?:(?:ouu|dans quoi|en quoi|sur quoi) )?(?:je|on) depense trop(?: (?:ouu|dans quoi|en quoi|sur quoi|d argent))?$/,
      /^(?:je|on) depense (?:plus|trop|bien plus) que (?:prevu|(?:mon|le) budget|mes enveloppes|(?:ce )?(?:que |qu il )?(?:je (?:devrais|dois|peux)|faut|faudrait))(?: (?:prevu|depenser))?$/,
      /^(?:quoi|ouu|sur quoi) je (?:peux|pourrais|dois) (?:couper|rogner|reduire|economiser|faire des economies|gratter)$/,
      /^(?:il y a |j ai )?(?:des |mes )?(?:grosses? |plus grosses? )?fuites?(?: d argent)?$/
    ],
    [
      'moins',
      {abos: true},
      /^(?:quels?|quelles?) (?:sont les )?abonnements? (?:(?:je (?:peux|dois|pourrais|devrais) )?(?:supprimer|resilier|arreter|couper|virer|annuler|enlever)|inutiles?|en trop|qui servent a rien)$/,
      /^(?:(?:je (?:peux|dois|devrais) |comment )?(?:supprimer|resilier|arreter|couper|virer|annuler) (?:quels? |mes |des |un )abonnements?(?: inutiles?)?|(?:mes |des |j ai des |il y a des )abonnements? (?:inutiles?|en trop|qui servent a rien))$/,
      /^(?:quoi|que) je (?:peux|pourrais|dois) (?:supprimer|resilier|arreter|annuler)$/,
      /^(?:j ai|je paye|je depense) (?:beaucoup )?trop (?:d |en |pour (?:mes|les) |dans les )?abonnements?$/
    ],
    [
      'attend',
      {},
      /^(?:quoi m attend|c est quoi la suite|(?:c est quoi )?la suite(?: du programme)?|(?:et )?apres(?: ca)?|(?:quoi|que) (?:arrive|vient|va arriver|va se passer|va tomber|se passe)(?: (?:bientot|apres|ensuite|maintenant))?)$/,
      /^(?:a quoi )?(?:je dois m attendre|dois je m attendre|m attendre)(?: a quoi)?$/,
      /^(?:quoi il y a de prevu|il y a quoi de prevu|c est quoi le programme|le programme)(?: pour moi| bientot| ces prochains jours)?$/
    ],
    [
      'autorise',
      {},
      /^(?:(?:c est quoi|quel est|combien est|il est de combien) )?(?:mon |le |un )?(?:decouvert (?:autorise|maximum|max|permis)|plafond (?:de |du )?decouvert|autorisation de decouvert)$/,
      /^(?:j ai|je suis|ai je) (?:droit a |le droit a |autorise a )(?:combien de |quel |un |etre a )?decouvert$/,
      /^(?:j ai|il y a|ai je|est ce que j ai) (?:un |une |le )?(?:decouvert|autorisation de decouvert)(?: (?:autorise|permis|possible|de combien))?$/,
      /^je peux (?:descendre|aller) (?:jusqu a combien|a combien)(?: .{0,20})?$/
    ],
    [
      'credit',
      {},
      /^(?:(?:combien|quoi) )?(?:je|j|on|est ce que je) (?:dois|doit|ai|a) (?:encore |toujours )?(?:combien |quoi |quelque chose |de l argent |des sous |une dette )?(?:a rendre |a rembourser |a payer |a devoir )?(?:a|envers|aupres de) (?:la |ma )?banque$/,
      /^(?:j ai|il y a) (?:encore )?(?:un|des|quel) (?:credits?|prets?|emprunts?)(?: (?:en cours|a rembourser|a la consommation))?$/,
      /^(?:mes|mon|le|les) (?:credits?|emprunts?)(?: en cours)?$/
    ],
    [
      'rare',
      {},
      /^(?:(?:c est quoi|quelles sont|quels sont|montre(?: moi)?|j ai eu|il y a eu|il y a) )?(?:mes |les |des )?(?:grosses? )?(?:depenses|achats|paiements) (?:exceptionnel\w*|inhabituel\w*|imprevu\w*|hors du commun|hors norme|pas habituel\w*|rares?)(?: (?:recents?|recentes?|du mois|de l annee|de cette annee))?$/,
      /^(?:mes |les |des )?imprevus$/
    ],
    [
      'perdu',
      {},
      /^(?:je|j) (?:comprends|ai) (?:rien|pas|pas tout|rien compris|pas compris|pas tout compris)(?: (?:a|au|aux|de|du|cette|ta|ton|la|le|les|tout|ca|page|appli|chiffres|budget|truc|machin|rien))*$/,
      /^(?:je suis (?:perdu|paume|largue)|c est (?:trop )?(?:complique|chinois|pas clair|le bazar)|trop complique|explique(?: moi)?(?: (?:simplement|tout|la page|cette page|comme si j avais \d+ ans|comment ca marche))*|comment (?:ca marche|on fait|lire|je lis)(?: (?:cette|ta|la) page| les chiffres| ici)?|c est quoi (?:cette|ta) (?:page|appli|application)|c est quoi (?:ca|ce truc|ce machin|tout ca|(?:tous )?ces (?:chiffres|nombres|trucs))|ca sert a quoi|(?:cette|ta) page sert a quoi)$/
    ],
    [
      'aidants',
      {},
      /^(?:je|j) (?:peux|arrive|arrives?) (?:plus|pas) (?:a )?(?:payer|rembourser|m en sortir)(?! (?:avec ma carte|par carte|en sans contact|a la caisse|en caisse))(?: .{0,40})?$/,
      /^(?:(?:je suis|c est quoi le|le|un) )?(?:en |de )?(?:surendettement|surendette)(?: .{0,30})?$/,
      /^(?:qui|quelqu un|vers qui|a qui) (?:peut|pourrait|me tourner|demander|parler)(?: (?:m aider|me conseiller|de l aide|d argent|de mon budget|de mes dettes))?$/,
      /^(?:j ai )?(?:un |l )huissier(?: .{0,30})?$/
    ]
  ];
  /* la conversation de tous les jours : ce que je peux dépenser, ce que je gagne, qui je suis, ce qui cloche */
  const PRIX_DU_JOUR = '(?:\\d+(?:\\.\\d+)? euros|\\d+\\.\\d+)',
    SEC =
      '(?:a sec|fauchee?|raide|a zero|a decouvert|dans le rouge|en negatif|sans (?:argent|rien|un rond|un sou|thunes?|fric)|ric rac|juste|short|limite|a court|pauvre|en galere|en dech|dans la deche|a la rue|a la ramasse)',
    SOUVENT =
      '(?:toujours|tout le temps|souvent|encore|constamment|sans arret|sans cesse|chaque mois|tous les mois|aussi|si|tellement|autant|deja)',
    COURANTES = [
      [
        'date',
        /^(?:(?:on est|nous sommes) (?:le combien|quel jour|quelle date)|quel jour (?:on est|nous sommes|sommes nous|est on|est ce)|(?:c est )?(?:quoi )?(?:quelle |la )?date(?: on est| d aujourd hui| du jour)?|c est quel jour|quelle heure(?: il est| est il)?|(?:il est )?quelle heure)$/
      ],
      [
        'paye',
        /^(?:dans |encore |il (?:me )?reste |reste )*combien de (?:jours?|temps|dodos)(?: (?:encore|il reste|il me reste|reste|restants?|a tenir))*(?: (?:avant|jusqu a|d ici|pour) (?:la |ma |le |mon |que je sois )?(?:prochaine? )?(?:paye|paie|salaire|virement|payee?))?$/,
        /^(?:c est |alors )?(?:bientot|quand|pour quand|pour bientot)(?: (?:est ce que|la|ma|le|mon|prochaine?))* (?:paye|paie|salaire)$/,
        /^(?:la |ma |le |mon )(?:prochaine? )?(?:paye|paie|salaire) (?:(?:c est|est|arrive|tombe|vient|sera la) )?(?:bientot|quand|dans combien de (?:temps|jours)|pour quand|pour bientot)$/
      ],
      [
        'refus',
        /^(?:pourquoi )?(?:ma |la )?carte(?: bancaire| bleue)? (?:(?:a|est|vient d|s est|m a|a pas|est pas) )*(?:(?:ete|etre|toujours|encore) )*(?:refusee?|bloquee?|rejetee?|declinee?|passe pas|passe plus|marche pas|marche plus|fonctionne pas|fonctionne plus|passee pas|pas passee?|passee?)(?: (?:pourquoi|hier|ce matin|ce soir|ce midi|tout a l heure|au magasin|a la caisse|en caisse|au distributeur|chez .{2,20}|au .{2,20}))*$/,
        /^(?:pourquoi )?(?:mon |le |un )?(?:paiement|achat|retrait)(?: par carte)? (?:(?:a|est|vient d|a pas|est pas) )*(?:(?:ete|etre) )*(?:refuse|bloque|rejete|decline|passe pas|pas passe|marche pas)(?: .{0,24})?$/,
        /^(?:pourquoi )?(?:je peux|j arrive|je pouvais|j ai) (?:pas|plus|pas reussi a|pas pu) (?:a )?(?:payer|retirer)(?: (?:avec ma carte|par carte|en sans contact|de l argent|au distributeur|a la caisse|en caisse))*$/,
        /^(?:pourquoi )?(?:on m a|ils m ont|la caisse m a|le magasin m a|la banque m a) (?:refuse|bloque|rejete) (?:ma carte|mon paiement|le paiement|la carte|mon retrait)$/,
        /^(?:pourquoi )?(?:le |mon )?sans contact (?:passe|marche|fonctionne) (?:pas|plus)$/
      ],
      [
        'avale',
        /^(?:(?:le |un |la )?(?:distributeur|distrib|dab|automate|machine|borne)(?: de billets?)? (?:m a |a )(?:avale|garde|mange|bouffe|bloque|pris|confisque) (?:ma |la )?(?:carte|cb|carte bancaire|carte bleue)|(?:ma |la )?carte(?: bancaire| bleue)? (?:a ete |s est fait |est )?(?:avalee?|avaler|coincee?|restee?|bloquee?)(?: (?:par|dans|au) .{2,24})?|carte avalee)$/
      ],
      [
        'rendu',
        /^(?:on|quelqu un|(?:la|ma) banque|ils|le magasin|le vendeur|j ai|j ai bien|ca y est on) (?:m (?:a|ont) )?(?:deja |bien |enfin )?(?:ete )?rembourse(?: (?:quand|combien|quoi|de quoi))?$/,
        /^(?:j ai )?(?:recu |eu )?(?:mes|mon|les|le|un|des|dernier|derniers)(?: derniers?)? remboursements?(?: recus?)?(?: (?:est arrive|sont arrives|arrive|recu))?$/,
        /^(?:mon|le|mes|les) remboursements? (?:est|sont|va|vont) (?:arrives?|tombes?|passes?|arriver|tomber|la)(?: quand)?$/
      ],
      [
        'frais',
        /^(?:la |ma )?banque (?:m a|m|me|m ont) (?:encore )?(?:pris|prend|preleve|facture|compte|vole|pique|taxe)(?: (?:des|de|combien|combien de|quoi|encore|trop de|beaucoup de|de l|en))* ?(?:frais|commissions?|agios|argent|sous)?$/,
        /^combien (?:ca )?(?:m a |me |m )?(?:coute|coutent|pris|prend|preleve|facture|vole) (?:la |ma )?(?:banque|mon compte|ma carte bancaire)(?: (?:par an|par mois|en un an|cette annee|en tout))?$/,
        /^combien (?:la |ma )?banque (?:me |m a )(?:coute|pris|prend|facture|preleve|vole)(?: (?:par an|par mois|en un an|cette annee|en tout|de frais|en frais))*$/,
        /^(?:(?:mes|les|combien de|combien d|j ai(?: eu)?(?: des| combien de)?|il y a(?: eu)?(?: des)?|j ai paye (?:des|combien de)|voir mes|montre(?: moi)? mes) )?(?:frais|agios|commissions?)(?: (?:bancaires?|de (?:la |ma )?banque|d incidents?|de rejet|de decouvert|d intervention))?$/
      ],
      [
        'cote',
        /^(?:j|je|on) (?:ai|a) (?:combien |quoi )?(?:d argent |de sous |de l argent |des sous )?(?:de cote|en epargne|sur (?:mon|mes|le|un) (?:livrets?|epargne|compte epargne))(?: combien)?$/,
        /^combien (?:j|je|on) (?:ai|a) (?:d argent |de sous )?(?:de cote|en epargne|d economies|d epargne|sur (?:mon|mes) (?:livrets?|epargne))$/,
        /^(?:c est quoi |combien (?:fait|vaut|il y a (?:dans|sur)|j ai (?:dans|sur)) |ouu (?:est|sont|en est|en sont) |il me reste combien (?:sur|dans) |voir )?(?:mon |mes |ma )(?:epargne|economies|livrets?|livret (?:a|jeune)|bas de laine|matelas|cagnotte|tirelire)$/,
        /^(?:j|je|on) (?:ai|a) (?:un |une |des |de l |d |quelques )?(?:livrets?|epargne|economies|compte epargne|livret (?:a|jeune)|tirelire)$/,
        /^(?:il y a |il reste |j ai |y a )?(?:combien |quoi )(?:il y a |il reste |j ai |y a )?(?:d argent |de sous )?(?:sur|dans) (?:mon |mes |ma |le |un )?(?:livrets?|livret (?:a|jeune)|epargne|economies|compte epargne|tirelire)$/,
        /^(?:combien (?:(?:m a|me) (?:rapporte|envoye) |rapporte(?:nt)? )|(?:c est quoi |combien (?:font|fait) )?(?:les |mes )?interets? (?:de |d |du |sur ))(?:mon |mes |ma |le |l )?(?:livrets?|livret (?:a|jeune)|epargne|economies|compte epargne)$/
      ],
      [
        'sec',
        re(
          'pourquoi (?:(?:je|on) (?:suis|est|finis|finit|termine|me retrouve|se retrouve|reste)|mon compte est) (?:' +
            SOUVENT +
            ' )*' +
            SEC +
            '(?: ' +
            SOUVENT +
            ')*(?: .{0,24})?'
        ),
        re(
          '(?:(?:je|on) (?:suis|est|finis|finit|termine|me retrouve|se retrouve|reste)|mon compte est) (?:(?:toujours|tout le temps|souvent|constamment|sans arret|chaque mois|tous les mois) )+' +
            SEC +
            '(?: .{0,24})?'
        ),
        /^(?:pourquoi )?(?:j|je|on) (?:ai|a) (?:toujours |encore )?jamais (?:assez |un |une |de |d |le )*(?:argent|sous|sou|rond|ronds|thunes?|fric|ble|oseille|tunes?|rien)(?: (?!qu).{0,25})?$/,
        /^pourquoi (?:j|je|on) (?:ai|a) (?:toujours |encore )?(?:plus|pas|rien) ?(?:assez |un |une |de |d |le )*(?:argent|sous|sou|rond|ronds|thunes?|fric|ble|oseille|tunes?|rien)?(?: (?!qu).{0,25})?$/,
        /^(?:pourquoi )?(?:je|j|on) (?:m en sors|s en sort|y arrive|arrive) (?:toujours |encore )?(?:pas|jamais)(?: (?:a )?(?:m en sortir|s en sortir|(?:mettre|garder) (?:de l argent |des sous |de l |mon |un peu |quoi que ce soit )*(?:argent|de cote)|economiser|epargner|finir (?:le|mes|un) mois|boucler(?: (?:le|mes) mois)?))?$/,
        /^pourquoi (?:je|on) (?:galere|rame|coule|m en sors|gere)(?: .{0,24})?$/,
        /^(?:pourquoi )?(?:il )?(?:me )?reste (?:toujours |encore )?jamais (?:rien|un rond|un sou|d argent|de sous)(?: .{0,24})?$/,
        /^pourquoi (?:il )?(?:me )?reste (?:toujours |encore |plus |pas )*(?:rien|que dalle|zero|pas grand chose|d argent)(?: .{0,24})?$/,
        /^(?:pourquoi )?(?:mon argent|ma paye|ma paie|mon salaire|l argent|mes sous|tout mon argent) (?:disparait|disparaissent|file|filent|part|partent|fond|fondent|s envole|s envolent|s evapore|fuit|y passe)(?: (?:si|aussi|trop|tres|toujours|tout le temps|tellement|direct|vite|chaque mois))*$/,
        /^(?:je|on) (?:comprends|vois|sais) pas (?:ouu|comment|pourquoi) (?:part|passe|file|disparait) (?:tout )?(?:mon|l|le|mes) ?(?:argent|sous|salaire|fric)$/
      ],
      [
        'progres',
        /^(?:je|j|on) (?:(?:arrive|parviens) a )?(?:economise|economiser|epargne|epargner|mets|mettre)(?: (?:de l argent|des sous|un peu|vraiment|assez|quelque chose))*(?: de cote)?(?: (?:par|chaque) mois| combien| ou pas| en ce moment)*$/,
        /^combien (?:je|j|on) (?:economise|epargne|mets de cote)(?: .{0,24})?$/,
        /^(?:combien )?(?:j|on) (?:ai|a) (?:reussi a |pu |deja |bien )*(?:economiser?|epargner?|mis de cote|mettre de cote|mis d argent de cote)(?: combien)?(?! grace)(?: (?:cette annee|ce mois|le mois dernier|l an dernier|l annee derniere|en \w+(?: \d{4})?|cette semaine|depuis .{0,20}))?$/,
        /^(?:mon compte|mon solde|mon argent) (?:monte|descend|baisse|augmente|grossit|diminue|remonte|a monte|a baisse|a augmente|progresse)(?: (?:ou (?:il )?(?:descend|baisse|monte|diminue)|en ce moment|avec le temps|au fil du temps|depuis .{0,20}))*$/,
        /^(?:je|j|on) (?:m ameliore|s ameliore|progresse|avance|fais des progres|remonte la pente|vais mieux|va mieux)(?: .{0,24})?$/,
        /^(?:ca|ma situation|mon budget|mon compte|la situation) (?:s ameliore|progresse|avance|remonte|va mieux|s arrange)(?: .{0,24})?$/,
        /^(?:je|j|on) (?:(?:ai|a) )?(?:gagne|touche) (?:plus|moins|autant) qu(?:e)? (?:ce que )?(?:(?:je|j|on) (?:n )?(?:en )?(?:(?:ai|a) )?)?(?:depense|claque|paye)(?: .{0,24})?$/,
        /^(?:je|j|on) (?:(?:ai|a) )?(?:depense|claque) (?:plus|moins|autant|trop par rapport a|plus d argent) (?:qu(?:e)? )?(?:ce que )?(?:(?:(?:je|j|on) (?:n )?(?:en )?(?:(?:ai|a) )?)?(?:gagne|touche|recu)|mon salaire|ma paye|mes revenus)(?: .{0,24})?$/,
        /^(?:j|on) (?:ai|a) (?:plus|moins|autant) (?:depense|claque|gagne|touche|recu) que (?:gagne|touche|recu|depense|claque)(?: .{0,24})?$/,
        /^(?:je|on) (?:vis|vit) (?:au dessus|au dela|en dessous) de (?:mes|nos) moyens(?: .{0,24})?$/
      ],
      // un mois ou une année déjà commencés : ce qui est rentré face à ce qui est sorti
      [
        'couleur',
        /^(?:est ce que )?(?:le mois (?:de |d )?)?[a-z]+(?: \d{4}| dernier| derniere| ci)?(?: (?:c|ca|il))? (?:est|etait|a ete|finit|a fini|a termine|se termine) (?:dans le (?:rouge|vert)|(?:en )?(?:positif|negatif)|benefi\w*|deficitaire|a l equilibre)(?: ou (?:dans le |en )?(?:rouge|vert|positif|negatif|pas|non|l inverse))?$/
      ],
      [
        'limite',
        /^pourquoi (?:est ce que )?(?:mon|le) (?:solde|compte)(?: (?:en banque|bancaire|courant))? (?:est|reste) (?:(?:il |si|aussi|toujours|encore|tellement|presque|tout le temps) ?)*(?:bas|basse|vide|maigre|faible|petit|a sec|a zero|a plat|ridicule|minuscule)(?: (?:en ce moment|aujourd hui|ce mois ci|maintenant))?$/,
        /^c est quoi (?:le |mon |ce )?(?:reste|(?:grand |gros |petit |premier )?(?:chiffre|nombre|montant))(?: (?:en haut|tout en haut|du jour|la haut|par jour|qui reste))?$/,
        re(
          '(?:pourquoi|comment ca se fait que|c est normal) (?:(?:il me reste|je peux depenser|j ai|tu me donnes|tu me dis|tu mets|tu dis|c est|je n ai|que|seulement|juste|uniquement|si|aussi|autant|tellement|droit a) )*(?:peu|ca|' +
            PRIX_DU_JOUR +
            ')(?: (?:par|a depenser par|a depenser|chaque|pour) ?(?:jour|le mois|vivre)?)?' +
            CPT
        ),
        re(
          '(?:c est tout|seulement(?: ca)?|que ca|si peu|tout ca|ca fait (?:pas beaucoup|peu|rien|leger|short|juste)|c est (?:pas beaucoup|peu|rien|leger|short))'
        ),
        re(
          'comment (?:tu |on |c est )?(?:calcules?|trouves?|arrives? a|obtiens|as calcule|as trouve|fais pour trouver|est calcule)(?: (?:ca|mon budget|mon reste|mes?|les|ce|cette|le|la|chiffre|somme|budget|reste|libre|par jour|' +
            PRIX_DU_JOUR +
            '))*'
        )
      ],
      [
        'reste',
        /^(?:quoi )?(?:je|on) (?:peux|peut|pourrais) (?:m |me |nous )?(?:acheter|payer|offrir|prendre|permettre|depenser|claquer|consommer|flamber|lacher)(?: (?:quoi|combien|encore|au max|maximum|max|aujourd hui))*$/,
        /^combien (?:je|on|j) (?:peux|peut|pourrais|ai le droit de|ai droit de) (?:encore )?(?:m |me |nous )?(?:acheter|payer|offrir|prendre|permettre|depenser|claquer|consommer|flamber|lacher|mettre)(?: (?:encore|au max|maximum|max|aujourd hui))*$/,
        /^(?:je|j|on) (?:ai|a) (?:le )?droit a (?:combien|quoi)$/,
        /^(?:combien |a combien )(?:j|on|je) (?:ai|a) (?:le )?droit$/,
        /^(?:c est quoi |quelle est |quel est )?(?:ma|mon|la|le) (?:limite|maximum|max|plafond)(?: (?:par jour|du jour|de depenses?|aujourd hui))?$/
      ],
      [
        'paye',
        /^(?:combien )?(?:je|j|on) (?:vais|va) (?:toucher|recevoir|gagner|percevoir|encaisser)(?: combien)?(?: (?:en|pour|de|comme) (?:salaire|paye|paie))?(?: (?:le mois prochain|en janvier|bientot|cette fois|a la prochaine paye))?$/
      ],
      [
        'gagne',
        /^(?:(?:combien|quoi) )?(?:je|j|on) (?:gagne|touche)(?: (?:combien|quoi))?(?: (?:par mois|chaque mois|net|brut|en moyenne|en ce moment|au juste|exactement))*$/,
        /^(?:c est quoi|quel est|donne(?: moi)?|combien fait) (?:mon |le )?(?:salaire|revenu|net|paye|paie)(?: (?:net|actuel|par mois|mensuel))*$/,
        /^mes revenus$/
      ],
      [
        'doit',
        /^(?:qui|quelqu un|est ce qu on|combien on|on|quoi on)(?: est ce qu on)? (?:me doit|doit me)(?: (?:rendre|rembourser|encore|quoi|combien|de l argent|des sous|de l oseille|quelque chose|du fric|un truc|a moi))*$/,
        /^(?:on me doit|qu on me doit)(?: .{0,20})?$/,
        /^(?:est ce que )?(?:qui|quelqu un|on) (?:doit|va|devrait) me (?:rembourser|rendre)(?: (?:de l argent|des sous|quelque chose|du fric|quoi|combien|bientot))*$/
      ],
      [
        'merci',
        /^(?:merci|mercii*|mrc|thx|thanks|nickel|parfait|super|cool|top|genial|excellent|trop bien|bien joue|bravo|d accord|c est note|ca marche|compris|j ai compris|je vois|au top|tu geres|t es (?:le meilleur|genial|au top|trop fort)|je t aime|t assures|chapeau)(?: (?:beaucoup|bien|a toi|claude|mon ami|frere|poto|chef|l ami|a plus|bonne (?:nuit|soiree|journee)))*$/,
        /^(?:bonne (?:nuit|soiree|journee)|a plus|a demain|a bientot|au revoir|bye|ciao|salut a plus|tchao)$/
      ],
      [
        'nul',
        /^(?:(?:tu|t|c|ca|cette (?:page|appli)|ton (?:truc|appli|agent)|il)(?: (?:es|est|sers|sert|fais|fait|racontes?|dis|vaut|marches?|fonctionnes?|bugs?|bug))? ?)(?:(?:vraiment|trop|completement|super|un peu|tout) )*(?:nuls?|nulle|a rien|bete|con|conne|stupide|pourri|pourrie|naze|bidon|de la merde|merde|mauvais|nimporte quoi|n importe quoi|importe quoi|pas|plus|rien|inutile|a chier|bug|bugue|bugger)$/,
        /^(?:n importe quoi|nimporte quoi|importe quoi|c est nul|bidon|ca sert a rien|ca bug|bug|ca marche pas|rien ne marche|nul|tu m enerves|ca m enerve|tu m as pas compris|t as pas compris|tu comprends rien|tu as rien compris|t as rien compris)$/
      ],
      [
        'qui',
        /^(?:(?:t|tu) (?:es|est) (?:qui|quoi)|qui (?:t|tu|es tu|est tu)(?: es)?|qui es tu|c est qui (?:toi|qui parle|claude|l agent)|(?:tu|t) (?:sers|fais|sais faire|peux faire|sais)(?: a)? (?:quoi|quoi au juste|quoi exactement)|a quoi tu sers|quoi tu (?:fais|sais faire|peux faire)|(?:c est quoi )?(?:ton (?:role|nom|metier|boulot|job))|tu t appelles comment|comment tu t appelles|(?:t|tu) es (?:une ia|un robot|un humain|vrai|reel|une vraie personne|claude|chatgpt|un bot))$/
      ],
      [
        'faux',
        /^(?:c est|ca|tout est|tout ca est|c est tout|c est completement|c est totalement) (?:faux|pas vrai|pas bon|pas juste|pas ca|pas le bon (?:chiffre|solde|montant)|errone|incorrect|a cote de la plaque|pas exact)$/,
        /^(?:tu|t|vous) (?:(?:te|t|vous) )?(?:trompes?|es trompe|trompez|plante|plantes|as tort|es dans l erreur|fais erreur|as fait une erreur|t es plante|es plante|as faux)(?: .{0,30})?$/,
        /^(?:(?:le|mon|ton|ce) (?:solde|chiffre|compte|total|montant|calcul|budget|reste)|(?:les|mes|tes|ces) (?:chiffres|comptes|montants|calculs|totaux)) (?:(?:est|sont|a l air|ont l air|semble|semblent|parait|n est|sont tous|est completement|est totalement) )*(?:faux|errones?|pas bons?|pas les bons|pas le bon|pas justes?|mauvais|incorrects?|pas exacts?|pas a jour|bizarre|delire|a cote)$/,
        /^(?:il y a |j ai trouve |je vois )?(?:une |des |pas d |aucune )?erreurs?(?: (?:de calcul|dans (?:le|mon|ton|les|mes|tes) (?:solde|calcul|calculs|compte|comptes|chiffres)))?$/,
        /^(?:c est|j ai) pas (?:le bon solde|ce solde|ca sur mon compte|la meme chose|le meme solde|le meme chiffre)(?: .{0,40})?$/,
        /^(?:ca|le solde|mon solde) (?:correspond|colle) pas(?: .{0,40})?$/,
        /^(?:ma |la )banque (?:dit|affiche|montre|me dit) (?:pas ca|pas pareil|autre chose|pas la meme chose|un autre (?:solde|chiffre|montant))$/,
        /^pourquoi (?:(?:c est|le solde est|mon solde est|tu as|t as) )?(?:pas |un )?(?:le meme|autre|different|pas pareil)(?: .{0,40})$/
      ],
      [
        'origine',
        /^(?:d ouu|ouu) (?!.*\b(?:ce|le|cette) (?:chiffre|montant|calcul|somme|nombre|resultat|total)$)(?:(?:viennent|vient|sortent|sort|proviennent|tu (?:sors|tiens|as|prends|trouves|as eu))(?: est ce que)?) ?(?:tes|ces|les|mes|ton|ce|le|tout ca|ca)?(?: (?:chiffres?|infos?|informations?|donnees|calculs?|montants?|operations?|ca))?$/,
        /^comment (?:tu|t|vous) (?:sais|connais|as eu|as|fais pour (?:savoir|connaitre)|vois)(?: .{0,40})?$/,
        /^(?:tu|t) (?:as|a|es|vois|regardes|lis|accedes a|peux voir|connais) ?(?:acces a|connecte a|branche sur|relie a|dans)? ?(?:mon|ma|mes) (?:compte|comptes|banque|carte|mails?|relevees?|releves?|argent|operations?)(?: (?:en banque|bancaire|en direct|en vrai))?$/,
        /^(?:tu|t) (?:peux|pourrais) (?:toucher a mon argent|faire un virement|payer|prendre mon argent|virer|depenser mon argent|acheter|payer a ma place|faire des virements?)(?: .{0,30})?$/
      ],
      [
        'prive',
        /^(?:c est |ces? |mes donnees (?:sont|sont elles) |tout est |les donnees sont )?(?:securise\w*|prive\w*|confidentiel\w*|protege\w*|en securite|a l abri|anonyme\w*)$/,
        /^(?:qui|quelqu un|on|les gens|ma mere|mon patron|mon employeur|n importe qui|les autres|tout le monde) (?:peut|peuvent|pourrait|voit|voient)(?: (?:voir|lire|acceder a|regarder|consulter|avoir acces a))? ?(?:mes|mon|ma|tout|ca|cette page|la page|les) ?(?:donnees|chiffres|comptes?|argent|infos?|informations|ca|page|depenses|operations)?$/,
        /^(?:ouu sont|ouu vont|tu fais quoi de|tu gardes ouu|c est stocke ouu|c est ouu) (?:mes |les |stockees? )?(?:donnees|chiffres|infos|informations)?(?: (?:stockees|rangees|gardees|enregistrees))?$/
      ]
    ];
  // « je peux aller au resto ? », « je peux m'acheter des chaussures ? » : une envie, sans son prix
  const ENVIE =
      /^(?:je|on|j) (?:peux|peut|pourrais|pourrait|ai le droit de|ai le droit d|ai les moyens de|ai les moyens d|ai de quoi|ai le budget pour|ai assez pour|aurais les moyens de|veux|voudrais|aimerais|ai envie de|ai envie d)(?: (?:me|m|nous|encore|quand meme|bien|enfin|vraiment|juste|aussi|au moins|meme|toujours|lui|leur))* (acheter|offrir|payer|prendre|permettre|faire|refaire|aller|sortir|commander|manger|boire|partir|mettre|reserver|craquer|inviter|fumer|jouer|voyager|changer|remplacer)(?: (.+))?$/,
    PAS_ENVIE =
      /\b(?:loyer|dettes?|factures?|credit|economies?|economiser|epargn\w*|virement|opposition|attention|confiance|quoi|comment|mieux|moins|tout|cote|rendez vous|risque|chomage|arret|greve|demission|conge|conges|decouvert|zero|rouge|negatif|point|bilan|calcul|compte|comptes|banque|argent|sous|abonnement|abonnements|assurance|forfait|operateur|rembours\w*|prelev\w*|retrait|cheque|combien|quand|pourquoi|tranquille|depenses?|achats?|courbe|graphique|mois|annee|semaine)\b/,
    POINT =
      /^(?:c est quoi |quoi de neuf dans )?(?:(?:je|on|tu|nous) )?(?:(?:peux|peut|veux|voudrais|pourrais|va|vas|allons|dois|doit) )?(?:(?:me|moi|nous|encore|vite) )*(?:(?:faire|fais|fait|refaire|refais|faisons) )?(?:(?:moi|nous|encore|vite) )*(?:le|un|mon) (?:petit |rapide )?point(?: (?:rapide|complet|ensemble))?(?: ((?:de|du|d|sur|pour|a propos de) .+|rapide|complet|ensemble))?$/,
    // sa date ne change pas l'envie
    QUAND =
      / (?:(?:pour |a )?(?:le|la|l) (?:mois|semaine|annee) (?:prochaine?|qui vient|d apres|suivante?)|(?:ce mois|cette semaine|cette annee)(?: ci)?|dans \d+ (?:mois|semaines?|annees?|ans))(?= |$)/g,
    VERBE = {sortir: 'Sorties et loisirs', fumer: 'Tabac', manger: 'Restauration rapide', boire: 'Sorties et loisirs', jouer: 'Jeux vidéo'};
  /* un nom lu sur le relevé : le commerçant, ou le contrat qui le porte */
  const NOM_AVANT =
      /^(?:(?:au fait|mais|et|dis) )?(?:(?:c est|cest|c) (?:quoi|qui)(?: (?:ca|donc|deja|encore))?|que veut dire|ca veut dire quoi|a quoi (?:sert|correspond)|d ouu (?:vient|sort)|(?:je |j )?(?:ne )?(?:connais|reconnais|comprends) pas|explique(?: moi)?) (.+)$/,
    NOM_APRES = /^(.+?) (?:c est|cest|c) (?:quoi|qui)(?: (?:ca|donc|deja|exactement|ce truc))?$/,
    VIDE_NOM =
      /^(?:(?:ce|cet|cette|ces|le|la|l|les|un|une|mon|ma|truc|nom|magasin|marchand|commerce|prelevement|paiement|achat|depense|operation|ligne|de|du|a|chez|qui s appelle|appele) )+/;
  function nomme(t) {
    const x = t.match(NOM_AVANT) || t.match(NOM_APRES),
      m = M();
    // « c'est quoi le prochain paiement de… » : une date ; « c'est quoi mes charges ? » : une liste. Pas un nom
    if (!x || /\b(?:prochaine?s?|dernier\w*)\b|^mes /.test(x[1])) return null;
    // « la poste » garde son article ; « le prélèvement machin » perd ses mots de liaison
    let n = x[1].trim(),
      Z = C.entites(' ' + n + ' ', m, false),
      E = Z.E.filter((y) => !y.corrige);
    if (E.length !== 1 || E[0].t !== 'march' || Z.mots.length) {
      n = n.replace(VIDE_NOM, '').trim();
      Z = C.entites(' ' + n + ' ', m, false);
      E = Z.E.filter((y) => !y.corrige);
    }
    if (/^(?:la |ma )?banque$/.test(x[1].trim())) return {banque: 1, ents: []};
    if (n.length < 3 || n.split(' ').length > 5) return null;
    if (E.length !== 1 || E[0].t !== 'march' || !E[0].g || Z.mots.length) {
      // pas encore d'opération à ce nom, mais un contrat qui arrive
      const k = NEO.contrats && NEO.contrats.lire(' combien coute ' + n + ' ', n, null);
      return k && k.ids && k.ids.length === 1 && !E.length ? {contrat: k, nom: n} : null;
    }
    const g = E[0].g;
    // une personne, ou un de tes comptes : l'histoire des virements dit déjà tout
    if (g.L.every((y) => y.type === 'virement' || /^epargne|^pret|^dette/.test(y.k))) return null;
    return {ents: [E[0]], contrat: NEO.contrats ? NEO.contrats.lire(' combien coute ' + n + ' ', n, null) : null};
  }
  /* une somme déjà prévue, retrouvée par son nom : un projet, une personne, « mon assurance », ou tout à la fois */
  const PAYER =
      /^(?:(?:je|on) (?:peux|peut|pourrai|pourrais|vais pouvoir|arriverai a|arriverais a|vais arriver a|ai de quoi|ai assez pour|aurai de quoi|aurai assez pour|aurai les moyens de|vais avoir assez pour)|j aurai (?:de quoi|assez pour)) (?:payer|regler|rembourser|rendre|honorer|assumer|couvrir)(?: (.+))?$/,
    TOUT_PAYER =
      /^(?:(?:tout|toutes?|tous|mes|les|ces|le|la|mon|ma) )*(?:factures?|charges?|prelevements?|abonnements?|echeances?|dettes?|reste|depenses fixes|ce qui (?:tombe|arrive|doit tomber|doit partir)|ce qu il faut|ce que je dois|tout)?$/,
    VIDE_PAYER = new Set(
      'le la les l un une des du de d mon ma mes ce cette a au aux pour en et ta ton solde premier prelevement paiement facture part argent sous thune thunes fric pret emprunt somme que je dois lui prete avance'.split(
        ' '
      )
    );
  // per : une période dite avec (« … en février ») ; sinon, la prochaine fois
  function aPayer(q0, per) {
    // « ma mère » est Maman, jamais ta belle-mère
    const q = q0
      ? (' ' + q0 + ' ')
          .replace(/ (belle|grand) mere /g, ' $1¤mere ')
          .replace(/ (?:(?:ma|la) )?(?:mere|maman|daronne) /g, ' maman ')
          .replace(/¤/g, ' ')
          .trim()
      : q0;
    const tous = (k) =>
      per
        ? {
            [k]: 1,
            per,
            g:
              k === 'dettes'
                ? 'dette'
                : /abonnement/.test(q || '')
                  ? 'fixe'
                  : /facture|charge|prelevement|fixes/.test(q || '')
                    ? 'facture'
                    : ''
          }
        : {[k]: 1};
    if (!q || TOUT_PAYER.test(q)) return tous(/dette/.test(q || '') ? 'dettes' : 'tout');
    const T = NEO.T,
      W = q.split(' ').filter((w) => w.length > 2 && !VIDE_PAYER.has(w)),
      L = [];
    // « rendre l'argent », « rembourser le prêt » : tout ce que tu dois
    if (!W.length) return /\b(?:argent|sous|thunes?|fric|pret|emprunt|dois)\b/.test(q) ? tous('dettes') : null;
    for (
      let i = per ? Math.max(T.auj + 1, T.idx(per.a)) : T.auj + 1, z = Math.min(T.N, per ? T.idx(per.b) + 1 : T.auj + 420);
      i < z && L.length < 12;
      i++
    )
      (T.obl[i] || []).forEach((o) => {
        if (o.type === 'paye') return;
        const dans = (X) => {
          const t = ' ' + NEO.plat(X.filter(Boolean).join(' ')) + ' ';
          return W.every((w) => t.includes(' ' + w.replace(/s$/, '')));
        };
        // d'abord son nom et à qui ça va, puis ce qui est entre parenthèses, puis son poste : « icloud » n'est pas tout ce qui vient du même vendeur
        const nv = dans([court(o.label), o.e && o.e.beneficiaire])
          ? 1
          : dans([o.label, o.e && o.e.objet])
            ? 2
            : dans([court(o.cat)])
              ? 3
              : 0;
        if (nv) L.push({i, o, nv});
      });
    const nv = Math.min(...L.map((x) => x.nv)),
      N = L.filter((x) => x.nv === nv);
    if (!N.length) {
      // plus rien de prévu à ce nom : c'est peut-être déjà rendu, ou déjà payé
      const fini = M().dettes.list.find((x) => x.reste < 0.005 && x.rendu > 0 && W.every((w) => NEO.plat(x.nom).split(' ').includes(w)));
      if (fini) return {fini};
      const paye = dejaPaye(W);
      return paye ? {paye} : null;
    }
    // tout ce qui reste à ce nom est un prêt fait pour lui : le projet, lui, est peut-être déjà réglé
    const regle =
      N.every((x) => x.o.type === 'dette' && !W.every((w) => NEO.plat((x.o.e && x.o.e.beneficiaire) || '').includes(w))) && dejaPaye(W);
    if (regle) return {paye: regle, rendre: N.slice(0, 6)};
    // plusieurs contrats sous le même mot (« mon assurance ») : le plus gros d'abord, les autres sont dits après
    const g = N.slice(0, 6).sort((x, y) => Math.abs(y.o.montant) - Math.abs(x.o.montant) || x.i - y.i)[0];
    return Object.assign({L: [g].concat(N.filter((x) => x !== g)), mots: W}, per ? {per} : {});
  }
  // « payer ce contrat en février », « rembourser quelqu'un en mars » : la somme de cette période-là, pas la prochaine
  const payerLe = (q) => {
    const r = C.periodes(' ' + q + ' ', M(), true),
      p = r.P.length === 1 && r.P[0],
      W = r.s
        .replace(/¤/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/(?: (?:en|de|du|d|pour|au|a|des))+$/, '');
    if (!p || p.tout || p.b <= M().today || !W) return null;
    const D = aPayer(W, p);
    // déjà réglé : ce qui reste à rendre se cherche partout, pas dans la période
    return D && (D.paye || D.fini) ? aPayer(W) || D : D;
  };
  // une dette se dit par la personne à qui on rend, une facture par son nom
  const quiPaye = (x) => (x.type === 'dette' && x.e && x.e.beneficiaire ? x.e.beneficiaire : court(x.label));
  // le projet est payé, mais pas l'argent prêté pour lui
  const prete = (D) => {
    const x = D.rendre && D.rendre[0],
      k = x && M().dettes.list.find((y) => y.nom === (x.o.e && x.o.e.beneficiaire));
    return k
      ? 'Il te reste ' +
          PX(k.reste) +
          ' à rendre à ' +
          e(C.aLui(k.nom)) +
          ' : le prochain versement, ' +
          PX(Math.abs(x.o.montant)) +
          ', est prévu le ' +
          B().fj(NEO.T.date(x.i)) +
          '.'
      : '';
  };
  // la dernière somme à payer de ce nom que la banque a vue partir, ou qu'on m'a dite réglée
  const dejaPaye = (W) => {
    const m = M(),
      R = B().reglees(m);
    return (m.D.echeances || [])
      .filter(
        (x) =>
          x.statut === 'payé' &&
          x.type !== 'dette' &&
          W.every((w) => (' ' + NEO.plat((x.objet || '') + ' ' + (x.beneficiaire || '')) + ' ').includes(' ' + w.replace(/s$/, '')))
      )
      .map((x) => {
        const o = R.get(x);
        return {
          v: o ? o.montant : -B().n(x.montant),
          date: o ? o.date : String(x.paye_le || x.date).slice(0, 10),
          nom: court(x.objet || x.beneficiaire),
          id: o && o.id
        };
      })
      .sort((x, y) => (x.date < y.date ? -1 : 1))
      .pop();
  };
  // « le 14 juillet », avec l'année seulement quand elle change
  const leJour = (d) => 'le ' + B().fj(d) + (d.slice(0, 4) !== M().today.slice(0, 4) ? ' ' + d.slice(0, 4) : '');
  // quand ça va vraiment mal, l'argent passe après
  const DETRESSE =
    /\b(?:suicid\w*|me suicider|me tuer|me foutre en l air|envie de mourir|veux mourir|voudrais mourir|envie de vivre|en finir avec la vie|mettre fin a mes jours|me faire du mal|disparaitre pour de bon)\b/;
  /* « j'ai payé 20 € de tabac », « on m'a rendu 30 € », « mon solde est de 950 € » : tu me racontes, tu ne me demandes rien */
  const RACONTE =
      /^(?:(?:bon|alors|la|donc|et|au fait|hier(?: soir)?|avant hier|ce matin|ce midi|ce soir|aujourd hui|tout a l heure|tantot) )*(?:j ai|je viens de|je viens d|je me suis|on a|on m a|on vient de me|il m a|elle m a|ils m ont|(?:[a-z]+ ){1,3}(?:m a|m ont|vient de me)|mon solde|mon compte|il me reste|il reste|ma banque (?:dit|affiche|montre)) /,
    DEMANDE =
      /\b(?:combien|quand|ouu|qui|quoi|pourquoi|comment|est ce que|quel\w*|chez qui|fois|jamais|si|peux|puis|faut|dois|devrais|entre|depuis|en moyenne|par (?:mois|jour|semaine|an)|vole\w*|pique\w*|arnaqu\w*|fraud\w*|objectif|budget|restera\w*|jusqu|me manqu\w*)\b/,
    // « 12,50 tabac hier », « courses 45 » : un pense-bête, pas une question (« un jeu à 60 € » en est une)
    BREF =
      /^(?!.*\b(?:une?|des|mon|ma|mes|les?|la|pour|possible|ok|ca|c|je|peux|puis|objectif|budget|plus|moins|par|a \d)\b)(?:\d+(?:\.\d+)? (?:euros )?(?:(?:de|d|chez|au|en) )?[a-z]+(?: [a-z]+){0,2}|[a-z]+(?: [a-z]+){0,2} \d+(?:\.\d+)?(?: euros)?)(?: (?:hier|avant hier|ce matin|ce midi|ce soir|aujourd hui))?$/,
    RENDU =
      /^(?:.* )?(?:j ai|je viens de|je viens d) (?:deja )?(?:rembourse\w*|rendu|rendre|verse\w*|vire\w*|envoye\w*) (?:.* )?(?:a|pour) (.+)$/;
  const AVENIR = new RegExp(
    '^(?:(?:et|demain|bientot|ce soir|la semaine prochaine|le mois prochain|en \\w+|' +
      'lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche' +
      ') )*(?:(?:je vais|je dois|je devrais) (?:recevoir|toucher|avoir)|je (?:recois|touche|toucherai|recevrai)|(ma mere|ma maman|mon pere|on|[a-z]+) (?:va |doit )?(?:me |m )(?:re)?(?:donn|vers|envo|fil|vir|pass|pret|rend|rembours|offr)\\w*) (?:.{0,18} )?\\d+(?:\\.\\d+)? euros'
  );
  const SANS_PRIX =
    /^(?:(?:bon|alors|et|au fait|hier(?: soir)?|avant hier|ce (?:matin|midi|soir)|aujourd hui|tout a l heure) )*(?:j ai|je viens de|je viens d|on a) (?:(?:encore|aussi|juste|deja) )?(?:paye\w*|regle\w*|achete\w*|pris|prendre|commande\w*|fait|faire|mis|mettre|claque\w*) ((?!autant|trop|quoi|beaucoup|combien).+)$/;
  function raconte(t, q) {
    if (!window.SAISIE || !NEO.phrase || /\?/.test(q)) return null;
    // « on m'a offert le ciné » : ce que les autres paient ne passe pas par ton compte
    if (
      !/\d/.test(t) &&
      !DEMANDE.test(t) &&
      /^(?:(?:bon|alors|et|au fait|hier(?: soir)?|avant hier|ce (?:matin|midi|soir)|aujourd hui|tout a l heure) )*(?:[a-z]+ ){1,3}(?:m a|m ont|nous a|nous ont) (?:(?:encore|aussi|juste|deja) )?(?:paye\w*|regle\w*|achete\w*|offert\w*|invite\w*) (?!hier|ce |cette |aujourd|(?:ma|la|mon|le|mes|les) (?:paye|paie|salaire|heures))\S/.test(
        t
      )
    )
      return {g: 'autrui'};
    // « j'ai payé le resto » : tu me le dis, il ne manque que le prix
    const sp = !/\d/.test(t) && !DEMANDE.test(t) && t.match(SANS_PRIX);
    if (sp) {
      const Z = C.entites(' ' + sp[1] + ' ', M(), false),
        E = Z.E.filter((x) => !x.corrige && (x.t === 'march' || (x.t === 'cat' && x.v.length === 1)));
      return E.length === 1 && Z.mots.length < 2 ? {g: 'sansprix', ents: E} : null;
    }
    if (!/\d/.test(t)) return null;
    // « on m'a prélevé 50 € » : je le cherche sur ton compte
    const pv = t.match(
      /^(?:.{0,24} )?(?:m a|m ont|me) (?:encore |deja |re)?(?:preleve\w*|debite\w*|pris|retire\w*|facture\w*) (?:.{0,16} )?(\d+(?:\.\d+)?) euros/
    );
    if (pv) return {g: 'preleve', v: +pv[1]};
    // « un ami me doit 20 € », « je dois 20 € à un ami », « j'ai emprunté 50 € à quelqu'un »
    const md = t.match(
        /^(?:et )?(ma mere|ma maman|mon pere|on|[a-z]+) (?:me|m) (?:doit|devait|dois)(?: encore| toujours)? (\d+(?:\.\d+)?) euros$/
      ),
      jd =
        t.match(
          /^(?:et )?(?:je (?:lui )?(?:dois|devais)(?: encore| toujours| aussi)?|j ai emprunte|je viens d emprunter) (\d+(?:\.\d+)?) euros(?: de plus)? (?:a|au) (ma mere|ma maman|mon pere|[a-z]+)$/
        ) ||
        // « je dois payer 50 € à… » quelqu'un à qui tu as déjà tout rendu : c'est une nouvelle dette
        ((r) =>
          r && M().dettes.list.some((x) => x.reste < 0.005 && NEO.plat(x.nom).trim() === r[2].replace(/^ma (?:mere|maman)$/, 'maman'))
            ? r
            : null)(
          t.match(
            /^(?:et )?je dois (?:encore |aussi )?(?:payer|rendre|rembourser|donner|verser) (\d+(?:\.\d+)?) euros (?:a|au) (ma mere|ma maman|mon pere|[a-z]+)$/
          )
        );
    if (md) return {g: 'du', v: +md[2]};
    if (jd) {
      const n = jd[2].replace(/^ma (?:mere|maman)$/, 'maman'),
        k = M().dettes.list.find((x) => NEO.plat(x.nom).trim() === n),
        su =
          /^(?:et )?je /.test(t) &&
          k &&
          (Math.abs(k.reste - +jd[1]) < 0.005 || (k.prochaines || []).some((x) => Math.abs(B().n(x.montant) - +jd[1]) < 0.005));
      return su ? null : {g: 'prete', v: +jd[1], qui: n};
    }
    // « je vais recevoir 100 € demain », « maman me donne 50 € » : de l'argent qui arrive, pas un achat
    const av = !/\b(?:si|combien|quand|par (?:mois|jour|semaine|an)|chaque|tous les)\b/.test(t) && t.match(AVENIR);
    if (av)
      return {
        g: /\bpret/.test(av[0]) ? 'prete' : 'recu',
        v: +t.match(/(\d+(?:\.\d+)?) euros/)[1],
        futur: 1,
        qui: (av[1] || '').replace(/^ma (?:mere|maman)$/, 'maman')
      };
    if (DEMANDE.test(t)) return null;
    if (!RACONTE.test(t + ' '))
      return BREF.test(t) && NEO.phrase.possible(q) ? {g: 'depense', v: window.SAISIE.lire(q, {jour: M().today}).total, court: 1} : null;
    const S = window.SAISIE.lire(q, {jour: M().today}),
      a = S.achats[0];
    if (!a || !(a.montant > 0)) return null;
    const r = t.match(RENDU);
    if (r) {
      const D = aPayer(r[1].replace(/\b(?:ma mere|ma maman)\b/, 'maman')),
        o = D && D.L && D.L[0].o;
      if (o && o.type === 'dette') return {g: 'rendu', v: a.montant, qui: o.e.beneficiaire};
    }
    if (S.genre === 'solde') return {g: 'solde', v: a.montant};
    if (S.genre === 'recu') {
      const pr = t.match(/^(?:.{0,12} )?(ma mere|ma maman|mon pere|[a-z]+) (?:m a|vient de me) (?:re)?prete\w* /);
      return pr ? {g: 'prete', v: S.total, qui: pr[1].replace(/^ma (?:mere|maman)$/, 'maman')} : {g: 'recu', v: S.total};
    }
    return S.genre === 'depense' && NEO.phrase.possible(q) ? {g: 'depense', v: S.total} : null;
  }
  /* bizarre, louche, volé */
  const BIZ =
      /\b(?:bizarres?|louches?|suspecte?s?|anormale?s?|anormaux|etranges?|cheloue?s?|zarbi|douteux|douteuses?|pas (?:tres |bien )?(?:nets?|nettes?|clairs?|claires?|normale?s?|normaux|catholiques?)|incoherent\w*|qui cloche|qui va pas)\b/,
    CB = '(?:cb|carte(?: (?:bancaire|bleue|de credit|de paiement|de retrait))?)',
    // une carte perdue, volée, copiée, ou dont quelqu'un d'autre se sert : chaque minute compte, toutes les façons de le dire sont bonnes
    VOL = new RegExp(
      '\\b(?:' +
        [
          'fraud\\w*|arnaqu\\w*|escro\\w*|pirat\\w*|hack\\w*|phishing|hameconn\\w*|usurp\\w*',
          'm a (?:vole|pique|pris (?:ma|la) ' + CB + ')',
          '(?:me suis|s est) fait (?:vole\\w*|avoir|arnaqu\\w*|pique\\w*)',
          CB +
            ' (?:(?:est|a|ete|s est|fait|vient|d|etre|surement|peut|je crois|je pense) )*(?:perdue?s?|volee?s?|voler|piquee?|copiee?|clonee?|disparue?)',
          CB + ' (?:est |a )?introuvable',
          '(?:perdu|egare|vole|paume|oublie|laisse|trouve (?:plus|pas)|retrouve (?:plus|pas)|ai plus|sais (?:plus|pas) ouu est) (?:ma|la|sa) ' +
            CB,
          '(?:on|quelqu un|qqn|ils?|elle|un inconnu) (?:a |ont |s est |se )?(?:deja )?(?:utilise|utilisent|servi|sert|paye|payent|depense|depensent|achete|achetent|retire|retirent|pris|prend|prennent) (?:.{1,24} )?(?:avec |de )?ma ' +
            CB,
          'vol (?:de |d )(?:ma |la )?(?:argent|' + CB + ')',
          '(?:faire|fais|fait|mettre) (?:une )?opposition|opposition (?:sur|a|de) (?:ma |la )?' + CB,
          '(?:bloquer|annuler|desactiver) (?:ma|la) ' + CB
        ].join('|') +
        ')\\b'
    ),
    // perdue, pas volée : elle est peut-être restée sur un comptoir
    PERDUE = new RegExp(
      '^(?!.*(?:vole|pirat|frau|arnaqu|opposition|bloquer|annuler)).*(?:(?:perdu|egare|paume|oublie|laisse|trouve plus|trouve pas|ai plus|sais plus|sais pas) .*' +
        CB +
        '|' +
        CB +
        ' .*(?:perdue?|disparue?|introuvable))'
    ),
    INCONNU =
      /\b(?:que je (?:connais|reconnais|comprends) pas|que j ai (?:pas|jamais) (?:fait|autorise|valide|fais|demande)|c est pas moi|pas de moi|je (?:connais|reconnais) pas (?:ce|cet|cette|ces|le|la|les|un|une) (?:paiement|achat|depense|prelevement|debit|operation|truc)s?)\b/,
    GEN = new Set(
      'il y a quelque chose choses un une des de d du truc trucs mouvement mouvements operation operations paiement paiements debit debits prelevement prelevements depense depenses achat achats ligne lignes sur dans mon mes ma le la les l compte comptes budget releve releves c est ca tout rien aucun aucune qui que quoi est sont parait paraissent semble semblent air a l ont te t me tu as vois voit repere remarque trouve detecte vu deja recemment recents recent dernierement moins plus quelqu un vraiment tres trop pas chez moi avec banque'.split(
        ' '
      )
    );
  /* « c'est quoi ce truc de tant d'euros ? » */
  const QUOI =
      /^(?:c est quoi|c est pour quoi|c etait quoi|c etait pour quoi|a quoi (?:correspond|correspondent|sert|servent)|(?:ca|il|elle|ils) (?:vient|viennent) d ouu|d ouu (?:vient|viennent|sort|sortent|ca vient|ca sort)|quoi c est|explique(?: moi)?|je (?:comprends|reconnais|connais|vois) pas|qui (?:m a|ma|m ont|a) (?:preleve|debite|pris|retire|ponctionne|enleve|facture|vole)|pourquoi (?:on m a|ils m ont|elle m a|il m a|m a t on|(?:ma |la )?banque m a|il y a|j ai|un|une|ce|cet|cette|ces)|quelle? est|c est qui)\b/,
    FIN_QUOI = /\b(?:c est quoi|c est pour quoi|c etait quoi|ca vient d ouu|ca correspond a quoi|correspond a quoi|c est qui)$/,
    CE =
      /\b(?:ce|cet|cette|ces) (?:truc|machin|paiement|prelevement|debit|achat|operation|depense|somme|montant|retrait|virement|ligne|chiffre|nombre)s?\b/;

  function lire(s0, q, prec) {
    const m = M(),
      fait = (k, o) => cadre(Object.assign({q, s0, m: k}, o || {}));
    if (!m) return null;
    if (DETRESSE.test(s0)) return fait('detresse');
    const ra = raconte(C.norm(q).trim(), q);
    if (ra && ra.futur) {
      // « je touche 1 000 € le 5 » : ma paye, elle est déjà comptée ; « on me donne 100 € en mars » : c'est plus loin que ta paye
      if (ra.g === 'recu' && Math.abs(ra.v - m.salaireMois(m.payMois)) < 60) return vers({q}, 'paye', {s0});
      const r = NEO.plusTard && NEO.plusTard.date(C.norm(q)),
        k = r && r.le.a > m.payDate && C.comprendre('et si je reçois ' + ra.v + ' € en ' + B().fml(r.le.a.slice(0, 7)), null, {});
      if (k && k.m === 'si') return Object.assign(k, {q});
    }
    if (ra)
      return fait(
        'noter',
        Object.assign(
          {dit: ra, ents: ra.ents || []},
          /^(?:rendu|prete)$/.test(ra.g)
            ? {agent: (ra.g === 'rendu' ? 'Un remboursement' : 'Un prêt') + " change ce que tu dois : c'est ton agent qui l'enregistre."}
            : {}
        )
      );
    // « j'ai dépensé 500 € en décembre » : le vrai total du mois, pas les paiements de 500 €
    const tot = C.norm(q)
        .trim()
        .match(/^j ai (?:depense|claque) \d+(?:\.\d+)? euros ((?:en|au mois de|ce|cette|la semaine|le mois) .+)$/),
      tc = tot && C.comprendre("combien j'ai dépensé " + tot[1], null, {});
    if (tc && tc.m === 'depense') return Object.assign(tc, {q});
    const t = nettoie(s0);
    const pay = payeDe(t, s0, q);
    if (pay) return pay;
    // « rappelle-moi de payer… », « mets un rappel pour ma paye » : la page ne sonne pas, ton agenda si
    const rp = t.match(RAPPEL);
    if (
      rp &&
      !/^(?:combien|quel|quelle|quels|quelles|qui|ouu|comment|pourquoi|ce que|mon solde|mon budget|le solde|mes depenses)\b/.test(
        rp[1] || ''
      )
    )
      return fait('rappel', {quoi: (rp[1] || '').trim()});
    // « je peux vivre avec 500 € par mois ? » : ce qu'un mois ordinaire te coûte, face à cette somme
    const va = t.match(
      /^(?:(?:je|on) (?:peux|peut|pourrais|pourrait|pourrai|sais|saurais) |c est possible de |possible de )?(?:vivre|m en sortir|s en sortir|tenir|survivre) avec (\d+(?:\.\d+)?)(?: euros)?(?: (par|chaque|tous les) (jour|semaine|mois|an)s?)?(?: (?:c est possible|possible|c est jouable|ca passe|ca suffit))?$/
    );
    if (va && +va[1] >= 100)
      return fait('vivre', {
        suffit: 1,
        avecV: B().r2(+va[1] * (va[3] ? {jour: 365.25 / 12, semaine: 52 / 12, mois: 1, an: 1 / 12}[va[3]] : 1))
      });
    // « un café à 1,20 € par jour, ça fait combien par an ? », « je peux prendre un abonnement à 10 € par mois ? »
    const rv = NEO.etsi && revient(t);
    if (rv) return fait('repete', rv);
    // « c'est grave si je dépense plus que d'habitude ? » : où tu en es, et ce que ton rythme donne
    if (
      /^(?:(?:c est|ca serait|ce serait) )?(?:grave|inquietant|embetant|genant|dangereux|risque|un probleme|un drame) si je (?:depense|claque|craque|continue)\b(?!.*\d)/.test(
        t
      )
    )
      return fait('etat', {ton: 'peur'});
    if (!t || t.length > 90 || /(?:^| )(?:et )?si (?:je|j|on|mon|ma|mes|jamais|ma paye) /.test(' ' + t + ' ')) return null;
    // « salut, ça va ? » : la politesse a déjà sa réponse
    if (/^(?:salut|bonjour|coucou|hello|bonsoir|yo|hey|wesh)\b/.test(s0.trim()) && /^ca va(?: bien)?(?: toi)?$/.test(t)) return null;
    // « on fait le point ? », « le point du mois », « un point sur mes dettes » : un bilan, pas un magasin qui s'appelle « Point… »
    const pt = t.match(POINT),
      sur = pt && (pt[1] || '').replace(/^(?:de|du|d|sur|pour|a propos de) /, '').replace(/^(?:la|l|le) /, '');
    if (
      pt &&
      !(
        sur && Object.values(NEO.base(m).marchands).some((x) => (' ' + NEO.plat(x.nom) + ' ').includes(' point ' + sur.split(' ')[0] + ' '))
      )
    ) {
      if (!sur || /^(?:jour|journee|aujourd hui|maintenant|matin)$/.test(sur)) {
        if (t !== 'fais le point') return Object.assign(C.comprendre('fais le point', null, {}), {q});
      } else if (
        /^(?:(?:mes|mon|ma|tous mes|toute ma) )?(?:comptes?|finances?|situation|budgets?|argent|sous|vie)$|^(?:tout|ca|ouu j en suis)$/.test(
          sur
        )
      )
        return fait('etat');
      else {
        const quand =
            /\b(?:mois|semaine|annee|trimestre|week end|\d{4}|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/.test(
              sur
            ),
          r = C.comprendre(
            quand ? 'bilan ' + ({mois: 'du mois', semaine: 'de la semaine', annee: "de l'année"}[sur] || 'de ' + sur) : pt[1],
            null,
            {}
          );
        if (r) return Object.assign(r, {q});
      }
    }
    for (const [ton, ...L] of TONS) if (L.some((r) => r.test(t))) return fait('etat', {ton});
    // « qu'est-ce qui a changé ce mois-ci ? » parle du mois ; sans visite d'avant, la question parle de ta vie, pas de cet appareil
    const change =
      /^(?:quoi|ca|il) (?:a|s est|est) (?:change|bouge)\b/.test(t) &&
      !/ depuis /.test(s0) &&
      (C.periodes(s0, m).P.length > 0 || !(NEO.visite && NEO.visite.etat()));
    for (const [k, o, ...L] of SIMPLES) if (!(change && k === 'neuf') && L.some((r) => r.test(t))) return fait(k, o);
    for (const [k, ...L] of COURANTES)
      if (L.some((r) => r.test(t))) {
        if (k !== 'progres' && k !== 'couleur') return fait(k);
        const P1 = C.periodes(s0, m)
          .P.filter((p) => p.a <= m.connuLe && !p.futur)
          .slice(0, 1);
        if (k === 'couleur') {
          if (P1.length && P1[0].mois) return fait('progres', {ton: k, per: P1});
          continue; // un mois à venir, un compte, un contrat : ce n'est pas cette question
        }
        return fait(
          k,
          Object.assign(
            {
              ton: / (?:depense|claque) (?:plus|trop|autant) | plus (?:depense|claque) que | moins (?:gagne|touche|recu) que | gagne (?:moins|autant) | touche moins |au (?:dessus|dela) de/.test(
                ' ' + t + ' '
              )
                ? 'trop'
                : /^(?:mon compte|mon solde|mon argent) /.test(t)
                  ? 'sens'
                  : /ameliore|progres|avance|remonte|mieux|arrange/.test(t)
                    ? 'mieux'
                    : null
            },
            P1.length ? {per: P1} : null
          )
        );
      }
    // « je peux dépenser 30 € ce soir ? », « un jeu à 60 € ? » : un prix, donc un achat à juger
    const px =
      t.match(
        /^(?:je|on) (?:peux|peut|pourrais) (?:encore |quand meme |bien )?(?:depenser|claquer|mettre|lacher|sortir|retirer|utiliser) (\d+(?:\.\d+)?)(?: euros)?(?: (?:ce soir|ce midi|demain|ce week end|cette semaine|dans .{2,30}|pour .{2,30}|en .{2,30}))?$/
      ) ||
      t.match(
        /^(?:un|une|des|ce|cet|cette|ces) (?!paiement|achat|virement|prelevement|depense|truc)[a-z][a-z ]{1,38}? (?:a|de|pour) (\d+(?:\.\d+)?) euros(?: (?:c est possible|possible|ca passe|c est bon|je peux|(?:c est |est ce que c est )?(?:trop(?: cher)?|beaucoup|cher|raisonnable|abuse|exagere|pas trop(?: cher)?)))?$/
      );
    if (px && +px[1] > 0)
      // « 20 € en essence » : l'enveloppe de ce poste a son mot à dire
      return fait('acheter', {
        prix: +px[1],
        ents: C.entites(' ' + t.replace(/\d+(?:\.\d+)?(?: euros)?/, ' ').replace(/ +/g, ' ') + ' ', m, false)
          .E.filter((x) => !x.corrige && (x.t === 'cat' || x.t === 'march'))
          .slice(0, 1)
      });
    // « untel m'a fait un virement ? », « le dernier virement d'untel » : dans quel sens, et quand
    const vi = t.match(
      /^(?:(?:(?:ma |mon |mes )?([a-z]+(?: [a-z]+)?) (?:m a|m ont) (?:deja |bien |encore )?(?:fait (?:un|le|des|son) virements?|vire|envoye|verse|prete|rembourse|donne)(?: (?:quand|combien|de l argent|des sous|mon argent|l argent|quelque chose))*)|(?:quand (?:est )?)?(?:(?:le |mon |les )?(?:derniers? )?virements? (?:recus? )?(?:de |d )(?:ma |mon |mes )?([a-z]+(?: [a-z]+)?))|(?:j ai )?(?:recu |eu )(?:un |des |mon |le )?virements?(?: (?:recemment|quand|de qui|combien))*|(?:on|quelqu un) m a (?:fait un virement|vire (?:de l argent|des sous)|envoye (?:de l argent|des sous)))$/
    );
    if (vi && !/\bcombien\b/.test(t)) {
      const qui = vi[1] || vi[2],
        E =
          qui && !/^(?:on|quelqu un|la banque|ils|qui)$/.test(qui)
            ? C.entites(' ' + qui + ' ', m, false).E.filter((x) => x.t === 'march' && x.g && x.g.L.some((o) => o.type === 'virement'))
            : [];
      if (E.length || !qui || /^(?:on|quelqu un)$/.test(qui)) return fait('vire', {ents: E.slice(0, 1)});
    }
    // « c'est quoi le truc du 14 juillet ? » : la date la plus proche, passée ou à venir
    if (
      /^(?:c est quoi|c etait quoi|quoi|il y a quoi|il y avait quoi|il se passe quoi|il s est passe quoi|qu y a t il)(?: (?:(?:de )?prevu|passe))?(?: (?:le|la|les|ce|cette|comme) (?:truc|machin|prelevement|paiement|debit|virement|depense|achat|operation)s?)?(?: (?:qui )?(?:tombe|passe|arrive|est prevu|est passe))? (?:du|le) /.test(
        t
      )
    ) {
      const J = [C.periodes(s0, m, false).P[0], C.periodes(s0, m, true).P[0]].filter((p) => p && p.jour),
        d = (p) => Math.abs(B().diffDays(m.today, p.a));
      if (J.length) {
        const p = J.sort((x, y) => d(x) - d(y))[0];
        return fait(p.a > m.today ? 'prochain' : 'jour', {per: [p]});
      }
    }
    // « j'ai une assurance ? » : tes contrats, pas une enseigne
    if (
      /^(?:j ai|je paye|je depense|ai je) (?:(?:une?|des|quelles?|quels?|combien d|combien de|deja|bien) )+(?:assurances?|mutuelle|forfaits?|contrats?|box)(?: .{0,20})?$/.test(
        t
      )
    ) {
      const x =
        NEO.contrats &&
        NEO.contrats.lire(
          ' mes ' + t.replace(/^.* (assurances?|mutuelle|forfaits?|contrats?|box)\b.*$/, '$1').replace(/s?$/, 's') + ' ',
          q,
          null
        );
      if (x) return Object.assign(x, {q});
    }
    // « je peux payer mon assurance ? » : une somme déjà prévue
    // (« en 2027 », « le 6 » sont des dates ; un nombre qui reste après elles est un prix)
    const tp = t.replace(/ (mes|les|ces) \d+ (?=(?:factures|charges|prelevements|abonnements|echeances|dettes|loyers)\b)/, ' $1 '),
      pa = PAYER.test(tp) && !/\d/.test(C.periodes(' ' + tp + ' ', M(), true).s) && tp.match(PAYER),
      du = pa && (aPayer(pa[1]) || (pa[1] && payerLe(pa[1])));
    if (du) return fait('payer', {du});
    // « quand je dois payer le voyage ? », et c'est déjà réglé
    const qp =
        !/\d/.test(t) &&
        t.match(
          /^(?:c est )?quand (?:est ce )?(?:que |qu )?(?:je (?:dois|devrai|vais|paye|paie)|dois je|il faut|faut il) (?:encore |que je )?(?:(?:payer|regler|solder|paye|paie) )?(.+)$/
        ),
      dq = qp && aPayer(qp[1].replace(/^(?:payer|regler|solder) /, ''));
    if (dq && (dq.paye || dq.fini)) return fait('payer', {du: dq});
    // une envie sans son prix : ce qui passe aujourd'hui, et ce que ça te coûte d'habitude
    const en =
      !/(?:^| )\d/.test(t) &&
      t
        .replace(
          /^(?:ce soir|ce midi|ce week end|demain(?: soir)?|aujourd hui|cette semaine|samedi|dimanche|vendredi(?: soir)?) (?=je |on |j )/,
          ''
        )
        .match(ENVIE);
    if (en && (!PAS_ENVIE.test((' ' + (en[2] || '')).replace(QUAND, '')) || /^un virement$/.test(en[2])) && (en[2] || VERBE[en[1]])) {
      const E = C.entites(' ' + (en[2] || '') + ' ', m, false).E.filter((x) => !x.corrige && (x.t === 'cat' || x.t === 'march')),
        v = en[1] === 'partir' && / week end\b/.test(' ' + en[2]) ? 'Voyages' : VERBE[en[1]];
      if (E.length || !/^(?:mettre|faire|passer)$/.test(en[1]) || /^un virement$/.test(en[2]))
        return fait('envie', {
          verbe: en[1],
          quoi: en[2] || '',
          ents: E.length ? E.slice(0, 1) : v && NEO.base(m).cats[v] ? [{t: 'cat', v: [v]}] : []
        });
    }
    // « pourquoi j'ai payé tel opérateur ? » : ce que c'est, avant de comparer des mois
    const pq = t.match(
        /^pourquoi (?:(?:j ai|j|je) (?:ete )?(?:paye|depense|preleve)|on m a preleve|on me preleve|je suis preleve)(?: (?:autant|si cher|encore|toujours))?(?: (?:a|chez|pour|par|de|du|d))? ([a-z].{2,30})$/
      ),
      ct = pq && NEO.contrats && NEO.contrats.lire(' combien coute ' + pq[1] + ' ', pq[1], null);
    if (ct) return Object.assign(ct, {q});
    // des soucis, un pépin, quelque chose qui cloche : c'est le métier des veilleurs
    if (
      /^(?:(?:il y a|j ai) )?(?:un |des |quelques? |aucun |pas de |mes |le |les )?(?:souci|pepin|hic|probleme|truc qui va pas)s?(?: .{0,3}(?:avec|sur|dans) (?:mon|mes) (?:compte|comptes|budget|argent))?$/.test(
        t
      )
    )
      return fait('vigie');
    // « c'est quoi ce nom ? » : un nom de ton relevé, pas un mot du dictionnaire
    const nm = !/\d (?:euros|€)/.test(t) && nomme(t);
    if (nm) return fait('objet', nm);
    if (VOL.test(t) || INCONNU.test(t)) {
      const E = C.entites(' ' + t + ' ', m, false).E.filter((x) => !x.corrige && (x.t === 'march' || x.t === 'cat'));
      return fait('vol', {
        inconnu: !VOL.test(t),
        perdue: PERDUE.test(t),
        ents: /\b(?:chez|amazon|paypal|sur) \w+/.test(t) ? E.slice(0, 1) : []
      });
    }
    if (
      BIZ.test(t) &&
      t
        .replace(new RegExp(BIZ.source, 'g'), ' ')
        .split(' ')
        .filter(Boolean)
        .every((w) => GEN.has(w))
    )
      return fait('louche');
    if (
      !prec &&
      /^(?:tout (?:est|a l air|parait|semble)(?: bien)?|c est(?: bien)?|tout ca est|rien (?:que du|de plus que)) normal(?: tout ca)?$/.test(
        t
      )
    )
      return fait('louche');
    // une somme vue sur le relevé ou sur la page
    if (
      !/\b(?:par|chaque) (?:jour|mois|semaine|an)\b|\b(?:acheter|depenser|economiser|epargner|mettre de cote)\b/.test(t) &&
      (QUOI.test(t) || FIN_QUOI.test(t) || CE.test(t))
    ) {
      const n =
        t.match(/(?:^| )(\d+(?:\.\d+)?) euros\b/) ||
        t.match(/ (?:de|a|les|des|du|le|d) (\d+(?:\.\d{1,2})?)(?= |$)/) ||
        t.match(/(?:^| )(\d+\.\d{1,2})(?= |$)/);
      if (
        n &&
        !/\b(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/.test(
          t.slice(n.index + n[0].length, n.index + n[0].length + 11)
        )
      )
        return fait('ceci', {prix: +n[1], chose: CE.test(t) || /\bqui m\b/.test(t)});
      if (
        /^(?:c est quoi|a quoi correspond(?:ent)?|je (?:comprends|reconnais) pas|d ouu vient|explique(?: moi)?) (?:ce|cet|cette|ces) (?:dernier |derniere |derniers |dernieres |nouveau )?(?:prelevement|debit|paiement|achat|operation|depense|retrait|virement|ligne)s?$/.test(
          t
        )
      )
        return fait('ceci', {prel: /prelevement|debit/.test(t)});
      if (
        /^(?:qui|quoi|pourquoi) (?:m a|ma|m ont|on m a|(?:ma |la )?banque m a) (?:preleve|debite|pris|retire|ponctionne|enleve|facture)(?: .{0,20})?$/.test(
          t
        )
      )
        return fait('ceci', {prel: true});
    }
    // « payer moins cher mon forfait », « une assurance moins chère » : un contrat ne baisse pas en achetant moins, il se renégocie
    const pm =
      t.match(
        /^(?:(?:comment|ouu) )?(?:(?:je|on) (?:peux|peut|pourrais|dois|devrais|veux|voudrais) |aide moi a |possible de )?payer moins(?: chere?s?)?(?: (?:pour|mes|mon|ma|les|le|la|l|sur|en|de|d))* (\S.*)$/
      ) ||
      t.match(
        /^(?:(?:comment|ouu) )?(?:(?:je|on) (?:peux|peut|pourrais|dois|devrais|veux|voudrais) |aide moi a )?payer(?: (?:mes|mon|ma|les|le|la|l))? (\S.*?) moins chere?s?$/
      ) ||
      t.match(
        /^(?:(?:il )?y a |(?:il )?existe |(?:je (?:peux|pourrais) |on (?:peut|pourrait) |comment |ouu )?trouver |trouve moi |t as |tu as )?(?:une? |des |quelque chose de |plus )?moins chere?s? (?:que|qu|pour)(?: (?:mes|mon|ma|les|le|la|l))? (\S.*)$/
      ) ||
      t.match(
        /^(?:(?:je (?:veux|voudrais|cherche)|je (?:peux|pourrais) (?:avoir|trouver)|il me faut|trouver|trouve moi|avoir|(?:il )?y a|(?:il )?existe) )?(?:(?:une?|des|mes|mon|ma|les|le|la|l) )?((?!.*\b(?:est|sont|etait|c|ca|coute\w*|revien\w*|paie|paies|paye|payes|devenu\w*|que|qu|pourquoi|quand|ouu|comment|combien|quel\w*|faire|plein|gazole|essence|gasoil|diesel|carburant|litre|station)\b)\S.*?) moins chere?s?$/
      );
    if (pm && !/(?:^| )(?:le|la|les)$/.test(pm[1])) {
      const E = C.entites(' ' + pm[1] + ' ', m, false).E.filter((x) => x.t === 'cat' || (x.t === 'march' && x.g)),
        g = moinsDe(pm[1], q, E[0]);
      if (g) return g;
      if (E.length && /^(?:.* )?payer /.test(t)) return fait('moins', {ents: E.slice(0, 1)});
    }
    // « dépenser moins en courses » : le poste, face à son enveloppe
    const mo = t.match(
      /^(?:(?:comment|ouu) )?(?:je (?:peux|pourrais|dois|devrais|veux|voudrais) |aide moi a )?(?:mieux )?(?:reduire|baisser|diminuer|limiter|optimiser|depenser moins|moins depenser)(?: (?:mes|mon|ma|les|le|la|l|en|dans|de|d|pour|sur|au|aux|depenses|frais|budget))* (\S.*)$/
    );
    if (mo) {
      const E = C.entites(' ' + mo[1] + ' ', m, false)
        .E.concat(C.entites(' ' + t + ' ', m, false).E)
        .filter((x) => x.t === 'cat' || (x.t === 'march' && x.g));
      // les frais de la banque ne se « réduisent » pas en achetant moins : c'est une piste, avec sa lettre
      if (E.length && E[0].t === 'cat' && E[0].v[0] === 'Frais bancaires' && NEO.gains && PT().trouver(m, 'frais-bancaires'))
        return fait('piste', {piste: 'frais-bancaires'});
      const g = !postesDe(E[0]).some((c) => /^(?:Vie courante|Plaisirs)$/.test(B().groupOf(c).nom)) && moinsDe(mo[1], q, E[0]);
      if (g) return g;
      if (E.length) return fait('moins', {ents: E.slice(0, 1)});
    }
    return null;
  }
  // les postes d'un mot reconnu ; les pistes qui font baisser la facture d'un contrat, quand il y en a
  const postesDe = (x) => (!x ? [] : x.t === 'cat' ? x.v : Object.keys(x.g.cats || {}).sort((a, b) => x.g.cats[b] - x.g.cats[a]));
  function moinsDe(mots, q, x) {
    if (!NEO.gains) return null;
    const de = (s) => NEO.gains.lire(' payer moins cher mon ' + C.norm(s).trim() + ' ', q, null),
      g = de(mots) || postesDe(x).map(de).find(Boolean);
    return g && g.m === 'gagner' && g.grp ? g : null;
  }

  /* ---------- 3. où tu en es : le même calcul que l'écran Maintenant ---------- */
  function ou() {
    const b = B(),
      m = M(),
      F = m.fdm,
      q = b.manque(m),
      S = m.aveugle ? null : b.suites(m),
      r = S ? S.risqueDes(0, 0) : null,
      hab = F.scen.find((x) => x.id === 'hab') || F.scen[1],
      ef = S ? S.effort(0, 0, b.SUR) : null;
    return {
      F,
      q,
      r,
      hab,
      calme: ef != null && ef < 1 ? ef * hab.parJour : null,
      // 0 : tranquille ; 1 : à surveiller ; 2 : serré ; 3 : il manque quelque chose
      niveau: m.solde < 0 ? 3 : q ? (m.payJour ? 1 : 3) : r == null ? (hab.soldePaye >= 0 ? 0 : 2) : r > 0.5 ? 2 : r > b.SUR ? 1 : 0
    };
  }
  const seul = (F) => F.jours === 1 && !M().vieux, // la veille de la paye, « par jour » ne veut plus rien dire
    faits = (X) => {
      const b = B(),
        m = M(),
        F = X.F,
        a = m.vieux ? 'Le ' + b.fj(m.vuLe) + ', tu avais ' : 'Tu as ';
      if (X.q)
        return (
          a + P(m.solde) + ' ' + b.surCompte(m) + ', et ' + P(F.tot) + ' doivent partir ' + (m.payJour ? 'avant ta paye' : m.payDici) + '.'
        );
      return (
        a +
        P(m.solde) +
        ' ' +
        b.surCompte(m) +
        '. ' +
        (F.tot ? 'Moins ce qui doit tomber (' + P(F.tot) + '), il te reste ' : "Rien ne doit tomber d'ici là : il te reste ") +
        (seul(F)
          ? '<b>' + P(F.reste) + "</b> pour aujourd'hui."
          : P(F.reste) + ' pour ' + b.plural(F.jours, 'jour') + ', soit <b>' + P(F.parJour) + '</b> par jour.')
      );
    },
    danger = (X) =>
      X.q
        ? X.q.dire('<b>' + P(X.q.v) + '</b>')
        : X.r == null
          ? ''
          : "Si tu dépenses comme d'habitude (" + P(X.hab.parJour) + ' par jour), ' + B().risqueDit(M(), X.r, 1) + '.',
    // ce qu'il faut viser pour ne plus y penser
    vise = (X) =>
      X.q
        ? M().payJour
          ? 'Ne dépense rien avant de la voir arriver.'
          : 'Regarde si une de ces sommes peut attendre ta paye.'
        : X.calme != null && X.niveau
          ? 'Pour être tranquille : <b>' + P(X.calme) + '</b> par jour, imprévus compris.'
          : '';
  const enRetard = () => M().fdm.list.filter((x) => x.retard);

  const VERDICT = {
    peur: ['Non.', 'Non, mais fais attention.', "Pas encore, mais c'est serré.", 'Oui, un peu.'],
    calme: ['Oui.', 'À peu près.', "C'est serré.", 'Non.'],
    comment: ['Bien.', "Pas mal, mais c'est juste.", "C'est serré.", "C'est tendu."],
    soutien: [
      "Respire : tu n'es pas en danger.",
      'Ça se rattrape.',
      "C'est serré, mais ça se gère.",
      "C'est tendu, on prend les choses une par une."
    ]
  };
  // une question à la suite : le libellé de la puce, et ce qu'elle demande
  const SUITE = {
    quoi: (c) => ['Je fais quoi ?', vers(c, 'conseil')],
    jour: (c) => ['Combien par jour ?', vers(c, 'reste')],
    bizarre: (c) => ['Rien de bizarre ?', vers(c, 'louche')],
    attend: (c) => ["Qu'est-ce qui m'attend ?", vers(c, 'attend')],
    moins: (c) => ['Dépenser moins', vers(c, 'moins')],
    risque: (c) => ['Je risque quoi ?', vers(c, 'etat', {ton: 'risque'})],
    bilan: (c) => ['Ma situation', vers(c, 'etat', {ton: 'bilan'})],
    vol: (c) => ['Un paiement que je ne connais pas', vers(c, 'vol', {inconnu: true})],
    neuf: (c) => ['Quoi de neuf ?', vers(c, 'neuf')],
    refus: (c) => ['Ma carte est refusée', vers(c, 'refus')]
  };
  const suites = (c, ...L) => L.map((k) => SUITE[k](c));

  const R = {};
  /* ---------- une petite dépense qui revient : ce qu'elle pèse vraiment, et si ça passe ---------- */
  const REVIENT_PEUX =
    /^(?:(?:je|on) (?:peux|peut|pourrais|pourrai|puis)|puis je|peut on)\b|\b(?:raisonnable|trop|possible|grave|abuse|ca passe|cher|beaucoup|exagere)\b/;
  function revient(t) {
    const x = NEO.etsi.cadence(t);
    if (!x) return null;
    // « je dépense trop au resto le week-end ? » : c'est ce que tu fais déjà qui est en question
    if (x.v == null && /\b(?:trop|beaucoup|normal|exager\w*|raisonnable)\b/.test(t) && /\b(?:je|j) (?:depense|mets|claque)\b/.test(t))
      return null;
    const combien = /\b(?:combien|(?:ca|cela) (?:me |m )?(?:fait|ferait|fera|coute|couterait|revient|represente)|coute\w*|revient)\b/.test(
        t
      ),
      peux = REVIENT_PEUX.test(t),
      nu = /^(?:une?|des|du|le|la|les|\d+) /.test(t) && !/\b(?:je|j|on)\b/.test(t);
    // « et si je prends un café par jour ? » : le simulateur répond mieux
    if (!combien && !peux && (!nu || !x.mots.length)) return null;
    // « je peux dépenser 20 € par jour ? » : un rythme de vie, face à ton budget ; « combien par jour en tabac ? » : tes vraies dépenses
    if (!x.mots.length && x.v == null) return null;
    if (!x.mots.length && peux && !/\bcombien\b/.test(t)) return x.nb ? {prix: x.v, rep: x, ton: 'rythme'} : null;
    let v = x.v,
      us = null;
    if (v == null) {
      // « je peux aller au resto une fois par semaine ? » : une fois, c'est un repas ; « combien en tabac par semaine ? » reste une vraie dépense
      const n = x.qte || (peux || / fois |tous |toutes /.test(x.dit) ? 1 : 0);
      us = x.E && n ? C.usuel(x.E[0]) : null;
      // « un café par jour, ça fait combien par an ? » : son prix, je ne le connais pas, et je ne l'invente pas
      if (!us) return combien && nu && x.nb && x.qte && x.mots.length && !x.E ? {prix: null, rep: x, ton: 'prix'} : null;
      if (!x.nb) return null;
      v = B().r2(us.v * n);
    }
    if (!(v > 0)) return null;
    return {
      prix: v,
      rep: Object.assign({}, x, {v}, us ? {us} : {}),
      ton: peux && !/\bcombien\b/.test(t) && x.nb ? 'peux' : null
    };
  }
  const repeteDit = (c) => maj(NEO.etsi.redit(c.rep.q0 || c.q || '', c.rep)).trim();
  const AUTRES = [
    {n: 1, u: 'jour', dit: 'par jour'},
    {n: 3, u: 'semaine', dit: '3 fois par semaine'},
    {n: 1, u: 'semaine', dit: 'une fois par semaine'},
    {n: 1, u: 'mois', dit: 'une fois par mois'}
  ];
  const PAR_MOIS = {jour: 365.25 / 12, semaine: 52 / 12, mois: 1, an: 1 / 12};
  // « je peux dépenser 20 € par jour ? » : d'ici ta paye, puis tous les mois
  const rythme = (c) => {
    const b = B(),
      m = M(),
      X = ou(),
      F = X.F,
      z = c.rep,
      mois = b.r2(c.prix * z.nb),
      j = z.u === 'jour' ? c.prix * z.n : z.u === 'semaine' ? (c.prix * z.n) / 7 : mois / PAR_MOIS.jour,
      r = b.r2(F.reste - j * F.jours),
      ten = C.tenable(),
      la = !X.q && r >= -0.5,
      apres = mois <= ten.v + 1,
      dit = P(c.prix) + ' ' + e(z.dit),
      // « 20 € par jour, c'est trop ? » : « oui » veut alors dire trop
      trop = / (?:trop|beaucoup|exagere|abuse|excessif|enorme) /.test(C.norm(c.q || '')),
      veille = "D'ici ta paye du " + b.fj(m.payDate) + ', ',
      budget = X.q
        ? danger(X)
        : 'ton budget est de ' +
          P(F.parJour) +
          ' par jour : à ce rythme-là, il ' +
          (r >= 0 ? 'te resterait ' : 'te manquerait ') +
          P(Math.abs(r)) +
          '.';
    return {
      gros: r,
      court: trop
        ? la && apres
          ? 'non, ça tient'
          : la
            ? "pas jusqu'à ta paye"
            : apres
              ? "jusqu'à ta paye, oui"
              : 'oui, trop'
        : la && apres
          ? 'oui'
          : la
            ? "oui, jusqu'à ta paye"
            : apres
              ? 'pas avant ta paye'
              : 'non',
      phrase:
        '<b>' +
        (trop
          ? la && apres
            ? 'Non, ça tient.'
            : la
              ? "Pas jusqu'à ta paye, mais après, oui."
              : apres
                ? "Jusqu'à ta paye, oui. Après, ça tient."
                : "Oui, c'est trop."
          : la && apres
            ? 'Oui.'
            : la
              ? "Oui jusqu'à ta paye, pas après."
              : apres
                ? 'Pas avant ta paye.'
                : 'Non.') +
        '</b> ' +
        (X.q ? maj(danger(X)) : veille + budget) +
        " Ensuite, ce que tu peux dépenser chaque mois sans passer sous zéro, c'est environ " +
        PX(Math.max(0, Math.round(ten.v))) +
        (z.u === 'mois' && z.n === 1
          ? ''
          : ', soit ' +
            PX(Math.max(0, Math.round(ten.v / PAR_MOIS[z.u === 'an' ? 'mois' : z.u]))).replace(
              /$/,
              z.u === 'jour' ? ' par jour' : z.u === 'semaine' ? ' par semaine' : ''
            )) +
        '.',
      notes: [
        maj(dit) + (z.u === 'mois' && z.n === 1 ? ' : ' + P(b.r2(j)) + ' par jour.' : ' : ' + PX(Math.round(mois)) + ' par mois.'),
        F.scen[1] ? 'En ce moment, tu dépenses ' + P(F.scen[1].parJour) + " par jour d'habitude." : '',
        'Prélèvements et dettes déjà retirés : je parle de ce que tu dépenses toi-même.'
      ],
      ops: [],
      preuve: 'parJour',
      suites: [
        ["Et si je m'y tiens ?", vers(c, 'si', {si: {dits: [{k: 'vie', v: b.r2(c.prix * z.n), u: z.u === 'mois' ? null : z.u}]}})],
        SUITE.jour(c),
        SUITE.moins(c)
      ],
      n: 1
    };
  };
  // la chose et son rythme, sans prix : ce que ça donne à des prix ronds
  const sansPrix = (c) => {
    const b = B(),
      z = c.rep,
      k = z.qte || 1,
      dem = z.dem && z.dem !== z.u ? z.dem : z.u === 'mois' ? 'an' : 'mois',
      fait = (p) => PX(Math.round((p * k * z.nb) / PAR_MOIS[dem]));
    return {
      gros: null,
      court: 'ça dépend du prix',
      phrase:
        '<b>' +
        maj(repeteDit(c)) +
        ' : quel prix ?</b> À 1 €' +
        (k > 1 ? ' pièce' : '') +
        ', ça fait ' +
        fait(1) +
        ' par ' +
        dem +
        '. À 2 €, ' +
        fait(2) +
        '. À 5 €, ' +
        fait(5) +
        '.',
      notes: ['Écris-le avec son prix, et je calcule au centime.'],
      ops: [],
      suites: [1, 2, 5, 10].map((p) => [
        'À ' + b.eur0(p) + ' ?',
        avecRep(c, Object.assign({}, z, {v: b.r2(p * k), q0: z.q0 || c.q || ''}), b.r2(p * k))
      ]),
      n: 1
    };
  };
  R.repete = (c) => {
    if (c.ton === 'rythme') return M().aveugle ? C.sansVue(c) : rythme(c);
    if (c.prix == null) return sansPrix(c);
    const b = B(),
      m = M(),
      z = Object.assign({}, c.rep, {q0: c.rep.q0 || c.q || ''}),
      v = c.prix,
      rond = (x) => (Math.abs(x) < 10 ? P(b.r2(x)) : PX(Math.round(x))),
      va = (o) => avecRep(c, Object.assign({}, z, o), v),
      nom = NEO.etsi.nomDit(z.q0, z),
      lot = C.lotDit(c),
      tete = lot && nom ? C.quoiA(c, nom) + P(v) : (nom ? nom + (z.qte > 1 ? ' pour ' : ' à ') : '') + P(v);
    // aucun rythme dit : les trois plus courants, côte à côte
    if (!z.nb) {
      const L = AUTRES.map((a) => ({a, v: b.r2(v * a.n * PAR_MOIS[a.u])})),
        dem = z.dem || 'mois';
      return {
        gros: b.r2(L[0].v / PAR_MOIS[dem]),
        court: rond(L[0].v / PAR_MOIS[dem]).replace(/<[^>]+>/g, '') + " si c'est tous les jours",
        phrase:
          '<b>' +
          maj(tete) +
          ' : ça dépend du rythme.</b> Tous les jours, ' +
          rond(L[0].v / PAR_MOIS[dem]) +
          ' par ' +
          dem +
          ' ; 3 fois par semaine, ' +
          rond(L[1].v / PAR_MOIS[dem]) +
          ' ; une fois par semaine, ' +
          rond(L[2].v / PAR_MOIS[dem]) +
          '.',
        notes: [],
        ops: [],
        suites: L.slice(0, 3).map((x) => [
          maj(x.a.dit === 'par jour' ? 'tous les jours' : x.a.dit) + ' ?',
          va(Object.assign({nb: x.a.n * PAR_MOIS[x.a.u]}, x.a))
        ]),
        n: 1
      };
    }
    const mois = b.r2(v * z.nb),
      dem = z.dem && z.dem !== z.u ? z.dem : z.u === 'mois' ? 'an' : 'mois',
      autre = dem === 'mois' ? 'an' : 'mois',
      en = (u) => mois / PAR_MOIS[u],
      ici = z.E && z.E[0].t !== 'grp' ? NEO.etsi.rythmeDe(z.E) : null,
      paye = m.salaireMois(b.nextM(m.cur)),
      peux = c.ton === 'peux',
      d = NEO.etsi.revient(z, repeteDit(c)),
      D = m.aveugle ? null : NEO.etsi.duo(d),
      bas = (V) => Math.min(...V),
      rouge = (V) => V.filter((x) => x < -0.5).length,
      fins = (k) => b.plural(k, 'fin de mois', 'fins de mois');
    let verdict = '',
      suite = '';
    if (peux && D) {
      const [T1, T2] = D,
        o1 = bas(T1.avec) >= 0,
        o2 = bas(T2.avec) >= 0,
        k = T1.avec.findIndex((x) => x < 0);
      verdict =
        o1 && o2
          ? 'Oui.'
          : o1
            ? 'Oui, si tu tiens tes enveloppes.'
            : o2
              ? 'Oui, si tu gardes ton rythme actuel.'
              : bas(T1.sans) < 0 && bas(T2.sans) < 0
                ? 'Seulement si tu retires autant ailleurs.'
                : 'Non.';
      suite =
        o1 || o2
          ? ' Sur un an, ta fin de mois la plus basse serait à ' + PX(Math.round(bas((o1 ? T1 : T2).avec))) + '.'
          : bas(T1.sans) < 0
            ? ' Même sans ça, et en tenant tes enveloppes, tu finirais déjà ' +
              fins(rouge(T1.sans)) +
              " sous zéro d'ici un an" +
              (rouge(T1.avec) > rouge(T1.sans) ? ' ; avec, ' + rouge(T1.avec) + '.' : '.')
            : ' En tenant tes enveloppes, tu passerais sous zéro à la fin du mois ' + b.deM(T1.mois[k]) + '.';
    }
    return {
      gros: b.r2(en(dem)),
      court: rond(en(dem)).replace(/<[^>]+>/g, '') + ' par ' + dem,
      phrase:
        (verdict ? '<b>' + verdict + '</b> ' : '<b>') +
        maj(tete) +
        ' ' +
        e(z.dit) +
        ', ça fait ' +
        rond(en(dem)) +
        ' par ' +
        dem +
        (verdict ? '' : '</b>') +
        (autre === z.u ? '' : ', et ' + rond(en(autre)) + ' par ' + autre) +
        '.' +
        suite,
      notes: [
        z.us
          ? PX(z.us.v) +
            " : c'est " +
            (z.us.n === 1
              ? 'ton seul achat de ce genre.'
              : "ce que tu paies d'habitude, d'après tes " +
                (z.us.vieux ? z.us.n + ' derniers achats.' : b.plural(z.us.n, 'achat') + " d'un an."))
          : '',
        ici != null && ici > 0
          ? 'En ce moment, tu mets ' +
            PX(Math.round(ici)) +
            ' par mois ' +
            C.sujet(cadre({m: 'depense', ents: z.E})) +
            ' : ' +
            (Math.abs(mois - ici) < 3
              ? "c'est pareil."
              : 'ce serait ' + PX(Math.abs(Math.round(mois) - Math.round(ici))) + (mois > ici ? ' de plus.' : ' de moins.'))
          : '',
        z.mots.length && paye > 0 && mois >= 5
          ? 'Ta prochaine paye : ' + PX(Math.round(paye)) + '. Ça en prend ' + Math.max(1, Math.round((mois / paye) * 100)) + ' %.'
          : '',
        z.mots.length && !peux && D && rouge(D[0].avec) > rouge(D[0].sans)
          ? 'En tenant tes enveloppes, tu finirais ' +
            fins(rouge(D[0].avec)) +
            " sous zéro d'ici un an, au lieu de " +
            rouge(D[0].sans) +
            '.'
          : '',
        peux && m.aveugle ? 'Je ne peux pas te dire si ça passe : ' + m.aveugleDit + '.' : ''
      ],
      ops: [],
      suites: [
        peux || !D ? null : ['Est-ce que je peux ?', Object.assign(va({}), {ton: 'peux'})],
        ['Et si je le fais ?', vers(c, 'si', {si: {dits: [d]}})]
      ]
        .concat(
          AUTRES.filter((a) => Math.abs(a.n * PAR_MOIS[a.u] - z.nb) > 0.2 && a.n * PAR_MOIS[a.u] < z.nb)
            .slice(0, 1)
            .map((a) => [maj(a.dit) + ' ?', va(Object.assign({nb: a.n * PAR_MOIS[a.u], dem: null}, a))])
        )
        .concat(
          z.E && z.E[0].t !== 'grp'
            ? [
                [
                  z.E[0].t === 'cat'
                    ? 'Mes dépenses ' +
                      C.sujet(cadre({m: 'depense', ents: z.E}))
                        .trim()
                        .replace(/<[^>]+>/g, '')
                    : 'Mes dépenses là-bas',
                  vers(c, 'depense', {ents: z.E})
                ]
              ]
            : []
        )
        .filter(Boolean),
      n: 1
    };
  };
  const avecRep = (c, z, v) => vers(c, 'repete', {prix: v, rep: z, fois: c.fois || null});
  R.etat = (c) => {
    const b = B(),
      m = M(),
      X = ou(),
      F = X.F,
      ton = c.ton || 'calme',
      base = {ops: [], n: m.ops.length, preuve: X.q ? 'reste' : 'parJour', due: X.q ? F.list : undefined};
    if (ton === 'bilan') {
      const D = m.dettes,
        pr = []
          .concat(...D.list.map((x) => (x.prochaines || []).map((y) => ({d: String(y.date).slice(0, 10), v: b.n(y.montant)}))))
          .sort((x, y) => (x.d < y.d ? -1 : 1))[0];
      return Object.assign(base, {
        gros: F.reste,
        phrase: X.q ? danger(X) : faits(X),
        cles: [
          [m.vieux ? 'Ce que tu avais' : 'Ce que tu as', P(m.solde), m.vieux ? 'le ' + b.fj(m.vuLe) : '', '', 'solde'],
          ['À payer avant la paye', P(F.tot), b.plural(F.list.length, 'paiement')],
          X.q ? ['Il manque', P(X.q.v), '', 'n-alerte', 'reste'] : ['Libre', P(F.reste), b.plural(F.jours, 'jour'), '', 'reste'],
          ['Prochaine paye', P0(m.salaireMois(m.payMois)), (m.payAttendue ? 'attendue depuis le ' : 'vers le ') + b.fj(m.payPrevue)],
          D && D.reste > 0 ? ['Dettes', P(D.reste), pr ? 'prochaine : ' + PX(pr.v) + ', le ' + b.fjs(pr.d) : ''] : null
        ],
        notes: [
          X.q ? vise(X) : maj(danger(X)),
          X.q ? '' : vise(X),
          /etat des lieux/.test(c.s0 || '') ? "Tu parlais de l'état des lieux d'un logement ? Touche la question dessous." : ''
        ],
        suites: suites(c, 'quoi', 'attend', 'bizarre').concat(
          /etat des lieux/.test(c.s0 || '') ? [['Mon dépôt de garantie', C.comprendre('dépôt de garantie', null, {})]] : suites(c, 'moins')
        )
      });
    }
    if (ton === 'rouge') {
      const zero = m.solde < 0;
      return Object.assign(base, {
        gros: m.solde,
        court: zero ? 'oui' : 'non',
        preuve: 'solde',
        phrase:
          (zero
            ? '<b>Oui.</b> ' + (m.vieux ? 'Le ' + b.fj(m.vuLe) + ', tu étais à ' : 'Tu es à ')
            : '<b>Non.</b> ' + (m.vieux ? 'Le ' + b.fj(m.vuLe) + ', tu avais ' : 'Tu as ')) +
          '<b>' +
          P(m.solde) +
          '</b> ' +
          b.surCompte(m) +
          '.' +
          (zero && X.q ? ' ' + X.q.dire(P(X.q.v)) : ''),
        notes: zero
          ? ["Chaque paiement refusé peut coûter des frais : évite la carte tant que ta paye n'est pas là."]
          : [
              X.q
                ? danger(X)
                : F.tot
                  ? 'Mais ' +
                    P(F.tot) +
                    " doivent encore partir : ton argent libre, c'est <b>" +
                    P(F.reste) +
                    '</b>, soit ' +
                    P(F.parJour) +
                    ' par jour.'
                  : 'Rien ne doit partir avant ta paye.',
              X.q ? '' : danger(X)
            ],
        suites: [["Quand j'étais à découvert ?", vers(c, 'decouvert')]].concat(suites(c, 'jour', 'quoi'), [
          ['Mon découvert autorisé', vers(c, 'autorise')]
        ])
      });
    }
    if (ton === 'risque') {
      const A = b.avanceFrais(m),
        W = NEO.vigie().toutes.filter(
          (x) => /^(?:creux|gros|dette|engagement|retard|paye|decouvert|bord)$/.test(x.v.id) && x.niveau !== 'bien'
        );
      return Object.assign(base, {
        gros: X.r == null ? 0 : X.r,
        court: X.q ? 'il manque ' + P(X.q.v) : X.r == null ? '' : b.chances(X.r),
        phrase: (X.q ? '' : "Le vrai risque, c'est de passer sous zéro avant ta paye. ") + danger(X),
        notes: [
          A
            ? 'Ce que ça coûte en vrai : <b>' +
              P(A.F.totEvit) +
              '</b> de frais en un an, sur ' +
              b.plural(A.jours.length, 'jour') +
              (A.avance ? '. ' + P0(A.avance) + " d'avance sur ton compte les auraient tous évités." : '.')
            : "Aucun frais d'incident depuis un an.",
          vise(X)
        ],
        vigie: W.slice(0, 4),
        suites: suites(c, 'quoi', 'jour', 'attend')
      });
    }
    const mots = VERDICT[ton],
      v = m.solde < 0 && ton === 'peur' ? 'Oui : ton compte est sous zéro.' : mots[X.niveau],
      ret = enRetard(),
      // plus d'un mois sans frais évitables : une bonne nouvelle, comptée comme le fait le veilleur
      F4 = ton === 'comment' ? window.BUDGET_PLUS4_API.fraisBancaires(m) : null,
      fd = F4 && F4.evit[F4.evit.length - 1],
      fj = fd ? b.diffDays(fd.date, m.connuLe) : 0;
    return Object.assign(base, {
      gros: X.r == null ? 0 : X.r,
      court: min(v),
      phrase: '<b>' + v + '</b> ' + danger(X),
      notes: [
        faits(X),
        vise(X),
        ret.length
          ? b.plural(ret.length, "paiement prévu n'est pas encore passé", 'paiements prévus ne sont pas encore passés') +
            ' : je les ai comptés.'
          : '',
        fj > 35
          ? '<b>' +
            b.plural(fj, 'jour') +
            " sans frais d'incident.</b> Les derniers : " +
            P(fd.montant) +
            ' le ' +
            b.fj(fd.date) +
            '. Tu en as payé ' +
            P(F4.totEvit) +
            ' en 12 mois.'
          : ''
      ],
      suites:
        ton === 'soutien'
          ? suites(c, 'quoi', 'moins').concat([["Quelqu'un pour m'aider", vers(c, 'aidants')]])
          : suites(c, 'quoi', 'jour', 'bizarre', 'attend')
    });
  };
  const min = (v) => v.replace(/[.:].*$/, '').replace(/^./, (x) => x.toLowerCase());

  /* ---------- 4. du bizarre, du louche ---------- */
  const LOUCHES = /^(?:double|inhabituel|nouveau|identifier|hausse|absent|ecart|sansdetail|rejet)$/,
    ALARME = /connexion|fraude|pirat|opposition|suspect|usurp/i;
  R.louche = (c) => {
    const b = B(),
      m = M(),
      W = NEO.vigie(),
      cache = new Set(W.masquees.map((x) => x.id)),
      L = W.toutes
        .filter(
          (x) =>
            x.niveau !== 'bien' &&
            !cache.has(x.id) &&
            (LOUCHES.test(x.v.id) || (x.v.id === 'notes' && ALARME.test(x.titre + ' ' + x.phrase)))
        )
        .sort((x, y) => (y.v.id === 'notes') - (x.v.id === 'notes') || y.score - x.score),
      T = W.tous.filter((x) => x.calme && /^(?:double|inhabituel|nouveau|ecart|rejet)$/.test(x.v.id));
    return {
      gros: L.length,
      court: L.length ? b.plural(L.length, 'chose') + ' à regarder' : 'non, rien',
      phrase: L.length
        ? '<b>' +
          maj(L.length === 1 ? 'une chose' : b.plural(L.length, 'chose')) +
          ' à regarder.</b> ' +
          (L.length > 1
            ? "Aucune ne prouve une fraude : c'est toi qui sais si tu les reconnais."
            : "Ça ne prouve pas une fraude : c'est toi qui sais si tu la reconnais.")
        : "<b>Non, rien de bizarre.</b> J'ai relu tes opérations une par une.",
      vigie: L.slice(0, 6),
      // « Aucun depuis 45 jours » se lit sous le nom du veilleur ; ici, il faut dire de quoi on parle
      notes: L.length
        ? []
        : T.slice(0, 4).map((x) =>
            TX(
              String(x.calme)
                .replace(/<[^>]+>/g, '')
                .replace(/^Aucun depuis/, 'Aucun ' + ({nouveau: 'nouvel abonnement', rejet: 'paiement refusé'}[x.v.id] || '') + ' depuis')
                .replace(/ {2,}/g, ' ')
            )
          ),
      ops: [],
      suites: suites(c, 'vol', 'neuf').concat([['Mes derniers paiements', C.comprendre('mes dernières opérations', null, {})]]),
      n: m.ops.length
    };
  };
  // les règles de la Banque de France, relues le 23 décembre 2026 (pages du 15 septembre 2026)
  const PERTE = 'https://www.service-public.gouv.fr/particuliers/vosdroits/F35460/0_1',
    BDF = 'https://www.banque-france.fr/fr/a-votre-service/particuliers/mieux-connaitre-moyens-paiement/carte-paiement';
  R.vol = (c) => {
    const b = B(),
      m = M(),
      X = NEO.base(m),
      f = c.ents && c.ents.length ? new Set(C.filtrer(c, null)) : null,
      L = X.L.filter(
        (x) => x.v < 0 && x.date >= b.addDays(m.connuLe, f ? -400 : -45) && (!f || f.has(x)) && !/^(?:frais|cheque)$/.test(x.type)
      )
        .slice()
        .reverse()
        .slice(0, 40),
      pas = (t, d) => '<li><b>' + t + '</b> ' + d + '</li>';
    if (c.perdue) {
      // là où elle a servi en dernier : c'est ton relevé qui s'en souvient
      // un endroit où la carte est vraiment sortie de ta poche : ni un abonnement, ni un achat sur un site
      const place = (x) =>
          x.ville ||
          (b.groupOf(x.cat).nom !== 'Charges fixes' &&
            !/en ligne|jeux vid|abonnement/i.test(x.cat) &&
            !/payplug|paypal|stripe|apple|google|playstation|steam|amazon/i.test(x.o.libelle)),
        K = X.L.filter((x) => x.v < 0 && x.type === 'carte' && !x.enLigne && !x.o.dictee && x.cle && place(x))
          .slice(-40)
          .reverse(),
        le = (d) => 'le ' + b.fj(d),
        lieu = (x) => {
          const n = String(x.nom).split(/\s+[—–]\s+/)[0];
          return e(n) + (x.ville && !NEO.plat(n).includes(NEO.plat(x.ville)) ? ' (' + e(x.ville) + ')' : '');
        },
        D = K.filter((x, i) => K.findIndex((y) => y.cle === x.cle && y.date === x.date) === i).slice(0, 3);
      return {
        gros: null,
        court: 'la chercher, puis opposition',
        phrase:
          '<b>Refais ton chemin, vite.</b> ' +
          (D[0] ? 'Elle a servi pour la dernière fois chez ' + lieu(D[0]) + ', ' + le(D[0].date) + '. ' : '') +
          'Pas là ? <b>Opposition</b>, sans attendre demain.',
        html:
          OPPOSITION +
          '<ol class="et-pas">' +
          (D.length > 1
            ? pas('Appelle là où elle a servi.', D.map((x) => lieu(x) + ', ' + le(x.date) + ', ' + P(-x.v)).join(' ; ') + '.')
            : '') +
          pas(
            'Pas trouvée ? Opposition.',
            "Dans l'appli de ta banque, ou par téléphone : 24 h sur 24, 0,35 € la minute. C'est définitif : une carte retrouvée après ne remarche plus."
          ) +
          pas(
            'Regarde tes paiements.',
            "Ce qui part avant ton opposition peut te coûter jusqu'à 50 €. Un paiement qui n'est pas à toi se conteste pendant 13 mois."
          ) +
          '</ol>',
        notes: [
          m.vieux
            ? maj(m.muet) + ' : elle a pu servir depuis.'
            : 'Un paiement de ce matin ou de cette nuit peut ne pas être encore arrivé ici.'
        ],
        act: ['Lire la règle officielle', 'g-source', ' data-u="' + PERTE + '"'],
        ops: K,
        opsVu: 6,
        suites: suites(c, 'bizarre'),
        n: 0,
        source: 'Règles : service-public.gouv.fr (fiche du 6 février 2025) et economie.gouv.fr (13 juin 2025), relues le 23 décembre 2026.'
      };
    }
    return {
      gros: null,
      court: 'opposition tout de suite',
      phrase: c.inconnu
        ? '<b>Cherche-le dans la liste, juste en dessous.</b> Si tu ne le reconnais toujours pas : opposition tout de suite, puis tu contestes.'
        : "<b>Fais opposition tout de suite</b>, avant de chercher à comprendre. C'est gratuit.",
      html:
        OPPOSITION +
        '<ol class="et-pas">' +
        pas(
          'Opposition, maintenant.',
          "Dans l'appli de ta banque, ou par téléphone : 24 h sur 24, 7 jours sur 7, 0,35 € la minute. Ce qui part avant peut te coûter jusqu'à 50 €."
        ) +
        pas(
          'Écris-le à ta banque.',
          "Par la messagerie de l'appli : la liste des paiements que tu n'as pas faits, avec leur date et leur montant."
        ) +
        pas(
          'Elle te rembourse.',
          "Tu as 13 mois pour contester un paiement par carte que tu n'as pas autorisé (70 jours s'il a été fait hors d'Europe)."
        ) +
        pas(
          "C'est un prélèvement ?",
          "8 semaines pour te faire rembourser sans avoir à te justifier, 13 mois si tu ne l'as jamais autorisé."
        ) +
        pas('Carte volée ?', 'Porte plainte aussi : la banque peut te demander le récépissé.') +
        '</ol>',
      act: ['Lire la règle officielle', 'g-source', ' data-u="' + BDF + '"'],
      ops: L,
      opsVu: 10,
      suites: suites(c, 'bizarre').concat([['Mes prélèvements', vers(c, 'ceci', {prel: true})]]),
      n: 0,
      source: 'Règles : Banque de France, pages du 15 septembre 2026, relues le 23 décembre 2026.'
    };
  };

  /* ---------- 5. « c'est quoi ce truc de tant d'euros ? » : une opération, une somme prévue ou un chiffre de la page ---------- */
  const mini = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  // pile ce chiffre, puis l'arrondi, puis les euros sans les centimes : on dit « les 20 euros » pour 20,45 €
  const pres = (x, v, entier) => {
    if (x == null || !isFinite(x)) return 9;
    const y = Math.abs(x);
    return Math.abs(y - v) < 0.005 ? 0 : entier && Math.round(y) === v ? 1 : entier && v > 9 && Math.trunc(y) === v ? 2 : 9;
  };
  // ce que disent les autres écrans : le bout du chemin, le point le plus bas, tes abonnements, tes dettes, tes pistes
  function ailleurs() {
    const b = B(),
      m = M(),
      L = [],
      essai = (f) => {
        try {
          f();
        } catch (x) {
          // un écran qui ne sait pas encore ce chiffre n'empêche pas les autres
        }
      },
      dit = (q) => C.repondre(C.comprendre(q, null, {tel: 1})),
      sur = (p) => (p > 0 && p < 1 ? ". Ce n'est pas sûr : " + NEO.tresor.chances(p) : '');
    essai(() =>
      NEO.contrats
        .liste()
        .filter((x) => x.mensuel)
        .forEach((x) =>
          L.push([
            x.montant,
            "c'est ce que te coûte « " +
              e(x.nom) +
              ' » chaque mois' +
              (x.dates && x.dates[0] && x.des ? ', à partir du ' + b.fj(x.dates[0].date) : ''),
            ''
          ])
        )
    );
    essai(() => {
      const [t, h] = NEO.futurs.liste(),
        x = NEO.futurs.calcul(t),
        an = x.mois[x.mois.length - 1].slice(0, 4);
      L.push([x.fin, "c'est ce que tu aurais fin " + an + ' si ' + mini(t.nom), '']);
      if (h) L.push([NEO.futurs.calcul(h).fin, "c'est ce que tu aurais fin " + an + ' si ' + mini(h.nom), '']);
      const k = NEO.creux.phrase(t).C;
      if (k && k.m)
        L.push([
          k.v,
          "c'est ton point le plus bas, fin " +
            b.fml(k.m) +
            ', même en tenant tes enveloppes' +
            (k.plus ? '. Avec ' + P0(k.plus) + ' de plus par mois, plus aucun mois ne finirait sous zéro' : ''),
          'creux'
        ]);
    });
    essai(() => {
      const r = dit('mes abonnements');
      L.push([r.gros, "c'est ce que te coûtent tes abonnements et prélèvements réguliers, par mois", '']);
      L.push([r.gros * 12, "c'est ce que te coûtent tes abonnements et prélèvements réguliers, par an", '']);
    });
    essai(() =>
      m.dettes.list.forEach((d) => {
        L.push([d.reste, "c'est ce que tu dois encore à " + e(C.aLui(d.nom).replace(/^à /, '')), 'dettes']);
        (d.prochaines || [])
          .slice(0, 4)
          .forEach((y) => L.push([b.n(y.montant), "c'est ce que tu dois rendre " + e(C.aLui(d.nom)) + ' le ' + b.fj(y.date), 'dettes']));
      })
    );
    essai(() => {
      const r = dit('toutes les pistes'),
        K = window.PISTES.liste(m).filter((p) => p.active && !p.inconnu);
      L.push([r.gros, "c'est ce que tes pistes peuvent te rapporter d'ici un an, chacune comptée selon ses chances", 'pistes']);
      L.push([b.sum(K, (p) => p.gain), "c'est ce que rapporteraient tes pistes en un an, si tout marchait", 'pistes']);
      K.forEach((p) => {
        const x = {piste: p.id};
        (p.voies || []).forEach((y) =>
          L.push([
            b.n(y.gain_mois),
            "c'est ce que tu toucherais de plus par mois avec « " + e(p.nom) + ' », ' + e(mini(y.nom)) + sur(y.certitude),
            x
          ])
        );
        if (p.mois) L.push([p.mois, "c'est ce que « " + e(p.nom) + ' » peut te rapporter par mois' + sur(p.cert), x]);
        L.push([p.gain, "c'est ce que « " + e(p.nom) + " » peut te rapporter d'ici un an" + sur(p.cert), x]);
      });
    });
    return L;
  }
  function chiffres(v, entier) {
    const b = B(),
      m = M(),
      X = ou(),
      F = X.F,
      A = m.audit,
      env = (F.scen || []).find((s) => s.id === 'env'),
      L = [
        [
          m.solde,
          "c'est ton solde, ce que tu as sur ton compte une fois comptés les paiements que ta banque n'a pas encore retirés",
          'solde'
        ],
        A && A.banque != null
          ? [A.banque, "c'est le solde donné par ta banque" + (A.date ? ' le ' + b.fj(String(A.date).slice(0, 10)) : ''), 'banque']
          : null,
        A && A.explique && A.ecart > 0.5 ? [A.ecart, "c'est ce que tu as déjà payé et que ta banque n'a pas encore retiré", 'route'] : null,
        F.reste >= 0
          ? [F.reste, "c'est ton argent libre, ce qu'il te reste jusqu'à ta paye une fois payé tout ce qui doit tomber", 'reste']
          : [F.reste, "c'est ce qui va te manquer avant ta paye", 'reste'],
        [F.parJour, "c'est ce que tu peux dépenser par jour jusqu'à ta paye", 'parJour'],
        [F.tot, "c'est tout ce qui doit encore partir avant ta paye, en " + b.plural(F.list.length, 'paiement'), 'promis'],
        X.calme != null ? [X.calme, "c'est ce qu'il faut viser par jour pour être tranquille, imprévus compris", 'scen'] : null,
        [X.hab.parJour, "c'est ce que tu dépenses par jour d'habitude", 'scen'],
        env ? [env.parJour, "c'est ce que tes enveloppes te laissent par jour jusqu'à ta paye", 'scen'] : null
      ]
        .concat((F.scen || []).map((s) => [s.soldePaye, "c'est ce que tu aurais la veille de ta paye, " + s.nom, 'scen']))
        .concat([
          [m.dettes.reste, "c'est tout ce que tu dois encore à tes proches", 'dettes'],
          [m.salaireMois(m.payMois), "c'est ta prochaine paye, telle que je l'attends", ''],
          m.plan ? [m.plan.env, "c'est le total de tes enveloppes de vie courante, par mois", ''] : null,
          m.proj ? [m.proj.reel, "c'est ce que tu dépenses par mois pour vivre, mesuré sur tes 90 derniers jours", ''] : null
        ]),
      trie = (Y) =>
        Y.filter(Boolean)
          .map((x) => [x[0], x[1], x[2], pres(x[0], v, entier)])
          .filter((x) => x[3] < 9)
          .sort((x, y) => x[3] - y[3]),
      ici = trie(L);
    // le premier écran d'abord : les autres ne se calculent que si le chiffre n'y est pas pile
    return ici.length && !ici[0][3] ? ici : trie(L.concat(ailleurs()));
  }
  R.ceci = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      X = NEO.base(m);
    if (c.prix == null) {
      const L = X.L.filter((x) => x.v < 0 && (c.prel ? x.type === 'prelevement' : true) && x.date >= b.addDays(m.connuLe, -62))
        .slice()
        .reverse();
      const d = L[0];
      return {
        gros: d ? -d.v : 0,
        phrase: d
          ? 'Le dernier ' +
            (c.prel ? 'prélèvement' : 'paiement') +
            ' : <b>' +
            P(-d.v) +
            '</b>, ' +
            e(d.nom) +
            ', le ' +
            b.fj(d.date) +
            ". Si tu parles d'un autre, touche-le dans la liste ou donne-moi son montant."
          : 'Je ne vois aucun ' + (c.prel ? 'prélèvement' : 'paiement') + ' depuis deux mois.',
        ops: L,
        opsVu: 10,
        suites: suites(c, 'vol', 'bizarre'),
        n: L.length
      };
    }
    const v = c.prix,
      entier = Math.abs(v - Math.round(v)) < 0.001,
      nomme = (c.ents || []).length > 0,
      XL = nomme ? C.filtrer(Object.assign({}, c, {mots: []}), C.toutPer()) : X.L,
      lim = nomme ? '' : b.addDays(m.connuLe, -400),
      vaut = (x) => Math.abs(Math.abs(x) - v) < 0.005,
      juste = XL.filter((x) => x.date >= lim && vaut(x.v))
        .slice()
        .reverse(),
      // « le truc de 40 euros » peut valoir quelques centimes de plus : une somme ronde cherche aussi ses voisines, la plus récente d'abord
      ronds = entier ? XL.filter((x) => x.date >= lim && !vaut(x.v) && Math.abs(Math.abs(x.v) - v) < 1).reverse() : [],
      vieux = b.addDays(m.connuLe, -62),
      L =
        ronds.length && ronds[0].date >= vieux && !(juste.length && juste[0].date >= vieux)
          ? ronds.concat(juste)
          : juste.length
            ? juste
            : ronds,
      K = chiffres(v, entier).filter((x) => !c.parjour || / par jour/.test(x[1])),
      Z = [];
    for (let i = T.auj + 1; i < Math.min(T.N, T.auj + 400) && Z.length < 12; i++)
      (T.obl[i] || []).forEach((o) => {
        if (o.type !== 'paye' && vaut(o.montant)) Z.push(Object.assign({}, o, {date: T.date(i)}));
      });
    // la page montre ce chiffre : c'est lui qu'on demande, sauf si la question parle d'un paiement,
    // ou si un paiement récent vaut pile cette somme et que la page ne fait que s'en approcher
    const mieux = K.length && K[0][3] && juste.length && juste[0].date >= vieux,
      piste = K.length && K[0][2] && K[0][2].piste ? window.PISTES.trouver(m, K[0][2].piste) : null;
    if (K.length && !(c.chose && L.length) && !mieux)
      return {
        gros: v,
        court: P(K[0][0]),
        phrase: '<b>' + P(K[0][0]) + '</b> : ' + K[0][1] + '.',
        notes: [
          // le même chiffre dit parfois deux choses
          K[1] && K[1][3] === K[0][3] && K[1][1] !== K[0][1] && !piste ? 'Aussi : ' + K[1][1] + '.' : '',
          piste && piste.doute ? '<b>Rien de sûr encore.</b> ' + TX(piste.doute) : '',
          // une somme par jour s'explique par celle du haut, pas par de vieux paiements du même montant
          c.parjour && m.fdm.parJour > K[0][0] + 0.5 ? 'À ' + P(m.fdm.parJour) + ' par jour, tu finirais juste à zéro.' : '',
          L.length && !c.parjour
            ? (L.length > 1 ? b.plural(L.length, 'opération') + ' ont aussi ce montant' : 'Une opération a aussi ce montant') +
              ' : ' +
              (L.length > 1 ? 'les voici.' : 'la voici.')
            : ''
        ],
        preuve: typeof K[0][2] === 'string' && !/^(?:creux|route|pistes|)$/.test(K[0][2]) ? K[0][2] : undefined,
        act: piste ? ['Ouvrir la fiche', 'fp-fiche', ' data-id="' + e(piste.id) + '"'] : undefined,
        ops: c.parjour ? [] : L,
        suites: (K[0][2] === 'creux'
          ? [['Tes fins de mois les plus basses', C.comprendre('ma fin de mois la plus basse', null, {tel: 1})]]
          : K[0][2] === 'route'
            ? [['Les paiements en attente', C.comprendre("qu'est-ce qui n'est pas encore débité ?", null, {tel: 1})]]
            : K[0][2] === 'pistes' || piste
              ? [['Toutes les pistes', C.comprendre('toutes les pistes', null, {tel: 1})]]
              : []
        )
          .filter((y) => y[1])
          .concat(suites(c, 'jour', 'bilan')),
        n: m.ops.length
      };
    if (L.length) {
      const d = L[0],
        inc = d.cat === 'À identifier' || d.type === 'sans',
        meme = L.filter((x) => x.cle && x.cle === d.cle).length;
      return {
        gros: v,
        phrase:
          (vaut(d.v) ? '<b>' + P(v) : 'Sans doute <b>' + P(Math.abs(d.v))) +
          '</b>, le ' +
          b.fj(d.date) +
          (d.date.slice(0, 4) !== m.today.slice(0, 4) ? ' ' + d.date.slice(0, 4) : '') +
          ' : ' +
          (inc
            ? "je ne sais pas encore ce que c'est" +
              (d.type === 'sans' || !d.nom
                ? ''
                : (d.o.src === 'h' ? '. Sur ton relevé : « ' : ". Tout ce que j'en sais : « ") + e(d.nom) + ' »')
            : e(d.nom)) +
          (d.ville && !NEO.plat(d.nom || '').includes(NEO.plat(d.ville).replace(/^(?:les?|la) /, '')) ? ', ' + e(aVille(d.ville)) : '') +
          (inc ? '' : ' (' + e(d.cat) + ')') +
          '.',
        notes: [
          d.o && d.o.note ? TX(d.o.note) : '',
          d.o && d.o.precision && d.o.precision !== d.nom && !NEO.plat(d.o.note || '').includes(NEO.plat(d.o.precision))
            ? TX(d.o.precision)
            : '',
          inc ? "Touche la ligne pour me dire ce que c'était : je le retiens pour les prochaines fois." : '',
          !vaut(d.v)
            ? L.length > 1
              ? 'Les autres sommes proches de ' + P0(v) + ' sont dans la liste.'
              : ''
            : L.length > 1
              ? meme > 1
                ? 'Ce montant revient ' + meme + ' fois en 13 mois chez le même marchand.'
                : 'Ce montant apparaît ' + L.length + ' fois en 13 mois.'
              : '',
          Z[0] ? 'La prochaine fois : ' + e(sansPar(Z[0].label)) + ', le ' + b.fj(Z[0].date) + '.' : ''
        ],
        ops: L,
        suites: [!inc && d.cle ? ["Tout ce que j'ai payé là", cadreDe(c, d)] : null, SUITE.vol(c), SUITE.bizarre(c)].filter(Boolean),
        n: L.length
      };
    }
    if (Z.length)
      return {
        gros: v,
        phrase: '<b>' + P(v) + '</b> : ' + e(sansPar(Z[0].label)) + ', prévu le ' + b.fj(Z[0].date) + ". Ce n'est pas encore passé.",
        ops: [],
        due: Z.slice(0, 6),
        suites: suites(c, 'attend', 'jour'),
        n: 0,
        prevu: true
      };
    const pres = X.L.filter((x) => x.date >= lim && Math.abs(Math.abs(x.v) - v) <= Math.max(0.6, v * 0.03))
      .slice()
      .sort((x, y) => Math.abs(Math.abs(x.v) - v) - Math.abs(Math.abs(y.v) - v) || (x.date < y.date ? 1 : -1));
    return {
      gros: v,
      phrase: 'Aucune opération de <b>' + P(v) + '</b> depuis 13 mois' + (pres.length ? '. Les plus proches sont juste en dessous.' : '.'),
      notes: [
        m.lues.reste.length
          ? 'Des sommes lues dans ton solde attendent encore leur détail : elle en fait peut-être partie.'
          : 'Un paiement par carte met un jour ou deux à arriver sur ton compte.'
      ],
      ops: pres.slice(0, 6),
      suites: suites(c, 'vol', 'bizarre'),
      n: X.L.length
    };
  };
  R.objet = (c) => {
    const b = B(),
      m = M(),
      K = c.contrat && C.REP.contrats(c.contrat);
    if (c.banque)
      return {
        gros: null,
        court: 'ta banque',
        phrase:
          "<b>C'est ta banque.</b> " +
          (b.BANQ && b.BANQ.etat && b.BANQ.etat.etat === 'ok'
            ? 'Je lis ton compte chaque jour'
            : "Je lis les mails qu'elle t'envoie chaque matin") +
          '. Je ne peux ni payer, ni virer, ni retirer.',
        notes: [m.vuLe ? "Les dernières nouvelles que j'en ai : le " + b.fj(m.vuLe) + '.' : ''],
        ops: [],
        suites: [
          ['Mes frais de banque', vers(c, 'frais')],
          ['Mon solde', vers(c, 'solde')]
        ],
        leger: 1,
        n: 0
      };
    if (c.rib)
      return {
        gros: null,
        court: 'dans ton appli',
        phrase: "<b>Je ne l'ai pas.</b> Il se trouve dans l'appli de ta banque, sur la page de ton compte.",
        notes: [
          "Ton RIB, c'est l'adresse de ton compte : tu le donnes pour recevoir ta paye ou pour autoriser un prélèvement. Il ne montre pas ce qu'il y a dessus."
        ],
        ops: [],
        suites: suites(c, 'bilan', 'vol'),
        leger: 1,
        n: 0
      };
    if (c.absent)
      return {
        gros: null,
        court: 'rien à ce nom',
        phrase: 'Aucun paiement au nom de « <b>' + e(c.absent) + '</b> » sur ton compte depuis ' + b.fml(m.months[0]) + '.',
        notes: ["Si tu viens de le voir sur ton relevé, la ligne n'est pas encore arrivée chez moi."],
        ops: [],
        suites: [
          ["J'ai un paiement que je ne connais pas", vers(c, 'vol', {inconnu: true, ents: []})],
          ['Mes dernières opérations', vers(c, 'dernier')]
        ],
        leger: 1,
        n: 0
      };
    if (!c.ents.length) return Object.assign(K || {phrase: ''}, {nom: undefined});
    const g = c.ents[0].g,
      L = g.L.filter((x) => x.v < 0)
        .slice()
        .reverse(),
      d = L[0] || g.L[g.L.length - 1],
      cat = d.cat,
      // une station vend aussi du tabac : dire tout ce qui y passe, le plus fréquent d'abord
      parCat = L.reduce((o, x) => ((o[x.cat] = (o[x.cat] || 0) + 1), o), {}),
      Q = Object.keys(parCat)
        .filter((x) => x !== 'À identifier')
        .sort((x, y) => parCat[y] - parCat[x]),
      an = (x) => b.fj(x.date) + (x.date.slice(0, 4) !== m.today.slice(0, 4) ? ' ' + x.date.slice(0, 4) : ''),
      inc = cat === 'À identifier',
      A = window.BUDGET_PLUS4_API.abonnements(m),
      suit = (x) => (x.ops || []).some((o) => g.L.some((y) => y.o === o || y.id === o.id)),
      actif = A.actifs.find(suit),
      fini = !actif && A.arretes.find(suit),
      annuel = !actif && A.annuels.find(suit),
      // ce que ton agent a noté sur ce nom
      sait = (m.D.connaissances || []).find((x) => {
        try {
          return x.motif && new RegExp(x.motif, 'i').test(d.o.libelle);
        } catch (e) {
          return false;
        }
      }),
      nom = e(g.nom),
      brut = L.find((x) => x.o.src === 'h');
    return {
      gros: g.dep,
      court: inc ? 'à identifier' : b.min1(cat),
      phrase:
        (inc
          ? '<b>' + nom + "</b> : je ne sais pas encore ce que c'est."
          : actif
            ? '<b>' + nom + "</b>, c'est un paiement qui revient : " + e(b.min1(actif.nom)) + ', <b>' + P(actif.montant) + '</b> par mois.'
            : '<b>' +
              nom +
              "</b>, je l'ai rangé en " +
              (Q.length > 1
                ? b.etListe(Q.slice(0, 3).map((x) => '<b>' + e(b.min1(x)) + '</b> (' + b.plural(parCat[x], 'fois', 'fois') + ')'))
                : '<b>' + e(b.min1(Q[0] || cat)) + '</b>') +
              '.') +
        ' ' +
        (L.length === 1
          ? 'Un seul paiement : ' + P(-d.v) + ', le ' + an(d) + (d.ville ? ', ' + e(aVille(d.ville)) : '') + '.'
          : b.plural(L.length, 'paiement') +
            ' depuis ' +
            b.fml(L[L.length - 1].date.slice(0, 7)) +
            ', ' +
            P(g.dep) +
            ' en tout. Le dernier : ' +
            P(-d.v) +
            ', le ' +
            an(d) +
            (d.ville ? ', ' + e(aVille(d.ville)) : '') +
            '.'),
      notes: [
        d.o.note ? TX(d.o.note) : sait && sait.explication ? TX(sait.explication) : '',
        fini && b.diffDays(d.date, m.connuLe) > 40 ? 'Il ne passe plus depuis le ' + an(d) + '.' : '',
        // le libellé brut de la banque, tel qu'il est imprimé sur le relevé : celui que tu cherches des yeux
        brut && NEO.plat(brut.o.libelle) !== NEO.plat(g.nom) ? "Sur ton relevé, ça s'écrit « " + e(brut.o.libelle) + ' ».' : '',
        inc ? "Touche la ligne pour me dire ce que c'est : je le retiens." : 'Mal rangé ? Touche une ligne pour changer.'
      ],
      ops: L,
      opsVu: 6,
      suites: [
        ["Tout ce que j'ai payé là", vers(c, 'depense', {ents: c.ents, per: [C.toutPer()]})],
        SUITE.vol(c),
        annuel || actif || fini ? ['Tous mes abonnements', vers(c, 'abos')] : null
      ].filter(Boolean),
      n: g.L.length
    };
  };
  const aVille = (v) => (window.HORIZON && window.HORIZON.aVille ? window.HORIZON.aVille(v) : 'à ' + v),
    sansPar = (t) => String(t || '').replace(/\s*\([^)]*\)/g, ''),
    court = (t) => sansPar(t).split(/\s+·\s+/)[0];
  const cadreDe = (c, x) => {
    const g = NEO.base(M()).marchands[x.cle];
    return g ? vers(c, 'depense', {ents: [{t: 'march', v: [x.cle], g}], per: [C.toutPer()]}) : null;
  };

  /* ---------- 6. quoi de neuf ---------- */
  R.neuf = (c) => {
    const b = B(),
      m = M(),
      V = NEO.visite,
      D = V ? V.etat() : null,
      X = NEO.base(m),
      fil = window.FIL ? FIL.liste(m).filter((x) => x.avis !== 'non' && x.date >= b.addDays(m.today, -4) && x.date <= m.today) : [],
      // premier passage sur cet appareil : rien à comparer, mais la semaine à montrer
      ops = D
        ? D.neuves.map((o) => X.L.find((x) => x.o === o)).filter(Boolean)
        : X.L.filter((x) => x.date >= b.addDays(m.connuLe, -6)).reverse(),
      q = D && V.quand(D.R.at),
      der = X.L[X.L.length - 1],
      out = D ? D.alertes.filter((x) => x.niveau !== 'bien') : [],
      bouts = D
        ? [
            ops.length ? b.plural(ops.length, 'nouvelle opération', 'nouvelles opérations') : '',
            D.reglees.length ? b.plural(D.reglees.length, 'alerte réglée', 'alertes réglées') : '',
            out.length ? b.plural(out.length, 'nouvelle alerte', 'nouvelles alertes') : '',
            D.veille.length ? b.plural(D.veille.length, 'nouvelle piste', 'nouvelles pistes') : '',
            D.bilans.length ? b.plural(D.bilans.length, 'nouveau bilan', 'nouveaux bilans') : ''
          ].filter(Boolean)
        : [];
    return {
      gros: D ? D.n : 0,
      court: !D ? 'première visite ici' : bouts.length ? bouts[0] : 'rien de nouveau',
      phrase: !D
        ? "<b>Première visite sur cet appareil</b> : je n'ai rien d'avant à comparer. " +
          (ops.length ? 'Voici ta dernière semaine, ' + b.plural(ops.length, 'opération') + '.' : 'Aucune opération depuis une semaine.')
        : bouts.length
          ? 'Depuis ' +
            (q.n <= 0 ? 'ta visite de ' + q.h : q.n === 1 ? 'hier à ' + q.h : 'le ' + b.fj(q.j)) +
            ' : <b>' +
            B().etListe(bouts) +
            '</b>.'
          : '<b>Rien de nouveau sur ton compte</b>' +
            (q ? ' depuis ' + (q.n <= 0 ? 'ta visite de ' + q.h : q.n === 1 ? 'hier' : 'le ' + b.fj(q.j)) : ' depuis ta dernière visite') +
            '.',
      notes: [
        D && D.jours > 0 ? TX(String(V.phrase(D)[0]).replace(/<[^>]+>/g, '')) : '',
        !ops.length && der ? 'Dernière opération : ' + e(der.nom) + ', ' + P(der.v) + ', le ' + b.fj(der.date) + '.' : '',
        fil.length ? 'Dehors : <b>' + TX(fil[0].titre) + '</b>' + (fil[0].effet && fil[0].effet.t ? '. ' + TX(fil[0].effet.t) : '.') : ''
      ],
      vigie: out.slice(0, 3),
      ops,
      suites: [['Les nouvelles du dehors', vers(c, 'nouvelles')]].concat(suites(c, 'bizarre', 'attend', 'quoi')),
      act: D && NEO.ACTES.visite ? ['Tout ce qui a changé', 'visite'] : undefined,
      n: m.ops.length
    };
  };

  /* ---------- 7. je fais quoi ? trois gestes, dans l'ordre ---------- */
  function gestes() {
    const b = B(),
      m = M(),
      X = ou(),
      L = [],
      J = (d) => b.diffDays(m.today, d);
    // d'abord ce qui empêche de passer sous zéro
    if (X.q && !m.payJour && !m.aveugle) {
      const y = X.F.list.filter((x) => x.e).sort((p, q) => (q.type === 'dette') - (p.type === 'dette') || q.montant - p.montant)[0];
      L.push({
        t: y ? 'Demande un délai pour « ' + court(y.label) + ' »' : 'Garde ta carte au chaud',
        d: y ? P(y.montant) : P(X.q.v),
        s:
          'Il manque ' +
          b.eur(X.q.v) +
          ' ' +
          m.payDici +
          (y ? (y.retard ? '. Cette somme peut partir à tout moment.' : '. Cette somme part le ' + b.fj(y.date) + '.') : ''),
        act: 'demander',
        data: ' data-q="ce qui doit tomber avant la paye"'
      });
    } else if (X.niveau)
      L.push({
        t: m.payJour
          ? 'Ne dépense rien avant de voir ta paye'
          : 'Reste sous ' + b.eur(X.calme != null ? X.calme : X.F.parJour) + ' par jour',
        d: m.payJour ? '' : "jusqu'au " + b.fjs(b.addDays(m.payTient, -1)),
        s: m.payJour ? 'Elle ' + m.payDit : 'Tu dépenses ' + b.eur(X.hab.parJour) + " par jour d'habitude. " + maj(b.risqueDit(m, X.r)),
        act: 'demander',
        data: ' data-q="combien par jour"'
      });
    // ensuite ce qui a une date : une étape de piste, une action promise
    const A = PT() ? PT().attaque(m, 45) : null,
      E = A ? [].concat(...A.R.map((x) => x.L)) : [],
      vues = new Set();
    E.forEach((x) => {
      if (vues.has(x.p.id) || vues.size > 2) return;
      vues.add(x.p.id);
      const lim = NEO.tresor.limiteDe(x.p);
      L.push({
        t: x.s.t,
        d: x.p.inconnu ? NEO.tresor.TEMPS(x.min) : P0(x.p.gain),
        s: x.p.nom + ', ' + NEO.tresor.TEMPS(x.min) + (lim ? ", jusqu'au " + b.fj(lim) : ''),
        lim,
        gain: x.p.attendu || 0,
        act: 'fp-fiche',
        data: ' data-id="' + e(x.p.id) + '"'
      });
    });
    const act = (m.D.actions || [])
      .filter((x) => !x.fait && x.echeance && J(String(x.echeance).slice(0, 10)) <= 14)
      .sort((x, y) => (x.echeance < y.echeance ? -1 : 1));
    return {X, L, act};
  }
  // « finir le mois » : quand ta paye tombe avant le dernier jour, la fin du mois se joue après elle
  const finMois = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      z = m.cur + '-' + String(b.dim(m.cur)).padStart(2, '0');
    if (!/ mois /.test(C.norm((c && c.q) || '')) || m.aveugle || m.payJour || m.payDate > z) return '';
    const i = T.idx(z),
      hi = T.A[i],
      lo = T.Bas[i],
      al = allures(hi, lo);
    return (
      'Et après ta paye : fin ' +
      b.fml(m.cur).split(' ')[0] +
      ', ' +
      (al.oui || al.si ? 'tu devrais avoir ' + entre(lo, hi) + ' sur ton compte.' : 'il te manquerait ' + entre(-hi, -lo) + '.')
    );
  };
  /* « il me manque combien ? » : ce qui manque pour payer ce qui est prévu, puis ce qui manquerait à ton rythme habituel */
  R.manque = (c) => {
    const b = B(),
      m = M(),
      X = ou(),
      F = X.F,
      fin = X.hab.soldePaye,
      trou = !X.q && fin < -0.5,
      pj = seul(F) ? P(F.reste) + " aujourd'hui" : P(F.parJour) + ' par jour';
    return {
      gros: X.q ? X.q.v : trou ? -fin : 0,
      court: X.q ? undefined : trou ? P0(-fin) + ' à ton rythme' : 'rien',
      phrase: X.q
        ? X.q.dire('<b>' + P(X.q.v) + '</b>')
        : trou
          ? '<b>Rien, si tu restes sous ' +
            pj +
            '.</b> À ton rythme habituel (' +
            P(X.hab.parJour) +
            ' par jour), il te manquerait <b>' +
            P(-fin) +
            '</b> la veille de ta paye.'
          : '<b>Il ne te manque rien.</b> ' +
            faits(X) +
            (seul(F) ? '' : " À ton rythme habituel, il t'en resterait encore " + P(fin) + ' la veille de ta paye.'),
      notes: [
        // le montant que tu as dit, en face du mien
        c.dit && Math.abs(c.dit - (X.q ? X.q.v : 0)) >= 1
          ? 'Tu comptes ' +
            PX(c.dit) +
            ' de manque, et moi ' +
            (X.q ? P(X.q.v) : 'aucun') +
            '. Si ton solde ou une dépense me manque, donne-les-moi : je recalcule tout de suite.'
          : '',
        X.q
          ? P(F.tot) +
            (F.list.length > 1 ? ' doivent partir ' : ' doit partir ') +
            (m.payJour ? 'avant ta paye' : m.payDici) +
            ', pour ' +
            P(m.solde) +
            ' ' +
            b.surCompte(m) +
            '.'
          : '',
        vise(X),
        finMois(c)
      ],
      due: X.q ? F.list : undefined,
      ops: [],
      preuve: 'reste',
      suites: suites(c, 'quoi', 'moins', 'attend', 'vol'),
      n: m.ops.length
    };
  };
  R.conseil = (c) => {
    const b = B(),
      m = M(),
      G = gestes(),
      L = G.L.slice(0, 4),
      f = L[0],
      // « comment finir le mois ? » : si rien ne menace, le dire d'abord
      calme = !!c.ton && !G.X.q && !G.X.niveau,
      A = c.ton === 'decouvert' ? b.avanceFrais(m) : null,
      avance =
        A && A.avance
          ? 'Sur un an, une avance de ' +
            P0(A.avance) +
            ' laissée sur ton compte aurait évité les ' +
            P(A.F.totEvit) +
            ' de frais que tu as payés.'
          : '';
    if (!f)
      return {
        gros: 0,
        court: 'rien à faire',
        phrase: '<b>Rien à faire de spécial.</b> ' + danger(G.X),
        ops: [],
        suites: suites(c, 'attend', 'moins').concat([['Gagner plus', vers(c, 'gagner')]]),
        n: m.ops.length
      };
    return {
      gros: L.length,
      court: calme ? 'tu tiens' : String(f.t).replace(/<[^>]+>/g, ''),
      phrase: calme
        ? '<b>Tu tiens déjà.</b> ' + faits(G.X)
        : '<b>' + TX(f.t) + '.</b> ' + TX(String(f.s).replace(/<[^>]+>/g, '')) + (/[.!?]$/.test(f.s) ? '' : '.'),
      html:
        L.length > (calme ? 0 : 1)
          ? '<h3>' +
            (calme ? "Pour être plus à l'aise" : "Ensuite, dans l'ordre") +
            '</h3><div class="n-liste">' +
            L.slice(calme ? 0 : 1)
              .map((x, k) => NEO.ligne(TX(x.t), x.d, {puce: '#f1c45c', sous: TX(x.s), act: x.act, data: x.data}))
              .join('') +
            '</div>'
          : '',
      notes: [
        // deux sommes par jour se croisent dans la page : dire ce qui les sépare
        !G.X.q && G.X.niveau && !m.payJour && G.X.calme != null && G.X.calme < G.X.F.parJour - 0.5
          ? 'À ' + P(G.X.F.parJour) + ' par jour, tu finirais juste à zéro : ' + P(G.X.calme) + ' laisse la place aux imprévus.'
          : '',
        avance,
        c.ton === 'tenir' ? finMois(c) : '',
        G.act.length
          ? 'Et ' +
            b.plural(G.act.length, 'chose déjà promise', 'choses déjà promises') +
            " d'ici deux semaines, la plus proche : " +
            TX(b.min1(NEO.choseCourte(G.act[0].texte)[0])) +
            ' (' +
            (G.act[0].echeance <= m.today ? 'maintenant' : 'le ' + b.fj(String(G.act[0].echeance).slice(0, 10))) +
            ').'
          : ''
      ],
      vigie: undefined,
      ops: [],
      act: ["J'ai 15 minutes, guide-moi", 'g-mission', ' data-n="15"'],
      suites: suites(c, 'moins', 'risque', 'attend').concat([['Gagner plus', vers(c, 'gagner')]]),
      n: m.ops.length
    };
  };

  /* ---------- 8. dépenser moins ---------- */
  const racine = (t) => NEO.plat(t).split(' ')[0];
  function intouchables() {
    const L = (M().profil.intouchables || []).map(racine);
    return (cat) => L.includes(racine(cat)) || cat === B().PERSO.enfant || cat === 'Santé' || /^Virements? à /.test(cat);
  }
  const RYTHME = (cat) => B().parMois90(M(), (o) => o.cat === cat && (o.k === 'depense' || o.k === 'rembachat'));
  const enveloppe = (cat) => {
    const x = (M().D.enveloppes || []).find((y) => y.type === 'variable' && y.categorie === cat);
    return x ? B().n(x.budget) : 0;
  };
  const der90 = () => C.periodes(' les 90 derniers jours ', M(), false).P[0];
  const dePoste = (c, cat, per) => vers(c, 'depense', {ents: [{t: 'cat', v: [cat]}], per: [per || der90()].filter(Boolean)});
  function plusLeger() {
    // payer moins cher la même chose : les pistes qui baissent une facture
    return PT()
      .liste(M())
      .filter((p) => p.active && !p.inconnu && p.gain > 0 && /^(?:telephone|abonnement|voiture|banque|logement)$/.test(p.groupe) && p.mois)
      .sort((x, y) => y.attendu - x.attendu);
  }
  R.moins = (c) => {
    const b = B(),
      m = M(),
      non = intouchables();
    if (c.abos) {
      const A = window.BUDGET_PLUS4_API.abonnements(m),
        // chacun son nom, comme dans « Mes abonnements » : deux prélèvements du même marchand ne se confondent pas
        T = m.rec
          .map((x) => ({nom: x.libelle, cat: x.cat, v: x.montant, an: b.r2(x.montant * 12), par: 'par mois'}))
          .concat(A.annuels.map((x) => ({nom: x.nom, cat: x.cat, v: x.montant, an: x.montant, par: 'par an'}))),
        // une assurance auto est obligatoire, un loyer aussi : on ne les « supprime » pas
        DU = T.filter((x) => /assurance (?:auto|voiture)|loyer/i.test(x.cat + ' ' + x.nom)),
        L = T.filter((x) => !DU.includes(x)).sort((x, y) => y.an - x.an),
        an = b.r2(b.sum(L, (x) => x.an)),
        paye = m.salaireMois(m.payMois);
      return {
        gros: an,
        phrase:
          'Tes ' +
          b.plural(L.length, 'abonnement') +
          ' te coûtent <b>' +
          P0(an) +
          '</b> par an, soit ' +
          P0(an / 12) +
          ' par mois' +
          (paye > 0 ? ' et ' + Math.round((an / 12 / paye) * 100) + ' % de ta paye' : '') +
          '. Je ne sais pas lesquels tu utilises : à toi de voir, du plus cher au moins cher.',
        html:
          '<div class="n-liste">' +
          L.map((x) =>
            NEO.ligne(e(x.nom), P0(x.an), {
              sous: b.eur(x.v) + ' ' + x.par + (non(x.cat) || non(x.nom) ? " · tu m'as dit d'y tenir" : ''),
              act: 'poste',
              data: ' data-c="' + e(x.cat) + '"'
            })
          ).join('') +
          '</div>',
        notes: plusLeger()
          .filter((p) => /^(?:telephone|abonnement)$/.test(p.groupe))
          .slice(0, 2)
          .map((p) => 'Sans rien arrêter : ' + e(p.nom) + ', <b>' + P0(p.gain) + '</b> de moins sur un an.')
          .concat(
            DU.length
              ? [
                  "Pas comptés ici, parce qu'obligatoires : " +
                    b.etListe(DU.map((x) => e(b.min1(x.cat)) + ', ' + P(x.v) + ' ' + x.par)) +
                    '.'
                ]
              : []
          ),
        ops: [],
        suites: [['Tous mes abonnements', vers(c, 'abos')]].concat(suites(c, 'moins')),
        n: m.ops.length
      };
    }
    const x0 = c.ents && c.ents[0],
      chez = x0 && x0.t === 'march' && x0.g ? x0.g : null, // une enseigne : on regarde le poste où elle pèse
      cat = chez ? Object.keys(chez.cats).sort((x, y) => chez.cats[y] - chez.cats[x])[0] : x0 && x0.v && x0.v[0];
    if (cat) {
      const v = RYTHME(cat),
        t = enveloppe(cat),
        d = b.r2(v - t);
      return {
        gros: v,
        phrase:
          maj(e(cat)) +
          ' : <b>' +
          P0(v) +
          '</b> par mois en ce moment' +
          (t
            ? ', pour une enveloppe de ' +
              P0(t) +
              '. ' +
              (d > 0.5 ? 'Y revenir te rend <b>' + P0(d) + '</b> par mois, ' + P0(d * 12) + ' sur un an.' : 'Tu es dedans.')
            : ', sans enveloppe prévue.'),
        jauge: t ? v / t : null,
        notes: [
          chez
            ? (() => {
                const L = chez.L.filter((o) => o.v < 0 && o.date > b.addDays(m.connuLe, -365)),
                  s = b.r2(b.sum(L, (o) => -o.v));
                return L.length
                  ? e(chez.nom) + ' en fait partie : ' + P(s) + ' en un an, en ' + b.plural(L.length, 'fois', 'fois') + '.'
                  : e(chez.nom) + " en fait partie, mais tu n'y as rien payé depuis un an.";
              })()
            : '',
          NEO.etat.outils.tient(cat)
            ? "Tu m'as dit que ça compte pour toi : je ne te pousse pas à couper, je te montre le chiffre."
            : non(cat)
              ? "Ce n'est pas là que je te dirais de couper : je te montre juste le chiffre."
              : '',
          'Mesuré sur tes 90 derniers jours, ramenés à un mois.'
        ],
        ops: [],
        suites: [['Voir ces achats', dePoste(c, cat)]].concat([['Tous mes postes', vers(c, 'moins')]], suites(c, 'quoi')),
        n: m.ops.length
      };
    }
    const cats = Array.from(
        new Set(
          m.ops
            .filter(
              (o) =>
                (o.k === 'depense' || o.k === 'rembachat') &&
                o.date >= b.addDays(m.connuLe, -92) &&
                b.groupOf(o.cat).nom !== 'Charges fixes'
            )
            .map((o) => o.cat)
        )
      ),
      G = cats
        .map((x) => ({cat: x, v: RYTHME(x), t: enveloppe(x), non: non(x)}))
        .map((x) => Object.assign(x, {d: b.r2(x.v - x.t)}))
        .filter((x) => x.d > 1)
        .sort((x, y) => y.d - x.d),
      L = G.filter((x) => !x.non && x.cat !== 'À identifier'),
      reel = m.proj.reel,
      env = m.plan.env,
      ecart = b.r2(reel - env),
      A = b.avanceFrais(m),
      H = plusLeger()[0],
      dit = G.filter((x) => x.non).map((x) => e(b.min1(x.cat))),
      inutile = /inutile|superflu|evitable|sert a rien|gaspill|jette/.test(c.s0 || '');
    return {
      gros: ecart,
      phrase:
        (inutile ? "« Inutile », c'est toi qui décides. " : '') +
        (ecart > 1
          ? 'Tu dépenses <b>' +
            P0(reel) +
            '</b> par mois pour vivre, et tes enveloppes prévoient ' +
            P0(env) +
            ' : <b>' +
            P0(ecart) +
            '</b> de trop.'
          : 'Tu dépenses <b>' + P0(reel) + '</b> par mois pour vivre : tu es déjà dans tes enveloppes (' + P0(env) + ').'),
      graph: L.length ? {t: 'rang', L: L.slice(0, 7).map((x) => ({nom: x.cat, v: x.d, pc: x.d / L[0].d, c: dePoste(c, x.cat)}))} : null,
      notes: [
        L.length
          ? "Chaque barre : ce que tu dépenses par mois au-dessus de l'enveloppe (ou sans enveloppe). Touche-la pour voir les achats."
          : '',
        H
          ? '<b>Sans rien changer à ta vie :</b> ' +
            e(H.nom) +
            ', ' +
            P0(H.gain) +
            ' de moins sur un an, en ' +
            NEO.tresor.TEMPS(H.E.minutes) +
            '.'
          : '',
        A && A.F.totEvit > 0
          ? 'Vraiment perdus : ' +
            P(A.F.totEvit) +
            ' de frais bancaires en un an' +
            (A.avance ? ', évitables avec ' + P0(A.avance) + " d'avance." : '.')
          : '',
        dit.length ? 'Je laisse de côté ' + B().etListe(dit) + " : ce n'est pas là que je te dirai de couper." : ''
      ],
      ops: [],
      suites: [['Quels abonnements arrêter ?', vers(c, 'moins', {abos: true})]].concat(
        [
          ['Mes enveloppes', vers(c, 'enveloppe')],
          ['Payer moins cher', vers(c, 'gagner')]
        ],
        suites(c, 'quoi')
      ),
      n: m.ops.length
    };
  };

  /* ---------- 8 bis. ce qui rentre face à ce qui sort : « pourquoi je suis toujours à sec ? », « est-ce que j'économise ? » ----------
     Un prêt n'est pas un revenu, un virement entre tes comptes n'est ni l'un ni l'autre : c'est ce qui trompe quand on ne regarde que le solde. */
  const flux = (k) => {
      const s = M().stat[k] || {},
        n = (x) => s[x] || 0,
        b = B(),
        o = {
          m: k,
          // une paye arrivée avant son mois compte avec son mois : sinon un mois en a deux, et le suivant aucune
          in: b.r2(b.payesPour(M(), [k]).tot + n('aides') + n('extra')),
          out: b.r2(n('dep') + n('projets') + n('dettes')),
          autres: b.r2(n('epargneIn') - n('epargneOut'))
        };
      o.v = b.r2(o.in - o.out);
      o.proj = b.r2(n('projets'));
      o.noms = [...new Set((s.ops || []).filter((x) => x.k === 'projet').map((x) => b.min1(x.cat)))];
      return o;
    },
    // les mois que ta banque a montrés en entier
    entiers = (n) => {
      const m = M(),
        b = B();
      return m.months.filter((k) => k < m.cur && k + '-' + b.dim(k) <= m.connuLe).slice(-n);
    },
    // entre deux soirs, au centime : la somme des quatre retombe sur la différence des deux soldes
    entreDeux = (a, z) => {
      const b = B(),
        o = {in: 0, out: 0, pret: 0, autres: 0, proj: 0},
        noms = new Set();
      M().ops.forEach((x) => {
        const j = b.compteLe(x);
        if (j <= a || j > z) return;
        if (x.k === 'revenu') o.in += x.montant;
        else if (x.k === 'pret') o.pret += x.montant;
        else if (x.k === 'epargne_in' || x.k === 'epargne_out') o.autres += x.montant;
        else o.out -= x.montant;
        if (x.k === 'projet') {
          o.proj -= x.montant; // compris dans ce qui sort : un voyage ou une voiture, pas la vie de tous les jours
          noms.add(b.min1(x.cat));
        }
      });
      Object.keys(o).forEach((k) => (o[k] = b.r2(o[k])));
      o.v = b.r2(o.in - o.out);
      o.noms = [...noms];
      return o;
    },
    // « en décembre », « en 2026 » : là aussi, chaque paye compte avec son mois
    parPaye = (o, per) => {
      const b = B();
      if (!per.mois) return o;
      const q = b.payesPour(
        M(),
        M().months.filter((k) => k >= per.a.slice(0, 7) && k <= per.b.slice(0, 7))
      );
      o.in = b.r2(o.in + q.plus);
      o.v = b.r2(o.v + q.plus);
      o.dit = q.dit || (q.avance.length ? q.place : '');
      return o;
    },
    // « il manque tant par mois » : dire quand c'est un gros projet qui pèse, et ce que ça donne sans lui
    sansProjet = (L) => {
      const b = B(),
        n = L.length,
        p = b.r2(b.sum(L, (x) => x.proj)),
        v = b.r2((b.sum(L, (x) => x.v) + p) / n);
      if (!(p >= 100)) return '';
      const noms = [...new Set([].concat(...L.map((x) => x.noms)))].slice(0, 2);
      return (
        'Là-dedans, <b>' +
        P(p) +
        '</b> de projets (' +
        noms.map(e).join(', ') +
        ') : sans eux, ' +
        (v < -0.5
          ? 'il manquerait ' + (n > 1 ? P0(-v) + ' par mois' : P(-v))
          : 'il te resterait ' + (n > 1 ? P0(Math.max(0, v)) + ' par mois' : P(Math.max(0, v)))) +
        '.'
      );
    },
    deA = (K) => {
      const b = B(),
        a = b.fml(K[0]),
        z = b.fml(K[K.length - 1]);
      return K[0].slice(0, 4) === K[K.length - 1].slice(0, 4) ? a.replace(/ \d{4}$/, '') + ' à ' + z.replace(/ \d{4}$/, '') : a + ' à ' + z;
    },
    parMois = (c, L, sel) => ({
      t: 'mois',
      signe: 1,
      L: L.map((x) => ({m: x.m, v: x.v, on: x.m === sel, c: C.avec(vers(c, 'bilan'), {per: [C.mPer(x.m)]})}))
    });
  R.sec = (c) => {
    const b = B(),
      m = M(),
      K = entiers(12);
    if (K.length < 3) return C.REP.bilan(vers(c, 'bilan', {per: [C.mPer(m.cur)]}));
    const L = K.map(flux),
      n = L.length,
      ent = b.sum(L, (x) => x.in) / n,
      sor = b.sum(L, (x) => x.out) / n,
      trou = sor - ent,
      autres = b.sum(L, (x) => x.autres) / n,
      parCat = {};
    K.forEach((k) => Object.keys((m.stat[k] || {}).cat || {}).forEach((x) => (parCat[x] = (parCat[x] || 0) + m.stat[k].cat[x])));
    const G = Object.keys(parCat)
        .filter((x) => parCat[x] / n >= 1)
        .sort((x, y) => parCat[y] - parCat[x]),
      A = b.avanceFrais(m),
      paye = m.salaireMois(m.payMois),
      base = m.plan.base.v,
      reel = m.plan.reel,
      zero = window.BUDGET_PLUS4_API && NEO.T.vu != null ? NEO.T : null;
    let j = null;
    if (zero) for (let i = zero.vu; i >= 0 && j == null; i--) if (zero.solde(i) < 0) j = zero.vu - i;
    return {
      gros: b.r2(-trou),
      phrase:
        trou > 5
          ? "Parce qu'il sort plus qu'il ne rentre. Sur " +
            b.plural(n, 'mois', 'mois') +
            ', ' +
            deA(K) +
            ' : <b>' +
            P0(ent) +
            '</b> rentrés par mois, <b>' +
            P0(sor) +
            '</b> sortis. ' +
            (autres >= trou * 0.8
              ? 'Les ' + P0(trou) + ' qui manquaient chaque mois, tu les as pris sur tes autres comptes.'
              : 'Il manquait ' + P0(trou) + ' chaque mois.')
          : "Ce n'est plus vrai : sur " +
            b.plural(n, 'mois', 'mois') +
            ', il rentre <b>' +
            P0(ent) +
            '</b> par mois et il en sort <b>' +
            P0(sor) +
            '</b>.',
      graph: {
        t: 'rang',
        L: G.slice(0, 7).map((x) => ({nom: x, v: b.r2(parCat[x] / n), pc: parCat[x] / parCat[G[0]], c: dePoste(c, x, C.der12(true))}))
      },
      notes: [
        b.payesPour(m, K).dit,
        'Les barres : où il part, par mois, sur ces ' + b.plural(n, 'mois', 'mois') + '.',
        paye > ent + 20 ? 'Ce qui change : ta paye. <b>' + P0(paye) + '</b> par mois, au lieu de ' + P0(ent) + ' rentrés en moyenne.' : '',
        reel > base + 5
          ? 'Ce qui reste à faire : ' +
            (m.plan.rows.length ? "jusqu'en " + b.fml(m.plan.rows[m.plan.rows.length - 1].m) + ', ' : '') +
            'ta vie de tous les jours doit tenir en <b>' +
            P0(base) +
            '</b> par mois. En ce moment, elle en coûte ' +
            P0(reel) +
            '.'
          : '',
        A && A.F.totEvit > 0 && A.avance
          ? P0(A.F.totEvit) + ' de frais bancaires en un an, évitables avec ' + P0(A.avance) + " d'avance."
          : '',
        trou <= 5 && j > 0 ? 'Ton dernier soir sous zéro remonte à ' + b.plural(j, 'jour') + '.' : ''
      ],
      ops: [],
      suites: suites(c, 'moins').concat([
        ['Gagner plus', vers(c, 'gagner')],
        ["Est-ce que j'économise ?", vers(c, 'progres')],
        ["Quand j'étais à découvert ?", vers(c, 'decouvert')]
      ]),
      n: m.ops.length
    };
  };
  R.progres = (c) => {
    const b = B(),
      m = M(),
      per = c.per && c.per[0],
      K = entiers(12),
      L = K.map(flux),
      D3 = L.slice(-3),
      z = m.connuLe,
      an = +z.slice(0, 4) - 1 + z.slice(4),
      autres = (o) =>
        [
          o.pret > 0.5 ? P(o.pret) + (o.autres > 0.5 ? ' te sont prêtés' : ' prêtés') : '',
          o.autres > 0.5 ? P(o.autres) + ' viennent de tes autres comptes' : ''
        ].filter(Boolean);
    let gros,
      phrase,
      un,
      vus = D3;
    // d'un mois entier à l'autre, et de trois en trois : un bon mois ne fait pas encore une tendance
    const nm = (x) => b.fml(x.m).replace(/ \d{4}$/, ''),
      // un mois « à −72 € » ressemble à un solde : je dis ce qui est sorti de plus
      ecartDit = (v) =>
        v < -0.5
          ? 'il est sorti <b>' + P(-v) + "</b> de plus qu'il n'en est rentré"
          : v > 0.5
            ? 'il est rentré <b>' + P(v) + "</b> de plus qu'il n'en est sorti"
            : "il est sorti autant qu'il est rentré",
      d1 = L[L.length - 1],
      d2 = L[L.length - 2],
      A3 = L.slice(-6, -3),
      moy3 = (Z) => b.r2(b.sum(Z, (x) => x.v) / Z.length);
    if (!per && c.ton === 'sens') {
      const s0 = b.soldeLe(m, an),
        o = entreDeux(an, z),
        d = b.r2(m.solde - s0),
        X = autres(o);
      un = 1;
      gros = d;
      phrase =
        (d > 0.5
          ? '<b>Il monte :</b> ' + P(d) + " de plus qu'il y a un an."
          : d < -0.5
            ? '<b>Il descend :</b> ' + P(-d) + " de moins qu'il y a un an."
            : "<b>Il n'a pas bougé</b> en un an.") +
        (d > 0.5 && o.v < 0 && X.length ? ' Mais ' + X.join(' et ') + ' : sans eux, il aurait baissé de <b>' + P(-o.v) + '</b>.' : '');
    } else if (!per && c.ton === 'mieux' && d2) {
      const v3 = moy3(D3),
        a3 = A3.length === 3 ? moy3(A3) : null,
        bon = d1.v > d2.v + 5;
      un = 1;
      gros = d1.v;
      vus = [d1];
      phrase =
        (bon ? '<b>Oui, ce mois-là.</b> ' : d1.v < d2.v - 5 ? '<b>Pas encore.</b> ' : '<b>Ni mieux ni pire.</b> ') +
        'En ' +
        nm(d1) +
        ', ' +
        ecartDit(d1.v) +
        (d1.v < 0 === d2.v < 0
          ? ', contre ' + P(Math.abs(d2.v)) + ' en ' + nm(d2) + '.'
          : '. En ' + nm(d2) + ', ' + ecartDit(d2.v).replace(/<\/?b>/g, '') + '.') +
        (a3 != null
          ? ' Sur 3 mois, ' +
            (Math.abs(v3 - a3) < 20
              ? "rien n'a encore bougé"
              : v3 > a3
                ? bon
                  ? 'ça monte aussi'
                  : 'ça monte quand même'
                : bon
                  ? 'ça baisse encore'
                  : 'ça baisse aussi') +
            ' : il ' +
            (v3 < 0 ? 'manque ' : 'reste ') +
            P0(Math.abs(v3)) +
            ' par mois' +
            (v3 < 0 === a3 < 0
              ? ', contre ' + P0(Math.abs(a3)) + " les 3 mois d'avant."
              : " ; les 3 mois d'avant, il " + (a3 < 0 ? 'manquait ' : 'restait ') + P0(Math.abs(a3)) + '.')
          : '');
    } else if (per && !per.jour && per.b >= z && m.payMois === per.a.slice(0, 7) && z.slice(0, 7) === m.payMois) {
      const o = entreDeux(b.addDays(per.a, -1), z);
      gros = null;
      vus = [];
      phrase =
        '<b>Trop tôt pour le dire :</b> ta paye ' +
        (per.an ? b.deMois(per.a.slice(0, 7)) : 'de ce mois-ci') +
        " n'est pas encore là. Pour l'instant, " +
        P(o.out) +
        ' sortis' +
        (o.in > 0.004 ? ' et ' + P(o.in) + ' rentrés' : '') +
        ' ' +
        e(per.nom || '') +
        '.';
    } else if (per) {
      const a = b.addDays(per.a < m.months[0] + '-01' ? m.months[0] + '-01' : per.a, -1),
        o = parPaye(entreDeux(a, per.b > z ? z : per.b), per),
        X = autres(o);
      gros = o.v;
      vus = [o];
      // un mois ou une année qui n'est pas finie : la réponse peut encore changer
      const encore = per.mois && per.b > z,
        mot = (x) => '<b>' + (encore ? "Pour l'instant, " + x.toLowerCase() : x);
      phrase =
        (o.v > 0.5
          ? c.ton === 'couleur'
            ? mot('Dans le vert') + '.</b> Il te reste ' + P(o.v)
            : c.ton === 'trop'
              ? mot('Non') + '.</b> Il te reste ' + P(o.v)
              : mot('Oui') + ', ' + P(o.v) + '</b>'
          : o.v < -0.5
            ? c.ton === 'couleur'
              ? mot('Dans le rouge') + '.</b> Il manque ' + P(-o.v)
              : mot(c.ton === 'trop' ? 'Oui' : 'Non') + '.</b> Il manque ' + P(-o.v)
            : "<b>Ni oui ni non</b> : c'est à l'équilibre") +
        ' ' +
        e(per.nom || '') +
        ' : ' +
        P(o.in) +
        ' rentrés, ' +
        P(o.out) +
        ' sortis.' +
        (X.length ? ' En plus, ' + X.join(' et ') + " : ce n'est pas de l'argent gagné." : '');
    } else if (D3.length < 2) {
      gros = 0;
      phrase = 'Il me faut deux mois entiers pour te répondre : reviens me le demander le mois prochain.';
    } else {
      const moy = b.r2(b.sum(D3, (x) => x.v) / D3.length);
      gros = moy;
      phrase =
        (Math.abs(moy) <= 5
          ? "<b>Tu es à l'équilibre.</b> "
          : moy < 0 === (c.ton === 'trop')
            ? '<b>Oui.</b> '
            : c.ton === 'trop'
              ? '<b>Non.</b> '
              : / combien /.test(c.s0 || '')
                ? "<b>Rien, pour l'instant.</b> "
                : '<b>Non, pas encore.</b> '
        ).replace(/^<b>Oui\.<\/b> /, / combien /.test(c.s0 || '') ? '' : '$&') +
        'Sur tes ' +
        D3.length +
        ' derniers mois entiers (' +
        deA(D3.map((x) => x.m)) +
        '), il ' +
        (moy < -5
          ? 'est sorti <b>' + P0(-moy) + "</b> par mois de plus qu'il n'en est rentré."
          : moy > 5
            ? 'te reste en moyenne <b>' + P0(moy) + '</b> par mois une fois tout payé.'
            : "est sorti autant qu'il est rentré.");
    }
    const q3 = b.payesPour(
        m,
        D3.map((x) => x.m)
      ),
      deja = b.payesPour(m, [m.cur]).hors[0],
      notes = [
        c.ton === 'sens' || !vus.length ? '' : sansProjet(vus),
        per
          ? (vus[0] || {}).dit || ''
          : c.ton === 'sens'
            ? deja
              ? 'Ta paye arrivée en avance le ' + b.fj(deja.o.date) + ' est déjà dedans : ' + P(deja.o.montant) + '.'
              : ''
            : q3.dit || q3.place
      ];
    if (!per && c.ton !== 'sens' && b.addDays(an, 1) >= m.months[0] + '-01') {
      const s0 = b.soldeLe(m, an),
        o = entreDeux(an, z),
        d = b.r2(m.solde - s0),
        X = autres(o);
      if (d > 0.5 && o.v < 0 && X.length)
        notes.push(
          'Ton solde a ' +
            (/^(?:<b>Oui|Sur tes)/.test(phrase) === (c.ton === 'trop') ? 'pourtant ' : '') +
            'pris <b>' +
            P(d) +
            '</b> en un an. Mais ' +
            X.join(' et ') +
            ' : sans eux, il aurait baissé de ' +
            P(-o.v) +
            '.'
        );
      else notes.push('En un an, ton solde a ' + (d >= 0 ? 'pris ' : 'perdu ') + P(Math.abs(d)) + '.');
    }
    if (!per && c.ton !== 'mieux' && d2 && Math.abs(d1.v - d2.v) >= 20)
      notes.push(
        (d1.v > d2.v ? 'Le dernier mois entier est meilleur : en ' : 'Le dernier mois entier est moins bon : en ') +
          nm(d1) +
          ', ' +
          ecartDit(d1.v).replace(/<\/?b>/g, '') +
          (d1.v < 0 === d2.v < 0
            ? ', contre ' + P(Math.abs(d2.v)) + ' en ' + nm(d2) + '.'
            : '. En ' + nm(d2) + ', ' + ecartDit(d2.v).replace(/<\/?b>/g, '') + '.')
      );
    if (L.length > 2)
      notes.push(
        "Chaque barre : ce qui est rentré moins ce qui est sorti, mois par mois. Les prêts et les virements entre tes comptes n'y sont pas."
      );
    return {
      gros,
      phrase,
      // le mois demandé est montré du doigt, même s'il n'est pas fini
      graph:
        L.length > 2
          ? parMois(
              c,
              per && per.mois && per.a.slice(0, 7) === m.cur ? L.concat(flux(m.cur)) : L,
              per && per.mois ? per.a.slice(0, 7) : null
            )
          : null,
      notes,
      ops: [],
      suites: [
        ['Combien je peux mettre de côté ?', vers(c, 'capacite')],
        ['Pourquoi je suis souvent à sec ?', vers(c, 'sec')]
      ].concat(suites(c, 'moins'), [['Gagner plus', vers(c, 'gagner')]]),
      n: m.ops.length
    };
  };

  const ECO = 'https://www.economie.gouv.fr/particuliers/paiement-carte-bancaire-sans-contact',
    // le numéro qui bloque une carte, assez gros pour un pouce pressé
    OPPOSITION = '<div class="d-boutons"><a class="d-bt fort" href="tel:0892705705">Opposition : 0 892 705 705</a></div>',
    AVAL = 'https://www.justice.fr/fiche/on-recuperer-carte-bancaire-avalee-distributeur-billets';
  R.refus = (c) => {
    const b = B(),
      m = M(),
      bas = m.solde < 20;
    if (c.ton === 'plafond') {
      const z = m.connuLe,
        a = b.addDays(z, -29),
        L = NEO.base(m)
          .L.filter((x) => x.v < 0 && x.type === 'carte' && x.date >= a && x.date <= z)
          .slice()
          .reverse(),
        s = b.sum(L, (x) => -x.v),
        g = L.slice().sort((x, y) => x.v - y.v)[0];
      return {
        gros: null,
        court: 'dans ton appli',
        phrase: '<b>Je ne le connais pas :</b> ta banque ne me le donne pas. Il se lit dans son appli, sur la page de ta carte.',
        notes: [
          L.length
            ? 'Pour comparer : du ' +
              b.fj(a) +
              ' au ' +
              b.fj(z) +
              ', tu as payé <b>' +
              P(s) +
              '</b> par carte, en ' +
              b.plural(L.length, 'fois', 'fois') +
              '. Le plus gros : ' +
              P(-g.v) +
              ', ' +
              e(g.nom) +
              '.'
            : ''
        ],
        ops: L,
        opsVu: 4,
        suites: suites(c, 'refus', 'jour'),
        leger: 1,
        n: L.length
      };
    }
    return {
      gros: m.solde,
      phrase: bas
        ? '<b>Sans doute ton solde :</b> ' +
          (m.vieux ? 'le ' + b.fj(m.vuLe) + ', ' : '') +
          'tu avais ' +
          P(m.solde) +
          ' ' +
          b.surCompte(m) +
          '.'
        : "<b>Ce n'est sans doute pas ton solde :</b> tu as " +
          P(m.solde) +
          '. Insère ta carte et tape ton code : le plus souvent, seul le sans contact est refusé.',
      notes: [
        'Sans contact : au-dessus de 50 €, ou après plusieurs petits paiements de suite, il faut taper son code.',
        "Le plafond de ta carte : il se lit dans l'appli de ta banque.",
        'Le terminal du magasin en panne : la carte marche ailleurs.',
        "Une carte signalée perdue ou volée est bloquée pour de bon : si ce n'est pas toi, appelle ta banque."
      ],
      act: ['Lire la règle officielle', 'g-source', ' data-u="' + ECO + '"'],
      preuve: 'solde',
      ops: [],
      suites: suites(c, 'vol', 'bilan', 'jour'),
      n: 1,
      source: "Règles : ministère de l'Économie, page du 6 février 2026, relue le 23 décembre 2026."
    };
  };
  R.avale = (c) => ({
    gros: 0,
    phrase:
      "<b>Il y a une agence ouverte derrière ce distributeur ?</b> Entre tout de suite avec ta carte d'identité, même si ce n'est pas ta banque. <b>Fermée, ou pas d'agence : fais opposition</b>, sans attendre.",
    html: OPPOSITION,
    notes: [
      "Tu peux aussi la faire dans l'appli de ta banque. Elle est gratuite : seul l'appel coûte 0,35 € la minute, 24 h sur 24.",
      "Ta banque t'envoie alors une nouvelle carte, en général sous quelques jours.",
      'Trois codes faux de suite, une carte périmée, une carte reprise trop tard ou une panne de la machine suffisent.'
    ],
    act: ['Lire la règle officielle', 'g-source', ' data-u="' + AVAL + '"'],
    ops: [],
    suites: suites(c, 'vol', 'bizarre'),
    n: 1,
    source: 'Règles : ministère de la Justice, fiche du 24 septembre 2024, relue le 23 décembre 2026.'
  });
  // un virement reçu : le plus récent d'abord, et s'il faut le rendre
  R.vire = (c) => {
    const b = B(),
      m = M(),
      g = c.ents && c.ents[0] && c.ents[0].g,
      L = NEO.base(m)
        .L.filter((x) => x.v > 0 && x.type === 'virement' && (g ? x.cle === g.cle : x.k !== 'epargne_in' && x.k !== 'epargne_out'))
        .slice()
        .reverse(),
      d = L[0],
      j = d && b.diffDays(d.date, m.today),
      qui = g ? e(g.nom.replace(/^T(?=a |on )/, 't')) : '',
      an = (x) => b.fj(x.date) + (x.date.slice(0, 4) !== m.today.slice(0, 4) ? ' ' + x.date.slice(0, 4) : '');
    return {
      gros: d ? d.v : 0,
      court: !d ? 'non' : j <= 10 ? 'oui, ' + P(d.v) : 'le dernier : le ' + b.fjs(d.date),
      phrase: !d
        ? '<b>Non.</b> Aucun virement reçu' + (g ? ' ' + b.deN(qui) : '') + ' sur ce compte.'
        : (j <= 10 ? '<b>Oui :</b> ' : '<b>Rien de récent.</b> Le dernier' + (g ? ' ' + b.deN(qui) : '') + ' : ') +
          '<b>' +
          P(d.v) +
          '</b>, le ' +
          an(d) +
          (g ? '' : ' (' + e(d.nom) + ')') +
          (d.k === 'pret' ? '. Un prêt, à rendre' : '') +
          '.',
      notes: [
        m.vieux
          ? 'Un virement plus récent, je ne le vois pas encore.'
          : j > 2
            ? 'Un virement met au plus un jour ouvré à arriver. Ta banque me montre chaque matin les comptes de la veille.'
            : '',
        L.length > 1 ? 'Avant : ' + b.etListe(L.slice(1, 4).map((x) => PX(x.v) + ' le ' + an(x))) + '.' : ''
      ],
      ops: L,
      suites: [
        g
          ? [
              'Tout ce ' + b.queN(g.nom.replace(/^T(?=a |on )/, 't')) + " m'a envoyé",
              vers(c, 'recu', {ents: c.ents, per: [C.toutPer()], sens: 'recu'})
            ]
          : null,
        ['Mes dettes', vers(c, 'dettes')]
      ].filter(Boolean),
      n: L.length
    };
  };
  // « on m'a remboursé ? » : l'argent rendu par un magasin, et ce que toi tu as rendu
  R.rendu = (c) => {
    const b = B(),
      m = M(),
      L = NEO.base(m)
        .L.filter((x) => x.v > 0 && x.k === 'rembachat')
        .slice()
        .reverse(),
      d = L[0],
      an = L.filter((x) => x.date >= b.addDays(m.connuLe, -365)),
      t = b.sum(an, (x) => x.v),
      j = d && b.diffDays(d.date, m.today),
      quand = (x) => b.fj(x.date) + (x.date.slice(0, 4) !== m.today.slice(0, 4) ? ' ' + x.date.slice(0, 4) : ''),
      deLa = / (?:la|ma) banque /.test(C.norm(c.q || '')),
      Lb = deLa ? L.filter((x) => x.cat === 'Frais bancaires') : [];
    // « la banque m'a remboursé combien ? » : elle, pas les magasins
    if (deLa)
      return {
        gros: b.sum(Lb, (x) => x.v),
        court: Lb.length ? null : 'rien',
        phrase: Lb.length
          ? "Ta banque t'a rendu <b>" +
            P(b.sum(Lb, (x) => x.v)) +
            '</b> de frais depuis ' +
            b.fml(m.months[0]) +
            ', en ' +
            b.plural(Lb.length, 'fois', 'fois') +
            '.'
          : "<b>Rien :</b> ta banque ne t'a rendu aucun frais depuis " + b.fml(m.months[0]) + '.',
        notes: [
          d
            ? 'Les autres remboursements viennent des magasins : ' + P(t) + ' en un an, en ' + b.plural(an.length, 'fois', 'fois') + '.'
            : ''
        ],
        ops: Lb,
        suites: [
          ['Mes frais bancaires', vers(c, 'frais')],
          ['Tous mes remboursements', vers(c, 'rendu', {q: null})]
        ],
        n: 1
      };
    return {
      gros: d ? d.v : 0,
      phrase: !d
        ? 'Aucun remboursement reçu sur ce compte.'
        : (j <= 14 ? '<b>Oui :</b> ' : '<b>Rien de récent.</b> Le dernier : ') +
          '<b>' +
          P(d.v) +
          '</b>, ' +
          e(d.nom) +
          ', le ' +
          quand(d) +
          '.',
      notes: [
        an.length > 1 ? "En un an, on t'a rendu " + P(t) + ' en ' + b.plural(an.length, 'fois', 'fois') + '.' : '',
        j > 14 ? "Un magasin met souvent plusieurs jours à rendre l'argent : dès que ta banque le montre, il apparaît ici." : '',
        m.dettes.rendu > 0 ? 'Toi, tu as déjà rendu ' + P(m.dettes.rendu) + ' à tes proches.' : ''
      ],
      ops: L,
      suites: [
        ["Ce que j'ai rendu", vers(c, 'dettes')],
        ["L'argent reçu", vers(c, 'recu')]
      ],
      n: L.length
    };
  };
  R.date = (c) => {
    const b = B(),
      m = M(),
      d = new Date(),
      h = b.quelleHeure(d);
    return {
      gros: 0,
      phrase: 'On est le <b>' + b.fjj(m.today) + ' ' + m.today.slice(0, 4) + '</b>, il est ' + e(h) + '.',
      notes: [
        m.payAttendue
          ? 'Ta paye ' + m.payDit + '.'
          : 'Ta paye : ' + NEO.dansJ(b.diffDays(m.today, m.payPrevue)) + ', le ' + b.fj(m.payPrevue) + '.'
      ],
      ops: [],
      suites: suites(c, 'attend', 'jour'),
      leger: 1,
      n: 1
    };
  };
  R.frais = (c) => {
    const b = B(),
      m = M(),
      A = b.avanceFrais(m),
      F = window.BUDGET_PLUS4_API.fraisBancaires(m),
      X = NEO.base(m).L.filter((x) => x.cat === 'Frais bancaires' && x.v < 0),
      tot = b.sum(X, (x) => -x.v),
      cot = m.rec.filter((r) => r.cat === 'Frais bancaires')[0],
      der = A && A.jours[A.jours.length - 1],
      mois = der && der.slice(0, 7) === m.cur;
    return {
      gros: F.totEvit,
      phrase:
        F.totEvit > 0
          ? '<b>' +
            P(F.totEvit) +
            "</b> de frais d'incident en un an, sur " +
            b.plural(A.jours.length, 'jour') +
            '. Le dernier : le ' +
            b.fj(der) +
            '.' +
            (mois ? '' : ' Rien depuis.')
          : "<b>Aucun frais d'incident</b> depuis un an.",
      notes: [
        A && A.avance ? 'Avec ' + P0(A.avance) + " d'avance sur ton compte, tu n'en aurais payé aucun." : '',
        cot ? 'La cotisation du compte, ' + P(cot.montant) + ' par mois, est normale : elle paye ta carte et ton compte.' : '',
        F.totEvit > 0 ? 'Ils se réclament : la banque peut te les rendre, sans y être obligée.' : '',
        b.autreBanque(m) ? "Je ne compte que cette banque-ci : ce que ton autre banque t'a pris, je ne le vois pas." : '',
        tot > 0 ? 'Depuis ' + b.fml(m.months[0]) + ', tout compris : ' + P(tot) + '.' : ''
      ],
      act: b.autreBanque(m) ? NEO.versPiste('autre-banque', 'Et ceux de ton autre banque ?') : undefined,
      ops: X.filter((x) => x.date >= b.addDays(m.connuLe, -365)),
      suites: [
        F.totEvit > 0 ? ['Me les faire rembourser', C.comprendre('faire rembourser mes frais bancaires', null, {})] : null,
        ["Quand j'étais à découvert ?", vers(c, 'decouvert')],
        ['Mon découvert autorisé', vers(c, 'autorise')]
      ].filter(Boolean),
      n: X.length
    };
  };
  // « combien j'ai versé sur mon livret ? » : ce qui est parti d'ici vers tes autres comptes, ou ce qui en est venu
  function verse(c) {
    const b = B(),
      m = M(),
      p = c.per[0] || null,
      sens = c.mis > 0 ? -1 : 1,
      tous = NEO.base(m).L.filter((x) => (x.k === 'epargne_in' || x.k === 'epargne_out') && (!p || (x.date >= p.a && x.date <= p.b))),
      dits = c.livret ? tous.filter((x) => x.o.cote === 'livret') : [],
      tout = dits.length ? dits : tous,
      L = tout.filter((x) => x.v * sens > 0),
      R0 = tout.filter((x) => x.v * sens < 0),
      A = b.autresComptes(L.map((x) => x.o)),
      lesquels = sens < 0 ? A.ditParti : A.ditVenu,
      tot = b.sum(L, (x) => Math.abs(x.v)),
      inv = b.sum(R0, (x) => Math.abs(x.v)),
      d = L[L.length - 1],
      ou = dits.length ? (sens < 0 ? 'sur ton livret' : 'de ton livret') : sens < 0 ? 'vers tes autres comptes' : 'de tes autres comptes',
      quand = p ? ' ' + e(p.nom) : ' depuis ' + b.fml(m.months[0]),
      dit = String((m.profil && m.profil.epargne) || '').trim();
    return {
      gros: tot,
      phrase: L.length
        ? '<b>' +
          P(tot) +
          '</b> ' +
          (sens < 0 ? 'versés ' : dits.length ? 'repris ' : 'venus ') +
          ou +
          quand +
          (L.length > 1
            ? ', en ' + b.plural(L.length, 'fois', 'fois') + '. La dernière fois : ' + P(Math.abs(d.v)) + ', ' + leJour(d.date) + '.'
            : ', en une fois, ' + leJour(d.date) + '.')
        : '<b>Rien</b> ' + (sens < 0 ? 'versé ' : dits.length ? 'repris ' : 'venu ') + ou + quand + '.',
      notes: [
        !dits.length && /,/.test(lesquels) ? 'En détail : ' + lesquels + '.' : '',
        inv
          ? "Dans l'autre sens, " + P(inv) + (sens < 0 ? (dits.length ? ' en sont revenus' : ' en sont venus') : ' y sont partis') + '.'
          : '',
        dit ? "Aujourd'hui, d'après ce que tu m'as dit : « " + e(dit) + ' ».' : ''
      ].filter(Boolean),
      ops: L.slice().reverse(),
      opsVu: 5,
      suites: [
        sens < 0
          ? [dits.length ? "Et ce que j'ai repris ?" : 'Et ce qui en est venu ?', vers(c, 'cote', {mis: -1, per: c.per, livret: c.livret})]
          : ["Et ce que j'ai versé ?", vers(c, 'cote', {mis: 1, per: c.per, livret: c.livret})],
        ['Combien je peux mettre de côté ?', vers(c, 'capacite')],
        ["Est-ce que j'économise ?", vers(c, 'progres')]
      ],
      n: L.length
    };
  }
  // l'argent de côté : seul le compte courant se voit d'ici, le reste vient de ce que tu as dit
  R.cote = (c) => {
    if (c.mis) return verse(c);
    const b = B(),
      m = M(),
      dit = String((m.profil && m.profil.epargne) || '').trim(),
      V = m.ops.filter((o) => o.k === 'epargne_in' || o.k === 'epargne_out'),
      ent = b.sum(
        V.filter((o) => o.montant > 0),
        (o) => o.montant
      ),
      sor = -b.sum(
        V.filter((o) => o.montant < 0),
        (o) => o.montant
      ),
      A = b.avanceFrais(m),
      ids = new Set(V.map((o) => o.id));
    return {
      gros: 0,
      phrase:
        (/aucun|plus rien|vid[ée]/i.test(dit)
          ? "<b>Rien</b>, d'après ce que tu m'as dit"
          : dit
            ? "D'après ce que tu m'as dit"
            : 'Je ne vois que ce compte-ci : <b>' + P(m.solde) + '</b> ' + b.surCompte(m)) +
        (dit
          ? ' : « ' + e(dit) + ' ». Je ne vois que ton compte courant : <b>' + P(m.solde) + '</b> ' + b.surCompte(m) + '.'
          : '. Tes autres comptes, je ne les vois pas.'),
      notes: [
        V.length
          ? 'Depuis ' +
            b.fml(m.months[0]) +
            ' : ' +
            P(sor) +
            ' partis vers tes autres comptes, ' +
            P(ent) +
            ' qui en sont venus' +
            (/,/.test(b.autresComptes(V).ditVenu) ? ' (' + b.autresComptes(V).ditVenu + ')' : '') +
            '.'
          : '',
        A && A.avance
          ? 'Le premier matelas utile : <b>' + P0(A.avance) + '</b>. Il aurait évité ' + P0(A.F.totEvit) + ' de frais bancaires en un an.'
          : '',
        'Un vrai coussin : ' + P0(b.moisNormal(m)) + ', un mois de vie normale.'
      ],
      act: NEO.versPiste('autre-banque', 'Ton autre banque'),
      ops: NEO.base(m).L.filter((x) => ids.has(x.id)),
      suites: [
        ['Combien je peux mettre de côté ?', vers(c, 'capacite')],
        ["Est-ce que j'économise ?", vers(c, 'progres')],
        ['Si je mets 20 € par mois ?', vers(c, 'epargne', {prix: 20, par: 'mois'})]
      ],
      n: V.length
    };
  };

  /* ---------- 9. ce qui t'attend, les crédits, le découvert, l'exceptionnel ---------- */
  R.attend = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      F = m.fdm,
      gros = F.list.slice().sort((x, y) => y.montant - x.montant)[0],
      S = [];
    for (let i = Math.max(T.auj + 1, T.paye); i < Math.min(T.N, T.auj + 60); i++)
      (T.obl[i] || []).forEach((o) => {
        if (o.type !== 'paye') S.push({i, o, v: Math.abs(o.montant)});
      });
    const plus = S.filter((x) => x.v >= 40)
        .sort((x, y) => y.v - x.v)
        .slice(0, 3)
        .sort((x, y) => x.i - y.i),
      lim = PT()
        ? PT()
            .liste(m)
            .filter((p) => p.active)
            .map((p) => ({p, d: NEO.tresor.limiteDe(p)}))
            .filter((x) => x.d && x.d >= m.today && b.diffDays(m.today, x.d) <= 45)
            .sort((x, y) => (x.d < y.d ? -1 : 1))
        : [];
    return {
      gros: F.tot,
      phrase: F.list.length
        ? (m.payAttendue ? 'Avant ta paye' : "D'ici ta paye du " + b.fj(m.payDate)) +
          ', <b>' +
          P(F.tot) +
          '</b> doivent partir' +
          (F.list.length > 1 ? ', en ' + b.plural(F.list.length, 'paiement') + '. Le plus gros : ' : ' : ') +
          e(court(gros.label)) +
          ', ' +
          P(gros.montant) +
          ', ' +
          (gros.retard ? b.min1(gros.note || 'pas encore passé') : 'le ' + b.fj(gros.date)) +
          '.'
        : 'Rien ne doit partir avant ta paye' + (m.payAttendue ? '' : ' du ' + b.fj(m.payDate)) + '.',
      notes: [
        'Ta paye : ' + P0(m.salaireMois(m.payMois)) + ', ' + (m.payAttendue ? 'elle ' + m.payDit : 'vers le ' + b.fj(m.payPrevue)) + '.',
        plus.length
          ? 'Après : ' + B().etListe(plus.map((x) => e(court(x.o.label)) + ' (' + PX(x.v) + ', le ' + b.fj(T.date(x.i)) + ')')) + '.'
          : '',
        lim.length
          ? 'À ne pas laisser passer : ' +
            e(lim[0].p.nom) +
            (lim[0].d === m.today ? ", dernier jour aujourd'hui" : ", jusqu'au " + b.fj(lim[0].d)) +
            (lim[0].p.inconnu ? '' : ' (' + P0(lim[0].p.gain) + ')') +
            (lim.length > 1 ? ', et ' + b.plural(lim.length - 1, 'autre date limite', 'autres dates limites') : '') +
            '.'
          : ''
      ],
      ligne: m.aveugle ? null : [T.auj, Math.min(T.N - 1, T.auj + 45)],
      due: F.list,
      ops: [],
      suites: suites(c, 'risque', 'quoi').concat([
        ['Le mois prochain', C.comprendre('ce qui tombe le mois prochain', null, {})],
        ['Mes dettes', vers(c, 'dettes')]
      ]),
      n: F.list.length,
      prevu: true
    };
  };
  R.credit = (c) => {
    const b = B(),
      m = M(),
      D = m.dettes,
      K = m.rec.filter((r) =>
        /\b(?:credit conso|emprunt|mensualite|cofidis|cetelem|sofinco|younited|floa|oney|alma|klarna)\b/.test(NEO.plat(r.libelle || ''))
      );
    const r = C.REP.dettes(vers(c, 'dettes'));
    return Object.assign(r, {
      phrase:
        (K.length
          ? '<b>Oui :</b> ' + B().etListe(K.map((x) => e(x.libelle) + ' (' + P(x.montant) + ')')) + '. '
          : '<b>Aucun crédit</b> ne passe sur ton compte. ') +
        (m.solde < -0.004 ? 'Mais ton compte est sous zéro : tu dois <b>' + P(-m.solde) + '</b> à ta banque. ' : '') +
        (D.reste > 0
          ? "Ce que tu dois encore, c'est à tes proches : <b>" + P(D.reste) + '</b>.'
          : m.solde < -0.004
            ? 'À part ça, tu ne dois rien à personne.'
            : 'Et tu ne dois rien à personne.'),
      court: K.length ? 'oui' : 'aucun crédit'
    });
  };
  R.autorise = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T;
    let k = 0;
    for (let i = 1; i <= T.vu; i++) if (T.A[i] < T.A[k]) k = i;
    const A = b.avanceFrais(m);
    return {
      gros: null,
      court: 'je ne le sais pas',
      phrase: '<b>Je ne le sais pas :</b> ta banque ne me donne pas ce chiffre.',
      notes: [
        T.A[k] < 0
          ? "Le plus bas qu'elle ait laissé passer : <b>" +
            P(T.A[k]) +
            '</b>, le ' +
            b.fj(T.date(k)) +
            ' ' +
            T.date(k).slice(0, 4) +
            ". Ça ne veut pas dire que c'était permis."
          : "Ton compte n'est jamais passé sous zéro.",
        "Demande-lui par la messagerie de l'appli : « Quel est mon découvert autorisé, pendant combien de jours, et à quel taux ? »",
        A ? "En attendant, compte qu'il n'y en a pas : tes passages sous zéro t'ont coûté " + P(A.F.totEvit) + ' de frais en un an.' : ''
      ],
      ops: [],
      suites: [["Quand j'étais à découvert ?", vers(c, 'decouvert')]].concat(suites(c, 'risque', 'jour')),
      n: T.vu,
      jours: true
    };
  };
  R.rare = (c) => {
    const b = B(),
      m = M(),
      H = m.habitude,
      X = NEO.base(m),
      per = (c.per || [])[0],
      L = H ? [].concat(...H.mois.map((x) => x.ops)) : [],
      ops = (
        per
          ? C.filtrer(C.avec(c, {m: 'depense', ents: [], mots: []}), per).filter((x) => H && H.exc(x.o))
          : L.map((o) => X.L.find((x) => x.date === o.date && x.o.libelle === o.libelle && Math.abs(x.v - o.montant) < 0.005)).filter(
              Boolean
            )
      ).sort((x, y) => (x.date < y.date ? 1 : -1)),
      tot = b.r2(b.sum(ops, (x) => -x.v)),
      gros = ops.slice().sort((x, y) => x.v - y.v)[0];
    return {
      gros: per ? tot : H ? H.exceptionnelMois : 0,
      phrase: per
        ? ops.length
          ? 'Tu as eu <b>' +
            P(tot) +
            "</b> de dépenses hors de l'ordinaire " +
            e(per.nom) +
            (ops.length > 1 ? ', en ' + b.plural(ops.length, 'fois', 'fois') + '. La plus grosse : ' : ' : ') +
            e(gros.nom) +
            (ops.length > 1 ? ', ' + P(-gros.v) : '') +
            '.'
          : "Aucune dépense hors de l'ordinaire " + e(per.nom) + '.'
        : ops.length
          ? '<b>' +
            b.plural(ops.length, 'dépense') +
            " hors de l'ordinaire</b> sur tes " +
            b.plural(H.mois.length, 'dernier mois complet', 'derniers mois complets') +
            ' : ' +
            P0(H.exceptionnelMois) +
            ' par mois en moyenne. La plus grosse : ' +
            e(gros.nom) +
            ', ' +
            P(-gros.v) +
            '.'
          : "Aucune dépense hors de l'ordinaire sur tes 6 derniers mois complets.",
      notes: [
        "Hors de l'ordinaire : au moins 60 €, et trois fois plus que d'habitude dans le même poste. Je les compte dans ton rythme habituel, pas dans ton « mois sans gros achat »."
      ],
      ops,
      suites: [['Mes plus grosses dépenses', C.comprendre('mes plus grosses dépenses sur un an', null, {})]].concat(
        suites(c, 'bizarre', 'moins')
      ),
      n: m.ops.length
    };
  };

  /* ---------- 10. « pourquoi si peu ? », « je peux aller au resto ? », « combien je gagne ? » ---------- */
  R.limite = (c) => {
    const b = B(),
      m = M(),
      X = ou(),
      F = X.F,
      gros = F.list.slice().sort((x, y) => y.montant - x.montant)[0];
    return {
      gros: F.parJour,
      phrase: X.q
        ? danger(X)
        : (F.tot
            ? 'Tu as ' + P(m.solde) + ' ' + b.surCompte(m) + ', mais <b>' + P(F.tot) + '</b> sont déjà promis avant ta paye. Il reste '
            : 'Rien ne doit partir avant ta paye : il te reste ') +
          (seul(F)
            ? '<b>' + P(F.reste) + "</b> pour aujourd'hui, dernier jour avant ta paye."
            : P(F.reste) + ', à partager entre ' + b.plural(F.jours, 'jour') + ' : <b>' + P(F.parJour) + '</b> par jour.'),
      notes: [
        gros && gros.montant >= 40
          ? 'Le plus gros : ' +
            e(court(gros.label)) +
            ', ' +
            PX(gros.montant) +
            ', ' +
            (gros.retard ? b.min1(gros.note || 'pas encore passé') : 'le ' + b.fj(gros.date)) +
            (X.q ? '.' : '. Sans lui, tu aurais ' + P((F.reste + gros.montant) / F.jours) + ' par jour.')
          : '',
        vise(X)
      ],
      due: F.list,
      ops: [],
      preuve: X.q ? 'reste' : 'parJour',
      suites: suites(c, 'quoi', 'moins', 'attend', 'risque'),
      n: m.ops.length
    };
  };
  // ta voiture par son petit nom : lu dans ta fiche, jamais écrit ici
  const mAuto = (t) => !!B().PERSO.modele && (' ' + t + ' ').includes(' ' + NEO.plat(B().PERSO.modele).trim() + ' ');
  // ce qui ne s'achète pas avec le budget d'une journée
  const GROS =
    /\b(?:voiture|caisse|bagnole|auto|bateau|quad|moto|scooter|terrain|maison|appart\w*|ps\d|playstation\w*|xbox\w*|switch\w*|console|iphone\w*|telephone|smartphone|galaxy\w*|pixel\w*|ipad\w*|tablette|pc|mac\w*|ordi\w*|tele|television|ecran|frigo|refrigerateur|gaziniere|machine a laver|lave linge|clim\w*|canape|lit|matelas|meubles?|bague|bijoux?|montre|velo|trottinette|permis|drone|appareil photo|billets? d avion|croisiere|voyage|vacances)\b/;
  R.envie = (c) => {
    const b = B(),
      m = M(),
      X = ou(),
      K = X.q ? null : b.prixMax(m),
      ent = c.ents && c.ents[0],
      // un voyage, une voiture, des travaux : pas un achat du quotidien
      gros =
        /^(?:partir|voyager|changer|remplacer|refaire)$/.test(c.verbe || '') ||
        GROS.test(c.quoi || '') ||
        mAuto(c.quoi || '') ||
        (!!ent && ent.t === 'cat' && (ent.v[0] === 'Voyages' || b.PROJETS.indexOf(ent.v[0]) >= 0)),
      L =
        ent && !gros
          ? C.filtrer(vers(c, 'depense', {ents: [ent]}), null)
              .filter((x) => x.v < 0 && x.k === 'depense' && x.date >= b.addDays(m.connuLe, -365))
              .map((x) => -x.v)
          : [],
      med = L.length >= 3 ? b.r2(b.median(L)) : null,
      J = med && K ? b.jugerAchat(m, med) : null,
      large = K && K.sur > K.reste,
      // l'enveloppe de ce poste : ce qu'elle a encore ce mois-ci
      Env =
        ent && ent.t === 'cat' && !gros && !m.aveugle
          ? (m.D.enveloppes || []).filter((x) => ent.v.includes(x.categorie) && b.n(x.budget) > 0)
          : [],
      envB = b.r2(b.sum(Env, (x) => b.n(x.budget))),
      envR = b.r2(envB - b.sum(Env, (x) => Math.max(0, ((m.stat[m.cur] || {}).cat || {})[x.categorie] || 0)));
    const prix = gros
      ? /voiture/i.test(ent ? C.nomEnt(ent) : '') ||
        mAuto(c.quoi || '') ||
        /\b(?:voiture|caisse|bagnole|auto|bateau|quad|moto|scooter|terrain|maison|appart\w*)\b/.test(c.quoi || '')
        ? [1000, 3000, 6000]
        : [100, 300, 800]
      : (med ? [med] : []).concat([20, 50, 100].filter((v) => !med || Math.abs(v - med) > med * 0.3)).slice(0, 4);
    return {
      gros: !K ? 0 : large ? K.sur : K.reste,
      court: !K ? 'pas avant ta paye' : large ? "jusqu'à " + P0(Math.floor(K.sur)) : gros ? 'ça dépend du prix' : "jusqu'à " + P(K.reste),
      phrase: !K
        ? '<b>Pas avant ta paye.</b> ' + maj(danger(X))
        : c.don && !large
          ? (K.reste > 0
              ? "<b>Ça dépend de la somme.</b> Jusqu'à <b>" + P(K.reste) + '</b>, oui : ça rentre dans ta journée.'
              : '<b>Ta journée est déjà dépensée</b> (' + P(K.deja) + ').') +
            (K.serre > K.reste + 1
              ? " Jusqu'à <b>" + P(K.serre) + "</b>, en ne dépensant rien d'autre pendant 3 jours. Au-delà, attends " + m.payNom + '.'
              : '')
          : gros && !large
            ? '<b>Donne-moi un prix</b>, je te dis à partir de quand il passe. Avant ta paye, il te reste ' +
              P(X.F.reste) +
              (seul(X.F) ? '' : ' pour ' + b.plural(X.F.jours, 'jour')) +
              ' : trop peu pour un gros achat.'
            : large
              ? "<b>Oui, si le prix suit.</b> Jusqu'à <b>" + P0(Math.floor(K.sur)) + '</b>, tu ne prends pas de risque ' + m.payJusqua + '.'
              : (K.reste > 0
                  ? "<b>Ça dépend du prix.</b> Jusqu'à <b>" + P(K.reste) + '</b>, oui : ça rentre dans ta journée.'
                  : '<b>Ta journée est déjà dépensée</b> (' + P(K.deja) + ').') +
                (K.serre > K.reste + 1
                  ? " Jusqu'à <b>" + P(K.serre) + "</b>, en ne dépensant rien d'autre pendant 3 jours. Au-delà, attends " + m.payNom + '.'
                  : ''),
      notes: [
        med
          ? "D'habitude, tu y mets <b>" +
            P(med) +
            '</b> (' +
            e(C.nomEnt(ent)) +
            ', ' +
            L.length +
            ' fois en un an)' +
            (!J
              ? '.'
              : J.verdict === 'oui'
                ? J.jour
                  ? ' : ça rentre dans ta journée.'
                  : ' : ça passe.'
                : J.jour
                  ? " : c'est " + J.jour.n + ' jours de budget.'
                  : " : c'est trop avant ta paye.")
          : '',
        Env.length
          ? 'Ton enveloppe ' +
            e(Env.length === 1 ? Env[0].categorie : C.nomEnt(ent)) +
            ', ce mois-ci : ' +
            (envR > 0.005
              ? 'il reste <b>' + P(envR) + '</b> sur ' + P(envB) + '.'
              : envR < -0.005
                ? 'dépassée de <b>' + P(-envR) + '</b>.'
                : 'tout est dépensé.')
          : '',
        K && !large && X.r != null ? b.achatRythme(m, {risque: X.r, sans: X.r}, P).replace('cet achat', c.don ? 'ça' : 'cet achat') : ''
      ],
      ops: [],
      act: ['Essayer un prix', 'achat', ' data-v="' + (med ? Math.max(1, Math.round(med)) : 20) + '" data-n=""'],
      preuve: X.q ? 'reste' : 'parJour',
      suites: prix.map((v) => ['Et à ' + (v % 1 ? b.eur(v) : b.eur0(v)) + ' ?', vers(c, 'acheter', {prix: v})]).concat(suites(c, 'quoi')),
      n: m.ops.length
    };
  };
  // tu me racontes quelque chose : je dis ce que j'en fais, et ce que ça change
  R.noter = (c) => {
    const b = B(),
      m = M(),
      X = ou(),
      F = X.F,
      d = c.dit,
      parJ = (v) => P(F.jours > 1 ? v / F.jours : v),
      dans = (k) =>
        /^Retraits/.test(k)
          ? ' de retrait'
          : /^Virements? à /.test(k)
            ? ' pour ' + e(k.replace(/^Virements? à /, ''))
            : k === b.PERSO.enfant
              ? ' pour ' + e(k)
              : ' en ' + e(b.min1(k)),
      ecrit = (t) => ' data-t="' + e(t).replace(/"/g, '&quot;') + '"';
    if (d.g === 'solde') {
      const A = window.BUDGET_PLUS4_API;
      return {
        gros: d.v,
        court: 'à enregistrer',
        phrase: "<b>Je l'enregistre ?</b> " + A.phraseComparaison(A.comparerSolde(m, d.v), d.v),
        act: ['Enregistrer ce solde', 'ph-ouvrir', ecrit('solde ' + String(d.v).replace('.', ','))],
        ops: [],
        suites: suites(c, 'jour', 'attend'),
        n: 1
      };
    }
    if (d.g === 'autrui')
      return {
        muet: 1,
        gros: null,
        court: 'rien à noter',
        phrase: "<b>Rien à noter.</b> Ce que quelqu'un paye pour toi ne passe pas par ton compte : tes chiffres ne bougent pas.",
        notes: ["Si c'est à rendre, écris-moi la somme et le nom : je l'ajoute à ce que tu dois."],
        ops: [],
        suites: suites(c, 'quoi', 'jour'),
        n: 1
      };
    if (d.g === 'sansprix') {
      const L = C.filtrer(vers(c, 'depense', {ents: c.ents}), null).filter((x) => x.v < 0),
        der = L[L.length - 1];
      return {
        gros: der ? -der.v : null,
        court: 'combien ?',
        phrase:
          '<b>Combien ?</b> Écris-le avec son prix, et je le note.' +
          (der ? ' Le dernier que je vois : ' + e(NEO.joli(der.o)) + ', ' + P(-der.v) + ', ' + leJour(der.date) + '.' : ''),
        notes: ["Payé par carte, tu n'as rien à faire : ta banque me le dit en un ou deux jours."],
        act: ['Écrire le prix', 'ph-ouvrir', ecrit(c.q.trim() + ' ')],
        ops: L.slice(-3).reverse(),
        opsVu: 3,
        suites: [['Combien ce mois-ci ?', vers(c, 'depense', {ents: c.ents, per: [C.mPer(m.cur)]})]].concat(suites(c, 'jour', 'attend')),
        n: L.length || 1
      };
    }
    if (d.g === 'rendu') {
      const k = m.dettes.list.find((x) => x.nom === d.qui),
        apres = k ? b.r2(Math.max(0, k.reste - d.v)) : null;
      return {
        gros: d.v,
        court: k ? (apres ? 'il restera ' + b.eur(apres) : 'dette finie') : 'à enregistrer',
        phrase:
          '<b>Bien joué.</b> ' +
          (k
            ? apres
              ? 'Il te restera ' + PX(apres) + ' à rendre à ' + e(C.aLui(d.qui)) + ', au lieu de ' + PX(k.reste) + '.'
              : 'Ta dette envers ' + e(C.aLui(d.qui)) + ' serait finie.'
            : ''),
        notes: ["Confie-le à ton agent avec le bouton : il l'enregistre sur ta dette, et tes prochains versements suivent."],
        ops: [],
        suites: [['Mes dettes', vers(c, 'dettes')]].concat(suites(c, 'jour', 'attend')),
        n: 1
      };
    }
    if (d.g === 'prete') {
      const k = m.dettes.list.find((x) => NEO.plat(x.nom).trim() === d.qui);
      return {
        gros: d.v,
        court: k ? 'tu devras ' + b.eur0(k.reste + d.v) : 'à rendre',
        phrase:
          '<b>À rendre, donc.</b> ' +
          (k
            ? 'Avec ces ' + PX(d.v) + ', tu devrais ' + PX(b.r2(k.reste + d.v)) + ' à ' + e(k.nom) + ', au lieu de ' + PX(k.reste) + '.'
            : 'Dès que ces ' + PX(d.v) + ' sont sur ton compte, je les compte.'),
        notes: ["Confie-le à ton agent avec le bouton, et dis-lui quand tu dois le rendre : il l'ajoute à ce que tu dois."],
        ops: [],
        suites: [['Mes dettes', vers(c, 'dettes')]].concat(suites(c, 'jour', 'attend')),
        n: 1
      };
    }
    if (d.g === 'du')
      return {
        gros: d.v,
        court: 'quand ils arriveront',
        phrase:
          '<b>Je ne les compte pas encore.</b> Dès que ces ' + PX(d.v) + ' sont sur ton compte, ta banque me le dit, et je recalcule tout.',
        notes: ['Rendus en espèces, ils ne passent pas par ton compte : je ne les verrai pas.'],
        ops: [],
        suites: [["Qui m'a envoyé de l'argent ?", vers(c, 'vire', {sens: 'recu'})]].concat(suites(c, 'jour', 'attend')),
        n: 1
      };
    if (d.g === 'preleve') {
      const L = NEO.base(m)
          .L.filter((x) => x.v < 0 && Math.abs(x.v + d.v) < 0.005)
          .reverse(),
        x = L[0] && L[0].date >= b.addDays(m.connuLe, -31) ? L[0] : null;
      return {
        gros: d.v,
        court: x ? 'je le vois' : 'pas encore vu',
        phrase: x
          ? '<b>Je le vois :</b> ' + e(x.type === 'sans' ? 'sans détail' : NEO.joli(x.o)) + ', ' + P(d.v) + ', ' + leJour(x.date) + '.'
          : '<b>Je ne le vois pas encore.</b> Aucun paiement de ' +
            PX(d.v) +
            ' depuis un mois : ta banque me le dira au prochain mail, le matin.',
        notes: [
          x
            ? 'Tu ne le reconnais pas ? Touche la ligne : je te dis tout ce que je sais.'
            : "S'il est sur ton appli et que tu ne le reconnais pas, tu peux le contester."
        ],
        ops: x ? L.slice(0, 3) : [],
        opsVu: 3,
        suites: [
          ['Je ne le reconnais pas', vers(c, 'vol', {inconnu: true})],
          ['Mes prélèvements', vers(c, 'abos')]
        ].concat(suites(c, 'attend')),
        n: L.length
      };
    }
    if (d.g === 'recu') {
      const r = b.r2(F.reste + d.v);
      if (d.futur && !m.aveugle && r >= 0)
        return {
          gros: F.jours > 1 ? b.r2(r / F.jours) : r,
          court: parJ(r).replace(/<[^>]+>/g, '') + (F.jours > 1 ? ' par jour' : ''),
          phrase:
            '<b>Avec ces ' +
            PX(d.v) +
            '</b>, tu aurais ' +
            parJ(r) +
            (F.jours > 1 ? " par jour jusqu'à ta paye" : " pour aujourd'hui") +
            (F.reste >= 0 ? ', au lieu de ' + parJ(F.reste) : '') +
            ". Mais je ne les compte pas encore : dès qu'ils sont sur ton compte, ta banque me le dit.",
          notes: ['En espèces, ils ne passent pas par ton compte : je ne les verrai pas.'],
          ops: [],
          suites: suites(c, 'jour', 'attend'),
          n: 1
        };
      return {
        gros: d.v,
        court: 'rien à noter',
        phrase:
          '<b>Rien à noter :</b> dès que ' +
          (d.v < 2 ? 'cet argent est' : 'ces ' + PX(d.v) + ' sont') +
          ' sur ton compte, ta banque me le dit, et je recalcule tout.',
        notes: [
          m.aveugle
            ? ''
            : r >= 0
              ? 'Avec, tu aurais ' +
                parJ(r) +
                (F.jours > 1 ? " par jour jusqu'à ta paye" : " pour aujourd'hui") +
                (F.reste >= 0 ? ', au lieu de ' + parJ(F.reste) : '') +
                '.'
              : 'Même avec, il te manquerait ' + P(-r) + " jusqu'à ta paye.",
          'En espèces, ils ne passent pas par ton compte : je ne les compte pas.'
        ],
        ops: [],
        suites: suites(c, 'jour', 'attend'),
        n: 1
      };
    }
    // une dépense
    const R0 = NEO.phrase.lire(c.q),
      Z = R0.bons.length ? R0.bons : R0.achats,
      sansPrix = R0.bons.length ? R0.achats.filter((z) => z.manque === 'montant' && z.lib) : [],
      somme = Z.length > 1 ? R0.total : d.v, // plusieurs dépenses : leur somme, jamais la première seule
      vues = Z.filter((z) => z.deja && z.deja.banque),
      cat = Z.length === 1 && Z[0].cat !== 'À identifier' ? Z[0].cat : null,
      leQuand = (z) => (z.date === m.today ? "aujourd'hui" : z.date === b.addDays(m.today, -1) ? 'hier' : 'le ' + b.fj(z.date)),
      memeJour = Z.length > 0 && Z.every((z) => z.date === Z[0].date),
      quand = memeJour ? leQuand(Z[0]) : '',
      // « la semaine dernière », « en novembre » : une période finie, pas un jour. Rien ne se note à la date d'aujourd'hui
      plage = Z.some((z) => z.dateDite) ? null : C.periodes(C.norm(c.q), m, false).P.find((x) => x.a < x.b && x.b < m.today && !x.futur);
    if (plage && Z.length) {
      const L = NEO.base(m).L.filter((x) => x.v < 0 && x.date >= plage.a && x.date <= plage.b),
        elle = Z.length === 1 && L.filter((x) => Math.abs(x.v + d.v) < 0.5 && (!cat || x.cat === cat)).pop(),
        pareils = cat ? L.filter((x) => x.cat === cat) : [],
        // une période que ta banque a déjà toute racontée : il n'y a plus rien à noter
        vieille = b.diffDays(plage.b, m.connuLe) > 7,
        quoi = Z.length > 1 ? 'ces ' + Z.length + ' paiements ' : 'de paiement de ' + PX(d.v) + (cat ? dans(cat) : '') + ' ';
      return {
        gros: somme,
        court: elle ? 'déjà comptée' : vieille ? 'pas vu' : 'quel jour ?',
        phrase: elle
          ? "<b>Déjà comptée.</b> Ta banque l'a vue : " + e(NEO.joli(elle.o)) + ', ' + P(-elle.v) + ', ' + leJour(elle.date) + '.'
          : vieille
            ? '<b>Je ne le vois pas.</b> Je ne trouve pas ' + quoi + e(plage.nom) + ', et ta banque a déjà tout dit sur ces jours-là.'
            : '<b>Quel jour ?</b> Je ne vois pas ' +
              quoi +
              e(plage.nom) +
              '. Redis-le avec le jour, et je ' +
              (Z.length > 1 ? 'les' : 'le') +
              ' note.',
        notes: [
          elle || !cat
            ? ''
            : pareils.length
              ? 'Ce que je vois' +
                dans(cat) +
                ' ' +
                e(plage.nom) +
                ' : ' +
                P(-b.sum(pareils, (x) => x.v)) +
                ', en ' +
                b.plural(pareils.length, 'fois', 'fois') +
                '.'
              : 'Je ne vois rien' + dans(cat) + ' ' + e(plage.nom) + '.',
          elle ? "C'en est une autre ? Note-la quand même, avec son jour." : ''
        ].filter(Boolean),
        ops: elle ? [elle] : pareils,
        suites: suites(c, 'attend', 'jour'),
        n: Math.max(1, pareils.length)
      };
    }
    if (vues.length === 1 && Z.length === 1 && vues[0].deja.doute) {
      const o = vues[0].deja.o;
      return {
        gros: vues[0].montant,
        court: 'la même ?',
        phrase: "<b>C'est la même ?</b> Ta banque a compté " + P(vues[0].montant) + ' ' + leJour(o.date) + ' : ' + e(NEO.joli(o)) + '.',
        notes: ["Si c'est elle, rien à noter. Sinon, note la tienne : je compterai les deux."],
        act: ['Non, note la mienne', 'ph-ouvrir', ecrit(c.q) + ' data-autre="1"'],
        ops: NEO.base(m).L.filter((x) => o === x.o),
        suites: suites(c, 'jour', 'attend'),
        n: 1
      };
    }
    if (Z.length && vues.length === Z.length)
      return {
        gros: R0.achats.reduce((s, z) => s + z.montant, 0),
        court: 'déjà comptée',
        phrase:
          "<b>Déjà comptée.</b> Ta banque l'a vue : " +
          vues.map((z) => e(NEO.joli(z.deja.o)) + ', ' + P(z.montant) + ', ' + leJour(z.deja.o.date)).join(' ; ') +
          '.',
        notes: ["C'en est une autre ? Note-la quand même : je compterai les deux."],
        act: ['La noter quand même', 'ph-ouvrir', ecrit(c.q) + ' data-autre="1"'],
        ops: NEO.base(m).L.filter((x) => vues.some((z) => z.deja.o === x.o)),
        suites: suites(c, 'jour', 'attend'),
        n: vues.length
      };
    const E2 = R0.bons.length && !m.aveugle ? NEO.phrase.apres(R0) : null,
      prevue = NEO.plusTard && NEO.plusTard.prevue(C.norm(c.q), d.v),
      // ton contrat du mois, à son prix, et ta banque l'a déjà vu : ce n'est pas une dépense de plus
      vu =
        Z.length === 1 && prevue && prevue.r
          ? NEO.base(m)
              .L.filter((x) => x.v < 0 && x.cat === prevue.r.cat && x.mois === m.cur && Math.abs(x.v + d.v) < 0.5)
              .pop()
          : null;
    // une somme prévue une fois, et déjà partie
    const partie = prevue && prevue.fini ? dejaPaye(prevue.w.split(' ')) : null;
    if (partie)
      return {
        gros: -partie.v,
        court: 'déjà comptée',
        phrase: "<b>Déjà comptée.</b> C'est « " + e(partie.nom) + ' », ' + P(-partie.v) + ', payé ' + leJour(partie.date) + '.',
        notes: ["C'en est une autre ? Note-la quand même."],
        act: ['La noter quand même', 'ph-ouvrir', ecrit(c.q)],
        ops: NEO.base(m).L.filter((x) => partie.id && x.id === partie.id),
        suites: suites(c, 'attend', 'jour'),
        n: 1
      };
    if (vu)
      return {
        gros: -vu.v,
        court: 'déjà comptée',
        phrase: "<b>Déjà comptée.</b> Ta banque l'a vue : " + e(NEO.joli(vu.o)) + ', ' + P(-vu.v) + ', ' + leJour(vu.date) + '.',
        notes: ["C'en est une autre ? Note-la quand même."],
        act: ['La noter quand même', 'ph-ouvrir', ecrit(c.q)],
        ops: [vu],
        suites: suites(c, 'attend', 'jour'),
        n: 1
      };
    // « j'ai viré 50 € à… » : le nom de la personne, puis la catégorie où tu ranges ses virements
    const versQui =
        Z.length === 1
          ? C.entites(C.norm(c.q), m, false).E.filter(
              (x) => x.t === 'march' && x.g && x.g.L.some((o) => o.type === 'virement' && o.v < 0)
            )[0]
          : null,
      aQui =
        versQui && / (?:a|pour) /.test(C.norm(c.q))
          ? versQui.v[0] === NEO.plat(b.PERSO.proche).toUpperCase().trim()
            ? b.PERSO.proche
            : versQui.g.nom
          : null;
    return {
      gros: somme,
      court: 'à noter',
      phrase:
        (Z.length > 1
          ? '<b>Je note ces ' +
            Z.length +
            ' dépenses ?</b> ' +
            b.etListe(
              Z.map((z) => PX(z.montant) + (z.cat && z.cat !== 'À identifier' ? dans(z.cat) : '') + (memeJour ? '' : ' ' + leQuand(z)))
            ) +
            ', ' +
            PX(somme) +
            ' en tout'
          : '<b>Je note ça ?</b> ' + PX(d.v)) +
        (aQui ? ' à ' + e(aQui) + (cat && !cat.includes(aQui) ? ', dans « ' + e(cat) + ' »' : '') : cat ? dans(cat) : '') +
        (quand ? ', ' + quand : '') +
        '.' +
        (E2
          ? E2.ap.reste >= 0
            ? ' Il te resterait ' + P(E2.ap.parJour) + (F.jours > 1 ? " par jour, jusqu'à ta paye." : " pour aujourd'hui.")
            : ' Après ça, il te manquerait ' + P(-E2.ap.reste) + " jusqu'à ta paye."
          : ''),
      notes: [
        sansPrix.length
          ? b.etListe(sansPrix.map((z) => '« ' + e(z.lib) + ' »')) +
            (sansPrix.length > 1 ? " n'ont pas de prix" : " n'a pas de prix") +
            ' dans ta phrase : ajoute-le, et je ' +
            (sansPrix.length > 1 ? 'les' : 'la') +
            ' note aussi.'
          : '',
        prevue
          ? "C'est une somme déjà prévue, « " +
            e(prevue.nom) +
            ' » : ' +
            // après ta paye, elle n'est pas encore mise de côté : la payer maintenant prend sur ces jours-ci
            (() => {
              const cote = F.list.some(
                  (x) =>
                    Math.abs(x.montant - d.v) < (prevue.r ? 0.5 : 0.005) &&
                    (prevue.r ? !x.e && x.cat === prevue.r.cat : x.e && String(x.e.date).slice(0, 10) === prevue.le)
                ),
                T = NEO.T,
                i =
                  cote || !prevue.r
                    ? -1
                    : T.obl.findIndex(
                        (L, k) =>
                          k > T.auj &&
                          L &&
                          L.some((x) => x.type !== 'paye' && !x.e && x.cat === prevue.r.cat && Math.abs(x.montant - d.v) < 0.5)
                      ),
                le = prevue.le || (i > 0 ? T.date(i) : '');
              return cote || !le
                ? 'elle était mise de côté, je ne la compte pas deux fois.'
                : "je l'attendais le " + b.fj(le) + ', après ta paye. Je ne la compte pas deux fois.';
            })()
          : '',
        'Un paiement par carte arrive ici tout seul, en un ou deux jours. Le noter te met à jour tout de suite, et je ne le compte jamais deux fois.'
      ],
      act: ['Noter cette dépense', 'ph-ouvrir', ecrit(c.q)],
      ops: [],
      suites: [
        Z.length > 1 ? null : ['Mes paiements de ' + (d.v % 1 ? b.eur(d.v) : b.eur0(d.v)), vers(c, 'depense', {prix: d.v})],
        d.court ? ['Est-ce que je peux ?', vers(c, 'acheter', {prix: d.v})] : null
      ]
        .filter(Boolean)
        .concat(suites(c, 'jour', 'attend')),
      n: 1
    };
  };
  // le jour même passe, la suite non : dire les deux
  const puis = (i, J, dire) => {
    const T = NEO.T,
      x = allures(T.A[i], T.Bas[i]);
    return J && (x.oui !== J.al.oui || x.si !== J.al.si || (dire && !J.al.oui && Math.abs(T.A[i] - J.h) + Math.abs(T.Bas[i] - J.l) > 5))
      ? ', puis ' + entre(J.l, J.h) + ' au plus bas avant la paye suivante'
      : '';
  };
  R.payer = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      X = ou(),
      F = X.F,
      D = c.du;
    // « mes factures en janvier », « mes dettes en mars » : tout ce qui part dans cette période
    if (D.per && (D.tout || D.dettes)) {
      const p = D.per,
        a = Math.max(T.auj + 1, T.idx(p.a)),
        fin = Math.min(T.N - 1, T.idx(p.b)),
        L = [];
      // « mes abonnements » : ceux-là seulement ; « mes factures » : tout, sauf l'argent à rendre à tes proches
      const va = (o) => o.type !== 'paye' && (D.g === 'facture' ? o.type !== 'dette' : !D.g || o.type === D.g),
        quoi = {fixe: "d'abonnements", dette: 'à rendre'}[D.g];
      for (let i = a; i <= fin; i++) (T.obl[i] || []).forEach((o) => va(o) && L.push({i, o}));
      const t = b.r2(L.reduce((x, y) => x + Math.abs(y.o.montant), 0)),
        avant = T.date(fin) < m.payDate,
        J = jusquePaye(L.length ? L[0].i : a, fin), // à partir du premier paiement de la période, pas du 1er du mois
        oui = !t || (avant ? !X.q : J.al.oui),
        si = !t || avant ? '' : J.al.si;
      return {
        gros: t,
        court: !t ? 'rien' : oui ? 'oui' : si ? 'oui, ' + si : 'non',
        phrase: t
          ? (oui ? '<b>Oui.</b> ' : si ? '<b>Oui, ' + si + '.</b> ' : '<b>Pas encore.</b> ') +
            maj(e(p.nom)) +
            ', ' +
            (L.length > 1
              ? P(t) + (quoi ? ' ' + quoi : '') + ' doivent partir en ' + b.plural(L.length, 'paiement', 'paiements')
              : 'un seul paiement : ' +
                P(t) +
                (L[0].o.type === 'dette' ? ' à ' : ', ') +
                e(quiPaye(L[0].o)) +
                ', le ' +
                b.fj(T.date(L[0].i))) +
            '. ' +
            (avant
              ? oui
                ? 'Cet argent est déjà mis de côté dans mes calculs : il te reste ' + P(F.reste) + ' sans y toucher.'
                : maj(danger(X))
              : 'Au plus bas avant ta paye du ' + b.fj(J.le) + ', tu aurais ' + entre(J.l, J.h) + '.')
          : '<b>Rien ' + (D.dettes ? 'à rendre ' : 'à payer ') + e(p.nom) + '.</b>',
        notes: [t && avant ? (X.q ? vise(X) : maj(danger(X))) : t && Math.abs(J.h - J.l) >= 5 ? J.al.note : ''],
        due: L.map((x) => Object.assign({}, x.o, {date: T.date(x.i)})),
        ops: [],
        ligne: [T.auj, Math.min(T.N - 1, fin + 5)],
        suites: suites(c, 'attend', 'risque', 'quoi'),
        n: L.length,
        prevu: true
      };
    }
    if (D.dettes) {
      const r = C.REP.dettes(vers(c, 'dettes')),
        R0 = m.dettes.reste,
        N = []
          .concat(...m.dettes.list.map((x) => (x.prochaines || []).map((y) => ({d: String(y.date).slice(0, 10), v: b.n(y.montant)}))))
          .sort((x, y) => (x.d < y.d ? -1 : 1)),
        i = N[0] ? T.idx(N[0].d) : -1;
      if (R0 > 0) {
        const libre = Math.max(0, F.reste),
          J = i > 0 && i < T.N ? jusquePaye(i) : null,
          apres = b.r2(libre - R0),
          tient = apres >= F.scen[1].parJour * F.jours; // tout rendre d'un coup, et vivre comme d'habitude jusqu'à la paye
        r.court = tient ? 'oui' : libre >= R0 ? 'oui, mais risqué' : "pas d'un coup";
        r.phrase =
          (tient
            ? "<b>Oui, d'un coup.</b> Tu dois encore " + PX(R0) + ', et tu as ' + P(libre) + ' de libres.'
            : libre >= R0
              ? "<b>Tu as de quoi, mais c'est risqué.</b> Tu dois encore " +
                PX(R0) +
                ' : il ne te resterait que <b>' +
                P(apres) +
                '</b> ' +
                (F.jours > 1 ? 'pour ' + b.plural(F.jours, 'jour') : "pour aujourd'hui") +
                '.'
              : "<b>Pas d'un coup :</b> tu dois encore " + PX(R0) + ', et tu as ' + P(libre) + ' de libres.') +
          (i > 0 && i < T.N && N[0]
            ? ' Le prochain versement, ' +
              PX(N[0].v) +
              ' le ' +
              b.fj(N[0].d) +
              (J.al.oui ? ', passe' : J.al.si ? ', passe ' + J.al.si : ', ne passe pas encore') +
              ' : après lui, tu devrais avoir ' +
              entre(T.Bas[i], T.A[i]) +
              puis(i, J) +
              '.'
            : '');
      }
      return r;
    }
    if (D.tout) {
      const manque = / manqu\w+ /.test(C.norm(c.q || ''));
      return {
        gros: F.reste,
        court: X.q ? 'non' : manque ? 'rien' : 'oui',
        phrase: X.q
          ? (manque ? '' : '<b>Pas encore.</b> ') + maj(danger(X))
          : (manque ? '<b>Rien ne te manque.</b>' : '<b>Oui.</b>') +
            ' Tout ce qui doit tomber avant ta paye' +
            (F.tot ? ' (' + P(F.tot) + ')' : '') +
            ' est couvert, et il te reste <b>' +
            P(F.reste) +
            '</b>.',
        notes: [X.q ? vise(X) : maj(danger(X))],
        due: F.list,
        ops: [],
        preuve: 'promis',
        suites: suites(c, 'attend', 'jour', 'risque'),
        n: F.list.length,
        prevu: true
      };
    }
    if (D.fini) {
      const f = (D.fini.faits || [])
        .map((x) => x.date)
        .concat((D.fini.autrement || []).map((x) => String(x.date).slice(0, 10)))
        .sort()
        .pop();
      return {
        gros: 0,
        court: 'tout est rendu',
        phrase:
          '<b>Tu ne dois plus rien à ' +
          e(D.fini.nom) +
          '.</b> Tu as tout rendu : ' +
          PX(D.fini.rendu) +
          (f ? ', le dernier versement ' + leJour(f) : '') +
          '.',
        notes: [
          m.dettes.reste > 0
            ? 'Il te reste ' +
              PX(m.dettes.reste) +
              ' à rendre à ' +
              b.etListe(m.dettes.list.filter((x) => x.reste > 0).map((x) => e(C.aLui(x.nom)))) +
              '.'
            : ''
        ],
        ops: NEO.base(m)
          .L.filter((x) => (D.fini.faits || []).some((y) => y.id === x.id))
          .reverse(),
        suites: [['Mes dettes', vers(c, 'dettes')]].concat(suites(c, 'attend', 'jour')),
        n: (D.fini.faits || []).length
      };
    }
    if (D.paye)
      return {
        gros: -D.paye.v,
        court: 'déjà payé',
        phrase: "<b>C'est déjà payé :</b> " + e(D.paye.nom) + ', ' + P(-D.paye.v) + ', ' + leJour(D.paye.date) + '.',
        notes: [prete(D), m.aveugle ? '' : maj(danger(X))],
        due: (D.rendre || []).map((x) => Object.assign({}, x.o, {date: T.date(x.i)})),
        ops: NEO.base(m).L.filter((x) => D.paye.id && x.id === D.paye.id),
        suites: suites(c, 'attend', 'jour', 'risque'),
        n: 1
      };
    const {i, o} = D.L[0],
      qui = quiPaye,
      d = T.date(i),
      v = Math.abs(o.montant),
      avant = d < m.payDate || o.retard,
      hi = T.A[i],
      lo = T.Bas[i],
      J = avant ? null : jusquePaye(i),
      al = J ? J.al : allures(hi, lo),
      oui = avant ? !X.q : al.oui,
      si = avant ? '' : al.si,
      mq = / manqu\w+ /.test(C.norm(c.q || ''));
    return {
      gros: v,
      court: mq
        ? oui
          ? 'rien'
          : si
            ? 'rien, ' + si
            : avant
              ? P(X.q.v)
              : P0(-Math.max(J.h, J.l))
        : oui
          ? 'oui'
          : si
            ? 'oui, ' + si
            : 'non',
      phrase:
        (mq
          ? oui
            ? '<b>Rien ne te manque.</b> '
            : si
              ? '<b>Rien, ' + si + '.</b> '
              : avant
                ? ''
                : '<b>Il te manquerait ' + entre(-J.h, -J.l) + '.</b> '
          : oui
            ? '<b>Oui.</b> '
            : si
              ? '<b>Oui, ' + si + '.</b> '
              : '<b>Pas encore.</b> ') +
        (o.type === 'dette' ? PX(v) + ' à rendre à ' + e(qui(o)) : maj(e(qui(o))) + ' : ' + PX(v)) +
        ', ' +
        (o.retard ? 'pas encore passé' : 'le ' + b.fj(d)) +
        '. ' +
        (avant
          ? oui
            ? 'Cet argent est déjà mis de côté dans mes calculs : il te reste ' + P(F.reste) + ' sans y toucher.'
            : maj(danger(X))
          : 'Une fois payé, tu devrais avoir ' + entre(lo, hi) + ' sur ton compte' + puis(i, J, mq) + '.'),
      notes: [
        D.L.length > 1
          ? (D.L[1].i < i ? 'Et aussi : ' : 'Ensuite : ') +
            B().etListe(
              D.L.slice(1, 4).map(
                (x, k) => (qui(x.o) === qui(D.L[k].o) ? '' : e(qui(x.o)) + ', ') + PX(Math.abs(x.o.montant)) + ' le ' + b.fj(T.date(x.i))
              )
            ) +
            '.'
          : '',
        avant ? (X.q ? vise(X) : maj(danger(X))) : Math.abs(hi - lo) < 5 ? '' : al.note
      ],
      due: D.L.slice(0, 6).map((x) => Object.assign({}, x.o, {date: T.date(x.i)})),
      ops: [],
      ligne: [T.auj, Math.min(T.N - 1, i + 15)],
      suites: suites(c, 'attend', 'risque', 'quoi'),
      n: D.L.length,
      prevu: true
    };
  };
  /* Deux allures : tes enveloppes tenues (a), ton rythme actuel (y). Le plus souvent tes enveloppes font mieux, mais pas toujours :
     quand tu dépenses moins qu'elles, c'est ton rythme qui fait le haut. */
  const allures = (a, y) => ({
    oui: a >= 0 && y >= 0,
    si: a >= 0 && y >= 0 ? '' : a >= 0 ? 'si tu tiens tes enveloppes' : y >= 0 ? 'si tu gardes ton rythme actuel' : '',
    note:
      a >= y
        ? 'Le haut : si tu tiens tes enveloppes. Le bas : à ton rythme actuel.'
        : 'Le haut : à ton rythme actuel. Le bas : si tu dépenses tout ce que prévoient tes enveloppes.'
  });
  /* Une somme payée ce jour-là pèse jusqu'à la paye suivante : c'est la veille, au plus bas, qu'on voit si ça passe */
  const jusquePaye = (i, fin) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      d = T.date(fin == null ? i : fin);
    let k = m.payMois,
      h = T.A[i],
      l = T.Bas[i];
    while (m.payeLe(k) <= d) k = b.nextM(k);
    for (let j = i, z = Math.min(T.N, T.idx(m.payeLe(k))); j < z; j++) {
      h = Math.min(h, T.A[j]);
      l = Math.min(l, T.Bas[j]);
    }
    return {h, l, le: m.payeLe(k), al: allures(h, l)};
  };
  const entre = (a, z) =>
    Math.abs(a - z) < 5 ? 'environ ' + P0((a + z) / 2) : 'entre ' + P0(Math.min(a, z)) + ' et ' + P0(Math.max(a, z));
  R.gagne = (c) => {
    const b = B(),
      m = M(),
      L = NEO.base(m).L.filter((x) => x.k === 'revenu' && (x.cat === 'Revenus' || x.cat === 'Salaire')),
      d = L[L.length - 1],
      an = m.months.filter((x) => x < m.cur && x <= m.vuMois).slice(-12),
      p12 = b.payesPour(m, an),
      sal = p12.tot,
      autre = b.sum(an, (x) => (m.stat[x] ? m.stat[x].aides + m.stat[x].extra : 0)),
      p = C.REP.paye(vers(c, 'paye')),
      ref = m.salaireMois(m.payMois),
      // une absence, une retenue : ta dernière paye n'est pas ce que tu gagnes d'habitude
      w = d && d.v < ref * 0.975 && NEO.fiche ? NEO.fiche.raisons(d.o) : null;
    return {
      gros: w ? ref : d ? d.v : ref,
      phrase: w
        ? 'Environ <b>' +
          P0(ref) +
          '</b> net par mois. Ta dernière paye, <b>' +
          P(d.v) +
          '</b> le ' +
          b.fj(d.date) +
          ', était plus basse : ' +
          w.texte +
          '.'
        : d
          ? '<b>' + P(d.v) + '</b> net par mois : ta dernière paye, le ' + b.fj(d.date) + '.'
          : "Je n'ai pas encore vu de paye sur ton compte. La prochaine : <b>" + P(m.salaireMois(m.payMois)) + '</b>.',
      notes: [
        'La prochaine : <b>' +
          P(m.salaireMois(m.payMois)) +
          '</b>, ' +
          (m.payAttendue ? 'elle ' + m.payDit : 'vers le ' + b.fj(m.payPrevue)) +
          '.',
        an.length > 5
          ? 'Sur les ' +
            an.length +
            ' derniers mois complets : ' +
            P0((sal + autre) / an.length) +
            ' par mois en moyenne' +
            (autre > 0 ? ', dont ' + P0(autre / an.length) + " d'aides et d'autres rentrées" : '') +
            '.' +
            (p12.dit ? ' ' + p12.dit : '')
          : '',
        "« Net », c'est ce qui arrive sur ton compte, impôt déjà retiré."
      ],
      cles: p && p.cles,
      ops: L.slice().reverse(),
      opsVu: 6,
      preuve: 'gagne',
      suites: [
        ['Ma prochaine paye', vers(c, 'paye')],
        ['Suis-je bien payé ?', vers(c, 'bienpaye', {ton: 'juge'})],
        ["Combien j'ai gagné cette année ?", vers(c, 'recu', {per: [C.aPer(m.cur.slice(0, 4))]})],
        ['Gagner plus', vers(c, 'gagner')]
      ],
      n: L.length
    };
  };
  const A_RENDRE = /\b(?:depot|garantie|caution|rembours\w*|recuper\w*|restitu\w*|reclam\w*|trop percu|oublies?|dormants?)\b/;
  R.doit = (c) => {
    const b = B(),
      L = PT()
        ? PT()
            .liste(M())
            .filter((p) => p.active && A_RENDRE.test(NEO.plat(p.nom + ' ' + (p.titre || ''))))
            .sort((x, y) => y.attendu - x.attendu)
        : [];
    return {
      gros: L.length,
      court: L.length ? b.plural(L.length, 'somme') + ' à récupérer ?' : 'je ne peux pas le savoir',
      phrase:
        "<b>Je ne peux pas le savoir :</b> ton compte me dit ce qui entre et ce qui sort, pas ce qu'on te doit." +
        (L.length
          ? ' Mais ' +
            b.plural(L.length, 'somme est peut-être à récupérer', 'sommes sont peut-être à récupérer') +
            ' : ' +
            (L.length > 1 ? 'les voici.' : 'la voici.')
          : ''),
      html: L.length
        ? '<div class="n-liste">' +
          L.slice(0, 5)
            .map((p) =>
              NEO.ligne(e(p.nom), p.inconnu ? 'montant inconnu' : PX(p.gain), {
                puce: '#f1c45c',
                sous: NEO.tresor.TEMPS(p.E.minutes) + ' à y passer',
                act: 'fp-fiche',
                data: ' data-id="' + e(p.id) + '"'
              })
            )
            .join('') +
          '</div>'
        : '',
      notes: ["Quelqu'un te doit de l'argent ? Écris-le-moi avec son nom et la somme : ton agent le suivra."],
      ops: [],
      suites: [['Ce que je dois, moi', vers(c, 'dettes')]].concat(suites(c, 'quoi')),
      n: 0
    };
  };

  /* ---------- 11. merci, t'es nul, t'es qui, c'est faux, d'où ça vient ---------- */
  R.merci = (c) => {
    const nuit = /\b(?:nuit|soiree|journee|plus|demain|bientot|revoir|bye|ciao|tchao)\b/.test(c.s0 || '') && !/\bmerci\b/.test(c.s0 || '');
    return {
      gros: null,
      court: nuit ? 'à bientôt' : 'avec plaisir',
      phrase: nuit ? '<b>À bientôt.</b> Je garde un œil sur ton compte.' : '<b>Avec plaisir.</b> Autre chose ?',
      ops: [],
      leger: 1,
      suites: suites(c, 'jour', 'neuf', 'quoi'),
      n: 0
    };
  };
  R.nul = (c) => ({
    gros: null,
    court: 'dis-moi ce qui cloche',
    phrase:
      '<b>Dis-moi ce qui cloche, je le corrige.</b> Un chiffre qui te paraît faux, une réponse à côté, un écran pas clair : écris-le ici avec tes mots.',
    notes: ['Si je ne sais pas répondre, ta phrase part à ton agent, et il apprend pour la prochaine fois.'],
    ops: [],
    leger: 1,
    suites: [
      ['Un chiffre est faux', vers(c, 'faux')],
      ['Je ne comprends pas la page', vers(c, 'perdu')],
      ["D'où viennent les chiffres ?", vers(c, 'origine')]
    ],
    n: 0
  });
  R.qui = (c) => {
    const b = B(),
      m = M(),
      W = NEO.vigie(),
      S = window.MESURES ? Object.keys(MESURES.ANNUAIRE).length : 0;
    return {
      gros: null,
      court: 'ton agent budget',
      phrase:
        "<b>Je suis ton agent budget.</b> Je lis ce que dit ta banque, je recalcule tout, je te préviens avant que ça coince, et je cherche comment te faire gagner de l'argent.",
      notes: [
        'Derrière cette page : ' +
          m.ops.length.toLocaleString('fr-FR') +
          ' opérations lues, ' +
          W.tous.length +
          ' veilleurs qui regardent ton compte' +
          (S ? ', ' + S + ' sources publiques' : '') +
          '.',
        "Les réponses rapides sont calculées ici, sur ton appareil. Pour le reste, c'est Claude, une intelligence artificielle, qui te répond.",
        'Je ne touche jamais à ton argent : je ne peux ni payer, ni virer.'
      ],
      ops: [],
      leger: 1,
      suites: suites(c, 'quoi', 'bizarre').concat([
        ["D'où viennent les chiffres ?", vers(c, 'origine')],
        ['Gagner plus', vers(c, 'gagner')]
      ]),
      n: 0
    };
  };
  R.faux = (c) => {
    const b = B(),
      m = M(),
      A = m.audit,
      ids = new Set(((A && A.attente) || []).map((t) => t.id)),
      L = NEO.base(m)
        .L.filter((x) => x.id && ids.has(x.id))
        .reverse(),
      d = A ? b.r2(A.banque - m.solde) : 0,
      dit = {act: ['Donner mon solde', 'ph-ouvrir', ' data-t="solde "'], preuve: 'solde', ops: L, opsVu: 12, n: m.ops.length};
    return Object.assign(dit, {
      gros: m.solde,
      court: !A ? 'à vérifier' : A.explique ? 'je retombe au centime' : 'il y a un écart',
      phrase: !A
        ? "<b>Je ne peux pas encore vérifier :</b> ta banque ne m'a donné aucun solde."
        : A.explique
          ? '<b>Voilà ce que je sais.</b> ' +
            maj(b.quiDit(m.audit.source)) +
            ' disait ' +
            P(A.banque) +
            ' le ' +
            b.fj(A.date) +
            (Math.abs(d) < 0.005
              ? ' : je retombe dessus au centime.'
              : d > 0
                ? ". J'en ai retiré " + P(d) + ' déjà payés mais pas encore débités : ça fait <b>' + P(m.solde) + '</b>.'
                : '. Avec ' + P(-d) + ' déjà reçus depuis : ça fait <b>' + P(m.solde) + '</b>.')
          : '<b>Tu as raison de douter :</b> il y a ' +
            P(Math.abs(A.ecart)) +
            " d'écart entre ta banque et mes opérations. Donne-moi ton solde, je cherche d'où il vient.",
      notes: [
        "Ton appli de banque montre autre chose ? Donne-moi le chiffre qu'elle affiche : je recale tout et je te montre l'écart.",
        "C'est un autre chiffre ? Touche-le sur la page : je te montre de quoi il est fait, opération par opération."
      ],
      suites: [
        ["D'où viennent les chiffres ?", vers(c, 'origine')],
        ["C'est fiable ?", vers(c, 'fiab')]
      ].concat(suites(c, 'bizarre'))
    });
  };
  R.origine = (c) => {
    const b = B(),
      m = M(),
      A = m.audit,
      branche = !!(b.BANQ && b.BANQ.etat && b.BANQ.etat.etat === 'ok');
    return {
      gros: null,
      court: 'ta banque et toi',
      phrase:
        '<b>De ta banque, et de toi.</b> ' +
        (branche ? 'Je lis ton compte en lecture seule, tes relevés' : "Je lis les mails que ta banque t'envoie, tes relevés") +
        ', et ce que tu notes ici. Je ne peux ni payer, ni virer, ni retirer.',
      notes: [
        m.ops.length.toLocaleString('fr-FR') +
          ' opérations depuis ' +
          b.fml(m.months[0]) +
          (A && A.date ? ', et le solde de ta banque au ' + b.fj(A.date) : '') +
          '.',
        A && A.explique ? 'Chaque jour, je refais le total depuis le début : il retombe au centime sur le solde de ta banque.' : '',
        'Les prix, les offres et les barèmes viennent de pages publiques, avec leur lien à chaque fois.'
      ],
      ops: [],
      leger: 1,
      suites: [
        ["C'est fiable ?", vers(c, 'fiab')],
        ['Qui voit mes chiffres ?', vers(c, 'prive')],
        ['Un chiffre est faux', vers(c, 'faux')]
      ],
      n: 0
    };
  };
  R.prive = (c) => ({
    gros: null,
    court: 'toi et ton agent',
    phrase: "<b>Toi, et ton agent.</b> Tes chiffres sont dans un espace privé à ton nom, sur GitHub, qui ne s'ouvre qu'avec ta clé.",
    notes: [
      'Cette page est publique, mais elle est vide : elle ne contient aucun de tes chiffres. Elle va les chercher avec la clé gardée dans cet appareil.',
      "Quelqu'un qui tient ton téléphone déverrouillé les verrait : l'œil, en haut de l'écran, cache les montants."
    ],
    ops: [],
    leger: 1,
    act: [NEO.pref.discret ? 'Montrer les montants' : 'Cacher les montants', 'ou-cacher'],
    suites: [["D'où viennent les chiffres ?", vers(c, 'origine')]].concat(suites(c, 'bilan')),
    n: 0
  });

  /* ---------- 12. perdu, à bout, en danger ---------- */
  R.perdu = (c) => {
    const b = B(),
      m = M(),
      X = ou(),
      F = X.F;
    return {
      gros: F.parJour,
      phrase: X.q
        ? "Une seule chose compte aujourd'hui : " + b.min1(danger(X))
        : 'Un seul chiffre compte : <b>' +
          P(F.parJour) +
          "</b>. C'est ce que tu peux dépenser " +
          (seul(F) ? "aujourd'hui, dernier jour avant ta paye." : 'chaque jour ' + m.payJusqua + '.'),
      html:
        '<ol class="et-pas"><li><b>Ton solde</b> ' +
        P(m.solde) +
        ' : ce que tu as ' +
        b.surCompte(m) +
        '.</li><li><b>Moins ce qui doit tomber</b> ' +
        P(F.tot) +
        ' : ce qui est déjà promis avant ta paye.</li><li><b>Égale ton argent libre</b> ' +
        P(F.reste) +
        (F.reste >= 0
          ? seul(F)
            ? " : pour aujourd'hui."
            : ' : à partager entre les ' + b.plural(F.jours, 'jour') + ' qui restent.'
          : " : c'est ce qui manque.") +
        '</li></ol>',
      notes: ["Un mot souligné de petits points se touche : je te l'explique. Et tu peux me parler comme à un ami."],
      act: ['Comment lire cette page', 'ou-aide'],
      ops: [],
      preuve: 'parJour',
      suites: suites(c, 'quoi', 'attend', 'bizarre', 'bilan'),
      n: m.ops.length
    };
  };
  const PCB = 'https://solidarites.gouv.fr/point-conseil-budget-pcb';
  R.aidants = (c) => {
    const X = ou();
    return {
      gros: null,
      court: 'un point conseil budget',
      phrase:
        "<b>Un point conseil budget</b> : gratuit, confidentiel, ouvert à tous, même sans dettes. Quelqu'un regarde tes comptes avec toi et peut parler à tes créanciers.",
      notes: [
        "Où tu en es aujourd'hui : " + b2(danger(X) || faits(X)),
        "Plus on en parle tôt, plus il y a de solutions : une somme décalée avant la date coûte moins cher qu'un paiement refusé."
      ],
      act: ['Trouver le plus proche', 'g-source', ' data-u="' + PCB + '"'],
      ops: [],
      suites: suites(c, 'quoi', 'attend').concat([['Mes dettes', vers(c, 'dettes')]]),
      n: 0,
      source: 'Ministère des Solidarités, page relue le 23 décembre 2026.'
    };
  };
  const b2 = (t) => B().min1(t);
  R.detresse = () => ({
    gros: null,
    court: '3114',
    phrase:
      "<b>Toi d'abord, l'argent après.</b> Appelle le <b>3114</b> : c'est gratuit, jour et nuit, partout en France et outre-mer. Quelqu'un te répond et t'écoute.",
    html: '<div class="d-boutons"><a class="d-bt fort" href="tel:3114">Appeler le 3114</a></div>',
    notes: [
      'Si tu es en danger maintenant : le 15 ou le 112.',
      "Tes comptes peuvent attendre. Rien de ce qui est ici n'est sans solution."
    ],
    ops: [],
    leger: 1,
    seul: 1,
    suites: [],
    n: 0,
    source: 'Numéro national de prévention du suicide, vérifié sur sante.fr le 23 décembre 2026.'
  });

  /* ---------- 13. se faire connaître du cerveau ---------- */
  Object.keys(R).forEach((k) => (C.REP[k] = R[k]));
  const NOMS = {
      etat: 'Ta situation',
      louche: 'Rien de bizarre ?',
      vol: 'Carte volée ou paiement inconnu',
      ceci: "C'est quoi ?",
      objet: "C'est quoi ?",
      neuf: 'Quoi de neuf',
      conseil: 'Que faire',
      moins: 'Dépenser moins',
      attend: "Ce qui t'attend",
      credit: 'Tes crédits',
      autorise: 'Découvert autorisé',
      rare: "Hors de l'ordinaire",
      perdu: 'Comment lire cette page',
      manque: 'Ce qui te manque',
      aidants: "Quelqu'un pour t'aider",
      detresse: 'Le 3114',
      limite: 'Pourquoi ce chiffre',
      envie: 'Je peux ?',
      payer: 'Je peux payer ?',
      repete: 'Ce qui revient',
      gagne: 'Ce que tu gagnes',
      doit: "Ce qu'on te doit",
      merci: 'Avec plaisir',
      nul: 'Ce qui cloche',
      qui: 'Ton agent',
      faux: 'Un chiffre faux ?',
      origine: "D'où viennent tes chiffres",
      prive: 'Tes données',
      sec: 'Pourquoi à sec',
      progres: "Est-ce que j'économise ?",
      date: "Aujourd'hui",
      frais: 'Frais bancaires',
      cote: 'Ton argent de côté',
      refus: 'Carte refusée',
      avale: 'Carte avalée',
      vire: 'Virements reçus',
      rendu: 'Remboursements reçus',
      noter: 'À noter',
      tarif: "Le prix d'une chose",
      rappel: 'Un rappel',
      bienpaye: 'Es-tu bien payé ?'
    },
    TON = {bilan: 'Ta situation', rouge: 'À découvert ?', risque: 'Ce que tu risques'},
    TON_R = {plafond: 'Le plafond de ta carte'},
    TON_P = {trop: 'Dépenser plus que tu gagnes', sens: 'Ton compte, monte ou descend ?', mieux: "Est-ce que ça s'améliore ?"};
  const sait = (c) => Object.prototype.hasOwnProperty.call(NOMS, c.m);
  // « Je peux payer ? · Loyer · juillet 2027 »
  const dequoi = (D) =>
    [
      D.L
        ? quiPaye(D.L[0].o)
        : D.paye
          ? D.paye.nom
          : D.fini
            ? D.fini.nom
            : D.dettes
              ? 'tes dettes'
              : D.g === 'fixe'
                ? 'tes abonnements'
                : D.g === 'facture'
                  ? 'tes factures'
                  : '',
      D.per && !D.paye && !D.fini ? D.per.nom.replace(/^en /, '') : ''
    ]
      .filter(Boolean)
      .map((nom) => ({r: 'fixe', nom}));
  const compris = (c) =>
    [
      {
        r: 'm',
        nom:
          c.m === 'moins' && c.abos
            ? 'Abonnements à arrêter'
            : (c.m === 'repete' && c.ton === 'rythme' && 'Tenir ce rythme ?') ||
              (c.m === 'payer' && / manqu\w+ /.test(C.norm(c.q || '')) && 'Ce qui te manque') ||
              (c.m === 'etat' && TON[c.ton]) ||
              (c.m === 'bienpaye' && NOM_PAYE[c.ton]) ||
              (c.m === 'progres' && TON_P[c.ton]) ||
              (c.m === 'refus' && TON_R[c.ton]) ||
              (c.m === 'envie' && c.don && "Donner de l'argent ?") ||
              (c.rib && 'Ton RIB') ||
              (c.m === 'noter' &&
                {
                  solde: 'Ton solde',
                  sansprix: 'Il manque le prix',
                  autrui: "Payé par quelqu'un",
                  recu: 'Argent reçu',
                  rendu: 'Argent rendu',
                  prete: 'Argent à rendre',
                  preleve: 'Un prélèvement',
                  du: "De l'argent qu'on te doit"
                }[c.dit.g]) ||
              NOMS[c.m]
      }
    ].concat(
      c.prix != null && c.m !== 'repete' ? [{r: 'fixe', nom: B().eur(c.prix)}] : [],
      c.m === 'payer' && c.du ? dequoi(c.du) : [],
      c.m === 'envie' && c.aQui ? [{r: 'fixe', nom: c.aQui}] : [],
      c.m === 'repete' ? [{r: 'fixe', nom: repeteDit(c)}] : [],
      c.m === 'rare' ? (c.per || []).slice(0, 1).map((p, k) => ({r: 'p', k, nom: p.nom.replace(/^en /, '')})) : [],
      (c.ents || []).slice(0, 1).map((x) => ({r: 'fixe', nom: C.nomEnt(x)}))
    );
  /* ---------- le prix d'une chose ---------- */
  // « combien coûte un kebab ? », « un café, c'est combien ? » : je ne connais pas les prix des boutiques, seulement ce que tu paies
  const ART = '(?:un |une |des |le |la |les |l |du |de la |de l |d |ce |cette |ces )',
    AVANT_T = '^ (?:(?:et|alors|mais|sinon|dis moi|dis|au fait|en moyenne|salut|hey|euh) )*',
    TARIF_A = new RegExp(
      AVANT_T +
        '(?:combien (?:est ce que )?(?:ca |il |elle )?(?:coute\\w*|vaut|valent)(?: ca)?(?: en moyenne)?(?: pour)?|c est combien|ca (?:coute|vaut|fait) combien(?: pour)?|(?:c est |il est |ils sont )?(?:a )?quel(?:le)?s? (?:est |sont )?(?:le |les )?(?:prix|tarifs?)(?: moyens?)?(?: est)?|c est quoi (?:le |les )?(?:prix|tarifs?)(?: moyens?)?|(?:le |les |un )?(?:prix|tarifs?)(?: moyens?)?) (?:de |d |du )?(' +
        ART +
        '?[a-z0-9 ]{2,40}?) $'
    ),
    TARIF_B = new RegExp(
      AVANT_T +
        '(' +
        ART +
        '[a-z0-9 ]{2,40}?) (?:(?:c|ca) (?:est|coute|vaut|fait) combien|combien (?:ca|c) (?:coute|est|vaut|fait)|c est a quel prix|(?:a |c est )?quel prix|coute combien|vaut combien|combien) $'
    );
  // « kebab » tel que tu l'as écrit, avec ses accents et ses majuscules
  function telQuel(q, x) {
    const A = {a: 'aàâä', e: 'eéèêë', i: 'iîï', o: 'oôö', u: 'uùûü', c: 'cç', n: 'nñ'},
      r = new RegExp(
        x
          .trim()
          .split(' ')
          .map((w) => w.replace(/([a-z])(?=\d)/g, '$1 ?').replace(/[a-z]/g, (l) => (A[l] ? '[' + A[l] + ']' : l)))
          .join("[\\s'’-]+"),
        'i'
      ).exec(String(q || '').normalize('NFC'));
    return r ? r[0] : x.trim();
  }
  const DHABITUDE = / (?:d habitude|habituellement|normalement|en general|en moyenne|en temps normal|d ordinaire) /;
  function tarif(s0, q) {
    const hab = DHABITUDE.test(s0),
      s1 = hab ? s0.replace(DHABITUDE, ' ') : s0,
      m = s1.match(TARIF_A) || s1.match(TARIF_B);
    if (!m) return null;
    // « combien coûte un resto d'habitude ? » : ce que tu y laisses, toi ; un mot précis payé trois fois répond pareil
    const Eh = C.preciser(
      C.entites(' ' + m[1].trim() + ' ', M(), false).E.filter((y) => !y.corrige),
      s1
    );
    if (
      Eh.length === 1 &&
      !Eh[0].salaire &&
      /^(?:cat|march)$/.test(Eh[0].t) &&
      (hab || (Eh[0].etroit && /^(?:un|une) /.test(m[1].trim()))) &&
      C.uneFois(cadre({q, s0, m: 'moyenne', ents: Eh}))
    )
      return cadre({q, s0, m: 'moyenne', une: 1, ents: Eh});
    const x = m[1].trim(),
      auto = / (?:vaut|valeur|revente) /.test(s0) && /^(?:ma |la |cette )?(?:voiture|caisse|auto|bagnole)$/.test(x);
    if (/^(?:va|vont|a|ont|est|sont|augment\w*|mont\w*|baiss\w*|chang\w*|boug\w*)(?: |$)/.test(x)) return null; // « les prix vont augmenter » ne nomme aucune chose
    if (/ (?:va|vont|me|m|nous|rembours\w*|vers\w*|donn\w*|doi\w*|habituel\w*)(?= )/.test(' ' + x + ' ')) return null; // « la Sécu va me rembourser combien ? » : une phrase, pas une chose
    if (auto) return cadre({q, s0, m: 'tarif', chose: 'auto'});
    if (
      /^(?:mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|leurs?|ca|cela|tout|tous|toutes?|quoi|qui) /.test(x + ' ') ||
      /\b(?:depense\w*|achete\w*|paye\w*|mois|annee|semaine|jour|hier|vie|total|moyenne|tout)\b/.test(x)
    )
      return null;
    if (C.periodes(s0, M(), false).P.length) return null;
    if (/^(?:le |du |les |des )?(?:tabac|clopes?|cigarettes?|paquets?)$/.test(x) && / (?:prix|tarif) /.test(s0))
      return cadre({q, s0, m: 'tarif', chose: 'un paquet de tabac'});
    const E = C.entites(' ' + x + ' ', M(), false).E.filter((y) => !y.corrige),
      un = /^(?:un|une|d) /.test(x);
    // un commerçant, une personne, un poste entier (« le tabac », « les courses ») : tes vrais paiements répondent déjà
    // « le prix du pain » : le pain n'est pas tout le poste Courses
    const seulement =
      !/ (?:me|m|nous) /.test(s0) &&
      E.every(
        (y) => y.t === 'cat' && y.v.every((k) => !x.split(' ').some((w) => w.length > 3 && NEO.plat(k).includes(w.replace(/s$/, ''))))
      );
    // « combien coûte un mcdo ? » : ce que tu y laisses d'habitude
    if (un && E.length === 1 && E[0].t === 'march') return cadre({q, s0, m: 'tarif', chose: x, ents: E});
    if (E.some((y) => y.t === 'march' || y.t === 'grp') || (E.some((y) => y.t === 'cat') && !un && !seulement)) return null;
    if (/^(?:un |des |les )?(?:paquets? de )?(?:clopes?|cigarettes?)$/.test(x))
      return cadre({q, s0, m: 'tarif', chose: 'un paquet de tabac'});
    // « prix du café » : le « du » fait partie du nom
    return cadre({q, s0, m: 'tarif', chose: s0.includes(' du ' + x + ' ') ? 'du ' + x : x});
  }
  R.tarif = (c) => {
    const b = B(),
      X = NEO.base(M());
    if (c.chose === 'auto') {
      const v = M().profil.voiture || {},
        L = X.L.filter(
          (y) => y.v < 0 && /^(?:Essence|Entretien voiture|Assurance auto)/.test(y.cat) && (!v.achetee_le || y.date >= v.achetee_le)
        ),
        t = b.r2(L.reduce((a, y) => a - y.v, 0));
      return {
        gros: t,
        phrase:
          'Sa valeur de revente, je ne la connais pas. Ce que je sais : elle te coûte <b>' +
          P(t) +
          '</b>' +
          (v.achetee_le ? ' depuis le ' + b.fj(v.achetee_le) : '') +
          ', en ' +
          b.plural(L.length, 'paiement', 'paiements') +
          '.',
        notes: [
          "Pour sa valeur, regarde ce que demandent les annonces d'une voiture du même modèle, de la même année et du même kilométrage."
        ],
        ops: L.slice(-6).reverse(),
        suites: [['Mes dépenses de voiture', C.comprendre('mes dépenses de voiture', null, {})]]
      };
    }
    if (c.ents && c.ents[0] && c.ents[0].t === 'march') {
      const z = b.addDays(M().connuLe || M().today, -365),
        T1 = X.L.filter((y) => y.v < 0 && y.k === 'depense' && c.ents[0].v.includes(y.cle)),
        an = T1.filter((y) => y.date > z),
        L1 = an.length > 2 ? an : T1,
        V1 = L1.map((y) => -y.v).sort((p, r) => p - r),
        nom = e(C.nomEnt(c.ents[0])),
        d1 = L1[L1.length - 1];
      if (d1)
        return {
          gros: V1.length > 2 ? b.median(V1) : -d1.v,
          phrase:
            V1.length > 2
              ? 'Chez ' +
                nom +
                ", tu paies d'habitude <b>" +
                P(b.median(V1)) +
                '</b> : le milieu de tes ' +
                V1.length +
                ' paiements' +
                (L1 === an ? ' en un an' : ' depuis ' + b.fml(X.mois0 || L1[0].mois)) +
                '.'
              : 'Chez ' + nom + ', ton dernier paiement : <b>' + P(-d1.v) + '</b>, le ' + b.fj(d1.date) + ' ' + d1.date.slice(0, 4) + '.',
          notes: [
            V1.length > 2
              ? 'De ' + P(V1[0]) + ' à ' + P(V1[V1.length - 1]) + '. Le dernier : ' + P(-d1.v) + ', le ' + b.fj(d1.date) + '.'
              : '',
            'Je vois tes paiements, pas les prix de la carte.'
          ],
          ops: L1.slice(-6).reverse(),
          suites: [
            ['Tout ce que tu y as laissé', C.avec(c, {m: 'depense', chose: null})],
            ['Je peux y aller ?', C.comprendre('je peux acheter un repas à ' + Math.max(1, Math.round(b.median(V1))) + ' euros', null, {})]
          ],
          n: L1.length
        };
    }
    const x = telQuel(c.q, c.chose),
      nu = x.replace(/^(?:(?:une|un|des|les|le|du|de la|la|cette|ces|ce)\s+|de l['’]\s*|[ld]['’]\s*)/i, ''),
      faire = /^(?:d['’] ?)?(?:aller|partir|faire|avoir|passer|louer|changer|reparer|réparer|refaire|prendre|se |s['’])/i.test(x),
      de = /^(?:un|une) /i.test(x)
        ? "d'" + x
        : /^le /i.test(x)
          ? 'du ' + nu
          : /^les /i.test(x)
            ? 'des ' + nu
            : /^(?:du |de |d['’])/i.test(x)
              ? x
              : /^(?:la |l['’]|ce |cette |ces )/i.test(x)
                ? 'de ' + x
                : b.deN(nu),
      // les mots qui comptent : « un paquet de tabac » cherche tabac, « un billet pour Marseille » ne cherche rien
      lieux = C.entites(' ' + c.chose + ' ', M(), false).E.filter((y) => /^(?:ville|zone)$/.test(y.t)).length > 0,
      W = NEO.plat(nu)
        .split(' ')
        .filter(
          (w) =>
            w.length > 3 &&
            !/^(?:pour|avec|dans|chez|billets?|places?|paquets?|abonnements?|tickets?|entrees?|chambres?|seances?|boites?|bouteilles?|litres?|kilos?|repas|petite?s?|grande?s?|neuf|neuve|occasion|avion|train|nouveau|nouvelle|bon|bonne)$/.test(
              w
            )
        ),
      an = b.addDays(M().connuLe || M().today, -365),
      // « Tabac » est un poste d'un seul mot : il dit la chose ; « Coiffeur et vêtements » en mélange deux
      a = (y) => ' ' + NEO.plat(((y.o && y.o.libelle) || '') + ' ' + (/ /.test(y.cat) ? '' : y.cat)) + ' ',
      L0 =
        W.length && !lieux
          ? X.L.filter((y) => y.v < 0 && y.k === 'depense' && y.date > an && W.every((w) => a(y).includes(' ' + w.replace(/s$/, ''))))
          : [],
      // « combien coûte un resto ? » : aucun libellé ne le dit, mais tes repas dehors ont leur poste
      poste =
        L0.length || lieux
          ? null
          : (
              C.entites(' ' + NEO.plat(c.chose) + ' ', M(), false).E.filter(
                (y) => y.t === 'cat' && y.v.length === 1 && y.v[0] === 'Restauration rapide'
              )[0] || {v: []}
            ).v[0] || null,
      L = poste ? X.L.filter((y) => y.v < 0 && y.k === 'depense' && y.date > an && y.cat === poste) : L0,
      V = L.map((y) => -y.v).sort((p, r) => p - r),
      d = L[L.length - 1],
      q1 = V.length > 5 ? V[Math.floor(V.length * 0.25)] : 0,
      q3 = V.length > 5 ? V[Math.floor(V.length * 0.75)] : 0,
      rond = (v) => (v < 5 ? Math.max(1, Math.round(v)) : v < 30 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10),
      art = /^(?:un|une|des|le|la|les|du|ce|cette|ces) |^l['’]/i.test(x);
    return {
      gros: d ? -d.v : null,
      court: d ? undefined : 'Prix inconnu',
      phrase:
        'Le prix ' +
        (faire ? 'pour ' + e(x.replace(/^d['’] ?/i, '')) : e(de)) +
        ', je ne le connais pas : je vois tes paiements, pas les étiquettes des boutiques.' +
        (!d
          ? ''
          : (poste
              ? ' Ton dernier paiement en ' + e(b.min1(poste)) + ' : <b>'
              : W.includes(NEO.plat(d.cat))
                ? ' La dernière fois, tu as payé <b>'
                : ' Le dernier paiement où je lis « ' + e(telQuel(c.q, W.join(' '))) + ' » : <b>') +
            P(-d.v) +
            '</b>, le ' +
            b.fj(d.date) +
            '.'),
      notes: [
        q3 > q1 + 0.005
          ? 'La moitié de tes ' +
            V.length +
            (poste ? ' paiements en ' + e(b.min1(poste)) + " de l'année" : " achats de l'année") +
            ' sont entre ' +
            P(q1) +
            ' et ' +
            P(q3) +
            '.'
          : '',
        'Donne-moi son prix, et je te dis si ça passe avant ta paye.'
      ],
      ops: L.slice(-4).reverse(),
      suites: (d
        ? [...new Set([rond(-d.v / 2), Math.max(1, Math.round(-d.v)), rond(-d.v * 2)])].map((v) => [
            'À ' + b.eur0(v) + ', je peux ?',
            C.comprendre('je peux acheter ' + (art ? x : 'un ' + x) + ' à ' + v + ' euros', null, {})
          ])
        : []
      ).concat([["Combien je peux mettre aujourd'hui ?", C.comprendre("combien je peux dépenser aujourd'hui", null, {})]])
    };
  };
  C.REP.tarif = R.tarif;
  /* ---------- « rappelle-moi de… » ---------- */
  R.rappel = (c) => {
    // la date de ce dont on parle, si je la connais
    const x = (c.quoi || '').replace(/^(?:qu |que |de |d |pour |quand |avant )+/, ''),
      v = x.match(/^(?:je dois |il faut |faut )?(payer|rembourser|regler|rendre|virer)(?: (?:a|l argent a))? (.+)$/),
      r =
        x &&
        C.comprendre(
          v
            ? 'quand je dois ' + (v[1] === 'payer' || v[1] === 'regler' ? 'payer ' : 'rembourser ') + v[2] + ' ?'
            : "c'est quand " + x + ' ?',
          null,
          {}
        ),
      X =
        r && /^(?:contrats|contrat|paye|prochain|dettes)$/.test(r.m) && r.jourj !== 'inconnu' && !(r.ignores || []).length
          ? C.repondre(r)
          : null,
      // une dette : le prochain versement, pas la fin
      suite = X && r.m === 'dettes' ? (X.notes || []).find((y) => /^Prochain versement/.test(y)) : '';
    return {
      gros: null,
      court: 'ton agenda',
      phrase:
        "Je ne peux pas faire sonner ton téléphone. <b>Ton agenda, si</b> : toutes tes dates s'y ajoutent en une fois." +
        (suite ? ' ' + suite : X && X.phrase ? ' ' + X.phrase : ''),
      notes: ["Rappel la veille à 9 h pour un paiement, le matin même pour ta paye. Si une date change, il faut refaire l'ajout."],
      act: ['Ajouter mes dates à mon agenda', 'dossier', ' data-v="avenir" data-ancre="p6-agenda"'],
      ops: [],
      suites: [
        X ? ['Tout sur cette date', r] : null,
        ['Ce qui va partir', C.comprendre("qu'est-ce qui va partir avant ma paye ?", null, {})]
      ].filter(Boolean),
      leger: 1,
      n: 1
    };
  };
  C.REP.rappel = R.rappel;
  /* ---------- « je suis bien payé ? » : ta paye face à la loi ---------- */
  // Ici, seulement les règles publiques. Ton contrat, ce qu'on t'a écrit et le doute sont lus dans ta fiche privée (`donnees.salaire` d'une piste).
  // La part du SMIC d'un apprenti, par âge puis par année : service-public.gouv.fr (F2918), relu le 1er décembre 2026
  const GRILLE = [
      [18, [27, 39, 55], 'Avant 18 ans'],
      [21, [43, 51, 67], 'De 18 à 20 ans'],
      [26, [53, 61, 78], 'De 21 à 25 ans'],
      [199, [100, 100, 100], 'À partir de 26 ans']
    ],
    // l'accord de la branche Syntec du 28 juin 2011, à partir de 21 ans, par diplôme préparé (vérifié pour la licence seulement)
    BRANCHES = [[/licence|bachelor|\bl3\b/i, 'une licence', [55, 65, 80]]],
    ens = (x) => new Set(x.split(' ')),
    // les mots d'une phrase qui ne parle que de ta paye : un seul autre mot (loyer, janvier, arrivée…) et c'est une autre question
    PETITS = ens(
      'je j tu il elle on ils elles me m mon ma mes moi ton ta ce c ca cette y est suis sont es etre serait serais semble parait trouve trouves penses pense crois dis moi que qu qui de du d des le la les l un une a au aux en par pour avec dans sur vraiment tres trop si pas plus moins ou et mais alors comme il faut encore toujours meme rapport avis vrai euh normalement legalement se s ne n deja actuel actuelle actuellement mensuel mensuelle'
    ),
    MA_PAYE = ens('salaire salaires paye payee paie payer remuneration taux pourcentage'),
    MON_PATRON = ens('patron patronne boss employeur chef cheffe boite entreprise'),
    GAGNE = ens('gagne gagner gagnerais touche toucher toucherais recois verse verser donne donner'),
    APPRENTI = ens('apprenti apprentie apprentis apprentissage alternant alternante alternants alternance'),
    JUGE = ens(
      'bien mal assez sous peu correctement justement legalement honnetement normal normale correct correcte bon bonne juste legal legale conforme honnete decent decente basse bas faible petit petite nul nulle pourri pourrie ridicule minable misere injuste illegal illegale exploite exploitee exploiter arnaque arnaquer arnaquent vole volent voler roule roulent escroque trompe trompes trompent erreur erreurs faux fausse mauvais mauvaise mieux eleve elevee haut haute minimum merite vaux respecte respectent suit applique appliquent anormal abuse'
    ),
    AUTOUR = ens(
      'devrait devrais doit doivent droit regles regle normes clous loi lois convention code minimum autres autre collegues moyenne pareil autant age ans annee 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 cap bac bts but dut licence bachelor travail boulot metier poste comptable vendeur vendeuse cuisinier coiffeur mecanicien electricien infirmier commercial technicien developpeur developpeuse dev informaticien informatique france metropole outre mer guadeloupe martinique guyane reunion mayotte calcule calculee calcul contrat fiche bulletin niveau valeur syntec smc ete fait fais faire eu cote hauteur'
    ),
    MESURE_P = ens('euros euro net brut nets bruts mois par balles'),
    seuls = (t, ...L) => t.split(' ').every((w) => !w || L.some((x) => x.has(w))),
    a1 = (t, x) => t.split(' ').some((w) => x.has(w)),
    re1 = (...L) => {
      const X = L.map(re);
      return (t) => X.some((r) => r.test(t));
    },
    PAYE_DE = '(?:(?:mon |ma |ce |cette |le |la )(?:salaire|paye|paie|remuneration)(?: d apprentie?)?)',
    LE_PATRON = '(?:mon (?:patron|boss|employeur|chef)|ma (?:boite|boss|patronne|cheffe)|mon entreprise|l entreprise|on|ils|il)',
    TRES = '(?:(?:tres|trop|vraiment|si|un peu|plutot|pas|pas trop|super|encore|toujours|au moins) )*',
    SUITE_P = '(?: (?:pour|par|chez|en|avec|a|dans|selon|d apres|de|sur) .{2,40})?',
    PEUX =
      '(?:(?:comment|quand|je peux|je pourrais|puis je|je dois|j aimerais|je veux|je voudrais|j ai le droit d|j ai le droit de|j ai droit d|mon patron peut|faire pour|faut il|il faut|faire|est il possible de|c est possible de|j ose|oser) )*',
    smicDe = re1(
      '(?:je (?:gagne|touche|suis(?: paye)?)|' +
        PAYE_DE +
        ' est|' +
        LE_PATRON +
        ' me paye|pourquoi je (?:gagne|touche|suis(?: paye)?)) ' +
        TRES +
        '(?:moins (?:que|qu)|en dessous du?|sous|au|plus que|au dessus du?|inferieure? au|superieure? au|le)(?: (?:le|du))? smic(?: .{1,30})?'
    ),
    hausseDe = re1(
      PEUX + '(?:etre|me faire) augmente(?:e|r)?' + SUITE_P,
      PEUX + '(?:demander|avoir|obtenir|reclamer|esperer|toucher|negocier) (?:une |mon |d )?augmentation' + SUITE_P,
      '(?:j ai (?:le )?droit a |je merite |je veux |je voudrais |et )?(?:une |mon )?augmentation(?: de (?:salaire|paye))?' + SUITE_P,
      PEUX +
        '(?:augmenter|faire (?:monter|augmenter)|monter|ameliorer) (?:mon|ma) (?:salaire|paye|remuneration)(?: d apprentie?)?' +
        SUITE_P,
      PEUX + '(?:demander|avoir|obtenir|negocier) plus(?: (?:d argent|de sous|de salaire))? (?:a|avec|chez|de) ' + LE_PATRON,
      PEUX + 'etre mieux paye(?:e)?' + SUITE_P,
      '(?:comment (?:faire pour )?)?(?:convaincre|demander a|dire a|parler a) ' +
        LE_PATRON +
        ' (?:de |d |pour )?(?:m augmenter|me payer (?:plus|mieux)|une augmentation|plus|mon salaire)',
      '(?:mon (?:patron|boss|employeur)|ma boite) (?:il |elle )?(?:peut|pourrait|doit|devrait|veut)(?: il| elle)? (?:me payer (?:plus|mieux)|m augmenter|me donner plus|augmenter (?:mon salaire|ma paye))'
    ),
    bougeDe = re1(
      '(?:je (?:vais|serai|serais|vais etre)|quand je (?:serai|suis|vais etre)|je vais etre) augmente(?:e)?(?: .{1,30})?',
      '(?:prochaine|ma prochaine) augmentation(?: .{1,20})?'
    );
  function payeDe(t, s0, q) {
    if (!t || t.length > 90) return null;
    // « mon salaire est suffisant ? » : c'est vivre avec, pas la loi
    if (/\b(?:suffi\w*|vivre|loyer|courses|depens\w*|demenag\w*)\b/.test(t)) return null;
    const fait = (ton) => cadre({q, s0, m: 'bienpaye', ton}),
      // « 1 000 € net par mois, c'est normal ? » : seulement si c'est à peu près ta paye ; « 55 %, c'est normal ? » aussi
      p = window.MESURES && window.MESURES.paye(M()),
      nb = (t.match(/\b\d+(?:\.\d+)?\b/g) || []).map(Number),
      // un contrat pas encore connu : la paye que je compte
      somme =
        nb.length === 1 &&
        (p ? [p.compte, p.compte - p.resto, p.brut, M().salaire] : [M().salaireMois(M().payMois) || 0]).some(
          (x) => Math.abs(nb[0] - x) <= x * 0.12
        ),
      part = !!p && nb.length === 1 && /%|pour ?cents?/i.test(q) && Math.abs(nb[0] - p.taux * 100) < 1,
      u =
        somme || part
          ? t
              .replace(/\b\d+(?:\.\d+)?\b(?: pour ?cents?)?/, ' ')
              .replace(/ +/g, ' ')
              .trim()
          : t,
      dit = somme || part || a1(t, MA_PAYE),
      patron = a1(t, MON_PATRON);
    if (bougeDe(t)) {
      const r = C.comprendre('ma paye va augmenter ?', null, {});
      return r && r.m === 'normal' ? Object.assign(r, {q}) : null;
    }
    if (smicDe(t)) return fait('smic');
    if (hausseDe(t)) return fait('hausse');
    // « combien je vais gagner en master ? », « ma paye en M2 »
    if (
      / (?:master|m1|m2) /.test(' ' + t + ' ') &&
      (dit || a1(t, GAGNE)) &&
      seuls(
        t,
        PETITS,
        MA_PAYE,
        GAGNE,
        APPRENTI,
        AUTOUR,
        ens(
          'combien quel quelle vais master m1 m2 pendant gagnerai toucherai sera serai payee durant futur future prochain prochaine mes etudes'
        )
      )
    )
      return fait('master');
    // « mon patron me doit un rappel ? », « rappel de salaire »
    if (
      ((/\b(?:rappels?|arrieres?)\b/.test(t) && (dit || patron || /\b(?:doit|doivent|droit)\b/.test(t))) ||
        (patron && /\bme doi(?:t|vent)\b/.test(t))) &&
      seuls(
        t,
        PETITS,
        MA_PAYE,
        MON_PATRON,
        AUTOUR,
        ens(
          'rappel rappels arriere arrieres recuperer reclamer demander avoir obtenir peux puis comment ai argent sous combien quoi quelque chose encore'
        )
      )
    )
      return fait('rappel');
    // « comment est calculée ma paye ? », « pourquoi je suis payé si peu ? », « mon salaire brut »
    if (
      (dit || a1(t, GAGNE)) &&
      seuls(
        u,
        PETITS,
        MA_PAYE,
        GAGNE,
        APPRENTI,
        AUTOUR,
        MESURE_P,
        MON_PATRON,
        ens(
          'comment pourquoi ouu quoi quelle quel combien base vient sort viennent calcule calculee calculer cotisations impot impots charges avant apres montant chiffre'
        )
      ) &&
      (/\bcalcul/.test(t)
        ? /\b(?:comment|pourquoi|ouu|quoi|quelle|quel|base)\b/.test(t) || /^(?:le )?calcul /.test(t)
        : /\bouu vient\b|\bvient d ouu\b/.test(t) ||
          (somme && /\bpourquoi\b/.test(t)) ||
          (/\b(?:brut|net|cotisations|impots?|charges)\b/.test(t) && !somme && !a1(t, JUGE)))
    )
      return fait('calcul');
    // « mon salaire est normal ? », « je suis mal payé », « mon patron m'arnaque ? », « 1 000 € net, c'est bien pour un apprenti ? »
    const accuse =
        (patron || /\bau (?:travail|boulot)\b/.test(t)) && /\b(?:arnaqu|exploit|vole|roule|escroqu|respect|tromp|applique|suit)/.test(t),
      contrat = /\b(?:contrat|fiche de (?:paye|paie)|bulletin)\b/.test(t) && !/\borange|assurance|loyer\b/.test(t);
    if (
      seuls(u, PETITS, MA_PAYE, GAGNE, APPRENTI, JUGE, AUTOUR, MESURE_P, MON_PATRON, ens('pourquoi avoir plus ai')) &&
      // « j'ai une bonne paye ? », pas « j'ai bien payé »
      (!/\bj ai\b/.test(t) || /\b(?:le|la|un|une|mon|ma) (?:[a-z]+ )?(?:salaire|paye|paie|taux|contrat)\b/.test(t)) &&
      (dit ||
        accuse ||
        contrat ||
        /\bje suis (?:un peu |vraiment )?exploite/.test(t) ||
        (a1(t, GAGNE) && (a1(t, APPRENTI) || /\b(?:si|trop) peu\b|\bpourquoi\b/.test(t)))) &&
      (a1(t, JUGE) ||
        /\btrop paye|comme il faut|\b(?:moins|plus|autant|pareil|comme) (?:que |qu )?(?:les |mes |un |d )*(?:autres?|collegues|moyenne)/.test(
          t
        )) &&
      // « ma paye est assez ? », « c'est bien ma paye ? », « j'ai bien été payé ? » : d'autres questions
      !/^(?:mon |ma )?(?:salaire|paye|paie) (?:est |c est )?(?:pas )?assez$|^c est bien (?:mon|ma) (?:salaire|paye|paie)$|\b(?:ai|a) (?:bien |mal |pas )*ete\b|\bmieux\b/.test(
        t
      )
    )
      return fait(/\bpourquoi\b/.test(t) ? 'pourquoi' : 'juge');
    // « combien je devrais gagner ? », « combien touche un apprenti en 3e année ? », « à quel salaire j'ai droit ? »
    if (
      seuls(
        t,
        PETITS,
        MA_PAYE,
        GAGNE,
        APPRENTI,
        AUTOUR,
        JUGE,
        MON_PATRON,
        ens(
          'combien quel quelle quels quoi avoir ai dois peux grille minimal minimale annee annees e er re ere premiere deuxieme troisieme 1 2 3 bts master cap 16 17 18 19 20 21 22 23 24 25 26 mois smic est ce'
        )
      ) &&
      ((a1(t, APPRENTI) && (/\b(?:combien|quel|quelle|minimum|minimal|grille|smic)\b/.test(t) || dit)) ||
        ((dit || a1(t, GAGNE)) &&
          (/\b(?:minimum|minimale?)\b/.test(t)
            ? /\b(?:je|j|mon|ma|droit)\b/.test(t)
            : /\b(?:combien|quel|quelle)\b/.test(t) && /\b(?:devrais|devrait|droit)\b/.test(t))))
    )
      return fait('mini');
    return null;
  }
  const NOM_PAYE = {
    mini: "Le minimum d'un apprenti",
    smic: 'Ta paye et le SMIC',
    hausse: 'Être augmenté',
    rappel: 'Un rappel de salaire ?',
    calcul: 'Comment ta paye est calculée',
    pc: 'Ta paye à un autre pourcentage',
    master: 'Ta paye en master'
  };
  function salaire() {
    const m = M(),
      ME = window.MESURES,
      p = ME && ME.paye(m),
      k = m.profil.contrat || {},
      s = ME && ME.trouver(m, 'smic'),
      x = PT()
        ? PT()
            .liste(m)
            .find((y) => y.active && y.donnees && y.donnees.salaire)
        : null;
    return {
      p,
      k,
      S: s && s.v,
      an: m.profil.ne_le ? Math.floor(B().diffDays(m.profil.ne_le, m.today) / 365.25) : null,
      app: !!p && !!(s && s.v) && /apprenti/i.test(k.type || '') && !(k.fin && k.fin < m.today),
      x,
      D: x ? x.donnees.salaire : null
    };
  }
  R.bienpaye = (c) => {
    const b = B(),
      m = M(),
      X = salaire(),
      ton = c.ton || 'juge',
      vers2 = (x) => vers(c, 'bienpaye', {ton: x}),
      vivre = ['Ma paye suffit pour vivre ?', vers(c, 'vivre', {suffit: 1})],
      bouge = ['Ma paye va augmenter ?', C.comprendre('ma paye va augmenter ?', null, {})],
      apres = ["Mon salaire d'embauche", vers(c, 'negocier')],
      SRC = 'service-public.gouv.fr, relu le 1er décembre 2026',
      SUIVANT = "Un nouveau contrat d'apprentissage, diplôme obtenu, n'est jamais payé moins que la dernière année du contrat d'avant.";
    if (!X.app) {
      const v = m.salaireMois(m.payMois);
      return {
        gros: v,
        court: 'je ne peux pas encore le dire',
        phrase:
          '<b>Je ne peux pas encore le dire :</b> ' +
          (X.k.fin && X.k.fin < m.today
            ? "le contrat que je connais s'est terminé le " + b.fj(X.k.fin) + ' ' + X.k.fin.slice(0, 4) + ", et je n'ai pas vu le nouveau"
            : 'je ne connais pas ton contrat') +
          (v > 0 ? '. Je compte sur ' + P0(v) + ' par mois.' : '.'),
        notes: [
          "Écris-moi le pourcentage ou le brut écrit sur ton contrat : je vérifie s'il respecte le minimum.",
          /apprenti/i.test(X.k.type || '') ? SUIVANT : ''
        ],
        ops: [],
        n: 0,
        suites: [vivre, bouge, apres],
        source: SRC + '.'
      };
    }
    const p = X.p,
      S = X.S,
      D = X.D,
      brut = (t) => b.r2(t * S),
      net = (t) => Math.round(p.net(brut(t), S)),
      pc = (t) => Math.round(t * 100) + '\u00a0%',
      moi = net(p.taux),
      plus = D && D.vise > p.taux ? net(D.vise) - moi : 0,
      G = GRILLE.find((g) => (X.an == null ? 21 : X.an) < g[0]),
      branche =
        G === GRILLE[2] && /syntec/i.test(((m.profil.employeur || {}).convention || '') + '')
          ? BRANCHES.find((x) => x[0].test((m.profil.formation || {}).actuelle || ''))
          : null,
      // « net » et « sur ton compte » ne sont pas le même chiffre quand une part de la paye va sur la carte resto
      part = p.resto > 0 ? p.resto : 0,
      arrive =
        ' brut, ' +
        (part ? P0(moi) + ' net. Une fois ta part de la carte resto retirée (' + P0(part) + '), il arrive ' : '') +
        'environ <b>' +
        P0(moi - part) +
        '</b> sur ton compte.',
      tien = 'Ta paye est à ' + pc(p.taux) + ' du SMIC : ' + P(brut(p.taux)) + arrive,
      doute =
        plus > 0
          ? TX(D.dit || '') +
            ' À ' +
            pc(D.vise) +
            ', ce serait environ <b>' +
            P0(moi - part + plus) +
            '</b>, soit <b>' +
            P0(plus) +
            '</b> de plus par mois.'
          : '',
      loi =
        G[2] +
        ', un apprenti touche au moins ' +
        (G[1][0] === 100
          ? '<b>le SMIC entier</b>.'
          : '<b>' +
            G[1][0] +
            '\u00a0%</b> du SMIC la 1re année, <b>' +
            G[1][1] +
            '\u00a0%</b> la 2e et <b>' +
            G[1][2] +
            '\u00a0%</b> la 3e.'),
      L = NEO.base(m).L.filter((x) => x.k === 'revenu' && (x.cat === 'Revenus' || x.cat === 'Salaire')),
      d = L[L.length - 1],
      ecart = d ? d.v - m.salaireMois(d.date.slice(0, 7)) : 0,
      // le rappel : l'écart, au prorata des payes déjà reçues depuis le début du contrat
      recu = plus > 0 && D.depuis ? L.filter((x) => x.date >= D.depuis).reduce((a, x) => a + x.v, 0) : 0,
      rappel = moi ? Math.floor(((recu / moi) * plus) / 10) * 10 : 0,
      ligneRappel = rappel >= 10 ? 'Avec un rappel : environ <b>' + P0(rappel) + '</b> pour les payes déjà reçues.' : '',
      MA = (m.profil.revenus || []).filter((r) => /master/i.test(r.base || '') && String(r.au || '9999') >= m.cur && b.n(r.net) > 0),
      T = {
        juge:
          plus > 0
            ? ['peut-être pas', '<b>Peut-être pas.</b> ' + tien + ' ' + doute]
            : p.taux * 100 >= G[1][0]
              ? ['au moins le minimum', '<b>Au moins le minimum de la 1re année.</b> ' + tien]
              : ['non', '<b>Non, moins que le minimum.</b> ' + tien],
        pourquoi: ['une part du SMIC', "<b>Parce qu'un apprenti touche une part du SMIC</b>, selon son âge et son année. " + tien],
        mini: [G[1][0] === 100 ? 'le SMIC' : G[1][0] + ' à ' + G[1][2] + '\u00a0% du SMIC', loi + ' ' + tien],
        smic: [
          p.taux < 1 ? 'moins que le SMIC' : 'au moins le SMIC',
          (p.taux < 1 ? '<b>Moins que le SMIC, et la loi le permet</b> pour un apprenti. ' : '<b>Au moins le SMIC.</b> ') +
            tien.replace(' brut,', ' brut au lieu de ' + P(S) + ',')
        ],
        hausse:
          plus > 0
            ? [
                'peut-être ' + b.eur0(plus) + ' de plus',
                '<b>Peut-être, et sans négocier.</b> ' +
                  TX(D.dit || '') +
                  ' Si ta paye est corrigée, ce serait environ <b>' +
                  P0(plus) +
                  '</b> de plus par mois.'
              ]
            : [
                'ton employeur décide',
                "<b>Ton employeur peut te payer plus, mais rien ne l'y oblige.</b> " +
                  tien +
                  " Elle monte toute seule quand le SMIC monte et quand tu changes d'année."
              ],
        rappel:
          rappel >= 10
            ? [
                'peut-être ' + b.eur0(rappel),
                '<b>Peut-être.</b> ' +
                  TX(D.dit || '') +
                  ' Si ta paye est corrigée, le rappel ferait environ <b>' +
                  P0(rappel) +
                  '</b> pour les payes déjà reçues, puis ' +
                  P0(plus) +
                  ' de plus par mois.'
              ]
            : ["je n'en vois pas", '<b>Je ne vois pas de rappel à demander.</b> ' + tien],
        // « combien je gagnerais à 78 % ? »
        pc: [
          'à ' + pc((c.v || 0) / 100) + ' du SMIC',
          '<b>À ' +
            pc((c.v || 0) / 100) +
            ' du SMIC</b>, ' +
            P(brut((c.v || 0) / 100)) +
            ' brut, soit environ <b>' +
            P0(net((c.v || 0) / 100) - part) +
            '</b> sur ton compte' +
            (part ? ', part de la carte resto retirée (' + P0(part) + ')' : '') +
            '. ' +
            (net((c.v || 0) / 100) === moi
              ? "C'est ta paye d'aujourd'hui."
              : "C'est " +
                P0(Math.abs(net((c.v || 0) / 100) - moi)) +
                (net((c.v || 0) / 100) > moi ? ' de plus' : ' de moins') +
                " qu'aujourd'hui, où tu es à " +
                pc(p.taux) +
                '.')
        ],
        calcul: [
          'environ ' + b.eur0(moi - part) + ' par mois',
          '<b>' + pc(p.taux) + ' du SMIC</b>, moins les cotisations : ' + P(brut(p.taux)) + arrive
        ],
        master: MA.length
          ? [
              'environ ' + b.eur0(b.n(MA[0].net)),
              'Environ <b>' +
                P0(b.n(MA[0].net)) +
                '</b> par mois ' +
                (MA[0].du <= m.cur
                  ? 'en ce moment'
                  : b.deM(MA[0].du).replace(/^(?:de |d')/, (x) => (x === "d'" ? "à partir d'" : 'à partir de '))) +
                (MA[1]
                  ? ', puis <b>' +
                    P0(b.n(MA[1].net)) +
                    '</b> ' +
                    b.deM(MA[1].du).replace(/^(?:de |d')/, (x) => (x === "d'" ? "à partir d'" : 'à partir de '))
                  : '') +
                ". C'est une hypothèse : aucun contrat n'est signé."
            ]
          : ['je ne sais pas encore', "<b>Je ne sais pas encore :</b> aucun contrat de master n'est signé, et je n'ai pas d'hypothèse."]
      }[ton],
      calcul = [
        NEO.ligne('SMIC', P(S), {puce: '#3dacff', sous: 'brut par mois, pour 35 h'}),
        NEO.ligne('Ta part : ' + pc(p.taux), P(brut(p.taux)), {puce: '#46f0d2', sous: 'ton salaire brut'}),
        NEO.ligne('Cotisations', P(p.net(brut(p.taux), S) - brut(p.taux), {signe: 1}), {
          puce: '#ff8a72',
          sous:
            (p.exact ? 'retraite et CSG, sur' : 'environ ' + Math.round(p.ret * 100) + '\u00a0% de') +
            ' ce qui dépasse la moitié du SMIC (' +
            b.eur(b.r2(S / 2)) +
            ')'
        }),
        part
          ? NEO.ligne('Ta part de la carte resto', P(-part, {signe: 1}), {
              puce: '#b79bff',
              sous: 'elle revient sur ta carte, avec celle de ton employeur'
            })
          : '',
        NEO.ligne('<b>Sur ton compte</b>', '<b>≈ ' + P0(moi - part) + '</b>', {puce: '#ffd36a', sous: 'aucun impôt prélevé à ce niveau'})
      ],
      lignes =
        ton === 'calcul'
          ? calcul
          : D && Array.isArray(D.lignes) && ton !== 'master'
            ? D.lignes.map((x, i) =>
                NEO.ligne(e(x.nom), '≈ ' + P0(net(x.taux) - part), {
                  puce: i ? '#46f0d2' : '#ffd36a',
                  sous: pc(x.taux) + ' du SMIC, ' + P(brut(x.taux)) + ' brut par mois'
                })
              )
            : [];
    return {
      gros:
        ton === 'calcul'
          ? moi - part
          : ton === 'pc'
            ? net((c.v || 0) / 100) - part
            : ton === 'master'
              ? MA[0]
                ? b.n(MA[0].net)
                : null
              : ton === 'rappel' && rappel >= 10
                ? rappel
                : plus || moi - part,
      court: T[0],
      phrase: T[1],
      html: lignes.length ? '<div class="n-liste">' + lignes.join('') + '</div>' : '',
      notes: [
        plus > 0 && /^(?:mini|smic|pourquoi|calcul)$/.test(ton) ? doute : '',
        ton === 'master'
          ? SUIVANT +
            (plus > 0 ? ' Si ta paye de licence est corrigée, ton master partirait donc de ' + P0(moi + plus) + ' net environ.' : '')
          : '',
        plus > 0
          ? "Ce n'est pas sûr : " +
            NEO.tresor.chances(X.x.cert) +
            ", à mon avis. C'est ton employeur qui corrige, et un juge qui tranche s'il n'est pas d'accord."
          : '',
        // la précaution avant l'étape : on la lit même en ne lisant que le début
        plus > 0 && D.attends && D.attends.le > m.today ? '<b>Attention.</b> ' + TX(D.attends.dit) : '',
        plus > 0 && X.x.E.prochaine ? 'La prochaine étape : ' + TX(b.min1(X.x.E.prochaine.t)) + '.' : '',
        plus > 0 && ton !== 'rappel' && ton !== 'master' ? ligneRappel : '',
        ton === 'rappel' ? 'Un salaire mal calculé se réclame pendant trois ans : rien ne presse.' : '',
        /^(?:mini|rappel|master)$/.test(ton) ? '' : loi,
        branche && /^(?:juge|mini|pourquoi)$/.test(ton)
          ? 'Dans ta branche (Syntec), pour ' +
            branche[1] +
            ' : ' +
            branche[2][0] +
            '\u00a0%, ' +
            branche[2][1] +
            '\u00a0% et ' +
            branche[2][2] +
            "\u00a0%, du SMIC ou du minimum de ta position s'il est plus haut."
          : '',
        d && (ton === 'juge' || ton === 'calcul')
          ? Math.abs(ecart) <= 5
            ? 'Ton contrat est suivi : ta dernière paye, ' + P(d.v) + ' le ' + b.fj(d.date) + ", est celle que j'attendais."
            : 'Ta dernière paye, ' +
              P(d.v) +
              ' le ' +
              b.fj(d.date) +
              ', fait ' +
              P(Math.abs(ecart)) +
              (ecart > 0 ? ' de plus' : ' de moins') +
              ' que prévu' +
              ((w) => (w && w.d < 0 && ecart < 0 ? ' : ' + w.texte : ''))(NEO.fiche && NEO.fiche.raisons(d.o)) +
              '.'
          : ''
      ],
      act: X.x ? ['La piste, étape par étape', 'fp-fiche', ' data-id="' + e(X.x.id) + '"'] : null,
      ops: [],
      n: 0,
      suites: (ton === 'juge'
        ? [
            ["Le minimum d'un apprenti", vers2('mini')],
            ['Comment ma paye est calculée ?', vers2('calcul')]
          ]
        : [
            ['Suis-je bien payé ?', vers2('juge')],
            ton === 'calcul' ? ["Le minimum d'un apprenti", vers2('mini')] : ['Comment ma paye est calculée ?', vers2('calcul')]
          ]
      ).concat(ton === 'master' ? [apres, vivre] : [vivre, bouge, apres]),
      source:
        SRC + (X.x ? ' ; preuves et sources dans la piste « ' + TX(X.x.nom) + ' », vérifiée le ' + b.fj(X.x.verifie || X.x.date) : '') + '.'
    };
  };
  C.REP.bienpaye = R.bienpaye;
  // un nom propre que je n'ai jamais vu : le dire, plutôt que « je n'ai pas compris »
  function secours(s0, q) {
    const t = nettoie(s0),
      x = t && (t.match(NOM_AVANT) || t.match(NOM_APRES)),
      n = x && x[1].replace(VIDE_NOM, '').trim();
    if (
      !n ||
      n.length < 3 ||
      n.split(' ').length > 3 ||
      /^(?:un|une|des|les|tout|tous|toutes|ca|ce|son|sa|ses|ton|ta|tes) /.test(x[1] + ' ')
    )
      return null;
    return cadre({q, s0, m: 'objet', absent: n, ents: []});
  }
  NEO.etat = {
    lire,
    tarif,
    secours,
    ou,
    aPayer,
    // les mêmes phrases et les mêmes puces, pour les réponses voisines (suppose.js)
    outils: {
      telQuel,
      chiffres,
      prete,
      cadre,
      vers,
      suites,
      danger,
      vise,
      seul,
      entre,
      allures,
      finMois,
      leJour,
      court,
      PX,
      tient: (cat) => (M().profil.intouchables || []).map(racine).includes(racine(cat))
    },
    nettoie,
    sait,
    compris,
    nom: (c) =>
      compris(c)
        .map((x) => x.nom)
        .join(' · '),
    choix: (c, x) =>
      x.r === 'm' && c.m !== 'detresse'
        ? [
            ['Ta situation', vers(c, 'etat', {ton: 'bilan'}), c.m === 'etat'],
            ['Que faire', vers(c, 'conseil'), c.m === 'conseil'],
            ['Dépenser moins', vers(c, 'moins'), c.m === 'moins'],
            ["Ce qui t'attend", vers(c, 'attend'), c.m === 'attend'],
            ['Rien de bizarre ?', vers(c, 'louche'), c.m === 'louche'],
            ['Quoi de neuf', vers(c, 'neuf'), c.m === 'neuf']
          ]
        : []
  };
})();
