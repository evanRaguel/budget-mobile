'use strict';
/* Demande-moi tout : tu écris comme tu parles, la réponse arrive à chaque lettre, avec tes vrais chiffres et sans réseau.
   Chaque réponse se creuse : le graphique, les opérations et ce que j'ai compris (mesure, poste, période) se touchent.
   Ce que le cerveau de la page ne comprend pas part à ton agent, si tu le demandes. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    e = (s) => B().esc(s),
    $ = (id) => document.getElementById(id);
  const IC = {
    chev: '<path d="M7 10l5 5 5-5"/>',
    g: '<path d="M14 6l-6 6 6 6"/>',
    d: '<path d="M10 6l6 6-6 6"/>',
    x: NEO.IC.croix,
    histo: '<path d="M4 12a8 8 0 108-8 8 8 0 00-6 2.700L4 9M4 4v5h5M12 8v4.500l3 1.800"/>',
    envoi: '<path d="M4 12l16-8-5 16-3.500-6.500z"/>'
  };
  let R = null,
    lit = 0, // 1 : ta question attend que l'appareil ait fini d'apprendre à lire ; 2 : c'est fait
    dite = '', // celle qui attend
    avant = null,
    pile = [],
    nb = 6,
    dernQ = '',
    ouvert = false,
    modif = null,
    tactile = false;
  const champ = () => $('d-q'),
    zone = () => $('d-zone');

  /* ---------- ouvrir ---------- */
  // o, quand la page vient d'être relancée : {brut: la question n'était pas finie, avant: celle d'avant, dit: ses mots, empilee}
  NEO.demander = (q, cadre, o) => {
    o = o || {};
    R = null;
    avant = o.avant || null;
    pile = [];
    nb = 6;
    modif = null;
    ouvert = true;
    tactile = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    NEO.feuille({
      titre: 'Demande-moi tout',
      large: true,
      classe: 'n-dem',
      empilee: o.empilee,
      entete:
        '<form class="d-barre" id="d-form" role="search">' +
        NEO.svg(NEO.IC.demander, 24) +
        '<input id="d-q" type="text" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="200" aria-label="Ta question" placeholder="Pose ta question"><button type="button" class="d-vider" id="d-vider" aria-label="Effacer" hidden>' +
        NEO.svg(IC.x, 18) +
        '</button></form>',
      html: '<div id="d-zone"></div>',
      fermee: () => {
        ouvert = false;
        document.documentElement.classList.remove('d-ouvert');
        clearTimeout(merT);
        if (merAv) {
          window.HORIZON.aller(merAv.c, merAv.w);
          merAv = null;
        }
      },
      apres: (z, retour) => {
        ouvert = true;
        document.documentElement.classList.add('d-ouvert');
        const c = champ();
        c.addEventListener('input', taper);
        c.addEventListener('keydown', fleches);
        $('d-form').addEventListener('submit', (ev) => {
          ev.preventDefault();
          poser();
        });
        $('d-vider').onclick = () => {
          c.value = '';
          taper();
          c.focus();
        };
        zone().addEventListener(
          'pointerdown',
          (ev) => {
            if (tactile && ev.target.closest('button,.g-plan')) c.blur();
          },
          {passive: true}
        );
        z.addEventListener(
          'touchmove',
          () => {
            if (document.activeElement === c) c.blur();
          },
          {passive: true}
        ); // faire défiler range le clavier
        if (retour) {
          if (R) montrer(R);
          else accueil();
        } else if (cadre) {
          sur(cadre);
          if (R && o.dit) R.dit = o.dit;
        } else if (q) {
          c.value = q;
          taper();
          if (o.brut) c.focus();
          else poser();
        } else {
          accueil();
          c.focus();
        }
      }
    });
  };
  // ce qui est écrit, et la réponse à l'écran : de quoi la rouvrir si la page est relancée
  NEO.demander.etat = () => (ouvert && champ() ? {v: champ().value, avant, cadre: R && R.cadre, dit: R && R.dit} : null);
  // un graphique touché n'importe où dans la page continue ici
  NEO.surCadre = (c, G) => {
    if (ouvert) sur(c, G);
    else NEO.demander(null, c);
  };

  /* ---------- répondre ---------- */
  let Z = [],
    finT = 0;
  // tu as fini d'écrire : la réponse se complète toute seule en dessous (épingle, opérations, avis), sans bouger ce que tu lis déjà
  const BAS = '.d-boutons,.d-suites,.d-source,.n-lien,.co-hesite';
  function finir(r, q) {
    const a = ouvert && R === r && zone().querySelector('#d-vue > .d-carte');
    if (!a || !champ() || champ().value.trim() !== q.trim()) return;
    r.dit = q.trim();
    const t = document.createElement('div');
    t.innerHTML = article(r, {bas: true});
    const n = t.firstChild,
      debut = (z) => [].findIndex.call(z.children, (x) => x.matches(BAS)),
      i = debut(a),
      k = debut(n);
    if (i < 0 || k < 0) return;
    [].slice.call(a.children, i).forEach((x) => x.remove());
    [].slice.call(n.children, k).forEach((x) => a.appendChild(x));
  }
  function taper() {
    const q = champ().value;
    champ().removeAttribute('aria-activedescendant');
    Z = q.trim() && NEO.palette ? NEO.palette.chercher(q, tactile ? 3 : 6) : [];
    $('d-vider').hidden = !q;
    modif = null;
    if (!q.trim()) {
      if (avant && R) montrer(R);
      else {
        R = null;
        accueil();
      }
      return;
    }
    let r = C.demander(q, avant, {enCours: true});
    const L = completer(q);
    if (r && Z.length && !r.ops.length && (r.cadre.mots || []).length) r = null;
    if (r && r.cadre.m === 'noter' && NEO.phrase && NEO.phrase.possible(q)) {
      // le ticket dit déjà tout
      R = null;
      zone().innerHTML = '';
      aNoter(q);
      return;
    }
    if (r) {
      dernQ = q.trim();
      nb = 6;
      R = r;
      montrer(r, {vif: true, L, q});
      clearTimeout(finT);
      finT = setTimeout(() => finir(r, q), 700);
    } else {
      R = null;
      const lieux = Z.length ? NEO.palette.lignes(Z, q) : '';
      zone().innerHTML =
        lieux +
        (L.length && !(Z.length && !/\s/.test(q.trim())) ? completions(L) : '') +
        (lieux || L.length
          ? '<div id="d-vue">' + (Z.length ? NEO.palette.apercu(Z[0]) : '') + '</div>'
          : '<p class="n-note d-attente">Continue : un poste, un magasin, une ville, une date…</p>');
    }
    aNoter(q);
  }
  // « 12,50 tabac hier » n'est pas une question : le ticket s'imprime au-dessus de la réponse, prêt à être noté
  function aNoter(q) {
    if (!NEO.phrase || !NEO.phrase.possible(q)) return null;
    const z = zone(),
      d = document.createElement('div');
    d.className = 'd-ticket';
    if (!R) z.innerHTML = '';
    z.insertBefore(d, z.firstChild);
    NEO.phrase.monter(d, {
      sansChamp: true,
      court: true,
      texte: q,
      note: () => {
        champ().value = '';
        $('d-vider').hidden = true;
        [].slice.call(z.children).forEach((x) => {
          if (x !== d) x.remove();
        });
        R = null;
      }
    });
    return d;
  }
  // ↑ et ↓ parcourent les endroits ; la réponse en dessous montre celui qui est visé
  function fleches(ev) {
    const Pa = NEO.palette,
      d = {ArrowDown: 1, ArrowUp: -1}[ev.key];
    if (!Pa || !d || !Pa.liste().length || !$('pl-liste')) return;
    ev.preventDefault();
    const L0 = Pa.liste(),
      k = L0.indexOf(Pa.choix()),
      x = Pa.viser(k < 0 ? (d > 0 ? 0 : -1) : k + d),
      v = $('d-vue');
    if (!x || !v) return;
    const r = x.q ? C.demander(x.q, null, {neuf: true}) : null;
    if (r && r.cadre) {
      R = r;
      nb = 6;
      modif = null;
      v.innerHTML = article(r, {vif: true});
    } else v.innerHTML = Pa.apercu(x);
  }
  // un appareil lent : il a répondu avec ses seules règles. L'apprentissage fini, il relit la question encore à l'écran et se corrige
  function seRelire(q, d0, c) {
    NEO.sens.attendre(9e4).then((bon) => {
      const v = champ() === c ? c.value.trim() : null;
      if (!bon || v === null || (v && v !== q) || dernQ !== q) return;
      const r = C.demander(q, d0),
        la = R && R.dit === q ? R : null;
      if (!r || r.ecran || (la && la.m === r.m && la.phrase === r.phrase)) return;
      r.dit = q;
      avant = r.cadre;
      R = r;
      nb = 6;
      c.value = '';
      montrer(r, {pose: true});
      haut();
    });
  }
  function poser() {
    const vise = NEO.palette && $('pl-liste') && NEO.palette.choix();
    if (vise) {
      NEO.palette.partir(vise);
      return;
    }
    const c = champ(),
      q = c.value.trim();
    if (!q) return;
    // les premières secondes, l'appareil apprend encore à lire : il finit, puis il répond
    if (lit === 1 || (!lit && NEO.sens && NEO.sens.attendre && !NEO.sens.appris() && !NEO.sens.tenue(q, avant))) {
      const seule = lit !== 1,
        d0 = avant;
      lit = 1;
      dite = q;
      zone().innerHTML = '<p class="n-note" role="status">Je te lis…</p>';
      if (seule)
        NEO.sens.attendre(6000, q, avant).then(() => {
          lit = dite === q ? 2 : 0; // une autre question, écrite entre-temps : à elle d'attendre son tour
          if (champ() === c && c.value.trim() === dite) poser();
          if (lit === 2) lit = 0;
          if (!NEO.sens.appris() && !NEO.sens.tenue(dite, d0)) seRelire(dite, d0, c);
        });
      return;
    }
    if (NEO.phrase && NEO.phrase.possible(q)) {
      const d = zone().querySelector('.d-ticket') || aNoter(q),
        bt = d && d.querySelector('[data-act="ph-noter"]');
      if (bt) {
        bt.focus();
        bt.scrollIntoView({block: 'center'});
      }
      return;
    }
    const nomme = Z[0] && Z[0].note >= 88 && /^(geste|ecran|source|epoque)$/.test(Z[0].k) ? Z[0] : null,
      r = nomme ? null : C.demander(q, avant),
      perdu = r && !r.ops.length && (r.cadre.mots || []).length;
    if (nomme || ((!r || perdu) && Z.length && (perdu || Z[0].note >= 60))) {
      NEO.palette.partir(Z[0]);
      return;
    }
    if (!r) {
      inconnu(q);
      if (tactile) c.blur();
      return;
    }
    noter(q);
    dernQ = q;
    r.dit = q;
    if (r.ecran) {
      ouvrirEcran(r.ecran);
      return;
    }
    if (R && pile.length > 30) pile.shift();
    avant = r.cadre;
    R = r;
    nb = 6;
    c.value = '';
    $('d-vider').hidden = true;
    c.placeholder = 'Et ensuite ? « et en ' + B().MOISL[(+NEO.M.cur.slice(5) + 9) % 12] + ' ? »';
    if (tactile) c.blur();
    montrer(r, {pose: true});
    haut();
  }
  // suite, morceau changé, barre touchée : on repart d'un cadre déjà compris
  function sur(c, G) {
    const r = C.repondre(c);
    if (!r) return;
    if (r.ecran) {
      ouvrirEcran(r.ecran);
      return;
    }
    if (R) pile.push(R);
    if (pile.length > 30) pile.shift();
    const p = c.per && c.per[0];
    if (G && G.t === 'mois' && r.graph && r.graph.t === 'mois' && p && p.un && G.L.some((x) => x.m === p.a.slice(0, 7)))
      r.graph = Object.assign({}, G, {ref: r.graph.ref, L: G.L.map((x) => Object.assign({}, x, {on: x.m === p.a.slice(0, 7)}))}); // la même fenêtre de mois reste sous le doigt
    R = r;
    avant = r.cadre;
    nb = 6;
    modif = null;
    champ().value = '';
    $('d-vider').hidden = true;
    montrer(r, {pose: !G});
    haut();
  }
  NEO.ouvrirEcran = ouvrirEcran;
  const haut = () => {
    const z = zone().parentNode;
    if (z.scrollTop > 40) z.scrollTo({top: 0, behavior: NEO.reduit ? 'auto' : 'smooth'});
  };
  function ouvrirEcran(x) {
    if (x[1] === 'gagner') {
      NEO.gains.aller(x[2]);
      return;
    }
    if (x[1] === 'acte') {
      NEO.fermer(() => NEO.ACTES[x[2]]({dataset: x[3] || {}}));
      return;
    }
    NEO.fermer(() => (x[1] === 'espace' ? NEO.aller(x[2]) : NEO.dossier(x[2], x[3])));
  }

  /* ---------- la réponse à l'écran ---------- */
  function montrer(r, o) {
    o = o || {};
    const lieux = o.vif && Z.length ? NEO.palette.lignes(Z, o.q) : '',
      un = o.q && !/\s/.test(o.q.trim());
    zone().innerHTML =
      lieux + (o.L && o.L.length && !(lieux && un) ? completions(o.L) : '') + '<div id="d-vue">' + article(r, o) + '</div>';
    surMer(r);
  }
  function article(r, o) {
    const c = r.cadre,
      T = NEO.T,
      b = B(),
      per = c.per && c.per[0];
    let h = '<article class="d-carte' + (o.pose ? ' d-pose' : '') + (r.verdict ? ' v-' + r.verdict : '') + '">';
    if (pile.length && !o.vif && !o.bas)
      h +=
        '<button type="button" class="d-retour" data-act="d-retour">' +
        NEO.svg(IC.g, 18) +
        '<span>' +
        e(pile[pile.length - 1].nom) +
        '</span></button>';
    h +=
      '<div class="d-compris" aria-label="Ce que j\'ai compris">' +
      r.compris
        .map((x, k) => {
          if (figee(c, x)) return '<span class="d-puce fixe">' + e(x.nom) + '</span>';
          const pas = x.r === 'p' && x.k === 0 && pasPossible(per),
            bt =
              '<button type="button" class="d-puce' +
              (modif === k ? ' on' : '') +
              '" data-act="d-modif" data-k="' +
              k +
              '" aria-expanded="' +
              (modif === k) +
              '">' +
              e(x.nom) +
              NEO.svg(IC.chev, 15) +
              '</button>';
          return pas
            ? '<span class="d-pas"><button type="button" data-act="d-pas" data-d="-1" aria-label="Période d\'avant"' +
                (decaler(per, -1) ? '' : ' disabled') +
                '>' +
                NEO.svg(IC.g, 18) +
                '</button>' +
                bt +
                '<button type="button" data-act="d-pas" data-d="1" aria-label="Période d\'après"' +
                (decaler(per, 1) ? '' : ' disabled') +
                '>' +
                NEO.svg(IC.d, 18) +
                '</button></span>'
            : bt;
        })
        .join('') +
      '</div><div id="d-choix">' +
      (modif != null ? choix(modif) : '') +
      '</div>';
    if (r.relu) h += '<p class="d-relu">' + NEO.texte("J'ai lu : « " + r.relu + ' »') + '</p>';
    h += '<p class="d-phrase" role="status">' + r.phrase + '</p>';
    if (r.choix) h += NEO.sens.boutons(r, 'd-suite');
    if (r.jauge != null)
      h +=
        '<div class="d-jauge' +
        (r.jauge > 1.0001 ? ' trop' : '') +
        '"><i style="width:' +
        Math.min(100, r.jauge * 100).toFixed(1) +
        '%"></i></div>';
    const g = r.graph || (r.ligne ? {t: 'ligne', i0: r.ligne[0], i1: r.ligne[1], sel: r.jour ? T.idx(r.jour) : null} : null);
    if (g) h += NEO.graphe(g);
    if (r.cles.length) h += NEO.cles(r.cles);
    if (r.html) h += r.html;
    if (r.notes.length) h += '<div class="d-notes">' + r.notes.map((x) => '<p>' + x + '</p>').join('') + '</div>';
    if (r.bas) h += r.bas; // ce qu'on ne propose qu'une fois l'explication lue
    if (r.exemples) h += exemples();
    if (r.vigie && NEO.vigieListe && r.vigie.length !== 0) h += Array.isArray(r.vigie) ? NEO.vigieListe(6, r.vigie) : NEO.vigieListe(4);
    const B1 = [];
    if (r.preuve) B1.push(['Prouve-le', 'preuve', ' data-p="' + r.preuve + '"']);
    if (r.act) B1.push([r.act[0], r.act[1], r.act[2] || '']);
    if (r.jour && !r.exemples) B1.push(['Voir ce jour dans la ville', 'jour', ' data-j="' + r.jour + '"']);
    const pin = !r.exemples && !r.ecran && !r.leger && !o.vif && NEO.epingles ? NEO.epingles.bouton(r) : '';
    if (B1.length || pin)
      h +=
        '<div class="d-boutons">' +
        B1.map((x) => '<button type="button" class="d-bt" data-act="' + x[1] + '"' + x[2] + '>' + x[0] + '</button>').join('') +
        pin +
        '</div>';
    if (r.suites.length && !r.choix)
      h +=
        '<div class="d-suites" aria-label="Pour creuser">' +
        r.suites.map((x, k) => '<button type="button" data-act="d-suite" data-k="' + k + '">' + e(x[0]) + '</button>').join('') +
        '</div>';
    if (r.ops.length && !o.vif) {
      const n = Math.min(r.ops.length, r.opsVu && nb === 6 ? r.opsVu : nb);
      h +=
        '<h3>' +
        (r.trie ? 'Du plus gros au plus petit' : r.ops.length > 1 ? b.plural(r.ops.length, 'opération') : "L'opération") +
        '</h3><div class="n-liste">' +
        r.ops
          .slice(0, n)
          .map((x) => NEO.ligneOp(x.o, {date: 1}))
          .join('') +
        '</div>' +
        (r.ops.length > n
          ? '<button type="button" class="g-suite" data-act="d-plus">Voir ' +
            (r.ops.length - n > 40
              ? '40 de plus sur ' + r.ops.length
              : r.ops.length - n > 1
                ? 'les ' + (r.ops.length - n) + ' autres'
                : 'la dernière') +
            '</button>'
          : '');
    }
    if (r.due && r.due.length && !o.vif)
      h +=
        '<h3>Ce qui doit tomber</h3><div class="n-liste">' +
        r.due.map((x) => NEO.ligneDue(x, T.idx(String(x.date).slice(0, 10)), 1)).join('') +
        '</div>';
    if (r.source)
      h +=
        '<p class="d-source">' +
        r.source +
        (r.seul ? '' : ' ' + (r.ms < 1 ? "Moins d'une milliseconde." : Math.round(r.ms) + ' ms.')) +
        '</p>';
    if (!o.vif && !r.exemples && !r.seul) {
      // quand l'appareil doute, il le dit et propose Claude en grand ; sinon l'avis de Claude reste à portée
      const dt = NEO.conversation ? NEO.conversation.doute(r.dit || r.nom, r) : null;
      h += dt
        ? '<div class="co-hesite"><p class="co-doute">' +
          NEO.texte(dt.t) +
          '</p><div class="d-boutons">' +
          '<button type="button" class="d-bt fort" data-act="d-envoyer">Demander à Claude</button>' +
          (dt.k === 'mots'
            ? '<button type="button" class="d-bt" data-act="conversation" data-q="' + e(r.dit || r.nom) + '">M\'apprendre ce mot</button>'
            : '') +
          '</div></div>'
        : '<button type="button" class="n-lien d-agent" data-act="d-envoyer">' +
          NEO.svg(IC.envoi, 18) +
          "<span>Avoir l'avis de Claude</span></button>";
    }
    return h + '</article>';
  }
  // sur un grand écran, la mer derrière va à la période de la réponse, puis revient où elle était quand tu fermes
  let merAv = null,
    merT = 0;
  function surMer(r) {
    const Z = window.HORIZON,
      T = NEO.T;
    if (!Z || innerWidth < 900 || NEO.espace !== 'maintenant') return;
    clearTimeout(merT);
    merT = setTimeout(() => {
      if (!ouvert) return;
      const p = r.cadre.per && r.cadre.per[0];
      let i = null,
        w = 0;
      if (r.jour) {
        i = T.idx(r.jour);
        w = r.ligne ? Math.max(45, Math.abs(i - T.auj) * 2.4) : 45;
      } else if (p && p.a) {
        const a = T.idx(p.a),
          z = Math.min(T.idx(p.b || p.a), p.futur ? T.N - 1 : T.auj);
        if (a != null && z != null) {
          i = z;
          w = Math.max(30, (z - a) * 2.2);
        }
      }
      if (i == null || !(i >= 0)) return;
      if (!merAv) merAv = {c: Z.S.ct != null ? Z.S.ct : Math.round(Z.S.c), w: Z.S.wt || Z.S.w};
      Z.aller(i, Math.min(w, T.N + 60));
    }, 420);
  }
  const pasPossible = (p) => !!p && (p.un || p.an || p.jour || (p.b && p.a && /semaine/.test(p.nom)));
  // la même question, un cran plus tôt ou plus tard
  function decaler(p, d) {
    const M = NEO.M,
      b = B(),
      m0 = M.months[0];
    if (!p) return null;
    if (p.un && !p.point) {
      const m = d > 0 ? b.nextM(p.a.slice(0, 7)) : b.prevM(p.a.slice(0, 7));
      return m < m0 || (m > M.cur && !p.futur && R && !/^(solde|prochain)$/.test(R.m)) ? null : C.mPer(m);
    }
    if (p.an) {
      const y = +p.a.slice(0, 4) + d;
      return y < +m0.slice(0, 4) || y > +M.cur.slice(0, 4) ? null : C.aPer(y);
    }
    if (p.jour || p.point) {
      const j = b.addDays(p.point || p.a, d);
      return j < m0 + '-01' || j > '2034-12-31' || (j > M.today && R && !/^(solde|prochain|jour)$/.test(R.m))
        ? null
        : {
            a: j,
            b: j,
            jour: true,
            nom: (R && /^(jour|solde)$/.test(R.m) ? 'le ' : 'le ') + b.fj(j) + ' ' + j.slice(0, 4),
            futur: j > M.today
          };
    }
    if (/semaine/.test(p.nom)) {
      const a = b.addDays(p.a, 7 * d),
        z = b.addDays(a, 6);
      return a < m0 + '-01' || a > M.today ? null : {a, b: z > M.today ? M.today : z, nom: 'la semaine du ' + b.fj(a)};
    }
    return null;
  }

  /* ---------- changer un morceau de la question ---------- */
  const MESURES = [
    ['depense', 'Dépenses'],
    ['nombre', 'Combien de fois'],
    ['moyenne', 'Moyenne par mois', {par: 'mois', enNb: false}],
    ['gros', 'Plus gros paiements'],
    ['evolution', 'Évolution'],
    ['top', 'Par poste', {par: 'cat', tri: null}],
    ['top', 'Par enseigne', {par: 'march', tri: null}],
    ['top', 'Par ville', {par: 'ville', tri: null}],
    ['top', 'Par jour de la semaine', {par: 'jsem', tri: null}],
    ['record', 'Mois le plus cher', {par: 'mois', s0: ''}],
    ['comparer', 'Comparer'],
    ['normal', 'Normal ou pas ?', {ton: 'normal', prix: null}],
    ['part', 'Part du total'],
    ['dernier', 'Dernière fois'],
    ['premier', 'Première fois'],
    ['recu', 'Argent reçu', {sens: 'recu'}],
    ['bilan', 'Bilan']
  ];
  // une question sur l'avenir se tourne vers l'avenir : ni « mois dernier », ni « plus gros paiements »
  const DEVANT = [
      ['vivre', 'Ce qui va partir', {cote: 0, calme: 0, suffit: 0, gagne: 0}],
      ['prochain', 'Paiements prévus'],
      ['solde', 'Mon solde', {ents: []}],
      ['paye', 'Ma paye', {ents: []}],
      ['dettes', 'Mes dettes', {ents: []}],
      ['vivre', 'Mettre de côté', {cote: 1, ents: []}],
      ['moyenne', 'Moyenne par mois', {par: 'mois', enNb: false, per: []}],
      ['evolution', 'Mois par mois', {par: 'mois', per: []}]
    ],
    devant = (c) =>
      /^(?:vivre|prochain|paye|dettes)$/.test(c.m) ||
      (c.m === 'recu' && !!c.venir) ||
      (c.m === 'solde' && c.per.length > 0 && c.per[0].b > NEO.M.today);
  let CH = [];
  const figee = (c, x) => {
    const autre = C.ailleurs(c);
    return x.r === 'fixe' || (!!autre && !autre.choix(c, x).length);
  }; // une puce qui n'a rien d'autre à proposer n'est pas un bouton
  function choix(k) {
    const x = R.compris[k],
      c = R.cadre,
      M = NEO.M,
      b = B(),
      X = NEO.base(M),
      av = C.avec,
      L = [];
    let grille = '';
    const autre = C.ailleurs(c);
    if (autre) autre.choix(c, x).forEach((y) => L.push(y));
    else if (x.r === 'm') {
      const filtre = c.ents.length || c.mots.length || c.wd || c.type || c.min != null || c.max != null;
      if (devant(c))
        DEVANT.forEach((m) => {
          if (filtre && m[2] && m[2].ents) return; // ton solde et ta paye n'ont pas de poste
          if (m[2] && m[2].cote && !c.per.length) return;
          L.push([m[1], av(c, Object.assign({m: m[0], sens: null}, m[2] || {})), c.m === m[0] && !!c.cote === !!(m[2] || {}).cote]);
        });
      else
        MESURES.forEach((m) => {
          if (/^(part|premier|dernier)$/.test(m[0]) && !filtre) return;
          if (m[0] === 'bilan' && (filtre || !c.per.length)) return;
          L.push([
            m[1],
            av(c, Object.assign({m: m[0], sens: null, prix: m[0] === 'depense' ? null : c.prix}, m[2] || {})),
            c.m === m[0] && (!(m[2] || {}).par || m[2].par === c.par)
          ]);
        });
    }
    if (x.r === 'e') {
      const ent = c.ents[x.k],
        mets = (n) => av(c, {ents: c.ents.map((y, j) => (j === x.k ? n : y))});
      if (c.ents.length > 1 || c.per.length) L.push(['Retirer', av(c, {ents: c.ents.filter((y, j) => j !== x.k)}), false, 'non']);
      if (ent.t === 'march') {
        const cat = ent.g ? Object.keys(ent.g.cats).sort((p, q) => ent.g.cats[q] - ent.g.cats[p])[0] : null;
        if (cat) L.push(['Tout le poste ' + cat, mets({t: 'cat', v: [cat]})]);
        Object.values(X.marchands)
          .filter((g) => (!cat || g.cats[cat]) && !ent.v.includes(g.cle) && g.nb)
          .sort((p, q) => q.nb - p.nb)
          .slice(0, 14)
          .forEach((g) => L.push([g.nom, mets({t: 'march', v: [g.cle], g})]));
      } else if (ent.t === 'ville' || ent.t === 'zone')
        Object.values(X.villes)
          .sort((p, q) => q.nb - p.nb)
          .slice(0, 16)
          .forEach((g) => L.push([g.nom, mets({t: 'ville', v: [g.cle]}), ent.v[0] === g.cle]));
      else
        Object.values(X.cats)
          .filter((g) => g.dep > 0)
          .sort((p, q) => q.dep - p.dep)
          .slice(0, 24)
          .forEach((g) => L.push([g.nom, mets({t: 'cat', v: [g.cle]}), ent.v.length === 1 && ent.v[0] === g.cle]));
    }
    if (x.r === 'p') {
      const an = +M.cur.slice(0, 4),
        dm = b.prevM(M.cur),
        glisse = (n) => {
          let a = M.cur;
          for (let i = 1; i < n; i++) a = b.prevM(a);
          return {a: a + '-01', b: M.cur + '-28', mois: true, glisse: true, nom: 'sur les ' + n + ' derniers mois'};
        },
        met = (p) => av(c, {per: c.per.map((y, j) => (j === x.k ? p : y))});
      if (devant(c)) {
        const an1 = an + 1;
        [
          'avant ma paye',
          "d'ici la fin du mois",
          'le mois prochain',
          'en ' + b.fml(b.nextM(b.nextM(M.cur))),
          "d'ici la fin de l'année",
          'en ' + an1,
          'en ' + (an + 2)
        ].forEach((t) => {
          const p = C.periodes(C.norm(t), M, true).P[0];
          if (!p || (c.m === 'paye' && /paye/.test(t))) return;
          const nom = p.nom.charAt(0).toUpperCase() + p.nom.slice(1);
          // en décembre, « la fin du mois » et « la fin de l'année » sont le même jour
          if (!L.some((y) => y[1].per[x.k].a === p.a && y[1].per[x.k].b === p.b)) L.push([nom, met(p), c.per[x.k].nom === p.nom]);
        });
        if (c.m === 'vivre' || c.m === 'prochain') L.push([c.m === 'vivre' ? 'Un mois ordinaire' : 'Sans date', av(c, {per: []})]);
      } else
        [
          ['Ce mois-ci', C.mPer(M.cur)],
          ['Le mois dernier', C.mPer(dm)],
          ['3 derniers mois', glisse(3)],
          ['12 derniers mois', C.der12()],
          [String(an), C.aPer(an)],
          [String(an - 1), C.aPer(an - 1)],
          ['Depuis le début', C.toutPer()]
        ].forEach((y) => L.push([y[0], met(y[1]), c.per[x.k].nom === y[1].nom]));
      if (!devant(c)) grille = calendrier(c, x.k, met);
    }
    if (/^[wbd]$/.test(x.r))
      L.push(['Retirer', av(c, x.r === 'w' ? {mots: []} : x.r === 'b' ? {min: null, max: null} : {wd: null}), false, 'non']);
    if (x.r === 'd') [1, 2, 3, 4, 5, 6, 0].forEach((j) => L.push([b.JOURSL[j], av(c, {wd: [j]}), c.wd.length === 1 && c.wd[0] === j]));
    if (x.r === 'b')
      [20, 50, 100, 200].forEach((v) => L.push(['plus de ' + v + ' €', av(c, {min: v, max: null}), c.min === v && c.max == null]));
    if (x.r === 'q' && NEO.plusTard) NEO.plusTard.choix(c).forEach((y) => L.push(y));
    // « hors tabac » : chaque poste s'enlève ou se remet du bout du doigt
    if (x.r === 'h' && c.sauf && !autre) {
      L.push(['Tout compter', av(c, {sauf: null}), false, 'non']);
      Object.values(X.cats)
        .filter((g) => g.dep > 0)
        .sort((p, q) => q.dep - p.dep)
        .slice(0, 16)
        .forEach((g) => {
          const la = c.sauf.some((y) => y.t === 'cat' && y.v.includes(g.cle));
          L.push([
            'Hors ' + b.min1(g.nom),
            av(c, {sauf: la ? c.sauf.filter((y) => !(y.t === 'cat' && y.v.includes(g.cle))) : c.sauf.concat([{t: 'cat', v: [g.cle]}])}),
            la
          ]);
        });
    }
    if (x.r === 'x')
      ([-50, -10, 10, 50].forEach((v) => {
        const n = b.r2(c.prix + v);
        if (n > 0) L.push([(v > 0 ? '+' : '−') + Math.abs(v) + ' €', av(c, {prix: n})]);
      }),
        L.push(['moitié', av(c, {prix: b.r2(c.prix / 2)})], ['double', av(c, {prix: b.r2(c.prix * 2)})]));
    CH = L.map((y) => y[1]);
    return (
      '<div class="d-choix"><div class="d-opts">' +
      L.map(
        (y, j) =>
          '<button type="button" class="' +
          (y[2] ? 'on' : '') +
          (y[3] ? ' ' + y[3] : '') +
          '" data-act="d-choisir" data-k="' +
          j +
          '">' +
          e(y[0]) +
          '</button>'
      ).join('') +
      '</div>' +
      grille +
      '</div>'
    );
  }
  // tous tes mois d'un coup d'œil : plus c'est clair, plus tu as mis d'argent dans ce que tu regardes
  function calendrier(c, k, met) {
    const M = NEO.M,
      b = B(),
      recu = c.sens === 'recu' || c.m === 'recu',
      S = C.parMois(C.avec(c, {per: [], m: recu ? 'recu' : 'depense'}), M.months, recu),
      mx = Math.max(...S.map((x) => x.v), 1),
      G = {};
    S.forEach((x) => {
      const y = x.m.slice(0, 4);
      (G[y] = G[y] || {})[+x.m.slice(5)] = x;
    });
    const h = Object.keys(G)
      .sort()
      .reverse()
      .map(
        (y) =>
          '<div class="d-an"><b>' +
          y +
          '</b>' +
          b.MOIS.map((n, j) => {
            const x = G[y][j + 1];
            if (!x) return '<i></i>';
            const i = CAL.push(met(C.mPer(x.m))) - 1,
              a = x.v > 0 ? 0.12 + 0.78 * Math.sqrt(x.v / mx) : 0.04,
              on = c.per[k].un && c.per[k].a.slice(0, 7) === x.m;
            return (
              '<button type="button" class="' +
              (on ? 'on' : '') +
              (a > 0.56 ? ' clair' : '') +
              '" style="background:rgba(70,240,210,' +
              a.toFixed(2) +
              ')" data-act="d-mois" data-k="' +
              i +
              '" aria-label="' +
              e(b.fml(x.m)) +
              '">' +
              n.slice(0, 1).toUpperCase() +
              '</button>'
            );
          }).join('') +
          '</div>'
      )
      .join('');
    return '<div class="d-cal">' + h + '</div>';
  }
  let CAL = [];

  /* ---------- compléter un mot ---------- */
  function completer(q) {
    const m = q.match(/([^\s'’,;:?!]+)$/),
      M = NEO.M;
    if (!m || m[1].length < 2) return [];
    const w = NEO.plat(m[1]);
    if (!w || C.VIDES.has(w) || /^\d/.test(w)) return [];
    const X = C.lexique(M),
      b = NEO.base(M),
      T = [],
      vu = new Set();
    X.cles.forEach((k) => {
      if (!k.startsWith(w) || k === w || X.prio.get(k) <= 1) return;
      const x = X.L.get(k),
        id = x.t + x.v.join('|');
      if (vu.has(id) || (x.g && x.g.fantome)) return;
      vu.add(id);
      const g = x.t === 'march' ? b.marchands[x.v[0]] : x.t === 'cat' ? b.cats[x.v[0]] : x.t === 'ville' ? b.villes[x.v[0]] : null;
      T.push({nom: C.nomEnt(x), mot: k, n: g ? g.L.length : 1, x});
    });
    C.NMOIS.forEach((n, j) => {
      if (n.startsWith(w) && n !== w) T.push({nom: B().MOISL[j], mot: B().MOISL[j], n: 40});
    });
    return T.sort((x, y) => y.n - x.n)
      .slice(0, 5)
      .map((x) => Object.assign(x, {q: q.slice(0, m.index) + x.mot + ' '}));
  }
  let CO = [];
  const completions = (L) => {
    CO = L;
    return (
      '<div class="d-compl" aria-label="Compléter">' +
      L.map((x, k) => '<button type="button" data-act="d-completer" data-k="' + k + '">' + e(x.nom) + '</button>').join('') +
      '</div>'
    );
  };

  /* ---------- l'accueil : des questions utiles maintenant, déjà répondues ---------- */
  const nomMois = (m) => B().MOISL[+m.slice(5) - 1];
  function idees() {
    const M = NEO.M,
      b = B(),
      X = NEO.base(M),
      dm = b.prevM(M.cur),
      s = M.stat[M.cur] || {cat: {}},
      s1 = M.stat[dm],
      L = [],
      j = window.TEMPS.num(M.today);
    if (NEO.vigie && NEO.vigie().actifs.length) L.push("Qu'est-ce qui est important aujourd'hui ?");
    L.push("Est-ce que je vais tenir jusqu'à la paye ?");
    if (window.FIL && window.FIL.liste(M).some((x) => x.age <= 8 && x.avis !== 'non')) L.push('Quoi de neuf dehors ?');
    if (window.PISTES && window.PISTES.attaque(M, 15).R.length) L.push("J'ai 15 minutes, je fais quoi ?");
    const cats = Object.keys(s.cat)
      .filter((c) => s.cat[c] > 0 && (M.D.enveloppes || []).some((x) => x.categorie === c && x.type === 'variable'))
      .sort((x, y) => s.cat[y] - s.cat[x]);
    if (cats.length) L.push('Combien ' + C.enCat(cats[j % Math.min(3, cats.length)]) + ' ce mois-ci ?');
    if (s1) {
      const av = [2, 3, 4, 5, 6, 7]
          .map((k) => {
            let m = M.cur;
            for (let i = 0; i < k; i++) m = b.prevM(m);
            return M.stat[m];
          })
          .filter(Boolean)
          .map((x) => x.dep),
        med = b.median(av);
      L.push(s1.dep > med * 1.15 ? 'Pourquoi ' + nomMois(dm) + " m'a coûté si cher ?" : 'Compare ce mois-ci et ' + nomMois(dm));
    }
    if (M.dettes && M.dettes.reste > 0) L.push("Quand est-ce que j'aurai fini de rembourser ?");
    const top = Object.values(X.marchands)
      .filter((g) => !g.L.every((o) => /^(virement|frais)$/.test(o.type)) && g.der > b.addDays(M.today, -90) && g.nb > 5)
      .sort((x, y) => y.nb - x.nb);
    if (top.length) L.push('Combien chez ' + top[j % Math.min(5, top.length)].nom + ' cette année ?');
    L.push(['Et si je gagne 100 € de plus par mois ?', 'Et si je dépense 50 € de moins par mois ?', "Quand j'aurai 10 000 € ?"][j % 3]);
    const n1 = b.nextM(M.cur),
      F = [
        "Combien j'aurai fin " + nomMois(n1) + ' ?',
        'Mon jour le plus cher de ' + M.cur.slice(0, 4),
        'Quel jour de la semaine je dépense le plus ?',
        "Combien j'avais il y a un an ?",
        "Qu'est-ce qui tombe en " + nomMois(n1) + ' ?',
        'Mes abonnements',
        'Combien de jours sans dépense ce mois-ci ?',
        'Dans quelle ville je dépense le plus ?'
      ];
    L.push(F[j % F.length], F[(j + 3) % F.length], F[(j + 5) % F.length]);
    return Array.from(new Set(L));
  }
  let ID = [];
  function accueil() {
    ID = idees()
      .map((q) => ({q, r: C.demander(q, null, {neuf: true})}))
      .filter((x) => x.r);
    const h = histo();
    zone().innerHTML =
      (NEO.palette ? NEO.palette.puces(tactile ? 6 : 9) : '') +
      '<div class="d-accueil" id="d-vue">' +
      (NEO.discussion
        ? '<button type="button" class="d-claude" data-act="d-claude"><span class="di-tour">' +
          NEO.discussion.TOUR +
          '</span><span><b>Écrire à Claude</b><small>Une idée, un reproche, une photo : la réponse arrive ici</small></span></button>'
        : '') +
      '<h3>En ce moment</h3><div class="d-idees">' +
      ID.map(
        (x, k) =>
          '<button type="button" data-act="d-idee" data-k="' +
          k +
          '"><span>' +
          e(x.q) +
          '</span><b>' +
          (x.r.vigie ? x.r.gros + ' à voir' : x.r.court) +
          '</b></button>'
      ).join('') +
      '</div>' +
      (h.length
        ? '<h3>Tes dernières questions</h3><div class="d-idees d-histo">' +
          h
            .slice(0, 5)
            .map(
              (x, k) =>
                '<button type="button" data-act="d-ancienne" data-k="' +
                k +
                '">' +
                NEO.svg(IC.histo, 18) +
                '<span>' +
                e(x.q) +
                '</span></button>'
            )
            .join('') +
          '<button type="button" class="d-oubli" data-act="d-oublier">Effacer cet historique</button></div>'
        : '') +
      exemples() +
      '<p class="n-note d-pied">Ici, tout se calcule sur ton appareil : ta question ne part nulle part.</p></div>';
  }
  function exemples() {
    const M = NEO.M,
      b = B(),
      X = NEO.base(M),
      dm = b.prevM(M.cur),
      d2 = b.prevM(dm),
      n1 = b.nextM(M.cur),
      n2 = b.nextM(n1),
      a = +dm.slice(0, 4), // en janvier, l'année à regarder est celle qui vient de finir
      recent = (g) => g.L.filter((o) => o.date >= b.addDays(M.today, -90)).length,
      va = Object.values(X.cats)
        .filter((g) => (M.D.enveloppes || []).some((x) => x.categorie === g.cle && x.type === 'variable'))
        .sort((x, y) => y.nb - x.nb),
      c1 = va[0] ? va[0].cle.toLowerCase() : 'courses',
      c2 = va[1] ? va[1].cle.toLowerCase() : 'essence',
      mg = Object.values(X.marchands)
        .filter((g) => !g.L.every((o) => /^(virement|frais)$/.test(o.type)) && g.nb > 3)
        .sort((x, y) => recent(y) - recent(x) || y.nb - x.nb),
      m1 = mg[0] ? mg[0].nom : '',
      v1 = Object.values(X.villes).sort((x, y) => recent(y) - recent(x) || y.nb - x.nb)[0];
    const G = [
      [
        'Compter',
        [
          c1 + ' en ' + nomMois(dm),
          'mes ' + 'dépenses depuis ' + nomMois(d2),
          'les paiements de plus de 100 € en ' + a,
          'combien je dépense le week-end'
        ]
      ],
      [
        'Comparer',
        [nomMois(dm) + ' ou ' + nomMois(d2) + ' ?', c1 + ' ou ' + c2 + ' en ' + a + ' ?', "est-ce que je dépense plus que d'habitude ?"]
      ],
      ['Prévoir', ["combien j'aurai le 15 " + nomMois(n2) + ' ?', 'ce qui tombe en ' + nomMois(n1), "quand est-ce que j'aurai 2 000 € ?"]],
      ['Décider', ["je peux m'acheter un truc à 60 € ?", 'si je mets 30 € de côté par mois ?', 'combien je peux mettre de côté ?']],
      [
        'Imaginer',
        [
          'et si je gagne 100 € de plus par mois ?',
          "quand j'aurai 10 000 € si je dépense 50 € de moins par mois ?",
          'et si je prends mon logement en 2029 ?',
          'et si je suis embauché à 2 200 € net ?',
          "si j'achète une voiture à 3 000 € en juin " + (+NEO.M.today.slice(0, 4) + 2) + ' ?'
        ]
      ],
      [
        'Gagner',
        window.PISTES && window.PISTES.liste(M).length
          ? [
              "j'ai une heure, je fais quoi ?",
              "qu'est-ce qui expire bientôt ?",
              'que dire à ' + (window.BUDGET.PERSO.operateur || 'mon opérateur') + ' ?',
              '150 € en heures de travail',
              'quel salaire demander ?'
            ]
          : []
      ],
      [
        'Le dehors',
        window.MESURES && window.MESURES.liste(M).length
          ? [
              'quoi de neuf ?',
              'le SMIC est à combien ?',
              'et si le gazole passe à 2,40 € ?',
              '100 dollars en euros',
              "qu'est-ce que tu guettes ?"
            ]
          : []
      ],
      [
        'Retrouver',
        [
          m1 ? 'la dernière fois chez ' + m1 : 'ma dernière opération',
          v1 ? 'combien ' + v1.nom : '',
          "où j'étais en juillet " + (a - 1) + ' ?',
          'mon plus gros paiement'
        ]
      ]
    ];
    return (
      '<h3>Tu peux demander</h3>' +
      G.filter((g) => g[1].length)
        .map(
          (g) =>
            '<div class="d-ex"><b>' +
            g[0] +
            '</b><div>' +
            g[1]
              .filter(Boolean)
              .map((q) => '<button type="button" data-act="d-essayer" data-q="' + e(q) + '">' + e(q) + '</button>')
              .join('') +
            '</div></div>'
        )
        .join('')
    );
  }
  const histo = () => NEO.ls('neo-questions') || [],
    noter = (q) => {
      const L = histo().filter((x) => x.q.toLowerCase() !== q.toLowerCase());
      L.unshift({q, at: Date.now()});
      NEO.ls('neo-questions', L.slice(0, 30));
    };

  /* ---------- pas compris : le dire, proposer, passer la main ---------- */
  function inconnu(q) {
    dernQ = q;
    R = null;
    zone().innerHTML =
      '<article class="d-carte"><p class="d-phrase" role="status">Je n\'ai pas compris « ' +
      e(q) +
      ' ».</p><p class="n-note">Je réponds aux questions sur tes opérations, ton solde et ce qui vient. Essaie avec un poste, un magasin, une ville ou une date. Sinon, Claude peut la lire et te répondre.</p><div class="d-boutons"><button type="button" class="d-bt fort" data-act="d-envoyer">Demander à Claude</button></div>' +
      exemples() +
      '</article>';
  }
  async function envoyer(bt) {
    const b = B(),
      q = (R && (R.dit || R.nom)) || dernQ;
    if (!q) return;
    bt.disabled = true;
    const r = NEO.conversation ? await NEO.conversation.confier(q, R, avant) : await b.envoyer('question', {texte: q});
    bt.disabled = false;
    if (!r.ok) {
      if (!NEO.conversation) b.toast(b.bilanEnvoi(r, ''));
      return;
    }
    b.toast('Partie chez Claude' + (R ? ', avec la réponse que tu viens de lire.' : '.'));
    const d = document.createElement('div');
    d.className = 'd-parti';
    d.innerHTML =
      '<p>« ' +
      e(q) +
      ' » est partie, et Claude est prévenu. Sa réponse arrive dans votre discussion, au plus tard vers ' +
      e(b.prochainPassage()) +
      '.</p><button type="button" class="d-bt" data-act="conversation"><span>Ouvrir la discussion</span></button>';
    bt.replaceWith(d);
  }

  /* ---------- ce qui se touche ---------- */
  Object.assign(NEO.ACTES, {
    'd-claude': () => NEO.fermer(() => NEO.discussion.ouvrir({clavier: true})),
    'd-suite': (b) => sur(R.suites[+b.dataset.k][1]),
    'd-idee': (b) => {
      const x = ID[+b.dataset.k];
      dernQ = x.q;
      if (x.r.ecran) ouvrirEcran(x.r.ecran);
      else {
        sur(x.r.cadre);
        if (R) R.dit = x.q;
      }
    },
    'd-essayer': (b) => {
      champ().value = b.dataset.q;
      poser();
    },
    'd-ancienne': (b) => {
      champ().value = histo()[+b.dataset.k].q;
      poser();
    },
    'd-oublier': () => {
      NEO.ls('neo-questions', []);
      accueil();
    },
    'd-completer': (b) => {
      const c = champ();
      c.value = CO[+b.dataset.k].q;
      c.focus();
      taper();
    },
    'd-plus': () => {
      nb = nb === 6 ? 40 : nb + 40;
      const z = zone().parentNode,
        y = z.scrollTop;
      montrer(R);
      z.scrollTop = y;
    },
    'd-retour': () => {
      R = pile.pop();
      avant = R.cadre;
      modif = null;
      nb = 6;
      montrer(R);
      haut();
    },
    'd-modif': (b) => {
      const k = +b.dataset.k;
      modif = modif === k ? null : k;
      CAL = [];
      const z = zone();
      z.querySelectorAll('.d-puce').forEach((x) => {
        const on = +x.dataset.k === modif;
        x.classList.toggle('on', on);
        x.setAttribute('aria-expanded', String(on));
      });
      $('d-choix').innerHTML = modif == null ? '' : choix(modif);
    },
    'd-choisir': (b) => sur(CH[+b.dataset.k]),
    'd-mois': (b) => sur(CAL[+b.dataset.k]),
    'd-pas': (b) => {
      const c = R.cadre,
        p = decaler(c.per[0], +b.dataset.d);
      if (p) sur(C.avec(c, {per: [p].concat(c.per.slice(1))}), R.graph);
    },
    'd-envoyer': (b) => envoyer(b),
    demander: (b) => NEO.demander(b.dataset.q || null)
  });
  // une question à blanc, morceau par morceau : l'appareil a déjà lu tout le cerveau quand la vraie arrive
  NEO.avances.push([
    'le cerveau',
    function* (M) {
      const q = 'combien il me reste ?',
        s = C.norm(q);
      yield;
      for (const m of ['autrement', 'contrats', 'etat', 'suppose', 'gains', 'fiche', 'allure', 'dehors', 'autrefois', 'etsi', 'viser']) {
        try {
          NEO[m].lire(s, q, null);
        } catch (x) {} // à blanc : seule la vraie question compte
        yield;
      }
      for (const x of [
        q,
        "combien j'ai dépensé ce mois-ci ?",
        'je peux acheter un truc à 50 € ?',
        'et si je dépense 50 € de moins par mois ?'
      ]) {
        if (NEO.M !== M) return;
        const c = C.comprendre(x, null, {});
        yield;
        if (c) C.repondre(c);
        yield;
      }
    },
    5
  ]);
  // le vocabulaire se prépare quand rien d'autre ne tourne : la première réponse part aussi vite que les autres
  NEO.apres.push((M) => {
    const f = () => {
      if (NEO.M === M)
        try {
          C.lexique(M);
        } catch (x) {
          console.error(x);
        }
    };
    setTimeout(() => NEO.auCalme(f), 1500);
    if (ouvert && R && champ() && !champ().value) {
      const r = C.repondre(R.cadre);
      if (r) {
        R = r;
        montrer(r);
      }
    }
  });
  // sur ordinateur, « / » ou Ctrl K ouvrent la barre
  addEventListener('keydown', (ev) => {
    if (ouvert || !NEO.M) return;
    const t = ev.target;
    if ((ev.key === 'k' && (ev.ctrlKey || ev.metaKey)) || (ev.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName))) {
      ev.preventDefault();
      NEO.fermer(() => NEO.demander());
    }
  });
})();
