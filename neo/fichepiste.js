'use strict';
/* La fiche d'une piste d'argent : ce qu'elle rapporte et pourquoi, ce qui n'est pas sûr, et chaque étape prête à faire
   (site, code, numéro ouvert ou fermé, message écrit, date sans danger). Cocher une étape l'écrit dans ton dépôt privé. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    PT = () => window.PISTES,
    $ = (id) => document.getElementById(id);
  if (!NEO || !window.PISTES) return;
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    NB = '\u00a0',
    M = () => NEO.M,
    esc = (t) => B().esc(t),
    svg = (d, t) => NEO.svg(d, t),
    TR = () => NEO.tresor;
  const TEMPS = (m) => TR().TEMPS(m),
    cap = (t) => t.charAt(0).toUpperCase() + t.slice(1),
    hm = (h) => +h.slice(0, 2) + NB + 'h' + (h.slice(3) === '00' ? '' : NB + h.slice(3)),
    url = (u) => (/^https:\/\//.test(u || '') ? esc(u) : '');
  const jour = (d) => {
    const b = B(),
      n = b.diffDays(M().today, d);
    return n === 0
      ? "aujourd'hui"
      : n === 1
        ? 'demain'
        : n > 1 && n < 7
          ? b.JOURSL[b.wd(d)] + ' ' + b.fj(d)
          : b.fj(d) + (d.slice(0, 4) !== M().today.slice(0, 4) && n > 120 ? ' ' + d.slice(0, 4) : '');
  };
  // « demain de 3 h à 14 h » : quand appeler, toujours à l'heure de Guadeloupe ; vide si les horaires sont inconnus
  const plage = (h) =>
    !h || !h.ouvre
      ? ''
      : jour(h.ouvre.d) +
        (h.ferme && h.ferme.d === h.ouvre.d ? ' de ' + hm(h.ouvre.h) + ' à ' + hm(h.ferme.h) : ' à partir de ' + hm(h.ouvre.h));
  let F = null; // {id, ouvert, suite} ; suite : en mission, ce qui se passe après une étape

  /* ---------- les morceaux ---------- */
  const dixieme = (c) =>
    '<span class="fp-ch" role="img" aria-label="' +
    TR().chances(c) +
    '">' +
    Array.from({length: 10}, (_, i) => {
      const k = Math.max(0, Math.min(1, c * 10 - i));
      return (
        '<i' +
        (k > 0.95 ? ' class="o"' : k > 0.05 ? ' class="o" style="clip-path:inset(0 ' + Math.round(100 - k * 100) + '% 0 0)"' : '') +
        '></i>'
      );
    }).join('') +
    '</span>';
  function etatCourt(H) {
    // la même chose en trois mots, pour une ligne de liste
    const h = PT().horaires(H);
    if (!h) return '';
    if (h.ouvert) return h.jusque ? "ouvert jusqu'à " + hm(h.jusque.h) : 'ouvert';
    return h.ouvre ? 'ouvert ' + plage(h) : '';
  }
  function ouvert(H) {
    // ouvert ou fermé, maintenant, à ton heure
    const h = PT().horaires(H);
    if (!h) return '';
    if (h.ouvert) return '<p class="fp-h oui"><i></i>Ouvert' + (h.jusque ? ", jusqu'à " + hm(h.jusque.h) + ' chez toi' : '') + '</p>';
    if (!h.ouvre) return '';
    const d = h.ouvre.d;
    return (
      '<p class="fp-h"><i></i>Fermé. Ouvre ' +
      jour(d) +
      ' à ' +
      hm(h.ouvre.h) +
      (h.ferme ? ", jusqu'à " + hm(h.ferme.h) : '') +
      ', heure de Guadeloupe</p>'
    );
  }
  // l'étape dont part un délai qui ne court pas encore
  const laquelle = (p, s) => {
    const i = p.E.L.findIndex((x) => x.id === s.delaiSuit);
    return i === p.E.L.indexOf(s) - 1 ? "l'étape d'avant" : i ? "l'étape " + (i + 1) : 'la première étape';
  };
  function quand(p, s) {
    const b = B(),
      t = M().today;
    if (s.fois > 1 && s.n && !s.fait)
      return 'Fait ' + s.n + ' fois sur ' + s.fois + (s.prevu > t ? ', la prochaine à partir du ' + b.fj(s.prevu) : '');
    if (s.fait) return 'Fait le ' + b.fj(s.fait) + (s.choisi ? ' : ' + esc(s.choisi) : '');
    if (s.conseil) return 'À garder en tête';
    if (s.auto)
      return s.prevu > t
        ? 'Vers le ' + b.fj(s.prevu) + (s.prevu.slice(0, 4) !== t.slice(0, 4) ? ' ' + s.prevu.slice(0, 4) : '')
        : 'À surveiller';
    return (
      (s.min ? TEMPS(s.min) + ', ' : '') +
      (s.prevu > t ? 'à partir du ' + b.fj(s.prevu) : 'dès maintenant') +
      (s.limite
        ? ", jusqu'au " + b.fj(s.limite)
        : s.tard
          ? '. Il fallait le faire au plus tard le ' + b.fj(s.tard) + ' : essaie quand même'
          : s.delaiSuit
            ? ', dans les ' + b.n(s.sous) + ' jours après ' + laquelle(p, s)
            : '')
    );
  }
  const lien = (h, t, fort, ext) =>
      '<a class="d-bt' +
      (fort ? ' fort' : '') +
      '" href="' +
      h +
      '"' +
      (ext ? ' target="_blank" rel="noopener noreferrer"' : '') +
      '>' +
      t +
      '</a>',
    bt = (act, t, d, fort) =>
      '<button type="button" class="d-bt' +
      (fort ? ' fort' : '') +
      '" data-act="' +
      act +
      '"' +
      Object.keys(d || {})
        .map((k) => ' data-' + k + '="' + esc(d[k]) + '"')
        .join('') +
      '>' +
      t +
      '</button>';
  function lettreDe(p, s) {
    const l = PT().lettre(M(), s.lettre, p);
    if (!l) return null;
    const avant = p.E.L.find((x) => x !== s && x.lettre === s.lettre && x.fait);
    return avant ? Object.assign({}, l, PT().relance(l, avant.fait)) : l;
  }
  function place(s) {
    // le jour où la somme peut partir quelques jours sans danger
    const f = s.fenetre;
    if (!f) return '';
    const b = B(),
      d = f.date > M().today ? 'Le ' + b.fj(f.date) + ', ' : "Aujourd'hui, ";
    return (
      '<p class="fp-info">' +
      (f.sur === 'oui'
        ? NEO.texte(
            d +
              'la somme peut partir ' +
              PT().SEJOUR +
              ' jours : même à ton rythme habituel, il te resterait au moins ' +
              b.eur0(f.bas) +
              '.'
          )
        : f.sur === 'plan'
          ? NEO.texte(
              d +
                'il te resterait au moins ' +
                b.eur0(f.bas) +
                ' si tu tiens tes enveloppes. À ton rythme habituel, ce serait trop juste : regarde ton solde avant.'
            )
          : f.sur === 'non'
            ? "Aucune date ne laisse assez de marge sur ton compte pour l'instant. Attends : je recalcule à chaque opération."
            : '') +
      '</p>'
    );
  }
  function faire(p, s) {
    // les boutons d'une étape, selon ce qu'elle demande
    const L = [];
    let h = '',
      bas = '';
    const id = {id: p.id, s: s.id},
      u = url(s.lien);
    if (s.type === 'virement') h += place(s);
    if (s.tel) {
      h += ouvert(s.horaires);
      const n = s.tel.replace(/[^\d+]/g, '');
      L.push(lien('tel:' + n, 'Appeler le ' + n.replace(/^0(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '0$1 $2 $3 $4 $5'), true));
    }
    if (s.appel && NEO.appel) L.push(bt('fp-train', "M'entraîner d'abord", {sc: s.appel}));
    if (s.tel2)
      bas +=
        '<p class="fp-pt">Depuis une ligne qui n\'accepte pas les numéros courts : <a href="tel:' +
        esc(s.tel2) +
        '">' +
        esc(s.tel2.replace(/^\+33(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '+33 $1 $2 $3 $4 $5')) +
        '</a></p>';
    if (u) L.push(lien(u, 'Ouvrir le site', true, 1));
    if (s.code) L.push(bt('fp-copier', 'Copier ' + esc(s.code), {t: s.code}));
    if (s.lettre) {
      const l = lettreDe(p, s);
      if (l) {
        L.push(
          bt('fp-message', 'Copier le message', id, true),
          lien('mailto:?subject=' + encodeURIComponent(l.objet) + '&amp;body=' + encodeURIComponent(l.corps), "L'ouvrir dans mes mails")
        );
        bas +=
          '<details class="fp-let"><summary>Lire le message</summary><p><b>' +
          esc(l.objet) +
          '</b></p><pre>' +
          esc(l.corps) +
          '</pre></details>';
      }
    }
    if (s.type === 'choix' && s.choix)
      h +=
        '<div class="fp-choix">' +
        s.choix
          .map(
            (c, i) =>
              '<button type="button" data-act="fp-choix" data-id="' +
              p.id +
              '" data-s="' +
              esc(s.id) +
              '" data-k="' +
              i +
              '" aria-pressed="' +
              (s.choisi === c) +
              '"' +
              (s.choisi === c ? ' class="on"' : '') +
              '>' +
              esc(c) +
              '</button>'
          )
          .join('') +
        '</div>';
    const champ = (et, u, v, act) =>
      '<form class="fp-champ" data-act2="' +
      act +
      '" data-id="' +
      p.id +
      '" data-s="' +
      esc(s.id) +
      '"><label>' +
      et +
      '<span><input type="text" inputmode="decimal" autocomplete="off" value="' +
      (v || '') +
      '" placeholder="0"><em>' +
      u +
      '</em></span></label><button type="submit" class="d-bt fort">Noter</button></form>';
    if (s.type === 'montant')
      h += champ(
        {
          recu: 'Combien as-tu récupéré ?',
          gain_an: 'Combien par an ?',
          gain_mois: 'Combien de gagné par mois ?',
          prix_mois: 'Quel prix par mois ?'
        }[s.unite] || 'Quel montant ?',
        {recu: '€', gain_an: '€ par an', gain_mois: '€ par mois', prix_mois: '€ par mois'}[s.unite] || '€',
        '',
        'montant'
      );
    if (s.type === 'recu' && !s.fait)
      h +=
        '<details class="fp-let"><summary>Je l\'ai déjà reçu</summary>' +
        champ('Combien ?', '€', s.attendu ? String(s.attendu).replace('.', ',') : '', 'recu') +
        '</details>';
    if (s.type === 'question' && s.question) {
      const q = (M().D.apprendre || []).find((x) => x.id === s.question);
      if (q && q.statut !== 'répondu')
        h +=
          '<form class="fp-champ" data-act2="reponse" data-id="' +
          p.id +
          '" data-s="' +
          esc(s.id) +
          '" data-q="' +
          esc(q.id) +
          '"><label>' +
          (q.statut === 'envoyé' ? 'Réponse envoyée. La corriger ?' : 'Ta réponse') +
          '<span><input type="text" autocomplete="off" placeholder="Position 2.1, coefficient…"></span></label><button type="submit" class="d-bt fort">Envoyer</button></form>';
    }
    return (s.d ? '<p>' + NEO.texte(s.d) + '</p>' : '') + h + (L.length ? '<div class="fp-bts">' + L.join('') + '</div>' : '') + bas;
  }
  function etape(p, s, k) {
    const suite = p.E.prochaine === s,
      o = F.ouvert != null ? F.ouvert === s.id : suite,
      cochable = !(s.type === 'choix' || s.type === 'montant' || (s.type === 'recu' && !s.fait) || s.conseil),
      cx = s.fois > 1 && !s.fait;
    const rond =
      s.fait || cochable
        ? '<button type="button" class="fp-rond' +
          (s.fait ? ' ok' : suite ? ' go' : '') +
          '" data-act="fp-cocher" data-id="' +
          p.id +
          '" data-s="' +
          esc(s.id) +
          '" aria-pressed="' +
          !!s.fait +
          '" aria-label="' +
          (s.fait ? 'Annuler : ' : cx ? 'Une fois de plus : ' : "C'est fait : ") +
          esc(s.t) +
          '">' +
          (s.fait ? svg(NEO.IC.ok, 20) : cx ? '<b>' + s.n + '/' + s.fois + '</b>' : '') +
          '</button>'
        : '<span class="fp-rond nu" aria-hidden="true">' +
          svg(
            s.conseil
              ? '<path d="M12 8v5M12 16.500v.1"/><circle cx="12" cy="12" r="9"/>'
              : s.type === 'recu'
                ? '<ellipse cx="12" cy="8" rx="7" ry="3"/><path d="M5 8v8c0 1.700 3.100 3 7 3s7-1.300 7-3V8M5 12c0 1.700 3.100 3 7 3s7-1.300 7-3"/>'
                : '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>',
            19
          ) +
          '</span>';
    return (
      '<li class="' +
      (s.fait ? 'fait' : suite ? 'go' : '') +
      (o ? ' ouvert' : '') +
      '">' +
      rond +
      '<div><button type="button" class="fp-t" data-act="fp-ouvrir" data-s="' +
      esc(s.id) +
      '" aria-expanded="' +
      o +
      '"><b>' +
      NEO.texte(s.t) +
      '</b><small>' +
      quand(p, s) +
      '</small></button>' +
      (o
        ? '<div class="fp-d">' +
          faire(p, s) +
          (cochable && !s.fait && s.min && p.statut !== 'coulee'
            ? '<div class="fp-bts">' + bt('fp-cocher', cx ? 'Un de plus' : "C'est fait", {id: p.id, s: s.id}) + '</div>'
            : '') +
          '</div>'
        : '') +
      '</div></li>'
    );
  }
  /* ---------- ce qu'il faut pour l'avoir ---------- */
  const SIGNES = {
      ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
      voir: '<path d="M9 9.200a3 3 0 1 1 4.400 2.600c-.9.500-1.400 1.100-1.400 2.200M12 17.400v.1"/>',
      non: '<path d="M7 7l10 10M17 7L7 17"/>'
    },
    dire = (L) => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1]),
    hote = (u) =>
      String(u)
        .replace(/^https:\/\/(www\.)?/, '')
        .split('/')[0];
  // les autres pistes à faire qui demandent le même papier
  const aussi = (p, code) =>
    PT()
      .liste(M())
      .filter((q) => q !== p && q.active && q.C.some((c) => c.p === code))
      .map((q) => q.nom);
  function ligneC(p, c) {
    const b = B(),
      pret = c.p && c.pret;
    return (
      '<li class="' +
      c.etat +
      '">' +
      (c.p
        ? '<button type="button" class="fp-rond' +
          (pret ? ' ok' : ' go') +
          '" data-act="fp-papier" data-s="' +
          esc(c.p) +
          '" aria-pressed="' +
          !!pret +
          '" aria-label="' +
          (pret ? 'Annuler : ' : "Je l'ai : ") +
          esc(c.t) +
          '">' +
          (pret ? svg(NEO.IC.ok, 20) : '') +
          '</button>'
        : '<span class="fp-ci" aria-hidden="true">' + svg(SIGNES[c.etat] || SIGNES.voir, 19) + '</span>') +
      '<div><b>' +
      NEO.texte(c.t) +
      '</b>' +
      (c.vieux
        ? '<small>Prêt le ' + b.fj(c.vieux) + ', trop ancien maintenant : reprends le dernier.</small>'
        : pret
          ? '<small>Prêt depuis le ' + b.fj(pret) + '.</small>'
          : c.n
            ? '<small>' + NEO.texte(c.n) + '</small>'
            : '') +
      (c.q && !(c.etat === 'ok' && !c.repondu)
        ? '<div class="fp-choix" role="group" aria-label="' +
          esc(c.q) +
          '"><p>' +
          NEO.texte(c.q) +
          '</p>' +
          ['oui', 'non']
            .map(
              (v) =>
                '<button type="button" data-act="fp-cond" data-id="' +
                p.id +
                '" data-s="' +
                esc(c.id) +
                '" data-v="' +
                v +
                '" aria-pressed="' +
                (c.repondu === v) +
                '"' +
                (c.repondu === v ? ' class="on"' : '') +
                '>' +
                cap(v) +
                '</button>'
            )
            .join('') +
          '</div>'
        : '') +
      '</div></li>'
    );
  }
  // en une phrase : ce qui te manque pour l'avoir, ou pourquoi elle n'est pas pour toi
  function ditConditions(p) {
    const b = B(),
      de = (x) => p.C.filter((c) => c.etat === x).length,
      n = p.C.length,
      N = p.C.filter((c) => c.etat === 'non'),
      reste = [
        de('papier') ? b.plural(de('papier'), 'papier') + ' à préparer' : '',
        de('voir') ? b.plural(de('voir'), 'point') + ' à vérifier' : ''
      ].filter(Boolean);
    return N.length
      ? p.statut === 'plustard'
        ? 'Pas encore : ' + b.plural(N.length, 'condition manque', 'conditions manquent') + '.'
        : N[0].repondu
          ? "D'après ta réponse, cette piste n'est pas pour toi. Tu peux la changer ici."
          : "Une condition n'est pas remplie : cette piste n'est pas pour toi."
      : reste.length
        ? 'Il te reste ' + reste.join(' et ') + '.' + (de('ok') ? ' Pour le reste, tu y as droit.' : '')
        : n > 1
          ? 'Tu as tout : ' + n + ' conditions sur ' + n + '.'
          : 'Tu y as droit.';
  }
  function exige(p) {
    const b = B(),
      C = p.C;
    if (!C.length) return '';
    const de = (x) => C.filter((c) => c.etat === x),
      ok = de('ok'),
      Q = de('papier'),
      A = de('voir'),
      N = de('non'),
      // un papier reste à sa place une fois prêt ; ce qui est déjà bon se replie, sauf quand il n'y a rien d'autre à lire
      haut = N.concat(
        A,
        C.filter((c) => c.p)
      ),
      bas = ok.filter((c) => !c.p);
    const phrase = ditConditions(p),
      U = C.map((c) => url(c.u)).filter((u, i, L) => u && L.indexOf(u) === i),
      // un papier préparé pour une piste l'est pour toutes : dit une fois, pas à chaque ligne
      autres = [].concat(...C.map((c) => (c.p ? aussi(p, c.p) : []))).filter((x, i, L) => L.indexOf(x) === i),
      liste = (L) => '<ul class="fp-cd">' + L.map((c) => ligneC(p, c)).join('') + '</ul>';
    return (
      "<h3>Ce qu'il faut pour l'avoir</h3>" +
      (C.length > 1
        ? '<div class="fp-jc" role="img" aria-label="' +
          ok.length +
          ' sur ' +
          b.plural(C.length, 'condition remplie', 'conditions remplies') +
          '">' +
          N.concat(A, Q, ok)
            .reverse()
            .map((c) => '<i class="' + c.etat + (F && F.neuf && (F.neuf === c.p || F.neuf === c.id) ? ' neuf' : '') + '"></i>')
            .join('') +
          '</div>'
        : '') +
      '<p class="fp-dit">' +
      phrase +
      '</p>' +
      (haut.length ? liste(haut) : '') +
      (autres.length
        ? '<p class="fp-lu fp-au">Papier coché ici, coché partout : ils servent aussi pour ' + esc(dire(autres)) + '.</p>'
        : '') +
      (!bas.length
        ? ''
        : haut.length
          ? '<details class="fp-let"><summary>' +
            b.plural(bas.length, 'condition déjà bonne', 'conditions déjà bonnes') +
            '</summary>' +
            liste(bas) +
            '</details>'
          : liste(bas)) +
      (U.length
        ? '<p class="fp-lu">Lu ' +
          (p.verifie ? 'le ' + b.fj(p.verifie) + ' ' : '') +
          'sur ' +
          dire(U.map((u) => '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + hote(u) + '</a>')) +
          '.</p>'
        : '')
    );
  }
  // au moment de remplir le dossier : ce qu'il faut avoir sous la main, en une ligne
  function sousLaMain(p, s) {
    const L = p.C.filter((c) => c.p);
    return L.length && s === p.E.L.find((x) => !x.auto)
      ? '<p class="fp-info">À avoir sous la main : ' + esc(dire(L.map((c) => PT().COURTS[c.p] || c.t))) + '.</p>'
      : '';
  }

  function horizon(p) {
    // toutes les pistes à leur hauteur : glisser passe de l'une à l'autre
    const L = PT()
        .liste(M())
        .filter((q) => q.statut !== 'ecartee' && !q.inconnu && q.gain > 0),
      W = 340,
      H = 62,
      hi = Math.max(...L.map((q) => q.gain)),
      l = W / L.length;
    return L.length < 2
      ? ''
      : '<div class="fp-hor" id="fp-hor" tabindex="0" role="slider" aria-label="Passer d\'une piste à l\'autre" aria-valuemin="1" aria-valuemax="' +
          L.length +
          '" aria-valuenow="' +
          (L.indexOf(p) + 1) +
          '" aria-valuetext="' +
          esc(p.nom) +
          '"><svg viewBox="0 0 ' +
          W +
          ' ' +
          H +
          '" preserveAspectRatio="none" aria-hidden="true">' +
          L.map((q, i) => {
            const h = Math.max(3, (q.gain / hi) * (H - 6)),
              x = i * l,
              c = x + l / 2;
            return (
              '<path d="M' +
              (x - l * 0.25).toFixed(1) +
              ' ' +
              H +
              'L' +
              (c - l * 0.22).toFixed(1) +
              ' ' +
              (H - h * 0.62).toFixed(1) +
              'L' +
              c.toFixed(1) +
              ' ' +
              (H - h).toFixed(1) +
              'L' +
              (c + l * 0.26).toFixed(1) +
              ' ' +
              (H - h * 0.55).toFixed(1) +
              'L' +
              (x + l * 1.25).toFixed(1) +
              ' ' +
              H +
              'Z" fill="' +
              (q === p ? '#ffd36a' : q.active ? '#8d6a45' : '#5a4330') +
              '"/>'
            );
          }).join('') +
          '</svg></div>';
  }
  function corps(p) {
    const b = B(),
      pas = p.E.L.filter((s) => !s.auto).length,
      faits = p.E.L.filter((s) => !s.auto && s.fait).length,
      coulee = p.statut === 'coulee',
      rien = p.inconnu;
    let h = '';
    h +=
      '<div class="fp-tete"><div class="fp-gain">' +
      (p.vu ? P(p.vu.v) : p.dit ? P(p.dit.v) : rien ? '?' : P0(p.gain)) +
      '<small>' +
      (p.vu ? 'vus sur ton compte' : p.dit ? "reçus, d'après toi" : rien ? 'gain à demander' : coulee ? 'trop tard' : 'en un an') +
      '</small></div><div class="fp-cert">' +
      dixieme(p.cert) +
      '<small>' +
      TR().chances(p.cert) +
      '<br>' +
      TEMPS(p.effort) +
      ' en tout</small></div></div>';
    if (!rien && !p.vu && !coulee)
      h +=
        '<p class="fp-calc">' +
        NEO.texte(cap(PT().calcul(M(), p))) +
        '.' +
        (p.active && p.attendu > 0
          ? ' ' + NEO.texte("D'après les chances : " + b.eur0(p.attendu) + ', soit ' + b.eur0(p.parHeure) + ' par heure passée.')
          : '') +
        '</p>';
    if (p.note)
      h +=
        '<p class="fp-info">' +
        NEO.texte(
          'Montant noté par toi le ' +
            b.fj(p.note.d) +
            ' : ' +
            b.eur(b.n(p.note.v)) +
            ({gain_an: ' par an', gain_mois: ' par mois', prix_mois: ' par mois à payer'}[p.note.u] || '') +
            '.'
        ) +
        '</p>';
    if (p.statut === 'plustard') h += '<p class="fp-info">Plus tard : ' + esc(p.plusTard.replace(/\.?$/, '.')) + '</p>';
    if (p.statut === 'ecartee' && !p.ferme)
      h +=
        '<p class="fp-info">' +
        (p.E.arret
          ? 'Ta réponse ferme cette piste : ' +
            esc(p.E.L.map((s) => (s.arret && s.arret.indexOf(s.choisi) >= 0 ? s.choisi : '')).join('')) +
            '.'
          : p.note && !p.mois && !p.unique
            ? 'La réponse est non : elle ne compte plus.'
            : "Tu l'as écartée. Elle ne compte plus dans tes totaux.") +
        '</p>';
    if (coulee) h += '<p class="fp-info">L\'offre s\'est arrêtée le ' + b.fj(p.fin) + '.</p>';
    if (!p.vu && !coulee) h += exige(p);
    h +=
      '<h3>' +
      (faits ? faits + ' sur ' + b.plural(pas, 'étape faite', 'étapes faites') : pas > 1 ? pas + ' étapes' : 'Une étape') +
      '</h3><ol class="fp-pas">' +
      p.E.L.map((s, k) => etape(p, s, k)).join('') +
      '</ol>';
    if (p.doute || p.garder)
      h +=
        '<div class="fp-duo">' +
        (p.doute ? "<div><h4>Ce qui n'est pas sûr</h4><p>" + NEO.texte(p.doute) + '</p></div>' : '') +
        (p.garder ? "<div><h4>À quoi tu t'engages</h4><p>" + NEO.texte(p.garder) + '</p></div>' : '') +
        '</div>';
    if (p.voies.length) {
      const G = p.voies.map((v) => b.n(v.gain_mois) * 12 * b.n(v.certitude)),
        hi = Math.max(...G);
      h +=
        '<h3>' +
        esc(p.voiesTitre || "Deux façons d'y arriver") +
        '</h3>' +
        p.voies
          .map(
            (v, i) =>
              '<div class="fp-voie"><b>' +
              esc(v.nom) +
              '</b><span>' +
              P0(b.n(v.gain_mois)) +
              ' par mois, ' +
              TR().chances(b.n(v.certitude)) +
              '</span><i style="--l:' +
              ((100 * G[i]) / hi).toFixed(0) +
              '%"></i></div>'
          )
          .join('') +
        '<p class="n-note">La barre multiplie le gain par la chance.</p>';
    }
    h +=
      '<h3>Pourquoi toi</h3><p class="fp-txt">' +
      NEO.texte(p.pourToi || p.resume) +
      '</p>' +
      (p.pourToi && p.resume
        ? '<details class="fp-let"><summary>La règle, en détail</summary><p>' + NEO.texte(p.resume) + '</p></details>'
        : '');
    h +=
      '<h3>Vérifié le ' +
      b.fj(p.verifie || p.date) +
      '</h3><ul class="fp-src">' +
      (p.sources.length ? p.sources : [{n: p.source || 'La source', u: p.lien}])
        .map(
          (s) =>
            '<li>' +
            (url(s.u) ? '<a href="' + url(s.u) + '" target="_blank" rel="noopener noreferrer">' + esc(s.n) + '</a>' : esc(s.n)) +
            '</li>'
        )
        .join('') +
      '</ul>';
    h +=
      '<div class="fp-fin">' +
      horizon(p) +
      '<div class="fp-bts">' +
      bt('fp-voir', 'Voir dans la rue', {id: p.id}) +
      (p.statut === 'coulee' || p.vu || p.ferme ? '' : bt('fp-ecarter', p.etat.stop ? 'La reprendre' : 'Écarter cette piste', {id: p.id})) +
      '</div></div>';
    return h;
  }

  /* ---------- ouvrir, cocher, noter ---------- */
  function fichePiste(id, o) {
    const p = PT().trouver(M(), id);
    if (!p) return;
    F = {id, ouvert: (o && o.etape) || null};
    if (NEO.espace === 'gagner' && TR()) TR().choisir(id, {garder: 1});
    NEO.feuille({
      id: 'fp',
      titre: esc(p.nom),
      classe: 'fp-fiche',
      epingle: {k: 'piste', v: p.id},
      entete:
        '<h2><em style="--c:' +
        (TR().NEON[p.groupe] || '#ffcf6a') +
        '">' +
        svg(TR().DESSIN[p.groupe] || TR().DESSIN.aides, 22) +
        '</em><span>' +
        esc(p.nom) +
        '<small>' +
        esc(PT().GROUPES[p.groupe] || '') +
        '</small></span></h2>',
      html: '<div id="fp-corps">' + corps(p) + '</div>',
      apres: (c, retour) => {
        brancher(c);
        if (retour) {
          F = {id, ouvert: null};
          redessiner();
        }
      }
    });
  }
  function brancher(c) {
    c.addEventListener('submit', (ev) => {
      const f = ev.target.closest('form[data-act2]');
      if (!f) return;
      ev.preventDefault();
      const i = f.querySelector('input'),
        t = i.value.trim(),
        id = f.dataset.id,
        s = f.dataset.s;
      if (f.dataset.act2 === 'reponse') {
        if (!t) return;
        repondre(f.dataset.q, t, id, s);
        return;
      }
      const v = parseFloat(t.replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.'));
      if (!isFinite(v) || v < 0) {
        i.setAttribute('aria-invalid', 'true');
        B().toast('Écris un nombre, par exemple 45,50.');
        return;
      }
      if (f.dataset.act2 === 'recu') {
        PT().noter(id, (e) => {
          if (v > 0) e.recu = {v: B().r2(v), d: M().today, etape: s};
          else delete e.recu;
        });
        apres(PT().cocher(M(), id, s), v > 0 ? 'Ajouté à ton compteur.' : 'Noté.');
      } else apres(PT().chiffrer(M(), id, s, B().r2(v)), v > 0 ? 'Noté : tout est recalculé.' : 'Noté : la piste est retirée.');
    });
    const h = c.querySelector('#fp-hor');
    if (h) glisseur(h);
  }
  function glisseur(z) {
    const L = PT()
      .liste(M())
      .filter((q) => q.statut !== 'ecartee' && !q.inconnu && q.gain > 0);
    let pris = false;
    const aller = (i) => {
        const q = L[Math.max(0, Math.min(L.length - 1, i))];
        if (!q || q.id === F.id) return;
        F = {id: q.id, ouvert: null};
        redessiner(true);
        const n = $('fp-hor');
        if (n) n.focus({preventScroll: true});
      },
      ou = (ev) => {
        const r = $('fp-hor').getBoundingClientRect();
        return Math.floor(((ev.clientX - r.left) / r.width) * L.length);
      };
    z.addEventListener('pointerdown', (ev) => {
      pris = true;
      aller(ou(ev));
    });
    z.addEventListener('pointermove', (ev) => {
      if (pris && ev.buttons) aller(ou(ev));
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) =>
      z.addEventListener(t, () => {
        pris = false;
      })
    );
    z.addEventListener('keydown', (ev) => {
      const k = L.findIndex((q) => q.id === F.id),
        d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[ev.key];
      if (d) {
        ev.preventDefault();
        ev.stopPropagation();
        aller(k + d);
      }
    });
  }
  function redessiner(haut) {
    // la fiche se refait sur place, sans perdre ta position
    const z = $('fp-corps'),
      p = F && PT().trouver(M(), F.id);
    if (!z || !p) return;
    const c = z.closest('.n-corps'),
      y = c.scrollTop,
      a = document.activeElement,
      cl = a && z.contains(a) ? [a.dataset.act, a.dataset.s, a.dataset.v] : null;
    z.innerHTML = corps(p);
    const t = c.parentNode.querySelector('header h2');
    if (t)
      t.innerHTML =
        '<em style="--c:' +
        (TR().NEON[p.groupe] || '#ffcf6a') +
        '">' +
        svg(TR().DESSIN[p.groupe] || TR().DESSIN.aides, 22) +
        '</em><span>' +
        esc(p.nom) +
        '<small>' +
        esc(PT().GROUPES[p.groupe] || '') +
        '</small></span>';
    c.scrollTop = haut === true ? c.scrollHeight : y;
    const h = $('fp-hor');
    if (h) glisseur(h);
    if (cl && cl[0]) {
      const n = [...z.querySelectorAll('[data-act="' + cl[0] + '"]')].find(
        (x) => (x.dataset.s || '') === (cl[1] || '') && (x.dataset.v || '') === (cl[2] || '')
      );
      if (n) n.focus({preventScroll: true});
    }
    if (NEO.espace === 'gagner') TR().choisir(p.id, {garder: 1});
  }
  function apres(R, texte) {
    // après une étape cochée : la carte, le plan et la liste suivent ; une action de ta liste part avec
    const b = B(),
      ici = F || {},
      autres = R.filter((x, i) => (F ? x.p.id !== F.id : i > 0)).map((x) => x.p.nom);
    ici.ouvert = null;
    majPistes();
    if (ici.suite) ici.suite(R);
    else if (F) redessiner();
    const act = R.filter((x) => x.action),
      fait = texte + (autres.length ? ' Coché aussi pour ' + b.etListe(autres, 3) + '.' : '');
    b.toast(fait);
    act.forEach((x) => {
      const a = (M().D.actions || []).find((y) => y.id === x.action);
      if (a && a.statut !== 'fait')
        b.envoyer('action', {id: a.id, texte: a.texte}).then((r) => {
          if (!r.ok) b.toast(b.bilanEnvoi(r, fait));
        });
    });
  }
  function repondre(q, t, id, s) {
    const b = B(),
      x = (M().D.apprendre || []).find((y) => y.id === q);
    if (!x) return;
    b.envoyer('reponse', {id: q, question: x.question, reponse: t}).then((r) => {
      if (r.ok) {
        x.statut = 'envoyé';
        x.reponse = t;
        apres(PT().cocher(M(), id, s), 'Réponse envoyée.');
      } else b.toast(b.bilanEnvoi(r, 'Réponse envoyée.'));
    });
  }
  function majPistes() {
    if (TR()) TR().rafraichir();
    if (NEO.salir) {
      NEO.salir('gagner');
      NEO.salir('maintenant');
    }
    if (NEO.vigiePistes) NEO.vigiePistes();
  }
  const copier = (t, ok) => {
    const f = () => B().toast("Je n'ai pas pu copier : garde le doigt sur le texte.");
    try {
      navigator.clipboard.writeText(t).then(() => B().toast(ok), f);
    } catch (e) {
      f();
    }
  };

  /* ---------- l'argent vraiment touché ---------- */
  function ficheCompteur() {
    const b = B(),
      c = PT().compteur(M()),
      L = c.L;
    NEO.feuille({
      id: 'fp-compteur',
      titre: '<span>' + P(c.total) + ' vraiment touchés</span>',
      classe: 'fp-fiche',
      html:
        '<p class="fp-calc">Une pièce d\'or pour 10 €. Je compte une prime quand je la vois arriver dans tes opérations, et une économie chaque mois où le prélèvement baisse. Rien d\'autre.</p>' +
        (L.length
          ? L.map((x) =>
              NEO.ligne('<b>' + esc(x.p.nom) + '</b>', P(x.v), {
                sous:
                  x.type === 'vu'
                    ? x.p.vu.type === 'arrivee'
                      ? 'vu sur ton compte le ' + b.fj(x.date)
                      : "mesuré sur tes prélèvements jusqu'en " + b.fml(x.date)
                    : 'noté par toi' + (x.date ? ' le ' + b.fj(x.date) : ''),
                act: 'fp-fiche',
                data: ' data-id="' + x.p.id + '"'
              })
            ).join('')
          : '<p class="fp-info">Rien encore. La plus rapide à tenter : ' +
            (PT().meilleure(M()) ? esc(PT().meilleure(M()).nom) : "aucune aujourd'hui") +
            '.</p>' +
            (PT().meilleure(M()) ? '<div class="fp-bts">' + bt('fp-fiche', "L'ouvrir", {id: PT().meilleure(M()).id}, true) + '</div>' : ''))
    });
  }
  // le bouton d'une réponse vers la fiche d'une piste, tant que cette piste est ouverte
  NEO.versPiste = (id, mots) => {
    const p = PT().trouver(M(), id);
    return p && p.active ? [mots, 'fp-fiche', ' data-id="' + esc(p.id) + '"'] : undefined;
  };
  Object.assign(NEO.ACTES, {
    'fp-fiche': (b) => fichePiste(b.dataset.id),
    'fp-ouvrir': (b) => {
      const p = PT().trouver(M(), F.id),
        pr = p.E.prochaine,
        s = b.dataset.s,
        o = F.ouvert != null ? F.ouvert : pr ? pr.id : '';
      F.ouvert = o === s ? '' : s;
      redessiner();
    },
    'fp-cocher': (b) => {
      const p = PT().trouver(M(), b.dataset.id),
        s = p && p.E.L.find((x) => x.id === b.dataset.s);
      if (!s) return;
      if (s.fait && b.classList.contains('ok')) {
        PT().decocher(M(), p.id, s.id);
        F.ouvert = s.id;
        redessiner();
        majPistes();
        B().toast('Annulé.');
        return;
      }
      apres(PT().cocher(M(), p.id, s.id), s.fois > 1 && s.n + 1 < s.fois ? 'Et de ' + (s.n + 1) + ' sur ' + s.fois + '.' : "C'est noté.");
    },
    'fp-choix': (b) => {
      const p = PT().trouver(M(), b.dataset.id),
        s = p.E.L.find((x) => x.id === b.dataset.s),
        c = s.choix[+b.dataset.k];
      if (s.fait) PT().decocher(M(), p.id, s.id);
      apres(PT().cocher(M(), p.id, s.id, {choix: c}), "C'est noté.");
    },
    // un papier coché l'est pour toutes les pistes qui le demandent
    'fp-papier': (b) => {
      const c = b.dataset.s,
        on = b.getAttribute('aria-pressed') !== 'true',
        ici = $('fp-corps') && F ? PT().trouver(M(), F.id) : null,
        L = aussi(ici, c);
      PT().papier(c, on ? M().today : null);
      if (F) F.neuf = c;
      redessiner();
      majPistes();
      if (!ici) {
        // coché depuis la carte « Tes papiers » : elle vient d'être refaite, le clavier reste sur la même ligne
        const n = document.querySelector('#b-papiers [data-act="fp-papier"][data-s="' + c + '"]');
        if (n) n.focus({preventScroll: true});
      }
      B().toast(!on ? 'Annulé.' : 'Prêt' + (L.length ? (ici ? ', aussi pour ' : ' pour ') + dire(L) : '') + '.');
      if (F) F.neuf = null;
    },
    'fp-cond': (b) => {
      const id = b.dataset.id,
        c = b.dataset.s,
        av = PT().trouver(M(), id);
      PT().repondre(id, c, b.dataset.v);
      const p = PT().trouver(M(), id);
      F.neuf = c;
      redessiner();
      majPistes();
      F.neuf = null;
      B().toast(
        p.ferme
          ? "Noté : cette piste n'est pas pour toi, elle ne compte plus."
          : p.cert > av.cert
            ? 'Noté : ' + TR().chances(p.cert) + ' maintenant.'
            : "C'est noté."
      );
    },
    'fp-copier': (b) => copier(b.dataset.t, b.dataset.t + ' copié.'),
    'fp-message': (b) => {
      const p = PT().trouver(M(), b.dataset.id),
        l = lettreDe(
          p,
          p.E.L.find((x) => x.id === b.dataset.s)
        );
      if (l) copier('Objet : ' + l.objet + '\n\n' + l.corps, 'Message copié : colle-le, relis, envoie.');
    },
    'fp-train': (b) => {
      if (NEO.appel) NEO.appel.ouvrir(b.dataset.sc);
    },
    'fp-voir': (b) => {
      const id = b.dataset.id;
      NEO.fermer(() => TR().voir(id));
    },
    'fp-ecarter': (b) => {
      const id = b.dataset.id,
        p = PT().trouver(M(), id),
        stop = !p.etat.stop;
      PT().noter(id, (e) => {
        if (stop) e.stop = M().today;
        else delete e.stop;
      });
      redessiner();
      majPistes();
      B().toast(stop ? "Écartée. Elle reste en bas de la liste si tu changes d'avis." : 'De retour dans la rue.');
    }
  });
  Object.assign(NEO, {
    fichePiste,
    ficheCompteur,
    majPistes,
    piste: {
      faire,
      sousLaMain,
      ditConditions,
      ligneC,
      dire,
      quand,
      jour,
      hm,
      plage,
      bt,
      brancher,
      ouvert,
      etatCourt,
      suite: apres,
      mission: (id, suite) => {
        F = {id, ouvert: null, suite};
      },
      finMission: () => {
        F = null;
      }
    }
  });
})();
