'use strict';
/* Notre discussion, dans la page : une fenêtre qui s'ouvre de partout, plein écran sur téléphone, à côté de tes chiffres sur ordinateur.
   Ton message part dans ton dépôt privé, ce qui réveille Claude en quelques secondes. Ses réponses, ses questions et l'avancement de son travail
   reviennent dans discussion.json, que cette page relit. Aucun état n'est joué : « lu », « écrit », l'avancement et les heures viennent de ce fichier. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    C = () => NEO.conversation,
    $ = (id) => document.getElementById(id);
  if (!NEO || !NEO.conversation) return;
  const e = (s) => B().esc(s),
    T = (s) => NEO.texte(s),
    html = document.documentElement,
    large = () => innerWidth >= 900;
  const IC = {
    photo:
      '<path d="M4 8.500a2 2 0 012-2h1.800l1.400-2h5.600l1.400 2H18a2 2 0 012 2V17a2 2 0 01-2 2H6a2 2 0 01-2-2z"/><circle cx="12" cy="12.700" r="3.400"/>',
    viser:
      '<circle cx="12" cy="12" r="7"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    part: '<path d="M12 19V5.500M6 11l6-6 6 6"/>',
    bas: '<path d="M6 9.500l6 6 6-6"/>',
    menu: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.200"/>',
    vite: '<path d="M13 3L5 13.500h5.500L10 21l8.500-11H13z"/>',
    question: '<path d="M9.200 9a3 3 0 115 2.300c-1.200 1-2.200 1.500-2.200 3.200M12 18.200v.1"/>'
  };
  // le visage de Claude dans ta ville : une tour, et ses fenêtres allumées
  const TOUR =
    '<svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="11" fill="#2c2459"/><path d="M4 30V20h6v10zM26 30V17h6v13z" fill="#453a80"/><path d="M11 30V8.500L18 5l7 3.500V30z" fill="#6f5cc4"/><g fill="#ffd36a"><rect x="13.600" y="11" width="3" height="3.400" rx=".6"/><rect x="19.400" y="11" width="3" height="3.400" rx=".6"/><rect x="13.600" y="16.600" width="3" height="3.400" rx=".6"/><rect x="19.400" y="16.600" width="3" height="3.400" rx=".6"/><rect x="13.600" y="22.200" width="3" height="3.400" rx=".6"/><rect x="19.400" y="22.200" width="3" height="3.400" rx=".6"/></g></svg>';

  const Z = {
    D: NEO.ls('budget-disc') || null,
    vu: NEO.ls('budget-disc-vu') || '',
    ouvert: false,
    photos: [],
    vise: null,
    minuteur: 0,
    lecture: 0,
    urls: {},
    blobs: {}
  };
  const tps = (at) => Date.parse(at) || 0;
  const messages = () => (Z.D && Array.isArray(Z.D.messages) && Z.D.messages) || [],
    lu = (ref) => (Z.D && Z.D.lu && Z.D.lu[ref]) || '';

  /* ---------- lire discussion.json : GitHub répond « rien de neuf » en un mot, sans rien compter ---------- */
  async function lire() {
    const b = B();
    if (!b || !b.direct()) return false;
    Z.lecture = Date.now();
    try {
      const si = Z.D && NEO.ls('budget-disc-e'),
        r = await b.gh('/contents/discussion.json?ref=' + b.DEPOT.branch, si ? {si} : null, null, true);
      if (r.status === 304 || !r.ok) return false;
      const t = await r.text(),
        D = JSON.parse(t);
      if (!D || !Array.isArray(D.messages)) return false;
      const avant = JSON.stringify(Z.D);
      Z.D = D;
      NEO.ls('budget-disc', D);
      NEO.ls('budget-disc-e', (r.headers && r.headers.get && r.headers.get('etag')) || '');
      return avant !== JSON.stringify(D);
    } catch (x) {
      return false;
    }
  }
  const attente = () =>
    C()
      .fil()
      .filter((x) => x.envoi && !(x.claude && x.claude.reponse) && Date.now() - tps(x.at) < 36e5);
  // plus un message attend, plus la page regarde souvent ; cachée, elle ne regarde plus du tout
  async function battre(vite) {
    clearTimeout(Z.minuteur);
    if (document.hidden) return;
    if (vite !== 1 && (await lire())) {
      const b = B();
      if (b.suivreReponses) b.suivreReponses(); // une réponse vient avec ce fichier
      C().dessiner();
    }
    if (B() && B().enAttente && B().enAttente())
      B()
        .renvoyer()
        .then((k) => k && B().refaireAuCalme()); // le réseau n'annonce pas toujours son retour
    const A = NEO.M ? attente() : [],
      frais = A.some((x) => Date.now() - tps(x.at) < 15 * 6e4);
    clearTimeout(Z.minuteur);
    Z.minuteur = setTimeout(battre, frais ? 8000 : A.length || Z.ouvert ? 25000 : 90000);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - Z.lecture > 4000) battre();
  });
  addEventListener('online', () => battre());

  /* ---------- le texte de Claude : gras, listes et liens, rien d'autre ---------- */
  function versLien(u) {
    if (/^https:\/\/[^\s"'<>]+$/.test(u)) return ['<a href="' + e(u) + '" target="_blank" rel="noopener">', '</a>'];
    const m = /^#([ecda]):([\w-]+)$/.exec(u); // #e:futur un espace, #c:meteo une carte, #d:ops un écran détaillé, #a:palette un outil
    return m
      ? ['<button type="button" class="di-lien" data-act="di-va" data-k="' + m[1] + '" data-v="' + m[2] + '">', '</button>']
      : ['', ''];
  }
  const enLigne = (s) => {
    const G = [];
    s = String(s).replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (m, a, u) => {
      G.push([a, versLien(u)]);
      return '\u0001' + (G.length - 1) + '\u0002';
    });
    return T(s)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\u0001(\d+)\u0002/g, (m, k) => G[k][1][0] + T(G[k][0]) + G[k][1][1]);
  };
  function md(t) {
    let h = '',
      l = '';
    const fin = () => {
      if (l) h += '</' + l + '>';
      l = '';
    };
    String(t || '')
      .split(/\n+/)
      .forEach((s) => {
        const m = /^\s*(?:([-•])|(\d+)[.)])\s+(.*)$/.exec(s);
        if (!s.trim()) return;
        if (!m) {
          fin();
          h += '<p>' + enLigne(s.trim()) + '</p>';
          return;
        }
        const g = m[1] ? 'ul' : 'ol';
        if (l !== g) {
          fin();
          h += '<' + g + (g === 'ol' && m[2] !== '1' ? ' start="' + m[2] + '"' : '') + '>';
          l = g;
        }
        h += '<li>' + enLigne(m[3]) + '</li>';
      });
    fin();
    return h;
  }
  const net = (t, n) => {
    const s = String(t || '')
      .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, '$1')
      .replace(/\*\*/g, '')
      .replace(/(^|\n)\s*(?:[-•]|\d+[.)])\s+/g, '$1') // sur une seule ligne, un tiret de liste ne veut plus rien dire
      .replace(/\s+/g, ' ')
      .trim();
    return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s;
  };

  /* ---------- les photos : réduites ici, gardées sur l'appareil, rangées dans ton dépôt privé avant le message qui en parle ---------- */
  const COFFRE = () => (window.caches ? caches.open('budget-photos') : Promise.reject(new Error('pas de réserve'))),
    cle = (p) => location.origin + '/photos/' + p;
  async function garderPhoto(p, blob) {
    Z.blobs[p] = blob;
    Z.urls[p] = URL.createObjectURL(blob);
    try {
      await (await COFFRE()).put(cle(p), new Response(blob));
    } catch (x) {}
  }
  const type = (p) => ({png: 'image/png', webp: 'image/webp', gif: 'image/gif'})[(/\.(\w+)$/.exec(p) || [])[1]] || 'image/jpeg';
  async function ouvrirPhoto(p) {
    if (Z.blobs[p]) return Z.blobs[p];
    let blob = null;
    try {
      const r = await (await COFFRE()).match(cle(p));
      if (r) blob = await r.blob();
    } catch (x) {}
    if (!blob) {
      const r = await B().gh('/contents/' + p + '?ref=' + B().DEPOT.branch, null, null, true);
      if (!r.ok) throw new Error('photo ' + r.status);
      blob = new Blob([await r.arrayBuffer()], {type: type(p)});
    }
    await garderPhoto(p, blob);
    return blob;
  }
  const photo = async (p) => {
    await ouvrirPhoto(p);
    return Z.urls[p];
  };
  // appelée juste avant l'envoi du message, dans la même file : quand Claude lit, les photos sont déjà là
  async function photosDabord(L) {
    const faites = NEO.ls('budget-photos-ok') || [];
    for (const p of L) {
      if (faites.includes(p)) continue;
      try {
        const blob = await ouvrirPhoto(p),
          b64 = await new Promise((ok, non) => {
            const f = new FileReader();
            f.onload = () => ok(String(f.result).split(',')[1]);
            f.onerror = non;
            f.readAsDataURL(blob);
          }),
          r = await B().gh('/contents/' + p, {
            method: 'PUT',
            body: JSON.stringify({message: 'Photo de la discussion', content: b64, branch: B().DEPOT.branch})
          });
        if (!r.ok && r.status !== 422) return {ok: false, why: 'la photo ne passe pas (erreur ' + r.status + ')'};
        faites.push(p);
        NEO.ls('budget-photos-ok', faites.slice(-60));
      } catch (x) {
        return {ok: false, why: 'pas de réseau'};
      }
    }
    return {ok: true};
  }
  if (B()) B().photosDabord = photosDabord;
  function remplirPhotos(z) {
    z.querySelectorAll('img[data-p]').forEach((i) => {
      // une photo qui s'ouvre pousse le fil : si tu étais en bas, tu y restes
      if (!i._suit) {
        i._suit = true;
        const bas = C().colle(z);
        i.addEventListener('load', () => {
          if (bas || Date.now() < (C().etat.suit || 0)) z.scrollTop = z.scrollHeight;
        });
      }
      if (i.getAttribute('src')) return;
      const p = i.dataset.p;
      if (Z.urls[p]) {
        i.src = Z.urls[p];
        return;
      }
      if (i._va) return;
      i._va = true;
      photo(p).then(
        (u) => (i.src = u),
        () => {
          i._va = false;
          i.closest('.di-ph').classList.add('manque');
        }
      );
    });
  }
  const images = (L) =>
    (L || []).length
      ? '<span class="di-phs n' +
        Math.min(3, L.length) +
        '">' +
        L.map(
          (p, k) =>
            '<button type="button" class="di-ph" data-act="di-voir" data-p="' +
            e(p) +
            '" aria-label="Agrandir la photo ' +
            (k + 1) +
            '"><img data-p="' +
            e(p) +
            '" alt=""' +
            (Z.urls[p] ? ' src="' + Z.urls[p] + '"' : '') +
            '></button>'
        ).join('') +
        '</span>'
      : '';
  // ce qui accompagne ton message : photos, et ce que tu as montré du doigt
  const pieces = (x) =>
    images(x.photos) +
    (x.vise
      ? '<span class="di-vise">' +
        NEO.svg(IC.viser, 16) +
        '<span>' +
        e(x.vise.titre || '') +
        (x.vise.dit ? ' : ' + T(x.vise.dit) : '') +
        '</span></span>'
      : '');

  /* ---------- un message écrit par Claude de lui-même, ou repris de notre discussion d'avant ---------- */
  function pris(m) {
    if (m.choix.pris != null) return m.choix.pris;
    const x = C()
      .fil()
      .filter((y) => y.choix && y.choix.id === m.id)
      .pop();
    return x ? x.choix.k : null;
  }
  function bulle(m) {
    const h = m.quand || C().heureDe(m.at) + (m.extrait ? ', extrait' : ''); // repris d'avant : l'heure n'est donnée que si je la connais
    if (m.de === 'toi')
      return (
        '<article class="co-e"><div class="co-moi">' +
        pieces(m) +
        (m.t ? '<p>' + T(m.t).replace(/\n/g, '<br>') + '</p>' : '') +
        '<small>' +
        e(h) +
        '</small></div></article>'
      );
    let ch = '';
    if (m.choix) {
      const p = pris(m);
      ch =
        '<div class="di-choix' +
        (p != null ? ' pris' : '') +
        '">' +
        (m.choix.o || [])
          .map(
            (o, k) =>
              '<button type="button" data-act="di-choix" data-id="' +
              e(m.id) +
              '" data-k="' +
              k +
              '" class="' +
              (p === k ? 'oui' : '') +
              '"' +
              (p != null ? ' disabled' : '') +
              '><b>' +
              T(o.t) +
              (k === m.choix.reco && p == null ? '<i>conseillé</i>' : '') +
              '</b>' +
              (o.c ? '<small>' + T(o.c) + '</small>' : '') +
              '</button>'
          )
          .join('') +
        '</div>';
    }
    return (
      '<article class="co-e di-elle"><div class="di-b' +
      (tps(m.at) > tps(Z.vu0 || Z.vu) && !m.resume ? ' neuf' : '') +
      '"><em><span class="di-tour">' +
      TOUR +
      '</span>Claude, ' +
      e(h) +
      (m.resume ? '<i>résumé</i>' : '') +
      '</em>' +
      md(m.t) +
      images(m.photos) +
      ch +
      '</div></article>'
    );
  }
  // le tout début du fil : une rue, une fenêtre allumée par message
  function debut(L) {
    const n = L.length,
      G = [];
    let x = 6,
      g = 7;
    const al = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648;
    while (x < 300) {
      const l = 22 + Math.floor(al() * 16),
        ht = 26 + Math.floor(al() * 44);
      G.push([x, l, ht]);
      x += l + 5;
    }
    const F = [];
    G.forEach(([a, l, ht]) => {
      for (let y = 92 - ht + 7; y < 86; y += 9) for (let u = a + 5; u < a + l - 5; u += 7) F.push([u, y, al()]);
    });
    F.sort((p, q) => p[2] - q[2]);
    return (
      '<div class="di-debut"><svg viewBox="0 0 320 92" aria-hidden="true">' +
      G.map(([a, l, ht]) => '<rect x="' + a + '" y="' + (92 - ht) + '" width="' + l + '" height="' + ht + '" rx="2" fill="#2a2354"/>').join(
        ''
      ) +
      F.map(
        ([a, y], k) =>
          '<rect x="' + a + '" y="' + y + '" width="3.400" height="4.600" rx=".6" fill="' + (k < n ? '#ffd36a' : '#40367a') + '"/>'
      ).join('') +
      '</svg><p>' +
      (n
        ? "C'est ici que tout a commencé" +
          (L[0] ? ', le ' + B().fj(new Date(tps(L[0].at) - 4 * 36e5).toISOString().slice(0, 10)) : '') +
          '.'
        : 'Écris-moi comme tu me parles : une question, une idée, un reproche, une photo.') +
      '<small>' +
      (n ? B().plural(n, 'message') + ', une fenêtre allumée chacun. ' : '') +
      'Tout reste dans ton dépôt privé.</small></p></div>'
    );
  }

  /* ---------- où en est Claude ---------- */
  const cours = () => {
    const E = Z.D && Z.D.encours;
    return E && Array.isArray(E.L) && E.L.length && Date.now() - tps(E.maj) < 6 * 36e5 ? E : null;
  };
  const compte = (E) => [E.L.filter((x) => x[0] === 'fait').length, E.L.length];
  function presence() {
    const A = attente(),
      E = cours();
    if (A.some((x) => lu(x.envoi))) return 'Écrit sa réponse';
    if (A.length) return 'Prévenu, il arrive';
    if (E) return 'Au travail sur ta page';
    return 'Un message le réveille en quelques secondes';
  }
  function bandeau() {
    const E = cours(),
      z = $('di-cours');
    if (!z) return;
    z.hidden = !E;
    if (!E) return;
    const [n, N] = compte(E),
      ici = E.L.find((x) => x[0] === 'cours'),
      h =
        '<button type="button" data-act="di-cours" aria-expanded="' +
        !!Z.detail +
        '"><span class="di-jauge"><i style="transform:scaleX(' +
        (n / N).toFixed(3) +
        ')"></i></span><b>' +
        n +
        ' sur ' +
        N +
        '</b><span>' +
        T(ici ? net(ici[1], 90) : E.titre) +
        '</span>' +
        NEO.svg(IC.bas, 18) +
        '</button>' +
        (Z.detail
          ? '<ol>' +
            E.L.map(
              (x) =>
                '<li class="' + x[0] + '">' + (x[0] === 'fait' ? NEO.svg(NEO.IC.ok, 16) : '<i></i>') + '<span>' + T(x[1]) + '</span></li>'
            ).join('') +
            '</ol><p class="n-note">Mis à jour ' +
            e(C().heure(E.maj)) +
            '</p>'
          : '');
    if (z._h !== h) {
      z.innerHTML = h;
      z._h = h;
    }
  }
  // les questions que Claude t'a posées et qui attendent encore : une réponse, un doigt
  const ouvertes = () => ((NEO.M && NEO.M.D.apprendre) || []).filter((q) => q.statut === 'en attente');
  const choixDe = (q) => {
    if (Array.isArray(q.choix)) return q.choix;
    try {
      return JSON.parse(q.choix) || [];
    } catch (x) {
      return [];
    }
  };
  function demandes() {
    const z = $('di-demande'),
      Q = ouvertes();
    if (!z) return;
    z.hidden = !Q.length;
    if (!Q.length) return;
    const q = Q[0],
      h =
        '<button type="button" class="di-dt" data-act="di-demande" aria-expanded="' +
        !!Z.demande +
        '">' +
        NEO.svg(IC.question, 18) +
        '<span>' +
        (Q.length > 1 ? B().plural(Q.length, 'question') + " t'attendent" : "Une question t'attend") +
        '</span>' +
        NEO.svg(IC.bas, 18) +
        '</button>' +
        (Z.demande
          ? '<div class="di-dq"><b>' +
            T(q.question) +
            '</b><p>' +
            T(q.pourquoi || '') +
            '</p><div>' +
            choixDe(q)
              .map((c) => '<button type="button" data-act="di-repond" data-id="' + e(q.id) + '">' + e(c) + '</button>')
              .join('') +
            '</div></div>'
          : '');
    if (z._h !== h) {
      z.innerHTML = h;
      z._h = h;
    }
  }

  /* ---------- la fenêtre ---------- */
  const COQUE =
    '<header class="di-tete" id="di-tete"><span class="di-tour">' +
    TOUR +
    '</span><div><h2>Claude</h2><p id="di-etat" role="status"></p></div><button type="button" class="n-rond" data-act="di-menu" aria-label="Comment ça marche, réglages">' +
    NEO.svg(IC.menu, 22) +
    '</button><button type="button" class="n-rond" data-act="di-fermer" aria-label="Fermer la discussion">' +
    NEO.svg(NEO.IC.croix, 20) +
    '</button></header><div class="di-cours" id="di-cours" hidden></div><div class="di-menu" id="di-menu" hidden></div>' +
    '<div class="co-fil" id="co-fil" role="log" tabindex="0" aria-label="Notre discussion"></div>' +
    '<div class="di-pied"><div class="di-demande" id="di-demande" hidden></div><div class="di-rang"><button type="button" class="di-desc" id="di-desc" data-act="di-desc" aria-label="Aller au dernier message" hidden>' +
    NEO.svg(IC.bas, 22) +
    '</button><div class="co-idees" id="co-idees"></div></div><p class="di-vif" id="di-vif" hidden></p><div class="di-joints" id="di-joints" hidden></div>' +
    '<form class="co-barre" id="co-form"><button type="button" class="di-plus" data-act="di-photo" aria-label="Ajouter une photo ou une capture">' +
    NEO.svg(IC.photo, 24) +
    '</button><textarea id="co-q" rows="1" maxlength="4000" autocomplete="off" aria-label="Ton message" placeholder="Écris à Claude"></textarea><button type="submit" aria-label="Envoyer">' +
    NEO.svg(IC.part, 24) +
    '</button></form><input type="file" id="di-fichier" accept="image/*" multiple hidden></div>';
  function monter() {
    let v = $('n-disc');
    if (v) return v;
    v = document.createElement('aside');
    v.id = 'n-disc';
    v.className = 'di co';
    v.hidden = true;
    v.setAttribute('aria-label', 'Notre discussion');
    v.innerHTML = COQUE;
    document.body.appendChild(v);
    v.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-act]');
      if (b && NEO.ACTES[b.dataset.act] && !b.disabled) {
        ev.preventDefault();
        ev.stopPropagation();
        NEO.ACTES[b.dataset.act](b, ev);
      }
    });
    const q = $('co-q'),
      f = $('co-fil');
    $('co-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      partir();
    });
    q.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && matchMedia('(hover: hover)').matches) {
        ev.preventDefault();
        partir();
      }
      ev.stopPropagation(); // les raccourcis de la page restent dehors
      if (ev.key === 'Escape') fermer();
    });
    q.addEventListener('input', () => {
      NEO.ls('budget-brouillon', q.value);
      hauteur();
      idees();
      clearTimeout(Z.tv);
      Z.tv = setTimeout(vif, 170);
    });
    q.addEventListener('paste', (ev) => {
      const L = [...((ev.clipboardData && ev.clipboardData.files) || [])].filter((x) => /^image\//.test(x.type));
      if (L.length) {
        ev.preventDefault();
        joindre(L);
      }
    });
    v.addEventListener('dragover', (ev) => ev.preventDefault());
    v.addEventListener('drop', (ev) => {
      ev.preventDefault();
      joindre([...((ev.dataTransfer && ev.dataTransfer.files) || [])].filter((x) => /^image\//.test(x.type)));
    });
    $('di-fichier').addEventListener('change', (ev) => {
      joindre([...ev.target.files]);
      ev.target.value = '';
    });
    f.addEventListener(
      'scroll',
      () => {
        const loin = !C().colle(f);
        if (loin !== Z.loin) $('di-desc').hidden = !(Z.loin = loin);
        // arrivé en haut, une fois le doigt et l'élan arrêtés : les messages d'avant viennent tout seuls
        clearTimeout(Z.haut);
        if (f.scrollTop < 260 && f.scrollHeight > f.clientHeight + 40)
          Z.haut = setTimeout(() => {
            if (f.scrollTop < 260 && f.querySelector('.co-avant')) NEO.ACTES['co-avant']();
          }, 150);
      },
      {passive: true}
    );
    tirer(v, $('di-tete'));
    return v;
  }
  // tirer l'en-tête vers le bas range la discussion
  function tirer(v, z) {
    let y0 = null,
      d = 0;
    z.addEventListener('pointerdown', (ev) => {
      if (large() || ev.target.closest('button')) return;
      y0 = ev.clientY;
      d = 0;
      v.style.transition = 'none';
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (x) {}
    });
    z.addEventListener('pointermove', (ev) => {
      if (y0 == null) return;
      d = Math.max(0, ev.clientY - y0);
      v.style.transform = 'translate3d(0,' + d + 'px,0)';
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      z.addEventListener(t, () => {
        if (y0 == null) return;
        y0 = null;
        v.style.transition = '';
        v.style.transform = '';
        if (d > 90) fermer();
      })
    );
  }
  const hauteur = () => {
    const q = $('co-q');
    if (!q) return;
    q.style.height = 'auto';
    q.style.height = Math.min(150, Math.max(46, q.scrollHeight)) + 'px';
  };
  // la réponse de ton appareil pendant que tu écris, quand il en est sûr
  function vif() {
    const z = $('di-vif'),
      q = $('co-q');
    if (!z || !q) return;
    const t = q.value.trim();
    let r = null;
    if (t.length > 7 && t.length < 160 && !Z.photos.length && !Z.vise) {
      try {
        r = window.CERVEAU.demander(t, C().etat.cadre);
        if (r && (r.ecran || r.choix || !r.phrase || C().doute(t, r) || C().pourQui(t, r, null) !== 'appareil')) r = null;
      } catch (x) {
        r = null;
      }
    }
    z.hidden = !r;
    if (r) z.innerHTML = NEO.svg(IC.vite, 16) + '<span>' + r.phrase + '</span>';
  }
  function idees() {
    const z = $('co-idees'),
      q = $('co-q');
    if (!z || !q) return;
    const der = C().fil().pop(),
      calme = !der || Date.now() - tps(der.at) > 10 * 6e4;
    z.hidden = !!q.value.trim() || Z.photos.length > 0 || !!Z.vise;
    if (z.hidden) return;
    const h =
      '<button type="button" class="di-montrer" data-act="di-viser">' +
      NEO.svg(IC.viser, 18) +
      'Montrer sur la page</button>' +
      (calme
        ? C()
            .idees()
            .slice(0, 4)
            .map((x) => '<button type="button" data-act="co-idee">' + e(x) + '</button>')
            .join('')
        : '');
    if (z._h !== h) {
      z.innerHTML = h;
      z._h = h;
    }
  }
  function joints() {
    const z = $('di-joints');
    if (!z) return;
    z.hidden = !Z.photos.length && !Z.vise;
    z.innerHTML =
      Z.photos
        .map(
          (p, k) =>
            '<span class="di-mini"><img src="' +
            p.url +
            '" alt=""><button type="button" data-act="di-oter" data-k="' +
            k +
            '" aria-label="Enlever la photo ' +
            (k + 1) +
            '">' +
            NEO.svg(NEO.IC.croix, 14) +
            '</button></span>'
        )
        .join('') +
      (Z.vise
        ? '<span class="di-vise">' +
          NEO.svg(IC.viser, 16) +
          '<span>' +
          e(Z.vise.titre) +
          (Z.vise.dit ? ' : ' + T(net(Z.vise.dit, 60)) : '') +
          '</span><button type="button" data-act="di-oter" data-k="vise" aria-label="Ne plus montrer">' +
          NEO.svg(NEO.IC.croix, 14) +
          '</button></span>'
        : '');
    idees();
  }
  async function joindre(L) {
    for (const f of L.slice(0, 6 - Z.photos.length)) {
      try {
        const r = await window.BUDGET_PLUS4_API.reduirePhoto(f),
          u = Uint8Array.from(atob(r.b64), (c) => c.charCodeAt(0)),
          blob = new Blob([u], {type: r.ext === 'jpg' ? 'image/jpeg' : f.type || 'image/jpeg'});
        Z.photos.push({blob, ext: r.ext, url: URL.createObjectURL(blob)});
      } catch (x) {
        B().toast("Cette photo ne s'ouvre pas.");
      }
    }
    joints();
    if ($('co-q')) $('co-q').focus();
  }
  function partir() {
    const q = $('co-q'),
      t = q.value.trim();
    if (!t && !Z.photos.length && !Z.vise) {
      q.focus();
      return;
    }
    const base = 'discussion/photos/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      photos = Z.photos.map((p, k) => {
        const c = base + '-' + (k + 1) + '.' + p.ext;
        garderPhoto(c, p.blob);
        return c;
      }),
      vise = Z.vise;
    q.value = '';
    NEO.ls('budget-brouillon', '');
    Z.photos = [];
    Z.vise = null;
    hauteur();
    joints();
    $('di-vif').hidden = true;
    C().poser(t, undefined, {photos, vise});
    if ($('co-q')) $('co-q').placeholder = 'Et ensuite ?';
  }

  /* sur téléphone : la fenêtre suit exactement ce que le clavier laisse voir */
  const vv = window.visualViewport;
  function caler() {
    const v = $('n-disc');
    if (!v || !Z.ouvert || large()) return;
    const f = $('co-fil'),
      bas = C().colle(f);
    v.style.setProperty('--di-h', Math.round(vv ? vv.height : innerHeight) + 'px');
    v.style.setProperty('--di-y', Math.round(vv ? vv.offsetTop : 0) + 'px');
    v.classList.toggle('clavier', !!vv && innerHeight - vv.height > 140);
    if (bas) f.scrollTop = f.scrollHeight;
  }
  if (vv) {
    vv.addEventListener('resize', caler);
    vv.addEventListener('scroll', caler);
  }
  const derriere = (on) =>
    ['neo', 'classique', 'n-feuille'].forEach((id) => {
      if ($(id)) $(id).inert = on;
    });
  // o : {q: une question à poser tout de suite, clavier: prêt à écrire, empilee: la page vient d'être relancée, « retour » la connaît déjà}
  function ouvrir(o) {
    o = o || {};
    const v = monter(),
      deja = Z.ouvert;
    if (!deja) {
      Z.ouvert = true;
      Z.av = document.activeElement;
      Z.vu0 = Z.vu; // ce qui est arrivé depuis ta dernière visite garde sa marque pendant celle-ci
      C().etat.nb = 14;
      const f = $('co-fil');
      f.innerHTML = '';
      f._pret = false;
      v.hidden = false;
      const q = $('co-q');
      if (!q.value) q.value = NEO.ls('budget-brouillon') || '';
      Z.telephone = !large();
      html.classList.toggle('di-la', Z.telephone);
      html.classList.add('di-ouvert');
      v.setAttribute('role', Z.telephone ? 'dialog' : 'complementary');
      if (Z.telephone) {
        v.setAttribute('aria-modal', 'true');
        try {
          if (!o.empilee)
            history.pushState({neo: Object.assign({espace: NEO.espace}, (history.state && history.state.neo) || {}, {disc: 1})}, '');
          Z.pousse = true;
        } catch (x) {
          Z.pousse = false;
        }
        if (NEO.figer) NEO.figer(true); // rien ne se dessine derrière : tout le téléphone pour la discussion
        derriere(true);
      } else v.removeAttribute('aria-modal');
      caler();
      C().dessiner();
      hauteur();
      joints();
      f.scrollTop = f.scrollHeight;
      void v.offsetWidth;
      v.classList.add('on');
      battre();
    }
    vue();
    if (o.q) C().poser(o.q, null);
    if (o.clavier || large()) $('co-q').focus({preventScroll: true});
    else if (!deja) $('co-fil').focus({preventScroll: true});
  }
  function cacher() {
    const v = $('n-disc');
    if (!v || !Z.ouvert) return;
    Z.ouvert = false;
    v.classList.remove('on');
    html.classList.remove('di-la', 'di-ouvert');
    if (Z.telephone) {
      if (NEO.figer) NEO.figer(false);
      derriere(false);
    }
    setTimeout(
      () => {
        if (!Z.ouvert) v.hidden = true;
      },
      NEO.reduit ? 0 : 260
    );
    if ($('co-q')) $('co-q').blur();
    if (Z.av && Z.av.focus && Z.av.isConnected) Z.av.focus({preventScroll: true});
    Z.vu0 = '';
    signaler();
  }
  let apres = null;
  addEventListener('popstate', (ev) => {
    if (Z.ouvert && Z.pousse && !(ev.state && ev.state.neo && ev.state.neo.disc)) {
      Z.pousse = false;
      cacher();
    } else if (Z.retour)
      setTimeout(() => {
        // la fiche demandée depuis la discussion vient de se refermer : on y revient, là où on l'avait laissée
        if (!Z.retour || Z.ouvert || $('n-feuille').classList.contains('on')) return;
        const e = Z.retour;
        Z.retour = '';
        if (e === NEO.espace && $('classique').hidden) ouvrir();
      }, 30);
    const f = apres;
    apres = null;
    if (f) setTimeout(f, 0); // une fois que toute la page a fini de reculer : sinon l'écran demandé se refermerait aussitôt
  });
  function fermer(puis) {
    if (!Z.ouvert) {
      if (puis) puis();
      return;
    }
    if (Z.pousse) {
      apres = puis || null;
      history.back();
    } else {
      cacher();
      if (puis) puis();
    }
  }
  // un écran demandé depuis la discussion : sur téléphone elle lui laisse la place, sur ordinateur elle reste à côté
  const ecarter = (puis) => {
    if (!Z.ouvert || !Z.telephone) return puis();
    fermer(() => {
      puis();
      Z.retour = $('n-feuille').hidden ? '' : NEO.espace;
    });
  };

  /* ---------- ce qui est nouveau ---------- */
  const entrees = () => {
    const L = messages()
      .filter((m) => m.de !== 'toi' && !m.resume)
      .map((m) => ({id: 'd-' + m.id, at: m.at, t: m.t, choix: !!m.choix && pris(m) == null}));
    ((NEO.M && NEO.M.D.questions) || []).forEach((q) => {
      if (q.reponse) L.push({id: q.id, at: q.repondu_le || q.date, t: q.reponse});
    });
    return L.sort((a, b) => tps(a.at) - tps(b.at));
  };
  const nouveaux = () => (Z.vu ? entrees().filter((x) => tps(x.at) > tps(Z.vu)) : []);
  function vue() {
    const d = entrees().pop(),
      at = new Date(Math.max(d ? tps(d.at) : 0, tps(Z.vu))).toISOString();
    if (at !== Z.vu) {
      Z.vu = at;
      NEO.ls('budget-disc-vu', at);
    }
    signaler();
  }
  function signaler() {
    if (!NEO.monte) return;
    if (!Z.vu && Z.D) {
      Z.vu = new Date().toISOString(); // premier jour sur cet appareil : l'historique n'est pas « nouveau »
      NEO.ls('budget-disc-vu', Z.vu);
    }
    const N = Z.ouvert ? [] : nouveaux(),
      d = N[N.length - 1];
    html.classList.toggle('di-neuf', N.length > 0);
    let p = $('di-pastille');
    if (!d || Z.tu === d.id) {
      if (p) p.classList.remove('on');
      return;
    }
    if (!p) {
      p = document.createElement('div');
      p.id = 'di-pastille';
      p.className = 'di-pastille';
      document.body.appendChild(p);
      p.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-act]');
        if (b) NEO.ACTES[b.dataset.act](b, ev);
      });
    }
    if (p.dataset.id !== d.id) {
      p.dataset.id = d.id;
      p.innerHTML =
        '<button type="button" class="di-pt" data-act="discussion"><span class="di-tour">' +
        TOUR +
        '</span><span><b>' +
        (d.choix ? 'Claude te demande' : N.length > 1 ? N.length + ' messages de Claude' : "Claude t'a répondu") +
        '</b><small>' +
        T(net(d.t, 84)) +
        '</small></span></button><button type="button" class="di-px" data-act="di-taire" aria-label="Plus tard">' +
        NEO.svg(NEO.IC.croix, 18) +
        '</button>';
      void p.offsetWidth;
    }
    p.classList.add('on');
  }

  /* ---------- la carte : sur le premier écran, et en tête de l'espace Agent ---------- */
  function carte(el, grande) {
    const L = C().fil(),
      E = cours(),
      A = attente(),
      d = entrees().pop(),
      N = nouveaux().length && !Z.ouvert,
      m = L.length ? L[L.length - 1] : null,
      t = d || (m && m.msg && m.msg.de !== 'toi' ? {at: m.msg.at, t: m.msg.t} : null),
      Q = ouvertes().length;
    const dit = A.length
        ? '« ' + net(A[A.length - 1].q || 'Ta photo', 70) + ' »'
        : t
          ? net(t.t, grande ? 190 : 96)
          : 'Une question, une idée, un reproche, une photo : écris-moi ici, comme tu me parles.',
      quand = A.length ? (A.some((x) => lu(x.envoi)) ? 'écrit sa réponse' : 'prévenu') : t ? C().heure(t.at) : 'prêt';
    const h =
      '<div class="n-carte di-carte' +
      (N ? ' neuf' : '') +
      (grande ? ' gde' : '') +
      '">' +
      (grande ? '<h2>Notre discussion</h2>' : '') +
      '<button type="button" class="di-der" data-act="discussion"><span class="di-tour">' +
      TOUR +
      '</span><span><b>Claude<small>' +
      e(quand) +
      '</small></b><span>' +
      T(dit) +
      '</span></span></button>' +
      (E
        ? '<button type="button" class="di-suivi" data-act="discussion" data-cours="1"><span class="di-jauge"><i style="transform:scaleX(' +
          (compte(E)[0] / compte(E)[1]).toFixed(3) +
          ')"></i></span><b>' +
          compte(E).join(' sur ') +
          '</b><span>' +
          T(net((E.L.find((x) => x[0] === 'cours') || [0, E.titre])[1], 80)) +
          '</span></button>'
        : '') +
      '<div class="di-champ"><button type="button" data-act="discussion" data-clavier="1"><span>' +
      e(NEO.ls('budget-brouillon') ? net(NEO.ls('budget-brouillon'), 40) : 'Écris à Claude') +
      '</span></button><button type="button" class="di-plus" data-act="di-photo" aria-label="Envoyer une photo ou une capture">' +
      NEO.svg(IC.photo, 23) +
      '</button><button type="button" class="di-plus" data-act="di-viser" aria-label="Montrer quelque chose sur la page">' +
      NEO.svg(IC.viser, 23) +
      '</button></div>' +
      (Q && grande
        ? '<button type="button" class="n-lien" data-act="discussion" data-demande="1">' +
          (Q > 1 ? Q + " questions t'attendent" : "Une question t'attend") +
          '</button>'
        : '') +
      '</div>';
    if (el._h !== h) {
      el.innerHTML = h;
      el._h = h;
    }
  }
  NEO.module('maintenant', {id: 'claude', ordre: 0, large: true, rendre: (el) => carte(el)});
  NEO.module('agent', {id: 'conversation', ordre: 3, large: true, haut: 300, rendre: (el) => carte(el, true)});

  /* ce qui se redessine quand le fil change : l'état en haut de la fenêtre, la pastille, les deux cartes */
  function maj() {
    if (!NEO.M) return;
    if ($('di-etat')) {
      $('di-etat').textContent = presence();
      bandeau();
      demandes();
      idees();
    }
    if (Z.ouvert && !document.hidden) vue();
    else signaler();
    ['claude', 'conversation'].forEach((id) => {
      const s = $('b-' + id),
        z = s && s.querySelector('.di-carte');
      if (z) carte(z.parentNode, id === 'conversation');
    });
  }
  const apresFil = () => {
    if ($('co-fil')) remplirPhotos($('co-fil'));
  };

  /* ---------- montrer du doigt : la discussion s'efface, tu touches ce dont tu parles, elle revient avec ---------- */
  function viser() {
    fermer(() => {
      html.classList.add('di-visee');
      let z = $('di-viseur');
      if (!z) {
        z = document.createElement('div');
        z.id = 'di-viseur';
        z.className = 'di-viseur';
        z.setAttribute('role', 'status');
        z.innerHTML =
          '<span>' +
          NEO.svg(IC.viser, 22) +
          'Touche ce que tu veux montrer à Claude</span><button type="button" id="di-non">Annuler</button>';
        document.body.appendChild(z);
      }
      z.hidden = false;
      document.addEventListener('click', prendre, true);
      document.addEventListener('keydown', lacher, true);
    });
  }
  function finViser() {
    html.classList.remove('di-visee');
    if ($('di-viseur')) $('di-viseur').hidden = true;
    document.removeEventListener('click', prendre, true);
    document.removeEventListener('keydown', lacher, true);
  }
  function lacher(ev) {
    if (ev.key !== 'Escape') return;
    ev.stopPropagation();
    finViser();
    ouvrir();
  }
  const mots = (n, l) =>
    String((n && (n.innerText || n.textContent)) || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, l);
  // le plus petit morceau qui veut dire quelque chose autour du doigt
  function morceau(t, bloc) {
    let n = t;
    while (n && n !== bloc && n !== document.body && mots(n, 99).length < 4) n = n.parentElement;
    return n && n !== bloc && n !== document.body && mots(n, 400).length < 320 ? n : null;
  }
  function prendre(ev) {
    const t = ev.target;
    if (t.closest('#n-dock')) return; // changer d'espace reste permis
    ev.preventDefault();
    ev.stopPropagation();
    if (t.closest('#di-viseur')) {
      if (t.closest('#di-non')) {
        finViser();
        ouvrir();
      }
      return;
    }
    const ici = NEO.ESPACES.find((x) => x[0] === NEO.espace),
      feuille = t.closest('.n-pan'),
      bloc = t.closest('.n-bloc,.card,.n-pan,.n-heros,.x-heros,.n-entree') || t.closest('section') || document.body,
      tt = bloc.querySelector && bloc.querySelector('h2,h3'),
      m = morceau(t, bloc),
      nom =
        mots(tt, 60) ||
        (/^b-(claude|conversation)$/.test(bloc.id)
          ? 'notre discussion'
          : /heros|entree/.test(bloc.className)
            ? "l'image du haut"
            : 'cette carte'),
      titre = (feuille ? 'Fiche' : ici ? ici[1] : 'Ma page') + ', ' + nom;
    Z.vise = {titre, dit: mots(m, 160), espace: NEO.espace, bloc: bloc.id || ''};
    const vu = m || bloc;
    vu.classList.add('di-pris');
    setTimeout(() => {
      vu.classList.remove('di-pris');
      finViser();
      ouvrir({clavier: 1});
      joints();
    }, 420);
  }

  /* ---------- une photo en grand ---------- */
  async function voir(p) {
    let z = $('di-grand');
    if (!z) {
      z = document.createElement('div');
      z.id = 'di-grand';
      z.className = 'di-grand';
      z.tabIndex = -1;
      z.setAttribute('role', 'dialog');
      z.setAttribute('aria-label', 'Photo en grand');
      document.body.appendChild(z);
      const ferme = () => {
        z.hidden = true;
      };
      z.addEventListener('click', ferme);
      z.addEventListener('keydown', (ev) => {
        ev.stopPropagation();
        if (/Escape|Enter| /.test(ev.key)) ferme();
      });
    }
    z.innerHTML = '';
    z.hidden = false;
    z.focus();
    try {
      const i = new Image();
      i.alt = 'Photo en grand';
      i.src = await photo(p);
      z.appendChild(i);
    } catch (x) {
      z.hidden = true;
      B().toast('Photo introuvable pour le moment.');
    }
  }
  function menu() {
    const z = $('di-menu');
    z.hidden = !z.hidden;
    if (z.hidden) return;
    z.innerHTML =
      '<p>' +
      T(
        "Ton message part dans ton dépôt privé et réveille Claude en quelques secondes. S'il est au milieu d'un travail, il te répond dès qu'il peut ; au plus tard au passage suivant de ton agent, vers " +
          B().prochainPassage() +
          '.'
      ) +
      '</p><p>' +
      T(
        'Une question de chiffres simple reçoit tout de suite la réponse de ton appareil. Un bouton te laisse la donner à Claude quand même.'
      ) +
      '</p><button type="button" class="co-regle" role="switch" data-act="co-tout" aria-checked="' +
      (NEO.ls('conv-tout') === 1) +
      '"><span><b>Claude relit tout</b><small>Même les calculs dont ton appareil est sûr</small></span><i></i></button><button type="button" class="n-lien" data-act="di-va" data-k="d" data-v="agent">Dépôt, jeton et envois en attente</button>';
  }

  const VA = {
    e: (v) => NEO.aller(v),
    d: (v) => NEO.dossier(v),
    a: (v) => NEO.ACTES[v] && NEO.ACTES[v]({dataset: {}}),
    c: (v) => {
      const m = $('b-' + v),
        s = m && m.closest('.n-espace');
      if (s && s.id !== 'e-' + NEO.espace) NEO.aller(s.id.slice(2));
      setTimeout(() => NEO.sommaire && NEO.sommaire.aller(v), 80);
    }
  };
  Object.assign(NEO.ACTES, {
    discussion: (b) => {
      const d = (b && b.dataset) || {};
      if (d.cours) Z.detail = true;
      if (d.demande) Z.demande = true;
      ouvrir({clavier: !!d.clavier});
      if (d.cours || d.demande) maj();
    },
    'di-fermer': () => fermer(),
    'di-menu': menu,
    'di-cours': () => {
      Z.detail = !Z.detail;
      bandeau();
    },
    'di-demande': () => {
      Z.demande = !Z.demande;
      demandes();
    },
    'di-repond': async (b) => {
      const q = ouvertes().find((x) => x.id === b.dataset.id);
      if (!q) return;
      b.disabled = true;
      const r = await B().envoyer('reponse', {id: q.id, question: q.question, reponse: b.textContent});
      B().toast(B().bilanEnvoi(r, 'Réponse comptée.'));
      demandes();
    },
    'di-desc': () => {
      const f = $('co-fil');
      f.scrollTo({top: f.scrollHeight, behavior: NEO.reduit ? 'auto' : 'smooth'});
    },
    'di-photo': () => {
      monter();
      $('di-fichier').click(); // dans le geste même : c'est ce que demande l'iPhone
      if (!Z.ouvert) ouvrir();
    },
    'di-oter': (b) => {
      if (b.dataset.k === 'vise') Z.vise = null;
      else URL.revokeObjectURL(Z.photos.splice(+b.dataset.k, 1)[0].url);
      joints();
    },
    'di-voir': (b) => voir(b.dataset.p),
    'di-viser': viser,
    'di-taire': () => {
      Z.tu = $('di-pastille').dataset.id;
      $('di-pastille').classList.remove('on');
    },
    'di-choix': (b) => {
      const m = messages().find((x) => x.id === b.dataset.id),
        o = m && m.choix.o[+b.dataset.k];
      if (o) C().poser('Je choisis : « ' + o.t + ' »', null, {choix: {id: m.id, k: +b.dataset.k}});
    },
    'di-va': (b) => ecarter(() => VA[b.dataset.k](b.dataset.v))
  });
  addEventListener('resize', () => {
    if (Z.ouvert && Z.telephone === large()) fermer(); // du téléphone à l'ordinateur : elle se rouvre à la bonne place
  });
  addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && Z.ouvert && !($('n-feuille') && !$('n-feuille').hidden)) fermer();
  });

  // mon dernier message, s'il date de moins d'un jour : le mode bureau le lit
  function dernier() {
    const m = messages()
      .filter((x) => x.de !== 'toi' && !x.resume)
      .pop();
    if (!m || Date.now() - Date.parse(m.at) >= 864e5) return '';
    // des phrases entières tant que ça tient en trois lignes ; sinon seulement, une phrase coupée
    const t = net(m.t, 1e4);
    let fin = 0;
    t.replace(/[.!?…](?: »)?(?= [A-ZÀ-Ý«\d])/g, (x, k) => {
      if (k + x.length <= 150) fin = k + x.length;
    });
    return t.length <= 150 ? t : fin > 40 ? t.slice(0, fin) : net(t, 150);
  }
  NEO.discussion = {
    TOUR,
    ouvrir,
    fermer,
    ecarter,
    messages,
    lu,
    bulle,
    pieces,
    debut,
    md,
    maj,
    apresFil,
    battre,
    dernier,
    lire,
    viser,
    etat: Z
  };
  NEO.apres.push(() => {
    if (!Z.lance) {
      Z.lance = true;
      setTimeout(battre, 900); // après le premier dessin
    }
  });
})();
