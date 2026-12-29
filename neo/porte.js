'use strict';
/* La porte : l'écran d'accès, posé sur la ville de l'instant en Guadeloupe. Rien de toi n'est là, ni nom ni chiffre :
   les immeubles sont tirés au hasard. Une seule image, peinte une fois. */
(function () {
  const LIEU = {lat: 16.25, lon: -61.55};
  let fond = null,
    minute = 0;
  function ouvrir(L) {
    fermer();
    fond = document.createElement('div');
    fond.className = 'pt-fond';
    fond.setAttribute('aria-hidden', 'true');
    if (window.ECLAIR) fond.style.backgroundImage = window.ECLAIR.decor();
    L.insertBefore(fond, L.firstChild);
    if (!window.VILLE || !window.ASTRES) return;
    const c = document.createElement('canvas');
    fond.appendChild(c);
    try {
      peindre(c);
    } catch (e) {
      return c.remove();
    }
    minute = setInterval(() => !document.hidden && peindre(c), 12e4);
    addEventListener('resize', refaire);
  }
  function refaire() {
    const c = fond && fond.querySelector('canvas');
    if (c) peindre(c);
  }
  function peindre(c) {
    const V = window.VILLE,
      A = window.ASTRES,
      t = Date.now(),
      l = innerWidth,
      h = Math.max(320, innerHeight),
      d = Math.min(2, devicePixelRatio || 1),
      rue = Math.round(h * 0.86),
      s = A.soleil(t, LIEU.lat, LIEU.lon),
      n = A.lune(t, LIEU.lat, LIEU.lon),
      P = V.couleurs(s.el, {nuages: 0.34, pluie: 0}),
      haut = (el) => rue * 0.92 * (1 - 0.84 * Math.sin((el * Math.PI) / 180)),
      ciel = document.createElement('canvas'),
      nues = document.createElement('canvas'),
      loin = document.createElement('canvas'),
      mi = document.createElement('canvas'),
      sol = document.createElement('canvas'),
      tours = document.createElement('canvas'),
      Z = V.motsDe(fond, [fond.parentElement]),
      soleil = V.degage([l * 0.82, haut(s.el)], 17, Z, l) || [l * 0.82, haut(s.el)],
      lune = V.degage([l * 0.76, haut(n.el)], 13, Z, l);
    V.ciel(ciel, {
      L: l,
      H: h,
      d,
      P,
      rue,
      nuages: 0.34,
      soleil,
      lune: {on: !!lune && n.el > 0.5, xy: lune, phase: n.phase},
      etoiles:
        P.nuit > 0.02
          ? A.etoiles(t, LIEU.lat, LIEU.lon).map((e) => ({
              x: (0.5 + e.az / 156) * l,
              y: rue * 0.92 * (1 - e.el / 74),
              m: Math.max(0, e.mag)
            }))
          : []
    });
    V.nuages(nues, {L: l, H: h, P, rue, nuages: 0.34, soleil, graine: 3});
    const e = l > 900 ? 1.5 : 1,
      p = Math.max(360, l),
      a = V.hasard(41),
      col = l > 900 ? 26 : 17,
      T = [];
    for (let i = 0; i * col < l; i++)
      T.push({
        x: i * col,
        l: col,
        v: 40 + Math.pow(a(), 1.5) * 150 * e,
        bas: 0,
        genre: 'su',
        fin: a() < 0.28,
        graine: i,
        parti: [],
        du: [],
        gagne: 0
      });
    V.lointain(loin, {p, l, h: Math.round(186 * e), d: 1, P, e});
    V.milieu(mi, {p, l, h: Math.round(122 * e), d, P, e});
    V.tuile(tours, {l, H: h, haut: rue - 330, d, P, rue, k: 1, tours: T, l0: col, hx: 330});
    V.rue(sol, {p: 416 * e, l, h: h - rue + 40, t: 40, d, P, e, nuit: [11, 10, 28]});
    const g = c.getContext('2d');
    c.width = Math.round(l * d);
    c.height = Math.round(h * d);
    g.scale(d, d);
    g.drawImage(ciel, 0, 0, l, h);
    g.drawImage(nues, 0, 0, l, rue * 0.84);
    g.drawImage(loin, 0, rue - Math.round(186 * e), l, Math.round(186 * e));
    g.drawImage(mi, 0, rue - Math.round(122 * e), l, Math.round(122 * e));
    g.drawImage(tours, 0, rue - 330, l, h - rue + 330);
    g.drawImage(sol, 0, rue - 40, l, h - rue + 40);
  }
  function fermer() {
    clearInterval(minute);
    removeEventListener('resize', refaire);
    if (fond) fond.remove();
    fond = null;
  }
  window.NEO.porte = {ouvrir, fermer};
})();
