'use strict';
/* La conversation à deux vitesses. Première vitesse : ton appareil répond tout de suite, avec tes opérations, et dit s'il est sûr de lui.
   Deuxième vitesse : quand il y a un doute, ou qu'il faut un avis, Claude relit la question et la première réponse, puis confirme, complète ou corrige.
   Rien n'est inventé en attendant : tant que Claude n'a pas répondu, la page dit quand il passera. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    C = () => window.CERVEAU,
    REG = () => (window.BUDGET_PLUS_API || {}).REG,
    $ = (id) => document.getElementById(id);
  if (!NEO || !window.CERVEAU) return;
  const e = (s) => B().esc(s),
    T = (s) => NEO.texte(s),
    MAX = 24;
  const S = {el: null, tout: false, vif: null, suites: {}, vus: null, envoi: new Set(), attend: 0};
  const IC = {
    vite: '<path d="M13 3L5 13.500h5.500L10 21l8.500-11H13z"/>',
    claude:
      '<path d="M12 3.500l1.900 5.600 5.600 1.900-5.600 1.900L12 18.500l-1.900-5.600-5.600-1.900 5.600-1.900zM18.500 16l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z"/>',
    part: '<path d="M12 19V5.500M6 11l6-6 6 6"/>',
    oui: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    change: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>'
  };
  const VERDICT = {confirme: ['Confirmé', IC.oui], complete: ['Complété', IC.plus], corrige: ['Corrigé', IC.change]};

  /* ---------- le doute : quand la première réponse ne suffit pas ---------- */
  const SAIT = /^(acheter|atteindre|tenir|vigie|mot|pourquoi|normal|comparer|vivre|bienpaye|rappel|manque|conseil|repete)$/; // ces réponses-là portent déjà un avis calculé
  function doute(q, r) {
    if (!r) return {k: 'inconnu', t: "Je n'ai pas su lire cette question avec mes calculs."};
    const c = r.cadre || {},
      s = C().norm(q);
    if (c.agent) return {k: 'avis', t: c.agent}; // ce que seul ton agent peut faire
    if (C().AVIS.test(s) && !c.suivi && (!SAIT.test(r.m || c.m || '') || c.ton === 'avis') && !r.verdict && (c.large || !C().ailleurs(c)))
      return {k: 'avis', t: "Les chiffres sont justes, mais tu demandes un avis : c'est à Claude de te le donner."};
    // tes mots, avec tes accents
    const dit = (w) => '« ' + ((c.dits || {})[w.trim()] || w.trim()) + ' »';
    const L = (c.ignores || []).filter((w) => w.trim().length > 2);
    if (L.length && r.m !== 'acheter')
      return {
        k: 'mots',
        L: L.map((w) => w.trim()),
        t: "Je n'ai pas tenu compte de " + L.map(dit).join(', ') + ' : je ne connais pas ' + (L.length > 1 ? 'ces mots.' : 'ce mot.')
      };
    if (r.vide && (c.mots || []).length)
      return {
        k: 'mots',
        L: c.mots.map((w) => w.trim()),
        t: "Je n'ai rien trouvé avec " + (c.chose ? '« ' + c.chose.dit + ' »' : c.mots.map(dit).join(', ')) + '.'
      };
    return null;
  }

  /* ---------- les échanges ---------- */
  const nu = (h) => {
    const d = document.createElement('div');
    d.innerHTML = String(h || '').replace(/<\/p><p>/g, ' ');
    return d.textContent.replace(/ {2,}/g, ' ').trim();
  };
  const gardes = () => {
    const R = REG(),
      L = R ? R.get('conversation', []) : [];
    return Array.isArray(L) ? L : [];
  };
  function garder(x) {
    const L = gardes()
        .filter((y) => y.id !== x.id)
        .concat(x)
        .slice(-MAX),
      R = REG();
    if (R) R.set('conversation', L);
  }
  // ce que l'appareil a répondu, réduit à ce que Claude a besoin de relire
  const resume = (q, r) =>
    r
      ? {
          phrase: nu(r.phrase),
          chiffres: (r.cles || []).slice(0, 5).map((x) => [nu(x[0]), nu(x[1])]),
          compris: r.compris ? r.compris.map((x) => x.nom).join(', ') : '',
          n: r.n || 0
        }
      : {phrase: '', compris: 'question pas comprise', n: 0};
  function fil() {
    // les échanges faits ici et ceux partis d'un autre écran, dans l'ordre
    const Q = (NEO.M && NEO.M.D.questions) || [],
      par = {},
      L = gardes().map((x) => Object.assign({}, x));
    Q.forEach((q) => {
      par[q.id] = q;
    });
    L.forEach((x) => {
      if (x.envoi && par[x.envoi]) {
        x.claude = par[x.envoi];
        delete par[x.envoi];
      }
    });
    Object.keys(par).forEach((k) => {
      const q = par[k];
      L.push({
        id: q.id,
        q: q.texte || q.question || '',
        at: q.date,
        rep: q.appareil && q.appareil.phrase ? q.appareil : null,
        envoi: q.id,
        claude: q
      });
    });
    return L.filter((x) => x.q).sort((a, b) => (String(a.at) < String(b.at) ? -1 : 1));
  }
  const heure = (at) => {
    const d = Date.now() - Date.parse(at);
    if (d < 6e4) return "à l'instant";
    if (d < 36e5) return 'il y a ' + Math.round(d / 6e4) + ' min';
    const t = new Date(at),
      j = new Intl.DateTimeFormat('en-CA', {timeZone: B().TZ}).format(t),
      h = t.toLocaleTimeString('fr-FR', {hour: 'numeric', minute: '2-digit', timeZone: B().TZ}).replace(':', ' h ');
    return (j === NEO.M.today ? "aujourd'hui" : B().fj(j)) + ' à ' + h;
  };

  // « et avant ? » ne veut rien dire tout seul : la question d'avant part avec elle
  const apresQuoi = (q, r, prec) => {
      if (!prec || (r && !(r.cadre || {}).suivi) || q.split(/\s+/).length > 6) return '';
      return String(prec.q || C().nommer(prec) || '')
        .replace(/<[^>]*>/g, '')
        .slice(0, 120);
    },
    texteDe = (x) => (x.apres ? x.q + ' (juste après : « ' + x.apres + ' »)' : x.q);

  /* ---------- la première vitesse ---------- */
  function poser(q, prec) {
    q = String(q || '').trim();
    if (!q) return null;
    const t0 = performance.now(),
      avant = prec === undefined ? S.cadre : prec,
      r = C().demander(q, avant),
      ms = Math.max(1, Math.round(performance.now() - t0)),
      d = doute(q, r || null);
    if (r && r.ecran) {
      S.cadre = null;
      ouvrirEcran(r.ecran);
      return r;
    }
    const x = {
      id: 'c' + Date.now().toString(36),
      q: q.slice(0, 400),
      at: new Date().toISOString(),
      rep: r ? Object.assign(resume(q, r), {ms}) : null,
      doute: d || undefined,
      apres: apresQuoi(q, r, avant) || undefined
    };
    S.vif = {id: x.id, r};
    S.cadre = r ? r.cadre : null;
    S.tout = false;
    garder(x);
    dessiner(x.id);
    if ((d && (d.k === 'inconnu' || d.k === 'avis' || NEO.ls('conv-tout') === 1)) || (!d && NEO.ls('conv-tout') === 1)) relire(x.id);
    return r;
  }
  const ouvrirEcran = (x) => NEO.ouvrirEcran(x);

  /* ---------- la deuxième vitesse ---------- */
  async function relire(id) {
    // la question part avec la première réponse : Claude sait ce que tu as déjà lu
    const x = gardes().find((y) => y.id === id),
      b = B();
    if (!x || x.envoi || S.envoi.has(id)) return;
    S.envoi.add(id);
    dessiner();
    const r = await b.envoyer('question', {
      texte: texteDe(x),
      appareil: Object.assign({}, x.rep || {phrase: '', compris: 'question pas comprise'}, x.doute ? {doute: x.doute.t} : {})
    });
    S.envoi.delete(id);
    const ev = b
        .evLocal()
        .slice()
        .reverse()
        .find((y) => y.type === 'question' && y.data && y.data.texte === texteDe(x)),
      g = gardes().find((y) => y.id === id) || x;
    if (r.ok && ev) {
      g.envoi = ev.id;
      garder(g);
      if (b.suivreReponses) b.suivreReponses();
    } else if (!r.ok) b.toast(b.bilanEnvoi(r, ''));
    dessiner();
  }
  // une question posée ailleurs (la feuille « Demander ») rejoint le fil avec la réponse que tu as sous les yeux, puis part chez Claude
  async function confier(q, r, avant) {
    q = String(q || '').trim();
    if (!q) return {ok: false};
    const x = {
      id: 'c' + Date.now().toString(36),
      q: q.slice(0, 400),
      at: new Date().toISOString(),
      rep: r ? Object.assign(resume(q, r), {ms: Math.max(1, Math.round(r.ms || 1))}) : null,
      doute: doute(q, r || null) || undefined,
      apres: (!r && apresQuoi(q, null, avant)) || undefined
    };
    S.vif = {id: x.id, r: r || null};
    garder(x);
    await relire(x.id);
    const g = gardes().find((y) => y.id === x.id);
    return {ok: !!(g && g.envoi), id: x.id};
  }

  /* ---------- apprendre un mot ---------- */
  function apprendre(mot, sens, id) {
    // « clopes » veut dire tabac : retenu dans tes réglages, donc sur tous tes appareils
    const R = REG();
    if (!R || !mot || !sens) return;
    R.set('mots', Object.assign({}, R.get('mots', {}), {[NEO.plat(mot)]: sens}));
    if (window.CERVEAU.oublier) window.CERVEAU.oublier();
    B().toast('Retenu : « ' + mot + ' » veut dire ' + sens + '.');
    const x = gardes().find((y) => y.id === id);
    if (!x) return;
    const r = C().demander(x.q, null),
      d = doute(x.q, r);
    x.rep = r ? Object.assign(resume(x.q, r), {ms: Math.max(1, Math.round(r.ms || 1))}) : null;
    x.doute = d || undefined;
    S.vif = {id, r};
    S.cadre = r ? r.cadre : null;
    garder(x);
    dessiner(id);
  }
  const sensPossibles = () =>
    Object.values(NEO.base(NEO.M).cats)
      .filter((g) => g.dep > 0 && g.nom !== 'À identifier')
      .sort((p, q) => q.nb - p.nb)
      .map((g) => g.nom);
  function choixDuSens(x) {
    // les six postes où tu paies le plus souvent, puis tous
    const L = sensPossibles(),
      tout = S.sens === x.id,
      vus = tout ? L : L.slice(0, 6),
      mot = x.doute.L[0];
    return (
      '<div class="co-sens"><p>' +
      T('« ' + mot + " », c'est quoi pour toi ?") +
      '</p>' +
      vus
        .map(
          (s) =>
            '<button type="button" data-act="co-mot" data-id="' +
            x.id +
            '" data-m="' +
            e(mot) +
            '" data-s="' +
            e(s) +
            '">' +
            e(s) +
            '</button>'
        )
        .join('') +
      (tout || L.length <= 6
        ? ''
        : '<button type="button" class="co-plus" data-act="co-postes" data-id="' +
          x.id +
          '">Les ' +
          (L.length - 6) +
          ' autres postes</button>') +
      '</div>'
    );
  }

  /* ---------- le dessin ---------- */
  // trois faits, une ligne chacun : dans une conversation, le détail complet reste à un doigt. Un fait qui alerte passe devant
  const faits = (L) => {
    const A = (L || [])
      .slice()
      .sort((p, q) => (q[3] ? 1 : 0) - (p[3] ? 1 : 0))
      .slice(0, 3);
    return A.length
      ? '<dl class="co-faits">' +
          A.map(
            (k) =>
              '<div class="' +
              (k[3] || '') +
              '"><dt>' +
              k[0] +
              (k[2] ? '<small>' + k[2] + '</small>' : '') +
              '</dt><dd>' +
              k[1] +
              '</dd></div>'
          ).join('') +
          '</dl>'
      : '';
  };
  function corps(r, seul, court) {
    if (seul) return '<p class="co-sans">Sans ce mot : ' + r.phrase + '</p>';
    if (court) return '<p class="co-phrase">' + r.phrase + '</p>';
    const g = r.graph || (r.ligne ? {t: 'ligne', i0: r.ligne[0], i1: r.ligne[1], sel: r.jour ? NEO.T.idx(r.jour) : null} : null);
    return '<p class="co-phrase">' + r.phrase + '</p>' + (g ? '<div class="co-graphe">' + NEO.graphe(g) + '</div>' : '') + faits(r.cles);
  }
  function vitesse1(x, vif) {
    const c = x.claude,
      corrige = c && c.reponse && c.verdict === 'corrige';
    let h =
      '<div class="co-v co-v1' +
      (x.doute ? ' doute' : '') +
      (corrige ? ' barre' : '') +
      '"><em>' +
      NEO.svg(IC.vite, 16) +
      (corrige ? 'Première réponse, corrigée' : 'Ton appareil' + (x.rep && x.rep.ms ? ', en ' + x.rep.ms + ' ms' : '')) +
      '</em>';
    // un mot inconnu passe avant le chiffre : sans lui, la réponse parle peut-être d'autre chose
    const mot = x.doute && x.doute.k === 'mots',
      avis = x.doute && x.doute.k === 'avis',
      seul = mot && !(vif && vif.r && vif.r.cadre && vif.r.cadre.ents.length);
    if (vif && vif.r) {
      if (!vif.corps) vif.corps = corps(vif.r, seul, avis);
      if (!seul) h += vif.corps;
    } else if (x.rep && !mot) h += '<p class="co-phrase">' + T(x.rep.phrase) + '</p>';
    if (x.doute) {
      h += '<p class="co-doute">' + T(x.doute.t) + '</p>';
      if (mot && !(vif && vif.r) && x.rep) h += '<p class="co-sans">' + T('Sans ce mot : ' + x.rep.phrase) + '</p>';
      if (seul && vif && vif.r) h += vif.corps;
      if (mot && !x.envoi) h += choixDuSens(x);
    }
    if (vif && vif.r) {
      h +=
        '<div class="co-suites">' +
        (avis || seul ? [] : vif.r.suites || [])
          .slice(0, 3)
          .map((s, k) => '<button type="button" data-act="co-suite" data-k="' + k + '">' + e(s[0]) + '</button>')
          .join('') +
        '<button type="button" data-act="co-detail" data-id="' +
        x.id +
        '">' +
        (avis ? 'Voir les chiffres' : 'Tout le détail') +
        '</button></div>';
    } else if (x.rep)
      h +=
        '<div class="co-suites"><button type="button" data-act="co-refaire" data-id="' +
        x.id +
        '">' +
        (Date.now() - Date.parse(x.at) < 36e5 ? 'Rouvrir le calcul' : 'Refaire avec les chiffres du jour') +
        '</button></div>';
    return h + '</div>';
  }
  function vitesse2(x) {
    const c = x.claude,
      b = B(),
      bt = (act, t, fort) =>
        '<button type="button" class="d-bt' + (fort ? ' fort' : '') + '" data-act="' + act + '" data-id="' + x.id + '">' + t + '</button>';
    const cadre = (cl, em, corps) => '<div class="co-v co-v2 ' + cl + '"><em>' + NEO.svg(IC.claude, 16) + em + '</em>' + corps + '</div>';
    if (c && c.reponse) {
      const v = VERDICT[c.verdict],
        neuf = S.vus && !S.vus.has(x.id);
      return cadre(
        'dit ' + (v ? c.verdict : 'complete') + (neuf ? ' neuf' : ''),
        'Claude' + (c.repondu_le ? ', ' + heure(c.repondu_le) : ''),
        (v && x.rep ? '<span class="co-tampon">' + NEO.svg(v[1], 16) + v[0] + '</span>' : '') +
          (c.change ? '<p class="co-change">' + T(c.change) + '</p>' : '') +
          String(c.reponse)
            .split(/\n+/)
            .filter(Boolean)
            .map((p) => '<p>' + T(p) + '</p>')
            .join('')
      );
    }
    if (S.envoi.has(x.id)) return cadre('attente', 'Claude', '<p>La question part…</p>');
    if (x.envoi) {
      const age = Date.now() - Date.parse(x.at),
        h = b.prochainPassage(),
        panne = c && c.erreur_rapide && c.erreur_code !== 'cle_absente',
        vite = !panne && !b.sansCle() && age < 10 * 6e4;
      return cadre(
        'attente' + (vite ? ' vite' : ''),
        vite ? 'Claude relit' : 'Claude relira vers ' + h,
        '<p>' +
          (vite
            ? 'Il a ta question et la réponse ci-dessus. Compte 2 à 3 minutes.'
            : (panne ? T("La réponse rapide n'a pas marché : " + c.erreur_rapide + '. ') : '') +
              "Il aura ta question, la réponse ci-dessus et tous tes chiffres. Sa réponse s'affichera ici.") +
          '</p>' +
          (vite ? '<i class="co-onde"></i>' : '')
      );
    }
    if (x.doute)
      return cadre('libre', 'Claude peut trancher', '<div class="d-boutons">' + bt('co-relire', 'Demander à Claude', 1) + '</div>');
    return cadre(
      'sur',
      'Calcul exact' + (x.rep && x.rep.n > 1 ? ' sur ' + b.plural(x.rep.n, 'opération') : ''),
      '<div class="d-boutons">' + bt('co-relire', "Avoir quand même l'avis de Claude") + '</div>'
    );
  }
  const echange = (x) => {
    const c = x.claude,
      vif = S.vif && S.vif.id === x.id ? S.vif : null,
      un = x.rep || x.doute || vif ? vitesse1(x, vif) : '',
      deux = vitesse2(x);
    return (
      '<article class="co-e" data-id="' +
      e(x.id) +
      '"><p class="co-moi">' +
      T(x.q) +
      '<small>' +
      heure(x.at) +
      '</small></p><div class="co-r">' +
      (c && c.reponse && c.verdict === 'corrige' ? deux + un : un + deux) +
      '</div></article>'
    );
  };
  function dessiner(vers) {
    const z = $('co-fil');
    if (!z) return;
    const L = fil(),
      vues = S.tout ? L : L.slice(-3),
      cache = L.length - vues.length;
    if (!S.vus)
      S.vus = new Set(
        L.filter((x) => x.claude && x.claude.reponse && Date.now() - Date.parse(x.claude.repondu_le || 0) > 3 * 36e5).map((x) => x.id)
      );
    const h =
      (cache > 0
        ? '<button type="button" class="n-lien co-avant" data-act="co-avant">Voir ' +
          (cache > 1 ? 'les ' + cache + ' échanges' : "l'échange") +
          " d'avant</button>"
        : '') + vues.map(echange).join('');
    if (h !== S.html) {
      z.innerHTML = h;
      S.html = h;
    }
    vues.forEach((x) => {
      if (x.claude && x.claude.reponse) S.vus.add(x.id);
    });
    $('co-idees').hidden = L.length > 0 && !!S.vif;
    if (vers)
      NEO.glisser(() => {
        const a = $('co-fil') && $('co-fil').querySelector('[data-id="' + vers + '"]');
        return a ? a.getBoundingClientRect().top + scrollY - 76 : scrollY;
      }); // l'échange est recherché à chaque image : le fil peut être redessiné pendant le trajet
  }
  const IDEES = () => {
    const M = NEO.M,
      L = [
        'Pourquoi je suis souvent à découvert ?',
        "Combien par jour jusqu'à la paye ?",
        'Combien en essence cette année ?',
        "Est-ce que je dois changer d'assurance ?",
        'Quoi de neuf dehors ?'
      ];
    return M.fdm.reste < 0 ? ["Comment tenir jusqu'à la paye ?"].concat(L) : L;
  };
  function rendre(el) {
    S.el = el;
    if (!$('co-fil') || !el.contains($('co-fil'))) {
      S.html = null;
      el.innerHTML =
        '<div class="n-carte co"><h2>Parle à ton agent</h2><p class="n-note">Ton appareil répond tout de suite et te dit s\'il est sûr. S\'il doute, ou s\'il faut un avis, Claude relit et corrige.</p>' +
        '<div class="co-fil" id="co-fil" role="log" aria-label="Conversation"></div><div class="co-idees" id="co-idees">' +
        IDEES()
          .map((q) => '<button type="button" data-act="co-idee">' + e(q) + '</button>')
          .join('') +
        '</div>' +
        '<form class="co-barre" id="co-form"><input id="co-q" type="text" autocomplete="off" enterkeyhint="send" maxlength="400" aria-label="Ta question" placeholder="Écris comme tu parles"><button type="submit" aria-label="Envoyer">' +
        NEO.svg(IC.part, 24) +
        '</button></form>' +
        '<button type="button" class="co-regle" role="switch" data-act="co-tout" aria-checked="' +
        (NEO.ls('conv-tout') === 1) +
        '"><span><b>Claude relit tout</b><small>Sinon, seulement quand il y a un doute ou un avis à donner</small></span><i></i></button></div>';
      $('co-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const i = $('co-q'),
          q = i.value;
        if (!q.trim()) {
          i.focus();
          return;
        }
        i.value = '';
        if (innerWidth < 900) i.blur();
        poser(q);
        i.placeholder = 'Et ensuite ?';
      });
    }
    dessiner();
  }
  // ce que Claude t'apprend sur tes propres mots, une seule fois par réponse
  function lecons() {
    const R = REG(),
      Q = (NEO.M && NEO.M.D.questions) || [];
    if (!R) return;
    const M0 = R.get('mots', {}),
      M1 = Object.assign({}, M0),
      cats = NEO.base(NEO.M).cats,
      vus = R.get('mots_vus', []);
    let ch = false;
    Q.forEach((q) => {
      if (!Array.isArray(q.apprend) || vus.includes(q.id)) return;
      q.apprend.slice(0, 3).forEach((a) => {
        const m = NEO.plat(a && a.mot);
        if (m && m.length > 1 && cats[a.sens] && !M1[m]) {
          M1[m] = a.sens;
          ch = true;
        }
      });
      vus.push(q.id);
    });
    if (ch) {
      R.set('mots_vus', vus.slice(-60));
      R.set('mots', M1);
    }
  }
  NEO.apres.push(() => {
    try {
      lecons();
    } catch (x) {
      console.error('leçons', x);
    }
    if ($('co-fil')) dessiner();
  });
  setInterval(() => {
    if ($('co-fil') && NEO.espace === 'agent' && !document.hidden && fil().some((x) => x.envoi && !(x.claude && x.claude.reponse)))
      dessiner();
  }, 3e4);

  NEO.module('agent', {
    id: 'conversation',
    ordre: 3,
    large: true,
    haut: 520,
    rendre: (el) => {
      rendre(el);
    }
  });
  NEO.conversation = {
    poser,
    doute,
    relire,
    confier,
    fil,
    apprendre,
    resume,
    etat: S,
    ouvrir: (q) => {
      NEO.fermer(() => {
        NEO.aller('agent');
        const f = () => {
          const z = $('b-conversation');
          if (z) NEO.glisser(() => z.getBoundingClientRect().top + scrollY - 70);
          if (q) poser(q, null);
        };
        setTimeout(f, 60);
      });
    }
  };
  Object.assign(NEO.ACTES, {
    'co-idee': (b) => poser(b.textContent, null),
    'co-suite': (b) => {
      const v = S.vif,
        s = v && v.r && v.r.suites[+b.dataset.k];
      if (!s) return;
      const r = C().repondre(s[1]);
      if (!r) return;
      if (r.ecran) {
        ouvrirEcran(r.ecran);
        return;
      }
      const x = {
        id: 'c' + Date.now().toString(36),
        q: s[0],
        at: new Date().toISOString(),
        rep: Object.assign(resume(s[0], r), {ms: Math.max(1, Math.round(r.ms || 1))})
      };
      S.vif = {id: x.id, r};
      S.cadre = r.cadre;
      garder(x);
      dessiner(x.id);
    },
    'co-detail': (b) => {
      const x = gardes().find((y) => y.id === b.dataset.id),
        v = S.vif && S.vif.id === b.dataset.id ? S.vif.r : null;
      if (v) NEO.demander(x ? x.q : '', v.cadre);
      else if (x) NEO.demander(x.q);
    },
    'co-refaire': (b) => {
      const x = gardes().find((y) => y.id === b.dataset.id) || fil().find((y) => y.id === b.dataset.id);
      if (x) poser(x.q, null);
    },
    'co-relire': (b) => relire(b.dataset.id),
    'co-mot': (b) => apprendre(b.dataset.m, b.dataset.s, b.dataset.id),
    'co-postes': (b) => {
      S.sens = b.dataset.id;
      dessiner();
    },
    'co-avant': () => {
      S.tout = true;
      dessiner();
    },
    'co-tout': (b) => {
      const v = NEO.ls('conv-tout') === 1 ? 0 : 1;
      NEO.ls('conv-tout', v);
      b.setAttribute('aria-checked', String(v === 1));
    },
    conversation: (b) => NEO.conversation.ouvrir(b.dataset.q)
  });
})();
