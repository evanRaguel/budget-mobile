'use strict';
/* La gare de départ : la carte de l'espace Futur d'où part « La ligne 2034 ». L'écran lui-même (neo/traversee.js) et son moteur
   (moteur/traversee.js) ne se chargent qu'ici, quand la carte approche ou quand on monte à bord : la page n'attend jamais après eux. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    REG = () => (window.BUDGET_PLUS_API ? window.BUDGET_PLUS_API.REG : null);
  const charger = () => NEO.besoin('moteur/traversee.js').then(() => NEO.besoin('neo/traversee.js'));
  function partir() {
    if (!NEO.M) return;
    if (NEO.M.aveugle) {
      B().toast("Il me faut ton solde d'aujourd'hui avant de prendre la ligne.");
      return;
    }
    charger().then(
      () => NEO.traversee.ouvrir(),
      () => B().toast("Je n'arrive pas à charger la ligne. Vérifie ta connexion, puis réessaie.")
    );
  }
  function rendre(el, M) {
    if (M.aveugle) {
      el.innerHTML = '';
      return;
    }
    const G = (REG() && REG().get('traversee', {})) || {},
      j = (G.journal || [])[0],
      n = Math.round(M.traj.months.length / 12),
      P0 = (v) => NEO.prix(v, {rond: 1});
    el.innerHTML =
      '<div class="n-carte tv-carte"><button type="button" class="tv-vue" data-act="traversee" aria-label="Ouvrir La ligne 2034"><canvas aria-hidden="true"></canvas></button><header><h2>La ligne 2034</h2><p class="n-note">Tes ' +
      n +
      ' prochaines années en métro aérien. La hauteur de la voie est ton argent, chaque station est un choix, et le train de ton agent roule à côté.</p></header>' +
      (j ? '<p class="tv-der">Ta dernière arrivée : <b>' + P0(j.fin) + '</b>. Ton agent : <b>' + P0(j.agent) + '</b>.</p>' : '') +
      '<div class="d-boutons"><button type="button" class="d-bt fort" data-act="traversee">' +
      (G.cours ? 'Reprendre le trajet' : 'Départ') +
      '</button></div></div>';
    const cv = el.querySelector('canvas'),
      z = el.querySelector('.tv-vue'),
      peindre = () =>
        NEO.auCalme(() => {
          const l = z.clientWidth,
            h = z.clientHeight;
          if (l > 60 && h > 40 && cv.isConnected) NEO.traversee.vignette(cv, l, h);
        });
    charger().then(
      () => {
        peindre();
        if (window.ResizeObserver) {
          let l0 = z.clientWidth;
          new ResizeObserver(() => {
            if (Math.abs(z.clientWidth - l0) < 2) return;
            l0 = z.clientWidth;
            peindre();
          }).observe(z);
        }
      },
      () => z.remove()
    );
  }
  // la petite image de la carte rejoue déjà toute une partie de ton agent : ses essais se font d'avance, une station à la fois
  NEO.avances.push([
    'la ligne 2034',
    function* (M) {
      yield charger();
      const X = window.TRAVERSEE;
      if (!X || NEO.M !== M) return;
      const P = X.partie(M, {n: 1, mer: 'calme'}),
        A = {};
      yield;
      for (const x of P.bouees) {
        A[x.id] = x.agent(P, Object.assign({}, A));
        yield;
      }
    },
    6
  ]);
  NEO.module('futur', {id: 'traversee', ordre: 5, large: 1, haut: 420, rendre});
  NEO.ACTES.traversee = partir;
  if (NEO.trouvables)
    NEO.trouvables.push((M, plus) =>
      plus('jeu', 'La ligne 2034', 'Tes 8 prochaines années en métro aérien', partir, {
        m: 'jeu jouer simulateur simulation avenir futur metro train ligne station terminus viaduc rail traversee bateau mer bouee partie',
        d: 'Une décision à chaque station, et le train de ton agent à côté du tien.',
        w: 6
      })
    );
})();
