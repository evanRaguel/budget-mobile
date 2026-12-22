'use strict';
/* Le vrai ciel : position du soleil, de la lune (et sa phase) et des étoiles, pour un lieu et un instant.
   Formules astronomiques usuelles à basse précision (moins d'un degré). x = 0 à gauche (est), 1 à droite (ouest) : on regarde vers le sud. */
(function () {
  const R = Math.PI / 180,
    {sin, cos, tan, asin, atan2} = Math,
    EPS = 23.4397 * R;
  const j2000 = (t) => t / 864e5 + 2440587.5 - 2451545;
  const equ = (l, b) => ({
    ra: atan2(sin(l) * cos(EPS) - tan(b) * sin(EPS), cos(l)),
    dec: asin(sin(b) * cos(EPS) + cos(b) * sin(EPS) * sin(l))
  });
  const sid = (d, lon) => R * (280.16 + 360.9856235 * d) + lon * R;
  function hor(c, d, lat, lon) {
    const H = sid(d, lon) - c.ra,
      p = lat * R;
    return {az: atan2(sin(H), cos(H) * sin(p) - tan(c.dec) * cos(p)) / R, el: asin(sin(p) * sin(c.dec) + cos(p) * cos(c.dec) * cos(H)) / R};
  }
  function eclSoleil(d) {
    const M = R * (357.5291 + 0.98560028 * d),
      C = R * (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M));
    return {M, L: M + C + R * 102.9372 + Math.PI};
  }
  function soleil(t, lat, lon) {
    const d = j2000(t);
    return hor(equ(eclSoleil(d).L, 0), d, lat, lon);
  }
  function lune(t, lat, lon) {
    const d = j2000(t),
      L = R * (218.316 + 13.176396 * d),
      M = R * (134.963 + 13.064993 * d),
      F = R * (93.272 + 13.22935 * d),
      l = L + R * 6.289 * sin(M),
      b = R * 5.128 * sin(F),
      h = hor(equ(l, b), d, lat, lon);
    const age = ((((l - eclSoleil(d).L) / (2 * Math.PI)) % 1) + 1) % 1; // 0 = nouvelle, 0,5 = pleine
    return {az: h.az, el: h.el, phase: age, eclat: (1 - cos(age * 2 * Math.PI)) / 2};
  }
  const NOMS = [
    'Nouvelle lune',
    'Premier croissant',
    'Premier quartier',
    'Lune gibbeuse',
    'Pleine lune',
    'Lune gibbeuse',
    'Dernier quartier',
    'Dernier croissant'
  ];
  const nomPhase = (p) => NOMS[Math.round(p * 8) % 8];
  // lever et coucher du jour local (balayage à la minute)
  function leverCoucher(t, lat, lon, dec) {
    const j0 = Math.floor((t - dec) / 864e5) * 864e5 + dec;
    let lever = null,
      coucher = null,
      av = soleil(j0, lat, lon).el;
    for (let k = 5; k <= 1440; k += 5) {
      const e = soleil(j0 + k * 6e4, lat, lon).el;
      if (av < -0.83 && e >= -0.83) lever = j0 + (k - 2.5) * 6e4;
      if (av >= -0.83 && e < -0.83) coucher = j0 + (k - 2.5) * 6e4;
      av = e;
    }
    return {lever, coucher};
  }
  let CAT = null;
  function etoiles(t, lat, lon, tout) {
    // tout : le ciel entier, pas seulement celui du sud
    if (!CAT)
      CAT = String(window.ETOILES || '')
        .split(';')
        .filter(Boolean)
        .map((s) => {
          const a = s.split(',').map(Number);
          return {ra: (a[0] / 10) * R, dec: (a[1] / 10) * R, mag: a[2] / 10, bv: a[3] / 10};
        });
    const d = j2000(t);
    return CAT.map((s) => {
      const h = hor(s, d, lat, lon);
      return {az: h.az, el: h.el, mag: s.mag, bv: s.bv};
    }).filter((s) => s.el > -2 && (tout || Math.abs(s.az) < 100));
  }
  // l'endroit de la Terre où le soleil est au zénith : il sépare le jour de la nuit sur la carte
  function sousSoleil(t) {
    const d = j2000(t),
      c = equ(eclSoleil(d).L, 0);
    return {lat: c.dec / R, lon: (((((c.ra - sid(d, 0)) / R + 180) % 360) + 360) % 360) - 180};
  }
  window.ASTRES = {soleil, sousSoleil, sideral: (t) => sid(j2000(t), 0) % (2 * Math.PI), lune, etoiles, leverCoucher, nomPhase};
})();
