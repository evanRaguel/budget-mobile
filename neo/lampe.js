'use strict';
/* Quand quelqu'un regarde par-dessus ton épaule :
   1. « Maintiens pour voir » : les montants sont flous ; un doigt posé un instant montre ceux qui sont tout près, puis ils se refloutent.
   2. La lampe : toute la page est noire, sauf une petite lumière juste au-dessus du doigt. Elle le suit, et s'éteint quand il part.
   3. Le rideau : si tu quittes la page en mode discret, elle se couvre avant que le téléphone n'en prenne une photo. */
(function () {
  const NEO = window.NEO,
    $ = (id) => document.getElementById(id),
    H = document.documentElement,
    B = () => window.BUDGET;
  const garder = () => NEO.ls('neo-pref', NEO.pref),
    RESTE = 2600;
  const L = {on: false, ouverte: false, x: 0, y: 0, rx: 170, ry: 58, fin: 0, permis: true, tenu: 0};

  /* ---------- 1. maintiens pour voir ---------- */
  const vus = () => document.querySelectorAll('.n-m.lp-vu'),
    T = {t: 0, x: 0, y: 0, tient: false, avale: 0, cache: 0};
  function devoiler(x, y) {
    const R = 92;
    let n = 0;
    document.querySelectorAll('.n-m').forEach((m) => {
      const r = m.getBoundingClientRect(),
        dx = Math.max(r.left - x, 0, x - r.right),
        dy = Math.max(r.top - y, 0, y - r.bottom),
        pres = r.width && dx * dx + dy * dy < R * R;
      m.classList.toggle('lp-vu', !!pres);
      if (pres) n++;
    });
    return n;
  }
  function revoiler(ms) {
    clearTimeout(T.cache);
    T.cache = setTimeout(() => vus().forEach((m) => m.classList.remove('lp-vu')), ms);
  }
  function appuyer(ev) {
    if (!NEO.pref.discret || L.on || ev.button > 0) return;
    clearTimeout(T.t);
    T.x = ev.clientX;
    T.y = ev.clientY;
    T.tient = false;
    T.t = setTimeout(() => {
      clearTimeout(T.cache);
      if (devoiler(T.x, T.y)) T.tient = true;
    }, 340);
  }
  function bouger(ev) {
    if (T.tient) {
      devoiler(ev.clientX, ev.clientY);
      return;
    }
    if (T.t && Math.abs(ev.clientX - T.x) + Math.abs(ev.clientY - T.y) > 12) {
      clearTimeout(T.t);
      T.t = 0;
    }
  }
  function lacher() {
    clearTimeout(T.t);
    T.t = 0;
    if (T.tient) {
      T.tient = false;
      T.avale = Date.now() + 700;
      revoiler(900);
    }
  }

  /* ---------- 2. la lampe ---------- */
  /* Quatre panneaux noirs autour d'un trou : ils ne font que glisser, le téléphone n'a rien à redessiner, et rien ne passe entre eux. */
  function monter() {
    if ($('lp')) return;
    const d = document.createElement('div');
    d.id = 'lp';
    const IC = ['maintenant', 'explorer', 'futur', 'gagner', 'agent']
      .map((e) => {
        const b = document.querySelector('#n-dock [data-espace="' + e + '"]');
        return '<button type="button" data-lp="' + e + '">' + (b ? b.innerHTML : e) + '</button>';
      })
      .join('');
    d.innerHTML =
      '<i class="h"></i><i class="b"></i><i class="g"></i><i class="d"></i><i class="t"></i><div class="lp-tete"><span id="lp-dit" aria-live="polite"></span><button type="button" id="lp-off">Éteindre</button></div><nav class="lp-pied" aria-label="Espaces">' +
      IC +
      '</nav>';
    document.body.appendChild(d);
    $('lp-off').onclick = () => eteindre();
    d.querySelector('.lp-pied').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-lp]');
      if (!b) return;
      const va = b.dataset.lp;
      dire(b.textContent.trim());
      NEO.fermer(() => (NEO.fermerDossier || ((f) => f()))(() => NEO.aller(va)));
    });
  }
  const dire = (t) => {
    const z = $('lp-dit');
    if (z) z.textContent = t;
  };
  function mesurer() {
    L.rx = Math.min(190, innerWidth * 0.48);
    L.ry = Math.min(78, innerHeight * 0.1);
  }
  // le trou se pose au-dessus du doigt, pour que la main ne cache pas ce qu'elle éclaire ; en dessous s'il n'y a plus la place
  function eclairer(x, y, doigt) {
    const cy = !doigt ? y : y - L.ry - 22 - L.ry * 0.2 > 60 ? y - L.ry - 22 : y + L.ry + 26,
      cx = Math.max(L.rx * 0.72, Math.min(innerWidth - L.rx * 0.72, x));
    L.x = cx;
    L.y = cy;
    L.ouverte = true;
    const z = $('lp'),
      x0 = Math.round(cx - L.rx),
      x1 = Math.round(cx + L.rx),
      y0 = Math.round(cy - L.ry),
      y1 = Math.round(cy + L.ry),
      p = (s, tx, ty) => {
        z.querySelector(s).style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0)';
      };
    p('.h', 0, y0 + 1);
    p('.b', 0, y1 - 1);
    p('.g', x0 + 1, y0);
    p('.d', x1 - 1, y0);
    p('.t', x0, y0);
    z.classList.add('ouverte');
    clearTimeout(L.fin);
  }
  const refermer = (ms) => {
    clearTimeout(L.fin);
    L.fin = setTimeout(() => {
      L.ouverte = false;
      const z = $('lp');
      if (z) z.classList.remove('ouverte');
    }, ms);
  };
  const eclaire = (x, y) => L.ouverte && Math.pow((x - L.x) / L.rx, 2) + Math.pow((y - L.y) / L.ry, 2) < 0.86;
  function allumer() {
    if (L.on) return;
    monter();
    mesurer();
    L.on = true;
    const z = $('lp');
    z.style.setProperty('--lw', L.rx * 2 + 'px');
    z.style.setProperty('--lh', L.ry * 2 + 'px');
    H.classList.add('lp-on');
    dire(matchMedia('(pointer:coarse)').matches ? 'Pose ton doigt' : 'Pointe ce que tu veux lire');
    eclairer(innerWidth / 2, innerHeight * 0.3, false);
    refermer(1500);
  }
  function eteindre() {
    if (!L.on) return;
    L.on = false;
    clearTimeout(L.fin);
    H.classList.remove('lp-on');
    const z = $('lp');
    z.classList.remove('ouverte');
    L.ouverte = false;
  }
  const horsLampe = (c) => !L.on || (c && c.closest && c.closest('#lp'));
  function toucher(ev) {
    if (horsLampe(ev.target)) return;
    const t = ev.touches[0];
    L.doigt = Date.now();
    if (ev.type === 'touchstart') {
      L.permis = eclaire(t.clientX, t.clientY);
      L.dx = t.clientX;
      L.dy = t.clientY;
      if (L.permis) {
        clearTimeout(L.fin);
        return;
      }
    } else if (L.permis && Math.abs(t.clientX - L.dx) + Math.abs(t.clientY - L.dy) < 12) return;
    L.permis = false;
    eclairer(t.clientX, t.clientY, true);
    if (ev.type === 'touchstart') ev.stopImmediatePropagation();
  }
  // dans le noir, le doigt éclaire et rien d'autre : ni la ville, ni la 3D, ni un graphique ne doit le sentir
  function sourd(ev) {
    if (L.on && ev.pointerType !== 'mouse' && !horsLampe(ev.target) && !eclaire(ev.clientX, ev.clientY)) ev.stopImmediatePropagation();
  }
  function souris(ev) {
    if (ev.pointerType !== 'mouse' || horsLampe(ev.target)) return;
    L.permis = true;
    eclairer(ev.clientX, ev.clientY, false);
    refermer(RESTE * 2);
  }
  // un premier appui dans le noir éclaire sans rien ouvrir ; un appui sur ce qui est éclairé agit
  function clic(ev) {
    if (Date.now() < T.avale) {
      T.avale = 0;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      return;
    }
    if (L.on && !horsLampe(ev.target) && ev.detail > 0 && !L.permis) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
  }

  /* ---------- 3. le rideau ---------- */
  const rideau = () => NEO.pref.rideau !== false && (NEO.pref.discret || L.on);
  function tirer(ferme) {
    let r = $('lp-rideau');
    if (ferme && !rideau()) return;
    if (!r) {
      if (!ferme) return;
      r = document.createElement('div');
      r.id = 'lp-rideau';
      r.setAttribute('aria-hidden', 'true');
      r.innerHTML = NEO.svg(NEO.IC.oeilferme, 44);
      document.body.appendChild(r);
    }
    r.classList.toggle('on', ferme);
  }

  /* ---------- 4. les réglages ---------- */
  const regle = (act, on, titre, note) =>
    '<button type="button" class="co-regle" role="switch" data-act="' +
    act +
    '" aria-checked="' +
    !!on +
    '"><span><b>' +
    titre +
    '</b><small>' +
    note +
    '</small></span><i></i></button>';
  const contenu = () =>
    '<p class="d-phrase">Dans le bus, en cours, au travail : personne n\'a à lire tes comptes.</p><button type="button" class="lp-carte" data-act="lampe"><i></i><span><b>Allumer la lampe</b><small>Tout devient noir. Seul ce qui est juste au-dessus de ton doigt se voit.</small></span></button>' +
    regle('lp-flou', NEO.pref.discret, 'Flouter les montants', 'Pose ton doigt sur un montant et garde-le : il se montre, puis se cache.') +
    regle('lp-depart', NEO.pref.depart, "Toujours flous à l'ouverture", "La page s'ouvre avec les montants cachés, à chaque fois.") +
    regle(
      'lp-tirer',
      NEO.pref.rideau !== false,
      'Un rideau quand tu pars',
      'En mode discret, la page se couvre dès que tu passes à une autre application.'
    ) +
    '<p class="n-note">Raccourci : garde le doigt sur l\'œil, en haut de la page.</p>';
  function cacher() {
    NEO.feuille({
      id: 'cacher',
      titre: 'Cacher',
      html: contenu(),
      apres: (c, retour) => {
        if (retour) c.innerHTML = contenu();
      }
    });
  }
  const flouter = (v) => {
    if (NEO.pref.discret !== v) $('n-oeil').click();
  };
  const bascule = (b, k, v) => {
    NEO.pref[k] = v;
    garder();
    b.setAttribute('aria-checked', v);
  };
  Object.assign(NEO.ACTES, {
    cacher,
    lampe: () => {
      NEO.fermer(() => allumer());
    },
    'lp-flou': (b) => {
      flouter(!NEO.pref.discret);
      b.setAttribute('aria-checked', NEO.pref.discret);
    },
    'lp-depart': (b) => bascule(b, 'depart', !NEO.pref.depart),
    'lp-tirer': (b) => bascule(b, 'rideau', NEO.pref.rideau === false)
  });

  /* ---------- 5. les gestes ---------- */
  function brancher() {
    addEventListener('pointerdown', appuyer, {passive: true, capture: true});
    addEventListener('pointerdown', sourd, {passive: true, capture: true});
    addEventListener(
      'pointermove',
      (ev) => {
        bouger(ev);
        souris(ev);
      },
      {passive: true, capture: true}
    );
    ['pointerup', 'pointercancel'].forEach((k) => addEventListener(k, lacher, {passive: true, capture: true}));
    addEventListener(
      'touchmove',
      (ev) => {
        if (T.tient) devoiler(ev.touches[0].clientX, ev.touches[0].clientY);
        toucher(ev);
      },
      {passive: true, capture: true}
    );
    addEventListener('touchstart', toucher, {passive: true, capture: true});
    addEventListener(
      'touchend',
      () => {
        lacher();
        if (L.on) refermer(RESTE);
      },
      {passive: true, capture: true}
    );
    addEventListener('click', clic, true);
    document.addEventListener('mouseleave', () => {
      if (L.on) refermer(0);
    });
    addEventListener(
      'contextmenu',
      (ev) => {
        if (T.tient) ev.preventDefault();
      },
      true
    );
    addEventListener('focusin', (ev) => {
      if (L.on && !horsLampe(ev.target) && ev.target.matches(':focus-visible')) {
        const r = ev.target.getBoundingClientRect();
        eclairer(r.left + Math.min(r.width / 2, 200), r.top + r.height / 2, false);
        refermer(RESTE * 2);
      }
    });
    addEventListener('resize', () => {
      if (L.on) {
        mesurer();
        $('lp').style.setProperty('--lw', L.rx * 2 + 'px');
        $('lp').style.setProperty('--lh', L.ry * 2 + 'px');
        refermer(0);
      }
    });
    addEventListener(
      'keydown',
      (ev) => {
        if (L.on && ev.key === 'Escape') {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          eteindre();
        }
      },
      true
    );
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) tirer(true);
      else setTimeout(() => tirer(false), 160);
    });
    addEventListener('pagehide', () => tirer(true));
    addEventListener('blur', () => {
      if (matchMedia('(pointer:coarse)').matches) tirer(true);
    });
    addEventListener('focus', () => setTimeout(() => tirer(false), 160));
    addEventListener('pageshow', () => tirer(false));
    // garder le doigt sur l'œil ouvre les réglages ; un appui court fait comme avant, et la première fois il dit comment voir un montant
    const o = $('n-oeil');
    let t = 0,
      long = false;
    const annuler = () => {
      clearTimeout(t);
      t = 0;
    };
    o.addEventListener('pointerdown', () => {
      long = false;
      t = setTimeout(() => {
        long = true;
        cacher();
      }, 480);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((k) => o.addEventListener(k, annuler));
    o.addEventListener('contextmenu', (ev) => ev.preventDefault());
    o.addEventListener(
      'click',
      (ev) => {
        if (long) {
          long = false;
          ev.preventDefault();
          ev.stopImmediatePropagation();
          return;
        }
        setTimeout(() => {
          if (NEO.pref.discret && !NEO.pref.appris) {
            NEO.pref.appris = 1;
            garder();
            B().toast("Garde le doigt sur un montant pour le voir. Garde-le sur l'œil pour la lampe.");
          }
        }, 0);
      },
      true
    );
  }
  if ($('n-oeil')) brancher();
  else document.addEventListener('DOMContentLoaded', brancher);
  NEO.lampe = {allumer, eteindre, etat: L, devoiler, cacher, eclaire, tirer};
  if (NEO.touches)
    NEO.touches.push({
      k: 'l',
      n: 'La lampe',
      court: 'Lampe',
      d: 'Tout devient noir, sauf ce que tu pointes.',
      f: () => (L.on ? eteindre() : allumer()),
      g: 'faire'
    });
})();
