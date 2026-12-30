'use strict';
/* Autrement dit : les tournures que la page lisait de travers, ramenées à la question qu'elles posent.
   Une règle tient la phrase entière, du premier au dernier mot : un bout de phrase ne suffit jamais.
   Et les réponses qui manquaient : ton point le plus bas à venir, « avant ou après ma paye ? »,
   ce qu'il te manque chaque mois pour ne plus finir sous zéro,
   et ce que je ne trouve nulle part sur ton compte (« et si j'arrête… » une chose que tu ne payes pas). */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    M = () => NEO.M,
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    e = (s) => B().esc(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  if (!NEO || !C || !NEO.etat) return;
  const cadre = (o) =>
      Object.assign(
        {
          q: null,
          s0: '',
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
    vers = (c, m, o) => cadre(Object.assign({q: c.q, s0: c.s0, m}, o || {}));

  /* ---------- 1. la même question, dite autrement ---------- */
  const POLI =
      /^(?:(?:et|alors|mais|donc|bon|ok|euh|dis moi(?! si )|dis(?! moi | si )|stp|svp|s il te plait|salut|bonjour|hey|au fait|sinon|est ce que|est ce qu) )+/,
    FIN = /(?: (?:stp|svp|s il te plait|merci|exactement|au juste|alors|en fait))+$/,
    // « tu peux me dire s'il me reste assez pour… » : la politesse s'en va, et le « si » avec elle (ce n'est pas une supposition)
    DEMANDE_POLIE =
      /^(?:claude )?(?:est ce que )?(?:tu (?:peux|pourrais|sais|saurais)|(?:peux|pourrais) tu|(?:j aimerais|je veux|je voudrais) (?:que tu (?:me )?|savoir ))(?: ?me| moi)?(?: ?(?:dire|dises|redire|donner|donnes|montrer|montres|rappeler|rappelles))? ?(?=(?:si|s|combien|quand|quels?|quelles?|ce que|ce qu|ouu|comment|pourquoi|il|mon|ma|mes) )/,
    poli = (t) => {
      const z = t.replace(DEMANDE_POLIE, '');
      return z === t ? t : z.replace(/^si (?=(?:je|j|on|ma|mon|mes|c|ca|le|la|les|l|il|elle) )|^s (?=(?:il|elle) )/, '');
    },
    nu = (q) => poli(C.norm(q).trim().replace(FIN, '').replace(POLI, '')),
    // une phrase faite seulement de ces mots-là, dans n'importe quel ordre
    fait = (t, mots) => {
      const W = new Set(mots.split(' '));
      return t.split(' ').every((w) => W.has(w));
    },
    connu = (x) => C.entites(' ' + x.trim() + ' ', M(), false).E.filter((y) => !y.corrige),
    PAR = '(?:par|chaque|tous les|toutes les) (mois|semaine|jour|an|annee)s?',
    SOMME = '(\\d+(?:\\.\\d+)?) euros',
    QUI_DONNE = '(?:me|m) (?:donne|verse|file|envoie|passe|paye|paie|rend)',
    PROCHE =
      '(?:un|une|mon|ma) (?:ami|amie|pote|copain|copine|collegue|voisin|voisine|cousin|cousine|oncle|tante|frere|soeur|proche|coloc|ex)',
    MOITIE = '(?:copine|copain|femme|mari|conjointe?|compagne|compagnon|cherie?|coloc\\w*|pote|amie?|mere|pere|ex)',
    LUI = '((?:le|la|les|l|mon|ma|mes) .{2,30}?)',
    REGLE = '(?:deja |bien |enfin )*(?:payee?s?|reglee?s?|soldee?s?)(?: deja)?',
    PAS_FACTURE = /\b(?:payes?|paies?|salaires?|virements?|dettes?|comptes?|patron|boss)\b/,
    RYTHME =
      'combien je j on tu depense depenses claque sors par jour jours chaque tous les en ce moment actuellement a mon ma rythme actuel de quoi quel quelle c est ces temps ci au train vie journalier quotidien moyenne d argent',
    PIEGE = /\b(?:etait|ete|passes?|dernier|derniere|avait|j ai|m a|a (?:paye|verse|rembourse|vire|envoye)|depuis|jamais)\b/,
    // qui rembourse les soins : son nom sur un virement reçu, s'il y en a un
    SECU = /\b(?:cpam|c p a m|cgss|c g s s|ameli|assurance maladie|securite sociale|caisse primaire)\b/;
  NEO.SECU = SECU;
  const R = [
    // « 100 $ en euros »
    [/^.*$/, (m, q) => (/\$/.test(q) ? q.replace(/\$/g, ' dollars ') : null)],
    // « mon oncle me donne 100 € par mois, ça change quoi ? »
    [
      new RegExp(
        '^(.{2,40}?) ' +
          QUI_DONNE +
          ' ' +
          SOMME +
          ' (?:de plus )?' +
          PAR +
          ' (?:ca|cela) (?:me |m )?(?:change|changerait|fait|ferait|donne|donnerait|aide|aiderait)(?: (?:quoi|combien|beaucoup))?$'
      ),
      (m) => 'et si ' + m[1] + ' me donne ' + m[2] + ' € par ' + m[3] + ' ?'
    ],
    // « à mon rythme actuel, je dépense combien par jour ? », « c'est quoi mon rythme par jour ? »
    [
      / (?:par|chaque|tous les) jours?\b|^.*\brythme\b/,
      (m, q, t) =>
        /\b(?:rythme|en ce moment|actuellement|ces temps)\b/.test(t) &&
        /\bjours?\b/.test(t) &&
        /\b(?:combien|quoi|quel|quelle|rythme)\b/.test(t) &&
        fait(t, RYTHME)
          ? 'mon rythme'
          : null
    ],
    // « le voyage est payé ? », « c'est payé, le loyer ? »
    [
      new RegExp('^' + LUI + ' (?:est|sont|a ete|ont ete|c est) ' + REGLE + '$'),
      (m) => (PAS_FACTURE.test(m[1]) ? null : "j'ai payé " + m[1] + ' ?')
    ],
    [new RegExp('^(?:c est|est ce) ' + REGLE + ' ' + LUI + '$'), (m) => (PAS_FACTURE.test(m[1]) ? null : "j'ai payé " + m[1] + ' ?')],
    [
      new RegExp('^([a-z][a-z0-9 ]{2,30}?) (?:est|a ete|c est) ' + REGLE + '$'),
      (m) =>
        /^(?:je|tu|il|elle|on|ca|c|tout|qui|quoi|que|quand)\b/.test(m[1]) || PAS_FACTURE.test(m[1]) || !connu(m[1]).length
          ? null
          : "j'ai payé " + m[1] + ' ?'
    ],
    // « j'ai tout rendu à ma tante ? », « je peux la rembourser plus vite ? »
    [/^j ai (?:deja |bien )?tout (?:rendu|rembourse) a (.+)$/, (m) => "j'ai fini de rembourser " + m[1] + ' ?'],
    [
      /^si je (?:rends|rembourse|rendais|remboursais) tout a (.+?)(?: (?:maintenant|d un coup|tout de suite|aujourd hui))?$/,
      (m) => 'je peux rembourser ' + m[1] + ' maintenant ?'
    ],
    [
      /^(?:je|on) (?:peux|peut|pourrais|pourrai) (?:rembourser|rendre)(?: (?:son|l) argent a| tout a)? (?!\d)(.+?) (?:plus vite|plus tot|en avance|en une fois|d un coup|d un seul coup|avant)$/,
      (m) => 'je peux rembourser ' + m[1] + ' maintenant ?'
    ],
    // « et si je dois rendre 50 € à un ami ? », « et si mon ex me doit 200 € ? »
    [
      new RegExp('^si (?:je|on) (?:dois|devais|doit) (?:rendre |rembourser |payer |donner |preter )?' + SOMME + ' a (' + PROCHE + ')$'),
      (m) => 'je peux donner ' + m[1] + ' € à ' + m[2] + ' ?'
    ],
    [new RegExp('^si .{2,25}? (?:me|m) (?:doi(?:t|vent|ve)|devait) ' + SOMME + '$'), (m) => 'et si on me rend ' + m[1] + ' € ?'],
    // « et si je ne suis pas payé en janvier ? », quand aucune paye n'est prévue ce mois-là
    [
      /^si .*\b(?:pas|jamais|sans|aucune|saute)\b.*\b(?:payee?|paye|paie|salaire)\b.*$/,
      (m, q, t) => {
        const p = C.periodes(' ' + t + ' ', M(), true).P[0],
          x = M();
        return p && p.mois && p.un && p.b >= x.today && p.b < (x.payDateMin || x.payDate) ? "c'est quand ma prochaine paye ?" : null;
      }
    ],
    // « et si ma copine paye 100 € de loyer ? »
    [
      new RegExp(
        '^si (?:ma|mon|un|une) ' +
          MOITIE +
          ' (?:me )?(?:paye|paie|payait|participe|met|mettait|donne|donnait|verse|prend en charge) ' +
          SOMME +
          ' (?:de|du|pour (?:le|mon)|sur (?:le|mon)|au) loyer(?: (?:par|chaque) mois)?$'
      ),
      (m) => "et si j'ai " + m[1] + ' € de plus par mois ?'
    ],
    // « sans le resto, il me reste combien avant la paye ? »
    [
      /^sans (.+?) (?:il (?:me |m en )?(?:reste|restera|resterait|resterai)|j aurais?|je serais? a) combien (?:(?:avant|d ici|jusqu a|a) (?:la |ma )?(?:paye|paie)|(?:a |en )?(fin [a-z]+(?: \d{4})?))$/,
      (m) => {
        // « sans rembourser Untel » : la dette reste due, ce n'est pas un poste qui s'arrête
        if (/^(?:ne pas )?(?:rembourser|rendre|solder|payer|regler) /.test(m[1])) return null;
        // un projet se paie une fois : ne pas le payer, ce n'est pas l'arrêter
        const E = connu(m[1]);
        return E.length && E.every((x) => x.t === 'cat' && x.v.every((v) => B().groupOf(v).nom === 'Projets et dettes'))
          ? m[2]
            ? null
            : 'combien il me reste sans ' + m[1] + ' ?'
          : "et si j'arrête " + m[1] + ", j'aurais combien " + (m[2] || 'avant ma paye') + ' ?';
      }
    ],
    // « je peux dépenser 100 € de moins en février ? »
    [
      new RegExp('^(?:je|on) (?:peux|peut|pourrais|pourrait) (?:depenser|sortir|claquer) ' + SOMME + ' de moins( .+)?$'),
      (m) => 'et si je dépense ' + m[1] + ' € de moins' + (m[2] || '') + ' ?'
    ],
    // « viré 50 à mon frère », « rendu 20 € à un ami » : ce que tu viens de faire, sans « j'ai »
    [
      /^(vire|verse|envoye|rendu|rembourse|donne|prete) (\d+(?:\.\d+)?)(?: euros)? (a|pour) (.+)$/,
      (m) =>
        "j'ai " +
        {vire: 'viré', verse: 'versé', envoye: 'envoyé', rendu: 'rendu', rembourse: 'remboursé', donne: 'donné', prete: 'prêté'}[m[1]] +
        ' ' +
        m[2].replace('.', ',') +
        ' € ' +
        (m[3] === 'a' ? 'à ' : 'pour ') +
        m[4]
    ],
    // « sans compter le loyer » : hors loyer
    [
      /^(.*\b(?:combien|depens\w*)\b.*?) (?:sans|hors) (?:compter|prendre en compte|tenir compte) (?:(?:les?|la|l|mon|ma|mes|de|du|des|d) )*(.+)$/,
      (m) => m[1] + ' sans ' + m[2] + ' ?'
    ],
    // « je peux compter sur toi ? » : est-ce que tes chiffres sont bons ?
    [
      /^(?:je|on) (?:peux|peut) (?:vraiment )?(?:compter sur|croire|faire confiance a|me fier a|te croire|te faire confiance)(?: (?:toi|tes chiffres|la page|l agent|tout ca|ca))?$/,
      () => "c'est fiable ?"
    ],
    [
      /^(?:tu )?me conseilles? (?:un |le |d aller a |de passer a |d etre a |d utiliser (?:le|mon) )?decouvert$/,
      () => 'je peux passer à découvert ?'
    ],
    // « 20 livres », « 100 livres en euros » : des livres sterling ou des bouquins ? Je n'ai pas ce cours-là
    [/^(?:combien (?:font|fait) )?\d+(?:\.\d+)? livres?(?: sterling)?(?: en euros)?$/, () => false],
    // « on joue ? », « il y a un jeu ? » : la partie de la page, pas ce que tu dépenses en jeux
    [
      /^(?:viens )?(?:(?:je|tu|on) (?:(?:veux|veut|peux|peut|voudrais|va) )?|j ai envie de |j aimerais )?(?:joues?|jouer|jouons|fai(?:re|t|s) (?:une|la) partie)(?: (?:a|avec|de) (?:la traversee|la ligne 2034|un jeu|ton jeu|toi|moi|quelque chose))*$/,
      () => 'ouvre la ligne 2034'
    ],
    [
      /^(?:(?:il y a|y a|t as|tu as|c est quoi|quels? sont|ouu est|ouu sont|voir|montre(?: moi)?|lance|ouvre) )?(?:un jeu|le jeu|ton jeu|quels? jeux|les jeux de la page)(?: (?:il y a|tu as|t as|ici|dans la page|dans l appli))*$/,
      () => 'ouvre la ligne 2034'
    ],
    // « c'est quoi mon avenir ? »
    [
      /^(?:c est quoi|quel est|quel sera|a quoi ressemble(?:ra)?|dis moi|parle moi de|raconte(?: moi)?|comment (?:est|sera|s annonce)) (?:mon|l) (?:avenir|futur)(?: financier| avec l argent)?$/,
      () => "combien j'aurai fin 2034 ?"
    ],
    [
      /^(?:bo+f+|mouai+s+|moua+is|mwe+|pf+|beurk|quelle horreur|quelle galere cette page|c est (?:moche|laid|pas terrible|pas ouf|pas top|moyen)|pas (?:terrible|ouf|top))$/,
      () => "c'est nul"
    ],
    // « un resto moins cher », « payer moins cher »
    [/^payer moins (?:d |de )?(?:impots?|taxes?)$/, () => false],
    [/^(?:mes |les )?frais (?:bancaires |de (?:la )?banque )?(?:vont|va) (?:augmenter|monter|baisser|changer)$/, () => false],
    [/^(?:tout )?(?:payer|vivre|consommer) moins cher$/, () => 'dépenser moins'],
    [
      /^(?:(?:trouver|payer|manger|acheter|faire|avoir|chercher) )?(?:un |une |des |le |la |les |mon |ma |mes )?(.{2,25}?) moins chere?s?$/,
      // l'essence, le gaz : leur prix du moment, le même partout ici, avant tes économies
      (m) =>
        /\b(?:essence|gasoil|gazole|diesel|carburant|plein|sans plomb|sp ?\d+|gaz|bouteille)\b/.test(m[1]) || !connu(m[1]).length
          ? null
          : 'dépenser moins en ' + m[1]
    ],
    // « je peux prendre des congés ? »
    [
      /^(?:je|on) (?:peux|peut|pourrais|pourrai) (?:prendre|avoir|poser) (?:mes |des |un |une |quelques |\d+ )?(?:conges?|jours? (?:de )?(?:conges?|repos|off)|semaines? (?:de )?conges?)$/,
      () => 'je peux poser des congés ?'
    ],
    // « combien je paye d'habitude un kebab ? », « un kebab, ça me coûte combien ? » : une fois, pas un mois
    [
      /^(?:combien (?:est ce que )?je (?:paye|paie|depense|laisse|mets) (?:d habitude |en moyenne |en general )?(?:pour |dans )?(une? .{2,25}?)(?: (?:d habitude|en moyenne|en general))?|(une? .{2,25}?) (?:ca |il |elle )?(?:me|m) (?:coute|revient a) combien(?: (?:d habitude|en moyenne|en general))?)$/,
      (m) =>
        /\b(?:par|chaque|mois|semaine|jour|an|de|a)\b/.test(m[1] || m[2]) ? null : 'combien coûte ' + (m[1] || m[2]) + " d'habitude ?"
    ],
    [
      /^(?:combien (?:coute|vaut|fait) |c est combien |(?:c est quoi |quel est )?le prix d )(une? .{2,25}?) (?:d habitude|en moyenne|en general|habituellement)$/,
      (m) => (/ plein/.test(' ' + m[1]) ? 'un plein coûte combien en moyenne ?' : null)
    ],
    // « combien je mets par plein ? », « combien je dépense par passage au kebab ? » : une fois, pas un mois
    [
      /^combien (?:est ce que )?je (?:mets|paye|paie|depense|laisse|claque)(?: en moyenne)? (?:par|a chaque) (?!mois|semaine|jour|an|annee|heure|personne|km|litre)(?:(?:passage|visite|fois|repas|commande|sortie)s? (?:au |a la |a l |aux |chez |de |en |dans )?)?(?:le |la |les |mon |ma )?(.{2,25})$/,
      (m) =>
        /^pleins?$/.test(m[1])
          ? 'un plein coûte combien en moyenne ?'
          : connu(m[1]).length
            ? 'combien coûte un ' + m[1].replace(/^(?:une?|des) /, '') + " d'habitude ?"
            : null
    ],
    // « et si je n'ai plus tel abonnement ? » : le même « et si » qu'arrêter
    [
      /^si (?:j|je|on) (?:n )?(?:ai|a|avais) plus (?:d |de |mon |ma |mes |l |le |la |les )?(?:abonnement |forfait |abo )?(?:a |chez )?(.{3,25})$/,
      (m) => (connu(m[1]).some((x) => x.t === 'march') ? "et si j'arrête " + m[1] + ' ?' : null)
    ],
    // « je finis le mois ? », « je boucle le mois ? » : tenir jusqu'à la paye
    [
      /^(?:je|on) (?:(?:vais|va|peux|peut) )?(?:finis|finit|finir|boucle|boucler|passe|passer|termine|terminer|tiens|tient|tenir) (?:bien )?(?:le|mon|ce) mois(?: (?:sans probleme|tranquille|comme ca|ou pas|au moins))?$/,
      () => 'je vais finir le mois ?'
    ],
    [/^(?:le |quel est le )?prix habituel (?:d|de|du|des) (?:une? )?(.{2,25})$/, (m) => 'combien coûte un ' + m[1] + " d'habitude ?"],
    [
      /^(?:(?:mon|le|c est quoi (?:mon|le)|quel est (?:mon|le)|combien (?:fait|vaut) mon) )?panier moyen(?: (?:(?:en|de|des|du|d|au|aux|a|chez|pour|dans) )?(?:les |le |la |mes )?(.+))?$/,
      (m) => 'panier moyen ' + (m[1] || 'courses')
    ],
    // « quand est-ce qu'on me rembourse ? » : ce qu'on te doit, pas ta dernière opération
    [
      /^(?:c est )?quand (?:est ce (?:que |qu )?)?(?:(?:on|quelqu un|ils) (?:me|va me|vont me) rembourse[rn]?t?|(?:est |arrive |tombe |sera )?(?:mon|le) remboursement)$/,
      () => 'on me doit combien ?'
    ],
    // « c'est quand la CAF ? », « la CAF me paye quand ? » : ce qui est prévu, et la dernière fois
    [
      /^(?=.*\bcaf\b)(?=.*\b(?:quand|prochaine?s?|bientot)\b).*$/,
      (m, q, t) =>
        PIEGE.test(t) || /\b(?:euros|si|dette|dois|doit|rends|rendre|je rembourse)\b/.test(t) || t.split(' ').length > 11
          ? null
          : 'la caf va me verser combien ?'
    ],
    // « la Sécu va me rembourser combien ? » : ce qu'elle a déjà versé, si elle verse sur ce compte
    [
      /^(?:quand (?:est ce que )?)?(?:la )?(?:secu|securite sociale|cpam|cgss) (?:va |vont |m a |me |doit )(?:me |m )?(?:deja )?(?:rembourse[rs]?|verse[rs]?|paye[rs]?|donne[rs]?|doit)(?: (?:combien|quoi|quand))?( (?:cette annee|ce mois(?: ci)?|cette semaine|l an(?:nee)? (?:dernier|derniere|passee?)|le mois dernier|en [a-z]+(?: 20\d\d)?|en 20\d\d|depuis .{4,24}))?$|^combien (?:est ce que )?(?:la )?(?:secu|securite sociale|cpam|cgss) (?:va |m a |me )(?:me |m )?(?:deja )?(?:rembourse[rs]?|verse[rs]?|paye[rs]?|donne[rs]?)( (?:cette annee|ce mois(?: ci)?|cette semaine|l an(?:nee)? (?:dernier|derniere|passee?)|le mois dernier|en [a-z]+(?: 20\d\d)?|en 20\d\d|depuis .{4,24}))?$/,
      (m) => ({qui: 'secu', per: m[1] || m[2] ? C.periodes((m[1] || m[2]) + ' ', M()).P : []})
    ],
    // « je peux aider un ami ? », « je peux lui prêter de l'argent ? », sans dire combien : jusqu'où tu peux aller
    [
      /^(?:combien )?(?:est ce que )?(?:je|on) (?:peux|peut|pourrais|pourrai) (?:(?:aider|depanner) (?!a )(.+)|(?:donner|preter|envoyer|filer|passer|virer|avancer)(?: (?:de l argent|des sous|un peu d argent|un peu|du fric|quelque chose))?(?: a (.+))?)$/,
      (m, q, t) =>
        /\d/.test(t) ||
        /\b(?:compter|compte|comptes|calculer|gerer|budget)\b/.test(t) ||
        // « je peux passer à découvert ? », « passer à la banque » : là, « passer » ne donne rien à personne
        / (?:passer|filer|avancer) a (?!(?:ma|mon|mes|notre|nos|un ami|une amie|quelqu un) )/.test(t + ' ')
          ? null
          : {don: (m[1] || m[2] || '').replace(/ (?:financierement|un peu|a .*)$/, '')}
    ]
  ];
  // la question que la phrase pose vraiment : une autre phrase, `false` si seul ton agent peut répondre, `null` si rien à redire.
  // `{don}` : la même envie qu'un achat sans prix, mais pour quelqu'un ; `{qui}` : quelqu'un dont je ne vois aucun virement
  function dire(q) {
    const t = nu(q);
    if (!t || t.length > 90 || !M()) return null;
    for (const [re, f] of R) {
      const m = t.match(re),
        r = m ? f(m, String(q), t) : null;
      if (r === false) return false;
      if (r && C.norm(r) !== C.norm(q)) return r;
    }
    return null;
  }

  /* ---------- 2. les trois réponses qui manquaient ---------- */
  const BAS =
      '(?:(?:au |le |la |les )?plus (?:bas|basse|serree?s?|dure?s?|difficiles?|compliquee?s?|tendue?s?|critiques?|chaude?s?|delicate?s?|risquee?s?)|(?:au |le |la |mon |ma |mes )?pires?|(?:le |mon |un )?creux)',
    PLUS_BAS = new RegExp('\\b' + BAS + '\\b'),
    DEMAIN =
      /\b(?:sera|seras|serai|serait|va|vais|vont|aurai|aura|a venir|qui viennent|qui vient|prochaine?s?|bientot|d ici|tombera|tomberai|descendra|descendrai|arrive|m attend|cette annee|dans l annee)\b/,
    HIER = /\b(?:etait|etais|(?:a|ont|j ai|ai) ete|j ai eu|j ai depense|derniers?|dernieres?|deja|jamais|depuis|avais|avait|ai je eu)\b/;
  function plusBas(t, q, s0) {
    const demain = DEMAIN.test(t);
    if (
      HIER.test(t) ||
      / \d+(?:\.\d+)? euros /.test(' ' + t + ' ') ||
      /\b(?:si|dette|dettes|prix|cher|depense|depenses|achat|achats)\b/.test(t)
    )
      return null;
    const descend =
        /^(?:jusqu ?a? ?(?:ouu|combien|quoi) .*(?:descend\w*|tomb\w*|plong\w*)|.*(?:va|vais) (?:descendre|tomber|plonger|baisser) (?:jusqu )?(?:a combien|jusqu ?a? ?ouu|a quoi|ouu))(?: (?:mon compte|mon solde|je))?$/.test(
          t
        ),
      creux =
        /^(?:c est quand |quand est |quand arrive |ouu est |c est quoi |voir |montre(?: moi)? )?(?:mon|le) (?:prochain )?creux(?: a (?:passer|venir))?$/.test(
          t
        ),
      bas = PLUS_BAS.test(t),
      avant = /\b(?:avant|d ici|jusqu a) (?:la |ma )?(?:prochaine )?(?:paye|paie)\b/.test(t),
      jour = avant || /\b(?:jours?|semaines?|journees?|moment|date)\b/.test(t),
      mois = /\b(?:mois|periodes?|annees?)\b/.test(t),
      // « quel est le jour le plus serré ? » : le jour à venir. « mon pire mois » tout court : celui que tu as déjà vécu
      juge = /\bplus (?:serre|dur|difficile|complique|tendu|critique|delicat|risque|bas)/.test(t);
    if (!descend && !creux && !(bas && (demain || (juge && (jour || mois)) || /^(?:c est )?quand\b/.test(t)))) return null;
    // « mon solde le plus bas cette année » : celui que tu as connu, tant que la phrase ne parle pas de la suite
    if (
      !descend &&
      !creux &&
      !avant &&
      /\b(?:solde|compte)\b/.test(t) &&
      /\bplus bas(?:se)?\b/.test(t) &&
      !/\b(?:sera|seras|serai|serait|va|vais|vont|aurai|aura|a venir|qui viennent|qui vient|prochaine?s?|bientot|d ici|tombera|tomberai|descendra|descendrai|arrive|m attend|quand)\b/.test(
        t
      )
    )
      return null;
    if (/\b(?:cours|prix|litre|dollar|bitcoin|taux|bourse|essence|gazole|loyer)\b/.test(t)) return null;
    const per = C.periodes(' ' + t + ' ', M(), true).P.filter((p) => p.b > M().today);
    return cadre({
      q,
      s0,
      m: 'plusbas',
      vue: avant || (jour && !mois && (!demain || /\b(?:jours?|journees?|semaines?)\b/.test(t))) ? 'jour' : 'mois',
      per: avant ? [] : per.slice(0, 1)
    });
  }
  const PAYE = '(?:ma |la |mon |le )?(?:prochaine? )?(?:paye|paie|salaire)',
    PASSE =
      '(?:passe|passera|tombe|tombera|part|partira|arrive|arrivera|sera preleve|est preleve|se preleve|sera debite|est debite|c est|est|sera)',
    ORDRE_A = new RegExp(
      '^' +
        PAYE +
        ' (?:est ce qu elle )?(?:arrive|arrivera|tombe|tombera|passe|passera|vient|viendra|sera la|est la|c est|est) (avant ou apres|avant|apres) (.+)$'
    ),
    ORDRE_B = new RegExp('^(.+?) (?:(?:ca|il|elle) )?' + PASSE + ' (avant ou apres|avant|apres) ' + PAYE + '$');
  function ordre(t, q, s0) {
    // « ce qui tombe après la paye » : une liste, pas une chose à situer
    if (/\b(?:combien|si|je|j|on|quoi|que|qui|quel|quelle|quels|quelles|quand)\b/.test(t)) return null;
    const a = t.match(ORDRE_A),
      z = a ? null : t.match(ORDRE_B),
      x = a ? a[2] : z ? z[1] : null,
      n = x && x.replace(/^(?:le |la |les |l |mon |ma |mes )?(?:prelevements? (?:de |d |du )?(?:la |l |le )?)?/, '').trim();
    if (!n || /^(?:noel|le week end|week end|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|tout|rien|ca)$/.test(n))
      return null;
    // « avant mes prélèvements ? » : ils ne tombent pas tous le même jour, c'est leur liste qui répond
    if (
      /^(?:(?:tous|toutes) )?(?:(?:les|mes|des) )?(?:autres )?(?:prelevements?|abonnements?|factures?|charges?|charges fixes|frais(?: fixes)?|depenses?|paiements?|echeances?|dettes?)$/.test(
        n
      )
    )
      return null;
    // « ma paye arrive avant le 5 ? », « le 7 janvier, c'est avant ma paye ? »
    const p = C.periodes(' ' + x + ' ', M(), true).P[0],
      T = connu(n),
      // « le remboursement à mon frère » : lui, pas tous tes remboursements
      E = T.length > 1 ? T.filter((y) => !(y.t === 'cat' && y.v.every((v) => /^Rembours/.test(v)))) : T;
    if (a && p) return null; // « ma paye arrive avant le 5 ? » : ta paye sait déjà répondre
    if (!a && !p && !E.length && !/ (?:passe|tombe|part|preleve|debite)/.test(' ' + t)) return null;
    const sens = a ? a[1] : z[2];
    return cadre({
      q,
      s0,
      m: 'ordre',
      sens: / ou /.test(sens) ? 'deux' : sens,
      tete: a ? 'paye' : 'lui',
      dit: n,
      per: p ? [p] : [],
      ents: p ? [] : E.slice(0, 1)
    });
  }
  // « mes fins de mois à venir », « mon solde mois par mois jusqu'en juin », « quelles fins de mois passent sous zéro ? »
  const SOIRS =
      /\bfins? (?:de|du) (?:mois|chaque mois)\b|\b(?:solde|compte)\b.*\b(?:mois (?:par|apres) mois|chaque mois|tous les mois)\b|\bmois (?:par|apres) mois\b.*\b(?:solde|compte)\b/,
    SOIRS_SEULS =
      /^(?:(?:c est quoi|voir|montre(?: moi)?|affiche|quelles? sont|a quoi ressemblent|comment (?:sont|seront|vont|s annoncent)) )?(?:mes|toutes mes) fins de mois(?: sont (?:vraiment |trop |tres |toujours )?(?:dures?|difficiles?|compliquees?|serrees?|galeres?))?$/;
  function finsDeMois(t, q, s0) {
    if (
      !SOIRS.test(t) ||
      HIER.test(t) ||
      /\b(?:si|combien|depens\w*|gagn\w*|achat\w*|prix|boucl\w*|arrondi\w*|difficiles?|dures?|comment (?:finir|faire|gerer|tenir)|plus (?:bas|basse|haut|haute))\b/.test(
        t
      ) ||
      / \d+(?:\.\d+)? euros /.test(' ' + t + ' ')
    )
      if (!SOIRS_SEULS.test(t)) return null;
    const rouge = /\b(?:sous zero|negati\w*|rouge|decouvert)\b/.test(t),
      per = C.periodes(' ' + t + ' ', M(), true).P.filter((p) => p.b > M().today && (p.mois || p.dici)),
      loin = per.some((p) => p.b.slice(0, 7) > M().cur);
    // une seule fin de mois nommée (« ma fin de mois ») : ton solde ce soir-là sait déjà répondre
    if (
      !rouge &&
      !loin &&
      !SOIRS_SEULS.test(t) &&
      !(DEMAIN.test(t) && /\bfins de mois\b|\bmois (?:par|apres) mois\b|\bchaque mois\b/.test(t))
    )
      return null;
    if (rouge && !/\bfins\b|\bquels? mois\b/.test(t)) return null;
    return cadre({q, s0, m: 'finsmois', rouge: rouge ? 1 : 0, per: loin ? per.slice(0, 1) : []});
  }
  // « et si j'arrête Netflix ? » : une chose que tu ne payes pas ici
  const ARRET =
      /^si (?:j|je|on) (?:(?:n ai plus|n a plus)|(?:arrete|arretais|resilie|resiliais|annule|annulais|coupe|coupais|supprime|supprimais|stoppe|vire|enleve|quitte) )(?: ?de payer )?(?:mon |ma |mes |l |le |la |les )?(?:abonnement |abo )?(?:a |de |d |chez )?(.{2,25})$/,
    PARENT =
      /^(?:combien )?(?:ma|mon) (belle soeur|beau pere|beau frere|belle fille|beau fils|belle famille)(?: (?:m a|me|m) (?:deja )?(?:donne|verse|file|envoye|envoie|prete|rendu|rembourse)(?: combien)?)?$/;
  function absent(t, q, s0) {
    const f = t.match(PARENT);
    if (f && !connu(f[1]).some((x) => x.g && NEO.plat(x.g.nom).includes(f[1]))) return cadre({q, s0, m: 'absent', qui: f[1]});
    const a = t.match(ARRET),
      x = a && a[1].trim(),
      // « et si j'arrête de fumer et Netflix ? » : ce que je connais se calcule, le reste se dit
      parts = x && / et /.test(x) ? x.split(/ et (?:de |d )?(?:mon |ma |mes |l |le |la |les )?/).map((y) => y.trim()) : [],
      vus = parts.filter((y) => connu(y).length);
    if (vus.length && vus.length < parts.length) {
      const c = C.comprendre(q, null, {tel: 1});
      if (c && c.m === 'si' && c.si && c.si.dits.length === vus.length)
        return Object.assign(c, {inconnus: parts.filter((y) => !vus.includes(y)).map((y) => NEO.etat.outils.telQuel(q, y))});
    }
    if (
      !x ||
      / \d/.test(' ' + x) ||
      /^(?:de|d|ca|cela|tout|tous|toutes?|la|le|rien|maintenant|definitivement)\b/.test(x) ||
      /\b(?:travail\w*|boulot|job|taf|etudes?|ecole|cours|licence|master|contrat|alternance|apprentissage|frais|banque)\b/.test(x) ||
      // « j'arrête de compter » : ce qu'on fait, pas ce qu'on paye
      /^(?!boire|fumer|sortir|manger|jouer)[a-z]{3,}(?:er|ir|re)(?: |$)/.test(x) ||
      connu(x).length
    )
      return null;
    // le reste de la page sait-il déjà de quoi il s'agit ?
    const c = C.comprendre(q, null, {tel: 1});
    return c && !(c.m === 'suppose' && c.sup && c.sup.t === 'flou') && !(c.m === 'si' && c.si && c.si.brut)
      ? null
      : cadre({q, s0, m: 'absent', quoi: x});
  }
  // « combien j'ai versé sur mon livret ? », « combien j'ai repris à mon épargne en 2026 ? » : l'argent passé d'un compte à l'autre
  const VERSER = 'mis|verse|vire|place|depose|envoye|transfere|mets|economise',
    REPRENDRE = 'retire|pris|repris|pioche|sorti|recupere|rapatrie|ramene|tire|enleve|puise',
    LIVRET =
      '(?:(?:mon|mes|le|un|ma|l) )?(?:livrets?(?: a| jeune| d epargne)?|epargne|comptes? epargne|economies|tirelire|autres? comptes?)',
    DEDANS = ' ?(?:d argent |de sous )?(?:sur|dans|vers|de|du|depuis|a) ' + LIVRET + '(?: (.+))?$',
    EP = [
      new RegExp('^combien (?:est ce que )?(?:j ai|on a|je|ai je) (?:deja )?(' + VERSER + '|' + REPRENDRE + ')' + DEDANS),
      new RegExp('^(?:j ai|on a|je) (?:deja )?(' + VERSER + '|' + REPRENDRE + ') combien' + DEDANS),
      new RegExp('^(?:mes |les |combien de )?(versements?|virements?|retraits?) (?:sur|dans|vers|de|du|depuis) ' + LIVRET + '(?: (.+))?$')
    ];
  function epargne(t, q, s0) {
    const x = EP.map((re) => t.match(re)).find(Boolean);
    if (!x || / si /.test(' ' + t + ' ')) return null;
    const reste = (x[2] || '').trim(),
      per = reste ? C.periodes(' ' + reste + ' ', M(), false).P : [];
    if (reste && !per.length && !/^(?:en tout|au total|depuis le debut)$/.test(reste)) return null;
    return cadre({
      q,
      s0,
      m: 'cote',
      mis: new RegExp('^(?:' + VERSER + '|versements?|virements?)$').test(x[1]) ? 1 : -1,
      livret: / livret/.test(' ' + t) ? 1 : 0,
      per: per.slice(0, 1)
    });
  }
  /* « il me manque combien par mois ? », « de combien je dois réduire ? », « il me faudrait quel salaire ? » :
     la même question, prise par trois bouts. Une date proche (« avant ma paye », « ce mois-ci ») ou un achat ont déjà leur réponse */
  const ROUGE = '(?:sous zero|a zero|dans le rouge|a decouvert|(?:de |du )?decouvert|en negatif|a sec|en galere|galerer|dans la galere)',
    BUT = new RegExp(
      ' (?:pour|afin de|afin d|histoire de|histoire d|et) (?:' +
        [
          'm en sortir|m en tirer|y arriver|joindre les deux bouts|que ca (?:passe|tienne|aille|suffise)|tenir|vivre',
          '(?:etre|rester|vivre|me sentir) (?:enfin |vraiment )?(?:tranquille|a l aise|bien|serein|sereine|correctement|normalement|mieux)',
          '(?:(?:plus|pas|jamais) )*(?:etre|passer|finir|terminer|tomber|aller|descendre|me retrouver|avoir|repasser)? ?(?:(?:plus|pas|jamais) )*(?:(?:mes|le|un|les) (?:fins de )?mois )?' +
            ROUGE,
          'sortir (?:du rouge|du decouvert|de la galere)|(?:rester|etre|finir) (?:au dessus de zero|dans le vert|en positif|positif)'
        ].join('|') +
        ')$'
    ),
    BESOIN = /\b(?:faut|faudrait|faudra|faille|dois|devrais|devrai|manque|manquerait|manquera|besoin|trop)\b/,
    CHAQUE_MOIS = /\b(?:par|chaque|tous les|toutes les) (mois|semaine|jour|an|annee)s?\b/,
    DE_PLUS =
      'combien quelle somme il me m faut faudrait faudra manque manquerait manquera de d en plus je j dois devrais que gagner gagne toucher touche trouver trouve recevoir rentrer rentre argent sous thune thunes fric euros ai aurais aurai besoin supplementaire supplementaires est ce c a au minimum encore par mois chaque tous toutes les semaine semaines jour jours an ans annee',
    DE_MOINS =
      'combien il faut faudrait faudra de d en moins je j dois devrais que reduire reduise baisser baisse diminuer diminue depenser depense couper coupe economiser economise trop me serrer serre la ceinture mes ma mon les depenses vie courante train rythme budget achats a au est ce c par mois chaque tous toutes semaine semaines jour jours an ans annee',
    UN_SALAIRE =
      'combien quel quelle quels il me m faut faudrait faudra manque je j dois devrais que gagner gagne toucher touche avoir ai aurais besoin d de un une salaire paye paie revenu revenus net minimum au est ce c serait comme par mois chaque tous les';
  function ecart(t0, q, s0) {
    let t = t0.replace(/\b(?:ne|n) (?=\w)/g, '');
    // « … par mois jusqu'en juin ? » : seules les fins de mois jusque-là comptent
    const bout = t.match(
        / (?:jusqu (?:en|a|au)|d ici)(?: a)?(?: la)?(?: fin)?(?: (?:de|d|du mois de))? (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?: (20\d\d))?$/
      ),
      m = M();
    let fin = null;
    if (bout) {
      const k = String(B().MOISL.findIndex((x) => NEO.plat(x).trim() === bout[1]) + 1).padStart(2, '0'),
        an = +m.cur.slice(0, 4);
      fin = bout[2] ? bout[2] + '-' + k : [an, an + 1].map((y) => y + '-' + k).find((y) => y >= m.cur);
      if (fin < m.cur || fin > '2034-12') return null;
      t = t.slice(0, bout.index);
    }
    const but = t.match(BUT);
    if (but) t = t.slice(0, but.index);
    // « combien je devrais gagner ? » : ce que dit la loi, pas ce qu'il te faut
    if (!but && !bout && /\bje devrais (?:gagner|toucher|etre paye|recevoir)\b/.test(t) && !/\b(?:de|en) plus\b/.test(t)) return null;
    if (!(BESOIN.test(t) || (but && /\bminimum\b/.test(t))) || !/\b(?:combien|quel|quelle|quels|somme)\b/.test(t)) return null;
    const u = (t.match(CHAQUE_MOIS) || [])[1] || null,
      x = (ton) => cadre({q, s0, m: 'ecart', ton, u: u ? u.replace('annee', 'an') : null, fin: ton === 'moins' ? null : fin});
    if (
      /\b(?:reduir\w*|reduis\w*|baiss\w*|diminu\w*|coupe\w*|serre\w*|(?:de|en) (?:moins|trop))\b/.test(t) ||
      (but && /\beconomise/.test(t))
    ) {
      if (fin) return null;
      if (fait(t, DE_MOINS)) return x('moins');
      // « de combien je dois réduire mes courses ? » : un seul poste, face à son enveloppe
      const W = new Set(DE_MOINS.split(' ')),
        reste = t.split(' ').filter((w) => !W.has(w)),
        E = reste.length && reste.length < 4 ? connu(reste.join(' ')) : [];
      return E.length === 1 &&
        E[0].t === 'cat' &&
        E[0].v.length === 1 &&
        !/^(?:Charges fixes|Projets et dettes)$/.test(B().groupOf(E[0].v[0]).nom)
        ? Object.assign(x('moins'), {ents: E, u: null})
        : null;
    }
    if (/\b(?:(?:de|en) plus|supplementaires?)\b/.test(t) || (/\bmanqu/.test(t) && (u || but))) return fait(t, DE_PLUS) ? x('plus') : null;
    if (/\b(?:salaire|paye|paie|revenus?|gagner?|toucher?)\b/.test(t)) return fait(t, UN_SALAIRE) ? x('salaire') : null;
    return null;
  }
  function lire(s1, q) {
    const t = nu(q);
    if (!t || t.length > 90 || !M() || !NEO.T) return null;
    const s0 = C.norm(q);
    return plusBas(t, q, s0) || finsDeMois(t, q, s0) || ordre(t, q, s0) || epargne(t, q, s0) || ecart(t, q, s0) || absent(t, q, s0);
  }

  const veille = () => B().addDays(M().payDate, -1),
    // l'année ne se dit que si la date est loin : dans les prochains mois, « le 14 mars » suffit
    leJour = (d) => 'le ' + B().fj(d) + (Math.abs(B().diffDays(M().today, d)) > 300 ? ' ' + d.slice(0, 4) : ''),
    dansJours = (a, z) => B().plural(Math.abs(B().diffDays(a, z)), 'jour');
  C.REP.plusbas = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      F = m.fdm;
    if (m.vieux || m.aveugle || m.payAttendue || !F || !F.scen[0] || !NEO.creux) return C.sansVue ? C.sansVue(c) : null;
    const env = F.scen[0].id === 'env',
      tenu = env ? 'en tenant tes enveloppes' : 'au rythme de ce mois',
      p = c.per[0] || null,
      f = NEO.futurs.liste()[0],
      cal = NEO.futurs.calcul(f),
      du = p ? p.a.slice(0, 7) : m.cur,
      au = p ? p.b.slice(0, 7) : '9999',
      // les fins de mois d'un chemin, entre ces deux mois ; la plus basse
      creuse = (V) => V.filter((x) => x[0] >= du && x[0] <= au && x[0] >= m.cur).sort((x, y) => x[1] - y[1] || (x[0] < y[0] ? -1 : 1))[0],
      finDe = (A) => cal.mois.map((mo) => [mo, A[T.idx(mo + '-' + String(b.dim(mo)).padStart(2, '0'))]]).filter((x) => x[1] != null),
      bas = creuse(cal.mois.map((mo, i) => [mo, cal.V[i]])),
      pire = creuse(finDe(T.Bas)),
      K = NEO.creux.phrase(),
      k = K && K.C,
      j = T.paye - 1,
      a1 = T.A[j],
      h1 = T.Bas[j],
      tot = (() => {
        for (let i = T.auj + 1; i < T.paye; i++) if (T.Bas[i] < -0.005) return T.date(i);
        return null;
      })(),
      vJour = '<b>' + maj(leJour(veille())) + ', la veille de ta paye</b> : ' + P(a1) + ' ' + tenu + ', ' + P(h1) + ' à ton rythme actuel.',
      vMois = bas
        ? '<b>Fin ' +
          b.fml(bas[0]) +
          '</b> : ' +
          P0(bas[1]) +
          (bas[1] < 0 ? ', même ' : ', ') +
          tenu +
          ". C'est ta fin de mois la plus basse " +
          (p ? p.nom : "d'ici fin 2034") +
          '.'
        : '',
      parJour = c.vue === 'jour' || !bas;
    return {
      gros: parJour ? a1 : bas[1],
      court: parJour ? b.fj(veille()) : 'fin ' + b.fml(bas[0]),
      phrase: parJour ? vJour : vMois,
      notes: [
        parJour
          ? tot
            ? 'À ton rythme actuel, ton compte passe sous zéro ' + leJour(tot) + '.'
            : ''
          : pire && Math.abs(pire[1] - bas[1]) > 1
            ? "À ton rythme actuel, c'est plus bas : " + P0(pire[1]) + ' fin ' + b.fml(pire[0]) + '.'
            : '',
        parJour
          ? bas && bas[1] < a1 - 1
            ? 'Plus loin, tu descends plus bas : ' + P0(bas[1]) + ' fin ' + b.fml(bas[0]) + ', ' + tenu + '.'
            : ''
          : 'Avant ta prochaine paye, le plus bas est la veille, ' +
            leJour(veille()) +
            ' : ' +
            P0(a1) +
            ' ' +
            tenu +
            ', ' +
            P0(h1) +
            ' à ton rythme actuel.',
        k ? 'Avec <b>' + P0(k.plus) + ' de plus par mois</b>, plus aucun mois ne finirait sous zéro.' : ''
      ].filter(Boolean),
      act: k ? ['Voir le creux à passer', 'creux', ''] : null,
      jour: parJour ? veille() : bas[0] + '-' + String(b.dim(bas[0])).padStart(2, '0'),
      suites: [
        parJour ? ['Et mois par mois ?', vers(c, 'plusbas', {vue: 'mois'})] : ['Et avant ma paye ?', vers(c, 'plusbas', {vue: 'jour'})],
        ['Quand ça ira mieux ?', C.comprendre('quand est-ce que ça ira mieux ?', null, {})],
        ['Combien je peux gagner ?', C.comprendre('comment gagner plus ?', null, {})]
      ].filter((x) => x[1]),
      ops: [],
      n: m.ops.length,
      prevu: true
    };
  };

  const LAN = {jour: 365.25, semaine: 52, mois: 12, an: 1},
    // une somme par mois, dite dans l'unité demandée
    parU = (v, u) =>
      !u || u === 'mois'
        ? '<b>' + P0(v) + ' par mois</b>'
        : '<b>' + (u === 'jour' ? P : P0)((v * 12) / LAN[u]) + ' par ' + u + '</b> (' + P0(v) + ' par mois)';
  C.REP.ecart = (c) => {
    const b = B(),
      m = M(),
      F = m.fdm;
    if (m.vieux || m.aveugle || m.payAttendue || !F || !F.scen[0] || !NEO.creux || !NEO.futurs) return C.sansVue ? C.sansVue(c) : null;
    const FU = NEO.futurs.liste(),
      f = (id) => NEO.futurs.calcul(FU.find((x) => x.id === id) || FU[0]),
      a = f('tenir'),
      h = f('actuel'),
      nx = b.nextM(m.cur),
      ici = b.partIci(m),
      sal = c.ton === 'salaire',
      // une somme en plus entre dès le mois prochain, ou dès aujourd'hui si ta paye du mois est encore à venir ; un salaire, à partir de ta prochaine paye
      lim = c.fin ? a.mois.indexOf(c.fin) + 1 || undefined : undefined,
      jusquA = lim ? " d'ici fin " + b.fml(c.fin) : '',
      KA = b.creux(a.mois, a.V, lim, sal ? a.mois[0] : nx, sal ? 0 : ici),
      KH = b.creux(h.mois, h.V, lim, sal ? h.mois[0] : nx, sal ? 0 : ici),
      K = KA || KH,
      TA = 'en tenant tes enveloppes',
      TH = 'à ton rythme actuel',
      SI = ' Avec ça, plus aucune fin de mois sous zéro' + jusquA + '.',
      p = m.salaireMois(m.payMois),
      jusque = K ? (KA ? a : h).mois[K.a] : null,
      L = window.PISTES ? window.PISTES.liste(m, NEO.T).filter((x) => x.active && !x.fait && x.mois >= 1) : [],
      forte = KA
        ? L.filter((x) => x.mois >= KA.plus && x.cert >= 0.3 && (!sal || x.groupe === 'rh')).sort(
            (x, y) => y.mois * y.cert - x.mois * x.cert
          )[0]
        : null,
      piste = forte
        ? 'Ta piste « ' + e(forte.nom || forte.titre) + ' » vaut ' + P0(forte.mois) + ' par mois à elle seule, si elle marche.'
        : '',
      suite = (ton, nom) => (c.ton === ton ? null : [nom, vers(c, 'ecart', {ton, u: null})]),
      suites = [
        suite('plus', 'Combien il me manque par mois ?'),
        suite('moins', 'De combien je dois réduire ?'),
        suite('salaire', 'Quel salaire il me faudrait ?'),
        ['Quand ça ira mieux ?', C.comprendre('quand est-ce que ça ira mieux ?', null, {})],
        [
          c.ton === 'moins' ? 'Où dépenser moins ?' : 'Combien je peux gagner ?',
          C.comprendre(c.ton === 'moins' ? 'dépenser moins' : 'comment gagner plus ?', null, {})
        ]
      ].filter((x) => x && x[1]),
      base = {act: K ? ['Voir le creux à passer', 'creux', ''] : null, suites, ops: [], n: m.ops.length, prevu: true};
    if (c.ton === 'moins' && c.ents.length) {
      const cat = c.ents[0].v[0],
        r = Math.max(
          0,
          b.parMois90(m, (o) => o.cat === cat)
        ),
        v = NEO.enveloppe(cat) || 0,
        d = r - v,
        ici = ' : tu y mets ' + P0(r) + ' par mois, ton enveloppe prévoit ' + P0(v) + '.';
      return Object.assign(base, {
        gros: Math.max(0, b.r2(d)),
        court: d < 0.5 ? 'rien' : null,
        phrase:
          d < 0.5
            ? r < 0.5
              ? "<b>De rien :</b> tu n'y mets rien en ce moment."
              : '<b>De rien</b>' + ici
            : v > 0
              ? 'De <b>' + P0(d) + ' par mois</b>' + ici
              : 'Tu y mets <b>' + P0(r) + ' par mois</b>, et aucune de tes enveloppes ne le prévoit.',
        notes: [
          'Compté sur tes 90 derniers jours.',
          v > 0 || r < 2 ? '' : 'Moitié moins, ça ferait ' + P0(r / 2) + ' de plus chaque mois.'
        ].filter(Boolean),
        act: null,
        suites: [
          ['Et en tout ?', vers(c, 'ecart', {ton: 'moins'})],
          ['Où dépenser moins ?', C.comprendre('dépenser moins', null, {})]
        ].filter((x) => x[1])
      });
    }
    if (c.ton === 'moins') {
      const v = m.plan.base.v,
        r = m.proj.reel,
        d = r - v,
        env = F.scen[0].id === 'env' ? F.scen[0] : null,
        jour = c.u === 'jour' && F.jours > 1 && F.parJour > 0 && F.hab.parJour > F.parJour,
        paye = 'dès ta paye du ' + b.fj(m.payDate),
        serre = maj(b.fml(m.plan.base.worst)) + ' est le mois le plus serré.';
      if (d < 0.5)
        return Object.assign(base, {
          gros: 0,
          court: 'rien',
          phrase: '<b>Rien à réduire :</b> tu dépenses ' + P0(r) + ' par mois pour vivre, et ' + P0(v) + ' tiennent sans passer sous zéro.',
          notes: [serre],
          act: null
        });
      if (v < 1)
        return Object.assign(base, {
          gros: B().r2(r),
          phrase: '<b>Réduire ne suffira pas :</b> même sans rien dépenser pour vivre, ton compte passerait sous zéro.',
          notes: [serre, KA ? 'En tenant tes enveloppes, il te manque ' + P0(KA.plus) + ' par mois.' : '', piste].filter(Boolean)
        });
      const mois = 'de ' + parU(d, jour ? null : c.u) + ', ' + paye + ' : ' + P0(v) + ' pour vivre au lieu de ' + P0(r) + '.';
      return Object.assign(base, {
        gros: jour ? b.r2(F.hab.parJour - F.parJour) : b.r2(d),
        phrase: jour
          ? "D'ici ta paye, de <b>" +
            P(F.hab.parJour - F.parJour) +
            ' par jour</b> : ' +
            P(F.parJour) +
            ' au lieu de ' +
            P(F.hab.parJour) +
            " d'habitude."
          : maj(mois),
        notes: [
          jour
            ? 'Ensuite, ' + mois
            : env && F.hab.parJour > env.parJour
              ? "D'ici là, tiens tes enveloppes : " + P(env.parJour) + ' par jour, au lieu de ' + P(F.hab.parJour) + " d'habitude."
              : '',
          serre,
          env && m.proj.budVar > v + 0.5
            ? 'Tes enveloppes prévoient ' +
              P0(m.proj.budVar) +
              ' par mois : même en les tenant, il reste ' +
              P0(m.proj.budVar - v) +
              ' à trouver.'
            : ''
        ].filter(Boolean)
      });
    }
    if (!K)
      return Object.assign(base, {
        gros: 0,
        court: 'rien',
        phrase:
          '<b>' +
          (sal ? 'Ta paye suffit' : 'Rien') +
          ' :</b> ni ' +
          TA +
          ', ni ' +
          TH +
          ', une fin de mois ne passe sous zéro' +
          (jusquA || " d'ici fin 2034") +
          '.',
        notes: []
      });
    const dit = (k) => (sal ? '<b>' + P0(p + k.plus) + ' net par mois</b>' : parU(k.plus, c.u)),
      cout = sal && C.REP.vivre ? C.REP.vivre(vers(c, 'vivre')) : null;
    return Object.assign(base, {
      gros: sal ? b.r2(p + K.plus) : K.plus,
      phrase: KA
        ? (sal ? 'Environ ' : 'Il te manque ') +
          dit(KA) +
          (sal ? ' au lieu de ' + P0(p) + ',' : '') +
          ' ' +
          TA +
          (KH && !sal ? ', ' + (c.u && c.u !== 'mois' ? parU(KH.plus, c.u) : '<b>' + P0(KH.plus) + '</b>') + ' ' + TH : '') +
          (KH || sal ? '' : ', rien ' + TH) +
          '.' +
          SI
        : (sal ? 'Ta paye suffit ' : '<b>Rien</b> ') +
          TA +
          ' : aucune fin de mois ne passe sous zéro' +
          jusquA +
          '. ' +
          maj(TH) +
          ', ' +
          (sal ? 'il faudrait environ ' : 'il te manque ') +
          dit(KH) +
          '.',
      notes: [
        (sal
          ? 'Soit ' + P0(K.plus) + ' de plus à chaque paye, dès celle du ' + b.fj(m.payDate)
          : 'Compté dès ' + (ici ? "aujourd'hui" : b.fml(nx))) +
          ", jusqu'en " +
          b.fml(jusque) +
          '.' +
          (m.traj.hireM === b.nextM(jusque) ? " Après, c'est ton embauche : une hypothèse, rien n'est signé." : ''),
        // à ce rythme, la paye arrive déjà dans le trou : c'est lui qui fait grimper le salaire qu'il faudrait
        sal && KA && KH
          ? maj(TH) +
            ' : ' +
            P0(p + KH.plus) +
            (F.hab.soldePaye < -0.5 ? ', parce que tu arriverais déjà à la paye avec ' + P0(F.hab.soldePaye) : '') +
            '.'
          : sal && KA
            ? maj(TH) + ', ta paye suffit.'
            : '',
        piste,
        sal && cout && cout.gros > 0
          ? 'Un mois ordinaire te coûte environ ' + P0(cout.gros) + ' ' + TH + ', sans tes dettes ni ton loyer à venir.'
          : 'Sans rien changer, le plus bas : ' +
            (KA ? P0(KA.v) + ' fin ' + b.fml(KA.m) + ' ' + TA + (KH ? ', ' : '') : '') +
            (KH ? P0(KH.v) + ' fin ' + b.fml(KH.m) + ' ' + TH : '') +
            '.'
      ].filter(Boolean)
    });
  };

  C.REP.finsmois = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      F = m.fdm;
    if (m.vieux || m.aveugle || m.payAttendue || !F || !F.scen[0]) return C.sansVue ? C.sansVue(c) : null;
    const tenu = F.scen[0].id === 'env' ? 'en tenant tes enveloppes' : 'au rythme de ce mois',
      soir = (mo) => mo + '-' + String(b.dim(mo)).padStart(2, '0'),
      cal = NEO.futurs.calcul(NEO.futurs.liste()[0]),
      p = c.per[0] || null,
      du = p && p.a.slice(0, 7) > m.cur ? p.a.slice(0, 7) : m.cur,
      au = p ? p.b.slice(0, 7) : null,
      // le chemin jour après jour : il commence dès ce mois-ci, les futurs seulement à la prochaine paye
      mois = [m.cur];
    while (mois[mois.length - 1] < cal.mois[cal.mois.length - 1]) mois.push(b.nextM(mois[mois.length - 1]));
    const tout = mois
        .map((mo) => ({m: mo, v: T.A[T.idx(soir(mo))], h: T.Bas[T.idx(soir(mo))]}))
        .filter((x) => x.m >= du && (!au || x.m <= au) && x.v != null && x.h != null),
      // douze mois quand aucune fin n'est dite ; toutes, pour compter celles qui passent sous zéro
      L = au || c.rouge ? tout : tout.slice(0, 12);
    if (!L.length) return null;
    const nomF = (x) => 'fin ' + b.fml(x.m),
      sous = (k) => L.filter((x) => x[k] < -0.005),
      bas = (k) => L.reduce((x, y) => (y[k] < x[k] ? y : x)),
      haut = (k) => L.reduce((x, y) => (y[k] > x[k] ? y : x)),
      suite = (X) =>
        X.length > 1
          ? ', ' +
            (X.length === X.findIndex((x) => x === X[X.length - 1]) + 1 && L.indexOf(X[X.length - 1]) - L.indexOf(X[0]) === X.length - 1
              ? 'de ' + b.fml(X[0].m) + ' à '
              : 'entre ' + b.fml(X[0].m) + ' et ') +
            b.fml(X[X.length - 1].m)
          : ', ' + nomF(X[0]),
      fins = (n) => b.plural(n, 'fin de mois', 'fins de mois'),
      R = sous('v'),
      Rh = sous('h'),
      der = L[L.length - 1],
      K = NEO.creux && NEO.creux.phrase(),
      k = K && K.C,
      grand = L.length > 24 ? L.filter((x, i) => i % Math.ceil(L.length / 24) === 0 || x === der) : L;
    return {
      gros: c.rouge ? null : der.v,
      court: c.rouge ? (R.length ? b.plural(R.length, 'mois', 'mois') + ' sous zéro' : 'aucune') : b.eur0(der.v) + ' ' + nomF(der),
      phrase: c.rouge
        ? R.length
          ? '<b>' +
            fins(R.length) +
            ' sous zéro</b>' +
            suite(R) +
            ', même ' +
            tenu +
            '. La plus basse : ' +
            P0(bas('v').v) +
            ', ' +
            nomF(bas('v')) +
            '.'
          : '<b>Aucune</b>, ' + tenu + (p ? ', ' + p.nom : '') + '. La plus basse : ' + P0(bas('v').v) + ', ' + nomF(bas('v')) + '.'
        : L.length === 1
          ? '<b>' + maj(nomF(der)) + '</b>, tu aurais ' + P0(der.v) + ' ' + tenu + ', ' + P0(der.h) + ' à ton rythme actuel.'
          : maj(tenu) +
            ', tu aurais <b>' +
            P0(der.v) +
            ' ' +
            nomF(der) +
            '</b>. La plus haute : ' +
            P0(haut('v').v) +
            ', ' +
            nomF(haut('v')) +
            '. La plus basse : ' +
            P0(bas('v').v) +
            ', ' +
            nomF(bas('v')) +
            '.',
      notes: [
        c.rouge
          ? Rh.length
            ? 'À ton rythme actuel : ' +
              fins(Rh.length) +
              ' sous zéro' +
              suite(Rh) +
              ", jusqu'à " +
              P0(bas('h').h) +
              ' ' +
              nomF(bas('h')) +
              '.'
            : 'À ton rythme actuel, aucune non plus.'
          : L.length > 1
            ? 'À ton rythme actuel : ' + P0(der.h) + ' ' + nomF(der) + '.'
            : '',
        c.rouge
          ? ''
          : R.length
            ? fins(R.length) + ' sous zéro sur ' + L.length + ', même ' + tenu + '.'
            : 'Aucune sous zéro, ' + tenu + '.',
        k ? 'Avec <b>' + P0(k.plus) + ' de plus par mois</b>, plus aucun mois ne finirait sous zéro.' : ''
      ].filter(Boolean),
      graph:
        grand.length > 1
          ? {
              t: 'mois',
              signe: 1,
              L: grand.map((x) => ({
                m: x.m,
                v: b.r2(x.v),
                c: vers(c, 'solde', {s0: '', per: [{a: soir(x.m), b: soir(x.m), jour: true, nom: nomF(x), futur: true}]})
              }))
            }
          : null,
      act: k ? ['Voir le creux à passer', 'creux', ''] : null,
      jour: soir(c.rouge && R.length ? bas('v').m : der.m),
      ops: [],
      suites: [
        ['Et les douze dernières ?', C.comprendre('mon solde à la fin de chaque mois', null, {})],
        ['Quand ça ira mieux ?', C.comprendre('quand est-ce que ça ira mieux ?', null, {})]
      ].filter((x) => x[1]),
      n: m.ops.length,
      prevu: true
    };
  };
  C.REP.ordre = (c) => {
    const b = B(),
      m = M(),
      T = NEO.T,
      typo = NEO.etat.outils.telQuel(c.q, c.dit),
      Z = b.PERSO || {},
      // le nom tel qu'il s'écrit sur tes contrats, sinon tel que tu l'as tapé
      nomX =
        c.ents[0] &&
        ((c.ents[0].t === 'march' && c.ents[0].g) ||
          (c.ents.length === 1 && NEO.plat(C.nomEnt(c.ents[0])).trim() === NEO.plat(typo).trim()))
          ? C.nomEnt(c.ents[0])
          : [Z.assureur, Z.operateur, Z.banque].find((y) => y && NEO.plat(y).trim() === NEO.plat(typo).trim()) || maj(typo);
    if (m.aveugle || m.payAttendue) return C.sansVue ? C.sansVue(c) : null;
    const p = c.per[0] || null,
      tous = p
        ? []
        : C.dus(
            vers(c, 'prochain', {ents: c.ents, mots: c.ents.length ? [] : c.dit.split(' ')}),
            T.auj + 1,
            Math.min(T.N - 1, T.auj + 370)
          ),
      // un départ, un concert : son jour à lui
      ev = p
        ? null
        : NEO.contrats
            .evenements()
            .filter((y) => y.date > m.today)
            .find(
              (y, i, L) =>
                c.dit.split(' ').some((w) => y.mots.has(w)) || (L.length === 1 && /\b(?:voyage|vacances|depart|sejour)\b/.test(c.dit))
            ),
      // ce que tu rends à quelqu'un pour ce projet, ce n'est pas le projet
      vrais = tous.filter((y) => y.o.type !== 'dette'),
      D = vrais.length || ev ? vrais : tous,
      x = D[0],
      d = p ? p.a : x ? T.date(x.i) : ev ? ev.date : null,
      // plusieurs sommes sous le même mot (« l'assurance ») : la première de chacune, du même côté de ta paye
      cote = (y) => T.date(y.i) < m.payDate,
      G = D.filter(
        (y, i) => cote(y) === cote(x) && y.i - x.i < 28 && D.findIndex((z) => z.o.cat === y.o.cat || z.o.montant === y.o.montant) === i
      ).slice(0, 3),
      // un loyer que tu ne paies pas encore
      dep = b.simDefaut(m).depart,
      aVenir = x && /^Loyer/.test(x.o.cat || '') && dep !== 'jamais' && dep > m.cur;
    if (!d)
      return {
        gros: null,
        court: 'rien de prévu',
        phrase:
          '<b>Rien de prévu pour « ' +
          e(nomX) +
          ' »</b> : je ne vois ni prélèvement ni somme à payer à ce nom dans les douze mois qui viennent.',
        notes: ['Ta paye, elle, arrive ' + leJour(m.payDate) + ' au plus tard.'],
        ops: [],
        suites: [['Ce qui va partir', C.comprendre("qu'est-ce qui va partir avant ma paye ?", null, {})]].filter((y) => y[1]),
        n: 0
      };
    const min = m.payDateMin || m.payDate,
      pAvant = m.payDate < d, // la paye est là avant, quoi qu'il arrive
      pApres = min > d, // elle arrive après, quoi qu'il arrive
      sur = pAvant || pApres,
      // « avant ou après ma paye ? » : les deux sont demandés, la réponse n'est ni oui ni non
      deux = c.sens === 'deux',
      vrai = c.tete === 'paye' ? (c.sens === 'avant' ? pAvant : pApres) : c.sens === 'avant' ? pApres : pAvant,
      un = (y, nom) => nom + ' ' + leJour(T.date(y.i)) + (y.o.montant ? ' (' + P(Math.abs(y.o.montant)) + ')' : ''),
      quoi = p
        ? ''
        : !x
          ? e(ev.nom) + ' ' + leJour(ev.date)
          : aVenir
            ? un(x, 'Ton futur loyer tombe')
            : x.o.type === 'dette' && c.ents[0] && c.ents[0].t === 'march'
              ? 'Tu rends ' +
                P(Math.abs(x.o.montant)) +
                ' à ' +
                C.aLui(e(C.nomEnt(c.ents[0]))).replace(/^T(?=a |on )/, 't') +
                ' ' +
                leJour(T.date(x.i))
              : G.length > 1
                ? b.etListe(G.map((y, i) => un(y, e(y.o.nu || y.o.label) + (i ? '' : ' passe'))))
                : un(x, e(nomX) + ' passe'),
      quandPaye = (min < m.payDate ? 'entre ' + leJour(min) + ' et ' : '') + leJour(m.payDate);
    return {
      gros: null,
      court: !sur ? 'le même jour, à un jour près' : deux ? (pApres ? 'avant' : 'après') : vrai ? 'oui' : 'non',
      phrase:
        (!sur
          ? '<b>Ça se joue à un jour près.</b> '
          : '<b>' +
            maj(
              (deux ? '' : vrai ? 'oui, ' : 'non, ') +
                (c.tete === 'paye' ? 'ta paye arrive ' + (pApres ? 'après' : 'avant') : (pApres ? 'avant' : 'après') + ' ta paye')
            ) +
            '.</b> ') +
        (p ? (pApres ? 'Ta paye arrive plus tard : ' : 'Ta paye arrive plus tôt : ') + quandPaye : quoi + ', ta paye arrive ' + quandPaye) +
        '.',
      notes: [
        x && pApres && x.o.montant
          ? (G.length > 1 ? 'Ces sommes sont déjà mises' : 'Cette somme est déjà mise') + " de côté dans ce qui te reste jusqu'à ta paye."
          : '',
        ev && !x && ev.e.statut === 'payé' ? 'Tout est déjà payé.' : '',
        ev && x ? e(ev.nom) + ' : ' + leJour(ev.date) + ', ' + (ev.date < min ? 'avant' : 'après') + ' ta paye.' : '',
        sur ? 'Écart : ' + dansJours(d, pApres ? min : m.payDate) + (pApres && min < m.payDate ? ' au moins' : '') + '.' : ''
      ].filter(Boolean),
      jour: d,
      ops: [],
      due: x ? [Object.assign({}, x.o, {date: d})] : null,
      suites: [
        ['Ma prochaine paye', C.comprendre("c'est quand ma paye ?", null, {})],
        ['Tout ce qui part avant', C.comprendre("qu'est-ce qui va partir avant ma paye ?", null, {})]
      ].filter((y) => y[1]),
      n: x ? 1 : 0
    };
  };

  const ALLIES = {
    secu: 'Sécu',
    'belle soeur': 'belle-sœur',
    'beau pere': 'beau-père',
    'beau frere': 'beau-frère',
    'belle fille': 'belle-fille',
    'beau fils': 'beau-fils',
    'belle famille': 'belle-famille'
  };
  C.REP.absent = (c) => {
    const b = B(),
      m = M(),
      dit = c.quoi ? NEO.etat.outils.telQuel(c.q, c.quoi) : ALLIES[c.qui] || c.qui,
      depuis = 'depuis ' + b.fml(m.months[0]),
      per = c.per[0],
      // la Sécu : ses virements, dès que ton compte en montre un
      T = c.qui === 'secu' ? NEO.base(m).L.filter((x) => x.v > 0 && SECU.test(x.txt)) : [],
      V = per ? T.filter((x) => x.date >= per.a && x.date <= per.b) : T,
      s = b.r2(b.sum(V, (x) => x.v)),
      der = T[T.length - 1];
    if (der)
      return {
        gros: s,
        court: V.length ? P(s) : 'rien',
        phrase: V.length
          ? "<b>La Sécu t'a versé " +
            P(s) +
            '</b> ' +
            (per ? per.nom : depuis) +
            ', en ' +
            b.plural(V.length, 'fois', 'fois') +
            (per && per.b >= m.today ? ", pour l'instant" : '') +
            '.'
          : '<b>Rien de la Sécu ' + e(per.nom) + '</b>.',
        notes: [
          'Son dernier virement : ' + P(der.v) + ' le ' + b.fj(der.date) + ' ' + der.date.slice(0, 4) + '.',
          'Quand elle paie directement le médecin ou la pharmacie, rien ne passe par ton compte.'
        ],
        ops: (V.length ? V : T).slice().reverse(),
        suites: [["Qui m'a envoyé de l'argent ?", C.comprendre("qui m'a envoyé de l'argent ?", null, {})]].filter((x) => x[1]),
        n: V.length
      };
    if (c.qui)
      return {
        gros: 0,
        court: 'rien vu',
        phrase:
          '<b>Je ne vois aucun virement de ' +
          (c.qui === 'secu' ? 'la ' : /^beau/.test(c.qui) ? 'ton ' : 'ta ') +
          e(dit) +
          '</b> ' +
          depuis +
          '.',
        notes: [
          c.qui === 'secu'
            ? "Elle verse sur le compte que tu lui as donné : si c'est un autre, je ne le vois pas."
            : 'Écris-moi son nom, tel que ta banque le montre : je te dirai tout ce qui est passé entre vous.'
        ],
        act: c.qui === 'secu' ? NEO.versPiste('remboursements-secu', 'Regarder où elle verse') : undefined,
        ops: [],
        suites: [["Qui m'a envoyé de l'argent ?", C.comprendre("qui m'a envoyé de l'argent ?", null, {})]].filter((x) => x[1]),
        n: 0
      };
    const ab = C.comprendre('mes abonnements', null, {});
    return {
      gros: 0,
      court: 'rien',
      phrase: '<b>Rien ne changerait :</b> je ne vois aucun paiement « ' + e(dit) + ' » sur ton compte ' + depuis + '.',
      notes: [
        "Si quelqu'un le paie pour toi, ou si tu le paies avec un autre compte, je ne le vois pas.",
        'Tu connais son prix ? Écris « et si je dépense 10 € de moins par mois ? » avec le bon montant.'
      ],
      ops: [],
      suites: [ab ? ['Mes abonnements', ab] : null, ['Dépenser moins', C.comprendre('dépenser moins', null, {})]].filter((x) => x && x[1]),
      n: 0
    };
  };

  /* ---------- 3. le titre et les choix ---------- */
  const nom = (c) =>
      c.m === 'plusbas'
        ? 'Ton point le plus bas' + (c.per[0] ? ' · ' + c.per[0].nom.replace(/^en /, '') : c.vue === 'jour' ? ' · avant ta paye' : '')
        : c.m === 'finsmois'
          ? (c.rouge ? 'Fins de mois sous zéro' : 'Tes fins de mois à venir') +
            (c.per[0] ? ' · ' + c.per[0].nom.replace(/^en /, '').replace(/^jusqu'à (?=[a-zéû]+ \d{4}$)/, "jusqu'en ") : '')
          : c.m === 'ordre'
            ? 'Avant ou après ta paye' + (c.ents[0] ? ' · ' + C.nomEnt(c.ents[0]) : '')
            : c.m === 'ecart'
              ? {plus: "Ce qu'il te manque chaque mois", moins: 'Dépenser moins : de combien', salaire: "Le salaire qu'il te faudrait"}[
                  c.ton
                ]
              : c.qui
                ? 'Argent reçu · ' + maj(ALLIES[c.qui] || c.qui)
                : 'Et si : sans ' + maj(NEO.etat.outils.telQuel(c.q, c.quoi || '')),
    sait = (c) => /^(?:plusbas|finsmois|ordre|absent|ecart)$/.test(c.m),
    compris = (c) =>
      c.m === 'plusbas'
        ? [
            {r: 'm', nom: 'Ton point le plus bas'},
            {r: 'v', nom: c.vue === 'jour' ? 'avant ta paye' : 'mois par mois'}
          ]
        : c.m === 'ecart'
          ? [
              {r: 'm', nom: nom(c)},
              {r: 't', nom: {plus: 'en gagnant plus', moins: 'en dépensant moins', salaire: 'avec un autre salaire'}[c.ton]}
            ]
          : [{r: 'm', nom: nom(c)}],
    choix = (c, x) =>
      x.r === 't'
        ? [
            ['En gagnant plus', vers(c, 'ecart', {ton: 'plus'}), c.ton === 'plus'],
            ['En dépensant moins', vers(c, 'ecart', {ton: 'moins'}), c.ton === 'moins'],
            ['Avec un autre salaire', vers(c, 'ecart', {ton: 'salaire'}), c.ton === 'salaire']
          ]
        : x.r === 'v'
          ? [
              ['Avant ta paye', vers(c, 'plusbas', {vue: 'jour'}), c.vue === 'jour'],
              ['Mois par mois', vers(c, 'plusbas', {vue: 'mois'}), c.vue !== 'jour']
            ]
          : [];
  // ce que `dire` rend quand aucune phrase ne suffit
  const pour = (x, q) => {
    if (x.qui) return cadre({q, s0: C.norm(q), m: 'absent', qui: x.qui, per: x.per || []});
    const c = C.comprendre("je peux m'acheter un truc ?", null, {tel: 1}),
      E = x.don ? connu(x.don).filter((y) => y.t === 'march') : [];
    return c && Object.assign(c, {don: 1, aQui: E[0] ? C.nomEnt(E[0]) : null});
  };
  NEO.autrement = {dire, lire, pour, sait, compris, choix, nom, outils: {R, nu, cadre, vers, connu}};
})();
