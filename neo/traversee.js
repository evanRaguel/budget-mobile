'use strict';
/* La ligne 2034 : tes 8 prochaines années en métro aérien.
   Le viaduc est ton argent : sa hauteur au-dessus de la rue est ton solde, la rue est à zéro, et sous zéro la ligne passe sous terre.
   À chaque station, une décision, et la ligne change de tracé. Le train fantôme est celui de ton agent : les mêmes coups du sort, ses choix à lui.
   Tout ce qui se calcule vient de moteur/traversee.js ; ici, on dessine, on écoute le doigt et on raconte. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    X = () => window.TRAVERSEE,
    $ = (id) => document.getElementById(id),
    {min, max, abs, sin, cos, PI, floor, ceil, round, sqrt, atan2, exp, log} = Math;
  const bor = (v, a, b) => max(a, min(b, v)),
    mix = (a, b, k) => a + (b - a) * k,
    lisse = (a, b, x) => {
      const k = bor((x - a) / (b - a), 0, 1);
      return k * k * (3 - 2 * k);
    },
    suivre = (a, b, dt, v) => b + (a - b) * exp(-dt * v),
    // une petite irrégularité, toujours la même au même endroit
    grain = (n) => {
      const s = sin(n * 127.1 + 311.7) * 43758.5453;
      return s - floor(s);
    },
    P0 = (v, o) => NEO.prix(v, Object.assign({rond: 1}, o)),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    API = () => window.BUDGET_PLUS_API,
    REG = () => (API() && API().REG ? API().REG : null);
  const VITESSE = 1.5, // mois par seconde
    MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const TRACES = {
    lire: '<path d="M7 4.500v15l12.500-7.500z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
    station: '<path d="M5 5l8 7-8 7z" fill="currentColor" stroke="none"/><path d="M18 5v14" stroke-width="2.600"/>',
    train:
      '<path d="M8 3.500h8a3.500 3.500 0 013.500 3.500v7a3 3 0 01-3 3h-9a3 3 0 01-3-3V7A3.500 3.500 0 018 3.500zM4.500 11h15M9 20.500l1.500-3.500M15 20.500L13.500 17"/><circle cx="8.300" cy="14" r=".9"/><circle cx="15.700" cy="14" r=".9"/>'
  };

  /* ---------- l'état ---------- */
  const V = {
    el: null,
    stade: 'port', // port (la gare de départ), mer (en route), bouee (une station), sort (un coup du sort), ile (le terminus)
    P: null,
    C: {},
    r: null,
    A: null,
    ra: null,
    t: 0,
    k: null,
    joue: false,
    T: 0
  };
  const vue0 = () => ({tg: -1.5, lw: log(99), f: 0.02, x0: 0, x1: 390, y0: 90, y1: 700, s: 0.02, yr: 600, e: 0.5, pret: false});

  /* ---------- les routes ---------- */
  function calculer() {
    // ta route et celle de ton agent, avec tes choix d'aujourd'hui
    const P = V.P;
    poserPlaisir(V.C);
    V.r = X().route(P, V.C);
    V.A = X().agent(P, V.C);
    V.ra = X().route(P, V.A);
    V.ev = X().evenements(P, V.r);
    viser(V.r.D, V.ra.D);
  }
  // un plaisir se compte sur l'argent que tu as ce mois-là : il se recalcule si la route d'avant change
  function poserPlaisir(C) {
    const P = V.P,
      x = P.bouees.find((y) => y.id === 'plaisir');
    if (!x) return;
    const c = x.choix.find((y) => y.id === C.plaisir);
    if (!c || !c.part) {
      P.sommes.plaisir = 0;
      return;
    }
    const K = Object.assign({}, C);
    delete K.plaisir;
    P.sommes.plaisir = X().part(P, X().route(P, K), x.i, c.part);
  }
  const suite = (D) => [NEO.M.solde].concat(D);
  function viser(D, G) {
    V.Dc = suite(D);
    if (G) V.Gc = suite(G);
    if (!V.D || V.D.length !== V.Dc.length || NEO.reduit) V.D = V.Dc.slice();
    if (!V.G || V.G.length !== V.Gc.length || NEO.reduit) V.G = V.Gc.slice();
  }
  /* entre deux fins de mois, la voie monte ou descend en douceur, sans jamais dépasser les deux chiffres qui l'encadrent :
     à plat dans les stations, à plat au sommet d'une bosse et au fond d'un creux. Aux fins de mois, le chiffre est exact. */
  const raide = (A, i) => {
    if (i <= 0 || i >= A.length - 1 || gares()[i]) return 0;
    const a = A[i] - A[i - 1],
      b = A[i + 1] - A[i];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  };
  function gares() {
    const P = V.P;
    if (!P.gares) {
      P.gares = [];
      P.bouees.forEach((x) => (P.gares[x.i] = 1));
    }
    return P.gares;
  }
  const lu = (A, t) => {
    if (t <= 0) return A[0];
    const n = A.length - 1;
    if (t >= n) return A[n];
    const a = floor(t),
      k = t - a,
      u = 1 - k;
    return A[a] * u * u * (1 + 2 * k) + A[a + 1] * k * k * (3 - 2 * k) + raide(A, a) * k * u * u - raide(A, a + 1) * k * k * u;
  };
  // la date au temps t : la première étape commence aujourd'hui, les autres le premier du mois
  function an(t) {
    const P = V.P,
      b = B(),
      j = NEO.M.today,
      z = (m) => +m.slice(0, 4) + +m.slice(5) / 12,
      y = (i) => (i <= 0 ? +j.slice(0, 4) + (+j.slice(5, 7) - 1 + +j.slice(8) / b.dim(j.slice(0, 7))) / 12 : z(P.mois[min(P.N, i) - 1])),
      a = floor(max(0, t));
    return y(a) + (y(a + 1) - y(a)) * (max(0, t) - a);
  }
  function moisA(t) {
    const y = an(t) + 1e-6,
      a = floor(y);
    return a + '-' + String(min(12, floor((y - a) * 12) + 1)).padStart(2, '0');
  }
  const dateDit = (t) =>
    t <= 0.02 ? "Aujourd'hui" : t >= V.P.N - 0.01 ? 'Fin ' + V.P.mois[V.P.N - 1].slice(0, 4) : maj(B().fml(moisA(t)));
  const prochaine = () => V.P.bouees.find((x) => V.C[x.id] == null) || null;

  /* ---------- la partie ---------- */
  function garder(fini) {
    const R = REG(),
      P = V.P;
    if (!R || !P) return;
    const G = Object.assign({}, R.get('traversee', {}));
    if (fini) {
      const x = {
        id: P.n + '-' + P.mer + '-' + NEO.M.today + '-' + round(V.r.fin),
        j: NEO.M.today,
        mer: P.mer,
        n: P.n,
        fin: round(V.r.fin),
        agent: round(V.ra.fin),
        sous: V.r.sous
      };
      G.journal = [x].concat((G.journal || []).filter((y) => y.id !== x.id)).slice(0, 12);
      delete G.cours;
    } else G.cours = {n: P.n, mer: P.mer, C: Object.assign({}, V.C), j: NEO.M.today};
    R.set('traversee', G, true);
  }
  function embarquer(n, mer, C) {
    V.P = X().partie(NEO.M, {n, mer});
    V.flotte = null;
    V.C = {};
    // une station qui n'existe plus (la piste est faite, la date est passée) ne reprend pas son ancien choix
    V.P.bouees.some((x) => {
      const c = C && C[x.id];
      if (c == null || !x.choix.some((y) => y.id === c)) return !!C;
      V.C[x.id] = c;
      return false;
    });
    V.D = V.G = null;
    calculer();
    const p = prochaine(),
      av = V.P.bouees.filter((x) => V.C[x.id] != null).pop();
    V.t = C && av ? av.i : 0;
    V.dits = {};
    V.file = [];
    V.ev.forEach((e) => {
      if (e.i < V.t) V.dits[cle(e)] = 1;
    });
    V.vue = null;
    stade('mer');
    if (p && p.i <= V.t + 0.01) arriver(p);
    else reprendre();
  }
  const cle = (e) => e.t + e.i + (e.nom || e.v || '');

  function stade(s) {
    V.stade = s;
    if (!V.el) return;
    V.el.dataset.s = s;
    $('tv-port').hidden = s !== 'port';
    $('tv-quai').hidden = s !== 'bouee' && s !== 'sort' && s !== 'ile';
    $('tv-bas').hidden = s !== 'mer';
    $('tv-haut').hidden = s === 'port';
    if (s !== 'mer') dire(null);
    boutons();
    mesurerPlace();
    // la ligne du temps reste cachée hors du trajet : on la redessine dès qu'elle revient
    if (s === 'mer') tracerFil();
  }
  function voguer(oui) {
    V.joue = !!oui && V.stade === 'mer';
    if (V.joue) V.vue = null;
    boutons();
    reveiller();
  }
  function boutons() {
    const j = $('tv-jouer');
    if (!j) return;
    j.innerHTML = NEO.svg(V.joue ? TRACES.pause : TRACES.lire, 26);
    j.setAttribute('aria-label', V.joue ? 'Arrêter le train' : 'Repartir');
    const p = prochaine();
    $('tv-vite').querySelector('span').textContent = p ? 'Prochaine station' : "Jusqu'au terminus";
    V.el.classList.toggle('loin', V.vue != null);
  }
  // on file jusqu'à la prochaine station
  function filer() {
    const p = prochaine();
    V.vers = p ? p.i : V.P.N;
    if (NEO.reduit) {
      V.t = V.vers;
      V.vers = null;
      if (p) arriver(p);
      else accoster();
      return;
    }
    voguer(true);
  }

  /* ---------- une station ---------- */
  function arriver(x) {
    const P = V.P;
    V.entre = V.dela == null ? [] : V.ev.filter((e) => !e.muet && e.i >= V.dela && e.i < x.i).sort((a, b) => b.poids - a.poids);
    V.dela = x.i;
    V.k = x;
    V.t = x.i;
    V.vers = null;
    V.joue = false;
    V.vue = null;
    if (x.id === 'plaisir') {
      const r = X().route(P, V.C);
      x.choix.forEach((c) => {
        const v = X().part(P, r, x.i, c.part);
        c.somme = v;
        c.prix = v ? B().eur0(v) : 'rien ne change';
      });
      // rien à dépenser : une seule réponse possible
      if (x.choix.every((c) => !c.somme)) x.vide = true;
    }
    if (x.id === 'pause')
      x.choix.forEach((c) => {
        const S = V.r.S;
        c.prix = c.pause ? B().eur0(c.pause * (S.embauche || B().simDefaut(NEO.M).embauche)) + ' de paye en moins' : 'rien ne change';
      });
    V.essai = null;
    stade('bouee');
    quai(x);
    essayer(x.choix.find((c) => c.id === (V.avant && V.avant[x.id])) || x.choix[0]);
    reveiller();
  }
  const FIN = () => 'Fin ' + V.P.mois[V.P.N - 1].slice(0, 4);
  function quai(x) {
    const P = V.P,
      b = B(),
      e = b.esc,
      z = $('tv-quai'),
      no = P.bouees.indexOf(x) + 1;
    z.innerHTML =
      '<div class="tv-lire"><p class="n-etiq">Station ' +
      no +
      ' sur ' +
      P.bouees.length +
      ' · ' +
      e(x.i ? b.fml(x.m) : 'le départ') +
      '</p><h3 id="tv-titre" tabindex="-1">' +
      NEO.texte(x.titre) +
      '</h3><p class="tv-q">' +
      NEO.texte(x.question) +
      '</p><p class="n-note">' +
      NEO.texte(b.min1 ? maj(x.dit) : x.dit) +
      '</p>' +
      (NEO.reduit && V.entre.length
        ? '<p class="n-note tv-entre">En route : ' +
          V.entre
            .slice(0, 3)
            .sort((a, b2) => a.i - b2.i)
            .map((y) => NEO.texte(DIT_EV[y.t](y).titre))
            .join(' ') +
          '</p>'
        : '') +
      '<div class="tv-choix" role="radiogroup" aria-labelledby="tv-titre">' +
      x.choix
        .map(
          (c, i) =>
            '<button type="button" class="tv-c" role="radio" aria-checked="false" data-tv="essai" data-c="' +
            e(c.id) +
            '"><i aria-hidden="true">' +
            (i + 1) +
            '</i><span><b>' +
            NEO.texte(c.nom) +
            '</b><small>' +
            NEO.texte(c.prix || '') +
            '</small></span></button>'
        )
        .join('') +
      '</div></div><div class="tv-pied"><div class="tv-effet" id="tv-effet" aria-live="polite"></div><div class="tv-bts">' +
      (no > 1
        ? '<button type="button" class="n-rond" data-tv="defaire" aria-label="Revenir à la station d\'avant">' +
          NEO.svg(NEO.IC.retour, 20) +
          '</button>'
        : '') +
      '<button type="button" class="d-bt fort" data-tv="valider">Je prends cette voie</button></div></div>';
    if (NEO.mots) NEO.mots.poser(z);
    const h = $('tv-titre');
    if (h) h.focus({preventScroll: true});
    mesurerPlace();
  }
  // tes vrais mois creusent la ligne : sans eux, le point bas est celui de l'espace Futur
  const plat = (P, r) =>
    P.mer !== 'calme' && (r.plat.sous !== r.sous || abs(r.plat.v - r.D[r.bas]) >= 1)
      ? {v: r.plat.v, mois: r.plat.sous ? B().plural(r.plat.sous, 'mois', 'mois') : ''}
      : null;
  // on essaie un choix : la voie prend le tracé qu'elle aurait
  function essayer(c) {
    const x = V.k,
      P = V.P;
    if (!x || !c || V.stade !== 'bouee') return;
    V.essai = c.id;
    const K = Object.assign({}, V.C, {[x.id]: c.id});
    P.espoir = c.id === 'oui' ? x.id : null;
    const av = P.sommes.plaisir;
    if (x.id === 'plaisir') P.sommes.plaisir = c.somme || 0;
    const r = X().route(P, K);
    P.espoir = null;
    P.sommes.plaisir = av;
    viser(r.D);
    $('tv-quai')
      .querySelectorAll('.tv-c')
      .forEach((b) => {
        const on = b.dataset.c === c.id;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on);
        b.tabIndex = on ? 0 : -1;
      });
    const b = B(),
      d = r.fin - V.r.fin,
      q = plat(P, r),
      si = x.cert && x.cert < 0.95 && c.id === 'oui' ? ', si ça marche' : '';
    $('tv-effet').innerHTML =
      '<p><span>' +
      FIN() +
      si +
      '</span><b>' +
      P0(r.fin) +
      '</b>' +
      (abs(d) >= 1 ? '<small>' + P0(d, {signe: 1}) + '</small>' : '') +
      '</p><p' +
      (r.D[r.bas] < 0 ? ' class="neg"' : '') +
      '><span>Au plus bas</span><b>' +
      P0(r.D[r.bas]) +
      '</b><small>' +
      b.fml(P.mois[r.bas]) +
      (r.sous ? '<i>, ' + b.plural(r.sous, 'mois', 'mois') + ' sous zéro</i>' : '') +
      '</small></p>' +
      (q
        ? '<p class="tv-plat"><small>Sans hauts ni bas : ' + P0(q.v) + (q.mois ? '<i>, ' + q.mois + ' sous zéro</i>' : '') + '</small></p>'
        : '');
    reveiller();
  }
  function valider() {
    const x = V.k,
      P = V.P;
    if (!x || V.stade !== 'bouee' || !V.essai) return;
    const c = x.choix.find((y) => y.id === V.essai);
    V.C[x.id] = c.id;
    calculer();
    garder();
    const a = V.A[x.id];
    // le coup se joue : ce qui se passe a été tiré au sort au départ, le même pour les deux trains
    if (x.piste && c.id === 'oui' && x.cert < 0.95) {
      sort(x);
      return;
    }
    V.k = null;
    const ac = x.choix.find((y) => y.id === a);
    V.lui = ac ? (a === c.id ? 'Ton agent fait pareil.' : 'Ton agent, lui, prend « ' + ac.nom + ' ».') : '';
    reprendre();
  }
  function reprendre() {
    stade('mer');
    const p = prochaine();
    if (NEO.reduit) {
      if (p) {
        V.t = p.i;
        arriver(p);
      } else {
        V.t = V.P.N;
        accoster();
      }
      return;
    }
    if (p && p.i <= V.t + 0.01) {
      arriver(p);
      return;
    }
    if (V.lui) {
      dire({ic: TRACES.train, titre: V.lui});
      V.lui = '';
    }
    voguer(true);
  }
  function sort(x) {
    const b = B(),
      g = x.gain,
      z = $('tv-quai'),
      quoi =
        [
          g.mois
            ? NEO.texte(b.r2(g.mois) % 1 ? b.eur(g.mois) : b.eur0(g.mois)) +
              ' de plus par mois' +
              (x.gagne ? " jusqu'en " + b.fml(g.au) : '')
            : '',
          g.unique > 0 ? NEO.texte(b.eur0(g.unique)) + " d'un coup" : ''
        ]
          .filter(Boolean)
          .join(', et ') + (g.unique < 0 ? ', pour ' + NEO.texte(b.eur0(-g.unique)) + ' au départ' : '');
    stade('sort');
    z.innerHTML =
      '<div class="tv-lire tv-sort ' +
      (x.gagne ? 'oui' : 'non') +
      '"><p class="n-etiq">' +
      b.esc(x.titre) +
      '</p><h3 id="tv-titre" tabindex="-1">' +
      (x.gagne ? 'Ça marche.' : 'Pas cette fois.') +
      '</h3><p class="tv-q">' +
      (x.gagne ? maj(quoi) + '.' : 'Tu avais ' + b.chances(x.cert) + '. Le sort a dit non, pour ton agent aussi.') +
      '</p><p class="n-note">' +
      (x.gagne
        ? 'Tu avais ' + b.chances(x.cert) + ". Dans la vraie vie, la piste est dans « Gagner », avec tout ce qu'il faut pour la tenter."
        : "Dans la vraie vie, rien ne te coûte d'essayer : la piste est dans « Gagner ».") +
      '</p></div><div class="tv-pied"><div class="tv-bts"><button type="button" class="d-bt fort" data-tv="repartir">Repartir</button></div></div>';
    const h = $('tv-titre');
    if (h) h.focus({preventScroll: true});
    mesurerPlace();
    reveiller();
  }
  // on revient à une station : les choix d'après s'effacent, les tiens restent proposés
  function retourner(x) {
    const P = V.P,
      q = P.bouees.indexOf(x);
    V.avant = Object.assign({}, V.avant, V.C);
    P.bouees.forEach((y, i) => {
      if (i >= q) delete V.C[y.id];
    });
    V.dits = {};
    calculer();
    V.ev.forEach((e) => {
      if (e.i < x.i) V.dits[cle(e)] = 1;
    });
    stade('mer');
    arriver(x);
  }

  /* ---------- l'arrivée ---------- */
  function accoster() {
    V.t = V.P.N;
    V.joue = false;
    V.vers = null;
    V.vue = null;
    garder(true);
    stade('ile');
    bilan();
    reveiller();
  }
  function vecu() {
    // ce que tu as eu en route, en plus de l'argent
    const P = V.P,
      b = B(),
      L = [],
      r = V.r,
      S0 = b.simDefaut(NEO.M),
      dep = r.S.depart || S0.depart,
      i = P.mois.indexOf(dep);
    if (i >= 0) L.push(['Chez toi depuis ' + b.fml(dep), b.plural(P.N - i, 'mois', 'mois')]);
    const c = (id) => P.bouees.find((x) => x.id === id && V.C[id] != null);
    let x = c('voiture');
    if (x) L.push(['Une autre voiture en ' + b.fml(x.m), P0(+V.C.voiture)]);
    x = c('plaisir');
    if (x && P.sommes.plaisir) L.push(['Un plaisir en ' + b.fml(x.m), P0(P.sommes.plaisir)]);
    x = c('pause');
    if (x && +V.C.pause) L.push(['Du temps pour toi, dès ' + b.fml(x.m), b.plural(+V.C.pause, 'mois', 'mois')]);
    L.push(['Sous zéro', r.sous ? b.plural(r.sous, 'mois', 'mois') + ', au pire ' + P0(r.D[r.bas]) : 'jamais']);
    const q = plat(P, r);
    if (q) L.push(['Sans hauts ni bas', q.mois ? q.mois + ', au pire ' + P0(q.v) : 'jamais']);
    return L;
  }
  const DIT_EV = {
    vague: (e) => {
      const b = B(),
        o = e.op,
        x = o && NEO.base(NEO.M).L.find((y) => y.o === o),
        gros = x && -o.montant >= 60 && e.v < 0 ? 'Le plus gros : ' + x.nom + ', ' + b.eur0(-o.montant) + '.' : '';
      return {
        ic: '<path d="M2.500 15l4-5.500 4 7.500 4-11 3.500 9h3.500"/>',
        titre: 'Un mois comme ' + b.fml(e.m) + ' : ' + b.eur0(abs(e.v)) + (e.v < 0 ? ' dépensés en plus.' : ' dépensés en moins.'),
        texte: gros,
        ton: e.v < 0 ? 'corail' : 'haut'
      };
    },
    palier: (e) => ({
      ic: '<path d="M3 20h18M5 20V11h5v9M10 20V5h6v15M16 20v-7h3v7M12 8.500h2M12 12h2"/>',
      titre: 'Tu passes ' + B().eur0(e.v) + '.',
      ton: 'haut'
    }),
    recif: (e) => ({
      ic: NEO.IC.alerte,
      titre: 'Tu passes sous terre : ' + B().eur0(e.v) + '.',
      texte: 'Ton compte passe sous zéro ce mois-là.',
      ton: 'corail'
    }),
    sorti: () => ({ic: NEO.IC.ok, titre: 'Ton compte repasse au-dessus de zéro.', ton: 'haut'}),
    dette: (e) => ({
      ic: NEO.IC.ok,
      titre: 'Tu ne dois plus rien à ' + e.nom + '.',
      texte: B().eur0(e.v) + " rendus depuis aujourd'hui.",
      ton: 'haut'
    }),
    paye: (e) => ({
      ic: '<path d="M4 7.500h16v10H4zM4 11h16"/><circle cx="8" cy="14.500" r=".8"/>',
      titre: 'Ta paye passe de ' + B().eur0(e.de) + ' à ' + B().eur0(e.v) + ' par mois.',
      ton: e.v > e.de ? 'haut' : 'corail'
    }),
    chez: (e) => ({
      ic: '<path d="M4 11l8-6.500 8 6.500M6 9.500V19h12V9.500M10 19v-5h4v5"/>',
      titre: 'Tu es chez toi.',
      texte: e.v ? B().eur0(e.v) + ' de loyer par mois.' : ''
    }),
    // tes propres choix, relus dans le carnet de route
    voiture: (e) => ({titre: 'Tu changes de voiture : ' + B().eur0(abs(e.v)) + '.'}),
    plaisir: (e) => ({titre: 'Tu te fais plaisir : ' + B().eur0(abs(e.v)) + '.'}),
    pause: (e) => ({titre: 'Tu prends ' + e.n + ' mois pour toi.'}),
    piste: (e) => ({titre: e.nom + ', ça marche : ' + B().eur0(e.v) + (e.mois ? ' par mois.' : " d'un coup.")}),
    orage: () => ({
      ic: NEO.IC.alerte,
      titre: 'Trafic perturbé : trois mois sans paye.',
      texte: "Ce n'est pas une prévision. C'est pour voir si tu tiens.",
      ton: 'corail'
    }),
    eclaircie: () => ({ic: NEO.IC.ok, titre: 'La paye revient.', ton: 'haut'})
  };
  function bilan() {
    const P = V.P,
      b = B(),
      e = b.esc,
      E = X().expliquer(P, V.C, V.A),
      G = E.filter((x) => abs(x.v) >= 1),
      gros = max(1, ...G.map((x) => abs(x.v))),
      d = V.ra.fin - V.r.fin,
      nom = (x, id) => {
        const c = x.choix.find((y) => y.id === id);
        return c ? c.nom.charAt(0).toLowerCase() + c.nom.slice(1) : '';
      },
      J = X().journal(P, V.r, V.ev),
      mer = X().MERS.find((x) => x.id === P.mer),
      z = $('tv-quai');
    z.innerHTML =
      '<div class="tv-lire tv-fin"><p class="n-etiq">' +
      e(FIN()) +
      ' · ' +
      e(mer.nom) +
      '</p><h3 id="tv-titre" tabindex="-1">Terminus : tu arrives avec ' +
      P0(V.r.fin) +
      '</h3><p class="tv-q">' +
      (abs(d) < 1
        ? 'Ton agent a pris la même route, au même euro.'
        : d > 0
          ? 'Ton agent arrive avec ' + P0(V.ra.fin) + ' : ' + P0(d) + ' devant toi.'
          : 'Ton agent arrive avec ' + P0(V.ra.fin) + ' : tu es ' + P0(-d) + ' devant lui.') +
      '</p>' +
      (G.length
        ? '<h4>D\'où vient l\'écart</h4><ul class="tv-ec">' +
          G.sort((x, y) => abs(y.v) - abs(x.v))
            .map(
              (x) =>
                '<li><button type="button" data-tv="retour" data-b="' +
                e(x.b.id) +
                '" class="' +
                (x.v > 0 ? 'plus' : 'moins') +
                '"><span><b>' +
                NEO.texte(x.b.titre) +
                '</b><small>Toi : ' +
                NEO.texte(nom(x.b, x.de)) +
                '. Lui : ' +
                NEO.texte(nom(x.b, x.a)) +
                '.</small></span><strong>' +
                P0(x.v, {signe: 1}) +
                '</strong><i style="transform:scaleX(' +
                (abs(x.v) / gros).toFixed(3) +
                ')"></i></button></li>'
            )
            .join('') +
          '</ul><p class="n-note">Ce que chaque choix de ton agent t\'aurait donné, un par un. La somme fait exactement ' +
          NEO.prix(d) +
          '. Touche une ligne pour repartir de là.</p>'
        : '') +
      '<h4>Ce que tu as vécu</h4><dl class="tv-vecu">' +
      vecu()
        .map((x) => '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>')
        .join('') +
      '</dl>' +
      (V.r.sous
        ? '<p class="n-note">En vrai, ta banque bloquerait tes paiements avant. Ces mois-là disent quel choix retarder ou alléger.</p>'
        : '') +
      '<details class="tv-j"><summary>Ton carnet de route, année par année</summary>' +
      J.map(
        (a) =>
          '<div class="tv-an"><h5>' +
          a.an +
          '<b' +
          (a.fin < 0 ? ' class="neg"' : '') +
          '>' +
          P0(a.fin) +
          '</b></h5>' +
          (a.L.length
            ? '<ul>' +
              a.L.map((x) => {
                const q = DIT_EV[x.t](x);
                return '<li><span>' + maj(b.fml(P.mois[x.i]).replace(/ \d{4}$/, '')) + '</span>' + NEO.texte(q.titre) + '</li>';
              }).join('') +
              '</ul>'
            : '<p class="n-note">Une année sans histoire.</p>') +
          '</div>'
      ).join('') +
      '</details>' +
      souvenirs() +
      '</div><div class="tv-pied"><div class="tv-bts"><button type="button" class="d-bt fort" data-tv="rejouer">Refaire le trajet</button><button type="button" class="d-bt" data-tv="cap">Garder ce trajet</button></div></div>';
    if (NEO.mots) NEO.mots.poser(z);
    z.querySelector('.tv-lire').scrollTop = 0;
    const h = $('tv-titre');
    if (h) h.focus({preventScroll: true});
    mesurerPlace();
  }
  function souvenirs() {
    const L = ((REG() && REG().get('traversee', {}).journal) || []).slice(0, 6),
      b = B();
    if (L.length < 2) return '';
    return (
      '<h4>Tes trajets</h4><ul class="tv-anc">' +
      L.map((x) => {
        const m = X().MERS.find((y) => y.id === x.mer);
        return (
          '<li><span>' +
          maj(b.fjs(x.j)) +
          '<small>' +
          b.esc(m ? m.nom : '') +
          (x.sous ? ', ' + b.plural(x.sous, 'mois', 'mois') + ' sous zéro' : '') +
          '</small></span><b>' +
          P0(x.fin) +
          '<small>agent ' +
          P0(x.agent) +
          '</small></b></li>'
        );
      }).join('') +
      '</ul>'
    );
  }

  /* ---------- la gare de départ ---------- */
  function port() {
    const R = REG() ? REG().get('traversee', {}) : {},
      b = B(),
      N = NEO.M.traj.months.length,
      c = R.cours;
    V.mer = V.mer || (c && c.mer) || 'vraie';
    // la gare montre ta vraie prévision : la ligne telle qu'elle est si tu ne changes rien
    V.P = X().partie(NEO.M, {n: 1, mer: 'calme'});
    V.C = {};
    V.D = V.G = null;
    calculer();
    V.t = 0;
    stade('port');
    let repris = null;
    if (c && c.C) {
      const Q = X().partie(NEO.M, {n: c.n, mer: c.mer}),
        f = Q.bouees.filter((x) => c.C[x.id] != null);
      if (f.length) repris = {no: f.length, sur: Q.bouees.length};
    }
    $('tv-port').innerHTML =
      '<p class="n-etiq">Tes ' +
      round(N / 12) +
      ' prochaines années</p><h2 id="tv-nom" tabindex="-1">La ligne 2034</h2><p class="tv-q">Le viaduc, c\'est ton argent. Plus il est haut, plus tu es loin de la rue : zéro euro. Tu choisis la voie, une station après l\'autre, et le train de ton agent roule à côté.</p>' +
      '<div class="tv-mers" role="radiogroup" aria-label="Quel trafic ?">' +
      X()
        .MERS.map(
          (m) =>
            '<button type="button" class="tv-c' +
            (m.id === V.mer ? ' on' : '') +
            '" role="radio" aria-checked="' +
            (m.id === V.mer) +
            '" tabindex="' +
            (m.id === V.mer ? 0 : -1) +
            '" data-tv="mer" data-m="' +
            m.id +
            '"><span><b>' +
            NEO.texte(m.nom) +
            '</b><small>' +
            NEO.texte(m.dit) +
            '</small></span></button>'
        )
        .join('') +
      '</div><div class="tv-bts"><button type="button" class="d-bt fort" data-tv="partir">' +
      (repris ? 'Nouveau trajet' : 'Départ') +
      '</button>' +
      (repris
        ? '<button type="button" class="d-bt" data-tv="reprise">Reprendre à la station ' +
          min(repris.no + 1, repris.sur) +
          ' sur ' +
          repris.sur +
          '</button>'
        : '') +
      '</div><details class="tv-j"><summary>D\'où viennent les chiffres</summary><p class="n-note">Chaque fin de mois sort du moteur de la page, le même que « Futurs parallèles » : tes payes prévues, tes dettes, tes prélèvements. Les bosses et les creux de la ligne sont tes vrais mois passés, rejoués. Sur une année ils s\'annulent : ils changent le moment, jamais le total. Sans ces hauts et ces bas, le point le plus bas est celui que montre l\'espace Futur. Dans la rue, une voiture vaut 1 000 € et un bus 10 000 € : ils font le compte de ton argent, au millier près.</p><p class="n-note">Le hasard ne décide que de deux choses : quand ta voiture lâche, et ce qui marche parmi les pistes de ton agent, avec leurs chances. Une partie dure environ trois minutes.</p></details>' +
      souvenirs();
    const h = $('tv-nom');
    if (h) h.focus({preventScroll: true});
    mesurerPlace();
    void b;
  }

  /* ---------- ce qui s'annonce en route ---------- */
  function dire(q) {
    const z = $('tv-dire');
    if (!z) return;
    clearTimeout(V.tait);
    if (!q) {
      z.classList.remove('on');
      V.dit = null;
      return;
    }
    V.dit = performance.now();
    z.dataset.ton = q.ton || '';
    z.innerHTML =
      NEO.svg(q.ic, 24) + '<p><b>' + NEO.texte(q.titre) + '</b>' + (q.texte ? '<span>' + NEO.texte(q.texte) + '</span>' : '') + '</p>';
    z.classList.add('on');
    V.tait = setTimeout(() => dire(null), 3600);
  }
  function annoncer() {
    const L = V.ev.filter((e) => !e.muet && !V.dits[cle(e)] && V.t >= e.i + 0.12 && V.t < e.i + 3);
    if (!L.length) return;
    // un seul mot à la fois, le plus important ; quand ça file, seulement ce qui compte
    const libre = !V.dit || performance.now() - V.dit > 1900;
    if (!libre) return;
    const x = L.sort((a, b) => b.poids - a.poids)[0];
    L.forEach((e) => {
      if (e.i === x.i || e.t === 'vague') V.dits[cle(e)] = 1;
    });
    V.dits[cle(x)] = 1;
    if (V.presse && x.poids < 6) return;
    dire(DIT_EV[x.t](x));
  }
  function conseil() {
    if (V.t < 0.6 || V.dit || NEO.ls('neo-trav')) return;
    NEO.ls('neo-trav', 1);
    dire({
      ic: TRACES.train,
      titre:
        window.matchMedia && window.matchMedia('(pointer: fine)').matches
          ? "Entrée pour filer, Espace pour t'arrêter, les flèches pour regarder plus loin."
          : 'Garde le doigt posé pour filer. Glisse pour regarder plus loin.'
    });
  }

  /* ---------- la place libre, entre les écrits ---------- */
  function mesurerPlace() {
    const el = V.el;
    if (!el) return;
    const l = el.clientWidth,
      z = {x0: 0, x1: l, y0: 96, y1: el.clientHeight - 24},
      // offsetTop : la feuille qui monte encore est déjà comptée à sa place finale
      boite = (id) => {
        const e = $(id);
        return e && !e.hidden && e.offsetHeight ? {x: e.offsetLeft, y: e.offsetTop, l: e.offsetWidth, h: e.offsetHeight} : null;
      },
      h = boite('tv-haut'),
      q = boite('tv-quai') || boite('tv-port'),
      b = boite('tv-bas');
    if (h) {
      z.y0 = h.y + h.h + 10;
      z.hl = h.x + h.l;
    }
    if (q) {
      if (q.l < l * 0.8) z.x1 = q.x - 10;
      else z.y1 = q.y;
    } else if (b) z.y1 = b.y - (V.H > 560 ? bor(72 + (V.H - 560) * 0.36, 72, 102) : 8); // au-dessus des boutons, la place de ce qui s'annonce : deux lignes, sans cacher les mois
    V.place = z;
  }

  /* ---------- la caméra ---------- */
  // le plus grand écart d'un mois à l'autre, parmi ceux qu'on voit
  function saut() {
    const D = V.Dc,
      b = min(D.length - 1, ceil(V.c.tg + V.c.w) + 1);
    let m = 0;
    for (let i = max(1, floor(V.c.tg)); i <= b; i++) m = max(m, abs(D[i] - D[i - 1]));
    return m;
  }
  function camera(dt) {
    const c = V.c,
      z = V.place,
      P2 = V.P,
      N = P2.N,
      Lu = max(120, z.x1 - z.x0),
      large = V.stade !== 'mer',
      t = V.t;
    let w, f;
    const bord = (Lu < 640 ? 84 : 128) / Lu; // la place du terminus, au bout
    if (V.stade === 'port') {
      f = 30 / Lu;
      w = N / (1 - f - bord);
    } else if (V.stade === 'ile') {
      f = 1 - bord;
      w = (N + 1) / f;
    } else if (large) {
      f = bor(46 / Lu, 0.04, 0.2);
      w = max((N - t) / (1 - f - bord), 14);
    } else {
      w = Lu / (Lu < 640 ? 84 : 118);
      f = Lu < 640 ? 0.36 : 0.3;
    }
    const but = {lw: log(w), f, x0: z.x0, x1: z.x1, y0: z.y0, y1: z.y1, e: large ? (Lu < 640 ? 0.62 : 0.74) : Lu < 640 ? 1 : 1.22},
      vit = !c.pret || NEO.reduit ? 1e6 : 3.4;
    ['lw', 'f', 'x0', 'x1', 'y0', 'y1', 'e'].forEach((k, i) => {
      c[k] = suivre(c[k], but[k], dt, i > 1 && i < 6 ? vit * 2 : vit);
    });
    // on regarde plus loin, du doigt ou sur la ligne du temps ; sinon, on suit le train
    c.vue = c.vue == null ? t : c.vue;
    c.vue = V.vue == null ? (abs(c.vue - t) < 0.02 || !c.pret || NEO.reduit ? t : suivre(c.vue, t, dt, 7)) : suivre(c.vue, V.vue, dt, 9);
    c.w = exp(c.lw);
    c.tg = c.vue - c.f * c.w;
    // la hauteur : ce qu'on voit doit tenir, et plus tu as, plus tu roules haut
    let hi = -1e9,
      lo = 0;
    for (let i = 0; i <= 44; i++) {
      const q = bor(c.tg + (c.w * i) / 44, 0, N),
        v = lu(V.Dc, q);
      hi = max(hi, v);
      lo = min(lo, v);
    }
    const moi = lu(V.Dc, c.vue);
    for (let i = 0; i <= 22; i++) {
      const v = lu(V.Gc, bor(c.tg + (c.w * i) / 22, 0, N));
      hi = max(hi, min(v, max(moi, 800) * (large ? 4 : 2.1)));
      if (large) lo = min(lo, v);
    }
    const haut = max(60, c.y1 - c.y0 - 40 - (large ? 26 : 74)),
      part = large ? 1 : 0.42 + 0.44 * sqrt(bor(moi / 30000, 0, 1)),
      // en route, la voie ne grimpe jamais plus raide qu'un vrai métro de montagne
      s = min((haut * part) / max(hi - lo, 800), large ? 1e6 : (0.58 * (Lu / c.w)) / max(1, saut())),
      yr = c.y1 - 40 + lo * s,
      v2 = !c.pret || NEO.reduit ? 1e6 : 3.6;
    c.s = exp(suivre(log(max(1e-6, c.s)), log(s), dt, v2));
    c.yr = suivre(c.yr, yr, dt, v2 * 1.6);
    c.pret = true;
  }
  const px = (t) => V.c.x0 + ((t - V.c.tg) / V.c.w) * (V.c.x1 - V.c.x0),
    pt = (x) => V.c.tg + ((x - V.c.x0) / (V.c.x1 - V.c.x0)) * V.c.w,
    py = (v) => V.c.yr - v * V.c.s;

  /* ---------- la lumière : une année dure un jour ---------- */
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
    CIEL = [
      [0, '#1d1a4f', '#7d4a8f', '#ff9d7d', 0.3],
      [0.1, '#2c5fae', '#86a9dc', '#ffd8b0', 0],
      [0.3, '#1f5fb0', '#5aa2dc', '#cfe6f2', 0],
      [0.56, '#2559a8', '#7d9fd8', '#ffe0b8', 0],
      [0.73, '#3a2f7d', '#c65f8a', '#ffb06e', 0.04],
      [0.85, '#15123a', '#4b2f78', '#c4587f', 0.5],
      [0.94, '#0b0a1c', '#1d1747', '#3c2d6c', 1],
      [1, '#1d1a4f', '#7d4a8f', '#ff9d7d', 0.3]
    ].map((x) => [x[0], rgb(x[1]), rgb(x[2]), rgb(x[3]), x[4]]),
    m3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)],
    css = (c, a) => 'rgba(' + round(c[0]) + ',' + round(c[1]) + ',' + round(c[2]) + ',' + (a == null ? 1 : a) + ')';
  function lumiere(dt) {
    const y = an(V.vue == null ? V.t : V.c.vue),
      f = y - floor(y);
    let i = 0;
    while (i < CIEL.length - 2 && CIEL[i + 1][0] <= f) i++;
    const a = CIEL[i],
      b = CIEL[i + 1],
      k = (f - a[0]) / (b[0] - a[0]),
      nuit = max(lisse(0.72, 0.9, f), 1 - lisse(0, 0.1, f)),
      P2 = V.P,
      v = lu(V.Dc, V.t),
      or = V.stade === 'port' ? 0 : v < 0 ? 1 : P2.orage && V.t >= P2.orage.i && V.t < P2.orage.i + 3 && V.stade === 'mer' ? 0.85 : 0;
    V.or = NEO.reduit ? or : suivre(V.or || 0, or, dt, 1.8);
    const g = [34, 30, 58];
    V.l = {
      f,
      nuit,
      jour: 1 - nuit,
      haut: m3(m3(a[1], b[1], k), g, V.or * 0.72),
      milieu: m3(m3(a[2], b[2], k), [66, 60, 96], V.or * 0.74),
      bas: m3(m3(a[3], b[3], k), [116, 104, 132], V.or * 0.74),
      et: mix(a[4], b[4], k) * (1 - V.or)
    };
  }

  /* ---------- le dessin ---------- */
  const POLICE = (n, g) => (g || 600) + ' ' + n + 'px Instrument, system-ui, sans-serif',
    TITRE = (n) => '800 condensed ' + n + 'px Bricolage, Instrument, system-ui, sans-serif',
    somme = (v) => (NEO.pref.discret ? '•••' : B().eur0(v));
  // la hauteur de la voie sous le point x de l'écran : ton solde à cette date
  const surface = (x, A) => py(lu(A || V.D, pt(x))),
    pente = (A, x, r) => atan2(surface(x + r, A) - surface(x - r, A), 2 * r),
    // un rectangle aux coins ronds, pour les vieux navigateurs aussi
    rond = (g, x, y, w, h, r) => {
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    },
    defile = () => (V.c.vue * (V.c.x1 - V.c.x0)) / V.c.w;
  /* Un dégradé peint en bandes unies, calées sur les points de l'écran : l'œil n'y voit rien, et le téléphone le peint bien plus vite qu'un vrai dégradé.
     E : les étapes [place de 0 à 1, [rouge, vert, bleu], opacité] */
  const TEINTES = {};
  function fondu(g, qui, L, y0, y1, E, n) {
    const d = V.d,
      a = round(y0 * d),
      b = round(y1 * d);
    if (b <= a) return;
    const pas = max(1, ceil((b - a) / n)),
      cle4 = a + '|' + b + '|' + E.map((e) => e[0].toFixed(3) + css(e[1]) + (e[2] == null ? '' : e[2].toFixed(3))).join();
    let T = TEINTES[qui];
    if (!T || T.cle !== cle4) {
      T = TEINTES[qui] = {cle: cle4, c: []};
      for (let y = a, i = 0; y < b; y += pas) {
        const k = bor((y + pas / 2 - a) / (b - a), 0, 1);
        while (i < E.length - 2 && E[i + 1][0] <= k) i++;
        const u = bor((k - E[i][0]) / (E[i + 1][0] - E[i][0]), 0, 1),
          z = m3(E[i][1], E[i + 1][1], u);
        T.c.push(E[i][2] == null ? css(z) : 'rgba(' + z.map(round) + ',' + mix(E[i][2], E[i + 1][2], u).toFixed(3) + ')');
      }
    }
    const w = ceil(L * d) + 1;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    T.c.forEach((x, i) => {
      g.fillStyle = x;
      g.fillRect(0, a + i * pas, w, min(pas, b - a - i * pas));
    });
    g.restore();
  }
  // la lumière du soleil et de la lune : peinte une fois, puis posée
  const HALOS = {};
  function halo(jour, R) {
    const cle4 = jour + '|' + V.d;
    if (HALOS[cle4]) return HALOS[cle4];
    const cv = document.createElement('canvas'),
      n = ceil(2 * R * V.d);
    cv.width = cv.height = n;
    const g = cv.getContext('2d'),
      h = g.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2);
    [0.62, 0.3, 0.12, 0.03, 0].forEach((k2, i) =>
      h.addColorStop(i / 4, jour ? 'rgba(255,236,200,' + k2 + ')' : 'rgba(214,214,255,' + k2 * 0.6 + ')')
    );
    g.fillStyle = h;
    g.fillRect(0, 0, n, n);
    return (HALOS[cle4] = cv);
  }
  const net1 = (x) => round(x * V.d) / V.d; // calé sur un point de l'écran : copié tel quel, sans lissage
  function ciel(g, L) {
    const l = V.l,
      c = V.c,
      yh = c.yh;
    // le sol recouvre tout ce qui est sous la rue : le ciel s'arrête là
    fondu(
      g,
      'ciel',
      L,
      0,
      min(V.H, max(140, yh)),
      [
        [0, l.haut],
        [0.62, l.milieu],
        [1, l.bas]
      ],
      150
    );
    // les étoiles
    if (l.et > 0.03) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 74; i++) {
        const x = grain(i) * L,
          y = grain(i + 200) * yh * 0.7;
        g.globalAlpha = l.et * (0.35 + 0.55 * grain(i + 400)) * (NEO.reduit ? 1 : 0.75 + 0.25 * sin(V.T * (0.6 + grain(i + 600)) + i));
        const r = 0.6 + grain(i + 800) * 1.1;
        g.fillRect(x, y, r, r);
      }
      g.globalAlpha = 1;
    }
    // le soleil, puis la lune
    const jour = l.f < 0.8,
      k = jour ? (l.f + 0.02) / 0.82 : (l.f - 0.8) / 0.2,
      sx = c.x0 + (c.x1 - c.x0) * mix(0.1, 0.92, k),
      sy = yh - sin(bor(k, 0, 1) * PI) * (yh - c.y0) * 0.9 + 12,
      vis = (1 - V.or * 0.85) * (jour ? 1 : lisse(0, 0.25, k));
    if (vis > 0.02) {
      const R = jour ? 170 : 110,
        h = halo(jour, R);
      g.globalAlpha = vis;
      g.drawImage(h, net1(sx - R), net1(sy - R), h.width / V.d, h.height / V.d);
      g.fillStyle = jour ? '#fff3d6' : '#efeaff';
      g.beginPath();
      g.arc(sx, sy, jour ? 15 : 11, 0, 7);
      g.fill();
      if (!jour) {
        g.fillStyle = css(m3(l.haut, l.milieu, 0.5));
        g.beginPath();
        g.arc(sx + 5, sy - 3, 9.5, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  }
  /* la ville derrière, en trois plans : plus c'est loin, plus c'est pâle, et moins ça bouge.
     Chaque plan se répète tous les 24 immeubles : ses fenêtres sont peintes une seule fois, puis glissées. */
  const TOURS = 24,
    PLANS = [
      {v: 0.08, l: 70, h: 190, p: 0.66, s: 5},
      {v: 0.2, l: 56, h: 138, p: 0.42, s: 41},
      {v: 0.42, l: 48, h: 84, p: 0.16, s: 83}
    ],
    immeuble = (P, k) => ({
      x: 0.04 + 0.12 * grain(k * 3 + P.s),
      l: 0.62 + 0.3 * grain(k * 7 + P.s),
      h: 0.3 + 0.7 * grain(k * 13 + P.s) ** 1.4,
      t: grain(k * 17 + P.s)
    }),
    BANDES = {};
  function bande(n, e) {
    const cle3 = n + '|' + e + '|' + V.d;
    if (BANDES[cle3]) return BANDES[cle3];
    const P = PLANS[n],
      W = P.l * e,
      Hb = P.h * e,
      cv = document.createElement('canvas'),
      d = min(2, V.d);
    cv.width = round(TOURS * W * d);
    cv.height = round(Hb * d);
    const g = cv.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    for (let k = 0; k < TOURS; k++) {
      const q = immeuble(P, k),
        x0 = (k + q.x) * W,
        w = q.l * W,
        h = q.h * Hb,
        nx = max(2, floor(w / (8.4 * e))),
        ny = max(1, floor((h - 7 * e) / (10 * e)));
      for (let r = 0; r < ny; r++)
        for (let s = 0; s < nx; s++) {
          const a = grain(k * 911 + r * 37 + s * 5 + P.s);
          if (a < 0.48) continue;
          g.globalAlpha = 0.35 + 0.65 * grain(k * 71 + r * 13 + s);
          g.fillStyle = a > 0.93 ? '#8fceff' : a > 0.86 ? '#ff9ab0' : '#ffd48a';
          g.fillRect(x0 + (w * (s + 0.5)) / nx - 1.7 * e, Hb - h + 6 * e + r * 10 * e, 3.4 * e, 4.4 * e);
        }
    }
    return (BANDES[cle3] = {cv, d, W: TOURS * W, H: Hb});
  }
  function lointain(g, L) {
    const l = V.l,
      c = V.c,
      e = c.e > 0.8 ? 1 : 0.62,
      def = defile(),
      sol = c.yr + 2;
    PLANS.forEach((P, n) => {
      const W = P.l * e,
        Hb = P.h * e,
        d = def * P.v,
        k0 = floor(d / W) - 1,
        k1 = ceil((d + L) / W) + 1;
      g.fillStyle = css(
        m3(m3(l.bas, l.milieu, 0.35), m3([21, 16, 48], [62, 44, 132], l.jour * (1 - V.or)), 1 - P.p * (0.55 + 0.45 * l.jour))
      );
      g.beginPath();
      for (let k = k0; k <= k1; k++) {
        const q = immeuble(P, ((k % TOURS) + TOURS) % TOURS),
          x = (k + q.x) * W - d,
          w = q.l * W,
          h = q.h * Hb;
        g.rect(x, sol - h, w, h);
        if (q.t > 0.7) g.rect(x + w * 0.24, sol - h - 9 * e, w * 0.52, 10 * e);
        else if (q.t < 0.16) g.rect(x + w * 0.46, sol - h - 16 * e, 1.6, 17 * e);
      }
      g.fill();
      // les fenêtres s'allument avec le soir
      const nuit = 0.1 + 0.9 * max(l.nuit, V.or * 0.8);
      const b = bande(n, e);
      g.globalAlpha = nuit * (0.45 + 0.2 * n);
      for (let x = -(((d % b.W) + b.W) % b.W); x < L; x += b.W)
        g.drawImage(b.cv, net1(x), net1(sol - b.H), b.cv.width / b.d, b.cv.height / b.d);
      g.globalAlpha = 1;
    });
    // la lueur de la rue remonte entre les immeubles
    fondu(
      g,
      'lueur',
      L,
      sol - 90 * e,
      sol,
      [
        [0, [255, 170, 120], 0],
        [1, [255, 170, 120], 0.12 + 0.2 * l.nuit]
      ],
      30
    );
  }
  function annees(g) {
    // l'année, écrite en grand dans le ciel, au passage de janvier
    const P2 = V.P,
      c = V.c,
      m = (c.x1 - c.x0) / c.w;
    if (c.e < 0.8 || m < 40) return;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const n = bor((c.x1 - c.x0) * 0.3, 90, 230);
    g.font = TITRE(round(n));
    P2.mois.forEach((x, i) => {
      if (x.slice(5) !== '01') return;
      const d = i + 2.4 - c.vue,
        X2 = c.x0 + (c.x1 - c.x0) * 0.56 + d * m * 0.62;
      if (X2 < -n * 2 || X2 > V.L + n * 2) return;
      g.globalAlpha = 0.17 * (1 - bor(abs(d) / 5.5 - 0.35, 0, 1));
      g.fillStyle = '#fff';
      g.fillText(x.slice(0, 4), X2, c.y0 + n * 0.86);
    });
    g.globalAlpha = 1;
  }
  function reperes(g) {
    // les hauteurs d'argent, en traits fins
    const c = V.c,
      pas = [100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000].find((p) => p * c.s >= 58) || 100000;
    V.niveaux = [];
    for (let v = -pas * floor((c.y1 - 22 - c.yr) / c.s / pas); v <= (c.yr - c.y0) / c.s; v += pas) {
      const y = py(v);
      if (y < c.y0 + 6) break;
      V.niveaux.push([v, y]);
      if (v <= 0) continue;
      g.strokeStyle = 'rgba(255,255,255,.2)';
      g.lineWidth = 1;
      g.setLineDash([2, 6]);
      g.beginPath();
      g.moveTo(c.x0, round(y) + 0.5);
      g.lineTo(c.x1, round(y) + 0.5);
      g.stroke();
      g.setLineDash([]);
    }
  }
  function sommes(g) {
    const c = V.c,
      loin = V.stade !== 'mer',
      z = titreStation(g);
    g.font = POLICE(14, 600);
    g.textBaseline = 'alphabetic';
    V.niveaux.forEach((n) => {
      const zero = n[0] === 0;
      // une somme cachée par le nom de la station se tait
      if (z && !loin && z.b > c.x1 - 78 && abs(n[1] - 5 - z.y) < 20) return;
      g.textAlign = loin && n[0] > 0 ? 'left' : 'right';
      ecrire(g, somme(n[0]), loin && n[0] > 0 ? c.x0 + 12 : c.x1 - 10, n[1] + (loin && zero ? 17 : -5), n[0] > 0 ? '#f3f0ff' : '#ffb8a8');
    });
  }
  // un mot lisible sur n'importe quel ciel : un liseré sombre, puis le mot
  function ecrire(g, t, x, y, c) {
    g.lineJoin = 'round';
    g.lineWidth = 3.4;
    g.strokeStyle = 'rgba(11,10,28,.62)';
    g.strokeText(t, x, y);
    g.fillStyle = c;
    g.fillText(t, x, y);
  }
  // les points de la voie, d'un bord à l'autre de l'écran
  function trace(g, V2, dy) {
    V2.forEach((p, i) => (i ? g.lineTo(p[0], p[1] + dy) : g.moveTo(p[0], p[1] + dy)));
  }
  function viaduc(g, L) {
    // la voie : un tablier posé sur des piles, une pile par mois quand la place le permet ; sa hauteur est ton argent
    const c = V.c,
      l = V.l,
      m = (c.x1 - c.x0) / c.w,
      e = c.e > 0.8 ? 1 : 0.55,
      ep = 9 * e,
      pas = [1, 2, 3, 6, 12].find((k) => k * m >= 24) || 24,
      j = l.jour * (1 - V.or * 0.5),
      beton = m3([70, 62, 112], [222, 214, 238], j),
      ombre = m3(beton, [17, 13, 38], 0.46),
      V2 = [];
    // la ligne s'arrête à ses deux gares
    const ei = c.e * (c.e > 0.8 ? 1 : 0.62),
      a = max(-12, px(0) - 92 * ei),
      b = min(L + 12, px(V.P.N) + 40 * ei);
    V.voie = V2;
    if (b <= a) return;
    for (let x = a; x < b; x += 6) V2.push([x, surface(x)]);
    V2.push([b, surface(b)]);
    // les piles et leurs chapiteaux
    g.fillStyle = css(ombre);
    g.beginPath();
    for (let t = floor(c.tg / pas) * pas - pas; px(t) < L + 24; t += pas) {
      const x = px(t),
        y = surface(x) + ep - 1,
        w = 6.5 * e;
      if (x < a || x > b || y > c.yr - 3) continue;
      g.rect(x - w / 2, y, w, c.yr - y + 2);
      g.moveTo(x - 16 * e, y);
      g.lineTo(x + 16 * e, y);
      g.lineTo(x + w / 2, y + 12 * e);
      g.lineTo(x - w / 2, y + 12 * e);
      g.closePath();
    }
    g.fill();
    // le tablier
    g.beginPath();
    trace(g, V2, 0);
    for (let i = V2.length - 1; i >= 0; i--) g.lineTo(V2[i][0], V2[i][1] + ep);
    g.closePath();
    g.fillStyle = css(beton);
    g.fill();
    g.lineJoin = 'round';
    // la lumière qui court dessous, et les rails dessus
    g.beginPath();
    trace(g, V2, ep + 1);
    g.strokeStyle = 'rgba(70,240,210,' + (0.16 + 0.2 * l.nuit) + ')';
    g.lineWidth = 9 * e;
    g.stroke();
    g.strokeStyle = '#46f0d2';
    g.lineWidth = 2.6 * e;
    g.stroke();
    g.beginPath();
    trace(g, V2, -1.4 * e);
    g.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.35 * j) + ')';
    g.lineWidth = 1.7 * e;
    g.stroke();
    if (e < 1) return;
    // les mâts et leur lampe
    const PAS = 124,
      def = defile();
    for (let k = floor((def - 20) / PAS); k <= ceil((def + L + 20) / PAS); k++) {
      const x = k * PAS - def,
        y = surface(x);
      if (x < a || x > b || y > c.yr - 8) continue;
      g.strokeStyle = css(ombre);
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y - 33);
      g.lineTo(x + 9, y - 33);
      g.stroke();
      if (l.nuit > 0.1) {
        g.fillStyle = 'rgba(255,217,138,' + 0.9 * l.nuit + ')';
        g.fillRect(x + 5, y - 33, 6, 2.4);
      }
    }
  }
  function rue(g, L, H) {
    // zéro euro : la rue. Dessous, la terre, où l'on écrit les dates
    const c = V.c,
      l = V.l,
      j = 0.34 + 0.66 * l.jour * (1 - V.or * 0.4),
      y = c.yr;
    g.fillStyle = '#0d0b22';
    g.fillRect(-2, y + 70, L + 4, max(0, H - y - 66));
    fondu(
      g,
      'sol',
      L,
      y,
      y + 74,
      [
        [0, [66 * j, 58 * j, 96 * j]],
        [0.3, [34 * j, 28 * j, 60 * j]],
        [1, [13, 11, 34]]
      ],
      48
    );
    g.fillStyle = css([214 * j, 204 * j, 236 * j]);
    g.fillRect(-2, y - 1, L + 4, 2);
    if (c.e <= 0.8) return;
    const def = defile(),
      fond = min(H, y + 300);
    g.strokeStyle = 'rgba(160,146,214,.13)';
    g.lineWidth = 1.4;
    g.beginPath();
    for (let n = 0; n < 5 && y + 48 + n * 46 < fond; n++)
      for (let x = -20; x <= L + 20; x += 20) {
        const u = (x + def) / 96,
          yy = y + 48 + n * 46 + 7 * sin(u * 0.9 + n * 2.1) + 4 * sin(u * 2.3 + n);
        if (x < 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
    g.stroke();
    g.fillStyle = 'rgba(160,146,214,.16)';
    for (let k = floor((def - 20) / 38); k <= ceil((def + L + 20) / 38); k++) {
      const yy = y + 52 + 210 * grain(k + 60),
        a = 2 + 3 * grain(k + 90);
      if (yy < fond) g.fillRect(k * 38 - def + 20 * grain(k), yy, a * 1.6, a);
    }
  }
  function palmiers(g, L) {
    // sur le trottoir d'en face, derrière la voie
    if (V.c.e <= 0.8) return;
    const y = V.c.yr,
      j = 0.34 + 0.66 * V.l.jour * (1 - V.or * 0.4),
      def = defile(),
      PAS = 118;
    for (let k = floor((def - 30) / PAS); k <= ceil((def + L + 30) / PAS); k++) {
      const x = k * PAS - def + 34 * grain(k + 3),
        h = 22 + 9 * grain(k + 11);
      g.strokeStyle = css([104 * j, 72 * j, 62 * j]);
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 2, y - h * 0.6, x + 4, y - h);
      g.stroke();
      g.strokeStyle = css([44 * j, 150 * j, 116 * j]);
      g.lineWidth = 2.6;
      g.lineCap = 'round';
      g.beginPath();
      for (let b = 0; b < 5; b++) {
        const w = -PI + (b * PI) / 4 + 0.05 * sin(V.T * 1.4 + b + k);
        g.moveTo(x + 4, y - h);
        g.quadraticCurveTo(x + 4 + cos(w) * 7, y - h + sin(w) * 8 - 3, x + 4 + cos(w) * 13, y - h + sin(w) * 5 + 4);
      }
      g.stroke();
      g.lineCap = 'butt';
    }
  }
  function voitures(g, L) {
    /* dans la rue, ton argent t'accompagne : une voiture pour 1 000 €, un bus pour 10 000 €. Le compte est toujours celui du chiffre d'en haut :
       mille euros de plus, une voiture arrive par la gauche ; mille de moins, une voiture s'en va par la droite */
    const c = V.c;
    if (c.e <= 0.8) return;
    const v = max(0, floor(lu(V.D, V.vue == null ? V.t : c.vue) / 1000 + 1e-6)),
      F = (V.flotte = V.flotte || {}),
      neuf = !Object.keys(F).length,
      COUL = ['#ff8d78', '#46f0d2', '#ffffff', '#c9adff', '#8fceff'],
      nuit = V.l.nuit,
      files = [[], []],
      vus = {};
    for (let k = 0; k < min(14, floor(v / 10)); k++) files[k % 2].push({id: 'b' + k, k, l: 17, o: grain(k + 5)});
    for (let k = 0; k < v % 10; k++) files[(k + 1) % 2].push({id: 'v' + k, k, l: 9, o: grain(k + 31)});
    files.forEach((A, n) => {
      const libre = max(0, L - 28 - A.reduce((q, z) => q + 2 * z.l, 0)) / max(1, A.length);
      let x = 14;
      A.sort((a, b) => a.o - b.o).forEach((z) => {
        const but = x + libre * (0.25 + 0.5 * z.o) + z.l,
          q = (F[z.id] = F[z.id] || {x: neuf || NEO.reduit ? but : -40});
        Object.assign(q, z, {n});
        q.x = NEO.reduit ? but : suivre(q.x, but, V.dt || 0, 1.5);
        vus[z.id] = 1;
        x += libre + 2 * z.l;
      });
    });
    Object.keys(F).forEach((id) => {
      const q = F[id];
      if (!vus[id]) q.x += (V.dt || 0) * 260;
      if (q.x > L + 50 || (NEO.reduit && !vus[id])) delete F[id];
    });
    Object.keys(F)
      .map((id) => F[id])
      .sort((a, b) => a.n - b.n)
      .forEach((q) => {
        const bus = q.l > 10,
          x = q.x,
          y = c.yr + (q.n ? 9 : 3) + (V.joue ? 0.5 * sin(V.T * 11 + q.k) : 0);
        g.fillStyle = bus ? '#ffc766' : COUL[q.k % COUL.length];
        g.beginPath();
        if (bus) rond(g, x - 17, y - 12.4, 34, 11, 2.4);
        else {
          rond(g, x - 9, y - 6.4, 18, 5, 2);
          rond(g, x - 6, y - 10, 10, 4.6, 2);
        }
        g.fill();
        g.fillStyle = '#17122f';
        if (bus) for (let i = 0; i < 4; i++) g.fillRect(x - 13.6 + i * 7, y - 10.2, 5.2, 4);
        g.fillRect(x - q.l + 2.6, y - 2.4, 3.4, 2.6);
        g.fillRect(x + q.l - 6, y - 2.4, 3.4, 2.6);
        if (nuit > 0.2) {
          g.fillStyle = 'rgba(255,238,190,' + 0.32 * nuit + ')';
          g.beginPath();
          g.moveTo(x + q.l, y - 5);
          g.lineTo(x + q.l + 21, y - 8.6);
          g.lineTo(x + q.l + 21, y - 0.6);
          g.fill();
        }
      });
  }
  function tunnel(g, L) {
    // sous zéro : la ligne passe sous la rue, dans un tunnel rouge, aussi profond que ce que tu devrais à la banque
    const c = V.c,
      e = c.e > 0.8 ? 1 : 0.55,
      V2 = V.voie;
    if (!V2.some((p) => p[1] > c.yr + 2 && p[0] > px(0) - 8 && p[0] < px(V.P.N) + 8)) return;
    g.save();
    g.beginPath();
    g.rect(-10, c.yr + 1, L + 20, V.H);
    g.clip();
    g.lineJoin = 'round';
    g.beginPath();
    trace(g, V2, -13 * e);
    [
      ['#ff8d78', 47],
      ['#3a0b18', 44],
      ['#6d1828', 37]
    ].forEach((q) => {
      g.strokeStyle = q[0];
      g.lineWidth = q[1] * e;
      g.stroke();
    });
    // les tubes de lumière au plafond, puis les rails
    g.beginPath();
    trace(g, V2, -28 * e);
    g.setLineDash([11 * e, 25 * e]);
    g.lineDashOffset = V2[0][0] - px(0);
    g.strokeStyle = '#ffc2b2';
    g.lineWidth = 2.6 * e;
    g.stroke();
    g.setLineDash([]);
    g.lineDashOffset = 0;
    g.beginPath();
    trace(g, V2, 0);
    g.strokeStyle = '#ffb8a8';
    g.lineWidth = 1.8;
    g.stroke();
    g.restore();
  }
  function graver(g) {
    // les dates, sous la rue
    const c = V.c,
      P2 = V.P,
      m = (c.x1 - c.x0) / c.w,
      t0 = max(0, floor(c.tg) - 1),
      t1 = min(P2.N, ceil(c.tg + c.w) + 1),
      y = c.yr + 29;
    g.textBaseline = 'alphabetic';
    g.textAlign = 'center';
    g.font = POLICE(14, 600);
    const loin = V.stade === 'mer';
    if (m >= 46 && loin) {
      for (let i = t0; i < t1; i++) {
        const x = px(i + 0.5),
          jan = P2.mois[i].slice(5) === '01';
        if (x < c.x0 - 30 || x > c.x1 + 30) continue;
        g.fillStyle = 'rgba(255,255,255,.28)';
        g.fillRect(px(i), c.yr + 15, 1.5, 9);
        ecrire(g, jan ? P2.mois[i].slice(0, 4) : MOIS_C[+P2.mois[i].slice(5) - 1], x, y, jan ? '#ffd98a' : '#e4e0f2');
      }
    } else {
      let der = -1e9;
      P2.mois.forEach((q, i) => {
        if (q.slice(5) !== '01') return;
        const x = px(i);
        if (x < c.x0 + 18 || x > c.x1 - 18 || x - der < 42) return;
        der = x;
        g.fillStyle = 'rgba(255,255,255,.3)';
        g.fillRect(x, c.yr + 8, 1.5, 7);
        ecrire(g, q.slice(0, 4), x, y, '#e4e0f2');
      });
    }
  }
  // une voiture du train, posée en 0,0 : 44 de long, les roues sur la voie
  function voiture(g, tete, o) {
    const sombre = o.sombre;
    g.beginPath();
    if (tete) {
      g.moveTo(-21, -25);
      g.lineTo(11, -25);
      g.quadraticCurveTo(20, -24, 23, -12);
      g.quadraticCurveTo(24, -5, 19, -4);
      g.lineTo(-21, -4);
      g.quadraticCurveTo(-23, -4, -23, -7);
      g.lineTo(-23, -22);
      g.quadraticCurveTo(-23, -25, -21, -25);
    } else rond(g, -23, -25, 46, 21, 3.5);
    if (o.fantome) {
      g.fillStyle = 'rgba(224,218,255,.62)';
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.85)';
      g.lineWidth = 1.3;
      g.stroke();
    } else {
      g.fillStyle = '#fbf6ff';
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = '#ffc766';
      g.fillRect(-24, -10.4, 50, 2.6);
      g.fillStyle = '#5b3fd0';
      g.fillRect(-24, -7.8, 50, 5);
      g.restore();
    }
    // les vitres : allumées le soir et sous terre
    g.fillStyle = o.fantome ? 'rgba(60,46,120,.55)' : sombre > 0.25 ? '#ffe09a' : '#3b3470';
    for (let i = 0; i < (tete ? 3 : 4); i++) g.fillRect(-19 + i * 10, -21, 7.4, 7.6);
    if (tete) {
      g.beginPath();
      g.moveTo(11.5, -21);
      g.quadraticCurveTo(17, -20, 19.5, -13.4);
      g.lineTo(11.5, -13.4);
      g.fill();
    }
    g.fillStyle = o.fantome ? 'rgba(224,218,255,.7)' : '#1c1638';
    [-15, -9, 9, 15].forEach((x) => {
      g.beginPath();
      g.arc(x, -2.6, 2.7, 0, 7);
      g.fill();
    });
    if (tete && !o.fantome) {
      g.fillStyle = '#fff6d8';
      g.fillRect(20.4, -10.6, 2.8, 2.6);
      if (sombre > 0.15) {
        const h = g.createLinearGradient(22, 0, 104, 0);
        h.addColorStop(0, 'rgba(255,236,180,' + 0.55 * sombre + ')');
        h.addColorStop(1, 'rgba(255,236,180,0)');
        g.fillStyle = h;
        g.beginPath();
        g.moveTo(22, -10.6);
        g.lineTo(104, -27);
        g.lineTo(104, 4);
        g.lineTo(22, -8);
        g.fill();
      }
    }
  }
  function train(g, xt, A, e, o) {
    // trois voitures attelées, chacune sur la pente qu'elle a sous ses roues
    const R = [];
    for (let k = 0, x = xt; k < 3; k++) {
      R.push([x, surface(x, A), pente(A, x, 15 * e)]);
      x -= 48.5 * e * cos(pente(A, x - 24 * e, 20 * e));
    }
    if (o.fantome) g.globalAlpha = o.alpha;
    else {
      g.strokeStyle = '#17122f';
      g.lineWidth = 4.4 * e;
      g.beginPath();
      R.forEach((p, k) => (k ? g.lineTo(p[0], p[1] - 8 * e) : g.moveTo(p[0], p[1] - 8 * e)));
      g.stroke();
    }
    for (let k = 2; k >= 0; k--) {
      g.save();
      g.translate(R[k][0], R[k][1]);
      g.rotate(R[k][2]);
      g.scale(e, e);
      voiture(g, !k, o);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  function tracee(g, L) {
    // la ligne de ton agent, en pointillés
    const P2 = V.P,
      x0 = max(-8, px(0));
    if (V.stade === 'port') return;
    g.strokeStyle = 'rgba(224,218,255,.7)';
    g.lineWidth = 2;
    g.setLineDash([3, 7]);
    g.lineDashOffset = x0 - px(0);
    g.beginPath();
    let d = false;
    for (let x = x0; x <= min(L + 8, px(P2.N)); x += 7) {
      const y = py(lu(V.G, pt(x)));
      if (d) g.lineTo(x, y);
      else g.moveTo(x, y);
      d = true;
    }
    g.stroke();
    g.setLineDash([]);
    g.lineDashOffset = 0;
  }
  function fantome(g, derriere) {
    // le train de ton agent : derrière le tien quand il roule à l'air libre, devant la terre quand il est dessous
    if (V.stade === 'port') return;
    const c = V.c,
      x = px(V.t),
      y = py(lu(V.G, V.t)),
      ecart = lu(V.G, V.t) - lu(V.D, V.t);
    if (abs(ecart) < 1 || derriere !== y <= c.yr - 2) return; // à côté de toi : un seul train
    if (y - 30 * c.e < c.y0 - 4) {
      // trop haut pour l'écran : une flèche dit où il est
      const X2 = bor(x, c.x0 + 90, c.x1 - 90);
      g.fillStyle = 'rgba(232,227,255,.94)';
      g.beginPath();
      g.moveTo(X2, c.y0 + 2);
      g.lineTo(X2 - 8, c.y0 + 13);
      g.lineTo(X2 + 8, c.y0 + 13);
      g.fill();
      g.font = POLICE(14, 700);
      g.textAlign = 'center';
      ecrire(g, 'Ton agent', X2, c.y0 + 30, '#eeeaff');
      return;
    }
    train(g, x, V.G, c.e * 0.86, {fantome: 1, alpha: 0.8});
    if (c.e > 0.8 && abs(y - V.yb) > 46) {
      g.font = POLICE(14, 700);
      g.textAlign = 'left';
      const l = g.measureText('Ton agent').width,
        bas = y > V.yb && y + 24 < c.yr - 6;
      let X2 = bas ? max(c.x0 + 8, x - 122 * c.e) : min(x + 30, c.x1 - l - 8),
        Y2 = bas ? y + 20 : y - 32 * c.e;
      // le nom de la prochaine station passe au même endroit : celui de ton agent monte d'une ligne
      const q = titreStation(g);
      if (q && abs(Y2 - q.y) < 22 && X2 + l > q.a - 8 && X2 < q.b + 8) Y2 = q.y - 24;
      ecrire(g, 'Ton agent', X2, Y2, '#eeeaff');
    }
  }

  // le nom de la prochaine station reste entier à l'écran, même quand elle n'y est pas encore tout à fait
  function titreStation(g) {
    const c = V.c,
      q = V.stade === 'port' || c.e <= 0.8 ? null : prochaine();
    if (!q || q.i < 0.5) return null;
    const x = px(q.i);
    if (x < c.x0 - 60 || x > c.x1 + 70) return null;
    g.font = POLICE(14, 700);
    const l = g.measureText(q.titre).width / 2,
      m = bor(x, c.x0 + l + 10, max(c.x0 + l + 10, c.x1 - l - 10));
    const y = surface(x) - 66;
    // sur un téléphone couché, elle passerait sous le chiffre d'en haut : elle se tait, le numéro sur le toit suffit
    if (y - 16 < V.place.y0 - 8 && m - l < (V.place.hl || 0) + 10) return null;
    return {t: q.titre, x: m, a: m - l, b: m + l, y};
  }
  // les décisions d'un même mois partagent la même station
  function groupes() {
    const P = V.P;
    if (!P.groupes) {
      P.groupes = [];
      P.bouees.forEach((b, n) => {
        const q = P.groupes[P.groupes.length - 1];
        if (q && q.i === b.i) q.L.push([b, n + 1]);
        else P.groupes.push({i: b.i, L: [[b, n + 1]]});
      });
    }
    return P.groupes;
  }
  function stations(g, fond) {
    // une station par décision : dorée, c'est la prochaine ; verte, elle est derrière toi
    const c = V.c,
      pr = V.stade === 'port' ? null : prochaine(),
      grand = c.e > 0.8;
    if (!grand) {
      // vue de loin : un plan de métro
      if (fond) return;
      V.P.bouees.forEach((b) => {
        const x = px(b.i),
          ici = V.k === b;
        if (x < c.x0 - 20 || x > c.x1 + 20) return;
        g.beginPath();
        g.arc(x, surface(x) + 1, ici ? 8 : 5.4, 0, 7);
        g.fillStyle = ici ? '#ffc766' : V.C[b.id] != null ? '#46f0d2' : '#fff';
        g.fill();
        g.strokeStyle = ici ? '#fff' : '#17122f';
        g.lineWidth = ici ? 2.6 : 2;
        g.stroke();
      });
      return;
    }
    groupes().forEach((q) => {
      const x = px(q.i);
      if (x < c.x0 - 60 || x > c.x1 + 70 || q.i < 0.5) return;
      const y = surface(x),
        n = q.L.length,
        reste = q.L.find((z) => V.C[z[0].id] == null),
        suiv = !!pr && pr.i === q.i,
        t = suiv ? '#ffc766' : reste ? '#fff' : '#46f0d2',
        l = 33 + 9 * (n - 1);
      if (!fond) {
        // le quai, devant les roues
        g.fillStyle = '#2a2356';
        g.fillRect(x - l, y - 3, 2 * l, 14);
        g.fillStyle = t;
        g.fillRect(x - l, y - 4.4, 2 * l, 2);
        const z = suiv && titreStation(g);
        if (z) {
          g.textAlign = 'center';
          g.textBaseline = 'alphabetic';
          ecrire(g, z.t, z.x, z.y, '#fff');
        }
        return;
      }
      if (suiv) {
        const h = g.createRadialGradient(x, y - 30, 2, x, y - 30, 58);
        h.addColorStop(0, 'rgba(255,199,102,' + (0.42 + 0.14 * sin(V.T * 2.6)) + ')');
        h.addColorStop(1, 'rgba(255,199,102,0)');
        g.fillStyle = h;
        g.fillRect(x - 58, y - 88, 116, 116);
      }
      // les poteaux, le toit, puis un disque par décision
      g.fillStyle = '#d9d2f0';
      g.fillRect(x - l + 8, y - 38, 2.4, 38);
      g.fillRect(x + l - 10.4, y - 38, 2.4, 38);
      g.fillStyle = '#3a3170';
      g.beginPath();
      g.moveTo(x - l - 3, y - 37);
      g.quadraticCurveTo(x, y - 48, x + l + 3, y - 37);
      g.closePath();
      g.fill();
      g.fillStyle = t;
      g.fillRect(x - l - 3, y - 38, 2 * l + 6, 2.2);
      g.font = POLICE(12, 800);
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      q.L.forEach((z, k) => {
        const xd = x + (k - (n - 1) / 2) * 22;
        g.beginPath();
        g.arc(xd, y - 47, 9.5, 0, 7);
        g.fillStyle = z[0] === pr ? '#ffc766' : V.C[z[0].id] != null ? '#46f0d2' : '#fff';
        g.fill();
        g.fillStyle = '#17122f';
        g.fillText(String(z[1]), xd, y - 42.7);
      });
    });
  }
  function quartier(g, xh, nom, v, e, depart) {
    // une gare, et son quartier : au terminus, plus tu arrives haut, plus il est grand
    const c = V.c,
      l = V.l,
      yr = c.yr,
      y = min(surface(xh), yr),
      nuit = max(l.nuit, V.or * 0.8),
      j = 0.4 + 0.6 * l.jour,
      n = depart ? 1 : v < 0 ? 0 : v < 5000 ? 1 : v < 15000 ? 2 : v < 30000 ? 3 : v < 60000 ? 4 : 5,
      sens = depart ? -1 : 1,
      fen = (x, y0, w, h, k) => {
        g.fillStyle = nuit > 0.2 ? '#ffd48a' : css([120 * j, 112 * j, 170 * j]);
        const nx = max(2, floor(w / (9 * e))),
          ny = floor((h - 8 * e) / (11 * e));
        g.globalAlpha = 0.35 + 0.5 * nuit;
        for (let r = 0; r < ny; r++)
          for (let s = 0; s < nx; s++)
            if (grain(k * 53 + r * 7 + s) > 0.36) g.fillRect(x + (w * (s + 0.5)) / nx - 2 * e, y0 + 7 * e + r * 11 * e, 4 * e, 5 * e);
        g.globalAlpha = 1;
      };
    // les tours du quartier
    for (let k = 0; k < [0, 2, 3, 4, 5, 6][n]; k++) {
      const w = (24 + 12 * grain(k + 2)) * e,
        h = min(yr - c.y0 - 20, ([0, 44, 74, 120, 168, 220][n] * (0.62 + 0.5 * grain(k * 3 + 1)) + 14) * e),
        x = xh + sens * (44 + k * 33) * e - w / 2,
        t = [
          [86, 74, 150],
          [122, 78, 140],
          [64, 84, 150],
          [146, 96, 128]
        ][k % 4];
      g.fillStyle = css([t[0] * j, t[1] * j, t[2] * j]);
      g.fillRect(x, yr - h, w, h + 1);
      g.fillStyle = css([t[0] * j * 0.62, t[1] * j * 0.62, t[2] * j * 0.62]);
      g.fillRect(x + w * 0.72, yr - h, w * 0.28, h + 1);
      fen(x, yr - h, w, h, k + 5);
      if (!depart && n > 2 && k === 1) {
        g.fillStyle = '#ffc766';
        g.beginPath();
        g.moveTo(x + w / 2, yr - h - 24 * e);
        g.lineTo(x + w / 2 + 14 * e, yr - h - 19 * e);
        g.lineTo(x + w / 2, yr - h - 14 * e);
        g.fill();
        g.fillRect(x + w / 2 - 1, yr - h - 24 * e, 1.6, 24 * e);
      }
    }
    // la gare : la voie entre dedans
    const w = 68 * e,
      x = xh - w / 2,
      ht = 46 * e;
    g.fillStyle = css([58 * j, 48 * j, 108 * j]);
    g.fillRect(x, y - 1, w, yr - y + 2);
    fen(x, y + 10 * e, w, yr - y - 10 * e, 31);
    g.fillStyle = css(m3([255, 214, 150], [92, 80, 150], l.jour * 0.7));
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - ht * 0.6);
    g.quadraticCurveTo(xh, y - ht * 1.25, x + w, y - ht * 0.6);
    g.lineTo(x + w, y);
    g.fill();
    g.strokeStyle = v < 0 ? '#ff8d78' : '#46f0d2';
    g.lineWidth = 2.4 * e;
    g.beginPath();
    g.moveTo(x - 3 * e, y - ht * 0.6);
    g.quadraticCurveTo(xh, y - ht * 1.25, x + w + 3 * e, y - ht * 0.6);
    g.stroke();
    if (e < 0.8) return;
    g.font = POLICE(14, 800);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.globalAlpha = lisse(c.x0 + 8, c.x0 + 44, xh);
    ecrire(g, nom, xh, y - ht - 10, '#fff');
    g.globalAlpha = 1;
  }
  function pluie(g, L) {
    if (V.or < 0.1 || NEO.reduit) return;
    g.strokeStyle = 'rgba(220,220,250,' + 0.34 * V.or + ')';
    g.lineWidth = 1.3;
    g.beginPath();
    for (let i = 0; i < 64; i++) {
      const x = (grain(i) * (L + 160) - V.T * 120 * (0.8 + 0.4 * grain(i + 50))) % (L + 160),
        y = (grain(i + 90) * V.c.yr + V.T * 620 * (0.8 + 0.4 * grain(i + 50))) % max(40, V.c.yr - 16),
        X2 = x < -80 ? x + L + 160 : x;
      g.moveTo(X2, y);
      g.lineTo(X2 - 4, y + 17);
    }
    g.stroke();
  }
  function oiseaux(g) {
    if (V.l.jour < 0.5 || V.or > 0.4) return;
    const c = V.c;
    g.strokeStyle = 'rgba(255,255,255,.72)';
    g.lineWidth = 1.7;
    g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const L = c.x1 - c.x0,
        x = c.x0 + ((((grain(i + 3) * L * 1.4 + V.T * (13 + 5 * i)) % (L * 1.4)) + L * 1.4) % (L * 1.4)) - L * 0.2,
        y = c.y0 + 34 + 44 * grain(i + 12) + 5 * sin(V.T * 0.8 + i),
        b = 5 * sin(V.T * (5 + i));
      g.beginPath();
      g.moveTo(x - 8, y - b * 0.6);
      g.quadraticCurveTo(x - 3, y - 4, x, y);
      g.quadraticCurveTo(x + 3, y - 4, x + 8, y - b * 0.6);
      g.stroke();
    }
    g.lineCap = 'butt';
  }
  function vitesse(g, xb) {
    // l'air qui file derrière le train
    if (!V.joue || V.c.e < 0.8 || NEO.reduit) return;
    const l = 120,
      x0 = xb - 122 * V.c.e;
    g.strokeStyle = '#fff';
    g.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const d = (V.T * (V.vit > 2 ? 300 : 150) + i * (l / 7)) % l,
        x = x0 - d,
        k = 1 - d / l;
      g.globalAlpha = 0.42 * k * k;
      g.beginPath();
      g.moveTo(x, surface(x) - 6 - 15 * grain(i + 3));
      g.lineTo(x - 18, surface(x - 18) - 6 - 15 * grain(i + 3));
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  function dessiner() {
    const g = V.g,
      L = V.L,
      H = V.H,
      c = V.c;
    if (!g || !L) return;
    const xb = px(V.t);
    c.yh = c.yr;
    V.yb = surface(xb);
    g.setTransform(V.d, 0, 0, V.d, 0, 0);
    ciel(g, L);
    annees(g);
    oiseaux(g);
    lointain(g, L);
    reperes(g);
    const ei = c.e * (c.e > 0.8 ? 1 : 0.62),
      sousTerre = V.yb > c.yr - 2;
    // le quartier de départ et le terminus
    let x = px(0) - 92 * ei;
    if (x > -200) quartier(g, x, 'Départ', V.D[0], ei, true);
    x = px(V.P.N) + 40 * ei;
    if (x < L + 60) quartier(g, x, 'Terminus', V.D[V.D.length - 1], ei, false);
    palmiers(g, L);
    viaduc(g, L);
    vitesse(g, xb);
    stations(g, true);
    fantome(g, true);
    if (!sousTerre) train(g, xb, V.D, c.e, {sombre: max(V.l.nuit, V.or * 0.7)});
    rue(g, L, H);
    tunnel(g, L);
    tracee(g, L);
    voitures(g, L);
    fantome(g, false);
    if (sousTerre) train(g, xb, V.D, c.e, {sombre: 1});
    stations(g);
    graver(g);
    sommes(g);
    pluie(g, L);
    // le haut s'assombrit : les chiffres se lisent à toute heure
    fondu(
      g,
      'haut',
      L,
      0,
      c.y0 + 40,
      [
        [0, [11, 10, 28], 0.62],
        [1, [11, 10, 28], 0]
      ],
      44
    );
  }

  // la même scène, immobile et en petit : la carte de l'espace Futur
  function vignette(cv, l, h) {
    const garde = Object.assign({}, V),
      d = min(window.devicePixelRatio || 1, 2);
    cv.width = round(l * d);
    cv.height = round(h * d);
    Object.assign(V, {
      el: null,
      g: cv.getContext('2d'),
      L: l,
      H: h,
      d,
      stade: 'port',
      t: 0,
      T: 3.1,
      dt: 0,
      or: 0,
      vue: null,
      k: null,
      c: vue0(),
      place: {x0: 0, x1: l, y0: 6, y1: h - 2},
      P: X().partie(NEO.M, {n: 1, mer: 'calme'}),
      C: {},
      D: null,
      G: null
    });
    try {
      calculer();
      camera(1);
      lumiere(1);
      dessiner();
    } finally {
      Object.assign(V, garde);
    }
  }

  /* ---------- la boucle ---------- */
  function avancer(dt) {
    V.T += dt;
    // la voie prend son nouveau tracé
    [
      ['D', 'Dc'],
      ['G', 'Gc']
    ].forEach((q) => {
      const a = V[q[0]],
        b = V[q[1]];
      V.bouge = false;
      for (let i = 0; i < a.length; i++)
        if (abs(a[i] - b[i]) > 0.4) {
          a[i] = suivre(a[i], b[i], dt, 6);
          V.bouge = true;
        } else a[i] = b[i];
    });
    if (V.stade === 'mer' && V.joue) {
      const p = prochaine(),
        but = p ? p.i : V.P.N,
        reste = but - V.t,
        cible = VITESSE * (V.vers != null ? 5 : V.presse ? 4.4 : 1) * bor(0.24 + reste * 0.62, 0.24, 1);
      V.vit = suivre(V.vit || 0, cible, dt, 3.2);
      V.t = min(but, V.t + V.vit * dt);
      annoncer();
      conseil();
      if (but - V.t < 0.004) {
        V.vit = 0;
        if (p) arriver(p);
        else accoster();
      }
    } else V.vit = suivre(V.vit || 0, 0, dt, 4);
  }
  function compteurs() {
    // les chiffres du haut : la date, ton argent, l'écart avec ton agent
    const t = V.vue == null ? V.t : V.c.vue,
      d = dateDit(t),
      // à l'arrivée, le vrai chiffre tout de suite : le même que dans le bilan, sans attendre la fin du mouvement
      ile = V.stade === 'ile',
      moi = lu(ile ? V.Dc : V.D, t),
      e = B().r2(lu(ile ? V.Gc : V.G, t) - moi),
      cle2 = d + B().eur0(moi) + B().eur0(e) + NEO.pref.discret;
    if (cle2 === V.cle || V.stade === 'port') return;
    V.cle = cle2;
    $('tv-date').textContent = d;
    const z = $('tv-v');
    z.innerHTML = P0(moi);
    z.classList.toggle('neg', round(moi) < 0);
    $('tv-lui').innerHTML = abs(e) < 1 ? 'Ton agent est à côté de toi' : 'Ton agent : ' + P0(abs(e)) + (e > 0 ? ' de plus' : ' de moins');
    const i = $('tv-ici');
    if (i) i.style.transform = 'translateX(' + (bor(t / V.P.N, 0, 1) * (V.fl || 0)).toFixed(1) + 'px)';
    const f = $('tv-fil');
    if (f) {
      f.setAttribute('aria-valuenow', round(t));
      f.setAttribute('aria-valuetext', d + ' : ' + (NEO.pref.discret ? 'montant caché' : B().eur0(moi)));
    }
  }
  function image(ms) {
    V.raf = 0;
    if (!V.el || !V.el.isConnected || document.hidden) {
      V.der = 0;
      return;
    }
    // au repos, une image sur deux suffit ; après une minute et demie sans geste, la batterie d'abord
    const calme = !V.joue && performance.now() - V.touche > 4000;
    if (calme && V.der && ms - V.der < 34) {
      V.raf = NEO.raf(image);
      return;
    }
    // un appareil lent saute des images, mais le voyage garde sa durée
    const dt = V.der ? min(0.25, (ms - V.der) / 1000) : 0.016,
      dur = V.der ? (ms - V.der) / 1000 : 0;
    V.der = ms;
    V.dt = dt;
    avancer(dt);
    peindre(dt);
    if (!calme && dur > 0.034) {
      V.lents++;
      if (V.lents > 12 && V.q > 0.5) {
        V.q *= 0.8;
        V.lents = 0;
        tailler();
      }
    } else if (V.lents > 0) V.lents -= 0.3;
    if (NEO.reduit && !V.bouge) return;
    if (!V.joue && performance.now() - V.touche > 90000) return;
    // une station atteinte pendant cette image a déjà pu demander la suivante : une seule boucle, jamais deux
    if (!V.raf) V.raf = NEO.raf(image);
  }
  function peindre(dt) {
    camera(dt);
    lumiere(dt);
    dessiner();
    compteurs();
  }
  function reveiller() {
    V.touche = performance.now();
    if (!V.raf && V.el && V.P) V.raf = NEO.raf(image);
  }

  /* ---------- la ligne du temps ---------- */
  function tracerFil() {
    const z = $('tv-fil');
    if (!z || !V.P || $('tv-bas').hidden) return;
    const cv = z.querySelector('canvas'),
      l = z.clientWidth - 28,
      h = 40,
      d = min(2, window.devicePixelRatio || 1),
      N = V.P.N;
    V.fl = l;
    if (l < 40) return;
    cv.width = l * d;
    cv.height = h * d;
    cv.style.width = l + 'px';
    cv.style.height = h + 'px';
    const g = cv.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    const mi = min(0, ...V.Dc, ...V.Gc),
      ma = max(500, ...V.Dc, ...V.Gc),
      Y = (v) => 4 + ((ma - v) / (ma - mi)) * (h - 10),
      route = (A) => {
        g.beginPath();
        for (let x = 0; x <= l; x += 2) {
          const y = Y(lu(A, (x / l) * N));
          if (x) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
      };
    route(V.Dc);
    g.lineTo(l, Y(0));
    g.lineTo(0, Y(0));
    g.closePath();
    g.fillStyle = 'rgba(70,240,210,.3)';
    g.fill();
    route(V.Dc);
    g.strokeStyle = '#46f0d2';
    g.lineWidth = 2;
    g.stroke();
    g.setLineDash([2, 4]);
    route(V.Gc);
    g.strokeStyle = 'rgba(226,244,255,.8)';
    g.lineWidth = 1.5;
    g.stroke();
    g.setLineDash([]);
    if (mi < 0) {
      g.fillStyle = 'rgba(255,141,120,.9)';
      g.fillRect(0, Y(0), l, 1);
    }
    const pr = prochaine();
    V.P.bouees.forEach((b) => {
      const x = (b.i / N) * l;
      g.beginPath();
      g.arc(bor(x, 4, l - 4), Y(lu(V.Dc, b.i)), 3.6, 0, 7);
      g.fillStyle = V.C[b.id] != null ? '#46f0d2' : b === pr ? '#ffc766' : '#fff';
      g.fill();
      g.strokeStyle = 'rgba(23,18,47,.9)';
      g.lineWidth = 1.4;
      g.stroke();
    });
    z.setAttribute('aria-valuemax', N);
    V.cle = '';
  }

  /* ---------- le doigt et le clavier ---------- */
  function regarder(t) {
    V.joue = false;
    V.vers = null;
    V.vue = bor(t, 0, V.P.N);
    boutons();
    reveiller();
  }
  function gestes(z) {
    let b = null;
    z.addEventListener('pointerdown', (ev) => {
      if (V.stade !== 'mer') return;
      b = {x: ev.clientX, y: ev.clientY, v: V.vue == null ? V.t : V.vue, d: 0};
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (e) {}
      // garder le doigt posé : le vent forcit
      b.att = setTimeout(() => {
        if (b && b.d < 9 && V.joue) {
          V.presse = 1;
          b.tenu = true;
        }
      }, 230);
      reveiller();
    });
    z.addEventListener('pointermove', (ev) => {
      if (!b) return;
      const dx = ev.clientX - b.x;
      b.d = max(b.d, abs(dx), abs(ev.clientY - b.y) * 0.5);
      if (b.tenu || b.d < 9) return;
      regarder(b.v - (dx / (V.c.x1 - V.c.x0)) * V.c.w);
    });
    const fin = () => {
      const q = b;
      b = null;
      V.presse = 0;
      if (!q) return;
      clearTimeout(q.att);
      if (!q.tenu && q.d < 9 && V.stade === 'mer') voguer(!V.joue);
    };
    z.addEventListener('pointerup', fin);
    z.addEventListener('pointercancel', () => {
      if (b) clearTimeout(b.att);
      b = null;
      V.presse = 0;
    });
  }
  function filet(z) {
    let pris = false;
    const viser2 = (ev) => {
      const r = z.getBoundingClientRect();
      regarder(((ev.clientX - r.left - 14) / (r.width - 28)) * V.P.N);
    };
    z.addEventListener('pointerdown', (ev) => {
      pris = true;
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (e) {}
      viser2(ev);
    });
    z.addEventListener('pointermove', (ev) => {
      if (pris) viser2(ev);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      z.addEventListener(t, () => {
        pris = false;
      })
    );
  }
  function touches(ev) {
    if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) || ev.ctrlKey || ev.metaKey || ev.altKey || !V.P) return;
    const k = ev.key,
      flanc = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[k];
    if (V.stade === 'port' && flanc) {
      const L = X().MERS;
      choisirMer(L[(L.findIndex((m) => m.id === V.mer) + flanc + L.length) % L.length].id, true);
    } else if (V.stade === 'bouee' && (flanc || /^[1-9]$/.test(k))) {
      const L = V.k.choix,
        c = flanc ? L[(L.findIndex((x) => x.id === V.essai) + flanc + L.length) % L.length] : L[+k - 1];
      if (!c) return;
      essayer(c);
      const b = $('tv-quai').querySelector('.tv-c.on');
      if (b) b.focus({preventScroll: false});
    } else if (V.stade === 'mer' && (k === ' ' || k === 'k')) {
      if (k === ' ' && ev.target.closest('button')) return;
      voguer(!V.joue);
    } else if (V.stade === 'mer' && k === 'Enter' && !ev.target.closest('button')) filer();
    else if (V.stade === 'mer' && flanc) regarder((V.vue == null ? V.t : V.vue) + flanc);
    else if (V.stade === 'mer' && k === 'Home') regarder(0);
    else if (V.stade === 'mer' && k === 'End') regarder(V.P.N);
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  }
  function choisirMer(id, focus) {
    V.mer = id;
    $('tv-port')
      .querySelectorAll('.tv-c')
      .forEach((b) => {
        const on = b.dataset.m === id;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on);
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus({preventScroll: false});
      });
  }

  /* ---------- ouvrir ---------- */
  const PAGE = () =>
    '<div class="tv" id="tv" data-s="port"><canvas class="tv-toile" id="tv-toile" role="img" aria-label="Un métro sur un viaduc : la hauteur de la voie est ton argent, la rue est à zéro euro"></canvas>' +
    '<div class="tv-haut" id="tv-haut" hidden><p id="tv-date"></p><b id="tv-v"></b><p id="tv-lui"></p></div>' +
    '<div class="tv-dire" id="tv-dire" aria-live="polite"></div>' +
    '<section class="tv-port" id="tv-port" aria-labelledby="tv-nom"></section>' +
    '<section class="tv-quai" id="tv-quai" aria-labelledby="tv-titre" hidden></section>' +
    '<div class="tv-bas" id="tv-bas" hidden><div class="tv-fil" id="tv-fil" role="slider" tabindex="0" aria-label="La date affichée" aria-valuemin="0" aria-valuemax="1" aria-valuenow="0"><canvas></canvas><i id="tv-ici"></i></div>' +
    '<div class="tv-cmd"><button type="button" class="tv-jouer" id="tv-jouer" data-tv="jouer" aria-label="Repartir"></button><button type="button" class="d-bt" id="tv-vite" data-tv="filer">' +
    NEO.svg(TRACES.station, 20) +
    '<span>Prochaine station</span></button></div></div></div>';
  function tailler() {
    if (!V.el) return;
    const r = V.el.getBoundingClientRect();
    if (!r.width) return;
    V.L = r.width;
    V.H = r.height;
    V.d = min(window.devicePixelRatio || 1, 2) * V.q;
    const w = round(V.L * V.d),
      h = round(V.H * V.d);
    if (V.cv.width !== w || V.cv.height !== h) {
      V.cv.width = w;
      V.cv.height = h;
    }
    mesurerPlace();
    if (V.P && V.c.pret) {
      camera(0);
      lumiere(0);
      dessiner();
    }
    tracerFil();
    reveiller();
  }
  function brancher(c, retour) {
    V.el = c.querySelector('#tv');
    V.cv = $('tv-toile');
    V.g = V.cv.getContext('2d');
    V.q = V.q || 1;
    V.lents = 0;
    V.der = 0;
    V.raf = 0;
    V.cle = '';
    V.touche = performance.now();
    V.place = {x0: 0, x1: 390, y0: 90, y1: 700};
    if (!retour || !V.c) V.c = vue0();
    c.closest('.n-pan').addEventListener('keydown', touches);
    gestes(V.cv);
    filet($('tv-fil'));
    V.el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-tv]');
      if (!b) return;
      const f = {
        mer: () => choisirMer(b.dataset.m),
        partir: () => {
          V.avant = null;
          const R = REG() ? REG().get('traversee', {}) : {};
          embarquer(((R.journal || []).length + (R.cours ? 1 : 0)) * 3 + 1 + (NEO.M.today.slice(8) | 0), V.mer, null);
        },
        reprise: () => {
          const x = REG().get('traversee', {}).cours;
          V.avant = null;
          embarquer(x.n, x.mer, x.C);
        },
        essai: () => essayer(V.k.choix.find((x) => x.id === b.dataset.c)),
        valider,
        repartir: () => {
          V.k = null;
          reprendre();
        },
        defaire: () => {
          const L = V.P.bouees,
            i = L.indexOf(V.k);
          if (i > 0) retourner(L[i - 1]);
        },
        jouer: () => (NEO.reduit ? filer() : voguer(!V.joue)),
        filer,
        retour: () => retourner(V.P.bouees.find((x) => x.id === b.dataset.b)),
        rejouer: () => {
          V.k = null;
          port();
          tailler();
        },
        cap: () => {
          const nom = 'Mon trajet du ' + B().fjs(NEO.M.today);
          NEO.futurs.accueillir({nom: nom.slice(0, 48), S: V.r.S});
          NEO.fermer(() => {
            NEO.aller('futur');
            NEO.sommaire.aller('futurs');
          });
        }
      }[b.dataset.tv];
      if (f) f();
    });
    if (window.ResizeObserver) {
      const o = new ResizeObserver(tailler);
      o.observe(V.el);
      o.observe($('tv-quai'));
    }
    if (retour && V.P) {
      // de retour d'une fiche : la même ligne, au même endroit
      stade(V.stade);
      if (V.stade === 'port') port();
      else if (V.stade === 'ile') bilan();
      else if (V.k) {
        const e = V.essai;
        V.stade = 'bouee';
        stade('bouee');
        quai(V.k);
        essayer(V.k.choix.find((x) => x.id === e) || V.k.choix[0]);
      }
    } else port();
    tailler();
    if (document.fonts && document.fonts.load) document.fonts.load('800 100px Bricolage').then(reveiller, () => {});
  }
  function fermee() {
    if (V.raf) NEO.caf(V.raf);
    clearTimeout(V.tait);
    V.raf = 0;
    V.el = V.cv = V.g = null;
    V.joue = false;
    V.presse = 0;
  }
  function ouvrir() {
    if (!NEO.M) return;
    NEO.feuille({
      id: 'traversee',
      titre: 'La ligne 2034',
      entete: '<h2 class="u-sr">La ligne 2034</h2>',
      plein: true,
      classe: 'n-trav',
      html: PAGE(),
      apres: brancher,
      fermee
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && V.el) {
      V.der = 0;
      reveiller();
    }
  });
  NEO.traversee = {
    vignette,
    ouvrir,
    V,
    calculer,
    arriver,
    essayer,
    valider,
    filer,
    voguer,
    accoster,
    retourner,
    regarder,
    peindre,
    embarquer,
    DIT_EV,
    lu,
    prochaine
  };
})();
