'use strict';
/* Le fil de la discussion. Ce que tu écris part chez Claude, qui se réveille en quelques secondes et répond ici même.
   Une question de chiffres que ton appareil sait calculer reçoit sa réponse tout de suite, sans attendre personne ; s'il doute, Claude tranche.
   Rien n'est inventé en attendant : envoyé, lu, répondu, chaque état affiché est un fait. La fenêtre autour du fil est dans discussion.js. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    C = () => window.CERVEAU,
    REG = () => (window.BUDGET_PLUS_API || {}).REG,
    $ = (id) => document.getElementById(id);
  if (!NEO || !window.CERVEAU) return;
  const e = (s) => B().esc(s),
    T = (s) => NEO.texte(s),
    MAX = 40;
  const S = {nb: 14, vif: null, vus: null, envoi: new Set(), cadre: null};
  const IC = {
    vite: '<path d="M13 3L5 13.500h5.500L10 21l8.500-11H13z"/>',
    claude:
      '<path d="M12 3.500l1.900 5.600 5.600 1.900-5.600 1.900L12 18.500l-1.900-5.600-5.600-1.900 5.600-1.900zM18.500 16l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z"/>',
    part: '<path d="M12 19V5.500M6 11l6-6 6 6"/>',
    oui: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    change: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>'
  };
  const VERDICT = {confirme: ['Confirmé', IC.oui], complete: ['Complété', IC.plus], corrige: ['Corrigé', IC.change]};

  /* ---------- le doute : quand la première réponse ne suffit pas ---------- */
  // un mot libre qui ne ramène aucune opération : le zéro affiché ne parle pas de ta question
  const rienAvec = (r) => {
    const c = r.cadre || {};
    return (c.mots || []).length > 0 && C().CHERCHEUR.test(r.m || c.m || '') && (!!r.vide || !(r.ops || []).length);
  };
  // une prévision ou une hypothèse n'est pas un calcul exact : le pied de la réponse le dit
  const ESTIME =
    /hypothèse|\benviron\b|à peu près|sans doute|peut-être|chances? sur|rythme|\bdevrais\b|\bentre [\d\s\u202f\u00a0,€−-]+ et /i;
  const SAIT = /^(acheter|atteindre|tenir|vigie|mot|pourquoi|normal|comparer|vivre|bienpaye|rappel|manque|conseil|repete)$/; // ces réponses-là portent déjà un avis calculé
  function doute(q, r) {
    if (!r) return {k: 'inconnu', t: "Je n'ai pas su lire cette question avec mes calculs."};
    const c = r.cadre || {},
      s = C().norm(q);
    if (c.agent) return {k: 'avis', t: c.agent}; // ce que seul ton agent peut faire
    // « c'est quoi telle chose ? », et rien ne porte ce nom sur ton compte
    if (c.absent) return {k: 'inconnu', t: "Et si ce n'est pas un paiement, Claude lit ta question et te dit ce que c'est."};
    // une note n'est pas un calcul : Claude lit quand même ta question
    if (c.m === 'note') return {k: 'note', t: "C'est ce que j'avais déjà noté là-dessus. Claude lit ta question et complète si besoin."};
    if (c.m === 'choix')
      return {k: 'choix', t: "Si ce n'est " + (c.L.length > 1 ? 'aucune de celles-là' : 'pas ça') + ', Claude lira ta question en entier.'};
    if (C().AVIS.test(s) && !c.suivi && (!SAIT.test(r.m || c.m || '') || c.ton === 'avis') && !r.verdict && (c.large || !C().ailleurs(c)))
      return {k: 'avis', t: "Les chiffres sont justes, mais tu demandes un avis : c'est à Claude de te le donner."};
    // tes mots, avec tes accents
    const dit = (w) => '« ' + ((c.dits || {})[w.trim()] || w.trim()) + ' »';
    const L = (c.ignores || []).filter((w) => w.trim().length > 2);
    if (L.length && r.m !== 'acheter')
      return {
        k: 'mots',
        // sans aucun autre repère, le chiffre affiché est le total de tout : Claude reçoit la question sans que tu aies à la renvoyer
        seul: !(c.ents || []).length && c.prix == null,
        tri: C().CHERCHEUR.test(r.m || c.m || ''),
        L: L.map((w) => w.trim()),
        t: "Je n'ai pas tenu compte de " + L.map(dit).join(', ') + ' : je ne connais pas ' + (L.length > 1 ? 'ces mots.' : 'ce mot.')
      };
    if (rienAvec(r))
      return {
        k: 'mots',
        rien: true, // la réponse dit déjà qu'elle n'a rien trouvé avec ce mot
        tri: true,
        L: c.mots.map((w) => w.trim()),
        t: "Je n'ai rien trouvé avec " + (c.chose ? '« ' + c.chose.dit + ' »' : c.mots.map(dit).join(', ')) + '.'
      };
    return null;
  }

  /* ---------- les échanges ---------- */
  const nu = (h) => {
    const d = document.createElement('div');
    d.innerHTML = String(h || '').replace(/<\/p><p>/g, ' ');
    return d.textContent.replace(/ {2,}/g, ' ').trim();
  };
  const gardes = () => {
    const R = REG(),
      L = R ? R.get('conversation', []) : [];
    return Array.isArray(L) ? L : [];
  };
  function garder(x) {
    const L = gardes()
        .filter((y) => y.id !== x.id)
        .concat(x)
        .slice(-MAX)
        .map((y, i, A) =>
          i < A.length - 8 && y.rep && y.rep.liste ? Object.assign({}, y, {rep: Object.assign({}, y.rep, {liste: undefined})}) : y
        ),
      R = REG();
    if (R) R.set('conversation', L);
  }
  // deux notes courtes au plus sous la réponse : ce qui change le sens du chiffre (« à part : tant de projets »), pas tout le détail
  const NOTE_MAX = 190,
    courtes = (r) =>
      r.choix
        ? []
        : (r.notes || [])
            .map((x) => ({h: String(x || ''), t: nu(x)}))
            .filter((x) => x.t.length > 5 && x.t.length <= NOTE_MAX)
            .slice(0, 2);
  /* La liste, quand c'est elle la réponse : « mes 5 plus grosses dépenses », « j'ai payé quoi samedi », « mes échéances de janvier ».
     Un total seul ne répond pas à ces questions-là. Dix lignes au plus : le reste est derrière « Tout le détail ». */
  const EN_LISTE = /^(?:gros|dernier|premier|enroute|jour|neuf)$/,
    QUOI =
      /^ (?:liste|lister|montre|affiche|detaille|donne)(?: |r )| (?:lesquel\w*|quoi) | quel(?:s|les) (?:sont |)(?:mes |)(?:derniere?s |)(?:achats?|paiements?|depenses?|operations?|virements?|retraits?) /;
  function enListe(r) {
    const due = /^(?:prochain|attend)$/.test(r.m) && r.due && r.due.length ? r.due : null,
      L = due || r.ops || [],
      quoi = QUOI.test((r.cadre && r.cadre.s0) || ''),
      dit = r.opsVu >= 1 ? r.opsVu : 0; // « mes 3 dernières » : trois lignes, et rien « d'autre » à annoncer
    let n = 0;
    if (r.choix || !L.length) n = 0;
    else if (due) n = L.length < 7 ? L.length : 5;
    else if (EN_LISTE.test(r.m)) n = Math.min(L.length, dit || 5, 10);
    else if (/^(?:depense|recu)$/.test(r.m)) n = L.length < 6 && (quoi || L.length > 1) ? L.length : quoi ? 5 : 0;
    return {
      reste: n ? (EN_LISTE.test(r.m) && dit ? Math.min(L.length, dit) : L.length) - n : 0,
      h: L.slice(0, n)
        .map((x) =>
          due
            ? NEO.ligneDue(x, NEO.T.idx(String(x.date).slice(0, 10)), 1).replace('data-act="due"', 'data-act="co-due"')
            : NEO.ligneOp(x.o, {date: 1, act: 'co-op'})
        )
        .join('')
    };
  }
  const AUTRES = (n) => (n > 1 ? 'les ' + n + ' autres' : 'la dernière');
  // la même liste, en simples mots : ce qui reste d'une réponse passée, et ce que Claude relit
  function motsDe(r) {
    const E = enListe(r);
    if (!E.h) return undefined;
    const d = document.createElement('div');
    d.innerHTML = E.h;
    return [...d.children]
      .map((l) => {
        const g = l.querySelector('.n-l'),
          p = g.querySelector('small'),
          s = p ? p.textContent : '';
        if (p) p.remove();
        return [g.textContent, s, l.querySelector('.n-d').textContent];
      })
      .concat(E.reste ? [E.reste] : []);
  }
  // ce que l'appareil a répondu, réduit à ce que Claude a besoin de relire
  const resume = (q, r) =>
    r
      ? {
          phrase: nu(r.phrase),
          liste: motsDe(r),
          notes: courtes(r).length ? courtes(r).map((x) => x.t) : undefined,
          chiffres: (r.cles || []).slice(0, 5).map((x) => [nu(x[0]), nu(x[1])]),
          compris: r.compris ? r.compris.map((x) => x.nom).join(', ') : '',
          n: r.n || 0
        }
      : {phrase: '', compris: 'question pas comprise', n: 0};
  // tout ce qui s'est dit, dans l'ordre : ici, depuis un autre écran, et les messages que Claude a écrits de lui-même
  function fil() {
    const Q = (NEO.M && NEO.M.D.questions) || [],
      par = {},
      L = gardes().map((x) => Object.assign({}, x));
    Q.forEach((q) => {
      par[q.id] = q;
    });
    L.forEach((x) => {
      const q = x.envoi && par[x.envoi];
      if (!q) return;
      x.claude = q;
      if (String(q.texte || '').length > x.q.length && !x.apres) x.q = q.texte; // la copie gardée ici est raccourcie
      delete par[x.envoi];
    });
    Object.keys(par).forEach((k) => {
      const q = par[k];
      L.push({
        id: q.id,
        q: q.texte || q.question || '',
        at: q.date,
        rep: q.appareil && q.appareil.phrase ? q.appareil : null,
        photos: q.photos,
        vise: q.vise,
        choix: q.choix,
        envoi: q.id,
        claude: q
      });
    });
    if (NEO.discussion) NEO.discussion.messages().forEach((m) => L.push({id: 'd-' + m.id, at: m.at, msg: m}));
    return L.filter((x) => x.q || x.msg || (x.photos || []).length).sort((a, b) => tps(a.at) - tps(b.at));
  }
  const tps = (at) => Date.parse(at) || 0,
    jourDe = (at) => new Intl.DateTimeFormat('en-CA', {timeZone: B().TZ}).format(new Date(tps(at))),
    heureDe = (at) =>
      new Date(tps(at)).toLocaleTimeString('fr-FR', {hour: 'numeric', minute: '2-digit', timeZone: B().TZ}).replace(':', ' h '),
    jourDit = (j) => {
      const M = NEO.M,
        b = B();
      return j === M.today ? "Aujourd'hui" : j === b.addDays(M.today, -1) ? 'Hier' : b.enTitre ? b.enTitre(b.fjj(j)) : b.fjj(j);
    },
    heure = (at) => {
      const d = Date.now() - tps(at);
      if (d < 6e4) return "à l'instant";
      if (d < 36e5) return 'il y a ' + Math.round(d / 6e4) + ' min';
      const j = jourDe(at);
      return (j === NEO.M.today ? "aujourd'hui" : B().fj(j)) + ' à ' + heureDe(at);
    };

  // « et avant ? » ne veut rien dire tout seul : la question d'avant part avec elle
  const apresQuoi = (q, r, prec) => {
      const lue = r && (r.m || (r.cadre || {}).m) !== 'choix'; // « tu veux dire : » n'est pas une lecture
      if (!prec || (lue && !(r.cadre || {}).suivi) || q.split(/\s+/).length > 6) return '';
      return String(prec.q || C().nommer(prec) || '')
        .replace(/<[^>]*>/g, '')
        .slice(0, 120);
    },
    texteDe = (x) => (x.apres ? x.q + ' (juste après : « ' + x.apres + ' »)' : x.q);

  /* ---------- à qui parles-tu ? ---------- */
  // Une question de chiffres : ton appareil. Tout le reste, un ordre, une idée, une nouvelle, un reproche : Claude.
  // l'orthographe est redressée d'abord : « jpeux », « chui », « se soir » se lisent comme « je peux », « je suis », « ce soir »
  const dire = (q) =>
      C()
        .norm(q)
        .replace(/ ouu(?= )/g, ' ou')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim(),
    INTERRO =
      /^(?:et |mais |donc |alors |bon |ok |dis |dis moi |)(?:est ce|combien|quand|quel|quels|quelle|quelles|pourquoi|comment|ou est|ou en|ou sont|ou passe|ou va|qui |qu |que |quoi|c est quoi|c est quand|c est combien|peux je|puis je|(?:je|on) (?:peux|peut|pourrais|pourrait)|(?:j ai|on a) (?:le )?droit|(?:tu|t) as? (?:bien|deja) (?:vu|pris|compte|note|recu)|(?:tu|t) es (?:bien |vraiment )?(?:sure?|certain) (?:de|des|du)|depuis quand|(?:le|les|tes|mon|mes|ton) (?:chiffres?|soldes?|comptes?|donnees) (?:il |ils |elles? )?(?:est|sont) (?:bien |vraiment )?(?:a jour|justes?|bons?|exacts?)|(?:si |s )?(?:j ai|j aurai|on a|on aura|il (?:me |nous |)reste) (?:encore |toujours |)(?:assez|de quoi|les moyens|suffisamment)|(?:il )?y a (?:pas )?moyen|moyen (?:de|d|que|qu)|ai je|suis je|vais je|dois je|est il|est elle|faut il|y a t il|y a quoi|il me reste|il reste|reste|montre|affiche|cherche|trouve|compare|calcule|liste|donne moi|resume|total|solde|budget|pk |pq |pkoi|prk|je veux (?:voir|savoir|connaitre|comprendre)|je voudrais (?:voir|savoir|connaitre|comprendre)|j aimerais (?:voir|savoir|connaitre|comprendre)|fais (?:moi )?voir|rappelle|si (?:je|j|on|ma|mon|mes|le|la|les|l) |(?:le |la |les )?(?:prix|date|montant|total|nombre|cout) (?:de |du |des |d )|(?:mes|ma|mon) (?!.* (?:est|sont|va|vont|veut|peut|doit|m a|m ont|n a|n est|n ont|c est) )(?!.* (?:a|ont) (?:(?:ete|pas|plus|encore|deja|bien|mal|tout|trop|rien|toujours) )*(?!(?:chaque|cote|la|le|les|une?|ce|cette|venir|partir|credit|peu|peine|vie|terme|minuit|midi|mai|octobre|noel|(?:sept|nov|dec)embre|(?:lun|mar|mercre|jeu|vendre|same)di)(?: |$))[a-z]+(?:e|ee|es|ees|i|ie|is|it|u|ue|us|ert|aint|ort)(?: |$)).{2,60}$|(?:dis|dit)(?: moi)? (?:si|ce qu|combien|quand|quel|ouu?|comment|pourquoi) )/,
    A_CLAUDE =
      /\b(?:claude|(?:j ai|je) chois\w+|t en es|t en est|tu en es|tu en est|tu fais|tu as|t as|tu pense|tu penses|tu sais|tu crois|(?:tu |)(?:peux tu|peux|peut|pourrais|pourrait|veux|vas|dois|devrais) (?:me |le |la |les |l |)(?:faire|ajouter|rajouter|changer|mettre|modifier|enlever|retirer|corriger|refaire|ameliorer|creer|rendre|supprimer|verifier|expliquer|envoyer|chercher)|ajoute|rajoute|change|corrige|enleve|retire|ameliore|refais|modifie|(?:la|cette|ta|ma) page|l appli|l application|le site|le bouton|l ecran|le design|le theme|un bug|ca bug|ca rame|saccade)\b/;
  // « tu sais combien… », « tu peux me dire quand… » : une vraie question de chiffres, dite poliment
  const POLI =
      /^(?:claude |)(?:est ce que |)(?:tu sais|tu peux|peux tu|tu pourrais|pourrais tu|dis|dit)(?: me| moi|)(?: dire| donner| montrer| rappeler|) (?=(?:si |)(?:combien|quand|quel|quelle|quels|quelles|ce que|ce qu|ou |le solde|mon |ma |mes |s il |je |j |on |il |ca ))/,
    // « fais-moi un résumé de mon mois » : le bilan se calcule ici, tout de suite
    RESUME =
      /^(?:claude |)(?:est ce que |)(?:tu peux |peux tu |tu pourrais |pourrais tu |)(?:me |)(?:fais|faire|refais|refaire|donne|donner)(?: moi|) (?=(?:un|le) (?:petit |rapide |)(?:resume|bilan|recap|recapitulatif|point)(?: |$))/,
    // tu écris le plus souvent sans point d'interrogation, et la question au milieu : « je dois combien », « c'est prélevé quand », « je suis en retard sur quoi »
    DEMANDE =
      /(?:^| )(?:ou je reve|ou c est moi|ou je me trompe|combien|pourquoi|comment|quoi|quels?|quelles?|(?:a|avec|chez|pour|de) qui|lequel|laquelle|lesquels|lesquelles|est ce|ou pas|ou non|(?:c est|c etait|et|depuis|jusqu a) quand|quand (?:est ce|exactement|deja)|c est (?:possible|sur|normal|vrai|grave)|y a t ?il)(?= |$)| quand$|^(?:je|j|on|ca|il|elle|mon|ma|mes) [a-z ]{2,30} quand (?:en|pour|a|au|exactement|deja|alors|du coup)(?= |$)|^(?:je|j|on|ca|il) .{3,44} si (?:je|j|on|c|ma|mon|le|la) .{3,}/,
    // « qu'est-ce que je peux faire », « je dois mettre combien » : c'est de toi que tu parles, tu ne donnes pas un ordre
    // « qu'est-ce qui a changé ? », « ça change quoi ? » : tu demandes, tu ne me dis pas de changer
    DE_MOI =
      /(?:^| )(?:(?:la|ta|cette|ma) (?:page|appli|application) (?:est|elle est|c est) (?:bien |vraiment |toujours )?(?:a jour|fiable|juste|exacte?)|(?:t|tu) (?:n )?as? (?:pas |bien |deja )(?:encore |toujours )?(?:vu|pris|compte|note|recu)|(?:je|j|on|il|elle|ca|faut) (?:peux|peut|pourrais|pourrait|vais|va|dois|doit|devrais|devrait)|(?:je|j|on|a|ont|ai|as|est|ca|qui|quoi|me|m|te) (?:change|corrige|modifie|ajoute|enleve|retire)|(?:paye|paie|payer|payee?|coute|resilier|resilie|arreter|arrete|garder|garde|prelevement|abonnement|pour|chez|de) claude(?: [a-z]+)?|(?:t|tu) es (?:bien |vraiment )?(?:sure?|certain) (?:de|des|du)) /g,
    // ce que ton appareil sait dire de ton compte : ces réponses-là partent tout de suite, même si ta phrase n'a rien d'une question
    SU =
      /^(?:abos|achatquand|acheter|allure|atteindre|avale|avantapres|baissesolde|bienpaye|bilan|capacite|ceci|comparer|conseil|contrats|cote|credit|creux|decouvert|demarches|dernier|dettes|doit|ecart|endettement|enroute|enveloppe|epargne|espace|etat|fiche|finsmois|gagner|heurebanque|heures|limite|limites|louche|manque|mesure|mieux|mission|moyenne|negocier|normal|noter|pasencore|passe|paye|payemois|moischer|pasdroit|papiers|payer|piste|plusbas|primes|prochain|progres|record|recu|refus|repete|reste|riche|savoir|si|smicheure|solde|souszero|suppose|tenir|top|trouver|viser|vivre|vol)$/,
    // « ok », « c'est fait », « merci » : c'est à Claude que tu réponds, pas à ta banque
    REPLIQUE =
      /^(?:ok|okok|okay|d accord|dac|oui|non|merci|super|parfait|nickel|top|cool|genial|bravo|go|vas y|vazi|allez|c est bon|c est fait|c est ca|fait|ca marche|tres bien|bien|compris|entendu|je vois|attends|attend|stop|continue)(?: |$)/;
  // « envoyer mon kilométrage », « garder mon numéro » : un verbe et deux à quatre mots, tu cherches comment faire
  const CHERCHE =
      /^(?!(?:tester|modifier|changer|corriger|ajouter|enlever|retirer|supprimer|refaire|arreter|annuler|noter) )[a-z]{3,}(?:er|ir|oir|dre|tre|vre) (?:[a-z0-9]+ ){0,3}[a-z0-9]+$/,
    // « vazi dis moi si… », « en vrai, je peux… » : ce qui ouvre la phrase ne dit pas à qui tu parles
    OUVRE =
      /^(?:(?:yo|vazi|vasy|vas y|wesh|wsh|hey|hello|cc|coucou|slt|salut|bonjour|bonsoir|bon|bah|euh|ah|en vrai|en gros|du coup|sinon|frr|frero|mec|alors|et|mais|donc) )+(?=\S+ \S+ \S)/,
    sansOuvrir = (q) => dire(q).replace(OUVRE, '').replace(POLI, '').replace(RESUME, ''),
    estQuestion = (q) => {
      const s = sansOuvrir(q);
      return /\?\s*$/.test(q) || INTERRO.test(s) || DEMANDE.test(s) || RESUME.test(dire(q)) || CHERCHE.test(s);
    };
  function pourQui(q, r, d) {
    const s = sansOuvrir(q),
      n = s.replace(/ euros?(?= |$)/g, '').split(' ').length; // « un jeu à 60 € » : quatre mots, le signe n'en est pas un
    if (n <= 4 && REPLIQUE.test(s) && !(r && r.ecran)) return 'claude';
    if (A_CLAUDE.test((s + ' ').replace(DE_MOI, ' '))) return 'claude';
    if (n > 28) return 'claude'; // un vrai message, pas une question : un seul chiffre pris au milieu serait à côté
    // une longue phrase dont la moitié des mots échappe à ton appareil : Claude, plutôt qu'un chiffre à côté
    if (d && d.k === 'mots' && n > 9) return 'claude';
    if (estQuestion(q)) return 'appareil';
    return r && !d && n <= 4 ? 'appareil' : 'claude';
  }
  const ARGENT =
    /\b(?:pay\w*|paie\w*|cout\w*|prix|cher\w*|euros?|abonn\w*|contrats?|forfaits?|factures?|preleve\w*|debit\w*|resili\w*|augment\w*|loyer|assurance|mois)\b/;
  // ton avis sur un vrai chiffre : ton appareil montre le chiffre tout de suite, Claude donne le sien juste après.
  // Une phrase qui n'est pas une question, mais dont ton appareil est sûr : pareil, les deux
  const lesDeux = (q, d, r) => {
    const n = dire(q).split(' ').length;
    if (d)
      return (
        estQuestion(q) &&
        (d.k === 'note' || (d.k === 'avis' && n <= 14) || (d.k === 'mots' && n <= 14 && !!r && /^<b>Aucune? /.test(r.phrase)))
      );
    const m = r ? r.m || (r.cadre || {}).m || '' : '';
    return (
      !!r &&
      !r.vide &&
      !rienAvec(r) &&
      !r.ecran &&
      n > 4 &&
      n <= 14 &&
      SU.test(m) &&
      !/^(?:Dis|Donne)-moi/.test(nu(r.phrase)) && // elle te demande encore quelque chose : ce n'est pas une réponse
      // « il y a forcément une autre solution pour le téléphone » ne demande pas le prix du forfait
      (m !== 'contrats' || ARGENT.test(dire(q))) &&
      !A_CLAUDE.test((dire(q) + ' ').replace(DE_MOI, ' '))
    );
  };

  /* ---------- envoyer ---------- */
  // o : {photos: [chemins], vise: ce que tu as montré du doigt, choix: {id, k}} ; avec l'un d'eux, c'est toujours pour Claude
  function poser(q, prec, o) {
    q = String(q || '').trim();
    o = o || {};
    const avec = !!((o.photos || []).length || o.vise || o.choix);
    if (!q && !avec) return null;
    // ton appareil apprend encore à lire (les premières secondes) : l'attendre vaut mieux que répondre à côté
    if (
      !o.pret &&
      (S.lit || (!avec && NEO.sens && NEO.sens.attendre && !NEO.sens.appris() && !NEO.sens.tenue(q, prec === undefined ? S.cadre : prec)))
    ) {
      const premier = !S.lit;
      S.lit = (S.lit || []).concat([{q, prec, o, at: new Date().toISOString(), fin: performance.now() + 6000}]);
      dessiner('lit');
      if (premier) lireLaFile();
      return null;
    }
    const t0 = performance.now(),
      avant = prec === undefined ? S.cadre : prec;
    let r = avec ? null : C().demander(q, avant);
    const ms = Math.max(1, Math.round(performance.now() - t0)),
      d = avec ? null : doute(q, r || null),
      qui = avec ? 'claude' : pourQui(q, r, d);
    if (r && r.ecran && qui === 'appareil' && dire(q).split(' ').length < 7) {
      S.cadre = null;
      ouvrirEcran(r.ecran);
      return r;
    }
    const depense = !avec && !estQuestion(q) && NEO.phrase && NEO.phrase.possible(q),
      deux = !avec && qui === 'claude' && lesDeux(q, d, r),
      su = (qui === 'appareil' || deux) && !depense && r && !r.ecran;
    if (!su) r = null;
    const x = {
      id: 'c' + Date.now().toString(36),
      q: q.slice(0, 1200),
      at: new Date().toISOString(),
      rep: r ? Object.assign(resume(q, r), {ms}) : null,
      doute: r && d ? d : undefined,
      apres: ((qui === 'appareil' || su) && apresQuoi(q, r, avant)) || undefined,
      photos: (o.photos || []).length ? o.photos : undefined,
      vise: o.vise || undefined,
      choix: o.choix || undefined,
      depense: depense || undefined
    };
    S.vif = {id: x.id, r};
    S.cadre = r ? r.cadre : null;
    garder(x);
    dessiner(x.id);
    if (r && !NEO.sens.appris() && !NEO.sens.tenue(q, avant)) seRelire(x.id, q, avant);
    if (!depense && (!r || deux || (d && (/^(?:inconnu|avis|note)$/.test(d.k) || d.seul)) || NEO.ls('conv-tout') === 1)) relire(x.id, q);
    return r;
  }
  // un appareil lent, juste après une mise à jour : il a répondu avec ses seules règles. Dès qu'il a fini d'apprendre, il relit ta question
  function seRelire(id, q, avant) {
    NEO.sens.attendre(9e4).then((bon) => {
      const x = gardes().find((y) => y.id === id);
      if (!bon || !x || !x.rep || !S.vif || S.vif.id !== id || !S.vif.r) return;
      const r = C().demander(q, avant);
      if (!r || r.ecran || (r.m === S.vif.r.m && nu(r.phrase) === x.rep.phrase)) return;
      x.rep = Object.assign(resume(q, r), {relue: 1});
      x.doute = doute(q, r) || undefined;
      S.vif = {id, r};
      S.cadre = r.cadre;
      garder(x);
      dessiner(id);
    });
  }
  // les messages écrits pendant que l'appareil apprend : un par un, dans l'ordre
  function lireLaFile() {
    const x = S.lit && S.lit[0];
    if (!x) return;
    const sien = x.prec === undefined ? S.cadre : x.prec,
      reste = Math.max(0, x.fin - performance.now());
    ((x.o.photos || []).length || x.o.vise || x.o.choix ? Promise.resolve() : NEO.sens.attendre(reste, x.q, sien)).then(() => {
      if (!S.lit || S.lit[0] !== x) return; // la file est déjà vidée
      S.lit = S.lit.length > 1 ? S.lit.slice(1) : null;
      poser(x.q, x.prec, Object.assign({}, x.o, {pret: 1}));
      lireLaFile();
    });
  }
  // tu quittes la page avant la fin : rien ne se perd, les messages partent tels quels
  document.addEventListener('visibilitychange', () => {
    const L = document.hidden && S.lit;
    if (!L) return;
    S.lit = null;
    L.forEach((x) => poser(x.q, x.prec, Object.assign({}, x.o, {pret: 1})));
  });
  const ouvrirEcran = (x) => NEO.discussion.ecarter(() => NEO.ouvrirEcran(x)); // sur téléphone, l'écran demandé passe devant

  async function relire(id, entier) {
    // la question part avec la première réponse : Claude sait ce que tu as déjà lu
    const x = gardes().find((y) => y.id === id),
      b = B();
    if (!x || x.envoi || S.envoi.has(id)) return;
    S.envoi.add(id);
    dessiner();
    const data = {texte: x.apres || !entier ? texteDe(x) : entier, fil: id};
    if (x.rep || x.doute)
      data.appareil = Object.assign({}, x.rep || {phrase: '', compris: 'question pas comprise'}, x.doute ? {doute: x.doute.t} : {});
    ['photos', 'vise', 'choix'].forEach((k) => {
      if (x[k]) data[k] = x[k];
    });
    const p = b.envoyer('question', data),
      ev = b
        .evLocal()
        .slice()
        .reverse()
        .find((y) => y.type === 'question' && y.data && y.data.fil === id),
      lier = () => {
        // sans réseau aussi : la page le garde et le renvoie toute seule, il n'y a jamais deux bulles pour un message
        const g = gardes().find((y) => y.id === id) || x;
        if (ev && !g.envoi) {
          g.envoi = ev.id;
          garder(g);
        }
      };
    lier();
    await p;
    S.envoi.delete(id);
    lier();
    if (b.suivreReponses) b.suivreReponses();
    if (NEO.discussion) NEO.discussion.battre(1);
    dessiner();
  }
  // une question posée ailleurs (la feuille « Demander ») rejoint le fil avec la réponse que tu as sous les yeux, puis part chez Claude
  async function confier(q, r, avant) {
    q = String(q || '').trim();
    if (!q) return {ok: false};
    const x = {
      id: 'c' + Date.now().toString(36),
      q: q.slice(0, 1200),
      at: new Date().toISOString(),
      rep: r ? Object.assign(resume(q, r), {ms: Math.max(1, Math.round(r.ms || 1))}) : null,
      doute: (r && doute(q, r)) || undefined,
      apres: (!r && apresQuoi(q, null, avant)) || undefined
    };
    S.vif = {id: x.id, r: r || null};
    garder(x);
    await relire(x.id, q);
    const g = gardes().find((y) => y.id === x.id);
    return {ok: !!(g && g.envoi), id: x.id};
  }

  /* ---------- apprendre un mot ---------- */
  function apprendre(mot, sens, id) {
    // « clopes » veut dire tabac : retenu dans tes réglages, donc sur tous tes appareils
    const R = REG();
    if (!R || !mot || !sens) return;
    R.set('mots', Object.assign({}, R.get('mots', {}), {[NEO.plat(mot)]: sens}));
    if (window.CERVEAU.oublier) window.CERVEAU.oublier();
    B().toast('Retenu : « ' + mot + ' » veut dire ' + sens + '.');
    const x = gardes().find((y) => y.id === id);
    if (!x) return;
    const r = C().demander(x.q, null),
      d = doute(x.q, r);
    x.rep = r ? Object.assign(resume(x.q, r), {ms: Math.max(1, Math.round(r.ms || 1))}) : null;
    x.doute = d || undefined;
    S.vif = {id, r};
    S.cadre = r ? r.cadre : null;
    garder(x);
    dessiner(id);
  }
  const sensPossibles = () =>
    Object.values(NEO.base(NEO.M).cats)
      .filter((g) => g.dep > 0 && g.nom !== 'À identifier')
      .sort((p, q) => q.nb - p.nb)
      .map((g) => g.nom);
  function choixDuSens(x) {
    // les six postes où tu paies le plus souvent, puis tous
    const L = sensPossibles(),
      tout = S.sens === x.id,
      vus = tout ? L : L.slice(0, 6),
      mot = x.doute.L[0];
    return (
      '<div class="co-sens"><p>' +
      T('« ' + mot + " », c'est quoi pour toi ?") +
      '</p>' +
      vus
        .map(
          (s) =>
            '<button type="button" data-act="co-mot" data-id="' +
            x.id +
            '" data-m="' +
            e(mot) +
            '" data-s="' +
            e(s) +
            '">' +
            e(s) +
            '</button>'
        )
        .join('') +
      (tout || L.length <= 6
        ? ''
        : '<button type="button" class="co-plus" data-act="co-postes" data-id="' +
          x.id +
          '">Les ' +
          (L.length - 6) +
          ' autres postes</button>') +
      '</div>'
    );
  }

  /* ---------- le dessin ---------- */
  // trois faits, une ligne chacun : dans une conversation, le détail complet reste à un doigt. Un fait qui alerte passe devant
  const faits = (L) => {
    const A = (L || [])
      .slice()
      .sort((p, q) => (q[3] ? 1 : 0) - (p[3] ? 1 : 0))
      .slice(0, 3);
    return A.length
      ? '<dl class="co-faits">' +
          A.map(
            (k) =>
              '<div class="' +
              (k[3] || '') +
              '"><dt>' +
              k[0] +
              (k[2] ? '<small>' + k[2] + '</small>' : '') +
              '</dt><dd>' +
              k[1] +
              '</dd></div>'
          ).join('') +
          '</dl>'
      : '';
  };
  function corps(r, seul, court) {
    if (r.choix) return '<p class="co-phrase">' + r.phrase + '</p>' + NEO.sens.boutons(r, 'co-suite');
    if (r.relu)
      return '<p class="co-relu">' + T("J'ai lu : « " + r.relu + ' »') + '</p>' + corps(Object.assign({}, r, {relu: null}), seul, court);
    if (seul) return '<p class="co-sans">Sans ce mot : ' + r.phrase + '</p>';
    if (court) return '<p class="co-phrase">' + r.phrase + '</p>';
    const E = enListe(r),
      g = E.h ? null : r.graph || (r.ligne ? {t: 'ligne', i0: r.ligne[0], i1: r.ligne[1], sel: r.jour ? NEO.T.idx(r.jour) : null} : null);
    return (
      '<p class="co-phrase">' +
      r.phrase +
      '</p>' +
      (E.h
        ? '<div class="n-liste co-liste">' +
          E.h +
          '</div>' +
          (E.reste ? '<button type="button" class="n-lien co-autres" data-act="co-detail">Voir ' + AUTRES(E.reste) + '</button>' : '')
        : '') +
      (g ? '<div class="co-graphe">' + NEO.graphe(g) + '</div>' : '') +
      faits(r.cles) +
      courtes(r)
        .map((x) => '<p class="co-note">' + x.h + '</p>')
        .join('')
    );
  }
  const listeDite = (L) =>
    '<div class="n-liste co-liste">' +
    L.map((l) =>
      Array.isArray(l)
        ? NEO.ligne(e(l[0]), '<span class="n-m' + (/^\+/.test(l[2]) ? ' n-plus' : '') + '">' + e(l[2]) + '</span>', {sous: e(l[1])})
        : '<p class="co-note">et ' + AUTRES(+l || 0) + '</p>'
    ).join('') +
    '</div>';
  function vitesse1(x, vif) {
    const c = x.claude,
      corrige = c && c.reponse && c.verdict === 'corrige';
    let h =
      '<div class="co-v co-v1' +
      (x.doute ? ' doute' : '') +
      (corrige ? ' barre' : '') +
      '"><em>' +
      NEO.svg(IC.vite, 16) +
      (corrige
        ? 'Première réponse, corrigée'
        : x.doute && x.doute.k === 'note'
          ? 'Dans tes notes'
          : x.rep && x.rep.relue
            ? "Ton appareil s'est relu"
            : 'Ton appareil' + (x.rep && x.rep.ms ? ', en ' + x.rep.ms + ' ms' : '')) +
      '</em>';
    // un mot inconnu passe avant le chiffre : sans lui, la réponse parle peut-être d'autre chose
    const mot = x.doute && x.doute.k === 'mots',
      rien = mot && x.doute.rien,
      avis = x.doute && x.doute.k === 'avis',
      seul = mot && !rien && !(vif && vif.r && vif.r.cadre && vif.r.cadre.ents.length);
    if (vif && vif.r) {
      if (!vif.corps) vif.corps = corps(vif.r, seul, avis);
      if (!seul) h += vif.corps;
    } else if (x.rep && (!mot || rien))
      h +=
        '<p class="co-phrase">' +
        T(x.rep.phrase) +
        '</p>' +
        (Array.isArray(x.rep.liste) && !avis ? listeDite(x.rep.liste) : '') +
        (Array.isArray(x.rep.notes) && !avis ? x.rep.notes : []).map((t) => '<p class="co-note">' + T(t) + '</p>').join('');
    if (x.doute) {
      if (!rien) h += '<p class="co-doute">' + T(x.doute.t) + '</p>';
      if (mot && !rien && !(vif && vif.r) && x.rep) h += '<p class="co-sans">' + T('Sans ce mot : ' + x.rep.phrase) + '</p>';
      if (seul && vif && vif.r) h += vif.corps;
      // « telle chose, c'est quoi pour toi ? » : seulement quand la réponse fouille tes dépenses
      if (mot && x.doute.tri !== false && !(c && c.reponse)) h += choixDuSens(x);
    }
    if (vif && vif.r && !vif.r.choix) {
      h +=
        '<div class="co-suites">' +
        (vif.r.act && vif.r.act[1] && NEO.ACTES[vif.r.act[1]] && !avis && !seul
          ? '<button type="button" class="co-act" data-act="co-act">' + vif.r.act[0] + '</button>'
          : '') +
        (avis || seul ? [] : vif.r.suites || [])
          .slice(0, vif.r.act ? 2 : 3)
          .map((s, k) => '<button type="button" data-act="co-suite" data-k="' + k + '">' + e(s[0]) + '</button>')
          .join('') +
        '<button type="button" data-act="co-detail" data-id="' +
        x.id +
        '">' +
        (avis ? 'Voir les chiffres' : 'Tout le détail') +
        '</button></div>';
    } else if (x.rep && !(vif && vif.r))
      h +=
        '<div class="co-suites"><button type="button" data-act="co-refaire" data-id="' +
        x.id +
        '">' +
        (Date.now() - Date.parse(x.at) < 36e5 ? 'Rouvrir le calcul' : 'Refaire avec les chiffres du jour') +
        '</button>' +
        (x.envoi || x.doute ? '' : '<button type="button" data-act="co-relire" data-id="' + x.id + '">Demander à Claude</button>') +
        '</div>';
    return h + '</div>';
  }
  /* où en est ton message : chaque mot est un fait (parti de l'appareil, déposé, ouvert par Claude) */
  function etatDe(x) {
    const c = x.claude,
      b = B(),
      D = NEO.discussion;
    if (S.envoi.has(x.id)) return {k: 'part', t: 'Envoi…'};
    if (!x.envoi) return null;
    if (c && c.reponse) return {k: 'rep', t: 'Lu'};
    const loc = b.evLocal().find((y) => y.id === x.envoi);
    if (loc && !loc.sent) return {k: 'garde', t: 'Pas encore parti : je réessaie tout seul dès que le réseau revient'};
    const lu = D && D.lu(x.envoi),
      age = Date.now() - tps(x.at);
    if (lu && Date.now() - tps(lu) < 20 * 6e4) return {k: 'lu', t: 'Lu par Claude à ' + heureDe(lu)};
    if (lu) return {k: 'long', t: 'Lu par Claude à ' + heureDe(lu) + '. Il y travaille encore'};
    if (age < 5 * 6e4) return {k: 'parti', t: 'Envoyé, Claude est prévenu'};
    return {k: 'tard', t: 'Envoyé. Claude finit autre chose : réponse au plus tard vers ' + b.prochainPassage()};
  }
  function vitesse2(x) {
    const c = x.claude,
      bt = (act, t, fort) =>
        '<button type="button" class="d-bt' + (fort ? ' fort' : '') + '" data-act="' + act + '" data-id="' + x.id + '">' + t + '</button>';
    const cadre = (cl, em, corps) => '<div class="co-v co-v2 ' + cl + '"><em>' + NEO.svg(IC.claude, 16) + em + '</em>' + corps + '</div>';
    if (c && c.reponse) {
      const v = VERDICT[c.verdict],
        neuf = S.vus && !S.vus.has(x.id);
      return cadre(
        'dit ' + (v && x.rep ? c.verdict : 'complete') + (neuf ? ' neuf' : ''),
        'Claude' + (c.repondu_le ? ', ' + heure(c.repondu_le) : ''),
        (v && x.rep ? '<span class="co-tampon">' + NEO.svg(v[1], 16) + v[0] + '</span>' : '') +
          (c.change ? '<p class="co-change">' + T(c.change) + '</p>' : '') +
          (NEO.discussion ? NEO.discussion.md(c.reponse) : '<p>' + T(c.reponse) + '</p>')
      );
    }
    const E = etatDe(x);
    if (E) return E.k === 'lu' || E.k === 'long' ? cadre('attente', 'Claude écrit', '<i class="co-fen"><b></b><b></b><b></b></i>') : '';
    if (x.depense)
      return cadre(
        'libre',
        'Une dépense ?',
        '<div class="d-boutons">' + bt('co-noter', 'La noter', 1) + bt('co-relire', 'Envoyer à Claude') + '</div>'
      );
    if (x.doute)
      return cadre('libre', 'Claude peut trancher', '<div class="d-boutons">' + bt('co-relire', 'Demander à Claude', 1) + '</div>');
    if (!(S.vif && S.vif.id === x.id)) return ''; // une question déjà passée garde sa réponse, pas toute la machinerie
    return cadre(
      'sur',
      (ESTIME.test((x.rep && x.rep.phrase) || '') ? 'Estimation' : 'Calcul exact') +
        (x.rep && x.rep.n > 1 ? ' sur ' + B().plural(x.rep.n, 'opération') : ''),
      '<div class="d-boutons">' + bt('co-relire', "Avoir l'avis de Claude") + '</div>'
    );
  }
  const echange = (x) => {
    if (x.msg) return NEO.discussion.bulle(x.msg);
    const c = x.claude,
      vif = S.vif && S.vif.id === x.id && S.vif.r ? S.vif : null,
      un = x.rep || x.doute || vif ? vitesse1(x, vif) : '',
      deux = vitesse2(x),
      E = etatDe(x),
      dit = E && E.k !== 'rep' ? E.t : '',
      suite = c && c.reponse && c.verdict === 'corrige' ? deux + un : un + deux;
    return (
      '<article class="co-e" data-id="' +
      e(x.id) +
      '"><div class="co-moi">' +
      (NEO.discussion ? NEO.discussion.pieces(x) : '') +
      (x.q ? '<p>' + T(x.q).replace(/\n/g, '<br>') + '</p>' : '') +
      '<small>' +
      heureDe(x.at) +
      '</small></div>' +
      (dit ? '<p class="co-etat ' + E.k + '" role="status">' + e(dit) + '</p>' : '') +
      (suite ? '<div class="co-r">' + suite + '</div>' : '') +
      '</article>'
    );
  };
  /* le fil ne se redessine jamais en entier : seul ce qui a changé est remplacé, le reste ne bouge pas d'un point */
  function accorder(z, L) {
    const la = new Map();
    [...z.children].forEach((n) => la.set(n.dataset.k, n));
    let av = null;
    L.forEach(([k, h]) => {
      let n = la.get(k);
      la.delete(k);
      if (!n || n._h !== h) {
        const d = document.createElement('div');
        d.innerHTML = h;
        const m = d.firstElementChild;
        m.dataset.k = k;
        m._h = h;
        if (n) n.replaceWith(m);
        else if (z._pret) m.classList.add('vient');
        n = m;
      }
      const place = av ? av.nextElementSibling : z.firstElementChild;
      if (n !== place) z.insertBefore(n, place);
      av = n;
    });
    la.forEach((n) => n.remove());
    z._pret = true;
  }
  const colle = (z) => z.scrollHeight - z.scrollTop - z.clientHeight < 80;
  // la place d'un message dans le fil. offsetTop ignore l'animation d'arrivée, qui décale la bulle un instant
  const hautDans = (n, z) => {
    let y = 0;
    for (; n && n !== z && z.contains(n); n = n.offsetParent) y += n.offsetTop;
    return n === z ? y : y - z.offsetTop;
  };
  function dessiner(vers) {
    if (NEO.discussion) NEO.discussion.maj();
    const z = $('co-fil');
    if (!z) return;
    const L = fil(),
      vues = L.slice(-S.nb),
      cache = L.length - vues.length,
      bas = !z._pret || colle(z),
      reste = z.scrollHeight - z.scrollTop,
      H = [];
    if (!S.vus)
      S.vus = new Set(L.filter((x) => x.claude && x.claude.reponse && Date.now() - tps(x.claude.repondu_le) > 3 * 36e5).map((x) => x.id));
    if (cache > 0)
      H.push([
        'avant',
        '<button type="button" class="n-lien co-avant" data-act="co-avant">Voir ' +
          (cache > 1 ? 'les ' + cache + " messages d'avant" : "le message d'avant") +
          '</button>'
      ]);
    else H.push(['debut', NEO.discussion ? NEO.discussion.debut(L) : '<p></p>']);
    let jour = '',
      neuve = null;
    vues.forEach((x) => {
      const j = jourDe(x.at);
      if (j !== jour) H.push(['j-' + j, '<p class="co-jour"><span>' + e(jourDit(j)) + '</span></p>']);
      jour = j;
      H.push([x.id, echange(x)]);
      if (x.claude && x.claude.reponse && !S.vus.has(x.id)) {
        neuve = x.id;
        S.vus.add(x.id);
      }
    });
    (S.lit || []).forEach((x, i, F) => {
      const fin = i === F.length - 1;
      H.push([
        fin ? 'lit' : 'lit-' + i,
        '<article class="co-e"><div class="co-moi"><p>' +
          T(x.q).replace(/\n/g, '<br>') +
          '</p><small>' +
          heureDe(x.at) +
          '</small></div>' +
          (fin ? '<p class="co-etat" role="status">Je te lis…</p>' : '') +
          '</article>'
      ]);
    });
    accorder(z, H);
    if (S.avant) {
      z.scrollTop = z.scrollHeight - reste; // les messages plus anciens arrivent au-dessus : ce que tu lis ne bouge pas
      S.avant = false;
    } else if (vers || bas) {
      if (vers) S.suit = Date.now() + 2500; // une photo qui s'ouvre juste après ne te laisse pas au milieu du fil
      // une réponse plus haute que l'écran se lit depuis ta question, pas depuis sa dernière ligne
      const n = z.querySelector('[data-k="' + (vers || neuve) + '"]' + (vers ? '' : ' .co-v2')),
        fin = z.scrollHeight - z.clientHeight,
        but = n ? Math.min(fin, hautDans(n, z) - (vers ? 12 : 70)) : fin;
      if (vers || neuve) z.scrollTo({top: but, behavior: NEO.reduit ? 'auto' : 'smooth'});
      else z.scrollTop = fin;
    }
    if (NEO.discussion) NEO.discussion.apresFil(L);
  }
  const IDEES = () => {
    const M = NEO.M,
      L = [
        'Pourquoi je suis souvent à découvert ?',
        "Combien par jour jusqu'à la paye ?",
        'Combien en essence cette année ?',
        "Est-ce que je dois changer d'assurance ?",
        'Quoi de neuf dehors ?'
      ];
    return M.fdm.reste < 0 ? ["Comment tenir jusqu'à la paye ?"].concat(L) : L;
  };
  // ce que Claude t'apprend sur tes propres mots, une seule fois par réponse
  function lecons() {
    const R = REG(),
      Q = (NEO.M && NEO.M.D.questions) || [];
    if (!R) return;
    const M0 = R.get('mots', {}),
      M1 = Object.assign({}, M0),
      cats = NEO.base(NEO.M).cats,
      vus = R.get('mots_vus', []);
    let ch = false;
    Q.forEach((q) => {
      if (!Array.isArray(q.apprend) || vus.includes(q.id)) return;
      q.apprend.slice(0, 3).forEach((a) => {
        const m = NEO.plat(a && a.mot);
        if (m && m.length > 1 && cats[a.sens] && !M1[m]) {
          M1[m] = a.sens;
          ch = true;
        }
      });
      vus.push(q.id);
    });
    if (ch) {
      R.set('mots_vus', vus.slice(-60));
      R.set('mots', M1);
    }
  }
  NEO.apres.push(() => {
    try {
      lecons();
    } catch (x) {
      console.error('leçons', x);
    }
    dessiner();
  });
  setInterval(() => {
    if ($('co-fil') && !document.hidden && fil().some((x) => x.envoi && !(x.claude && x.claude.reponse))) dessiner();
  }, 2e4);

  NEO.conversation = {
    poser,
    doute,
    relire,
    confier,
    fil,
    apprendre,
    resume,
    etat: S,
    pourQui,
    estQuestion,
    lesDeux,
    etatDe,
    heure,
    heureDe,
    idees: IDEES,
    dessiner,
    colle,
    ouvrir: (q) => NEO.discussion.ouvrir({q})
  };
  Object.assign(NEO.ACTES, {
    'co-idee': (b) => poser(b.textContent, null),
    'co-suite': (b) => {
      const v = S.vif,
        s = v && v.r && v.r.suites[+b.dataset.k];
      if (!s) return;
      const r = C().repondre(s[1]);
      if (!r) return;
      if (r.ecran) {
        ouvrirEcran(r.ecran);
        return;
      }
      const x = {
        id: 'c' + Date.now().toString(36),
        q: s[0],
        at: new Date().toISOString(),
        rep: Object.assign(resume(s[0], r), {ms: Math.max(1, Math.round(r.ms || 1))})
      };
      S.vif = {id: x.id, r};
      S.cadre = r.cadre;
      garder(x);
      dessiner(x.id);
    },
    'co-act': () => {
      const r = S.vif && S.vif.r;
      if (!r || !r.act) return;
      const z = document.createElement('div');
      z.innerHTML = '<button type="button" ' + (r.act[2] || '') + '></button>';
      NEO.discussion.ecarter(() => NEO.ACTES[r.act[1]](z.firstChild));
    },
    'co-detail': (b) => {
      const id = b.dataset.id || (S.vif && S.vif.id), // « Voir les 4 autres » : toujours sous la réponse en cours
        x = gardes().find((y) => y.id === id),
        v = S.vif && S.vif.id === id ? S.vif.r : null;
      NEO.discussion.ecarter(() => (v ? NEO.demander(x ? x.q : '', v.cadre) : x && NEO.demander(x.q)));
    },
    'co-op': (b) => NEO.discussion.ecarter(() => NEO.ACTES.op(b)),
    'co-due': (b) => NEO.discussion.ecarter(() => NEO.ACTES.due(b)),
    'co-refaire': (b) => {
      const x = gardes().find((y) => y.id === b.dataset.id) || fil().find((y) => y.id === b.dataset.id);
      if (x) poser(x.q, null);
    },
    'co-relire': (b) => relire(b.dataset.id),
    'co-mot': (b) => apprendre(b.dataset.m, b.dataset.s, b.dataset.id),
    'co-postes': (b) => {
      S.sens = b.dataset.id;
      dessiner();
    },
    'co-avant': () => {
      S.nb += 20;
      S.avant = true;
      dessiner();
    },
    'co-noter': (b) => {
      const x = gardes().find((y) => y.id === b.dataset.id);
      if (x) NEO.discussion.ecarter(() => NEO.phrase.ouvrir(x.q));
    },
    'co-tout': (b) => {
      const v = NEO.ls('conv-tout') === 1 ? 0 : 1;
      NEO.ls('conv-tout', v);
      b.setAttribute('aria-checked', String(v === 1));
    },
    conversation: (b) => NEO.conversation.ouvrir(b.dataset.q)
  });
})();
