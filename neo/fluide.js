'use strict';
/* La fluidité, mesurée sur ton appareil à toi. Un essai sur une autre machine ne dit pas ce que ta main sent :
   pendant que tu fais défiler la page, on compte ses images. Une fois par jour, le résultat part dans tes réglages, dans ton dépôt privé,
   et ton agent voit ce que ton téléphone voit. Quand une image tarde, la mesure retient quel calcul tournait à ce moment-là.
   Rien d'autre que des durées, le nom de ces calculs, la taille de l'écran et le nom de l'appareil. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    CLE = 'neo-fluide',
    BORNES = [18, 26, 35, 51, 101]; // en millièmes de seconde : 60, 40, 30, 20 et 10 images par seconde
  const jour = () => (NEO.M && NEO.M.today) || new Date().toISOString().slice(0, 10),
    neuf = (v) => ({j: jour(), v, n: 0, ms: 0, c: [0, 0, 0, 0, 0, 0], e: {}, o: [], b: {}, p: 0});
  let D = null, // la journée en cours, gardée sur l'appareil
    version = 0,
    der = 0,
    tourne = false,
    ecrire = 0,
    cherche = 0;
  // le numéro de la version servie, lu dans le nom de sa réserve
  const lireVersion = async () => {
    try {
      const K = await caches.keys();
      version = Math.max(0, ...K.map((k) => +(/^budget-v(\d+)$/.exec(k) || [])[1] || 0));
    } catch (e) {}
  };
  function charger() {
    const l = NEO.ls(CLE);
    if (!D) D = l && Array.isArray(l.c) && l.c.length === 6 && l.e && Array.isArray(l.o) ? l : neuf(version);
    // un autre jour, ou une autre version de la page : on repart de zéro, une moyenne ne mélange pas deux pages
    if (D.j !== jour() || (version && D.v && D.v !== version)) D = neuf(version);
    if (version && !D.v) D.v = version;
    return D;
  }
  const garder = () => {
    clearTimeout(ecrire);
    ecrire = setTimeout(() => {
      if (D) NEO.ls(CLE, D);
      envoyer();
    }, 1500);
  };
  // une image en retard : ce que la page calculait pendant ce temps-là, et « autre » pour le reste (peindre, ranger, attendre)
  function coupable(z, a, b) {
    const O = (z.b = z.b || {});
    let reste = b - a - 17; // la durée normale d'une image n'est pas du retard
    const met = (nom, ms) => {
      if (ms >= 1) O[nom] = Math.round((O[nom] || 0) + ms);
    };
    NEO.travaux.forEach(([nom, d, f]) => {
      const ms = Math.min(f, b + 8) - Math.max(d, a - 8);
      if (ms > 0) {
        met(nom, ms);
        reste -= ms;
      }
    });
    met('autre', reste);
  }
  function image(t) {
    if (der) {
      const d = t - der;
      // plus d'une seconde entre deux images : la page était en pause, pas lente
      if (d > 0 && d < 1000) {
        const z = charger(),
          e = (z.e[NEO.espace] = z.e[NEO.espace] || [0, 0]);
        let k = 0;
        while (k < 5 && d >= BORNES[k]) k++;
        z.n++;
        z.ms += d;
        z.c[k]++;
        e[0]++;
        e[1] += d;
        if (d > (z.p || 0)) z.p = Math.round(d);
        if (d >= BORNES[3]) coupable(z, der, t);
      }
    }
    der = t;
    if (NEO.enDefil() && !document.hidden) NEO.raf(image);
    else {
      der = 0;
      tourne = false;
      garder();
    }
  }
  addEventListener(
    'scroll',
    () => {
      if (tourne || document.hidden) return;
      tourne = true;
      der = 0;
      NEO.raf(image);
    },
    {passive: true}
  );
  const ips = (n, ms) => (ms ? Math.round((10000 * n) / ms) / 10 : 0),
    milieu = (L) => L.slice().sort((a, b) => a - b)[L.length >> 1];
  function resume() {
    const z = charger(),
      e = {};
    if (z.n < 60) return null;
    Object.keys(z.e).forEach((k) => {
      if (z.e[k][0] >= 60) e[k] = ips(z.e[k][0], z.e[k][1]);
    });
    return {
      le: z.j,
      version: z.v || version,
      images: z.n,
      par_seconde: ips(z.n, z.ms),
      sous_30: Math.round((1000 * (z.c[3] + z.c[4] + z.c[5])) / z.n) / 10, // en %, ce que l'œil voit comme un à-coup
      sous_10: Math.round((1000 * z.c[5]) / z.n) / 10,
      // presque toutes les images à un trentième de seconde : c'est l'économie d'énergie de l'iPhone qui bride, pas la page
      bride: z.c[2] >= 0.75 * z.n,
      espaces: e,
      pire_ms: z.p || 0,
      // les cinq premiers noms, en millièmes de seconde perdues dans la journée
      retards: Object.keys(z.b || {})
        .sort((x, y) => z.b[y] - z.b[x])
        .slice(0, 5)
        .map((nom) => [nom, z.b[nom]]),
      ouverture_ms: z.o.length ? milieu(z.o) : null
    };
  }
  const appareil = () => (B().iphone() ? 'iphone' : /Android|Mobile/.test(navigator.userAgent || '') ? 'telephone' : 'ordinateur');
  // une fois par jour et par appareil ; la première mesure d'une nouvelle version part plus vite
  function envoyer() {
    const A = window.BUDGET_PLUS_API;
    if (!A || !A.REG || !B().direct()) return;
    if (!version) {
      // toute première visite : la réserve n'existait pas encore à l'ouverture
      if (cherche++ < 3) lireVersion().then(() => version && envoyer());
      return;
    }
    const r = resume(),
      R = A.REG.get('fluidite', {}) || {},
      x = R[appareil()] || {};
    if (!r || (x.le === r.le && x.version === r.version) || r.images < (x.version === r.version ? 600 : 240)) return;
    const u = /OS (\d+)[_.](\d+)/.exec(navigator.userAgent || '');
    r.ecran =
      innerWidth + ' × ' + innerHeight + ', ' + (Math.round((devicePixelRatio || 1) * 100) / 100 + ' points par pixel').replace('.', ',');
    if (u && B().iphone()) r.systeme = 'iOS ' + u[1] + '.' + u[2];
    A.REG.set('fluidite', Object.assign({}, R, {[appareil()]: r}), true);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !D) return;
    NEO.ls(CLE, D);
    envoyer();
  });
  // le temps d'ouverture : du toucher de l'icône aux premiers chiffres
  let ouverte = false;
  NEO.apres.push(() => {
    if (ouverte) return;
    ouverte = true;
    const t = Math.round(performance.now());
    lireVersion().then(() => {
      if (document.hidden || t > 60000) return;
      const z = charger();
      z.o = z.o.concat(t).slice(-9);
      garder();
    });
  });
  // la ligne de « Discussion et réglages »
  function ligne(row) {
    const r = resume();
    if (!r) return row('Fluidité sur cet appareil', 'pas encore mesurée', 'elle se mesure toute seule quand tu fais défiler la page');
    const v = Math.round(r.par_seconde);
    return row(
      'Fluidité sur cet appareil',
      v + ' images par seconde',
      (r.bride
        ? "ton téléphone se limite à 30, sans doute en économie d'énergie. "
        : (v >= 50 ? 'fluide' : v >= 30 ? 'correct, pas parfait' : 'ça saccade') + ' : 60 est le maximum. ') +
        "Mesurée aujourd'hui pendant tes défilements, et envoyée à ton agent une fois par jour"
    );
  }
  window.FLUIDE = {ligne, resume, envoyer, etat: () => D};
})();
