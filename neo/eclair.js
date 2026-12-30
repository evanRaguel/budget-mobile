'use strict';
/* L'éclair : ce que tu vois avant que la page soit prête. Rien n'est calculé ici.
   Le même jour : les derniers mots affichés et la ville telle que tu l'as quittée, gardés sur cet appareil.
   Un autre jour : la ville et la date d'aujourd'hui, le chiffre arrive. La première fois : où en est le chargement.
   Un bouton touché trop tôt n'est pas perdu : il s'ouvre dès que la page répond. */
window.ECLAIR = (() => {
  const CLE = 'neo-eclair',
    $ = (id) => document.getElementById(id),
    racine = document.documentElement,
    E = {jour: false, photo: false, pret: false, panne: false};
  let voulu = '',
    tour = 0;
  const lire = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k) || 'null');
    } catch (e) {
      return null;
    }
  };
  const aujourdhui = () =>
    new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Guadeloupe', year: 'numeric', month: '2-digit', day: '2-digit'}).format(
      new Date()
    );
  const enToutesLettres = () => {
    const t = new Date()
      .toLocaleDateString('fr-FR', {timeZone: 'America/Guadeloupe', weekday: 'long', day: 'numeric', month: 'long'})
      .replace(/ 1 /, ' 1er ');
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  E.oublier = () => {
    sessionStorage.removeItem('neo-ici');
    localStorage.removeItem('neo-ici');
  };
  // La page est relancée (par ton téléphone, qui manquait de mémoire, ou par une nouvelle version) : où tu en étais, neo/reprise.js y retourne.
  // Depuis l'icône, moins de cinq minutes après l'avoir quittée : pareil. Un autre jour, ou plus tard : le premier écran
  E.reprise = (() => {
    try {
      history.scrollRestoration = 'manual'; // sinon le navigateur remettrait la hauteur d'un autre écran, ou d'une vieille version
      const s = (history.state && history.state.neo) || null, // ce que « retour » connaît déjà
        relancee = !!s || !!(performance.navigation && performance.navigation.type), // le même onglet : après un arrêt, Chrome oublie l'historique, pas la relance
        installee = navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches),
        lire = (ou) => JSON.parse(ou.getItem('neo-ici') || 'null'),
        ici = lire(sessionStorage), // cet onglet ; l'autre réserve est commune à toute la page
        i = ici || (relancee || installee ? lire(localStorage) : null),
        la =
          i && i.j === aujourdhui() && (s ? i.e === s.espace && i.d === (s.dossier || '') : (ici && relancee) || Date.now() - i.at < 3e5);
      E.suite = relancee || installee || !!la; // cette ouverture continue la précédente
      if (!E.suite) return null;
      // un endroit ne sert qu'une fois, et n'est retenu que quand tu quittes la page. Si elle s'est arrêtée sous tes yeux, il n'y en a pas :
      // elle repart du premier écran, au lieu de retourner s'arrêter au même endroit
      if (!document.hidden) E.oublier();
      if (!la) return s ? {e: 'maintenant'} : null;
      return Object.assign(i, {pile: s}); // ce qui était ouvert est déjà dans l'historique : « retour » le refermera
    } catch (e) {
      return null;
    }
  })();
  // un ciel et une rue simples, aux couleurs de l'heure, quand aucune photo ne peut servir
  function decor() {
    const h = new Date().toLocaleTimeString('fr-FR', {timeZone: 'America/Guadeloupe', hour: '2-digit', minute: '2-digit'}),
      jour = h > '07:00' && h < '17:00',
      nuit = h < '05:20' || h > '18:20',
      C = (jour ? '14509e 2f78c8 86b8e4 dfeaf0' : nuit ? '04061a 121643 2a2558 4a3363' : '0e1640 53357e d8706e ffc27e')
        .split(' ')
        .map((x) => '#' + x);
    return 'linear-gradient(180deg,' + C[0] + ' 0,' + C[1] + ' 34%,' + C[2] + ' 60%,' + C[3] + ' 78%,#17102b 78.2%,#0b0a1c 92%)';
  }
  const dire = (etiq, grand, sous, s2) => {
    $('n-etiq').textContent = etiq;
    $('n-grand').textContent = grand;
    $('n-sous').innerHTML = sous;
    $('n-sous2').innerHTML = s2 || '&nbsp;';
  };

  /* ---------- à l'ouverture ---------- */
  function montrer() {
    const pref = lire('neo-pref') || {},
      discret = !!(pref.discret || pref.depart),
      vu = lire(CLE),
      k = vu && vu.etiq && vu.grand ? vu : null;
    racine.classList.toggle('n-discret', discret);
    racine.classList.add('n-ecl');
    $('neo').hidden = false;
    $('n-frais').className = 'n-frais wait';
    $('n-frais').lastElementChild.textContent = 'Je vérifie…';
    const z = document.querySelector('#n-zooms [data-z=mois]');
    if (z) z.classList.add('on');
    // la photo ne sert que sur un écran de la même forme, et jamais avec des montants dessinés quand tu les as cachés
    const f = document.createElement('div');
    f.id = 'n-eclair';
    E.photo = !!(k && k.photo && Math.abs(k.l / k.h - innerWidth / innerHeight) < 0.05 && (!discret || k.discret));
    f.style.backgroundImage = E.photo ? 'url(' + k.photo + ')' : decor();
    $('neo').insertBefore(f, $('neo').firstChild);
    if (k && k.jour === aujourdhui()) {
      E.jour = true;
      dire(k.etiq, k.grand, k.sous, k.s2);
      $('n-grand').classList.toggle('n-neg', !!k.neg);
      if (k.date && k.l === innerWidth) {
        $('n-date').style.transform = k.date;
        $('n-date').classList.add('n-la');
      }
      if (k.alerte) {
        $('n-vigie').className = k.niveau;
        $('n-vigie').innerHTML = k.alerte;
        $('n-vigie').style.animation = 'none'; // déjà là la dernière fois : elle n'arrive pas, elle est là
        $('n-vigie').hidden = false;
      }
    } else if (k || lire('budget-cache')) dire(enToutesLettres(), '…', 'Je recompte ta journée');
    else {
      dire(
        'Première ouverture ici',
        '0 %',
        'Je range la page sur cet appareil',
        "<span>Les prochaines fois, elle s'ouvrira tout de suite.</span>"
      );
      $('n-grand').classList.remove('n-m');
      tour = setInterval(avancer, 120);
    }
    const r = E.reprise;
    scrollTo(0, 0);
    if (r && (r.e !== 'maintenant' || r.d || r.k)) {
      choisir(document.querySelector('#n-dock [data-espace="' + r.e + '"]'));
      $('n-sous2').innerHTML = '<span>Je te ramène où tu étais</span>';
    }
  }
  const choisir = (b) => {
    if (!b) return;
    b.parentNode.querySelectorAll('.on').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
  };
  // la part des fichiers déjà arrivés ; les dix derniers points sont pour la lecture de tes comptes
  function avancer() {
    const S = document.querySelectorAll('script[defer]').length,
      n = performance.getEntriesByType ? performance.getEntriesByType('resource').filter((e) => e.initiatorType === 'script').length : 0,
      p = S && document.readyState !== 'loading' ? Math.min(90, Math.round((n / S) * 90)) : 0;
    if (E.pret) return;
    $('n-grand').textContent = p + ' %';
    if (p >= 90) $('n-sous').textContent = 'Je lis tes comptes dans ton dépôt privé';
  }

  /* ---------- la page est prête : elle prend la place, sans à-coup ---------- */
  function fini() {
    if (E.pret) return;
    E.pret = true;
    clearInterval(tour);
    document.removeEventListener('click', touche, true);
    $('n-grand').classList.add('n-m');
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        racine.classList.remove('n-ecl');
        $('n-date').classList.remove('n-la');
        setTimeout(() => {
          const f = $('n-eclair');
          if (f) f.remove();
        }, 700);
      })
    );
    if (voulu)
      setTimeout(() => {
        const b = document.querySelector(voulu);
        if (b && !$('neo').hidden) b.click();
      }, 0);
  }
  function touche(ev) {
    const b = ev.target.closest && ev.target.closest('#n-dock button, #n-tete button, .n-temps button, #n-son, #n-date, #n-vigie');
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    voulu = b.dataset.espace
      ? '#n-dock [data-espace="' + b.dataset.espace + '"]'
      : b.dataset.z
        ? '#n-zooms [data-z="' + b.dataset.z + '"]'
        : '#' + b.id;
    choisir(b);
  }
  // un fichier n'est pas arrivé : la page ne démarre pas à moitié, elle le dit et propose de recommencer
  function perdu(ev) {
    if (E.pret || !ev.target || ev.target.tagName !== 'SCRIPT') return;
    E.panne = true;
    clearInterval(tour);
    $('lock').hidden = true;
    $('neo').hidden = false;
    dire('Le réseau a coupé', 'Pause', "Il manque un morceau de la page. Tes données n'ont pas bougé.", '');
    $('n-frais').className = 'n-frais bad';
    $('n-frais').lastElementChild.textContent = 'Réseau coupé';
    $('n-grand').classList.remove('n-m');
    const v = $('n-vigie');
    v.className = 'v-past v-info';
    v.innerHTML = '<span>Recommencer</span>';
    v.onclick = () => location.reload();
    v.hidden = false;
    document.removeEventListener('click', touche, true);
  }

  /* ---------- ce qui reste pour la prochaine ouverture ---------- */
  // Une petite photo de la ville, sans ouvrir ni bouger quoi que ce soit. null si l'écran d'accueil n'est pas au repos sur aujourd'hui.
  function photo() {
    const H = window.HORIZON,
      S = H.S;
    if (window.NEO.espace !== 'maintenant' || Math.round(S.c) !== S.T.auj) return null;
    const c = H.photo(Math.round(Math.max(214, Math.min(480, innerWidth * 0.55))));
    return c && {photo: c.toDataURL('image/jpeg', 0.62), l: innerWidth, h: innerHeight, discret: racine.classList.contains('n-discret')};
  }
  // avecPhoto : vrai quand la photo a pu être prise. Sans photo possible, rien n'est réécrit deux fois pour le même calcul.
  let garde = null;
  function garder(avecPhoto) {
    const N = window.NEO,
      H = window.HORIZON,
      M = N && N.M;
    // l'écran d'accès a pris la place (clé refusée ou retirée) : plus rien ne s'écrit sur l'appareil
    if (!E.pret || !M || !H || !H.S.T || M.D.sim || $('neo').hidden) return false;
    try {
      const neuve = avecPhoto ? photo() : null;
      if (avecPhoto && !neuve && garde === M) return false;
      garde = M;
      const m = H.mots(H.S.T.auj),
        h = N.heures && N.heures.actif(),
        t = (x) => N.fine(h ? N.heures.enHeures(x) : x), // les mêmes espaces insécables que la page
        av = lire(CLE) || {},
        vg = $('n-vigie'),
        p = neuve || {photo: av.photo, l: av.l, h: av.h, discret: av.discret};
      localStorage.setItem(
        CLE,
        JSON.stringify(
          Object.assign(
            {
              jour: M.today,
              etiq: N.fine(m.etiq),
              grand: t(m.fmt(m.v)),
              neg: m.neg,
              sous: t(m.sous),
              s2: '<span>' + t(m.s2) + '</span>' + (($('n-sous2').querySelector('svg') || {}).outerHTML || ''),
              alerte: vg.dataset.id && vg.dataset.vide === '' ? vg.innerHTML : '',
              niveau: vg.className,
              date: Math.round(H.S.c) === H.S.T.auj && H.S.ct == null ? $('n-date').style.transform : av.date
            },
            p
          )
        )
      );
      return !!neuve;
    } catch (e) {
      try {
        localStorage.removeItem(CLE); // plus de place : la prochaine ouverture se fera sans éclair
      } catch (x) {}
      return true;
    }
  }
  /* Ce qui s'arrête en route, retenu dès la première seconde. Une partie de la page qui casse ne se voit pas toujours, et personne ne lit la
     console d'un téléphone : app.js l'écrit une fois dans tes réglages, et ton agent le lit. Rien que le message du navigateur et la ligne du
     programme. Une coupure de réseau n'est pas un défaut, l'extension d'un navigateur non plus */
  const arrets = [],
    COUPURE = /load failed|failed to fetch|networkerror|(?:network|internet) connection|cancell?ed|abort|resizeobserver|\b[45]\d\d$/i;
  function retenir(x, dans) {
    if (!x || x.status || COUPURE.test(x.name + ' ' + x.message)) return;
    const ou = String(x.stack || '')
      .split('\n')
      .filter((l) => l.includes(location.host + '/'))
      .map((l) => (/([\w-]+\.js)[^:]*:(\d+)/.exec(l) || []).slice(1).join(':'))
      .filter(Boolean);
    if (!ou.length || arrets.length > 7) return;
    arrets.push({quoi: (x.name + ' : ' + x.message).slice(0, 160), ou: ou.slice(0, 3).join(' < '), dans: String(dans || '').slice(0, 60)});
    if (E.surArret) E.surArret();
  }
  const ecrit = console.error;
  console.error = function (...L) {
    ecrit.apply(console, L);
    retenir(
      L.find((x) => x instanceof Error),
      typeof L[0] === 'string' ? L[0] : ''
    );
  };
  window.addEventListener('error', (ev) => retenir(ev.error, 'en direct'));
  window.addEventListener('unhandledrejection', (ev) => retenir(ev.reason instanceof Error ? ev.reason : null, 'en attente'));
  Object.assign(E, {fini, garder, decor, arrets});

  let jeton = false;
  try {
    jeton = /[#&]t=github_pat_/.test(location.hash) || !!localStorage.getItem('budget-tok');
  } catch (e) {}
  window.addEventListener('error', perdu, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) garder(false);
  });
  window.addEventListener('pagehide', () => garder(false));
  if (jeton) {
    document.addEventListener('click', touche, true);
    try {
      montrer();
    } catch (e) {
      console.error(e);
    }
  } else if ($('lock')) {
    $('lock').innerHTML = '<div class="lk"><h1>Ton budget</h1><p>J\'ouvre la page…</p></div>'; // l'écran d'accès arrive avec le moteur
    $('lock').style.backgroundImage = decor();
    $('lock').hidden = false;
  }
  return E;
})();
