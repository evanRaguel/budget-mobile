'use strict';
/* Ta vie en N opérations : une histoire plein écran où chaque point est une de tes opérations, du premier écran au dernier.
   Les mêmes points se rangent autrement à chaque carte ; rien n'est décoratif : garde le doigt appuyé, et le point dessous parle.
   Chaque carte porte sa preuve : la liste exacte des opérations qu'elle compte. Dessin en 2D, sans puce graphique. */
(function () {
  const NEO = window.NEO,
    C = window.CITE,
    B = () => window.BUDGET,
    P = (v, o) => NEO.prix(v, o),
    $ = (id) => document.getElementById(id);
  const {sin, cos, abs, min, max, floor, round, ceil, sqrt, hypot, PI} = Math;
  const bor = (v, a, b) => max(a, min(b, v)),
    mix = (a, b, k) => a + (b - a) * k;
  const nb = (v) => String(round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '),
    e = (s) => B().esc(s),
    an = (d) => B().fj(d) + ' ' + d.slice(0, 4),
    maj = (t) => String(t).replace(/^./, (c) => c.toUpperCase());
  const TEINTES = C.COUL.concat(['#ffd36a', '#ffffff', '#8d87a4']); // cinq types de dépense, l'argent reçu, blanc, gris
  const RECU = 5;
  const S = {
    el: null,
    X: null,
    D: null,
    L: [],
    k: 0,
    t: 0,
    duree: 7,
    pause: false,
    tenu: false,
    sel: -1,
    raf: 0,
    der: 0,
    W: 0,
    H: 0,
    zone: null,
    de: null,
    vers: null,
    avance: 1,
    etiq: [],
    cv: null,
    g: null,
    seen: ''
  };

  /* ---------- les outils de rangement : chaque carte rend une place, une taille, une couleur et une force par point ---------- */
  const N = () => S.X.L.length;
  const vide = () => ({
    x: new Float32Array(N()),
    y: new Float32Array(N()),
    r: new Float32Array(N()),
    a: new Float32Array(N()),
    c: new Uint8Array(N()),
    etiq: []
  });
  const couleur = (x) => (x.v > 0 && x.k !== 'rembachat' ? RECU : max(0, C.GROUPES.indexOf(x.grp)));
  const pas = () => bor(sqrt((S.zone.w * S.zone.h) / N()) * 0.62, 3.2, 9); // écart entre deux points
  function fond(R, garder) {
    // les points qui ne comptent pas s'éloignent et pâlissent
    const z = S.zone,
      n = N();
    for (let i = 0; i < n; i++) {
      if (garder && garder(i)) continue;
      const a = i * 2.39996,
        q = sqrt((i + 0.5) / n) * 0.62;
      R.x[i] = z.x + z.w / 2 + cos(a) * q * z.w;
      R.y[i] = z.y + z.h / 2 + sin(a) * q * z.h;
      R.r[i] = pas() * 0.26;
      R.a[i] = 0.16;
      R.c[i] = couleur(S.X.L[i]);
    }
  }
  function colonnes(groupes, noms, o) {
    // des colonnes de points, la base en bas
    const R = vide(),
      z = S.zone,
      k = groupes.length,
      w = z.w / k,
      mx = max(...groupes.map((g) => g.length), 1),
      bas = z.y + z.h - 24;
    let p = min(9, w * 0.94),
      c = max(1, floor((w * 0.9) / p));
    while (p > 2.4 && ceil(mx / c) * p > z.h - 34) {
      p -= 0.2;
      c = max(1, floor((w * 0.9) / p));
    }
    const est = (j) => o && (typeof o.fort === 'function' ? o.fort(j) : o.fort === j);
    groupes.forEach((g, j) => {
      const x0 = z.x + (j + 0.5) * w - ((min(c, g.length) - 1) * p) / 2,
        fort = !o || est(j);
      g.forEach((i, q) => {
        R.x[i] = x0 + (q % c) * p;
        R.y[i] = bas - (floor(q / c) + 0.5) * p;
        R.r[i] = p * 0.43;
        R.a[i] = fort ? 1 : 0.42;
        R.c[i] = couleur(S.X.L[i]);
      });
      if (noms[j]) R.etiq.push({x: z.x + (j + 0.5) * w, y: bas + 19, t: noms[j], fort: est(j), serre: k <= 12 ? w : 0});
      if (est(j)) R.etiq.push({x: z.x + (j + 0.5) * w, y: bas - ceil(g.length / c) * p - 9, t: nb(g.length), fort: true});
    });
    return R;
  }
  function disque(R, L, x, y, p, o) {
    // une fleur de tournesol
    L.forEach((i, q) => {
      const a = q * 2.39996,
        d = sqrt(q + 0.4) * p * 0.56;
      R.x[i] = x + cos(a) * d;
      R.y[i] = y + sin(a) * d;
      R.r[i] = p * 0.43;
      R.a[i] = o || 1;
      R.c[i] = couleur(S.X.L[i]);
    });
    return sqrt(L.length + 0.4) * p * 0.56 + p;
  }
  function ecrit(texte, n, z) {
    // n points qui dessinent un mot
    z = z || S.zone;
    const w = round(z.w),
      h = round(min(z.h, z.w * 0.62)),
      cv = document.createElement('canvas'),
      g = ((cv.width = w), (cv.height = h), cv.getContext('2d', {willReadFrequently: true}));
    let p = h;
    g.font = '800 condensed ' + p + 'px Bricolage, Instrument, system-ui, sans-serif';
    p = min(p, (p * (w - 6)) / g.measureText(texte).width);
    g.font = '800 condensed ' + p + 'px Bricolage, Instrument, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(texte, w / 2, h / 2 + p * 0.04);
    const A = g.getImageData(0, 0, w, h).data,
      prendre = (q) => {
        const L = [];
        for (let y = q / 2; y < h; y += q)
          for (let x = q / 2 + (round(y / q) % 2 ? q / 2 : 0); x < w; x += q)
            if (A[(floor(y) * w + floor(x)) * 4 + 3] > 120) L.push([x, y]);
        return L;
      };
    let a = 1.4,
      b = 24;
    for (let t = 0; t < 14; t++) {
      const m = (a + b) / 2;
      if (prendre(m).length >= n) a = m;
      else b = m;
    }
    const L = prendre(a).sort((q, r) => q[0] - r[0] || q[1] - r[1]);
    return {
      p: a,
      L: Array.from({length: n}, (_, i) => {
        const q = L[floor((i * L.length) / n)] || [w / 2, h / 2];
        return [z.x + q[0], z.y + (z.h - h) / 2 + q[1]];
      })
    };
  }

  /* ---------- les cartes ---------- */
  // chacune : {gros, titre, texte (chaîne ou morceaux), L (la preuve), ranger() → places} ; elle rend null si tes données ne la portent pas
  function cartes(X) {
    const b = B(),
      M = NEO.M,
      T = NEO.T,
      L = X.L,
      n = L.length,
      dep = L.filter((x) => x.v < 0 && x.k !== 'epargne_out' && x.k !== 'epargne_in'),
      D = [],
      total = -dep.reduce((s, x) => s + x.v, 0);
    const ajouter = (c) => {
      if (c) D.push(c);
    };
    const maxi = (O) => O.reduce((a, g, i) => (g.length > O[a].length ? i : a), 0);
    // 1. le nombre lui-même
    ajouter({
      cle: 'nombre',
      gros: nb(n),
      titre: 'opérations depuis le ' + an(L[0].date),
      texte: 'Chaque point est un paiement ou un virement. Garde le doigt dessus pour le faire parler.',
      L,
      ranger: () => {
        const R = vide(),
          q = ecrit(nb(n), n);
        L.forEach((x, i) => {
          R.x[i] = q.L[i][0];
          R.y[i] = q.L[i][1];
          R.r[i] = q.p * 0.44;
          R.a[i] = 1;
          R.c[i] = couleur(x);
        });
        return R;
      }
    });
    // 2. mois par mois
    const mois = M.months,
      GM = mois.map((m) => L.map((x, i) => (x.mois === m ? i : -1)).filter((i) => i >= 0)),
      km = maxi(GM),
      pleins = GM.map((g, i) => [g.length, i]).filter((g) => mois[g[1]] !== M.cur && g[1] > 0),
      calme = pleins.sort((p, q) => p[0] - q[0])[0];
    ajouter(
      mois.length < 4
        ? null
        : {
            cle: 'mois',
            gros: nb(GM[km].length),
            titre: 'en ' + b.fml(mois[km]) + ', ton mois le plus chargé',
            texte: calme ? 'Le plus calme : ' + b.fml(mois[calme[1]]) + ', ' + b.plural(calme[0], 'opération') + '.' : '',
            L: GM[km].map((i) => L[i]),
            ranger: () =>
              colonnes(
                GM,
                mois.map((m, i) => (m.slice(5) === '01' || (i === 0 && mois.length < 8) ? m.slice(0, 4) : '')),
                {fort: km}
              )
          }
    );
    // 3. les petits montants
    const prix = dep.map((x) => -x.v).sort((p, q) => p - q),
      med = prix[floor(prix.length / 2)],
      rond = [2, 5, 10, 15, 20, 30, 50].find((v) => v >= med) || round(med),
      idx = new Map(L.map((x, i) => [x, i]));
    const bornes = Array.from(new Set([2, 5, 10, 20, 50, 100, rond])).sort((p, q) => p - q),
      sous = dep.filter((x) => -x.v <= rond);
    const GP = bornes.concat(1e9).map((h, k) => dep.filter((x) => -x.v <= h && -x.v > (k ? bornes[k - 1] : 0)).map((x) => idx.get(x)));
    ajouter({
      cle: 'tailles',
      gros: round((sous.length / dep.length) * 100) + ' %',
      titre: 'de tes paiements font ' + rond + ' € ou moins',
      texte: [
        'Ils sont ' + nb(sous.length) + ', et ensemble ils pèsent ',
        P(-sous.reduce((s, x) => s + x.v, 0), {rond: 1}),
        '. Les colonnes vont du plus petit montant au plus gros.'
      ],
      L: sous,
      ranger: () => {
        const etroit = S.zone.w / GP.length < 46,
          R = colonnes(
            GP,
            bornes.map((v) => (etroit ? v + ' €' : '≤ ' + v + ' €')).concat(etroit ? 'plus' : '> ' + bornes[bornes.length - 1] + ' €'),
            {fort: (j) => bornes[j] <= rond}
          );
        fond(R, (i) => dep.includes(L[i]));
        return R;
      }
    });
    // 4. les gros montants
    const tri = dep.slice().sort((p, q) => p.v - q.v);
    let cumul = 0,
      moitie = 0;
    while (cumul < total / 2) cumul -= tri[moitie++].v;
    ajouter({
      cle: 'gros',
      gros: nb(moitie),
      titre: "paiements font la moitié de l'argent",
      texte: ['Les ' + nb(dep.length - moitie) + " autres font l'autre moitié. Le plus gros : ", P(-tri[0].v), ', ' + tri[0].nom + '.'],
      L: tri.slice(0, moitie),
      ranger: () => bulles(tri, idx, moitie)
    });
    // 5. les régions
    const zones = {};
    L.forEach((x, i) => {
      if (x.zone && !x.enLigne && x.type === 'carte' && x.v < 0) (zones[x.zone] = zones[x.zone] || []).push(i);
    });
    const Z = Object.keys(zones)
        .map((z) => ({z, L: zones[z]}))
        .sort((p, q) => q.L.length - p.L.length),
      place = Z.reduce((s, z) => s + z.L.length, 0);
    const autre = Z.find((z) => /^ailleurs/i.test(z.z)),
      ZN = Z.filter((z) => z !== autre);
    ajouter(
      ZN.length < 2
        ? null
        : {
            cle: 'lieux',
            gros: String(ZN.length),
            titre: 'régions où tu as payé',
            texte:
              maj(ZN[0].z) +
              " d'abord, avec " +
              round((ZN[0].L.length / place) * 100) +
              ' % de tes paiements sur place, puis ' +
              ZN[1].z +
              ', ' +
              round((ZN[1].L.length / place) * 100) +
              ' %.' +
              (autre ? ' Et ' + b.plural(autre.L.length, 'paiement') + ' ailleurs.' : ''),
            L: ZN[0].L.map((i) => L[i]),
            ranger: () => regions(ZN, autre)
          }
    );
    // 6. le jour de la semaine
    const GJ = [1, 2, 3, 4, 5, 6, 0].map((w) => dep.filter((x) => x.wd === w).map((x) => idx.get(x))),
      kj = maxi(GJ),
      NJ = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
      cj = GJ.reduce((a, g, i) => (g.length < GJ[a].length ? i : a), 0);
    const moy = dep.length / 7,
      khi = GJ.reduce((s, g) => s + (g.length - moy) ** 2 / moy, 0),
      net = khi > 12.59; // 7 jours, 5 % : au-delà, le hasard ne suffit plus
    ajouter({
      cle: 'jours',
      gros: maj(NJ[kj]),
      titre: net ? 'est ton jour de dépense' : 'est devant, mais de peu',
      texte:
        nb(GJ[kj].length) +
        ' paiements ce jour-là, contre ' +
        nb(GJ[cj].length) +
        ' le ' +
        NJ[cj] +
        '. ' +
        (net
          ? "L'écart est trop grand pour être un hasard."
          : 'Un écart aussi petit peut venir du hasard : chez toi, tous les jours se ressemblent.'),
      L: GJ[kj].map((i) => L[i]),
      ranger: () => {
        const R = colonnes(GJ, ['L', 'M', 'M', 'J', 'V', 'S', 'D'], {fort: kj});
        fond(R, (i) => dep.includes(L[i]));
        return R;
      }
    });
    // 7. les adresses fidèles
    const F = Object.values(X.marchands)
      .filter((g) => g.nb >= 8 && !g.L.every((x) => /^(virement|frais|retrait|prelevement)$/.test(x.type)))
      .sort((p, q) => q.nb - p.nb)
      .slice(0, 5);
    ajouter(
      F.length < 3
        ? null
        : {
            cle: 'fidele',
            gros: nb(F[0].nb) + ' fois',
            titre: 'chez ' + F[0].nom,
            texte: [
              "C'est ton adresse la plus visitée : ",
              P(NEO.coute(F[0].L), {rond: 1}),
              ' laissés là-bas. Ensuite viennent ' +
                F.slice(1, 4)
                  .map((g) => g.nom + ' (' + g.nb + ')')
                  .join(', ') +
                '.'
            ],
            L: F[0].L.filter((x) => x.v < 0),
            ranger: () => adresses(F, idx)
          }
    );
    // 8. sous zéro
    const jour = (x) => bor(x.j - T.d0, 0, T.auj),
      SZ = L.filter((x) => x.v < 0 && T.A[jour(x)] < 0);
    const js = NEO.rouge();
    ajouter(
      SZ.length < 5
        ? null
        : {
            cle: 'zero',
            gros: nb(SZ.length),
            titre: 'paiements un jour où tu étais sous zéro',
            texte:
              'Ton compte a passé ' +
              b.plural(js.jours, 'jour') +
              ' dans le rouge, sur ' +
              nb(js.sur) +
              '. Chaque point est posé à la hauteur de ton solde ce jour-là.',
            L: SZ,
            ranger: () => maree(jour)
          }
    );
    // 9. qui a payé
    const Q = payeurs(X, dep, idx);
    ajouter(Q);
    // 10. la plus longue pause
    const J = Array.from(new Set(dep.map((x) => x.j))).sort((p, q) => p - q);
    let trou = 0,
      apres = 0;
    for (let i = 1; i < J.length; i++)
      if (J[i] - J[i - 1] - 1 > trou) {
        trou = J[i] - J[i - 1] - 1;
        apres = J[i - 1] + 1;
      }
    const iso = window.TEMPS.iso,
      sans = b.joursSans(M, L[0].date, M.today).n;
    ajouter(
      trou < 4
        ? null
        : {
            cle: 'pause',
            gros: trou + ' jours',
            titre: 'sans rien dépenser',
            texte:
              'Du ' +
              b.fj(iso(apres)) +
              ' au ' +
              an(iso(apres + trou - 1)) +
              ', ta plus longue pause. En tout, ' +
              nb(sans) +
              " jours où rien n'est sorti de ton compte.",
            L: L.filter((x) => x.j >= apres - 4 && x.j <= apres + trou + 3),
            ranger: () => calendrier(apres, trou)
          }
    );
    // 11. le jour le plus rempli
    const parJour = {};
    dep.forEach((x) => {
      (parJour[x.j] = parJour[x.j] || []).push(x);
    });
    const jp = Object.values(parJour).sort((p, q) => q.length - p.length)[0];
    ajouter(
      !jp || jp.length < 5
        ? null
        : {
            cle: 'plein',
            gros: String(jp.length),
            titre: 'paiements en un seul jour',
            texte: ['Le ' + an(jp[0].date) + ' : ', P(-jp.reduce((s, x) => s + x.v, 0)), ' en tout.'],
            L: jp,
            ranger: () => journee(jp, idx)
          }
    );
    // 12. en heures de travail
    const h = NEO.heures && NEO.heures.paye();
    if (h && h.taux > 1) {
      const tot = total / h.taux;
      ajouter({
        cle: 'heures',
        gros: nb(tot),
        titre: "heures de travail, à ta paye d'aujourd'hui",
        bouton: 'Voir les 60 plus gros',
        texte: [
          "C'est ce que valent tes ",
          P(total, {rond: 1}),
          ' dépensés : ' + b.dec(tot / h.heures, 1).replace(/,0$/, '') + ' mois de ton contrat.'
        ],
        euros: true,
        L: tri.slice(0, 60),
        ranger: horloge
      });
    }
    // 13. la suite
    const der = L.filter((x) => x.j > T.d0 + T.auj - 182).length / 182,
      rd = ceil((n + 30) / 500) * 500,
      quand = der > 0.05 ? T.date(T.auj) && iso(T.d0 + T.auj + ceil((rd - n) / der)) : null;
    ajouter(
      !quand
        ? null
        : {
            cle: 'suite',
            gros: 'La ' + nb(rd) + '<sup>e</sup>',
            titre: 'vers le ' + an(quand),
            texte:
              'À ton rythme des six derniers mois : ' +
              b.dec(der, 1) +
              (der >= 2 ? ' opérations' : ' opération') +
              ' par jour. Les ronds vides sont celles qui restent à vivre.',
            L: L.slice(-60),
            bouton: 'Voir les 60 dernières',
            fin: true,
            ranger: () => {
              const R = vide(),
                q = ecrit(nb(rd), rd);
              L.forEach((x, i) => {
                R.x[i] = q.L[i][0];
                R.y[i] = q.L[i][1];
                R.r[i] = q.p * 0.44;
                R.a[i] = 1;
                R.c[i] = couleur(x);
              });
              R.creux = q.L.slice(n).map((c) => [c[0], c[1], q.p * 0.32]);
              return R;
            }
          }
    );
    return D;
  }

  function bulles(tri, idx, forts) {
    // l'aire d'un rond = le montant ; les plus gros au centre
    const R = vide(),
      z = S.zone,
      cx = z.x + z.w / 2,
      cy = z.y + z.h / 2;
    let k = sqrt((z.w * z.h * 0.52) / (tri.reduce((s, x) => s - x.v, 0) * PI));
    const r = tri.map((x) => max(1.1, sqrt(-x.v) * k)),
      px = [],
      py = [];
    let aire = 0;
    const el = z.w / z.h; // la forme suit l'écran
    tri.forEach((x, i) => {
      const a = i * 2.39996,
        d = sqrt(aire * 1.34 + r[i] * r[i] * 0.2);
      px.push(cos(a) * d * sqrt(el));
      py.push((sin(a) * d) / sqrt(el));
      aire += r[i] * r[i];
    });
    const m = min(tri.length, 170);
    for (let t = 0; t < 46; t++)
      for (let i = 0; i < m; i++)
        for (let j = i + 1; j < m; j++) {
          const dx = px[j] - px[i],
            dy = py[j] - py[i],
            d = hypot(dx, dy) || 0.01,
            q = r[i] + r[j] + 1.2 - d;
          if (q > 0) {
            const u = r[i] / (r[i] + r[j]);
            px[j] += (dx / d) * q * u;
            py[j] += (dy / d) * q * u;
            px[i] -= (dx / d) * q * (1 - u);
            py[i] -= (dy / d) * q * (1 - u);
          }
        }
    tri.forEach((x, i) => {
      const n = idx.get(x);
      R.x[n] = bor(cx + px[i], z.x + r[i], z.x + z.w - r[i]);
      R.y[n] = bor(cy + py[i], z.y + r[i], z.y + z.h - r[i]);
      R.r[n] = r[i];
      R.a[n] = i < forts ? 0.96 : 0.34;
      R.c[n] = couleur(x);
    });
    fond(R, (i) => R.r[i] > 0);
    tri.slice(0, 1).forEach((x) => {
      const n = idx.get(x);
      R.etiq.push({x: R.x[n], y: R.y[n] + 5, t: B().eur0(-x.v), encre: true, prive: true});
    });
    return R;
  }
  function ecarter(Q, z) {
    // des disques avec leur étiquette dessous, écartés jusqu'à ne plus se toucher
    Q.forEach((q) => {
      q.w = max(q.r, q.t.length * 4.1 + 8);
    });
    for (let t = 0; t < 320; t++) {
      for (let i = 0; i < Q.length; i++)
        for (let j = i + 1; j < Q.length; j++) {
          const u = Q[i],
            v = Q[j],
            ex = u.w + v.w + 6 - abs(v.x - u.x),
            ey = (v.y > u.y ? u.r + 26 + v.r : v.r + 26 + u.r) - abs(v.y - u.y);
          if (ex <= 0 || ey <= 0) continue;
          const dx = v.x - u.x || 0.1,
            dy = v.y - u.y || 0.1,
            d = hypot(dx, dy),
            rond = u.r + v.r + 14 - d,
            pres = abs(dy) < u.r + v.r && rond <= 0 && ex < ey;
          if (pres && abs(dy) < 14) continue;
          if (ex < ey) {
            const s = ex * 0.26 * (dx > 0 ? 1 : -1);
            v.x += s;
            u.x -= s;
          } else {
            const s = ey * 0.26 * (dy > 0 ? 1 : -1);
            v.y += s;
            u.y -= s;
          }
        }
      Q.forEach((q) => {
        q.x = bor(q.x, z.x + q.w, z.x + z.w - q.w);
        q.y = bor(q.y, z.y + q.r + 2, z.y + z.h - q.r - 24);
      });
    }
    return Q;
  }
  function regions(Z, autre) {
    // chaque région à sa place sur la Terre, écartée pour rester lisible
    const R = vide(),
      z = S.zone,
      rep = (window.MARCHANDS && window.MARCHANDS.reperes) || {},
      G = {};
    (rep.villes || []).forEach((v) => {
      const g = (G[v[3]] = G[v[3]] || [0, 0, 0]);
      g[0] += v[1];
      g[1] += v[2];
      g[2]++;
    });
    const tot = Z.reduce((s, q) => s + q.L.length, 0),
      p = bor(sqrt((z.w * z.h * 0.27) / tot), 3, 9),
      pris = new Set();
    const Q = Z.map((q, k) => {
      const g = G[q.z];
      return {
        q,
        k,
        la: g ? g[0] / g[2] : 47,
        lo: g ? g[1] / g[2] : 3,
        r: sqrt(q.L.length) * p * 0.56 + 6,
        t: q.z.replace(/ et sa région$/, '') + ' ' + nb(q.L.length)
      };
    });
    const met = Q.filter((q) => q.lo > -20),
      lo = met.map((q) => q.lo),
      la = met.map((q) => q.la),
      l0 = min(...lo),
      l1 = max(...lo, l0 + 1),
      a0 = min(...la),
      a1 = max(...la, a0 + 1);
    Q.forEach((q) => {
      if (q.lo > -20) {
        q.x = z.x + z.w * mix(0.34, 0.9, (q.lo - l0) / (l1 - l0));
        q.y = z.y + z.h * mix(0.74, 0.12, (q.la - a0) / (a1 - a0));
      } else {
        q.x = z.x + z.w * 0.18;
        q.y = z.y + z.h * 0.72;
      }
    });
    ecarter(Q, z).forEach((q) => {
      disque(R, q.q.L, q.x, q.y, p);
      q.q.L.forEach((i) => pris.add(i));
      R.etiq.push({x: q.x, y: q.y + q.r + 16, t: q.t, fort: q.k === 0});
    });
    fond(R, (i) => pris.has(i));
    if (autre)
      autre.L.forEach((i) => {
        R.a[i] = 0.75;
        R.r[i] = p * 0.43;
      });
    return R;
  }
  function adresses(F, idx) {
    // une ligne par adresse, un point par passage
    const R = vide(),
      z = S.zone,
      h = z.h / F.length,
      mx = F[0].nb,
      c = max(12, ceil(mx / 3)),
      p = min(26, (z.w - 4) / c, (h - 34) / 3),
      pris = new Set();
    F.forEach((g, k) => {
      const y = z.y + k * h + 22;
      R.etiq.push({x: z.x, y: y - 6, t: g.nom + ', ' + g.nb + ' fois', gauche: true, fort: k === 0});
      g.L.filter((x) => x.v < 0).forEach((x, q) => {
        const i = idx.get(x);
        pris.add(i);
        R.x[i] = z.x + (floor(q / 3) + 0.5) * p;
        R.y[i] = y + ((q % 3) + 0.5) * p + 2;
        R.r[i] = p * 0.43;
        R.a[i] = k ? 0.62 : 1;
        R.c[i] = couleur(x);
      });
    });
    fond(R, (i) => pris.has(i));
    return R;
  }
  function maree(jour) {
    // le temps de gauche à droite, le solde de bas en haut
    const R = vide(),
      z = S.zone,
      T = NEO.T,
      j0 = max(0, S.X.L[0].j - T.d0);
    let mi = -1,
      ma = 1;
    for (let i = j0; i <= T.auj; i++) {
      mi = min(mi, T.A[i]);
      ma = max(ma, T.A[i]);
    }
    const y0 = z.y + z.h * 0.7,
      Y = (v) => (v >= 0 ? y0 - sqrt(v / ma) * z.h * 0.66 : y0 + sqrt(v / mi) * z.h * 0.24),
      X = (j) => z.x + ((j - j0) / (T.auj - j0)) * z.w;
    S.X.L.forEach((x, i) => {
      const j = jour(x),
        v = T.A[j],
        neg = v < 0 && x.v < 0;
      R.x[i] = X(j) + (((i * 37) % 7) - 3) * 0.6;
      R.y[i] = Y(v) + (((i * 53) % 9) - 4) * 0.7;
      R.r[i] = neg ? 4 : 2.4;
      R.a[i] = neg ? 1 : 0.55;
      R.c[i] = neg ? 2 : 0;
    });
    R.lignes = [[z.x, y0, z.x + z.w, y0]];
    R.etiq.push({x: z.x, y: y0 - 8, t: 'zéro', gauche: true});
    for (let a = +T.date(j0).slice(0, 4) + 1; a <= +NEO.M.today.slice(0, 4); a++)
      R.etiq.push({x: X(T.idx(a + '-01-01')), y: z.y + z.h - 4, t: String(a)});
    return R;
  }
  const DE = {
    get aide() {
      return B().PERSO.proche;
    },
    paye: 'ta paye',
    proches: 'tes proches',
    caf: 'la CAF',
    comptes: 'tes autres comptes',
    plus: 'tes petits revenus',
    cheque: 'tes chèques',
    rendu: 'des remboursements',
    pret: 'des prêts',
    depart: 'ton solde de départ'
  };
  function payeurs(X, dep, idx) {
    // chaque achat rejoint la source qui l'a payé, avant puis depuis la première paye du contrat
    const G = NEO.livre(NEO.M),
      ct = (NEO.M.profil && NEO.M.profil.contrat) || {},
      dp = ct.debut ? X.L.find((x) => x.date >= ct.debut && x.v > 0 && NEO.sourceDe(x) === 'paye') : null;
    const compter = (L) => {
      const O = {},
        V = {};
      let tot = 0;
      L.forEach((x) => {
        let q = null;
        (G.parts[x.i] || []).forEach((p) => {
          if (p.c > 0 && p.s !== 'annule') {
            V[p.s] = (V[p.s] || 0) + p.c / 100;
            tot += p.c / 100;
            if (!q || p.c > q.c) q = p;
          }
        });
        if (q) (O[q.s] = O[q.s] || []).push(x);
      });
      return {
        tot,
        L: Object.keys(V)
          .map((s) => ({s, v: V[s], part: tot ? V[s] / tot : 0, L: O[s] || [], nom: DE[s] || (NEO.SOURCES[s] || [s])[0].toLowerCase()}))
          .filter((q) => q.L.length >= 3)
          .sort((p, q) => q.v - p.v)
          .slice(0, 4),
        part: (s) => (tot ? (V[s] || 0) / tot : 0)
      };
    };
    const A = compter(dp ? dep.filter((x) => x.j < dp.j) : dep),
      D = dp ? compter(dep.filter((x) => x.j >= dp.j)) : null,
      pc = (v) => round(v * 100) + ' %';
    if (A.L.length < 2) return null;
    const poser = (R, Q0, z, pris) => {
      // un étage du dessin
      const Q = {L: Q0.L.slice(0, z.w < 200 ? 2 : 4)},
        n = Q.L.reduce((s, q) => s + q.L.length, 0),
        p = bor(sqrt((z.w * z.h * (z.w < 420 ? 0.2 : 0.26)) / n), 2.2, 10),
        P0 = Q.L.map((q, k) => ({
          q,
          k,
          r: sqrt(q.L.length) * p * 0.56 + 5,
          x: z.x + z.w * (z.w < 200 ? [0.5, 0.5] : z.w < 420 ? [0.28, 0.82, 0.8, 0.81] : [0.34, 0.76, 0.6, 0.9])[k],
          y: z.y + z.h * (z.w < 200 ? [0.26, 0.8] : z.w < 420 ? [0.44, 0.08, 0.42, 0.78] : [0.44, 0.4, 0.8, 0.76])[k],
          t: maj(q.nom) + ' ' + pc(q.part)
        }));
      ecarter(P0, z).forEach((q) => {
        const L = q.q.L.map((x) => idx.get(x));
        disque(R, L, q.x, q.y, p);
        L.forEach((i) => pris.add(i));
        R.etiq.push({x: q.x, y: q.y + q.r + 16, t: q.t, fort: q.k === 0});
      });
    };
    const dessin = () => {
      const R = vide(),
        z = S.zone,
        pris = new Set(),
        titre = (t, y) => R.etiq.push({x: z.x, y, t, gauche: true});
      if (!D || D.L.length < 2) {
        poser(R, A, z, pris);
        fond(R, (i) => pris.has(i));
        return R;
      }
      const cote = z.w > z.h * 1.1,
        un = cote ? {x: z.x, y: z.y + 24, w: z.w * 0.48, h: z.h - 24} : {x: z.x, y: z.y + 20, w: z.w, h: z.h * 0.5 - 20},
        deux = cote
          ? {x: z.x + z.w * 0.52, y: z.y + 24, w: z.w * 0.48, h: z.h - 24}
          : {x: z.x, y: z.y + z.h * 0.5 + 22, w: z.w, h: z.h * 0.5 - 22};
      titre('Avant', un.y - 8);
      R.etiq.push({
        x: deux.x,
        y: deux.y - 8,
        t: 'Depuis le ' + (deux.w < 200 ? B().fjs(dp.date).replace(/^1 /, '1er ') : B().fj(dp.date) + ' ' + dp.date.slice(0, 4)),
        gauche: true
      });
      poser(R, A, un, pris);
      poser(R, D, deux, pris);
      fond(R, (i) => pris.has(i));
      return R;
    };
    const a = A.L[0],
      c = A.L[1];
    if (D && D.L.length && D.L[0].s !== a.s) {
      const d = D.L[0],
        plus = (x) => /^(?:tes|des) /.test(x.nom); // « tes autres comptes », « tes proches » : plusieurs
      return {
        cle: 'payeurs',
        gros: pc(d.part),
        titre: 'de tes paiements, ' + (plus(d) ? 'ce sont ' : "c'est ") + d.nom + (plus(d) ? ' qui les portent' : ' qui les porte'),
        texte:
          'Depuis ta première paye du contrat. Avant, ' +
          a.nom +
          (plus(a) ? ' en portaient ' : ' en portait ') +
          pc(a.part) +
          ', et ' +
          d.nom +
          ' ' +
          pc(A.part(d.s)) +
          '.',
        L: d.L,
        ranger: dessin
      };
    }
    return {
      cle: 'payeurs',
      gros: pc(a.part),
      titre: 'de tes paiements portés par ' + a.nom,
      texte: 'Ensuite, ' + c.nom + ' : ' + pc(c.part) + '.',
      L: a.L,
      ranger: dessin
    };
  }
  function calendrier(apres, trou) {
    // une colonne par semaine, un rang par jour
    const R = vide(),
      z = S.zone,
      T = NEO.T,
      lun = (j) => floor((j + 3) / 7),
      s0 = lun(S.X.L[0].j),
      s1 = lun(T.d0 + T.auj),
      n = {};
    let bandes = 1,
      parB = 1,
      c = 0;
    for (let k = 1; k < 9; k++) {
      const q = ceil((s1 - s0 + 1) / k),
        t = min(z.w / q, (z.h / k - 26) / 7);
      if (t > c) {
        c = t;
        bandes = k;
        parB = q;
      }
    }
    const ou = (j) => {
      const s = lun(j) - s0,
        k = floor(s / parB);
      return [z.x + ((s % parB) + 0.5) * c, z.y + 18 + k * (z.h / bandes) + (((j + 3) % 7) + 0.5) * c];
    };
    S.X.L.forEach((x, i) => {
      const p = ou(x.j),
        k = (n[x.j] = (n[x.j] || 0) + 1);
      R.x[i] = p[0] + (k - 1) * 0.5;
      R.y[i] = p[1] - (k - 1) * 0.5;
      R.r[i] = c * min(0.46, 0.19 + k * 0.08);
      R.a[i] = 0.9;
      R.c[i] = couleur(x);
    });
    R.cases = Array.from({length: trou}, (_, k) => ou(apres + k).concat(c * 0.42));
    for (let k = 0; k < bandes; k++) {
      const j = (s0 + k * parB) * 7 - 3,
        d = window.TEMPS.iso(max(j, S.X.L[0].j));
      R.etiq.push({x: z.x, y: z.y + 10 + k * (z.h / bandes), t: B().fml(d.slice(0, 7)), gauche: true});
    }
    return R;
  }
  function journee(L, idx) {
    // les achats d'un seul jour, en grand, avec leur nom
    const R = vide(),
      z = S.zone,
      n = L.length,
      h = min(64, z.h / n),
      pris = new Set(),
      T = L.slice().sort((p, q) => p.v - q.v),
      y0 = z.y + (z.h - n * h) / 2,
      mx = sqrt(-T[0].v);
    T.forEach((x, k) => {
      const i = idx.get(x),
        r = bor((sqrt(-x.v) / mx) * h * 0.42, 5, h * 0.42);
      pris.add(i);
      R.x[i] = z.x + h * 0.5;
      R.y[i] = y0 + (k + 0.5) * h;
      R.r[i] = r;
      R.a[i] = 1;
      R.c[i] = couleur(x);
      R.etiq.push({x: z.x + h + 8, y: y0 + (k + 0.5) * h + 6, t: x.nom, gauche: true, fort: true, prix: -x.v});
    });
    fond(R, (i) => pris.has(i));
    return R;
  }
  function horloge() {
    // un cadran : le tour, les douze heures, les deux aiguilles
    const R = vide(),
      z = S.zone,
      n = N(),
      r = min(z.w, z.h) * 0.47,
      cx = z.x + z.w / 2,
      cy = z.y + z.h / 2,
      tour = floor(n * 0.56),
      heures = floor(n * 0.2),
      p = (2 * PI * r) / (tour / 5);
    const h = -PI / 2 + (10 / 12) * 2 * PI,
      m = -PI / 2 + (2 / 12) * 2 * PI;
    for (let i = 0; i < n; i++) {
      let x, y;
      if (i < tour) {
        const k = i % 5,
          a = (floor(i / 5) * p) / r;
        x = cos(a) * (r - k * p);
        y = sin(a) * (r - k * p);
      } else if (i < tour + heures) {
        const q = i - tour,
          a = ((q % 12) / 12) * 2 * PI,
          k = floor(q / 12),
          c = ((k % 3) - 1) * p,
          d = r - 6 * p - floor(k / 3) * p;
        x = cos(a) * d - sin(a) * c;
        y = sin(a) * d + cos(a) * c;
      } else {
        const q = i - tour - heures,
          t = n - tour - heures,
          grand = q > t * 0.4,
          k = grand ? q - floor(t * 0.4) : q,
          a = grand ? m : h,
          c = ((k % 3) - 1) * p,
          d = (floor(k / 3) / ((grand ? t * 0.6 : t * 0.4) / 3)) * r * (grand ? 0.74 : 0.5);
        x = cos(a) * d - sin(a) * c;
        y = sin(a) * d + cos(a) * c;
      }
      R.x[i] = cx + x;
      R.y[i] = cy + y;
      R.r[i] = p * 0.42;
      R.a[i] = 1;
      R.c[i] = couleur(S.X.L[i]);
    }
    return R;
  }

  /* ---------- le dessin ---------- */
  const PASTILLES = [];
  function pastille(k) {
    // un rond doux par couleur, dessiné une fois
    if (PASTILLES[k]) return PASTILLES[k];
    const c = document.createElement('canvas'),
      g = ((c.width = c.height = 64), c.getContext('2d')),
      f = g.createRadialGradient(28, 25, 2, 32, 32, 30);
    f.addColorStop(0, '#fff');
    f.addColorStop(0.22, TEINTES[k]);
    f.addColorStop(1, TEINTES[k]);
    g.fillStyle = f;
    g.beginPath();
    g.arc(32, 32, 30, 0, 2 * PI);
    g.fill();
    return (PASTILLES[k] = c);
  }
  const doux = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
  function peindre() {
    const g = S.g,
      d = S.d,
      A = S.de,
      Z = S.vers,
      n = N(),
      k = S.avance;
    if (!g || !Z) return;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, S.W, S.H);
    const v = bor((k - 0.55) / 0.45, 0, 1);
    if (Z.cases) {
      g.fillStyle = 'rgba(70,240,210,' + 0.85 * v + ')';
      Z.cases.forEach((c) => {
        g.beginPath();
        g.arc(c[0], c[1], c[2], 0, 2 * PI);
        g.fill();
      });
    }
    if (Z.lignes) {
      g.strokeStyle = 'rgba(255,255,255,' + 0.5 * v + ')';
      g.lineWidth = 1.5;
      Z.lignes.forEach((l) => {
        g.beginPath();
        g.moveTo(l[0], l[1]);
        g.lineTo(l[2], l[3]);
        g.stroke();
      });
    }
    if (Z.creux) {
      g.strokeStyle = 'rgba(223,220,238,' + 0.7 * v + ')';
      g.lineWidth = 1.2;
      g.beginPath();
      Z.creux.forEach((c) => {
        g.moveTo(c[0] + c[2], c[1]);
        g.arc(c[0], c[1], c[2], 0, 2 * PI);
      });
      g.stroke();
    }
    const px = S.px,
      py = S.py,
      der = k >= 1;
    for (let i = 0; i < n; i++) {
      let x = Z.x[i],
        y = Z.y[i],
        r = Z.r[i],
        a = Z.a[i],
        c = Z.c[i];
      if (!der && A) {
        const q = doux(bor(k * 1.45 - (((i * 0.6180339) % 1) * 0.28 + (i / n) * 0.17), 0, 1)),
          cr = sin(q * PI) * 0.1,
          dx = Z.x[i] - A.x[i],
          dy = Z.y[i] - A.y[i];
        x = A.x[i] + dx * q - dy * cr;
        y = A.y[i] + dy * q + dx * cr;
        r = mix(A.r[i], r, q);
        a = mix(A.a[i], a, q);
        if (q < 0.5) c = A.c[i];
      }
      px[i] = x;
      py[i] = y;
      g.globalAlpha = a;
      g.drawImage(pastille(c), x - r, y - r, 2 * r, 2 * r);
    }
    g.globalAlpha = v;
    Z.etiq.forEach((t) => {
      g.textAlign = t.gauche ? 'left' : 'center';
      g.font = (t.fort ? '700 ' : '600 ') + (t.fort ? 16 : 14) + 'px Instrument, system-ui, sans-serif';
      if (t.prive && NEO.pref.discret) return;
      if (t.serre)
        while (g.measureText(t.t).width > t.serre - 1 && t.t.length > 2)
          t.t = t.t.replace(/ €$|^[≤>] ?/, '') === t.t ? t.t.slice(0, -1) : t.t.replace(/ €$|^[≤>] ?/, '');
      if (t.prix != null) {
        const w = S.zone.x + S.zone.w - t.x - 12 - (NEO.pref.discret ? 0 : g.measureText(B().eur(t.prix)).width);
        if (g.measureText(t.t).width > w) {
          while (g.measureText(t.t + '…').width > w && t.t.length > 3) t.t = t.t.slice(0, -1).trim();
          t.t += '…';
        }
      }
      if (t.encre) {
        g.fillStyle = '#181336';
        g.fillText(t.t, t.x, t.y);
        return;
      }
      g.lineWidth = 4;
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(8,6,18,.85)';
      g.strokeText(t.t, t.x, t.y);
      g.fillStyle = t.fort ? '#fff' : '#e1deed';
      g.fillText(t.t, t.x, t.y);
      if (t.prix != null && !NEO.pref.discret) {
        g.textAlign = 'right';
        g.fillText(B().eur(t.prix), S.zone.x + S.zone.w, t.y);
      }
    });
    g.globalAlpha = 1;
    if (S.sel >= 0) {
      const i = S.sel,
        r = max(9, Z.r[i] + 5);
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(px[i], py[i], r, 0, 2 * PI);
      g.stroke();
      g.strokeStyle = '#46f0d2';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(px[i], py[i], r + 4, 0, 2 * PI);
      g.stroke();
    }
  }
  function image(ms) {
    S.raf = 0;
    if (!S.el || !S.el.isConnected || document.hidden) {
      S.der = 0;
      return;
    }
    const dt = S.der ? min(0.1, (ms - S.der) / 1000) : 0.016;
    S.der = ms;
    const bouge = S.avance < 1;
    if (bouge) S.avance = min(1, S.avance + dt / 1.5);
    if (!S.pause && !S.tenu && !NEO.reduit) {
      S.t += dt;
      if (S.t >= S.duree) {
        if (S.k < S.D.length - 1) {
          aller(S.k + 1);
        } else {
          S.t = S.duree;
          arreter(true);
        }
      }
    }
    if (bouge || S.sale) {
      S.sale = false;
      peindre();
    }
    barres();
    if (bouge || (!S.pause && !NEO.reduit) || S.tenu) S.raf = NEO.raf(image);
  }
  function reveiller() {
    if (!S.raf && S.el) {
      S.der = 0;
      S.raf = NEO.raf(image);
    }
  }
  function barres() {
    const L = S.el.querySelectorAll('.re-barres i');
    L.forEach((b, i) => {
      const v = i < S.k ? 1 : i > S.k ? 0 : NEO.reduit ? 1 : S.t / S.duree;
      b.style.transform = 'scaleX(' + v.toFixed(3) + ')';
    });
  }

  /* ---------- avancer dans l'histoire ---------- */
  const morceaux = (t) => (Array.isArray(t) ? t : [t]).map((x) => (/^</.test(x) ? x : e(NEO.typo(x)))).join('');
  function aller(k, saut) {
    k = bor(k, 0, S.D.length - 1);
    const c = S.D[k];
    S.k = k;
    S.t = 0;
    S.sel = -1;
    lu();
    const plat =
      String(c.gros).length + c.titre.length + (Array.isArray(c.texte) ? c.texte.join('') : c.texte).replace(/<[^>]+>/g, '').length;
    S.duree = bor(3.4 + plat * 0.036, 6.5, 10);
    if (S.vers && !saut && !NEO.reduit) {
      // on repart de là où sont les points
      const Z = S.vers,
        A = {x: Float32Array.from(S.px), y: Float32Array.from(S.py), r: Z.r, a: Z.a, c: Z.c};
      S.de = A;
      S.avance = 0;
    } else S.avance = 1;
    S.vers = c.ranger();
    S.sale = true;
    const z = $('re-dit');
    z.classList.remove('la');
    z.innerHTML =
      '<p class="re-gros">' +
      (String(c.gros).length > 9 ? '<small>' + c.gros + '</small>' : c.gros) +
      '</p><h2>' +
      NEO.texte(NEO.typo(c.titre)) +
      '</h2><p class="re-texte"' +
      (c.euros ? ' data-euros' : '') +
      '>' +
      morceaux(c.texte) +
      '</p>';
    requestAnimationFrame(() => z.classList.add('la'));
    NEO.raf(() => z.classList.add('la'));
    $('re-preuve').innerHTML =
      c.bouton || 'Voir ' + (c.L.length > 1 ? 'les ' + nb(c.L.length) + '<span>&nbsp;opérations</span>' : "l'opération");
    $('re-ou').textContent = k + 1 + ' sur ' + S.D.length;
    $('re-suite').hidden = !c.fin;
    $('re-cv').setAttribute(
      'aria-label',
      'Carte ' + (k + 1) + ' sur ' + S.D.length + ' : ' + String(c.gros).replace(/<[^>]+>/g, '') + ' ' + c.titre
    );
    reveiller();
  }
  function arreter(v) {
    S.pause = v;
    const b = $('re-pause');
    if (b) {
      b.innerHTML = NEO.svg(
        v
          ? '<path d="M8 5.200v13.600a.8.800 0 001.200.7l11-6.800a.8.800 0 000-1.400l-11-6.800a.8.800 0 00-1.200.7z" fill="currentColor" stroke="none"/>'
          : '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3.400"/>',
        22
      );
      b.setAttribute('aria-label', v ? 'Reprendre' : 'Arrêter');
    }
    if (!v && S.t >= S.duree && S.k === S.D.length - 1) aller(0);
    reveiller();
  }
  function lu() {
    // le point sous le doigt
    const z = $('re-lu'),
      x = S.sel >= 0 ? S.X.L[S.sel] : null;
    if (!z) return;
    z.hidden = !x;
    if (!x) return;
    z.style.setProperty('--p', TEINTES[couleur(x)]);
    z.innerHTML =
      '<i></i><span><b>' +
      e(x.nom) +
      '</b><small>' +
      B().fjj(x.date) +
      ' ' +
      x.date.slice(0, 4) +
      ', ' +
      e(x.cat) +
      '</small></span><strong>' +
      P(x.v, {signe: x.v > 0}) +
      '</strong>' +
      NEO.svg(NEO.IC.suite, 18);
  }
  function proche(px, py) {
    let m = -1,
      d = 44 * 44;
    for (let i = 0; i < N(); i++) {
      if (S.vers.a[i] < 0.3) continue;
      const q = (S.px[i] - px) ** 2 + (S.py[i] - py) ** 2 - S.vers.r[i] ** 2;
      if (q < d) {
        d = q;
        m = i;
      }
    }
    return m;
  }
  function gestes(z) {
    let bas = null,
      min0 = 0;
    const ici = (ev) => {
      const r = z.getBoundingClientRect();
      return [ev.clientX - r.left, ev.clientY - r.top];
    };
    const viser = (p) => {
      const i = proche(p[0], p[1] - (bas && bas.doigt ? 34 : 0));
      if (i !== S.sel) {
        S.sel = i;
        S.sale = true;
        lu();
        reveiller();
      }
    };
    z.addEventListener('pointerdown', (ev) => {
      bas = {p: ici(ev), t: performance.now(), doigt: ev.pointerType !== 'mouse', long: false};
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (x) {}
      S.tenu = true;
      min0 = setTimeout(() => {
        if (bas) {
          bas.long = true;
          viser(bas.p);
        }
      }, 240);
    });
    z.addEventListener('pointermove', (ev) => {
      if (!bas) return;
      const p = ici(ev);
      if (!bas.long && hypot(p[0] - bas.p[0], p[1] - bas.p[1]) > 12) bas.long = true;
      bas.p = p;
      if (bas.long) viser(p);
    });
    const fin = (ev) => {
      clearTimeout(min0);
      S.tenu = false;
      const g = bas;
      bas = null;
      if (!g || ev.type === 'pointercancel') {
        reveiller();
        return;
      }
      if (g.long) {
        if (S.sel >= 0) arreter(true);
        reveiller();
        return;
      }
      if (S.sel >= 0) {
        S.sel = -1;
        S.sale = true;
        lu();
        arreter(false);
        return;
      }
      if (g.p[0] < S.W * 0.3) aller(S.k - 1);
      else if (S.k < S.D.length - 1) aller(S.k + 1);
      else arreter(!S.pause);
      if (S.pause && S.k < S.D.length - 1) arreter(false);
    };
    z.addEventListener('pointerup', fin);
    z.addEventListener('pointercancel', fin);
  }
  function touches(ev) {
    if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) || ev.ctrlKey || ev.metaKey || ev.altKey || !S.D) return;
    const d = {ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1}[ev.key];
    if (d) aller(S.k + d);
    else if (ev.key === 'Home') aller(0);
    else if (ev.key === 'End') aller(S.D.length - 1);
    else if (ev.key === ' ' && !ev.target.closest('button')) arreter(!S.pause);
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  }

  /* ---------- ouvrir ---------- */
  const PAGE = () =>
    '<div class="re" id="re"><canvas id="re-cv" role="img"></canvas><div class="re-barres" aria-hidden="true">' +
    S.D.map(() => '<span><i></i></span>').join('') +
    '</div>' +
    '<div class="re-dit" id="re-dit" aria-live="polite"></div><button type="button" class="x-lu ci-lu re-lu" id="re-lu" data-re="ouvrir" hidden></button>' +
    '<div class="re-suite" id="re-suite" hidden><button type="button" class="d-bt fort" data-act="film">Voir le film</button><button type="button" class="d-bt" data-act="chapitres">Les chapitres</button></div>' +
    '<div class="re-bas"><button type="button" class="d-bt" id="re-preuve" data-re="preuve"></button><span id="re-ou"></span><button type="button" class="n-rond" id="re-avant" data-re="avant" aria-label="Carte d\'avant">' +
    NEO.svg(NEO.IC.retour, 20) +
    '</button><button type="button" class="n-rond" id="re-pause" data-re="pause"></button><button type="button" class="n-rond" data-re="apres" aria-label="Carte d\'après">' +
    NEO.svg(NEO.IC.suite, 20) +
    '</button></div></div>';
  function tailler() {
    const r = S.el && S.el.getBoundingClientRect();
    if (!r || !r.width || (r.width === S.W && r.height === S.H && S.vers)) return;
    S.W = r.width;
    S.H = r.height;
    S.d = min(2, window.devicePixelRatio || 1);
    const cv = $('re-cv'),
      large = S.W >= 900;
    cv.width = round(S.W * S.d);
    cv.height = round(S.H * S.d);
    S.g = cv.getContext('2d');
    const haut = large ? 86 : round(S.H * (S.H < 700 ? 0.4 : 0.37));
    S.zone = large ? {x: S.W * 0.42, y: haut, w: S.W * 0.54, h: S.H - haut - 100} : {x: 20, y: haut, w: S.W - 40, h: S.H - haut - 104};
    aller(S.k, true);
  }
  function brancher(c, retour) {
    S.el = c.querySelector('#re');
    S.W = 0;
    c.closest('.n-pan').addEventListener('keydown', touches);
    gestes($('re-cv'));
    S.el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-re]');
      if (!b) return;
      const f = {
        avant: () => aller(S.k - 1),
        apres: () => aller(S.k + 1),
        pause: () => arreter(!S.pause),
        ouvrir: () => {
          if (S.sel >= 0) NEO.ficheOperation(S.X.L[S.sel].o);
        },
        preuve: () => {
          const q = S.D[S.k];
          NEO.feuilleOps(q.L, String(q.gros).replace(/<sup>e<\/sup>/, 'e') + ' ' + e(q.titre));
        }
      }[b.dataset.re];
      if (f) f();
    });
    const pret = document.fonts && document.fonts.load ? document.fonts.load('800 100px Bricolage').catch(() => {}) : null,
      moi = S.el;
    Promise.resolve(pret).then(() => {
      if (S.el !== moi) return;
      tailler();
      arreter(!!retour || S.pause);
      if (window.ResizeObserver) new ResizeObserver(tailler).observe(moi);
    });
  }
  function ouvrir(k) {
    if (!NEO.M) return;
    S.X = NEO.base(NEO.M);
    S.D = cartes(S.X);
    S.k = bor(k || 0, 0, S.D.length - 1);
    S.pause = false;
    S.vers = null;
    S.px = new Float32Array(N());
    S.py = new Float32Array(N());
    NEO.feuille({
      id: 'recit',
      titre: 'Ta vie en ' + nb(N()) + ' opérations',
      entete: '<h2 class="u-sr">Ta vie en ' + nb(N()) + ' opérations</h2>',
      plein: true,
      classe: 'n-recit',
      html: PAGE(),
      apres: brancher,
      fermee: () => {
        if (S.raf) NEO.caf(S.raf);
        S.raf = 0;
        S.el = null;
        S.vers = null;
        S.g = null;
      }
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && S.el) reveiller();
  });
  function vignette(cv) {
    // l'image du bouton : le nombre, écrit avec tes opérations
    const r = cv.getBoundingClientRect(),
      d = min(2, window.devicePixelRatio || 1),
      L = NEO.base(NEO.M).L;
    if (!r.width || !L.length) return;
    cv.width = round(r.width * d);
    cv.height = round(r.height * d);
    const g = cv.getContext('2d'),
      q = ecrit(nb(L.length), L.length, {x: 0, y: 0, w: r.width, h: r.height});
    g.scale(d, d);
    L.forEach((x, i) => {
      const c = q.L[i],
        t = q.p * 0.46;
      g.drawImage(pastille(couleur(x)), c[0] - t, c[1] - t, 2 * t, 2 * t);
    });
  }
  NEO.recit = {ouvrir, cartes, S, aller, arreter, vignette};
  NEO.ACTES.recit = (b) => ouvrir(b && b.dataset.k ? +b.dataset.k : 0);
})();
