'use strict';
/* Le chantier : ce qui a été demandé pour cette page, ce qui est fait, ce qui reste, et la note de chaque partie.
   Tout vient de ton dépôt privé : chantier/resume.json, puis chantier/listes.json (les défauts, les idées, l'audit) seulement quand la carte s'ouvre.
   Rien n'est écrit ici : sans ces fichiers, la carte n'existe pas. */
(function () {
  const NEO = window.NEO;
  if (!NEO) return;
  const $ = (id) => document.getElementById(id),
    B = () => window.BUDGET,
    dit = (t) => B().esc(NEO.typo(String(t == null ? '' : t))),
    nb = (n) =>
      Number(n || 0)
        .toLocaleString('fr-FR')
        .replace(/\u202f/g, '\u00a0'),
    PAS = 12,
    BON = 95;
  const resume = () => NEO.capteur('chantier/resume', () => NEO.salir('agent', 'chantier')),
    listes = () => NEO.capteur('chantier/listes', () => refaire());
  const S = {quoi: 'defauts', f: '', q: '', n: PAS};
  const COCHE = '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    VERT = '#7fe08c',
    GRIS = '#a7a2b9',
    AMBRE = '#ffc46b',
    ROUGE = '#ff9c86',
    BLEU = '#8fceff';

  /* ---------- les cinq listes ---------- */
  // chaque liste : son nom, ses filtres, ce qu'une ligne montre, et ce que sa fiche raconte
  const v = (x) => (x ? 'version ' + x : ''),
    GRAVE = ['', 'détail', 'petit', 'gênant', 'grave', 'très grave'];
  const LISTES = {
    defauts: {
      nom: 'Défauts',
      un: 'défaut',
      des: 'défauts',
      cle: (x) => x[0],
      mots: (x) => [x[0], x[2], x[3], x[5], v(x[4])],
      ligne: (x) => ({t: x[3], s: x[2] + (x[4] ? '. Corrigé, ' + v(x[4]) : ''), p: x[4] ? VERT : GRIS}),
      fiche: (x) => ({
        h: 'Un défaut, ' + (GRAVE[x[1]] || 'petit'),
        L: [
          ['Ce qui clochait', x[3]],
          ['Où', x[2]],
          ['Trouvé par', x[0] === 'Toi' ? 'toi' : 'le testeur « ' + x[0].toLowerCase() + ' »' + (x[6] ? ', tour ' + x[6] : '')],
          ["Aujourd'hui", (x[4] ? 'Corrigé dans la ' + v(x[4]) : 'Corrigé') + (x[5] ? '. ' + x[5] : '')]
        ]
      })
    },
    idees: {
      nom: 'Idées',
      un: 'idée',
      des: 'idées',
      cle: (x) => (x[3] ? 'Construites' : 'En réserve'),
      mots: (x) => [x[0], x[1], x[2]],
      ligne: (x) => ({t: x[1], s: x[2], p: x[3] ? VERT : GRIS}),
      fiche: (x) => ({
        h: x[1],
        L: [
          ["L'idée", x[2]],
          ['Son genre', x[0]],
          [
            "Aujourd'hui",
            !x[3]
              ? 'En réserve : écrite, pas construite.'
              : /^\d+$/.test(x[3])
                ? 'Construite, vague ' + x[3] + ' sur 10.'
                : 'Construite' + (x[3].length > 1 ? ' : ' + x[3] : '') + '.'
          ]
        ]
      })
    },
    faiblesses: {
      nom: 'Faiblesses',
      un: 'faiblesse',
      des: 'faiblesses',
      cle: (x) => x[0],
      mots: (x) => x,
      ligne: (x) => ({t: x[2], s: x[1], p: {Critique: ROUGE, Grave: AMBRE, Moyen: BLEU}[x[0]] || GRIS}),
      fiche: (x) => ({
        h: x[1] + ', ' + x[0].toLowerCase(),
        L: [
          ['La faiblesse', x[2]],
          ['La réponse', x[3]],
          ["Aujourd'hui", x[4]]
        ]
      })
    },
    audit: {
      nom: 'Audit',
      un: 'point',
      des: 'points',
      cle: (x) => x[3],
      mots: (x) => x,
      ligne: (x) => ({t: x[2], s: x[4] || x[1], p: {Fait: VERT, "T'attend": AMBRE, 'Attend une date': BLEU}[x[3]] || GRIS, d: x[3]}),
      fiche: (x) => ({
        h: 'Point ' + x[0] + ' : ' + x[2],
        L: [
          ['Le sujet', x[1]],
          ["Aujourd'hui", x[3]],
          ['Le détail', x[4]]
        ]
      })
    },
    versions: {
      nom: 'Versions',
      un: 'version',
      des: 'versions',
      cle: () => '',
      mots: (x) => x,
      ligne: (x) => ({t: 'Version ' + x[0], s: x[2], p: BLEU, d: x[3] ? nb(x[3]) + ' corrigés' : '', w: x[3]}),
      fiche: (x) => ({
        h: 'Version ' + x[0],
        L: [
          ['Le', x[1]],
          ['Ce qui change', x[2]],
          ['Défauts corrigés', x[3] ? nb(x[3]) : '']
        ],
        bas:
          x[3] && /^\d+$/.test(x[0])
            ? '<div class="d-boutons"><button type="button" class="d-bt" data-act="cz-version" data-k="' +
              x[0] +
              '"><span>Voir ces défauts</span></button></div>'
            : ''
      })
    }
  };
  const nu = (t) =>
    String(t)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/g, 'oe')
      .replace(/[^a-z0-9]+/g, ' ');
  const tout = (k) => (k === 'versions' ? (resume() || {}).versions : (listes() || {})[k]) || null;
  // ce que la recherche et le filtre laissent passer ; « version 34 » ne garde qu'elle
  function choisis() {
    const L = tout(S.quoi),
      d = LISTES[S.quoi];
    if (!L) return null;
    const M = nu(S.q).split(' ').filter(Boolean),
      ver = /^ *(?:v|version) *(\d+) *$/i.exec(S.q);
    return L.map((x, i) => ({x, i})).filter(
      ({x}) =>
        (!S.f || d.cle(x) === S.f) &&
        (!M.length ||
          (ver && S.quoi === 'defauts'
            ? String(x[4]) === ver[1]
            : ((t) => M.every((m) => t.includes(m)))(' ' + nu(d.mots(x).filter(Boolean).join(' ')))))
    );
  }

  /* ---------- le dessin ---------- */
  function filtres() {
    const L = tout(S.quoi),
      d = LISTES[S.quoi];
    if (!L) return '';
    const N = new Map();
    L.forEach((x) => N.set(d.cle(x), (N.get(d.cle(x)) || 0) + 1));
    if (N.size < 2) return '';
    return [['', 'Tout', L.length]]
      .concat([...N].sort((a, b) => b[1] - a[1]).map((x) => [x[0], x[0], x[1]]))
      .map(
        (x) =>
          '<button type="button" data-act="cz-filtre" data-k="' +
          B().esc(x[0]) +
          '" aria-pressed="' +
          (x[0] === S.f) +
          '" class="' +
          (x[0] === S.f ? 'on' : '') +
          '">' +
          dit(x[1]) +
          '<small>' +
          nb(x[2]) +
          '</small></button>'
      )
      .join('');
  }
  function lignes() {
    const T = tout(S.quoi),
      d = LISTES[S.quoi],
      C = choisis();
    if (!C) return '<p class="n-note" role="status">Je vais chercher la liste dans ton dépôt privé…</p>';
    const max = Math.max(1, ...C.map(({x}) => +d.ligne(x).w || 0)),
      seul = C.length === T.length;
    return (
      '<p class="n-note cz-nb" role="status">' +
      (C.length ? (seul ? B().plural(C.length, d.un, d.des) + '.' : nb(C.length) + ' sur ' + nb(T.length) + '.') : 'Rien ne correspond.') +
      '</p><ul class="cz-l">' +
      C.slice(0, S.n)
        .map(({x, i}) => {
          const l = d.ligne(x);
          return (
            '<li' +
            (l.w ? ' class="barre" style="--w:' + Math.round((1000 * l.w) / max) / 10 + '%"' : '') +
            '>' +
            NEO.ligne(dit(l.t), dit(l.d || ''), {puce: l.p, sous: dit(l.s), act: 'cz-fiche', data: ' data-k="' + i + '"'}) +
            '</li>'
          );
        })
        .join('') +
      '</ul>' +
      (C.length > S.n
        ? '<button type="button" class="d-bt ms-plus" data-act="cz-plus"><span>En voir ' +
          Math.min(3 * PAS, C.length - S.n) +
          ' de plus</span></button>'
        : '')
    );
  }
  function phases(r) {
    return (
      '<ol class="cz-ph">' +
      (r.phases || [])
        .map(
          (p, i) =>
            '<li class="' +
            (p.fini ? 'fini' : 'cours') +
            '"><button type="button" data-act="cz-phase" data-k="' +
            i +
            '"><i aria-hidden="true">' +
            (p.fini ? NEO.svg(COCHE, 18) : i + 1) +
            '</i><span><b>' +
            dit(p.nom) +
            '</b><small>' +
            dit(p.t) +
            '</small></span></button></li>'
        )
        .join('') +
      '</ol>'
    );
  }
  const moyenne = (r) => {
    const N = r.notes || [];
    return N.length ? B().dec(N.reduce((t, x) => t + x.note, 0) / N.length) : '0'; // « 92,5 »
  };
  function notes(r) {
    const N = r.notes || [];
    if (!N.length) return '';
    return (
      '<h3>Ma note, partie par partie</h3><p class="n-note">Moyenne : ' +
      moyenne(r) +
      ' sur 100. En jaune, sous ' +
      BON +
      ' : touche pour savoir pourquoi, et qui a la main.</p><ul class="cz-no">' +
      N.map(
        (x, i) =>
          '<li><button type="button" data-act="cz-note" data-k="' +
          i +
          '" class="' +
          (x.note < BON ? 'bas' : '') +
          '" style="--w:' +
          x.note +
          '%"><span>' +
          dit(x.nom) +
          '</span><b>' +
          x.note +
          '</b><i aria-hidden="true"></i></button></li>'
      ).join('') +
      '</ul>'
    );
  }
  function attend(r) {
    const L = r.toi || [];
    if (!L.length) return '';
    return (
      '<h3>Ce qui ne peut venir que de toi</h3><div class="n-liste cz-toi">' +
      L.map((x, i) =>
        NEO.ligne(dit(x.t), dit(x.temps || ''), {puce: AMBRE, sous: dit(x.gain), act: 'cz-toi', data: ' data-k="' + i + '"'})
      ).join('') +
      '</div>'
    );
  }
  function rendre() {
    const r = resume();
    if (!r || !r.phases) return '';
    return (
      '<div class="n-carte cz-carte"><header><h2>Le chantier</h2><p class="n-note">' +
      dit(r.chapeau || 'Ce que tu as demandé, ce qui est fait et ce qui reste.') +
      '</p></header><div class="cz-deux"><div>' +
      phases(r) +
      attend(r) +
      '</div><div>' +
      notes(r) +
      '</div></div><h3 id="cz-tout">Tout revoir</h3><div class="cz-on" role="group" aria-label="Quelle liste">' +
      Object.keys(LISTES)
        .map(
          (k) =>
            '<button type="button" data-act="cz-quoi" data-k="' +
            k +
            '" aria-pressed="' +
            (k === S.quoi) +
            '" class="' +
            (k === S.quoi ? 'on' : '') +
            '">' +
            LISTES[k].nom +
            '</button>'
        )
        .join('') +
      '</div><label class="cz-q"><span class="u-sr">Chercher dans cette liste</span>' +
      NEO.svg('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4 4"/>', 20) +
      '<input type="text" id="cz-q" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" maxlength="60" placeholder="Chercher un mot" value="' +
      B().esc(S.q) +
      '"></label><div class="x-leg ms-themes cz-f" role="group" aria-label="Filtrer">' +
      filtres() +
      '</div><div id="cz-liste">' +
      lignes() +
      '</div></div>'
    );
  }
  // les listes changent sans toucher au champ : on peut taper pendant qu'elles bougent
  function refaire(q) {
    const s = $('b-chantier');
    if (!s || !s.querySelector('#cz-liste')) return;
    s.querySelector('.cz-f').innerHTML = filtres();
    s.querySelector('#cz-liste').innerHTML = lignes();
    s.querySelectorAll('.cz-on button').forEach((b) => {
      const on = b.dataset.k === S.quoi;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
    const f = q && s.querySelector(q);
    if (f) f.focus({preventScroll: true});
  }
  function montrer(quoi, f, q) {
    Object.assign(S, {quoi, f: f || '', q: q || '', n: PAS});
    if ($('cz-q')) $('cz-q').value = S.q;
    refaire();
  }
  const versListe = () => {
    const h = $('cz-tout');
    if (h) h.scrollIntoView({block: 'start'});
  };
  NEO.module('agent', {
    id: 'chantier',
    ordre: 18,
    large: 1,
    haut: 900,
    cadran: () => {
      const r = resume();
      return r && r.phases
        ? {v: moyenne(r) + ' sur 100', t: r.phases.filter((p) => p.fini).length + ' phases finies sur ' + r.phases.length}
        : {v: '…', t: ''};
    },
    rendre
  });

  /* ---------- les fiches ---------- */
  const defs = (L) =>
    '<dl class="cz-dl">' +
    L.filter((x) => x[1])
      .map((x) => '<dt>' + dit(x[0]) + '</dt><dd>' + dit(x[1]) + '</dd>')
      .join('') +
    '</dl>';
  function ficheLigne(i) {
    const x = (tout(S.quoi) || [])[i];
    if (!x) return;
    const f = LISTES[S.quoi].fiche(x);
    NEO.feuille({titre: dit(f.h), id: 'cz-' + S.quoi + i, html: defs(f.L) + (f.bas || '')});
  }
  function ficheNote(i) {
    const x = ((resume() || {}).notes || [])[i];
    if (!x) return;
    const puces = (L) => '<ul class="cz-pu">' + L.map((t) => '<li>' + dit(t) + '</li>').join('') + '</ul>';
    NEO.feuille({
      titre: dit(x.nom),
      id: 'cz-note' + i,
      html:
        '<p class="n-gros">' +
        x.note +
        '<small>sur 100' +
        (x.avant ? ', ' + x.avant + ' avant' : '') +
        '</small></p>' +
        // la note, critère par critère : les cinq s'ajoutent
        ((x.crit || []).length === 5
          ? '<p class="n-note">Chacun sur 20 : ' +
            ['juste', 'complet', 'clair', 'vivant', 'rapide et solide'].map((n, k) => n + ' ' + (+x.crit[k] || 0)).join(', ') +
            '.</p>'
          : '') +
        ((x.plus || []).length ? "<h3>Ce que j'ai vérifié</h3>" + puces(x.plus) : '') +
        ((x.moins || []).length ? '<h3>Ce qui lui manque</h3>' + puces(x.moins) : '') +
        (x.main ? '<p class="cz-main"><b>Qui a la main.</b> ' + dit(x.main) + '</p>' : '')
    });
  }
  function ficheToi(i) {
    const x = ((resume() || {}).toi || [])[i];
    if (!x) return;
    NEO.feuille({
      titre: dit(x.t),
      id: 'cz-toi' + i,
      html:
        '<p>' +
        dit(x.gain) +
        '</p>' +
        ((x.etapes || []).length ? '<ol class="cz-et">' + x.etapes.map((t) => '<li>' + dit(t) + '</li>').join('') + '</ol>' : '') +
        (x.vers
          ? '<div class="d-boutons"><button type="button" class="d-bt fort" data-act="cz-aller" data-k="' +
            B().esc(x.vers) +
            '"><span>' +
            dit(x.bouton || 'Ouvrir') +
            '</span></button></div>'
          : '')
    });
  }
  Object.assign(NEO.ACTES, {
    'cz-quoi': (b) => {
      const k = b.dataset.k;
      if (k !== S.quoi) montrer(k);
    },
    'cz-filtre': (b) => {
      S.f = b.dataset.k;
      S.n = PAS;
      refaire('.cz-f button.on');
    },
    'cz-plus': () => {
      const a = S.n;
      S.n += 3 * PAS;
      refaire();
      const L = document.querySelectorAll('#cz-liste .n-ligne');
      if (L[a]) L[a].focus({preventScroll: true});
    },
    'cz-fiche': (b) => ficheLigne(+b.dataset.k),
    'cz-note': (b) => ficheNote(+b.dataset.k),
    'cz-toi': (b) => ficheToi(+b.dataset.k),
    'cz-phase': (b) => {
      const p = ((resume() || {}).phases || [])[+b.dataset.k];
      if (!p) return;
      if (p.vers) {
        montrer(p.vers, p.filtre);
        versListe();
      } else
        NEO.feuille({
          titre: dit(p.nom),
          id: 'cz-ph' + b.dataset.k,
          html: '<p>' + dit(p.t) + '</p>' + (p.long || []).map((t) => '<p>' + dit(t) + '</p>').join('')
        });
    },
    'cz-version': (b) =>
      NEO.fermer(() => {
        montrer('defauts', '', 'version ' + b.dataset.k);
        versListe();
      }),
    'cz-aller': (b) => {
      const [d, a] = b.dataset.k.split('/');
      NEO.fermer(() => NEO.dossier(d, a));
    }
  });
  document.addEventListener('input', (ev) => {
    if (ev.target.id !== 'cz-q') return;
    S.q = ev.target.value;
    S.n = PAS;
    refaire();
  });

  /* ---------- « où en est l'agent ? » ---------- */
  const C = window.CERVEAU,
    A = NEO.autrement;
  if (!C || !A) return;
  const milliers = (x) => String(Math.round(+x || 0)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  C.REP.chantier = (c) => {
    const r = resume(),
      act = ['Voir le chantier', 'mo-vers', 'data-e="agent" data-b="chantier"'];
    // le fichier arrive : la carte, elle, l'attendra
    if (!r)
      return {
        gros: null,
        court: '',
        phrase: "Tout est dans la carte « Le chantier », dans l'espace Agent.",
        notes: [],
        act,
        ops: [],
        suites: [],
        n: 0
      };
    const F = r.phases.filter((p) => p.fini).length,
      n = r.phases.length,
      T = r.toi || [],
      N = r.nombres || {},
      bas = (r.notes || []).filter((x) => x.note < BON).sort((p, q) => p.note - q.note),
      petit = (t) => dit(t.charAt(0).toLowerCase() + t.slice(1)),
      ou = F === n ? 'Les ' + n + ' phases sont finies' : F + ' phases sur ' + n + ' sont finies',
      note = 'Ma note : <b>' + moyenne(r) + ' sur 100</b> en moyenne.',
      compte =
        '<b>' +
        B().plural(N.defauts, 'défaut') +
        '</b> trouvés et corrigés, ' +
        N.idees +
        ' idées sur ' +
        N.idees200 +
        ' construites, ' +
        milliers(N.verifications) +
        ' vérifications qui repassent avant chaque mise en ligne.',
      dessous = bas.length ? 'Sous ' + BON + ' : ' + B().etListe(bas.map((x) => petit(x.nom) + ' (' + x.note + ')')) + '.' : '',
      toi = T.length ? B().etListe(T.map((x) => petit(x.t))) : '',
      // chaque question a sa réponse en tête : ce qui est fini, ce qui reste, les défauts, la note
      X = {
        defauts: [B().plural(N.defauts, 'défaut'), compte, [ou + '. ' + note, dessous]],
        note: [moyenne(r) + ' sur 100', '<b>' + moyenne(r) + ' sur 100</b> en moyenne, partie par partie.', [dessous, compte]],
        reste: [
          T.length ? B().plural(T.length, 'chose') + ' de ton côté' : 'rien',
          T.length
            ? '<b>De mon côté, ' + (F === n ? 'plus rien de prévu' : B().plural(n - F, 'phase')) + '.</b> Du tien : ' + toi + '.'
            : '<b>Plus rien.</b> ' + ou + '.',
          [dessous, compte]
        ],
        fini: [
          F === n ? 'oui' : 'pas encore',
          '<b>' + (F === n ? 'Oui' : 'Pas encore') + '.</b> ' + ou + '. ' + note,
          [compte, dessous, toi && 'Ce qui ne peut venir que de toi : ' + toi + '.']
        ]
      }[c.sous] || [
        moyenne(r) + ' sur 100',
        '<b>' + ou + '.</b> ' + note,
        [compte, dessous, toi && 'Ce qui ne peut venir que de toi : ' + toi + '.']
      ];
    return {gros: null, court: X[0], phrase: X[1], notes: X[2].filter(Boolean), act, ops: [], suites: [], n: 0};
  };
  const O = A.outils,
    SUJET =
      '(?:l agent|cet agent|mon agent|la page|cette page|ma page|le site|le chantier|ce chantier|ton travail|le travail|tout ca|l appli|le projet de l agent)';
  const sousDe = (t) =>
    /\b(?:defauts|bugs|erreurs)\b/.test(t)
      ? 'defauts'
      : /\b(?:note|te (?:donnes|mets))\b/.test(t)
        ? 'note'
        : /\b(?:reste|manque)\b/.test(t)
          ? 'reste'
          : /\b(?:fini\w*|termine\w*|pretee?|prete?|acheve\w*|au point)\b/.test(t)
            ? 'fini'
            : '';
  O.R.unshift(
    ...[
      new RegExp(
        '^(?:alors |bon |et |du coup )*(?:(?:il |elle |tu |t |on )?en (?:est|es) )?(?:ouu?) (?:en )?(?:est|es|sont|en est|en es)?(?: tu| on| t il| t elle)?(?: avec| de| sur)? ?' +
          SUJET +
          '(?: (?:la|maintenant|au juste|exactement))?$'
      ),
      new RegExp(
        '^(?:alors |bon |et |du coup )*(?:tu |t |on |il |elle )?(?:en )?(?:est|es) (?:rendue? )?ouu? (?:avec|dans|sur|de) ' + SUJET + '$'
      ),
      new RegExp(
        '^(?:(?:c est )?quand (?:est ce que |que )?|est ce que )?(?:' +
          SUJET.slice(3, -1) +
          ') (?:il |elle |c )?(?:est|sera|serait|est ce)(?: il| elle| t il| t elle)?(?: quand)? (?:bientot |vraiment |enfin |deja )?(?:finie?|terminee?|pretee?|acheve?e?|operationnel(?:le)?|au point)(?: quand)?(?: (?:et|ou) .{3,60})?$'
      ),
      new RegExp(
        '^(?:(?:c est )?quand |dans combien de temps |tu (?:auras |vas )|(?:est ce que )?tu as )(?:est ce que |que )?(?:tu (?:auras |vas |as )?)?(?:bientot |enfin |deja )?(?:finis|finir|fini|termine|terminer) (?:avec )?' +
          SUJET +
          '$'
      ),
      new RegExp(
        '^(?:est ce que )?' +
          SUJET +
          ' (?:il |elle |ca )?(?:marche|fonctionne|tourne|avance)(?: bien| vraiment| correctement| comme il faut)?$'
      ),
      new RegExp('^(?:est ce que )?(?:tu as|t as|as tu|c est) (?:bientot |enfin |deja )?(?:fini|termine) (?:avec )?' + SUJET + '$'),
      new RegExp(
        '^(?:qu est ce qu il|il|qu est ce qui|quoi) (?:te |nous )?(?:reste|manque)(?: t il)?(?: (?:quoi|encore|a faire|a finir))* (?:sur|dans|a|pour) ' +
          SUJET +
          '$'
      ),
      // « t'en es où ? », « c'est bon, tu as fini ? » : personne d'autre que lui n'est là
      /^(?:alors |bon |et |du coup |sinon )*(?:(?:tu |t |on )?(?:en (?:est|es|sont)|est|es) (?:rendue? )?ouu?|ouu? (?:tu |t |on )?(?:en )?(?:est|es)(?: tu)?)(?: (?:la|maintenant|au juste|exactement|toi|dans (?:ton|le) (?:travail|boulot|truc)))*(?: (?:c est bon |ca y est )?(?:tu (?:as|a)|t as|t a|as tu) (?:tout |bientot |enfin )?(?:fini\w*|termine\w*))?$/,
      /^(?:alors |bon |et |du coup )*(?:c est bon |ca y est |est ce que )?(?:tu (?:as|a|auras|avances?)|t as|t a|as tu|c est) (?:tout |bientot |enfin |deja |bien )?(?:fini\w*|termine\w*|avance)(?: (?:quand|ton (?:travail|boulot|truc)|ou pas|ou quoi|la))?$/,
      /^(?:voir |montre(?: moi)? |ouvre )?(?:le |ton )chantier$|^(?:combien de|quels?|tous les) (?:defauts|bugs|erreurs) (?:tu as |t as |as tu |ont ete |sont )?(?:corriges?|trouves?|repares?)$|^(?:quelle|combien) (?:est |c est )?(?:ta |de |la )?note (?:tu te donnes|tu te mets|de (?:l agent|la page|chaque partie))$|^tu te (?:donnes|mets) (?:quelle note|combien)$/
    ].map((re) => [
      re,
      (m, q) =>
        resume() || NEO.capteur.enRoute('chantier/resume') ? {cadre: O.cadre({q, s0: C.norm(q), m: 'chantier', sous: sousDe(m[0])})} : null
    ])
  );
  // le résumé (3 Ko) se charge quand la page ne fait rien : la question a sa réponse avant même que la carte s'ouvre
  if (NEO.avances)
    NEO.avances.push([
      'le chantier',
      function* () {
        resume();
        yield;
      },
      9
    ]);
  NEO.chantier = {resume, listes, montrer, moyenne, S};
})();
