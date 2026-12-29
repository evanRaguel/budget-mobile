(function () {
  'use strict';
  /* « Le son de ton argent ». Trois choses : le vent de l'accueil, calculé sur ton compte, le morceau de ton
   année joué au bord de l'eau, et de quoi faire sonner les autres écrans. Les sons viennent de moteur/son.js, l'eau de
   neo/onde.js. Rien ne sort sans que tu l'aies demandé : le son est coupé à chaque ouverture de la page. */
  const NEO = window.NEO,
    B = () => window.BUDGET,
    N = () => window.SON,
    $ = (id) => document.getElementById(id);
  const NB = '\u00a0',
    e = (s) => B().esc(s),
    borne = (v, a, z) => Math.min(z, Math.max(a, v)),
    P = (v, o) => NEO.prix(v, o);
  const TEINTE = () => (window.HORIZON && window.HORIZON.TEINTE) || {},
    OR = '#ffd36a';
  const HP = '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>',
    ONDES = '<path d="M15.300 9.200a4 4 0 010 5.600M17.900 6.700a7.500 7.500 0 010 10.600"/>',
    BARRE = '<path d="M16 9.800l4.400 4.400M20.400 9.800L16 14.200"/>';
  const DESSIN = {
    allume: HP + ONDES,
    coupe: HP + BARRE,
    lire: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>',
    pause: '<path d="M8 6v12M16 6v12" stroke-width="3.400"/>',
    sortir: '<path d="M12 15V4M8 7.500L12 3.500l4 4M5.500 12v7h13v-7"/>',
    notes: '<path d="M9 17.500V6l10-2v11.500"/><circle cx="6.700" cy="17.500" r="2.300"/><circle cx="16.700" cy="15.500" r="2.300"/>'
  };

  /* ---------- 1. ce que chaque jour fait entendre ---------- */
  const nomGroupe = (cat) => B().groupOf(cat).nom;
  const creux = (T, i) => {
    let m = i;
    for (let k = i + 1; k <= Math.min(T.N - 1, i + 14); k++) if (T.Bas[k] < T.Bas[m]) m = k;
    return m;
  }; // le jour le plus bas des deux semaines qui viennent, à ton rythme actuel
  const quinze = (T, i) => T.Bas[creux(T, i)];
  let besoinDe = null,
    besoinV = 0;
  function besoin() {
    // un mois ordinaire : la moitié de cette somme d'avance, et l'air est calme
    const M = NEO.M;
    if (besoinDe !== M) {
      besoinDe = M;
      const L = M.months
        .slice(-13, -1)
        .map((m) => M.stat[m] && M.stat[m].dep)
        .filter((v) => v > 0)
        .sort((a, b) => a - b);
      besoinV = L.length ? L[L.length >> 1] : 800;
    }
    return besoinV;
  }
  const force = (i) => {
    const T = NEO.T;
    return N().tension(quinze(T, i), besoin(), T.A[i]);
  }; // le vent de ce jour-là, de 0 à 1
  const opsDe = (i) => {
    // les notes d'un jour, passé ou à venir
    const T = NEO.T;
    if (i > T.auj)
      return (T.obl[i] || [])
        .filter((o) => o.montant)
        .map((o) => ({v: -o.montant, g: nomGroupe(o.cat), paye: o.type === 'paye', nom: o.label, o}));
    return (T.ops[i] || [])
      .filter((o) => !/^epargne/.test(o.k) && o.montant)
      .map((o) => ({v: o.montant, g: nomGroupe(o.cat), paye: o.cat === 'Revenus', nom: NEO.joli ? NEO.joli(o) : o.libelle, o}));
  };
  function jours(de, a) {
    const T = NEO.T,
      b = B(),
      J = [];
    for (let i = de; i <= a; i++) {
      const d = T.date(i);
      J.push({i, iso: d, wd: b.wd(d), mois: d.slice(0, 7), solde: T.A[i], avant: i ? T.A[i - 1] : T.A[i], ops: opsDe(i)});
    }
    return J;
  }
  let toutDe = null,
    ACC = null;
  function accords() {
    // l'accord de chaque mois de ta vie, le même dans le morceau, dans le film et sous le doigt
    if (toutDe === NEO.M) return ACC;
    toutDe = NEO.M;
    const T = NEO.T,
      R = N().partition(jours(debut(), T.vu), {pas: 1});
    ACC = {};
    R.E.forEach((x) => {
      if (x.q === 'accord') ACC[T.date(debut() + x.k).slice(0, 7)] = x;
    });
    return ACC;
  }
  const debut = () => {
    const T = NEO.T;
    let i = 0;
    while (i < T.vu && !(T.ops[i] || []).length) i++;
    return i;
  };

  /* ---------- 2. la prise de son : un seul contexte, ouvert par ton doigt ---------- */
  const D = {
    ctx: null,
    A: null,
    on: false,
    k: 0,
    suite: 0,
    minuterie: 0,
    jour: null,
    x: 0,
    der: 0,
    sous: false,
    hyl: null,
    joueur: false,
    film: -1e9,
    acc: 0
  };
  function ouvrirCtx() {
    // à appeler pendant un appui : le téléphone refuse sinon
    if (!N().possible()) return null;
    if (!D.ctx) {
      const X = window.AudioContext || window.webkitAudioContext;
      try {
        D.ctx = new X({latencyHint: 'interactive'});
      } catch (x) {
        try {
          D.ctx = new X();
        } catch (y) {
          return null;
        }
      }
    }
    if (D.ctx.state !== 'running' && D.ctx.resume) {
      const r = D.ctx.resume();
      if (r && r.catch) r.catch(() => {});
    }
    return D.ctx;
  }
  const session = (t) => {
    try {
      if (navigator.audioSession) navigator.audioSession.type = t;
    } catch (x) {}
  }; // « playback » : on l'entend même si le bouton silencieux du téléphone est mis
  const auFilm = () => performance.now() - D.film < 1500; // le film tourne : il dit chaque jour qu'il traverse
  const surMer = () =>
    (NEO.bureau && NEO.bureau.actif()) ||
    (NEO.espace === 'maintenant' && !document.documentElement.classList.contains('n-fige') && scrollY < innerHeight * 0.8);
  function allumer() {
    if (D.on) return true;
    if (!ouvrirCtx()) {
      B().toast('Ce navigateur ne sait pas faire de son.');
      return false;
    }
    session('ambient');
    D.on = true;
    const t = D.ctx.currentTime;
    D.A = N().atelier(D.ctx, {volume: 0});
    D.A.volume(0.9, t + 0.02, 0.5);
    D.k = 0;
    D.suite = t + 0.15;
    D.jour = null;
    D.sous = false;
    D.hyl = null;
    D.minuterie = setInterval(battre, 180);
    battre();
    boutons();
    verifier(() => {
      if (D.on) couper();
    });
    return true;
  }
  function verifier(rate) {
    setTimeout(() => {
      if (D.ctx && D.ctx.state !== 'running' && !document.hidden) {
        rate();
        B().toast('Ton téléphone a gardé le son coupé. Touche encore le bouton.');
      }
    }, 900);
  }
  function couper() {
    if (!D.on) return;
    D.on = false;
    clearInterval(D.minuterie);
    const A = D.A;
    D.A = null;
    if (A && D.ctx) {
      A.volume(0, D.ctx.currentTime, 0.09);
      setTimeout(() => {
        A.taire();
        if (!D.on && !D.joueur && D.ctx) D.ctx.suspend();
      }, 520);
    }
    boutons();
  }
  const meteo = () => (window.HORIZON && window.HORIZON.S && window.HORIZON.S.meteo) || null;
  const nuitLa = () => {
    const A = window.ASTRES;
    return A ? A.soleil(Date.now(), 16.25, -61.55).el < -5 : false;
  };
  function battre() {
    // toutes les 180 ms : la rafale d'après, le vent, la pluie, et la nuit les grenouilles
    if (!D.on || !NEO.T || D.ctx.state !== 'running') return;
    const T = NEO.T,
      t = D.ctx.currentTime,
      H = window.HORIZON,
      film = auFilm(),
      mer = surMer(),
      i = film && D.jour != null ? D.jour : mer && H && H.S && H.S.jour != null ? H.S.jour : T.auj,
      m = i === T.auj ? meteo() : null,
      x = force(i);
    D.x = x;
    const fond = mer ? 1 : film ? 0.5 : 0;
    D.A.regler(t, {x, vent: Math.max(m ? borne(m.vent || 0, 0, 1) : 0.12, x - 0.4), pluie: m ? borne(m.pluie || 0, 0, 1) : 0, fond}, 0.35);
    const sous = (mer || film) && T.A[i] < 0;
    if (sous !== D.sous) {
      D.sous = sous;
      D.A.sous(t, sous);
    }
    while (D.suite < t + 0.45) D.suite += D.A.vague(Math.max(t + 0.02, D.suite), x, D.k++) * 0.62;
    if (D.sous && Math.random() < 0.6) D.A.bulle(t + Math.random() * 0.18);
    if (i === T.auj && mer && nuitLa()) {
      if (!D.hyl) D.hyl = [0, 1, 2, 3, 4, 5].map((k) => t + 0.4 + k * 0.23);
      D.hyl = D.hyl.map((u, k) => {
        while (u < t + 0.3) u += D.A.hylode(Math.max(t, u), k, 1.2);
        return u;
      });
    } else D.hyl = null;
  }
  // un jour traversé par ton doigt, par le film ou par une course : ses gouttes tombent. Trop vite, seules les plus grosses comptent
  function suivre(i, film) {
    if (!D.on || !NEO.T) return;
    const avant = D.jour;
    D.jour = i;
    if (film) D.film = performance.now();
    if (avant == null || i === avant || Math.abs(i - avant) > 45) return;
    const T = NEO.T,
      t = D.ctx.currentTime;
    let L = [];
    const pas = i > avant ? 1 : -1;
    for (let k = avant + pas; k !== i + pas; k += pas)
      if (k >= 0 && k < T.N) {
        L = L.concat(opsDe(k).map((o) => Object.assign(o, {wd: B().wd(T.date(k)), k})));
        const m = T.date(k);
        if (m.slice(8) === '01' && accords()[m.slice(0, 7)] && t - (D.acc || 0) > 0.7) {
          D.acc = t;
          const c = accords()[m.slice(0, 7)];
          D.A.accord(t, {c: c.c, mieux: c.mieux, fin: t + 2.2}, 0.8);
        }
      }
    const serre = t - D.der < 0.09,
      nb = serre ? 1 : 3;
    if (serre && !L.some((o) => Math.abs(o.v) >= 80)) return;
    L.sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
      .slice(0, nb)
      .forEach((o, q) => {
        D.der = t;
        sonner(D.A, o, t + q * 0.07);
      });
  }
  const voie = (wd) => ((((wd + 6) % 7) - 3) / 3) * 0.8; // lundi à gauche, dimanche à droite
  function sonner(A, o, t, v) {
    const c = accords()[NEO.T.date(Math.min(o.k == null ? NEO.T.auj : o.k, NEO.T.auj)).slice(0, 7)];
    if (o.v > 0) A.harpe(t, {v: o.v, paye: o.paye, c: (c && c.c) || N().MAJEUR[0]}, v);
    else A.goutte(t, N().note(o.v), voie(o.wd || 0), v);
  }
  // une corde pincée, pour « Et si tu avais… » : grave quand l'achat est gros
  function corde(c) {
    if (!D.on) return;
    const t = D.ctx.currentTime;
    if (t - D.der < 0.028) return;
    D.der = t;
    const v = Math.abs(c.s || c.plus || c.cote || c.frais || 100) / 100;
    D.A.corde(
      t,
      N().GAMME[N().degre(v)] + (c.frais && !c.L.length ? 12 : 0),
      0.16 + 0.05 * Math.log10(1 + v),
      (Math.random() - 0.5) * 0.8,
      c.frais ? 0.75 : 0.5
    );
  }

  /* ---------- 3. l'interrupteur ---------- */
  const bouton = (cl) =>
    '<button type="button" class="n-rond so-bt' +
    (cl ? ' ' + cl : '') +
    '" data-act="son" aria-pressed="' +
    D.on +
    '" aria-label="' +
    (D.on ? 'Couper le son' : 'Allumer le son') +
    '">' +
    NEO.svg(D.on ? DESSIN.allume : DESSIN.coupe, 21) +
    '</button>';
  function boutons() {
    document.querySelectorAll('.so-bt').forEach((b) => {
      b.setAttribute('aria-pressed', String(D.on));
      b.setAttribute('aria-label', D.on ? 'Couper le son' : 'Allumer le son');
      b.innerHTML = NEO.svg(D.on ? DESSIN.allume : DESSIN.coupe, 21);
    });
  }
  function phraseVent(i) {
    // en clair : pourquoi le vent fait ce bruit, avec les chiffres que la page donne partout
    const T = NEO.T,
      b = B(),
      dit = maj(N().mot(force(i))) + ' : ';
    if (T.A[i] < 0) return dit + 'sous zéro, tu es au sous-sol.';
    const m = creux(T, i),
      v = T.Bas[m],
      futur = m > T.auj;
    if (v < 0) {
      let k = i;
      while (T.Bas[k] >= 0) k++;
      return dit + (k > T.auj ? 'à ton rythme actuel, tu passes' : 'ton compte est passé') + ' sous zéro le ' + b.fj(T.date(k)) + '.';
    }
    return (
      dit +
      (m === i
        ? 'il ' +
          (futur || i === T.auj ? 'te reste ' : 'te restait ') +
          P(v, {rond: 1}) +
          ' et ça ne descend pas plus bas de deux semaines.'
        : (futur ? 'il te restera ' : 'il te restait ') +
          P(v, {rond: 1}) +
          ' le ' +
          b.fj(T.date(m)) +
          (futur ? suite(T, m) : ', au plus bas.'))
    );
  }
  // la phrase ne regarde que deux semaines : ce qui vient juste après se dit aussi, sinon « au plus bas » mentirait
  function suite(T, m) {
    const fin = Math.min(T.N - 1, m + 45);
    let k = m;
    while (k <= fin && T.Bas[k] >= 0) k++;
    return k <= fin ? ', puis tu passes sous zéro le ' + B().fj(T.date(k)) + ', à ton rythme actuel.' : ', au plus bas des deux semaines.';
  }
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  let tDit = 0;
  function annoncer() {
    // au premier son : ce que tu entends, et la porte vers ton morceau
    let z = $('so-dit');
    if (!z) {
      z = document.createElement('div');
      z.id = 'so-dit';
      z.className = 'so-dit';
      z.setAttribute('role', 'status');
      const h = $('n-heros');
      if (!h) return;
      h.appendChild(z);
    }
    z.innerHTML =
      '<p>' +
      phraseVent(window.HORIZON && window.HORIZON.S.jour != null ? window.HORIZON.S.jour : NEO.T.auj) +
      '</p><button type="button" class="d-bt" data-act="morceau">Ton année en musique</button>';
    z.hidden = false;
    $('n-heros').classList.add('so-parle');
    clearTimeout(tDit);
    tDit = setTimeout(taire, 9000);
  }
  const taire = () => {
    const z = $('so-dit');
    if (z) z.hidden = true;
    $('n-heros').classList.remove('so-parle');
  };
  function basculer(b) {
    if (D.on) {
      couper();
      taire();
      return;
    }
    if (allumer() && b && b.id === 'n-son') annoncer();
  }

  /* ---------- 4. le morceau ---------- */
  const S = {
    per: null,
    R: null,
    J: null,
    X: null,
    t: 0,
    joue: false,
    A: null,
    t0: 0,
    prog: 0,
    vu: 0,
    k: 0,
    suite: 0,
    regle: 0,
    eau: null,
    or: 0,
    sous: 0,
    x: 0,
    raf: 0,
    der: 0,
    dits: [],
    cv: null,
    L: 0,
    H: 0,
    scrub: false,
    fini: false,
    fichier: null,
    q: 1,
    lents: 0,
    traine: 0
  };
  function periodes() {
    // ce mois-ci, chaque année, puis tout
    const T = NEO.T,
      M = NEO.M,
      d0 = debut(),
      y1 = +M.connuLe.slice(0, 4), // la musique s'arrête au dernier jour que ta banque a montré
      L = [
        {
          id: 'mois',
          nom: M.vuMois === M.cur ? 'Ce mois-ci' : maj(B().fml(M.vuMois)),
          titre: B().fml(M.vuMois),
          de: T.idx(M.vuMois + '-01'),
          a: T.vu,
          pas: 0.55
        }
      ];
    for (let y = y1; y >= +T.date(d0).slice(0, 4); y--) {
      const de = Math.max(d0, T.idx(y + '-01-01')),
        a = Math.min(T.vu, T.idx(y + '-12-31'));
      if (a - de > 40) L.push({id: String(y), nom: String(y), titre: String(y), de, a, pas: 0.2});
    }
    L.push({id: 'tout', nom: 'Tes 3 ans', titre: 'tes ' + Math.round((T.vu - d0) / 365.25) + ' ans', de: d0, a: T.vu, pas: 0.12});
    L[L.length - 1].nom = maj(L[L.length - 1].titre);
    return L;
  }
  function mois1(id) {
    // n'importe quel mois de ta vie peut se jouer
    if (!/^\d{4}-\d\d$/.test(id || '')) return null;
    const T = NEO.T,
      de = Math.max(debut(), T.idx(id + '-01')),
      a = Math.min(T.vu, T.idx(id + '-01') + B().dim(id) - 1);
    return a >= de ? {id, nom: maj(B().fml(id)), titre: B().fml(id), de, a, pas: 0.55} : null;
  }
  // ton année ; tant qu'elle n'a pas quarante jours, la précédente
  const parDefaut = (L) => {
    const y = +NEO.M.connuLe.slice(0, 4);
    return L.find((x) => x.id === String(y)) || L.find((x) => x.id === String(y - 1)) || L[0];
  };
  function preparer(id) {
    const L = periodes(),
      p = L.find((x) => x.id === id) || mois1(id) || parDefaut(L);
    S.per = p;
    S.J = jours(p.de, p.a);
    S.X = S.J.map((j) => force(j.i));
    S.R = N().partition(S.J, {pas: p.pas});
    S.fichier = null;
    S.fini = false;
    return S.R;
  }
  const duree = (s) => {
    const m = Math.floor(s / 60),
      r = Math.round(s % 60);
    return m ? m + ' min ' + String(r).padStart(2, '0') : r + ' s';
  };
  const compter = () => {
    const R = S.R,
      n = (q) => R.E.filter((x) => x.q === q).length;
    return {
      gouttes: n('goutte'),
      harpes: n('harpe'),
      majeur: R.mois.filter((m) => m.mieux).length,
      mois: R.mois.length,
      eau: S.J.filter((j) => j.solde < 0).length
    };
  };

  const jourDe = (t) => borne(Math.floor(t / S.R.pas + 1e-6), 0, S.J.length - 1);
  // l'horloge du morceau : celle du son quand il y en a, sinon celle de l'écran
  const horloge = () =>
    S.A && D.ctx ? D.ctx.currentTime - Math.min(0.3, D.ctx.outputLatency || D.ctx.baseLatency || 0) : performance.now() / 1000;
  function lancer(t) {
    // démarre (ou reprend) à la seconde t du morceau
    S.t = borne(t == null ? S.t : t, 0, S.R.duree);
    if (S.fini) {
      S.fini = false;
      S.t = 0;
    }
    const fin = $('so-fin');
    if (fin) fin.hidden = true;
    ouvrirCtx();
    session('playback');
    D.joueur = true;
    if (S.A) S.A.taire();
    S.A = D.ctx ? N().atelier(D.ctx, {volume: 0}) : null;
    const pret = 0.09;
    if (S.A) {
      const n = D.ctx.currentTime;
      S.t0 = n + pret - S.t;
      S.A.volume(1, n, 0.05);
      N().reprendre(S.A, S.R, S.t, S.t0);
      S.A.regler(n, {x: S.X[0], fond: 0}, 0.02);
      S.suite = n + 0.05;
    } else S.t0 = performance.now() / 1000 - S.t;
    S.prog = S.t;
    S.vu = S.t;
    S.k = 0;
    S.regle = 0;
    S.joue = true;
    S.der = 0;
    etatBoutons();
    bouger();
    if (S.A) verifier(arreter);
  }
  function arreter() {
    if (!S.joue) return;
    S.joue = false;
    const A = S.A;
    S.A = null;
    if (A && D.ctx) {
      A.volume(0, D.ctx.currentTime, 0.05);
      setTimeout(() => A.taire(), 380);
    }
    etatBoutons();
  }
  function programmer() {
    // un peu en avance sur l'oreille, jamais tout d'un coup
    if (!S.A || !S.joue) return;
    const n = D.ctx.currentTime,
      t = n - S.t0,
      z = Math.min(S.R.duree + 0.01, t + Math.max(0.32, Math.min(1.2, S.traine * 2.5)));
    if (z > S.prog) {
      N().programmer(S.A, S.R, S.prog, z, S.t0);
      S.prog = z;
    }
    const x = S.X[borne(Math.round(t / S.R.pas), 0, S.X.length - 1)];
    while (S.suite < n + 0.45) S.suite += S.A.vague(Math.max(n + 0.02, S.suite), x, S.k++) * 0.62;
    if (n - S.regle > 0.25) {
      S.regle = n;
      S.A.regler(n, {x, vent: Math.max(0, x - 0.35), fond: t < S.R.duree ? 0.55 : 0}, 0.4);
    }
    if (S.J[borne(Math.floor(t / S.R.pas), 0, S.J.length - 1)].solde < 0 && Math.random() < 0.13) S.A.bulle(n + 0.03);
  }
  function tomber(x) {
    // une note visible : un rond dans l'eau
    const o = x.op,
      j = S.J[x.k];
    if (x.q === 'eau' || x.q === 'basse' || x.q === 'accord') return;
    if (x.q === 'harpe') {
      if (x.paye) {
        S.or = 1;
        S.eau.vague(OR, 0.9);
      } else S.eau.goutte(voie(j.wd), 0.55, OR, 0.35 + (0.2 * Math.log10(1 + x.v)) / 3);
    } else {
      const n = x.n;
      S.eau.goutte(
        x.pan,
        1 - borne(Math.log10(Math.max(1, -x.v)) / 3, 0, 1) * 0.95,
        TEINTE()[o.g] || TEINTE().Autres,
        borne((n.force - 0.07) / 0.34, 0.06, 1)
      );
    }
    const seuil = S.per.pas > 0.4 ? 8 : S.per.id === 'tout' ? 180 : 70,
      n = performance.now();
    if (Math.abs(x.v) < seuil || (S.dits.length && n - S.dits[S.dits.length - 1].n < 330)) return;
    const l = S.eau.lieu(x.q === 'harpe' ? 0 : x.pan, x.q === 'harpe' ? 0.45 : 1 - borne(Math.log10(Math.max(1, -x.v)) / 3, 0, 1) * 0.95);
    etiqueter(l, o, n);
  }
  let regle = null;
  const large = (t, f) => {
      if (!regle) regle = document.createElement('canvas').getContext('2d');
      regle.font = f;
      return regle.measureText(t).width;
    },
    FN = '600 15px Instrument, sans-serif',
    FM = '700 19px Bricolage, sans-serif';
  function etiqueter(l, o, n) {
    // le nom d'une grosse goutte, là où il reste de la place ; sinon il se tait
    const nom = o.nom.length > 24 ? o.nom.slice(0, 23).replace(/[\s,;—–-]+$/, '') + '…' : o.nom,
      w = Math.max(large(B().eur0(o.v), FM) + 8, large(nom, FN)) / 2 + 9,
      px = borne(l.px, w, S.L - w),
      haut = S.H * 0.27 + 34,
      bas = S.H - ($('so-part') ? S.H - $('so-part').getBoundingClientRect().top : 200) - 12;
    for (const dy of [0, -44, 44, -88, 88]) {
      const y = l.py - 16 + dy;
      if (y - 40 < haut || y + 6 > bas) continue;
      if (
        S.dits.some((d) => {
          const a = (n - d.n) / 1900,
            yd = d.y - 34 * a;
          return Math.abs(px - d.x) < w + d.w && Math.abs(y - yd) < 42;
        })
      )
        continue;
      S.dits.push({n, x: px, y, w, nom, v: o.v});
      return;
    }
  }
  function image(ms) {
    S.raf = 0;
    if (!S.cv || !S.cv.isConnected || document.hidden) return;
    const vrai = S.der ? (ms - S.der) / 1000 : 0.016,
      dt = Math.min(0.1, vrai);
    S.traine = Math.max(vrai, S.traine * 0.97);
    S.der = ms;
    if (S.joue && !S.scrub) {
      programmer();
      S.t = Math.max(0, horloge() - S.t0);
      for (const x of S.R.E) {
        if (x.t < S.vu) continue;
        if (x.t >= S.t) break;
        tomber(x);
      }
      S.vu = S.t;
      if (S.t >= S.R.duree + 0.6) finir();
    }
    const k = jourDe(S.t),
      j = S.J[k],
      m = 1 - Math.exp(-dt * 3);
    S.x += (S.X[k] - S.x) * m;
    S.sous += ((j.solde < 0 ? 1 : 0) - S.sous) * (1 - Math.exp(-dt * 9));
    S.or *= Math.exp(-dt * 1.5);
    if (!S.eau.perdue()) {
      S.eau.avancer(dt);
      S.eau.dessiner({t: ms / 1000, x: S.x, sous: S.sous, or: S.or, lune: luneDe(j.i)});
    }
    dits(ms);
    ecrire(k);
    curseur();
    peine(dt);
    if (S.joue || S.scrub || !S.eau.calme() || S.dits.length || S.or > 0.01) bouger();
    else S.der = 0;
  }
  const bouger = () => {
    if (!S.raf && S.cv && !NEO.reduit) S.raf = NEO.raf(image);
    else if (NEO.reduit && S.cv) fixe();
  };
  function peine(dt) {
    if (dt > 0.034) S.lents++;
    else if (S.lents > 0) S.lents -= 0.4;
    if (S.lents > 16 && S.q > 0.5) {
      S.lents = 0;
      S.q *= 0.8;
      tailler();
    }
  } // un téléphone qui peine reçoit une image plus légère
  let tFixe = 0;
  function fixe() {
    // mouvement réduit : l'eau ne bouge pas, le texte et le curseur suivent le son
    clearTimeout(tFixe);
    if (!S.cv) return;
    if (S.joue && !S.scrub) {
      programmer();
      S.t = Math.max(0, horloge() - S.t0);
      S.vu = S.t;
      if (S.t >= S.R.duree + 0.6) finir();
    }
    const k = jourDe(S.t),
      j = S.J[k],
      cle = j.mois + (j.solde < 0);
    if (S.fixe !== cle) {
      S.fixe = cle;
      S.eau.dessiner({t: 3, x: S.X[k], sous: j.solde < 0 ? 1 : 0, or: 0, lune: luneDe(j.i)});
    }
    ecrire(k);
    curseur();
    if (S.joue) tFixe = setTimeout(fixe, 90);
  }
  const LUNES = {};
  const luneDe = (i) => {
    if (LUNES[i] == null)
      LUNES[i] = window.ASTRES ? window.ASTRES.lune(Date.parse(NEO.T.date(i) + 'T12:00:00Z') + 13 * 36e5, 16.25, -61.55).phase : 0.5;
    return LUNES[i];
  }; // 21 h, chez toi
  function finir() {
    S.joue = false;
    S.fini = true;
    const A = S.A;
    S.A = null;
    if (A) setTimeout(() => A.taire(), 2600);
    etatBoutons();
    const c = compter(),
      b = B(),
      f = $('so-fin');
    if (!f) return;
    f.innerHTML =
      '<p class="so-fg">' +
      maj(e(S.per.titre)) +
      ", c'était</p><ul><li><b>" +
      b.dec(c.gouttes, 0) +
      '</b> ' +
      (c.gouttes > 1 ? 'gouttes' : 'goutte') +
      ', tes paiements</li><li><b>' +
      c.harpes +
      '</b> ' +
      (c.harpes > 1 ? 'harpes' : 'harpe') +
      ", l'argent reçu</li>" +
      (c.mois > 1 ? '<li><b>' + c.majeur + '</b> mois en majeur sur ' + c.mois + '</li>' : '') +
      '<li><b>' +
      c.eau +
      '</b> ' +
      (c.eau > 1 ? 'jours' : 'jour') +
      ' la tête sous l\'eau</li></ul><div class="d-boutons"><button type="button" class="d-bt fort" data-so="lire">Réécouter</button><button type="button" class="d-bt" data-so="sortir">Emporter</button></div>';
    f.hidden = false;
  }

  /* ce qui s'écrit : le mois, le solde, la force du vent, et le nom des grosses gouttes */
  let dernier = '';
  function ecrire(k) {
    const j = S.J[k],
      cle = k + '|' + NEO.pref.discret;
    if (cle === dernier) return;
    dernier = cle;
    const b = B(),
      m = $('so-mois'),
      z = $('so-solde');
    if (!m) return;
    const t = S.per.pas > 0.4 ? b.fjj(j.iso) : b.fml(j.mois);
    if (m.dataset.t !== t) {
      m.dataset.t = t;
      m.textContent = maj(t);
    }
    z.innerHTML = P(j.solde, {rond: 1}) + '<span>' + (j.solde < 0 ? 'au sous-sol' : N().mot(S.X[k])) + '</span>';
    z.classList.toggle('neg', j.solde < 0);
    const q = $('so-part');
    q.setAttribute('aria-valuenow', k);
    q.setAttribute(
      'aria-valuetext',
      b.fj(j.iso) + ' ' + j.iso.slice(0, 4) + (NEO.pref.discret ? '' : ', solde ' + b.eur0(j.solde)) + ', ' + N().mot(S.X[k])
    );
  }
  function dits(ms) {
    const c = $('so-dits'),
      g = c && c.getContext('2d');
    if (!g) return;
    const d = c.width / Math.max(1, S.L);
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, S.L, S.H);
    S.dits = S.dits.filter((x) => performance.now() - x.n < 1900);
    g.textAlign = 'center';
    S.dits.forEach((x) => {
      const a = (performance.now() - x.n) / 1900,
        y = x.y - 34 * a;
      g.globalAlpha = Math.min(1, a * 9) * Math.min(1, (1 - a) * 3);
      g.shadowColor = 'rgba(6,5,15,.95)';
      g.shadowBlur = 8;
      g.font = FN;
      g.fillStyle = '#eaf6fb';
      g.fillText(x.nom, x.x, y);
      if (!NEO.pref.discret) {
        g.font = FM;
        g.fillStyle = x.v > 0 ? OR : '#fff';
        g.fillText((x.v > 0 ? '+' : '') + B().eur0(x.v), x.x, y - 19);
      }
    });
    g.globalAlpha = 1;
    g.shadowBlur = 0;
  }

  /* la partition : chaque point est une note, les traits d'or sont l'argent reçu, le rouge est sous zéro */
  const F = {dim: null, vif: null, g: 14, h: 0, w: 0};
  const fx = (t) => F.g + (t / S.R.duree) * (F.w - 2 * F.g),
    ft = (x) => borne((x - F.g) / (F.w - 2 * F.g), 0, 1) * S.R.duree;
  function tracer(g, W, H, vif, d, marge) {
    // la même partition pour l'écran et pour la vignette
    const G = marge == null ? F.g : marge,
      R = S.R,
      X = (t) => G + (t / R.duree) * (W - 2 * G),
      bas = H - 22,
      Y = (q) => 8 + (1 - q / 21) * (bas - 20);
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, W, H);
    const T = TEINTE();
    g.fillStyle = vif ? 'rgba(255,120,98,.34)' : 'rgba(255,120,98,.17)';
    let s = null;
    S.J.concat([{solde: 1}]).forEach((j, k) => {
      if (j.solde < 0 && s == null) s = k;
      else if (j.solde >= 0 && s != null) {
        g.fillRect(X(s * R.pas), 0, Math.max(1, X(k * R.pas) - X(s * R.pas)), bas);
        s = null;
      }
    });
    R.E.forEach((x) => {
      if (x.q !== 'harpe') return;
      const h = borne(Math.log10(Math.max(1, x.v)) / 3, 0.1, 1) * (bas - 12),
        px = X(x.t);
      g.strokeStyle = vif ? 'rgba(255,211,106,.95)' : 'rgba(255,211,106,.36)';
      g.lineWidth = x.paye ? 2.4 : 1.2;
      g.beginPath();
      g.moveTo(px, bas);
      g.lineTo(px, bas - h);
      g.stroke();
    });
    g.globalAlpha = vif ? 1 : 0.42;
    R.E.forEach((x) => {
      if (x.q !== 'goutte') return;
      g.fillStyle = T[x.op.g] || T.Autres;
      g.beginPath();
      g.arc(X(x.t), Y(N().degre(x.v)), 1.3 + (3.4 * (x.n.force - 0.07)) / 0.34, 0, 6.2832);
      g.fill();
    });
    g.globalAlpha = 1;
    g.font = '500 14px Instrument, sans-serif';
    g.textAlign = 'left';
    g.fillStyle = vif ? '#fff' : '#c0bcd2';
    let libre = -1e9;
    const an = S.per.id === 'tout';
    if (R.mois.length > 1)
      R.mois.forEach((m) => {
        const px = X(m.t);
        g.fillStyle = 'rgba(228,224,244,' + (vif ? 0.4 : 0.2) + ')';
        g.fillRect(px, bas, 1, 5);
        const t = an
          ? m.mois.slice(5) === '01'
            ? m.mois.slice(0, 4)
            : ''
          : B()
              .MOIS[+m.mois.slice(5) - 1].slice(0, W > 640 ? 9 : 1)
              .toUpperCase();
        g.fillStyle = vif ? '#fff' : '#c0bcd2';
        if (t && px > libre) {
          const c = W > 640 && !an ? t.toLowerCase() : t;
          g.fillText(c, px + 3, H - 4);
          libre = px + g.measureText(c).width + 6;
        }
      });
    else
      [1, 8, 15, 22, 29].forEach((n) => {
        if (n <= S.J.length) g.fillText(n === 1 ? '1er' : String(n), X((n - 1) * R.pas), H - 4);
      });
  }
  function partition2() {
    const z = $('so-part'),
      c = z && z.querySelector('canvas');
    if (!z || !z.clientWidth) return;
    const d = Math.min(2, window.devicePixelRatio || 1),
      W = z.clientWidth,
      H = z.clientHeight;
    F.w = W;
    F.h = H;
    F.d = d;
    [
      ['dim', false],
      ['vif', true]
    ].forEach(([k, v]) => {
      const q = F[k] || (F[k] = document.createElement('canvas'));
      q.width = Math.round(W * d);
      q.height = Math.round(H * d);
      tracer(q.getContext('2d'), W, H, v, d);
    });
    c.width = Math.round(W * d);
    c.height = Math.round(H * d);
    F.px = null;
    curseur();
  }
  function curseur() {
    const z = $('so-part'),
      c = z && z.querySelector('canvas');
    if (!c || !F.dim) return;
    const x = Math.round(fx(Math.min(S.t, S.R.duree)) * F.d);
    if (F.px === x) return;
    F.px = x;
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    if (x > 0) g.drawImage(F.vif, 0, 0, x, c.height, 0, 0, x, c.height);
    if (x < c.width) g.drawImage(F.dim, x, 0, c.width - x, c.height, x, 0, c.width - x, c.height);
    g.fillStyle = '#fff';
    g.fillRect(x - F.d, 0, 2 * F.d, c.height - 18 * F.d);
  }

  /* le doigt sur la partition : une boîte à musique */
  let doigt = null;
  function viser(px) {
    const t = ft(px),
      a = S.t;
    S.t = S.vu = t;
    if (doigt) {
      const L = S.R.E.filter((x) => (x.q === 'goutte' || x.q === 'harpe') && x.t > Math.min(a, t) && x.t <= Math.max(a, t))
          .sort((p, q) => Math.abs(q.v) - Math.abs(p.v))
          .slice(0, 3),
        n = D.ctx.currentTime;
      L.forEach((x, q) => {
        doigt.evenement(x, n + q * 0.045, 0.9);
        if (S.eau) tomber(x);
      });
    } else if (S.eau)
      S.R.E.filter((x) => x.q === 'goutte' && x.t > Math.min(a, t) && x.t <= Math.max(a, t))
        .slice(0, 2)
        .forEach(tomber);
    bouger();
  }
  function gestes(z) {
    let sur = false,
      tenu = false,
      x0 = 0,
      y0 = 0,
      jouait = false;
    const px = (ev) => ev.clientX - z.getBoundingClientRect().left;
    const prendre = (ev) => {
      tenu = true;
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (x) {}
      jouait = S.joue;
      arreter();
      S.fini = false;
      $('so-fin').hidden = true;
      S.scrub = true;
      ouvrirCtx();
      session('playback');
      D.joueur = true;
      if (D.ctx && !doigt) doigt = N().atelier(D.ctx, {volume: 1});
      viser(px(ev));
    };
    z.addEventListener('pointerdown', (ev) => {
      if (ev.button) return;
      sur = true;
      tenu = false;
      x0 = ev.clientX;
      y0 = ev.clientY;
      if (ev.pointerType === 'mouse') prendre(ev);
    });
    z.addEventListener('pointermove', (ev) => {
      if (!sur) return;
      if (!tenu) {
        const dx = Math.abs(ev.clientX - x0);
        if (dx < 5 || dx < Math.abs(ev.clientY - y0)) return;
        prendre(ev);
      }
      viser(px(ev));
    });
    const lacher = (ev, bon) => {
      if (!sur) return;
      sur = false;
      if (!tenu && bon) {
        prendre(ev);
      }
      if (!tenu) return;
      tenu = false;
      S.scrub = false;
      if (jouait) lancer();
      else bouger();
    };
    z.addEventListener('pointerup', (ev) => lacher(ev, true));
    z.addEventListener('pointercancel', (ev) => lacher(ev, false));
    z.addEventListener('keydown', (ev) => {
      const p = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 30, PageDown: -30, Home: -1e5, End: 1e5}[ev.key];
      if (!p) return;
      ev.preventDefault();
      ev.stopPropagation();
      const j = S.joue;
      arreter();
      S.fini = false;
      $('so-fin').hidden = true;
      S.t = S.vu = borne(Math.round(S.t / S.R.pas) + p, 0, S.J.length - 1) * S.R.pas;
      if (j) lancer();
      else bouger();
    });
  }
  function eau(cv) {
    // toucher l'eau : elle répond, plus grave près de toi
    cv.addEventListener('pointerdown', (ev) => {
      const r = cv.getBoundingClientRect(),
        x = ev.clientX - r.left,
        y = ev.clientY - r.top,
        m = S.eau && S.eau.toucher(x, y, '#c9f3ff', 0.5);
      if (!m) return;
      const v = Math.pow(10, borne(3 - ((m.z - 1.4) / 7) * 3, 0, 2.9));
      ouvrirCtx();
      session('playback');
      D.joueur = true;
      if (D.ctx) {
        if (!doigt) doigt = N().atelier(D.ctx, {volume: 1});
        doigt.goutte(D.ctx.currentTime + 0.01, N().note(-v), borne((x / r.width) * 2 - 1, -0.8, 0.8));
      }
      const i = $('so-invite');
      if (i) i.classList.add('parti');
      bouger();
    });
  }

  /* emporter le morceau : enregistré ici, plus vite que le temps réel */
  let enCours = false;
  async function sortir(b) {
    if (S.fichier) {
      const q = await NEO.emporter([S.fichier], 'Mon argent en musique');
      if (q === 'telecharge') $('so-info').textContent = "Ton morceau est dans tes téléchargements. On n'y entend aucun montant.";
      return;
    }
    if (enCours) return;
    enCours = true;
    const L = [].slice.call(document.querySelectorAll('[data-so=sortir]')),
      dire = (t) =>
        L.forEach((x) => {
          if (x.classList.contains('d-bt')) x.textContent = t;
          else {
            x.setAttribute('aria-label', t);
            $('so-info').textContent = t;
          }
        });
    const p = S.per,
      R = S.R,
      X = S.X;
    try {
      let der = 0;
      dire("J'enregistre…");
      const buf = await N().enregistrer(R, X, {
        sr: R.duree > 100 ? 24000 : 32000,
        dire: (k) => {
          const n = performance.now();
          if (n - der > 120) {
            der = n;
            dire("J'enregistre, " + Math.round(k * 100) + NB + '%');
          }
        }
      });
      const u = N().wav(buf);
      if (S.per !== p) {
        enCours = false;
        return;
      }
      S.fichier = {nom: 'mon-argent-en-musique-' + (p.id === 'mois' ? NEO.M.cur : p.id) + '.wav', type: 'audio/wav', u};
      const poids = B().dec(u.length / 1048576, 1) + NB + 'Mo';
      L.forEach((x) => {
        if (x.classList.contains('d-bt')) x.textContent = 'Emporter, ' + poids;
      });
      $('so-info').innerHTML = '<button type="button" class="d-bt fort" data-so="sortir">Emporter ce morceau, ' + poids + '</button>';
      if (!NEO.partageable([S.fichier])) {
        enCours = false;
        sortir(b);
        return;
      }
    } catch (x) {
      console.error('son', x);
      dire("Je n'ai pas pu l'enregistrer sur cet appareil.");
    }
    enCours = false;
  }

  /* les clés : cinq sons à écouter un par un */
  const CLES = [
    ['goutte', 'Un paiement', 'Une goutte. Plus il est gros, plus elle est grave.'],
    ['harpe', "L'argent qui arrive", 'Une harpe qui monte.'],
    ['majeur', 'Un mois qui finit mieux', "L'accord est en majeur."],
    ['mineur', 'Un mois qui finit moins bien', "L'accord est en mineur."],
    ['zero', 'Sous zéro', 'Tu descends au sous-sol, tout devient sourd.'],
    ['calme', 'Air calme', "Même au plus bas des deux semaines qui suivent, il reste plus d'un demi-mois ordinaire."],
    ['agitee', 'Grand vent', 'Tu vas passer sous zéro dans les deux semaines.']
  ];
  function ecouter(k) {
    arreter();
    ouvrirCtx();
    session('playback');
    D.joueur = true;
    if (!D.ctx) return;
    if (S.demo) {
      const o = S.demo;
      o.volume(0, D.ctx.currentTime, 0.04);
      setTimeout(() => o.taire(), 300);
    }
    const A = (S.demo = N().atelier(D.ctx, {volume: 1})),
      t = D.ctx.currentTime + 0.05,
      n = N(),
      c = n.MAJEUR[0];
    if (k === 'goutte') [3, 12, 45, 140, 900].forEach((v, i) => A.goutte(t + i * 0.42, n.note(-v), (i - 2) * 0.3));
    else if (k === 'harpe') {
      A.harpe(t, {v: 60, c});
      A.harpe(t + 1.1, {v: 1000, paye: true, c});
    } else if (k === 'majeur' || k === 'mineur') {
      const q = k === 'majeur' ? c : n.MINEUR[0];
      A.accord(t, {c: q, mieux: k === 'majeur', fin: t + 2.6}, 2.2);
      [0, 1, 2, 3].forEach((i) => A.goutte(t + 0.4 + i * 0.4, n.note(-[20, 8, 30, 6][i]), 0));
    } else if (k === 'zero') {
      A.accord(t, {c, mieux: true, fin: t + 4}, 2);
      [0, 1, 2, 3, 4, 5, 6, 7].forEach((i) => A.goutte(t + 0.2 + i * 0.4, n.note(-[12, 30, 7, 18, 60, 9, 25, 14][i]), 0));
      A.sous(t + 1.5, true);
      n.bulles(A, t + 1.5, t + 3, Math.random);
      A.sous(t + 3, false);
    } else {
      const x = k === 'calme' ? 0.03 : 0.76;
      let u = t;
      for (let i = 0; i < 3 && u < t + 9; i++) u += A.vague(u, x, i) * 0.62;
      A.regler(t, {x, vent: Math.max(0, x - 0.3), fond: 1}, 0.1);
      setTimeout(() => {
        if (S.demo === A && D.ctx) A.volume(0, D.ctx.currentTime, 0.6);
      }, 7000);
    }
  }

  /* ---------- 5. l'écran ---------- */
  function etatBoutons() {
    const b = $('so-jouer');
    if (b) {
      b.innerHTML = NEO.svg(S.joue ? DESSIN.pause : DESSIN.lire, 30);
      b.setAttribute('aria-label', S.joue ? 'Pause' : 'Écouter');
    }
  }
  function tailler() {
    const z = $('so');
    if (!z || !S.eau || !z.clientWidth) return;
    const c = $('so-dits'),
      d = Math.min(window.devicePixelRatio || 1, S.eau.gl ? 1.7 : 2);
    S.L = z.clientWidth;
    S.H = z.clientHeight;
    S.eau.taille(S.L, S.H, d * S.q);
    const q = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(S.L * q);
    c.height = Math.round(S.H * q);
    partition2();
    S.fixe = null;
    bouger();
  }
  function choisir(id) {
    const j = S.joue;
    arreter();
    preparer(id);
    S.t = S.vu = 0;
    S.dits = [];
    dernier = '';
    $('so-fin').hidden = true;
    $('so-info').textContent = '';
    $('so-part').setAttribute('aria-valuemax', S.J.length - 1);
    document.querySelectorAll('#so-chips button').forEach((b) => {
      const on = b.dataset.p === S.per.id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    F.px = null;
    partition2();
    ecrire(0);
    if (j || !NEO.reduit) lancer(0);
    else bouger();
  }
  const PAGE = () =>
    '<div class="so" id="so"><div class="so-eau" id="so-eau"></div><canvas class="so-dits" id="so-dits" aria-hidden="true"></canvas><div class="so-haut"><h2 class="so-mois" id="so-mois"></h2><p class="so-solde" id="so-solde"></p></div><p class="so-invite" id="so-invite">Touche l\'eau, elle te répond</p><div class="so-fin" id="so-fin" hidden></div><div class="so-cles" id="so-cles" hidden></div>' +
    '<div class="so-bas"><p class="so-info" id="so-info" role="status"></p><div class="so-part" id="so-part" role="slider" tabindex="0" aria-label="Le moment du morceau" aria-valuemin="0" aria-valuemax="1" aria-valuenow="0"><canvas></canvas></div><div class="so-cmd"><button type="button" class="n-rond so-r" data-so="cles" aria-label="Ce que veut dire chaque son" aria-expanded="false">' +
    NEO.svg(DESSIN.notes, 22) +
    '</button><button type="button" class="so-jouer" id="so-jouer" data-so="jouer" aria-label="Écouter"></button><button type="button" class="n-rond so-r" data-so="sortir" aria-label="Emporter ce morceau">' +
    NEO.svg(DESSIN.sortir, 22) +
    '</button></div><div class="va-chips so-chips" id="so-chips" role="group" aria-label="Quelle période écouter"></div></div></div>';
  const cles = (v) => {
    const z = $('so-cles'),
      b = document.querySelector('[data-so=cles]');
    z.hidden = !v;
    b.setAttribute('aria-expanded', String(v));
    if (v) {
      arreter();
      $('so-fin').hidden = true;
      z.innerHTML =
        '<h3>Ce que tu entends</h3>' +
        CLES.map(
          (c) =>
            '<button type="button" data-so="ecouter" data-k="' +
            c[0] +
            '"><i>' +
            NEO.svg(DESSIN.lire, 20) +
            '</i><span><b>' +
            c[1] +
            '</b><small>' +
            c[2] +
            '</small></span></button>'
        ).join('') +
        '<p>Chaque semaine est une mesure à sept temps : lundi à gauche, dimanche à droite. La lune est celle de ce soir-là.</p>';
    }
  };
  const GESTES = {
    jouer: () => {
      cles(false);
      if (S.joue) arreter();
      else lancer(S.fini ? 0 : S.t);
    },
    lire: () => lancer(0),
    sortir: (b) => sortir(b),
    cles: () => cles($('so-cles').hidden),
    ecouter: (b) => ecouter(b.dataset.k),
    per: (b) => {
      cles(false);
      choisir(b.dataset.p);
    }
  };
  function ouvrir(id) {
    if (!NEO.M) return;
    if (id && !periodes().some((p) => p.id === id) && !mois1(id))
      B().toast(
        'Tes paiements vont du ' +
          B().fj(NEO.T.date(debut())) +
          ' ' +
          NEO.T.date(debut()).slice(0, 4) +
          " à aujourd'hui : je joue cette année."
      );
    const avantOn = D.on;
    ouvrirCtx();
    if (D.on) couper();
    preparer(id);
    Object.assign(S, {t: 0, vu: 0, joue: false, dits: [], or: 0, sous: 0, x: S.X[0], q: 1, lents: 0, der: 0, fixe: null});
    dernier = '';
    NEO.feuille({
      id: 'morceau',
      titre: 'Ton argent en musique',
      plein: true,
      classe: 'n-son',
      entete: ' ',
      html: PAGE(),
      apres: (c, retour) => {
        const cv = document.createElement('canvas');
        $('so-eau').appendChild(cv);
        let o = null;
        try {
          o = window.ONDE.creer(cv);
        } catch (x) {
          console.warn(x);
        }
        if (!o) {
          const c2 = document.createElement('canvas');
          cv.replaceWith(c2);
          S.cv = c2;
          o = window.ONDE.plat(c2);
        } else S.cv = cv;
        S.eau = o;
        eau(S.cv);
        gestes($('so-part'));
        const L = periodes();
        if (!L.some((p) => p.id === S.per.id)) L.unshift(S.per);
        $('so-chips').innerHTML = L.map(
          (p) =>
            '<button type="button" data-so="per" data-p="' +
            p.id +
            '" class="' +
            (p.id === S.per.id ? 'on' : '') +
            '" aria-pressed="' +
            (p.id === S.per.id) +
            '">' +
            p.nom +
            '</button>'
        ).join('');
        $('so-part').setAttribute('aria-valuemax', S.J.length - 1);
        $('so').addEventListener('click', (ev) => {
          const b = ev.target.closest('[data-so]');
          if (b) {
            ev.stopPropagation();
            GESTES[b.dataset.so](b);
          }
        });
        c.closest('.n-pan').addEventListener('keydown', (ev) => {
          if (ev.key === ' ' && !/BUTTON|INPUT/.test(ev.target.tagName)) {
            ev.preventDefault();
            GESTES.jouer();
          }
        });
        etatBoutons();
        const go = () => {
          if (!S.cv) return;
          if (!$('so').clientWidth) {
            NEO.raf(go);
            return;
          }
          tailler();
          ecrire(0);
          if (!retour && !NEO.reduit) lancer(0);
          else bouger();
        };
        go();
        if (window.ResizeObserver) {
          S.ro = new ResizeObserver(() => {
            const z = $('so');
            if (z && (z.clientWidth !== S.L || z.clientHeight !== S.H)) tailler();
          });
          S.ro.observe($('so'));
        }
      },
      fermee: () => {
        arreter();
        clearTimeout(tFixe);
        if (S.raf) NEO.caf(S.raf);
        S.raf = 0;
        if (S.ro) S.ro.disconnect();
        if (S.eau) S.eau.detruire();
        [doigt, S.demo].forEach((a) => {
          if (a && D.ctx) {
            a.volume(0, D.ctx.currentTime, 0.05);
            setTimeout(() => a.taire(), 300);
          }
        });
        doigt = S.demo = null;
        S.eau = S.cv = null;
        S.fichier = null;
        D.joueur = false;
        if (avantOn) allumer();
        else
          setTimeout(() => {
            if (!D.on && !D.joueur && D.ctx) D.ctx.suspend();
          }, 700);
      }
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (S.joue) {
        S.coupe = true;
        arreter();
      }
      if (D.ctx && D.ctx.state === 'running') D.ctx.suspend();
    } else if (D.ctx && (D.on || D.joueur)) {
      const r = D.ctx.resume();
      if (r && r.catch) r.catch(() => {});
    }
  });

  /* ---------- 6. ce que tu demandes : « écoute mon année », « joue-moi mars 2025 », « coupe le son » ---------- */
  const VERBE = /\b(ecoute[rz]?|entendre|joue[rz]?|chante[rz]?)\b/,
    MUSIQUE = /\b(musique|musical|melodie|chanson|partition|morceau|symphonie|concert)\b/;
  const VIDE =
    /\b(ecoute[rz]?|entendre|joue[rz]?|chante[rz]?|musique|musical|melodie|chanson|partition|morceau|symphonie|concert|fais|fait|faire|moi|je|j|veux|voudrais|aimerais|peux|peut|tu|on|me|nous|lance[rz]?|mets|mettre|montre|donne|le|la|les|l|mon|ma|mes|de|du|d|des|en|pour|un|une|et|son|sons|bruit|argent|compte|comptes|budget|sous|finances|vie|annee|annees|mois|stp|svp|s il te plait|ce|cet|cette|ci|que|ca|donne|comment|sonne)\b/g;
  function lire(s) {
    if (
      /^ (?:coupe|eteins|arrete|enleve|stoppe?|vire|baisse)(?: moi)? (?:le |la |ce |cette )?(?:son|bruit|mer|vent|musique)(?: de la mer| du vent| de la ville)? $|^ (?:silence|chut|mute|muet) $/.test(
        s
      )
    )
      return {act: 'son-etat', data: {v: 'off'}, nom: 'Couper le son'};
    if (
      /^ (?:mets|allume|active|remets|rallume|lance|je veux)(?: moi)? (?:le |du )?(?:son|bruit|vent)(?: de la mer| du vent| de la ville)? $|^ (?:fais moi |je veux )?(?:ecoute[rz]?|entendre)(?: moi)? (?:(?:le (?:son|bruit) de )?la (?:mer|ville)|le vent) $/.test(
        s
      )
    )
      return {act: 'son-etat', data: {v: 'on'}, nom: 'Le vent de ton compte'};
    const v = VERBE.test(s),
      m = MUSIQUE.test(s) || / (?:son|bruit) (?:de|d) (?:mon|ma|mes|l|ce|cette) /.test(s);
    if (!v && !m) return null;
    let r = s,
      p = null;
    const N12 = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'],
      y = NEO.M.today.slice(0, 4);
    const q = r.match(new RegExp(' (' + N12.join('|') + ')(?: (20\\d\\d))?(?= )'));
    if (q) {
      const n = String(N12.indexOf(q[1]) + 1).padStart(2, '0');
      let a = q[2] || y;
      if (!q[2] && a + '-' + n > NEO.M.cur) a = String(+y - 1);
      p = a + '-' + n;
      r = r.replace(q[0], ' ');
    }
    if (!p && / (?:ce|le|mon|du) mois(?: ci)?(?= )/.test(r)) p = 'mois';
    const an = !p && r.match(/ (20\d\d)(?= )/);
    if (an) {
      p = an[1];
      r = r.replace(an[0], ' ');
    }
    if (!p && / (?:cette|mon|l|une) annee(?= )/.test(r)) p = y;
    if (!p && / l annee derniere(?= )/.test(s)) p = String(+y - 1);
    if (!p && /\b(ma vie|depuis (?:le|mon) debut|tout|mes (?:3|trois) ans|mes annees)\b/.test(r)) p = 'tout';
    r = r.replace(/\b(depuis (?:le|mon) debut|tout|3 ans|trois ans|derniere)\b/g, ' ');
    if (r.replace(VIDE, ' ').trim()) return null;
    if (
      !v &&
      !(p && /\b(?:musique|chanson|melodie|morceau|partition|symphonie|son|bruit) (?:de|du|d)\b| en musique $/.test(s)) &&
      !/\b(?:argent|compte|vie|budget|annee)\b/.test(s)
    )
      return null; // « musique 2025 » parle de ton abonnement, pas du morceau
    return {act: 'morceau', data: p ? {p} : {}, nom: 'Ton argent en musique'};
  }

  /* ---------- 7. dans la page ---------- */
  NEO.son = {
    allumer,
    couper,
    basculer,
    bouton,
    boutons,
    corde,
    suivre,
    ouvrir,
    etat: S,
    prise: D,
    force,
    phraseVent,
    jours,
    accords,
    periodes,
    preparer,
    compter,
    tracer,
    lancer,
    arreter,
    choisir,
    sortir,
    ecouter,
    lire,
    DESSIN,
    on: () => D.on
  };
  Object.assign(NEO.ACTES, {
    son: (b) => basculer(b),
    morceau: (b) => ouvrir(b && b.dataset ? b.dataset.p : null),
    'son-etat': (b) => {
      if (b.dataset.v === 'off') {
        couper();
        NEO.fermer();
        B().toast('Le son est coupé.');
      } else if (allumer())
        NEO.fermer(() => {
          if (NEO.espace !== 'maintenant') NEO.aller('maintenant');
          NEO.glisser(0);
          setTimeout(annoncer, 500);
        });
    }
  });
  const bt = $('n-son');
  if (bt) {
    bt.classList.add('so-bt');
    bt.dataset.act = 'son';
    boutons();
  }
  NEO.module('explorer', {
    id: 'son',
    ordre: 9,
    haut: 380,
    cadran: {
      nom: 'Ton argent en musique',
      signe: DESSIN.notes,
      lire: (M) => {
        // seuls les mois finis ont leur dernier mot ; en janvier, c'est encore l'an dernier
        const fini = M.vuJour >= B().dim(M.vuMois) ? M.vuMois : B().prevM(M.vuMois),
          y = fini.slice(0, 4),
          A = accords(),
          L = Object.keys(A).filter((m) => m.slice(0, 4) === y && m <= fini);
        return L.length
          ? [L.filter((m) => A[m].mieux).length + ' sur ' + L.length, 'mois joyeux en ' + y + ' : ton compte y a monté']
          : null;
      }
    },
    rendre: () => {
      const L = periodes(),
        p = parDefaut(L);
      return NEO.bloc(
        'Ton argent en musique',
        'Chaque paiement est une goutte, chaque paye une harpe. Touche pour écouter.',
        '<button type="button" class="so-carte" data-act="morceau" data-p="' +
          p.id +
          '"><canvas id="so-vig" aria-hidden="true"></canvas><span class="so-go">' +
          NEO.svg(DESSIN.lire, 26) +
          '</span><b>' +
          maj(e(p.titre)) +
          '</b><small>' +
          duree((p.a - p.de + 1) * p.pas) +
          '</small></button><div class="va-chips">' +
          L.filter((x) => x.id !== p.id)
            .map((x) => '<button type="button" data-act="morceau" data-p="' + x.id + '">' + x.nom + '</button>')
            .join('') +
          '</div>',
        {c: 'so-bloc'}
      );
    },
    apres: (s) => {
      const c = s.querySelector('#so-vig');
      if (!c || !c.clientWidth) return;
      const g = {per: S.per, R: S.R, J: S.J, X: S.X};
      if (S.cv) return;
      preparer(parDefaut(periodes()).id);
      const d = Math.min(2, window.devicePixelRatio || 1);
      c.width = c.clientWidth * d;
      c.height = c.clientHeight * d;
      tracer(c.getContext('2d'), c.clientWidth, c.clientHeight, true, d, 16);
      Object.assign(S, g);
    }
  });
})();
