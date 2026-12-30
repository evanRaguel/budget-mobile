'use strict';
/* Le passage à l'année suivante. Du 31 décembre au 7 janvier, une carte referme l'année : douze tours, une par mois, hautes de ce que tu y as dépensé,
   une fenêtre par jour, allumée si tu as payé ce jour-là. Touche une tour : son mois.
   Le soir du 31, un bouquet s'allume derrière la ville, une fois, et s'arrête au premier geste. À minuit, le bouquet final si la page est ouverte.
   Aucun calcul ici : chaque chiffre vient de « Ton année en chiffres » (anneeChiffres), le même que dans tes bilans. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    A4 = () => window.BUDGET_PLUS4_API,
    $ = (id) => document.getElementById(id);
  const {min, max, round, sin, cos, sqrt, exp, PI, random} = Math;
  const bor = (v, a, b) => max(a, min(b, v)),
    maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  // l'année qui se referme : elle-même le 31 décembre, celle d'avant pendant une semaine
  const annee = (M) => {
    const j = M.today.slice(5),
      a = +M.today.slice(0, 4);
    return j === '12-31' ? a : j <= '01-07' ? a - 1 : 0;
  };

  /* ---------- le bouquet : des fusées et des gerbes, dessinées d'une formule à chaque image, sans rien garder en mémoire ---------- */
  const TONS = ['#ffd36a', '#ff8d78', '#46f0d2', '#8fceff', '#c9adff', '#ffe9bd'];
  const HALO = {};
  function halo(c) {
    if (HALO[c]) return HALO[c];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    const g = cv.getContext('2d'),
      d = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    d.addColorStop(0, c + 'cc');
    d.addColorStop(0.35, c + '44');
    d.addColorStop(1, c + '00');
    g.fillStyle = d;
    g.fillRect(0, 0, 96, 96);
    return (HALO[c] = cv);
  }
  // n gerbes, l'une après l'autre ; place : la part du ciel où elles s'ouvrent, r : leur rayon
  function programme(n, place, r) {
    const L = [];
    let t = 0.1;
    for (let i = 0; i < n; i++) {
      const fin = i >= n - 3,
        palme = i % 3 === 1,
        N = palme ? 26 : 64,
        E = [];
      for (let k = 0; k < N; k++) {
        const u = sqrt(random());
        E.push({
          a: (k / N) * PI * 2 + random() * 0.12,
          v: palme ? 0.82 + random() * 0.18 : k % 2 ? 0.96 + random() * 0.04 : 0.25 + u * 0.6,
          s: random()
        });
      }
      L.push({
        t,
        x: place[0] + ((i * 0.618 + 0.31) % 1) * (place[1] - place[0]),
        y: place[2] + random() * (place[3] - place[2]),
        r: r * (0.78 + random() * 0.4),
        c: TONS[(i * 2 + (i > 2 ? 1 : 0)) % TONS.length],
        palme,
        E,
        vie: palme ? 2.3 : 1.9
      });
      t += fin ? 0.22 : 0.5 + random() * 0.35;
    }
    return L;
  }
  const MONTE = 0.72;
  // joue un programme sur un calque ; rend de quoi l'arrêter. Un téléphone qui peine s'arrête tout seul.
  function jouer(cv, l, h, L, fini, patience) {
    const d = min(window.devicePixelRatio || 1, 2, sqrt(1.3e6 / (l * h)));
    cv.width = round(l * d);
    cv.height = round(h * d);
    const g = cv.getContext('2d');
    g.scale(d, d);
    g.lineCap = 'round';
    const total = max.apply(
      null,
      L.map((q) => q.t + MONTE + q.vie)
    );
    let t0 = 0,
      der = 0,
      lent = 0,
      raf = 0,
      mort = false;
    const arret = () => {
      if (mort) return;
      mort = true;
      cancelAnimationFrame(raf);
      if (fini) fini();
    };
    function image(now) {
      if (mort) return;
      if (!t0) t0 = now;
      const t = (now - t0) / 1000;
      if (der && now - der > 60 && ++lent > (patience || 8)) return arret();
      der = now;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, l, h);
      if (t > total || document.hidden) return arret();
      g.globalCompositeOperation = 'lighter';
      for (const q of L) {
        const u = t - q.t;
        if (u < 0 || u > MONTE + q.vie) continue;
        const cx = q.x * l,
          cy = q.y * h;
        if (u < MONTE) {
          // la fusée monte de derrière les toits et ralentit
          const y = (p) => h - (h - cy) * (1 - (1 - p) * (1 - p)),
            p = u / MONTE;
          g.globalAlpha = 0.75 * (1 - p * 0.55);
          g.strokeStyle = '#ffe2a6';
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(cx, y(p));
          g.lineTo(cx - sin(p * 9) * 1.5, y(max(0, p - 0.1)));
          g.stroke();
          continue;
        }
        const s = u - MONTE,
          f = 1 - s / q.vie,
          pos = (e, z) => q.r * e.v * (1 - exp(-(q.palme ? 1.9 : 2.7) * z)),
          tomb = (z) => (q.palme ? 30 : 17) * z * z;
        if (s < 0.6) {
          const k = q.r * (1.5 + s);
          g.globalAlpha = 0.8 * (1 - s / 0.6);
          g.drawImage(halo(q.c), cx - k, cy - k, k * 2, k * 2);
        }
        // trois passages par gerbe : les traînées, les têtes, puis celles qui clignotent en s'éteignant
        const file = (q.palme ? 0.36 : 0.2) * (0.3 + 0.7 * f);
        for (let pas = 0; pas < 3; pas++) {
          const de = pas ? 0 : file * 0.5,
            a0 = max(0, s - de),
            b0 = max(0, s - (pas ? file * 0.55 : file * 1.5));
          g.globalAlpha = (pas === 1 ? 1 : 0.4) * f * sqrt(f);
          g.lineWidth = pas === 1 ? (q.palme ? 2.1 : 2.3) : 1.4;
          g.strokeStyle = pas === 1 && s < 0.28 ? '#fff4d6' : q.c;
          g.beginPath();
          for (const e of q.E) {
            if (pas && (f < 0.55 && sin(s * 34 + e.s * 40) < 0) !== (pas === 2)) continue;
            const a = pos(e, a0),
              b = pos(e, b0),
              ca = cos(e.a),
              sa = sin(e.a);
            g.moveTo(cx + ca * a, cy + sa * a + tomb(a0));
            g.lineTo(cx + ca * b, cy + sa * b + tomb(b0));
          }
          g.stroke();
        }
      }
      raf = requestAnimationFrame(image);
    }
    raf = requestAnimationFrame(image);
    return arret;
  }

  /* ---------- derrière la ville, sur le premier écran ---------- */
  let ciel = null;
  function allumer(n) {
    const sc = $('vi-scene'),
      loin = $('vi-loin'),
      mots = document.querySelector('#n-heros .n-ciel');
    if (ciel || !sc || !loin || !mots) return false;
    const r = sc.getBoundingClientRect(),
      large = innerWidth >= 900 || NEO.couche(),
      haut = large ? 0 : max(0, mots.getBoundingClientRect().bottom - r.top - 8),
      bas = loin.offsetTop + loin.offsetHeight,
      l = r.width,
      h = bas - haut;
    if (h < 120) return false;
    const cv = document.createElement('canvas');
    cv.id = 'na-ciel';
    cv.style.cssText = 'top:' + haut + 'px;width:' + l + 'px;height:' + h + 'px';
    sc.insertBefore(cv, loin); // devant les nuages, derrière les toits
    const GESTES = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'];
    const fin = () => {
      GESTES.forEach((e) => removeEventListener(e, fin, true));
      if (!ciel) return;
      const c = ciel;
      ciel = null;
      c.stop();
      cv.style.opacity = 0;
      setTimeout(() => cv.remove(), 320);
    };
    GESTES.forEach((e) => addEventListener(e, fin, {capture: true, passive: true}));
    ciel = {stop: () => {}, fin};
    ciel.stop = jouer(
      cv,
      l,
      h,
      programme(n, large ? [0.55, 0.88, 0.16, 0.42] : [0.14, 0.9, 0.19, 0.36], bor(h * (large ? 0.24 : 0.2), 52, 130)),
      fin
    );
    return true;
  }
  const HEURE = new Intl.DateTimeFormat('en-GB', {timeZone: 'America/Guadeloupe', hour: '2-digit', minute: '2-digit', hour12: false});
  const minutes = () => {
    const [h, m] = HEURE.format(new Date()).split(':').map(Number);
    return (h % 24) * 60 + m;
  };
  // la nuit du 31, dans ton ciel : de 18 h 30 à 5 h 30
  const nuit = () => {
    const j = B().todayISO().slice(5),
      m = minutes();
    return (j === '12-31' && m >= 1110) || (j === '01-01' && m < 330);
  };
  const libre = () =>
    NEO.espace === 'maintenant' &&
    !document.hidden &&
    !NEO.reduit &&
    scrollY < 40 &&
    !NEO.enCours() &&
    !(NEO.dossierOuvert && NEO.dossierOuvert());
  function arrivee() {
    // vu une fois par soir : compté au moment où il part, pas avant
    if (!window.SANSFILM && nuit() && libre()) NEO.auCalme(() => libre() && !NEO.filmVu('nouvelan') && allumer(7), 4000);
  }
  let tM = 0;
  function guetter() {
    // page ouverte à minuit : elle passe au nouveau jour tout de suite, puis le ciel se remplit
    clearTimeout(tM);
    if (B().todayISO().slice(5) !== '12-31') return;
    const ms = (1440 - minutes()) * 6e4 - new Date().getSeconds() * 1e3;
    tM = setTimeout(() => {
      if (B().todayISO().slice(5) !== '01-01' || minutes() > 2 || document.hidden) return;
      B().refaireAuCalme();
      setTimeout(() => libre() && allumer(18), 1800);
    }, ms + 400);
  }
  let pret = false;
  NEO.vigieFaite.push(() => {
    if (pret) return;
    pret = true;
    setTimeout(arrivee, 1100);
    guetter();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !pret) return;
    setTimeout(arrivee, 900); // la page ouverte l'après-midi et retrouvée le soir
    guetter();
  });

  /* ---------- la carte : douze tours, une par mois ---------- */
  const S = {sel: '', L: [], fin: null};
  function mois(M, an) {
    const b = B();
    return M.months
      .filter((m) => m.slice(0, 4) === String(an))
      .map((m) => {
        const n = b.dim(m),
          J = [];
        for (let d = 1; d <= n; d++) {
          const j = m + '-' + String(d).padStart(2, '0');
          const q = b.joursSans(M, j, j); // un jour que ta banque n'a pas encore raconté n'a pas de fenêtre
          J.push(q.sur ? !q.n : null);
        }
        return {m, v: M.stat[m].dep, pj: M.stat[m].projets, J, sans: b.joursSans(M, m + '-01', m + '-' + n).n};
      });
  }
  function dire() {
    const x = S.L.find((q) => q.m === S.sel),
      b = B();
    if (!x) return '';
    return (
      '<b>' +
      maj(b.MOISL[+x.m.slice(5) - 1]) +
      '</b> ' +
      NEO.prix(x.v, {rond: 1}) +
      ' dépensés' +
      (x.pj > 0.5 ? ', plus ' + NEO.prix(x.pj, {rond: 1}) + ' de projets' : '') +
      '. ' +
      (x.sans ? b.plural(x.sans, 'jour', 'jours') + ' sans rien payer.' : 'Pas un jour sans payer.')
    );
  }
  function peindre(el) {
    const z = el.querySelector('.na-ville'),
      cv = z && z.firstChild,
      l = z ? z.clientWidth : 0,
      h = z ? z.clientHeight : 0;
    if (!l) return;
    const d = min(window.devicePixelRatio || 1, 2);
    cv.width = round(l * d);
    cv.height = round(h * d);
    const g = cv.getContext('2d');
    g.scale(d, d);
    const sol = h - 30,
      pas = l / S.L.length,
      w = min(pas * 0.84, 46),
      top = max.apply(null, S.L.map((x) => x.v).concat(1)),
      k = (sol - h * 0.34) / top;
    let e = g.createLinearGradient(0, 0, 0, sol);
    ['#0a0c2b', '#1d1c50', '#46306f', '#7a4a78'].forEach((c, i) => e.addColorStop(i / 3, c));
    g.fillStyle = e;
    g.fillRect(0, 0, l, sol);
    // les étoiles, toujours aux mêmes places
    for (let i = 0; i < 46; i++) {
      g.globalAlpha = 0.25 + ((i * 37) % 60) / 100;
      g.fillStyle = '#fff';
      g.fillRect((i * 97.3) % l, ((i * 53.7) % 100) * 0.0055 * sol, 1.3, 1.3);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#100d26';
    g.fillRect(0, sol, l, h - sol);
    S.L.forEach((x, i) => {
      const H = max(6, x.v * k),
        X = pas * (i + 0.5) - w / 2,
        Y = sol - H,
        ici = x.m === S.sel;
      e = g.createLinearGradient(0, Y, 0, sol);
      e.addColorStop(0, ici ? '#5b4a9c' : '#352b63');
      e.addColorStop(1, ici ? '#2c2458' : '#171333');
      g.fillStyle = e;
      g.fillRect(X, Y, w, H);
      g.fillStyle = ici ? '#ffd36a' : '#5a4f93';
      g.fillRect(X, Y, w, 2);
      // une fenêtre par jour, du haut à gauche au bas à droite
      const C = 4,
        R = 8,
        fw = (w - 5) / C,
        fh = (H - 7) / R;
      if (fh > 2.2)
        x.J.forEach((a, n) => {
          if (a == null) return;
          g.fillStyle = a ? (ici ? '#ffdf94' : '#e8b45c') : 'rgba(143, 206, 255, 0.16)';
          g.fillRect(X + 3 + (n % C) * fw, Y + 5 + Math.floor(n / C) * fh, fw - 1.6, max(1.2, fh - 1.8));
        });
      g.fillStyle = ici ? '#ffd36a' : '#cecadc';
      g.font = (ici ? '700 ' : '600 ') + '14px Instrument, system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(B().MOISL[+x.m.slice(5) - 1].charAt(0).toUpperCase(), X + w / 2, h - 10);
    });
  }
  function choisir(el, i) {
    const x = S.L[bor(i, 0, S.L.length - 1)];
    if (!x || x.m === S.sel) return;
    S.sel = x.m;
    peindre(el);
    el.querySelector('.na-dit').innerHTML = dire();
    const z = el.querySelector('.na-ville');
    z.setAttribute('aria-valuenow', String(+x.m.slice(5)));
    z.setAttribute('aria-valuetext', el.querySelector('.na-dit').textContent);
  }
  function rendre(el, M) {
    const an = annee(M),
      R = an && A4() ? A4().anneeChiffres(M, an) : null;
    if (!R || R.nbMois < 12) return '';
    const b = B(),
      P = (v) => NEO.prix(v),
      P0 = (v) => NEO.prix(v, {rond: 1}),
      ici = M.today.slice(0, 4) === String(an),
      // ta banque se tait depuis avant la fin de l'année : je dis le jour du dernier solde connu, pas celui du 31
      fin =
        M.vieux && M.connuLe < an + '-12-31'
          ? '. Le ' + b.fj(M.connuLe) + ', tu avais '
          : ici
            ? ". Aujourd'hui, tu as "
            : " et tu l'as finie avec ",
      et = (L) => (L.length > 1 ? L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1] : L.join('')),
      dont = (L) => 'dont ' + et(L.filter((x) => x[0] > 0.5).map((x) => P0(x[0]) + x[1])),
      // tout ce qui est entré et tout ce qui est sorti : départ + entré − sorti = arrivée, au centime
      entre = R.salaire + R.aides + R.extra + R.prets + R.epIn,
      sorti = R.dep + R.projets + R.dettes + R.epOut,
      ecrit = (M.D.bilans || []).filter((x) => x.type === 'annuel' && String(x.date || x.id || '').includes(String(an)))[0];
    S.L = mois(M, an);
    if (!S.L.some((x) => x.m === S.sel)) S.sel = R.pire ? R.pire.m : S.L[0].m;
    const k = (nom, v, sous) => '<div><b>' + nom + '</b><strong>' + v + '</strong><small>' + sous + '</small></div>';
    return NEO.bloc(
      ici ? an + ' se termine ce soir' : 'Bonne année ' + (an + 1),
      R.debutSolde == null || R.finSolde == null
        ? 'Ton année, mois par mois.'
        : 'Tu as commencé ' + an + ' avec ' + P(R.debutSolde) + fin + P(R.finSolde) + '.',
      '<div class="na-ville" tabindex="0" role="slider" aria-label="Tes douze mois : la hauteur est ce que tu as dépensé" aria-valuemin="1" aria-valuemax="12" aria-valuenow="' +
        +S.sel.slice(5) +
        '"><canvas aria-hidden="true"></canvas></div><p class="na-dit" aria-live="polite">' +
        dire() +
        '</p><p class="n-note">Une fenêtre, un jour : allumée, tu as payé. Sur ' +
        R.nbJours +
        ' jours, ' +
        (R.joursSans ? R.joursSans + (R.joursSans > 1 ? ' sont restés éteints' : ' est resté éteint') : 'pas un seul éteint') +
        '.</p><div class="na-k">' +
        k(
          'Entré',
          P0(entre),
          dont([
            [R.salaire, ' de salaire'],
            [R.epIn, ' de tes autres comptes']
          ])
        ) +
        k(
          'Sorti',
          P0(sorti),
          dont([
            [R.dep, ' de vie courante'],
            [R.projets, ' de projets']
          ])
        ) +
        '</div>' +
        (R.ailleurs ? '<p class="n-note">Sur ce compte-ci : ce que tu as payé ou reçu dans ton autre banque n\'y est pas.</p>' : '') +
        '<div class="d-boutons">' +
        (NEO.reduit ? '' : '<button type="button" class="d-bt fort" data-act="na-feu">Allumer le ciel</button>') +
        (NEO.affiche ? '<button type="button" class="d-bt" data-act="na-affiche" data-k="' + an + '">Faire une affiche</button>' : '') +
        '<button type="button" class="d-bt" data-act="dossier" data-v="bilans" data-ancre="' +
        (ecrit ? (ecrit.id ? 'bil-' + b.esc(ecrit.id) : 'bilanslist') : 'p4-annee') +
        '">' +
        (ecrit ? 'Lire ton bilan' : "Toute l'année en détail") +
        '</button><button type="button" class="d-bt" data-act="espace" data-v="futur">Et ' +
        (an + 1) +
        '\u00a0?</button></div>',
      {c: 'na-carte'}
    );
  }
  function apres(el) {
    const z = el.querySelector('.na-ville');
    if (!z) return;
    const ou = (e) => {
      const r = z.getBoundingClientRect();
      choisir(el, Math.floor(((e.clientX - r.left) / r.width) * S.L.length));
    };
    peindre(el);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => z.isConnected && peindre(el));
    z.addEventListener('click', ou);
    z.addEventListener('pointermove', (e) => (e.pointerType === 'mouse' || e.buttons) && ou(e));
    z.addEventListener('keydown', (e) => {
      const i = S.L.findIndex((x) => x.m === S.sel),
        n = {ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: S.L.length - 1}[e.key];
      if (n === undefined) return;
      e.preventDefault();
      choisir(el, n);
    });
  }
  NEO.ACTES['na-feu'] = (bt) => {
    const z = bt.closest('.na-carte').querySelector('.na-ville');
    if (S.fin) S.fin();
    const cv = document.createElement('canvas');
    cv.className = 'na-feu';
    cv.setAttribute('aria-hidden', 'true');
    z.appendChild(cv);
    const r = z.getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight - 90) scrollBy({top: r.top - 110, behavior: 'smooth'});
    const stop = jouer(
      cv,
      z.clientWidth,
      z.clientHeight - 30,
      programme(8, [0.12, 0.88, 0.2, 0.46], bor(z.clientHeight * 0.24, 44, 84)),
      () => {
        cv.remove();
        S.fin = null;
      },
      60 // demandé d'un doigt : il va au bout, même sur un vieux téléphone
    );
    S.fin = stop;
  };
  NEO.ACTES['na-affiche'] = (bt) => NEO.affiche.ouvrir({per: bt.dataset.k});
  // les trois premiers jours, tout en haut ; ensuite, sous les alertes
  NEO.module('maintenant', {id: 'nouvelan', ordre: /-(12-31|01-0[12])$/.test(B().todayISO()) ? 0.5 : 5.5, large: true, rendre, apres});
  NEO.nouvelan = {annee, allumer, jouer, programme, nuit, arrivee, S};
})();
