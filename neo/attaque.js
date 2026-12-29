'use strict';
/* Le plan d'attaque : tu dis combien de temps tu as, il donne les étapes qui valent le plus, puis te guide une par une.
   Dessous : la route des cinq prochains mois, la somme qui fait le tour des banques, l'argent attendu mois par mois et celui vraiment touché. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    PT = () => window.PISTES,
    $ = (id) => document.getElementById(id);
  if (!NEO || !NEO.piste) return;
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    NB = '\u00a0',
    M = () => NEO.M,
    esc = (t) => B().esc(t),
    TR = NEO.tresor,
    icone = (p, t) => NEO.svg(TR.DESSIN[p.groupe] || TR.DESSIN.aides, t || 22),
    T5 = [5, 15, 30, 60],
    JOURS = 150;
  let MIN = +NEO.ls('attaque') || 15,
    R = null,
    SEL = null,
    MI = null,
    tic = 0;
  if (T5.indexOf(MIN) < 0) MIN = 15;
  const cour = (m) => (m === 60 ? '1' + NB + 'h' : m + NB + 'min');

  /* ---------- la route : chaque jour où il se passe quelque chose ---------- */
  let AG = null; // l'agenda calculé pour tes minutes par jour
  function route() {
    const b = B(),
      t = M().today,
      fin = b.addDays(t, JOURS),
      J = {},
      un = (d) => J[d] || (J[d] = {d, x: 4 + (b.diffDays(t, d) / JOURS) * 93, S: [], L: [], O: []}),
      A = (AG = PT().agenda(M(), MIN, fin));
    A.J.forEach((j) => {
      if (j.d <= fin) un(j.d).S = j.S;
    });
    const plus = (a, d) => (d && d > a ? d : a);
    PT()
      .liste(M())
      .filter((p) => p.active || p.statut === 'attente')
      .forEach((p) => {
        if (p.fin && p.statut === 'faire' && p.fin >= t && p.fin <= fin) un(p.fin).L.push(p);
        if (p.inconnu || A.rates.indexOf(p) >= 0) return;
        const d0 = A.debut(p);
        if (p.unique > 0) {
          const u = plus(PT().datePrime(M(), p, d0), A.dernier(p));
          if (u <= fin) un(u).O.push({p, v: p.unique});
        }
        if (p.mois > 0) {
          const g = plus(plus(t, p.gainDu), A.dernier(p));
          if (g <= fin) un(g).O.push({p, v: p.mois, mois: 1});
        }
      });
    return Object.keys(J)
      .sort()
      .map((k) => J[k]);
  }
  const yDe = (x) => 58 + 13 * Math.sin((x / 100) * 11) + 6 * Math.sin((x / 100) * 23 + 1);
  function pieces() {
    // l'argent attendu à des dates voisines tient dans une seule pièce : la taille dit la somme
    const L = R.map((j) => ({x: j.x, v: B().sum(j.O, (o) => o.v)})).filter((o) => o.v > 0);
    for (;;) {
      const hi = Math.max(1, ...L.map((o) => o.v));
      L.forEach((o) => (o.d = 12 + 24 * Math.sqrt(o.v / hi)));
      const k = L.findIndex((o, i) => i && (o.x - L[i - 1].x) * 3.9 < (o.d + L[i - 1].d) * 0.47);
      if (k < 0) return L;
      const p = L[k - 1],
        o = L[k];
      L.splice(k - 1, 2, {x: (p.x * p.v + o.x * o.v) / (p.v + o.v), v: p.v + o.v});
    }
  }
  function bande() {
    const b = B(),
      t = M().today;
    let h =
      '<svg viewBox="0 0 400 150" preserveAspectRatio="none" aria-hidden="true"><path d="M' +
      Array.from({length: 81}, (_, i) => i * 5 + ' ' + yDe(i * 1.25).toFixed(1)).join('L') +
      '"/>';
    h = h.replace(/<path (d="[^"]+")\/>$/, '<path class="at-r" $1/><path $1/>'); // la chaussée, puis la ligne au milieu
    // des jours qui se touchent font un seul trait épais, avec le nombre d'étapes au milieu
    const G = [];
    R.filter((j) => j.S.length).forEach((j) => {
      const g = G[G.length - 1];
      if (g && j.x - g.b < 5) {
        g.b = j.x;
        g.n += j.S.length;
      } else G.push({a: j.x, b: j.x, n: j.S.length});
    });
    G.filter((g) => g.b > g.a).forEach((g) => {
      const d =
        'd="M' +
        Array.from({length: 17}, (_, i) => g.a + ((g.b - g.a) * i) / 16)
          .map((x) => (x * 4).toFixed(1) + ' ' + yDe(x).toFixed(1))
          .join('L') +
        '"/>';
      h += '<path class="at-g c" ' + d + '<path class="at-g" ' + d;
    });
    h += '</svg>';
    for (let m = b.nextM(t.slice(0, 7)); ; m = b.nextM(m)) {
      const x = 4 + (b.diffDays(t, m + '-01') / JOURS) * 93;
      if (x > 95) break;
      h += '<span class="at-m" style="left:' + x.toFixed(2) + '%">' + b.MOIS[+m.slice(5) - 1] + '</span>';
    }
    const rond = (c, x, y, d, t) =>
      '<i class="' +
      c +
      '" style="left:' +
      x.toFixed(2) +
      '%;top:' +
      y.toFixed(1) +
      'px;width:' +
      d.toFixed(1) +
      'px;height:' +
      d.toFixed(1) +
      'px;margin-left:' +
      (-d / 2).toFixed(1) +
      'px">' +
      (t || '') +
      '</i>';
    pieces().forEach((o) => (h += rond('at-o', o.x, 125 - o.d, o.d)));
    G.forEach((g) => {
      const x = (g.a + g.b) / 2,
        d = g.n > 1 ? 24 : 13;
      h += rond('at-p', x, yDe(x) - d / 2, d, g.n > 1 ? g.n : '');
    });
    R.forEach((j) => {
      if (j.L.length) h += '<i class="at-f" style="left:' + j.x.toFixed(2) + '%;top:' + (yDe(j.x) - 34).toFixed(1) + 'px"></i>';
    });
    return (
      h +
      '<div class="at-nav" id="at-nav">' +
      NEO.svg(
        '<path d="M12 23l-5.300-6.100a8 8 0 1110.600 0z" fill="currentColor"/><g fill="#1c1440" stroke="none"><circle cx="12" cy="8" r="2.300"/><path d="M7.800 14.800a4.300 4.300 0 018.400 0z"/></g>',
        34
      ) +
      '</div>'
    );
  }
  function leJour() {
    // ce qui se passe à la date choisie
    const b = B(),
      j = R.find((x) => x.d === SEL) || R[0],
      L = [];
    if (!j) return '';
    const n = b.diffDays(M().today, j.d),
      q = n === 0 ? "Aujourd'hui" : n === 1 ? 'Demain' : b.fjj(j.d).replace(/^./, (c) => c.toUpperCase());
    j.L.forEach((p) =>
      L.push(
        '<button type="button" class="n-ligne" data-act="fp-fiche" data-id="' +
          p.id +
          '"><em class="at-i lim">' +
          icone(p, 20) +
          '</em><span class="n-l"><b>Dernier jour pour ' +
          esc(p.nom) +
          '</b><small>' +
          P0(p.gain) +
          ' en jeu</small></span></button>'
      )
    );
    j.S.forEach((x) =>
      L.push(
        '<button type="button" class="n-ligne" data-act="at-etape" data-id="' +
          x.p.id +
          '" data-s="' +
          esc(x.s.id) +
          '"><em class="at-i">' +
          icone(x.p, 20) +
          '</em><span class="n-l"><b>' +
          NEO.texte(x.s.t) +
          '</b><small>' +
          esc(x.p.nom) +
          (x.k > 1 ? ', ' + x.k + 'e fois' : '') +
          (x.avec.length
            ? ', et ' +
              x.avec
                .slice(0, 2)
                .map((p) => esc(p.nom))
                .join(', ') +
              (x.avec.length > 2 ? '…' : '')
            : '') +
          '</small></span><span class="n-d">' +
          (x.s.min ? TR.TEMPS(x.s.min) : '') +
          '</span></button>'
      )
    );
    j.O.forEach((o) =>
      L.push(
        '<button type="button" class="n-ligne" data-act="fp-fiche" data-id="' +
          o.p.id +
          '"><em class="at-i or">' +
          NEO.svg('<circle cx="12" cy="12" r="8"/><path d="M14.500 9.500a3.300 3.300 0 100 5M8.500 11.300h4M8.500 12.900h4"/>', 20) +
          '</em><span class="n-l"><b>' +
          (o.mois ? 'Premier mois à ' + P(o.v) + ' de gagné' : P(o.v) + ' attendus') +
          '</b><small>' +
          esc(o.p.nom) +
          ', ' +
          TR.chances(o.p.cert) +
          '</small></span></button>'
      )
    );
    const T = b.sum(j.S, (x) => x.s.min);
    return (
      '<h4>' +
      q +
      (T ? '<small>' + b.plural(j.S.length, 'étape') + ', ' + TR.TEMPS(T) + '</small>' : '') +
      '</h4>' +
      L.slice(0, 6).join('') +
      (L.length > 6
        ? '<button type="button" class="g-suite" data-act="tr-liste">Et ' + (L.length - 6) + ' autres, dans la liste des pistes</button>'
        : '')
    );
  }
  function placer(d, net) {
    // tu avances jusqu'à cette date
    const j = R.find((x) => x.d === d) || R[0],
      n = $('at-nav'),
      z = $('at-bande');
    if (!j || !n) return;
    SEL = j.d;
    n.classList.toggle('net', !!net);
    n.style.left = j.x.toFixed(2) + '%';
    n.style.top = (yDe(j.x) - 30).toFixed(1) + 'px';
    $('at-jour').innerHTML = leJour();
    const k = R.indexOf(j);
    z.setAttribute('aria-valuenow', k + 1);
    z.setAttribute('aria-valuetext', $('at-jour').textContent.slice(0, 160));
  }

  /* ---------- la carte du module ---------- */
  const quand = (h) => NEO.piste.plage(h); // vide : horaires inconnus
  function choix() {
    const b = B(),
      A = PT().attaque(M(), MIN),
      h = [],
      N = b.sum(A.R, (c) => c.L.length);
    if (!A.R.length) {
      const n = R.find((j) => j.S.length && j.d > M().today);
      return (
        '<p class="fp-info">' +
        (A.ferme
          ? 'Les numéros à appeler sont fermés. ' +
            esc(A.ferme.p.nom) +
            (quand(A.ferme.h) ? ' répond ' + quand(A.ferme.h) + ', heure de Guadeloupe.' : ' ne donne pas ses horaires.')
          : n
            ? "Rien à faire aujourd'hui. La prochaine étape est le " + b.fj(n.d) + '.'
            : 'Tout est fait. Je cherche de nouvelles pistes chaque vendredi.') +
        '</p>'
      );
    }
    h.push(
      '<button type="button" class="at-vaut" data-act="at-vaut"><b>' +
        P0(A.attendu) +
        '</b><span>la valeur de ' +
        (A.pris === 1 ? 'cette minute' : 'ces\u00a0' + A.pris + '\u00a0minutes') +
        '<small>en moyenne, chances de réussir comptées</small></span>' +
        NEO.svg(NEO.IC.suite, 18) +
        '</button><ol class="at-l">'
    );
    A.R.forEach((c) => {
      const x = c.L[0];
      h.push(
        '<li><button type="button" data-act="at-etape" data-id="' +
          c.p.id +
          '" data-s="' +
          esc(x.s.id) +
          '"><em class="at-i">' +
          icone(c.p) +
          '</em><span><b>' +
          NEO.texte(x.s.t) +
          '</b><small>' +
          esc(c.p.nom) +
          (c.L.length > 1 ? ', puis ' + b.plural(c.L.length - 1, 'autre étape', 'autres étapes') : '') +
          (x.avec.length ? ', compte aussi pour ' + x.avec.map((y) => esc(y.p.nom)).join(', ') : '') +
          (c.urgent ? '<u>avant le ' + b.fj(c.lim) + '</u>' : '') +
          '</small></span><strong>' +
          (c.p.inconnu ? '?' : P0(c.p.gain)) +
          '<small>' +
          TR.TEMPS(c.min) +
          '</small></strong></button></li>'
      );
    });
    return (
      h.join('') +
      '</ol><button type="button" class="d-bt fort at-go" data-act="at-lancer">' +
      NEO.svg('<path d="M8 5l11 7-11 7z" fill="currentColor"/>', 20) +
      (N > 1 ? 'Commencer, je te guide' : 'Commencer') +
      '</button>' +
      (A.ferme
        ? '<p class="n-note at-ferme">' +
          esc(A.ferme.p.nom) +
          ' attend un appel' +
          (quand(A.ferme.h) ? ' : ouvert ' + quand(A.ferme.h) + ', heure de Guadeloupe' : ', ses horaires sont à vérifier') +
          '.</p>'
        : '')
    );
  }
  function ficheVaut() {
    // la somme du jour, piste par piste : ce qu'elle rapporte, ses chances, et la part du travail faite aujourd'hui
    const b = B(),
      A = PT().attaque(M(), MIN);
    if (!A.R.length) return;
    NEO.feuille({
      id: 'at-vaut',
      classe: 'fp-fiche',
      titre: "<span>D'où sortent " + P0(A.attendu) + '</span>',
      html:
        '<p class="n-note">Une piste rapporte quand elle va au bout. Je prends son gain d\'ici un an, ses chances de réussir, puis la part du travail que tu fais aujourd\'hui.</p>' +
        A.R.map((c) => {
          const t = Math.max(1, c.p.E.minutes);
          return NEO.ligne('<b>' + esc(c.p.nom) + '</b>', P0(c.dens * c.min), {
            sous: c.p.inconnu
              ? "Gain inconnu : je compte 0 € tant que tu n'as pas la réponse"
              : NEO.texte(b.eur0(c.p.gain)) +
                ' × ' +
                Math.round(c.p.cert * 100) +
                '\u00a0% de chances, et ' +
                (c.min >= t ? 'tout le travail' : c.min + ' des ' + t + ' minutes de travail'),
            act: 'fp-fiche',
            data: ' data-id="' + c.p.id + '"'
          });
        }).join('') +
        '<div class="tr-total"><span>En moyenne, pour ' +
        b.plural(A.pris, 'minute') +
        '</span><b>' +
        P0(A.attendu) +
        '</b></div>'
    });
  }
  function finale() {
    // ce que donne ce rythme
    const b = B(),
      A = AG,
      R0 = A.rates.filter((p) => p.gain > 0),
      v = b.sum(R0, (p) => p.gain);
    let der = null;
    A.J.forEach((j) => {
      if (j.min > 0 && j.d <= A.fin && j.S.some((x) => !x.k && !x.s.delai && x.s.prevu <= b.addDays(M().today, 21))) der = j.d;
    });
    return (
      (R0.length
        ? '<b class="at-rate">À ce rythme, ' +
          R0.map((p) => esc(p.nom)).join(', ') +
          (R0.length > 1 ? ' passent' : ' passe') +
          ' sous ton nez : ' +
          P0(v) +
          ' de moins.</b> '
        : 'Aucune date limite ratée. ') +
      (der ? 'À ' + (MIN === 60 ? 'une heure' : MIN + ' minutes') + " par jour, l'essentiel est lancé le " + b.fj(der) + '.' : '')
    );
  }
  function tour() {
    // la même somme passe d'une banque à l'autre
    const b = B(),
      L = AG.mises;
    if (L.length < 2) return '';
    const S = Math.max(...L.map((x) => x.somme));
    return (
      '<h3>Les mêmes ' +
      P0(S) +
      ' font le tour des banques</h3><ol class="at-tour">' +
      L.map(
        (x) =>
          '<li><button type="button" data-act="fp-fiche" data-id="' +
          x.p.id +
          '"><i class="' +
          x.sur +
          '"></i><span><b>' +
          esc(x.p.nom) +
          '</b><small>' +
          (x.sur === 'non'
            ? "pas de date sûre pour l'instant"
            : 'du ' +
              b.fj(x.date) +
              ' au ' +
              b.fj(x.retour) +
              (x.sur === 'plan' ? ', si tu tiens tes enveloppes' : ', sans risque à ton rythme habituel')) +
          '</small></span><strong>+' +
          P0(x.p.gain) +
          '</strong></button></li>'
      ).join('') +
      '</ol><p class="n-note">Je choisis chaque date pour qu\'il reste au moins ' +
      P0(PT().MARGE) +
      ' sur ton compte pendant que la somme est partie.</p>'
    );
  }
  function argent() {
    // mois par mois : l'attendu, et ce qui est vraiment arrivé
    const C = PT().courbe(M()),
      c = PT().compteur(M()),
      t = PT().total(M()),
      on = Math.max(
        0,
        C.findIndex((x) => x.v > 0)
      ),
      k = t.attendu + c.total > 0 ? (c.total / (t.attendu + c.total)) * 100 : 0,
      G = {t: 'mois', L: C.map((x, i) => ({m: x.m, v: x.v, on: i === (on > 0 ? on : 1), act: x.L.length ? () => detail(x) : null}))};
    return (
      "<h3>Quand l'argent arrive, en moyenne</h3>" +
      NEO.graphe(G) +
      '<button type="button" class="at-jauge" data-act="tr-or"><span><b>' +
      P0(c.total) +
      '</b> vraiment touchés</span><span>' +
      P0(t.attendu) +
      ' attendus d\'ici un an</span><i style="--k:' +
      k.toFixed(1) +
      '%"></i></button>'
    );
  }
  function detail(x) {
    const b = B();
    NEO.feuille({
      id: 'at-mois',
      classe: 'fp-fiche',
      titre: '<span>' + b.fml(x.m).replace(/^./, (c) => c.toUpperCase()) + ' : ' + P0(x.v) + ' attendus</span>',
      html:
        '<p class="fp-calc">Le gain de chaque piste ce mois-là, multiplié par sa chance.</p>' +
        x.L.map((y) =>
          NEO.ligne('<b>' + esc(y.p.nom) + '</b>', P(y.v), {sous: TR.chances(y.p.cert), act: 'fp-fiche', data: ' data-id="' + y.p.id + '"'})
        ).join('')
    });
  }
  function rendre() {
    R = route();
    if (!SEL || !R.some((j) => j.d === SEL)) SEL = R.length ? R[0].d : null;
    if (!PT().liste(M()).length) return '';
    return (
      '<div class="n-carte at-carte"><header><h2>Plan d\'attaque</h2><p class="n-note">Combien de minutes par jour ? Je te donne ce qui vaut le plus, dans l\'ordre, avec les dates limites d\'abord.</p></header><div class="at-g"><div class="at-col"><div><div class="w-duree at-t" role="group" aria-label="Tes minutes par jour">' +
      T5.map(
        (m) =>
          '<button type="button" data-act="at-min" data-m="' +
          m +
          '" aria-pressed="' +
          (m === MIN) +
          '"' +
          (m === MIN ? ' class="on"' : '') +
          '>' +
          cour(m) +
          '</button>'
      ).join('') +
      '</div><div id="at-choix">' +
      choix() +
      '</div></div><div>' +
      argent() +
      '</div></div><div class="at-col">' +
      (R.length
        ? '<div><h3 class="at-h">Ta route sur cinq mois</h3><p class="n-note" id="at-fin">' +
          finale() +
          '</p><div class="at-bande" id="at-bande" tabindex="0" role="slider" aria-label="Les jours où il se passe quelque chose" aria-valuemin="1" aria-valuemax="' +
          R.length +
          '">' +
          bande() +
          '</div><p class="at-cle"><span><i class="p"></i>à faire</span><span><i class="f"></i>date limite</span><span><i class="o"></i>argent attendu</span></p><div id="at-jour" class="at-jour" aria-live="polite"></div></div>'
        : '') +
      '<div id="at-tours">' +
      tour() +
      '</div></div></div></div>'
    );
  }
  function apres(s) {
    const z = s.querySelector('#at-bande');
    if (!z) return;
    placer(SEL, true);
    let pris = false;
    const ou = (ev) => {
      const r = z.getBoundingClientRect(),
        x = ((ev.clientX - r.left) / r.width) * 100;
      let m = R[0];
      R.forEach((j) => {
        if (Math.abs(j.x - x) < Math.abs(m.x - x)) m = j;
      });
      if (m.d !== SEL) placer(m.d);
    };
    z.addEventListener('pointerdown', (ev) => {
      pris = true;
      if (ev.pointerType === 'mouse')
        try {
          z.setPointerCapture(ev.pointerId);
        } catch (e) {}
      ou(ev);
    });
    z.addEventListener('pointermove', (ev) => {
      if (pris) ou(ev);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      z.addEventListener(t, () => {
        pris = false;
      })
    );
    z.addEventListener('keydown', (ev) => {
      const k = R.findIndex((j) => j.d === SEL),
        d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5}[ev.key],
        n = d ? k + d : ev.key === 'Home' ? 0 : ev.key === 'End' ? R.length - 1 : null;
      if (n == null) return;
      ev.preventDefault();
      ev.stopPropagation();
      placer(R[Math.max(0, Math.min(R.length - 1, n))].d);
    });
  }

  /* ---------- la mission : une étape à la fois ---------- */
  function lancer(m) {
    const A = PT().attaque(M(), m || MIN);
    if (!A.R.length) return;
    MI = {
      L: [].concat(
        ...A.R.map((c) => c.L.map((x) => ({id: x.p.id, s: x.s.id, min: x.min, v: c.dens * x.min, avec: x.avec.map((y) => y.p.nom)})))
      ),
      k: 0,
      t0: Date.now(),
      te: Date.now(),
      faits: [],
      passes: 0
    };
    ecran();
  }
  function ecran() {
    const x = MI.L[MI.k];
    if (!x) {
      fini();
      return;
    }
    const p = PT().trouver(M(), x.id),
      s = p && p.E.L.find((y) => y.id === x.s);
    if (!s || (s.fait && s.fois < 2)) {
      MI.k++;
      ecran();
      return;
    }
    MI.te = Date.now();
    NEO.piste.mission(x.id, () => {
      MI.faits.push(x);
      MI.k++;
      setTimeout(ecran, NEO.reduit ? 0 : 260);
    });
    const seul = s.type === 'choix' || s.type === 'montant' || s.type === 'recu';
    NEO.feuille({
      id: 'at-mission',
      classe: 'fp-fiche at-mission',
      titre: 'Étape ' + (MI.k + 1) + ' sur ' + MI.L.length,
      html:
        '<div class="at-seg" aria-hidden="true">' +
        MI.L.map((y, i) => '<i class="' + (i < MI.k ? 'ok' : i === MI.k ? 'on' : '') + '"></i>').join('') +
        '</div><p class="at-pour"><em class="at-i">' +
        icone(p, 20) +
        '</em><span>' +
        esc(p.nom) +
        ', ' +
        (p.inconnu ? 'gain à demander' : P0(p.gain) + ' en jeu') +
        '</span><time id="at-chrono"></time></p><h3 class="at-grand">' +
        NEO.texte(s.t) +
        '</h3>' +
        (x.avec.length ? '<p class="fp-info">Compte aussi pour ' + x.avec.map(esc).join(', ') + '.</p>' : '') +
        NEO.piste.sousLaMain(p, s) +
        '<div class="fp-d">' +
        NEO.piste.faire(p, s) +
        '</div><div class="at-fin">' +
        (seul
          ? ''
          : '<button type="button" class="d-bt fort" data-act="fp-cocher" data-id="' +
            p.id +
            '" data-s="' +
            esc(s.id) +
            '">' +
            (s.fois > 1 ? 'Un de plus' : "C'est fait") +
            '</button>') +
        '<button type="button" class="d-bt" data-act="at-passer">Pas maintenant</button></div>',
      apres: (c) => {
        NEO.piste.brancher(c);
        clearInterval(tic);
        battre();
        tic = setInterval(battre, 1000);
      },
      fermee: () => {
        clearInterval(tic);
        tic = 0;
        MI = null;
        NEO.piste.finMission();
      }
    });
  }
  function battre() {
    const z = $('at-chrono'),
      x = MI && MI.L[MI.k];
    if (!z || !x) return;
    const s = Math.floor((Date.now() - MI.te) / 1000);
    z.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' sur ' + x.min + ' min';
  }
  function fini() {
    const b = B(),
      F = MI.faits,
      m = Math.max(1, Math.round((Date.now() - MI.t0) / 6e4)),
      v = b.sum(F, (x) => x.v),
      n = route().find((j) => j.S.length && j.d > M().today && j.S.some((x) => !x.k));
    clearInterval(tic);
    NEO.feuille({
      id: 'at-mission',
      classe: 'fp-fiche at-mission',
      titre: F.length ? 'Mission terminée' : 'Rien de coché',
      html:
        (F.length
          ? '<div class="fp-tete"><div class="fp-gain">' +
            P0(v) +
            '<small>en moyenne, pour ' +
            b.plural(F.length, 'étape') +
            ' en ' +
            TR.TEMPS(m) +
            '</small></div></div><ul class="at-bilan">' +
            F.map((x) => {
              const p = PT().trouver(M(), x.id),
                s = p.E.L.find((y) => y.id === x.s);
              return '<li>' + NEO.svg(NEO.IC.ok, 20) + '<span>' + NEO.texte(s.t) + '<small>' + esc(p.nom) + '</small></span></li>';
            }).join('') +
            '</ul>'
          : '<p class="fp-calc">Pas de souci, le plan t\'attend. Les dates limites sont sur la route.</p>') +
        (n
          ? '<p class="fp-info">Prochain rendez-vous le ' +
            b.fj(n.d) +
            ' : ' +
            NEO.texte(n.S[0].s.t.replace(/^./, (c) => c.toLowerCase())) +
            ' (' +
            esc(n.S[0].p.nom) +
            ').</p>'
          : '') +
        '<div class="at-fin"><button type="button" class="d-bt fort" data-act="fermer">Voir la rue</button></div>',
      fermee: () => {
        MI = null;
        NEO.piste.finMission();
        NEO.glisser(0);
      }
    });
    MI = null;
  }

  Object.assign(NEO.ACTES, {
    'at-min': (b) => {
      MIN = +b.dataset.m;
      NEO.ls('attaque', MIN);
      b.parentNode.querySelectorAll('button').forEach((x) => {
        const o = x === b;
        x.classList.toggle('on', o);
        x.setAttribute('aria-pressed', o);
      });
      R = route();
      if (!R.some((j) => j.d === SEL)) SEL = R[0].d;
      $('at-choix').innerHTML = choix();
      $('at-fin').innerHTML = finale();
      $('at-bande').innerHTML = bande();
      $('at-bande').setAttribute('aria-valuemax', R.length);
      $('at-tours').innerHTML = tour();
      placer(SEL, true);
    },
    'at-etape': (b) => NEO.fichePiste(b.dataset.id, {etape: b.dataset.s}),
    'at-lancer': () => lancer(),
    'at-vaut': ficheVaut,
    'at-passer': () => {
      if (!MI) return;
      MI.k++;
      MI.passes++;
      ecran();
    }
  });
  NEO.module('gagner', {id: 'attaque', ordre: 5, large: 1, haut: 1500, rendre, apres});

  /* ---------- tes papiers, une seule fois pour toutes les pistes ---------- */
  // en haut, les papiers à cocher ; dessous, chaque piste qu'ils ouvrent, dont la jauge avance avec eux
  function papiers() {
    const b = B(),
      D = PT().dossier(M()),
      n = D.L.length,
      prets = D.L.filter((x) => x.pret).length;
    if (n < 2) return '';
    const jauge = (L, dit) =>
      '<span class="fp-jc" role="img" aria-label="' +
      dit +
      '">' +
      L.map((o) => '<i class="' + (o ? 'ok' : 'papier') + '"></i>').join('') +
      '</span>';
    return (
      '<header><h2>Tes papiers, une seule fois</h2><p class="n-note">' +
      NEO.texte(
        (prets === n ? 'Tout est prêt : ils ouvrent ' : 'Prépare-les une fois, coche-les ici : ils ouvrent ') +
          (D.P.length > 1 ? D.P.length + ' pistes' : D.P[0].nom) +
          ', ' +
          b.eur0(D.gain) +
          ' en jeu.'
      ) +
      '</p></header><div class="at-pa"><ul class="fp-cd">' +
      D.L.map(
        (x) =>
          '<li class="' +
          (x.pret ? 'ok' : 'papier') +
          '"><button type="button" class="fp-rond' +
          (x.pret ? ' ok' : ' go') +
          '" data-act="fp-papier" data-s="' +
          esc(x.p) +
          '" aria-pressed="' +
          !!x.pret +
          '" aria-label="' +
          (x.pret ? 'Annuler : ' : "Je l'ai : ") +
          esc(x.t) +
          '">' +
          (x.pret ? NEO.svg(NEO.IC.ok, 20) : '') +
          '</button><div><b>' +
          NEO.texte(x.t) +
          '</b><small>' +
          (x.vieux
            ? 'Prêt le ' + b.fj(x.vieux) + ', trop ancien maintenant : reprends le dernier.'
            : x.pret
              ? 'Prêt depuis le ' + b.fj(x.pret) + '.'
              : NEO.texte(x.n)) +
          '</small></div></li>'
      ).join('') +
      '</ul><div><h3 class="at-sous">Ce qu\'ils ouvrent</h3><div class="at-pp">' +
      D.P.map((p) => {
        const L = p.C.filter((c) => c.p),
          o = L.filter((c) => c.pret).length;
        return (
          '<button type="button" data-act="fp-fiche" data-id="' +
          p.id +
          '"><b>' +
          esc(p.nom) +
          '</b><span>' +
          (p.inconnu ? '?' : P0(p.gain)) +
          '</span><small>' +
          (o === L.length ? 'Papiers prêts' : o + ' sur ' + b.plural(L.length, 'papier')) +
          (p.fin ? ', avant le ' + b.fj(p.fin) : '') +
          '</small>' +
          jauge(
            L.map((c) => !!c.pret).sort((x, y) => y - x),
            o + ' papiers prêts sur ' + L.length
          ) +
          '</button>'
        );
      }).join('') +
      '</div></div></div>'
    );
  }
  NEO.module('gagner', {
    id: 'papiers',
    ordre: 7,
    large: 1,
    haut: 420,
    rendre: () => {
      const h = papiers();
      return h && '<div class="n-carte at-papiers">' + h + '</div>';
    }
  });

  /* ---------- ce qui a été vérifié et écarté ---------- */
  NEO.module('gagner', {
    id: 'ecartees',
    ordre: 40,
    haut: 500,
    rendre: () => {
      const L = PT().ecartees(M());
      if (!L.length) return '';
      const b = B();
      return (
        '<div class="n-carte"><header><h2>Vérifié, pas pour toi</h2><p class="n-note">J\'ai regardé ces aides' +
        (L[0].le ? ' le ' + b.fj(L[0].le) : '') +
        ". Tu n'as pas à y passer du temps.</p></header>" +
        L.map(
          (x) =>
            '<details class="at-ec"><summary><b>' +
            esc(x.nom) +
            '</b>' +
            (x.gain ? '<span>' + NEO.texte(x.gain) + '</span>' : '') +
            '</summary><p>' +
            NEO.texte(x.raison) +
            '</p>' +
            (x.revoir ? '<p class="at-re">' + NEO.texte(x.revoir) + '</p>' : '') +
            (/^https:\/\//.test(x.lien || '')
              ? '<a href="' + esc(x.lien) + '" target="_blank" rel="noopener noreferrer">La source</a>'
              : '') +
            '</details>'
        ).join('') +
        '</div>'
      );
    }
  });
  NEO.attaque = {lancer, route, etat: () => ({MIN, SEL, MI}), placer};
})();
