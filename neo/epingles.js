'use strict';
/* Épingler : une réponse, une échéance, une dette, une piste, un chiffre du dehors ou un instrument s'accroche dans « Maintenant ».
   Chaque épingle reste vivante : elle se recalcule à chaque opération, dit ce qui a bougé depuis ta dernière visite,
   et peut te prévenir quand elle passe un seuil. Appui long (ou « Arranger ») : tu les déplaces, tu les agrandis, tu les retires.
   Elles sont rangées dans tes réglages : les mêmes sur ton téléphone et sur ton ordinateur. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    REG = () => window.BUDGET_PLUS_API.REG;
  const PIN = '<path d="M9 4h6l-.8 6 3.300 3.200H6.500L9.800 10z"/><path d="M12 13.200V20.500"/>',
    MAX = 16;
  const S = {edit: false, prises: {}, prise: null, choix: null};
  const sansH = (h) => String(h || '').replace(/<[^>]+>/g, '');

  /* ---------- les épingles, dans tes réglages ---------- */
  const toutes = () => {
    const L = REG().get('epingles', []);
    return Array.isArray(L) ? L.filter((p) => p && p.k) : [];
  };
  const garder = (L) => {
    REG().set('epingles', L);
    if (NEO.vigieOublier) NEO.vigieOublier('epingle');
  };
  const cle = (p) => p.k + '|' + NEO.plat(p.k === 'q' ? p.q : [].concat(p.v).join(' '));
  const deja = (p) => toutes().find((x) => cle(x) === cle(p));

  /* ---------- lire une épingle : son nom, sa valeur, ce qui la dessine, où elle mène ---------- */
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1),
    bas = (s) => B().min1(s);
  // « Décembre 2026 » devient « ce mois-ci » : l'épingle suivra le mois en cours, elle ne restera pas figée
  function periode(p, nom) {
    const M = NEO.M;
    if (!p) return bas(nom);
    if (p.un && p.a.slice(0, 7) === M.cur) return 'ce mois-ci';
    if (p.un && p.a.slice(0, 7) === B().prevM(M.cur)) return 'le mois dernier';
    if (p.an && p.a.slice(0, 4) === M.cur.slice(0, 4)) return 'cette année';
    return bas(nom);
  }
  const nommer = (r) => {
    const per = r.cadre.per || [],
      L = r.compris.filter((x, i, A) => !(x.r === 'm' && A.length > 1 && /^(Dépenses|Chiffre du dehors|Atteindre)$/.test(x.nom)));
    if (r.m === 'atteindre') return {n: 'Atteindre ' + B().eur0(r.gros), quoi: 'Atteindre ' + B().eur0(r.gros), per: ''};
    if (r.m === 'tenir') return {n: "Tenir jusqu'à la paye", quoi: "Tenir jusqu'à la paye", per: ''};
    const quoi = maj(
        L.filter((x) => x.r !== 'p')
          .map((x) => x.nom)
          .join(', ')
      ),
      p = L.filter((x) => x.r === 'p')
        .map((x) => periode(per[x.k], x.nom))
        .join(', ');
    return {n: quoi && p ? quoi + ', ' + p : quoi || maj(p), quoi: quoi || maj(p), per: quoi ? p : ''};
  };
  const quand = (d) => {
    const n = B().diffDays(NEO.M.today, d);
    return n === 0 ? "aujourd'hui" : n === 1 ? 'demain' : n > 1 ? 'dans ' + n + ' jours' : n === -1 ? 'hier' : 'il y a ' + -n + ' jours';
  };
  const teinteDe = (c) => window.HORIZON.TEINTE[(B().groupOf(c) || {}).nom];
  const LIRE = {
    q(p, M) {
      const r = C.demander(p.q, null, {neuf: true});
      if (!r || r.ecran || r.leger) return null;
      const g = r.graph,
        x = Object.assign(nommer(r), {
          gros: r.court || '',
          v: typeof r.gros === 'number' ? r.gros : null,
          m: r.m,
          txt: r.phrase,
          nom: r.nom,
          go: () => NEO.demander(p.q)
        });
      const c = r.cadre.ents && r.cadre.ents.find((y) => y.t === 'cat');
      if (c) x.c = teinteDe(c.v[0]);
      if (r.m === 'mesure' && window.MESURES) {
        const m = window.MESURES.trouver(M, r.cadre.mesure);
        if (m) {
          x.n = x.quoi = m.nom;
          x.per = '';
          x.s = m.detail;
          if (m.histoire.length > 1) x.marches = m.histoire.map((h) => [window.TEMPS.num(h.du), h.v]);
          x.go = () => NEO.chiffres.fiche(m.id);
        }
      } else if (g && /^(mois|jours)$/.test(g.t) && g.L.length > 1) {
        const L = g.L.slice(-14);
        x.barres = L.map((y) => y.v);
        x.on = L.findIndex((y) => y.on);
        if (x.on < 0) x.on = L.length - 1;
        const f = sansH(r.phrase).match(/en (?:une|\d[\d\s]*) fois/);
        if (f) x.s = f[0];
      } else if (r.ligne) x.ligne = [r.ligne[0], r.ligne[1]];
      else if (g && g.t === 'rang') x.rangs = g.L.slice(0, 3).map((y) => [y.nom, y.dit || P(y.v, {rond: 1}), y.v]);
      // « 7 chances sur 10 » dit plus que « ça dépend »
      if (r.m === 'tenir') {
        const t = sansH(r.phrase).match(/tu as (presque aucune chance|\d+ chances? sur \d+|une chance sur \d+) (de passer sous zéro)/i);
        if (t) {
          x.gros = maj(t[1]);
          x.s = t[2];
        }
      }
      if (r.m === 'atteindre' && /^[a-zéû]+ \d{4}$/.test(sansH(x.gros))) x.gros = maj(sansH(x.gros));
      if (r.bas != null) x.v = r.bas;
      if (r.jauge != null) x.jauge = Math.min(1, r.jauge);
      if (!x.s) {
        const n = (r.notes || []).map((t) => t.replace(/\.$/, '')).find((t) => sansH(t).length <= 62);
        if (n) {
          x.s = n;
          x.sH = 1;
        }
      }
      return x;
    },
    cadran(p, M) {
      const q = NEO.tiroirs.carte(p.v),
        o = q && q.o.cadran && q.o.cadran.lire && !q.o.cadran.seul ? q.o : null,
        r = o && o.cadran.lire(M, NEO.T);
      return (
        r && {
          n: o.cadran.nom,
          gros: r[0],
          v: null,
          s: sansH(r[1]),
          signe: o.cadran.signe,
          go: () =>
            NEO.fermer(() => {
              NEO.aller(q.espace);
              setTimeout(() => NEO.sommaire.aller(p.v), 90);
            })
        }
      );
    },
    due(p, M) {
      const x = (M.D.echeances || []).find((y) => (y.id || y.objet) === p.v),
        T = NEO.T;
      if (!x) return null;
      const du = B()
          .dues(M)
          .find((y) => y.e === x),
        d = String(x.date).slice(0, 10),
        i = T.idx(d),
        n = B().diffDays(M.today, d),
        v = B().n(x.montant),
        o = (T.obl[i] || []).find((y) => Math.abs(y.montant - v) < 0.005);
      return {
        n: String(x.objet || x.beneficiaire).replace(/\s*\([^)]*\)/g, ''),
        // sa date est passée et ta banque ne l'a pas montrée : elle est toujours à payer
        gros: du && du.retard ? 'Pas encore partie' : maj(quand(d)),
        v: n,
        jours: 1,
        s: P(v) + ', ' + (du && du.retard ? 'prévue le ' : 'le ') + B().fj(d),
        sH: 1,
        fini: !du,
        compte: Math.max(0, Math.min(1, 1 - n / 30)),
        c: '#ffd36a',
        go: () =>
          du ? NEO.ACTES['due-ouvrir']({dataset: {id: x.id || x.objet}}) : o ? NEO.ficheEcheance(o, i) : NEO.ACTES.jour({dataset: {j: d}})
      };
    },
    dette(p, M) {
      const k = M.dettes.list.findIndex((y) => y.nom === p.v),
        x = M.dettes.list[k];
      if (!x) return null;
      const t = x.total || 0 || (x.rendu || 0) + x.reste,
        q = (x.prochaines || [])[0];
      return {
        n: 'À rendre : ' + x.nom,
        gros: x.reste > 0 ? P(x.reste) : 'Soldé',
        v: x.reste,
        jauge: t > 0 ? 1 - x.reste / t : 1,
        bien: 1,
        c: '#c9adff',
        s: q ? 'ensuite ' + P(B().n(q.montant)) + ' ' + B().quandDu(M, q) : "c'est fini",
        sH: 1,
        go: () => NEO.ficheDette(k)
      };
    },
    repere(p, M) {
      const x = NEO.jalons && NEO.jalons.trouver(p.v);
      if (!x) return null;
      const q = x.d <= M.today && NEO.jalons.rapide(window.TEMPS.num(x.d)),
        go = () => NEO.jalons.ouvrir(x.id),
        n = maj(NEO.jalons.depuis(x));
      if (!q) return {n, gros: maj(quand(x.d)), v: null, s: 'le ' + B().fj(x.d), c: '#46f0d2', go};
      return {
        n,
        gros: q.court ? 'Trop tôt' : (q.d > 0 ? '+' : '−') + P(Math.abs(q.d), {rond: 1}),
        v: q.court ? null : q.d,
        s: P(q.ap, {rond: 1}) + ' par mois au lieu de ' + P(q.av, {rond: 1}),
        sH: 1,
        c: '#46f0d2',
        go
      };
    },
    piste(p, M) {
      const x = window.PISTES && window.PISTES.trouver(M, p.v);
      if (!x) return null;
      const f = x.fin && String(x.fin).slice(0, 10),
        pr = x.E && x.E.prochaine;
      return {
        n: x.nom || x.titre,
        gros: x.E && x.E.fini ? "C'est fait" : x.gainDu > 0 ? '+' + P(x.gainDu, {rond: 1}) : 'À faire',
        v: null,
        s: f && f >= M.today && B().diffDays(M.today, f) < 60 ? 'avant le ' + B().fj(f) + ', ' + quand(f) : pr ? pr.t || '' : '',
        c: '#ffd36a',
        go: () => NEO.fichePiste(p.v)
      };
    }
  };
  let CM = null;
  const CACHE = new Map();
  function lire(p) {
    if (CM !== NEO.M) {
      CACHE.clear();
      CM = NEO.M;
    }
    const c = cle(p);
    if (CACHE.has(c)) return CACHE.get(c);
    let r = null;
    try {
      r = LIRE[p.k] ? LIRE[p.k](p, NEO.M) : null;
    } catch (x) {
      console.error('épingle', x);
    }
    CACHE.set(c, r);
    return r;
  }

  /* ---------- ce qui a bougé depuis ta dernière visite (gardé sur cet appareil) ---------- */
  function bouge(p, x) {
    if (x.v == null || x.jours) return null;
    const V = NEO.ls('ep-vus') || {},
      k = cle(p),
      L = (V[k] = V[k] || []),
      j = NEO.M.today,
      der = L[L.length - 1];
    if (!der || der[0] !== j) L.push([j, x.v, x.nom || '']);
    else {
      der[1] = x.v;
      der[2] = x.nom || '';
    }
    while (L.length > 40) L.shift();
    NEO.ls('ep-vus', V);
    const av = L.filter((y) => y[0] < j && y[2] === (x.nom || '')).pop();
    if (!av) return null;
    const d = B().r2(x.v - av[1]),
      n = B().diffDays(av[0], j);
    return {d, av: av[1], t: n === 1 ? 'depuis hier' : n < 7 ? 'depuis ' + B().JOURSL[B().wd(av[0])] : 'depuis le ' + B().fj(av[0])};
  }
  const euro = (x) => /€/.test(sansH(x.gros));
  const seuil = (p, x) =>
    p.s && x.v != null && (p.s.sens > 0 ? x.v > p.s.v : x.v < p.s.v)
      ? (p.s.sens > 0 ? 'au-dessus de ' : 'en dessous de ') +
        (euro(x) ? P(p.s.v, {rond: p.s.v % 1 === 0}) : B().dec(p.s.v, p.s.v % 1 ? 2 : 0))
      : null;

  /* ---------- dessiner une épingle ---------- */
  function dessin(x) {
    if (x.barres) {
      const mx = Math.max(...x.barres, 0.01);
      return (
        '<span class="ep-b">' +
        x.barres
          .map((v, i) => '<i' + (i === x.on ? ' class="on"' : '') + ' style="height:' + Math.max(3, (v / mx) * 100).toFixed(1) + '%"></i>')
          .join('') +
        '</span>'
      );
    }
    if (x.jauge != null) return '<span class="ep-j"><i style="width:' + (x.jauge * 100).toFixed(1) + '%"></i></span>';
    if (x.compte != null) return '<span class="ep-j ep-cpt"><i style="width:' + (x.compte * 100).toFixed(1) + '%"></i></span>';
    const trace = (L, marche) => {
      const X0 = L[0][0],
        X1 = L[L.length - 1][0] || 1,
        V = L.map((q) => q[1]),
        a = Math.min(...V),
        b = Math.max(...V),
        fx = (q) => ((q - X0) / (X1 - X0 || 1)) * 100,
        fy = (v) => 29 - ((v - a) / (b - a || 1)) * 24;
      return (
        '<svg class="ep-l" viewBox="0 0 100 32" preserveAspectRatio="none"><path d="' +
        L.map(
          (q, i) => (i ? (marche ? 'H' + fx(q[0]).toFixed(1) + 'V' : 'L' + fx(q[0]).toFixed(1) + ' ') : 'M0 ') + fy(q[1]).toFixed(1)
        ).join('') +
        (marche ? 'H100' : '') +
        '"/>' +
        (!marche && a < 0 && b > 0 ? '<line x1="0" x2="100" y1="' + fy(0).toFixed(1) + '" y2="' + fy(0).toFixed(1) + '"/>' : '') +
        '</svg>'
      );
    };
    if (x.marches) return trace(x.marches.concat([[window.TEMPS.num(NEO.M.today), x.marches[x.marches.length - 1][1]]]), 1);
    if (x.ligne) {
      const T = NEO.T,
        a = Math.max(0, x.ligne[0]),
        z = Math.min(T.N - 1, x.ligne[1]),
        pas = Math.max(1, Math.ceil((z - a) / 60)),
        L = [];
      for (let i = a; i < z; i += pas) L.push([i, T.A[i]]);
      L.push([z, T.A[z]]);
      return L.length > 2 ? trace(L) : '';
    }
    return '';
  }
  function tuile(p, k, o) {
    o = o || {};
    const x = lire(p);
    if (!x)
      return o.idee
        ? ''
        : '<div class="ep-t perdu" data-k="' +
            k +
            '"><span class="ep-n">' +
            e(p.n || p.q || 'Cette épingle') +
            '</span><span class="ep-s">Je ne la retrouve plus dans tes données.</span><button type="button" class="d-bt" data-act="ep-oter" data-k="' +
            k +
            '">Retirer</button></div>';
    const m = o.idee ? null : bouge(p, x),
      s = seuil(p, x),
      g = p.g === 2,
      nom = p.n || x.n,
      dis = B();
    let sous = x.s ? (x.sH ? x.s : e(x.s)) : '';
    if (s) sous = '<b class="ep-al">' + maj(s) + '</b>';
    else if (m && Math.abs(m.d) > 0.004)
      sous =
        '<b>' +
        (euro(x) ? (m.d > 0 ? '+' : '−') + P(Math.abs(m.d)) : (m.d > 0 ? '+' : '−') + dis.dec(Math.abs(m.d), Math.abs(m.d) % 1 ? 2 : 0)) +
        '</b> ' +
        m.t;
    else if (m && !sous) sous = 'pareil ' + m.t;
    const av = S.prises[cle(p)],
      neuf = !o.idee && av != null && av !== sansH(x.gros);
    if (!o.idee) S.prises[cle(p)] = sansH(x.gros);
    return (
      '<button type="button" class="ep-t' +
      (g ? ' g2' : '') +
      (o.idee ? ' idee' : '') +
      (s ? ' alerte' : '') +
      (neuf ? ' neuf' : '') +
      (x.fini ? ' fini' : '') +
      '" data-act="' +
      (o.idee ? 'ep-idee' : 'ep-ouvrir') +
      '" data-k="' +
      k +
      '"' +
      (x.c ? ' style="--c:' + x.c + '"' : '') +
      '><span class="ep-n">' +
      (p.n || !x.per ? e(nom) : e(x.quoi) + ' <i>' + e(x.per) + '</i>').replace(/\S+-ci\b/g, '<span class="n-ins">$&</span>') +
      '</span><span class="ep-v' +
      (sansH(x.gros).length > 11 ? ' long' : '') +
      '">' +
      x.gros +
      '</span>' +
      (g && x.txt ? '<span class="ep-p">' + sansGras(x.txt) + '</span>' : '') +
      (sous ? '<span class="ep-s">' + sous + '</span>' : '') +
      (g && x.rangs
        ? '<span class="ep-r">' + x.rangs.map((y) => '<span><i>' + e(y[0]) + '</i><b>' + y[1] + '</b></span>').join('') + '</span>'
        : dessin(x)) +
      (o.idee ? '<span class="ep-plus" aria-hidden="true">' + NEO.svg(NEO.IC.plus, 18) + '</span>' : '') +
      (S.edit && !o.idee && !o.vue
        ? '<span class="ep-ox" data-ep="oter" aria-hidden="true">' +
          NEO.svg(NEO.IC.croix, 14) +
          '</span><span class="ep-ot" data-ep="taille" aria-hidden="true">' +
          NEO.svg(g ? '<path d="M14 4v6h6M10 20v-6H4M14 10l6-6M10 14l-6 6"/>' : '<path d="M20 10V4h-6M4 14v6h6M20 4l-7 7M4 20l7-7"/>', 15) +
          '</span>'
        : '') +
      '</button>'
    );
  }
  const sansGras = (h) => h.replace(/<\/?(?:button|a)\b[^>]*>/g, '');

  /* ---------- ce que je te propose d'épingler ---------- */
  let ID = [];
  function idees(n) {
    const M = NEO.M,
      b = B(),
      L = [],
      met = (p) => {
        if (L.length < n && !deja(p) && !L.some((x) => cle(x) === cle(p))) {
          const x = lire(p);
          if (x && !x.fini && sansH(x.gros)) L.push(p);
        }
      };
    // ce que tu ouvres souvent, puis ce qui pèse maintenant
    const H = NEO.ls('pal-recents') || {},
      souvent = Object.keys(H).filter((k) => /^(poste|enseigne):/.test(k) && H[k] && H[k][0] >= 3);
    if (NEO.palette && souvent.length)
      NEO.palette
        .index()
        .filter((x) => souvent.indexOf(x.k + ':' + x.p) >= 0)
        .slice(0, 2)
        .forEach((x) => met({k: 'q', q: x.n + ' ce mois-ci'}));
    const st = (M.stat[M.cur] || {cat: {}}).cat,
      env = (M.D.enveloppes || [])
        .filter((x) => x.type === 'variable' && st[x.categorie] > 0)
        .sort((x, y) => st[y.categorie] - st[x.categorie]);
    if (env[0]) met({k: 'q', q: env[0].categorie + ' ce mois-ci'});
    const due = b.dues(M).find((x) => x.v >= 100);
    if (due) met({k: 'due', v: due.e.id || due.e.objet});
    if (M.dettes.reste > 0) met({k: 'q', q: 'Combien je dois ?'});
    // sans nouvelles de ta banque, rien de ce qui part de ton solde : je ne saurais pas répondre
    if (M.aveugle) met({k: 'q', q: 'Ma paye est arrivée ?', n: 'Ta paye'});
    else met({k: 'q', q: "Combien j'aurai fin " + b.MOISL[+b.nextM(M.cur).slice(5) - 1] + ' ?'});
    if (env[1]) met({k: 'q', q: env[1].categorie + ' ce mois-ci'});
    (M.aveugle ? [] : ["Quand j'aurai 2 000 € ?", "Est-ce que je vais tenir jusqu'à la paye ?"])
      .concat('SMIC', 'Mes abonnements')
      .forEach((q) => met({k: 'q', q}));
    return L;
  }

  /* ---------- la rangée, dans Maintenant ---------- */
  NEO.module('maintenant', {
    id: 'epingles',
    ordre: 2,
    large: true,
    haut: 200,
    rendre: () => {
      const L = toutes(),
        n = L.length;
      if (!n) {
        S.edit = false;
        return '';
      }
      return (
        '<div class="ep-tete"><h2>Épinglé</h2><button type="button" class="n-lien" data-act="ep-arranger" aria-pressed="' +
        S.edit +
        '">' +
        (S.edit ? 'Terminé' : 'Arranger') +
        '</button></div><div class="ep-grille' +
        (S.edit ? ' edit' : '') +
        '" id="ep-grille">' +
        L.map((p, k) => tuile(p, k)).join('') +
        (n < MAX && !S.edit ? autre() : '') +
        '</div>' +
        (S.edit ? '<p class="n-note">Glisse pour déplacer. Touche une épingle pour la régler.</p>' : '')
      );
    },
    apres: (s) => {
      const g = s.querySelector('#ep-grille');
      if (g) brancher(g);
    }
  });
  // tant que rien n'est épinglé, la proposition attend en bas de l'écran : ce qui compte aujourd'hui passe avant
  NEO.module('maintenant', {
    id: 'epingles-idees',
    ordre: 60,
    large: true,
    haut: 200,
    rendre: () => {
      if (toutes().length) return '';
      ID = idees(3);
      return NEO.bloc(
        'Épingle ce qui compte',
        "Une réponse, une échéance, une dette : elle se pose tout en haut de l'écran, toujours à jour.",
        '<div class="ep-grille">' + ID.map((p, k) => tuile(p, k, {idee: 1})).join('') + autre() + '</div>',
        {c: 'ep-carte'}
      );
    }
  });
  const autre = () =>
    '<button type="button" class="ep-t ep-autre" data-act="ep-plus">' +
    NEO.svg(NEO.IC.plus, 24) +
    '<span>Épingler autre chose</span></button>';
  const redessiner = () => {
    NEO.salir('maintenant', 'epingles');
    NEO.salir('maintenant', 'epingles-idees');
  };

  /* ---------- déplacer du doigt ---------- */
  function brancher(g) {
    let lg = 0,
      x0 = 0,
      y0 = 0;
    g.addEventListener('contextmenu', (ev) => {
      if (ev.target.closest('.ep-t')) ev.preventDefault();
    });
    g.addEventListener('pointerdown', (ev) => {
      const t = ev.target.closest('.ep-t');
      if (!t || t.classList.contains('ep-autre') || ev.button) return;
      x0 = ev.clientX;
      y0 = ev.clientY;
      if (!S.edit) {
        clearTimeout(lg);
        lg = setTimeout(() => {
          S.edit = true;
          S.muet = performance.now();
          redessiner();
        }, 480);
        return;
      }
      const q = ev.target.closest('[data-ep]');
      if (q) return;
      const r = t.getBoundingClientRect();
      S.prise = {t, dx: ev.clientX - r.left, dy: ev.clientY - r.top, bouge: false};
    });
    const fin = (ev) => {
      clearTimeout(lg);
      const p = S.prise;
      S.prise = null;
      if (!p) return;
      p.t.classList.remove('tenu');
      p.t.style.transition = 'transform .2s';
      p.t.style.transform = '';
      if (p.bouge) {
        S.muet = NEO.heureDe(ev);
        const L = toutes(),
          O = [...g.querySelectorAll('.ep-t[data-k]')].map((x) => L[+x.dataset.k]).filter(Boolean);
        if (O.length === L.length) garder(O);
        setTimeout(redessiner, 210);
      }
    };
    g.addEventListener('pointermove', (ev) => {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 9) clearTimeout(lg);
      const p = S.prise;
      if (!p) return;
      if (!p.bouge && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      if (!p.bouge) {
        try {
          g.setPointerCapture(ev.pointerId);
        } catch (x) {}
      }
      p.bouge = true;
      p.t.classList.add('tenu'); // le doigt n'est pris qu'au premier mouvement : un simple appui reste un clic
      const pose = () => {
        p.t.style.transition = 'none';
        p.t.style.transform = '';
        const r = p.t.getBoundingClientRect();
        p.t.style.transform =
          'translate(' + (ev.clientX - p.dx - r.left).toFixed(1) + 'px,' + (ev.clientY - p.dy - r.top).toFixed(1) + 'px) scale(1.05)';
      };
      pose();
      // la case sous le doigt laisse sa place, les autres glissent
      const T = [...g.querySelectorAll('.ep-t[data-k]')],
        sous = T.find((q) => {
          if (q === p.t || q._va > performance.now()) return false;
          const r = q.getBoundingClientRect();
          return ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom;
        });
      if (!sous) return;
      const A = new Map(T.map((q) => [q, q.getBoundingClientRect()])),
        i = T.indexOf(p.t),
        j = T.indexOf(sous);
      g.insertBefore(p.t, i < j ? sous.nextSibling : sous);
      T.forEach((q) => {
        if (q === p.t) return;
        const a = A.get(q),
          z = q.getBoundingClientRect(),
          dx = a.left - z.left,
          dy = a.top - z.top;
        if (!dx && !dy) return;
        q.style.transition = 'none';
        q.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        void q.offsetWidth;
        q.style.transition = NEO.reduit ? 'none' : 'transform .22s cubic-bezier(.2,.8,.3,1)';
        q.style.transform = '';
        q._va = performance.now() + 230;
      });
      pose();
    });
    ['pointerup', 'pointercancel'].forEach((t) => g.addEventListener(t, fin));
  }

  /* ---------- mettre, retirer ---------- */
  function voler(b) {
    // la punaise file vers « Maintenant »
    const c = document.querySelector('#n-dock [data-e="maintenant"],#n-dock button');
    if (!b || !c || NEO.reduit || !b.getBoundingClientRect) return;
    const r = b.getBoundingClientRect(),
      q = c.getBoundingClientRect(),
      i = document.createElement('i');
    i.className = 'ep-vol';
    i.innerHTML = NEO.svg(PIN, 24);
    i.style.left = r.left + r.width / 2 - 20 + 'px';
    i.style.top = r.top + r.height / 2 - 20 + 'px';
    document.body.appendChild(i);
    void i.offsetWidth;
    i.style.transform =
      'translate(' +
      (q.left + q.width / 2 - r.left - r.width / 2) +
      'px,' +
      (q.top + q.height / 2 - r.top - r.height / 2) +
      'px) scale(.5)';
    i.style.opacity = '.2';
    setTimeout(() => i.remove(), 620);
  }
  // toutes les punaises de cette même chose, à l'écran, disent si elle est épinglée
  function marquer(p) {
    const on = !!deja(p),
      k = cle(p);
    document.querySelectorAll('[data-act="ep-mettre"]').forEach((x) => {
      let q = null;
      try {
        q = JSON.parse(x.dataset.p);
      } catch (z) {}
      if (!q || cle(q) !== k) return;
      x.setAttribute('aria-pressed', on);
      const s = x.querySelector('span');
      if (s) s.textContent = on ? 'Épinglé' : 'Épingler';
      else x.setAttribute('aria-label', on ? 'Retirer des épingles' : 'Épingler dans Maintenant');
    });
  }
  function mettre(p, b) {
    const L = toutes(),
      d = deja(p);
    if (d) {
      garder(L.filter((x) => cle(x) !== cle(p)));
      B().toast('Retiré de tes épingles.');
      marquer(p);
      redessiner();
      return false;
    }
    if (L.length >= MAX) {
      B().toast('Tu as déjà ' + MAX + " épingles. Retires-en une d'abord.");
      return false;
    }
    const x = lire(p);
    if (!x) {
      B().toast('Je ne sais pas garder celle-ci à jour.');
      return false;
    }
    L.push(Object.assign({}, p, {d: NEO.M.today}));
    garder(L);
    voler(b);
    B().toast((NEO.espace === 'maintenant' ? 'Épinglé en haut de Maintenant : ' : 'Épinglé dans Maintenant : ') + (p.n || x.n));
    marquer(p);
    redessiner();
    return true;
  }
  // une réponse devient une épingle : je garde la question qui la redonne exactement, pour qu'elle suive tes données
  function depuis(r) {
    const M = NEO.M,
      meme = (q) => {
        const x = q && C.demander(q, null, {neuf: true});
        return x && !x.ecran && !x.leger && x.phrase === r.phrase && x.nom === r.nom;
      };
    if (!r || r.ecran || r.leger) return null;
    if (r.m === 'mesure' && window.MESURES) {
      const m = window.MESURES.trouver(M, r.cadre.mesure);
      if (m && meme(m.nom)) return {k: 'q', q: m.nom};
    }
    const p = (r.cadre.per || [])[0],
      rel = p && r.compris.find((x) => x.r === 'p'),
      nu = r.nom.replace(/ · /g, ' ');
    const relatif = rel ? nu.replace(new RegExp(rel.nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), periode(p, rel.nom)) : nu;
    const q = [r.dit, relatif, nu].find(meme);
    return q ? {k: 'q', q} : null;
  }
  const bouton = (r) => {
    const p = depuis(r);
    return p
      ? '<button type="button" class="d-bt ep-bt" data-act="ep-mettre" data-p="' +
          e(JSON.stringify(p)) +
          '" aria-pressed="' +
          !!deja(p) +
          '">' +
          NEO.svg(PIN, 18) +
          '<span>' +
          (deja(p) ? 'Épinglé' : 'Épingler') +
          '</span></button>'
      : '';
  };
  const rond = (p) =>
    '<button type="button" class="n-rond ep-rond" data-act="ep-mettre" data-p="' +
    e(JSON.stringify(p)) +
    '" aria-pressed="' +
    !!deja(p) +
    '" aria-label="' +
    (deja(p) ? 'Retirer des épingles' : 'Épingler dans Maintenant') +
    '">' +
    NEO.svg(PIN, 20) +
    '</button>';
  // un instrument d'Explorer porte sa punaise dans son coin
  function coin(s, o) {
    const h = s.querySelector('h2');
    if (!h || s.querySelector('.ep-coin')) return;
    const d = document.createElement('div');
    d.innerHTML = rond({k: 'cadran', v: o.id});
    const b = d.firstChild;
    b.classList.add('ep-coin');
    h.classList.add('ep-h');
    h.appendChild(b);
  }

  /* ---------- régler une épingle ---------- */
  function reglages(k) {
    const L = toutes(),
      p = L[k],
      x = p && lire(p);
    if (!p) return;
    const num = x && x.v != null && !x.jours,
      sg = p.s ? p.s.sens : 0;
    const seg = (act, T, v) =>
      '<div class="f-seg" role="group">' +
      T.map(
        (t) =>
          '<button type="button" class="' +
          (t[0] === v ? 'on' : '') +
          '" aria-pressed="' +
          (t[0] === v) +
          '" data-act="' +
          act +
          '" data-k="' +
          k +
          '" data-v="' +
          t[0] +
          '">' +
          t[1] +
          '</button>'
      ).join('') +
      '</div>';
    NEO.feuille({
      id: 'ep-regler',
      titre: 'Régler cette épingle',
      classe: 'n-ep',
      html:
        '<div class="ep-grille seule">' +
        tuile(p, k, {vue: 1}).replace('data-act="ep-ouvrir"', 'tabindex="-1" data-act="rien"') +
        '</div><label class="ep-ch"><span>Son nom</span><input type="text" id="ep-nom" maxlength="40" value="' +
        e(p.n || '') +
        '" placeholder="' +
        e(x ? x.n : '') +
        '"></label><h3>Sa taille</h3>' +
        seg(
          'ep-taille',
          [
            [1, 'Petite'],
            [2, 'Grande']
          ],
          p.g === 2 ? 2 : 1
        ) +
        (num
          ? '<h3>Préviens-moi quand ça</h3>' +
            seg(
              'ep-sens',
              [
                [0, 'Jamais'],
                [1, 'Dépasse'],
                [-1, 'Passe sous']
              ],
              sg
            ) +
            (sg
              ? '<label class="ep-ch"><span>' +
                (euro(x) ? 'Montant, en euros' : 'Valeur') +
                '</span><input type="text" inputmode="decimal" id="ep-seuil" value="' +
                String(p.s.v).replace('.', ',') +
                '"></label>'
              : '')
          : '') +
        '<h3>Sa place</h3><div class="d-boutons"><button type="button" class="d-bt" data-act="ep-bouger" data-k="' +
        k +
        '" data-v="-1"' +
        (k ? '' : ' disabled') +
        '>Plus haut</button><button type="button" class="d-bt" data-act="ep-bouger" data-k="' +
        k +
        '" data-v="1"' +
        (k < L.length - 1 ? '' : ' disabled') +
        '>Plus bas</button></div><div class="d-boutons ep-bas"><button type="button" class="d-bt fort" data-act="ep-ouvrir" data-k="' +
        k +
        '" data-f="1">Voir le détail</button><button type="button" class="d-bt" data-act="ep-oter" data-k="' +
        k +
        '">Retirer</button></div>',
      apres: (c) => {
        const n = c.querySelector('#ep-nom'),
          s = c.querySelector('#ep-seuil'),
          ecrire = (f) => {
            const A = toutes();
            if (!A[k]) return;
            f(A[k]);
            garder(A);
            redessiner();
          };
        n.addEventListener('change', () => {
          ecrire((q) => {
            if (n.value.trim()) q.n = n.value.trim();
            else delete q.n;
          });
          reglages(k);
        });
        if (s)
          s.addEventListener('change', () => {
            const v = parseFloat(s.value.replace(/\s/g, '').replace(',', '.'));
            if (isFinite(v)) {
              ecrire((q) => {
                q.s.v = v;
              });
              reglages(k);
            }
          });
      }
    });
  }
  const changer = (k, f) => {
    const L = toutes();
    if (!L[k]) return;
    f(L[k], L);
    garder(L);
    redessiner();
  };
  Object.assign(NEO.ACTES, {
    rien: () => {},
    'ep-ouvrir': (b, ev) => {
      const k = +b.dataset.k,
        q = ev && ev.target.closest && ev.target.closest('[data-ep]');
      if (S.muet && NEO.heureDe(ev) - S.muet < 420) return;
      if (S.edit && !b.dataset.f) {
        if (q && q.dataset.ep === 'oter') NEO.ACTES['ep-oter'](b);
        else if (q)
          changer(k, (p) => {
            p.g = p.g === 2 ? 1 : 2;
          });
        else reglages(k);
        return;
      }
      const p = toutes()[k],
        x = p && lire(p);
      if (x) x.go();
    },
    'ep-oter': (b) => {
      const L = toutes(),
        p = L[+b.dataset.k];
      if (!p) return;
      garder(L.filter((x) => x !== p));
      const f = $('n-feuille');
      if (f && f.classList.contains('n-ep')) NEO.fermer();
      redessiner();
      B().toast('Retirée.');
    },
    'ep-arranger': () => {
      S.edit = !S.edit;
      redessiner();
    },
    'ep-idee': (b) => {
      const p = ID[+b.dataset.k];
      if (p) mettre(p, b);
      if ($('n-feuille') && $('n-feuille').classList.contains('n-epc')) choisir();
    },
    'ep-mettre': (b) => {
      mettre(JSON.parse(b.dataset.p), b);
    },
    'ep-plus': () => choisir(),
    'ep-taille': (b) => {
      changer(+b.dataset.k, (p) => {
        p.g = +b.dataset.v;
      });
      reglages(+b.dataset.k);
    },
    'ep-sens': (b) => {
      const v = +b.dataset.v;
      changer(+b.dataset.k, (p) => {
        const x = lire(p);
        if (!v) delete p.s;
        else p.s = {sens: v, v: p.s ? p.s.v : B().r2(Math.round(x.v * (v > 0 ? 1.2 : 0.8)))};
      });
      reglages(+b.dataset.k);
    },
    'ep-bouger': (b) => {
      const k = +b.dataset.k,
        j = k + +b.dataset.v;
      changer(k, (p, L) => {
        L.splice(k, 1);
        L.splice(j, 0, p);
      });
      reglages(j);
    }
  });
  function choisir() {
    ID = idees(6);
    NEO.feuille({
      id: 'ep-choisir',
      titre: 'Épingler',
      classe: 'n-epc',
      html:
        '<p class="n-note">Touche ce que tu veux garder sous les yeux. Pour le reste, pose une question ou ouvre une fiche : la punaise est dessus.</p><div class="ep-grille">' +
        ID.map((p, k) => tuile(p, k, {idee: 1})).join('') +
        '</div><div class="d-boutons"><button type="button" class="d-bt fort" data-act="demander">Poser une question</button></div>'
    });
  }
  /* ---------- au clavier, dans la recherche, et dans les veilleurs ---------- */
  function devant() {
    const s = NEO.palette && NEO.palette.devant(),
      o = s && s._o;
    if (o && o.cadran && !o.cadran.seul) mettre({k: 'cadran', v: o.id}, s.querySelector('.ep-coin'));
    else B().toast('Ici, ouvre une fiche ou une réponse : la punaise est dessus.');
  }
  if (NEO.touches)
    NEO.touches.push({
      k: 'e',
      n: 'Épingler ce bloc',
      court: 'Épingler',
      d: "L'instrument devant toi reste sous tes yeux, dans Maintenant.",
      f: devant,
      g: 'faire'
    });
  if (NEO.trouvables)
    NEO.trouvables.push((M, plus) => {
      plus(
        'ecran',
        'Tes épingles',
        'Dans Maintenant',
        () =>
          NEO.fermer(() => {
            NEO.aller('maintenant');
            setTimeout(() => NEO.sommaire.aller('epingles'), 90);
          }),
        {m: 'epingler punaise accrocher favoris', d: 'Ce que tu gardes sous les yeux, toujours à jour.', w: 9}
      );
      toutes().forEach((p) => {
        const x = lire(p);
        if (x) plus('epoque', p.n || x.n, 'Épingle', x.go, {m: 'epingle', v: () => x.gros, w: 6});
      });
    });
  if (NEO.veilleur)
    NEO.veilleur(
      'epingle',
      "Le seuil d'une épingle",
      'Tes épingles qui ont un seuil, à chaque nouvelle opération.',
      () => {
        const L = toutes().filter((p) => p.s),
          T = L.map((p) => ({p, x: lire(p)})).filter((y) => y.x && seuil(y.p, y.x));
        if (!T.length)
          return {
            calme: L.length
              ? B().plural(L.length, 'seuil surveillé', 'seuils surveillés') + ', aucun de passé.'
              : 'Aucun seuil posé. Règle une épingle pour en ajouter un.'
          };
        return T.map(({p, x}) => ({
          niveau: 'attention',
          titre: e(p.n || x.n) + ' ' + seuil(p, x),
          phrase: "Tu m'as demandé de te prévenir. C'est à " + x.gros + '.',
          eur: 30,
          j: 0,
          sur: 1,
          cle: cle(p) + p.s.v + (x.nom || ''),
          actions: [['Voir le détail', 'ep-voir', 'k', cle(p)]]
        }));
      },
      () => 'Rien à rejouer.'
    );
  NEO.ACTES['ep-voir'] = (b) => {
    const p = toutes().find((x) => cle(x) === b.dataset.k),
      x = p && lire(p);
    if (x) x.go();
  };
  NEO.epingles = {toutes, garder, mettre, depuis, bouton, rond, coin, lire, idees, deja, cle, reglages, etat: S, bouge, nommer};
})();
