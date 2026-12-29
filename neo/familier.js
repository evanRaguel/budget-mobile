'use strict';
/* Le français de tous les jours : « en vrai », « vite fait », « ou pas », « c'est quand déjà ? ».
   1. Ces mots-là ne demandent rien : je les retire avant de lire la question.
   2. Des phrases entières que la page ne lisait pas, ramenées à la question qu'elles posent.
   3. Les réponses qui manquaient : l'argent de poche d'un voyage, ta vie d'avant dans une autre ville,
      trouver une somme vite, les kilomètres d'un plein, « je paye encore des choses là-bas ? ».
   4. Le garde-fou : une réponse qui laisse de côté un mot important ne se donne pas comme sûre. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    A = NEO && NEO.autrement;
  if (!A || !C) return;
  const {R, nu, cadre, vers, connu} = A.outils,
    B = () => window.BUDGET,
    M = () => NEO.M,
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    e = (s) => B().esc(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    dem = (q) => C.comprendre(q, null, {}),
    rep = (q) => {
      const c = dem(q);
      return c ? C.repondre(c) : null;
    };

  /* ---------- 1. les mots qui ne demandent rien ---------- */
  const PARTOUT = new Set(
      (
        'en vrai|en vrai de vrai|vite fait|au final|en gros|grosso modo|a la louche|du coup|en tout et pour tout|tout compris|toutes charges comprises|' +
        'franchement|honnetement|sincerement|serieusement|concretement|clairement|carrement|mdr|mdrr|lol|ptdr|xd|wesh|wsh|frr|frero|wallah|hein|euh|heu|hum|bah|ben|bref|' +
        'stp|svp|please|pls|s il te plait|s il te plais|steuplait|ou pas|ou non|ou quoi|oui ou non|tu vois|si tu veux|on va dire|par curiosite|juste comme ca'
      ).split('|')
    ),
    // « gros », « mec » : seulement tout au bout de la phrase, sinon « mon plus gros achat » y perdrait son sens
    BOUTS = new Set('bro|poto|mec|gros|frere|reuf|chef|cousin|le sang|la famille|l ami|mon ami|mon pote|l agent'.split('|')),
    FIN = new Set('la|deja|alors|quoi|au juste|exactement|merci|merci d avance|en ce moment la|du tout'.split('|')),
    DEBUT = new Set(
      'yo|vazi|vasy|vas y|cc|coucou|slt|salut|bonjour|bonsoir|hello|hey|ah|oh|ok|ouais|oui|non|bon|alors|et sinon|sinon|question|petite question|dis|dis moi'.split(
        '|'
      )
    );
  // la question sans ces mots, avec tes accents ; `null` si rien n'était à retirer
  function propre(q) {
    const W = String(q || '')
        .trim()
        .split(/\s+/),
      N = W.map((w) => NEO.plat(w).trim()),
      n = N.filter(Boolean).length,
      garde = N.map(() => true),
      suite = (i, k) =>
        N.slice(i, i + k)
          .filter(Boolean)
          .join(' ');
    if (n < 3 || n > 40) return null;
    // « l'agent est fini ? », « où en est l'agent ? » : là, l'agent est le sujet, pas quelqu'un qu'on appelle
    const DELUI =
      /\bl agent\b/.test(N.join(' ')) &&
      /\b(?:en (?:est|es)|fini\w*|termine\w*|prete?|avance\w*|marche|fonctionne|reste (?:quoi |encore )*a (?:faire|finir|corriger|ameliorer)|defauts?|bugs?|notes?|versions?|corrige\w*)\b/.test(
        N.join(' ')
      );
    let reste = n;
    const ote = (i, k) => {
      const m = N.slice(i, i + k).filter(Boolean).length;
      if (reste - m < 2) return false;
      for (let j = i; j < i + k; j++) garde[j] = false;
      reste -= m;
      return true;
    };
    for (let i = 0; i < W.length; i++)
      for (let k = Math.min(5, W.length - i); k > 0; k--)
        if (garde[i] && N[i] && PARTOUT.has(suite(i, k)) && !(N[i] === 'ou' && i < 2)) {
          if (ote(i, k)) i += k - 1;
          break;
        }
    // au début et à la fin, autant de fois qu'il y en a
    for (let fait = true; fait;) {
      fait = false;
      let a = garde.indexOf(true),
        z = garde.lastIndexOf(true);
      while (z > a && !N[z]) z--;
      for (let k = 3; k > 0 && !fait; k--) {
        const t = suite(a, k);
        // « hello bank » est une banque, pas un bonjour
        if (
          a + k <= z &&
          (DEBUT.has(t) || BOUTS.has(t)) &&
          !(t === 'l agent' && DELUI) &&
          !/\bou$/.test(t) &&
          !/^hello (?:bank|one)/.test(suite(a, 2)) &&
          // « dis-moi si… » annonce une question, « si » tout seul une hypothèse
          !(/^dis(?: moi)?$/.test(t) && /^(?:moi )?si\b/.test(suite(a + k, 2))) &&
          ote(a, k)
        )
          fait = true;
      }
      if (fait) continue;
      z = garde.lastIndexOf(true);
      while (z > a && !N[z]) z--;
      for (let k = 3; k > 0 && !fait; k--) {
        const t = suite(z - k + 1, k),
          avant = N[z - k] || '';
        if (z - k + 1 <= a) continue;
        if (
          (FIN.has(t) &&
            // « c'est quoi », « je paye quoi », « à qui, déjà » : là, le mot compte
            // « ma paye est là ? » : là, « là » compte
            !(t === 'la' && /^(?:est|sont|es|suis|etait|sera|toujours|encore|pas|plus|par|de|d|deja|jusque|en|des)$/.test(avant)) &&
            !(t === 'quoi' && !/^(?:euros?|cher|bien|grave|normal|vie|mois|paye|argent|moi)$/.test(avant)) &&
            !(t === 'deja' && !/\b(?:combien|quand|quoi|qui|quel|quelle|ou|comment)\b/.test(N.slice(0, z).join(' ')))) ||
          (BOUTS.has(t) &&
            !(t === 'l agent' && DELUI) &&
            !/^(?:mon|ma|mes|le|la|les|un|une|a|au|de|du|pour|chez|et|plus|trop|en|l)$/.test(avant))
        )
          if (ote(z - k + 1, k)) fait = true;
      }
    }
    if (garde.every(Boolean)) return null;
    const r = W.filter((_, i) => garde[i]).join(' ');
    // « c'est mon pire mois ou pas ? » reste une question
    return /\?\s*$/.test(q) && !/\?\s*$/.test(r) ? r + ' ?' : r;
  }
  A.propre = propre;

  /* ---------- 2. la même question, dite comme tous les jours ---------- */
  const SOMME = '(\\d+(?:\\.\\d+)?)(?: euros| balles)?',
    MOIS = '(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)',
    ARGENT = '(?:thunes?|sous|argent|budget|fric|ble|finances?|compte|oseille|tunes?|money|argent sur le compte)',
    CHAUD = '(?:chaud|dur|complique|serre|tendu|difficile|la merde|la galere|galere|short|horrible|rude|rouge|critique)',
    AIDE =
      /^(?:la |l |les |une |d |de |des )*(prime d activite|apl|aides? au logement|rsa|bourse|cheque energie|mobili jeune|aides? de la caf|caf)$/,
    LOGE = '(?:appart|appartement|logement|studio|chez moi|maison|loyer|colocation|coloc)',
    virgule = (x) => String(x).replace('.', ','),
    lieu = (x) => connu(x).filter((y) => y.t === 'ville' || y.t === 'zone')[0] || null;
  const OPE = '(?:operations?|paiements?|depenses?|achats?|tickets?|lignes?|transactions?|trucs?|choses?|noms?)',
    RANGER = '(?:identifier|trier|ranger|classer|reconnaitre|nommer|eclaircir|verifier avec (?:moi|toi))',
    PASRANGE =
      '(?:sans nom|inconnue?s?|(?:non|pas|jamais) (?:encore )?(?:identifiee?s?|reconnue?s?|rangee?s?|triee?s?|classee?s?|nommee?s?))';
  // « mon année » : en janvier, celle qui vient de finir
  const anDit = () => +M().today.slice(0, 4) - (M().today.slice(5, 7) === '01' ? 1 : 0),
    moisDit = (m) => B().MOISL[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4),
    AVOIR =
      '(?:(?:il )?(?:me |m )?restait combien|combien (?:(?:il )?(?:me |m )?restait|(?:j|on) avai[st])|(?:j|on) avai[st] combien|c etait (?:quoi|combien) mon (?:solde|compte))(?: sur (?:mon|le) compte)?',
    FINIR = '(?:je|j|on) (?:ai|a) (?:fini|termine|boucle)',
    COMBIEN0 = '(?:avec|a) combien(?: sur (?:mon|le) compte)?';
  const NEUVES = [
    // « le bilan de l'année », « mon année en chiffres »
    [
      /^(?:(?:fais|fait|donne|montre|c est quoi|je veux|sors) (?:moi )?)?(?:le |mon |un )?(?:bilan|resume|recap(?:itulatif)?|compte rendu) (?:annuel|(?:de |d )?(?:l |mon |une |toute l |toute mon )annee)(?: (2\d{3}))?(?: complete?| en chiffres)?$/,
      (m) => 'bilan de ' + (m[1] || anDit())
    ],
    [/^(?:toute )?(?:mon|l) annee(?: complete)?(?: en (?:chiffres|resume|bref|un coup d oeil))?$/, () => 'bilan de ' + anDit()],
    // « combien il me restait à la fin de l'année ? », « j'ai fini l'année avec combien ? » : le 31 décembre passé, ou celui qui vient
    [
      new RegExp(
        '^(?:' +
          FINIR +
          ' l annee(?: (?:derniere|passee))? ' +
          COMBIEN0 +
          '|' +
          AVOIR +
          ' (?:a |en )?(?:la )?fin (?:de )?(?:l )?annee(?: (?:derniere|passee|d avant))?)$'
      ),
      (m, q, t) =>
        / (?:derniere|passee|d avant)\b/.test(t) || M().today.slice(5, 7) !== '12'
          ? 'mon solde au 31 décembre ' + (+M().today.slice(0, 4) - 1) + ' ?'
          : "combien j'aurai le 31 décembre " + M().today.slice(0, 4) + ' ?'
    ],
    [
      new RegExp('^' + FINIR + ' (?:le mois (?:de |d )?)?(' + MOIS + ')(?: (\\d{4}))? ' + COMBIEN0 + '$'),
      (m) => 'mon solde fin ' + m[1] + (m[2] ? ' ' + m[2] : '') + ' ?'
    ],
    // le mois qu'on vient de finir : les premiers jours, c'est celui d'avant
    [
      new RegExp('^' + FINIR + ' le mois(?: (dernier|passe|d avant))? ' + COMBIEN0 + '$'),
      (m) =>
        m[1] || +M().today.slice(8, 10) <= 15 ? 'mon solde fin ' + moisDit(B().prevM(M().cur)) + ' ?' : "combien j'aurai à la fin du mois ?"
    ],
    [
      new RegExp(
        '^(?:(?:je|j|on) (?:ai |a )?(?:commence|demarre|debute|attaque) l annee ' +
          COMBIEN0 +
          '|(?:' +
          AVOIR +
          '|(?:mon|le) solde) (?:au|en) (?:tout )?debut (?:de |d )?(?:l )?annee)$'
      ),
      () => "combien j'avais début janvier " + M().today.slice(0, 4) + ' ?'
    ],
    [
      new RegExp(
        '^(?:(?:je|j|on) (?:ai |a )?(?:commence|demarre|debute|attaque) le mois ' +
          COMBIEN0 +
          '|(?:' +
          AVOIR +
          '|(?:mon|le) solde) (?:au|en) (?:tout )?debut (?:du|de) mois)$'
      ),
      () => "combien j'avais début " + moisDit(M().cur) + ' ?'
    ],
    // « mes rentrées d'argent mois par mois »
    [
      /^(?:(?:montre|donne|voir)(?: moi)? )?(?:mes|les) (?:revenus|rentrees(?: d argent)?|entrees(?: d argent)?) (?:mois (?:par|apres) mois|par mois depuis .{3,20}|chaque mois)$/,
      () => 'évolution de mes revenus'
    ],
    // « combien je gagne en moyenne en 2026 ? » : la moyenne de cette période-là, pas ma paye d'aujourd'hui
    [
      /^(?:en moyenne )?(?:combien (?:est ce que )?(?:je|j|on) (?:gagne|gagnais|touche|touchais|ai gagne|ai touche)|(?:je|j|on) (?:gagne|touche|ai gagne|ai touche) combien)(?: en moyenne)?(?: par mois)?(?: en moyenne)? ((?:en \d|en (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)|depuis|sur|cette annee|l annee|entre|ces).{0,30})$/,
      (m, q, t) => (/ en moyenne /.test(' ' + t + ' ') ? "combien j'ai touché en moyenne par mois " + m[1] + ' ?' : null)
    ],
    // « mon salaire couvre mes dépenses ? »
    [
      /^(?:est ce que )?(?:mon salaire|ma paye|ma paie|mes revenus) (?:couvre|couvrent|paye|paie|suffit a (?:couvrir|payer)|permet de (?:couvrir|payer)|arrive a (?:couvrir|payer)) (?:toutes )?(?:mes|les) (?:depenses|charges|factures|frais)$/,
      () => 'ma paye suffit pour mes dépenses ?'
    ],
    [/^(?:c est quoi|ca veut dire quoi|ca signifie quoi) (?:le |du |un )?net(?: a payer)?$/, () => 'définition de net'],
    [/^(?:le |mon )?net a payer$/, () => (NEO.fiche && NEO.fiche.fiches().length ? 'ma fiche de paie' : null)],
    [
      /^(?:c est quoi|ca veut dire quoi|ca sert a quoi) (?:les |des |mes |la |une )?cotisations?(?: sociales?)?$/,
      () => 'définition de cotisations'
    ],
    [
      /^(?:combien (?:de |d )?cotisations? (?:est ce que )?(?:je|j|on) (?:paye|paie|ai paye|verse|cotise)|(?:je|j|on) (?:paye|paie|verse) combien (?:de |en )cotisations?|(?:combien (?:est ce que )?(?:je|j|on) (?:paye|paie|verse) (?:de |en )|c est combien (?:mes |les )|mes |montant (?:de mes |des ))cotisations?)(?: sociales?)?(?: (?:sur|a) (?:ma|mon|chaque) (?:paye|paie|salaire)| par mois)?$/,
      (m, q, t) =>
        NEO.fiche && NEO.fiche.fiches().some((f) => f.cotisations != null)
          ? {cadre: cadre({q, s0: C.norm(q), m: 'fiche', ton: 'fiche', sous: 'cotis'})}
          : 'définition de cotisations'
    ],
    // « ma paye de décembre » : deux payes ce mois-là, chacune la sienne plutôt que leur somme ; « de janvier », la sienne, même arrivée avant
    [
      new RegExp(
        '^(quand (?:est ce que )?(?:j ai (?:recu|eu|touche)|(?:est|etait) (?:arrivee?|tombee?|versee?)|on m a verse) )?(?:c est quoi |c etait (?:quoi|combien) |combien (?:c etait |etait |fait |faisait )?)?(?:ma|mon) (?:paye|paie|salaire) (?:de |d |du mois de |du mois d |en )(' +
          MOIS +
          ')(?: (\\d{4}))?$'
      ),
      (m) => {
        const S = M().ops.filter(B().estPaye),
          T = B().moisPayes(S),
          k = B().MOISL.findIndex((x) => NEO.plat(x).trim() === m[2]) + 1;
        let il = M().cur;
        for (let i = 0; i < 11; i++) il = B().prevM(il);
        // les mois de ce nom, depuis un an, où une paye est arrivée ou qui ont eu la leur
        const mo = S.reduce((L, o, i) => L.concat(o.date.slice(0, 7), T[i]), [])
          .filter((x) => +x.slice(5) === k && (m[3] ? x.slice(0, 4) === m[3] : x >= il))
          .sort()
          .pop();
        if (!mo) return null;
        const n = S.filter((o) => o.date.slice(0, 7) === mo).length;
        // « en janvier » : rien n'arrive ce mois-là, la sienne est venue avant ; la réponse d'origine dit quand vient la suivante
        if (!n && / en \S+(?: \d{4})?$/.test(m[0])) return null;
        // « quand j'ai reçu ma paye de novembre ? » : la date suffit ; seule celle qui est arrivée avant son mois se cherche ailleurs
        if (m[1] && n) return null;
        if (n > 1) return 'mes salaires de ' + m[2] + ' ' + mo.slice(0, 4);
        return m[3] && !m[1] ? null : 'ma paye de ' + m[2] + ' ' + mo.slice(0, 4);
      }
    ],
    // « qu'est-ce qu'il me reste à trier ? », « quelles opérations sont sans nom ? », « quels paiements t'as pas reconnus ? »
    [
      new RegExp(
        '^(?:' +
          // des opérations sans nom, à trier, qui attendent sa réponse
          '(?:(?:quels?|quelles?|combien|liste|montre moi|c est quoi|il y a|y a|j ai|t as|tu as|ya|encore|toujours|des|les|mes|la|de|d) )*' +
          OPE +
          ' (?:(?:qui|que|sont|est|sont encore|est encore|encore|toujours|restent?|reste|il|je|j|tu|t|n|a|as|ai|dois|doit) )*' +
          '(?:' +
          PASRANGE +
          '|(?:a )?' +
          RANGER +
          '|attend(?:ent)? (?:encore )?(?:ma|une|la) reponse)' +
          // « qu'est-ce que je dois encore trier ? », « il me reste quoi à identifier ? », « qu'est-ce que tu n'as pas su ranger ? »
          '|(?:qu est ce (?:que|qu|qui)|c est quoi ce que|quoi|il|y a) (?:(?:quoi|je|j|il|on|tu|t|me|m|n|y a|a|as|ai|dois|doit|faut|reste|que|qu|pas|pas su|encore|toujours|quelque chose) )*(?:a )?' +
          RANGER +
          // « c'est quoi les paiements que tu connais pas ? »
          '|(?:(?:quels?|quelles?|c est quoi|montre moi|les|des|mes) )*' +
          OPE +
          ' que (?:tu|t) (?:n )?(?:(?:as|a) pas (?:su (?:ranger|identifier|reconnaitre|lire)|reconnue?s?|rangee?s?|identifiee?s?|compris\\w*)|(?:connais|reconnais|comprends|sais) pas(?: (?:ce que c est|ranger|identifier))?)' +
          ')(?: (?:encore|toujours|stp|du coup|maintenant|en tout))*$'
      ),
      (m, q, t) => (/\b(?:mails?|photos?|fichiers?|vetements?|chambre|maison|poubelles?)\b/.test(t) ? null : 'opérations sans nom')
    ],
    // « qu'est-ce que je dois encore faire ? », « tu attends quoi de moi ? » ; « il me reste quoi à faire ? » veut la liste : neo/gains.js
    [
      /^(?:(?:qu est ce (?:que|qu)|c est quoi ce que|quoi) (?:(?:je|j|il|me|on|encore|toujours) )*(?:dois|devrais|faut)(?: que je)? (?:(?:encore|toujours|absolument|vraiment|deja) )*(?:a )?faire|(?:qu est ce que )?(?:tu|t) attends? (?:encore )?(?:quoi )?de moi|(?:qu est ce que )?(?:tu|t) (?:as|a) (?:encore )?besoin (?:de quoi|que je fasse quoi)(?: de moi)?)(?: (?:maintenant|aujourd hui|cette semaine|en premier|avant (?:ma|la) paye))*$/,
      () => 'je fais quoi maintenant ?'
    ],
    // « … si je fais attention ? » : en tenant ses enveloppes
    [
      /^(.{8,}?) (?:si|quand|en) (?:je |j |on )?(?:fais(?:ant)?|fait|faisais) (?:bien |plus |un peu |tres |vraiment )*attention(?: a (?:mes depenses|mon argent|mon budget))?$/,
      (m) => m[1] + ' si je tiens mes enveloppes ?'
    ],
    [
      /^(?:et )?si (?:je |j |on )(?:fais|fait|faisais) (?:bien |plus |un peu |tres |vraiment )*attention(?: a (?:mes depenses|mon argent|mon budget))? (.{8,})$/,
      (m) => m[1] + ' si je tiens mes enveloppes ?'
    ],
    // « pourquoi une appli m'a pris 2,99 ? » : ce prélèvement-là
    [
      new RegExp(
        '^pourquoi (?:.{2,30}? )?(?:(?:m a|m ont|me|on m a|ils m ont|il m a|elle m a) (?:encore |re)?(?:pris|preleve|debite|facture|retire|vole|pompe|prend|prends|enleve|compte)|j ai (?:encore )?(?:paye|ete debite de|ete preleve de)|il y a|y a) ' +
          '(\\d+(?:\\.\\d+)?)(?: euros)?(?: .{2,25})?$'
      ),
      (m) => "c'est quoi ce prélèvement de " + virgule(m[1]) + ' € ?'
    ],
    // « ma tante, je lui dois quand ? », « je lui rends quand, à ma tante ? »
    [
      /^(.{3,25}?) (?:je|il faut que je|faut que je) (?:(?:lui|leur) (?:dois|rends?|rembourse|redonne)|l[ea]s? (?:dois|rembourse|paye|paie))(?: (?:son|l|cet) argent| ca| les sous)? (?:c est )?quand$/,
      (m) => (connu(m[1]).length ? "quand je dois rendre l'argent à " + m[1] + ' ?' : null)
    ],
    [
      /^(.{3,25}?) je (?:lui|leur) (?:dois|rends?|rembourse) (?:encore )?combien(?: encore| en tout)?$/,
      (m) => (connu(m[1]).length ? 'combien je dois à ' + m[1] + ' ?' : null)
    ],
    // « je peux changer d'assurance quand ? », « quand je peux quitter mon opérateur ? »
    [
      /^(?:(?:quand|a partir de quand) (?:est ce que )?(?:je|on) (?:peux|peut|pourrai|pourrais)|(?:je|on) (?:peux|peut|pourrai|pourrais)) (?:changer (?:d |de |mon |ma )?|quitter |partir (?:de |de chez )|resilier |arreter |me barrer de )(?:chez |mon |ma |l |le |la )?(.{3,28}?)( quand| a partir de quand)?$/,
      (m, q, t) => {
        if (!/^quand|^a partir/.test(t) && !m[2]) return null;
        return NEO.contrats.nommes(' ' + m[1] + ' ').length && !/^(?:tele|telephone|portable|voiture|auto)$/.test(m[1])
          ? {ton: 'partir', quoi: m[1]}
          : null;
      }
    ],
    // « l'essence, elle est à combien ? » : son prix du jour
    [
      /^(?:(?:l |le |la |les )?(essence|gazole|gasoil|diesel|carburant|plein|sans plomb|sp95|gaz|bouteille de gaz)(?: (?:elle|il|ca|c))? (?:est|coute|vaut|fait|en est|c est) ?(?:a )?combien|(?:a combien|combien) (?:est|coute|vaut) (?:l |le |la )?(essence|gazole|gasoil|diesel|carburant|sans plomb|gaz|bouteille de gaz))(?: (?:le litre|au litre|maintenant|aujourd hui|en ce moment|ici|en guadeloupe|la bouteille))*$/,
      (m) => ((m[1] || m[2]) === 'plein' ? null : 'le prix ' + (/gaz$/.test(m[1] || m[2]) ? 'du gaz' : "de l'essence"))
    ],
    // « pourquoi j'ai moins que le mois dernier sur ma paye ? », « pourquoi on m'a moins payé ? »
    [
      /^(?=(?:c est )?pourquoi |.* pourquoi$)(?:(?=.*\b(moins|baiss\w*|bas|basse|petite?|diminu\w*|manque|perdu)\b)|(?=.*\b(?:plus|augment\w*|(?:re)?mont\w*|hausse)\b))(?=.*\b(?:ma paye|ma paie|mon salaire|payee?|touche|la paye|la paie|mon virement|(?:hausse|baisse) de (?:salaire|paye|paie)|je gagne (?:beaucoup |bien |un peu |encore )?(?:moins|plus))\b)(?!.*\b(?:loyer|abonnement|facture|assurance|courses|depens\w*|moins cher|suffit|minimum|pas|jamais|toujours|quand|personne|rien|abonnements|impots?|prime|chomage|apprentie?s?|collegues?|autres?|smic|tot|tard|avance|vite|plus (?:de |la |ma |mon |le )?(?:paye|paie|salaire))\b).{8,80}$/,
      (m, q, t) => {
        // le mois nommé compte, pas celui auquel on compare (« moins qu'en novembre »)
        const x = t
          .replace(/\b(?:que|qu en|qu au|contre|par rapport) .*$/, '')
          .match(/\b(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?: 20\d\d)?\b/);
        return 'pourquoi ma paye' + (x ? ' de ' + x[0] : '') + (m[1] ? ' a baissé ?' : ' a augmenté ?');
      }
    ],
    // « pourquoi ma paye n'augmente pas ? » : quand elle bougera
    [
      /^pourquoi (?:est ce que )?(?:ma paye|ma paie|mon salaire|la paye) (?=.*\b(?:pas|jamais|plus|toujours)\b)(?:elle |il )?(?:n |ne )?(?:a |est |va )?(?:toujours |encore )?(?:pas |jamais |plus )?(?:augment\w*|mont\w*|boug\w*|chang\w*|evolu\w*)(?: pas| jamais| plus)?$/,
      () => 'ma paye va augmenter quand ?'
    ],
    // « pourquoi mon salaire est plus petit que celui des autres ? » : ce que gagne un apprenti
    [
      /^(?:pourquoi )?(?:est ce que )?(?:ma paye|ma paie|mon salaire) (?:elle |il )?est (?:si |aussi |bien |beaucoup )?(?:plus )?(?:bas|basse|petite?|faible|nulle?|moins \w+) (?:que|qu) (?:celle|celui|ceux|celles|les|des|mes|tout|aux) .{3,30}$/,
      () => 'pourquoi je suis si mal payé ?'
    ],
    // « pourquoi je n'ai pas la prime d'activité ? » : est-ce que j'y ai droit
    [
      /^pourquoi (?:je|j) (?:n )?(?:y )?(?:ai|touche|recois|peux|suis) (?:pas|plus) (?:avoir |toucher |le droit |droit |eligible )?(?:a |au |aux )?(.+)$/,
      (m) => {
        const x = m[1].trim().match(AIDE);
        return x
          ? "j'ai droit à " +
              (/^caf|aides? de la caf/.test(x[1])
                ? 'une aide de la caf'
                : /^aide/.test(x[1])
                  ? 'une aide au logement'
                  : 'la ' + x[1].replace('prime d activite', "prime d'activité")) +
              ' ?'
          : null;
      }
    ],
    // « si je prends un appart, j'ai droit à quoi ? »
    [
      new RegExp(
        '^(?:(?:si|quand) (?:je|j|on) .{3,40} )?(?:j ai|j aurais|j aurai|on a|on aurait) (?:le )?droit a (?:quoi|quelles? aides?|combien)(?: (?:comme aides?|de la caf|pour (?:un |mon |le )?' +
          LOGE +
          '|si .{3,40}))*$'
      ),
      (m, q, t) => (new RegExp('\\b(?:' + LOGE.slice(3, -1) + '|demenage\\w*|installe\\w*)\\b').test(t) ? 'aide au logement' : null)
    ],
    // « un loyer de 300, ça passe ? », « je peux payer 300 € de loyer ? », « 300 de loyer c'est trop ? »
    [
      new RegExp(
        '^(?:(?:est ce que )?(?:je|on) (?:peux|peut|pourrais) (?:payer|assumer|prendre|me permettre|supporter|mettre) )?(?:(?:un |le )?loyer (?:de |a )' +
          SOMME +
          '|' +
          SOMME +
          ' (?:de |pour (?:un |le |mon )?)loyer)(?: (?:par mois|(?:ca|c est) (?:passe|passerait|possible|jouable|trop|faisable|large|ok|bon|tenable|cher|trop cher)))*$'
      ),
      (m, q, t) =>
        /\b(?:passe\w*|possible|jouable|trop|faisable|ok|bon|tenable|cher|peux|peut|pourrais)\b/.test(t)
          ? 'je peux déménager avec ' + virgule(m[1] || m[2]) + ' € de loyer ?'
          : null
    ],
    // « je peux vivre seul avec mon salaire ? », « j'ai les moyens d'avoir mon appart ? »
    [
      new RegExp(
        '^(?:est ce que )?(?:(?:je|on) (?:peux|peut|pourrais) (?:deja |maintenant )?(?:vivre|habiter|m en sortir|me debrouiller|tenir|avoir|prendre|louer) (?:tout )?(?:seule?|(?:un |mon |mon propre )?' +
          LOGE +
          ')|(?:j ai|on a) les moyens (?:de |d )(?:vivre|habiter|avoir|prendre|louer|payer) (?:tout )?(?:seule?|(?:un |mon |mon propre )?' +
          LOGE +
          ')|(?:mon salaire|ma paye|ma paie) (?:me )?(?:suffit|permet|suffirait) (?:pour |de )(?:vivre|habiter|avoir|prendre|louer) (?:tout )?(?:seule?|(?:un |mon |mon propre )?' +
          LOGE +
          '))(?: (?:avec (?:mon salaire|ma paye|ma paie|ce que je gagne)|maintenant|en ce moment|cette annee|l annee prochaine))*$'
      ),
      () => 'quand je peux déménager ?'
    ],
    // « combien va coûter mon déménagement ? » : ce qu'il faut d'avance
    [
      /^(?:(?:ca |il )?(?:me |va me |va )?(?:coute\w*|couter) combien |combien (?:ca )?(?:va |me |va me )?(?:coute\w*|couter|faut pour) |(?:c est quoi |quel est |quel serait )?(?:le )?(?:prix|cout|budget) (?:de |d |pour )?)(?:mon |un |le |de |du )*(?:demenagement|demenager|partir de chez ma mere|m installer|installation)$/,
      () => 'il me faut combien de côté pour déménager ?'
    ],
    // « novembre, c'est mon pire mois ? » : son rang parmi tous
    [
      new RegExp(
        '^(?:est ce que )?(?:c est |c etait )?(' +
          MOIS +
          ')(?: (\\d{4}))? (?:c est|est|c etait|etait|a ete|ca a ete|reste) (?:mon |le |un de mes |mes )?(?:pires?|plus (?:chers?|gros|mauvais|grand|depensiers?)) mois(?: (?:pour l instant|de l annee|depuis le debut|en depenses?))*$|^(?:est ce que )?(?:c est|c etait) (?:mon |le )?(?:pire|plus cher|plus gros) mois (?:c est |c etait )?(' +
          MOIS +
          ')$'
      ),
      (m) => ({rang: m[1] || m[3], an: m[2] || null})
    ],
    // « je perds combien par mois ? », « je perds de l'argent chaque mois ? »
    [
      /^(?:est ce que )?(?:combien (?:est ce que )?)?(?:je|j|on) (?:perds?|perd|ai perdu) ?(?:combien|de l argent|des sous|vraiment de l argent|quelque chose)?(?: ?(?:par|chaque|tous les) mois| en moyenne| a la fin du mois)*$/,
      (m, q, t) => (/\b(?:mois|combien)\b/.test(t) ? "est-ce que j'économise ?" : null)
    ],
    // « comment je fais pour finir janvier ? »
    [
      new RegExp(
        '^comment (?:est ce que )?(?:(?:je|on) (?:fais|fait|peux|peut|vais|va|dois|doit|vais faire|va faire|peux faire) )?(?:pour )?(?:bien )?(?:finir|tenir|passer|boucler|terminer|survivre a|survivre en|m en sortir en|gerer|aborder|attaquer)(?: (?:le mois de|en|jusqu en|jusqu a fin|jusqu a la fin de))? (?:le mois|' +
          MOIS +
          '|fin ' +
          MOIS +
          ')(?: (?:tranquille|sans galerer|sans decouvert|sans passer sous zero|dans le vert))*$'
      ),
      () => "comment tenir jusqu'à ma paye ?"
    ],
    // « janvier va être chaud ? », « ça va être dur en janvier ? »
    [
      new RegExp(
        '^(?:(?:le mois de )?(' +
          MOIS +
          ')(?: ca| il)? (?:va|vas|sera|risque d) ?(?:etre |s annoncer )?(?:trop |tres |bien |super |vraiment )?' +
          CHAUD +
          '|(?:ca|ce) (?:va|sera|risque d) ?(?:etre )?(?:trop |tres |bien |super |vraiment )?' +
          CHAUD +
          ' (?:en |pour )?(?:le mois de )?(' +
          MOIS +
          '))$'
      ),
      (m) => 'je serai à découvert en ' + (m[1] || m[2]) + ' ?'
    ],
    [
      new RegExp(
        '^(?:(' +
          MOIS +
          ')(?: ca| il)? (?:va donner quoi|va se passer comment|s annonce comment|s annonce bien|se presente comment|ca donne quoi|ca dit quoi)|(?:ca va donner quoi|comment (?:s annonce|se presente|va se passer)|ca s annonce comment)(?: en| pour)? (?:le mois de )?(' +
          MOIS +
          '))$'
      ),
      (m) => 'ça va aller en ' + (m[1] || m[2]) + ' ?'
    ],
    // « quelle semaine je vais galérer ? », « je vais galérer quand ? »
    [
      /^(?:(?:c est )?(?:quand|quelle semaine|quel jour|quel mois|a partir de quand)(?: est ce)?(?: que| qu)? (?:je|on|ca) (?:vais|va|risque de|risque d) (?:etre |commencer a )?(?:galerer|galere|ramer|souffrir|morfler|en chier|avoir du mal|dans la merde|dans la galere|en galere|chaud|dur|tendu|complique)|(?:je|on|ca) (?:vais|va|risque de) (?:etre )?(?:galerer|ramer|morfler|en chier|avoir du mal|dans la merde|dans la galere|en galere|chaud|dur|tendu|complique) (?:quand|a partir de quand|quelle semaine|quel mois))$/,
      () => 'je serai à découvert quand ?'
    ],
    // « qu'est-ce qui me ruine ? », « ce qui plombe mon budget »
    [
      /^(?:c est quoi |dis moi )?(?:qu est ce qui|quoi|ce qui|qui) (?:me |m |plombe |bouffe |mange |vide |explose |tue )(?:ruine|coute|plombe|bouffe|pompe|mange|met dans la merde|met dedans|tue|fait mal|mon |le plus|cher|budget|argent|compte|fric|thunes?|portefeuille|toute? | )*(?: ?(?:chaque|par|ce|tous les) (?:mois|an|annee))?$/,
      (m, q, t) =>
        /\b(?:ruine|plombe|bouffe|pompe|mange|vide|explose|tue|merde|mal)\b/.test(t) && !/\bmoins\b/.test(t)
          ? "qu'est-ce qui me coûte le plus ?"
          : null
    ],
    // « j'ai encore la box là-bas à régler ? » : ce que je sais du dossier
    [
      /^(?:ma |la )?box(?: (?:de|a|du) .{3,25})? (?:c est |est |elle est |elle a ete |a ete )(?:reglee?|payee?|rendue?|finie?|soldee?|bon|ok)$/,
      () => 'la box'
    ],
    // « combien j'ai jeté en frais bancaires ? »
    [
      /^(?:combien (?:d argent |de sous )?(?:est ce que )?j ai |j ai )(?:deja )?(?:jete|perdu|laisse|crame|gaspille|donne|file|claque|lache)(?: combien)? (?:en|dans les|pour les|a la banque en) (?:frais|agios)(?: bancaires| de banque| de la banque)?$/,
      () => "combien j'ai payé de frais bancaires en un an ?"
    ],
    // « note que j'ai payé 12 € de boulangerie », « ajoute 5 € de café »
    [
      new RegExp(
        '^(?:tu peux |peux tu )?(?:note[rz]?|ajoute[rz]?|rajoute[rz]?|marque[rz]?|enregistre[rz]?|mets|met|inscris|compte)(?: moi)?(?: (?:que|qu))?(?: (?:j|je|on) (?:ai|a|viens de) (?:paye[r]?|depense[r]?|achete[r]?|mis|mettre|claque[r]?|lache[r]?|sorti[r]?)(?: pour)?)? ' +
          SOMME +
          ' (?:de |d |en |pour |au |a la |a l |chez |du )?(.{2,30})$'
      ),
      (m, q, t) =>
        /\b(?:de cote|epargne|livret|par mois|par jour|par semaine|alerte|rappel|si|plus|moins|combien|limite|plafond|mois|jours|kilos?|litres?|fois)\b/.test(
          t
        )
          ? null
          : "j'ai payé " + virgule(m[1]) + ' € de ' + NEO.etat.outils.telQuel(q, m[2])
    ],
    // « combien par mois pour avoir 1 000 € en juillet ? »
    [
      new RegExp(
        '^(?:je (?:veux|voudrais) |j aimerais |pour )?(?:(?:il faut (?:que je )?|je dois |faut )?(?:mettre |mette |economiser |economise |garder |garde )?(?:de cote )?combien (?:de cote )?par mois|combien (?:il faut |je dois |faut il |dois je )?(?:mettre |economiser |garder )?(?:de cote )?(?:par|chaque) mois) pour (?:avoir|atteindre|mettre|arriver a|obtenir|economiser|faire) ' +
          SOMME +
          '(?: de cote)?(?: ((?:en|d ici|avant|pour|a|dans|fin) .{3,20}))?$'
      ),
      (m) =>
        'combien je dois mettre de côté par mois pour avoir ' +
        virgule(m[1]) +
        ' €' +
        (m[2] ? ' ' + m[2].replace(/^d ici /, "d'ici ") : '') +
        ' ?'
    ],
    [
      new RegExp(
        '^(?:je veux|je voudrais|j aimerais|il me faut|il me faudrait) ' +
          SOMME +
          ' (?:de cote )?((?:en|d ici|avant|pour|fin|dans) .{3,20}?) (?:combien|c est combien|ca fait combien|je mets combien|il faut combien) (?:par|chaque) mois$'
      ),
      (m) => 'combien je dois mettre de côté par mois pour avoir ' + virgule(m[1]) + ' € ' + m[2].replace(/^d ici /, "d'ici ") + ' ?'
    ],
    // « j'aurai combien à 25 ans ? »
    [
      /^(?:combien (?:est ce que )?j aurai|j aurai combien|je serai a combien|combien il y aura|(?:je serai )?riche|mon solde|mon compte)(?: (?:d argent|de cote|sur (?:le|mon) compte|en banque))* (?:a|quand j aurai|pour mes|a mes|le jour de mes) (\d\d) ans$|^(?:a|quand j aurai|pour mes|a mes) (\d\d) ans (?:combien j aurai|j aurai combien|je serai a combien|j aurai quoi)(?: (?:d argent|de cote|sur (?:le|mon) compte|en banque))*$/,
      (m) => {
        const n = +(m[1] || m[2]),
          ne = String((M().profil || {}).ne_le || '');
        if (!/^\d{4}-\d\d-\d\d$/.test(ne)) return false;
        const d = +ne.slice(0, 4) + n + ne.slice(4);
        return d > M().today && d < '2035'
          ? "combien j'aurai le " + +d.slice(8) + ' ' + B().MOISL[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4) + ' ?'
          : false;
      }
    ],
    // « si j'investis 50 € par mois », « si je place 100 € par mois » : ce que ça met de côté
    [
      new RegExp(
        '^si (?:j|je|on) (?:investis|investit|investissais|place|placais|epargne|epargnais|mets en bourse|mets dans la bourse) ' +
          SOMME +
          ' (?:par|chaque|tous les) mois(?: .{2,30})?$'
      ),
      (m) => 'je place ' + virgule(m[1]) + ' € par mois ça fait combien ?'
    ],
    // « tu as remarqué quoi cette semaine ? », « rien de bizarre ? »
    [
      /^(?:qu est ce que |quoi |c est quoi que )?(?:tu as|t as|as tu)(?: (?:remarque|vu|repere|note|trouve|decouvert))(?: quoi| quelque chose| des trucs| un truc| d important| de nouveau| d interessant| de bizarre| de louche)*(?: (?:cette semaine|aujourd hui|ce mois ci|ces jours ci|recemment|sur mon compte|dans mes comptes))*$/,
      (m, q, t) => (/\b(?:bizarre|louche)\b/.test(t) ? 'rien de bizarre ?' : "qu'est-ce que tu as vu d'important ?")
    ],
    [
      /^(?:(?:il y a|y a) )?rien (?:de|d) (?:bizarre|louche|suspect|anormal|inhabituel)(?: (?:cette semaine|aujourd hui|ce mois ci|en ce moment|recemment|sur mon compte|dans mes comptes))*$/,
      () => 'rien de bizarre ?'
    ],
    // « je suis bien niveau thunes ? », « côté argent, on en est où ? »
    [
      new RegExp(
        '^(?:(?:je|on) (?:suis|est) (?:bien|large|ok|tranquille|mal|dans la merde|comment|ouu)(?: ouu)? (?:niveau|cote|question|au niveau|en) (?:de l |du |des |mes |mon |l )?' +
          ARGENT +
          '|(?:niveau|cote|question|au niveau)(?: (?:de l|du|des|mes|mon|l))? ' +
          ARGENT +
          '(?: (?:ca|on|je|j|c est|suis|est|en|dit|va|quoi|comment|ouu|bien|bon|ok|large|donne|la|ce mois ci|en ce moment|aujourd hui))*)$'
      ),
      () => "j'en suis où ?"
    ],
    // « un plein, ça me met dans la merde ? » : est-ce que je peux
    [
      /^(?:si je (?:prends|fais|achete|paye|mets|commande) )?((?:un|une|des|le|la|les|mon|ma|\d+(?:\.\d+)? euros).{2,40}?) (?:ca |c est )?(?:me |va me |risque de me )?(?:met|mets|mettre|mettrait|fout|foutre) (?:dans (?:la merde|le rouge|le mal|la galere|la sauce)|en galere|a sec|a decouvert|sous zero|mal)$/,
      (m) =>
        /\bpayes?\b|\bpaies?\b/.test(m[1])
          ? null
          : 'je peux ' + (/^\d/.test(m[1]) ? 'dépenser ' : "m'acheter ") + virgule(m[1]).replace(' euros', ' €') + ' ?'
    ],
    // « mon plus gros craquage de décembre » : parmi les plaisirs
    [
      /^(?:c est quoi |quel est |quelle est |c etait quoi )?(?:mes |mon |ma |les |le |la )?(?:plus (?:gros|gross?es?|grande?s?) )?(?:craquages?|craquees?|folies?|coups? de tete|betises?|conneries?|exces)(?: (?:de|du|en|d|ce|cette) (.{3,20}))?$/,
      (m) =>
        'mon plus gros achat plaisir ' +
        (m[1] ? (/^(?:mois|semaine)/.test(m[1]) ? (/^mois/.test(m[1]) ? 'ce mois-ci' : 'cette semaine') : 'de ' + m[1]) : 'ce mois-ci')
    ],
    // « je peux avoir un nouveau téléphone quand ? »
    [
      /^(?:je|on) (?:peux|peut|pourrai|pourrais|pourra) ((?:m |me |nous )?(?:avoir|acheter|prendre|payer|offrir|m offrir|changer de|commander|racheter) .{3,40}?) (?:quand|a partir de quand|quel mois|dans combien de temps)$/,
      (m) =>
        'quand je pourrai ' +
        m[1]
          .replace(/^(?:m |me )?(?:avoir|prendre|changer de)(?= (?:un|une|des|le|la) | (?:telephone|voiture|tele|ordi\w*)$)/, "m'acheter")
          .replace(/^m (?=acheter|offrir)/, "m'") +
        ' ?'
    ],
    // « qu'est-ce que je peux virer comme abonnement ? »
    [
      /^(?:quoi|qu est ce que|qu est ce qu|c est quoi que|ouu) (?:je|on) (?:peux|peut|pourrais|dois|devrais) (?:virer|supprimer|resilier|arreter|couper|enlever|degager|lacher|sacrifier)(?: comme| dans mes| dans les| en| sur mes| de mes) (?:abonnements?|abos?|prelevements?)$/,
      () => 'quels abonnements je peux résilier ?'
    ],
    // « il est rentré combien et sorti combien ce mois-ci ? »
    [
      /^(?:combien )?(?:est ce que )?(?:il est |il y a |j ai |ca |c est |est )?(?:rentre|gagne|recu|touche|entre)(?: combien| d argent| de sous)? et (?:combien )?(?:il est |j ai |est |c est )?(?:sorti|depense|parti|paye|claque)(?: combien| d argent| de sous)?(?: (.+))?$/,
      (m) => 'bilan' + (m[1] ? ' ' + m[1].replace(/^(?:de|du|en|le) /, (x) => (x === 'en ' ? 'de ' : x)) : ' ce mois-ci')
    ],
    // « je peux payer avec ma carte resto à tel endroit ? »
    [
      /^(?:est ce que )?(?:(?:je|on) (?:peux|peut|pourrais) )?(?:utiliser|payer avec|me servir de|prendre|sortir|passer|(?:ca|elle) (?:marche|passe)|(?:ils|on) (?:prennent|prend|accepte\w*)) ?(?:avec )?(?:ma |la |mes |les )?(?:carte|tickets?|titres?) (?:resto|restos|restau|restaurants?|repas) (?:au|aux|a|chez|dans|pour|en|sur) .{2,25}$/,
      () => 'où je peux utiliser ma carte resto ?'
    ],
    // « les prix vont encore augmenter ? » : où ils en sont
    [
      /^(?:est ce que )?(?:les prix|la vie|le cout de la vie|les courses|l inflation|tout) (?:vont|va) (?:encore |toujours |continuer (?:a |d )?|re)?(?:augmenter|monter|grimper|exploser|flamber|baisser|redescendre|etre plus chere?s?|couter plus cher)(?: (?:en|cette|l|dans|bientot|encore|cet) ?.{0,20})?$/,
      () => 'inflation'
    ],
    // « si je rembourse plus vite, ça change quoi ? »
    [
      /^(?:(?:ca change quoi|j y gagne quoi|je gagne quoi|c est mieux) )?si je (?:rembourse|rends|paye|paie)(?: l argent a)? (.{3,20}?) (?:plus vite|plus tot|en avance|d un coup|tout de suite|avant)(?: (?:ca change quoi|c est mieux|ca change quelque chose|j y gagne quoi|je gagne quoi|ca fait quoi|ca donne quoi|ca m aide|c est bien))?$/,
      (m) => (NEO.familier.dette(m[1]) ? {vite: m[1]} : null)
    ],
    // un enfant ou quelqu'un qui vient vivre là : je n'ai pas les prix
    [
      /^(?:avec|si) .{2,25} (?:a la maison|chez moi|vient vivre|vit avec moi|habite avec moi)(?: .{0,10})?(?:ca|je|combien) .*(?:coute\w*|couter|combien|depens\w*|payer\w*)/,
      () => false
    ],
    [/\bargent (?:que je laisse|que j ai laisse|qui) (?:dormir|dort|dormi)\b/, () => false],
    // « on mange dehors combien de fois par semaine ? »
    [
      /^(?:je|j|on) ((?:mange|vais|sors|fume|achete|prends|commande|bois|fais|cuisine|joue|paye|paie|retire|passe) .{3,40}?) combien de fois (?:par|chaque) (mois|semaine|jour|an)(?: en moyenne)?$/,
      (m) =>
        'combien de fois par ' +
        m[2] +
        ' je ' +
        m[1].replace(/^mange (?:dehors|au resto\w*|a l exterieur)/, 'vais au resto') +
        ' en moyenne ?'
    ],
    [
      /^(?:je|j|on) (fume) combien de fois (?:par|chaque) (mois|semaine|jour|an)(?: en moyenne)?$/,
      (m) => 'combien de fois par ' + m[2] + ' je fume en moyenne ?'
    ],
    // « je paye combien à telle enseigne en tout par mois ? » : le prix du contrat, s'il y en a un
    [
      /^(?:je|j|on) (?:paye|paie|donne|verse|lache|laisse) combien (?:a |chez |pour |de )(.{2,25}?)(?: en tout| au total)? (?:par|chaque|tous les) mois(?: en tout| au total)?$/,
      (m) =>
        connu(m[1]).some((x) => x.t === 'march') && NEO.contrats.nommes(' ' + m[1] + ' ').length
          ? 'combien je paye ' + m[1] + ' par mois ?'
          : null
    ],
    // « quel abonnement tombe en premier ? »
    [
      /^(?:c est )?quel (?:abonnement|abo|prelevement) (?:tombe|passe|arrive|part|est) (?:en premier|le premier|d abord|le plus tot|en 1er|bientot)(?: (?:en|le mois) .{3,20})?$/,
      () => "c'est quoi mon prochain abonnement ?"
    ]
  ];
  R.unshift(...NEUVES.map(([re, f]) => [re, f]));

  /* ---------- 3. les réponses qui manquaient ---------- */
  const PLACE = '(?:a|en|dans|sur|au|aux|vers)',
    VECU =
      /\b(?:quand|lorsque|a l epoque ouu|du temps ouu|pendant que|la periode ouu) (?:j|je|on|nous) (?:habitais?|habitait|etais?|etait|vivais?|vivait|logeais?|residais?|bossais?|etudiais?)\b/,
    AVANT = /\b(?:coutait|depensais|depensait|mettais|payais|claquais|sortais|vivais|habitais|etais|consommais)\b/,
    COMBIEN = /\b(?:combien|quoi|budget|cher|depenses?|depensais|coutait)\b/;
  function lire(t, q, s0) {
    // « à quelle heure je dépense le plus ? »
    if (
      /\b(?:quelle heure|quelles heures|(?:le )?matin ou (?:le |l )?(?:soir|apres midi)|(?:le )?soir ou (?:le )?matin)\b/.test(t) &&
      /\b(?:depens\w*|achet\w*|paye|payes|claque\w*|operations?|paiements?|courses|achats?|sors|craque\w*)\b/.test(t)
    )
      return cadre({q, s0, m: 'heure'});
    // « combien de kilomètres avec 20 € ? »
    const km = /\b(?:km|kms|kilometres?|bornes)\b/.test(t) && t.match(/(\d+(?:\.\d+)?) (euros|balles|litres?)\b/);
    if (km && /\b(?:combien|quoi)\b/.test(t) && !/\b(?:par an|assur\w*|bonus)\b/.test(t))
      return cadre({q, s0, m: 'km', n: null, dose: +km[1], enLitres: /litre/.test(km[2])});
    // « ça me coûtait combien quand j'habitais à tel endroit ? », « je dépensais combien là-bas par mois ? »
    if (
      (VECU.test(t) || AVANT.test(t)) &&
      COMBIEN.test(t) &&
      !/\b(?:si|decouvert|sous zero|paye|salaire|solde|gagnais|touchais|recevais|loyer)\b/.test(t)
    ) {
      const L = connu(t),
        z = L.filter((x) => x.t === 'ville' || x.t === 'zone'),
        K = L.filter((x) => x.t === 'cat' || x.t === 'grp');
      if (
        z.length === 1 &&
        L.every((x) => x === z[0] || K.includes(x)) &&
        K.length < 2 &&
        !C.periodes(' ' + t + ' ', M(), false).P.length &&
        vie(z[0])
      )
        return cadre({q, s0, m: 'sejour', ents: [z[0]].concat(K)});
    }
    // « je paye encore des trucs là-bas ? »
    if (
      /^(?:est ce que )?(?:je|j|on|il|y|ca|mon|la|le|l) .*\bencore\b/.test(t) &&
      /\b(?:paye|paie|preleve\w*|debite\w*|depense|prelevements?|paiements?|factures?|abonnements?|sous|trucs?|choses?|quelque chose)\b/.test(
        t
      ) &&
      !/\b(?:combien|quand|dois|doit|reste|rembourse\w*|si|peux|peut|faut|pourquoi|\d+)\b/.test(t)
    ) {
      const L = connu(t).filter((x) => x.t === 'ville' || x.t === 'zone');
      if (L.length === 1) return cadre({q, s0, m: 'encore', ents: L});
    }
    // « trouve-moi 100 € », « comment gratter 50 € ? », « il me faut 200 € vite »
    const n = t.match(/^(.+?) (\d+(?:\.\d+)?) (?:euros|balles)(?: (.+))?$/);
    if (
      n &&
      /^(?:(?:aide moi a |tu peux (?:me )?|comment (?:est ce que )?(?:(?:je|on) (?:peux|peut|pourrais|fais|fait) (?:pour )?)?|ouu (?:est ce que )?(?:je (?:peux|pourrais) )?|je (?:veux|voudrais|dois|peux) (?:me )?|j ai besoin de |il me faut |il faut que je )?(?:me |vite )?(?:trouve[rz]?|gratter?|choper?|gagner?|recuperer?|deniche[rz]?|faire|rentrer|obtenir|avoir)?(?: moi)?)$/.test(
        n[1].trim()
      ) &&
      /(?:trouv|gratt|chop|gagner|recuper|denich|comment|ouu|besoin|me faut)/.test(n[1]) &&
      (!n[3] ||
        /^(?:(?:vite|rapidement|facilement|en plus|tout de suite|de suite|maintenant|en urgence|facile|sans rien faire|d un coup|(?:d ici|avant|pour) .{3,18}|ce mois ci|cette semaine|ce week end) ?)+$/.test(
          n[3]
        )) &&
      // « j'ai besoin de 50 € par mois », « comment gagner 100 € de plus par mois » : autre chose
      !/\b(?:mois de plus|par mois|chaque mois|de cote|de plus)\b/.test(t) &&
      +n[2] >= 5
    )
      return cadre({q, s0, m: 'trouver', somme: +n[2]});
    // « je prends combien d'argent de poche pour le voyage ? »
    if (
      /\b(?:argent de poche|prevoir|emporter|prendre|prends|budget|depenser|avoir sur moi|sortir|mettre de cote)\b/.test(t) &&
      /\b(?:combien|quel budget|quoi|budget)\b/.test(t) &&
      !/\b(?:coute\w*|paye|payer|reste|depense|si|hier|deja|encore|passe|avant|avoir|apres|d ici|par jour|par mois|\d+)\b/.test(t) &&
      !/^(?:le |mon |quel est (?:le |mon ))?budget (?:de|du|pour)\b/.test(t)
    ) {
      const x = voyage(t);
      if (x) return cadre({q, s0, m: 'bord', jourj: x.e.id});
    }
    return null;
  }
  // le voyage à venir que la phrase nomme, ou le seul qui vienne si elle dit « à bord », « là-bas »
  function voyage(t) {
    const L = NEO.contrats.evenements().filter((x) => x.date >= M().today && /\d+ €/.test(x.note || '')),
      W = t.split(' '),
      x = L.find((y) => W.some((w) => w.length > 3 && y.mots.has(w)));
    return x || (L.length === 1 && /\b(?:a bord|bateau|voyage|vacances|la bas|escales?|sur place)\b/.test(t) ? L[0] : null);
  }
  // les jours passés quelque part, et ce qui est sorti ces jours-là, partout et de toutes les façons
  function vie(z, K) {
    const b = B(),
      X = NEO.base(M()),
      Z = z.t === 'zone' ? z.v : Array.from(new Set(X.L.filter((o) => z.v.includes(o.ville)).map((o) => o.zone))),
      S = NEO.sejours(M()).filter((s) => Z.includes(s.zone));
    if (!S.length) return null;
    const nj = b.sum(S, (s) => s.jb - s.ja + 1),
      dedans = (o) => S.some((s) => o.j >= s.ja && o.j <= s.jb),
      L = X.L.filter(
        (o) =>
          (o.k === 'depense' || o.k === 'rembachat') &&
          dedans(o) &&
          b.groupOf(o.cat).nom !== 'Projets et dettes' &&
          (!K || !K.length || K.some((k) => (k.t === 'grp' ? k.v.includes(b.groupOf(o.cat).nom) : k.v.includes(o.cat))))
      ),
      v = -b.sum(L, (o) => o.v);
    return {S, nj, L, v, mois: (v / nj) * 30.4375, nom: S[0].nom, ici: S[0].ici, a: S[0].a, z: S[S.length - 1].b};
  }
  const REP = {
    heure() {
      const r = rep('je dépense le plus quel jour de la semaine ?');
      return {
        gros: null,
        court: "pas l'heure",
        phrase: "<b>Ta banque ne me donne pas l'heure de tes achats</b>, seulement le jour.",
        notes: r ? [r.phrase] : [],
        ops: [],
        suites: [
          ['Mon jour le plus cher', dem("le jour où j'ai le plus dépensé")],
          ['Mes week-ends', dem('combien je dépense le week-end')]
        ].filter((x) => x[1]),
        n: 0
      };
    },
    km(c) {
      const l = c.enLitres ? {gros: c.dose} : rep(virgule(c.dose) + " € d'essence ça fait combien de litres ?");
      if (!l || !(l.gros > 0)) return null;
      const L = l.gros,
        rond = (l) => String(Math.round((L / l) * 10) * 10).replace(/\B(?=(\d{3})+$)/g, '\u202f'),
        a = rond(6.5),
        z = rond(5);
      return {
        gros: null,
        kms: [Math.round(L / 0.065), Math.round(L / 0.05)],
        court: a + ' à ' + z + ' km',
        phrase:
          '<b>Entre ' +
          a +
          ' et ' +
          z +
          ' km</b>, à peu près' +
          (c.enLitres
            ? ''
            : ' : ' + P(c.dose) + ' donnent ' + String(Math.round(L * 10) / 10).replace('.', ',') + (L < 1.95 ? ' litre' : ' litres')) +
          '.',
        notes: [
          'Je compte 5 à 6,5 litres aux 100 : ta vraie consommation, je ne la connais pas. Ton tableau de bord la donne.',
          (l.notes || [])[0] || ''
        ].filter(Boolean),
        ops: [],
        suites: [
          ["Le prix de l'essence", dem("le prix de l'essence")],
          ["Mes dépenses d'essence", dem('combien je dépense en essence par mois')]
        ].filter((x) => x[1]),
        n: 0
      };
    },
    sejour(c) {
      const b = B(),
        z = c.ents[0],
        K = c.ents.slice(1),
        v = vie(z, K),
        Ici = NEO.sejours(M()).filter((s) => s.ici),
        d = Ici[Ici.length - 1],
        i = v && !v.ici && d ? vie({t: 'zone', v: [d.zone]}, K) : null,
        quoi = K[0] ? ' ' + C.sujet(cadre({m: 'depense', ents: K})) : '';
      if (!v) return null;
      return {
        gros: b.r2(v.mois),
        phrase:
          '<b>Environ ' +
          P0(v.mois) +
          ' par mois</b>' +
          quoi +
          ', ' +
          e(v.nom) +
          ' : ' +
          P0(v.v) +
          ' en ' +
          b.plural(v.nj, 'jour') +
          ' sur place, entre ' +
          b.fml(v.a.slice(0, 7)) +
          ' et ' +
          b.fml(v.z.slice(0, 7)) +
          '.',
        notes: [
          i && i.nj > 20 ? maj(e(i.nom)) + ', sur le même calcul : ' + P0(i.mois) + ' par mois' + quoi + '.' : '',
          'Tout ce qui est sorti ces jours-là, achats en ligne et factures compris. Hors projets et dettes rendues.'
        ].filter(Boolean),
        ops: v.L.slice().reverse(),
        suites: [
          i ? [maj(i.nom), vers(c, 'sejour', {ents: [{t: 'zone', v: [d.zone], nom: i.nom, mot: '', pos: 0}].concat(K)})] : null,
          ["Tout ce que j'y ai payé", vers(c, 'depense', {ents: [z].concat(K)})]
        ].filter(Boolean),
        n: v.L.length
      };
    },
    encore(c) {
      const b = B(),
        z = c.ents[0],
        L = C.filtrer(cadre({m: 'depense', ents: [z]}), null).filter((x) => x.v < 0),
        d = L[L.length - 1];
      if (!d) return null;
      const j = b.diffDays(d.date, M().today),
        oui = j < 46,
        ou = C.nomEnt(z);
      return {
        gros: null,
        court: oui ? 'oui' : 'non',
        phrase:
          (oui ? '<b>Oui.</b> ' : '<b>Non.</b> ') +
          'Le dernier paiement ' +
          e(ou === (z.v[0] || '') ? 'à ' + ou : ou) +
          ' : ' +
          P(-d.v) +
          ', ' +
          e(d.nom) +
          ', le ' +
          b.fj(d.date) +
          (j > 300 ? ' ' + d.date.slice(0, 4) : '') +
          (j > 1 ? ', il y a ' + b.plural(j, 'jour') : '') +
          '.',
        notes: [
          "C'est l'adresse du magasin qui compte. Un prélèvement n'a pas d'adresse : pour eux, regarde tes abonnements.",
          b.plural(L.length, 'paiement') + ' là-bas depuis ' + b.fml(L[0].mois) + ', ' + P0(-b.sum(L, (x) => x.v)) + ' en tout.'
        ],
        ops: L.slice().reverse(),
        suites: [
          ['Mes abonnements', dem('mes abonnements')],
          ["Tout ce que j'y ai payé", vers(c, 'depense', {ents: [z]})]
        ].filter((x) => x[1]),
        n: L.length
      };
    },
    trouver(c) {
      const b = B(),
        PT = window.PISTES,
        T = NEO.T,
        N = c.somme,
        jour = (p) => PT.datePrime(M(), p, null),
        // une somme versée une fois, que je peux dater ; la plus sûre d'abord, la plus courte ensuite
        L = PT.liste(M(), T)
          .filter(
            (p) =>
              p.active &&
              !p.fait &&
              p.unique >= 15 &&
              p.cert >= 0.5 &&
              !(p.debut && p.debut > M().today) &&
              !(p.fin && p.fin < M().today) &&
              p.effort <= 60 &&
              p.groupe !== 'rh'
          )
          .sort((x, y) => y.cert - x.cert || x.effort - y.effort),
        seul = L.filter((p) => p.unique >= N).sort((x, y) => y.cert - x.cert || x.effort - y.effort)[0],
        G = [];
      let v = 0;
      if (seul) G.push(seul);
      else for (const p of L) if (v < N) (G.push(p), (v += p.unique));
      const tot = b.r2(b.sum(G, (p) => p.unique)),
        mn = b.sum(G, (p) => p.effort),
        fiche = (p) => vers(c, 'piste', {piste: p.id, q: p.nom}),
        ch = (p) => Math.round(p.cert * 10) + ' chances sur 10';
      if (!G.length) return rep('comment gagner plus ?');
      return {
        gros: tot,
        phrase:
          (tot >= N ? '<b>Le plus sûr : ' : '<b>' + P0(tot) + ' au plus, pas ' + P0(N) + ' : ') +
          b.etListe(G.map((p) => e(p.nom) + ', ' + P0(p.unique))) +
          '</b>. ' +
          (G.length > 1 ? 'En tout ' + P0(tot) + ', en ' : 'En ') +
          mn +
          ' minutes' +
          (G.length === 1 ? ', ' + ch(G[0]) : '') +
          '.',
        notes: [
          "Rien n'arrive le jour même : compte plusieurs semaines pour une prime.",
          G.length > 1 ? 'Les chances : ' + b.etListe(G.map((p) => e(p.nom) + ' ' + Math.round(p.cert * 10) + ' sur 10')) + '.' : '',
          "Pour tout de suite, un acompte sur ta paye : possible à partir du 15 du mois. C'est ton argent, versé plus tôt, donc retiré ensuite."
        ].filter(Boolean),
        ops: [],
        suites: G.slice(0, 2)
          .map((p) => [p.nom, fiche(p)])
          .concat([
            ['Un acompte ?', dem('je peux demander un acompte ?')],
            ['Toutes les pistes', vers(c, 'gagner')]
          ])
          .filter((x) => x[1]),
        n: 0,
        source: undefined
      };
    },
    // rendre plus vite : le total ne bouge pas, seule la date change
    plusvite(c) {
      const b = B(),
        d = M().dettes.list.find((x) => x.nom === c.qui);
      if (!d) return null;
      const qui = e(C.aLui(d.nom)),
        L = d.prochaines || [],
        fin = L.length ? L[L.length - 1].date : null,
        r = rep('je peux rembourser ' + d.nom + ' maintenant ?');
      return {
        gros: null,
        court: 'rien au total',
        phrase:
          '<b>Rien au total</b> : ' +
          P(d.reste) +
          ' à rendre à ' +
          qui +
          ', vite ou lentement. Je ne connais aucun intérêt à payer.' +
          (fin ? ' Tu finirais seulement avant le ' + b.fj(fin) + ' ' + fin.slice(0, 4) + '.' : ''),
        notes: r ? [r.phrase] : [],
        ops: [],
        suites: [
          ['Mes dettes', dem('mes dettes')],
          ['Et si je rends 50 € de plus par mois ?', dem('et si je dépense 50 € de plus par mois ?')]
        ]
          .filter((x) => x[1])
          .slice(0, 1),
        n: 0
      };
    },
    // l'argent de poche d'un voyage : la somme écrite à côté de sa date, et ce qu'elle laisse par jour d'ici la paye
    bord(c) {
      const b = B(),
        x = NEO.contrats.evenements().find((y) => y.e.id === c.jourj),
        n = x && +(String(x.note).match(/(\d+(?:[ \u202f]\d{3})?) €/) || [])[1];
      if (!n) return null;
      const t = Math.max(0, b.diffDays(M().today, x.date)),
        j = b.jugerAchatLe(M(), n, t, t)[0],
        r = rep(x.nom + ", c'est quand ?"),
        apres = j && j.reste - n;
      return {
        gros: n,
        phrase:
          '<b>Environ ' +
          P0(n) +
          '</b> sur place. Ton budget ne les compte pas encore' +
          (!j || j.apres
            ? '.'
            : apres > 0
              ? ' : en les gardant, il te reste <b>' +
                P(apres / j.jours) +
                " par jour</b> jusqu'à ta paye, au lieu de " +
                P(j.reste / j.jours) +
                '.'
              : ' : il te manquerait <b>' + P(-apres) + '</b> avant ta paye.'),
        notes: [
          maj(e(x.nom)) + ' : le ' + b.fjj(x.date) + ', dans ' + b.plural(t, 'jour') + '.',
          ((r && r.notes) || []).find((y) => /pay/.test(y)) || '',
          j && !j.apres && j.sans > b.SUR
            ? "Si tu dépenses comme d'habitude, " + b.risqueDit(M(), j.sans, 1) + ', même sans cet argent.'
            : ''
        ].filter(Boolean),
        ops: [],
        suites: [
          ['Quand je pars', dem(x.nom + ", c'est quand ?")],
          ['Combien je peux dépenser par jour ?', dem('combien je peux dépenser par jour ?')]
        ].filter((y) => y[1]),
        jour: x.date,
        n: 0
      };
    }
  };
  for (const k of Object.keys(REP)) C.REP[k] = REP[k];

  const NOMS = {
      heure: () => "L'heure de tes achats",
      km: (c) => 'Combien de kilomètres · ' + (c.enLitres ? B().plural(c.dose, 'litre') : B().eur0(c.dose)),
      sejour: (c) => 'Ta vie ' + ((vie(c.ents[0]) || {}).nom || '') + (c.ents[1] ? ' · ' + C.nomEnt(c.ents[1]) : ''),
      encore: (c) => 'Tu paies encore ? · ' + C.nomEnt(c.ents[0]),
      trouver: (c) => 'Trouver ' + B().eur0(c.somme),
      plusvite: (c) => 'Rembourser plus vite · ' + maj(C.aLui(c.qui)),
      bord: (c) => 'Argent de poche · ' + ((NEO.contrats.evenements().find((y) => y.e.id === c.jourj) || {}).nom || 'voyage')
    },
    {sait: sait0, compris: compris0, choix: choix0, nom: nom0, pour: pour0, lire: lire0} = A;
  A.sait = (c) => !!NOMS[c.m] || sait0(c);
  A.nom = (c) => (NOMS[c.m] ? NOMS[c.m](c) : nom0(c));
  A.compris = (c) => (NOMS[c.m] ? [{r: 'm', nom: NOMS[c.m](c)}] : compris0(c));
  A.choix = (c, x) => (NOMS[c.m] ? [] : choix0(c, x));
  A.lire = (s1, q, prec) => {
    const t = nu(q);
    if (t && t.length <= 90 && M() && NEO.T) {
      const c = lire(t, q, C.norm(q));
      if (c) return c;
    }
    return lire0(s1, q, prec);
  };
  // la dette que ces mots nomment : la personne telle qu'elle est écrite dans tes dettes
  function dette(x) {
    const c = dem('combien je dois à ' + x + ' ?'),
      // « pour les vacances » nomme un poste, pas une personne : même s'il ne reste qu'une dette, ce n'est pas elle
      d = c && c.m === 'dettes' && (c.ents.length || (c.noms || []).length) && !c.ents.some((y) => y.t === 'cat') ? C.dettesDe(c) : [];
    return d.length === 1 ? d[0].nom : null;
  }
  // ce qu'une règle rend quand aucune phrase ne suffit
  A.pour = (x, q) => {
    if (x.ton === 'partir') {
      const L = ['chez ', 'pour '].map((w) => dem("je suis engagé jusqu'à quand " + w + x.quoi + ' ?'));
      return L.find((c) => c && c.m === 'contrats') || null;
    }
    if (x.vite) return cadre({q, s0: C.norm(q), m: 'plusvite', qui: dette(x.vite)});
    if (x.rang) {
      const b = B(),
        k = String(b.MOISL.findIndex((y) => NEO.plat(y).trim() === x.rang) + 1).padStart(2, '0'),
        m = M(),
        mo = x.an ? x.an + '-' + k : [m.cur.slice(0, 4), String(+m.cur.slice(0, 4) - 1)].map((a) => a + '-' + k).find((y) => y <= m.cur);
      return cadre({q, s0: C.norm(q), m: 'record', rang: mo, per: []});
    }
    return pour0(x, q);
  };

  /* ---------- 4. le garde-fou ---------- */
  // ces réponses-là cherchent dans tes opérations : un mot laissé de côté y change le sens
  const CHERCHE = /^(?:depense|dernier|moyenne|nombre|recu|gros|top|part|comparer|evolution|bilan|record|extreme|lieu|jour|repete)$/,
    // « je laisse dormir », « tu serais » : le mot inconnu est ce que la phrase raconte
    SUJET =
      /^(?:je|j|tu|t|on|nous|vous|me|m|te|se|s|vais|va|vas|vont|peux|peut|pourrai|pourrais|pourrait|veux|veut|voudrais|dois|doit|devrais|faut|faudrait|etre|est|suis|es|sommes|ai|as|avais|avait|aurais|aurait|laisse|tres|trop|si)$/,
    FORT =
      /^(?:dois|doit|devoir|devrais|droits?|heures?|changer|quitter|partir|resilier|annuler|arreter|demenager|ans|age|pourquoi|comment|encore|conseils?|conseille|avis|mieux|pire|vaut)$/;
  // faux : cette lecture oublie l'essentiel, la question part à ton agent
  function garde(c, q) {
    if (!CHERCHE.test(c.m) || c.lu) return true;
    const W = C.norm(q).trim().split(' '),
      perdus = new Set(
        []
          .concat(c.ignores || [], c.mots || [])
          .join(' ')
          .split(' ')
          .concat((c.ents || []).map((x) => x.corrige).filter(Boolean))
          .filter(Boolean)
      );
    if (W.some((w, i) => i && perdus.has(w) && SUJET.test(W[i - 1]) && !(c.m === 'dernier' && /^(?:tombe\w*|arrive\w*|passe\w*)$/.test(w))))
      return false;
    return !W.some((w) => FORT.test(w));
  }
  const SORTES_D_OBJET = [
    /\b(?:consoles?|ps\d|playstation|xbox|switch|nintendo)\b/,
    /\b(?:ordi|ordinateur|pc|mac|macbook)\b/,
    /\b(?:tele|television|tv|ecran)\b/,
    /\b(?:velo|vtt|trottinette)\b/
  ];
  // l'objet d'une dette (« la console ») vaut le nom de la personne à qui tu la dois ; un mot qui sert à deux dettes ne désigne personne
  function objetDu(t) {
    const L = {};
    (M().D.echeances || [])
      .filter((x) => x.type === 'dette' && x.statut !== 'payé' && x.beneficiaire)
      .forEach((x) =>
        NEO.plat(x.objet || '')
          .trim()
          .split(' ')
          .filter(
            (w) =>
              w.length > 2 &&
              !/^(?:solde|reste|dernier|versement|remboursement|par|mois|euros|pour|avec|les|des|une)$/.test(w) &&
              !/^\d+$/.test(w)
          )
          .forEach((w) => (L[w] = L[w] || new Set()).add(x.beneficiaire))
      );
    const w = t.split(' ').find((x) => L[x] && L[x].size === 1 && !connu(x).some((y) => y.t === 'cat' || y.t === 'march'));
    if (w) return {mot: w, qui: [...L[w]][0]};
    // « la console », quand la dette porte son vrai nom
    const f = SORTES_D_OBJET.find((x) => x.test(t)),
      q = new Set(
        f
          ? Object.keys(L)
              .filter((x) => f.test(x))
              .map((x) => [...L[x]].join('|'))
          : []
      );
    return q.size === 1 && ![...q][0].includes('|') ? {mot: t.match(f)[0], qui: [...q][0]} : null;
  }
  // « du tabac », « des courses », « de l'essence »
  const duDe = (x) => {
    const w = x.replace(/^(?:le |la |les |l )/, '');
    return (
      (/^(?:courses|cadeaux|cigarettes|clopes|paquets|transports|sorties|jeux)\b/.test(w)
        ? 'des '
        : /^[aeiouyh]/.test(w)
          ? "de l'"
          : /^(?:sante|telephonie|restauration)\b/.test(w)
            ? 'de la '
            : 'du ') + w
    );
  };
  NEO.familier = {propre, vie, voyage, dette, garde, objetDu, duDe};
})();
