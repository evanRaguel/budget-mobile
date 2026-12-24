'use strict';
/* La traversée : tes 8 prochaines années à la barre d'une saintoise.
   La mer est ton argent : sa hauteur sous la coque est ton solde, le récif est à zéro. À chaque bouée, une décision, et la mer change de forme.
   Le bateau fantôme est celui de ton agent : les mêmes coups du sort, ses choix à lui.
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
    bouee: '<path d="M5 5l8 7-8 7z" fill="currentColor" stroke="none"/><path d="M18 5v14" stroke-width="2.600"/>',
    barre:
      '<circle cx="12" cy="12" r="6.200"/><circle cx="12" cy="12" r="1.600"/><path d="M12 2.500v7.900M12 13.600v7.900M2.500 12h7.900M13.600 12h7.900M5.300 5.300l5.600 5.600M13.100 13.100l5.600 5.600M18.700 5.300l-5.600 5.600M10.900 13.100l-5.600 5.600"/>'
  };

  /* ---------- l'état ---------- */
  const V = {
    el: null,
    stade: 'port', // port, mer, bouee, sort, ile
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
  const lu = (A, t) => {
    if (t <= 0) return A[0];
    const n = A.length - 1;
    if (t >= n) return A[n];
    const a = floor(t);
    return A[a] + (A[a + 1] - A[a]) * (t - a);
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
    V.C = {};
    // une bouée qui n'existe plus (la piste est faite, la date est passée) ne reprend pas son ancien choix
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
    j.setAttribute('aria-label', V.joue ? 'Arrêter le bateau' : 'Repartir');
    const p = prochaine();
    $('tv-vite').querySelector('span').textContent = p ? 'Prochaine bouée' : "Jusqu'à l'arrivée";
    V.el.classList.toggle('loin', V.vue != null);
  }
  // on file jusqu'à la prochaine bouée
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

  /* ---------- une bouée ---------- */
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
      '<div class="tv-lire"><p class="n-etiq">Bouée ' +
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
        ? '<button type="button" class="n-rond" data-tv="defaire" aria-label="Revenir à la bouée d\'avant">' +
          NEO.svg(NEO.IC.retour, 20) +
          '</button>'
        : '') +
      '<button type="button" class="d-bt fort" data-tv="valider">Je prends ce cap</button></div></div>';
    if (NEO.mots) NEO.mots.poser(z);
    const h = $('tv-titre');
    if (h) h.focus({preventScroll: true});
    mesurerPlace();
  }
  // on essaie un choix : la mer prend la forme qu'elle aurait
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
      (r.sous ? ', ' + b.plural(r.sous, 'mois', 'mois') + ' sous zéro' : '') +
      '</small></p>';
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
    // le coup se joue : ce qui se passe a été tiré au sort au départ, le même pour les deux bateaux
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
      dire({ic: TRACES.barre, titre: V.lui});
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
  // on revient à une bouée : les choix d'après s'effacent, les tiens restent proposés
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
    return L;
  }
  const DIT_EV = {
    vague: (e) => {
      const b = B(),
        o = e.op,
        x = o && NEO.base(NEO.M).L.find((y) => y.o === o),
        gros = x && -o.montant >= 60 && e.v < 0 ? 'Le plus gros : ' + x.nom + ', ' + b.eur0(-o.montant) + '.' : '';
      return {
        ic: '<path d="M2.500 15c3 0 3-3 6-3s3 3 6 3 3-3 6-3M2.500 19c3 0 3-3 6-3s3 3 6 3 3-3 6-3M12 3v5M9.500 5.500L12 3l2.500 2.500"/>',
        titre: 'Un mois comme ' + b.fml(e.m) + ' : ' + b.eur0(abs(e.v)) + (e.v < 0 ? ' dépensés en plus.' : ' dépensés en moins.'),
        texte: gros,
        ton: e.v < 0 ? 'corail' : 'lagon'
      };
    },
    palier: (e) => ({ic: NEO.IC.ancre, titre: 'Tu passes ' + B().eur0(e.v) + '.', ton: 'lagon'}),
    recif: (e) => ({
      ic: NEO.IC.alerte,
      titre: 'Tu touches le récif : ' + B().eur0(e.v) + '.',
      texte: 'Ton compte passe sous zéro ce mois-là.',
      ton: 'corail'
    }),
    sorti: () => ({ic: NEO.IC.ok, titre: 'Ton compte repasse au-dessus de zéro.', ton: 'lagon'}),
    dette: (e) => ({
      ic: NEO.IC.ok,
      titre: 'Tu ne dois plus rien à ' + e.nom + '.',
      texte: B().eur0(e.v) + " rendus depuis aujourd'hui.",
      ton: 'lagon'
    }),
    paye: (e) => ({
      ic: '<path d="M4 7.500h16v10H4zM4 11h16"/><circle cx="8" cy="14.500" r=".8"/>',
      titre: 'Ta paye passe de ' + B().eur0(e.de) + ' à ' + B().eur0(e.v) + ' par mois.',
      ton: e.v > e.de ? 'lagon' : 'corail'
    }),
    chez: (e) => ({
      ic: '<path d="M4 11l8-6.500 8 6.500M6 9.500V19h12V9.500M10 19v-5h4v5"/>',
      titre: 'Tu es chez toi.',
      texte: e.v ? B().eur0(e.v) + ' de loyer par mois.' : ''
    }),
    // tes propres choix, relus dans le journal de bord
    voiture: (e) => ({titre: 'Tu changes de voiture : ' + B().eur0(abs(e.v)) + '.'}),
    plaisir: (e) => ({titre: 'Tu te fais plaisir : ' + B().eur0(abs(e.v)) + '.'}),
    pause: (e) => ({titre: 'Tu prends ' + e.n + ' mois pour toi.'}),
    piste: (e) => ({titre: e.nom + ', ça marche : ' + B().eur0(e.v) + (e.mois ? ' par mois.' : " d'un coup.")}),
    orage: () => ({
      ic: NEO.IC.alerte,
      titre: 'Gros temps : trois mois sans paye.',
      texte: "Ce n'est pas une prévision. C'est pour voir si ta coque tient.",
      ton: 'corail'
    }),
    eclaircie: () => ({ic: NEO.IC.ok, titre: 'La paye revient.', ton: 'lagon'})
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
      '</p><h3 id="tv-titre" tabindex="-1">Tu accostes avec ' +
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
      '<details class="tv-j"><summary>Ton journal de bord, année par année</summary>' +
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
      '</div><div class="tv-pied"><div class="tv-bts"><button type="button" class="d-bt fort" data-tv="rejouer">Repartir du port</button><button type="button" class="d-bt" data-tv="cap">Garder ce cap</button></div></div>';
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
      '<h4>Tes traversées</h4><ul class="tv-anc">' +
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

  /* ---------- le port ---------- */
  function port() {
    const R = REG() ? REG().get('traversee', {}) : {},
      b = B(),
      N = NEO.M.traj.months.length,
      c = R.cours;
    V.mer = V.mer || (c && c.mer) || 'vraie';
    // le port montre ta vraie prévision : la mer telle qu'elle est si tu ne changes rien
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
      ' prochaines années</p><h2 id="tv-nom" tabindex="-1">La traversée</h2><p class="tv-q">La mer, c\'est ton argent. Plus elle monte, plus tu es loin du récif : zéro euro. Tu tiens la barre, une bouée après l\'autre, et le bateau de ton agent navigue à côté.</p>' +
      '<div class="tv-mers" role="radiogroup" aria-label="Quelle mer ?">' +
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
      (repris ? 'Nouvelle traversée' : 'Larguer les amarres') +
      '</button>' +
      (repris
        ? '<button type="button" class="d-bt" data-tv="reprise">Reprendre à la bouée ' +
          min(repris.no + 1, repris.sur) +
          ' sur ' +
          repris.sur +
          '</button>'
        : '') +
      '</div><details class="tv-j"><summary>D\'où viennent les chiffres</summary><p class="n-note">Chaque fin de mois sort du moteur de la page, le même que « Futurs parallèles » : tes payes prévues, tes dettes, tes prélèvements. Les vagues sont tes vrais mois passés, rejoués. Sur une année elles s\'annulent : elles changent le moment, jamais le total.</p><p class="n-note">Le hasard ne décide que de deux choses : quand ta voiture lâche, et ce qui marche parmi les pistes de ton agent, avec leurs chances. Une partie dure environ trois minutes.</p></details>' +
      souvenirs();
    const h = $('tv-nom');
    if (h) h.focus({preventScroll: true});
    mesurerPlace();
    void b;
  }

  /* ---------- ce qui s'annonce en mer ---------- */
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
      ic: TRACES.barre,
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
    if (h) z.y0 = h.y + h.h + 10;
    if (q) {
      if (q.l < l * 0.8) z.x1 = q.x - 10;
      else z.y1 = q.y;
    } else if (b) z.y1 = b.y - (V.H > 560 ? 72 : 8); // au-dessus des boutons, la place de ce qui s'annonce
    V.place = z;
  }

  /* ---------- la caméra ---------- */
  function camera(dt) {
    const c = V.c,
      z = V.place,
      P2 = V.P,
      N = P2.N,
      Lu = max(120, z.x1 - z.x0),
      large = V.stade !== 'mer',
      t = V.t;
    let w, f;
    const bord = (Lu < 640 ? 84 : 128) / Lu; // la place de l'île, au bout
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
      w = Lu / (Lu < 640 ? 62 : 92);
      f = Lu < 640 ? 0.36 : 0.3;
    }
    const but = {lw: log(w), f, x0: z.x0, x1: z.x1, y0: z.y0, y1: z.y1, e: large ? (Lu < 640 ? 0.62 : 0.74) : Lu < 640 ? 1 : 1.22},
      vit = !c.pret || NEO.reduit ? 1e6 : 3.4;
    ['lw', 'f', 'x0', 'x1', 'y0', 'y1', 'e'].forEach((k, i) => {
      c[k] = suivre(c[k], but[k], dt, i > 1 && i < 6 ? vit * 2 : vit);
    });
    // on regarde plus loin, du doigt ou sur la ligne du temps ; sinon, on suit le bateau
    c.vue = c.vue == null ? t : c.vue;
    c.vue = V.vue == null ? (abs(c.vue - t) < 0.02 || !c.pret || NEO.reduit ? t : suivre(c.vue, t, dt, 7)) : suivre(c.vue, V.vue, dt, 9);
    c.w = exp(c.lw);
    c.tg = c.vue - c.f * c.w;
    // la hauteur : ce qu'on voit doit tenir, et plus tu as, plus tu navigues haut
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
      s = (haut * part) / max(hi - lo, 800),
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
      [0, '#1b2a55', '#8a5f86', '#f3a483', 0.3],
      [0.1, '#2b6aa0', '#7fb0c6', '#ffd9a8', 0],
      [0.3, '#175f98', '#3f9cc6', '#a9dcdc', 0],
      [0.56, '#19629a', '#55a0be', '#dfe2bd', 0],
      [0.73, '#39477f', '#c96f68', '#ffc07c', 0.04],
      [0.85, '#101f45', '#46407a', '#c46a7c', 0.5],
      [0.94, '#061129', '#122a50', '#2b4f72', 1],
      [1, '#1b2a55', '#8a5f86', '#f3a483', 0.3]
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
    const g = [30, 42, 60];
    V.l = {
      f,
      nuit,
      jour: 1 - nuit,
      haut: m3(m3(a[1], b[1], k), g, V.or * 0.72),
      milieu: m3(m3(a[2], b[2], k), [58, 72, 92], V.or * 0.74),
      bas: m3(m3(a[3], b[3], k), [104, 112, 124], V.or * 0.74),
      et: mix(a[4], b[4], k) * (1 - V.or)
    };
  }

  /* ---------- le dessin ---------- */
  const POLICE = (n, g) => (g || 600) + ' ' + n + 'px Instrument, system-ui, sans-serif',
    TITRE = (n) => '800 condensed ' + n + 'px Bricolage, Instrument, system-ui, sans-serif',
    somme = (v) => (NEO.pref.discret ? '•••' : B().eur0(v));
  const onde = (x, t) => {
    const c = V.c,
      a = (1.4 + 1.5 * bor(62 / 62, 0, 1) * (c.e > 0.8 ? 1 : 0.35)) * (1 + V.or * 1.5);
    return a * (sin(x * 0.045 + t * 1.7) + 0.6 * sin(x * 0.021 - t * 1.1));
  };
  // la surface sous le point x de l'écran : ton solde à cette date, plus le clapot
  const surface = (x, A) => {
    const c = V.c,
      t = pt(x),
      m = (c.x1 - c.x0) / c.w;
    return py(lu(A || V.D, t)) + onde(t * m, V.T);
  };
  function ciel(g, L, H) {
    const l = V.l,
      c = V.c,
      yh = c.yh,
      q = g.createLinearGradient(0, 0, 0, max(140, yh));
    q.addColorStop(0, css(l.haut));
    q.addColorStop(0.62, css(l.milieu));
    q.addColorStop(1, css(l.bas));
    g.fillStyle = q;
    g.fillRect(0, 0, L, H);
    // les étoiles
    if (l.et > 0.03) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 74; i++) {
        const x = grain(i) * L,
          y = grain(i + 200) * yh * 0.86;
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
      const R = jour ? 190 : 110,
        h = g.createRadialGradient(sx, sy, 2, sx, sy, R);
      [0.62, 0.3, 0.12, 0.03, 0].forEach((k2, i) =>
        h.addColorStop(i / 4, jour ? 'rgba(255,240,205,' + k2 * vis + ')' : 'rgba(210,228,255,' + k2 * 0.6 * vis + ')')
      );
      g.fillStyle = h;
      g.fillRect(sx - R, sy - R, 2 * R, 2 * R);
      g.globalAlpha = vis;
      g.fillStyle = jour ? '#fff3d6' : '#e9f1ff';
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
    V.astre = {x: sx, jour, vis};
  }
  function lointain(g, L, H) {
    const l = V.l,
      c = V.c,
      m = (c.x1 - c.x0) / c.w,
      def = c.vue * m,
      yh = c.yh;
    // les îles au loin, en deux plans ; celles de derrière bougent moins
    [
      [0.1, 0.62, 58, 0.0052, 0],
      [0.24, 0.4, 34, 0.0094, 90]
    ].forEach((p) => {
      g.fillStyle = css(m3(l.bas, [10, 40, 62], 1 - p[1]), 1);
      g.beginPath();
      g.moveTo(-10, yh + 6);
      for (let x = -10; x <= L + 12; x += 9) {
        const u = x + def * p[0] + p[4],
          h = p[2] * (0.62 * sin(u * p[3]) + 0.34 * sin(u * p[3] * 2.3 + 1.7) + 0.12 * sin(u * p[3] * 6.1)) - 4;
        g.lineTo(x, yh + 3 - max(0, h));
      }
      g.lineTo(L + 12, yh + 6);
      g.fill();
    });
    // la mer du fond
    const q = g.createLinearGradient(0, yh, 0, yh + 150);
    q.addColorStop(0, css(m3(l.bas, l.jour > 0.5 ? [40, 150, 175] : [24, 66, 98], 0.62)));
    q.addColorStop(1, css(m3([6, 54, 84], [3, 20, 38], l.nuit)));
    g.fillStyle = q;
    g.fillRect(0, yh, L, H - yh);
    // le reflet de l'astre
    const a = V.astre;
    if (a && a.vis > 0.05) {
      g.fillStyle = a.jour ? '#ffe9c0' : '#dbe8ff';
      for (let i = 0; i < 9; i++) {
        g.globalAlpha = 0.26 * a.vis * (1 - i / 10);
        const w = 26 + 9 * i + 8 * sin(V.T * 1.3 + i * 1.9);
        g.fillRect(a.x - w / 2, yh + 4 + i * 7, w, 2);
      }
      g.globalAlpha = 1;
    }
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
    g.font = POLICE(14, 600);
    g.textBaseline = 'alphabetic';
    g.textAlign = 'right';
    V.niveaux.forEach((n) => ecrire(g, somme(n[0]), V.c.x1 - 10, n[1] - 5, n[0] > 0 ? '#eef8fd' : '#ffb8a8'));
  }
  // sous zéro : le trou, du récif jusqu'à ce que tu devrais à la banque
  function trou(g, L) {
    const c = V.c,
      x0 = max(-8, px(0)),
      x1 = min(L + 8, px(V.P.N)),
      pts = [];
    for (let x = x0; x <= x1; x += 5) pts.push([x, max(c.yr + 1, py(lu(V.D, pt(x))))]);
    if (!pts.some((p) => p[1] > c.yr + 2)) return;
    const q = g.createLinearGradient(0, c.yr, 0, max(c.yr + 40, c.y1));
    q.addColorStop(0, 'rgba(255,104,84,.62)');
    q.addColorStop(1, 'rgba(160,32,40,.34)');
    g.beginPath();
    g.moveTo(x0, c.yr + 1);
    pts.forEach((p) => g.lineTo(p[0], p[1]));
    g.lineTo(x1, c.yr + 1);
    g.closePath();
    g.fillStyle = q;
    g.fill();
    g.beginPath();
    let d = false;
    pts.forEach((p) => {
      if (p[1] <= c.yr + 1.5) {
        d = false;
        return;
      }
      if (d) g.lineTo(p[0], p[1]);
      else g.moveTo(p[0], p[1]);
      d = true;
    });
    g.strokeStyle = '#ffb8a8';
    g.lineWidth = 2;
    g.stroke();
  }
  // un mot lisible sur n'importe quel ciel : un liseré sombre, puis le mot
  function ecrire(g, t, x, y, c) {
    g.lineJoin = 'round';
    g.lineWidth = 3.4;
    g.strokeStyle = 'rgba(3,18,34,.55)';
    g.strokeText(t, x, y);
    g.fillStyle = c;
    g.fillText(t, x, y);
  }
  function mer(g, L, H) {
    const l = V.l,
      c = V.c,
      pas = 6;
    let ht = 1e9;
    g.beginPath();
    g.moveTo(-8, H + 4);
    for (let x = -8; x <= L + 8; x += pas) {
      const y = surface(x);
      ht = min(ht, y);
      g.lineTo(x, y);
    }
    g.lineTo(L + 8, H + 4);
    g.closePath();
    const q = g.createLinearGradient(0, ht, 0, max(ht + 60, c.yr + 30)),
      j = l.jour * (1 - V.or * 0.6);
    q.addColorStop(0, css(m3([22, 84, 112], [48, 200, 205], j), c.e > 0.8 ? 0.88 : 1));
    q.addColorStop(0.3, css(m3([12, 58, 88], [20, 140, 170], j), c.e > 0.8 ? 0.96 : 1));
    q.addColorStop(1, css(m3([4, 26, 46], [6, 66, 98], j), 1));
    g.fillStyle = q;
    g.fill();
    // l'écume du bord
    g.beginPath();
    for (let x = -8; x <= L + 8; x += pas) {
      const y = surface(x);
      if (x < 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = 'rgba(255,255,255,' + (0.42 + 0.3 * j) + ')';
    g.lineWidth = 2;
    g.stroke();
  }
  function poissons(g) {
    // un poisson : 1 000 € devant toi
    const c = V.c,
      v = lu(V.D, V.t),
      n = min(40, floor(v / 1000 + 1e-6));
    if (c.e < 0.8 || n < 1 || V.vue != null) return;
    const xb = px(V.t),
      COUL = ['#ffd98a', '#ff9a88', '#bff6ea', '#ffffff', '#ffc48a'];
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1,
        ec = (24 + i * 9.5) * s + 16 * sin(V.T * (0.35 + 0.2 * grain(i)) + i * 2.1),
        x = xb + ec * bor((c.x1 - c.x0) / 700, 0.55, 1.4),
        h = surface(x) + 26,
        b = c.yr - 14;
      if (b - h < 10) continue;
      const y = mix(h, b, 0.08 + 0.86 * grain(i + 31)) + 3 * sin(V.T * 1.1 + i),
        dir = cos(V.T * (0.35 + 0.2 * grain(i)) + i * 2.1) * s > 0 ? s : -s,
        e = 0.9 + 0.5 * grain(i + 77);
      g.save();
      g.translate(x, y);
      g.scale(dir * e, e);
      g.globalAlpha = 0.84;
      g.fillStyle = COUL[i % COUL.length];
      g.beginPath();
      g.ellipse(0, 0, 7, 3.1, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(-5.5, 0);
      g.lineTo(-11, -3.6 + sin(V.T * 9 + i));
      g.lineTo(-11, 3.6 + sin(V.T * 9 + i));
      g.fill();
      g.fillStyle = '#04243a';
      g.fillRect(3.4, -1.4, 1.5, 1.5);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  function recif(g, L, H) {
    // zéro euro : la roche, les coraux, et les mois gravés dessous
    const c = V.c,
      l = V.l,
      m = (c.x1 - c.x0) / c.w,
      def = c.vue * m,
      j = 0.35 + 0.65 * l.jour,
      bosse = (x) => {
        const u = x + def;
        return 5 * sin(u * 0.06) + 3.4 * sin(u * 0.137 + 1.1) + 2 * sin(u * 0.31 + 0.4);
      },
      hr = c.e > 0.8 ? 1 : 0.5;
    g.beginPath();
    g.moveTo(-8, H + 4);
    for (let x = -8; x <= L + 8; x += 5) g.lineTo(x, c.yr + 2 - hr * abs(bosse(x)));
    g.lineTo(L + 8, H + 4);
    g.closePath();
    const q = g.createLinearGradient(0, c.yr - 8, 0, c.yr + 70);
    q.addColorStop(0, css([70 * j, 74 * j, 92 * j]));
    q.addColorStop(0.35, css([28 * j, 40 * j, 60 * j]));
    q.addColorStop(1, '#03131f');
    g.fillStyle = q;
    g.fill();
    if (c.e > 0.8) {
      // les coraux, posés toujours aux mêmes endroits
      const PAS = 46,
        k0 = floor((def - 20) / PAS),
        k1 = ceil((def + L + 20) / PAS);
      for (let k = k0; k <= k1; k++) {
        const x = k * PAS - def + 20 * grain(k),
          y = c.yr + 1 - abs(bosse(x)),
          t = 7 + 9 * grain(k + 9);
        g.strokeStyle = ['#ff8d78', '#ffb27a', '#c98bff', '#ff6f91', '#63dcc8'][floor(grain(k + 5) * 5)];
        g.globalAlpha = 0.35 + 0.5 * l.jour;
        g.lineWidth = 2.4;
        g.lineCap = 'round';
        g.beginPath();
        for (let b = -1; b <= 1; b++) {
          g.moveTo(x, y);
          g.quadraticCurveTo(x + b * 3, y - t * 0.6, x + b * (4 + 3 * grain(k + b + 3)), y - t * (b ? 0.8 : 1));
        }
        g.stroke();
      }
      g.globalAlpha = 1;
      g.lineCap = 'butt';
    }
  }
  function graver(g) {
    // la ligne de zéro et les dates
    const c = V.c,
      P2 = V.P,
      m = (c.x1 - c.x0) / c.w,
      t0 = max(0, floor(c.tg) - 1),
      t1 = min(P2.N, ceil(c.tg + c.w) + 1),
      y = c.yr + 27;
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
        g.fillRect(px(i), c.yr + 13, 1.5, 9);
        g.fillStyle = jan ? '#ffd98a' : '#d5e6ef';
        g.fillText(jan ? P2.mois[i].slice(0, 4) : MOIS_C[+P2.mois[i].slice(5) - 1], x, y);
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
        g.fillStyle = '#d5e6ef';
        g.fillText(q.slice(0, 4), x, y + 2);
      });
    }
  }
  function bateau(g, x, y, a, e, o) {
    const T = V.T,
      vent = o.vent;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(e, e);
    if (o.fantome) g.globalAlpha = o.alpha;
    // la grand-voile, gonflée quand ton argent monte, qui bat quand il descend
    const gonfle = vent > 0 ? 6 + 8 * vent : 3 + 2.4 * sin(T * 9),
      voile = () => {
        g.beginPath();
        g.moveTo(6, -66);
        g.quadraticCurveTo(-13 - gonfle, -40, -30, -15);
        g.quadraticCurveTo(-12, -12 + gonfle * 0.2, 4, -13);
        g.closePath();
      },
      foc = () => {
        g.beginPath();
        g.moveTo(7, -56);
        g.quadraticCurveTo(19 + gonfle * 0.4, -34, 31, -15);
        g.quadraticCurveTo(18, -17, 8, -15);
        g.closePath();
      };
    if (o.fantome) {
      g.fillStyle = 'rgba(222,244,255,.72)';
      voile();
      g.fill();
      foc();
      g.fill();
    } else {
      g.save();
      voile();
      g.clip();
      g.fillStyle = '#fff6e4';
      g.fillRect(-50, -70, 90, 70);
      g.fillStyle = '#ff8d78';
      g.fillRect(-50, -36, 90, 9);
      g.fillStyle = '#ffd98a';
      g.fillRect(-50, -27, 90, 5);
      g.restore();
      g.fillStyle = '#46f0d2';
      foc();
      g.fill();
    }
    // le mât et la bôme
    g.strokeStyle = o.fantome ? 'rgba(222,244,255,.85)' : '#7a4e2e';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(5, -6);
    g.lineTo(7, -69);
    g.moveTo(5, -13);
    g.lineTo(-31, -15);
    g.stroke();
    // la coque
    const coque = () => {
      g.beginPath();
      g.moveTo(-31, -10);
      g.quadraticCurveTo(-4, -4.5, 35, -14);
      g.quadraticCurveTo(25, 6, 8, 8);
      g.lineTo(-19, 7);
      g.quadraticCurveTo(-30, 3, -31, -10);
      g.closePath();
    };
    if (o.fantome) {
      g.fillStyle = 'rgba(222,244,255,.78)';
      coque();
      g.fill();
    } else {
      // celui qui barre
      g.fillStyle = '#5b3a24';
      g.beginPath();
      g.arc(-18, -21, 3.7, 0, 7);
      g.fill();
      g.fillStyle = '#ffd98a';
      g.fillRect(-21.5, -17.5, 7, 9.5);
      g.save();
      coque();
      g.clip();
      g.fillStyle = '#fdf7ea';
      g.fillRect(-40, -20, 80, 40);
      g.fillStyle = '#ff8d78';
      g.fillRect(-40, -1, 80, 3.4);
      g.fillStyle = '#0f7f94';
      g.fillRect(-40, 2.4, 80, 12);
      g.restore();
      // la flamme en tête de mât
      g.fillStyle = '#ff8d78';
      g.beginPath();
      g.moveTo(7, -69);
      g.quadraticCurveTo(-1, -72 + 2 * sin(T * 7), -11, -68 + 2.6 * sin(T * 7 + 1));
      g.lineTo(7, -63.5);
      g.fill();
      if (V.l.nuit > 0.3) {
        const h = g.createRadialGradient(-8, -18, 1, -8, -18, 40);
        h.addColorStop(0, 'rgba(255,214,140,' + 0.62 * V.l.nuit + ')');
        h.addColorStop(1, 'rgba(255,214,140,0)');
        g.fillStyle = h;
        g.fillRect(-50, -60, 84, 84);
        g.fillStyle = '#ffe9b8';
        g.beginPath();
        g.arc(-8, -18, 2.4, 0, 7);
        g.fill();
      }
    }
    g.restore();
  }
  const pente = (A, x) => bor(atan2(surface(x + 15, A) - surface(x - 15, A), 30), -0.62, 0.62);
  function fantome(g, L) {
    // la route de ton agent, puis son bateau
    const c = V.c,
      P2 = V.P;
    if (V.stade === 'port') return;
    g.strokeStyle = 'rgba(214,240,255,.62)';
    g.lineWidth = 2;
    g.setLineDash([3, 7]);
    g.beginPath();
    let d = false;
    for (let x = max(-8, px(0)); x <= min(L + 8, px(P2.N)); x += 7) {
      const y = py(lu(V.G, pt(x)));
      if (d) g.lineTo(x, y);
      else g.moveTo(x, y);
      d = true;
    }
    g.stroke();
    g.setLineDash([]);
    const x = px(V.t) + (c.e > 0.8 ? 6 : 0),
      y = py(lu(V.G, V.t)),
      ecart = lu(V.G, V.t) - lu(V.D, V.t);
    if (abs(ecart) < 1 && V.t < 0.5) return;
    if (y - 62 * c.e * 0.84 < c.y0 - 12) {
      // trop haut pour l'écran : une flèche dit où il est
      const X2 = bor(x, c.x0 + 90, c.x1 - 90);
      g.fillStyle = 'rgba(222,244,255,.92)';
      g.beginPath();
      g.moveTo(X2, c.y0 + 2);
      g.lineTo(X2 - 8, c.y0 + 13);
      g.lineTo(X2 + 8, c.y0 + 13);
      g.fill();
      g.font = POLICE(14, 700);
      g.textAlign = 'center';
      ecrire(g, 'Ton agent', X2, c.y0 + 30, '#e8f6ff');
      return;
    }
    const b = min(y, c.yr - 5) + (NEO.reduit ? 0 : 1.6 * sin(V.T * 1.5 + 2));
    bateau(g, x, b - 5 * c.e, pente(V.G, x) * 0.7, c.e * 0.84, {
      fantome: 1,
      alpha: 0.74,
      vent: lu(V.G, V.t + 0.5) >= lu(V.G, V.t) ? 0.6 : -1
    });
    if (c.e > 0.8 && abs(b - V.yb) > 74) {
      g.font = POLICE(14, 700);
      g.textAlign = 'left';
      let X2 = min(x + 34, c.x1 - 74),
        Y2 = b - 40 * c.e;
      // le nom de la prochaine bouée passe au même endroit : celui de ton agent monte d'une ligne
      const q = prochaine();
      if (q) {
        const xq = px(q.i) + 64,
          cq = bor(xq, c.x0 + 80, c.x1 + 60),
          mq = g.measureText(q.titre).width / 2 + 10,
          yq = min(surface(xq), c.yr + 2) - 48;
        if (xq < c.x1 + 40 && abs(Y2 - yq) < 22 && X2 + 76 > cq - mq && X2 < cq + mq) Y2 = yq - 24;
      }
      ecrire(g, 'Ton agent', X2, Y2, '#e8f6ff');
    }
  }
  function balises(g, passees) {
    const c = V.c,
      P2 = V.P,
      pr = prochaine();
    if (V.stade === 'port') return;
    const grand = c.e > 0.8,
      vus = {};
    P2.bouees.forEach((b, n) => {
      const x = px(b.i) + (grand ? 64 + 20 * (vus[b.i] = (vus[b.i] || 0) + 1) - 20 : 0);
      if (x < c.x0 - 30 || x > c.x1 + 40) return;
      const fait = V.C[b.id] != null,
        ici = V.k === b,
        y = min(surface(x), c.yr + 2);
      if (!grand) {
        if (passees) return;
        g.beginPath();
        g.arc(x, y - 1, ici ? 7.5 : 5, 0, 7);
        g.fillStyle = fait ? '#46f0d2' : ici ? '#fff' : 'rgba(255,141,120,.95)';
        g.fill();
        g.strokeStyle = 'rgba(3,18,34,.7)';
        g.lineWidth = 1.6;
        g.stroke();
        return;
      }
      if (fait !== !!passees || (fait && b.i < 0.5)) return;
      const pen = 0.12 * sin(V.T * 1.6 + n);
      g.save();
      g.translate(x, y + 5);
      g.rotate(pen + pente(V.D, x) * 0.4);
      // le halo de la prochaine
      if (!fait && b === pr) {
        const h = g.createRadialGradient(0, -34, 2, 0, -34, 46);
        h.addColorStop(0, 'rgba(255,190,120,' + (0.5 + 0.18 * sin(V.T * 2.6)) + ')');
        h.addColorStop(1, 'rgba(255,190,120,0)');
        g.fillStyle = h;
        g.fillRect(-46, -80, 92, 92);
      }
      g.fillStyle = fait ? '#3fcfb8' : '#ff6f59';
      g.beginPath();
      g.moveTo(-13, 0);
      g.lineTo(-6, -28);
      g.lineTo(6, -28);
      g.lineTo(13, 0);
      g.quadraticCurveTo(0, 6, -13, 0);
      g.fill();
      g.fillStyle = '#fff6e4';
      g.beginPath();
      g.moveTo(-10.7, -9);
      g.lineTo(-8.4, -18);
      g.lineTo(8.4, -18);
      g.lineTo(10.7, -9);
      g.fill();
      g.fillStyle = fait ? '#d9fff7' : '#ffe3a6';
      g.beginPath();
      g.arc(0, -33, 4.6, 0, 7);
      g.fill();
      g.restore();
      if (!fait && b === pr) {
        g.font = POLICE(14, 700);
        g.textAlign = 'center';
        ecrire(g, b.titre, bor(x, c.x0 + 80, c.x1 + 60), y - 48, '#fff');
      }
    });
  }
  function terre(g, x, y, v, e, port2) {
    // une île : une bande de sable, puis de l'herbe, puis une maison ; plus tu arrives haut, plus elle est grande
    const n = v < 0 ? 0 : v < 5000 ? 1 : v < 15000 ? 2 : v < 30000 ? 3 : v < 60000 ? 4 : 5,
      l = [34, 60, 92, 124, 150, 178][n],
      j = 0.42 + 0.58 * V.l.jour,
      c3 = (a, b, c) => css([a * j, b * j, c * j]);
    g.save();
    g.translate(x, y);
    g.scale(e, e);
    if (!n) {
      g.fillStyle = c3(92, 96, 112);
      g.beginPath();
      g.moveTo(-34, 6);
      g.lineTo(-20, -12);
      g.lineTo(-8, -4);
      g.lineTo(6, -19);
      g.lineTo(20, -6);
      g.lineTo(34, 6);
      g.fill();
      g.restore();
      return;
    }
    g.fillStyle = c3(247, 224, 170);
    g.beginPath();
    g.ellipse(0, 6, l, 15 + n * 2, 0, PI, 2 * PI);
    g.fill();
    if (n > 1) {
      g.fillStyle = c3(74, 158, 96);
      g.beginPath();
      g.moveTo(-l * 0.74, -4);
      g.quadraticCurveTo(-l * 0.36, -16 - n * 9, 0, -12 - n * 6);
      g.quadraticCurveTo(l * 0.42, -20 - n * 7, l * 0.76, -4);
      g.closePath();
      g.fill();
    }
    const palme = (a, b, h, s) => {
      g.strokeStyle = c3(122, 84, 52);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(a, b);
      g.quadraticCurveTo(a + 4 * s, b - h * 0.6, a + 9 * s, b - h);
      g.stroke();
      g.strokeStyle = c3(46, 140, 84);
      g.lineWidth = 3.4;
      g.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        const w = -PI + (k * PI) / 5 + 0.05 * sin(V.T * 1.4 + k);
        g.beginPath();
        g.moveTo(a + 9 * s, b - h);
        g.quadraticCurveTo(a + 9 * s + cos(w) * 12, b - h + sin(w) * 13 - 4, a + 9 * s + cos(w) * 22, b - h + sin(w) * 9 + 5);
        g.stroke();
      }
      g.lineCap = 'butt';
    };
    palme(-l * 0.52, -4, 40 + n * 3, -1);
    if (n > 1) palme(l * 0.56, -4, 36 + n * 3, 1);
    if (n > 3) palme(-l * 0.3, -12, 46, 1);
    if (n > 1) {
      // la case, puis la maison
      const w = [0, 0, 26, 36, 46, 56][n],
        h = [0, 0, 17, 21, 24, 30][n],
        b = -10 - n * 4;
      g.fillStyle = c3(255, 244, 222);
      g.fillRect(-w / 2, b - h, w, h);
      g.fillStyle = c3(232, 92, 74);
      g.beginPath();
      g.moveTo(-w / 2 - 6, b - h);
      g.lineTo(-w * 0.2, b - h - 13 - n);
      g.lineTo(w * 0.2, b - h - 13 - n);
      g.lineTo(w / 2 + 6, b - h);
      g.fill();
      g.fillStyle = V.l.nuit > 0.4 ? '#ffd27a' : c3(42, 140, 152);
      g.fillRect(-w * 0.34, b - h * 0.74, w * 0.2, h * 0.4);
      g.fillRect(w * 0.14, b - h * 0.74, w * 0.2, h * 0.4);
      g.fillStyle = c3(120, 74, 48);
      g.fillRect(-w * 0.08, b - h * 0.6, w * 0.16, h * 0.6);
    }
    if (n > 2 || port2) {
      // le ponton
      const s = port2 ? 1 : -1;
      g.strokeStyle = c3(140, 98, 62);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(s * l * 0.8, -1);
      g.lineTo(s * (l + 34), -1);
      for (let k = 0; k < 4; k++) {
        g.moveTo(s * (l * 0.86 + k * 13), -1);
        g.lineTo(s * (l * 0.86 + k * 13), 10);
      }
      g.stroke();
    }
    g.restore();
  }
  function pluie(g, L, H) {
    if (V.or < 0.1 || NEO.reduit) return;
    g.strokeStyle = 'rgba(214,232,246,' + 0.34 * V.or + ')';
    g.lineWidth = 1.3;
    g.beginPath();
    for (let i = 0; i < 64; i++) {
      const x = ((grain(i) * (L + 160) - V.T * 120 * (0.8 + 0.4 * grain(i + 50))) % (L + 160)) + (V.T ? 0 : 0),
        y = (grain(i + 90) * H + V.T * 620 * (0.8 + 0.4 * grain(i + 50))) % H,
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
  function sillage(g, xb) {
    if (!V.joue && V.stade === 'mer') return;
    if (V.c.e < 0.8 || NEO.reduit) return;
    g.fillStyle = '#fff';
    const l = 104 * V.c.e;
    for (let i = 0; i < 13; i++) {
      const d = (V.T * 66 * (V.vit > 2 ? 2 : 1) + i * (l / 13)) % l,
        x = xb - 24 * V.c.e - d,
        k = 1 - d / l;
      g.globalAlpha = 0.62 * k * k;
      g.beginPath();
      g.ellipse(x, surface(x) + 1, 1.5 + 5 * (1 - k), 1 + 1.1 * (1 - k), 0, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  function dessiner() {
    const g = V.g,
      L = V.L,
      H = V.H,
      c = V.c;
    if (!g || !L) return;
    const xb = px(V.t),
      moi = lu(V.D, V.t);
    // l'horizon suit ta hauteur, doucement
    const yh = bor(py(moi) - 6, c.y0 + 60, c.yr - 6);
    c.yh = c.yh == null || NEO.reduit ? yh : suivre(c.yh, yh, V.dt || 0.016, 2.4);
    g.setTransform(V.d, 0, 0, V.d, 0, 0);
    ciel(g, L, H);
    annees(g);
    lointain(g, L, H);
    oiseaux(g);
    reperes(g);
    // le port de départ et l'île d'arrivée
    const m = (c.x1 - c.x0) / c.w,
      ei = c.e * (c.e > 0.8 ? 1 : 0.62);
    let x = px(0) - 118 * ei;
    if (x > -240) terre(g, x, min(surface(x), c.yr), 16000, ei, true);
    x = px(V.P.N) + 128 * ei;
    if (x < L + 260) terre(g, x, min(surface(x), c.yr), V.D[V.D.length - 1], ei, false);
    balises(g, true);
    // le bateau : posé sur l'eau, ou sur le récif quand il n'y en a plus
    const y = min(surface(xb), c.yr - 5),
      sec = surface(xb) > c.yr - 5,
      vent = bor((lu(V.D, V.t + 0.6) - moi) * c.s * 0.05, -1, 1);
    V.yb = y;
    bateau(g, xb, y - 4 * c.e, sec ? -0.24 : pente(V.D, xb) * 0.86, c.e, {vent: sec ? -1 : vent});
    mer(g, L, H);
    sillage(g, xb);
    poissons(g);
    fantome(g, L);
    recif(g, L, H);
    trou(g, L);
    balises(g);
    graver(g);
    sommes(g);
    pluie(g, L, H);
    // le haut s'assombrit : les chiffres se lisent à toute heure
    const q = g.createLinearGradient(0, 0, 0, c.y0 + 40);
    q.addColorStop(0, 'rgba(3,18,34,.62)');
    q.addColorStop(1, 'rgba(3,18,34,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, L, c.y0 + 40);
    void m;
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
    // la mer prend sa nouvelle forme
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
      v = round(moi),
      e = round(lu(ile ? V.Gc : V.G, t) - moi),
      cle2 = d + v + e + NEO.pref.discret;
    if (cle2 === V.cle || V.stade === 'port') return;
    V.cle = cle2;
    $('tv-date').textContent = d;
    const z = $('tv-v');
    z.innerHTML = P0(v);
    z.classList.toggle('neg', v < 0);
    $('tv-lui').innerHTML = abs(e) < 1 ? 'Ton agent est à côté de toi' : 'Ton agent : ' + P0(abs(e)) + (e > 0 ? ' de plus' : ' de moins');
    const i = $('tv-ici');
    if (i) i.style.transform = 'translateX(' + (bor(t / V.P.N, 0, 1) * (V.fl || 0)).toFixed(1) + 'px)';
    const f = $('tv-fil');
    if (f) {
      f.setAttribute('aria-valuenow', round(t));
      f.setAttribute('aria-valuetext', d + ' : ' + (NEO.pref.discret ? 'montant caché' : B().eur0(v)));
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
    // une bouée atteinte pendant cette image a déjà pu demander la suivante : une seule boucle, jamais deux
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
    V.P.bouees.forEach((b) => {
      const x = (b.i / N) * l;
      g.beginPath();
      g.arc(bor(x, 4, l - 4), Y(lu(V.Dc, b.i)), 3.6, 0, 7);
      g.fillStyle = V.C[b.id] != null ? '#46f0d2' : '#ff8d78';
      g.fill();
      g.strokeStyle = 'rgba(3,18,34,.9)';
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
    '<div class="tv" id="tv" data-s="port"><canvas class="tv-toile" id="tv-toile" role="img" aria-label="Un bateau sur la mer : la hauteur de l\'eau est ton argent, le récif est à zéro euro"></canvas>' +
    '<div class="tv-haut" id="tv-haut" hidden><p id="tv-date"></p><b id="tv-v"></b><p id="tv-lui"></p></div>' +
    '<div class="tv-dire" id="tv-dire" aria-live="polite"></div>' +
    '<section class="tv-port" id="tv-port" aria-labelledby="tv-nom"></section>' +
    '<section class="tv-quai" id="tv-quai" aria-labelledby="tv-titre" hidden></section>' +
    '<div class="tv-bas" id="tv-bas" hidden><div class="tv-fil" id="tv-fil" role="slider" tabindex="0" aria-label="La date affichée" aria-valuemin="0" aria-valuemax="1" aria-valuenow="0"><canvas></canvas><i id="tv-ici"></i></div>' +
    '<div class="tv-cmd"><button type="button" class="tv-jouer" id="tv-jouer" data-tv="jouer" aria-label="Repartir"></button><button type="button" class="d-bt" id="tv-vite" data-tv="filer">' +
    NEO.svg(TRACES.bouee, 20) +
    '<span>Prochaine bouée</span></button></div></div></div>';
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
          const nom = 'Ma traversée du ' + B().fjs(NEO.M.today);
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
      // de retour d'une fiche : la même mer, au même endroit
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
      titre: 'La traversée',
      entete: '<h2 class="u-sr">La traversée</h2>',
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
