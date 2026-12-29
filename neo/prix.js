'use strict';
/* « Je peux me l'acheter ? », tout en haut du premier écran.
   Tu tapes un prix : la réponse tombe, et ta ville descend d'autant à partir d'aujourd'hui.
   Aucun calcul ici : la réponse vient de l'outil « Je peux me l'acheter ? » (neo/achat.js), la même partout. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  let ouvert = false,
    ici = true, // on regarde aujourd'hui
    prix = 0,
    attente = 0,
    peint = 0,
    mesure = null; // ouverte, elle suit la largeur des mots du haut

  const lire = (t) => {
    const v = parseFloat(String(t).replace(/\s/g, '').replace(',', '.'));
    return v > 0 && v < 1e5 ? B().r2(v) : 0;
  };
  // le bouton tient à droite du grand chiffre ; s'il est trop large (un solde à quatre chiffres), il passe dessous
  function placer() {
    const f = $('n-prix'),
      g = $('n-grand');
    if (!f || f.hidden || !g.offsetWidth) return;
    const r = document.createRange();
    r.selectNodeContents(g);
    const l = r.getBoundingClientRect().width,
      bas = innerWidth < 900 && !NEO.couche() && l + 146 > g.offsetWidth;
    f.style.setProperty('--px-g', Math.round(l + 16) + 'px'); // téléphone couché : juste après le chiffre
    f.style.setProperty('--px-t', Math.round(g.offsetTop + g.offsetHeight / 2) + 'px'); // à mi-hauteur du chiffre, quelle que soit sa taille
    if (innerWidth >= 900) {
      // sur ordinateur, ouverte, elle se pose dans le ciel à droite des mots : ni eux ni la ville ne sont cachés
      const g0 = f.parentNode.getBoundingClientRect().left;
      let d = 0;
      for (const e of f.parentNode.children) {
        if (e === f || e.hidden) continue;
        r.selectNodeContents(e);
        d = Math.max(d, r.getBoundingClientRect().right);
      }
      const place = innerWidth - 24 - g0;
      d = Math.round(Math.min(d - g0 + 44, place - 320));
      f.style.setProperty('--px-d', d + 'px');
      f.style.setProperty('--px-w', Math.min(460, place - d) + 'px');
    }
    if (bas !== f.classList.contains('bas')) f.classList.toggle('bas', bas);
  }
  function montrer() {
    const f = $('n-prix');
    if (!f) return;
    const oui = ici && !!NEO.M && !!(NEO.achat && B().verdictAchat);
    if (!oui && ouvert) fermer();
    if (f.hidden === oui) f.hidden = !oui;
    if (oui) placer();
  }
  function repondre() {
    const z = $('n-px-r'),
      P = NEO.prix;
    if (!prix) {
      z.innerHTML = '<p class="n-px-v">Écris un prix : je te réponds tout de suite.</p>';
      return;
    }
    const r = NEO.achat.essai(prix);
    if (!r) {
      z.innerHTML = NEO.sansSolde('<b>Je ne peux pas te le dire.</b>');
      return;
    }
    z.innerHTML =
      '<p class="n-px-v"><b class="u-mot ' +
      r.mot +
      '">' +
      r.dit +
      '.</b> ' +
      r.phrase +
      '</p>' +
      (r.jour > 0 ? '<p class="n-px-j">Ensuite, <b>' + P(r.jour) + "</b> par jour jusqu'à ta paye.</p>" : '') +
      '<div class="n-px-a"><button type="button" class="d-bt" data-act="achat" data-v="' +
      prix +
      '">Tout voir</button><button type="button" class="d-bt" data-act="px-pris">Je l\'ai acheté</button></div>';
  }
  function taper() {
    prix = lire($('n-px').value);
    clearTimeout(attente);
    clearTimeout(peint);
    attente = setTimeout(repondre, 50);
    peint = setTimeout(() => window.HORIZON.essayer(prix), 220); // la ville suit quand la main s'arrête
  }
  function ouvrir(v) {
    if (ouvert) return;
    ouvert = true;
    placer();
    // l'alerte du haut peut s'écrire après l'ouverture : la place se remesure dès que les mots changent de taille
    if (window.ResizeObserver) (mesure = mesure || new ResizeObserver(placer)).observe($('n-prix').parentNode);
    $('n-prix').classList.add('ouvert');
    $('n-heros').classList.add('n-px-la');
    $('n-px-o').hidden = false;
    $('n-px-b').setAttribute('aria-expanded', 'true');
    const i = $('n-px');
    i.value = v ? String(v).replace('.', ',') : '';
    prix = lire(i.value);
    repondre();
    i.focus({preventScroll: true});
    if (prix) window.HORIZON.essayer(prix);
    addEventListener('keydown', touche, true);
    document.addEventListener('pointerdown', ailleurs, true);
  }
  function fermer(rendre) {
    if (!ouvert) return;
    ouvert = false;
    clearTimeout(attente);
    clearTimeout(peint);
    $('n-prix').classList.remove('ouvert');
    $('n-heros').classList.remove('n-px-la');
    if (mesure) mesure.disconnect();
    $('n-px-o').hidden = true;
    $('n-px-b').setAttribute('aria-expanded', 'false');
    if (rendre) $('n-px-b').focus({preventScroll: true});
    window.HORIZON.essayer(0);
    removeEventListener('keydown', touche, true);
    document.removeEventListener('pointerdown', ailleurs, true);
  }
  const touche = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      fermer(true);
    }
  };
  // toucher la ville referme : elle remonte à sa vraie hauteur
  const ailleurs = (e) => {
    if (e.target.closest('#n-prix')) return;
    fermer();
    if (e.target.closest('#n-heros') && !e.target.closest('button,a,input')) e.stopPropagation(); // ce toucher ne fait que refermer
  };
  function brancher() {
    const f = $('n-prix');
    if (!f || f._pret) return;
    f._pret = true;
    $('n-px-b').onclick = () => ouvrir();
    $('n-px-x').onclick = () => fermer(true);
    $('n-px').oninput = taper;
    f.onsubmit = (e) => {
      e.preventDefault();
      $('n-px').blur(); // le clavier descend : la réponse et la ville restent
    };
    addEventListener('resize', placer);
  }
  NEO.ACTES['px-pris'] = () => {
    const v = prix;
    fermer();
    NEO.phrase.ouvrir((v % 1 ? v.toFixed(2) : String(v)).replace('.', ',') + ' € ');
  };
  NEO.prixVite = {
    // appelé à chaque jour regardé : la question ne se pose que pour aujourd'hui
    jour(oui) {
      brancher();
      ici = oui;
      montrer();
      if (ouvert) repondre();
    },
    ouvrir,
    fermer,
    etat: () => ({ouvert, prix})
  };
})();
