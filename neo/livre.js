'use strict';
/* Le grand livre : quel argent a payé quoi. Chaque euro reçu est un lot daté ; l'euro arrivé le premier est dépensé le premier.
   À découvert, la dépense attend : c'est le prochain argent qui la paie. Un remboursement rend l'argent à la source qui avait payé.
   Tout est compté en centimes entiers : la somme des lots restants est ton solde, au centime. Aucun réseau, aucune donnée ici. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET;
  // le proche qui t'aidait n'est nommé que dans ta fiche privée
  const proche = () => B().PERSO.proche;
  const SOURCES = {
    paye: ['Ta paye', '#ffd36a'],
    get aide() {
      return [proche().replace(/^./, (x) => x.toUpperCase()), '#ff9ccb'];
    },
    caf: ['La CAF', '#3dacff'],
    comptes: ['Tes autres comptes', '#9fd8d0'],
    proches: ['Tes proches', '#8f66ef'],
    plus: ['Revenus en plus', '#b2ec7b'],
    cheque: ['Chèques', '#ffb27a'],
    rendu: ['Remboursements', '#8fceff'],
    get pret() {
      return ['Prêt de ' + proche(), '#e58ab0'];
    },
    depart: ['Déjà là au départ', '#b1b0b8'],
    avenir: ['Pas encore payé', '#ff8a72'],
    annule: ['Paiement annulé', '#b1b0b8']
  };
  // d'où vient une entrée d'argent
  function source(x) {
    if (x.k === 'pret') return 'pret';
    if (x.k === 'epargne_in') return 'comptes';
    if (x.k === 'revenu')
      return x.cat === 'Revenus en plus'
        ? 'plus'
        : /^(Revenus|Salaire)$/.test(x.cat)
          ? 'paye'
          : /^Aide de /.test(x.cat)
            ? 'aide'
            : /CAF/.test(x.cat)
              ? 'caf'
              : /ch[èe]que/i.test(x.cat)
                ? 'cheque'
                : 'plus';
    return /virement/i.test(x.cat) ? 'proches' : 'rendu';
  }
  let garde = null;
  /* → {parts[i] : [{s, c, j}] pour chaque opération (centimes, positif = payé par cette source, négatif = rendu à cette source),
      entree[i] : {s, c} pour l'argent neuf, restes : [{s, c, j}], solde} */
  function livre(M) {
    M = M || NEO.M;
    if (garde && garde.M === M) return garde;
    const L = NEO.base(M)
        .L.map((x) => x)
        .sort((a, b) => a.j - b.j || b.v - a.v || a.i - b.i),
      parts = [],
      entree = [],
      lots = [],
      attente = [];
    let tete = 0;
    const h0 = (M.D.historique || []).slice().sort((x, y) => (x.mois < y.mois ? -1 : 1))[0],
      c0 = Math.round((h0 ? B().n(h0.solde_debut) : 0) * 100),
      jDebut = L.length ? L[0].j : 0;
    const payer = (i, s, c, j) => {
      const P = (parts[i] = parts[i] || []),
        q = P.find((y) => y.s === s && y.j === j && y.c > 0);
      if (q) q.c += c;
      else P.push({s, c, j});
    };
    const recevoir = (s, c, j) => {
      while (c > 0 && attente.length) {
        const a = attente[0],
          k = Math.min(c, a.c);
        payer(a.i, s, k, j);
        a.c -= k;
        c -= k;
        if (!a.c) attente.shift();
      }
      if (c > 0) lots.push({s, c, j});
    };
    const depenser = (i, c) => {
      while (c > 0 && tete < lots.length) {
        const l = lots[tete],
          k = Math.min(c, l.c);
        payer(i, l.s, k, l.j);
        l.c -= k;
        c -= k;
        if (!l.c) tete++;
      }
      if (c > 0) attente.push({i, c});
    };
    if (c0 > 0) lots.push({s: 'depart', c: c0, j: jDebut});
    else if (c0 < 0) attente.push({i: -1, c: -c0});
    const passes = {}; // par poste : les achats encore remboursables, du plus récent au plus ancien
    L.forEach((x) => {
      const c = Math.round(Math.abs(x.v) * 100);
      if (!c) return;
      if (x.v < 0) {
        depenser(x.i, c);
        (passes[x.cat] = passes[x.cat] || []).push({x, c});
        return;
      }
      if (x.k !== 'rembachat') {
        entree[x.i] = {s: source(x), c};
        recevoir(source(x), c, x.j);
        return;
      }
      // un remboursement : d'abord le même marchand, puis le même poste, du plus récent au plus ancien
      let r = c;
      const D = passes[x.cat] || [],
        rendre = (test) => {
          for (let k = D.length - 1; k >= 0 && r > 0; k--) {
            const d = D[k];
            if (!d.c || !test(d.x)) continue;
            let u = Math.min(r, d.c);
            d.c -= u;
            r -= u;
            const at = attente.find((y) => y.i === d.x.i);
            if (at) {
              const z = Math.min(u, at.c);
              at.c -= z;
              u -= z;
              payer(d.x.i, 'annule', z, x.j);
              (parts[x.i] = parts[x.i] || []).push({s: 'annule', c: -z, j: x.j});
              if (!at.c) attente.splice(attente.indexOf(at), 1);
            } // rejeté avant d'être payé : personne ne l'a payé
            (parts[d.x.i] || [])
              .filter((y) => y.c > 0 && y.s !== 'annule')
              .forEach((y) => {
                if (u <= 0) return;
                const z = Math.min(u, y.c - (y.r || 0));
                if (z <= 0) return;
                y.r = (y.r || 0) + z;
                u -= z;
                (parts[x.i] = parts[x.i] || []).push({s: y.s, c: -z, j: y.j});
                recevoir(y.s, z, y.j);
              });
            if (u > 0) {
              (parts[x.i] = parts[x.i] || []).push({s: 'rendu', c: -u, j: x.j});
              recevoir('rendu', u, x.j);
            }
          }
        };
      if (x.cle) rendre((y) => y.cle === x.cle);
      rendre(() => true);
      if (r > 0) {
        entree[x.i] = {s: source(x), c: r};
        recevoir(source(x), r, x.j);
      }
    });
    attente.forEach((a) => {
      if (a.i >= 0) payer(a.i, 'avenir', a.c, NEO.base(M).L[a.i].j);
    });
    const restes = lots.slice(tete).filter((l) => l.c > 0);
    garde = {
      M,
      parts,
      entree,
      restes,
      attente,
      depart: c0,
      solde: restes.reduce((s, l) => s + l.c, 0) - attente.reduce((s, a) => s + a.c, 0)
    };
    return garde;
  }
  /* L'âge de ton argent : combien de jours chaque euro a attendu avant d'être dépensé, en moyenne. Négatif : dépensé avant d'arriver. */
  function age(L) {
    const G = livre(),
      T = NEO.base(NEO.M).L;
    let c = 0,
      s = 0;
    L.forEach((x) => {
      if (x.v >= 0) return;
      (G.parts[x.i] || []).forEach((p) => {
        if (p.c > 0 && p.s !== 'avenir' && p.s !== 'annule') {
          c += p.c;
          s += p.c * (T[x.i].j - p.j);
        }
      });
    });
    return c ? s / c : null;
  }
  Object.assign(NEO, {livre, SOURCES, sourceDe: source, ageArgent: age});
})();
