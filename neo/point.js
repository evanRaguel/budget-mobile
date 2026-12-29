'use strict';
/* Le point du jour : trente secondes de voix, et la mer va au jour dont on parle.
   Les phrases sont composées sur l'appareil avec les mêmes chiffres que la page (moteur, veilleurs, pistes) ; aucune n'est écrite d'avance.
   Avec ou sans le son : les mots s'allument au rythme de la voix, ou du temps qu'il faut pour les lire. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  if (!NEO || !window.HORIZON) return;
  const {max, min, round} = Math;
  const V = {
    L: [],
    k: -1,
    el: null,
    t: 0,
    d: 1,
    pause: false,
    minuteur: 0,
    der: 0,
    jeton: 0,
    parle: false,
    bornes: false,
    mots: [],
    m: -1,
    fini: false
  };
  const PAROLE = window.speechSynthesis || null;
  const son = () => PAROLE && (NEO.ls('point-son') == null || NEO.ls('point-son') === 1);
  const IC = {
    haut: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11"/>',
    muet: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
    joue: '<path d="M8 5.200v13.600a.8.8 0 001.200.7l11-6.800a.8.8 0 000-1.400l-11-6.800a.8.8 0 00-1.200.7z" fill="currentColor" stroke="none"/>',
    arret: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3.4"/>'
  };

  /* ---------- ce qui se dit ---------- */
  const net = (s) =>
    String(s || '')
      .replace(/<[^>]+>/g, '')
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .trim();
  const heureIci = () => {
    try {
      return +new Intl.DateTimeFormat('fr-FR', {timeZone: B().TZ, hour: 'numeric', hour12: false}).format(new Date()).replace(/\D/g, '');
    } catch (x) {
      return new Date().getHours();
    }
  };

  /* Les phrases du jour : {t: texte, j: jour montré par la mer, z: largeur de la vue, voir: ce qui la prouve} */
  function composer(M, T) {
    M = M || NEO.M;
    T = T || NEO.T;
    const b = B(),
      F = M.fdm,
      e = (v) => (Math.abs(v - round(v)) < 0.005 ? b.eur0(v) : b.eur(v)),
      L = [],
      auj = T.auj,
      h = heureIci(),
      X = NEO.base(M),
      paye = T.paye;
    const dire = (cle, t, j, z, voir) => L.push({cle, t, j: max(0, min(T.N - 1, j)), z, voir});
    const jourDe = (j) => {
      const d = T.date(j);
      return b.fj(d) + (d.slice(0, 4) !== M.today.slice(0, 4) && Math.abs(j - auj) > 60 ? ' ' + d.slice(0, 4) : '');
    };
    // 1. ce que tu peux dépenser : le grand chiffre de la page
    const salut = h >= 5 && h < 18 ? 'Bonjour. ' : 'Bonsoir. ';
    dire(
      'jour',
      salut +
        (M.vieux
          ? M.muet.replace(/^t/, 'T') +
            '. Ce jour-là, ' +
            (M.payPerdue
              ? 'tu avais ' + e(M.solde) + ' ' + b.surCompte(M)
              : (F.reste >= 0 ? 'il te restait ' : 'il allait te manquer ') + e(Math.abs(F.reste)) + ' ' + M.payJusqua) +
            '. Donne-moi ton solde et je recale tout.'
          : F.reste >= 0
            ? 'Tu peux dépenser ' + e(F.parJour) + ' ' + b.parJourDit(M) + M.payJusqua + '.'
            : b.manque(M).dire(e(-F.reste))),
      auj,
      'sem',
      () => NEO.preuve('ici')
    );
    // 2. le dernier jour où tu as payé quelque chose
    const D = X.L.filter((x) => x.v < 0 && x.k !== 'epargne_out' && x.date <= M.today),
      der = D.reduce((m, x) => max(m, x.j), 0),
      HI = D.filter((x) => x.j === der).sort((p, q) => p.v - q.v),
      age = T.d0 + auj - der;
    if (HI.length && age <= 3) {
      const nomDe = (x) => {
        const n = net(x.nom);
        return x.o.reconnue === 'reste' || X.cats[n] ? b.min1(n) : n;
      }; // un poste s'écrit en minuscules, une enseigne garde son nom
      const tot = -HI.reduce((s, x) => s + x.v, 0),
        quand = ["Aujourd'hui", 'Hier', 'Avant-hier'][age] || 'Le ' + b.fj(HI[0].date);
      dire(
        'hier',
        quand + ', ' + e(tot) + (HI.length === 1 ? ' : ' : ' en ' + HI.length + ' paiements, surtout ') + nomDe(HI[0]) + '.',
        auj - age,
        'sem',
        () => NEO.feuilleOps(HI, quand)
      );
    }
    // 3. la plus grosse sortie avant la paye
    let gros = null;
    for (let j = auj + 1; j < paye; j++)
      (T.obl[j] || []).forEach((o) => {
        if (o.type !== 'paye' && o.montant >= 20 && (!gros || o.montant > gros.o.montant)) gros = {o, j};
      });
    if (gros)
      dire(
        'sortie',
        (gros.o.retard
          ? gros.o.prevu === M.today
            ? "Aujourd'hui, " + e(gros.o.montant) + ' doivent partir : '
            : M.vieux
              ? "Je n'ai pas vu partir " + e(gros.o.montant) + ' prévus le ' + b.fj(gros.o.prevu) + ' : '
              : e(gros.o.montant) + ' prévus le ' + b.fj(gros.o.prevu) + ' ne sont pas encore partis : '
          : 'Le ' + jourDe(gros.j) + ', ' + e(gros.o.montant) + " s'en vont : ") +
          b.min1(net(gros.o.cat || gros.o.label)) +
          (M.aveugle ? '' : (gros.o.retard ? '. Après, il te restera ' : '. Il te restera ') + b.eur0(T.A[gros.j])) +
          '.',
        gros.j,
        'sem',
        () => NEO.ficheEcheance(gros.o, gros.j)
      );
    // 4. ce que la vigie juge le plus grave
    const A = NEO.vigie ? NEO.vigie().actifs.filter((x) => x.niveau === 'urgent' || x.niveau === 'attention') : [],
      w = A.find((x) => !(gros && /^(gros|retard)\|/.test(x.id)) && !(M.vieux && /^ancien\|/.test(x.id))); // déjà dit plus haut
    if (w) {
      const manque = w.v && w.v.id === 'manque',
        seuil = manque && /tranquille : ([^€]+€)/.exec(net(w.phrase)),
        suite = net(w.phrase)
          .split(/\. (?=[A-ZÀ-Ý])/)[0]
          .replace(/\.?$/, '.');
      dire(
        'alerte',
        manque && F.reste < 0
          ? suite // le premier point vient de dire combien il manque
          : 'Attention : ' +
              b.min1(net(w.titre).replace(/ avant ta paye$/, '')) +
              '. ' +
              (seuil ? 'Reste sous ' + seuil[1] + ' par jour.' : suite),
        manque ? paye - 1 : auj + (w.j || 0),
        'sem',
        () => NEO.ficheVigie(w.id)
      );
    }
    // 5. la paye, et ce qui repart dans la semaine
    const p = w && w.v && w.v.id === 'paye' ? null : (T.obl[paye] || []).find((o) => o.type === 'paye'), // l'alerte vient de le dire
      S7 = [];
    for (let j = paye; j <= min(T.N - 1, paye + 7); j++)
      (T.obl[j] || []).forEach((o) => {
        if (o.type !== 'paye') S7.push({o, j});
      });
    if (p) {
      const s = S7.reduce((q, x) => q + x.o.montant, 0);
      dire(
        'paye',
        (M.payAttendue && M.vieux
          ? 'Ta paye de ' + e(-p.montant) + ' était attendue le ' + b.fj(M.payPrevue) + ' : elle est peut-être arrivée.'
          : M.payJour
            ? 'Ta paye de ' + e(-p.montant) + ' ' + M.payDit + '.'
            : M.payAttendue
              ? 'Ta paye de ' + e(-p.montant) + ' devait arriver le ' + b.fj(M.payPrevue) + ' : je la compte pour le ' + jourDe(paye) + '.'
              : 'Le ' + jourDe(paye) + ', ta paye arrive : ' + e(-p.montant) + '.') +
          (s > 20 && !M.aveugle ? ' En une semaine, ' + b.eur0(s) + ' repartent.' : ''),
        paye,
        'mois',
        () => NEO.demander('ce qui tombe après la paye')
      );
    }
    // 6. l'argent à aller chercher : la date limite la plus proche
    const PI = window.PISTES;
    if (PI) {
      const lim = (q) =>
          [q.fin]
            .concat(q.E.L.filter((x) => !x.fait).map((x) => x.limite))
            .filter((d) => d && d >= M.today)
            .sort()[0],
        Q = PI.liste(M, T)
          .filter((q) => /^(faire|encours)$/.test(q.statut) && q.gain > 0)
          .map((q) => ({q, d: lim(q)}));
      const u = Q.filter((x) => x.d && T.idx(x.d) - auj <= PI.URGENT).sort((x, y) => (x.d < y.d ? -1 : 1))[0];
      if (u)
        dire(
          'piste',
          'À gagner : ' +
            b.eur0(u.q.gain) +
            ' avec ' +
            net(u.q.nom) +
            ', avant le ' +
            b.fj(u.d) +
            '. Compte ' +
            b.plural(u.q.E.minutes, 'minute') +
            '.',
          T.idx(u.d),
          'mois',
          () => NEO.fichePiste(u.q.id)
        );
    }
    // 7. le cap : tout au bout de la mer
    const loin = T.N - 1;
    dire(
      'cap',
      (M.aveugle
        ? "Dès que j'ai ton solde, je te redis tout. "
        : 'Et si tu tiens tes enveloppes, fin ' + T.date(loin).slice(0, 4) + ' tu auras ' + b.eur0(T.A[loin]) + '. ') +
        (h >= 18 || h < 5 ? 'Bonne soirée.' : 'Bonne journée.'),
      loin,
      'vie',
      () => NEO.aller('futur')
    );
    return L;
  }

  /* ---------- de l'écrit à la voix ---------- */
  const MONTANT = /([+\u2212-]?)(\d[\d\u00a0\u202f]*)(?:,(\d\d))?[\u00a0\u202f]?€/;
  function oral(mot) {
    // un mot écrit, tel qu'il se prononce
    let t = String(mot);
    if (MONTANT.test(t)) {
      if (NEO.pref.discret) return 'un montant caché';
      if (NEO.heures && NEO.heures.actif())
        t = NEO.heures
          .enHeures(t)
          .replace(/(\d+)[\u00a0\u202f ]h(?:[\u00a0\u202f ](\d+))?/, (q, x, y) => x + (x === '1' ? ' heure ' : ' heures ') + (y ? +y : ''))
          .replace(/[\u00a0\u202f ]min/, ' minutes');
      else
        t = t.replace(MONTANT, (q, s, a, c) => {
          const n = a.replace(/\D/g, '');
          return (
            (s === '\u2212' || s === '-' ? 'moins ' : '') +
            n +
            (n === '1' || n === '0' ? ' euro' : ' euros') +
            (c && c !== '00' ? ' ' + +c : '')
          );
        });
    }
    return t
      .replace(/[«»]/g, '')
      .replace(/(\d)[\u00a0\u202f](?=\d{3})/g, '$1')
      .replace(/^1er$/, 'premier')
      .replace(/[\u00a0\u202f]/g, ' ');
  }
  function decouper(t) {
    // les mots à l'écran, et leur place dans ce que dit la voix
    let c = 0;
    const M0 = NEO.typo(t)
      .split(' ')
      .filter(Boolean)
      .map((m) => {
        const o = oral(m),
          r = {m, o, c};
        c += o.length + 1;
        return r;
      });
    return {L: M0, n: c, dit: M0.map((x) => x.o).join(' ')};
  }
  let VOIX = null;
  function voixFr() {
    if (VOIX) return VOIX;
    const note = (v) =>
      (/premium|enhanced|amélior|siri|natural/i.test(v.name) ? 4 : 0) +
      (/google|audrey|marie|thomas|denise|henri/i.test(v.name) ? 2 : 0) +
      (/fr[-_]FR/i.test(v.lang) ? 1 : 0);
    const L = (PAROLE.getVoices() || []).filter((v) => /^fr/i.test(v.lang)).sort((p, q) => note(q) - note(p));
    return (VOIX = L[0] || null);
  }
  function taire() {
    V.jeton++;
    V.parle = false;
    if (PAROLE)
      try {
        PAROLE.cancel();
      } catch (x) {}
  }
  function parler(q) {
    // rend vrai si la voix part ; sinon le temps de lecture fait avancer
    if (!son()) return false;
    const j = ++V.jeton;
    try {
      PAROLE.cancel();
      const u = new SpeechSynthesisUtterance(q.dit),
        v = voixFr();
      u.lang = 'fr-FR';
      u.rate = 1.1;
      if (v) u.voice = v;
      u.onstart = () => {
        if (j === V.jeton) {
          V.parle = V.partie = true;
          V.t = 0;
        }
      };
      u.onboundary = (ev) => {
        if (j !== V.jeton) return;
        V.bornes = true;
        let m = 0;
        while (m < q.L.length - 1 && q.L[m + 1].c <= ev.charIndex) m++;
        allumer(m);
      };
      u.onend = () => {
        if (j !== V.jeton) return;
        V.parle = false;
        allumer(q.L.length);
        if (!V.pause) V.minuteur = setTimeout(suivante, 320);
      };
      u.onerror = () => {
        if (j === V.jeton) V.parle = false;
      };
      V.u = u; // gardé en vie : sans cela, certains navigateurs oublient de prévenir de la fin
      PAROLE.speak(u);
      return true;
    } catch (x) {
      return false;
    }
  }

  /* ---------- le déroulé ---------- */
  const temps = (q) => max(2.4, (q.d = q.d || decouper(q.t)).n / 16.5 + 0.5);
  const largeurs = () => (window.HORIZON.S.L > 900 ? {sem: 30, mois: 66, vie: NEO.T.N + 60} : {sem: 17, mois: 36, vie: NEO.T.N + 60});
  function allumer(m) {
    if (m === V.m || !V.el) return;
    V.m = m;
    V.el.querySelectorAll('.po-texte span').forEach((s, i) => {
      s.className = i < m ? 'dit' : i === m ? 'la' : '';
    });
  }
  function jouer(k) {
    clearTimeout(V.minuteur);
    taire();
    if (k >= V.L.length) {
      terminer();
      return;
    }
    k = max(0, k);
    const q = V.L[k];
    V.k = k;
    V.m = -1;
    V.t = 0;
    V.bornes = false;
    V.fini = V.partie = false;
    V.d = temps(q);
    const z = V.el.querySelector('.po-texte');
    z.classList.remove('entre');
    z.innerHTML = q.d.L.map((x) =>
      MONTANT.test(x.m) ? '<span><b class="n-m">' + B().esc(x.m) + '</b></span>' : '<span>' + B().esc(x.m) + '</span>'
    ).join(' ');
    void z.offsetWidth;
    z.classList.add('entre');
    V.el.querySelector('.u-sr').textContent = NEO.pref.discret ? q.d.dit : q.t;
    window.HORIZON.aller(q.j, largeurs()[q.z]);
    if (!V.pause) V.voix = V.muette ? false : parler(q.d);
    allumer(0);
    boutons();
    reveiller();
  }
  const suivante = () => jouer(V.k + 1);
  function battre(ms) {
    V.raf = 0;
    if (!V.el) return;
    const dt = V.der ? min(0.2, (ms - V.der) / 1000) : 0;
    V.der = ms;
    if (document.hidden && !V.pause) pauser(true);
    if (NEO.espace !== 'maintenant') {
      fermer();
      return;
    }
    if (!V.pause && !V.fini) {
      V.t += dt;
      const q = V.L[V.k],
        silence = !V.voix || (!V.partie && V.t > 1);
      if (silence && V.voix) {
        V.voix = false;
        V.muette = true;
      } // la voix n'est jamais partie : on lit au rythme des yeux
      if (silence || (V.parle && !V.bornes)) {
        const c = (max(0, V.t - 0.1) / (V.d - 0.5)) * q.d.n;
        let m = 0;
        while (m < q.d.L.length - 1 && q.d.L[m + 1].c <= c) m++;
        allumer(m);
      }
      if (silence && V.t >= V.d) {
        jouer(V.k + 1);
        return;
      }
      if (V.partie && V.t > V.d * 2.6 + 3) {
        jouer(V.k + 1);
        return;
      } // la fin n'a pas été annoncée
    }
    barres();
    if (!V.pause && !V.fini) V.raf = requestAnimationFrame(battre);
  }
  function reveiller() {
    if (!V.raf && V.el) {
      V.der = 0;
      V.raf = requestAnimationFrame(battre);
    }
  }
  function barres() {
    V.el.querySelectorAll('.po-barres i').forEach((x, i) => {
      x.style.transform = 'scaleX(' + (i < V.k || V.fini ? 1 : i > V.k ? 0 : min(1, V.t / V.d)).toFixed(3) + ')';
    });
  }
  function boutons() {
    const p = V.el.querySelector('[data-po="pause"]'),
      s = V.el.querySelector('[data-po="son"]'),
      arret = !V.pause && !V.fini;
    p.innerHTML = NEO.svg(arret ? IC.arret : IC.joue, 24);
    p.setAttribute('aria-label', arret ? 'Arrêter' : V.fini ? 'Réécouter' : 'Reprendre');
    if (s) {
      s.innerHTML = NEO.svg(son() ? IC.haut : IC.muet, 22);
      s.setAttribute('aria-pressed', String(!!son()));
      s.setAttribute('aria-label', son() ? 'Couper la voix' : 'Mettre la voix');
    }
    V.el.querySelector('[data-po="avant"]').disabled = V.k <= 0;
  }
  function pauser(v) {
    if (!V.el) return;
    if (V.fini) {
      V.fini = false;
      V.pause = false;
      jouer(0);
      return;
    }
    if (v === V.pause) return;
    V.pause = v;
    clearTimeout(V.minuteur);
    if (v) {
      taire();
      boutons();
    } else jouer(V.k); // la phrase recommence : une voix coupée au milieu ne se comprend pas
  }
  function terminer() {
    V.fini = true;
    allumer(1e3);
    barres();
    boutons();
    window.HORIZON.aller(NEO.T.auj, largeurs().mois);
    V.minuteur = setTimeout(() => {
      if (V.fini) fermer();
    }, 5200);
  }
  function fermer() {
    if (!V.el) return;
    clearTimeout(V.minuteur);
    taire();
    cancelAnimationFrame(V.raf);
    V.raf = 0;
    const x = V.el;
    V.el = null;
    V.k = -1;
    V.pause = V.fini = false;
    $('neo').classList.remove('n-point');
    x.classList.add('part');
    setTimeout(() => x.remove(), NEO.reduit ? 0 : 320);
    document.removeEventListener('keydown', touches, true);
    removeEventListener('scroll', defile);
    window.HORIZON.aller(NEO.T.auj, largeurs().mois);
  }
  const defile = () => {
    if (scrollY > 90) fermer();
  };
  function touches(ev) {
    if (!V.el || ($('n-feuille') && !$('n-feuille').hidden && $('n-feuille').contains(ev.target))) return;
    const f = {
      ArrowRight: () => jouer(min(V.L.length - 1, V.k + 1)),
      ArrowUp: () => jouer(min(V.L.length - 1, V.k + 1)),
      ArrowLeft: () => jouer(V.k - 1),
      ArrowDown: () => jouer(V.k - 1),
      Escape: fermer,
      ' ': () => {
        if (ev.target.closest('.po-bas button')) return true;
        pauser(!V.pause);
        return false;
      }
    }[ev.key];
    if (!f || f() === true) return;
    ev.preventDefault();
    ev.stopPropagation();
  }

  /* ---------- ouvrir ---------- */
  function ouvrir() {
    if (!NEO.M || V.el) return;
    if (NEO.espace !== 'maintenant') NEO.aller('maintenant');
    scrollTo(0, 0);
    V.L = composer();
    V.pause = V.fini = V.muette = false;
    const x = document.createElement('div');
    x.className = 'po';
    x.id = 'po';
    x.setAttribute('role', 'region');
    x.setAttribute('aria-label', 'Le point du jour');
    x.innerHTML =
      '<div class="po-barres" aria-hidden="true">' +
      V.L.map(() => '<span><i></i></span>').join('') +
      '</div><p class="u-sr" aria-live="polite"></p><p class="po-texte" aria-hidden="true"></p><div class="po-bas">' +
      (PAROLE ? '<button type="button" class="n-rond" data-po="son"></button>' : '') +
      '<button type="button" class="d-bt" data-po="voir">Pourquoi ?</button><button type="button" class="n-rond" data-po="avant" aria-label="Phrase d\'avant">' +
      NEO.svg(NEO.IC.retour, 20) +
      '</button><button type="button" class="n-rond po-joue" data-po="pause"></button><button type="button" class="n-rond" data-po="apres" aria-label="Phrase d\'après">' +
      NEO.svg(NEO.IC.suite, 20) +
      '</button><button type="button" class="n-rond" data-po="fermer" aria-label="Fermer le point">' +
      NEO.svg(NEO.IC.croix, 20) +
      '</button></div>';
    $('neo').appendChild(x);
    V.el = x;
    $('neo').classList.add('n-point');
    x.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-po]');
      if (!b || !V.el) return;
      ({
        son: () => {
          NEO.ls('point-son', son() ? 0 : 1);
          V.muette = false;
          const p = V.pause;
          V.pause = false;
          jouer(V.fini ? 0 : V.k);
          if (p) pauser(true);
        },
        voir: () => {
          const q = V.L[V.k];
          if (!V.fini && !V.pause) pauser(true);
          clearTimeout(V.minuteur);
          if (q && q.cle === 'cap') fermer();
          if (q) q.voir();
        },
        avant: () => {
          V.pause = false;
          jouer(V.fini ? V.L.length - 1 : V.k - 1);
        },
        apres: () => {
          V.pause = false;
          jouer(V.k + 1);
        },
        pause: () => pauser(!V.pause),
        fermer
      })[b.dataset.po]();
    });
    document.addEventListener('keydown', touches, true);
    addEventListener('scroll', defile, {passive: true});
    if (PAROLE) voixFr();
    jouer(0);
    const f = x.querySelector('[data-po="pause"]');
    if (f && document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act === 'point')
      f.focus({preventScroll: true});
  }
  const suisLa = () => {
    const z = $('n-heros');
    if (z && !z._po) {
      z._po = true;
      z.addEventListener('pointerdown', () => {
        if (V.el && !V.pause && !V.fini) pauser(true);
      });
    }
  };
  function poser() {
    // le bouton, à côté des échelles de temps
    suisLa();
    const b = $('n-point');
    if (!b || b._po) return;
    b._po = true;
    duree(b, NEO.ls('point-duree') || 0);
  }
  function duree(b, s) {
    b.innerHTML = NEO.svg(IC.joue, 20) + '<span>Le point<i> du jour' + (s ? ', ' + s + ' s' : '') + '</i></span>';
  }
  NEO.apres.push(poser);
  NEO.vigieFaite.push(() => {
    const b = $('n-point'),
      s = round(composer().reduce((t, q) => t + temps(q), 0));
    if (b && s !== NEO.ls('point-duree')) {
      NEO.ls('point-duree', s);
      duree(b, s);
    }
  });
  const ailleurs = () => {
    if (V.el && NEO.espace !== 'maintenant') fermer();
  };
  addEventListener('popstate', () => setTimeout(ailleurs, 0));
  if (PAROLE && PAROLE.addEventListener)
    PAROLE.addEventListener('voiceschanged', () => {
      VOIX = null;
    });
  NEO.point = {ouvrir, fermer, composer, decouper, oral, jouer, pauser, etat: () => V};
  NEO.ACTES.point = ouvrir;
})();
