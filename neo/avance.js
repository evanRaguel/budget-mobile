'use strict';
/* L'avance. Une fois la page ouverte et tant que personne n'y touche, elle prépare les autres écrans par petits morceaux :
   le premier toucher sur un onglet trouve tout prêt. Rien n'est affiché ni décidé ici, seulement calculé plus tôt ;
   ce qui n'est pas prêt à temps se calcule comme avant, au moment où on l'ouvre.
   Un écran s'inscrit avec NEO.avances.push([nom, faire, rang]) : `faire(M)` rend un générateur, et chaque `yield` laisse passer un geste.
   Le rang dit l'ordre : d'abord les onglets, les plus touchés, puis la première question, enfin les écrans détaillés. */
(function () {
  const NEO = window.NEO;
  if (!NEO || !NEO.avances) return;
  const POSE = 700, // millisecondes : rien ne démarre juste après un geste
    TRANCHE = 7, // millisecondes de calcul d'affilée
    SOUFFLE = 26; // puis la page respire
  let M = null,
    file = [],
    en = null,
    nom = '',
    t = 0,
    touche = 0;
  const E = {fait: [], ms: 0, pire: 0, pireNom: '', fini: false}; // lu par les essais
  ['pointerdown', 'touchmove', 'wheel', 'keydown', 'scroll'].forEach((e) =>
    addEventListener(e, () => (touche = performance.now()), {passive: true, capture: true})
  );
  const libre = () => !document.hidden && !NEO.fige() && performance.now() - touche > POSE;
  const plusTard = (ms) => {
    clearTimeout(t);
    t = setTimeout(pas, ms);
  };
  function pas() {
    if (NEO.M !== M) return; // de nouveaux chiffres : la suite repart avec eux
    if (!libre()) return plusTard(500);
    const t0 = performance.now();
    do {
      if (!en) {
        const f = file.shift();
        if (!f) {
          E.fini = true;
          return;
        }
        nom = f[0];
        try {
          en = f[1](M) || null;
        } catch (x) {
          en = null;
          console.error('avance ' + nom, x);
        }
        if (!en) E.fait.push(nom);
        continue;
      }
      let r = null;
      const t1 = performance.now();
      try {
        r = en.next();
      } catch (x) {
        r = {done: true};
        console.error('avance ' + nom, x);
      }
      const d1 = performance.now() - t1;
      NEO.travail(nom, t1);
      if (d1 > E.pire) {
        E.pire = d1;
        E.pireNom = nom;
      }
      if (r.done) {
        en = null;
        E.fait.push(nom);
      } else if (r.value && r.value.then) {
        // un fichier ou une police qui arrive : on reprend après
        const ici = en;
        compter(t0);
        r.value.then(
          () => en === ici && plusTard(SOUFFLE),
          () => en === ici && plusTard(SOUFFLE)
        );
        return;
      }
    } while (performance.now() - t0 < TRANCHE);
    compter(t0);
    plusTard(SOUFFLE);
  }
  const compter = (t0) => (E.ms += performance.now() - t0);
  function partir() {
    if (!NEO.M || NEO.M.D.sim || window.SANSAVANCE) return;
    M = NEO.M;
    en = null;
    file = NEO.avances.slice().sort((a, b) => a[2] - b[2]);
    Object.assign(E, {fait: [], ms: 0, pire: 0, fini: false});
    plusTard(900);
  }
  NEO.vigieFaite.push(partir);
  NEO.avance = {etat: () => E, partir};
})();
