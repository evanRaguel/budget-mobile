'use strict';
/* Les chapitres de ta vie : les époques trouvées par le calcul (epoques.js), en images, en phrases et en preuves.
   Un ruban (ton solde, coupé là où ta vie change), un réglage de 2 à 12 chapitres, des couvertures dessinées dans la cité, et une fiche par chapitre.
   Aucune phrase n'est écrite à la main : chacune sort d'un calcul, et chaque coupure montre ce qui a changé. */
(function () {
  const NEO = window.NEO,
    C = window.CITE,
    EP = window.EPOQUES,
    B = () => window.BUDGET,
    P = (v, o) => NEO.prix(v, o),
    $ = (id) => document.getElementById(id);
  const {sin, cos, abs, min, max, floor, round, PI, exp} = Math;
  const bor = (v, a, b) => max(a, min(b, v)),
    e = (s) => B().esc(s),
    nb = (v) => String(round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const S = {nb: null, sel: 0, L: [], C: [], de: null, anime: 0, el: null, X: null};
  const maj = (t) => String(t).replace(/^./, (c) => c.toUpperCase());
  const an = (d) => B().fj(d) + ' ' + d.slice(0, 4);
  const dates = (c) =>
    c.derniere ? 'depuis le ' + an(c.a) : (c.a.slice(0, 4) === c.b.slice(0, 4) ? B().fj(c.a) : an(c.a)) + ' au ' + an(c.b);
  const liste = () => EP.liste(NEO.M, S.nb || undefined);

  /* ---------- les couvertures : la ville au milieu de chaque époque, dessinée quand l'écran se repose ---------- */
  const IMG = new Map(),
    W = 480,
    H = 600;
  let file = [],
    A = null,
    repos = 0,
    enCours = false;
  function jourImage(c) {
    // le moment où la ville de ce chapitre est la plus bâtie
    const L = c.L.filter((x) => x.v < 0),
      poids = L.map((x) => min(60, -x.v * 0.32) + 4);
    let a = 0,
      s = 0,
      mieux = -1,
      jour = c.ja + 12;
    L.forEach((x, k) => {
      s += poids[k];
      while (L[a].j < x.j - 42) {
        s -= poids[a];
        a++;
      }
      if (s > mieux && x.j >= c.ja + 14) {
        mieux = s;
        jour = x.j;
      }
    });
    return bor(jour - NEO.T.d0 + 6, 0, NEO.T.auj);
  }
  function couverture(c, f) {
    // c = null : l'affiche du film, toute la ville d'un seul regard
    const j = c ? jourImage(c) : NEO.T.auj,
      cle = (c ? j : 'affiche') + '|' + NEO.M.today;
    if (IMG.has(cle)) {
      f(IMG.get(cle));
      return;
    }
    const q = {j, cle, f, i: c ? c.i : 0, tout: !c};
    if (c) file.push(q);
    else file.unshift(q);
    if (!enCours) {
      enCours = true;
      setTimeout(pousser, 120);
    }
  }
  function lumiere(E, pl, j, i, tout) {
    // même lumière que le film : 18 h, là où tu étais ; la caméra regarde un peu de côté
    Object.assign(E, tout ? {L: 760, H: 460} : {L: W, H});
    if (tout) {
      // la dernière image du film
      const z = -j * C.PAS - 84,
        x = C.milieu(z) + 30;
      Object.assign(E, {
        S: j + C.HALTE + 1,
        solde: pl.T.A[j],
        niv: C.niveau(pl.T.A[j]),
        orage: 0,
        T: 7,
        sansSignes: true,
        bru: 4.6e-7,
        j0: 0,
        j1: j + 1
      });
      C.eclairer(E, pl, j);
      E.cam.o = [x, 56, z];
      E.cam.c = [x - 10, 41, z + 100];
      E.cam.fov = (46 * PI) / 180;
      E.cam.r = 0;
      return E;
    }
    const R = 104,
      z = -j * C.PAS + R,
      cote = i % 2 ? 1 : -1,
      lacet = cote * (0.16 + 0.09 * ((i * 7) % 3)),
      y = 13 + (i % 3) * 5;
    E.S = j;
    E.solde = pl.T.A[j];
    E.niv = C.niveau(E.solde);
    E.orage = E.solde < 0 ? 0.75 : 0;
    E.T = 3 + i * 5;
    E.sansSignes = true;
    E.bru = 2.1e-6;
    C.eclairer(E, pl, j);
    if (E.orage) E.soir = max(E.soir, 0.6);
    E.cam.o = [C.milieu(z) * 0.95 - cote * 8, y, z];
    E.cam.c = [E.cam.o[0] + sin(lacet) * 100, y - 2 - (i % 3) * 2.5, z - cos(lacet) * 100];
    E.cam.fov = (58 * PI) / 180;
    E.cam.r = 0;
    E.j0 = max(0, floor(j - (R + 10) / C.PAS));
    E.j1 = j + 1;
    return E;
  }
  function pousser() {
    if (!file.length) {
      enCours = false;
      clearTimeout(repos);
      repos = setTimeout(ranger, 5000);
      return;
    }
    if (!NEO.M || document.hidden || (NEO.fige && NEO.fige())) {
      setTimeout(pousser, 700);
      return;
    }
    const pl = C.plan(NEO.M);
    if (!A) {
      A = {
        cv: document.createElement('canvas'),
        E: C.etat(pl),
        pl,
        sc: null,
        ch: window.SANSGL || pl.bati ? null : C.chantier(pl),
        pret: false
      };
      Object.assign(A.E, {L: W, H, d: 1, ombres: true, reflets: true});
    }
    if (A.ch) {
      if (A.ch.avancer(7) < 1) {
        setTimeout(pousser, 24);
        return;
      }
      pl.bati = A.ch.finir();
      A.ch = null;
      setTimeout(pousser, 60);
      return;
    }
    if (!A.pret) {
      try {
        A.sc = window.SANSGL ? null : C.creer(A.cv, pl, pl.bati);
      } catch (x) {
        A.sc = null;
      }
      if (!A.sc && !A.cv.getContext('2d')) A.cv = document.createElement('canvas');
      A.pret = true;
      setTimeout(pousser, 80);
      return;
    }
    const q = file.shift(),
      E = lumiere(A.E, pl, bor(q.j, 0, pl.jours - 1), q.i, q.tout);
    if (A.sc) A.sc.dessiner(E);
    else NEO.film.plat(Object.assign(A, {S: E.S, boites: []}));
    A.cv.toBlob(
      (bl) => {
        const u = bl ? URL.createObjectURL(bl) : '';
        IMG.set(q.cle, u);
        q.f(u);
        file = file.filter((x) => {
          if (x.cle !== q.cle) return true;
          x.f(u);
          return false;
        });
        setTimeout(pousser, 70);
      },
      'image/jpeg',
      0.84
    );
  }
  function ranger() {
    if (A && !file.length) {
      if (A.sc) A.sc.detruire();
      A = null;
    }
  }

  /* ---------- le ruban : ton solde, coupé en chapitres ---------- */
  function ruban() {
    const z = $('ch-ruban'),
      cv = z && z.querySelector('canvas');
    if (!cv) return;
    const l = z.clientWidth,
      h = 104,
      d = min(2, window.devicePixelRatio || 1),
      T = NEO.T,
      n = T.auj + 1,
      K = T.A;
    if (l < 60) return;
    if (cv.width !== round(l * d)) {
      cv.width = round(l * d);
      cv.height = h * d;
      cv.style.height = h + 'px';
    }
    const g = cv.getContext('2d'),
      premier = max(0, S.L[0].ja - T.d0),
      X = (j) => ((j - premier) / (n - 1 - premier)) * l;
    let ma = 100,
      mi = -1;
    for (let i = premier; i < n; i++) {
      ma = max(ma, K[i]);
      mi = min(mi, K[i]);
    }
    const y0 = h - 16,
      Y = (v) => (v >= 0 ? y0 - Math.sqrt(v / ma) * (y0 - 32) : y0 + Math.sqrt(v / mi) * 14);
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, l, h);
    const coupes = S.C,
      sel = S.sel;
    coupes.forEach((x0, k) => {
      // chaque chapitre : son morceau de courbe, plus clair s'il est choisi
      const x1 = k + 1 < coupes.length ? coupes[k + 1] : l,
        on = k === sel;
      g.save();
      g.beginPath();
      g.rect(x0 + (k ? 1.5 : 0), 0, max(1, x1 - x0 - 1.5), h);
      g.clip();
      if (on) {
        g.fillStyle = 'rgba(255,255,255,.10)';
        g.fillRect(x0, 0, x1 - x0, h);
      }
      g.beginPath();
      g.moveTo(x0, y0);
      for (let x = x0; x <= x1 + 1; x += 1) g.lineTo(x, Y(K[bor(round(premier + (x / l) * (n - 1 - premier)), 0, n - 1)]));
      g.lineTo(x1, y0);
      g.closePath();
      const f = g.createLinearGradient(0, 24, 0, y0);
      f.addColorStop(0, on ? '#46f0d2' : 'rgba(124,196,255,.75)');
      f.addColorStop(1, on ? 'rgba(70,240,210,.45)' : 'rgba(124,196,255,.25)');
      g.save();
      g.clip();
      g.fillStyle = f;
      g.fillRect(x0, 0, x1 - x0, y0);
      g.fillStyle = '#ff8d78';
      g.fillRect(x0, y0, x1 - x0, h - y0);
      g.restore();
      g.restore();
      if (k) {
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.fillRect(x0 - 0.5, 20, 1, h - 20);
      }
      if (x1 - x0 > 15 || on) {
        g.fillStyle = on ? '#46f0d2' : '#cfe3ee';
        g.font = '700 14px Instrument, system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(String(k + 1), bor((x0 + x1) / 2, 7, l - 7), 14);
      }
    });
  }
  function couper(anime) {
    // les coupures glissent vers leur nouvelle place
    const z = $('ch-ruban');
    if (!z) return;
    const l = z.clientWidth,
      T = NEO.T,
      premier = max(0, S.L[0].ja - T.d0),
      but = S.L.map((c) => ((c.ja - T.d0 - premier) / (T.auj - premier)) * l),
      de = S.C;
    cancelAnimationFrame(S.anime);
    if (!anime || NEO.reduit || !de.length) {
      S.C = but;
      ruban();
      return;
    }
    const dep = but.map((x) => de.reduce((a, v) => (abs(v - x) < abs(a - x) ? v : a), de[0])),
      t0 = performance.now();
    const pas = (t) => {
      const u = bor((t - t0) / 420, 0, 1),
        k = 1 - (1 - u) ** 3;
      S.C = but.map((x, i) => dep[i] + (x - dep[i]) * k);
      ruban();
      if (u < 1) S.anime = requestAnimationFrame(pas);
    };
    S.anime = requestAnimationFrame(pas);
  }

  /* ---------- le bloc ---------- */
  const chiffre = (c) => P(c.parMois, {rond: 1}) + '<small> par mois</small>';
  const carteDe = (c) =>
    '<button type="button" class="ch-c" data-act="chapitre" data-k="' +
    c.i +
    '"><span class="ch-img"></span><em>' +
    (c.i + 1) +
    '</em><b>' +
    e(c.titre) +
    '</b><span class="ch-d">' +
    dates(c) +
    '</span><strong>' +
    chiffre(c) +
    '</strong></button>';
  function rendre(el, M) {
    S.el = el;
    if (!el._pret || S.X !== NEO.base(M)) {
      S.X = NEO.base(M);
      S.L = liste();
      S.C = [];
      S.sel = min(S.sel, S.L.length - 1);
      const q = EP.nombre(M);
      el._pret = true;
      el.innerHTML =
        '<div class="n-carte ch-carte"><h2>Les chapitres de ta vie</h2><p class="n-note">Le calcul cherche seul où ta vie change : les lieux, l\'argent qui arrive, ce que tu achètes. Personne ne lui a donné de date.</p>' +
        '<button type="button" class="ch-film" data-act="film"><span class="ch-img" id="ch-affiche"></span><i>' +
        NEO.svg(
          '<path d="M8 5.200v13.600a.8.800 0 001.200.7l11-6.800a.8.800 0 000-1.400l-11-6.800a.8.800 0 00-1.200.7z" fill="currentColor" stroke="none"/>',
          28
        ) +
        '</i><b>Le film</b><span>' +
        nb(M.ops.length) +
        ' opérations en 60 secondes</span></button>' +
        '<button type="button" class="ch-recit" data-act="recit"><canvas id="ch-points" aria-hidden="true"></canvas><b>Ton histoire en points</b><span>Chaque point est une opération. Ils se rangent autrement à chaque carte.</span></button>' +
        '<div class="ch-ruban" id="ch-ruban" role="slider" tabindex="0" aria-label="Chapitre choisi" aria-valuemin="1"><canvas aria-hidden="true"></canvas></div><button type="button" class="ch-lu" id="ch-lu" data-act="chapitre-lu"></button>' +
        '<div class="ch-liste" id="ch-liste" role="list" aria-label="Les chapitres"></div>' +
        '<div class="ch-regle"><button type="button" class="n-rond" data-act="ch-moins" aria-label="Moins de chapitres">' +
        NEO.svg('<path d="M5 12h14"/>', 20) +
        '</button><input type="range" id="ch-nb" min="' +
        q.min +
        '" max="' +
        q.max +
        '" step="1" aria-label="Nombre de chapitres"><button type="button" class="n-rond" data-act="ch-plus" aria-label="Plus de chapitres">' +
        NEO.svg(NEO.IC.plus, 20) +
        '</button></div><p class="ch-regle-t" id="ch-regle-t" aria-live="polite"></p></div>';
      brancher(el);
    }
    remplir(false);
  }
  function remplir(anime) {
    const q = EP.nombre(NEO.M),
      k = S.nb || q.auto,
      z = $('ch-liste'),
      i = $('ch-nb');
    i.value = k;
    i.style.setProperty('--k', (((k - q.min) / (q.max - q.min)) * 100).toFixed(1) + '%');
    i.setAttribute('aria-valuetext', k + ' chapitres' + (k === q.auto ? ', le réglage du calcul' : ''));
    $('ch-regle-t').innerHTML =
      '<b>' +
      k +
      ' chapitres.</b> ' +
      (k === q.auto
        ? "C'est le plus grand nombre où chaque coupure tient face au hasard."
        : k < q.auto
          ? 'Seulement les plus grands changements.'
          : 'Plus de détail, avec des coupures moins sûres.');
    z.innerHTML = S.L.map((c) => '<div role="listitem">' + carteDe(c) + '</div>').join('');
    $('ch-ruban').setAttribute('aria-valuemax', S.L.length);
    affiche();
    const pts = $('ch-points');
    if (pts && NEO.recit) {
      const f = () => {
        if (pts.isConnected) NEO.recit.vignette(pts);
      };
      if (document.fonts && document.fonts.load) document.fonts.load('800 100px Bricolage').then(f, f);
      else f();
    }
    z.querySelectorAll('.ch-c').forEach((b, n) =>
      couverture(S.L[n], (u) => {
        if (u && b.isConnected) {
          const s = b.querySelector('.ch-img');
          s.style.backgroundImage = 'url(' + u + ')';
          s.classList.add('la');
        }
      })
    );
    couper(anime);
    choisir(bor(S.sel, 0, S.L.length - 1), !anime);
  }
  const affiche = () =>
    couverture(null, (u) => {
      const s = $('ch-affiche');
      if (u && s) {
        s.style.backgroundImage = 'url(' + u + ')';
        s.classList.add('la');
      }
    });
  let ecoute = true;
  function choisir(k, calme) {
    S.sel = k;
    const c = S.L[k],
      z = $('ch-ruban'),
      l = $('ch-liste');
    if (!c || !z) return;
    z.setAttribute('aria-valuenow', k + 1);
    z.setAttribute('aria-valuetext', 'chapitre ' + (k + 1) + ', ' + c.titre + ', ' + dates(c));
    $('ch-lu').innerHTML =
      '<span><b>' +
      (k + 1) +
      '. ' +
      e(c.titre) +
      '</b><small>' +
      maj(dates(c)) +
      ', ' +
      B().plural(c.nb, 'opération') +
      '</small></span>' +
      NEO.svg(NEO.IC.suite, 18);
    l.querySelectorAll('.ch-c').forEach((b, i) => b.classList.toggle('on', i === k));
    ruban();
    if (!calme) {
      const b = l.children[k];
      if (b) {
        ecoute = false;
        l.scrollTo({left: b.offsetLeft - 18, behavior: NEO.reduit ? 'auto' : 'smooth'});
        clearTimeout(S.rend);
        S.rend = setTimeout(() => {
          ecoute = true;
        }, 500);
      }
    }
  }
  let tour = 0;
  function regler(k) {
    // les coupures se recalculent quand le doigt s'arrête
    const q = EP.nombre(NEO.M),
      i = $('ch-nb'),
      v = bor(k, q.min, q.max);
    i.value = v;
    i.style.setProperty('--k', (((v - q.min) / (q.max - q.min)) * 100).toFixed(1) + '%');
    $('ch-regle-t').innerHTML = '<b>' + v + ' chapitres</b>';
    const moi = ++tour;
    setTimeout(() => {
      if (moi !== tour) return;
      const garde = S.L[S.sel] ? (S.L[S.sel].ja + S.L[S.sel].jb) / 2 : 0;
      S.nb = v === q.auto ? null : v;
      S.L = liste();
      S.sel = max(
        0,
        S.L.findIndex((c) => garde >= c.ja && garde < c.jb)
      );
      remplir(true);
    }, 90);
  }
  function brancher(el) {
    const z = $('ch-ruban'),
      l = $('ch-liste'),
      i = $('ch-nb');
    let bas = false;
    const ou = (ev) => {
      const r = z.getBoundingClientRect(),
        x = ev.clientX - r.left;
      let k = 0;
      S.C.forEach((c, n) => {
        if (x >= c) k = n;
      });
      if (k !== S.sel) choisir(k);
    };
    z.addEventListener('pointerdown', (ev) => {
      bas = true;
      ou(ev);
    });
    z.addEventListener('pointermove', (ev) => {
      if (bas || ev.pointerType === 'mouse') ou(ev);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) =>
      z.addEventListener(t, () => {
        bas = false;
      })
    );
    z.addEventListener('keydown', (ev) => {
      const d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3, Home: -99, End: 99}[ev.key];
      if (d) {
        ev.preventDefault();
        ev.stopPropagation();
        choisir(bor(S.sel + d, 0, S.L.length - 1));
      } else if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        ev.stopPropagation();
        fiche(S.sel);
      }
    });
    l.addEventListener(
      'scroll',
      () => {
        // le ruban suit la page que l'on feuillette
        if (!ecoute) return;
        const m = l.scrollLeft + l.clientWidth * 0.42;
        let k = 0;
        [...l.children].forEach((b, n) => {
          if (b.offsetLeft <= m) k = n;
        });
        if (l.scrollLeft + l.clientWidth >= l.scrollWidth - 4) k = S.L.length - 1;
        if (l.scrollLeft < 4) k = min(S.sel, 1) ? 0 : S.sel;
        if (k !== S.sel) choisir(k, true);
      },
      {passive: true}
    );
    i.addEventListener('input', () => regler(+i.value));
    if (window.ResizeObserver)
      new ResizeObserver(() => {
        if (S.L.length && z.isConnected) couper(false);
      }).observe(z);
  }

  /* ---------- la fiche d'un chapitre ---------- */
  const SOURCE = {
    paye: 'de ta paye',
    get aide() {
      return 'de ' + B().PERSO.proche;
    },
    caf: 'de la CAF',
    comptes: 'de ton épargne',
    proches: 'de tes proches',
    plus: 'de tes petits revenus',
    cheque: 'de tes chèques',
    rendu: 'de remboursements',
    pret: 'de prêts',
    depart: 'de ce que tu avais déjà',
    avenir: "de l'argent arrivé après"
  };
  const ou = (c) => (c.lieu ? c.lieu.nom : '');
  function raconter(c, L) {
    // des phrases courtes, chacune prouvée par un calcul
    const b = B(),
      av = L[c.i - 1],
      T = [],
      pc = (x) => round(x * 100) + ' %',
      q = c.qui && c.qui[0],
      D = c.postes
        .filter((p) => p.v > 0)
        .slice(0, 2)
        .map((p) => p.cle.toLowerCase());
    const passe = !c.derniere,
      lieu = ou(c),
      age = c.age ? (passe ? 'Tu avais ' : 'Tu as ') + floor(c.age) + ' ans.' : '';
    T.push(
      (passe ? 'Du ' + an(c.a) + ' au ' + an(c.b) : 'Depuis le ' + an(c.a)) +
        (lieu ? ', tu ' + (passe ? 'vivais ' : 'vis ') + lieu : ', ' + b.plural(max(1, round(c.mois)), 'mois', 'mois') + ' de ta vie') +
        '. ' +
        age +
        (c.changements >= 3 ? ' Tes paiements ont changé ' + c.changements + ' fois de région.' : '')
    );
    const ecart = av ? c.parMois - av.parMois : 0;
    T.push(
      (passe ? 'Tu dépensais ' : 'Tu dépenses ') +
        b.eur0(c.parMois) +
        ' par mois' +
        (D.length ? ". D'abord : " + D.join(', puis ') : '') +
        '.' +
        (av && abs(ecart) >= 25
          ? " C'est " + b.eur0(abs(ecart)) + ' de ' + (ecart > 0 ? 'plus' : 'moins') + " que dans le chapitre d'avant."
          : av
            ? " Presque comme dans le chapitre d'avant."
            : '')
    );
    if (q && SOURCE[q.cle] && q.p >= 0.3) {
      const s = c.qui[1];
      T.push(
        pc(q.p) +
          " de l'argent dépensé " +
          (passe ? 'venait ' : 'vient ') +
          SOURCE[q.cle] +
          (s && SOURCE[s.cle] && s.p >= 0.12 ? ', ' + pc(s.p) + ' ' + SOURCE[s.cle] : '') +
          '.'
      );
    }
    if (c.bas)
      T.push(
        c.sousZero
          ? 'Ton compte ' +
              (passe ? 'a passé ' : 'a déjà passé ') +
              b.plural(c.sousZero, 'jour') +
              ' sous zéro, au plus bas ' +
              b.eur(c.bas.v) +
              ' le ' +
              an(c.bas.date) +
              '.'
          : "Ton compte n'est jamais descendu sous zéro. Le plus bas : " + b.eur(c.bas.v) + ' le ' + an(c.bas.date) + '.'
      );
    if (c.gros) T.push('Le plus gros achat : ' + b.eur(-c.gros.v) + ', ' + c.gros.nom + ', le ' + an(c.gros.date) + '.');
    if (c.finit.length)
      T.push(
        'Plus aucun achat depuis chez ' +
          c.finit
            .slice(0, 3)
            .map((x) => x.nom + ' (' + x.nb + ' fois)')
            .join(', ') +
          '.'
      );
    return T;
  }
  function nettete(f) {
    return f >= 1.5 ? 'très nette' : f >= 1.15 ? 'nette' : f >= 1 ? 'probable' : 'fragile';
  }
  const barre = (x, sg) =>
    '<div class="ch-av"><span>' +
    e(maj(x.nom)) +
    '</span><i style="--a:' +
    (x.avant * 100).toFixed(1) +
    '%" class="a"></i><b>' +
    round(x.avant * 100) +
    ' %</b><i style="--a:' +
    (x.apres * 100).toFixed(1) +
    '%" class="b"></i><b>' +
    round(x.apres * 100) +
    ' %</b></div>';
  function pourquoi(c) {
    if (!c.raisons || !c.raisons.length) return '';
    const f = c.force,
      n = B().dec(f, 1);
    return (
      '<h3>Pourquoi je coupe ici</h3><p class="n-note">Ce qui a changé autour du ' +
      an(c.a) +
      '.</p><div class="ch-pq">' +
      c.raisons
        .map(
          (r) =>
            '<div><h4>' +
            r.titre +
            '</h4><p class="ch-ps">' +
            r.sous +
            ', avant puis après</p>' +
            r.D.map((x) => barre(x)).join('') +
            '</div>'
        )
        .join('') +
      '</div>' +
      '<p class="n-note">Coupure ' +
      nettete(f) +
      ' : ' +
      (f >= 1 ? n + ' fois ce que donne le hasard' : 'à peine au-dessous de ce que donne le hasard') +
      '. Je mélange tes semaines 60 fois et je garde la coupure seulement si elle tient.</p>'
    );
  }
  function fiche(k, plus) {
    if (!S.L.length) S.L = liste(); // demandé par une question, avant que le bloc soit affiché
    const L = S.L,
      c = L[k];
    if (!c) return;
    const b = B(),
      av = L[k - 1],
      ap = L[k + 1],
      T = NEO.T;
    const liens = (X, quand) =>
      '<div class="n-liste">' +
      X.map((x) =>
        NEO.ligne(e(x.nom), x.v ? P(x.v, {rond: 1}) : x.nb + ' fois', {
          sous: x.v ? b.plural(x.nb, 'fois', 'fois') : quand + ' ' + an(x.date),
          act: 'march',
          data: ' data-k="' + e(x.cle) + '"',
          puce: '#7cc4ff'
        })
      ).join('') +
      '</div>';
    NEO.feuille({
      id: 'chapitre',
      titre: e(c.titre),
      large: true,
      classe: 'ch-fiche',
      entete: '<h2><small>Chapitre ' + (k + 1) + ' sur ' + L.length + '</small>' + e(c.titre) + '</h2>',
      html:
        '<div class="ch-une"><span class="ch-img" id="ch-une"></span><button type="button" class="d-bt fort" data-act="film" data-j="' +
        max(0, c.ja - T.d0 + 1) +
        '" data-a="' +
        min(T.auj, c.jb - T.d0) +
        '">Voir ce chapitre en film</button></div>' +
        '<div class="ch-recit">' +
        raconter(c, L)
          .map((t) => '<p>' + NEO.texte(NEO.typo(t)) + '</p>')
          .join('') +
        '</div>' +
        NEO.cles([
          ['Par mois', P(c.parMois, {rond: 1}), av ? 'avant : ' + P(av.parMois, {rond: 1}) : ''],
          ['Opérations', nb(c.nb), b.dec(c.nb / max(1, c.jours), 1) + ' par jour'],
          ['Durée', b.plural(max(1, round(c.mois)), 'mois', 'mois'), b.plural(c.jours, 'jour')],
          [
            'Sous zéro',
            b.plural(c.sousZero, 'jour'),
            c.jours ? round((c.sousZero / c.jours) * 100) + ' % du temps' : '',
            c.sousZero ? 'n-alerte' : ''
          ]
        ]) +
        pourquoi(c) +
        (c.postes.length
          ? "<h3>Où partait l'argent</h3>" +
            aPart(c.bilan) +
            NEO.graphe({
              t: 'rang',
              L: c.postes.slice(0, 7).map((g) => ({nom: g.cle, v: g.v, pc: g.v / c.postes[0].v, act: () => postes(k, g.cle)}))
            })
          : '') +
        (c.enseignes.length ? '<h3>Tes adresses à ce moment-là</h3>' + liens(c.enseignes, '') : '') +
        (c.commence.length ? '<h3>Ce qui commence ici et dure encore</h3>' + liens(c.commence, 'depuis le') : '') +
        (c.finit.length ? "<h3>Ce qui s'arrête ici</h3>" + liens(c.finit, 'dernière fois le') : '') +
        '<h3>Le titre</h3><form class="ch-nom" id="ch-nom"><label class="u-sr" for="ch-nom-i">Le titre de ce chapitre</label><input id="ch-nom-i" maxlength="60" autocomplete="off" value="' +
        e(c.titre) +
        '"><button type="submit" class="d-bt">Garder</button></form><p class="n-note" id="ch-nom-n">' +
        (c.renomme
          ? 'Titre choisi par toi. Le calcul disait « ' + e(c.auto) + ' ».'
          : 'Titre écrit par le calcul. Écris le tien si tu veux.') +
        '</p>' +
        '<div class="d-boutons">' +
        (av ? '<button type="button" class="d-bt" data-act="ch-duel" data-k="' + k + '">Comparer avec le chapitre d\'avant</button>' : '') +
        '<button type="button" class="d-bt" data-act="ch-ops" data-k="' +
        k +
        '">Les ' +
        nb(c.nb) +
        ' opérations</button></div>' +
        '<div class="ch-suite">' +
        (av
          ? '<button type="button" data-act="chapitre" data-k="' +
            (k - 1) +
            '">' +
            NEO.svg(NEO.IC.retour, 18) +
            '<span>' +
            e(av.titre) +
            '</span></button>'
          : '<span></span>') +
        (ap
          ? '<button type="button" data-act="chapitre" data-k="' +
            (k + 1) +
            '"><span>' +
            e(ap.titre) +
            '</span>' +
            NEO.svg(NEO.IC.suite, 18) +
            '</button>'
          : '') +
        '</div>',
      apres: (corps, retour) => {
        if (!retour) corps.scrollTop = 0;
        couverture(c, (u) => {
          const s = $('ch-une');
          if (u && s) {
            s.style.backgroundImage = 'url(' + u + ')';
            s.classList.add('la');
          }
        });
        $('ch-nom').addEventListener('submit', (ev) => {
          ev.preventDefault();
          nommer(k, $('ch-nom-i').value);
        });
      }
    });
    if (S.el && $('ch-ruban')) choisir(k);
  }
  function aPart(R) {
    // le classement montre tout ce qui est parti ; « Par mois » ne compte ni les projets ni les dettes : on le dit
    const L = [
      R.projets > 0.5 ? P(R.projets, {rond: 1}) + ' de projets' : '',
      R.dettes > 0.5 ? P(R.dettes, {rond: 1}) + ' de dettes rendues' : ''
    ].filter(Boolean);
    return L.length ? '<p class="n-note">Avec ' + L.join(' et ') + ', que « Par mois » laisse à part.</p>' : '';
  }
  function postes(k, cat) {
    const c = S.L[k];
    NEO.feuilleOps(
      c.L.filter((x) => x.cat === cat && x.v < 0),
      cat + ', chapitre ' + (c.i + 1)
    );
  }
  function nommer(k, t) {
    const c = S.L[k];
    if (!EP.renommer(NEO.M, c, t)) return;
    S.L = liste();
    C.renommer(NEO.M);
    if (S.el && S.el.isConnected) remplir(false);
    B().toast(S.L[k].renomme ? 'Titre gardé' : 'Titre du calcul remis');
    $('ch-nom-i').blur();
    fiche(k);
  }
  const periode = (c) => ({a: c.a, b: c.b, nom: '« ' + c.titre + ' »', court: c.titre});

  NEO.module('explorer', {
    id: 'chapitres',
    ordre: 5,
    haut: 780,
    rendre,
    cadran: {
      nom: 'Les chapitres de ta vie',
      signe: '<path d="M5 4.500h9.500a4 4 0 014 4V20H9a4 4 0 01-4-4z"/><path d="M5 16a4 4 0 014-3.500h9.500"/>',
      lire: (M) => {
        const q = EP.nombre(M);
        return [String(q.auto), 'coupés là où ta vie a changé'];
      }
    }
  });
  Object.assign(NEO.ACTES, {
    chapitre: (b) => fiche(+b.dataset.k),
    'chapitre-lu': () => fiche(S.sel),
    chapitres: () =>
      NEO.fermer(() => {
        if (NEO.espace !== 'explorer') NEO.aller('explorer');
        NEO.sommaire.aller('chapitres');
      }),
    'ch-moins': () => regler(+$('ch-nb').value - 1),
    'ch-plus': () => regler(+$('ch-nb').value + 1),
    'ch-ops': (b) => {
      const c = S.L[+b.dataset.k];
      NEO.feuilleOps(c.L, c.titre);
    },
    'ch-duel': (b) => {
      const k = +b.dataset.k,
        x = S.L[k - 1],
        y = S.L[k];
      NEO.fermer(() => {
        if (NEO.espace !== 'explorer') NEO.aller('explorer');
        NEO.duel.ouvrir(periode(x), periode(y));
        NEO.sommaire.aller('duel');
      });
    }
  });
  NEO.chapitres = {S, liste, fiche, raconter, dates, couverture, lumiere, jourImage, regler, choisir};
})();
