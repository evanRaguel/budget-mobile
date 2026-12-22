'use strict';
/* Le tableau des instruments, juste sous le ciel : un cadran par instrument, avec son vrai chiffre du moment. Toucher un cadran y mène.
   Un instrument s'inscrit avec cadran: {nom, signe (dessin), lire(M) → [grand chiffre, petite phrase]} dans NEO.module. Aucun chiffre n'est calculé ici. */
(function () {
  const NEO = window.NEO,
    $ = (id) => document.getElementById(id);
  let el = null,
    M0 = null,
    file = [],
    tour = 0;

  const inscrits = () => NEO.modules.explorer.filter((o) => o.cadran).sort((a, b) => a.ordre - b.ordre);
  function rendre(n) {
    if (NEO.tiroirs && NEO.tiroirs.actif()) {
      // sur téléphone, les tiroirs portent déjà le nom et le chiffre de chaque instrument
      n.innerHTML = '';
      n._pret = false;
      el = null;
      return;
    }
    if (el !== n || !n._pret) {
      el = n;
      n._pret = true;
      M0 = null;
      n.innerHTML =
        '<nav class="s-carte" aria-label="Les instruments"><h2 class="n-cache">Les instruments</h2><div class="s-grille">' +
        inscrits()
          .map(
            (o) =>
              '<button type="button" class="s-c" data-act="s-aller" data-k="' +
              o.id +
              '"><span class="s-i">' +
              NEO.svg(o.cadran.signe, 22) +
              '</span><span class="s-t"><em>' +
              o.cadran.nom +
              '</em><small id="s-p-' +
              o.id +
              '"></small></span><b id="s-v-' +
              o.id +
              '">…</b></button>'
          )
          .join('') +
        '</div></nav>';
    }
    if (M0 === NEO.M) return;
    M0 = NEO.M;
    file = inscrits();
    const mien = ++tour;
    setTimeout(() => suivant(mien), 30);
  }
  function suivant(mien) {
    // par tranches de dix millièmes de seconde, pour ne jamais bloquer le doigt
    if (mien !== tour) return;
    const t0 = performance.now();
    while (file.length && performance.now() - t0 < 10) {
      const o = file.shift(),
        v = $('s-v-' + o.id),
        p = $('s-p-' + o.id);
      if (!v) continue;
      try {
        poser(v, p, o, o.cadran.lire(NEO.M));
      } catch (x) {
        console.error('cadran ' + o.id, x);
        poser(v, p, o, null);
      }
    }
    if (file.length) setTimeout(() => suivant(mien), 12);
  }
  function poser(v, p, o, r) {
    const c = v.closest('.s-c');
    c.classList.toggle('muet', !r);
    v.innerHTML = r ? r[0] : '';
    p.innerHTML = r ? r[1] : '';
    // le texte visible se lit tel quel ; seul un montant caché a besoin d'un autre nom
    if (r && NEO.pref.discret && /n-m/.test(r[0])) c.setAttribute('aria-label', o.cadran.nom + ' : montant caché, ' + p.textContent);
    else c.removeAttribute('aria-label');
  }
  /* aller à un instrument : il se dessine en arrivant et sa hauteur bouge ; on corrige donc la visée jusqu'à ce qu'il tienne en place */
  let arret = false,
    voyage = 0;
  function aller(id) {
    const s = $('b-' + id);
    if (!s) return;
    if (NEO.tiroirs) NEO.tiroirs.ouvrir(id, true);
    const moi = ++voyage,
      but = () => s.getBoundingClientRect().top + scrollY - 74;
    arret = false;
    NEO.glisser(but);
    let essais = 0,
      bon = 0,
      y = null;
    const veiller = () => {
      if (arret || moi !== voyage || ++essais > 12) return;
      const immobile = y != null && Math.abs(scrollY - y) < 1,
        ecart = Math.abs(s.getBoundingClientRect().top - 74),
        bout = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      y = scrollY;
      if (immobile && (ecart <= 3 || bout)) {
        if (++bon > 1) return;
      } else {
        bon = 0;
        if (immobile) NEO.glisser(but);
      }
      setTimeout(veiller, 240);
    };
    setTimeout(veiller, 720);
    s.classList.remove('s-vise');
    void s.offsetWidth;
    s.classList.add('s-vise');
  }
  ['wheel', 'touchstart', 'keydown'].forEach((t) =>
    addEventListener(
      t,
      () => {
        arret = true;
      },
      {passive: true}
    )
  ); // le doigt reprend la main
  let t = 0;
  NEO.filtre.sur(() => {
    clearTimeout(t);
    t = setTimeout(() => {
      M0 = null;
      const s = $('b-sommaire');
      if (s && s._vu && el) rendre(el);
      else if (s) s._sale = true;
    }, 140);
  }); // une sélection change les cadrans comme elle change les instruments
  NEO.ACTES['s-aller'] = (b) => aller(b.dataset.k);
  NEO.module('explorer', {id: 'sommaire', ordre: 1, large: 1, rendre});
  NEO.sommaire = {
    aller,
    inscrits,
    refaire() {
      M0 = null;
      if (el && el.isConnected) rendre(el);
    }
  };
})();
