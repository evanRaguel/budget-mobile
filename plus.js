'use strict';
/* Modules en plus de ta page budget. Même moteur que app.js (window.BUDGET), mêmes données, aucun envoi ailleurs que ton dépôt privé. */
(() => {
  const PLUS = (window.BUDGET_PLUS = window.BUDGET_PLUS || []);
  let B = null,
    CUR = null;
  const $ = (id) => document.getElementById(id);

  /* ================= styles des modules ================= */
  const CSS = `
.whyb{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;min-height:22px;padding:0;margin-left:6px;border-radius:50%;font:700 14px Inter,system-ui,sans-serif;background:var(--soft);color:var(--mut);vertical-align:3px;cursor:pointer;border:0}
.top .whyb{background:rgba(255,255,255,.22);color:#fff}
.sheet{position:fixed;inset:0;z-index:40;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}
.sheet>.in{background:var(--card);color:var(--ink);width:100%;max-width:640px;max-height:84vh;overflow:auto;border-radius:16px 16px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom))}
@media(min-width:700px){.sheet{align-items:center}.sheet>.in{border-radius:16px}}
.sheet h2{margin:0 0 8px;font-size:20px;line-height:1.25}
.sheet p{margin:8px 0}
.calnav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0 10px}
.calnav b{font-size:16px}
.calnav button{min-width:48px;padding:6px 14px}
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}
.cal .h{font-size:14px;color:var(--mut);text-align:center;font-weight:600;padding-bottom:2px}
.cal button{all:unset;box-sizing:border-box;min-height:66px;border:1px solid var(--line);border-radius:8px;padding:4px 5px;font-size:14px;line-height:1.25;cursor:pointer;display:flex;flex-direction:column;gap:1px;overflow:hidden;color:var(--ink)}
.cal button b{font-size:15px}
.cal button.today{box-shadow:inset 0 0 0 2px var(--ink)}
.cal button.sel{box-shadow:inset 0 0 0 2px var(--g)}
.cal button.vide{visibility:hidden}
.cal button.fut{border-style:dashed}
.cal i{font-family:var(--titre);font-stretch:78%;font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cal .gain{color:var(--g);font-weight:600}.cal .prev{color:var(--warn);font-weight:600}.cal .zero{color:var(--mut)}
@media(max-width:420px){.cal{gap:3px;margin:0 -6px}.cal button{padding:3px 1px 3px 4px}}
.histo{display:flex;align-items:flex-end;gap:2px;height:110px;margin:12px 0 2px;position:relative}
.histo i{flex:1;border-radius:3px 3px 0 0;min-height:1px}
.histo u{position:absolute;top:-4px;bottom:0;width:2px;background:var(--ink);opacity:.6}
.histax{display:flex;justify-content:space-between;font-size:14px;color:var(--mut);position:relative}
.mbar{display:grid;grid-template-columns:150px 1fr auto;gap:10px;align-items:center;padding:6px 0;font-size:14px}
.mbar .bar{margin:0}
@media(max-width:480px){.mbar{grid-template-columns:110px 1fr auto}}
.frm{display:grid;grid-template-columns:1fr 120px auto;gap:8px;margin-top:8px}
@media(max-width:480px){.frm{grid-template-columns:1fr 100px}.frm button{grid-column:1/-1}}
.lnk{all:unset;color:var(--c1);cursor:pointer;font-weight:600}
html.gros body{font-size:18px}html.gros .top h1{font-size:56px}html.gros .top p{font-size:19px}html.gros .kpi .num{font-size:30px}html.gros .big{font-size:44px}html.gros .row .r{font-size:18px}html.gros .note,html.gros .sub,html.gros .kpi small,html.gros .kpi span{font-size:16px}html.gros .card h2{font-size:23px}
html.th-sombre{color-scheme:dark;--bg:#07130d;--ink:#eef3f0;--mut:#9aa8a0;--line:#1f2d26;--card:#0d1c15;--soft:#12241b;--mist:#0f2a1d;--grid:#1a2a22}
html.th-sombre .pill.warn,html.th-sombre .msg.warn{background:#3a2a08}html.th-sombre .pill.bad,html.th-sombre .msg.bad{background:#3a1210}
.m12 .r{display:grid;grid-template-columns:minmax(58px,1fr) auto auto minmax(74px,auto);gap:2px 12px;align-items:baseline;padding:9px 6px;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums}
@media(max-width:350px){.m12 .r{grid-template-columns:minmax(44px,1fr) auto auto auto;gap:2px 8px;padding:9px 2px}}
.m12 .r>span,.m12 .r>b{text-align:right;white-space:nowrap}
.m12 .r>span.m{text-align:left;font-weight:600}
.m12 .r.hd{font-size:14px;color:var(--mut);padding-top:0}
.m12 .r.hd>span:first-child{text-align:left;font-weight:400}
.m12 .r.bas{background:rgba(224,70,70,.07)}
.m12 .ev{grid-column:1/-1;font-size:14px;color:var(--mut);margin-top:3px;line-height:1.45}
.m12 .ev div::before{content:"• "}
.m12 .d-src{grid-column:1/-1}.m12 .d-src button{margin:0 auto 0 0}
.lieux .li{padding:10px 8px;border-bottom:1px solid var(--line)}
.lieux .li.best{background:var(--mist);border-radius:10px}
.lieux .hd{display:flex;justify-content:space-between;gap:10px;align-items:baseline;font-size:16px}
.lieux .dt{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:14px;color:var(--mut);margin-top:4px}
.lieux .dt b{color:var(--ink);font-weight:600}
pre.lettre{white-space:pre-wrap;font:14px/1.5 Inter,system-ui,sans-serif;background:var(--soft);border-radius:10px;padding:12px;margin:8px 0;overflow-wrap:anywhere}
a.btn{display:inline-flex;align-items:center;min-height:44px;padding:6px 16px;border-radius:999px;background:var(--soft);color:var(--ink);text-decoration:none;font-weight:600}
.dmg{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px;margin-top:6px}
.dmg .f{display:flex;flex-direction:column;gap:4px;min-width:0}
.dmg .f.full{grid-column:1/-1}
.dmg label{font-size:14px;font-weight:600}
.dmg small{font-size:14px;color:var(--mut)}
.dmg input,.dmg select{width:100%;box-sizing:border-box}
@media(prefers-color-scheme:dark){html.th-clair{color-scheme:light;--bg:#fff;--ink:#0b0b10;--mut:#5b6170;--line:#e6e8ec;--card:#fff;--soft:#f4f6f8;--mist:#eafaf2;--grid:#eceef1}html.th-clair .pill.warn,html.th-clair .msg.warn{background:#fff3df}html.th-clair .pill.bad,html.th-clair .msg.bad{background:#fde8e6}}
`;
  function styles() {
    if ($('plus-css')) return;
    const s = document.createElement('style');
    s.id = 'plus-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ================= préférences de cet appareil (thème, gros chiffres) ================= */
  const UI = {
    get: () => {
      try {
        return JSON.parse(localStorage.getItem('budget-ui') || '{}');
      } catch (e) {
        return {};
      }
    },
    set: (o) => {
      try {
        localStorage.setItem('budget-ui', JSON.stringify(o));
      } catch (e) {}
    }
  };
  function appliquerUI() {
    const u = UI.get(),
      h = document.documentElement;
    h.classList.toggle('th-sombre', u.theme === 'sombre');
    h.classList.toggle('th-clair', u.theme === 'clair');
    h.classList.toggle('gros', !!u.gros);
    const tc = document.querySelector('meta[name=theme-color]');
    if (tc && !window.NEO) tc.setAttribute('content', u.theme === 'sombre' ? '#07130d' : '#00a862'); // la page neuve garde son bleu nuit
  }

  /* ================= réglages partagés (dans ton dépôt privé : reglages.json) =================
   Deux appareils peuvent changer deux choses en même temps : on compare ma version, celle du dépôt et la dernière
   version commune. Ce que j'ai changé ici reste, ce qui a changé ailleurs arrive, et rien ne s'efface en silence.
   « quand » garde la date de chaque réglage : elle départage le seul cas où la même chose a changé des deux côtés. */
  const pareil = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  const estObjet = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const aDesIds = (x) => Array.isArray(x) && x.every((y) => estObjet(y) && y.id != null);
  const copieDe = (x) => JSON.parse(JSON.stringify(x));

  function fondre(base, moi, eux, jeGagne) {
    if (pareil(moi, eux) || pareil(base, eux)) return moi;
    if (pareil(base, moi)) return eux;
    if (estObjet(moi) && estObjet(eux)) {
      const b = estObjet(base) ? base : {},
        R = {};
      Object.keys(Object.assign({}, moi, eux)).forEach((k) => {
        const v = fondre(b[k], moi[k], eux[k], jeGagne);
        if (v !== undefined) R[k] = v;
      });
      return R;
    }
    if (aDesIds(moi) && aDesIds(eux) && aDesIds(base || [])) {
      const parId = (L) => {
        const o = {};
        (L || []).forEach((x) => {
          o[x.id] = x;
        });
        return o;
      };
      const o = fondre(parId(base), parId(moi), parId(eux), jeGagne),
        pris = {};
      return (jeGagne ? moi.concat(eux) : eux.concat(moi)).filter((x) => o[x.id] && !pris[x.id] && (pris[x.id] = 1)).map((x) => o[x.id]);
    }
    return jeGagne ? moi : eux;
  }

  const REG = {
    d: null,
    base: null,
    sha: null,
    t: 0,
    lu: 0,
    attend: 0,
    encours: false,
    fondre,
    dater(d) {
      // un fichier d'avant : tous ses réglages ont la date du fichier
      if (!d.quand) {
        d.quand = {};
        Object.keys(d).forEach((k) => {
          if (k !== 'maj' && k !== 'quand') d.quand[k] = d.maj || '';
        });
      }
      return d;
    },
    load() {
      if (!this.d) {
        this.d = this.dater(B.LS.get('budget-reg', null) || {maj: ''});
        this.base = B.LS.get('budget-reg-base', null);
      }
      return this;
    },
    get(k, def) {
      this.load();
      return this.d[k] !== undefined ? this.d[k] : def;
    },
    // « lent » : une série de petits gestes (le tri) part en un seul envoi, quand la série est finie
    set(k, v, lent) {
      this.load();
      const q = new Date().toISOString();
      this.d[k] = v;
      this.d.quand[k] = q;
      this.d.maj = q;
      B.LS.set('budget-reg', this.d);
      if (!this.attend) this.attend = Date.now();
      clearTimeout(this.t);
      this.t = setTimeout(() => this.push(), lent ? Math.min(8000, Math.max(0, this.attend + 60000 - Date.now())) : 1200);
    },
    // eux = ce que contient le dépôt. Rend true si quelque chose a changé ici.
    accueillir(eux) {
      this.load();
      this.dater(eux);
      const moi = this.d,
        R = {maj: '', quand: {}},
        sans = {maj: 1, quand: 1};
      let neuf = false;
      Object.keys(Object.assign({}, moi, eux)).forEach((k) => {
        if (sans[k]) return;
        const a = moi.quand[k] || '',
          b = eux.quand[k] || '',
          gagne = String(a) >= String(b);
        R[k] = this.base
          ? fondre(this.base[k], moi[k], eux[k], gagne)
          : moi[k] === undefined || (eux[k] !== undefined && !gagne)
            ? eux[k]
            : moi[k];
        if (R[k] === undefined) {
          delete R[k];
          if (moi[k] !== undefined) neuf = true;
          return;
        }
        if (!pareil(R[k], moi[k])) neuf = true;
        R.quand[k] = gagne ? a : b;
      });
      R.maj = String(moi.maj || '') >= String(eux.maj || '') ? moi.maj || '' : eux.maj;
      const autre = Object.keys(Object.assign({}, R, eux)).some((k) => !sans[k] && !pareil(R[k], eux[k]));
      if (neuf && R.maj === moi.maj) R.maj = new Date().toISOString(); // d'autres calculs se fient à cette date
      this.d = R;
      this.base = copieDe(eux);
      B.LS.set('budget-reg', R);
      B.LS.set('budget-reg-base', this.base);
      this.apart = autre;
      return neuf;
    },
    async lire() {
      const r = await B.gh('/contents/reglages.json?ref=' + B.DEPOT.branch);
      if (r.status === 404) {
        this.sha = null;
        return null;
      }
      if (!r.ok) throw new Error('reglages ' + r.status);
      const j = await r.json();
      this.sha = j.sha;
      return JSON.parse(B.deb64u(j.content));
    },
    async pull() {
      this.load();
      if (!B.direct() || Date.now() - this.lu < 60000) return false;
      this.lu = Date.now();
      try {
        const eux = await this.lire();
        if (!eux) {
          if (this.d.maj && !this.attend) this.push();
          return false;
        }
        const neuf = this.accueillir(eux);
        if (this.apart && !this.attend) this.push(); // sinon l'envoi est déjà prévu
        return neuf;
      } catch (e) {
        return false;
      }
    },
    async push(vite) {
      this.load();
      clearTimeout(this.t);
      this.attend = 0;
      if (!B.direct()) return false;
      if (this.encours) {
        this.encore = true;
        return false;
      }
      this.encours = true;
      try {
        for (let essai = 0; essai < 4; essai++) {
          if (!this.sha) {
            const eux = await this.lire();
            if (eux && this.accueillir(eux)) this.arrive();
            if (eux && !this.apart) return true;
          }
          const texte = JSON.stringify(this.d, null, 1),
            corps = {message: 'Réglages de la page', content: B.b64u(texte), branch: B.DEPOT.branch};
          if (this.sha) corps.sha = this.sha;
          const envoi = JSON.stringify(corps),
            opt = {method: 'PUT', body: envoi};
          if (vite && envoi.length < 60000) opt.keepalive = true;
          const r = await B.gh('/contents/reglages.json', opt);
          if (r.ok) {
            const j = await r.json();
            this.sha = (j.content && j.content.sha) || null;
            this.base = JSON.parse(texte);
            B.LS.set('budget-reg-base', this.base);
            return true;
          }
          if (r.status !== 409 && r.status !== 422) return false;
          this.sha = null;
          await new Promise((res) => setTimeout(res, 600 * (essai + 1)));
        }
        return false;
      } catch (e) {
        return false;
      } finally {
        this.encours = false;
        if (this.encore) {
          this.encore = false;
          this.t = setTimeout(() => this.push(), 1200);
        }
      }
    },
    // changés sur un autre appareil : l'écran suit dès que la main est libre
    arrive() {
      const f = () => {
        try {
          this.surArrivee.forEach((f) => f());
        } catch (e) {
          console.error('réglages', e);
        }
      };
      if (window.NEO && window.NEO.auCalme && window.NEO.M) window.NEO.auCalme(f, 15000);
      else f();
    },
    surArrivee: []
  };
  // la page se ferme ou passe derrière : ce qui attend part tout de suite
  const vider = () => {
    if (REG.attend && document.visibilityState === 'hidden') REG.push(true);
  };
  document.addEventListener('visibilitychange', vider);
  window.addEventListener('pagehide', () => {
    if (REG.attend) REG.push(true);
  });

  /* ================= outils ================= */
  function card(view, id, o) {
    o = o || {};
    let el = $(id);
    if (el) return el;
    el = document.createElement('div');
    el.id = id;
    el.className = 'card' + (o.wide ? ' wide' : '') + (o.cls ? ' ' + o.cls : '');
    const sec = $('v-' + view),
      ref = o.after ? document.querySelector(o.after) : o.before ? document.querySelector(o.before) : null;
    if (ref && o.after) ref.parentNode.insertBefore(el, ref.nextSibling);
    else if (ref) ref.parentNode.insertBefore(el, ref);
    else if (o.col != null) {
      const cols = sec.querySelectorAll(':scope > .col');
      (cols[Math.min(o.col, cols.length - 1)] || sec).appendChild(el);
    } else sec.appendChild(el);
    return el;
  }
  const why = (k) =>
    '<button type="button" class="whyb" data-why="' + k + '" aria-label="Pourquoi ce chiffre ?" title="Pourquoi ce chiffre ?">?</button>';
  function sheet(title, body) {
    let s = $('sheet');
    if (!s) {
      s = document.createElement('div');
      s.id = 'sheet';
      s.className = 'sheet';
      s.hidden = true;
      document.body.appendChild(s);
      s.addEventListener('click', (e) => {
        if (e.target === s || e.target.closest('[data-close]')) s.hidden = true;
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') s.hidden = true;
      });
    }
    s.innerHTML =
      '<div class="in" role="dialog" aria-modal="true" aria-label="' +
      B.esc(title) +
      '"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><h2>' +
      B.esc(title) +
      '</h2><button type="button" class="ghost" data-close style="padding:6px 14px;flex:none">Fermer</button></div>' +
      body +
      '</div>';
    s.hidden = false;
  }
  const quantile = (s, q) => {
    if (!s.length) return 0;
    const i = (s.length - 1) * q,
      lo = Math.floor(i),
      hi = Math.ceil(i);
    return s[lo] + (s[hi] - s[lo]) * (i - lo);
  };
  const estPlaisir = (o) => o.k === 'depense' && o.montant < 0 && (B.QUOTIDIEN.indexOf(o.cat) >= 0 || B.groupOf(o.cat).nom === 'Plaisirs');
  function serie(M, test, from, to) {
    // dépense par jour (positif), jours sans dépense compris
    const v = {};
    M.ops.forEach((o) => {
      if (o.date >= from && o.date <= to && test(o)) v[o.date] = (v[o.date] || 0) - o.montant;
    });
    const out = [];
    for (let d = from; d <= to; d = B.addDays(d, 1)) out.push({d, v: Math.max(v[d] || 0, 0)});
    return out;
  }
  const payes = (M) =>
    M.ops
      .filter((o) => o.k === 'revenu' && (o.cat === 'Revenus' || o.cat === 'Salaire') && o.montant > 300)
      .map((o) => o.date)
      .sort();
  const debutDonnees = (M) => (M.ops.length ? M.ops[0].date : M.today);
  const INTOUCHABLES = ['Tabac', 'Sorties et loisirs'];

  /* ================= « Pourquoi ce chiffre ? » ================= */
  const WHY = {
    solde(M) {
      const s = M.soldes[M.soldes.length - 1] || {},
        age = M.soldeDate ? B.diffDays(M.soldeDate, M.today) : null;
      let h =
        '<p>Ton solde de <b>' +
        B.eur(M.solde) +
        '</b> vient de ta banque : ' +
        B.esc(s.source || 'dernier relevé') +
        (M.soldeDate ? ', le ' + B.fjj(M.soldeDate) : '') +
        (age ? ' (il y a ' + B.plural(age, 'jour') + ')' : " (aujourd'hui)") +
        '.</p>';
      if (M.provisoire)
        h +=
          "<p>J'en ai déjà retiré <b>" +
          B.eur(M.provisoire) +
          "</b> de dépenses que tu as saisies sur la page et que la banque n'a pas encore passées.</p>";
      if (M.soldeBanque != null && M.soldeBanque !== M.solde)
        h +=
          '<p>Ta banque donne ' +
          B.eur(M.soldeBanque) +
          ' : la différence (' +
          B.eur(M.soldeBanque - M.solde) +
          ') est déjà dépensée et sera débitée dans les jours qui viennent.</p>';
      h +=
        "<p class=\"note\">Ton agent relit les alertes de ta banque toutes les heures, de 7 h 13 à 23 h 13, et remet ta page à jour 14 minutes après s'il y a du nouveau. Ta banque n'envoie pas d'alerte pour chaque paiement par carte : un paiement peut n'apparaître ici que quelques jours plus tard, quand elle le débite. Note-le dans Maintenant (« 12,60 tabac »), il compte tout de suite.</p>";
      return {t: "D'où vient ton solde", h};
    },
    reste(M) {
      const F = M.fdm;
      let h =
        "<p>Je pars de ton solde, j'enlève tout ce qui doit encore passer avant ta paye, et je divise ce qui reste par le nombre de jours.</p>";
      h += B.row('Ton solde', B.eur(M.solde), M.soldeDate ? 'du ' + B.fj(M.soldeDate) : '');
      F.list.forEach((o) => {
        h += B.row(
          '− ' + B.esc(o.label),
          '−' + B.eur(o.montant),
          B.fjj(o.date) + ' · ' + B.esc(o.note) + (o.sure ? '' : ' (estimé)'),
          'minus'
        );
      });
      h += B.row('= Reste pour vivre', B.eur(F.reste), '', 'tot');
      h += B.row(
        '÷ ' + B.plural(F.jours, 'jour') + " jusqu'à ta paye",
        B.eur(F.parJour) + ' par jour',
        "d'aujourd'hui au " + B.fjj(M.payDate)
      );
      h +=
        '<p class="note">La paye : ' +
        M.payHabitude +
        '. Une banque ne vire rien le week-end, ni le 1er janvier, à Pâques, le 1er mai ou à Noël : je compte donc en jours ouvrés, et je prends toujours la date la plus tardive, pour ne jamais compter sur un argent pas encore arrivé. Les dépenses occasionnelles (santé, voiture, cadeaux…) ne sont pas dans les ' +
        B.eur(F.parJour) +
        ' : elles se prennent dessus.</p>';
      return {t: 'Comment je calcule ton reste', h};
    },
    k0(M) {
      const s = M.stat[M.cur];
      return {
        t: 'Entré ce mois-ci',
        h:
          "<p>Tout l'argent arrivé sur ton compte depuis le 1er : salaire (" +
          B.eur(s.salaire) +
          ((x) => (x ? ', ' + x : ''))(B.payesPour(M, [M.cur]).note) +
          ')' +
          (s.aides ? ', aides (' + B.eur(s.aides) + ')' : '') +
          (s.extra ? ', revenus en plus (' + B.eur(s.extra) + ')' : '') +
          '.' +
          (M.aideFinie ? " Tu ne reçois plus d'aide depuis ton salaire." : '') +
          "</p><p class=\"note\">Pas compté : les remboursements d'achats (ils sont retirés de la dépense concernée), l'argent venu de tes autres comptes (ce n'est pas un revenu)" +
          (s.prets ? ' et le prêt reçu ce mois-ci (' + B.eur(s.prets) + ' : tu le rends, il est dans tes dettes)' : '') +
          '.</p>'
      };
    },
    k1(M) {
      const s = M.stat[M.cur];
      return {
        t: 'Dépensé ce mois-ci',
        h:
          '<p>Toutes tes dépenses depuis le 1er, charges fixes comprises : ' +
          B.eur(s.dep) +
          ' en ' +
          B.plural(s.nb, 'opération') +
          '.</p><p class="note">Pas compté ici : tes projets payés à part et ce que tu rends (dettes). Ils sont dans « Projets et dettes ».</p>'
      };
    },
    k2(M) {
      const s = M.stat[M.cur];
      return {
        t: 'Projets et dettes',
        h:
          '<p>Projets : ' +
          B.eur(s.projets) +
          '. Remboursements : ' +
          B.eur(s.dettes) +
          '.</p><p class="note">Séparés de ta vie courante pour que ton « dépensé du mois » reste comparable d\'un mois à l\'autre.</p>'
      };
    },
    k3(M) {
      const s = M.stat[M.cur];
      const de = B.autresComptes(s.ops).ditVenu;
      return {
        t: 'Venu de tes autres comptes',
        h:
          '<p>Virements de tes autres comptes vers celui-ci ce mois-ci : ' +
          B.eur(s.epargneIn) +
          (de ? ' (' + de + ')' : '') +
          '.</p><p class="note">Je ne le compte pas comme un revenu : il était déjà sur un de tes comptes.' +
          (/vid/i.test(String(M.profil.epargne || ''))
            ? " Tu m'as dit que ces comptes sont vides : à partir de maintenant ce chiffre devrait rester à zéro."
            : '') +
          '</p>'
      };
    },
    tenable(M) {
      const P = M.plan;
      if (!P || !P.rows.length) return {t: 'Vie courante tenable', h: "<p>Pas de plan calculable aujourd'hui.</p>"};
      let cum = M.proj.base - 20,
        mois = 0,
        h =
          "<p>Je pars de ce qu'il te restera à la paye si tu tiens tes enveloppes (" +
          B.eur(M.proj.base) +
          "), je garde 20 € de sécurité, puis j'ajoute chaque mois ton salaire et j'enlève charges fixes, échéances et dettes. Le montant tenable est le plus petit « disponible par mois » cumulé : c'est le mois le plus dur qui décide. Le premier mois ne compte que depuis ta paye : les jours d'avant sont déjà dans la somme de départ.</p>";
      h +=
        '<div class="scroll"><table class="tbl"><thead><tr><th>Mois</th><th>Salaire</th><th>Fixes</th><th>Éch.</th><th>Dettes</th><th>Dispo/mois</th></tr></thead><tbody>';
      P.rows.forEach((r) => {
        cum += r.salaire - r.fixe - r.ech - r.det;
        mois += r.part;
        const x = cum / mois;
        h +=
          '<tr' +
          (r.m === P.base.worst ? ' class="sel"' : '') +
          '><td>' +
          B.fm(r.m) +
          '</td><td>' +
          B.eur0(r.salaire) +
          '</td><td>' +
          B.eur0(r.fixe) +
          '</td><td>' +
          B.eur0(r.ech) +
          '</td><td>' +
          B.eur0(r.det) +
          '</td><td><b>' +
          B.eur0(x) +
          '</b></td></tr>';
      });
      h +=
        '</tbody></table></div><p class="note">Résultat : ' +
        B.eur0(P.base.v) +
        ' par mois pour toute ta vie courante (tabac, courses, essence, sorties…), le mois qui décide étant ' +
        B.MOISL[+P.base.worst.slice(5, 7) - 1] +
        '.</p>';
      return {t: 'Comment je calcule ta vie courante tenable', h};
    },
    traj(M) {
      const T = M.traj,
        // celles qui sont encore à venir : la première commence au mois de ta prochaine paye, la dernière dépasse la fin du calcul
        revs = (M.profil.revenus || [])
          .filter((r) => !r.au || String(r.au) >= M.payMois)
          .map((r) =>
            B.row(
              ((du) =>
                !r.au || String(r.au) > '2034-12'
                  ? 'à partir ' + B.deM(du)
                  : String(r.au) === du
                    ? B.fml(du)
                    : B.fml(du) + ' → ' + B.fml(String(r.au)))(String(r.du) < M.payMois ? M.payMois : String(r.du)),
              B.eur0(B.n(r.net)) + ' net',
              B.esc(r.statut || r.source || '')
            )
          )
          .join('');
      let h =
        "<p>Mois par mois jusqu'en décembre 2034 : salaire prévu, moins tes charges fixes, échéances et dettes connues, moins ta vie courante.</p>" +
        (revs ? '<h3>Salaires prévus</h3>' + revs : '');
      h +=
        '<h3>Hypothèses</h3>' +
        B.row('Vie courante (courbe « enveloppes tenues »)', B.eur0(M.proj.budVar) + ' par mois') +
        B.row('Vie courante (courbe « rythme réel »)', B.eur0(M.proj.reel) + ' par mois') +
        B.row("Hausse du train de vie à l'embauche", Math.round(T.infl * 100) + ' %', 'à partir ' + B.deM(T.hireM));
      h +=
        "<p class=\"note\">Pas compté, et je le dis : l'inflation (les montants 2030-2034 sont en euros d'aujourd'hui), l'impôt sur le revenu après l'embauche, les intérêts d'une épargne. Règle-les toi-même dans « Et si… ? ». Aucune aide n'est comptée" +
        (M.aideFinie ? ' : elles sont finies depuis ton salaire' : '') +
        '.</p>';
      return {t: 'Comment je calcule ta trajectoire', h};
    },
    fourchette(M) {
      const P = M.prev,
        r = P ? P.bilan(M.fdm.jours) : null;
      return {
        t: 'Comment je calcule la fourchette',
        h:
          "<p>Je cherche dans ton passé les moments qui ressemblent le plus à aujourd'hui : même temps depuis ton dernier argent, même rythme sur 30 jours. J'y ajoute tes 60 derniers jours. Puis je regarde ce que tu as dépensé dans les jours qui ont suivi. Tout est compté, même les imprévus et les achats en ligne. Seuls les prélèvements, les projets et les remboursements déjà prévus sont mis à part, à leur vraie date.</p>" +
          (r && r.n
            ? "<p>Je me suis noté : j'ai refait cette prévision pour " +
              r.n +
              ' jours de ton passé, sans regarder la suite. Sur ' +
              r.h +
              ' jours, la fourchette avait raison <b>' +
              Math.round(r.part * 100) +
              ' fois sur 100</b>, et je me trompais de ' +
              B.eur0(r.errMoy) +
              ' en moyenne. Mon ancien calcul se trompait de ' +
              B.eur0(r.vieuxErrMoy) +
              ' : il oubliait les imprévus.</p>'
            : '') +
          '<p class="note">Quand la fourchette se trompe, elle s\'élargit ; quand elle a raison, elle se resserre. Le risque de découvert, c\'est la part de ces moments qui finissent sous zéro.</p>'
      };
    },
    moments(M) {
      return {
        t: 'Comment je repère tes moments à risque',
        h: '<p>Je prends tes dépenses de vie courante et de plaisir des 12 derniers mois, jour par jour. Les mois où tu as reçu une paye, je range chaque jour selon le moment : la semaine qui suit ta paye, la dernière semaine avant la suivante, et le milieu. Les mois sans paye ne servent pas à cette comparaison. À part, je compare le week-end (samedi et dimanche) à la semaine, sur les 12 derniers mois : tous tes achats, sans tes charges fixes, qui tombent le jour choisi par la banque.</p><p class="note">Tes relevés ne donnent pas l\'heure des paiements : je ne peux pas analyser les heures.</p>'
      };
    }
  };

  /* ================= 1. calendrier du mois ================= */
  let CALM = null,
    CALSEL = null;
  function renderCal(M) {
    const el = card('mois', 'p-cal', {wide: true, after: '#mkpis'});
    const maxM = (() => {
      let m = M.cur;
      for (let i = 0; i < 12; i++) m = B.nextM(m);
      return m;
    })();
    if (!CALM || CALM < M.months[0] || CALM > maxM) CALM = M.cur;
    const m = CALM,
      first = m + '-01',
      nd = B.dim(m),
      last = B.mdate(m, nd),
      lead = (B.wd(first) + 6) % 7;
    const byD = {};
    M.ops.forEach((o) => {
      if (String(o.date).slice(0, 7) === m) (byD[o.date] = byD[o.date] || []).push(o);
    });
    const futur = m >= M.cur ? B.obligations(M, m === M.cur ? M.today : B.addDays(first, -1), last) : [];
    const futD = {};
    futur.forEach((x) => (futD[x.date] = futD[x.date] || []).push(x));
    const payD = {},
      pm = M.payDate.slice(0, 7);
    if (m === pm) payD[M.payDate] = M.salaireMois(M.payMois);
    else if (m > M.payMois) payD[M.payeLe(m)] = M.salaireMois(m);
    const ref = serie(M, (o) => o.montant < 0 && !B.isInterne(o.cat), B.addDays(M.today, -180), B.addDays(M.today, -1))
      .map((x) => x.v)
      .filter((v) => v > 0)
      .sort((a, b) => a - b);
    const p90 = Math.max(quantile(ref, 0.9), 1);
    const kc = (x) => {
      const a = Math.abs(x);
      return a >= 1000 ? (Math.round(a / 100) / 10).toString().replace('.', ',') + 'k' : String(Math.round(a));
    };
    const sortie = (d) =>
      -B.sum(
        (byD[d] || []).filter((o) => o.montant < 0 && !B.isInterne(o.cat)),
        (o) => o.montant
      );
    const entree = (d) =>
      B.sum(
        (byD[d] || []).filter((o) => o.montant > 0 && !B.isInterne(o.cat)),
        (o) => o.montant
      );
    let g = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'].map((j) => '<div class="h">' + j + '</div>').join('');
    for (let i = 0; i < lead; i++) g += '<button type="button" class="vide" tabindex="-1" aria-hidden="true"></button>';
    let joursPasses = 0,
      maxJ = null,
      prevu = 0;
    const JS = B.joursSans(M, first, last);
    for (let k = 1; k <= nd; k++) {
      const d = B.mdate(m, k),
        passe = d <= M.today;
      let inner = '<b>' + k + '</b>',
        style = '',
        cls = [];
      const dit = [B.fjj(d)]; // le jour lu à voix haute : sa date, puis ses sommes
      if (passe) {
        const o = sortie(d),
          e = entree(d);
        const su = !M.vieux || d <= M.connuLe; // un jour que ta banque n'a pas montré n'est pas un jour sans dépense
        if (su) joursPasses++;
        if (!maxJ || o > maxJ.v) maxJ = {d, v: o};
        if (o > 0.005) {
          inner += '<i>−' + kc(o) + '</i>';
          dit.push(B.eur0(o) + ' sortis');
          style = 'background:rgba(224,70,70,' + (0.08 + 0.42 * Math.min(o / p90, 1)).toFixed(2) + ')';
        } else if (d < M.today && d >= debutDonnees(M)) inner += '<i class="zero">' + (su ? '0' : '?') + '</i>';
        if (e > 0.005) {
          inner += '<i class="gain">+' + kc(e) + '</i>';
          dit.push(B.eur0(e) + ' reçus');
        }
      } else {
        cls.push('fut');
        const L = futD[d] || [],
          t = B.sum(L, (x) => x.montant);
        prevu += t;
        if (t) {
          inner += '<i class="prev">−' + kc(t) + '</i>';
          dit.push(B.eur0(t) + ' prévus');
        }
        if (payD[d]) {
          inner += '<i class="gain">paye</i>';
          dit.push('ta paye');
        }
      }
      if (d === M.today) cls.push('today');
      if (d === CALSEL) cls.push('sel');
      g +=
        '<button type="button" data-d="' +
        d +
        '" class="' +
        cls.join(' ') +
        '"' +
        (style ? ' style="' + style + '"' : '') +
        ' aria-label="' +
        dit.join(', ') +
        '">' +
        inner +
        '</button>';
    }
    let resume = '';
    if (m <= M.cur) {
      // un achat fait les derniers jours d'un mois est débité au début du suivant : il compte dans le mois où ta banque le retire, et le calendrier dit pourquoi
      const S = B.sorti(M, m),
        dep = B.r2((M.stat[m] || {dep: 0}).dep),
        nomM = B.MOISL[+m.slice(5, 7) - 1],
        sortie = (o) => B.estSortie(o.montant, o.cat),
        jourOp = (o) => String(o.date).slice(0, 7),
        avant = M.ops.filter((o) => o.mois === m && jourOp(o) !== m && sortie(o)),
        apres = M.ops.filter((o) => o.mois !== m && jourOp(o) === m && sortie(o)),
        combien = (L) => B.eur(-B.sum(L, (o) => o.montant)),
        quand = (L) =>
          new Set(L.map((o) => o.date)).size === 1 ? 'le ' + B.fj(L[0].date) : 'fin ' + B.MOISL[+jourOp(L[0]).slice(5, 7) - 1];
      resume +=
        B.row(
          'Sorti de ton compte ' + (m === M.cur ? 'depuis le 1er' : 'ce mois-là'),
          joursPasses || S.tot ? B.eur(S.tot) : '?',
          !joursPasses
            ? "ta banque n'a encore rien montré " + B.deMois(m)
            : [
                S.projets + S.dettes > 0.004 && B.esc(S.dit) + '.',
                avant.length && 'Avec ' + combien(avant) + ' payés ' + quand(avant) + ' et débités en ' + nomM + '.',
                apres.length &&
                  combien(apres) +
                    ' payés ' +
                    quand(apres) +
                    ' ne sont débités ' +
                    B.deMois(apres[0].mois).replace(/^de |^d'/, "qu'en ") +
                    '.'
              ]
                .filter(Boolean)
                .join(' ')
        ) +
        (Math.abs(S.tot - dep) > 0.004
          ? B.row(
              'Dépensé en ' + nomM + ', vie et charges',
              B.eur(dep),
              [
                S.projets > 0.004 && 'sans les projets payés à part',
                S.dettes > 0.004 && 'sans les dettes rendues',
                S.rendus > 0.004 && B.eur(S.rendus) + ' de remboursements déduits'
              ]
                .filter(Boolean)
                .join(', ')
            )
          : '') +
        (JS.sur
          ? B.row(
              'Jours sans aucune dépense',
              JS.n + ' / ' + JS.sur,
              [
                M.vieux && m === M.cur
                  ? 'sur les jours que ta banque a montrés'
                  : JS.encours && "aujourd'hui n'est pas fini, il n'est pas encore compté",
                maxJ && maxJ.v > 0 && 'ton plus gros jour : ' + B.fjj(maxJ.d) + ', ' + B.eur(maxJ.v)
              ]
                .filter(Boolean)
                .join(' · ')
            )
          : '');
    }
    if (m >= M.cur)
      resume += B.row(
        "Encore prévu d'ici la fin du mois",
        B.eur(prevu),
        futur.length
          ? B.plural(futur.length, 'paiement connu', 'paiements connus') + ' (prélèvements habituels, échéances, dettes)'
          : 'aucun paiement connu'
      );
    let detail = '';
    if (CALSEL && CALSEL.slice(0, 7) === m) {
      const d = CALSEL,
        L = byD[d] || [],
        F2 = futD[d] || [];
      detail = '<h3>' + B.fjj(d) + ' ' + d.slice(0, 4) + '</h3>';
      if (d <= M.today)
        detail += L.length
          ? L.map((o) => B.opLine(o, false)).join('') +
            B.row(
              'Total du jour',
              B.eur(
                B.sum(
                  L.filter((o) => !B.isInterne(o.cat)),
                  (o) => o.montant
                )
              ),
              '',
              'tot'
            )
          : '<p class="note">Aucune opération ce jour-là.</p>';
      else
        detail +=
          (F2.length
            ? F2.map((x) => B.row(B.esc(x.label), '−' + B.eur(x.montant), B.esc(x.note) + (x.sure ? '' : ' (estimé)'))).join('')
            : '') +
          (payD[d] ? B.row('Paye attendue', '+' + B.eur(payD[d]), 'date la plus tardive habituelle') : '') +
          (!F2.length && !payD[d] ? '<p class="note">Rien de prévu ce jour-là.</p>' : '');
    }
    el.innerHTML =
      '<h2>Ton mois jour par jour' +
      why('calendrier') +
      '</h2><p class="note">Passé : ce que tu as vraiment dépensé chaque jour, en euros (plus c\'est rouge, plus le jour a coûté). À venir, en pointillés : prélèvements et échéances attendus, et ta paye. Touche un jour pour le détail.</p>' +
      '<div class="calnav"><button type="button" class="ghost" data-nav="-1"' +
      (m <= M.months[0] ? ' disabled' : '') +
      ' aria-label="Mois précédent">‹</button><b>' +
      B.MOISL[+m.slice(5, 7) - 1] +
      ' ' +
      m.slice(0, 4) +
      '</b><button type="button" class="ghost" data-nav="1"' +
      (m >= maxM ? ' disabled' : '') +
      ' aria-label="Mois suivant">›</button></div>' +
      '<div class="cal">' +
      g +
      '</div><div style="margin-top:10px">' +
      resume +
      '</div><div>' +
      detail +
      '</div>';
    el.onclick = (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) {
        let x = CALM;
        CALM = +nav.getAttribute('data-nav') > 0 ? B.nextM(x) : B.prevM(x);
        CALSEL = null;
        renderCal(CUR);
        return;
      }
      const b = e.target.closest('[data-d]');
      if (b) {
        CALSEL = CALSEL === b.getAttribute('data-d') ? null : b.getAttribute('data-d');
        renderCal(CUR);
      }
    };
  }
  WHY.calendrier = () => ({
    t: 'Ton mois jour par jour',
    h: '<p>Les jours passés montrent la somme de tout ce qui est sorti de ton compte ce jour-là (hors virements entre tes comptes). La couleur se compare à tes 180 derniers jours : rouge foncé = un de tes jours les plus chers.</p><p>Les jours à venir montrent les prélèvements habituels détectés sur tes relevés, tes échéances et tes remboursements, et ta paye à la date la plus tardive habituelle.</p>'
  });

  /* ================= 2. fin de mois en fourchette (les moments de ton passé qui ressemblent à celui-ci) ================= */
  function simulerFin(M) {
    const S = B.suites(M);
    if (!S) return null;
    const t = Math.max(0, S.J1 - 1),
      L = S.vie.map((l) => S.connu[t] - l[t]).sort((a, b) => a - b);
    // le milieu est ton rythme « comme d'habitude » : un seul chiffre, ici et dans ta fin de mois
    const h = M.fdm.hab,
      lo = quantile(L, 0.1),
      hi = quantile(L, 0.9),
      me = h && h.id === 'hab' && h.soldePaye >= lo && h.soldePaye <= hi ? h.soldePaye : quantile(L, 0.5);
    return {p10: lo, p50: me, p90: hi, risque: S.risqueDes(0, 0), L, jours: S.J, n: S.n};
  }
  function histo(L, lo, hi) {
    const nb = 24,
      w = (hi - lo) / nb || 1,
      c = new Array(nb).fill(0);
    L.forEach((x) => {
      c[Math.min(nb - 1, Math.max(0, Math.floor((x - lo) / w)))]++;
    });
    const mx = Math.max.apply(null, c) || 1;
    const z = lo < 0 && hi > 0 ? (-lo / (hi - lo)) * 100 : null;
    return (
      '<div class="histo" aria-hidden="true">' +
      c
        .map(
          (v, i) =>
            '<i style="height:' +
            Math.max(2, (v / mx) * 100).toFixed(1) +
            '%;background:' +
            (lo + (i + 0.5) * w < 0 ? 'var(--bad)' : 'var(--g)') +
            ';opacity:' +
            (0.35 + (0.65 * v) / mx).toFixed(2) +
            '"></i>'
        )
        .join('') +
      (z != null ? '<u style="left:' + z.toFixed(1) + '%"></u>' : '') +
      '</div><div class="histax"><span>' +
      B.eur0(lo) +
      '</span>' +
      (z != null && z > 12 && z < 88
        ? '<span style="position:absolute;left:' + z.toFixed(1) + '%;transform:translateX(-50%)">0 €</span>'
        : '') +
      '<span>' +
      B.eur0(hi) +
      '</span></div>'
    );
  }
  function renderFourchette(M) {
    const el = card('accueil', 'p-mc', {wide: true, after: '#fdm'});
    const S = simulerFin(M);
    if (!S) {
      el.innerHTML = '<h2>Ta fin de mois en fourchette</h2><p class="note">Il me faut environ six mois de relevés pour prévoir.</p>';
      return;
    }
    const niv = S.risque > 0.35 ? 'bad' : S.risque > B.SUR ? 'warn' : '',
      lo = Math.min(S.L[0], 0),
      hi = Math.max(S.L[S.L.length - 1], 0),
      r = M.prev.bilan(S.jours);
    el.innerHTML =
      '<h2>Ta fin de mois en fourchette' +
      why('fourchette') +
      '</h2><p class="note">Les ' +
      S.n +
      " moments de ton passé qui ressemblent le plus à aujourd'hui, et ce que tu as dépensé " +
      (S.jours > 1 ? 'dans les ' + S.jours + ' jours qui ont suivi' : "le jour d'après") +
      ', imprévus compris.</p>' +
      '<div class="msg ' +
      niv +
      '"><b>8 chances sur 10</b> : ' +
      (M.payAttendue
        ? "si ta paye n'est pas là avant le " + B.fj(M.payDate) + ', il te reste'
        : 'tu arrives à ta paye du ' + B.fj(M.payDate) + ' avec') +
      ' <b>entre ' +
      B.eur0(S.p10) +
      ' et ' +
      B.eur0(S.p90) +
      '</b> (le milieu : ' +
      B.eur0(S.p50) +
      '). Risque de passer sous zéro : <b>' +
      B.chances(S.risque) +
      '</b>.</div>' +
      histo(S.L, lo, hi) +
      (r && r.n
        ? '<p class="note" style="margin-top:10px">Vérifié sur ' +
          r.n +
          ' jours de ton passé : cette fourchette avait raison ' +
          Math.round(r.part * 100) +
          ' fois sur 100.</p>'
        : '');
  }

  /* ================= 3. même mois l'an dernier ================= */
  function renderAnDernier(M) {
    const ly = +M.cur.slice(0, 4) - 1 + M.cur.slice(4),
      el = card('mois', 'p-an', {col: 0});
    const sLy = M.stat[ly],
      sNow = M.stat[M.cur];
    if (!sLy || !sLy.ops.length || !M.jourVu) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    const cut = B.mdate(ly, M.jourVu),
      dep = (o) => o.k === 'depense' || o.k === 'rembachat'; // un achat remboursé ne t'a rien coûté : la même règle que le total du mois
    const now = {},
      per = {},
      full = {};
    sNow.ops.filter(dep).forEach((o) => {
      now[o.cat] = (now[o.cat] || 0) - o.montant;
    });
    sLy.ops.filter(dep).forEach((o) => {
      full[o.cat] = (full[o.cat] || 0) - o.montant;
      if (o.date <= cut) per[o.cat] = (per[o.cat] || 0) - o.montant;
    });
    const cats = Array.from(new Set(Object.keys(now).concat(Object.keys(per))))
      .filter((c) => Math.abs(now[c] || 0) >= 1 || Math.abs(per[c] || 0) >= 1)
      .sort((a, b) => Math.max(now[b] || 0, per[b] || 0) - Math.max(now[a] || 0, per[a] || 0));
    const total = (T) => B.r2(B.sum(Object.keys(T), (c) => T[c])),
      tN = total(now),
      tP = total(per),
      tF = total(full);
    const ecart = (d, dire) => '<span class="' + (d > 5 ? 'neg' : d < -5 ? 'pos' : '') + '">' + (d > 0 ? '+' : '') + dire(d) + '</span>',
      ev = (a, b) => ecart(Math.round(a) - Math.round(b), B.eur0);
    const nom = B.MOISL[+M.cur.slice(5, 7) - 1],
      // payés à la fin du mois d'avant, débités ce mois-ci : ils sont dans ce total, pas dans « du 1er au 29 »
      deAvant = (s, m) =>
        B.r2(
          -B.sum(
            s.ops.filter((o) => dep(o) && o.date < m + '-01'),
            (o) => o.montant
          )
        ),
      bN = deAvant(sNow, M.cur),
      bP = deAvant(sLy, ly),
      bord =
        bN > 0.5 || bP > 0.5
          ? ' Un achat compte dans le mois où ta banque le débite : ' +
            [
              bN > 0.5 &&
                B.eur(bN) + ' payés fin ' + B.MOISL[+B.prevM(M.cur).slice(5) - 1] + ' sont comptés ici' + (bP > 0.5 ? '' : ' cette année'),
              bP > 0.5 &&
                (bN > 0.5
                  ? B.eur(bP) + " l'an dernier"
                  : B.eur(bP) + ' payés fin ' + B.MOISL[+B.prevM(ly).slice(5) - 1] + " sont comptés ici l'an dernier")
            ]
              .filter(Boolean)
              .join(', et ') +
            '.'
          : '';
    let h =
      '<h2>' +
      nom.charAt(0).toUpperCase() +
      nom.slice(1) +
      ' ' +
      M.cur.slice(0, 4) +
      ' contre ' +
      B.MOISL[+ly.slice(5, 7) - 1] +
      ' ' +
      ly.slice(0, 4) +
      '</h2><p class="note">À date égale : ' +
      (M.jourVu === 1 ? 'le 1er' : 'du 1er au ' + M.jourVu) +
      ' de chaque mois, ce que tu as dépensé, remboursements déduits (sans les projets ni les dettes). La dernière colonne donne ' +
      B.MOISL[+ly.slice(5, 7) - 1] +
      ' ' +
      ly.slice(0, 4) +
      ' en entier.' +
      bord +
      '</p>';
    h +=
      '<div class="scroll"><table class="tbl"><thead><tr><th>Poste</th><th>Cette année</th><th>L\'an dernier</th><th>Écart</th><th class="hm">Mois entier</th></tr></thead><tbody>';
    cats.forEach((c) => {
      h +=
        '<tr><td>' +
        B.esc(c) +
        '</td><td>' +
        B.eur0(now[c] || 0) +
        '</td><td>' +
        B.eur0(per[c] || 0) +
        '</td><td>' +
        ev(now[c] || 0, per[c] || 0) +
        '</td><td class="hm">' +
        B.eur0(full[c] || 0) +
        '</td></tr>';
    });
    h +=
      '<tr><td><b>Total</b></td><td><b>' +
      B.eur(tN) +
      '</b></td><td><b>' +
      B.eur(tP) +
      '</b></td><td><b>' +
      ecart(B.r2(tN - tP), B.eur) +
      '</b></td><td class="hm"><b>' +
      B.eur(tF) +
      '</b></td></tr></tbody></table></div>';
    h += B.row('Salaire reçu ce mois-là', B.eur0(sNow.salaire) + ' / ' + B.eur0(sLy.salaire), "cette année / l'an dernier");
    const up = cats
      .filter((c) => now[c] > 0 && now[c] - (per[c] || 0) > 15) // un ami qui t'a moins remboursé n'est pas une dépense en hausse
      .sort((a, b) => (now[b] || 0) - (per[b] || 0) - ((now[a] || 0) - (per[a] || 0)))[0];
    if (up)
      h +=
        '<p class="note" style="margin-top:8px">Plus grosse hausse à date égale : ' +
        B.esc(up) +
        ' (' +
        ev(now[up] || 0, per[up] || 0) +
        ').</p>';
    el.innerHTML = h;
  }

  /* ================= 4. moments à risque ================= */
  function moments(M) {
    const P = payes(M);
    if (P.length < 2) return null;
    const from = [B.addDays(M.today, -365), debutDonnees(M)].sort().pop(),
      to = [B.addDays(M.today, -1), M.connuLe].sort()[0]; // un jour en cours, ou que ta banque n'a pas montré, n'est pas un jour à zéro
    const S = serie(M, estPlaisir, from, to);
    const cls = {apres: [], avant: [], milieu: []},
      ST = B.semaineType(M); // le même week-end et les mêmes achats que « Quels jours tu dépenses » et la boîte à questions
    let depuis = '';
    S.forEach((x) => {
      const lp = P.filter((p) => p <= x.d).pop(),
        np = P.find((p) => p > x.d);
      // un mois sans paye n'a ni « semaine d'après » ni « milieu » : il ne sert pas à comparer
      if (!lp || B.diffDays(lp, x.d) > 40) return;
      if (!depuis) depuis = lp;
      cls[B.diffDays(lp, x.d) <= 6 ? 'apres' : np && B.diffDays(x.d, np) <= 7 ? 'avant' : 'milieu'].push(x.v);
    });
    if (cls.apres.length < 7 || cls.milieu.length + cls.avant.length < 14) return null;
    const avg = (L) => (L.length ? B.sum(L) / L.length : 0);
    return {
      apres: avg(cls.apres),
      avant: avg(cls.avant),
      milieu: avg(cls.milieu),
      reste: avg(cls.milieu.concat(cls.avant)), // chaque jour compte autant : pas la moyenne de deux moyennes
      we: ST.we,
      sem: ST.sem,
      jours: cls.apres.length + cls.milieu.length + cls.avant.length,
      depuis,
      n: S.length,
      from,
      lastPay: P[P.length - 1]
    };
  }
  function renderMoments(M) {
    const R = memo(M, 'moments', () => moments(M)),
      el = card('analyse', 'p-risk', {wide: true, before: '#c-solde'});
    if (!R) {
      el.innerHTML = '<h2>Tes moments à risque</h2><p class="note">Pas assez de payes dans l\'historique pour comparer.</p>';
      return R;
    }
    const base = R.reste || 1,
      mx = Math.max(R.apres, R.avant, R.milieu, R.we, R.sem, 1);
    const bar = (l, v, c) =>
      '<div class="mbar"><span>' +
      l +
      '</span><div class="bar"><i style="width:' +
      ((v / mx) * 100).toFixed(1) +
      '%;background:' +
      c +
      '"></i></div><b>' +
      B.eur(v) +
      '/j</b></div>';
    const hausse = Math.round((R.apres / base - 1) * 100);
    el.innerHTML =
      '<h2>Tes moments à risque' +
      why('moments') +
      '</h2><p class="note">Vie courante et plaisirs, en moyenne par jour. Autour de ta paye : ' +
      B.plural(R.jours, 'jour') +
      ' depuis celle du ' +
      B.fj(R.depuis) +
      ' ' +
      R.depuis.slice(0, 4) +
      '.</p>' +
      bar('Semaine après la paye', R.apres, 'var(--bad)') +
      bar('Milieu du mois', R.milieu, 'var(--c1)') +
      bar('Dernière semaine', R.avant, 'var(--c3)') +
      '<p class="note" style="margin:10px 0 0">Week-end ou semaine : tous tes achats des 12 derniers mois, sans tes charges fixes.</p>' +
      bar('Samedi et dimanche', R.we, 'var(--c2)') +
      bar('Du lundi au vendredi', R.sem, 'var(--c7)') +
      '<p style="margin:10px 0 0">' +
      (hausse > 10
        ? 'La semaine qui suit ta paye, tu dépenses <b>' +
          hausse +
          ' % de plus</b> par jour que le reste du mois (' +
          B.eur(R.apres) +
          ' contre ' +
          B.eur(R.reste) +
          "). C'est là que se joue ta fin de mois."
        : hausse < -10
          ? "Tu ne t'emballes pas après la paye : ta semaine de paye coûte même moins que le reste du mois."
          : "Ta semaine de paye ressemble au reste du mois : pas d'emballement après la paye.") +
      (R.we > R.sem * 1.2
        ? ' Le week-end te coûte ' + Math.round((R.we / Math.max(R.sem, 0.01) - 1) * 100) + ' % de plus par jour que la semaine.'
        : '') +
      '</p>';
    return R;
  }
  function renderAlerteMoment(M) {
    const R = memo(M, 'moments', () => moments(M));
    const el = card('accueil', 'p-now', {cls: 'tipday', before: '#qdj'});
    let msg = '';
    if (R) {
      const apresPaye = R.lastPay && B.diffDays(R.lastPay, M.today) >= 0 && B.diffDays(R.lastPay, M.today) <= 6;
      const base = R.reste;
      if (apresPaye && R.apres > base * 1.1)
        msg =
          "Ta paye vient d'arriver : d'habitude, cette semaine-là, tu dépenses " +
          B.eur(R.apres) +
          ' par jour contre ' +
          B.eur(base) +
          " le reste du mois. Ton budget pour tenir jusqu'à la prochaine : <b>" +
          B.eur(M.fdm.parJour) +
          ' par jour</b>.';
      else if ([6, 0].indexOf(B.wd(M.today)) >= 0 && R.we > R.sem * 1.2)
        msg =
          "C'est le week-end : d'habitude " +
          B.eur(R.we) +
          ' par jour, contre ' +
          B.eur(R.sem) +
          ' en semaine. Ton budget du jour : <b>' +
          B.eur(M.fdm.parJour) +
          '</b>.';
    }
    el.hidden = !msg;
    if (msg) el.innerHTML = '<h2>Moment à risque</h2><p style="margin:6px 0 0">' + msg + '</p>';
  }

  /* ================= 5. plafonds de la semaine ================= */
  function semaine(M) {
    const d0 = B.addDays(M.today, -((B.wd(M.today) + 6) % 7));
    return {d0, d6: B.addDays(d0, 6)};
  }
  function medHebdo(M, cat) {
    const {d0} = semaine(M),
      v = [];
    for (let w = 1; w <= 12; w++) {
      const a = B.addDays(d0, -7 * w),
        b = B.addDays(a, 6);
      if (a < debutDonnees(M)) break;
      v.push(
        -B.sum(
          M.ops.filter((o) => o.cat === cat && o.k === 'depense' && o.date >= a && o.date <= b),
          (o) => o.montant
        )
      );
    }
    return v.length ? B.median(v) : 0;
  }
  function renderPlafonds(M) {
    const el = card('accueil', 'p-plaf', {before: '#fiab'});
    const P = REG.get('plafonds', {}),
      {d0, d6} = semaine(M),
      resteJ = B.diffDays(M.today, d6) + 1;
    // seulement ce qui se dépense : un plafond sur un revenu, un virement entre tes comptes ou une opération sans nom n'a pas de sens
    const choix = B.categories(M.D).filter(
      (c) =>
        INTOUCHABLES.indexOf(c) < 0 &&
        B.groupOf(c).nom !== 'Charges fixes' &&
        B.kind({cat: c, montant: -1}) === 'depense' &&
        B.REVENUS.indexOf(c) < 0 &&
        !/^(?:À identifier|Aides?\b|Chèques encaissés|(?:Virements|Remboursements) reçus)/.test(c)
    );
    let h =
      '<h2>Tes plafonds de la semaine</h2><p class="note">Du lundi ' +
      B.fj(d0) +
      ' au dimanche ' +
      B.fj(d6) +
      '. Tu fixes la limite, la page compte. Enregistré dans ton dépôt privé : le même plafond sur ton PC et ton iPhone.</p>';
    const cats = Object.keys(P).filter((c) => B.n(P[c]) > 0);
    cats.forEach((c) => {
      const cap = B.n(P[c]),
        d = -B.sum(
          M.ops.filter((o) => o.cat === c && o.k === 'depense' && o.date >= d0 && o.date <= M.today),
          (o) => o.montant
        ),
        p = d / cap;
      h +=
        '<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div style="display:flex;justify-content:space-between;gap:8px"><b>' +
        B.esc(c) +
        '</b><span>' +
        B.eur(d) +
        ' / ' +
        B.eur0(cap) +
        ' <button type="button" class="lnk" data-del="' +
        B.esc(c) +
        '" aria-label="Retirer ce plafond">retirer</button></span></div><div class="bar"><i style="width:' +
        Math.min(p, 1) * 100 +
        '%;background:' +
        B.colorPct(p) +
        '"></i><u style="left:' +
        (((7 - resteJ + 1) / 7) * 100).toFixed(1) +
        '%"></u></div><span class="sub">' +
        (d > cap
          ? '<span class="neg">dépassé de ' + B.eur(d - cap) + '</span>'
          : 'reste ' + B.eur(cap - d) + ' pour ' + B.plural(resteJ, 'jour')) +
        " · d'habitude " +
        B.eur0(medHebdo(M, c)) +
        ' par semaine</span></div>';
    });
    const sug = cats.indexOf('Restauration rapide') < 0 ? medHebdo(M, 'Restauration rapide') : 0;
    if (sug >= 15)
      h +=
        '<p style="margin:10px 0 0">Restauration rapide : tu y mets <b>' +
        B.eur0(sug) +
        '</b> par semaine (médiane des 12 dernières). Un plafond à ' +
        B.eur0(Math.round((sug * 0.8) / 5) * 5) +
        ' te ferait garder ≈ ' +
        B.eur0(((sug - Math.round((sug * 0.8) / 5) * 5) * 52) / 12) +
        ' par mois.</p>';
    h +=
      '<div class="frm"><select id="pl-cat" aria-label="Poste">' +
      choix.map((c) => '<option' + (c === 'Restauration rapide' ? ' selected' : '') + '>' + B.esc(c) + '</option>').join('') +
      '</select><input id="pl-v" type="number" min="0" step="1" inputmode="decimal" placeholder="€ / semaine" value="' +
      (sug >= 15 ? Math.round((sug * 0.8) / 5) * 5 : '') +
      '"><button type="button" id="pl-ok">Fixer</button></div>';
    el.innerHTML = h;
    $('pl-ok').onclick = () => {
      const c = $('pl-cat').value,
        v = B.n($('pl-v').value);
      if (!(v > 0)) {
        B.toast('Entre un montant par semaine.');
        return;
      }
      const Q = Object.assign({}, REG.get('plafonds', {}));
      Q[c] = Math.round(v * 100) / 100;
      REG.set('plafonds', Q);
      B.toast('Plafond « ' + c + ' » : ' + B.eur0(v) + ' par semaine.');
      renderPlafonds(CUR);
    };
    el.querySelectorAll('[data-del]').forEach((b) =>
      b.addEventListener('click', () => {
        const Q = Object.assign({}, REG.get('plafonds', {}));
        delete Q[b.getAttribute('data-del')];
        REG.set('plafonds', Q);
        renderPlafonds(CUR);
      })
    );
  }

  /* ================= 6. argent déjà promis (réserves) ================= */
  function renderReserves(M) {
    const el = card('accueil', 'p-res', {col: 1});
    const fin = B.addDays(M.today, 75);
    const L = B.dues(M).filter((x) => x.v >= 100 && x.d <= fin);
    if (!L.length) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    const P = payes(M);
    let h =
      '<h2>Argent déjà promis</h2><p class="note">Les grosses sommes des 75 prochains jours. Ce qui tombe avant ta paye est déjà retiré de ton reste ; le reste se prépare dès la paye d\'avant.</p>';
    L.forEach((x) => {
      const e = x.e,
        d = x.d,
        mt = x.v,
        avant = x.retard || d < M.payDate;
      let mp = M.payMois,
        paye = M.payDate;
      while (M.payeLe(B.nextM(mp)) <= d) {
        mp = B.nextM(mp);
        paye = M.payeLe(mp);
      }
      const memeJour = !avant && B.diffDays(paye, d) <= 3;
      h += B.row(
        B.esc(B.nomDu(e)),
        B.eur(mt),
        (x.retard ? B.quandDu(M, e) : B.fjj(d)) +
          ' · ' +
          (avant
            ? 'déjà compté dans ton reste pour vivre'
            : memeJour
              ? '<span class="warnc">' +
                (M.payAttendue && mp === M.payMois
                  ? 'à payer alors que ' + M.payNom + " n'est pas encore là : garde " + B.eur(mt) + ' sur ton compte</span>'
                  : 'tombe ' +
                    (B.diffDays(paye, d) ? 'à ' + B.plural(B.diffDays(paye, d), 'jour') : 'le jour') +
                    ' de la paye du ' +
                    B.fj(paye) +
                    ' : mets ' +
                    B.eur(mt) +
                    " de côté dès la paye d'avant, une paye peut arriver en retard</span>")
              : 'pris sur la paye du ' +
                B.fj(paye) +
                ' · soit ' +
                Math.round((mt / Math.max(1, M.salaireMois(mp))) * 100) +
                ' % de cette paye')
      );
    });
    if (P.length)
      h +=
        '<p class="note" style="margin-top:8px">Le plus simple : le jour de la paye, un virement vers ton épargne du montant à réserver. Ce qu\'on ne voit pas, on ne le dépense pas.</p>';
    el.innerHTML = h;
  }

  /* ================= 7. réglages de cet appareil ================= */
  function renderReglages() {
    const el = card('agent', 'p-reg', {col: 1});
    if (window.NEO) {
      // la page neuve a ses propres réglages : une seule porte
      el.innerHTML =
        '<h2>Réglages de la page</h2><p class="note">Cacher les montants, voir les prix en heures de travail, le son, les tiroirs, le mode bureau, un autre appareil : tout est au même endroit.</p>' +
        '<button type="button" class="ghost" data-act="outils">Ouvrir les réglages rapides</button>';
      return;
    }
    const u = UI.get();
    el.innerHTML =
      '<h2>Réglages de la page</h2><p class="note">Sur cet appareil seulement.</p>' +
      '<div class="two"><label>Thème<select id="ui-th" style="margin-top:4px"><option value="">Automatique (comme le téléphone)</option><option value="clair"' +
      (u.theme === 'clair' ? ' selected' : '') +
      '>Clair</option><option value="sombre"' +
      (u.theme === 'sombre' ? ' selected' : '') +
      '>Sombre</option></select></label>' +
      '<label class="chk" style="border:0;align-items:center;margin-top:18px"><input type="checkbox" id="ui-gros"' +
      (u.gros ? ' checked' : '') +
      '><span>Gros chiffres</span></label></div>';
    $('ui-th').onchange = () => {
      const o = UI.get();
      o.theme = $('ui-th').value;
      UI.set(o);
      appliquerUI();
    };
    $('ui-gros').onchange = () => {
      const o = UI.get();
      o.gros = $('ui-gros').checked;
      UI.set(o);
      appliquerUI();
      B.refresh();
    };
  }

  /* ================= 8. recherche dans tout l'historique ================= */
  function rechercheTout() {
    const q = $('opq'),
      s = $('opmois');
    if (!q || q.dataset.plus) return;
    q.dataset.plus = '1';
    q.placeholder = "Chercher dans 3 ans d'opérations" + (innerWidth < 700 ? '' : ' (ex. pharmacie, essence, resto)');
    let auto = false;
    s.addEventListener('change', () => {
      if (!s.dataset.auto) auto = false;
    });
    q.addEventListener('input', () => {
      const M = window.__M;
      if (!M) return;
      const go = (v) => {
        s.value = v;
        s.dataset.auto = '1';
        s.dispatchEvent(new Event('change'));
        delete s.dataset.auto;
      };
      if (q.value.trim() && s.value === M.cur) {
        go('all');
        auto = true;
      } else if (!q.value.trim() && auto) {
        go(M.cur);
        auto = false;
      }
    });
  }

  /* ================= LOT 2 : tes projets ================= */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const moisSuivants = (M, k, from) => {
    const L = [];
    let m = from || M.cur;
    for (let i = 0; i < k; i++) {
      L.push(m);
      m = B.nextM(m);
    }
    return L;
  };
  const nbMois = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
  const MEMO = {};
  function memo(M, k, f) {
    const key = k + '|' + (M.D.generated_at || '') + '|' + M.solde + '|' + (M.D.events || []).length + '|' + M.today;
    if (!(key in MEMO)) MEMO[key] = f();
    return MEMO[key];
  }
  const ouiMaintenant = (M, v) => {
    const J = meilleurJour(M, v);
    if (J) return {ok: J.verdict === 'oui', juste: J.verdict === 'juste', jour: J.jour};
    const G = B.finDeMois(M, v),
      s0 = G.scen[0],
      s1 = G.scen[1];
    return {ok: s0.soldePaye >= 30 && s1.soldePaye >= 0, juste: s0.soldePaye >= 0};
  };
  function quandSansDanger(A, v, i0) {
    for (let i = i0 || 0; i < A.length; i++) {
      let mn = Infinity;
      for (let j = i; j < A.length; j++) mn = Math.min(mn, A[j]);
      if (mn - v >= 0) return i;
    }
    return -1;
  }

  /* --- le bon jour pour un achat : la chance de passer sous zéro avant la paye qui suit, jour par jour --- */
  const meilleurJour = (M, v) => memo(M, 'achat' + v, () => B.jugerAchat(M, v));
  const phraseJour = (J) => {
    if (!J) return '';
    const a = "Acheté aujourd'hui : <b>" + B.chances(J.auj.risque) + '</b> de passer sous zéro avant ta paye';
    if (J.verdict === 'oui' && !J.jour) return a + ". Le jour n'y change presque rien.";
    if (J.sur)
      return (
        'Meilleur jour : <b>' +
        B.fjj(J.sur.date) +
        '</b> (' +
        B.chances(J.sur.risque) +
        ' de passer sous zéro avant la paye suivante). ' +
        a +
        '.'
      );
    return (
      a +
      ". Aucun jour sûr d'ici le " +
      B.fj(J.jours[J.jours.length - 1].date) +
      " si tu dépenses comme d'habitude : le moins risqué est le " +
      B.fjj(J.moins.date) +
      ' (' +
      B.chances(J.moins.risque) +
      ').'
    );
  };

  /* ================= 9. liste d'envies ================= */
  function renderEnvies(M) {
    const el = card('cap', 'p-env', {col: 1});
    const L = REG.get('envies', []),
      act = L.filter((e) => !e.achete_le),
      faits = L.filter((e) => e.achete_le);
    const T = M.traj,
      prix = M.D.prix || [];
    let h =
      "<h2>Ta liste d'envies" +
      why('envies') +
      "</h2><p class=\"note\">Ajoute ce que tu veux t'acheter : je te dis si c'est possible maintenant, sinon à partir de quand sans jamais passer sous zéro, et le meilleur jour pour l'acheter. Enregistrée dans ton dépôt privé.</p>";
    if (!act.length) h += '<p class="note">Rien pour l\'instant.</p>';
    act.forEach((e) => {
      const v = B.n(e.prix),
        now = ouiMaintenant(M, v),
        i = quandSansDanger(T.A, v),
        J = v >= 50 ? meilleurJour(M, v) : null;
      const pv = prix.filter((p) => p.envie === e.id).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      h +=
        '<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div style="display:flex;justify-content:space-between;gap:8px"><b>' +
        B.esc(e.nom) +
        '</b><b>' +
        B.eur(v) +
        '</b></div>' +
        '<div class="vt" style="margin-top:4px">' +
        (now.ok ? B.pill('maintenant : oui') : now.juste ? B.pill('maintenant : très juste', 'warn') : B.pill('pas maintenant', 'bad')) +
        (now.jour
          ? B.pill(now.jour.n === 1 ? 'rentre dans ta journée' : now.jour.n + ' jours de budget', now.jour.n === 1 ? '' : 'mut')
          : i >= 0
            ? B.pill('sans danger dès ' + B.fml(T.months[i]), i === 0 ? '' : 'mut')
            : B.pill('pas sans découvert avant 2035', 'bad')) +
        '</div>' +
        (J ? '<p class="note" style="margin:4px 0 0">' + phraseJour(J) + '</p>' : '') +
        (pv
          ? '<p class="note" style="margin:4px 0 0">Prix vu par ton agent : ' +
            B.eur(B.n(pv.prix)) +
            ' le ' +
            B.fj(String(pv.date).slice(0, 10)) +
            (pv.source ? ' (' + B.esc(pv.source) + ')' : '') +
            (B.n(pv.prix) < v ? ' : <b class="pos">moins cher que prévu</b>' : '') +
            '</p>'
          : e.url
            ? '<p class="note" style="margin:4px 0 0">Ton agent surveille le prix une fois par semaine.</p>'
            : '') +
        '<div style="display:flex;gap:12px;margin-top:6px">' +
        (e.url ? '<a class="lnk" href="' + B.esc(e.url) + '" target="_blank" rel="noopener noreferrer">voir</a>' : '') +
        '<button type="button" class="lnk" data-env-ok="' +
        e.id +
        '">acheté</button><button type="button" class="lnk" data-env-del="' +
        e.id +
        '">retirer</button></div></div>';
    });
    if (act.length >= 2) {
      const A = T.A.slice();
      let s = '';
      act.forEach((e) => {
        const v = B.n(e.prix),
          i = quandSansDanger(A, v);
        if (i < 0) {
          s += B.row(B.esc(e.nom), 'après 2034');
          return;
        }
        for (let j = i; j < A.length; j++) A[j] -= v;
        s += B.row(B.esc(e.nom), B.fml(T.months[i]));
      });
      h += '<h3>Si tu achètes tout, dans cet ordre</h3>' + s + B.row('Total de ta liste', B.eur(B.sum(act, (e) => B.n(e.prix))), '', 'tot');
    }
    if (faits.length)
      h +=
        '<details><summary><span class="l">Déjà achetés (' +
        faits.length +
        ')</span></summary><div class="in">' +
        faits.map((e) => B.row(B.esc(e.nom), B.eur(B.n(e.prix)), 'le ' + B.fj(e.achete_le))).join('') +
        '</div></details>';
    h +=
      '<div class="frm" style="grid-template-columns:1fr 110px"><input id="ev-nom" type="text" placeholder="Quoi ? (ex. écouteurs)"><input id="ev-prix" type="number" min="0" step="1" inputmode="decimal" placeholder="Prix €"></div><div class="frm" style="grid-template-columns:1fr auto"><input id="ev-url" type="url" placeholder="Lien (facultatif)"><button type="button" id="ev-add">Ajouter</button></div>';
    el.innerHTML = h;
    $('ev-add').onclick = () => {
      const nom = $('ev-nom').value.trim(),
        prix2 = B.n($('ev-prix').value),
        url = $('ev-url').value.trim();
      if (!nom || !(prix2 > 0)) {
        B.toast('Il me faut le nom et le prix.');
        return;
      }
      if (url && !/^https:\/\//i.test(url)) {
        B.toast('Le lien doit commencer par https://');
        return;
      }
      REG.set('envies', REG.get('envies', []).concat([{id: uid(), nom, prix: prix2, url: url || '', ajoute_le: M.today}]));
      renderEnvies(CUR);
    };
    el.querySelectorAll('[data-env-ok]').forEach((b) =>
      b.addEventListener('click', () => {
        REG.set(
          'envies',
          REG.get('envies', []).map((e) => (e.id === b.getAttribute('data-env-ok') ? Object.assign({}, e, {achete_le: CUR.today}) : e))
        );
        renderEnvies(CUR);
      })
    );
    el.querySelectorAll('[data-env-del]').forEach((b) =>
      b.addEventListener('click', () => {
        REG.set(
          'envies',
          REG.get('envies', []).filter((e) => e.id !== b.getAttribute('data-env-del'))
        );
        renderEnvies(CUR);
      })
    );
  }
  WHY.envies = () => ({
    t: 'Comment je juge une envie',
    h: "<p><b>Maintenant</b> : je retire le prix de ton compte et je regarde les moments de ton passé qui ressemblent à aujourd'hui. « Oui » si tu as moins de 15 chances sur 100 de passer sous zéro avant ta paye, « très juste » jusqu'à 35, sinon « pas maintenant ». Un petit prix qui rentre dans ton budget du jour passe aussi ; jusqu'à trois jours de budget, c'est « très juste ».</p><p><b>Sans danger dès</b> : le premier mois à partir duquel ta trajectoire (enveloppes tenues, sans aucune aide) ne passe plus jamais sous zéro une fois le prix retiré.</p><p><b>Meilleur jour</b> (à partir de 50 €) : je refais le même calcul pour chaque jour jusqu'à la veille de ta deuxième paye.</p>"
  });

  /* --- « Je peux me l'acheter ? » : le meilleur jour en plus --- */
  function meilleurJourSim() {
    const s = $('sim');
    if (!s || s.dataset.plus) return;
    s.dataset.plus = '1';
    let t = 0;
    s.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const v = B.n(s.value),
          M = CUR;
        if (!M || v < 50 || !$('simout')) return;
        const J = meilleurJour(M, v);
        const p = document.createElement('p');
        p.className = 'note';
        p.style.margin = '8px 0 0';
        p.innerHTML = phraseJour(J);
        $('simout').appendChild(p);
      }, 400);
    });
  }

  /* ================= 10. coffres à objectifs ================= */
  function totalCoffre(M, c) {
    const vers = B.sum(c.versements || [], (x) => B.n(x.montant));
    const eco = B.sum(c.economies || [], (x) => (x.depuis && x.depuis <= M.cur ? (nbMois(x.depuis, M.cur) + 1) * B.n(x.par_mois) : 0));
    return {
      vers,
      eco,
      tot: B.r2(vers + eco),
      rythme: B.r2(
        B.n(c.mensuel) +
          B.sum(
            (c.economies || []).filter((x) => !x.fin),
            (x) => B.n(x.par_mois)
          )
      )
    };
  }
  function renderCoffres(M) {
    const el = card('cap', 'p-coffres', {col: 1});
    const L = REG.get('coffres', []);
    let h =
      '<h2>Tes coffres' +
      why('coffres') +
      '</h2><p class="note">Un coffre = un objectif et l\'argent qui lui est réservé : un virement vers ton épargne, ou une économie (Free, Apple…) que tu lui affectes chaque mois. L\'argent économisé ne se dilue plus dans le mois.</p>';
    L.forEach((c) => {
      const S = totalCoffre(M, c),
        cible = B.n(c.cible),
        p = cible ? S.tot / cible : 0;
      let fin = '';
      if (cible && S.tot >= cible) fin = '<span class="pos">objectif atteint</span>';
      else if (cible && c.date) {
        const k = Math.max(1, nbMois(M.cur, c.date));
        fin =
          'il faut ' +
          B.eur0((cible - S.tot) / k) +
          ' par mois pour ' +
          B.fml(c.date) +
          (S.rythme ? ' (tu mets ' + B.eur0(S.rythme) + ')' : '');
      } else if (cible && S.rythme > 0) {
        let m = M.cur,
          k = 0;
        while (S.tot + S.rythme * k < cible && k < 240) {
          k++;
          m = B.nextM(m);
        }
        fin = 'à ' + B.eur0(S.rythme) + ' par mois : atteint en ' + B.fml(m);
      } else if (cible) fin = 'ajoute un versement ou une économie pour avancer';
      h +=
        '<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div style="display:flex;justify-content:space-between;gap:8px"><b>' +
        B.esc(c.nom) +
        '</b><span><b>' +
        B.eur0(S.tot) +
        '</b>' +
        (cible ? ' / ' + B.eur0(cible) : '') +
        '</span></div>' +
        (cible ? '<div class="bar"><i style="width:' + Math.min(p, 1) * 100 + '%;background:var(--g)"></i></div>' : '') +
        '<span class="sub">' +
        fin +
        '</span>' +
        ((c.economies || []).length
          ? '<span class="sub">' +
            c.economies.map((x) => B.esc(x.nom) + ' : +' + B.eur0(B.n(x.par_mois)) + '/mois depuis ' + B.fml(x.depuis)).join(' · ') +
            '</span>'
          : '') +
        '<details style="border:0"><summary><span class="l mini">Ajouter de l\'argent, une économie, ou supprimer</span></summary><div class="in">' +
        '<div class="frm" style="grid-template-columns:1fr 110px auto"><input type="text" data-cf-note="' +
        c.id +
        '" placeholder="Virement fait (note)"><input type="number" min="0" step="1" inputmode="decimal" data-cf-mt="' +
        c.id +
        '" placeholder="€"><button type="button" data-cf-add="' +
        c.id +
        '">Verser</button></div>' +
        '<div class="frm" style="grid-template-columns:1fr 110px auto"><input type="text" data-ce-nom="' +
        c.id +
        '" placeholder="Économie (ex. un forfait moins cher)"><input type="number" min="0" step="1" inputmode="decimal" data-ce-mt="' +
        c.id +
        '" placeholder="€/mois"><button type="button" data-ce-add="' +
        c.id +
        '">Affecter</button></div>' +
        '<button type="button" class="lnk" data-cf-del="' +
        c.id +
        '" style="margin-top:8px">supprimer ce coffre</button></div></details></div>';
    });
    if (!L.length) h += '<p class="note">Aucun coffre pour l\'instant. Commence par un des trois ci-dessous.</p>';
    const urgence = B.moisNormal(M); // le même mois de dépenses que le coussin de « Mes objectifs »
    h +=
      '<div class="chips"><button type="button" data-cp="urgence">Fonds d\'urgence (' +
      B.eur0(urgence) +
      ')</button><button type="button" data-cp="voyage">Voyage</button><button type="button" data-cp="voiture">Entretien de la voiture</button></div>';
    h +=
      '<div class="frm" style="grid-template-columns:1fr 110px"><input id="cf-nom" type="text" placeholder="Nom du coffre"><input id="cf-cible" type="number" min="0" step="10" inputmode="decimal" placeholder="Objectif €"></div><div class="frm" style="grid-template-columns:1fr auto"><select id="cf-date"><option value="">Sans date</option>' +
      moisSuivants(M, 36, B.nextM(M.cur))
        .map((m) => '<option value="' + m + '">pour ' + B.fml(m) + '</option>')
        .join('') +
      '</select><button type="button" id="cf-ok">Créer</button></div>';
    el.innerHTML = h;
    const save = (L2) => {
      REG.set('coffres', L2);
      renderCoffres(CUR);
    };
    const pre = {
      urgence: {nom: "Fonds d'urgence", cible: Math.round(urgence / 10) * 10},
      voyage: {nom: 'Voyage', cible: 600, date: moisSuivants(M, 10)[9]},
      voiture: {
        nom: 'Entretien de la ' + B.PERSO.voiture,
        cible: Math.max(300, Math.round((voitureCout(M).entretien * 12) / 10) * 10),
        mensuel: Math.ceil(Math.max(voitureCout(M).entretien, voitureCout(M).envEntretien) / 5) * 5
      }
    };
    el.querySelectorAll('[data-cp]').forEach((b) =>
      b.addEventListener('click', () => {
        const p = pre[b.getAttribute('data-cp')];
        $('cf-nom').value = p.nom;
        $('cf-cible').value = p.cible;
        $('cf-date').value = p.date || '';
        $('cf-nom').dataset.mensuel = p.mensuel || '';
      })
    );
    $('cf-ok').onclick = () => {
      const nom = $('cf-nom').value.trim(),
        cible = B.n($('cf-cible').value);
      if (!nom) {
        B.toast('Donne un nom à ton coffre.');
        return;
      }
      save(
        REG.get('coffres', []).concat([
          {
            id: uid(),
            nom,
            cible,
            date: $('cf-date').value || '',
            mensuel: B.n($('cf-nom').dataset.mensuel || 0),
            cree_le: CUR.today,
            versements: [],
            economies: []
          }
        ])
      );
    };
    const upd = (id, f) => save(REG.get('coffres', []).map((c) => (c.id === id ? f(JSON.parse(JSON.stringify(c))) : c)));
    el.querySelectorAll('[data-cf-add]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-cf-add'),
          mt = B.n(el.querySelector('[data-cf-mt="' + id + '"]').value);
        if (!(mt > 0)) {
          B.toast('Entre un montant.');
          return;
        }
        upd(id, (c) => {
          (c.versements = c.versements || []).push({
            date: CUR.today,
            montant: mt,
            note: el.querySelector('[data-cf-note="' + id + '"]').value.trim()
          });
          return c;
        });
      })
    );
    el.querySelectorAll('[data-ce-add]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-ce-add'),
          nom = el.querySelector('[data-ce-nom="' + id + '"]').value.trim(),
          mt = B.n(el.querySelector('[data-ce-mt="' + id + '"]').value);
        if (!nom || !(mt > 0)) {
          B.toast("Il me faut l'économie et son montant par mois.");
          return;
        }
        upd(id, (c) => {
          (c.economies = c.economies || []).push({nom, par_mois: mt, depuis: CUR.cur});
          return c;
        });
      })
    );
    el.querySelectorAll('[data-cf-del]').forEach((b) =>
      b.addEventListener('click', () => save(REG.get('coffres', []).filter((c) => c.id !== b.getAttribute('data-cf-del'))))
    );
  }
  WHY.coffres = () => ({
    t: 'Comment marchent tes coffres',
    h: "<p>Un coffre additionne les versements que tu y notes et, pour chaque économie affectée, son montant par mois depuis le mois où tu l'as affectée (mois en cours compris).</p><p class=\"note\">C'est une étiquette : pour que l'argent ne parte pas dans le mois, fais vraiment le virement vers ton épargne le jour de la paye. Le fonds d'urgence proposé vaut un mois de ta vie courante plus tes charges fixes.</p>"
  });

  /* ================= 11. défis de la semaine ================= */
  function defisPossibles(M) {
    const R = memo(M, 'moments', () => moments(M)),
      quot = R ? R.milieu : 0,
      L = [];
    const mResto = medHebdo(M, 'Restauration rapide'),
      mCourses = medHebdo(M, 'Courses'),
      mShop = medHebdo(M, 'Shopping et équipement') + medHebdo(M, 'Jeux vidéo');
    if (mResto >= 5) L.push({tpl: 'sans-resto', titre: 'Une semaine sans restauration rapide', gain: mResto});
    if (quot >= 3) L.push({tpl: 'jours-sans', titre: '3 jours sans aucune dépense (hors prélèvements)', gain: B.r2(quot * 3)});
    if (mCourses >= 20)
      L.push({
        tpl: 'courses',
        titre: 'Courses sous ' + B.eur0(Math.round((mCourses * 0.8) / 5) * 5) + ' cette semaine',
        gain: B.r2(mCourses - Math.round((mCourses * 0.8) / 5) * 5),
        cible: Math.round((mCourses * 0.8) / 5) * 5
      });
    if (mShop >= 5) L.push({tpl: 'sans-shop', titre: 'Aucun achat de shopping ni de jeux vidéo', gain: B.r2(mShop)});
    return L;
  }
  function etatDefi(M, d) {
    const d0 = d.semaine,
      d6 = B.addDays(d0, 6),
      fin = d6 < M.today ? d6 : M.today,
      finie = d6 < M.today;
    const ops = M.ops.filter((o) => o.date >= d0 && o.date <= fin && o.k === 'depense' && o.montant < 0);
    const dep = (cats) =>
      -B.sum(
        ops.filter((o) => cats.indexOf(o.cat) >= 0),
        (o) => o.montant
      );
    let ok, txt;
    if (d.tpl === 'sans-resto') {
      const v = dep(['Restauration rapide']);
      ok = v < 0.01;
      txt = ok ? 'aucune dépense en restauration rapide' : B.eur(v) + ' de restauration rapide';
    } else if (d.tpl === 'courses') {
      const v = dep(['Courses']);
      ok = v <= B.n(d.cible);
      txt = B.eur(v) + ' de courses sur ' + B.eur0(B.n(d.cible));
    } else if (d.tpl === 'sans-shop') {
      const v = dep(['Shopping et équipement', 'Jeux vidéo']);
      ok = v < 0.01;
      txt = ok ? 'aucun achat' : B.eur(v) + ' dépensés';
    } else {
      let k = 0,
        total = 0;
      const J = new Set(M.ops.filter((o) => B.estSortie(o.montant, o.cat) && B.groupOf(o.cat).nom !== 'Charges fixes').map((o) => o.date)),
        su = fin < M.connuLe ? fin : M.connuLe;
      for (let x = d0; x <= su; x = B.addDays(x, 1)) {
        if (x === M.today && !J.has(x)) break; // la journée n'est pas finie
        total++;
        if (!J.has(x)) k++;
      }
      ok = k >= 3;
      txt = total ? B.plural(k, 'jour') + ' sans dépense sur ' + total : 'la semaine commence';
    }
    return {ok, txt, finie, enCours: !finie};
  }
  function renderDefis(M) {
    const el = card('accueil', 'p-defi', {after: '#p-plaf'});
    const L = REG.get('defis', []),
      {d0} = semaine(M),
      cur = L.find((d) => d.semaine === d0);
    const passes = L.filter((d) => d.semaine < d0).map((d) => Object.assign({}, d, {e: etatDefi(M, d)}));
    const gagne = B.sum(
      passes.filter((d) => d.e.ok),
      (d) => B.n(d.gain)
    );
    let h = '<h2>Ton défi de la semaine' + why('defis') + '</h2>';
    if (cur) {
      const e = etatDefi(M, cur);
      h +=
        '<p style="margin:6px 0"><b>' +
        B.esc(cur.titre) +
        '</b> : à gagner ≈ ' +
        B.eur0(B.n(cur.gain)) +
        '.</p><div class="msg ' +
        (e.ok ? '' : 'warn') +
        '">' +
        (e.ok ? "Pour l'instant, c'est tenu : " : "Pour l'instant, raté : ") +
        e.txt +
        ' (selon tes alertes bancaires, jusqu\'à aujourd\'hui).</div><button type="button" class="lnk" id="df-stop" style="margin-top:8px">abandonner ce défi</button>';
    } else {
      const P = defisPossibles(M);
      h +=
        '<p class="note">Choisis-en un pour cette semaine (du lundi au dimanche). Le gain est ce que ce poste te coûte d\'habitude, calculé sur tes 12 dernières semaines. Jamais sur le tabac ni les sorties.</p>' +
        (P.length
          ? P.map(
              (p, i) =>
                '<div class="row"><span class="l">' +
                B.esc(p.titre) +
                '<span class="sub">à gagner ≈ ' +
                B.eur0(p.gain) +
                '</span></span><button type="button" class="ghost" data-df="' +
                i +
                '">Je le prends</button></div>'
            ).join('')
          : '<p class="note">Pas assez d\'historique pour te proposer un défi chiffré.</p>');
      el.dataset.p = JSON.stringify(P);
    }
    if (passes.length)
      h +=
        '<p class="note" style="margin-top:10px">Défis réussis : ' +
        passes.filter((d) => d.e.ok).length +
        ' sur ' +
        passes.length +
        ' · gagné ≈ <b>' +
        B.eur0(gagne) +
        '</b> au total.</p>';
    el.innerHTML = h;
    el.querySelectorAll('[data-df]').forEach((b) =>
      b.addEventListener('click', () => {
        const p = JSON.parse(el.dataset.p || '[]')[+b.getAttribute('data-df')];
        REG.set(
          'defis',
          REG.get('defis', [])
            .filter((d) => d.semaine !== d0)
            .concat([Object.assign({id: uid(), semaine: d0}, p)])
        );
        B.toast("Défi lancé jusqu'à dimanche.");
        renderDefis(CUR);
      })
    );
    if ($('df-stop'))
      $('df-stop').onclick = () => {
        REG.set(
          'defis',
          REG.get('defis', []).filter((d) => d.semaine !== d0)
        );
        renderDefis(CUR);
      };
  }
  WHY.defis = () => ({
    t: 'Comment je compte tes défis',
    h: "<p>Je regarde tes dépenses du lundi au dimanche dans tes opérations (alertes de ta banque, relevés et ce que tu saisis sur la page). Un jour « sans dépense » = rien ne sort de ton compte, prélèvements automatiques mis à part. La journée en cours ne compte qu'une fois finie.</p><p class=\"note\">Le gain affiché est la médiane de ce que ce poste t'a coûté sur tes 12 dernières semaines (pour les jours sans dépense : trois fois ce que tu dépenses un jour ordinaire). C'est ce que tu gardes si le défi est tenu.</p>"
  });

  /* ================= 12. coût complet de la voiture ================= */
  function voitureCout(M) {
    return memo(M, 'voiture', () => {
      const st = (m) => (M.stat[m] ? Math.max(M.stat[m].cat.Essence || 0, 0) : 0);
      // début de l'usage régulier : premier mois d'une suite sans trou d'au moins 30 € d'essence par mois jusqu'à maintenant
      // (les pleins isolés de 2024-2026 ne comptent pas : ce n'était pas l'usage quotidien de la voiture)
      let deb = M.cur;
      for (let m = B.prevM(M.cur), i = 0; i < 120 && st(m) >= 30; m = B.prevM(m), i++) deb = m;
      const car = M.ops.filter((o) => (o.cat === 'Essence' || o.cat === 'Entretien voiture') && o.montant < 0 && o.date >= deb + '-01');
      const debut = car.length ? car[0].date : deb + '-01',
        jours = Math.max(30, B.diffDays(debut, M.today) + 1);
      const tot = (cat) =>
        -B.sum(
          M.ops.filter((o) => o.cat === cat && o.montant < 0 && o.date >= debut),
          (o) => o.montant
        );
      // essence : la même règle que ta vie courante, tes 90 derniers jours ; moins de 90 jours de route, depuis ton premier plein
      const assez = B.diffDays(debut, M.connuLe) >= 89,
        essence = assez ? B.parMois90(M, (o) => o.cat === 'Essence') : (tot('Essence') * 30.4) / jours;
      const entretien = (tot('Entretien voiture') * 30.4) / jours;
      const env = (M.D.enveloppes || []).find((e) => /Assurance auto/i.test(e.categorie || '')),
        envE = (M.D.enveloppes || []).find((e) => e.categorie === 'Entretien voiture');
      const u = REG.get('voiture', {}),
        ct = u.ct != null ? B.n(u.ct) : 90;
      return {
        assur: env ? B.n(env.budget) : 0,
        assurDebut: env && env.debut,
        essence,
        essenceMethode: assez ? 'tes 90 derniers jours, ramenés à un mois' : 'depuis ton premier plein',
        entretien,
        totEntretien: tot('Entretien voiture'),
        envEntretien: envE ? B.n(envE.budget) : 0,
        debut,
        moisVoiture: Math.round(jours / 30.4),
        ct,
        ctMois: ct / 24,
        km: B.n(u.km)
      };
    });
  }
  function renderVoiture(M) {
    const el = card('cap', 'p-voiture', {col: 0});
    const G = voitureCout(M),
      tot = G.assur + G.essence + G.entretien + G.ctMois,
      sal = M.salaireMois(B.nextM(M.cur));
    let h =
      '<h2>Ce que ta ' +
      B.esc(B.PERSO.voiture) +
      ' te coûte vraiment' +
      why('voiture') +
      '</h2><p class="note">Tout compris, par mois, à partir de tes vraies dépenses.</p>';
    h +=
      B.row('Assurance', B.eur(G.assur), G.assurDebut && G.assurDebut > M.cur ? 'à partir ' + B.deM(G.assurDebut) : '') +
      B.row('Essence', B.eur(G.essence), G.essenceMethode) +
      B.row(
        'Entretien et réparations',
        B.eur(G.entretien),
        B.eur(G.totEntretien) + ' payés depuis que tu roules tous les jours (' + B.fml(G.debut.slice(0, 7)) + '), ramenés au mois'
      ) +
      B.row('Contrôle technique', B.eur(G.ctMois), B.eur0(G.ct) + ' tous les 2 ans (estimation, à corriger)');
    h += B.row(
      'Total par mois',
      B.eur(tot),
      B.eur0(tot * 12) + ' par an · ' + Math.round((tot / Math.max(sal, 1)) * 100) + ' % de ton salaire',
      'tot'
    );
    if (G.km) h += B.row('Prix du kilomètre', B.eur((tot * 12) / G.km), 'pour ' + G.km.toLocaleString('fr-FR') + ' km par an');
    const mise = Math.ceil(Math.max(G.entretien, G.envEntretien) / 5) * 5;
    h +=
      '<p style="margin:10px 0 0">Mets <b>' +
      B.eur0(mise) +
      " par mois</b> de côté pour l'entretien : " +
      (G.entretien >= G.envEntretien
        ? "c'est ce qu'elle t'a vraiment coûté en moyenne"
        : 'ta moyenne réelle (' +
          B.eur(G.entretien) +
          ') ne repose que sur ' +
          B.plural(G.moisVoiture, 'mois') +
          ", et une seule grosse réparation peut coûter plusieurs centaines d'euros, alors je garde ton enveloppe Entretien voiture") +
      '. Crée le coffre « Entretien de la ' +
      B.PERSO.voiture +
      ' » dans Tes coffres : la prochaine panne ne cassera plus ton mois.</p>';
    h +=
      '<div class="frm" style="grid-template-columns:1fr 1fr auto"><input id="gf-ct" type="number" min="0" step="5" inputmode="decimal" placeholder="Prix du CT €" value="' +
      (REG.get('voiture', {}).ct != null ? B.n(REG.get('voiture', {}).ct) : '') +
      '"><input id="gf-km" type="number" min="0" step="500" inputmode="numeric" placeholder="Km par an" value="' +
      (G.km || '') +
      '"><button type="button" id="gf-ok">OK</button></div>';
    el.innerHTML = h;
    $('gf-ok').onclick = () => {
      const o = Object.assign({}, REG.get('voiture', {}));
      if ($('gf-ct').value !== '') o.ct = B.n($('gf-ct').value);
      if ($('gf-km').value !== '') o.km = B.n($('gf-km').value);
      REG.set('voiture', o);
      Object.keys(MEMO).forEach((k) => {
        if (k.indexOf('voiture|') === 0) delete MEMO[k];
      });
      renderVoiture(CUR);
    };
  }
  WHY.voiture = () => ({
    t: 'Comment je calcule le coût de ta ' + B.PERSO.voiture,
    h: "<p>Assurance : ton prélèvement prévu. Essence : ton usage actuel, tes 90 derniers jours ramenés à un mois. Entretien : tout ce que tu as payé en entretien et réparations depuis que tu roules tous les jours (premier mois d'une suite sans trou d'au moins 30 € d'essence par mois), ramené au mois. Les pleins isolés d'avant ne comptent pas. Contrôle technique : ton montant, réparti sur 24 mois.</p><p class=\"note\">Pas compté : la valeur de la voiture qui baisse chaque année, et les amendes.</p>"
  });

  /* ================= 13. plan sur 12 mois avec événements ================= */
  function plages(L) {
    const runs = [];
    L.forEach((m) => {
      const r = runs[runs.length - 1];
      if (r && B.nextM(r[1]) === m) r[1] = m;
      else runs.push([m, m]);
    });
    const de = (x) => (/^[aeiouéh]/i.test(x) ? "d'" : 'de ') + x;
    return runs
      .map(([a, b]) =>
        a === b ? 'en ' + B.fml(a) : de(a.slice(0, 4) === b.slice(0, 4) ? B.MOISL[+a.slice(5, 7) - 1] : B.fml(a)) + ' à ' + B.fml(b)
      )
      .join(', ');
  }
  function obligMois(M, m) {
    return B.obligations(M, B.addDays(m + '-01', -1), B.mdate(m, B.dim(m))).filter((o) => o.type !== 'fixe');
  }
  function renderPlan12(M) {
    const el = card('avenir', 'p-12m', {wide: true, after: '#v-avenir > .card.wide'});
    const T = M.traj,
      k = Math.min(12, T.months.length),
      pf = M.profil;
    const O = T.months.slice(0, k).map((m) => obligMois(M, m)),
      cle = (o) => o.label + '|' + Math.round(o.montant);
    const K = O.map((L) => new Set(L.map(cle)));
    const envL = (M.D.enveloppes || []).find((e) => /^Loyer/.test(e.categorie || ''));
    let h =
      '<h2>Tes 12 prochains mois' +
      why('plan12') +
      '</h2><p class="note">Ce que tu touches, ce qui sort (charges, échéances, dettes et ' +
      B.eur0(M.proj.budVar) +
      " de vie courante si tu tiens tes enveloppes) et ton solde en fin de mois, sans aucune aide. Sous chaque mois, seulement ce qui change : ce qui revient n'est écrit que la première fois.</p>";
    if (envL && envL.debut && envL.debut <= T.months[k - 1])
      h +=
        '<p class="note">Hypothèse : ton propre logement en ' +
        B.fml(envL.debut) +
        ' avec ' +
        B.eur0(B.n(envL.budget)) +
        " de loyer seul (date pas fixée). Le coût complet d'un départ est dans le simulateur de déménagement (Mes objectifs).</p>";
    h += '<div class="m12"><div class="r hd"><span>Mois</span><span>Salaire</span><span>Sorties</span><span>Fin de mois</span></div>';
    for (let i = 0; i < k; i++) {
      const m = T.months[i],
        E = [];
      (pf.revenus || [])
        .filter((r) => String(r.du) === m && i > 0)
        .forEach((r) => E.push('nouveau salaire : ' + B.eur0(B.n(r.net)) + ' net (' + B.esc(r.statut || '') + ')'));
      O[i].forEach((o) => {
        const c = cle(o);
        if (i && K[i - 1].has(c)) return;
        let j = i;
        while (j + 1 < k && K[j + 1].has(c)) j++;
        E.push(
          B.esc(o.label) +
            ' ' +
            B.eur0(o.montant) +
            (j === i
              ? ''
              : j === k - 1
                ? ' <span class="mini">chaque mois</span>'
                : ' <span class="mini">chaque mois jusqu\'en ' + B.fml(T.months[j]) + '</span>')
        );
      });
      if (pf.contrat && String(pf.contrat.fin || '').slice(0, 7) === m)
        E.push('fin de ton contrat actuel (' + B.fj(String(pf.contrat.fin).slice(0, 10)) + ')');
      (M.D.actions || [])
        .filter((a) => !a.fait && String(a.echeance || '').slice(0, 7) === m && /€/.test(a.texte || ''))
        .slice(0, 2)
        .forEach((a) => E.push('à faire : ' + B.esc(a.texte)));
      h +=
        '<div class="r' +
        (T.A[i] < 0 ? ' bas' : '') +
        '"><span class="m">' +
        B.fm(m) +
        '</span><span>' +
        B.eur0(T.S[i]) +
        '</span><span>' +
        B.eur0(T.O[i] + (M.proj.rows[i] ? M.proj.rows[i].varA : M.proj.budVar)) +
        '</span><b class="' +
        (T.A[i] < 0 ? 'neg' : '') +
        '">' +
        B.eur0(T.A[i]) +
        '</b>' +
        (E.length ? '<div class="ev">' + E.map((x) => '<div>' + x + '</div>').join('') + '</div>' : '') +
        '</div>';
    }
    h += '</div>';
    const neg = [],
      lo = {v: Infinity};
    for (let i = 0; i < k; i++) {
      if (T.A[i] < 0) neg.push(T.months[i]);
      if (T.A[i] < lo.v) {
        lo.v = T.A[i];
        lo.m = T.months[i];
      }
    }
    h +=
      '<div class="msg ' +
      (neg.length ? 'warn' : '') +
      '" style="margin-top:10px">' +
      (neg.length
        ? 'Sous zéro ' +
          plages(neg) +
          ' (' +
          B.plural(neg.length, 'mois') +
          ') si rien ne change, pire : <b>' +
          B.eur0(lo.v) +
          '</b> en ' +
          B.fml(lo.m) +
          '. Il faut ' +
          B.eur0(-lo.v) +
          " de plus d'ici là : un revenu en plus ou moins de dépenses."
        : 'Aucun mois sous zéro sur les 12 prochains, si tu tiens tes enveloppes.') +
      '</div>';
    el.innerHTML = h;
  }
  WHY.plan12 = (M) => ({
    t: 'Comment je fais tes 12 prochains mois',
    h:
      '<p>Chaque mois : ton salaire prévu (ta fiche), moins tes prélèvements habituels, tes échéances et dettes datées, moins ta vie courante si tu tiens tes enveloppes (' +
      B.eur0(M.proj.budVar) +
      '). Le premier mois part de ce qu\'il te restera le jour de ta prochaine paye, enveloppes tenues, et ne compte ta vie courante que depuis ce jour-là.</p><p>Sous chaque mois, je n\'écris que ce qui apparaît ou change ; « chaque mois » veut dire que ça revient tous les mois suivants du tableau.</p><p class="note">« Sorties » = charges, échéances, dettes et vie courante. Même moteur que ta trajectoire 2034.</p>'
  });

  /* ================= 14. jumeau financier : scénarios en un geste ================= */
  function scenariosSimu(M) {
    const box = $('simu');
    if (!box || box.querySelector('#p-scen')) return;
    const dep0 = B.simDefaut(M).depart,
      P = [],
      apres = (k) => {
        let m = M.cur;
        while (k--) m = B.nextM(m);
        return m;
      };
    if (dep0 !== 'jamais') P.push({l: 'Ne pas déménager', s: {depart: 'jamais'}});
    // les prochains débuts de bail habituels : juin, septembre, janvier
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]
      .map(apres)
      .filter((x) => x !== dep0 && /-(01|06|09)$/.test(x))
      .slice(-2)
      .forEach((x) => P.push({l: 'Départ en ' + B.fml(x), s: {depart: x}}));
    P.push(
      {l: 'Embauche à 1 800 €', s: {embauche: 1800}},
      {l: 'Embauche à 2 400 €', s: {embauche: 2400}},
      {l: '+150 €/mois dès ' + B.fml(apres(3)), s: {extra: 150, extraDu: apres(3)}},
      {l: 'Vie courante à ' + B.eur0(M.plan.base.v), s: {vie: Math.round(M.plan.base.v / 5) * 5}}
    );
    const d = document.createElement('div');
    d.id = 'p-scen';
    d.innerHTML =
      '<p class="note" style="margin:8px 0 2px">Scénarios de vie en un geste (ils s\'ajoutent aux réglages) :</p><div class="chips">' +
      P.map((p, i) => '<button type="button" data-sc="' + i + '">' + B.esc(p.l) + '</button>').join('') +
      '</div>';
    const after = box.querySelector('p.note');
    if (after) after.after(d);
    else box.prepend(d);
    d.querySelectorAll('[data-sc]').forEach((b) =>
      b.addEventListener('click', () => {
        const p = P[+b.getAttribute('data-sc')];
        Object.keys(p.s).forEach((k) => {
          const el = $('s-' + k);
          if (!el) return;
          if (el.tagName === 'SELECT' && !Array.from(el.options).some((o) => o.value === String(p.s[k]))) return;
          el.value = p.s[k];
          el.dispatchEvent(new Event('input', {bubbles: true}));
        });
        b.classList.add('on');
        B.toast('Scénario appliqué : ' + p.l + '.');
      })
    );
  }

  /* ================= 15. ta fortune 2034 selon ton salaire d'embauche ================= */
  function renderFourchette2034(M) {
    const el = card('cap', 'p-2034', {wide: true, after: '#traj'});
    const R = memo(M, 'f2034', () =>
      [1800, 2000, 2400, 2800].map((x) => {
        const M2 = B.simuler(M, Object.assign(B.simDefaut(M), {embauche: x})),
          T2 = M2.traj;
        return {x, fin: T2.A[T2.A.length - 1], d10: T2.first(T2.A, 10000), lo: B.trajMin(T2, T2.months[0])};
      })
    );
    const mx =
      Math.max.apply(
        null,
        R.map((r) => Math.abs(r.fin))
      ) || 1;
    let h =
      '<h2>Ton compte fin 2034 selon ton salaire d\'embauche</h2><p class="note">Même moteur, mêmes hypothèses (enveloppes tenues, sans aide, ' +
      Math.round(M.traj.infl * 100) +
      " % de train de vie en plus à l'embauche) : seul le salaire change. C'est ton plus gros levier.</p>";
    const memeBas = R.every((r) => r.lo.v === R[0].lo.v && r.lo.m === R[0].lo.m);
    if (memeBas)
      h +=
        '<p class="note">Avant l\'embauche, rien ne change : ton point le plus bas reste ' +
        B.eur0(R[0].lo.v) +
        ' en ' +
        B.fml(R[0].lo.m) +
        ' quel que soit le salaire.</p>';
    R.forEach((r) => {
      h +=
        '<div class="mbar"><span>' +
        B.eur0(r.x) +
        ' net</span><div class="bar"><i style="width:' +
        Math.max(0, (r.fin / mx) * 100).toFixed(1) +
        '%;background:' +
        (r.x >= 2400 ? 'var(--g)' : r.x <= 1800 ? 'var(--warn)' : 'var(--c1)') +
        '"></i></div><b>' +
        B.eur0(r.fin) +
        '</b></div><p class="note" style="margin:-4px 0 6px">10 000 € atteints : ' +
        (r.d10 ? B.fml(r.d10) : 'pas avant 2035') +
        (memeBas ? '' : ' · plus bas : ' + B.eur0(r.lo.v) + ' (' + B.fml(r.lo.m) + ')') +
        '</p>';
    });
    const a = R.find((r) => r.x === 2000),
      b2 = R.find((r) => r.x === 2400);
    if (a && b2)
      h +=
        '<div class="msg">Négocier 2 400 € au lieu de 2 000 € à l\'embauche = <b>' +
        B.eur0(b2.fin - a.fin) +
        ' de plus</b> fin 2034. Ton dossier de négociation se construit dans « Conseiller ».</div>';
    el.innerHTML = h;
  }

  /* ================= 16. simulateur de déménagement ================= */
  const DEM_DEF = {loyer: 400, elec: 40, internet: 20, eau: 15, assur: 8, courses: 60, transport: 0, install: 600, mobili: false};
  function renderDem(M) {
    const el = card('cap', 'p-dem', {wide: true, after: '#simu'});
    const env = (M.D.enveloppes || []).find((e) => /^Loyer/.test(e.categorie || '')),
      u = Object.assign({}, DEM_DEF, env ? {loyer: B.n(env.budget)} : {}, REG.get('demenagement', {}));
    const dep = u.depart || (env && env.debut) || M.traj.months[Math.min(6, M.traj.months.length - 1)];
    const champ = (k, lab, sub) =>
      '<div class="f"><label for="dm-' +
      k +
      '">' +
      lab +
      '</label><input id="dm-' +
      k +
      '" type="number" min="0" step="1" inputmode="decimal" value="' +
      B.n(u[k]) +
      '"><small>' +
      sub +
      '</small></div>';
    let h =
      '<h2>Simulateur de déménagement' +
      why('dem') +
      '</h2><p class="note">Le vrai coût de ton départ, avant de signer. Tes parts à deux, par mois ; les montants pré-remplis sont des estimations : remplace-les par tes vrais devis. Enregistré dans ton dépôt privé.</p><div class="dmg">';
    h +=
      '<div class="f full"><label for="dm-depart">Départ</label><select id="dm-depart">' +
      moisSuivants(M, 60, B.nextM(M.cur))
        .map((m) => '<option value="' + m + '"' + (m === dep ? ' selected' : '') + '>' + B.fml(m) + '</option>')
        .join('') +
      '</select></div>';
    h +=
      champ('loyer', 'Loyer', 'ta part') +
      champ('elec', 'Électricité', 'EDF, clim comprise') +
      champ('internet', 'Box internet', 'ta part') +
      champ('eau', 'Eau', 'ta part') +
      champ('assur', 'Assurance habitation', 'obligatoire') +
      champ('courses', 'Courses en plus', "ce que tu ne paies pas aujourd'hui") +
      champ('install', 'Installation', 'une fois : meubles, électroménager');
    h +=
      '</div><label class="chk" style="border:0"><input type="checkbox" id="dm-mobili"' +
      (u.mobili ? ' checked' : '') +
      '><span>Aide Mobili-Jeune (jusqu\'à 100 €/mois, si ton bail y donne droit : à vérifier avec Action Logement)</span></label><div id="dm-out" style="margin-top:10px"></div><button type="button" class="ghost" id="dm-tot" style="margin-top:8px">Quand partir sans passer sous zéro ?</button><div id="dm-tot-out"></div>';
    el.innerHTML = h;
    const lire = () => {
      const o = {depart: $('dm-depart').value, mobili: $('dm-mobili').checked};
      ['loyer', 'elec', 'internet', 'eau', 'assur', 'courses', 'install'].forEach((k) => {
        o[k] = B.n($('dm-' + k).value);
      });
      return o;
    };
    const mensuel = (o) =>
      Math.max(0, o.loyer + o.elec + o.internet + o.eau + o.assur + o.courses - (o.mobili ? Math.min(100, Math.max(0, o.loyer - 10)) : 0));
    const sim = (o, depart, extra) =>
      B.simuler(
        M,
        Object.assign(
          B.simDefaut(M),
          {depart, loyer: mensuel(o), achat: o.install, achatM: depart},
          extra ? {extra, extraDu: B.nextM(M.cur)} : {}
        )
      ).traj;
    const T0 = () => memo(M, 'dem0', () => B.simuler(M, Object.assign(B.simDefaut(M), {depart: 'jamais'})).traj);
    const avant2030 = (T) => T.months.filter((x, i) => T.A[i] < 0 && x <= '2029-12').length;
    const tient = (T, m) => T.months.every((x, i) => x < m || T.A[i] >= 0);
    let t = 0;
    const go = () => {
      const o = lire(),
        mm = mensuel(o),
        T2 = sim(o, o.depart),
        Z = T0(),
        lo = B.trajMin(T2, T2.months[0]),
        lo0 = B.trajMin(Z, Z.months[0]);
      const n2 = avant2030(T2),
        n0 = avant2030(Z),
        fin2 = T2.A[T2.A.length - 1],
        fin0 = Z.A[Z.A.length - 1];
      let msg = n2
        ? 'Avec ce départ, ton compte est sous zéro ' +
          B.plural(n2, 'mois') +
          ' avant 2030, contre ' +
          n0 +
          ' si tu ne déménages pas (pire : ' +
          B.eur0(lo.v) +
          ' en ' +
          B.fml(lo.m) +
          ').'
        : 'Avec ce départ, ton compte ne passe jamais sous zéro avant 2030.';
      msg += " Fin 2034, partir t'aura coûté " + B.eur0(fin0 - fin2) + '.';
      if (env && env.debut)
        msg +=
          ' Attention : le reste de ta page ne compte que ' +
          B.eur0(B.n(env.budget)) +
          ' de loyer dès ' +
          B.fml(env.debut) +
          ' ; avec tes montants, partir coûte ' +
          B.eur0(mm) +
          ' par mois, ' +
          B.eur0(mm - B.n(env.budget)) +
          ' de plus.';
      msg += ' Vie courante inchangée : à deux, chacun paie sa part.';
      $('dm-out').innerHTML =
        '<div class="kpis"><div class="kpi"><span>Coût par mois</span><div class="num">' +
        B.eur0(mm) +
        '</div><small>' +
        Math.round((mm / Math.max(M.salaireMois(o.depart), 1)) * 100) +
        ' % de ton salaire ' +
        B.deM(o.depart) +
        '</small></div><div class="kpi"><span>Installation</span><div class="num">' +
        B.eur0(o.install) +
        '</div><small>en ' +
        B.fml(o.depart) +
        '</small></div><div class="kpi"><span>Point le plus bas</span><div class="num ' +
        (lo.v < 0 ? 'neg' : '') +
        '">' +
        B.eur0(lo.v) +
        '</div><small>' +
        B.fml(lo.m) +
        ' · sans départ : ' +
        B.eur0(lo0.v) +
        '</small></div><div class="kpi"><span>Fin 2034</span><div class="num">' +
        B.eur0(fin2) +
        '</div><small>sans départ : ' +
        B.eur0(fin0) +
        '</small></div></div><div class="msg ' +
        (n2 > n0 ? 'warn' : '') +
        '">' +
        msg +
        '</div>';
      $('dm-tot-out').innerHTML = '';
    };
    const save = () => {
      REG.set('demenagement', lire());
    };
    el.querySelectorAll('input,select').forEach((x) =>
      x.addEventListener(x.type === 'checkbox' || x.tagName === 'SELECT' ? 'change' : 'input', () => {
        clearTimeout(t);
        t = setTimeout(() => {
          go();
          save();
        }, 350);
      })
    );
    $('dm-tot').onclick = () => {
      const o = lire(),
        L = moisSuivants(M, 60, B.nextM(M.cur));
      let bon = null;
      for (const m of L)
        if (tient(sim(o, m), m)) {
          bon = m;
          break;
        }
      const T1 = sim(o, o.depart),
        i0 = T1.months.indexOf(o.depart),
        creux = Math.min.apply(null, T1.A.slice(Math.max(0, i0)));
      let x = 0;
      if (creux < 0) {
        let a = 0,
          b = 2000;
        if (!tient(sim(o, o.depart, b), o.depart)) x = null;
        else {
          for (let i = 0; i < 10; i++) {
            const c = (a + b) / 2;
            if (tient(sim(o, o.depart, c), o.depart)) b = c;
            else a = c;
          }
          x = Math.ceil(b / 5) * 5;
        }
      }
      let r = bon
        ? "Départ le plus tôt sans jamais passer sous zéro ensuite (jusqu'en 2034, sans aide, vie courante identique) : <b>" +
          B.fml(bon) +
          '</b>.'
        : "Aucun départ d'ici " + B.fml(L[L.length - 1]) + ' ne tient sans passer sous zéro ensuite, à vie courante égale.';
      if (creux >= 0) r += ' Ton départ en ' + B.fml(o.depart) + ' tient : ton compte ne passe plus sous zéro à partir de là.';
      else
        r +=
          ' Pour partir en ' +
          B.fml(o.depart) +
          ' sans passer sous zéro ensuite, il te faudrait ' +
          (x
            ? '<b>' + B.eur0(x) + ' de plus par mois dès ' + B.fml(B.nextM(M.cur)) + '</b> (revenu en plus ou dépenses en moins), ou '
            : '') +
          '<b>' +
          B.eur0(Math.ceil(-creux / 10) * 10) +
          ' de plus sur ton compte</b> le jour du départ.';
      $('dm-tot-out').innerHTML = '<p style="margin:8px 0 0">' + r + '</p>';
    };
    go();
  }
  WHY.dem = () => ({
    t: 'Comment je simule ton déménagement',
    h: "<p>J'additionne tes parts mensuelles (loyer, électricité, internet, eau, assurance, courses en plus), moins Mobili-Jeune si tu la coches (le loyer restant à ta charge ne descend jamais sous 10 €). Je les ajoute à tes charges à partir du mois de départ, avec l'installation payée ce mois-là, puis je refais toute ta trajectoire avec le même moteur.</p><p>« Sans départ » = la même trajectoire si tu ne déménages pas jusqu'en 2035. « Quand partir » cherche, mois par mois sur 5 ans, le premier départ après lequel ton compte ne passe plus jamais sous zéro ; puis, pour le mois que tu as choisi, ce qu'il te manque : soit un revenu en plus chaque mois dès maintenant (calculé à 5 € près), soit une somme d'un coup sur ton compte le jour du départ (ton pire creux ensuite, arrondi à 10 €).</p><p class=\"note\">Les montants pré-remplis sont des ordres de grandeur, pas des devis : remplace-les dès que tu as les vrais.</p>"
  });

  /* ================= 16. ta trajectoire en vrai : inflation, impôt, intérêts ================= */
  // Chiffres officiels relevés le 21/12/2026 (sources dans le « ? » de chaque carte)
  const ECO = {
    infl: {2026: 0.025, 2027: 0.029, 2028: 0.021, 2029: 0.018},
    inflDef: 0.02, // Banque de France, projections du 18/12/2026 ; ensuite objectif BCE
    sal: {2027: 0.031, 2028: 0.027, 2029: 0.024},
    salDef: 0.024, // salaire moyen par tête, privé, même publication
    lep: 0.025,
    lepPlaf: 10000,
    livretA: 0.017, // taux au 1er août 2026
    bareme: [
      [11855, 0],
      [30230, 0.11],
      [86438, 0.3],
      [185919, 0.41],
      [Infinity, 0.45]
    ],
    decote: 915,
    decoteTaux: 0.4525, // barème 2027 (revenus 2026), texte adopté par 49.3
    dom: 0.3,
    domPlaf: 2450,
    apprentiExo: 21622, // Guadeloupe : art. 197 I 3 CGI ; exonération apprenti revenus 2025
    netBrut: 0.78,
    cad: 1.5453 // net ≈ 78 % du brut ; 1 € = 1,5453 $ CA (BdF, 18/12/2026)
  };
  const SRC = {
    bdf: [
      'Banque de France, projections du 18/12/2026',
      'https://www.banque-france.fr/fr/actualites/projections-macroeconomiques-decembre-2026'
    ],
    livrets: [
      'Taux des livrets au 1er août 2026',
      'https://www.toutsurmesfinances.com/actualites/a/le-taux-officiel-du-lep-au-1er-aout-2026-fixe-a-250-contre-170-pour-le-livret-a'
    ],
    bareme: [
      "Barème de l'impôt 2027 (revenus 2026)",
      'https://www.toutsurmesfinances.com/actualites/a/bareme-de-l-impot-2027-sur-les-revenus-2026-finalement-releve-de-22-les-nouvelles-tranches'
    ],
    dom: ["Réduction d'impôt de 30 % en Guadeloupe", 'https://calcunet.fr/articles/abattement-fiscal-dom-30-40-pourcent-2026/'],
    apprenti: ["Salaire d'apprenti exonéré (service-public.fr)", 'https://www.service-public.gouv.fr/particuliers/vosdroits/F11249'],
    insee: ['Insee : prix en Guadeloupe +15,8 %, alimentation +42 % (2022)', 'https://www.insee.fr/fr/statistiques/7648939'],
    loyers: [
      'Baromètre des loyers 123 Loger, décembre 2026',
      'https://www.123loger.com/blog/barometre-des-loyers-123-loger-decembre-2026/'
    ],
    dev: [
      'Salaires développeur junior 2026 (JobRise, estimations)',
      'https://jobrise.io/fr/blog/salaire-developpeur-junior-debutant-2026/'
    ],
    mtlSal: [
      'Guichet-Emplois : programmeurs, région de Montréal',
      'https://www.guichetemplois.gc.ca/rapportmarche/salaire-profession/22531/22446'
    ],
    mtlNet: ['Salaire net au Québec 2026 (60 000 $)', 'https://2727coworking.com/articles/fr/salaire-net-quebec-2026-deductions-impots'],
    mtlLoyer: [
      "Loyer d'un 3 1/2 à Montréal, janvier 2026",
      'https://www.narcity.com/fr/montreal/salaire-appartement-312-montreal-janvier-2026'
    ],
    stm: ['Passe mensuel STM, juillet 2026', 'https://www.narcity.com/fr/montreal/augmentation-stm-artm-tarifs-2026'],
    navigo: ['Passe Navigo 2026 : 90,80 €', 'https://www.iledefrance-mobilites.fr/actualites/passe-navigo-augmentation-pourquoi'],
    pvt: ['PVT Canada 2027 : 5 801 places, 372,75 $ CA', 'https://pvtistes.net/pvt-canada-2027/'],
    change: [
      'Taux de change BdF du 18/12/2026',
      'https://www.banque-france.fr/fr/statistiques/taux-et-cours/taux-de-change-parites-quotidiennes-2026-12-18'
    ]
  };
  const pc = (x) => (Math.round(x * 1000) < 0 ? '−' : '') + String(Math.abs(Math.round(x * 1000)) / 10).replace('.', ',') + ' %';
  const deMois = (m) => (/^[aeiou]/.test(B.fml(m)) ? "d'" : 'de ') + B.fml(m);
  const sources = (L) => B.sources(L.map((k) => SRC[k]));
  // impôt annuel d'une personne seule (1 part) sur un salaire net annuel avant impôt
  function impotAn(netAn, dom) {
    const R = Math.max(0, netAn - Math.min(Math.max(netAn * 0.1, 509), 14426));
    let i = 0,
      lo = 0;
    ECO.bareme.forEach(([hi, t]) => {
      if (R > lo) i += (Math.min(R, hi) - lo) * t;
      lo = hi;
    });
    const lim = ECO.decote / ECO.decoteTaux;
    if (i < lim) i = Math.max(0, i - (ECO.decote - ECO.decoteTaux * i));
    if (dom) i -= Math.min(i * ECO.dom, ECO.domPlaf);
    return Math.max(0, Math.round(i));
  }
  // « net » veut dire la même chose partout : ce qui arrive sur ton compte, impôt à la source déjà retiré (une part, sans enfant compté)
  function netAvant(net) {
    let n = net;
    for (let i = 0; i < 40; i++) n = net + impotAn(n * 12, true) / 12;
    return n;
  }
  function brutAn(net) {
    return Math.round((netAvant(net) * 12) / ECO.netBrut / 100) * 100;
  }
  function netVerse(brut) {
    const n = brut * ECO.netBrut;
    return (n - impotAn(n, true)) / 12;
  }
  function trajVraie(M) {
    return memo(M, 'vraie', () => {
      const T = M.traj,
        N = T.months.length,
        P = [],
        G = [],
        X = [];
      let p = 1,
        g = 1;
      for (let i = 0; i < N; i++) {
        const m = T.months[i],
          y = +m.slice(0, 4);
        if (i) {
          p *= Math.pow(1 + (ECO.infl[y] != null ? ECO.infl[y] : ECO.inflDef), 1 / 12);
          if (m > T.hireM) g *= Math.pow(1 + (ECO.sal[y] != null ? ECO.sal[y] : ECO.salDef), 1 / 12);
        }
        P.push(p);
        G.push(g);
        X.push(i ? T.S[i] - (T.A[i] - T.A[i - 1]) : 0);
      }
      const R = [T.A[0]],
        L = [T.A[0]];
      let a = T.A[0],
        b = T.A[0],
        int = 0;
      for (let i = 1; i < N; i++) {
        a = a + T.S[i] * G[i] - X[i] * P[i];
        const pos = Math.max(0, b),
          it = (Math.min(pos, ECO.lepPlaf) * ECO.lep + Math.max(0, pos - ECO.lepPlaf) * ECO.livretA) / 12;
        int += it;
        b = b + T.S[i] * G[i] - X[i] * P[i] + it;
        R.push(B.r2(a));
        L.push(B.r2(b));
      }
      // « net » veut dire versé sur ton compte, impôt déjà retiré : le net d'avant impôt est celui qui laisse exactement cette somme
      const fin = N - 1,
        hire = (M.profil.revenus || []).find((r) => B.n(r.net) >= 1500),
        verse = hire ? B.n(hire.net) : 2000;
      let avant = verse;
      for (let i = 0; i < 40; i++) avant = verse + impotAn(avant * 12, true) / 12;
      avant = B.r2(avant);
      return {
        T,
        P,
        G,
        R,
        L,
        int,
        fin,
        base: T.A[fin],
        reel: T.A[fin] / P[fin],
        R2: R[fin],
        R2r: R[fin] / P[fin],
        L2: L[fin],
        L2r: L[fin] / P[fin],
        loR: Math.min.apply(null, R),
        avant,
        netHire: hire ? B.n(hire.net) : 2000,
        impot: impotAn(avant * 12, true) / 12,
        impotMet: impotAn(avant * 12, false) / 12
      };
    });
  }
  function renderVraie(M) {
    const el = card('cap', 'p-vrai', {wide: true, after: '#p-2034'});
    const V = trajVraie(M),
      T = V.T;
    let h =
      '<h2>Ta trajectoire en vrai : inflation, impôt, intérêts' +
      why('vraie') +
      "</h2><p class=\"note\">Ta trajectoire garde les prix et ton salaire d'embauche figés. Ici je mets les vrais chiffres : l'inflation prévue par la Banque de France, les hausses de salaire du privé, l'impôt, et ce que rapporteraient les livrets d'épargne réglementés (garantis par l'État) aux taux d'aujourd'hui.</p>";
    h +=
      '<div class="kpis"><div class="kpi"><span>Fin 2034, prix figés</span><div class="num">' +
      B.eur0(V.base) +
      "</div><small>ta trajectoire actuelle · en euros d'aujourd'hui : " +
      B.eur0(V.reel) +
      '</small></div>';
    h +=
      '<div class="kpi"><span>Avec l\'inflation</span><div class="num">' +
      B.eur0(V.R2) +
      "</div><small>dépenses + inflation, salaire + 2,4 %/an après l'embauche · en euros d'aujourd'hui : " +
      B.eur0(V.R2r) +
      '</small></div>';
    h +=
      '<div class="kpi"><span>Et un livret</span><div class="num">' +
      B.eur0(V.L2) +
      '</div><small>+' +
      B.eur0(V.int) +
      " d'intérêts (LEP " +
      pc(ECO.lep) +
      " jusqu'à 10 000 €, puis Livret A " +
      pc(ECO.livretA) +
      ") · en euros d'aujourd'hui : " +
      B.eur0(V.L2r) +
      '</small></div>';
    h +=
      '<div class="kpi"><span>Impôt à l\'embauche</span><div class="num">' +
      B.eur0(V.impot) +
      '/mois</div><small>environ, sur ' +
      B.eur0(V.avant) +
      ' net avant impôt, en Guadeloupe (' +
      B.eur0(V.impotMet) +
      ' en métropole)</small></div></div>';
    h +=
      '<div class="chart" id="vraichart"></div><div class="legend"><span><i class="ln" style="background:var(--mut)"></i>Prix figés</span><span><i class="ln" style="background:var(--warn)"></i>Avec l\'inflation</span><span><i class="ln" style="background:var(--g)"></i>Avec l\'inflation et un livret</span></div>';
    const loB = B.trajMin(T, T.months[0]).v,
      hyp = V.avant - V.netHire;
    let msg =
      V.R2 < V.base
        ? "L'inflation te coûte " +
          B.eur0(V.base - V.R2) +
          " d'ici fin 2034, même avec des hausses de salaire comme la moyenne du privé : sans augmentation, tu perds environ 2 % de pouvoir d'achat par an, alors demande une revalorisation chaque année."
        : "Avec des hausses de salaire comme la moyenne du privé, tu gardes ton pouvoir d'achat.";
    if (V.loR < loB - 50)
      msg +=
        " Avant l'embauche, les prix montent plus vite que tes salaires d'apprenti prévus : ton point le plus bas descend à <b>" +
        B.eur0(V.loR) +
        '</b> au lieu de ' +
        B.eur0(loB) +
        '.';
    if (Math.abs(hyp - V.impot) >= 15)
      msg +=
        ' Ta fiche compte ' +
        B.eur0(hyp) +
        " d'impôt par mois après l'embauche (" +
        B.eur0(V.avant) +
        ' avant, ' +
        B.eur0(V.netHire) +
        ' après) : avec le barème 2027 et la réduction de 30 % de la Guadeloupe, ce serait plutôt ' +
        B.eur0(V.impot) +
        ". Pendant ton apprentissage : 0 €, ton salaire est exonéré jusqu'au SMIC annuel.";
    h += '<div class="msg ' + (V.R2 < V.base ? 'warn' : '') + '" style="margin-top:10px">' + msg + '</div>';
    h +=
      "<p class=\"note\">Le LEP est réservé aux revenus modestes : avec un salaire d'apprenti exonéré tu y as droit si tu fais ta propre déclaration d'impôt (pas rattaché à tes parents). Ce n'est pas un conseil de placement : juste ce que donnent les livrets réglementés aux taux du " +
      'jour.</p>';
    h += sources(['bdf', 'livrets', 'bareme', 'dom', 'apprenti']);
    el.innerHTML = h;
    const ms = T.months,
      idx = [];
    for (let i = 0; i < ms.length; i += 3) idx.push(i);
    if (idx[idx.length - 1] !== ms.length - 1) idx.push(ms.length - 1);
    B.lineChart(
      $('vraichart'),
      idx.map((i) => (ms[i].slice(5) === '01' ? ms[i].slice(0, 4) : B.fm(ms[i]))),
      [
        {name: 'Prix figés', color: 'var(--mut)', v: idx.map((i) => T.A[i])},
        {name: "Avec l'inflation", color: 'var(--warn)', v: idx.map((i) => V.R[i])},
        {name: "Avec l'inflation et un livret", color: 'var(--g)', v: idx.map((i) => V.L[i])}
      ],
      {titles: idx.map((i) => B.fml(ms[i])), zero: true, h: 220, label: 'trajectoire avec inflation'}
    );
  }
  WHY.vraie = () => ({
    t: 'Comment je calcule ta trajectoire en vrai',
    h: "<p>Je reprends ta trajectoire mois par mois (même moteur) et je sépare ce qui rentre (ton salaire) de ce qui sort (charges, dettes, vie courante). Puis :</p><p><b>Inflation</b> : tes dépenses montent comme les prix prévus par la Banque de France (2,5 % en 2026, 2,9 % en 2027, 2,1 % en 2028, 1,8 % en 2029), puis 2 % par an (l'objectif de la BCE, une hypothèse). « En euros d'aujourd'hui » divise par cette hausse des prix.</p><p><b>Salaire</b> : pendant l'apprentissage, tes salaires prévus restent ceux de ta fiche (liés au SMIC) ; après l'embauche, +2,4 % par an (hausse moyenne des salaires du privé prévue pour 2029).</p><p><b>Livret</b> : intérêts chaque mois sur ton solde positif, 2,5 % jusqu'à 10 000 € (LEP) puis 1,7 % (Livret A), aux taux du 1er août 2026 (ils changent deux fois par an).</p><p><b>Impôt</b> : barème 2027 (tranches 0 / 11 / 30 / 41 / 45 %), abattement de 10 %, décote (915 €), puis réduction de 30 % pour les résidents de Guadeloupe (plafond 2 450 €), personne seule. Ton salaire d'apprenti est exonéré jusqu'au SMIC annuel (21 622 € pour 2025).</p><p class=\"note\">Pas compté : les primes, l'intéressement, une augmentation au mérite, les hausses de loyer.</p>"
  });

  /* ================= 17. après ton master : Guadeloupe, métropole ou Canada ? ================= */
  const LIEUX = [
    {
      id: 'gp',
      get nom() {
        return 'Guadeloupe' + (B.PERSO.employeur ? ' (' + B.PERSO.employeur + ')' : '');
      },
      brut: null,
      loyer1: null,
      loyer2: null,
      vieK: 1,
      transport: 'voiture',
      billets: 0,
      dom: true,
      src: ['insee']
    },
    {
      id: 'paris',
      nom: 'Paris',
      brut: [40000, 48000],
      loyer1: 1166,
      loyer2: 1765,
      vieK: 1 / 1.158,
      transport: 45.4,
      billets: 100,
      src: ['dev', 'loyers', 'navigo', 'insee']
    },
    {
      id: 'lyon',
      nom: 'Lyon',
      brut: [35000, 42000],
      loyer1: 732,
      loyer2: 974,
      vieK: 1 / 1.158,
      transport: 45.4,
      billets: 100,
      src: ['dev', 'loyers', 'insee']
    },
    {
      id: 'toulouse',
      nom: 'Toulouse',
      brut: [35000, 42000],
      loyer1: 599,
      loyer2: 769,
      vieK: 1 / 1.158,
      transport: 45.4,
      billets: 100,
      src: ['dev', 'loyers', 'insee']
    },
    {
      id: 'mtl',
      nom: 'Montréal (PVT)',
      brutCad: 60000,
      netCad: 41485,
      loyerCad: 1603,
      vieK: 1,
      transportCad: 110,
      billets: 120,
      pvtCad: 372.75,
      src: ['mtlSal', 'mtlNet', 'mtlLoyer', 'stm', 'pvt', 'change']
    }
  ];
  function lieuxCalc(M, deux) {
    return memo(M, 'lieux' + (deux ? 2 : 1), () => {
      const V = trajVraie(M),
        T = M.traj,
        iH = Math.max(0, T.months.indexOf(T.hireM)),
        A0 = iH > 0 ? T.A[iH - 1] : T.A[0],
        mois = T.months.length - iH,
        k = 1 + T.infl;
      const E = M.D.enveloppes || [],
        bud = (re) =>
          B.sum(
            E.filter((e) => re.test(e.categorie || '')),
            (e) => B.n(e.budget)
          );
      // mêmes postes que ta trajectoire après l'embauche : vie courante sans la voiture, voiture (assurance + essence + entretien), charges qui te suivent partout
      const voitVar = bud(/^(Essence|Entretien voiture)$/),
        vieNc = (M.proj.budVar - voitVar) * k,
        voiture = bud(/^Assurance auto/) + voitVar * k;
      const envL = E.find((e) => /^Loyer/.test(e.categorie || '')),
        loyerGp = envL ? B.n(envL.budget) : 400;
      // charges qui te suivent partout (abonnements, téléphone, banque…) : ce que ta trajectoire retire chaque mois en plus, mesuré sur son dernier mois
      const l = T.months.length - 1,
        autres = Math.max(0, T.S[l] - (T.A[l] - T.A[l - 1]) - loyerGp - vieNc - voiture);
      return LIEUX.map((L) => {
        let net, loyer, transport, install, note;
        if (L.id === 'gp') {
          net = V.netHire;
          loyer = loyerGp;
          transport = voiture;
          install = 0;
          note = 'ta part de loyer, ta ' + B.PERSO.voiture + ' (' + B.eur0(voiture) + '/mois)';
        } else if (L.id === 'mtl') {
          net = L.netCad / 12 / ECO.cad;
          loyer = L.loyerCad / ECO.cad / (deux ? 2 : 1);
          transport = L.transportCad / ECO.cad;
          install = L.pvtCad / ECO.cad + 700 + 600 + loyer;
          note = B.eur0(L.brutCad).replace('€', '$ CA') + ' brut par an, PVT de 2 ans au plus';
        } else {
          const b = (L.brut[0] + L.brut[1]) / 2,
            avant = (b * ECO.netBrut) / 12;
          net = avant - impotAn(avant * 12, false) / 12;
          loyer = deux ? L.loyer2 / 2 : L.loyer1;
          transport = L.transport;
          install = 600 + 600 + loyer;
          note = 'brut ' + B.eur0(L.brut[0]) + ' à ' + B.eur0(L.brut[1]) + ' par an, sans voiture';
        }
        const vie = vieNc * L.vieK,
          reste = net - loyer - vie - transport - L.billets - autres;
        return {
          id: L.id,
          nom: L.nom,
          net,
          loyer,
          vie,
          transport,
          billets: L.billets,
          autres,
          reste,
          install,
          fin: A0 - install + reste * mois,
          note
        };
      });
    });
  }
  function renderLieux(M) {
    const el = card('avenir', 'p-lieux', {wide: true, after: '#p-12m'});
    const deux = REG.get('lieux', {}).deux !== false,
      R = lieuxCalc(M, deux),
      T = M.traj;
    let h =
      '<h2>Après ton master : rester en Guadeloupe ou partir un jour ?' +
      why('lieux') +
      '</h2><p class="note">Ton master se fait en Guadeloupe : tu ne pars pas pour lui. Cette carte regarde seulement l\'après, à partir ' +
      deMois(T.hireM) +
      " (ton embauche prévue), si un jour une offre ailleurs se présentait : ce qui te resterait chaque mois selon l'endroit, avec des chiffres publiés. Même vie courante qu'ici hors voiture (" +
      B.eur0(R[0].vie) +
      " après l'embauche), 16 % moins chère en métropole (Insee) ; billets pour rentrer voir ta famille compris ; partout, tes charges qui te suivent (Claude Max, téléphone, Apple, banque : " +
      B.eur0(R[0].autres) +
      ' par mois).</p>';
    h +=
      '<label class="chk" style="border:0"><input type="checkbox" id="li-deux"' +
      (deux ? ' checked' : '') +
      "><span>En couple : loyer d'un 2 pièces partagé à deux (sinon un studio seul)</span></label>";
    const best = R.reduce((a, b) => (b.fin > a.fin ? b : a));
    h += '<div class="lieux">';
    R.forEach((r) => {
      h +=
        '<div class="li' +
        (r === best ? ' best' : '') +
        '"><div class="hd"><b>' +
        B.esc(r.nom) +
        '</b><span class="' +
        (r.reste < 0 ? 'neg' : '') +
        '"><b>' +
        B.eur0(r.reste) +
        '</b> par mois</span></div><div class="mini">' +
        B.esc(r.note) +
        '</div><div class="dt"><span>Net après impôt <b>' +
        B.eur0(r.net) +
        '</b></span><span>Loyer <b>' +
        B.eur0(r.loyer) +
        '</b></span><span>Vie, transport, billets <b>' +
        B.eur0(r.vie + r.transport + r.billets) +
        '</b></span><span>Charges fixes <b>' +
        B.eur0(r.autres) +
        '</b></span><span>Compte fin 2034 <b>' +
        B.eur0(r.fin) +
        '</b></span></div></div>';
    });
    h += '</div>';
    const gp = R.find((r) => r.id === 'gp'),
      autres = R.filter((r) => r.id !== 'gp').sort((a, b) => b.reste - a.reste);
    h +=
      '<div class="msg" style="margin-top:10px">' +
      (best.id === 'gp'
        ? "Rester en Guadeloupe te laisse le plus d'argent chaque mois (" +
          B.eur0(gp.reste) +
          '), grâce à ton loyer partagé. Le meilleur ailleurs : ' +
          B.esc(autres[0].nom) +
          ', ' +
          B.eur0(autres[0].reste) +
          ' par mois.'
        : B.esc(best.nom) +
          ' te laisserait le plus : ' +
          B.eur0(best.reste) +
          ' par mois contre ' +
          B.eur0(gp.reste) +
          ' en Guadeloupe, soit ' +
          B.eur0(best.fin - gp.fin) +
          ' de plus fin 2034, installation déduite.') +
      ' Ce qui pèse le plus : le salaire négocié et le loyer. Un salaire guadeloupéen plus haut que 2 000 € change tout le tableau : règle-le dans le simulateur.</div>';
    h +=
      '<p class="note">Montréal : le PVT dure 2 ans au maximum (5 801 places pour les Français en 2027, tirées au sort, 372,75 $ CA) ; pour rester ensuite il faut une résidence permanente, pas garantie. Salaires en métropole : estimations de marché pour un master universitaire, pas une grille officielle. Taux : 1 € = ' +
      String(ECO.cad).replace('.', ',') +
      ' $ CA.</p>';
    h += sources(['dev', 'loyers', 'insee', 'navigo', 'mtlSal', 'mtlNet', 'mtlLoyer', 'stm', 'pvt', 'change']);
    el.innerHTML = h;
    $('li-deux').addEventListener('change', () => {
      REG.set('lieux', {deux: $('li-deux').checked});
      renderLieux(CUR);
    });
  }
  WHY.lieux = (M) => ({
    t: 'Comment je compare les endroits',
    h:
      "<p>Pour chaque endroit : salaire net après impôt, moins loyer, vie courante (sans la voiture), transport, tes charges fixes qui te suivent partout et billets d'avion pour rentrer (estimation : environ 2 allers-retours par an), à partir de ton embauche prévue. Le compte fin 2034 part de ce que ta trajectoire prévoit la veille de l'embauche, moins l'installation (billet, caution ou premier loyer, meubles, et le PVT pour le Canada), plus ce reste chaque mois jusqu'à fin 2034.</p><p><b>Guadeloupe</b> : ton hypothèse de salaire (net avant impôt de ta fiche), impôt avec la réduction de 30 %, ta part de loyer, le coût réel de ta " +
      B.PERSO.voiture +
      ". <b>Métropole</b> : salaire brut au milieu de la fourchette, net ≈ 78 % du brut, barème 2027 ; loyers moyens de décembre 2026 ; transports : la moitié du prix du Navigo (ton employeur doit payer l'autre moitié), moins cher hors de Paris ; vie courante −16 % (les prix sont 15,8 % plus hauts en Guadeloupe d'après l'Insee). <b>Montréal</b> : 60 000 $ par an (le bas de la fourchette officielle est 30 $ de l'heure), net après impôts du Québec et du Canada 41 485 $, loyer moyen d'un 3 1/2, passe STM, même vie courante qu'ici (pas de comparaison officielle fiable).</p><p class=\"note\">Pas compté : les hausses de salaire, l'inflation, la valeur d'être près de ta famille.</p>"
  });

  /* ================= LOT 3 : l'argent à aller chercher ================= */
  SRC.arcep = [
    "Arcep : résilier pendant l'engagement",
    'https://www.arcep.fr/mes-demarches-et-services/consommateurs/fiches-pratiques/quelles-sont-les-conditions-et-consequences-de-la-resiliation-du-contrat-par-le-consommateur.html'
  ];
  SRC.d6222 = ['Code du travail, art. D6222-26', 'https://code.travail.gouv.fr/code-du-travail/d6222-26'];
  SRC.syntec = ['Grille Syntec (avenant du 26/06/2024, étendu le 08/11/2024)', 'https://payfit.com/fr/ccn/syntec/grille-salaire/'];
  SRC.particip = ['Participation : qui y a droit (service-public.fr)', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F16362'];
  SRC.carbu = [
    'Prime carburant 2027 : article du 10 décembre 2026',
    'https://lautomobiliste.fr/10/12/2026/prime-carburant-2027-1000-euros-prolongation-senat/'
  ];
  SRC.mutuelle = [
    "Complémentaire santé : obligation de l'employeur (service-public.fr)",
    'https://www.service-public.gouv.fr/entreprendre/vosdroits/F33754'
  ];
  SRC.mutuelleDisp = [
    "Mutuelle d'entreprise : cas de dispense (service-public.fr)",
    'https://www.service-public.gouv.fr/particuliers/vosdroits/F20740'
  ];
  SRC.hsup = [
    "Contrat d'apprentissage : durée du travail (service-public.fr)",
    'https://www.service-public.gouv.fr/particuliers/vosdroits/F2918'
  ];
  SRC.bqp = [
    'Bouclier qualité prix 2025 : 105 produits, ≈ 306 €',
    'https://rci.fm/guadeloupe/infos/Economie/Le-prefet-acte-le-bouclier-qualite-prix-2025'
  ];
  SRC.bqpgouv = [
    'Préfecture : Bouclier qualité prix',
    'https://www.guadeloupe.gouv.fr/Actions-de-l-Etat/Agriculture-et-alimentation/Alimentation-consommation-et-commerce/Bouclier-Qualite-Prix-2024'
  ];
  SRC.epargne = [
    "Insee : taux d'épargne 17,4 % (3e trimestre 2026)",
    'https://www.francetransactions.com/actus/news-epargne/taux-epargne-france.html'
  ];
  SRC.patrimoine = [
    'Insee : patrimoine des moins de 30 ans (début 2024)',
    'https://selectra.info/finance/actualites/marche/patrimoine-median-age-insee-situer-foyer'
  ];
  const SYNTEC = {
    etam: [
      ['ETAM 2.2', 1905],
      ['ETAM 2.3', 2045],
      ['ETAM 3.1', 2185],
      ['ETAM 3.2', 2340]
    ],
    ic: [
      ['IC 1.1', 2135],
      ['IC 1.2', 2240],
      ['IC 2.1 (moins de 26 ans)', 2315],
      ['IC 2.2', 2850]
    ]
  };
  // les chiffres de ton forfait viennent de sa fiche de veille (moteur/pistes.js), sinon des derniers connus
  function forfaitGain(M) {
    // Arcep : après le 12e mois, rien à payer pour sortir (jusqu'à 20 % du reste dû si un téléphone est financé par le forfait)
    const p = window.PISTES ? window.PISTES.trouver(M, 'free-caraibe') : null,
      d = (p && p.donnees) || {},
      env = (M.D.enveloppes || []).find((e) => /^Téléphone/i.test(e.categorie || '')),
      prix = env ? B.n(env.budget) : 0,
      free = B.n(d.concurrent) || 9.99,
      connu = !!d.engagement_fin,
      fin = String(d.engagement_fin || M.today);
    const dep = B.addDays(M.today, 14) > B.mdate(B.nextM(M.cur), 15) ? B.addDays(M.today, 14) : B.mdate(B.nextM(M.cur), 15);
    const mois = Math.max(0, B.diffDays(dep, fin) / 30.4),
      gain = (prix - free) * mois,
      tel = prix * mois * 0.2;
    const f = String((M.profil || {})[Object.keys(M.profil || {}).find((k) => /^forfait/.test(k))] || ''),
      telFin = /t[ée]l[ée]phone/i.test(f) && !/(sans|pas de|aucun) t[ée]l[ée]phone|juste le forfait/i.test(f);
    return {prix, free, fin, connu, dep, mois, gain, gainTel: gain - tel, tel, telFin};
  }
  // une seule liste pour toute la page : moteur/pistes.js
  function opportunites(M) {
    return (window.PISTES ? window.PISTES.liste(M) : [])
      .filter((p) => /faire|encours|plustard/.test(p.statut))
      .map((p) => ({
        id: p.vid,
        piste: p.id,
        titre: p.titre,
        action: p.action,
        lien: p.lien,
        gainAn: p.gain,
        cert: p.cert,
        effort: p.effort,
        fin: window.PISTES.commencee(p) ? null : p.fin, // commencée à temps : la fin de l'offre ne compte plus
        // la date à ne pas laisser passer : la fin de l'offre, ou la limite de la prochaine étape si elle tombe plus tôt (la même règle que Gagner)
        limite: window.PISTES.limite(p),
        inconnu: p.inconnu,
        plusTard: p.plusTard,
        uneFois: !p.mois, // une aide ou une prime versée une seule fois n'est pas « par an »
        attendu: p.attendu,
        parHeure: p.parHeure
      }));
  }
  function renderOpps(M) {
    const el = card('conseil', 'p-opps', {wide: true, after: '#v-conseil > .card.wide'});
    const L = opportunites(M),
      ok = L.filter((x) => !x.inconnu && !x.plusTard),
      inc = L.filter((x) => x.inconnu && !x.plusTard),
      tard = L.filter((x) => x.plusTard);
    // sous chaque piste : sa fiche (étapes, message prêt, conditions), puis d'où vient l'information
    const pied = (x) =>
      '<div class="d-src une"><button type="button" class="n-lien" data-act="fp-fiche" data-id="' +
      B.esc(x.piste) +
      '" aria-label="Ouvrir la fiche : ' +
      B.esc(x.titre) +
      '">Ouvrir la fiche</button>' +
      (x.lien
        ? '<span>Source</span><a href="' +
          B.esc(x.lien) +
          '" target="_blank" rel="noopener noreferrer">' +
          B.esc(window.MESURES ? window.MESURES.organisme(x.lien).nom : 'le site') +
          '</a>'
        : '') +
      '</div>';
    const tot = B.sum(ok, (x) => x.attendu),
      urg = ok.filter((x) => x.limite && B.diffDays(M.today, x.limite) <= 31);
    let h =
      "<h2>L'argent à aller chercher, classé" +
      why('opps') +
      '</h2><p class="note">À droite, ce que chaque piste peut te rapporter d\'ici un an, chances de réussir comptées. En haut, ce qui rapporte le plus pour le temps que ça te prend.</p>';
    h +=
      '<div class="kpis"><div class="kpi"><span>En jeu sur un an</span><div class="num">' +
      B.eur0(B.sum(ok, (x) => x.gainAn)) +
      '</div><small>si tout marche</small></div><div class="kpi"><span>Espéré</span><div class="num">' +
      B.eur0(tot) +
      '</div><small>en tenant compte des chances</small></div><div class="kpi"><span>À faire d’ici un mois</span><div class="num">' +
      urg.length +
      '</div><small>' +
      (urg.length ? 'avec une date limite, la première le ' + B.fj(urg.map((x) => x.limite).sort()[0]) : 'aucune date limite proche') +
      '</small></div></div>';
    h += '<div class="m12">';
    ok.forEach((x, i) => {
      h +=
        '<div class="r" style="grid-template-columns:1fr auto"><span class="m" style="white-space:normal">' +
        (i + 1) +
        '. ' +
        B.esc(x.titre) +
        '</span><b>' +
        B.eur0(x.attendu) +
        '</b><div class="ev"><div>' +
        B.eur0(x.gainAn) +
        ' si ça marche · ' +
        (window.NEO && window.NEO.tresor ? window.NEO.tresor.chances(x.cert) : Math.round(x.cert * 10) + ' sur 10') +
        ' · ' +
        (x.effort >= 600 ? Math.round(x.effort / 60) + ' h par an' : x.effort + ' min') +
        (x.limite ? " · <b>jusqu'au " + B.fj(x.limite) + '</b>' : '') +
        '</div>' +
        (x.action ? '<div>' + B.esc(x.action) + '</div>' : '') +
        '</div>' +
        pied(x) +
        '</div>';
    });
    h += '</div>';
    if (tard.length)
      h +=
        '<h3 style="margin:12px 0 4px">Plus tard</h3><div class="m12">' +
        tard
          .map(
            (x) =>
              '<div class="r" style="grid-template-columns:1fr auto"><span class="m" style="white-space:normal">' +
              B.esc(x.titre) +
              '</span><b>' +
              B.eur0(x.attendu) +
              '</b><div class="ev"><div>' +
              B.eur0(x.gainAn) +
              (x.uneFois ? ' une seule fois' : ' par an') +
              ' si ça marche · ' +
              (window.NEO && window.NEO.tresor ? window.NEO.tresor.chances(x.cert) : Math.round(x.cert * 10) + ' sur 10') +
              '</div><div>' +
              B.esc(x.action || x.plusTard) +
              '</div></div>' +
              pied(x) +
              '</div>'
          )
          .join('') +
        '</div>';
    if (inc.length)
      h +=
        '<h3 style="margin:12px 0 4px">À demander : gain encore inconnu</h3><div class="m12">' +
        inc
          .map(
            (x) =>
              '<div class="r" style="grid-template-columns:1fr"><span class="m" style="white-space:normal">' +
              B.esc(x.titre) +
              '</span><div class="ev"><div>' +
              B.esc(x.action) +
              '</div></div>' +
              pied(x) +
              '</div>'
          )
          .join('') +
        '</div>';
    el.innerHTML = h;
  }
  WHY.opps = () => ({
    t: 'Comment je classe tes pistes',
    h: "<p>Pour chaque piste : <b>gain d'ici un an</b> (les versements ou les économies qui tombent vraiment dans les douze mois, plus les primes uniques, moins ce qu'il faut payer au départ), <b>chance que ça marche</b> (haute pour une offre publique déjà vérifiée, basse pour une demande dont la réponse dépend de quelqu'un d'autre), <b>temps</b> (la somme des minutes de chaque étape). Le classement se fait sur le gain probable par heure passée.</p><p>Chaque piste a sa date de vérification et ses sources. Je retire celles dont la date limite est passée et celles que tu as écartées.</p><p class=\"note\">Les chances sont des estimations, pas des certitudes. Quand tu notes un montant ou que l'argent arrive sur ton compte, il remplace mon estimation.</p>"
  });

  function copier(txt) {
    try {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(txt);
        B.toast('Copié.');
        return;
      }
    } catch (e) {}
    B.toast('Sélectionne le texte et copie-le.');
  }
  // la part du salaire minimum écrite dans ton contrat ; à défaut, celle de la branche pour une licence en 1re année
  const tauxPaye = (M) => ((window.MESURES && window.MESURES.paye && window.MESURES.paye(M)) || {}).taux || 0.55;
  // un sujet, une seule lettre : celle d'une piste remplace le modèle, avant l'envoi comme après
  const dansUnePiste = (M, id) => !!window.PISTES && window.PISTES.liste(M).some((p) => p.lettres.some((l) => l.id === id));
  function lettres(M) {
    const pf = M.profil,
      c = pf.contrat || {},
      sal = (pf.revenus || []).find((r) => String(r.du) <= B.nextM(M.cur) && B.nextM(M.cur) <= String(r.au || '9999')),
      brut = B.n(c.brut_embauche);
    const jour = (x) => B.fj(String(x).slice(0, 10)) + ' ' + String(x).slice(0, 4);
    const brutAct = sal && sal.brut ? B.n(sal.brut) : brut,
      deb = c.debut ? ' depuis le ' + jour(c.debut) : '',
      fin = c.fin ? jour(c.fin) : '';
    const ex = SYNTEC.etam[1],
      tx = tauxPaye(M),
      exMin = B.r2(ex[1] * tx),
      mut = !dansUnePiste(M, 'rh-mutuelle');
    return [
      {
        id: 'syntec',
        titre: 'RH : ma classification Syntec et mon salaire minimum',
        objet: "Ma rémunération d'apprenti et ma classification Syntec",
        corps:
          'Bonjour,\n\nJe suis apprenti chez ' +
          (B.PERSO.employeur || 'vous') +
          deb +
          (fin ? " (contrat jusqu'au " + fin + ')' : '') +
          ". Ma rémunération est aujourd'hui de " +
          B.eur(brutAct) +
          " brut par mois.\n\nL'article D6222-26 du Code du travail prévoit qu'à partir de 21 ans, la rémunération de l'apprenti se calcule sur le SMIC ou, s'il est supérieur, sur le salaire minimum conventionnel correspondant à l'emploi occupé. Notre convention collective est la convention Syntec (IDCC 1486).\n\nPourriez-vous m'indiquer :\n1. la position et le coefficient Syntec de mon poste ;\n2. le salaire minimum conventionnel de cette position ;\n3. le calcul de ma rémunération à partir de ce montant ;\n4. si l'entreprise applique la recommandation de la Fédération Syntec du 18 décembre 2026, qui relève les minimums des ETAM au 1er janvier 2027.\n\nPar exemple, pour la position " +
          ex[0] +
          ' (' +
          B.eur0(ex[1]) +
          ' brut), ' +
          Math.round(tx * 100) +
          ' % donneraient ' +
          B.eur(exMin) +
          " brut par mois.\n\nMerci d'avance pour votre retour.\n\n[Ton prénom et ton nom]",
        src: ['d6222', 'syntec']
      },
      {
        id: 'avantages',
        titre:
          'RH : participation, primes, carburant, ' +
          (pf.carte_resto ? '' : 'titres-restaurant, ') +
          (mut ? 'mutuelle, ' : '') +
          'heures supplémentaires',
        objet: 'Questions sur les avantages des salariés et des apprentis',
        corps:
          'Bonjour,\n\nPourriez-vous me dire si ces dispositifs existent' +
          (B.PERSO.employeur ? ' chez ' + B.PERSO.employeur : " dans l'entreprise") +
          ", et s'ils s'appliquent aussi aux apprentis :\n" +
          [
            "un accord de participation ou d'intéressement, et un plan d'épargne entreprise avec abondement",
            'une prime de partage de la valeur',
            'une prise en charge des frais de carburant pour les trajets entre mon domicile et le travail, que je fais en voiture',
            pf.carte_resto ? '' : 'des titres-restaurant ou une prime de panier',
            'la prime de vacances prévue par la convention Syntec, et le mois où elle est versée',
            !mut
              ? ''
              : pf.mutuelle
                ? "la complémentaire santé (mutuelle) : ma fiche de paie montre que l'entreprise la paie. Pourriez-vous m'envoyer ma carte et m'expliquer comment me faire rembourser"
                : "la complémentaire santé (mutuelle) d'entreprise : je ne vois aucune cotisation de mutuelle sur ma fiche de paie. Suis-je couvert, ou une dispense a-t-elle été enregistrée pour moi ? Si je peux y adhérer, quel serait le montant de ma part",
            'des heures supplémentaires : sont-elles possibles dans mon équipe, et comment sont-elles payées',
            'une prime de cooptation si je recommande une personne qui est ensuite embauchée'
          ]
            .filter(Boolean)
            .map((x, i, L) => i + 1 + '. ' + x + (i < L.length - 1 ? ' ;' : '.'))
            .join('\n') +
          "\n\nMerci d'avance.\n\n[Ton prénom et ton nom]",
        src: ['particip', 'carbu'].concat(mut ? ['mutuelle', 'mutuelleDisp'] : [], 'hsup')
      }
    ];
  }
  // les lettres écrites dans tes fiches de veille (logement, box, école…), dans la version qui correspond à ce que tu as déjà répondu
  function lettresFiches(M) {
    const P = window.PISTES,
      vus = {},
      R = [];
    if (!P) return R;
    P.liste(M).forEach((p) => {
      if (/ecartee|coulee|touchee/.test(p.statut)) return;
      p.lettres.forEach((l) => {
        if (vus[l.id]) return;
        vus[l.id] = 1;
        const x = P.lettre(M, l.id, p);
        if (x) R.push({id: x.id, titre: x.titre, objet: x.objet, corps: x.corps, quand: x.quand, liens: p.sources});
      });
    });
    return R;
  }
  function renderLettres(M) {
    const el = card('conseil', 'p-lettres', {wide: true, after: '#p-opps'});
    // une seule lettre sur le salaire : celle de ta fiche, plus complète, remplace le modèle
    const LF = lettresFiches(M),
      L = lettres(M)
        .filter((x) => !(x.id === 'syntec' && dansUnePiste(M, 'rh-paye')))
        .concat(LF);
    let h =
      '<h2>Tes lettres prêtes' +
      why('lettres') +
      '</h2><p class="note">Relis, complète ton nom, puis copie ou ouvre dans ton appli Mail. Tu choisis à qui l\'envoyer : je n\'envoie rien moi-même.</p>';
    L.forEach((x) => {
      h += B.det(
        '<b>' + B.esc(x.titre) + '</b>',
        '',
        (x.quand ? '<div class="msg" style="margin-bottom:8px"><b>Quand l’envoyer :</b> ' + B.esc(x.quand) + '</div>' : '') +
          '<p class="mini">Objet : ' +
          B.esc(x.objet) +
          '</p><pre class="lettre">' +
          B.esc(x.corps) +
          '</pre><div class="chips"><button type="button" data-cp="' +
          x.id +
          '">Copier</button><a class="btn" href="mailto:?subject=' +
          encodeURIComponent(x.objet) +
          '&body=' +
          encodeURIComponent(x.corps) +
          '">Ouvrir dans Mail</a></div>' +
          (x.src ? sources(x.src) : B.sources((x.liens || []).map((l) => [l.n, l.u])))
      );
    });
    el.innerHTML = h;
    el.querySelectorAll('[data-cp]').forEach((b) =>
      b.addEventListener('click', () => {
        const x = L.find((y) => y.id === b.getAttribute('data-cp'));
        copier('Objet : ' + x.objet + '\n\n' + x.corps);
      })
    );
  }
  WHY.lettres = () => ({
    t: "D'où viennent ces lettres",
    h: "<p><b>Classification Syntec</b> : à 21 ans et plus, ton salaire d'apprenti se calcule sur le plus haut entre le SMIC et le minimum de ta position dans la convention (article D6222-26). Selon ta position, ce minimum peut dépasser ton salaire actuel.</p><p><b>Participation</b> : obligatoire si l'entreprise a employé au moins 50 salariés chaque mois pendant 5 ans ; les apprentis y ont droit (ancienneté demandée : 3 mois au plus). <b>Prime carburant</b> : jamais obligatoire, c'est l'employeur qui décide ; le plafond sans impôt de 1 000 € pour 2027 n'est pas encore définitif.</p><p><b>Mutuelle</b> : l'employeur doit proposer une complémentaire santé à tous ses salariés, sans condition d'ancienneté, et en payer au moins 50 %. Un apprenti peut en être dispensé dans certains cas, à sa demande écrite (par exemple quand sa part atteint 10 % de son salaire brut, ou s'il est déjà couvert ailleurs). Ta fiche de paie ne montre aucune mutuelle : la lettre demande pourquoi, et combien te coûterait ta part. <b>Heures supplémentaires</b> : un apprenti majeur peut en faire, payées selon les règles de l'entreprise. <b>Cooptation</b> : jamais obligatoire, c'est une prime que certaines entreprises versent.</p>"
  });

  // les mêmes conversations que le simulateur d'appel (moteur/appels.js) : une seule source pour les montants, les dates et les règles
  function scripts(M) {
    const AP = window.APPELS;
    if (!AP) return [];
    return AP.liste(M).map((x) => ({
      id: x.id,
      titre: x.titre,
      gain: x.enjeuTxt,
      avant: x.avant,
      etapes: x.phrases,
      res: x.apres,
      tel: x.tel,
      liens: x.src.map((k) => AP.SOURCES[k]).filter(Boolean)
    }));
  }
  function renderScripts(M) {
    const el = card('conseil', 'p-scripts', {wide: true, after: '#p-lettres'}),
      L = scripts(M);
    let h =
      "<h2>Tes scripts d'appel</h2><p class=\"note\">Quoi dire, dans l'ordre. Pour t'entraîner contre une voix qui résiste : espace Gagner, « Le simulateur d'appel ».</p>";
    L.forEach((x) => {
      h += B.det(
        '<b>' + B.esc(x.titre) + '</b>',
        x.gain ? B.esc(x.gain) : '',
        '<p>' +
          B.esc(x.avant) +
          '</p><ol>' +
          x.etapes.map((e) => '<li>' + B.esc(e) + '</li>').join('') +
          '</ol><p><b>' +
          B.esc(x.res) +
          '</b></p>' +
          (x.tel
            ? '<div class="chips"><a class="btn" href="tel:' +
              x.tel +
              '">Appeler le ' +
              x.tel.replace(/(\d\d)(?=\d)/g, '$1 ').trim() +
              '</a></div>'
            : '') +
          B.sources(x.liens)
      );
    });
    el.innerHTML = h;
  }

  function argumentaire(M, R) {
    const T = M.traj,
      cible = 2400,
      brutCible = brutAn(cible);
    const deb = (M.profil.contrat || {}).debut ? String(M.profil.contrat.debut).slice(0, 7) : '2026-09',
      duree = Math.round(nbMois(deb, T.hireM) / 12);
    let t =
      "Ce que j'apporte\n- " +
      duree +
      " ans d'alternance" +
      (B.PERSO.employeur ? ' chez ' + B.PERSO.employeur : '') +
      ' comme développeur, ' +
      B.deM(deb) +
      ' à ' +
      B.fml(B.prevM(T.hireM)) +
      ', de la licence au master.\n';
    R.slice()
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .forEach((x) => {
        t += '- ' + B.fml(String(x.date).slice(0, 7)) + ' : ' + x.quoi + (x.impact ? ' (' + x.impact + ')' : '') + '\n';
      });
    t +=
      '\nRepères de salaire\n- Minimum Syntec pour un cadre débutant : ' +
      SYNTEC.ic
        .slice(0, 3)
        .map((x) => x[0] + ' ' + B.eur0(x[1]) + ' brut par mois')
        .join(', ') +
      '.\n- Marché pour un développeur junior avec un master universitaire : 35 000 à 42 000 € brut par an en région, 40 000 à 48 000 € à Paris (estimations 2026).\n';
    t +=
      '\nMa demande\n- ' +
      'Environ ' +
      B.eur0(brutCible) +
      ' brut par an (' +
      B.eur0(cible) +
      ' versés par mois, impôt déjà retiré), dans la fourchette du marché.\n- À défaut : un salaire plus bas avec une revalorisation écrite à 6 mois, et une prise en charge de mes frais de carburant.\n';
    return t;
  }
  function renderDossier(M) {
    const el = card('conseil', 'p-dossier', {wide: true, after: '#p-scripts'});
    const R = REG.get('realisations', []),
      T = M.traj;
    let h =
      "<h2>Ton dossier d'embauche " +
      T.hireM.slice(0, 4) +
      why('dossier') +
      '</h2><p class="note">Le salaire que tu négocieras à l\'embauche pèse plus que tout le reste' +
      (window.APPELS
        ? ' (2 400 € net au lieu de 2 000 € : ' +
          B.eur0(Math.round((window.APPELS.fin2034(M, 2400) - window.APPELS.fin2034(M, 2000)) / 100) * 100) +
          ' de plus fin 2034)'
        : '') +
      '. Note ici, chaque mois, ce que tu fais de concret au travail : le jour venu, ton argumentaire est prêt. Enregistré dans ton dépôt privé.</p>';
    h +=
      '<div class="frm" style="grid-template-columns:1fr"><input id="rl-quoi" type="text" maxlength="200" placeholder="Ce que j\'ai fait (ex. module de facturation livré)"><input id="rl-impact" type="text" maxlength="120" placeholder="Résultat, avec un chiffre si possible (ex. 3 h gagnées par semaine)"><button type="button" id="rl-add">Ajouter au journal</button></div>';
    const moisSans = R.some((x) => String(x.date).slice(0, 7) === M.cur)
      ? ''
      : '<p class="mini">Rien de noté pour ' + B.fml(M.cur) + " pour l'instant.</p>";
    h +=
      moisSans +
      (R.length
        ? '<div class="m12">' +
          R.slice()
            .sort((a, b) => String(b.date).localeCompare(String(a.date)))
            .map(
              (x) =>
                '<div class="r" style="grid-template-columns:1fr auto"><span class="m" style="white-space:normal">' +
                B.esc(x.quoi) +
                '</span><button type="button" class="lnk" data-rl-del="' +
                B.esc(x.id) +
                '" aria-label="Retirer">×</button><div class="ev"><div>' +
                B.fj(String(x.date).slice(0, 10)) +
                (x.impact ? ' · ' + B.esc(x.impact) : '') +
                '</div></div></div>'
            )
            .join('') +
          '</div>'
        : '');
    h +=
      '<h3 style="margin:12px 0 4px">Repères pour négocier</h3>' +
      B.row(
        'Minimum Syntec, cadre débutant',
        SYNTEC.ic
          .slice(0, 3)
          .map((x) => B.eur0(x[1]))
          .join(' · '),
        'brut par mois : ' +
          SYNTEC.ic
            .slice(0, 3)
            .map((x) => x[0])
            .join(', ')
      ) +
      B.row('Marché, master universitaire', '35 à 42 k€', 'brut par an en région ; 40 à 48 k€ à Paris (estimations 2026)') +
      B.row('Ta cible : 2 400 € versés par mois', '≈ ' + B.eur0(brutAn(2400)), 'brut par an, impôt à la source compris');
    h +=
      '<button type="button" class="ghost" id="rl-arg" style="margin-top:10px">Préparer mon argumentaire</button><div id="rl-out"></div>' +
      sources(['syntec', 'dev']);
    el.innerHTML = h;
    $('rl-add').onclick = () => {
      const quoi = $('rl-quoi').value.trim().slice(0, 200),
        impact = $('rl-impact').value.trim().slice(0, 120);
      if (!quoi) {
        B.toast('Écris ce que tu as fait.');
        return;
      }
      REG.set('realisations', REG.get('realisations', []).concat([{id: uid(), date: M.today, quoi, impact}]));
      renderDossier(CUR);
      B.toast('Ajouté à ton journal.');
    };
    el.querySelectorAll('[data-rl-del]').forEach((b) =>
      b.addEventListener('click', () => {
        REG.set(
          'realisations',
          REG.get('realisations', []).filter((x) => x.id !== b.getAttribute('data-rl-del'))
        );
        renderDossier(CUR);
      })
    );
    $('rl-arg').onclick = () => {
      const t = argumentaire(M, REG.get('realisations', []));
      $('rl-out').innerHTML =
        '<pre class="lettre">' + B.esc(t) + '</pre><div class="chips"><button type="button" id="rl-cp">Copier</button></div>';
      $('rl-cp').onclick = () => copier(t);
    };
  }
  WHY.dossier = () => ({
    t: 'Pourquoi un journal de tes réalisations',
    h: "<p>À l'embauche, l'argument qui marche n'est pas « j'ai besoin de plus » mais « voilà ce que j'ai livré, et voilà le prix du marché ». Trois ans de réalisations notées au fil de l'eau, avec des chiffres, valent beaucoup plus qu'un souvenir vague.</p><p>Les repères : minimums de la convention Syntec pour un cadre débutant (avenant de 2024 en vigueur), et estimations de marché 2026 pour un développeur junior avec un master universitaire.</p>"
  });

  function renderDeclaration(M) {
    const el = card('conseil', 'p-decl', {after: '#p-dossier'});
    // la déclaration qui vient : au printemps de l'année prochaine (ou de cette année jusqu'en juin)
    const y = +M.cur.slice(0, 4),
      annee = M.cur.slice(5) <= '06' ? y : y + 1,
      revAn = annee - 1;
    const sal = B.sum(
      M.ops.filter((o) => o.k === 'revenu' && (o.cat === 'Revenus' || o.cat === 'Salaire') && o.date.slice(0, 4) === String(revAn)),
      (o) => o.montant
    );
    let h =
      "<h2>Ta déclaration d'impôt " +
      annee +
      '</h2><p class="note">Au printemps ' +
      annee +
      ', tu déclares tes revenus ' +
      revAn +
      '. Je te le rappellerai dans tes actions quand le service en ligne ouvrira.</p>';
    h +=
      B.row('Salaires reçus en ' + revAn, B.eur0(sal), "nets, d'après tes relevés") +
      B.row('Impôt à payer', '0 €', "salaire d'apprenti exonéré jusqu'au SMIC annuel (21 622 € pour 2025)");
    h +=
      "<p>Tu dois quand même déclarer ton salaire d'apprenti, dans la case prévue : seule la part au-dessus du plafond serait imposée.</p><p><b>Seul ou rattaché à tes parents ?</b> Rattaché, c'est le parent qui déclare ton salaire et il gagne une demi-part. Seul, tu as un avis d'impôt à ton nom : il est demandé pour le LEP (2,5 %, réservé aux revenus modestes), Mobili-Jeune et plus tard la prime d'activité. Faites le calcul ensemble avant de déclarer.</p>" +
      sources(['apprenti']);
    el.innerHTML = h;
  }
  function renderBqp(M) {
    const el = card('conseil', 'p-bqp', {after: '#p-decl'});
    const ms = [B.prevM(M.cur), B.prevM(B.prevM(M.cur)), B.prevM(B.prevM(B.prevM(M.cur)))],
      c = B.sum(ms, (m) => (M.stat[m] && M.stat[m].cat.Courses) || 0) / 3;
    let h =
      '<h2>Courses : le Bouclier qualité prix</h2><p class="note">Chaque année, la préfecture négocie avec les grandes surfaces une liste d\'environ 100 produits de base à prix plafonné. En 2025 : 105 produits, environ 306 € le panier complet.</p>';
    h +=
      B.row('Tes courses', B.eur0(c) + ' par mois', 'moyenne des 3 derniers mois') +
      "<p>Aujourd'hui l'effet est petit. Après ton déménagement, les courses montent (60 € de plus prévus dans le simulateur de déménagement) : c'est là que la liste compte. En Guadeloupe l'alimentation coûte 42 % de plus qu'en métropole (Insee).</p><p>Demande la liste à l'accueil du magasin, ou sur le site de la préfecture.</p>" +
      sources(['bqp', 'bqpgouv', 'insee']);
    el.innerHTML = h;
  }
  function renderJeunes(M) {
    const el = card('conseil', 'p-jeunes', {after: '#p-bqp'});
    // 3 derniers mois complets ; rembourser une dette n'est pas une dépense (c'est de l'épargne au sens de l'Insee)
    const ms = [B.prevM(B.prevM(B.prevM(M.cur))), B.prevM(B.prevM(M.cur)), B.prevM(M.cur)].filter((m) => M.stat[m]);
    const payes = B.payesPour(M, ms),
      rev = payes.tot + B.sum(ms, (m) => M.stat[m].aides + M.stat[m].extra),
      dep = B.sum(ms, (m) => M.stat[m].dep + M.stat[m].projets);
    const taux = rev > 0 ? (rev - dep) / rev : 0,
      net = M.solde - M.dettes.reste,
      T = M.traj,
      med = 26100,
      quand = T.first(T.A, med),
      age = quand ? B.ageAt(M, quand) : null;
    let h = '<h2>Toi et les autres</h2><p class="note">Comparé aux chiffres officiels de l\'Insee.</p>';
    h +=
      B.row(
        taux < 0 ? 'Dépensé en plus de ce que tu as reçu' : 'Part de tes revenus mise de côté',
        taux < 0 ? pc(-taux) : pc(taux),
        'sur ' +
          B.etListe(ms.map((m) => B.MOISL[+m.slice(5, 7) - 1])) +
          ' · en moyenne, les Français mettent de côté 17,4 % de leurs revenus'
      ) +
      B.row(
        "Ton argent net aujourd'hui",
        B.eur0(net),
        'ce que tu as (' +
          B.eur0(M.solde) +
          ') moins tes dettes (' +
          B.eur0(M.dettes.reste) +
          ') · patrimoine médian des moins de 30 ans : 26 100 €'
      );
    if (taux < 0)
      h +=
        '<p class="mini">Sur ces 3 mois : ' +
        B.eur0(dep) +
        (B.sum(ms, (m) => M.stat[m].dettes) > 0.004 ? ' dépensés, remboursements à part, pour ' : ' dépensés pour ') +
        B.eur0(rev) +
        ' reçus. La différence venait de tes autres comptes' +
        (B.sum(ms, (m) => M.stat[m].prets) > 0.004 ? " et d'un prêt" : '') +
        '.' +
        (payes.dit ? ' ' + payes.dit : '') +
        '</p>';
    h +=
      '<p>' +
      (quand
        ? 'Avec ta trajectoire, tu passes les 26 100 € en <b>' + B.fml(quand) + '</b>' + (age ? ', à ' + age + ' ans' : '') + '. '
        : "Avec ta trajectoire actuelle, tu n'atteins pas 26 100 € avant 2035. ") +
      "Le levier : ton salaire d'embauche et ce que tu mets de côté dès la première paye.</p>" +
      sources(['epargne', 'patrimoine']);
    el.innerHTML = h;
  }

  /* ================= boutons « ? » sur les chiffres de app.js ================= */
  function poserPourquoi() {
    // le bouton reste collé au dernier mot : il ne part jamais seul à la ligne
    const add = (el, k) => {
      if (!el || el.querySelector('[data-why="' + k + '"]')) return;
      const t = document.createTreeWalker(el, 4);
      let n,
        d = null;
      while ((n = t.nextNode())) if (n.data.trim()) d = n;
      const m = d && /^([\s\S]*?)(\S+)(\s*)$/.exec(d.data);
      if (!m) {
        el.insertAdjacentHTML('beforeend', why(k));
        return;
      }
      const s = document.createElement('span');
      s.style.whiteSpace = 'nowrap';
      s.innerHTML = why(k);
      s.insertBefore(document.createTextNode(m[2]), s.firstChild);
      d.data = m[1];
      d.parentNode.insertBefore(s, d.nextSibling);
    };
    add($('h-solde'), 'solde');
    add($('lede'), 'reste');
    const tot = document.querySelector('#fdm .row.tot .l');
    add(tot, 'reste');
    document.querySelectorAll('#mkpis .kpi > span').forEach((s, i) => {
      add(s, 'k' + i);
      s.classList.add('k-pq');
    });
    add(document.querySelector('#plan h2'), 'tenable');
    add(document.querySelector('#traj h2'), 'traj');
  }
  document.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('[data-why]');
      if (!b || !CUR) return;
      e.preventDefault();
      e.stopPropagation();
      const f = WHY[b.getAttribute('data-why')];
      if (!f) return;
      const r = f(CUR);
      sheet(r.t, r.h);
    },
    true
  );

  /* ================= branchement ================= */
  // chaque étape dit dans quel écran elle écrit : seul l'écran ouvert est dessiné ('' = tous)
  const ETAPES = () => [
    ['accueil', renderFourchette],
    ['mois', renderCal],
    ['mois', renderAnDernier],
    ['accueil', renderPlafonds],
    ['accueil', renderDefis],
    ['accueil', renderReserves],
    ['agent', renderReglages],
    ['ops', rechercheTout],
    ['cap', renderEnvies],
    ['accueil', meilleurJourSim],
    ['cap', renderCoffres],
    ['cap', renderVoiture],
    ['avenir', renderPlan12],
    ['avenir', renderLieux],
    ['cap', scenariosSimu],
    ['cap', renderFourchette2034],
    ['cap', renderVraie],
    ['cap', renderDem],
    ['conseil', renderOpps],
    ['conseil', renderLettres],
    ['conseil', renderScripts],
    ['conseil', renderDossier],
    ['conseil', renderDeclaration],
    ['conseil', renderBqp],
    ['conseil', renderJeunes],
    ['', poserPourquoi],
    ['analyse', renderMoments],
    ['accueil', renderAlerteMoment]
  ];
  // celles qui suivent un réglage partagé entre appareils
  const AVEC_REGLAGES = () => [
    renderPlafonds,
    renderDefis,
    renderEnvies,
    renderCoffres,
    renderVoiture,
    renderDem,
    renderLieux,
    renderDossier
  ];
  const DEJA = new Set(); // écrans dessinés au moins une fois
  const etape = (v, f, M) => {
    try {
      B.dansVue(v, () => f(M));
    } catch (e) {
      console.error('plus', f.name, e);
    }
  };
  // à chaque modèle neuf, avant tout dessin : les chiffres du dehors, l'apparence, les réglages des autres appareils
  async function preparer(M) {
    B = window.BUDGET;
    if (!B || !M) return;
    CUR = M;
    if (window.MESURES)
      try {
        window.MESURES.appliquer(M, ECO);
      } catch (e) {
        console.error(e);
      }
    styles();
    appliquerUI();
    if (await REG.pull()) REG.arrive();
  }
  function run(M, v) {
    if (!window.BUDGET || !M) return;
    if (!v) preparer(M);
    etapes(M, v).forEach((f) => f());
  }
  // une carte à la fois : la page préparée d'avance respire entre deux
  function etapes(M, v) {
    B = window.BUDGET;
    return ETAPES()
      .filter((x) => !v || !x[0] || x[0] === v)
      .map((x) => () => {
        CUR = M;
        etape(x[0] || v, x[1], M);
        if (x[0]) DEJA.add(x[0]);
      });
  }
  run.avant = preparer;
  run.etapes = etapes;
  PLUS.push(run);
  REG.surArrivee.push(() => {
    const L = AVEC_REGLAGES();
    ETAPES().forEach((x) => {
      if (L.includes(x[1]) && DEJA.has(x[0])) etape(x[0], x[1], CUR);
    });
  });
  window.BUDGET_PLUS_API = {
    SRC_LE: '2026-12-21',
    REG,
    WHY,
    SYNTEC,
    simulerFin,
    moments,
    UI,
    meilleurJour,
    quandSansDanger,
    ouiMaintenant,
    voitureCout,
    defisPossibles,
    etatDefi,
    totalCoffre,
    impotAn,
    brutAn,
    netVerse,
    trajVraie,
    lieuxCalc,
    ECO,
    opportunites,
    forfaitGain,
    lettres,
    scripts,
    argumentaire,
    card,
    why,
    sheet,
    memo,
    payes,
    SRC,
    sources,
    copier,
    pc,
    deMois
  };
  if (window.BUDGET) {
    B = window.BUDGET;
    styles();
    appliquerUI();
  }
  if (window.__M) run(window.__M);
})();
