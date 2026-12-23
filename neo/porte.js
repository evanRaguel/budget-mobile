'use strict';
/* La porte : l'écran d'accès, posé sur la vraie mer de l'instant en Guadeloupe. Rien de toi n'est là, ni nom ni chiffre.
   Sans WebGL, il reste le ciel simple de l'ouverture ; quand la page s'ouvre, la mer passe au grand écran. */
(function () {
  const NEO = window.NEO,
    LIEU = {lat: 16.25, lon: -61.55};
  let fond = null,
    minute = 0;
  function ciel() {
    const M = window.MER;
    Object.assign(M.E, {hz: 0.4, zero: 1.1, now: -1, sel: -1, plong: 0, def: 0, prof: 0, dore: 0, alerte: 0, vraies: 1});
    M.ciel(Date.now(), LIEU.lat, LIEU.lon, {nuages: 0.34, pluie: 0, vent: 0.35});
    M.reveiller();
  }
  function ouvrir(L) {
    fermer();
    fond = document.createElement('div');
    fond.className = 'pt-fond';
    fond.setAttribute('aria-hidden', 'true');
    if (window.ECLAIR) fond.style.backgroundImage = window.ECLAIR.decor();
    L.insertBefore(fond, L.firstChild);
    const M = window.MER;
    if (!M || window.SANSGL) return;
    const c = document.createElement('canvas');
    fond.appendChild(c);
    if (!M.monter(c, {calme: NEO.reduit, lenteur: NEO.lenteur, perdu: () => c.remove()})) return c.remove();
    const eau = new Float32Array(M.NB).fill(0.64);
    M.hauteurs(eau, eau);
    ciel();
    M.tout(); // déjà en place : elle n'arrive pas, elle est là
    M.visible(true);
    minute = setInterval(ciel, 60000);
    if (window.HORIZON && window.HORIZON.barque) {
      const b = new Image();
      b.alt = '';
      b.className = 'pt-barque';
      b.src = window.HORIZON.barque();
      fond.appendChild(b);
    }
  }
  function fermer() {
    clearInterval(minute);
    if (fond) fond.remove();
    fond = null;
  }
  NEO.porte = {ouvrir, fermer};
})();
