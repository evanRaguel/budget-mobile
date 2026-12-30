'use strict';
/* Lot 6 de ta page budget : la fin de l'audit. Agenda (.ics) avec toutes tes dates, fiches de paie lues sur ton appareil
   et vérifiées, budget à deux. Même moteur que app.js (window.BUDGET), plus.js et plus4.js. */
(() => {
  const PLUS = (window.BUDGET_PLUS = window.BUDGET_PLUS || []);
  let B = null,
    A = null,
    A4 = null,
    CUR = null;
  const $ = (id) => document.getElementById(id);
  const uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const maj1 = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());

  /* ================= 1. agenda : toutes tes dates dans l'agenda de ton téléphone ================= */
  const oct = (s) => new TextEncoder().encode(s).length;
  // une ligne iCalendar fait au plus 75 octets : la suite commence par une espace (RFC 5545)
  function plier(l) {
    const out = [];
    let cur = '';
    for (const c of l) {
      if (oct(cur + c) > (out.length ? 74 : 75)) {
        out.push(cur);
        cur = '';
      }
      cur += c;
    }
    out.push(cur);
    return out.join('\r\n ');
  }
  const echap = (s) =>
    String(s == null ? '' : s)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  const d8 = (iso) => iso.replace(/-/g, '');
  // rappel : la veille à 9 h pour un paiement ou une paye, une semaine avant pour une offre ou une fin de contrat
  const RAPPEL = {
    paiement: '-PT15H',
    prelevement: '-PT15H',
    paye: 'PT9H',
    action: '-PT15H',
    offre: '-P6DT15H',
    renouvellement: '-P6DT15H',
    contrat: '-P13DT15H'
  };
  function datesAgenda(M, o) {
    o = o || {};
    const fin = B.addDays(M.today, 366),
      L = A4.toutesDates(M)
        .filter((x) => x.type !== 'paye' && x.date <= fin)
        .map((x) => Object.assign({}, x));
    // les payes attendues, mois par mois (date la plus tardive, comme partout sur la page)
    let m = M.payMois;
    for (let i = 0; i < 12; i++) {
      const d = i ? M.payeLe(m) : M.payDate;
      if (d >= M.today && d <= fin)
        L.push({date: d, type: 'paye', texte: 'Paye attendue au plus tard', montant: M.salaireMois(m), note: 'net prévu'});
      m = B.nextM(m);
    }
    if (o.prelevements !== false) {
      const par = {};
      B.obligations(M, M.today, fin)
        .filter((x) => x.type === 'fixe' || x.type === 'prevu')
        .forEach((x) => {
          (par[x.date] = par[x.date] || []).push(x);
        });
      Object.keys(par).forEach((d) => {
        const T = par[d],
          tot = B.r2(B.sum(T, (x) => x.montant));
        L.push({
          date: d,
          type: 'prelevement',
          texte: T.map((x) => x.nu || x.label).join(', '),
          montant: -tot,
          note: T.map((x) => (x.nu || x.label) + ' ' + B.eur(x.montant) + (x.sure ? '' : ' (date estimée)')).join('\n')
        });
      });
    }
    return L.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));
  }
  const cle = (x) => {
    const k =
      x.type === 'paye' || x.type === 'prelevement'
        ? x.type + x.date.slice(0, 7) + (x.type === 'prelevement' ? x.date.slice(8) : '')
        : x.type + x.texte;
    return x.type + '-' + B.hash(k).toString(36) + '-' + x.date.slice(0, 7);
  };
  function ics(M, o) {
    const L = datesAgenda(M, o),
      st = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    const T = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Page budget//Agenda//FR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Budget',
      'X-WR-TIMEZONE:' + B.TZ
    ];
    const titre = (x) =>
      x.type === 'paye'
        ? 'Paye : ' + B.eur0(x.montant)
        : x.type === 'action'
          ? 'À faire : ' + x.texte
          : x.montant != null && x.type !== 'offre'
            ? B.eur(Math.abs(x.montant)) + ' : ' + x.texte
            : x.texte;
    L.forEach((x) => {
      T.push(
        'BEGIN:VEVENT',
        'UID:' + cle(x) + '@budget-mobile',
        'DTSTAMP:' + st,
        'DTSTART;VALUE=DATE:' + d8(x.date),
        'DTEND;VALUE=DATE:' + d8(B.addDays(x.date, 1)),
        'SUMMARY:' + echap(titre(x).slice(0, 180)),
        'DESCRIPTION:' + echap([x.texte, x.note, 'Calculé par ta page budget le ' + B.fj(M.today) + '.'].filter(Boolean).join('\n')),
        'CATEGORIES:Budget',
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:' + echap(titre(x).slice(0, 180)),
        'TRIGGER:' + (RAPPEL[x.type] || '-PT15H'),
        'END:VALARM',
        'END:VEVENT'
      );
    });
    T.push('END:VCALENDAR');
    return {texte: T.map(plier).join('\r\n') + '\r\n', liste: L};
  }
  async function sortirAgenda(M, o, partage) {
    const R = ics(M, o),
      f = new File([R.texte], 'budget.ics', {type: 'text/calendar'});
    if (partage && navigator.canShare && navigator.canShare({files: [f]})) {
      try {
        await navigator.share({files: [f], title: 'Mes dates budget'});
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    const u = URL.createObjectURL(f),
      a = document.createElement('a');
    a.href = u;
    a.download = 'budget.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  function renderAgenda(M) {
    const el = A.card('avenir', 'p6-agenda', {wide: true, after: '#p4-dates'}),
      L = datesAgenda(M),
      nb = (t) => L.filter((x) => x.type === t).length;
    const tot = {
      paye: nb('paye'),
      prel: nb('prelevement'),
      paie: nb('paiement'),
      autre: L.length - nb('paye') - nb('prelevement') - nb('paiement')
    };
    el.innerHTML =
      '<h2>Ton budget dans ton agenda' +
      A.why('agenda') +
      '</h2><p class="note">' +
      L.length +
      ' dates sur les 12 prochains mois, avec un rappel avant chacune : ' +
      tot.paye +
      ' payes, ' +
      tot.prel +
      ' jours de prélèvement, ' +
      tot.paie +
      ' paiements et dettes, ' +
      tot.autre +
      ' offres, actions et fins de contrat.</p>' +
      '<label class="chk" style="border:0"><input type="checkbox" id="p6a-p" checked><span>Mettre aussi les prélèvements habituels</span></label>' +
      '<div class="chips"><button type="button" class="on" id="p6a-b">Ajouter à mon agenda</button><button type="button" id="p6a-s">Partager le fichier</button></div><p class="mini">Rien n\'est publié : le fichier est fabriqué sur ton appareil. Refais-le quand tes dates changent, chaque date garde son identifiant.</p>';
    const o = () => ({prelevements: $('p6a-p').checked});
    $('p6a-b').onclick = () => sortirAgenda(CUR, o(), false);
    $('p6a-s').onclick = () => sortirAgenda(CUR, o(), true);
  }

  /* ================= 2. fiches de paie : lues sur ton appareil, seuls les chiffres sont gardés ================= */
  let PDFJS = null;
  async function lirePDF(buf) {
    if (!PDFJS) {
      PDFJS = await import(new URL('lib/pdf.min.mjs', document.baseURI).href);
      PDFJS.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.mjs', document.baseURI).href;
    }
    const doc = await PDFJS.getDocument({data: buf, isEvalSupported: false}).promise,
      lignes = [];
    for (let p = 1; p <= Math.min(doc.numPages, 4); p++) {
      const c = await (await doc.getPage(p)).getTextContent(),
        par = [];
      c.items.forEach((it) => {
        if (!it.str || !it.str.trim()) return;
        const y = it.transform[5],
          x = it.transform[4];
        let l = par.find((q) => Math.abs(q.y - y) < 3);
        if (!l) {
          l = {y, t: []};
          par.push(l);
        }
        l.t.push([x, it.str, it.width || 0]);
      });
      par
        .sort((a, b) => b.y - a.y)
        .forEach((l) =>
          lignes.push(
            l.t
              .sort((a, b) => a[0] - b[0])
              .map((x) => x[1])
              .join('  ')
              .replace(/\s{3,}/g, '  ')
              .trim()
          )
        );
    }
    return lignes;
  }
  const NB = '-?\\d{1,3}(?:[ \\u00a0\\u202f.]\\d{3})*(?:[.,]\\d{1,4})|-?\\d+(?:[.,]\\d{1,4})?';
  const nbr = (s) => {
    let t = String(s).replace(/[ \u00a0\u202f]/g, '');
    if (/,\d+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\.(?=.*\.)/g, '');
    const v = parseFloat(t);
    return isNaN(v) ? null : Math.round(v * 100) / 100;
  };
  const nus = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const MOISN = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  // lit les lignes d'un bulletin français (modèle officiel « bulletin clarifié » et ses variantes) ; ne garde que des chiffres et la classification
  function lireFiche(lignes) {
    const L = lignes.map((t) => ({t, n: nus(t)})),
      R = {},
      vu = {};
    const nums = (t) => (String(t).match(new RegExp(NB, 'g')) || []).map(nbr).filter((v) => v != null);
    // montant d'une ligne : le dernier nombre à décimales de la ligne, sinon de la ligne suivante
    const mt = (re, non, k, min, max) => {
      for (let i = 0; i < L.length; i++) {
        if (!re.test(L[i].n) || (non && non.test(L[i].n))) continue;
        const apres = L[i].t.slice(Math.max(0, L[i].n.search(re)));
        const c = nums(apres).filter((v) => v >= min && v <= max),
          d = c.length ? c : nums((L[i + 1] || {}).t || '').filter((v) => v >= min && v <= max);
        if (d.length) {
          vu[k] = L[i].t.slice(0, 120);
          return d[d.length - 1];
        }
      }
      return null;
    };
    R.net = mt(/net paye(?! avant)|net a payer(?! avant)|montant net verse/, /avant impot|social/, 'net', 100, 20000);
    R.net_avant_impot = mt(/net a payer avant impot|net paye avant impot/, null, 'net_avant_impot', 100, 20000);
    if (R.net == null) R.net = R.net_avant_impot;
    R.net_social = mt(/montant net social|net social/, null, 'net_social', 100, 20000);
    R.brut = mt(/salaire brut|total brut|remuneration brute|brut total/, /cumul|soumis|plafon/, 'brut', 100, 30000);
    R.net_imposable = mt(/net imposable|net fiscal/, /cumul/, 'net_imposable', 0, 20000);
    const heures = mt(/salaire (de )?base|heures (mensuelles|travaillees)|horaire/, null, 'heures', 60, 220);
    if (heures)
      R.heures = (() => {
        for (const l of L)
          if (/salaire (de )?base|heures (mensuelles|travaillees)|horaire/.test(l.n)) {
            const h = nums(l.t).find((v) => v >= 100 && v <= 180);
            if (h) return h;
          }
        return heures;
      })();
    // période
    for (const l of L) {
      let m = l.n.match(new RegExp('(' + MOISN.join('|') + ')\\s+(20\\d\\d)'));
      if (m && !R.mois) {
        R.mois = m[2] + '-' + String(MOISN.indexOf(m[1]) + 1).padStart(2, '0');
        vu.mois = l.t.slice(0, 120);
      }
      m = l.n.match(/periode.{0,24}?(\d{2})\/(\d{2})\/(20\d\d)/);
      if (m) {
        R.mois = m[3] + '-' + m[2];
        vu.mois = l.t.slice(0, 120);
        break;
      }
    }
    // classification Syntec
    for (const l of L) {
      let m = l.n.match(/position\s*:?\s*(\d(?:\.\d){1,2})/);
      if (m && !R.position) {
        R.position = m[1];
        vu.position = l.t.slice(0, 120);
      }
      m = l.n.match(/coef(?:ficient|f)?\.?\s*:?\s*(\d{2,3})\b/);
      if (m && !R.coefficient) {
        R.coefficient = m[1];
        vu.coefficient = l.t.slice(0, 120);
      }
      m = l.n.match(/\b(etam|ingenieurs? et cadres?|\bic\b|cadre)\b/);
      if (m && !R.statut) R.statut = /etam/.test(m[1]) ? 'ETAM' : 'IC';
    }
    if (!R.position && !R.coefficient) {
      const c = L.find((l) => /classification/.test(l.n));
      if (c) {
        const m = c.n.match(/(\d\.\d(?:\.\d)?)/);
        if (m) R.position = m[1];
      }
    }
    const cg = L.findIndex((l) => /conges|\bcp\b/.test(l.n) && /(acquis|pris|solde|restant)/.test(l.n));
    if (cg >= 0) {
      const v = nums(L[cg].t).filter((x) => x < 60);
      const w = v.length ? v : nums((L[cg + 1] || {}).t || '').filter((x) => x < 60);
      if (w.length >= 3) R.conges = {acquis: w[0], pris: w[1], solde: w[2]};
      else if (w.length) R.conges = {solde: w[w.length - 1]};
    }
    R.mutuelle = L.some((l) => /mutuelle|frais de sante|complementaire sante/.test(l.n) && nums(l.t).some((v) => v > 0));
    R.transport = L.some((l) => /(prime|remb|indemnit).{0,20}(transport|carburant|trajet)/.test(l.n));
    R.titres = L.some((l) => /titres?[- ]restaurant|ticket[s]? restaurant/.test(l.n));
    R.primes = L.filter(
      (l) => /prime|participation|interessement|partage de la valeur|13e? mois/.test(l.n) && !/transport|carburant/.test(l.n)
    )
      .map((l) => ({
        libelle: l.t.replace(new RegExp(NB, 'g'), '').replace(/\s+/g, ' ').trim().slice(0, 60),
        montant: nums(l.t).pop() || null
      }))
      .slice(0, 6);
    Object.keys(R).forEach((k) => {
      if (R[k] == null) delete R[k];
    });
    return {R, vu};
  }
  // SMIC brut mensuel (35 h) de ce mois-là : ton agent tient toute son histoire (mesure « smic »), et la valeur lue ce matin passe devant
  const smicDe = (M, m) => {
    const x = (M.D.mesures || []).find((y) => y.id === 'smic'),
      L = ((x && x.histoire) || []).slice().sort((a, b) => String(a.du).localeCompare(String(b.du))),
      k = L.filter((y) => String(y.du).slice(0, 7) <= m).pop(),
      v = window.MESURES && m >= M.cur ? (window.MESURES.trouver(M, 'smic') || {}).v : null;
    return v || (k ? B.n(k.v) : null);
  };
  // minimum Syntec brut mensuel par position (accord du 26 juin 2024, étendu) : la position 1.1 existe dans les deux grilles, seul le coefficient les sépare
  const MINI = {
    ETAM: {'1.1': 1815, '1.2': 1845, '2.1': 1875, '2.2': 1905, '2.3': 2045, '3.1': 2185, '3.2': 2340, '3.3': 2490},
    IC: {'1.1': 2135, '1.2': 2240, '2.1': 2315, '2.2': 2850, '2.3': 3275}
  };
  const grillesDe = (f, pos) => {
    const k = parseInt(f.coefficient, 10) || 0,
      G = f.statut === 'IC' || (k && k < 240) ? ['IC'] : f.statut === 'ETAM' || k >= 240 ? ['ETAM'] : ['ETAM', 'IC'];
    return G.filter((g) => MINI[g][pos]);
  };
  function controlerFiche(M, f) {
    const C = [],
      add = (ok, t, d, g) => C.push({ok, t, d, gain: g || 0});
    if (f.net && f.mois) {
      const op = M.ops.filter(
        (o) =>
          (o.cat === 'Revenus' || o.cat === 'Salaire') &&
          o.montant > 300 &&
          (o.date.slice(0, 7) === f.mois || o.date.slice(0, 7) === B.nextM(f.mois))
      );
      const e = op.find((o) => Math.abs(o.montant - f.net) < 0.01),
        p = op[0];
      if (e) add(true, 'Le net de ta fiche est arrivé sur ton compte, au centime', B.eur(f.net) + ' le ' + B.fj(e.date));
      else if (p)
        add(
          false,
          'Le net versé ne correspond pas à ta fiche',
          'fiche : ' +
            B.eur(f.net) +
            ', reçu : ' +
            B.eur(p.montant) +
            ' le ' +
            B.fj(p.date) +
            ' (' +
            B.eur(B.r2(p.montant - f.net)) +
            " d'écart). Demande l'explication aux RH."
        );
      else add(null, 'Paye pas encore vue sur ton compte', 'net attendu : ' + B.eur(f.net));
    }
    // le salaire de base, avant les absences : c'est lui que la loi protège
    const base = f.base != null ? f.base : f.brut;
    if (base && f.mois && smicDe(M, f.mois)) {
      const tx = (() => {
          const r = (M.profil.revenus || []).find((x) => String(x.du) <= B.nextM(f.mois) && B.nextM(f.mois) <= String(x.au || '9999'));
          return r && /61 %/.test(r.base || '') ? 0.61 : 0.55;
        })(),
        mini = B.r2(smicDe(M, f.mois) * tx);
      add(
        base >= mini - 0.5,
        base >= mini - 0.5 ? 'Ton brut respecte le minimum du SMIC' : 'Ton brut est sous le minimum légal',
        B.eur(base) + ' brut, minimum ' + Math.round(tx * 100) + ' % du SMIC ' + B.deM(f.mois) + ' = ' + B.eur(mini),
        Math.max(0, B.r2(mini - base))
      );
    }
    if (f.position) {
      const pos = String(f.position).split('.').slice(0, 2).join('.'),
        // la part écrite dans ton contrat, lue par la page
        tx = ((window.MESURES && window.MESURES.paye && window.MESURES.paye(M)) || {}).taux || 0.55,
        G = grillesDe(f, pos),
        m = G.length === 1 && MINI[G[0]][pos],
        nom = (G.length === 1 ? G[0] + ' ' : '') + f.position;
      if (G.length === 2) {
        // rien ne dit de quelle grille il s'agit : les deux réponses, sans choisir
        const c = B.r2(MINI.IC[pos] * tx),
          x = B.r2(c - (base || 0));
        add(
          null,
          'Position ' + f.position + ', sans coefficient : il faut le demander',
          'Coefficient 240 ou 250 (ETAM) : le SMIC est au-dessus, rien ne change. Coefficient 95 ou 100 (cadre) : ton minimum serait ' +
            B.eur(c) +
            ' brut' +
            (x > 0.5 ? ', soit ' + B.eur(x) + ' de plus par mois' : '') +
            '. La lettre pour les RH pose la question.'
        );
      } else if (m) {
        const du = B.r2(m * tx),
          ec = B.r2(du - (base || 0));
        add(
          ec <= 0.5,
          ec > 0.5 ? 'Ta position ' + nom + ' te donne droit à plus' : 'Position ' + nom + ' : ton salaire est au-dessus du minimum Syntec',
          Math.round(tx * 100) +
            ' % du minimum conventionnel (' +
            B.eur0(m) +
            ') = ' +
            B.eur(du) +
            (ec > 0.5
              ? ' : ' + B.eur(ec) + ' brut de plus par mois, avec rappel depuis ton arrivée. La lettre pour les RH est prête.'
              : ''),
          ec > 0.5 ? ec : 0
        );
      } else add(null, 'Position ' + f.position + ' lue', 'pas dans ma grille : montre-la aux RH, la lettre est prête');
    } else if (!f.position && !f.coefficient)
      add(
        null,
        'Classification Syntec absente ou illisible',
        'elle doit figurer sur le bulletin (article R3243-1 du Code du travail) : demande-la aux RH, la lettre est prête'
      );
    add(
      f.mutuelle ? true : false,
      f.mutuelle ? "Mutuelle d'entreprise présente" : "Aucune mutuelle d'entreprise sur ta fiche",
      f.mutuelle
        ? f.mutuelle_employeur
          ? 'payée par ton employeur : ' + B.eur(f.mutuelle_employeur) + " par mois. Demande ta carte si tu ne l'as pas"
          : ''
        : 'ton employeur doit te la proposer et en payer au moins la moitié : la question est dans ta lettre RH'
    );
    (f.lignes || [])
      .filter((l) => l.t === 'absence')
      .forEach((l) => {
        const un = !l.au || l.au === l.du;
        add(
          null,
          'Absence' + (l.motif ? ' pour ' + l.motif : '') + (un ? ' le ' : ' du ') + B.fj(l.du) + (un ? '' : ' au ' + B.fj(l.au)),
          B.eur(-B.n(l.v)) + " retirés. Tu travaillais ? C'est une erreur : demande aux RH de te les rendre"
        );
      });
    if (f.titres)
      add(
        true,
        'Carte resto : ' + f.titres.n + ' repas de ' + B.eur(f.titres.valeur),
        'ta part retirée : ' + B.eur(f.titres.n * f.titres.part) + ', celle de ton employeur : ' + B.eur(f.titres.n * f.titres.employeur)
      );
    if (f.conges && f.conges.solde != null)
      add(
        true,
        'Congés : ' + jrs(f.conges.solde) + ' jours restants',
        f.conges.acquis != null ? jrs(f.conges.acquis) + ' acquis, ' + jrs(f.conges.pris || 0) + ' pris' : ''
      );
    (f.primes || []).filter((p) => p.montant).forEach((p) => add(true, 'Prime lue : ' + p.libelle, B.eur(p.montant)));
    return C;
  }
  const champF = (id, lab, v, ph) =>
    '<div class="f"><label for="' +
    id +
    '">' +
    lab +
    '</label><input type="text" id="' +
    id +
    '" value="' +
    (v == null ? '' : B.esc(String(v).replace('.', id === 'p6f-pos' ? '.' : ','))) +
    '" placeholder="' +
    (ph || '') +
    '"></div>';
  let LU = null;
  function formFiche(f, vu) {
    const m = f.mois || B.prevM(CUR.cur);
    return (
      '<div class="dmg"><div class="f"><label for="p6f-mois">Mois de la fiche</label><input type="month" id="p6f-mois" value="' +
      m +
      '"></div>' +
      champF('p6f-net', 'Net payé (€)', f.net, 'ex. 1234,56') +
      champF('p6f-brut', 'Salaire brut (€)', f.brut, 'ex. 1500,00') +
      champF('p6f-pos', 'Position Syntec', f.position, 'ex. 2.2') +
      champF('p6f-coef', 'Coefficient', f.coefficient, 'ex. 310') +
      champF('p6f-cp', 'Congés restants (jours)', f.conges && f.conges.solde, 'ex. 7,5') +
      '</div>' +
      '<label class="chk" style="border:0"><input type="checkbox" id="p6f-mut"' +
      (f.mutuelle ? ' checked' : '') +
      '><span>Une ligne « mutuelle » ou « frais de santé » apparaît sur la fiche</span></label>' +
      (vu && Object.keys(vu).length
        ? '<p class="mini">Lu dans ton PDF : ' +
          Object.keys(vu)
            .map((k) => '« ' + B.esc(vu[k].replace(/\d{13,15}/g, '…').slice(0, 70)) + ' »')
            .join(' · ') +
          '</p>'
        : '') +
      '<button type="button" id="p6f-ok">Vérifier et enregistrer</button>'
    );
  }
  const jrs = (v) => B.n(v).toLocaleString('fr-FR', {maximumFractionDigits: 2});
  // celles que tu as ouvertes ici, complétées par celles que ton agent a lues
  const ici = () => A.REG.get('fiches', []);
  function fiches() {
    const X = {};
    ici()
      .concat((CUR && CUR.profil && CUR.profil.fiches) || [])
      .forEach((f) => {
        X[f.mois] = Object.assign({}, X[f.mois], f);
      });
    return Object.keys(X)
      .sort()
      .reverse()
      .map((m) => X[m]);
  }
  function renderFiches(M) {
    const el = A.card('conseil', 'p6-fiches', {wide: true, before: '#p-lettres'}),
      F = fiches(),
      paye = (M.payes || [])[M.payes.length - 1];
    let h =
      '<h2>Tes fiches de paie, vérifiées ligne par ligne' +
      A.why('fiches') +
      '</h2><p class="note">Choisis le PDF : il est lu ici, sur ton appareil, et n\'en sort pas. Je garde seulement les chiffres (net, brut, position, congés), jamais ton numéro de sécurité sociale ni ton adresse.</p>';
    h +=
      '<div class="frm4"><input type="file" id="p6f-f" accept="application/pdf" aria-label="Fiche de paie en PDF"><button type="button" class="ghost" id="p6f-main">Saisir à la main</button></div><div id="p6f-form">' +
      (LU ? formFiche(LU.R, LU.vu) : '') +
      '</div>';
    F.forEach((f, i) => {
      const C = controlerFiche(M, f),
        ko = C.filter((c) => c.ok === false).length;
      h += B.det(
        '<b>' +
          maj1(B.fml(f.mois)) +
          '</b><span class="sub">' +
          (ko ? '<span class="neg">' + B.plural(ko, 'point') + ' à régler</span>' : 'tout est en ordre') +
          '</span>',
        f.net ? B.eur(f.net) : '',
        C.map((c) =>
          B.row(
            (c.ok === true
              ? '<span class="pos">✓</span> '
              : c.ok === false
                ? '<span class="neg">✗</span> '
                : '<span class="warnc">?</span> ') + B.esc(c.t),
            c.gain ? '+' + B.eur(c.gain) + '/mois' : '',
            B.esc(c.d || '')
          )
        ).join('') +
          (ici().some((x) => x.mois === f.mois)
            ? '<button type="button" class="lnk" data-del="' + B.esc(f.mois) + '">Retirer cette fiche</button>'
            : '<p class="mini">Lue par ton agent' + (f.lu_le ? ' le ' + B.fj(f.lu_le) : '') + '.</p>'),
        i === 0
      );
    });
    if (!F.length && !LU)
      h +=
        '<p class="note">Aucune fiche enregistrée pour l\'instant.' +
        (paye ? ' Ta dernière paye, ' + B.eur(paye.montant) + ', est arrivée sur ton compte le ' + B.fj(paye.date) + '.' : '') +
        '</p>';
    el.innerHTML = h;
    $('p6f-main').onclick = () => {
      LU = {R: {}, vu: {}};
      renderFiches(CUR);
    };
    $('p6f-f').onchange = async () => {
      const f = $('p6f-f').files && $('p6f-f').files[0];
      if (!f) return;
      $('p6f-form').innerHTML = '<p class="note">Lecture du PDF sur ton appareil…</p>';
      try {
        const L = await lirePDF(await f.arrayBuffer()),
          r = lireFiche(L);
        LU = r;
        if (!r.R.net && !r.R.brut) B.toast('Peu de texte lisible : complète à la main.');
        renderFiches(CUR);
      } catch (e) {
        LU = {R: {}, vu: {}};
        renderFiches(CUR);
        B.toast('PDF illisible ici : complète à la main.');
      }
    };
    if ($('p6f-ok'))
      $('p6f-ok').onclick = () => {
        const v = (id) => {
            const x = nbr($(id).value.trim() || 'x');
            return x;
          },
          mois = $('p6f-mois').value;
        if (!/^\d{4}-\d{2}$/.test(mois) || v('p6f-net') == null) {
          B.toast('Il me faut au moins le mois et le net payé.');
          return;
        }
        const f = Object.assign({}, LU ? LU.R : {}, {
          mois,
          net: v('p6f-net'),
          brut: v('p6f-brut'),
          position: $('p6f-pos').value.trim().replace(',', '.').slice(0, 8),
          coefficient: $('p6f-coef').value.trim().slice(0, 6),
          mutuelle: $('p6f-mut').checked,
          lu_le: M.today
        });
        const cp = v('p6f-cp');
        if (cp != null) f.conges = Object.assign({}, f.conges, {solde: cp});
        Object.keys(f).forEach((k) => {
          if (f[k] == null || f[k] === '') delete f[k];
        });
        A.REG.set(
          'fiches',
          A.REG.get('fiches', [])
            .filter((x) => x.mois !== mois)
            .concat([f])
        );
        LU = null;
        renderFiches(CUR);
        B.toast('Fiche ' + B.deM(mois) + ' vérifiée.');
      };
    el.querySelectorAll('[data-del]').forEach((b) => {
      b.onclick = () => {
        A.REG.set(
          'fiches',
          A.REG.get('fiches', []).filter((x) => x.mois !== b.getAttribute('data-del'))
        );
        renderFiches(CUR);
      };
    });
  }

  /* ================= 3. budget à deux ================= */
  // prénoms et montants viennent de tes données privées, jamais de ce code public
  const fam = () => ((((CUR || {}).D || {}).profil || [])[0] || {}).famille || {},
    AUTRE = () => fam().compagne || "l'autre";
  const DEUX0 = () => {
    const l = CUR ? B.simDefaut(CUR).loyer : null;
    return {
      postes: [{id: 'loyer', nom: 'Loyer', total: null}]
        .map((p) => (l ? Object.assign(p, {moi: l, note: '≈ ' + B.eur0(l) + ", ta part d'après tes réponses"}) : p))
        .concat(
          [
            {id: 'elec', nom: 'Électricité', total: null},
            {id: 'net', nom: 'Internet', total: null},
            {id: 'courses', nom: 'Courses', total: null}
          ],
          fam().fils ? [{id: 'enfant', nom: fam().fils, total: null}] : []
        ),
      part: 50,
      mouvements: []
    };
  };
  const partDe = (D, p) => (p.moi != null ? p.moi : p.total != null ? B.r2((p.total * (p.part != null ? p.part : D.part)) / 100) : null);
  // solde entre vous deux : ce que chacun a avancé pour l'autre (positif = l'autre te doit)
  function soldeDeux(D) {
    return B.r2(
      B.sum(
        D.mouvements.filter((x) => !x.regle),
        (x) => ((x.qui === 'moi' ? 1 : -1) * B.n(x.montant) * (x.qui === 'moi' ? 100 - x.part : x.part)) / 100
      )
    );
  }
  function renderDeux(M) {
    const el = A.card('avenir', 'p6-deux', {wide: true}),
      D = Object.assign(DEUX0(), A.REG.get('deux', {})),
      save = () => {
        A.REG.set('deux', {postes: D.postes, part: D.part, mouvements: D.mouvements});
        renderDeux(CUR);
      };
    const mien = B.r2(B.sum(D.postes, (p) => partDe(D, p) || 0)),
      manque = D.postes.filter((p) => partDe(D, p) == null).length,
      s = soldeDeux(D);
    const M2 = mien ? B.simuler(M, Object.assign(B.simDefaut(M), {loyer: mien})) : null;
    let h =
      '<h2>Budget à deux' +
      A.why('deux') +
      '</h2><p class="note">Vos dépenses communes, séparées de ton argent à toi. Prêt pour votre départ : remplis les montants quand vous les connaissez, je calcule ta part et ce que ça change pour toi.</p>';
    h +=
      '<div class="sl"><label for="p6d-part"><span>Ta part par défaut</span><b id="p6d-pv">' +
      D.part +
      ' %</b></label><input type="range" id="p6d-part" min="0" max="100" step="5" value="' +
      D.part +
      '"></div>';
    h += D.postes
      .map(
        (p) =>
          '<div class="row"><span class="l">' +
          B.esc(p.nom) +
          '<span class="sub">' +
          B.esc(p.note || (p.total != null ? 'total ' + B.eur0(p.total) : 'montant à remplir')) +
          '</span></span><span class="r"><input type="text" inputmode="decimal" data-p="' +
          B.esc(p.id) +
          '" value="' +
          (p.total != null ? p.total : '') +
          '" placeholder="total" style="width:92px;min-height:44px;text-align:right;padding:8px" aria-label="Montant total : ' +
          B.esc(p.nom) +
          '"> <b style="display:inline-block;min-width:64px">' +
          (partDe(D, p) == null ? '?' : B.eur0(partDe(D, p))) +
          '</b></span></div>'
      )
      .join('');
    h +=
      '<div class="frm"><input id="p6d-n" type="text" maxlength="40" placeholder="Autre dépense commune (ex. assurance logement)"><input id="p6d-m" type="text" inputmode="decimal" placeholder="Total"><button type="button" id="p6d-a">Ajouter</button></div>';
    h +=
      '<div class="msg" style="margin-top:10px"><b>Ta part : ' +
      B.eur0(mien) +
      ' par mois</b>' +
      (manque ? ' (' + B.plural(manque, 'poste') + ' sans montant, donc ' + (manque > 1 ? 'pas comptés)' : 'pas compté)') : '') +
      '.' +
      (M2
        ? ' À partir ' +
          B.deM(B.simDefaut(M).depart === 'jamais' ? '2027-06' : B.simDefaut(M).depart) +
          ', le point le plus bas de ton compte ' +
          ((av, ap) =>
            Math.round(av) === Math.round(ap)
              ? 'ne bouge pas (' + B.eur0(av) + ') : la page comptait déjà cette somme.'
              : 'passe de ' + B.eur0(av) + ' à ' + B.eur0(ap) + '.')(
            B.trajMin(M.traj, M.traj.months[0]).v,
            B.trajMin(M2.traj, M2.traj.months[0]).v
          )
        : '') +
      '</div>';
    h +=
      '<h3>Qui doit quoi</h3><p class="note">Note une dépense commune payée par l\'un de vous deux : je tiens le compte.</p><div class="dmg"><div class="f"><label for="p6d-q">Payé par</label><select id="p6d-q"><option value="moi">toi</option><option value="elle">' +
      B.esc(AUTRE()) +
      '</option></select></div><div class="f"><label for="p6d-mt">Montant (€)</label><input type="text" inputmode="decimal" id="p6d-mt" placeholder="ex. 64,20"></div><div class="f full"><label for="p6d-l">Pour quoi</label><input type="text" id="p6d-l" maxlength="60" placeholder="ex. courses de la semaine"></div></div><button type="button" class="ghost" id="p6d-ok" style="margin-top:8px">Noter</button>';
    h +=
      '<div class="row tot"><span class="l">' +
      (Math.abs(s) < 0.01 ? 'Vous êtes quittes' : s > 0 ? B.esc(AUTRE()) + ' te doit' : 'Tu dois à ' + B.esc(AUTRE())) +
      '</span><span class="r">' +
      B.eur(Math.abs(s)) +
      '</span></div>';
    if (D.mouvements.length)
      h +=
        B.det(
          'Les ' + Math.min(D.mouvements.length, 30) + ' dernières dépenses communes',
          '',
          D.mouvements
            .slice(-30)
            .reverse()
            .map((x) =>
              B.row(
                B.esc(x.quoi || 'Dépense commune') + (x.regle ? ' ' + B.pill('réglé', 'mut') : ''),
                B.eur(B.n(x.montant)),
                B.fj(x.date) +
                  ' · payé par ' +
                  (x.qui === 'moi' ? 'toi' : B.esc(AUTRE())) +
                  ' · ta part ' +
                  x.part +
                  ' % <button type="button" class="lnk" data-x="' +
                  B.esc(x.id) +
                  '">retirer</button>'
              )
            )
            .join('')
        ) + (Math.abs(s) >= 0.01 ? '<button type="button" class="ghost" id="p6d-r">Marquer comme réglé</button>' : '');
    el.innerHTML = h;
    $('p6d-part').oninput = () => {
      $('p6d-pv').textContent = $('p6d-part').value + ' %';
    };
    $('p6d-part').onchange = () => {
      D.part = +$('p6d-part').value;
      save();
    };
    el.querySelectorAll('[data-p]').forEach((i) => {
      i.onchange = () => {
        const p = D.postes.find((x) => x.id === i.getAttribute('data-p')),
          v = i.value.trim() ? nbr(i.value) : null;
        p.total = v;
        if (v != null) {
          delete p.moi;
          delete p.note;
        }
        save();
      };
    });
    $('p6d-a').onclick = () => {
      const nom = $('p6d-n').value.trim(),
        v = nbr($('p6d-m').value || 'x');
      if (!nom) {
        B.toast('Donne un nom à cette dépense.');
        return;
      }
      D.postes.push({id: uid(), nom, total: v});
      save();
    };
    $('p6d-ok').onclick = () => {
      const v = nbr($('p6d-mt').value || 'x');
      if (!v || v <= 0) {
        B.toast('Il me faut le montant.');
        return;
      }
      D.mouvements.push({
        id: uid(),
        date: CUR.today,
        qui: $('p6d-q').value,
        montant: v,
        quoi: $('p6d-l').value.trim().slice(0, 60),
        part: D.part
      });
      save();
    };
    if ($('p6d-r'))
      $('p6d-r').onclick = () => {
        D.mouvements.forEach((x) => {
          x.regle = true;
        });
        save();
        B.toast('Compte remis à zéro.');
      };
    el.querySelectorAll('[data-x]').forEach((b) => {
      b.onclick = () => {
        D.mouvements = D.mouvements.filter((x) => x.id !== b.getAttribute('data-x'));
        save();
      };
    });
  }

  /* ================= 4. ta banque en direct (Enable Banking, lecture seule) ================= */
  const EB_URL = 'https://enablebanking.com/cp/applications',
    RETOUR = 'https://evanraguel.github.io/budget-mobile/',
    SEC = () => 'https://github.com/' + B.DEPOT.owner + '/' + B.DEPOT.repo + '/settings/secrets/actions/new';
  let GUET = 0,
    RECU = false;
  async function envoiBanque(type, data) {
    // envoi au robot : rien n'est gardé sur l'appareil
    const id = B.evId(),
      ev = {id, type, at: new Date().toISOString(), data: data || {}, appareil: B.iphone() ? 'iPhone' : 'PC'};
    try {
      const r = await B.gh('/contents/' + B.DEPOT.dir + '/' + id + '.json', {
        method: 'PUT',
        body: JSON.stringify({message: 'Envoi ' + type + ' ' + id, content: B.b64u(JSON.stringify(ev, null, 1)), branch: B.DEPOT.branch})
      });
      return r.ok;
    } catch (e) {
      return false;
    }
  }
  function guetter(avant, fin) {
    // regarde banque/etat.json toutes les 8 s, 4 minutes au plus
    clearInterval(GUET);
    let k = 0;
    GUET = setInterval(async () => {
      k++;
      const ch = await B.lireBanque();
      if (ch && (B.BANQ.etat || {}).maj !== avant) {
        clearInterval(GUET);
        GUET = 0;
        B.refresh();
        if (fin) fin();
      } else if (k >= 30) {
        clearInterval(GUET);
        GUET = 0;
        if (CUR) renderBanque(CUR);
      }
    }, 8000);
  }
  function renderBanque(M) {
    const el = A.card('agent', 'p6-banque', {wide: true, after: '#canal'}),
      E = B.BANQ.etat || {},
      st = E.etat || 'cle_absente',
      att = !!GUET,
      a = (u, t) => '<a href="' + u + '" target="_blank" rel="noopener">' + t + '</a>';
    let h =
      '<h2>Ta banque en direct ' +
      (st === 'relie'
        ? B.pill('reliée', '')
        : st === 'expire' || st === 'cle_refusee' || st === 'erreur'
          ? B.pill('à refaire', 'bad')
          : B.pill('pas encore reliée', 'mut')) +
      A.why('banque') +
      '</h2>';
    if (st === 'relie') {
      const s = ((B.BANQ.ops || {}).soldes || []).find((x) => x.principal),
        j = E.valide_jusqu_au ? B.diffDays(M.today, String(E.valide_jusqu_au).slice(0, 10)) : null;
      h +=
        '<p>Ton compte est lu 4 fois par jour, chaque opération arrive ici toute seule. ' +
        (s ? 'Solde lu : <b>' + B.eur(s.montant) + '</b>, ' + B.fdt(E.dernier) + '.' : '') +
        '</p>' +
        (E.message ? '<div class="msg warn">' + B.esc(E.message) + '</div>' : '') +
        B.row('Nouvelles opérations pas encore rangées par ton agent', String(E.nouvelles || 0)) +
        (j != null
          ? B.row(
              'Accord avec ta banque',
              B.plural(Math.max(0, j), 'jour'),
              'à renouveler avant le ' + B.fj(String(E.valide_jusqu_au).slice(0, 10)) + ' (2 minutes)'
            )
          : '');
      h +=
        '<div class="chips" style="margin-top:8px"><button type="button" id="p6b-lire">' +
        (att ? 'Lecture en cours…' : 'Relire maintenant') +
        '</button><button type="button" id="p6b-go">Renouveler l\'accord</button></div>';
    } else if (st === 'lien' && E.lien && /^https:\/\//.test(E.lien) && Date.now() - Date.parse(E.lien_le || 0) < 50 * 60e3) {
      h +=
        "<p>C'est prêt. Touche le bouton : le site de <b>" +
        B.esc(E.banque || 'ta banque') +
        '</b> s\'ouvre, tu t\'identifies chez elle, et elle te renvoie ici. Je ne vois jamais ton mot de passe.</p><a class="btn" id="p6b-url" href="' +
        B.esc(E.lien) +
        '" rel="noopener">Ouvrir ' +
        B.esc(E.banque || 'ma banque') +
        '</a><p class="mini" style="margin-top:8px">Le lien marche environ une heure. Revenu sur une page sans ton jeton ? Copie le code affiché et colle-le ici :</p><div class="frm4"><input type="text" id="p6b-code" autocomplete="off" placeholder="code de retour" aria-label="Code de retour de ta banque"><button type="button" class="ghost" id="p6b-ok">Valider</button></div>';
    } else {
      if (E.message) h += '<div class="msg ' + (/erreur|refusee|expire/.test(st) ? 'warn' : '') + '">' + B.esc(E.message) + '</div>';
      h +=
        "<p>Aujourd'hui je lis les mails d'alerte de ta banque, et elle n'en envoie pas pour chaque achat. Relié en direct, plus rien à saisir : solde et opérations arrivent seuls, 4 fois par jour. C'est gratuit pour ton propre compte, en lecture seule, par <b>Enable Banking</b>, un établissement agréé.</p>";
      h += B.det(
        '<b>Le faire une fois, 10 minutes, sur ton PC</b>',
        '',
        '<ol class="st5"><li>Crée ton compte sur ' +
          a('https://enablebanking.com/sign-in/', 'enablebanking.com') +
          ' (e-mail seulement, gratuit).</li><li>Dans ' +
          a(EB_URL, 'API applications') +
          ", ajoute une application en « Production » (pas « Sandbox »), laisse le choix proposé pour la clé, colle l'adresse de retour <code>" +
          RETOUR +
          '</code> <button type="button" class="lnk" id="p6b-cp">copier</button> et touche « Register » : un fichier .pem se télécharge.</li><li>Touche « Activate by linking accounts », choisis ' +
          (B.PERSO.banque || 'ta banque') +
          " et relie ton compte : c'est ce qui ouvre l'accès personnel, sans contrat, à tes seuls comptes.</li><li>Ajoute deux secrets dans " +
          a(SEC(), 'ton dépôt privé') +
          " : <code>EB_APP_ID</code> (l'identifiant de l'application) et <code>EB_CLE</code> (tout le contenu du fichier .pem). Ne m'envoie jamais ce fichier.</li><li>Reviens ici et touche « Relier ma banque ».</li></ol>",
        st === 'pret'
      );
      h +=
        '<div class="chips" style="margin-top:8px"><button type="button" class="on" id="p6b-go">' +
        (att ? 'Je prépare le lien…' : 'Relier ma banque') +
        '</button></div>';
    }
    el.innerHTML = h;
    const av = E.maj,
      lancer = async (type, data, ok) => {
        const r = await envoiBanque(type, data);
        if (!r) {
          B.toast('Pas parti : vérifie ta connexion et ton jeton.');
          return;
        }
        B.toast(ok);
        guetter(av);
        renderBanque(CUR);
      };
    if ($('p6b-go'))
      $('p6b-go').onclick = () => {
        if (!GUET)
          lancer('banque_lien', B.PERSO.banque ? {banque: B.PERSO.banque} : {}, 'Demande partie : le lien arrive dans une minute.');
      };
    if ($('p6b-lire'))
      $('p6b-lire').onclick = () => {
        if (!GUET) lancer('banque_lire', {}, 'Lecture demandée : environ une minute.');
      };
    if ($('p6b-ok'))
      $('p6b-ok').onclick = () => {
        const c = $('p6b-code').value.trim();
        if (c) lancer('banque_code', {code: c, state: E.attente}, 'Code envoyé : première lecture en cours.');
      };
    if ($('p6b-cp')) $('p6b-cp').onclick = () => A.copier(RETOUR);
    // retour de la banque dans ce navigateur : le code part tout seul
    const R = B.RETOUR_BQ;
    if (R && !RECU && B.direct()) {
      RECU = true;
      if (R.err) B.toast('Ta banque a refusé ou annulé : ' + R.err.slice(0, 80));
      else {
        B.route('agent');
        lancer('banque_code', {code: R.code, state: R.state}, 'Ta banque a dit oui : première lecture en cours.');
      }
    }
  }

  function preparer(M) {
    B = window.BUDGET;
    A = window.BUDGET_PLUS_API;
    A4 = window.BUDGET_PLUS4_API;
    if (!B || !A || !A4 || !M) return;
    CUR = M;
    Object.assign(A.WHY, {
      banque: () => ({
        t: 'Comment ta banque est lue',
        h: "<p>Par l'accès officiel que la loi européenne (DSP2) impose aux banques, à travers un établissement agréé. L'accord est donné par toi, sur le site de ta banque, pour 180 jours au plus. Tu peux le couper quand tu veux depuis l'espace client de ta banque.</p><p>Le robot tourne dans ton dépôt privé et ne sait que lire : il n'existe aucun ordre de paiement dans son code. Ta clé reste dans les secrets de ton dépôt : ni cette page ni moi ne pouvons la lire.</p><p class=\"note\">Quand tu n'es pas là, une banque accepte 4 lectures par jour : à 7 h 41, 12 h 41, 16 h 41 et 21 h 41.</p>"
      }),
      agenda: () => ({
        t: 'Ce que contient le fichier agenda',
        h: "<p>Tes payes (à la date la plus tardive), tes prélèvements habituels, tes dettes et paiements, les derniers jours des offres, tes actions et tes fins de contrat. Rappel la veille à 9 h, une semaine avant pour une offre, deux semaines avant pour un contrat.</p><p class=\"note\">C'est un fichier standard (.ics), lu par l'agenda de l'iPhone, Google Agenda ou Outlook. Il ne se met pas à jour tout seul.</p>"
      }),
      fiches: () => ({
        t: 'Comment je vérifie ta fiche',
        h: '<p>Quatre contrôles : le net de la fiche est-il arrivé sur ton compte au centime, le brut respecte-t-il le pourcentage du SMIC de ton contrat, ta position Syntec te donne-t-elle droit à plus, la mutuelle est-elle là.</p><p class="note">Une fiche scannée en image ne contient pas de texte : complète alors les cases à la main.</p>'
      }),
      deux: () => ({
        t: 'Comment je partage',
        h: "<p>Ta part de chaque poste = total × ton pourcentage. « Qui doit quoi » = ce que tu as avancé pour l'autre, moins ce que l'autre a avancé pour toi.</p><p class=\"note\">L'effet sur ton compte est calculé avec le même moteur que ton plan : je remplace ton loyer prévu par ta part totale. Rien n'est inventé : un poste sans montant n'est pas compté.</p>"
      })
    });
  }
  // chaque étape dit dans quel écran elle écrit : seul l'écran ouvert est dessiné
  const ETAPES = () => [
    ['avenir', renderAgenda],
    ['conseil', renderFiches],
    ['avenir', renderDeux],
    ['agent', renderBanque]
  ];
  function run(M, v) {
    preparer(M);
    if (!B || !A || !A4 || !M) return;
    ETAPES().forEach((x) => {
      if (v && x[0] !== v) return;
      try {
        B.dansVue(x[0], () => x[1](M));
      } catch (e) {
        console.error('lot 6', x[1].name, e);
      }
    });
  }
  run.avant = preparer;
  PLUS.push(run);
  window.BUDGET_PLUS6_API = {renderBanque, ics, datesAgenda, plier, lireFiche, lirePDF, controlerFiche, soldeDeux, partDe, nbr, DEUX0};
  if (window.__M) run(window.__M);
})();
