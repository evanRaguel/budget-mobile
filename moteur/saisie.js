'use strict';
/* Une phrase suffit : « 12,50 tabac hier et 30 essence » → deux dépenses, avec leur date et leur poste.
   Lit ce que tu écris ou dictes comme tu parles : montants en chiffres ou en lettres, « 2 paquets à 12,60 »,
   « 20 litres à 2,07 », hier, samedi, le 12, il y a 3 jours, plusieurs achats dans la même phrase, une ligne par achat.
   Le même fichier sert à la page et au widget. Aucun réseau, aucune donnée : le poste est deviné par celui qui appelle.

   SAISIE.lire(texte, {jour: 'AAAA-MM-JJ', deviner(mots, montant, date) → {cat, …}}) →
     {genre: 'depense' | 'recu' | 'solde' | 'annule' | 'question' | 'vide',
      achats: [{montant, date, dateDite, reprise, mots, lib, qte, prixUn, doute, manque, a, b, …ce que rend deviner}],
      marques: [{a, b, r}]   (r : montant, date, qte, mot, lien, futur ; positions dans ton texte)
      total} */
(function (racine, fabrique) {
  const api = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = api;
  racine.SAISIE = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const plat = (s) =>
    String(s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[’`´]/g, "'");
  const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  const ABREGE = {janv: 0, jan: 0, fevr: 1, fev: 1, avr: 3, juil: 6, sept: 8, sep: 8, oct: 9, nov: 10, dec: 11};
  const plusJ = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const jourSem = (d) => new Date(d + 'T12:00:00Z').getUTCDay();

  /* ---------- les nombres écrits en lettres ---------- */
  const UN = {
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
    treize: 13,
    quatorze: 14,
    quinze: 15,
    seize: 16
  };
  const DIZ = {vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, septante: 70, huitante: 80, nonante: 90};
  const estNombre = (w) => UN[w] != null || DIZ[w] != null || /^(cent|cents|mille)$/.test(w);
  // lit une suite de mots à partir de i ; rend {v, n} (n : mots mangés) ou null. « et » ne compte qu'entre dizaine et un (vingt et un)
  function enLettres(W, i) {
    let v = 0,
      bloc = 0,
      k = i,
      vu = false,
      der = '';
    for (; k < W.length; k++) {
      const w = W[k];
      if (w === 'et') {
        if (DIZ[der] && /^(un|une|onze)$/.test(W[k + 1] || '')) continue;
        break;
      }
      if (UN[w] != null) {
        const u = UN[w];
        if (der && UN[der] != null && !(der === 'dix' && u >= 7 && u <= 9) && !(der === 'quatre' && w === 'vingts')) break;
        bloc += u;
        vu = true;
      } else if (DIZ[w] != null) {
        if (/^vingts?$/.test(w) && der === 'quatre' && bloc % 100 === 4)
          bloc += 76; // quatre-vingts
        else if (der && (UN[der] != null || DIZ[der] != null)) break;
        else bloc += DIZ[w];
        vu = true;
      } else if (/^cents?$/.test(w)) {
        if (bloc >= 100) break;
        bloc = (bloc || 1) * 100;
        vu = true;
      } else if (w === 'mille') {
        if (v) break;
        v = (bloc || 1) * 1000;
        bloc = 0;
        vu = true;
      } else break;
      der = w;
    }
    return vu ? {v: v + bloc, n: k - i} : null;
  }

  /* ---------- les dates ---------- */
  const NOMJ = '(dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)',
    NOMM = '(' + MOIS.join('|') + '|' + Object.keys(ABREGE).join('|') + ')\\.?';
  const MOMENT = '(?: (?:matin|midi|soir|apres[ -]midi|aprem|nuit))?';
  const im = (w) => (ABREGE[w] != null ? ABREGE[w] : MOIS.indexOf(w));
  function dates(J) {
    const bon = (y, m, d) => {
      const t = new Date(Date.UTC(y, m, d));
      return t.getUTCMonth() === m && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
    };
    const an = +J.slice(0, 4),
      mo = +J.slice(5, 7) - 1,
      rec = (y, m, d) => {
        let x = bon(y, m, d);
        if (x && x > J) x = bon(y - 1, m, d) || x;
        return x;
      };
    const arriere = (w, strict) => {
      const k = JOURS.indexOf(w);
      let d = strict ? plusJ(J, -1) : J;
      while (jourSem(d) !== k) d = plusJ(d, -1);
      return d;
    };
    return [
      [new RegExp('\\bavant[ -]hier' + MOMENT + '\\b'), () => plusJ(J, -2)],
      [new RegExp('\\bhier' + MOMENT + '\\b'), () => plusJ(J, -1)],
      [/\b(?:apres[ -]demain|demain)(?: (?:matin|midi|soir))?\b/, () => 'futur'],
      [new RegExp('\\b(?:le )?' + NOMJ + ' prochain\\b'), () => 'futur'],
      [
        /\b(?:aujourd'?\s?hui|ce matin|ce midi|cet(?:te)? (?:apres[ -]midi|aprem)|ce soir|cette nuit|tout a l'heure|a l'instant|maintenant)\b/,
        () => J
      ],
      [
        /\bil y a (\d{1,2}|un|une|deux|trois|quatre|cinq|six|sept|huit|dix|quinze) (jours?|semaines?)\b/,
        (m) => plusJ(J, -(UN[m[1]] || +m[1]) * (/^s/.test(m[2]) ? 7 : 1))
      ],
      [
        new RegExp('\\b(?:le )?(?:' + NOMJ + ' )?(1er|\\d{1,2}) ' + NOMM + '(?: (20\\d\\d))?\\b'),
        (m) => (m[4] ? bon(+m[4], im(m[3]), parseInt(m[2], 10)) : rec(an, im(m[3]), parseInt(m[2], 10)))
      ],
      [
        /\b(?:le )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b(?!\s?(?:€|e\b|euro))/,
        (m) => {
          const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : 0;
          return +m[2] < 1 || +m[2] > 12 ? null : y ? bon(y, +m[2] - 1, +m[1]) : rec(an, +m[2] - 1, +m[1]);
        }
      ],
      [
        new RegExp('\\b(?:le |du |de )?' + NOMJ + '(?: (dernier|passe))?' + MOMENT + '(?: (dernier|passe))?\\b'),
        (m) => arriere(m[1], !!(m[2] || m[3]))
      ],
      [
        /\b(?:le |du )(1er|\d{1,2})(?![\d.,€/]| ?(?:€|e\b|eur|euros?|balles?|h\b|x\b|litres?))\b/,
        (m) => {
          const d = parseInt(m[1], 10);
          if (d < 1 || d > 31) return null;
          let x = bon(an, mo, d);
          if (!x || x > J) x = bon(mo ? an : an - 1, (mo + 11) % 12, d);
          return x;
        }
      ],
      [
        /\bce week[ -]?end\b|\ble week[ -]?end dernier\b/,
        () => {
          const w = jourSem(J);
          return w === 0 ? plusJ(J, -1) : w === 6 ? J : plusJ(J, -(w + 1));
        },
        true
      ]
    ];
  }

  /* ---------- les mots qui ne disent rien de l'achat ---------- */
  const CREUX = new Set(
    (
      "j'ai jai ai je tu on a j c' c'est cest ete pris prit prise prendre paye payer payes paie depense depenser achete acheter achetes mis mettre coute coutait " +
      "note noter notes ajoute ajouter rajoute marque compte enregistre mets met rentre saisis pour de du des d' d le la les l' l un une au aux en et avec dans sur chez " +
      "euro euros eur balles balle encore aussi plus puis ensuite apres environ moi me mon ma mes par carte cb sans contact s'il te plait stp svp merci hop voila total tout ca " +
      'fait faire lache claque'
    ).split(' ')
  );
  const VERBE = /^(?:pris|prit|prise|paye|payer|payes|achete|acheter|achetes|depense|mis|commande|commander)$/;
  const QUESTION =
    /\?|^(?: *)(?:combien|quand|pourquoi|comment|est[ -]ce|quel(?:le)?s?|qui|ou|puis[ -]je|peux[ -]tu|dis[ -]moi|montre|compare)\b|\b(?:est[ -]ce que|je peux|puis[ -]je|on peut|si je|si j'|et si|combien|ai[ -]je|me l'acheter|m'acheter|d'ici|vaut le coup|je (?:veux|voudrais|aimerais|hesite)|envie d(?:e\b|'))/;
  const RECU =
    /\b(?:j'ai recu|jai recu|recu|recois|touche|gagne|rembourse(?: par)?|on m'a (?:rendu|donne|vire|rembourse|envoye|verse|prete|offert|file)|m'a (?:rendu|donne|vire|rembourse|envoye|verse|prete|offert|file)|salaire|paye de|vendu|j'ai trouve|jai trouve|j'ai eu (?=\d))/;
  const SOLDE =
    /\b(?:mon solde|solde|sur mon compte|(?:ma|la) banque (?:affiche|dit|montre)|(?:mon |l')appli(?:cation)?(?: de (?:ma|la) banque)? (?:affiche|dit|montre)|il me reste|il reste|mon compte (?:affiche|est a))\b|^ *j'?ai (?:encore |bien )?[\d .,]+(?:€|euros?)? *sur (?:mon |l'|ma |la )(?:appli(?:cation)?|banque)(?: de (?:ma |la )?banque)? *$/;
  // sortir des billets n'est pas annuler une dépense
  const RETRAIT = /\b(?:j'ai retire|jai retire|on a retire|je viens de retirer|retraits?|distributeur)\b/;
  const ANNULE = /\b(?:annule|annuler|supprime|supprimer|enleve|enlever|retire|retirer|efface|effacer)\b/;

  /* ---------- lire ---------- */
  function lire(texte, o) {
    o = o || {};
    const brut = String(texte == null ? '' : texte),
      J = o.jour || new Date().toISOString().slice(0, 10);
    const R = {genre: 'vide', achats: [], marques: [], total: 0, texte: brut};
    // « plat » garde les mêmes positions que ton texte : une lettre pour une lettre
    let s = '';
    for (const c of brut) {
      const x = c === '\n' ? '\n' : plat(c);
      s += x.length === c.length ? x : (x || ' ').charAt(0) + ' '.repeat(Math.max(0, c.length - 1));
    }
    s = s.replace(/[\u00a0\u202f\t]/g, ' ');
    if (!s.trim()) return R;
    const brutS = s;
    if (QUESTION.test(s)) {
      R.genre = 'question';
      return R;
    }
    const blanc = (a, b) => {
      s = s.slice(0, a) + ' '.repeat(b - a) + s.slice(b);
    };
    const D = [],
      A = [],
      Q = [];
    // 1. les dates d'abord : « le 12 » n'est pas un prix
    dates(J).forEach(([re, f, flou]) => {
      for (let t = 0; t < 12; t++) {
        const m = s.match(re);
        if (!m) break;
        const d = f(m);
        const a = m.index,
          b = a + m[0].length;
        if (!d) {
          s = s.slice(0, a) + s.slice(a, b).replace(/\//g, '\u0001') + s.slice(b);
          if (m[0].includes('/')) continue;
          break;
        }
        D.push({a, b, d, flou: !!flou});
        blanc(a, b);
      }
    });
    s = s.replace(/\u0001/g, '/');
    // l'heure ne compte pas : « vers 18 h 30 »
    for (let m; (m = s.match(/\b(?:a |vers |des )?\d{1,2} ?h(?: ?\d{2})?\b/));) blanc(m.index, m.index + m[0].length);
    // 2. les montants en chiffres : 12,50 ; 12€50 ; 12 euros 50 ; 1 200 ; 2 x 5,20
    const NB = '(\\d{1,3}(?: \\d{3})+(?!\\d)|\\d+)(?:[.,](\\d{1,2})(?!\\d))?',
      DEV = '(€|euros?\\b|eur\\b|balles?\\b|e(?![a-z0-9]))';
    const RM = new RegExp('(?:€ ?)?' + NB + ' ?(?:' + DEV + '(?: ?(\\d{2})(?![\\d.,/]| ?(?:€|euros?|eur\\b|balles?)))?)?', 'g');
    const N = [];
    let m;
    while ((m = RM.exec(s))) {
      if (!m[0]) {
        RM.lastIndex++;
        continue;
      }
      const fin = m[0].replace(/\s+$/, '').length,
        av = s[m.index - 1] || ' ',
        ap = s[m.index + fin] || ' ';
      if (/[a-z]/.test(av) && av !== 'x') continue;
      if (/[a-z]/.test(ap) && !m[3] && ap !== 'x') continue; // « h2o », « 4g » : pas un prix
      const e = +m[1].replace(/ /g, ''),
        ct = m[2] ? +(m[2].length === 1 ? m[2] + '0' : m[2]) : m[4] ? +m[4] : 0;
      N.push({a: m.index, b: m.index + fin, v: r2(e + ct / 100), dev: !!m[3] || m[0][0] === '€', dec: !!m[2], cts: !!m[4]});
    }
    // 3. les montants en lettres : « douze euros cinquante », « trente d'essence »
    const W = [];
    {
      const re = /[a-z']+/g;
      let w;
      const t = s.replace(/-/g, ' ');
      while ((w = re.exec(t))) W.push({w: w[0].replace(/^(?:d|l)'/, ''), a: w.index, b: w.index + w[0].length});
    }
    const mots = W.map((x) => x.w),
      dansN = (x) => N.some((n) => x.a < n.b && x.b > n.a);
    for (let i = 0; i < W.length; i++) {
      if (!estNombre(mots[i]) || dansN(W[i])) continue;
      const x = enLettres(mots, i);
      if (!x) continue;
      let k = i + x.n,
        b = W[k - 1].b,
        v = x.v,
        dev = false,
        cts = false;
      if (/^(euros?|eur|balles?)$/.test(mots[k] || '')) {
        dev = true;
        b = W[k].b;
        k++;
        const c = estNombre(mots[k] || '') ? enLettres(mots, k) : null;
        if (c && c.v < 100) {
          v = r2(v + c.v / 100);
          cts = true;
          b = W[k + c.n - 1].b;
          k += c.n;
        }
      }
      N.push({a: W[i].a, b, v, dev, cts, lettres: true, petit: x.v < 5 || /^(un|une)$/.test(mots[i])});
      i = k - 1;
    }
    // « dans 3 jours », « les 3 prochains mois », « 2 semaines » : du temps, pas de l'argent
    for (let i = N.length - 1; i >= 0; i--)
      if (
        !N[i].dev &&
        !N[i].dec &&
        /^ ?(?:(?:prochaine?|derniere?|premiere?)s? )?(?:jours?|semaines?|mois|ans?|annees?|heures?|minutes?|mins?|mn)\b/.test(
          s.slice(N[i].b)
        )
      )
        N.splice(i, 1);
    N.sort((x, y) => x.a - y.a);
    // « 50 centimes », « 2 euros et 20 centimes » : des centimes, pas des euros
    for (let i = 0; i < N.length; i++) {
      const n = N[i],
        c = s.slice(n.b).match(/^ ?(?:centimes?|cts?|cents?)\b/),
        p = N[i - 1];
      if (!c) continue;
      n.b += c[0].length;
      if (n.cts) continue; // « 12 euros 50 centimes » : déjà comptés
      Object.assign(n, {v: r2(n.v / 100), dev: true, petit: false});
      if (p && p.dev && !p.dec && !p.cts && /^ ?(?:et )?$/.test(s.slice(p.b, n.a))) {
        p.v = r2(p.v + n.v);
        p.b = n.b;
        N.splice(i--, 1);
      }
    }
    // 4. quantités : « 2 paquets à 12,60 », « 3 x 5,20 », « 20 litres à 2,07 »
    const fort = (n) => n.dev || n.dec;
    for (let i = 0; i < N.length; i++) {
      const n = N[i],
        z = N[i + 1];
      if (n.pris) continue;
      const entre = z ? s.slice(n.b, z.a) : '';
      if (z && !n.dev && /^ ?[x*×] ?$/.test(entre)) {
        n.pris = z.pris = true;
        const q = n.dec ? z.v : n.v,
          p = n.dec ? n.v : z.v;
        A.push({a: n.a, b: z.b, v: r2(q * p), qte: q, un: p, sur: true});
        continue;
      }
      if (z && !n.dev && /^ [a-z' -]{2,28} a $/.test(entre) && !/\b(?:et|puis|plus)\b/.test(entre)) {
        n.pris = z.pris = true;
        Q.push({a: n.a, b: n.b, q: n.v});
        A.push({a: z.a, b: z.b, v: r2(n.v * z.v), qte: n.v, un: z.v, sur: true});
        continue;
      }
    }
    const libres = N.filter((n) => !n.pris),
      COUPE = /[,;+\n]|\b(?:et|puis|ensuite|plus)\b/;
    libres.forEach((n) => {
      const apres = s.slice(n.b, n.b + 14),
        nom = apres.match(
          /^ (paquets?|cafes?|bieres?|menus?|pizzas?|tacos|kebabs?|sandwichs?|billets?|places?|litres?|l|pains?|baguettes?|bouteilles?|canettes?|tickets?|tranches?)\b/
        );
      // un autre montant dans le même morceau de phrase : « 2 paquets 25,20 », 25,20 est le total ; sinon « 8 kebab » est un prix, et « 2 cafés » attend le sien
      const meme = nom && N.some((x) => x !== n && !COUPE.test(s.slice(Math.min(n.b, x.b), Math.max(n.a, x.a))));
      if (!fort(n) && nom && (meme || n.petit || (n.v <= 4 && /s$/.test(nom[1])))) {
        Q.push({a: n.a, b: n.b, q: n.v});
        return;
      }
      if (n.petit && !n.dev) return; // « un », « deux » tout seuls ne sont pas des prix
      if (!(n.v > 0) || (!n.dev && !n.dec && !n.lettres && n.v >= 1900 && n.v <= 2100)) return; // une année n'est pas un prix
      A.push({a: n.a, b: n.b, v: n.v, sur: fort(n)});
    });
    A.sort((x, y) => x.a - y.a);
    D.sort((x, y) => x.a - y.a);
    // 5. les mots qui restent, et les coupures possibles
    const pris = A.concat(D, Q),
      dedans = (a, b) => pris.some((x) => a < x.b && b > x.a),
      T = [],
      C = [];
    {
      const re = /[a-z0-9][a-z0-9'&.-]*|\n|[;+,]/g;
      let w;
      while ((w = re.exec(s))) {
        const a = w.index,
          b = a + w[0].length,
          x = w[0];
        if (dedans(a, b)) continue;
        if (x === '\n' || x === ';' || x === '+') {
          C.push({a, b, f: 3});
          continue;
        }
        if (x === ',') {
          C.push({a, b, f: 2});
          continue;
        }
        if (/^(?:puis|ensuite)$/.test(x)) {
          C.push({a, b, f: 3});
          continue;
        }
        if (x === 'et' || x === 'plus') {
          C.push({a, b, f: 1});
          T.push({a, b, w: x, creux: true});
          continue;
        }
        const nu = x.replace(/^(?:d|l|j|m|s|c|qu)'/, '').replace(/[.'-]+$/, '');
        T.push({
          a: b - x.length + (x.length - x.replace(/^(?:d|l|j|m|s|c|qu)'/, '').length),
          b,
          w: nu,
          creux: !nu || CREUX.has(x) || CREUX.has(nu)
        });
      }
    }
    R.genre = ANNULE.test(s) && !RETRAIT.test(s) ? 'annule' : SOLDE.test(s) && A.length === 1 ? 'solde' : 'depense';
    if (R.genre === 'depense' && RECU.test(s) && !/\b(?:paye|achete|depense)\b/.test(s)) R.genre = 'recu';
    if (R.genre !== 'depense') {
      const re = R.genre === 'annule' ? ANNULE : R.genre === 'solde' ? SOLDE : RECU,
        m0 = brutS.match(re);
      if (m0)
        T.forEach((t) => {
          if (t.a < m0.index + m0[0].length && t.b > m0.index) t.creux = true;
        });
    }
    const plein = T.filter((t) => !t.creux);
    // 6. un morceau par montant ; un morceau sans montant mais avec un verbe d'achat attend son prix
    const avant = A.length && !plein.some((t) => t.b <= A[0].a),
      B = [0]; // « 12,50 tabac » (le montant d'abord) ou « tabac 12,50 »
    for (let i = 0; i + 1 < A.length; i++) {
      const L = C.filter((c) => c.a >= A[i].b && c.b <= A[i + 1].a),
        f = Math.max(0, ...L.map((c) => c.f)),
        F = L.filter((c) => c.f === f);
      B.push(F.length ? (avant ? F[F.length - 1] : F[0]).a : avant ? A[i + 1].a : A[i].b);
    }
    B.push(s.length + 1);
    const morceaux = A.length
      ? A.map((x, i) => ({x, a: B[i], b: B[i + 1]}))
      : plein.length || D.length
        ? [{x: null, a: 0, b: s.length + 1}]
        : [];
    // « 30 d'essence et payé une bombe » : la bombe n'a pas de prix, on le demande au lieu de l'oublier
    if (R.genre === 'depense')
      for (let i = morceaux.length - 1; i >= 0; i--) {
        const g = morceaux[i];
        if (!g.x) continue;
        const c = C.filter((y) => y.a >= g.a && y.b <= g.b && y.a > g.x.b).find((y) => {
          const suite = T.filter((t) => t.a >= y.b && t.b <= g.b && t.w !== 'et');
          if (Q.some((q) => q.a >= y.b && q.a - y.b < 6 && q.b <= g.b) && suite.some((t) => !t.creux)) return true;
          return (
            suite.length > 1 &&
            VERBE.test((suite.find((t) => !/^(?:j'ai|jai|ai|j)$/.test(t.w)) || {}).w || '') &&
            suite.some((t) => !t.creux)
          );
        });
        if (c) {
          morceaux.splice(i + 1, 0, {x: null, a: c.a, b: g.b});
          g.b = c.a;
        }
      }
    // « 30 essence », puis « pain » sur sa ligne à lui : un autre achat, qui attend son prix. Un prix seul sur sa ligne va avec sa voisine
    if (R.genre === 'depense')
      for (let i = morceaux.length - 1; i >= 0; i--) {
        const g = morceaux[i],
          N = C.filter((y) => s[y.a] === '\n' && y.a > g.a && y.b < g.b).map((y) => y.a);
        if (!N.length) continue;
        const L = [g.a].concat(N).map((a, k) => ({x: null, a, b: k < N.length ? N[k] : g.b})),
          mots = (l) => plein.some((t) => t.a >= l.a && t.b <= l.b),
          G = [];
        let p = g.x ? L.findIndex((l) => g.x.a >= l.a && g.x.b <= l.b) : -1;
        if (g.x && p < 0) continue;
        if (g.x && !mots(L[p])) {
          const v = (avant ? [p + 1, p - 1] : [p - 1, p + 1]).find((k) => L[k] && mots(L[k]));
          if (v != null) {
            const u = Math.min(p, v);
            L.splice(u, 2, {x: null, a: L[u].a, b: L[u + 1].b});
            p = u;
          }
        }
        L.forEach((l, k) => {
          if (k === p) l.x = g.x;
          // une ligne sans rien à acheter (une date, un mot de liaison) reste avec celle d'avant
          if (l.x || mots(l) || !G.length) G.push(l);
          else G[G.length - 1].b = l.b;
        });
        if (G.length > 1 && !G[0].x && !mots(G[0])) G.splice(0, 2, {x: G[1].x, a: G[0].a, b: G[1].b});
        morceaux.splice(i, 1, ...G);
      }
    const dite = D.filter((d) => d.d !== 'futur');
    morceaux.forEach((g) => {
      const M = plein.filter((t) => t.a >= g.a && t.b <= g.b),
        dedansD = D.filter((d) => d.a >= g.a && d.b <= g.b),
        d0 = dedansD.find((d) => d.d !== 'futur'),
        fut = dedansD.find((d) => d.d === 'futur');
      const avantD = dite.filter((d) => d.a < g.a).pop(),
        apresD = dite[0] && !/[\n;]/.test(brut.slice(g.a, dite[0].a)) ? dite[0] : null,
        d = d0 || avantD || apresD, // « hier » dit à la fin vaut pour toute la phrase, pas pour les lignes d'avant
        q = Q.find((x) => x.a >= g.a && x.b <= g.b);
      const L = M.map((t) => brut.slice(t.a, t.b)),
        z = {
          montant: g.x ? g.x.v : null,
          date: d ? d.d : J,
          dateDite: !!d0,
          reprise: !!d && !d0,
          flou: !!(d && d.flou),
          mots: M.map((t) => t.w),
          dits: L,
          qte: g.x && g.x.qte ? g.x.qte : q ? q.q : null,
          prixUn: g.x && g.x.un ? g.x.un : null,
          a: g.a,
          b: Math.min(g.b, brut.length)
        };
      if (!g.x) z.manque = 'montant';
      if (fut) z.futur = true;
      z.lib = etiquette(brut, M, pris, z.qte);
      if (
        RETRAIT.test(brutS) &&
        M.every((t) => /^(?:retire|retirer|retraits?|distributeur|liquide|especes?|billets?|cash|viens)$/.test(t.w))
      ) {
        z.mots = ['retrait'];
        z.lib = 'Retrait';
      }
      if (!z.mots.length && g.x == null) return;
      if (o.deviner) Object.assign(z, o.deviner(z.mots, z.montant, z.date, z) || {});
      R.achats.push(z);
    });
    R.total = r2(R.achats.reduce((t, x) => t + (x.montant || 0), 0));
    A.forEach((x) => R.marques.push({a: x.a, b: x.b, r: 'montant'}));
    D.forEach((x) => R.marques.push({a: x.a, b: x.b, r: x.d === 'futur' ? 'futur' : 'date'}));
    Q.forEach((x) => R.marques.push({a: x.a, b: x.b, r: 'qte'}));
    T.forEach((t) => R.marques.push({a: t.a, b: t.b, r: t.creux ? 'lien' : 'mot'}));
    R.marques.sort((x, y) => x.a - y.a);
    if (!R.achats.length) R.genre = 'vide';
    return R;
  }
  // le nom écrit sur la ligne : tes mots, dans leur ordre, avec les petits mots qui les relient (sans le prix ni la date)
  function etiquette(brut, M, pris, qte) {
    if (!M.length) return '';
    let t = '';
    M.forEach((m, i) => {
      const w = brut.slice(m.a, m.b);
      if (!i) {
        t = w;
        return;
      }
      let lien = '';
      for (let k = M[i - 1].b; k < m.a; k++) lien += pris.some((x) => k >= x.a && k < x.b) ? ' ' : brut[k];
      lien = lien.replace(/[\s,;+]+/g, ' ');
      t += (/^[ '’a-zA-Zàâéèêëîïôûùüç-]{1,14}$/.test(lien) && lien.trim().split(' ').length <= 2 ? lien : ' ') + w;
    });
    t = t
      .trim()
      .replace(/^(?:de |du |des |d'|la |le |les |l')/i, '')
      .replace(/ +/g, ' ');
    if (qte > 1 && !/^\d/.test(t)) t = String(qte).replace('.', ',') + ' ' + t;
    return t.charAt(0).toUpperCase() + t.slice(1, 60);
  }
  return {lire, enLettres, plusJ};
});
