'use strict';
/* Ton inflation à toi : combien ce que TU achètes a augmenté en un an, avec les prix officiels de l'Insee.
   Pour chaque mois, je prends tes achats des douze derniers mois. Chacun suit l'indice de son poste, dans la région où tu l'as fait (France ou Guadeloupe),
   et je calcule ce que le même panier aurait coûté un an plus tôt. Un abonnement dont je connais le prix exact aux deux dates garde ce prix-là, pas une moyenne.
   Les indices viennent de capteurs/prix.json, que le robot relit à l'Insee tous les jours. Ce qui n'a pas de prix officiel est laissé de côté, et c'est dit. */
(function () {
  const NEO = window.NEO,
    F = NEO.filtre,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    num = (d) => window.TEMPS.num(d),
    bor = (v, a, b) => Math.max(a, Math.min(b, v));
  /* poste → [indice en France, indice en Guadeloupe]. « FE: » devant un code : l'Insee ne publie pas ce détail pour la Guadeloupe, l'indice national sert aux deux. */
  const INDICES = {
    'Courses': ['01', '4000'],
    'Restauration rapide': ['11112', '4013'],
    'Sorties et loisirs': ['1111', '4013'],
    'Tabac': ['02301', '4034'],
    'Essence': ['0722', '4008'],
    'Transports': ['073', '5272'],
    'Entretien voiture': ['0723', 'FE:0723'],
    'Téléphone': ['083', '5273'],
    'Logement et énergie': ['0451', 'FE:0451'],
    'Shopping et équipement': ['4003', '4003'],
    'Coiffeur et vêtements': ['13131', '4013'],
    'Santé': ['06', '4011'],
    'Jeux vidéo': ['09211', 'FE:09211'],
    'Sport': ['09462', '4013'],
    'Frais bancaires': ['12220', 'FE:12220'],
    'Assurance téléphone': ['1390', 'FE:1390'],
    'Apple Music + iCloud': ['08392', 'FE:08392'],
    'Assurance auto': ['12141', 'FE:12141'],
    'Cadeaux': ['4003', '4003'],
    'Voyages': ['112', 'FE:112']
  };
  const PAREIL = 0.12; // au-delà de 12 % d'écart, ce n'est sans doute plus le même achat (autre forfait, autre quantité)
  const S = {k: null, deplie: false};
  let el = null,
    D = null;

  /* ---------- les prix ---------- */
  function indice(X, cat, zone) {
    // l'indice officiel d'un poste dans une région : v(mois) → valeur, ou null
    const paire = B().parNom(INDICES, cat);
    if (!paire) return null;
    const essais = zone === 'D971' ? [paire[1], 'FE:' + paire[0]] : ['FE:' + paire[0]];
    for (const code of essais) {
      const z = code.startsWith('FE:') ? 'FE' : zone,
        c = code.replace('FE:', ''),
        Z = X.zones[z],
        s = Z && Z.series[c];
      if (!s) continue;
      return {
        id: s.id,
        nom: s.nom,
        zone: z,
        v: (m) => {
          const k = Z.mois.indexOf(m);
          return k < 0 ? null : s.v[k];
        }
      };
    }
    return null;
  }
  function prixExact(a, m) {
    // ce que cet abonnement t'a vraiment pris ce mois-là, ou le mois d'avant s'il n'est pas encore passé
    const de = (x) => a.L.filter((o) => o.mois === x).pop(),
      o = de(m) || de(B().prevM(m));
    return o ? -o.v : null;
  }

  /* ---------- le calcul ---------- */
  function calculer(X) {
    if (!X || !X.zones || !X.zones.FE || !X.zones.D971) return null;
    const M = NEO.M,
      b = B(),
      base = NEO.base(M),
      fin = [X.zones.FE.mois, X.zones.D971.mois].map((L) => L[L.length - 1]).sort()[0];
    const mois = M.months.filter((m) => m <= fin),
      SJ = NEO.sejours(M),
      unAn = (m) => +m.slice(0, 4) - 1 + m.slice(4);
    if (mois.length < 14) return null;
    const abos = NEO.abos ? NEO.abos(M).filter((a) => a.L && a.L.length && !a.an) : [],
      deAbo = new Map();
    abos.forEach((a, k) => a.L.forEach((x) => deAbo.set(x.i, k)));
    // tes achats, rangés par mois, puis par abonnement ou par poste et région
    const parMois = {},
      cles = {};
    let s = 0;
    base.L.slice()
      .sort((p, q) => p.j - q.j)
      .forEach((x) => {
        if (x.k !== 'depense' && x.k !== 'rembachat') return;
        while (s + 1 < SJ.length && SJ[s + 1].ja <= x.j) s++;
        const abo = deAbo.has(x.i) ? deAbo.get(x.i) : -1,
          zone = SJ[s] && SJ[s].ici ? 'D971' : 'FE',
          cle = x.cat + '|' + zone + '|' + abo;
        cles[cle] = cles[cle] || {cat: x.cat, zone, abo: abo < 0 ? null : abos[abo], ind: indice(X, x.cat, zone)};
        const g = (parMois[x.mois] = parMois[x.mois] || {});
        g[cle] = (g[cle] || 0) - x.v;
      });
    const panier = (m) => {
      // ce que tes douze derniers mois d'achats auraient coûté un an plus tôt
      const k = M.months.indexOf(m),
        V = {},
        L = [];
      let tout = 0,
        v1 = 0,
        v0 = 0;
      for (let i = Math.max(0, k - 11); i <= k; i++)
        Object.entries(parMois[M.months[i]] || {}).forEach(([c, v]) => {
          V[c] = (V[c] || 0) + v;
        });
      Object.entries(V).forEach(([c, v]) => {
        if (v < 0.005) return;
        tout += v;
        const q = cles[c];
        let h = null,
          exact = false;
        if (q.abo) {
          const p1 = prixExact(q.abo, m),
            p0 = prixExact(q.abo, unAn(m));
          if (p1 && p0 && Math.abs(p1 / p0 - 1) <= PAREIL) {
            h = p1 / p0 - 1;
            exact = p1;
          }
        }
        if (h == null && q.ind) {
          const p1 = q.ind.v(m),
            p0 = q.ind.v(unAn(m));
          if (p1 && p0) h = p1 / p0 - 1;
        }
        if (h == null) return;
        v1 += v;
        v0 += v / (1 + h);
        L.push({cat: q.cat, zone: q.zone, abo: exact ? q.abo : null, exact, ind: exact ? null : q.ind, v, v0: v / (1 + h), h});
      });
      return {m, tout, v1, v0, L, taux: v0 ? v1 / v0 - 1 : null, couv: tout ? v1 / tout : 0};
    };
    const C = mois
      .slice(12)
      .map(panier)
      .filter((c) => c.taux != null);
    if (C.length < 2) return null;
    const officiel = (z) => {
        const Z = X.zones[z],
          t = Z.series['00'],
          v = (m) => t.v[Z.mois.indexOf(m)];
        return C.map((c) => v(c.m) / v(unAn(c.m)) - 1);
      },
      FR = officiel('FE'),
      GP = officiel('D971'),
      der = C[C.length - 1];
    const G = {};
    der.L.forEach((q) => {
      const g = (G[q.cat] = G[q.cat] || {cat: q.cat, v: 0, v0: 0, L: []});
      g.v += q.v;
      g.v0 += q.v0;
      g.L.push(q);
    });
    const postes = Object.values(G)
      .map((g) => Object.assign(g, {h: g.v / g.v0 - 1, eur: (g.v - g.v0) / 12, part: g.v / der.tout}))
      .sort((p, q) => Math.abs(q.eur) - Math.abs(p.eur));
    return {
      C,
      FR,
      GP,
      an: der.taux,
      anFR: FR[FR.length - 1],
      anGP: GP[GP.length - 1],
      fin: der.m,
      postes,
      couv: der.couv,
      parMois: der.v1 / 12,
      avant: der.v0 / 12,
      cout: (der.v1 - der.v0) / 12,
      X,
      unAn
    };
  }
  /* Tes prix exacts : la même enseigne, le même montant au centime plusieurs fois, puis un montant proche qui le remplace. */
  function relever() {
    const R = [],
      jour = (x) => x.j;
    Object.values(NEO.base(NEO.M).marchands).forEach((g) => {
      const n = {};
      g.L.slice()
        .sort((p, q) => jour(p) - jour(q))
        .forEach((x) => {
          if (x.v < 0) {
            const q = (n[-x.v] = n[-x.v] || {v: -x.v, n: 0, a: x.j, da: x.date});
            q.n++;
            q.z = x.j;
          }
        });
      const T = Object.values(n)
        .filter((q) => q.n >= 2)
        .sort((p, q) => p.a - q.a);
      T.forEach((p) => {
        if (p.n < 3) return;
        const ecart = (q) => Math.abs(q.v / p.v - 1);
        const suite = T.filter((q) => q.a > p.a && q.a >= p.z - 20 && q.a - p.z < 200 && ecart(q) <= PAREIL && ecart(q) >= 0.005).sort(
          (x, y) => ecart(x) - ecart(y)
        )[0];
        if (suite) R.push({cle: g.cle, nom: g.nom, de: p.v, a: suite.v, n1: p.n, n2: suite.n, date: suite.da, pc: suite.v / p.v - 1});
      });
    });
    // un même changement ne compte qu'une fois : on garde le plus attesté
    const vu = new Set();
    return R.sort((p, q) => q.n1 + q.n2 - p.n1 - p.n2)
      .filter((r) => {
        const k = [r.cle + '<' + r.de, r.cle + '>' + r.a];
        if (k.some((x) => vu.has(x))) return false;
        k.forEach((x) => vu.add(x));
        return true;
      })
      .sort((p, q) => (p.date < q.date ? 1 : -1));
  }

  /* ---------- l'écran ---------- */
  // l'Insee publie la France un mois avant la Guadeloupe : la carte compare le même mois pour tous, et dit où en est le plus récent
  function depuis() {
    const m = window.MESURES ? window.MESURES.liste(NEO.M, window.MESURES.robotLu()).find((x) => x.id === 'prix-france') : null,
      quand = m && m.detail ? String(m.detail).split(', ').pop() : '',
      ici = B().fml(D.fin);
    if (!m || m.v == null || !/^[a-zéû]+ \d{4}$/.test(quand) || quand === ici) return '';
    return (
      '<p class="n-note">Je compare tout sur ' +
      ici +
      ', le dernier mois publié pour la Guadeloupe. Depuis, la France est à <b>' +
      B().esc(window.MESURES.ecrire(m)) +
      '</b> en ' +
      B().esc(quand) +
      '.</p>'
    );
  }
  const pc = (v) => (Math.abs(v) < 0.0005 ? '0,0' : (v > 0 ? '+' : '−') + (Math.abs(v) * 100).toFixed(1).replace('.', ',')) + ' %';
  const dernier = () => D.C.length - 1,
    ou = (z) => (z === 'FE' ? 'en France' : 'en Guadeloupe'),
    TRACES = {};
  /* une ou plusieurs courbes qu'on lit au doigt ou aux flèches : {titre(i), lignes: [[nom, teinte, valeurs, forte]], fmt, pas, axe(i), aria, sel} */
  function trace(id, T) {
    const n = T.lignes[0][2].length,
      W = 600,
      H = 190,
      tout = T.lignes.reduce((L, l) => L.concat(l[2]), T.zero ? [0] : []).filter((v) => v != null),
      pas = T.pas || pasRond(Math.max(...tout) - Math.min(...tout));
    const bas = Math.floor(Math.min(...tout) / pas - 0.15) * pas,
      haut = Math.ceil(Math.max(...tout) / pas + 0.05) * pas,
      X = (i) => (i / (n - 1)) * W,
      Y = (v) => ((haut - v) / (haut - bas)) * H,
      reperes = [];
    for (let v = bas + pas; v < haut - pas * 0.01; v += pas) reperes.push(v);
    T.sel = T.sel == null ? n - 1 : T.sel;
    T.n = n;
    TRACES[id] = T;
    T.lu = (i) =>
      '<b>' +
      T.titre(i) +
      '</b>' +
      T.lignes.map(([nom, t, v]) => '<span><i style="--p:' + t + '"></i>' + nom + ' ' + T.fmt(v[i]) + '</span>').join('');
    const noms = T.lignes.map(([nom, t, v]) => ({nom, t, y: (Y(v[n - 1]) / H) * 100})).sort((p, q) => p.y - q.y);
    for (let i = 1; i < noms.length; i++) noms[i].y = Math.max(noms[i].y, noms[i - 1].y + 12);
    const trop = noms[noms.length - 1].y - 96;
    if (trop > 0)
      noms.forEach((x) => {
        x.y -= trop;
      });
    const chemin = (v) => v.map((y, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1)).join(''),
      seul = T.lignes.length < 2;
    return (
      '<div class="i-trace" data-trace="' +
      id +
      '"><output class="i-lu">' +
      T.lu(T.sel) +
      '</output><div class="i-cadre' +
      (seul ? ' seul' : '') +
      '"><div class="i-rps" aria-hidden="true">' +
      reperes.map((v) => '<em style="top:' + ((Y(v) / H) * 100).toFixed(1) + '%">' + T.repere(v) + '</em>').join('') +
      '</div><div class="i-plan" tabindex="0" role="slider" aria-label="' +
      e(T.aria) +
      '" aria-valuemin="0" aria-valuemax="' +
      (n - 1) +
      '" aria-valuenow="' +
      T.sel +
      '"><svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" preserveAspectRatio="none" aria-hidden="true">' +
      reperes
        .map((v) => '<path class="i-rep' + (Math.abs(v) < pas / 100 ? ' nul' : '') + '" d="M0 ' + Y(v).toFixed(1) + 'H' + W + '"/>')
        .join('') +
      T.lignes
        .slice()
        .reverse()
        .map(([, t, v, fort]) => '<path class="i-l' + (fort ? ' toi' : '') + '" stroke="' + t + '" d="' + chemin(v) + '"/>')
        .join('') +
      '</svg>' +
      '<i class="i-cur" style="left:' +
      ((T.sel / (n - 1)) * 100).toFixed(2) +
      '%"></i></div>' +
      (seul
        ? ''
        : '<div class="i-noms" aria-hidden="true">' +
          noms.map((x) => '<span style="top:' + x.y.toFixed(1) + '%"><i style="--p:' + x.t + '"></i>' + x.nom + '</span>').join('') +
          '</div>') +
      '</div>' +
      '<div class="i-axe' +
      (seul ? ' seul' : '') +
      '" aria-hidden="true">' +
      Array.from({length: n}, (_, i) =>
        T.axe(i)
          ? '<span' +
            (i / (n - 1) < 0.08 ? ' class="bord"' : '') +
            ' style="left:' +
            ((i / (n - 1)) * 100).toFixed(2) +
            '%">' +
            T.axe(i) +
            '</span>'
          : ''
      ).join('') +
      '</div></div>'
    );
  }
  const pasRond = (d) => {
    const p = Math.pow(10, Math.floor(Math.log10(Math.max(d, 1e-6) / 3))),
      k = d / 3 / p;
    return (k > 5 ? 10 : k > 2 ? 5 : k > 1 ? 2 : 1) * p;
  };
  function lire(b, i) {
    const T = TRACES[b.dataset.trace];
    if (!T) return;
    i = bor(i, 0, T.n - 1);
    if (i === T.sel) return;
    T.sel = i;
    if (T.garde) T.garde(i);
    const p = b.querySelector('.i-plan'),
      o = b.querySelector('.i-lu');
    o.innerHTML = T.lu(i);
    b.querySelector('.i-cur').style.left = ((i / (T.n - 1)) * 100).toFixed(2) + '%';
    p.setAttribute('aria-valuenow', String(i));
    p.setAttribute('aria-valuetext', o.textContent);
  }
  let tire = null;
  const sous = (ev) => ev.target.closest && ev.target.closest('.i-plan'),
    pose = (ev, z) => {
      const r = z.getBoundingClientRect(),
        b = z.closest('[data-trace]'),
        T = TRACES[b.dataset.trace];
      if (T) lire(b, Math.round(bor((ev.clientX - r.left) / r.width, 0, 1) * (T.n - 1)));
    };
  document.addEventListener(
    'pointerdown',
    (ev) => {
      const z = sous(ev);
      if (z) {
        tire = z;
        pose(ev, z);
      }
    },
    {passive: true}
  );
  document.addEventListener(
    'pointermove',
    (ev) => {
      const z = tire || (ev.pointerType === 'mouse' && sous(ev));
      if (z) pose(ev, z);
    },
    {passive: true}
  );
  ['pointerup', 'pointercancel'].forEach((t) =>
    document.addEventListener(
      t,
      () => {
        tire = null;
      },
      {passive: true}
    )
  );
  document.addEventListener(
    'keydown',
    (ev) => {
      const z = sous(ev),
        d = {ArrowLeft: -1, ArrowRight: 1}[ev.key];
      if (!z || !d) return;
      ev.preventDefault();
      ev.stopPropagation();
      const b = z.closest('[data-trace]');
      lire(b, TRACES[b.dataset.trace].sel + d);
    },
    true
  );

  const courbe = () =>
    trace('toi', {
      titre: (i) => B().fml(D.C[i].m) + ', sur un an',
      lignes: [
        ['Toi', '#ffd36a', D.C.map((c) => c.taux), true],
        ['France', '#3dacff', D.FR],
        ['Guadeloupe', '#46f0d2', D.GP]
      ],
      fmt: pc,
      zero: true,
      pas: 0.02,
      repere: (v) => (Math.abs(v) < 1e-9 ? '0 %' : (v > 0 ? '+' : '−') + Math.round(Math.abs(v) * 100) + ' %'),
      axe: (i) => (D.C[i].m.endsWith('-01') ? D.C[i].m.slice(0, 4) : ''),
      aria: 'Hausse des prix sur un an, mois par mois : les tiens, ceux de la France, ceux de la Guadeloupe',
      sel: S.k == null ? null : Math.min(S.k, dernier()),
      garde: (i) => {
        S.k = i;
      }
    });
  function comparer() {
    // où tu te places entre la France et la Guadeloupe
    const a = Math.min(D.anFR, D.anGP),
      z = Math.max(D.anFR, D.anGP),
      deux = 'la Guadeloupe (' + pc(D.anGP) + ') et la France (' + pc(D.anFR) + ')';
    return D.an > z + 0.0005
      ? "C'est plus que la moyenne partout : " + pc(D.anFR) + ' en France, ' + pc(D.anGP) + ' en Guadeloupe.'
      : D.an < a - 0.0005
        ? "C'est moins que la moyenne partout : " + pc(D.anFR) + ' en France, ' + pc(D.anGP) + ' en Guadeloupe.'
        : "C'est entre " + deux + '.';
  }
  function listePostes() {
    const H = D.postes.filter((p) => Math.abs(p.eur) >= 0.005),
      n = S.deplie ? H.length : 6,
      mx = Math.max(...H.map((p) => Math.abs(p.eur)), 1e-6);
    return (
      '<h3>D\'où ça vient</h3><p class="n-note">Ce que chaque poste te coûte en plus ou en moins, par mois, à cause des prix.</p><div class="i-postes">' +
      H.slice(0, n)
        .map(
          (p) =>
            '<button type="button" class="d-l i-p" data-act="i-poste" data-k="' +
            e(p.cat) +
            '"><span class="d-n"><b>' +
            e(F.nomCourt(p.cat)) +
            '</b><small>prix ' +
            pc(p.h) +
            ', ' +
            Math.max(1, Math.round(p.part * 100)) +
            ' % de tes dépenses</small></span><strong>' +
            (p.eur >= 0 ? '+' : '−') +
            P(Math.abs(p.eur)) +
            '</strong><span class="d-div"><i class="' +
            (p.eur > 0 ? 'plus' : 'moins') +
            '" style="width:' +
            ((Math.abs(p.eur) / mx) * 50).toFixed(1) +
            '%"></i></span></button>'
        )
        .join('') +
      '</div>' +
      (H.length > 6
        ? '<button type="button" class="n-lien" data-act="i-plus">' +
          (S.deplie ? 'Réduire' : 'Voir les ' + H.length + ' postes') +
          '</button>'
        : '')
    );
  }
  function listePrix() {
    const b = B(),
      R = relever();
    if (!R.length) return '';
    return (
      '<h3>Tes prix à toi, au centime</h3><p class="n-note">Le même achat au même endroit, qui a changé de prix. Lu dans tes paiements, pas dans une moyenne.</p>' +
      R.map((r) =>
        NEO.ligne(e(r.nom), pc(r.pc), {
          sous: P(r.de) + ' puis ' + P(r.a),
          dsous: 'depuis ' + b.MOIS[+r.date.slice(5, 7) - 1] + ' ' + r.date.slice(0, 4),
          act: 'march',
          data: ' data-k="' + e(r.cle) + '"'
        })
      ).join('')
    );
  }
  function arrives() {
    if (el && el.isConnected) dessiner();
    if (NEO.sommaire) NEO.sommaire.refaire();
  } // de nouveaux prix officiels
  function dessiner() {
    if (!el) return;
    const c = $('i-corps'),
      b = B(),
      X = NEO.capteur('prix', arrives);
    D = calculer(X);
    if (!D) {
      c.innerHTML =
        '<p class="n-vide">' +
        (X ? "Pas encore assez d'historique pour ce calcul." : "Je vais chercher les prix officiels de l'Insee…") +
        '</p>';
      return;
    }
    c.innerHTML =
      '<div class="i-tete"><b class="i-gros">' +
      pc(D.an) +
      '</b><span>en un an, en ' +
      b.fml(D.fin) +
      '</span></div><p class="d-dit">' +
      comparer() +
      ' Ce que tu achètes, ' +
      P(D.parMois, {rond: 1}) +
      ' par mois en moyenne sur un an, aurait coûté ' +
      P(D.avant, {rond: 1}) +
      ' un an plus tôt : <b class="' +
      (D.cout > 0 ? 'd-plus' : 'd-moins') +
      '">' +
      (D.cout > 0 ? '+' : '−') +
      P(Math.abs(D.cout)) +
      ' par mois</b>.</p>' +
      depuis() +
      courbe() +
      listePostes() +
      listePrix() +
      '<p class="n-note i-source">Couvre ' +
      Math.round(D.couv * 100) +
      " % de tes dépenses. Les virements, les espèces, les achats en ligne et ce qui reste à identifier n'ont pas de prix officiel. Source : Insee, indices des prix, base 2025 (France publiée le " +
      b.fj(D.X.zones.FE.maj) +
      ', Guadeloupe le ' +
      b.fj(D.X.zones.D971.maj) +
      '), relus par ton robot le ' +
      b.fj(D.X.lu_le.slice(0, 10)) +
      '.</p>';
  }
  function fichePoste(cat) {
    // de quoi est faite la hausse de ce poste : chaque région, chaque prix exact, et la série officielle
    const p = D.postes.find((x) => x.cat === cat);
    if (!p) return;
    const b = B(),
      m = D.fin,
      a = D.unAn(m),
      vus = [];
    p.L.slice()
      .sort((x, y) => y.v - x.v)
      .forEach((q) => {
        const k = q.abo ? 'a' + q.abo.k : q.ind.zone + q.ind.id + q.zone,
          g = vus.find((x) => x.cle === k);
        if (g) {
          g.v += q.v;
          g.v0 += q.v0;
        } else vus.push(Object.assign({cle: k}, q));
      });
    const lignes = vus.map((q) =>
      q.abo
        ? NEO.ligne(e(q.abo.nom), pc(q.h), {
            sous: 'Ton prix exact : ' + P(q.exact) + (Math.abs(q.h) < 0.0005 ? ", le même qu'un an plus tôt" : ''),
            dsous: P(q.v, {rond: 1}) + ' en un an'
          })
        : NEO.ligne(e(q.ind.nom), pc(q.h), {
            sous: 'Achats ' + ou(q.zone) + (q.ind.zone !== q.zone ? ', prix national' : ''),
            dsous: P(q.v, {rond: 1}) + ' en un an'
          })
    );
    const series = [];
    vus.forEach((q) => {
      if (q.ind && !series.some((s) => s.id === q.ind.id)) series.push(q.ind);
    });
    const suivis = NEO.M.months,
      courbes = series.map((s, k) => {
        const L = suivis.filter((x) => s.v(x));
        return (
          '<h3>' +
          e(s.nom) +
          ', ' +
          (s.zone === 'FE' ? 'France' : 'Guadeloupe') +
          '</h3>' +
          trace('serie' + k, {
            titre: (i) => b.fml(L[i]),
            lignes: [['indice', '#3dacff', L.map(s.v), true]],
            fmt: (v) => v.toFixed(2).replace('.', ','),
            repere: (v) => String(Math.round(v * 10) / 10).replace('.', ','),
            axe: (i) => (L[i].endsWith('-01') ? L[i].slice(0, 4) : ''),
            aria: 'Indice des prix ' + s.nom + ', mois par mois'
          }) +
          '<p class="n-note">100, c\'est le prix moyen de 2025. <a class="n-lien" target="_blank" rel="noopener" href="https://www.insee.fr/fr/statistiques/serie/' +
          e(s.id) +
          '">Voir cette série sur insee.fr</a></p>'
        );
      });
    NEO.feuille({
      id: 'i-' + cat,
      titre: 'Les prix : ' + e(F.nomCourt(cat)),
      html:
        '<p class="n-phrase">Entre ' +
        b.fml(a) +
        ' et ' +
        b.fml(m) +
        ', les prix de ce poste ont ' +
        (Math.abs(p.h) < 0.0005
          ? 'à peine bougé.'
          : (p.h > 0 ? 'augmenté' : 'baissé') +
            ' de <b>' +
            pc(p.h).slice(1) +
            '</b>. Pour toi, ' +
            (p.eur >= 0 ? '<b>' + P(p.eur) + ' de plus</b>' : '<b>' + P(-p.eur) + ' de moins</b>') +
            ' par mois.') +
        '</p>' +
        lignes.join('') +
        courbes.join('') +
        '<button type="button" class="d-bt" data-act="i-ops" data-k="' +
        e(cat) +
        '">Mes opérations dans ce poste</button>'
    });
  }
  function rendre(n) {
    if (!el || !el.isConnected || el !== n) {
      el = n;
      el.innerHTML =
        '<div class="n-carte i-carte"><header><h2>Ton inflation à toi</h2><p class="n-note">Les prix officiels, pesés par ce que toi tu achètes.</p></header><div id="i-corps"></div></div>';
    }
    dessiner();
  }
  Object.assign(NEO.ACTES, {
    'i-poste': (b) => fichePoste(b.dataset.k),
    'i-plus': () => {
      S.deplie = !S.deplie;
      dessiner();
    },
    'i-ops': (b) =>
      NEO.feuilleOps(
        NEO.base(NEO.M).L.filter((x) => x.cat === b.dataset.k),
        F.nomCourt(b.dataset.k)
      )
  });
  NEO.module('explorer', {
    id: 'inflation',
    ordre: 36,
    rendre,
    cadran: {
      nom: 'Ton inflation à toi',
      signe: '<path d="M4 16.500l5-5 3.500 3L20 7M20 7h-5M20 7v5"/>',
      lire() {
        const R = calculer(NEO.capteur('prix', arrives));
        return R ? [pc(R.an), 'sur tes prix, en un an'] : null;
      }
    }
  });
  NEO.inflation = {
    calculer,
    relever,
    INDICES,
    get D() {
      return D;
    }
  };
})();
