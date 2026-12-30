'use strict';
/* Le tri à la volée : tes paiements douteux sortent en tickets de papier. Tu lances à droite pour oui, à gauche pour non.
   Trois paquets : ceux sans nom, ceux où j'ai un doute, et tes achats récents (« tu le referais ? »).
   Je propose, tu tranches, j'apprends tout de suite. Rien ne part avant la fin : « Annuler » défait toujours la dernière réponse.
   Les propositions viennent de moteur/trieur.js, qui se note lui-même en rejouant toute ton histoire. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    IN = 'À identifier';
  const MONO = 'Menlo,Consolas,"DejaVu Sans Mono",monospace',
    PAP = '#f7f2e6',
    ENC = '#1c1a2d',
    PALE = '#615e74';
  const REG = () => window.BUDGET_PLUS_API.REG;
  const PAQUETS = {
    nom: {nom: 'Sans nom', phrase: "Je ne sais pas ce que c'est.", oui: 'Oui', non: 'Non', rien: 'Je ne sais plus'},
    doute: {nom: "J'ai un doute", phrase: 'Je les ai peut-être mal rangés.', oui: 'Oui', non: 'Non', rien: 'Autre chose'},
    refaire: {nom: 'Tu le referais\u00a0?', phrase: 'Tes achats récents, avec le recul.', oui: 'Oui', non: 'Non', rien: 'Je ne sais pas'}
  };
  const S = {k: null, L: [], i: 0, faits: [], note: null, sig: '', doutes: null, pap: null, raf: 0, t: 0, ferme: true};

  /* ---------- la mémoire du tri (dans tes réglages, donc sur tous tes appareils) ---------- */
  const mem = () => {
    const m = REG().get('tri', {});
    return {oublies: m.oublies || {}, vus: m.vus || {}, avis: m.avis || {}};
  };
  const retenir = (ou, cle, v) => {
    const m = mem();
    m[ou] = Object.assign({}, m[ou]);
    if (v === null) delete m[ou][cle];
    else m[ou][cle] = v;
    REG().set('tri', m, 1);
  };
  const cleOp = (x) => x.id || 'h' + B().hash([x.date, x.o.libelle, x.v].join('|')).toString(36);

  /* ---------- les trois paquets ---------- */
  // une règle qui laisse exprès l'opération sans poste (« je ne m'en souviens pas ») : on ne redemande pas
  function dejaDit(x) {
    const W = window.TRIEUR.mots(x.o.libelle);
    return (NEO.M.D.connaissances || []).some(
      (r) => r.categorie === IN && window.TRIEUR.mots(r.motif).length && window.TRIEUR.mots(r.motif).every((w) => W.includes(w))
    );
  }
  function sansNom() {
    const m = mem(),
      G = {};
    NEO.base(NEO.M).L.forEach((x) => {
      // de l'argent reçu sans détail attend le relevé : rien à trier
      if (x.cat !== IN || !x.v || (x.o.reconnue && x.v > 0) || x.o.precision || m.oublies[cleOp(x)] || dejaDit(x)) return;
      const nu = /^COMMERCE SANS NOM/.test(x.cle) || !x.cle,
        k = nu ? cleOp(x) : x.cle + (x.v < 0 ? '-' : '+');
      (G[k] = G[k] || []).push(x);
    });
    return Object.values(G)
      .sort((a, b) => (a[a.length - 1].date < b[b.length - 1].date ? 1 : -1))
      .map((L) => ({x: L[L.length - 1], L}));
  }
  function aRefaire() {
    const M = NEO.M,
      m = mem(),
      d0 = B().addDays(M.today, -75),
      intouche = (M.profil.intouchables || []).map(NEO.plat);
    const garde = /restauration|shopping|jeux video|coiffeur|cadeaux|sport|abonnements et achats/;
    return NEO.base(M)
      .L.filter((x) => {
        const c = NEO.plat(x.cat);
        return (
          x.date >= d0 &&
          x.v <= -5 &&
          x.k === 'depense' &&
          garde.test(c) &&
          !intouche.some((w) => w && (c.includes(w) || w.includes(c))) &&
          !m.avis[cleOp(x)] &&
          !x.o.dictee &&
          !x.o.reconnue
        );
      })
      .reverse()
      .slice(0, 10)
      .map((x) => ({x, L: [x]}));
  }
  // le compte des doutes est gardé sur l'appareil : relire toute l'histoire prend une seconde, le montrer n'en prend pas
  const combien = () => {
    const s = signature(),
      g = NEO.ls('tri-doutes') || {};
    let d = g.sig === s ? g.n : null;
    if (S.sig === s && S.doutes) {
      d = S.doutes.length;
      if (g.sig !== s || g.n !== d) NEO.ls('tri-doutes', {sig: s, n: d});
    }
    return {nom: sansNom().length, doute: d, refaire: aRefaire().length};
  };
  const signature = () => {
    const M = NEO.M,
      L = NEO.base(M).L;
    return [
      NEO.base(M).rep ? 1 : 0,
      L.length,
      L.length ? L[L.length - 1].date : '',
      NEO.base(M).cats[IN] ? NEO.base(M).cats[IN].L.length : 0,
      Object.keys(mem().vus).length
    ].join('|');
  };
  // l'histoire est rejouée par petits morceaux, sans bloquer l'écran : la note du trieur, puis ses doutes.
  // Un seul travail à la fois : il avance doucement en arrière-plan, et vite dès que le tri est ouvert.
  let job = null;
  function preparer(fini, avance, doux) {
    const sig = signature();
    if (S.sig === sig && S.note && S.doutes) {
      fini();
      return;
    }
    if (job && job.sig === sig) {
      job.fini.push(fini);
      if (avance) job.avance = avance;
      if (!doux) job.vite();
      return;
    }
    if (job) job.stop = true;
    window.TRIEUR.brancher(window.MARCHANDS);
    const M = NEO.M,
      L = NEO.base(M).L,
      R = window.TRIEUR.rejoueur(
        M.ops.filter((o) => !o.reconnue),
        M.D.connaissances
      ),
      D = [],
      vus = mem().vus;
    const moi = (job = {
      sig,
      fini: [fini],
      avance,
      doux,
      vite() {
        if (this.doux) {
          this.doux = false;
          clearTimeout(this.t);
          pas();
        }
      }
    });
    let phase = 0,
      i = 0;
    const douter = (x) => {
      // une opération déjà rangée, relue sans se regarder elle-même
      if (x.cat === IN || x.type === 'virement' || x.type === 'frais' || x.o.dictee || x.o.reconnue || x.o.precision || vus[cleOp(x)])
        return;
      const r = R.R.modele.relire(x.o),
        sur = r.indices[0] && /regle|dico/.test(r.indices[0].sorte);
      if (r.cat !== x.cat && r.p >= 0.85 && (r.prixConnu || sur)) D.push({x, L: [x], r});
    };
    const pas = () => {
      if (moi.stop) return;
      const t0 = performance.now(),
        duree = moi.doux ? 5 : 12;
      while (performance.now() - t0 < duree) {
        if (!phase) {
          if (R.pas(6)) phase = 1;
          continue;
        }
        for (let k = 0; k < 8 && i < L.length; k++) douter(L[i++]);
        if (i >= L.length) {
          job = null;
          S.note = R.R;
          S.T = R.R.modele;
          S.doutes = D.sort((a, b) => b.r.p - a.r.p).slice(0, 12);
          S.sig = sig;
          if (moi.avance) moi.avance(1);
          moi.fini.forEach((f) => f());
          return;
        }
      }
      if (moi.avance) moi.avance(phase ? 0.6 + (0.4 * i) / L.length : R.avance() * 0.6);
      moi.t = setTimeout(pas, moi.doux ? 40 : 0);
    };
    moi.t = setTimeout(pas, 0);
  }

  /* ---------- ce qui me fait pencher, en français ---------- */
  const fois = (n) => (n === 1 ? 'une fois' : n + ' fois');
  function dire(i) {
    const b = B();
    if (i.sorte === 'regle')
      return 'Ta règle : ' + i.mots.map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join(' ') + ' va en ' + i.cat + '.';
    if (i.sorte === 'frais') return 'Des frais pris par ta banque.';
    if (i.sorte === 'retrait') return 'Un retrait au distributeur.';
    if (i.sorte === 'ici')
      return (
        'Au même endroit : ' +
        i.cat +
        ', ' +
        (i.n === i.sur ? (i.n === 1 ? 'la seule fois' : 'les ' + i.n + ' fois') : i.n + ' fois sur ' + i.sur) +
        '.'
      );
    if (i.sorte === 'prix')
      return 'Ailleurs, ' + b.eur(i.montant) + ' pile : ' + i.cat + ', ' + (i.n === i.sur ? fois(i.n) : i.n + ' fois sur ' + i.sur) + '.';
    if (i.sorte === 'mot') return '« ' + i.mot + ' » : ' + i.cat + ', ' + (i.n === i.sur ? fois(i.n) : i.n + ' fois sur ' + i.sur) + '.';
    if (i.sorte === 'dico') return '« ' + i.mot + ' » fait penser à ' + i.cat + '.';
    return i.nom + ' : ' + i.texte + '.';
  }

  const foi = (p) =>
    p >= 0.955
      ? "J'en suis presque sûr."
      : p < 0.3
        ? "Je n'en sais presque rien : " + B().chances(p) + '.'
        : "J'y crois à " + B().chances(p) + '.';

  /* ---------- dessiner le ticket ---------- */
  function couper(g, t, l) {
    const L = [];
    let c = '';
    String(t)
      .split(' ')
      .forEach((w) => {
        const s = c ? c + ' ' + w : w;
        if (g.measureText(s).width > l && c) {
          L.push(c);
          c = w;
        } else c = s;
      });
    if (c) L.push(c);
    return L;
  }
  function ticket(t, l, hMax, tampon, z) {
    const b = B(),
      M = NEO.M,
      x = t.x,
      d = Math.min(2.2, window.devicePixelRatio || 1) * (z || 1),
      m = 18,
      large = l - 2 * m;
    const cv = document.createElement('canvas'),
      g = cv.getContext('2d'),
      Q = [];
    let y = 42; // les premiers pixels restent sous la fente
    const cache = NEO.pref.discret,
      eur = (v) => (cache ? '•••• €' : b.eur(v)),
      f = (s, w) => (w || 500) + ' ' + s + 'px ' + MONO;
    const texte = (s, taille, o) => {
      o = o || {};
      g.font = f(taille, o.w);
      (o.une ? [s] : couper(g, s, o.l || large)).forEach((r) => {
        Q.push({r, y, x: o.c ? l / 2 : m + (o.dx || 0), font: g.font, al: o.c ? 'center' : 'left', col: o.col || ENC});
        y += Math.round(taille * 1.36);
      });
    };
    const trait = () => {
      y += 4;
      Q.push({trait: y - 8});
      y += 14;
    };
    // le nom écrit par ta banque, aussi gros que possible sur deux lignes
    const nom = String(x.o.libelle)
      .replace(/\s*CARTE \d{4}\s*$/, '')
      .trim();
    let tn = 25;
    g.font = f(tn, 700);
    while (tn > 16 && couper(g, nom, large).length > 2) {
      tn--;
      g.font = f(tn, 700);
    }
    g.font = f(14, 500);
    const sans = x.o.reconnue === 'reste', // lu dans ton solde : je connais les deux matins qui l'encadrent, pas le jour
      jour = sans ? b.quandParti(x.o) : b.fjj(x.date) + ' ' + x.date.slice(0, 4);
    texte(g.measureText(jour).width > large ? jour.replace(/^\S+ /, '') : jour, 14, {c: 1, col: PALE});
    y += 8;
    texte(nom, tn, {w: 700});
    trait();
    if (t.L.length > 1) texte(t.L.length + ' paiements : ' + t.L.map((q) => b.fjs(q.date)).join(', '), 14, {col: PALE});
    g.font = f(29, 700);
    Q.push(
      {r: eur(-b.sum(t.L, (q) => q.v)), y: y + 8, x: l - m, al: 'right', font: g.font, col: ENC},
      {r: sans ? 'PARTI' : x.v < 0 ? 'PAYÉ' : 'REÇU', y: y + 8, x: m, al: 'left', font: f(14, 700), col: PALE}
    );
    y += 30;
    trait();
    const dit = [];
    if (S.k === 'refaire') {
      const meme = NEO.base(M).marchands[x.cle],
        R0 = meme ? meme.L.filter((q) => q.date > b.addDays(x.date, -90) && q.date <= x.date) : [],
        R = R0.filter((q) => q.v < 0),
        h = NEO.heures.paye().taux;
      dit.push('Rangé en ' + x.cat + '.');
      if (h && !cache && !NEO.heures.actif()) dit.push(NEO.heures.duree(-x.v / h) + ' de ton travail.');
      if (R.length > 1) dit.push(R.length + 'e fois ici en trois mois : ' + eur(NEO.coute(R0, NEO.envois(meme.L))) + ' en tout.');
    } else {
      if (x.o.question && S.k === 'nom') dit.push(x.o.question);
      if (S.k === 'doute') dit.push("Aujourd'hui : " + x.cat + '.');
      t.r.indices.slice(0, 3).forEach((i) => dit.push(dire(i)));
      if (sans) dit.push("Ta banque a donné ton solde, pas encore ce que c'était.");
      else if (!t.r.indices.length) dit.push("Je n'ai jamais vu ce nom, ni ce prix.");
    }
    // le mois en code-barres : une barre par jour, plus large quand tu as plus dépensé
    const bas = 122,
      place = hMax - y - bas;
    let pris = 0;
    dit.forEach((s) => {
      g.font = f(14.5, 500);
      const n = couper(g, s, large - 14).length * 20 + 5;
      if (pris + n > place) return;
      pris += n;
      Q.push({r: '›', y, x: m, al: 'left', font: f(15, 700), col: PALE});
      texte(s, 14.5, {dx: 14, l: large - 14});
      y += 5;
    });
    trait();
    const yb = y - 6,
      h = yb + 98;
    cv.width = Math.round(l * d);
    cv.height = Math.round(h * d);
    g.scale(d, d);
    g.fillStyle = PAP;
    g.fillRect(0, 0, l, h);
    g.fillStyle = 'rgba(120,96,40,.05)';
    for (let q = 0; q < h; q += 3) g.fillRect(0, q, l, 1);
    g.textBaseline = 'alphabetic';
    Q.forEach((q) => {
      if (q.trait) {
        g.fillStyle = 'rgba(28,26,45,.45)';
        for (let a = m; a < l - m - 4; a += 9) g.fillRect(a, q.trait, 5, 1.6);
        return;
      }
      g.font = q.font;
      g.fillStyle = q.col;
      g.textAlign = q.al;
      g.fillText(q.r, q.x, q.y);
    });
    const mo = x.date.slice(0, 7),
      n = b.dim(mo),
      V = [];
    for (let j = 1; j <= n; j++) V.push(0);
    NEO.base(M).L.forEach((q) => {
      if (q.date.slice(0, 7) === mo && q.v < 0 && q.k === 'depense') V[+q.date.slice(8) - 1] -= q.v;
    });
    const mx = Math.max(...V, 1),
      pasX = large / n,
      jo = +x.date.slice(8) - 1;
    V.forEach((v, j) => {
      const w = Math.max(1, Math.sqrt(v / mx) * pasX * 0.82),
        a = m + j * pasX + (pasX - w) / 2;
      g.fillStyle = j === jo ? '#c8321c' : ENC;
      g.fillRect(a, yb, w, j === jo ? 40 : 34);
    });
    g.font = f(14, 500);
    g.fillStyle = PALE;
    g.textAlign = 'center';
    g.fillText(b.fj(x.date) + ' en rouge,', l / 2, yb + 60);
    g.fillText('plus large = plus dépensé', l / 2, yb + 78);
    if (tampon) {
      g.save();
      g.translate(l * 0.56, h * 0.44);
      g.rotate(-0.24);
      g.globalAlpha = 0.86;
      g.strokeStyle = g.fillStyle = tampon.col;
      g.lineWidth = 4;
      let s = 34;
      g.font = '800 ' + s + 'px Bricolage,Arial,sans-serif';
      while (s > 17 && g.measureText(tampon.t).width > l * 0.66) {
        s--;
        g.font = '800 ' + s + 'px Bricolage,Arial,sans-serif';
      }
      const w = g.measureText(tampon.t).width + 34;
      g.strokeRect(-w / 2, -s * 0.86, w, s * 1.5);
      g.textAlign = 'center';
      g.fillText(tampon.t, 0, s * 0.24);
      g.restore();
    }
    return {cv, h};
  }

  /* ---------- l'écran ---------- */
  const PAGE = () =>
    '<div class="ti" id="ti"><i class="ti-lueur g"></i><i class="ti-lueur d"></i><div class="ti-scene" id="ti-scene"></div><b class="ti-cote g" aria-hidden="true"></b><b class="ti-cote d" aria-hidden="true"></b>' +
    '<div class="ti-imp"><i class="ti-led"></i><p id="ti-n"></p><i class="ti-av"><i id="ti-av"></i></i></div>' +
    '<div class="ti-bas" id="ti-bas"><p class="ti-q" id="ti-q" role="status"></p><p class="ti-s" id="ti-s"></p><div class="ti-bts" id="ti-bts"></div><div class="ti-fil"><button type="button" data-act="ti-defaire" id="ti-defaire" hidden>Annuler la dernière</button><p id="ti-appris"></p></div></div>' +
    '<div class="ti-choix" id="ti-choix" hidden></div><div class="ti-fin" id="ti-fin" hidden></div></div>';
  const fente = () => {
    const a = document.querySelector('.ti-imp'),
      z = $('ti-scene');
    return a && z ? a.getBoundingClientRect().bottom - z.getBoundingClientRect().top - 11 : 60;
  };
  function boucle(t) {
    S.raf = 0;
    if (!S.pap || S.ferme) return;
    const ms = S.t ? t - S.t : 16;
    S.t = t;
    if (ms > 34 && ms < 200 && S.pap.etat() !== 'vide') {
      S.lent = (S.lent || 0) + 1;
      if (S.lent === 30) S.pap.alleger();
    }
    if (S.pap.pas(ms)) S.raf = NEO.raf(boucle);
    else S.t = 0;
  }
  const reveiller = () => {
    if (!S.raf && S.pap && !S.ferme) {
      S.t = 0;
      S.raf = NEO.raf(boucle);
    }
  };
  function ouvrir(k) {
    if (!NEO.M) return;
    S.k = k && PAQUETS[k] ? k : sansNom().length ? 'nom' : 'doute';
    const charge = window.PAPIER ? Promise.resolve() : NEO.besoin('neo/papier.js');
    charge.then(
      () =>
        NEO.feuille({
          id: 'tri',
          titre: 'Trier tes tickets',
          entete: '<h2 class="u-sr">Trier tes tickets</h2>',
          plein: true,
          classe: 'n-tri',
          html: PAGE(),
          apres: monter,
          fermee: fermer
        }),
      () => B().toast("Pas de réseau : le tri n'a pas pu s'ouvrir. Réessaie dans un instant.")
    );
  }
  function monter() {
    S.ferme = false;
    S.faits = S.faits.filter((f) => !f.parti);
    S.lent = 0;
    S.pap = window.PAPIER.creer($('ti-scene'), {
      fente,
      dechire: tamponner,
      imprime: () => $('ti').classList.remove('imprime'),
      parti: () => {
        const f = S.apres;
        S.apres = null;
        if (f) f();
      }
    });
    const z = $('ti-scene');
    let v = [];
    const ou = (ev) => {
      const r = z.getBoundingClientRect();
      return [ev.clientX - r.left, ev.clientY - r.top];
    };
    z.addEventListener('pointerdown', (ev) => {
      if (S.fige) return;
      const p = ou(ev);
      if (!S.pap.prendre(p[0], p[1])) return;
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (x) {}
      v = [[ev.timeStamp, p[0], p[1]]];
      z.classList.add('tenu');
      reveiller();
    });
    z.addEventListener('pointermove', (ev) => {
      if (!v.length) return;
      const p = ou(ev),
        dx = S.pap.tirer(p[0], p[1]);
      v.push([ev.timeStamp, p[0], p[1]]);
      if (v.length > 6) v.shift();
      lueur(dx);
      reveiller();
    });
    const lache = () => {
      if (!v.length) return;
      const a = v[0],
        q = v[v.length - 1],
        dt = Math.max(8, q[0] - a[0]) / 1000,
        s = S.pap.lacher((q[1] - a[1]) / dt, (q[2] - a[2]) / dt);
      v = [];
      z.classList.remove('tenu');
      lueur(0);
      reveiller();
      if (s != null) repondre(s > 0 ? 'oui' : s < 0 ? 'non' : 'rien', true);
    };
    z.addEventListener('pointerup', lache);
    z.addEventListener('pointercancel', lache);
    addEventListener('resize', redim);
    document.addEventListener('keydown', touches, true);
    $('ti-n').textContent = 'Je relis tes ' + B().dec(NEO.M.ops.length, 0) + ' opérations';
    $('ti').classList.add('chauffe');
    preparer(
      () => {
        if (S.ferme) return;
        $('ti').classList.remove('chauffe');
        distribuer();
      },
      (a) => {
        const w = $('ti-av');
        if (w) w.style.width = (a * 100).toFixed(0) + '%';
      }
    );
  }
  function distribuer() {
    S.L = S.k === 'nom' ? sansNom() : S.k === 'doute' ? S.doutes.slice() : aRefaire();
    S.i = 0;
    S.total = S.L.length;
    const K = PAQUETS[S.k];
    document.querySelector('.ti-cote.g').textContent = K.non;
    document.querySelector('.ti-cote.d').textContent = K.oui;
    $('ti').dataset.k = S.k;
    $('ti-appris').textContent = '';
    $('ti-fin').hidden = true;
    $('ti').classList.remove('fini');
    suivant();
  }
  const titre = (k) => PAQUETS[k].nom + (/\?$/.test(PAQUETS[k].nom) ? ' ' : ' : ');
  const lueur = (dx) => {
    const z = $('ti');
    if (!z) return;
    const k = Math.min(1, Math.abs(dx) / 130);
    z.style.setProperty('--g', dx < 0 ? k.toFixed(2) : 0);
    z.style.setProperty('--d', dx > 0 ? k.toFixed(2) : 0);
  };
  function dimensions() {
    // largeur, hauteur la plus grande possible, et agrandissement sur grand écran
    const s = $('ti-scene'),
      l = Math.round(Math.min(306, Math.max(236, s.clientWidth * 0.74))),
      libre = s.clientHeight - fente() - 26,
      z = s.clientWidth > 760 && libre > 470 ? Math.min(1.25, libre / 440) : 1;
    return [l, Math.max(210, libre / z), z];
  }
  function montrer(vite) {
    const t = S.L[S.i],
      d = dimensions();
    if (S.k !== 'refaire') t.r = S.k === 'nom' ? S.T.lire(t.x.o) : t.r;
    const r = ticket(t, d[0], d[1], null, d[2]);
    t.dim = d;
    $('ti').classList.add('imprime');
    S.pap.imprimer(r.cv, d[0] * d[2], r.h * d[2], vite);
    reveiller();
    const K = PAQUETS[S.k],
      q = t.r ? '<b>' + e(t.r.cat) + '</b>' : '';
    $('ti-q').innerHTML =
      S.k === 'refaire'
        ? 'Tu le referais\u00a0?'
        : S.k === 'doute'
          ? 'Plutôt ' + q + ' ?'
          : t.r.p < 0.3
            ? 'Peut-être ' + q + ' ?'
            : "C'était " + q + ' ?';
    $('ti-s').innerHTML =
      S.k === 'refaire'
        ? "Aucun jugement : c'est pour toi."
        : (S.k === 'doute' ? "Je l'ai rangé en " + e(t.x.cat) + '. ' : '') + foi(t.r.p);
    $('ti-bts').innerHTML =
      '<button type="button" class="non" data-act="ti-non"><span><kbd aria-hidden="true">←</kbd>' +
      K.non +
      '</span></button><button type="button" class="rien" data-act="ti-rien"><span><kbd aria-hidden="true">↓</kbd>' +
      K.rien +
      '</span></button><button type="button" class="oui" data-act="ti-oui"><span>' +
      K.oui +
      '<kbd aria-hidden="true">→</kbd></span></button>';
    $('ti-n').textContent = titre(S.k) + (S.i + 1) + ' sur ' + S.L.length;
    $('ti-av').style.width = ((S.i / S.L.length) * 100).toFixed(1) + '%';
    $('ti-defaire').hidden = !S.faits.length;
    S.fige = false;
  }
  function suivant() {
    $('ti-choix').hidden = true;
    $('ti').classList.remove('choisit');
    if (S.i >= S.L.length) {
      finir();
      return;
    }
    montrer();
  }
  function redim() {
    clearTimeout(S.tr);
    S.tr = setTimeout(() => {
      if (S.ferme || S.fige || !S.pap || S.pap.etat() !== 'pend') return;
      montrer(true);
    }, 160);
  }
  const tamponner = (s) => {
    const t = S.L[S.i];
    if (!t || !S.pap || !S.pap.vrai) return; // répondu avant que le ticket soit dessiné
    const oui = s > 0;
    S.pap.encrer(
      ticket(
        t,
        t.dim[0],
        t.dim[1],
        {t: oui ? (S.k === 'refaire' ? 'OUI' : String(t.r.cat).toUpperCase()) : 'NON', col: oui ? '#0c7f6d' : '#c8321c'},
        t.dim[2]
      ).cv
    );
  };

  /* ---------- répondre ---------- */
  function repondre(quoi, geste) {
    if (S.fige || !S.L[S.i] || !S.pap) return;
    S.fige = true;
    const t = S.L[S.i],
      sens = quoi === 'oui' ? 1 : quoi === 'non' ? -1 : 0;
    const puis = (f) => {
      if (S.pap.etat() === 'vide') f();
      else S.apres = f;
    };
    if (!geste) {
      if (sens) tamponner(sens);
      const p = S.pap;
      setTimeout(
        () => {
          p.jeter(sens);
          reveiller();
        },
        sens && p.vrai && !NEO.reduit ? 170 : 0
      );
    }
    if (S.k === 'refaire') {
      noter(t, {avis: sens});
      puis(() => {
        S.i++;
        suivant();
      });
      return;
    }
    if (quoi === 'oui') {
      noter(t, {cat: t.r.cat});
      puis(() => {
        S.i++;
        suivant();
      });
      return;
    }
    if (S.k === 'doute' && quoi === 'non') {
      noter(t, {vu: true});
      puis(() => {
        S.i++;
        suivant();
      });
      return;
    }
    if (S.k === 'nom' && quoi === 'rien') {
      noter(t, {oubli: true});
      puis(() => {
        S.i++;
        suivant();
      });
      return;
    }
    puis(() => choisir(t));
  }
  function choisir(t) {
    const c = $('ti-choix'),
      b = B();
    $('ti').classList.add('choisit');
    c.hidden = false;
    c.scrollTop = 0;
    c.innerHTML =
      '<h3>C\'était quoi, alors ?</h3><p class="n-note">' +
      e(NEO.typo(t.x.o.libelle)) +
      ', ' +
      P(-b.sum(t.L, (q) => q.v)) +
      ', le ' +
      b.fj(t.x.date) +
      ' ' +
      t.x.date.slice(0, 4) +
      '</p><button type="button" class="d-bt ti-passe" data-act="ti-passer">Passer ce ticket</button>' +
      NEO.postes(
        (t.r.liste || []).filter((x) => x.cat !== t.r.cat && x.cat !== t.x.cat),
        null
      );
    S.choix = (cat) => {
      noter(t, {cat});
      S.i++;
      suivant();
    };
  }
  NEO.ACTES['ti-passer'] = () => {
    S.i++;
    suivant();
  };
  function noter(t, o) {
    const f = {k: S.k, t, i: S.i, L: t.L, av: t.x.cat, cat: o.cat || null, avis: o.avis, vu: o.vu, oubli: o.oubli},
      jour = NEO.M.today;
    const reste = S.L.slice(S.i + 1).filter((q) => q.r || S.k === 'nom'),
      sur = () =>
        reste.map((q) => {
          const r = S.T.lire(q.x.o);
          return r.p >= 0.9 && r.cat;
        }),
      avant = o.cat && S.k === 'nom' ? sur() : null;
    t.L.forEach((x) => {
      const c = cleOp(x);
      if (o.cat) {
        if (!x.o.reconnue) S.T.changer(x.o, o.cat);
        if (S.k === 'doute') retenir('vus', c, jour);
      }
      if (o.vu) retenir('vus', c, jour);
      if (o.oubli) retenir('oublies', c, jour);
      if (o.avis != null) retenir('avis', c, [o.avis, -x.v, x.cat, x.date]);
    });
    S.faits.push(f);
    attendre();
    $('ti-defaire').hidden = false;
    if (avant) {
      const n = sur().filter((c, i) => c && !avant[i]).length;
      $('ti-appris').textContent = n ? "Ta réponse m'en fait reconnaître " + (n > 1 ? n + ' autres' : 'un autre') + '.' : 'Retenu.';
    } else
      $('ti-appris').textContent = o.oubli
        ? 'Je ne te le demanderai plus.'
        : o.vu
          ? 'Je le laisse où il est.'
          : o.cat
            ? 'Corrigé.'
            : 'Retenu.';
  }
  function defaire() {
    const f = S.faits.pop();
    if (!f || S.ferme) return;
    $('ti-choix').hidden = true;
    $('ti-fin').hidden = true;
    $('ti').classList.remove('choisit', 'fini');
    S.apres = null;
    f.L.forEach((x) => {
      const c = cleOp(x);
      if (f.cat && !x.o.reconnue) {
        if (f.av === IN) S.T.oublier(x.o);
        else S.T.changer(x.o, f.av);
      }
      if (f.vu || (f.cat && f.k === 'doute')) retenir('vus', c, null);
      if (f.oubli) retenir('oublies', c, null);
      if (f.avis != null) retenir('avis', c, null);
    });
    attendre();
    if (f.k !== S.k) {
      S.k = f.k;
      distribuer();
      $('ti-appris').textContent = 'Réponse annulée.';
      return;
    }
    const i = S.L.indexOf(f.t);
    S.i = i >= 0 ? i : f.i;
    montrer();
    $('ti-appris').textContent = 'Réponse annulée.';
  }
  // tes réponses sont gardées sur l'appareil à chaque ticket, et partent ensemble à la fin
  const envoisDe = (F) => {
    const R = [];
    F.forEach((f) => {
      if (f.cat && !f.parti)
        f.L.forEach((x) =>
          R.push({
            type: 'categorie',
            data: {
              id: x.id || undefined,
              mois: x.id ? undefined : x.o.mois,
              libelle: x.o.libelle,
              date: x.date,
              montant: x.v,
              ancienne: f.av,
              categorie: f.cat,
              precision: ''
            }
          })
        );
    });
    return R;
  };
  const attendre = () => NEO.ls('tri-attente', envoisDe(S.faits));
  function envoyer() {
    const R = NEO.ls('tri-attente') || [];
    NEO.ls('tri-attente', []);
    S.faits.forEach((f) => {
      f.parti = true;
    });
    if (!R.length) return Promise.resolve(null);
    return B().envoyerLot(R);
  }
  function touches(ev) {
    if (S.ferme || ev.metaKey || ev.ctrlKey || ev.altKey || !$('ti')) return;
    const k = ev.key,
      fini = !$('ti-fin').hidden,
      choix = !$('ti-choix').hidden;
    let fait = true;
    if (k === 'Backspace' || k === 'u') {
      if (S.faits.length) defaire();
    } else if (fini || choix || S.fige) fait = false;
    else if (k === 'ArrowRight') repondre('oui');
    else if (k === 'ArrowLeft') repondre('non');
    else if (k === 'ArrowDown') repondre('rien');
    else fait = false;
    if (fait) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }
  function fermer() {
    S.ferme = true;
    removeEventListener('resize', redim);
    document.removeEventListener('keydown', touches, true);
    if (S.raf) NEO.caf(S.raf);
    S.raf = 0;
    if (S.pap) S.pap.detruire();
    S.pap = null;
    if (S.faits.length) S.sig = '';
    const n = envoisDe(S.faits).length;
    envoyer().then((r) => {
      if (r && n) B().toast(B().bilanEnvoi(r, n > 1 ? n + ' opérations rangées.' : 'Opération rangée.'));
    });
    NEO.salir(null, 'tri');
  }

  /* ---------- la fin d'un paquet : ce que ça change ---------- */
  // ma note de lecteur : chaque opération de ton histoire devinée avec celles d'avant seulement, mois par mois
  function courbe() {
    const R = S.note,
      m = Object.keys(R.parMois).sort();
    if (m.length < 6) return '';
    const moy = (L) => {
      let a = 0,
        n = 0;
      L.forEach((k) => {
        a += R.parMois[k].ok;
        n += R.parMois[k].n;
      });
      return Math.round((a / n) * 100);
    };
    const L = m.map((k) => {
      const x = R.parMois[k];
      return {m: k, v: (x.ok / x.n) * 100, dit: x.ok + ' justes sur ' + x.n, on: k === m[m.length - 1]};
    });
    return (
      '<h3>J\'apprends de toi</h3><p class="n-note">Je rejoue toute ton histoire en devinant chaque paiement avec ceux d\'avant seulement. Sur tes 6 premiers mois, je tombais juste ' +
      moy(m.slice(0, 6)) +
      ' fois sur 100. Sur les 6 derniers, ' +
      moy(m.slice(-6)) +
      '.</p>' +
      NEO.graphe({t: 'mois', L})
    );
  }
  function regrets() {
    const A = Object.values(mem().avis),
      b = B(),
      G = {};
    if (!A.length) return '';
    A.forEach((a) => {
      const g = (G[a[2]] = G[a[2]] || {n: 0, non: 0, v: 0});
      g.n++;
      if (a[0] < 0) {
        g.non++;
        g.v += a[1];
      }
    });
    const non = A.filter((a) => a[0] < 0),
      tot = b.sum(non, (a) => a[1]);
    if (A.length < 10)
      return '<p class="ti-res">' + b.plural(A.length, 'réponse') + '. À partir de 10, je te montre ce qui en ressort.</p>';
    const L = Object.keys(G)
      .filter((c) => G[c].n >= 3)
      .sort((x, y) => G[y].non / G[y].n - G[x].non / G[x].n);
    return (
      '<p class="ti-res">Sur ' +
      A.length +
      " achats, tu n'en referais pas " +
      non.length +
      ', soit ' +
      P(tot) +
      '.</p>' +
      L.map((c) => {
        const g = G[c];
        return (
          '<div class="ti-bar"><span>' +
          e(c) +
          '</span><i><i style="width:' +
          ((g.non / g.n) * 100).toFixed(0) +
          '%"></i></i><b>' +
          g.non +
          ' sur ' +
          g.n +
          '</b></div>'
        );
      }).join('')
    );
  }
  function finir() {
    const F = S.faits.filter((f) => f.cat && f.k === S.k),
      b = B(),
      n = b.sum(F, (f) => f.L.length),
      v = b.sum(F, (f) => -b.sum(f.L, (x) => x.v)),
      G = {};
    F.forEach((f) => {
      G[f.cat] = (G[f.cat] || 0) - b.sum(f.L, (x) => x.v);
    });
    const C = combien();
    if (S.k === 'nom') C.nom = 0;
    if (S.k === 'doute' || C.doute == null) C.doute = S.k === 'doute' ? 0 : (S.doutes || []).length;
    if (S.k === 'refaire') C.refaire = 0;
    const vide = !S.total;
    $('ti').classList.add('fini');
    $('ti-av').style.width = '100%';
    $('ti-n').textContent = titre(S.k) + 'fini';
    $('ti').classList.remove('imprime');
    $('ti-fin').innerHTML =
      '<div class="ti-f"><h3 class="ti-gros">' +
      (vide
        ? 'Rien à trier ici'
        : S.k === 'refaire'
          ? "Merci, c'est noté"
          : n
            ? b.plural(n, 'paiement') + (n > 1 ? ' rangés' : ' rangé')
            : 'Tout est passé en revue') +
      '</h3>' +
      (n
        ? '<p class="ti-res">' +
          P(v) +
          ' ' +
          (S.k === 'nom' ? 'ont retrouvé leur nom.' : 'changent de poste.') +
          '</p>' +
          Object.keys(G)
            .sort((x, y) => Math.abs(G[y]) - Math.abs(G[x]))
            .slice(0, 5)
            .map((c) => NEO.ligne(e(c), P(G[c]), {puce: window.HORIZON.TEINTE[(b.groupOf(c) || {}).nom]}))
            .join('')
        : '') +
      (S.k === 'refaire' ? regrets() : S.note ? courbe() : '') +
      '<div class="ti-suite">' +
      ['nom', 'doute', 'refaire']
        .filter((k) => k !== S.k && C[k])
        .map(
          (k) => '<button type="button" class="d-bt" data-act="ti-paquet" data-k="' + k + '">' + PAQUETS[k].nom + ' (' + C[k] + ')</button>'
        )
        .join('') +
      '<button type="button" class="d-bt fort" data-act="fermer">C\'est fini</button></div>' +
      (S.faits.some((f) => !f.parti)
        ? '<button type="button" class="n-lien" data-act="ti-defaire">Annuler la dernière réponse</button>'
        : '') +
      '</div>';
    $('ti-fin').hidden = false;
    $('ti-fin').scrollTop = 0;
  }

  /* ---------- les gestes ---------- */
  Object.assign(NEO.ACTES, {
    tri: (b) => {
      const k = b.dataset.k;
      NEO.fermer(() => ouvrir(k));
    },
    'ti-oui': () => repondre('oui'),
    'ti-non': () => repondre('non'),
    'ti-rien': () => repondre('rien'),
    'ti-defaire': defaire,
    'ti-paquet': (b) => {
      S.k = b.dataset.k;
      distribuer();
    }
  });
  const avantPoste = NEO.ACTES['poste-ok']; // dans le tri, le poste choisi range le ticket
  NEO.ACTES['poste-ok'] = (b, ev) => {
    if (!S.ferme && $('ti-choix') && $('ti-choix').contains(b)) {
      const f = S.choix;
      S.choix = null;
      if (f) f(b.dataset.c);
      return;
    }
    avantPoste(b, ev);
  };

  /* ---------- les trois piles, dans Explorer ---------- */
  function pile(k, n) {
    const c = Math.min(7, Math.max(1, Math.ceil((n || 0) / 2.5)));
    let h = '';
    for (let i = 0; i < (n ? c : 1); i++) h += '<i style="--i:' + i + ';--r:' + (((i * 37 + k.length * 13) % 9) - 4) + 'deg"></i>';
    return (
      '<button type="button" class="ti-pile' +
      (n === 0 ? ' vide' : '') +
      '" data-act="tri" data-k="' +
      k +
      '"' +
      (n === 0 ? ' disabled' : '') +
      '><span class="ti-pap">' +
      h +
      (n == null ? '<b class="att">…' : '<b>' + n) +
      '</b></span><span class="ti-pn">' +
      PAQUETS[k].nom +
      '</span><small>' +
      (n === 0 ? 'Tout est vu.' : n == null ? 'Je relis tes ' + B().plural(NEO.M.ops.length, 'opération') + '…' : PAQUETS[k].phrase) +
      '</small></button>'
    );
  }
  NEO.module('explorer', {
    id: 'tri',
    ordre: 6,
    cadran: {
      nom: 'Trier tes tickets',
      signe: '<path d="M6 3.500h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9.500 8.500h5M9.500 12.500h5"/>',
      lire: () => {
        // toute l'histoire est là : les récents sont ceux que comptent « Fiabilité » et « À vérifier avec toi »
        const L = sansNom(),
          n = L.length,
          Q = new Set(B().sansReponse(NEO.M)),
          r = L.filter((g) => g.L.some((x) => Q.has(x.o))).length;
        return [
          String(n),
          n > 1
            ? 'tickets sans nom, ' + (r && r < n ? 'dont ' + B().plural(r, 'récent') : 'à reconnaître')
            : n
              ? 'ticket sans nom, à reconnaître'
              : 'ticket sans nom'
        ];
      }
    },
    rendre: () => {
      const C = combien();
      return NEO.bloc(
        'Trier tes tickets',
        "Lance le ticket à droite pour oui, à gauche pour non. J'apprends à chaque réponse.",
        '<div class="ti-piles">' + ['nom', 'doute', 'refaire'].map((k) => pile(k, C[k])).join('') + '</div>'
      );
    },
    apres: () => {
      if (S.sig !== signature() && !S.prep && S.ferme) {
        S.prep = setTimeout(() => {
          S.prep = 0;
          if (S.ferme) preparer(() => NEO.salir('explorer', 'tri'), null, true);
        }, 900);
      }
    }
  });
  NEO.tri = {ouvrir, sansNom, aRefaire, preparer, dire, ticket, combien, repondre, defaire, etat: S};
  // une session coupée en route : tes réponses gardées sur l'appareil partent à l'ouverture suivante
  let repris = false;
  NEO.apres.push(() => {
    if (repris || !S.ferme) return;
    repris = true;
    const n = (NEO.ls('tri-attente') || []).length;
    if (n)
      setTimeout(() => {
        if (S.ferme)
          envoyer().then((r) => {
            if (r) B().toast(B().bilanEnvoi(r, 'Tes ' + n + ' rangements de la dernière fois sont comptés.'));
          });
      }, 1500);
  });
})();
