'use strict';
/* Le pupitre d'Explorer : des graphiques qui se filtrent entre eux. Chacun montre la sélection sans lui-même, donc toujours tous les choix possibles.
   Les barres et les lignes ne sont jamais redessinées : elles changent de taille et de rang en glissant. */
(function () {
  const NEO = window.NEO,
    F = NEO.filtre,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id),
    e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    bor = (v, a, b) => Math.max(a, Math.min(b, v));
  const TR = [
      [null, 4.99, '5'],
      [5, 9.99, '10'],
      [10, 19.99, '20'],
      [20, 49.99, '50'],
      [50, 99.99, '100'],
      [100, 199.99, '200'],
      [200, 499.99, '500'],
      [500, null, '+']
    ],
    nomTr = (t) => (t[0] == null ? 'moins de 5 €' : t[1] == null ? '500 € et plus' : t[0] + ' à ' + Math.round(t[1]) + ' €');
  const SEM = [1, 2, 3, 4, 5, 6, 0],
    RANGS = {cat: ['Postes', (x) => x.cat], march: ['Enseignes', (x) => x.cle], lieu: ['Lieux', (x) => x.ville]};
  let rg = 'cat',
    tout = false;

  /* ---------- des barres qui changent de taille ---------- */
  function barres(id, titre, dim, L, o) {
    // L : [{v, nom, axe}] ; o.plage : glisser choisit une plage
    return {
      id,
      dim,
      L,
      o,
      html:
        '<section class="c-bloc" id="' +
        id +
        '"><p class="c-tit"><span>' +
        titre +
        '</span><output class="c-lu"></output></p><div class="c-plan" role="group" aria-label="' +
        titre +
        '">' +
        L.map((x, k) => '<button type="button" class="c-b" data-k="' + k + '" tabindex="' + (k ? -1 : 0) + '"><i></i></button>').join('') +
        '</div><div class="c-axe" aria-hidden="true">' +
        L.map((x, k) =>
          x.axe
            ? '<span style="left:' +
              (((k + (x.bord ? 1 : 0.5)) / L.length) * 100).toFixed(2) +
              '%"' +
              (x.an ? ' class="an"' : '') +
              '>' +
              x.axe +
              '</span>'
            : ''
        ).join('') +
        '</div></section>',
      brancher() {
        const z = $(id),
          pl = z.querySelector('.c-plan'),
          T = this;
        T.b = [...pl.children];
        let d = null,
          m = null;
        const ou = (ev) => {
            const r = pl.getBoundingClientRect();
            return bor(Math.floor(((ev.clientX - r.left) / r.width) * L.length), 0, L.length - 1);
          },
          peindre = () => {
            const a = Math.min(d, m),
              y = Math.max(d, m);
            T.b.forEach((x, k) => x.classList.toggle('prend', d != null && k >= a && k <= y));
            if (d != null) T.lire(m, a, y);
          };
        pl.addEventListener('pointerdown', (ev) => {
          if (ev.button > 0) return;
          d = m = ou(ev);
          peindre();
        });
        pl.addEventListener('pointermove', (ev) => {
          const k = ou(ev);
          if (d == null) {
            if (ev.pointerType === 'mouse') T.lire(k);
            return;
          }
          if (k !== m) {
            m = k;
            peindre();
          }
        });
        pl.addEventListener('pointerleave', () => {
          if (d == null) T.lire(null);
        });
        const fin = (ev) => {
          if (d == null) return;
          const a = Math.min(d, m),
            y = Math.max(d, m);
          d = null;
          T.b.forEach((x) => x.classList.remove('prend'));
          if (ev.type === 'pointercancel') {
            T.lire(null);
            return;
          }
          T.choisir(a, y);
        };
        pl.addEventListener('pointerup', fin);
        addEventListener('pointercancel', fin);
        pl.addEventListener('click', (ev) => {
          if (ev.detail === 0 && ev.target.closest('.c-b')) {
            const k = +ev.target.closest('.c-b').dataset.k;
            T.choisir(k, k);
          }
        });
        pl.addEventListener('keydown', (ev) => {
          const s = {ArrowLeft: -1, ArrowRight: 1}[ev.key];
          if (!s) return;
          ev.preventDefault();
          ev.stopPropagation();
          const k = bor(+(ev.target.dataset.k || 0) + s, 0, L.length - 1);
          T.b.forEach((x, j) => {
            x.tabIndex = j === k ? 0 : -1;
          });
          T.b[k].focus();
          T.lire(k);
        });
      },
      choisir(a, y) {
        if (dim === 'per') {
          if (a === y) F.basculer('per', C.mPer(L[a].v));
          else F.poser('per', F.periode(L[a].v + '-01', L[y].v + '-' + B().dim(L[y].v)));
        } else if (dim === 'wd') {
          if (a === y) F.basculer('wd', L[a].v);
          else
            F.poser(
              'wd',
              L.slice(a, y + 1).map((x) => x.v)
            );
        } else if (a === y) F.basculer('montant', [L[a].v[0], L[a].v[1]]);
        else F.poser('montant', [L[a].v[0], L[y].v[1]]);
      },
      lire(k, a, y) {
        const o2 = $(id).querySelector('.c-lu');
        if (a != null && y > a) {
          const v = B().sum(this.val.slice(a, y + 1), (x) => x);
          o2.innerHTML = P(v, {rond: 1}) + ' <span>' + e(L[a].nom + ' à ' + L[y].nom) + '</span>';
          return;
        }
        if (k == null) {
          const on = this.b.map((x, j) => (x.classList.contains('on') ? j : -1)).filter((j) => j >= 0);
          if (on.length === 1) k = on[0];
          else {
            const v = this.val,
              m = v.length ? Math.max(...v) : 0,
              j = v.indexOf(m);
            o2.innerHTML = on.length ? '' : m > 0 ? P(m, {rond: 1}) + ' <span>' + e(L[j].nom) + ', le plus haut</span>' : '';
            return;
          }
        }
        o2.innerHTML =
          P(this.val[k], {rond: 1}) +
          ' <span>' +
          e(L[k].nom) +
          (this.nb[k] ? ', ' + B().plural(this.nb[k], 'fois', 'fois') : '') +
          '</span>';
      },
      maj() {
        const G = L.map(() => []),
          iv = o.de;
        F.liste(dim).forEach((x) => {
          const k = iv(x);
          if (k != null && k >= 0) G[k].push(x);
        });
        this.val = G.map((g) => F.val(dim, g));
        this.nb = G.map((g) => F.nb(dim, g));
        const mx = Math.max(...this.val, 1),
          ch = L.map((x) => F.choisi(dim, dim === 'per' ? C.mPer(x.v) : x.v)),
          un = dim === 'montant' ? F.etat().min != null || F.etat().max != null : dim === 'per' ? !!F.etat().per[0] : !!F.etat().wd;
        const S = F.etat();
        this.b.forEach((x, k) => {
          const on =
            un &&
            (dim === 'montant'
              ? (S.min == null || (L[k].v[0] || 0) >= S.min - 0.005) && (S.max == null || (L[k].v[1] || 1e9) <= S.max + 0.005)
              : ch[k]);
          x.classList.toggle('on', on);
          x.classList.toggle('hors', un && !on);
          x.firstChild.style.height = ((Math.max(0, this.val[k]) / mx) * 100).toFixed(1) + '%';
          x.setAttribute('aria-pressed', String(on));
          x.setAttribute(
            'aria-label',
            L[k].nom + ' : ' + (NEO.pref.discret ? 'montant caché' : B().eur0(this.val[k])) + ', ' + this.nb[k] + ' fois'
          );
        });
        this.lire(null);
      }
    };
  }
  /* ---------- un classement dont les lignes glissent d'un rang à l'autre ---------- */
  const HL = 54;
  const rang = {
    el: null,
    L: new Map(),
    maj() {
      const f = RANGS[rg][1],
        X = NEO.base(NEO.M),
        G = {};
      F.liste(rg).forEach((x) => {
        const k = f(x);
        if (k) (G[k] = G[k] || []).push(x);
      });
      const R = Object.keys(G)
          .map((k) => ({k, L: G[k], v: F.val1(G[k])}))
          .filter((x) => x.v > 0.004)
          .sort((a, b) => b.v - a.v || (a.k < b.k ? -1 : 1)),
        tot = B().sum(R, (x) => x.v),
        n = tout ? Math.min(R.length, 40) : Math.min(R.length, 6),
        mx = R.length ? R[0].v : 1,
        vus = new Set();
      const z = this.el;
      if (!z) return;
      const ici = R.slice(0, n),
        ch = R.findIndex((x) => F.choisi(rg, x.k));
      if (ch >= n) ici[n - 1] = R[ch]; // la ligne choisie reste à l'écran
      ici.forEach((x, k) => {
        vus.add(x.k);
        let b = this.L.get(x.k);
        const nv = !b;
        if (nv) {
          b = document.createElement('button');
          b.type = 'button';
          b.className = 'c-r';
          b.innerHTML = '<i class="n-puce"></i><span class="c-rn"></span><span class="c-rv"></span><span class="c-rb"><i></i></span>';
          b.dataset.act = 'c-rang';
          b.dataset.v = x.k;
          b.style.transform = 'translate3d(0,' + (k * HL + 14) + 'px,0)';
          b.style.opacity = '0';
          z.appendChild(b);
          this.L.set(x.k, b);
          b.getBoundingClientRect();
        }
        const nom = rg === 'march' ? X.marchands[x.k].nom : x.k,
          on = F.choisi(rg, x.k);
        b.style.transform = 'translate3d(0,' + k * HL + 'px,0)';
        b.style.opacity = '1';
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
        b.children[0].style.setProperty(
          '--p',
          rg === 'lieu' ? '#8fceff' : F.recu() ? '#ffd36a' : window.HORIZON.TEINTE[x.L[0].grp] || window.HORIZON.TEINTE.Autres
        );
        b.children[1].innerHTML =
          e(nom) +
          '<small>' +
          B().plural(F.nb1(x.L), 'fois', 'fois') +
          (tot ? ', ' + (x.v / tot < 0.01 ? 'moins de 1' : Math.round((x.v / tot) * 100)) + ' %' : '') +
          '</small>';
        b.children[2].innerHTML = P(x.v, {rond: x.v >= 100});
        b.children[3].firstChild.style.width = Math.max(0.8, (x.v / mx) * 100).toFixed(1) + '%';
      });
      this.L.forEach((b, k) => {
        if (!vus.has(k)) {
          b.style.opacity = '0';
          this.L.delete(k);
          setTimeout(() => b.remove(), 320);
        }
      });
      z.style.height = Math.max(1, n) * HL + 'px';
      const s = $('c-suite');
      s.hidden = R.length <= 6;
      s.textContent = tout
        ? 'Réduire'
        : 'Voir les ' +
          Math.min(40, R.length) +
          (R.length > 40 ? ' premiers' : '') +
          {cat: ' postes', march: R.length > 40 ? ' ' : ' enseignes', lieu: ' lieux'}[rg].trimEnd();
      z.classList.toggle('vide', !R.length);
    }
  };
  let BA = [];
  const phrase = () => {
    const r = F.resume();
    return F.actif()
      ? (r.n ? B().plural(r.n, 'opération') + '. ' : '') + "Touche encore ce qui est choisi pour l'enlever."
      : 'Touche une barre ou une ligne, glisse pour prendre une plage : tout le reste suit.';
  };
  NEO.module('explorer', {
    id: 'croise',
    ordre: 10,
    haut: 900,
    cadran: {
      nom: 'Tout en détail',
      signe: '<path d="M5 20V11M10 20V5M15 20v-7M20 20V8"/>',
      lire: (M) => {
        const r = F.resume();
        return [
          P(r.v, {rond: Math.abs(r.v) >= 100}),
          F.actif() ? 'dans ta sélection' : 'dépensés en ' + B().plural(Math.max(1, Math.round((M.months.length - 1) / 12)), 'an')
        ];
      }
    },
    rendre: (el, M) => {
      const b = B(),
        ms = M.months.filter((m) => m <= M.cur),
        im = {};
      ms.forEach((m, k) => {
        im[m] = k;
      });
      if (!el._pret || el._n !== ms.length) {
        el._pret = true;
        el._n = ms.length;
        const lm = ms.map((m, k) => ({
          v: m,
          nom: b.fml(m),
          axe: m.slice(5) === '01' || (k === 0 && ms[1] && ms[1].slice(5) !== '01') ? m.slice(0, 4) : '',
          an: true
        }));
        BA = [
          barres('c-mois', 'Par mois', 'per', lm, {de: (x) => (im[x.mois] == null ? -1 : im[x.mois])}),
          barres(
            'c-sem',
            'Par jour',
            'wd',
            SEM.map((d) => ({v: d, nom: F.JOURS[d], axe: b.JOURSL ? F.JOURS[d].slice(0, 1).toUpperCase() : ''})),
            {de: (x) => SEM.indexOf(x.wd)}
          ),
          barres(
            'c-tr',
            'Par montant',
            'montant',
            TR.map((t, k) => ({v: t, nom: nomTr(t), axe: k % 2 ? '' : t[2] + ' €', bord: true})),
            {
              de: (x) => {
                const v = Math.abs(x.v);
                return x.v < 0 || F.recu()
                  ? TR.findIndex((t) => (t[0] == null || v >= t[0] - 0.004) && (t[1] == null || v < t[1] + 0.006))
                  : -1;
              }
            }
          )
        ];
        el.innerHTML = NEO.bloc(
          '<span id="c-titre"></span>',
          '<span id="c-note"></span>',
          '<div class="f-seg c-sens" role="group" aria-label="Dépenses ou argent reçu"><button type="button" data-act="c-sens" data-s="">Dépensé</button><button type="button" data-act="c-sens" data-s="recu">Reçu</button></div>' +
            BA[0].html +
            '<div class="c-duo">' +
            BA[1].html +
            BA[2].html +
            '</div><p class="n-note c-remb" id="c-remb"></p><div class="f-seg" id="c-seg" role="group" aria-label="Classer par">' +
            Object.keys(RANGS)
              .map((k) => '<button type="button" data-act="c-par" data-r="' + k + '">' + RANGS[k][0] + '</button>')
              .join('') +
            '</div><div class="c-rang" id="c-rang"></div><button type="button" class="g-suite" id="c-suite" data-act="c-tout"></button><div class="d-boutons"><button type="button" class="d-bt" data-act="f-ops">Voir les opérations</button><button type="button" class="d-bt" data-act="f-demander">Creuser avec l\'agent</button></div>'
        );
        BA.forEach((x) => x.brancher());
        rang.el = $('c-rang');
        rang.L.clear();
      }
      majP();
    }
  });
  function majP() {
    if (!rang.el || !rang.el.isConnected) return;
    const r = F.resume();
    $('c-titre').innerHTML = P(r.v, {rond: Math.abs(r.v) >= 100}) + ' en détail';
    $('c-note').textContent = phrase();
    BA.forEach((x) => x.maj());
    const rb = F.recu() ? 0 : NEO.bilan(F.liste('montant')).rembourse;
    $('c-remb').innerHTML =
      rb > 0.5
        ? 'Par montant, chaque paiement compte en entier. Les ' + P(rb, {rond: 1}) + " qu'on t'a remboursés sont déjà retirés du total."
        : '';
    document.querySelectorAll('#c-seg [data-r]').forEach((b) => {
      const on = b.dataset.r === rg;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('.c-sens button').forEach((b) => {
      const on = (b.dataset.s === 'recu') === F.recu();
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    rang.maj();
  }
  Object.assign(NEO.ACTES, {
    'c-rang': (b) => F.basculer(rg, b.dataset.v),
    'c-par': (b) => {
      rg = b.dataset.r;
      tout = false;
      rang.L.forEach((x) => x.remove());
      rang.L.clear();
      majP();
    },
    'c-tout': () => {
      tout = !tout;
      rang.maj();
    },
    'c-sens': (b) => F.poser('sens', b.dataset.s || null)
  });

  /* ---------- la barre qui suit : la sélection reste sous les yeux ---------- */
  let barre = null;
  function poserBarre() {
    if (barre) return;
    barre = document.createElement('div');
    barre.className = 'f-barre';
    barre.id = 'f-barre';
    const fixe = document.createElement('div'); // le bloc fixe reste nu : la barre est peinte dedans, une seule fois
    fixe.className = 'f-fixe';
    fixe.appendChild(barre);
    $('neo').appendChild(fixe);
    addEventListener('scroll', montrerBarre, {passive: true});
  }
  function montrerBarre() {
    if (!barre) return;
    const h = $('i-explorer'),
      v = NEO.espace === 'explorer' && innerWidth < 1100 && h && scrollY > h.offsetHeight - 150 && F.actif();
    if (v !== barre._v) {
      barre._v = v;
      barre.classList.toggle('on', v);
      barre.inert = !v;
    }
  }
  function majBarre() {
    poserBarre();
    const r = F.resume();
    barre.innerHTML =
      '<button type="button" class="f-tot" data-act="x-haut" aria-label="Remonter au ciel">' +
      P(r.v, {rond: Math.abs(r.v) >= 1000}) +
      '</button>' +
      F.pucesHTML();
    montrerBarre();
  }
  NEO.ACTES['x-haut'] = () => NEO.glisser(0);
  F.sur(() => {
    if (NEO.espace === 'explorer') majP();
    majBarre();
  });
  NEO.croise = {maj: majP, barres: () => BA, rang};
})();
