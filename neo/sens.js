'use strict';
/* Une question dite autrement. Les règles de neo/cerveau.js lisent les tournures prévues ; ici, on s'occupe des autres.
   1. La question est réduite : tes noms, tes dates et tes montants deviennent X, P, V, D et N. Il ne reste que la façon de demander.
   2. moteur/sens.js la compare à des milliers de façons de demander (moteur/exemples.js), rangées par sorte. Il apprend ici, sur ton
      appareil, pendant que personne ne touche la page ; rien n'est envoyé.
   3. Les règles et les exemples sont d'accord : la réponse part. Les exemples seuls sont sûrs : la réponse part, avec « J'ai lu : … ».
      Personne n'est sûr : la page propose trois questions au plus, avec leur réponse courte. Se tromper en silence, jamais. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    S = window.SENS;
  if (!NEO || !C || !S) return;
  const B = () => window.BUDGET,
    M = () => NEO.M,
    e = (s) => B().esc(s),
    plat = (s) => NEO.plat(s).trim(),
    nu = (h) =>
      String(h || '')
        .replace(/<[^>]*>/g, '')
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .trim();
  const FICHIER = 'moteur/exemples.js',
    ATELIER = 'moteur/apprenti.js',
    REGLAGE = {tours: 6, pas: 0.1, marge: 0.2, mini: 2},
    ACCORD = 0.2, // sous cette chance, ce que les règles ont lu n'est plus cru sur parole
    SEUL = 0.3, // au-dessus, la sorte reconnue répond directement
    PROPOSE = 0.03, // une question proposée a au moins cette chance d'être la bonne
    EGALE = 0.07, // face à des mots jamais vus, toutes les chances sont petites : les règles gardent la main si rien ne les dépasse
    SEULE = 0.14, // une seule idée tient : elle répond, sans rien à toucher
    // un logement ne se propose que si la question en parle
    LOGE =
      / (?:loyers?|appart\w*|logements?|demenag\w*|louer|loue|location|studio|maison|habit\w*|coloc\w*|toit|vivre|vis|partir|quitter|chez (?:ma|mon|mes) \w+|autonome|independant\w*|bail|caution|garant|cles?|t[123]) /,
    HORS = {loyer: LOGE, demenager: LOGE, demenagercout: LOGE},
    // la sorte est sûre, mais il lui manque un nom ou une somme : la question la plus proche qui s'en passe
    SANS = {
      payebaisse: 'Pourquoi ma paye a baissé ?',
      moinscher: 'Où je peux dépenser moins ?',
      piste: "Comment gagner plus d'argent ?",
      envie: 'Combien il me reste avant ma paye ?',
      corriger: 'Comment faire corriger ma paye ?',
      loyer: 'Il me faut combien de côté pour déménager ?',
      ordre: "C'est quoi ma prochaine dette à rembourser ?",
      voyagebord: () => {
        const v = NEO.contrats && NEO.contrats.evenements()[0];
        return v ? "Combien d'argent de poche pour le voyage ?" : null;
      },
      objet: (k) => (k.un ? "C'est quoi " + k.nom + ' ?' : null)
    },
    SURE = 0.9, // au-dessus, la phrase entière est assez claire : pas besoin d'y chercher un morceau
    MIEUX = 0.2; // un morceau l'emporte s'il est plus clair que la phrase d'au moins autant

  /* ---------- 1. réduire ---------- */
  const PROCHES = /^(?:ma mere|maman|ma copine|mon copain|mon fils|ma fille|copine|mon pere|papa|ma soeur|mon frere)$/,
    LIEUX = /^(?:ville|zone)$/,
    POSTES =
      /^(?:Essence|Tabac|Courses|Restauration rapide|Santé|Frais bancaires|Retraits d'espèces|Téléphone et internet|Assurance auto)$/;
  function reduire(q) {
    const m = M(),
      b = B(),
      // tes mots à toi et le nom de ta banque : remplacés comme pour les règles, donc jamais dans les exemples
      s0 = C.tesMots(C.norm((NEO.familier && NEO.familier.propre(q)) || q)),
      T = new Set(),
      qui = [];
    let s = s0,
      P = [],
      F = [],
      E = [];
    const g = NEO.gains && NEO.gains.nommee ? NEO.gains.nommee(s) : null;
    try {
      const x = C.periodes(s, m, false),
        y = C.periodes(s, m, true);
      P = x.P;
      // « en février », « le 5 janvier » : celui d'avant ou celui d'après. Les deux lectures sont gardées
      F = y.P.length === P.length ? y.P : P;
      s = x.s;
      E = C.entites(s, m, false).E;
    } catch (x) {
      console.error('sens', x);
    }
    const proches = new Set(m.dettes.list.map((x) => plat(x.nom)).concat([b.PERSO.proche, b.PERSO.enfant].filter(Boolean).map(plat))),
      W = s.replace(/¤/g, ' ¤ ').trim().split(/\s+/),
      met = (mot, par) => {
        const L = mot.trim().split(' ');
        for (let i = 0; i + L.length <= W.length; i++)
          if (L.every((w, k) => W[i + k] === w)) {
            W.splice(i, L.length, par);
            return true;
          }
        return false;
      };
    // une piste connue (une banque, une prime) : son nom se dit en plusieurs mots
    if (g && /^(?:banque|epargne)/.test(plat(g.p.groupe || '')) && met(g.w, 'X')) T.add('banque');
    E = E.filter((x) => !(x.v || []).some((v) => /^(?:Salaire|Revenus)/.test(v)));
    E.slice()
      .sort((x, y) => (y.corrige || y.mot).length - (x.corrige || x.mot).length)
      .forEach((x) => {
        const mot = x.corrige || x.mot,
          pers = proches.has(x.mot) || (x.v || []).some((v) => proches.has(plat(v))) || PROCHES.test(x.mot);
        if (!met(mot, pers ? 'P' : LIEUX.test(x.t) ? 'V' : 'X')) return;
        if (pers) qui.push(x);
        if (pers || LIEUX.test(x.t)) return;
        const cat = (x.v || [])[0] || '';
        if (x.t === 'cat') T.add('poste');
        if (b.PROJETS.includes(cat)) T.add('projet');
        else if (x.abos || (NEO.contrats && NEO.contrats.nommes(' ' + mot + ' ').length)) T.add('contrat');
        else if (x.t === 'march') T.add('magasin');
        if (POSTES.test(cat)) T.add(plat(cat).split(' ')[0]);
      });
    // un contrat qui n'a encore rien prélevé : son nom n'est dans aucun paiement, il est dans tes sommes à payer
    if (NEO.contrats)
      W.forEach((w, i) => {
        if (w.length < 3 || !/^[a-z]+$/.test(w) || (window.COURANTS && window.COURANTS.has(w))) return;
        const k = NEO.contrats.nommes(' ' + w + ' ')[0];
        if (!k) return;
        W[i] = 'X';
        T.add('contrat');
        const x = E.length ? null : C.entites(' ' + plat(k.nom.replace(/\s*\(.*\)/, '')) + ' ', m, false).E[0];
        if (!x) return;
        E.push(Object.assign({}, x, {mot: w, corrige: null}));
        if (x.t === 'cat') T.add('poste');
      });
    const N = (s.match(/\b\d+(?:\.\d+)?\b/g) || []).map(Number),
      // le plus proche d'aujourd'hui des deux
      loin = (x) => Math.min(Math.abs(b.diffDays(m.today, x.a)), Math.abs(b.diffDays(m.today, x.b))),
      Z = P.map((x, i) => (F[i].a !== x.a && loin(F[i]) < loin(x) ? F[i] : x));
    connus(N, Z).forEach((t) => T.add(t));
    return {
      j: W.map((w) => (w === '¤' ? 'D' : /^\d+(?:\.\d+)?$/.test(w) ? 'N' : w)).filter(Boolean),
      d: Array.from(
        new Set(Z.map((x) => (x.a > m.today ? 'fut' : x.b < m.today ? 'pas' : 'cur') + (x.jour ? 'J' : x.an ? 'A' : x.mois ? 'M' : '')))
      ),
      t: Array.from(T),
      E,
      P,
      F,
      Z,
      N,
      qui,
      piste: g ? g.p : null,
      s0
    };
  }
  /* On écrit comme on parle : « j'ai vu que ma paye a baissé, je comprends pas pourquoi, est-ce que j'aurai le reste ? ». La question
     tient dans un morceau de la phrase ; le reste raconte. Chaque morceau qui demande quelque chose est lu à part. */
  const COUPE = /\s*(?:[?!;\n]+|[.,:](?=\s|$)|\s-\s)\s*/,
    // ce qui commence un autre morceau et n'en fait pas partie
    LIENS =
      /\s(?:(?:et |mais |alors |donc )?(?:parce que|parceque|pcq|sachant que|alors que|vu que|puisque|sauf que|du coup|mais|car|donc|sinon|je crois que|je pense que|je me dis que|je me dis peut etre que|je comprends? pas|j ai vu que|j ai l impression que|j ai entendu que|je vois que|(?:je voudrais|j aimerais|je veux|je voulais) savoir|(?:tu|vous) (?:peux|pourrais|peut) me dire|(?:est ce que )?tu (?:penses|crois) que|je me demand(?:e|ais)|j me demand(?:e|ais)|dis moi|dit moi)(?: si)?)(?=\s)/g,
    // « dis-moi si… », « je me demandais… » : ce qui suit est la question
    ANNONCE = /(?:savoir|me dire|penses que|crois que|demande|demandais|di[st] moi)(?: si)?$/,
    // ce qui commence un autre morceau et en fait partie
    DEBUTS =
      /\s(?=(?:et |ou |alors )?(?:est ce que|est ce qu |c est quoi |je fais comment|comment je fais)|(?:et|ou) (?:pourquoi|combien|quand|comment) )/g,
    DEMANDE =
      /^(?:et |ou |alors |donc |la )*(?:est ce|c est (?:quoi|quand|combien|qui|ou|bon|normal)|combien|quand|pourquoi|comment|quel|quelle|quels|quelles|ouu?|qui|que|qu|quoi|a (?:quoi|quel|quelle|qui|partir)|de (?:quoi|combien|quel)|dans (?:quoi|combien|quel)|si|je peux|on peut|tu peux|y a|il y a|j ai (?:droit|le droit|assez|encore)|il me (?:reste|faut)|jusqu a quand|depuis quand)\b|\b(?:combien|comment|pourquoi|quoi|quand|ou pas)$/;
  // un morceau qui renvoie au reste de la phrase
  const RENVOI =
    /^(?=(?:\S+ ){0,6}\S+$).*\b(?:ca|cela|l|le|la|les|en)\b(?! (?:mois|semaine|annee|prochaine?|derniere?|maintenant|plus|week)\b)|^(?:est ce que |et |ou )?(?:c est|ce serait|c etait) (?:pas )?(?:normal|vrai|possible|jouable|bon|grave|bien|faisable|mal|raisonnable|une bonne idee)(?: ou (?:pas|non))?$|^(?:est ce que )?j (?:aurai|aurais|ai) (?:assez|de quoi)$/;
  const nettoie = (s) =>
    String(s)
      .toLowerCase()
      .replace(/où/g, 'ouu')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/€/g, ' euros ')
      .replace(/[^a-z0-9.+%]+/g, ' ')
      .trim();
  function morceaux(q) {
    const L = [],
      POSEES = new Set();
    String(q)
      .replace(/(\d),(\d)/g, '$1.$2')
      .split(COUPE)
      .forEach((x) => {
        const s = nettoie(x);
        if (!s) return;
        (' ' + s)
          .replace(LIENS, (m) => (ANNONCE.test(m) ? '|?' : '|'))
          .split('|')
          .forEach((y0) => {
            const y = y0.replace(/^\?/, '');
            if (y !== y0) POSEES.add(y.trim());
            const D = (' ' + y.trim())
              .split(DEBUTS)
              .map((z) => z.trim())
              .filter(Boolean);
            // « si je paye, est-ce que… ? » : la condition reste avec sa question
            D.forEach((z, k) => {
              if (k && /^(?:et )?(?:si|quand|avec|apres|pour|une fois)\b/.test(D[k - 1])) L[L.length - 1] += ' ' + z;
              else L.push(z);
              D[k] = L[L.length - 1];
            });
          });
      });
    const U = Array.from(new Set(L)).filter((x) => x.split(' ').length > 1);
    return U.length > 1 || (U.length && U[0].split(' ').length < nettoie(q).split(' ').length - 1)
      ? U.map((t) => ({t, q: DEMANDE.test(t) || POSEES.has(t)}))
      : [];
  }
  /* « 75 » n'est pas n'importe quel nombre, ni « le 14 mars » n'importe quel jour : ta paye, une retenue, un abonnement, une dette,
     ton solde, un départ. Seule leur sorte sert à lire la question ; le montant lui-même ne quitte pas la page. */
  let reperes = null;
  function repere() {
    const b = B(),
      m = M(),
      T = NEO.T;
    if (reperes && reperes.m === m && reperes.T === T) return reperes;
    const L = [],
      J = [],
      met = (t, v) => v && L.push([t, Math.abs(v)]),
      F = (m.profil || {}).fiches || [],
      vieux = b.addDays(m.today, -100),
      carte = (m.profil || {}).carte_resto || {};
    met('solde', m.solde);
    if (m.fdm) {
      met('reste', m.fdm.reste);
      met('jour', m.fdm.parJour);
    }
    const O = m.D.transactions.concat(m.D.historique || []).filter((o) => o.date > vieux);
    O.forEach((o) => {
      if (b.estPaye(o)) met('paye', o.montant);
      else if (o.categorie === 'Frais bancaires') met('frais', o.montant);
      else if (o.montant < 0) met('achat', o.montant);
      else met('recu', o.montant);
    });
    [0, 1, 2].forEach((k) => met('paye', m.salaireMois(k ? (k > 1 ? b.nextM(b.nextM(m.payMois)) : b.nextM(m.payMois)) : m.payMois)));
    F.forEach((f) => {
      ['base', 'brut', 'net'].forEach((k) => met('paye', f[k]));
      met('retenue', f.cotisations);
      (f.lignes || []).forEach((l) => {
        met('retenue', l.v);
        if (l.t === 'absence') for (let d = l.du; d <= l.au; d = b.addDays(d, 1)) J.push(['absence', d]);
      });
    });
    (carte.verse || []).forEach((v) => {
      met('titres', v.total);
      met('titres', v.total - v.retenue);
    });
    m.dettes.list.forEach((d) => {
      met('dette', d.reste);
      (d.prochaines || []).slice(0, 4).forEach((x) => {
        met('dette', x.montant);
        J.push(['dette', x.date]);
      });
    });
    met('dette', m.dettes.reste);
    if (NEO.contrats) {
      NEO.contrats.liste().forEach((c) => met('contrat', c.montant));
      NEO.contrats.evenements().forEach((x) => J.push(['depart', x.date]));
    }
    if (T)
      for (let i = T.auj + 1; i < Math.min(T.N, T.auj + 62); i++)
        (T.obl[i] || []).forEach((o) => {
          if (o.type === 'dette' || o.type === 'paye') return;
          met('contrat', o.montant);
          J.push(['echeance', T.date(i)]);
        });
    if (m.payDate) J.push(['paye', m.payDate]);
    return (reperes = {m, T, L, J});
  }
  function connus(N, P) {
    const R = repere(),
      T = new Set(),
      ordre = ['solde', 'reste', 'jour', 'paye', 'retenue', 'titres', 'dette', 'contrat', 'frais', 'recu', 'achat'];
    N.forEach((n) => {
      if (n < 2 || (n % 10 === 0 && n < 1000) || (n < 10 && n % 1 === 0)) return; // un compte rond peut être n'importe quoi
      const S = new Set(R.L.filter((x) => Math.abs(x[1] - n) < (n % 1 ? 0.02 : 1)).map((x) => x[0]));
      ordre
        .filter((t) => S.has(t))
        .slice(0, 2)
        .forEach((t) => T.add('mt_' + t));
    });
    P.filter((p) => p.jour).forEach((p) => R.J.filter((x) => x[1].slice(5) === p.a.slice(5)).forEach((x) => T.add('dt_' + x[0])));
    return T;
  }

  /* ---------- 2. dire la question simplement : une phrase par sorte, avec tes noms, tes dates et tes montants ---------- */
  const ARTICLES = {
    Tabac: 'le tabac',
    Essence: "l'essence",
    Courses: 'les courses',
    Transports: 'les transports',
    'Restauration rapide': 'le fast-food',
    'Sorties et loisirs': 'les sorties',
    'Jeux vidéo': 'les jeux vidéo',
    Santé: 'la santé',
    'Shopping et équipement': 'le shopping',
    'Coiffeur et vêtements': 'les vêtements',
    'Entretien voiture': "l'entretien de la voiture",
    'Assurance auto': "l'assurance auto",
    'Frais bancaires': 'les frais bancaires',
    "Retraits d'espèces": 'les retraits',
    Cadeaux: 'les cadeaux',
    Voyages: 'les voyages'
  };
  function mots(x) {
    const b = B(),
      m = M(),
      autres = x.E.filter((y) => !x.qui.includes(y)),
      nomme = autres.filter((y) => !LIEUX.test(y.t) && y.t !== 'grp'),
      un = nomme[0],
      ct = un && NEO.contrats ? NEO.contrats.nommes(' ' + (un.corrige || un.mot) + ' ') : [],
      nomDe = (y) => {
        if (y.abos) return 'mes abonnements';
        if (y.voiture) return 'ma voiture';
        const n = nu(C.nomEnt(y));
        return y.t === 'cat' ? ARTICLES[y.v[0]] || n : n;
      },
      ou = (L) =>
        L.length
          ? ' ' +
            nu(C.sujet({m: 'depense', ents: L, mots: [], per: [], sauf: null, min: null, max: null, prix: null}))
              .replace(/\bton\b/g, 'mon')
              .replace(/\bta\b/g, 'ma')
              .replace(/\btes\b/g, 'mes')
              .replace(/ \([^)]*\)/g, '')
          : '',
      N = x.N.filter((n) => n > 0),
      proche = b.PERSO.proche ? plat(b.PERSO.proche) : '';
    const qui = x.qui.map((y) => {
      const n = nu(C.nomEnt(y));
      return PROCHES.test(y.mot) && /^(?:ma|mon) /.test(y.mot)
        ? y.mot.replace('mere', 'mère').replace('pere', 'père').replace('soeur', 'sœur').replace('frere', 'frère')
        : plat(n) === proche || plat(y.mot) === proche
          ? 'ma mère'
          : n;
    })[0];
    return Object.assign(quand(x.Z), {
      x,
      un,
      deux: nomme[1],
      ou: ou(autres.slice(0, 3)),
      ouDe: (y) => ou([y]).trim(),
      nom: un ? nomDe(un) : null,
      nomDe,
      contrat: ct.length ? nu(nomDe(un)) : null,
      qui: qui || null,
      ville: (autres.find((y) => LIEUX.test(y.t)) || null) && ou(autres.filter((y) => LIEUX.test(y.t)).slice(0, 1)).trim(),
      n: N.length ? (N[0] % 1 ? b.eur(N[0]) : b.eur0(N[0])).replace(/\s?€$/, '') : null,
      n0: N[0],
      piste: x.piste
    });
  }
  // la date de la question, celle d'avant (`P`), d'après (`F`) ou la plus proche (`Z`)
  function quand(L) {
    const m = M(),
      p = L.find((y) => !y.tout) || null;
    return {p, quand: p ? ' ' + p.nom : '', passe: p ? p.a <= m.today : false, futur: p ? p.b > m.today : false};
  }
  // « en janvier » : celui qui vient pour ce qui doit tomber, celui d'avant pour ce qui est passé
  const APRES = new Set(
      (
        'reste veille souszero plusbasfutur finsmois finmois payequand payecombien payehausse prochain prochainx ordre payer acheter envie ' +
        'quandacheter envoyer tenir tenircomment manque viser atteindre demenager loyer limites sanspaye sirecu siplus vivreavec rappel ' +
        'voyagequand voyagebord plusvite decaler mission trouver capacite tenable'
      ).split(' ')
    ),
    AVANT = new Set(
      (
        'depense dernier jour ceci nombre gros bilan recu recude virement envoye payes passe sans pourquoimois pourquoisolde recordmois ' +
        'decouvertpasse plusbaspasse plushautpasse avantapres sejour enveloppes tarifposte'
      ).split(' ')
    );
  // « en novembre 2026 » devient « fin novembre 2026 », le reste ne change pas
  const alaFin = (k) => (k.p && (k.p.mois || k.p.an) && !k.p.jour ? ' fin ' + k.p.nom.replace(/^en /, '') : k.quand);
  // « de le tabac » n'existe pas : du tabac, des courses
  const de = (x) =>
    /^le /.test(x) ? 'du ' + x.slice(3) : /^les /.test(x) ? 'des ' + x.slice(4) : /^[aeiouyhéè]/i.test(x) ? "d'" + x : 'de ' + x;
  const si = (t, f) => (k) => (t(k) ? f(k) : null),
    nom = (f) => si((k) => k.nom, f),
    contrat = (f) =>
      si(
        (k) => k.contrat,
        (k) => f(k.contrat, k)
      ),
    qui = (f) => si((k) => k.qui, f),
    n = (f) => si((k) => k.n, f),
    date = (f) => si((k) => k.p, f);
  // « c'est normal que j'aie moins ? » : de la paye seulement si la phrase en parle
  const DE_PAYE =
      / (?:payee?s?|paie|payes|payer|salaires?|touche|toucher|gagne|gagner|recu|recois|verse|versent|patron|employeur|boite|boulot|taf|travail|travaille|bosse|heures?|smic|fiche|bulletin|net|brut|augmentation|rh|apprentissage|apprenti|contrat|remunere\w*|remuneration|master|licence|annee) /,
    dePaye = (t) =>
      si(
        (k) => DE_PAYE.test(k.x.s0 || ''),
        () => t
      );
  /* sorte : [la question dite simplement, les réponses qui lui conviennent]. Une fonction qui rend `null` : il manque un nom, une date
     ou un montant, la sorte ne se propose pas. */
  // « 30 € par semaine » ne devient jamais « par mois »
  const parDite = (k, d) => {
    const m = / (?:par|chaque|tous les|toutes les) (jour|semaine|mois|an)(?:nee)?s? /.exec(' ' + String(k.x.s0 || '').trim() + ' ');
    return ' € par ' + (m ? m[1] : d);
  };
  const SORTES = {
    solde: ["Combien j'ai sur mon compte ?", 'solde'],
    reste: ['Combien il me reste avant ma paye ?', 'reste'],
    limite: ['Pourquoi ce chiffre par jour ?', 'limite'],
    veille: ['Combien il me restera la veille de ma paye ?', 'allure'],
    soldedate: [
      date((k) => (k.p.b < M().today ? "Combien j'avais" + alaFin(k) + ' ?' : "Combien j'aurai" + alaFin(k) + ' ?')),
      'solde,allure'
    ],
    finmois: ["Combien j'aurai à la fin du mois ?", 'solde'],
    souszero: ['Quand est-ce que je passe sous zéro ?', 'souszero'],
    decouvertpasse: ["Combien de fois j'ai été à découvert ?", 'decouvert'],
    plusbaspasse: ["Mon solde le plus bas, c'était quand ?", 'extreme'],
    plushautpasse: ["Mon solde le plus haut, c'était quand ?", 'extreme'],
    plusbasfutur: ['Quel sera mon solde le plus bas ?', 'plusbas'],
    finsmois: ['Mes prochaines fins de mois', 'finsmois'],
    depense: [(k) => (k.futur && !k.passe ? null : "Combien j'ai dépensé" + k.ou + k.quand + ' ?'), 'depense'],
    dernier: [(k) => (k.un ? "C'est quand ma dernière dépense" + k.ou + ' ?' : "C'est quoi ma dernière dépense ?"), 'dernier'],
    jour: [(k) => (k.p && k.passe && !k.p.mois ? "Qu'est-ce qui est passé" + k.quand + ' ?' : null), 'jour,bilan,depense'],
    ceci: [n((k) => "C'est quoi ce paiement de " + k.n + ' € ?'), 'ceci'],
    pasencore: ["Pourquoi mon paiement n'est pas encore là ?", 'pasencore,fiab'],
    moyenne: [(k) => 'Combien je dépense' + k.ou + ' par mois ?', 'moyenne,sejour'],
    frequence: [(k) => (k.un && !k.contrat ? 'Combien de fois par mois' + k.ou + ' ?' : null), 'moyenne,nombre'],
    nombre: [(k) => "Combien de fois j'ai payé" + k.ou + (k.passe ? k.quand : '') + ' ?', 'nombre'],
    habituel: [nom((k) => 'Combien je paye' + k.ou + " d'habitude ?"), 'tarif,moyenne'],
    prixinconnu: [null, 'tarif'],
    gros: [(k) => "C'est quoi mes plus gros achats" + k.ou + (k.passe ? k.quand : '') + ' ?', 'gros'],
    top: ["Qu'est-ce qui me coûte le plus ?", 'top'],
    lieu: ['Où je vais le plus souvent ?', 'lieu,top'],
    part: [nom((k) => 'Quelle part de mes dépenses part' + k.ou + ' ?'), 'part'],
    comparer: [(k) => 'Je dépense plus' + k.ou + " qu'avant ?", 'comparer,normal,evolution'],
    duel: [
      si(
        (k) => k.un && k.deux,
        (k) => 'Je dépense plus ' + k.ouDe(k.un) + ' ou ' + k.ouDe(k.deux) + ' ?'
      ),
      'comparer'
    ],
    trop: [(k) => 'Je dépense trop' + k.ou + ' ?', 'normal,moins'],
    // un jour, une fête, une année : cette question-là ne les explique pas
    pourquoimois: [
      (k) =>
        k.p && !(k.passe && k.p.mois && !k.p.an)
          ? null
          : 'Pourquoi ' + (k.p ? k.p.nom.replace(/^en /, '') : 'ce mois-ci') + " m'a coûté si cher ?",
      'pourquoi,normal'
    ],
    pourquoisolde: ['Pourquoi mon solde a baissé ?', 'baissesolde'],
    bilan: [
      (k) =>
        'Fais-moi le bilan ' +
        (k.p && k.passe && (k.p.mois || k.p.an) ? k.p.nom.replace(/^en (?=[aeiou])/, "d'").replace(/^en /, 'de ') : 'du mois'),
      'bilan'
    ],
    recordmois: ["C'est quoi mon mois le plus cher ?", 'record'],
    recordjour: ["C'est quoi mon jour le plus cher ?", 'record'],
    joursemaine: ['Quel jour de la semaine je dépense le plus ?', 'top,heure'],
    sans: [(k) => 'Combien de jours sans dépenser' + (k.passe ? k.quand : ' ce mois-ci') + ' ?', 'sans'],
    louche: ['Il y a un paiement bizarre ?', 'louche'],
    neuf: ['Quoi de neuf sur mon compte ?', 'neuf'],
    avantapres: [
      (k) => "Qu'est-ce qui a changé" + (k.p && k.passe && k.p.mois ? ' depuis ' + k.p.nom.replace(/^en /, '') : '') + ' ?',
      'avantapres'
    ],
    vigie: ["Qu'est-ce que tu as vu d'important ?", 'vigie'],
    recu: [(k) => "Combien j'ai reçu" + (k.passe ? k.quand : '') + ' ?', 'recu'],
    recude: [qui((k) => "Combien j'ai reçu de " + k.qui + (k.passe ? k.quand : '') + ' ?'), 'recu'],
    virement: ["J'ai reçu un virement ?", 'vire,recu'],
    envoye: [qui((k) => "Combien j'ai envoyé à " + k.qui + (k.passe ? k.quand : '') + ' ?'), 'depense'],
    payequand: ["C'est quand ma prochaine paye ?", 'paye'],
    payecombien: ['Combien va faire ma prochaine paye ?', 'paye'],
    payela: ['Ma paye est arrivée ?', 'paye'],
    payes: ['Mes dernières payes', 'evolution,recu'],
    // « c'est normal que j'aie moins ? » : de la paye seulement si la phrase en parle
    payebaisse: [dePaye('Pourquoi ma paye a baissé ?'), 'fiche'],
    payehausse: [dePaye('Ma paye va augmenter quand ?'), 'normal,bienpaye'],
    brut: ["C'est quoi mon salaire brut ?", 'fiche,bienpaye'],
    retenues: ["Qu'est-ce qu'on me retire sur ma paye ?", 'fiche'],
    bienpaye: [dePaye('Je suis bien payé ?'), 'bienpaye'],
    rappelsalaire: [dePaye('On me doit un rappel de salaire ?'), 'bienpaye'],
    corriger: [dePaye('Comment faire corriger ma paye ?'), 'bienpaye'],
    master: ['Combien je gagnerai en master ?', 'bienpaye'],
    embauche: ['Quand je serai embauché, je gagnerai combien ?', 'contrat'],
    contratfin: ['Quand je finis mon contrat ?', 'contrat'],
    acompte: ['Je peux demander un acompte ?', 'fiche'],
    conges: ['Combien de jours de congé il me reste ?', 'fiche'],
    absence: ["Combien de jours d'absence on m'a retirés ?", 'fiche'],
    maladie: ['Si je suis en arrêt maladie, je perds combien ?', 'suppose'],
    cartesolde: ['Combien il y a sur ma carte resto ?', 'fiche'],
    carteou: ['Où je peux utiliser ma carte resto ?', 'fiche'],
    mutuelle: ["J'ai une mutuelle ?", 'fiche'],
    prochain: [(k) => "Qu'est-ce qui doit partir" + (k.p && k.futur ? k.quand : ' avant ma paye') + ' ?', 'prochain'],
    prochainx: [contrat((x) => "C'est quand le prochain prélèvement " + x + ' ?'), 'prochain,contrats'],
    passe: [
      si(
        (k) => k.un,
        (k) =>
          k.x.t.includes('projet')
            ? k.nom + " : c'est déjà payé ?"
            : (k.contrat || k.nom) + ", est-ce que c'est déjà passé" + (k.passe && k.p.mois ? k.quand : ' ce mois-ci') + ' ?'
      ),
      'passe,suppose'
    ],
    ordre: [contrat((x) => x + ' passe avant ou après ma paye ?'), 'ordre'],
    abos: ["C'est quoi mes abonnements ?", 'abos'],
    couper: ['Quels abonnements je peux résilier ?', 'moins'],
    contratprix: [contrat((x) => 'Combien me coûte ' + x + ' par mois ?'), 'contrats,moyenne'],
    engage: [contrat((x) => "Je suis engagé jusqu'à quand chez " + x + ' ?'), 'contrats'],
    contrattarif: [
      si(
        (k) => k.contrat || (k.un && /^(?:Essence|Courses)$/.test(k.un.v[0])),
        (k) => 'Le prix ' + de(k.contrat || k.nom) + ' a augmenté ?'
      ),
      'contrats,normal,mesure,perso'
    ],
    tropcher: [nom((k) => (k.contrat ? k.contrat + ", c'est trop cher ?" : 'Je dépense trop' + k.ou + ' ?')), 'contrats,normal'],
    moinscher: [contrat((x) => 'Comment payer moins cher ' + x + ' ?'), 'gagner,piste,moins,contrats'],
    dettes: ['Combien je dois en tout ?', 'dettes'],
    dettesp: [qui((k) => 'Combien je dois à ' + k.qui + ' ?'), 'dettes'],
    dettesquand: [qui((k) => "Quand je dois rendre l'argent à " + k.qui + ' ?'), 'dettes,prochain'],
    dettesfin: [(k) => "Quand j'aurai fini de " + (k.qui ? 'rembourser ' + k.qui : 'tout rembourser') + ' ?', 'dettes'],
    payer: [
      (k) => (k.qui ? 'Je pourrai rembourser ' + k.qui + ' à temps ?' : k.contrat ? 'Je pourrai payer ' + k.contrat + ' ?' : null),
      'payer'
    ],
    doit: ["Qui me doit de l'argent ?", 'doit'],
    acheter: [n((k) => "Je peux m'acheter un truc à " + k.n + ' €' + (k.p && k.futur ? k.quand : '') + ' ?'), 'acheter'],
    envie: [
      si(
        (k) => k.un && !k.contrat,
        (k) => 'Je peux me permettre ' + k.nom + ' ?'
      ),
      'envie'
    ],
    quandacheter: [n((k) => "Quand je pourrai m'acheter un truc à " + k.n + ' € ?'), 'acheter'],
    envoyer: [
      si(
        (k) => k.qui && k.n,
        (k) => 'Je peux envoyer ' + k.n + ' € à ' + k.qui + ' ?'
      ),
      'acheter'
    ],
    enveloppe: [
      si(
        (k) => k.un && k.un.t === 'cat',
        (k) => 'Combien il me reste ' + k.ouDe(k.un) + ' ce mois-ci ?'
      ),
      'enveloppe'
    ],
    enveloppes: ["Quelles enveloppes j'ai dépassées ?", 'enveloppe'],
    changerbudget: [
      (k) => 'Changer mon budget' + (k.un && k.un.t === 'cat' ? ' ' + k.nom.replace(/^(?:les |le |la |l')/, '') : ''),
      'changer'
    ],
    tenir: ["Je vais tenir jusqu'à la paye ?", 'tenir'],
    tenircomment: ["Comment tenir jusqu'à la paye ?", 'conseil,manque'],
    manque: ['Il me manque combien pour finir le mois ?', 'manque'],
    manquemois: ['Combien il me manque par mois ?', 'ecart'],
    reduire: ['De combien je dois réduire mes dépenses ?', 'ecart'],
    salairecible: ['Il me faudrait quel salaire ?', 'ecart'],
    vivre: ['Combien il me faut par mois pour vivre ?', 'vivre'],
    tenable: ['Combien je peux dépenser par mois ?', 'reste,vivre'],
    rythme: ["C'est quoi mon rythme ?", 'allure'],
    vivreavec: [
      n((k) => {
        const p = parDite(k, 'jour'),
          jours = /semaine/.test(p) ? 7 : /mois/.test(p) ? 30.4375 : 0;
        return 'Et si je vis avec ' + (jours ? B().eur(k.n0 / jours) : k.n + ' €') + " par jour, j'aurais combien à la fin du mois ?";
      }),
      'allure,suppose'
    ],
    sisans: [nom((k) => "Et si j'arrête " + (k.contrat || k.nom) + ' ?'), 'si'],
    simoins: [
      n(
        (k) => 'Et si je dépense ' + k.n + parDite(k, 'mois').replace(' € ', ' € de moins ') + (k.un && k.un.t === 'cat' ? k.ou : '') + ' ?'
      ),
      'si'
    ],
    siplus: [n((k) => 'Et si je gagne ' + k.n + parDite(k, 'mois').replace(' € ', ' € de plus ') + ' ?'), 'si'],
    sirecu: [n((k) => 'Et si je reçois ' + k.n + ' €' + (k.p && k.futur ? k.quand : '') + ' ?'), 'si'],
    sanspaye: ["Et si je n'ai pas ma paye ?", 'suppose'],
    pertetravail: ['Et si je perds mon travail ?', 'suppose,si'],
    demenager: ['Quand je peux déménager ?', 'suppose'],
    loyer: [n((k) => 'Je peux déménager avec ' + k.n + ' € de loyer ?'), 'suppose'],
    demenagercout: ['Il me faut combien de côté pour déménager ?', 'suppose'],
    repete: [n((k) => k.n + parDite(k, 'semaine') + ', ça fait combien par an ?'), 'repete'],
    cote: ["Combien j'ai mis de côté ?", 'cote,progres'],
    capacite: ['Combien je peux mettre de côté par mois ?', 'capacite'],
    viser: [n((k) => 'Combien je dois mettre de côté par mois pour avoir ' + k.n + ' €' + (k.p && k.futur ? k.quand : '') + ' ?'), 'viser'],
    atteindre: [n((k) => "Quand j'aurai " + k.n + ' € ?'), 'atteindre,viser'],
    progres: ["Est-ce que j'économise ?", 'progres'],
    riche: ['Quand je serai riche ?', 'riche'],
    mieux: ['Quand ça ira mieux ?', 'mieux'],
    gagner: ["Comment gagner plus d'argent ?", 'gagner'],
    touche: ["Combien j'ai déjà gagné avec tes pistes ?", 'touche'],
    mission: [(k) => "J'ai " + (k.n0 > 0 && k.n0 <= 240 ? k.n : '20') + ' minutes, je fais quoi ?', 'mission'],
    piste: [
      si(
        (k) => k.piste,
        (k) => k.piste.nom + ', ça vaut le coup ?'
      ),
      'piste'
    ],
    trouver: [n((k) => 'Trouve-moi ' + k.n + ' €'), 'trouver'],
    limites: ["C'est quoi les dates limites ?", 'limites'],
    droit: ["J'ai droit à quelles aides ?", 'savoir,gagner'],
    frais: ['Combien la banque me prend de frais ?', 'frais,depense'],
    fraiseviter: ['Comment éviter les frais bancaires ?', 'conseil,frais,piste,gagner,moins'],
    autorise: ["C'est quoi mon découvert autorisé ?", 'autorise'],
    refus: ['Mon paiement a été refusé', 'refus'],
    vol: ["On m'a volé ma carte", 'vol'],
    plafond: ['Combien je peux retirer au distributeur ?', 'refus'],
    essence: ["C'est combien le litre d'essence ?", 'mesure'],
    litres: [n((k) => k.n + " € d'essence, ça fait combien de litres ?"), 'mesure'],
    inflation: ['Les prix augmentent de combien ?', 'mesure,perso'],
    smic: ["C'est combien le SMIC ?", 'mesure,bienpaye'],
    livret: ["C'est quoi le taux du livret A ?", 'mesure'],
    nouvelles: ["C'est quoi les nouvelles qui me concernent ?", 'nouvelles'],
    noter: [
      si(
        (k) => k.n && k.un,
        (k) => "J'ai payé " + k.n + ' €' + k.ou
      ),
      'noter'
    ],
    rappel: [(k) => (k.contrat || k.un ? 'Rappelle-moi de payer ' + (k.contrat || k.nom) : null), 'rappel'],
    etat: ["J'en suis où ?", 'etat'],
    conseil: ['Je fais quoi maintenant ?', 'conseil'],
    moins: ['Où je peux dépenser moins ?', 'moins'],
    sejour: [
      si(
        (k) => k.ville,
        (k) => "Combien je dépensais quand j'habitais " + k.ville + ' ?'
      ),
      'sejour,moyenne'
    ],
    voyagequand: [
      si(
        (k) => k.x.t.includes('projet'),
        (k) => k.nom + ", c'est quand ?"
      ),
      'contrats'
    ],
    voyagebord: [
      si(
        (k) => k.x.t.includes('projet'),
        (k) => "Combien d'argent de poche pour " + k.nom + ' ?'
      ),
      'bord'
    ],
    prouver: ["D'où viennent ces chiffres ?", 'prouver,origine,fiab'],
    autrefois: [nom((k) => "Combien j'aurais économisé sans " + (k.contrat || k.nom) + ' ?'), 'autrefois'],
    plusvite: [qui((k) => 'Et si je rembourse ' + k.qui + ' plus vite ?'), 'plusvite,suppose'],
    decaler: [null, ''],
    epargne: [n((k) => 'Si je mets ' + k.n + parDite(k, 'mois').replace(' € ', ' € de côté ') + ', ça fait combien ?'), 'epargne,viser,si'],
    fait: [null, 'piste'],
    km: [n((k) => 'Combien de kilomètres je fais avec ' + k.n + ' € ?'), 'km'],
    gagne: ['Combien je gagne ?', 'gagne'],
    mot: [null, 'mot'],
    objet: [null, 'objet'],
    rendu: ["On m'a remboursé ?", 'rendu'],
    credit: ["J'ai un crédit ?", 'credit'],
    aide: ["Je n'arrive plus à payer", 'aidants'],
    tarifposte: [(k) => "Combien d'imprévus j'ai eus" + (k.passe ? k.quand : ' cette année') + ' ?', 'rare'],
    voir: ['Montre-moi mes dépenses', 'ouvrir,depense'],
    agent: [null, ''],
    social: [null, 'salut,merci,nul,perdu,qui,aide,faux']
  };
  const MODES = {},
    COUVERTS = new Set();
  Object.keys(SORTES).forEach((k) => {
    MODES[k] = SORTES[k][1].split(',').filter(Boolean);
    MODES[k].forEach((m) => COUVERTS.add(m));
  });
  function dite(id, k) {
    const f = (SORTES[id] || [])[0],
      // « j'avais » regarde derrière, « j'aurai » devant
      temps =
        id !== 'soldedate'
          ? ''
          : / (?:j avais|avait|il me restait|etait|j etais) /.test(k.x.s0 || '')
            ? 'P'
            : / (?:aurai|aura|serai|sera|restera|vais|va) /.test(k.x.s0 || '')
              ? 'F'
              : '',
      t =
        typeof f === 'function'
          ? f(Object.assign({}, k, quand(temps ? k.x[temps] : APRES.has(id) ? k.x.F : AVANT.has(id) ? k.x.P : k.x.Z)))
          : f;
    return t ? t.replace(/ {2,}/g, ' ').replace(/^./, (x) => x.toUpperCase()) : null;
  }

  /* ---------- 3. apprendre, une fois par version ---------- */
  let modele = null,
    cours = null, // l'apprentissage en cours, repris là où il en était
    atelier = null; // celui qui apprend à l'écart de la page
  /* Ce qui est appris se garde sur l'appareil : l'ouverture suivante sait lire tout de suite, sans refaire le calcul.
     La clé vient du contenu des fichiers : une autre version ne retrouve rien, apprend une fois, puis prend la place. Aucune donnée à toi là-dedans. */
  const RESERVE = 'neo-appris',
    cle = () =>
      Promise.all(
        [FICHIER, 'moteur/sens.js'].map((f) =>
          fetch(f)
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(f))))
            .then((b) => crypto.subtle.digest('SHA-256', b))
            .then((h) => Array.from(new Uint8Array(h, 0, 8), (o) => o.toString(16).padStart(2, '0')).join(''))
        )
      ).then((L) => 'appris/' + L.join('-') + '-' + Object.values(REGLAGE).join('-'));
  async function reprendre() {
    const K = await caches.open(RESERVE),
      r = await K.match(await cle());
    if (!r) return null;
    const b = await r.arrayBuffer(),
      n = new Uint32Array(b, 0, 1)[0],
      t = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))),
      a = 4 + n,
      z = a + 8 * t.poids;
    // écrit à moitié, ou d'une autre forme : il réapprend
    if (b.byteLength !== z + 2 * t.cl.length * t.nf || t.cles.length > t.nf) return null;
    return {
      cl: t.cl,
      nf: t.nf,
      e: t.e,
      n: t.n,
      connues: t.connues,
      num: new Map(t.cles.map((x, i) => [x, i])),
      poids: new Float64Array(b.slice(a, z)),
      M: new Int16Array(b.slice(z))
    };
  }
  async function ranger(m) {
    const poids = Float64Array.from(m.poids),
      tete = new TextEncoder().encode(
        JSON.stringify({
          cl: m.cl,
          nf: m.nf,
          e: m.e,
          n: m.n,
          connues: (window.EXEMPLES || {}).connues || '',
          poids: poids.length,
          cles: Array.from(m.num.keys())
        })
      ),
      ici = await cle(),
      K = await caches.open(RESERVE);
    await K.put(ici, new Response(new Blob([new Uint32Array([tete.length]), tete, poids, m.M])));
    await Promise.all((await K.keys()).filter((r) => !r.url.endsWith(ici)).map((r) => K.delete(r)));
  }
  let reprise = null;
  // ce que l'appareil avait gardé, lu une seule fois
  const gardee = () =>
    (reprise =
      reprise ||
      (window.SANSRESERVE || !window.caches || !window.crypto || !crypto.subtle
        ? Promise.resolve(null)
        : reprendre().catch(() => null)
      ).then((m) => {
        if (m && !modele) modele = m;
        return !!m;
      }));
  // appris ici : on s'en sert, et on le garde
  const retenir = (m) => {
    if (modele) return;
    modele = m;
    if (!window.SANSRESERVE && window.caches && window.crypto && crypto.subtle) ranger(m).catch(() => {});
  };
  /* À l'écart, la page ne sent rien. Si l'appareil refuse, l'apprentissage se fait ici, par petites tranches. */
  const alEcart = () =>
    (atelier =
      atelier ||
      new Promise((ok) => {
        let w = null;
        const fin = (m) => {
          if (w) w.terminate();
          w = null;
          if (m) retenir(m);
          ok(!!m);
        };
        try {
          if (window.SANSATELIER) return ok(false);
          w = new Worker(ATELIER);
          w.onerror = () => fin(null);
          w.onmessage = (x) => {
            const d = x.data,
              K = d.cles.split('\n'),
              num = new Map();
            let i = 0;
            const range = () => {
              for (const z = Math.min(K.length, i + 4000); i < z; i++) num.set(K[i], i);
              if (i < K.length) setTimeout(range, 8);
              else fin(Object.assign(d, {num, cles: null}));
            };
            range();
          };
          w.postMessage(REGLAGE);
        } catch (x) {
          fin(null);
        }
      }));
  function* apprendre() {
    if (modele) return;
    yield gardee();
    if (modele) return;
    // la page continue de se préparer pendant ce temps
    if (!window.EXEMPLES) yield NEO.besoin(FICHIER); // les questions déjà vérifiées y sont aussi
    if (!window.EXEMPLES) return;
    alEcart().then((bon) => {
      if (!bon && !cours && !modele) surPlace();
    });
  }
  // la première question d'une ouverture arrive parfois avant la fin de l'apprentissage : on l'attend, `ms` au plus
  // une question dont la lecture est déjà vérifiée n'attend que le fichier, pas l'apprentissage
  function attendre(ms, q, prec) {
    if (modele) return Promise.resolve(true);
    const fin = performance.now() + ms;
    let sait = false;
    gardee()
      .then(() => modele || window.EXEMPLES || NEO.besoin(FICHIER))
      .then(() => {
        if (modele) return true;
        sait = !window.EXEMPLES || !!(q && tenue(q, prec)); // sans le fichier, rien à apprendre : les règles répondent
        return window.EXEMPLES && alEcart();
      })
      .then((bon) => {
        if (window.EXEMPLES && !bon && !cours && !modele) surPlace();
      })
      .catch(() => (sait = true));
    return new Promise((ok) => {
      const voir = () => (modele || sait || performance.now() > fin ? ok(!!modele) : setTimeout(voir, 60));
      voir();
    });
  }
  // une règle tient la phrase entière, ou sa lecture est déjà vérifiée : rien à attendre
  const tenue = (q, prec) => tranchee(q, C.comprendre(q, prec || null, {}));
  // sans atelier : la même chose, sept millièmes de seconde à la fois
  function surPlace() {
    const g = ici(),
      suite = () => {
        const t0 = performance.now();
        while (performance.now() - t0 < 7) if (g.next().done) return;
        setTimeout(suite, 30);
      };
    suite();
  }
  function* ici() {
    if (!cours) cours = S.etapes(S.exemples(window.EXEMPLES), REGLAGE);
    for (;;) {
      if (modele) return;
      const r = cours.next();
      if (r.done) {
        retenir(r.value);
        cours = null;
        return;
      }
      yield;
    }
  }
  // tout de suite, d'un coup : pour les essais. La page, elle, n'attend jamais : tant que ce n'est pas appris, les règles répondent seules
  function pret() {
    if (modele || !window.EXEMPLES) return modele;
    const g = ici();
    while (!g.next().done);
    return modele;
  }
  let vues = null;
  const verifiees = () => (window.EXEMPLES || modele || {}).connues || '';
  const empreinte = (s) => {
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
      return h >>> 0;
    },
    // les questions dont la lecture a été vérifiée une à une : elles ne se discutent pas
    connue = (x) => {
      if (!vues) {
        vues = new Set();
        const t = atob(verifiees());
        for (let i = 0; i + 3 < t.length; i += 4)
          vues.add((t.charCodeAt(i) | (t.charCodeAt(i + 1) << 8) | (t.charCodeAt(i + 2) << 16) | (t.charCodeAt(i + 3) << 24)) >>> 0);
      }
      return vues.has(empreinte(x.j.join(' ')));
    };

  /* ---------- 4. décider ---------- */
  const simple = (t) => {
    const c = t && C.comprendre(t, null, {});
    return c || null;
  };
  // « dis-moi ce que ça changerait », « je ne trouve rien avec ce mot » : les règles n'ont pas lu, elles ont renvoyé la question
  const renvoyee = (c0) =>
    c0 &&
    ((c0.sup && c0.sup.t === 'flou') ||
      (/^(?:premier|dernier)$/.test(c0.m) && !(c0.ents || []).length && (c0.mots || []).concat(c0.ignores || []).length > 0));
  /* Des tournures que les règles lisent toujours bien : comptées sur les 14 000 phrases d'apprentissage, elles ont raison à chaque
     fois. La partie apprise n'y touche pas. X : un poste, un magasin, un contrat ; P : quelqu'un ; V : une ville ; D : une date ; N : un nombre */
  const ART = '(?:(?:le|la|les|l|mon|ma|mes|du|des|un|une) )?',
    SURES = [
      ['depense', '^(?:(?:et|alors|donc) )?(?:(?:de|d|en|pour|chez|a|au|aux|dans) )?' + ART + '[XPV]$'], // « le pain », « pour quelqu'un »
      ['depense', '^(?:combien|mes)\\b.* chez [XP](?: D)?$'],
      ['depense', '^combien (?:sur |pour |pendant )?D (?:en|de|d|pour|chez) ' + ART + '[XPV]$'],
      ['acheter', '\\bachet.* N\\b'], // « j'achète une console à 400 € »
      ['moyenne', '^(?=.*\\bcombien\\b)(?=.*\\bcout)(?=.*\\b[XP]\\b).* (?:par|chaque|tous les|toutes les) '],
      ['autrefois', '\\bsi\\b.*\\b(?:avais|avait|etais|etait)\\b(?!.* paye N$)'],
      [
        'fiche',
        '^(?!c est quoi|qu est ce|c quoi|j ai (?!droit|une?|la|ma|combien)\\b)(?!.*\\brembours)(?=(?:\\S+ ){0,8}\\S+$).*\\b(?:fiche|mutuelle|titre|bulletin)\\b'
      ],
      ['dettes', '^(?:combien |est ce que )*(?:je|j) (?:lui |leur )?dois\\b(?!.*\\b(?:donner|limiter|payer|mettre)\\b).* a '],
      ['contrat', '^(?!si |a la fin|j ai )(?=.*\\bcontrat\\b).*\\b(?:quand|expire|finit?|termine|jusqu|date)\\b'],
      ['contrats', '^combien (?:me |m )?(?:ca )?cout.*\\bX$'],
      ['reste', '\\breste\\b.*\\bpaye$'],
      ['gros', '^(?:le |mon )?(?:max|maximum) que j ai depense']
    ].map(([m, r]) => [m, new RegExp(r)]),
    sure = (c0, j) => {
      const m = c0.m || 'depense';
      // un jour de la semaine, un montant au plus ou au moins : la question toute faite les perdrait
      if (m === 'depense' && ((c0.wd || []).length || c0.max != null || c0.min != null)) return true;
      return SURES.some(([k, r]) => k === m && r.test(j)) && !(c0.ents || []).some((y) => /^Rembours/.test((y.v || [])[0] || ''));
    };
  // les règles ont le dernier mot : la partie apprise n'a rien à dire sur cette phrase
  function tranchee(q, c0) {
    const vide = renvoyee(c0);
    if (c0 && (c0.suite || c0.suivi || c0.lu || (c0.agent && !vide))) return true;
    if (!c0 && NEO.autrement && NEO.autrement.dire(q) === false) return true; // une règle l'a dit : seul ton agent peut répondre
    if (c0 && !vide && !COUVERTS.has(c0.m || 'depense')) return true; // une réponse à part, que les exemples ne connaissent pas
    // « 30 litres à 1,90 € » : les règles ont compté le prix, une question simple ne saurait pas
    const v0 = c0 && c0.dit && c0.dit.v;
    if (c0 && (c0.fois || (v0 > 0 && !(C.norm(q).match(/\d+(?:\.\d+)?/g) || []).some((y) => Math.abs(+y - v0) < 0.005)))) return true;
    if (c0 && c0.we) return true; // un jour de week-end en face d'un jour de semaine : la règle a lu la phrase entière
    const x = reduire(q);
    // « combien de courses en 2025 ? », « combien de tabac ? » : des fois ou des euros, les règles le savent, les exemples
    // confondent. Et un seul mot inconnu, « combien de binouzes ? » : la page demande ce que c'est
    if (c0 && /^(?:depense|nombre)$/.test(c0.m || 'depense')) {
      const de = x.j.join(' ').replace(/^combien (?:de|d|en|dans|pour|du|des) (?:(?:le|la|les|l|mon|ma|mes) )?| D$/g, ''),
        seul = !(c0.ents || []).length && !(c0.mots || []).length && (c0.ignores || []).length === 1 && c0.ignores[0];
      if (de === 'X' || (seul && de === seul)) return true;
    }
    if (c0 && !vide && sure(c0, x.j.join(' '))) return true;
    return x.j.length < 2 || x.j.length > 60 || !!(c0 && verifiees() && connue(x));
  }
  // rend {c: la question lue}, avec `relu` quand la phrase a été ramenée à une autre, et `autre` : ce que les règles avaient lu, elles
  function decider(q, c0, prec, o) {
    const garde = {c: c0},
      vide = renvoyee(c0),
      // « combien j'aurai à la Saint-Machin ? » : un jour que je ne sais pas lire. Je propose un autre jour, je ne réponds pas à sa place
      perdu = (id) => !c0 && MODES[id].includes('solde') && C.jourPerdu(C.norm(q || ''));
    if (!q || !modele || !M() || !NEO.T || tranchee(q, c0)) return garde;
    // la phrase entière, puis chacun de ses morceaux qui demande quelque chose
    const lue = (t, c, part) => {
        const mc = c ? c.m || 'depense' : '',
          x = reduire(t);
        if (x.j.length < 2 || x.j.length > 60) return null;
        const L = S.classer(modele, Object.assign({r: mc || 'rien'}, x)),
          accord = c ? L.reduce((s, y) => s + (MODES[y.id].includes(mc) ? y.p : 0), 0) : 0;
        return {t, c, mc, x, L, accord, s: Math.max(accord, L[0].p) * part};
      },
      tout = lue(q, vide ? null : c0, 1);
    if (!tout) return garde;
    let ici = tout;
    if (tout.s < SURE)
      morceaux(q)
        .filter((y) => y.q)
        .forEach((y) => {
          // « combien ça m'a coûté ? » ne dit pas de quoi : ce morceau-là compte peu
          const z = lue(y.t, simple(y.t), RENVOI.test(y.t) ? 0.4 : 1);
          if (z && z.s > ici.s + (ici === tout ? MIEUX : 0)) ici = z;
        });
    const {c, mc, x, accord} = ici,
      L = ici.L.filter((y) => !HORS[y.id] || HORS[y.id].test(' ' + C.norm(ici.t).trim() + ' ')),
      k = mots(x),
      // un achat avec son prix : les règles l'ont bien lu, et ton agent n'en dirait pas plus
      achat = c && mc === 'acheter' && c.prix > 0,
      autre1 = (L.find((y) => !MODES[y.id].includes(mc) && !(achat && !MODES[y.id].length)) || {p: 0}).p;
    if (!L.length) return garde;
    if (c && ici === tout && mc === 'allure') return garde; // neo/allure.js lit la phrase entière ou rien
    if (c && (accord >= ACCORD || (accord >= EGALE && accord >= autre1))) {
      if (ici === tout) return garde;
      const t = dite((L.find((y) => MODES[y.id].includes(mc)) || L[0]).id, k),
        r = simple(t);
      return {c: Object.assign(c, {q}), relu: r && (r.m || 'depense') === mc ? t : nu(C.nommer(c))};
    }
    // lue grâce à la question d'avant, elle ne veut rien dire toute seule : « et si ça passe à 2,40 € ? »
    if (c0 && prec && !vide) {
      const seule = simple(q);
      if (!seule || C.nommer(seule) !== C.nommer(c0)) return garde;
    }
    // une supposition sans montant : si rien n'est sûr, mieux vaut demander le montant que proposer à côté
    if (vide && c0.sup && !(L[0].p >= SEUL && MODES[L[0].id].length)) return garde;
    // une question pour ton agent
    if (L[0].p >= SEUL && !MODES[L[0].id].length) return achat ? garde : {c: null};
    /* « quel jour je dépense le plus en tabac ? », « … en 2025 ? » : relue autrement, la question garde ce que tu as nommé.
       Sans ça, la réponse parlerait de toutes tes dépenses, ou de toutes les années, sans le dire */
    const garderNoms = (r, t) => {
      if (!c || !/^(?:depense|top|record|moyenne|nombre|gros|dernier|premier|part|evolution|recu)$/.test(r.m || 'depense')) return t;
      const P0 = ['ents', 'per'].filter((k) => (c[k] || []).length && !(r[k] || []).length && !(k === 'per' && c.per.some((p) => p.futur)));
      if (!P0.length) return t;
      P0.forEach((k) => (r[k] = c[k]));
      return nu(C.nommer(r));
    };
    const vu = new Set(),
      R = [],
      // deux façons de dire la même chose ne sont pas deux choix
      sens = (r) => (r.m || 'depense') + ' ' + plat(nu(C.nommer(r)));
    for (const y of L.slice(0, 8)) {
      if (R.length > 2 || y.p < PROPOSE) break;
      const dit = dite(y.id, k),
        s1 = !dit && y.p >= SEUL ? SANS[y.id] : null,
        t = dit || (typeof s1 === 'function' ? s1(k) : s1),
        r = simple(t);
      if (!r || (dit && !MODES[y.id].includes(r.m || 'depense')) || vu.has(plat(t)) || vu.has(sens(r))) continue;
      vu.add(plat(t)).add(sens(r));
      R.push({id: y.id, p: y.p, t, c: r});
      if (dit && y === L[0] && y.p >= SEUL && !perdu(y.id))
        return {relu: garderNoms(r, t), c: Object.assign(r, {q}), autre: c && accord > PROPOSE ? c : null};
    }
    if (c0 && (o || {}).enCours) return garde; // pendant que tu écris, rien ne s'interpose
    // ce que les règles avaient lu reste proposé, s'il a une petite chance
    if (c && accord > PROPOSE && !R.some((y) => (y.c.m || 'depense') === mc)) {
      const y = L.find((z) => MODES[z.id].includes(mc)),
        t = y && dite(y.id, k),
        r = simple(t),
        nomC = nu(C.nommer(c));
      R.splice(Math.min(2, R.length), 1, {id: '', p: accord, t: r && nu(C.nommer(r)) === nomC ? t : nomC, c});
    }
    // rien d'autre à proposer : ce que les règles ont lu, sans l'affirmer
    if (!R.length && c && !vide && ici === tout) R.push({id: '', p: accord, t: nu(C.nommer(c)), c});
    if (!R.length) return (o || {}).enCours ? garde : {c: null};
    // une seule idée, et elle tient debout : la réponse, avec la question telle que je l'ai comprise
    if (R.length === 1 && R[0].id && R[0].p >= SEULE && !perdu(R[0].id))
      return {relu: garderNoms(R[0].c, R[0].t), c: Object.assign(R[0].c, {q})};
    return {c: {m: 'choix', q, s0: x.s0, L: R.slice(0, 3), ents: [], per: [], mots: [], ignores: []}};
  }

  /* ---------- 5. « Tu veux dire : » ---------- */
  C.REP.choix = (c) => {
    const L = c.L.map((y) => ({t: y.t, c: y.c, r: C.repondre(y.c)})).filter((y) => y.r);
    if (!L.length) return null;
    return {
      gros: 0,
      court: '',
      phrase:
        L.length > 1
          ? "Je ne suis pas sûr d'avoir bien lu ta question. Tu veux dire :"
          : "Je ne suis pas sûr d'avoir bien lu ta question. Tu veux peut-être dire :",
      choix: L.map((y) => [y.t, y.r.court ? String(y.r.court) : '']),
      suites: L.map((y) => [y.t, y.c]),
      ops: [],
      n: 0,
      leger: 1
    };
  };
  // les questions proposées, chacune avec sa réponse courte ; le même dessin que les idées de la barre
  const boutons = (r, acte) =>
    '<div class="d-idees d-veux">' +
    r.choix
      .map(
        (x, k) =>
          '<button type="button" data-act="' +
          acte +
          '" data-k="' +
          k +
          '"><span>' +
          e(x[0]) +
          '</span>' +
          (x[1] ? '<b>' + x[1] + '</b>' : '') +
          '</button>'
      )
      .join('') +
    '</div>';
  NEO.sens = {
    boutons,
    reduire,
    morceaux,
    mots,
    dite,
    decider,
    pret,
    attendre,
    tenue,
    appris: () => !!modele,
    SORTES,
    MODES,
    classer: (q) => {
      const x = reduire(q),
        c = C.comprendre(q, null, {});
      return pret() ? S.classer(modele, Object.assign({r: c ? c.m || 'depense' : 'rien'}, x)) : [];
    },
    sait: (c) => c.m === 'choix',
    nom: () => 'Tu veux dire ?',
    compris: () => [], // rien n'est compris : la page le demande
    choix: () => []
  };
  NEO.avances.push(['le sens des questions', () => apprendre(), 4]);
})();
