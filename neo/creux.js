'use strict';
/* « Le creux à passer » : ton argent monte jusqu'en 2034, mais il descend d'abord. Un grand chiffre au bout du chemin ne vaut rien s'il cache le trou du milieu.
   Cette feuille dit combien de fins de mois finissent sous zéro, la plus basse, ce qui creuse, et la somme exacte à trouver chaque mois pour ne jamais y passer.
   L'interrupteur ajoute cette somme et refait tout le calcul avec le moteur de la page ; les pistes proposées sont celles qui la couvrent. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET;
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v, o) => P(v, Object.assign({rond: 1}, o)),
    NB = '\u00a0';
  let AVEC = false, // l'interrupteur : le même chemin avec la somme en plus
    X = null; // ce que la feuille montre

  // le creux d'un futur, jusqu'à un mois donné (rien : jusqu'au bout)
  function lire(f, jusque) {
    const c = NEO.futurs.calcul(f);
    return B().creux(c.mois, c.V, jusque, B().nextM(NEO.M.cur), B().partIci(NEO.M));
  }
  const defaut = () => NEO.futurs.liste()[0];
  // la somme entre dès le mois prochain, même si ce futur compte déjà un gain qui commence plus tard ;
  // quand la paye de ce mois-ci est encore à venir, elle commence aujourd'hui, au prorata des jours qui restent
  const plusDe = (f, v) => {
    const du = B().nextM(NEO.M.cur),
      ici = B().partIci(NEO.M),
      cur = NEO.M.cur,
      S =
        f.S.extra && f.S.extraDu > du
          ? Object.assign({}, f.S, {plus: (f.S.plus || []).concat([{du, au: null, v}])})
          : Object.assign({}, f.S, {extra: (f.S.extra || 0) + v});
    return {S: ici ? Object.assign(S, {plus: (S.plus || []).concat([{v: B().r2(v * ici), du: cur, au: cur, avant: 1}])}) : S};
  };

  // d'aujourd'hui au point le plus bas : chaque somme, et le total retombe sur le chiffre affiché
  function compte(c, i) {
    const V = c.V,
      S = c.T.S,
      O = c.T.O,
      vie = (j) => (j < 1 ? vie(1) : S[j] - O[j] - (V[j] - V[j - 1]));
    let s = 0,
      o = 0,
      v = 0;
    for (let j = 0; j <= i; j++) {
      s += S[j];
      o += O[j];
      v += vie(j);
    }
    return {base: V[0] - S[0] + O[0] + vie(0), s, o, v, n: i + 1, fin: V[i]};
  }
  // les pistes par mois encore ouvertes : la plus sûre qui suffit seule, sinon les meilleures jusqu'à couvrir la somme
  function couvrir(somme) {
    if (!window.PISTES || !NEO.T) return {L: [], tot: 0};
    const L = window.PISTES.liste(NEO.M, NEO.T)
      .filter((p) => p.active && !p.fait && p.mois >= 1)
      .sort((a, b) => b.mois * b.cert - a.mois * a.cert);
    const seule = L.filter((p) => p.mois >= somme && p.cert >= 0.5)[0];
    if (seule) return {L: [seule], tot: seule.mois, seule};
    const R = [];
    let tot = 0;
    for (const p of L) {
      if (tot >= somme) break;
      R.push(p);
      tot += p.mois;
    }
    return {L: R, tot};
  }

  const chemin = () => (AVEC ? NEO.futurs.calcul(plusDe(X.f, X.C.plus)).V : X.c.V),
    lePlusBas = (V) => V.slice(0, X.C.a + 5).reduce((a, v, i, T) => (v < T[a] ? i : a), 0);
  const tete = (v, m) =>
    '<p class="n-gros cr-gros' + (v < 0 ? ' neg' : '') + '">' + P0(v) + '<small>Ton point le plus bas, fin ' + B().fml(m) + '</small></p>';
  function barres() {
    const {C, c} = X,
      V = chemin(),
      z = Math.min(c.V.length - 1, C.a + 4),
      bas = lePlusBas(V),
      L = [];
    for (let k = 0; k <= z; k++) L.push({m: c.mois[k], v: B().r2(V[k]), on: k === bas ? 1 : 0});
    return NEO.graphe({t: 'mois', signe: 1, L});
  }
  function dit() {
    const {f, C, c} = X,
      b = B();
    if (AVEC) {
      const V = chemin(),
        k = lePlusBas(V);
      return tete(V[k], c.mois[k]) + '<p>Avec ' + P0(C.plus) + ' de plus chaque mois, ton compte ne finit plus un seul mois sous zéro.</p>';
    }
    const s0 = c.T.S[C.i],
      s1 = c.T.S[C.i + 1],
      monte = s1 != null && s1 - s0 > 20;
    return (
      tete(C.v, C.m) +
      '<p>' +
      (f.id === 'tenir' ? 'Même en tenant tes enveloppes' : 'Dans ce futur') +
      ', ton compte finit <b class="n-m">' +
      b.plural(C.n, 'mois', 'mois') +
      '</b> sous zéro' +
      (C.n > 1 ? ', entre ' + b.fml(c.mois[C.de]) + ' et ' + b.fml(c.mois[C.a]) : ', en ' + b.fml(c.mois[C.de])) +
      '.' +
      (monte ? ' Il remonte quand ta paye passe à ' + P0(s1) + ', en ' + b.fml(c.mois[C.i + 1]) + '.' : '') +
      '</p>'
    );
  }
  function rendre() {
    const {C, c} = X,
      b = B(),
      t = compte(c, C.i),
      R = couvrir(C.plus),
      vu = NEO.espace === 'futur';
    return (
      '<div id="cr-dit" aria-live="polite">' +
      dit() +
      '</div><div id="cr-g">' +
      barres() +
      '</div><button type="button" class="co-regle" role="switch" data-act="cr-avec" aria-checked="' +
      AVEC +
      '"><span><b>Avec ' +
      P0(C.plus) +
      ' de plus par mois</b><small>La plus petite somme ronde qui efface le creux, dès ' +
      (b.partIci(NEO.M) ? "aujourd'hui" : 'le mois ' + b.deM(b.nextM(NEO.M.cur))) +
      '</small></span><i></i></button><h3>Où trouver ces ' +
      P0(C.plus) +
      '</h3>' +
      (R.L.length
        ? '<p>' +
          (R.seule
            ? 'Une seule de tes pistes suffit.'
            : R.tot >= C.plus
              ? 'Ces ' + b.plural(R.L.length, 'piste', 'pistes') + ' ensemble couvrent la somme.'
              : 'Tes pistes par mois en couvrent ' + P0(R.tot) + '. Le reste se joue sur tes dépenses.') +
          '</p><div class="n-liste">' +
          R.L.map((p) =>
            NEO.ligne(b.esc(p.nom), P0(p.mois), {
              sous: b.chances(p.cert) + ', ' + b.plural(Math.round(p.effort), 'minute') + ' de ton temps',
              dsous: 'par mois',
              act: 'cr-piste',
              data: 'data-id="' + b.esc(p.id) + '"'
            })
          ).join('') +
          '</div>'
        : "<p>Aucune piste ouverte ne rapporte chaque mois : la somme est à prendre sur tes dépenses, ou sur une rentrée d'argent.</p>") +
      '<h3>Ce qui creuse</h3><div class="n-liste">' +
      NEO.ligne('Ce que tu aurais fin ' + b.MOISL[+NEO.M.cur.slice(5, 7) - 1], P0(t.base)) +
      NEO.ligne('Tes payes', P0(t.s, {signe: 1}), {sous: b.plural(t.n, 'mois', 'mois')}) +
      NEO.ligne('Charges, loyer et dettes', P0(-t.o)) +
      NEO.ligne('Vie de tous les jours', P0(-t.v)) +
      NEO.ligne('<b>Fin ' + b.fml(C.m) + '</b>', '<b>' + P0(t.fin) + '</b>') +
      '</div><p class="n-note">Ce chemin ne compte pas les frais que ta banque prend quand tu es sous zéro : en vrai, le creux serait un peu plus profond. Il ne compte pas non plus d\'imprévu.</p>' +
      '<div class="d-boutons">' +
      (vu ? '<button type="button" class="d-bt fort" data-act="cr-ile">Le voir dans ta ville</button>' : '') +
      '<button type="button" class="d-bt' +
      (vu ? '' : ' fort') +
      '" data-act="cr-pistes">Toutes mes pistes</button></div>'
    );
  }
  /* ouvrir le creux d'un futur (rien : enveloppes tenues). Rend faux s'il n'y en a pas. */
  NEO.creux = {
    lire,
    ouvrir: (id) => {
      if (NEO.M.aveugle) {
        // tant que je ne vois pas ton compte, ce creux serait inventé : la seule chose utile est ton solde
        NEO.phrase.ouvrir('solde ');
        return true;
      }
      const f = NEO.futurs.liste().find((x) => x.id === id) || defaut(),
        C = lire(f);
      if (!C) {
        B().toast('Dans ce futur, ton compte ne passe jamais sous zéro.');
        return false;
      }
      AVEC = false;
      X = {f, C, c: NEO.futurs.calcul(f)};
      NEO.feuille({id: 'creux', titre: f.id === 'tenir' ? 'Le creux à passer' : 'Le creux de « ' + f.nom + ' »', html: rendre()});
      return true;
    },
    // la phrase courte, pour les écrans qui affichent le grand chiffre de 2034
    phrase: (f, jusque) => {
      if (NEO.M.aveugle) return {C: null, muet: true, t: 'Calculé depuis ton solde du ' + B().fj(NEO.M.vuLe) + ' : donne-moi le nouveau'};
      const C = lire(f || defaut(), jusque);
      return C
        ? {
            C,
            t:
              // deux lignes sur un téléphone
              'Avant ça, <span class="n-m">' +
              B().plural(C.n, 'mois', 'mois') +
              '</span> sous zéro, au pire ' +
              P0(C.v) +
              ' en ' +
              B().MOIS[+C.m.slice(5, 7) - 1] +
              ' ' +
              C.m.slice(0, 4)
          }
        : null;
    },
    X: () => X
  };
  Object.assign(NEO.ACTES, {
    creux: (b) => NEO.creux.ouvrir(b && b.dataset ? b.dataset.f : null),
    'cr-avec': (b) => {
      AVEC = !AVEC;
      b.setAttribute('aria-checked', AVEC);
      document.getElementById('cr-dit').innerHTML = dit();
      document.getElementById('cr-g').innerHTML = barres();
    },
    'cr-piste': (b) => NEO.fichePiste(b.dataset.id),
    'cr-pistes': () => NEO.fermer(() => NEO.aller('gagner')),
    'cr-ile': () => {
      const {f, C} = X;
      NEO.fermer(() => {
        const id = AVEC ? NEO.futurs.accueillir({nom: B().n(C.plus) + NB + '€ de plus par mois', S: plusDe(f, C.plus).S}) : f.id;
        if (NEO.ville34 && NEO.ville34.montrer) NEO.ville34.montrer(id, C.i + 1);
      });
    }
  });
})();
