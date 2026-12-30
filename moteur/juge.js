'use strict';
/* Le juge : un deuxième moteur, écrit autrement, qui refait les chiffres du premier et dit s'ils tombent d'accord.

   Le premier (app.js) compte comme toi : il prend les opérations d'un mois ou d'un poste, et fait la somme.
   Celui-ci tient une comptabilité en partie double, comme un cabinet comptable. Chaque opération est écrite deux
   fois : une fois dans le compte de ta banque, une fois dans le compte de ce qu'elle a payé. Ensuite :
     - un poste du mois est la différence entre deux lectures du même compte, pas une somme refaite ;
     - tes soldes se lisent à l'envers, en remontant le temps depuis la fin de chaque mois ;
     - l'avenir avance jour après jour, en demandant « qu'est-ce qui tombe aujourd'hui ? » ;
     - tout est en centimes entiers, et le calendrier est tourné page après page : ni virgule, ni horloge.
   Les deux lisent les mêmes données et suivent les mêmes règles. Ils ne partagent aucune ligne de calcul.
   Aucun réseau, aucune donnée ici. window.JUGE = {livre, comparer, enqueter, calendrier, centimes} */
(function () {
  /* ---------- 1. le calendrier, page après page ---------- */
  const LONG = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const bissextile = (a) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
  const deux = (x) => (x < 10 ? '0' : '') + x;
  const FIN = '2034-12';

  function reculer(mois, k) {
    let a = +mois.slice(0, 4),
      m = +mois.slice(5, 7);
    while (k-- > 0) {
      m--;
      if (!m) {
        m = 12;
        a--;
      }
    }
    return a + '-' + deux(m);
  }
  function calendrier(debut, fin) {
    const C = {jours: [], mois: [], page: new Map(), rang: new Map()};
    let a = +debut.slice(0, 4),
      m = +debut.slice(5, 7);
    const af = +fin.slice(0, 4),
      mf = +fin.slice(5, 7);
    while (a < af || (a === af && m <= mf)) {
      const nb = m === 2 && bissextile(a) ? 29 : LONG[m - 1],
        nom = a + '-' + deux(m),
        rang = C.mois.length;
      C.rang.set(nom, rang);
      C.mois.push({nom, premier: C.jours.length, dernier: C.jours.length + nb - 1, nb});
      for (let j = 1; j <= nb; j++) {
        C.page.set(nom + '-' + deux(j), C.jours.length);
        C.jours.push({date: nom + '-' + deux(j), m: rang, j});
      }
      m++;
      if (m > 12) {
        m = 1;
        a++;
      }
    }
    return C;
  }

  /* ---------- 1 bis. les jours où une banque travaille ----------
     Repère : le 1er janvier 2024 était un lundi. Pâques vient de la règle de Gauss (valable de 1900 à 2099), pas de la méthode de la page. */
  function banquier(C) {
    const lundi = C.page.get('2024-01-01'),
      F = (C.ferme = new Uint8Array(C.jours.length));
    C.jours.forEach((x, i) => {
      if ((((i - lundi) % 7) + 7) % 7 > 4) F[i] = 1;
      if (['01-01', '05-01', '12-25', '12-26'].includes(x.date.slice(5))) F[i] = 1;
    });
    C.mois.forEach((M) => {
      if (!M.nom.endsWith('-03')) return;
      const a = +M.nom.slice(0, 4),
        d = (19 * (a % 19) + 24) % 30,
        e = (2 * (a % 4) + 4 * (a % 7) + 6 * d + 5) % 7,
        tard = e === 6 && (d === 29 || (d === 28 && a % 19 > 10)) ? 7 : 0,
        dimanche = M.premier + 21 + d + e - tard; // le 22 mars au plus tôt
      F[dimanche - 2] = F[dimanche + 1] = 1;
    });
    // le plus vieux jour d'un paiement par carte encore en route, k jours en arrière : un férié tombé entre lundi et vendredi en ajoute un.
    // Je les compte d'avance, jour après jour, puis je soustrais
    const H = new Uint16Array(C.jours.length + 1);
    C.jours.forEach((x, i) => {
      H[i + 1] = H[i] + (F[i] && (((i - lundi) % 7) + 7) % 7 < 5 ? 1 : 0);
    });
    C.recul = (i, k) => {
      let j = Math.max(0, i - k);
      while (j > 0 && i - j - (H[i + 1] - H[j]) < k) j--;
      return j;
    };
    C.suivant = (i) => {
      while (F[i]) i++;
      return i;
    };
    // le rang d'un jour : je compte un à un les jours travaillés, depuis le début du mois, ou jusqu'à sa fin si la paye est venue en avance
    C.rangDe = (i) => {
      const {j, m} = C.jours[i],
        avance = j >= 25;
      let k = 0;
      for (let x = avance ? i : C.mois[m].premier; x <= (avance ? C.mois[m].dernier : i); x++) k += 1 - F[x];
      return avance ? -Math.max(1, k) : Math.max(1, k);
    };
    C.auRang = (m, r) => {
      let x = C.mois[m].premier + (r > 0 ? -1 : 0);
      for (let k = Math.abs(r); k > 0; k -= 1 - F[x]) x += r > 0 ? 1 : -1;
      return x;
    };
  }

  /* ---------- 2. l'argent, en centimes entiers ---------- */
  function centimes(v) {
    if (typeof v === 'number') return Math.round(v * 100);
    const t = String(v == null ? '' : v)
      .trim()
      .match(/^([-+]?)(\d+)(?:[.,](\d+))?/);
    if (!t) return 0;
    const c = +t[2] * 100 + Math.round(+('0.' + (t[3] || '0')) * 100);
    return t[1] === '-' ? -c : c;
  }
  // une division au centime. Pile entre deux centimes, les deux réponses sont bonnes : je suis alors le premier moteur (temoin, en euros)
  function arrondi(haut, bas, temoin) {
    const q = Math.floor(haut / bas),
      r = haut - q * bas;
    if (Math.abs(2 * r - bas) < 1e-7 * bas) {
      const t = temoin == null ? NaN : Math.round(temoin * 100);
      return t === q ? q : q + 1;
    }
    return 2 * r > bas ? q + 1 : q;
  }

  /* ---------- 3. les opérations, avec ce que tu as dit depuis ---------- */
  const SANS_NOM = 'À identifier';
  const jour10 = (s) => String(s == null ? '' : s).slice(0, 10);

  function ligneDe(t) {
    return {
      id: t.id || '',
      date: jour10(t.date),
      banque: jour10(t.date_banque || t.date),
      mois: jour10(t.date_banque || t.date).slice(0, 7),
      lib: String(t.libelle || ''),
      c: centimes(t.montant),
      cat: t.categorie || SANS_NOM,
      page: t.source === 'page',
      robot: t.source === 'banque',
      etat: '', // ce que ta banque, lue en direct, dit de ce paiement : « passe » ou « attend »
      mail: t.source === 'alerte',
      releve: t.source === 'relevé',
      dit: t.precision_evan || '',
      prov: !!t.provisoire,
      sauf: t.sauf || [],
      evan: t.modifie_par === 'Evan',
      clos: false,
      lue: t.reconnue || '', // une ligne que la page a lue dans ton solde, faute de détail
      vue: t.vuLe || ''
    };
  }
  function lire(E, clos, C) {
    const vieux = [],
      S = (E.brut.soldes || []).map((s) => ({
        id: s.id,
        date: String(s.date || ''),
        c: centimes(s.solde),
        banque: s.solde_banque != null ? centimes(s.solde_banque) : null,
        // donné par ta banque entre minuit et 9 h 59 : le solde de la veille au soir
        nuit: +(String(s.heure || '').match(/^\d\d/) || ['24'])[0] < 10 && !/^(toi|evan)/i.test(String(s.source || ''))
      }));
    (E.brut.historique || []).forEach((h) =>
      (h.operations || []).forEach((o) =>
        vieux.push({
          id: '',
          date: jour10(o.date),
          banque: jour10(o.date),
          mois: String(h.mois),
          lib: String(o.libelle || ''),
          c: centimes(o.montant),
          cat: o.categorie || 'Autre',
          clos: true
        })
      )
    );
    let T = (E.brut.transactions || []).map(ligneDe);
    const ecart = (x, y) => Math.abs((C.page.get(jour10(x)) || 0) - (C.page.get(jour10(y)) || 0));

    // ce que le robot de la banque a lu et qui n'est pas encore dans tes données
    const q = E.banque || {};
    if (q.ops && Array.isArray(q.ops.operations) && q.etat && q.etat.dernier) {
      const compte = ((q.etat.comptes || []).filter((x) => x.principal)[0] || {}).id,
        deja = new Set();
      // deux lignes de la banque ne sont jamais la même, et une ligne ne sert qu'une fois
      q.ops.operations.forEach((o) => [o.id, o.connue].forEach((x) => x && deja.add(x)));
      const suit = (t, o) => {
        if (t) t.etat = o.en_attente ? 'attend' : 'passe';
      };
      q.ops.operations.forEach((o) => {
        if ((compte && o.compte !== compte) || clos.has(String(o.date_banque).slice(0, 7))) return;
        const la = T.filter((t) => t.id && (t.id === o.connue || t.id === o.id))[0];
        suit(la, o);
        if (la || o.connue) return;
        const j = T.find(
          (t) =>
            !t.prov &&
            !t.page &&
            !deja.has(t.id) &&
            t.c === centimes(o.montant) &&
            Math.min(ecart(t.banque, o.date_banque), ecart(t.date, o.date)) <= 4
        );
        if (j) {
          deja.add(j.id);
          suit(j, o);
          return;
        }
        T.push(
          ligneDe({
            id: o.id,
            date: o.date,
            date_banque: o.date_banque,
            libelle: o.marchand || o.libelle,
            montant: o.montant,
            categorie: o.categorie,
            source: 'banque',
            provisoire: !!o.en_attente
          })
        );
        suit(T[T.length - 1], o);
      });
      const L = q.ops.soldes || [],
        s = L.find((x) => x.principal) || L[0],
        connu = S.reduce((m, x) => (x.date >= m ? x.date : m), '');
      if (s && String(s.date) >= jour10(connu)) S.push({id: 'banque-direct', date: String(s.date), c: centimes(s.montant), banque: null});
    }

    // tes gestes sur la page, dans l'ordre où tu les as faits
    (E.envois || []).forEach((e) => {
      const d = e.data || {};
      if (e.type === 'categorie') {
        const t = d.id ? T.find((x) => x.id === d.id) : null;
        if (t) t.cat = d.categorie;
        else
          vieux.forEach((o) => {
            if (o.date === d.date && o.c === centimes(d.montant) && o.lib === d.libelle) o.cat = d.categorie;
          });
      } else if (e.type === 'depense') {
        T.push(
          ligneDe({
            id: e.id,
            date: d.date,
            libelle: d.libelle || 'Dépense saisie sur la page',
            montant: -Math.abs(centimes(d.montant)) / 100,
            categorie: d.categorie,
            source: 'page',
            provisoire: true,
            sauf: d.sauf
          })
        );
      } else if (e.type === 'annule') T = T.filter((t) => t.id !== d.id || !(t.page || t.prov));
      else if (e.type === 'solde' && d.solde != null)
        S.push({id: e.id, date: E.dateDe(e.at), c: centimes(d.solde), banque: centimes(d.solde)});
    });

    // une dépense dite par toi s'efface quand la banque la montre : même montant, de la veille à quatre jours après
    const dites = T.filter((t) => t.page || (t.prov && !t.robot)),
      vues = T.filter((t) => !dites.includes(t)),
      couples = [];
    dites.forEach((t, a) =>
      vues.forEach((x, b) => {
        const k = C.page.get(x.date) - C.page.get(t.date);
        if (x.c === t.c && k >= -1 && k <= 4 && !t.sauf.includes(x.id))
          couples.push([Math.abs(k), a, b, t.cat !== SANS_NOM && x.cat !== SANS_NOM && t.cat !== x.cat ? 1 : 0]);
      })
    );
    // à prix égal, celle du même poste d'abord, puis la plus proche en date
    couples.sort((x, y) => x[3] - y[3] || x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
    const finies = new Set(),
      prises = new Set();
    couples.forEach(([, a, b]) => {
      if (finies.has(a) || prises.has(b)) return;
      finies.add(a);
      prises.add(b);
      if (dites[a].cat !== SANS_NOM && !vues[b].evan) vues[b].cat = dites[a].cat;
    });
    const parties = new Set(Array.from(finies, (a) => dites[a]));
    T = T.filter((t) => !parties.has(t) && !clos.has(t.mois));
    // les lignes que l'autre moteur a lues dans ton solde : je les prends comme il les donne, et je les vérifie une à une plus loin
    const lues = E.lues || {};
    (lues.vues || []).forEach((v) => {
      const t = T.find((x) => x.id === v.id);
      if (t) {
        t.page = t.prov = false;
        t.vue = v.le;
      }
    });
    return {vieux, recentes: T.concat((lues.lignes || []).map(ligneDe)), soldes: S};
  }

  /* ---------- 4. dans quel compte va l'argent ----------
   La première lettre dit le genre : B banque, E tes autres comptes, P prêts et dettes, J projets, D dépenses, G ce que tu gagnes. */
  function planComptable(R, enveloppes) {
    const groupe = new Map();
    R.groupes.forEach((g) =>
      g.cats.forEach((c) => {
        if (!groupe.has(c)) groupe.set(c, g.nom);
      })
    );
    const vie = R.groupes[1].nom,
      reste = R.groupes[4].nom,
      fixes = R.groupes[0].nom;
    enveloppes.forEach((e) => {
      if (e.type === 'variable' && !groupe.has(e.categorie)) groupe.set(e.categorie, vie);
    });
    if (R.enfant && !groupe.has(R.enfant)) groupe.set(R.enfant, vie);
    const gains = new Set(R.gains.concat(['Chèques encaissés'])),
      projets = new Set(R.projets);
    return {
      vie,
      reste,
      fixes,
      projets,
      groupe: (cat) => groupe.get(cat) || (/^Virements à [A-ZÀ-Ý]/.test(cat) ? vie : reste),
      compte(cat, c) {
        const mot = cat.toLowerCase();
        if (mot.includes('virement interne')) return 'E' + cat;
        if (mot.startsWith('prêt')) return 'P' + cat;
        if (c > 0)
          return gains.has(cat) || mot.split(/[^a-zà-ÿ]/)[0].replace(/s$/, '') === 'aide'
            ? 'G' + cat
            : (projets.has(cat) ? 'J' : 'D') + cat;
        return cat === 'Remboursement' ? 'P' + cat : (projets.has(cat) ? 'J' : 'D') + cat;
      }
    };
  }

  /* ---------- 5. le grand livre ---------- */
  function livre(E) {
    const B = E.brut,
      R = E.regles,
      clos = new Map((B.historique || []).map((h) => [String(h.mois), h]));
    const cur = E.jour.slice(0, 7),
      mois0 = Array.from(clos.keys())
        .concat(
          (B.transactions || []).map((t) => jour10(t.date_banque || t.date).slice(0, 7)),
          [cur]
        )
        .filter((m) => /^\d{4}-\d{2}$/.test(m))
        .sort()[0];
    const C = calendrier(reculer(mois0, 3), FIN);
    banquier(C);
    const plan = planComptable(R, B.enveloppes || []);
    const L = {
      C,
      plan,
      jour: E.jour,
      lues: E.lues && E.lues.lignes ? E.lues : null,
      cur,
      auj: C.page.get(E.jour),
      zero: C.mois[C.rang.get(mois0)].premier,
      mois0: C.rang.get(mois0),
      moisCur: C.rang.get(cur),
      clos,
      regles: R,
      bizarres: []
    };
    const {vieux, recentes, soldes} = lire(E, clos, C);

    // les écritures : le jour du mois comptable, dans l'ordre
    L.lignes = vieux
      .concat(recentes)
      .map((o) => {
        const m = C.rang.get(o.mois),
          M = C.mois[m],
          vrai = C.page.get(o.date),
          fin = m === L.moisCur ? L.auj : M.dernier;
        if (vrai == null) L.bizarres.push({quoi: 'date impossible', o});
        return {
          o,
          m,
          vrai: vrai == null ? M.premier : vrai,
          i: Math.max(M.premier, Math.min(fin, vrai == null ? M.premier : vrai)),
          c: o.c,
          cat: o.cat,
          compte: plan.compte(o.cat, o.c),
          dite: o.page || o.prov || false
        };
      })
      .sort((x, y) => x.i - y.i || x.vrai - y.vrai);

    // chaque écriture va dans deux comptes ; à la fin de chaque mois, je photographie tous les compteurs
    const nb = L.moisCur + 2,
      comptes = (L.comptes = new Map());
    const compte = (cle) => {
      let x = comptes.get(cle);
      if (!x)
        comptes.set(
          cle,
          (x = {
            cle,
            genre: cle[0],
            nom: cle.slice(1) || 'Banque',
            debit: new Float64Array(nb),
            credit: new Float64Array(nb),
            fois: new Float64Array(nb),
            d: 0,
            k: 0,
            f: 0,
            lignes: []
          })
        );
      return x;
    };
    const banque = compte('B'),
      depart = clos.has(C.mois[L.mois0].nom) ? centimes(clos.get(C.mois[L.mois0].nom).solde_debut) : 0;
    banque.d = depart;
    compte('O').k = depart; // l'ouverture : ce que tu avais au tout début
    comptes.get('O').nom = 'Ouverture';
    let p = 0;
    for (let m = 0; m <= L.moisCur; m++) {
      for (; p < L.lignes.length && L.lignes[p].m === m; p++) {
        const x = L.lignes[p],
          y = compte(x.compte),
          v = Math.abs(x.c);
        if (x.c < 0) {
          y.d += v;
          y.f++;
          banque.k += v;
        } else {
          y.k += v;
          banque.d += v;
        }
        y.lignes.push(x);
        x.solde = banque.d - banque.k;
      }
      comptes.forEach((y) => {
        y.debit[m + 1] = y.d;
        y.credit[m + 1] = y.k;
        y.fois[m + 1] = y.f;
      });
    }
    if (p < L.lignes.length) L.bizarres.push({quoi: "opération après aujourd'hui", o: L.lignes[p].o});
    // ce qui est passé dans un compte pendant un mois = deux lectures du compteur, et leur différence
    L.debit = (cle, m) => {
      const y = comptes.get(cle);
      return y ? y.debit[m + 1] - y.debit[m] : 0;
    };
    L.credit = (cle, m) => {
      const y = comptes.get(cle);
      return y ? y.credit[m + 1] - y.credit[m] : 0;
    };
    L.lu = (cle, m) => {
      const y = comptes.get(cle);
      return y ? [y.debit[m] - y.credit[m], y.debit[m + 1] - y.credit[m + 1]] : [0, 0];
    };
    L.poste = (cat, m) => ['D', 'J'].reduce((s, g) => s + L.debit(g + cat, m) - L.credit(g + cat, m), 0);
    L.balance = () => {
      const T = {debit: 0, credit: 0, comptes: []};
      comptes.forEach((y) => {
        T.debit += y.d;
        T.credit += y.k;
        T.comptes.push(y);
      });
      return T;
    };

    L.lue = recentes
      .filter((t) => !t.page && !t.prov)
      .map((t) => t.banque)
      .concat(soldes.map((s) => jour10(s.date)))
      .filter((d) => C.page.has(d) && C.page.get(d) <= L.auj)
      .reduce((a, d) => Math.max(a, C.page.get(d)), -1);
    if (L.lue < 0) L.lue = L.auj;
    soldeDuJour(L, soldes, recentes);
    photographies(L);
    remonter(L);
    paye(L, B);
    L.abos = abonnements(L, L.lignes, L.moisCur, L.auj, L.lue);
    L.habitude = habitude(L);
    L.brut = B;
    L.envois = E.envois;
    calendrierDesPaiements(L, B);
    finDeMois(L, B, E.temoin);
    avenir(L, B, E.temoin);
    dettes(L, B);
    matins(L, soldes);
    return L;
  }

  /* ---------- 5 bis. les soldes du matin ---------- */
  /* Un paiement manque-t-il encore au solde du jour i ? 2 : à coup sûr ; 1 : peut-être ; 0 : non.
     Le solde de la nuit ne sait rien du jour qui commence. Ta banque ne débite une carte qu'un jour travaillé, jamais celui de l'achat ; un
     virement instantané, une somme reçue ou un débit daté par ton relevé ne traînent pas. */
  function manqueAu(C, o, i, nuit, k) {
    const achat = C.page.get(o.date),
      b = C.page.get(o.banque);
    if (b >= i) return b > i || nuit ? 2 : 1;
    if (o.c > 0 || (o.releve && b > achat) || /\b(wero|vir inst)\b/i.test(o.lib) || b < C.recul(i, k)) return 0;
    const carte = o.mail && b === achat && !/^\s*(vir|wero|retrait|prlv|pr[eé]l|ch[eè]que|frais|cotis)/i.test(o.lib);
    return carte && nuit && C.suivant(achat + 1) >= i ? 2 : 1;
  }
  // toutes les sommes qu'on peut faire avec une partie d'une liste : l'argent reçu d'abord, puis les dépenses, sans dépasser le but
  function sommesJusque(liste, but) {
    const S = new Set([0]);
    liste
      .slice()
      .sort((a, b) => b - a)
      .forEach((c) => Array.from(S).forEach((v) => (c > 0 || v + c >= but) && S.add(v + c)));
    return S;
  }
  /* Quand ta banque ne donne que ton solde, l'autre moteur lit dedans ce qui est parti. Je ne refais pas son raisonnement : je contrôle ses lignes.
   Chaque matin, ton livre doit retomber sur le solde de ta banque, à des paiements par carte de sept jours au plus près (fériés en plus), et
   à un ou deux qui traînent depuis plus longtemps, douze jours au plus ;
   et chaque ligne reconnue doit ressembler à ce que tu devais vraiment payer, ou à ta paye. */
  function matins(L, soldes) {
    L.matins = [];
    L.preuves = [];
    if (!L.lues || !L.lues.depuis) return;
    const C = L.C,
      page = (d) => (C.page.has(d) ? C.page.get(d) : -1),
      depart = L.comptes.get('O').k,
      vraies = L.lignes.filter((x) => !x.dite);
    const vuLe = (x) => page(x.o.lue || x.o.vue ? x.o.vue : x.o.banque),
      jours = new Map();
    soldes.forEach((s) => jours.set(jour10(s.date), s));
    jours.forEach((s, d) => {
      const i = page(d);
      if (d <= L.lues.depuis || i > L.auj || i < 0) return;
      const dit = s.banque != null ? s.banque : s.c,
        livre = vraies.reduce((t, x) => (vuLe(x) <= i ? t + x.c : t), depart),
        ouverts = vraies
          .filter((x) => !x.o.lue && !x.o.vue && !x.o.clos && vuLe(x) <= i)
          .map((x) => ({c: x.c, q: manqueAu(C, x.o, i, s.nuit, 12), vieux: vuLe(x) < C.recul(i, 7)}))
          .filter((x) => x.q);
      // ce qui manque à coup sûr, plus la somme qui tombe le plus près. Si rien ne tombe juste, je ne tiens plus rien pour sûr
      const essai = (sur) => {
        const libres = ouverts.filter((x) => !sur || x.q === 1),
          fixe = ouverts.reduce((t, x) => t + (libres.includes(x) ? 0 : x.c), 0),
          but = livre - dit - fixe,
          S = Array.from(
            sommesJusque(
              libres.filter((x) => !x.vieux).map((x) => x.c),
              but
            )
          ),
          // ceux de plus d'une semaine sont très rares : aucun, un, ou deux à la fois, jamais plus
          V = libres.filter((x) => x.vieux).map((x) => x.c),
          traine = [0].concat(V, ...V.map((c, k) => V.slice(k + 1).map((d) => c + d)));
        let mieux = 0;
        for (let k = 0; k < traine.length && mieux !== but; k++)
          mieux = S.reduce((a, v) => (Math.abs(but - v - traine[k]) < Math.abs(but - a) ? v + traine[k] : a), mieux);
        return fixe + mieux;
      };
      let route = essai(true);
      const autre = livre - route === dit ? route : essai(false);
      if (livre - autre === dit) route = autre;
      L.matins.push({i, dit, livre: livre - route});
    });
    L.lues.lignes.forEach((o, k) => {
      const c = Math.abs(centimes(o.montant)),
        le = page(jour10(o.vuLe)),
        [genre, qui, prix] = String(o.reconnue).split(':');
      let bon = true;
      if (genre === 'due') {
        const e = L.sommes.find((x) => String(x.id || x.nom) === String(o.reconnue).slice(4));
        bon = !!e && Math.abs(e.c - c) * 100 <= 7 * e.c && e.i <= le + 4 && (e.dette || e.i >= le - 45);
      } else if (genre === 'fixe') {
        // ce que ce poste prélevait dans les cinq mois d'avant le dernier jour où la banque a tout dit
        const sur = Math.min(le, page(L.lues.depuis)),
          avant = L.lignes.filter((x) => !x.o.lue && x.cat === qui && x.c < 0 && x.vrai < le && x.vrai > sur - 160),
          semblables = avant.filter((x) => Math.abs(-x.c - prix) * 100 <= 13 * prix),
          // un prix qui bouge s'éloigne un peu plus chaque mois : je le compare aussi à la facture d'avant
          pareille = L.preuves
            .filter((p) => p.bon && String(p.o.reconnue).startsWith(genre + ':' + qui + ':' + prix + ':') && p.o.vuLe < o.vuLe)
            .pop(),
          repere = pareille ? Math.abs(centimes(pareille.o.montant)) : +prix;
        bon = prix
          ? new Set(semblables.map((x) => x.m)).size >= 2 && Math.abs(c - repere) * 100 <= 17 * repere
          : (L.brut.enveloppes || []).some(
              (e) => e.type === 'fixe' && e.categorie === qui && Math.abs(centimes(e.budget) - c) * 100 <= 7 * centimes(e.budget)
            );
      } else if (genre === 'recu') {
        // ce que l'appli de ta carte resto promettait, moins ce que ta banque a déjà écrit à son nom depuis
        const p = L.brut.profil,
          x = ((Array.isArray(p) ? p[0] : p) || {}).carte_resto || {},
          r = (x.releves || []).filter((y) => jour10(y.date) === prix).pop(),
          deja = r
            ? L.lignes.reduce(
                (t, y) => (!y.o.lue && y.c > 0 && y.o.date >= prix && new RegExp(x.motif, 'i').test(y.o.lib) ? t + y.c : t),
                0
              )
            : 0;
        bon = !!r && o.montant > 0 && centimes(r.a_recevoir) - deja === c && jour10(o.vuLe) > prix;
      } else if (genre === 'paye') {
        const m = C.rang.get(qui),
          avant = L.lignes.filter((x) => x.compte === 'GRevenus' && !x.o.lue && x.c > 30000 && x.vrai < le).pop(),
          modeles = [L.payeDe[m]].concat(avant ? avant.c : []),
          i = page(jour10(o.date));
        bon = modeles.some((v) => Math.abs(v - c) * 100 <= 9 * v) && !C.ferme[i] && i >= C.mois[m].premier - 8 && i <= C.mois[m].dernier;
      }
      L.preuves.push({k, bon, o});
    });
  }

  /* ---------- 6. ton solde d'aujourd'hui ----------
   Du tout premier jour à aujourd'hui, sans reprendre à la dernière fin de mois comme le fait l'autre moteur. */
  function soldeDuJour(L, soldes, recentes) {
    const vraies = recentes.filter((t) => !t.page && !t.prov),
      dites = recentes.filter((t) => t.page || t.prov);
    const somme = (x) => x.reduce((s, t) => s + t.c, 0);
    const y = L.comptes.get('B');
    L.calcule = y.d - y.k - somme(dites);
    L.attendu = -somme(dites);
    const s = soldes.reduce((a, x) => (!a || x.date >= a.date ? x : a), null);
    L.dernier = s;
    if (!s) {
      L.solde = L.calcule - L.attendu;
      return;
    }
    const dit = s.banque != null ? s.banque : s.c,
      jour = jour10(s.date),
      manque = L.calcule - dit;
    L.banque = dit;
    L.ecart = dit - L.calcule;
    L.explique = manque === 0;
    if (!L.explique) {
      // l'écart est-il fait de paiements que la banque n'a pas encore passés ? Ceux qui manquent à coup sûr, puis toutes les sommes des autres
      const sd = L.C.page.get(jour),
        lue = s.id === 'banque-direct',
        // lue en direct, ta banque répond elle-même : passé, en attente, ou pas encore montré
        etat = vraies.map((t) => ({
          c: t.c,
          q: lue && t.etat ? (t.etat === 'attend' ? 2 : 0) : manqueAu(L.C, t, sd, s.nuit, lue ? 12 : 4)
        })),
        reste = manque - somme(etat.filter((x) => x.q === 2));
      L.explique = sommesJusque(
        etat.filter((x) => x.q === 1).map((x) => x.c),
        reste
      ).has(reste);
      // un paiement par carte peut traîner douze jours, fériés en plus : l'autre moteur dit lesquels, je refais l'addition
      if (!L.explique && L.lues) {
        const X = vraies.filter((t) => t.banque > jour || (L.lues.attente.includes(t.id) && manqueAu(L.C, t, sd, s.nuit, 12)));
        L.explique = somme(X) === manque;
      }
    }
    if (L.explique) {
      L.solde = L.calcule - L.attendu;
      return;
    }
    let des = jour;
    if (s.id === 'banque-direct') des = L.C.jours[L.C.page.get(jour) - 10].date;
    L.solde = s.c + somme(dites.filter((t) => t.prov && t.date >= des));
  }

  /* ---------- 7. chaque mois, chaque poste ---------- */
  function photographies(L) {
    L.mois = [];
    const cles = Array.from(L.comptes.keys()),
      de = (g) => cles.filter((k) => k[0] === g);
    for (let m = L.mois0; m <= L.moisCur; m++) {
      const s = (g, f) => de(g).reduce((t, k) => t + f(k, m), 0),
        X = {m, nom: L.C.mois[m].nom, groupes: {}, postes: {}};
      X.salaire = L.credit('GRevenus', m) + L.credit('GSalaire', m);
      X.extra = L.credit('GRevenus en plus', m);
      X.aides = s('G', L.credit) - X.salaire - X.extra;
      X.epargneIn = s('E', L.credit);
      X.epargneOut = s('E', L.debit);
      X.prets = s('P', L.credit);
      X.dettes = s('P', L.debit);
      X.projets = s('J', L.debit);
      X.dep = s('D', L.debit) - s('D', L.credit) - s('J', L.credit);
      X.nb = de('D').reduce((t, k) => {
        const y = L.comptes.get(k);
        return t + y.fois[m + 1] - y.fois[m];
      }, 0);
      cles.forEach((k) => {
        if (k[0] !== 'D' && k[0] !== 'J') return;
        const v = L.debit(k, m) - L.credit(k, m),
          cat = k.slice(1),
          g = L.plan.groupe(cat);
        if (L.debit(k, m) || L.credit(k, m)) {
          X.postes[cat] = (X.postes[cat] || 0) + v;
          X.groupes[g] = (X.groupes[g] || 0) + v;
        }
      });
      if (X.dettes) {
        const g = L.plan.groupe('Remboursement');
        X.groupes[g] = (X.groupes[g] || 0) + X.dettes;
      }
      L.mois[m] = X;
    }
  }

  /* ---------- 8. ton solde de chaque jour, en remontant le temps ---------- */
  function remonter(L) {
    const C = L.C,
      S = (L.soldes = new Float64Array(L.auj + 1)),
      depense = (L.depense = new Float64Array(L.auj + 1)),
      parJour = new Map();
    L.lignes.forEach((x) => {
      if (!parJour.has(x.i)) parJour.set(x.i, []);
      parJour.get(x.i).push(x);
      if (x.c < 0 && x.compte[0] !== 'E') depense[x.i] -= x.c;
    });
    L.parJour = parJour;
    L.clotures = [];
    let v = L.calcule - L.attendu;
    for (let i = L.auj; i >= L.zero; i--) {
      const {m} = C.jours[i],
        h = i === C.mois[m].dernier ? L.clos.get(C.mois[m].nom) : null;
      if (h && h.solde_fin != null) v = centimes(h.solde_fin); // la banque a donné ce solde : je repars d'elle
      S[i] = v;
      (parJour.get(i) || []).forEach((x) => {
        v -= x.c;
      });
    }
    S[L.auj] = L.solde;
    // et chaque fin de mois de la banque, contre le livre tenu depuis le premier jour
    const b = L.comptes.get('B');
    L.clos.forEach((h, nom) => {
      const m = C.rang.get(nom);
      if (h.solde_fin != null && m <= L.moisCur)
        L.clotures.push({m, nom, banque: centimes(h.solde_fin), livre: b.debit[m + 1] - b.credit[m + 1]});
    });
    // les mois finis que ton relevé n'a pas encore fermés : la page les calcule, le livre les a déjà
    if (L.clotures.length)
      for (let m = Math.max(...L.clotures.map((x) => x.m)) + 1; m < L.moisCur; m++)
        L.clotures.push({m, nom: C.mois[m].nom, ouvert: true, livre: b.debit[m + 1] - b.credit[m + 1]});
    L.clotures.sort((x, y) => x.m - y.m);
  }

  /* ---------- 9. ta paye ---------- */
  function paye(L, B) {
    const C = L.C,
      il = L.auj - 130,
      cur = L.moisCur;
    const P = L.lignes
      .filter((x) => (x.compte === 'GRevenus' || x.compte === 'GSalaire') && x.c > 30000 && x.vrai >= il)
      .sort((x, y) => x.vrai - y.vrai);
    L.salaire = P.length ? P[P.length - 1].c : centimes(B.salaire);
    // chaque paye sert un mois : le sien, ou celui d'après si elle tombe à partir du 25 (du 15 en décembre), ou dans la seconde moitié
    // d'un mois qu'une autre a déjà servi
    const servi = new Set(),
      hative = P.filter((x) => {
        const {m: k, j} = C.jours[x.vrai],
          noel = +C.mois[k].nom.slice(5) === 12,
          apres = j >= (noel ? 15 : 25) || (j >= 15 && servi.has(k));
        servi.add(apres ? k + 1 : k);
        return apres && j < 25;
      });
    // ses rangs parmi les jours travaillés ; une paye versée bien avant son tour ne compte pas
    const rangs = P.filter((x) => !hative.includes(x))
      .slice(-4)
      .map((x) => C.rangDe(x.vrai))
      .sort((a, b) => a - b);
    L.payeTot = rangs.length ? rangs[0] : 1;
    L.payeTard = rangs.length ? Math.max(1, rangs[rangs.length - 1]) : 3;
    let m = cur;
    while (servi.has(m)) m++;
    // le dernier jour où la banque a parlé ; trois jours de silence, et je compte depuis ce jour-là
    L.muette = L.auj - L.lue >= 3;
    // en retard seulement si la banque a parlé après son jour sans la montrer ; sinon elle peut être là demain
    const espoir = (k, i) => {
      const p = C.auRang(k, L.payeTard);
      return p > i ? p : C.suivant(i + (L.lue > p ? 3 : 1));
    };
    const due = m;
    if ((L.muette ? L.lue : L.auj) - C.auRang(m, L.payeTard) > 12) m++; // perdue de vue : je ne compte plus que sur la suivante
    while (espoir(m, L.auj) > C.mois[m].dernier) m++; // la banque se tait depuis si longtemps que ce mois-là est fini
    L.moisPaye = m;
    const prevue = C.auRang(m, L.payeTard),
      tot = C.auRang(m, L.payeTot);
    L.paye = espoir(m, L.auj);
    // je compte depuis aujourd'hui, ou depuis le dernier jour sûr quand une paye a pu passer sans que je la voie
    const su = L.muette ? L.lue : L.lue <= prevue ? Math.min(L.auj, prevue) : L.auj;
    L.passe = su !== L.auj;
    L.tient = espoir(m, su); // l'argent compté doit tenir jusque-là
    L.payeMin = tot > L.auj ? tot : prevue > L.auj ? prevue : C.suivant(L.auj + 1);
    L.jours = Math.max(1, L.tient - su);
    // ta fiche dit ce que tu toucheras : je peins chaque mois du calendrier, le premier contrat de la liste gagne
    let pf = (B.profil || []).find((x) => x.id === 'evan') || (B.profil || [])[0] || {};
    L.fiche = pf;
    const R = typeof pf.revenus === 'string' ? JSON.parse(pf.revenus || '[]') : pf.revenus || [];
    L.payeDe = C.mois.map(() => L.salaire);
    R.slice()
      .reverse()
      .forEach((r) =>
        C.mois.forEach((x, k) => {
          if (x.nom >= String(r.du) && x.nom <= String(r.au || '9999-12')) L.payeDe[k] = centimes(r.net);
        })
      );
    // les payes attendues après le dernier mot de la banque, et dont le mois est passé : prévues, donc comptées dans le futur
    L.cachees = 0;
    if (L.muette) for (let k = due; k < L.moisPaye; k++) if (C.auRang(k, L.payeTard) > L.lue) L.cachees += L.payeDe[k];
    const e = R.find((r) => centimes(r.net) >= 150000);
    L.embauche = e ? String(e.du) : '2029-10';
  }

  /* ---------- 10. les prélèvements qui reviennent ----------
   Un groupe = même poste, montants à moins de 12 % de leur moyenne, jours du mois qui se suivent à moins de 6 jours. */
  function abonnements(L, lignes, cur, auj, lue) {
    const C = L.C,
      libre = new Set(L.plan.projets),
      tour = [cur - 4, cur - 3, cur - 2, cur - 1];
    const variable = (cat) => {
      const g = [1, 2, 3].some((k) => L.regles.groupes[k].cats.includes(cat));
      return g || libre.has(cat) || [SANS_NOM, 'Autre', 'Shopping et équipement'].includes(cat);
    };
    const rendus = new Map();
    lignes.forEach((x) => {
      if (x.c > 0) {
        const k = x.cat + '|' + x.c;
        if (!rendus.has(k)) rendus.set(k, []);
        rendus.get(k).push(x.vrai);
      }
    });
    const par = new Map();
    lignes.forEach((x) => {
      if (x.compte[0] !== 'D' || x.c >= 0 || x.m < cur - 4 || x.m > cur || variable(x.cat)) return;
      if ((rendus.get(x.cat + '|' + -x.c) || []).some((j) => Math.abs(j - x.vrai) <= 5)) return; // remboursé dans la foulée
      if (!par.has(x.cat)) par.set(x.cat, []);
      par.get(x.cat).push(x);
    });
    const sortie = [];
    par.forEach((X, cat) => {
      const paquets = [];
      X.slice()
        .sort((a, b) => b.c - a.c)
        .forEach((x) => {
          const v = -x.c,
            q = paquets.find((y) => Math.abs(v * y.L.length - y.t) * 100 <= 12 * y.t); // |v − moyenne| ≤ 12 % de la moyenne, sans division
          if (q) {
            q.L.push(x);
            q.t += v;
          } else paquets.push({t: v, L: [x]});
        });
      paquets.forEach((q) => {
        const jourDe = (x) => C.jours[x.vrai].j,
          suites = [];
        q.L.sort((a, b) => jourDe(a) - jourDe(b)).forEach((x) => {
          const s = suites[suites.length - 1];
          if (s && jourDe(x) - jourDe(s[s.length - 1]) <= 6) s.push(x);
          else suites.push([x]);
        });
        suites.forEach((s) => {
          const vus = tour.filter((m) => s.some((x) => x.m === m)),
            ici = s.filter((x) => x.m === cur);
          if (!(vus.length >= 3 || (vus.length === 2 && vus.includes(cur - 1) && (vus.includes(cur - 2) || ici.length)))) return;
          const J = s.map(jourDe).sort((a, b) => a - b),
            k = J.length,
            milieu = k % 2 ? J[(k - 1) / 2] : (J[k / 2 - 1] + J[k / 2]) / 2,
            jour = Math.floor(milieu + 0.5);
          const der = s.reduce((a, x) => (x.vrai >= a.vrai ? x : a), s[0]),
            r = {cat, c: -der.c, jour, fois: s.length};
          if (lue != null) {
            if ((auj - lue >= 3 ? lue : auj) - der.vrai > 75) return; // plus rien depuis deux mois et demi : arrêté
            r.tombe = habitudeDeDate(L, r);
            const prevu = r.tombe(cur);
            r.statut = ici.length ? 'payé' : lue - prevu > 7 ? 'pas vu' : prevu <= auj ? 'imminent' : 'attendu';
          }
          sortie.push(r);
        });
      });
    });
    return sortie.sort((a, b) => a.jour - b.jour);
  }

  /* La date où il tombe : je pose ses cinq dernières dates (une par mois, sur six mois) sur le calendrier et je regarde de combien de jours chaque règle se trompe.
     Une règle rend la page du calendrier où il tombe pour un mois donné. */
  function habitudeDeDate(L, r) {
    const C = L.C,
      prix = (x) => Math.abs(-x.c - r.c),
      loin = (x) => Math.abs(C.jours[x.vrai].j - r.jour),
      U = L.lignes
        .filter((x) => x.c < 0 && x.cat === r.cat && !x.o.lue && !x.dite && prix(x) * 100 <= 12 * r.c && loin(x) <= 6)
        // un seul par mois, le plus ressemblant : je les range par mois, puis par ressemblance, et je garde la tête
        .sort((a, b) => C.jours[a.vrai].m - C.jours[b.vrai].m || prix(a) - prix(b) || loin(a) - loin(b) || a.vrai - b.vrai)
        .map((x) => x.vrai)
        .filter((i, k, T) => !k || C.jours[T[k - 1]].m !== C.jours[i].m),
      V = U.filter((i) => U[U.length - 1] - i <= 190).slice(-5),
      fixe = (k) => (m) => C.mois[m].premier + Math.min(k, C.mois[m].nb) - 1,
      apres = (k) => (m) => {
        let i = C.suivant(fixe(k)(m));
        while (i > C.mois[m].dernier || C.ferme[i]) i--;
        return i;
      },
      rang = (k) => (m) => C.auRang(m, k);
    if (!V.length) return apres(r.jour);
    const J = V.map((i) => C.jours[i].j),
      K = V.map((i) => {
        let k = 0;
        for (let x = C.mois[C.jours[i].m].premier; x <= i; x++) k += 1 - C.ferme[x];
        return k || 1;
      }),
      T = J.slice().sort((a, b) => a - b),
      h = T.length,
      milieu = Math.floor((h % 2 ? T[(h - 1) / 2] : (T[h / 2 - 1] + T[h / 2]) / 2) + 0.5),
      A = [fixe(milieu)],
      R = [],
      Q = [];
    for (let k = T[h - 1]; k >= 1 && k >= T[0] - 4; k--) R.push(apres(k));
    for (let k = Math.min(...K); k <= Math.max(...K); k++) Q.push(rang(k));
    const essais = V.some((i) => C.ferme[i]) ? A.concat(R, Q) : R.concat(Q, A),
      faute = (f) => V.reduce((s, i) => s + Math.abs(f(C.jours[i].m) - i), 0);
    return essais.map((f) => [faute(f), f]).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  }

  /* ---------- 11. ce que tu dépenses d'habitude ----------
   La même idée que la prévision de la page (tes moments passés qui ressemblent à aujourd'hui, et tes 60 derniers jours),
   refaite sur des centimes entiers, opération par opération. Rend le milieu des dépenses possibles pour h jours. */
  function habitude(L) {
    const C = L.C,
      z = L.zero,
      N = (L.auj - L.lue >= 3 ? L.lue : L.auj) - z + 1, // la banque muette : je pars du dernier jour qu'elle a montré
      H = 45,
      X = L.lignes.filter((x) => !x.dite);
    if (N < 200) return null;
    const sorti = new Array(N).fill(0),
      libre = new Array(N).fill(0),
      entre = new Array(N).fill(0);
    X.forEach((x) => {
      const j = Math.max(0, Math.min(N - 1, x.vrai - z)),
        g = x.compte[0];
      if (g === 'D' || (g === 'J' && x.c > 0)) {
        sorti[j] -= x.c;
        if (L.plan.groupe(x.cat) !== L.plan.fixes) libre[j] -= x.c;
      } else if (x.c > 0) entre[j] += x.c;
    });
    // au début de chaque mois, ce que je savais déjà : ses prélèvements habituels, posés sur les jours qui suivent
    const connus = [];
    for (let m = L.mois0; m <= L.moisCur; m++) {
      const i0 = C.mois[m].premier - z;
      if (i0 < 90 || i0 >= N || !L.mois[m]) continue;
      const su = abonnements(
          L,
          X.filter((x) => x.m < m || (x.m === m && x.vrai <= C.mois[m].premier)),
          m,
          C.mois[m].premier
        ),
        c = new Map();
      for (let k = m, dec = 0; dec < H + 33 && C.mois[k]; dec += C.mois[k].nb, k++)
        su.forEach((r) => {
          const j = dec + Math.min(r.jour, C.mois[k].nb) - 1;
          c.set(j, (c.get(j) || 0) + r.c);
        });
      connus.push({i0, c});
    }
    if (!connus.length) return null;
    const premier = connus[0].i0,
      deQuel = (i) => {
        let k = connus.length - 1;
        while (connus[k].i0 > i) k--;
        return connus[k];
      };
    // dépensé les h jours après le jour i, en plus de ce que je savais
    const suite = (i, h) => {
      const g = deQuel(i);
      let s = 0;
      for (let j = i + 1; j <= i + h; j++) s += sorti[j] - (g.c.get(j - g.i0) || 0);
      return s;
    };
    const traits = [];
    let depuis = 99,
      trente = 0;
    for (let i = 0; i < N; i++) {
      depuis = entre[i] >= 10000 ? 0 : depuis + 1;
      trente += libre[i] - (i >= 30 ? libre[i - 30] : 0);
      traits.push([Math.log1p(Math.min(depuis, 40)), Math.log(Math.max(3, trente / 3000))]);
    }
    const fin = N - 1 - H,
      combien = fin - premier + 1;
    if (combien < 60) return null;
    const moi = traits[N - 1],
      proches = [];
    for (let u = premier; u <= fin; u++) {
      const a = traits[u][0] - moi[0],
        b = traits[u][1] - moi[1];
      proches.push([a * a + b * b, u]);
    }
    proches.sort((a, b) => (Math.abs(a[0] - b[0]) > 1e-12 ? a[0] - b[0] : b[1] - a[1]));
    const V = proches.slice(0, Math.max(40, Math.min(120, Math.round(combien * 0.4)))).map((x) => x[1]),
      milieux = [0];
    for (let h = 1; h <= H; h++) {
      const D = new Set(V);
      for (let u = N - 1 - h, k = 0; u > premier && k < 60; u--, k++) D.add(u);
      const c = Array.from(D, (u) => suite(u, h)).sort((a, b) => a - b),
        k = c.length;
      milieux[h] = Math.max(milieux[h - 1], k % 2 ? c[(k - 1) / 2] : (c[k / 2 - 1] + c[k / 2]) / 2);
    }
    return (h) => {
      const x = Math.max(0, Math.min(H, h)),
        i = Math.floor(x);
      return milieux[i] + (milieux[Math.min(H, i + 1)] - milieux[i]) * (x - i);
    };
  }

  /* ---------- 12. qu'est-ce qui tombe ce jour-là ? ---------- */
  function calendrierDesPaiements(L, B) {
    const C = L.C,
      cur = L.moisCur,
      dejaCat = new Set(L.abos.map((r) => r.cat)),
      tombe = (L.tombe = new Map());
    const poser = (i, x) => {
      if (!tombe.has(i)) tombe.set(i, []);
      tombe.get(i).push(x);
    };
    const toutes = (B.echeances || []).map((e) => ({
      date: jour10(e.date),
      i: C.page.get(jour10(e.date)),
      c: centimes(e.montant),
      dette: e.type === 'dette',
      nom: String(e.objet || ''),
      qui: e.beneficiaire || '',
      id: e.id,
      solde: e.statut === 'payé',
      sans: e.statut === 'annulé', // plus due, et jamais payée
      par: e.par || ''
    }));
    // ce que tu as dit sur la page : payée autrement, déjà passée, annulée, reportée, ou de nouveau à payer
    (L.envois || []).forEach((v) => {
      const d = v.data || {},
        e = v.type === 'echeance' && toutes.find((x) => x.id === d.id);
      if (!e) return;
      if (d.statut) {
        e.solde = d.statut === 'payé';
        e.sans = d.statut === 'annulé';
        e.par = e.solde ? d.par || 'autre' : '';
      }
      if (C.page.has(d.date)) {
        e.date = d.date;
        e.i = C.page.get(d.date);
      }
    });
    L.sommes = toutes;
    // chaque somme due cherche son paiement dans le grand livre, la plus ancienne d'abord ; un paiement ne sert qu'une fois
    const sansAccent = (t) =>
        String(t)
          .toLowerCase()
          .normalize('NFD')
          .replace(/[^a-z0-9 ]/g, (x) => (/[\u0300-\u036f]/.test(x) ? '' : ' ')),
      sorties = L.lignes.filter((x) => x.c < 0 && 'DJP'.includes(x.compte[0])).sort((a, b) => a.vrai - b.vrai),
      servies = new Set();
    toutes
      .filter((e) => !e.sans && !e.par && e.i - L.auj <= 20)
      .sort((a, b) => a.i - b.i)
      .forEach((e) => {
        const noms = sansAccent(e.qui)
          .split(' ')
          .filter((t) => t.length > 3);
        const lue = sorties.find((x) => x.o.lue === 'due:' + (e.id || e.nom));
        const p =
          lue ||
          sorties.find((x) => {
            if (servies.has(x) || x.o.lue || x.vrai < e.i - 20) return false;
            const v = -x.c,
              texte = sansAccent(x.o.lib + ' ' + (x.o.dit || '')).split(' '),
              connu = (e.dette && x.compte[0] === 'P') || noms.some((t) => texte.includes(t));
            return connu ? Math.abs(v - e.c) * 100 <= 3 * e.c : v === e.c && (e.c >= 10000 || e.c % 100 !== 0);
          });
        if (p) {
          servies.add(p);
          e.solde = e.vue = true;
        }
      });
    const E = toutes.filter((e) => !e.solde && !e.sans);
    // une date passée n'efface rien : une dette reste due, une charge attend 30 jours que la banque la montre
    E.filter((e) => e.i <= L.auj && (e.dette || L.lue - e.i <= 30)).forEach((e) =>
      poser(L.auj + 1, {genre: e.dette ? 'dette' : 'echeance', nom: e.nom, qui: e.qui, c: e.c, m: cur, retard: true, le: e.i})
    );
    const fixes = (B.enveloppes || [])
      .filter((e) => e.type === 'fixe' && e.debut && !dejaCat.has(e.categorie))
      .map((e) => ({cat: e.categorie, c: centimes(e.budget), des: String(e.debut).slice(0, 7), jour: Math.round(+e.jour) || 5}));
    // une enveloppe neuve se paie un jour où les banques travaillent
    const auTravail = (m, jour) => {
      let k = C.suivant(C.mois[m].premier + Math.min(Math.max(jour, 1), C.mois[m].nb) - 1);
      while (k > C.mois[m].dernier || C.ferme[k]) k--;
      return k;
    };
    // celles qui ont commencé sans que le passé les montre assez souvent : annoncées, donc comptées
    L.neuves = fixes
      .filter((f) => f.des <= C.mois[cur].nom && f.c > 0)
      .map((f) => {
        const i = auTravail(cur, f.jour),
          vue = L.lignes.some((x) => x.cat === f.cat && x.c < 0 && -2 * x.c >= f.c && C.jours[x.vrai].m === cur),
          notee = toutes.some((e) => !e.sans && !e.dette && e.date.slice(0, 7) === C.mois[cur].nom && Math.abs(e.c - f.c) < 100);
        return {
          cat: f.cat,
          c: f.c,
          jour: f.jour,
          statut: vue ? 'payé' : !notee && L.lue - i > 7 ? 'pas vu' : i <= L.auj ? 'imminent' : 'attendu'
        };
      });
    for (let i = C.mois[cur].premier; i < C.jours.length; i++) {
      const {m} = C.jours[i],
        M = C.mois[m];
      L.abos.forEach((r) => {
        if (m === cur && (r.statut === 'payé' || r.statut === 'pas vu')) return;
        if (m === cur && r.statut === 'imminent') {
          if (i === L.auj) poser(i + 1, {genre: 'fixe', nom: r.cat, c: r.c, m: cur, retard: true, le: r.tombe(m)});
          return;
        } // il est en retard : je l'attends demain
        if (r.tombe(m) === i) poser(i, {genre: 'fixe', nom: r.cat, c: r.c, m});
      });
      fixes.forEach((f) => {
        if (
          !(f.des <= M.nom && auTravail(m, f.jour) === i) ||
          toutes.some((e) => !e.sans && !e.dette && e.date.slice(0, 7) === M.nom && Math.abs(e.c - f.c) < 100)
        )
          return;
        if (i > L.auj) poser(i, {genre: 'prevu', nom: f.cat, c: f.c, m});
        else if (L.lue - i <= 7 && !L.lignes.some((x) => x.cat === f.cat && x.c < 0 && -2 * x.c >= f.c && C.jours[x.vrai].m === cur))
          poser(L.auj + 1, {genre: 'prevu', nom: f.cat, c: f.c, m, retard: true, le: i});
      });
      E.forEach((e) => {
        if (i > L.auj && e.i === i) poser(i, {genre: e.dette ? 'dette' : 'echeance', nom: e.nom, qui: e.qui, c: e.c, m});
      });
    }
    L.duJour = (i) => (tombe.get(i) || []).reduce((s, x) => s + x.c, 0);
  }

  /* ---------- 13. d'ici ta paye ---------- */
  function finDeMois(L, B, temoin) {
    const C = L.C,
      F = (L.fin = {c: 0, n: 0}),
      t = temoin || {},
      scen = t.scen || [];
    // je compte depuis un jour passé : ce qui est dû depuis le jour de paye se paie avec elle, pas avant
    if (L.passe)
      for (let i = L.auj + 1; i <= Math.max(L.auj + 1, L.paye - 1); i++) {
        const J = L.tombe.get(i) || [],
          tard = J.filter((x) => (x.le == null ? i : x.le) >= L.tient);
        if (!tard.length) continue;
        L.tombe.set(
          i,
          J.filter((x) => !tard.includes(x))
        );
        tard.forEach((x) => (x.retard = false));
        L.tombe.set(L.paye, tard.concat(L.tombe.get(L.paye) || []));
      }
    for (let i = L.auj + 1; i <= Math.max(L.auj + 1, L.paye - 1); i++)
      (L.tombe.get(i) || []).forEach((x) => {
        if (i >= L.paye && !x.retard) return; // la paye est pour demain : seul ce qui est en retard compte encore avant elle
        F.c += x.c;
        F.n++;
      });
    F.reste = L.solde - F.c;
    F.parJour = arrondi(F.reste, L.jours, t.parJour);
    // le rythme d'un mois : la photographie de ses compteurs, moins ceux des charges fixes ; avant le 5, le mois d'avant et celui d'encore avant
    const sansFixes = (m) => {
        const X = L.mois[m];
        return X ? Math.max(0, X.dep - (X.groupes[L.plan.fixes] || 0)) : 0;
      },
      vu = C.jours[L.muette ? L.lue : L.auj],
      r1 = vu.j < 5 ? vu.m - 1 : vu.m,
      av = r1 - 1,
      dit = (id) => (scen.find((s) => s.id === id) || {}).parJour;
    // tes enveloppes, ramenées au jour : un mois moyen fait 487 seizièmes de jour
    L.vie = (B.enveloppes || []).filter((e) => e.type === 'variable').reduce((s, e) => s + centimes(e.budget), 0);
    const R = [
      {id: 'cur', base: sansFixes(r1), v: arrondi(sansFixes(r1), r1 === vu.m ? vu.j : C.mois[r1].nb, dit('cur'))},
      {id: 'hab', base: L.habitude ? L.habitude(L.jours) : null, v: null},
      {id: 'prev', base: sansFixes(av), v: arrondi(sansFixes(av), C.mois[av].nb, dit('prev'))}
    ];
    if (R[1].base != null) R[1].v = arrondi(R[1].base, L.jours, dit('hab'));
    if (L.vie) R.splice(0, 3, {id: 'env', base: L.vie, v: arrondi(L.vie * 16, 487, dit('env'))}, R[1], R[0], R[2]);
    F.allures = R.map((x) => x.id);
    F.base = R.map((x) => x.base);
    F.rythme = R.map((x) => x.v);
    F.arrivee = F.rythme.map((v) => (v == null ? null : F.reste - v * L.jours));
  }

  /* ---------- 14. l'avenir, un jour à la fois, jusqu'en décembre 2034 ---------- */
  function avenir(L, B, temoin) {
    const C = L.C,
      t = temoin || {},
      su = L.muette ? L.lue : L.auj;
    // ta vie courante, en vrai : chaque ligne du livre des 90 derniers jours connus, ramenée à un mois de 365,25 ÷ 12 jours
    // (au vrai jour de chaque achat, pas au jour où la banque l'a rangé)
    let v90 = 0;
    const n90 = Math.min(90, su - Math.max(0, L.zero) + 1);
    L.lignes.forEach((x) => {
      if (x.vrai > su - n90 && x.vrai <= su && x.compte[0] === 'D' && L.plan.groupe(x.compte.slice(1)) !== L.plan.fixes) v90 -= x.c;
    });
    L.vraie = arrondi((v90 * 487) / 16, n90, t.reel);
    const f = L.fiche.hausse_train_de_vie_embauche,
      plus = f == null ? 30 : Math.round(+f * 100); // en centièmes
    const F = L.fin,
      A = (L.futurA = new Float64Array(C.jours.length)),
      D = (L.futurB = new Float64Array(C.jours.length));
    L.cloturesA = [];
    L.cloturesB = [];
    // jusqu'à la veille de la paye : ce qui tombe, et ton rythme réparti sur les jours qui restent
    const veille = L.paye - 1,
      pas = L.jours / Math.max(1, veille - L.auj),
      total = L.habitude ? L.habitude(L.jours) : 0,
      depart = L.solde + L.cachees; // les payes que la banque muette me cache étaient prévues : je les compte dès demain
    let du = 0;
    for (let i = L.auj + 1; i <= veille; i++) {
      const k = i - L.auj;
      du += L.duJour(i);
      A[i] = depart - du - F.rythme[0] * pas * k;
      const conso = F.rythme[1] == null ? null : F.rythme[1] * L.jours;
      D[i] = depart - du - (conso == null ? 0 : total > 0 ? (conso * L.habitude(k * pas)) / total : F.rythme[1] * pas * k);
    }
    let a = F.arrivee[0] + L.cachees,
      b = (F.arrivee[1] == null ? F.arrivee[0] : F.arrivee[1]) + L.cachees;
    // puis mois après mois : la paye arrive, les paiements tombent, la vie courante s'écoule ; on ferme au centime
    L.regle = []; // ce qui tombe dans chaque mois, par genre
    const arrive = Math.max(L.paye, L.auj + 1); // une paye attendue aujourd'hui et pas encore là : au plus tôt demain
    for (let m = L.moisPaye; m < C.mois.length; m++) {
      const M = C.mois[m],
        de = m === L.moisPaye ? arrive : M.premier,
        jp = m === L.moisPaye ? arrive : C.auRang(m, L.payeTard),
        nj = M.dernier - de + 1; // les jours que ce mois doit encore porter : ceux d'avant la paye l'ont déjà été, un par un
      const g = {fixe: 0, prevu: 0, echeance: 0, dette: 0};
      const cher = M.nom >= L.embauche ? 100 + plus : 100,
        vA = L.vie * cher,
        vB = L.vraie * cher;
      let sorti = 0;
      for (let i = de; i <= M.dernier; i++) {
        (L.tombe.get(i) || []).forEach((x) => {
          if (x.retard) return; // déjà retiré de ce qu'il te reste avant la paye
          sorti += x.c;
          g[x.genre] += x.c;
        });
        const gagne = i >= jp ? L.payeDe[m] : 0,
          k = i - de + 1;
        A[i] = a + gagne - sorti - (vA * k) / M.nb / 100;
        D[i] = b + gagne - sorti - (vB * k) / M.nb / 100;
      }
      const w = (t.cloture && t.cloture(M.nom)) || [];
      a = arrondi((a + L.payeDe[m] - sorti) * 100 * M.nb - vA * nj, 100 * M.nb, w[0]);
      b = arrondi((b + L.payeDe[m] - sorti) * 100 * M.nb - vB * nj, 100 * M.nb, w[1]);
      A[M.dernier] = a;
      D[M.dernier] = b;
      L.cloturesA[m] = a;
      L.cloturesB[m] = b;
      g.paye = L.payeDe[m];
      g.sorti = sorti;
      g.vA = (vA * nj) / M.nb / 100;
      g.vB = (vB * nj) / M.nb / 100;
      g.mois = nj / M.nb;
      L.regle[m] = g;
    }
    // combien tu peux dépenser par mois sans jamais passer sous 20 €, sur les 5 premiers mois : la plus petite des moyennes
    let cumul = F.arrivee[0] + L.cachees - 2000,
      n = 0,
      mieux = null;
    for (let k = 0; k < 5; k++) {
      const g = L.regle[L.moisPaye + k];
      if (!g) break; // le calendrier s'arrête fin 2034
      cumul += g.paye - g.sorti;
      n += g.mois;
      if (!mieux || cumul * mieux.n < mieux.v * n) mieux = {v: cumul, n, m: L.moisPaye + k};
    }
    L.tenable = {c: Math.max(0, mieux.v / mieux.n), mois: C.mois[mieux.m].nom};
  }

  /* ---------- 15. ce que tu dois ---------- */
  function dettes(L, B) {
    const D = (L.dettes = new Map()),
      qui = (n) => {
        if (!D.has(n)) D.set(n, {reste: 0, rendu: 0});
        return D.get(n);
      };
    // le nom de la personne dans « Virement à ton oncle (moto) » ; sinon le libellé entier
    const personne = (lib) => {
      if (!/^virement à /i.test(lib || '')) return lib || 'Autre';
      const n = lib
        .slice(11)
        .replace(/^(ta|ton) /i, '')
        .split('(')[0]
        .trim();
      return n.charAt(0).toUpperCase() + n.slice(1);
    };
    L.sommes.forEach((e) => {
      if (!e.dette || e.sans) return;
      const x = qui(e.qui || 'Autre');
      if (!e.solde) x.reste += e.c;
      else if (!e.vue && e.par !== 'compte') x.rendu += e.c; // rendu sans passer par ton compte : aucune ligne ne le dira
    });
    L.comptes.forEach((y) => {
      if (y.genre === 'P')
        y.lignes.forEach((x) => {
          if (x.c >= 0) return;
          const lib = x.o.lib.toLowerCase(),
            n = Array.from(D.keys()).find((k) => lib.includes(k.toLowerCase())) || personne(x.o.lib);
          qui(n).rendu -= x.c;
        });
    });
    let r = 0;
    D.forEach((x) => {
      r += x.reste;
    });
    L.du = r;
  }

  /* ================= le verdict : les deux moteurs, chiffre contre chiffre ================= */
  // d'accord = le même centime ; quand le vrai résultat a des fractions de centime, le premier moteur doit être son arrondi exact
  const pareil = (v1, x2) =>
    v1 == null || x2 == null
      ? v1 == null && x2 == null
      : isFinite(v1) && Math.abs(v1 * 100 - x2) < (Number.isInteger(x2) ? 0.01 : 0.500001);

  const GENRES = {echeance: 'une échéance', dette: 'un remboursement', fixe: 'un prélèvement habituel', prevu: 'une charge prévue'};
  function comparer(M, T, X, L) {
    const C = L.C,
      familles = [],
      ms0 = Date.now();
    // cle = de quoi nommer le chiffre ; unite : e (euros, en centimes chez le juge), n (nombre), t (texte)
    const famille = (id, nom, quoi, teinte) => {
      const f = {id, nom, quoi, teinte, v1: [], v2: [], u: [], cle: [], faux: []};
      familles.push(f);
      return f;
    };
    const mettre = (f, v1, v2, cle, unite) => {
      if (unite ? v1 == null && v2 == null : !v1 && !v2 && f.vide !== false) return; // un zéro des deux côtés n'est pas un chiffre
      const bon = unite ? v1 === v2 : pareil(v1, v2);
      if (!bon) f.faux.push(f.v1.length);
      f.v1.push(v1);
      f.v2.push(unite || v2 == null ? v2 : v2 / 100);
      f.u.push(unite || 'e');
      f.cle.push(cle);
    };
    const jours = T ? {de: T.d0, z: C.page.get(T.date(0))} : null;

    // aujourd'hui
    let f = famille('jour', "Aujourd'hui", "ton solde, ta paye, ce qu'il te reste", 'or');
    f.vide = false;
    const F = M.fdm,
      A = M.audit;
    mettre(f, M.solde, L.solde, ['solde']);
    if (A) {
      mettre(f, A.calcule, L.calcule, ['calcule']);
      mettre(f, A.banque, L.banque, ['banque']);
      mettre(f, A.explique, L.explique, ['explique'], 't');
      mettre(f, A.provisoire, L.attendu, ['attendu']);
    }
    mettre(f, M.salaire, L.salaire, ['salaire']);
    mettre(f, M.payDate, C.jours[L.paye].date, ['paye'], 't');
    mettre(f, M.payDateMin, C.jours[L.payeMin].date, ['payeMin'], 't');
    mettre(f, M.joursAvantPaye, L.jours, ['jours'], 'n');
    mettre(f, F.tot, L.fin.c, ['apayer']);
    mettre(f, F.list.length, L.fin.n, ['napayer'], 'n');
    mettre(f, F.reste, L.fin.reste, ['reste']);
    mettre(f, F.parJour, L.fin.parJour, ['parjour']);
    F.scen.forEach((s, k) => {
      if (L.fin.rythme[k] == null) return;
      mettre(f, s.parJour, L.fin.rythme[k], ['rythme', k]);
      mettre(f, s.soldePaye, L.fin.arrivee[k], ['arrivee', k]);
    });
    mettre(f, M.proj.budVar, L.vie, ['vie']);
    mettre(f, M.proj.reel, L.vraie, ['vraie']);
    mettre(f, M.plan.base.v, L.tenable.c, ['tenable']);
    mettre(f, M.plan.base.worst, L.tenable.mois, ['serre'], 't');

    // le passé
    if (T) {
      f = famille('soldes', 'Ton solde, chaque soir', 'un solde par jour depuis le premier', 'ciel');
      f.vide = false;
      for (let i = L.zero; i <= L.auj; i++) mettre(f, T.A[i - jours.z], L.soldes[i], [i]);
      f = famille('depense', 'Dépensé, jour par jour', 'tout ce qui est sorti ce jour-là', 'corail');
      for (let i = L.zero; i <= L.auj; i++) mettre(f, T.dep[i - jours.z], L.depense[i], [i]);
    }
    f = famille('postes', 'Chaque poste, chaque mois', 'courses, essence, téléphone… mois par mois', 'mer');
    M.months.forEach((nom) => {
      const m = C.rang.get(nom),
        a = M.stat[nom].cat,
        b = (L.mois[m] || {postes: {}}).postes;
      new Set(Object.keys(a).concat(Object.keys(b))).forEach((c) => mettre(f, a[c] || 0, b[c] || 0, [m, c]));
    });
    f = famille('mois', 'Les totaux du mois', 'entré, sorti, projets, dettes, autres comptes', 'mauve');
    M.months.forEach((nom) => {
      const m = C.rang.get(nom),
        a = M.stat[nom],
        b = L.mois[m];
      if (!b) return;
      ['salaire', 'extra', 'aides', 'prets', 'epargneIn', 'epargneOut', 'dep', 'projets', 'dettes'].forEach((k) =>
        mettre(f, a[k], b[k], [m, k])
      );
      mettre(f, a.nb, b.nb, [m, 'nb'], 'n');
      new Set(Object.keys(a.grp).concat(Object.keys(b.groupes))).forEach((g) =>
        mettre(f, a.grp[g] || 0, b.groupes[g] || 0, [m, 'groupe', g])
      );
    });
    if (L.matins.length) {
      f = famille('matins', 'Les soldes du matin', "ce que ta banque a dit chaque jour, et chaque ligne que j'y ai lue", 'or');
      f.vide = false;
      L.matins.forEach((x) => mettre(f, x.dit / 100, x.livre, ['solde', x.i]));
      L.preuves.forEach((x) => mettre(f, true, x.bon, ['ligne', x.k], 't'));
    }
    f = famille('clotures', 'Les fins de mois de ta banque', 'le livre tenu depuis le premier jour, contre ta banque', 'ciel');
    f.vide = false;
    L.clotures.forEach((x) => mettre(f, M.finMois[x.nom], x.livre, [x.m]));
    if (X) {
      f = famille('enseignes', 'Tes enseignes', 'dépensé, reçu et nombre de passages, une par une', 'corail');
      const E = L.enseignes,
        noms = new Set(Object.keys(X.marchands).concat(Array.from(E.keys())));
      noms.forEach((k) => {
        const a = X.marchands[k] || {},
          b = E.get(k) || {};
        mettre(f, a.dep || 0, b.d || 0, [k, 'dep']);
        mettre(f, a.recu || 0, b.k || 0, [k, 'recu']);
        mettre(f, a.nb || 0, b.f || 0, [k, 'nb'], 'n');
      });
    }

    // l'avenir
    f = famille('abos', 'Tes prélèvements', 'combien, quel jour, déjà passé ou pas', 'ciel');
    const tri = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]),
      R1 = M.fixes.map((r) => [r.cat, Math.round(r.montant * 100), r.jour, r.statut]).sort(tri),
      R2 = L.abos
        .concat(L.neuves)
        .map((r) => [r.cat, r.c, r.jour, r.statut])
        .sort(tri);
    for (let k = 0; k < Math.max(R1.length, R2.length); k++) {
      const a = R1[k] || [],
        b = R2[k] || [],
        nom = a[0] || b[0];
      mettre(f, a[1] == null ? null : a[1] / 100, b[1] == null ? null : b[1], [nom, 'montant']);
      mettre(f, a[2], b[2], [nom, 'jour'], 'n');
      mettre(f, a[3], b[3], [nom, 'statut'], 't');
    }
    f = famille('dettes', 'Ce que tu dois', 'reste et déjà rendu, personne par personne', 'mauve');
    const parNom = new Map(M.dettes.list.map((d) => [d.nom, d]));
    new Set(Array.from(parNom.keys()).concat(Array.from(L.dettes.keys()))).forEach((n) => {
      const a = parNom.get(n) || {},
        b = L.dettes.get(n) || {};
      mettre(f, a.reste || 0, b.reste || 0, [n, 'reste']);
      mettre(f, a.rendu || 0, b.rendu || 0, [n, 'rendu']);
    });
    mettre(f, M.dettes.reste, L.du, ['', 'reste']);
    f = famille('regles', 'Mois par mois', 'paye, charges, échéances, remboursements à venir', 'mauve');
    M.proj.rows.forEach((r) => {
      const m = C.rang.get(r.m),
        g = L.regle[m];
      if (!g) return;
      mettre(f, r.salaire, g.paye, [m, 'paye']);
      mettre(f, r.fixe, g.fixe + g.prevu, [m, 'fixe']);
      mettre(f, r.ech, g.echeance, [m, 'ech']);
      mettre(f, r.det, g.dette, [m, 'det']);
    });
    M.traj.months.forEach((nom, k) => {
      const m = C.rang.get(nom),
        g = L.regle[m];
      if (!g) return;
      if (k >= M.proj.rows.length) mettre(f, M.traj.S[k], g.paye, [m, 'paye']);
      mettre(f, M.traj.O[k], g.sorti, [m, 'sorti']);
      mettre(f, M.traj.A[k], L.cloturesA[m], [m, 'finA']);
      mettre(f, M.traj.B[k], L.cloturesB[m], [m, 'finB']);
    });
    if (T) {
      f = famille('tombe', 'Ce qui va tomber', 'chaque jour où un paiement est attendu', 'or');
      const retard = T.auj + 1,
        du = (i) => (T.obl[i] || []).reduce((s, o) => s + (o.type === 'paye' ? 0 : o.montant), 0);
      for (let i = L.auj + 1; i < C.jours.length; i++) {
        let v = L.duJour(i);
        if (i === Math.max(L.paye, L.auj + 1) && L.moisPaye === L.moisCur)
          for (let k = C.mois[L.moisCur].premier; k <= L.auj; k++) v += L.duJour(k);
        if (i - jours.z >= retard) mettre(f, du(i - jours.z), v, [i]);
      }
      f = famille('futurA', 'Demain, si tu tiens tes enveloppes', "ton solde de chaque soir jusqu'en 2034", 'mer');
      f.vide = false;
      for (let i = L.auj + 1; i < C.jours.length; i++) mettre(f, T.A[i - jours.z], L.futurA[i], [i]);
      f = famille('futurB', 'Demain, à ton rythme', "ton solde de chaque soir jusqu'en 2034", 'corail');
      f.vide = false;
      for (let i = L.auj + 1; i < C.jours.length; i++) mettre(f, T.Bas[i - jours.z], L.futurB[i], [i]);
    }
    const J = {familles, livre: L, n: 0, ko: 0, ms: Date.now() - ms0};
    familles.forEach((x) => {
      J.n += x.v1.length;
      J.ko += x.faux.length;
    });
    return J;
  }

  /* ---------- le nom d'un chiffre, et comment chaque moteur l'a trouvé ----------
   d = de quoi écrire : eur (euros), date (« 14 mars 2025 »), mois (« mars 2025 »), nb (nombre, mot). */
  const QUOI = {
    salaire: 'Salaire',
    extra: 'Revenus en plus',
    aides: 'Aides reçues',
    prets: 'Prêts reçus',
    epargneIn: 'Venu de tes autres comptes',
    epargneOut: 'Parti vers tes autres comptes',
    dep: 'Dépensé',
    projets: 'Projets',
    dettes: 'Dettes rendues',
    nb: "Nombre d'achats"
  };
  const JOURNEE = {
    solde: [
      'Ton solde',
      'La dernière fin de mois de ta banque, plus les opérations depuis.',
      'Ton tout premier solde, plus chaque opération depuis le premier jour.'
    ],
    calcule: [
      'Solde calculé',
      'La dernière fin de mois de ta banque, plus les opérations depuis.',
      'Ton tout premier solde, plus chaque opération depuis le premier jour.'
    ],
    banque: ['Solde donné par ta banque', 'Le dernier solde reçu.', 'Le dernier solde reçu, relu en centimes.'],
    explique: [
      "L'écart avec ta banque est-il expliqué ?",
      'Il essaie toutes les combinaisons de paiements récents.',
      'Il liste toutes les sommes possibles avec ces paiements.'
    ],
    attendu: ['Dit par toi, pas encore à la banque', 'La somme de ce que tu as saisi.', 'La somme de ce que tu as saisi, en centimes.'],
    salaire: ['Ta dernière paye', 'La dernière paye reçue.', 'La dernière ligne du compte « Revenus » au-dessus de 300 €.'],
    paye: [
      'Ta prochaine paye',
      'Le rang le plus tardif de tes dernières payes, en jours ouvrés de ta banque.',
      'Les jours ouvrés comptés un à un, sur un calendrier refait à la main avec ses jours fériés.'
    ],
    payeMin: [
      'Ta paye, au plus tôt',
      'Le rang le plus précoce de tes dernières payes, en jours ouvrés de ta banque.',
      'Les jours ouvrés comptés un à un, sur un calendrier refait à la main avec ses jours fériés.'
    ],
    jours: ['Jours avant la paye', 'La différence entre deux dates.', 'Les pages du calendrier, comptées une à une.'],
    apayer: [
      'À payer avant la paye',
      'Tes échéances rangées par mois, puis additionnées.',
      "Chaque jour jusqu'à la paye : qu'est-ce qui tombe ?"
    ],
    napayer: ['Paiements avant la paye', 'La longueur de la liste.', 'Compté jour après jour.'],
    reste: ['Reste pour vivre', 'Ton solde moins ce qui est à payer.', 'Ton solde moins ce qui tombe chaque jour, un par un.'],
    parjour: ["Par jour jusqu'à la paye", 'Le reste divisé par les jours.', 'La division posée sur des centimes entiers.'],
    vie: ['Tes enveloppes de vie courante', 'La somme de tes enveloppes.', 'La somme de tes enveloppes, en centimes.'],
    vraie: [
      'Ta vie courante, en vrai',
      'Tes 90 derniers jours, ramenés à un mois.',
      'Les mêmes 90 jours, relus ligne par ligne dans le grand livre.'
    ],
    tenable: [
      'Ce que tu peux dépenser par mois',
      'Le plus serré des cinq prochains mois.',
      'La plus petite des moyennes, comparées sans division.'
    ],
    serre: ['Le mois le plus serré', 'Celui qui décide de la limite.', 'Celui qui décide de la limite.']
  };
  const RYTHME = {
    env: 'si tu tiens tes enveloppes',
    cur: 'au rythme de ton dernier mois',
    hab: "comme d'habitude",
    prev: "au rythme du mois d'avant"
  };
  function dire(J, f, k, d) {
    const L = J.livre,
      C = L.C,
      c = f.cle[k],
      jour = (i) => d.date(C.jours[i].date),
      mois = (m) => d.mois(C.mois[m].nom),
      eu = (x) => d.eur(x / 100);
    const nb = (i) => (L.parJour.get(i) || []).length;
    if (f.id === 'jour') {
      if (c[0] === 'rythme')
        return {
          nom: 'Par jour, ' + RYTHME[L.fin.allures[c[1]]],
          un:
            {
              env: "Tes enveloppes additionnées, divisées par les jours d'un mois moyen.",
              hab: 'Le milieu de ce que tu as dépensé dans des moments semblables.'
            }[L.fin.allures[c[1]]] || 'Chaque dépense du mois, sans tes charges fixes, divisée par les jours.',
          deux:
            {
              env: 'Les mêmes enveloppes, en centimes entiers : un mois moyen fait 487 seizièmes de jour.',
              hab: 'Les mêmes moments, retrouvés et rejoués en centimes entiers.'
            }[L.fin.allures[c[1]]] || 'Le compteur de tout ce qui sort, moins celui des charges fixes, lus en début et en fin de mois.'
        };
      if (c[0] === 'arrivee')
        return {
          nom: 'Le jour de la paye, ' + RYTHME[L.fin.allures[c[1]]],
          un: 'Ton reste, moins ce rythme pendant ' + d.nb(L.jours, 'jour') + '.',
          deux: 'Le même chemin, descendu en centimes entiers.'
        };
      const x = JOURNEE[c[0]];
      return {nom: x[0], un: x[1], deux: x[2]};
    }
    if (f.id === 'soldes') {
      const i = c[0],
        M = C.mois[C.jours[i].m],
        n = nb(i),
        fin = i === M.dernier || i === L.auj;
      return {
        nom: 'Ton solde, ' + jour(i),
        jour: C.jours[i].date,
        un:
          "Il avance : la fin du mois d'avant, plus chaque opération jusqu'à ce soir-là" +
          (n ? ' (' + d.nb(n, 'opération') + ' ce jour-là)' : '') +
          '.',
        deux: fin
          ? "Le solde de fin donné par ta banque, ou celui d'aujourd'hui."
          : 'Il recule : ' +
            (M.dernier < L.auj ? 'la fin du mois' : "ton solde d'aujourd'hui") +
            ', moins chaque opération passée après ce soir-là.'
      };
    }
    if (f.id === 'depense') {
      const L1 = (L.parJour.get(c[0]) || []).filter((x) => x.c < 0 && x.compte[0] !== 'E');
      return {
        nom: 'Dépensé, ' + jour(c[0]),
        jour: C.jours[c[0]].date,
        un: 'La somme de ' + d.nb(L1.length, 'opération') + '.',
        deux:
          'Ce qui est sorti du compte de ta banque ce jour-là : ' +
          L1.slice(0, 4)
            .map((x) => eu(-x.c))
            .join(' + ') +
          (L1.length > 4 ? ' + …' : '') +
          '.'
      };
    }
    if (f.id === 'postes') {
      const [m, cat] = c,
        D = L.lu('D' + cat, m),
        P = L.lu('J' + cat, m),
        de = D[0] + P[0],
        a = D[1] + P[1],
        n = L.lignes.filter((x) => x.m === m && x.cat === cat && 'DJ'.includes(x.compte[0])).length;
      return {
        nom: cat + ', ' + mois(m),
        poste: [cat, C.mois[m].nom],
        un: 'La somme de ' + d.nb(n, 'opération') + ' de ce mois.',
        deux: 'Le compteur « ' + cat + ' » passe de ' + eu(de) + ' à ' + eu(a) + ' entre le début et la fin du mois.'
      };
    }
    if (f.id === 'mois') {
      const g = c[1] === 'groupe';
      return {
        nom: (g ? c[2] : QUOI[c[1]]) + ', ' + mois(c[0]),
        mois: C.mois[c[0]].nom,
        un: c[1] === 'nb' ? 'Les achats du mois, comptés.' : 'La somme des opérations de ce genre.',
        deux:
          c[1] === 'nb'
            ? "Le nombre d'écritures dans les comptes de dépense."
            : 'Tous les compteurs de ce genre, lus en début et en fin de mois.'
      };
    }
    if (f.id === 'matins') {
      if (c[0] === 'solde')
        return {
          nom: 'Ton solde du matin, ' + jour(c[1]),
          jour: C.jours[c[1]].date,
          un: 'Le chiffre que ta banque a envoyé ce jour-là.',
          deux: "Ton livre ce matin-là, moins les paiements par carte qu'elle n'avait pas encore passés."
        };
      const o = L.lues.lignes[c[1]];
      return {
        nom: o.libelle + ', ' + d.eur(o.montant) + ', ' + d.date(jour10(o.date)),
        jour: jour10(o.date),
        un: 'Lue dans ton solde du ' + d.date(jour10(o.vuLe)) + '.',
        deux: String(o.reconnue).startsWith('reste')
          ? 'La différence est la même, matin par matin.'
          : String(o.reconnue).startsWith('paye')
            ? 'Le montant et la date vont avec ta fiche de paye et le calendrier des banques.'
            : String(o.reconnue).startsWith('recu')
              ? "C'est la somme que l'appli de ta carte resto annonçait."
              : 'Le montant et la date vont avec ce que tu devais payer.'
      };
    }
    if (f.id === 'clotures')
      return {
        nom:
          'Fin ' +
          mois(c[0])
            .replace(/^/, 'de ')
            .replace(/^de (a|o)/, "d'$1"),
        mois: C.mois[c[0]].nom,
        un: L.clotures.some((x) => x.ouvert && x.m === c[0])
          ? "La fin du mois d'avant, plus tout ce qui est passé depuis : je n'ai pas encore le relevé de ce mois-là."
          : 'Le solde de fin donné par ta banque.',
        deux: 'Le livre tenu depuis le tout premier jour, sans jamais recopier ta banque.'
      };
    if (f.id === 'enseignes') {
      const x = L.enseignes.get(c[0]) || {};
      return {
        nom: (x.nom || c[0]) + {dep: ', dépensé en tout', recu: ', reçu en tout', nb: ', passages'}[c[1]],
        march: c[0],
        un: "Le total de cette enseigne dans l'index de la page.",
        deux: 'Le grand livre relu ligne par ligne : ' + d.nb((x.f || 0) + (x.g || 0), 'écriture') + '.'
      };
    }
    if (f.id === 'abos')
      return {
        nom: c[0] + {montant: ', montant', jour: ', jour du mois', statut: ', ce mois-ci'}[c[1]],
        poste: [c[0], L.cur],
        un: 'Trouvé dans tes 4 derniers mois : même poste, même prix, même période.',
        deux: 'La même recherche, avec des groupes comparés en centimes, sans moyenne à virgule.'
      };
    if (f.id === 'dettes')
      return {
        nom: c[0] ? c[0] + (c[1] === 'reste' ? ', reste à rendre' : ', déjà rendu') : 'Tout ce que tu dois',
        un: 'Tes échéances et tes virements, rangés par personne.',
        deux: c[1] === 'reste' ? 'Les échéances pas encore payées, une par une.' : 'Le compte « Prêts et dettes » du grand livre.'
      };
    if (f.id === 'regles') {
      const q = {
        paye: 'Ta paye',
        fixe: 'Charges fixes',
        ech: 'Échéances',
        det: 'Remboursements',
        sorti: 'Tout ce qui tombe',
        finA: 'Fin de mois, enveloppes tenues',
        finB: 'Fin de mois, à ton rythme'
      }[c[1]];
      return {
        nom: q + ', ' + mois(c[0]),
        un:
          c[1] === 'paye'
            ? 'Ta fiche de contrat, cherchée pour ce mois.'
            : /^fin/.test(c[1])
              ? "Le mois d'avant, plus la paye, moins les sorties."
              : 'Les paiements de ce mois, filtrés puis additionnés.',
        deux: c[1] === 'paye' ? 'Un calendrier où chaque mois porte la paye du contrat.' : "Chaque jour du mois : qu'est-ce qui tombe ?"
      };
    }
    const T = L.tombe.get(c[0]) || [],
      date = C.jours[c[0]].date;
    if (f.id === 'tombe')
      return {
        nom: 'Ce qui tombe, ' + jour(c[0]),
        jour: date,
        un: 'Les paiements de ce mois rangés à leur date.',
        deux: T.length
          ? T.slice(0, 3)
              .map((x) => x.nom + ' (' + GENRES[x.genre] + ')')
              .join(', ') +
            (T.length > 3 ? ' et ' + (T.length - 3) + ' autre' + (T.length > 4 ? 's' : '') : '') +
            '.'
          : 'Rien ne tombe ce jour-là.'
      };
    const g = L.regle[C.jours[c[0]].m];
    return {
      nom: 'Ton solde, ' + jour(c[0]),
      jour: date,
      un: 'Le mois découpé en jours, raccroché à sa fin de mois.',
      deux:
        g && c[0] >= L.paye
          ? "Le mois d'avant fermé au centime, la paye de " + eu(g.paye) + ", ce qui est tombé, et la vie courante jusqu'à ce soir-là."
          : "Ton solde d'aujourd'hui, moins ce qui est tombé et ton rythme jusqu'à ce soir-là."
    };
  }

  /* ---------- quand ils ne sont pas d'accord : l'enquête ----------
   Le premier jour faux, de combien, et dans quel poste : cela suffit presque toujours pour montrer l'opération du doigt. */
  function enqueter(J) {
    const L = J.livre,
      C = L.C,
      F = (id) => J.familles.find((f) => f.id === id),
      S = F('soldes'),
      P = F('postes'),
      pistes = [];
    if (!J.ko) return pistes;
    const cts = (f, k) => Math.round((f.v1[k] || 0) * 100) - Math.round((f.v2[k] || 0) * 100);
    // les enseignes dont le compte est faux : l'indice le plus précis, quand il existe
    const louches = new Map(),
      N = F('enseignes');
    if (N)
      N.faux.forEach((k) => {
        const [cle, quoi] = N.cle[k],
          y = louches.get(cle) || {dep: 0, recu: 0, nb: 0};
        y[quoi] = quoi === 'nb' ? (N.v1[k] || 0) - (N.v2[k] || 0) : cts(N, k);
        louches.set(cle, y);
      });
    const parMois = new Map();
    if (P)
      P.faux.forEach((k) => {
        const [m, cat] = P.cle[k];
        if (!parMois.has(m)) parMois.set(m, []);
        parMois.get(m).push({cat, e: cts(P, k)});
      });
    const debuts = new Map();
    if (S)
      S.faux.forEach((k) => {
        const i = S.cle[k][0],
          m = C.jours[i].m;
        if (!debuts.has(m)) debuts.set(m, {i, e: cts(S, k)});
      });
    new Set(Array.from(debuts.keys()).concat(Array.from(parMois.keys()))).forEach((m) => {
      const d = debuts.get(m),
        Q = parMois.get(m) || [],
        ici = d ? L.parJour.get(d.i) || [] : [];
      if (!d && Q.length === 2 && Q[0].e === -Q[1].e) {
        // le solde est juste, mais l'argent a changé de poste
        const moins = Q[0].e < 0 ? Q[0] : Q[1],
          plus = Q[0].e < 0 ? Q[1] : Q[0],
          R = L.lignes.filter((y) => y.m === m && y.cat === moins.cat && Math.abs(y.c) === Math.abs(moins.e));
        const memes = new Set(R.map((y) => y.o.lib)); // plusieurs achats du même prix ce mois-là : il les cite tous
        pistes.push({
          genre: 'range',
          m,
          ligne: memes.size === 1 ? R[0] : null,
          parmi: R,
          de: moins.cat,
          vers: plus.cat,
          c: Math.abs(moins.e)
        });
        return;
      }
      if (!d) {
        // le dernier jour d'un mois fermé : ta banque recale le solde, seuls les postes et les enseignes sont faux
        const q = Q[0] || {cat: null, e: 0},
          R = L.lignes.filter((x) => x.m === m && x.cat === q.cat && (!louches.size || louches.has(x.cle)));
        const V = R.filter((x) => x.c === (q.e < 0 ? q.e : -q.e)),
          jours = new Set(V.map((x) => x.i)); // même enseigne et même prix plusieurs fois : il ne choisit pas
        if (V.length)
          pistes.push({
            genre: q.e < 0 ? 'perdue' : 'double',
            m,
            i: jours.size === 1 ? V[0].i : null,
            ligne: V[0],
            parmi: V,
            c: Math.abs(q.e)
          });
        else pistes.push({genre: 'poste', m, cat: q.cat, c: q.e, ligne: R.length === 1 ? R[0] : null, parmi: R});
        return;
      }
      const cat = Q.length === 1 ? Q[0].cat : null,
        dansPoste = ici.filter((x) => !cat || x.cat === cat);
      const parEnseigne = dansPoste.filter((x) => louches.has(x.cle)),
        noms = new Set(parEnseigne.map((x) => x.cle)),
        compte = noms.size === 1 ? louches.get(parEnseigne[0].cle) : null,
        // un prélèvement et son rejet le même jour : même enseigne, même montant. Payé ou reçu, c'est le total faux qui le dit
        sens = compte && !!compte.dep !== !!compte.recu ? (compte.dep ? -1 : 1) : 0,
        duSens = sens ? parEnseigne.filter((x) => (x.c < 0 ? -1 : 1) === sens) : [],
        sur = duSens.length ? duSens : parEnseigne.length ? parEnseigne : dansPoste;
      // une enseigne qui compte un passage de moins a perdu une opération, un passage de plus l'a comptée deux fois
      const passages = compte && (parEnseigne.length === 1 || sens < 0) ? compte.nb : null;
      const perdue = passages == null || passages < 0 ? sur.find((x) => x.c === -d.e) : null;
      const double = passages == null || passages > 0 ? sur.find((x) => x.c === d.e) : null;
      const i = d.i,
        c = Math.abs(d.e);
      if (perdue) pistes.push({genre: 'perdue', m, i, ligne: perdue, c});
      else if (double) pistes.push({genre: 'double', m, i, ligne: double, c});
      else pistes.push({genre: 'montant', m, i, ligne: sur.length === 1 ? sur[0] : null, parmi: sur, cat, c: d.e});
    });
    if (!pistes.length)
      louches.forEach((y, cle) => {
        // de l'argent reçu, un dernier jour de mois : il ne reste que l'enseigne pour le dire
        const e = y.dep || y.recu,
          x = L.lignes.find((o) => o.cle === cle && Math.abs(o.c) === Math.abs(e));
        if (x && y.nb) pistes.push({genre: y.nb < 0 ? 'perdue' : 'double', m: x.m, i: x.i, ligne: x, c: Math.abs(e)});
      });
    return pistes;
  }

  // tout relire par enseigne : les libellés passent par le même dictionnaire (MARCHANDS), les totaux sont refaits
  function enseignes(L, lireLibelle) {
    const E = (L.enseignes = new Map());
    if (lireLibelle)
      L.lignes.forEach((x) => {
        if (x.o.lue === 'reste') return; // parti sans détail : aucune enseigne
        const l = lireLibelle(x.o.lib) || {};
        if (!l.cle) return;
        x.cle = l.cle;
        let y = E.get(l.cle);
        if (!y) E.set(l.cle, (y = {nom: l.marchand || l.cle, d: 0, k: 0, f: 0, g: 0}));
        if (x.c < 0) {
          y.d -= x.c;
          y.f++;
        } else {
          y.k += x.c;
          y.g++;
        }
      });
    return L;
  }

  /* Tout enchaîner. O : {brut, envois, banque, jour, regles, dateDe(instant) → 'AAAA-MM-JJ', lireLibelle, M, T, X} */
  function juger(O) {
    const t0 = Date.now(),
      M = O.M,
      scen = M.fdm.scen,
      rang = new Map(M.traj.months.map((m, k) => [m, k]));
    const temoin = {
      scen,
      parJour: M.fdm.parJour,
      reel: M.proj.reel,
      cloture: (m) => (rang.has(m) ? [M.traj.A[rang.get(m)], M.traj.B[rang.get(m)]] : null)
    };
    const lues = O.lues || (M.D && M.D.lues) || null,
      L = livre({brut: O.brut, envois: O.envois, banque: O.banque, jour: O.jour, regles: O.regles, dateDe: O.dateDe, temoin, lues});
    enseignes(L, O.lireLibelle);
    const J = comparer(M, O.T, O.X, L);
    J.ms = Date.now() - t0;
    return J;
  }

  window.JUGE = {juger, livre, comparer, enseignes, enqueter, dire, calendrier, centimes, arrondi, pareil};
})();
