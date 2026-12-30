'use strict';
/* L'index : chaque opération est lue une seule fois (marchand, ville, jour, poste), puis rangée.
   Tout ce qui répond, compare, prouve ou surveille passe par ici : une seule façon de compter, celle du moteur (M.stat).
   NEO.base(M) → {L, marchands, cats, villes, zones, mois, chercher, compter} ; aucun réseau, aucune donnée ici. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    LIEN = new Set([
      'le',
      'la',
      'les',
      'de',
      'du',
      'des',
      'd',
      'l',
      'un',
      'une',
      'et',
      'a',
      'au',
      'aux',
      'en',
      'sur',
      'chez',
      'mon',
      'ma',
      'mes',
      'ton',
      'ta',
      'tes',
      'pour',
      'par',
      'the'
    ]);
  // texte sans accent ni ponctuation, en minuscules : « L'Opéra » → « l opera »
  const plat = (s) =>
    String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/œ/g, 'oe')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  // nom à l'écran : un libellé déjà écrit pour toi reste tel quel, un libellé de banque devient le nom de l'enseigne
  const joli = (o) => {
    const t = String(o.libelle || '');
    if (!/^(VIR|PRLV) /.test(t) && /[a-zà-ÿ]{3}/.test(t.replace(/XXXX\w*/g, ''))) return t.replace(/\s*\([^)]*\)\s*$/, '');
    const l = window.MARCHANDS ? window.MARCHANDS.lire(t) : null;
    return (l && l.marchand) || t;
  };
  let der = null,
    X = null;
  const ranger = (O, cle, nom, o) => {
    const g = (O[cle] = O[cle] || {cle, nom, L: [], dep: 0, recu: 0, nb: 0, cats: {}, villes: {}, prem: o.date, der: o.date});
    g.L.push(o);
    if (o.v < 0) {
      g.nb++;
      g.dep -= o.v;
    } else g.recu += o.v;
    g.cats[o.cat] = (g.cats[o.cat] || 0) + 1;
    if (o.ville) g.villes[o.ville] = (g.villes[o.ville] || 0) + 1;
    if (o.date < g.prem) g.prem = o.date;
    if (o.date > g.der) g.der = o.date;
    return g;
  };
  function base(M) {
    M = M || NEO.M;
    if (der === M && X && X.rep === (window.MARCHANDS && window.MARCHANDS.reperes)) return X;
    X = indexer(M);
    der = M;
    return X;
  }
  // l'index d'un modèle, sans le garder : sert aussi à relire un modèle qu'on a saboté exprès (neo/verdict.js)
  function indexer(M) {
    const MA = window.MARCHANDS,
      num = window.TEMPS.num,
      X = {M, rep: MA && MA.reperes, L: [], marchands: {}, cats: {}, villes: {}, zones: {}, mois: {}},
      H = {},
      flou = [];
    M.ops.forEach((o, i) => {
      // de l'argent parti sans détail n'a pas de marchand
      const l = o.reconnue === 'reste' ? {type: 'sans'} : MA ? MA.lire(o.libelle) : {},
        j = num(o.date),
        x = {
          i,
          o,
          id: o.id || '',
          date: o.date,
          j,
          mois: o.mois,
          an: o.mois.slice(0, 4),
          wd: (j + 4) % 7,
          v: o.montant,
          cat: o.cat,
          grp: o.grp,
          k: o.k,
          rendu: o.rendu || '', // le jour où cet achat t'a été rendu en entier
          nom: joli(o),
          cle: l.cle || '',
          ville: l.ville || '',
          zone: l.zone || '',
          type: l.type || 'carte',
          enLigne: !!l.enLigne
        };
      x.txt = ' ' + plat([o.libelle, l.marchand, o.cat, o.note, o.precision, x.ville].filter(Boolean).join(' ')) + ' ';
      X.L.push(x);
      // la banque a écrit comment l'argent est parti, ou alors le libellé a été réécrit pour toi et il ne le dit plus
      if (l.sur && x.cle) {
        const h = (H[x.cle + (x.v < 0)] = H[x.cle + (x.v < 0)] || {});
        h[x.type] = (h[x.type] || 0) + 1;
      } else if (l.sur === false) flou.push(x);
      if (x.cle) ranger(X.marchands, x.cle, l.marchand, x);
      ranger(X.cats, x.cat, x.cat, x);
      if (x.ville) ranger(X.villes, x.ville, x.ville, x);
      if (x.zone) ranger(X.zones, x.zone, x.zone, x);
      (X.mois[x.mois] = X.mois[x.mois] || []).push(x);
    });
    // libellé réécrit : le moyen de paiement habituel de ce marchand, sinon celui de ce genre de somme
    flou.forEach((x) => {
      const h = H[x.cle + (x.v < 0)];
      if (h) x.type = Object.keys(h).sort((a, b) => h[b] - h[a])[0];
      else if (x.v > 0) x.type = x.k === 'rembachat' ? 'remboursement' : 'virement';
      else if (x.grp === 'Charges fixes') x.type = /^Loyer/.test(x.cat) ? 'virement' : 'prelevement';
    });
    return X;
  }
  /* Une seule règle de compte, la même que M.stat : les remboursements d'achat diminuent la dépense ; projets, dettes, prêts et virements entre tes comptes sont à part. */
  function compter(L) {
    const b = B(),
      R = {
        dep: 0,
        projets: 0,
        dettes: 0,
        recu: 0,
        salaire: 0,
        aides: 0,
        extra: 0,
        prets: 0,
        rembourse: 0,
        entre: 0,
        sortie: 0,
        nb: 0,
        nbDep: 0,
        nbRecu: 0,
        n: L.length
      };
    L.forEach((x) => {
      const v = x.v === undefined ? x.montant : x.v; // une opération du modèle se compte comme une opération de l'index
      if (v < 0) R.sortie -= x.k === 'epargne_out' ? 0 : v;
      if (x.k === 'epargne_in' || x.k === 'epargne_out') {
        R.entre += v;
        return;
      }
      if (x.k === 'revenu') {
        R.recu += v;
        R.nbRecu++;
        if (x.cat === 'Revenus' || x.cat === 'Salaire') R.salaire += v;
        else if (x.cat === 'Revenus en plus') R.extra += v;
        else R.aides += v;
        return;
      }
      if (x.k === 'pret') {
        R.prets += v;
        return;
      }
      if (v < 0) R.nb++;
      if (x.k === 'dette') R.dettes -= v;
      else if (x.k === 'projet') R.projets -= v;
      else {
        R.dep -= v;
        if (v > 0) R.rembourse += v;
        else R.nbDep++;
      }
    });
    for (const k in R) if (!/^n/.test(k)) R[k] = b.r2(R[k]);
    R.tout = b.r2(R.dep + R.projets + R.dettes);
    return R;
  }
  /* Ce qu'un endroit t'a coûté, dans une liste d'opérations : ce qu'il t'a rendu est déduit. Pour une personne ou un compte à toi (envois), c'est ce que tu
     as envoyé : ce qui revient est dit à côté. */
  const envois = (L) => L.every((x) => x.type === 'virement') || L.some((x) => x.k === 'epargne_in' || x.k === 'epargne_out'),
    coute = (L, env) =>
      env
        ? B().r2(
            -B().sum(
              L.filter((x) => x.v < 0),
              (x) => x.v
            )
          )
        : compter(L).tout;
  // regrouper par clé et trier par dépense : [{cle, v, nb, L}]
  function grouper(L, f) {
    const G = {};
    L.forEach((x) => {
      const k = f(x);
      if (k == null || k === '') return;
      (G[k] = G[k] || {cle: k, L: []}).L.push(x);
    });
    return Object.values(G)
      .map((g) => {
        const c = compter(g.L);
        g.v = c.tout;
        g.nb = c.nb;
        g.recu = c.recu;
        return g;
      })
      .sort((x, y) => y.v - x.v || (x.cle < y.cle ? -1 : 1));
  }
  /* ---------- fautes de frappe : distance entre deux mots (lettres changées, oubliées, en trop, inversées) ---------- */
  function ecart(a, b, max) {
    if (a === b) return 0;
    const n = a.length,
      m = b.length;
    if (Math.abs(n - m) > max) return max + 1;
    let p2 = null,
      p = Array.from({length: m + 1}, (_, j) => j);
    for (let i = 1; i <= n; i++) {
      const q = [i];
      let mn = i;
      for (let j = 1; j <= m; j++) {
        let v = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        q[j] = v;
        if (v < mn) mn = v;
      }
      if (mn > max) return max + 1;
      p2 = p;
      p = q;
    }
    return p[m];
  }
  const tolere = (w) => (w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0);
  const proche = (a, b) => {
    const t = tolere(a.length < b.length ? a : b);
    return t > 0 && a[0] === b[0] && ecart(a, b, t) <= t;
  };
  // un même « habituel » partout : le mois du milieu parmi les 6 d'avant
  const habituel = (M, m, f) => {
    const b = B(),
      L = [];
    let k = m;
    for (let i = 0; i < 6; i++) {
      k = b.prevM(k);
      if (k < M.months[0]) break;
      L.push(f(k));
    }
    return L.length >= 3 ? b.median(L) : null;
  };
  /* Où tu étais, jour après jour, d'après tes paiements sur place : la suite de séjours qui contredit le moins d'opérations, chaque changement de région coûtant 1,4.
   Une opération isolée (siège d'une enseigne, achat daté en retard) ne fait donc pas un voyage ; trois, oui. */
  function sejours(M) {
    const X = base(M);
    if (X.sejours) return X.sejours;
    const J = [],
      Z = Object.keys(X.zones),
      noms = (X.rep && X.rep.zones) || {};
    X.L.forEach((x) => {
      if (!x.zone || x.enLigne) return;
      let d = J[J.length - 1];
      if (!d || d.j !== x.j) J.push((d = {j: x.j, date: x.date, n: {}, t: 0, L: []}));
      d.n[x.zone] = (d.n[x.zone] || 0) + 1;
      d.t++;
      d.L.push(x);
    });
    let c = Z.map(() => 0);
    const de = J.map((d) => {
      const m = Math.min(...c) + 1.4,
        km = c.indexOf(Math.min(...c)),
        v = [];
      c = c.map((x, k) => {
        const reste = x <= m;
        v.push(reste ? k : km);
        return (reste ? x : m) + d.t - (d.n[Z[k]] || 0);
      });
      return v;
    });
    let z = c.indexOf(Math.min(...c));
    const S = [];
    for (let k = J.length - 1; k >= 0; k--) {
      const d = J[k],
        s = S[0];
      if (s && s.zone === Z[z]) {
        s.a = d.date;
        s.ja = d.j;
        s.L = d.L.concat(s.L);
      } else
        S.unshift({
          zone: Z[z],
          nom: (noms[Z[z]] || {}).nom || 'à ' + Z[z],
          ici: !!(noms[Z[z]] || {}).ici,
          a: d.date,
          b: d.date,
          ja: d.j,
          jb: d.j,
          L: d.L.slice()
        });
      z = de[k][z];
    }
    return (X.sejours = S);
  }
  /* Un capteur : un fichier de chiffres publics que le robot tient à jour dans ton dépôt privé (capteurs/prix.json…).
   Rend tout de suite ce que l'appareil connaît déjà, relit le dépôt au plus toutes les six heures, et prévient quand il y a du neuf.
   Les fichiers du matin portent le jour de leur tournée : passé 7 heures, celui d'hier se redemande toutes les dix minutes. */
  const CAPT = {},
    HEURE = 36e5;
  const patience = (X) =>
    X && X.jour && NEO.M && X.jour < NEO.M.today && window.MATIN && window.MATIN.local(new Date().toISOString()).n >= 7
      ? HEURE / 6
      : 6 * HEURE;
  function capteur(nom, neuf) {
    const c = (CAPT[nom] = CAPT[nom] || {X: (NEO.ls('neo-c-' + nom) || {}).X || null, at: (NEO.ls('neo-c-' + nom) || {}).at || 0, E: []});
    if (neuf && !c.E.includes(neuf)) c.E.push(neuf);
    if (!c.va && Date.now() - c.at > patience(c.X) && Date.now() - (c.essai || 0) > 12e4 && B().tok()) {
      c.va = true;
      c.essai = Date.now(); // une panne : on réessaie au plus toutes les deux minutes
      B()
        .gh('/contents/' + (nom.includes('/') ? nom : 'capteurs/' + nom) + '.json', null, null, true)
        .then(async (r) => {
          if (!r.ok) return;
          const X = JSON.parse(await r.text()),
            change = JSON.stringify(X) !== JSON.stringify(c.X);
          c.X = X;
          c.at = Date.now();
          NEO.ls('neo-c-' + nom, {at: c.at, X});
          if (!change) return;
          c.E.forEach((f) => {
            try {
              f(X);
            } catch (x) {
              console.error(x);
            }
          });
          if (NEO.tiroirs) setTimeout(() => NEO.tiroirs.remplir(null, 1), 60); // les noms des tiroirs citent ces fichiers
        })
        .catch(() => {})
        .then(() => {
          c.va = false;
        });
    }
    return c.X;
  }
  // un premier fichier du robot encore en route : on attend avant d'annoncer un nombre qui changerait sous les yeux
  capteur.enRoute = (nom) => {
    const c = CAPT[nom];
    return !!(c && c.va && !c.X);
  };
  /* Les jours finis sous zéro, depuis ta première opération : un seul compte pour toute la page. */
  function rouge() {
    const T = NEO.T,
      a = Math.max(0, window.TEMPS.num(NEO.M.ops.reduce((d, o) => (o.date < d ? o.date : d), NEO.M.today)) - T.d0);
    let n = 0;
    for (let i = a; i <= T.vu; i++) if (T.A[i] < 0) n++;
    return {jours: n, sur: T.vu - a + 1};
  }
  // l'enveloppe d'un poste ce mois-ci, ou null
  const enveloppe = (cat) => {
    const x = ((NEO.M && NEO.M.D.enveloppes) || []).find((y) => y.categorie === cat),
      v = x ? B().n(x.budget) : 0;
    return v > 0 ? v : null;
  };

  /* ---------- un « ? » ou un « : » ne commence jamais une ligne ----------
     L'espace devant ? ! : ; » € % et après « devient insécable, sur chaque texte qui arrive à l'écran, avant qu'il soit peint.
     De même entre un nombre et son mois ou son unité : « le 11 » en bout de ligne et « janvier » à la suivante se lisent mal. Un nombre ne se coupe pas
     non plus à ses milliers (« 1 840 »), ni une heure à ses minutes ; « 06 h 47 », comme l'écrit un mail, se dit « 6 h 47 ». */
  const SEULE = / ([?!:;»€%])/g,
    UNITE =
      /(\d|1er) (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|janv\.|févr\.|avr\.|juil\.|sept\.|oct\.|nov\.|déc\.|min|km|h)(?![a-zéèû])/g,
    HMIN = /(^|\D)0?(\d{1,2})[ \u00a0]h[ \u00a0](?=\d\d(?!\d))/g,
    MILLE = /(\d) (?=\d{3}(?!\d))/g,
    fine = (t) =>
      t
        .replace(SEULE, '\u00a0$1')
        .replace(/« /g, '«\u00a0')
        .replace(HMIN, '$1$2\u00a0h\u00a0')
        .replace(UNITE, '$1\u00a0$2')
        .replace(MILLE, '$1\u00a0'),
    ABRI = /^(SCRIPT|STYLE|TEXTAREA|OPTION)$/;
  function finir(n) {
    if (n.nodeType === 3) {
      const t = n.nodeValue;
      if (
        t.length > 1 &&
        (/ [?!:;»€%]|[\dr] [jfmasondhk\d]/.test(t) || t.indexOf('« ') >= 0) &&
        !(n.parentNode && ABRI.test(n.parentNode.nodeName))
      ) {
        const f = fine(t);
        if (f !== t) n.nodeValue = f;
      }
      return;
    }
    if (n.nodeType !== 1 || ABRI.test(n.nodeName)) return;
    const w = document.createTreeWalker(n, 4);
    let x;
    while ((x = w.nextNode())) finir(x);
  }
  if (window.MutationObserver && !window.SANSTYPO) {
    finir(document.body);
    new MutationObserver((L) => L.forEach((m) => m.addedNodes.forEach(finir))).observe(document.body, {childList: true, subtree: true});
  }
  Object.assign(NEO, {
    fine,
    rouge,
    enveloppe,
    base,
    indexer,
    capteur,
    sejours,
    joli,
    habituel,
    bilan: compter,
    envois,
    coute,
    grouper,
    plat,
    ecart,
    proche,
    LIEN
  });
})();
