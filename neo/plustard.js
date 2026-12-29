'use strict';
/* « Je peux m'acheter un casque à 80 € en janvier ? », « 60 € samedi, ça passe ? », « et après ma paye ? » : un achat, mais pas aujourd'hui.
   Dans les semaines qui viennent : jour par jour, la même chance de passer sous zéro que pour un achat du jour (jugerAchatLe).
   Plus loin : ton solde de ce mois-là, si tu tiens tes enveloppes ou à ton rythme actuel. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET;
  if (!NEO || !C || !NEO.suppose) return;
  const O = NEO.etat.outils,
    M = () => NEO.M,
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    avec = (c, o) => C.avec(c, o);

  /* ---------- 1. quand ? ---------- */
  const PAYE = '(?:ma |la |mon |le |ta )?(?:prochaine? )?(?:paye|paie|salaire|virement de salaire)',
    APRES_PAYE = new RegExp(
      ' (?:(?:juste )?apres ' +
        PAYE +
        '|(?:a|avec|des|au moment de|le jour de) ' +
        PAYE +
        '|(?:quand|des que|une fois que|lorsque|si j attends) (?:j aurai |j ai |j aurais |je recois |je touche |je toucherai |je recevrai |je serai |je suis |on me |on m aura |que |de )*(?:' +
        PAYE +
        '|payee?|toucher ' +
        PAYE +
        ')(?: (?:est la|sera la|arrive\\w*|tombe\\w*|passe\\w*|est tombee?|est arrivee?|sera tombee?|sera arrivee?))?|une fois payee?|une fois ' +
        PAYE +
        ' (?:arrivee?|tombee?|recue?|passee?)|si j attends ' +
        PAYE +
        ') '
    ),
    AUJ =
      / (?:aujourd hui|maintenant|tout de suite|ce soir|ce matin|ce midi|cet apres midi|cette apres midi|cette nuit|la maintenant|de suite) /,
    AVANT_PAYE = new RegExp(' (?:avant|d ici(?: a)?|jusqu a) ' + PAYE + ' '),
    JOURS = 'lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche',
    // une fête : c'est d'ici là qu'on achète
    FETES = [
      [/ (?:a |pour |au |avant |d ici |le )*(?:le )?reveillon de noel /, (y) => y + '-12-24', "d'ici le réveillon"],
      [/ (?:a |pour |au |avant |d ici )*(?:la )?noel /, (y) => y + '-12-25', "d'ici Noël"],
      [
        / (?:a |pour |au |avant |d ici |le )*(?:le )?(?:reveillon (?:du (?:nouvel an|jour de l an|31(?: decembre)?)|de l an|de la (?:saint|st) sylvestre)|nouvel an|jour de l an|31 decembre|saint sylvestre) /,
        (y) => y + '-12-31',
        "d'ici le Nouvel An"
      ],
      // « le réveillon » tout court : celui de Noël jusqu'au 24 décembre, puis l'autre
      [
        / (?:a |pour |au |avant |d ici |le )*(?:le )?reveillon /,
        (y) => y + (M().today.slice(5) > '12-24' ? '-12-31' : '-12-24'),
        "d'ici le réveillon"
      ],
      [/ (?:a |pour |avant |d ici )*(?:la )?(?:saint|st) valentin /, (y) => y + '-02-14', "d'ici la Saint-Valentin"],
      [/ (?:a |pour |avant |d ici )*paques /, (y) => iso(B().paques(+y)), "d'ici Pâques"],
      [/ (?:a |pour |avant |d ici )*(?:la )?rentree /, (y) => y + '-09-01', "d'ici la rentrée"],
      [/ (?:a |pour |avant |d ici )*halloween /, (y) => y + '-10-31', "d'ici Halloween"],
      // le dernier dimanche de mai, ou le premier de juin si c'est la Pentecôte
      [
        / (?:a |pour |avant |d ici )*(?:la )?fete des (?:meres|mamans) /,
        (y) => {
          const b = B(),
            d = b.addDays(y + '-05-31', -b.wd(y + '-05-31'));
          return d === b.addDays(iso(b.paques(+y)), 49) ? b.addDays(d, 7) : d;
        },
        "d'ici la fête des mères"
      ],
      // le troisième dimanche de juin
      [
        / (?:a |pour |avant |d ici )*(?:la )?fete des (?:peres|papas) /,
        (y) => B().addDays(y + '-06-15', (7 - B().wd(y + '-06-15')) % 7),
        "d'ici la fête des pères"
      ],
      [
        / (?:a |pour |avant |d ici )*mon anniv(?:ersaire)? /,
        (y) => {
          const n = String((M().profil || {}).ne_le || '').slice(4, 10);
          return n ? y + n : null;
        },
        "d'ici ton anniversaire"
      ]
    ];
  // le calendrier du moteur rend une date, ou déjà son écriture
  const iso = (d) => (typeof d === 'string' ? d : d instanceof Date ? d.toISOString().slice(0, 10) : B().dt(d));
  const sansAn = (t) => (/^en \d{4}$/.test(t) ? t : t.replace(/ \d{4}$/, '')); // « en 2027 » reste entier
  const apresPaye = () => ({a: M().payDate, b: M().payDate, nom: 'juste après ta paye', k: 'paye'}),
    jour = (d, nom) => ({a: d, b: d, nom});
  // {le: {a, b, nom}, s: la phrase sans sa date} ; null : rien de dit, ou c'est aujourd'hui
  function date(n) {
    const b = B(),
      m = M(),
      auj = m.today,
      y = auj.slice(0, 4),
      dans = (k) => b.addDays(auj, k);
    let s = n,
      le = null;
    const prends = (re, f) => {
      const x = !le && s.match(re),
        r = x && f(x);
      if (r) {
        le = r;
        s = (s.slice(0, x.index) + ' ' + s.slice(x.index + x[0].length)).replace(/ +/g, ' ');
      }
    };
    if (AUJ.test(s) || AVANT_PAYE.test(s)) return null;
    prends(APRES_PAYE, apresPaye);
    FETES.forEach((f) =>
      prends(f[0], (x) => {
        const an = s.slice(x.index + x[0].length - 1).match(/^ (20\d\d) /); // « à Noël 2027 »
        let d = f[1](an ? an[1] : y);
        if (d && d < auj && !an) d = f[1](String(+y + 1));
        if (an) x[0] += an[1] + ' ';
        return d && d >= auj ? {a: auj, b: d, nom: f[2] + (an && an[1] !== y ? ' ' + an[1] : ''), fete: 1} : null;
      })
    );
    // « avant vendredi », « d'ici le 5 », « jusqu'à mardi » : le même jour limite que partout ailleurs
    if (!le && / (?:avant|d ici(?: a)?|jusqu (?:a|au|en)) (?!(?:la )?fin (?:du|de ce) mois )/.test(s)) {
      const r = C.periodes(s, m, true),
        p = r.P[0];
      if (p && r.P.length === 1 && p.dici && p.b > auj) {
        le = {a: auj, b: p.b, nom: p.nom.replace(/ \(.*\)$/, '')};
        if (b.diffDays(auj, p.b) < 300) le.nom = sansAn(le.nom);
        s = r.s;
      }
    }
    prends(/ (?:pendant |durant |pour )?(?:cette|la) semaine(?! (?:prochaine|d apres|qui vient|suivante|du \d|de))(?: ci)? /, () => ({
      a: auj,
      b: dans((7 - b.wd(auj)) % 7),
      nom: 'cette semaine'
    }));
    prends(/ (?:pendant |durant |pour )?ce mois(?: ci)? /, () => ({a: auj, b: b.mdate(m.cur, 31), nom: 'ce mois-ci'}));
    prends(/ (?:a la |la |en )?fin (?:du mois|de mois|du mois ci) /, () => ({a: auj, b: b.mdate(m.cur, 31), nom: "d'ici la fin du mois"}));
    prends(/ (?:cet|l) ete(?: prochain)? /, (x) => {
      const an = auj.slice(5) > '08-31' ? +y + 1 : +y;
      return {a: an + '-07-01', b: an + '-08-31', nom: / cet /.test(x[0]) && an === +y ? 'cet été' : "l'été prochain"};
    });
    if (!/ \d{1,2}(?:er)? (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)/.test(s)) {
      prends(/ (?:ce |le |pour ce |pour le )?week end(?: prochain| qui vient)? /, () => {
        const w = b.wd(auj),
          a = w === 0 || w === 6 ? auj : dans(6 - w);
        return {a, b: w === 0 ? auj : b.addDays(a, w === 6 ? 1 : 1), nom: 'ce week-end'};
      });
      prends(new RegExp(' (?:ce |le |pour )?(' + JOURS + ')(?: prochain| qui vient)?(?: (?:soir|matin|midi|apres midi))? '), (x) => {
        const w = JOURS.split('|').indexOf(x[1]) + 1; // lundi = 1 … dimanche = 7
        return jour(dans(((w % 7) - b.wd(auj) + 7) % 7 || 7), x[1]);
      });
    }
    if (!le) {
      const r = C.periodes(s, m, true),
        p = r.P[0];
      if (p && r.P.length === 1 && p.b > auj && !p.tout && !p.glisse) {
        // l'année ne se dit que si elle n'est pas évidente
        le = {a: p.a > auj ? p.a : auj, b: p.b, nom: p.nom.replace(/ \(.*\)$/, '')};
        if (b.diffDays(auj, le.a) < 300) le.nom = sansAn(le.nom);
        s = r.s;
      }
    }
    // « la semaine du 8 février », « entre le 5 et le 12 » : les périodes que le reste de la page sait lire
    if (!le) {
      const r = C.periodes(s, m, true),
        p = r.P[0];
      if (p && r.P.length === 1 && !p.tout && p.a > auj && p.b >= p.a && b.diffDays(p.a, p.b) < 366) {
        le = {a: p.a, b: p.b, nom: p.nom.replace(/^(?:en|sur les|sur) (?=la |le |l')/, '')};
        if (b.diffDays(auj, p.b) < 300) le.nom = sansAn(le.nom);
        s = r.s;
      }
    }
    return le && le.b > auj ? {le, s: s.replace(/ ?¤(?= )/g, '').replace(/ +/g, ' ')} : null;
  }
  // trop loin pour voir jour par jour : la prévision s'arrête à la dernière paye connue
  const loin = (le) => {
    const b = B(),
      S = M().aveugle ? null : b.suites(M());
    return !!le && b.diffDays(M().today, le.a) > (S ? S.clair : 40);
  };

  /* ---------- 2. reconnaître ---------- */
  const VEUT =
      / (?:puis je|je peux|peux je|on peut|je peut|je pourrais?|je pourrai|c est possible|possible|j ai envie|envie|je veux|je voudrais|j aimerais|je compte|je vais|je pense|j ai prevu|si (?:j|je|on)|ca passe\w*|ca le fait|raisonnable|j ai le droit|j ai de quoi|je me (?:prends|prend|fais|paie|paye|depense|offre|commande)|je (?:prends|commande)|il me faut|il faut|j ai besoin|je dois|acheter|m acheter|offrir|commander|craquer|depenser|claquer) /,
    // l'histoire, un rythme, de l'argent mis de côté ou gagné : ce n'est pas un achat à venir
    AUTRE =
      / (?:combien|j ai (?:deja |bien )?(?:depense|paye|achete|mis|claque|pris|recu|eu|gagne|rendu|rembourse)|ai je|par (?:mois|jour|semaine|an)|chaque|tous les|toutes les|mensuel\w*|embauche|gagn\w*|touch(?:e|er|ais)|recois|rentr\w*|augment\w*|loyer|solde de|sur mon compte|j aurai|aurai je|il me restera\w*|(?:me|m) (?:(?:a|ont|avait|avaient) (?:deja |bien |encore )?)?(?:donne|verse|envoie|envoye|file|vire|passe|prete|rend|rembourse|offre|offert|doit)\w*|(?:dois|doit)(?! (?:m |me )?(?:acheter|prendre|changer|commander|faire|offrir|mettre|payer|racheter|remplacer))|recev\w*|recu|perd(?:s|ais|re|u)|prelev\w*|operations?|paiements?|achats de|depenses de) /,
    SUITE =
      /^ (?:et |mais |sinon |ok |alors )*(?:si (?:je |j )(?:l |le |la |les )?(?:achete|achetais|prends|prenais|fais|faisais|attends|depense|depensais)(?: ca)?(?: jusqu(?: a| au| en)?)? )?$/;
  const RENDRE = / (?:rembours\w*|rends|rend|rendre|rendais) /,
    PEUX = / (?:puis je|je peux|peux je|on peut|je peut|je pourrais?|c est possible|possible|ca passe\w*|raisonnable) /;
  let dedans = false; // la phrase sans sa date est relue par le cerveau : elle ne repasse pas ici
  const ECART = / euros (?:de |en )?(?:moins|plus)(?= )| (?:vi[st]|viv\w+|survi\w*) (?:avec|sur) (?:que |seulement |juste )?\d/;
  function lire(s0, q, prec) {
    if (dedans || !NEO.T || !M()) return null;
    const n = C.norm(q);
    // « et après ma paye ? », « et en janvier ? » : le même achat, un autre jour
    if (prec && prec.m === 'acheter' && prec.prix && !/ \d+(?:\.\d+)? euros /.test(n)) {
      if (/^ (?:et |mais |sinon |ok |alors )*(?:aujourd hui|maintenant|tout de suite) $/.test(n)) return avec(prec, {q, le: null, per: []});
      const r = date(n);
      return r && SUITE.test(r.s) ? avec(prec, {q, le: r.le, per: []}) : null;
    }
    const L = n.match(/ \d+(?:\.\d+)? euros(?= )/g) || [];
    // « dépenser 100 € de moins en février », « vivre avec 300 € de janvier à mars » : une façon de vivre, pas un achat
    if (L.length !== 1 || ECART.test(n) || C.gagneDe(n)) return null;
    const prix = +L[0].match(/\d+(?:\.\d+)?/)[0],
      dit = (t) => {
        dedans = true;
        try {
          return C.comprendre(t, null, {});
        } finally {
          dedans = false;
        }
      },
      // une somme déjà prévue, à son prix : elle est déjà mise de côté, ce n'est pas un achat de plus
      // « je dois 20 € à… » dit une dette, « je dois payer… » demande si ça passe
      W =
        VEUT.test(n) && !/ j ai (?!envie|prevu|de quoi)| de cote | (?:je|on) dois? (?:encore |toujours )?\d/.test(n)
          ? prevue(n, prix)
          : null;
    if (W) {
      const c = dit('je peux payer ' + W.w);
      if (c && c.m === 'payer') return Object.assign(c, {q, s0});
    }
    // « je peux m'acheter ça le 10 janvier ? », demandé le 20 : ce jour-là est passé, je regarde pour aujourd'hui
    if (PEUX.test(n) && !AUTRE.test(n) && !date(n)) {
      // « cette semaine », demandé le dimanche ; « avant le 5 », demandé le 4 : il ne reste qu'aujourd'hui
      const der = (x) => x.P.length === 1 && !x.P[0].tout && x.P[0].a <= M().today && x.P[0].b === M().today,
        z1 = C.periodes(n, M(), true),
        z = der(z1) ? z1 : C.periodes(n, M(), false),
        p = z.P.length === 1 ? z.P[0] : null,
        fini = der(z);
      if (p && !p.tout && !p.glisse && (fini || (p.b < M().today && (p.jour || p.mois || p.an)))) {
        const c = dit(z.s.replace(/ ?¤(?= )/g, ''));
        if (c && c.m === 'acheter' && c.prix)
          return avec(c, {q, s0, per: [], wd: null, passe: fini ? null : p.nom.replace(/ \(.*\)$/, '')});
      }
    }
    const r = date(n),
      futur = r && r.le.a > M().today; // demain n'a pas encore d'histoire : ce ne peut être qu'un projet
    if (
      !r ||
      AUTRE.test(r.s) ||
      !(
        VEUT.test(n) ||
        (futur && n.trim().split(' ').length <= 12) ||
        /^ (?:et |un |une |des |le |la )?[a-z0-9 ]{0,30}?\d+(?:\.\d+)? euros $/.test(r.s)
      )
    )
      return null;
    if (/ si (?=j |je |on )/.test(n) && loin(r.le)) return null; // « et si… » dans des mois : ses années, mois par mois (etsi.js)
    const cote = / de cote | epargn\w* | economis\w* /.test(n),
      nu = r.s.replace(/ (?:en |le |dans l )?(?:matin|midi|soir|apres midi|matinee|soiree)(?= )/g, ''),
      c = dit(cote ? ' mettre ' + prix + ' euros de cote ' : nu.replace(/ (?:mettre|mets|mettais) (?=(?:\w+ ){0,2}\d)/, ' depenser '));
    if (c && c.m === (cote ? 'epargne' : 'acheter') && c.prix) return avec(c, {q, s0, le: r.le, per: [], wd: null});
    if (cote || !(futur || VEUT.test(n))) return null;
    const E = C.entites(r.s, M(), false).E.filter((x) => /^(?:cat|march)$/.test(x.t) && !x.corrige);
    return O.cadre({m: 'acheter', q, s0, prix, le: r.le, ents: E.slice(0, 1)});
  }
  const VIDE =
    /^(?:mois|pour|avec|dans|solde|reste|part|partie|premier|premiere|paiement|prelevement|versement|remboursement|euros?|cette|celui|prochaine?|abonnement|cotisation|compte|argent)$/;
  // une somme déjà prévue : {w les mots de la question, nom comme il est écrit, r l'abonnement}
  function prevue(n, v) {
    const b = B(),
      a = (t) =>
        NEO.plat(t || '')
          .split(' ')
          .filter((w) => w.length > 3 && !VIDE.test(w) && n.includes(' ' + w + ' '))
          .join(' '),
      L = (M().D.echeances || []).filter(
        (y) => y.statut !== 'annulé' && Math.abs(b.n(y.montant) - v) < 0.005 && (a(y.objet) || a(y.beneficiaire))
      ),
      // déjà réglée, et depuis peu : on le dit, plutôt que de juger un achat de plus
      x =
        L.find((y) => y.statut !== 'payé') ||
        L.find((y) => y.type !== 'dette' && b.diffDays(String(y.paye_le || y.date).slice(0, 10), M().today) < 90),
      z = !x && M().rec.find((y) => Math.abs(y.montant - v) < 0.5 && a(y.libelle));
    const nom = (t) => String(t || '').split(' (')[0];
    return x
      ? {
          w: a(x.objet) || a(x.beneficiaire),
          nom: nom(x.objet || x.beneficiaire),
          le: String(x.date).slice(0, 10),
          fini: x.statut === 'payé'
        }
      : z
        ? {w: a(z.libelle), nom: nom(z.libelle), r: z}
        : null;
  }

  /* ---------- 3. répondre ---------- */
  const nomDe = (c) => {
      const t = C.nomAchat(c);
      return t && !/^«/.test(t) ? t : '';
    },
    entre = O.entre,
    du = (d) => 'du ' + B().fj(d) + (d.slice(0, 4) !== M().today.slice(0, 4) && B().diffDays(M().today, d) > 90 ? ' ' + d.slice(0, 4) : '');
  // le mois de la première vraie paye après ce jour : celle qui est arrivée en avance n'est plus à attendre
  const payeApres = (d) => {
    const m = M();
    let k = m.payMois;
    while (m.payeLe(k) <= d) k = B().nextM(k);
    return k;
  };
  // « à 0 € » pour −0,20 € ferait croire que ça passe
  const bas = (x) => (x < 0 && Math.round(x) === 0 ? 'juste sous zéro' : 'à ' + P0(x));
  // acheté ce jour-là : le plus bas de ton compte jusqu'à la paye suivante, à tes deux allures
  const essai = (d, mp, v) => {
    const T = NEO.T,
      i = Math.max(T.auj, Math.min(T.N - 2, T.idx(d))),
      z = Math.max(i, Math.min(T.N - 1, T.idx(M().payeLe(mp)) - 1));
    let hi = Infinity,
      lo = Infinity;
    for (let j = i; j <= z; j++) {
      hi = Math.min(hi, T.A[j]);
      lo = Math.min(lo, T.Bas[j]);
    }
    return {d, mp, z, hi, lo, al: O.allures(hi - v, lo - v), mieux: Math.max(hi, lo)};
  };
  // ton budget n'a pas de marge avant longtemps : un peu de côté chaque jour, pris sur ce que tu dépenses, et le jour où tu l'as.
  // Ton compte n'en sort pas plus bas : l'achat est payé par ce que tu n'as pas dépensé
  const deCote = (v) => {
    const b = B(),
      m = M(),
      F = m.fdm;
    if (m.vieux || m.aveugle || m.payAttendue || !F || !(F.parJour > 0) || !F.scen[0]) return null;
    const pj = Math.min(F.scen[0].parJour, F.parJour),
      S = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20].filter((x) => x <= pj * 0.35),
      s = S.find((x) => v / x <= 45) || S[S.length - 1],
      n = s ? Math.ceil(v / s - 1e-9) : 0;
    return n && n <= 365 ? {s, n, pj, d: b.addDays(m.today, n)} : null;
  };
  // le premier jour sous zéro d'ici là, enveloppes tenues
  const trou = (d) => {
    const T = NEO.T,
      fin = Math.min(T.N - 1, T.idx(d));
    for (let i = T.auj + 1; i <= fin; i++) if (T.A[i] < -0.005) return [T.date(i)];
    return [];
  };
  // après ta paye, quand c'est ton rythme qui te mène sous zéro et pas cet achat : ce qu'il te resterait en tenant tes enveloppes
  const tenu = (X, v) => {
    if (!X || !X.apres || X.verdict !== 'non' || X.risque - X.sans > B().SUR) return null;
    const T = NEO.T;
    let lo = Infinity;
    for (let j = T.idx(X.date); j < T.idx(X.paye); j++) lo = Math.min(lo, T.A[j]);
    return lo - v >= 0 && lo < Infinity ? B().r2(lo - v) : null;
  };
  function choisir(c) {
    const b = B(),
      m = M(),
      A = Math.max(0, b.diffDays(m.today, c.le.a)),
      Z = b.diffDays(m.today, c.le.b),
      L = b.jugerAchatLe(m, c.prix, A, Z);
    if (!L || !L.length) return null;
    const mini = Math.min(...L.map((x) => x.risque)),
      // le premier jour qui passe ; sinon, le premier des moins risqués : d'habitude, le jour de ta paye
      x =
        L.find((y) => y.verdict === 'oui') ||
        L.find((y) => y.verdict === 'juste') ||
        L.find((y) => tenu(y, c.prix) != null) ||
        L.find((y) => y.risque <= mini + 0.05),
      reste = tenu(x, c.prix),
      S = b.suites(m),
      // avant ta prochaine paye, c'est ton budget du jour qui juge : « juste » dès maintenant vaut aussi pour une période qui va plus loin
      juste = !c.le.fete && x.verdict === 'juste' && reste == null && x.t < S.payes[0] && S.payes[0] - A >= 7;
    // la fin de la période n'est pas encore visible, et rien ne passe avant : mieux vaut regarder le mois entier
    // (« en 2027 » : un ou deux mois visibles ne suffisent pas pour dire non à l'année)
    if (
      x.verdict !== 'oui' &&
      !juste &&
      Z > S.clair &&
      (c.le.fete || (x.verdict === 'non' && reste == null && Z > S.clair + 45) || !S.payes.some((p) => p >= A && p <= S.clair))
    )
      return null;
    return Object.assign({premier: x.t === L[0].t, un: L.length === 1}, x, reste == null ? {} : {verdict: 'juste', tenu: reste});
  }
  const suites = (c, x) => {
    const b = B(),
      v = c.prix,
      paye = apresPaye();
    return [
      ["Et aujourd'hui ?", avec(c, {le: null})],
      c.le.k === 'paye' || (x && x.date === paye.a && x.un) ? null : ['Juste après ma paye ?', avec(c, {le: paye})],
      C.lotDit(c)
        ? ["Et si c'est " + (c.fois.u % 1 ? b.eur(c.fois.u) : b.eur0(c.fois.u)) + ' en tout ?', avec(c, {prix: c.fois.u, fois: null})]
        : v >= 10
          ? ['La moitié ?', avec(c, {prix: b.r2(v / 2)})]
          : null,
      ["Quand j'aurai " + b.eur0(v) + ' ?', avec(c, {m: 'atteindre', le: null})]
    ].filter(Boolean);
  };
  function proche(c, X) {
    const b = B(),
      m = M(),
      F = m.fdm,
      S = b.suites(m),
      v = c.prix,
      le = c.le,
      nom = nomDe(c),
      quoi = C.quoiA(c, nom),
      rendu = RENDRE.test(C.norm(c.q || '')),
      dette =
        rendu &&
        m.dettes.list.find(
          (y) =>
            y.reste > 0 &&
            C.norm(c.q)
              .replace(/ (?:ma mere|ma maman) /g, ' maman ')
              .includes(' ' + NEO.plat(y.nom).trim() + ' ')
        ),
      lui = rendu || c.m === 'epargne' ? 'ça' : 'cet achat',
      quand = X.t === 0 ? "dès aujourd'hui" : X.un || X.premier ? le.nom : 'à partir du ' + b.fj(X.date),
      r = b.r2(X.reste - v),
      n = X.jour && X.jour.n,
      ef = X.verdict === 'oui' ? null : S.effort(X.t, v, b.SUR),
      hab = F.hab.parJour,
      suivante = X.apres ? 'la paye suivante' : m.payNom || 'ta paye',
      tard = !X.un && !X.premier,
      meilleur = X.verdict === 'non' ? b.premierOui(m, v) : null;
    const debut =
      X.verdict === 'oui'
        ? n
          ? '<b>Oui' +
            (tard ? ', ' + quand + '</b> : ' : '</b>, ') +
            quoi +
            P(v) +
            (tard ? '' : ' ' + quand) +
            ', ça rentre dans ton budget du jour, ' +
            (X.apres ? 'environ ' : '') +
            '<b>' +
            P(X.jour.part) +
            '</b>.'
          : '<b>Oui' +
            (tard ? ', ' + quand + '</b>' + (X.apres && X.t === S.payes[0] ? ', une fois ta paye arrivée' : '') + ' : ' : '</b>, ') +
            quoi +
            P(v) +
            (tard ? '' : ' ' + quand) +
            ', ça passe.'
        : X.tenu != null
          ? '<b>Seulement si tu tiens tes enveloppes.</b> ' +
            maj(quoi) +
            P(v) +
            ' ' +
            (tard ? 'le ' + b.fj(X.date) + (X.t === S.payes[0] ? ', une fois ta paye arrivée' : '') : quand) +
            ' : il te resterait alors ' +
            P0(X.tenu) +
            ' juste avant la paye suivante, le ' +
            b.fj(X.paye) +
            '.'
          : X.verdict === 'juste'
            ? '<b>Juste</b> : ' +
              quoi +
              P(v) +
              ' ' +
              (tard ? 'le ' + b.fj(X.date) + (X.apres && X.t === S.payes[0] ? ', une fois ta paye arrivée' : '') : quand) +
              (n > 1
                ? ", c'est " + n + " jours de budget. Ça passe si tu ne dépenses rien d'autre jusqu'au " + b.fj(X.jour.jusque) + ' compris.'
                : r > 3 * hab
                  ? ', ça passe, mais ça serre.'
                  : ', ça passe, mais tu finis ric-rac.')
            : le.k === 'paye'
              ? '<b>Même juste après ta paye, ' + quoi + P(v) + ", c'est trop.</b>"
              : '<b>Pas ' +
                le.nom +
                '.</b> ' +
                maj(quoi) +
                P(v) +
                ", c'est trop" +
                (X.apres ? ', même juste après ta paye.' : ' avant la paye.');
    const risque = n
      ? ''
      : (X.tenu != null ? ' À ton rythme actuel, passer sous zéro avant ' : ' Passer sous zéro avant ') +
        suivante +
        ' : <b>' +
        b.chances(X.risque) +
        '</b>' +
        (b.chances(X.risque) === b.chances(X.sans) ? ', avec ou sans ' + lui + '.' : ' avec ' + lui + ', ' + b.chances(X.sans) + ' sans.');
    const apres =
      X.tenu != null
        ? ''
        : X.apres
          ? r >= 0
            ? ' Il te resterait environ ' +
              P0(r) +
              ' pour ' +
              b.plural(X.jours, 'jour') +
              (X.jours > 1 ? ', soit ' + P0(r / X.jours) + ' par jour.' : '.')
            : ' Il te manquerait environ ' + P0(-r) + ' avant la paye suivante, le ' + b.fj(X.paye) + '.'
          : r >= 0
            ? ' Il te resterait ' +
              P(r) +
              (F.jours > 1 ? ', soit ' + P(r / F.jours) + ' par jour au lieu de ' + P(F.parJour) + '.' : " pour aujourd'hui.")
            : ' Il te manquerait ' + P(-r) + '.';
    return {
      gros: v,
      court: X.tenu != null ? 'seulement si tu tiens tes enveloppes' : undefined,
      verdict: X.verdict,
      phrase: debut + risque + apres,
      notes: [
        n
          ? (X.sans > b.SUR ? "Le danger, c'est ton rythme : à " : 'À ') +
            P(hab) +
            " par jour comme d'habitude, tu as " +
            b.chances(X.sans) +
            ' de passer sous zéro avant ' +
            suivante +
            (X.apres ? ', même sans rien acheter.' : '.')
          : '',
        ef && ef < 1 && r >= 0
          ? 'Pour que ça passe sans danger : pas plus de ' +
            P(ef * hab) +
            " par jour d'ici " +
            (X.apres ? 'le ' + b.fj(X.paye) : 'ta paye') +
            (n ? '.' : ', au lieu de ' + P(hab) + " d'habitude.")
          : '',
        meilleur ? 'Le premier jour où ça passe : le ' + b.fjj(meilleur.date) + '.' : '',
        (X.verdict === 'non' || X.tenu != null) && X.apres && X.part > 0 && v > X.part * 1.5
          ? "C'est " +
            b.plural(Math.ceil(v / X.part - 1e-6), 'jour') +
            ' de budget en une fois : après ta paye, tu auras environ ' +
            P0(X.part) +
            ' par jour.'
          : '',
        dette
          ? 'Il te resterait ' +
            O.PX(b.r2(Math.max(0, dette.reste - v))) +
            ' à rendre à ' +
            b.esc(dette.nom) +
            ', au lieu de ' +
            O.PX(dette.reste) +
            '.'
          : '',
        X.apres ? "Je compte ta paye, tout ce qui doit tomber, et tes dépenses habituelles d'ici là." : ''
      ],
      ops: [],
      due: X.verdict === 'oui' ? [] : X.apres ? b.obligations(m, S.jour(X.t), b.addDays(X.paye, -1)).filter((y) => y.montant > 0) : F.list,
      ligne: [NEO.T.auj, NEO.T.idx(X.paye)],
      act: ["Voir si je peux me l'acheter", 'achat', ' data-v="' + v + '" data-n="' + nom + '" data-q="' + X.periode + '"'],
      suites: suites(c, X),
      n: m.ops.length,
      prevu: true
    };
  }
  // dans des mois : ton solde de la période qui suit la paye de ce mois-là
  function lointain(c) {
    const b = B(),
      m = M(),
      T = NEO.T,
      v = c.prix,
      // « à Noël », dans des mois : le jour de Noël, pas le chemin d'ici là
      le = c.le.fete ? Object.assign({}, c.le, {a: c.le.b}) : c.le,
      mo = le.a.slice(0, 7),
      p = mo < m.payMois ? le.a : m.payeLe(mo), // une paye arrivée en avance laisse son mois sans paye
      d0 = le.a === le.b ? le.a : p < le.a || p > le.b ? le.a : p,
      nom = nomDe(c),
      quoi = C.quoiA(c, nom);
    if (T.idx(le.a) >= T.N - 1)
      return {
        gros: v,
        court: 'trop loin',
        phrase: "<b>C'est trop loin :</b> je compte jusqu'à fin 2034.",
        ops: [],
        suites: suites(c),
        n: 0
      };
    // la période commence avant ta prochaine paye : ton budget du jour a déjà dit non jusque-là, j'essaie après chaque paye
    const avant = le.a !== le.b && !m.payAttendue && d0 < m.payDate && m.payeLe(m.payMois) <= le.b,
      L = avant ? [] : [essai(d0, payeApres(d0), v)];
    // « au printemps », « en 2028 » : juste après chaque paye de la période, pas seulement après la première
    if (le.a !== le.b)
      for (let k = avant ? m.payMois : L[0].mp; L.length < 14 && m.payeLe(k) <= le.b && T.idx(m.payeLe(k)) < T.N - 1; k = b.nextM(k))
        L.push(essai(m.payeLe(k), b.nextM(k), v));
    const x = L.find((y) => y.al.oui || y.al.si) || L.reduce((a, y) => (y.mieux > a.mieux ? y : a)),
      large = !x.al.oui && x.al.si && L.find((y) => y.al.oui), // le premier mois où ça passe aux deux allures
      {d, mp, z, hi, lo, al, mieux} = x,
      oui = al.oui,
      si = al.si,
      tard = avant || x !== L[0],
      quand = tard ? 'en ' + b.fml(d.slice(0, 7)) : le.nom,
      allure = hi >= lo ? 'en tenant tes enveloppes' : 'en gardant ton rythme actuel',
      sur = (Z) => {
        let mn = Infinity,
          k = -1;
        for (let j = Z.length - 1; j >= 0; j--) {
          mn = Math.min(mn, Z[j]);
          if (mn - v >= 0) k = j;
          else break;
        }
        return k;
      },
      k = sur(m.traj.A),
      fin = 'juste avant la paye ' + du(m.payeLe(mp)),
      pl = oui || si ? null : deCote(v);
    return {
      gros: v,
      verdict: oui ? 'oui' : si ? 'juste' : 'non',
      court: oui ? 'oui' : si ? 'oui, ' + si : 'non',
      phrase:
        (oui
          ? '<b>Oui' + (tard ? ', ' + quand : '') + '.</b> '
          : si
            ? '<b>Oui, ' + (tard ? quand + ', ' : '') + si + '.</b> '
            : '<b>Pas ' + le.nom + '.</b> ') +
        (oui || si
          ? maj(quoi) +
            P(v) +
            ' ' +
            (tard ? 'après la paye ' + du(d) : le.nom) +
            ' : tu finirais avec ' +
            entre(lo - v, hi - v) +
            ' ' +
            fin +
            '.' +
            (tard ? ' Plus tôt, ça ne passe pas.' : '')
          : L.length > 1
            ? mieux < 0
              ? 'Même sans rien acheter, au meilleur moment (' +
                b.fml(d.slice(0, 7)) +
                ') et ' +
                allure +
                ', ton compte descendrait déjà ' +
                bas(mieux) +
                ' ' +
                fin +
                '.'
              : maj(quoi) +
                P(v) +
                ", c'est trop : même au meilleur moment (" +
                b.fml(d.slice(0, 7)) +
                ') et ' +
                allure +
                ', ton compte descendrait ' +
                bas(mieux - v) +
                ' ' +
                fin +
                '.'
            : mieux < 0
              ? 'Même sans rien acheter et ' + allure + ', ton compte descendrait déjà ' + bas(mieux) + ' ' + fin + '.'
              : maj(quoi) + P(v) + ", c'est trop : même " + allure + ', ton compte descendrait ' + bas(mieux - v) + ' ' + fin + '.'),
      notes: [
        pl && pl.d <= le.b
          ? 'Sauf en mettant ' +
            P0(pl.s) +
            " de côté par jour dès maintenant : tu l'as le " +
            b.fjj(pl.d) +
            ', sans que ton compte en sorte plus bas.'
          : '',
        k >= 0
          ? 'Sans jamais repasser sous zéro ensuite : à partir ' + b.deM(m.traj.months[k]) + ', en tenant tes enveloppes.'
          : 'Même en tenant tes enveloppes, pas sans repasser sous zéro avant fin 2034.',
        si ? al.note : '',
        large ? 'Dans les deux cas, ça passe à partir de la paye ' + du(large.d) + '.' : ''
      ],
      ops: [],
      ligne: [T.auj, Math.min(T.N - 1, z + 15)],
      suites: [
        [
          'Et sur les années ?',
          avec(c, {m: 'si', le: null, prix: null, mots: [], ents: [], per: [], si: {dits: [{k: 'achat', v, m: d.slice(0, 7)}]}})
        ]
      ].concat(suites(c)),
      n: m.ops.length,
      prevu: true
    };
  }
  // « quand je pourrai m'acheter une télé à 400 € ? » : la date d'abord, aujourd'hui ensuite
  function quandLe(c, R) {
    const b = B(),
      m = M(),
      T = NEO.T,
      S = b.suites(m),
      v = c.prix,
      F = m.fdm,
      r = b.r2(F.reste - v),
      le = (d) => (b.diffDays(m.today, d) < 90 ? 'le ' + b.fjj(d) : 'en ' + b.fml(d.slice(0, 7)));
    if (!R || !S || R.verdict === 'oui')
      return R && R.phrase
        ? Object.assign(R, {court: 'dès maintenant', phrase: '<b>Dès maintenant.</b> ' + maj(R.phrase.replace(/^<b>Oui<\/b>, /, ''))})
        : R;
    const L = b.jugerAchatLe(m, v, 1, S.clair) || [],
      a = L.find((y) => y.verdict === 'oui');
    let si = null,
      oui = null;
    for (let k = m.payMois; !oui && T.idx(m.payeLe(k)) < T.N - 1; k = b.nextM(k)) {
      const d = m.payeLe(k);
      if (d <= m.today) continue;
      const x = essai(d, b.nextM(k), v);
      if (!si && !x.al.oui && x.al.si) si = x;
      if (x.al.oui) oui = x;
    }
    const x = si || oui,
      auj =
        R.verdict === 'juste'
          ? "Aujourd'hui, c'est juste : il te resterait " + P(r) + ' pour ' + b.plural(F.jours, 'jour') + '.'
          : "Aujourd'hui, c'est trop : il te " +
            (r >= 0 ? 'resterait ' + P(r) + ' pour ' + b.plural(F.jours, 'jour') : 'manquerait ' + P(-r) + ' avant ta paye') +
            '.',
      quoi = C.quoiA(c, nomDe(c)),
      ce = (quoi ? maj(quoi) : '') + P(v) + ' : ';
    // « en octobre 2029 » pour un casque à 80 € : vrai si rien ne change, mais ce n'est pas une réponse
    const pl = !a && (!x || b.diffDays(m.today, x.d) > 92) ? deCote(v) : null;
    if (pl && R.verdict === 'juste')
      return Object.assign(R, {
        court: 'dès maintenant, mais juste',
        phrase: R.phrase.replace(/^<b>Juste<\/b> :/, "<b>Dès maintenant, mais c'est juste</b> :"),
        notes: ['Plus tranquille : ' + P0(pl.s) + " de côté par jour, et tu l'as " + le(pl.d) + '.'].concat(R.notes || [])
      });
    if (pl)
      return Object.assign(R, {
        court: le(pl.d),
        verdict: 'juste',
        phrase:
          '<b>' +
          maj(le(pl.d)) +
          ', en mettant ' +
          P0(pl.s) +
          ' de côté par jour.</b> ' +
          (quoi ? maj(quoi) + P(v) + ' : tu' : 'Tu') +
          ' dépenserais ' +
          P(b.r2(pl.pj - pl.s)) +
          ' par jour au lieu de ' +
          P(pl.pj) +
          ", et ton compte n'en sortirait pas plus bas. Sans rien changer, " +
          (x ? 'pas avant ' + b.fml(x.d.slice(0, 7)) : 'pas avant fin 2034') +
          " : ton budget n'a pas de marge d'ici là. " +
          auj,
        notes: trou(pl.d)
          .map(
            (d) =>
              'Achat ou pas, ton compte passe sous zéro ' +
              le(d) +
              ', même en tenant tes enveloppes : ces ' +
              P0(pl.s) +
              " par jour serviraient d'abord à ça."
          )
          .concat((R.notes || []).filter((t) => !/^(?:Le premier jour où|À la paye, tu|Pour que ça passe)/.test(t))),
        act: R.act
      });
    return Object.assign(R, {
      court: a ? le(a.date) : x ? le(x.d) + (si ? ', ' + si.al.si : '') : 'pas avant fin 2034',
      verdict: a || oui || si ? 'juste' : 'non',
      phrase: a
        ? '<b>' +
          maj(le(a.date)) +
          '</b>' +
          (a.apres && a.t === S.payes[0] ? ', une fois ta paye arrivée' : '') +
          '. ' +
          maj(quoi) +
          P(v) +
          ', ça passe ce jour-là. ' +
          auj
        : x
          ? '<b>' +
            maj(le(x.d)) +
            (si ? ', ' + si.al.si : '') +
            '.</b> ' +
            ce +
            "si tu l'achètes juste après ta paye, il te resterait " +
            P0(x.mieux - v) +
            ' juste avant la suivante. ' +
            (si
              ? oui
                ? 'Aux deux allures, ça passe ' + le(oui.d) + '. '
                : (si.hi >= si.lo ? 'À ton rythme actuel' : 'Avec tes enveloppes') + ', pas avant fin 2034. '
              : '') +
            auj
          : '<b>Pas avant fin 2034.</b> ' + ce + 'même au meilleur moment, ton compte passerait sous zéro. ' + auj,
      notes: (R.notes || []).filter((t) => !/^(?:Le premier jour où|À la paye, tu)/.test(t)),
      act: x && !a ? null : R.act
    });
  }
  // « combien il me resterait si j'achète un pull à 25 € ? » : ce qui reste d'abord, le verdict ensuite
  function resteLe(c, R) {
    const b = B(),
      F = M().fdm,
      r = b.r2(F.reste - c.prix);
    if (!R || !R.phrase || !R.verdict) return R;
    const h = R.phrase,
      i = Math.max(h.lastIndexOf(' Il te resterait '), h.lastIndexOf(' Il te manquerait '));
    return Object.assign(R, {
      gros: r,
      court: r >= 0 ? b.eur(r) : 'il manquerait ' + b.eur(-r),
      phrase:
        (r >= 0
          ? '<b>Il te resterait ' +
            P(r) +
            '</b>' +
            (F.jours > 1
              ? ' pour ' + b.plural(F.jours, 'jour') + ', soit ' + P(b.r2(r / F.jours)) + ' par jour au lieu de ' + P(F.parJour)
              : " pour aujourd'hui") +
            '. '
          : '<b>Il te manquerait ' + P(-r) + '</b> avant ta paye. ') + (i > 0 ? h.slice(0, i) : h)
    });
  }
  const aujourdhui = C.REP.acheter;
  C.REP.acheter = (c) => {
    if (!c.le && c.quand) return quandLe(c, aujourdhui(c));
    if (!c.le && c.restant) return resteLe(c, aujourdhui(c));
    if (!c.le) {
      const R = aujourdhui(c);
      if (R && c.passe) R.notes = [maj(c.passe) + ", c'est passé : je regarde pour aujourd'hui."].concat(R.notes || []);
      return R;
    }
    const X = loin(c.le) ? null : choisir(c);
    return X ? proche(c, X) : lointain(c);
  };

  // « et si j'achète ça en mars ? » : ses années, et d'abord si ce mois-là le supporte
  const etsi = C.REP.si;
  if (etsi)
    C.REP.si = (c) => {
      const R = etsi(c),
        d = c.si && (c.si.dits || []).length === 1 ? c.si.dits[0] : null,
        m = d && d.k === 'achat' && d.v > 0 && !d.fixe && /^\d{4}-\d\d$/.test(d.m || '') ? d.m : '';
      if (!R || !m || M().aveugle || m <= M().cur || NEO.T.idx(m + '-01') >= NEO.T.N - 1) return R;
      const le = {a: m + '-01', b: B().mdate(m, 31), nom: 'en ' + B().fml(m)},
        k = avec(c, {m: 'acheter', prix: d.v, le, si: null, mots: [], ents: []}),
        X = C.REP.acheter(k);
      if (X && X.phrase) {
        R.notes = [X.phrase].concat(R.notes || []);
        R.suites = [['Est-ce que ça passe ?', k]].concat(R.suites || []).slice(0, 5);
      }
      return R;
    };

  /* « je peux sortir samedi ? », « je peux partir en août ? » : une envie sans prix, mais avec son jour. Jusqu'où, ce jour-là */
  const envie = C.REP.envie;
  C.REP.envie = (c) => {
    // « partir en week-end le mois prochain » : le voyage, puis sa date
    const t0 = C.norm(c.q || ''),
      wk = / (?:en|un|pour un) week end /,
      r = c.q && ((wk.test(t0) && date(t0.replace(wk, ' '))) || date(t0));
    if (!r) return envie(c);
    const b = B(),
      m = M(),
      R = envie(c),
      le = r.le,
      S = m.aveugle ? null : b.suites(m),
      A = Math.max(0, b.diffDays(m.today, le.a)),
      // dans un mois entier, c'est la paye de ce mois-là qui compte
      p = S && A < b.diffDays(m.today, le.b) ? S.payes.find((x) => x >= A && x <= b.diffDays(m.today, le.b)) : null,
      t = p == null ? A : p,
      X = S && t <= S.clair && (b.jugerAchatLe(m, 1, t, t) || [])[0];
    R.suites = R.suites.map((x) => (x[1] && x[1].m === 'acheter' ? [x[0], avec(x[1], {le})] : x));
    if (/^<b>Donne-moi un prix/.test(R.phrase) || !X) {
      if (/^<b>Donne-moi un prix/.test(R.phrase) || !m.aveugle)
        Object.assign(R, {
          gros: null,
          court: 'donne-moi un prix',
          phrase: '<b>Donne-moi un prix</b>, je te dis si ça passe ' + le.nom + '.',
          notes: []
        });
      return R;
    }
    if (!X.apres) {
      R.phrase = R.phrase
        .replace(/^<b>Ça dépend du prix\.<\/b> Jusqu/, '<b>Ça dépend du prix.</b> ' + maj(le.nom) + ', jusqu')
        .replace('ça rentre dans ta journée', 'ça rentre dans ton budget du jour');
      return R;
    }
    // après la paye : le prix le plus haut sans danger, ou ton budget du jour
    let a = 0,
      z = Math.max(0, X.reste);
    if (X.sans <= b.SUR)
      for (let i = 0; i < 12; i++) {
        const v = (a + z) / 2;
        if (b.jugerAchatLe(m, v, t, t)[0].risque <= b.SUR) a = v;
        else z = v;
      }
    const oui = Math.max(a, X.part);
    return Object.assign(R, {
      gros: oui,
      court: oui > 0 ? "jusqu'à " + P0(Math.floor(oui)) : 'pas ' + le.nom,
      phrase:
        oui > 0
          ? '<b>Ça dépend du prix.</b> ' +
            maj(le.nom) +
            ", jusqu'à environ <b>" +
            P0(Math.floor(oui)) +
            '</b>, oui : ' +
            (a > X.part ? 'tu ne prends pas de risque avant la paye suivante.' : 'ça rentre dans ton budget du jour.') +
            (a < X.part * 3 ? " Jusqu'à <b>" + P0(Math.floor(X.part * 3)) + "</b>, en ne dépensant rien d'autre pendant 3 jours." : '')
          : '<b>Pas ' + le.nom + '.</b> À ton rythme habituel, il ne te restera plus rien avant la paye suivante, le ' + b.fj(X.paye) + '.',
      notes: [
        R.notes && R.notes[0] && !/journée|jours de budget|trop avant/.test(R.notes[0]) ? R.notes[0] : '',
        "Je compte ta paye, tout ce qui doit tomber, et tes dépenses habituelles d'ici là."
      ]
    });
  };

  /* ---------- 4. changer le jour du bout du doigt ---------- */
  function choix(c) {
    const b = B(),
      m = M(),
      mo = b.nextM(m.payMois),
      L = [
        ["Aujourd'hui", null],
        ['Demain', jour(b.addDays(m.today, 1), 'demain')],
        ['Ce week-end', (date(' ce week end ') || {}).le],
        ['Juste après ta paye', apresPaye()],
        [maj(b.fml(mo).split(' ')[0]), {a: mo + '-01', b: b.mdate(mo, 31), nom: 'en ' + b.fml(mo)}],
        [maj(b.fml(b.nextM(mo)).split(' ')[0]), {a: b.nextM(mo) + '-01', b: b.mdate(b.nextM(mo), 31), nom: 'en ' + b.fml(b.nextM(mo))}],
        [
          'Dans un an',
          {
            a: +m.cur.slice(0, 4) + 1 + m.cur.slice(4) + '-01',
            b: b.mdate(+m.cur.slice(0, 4) + 1 + m.cur.slice(4), 31),
            nom: 'en ' + b.fml(+m.cur.slice(0, 4) + 1 + m.cur.slice(4))
          }
        ]
      ];
    return L.filter((x) => x[1] !== undefined).map((x) => [
      x[0],
      avec(c, {le: x[1], per: []}),
      c.le ? !!x[1] && x[1].nom === c.le.nom : !x[1]
    ]);
  }
  NEO.plusTard = {lire, date, loin, tenu, choix, prevue, apresPaye: (c) => ['Juste après ma paye ?', avec(c, {le: apresPaye(), per: []})]};
})();
