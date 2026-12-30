'use strict';
/* Départ : branche la coque sur le moteur, puis ouvre la page. Chargé en dernier. */
(function () {
  const NEO = window.NEO,
    B = window.BUDGET,
    $ = (id) => document.getElementById(id);
  // repères personnels (villes, enseignes) : dans ton dépôt privé, gardés sur l'appareil
  const FORME = 2; // à augmenter quand le programme attend davantage des repères : ils sont alors relus tout de suite
  const R0 = NEO.ls('neo-reperes');
  if (R0 && window.MARCHANDS) window.MARCHANDS.configurer(R0.R);
  let repVu = false; // une seule lecture par ouverture, puis une fois par jour
  NEO.reperes = async () => {
    try {
      if (repVu || !window.MARCHANDS || !B.tok() || (R0 && R0.f === FORME && Date.now() - R0.at < 864e5)) return;
      repVu = true;
      const r = await B.gh('/contents/reperes.json', null, null, true);
      if (!r.ok) return;
      const R = JSON.parse(await r.text());
      NEO.ls('neo-reperes', {at: Date.now(), f: FORME, R});
      if (R0 && JSON.stringify(R0.R) === JSON.stringify(R)) return;
      const poser = () => window.MARCHANDS.configurer(R);
      if (NEO.M) B.refaireAuCalme(poser); /* un modèle neuf : tout ce qui gardait les anciens noms est refait */
      else poser();
    } catch (e) {}
  };
  // rappel du chiffre du jour quand la surface n'est plus à l'écran
  NEO.apres.push((M) => {
    const F = M.fdm;
    $('n-rappel').innerHTML = F.reste >= 0 ? NEO.prix(F.parJour) + '<small> par jour</small>' : 'Manque ' + NEO.prix(-F.reste, {rond: 1});
    NEO.reperes();
  });
  // une nouvelle version de la page est prête : elle s'installe quand tu ne touches à rien
  if ('serviceWorker' in navigator) {
    let avait = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!avait) {
        avait = true;
        return;
      }
      NEO.nouvelle = true;
      const go = () => location.reload();
      // une fiche ouverte ou un texte commencé attend la fois d'après ; relancée, la page te ramène où tu étais (neo/reprise.js)
      const partie = () => document.hidden && !NEO.enCours() && go();
      if (performance.now() < 6000 && !scrollY && !NEO.enCours()) go();
      else {
        document.addEventListener('visibilitychange', partie);
        partie();
      }
    });
  }
  // tu reviens de ta banque : la carte « Ta banque en direct » s'ouvre toute seule
  if (B.RETOUR_BQ) {
    let vu = false;
    NEO.apres.push(() => {
      if (vu) return;
      vu = true;
      setTimeout(() => NEO.dossier('agent', 'p6-banque'), 700);
    });
  }
  // les réglages communs suivent chaque modèle ; un écran détaillé n'est dessiné que quand on l'ouvre (sans nom : tous)
  NEO.apres.unshift((M) => (window.BUDGET_PLUS || []).forEach((f) => f.avant && f.avant(M)));
  NEO.classique = (v) => {
    if (NEO.M) B.partsClassique(NEO.M, v).forEach((f) => f());
  };
  // ce que la prochaine ouverture montrera tout de suite : gardé quand tout est calme
  let tE = 0;
  const garder = () => {
    const t0 = performance.now();
    if (window.ECLAIR && (document.hidden || NEO.occupe() || !window.ECLAIR.garder(true))) tE = setTimeout(garder, 5000);
    NEO.travail("image de l'ouverture", t0);
  };
  NEO.calme.push(() => {
    clearTimeout(tE);
    tE = setTimeout(garder, 2600);
  });
  if (!window.ECLAIR || !window.ECLAIR.panne) B.start();
})();
