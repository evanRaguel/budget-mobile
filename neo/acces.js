'use strict';
/* Ta page sur un autre appareil.
   Depuis un ordinateur : un code à viser avec l'iPhone. Il porte ton jeton, donc il ne se montre qu'à ta demande et se cache tout seul.
   Depuis l'iPhone : le chemin pour un ordinateur, qui reçoit son propre jeton (perdre un appareil ne coupe pas l'autre). */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const DUREE = 60; // secondes pendant lesquelles le code reste visible
  let horloge = 0;

  const adresse = () => location.host + location.pathname.replace(/index\.html$/, '');
  const etape = (t) => '<li>' + t + '</li>';
  const ailleurs = () => '<button type="button" class="n-lien" data-act="acces-perdu">Un appareil perdu ? Couper son accès</button>';

  function depuisOrdinateur() {
    return (
      '<p class="d-phrase">Vise ce code avec l\'appareil photo de ton iPhone.</p>' +
      '<div class="ac-code" id="ac-code"><button type="button" class="d-bt fort" data-act="acces-code">Montrer le code</button></div>' +
      '<p class="n-note" id="ac-dit" role="status">Il ouvre tous tes chiffres : regarde qui est derrière toi avant de le montrer.</p>' +
      '<h3>Ensuite, sur l\'iPhone</h3><ol class="ac-pas">' +
      etape('Ouvre le lien dans Safari.') +
      etape("Touche Partager, puis « Sur l'écran d'accueil ».") +
      etape('Ouvre ta page par cette icône : elle marche même sans réseau.') +
      '</ol>' +
      '<h3>Pour un autre ordinateur</h3><p class="n-note">Ouvre <b>' +
      adresse() +
      '</b> dessus : la page te guide pour créer un jeton rien que pour lui.</p>' +
      ailleurs()
    );
  }
  function depuisTelephone() {
    return (
      '<p class="d-phrase">Chaque appareil a son jeton : en perdre un ne coupe pas l\'autre.</p>' +
      '<h3>Sur un ordinateur</h3><ol class="ac-pas">' +
      etape('Ouvre <b>' + adresse() + '</b>.') +
      etape('Touche « Crée-le, deux minutes » et suis les quatre étapes.') +
      etape('Colle le jeton : tes chiffres arrivent.') +
      '</ol>' +
      '<h3>Sur un autre téléphone</h3><p class="n-note">Depuis un ordinateur déjà ouvert, touche la lettre Q et vise le code.</p>' +
      ailleurs()
    );
  }
  function cacher(mot) {
    clearInterval(horloge);
    horloge = 0;
    const z = $('ac-code');
    if (!z) return;
    z.className = 'ac-code';
    z.innerHTML = '<button type="button" class="d-bt fort" data-act="acces-code">Montrer le code</button>';
    if (mot) $('ac-dit').textContent = mot;
  }
  function montrer() {
    const z = $('ac-code');
    if (!z) return;
    const fin = Date.now() + DUREE * 1000;
    z.className = 'ac-code vu';
    z.innerHTML = window.QR.svg(B().acces.lien());
    const s = z.querySelector('svg');
    if (s) {
      s.setAttribute('role', 'img');
      s.setAttribute('aria-label', 'QR code de ta page');
    }
    const dire = () => {
      const r = Math.ceil((fin - Date.now()) / 1000);
      if (!$('ac-code') || r <= 0) {
        cacher('Code caché. Touche le bouton pour le revoir.');
        return;
      }
      $('ac-dit').textContent = 'Il se cache dans ' + r + ' s.';
    };
    clearInterval(horloge);
    horloge = setInterval(dire, 1000);
    dire();
  }
  function ouvrir() {
    NEO.feuille({
      id: 'acces',
      titre: 'Sur un autre appareil',
      html: B().iphone() ? depuisTelephone() : depuisOrdinateur(),
      fermee: () => cacher()
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && horloge) cacher('Code caché : tu as quitté la page.');
  });
  // L'icône a changé avec la version 41. Un iPhone garde celle du jour où la page a été posée sur l'écran d'accueil :
  // une page posée avant ce jour-là montre encore l'ancienne, et seul son propriétaire peut la remplacer.
  const NOUVELLE = '2026-12-29';
  function vieille() {
    if (!B().iphone() || navigator.standalone !== true) return false;
    const vu = NEO.ls('neo-icone');
    if (vu) return vu === 1;
    let depuis = '';
    try {
      depuis = localStorage.getItem('budget-tok-at') || '';
    } catch (e) {}
    if (!depuis) return false; // pas encore de jeton : on ne sait pas depuis quand elle est là
    NEO.ls('neo-icone', depuis < NOUVELLE ? 1 : 2);
    return depuis < NOUVELLE;
  }
  const icone = (row) =>
    vieille()
      ? row(
          'Icône sur ton iPhone',
          "l'ancienne",
          "Un iPhone garde l'icône du premier jour. Pour la nouvelle : sur ton ordinateur, touche la lettre Q et vise le code. Ouvre le lien dans Safari, puis Partager, « Sur l'écran d'accueil ». Quand tes chiffres s'affichent par la nouvelle icône, supprime l'ancienne."
        )
      : '';
  Object.assign(NEO.ACTES, {acces: ouvrir, 'acces-code': montrer, 'acces-perdu': () => NEO.fermer(() => NEO.dossier('agent', 'p4-acces'))});
  NEO.acces = {ouvrir, montrer, cacher, icone};
})();
