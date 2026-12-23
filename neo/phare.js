'use strict';
/* Le mode phare : ta page posée sur un bureau, qui vit toute seule.
   Le ciel est celui de chez toi à cette minute. La mer, c'est ton compte : plus il est tendu, plus elle bouge.
   Chaque bateau est un paiement qui approche, un jour vaut vingt et un mètres ; ta paye est un trois-mâts d'or.
   Le feu du phare dit où tu en es, et chaque passage de sa lumière apporte une nouvelle.
   Aucun chiffre n'est calculé ici : ils viennent de l'accueil (HORIZON.mots), du point du jour et des fiches. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  if (!NEO || !window.RADE || !window.ASTRES || !window.MER || !window.HORIZON) return;
  const {max, min, abs, round, floor, exp, cos, sin, hypot, PI} = Math;
  const borne = (v, a, z) => min(z, max(a, v)),
    lisse = (a, b, x) => {
      const t = borne((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    };
  const RADE = window.RADE,
    VUE = 31,
    AVANCE = 45,
    RYTHME = 9000,
    VEILLE = 5 * 6e4;

  const P = {
    on: false,
    el: null,
    R: null,
    V: null,
    L: 0,
    H: 0,
    d: 1,
    jour: 0,
    but: 0,
    F: [],
    k: 0,
    N: [],
    raf: 0,
    der: 0,
    bouge: 0,
    passe: 0,
    angle: 2.6,
    auto: false,
    voulu: false
  };
  const FEUX = {
    rouge: {nom: 'rouge', c: [1, 0.27, 0.17], quoi: 'tu passes sous zéro à ton rythme'},
    orange: {nom: 'orange', c: [1, 0.62, 0.22], quoi: 'ça passe, mais de justesse'},
    blanc: {nom: 'blanc', c: [1, 0.95, 0.8], quoi: 'ça passe avec un peu de marge'},
    vert: {nom: 'vert', c: [0.36, 1, 0.62], quoi: 'tu as un matelas'}
  };
  const feuDe = (x) => FEUX[x >= 0.56 ? 'rouge' : x >= 0.345 ? 'orange' : x >= 0.14 ? 'blanc' : 'vert'];
  const force = (i) => (NEO.son ? NEO.son.force(i) : 0.3);
  const ICO = {
    phare:
      '<path d="M9.500 21l1-12h3l1 12zM9 9h6M10 9V6h4v3M9.500 6L12 3.500 14.500 6M10.100 14h3.800M3 7l4 .8M3 11l4-1M21 7l-4 .8M21 11l-4-1M6 21h12"/>',
    plein: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    reduire: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
    aide: '<path d="M9.200 9.200a2.900 2.900 0 115 2c-1 .9-2.200 1.400-2.200 2.900M12 17.500v.1"/><circle cx="12" cy="12" r="9"/>'
  };
  const prochain = () => NEO.T.auj + round(P.jour);

  /* ---------- la flotte : tes paiements qui viennent ---------- */
  const hexa = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
  function genreDe(o) {
    const v = abs(o.montant),
      t = NEO.plat(String(o.label) + ' ' + o.cat);
    if (o.type === 'paye' || o.montant < 0) return 'galion';
    if (o.type === 'dette') return 'remorqueur';
    if (/ (croisi\w*|voyage|vacances|avion) /.test(' ' + t + ' ')) return 'paquebot';
    return v < 15 ? 'barque' : v < 40 ? 'voilier' : 'cargo';
  }
  const HAUT = {barque: 7, voilier: 23.5, cargo: 18, paquebot: 26, remorqueur: 14, galion: 39},
    LARGE = {barque: 0.5, voilier: 0.7, cargo: 1.2, paquebot: 1.6, remorqueur: 0.7, galion: 1.2},
    DEMI = {barque: 5, voilier: 9, cargo: 26, paquebot: 37, remorqueur: 10, galion: 26};
  function flotte() {
    const T = NEO.T,
      F = [];
    for (let i = T.auj; i <= min(T.N - 1, T.auj + VUE + AVANCE); i++)
      (T.obl[i] || []).forEach((o) => {
        const g = genreDe(o),
          nom =
            g === 'galion'
              ? 'Ta paye'
              : NEO.choseCourte(o.label)[0]
                  .replace(/^Premier prélèvement /, '')
                  .replace(/^./, (c) => c.toUpperCase());
        F.push({
          o,
          i,
          genre: g,
          nom,
          v: abs(o.montant),
          n: borne(round(abs(o.montant) / 10), 1, 90),
          teinte: g === 'galion' ? [1, 0.79, 0.36] : hexa(window.HORIZON.TEINTE[B().groupOf(o.cat).nom] || window.HORIZON.TEINTE.Autres),
          eclat: 0,
          vie: 0,
          sel: 0,
          lu: -1e9
        });
      });
    // chacun prend la place la plus libre : mêmes paiements, même rade
    F.forEach((b, n) => {
      let mieux = -1;
      b.g = (n * 0.618) % 1;
      for (let c = 0; c <= 28; c++) {
        const x = c / 28;
        let d = 0.55 + 0.04 * sin(n * 7 + c);
        F.slice(0, n).forEach((a) => {
          const dj = abs(a.i - b.i);
          if (dj < 15) d = min(d, abs(a.sx - x) / (0.5 * (LARGE[a.genre] + LARGE[b.genre])) + dj * 0.012);
        });
        if (n === 0) d = 1 - abs(x - 0.44);
        if (d > mieux + 1e-9) {
          mieux = d;
          b.sx = x;
        }
      }
      b.cap = -0.62 + 0.42 * sin(n * 2.1 + 0.4);
    });
    return F;
  }

  /* ---------- ce qu'il annonce ---------- */
  const net = (s) =>
    String(s || '')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ');
  function nouvelles() {
    const M = NEO.M,
      T = NEO.T,
      b = B(),
      L = [],
      dire = (cle, titre, t, voir, i) => L.push({cle, titre, t, voir, i});
    const x = force(T.auj),
      f = feuDe(x);
    dire('feu', 'Le feu est ' + f.nom, NEO.son ? NEO.son.phraseMer(T.auj) : '', () => NEO.preuve('ici'));
    const TITRES = {
      hier: 'Dernières dépenses',
      sortie: 'La prochaine grosse sortie',
      alerte: 'Ce que je surveille',
      paye: 'Ta paye',
      piste: 'À aller chercher',
      cap: 'Le cap'
    };
    (NEO.point ? NEO.point.composer(M, T) : []).forEach((p) => {
      if (TITRES[p.cle])
        dire(
          p.cle,
          TITRES[p.cle],
          p.t.replace(/ Bonne (soirée|journée)\.$/, ''),
          p.voir,
          p.cle === 'sortie' || p.cle === 'paye' ? p.j : null
        );
    });
    const S = M.stat[M.cur],
      H = NEO.habituel ? NEO.habituel(M, M.cur, (m) => M.stat[m].dep) : null;
    if (S && H && M.jourVu)
      dire(
        'mois',
        'Ce mois-ci',
        b.eur0(S.dep) + ' dépensés au ' + b.fj(M.connuLe) + ". Un mois entier d'habitude : " + b.eur0(H) + '.',
        () => NEO.demander("combien j'ai dépensé ce mois-ci")
      );
    const an = T.idx(b.addDays(M.today, -365));
    if (an > 0) {
      const E = T.etat(an);
      dire(
        'an',
        'Il y a un an',
        'Le ' +
          b.fj(E.date) +
          ' ' +
          E.date.slice(0, 4) +
          ', tu avais ' +
          b.eur(E.solde) +
          ' sur ton compte. ' +
          (M.vieux ? 'Le ' + b.fj(M.vuLe) + ', ' : 'Ce soir, ') +
          b.eur(M.solde) +
          '.',
        () => NEO.demander("combien j'avais le " + b.fj(E.date) + ' ' + E.date.slice(0, 4))
      );
    }
    if (M.dettes && M.dettes.reste > 0) {
      const der = [].concat
        .apply(
          [],
          M.dettes.list.map((d) => d.prochaines || [])
        )
        .map((e) => String(e.date).slice(0, 10))
        .sort()
        .pop();
      dire(
        'dettes',
        'Tes dettes',
        'Il te reste ' + b.eur(M.dettes.reste) + ' à rendre' + (der ? ", et c'est fini le " + b.fj(der) + ' ' + der.slice(0, 4) : '') + '.',
        () => NEO.demander('combien je dois')
      );
    }
    const FI = window.FIL && window.FIL.liste(M)[0];
    if (FI)
      dire(
        'fil',
        'Dans les nouvelles',
        net(FI.titre) + '.',
        () => NEO.ACTES['fi-ouvrir'] && NEO.ACTES['fi-ouvrir']({dataset: {id: FI.id}})
      );
    const S2 = window.ASTRES.leverCoucher(Date.now(), RADE.LIEU.lat, RADE.LIEU.lon, 4 * 36e5),
      lu = window.ASTRES.lune(Date.now(), RADE.LIEU.lat, RADE.LIEU.lon);
    if (S2) {
      const h = (t) => heure(t).replace(':', ' h '),
        n = Date.now();
      dire(
        'ciel',
        'Le ciel',
        (n < S2.coucher ? 'Le soleil se couche à ' + h(S2.coucher) : "Le soleil s'est couché à " + h(S2.coucher)) +
          '. Lune : ' +
          window.ASTRES.nomPhase(lu.phase).toLowerCase() +
          ', éclairée à ' +
          round(lu.eclat * 100) +
          ' %.',
        null
      );
    }
    return L.filter((q) => q.t);
  }
  const heure = (t) =>
    new Intl.DateTimeFormat('fr-FR', {timeZone: B().TZ, hour: '2-digit', minute: '2-digit', hour12: false}).format(new Date(t));

  /* ---------- l'écran ---------- */
  const bt = (a, nom, ic, plus) =>
    '<button type="button" class="n-rond" data-fa="' +
    a +
    '" aria-label="' +
    nom +
    '"' +
    (plus || '') +
    '>' +
    NEO.svg(ic, 21) +
    '</button>';
  const peutPlein = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen),
    enPlein = () => !!(document.fullscreenElement || document.webkitFullscreenElement),
    ordi = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
  const PAGE = () =>
    '<div class="fa" id="fa"><div class="fa-mer" id="fa-mer" role="slider" tabindex="0" aria-label="Avancer dans les jours" aria-valuemin="0" aria-valuemax="' +
    AVANCE +
    '"><canvas></canvas></div><div class="fa-noms" id="fa-tiges" aria-hidden="true"></div><div class="fa-noms" id="fa-noms"></div>' +
    '<div class="fa-haut"><p class="fa-h" id="fa-h"></p><p class="fa-d" id="fa-d"></p><p class="fa-t" id="fa-t"></p></div>' +
    '<div class="fa-cmd">' +
    (NEO.son ? NEO.son.bouton('fa-son') : '') +
    (peutPlein() ? bt('plein', 'Plein écran', ICO.plein) : '') +
    bt('oeil', 'Cacher les montants', NEO.IC.oeil) +
    bt('aide', 'Ce que tu vois', ICO.aide, ' aria-expanded="false"') +
    bt('sortir', 'Quitter le mode phare', NEO.IC.croix) +
    '</div>' +
    '<div class="fa-bas"><div class="fa-moi"><button type="button" class="fa-ici d-puce" data-fa="auj" hidden>Revenir à aujourd\'hui</button><button type="button" class="fa-chiffre" data-fa="preuve"><span class="fa-e" id="fa-e"></span><b class="fa-g" id="fa-g"></b><span class="fa-s" id="fa-s"></span></button><canvas class="fa-jours" id="fa-jours" aria-hidden="true"></canvas></div>' +
    '<div class="fa-dit"><button type="button" class="fa-n" id="fa-n" data-fa="voir"><small></small><span></span></button><button type="button" class="n-rond" data-fa="suiv" aria-label="Nouvelle suivante">' +
    NEO.svg(NEO.IC.suite, 20) +
    '</button></div></div>' +
    '<div class="fa-aide" id="fa-aide" hidden></div></div>';
  function aide() {
    const f = feuDe(force(prochain())),
      li = (c, t, s) => '<li>' + c + '<div><b>' + t + '</b><span>' + s + '</span></div></li>',
      lampe = (k) => '<i class="fa-lampe" style="background:rgb(' + FEUX[k].c.map((v) => round(v * 255)).join() + ')"></i>';
    return (
      '<h3 tabindex="-1">Ce que tu vois</h3><p>Le ciel est celui de chez toi, à cette minute. La mer, c\'est ton compte : plus il est tendu, plus elle bouge.</p><h4>Le feu du phare</h4><ul>' +
      Object.keys(FEUX)
        .map((k) =>
          li(lampe(k), 'Feu ' + k + (f === FEUX[k] ? ', en ce moment' : ''), FEUX[k].quoi.replace(/^./, (c) => c.toUpperCase()) + '.')
        )
        .join('') +
      '</ul>' +
      '<h4>Les bateaux</h4><p>Chacun est un paiement qui approche. Plus il est près, plus c\'est bientôt.</p><ul class="fa-types">' +
      [
        ["Trois-mâts d'or", 'ta paye'],
        ['Paquebot', 'un voyage'],
        ['Cargo', "un conteneur par dizaine d'euros"],
        ['Remorqueur', 'une dette à rendre'],
        ['Voilier', 'de 15 à 40 €'],
        ['Barque', 'moins de 15 €']
      ]
        .map((t) => '<li><b>' + t[0] + '</b><span>' + t[1] + '</span></li>')
        .join('') +
      "</ul><p>Glisse sur la mer, ou prends les flèches : les jours avancent et les bateaux arrivent.</p><h4>La ligne sous ton chiffre</h4><p>Ton compte sur 45 jours, en rouge sous zéro. En trait plein, tu tiens le rythme de ce mois, puis tes enveloppes. En pointillés, tu dépenses comme d'habitude. Les points sont tes paiements.</p>" +
      (ordi()
        ? '<button type="button" class="co-regle" role="switch" id="fa-veille" data-fa="veille" aria-checked="' +
          !!NEO.ls('phare-veille') +
          '"><span><b>S\'allumer tout seul</b><small>Après 5 minutes sans bouger, sur cet ordinateur. Un clic, et tu reviens où tu étais.</small></span><i></i></button>'
        : '') +
      '<p class="fa-fin">' +
      (navigator.wakeLock
        ? "L'écran reste allumé tant que ce mode est ouvert."
        : "Ton appareil peut éteindre l'écran tout seul : c'est lui qui décide.") +
      '</p><button type="button" class="d-bt" data-fa="aide">Fermer</button>'
    );
  }

  /* ---------- les noms posés sur les bateaux ---------- */
  function etiquettes() {
    const z = $('fa-noms');
    if (!z) return;
    const b = B();
    z.innerHTML = P.F.map(
      (f, k) =>
        '<div class="fa-nom' +
        (f.genre === 'galion' ? ' or' : '') +
        '" data-k="' +
        k +
        '" style="--c:rgb(' +
        f.teinte.map((v) => round(v * 255)).join() +
        ')"><button type="button" data-fa="bateau" data-k="' +
        k +
        '"><span>' +
        b.esc(f.nom) +
        '</span><b>' +
        NEO.prix(f.v, {rond: f.v === round(f.v)}) +
        '</b><em></em></button></div>'
    ).join('');
    $('fa-tiges').innerHTML = P.F.map(() => '<i></i>').join('');
    P.F.forEach((f, k) => {
      f.el = z.children[k];
      f.bt = f.el.querySelector('button');
      f.em = f.el.querySelector('em');
      f.tige = $('fa-tiges').children[k];
      f.vu = false;
      f.dit = null;
      f.l = f.h = 0;
      f.y = null;
    });
  }
  const quand = (j) => (j === 0 ? "aujourd'hui" : j === 1 ? 'demain' : 'dans ' + j + ' jours');
  function poser() {
    // qui se montre, où, et sans se couvrir
    const V = P.V,
      L = P.L,
      H = P.H,
      i0 = NEO.T.auj + P.jour,
      etroit = L < 700,
      bas = H < 480,
      lim = etroit ? 4 : bas ? 5 : 12,
      phX = (V.phare.sx - (V.haut ? 0.075 : bas ? 0.05 : 0.055)) * L,
      ciel = bas ? 58 : (V.haut ? 0.27 : 0.295) * H;
    const tete = P.el.querySelector('.fa-haut'),
      z = P.el.getBoundingClientRect();
    const vus = P.F.filter((f) => {
      const p = RADE.placer(V, f.sx, f.j),
        h = RADE.projeter(V, p.x, HAUT[f.genre], p.z, L, H),
        e = RADE.projeter(V, p.x, 0, p.z, L, H);
      f.x = p.x;
      f.z = p.z;
      f.px = h.x;
      f.py = h.y;
      f.pe = e.y;
      f.pk = e.k;
      return f.vie > 0.35 && f.j > -0.6;
    });
    const rang = vus
        .slice()
        .sort(
          (a, b) =>
            (b.genre === 'galion') - (a.genre === 'galion') ||
            (b.sel || 0) - (a.sel || 0) ||
            (b.v >= 15) - (a.v >= 15) ||
            b.v / (6 + max(0, b.j)) - a.v / (6 + max(0, a.j))
        ),
      mur = (e, d) => {
        const q = e.getBoundingClientRect();
        return {x: q.left - z.left - 8, y: q.top - z.top - d, l: q.width + 16, h: q.height + 6 + d, mur: true};
      },
      mis = [mur(tete, 0), mur(P.el.querySelector('.fa-moi'), 6)];
    let nb = 0;
    P.F.forEach((f) => {
      f.la = false;
    });
    rang.forEach((f) => {
      if (nb >= lim) return;
      const j = max(0, f.i - round(i0)),
        t = quand(j);
      if (f.dit !== t) {
        f.dit = t;
        f.em.textContent = t;
        f.bt.setAttribute('aria-label', f.nom + ', ' + (NEO.pref.discret ? 'montant caché' : B().eur(f.v)) + ', ' + t);
        f.l = 0;
      }
      if (!f.l) {
        f.l = f.bt.offsetWidth;
        f.h = f.bt.offsetHeight;
      }
      let bon = null;
      [0.5, 0.2, 0.8, 0.07, 0.93].forEach((part, k) => {
        const x = borne(f.px - f.l * part, 10, min(L - 10, phX) - f.l);
        let y = f.py - 13 - f.h,
          tour = 0,
          gene;
        if (x < 4 || f.px < x || f.px > x + f.l) return;
        do {
          gene = mis.find((m) => x < m.x + m.l + 7 && x + f.l + 7 > m.x && y < m.y + m.h + 6 && y + f.h + 6 > m.y);
          if (gene && gene.mur) break;
          if (gene) y = gene.y - f.h - 6;
        } while (gene && ++tour < 12);
        if (!gene && y >= ciel && (!bon || y - k * 9 > bon.y - bon.k * 9)) bon = {x, y, k};
      });
      if (!bon) return;
      f.la = true;
      nb++;
      mis.push({x: bon.x, y: bon.y, l: f.l, h: f.h});
      f.tx = bon.x;
      f.ty = bon.y;
    });
  }
  function placerNoms(dt, E) {
    const doux = NEO.reduit ? 1 : 1 - exp(-dt / 0.16),
      nuit = E.feu > 0.3;
    P.F.forEach((f) => {
      if (!f.el) return;
      const la = !!f.la && f.vie > 0.35;
      if (la !== f.vu) {
        f.vu = la;
        f.el.classList.toggle('la', la);
        f.bt.tabIndex = la ? 0 : -1;
        f.tige.className = la ? 'la' : '';
        if (la) f.y = null;
      }
      if (!la) return;
      if (f.y == null) {
        f.xx = f.tx;
        f.y = f.ty;
      }
      f.xx += (f.tx - f.xx) * doux;
      f.y += (f.ty - f.y) * doux;
      f.el.style.transform = 'translate3d(' + round(f.xx) + 'px,' + round(f.y) + 'px,0)';
      const lg = max(0, f.py - f.y - f.h - 1);
      const lum = NEO.reduit || !nuit ? 1 : max(0.6, min(1, exp(-(P.t - f.lu) / 5200))),
        o = (f.sel ? 1 : lum) * lisse(0.35, 0.9, f.vie);
      if (abs(o - (f.op || 0)) > 0.015) {
        f.op = o;
        f.el.style.opacity = o.toFixed(2);
      }
      f.tige.style.cssText =
        'opacity:' +
        o.toFixed(2) +
        ';height:' +
        round(lg) +
        'px;transform:translate3d(' +
        round(borne(f.px, f.xx + 12, f.xx + f.l - 12)) +
        'px,' +
        round(f.y + f.h) +
        'px,0)';
    });
  }

  /* ---------- la règle des jours : ton solde, du premier au dernier ---------- */
  function regle() {
    const c = $('fa-jours');
    if (!c || !c.clientWidth) return;
    const T = NEO.T,
      L = c.clientWidth,
      H = c.clientHeight,
      d = min(3, window.devicePixelRatio || 1),
      n = AVANCE;
    if (c.width !== round(L * d)) {
      c.width = round(L * d);
      c.height = round(H * d);
    }
    const g = c.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, L, H);
    let hi = 60,
      lo = 0;
    for (let k = 0; k <= n; k++) {
      hi = max(hi, T.A[T.auj + k]);
      lo = min(lo, T.Bas[T.auj + k]);
    }
    const X = (k) => 7 + (k / n) * (L - 14),
      Y = (v) => 9 + ((hi - v) / (hi - lo)) * (H - 25),
      z = Y(0),
      trait = (S, w, coul, tirets) => {
        g.beginPath();
        for (let k = 0; k <= n; k++) {
          const x = X(k),
            y = Y(S[T.auj + k]);
          if (!k) g.moveTo(x, y);
          else {
            g.lineTo(x, Y(S[T.auj + k - 1]));
            g.lineTo(x, y);
          }
        }
        g.lineWidth = w;
        g.setLineDash(tirets || []);
        g.lineJoin = 'round';
        g.strokeStyle = coul;
        g.stroke();
        g.setLineDash([]);
      };
    const q = g.createLinearGradient(0, 0, 0, H),
      k0 = borne(z / H, 0.01, 0.98);
    q.addColorStop(0, '#fff');
    q.addColorStop(k0, '#fff');
    q.addColorStop(min(0.99, k0 + 0.01), '#ff9d8c');
    q.addColorStop(1, '#ff9d8c');
    g.fillStyle = 'rgba(255,255,255,.30)';
    g.fillRect(7, z, L - 14, 1);
    g.globalAlpha = 0.72;
    trait(T.Bas, 1.7, q, [3, 4]);
    g.globalAlpha = 1;
    trait(T.A, 2.4, q);
    P.F.forEach((f) => {
      const k = f.i - T.auj;
      if (k > n) return;
      g.fillStyle = 'rgb(' + f.teinte.map((v) => round(v * 255)).join() + ')';
      g.beginPath();
      g.arc(X(k), H - 7, f.genre === 'galion' ? 4.4 : f.v >= 40 ? 3.4 : 2.2, 0, 2 * PI);
      g.fill();
    });
    const x = X(P.jour);
    g.fillStyle = '#fff';
    g.fillRect(x - 1, 2, 2, H - 4);
    g.beginPath();
    g.arc(x, Y(T.A[prochain()]), 5.5, 0, 2 * PI);
    g.fill();
    c._X = X;
  }

  /* ---------- les mots ---------- */
  function mots() {
    const i = prochain(),
      m = window.HORIZON.mots(i),
      auj = m.auj,
      g = $('fa-g'),
      t = m.fmt(m.v);
    $('fa-e').textContent = auj ? m.etiq : m.etiq.replace(/ \d{4}$/, '') + ', ' + quand(i - NEO.T.auj);
    if (P.el.classList.contains('voyage') === auj) {
      P.el.classList.toggle('voyage', !auj);
      P.sale = true;
    }
    if (g._t !== t) {
      g._t = t;
      g.innerHTML = '<span class="n-m">' + NEO.typo(t) + '</span>';
    }
    g.classList.toggle('n-neg', m.neg);
    $('fa-s').innerHTML = auj ? m.sous : 'sur ton compte ' + m.sous + ', ou ' + m.s2.replace(/ · tu auras .*$/, '');
    P.el.querySelector('.fa-ici').hidden = auj;
    const s = $('fa-mer');
    s.setAttribute('aria-valuenow', i - NEO.T.auj);
    s.setAttribute('aria-valuetext', (auj ? "Aujourd'hui" : m.etiq) + ' : ' + (NEO.pref.discret ? 'montant caché' : t) + ' ' + net(m.sous));
    regle();
  }
  let dite = '';
  function horloge() {
    const b = B(),
      n = Date.now(),
      h = heure(n);
    if (h === dite) return;
    dite = h;
    $('fa-h').innerHTML = h.replace(':', '<i>:</i>');
    $('fa-d').textContent = b.fjj(NEO.M.today);
    const m = window.HORIZON.S.meteo;
    $('fa-t').textContent = m
      ? round(m.t) + ' °C, ' + window.HORIZON.motMeteo(m.code, P.E && P.E.nuit > 0.5) + (m.kmh >= 5 ? ', vent ' + m.kmh + ' km/h' : '')
      : '';
    const u = round(n / 6e4),
      D = P.el.querySelector('.fa-haut'),
      Z = P.el.querySelector('.fa-bas'),
      dx = round(7 * sin(u * 0.7)),
      dy = round(5 * cos(u * 0.9));
    [D, Z].forEach((e) => {
      e.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }); // jamais la même place deux minutes de suite : l'écran ne se marque pas
    const j = new Intl.DateTimeFormat('fr-CA', {timeZone: b.TZ}).format(new Date(n));
    if (j !== NEO.M.today) b.refresh();
  }
  function annoncer(k, force0) {
    if (!P.N.length) return;
    P.k = ((k % P.N.length) + P.N.length) % P.N.length;
    const q = P.N[P.k],
      e = $('fa-n');
    if (!e) return;
    P.passe = P.t || performance.now();
    const ecrire = () => {
      if (!e.isConnected) return;
      e.querySelector('small').textContent = q.titre;
      e.querySelector('span').innerHTML = NEO.texte(q.t);
      e.disabled = !q.voir;
      e.classList.remove('part');
    };
    P.F.forEach((f) => {
      f.sel =
        q.i != null &&
        f.i === q.i &&
        (q.cle === 'paye'
          ? f.genre === 'galion'
          : f.genre !== 'galion' &&
            f.v ===
              max.apply(
                null,
                P.F.filter((x) => x.i === q.i && x.genre !== 'galion').map((x) => x.v)
              ))
          ? 1
          : 0;
    });
    if (NEO.reduit || force0) ecrire();
    else {
      e.classList.add('part');
      clearTimeout(P.ecrit);
      P.ecrit = setTimeout(ecrire, 260);
    }
    P.sale = true;
  }

  /* ---------- la boucle ---------- */
  function lumiere() {
    const S = window.HORIZON.S.meteo;
    P.E = Object.assign(P.E || {}, RADE.lumiere(Date.now(), S ? {nuages: S.nuages, pluie: S.pluie, vent: 0.3} : null));
    P.vu = performance.now();
  }
  function mesurer() {
    const c = $('fa-mer');
    if (!c) return;
    const L = c.clientWidth,
      H = c.clientHeight;
    if (!L || !H) return;
    if (L !== P.L || H !== P.H) {
      P.L = L;
      P.H = H;
      P.sale = true;
    }
    P.dm = min(window.devicePixelRatio || 1, 2);
    P.d = min(P.d || P.dm, P.dm);
    P.V = P.R.taille(L, H, P.R.gl ? P.d : P.dm);
    regle();
  }
  function peindre(t, dt) {
    const T = NEO.T,
      E = P.E;
    P.t = t;
    if (abs(P.but - P.jour) > 0.004) {
      P.jour += (P.but - P.jour) * (NEO.reduit || P.tire ? 1 : 1 - exp(-dt / 0.22));
      if (abs(P.but - P.jour) <= 0.004) P.jour = P.but;
      P.sale = true;
    }
    const r = round(P.jour);
    if (r !== P.r) {
      P.r = r;
      mots();
      if (NEO.son) NEO.son.suivre(T.auj + r, true);
    } else if (P.regle !== P.jour) {
      P.regle = P.jour;
      regle();
    }
    const x = force(T.auj + r);
    P.x = P.x == null || NEO.reduit ? x : P.x + (x - P.x) * (1 - exp(-dt / 1.2));
    E.T = (t / 1000) % 3600;
    E.vent = 0.12 + 0.82 * P.x;
    const f = feuDe(x);
    if (!P.teinte || NEO.reduit) P.teinte = f.c.slice();
    f.c.forEach((v, k) => {
      P.teinte[k] += (v - P.teinte[k]) * (1 - exp(-dt / 0.8));
    });
    E.teinte = P.teinte;
    E.feu = max(lisse(0.03, 0.55, E.nuit), 0.75 * lisse(0.35, 0.8, E.orage));
    if (!NEO.reduit) P.angle += (dt * 2 * PI) / (17 - 6 * P.x);
    else P.angle = 0.42;
    E.angle = P.angle;
    const ph = P.V.phare,
      bx = cos(P.angle),
      bz = sin(P.angle);
    P.F.forEach((b) => {
      b.j = b.i - T.auj - P.jour;
      b.vie = lisse(-1.6, -0.3, b.j) * (1 - lisse(VUE - 1.5, VUE + 0.5, b.j));
      if (b.vie < 0.01) return;
      if (P.sale || b.x == null) {
        const p = RADE.placer(P.V, b.sx, b.j);
        b.x = p.x;
        b.z = p.z;
      }
      const dx = b.x - ph.x,
        dz = b.z - ph.z,
        k = abs(dx * bx + dz * bz) / hypot(dx, dz),
        l = lisse(0.9925, 0.9992, k) * E.feu;
      if (l > 0.5) b.lu = t;
      b.eclat = max(l, (b.eclat || 0) * exp(-dt / 0.7));
      b.ech = 1;
    });
    E.flotte = P.F.filter((b) => b.vie > 0.01);
    if (P.sale) {
      P.sale = false;
      poser();
    }
    placerNoms(dt, E);
    if (P.R.dessiner(E) === false) return false;
    // une nouvelle à chaque passage de la lumière devant toi, ou toutes les neuf secondes en plein jour
    const vx = -ph.x,
      vz = -ph.z,
      face = abs(vx * bx + vz * bz) / hypot(vx, vz) > 0.9965;
    if (!NEO.reduit && !P.lit && t - P.passe > (E.feu > 0.4 ? (face ? 5200 : 1e9) : RYTHME)) annoncer(P.k + 1);
    return true;
  }
  function image(t) {
    if (!P.el || !P.el.isConnected) {
      eteindre();
      return;
    }
    P.raf = NEO.raf(image);
    if (document.hidden) {
      P.der = 0;
      return;
    }
    const ecart = t - (P.der || t - 33);
    if (ecart < 29) return;
    P.der = t;
    if (t - (P.vu || 0) > 8000) lumiere();
    if (t - (P.sec || 0) > 900) {
      P.sec = t;
      horloge();
      if (NEO.son) NEO.son.suivre(prochain(), true);
      if (P.but && !P.tire && t - P.bouge > 22000) P.but = 0;
      P.el.classList.toggle(
        'calme',
        t - P.bouge > 3600 && $('fa-aide').hidden && !P.el.querySelector('.fa-cmd').contains(document.activeElement)
      );
      if (t - (P.donnees || (P.donnees = t)) > 6e5) {
        P.donnees = t;
        rafraichir();
      }
    }
    const t0 = performance.now();
    if (peindre(t, min(0.12, ecart / 1000)) === false && P.R.perdue()) return;
    if (!P.R.gl) return;
    P.lent = (P.lent || 16) * 0.92 + max(ecart, performance.now() - t0) * 0.08;
    if (P.lent > 48 && P.d > 0.62 && t - (P.quali || 0) > 1500) {
      P.d = max(0.6, P.d * 0.82);
      P.quali = t;
      P.lent = 30;
      mesurer();
    }
  }
  function rafraichir() {
    if (navigator.onLine === false) return;
    if (B().direct()) B().start();
    if (window.HORIZON.meteo) window.HORIZON.meteo();
  }
  function fixe() {
    if (!P.el || !P.el.isConnected) return;
    lumiere();
    horloge();
    peindre(performance.now(), 1);
    peindre(performance.now(), 1);
  } // sans mouvement : une image par minute, et à chaque geste

  /* ---------- les gestes ---------- */
  function viser(x, y) {
    let m = null;
    P.F.forEach((f) => {
      if (f.vie < 0.4 || f.px == null) return;
      const l = max(24, f.pk * DEMI[f.genre] * 0.92),
        h = max(24, f.pe - f.py);
      if (abs(x - f.px) < l && y > f.pe - h - 12 && y < f.pe + 16 && (!m || f.j < m.j)) m = f;
    });
    return m;
  }
  function detail(f) {
    if (!f) return;
    if (f.genre === 'galion') NEO.demander('ce qui tombe après la paye');
    else NEO.ficheEcheance(f.o, f.i);
  }
  function remuer() {
    P.bouge = performance.now();
    if (P.el) P.el.classList.remove('calme');
  }
  function avancer(j) {
    P.but = borne(round(j), 0, AVANCE);
    remuer();
    const i = $('fa-mer');
    if (i) {
      const a = P.el.querySelector('.fa-invite');
      if (a) a.remove();
    }
    if (NEO.reduit) {
      P.jour = P.but;
      P.sale = true;
      fixe();
    }
  }
  function gestes(el) {
    const z = $('fa-mer');
    let x0 = 0,
      y0 = 0,
      j0 = 0,
      t0 = 0,
      id = null,
      bouge = false;
    z.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || id != null) return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      j0 = P.jour;
      t0 = performance.now();
      bouge = false;
      remuer();
    });
    z.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) {
        if (e.pointerType === 'mouse') z.style.cursor = viser(e.clientX, e.clientY) ? 'pointer' : '';
        return;
      }
      const dx = e.clientX - x0;
      if (!bouge && abs(dx) > 7) {
        bouge = true;
        P.tire = true;
        try {
          z.setPointerCapture(id);
        } catch (x) {}
      }
      if (bouge) {
        P.but = borne(j0 - dx / max(20, P.L / 34), 0, AVANCE);
        P.bouge = performance.now();
        if (NEO.reduit) fixe();
      }
    });
    const fin = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      P.tire = false;
      if (bouge) {
        avancer(P.but);
        return;
      }
      if (e.type !== 'pointerup' || performance.now() - t0 > 600 || hypot(e.clientX - x0, e.clientY - y0) > 9) return;
      const f = viser(e.clientX, e.clientY);
      if (f) detail(f);
      else if (P.auto) NEO.fermer();
    };
    z.addEventListener('pointerup', fin);
    z.addEventListener('pointercancel', fin);
    el.addEventListener(
      'wheel',
      (e) => {
        if (e.target.closest('.fa-aide')) return;
        e.preventDefault();
        P.roue = (P.roue || 0) + (abs(e.deltaX) > abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1);
        const n = P.roue > 0 ? floor(P.roue / 60) : -floor(-P.roue / 60);
        if (n) {
          P.roue -= n * 60;
          avancer(P.but + n);
        }
      },
      {passive: false}
    );
    const c = $('fa-jours');
    let tient = false;
    const va = (e) => {
      const r = c.getBoundingClientRect();
      avancer(borne((e.clientX - r.left - 7) / (r.width - 14), 0, 1) * AVANCE);
    };
    c.addEventListener('pointerdown', (e) => {
      tient = true;
      try {
        c.setPointerCapture(e.pointerId);
      } catch (x) {}
      va(e);
    });
    c.addEventListener('pointermove', (e) => {
      if (tient) va(e);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      c.addEventListener(t, () => {
        tient = false;
      })
    );
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && hypot(e.movementX || 0, e.movementY || 0) > 1) remuer();
    });
    el.addEventListener('pointerdown', () => {
      remuer();
      el.classList.remove('clavier');
    });
    const n = $('fa-n');
    ['pointerenter', 'focus'].forEach((t) =>
      n.addEventListener(t, (e) => {
        if (t === 'focus' || e.pointerType === 'mouse') P.lit = true;
      })
    );
    ['pointerleave', 'blur'].forEach((t) =>
      n.addEventListener(t, () => {
        P.lit = false;
        P.passe = performance.now();
      })
    );
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fa]');
      if (!b || !el.contains(b)) return;
      const a = b.dataset.fa;
      remuer();
      FAIRE[a](b);
    });
    el.addEventListener('keydown', (e) => {
      remuer();
      el.classList.add('clavier');
      if (e.key === 'Escape') {
        if (!$('fa-aide').hidden) {
          e.stopPropagation();
          FAIRE.aide();
        }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target.id === 'fa-veille' && /^( |Enter)$/.test(e.key))) return;
      const p = {ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageUp: 7, PageDown: -7}[e.key],
        k = e.key.toLowerCase();
      if (p && $('fa-aide').hidden) {
        e.preventDefault();
        avancer(P.but + p);
      } else if (e.key === 'Home' && $('fa-aide').hidden) {
        e.preventDefault();
        avancer(0);
      } else if (e.key === 'End' && $('fa-aide').hidden) {
        e.preventDefault();
        avancer(AVANCE);
      } else if (k === 'f' && peutPlein()) {
        e.preventDefault();
        FAIRE.plein();
      } else if (k === 's' && NEO.son) {
        e.preventDefault();
        FAIRE.son();
      } else if (k === 'n') {
        e.preventDefault();
        FAIRE.suiv();
      } else if (k === 'o') {
        e.preventDefault();
        FAIRE.oeil();
      } else if (k === '?' || k === 'h') {
        e.preventDefault();
        FAIRE.aide();
      } else if (P.auto && e.key.length === 1 && e.key !== ' ') NEO.fermer();
    });
  }
  const FAIRE = {
    sortir: () => NEO.fermer(),
    auj: () => avancer(0),
    voir: () => {
      const q = P.N[P.k];
      if (q && q.voir) q.voir();
    },
    bateau: (b) => detail(P.F[+b.dataset.k]),
    preuve: () => {
      const i = prochain();
      if (i === NEO.T.auj) NEO.preuve('ici');
      else window.HORIZON.ficheJour(i);
    },
    suiv: () => {
      annoncer(P.k + 1);
      if (NEO.reduit) fixe();
    },
    son: () => NEO.son && NEO.son.basculer(),
    oeil: () => {
      const o = $('n-oeil');
      if (o) o.click();
      boutons();
      regle();
      P.F.forEach((f) => {
        f.dit = null;
      });
      P.sale = true;
    },
    plein: () => {
      P.voulu = true;
      pleinEcran(!enPlein());
    },
    veille: (b) => {
      const v = !NEO.ls('phare-veille');
      NEO.ls('phare-veille', v ? 1 : 0);
      b.setAttribute('aria-checked', String(v));
    },
    aide: () => {
      const a = $('fa-aide'),
        b = P.el.querySelector('[data-fa=aide]'),
        o = a.hidden;
      if (o) a.innerHTML = aide();
      a.hidden = !o;
      b.setAttribute('aria-expanded', String(o));
      (o ? a.querySelector('h3') : b).focus({preventScroll: true});
    }
  };
  function pleinEcran(v) {
    const d = document,
      e = d.documentElement;
    try {
      const r = v
        ? (e.requestFullscreen || e.webkitRequestFullscreen).call(e)
        : enPlein()
          ? (d.exitFullscreen || d.webkitExitFullscreen).call(d)
          : null;
      if (r && r.catch) r.catch(() => {});
    } catch (x) {}
  }
  function boutons() {
    if (!P.el) return;
    const q = (a) => P.el.querySelector('.fa-cmd [data-fa=' + a + ']'),
      o = q('oeil'),
      p = q('plein');
    o.innerHTML = NEO.svg(NEO.pref.discret ? NEO.IC.oeilferme : NEO.IC.oeil, 21);
    o.setAttribute('aria-pressed', String(!!NEO.pref.discret));
    o.setAttribute('aria-label', NEO.pref.discret ? 'Montrer les montants' : 'Cacher les montants');
    if (p) {
      p.innerHTML = NEO.svg(enPlein() ? ICO.reduire : ICO.plein, 21);
      p.setAttribute('aria-label', enPlein() ? 'Quitter le plein écran' : 'Plein écran');
    }
  }
  async function garder() {
    if (!P.on || !navigator.wakeLock || document.hidden) return;
    try {
      P.verrou = await navigator.wakeLock.request('screen');
    } catch (x) {}
  } // l'écran reste allumé

  /* ---------- entrer, suivre, sortir ---------- */
  function brancher(c, retour) {
    P.el = $('fa');
    const cv = P.el.querySelector('canvas');
    P.R = RADE.creer(cv);
    if (!P.R) {
      const n = cv.cloneNode();
      cv.replaceWith(n);
      P.R = RADE.plat(n);
    }
    P.L = 0;
    P.d = 0;
    P.E = null;
    P.r = null;
    P.x = null;
    P.teinte = null;
    P.sale = true;
    P.sec = 0;
    P.der = 0;
    dite = '';
    P.lent = 16;
    lumiere();
    mesurer();
    P.F = flotte();
    P.N = nouvelles();
    if (!retour) {
      P.jour = P.but = 0;
      P.k = 0;
    }
    etiquettes();
    horloge();
    boutons();
    gestes(P.el);
    annoncer(P.k, true);
    remuer();
    garder();
    $('fa-mer').focus({preventScroll: true});
    if (NEO.reduit) {
      fixe();
      clearInterval(P.lente);
      P.lente = setInterval(() => {
        if (!document.hidden) fixe();
      }, 20000);
    } else {
      NEO.caf(P.raf);
      P.raf = NEO.raf(image);
      if (!NEO.ls('phare-vu')) {
        NEO.ls('phare-vu', 1);
        const a = document.createElement('p');
        a.className = 'fa-invite';
        a.textContent = 'Glisse sur la mer : les jours avancent';
        P.el.appendChild(a);
        setTimeout(() => a.remove(), 7000);
      }
    }
  }
  function eteindre() {
    NEO.caf(P.raf);
    P.raf = 0;
    clearInterval(P.lente);
    clearTimeout(P.ecrit);
    if (P.R) {
      P.R.detruire();
      P.R = null;
    }
    P.el = null;
    P.F = [];
  }
  function fermee() {
    P.on = false;
    eteindre();
    if (P.verrou) {
      try {
        P.verrou.release();
      } catch (x) {}
      P.verrou = null;
    }
    if (enPlein() && P.plein) pleinEcran(false);
    P.plein = false;
    P.auto = false;
  }
  function ouvrir(o) {
    o = o || {};
    if (!NEO.M || P.on) return;
    P.on = true;
    P.auto = !!o.auto;
    P.voulu = false;
    P.plein = false;
    if (!o.auto && ordi() && peutPlein() && !enPlein()) {
      P.plein = true;
      pleinEcran(true);
    } // un clic sur ordinateur : tout l'écran
    NEO.feuille({
      id: 'phare',
      titre: 'Mode phare',
      entete: '<h2 class="u-sr">Mode phare</h2>',
      plein: true,
      classe: 'n-phare',
      html: PAGE(),
      apres: brancher,
      fermee
    });
  }
  function suivre(M) {
    // des données fraîches : la flotte et les nouvelles se refont, et ce qui vient d'arriver passe devant
    const L = M.ops || [],
      cle = (o) => o.id || o.date + o.montant + o.libelle,
      avant = P.ops;
    P.ops = {};
    L.forEach((o) => {
      const k = cle(o);
      P.ops[k] = (P.ops[k] || 0) + 1;
    }); // deux paiements jumeaux comptent pour deux
    if (!P.el || !P.el.isConnected) return;
    const vus = {},
      N = avant
        ? L.filter((o) => {
            const k = cle(o);
            vus[k] = (vus[k] || 0) + 1;
            return vus[k] > (avant[k] || 0) && o.date >= B().addDays(M.today, -7);
          })
        : [];
    P.F = flotte();
    P.N = nouvelles();
    N.slice(0, 3)
      .reverse()
      .forEach((o) =>
        P.N.unshift({
          cle: 'neuf',
          titre: "Ça vient d'arriver",
          t:
            (o.montant < 0 ? '' : '+') +
            B().eur(abs(o.montant)) +
            ' : ' +
            (NEO.joli ? NEO.joli(o) : o.libelle) +
            ', le ' +
            B().fj(o.date) +
            '.',
          voir: () => NEO.ficheOperation(o)
        })
      );
    etiquettes();
    P.r = null;
    P.sale = true;
    dite = '';
    horloge();
    annoncer(N.length ? 0 : P.k);
    if (NEO.reduit) fixe();
  }
  NEO.apres.push(suivre);
  addEventListener('resize', () => {
    if (P.el && P.R) {
      mesurer();
      P.F.forEach((f) => {
        f.l = 0;
        f.y = null;
      });
      P.sale = true;
      mots();
      if (NEO.reduit) fixe();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (P.on && !document.hidden) {
      garder();
      P.vu = 0;
      P.sec = 0;
    }
  });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((t) =>
    document.addEventListener(t, () => {
      if (!P.on) return;
      if (enPlein()) {
        P.plein = true;
      } else if (P.plein && !P.voulu) {
        P.plein = false;
        NEO.fermer();
      }
      P.voulu = false;
      boutons();
    })
  ); // Échap quitte tout ; le bouton, seulement le plein écran

  // sur ordinateur, si tu l'as demandé : le phare s'allume quand tu t'éloignes
  let dernier = performance.now();
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'].forEach((t) =>
    addEventListener(
      t,
      () => {
        dernier = performance.now();
      },
      {passive: true, capture: true}
    )
  );
  const oisif = () =>
    !!NEO.ls('phare-veille') &&
    !P.on &&
    !document.hidden &&
    performance.now() - dernier > (window.VEILLE_ESSAI || VEILLE) &&
    $('n-feuille').hidden &&
    $('classique').hidden &&
    !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
  setInterval(() => {
    if (NEO.M && ordi() && oisif()) ouvrir({auto: true});
  }, 5000);

  NEO.ACTES.phare = () => NEO.fermer(() => ouvrir());
  const h = $('n-son');
  if (h)
    h.insertAdjacentHTML(
      'afterend',
      '<button type="button" class="n-rond" id="n-phare" data-act="phare" data-nom="Phare" aria-label="Ouvrir le mode phare">' +
        NEO.svg(ICO.phare, 22) +
        '</button>'
    );
  if (NEO.touches)
    NEO.touches.push({
      k: 'z',
      n: 'Mode phare',
      court: 'Phare',
      d: "L'écran devient une rade : tes paiements arrivent en bateau.",
      f: () => ouvrir(),
      g: 'voir'
    });
  NEO.phare = {ouvrir, etat: P, avancer, nouvelles, flotte, annoncer, genreDe, feuDe, FEUX, suivre, fixe, actif: () => P.on, ICO, oisif};
})();
