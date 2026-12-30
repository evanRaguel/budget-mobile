'use strict';
{
  /* ================= outils ================= */
  const $ = (id) => document.getElementById(id);
  const n = (v) => (typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0);
  const r2 = (x) => Math.round(x * 100) / 100;
  const fmt = new Intl.NumberFormat('fr-FR', {style: 'currency', currency: 'EUR'});
  const fmt0 = new Intl.NumberFormat('fr-FR', {style: 'currency', currency: 'EUR', maximumFractionDigits: 0});
  // une somme qui s'arrondit à zéro n'a pas de signe : jamais « −0 € »
  const signe = (t) => (/[1-9]/.test(t) ? t.replace('-', '−') : t.replace('-', ''));
  const eur = (x) => signe(fmt.format(x || 0));
  const eur0 = (x) => signe(fmt0.format(x || 0));
  const pct = (x) => (Math.round(x * 100) < 0 ? '−' : '') + Math.abs(Math.round(x * 100)) + ' %';
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  const sum = (a, f) => a.reduce((s, x) => s + (f ? f(x) : x), 0);
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const MOISL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const JOURSL = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const TZ = 'America/Guadeloupe';
  // le jour en Guadeloupe, à l'instant ou à l'instant donné
  const todayISO = (t) =>
    new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).format(
      t ? new Date(t) : new Date()
    );
  const dt = (iso) => new Date(iso + 'T12:00:00Z');
  // le numéro d'un jour, et l'inverse, gardés en mémoire : la page compte des jours des centaines de milliers de fois
  const JOURN = new Map(),
    ISON = new Map();
  const jourN = (iso) => {
    let j = JOURN.get(iso);
    if (j === undefined) JOURN.set(iso, (j = Math.floor(dt(iso) / 864e5)));
    return j;
  };
  const isoN = (j) => {
    let iso = ISON.get(j);
    if (iso === undefined) ISON.set(j, (iso = new Date(j * 864e5 + 432e5).toISOString().slice(0, 10)));
    return iso;
  };
  const addDays = (iso, k) => isoN(jourN(iso) + Math.trunc(k));
  const diffDays = (a, b) => jourN(b) - jourN(a);
  const dim = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
  const nextM = (m) => {
    let y = +m.slice(0, 4),
      k = +m.slice(5, 7) + 1;
    if (k > 12) {
      k = 1;
      y++;
    }
    return y + '-' + String(k).padStart(2, '0');
  };
  const prevM = (m) => {
    let y = +m.slice(0, 4),
      k = +m.slice(5, 7) - 1;
    if (k < 1) {
      k = 12;
      y--;
    }
    return y + '-' + String(k).padStart(2, '0');
  };
  const wd = (iso) => dt(iso).getUTCDay();
  const dayOf = (iso) => +String(iso).slice(8, 10);
  const fjs = (iso) => dayOf(iso) + ' ' + MOIS[+iso.slice(5, 7) - 1];
  const fj = (iso) => (dayOf(iso) === 1 ? '1er' : dayOf(iso)) + ' ' + MOISL[+iso.slice(5, 7) - 1];
  const fjj = (iso) => JOURSL[wd(iso)] + ' ' + fj(iso);
  const fm = (m) => MOIS[+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4);
  const fml = (m) => MOISL[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  const deM = (m) => (/^(avr|ao|oct)/.test(fml(m)) ? "d'" : 'de ') + fml(m); // « de mai 2027 », « d'août 2027 »
  const deMois = (m) => deM(m).replace(/ \d{4}$/, ''); // « de mai », « d'août »
  // une heure comme on la dit, à l'heure de Guadeloupe : « 8 h 28 », « 21 h »
  const quelleHeure = (d) =>
    new Date(d)
      .toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit', timeZone: TZ})
      .replace(/^0(?=\d)/, '')
      .replace(':', ' h ')
      .replace(/ h 00$/, ' h');
  // « du 2 au 21 janvier », « du 28 décembre au 3 janvier », « le 5 janvier »
  const duAu = (a, z) =>
    a === z ? 'le ' + fj(a) : 'du ' + (a.slice(0, 7) === z.slice(0, 7) ? fj(a).split(' ')[0] : fj(a)) + ' au ' + fj(z);
  // un texte dit déjà ce montant ou cette date : ne pas le répéter
  const contient = (t, x) => {
    const nu = (s) => String(s || '').replace(/[\s\u00a0\u202f]/g, '');
    return nu(t).indexOf(nu(x)) >= 0;
  };
  const deN = (s) => (/^[aeiouyhàâéèêîôû]/i.test(s) ? "d'" : 'de ') + s, // « de maman », « d'une amie »
    queN = (s) => (/^[aeiouyhàâéèêîôû]/i.test(s) ? "qu'" : 'que ') + s;
  // « a, b et c » ; k : au plus k noms, puis « et 4 autres », jamais une liste coupée par des points de suspension
  const etListe = (L, k) =>
    k && L.length > k + 1
      ? etListe(L.slice(0, k).concat(L.length - k + ' autres'))
      : L.length > 1
        ? L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1]
        : L.join('');
  // une ligne de relevé, telle que la banque l'écrit : tout en majuscules, ou un virement
  const brute = (t) => /^(VIR|PRLV) /.test(t) || !/[a-zà-ÿ]{3}/.test(String(t).replace(/XXXX\w*/g, ''));
  // le nom à l'écran d'une opération : un nom déjà écrit pour toi reste entier, une ligne de relevé devient le nom de l'enseigne
  const clair = (o) => {
    const t = String(o.libelle || '');
    return !brute(t) ? t : window.NEO && window.NEO.joli ? window.NEO.joli(o) : merchant(t);
  };
  // pour chercher : sans accents, en minuscules
  const plat = (s) =>
    String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  // le jour où la banque a compté l'opération : un achat du 27 porté au relevé du mois suivant n'avait pas quitté le compte le 30
  const compteLe = (o) => {
    const m = o.mois || o.date.slice(0, 7),
      j = o.date.slice(0, 7);
    return j === m ? o.date : j < m ? m + '-01' : m + '-' + String(dim(m)).padStart(2, '0');
  };
  // ce qu'il y avait sur le compte au soir d'un jour passé : le même chiffre que sur la ligne du temps, donc que sur tes relevés
  const soldeLe = (M, iso) =>
    r2(
      M.solde -
        sum(
          M.ops.filter((o) => compteLe(o) > iso && o.date <= M.today),
          (o) => o.montant
        )
    );
  // un mois de dépenses normales : charges fixes du mois prochain (assurance comprise) + enveloppes. Coussin, fonds d'urgence, jours d'avance : un seul chiffre
  const moisNormal = (M) => r2((M.proj.rows[1] ? M.proj.rows[1].fixe : sum(M.rec, (r) => r.montant)) + M.proj.budVar);
  // les achats du mois qu'aucune enveloppe ni aucun prélèvement ne prévoyait, par catégorie
  // ce qu'il aurait fallu d'avance pour qu'aucun frais d'incident ne tombe : ton solde, le soir de chaque jour de frais
  function avanceFrais(M) {
    const F = window.BUDGET_PLUS4_API ? window.BUDGET_PLUS4_API.fraisBancaires(M) : null, // le même tri que la fiche des frais : un seul total partout
      L = F ? F.evit : [],
      jours = Array.from(new Set(L.map((o) => o.date))).sort();
    if (!jours.length) return null;
    const bas = jours.map((d) => soldeLe(M, d)),
      creux = Math.min(...bas),
      haut = Math.max(...bas);
    return {F, L, jours, creux, haut, avance: haut < 0 ? Math.ceil(-creux) : 0, rond: haut < 0 ? Math.ceil(-creux / 10) * 10 : 0};
  }
  function horsEnveloppe(M, m) {
    const s = M.stat[m || M.cur],
      connu = new Set((M.D.enveloppes || []).map((e) => e.categorie).concat(M.rec.map((r) => r.cat))),
      G = {};
    ((s && s.ops) || []).forEach((o) => {
      if ((o.k !== 'depense' && o.k !== 'rembachat') || connu.has(o.cat)) return;
      const g = (G[o.cat] = G[o.cat] || {c: o.cat, v: 0, ops: []});
      g.v = r2(g.v - o.montant);
      g.ops.push(o);
    });
    const L = Object.values(G)
      .filter((g) => g.v > 0.5)
      .sort((a, b) => b.v - a.v);
    return {L, tot: r2(sum(L, (g) => g.v))};
  }
  const mdate = (m, d) => m + '-' + String(Math.min(Math.max(d, 1), dim(m))).padStart(2, '0');

  /* --- le calendrier des banques : un virement n'arrive ni le week-end, ni les jours où le système européen des virements est fermé
     (1er janvier, vendredi saint, lundi de Pâques, 1er mai, 25 et 26 décembre : liste publiée par la Banque centrale européenne) --- */
  const PAQUES = {};
  // le dimanche de Pâques (calendrier grégorien, méthode de Meeus)
  function paques(a) {
    if (PAQUES[a]) return PAQUES[a];
    const E = Math.floor,
      g = a % 19,
      s = E(a / 100),
      r = a % 100,
      h = (19 * g + s - E(s / 4) - E((s - E((s + 8) / 25) + 1) / 3) + 15) % 30,
      l = (32 + 2 * (s % 4) + 2 * E(r / 4) - h - (r % 4)) % 7,
      z = h + l - 7 * E((g + 11 * h + 22 * l) / 451) + 114;
    return (PAQUES[a] = mdate(a + '-0' + E(z / 31), (z % 31) + 1));
  }
  function ouvre(iso) {
    const j = iso.slice(5),
      p = paques(+iso.slice(0, 4));
    if (wd(iso) % 6 === 0 || j === '01-01' || j === '05-01' || j === '12-25' || j === '12-26') return false;
    return iso !== addDays(p, -2) && iso !== addDays(p, 1);
  }
  // le k-ième jour ouvré d'un mois ; −1 : le dernier jour ouvré du mois d'avant
  function jourOuvre(m, k) {
    let d = k > 0 ? m + '-01' : addDays(m + '-01', -1);
    for (let reste = Math.abs(k); ; d = addDays(d, k > 0 ? 1 : -1)) if (ouvre(d) && !--reste) return d;
  }
  const ouvreDes = (iso) => (ouvre(iso) ? iso : ouvreDes(addDays(iso, 1)));
  // le jour le plus loin où l'on peut aller en k jours (en arrière si k est négatif), sans compter les fériés qui tombent en semaine :
  // ces jours-là, ta banque ne passe aucun paiement par carte
  function delaiCarte(iso, k) {
    const pas = k < 0 ? -1 : 1,
      compte = (d) => ouvre(d) || wd(d) % 6 === 0;
    for (let reste = Math.abs(k); ; iso = addDays(iso, pas)) if (compte(pas > 0 ? addDays(iso, 1) : iso) && !reste--) return iso;
  }
  // un solde que ta banque donne avant 10 h est celui de la veille au soir ; plus tard, ou recopié par toi, il peut contenir des débits du jour
  const deLaNuit = (s) => !/^(toi|evan)/i.test(String(s.source || '')) && /^0\d/.test(String(s.heure || ''));
  // celui de ton appli, dans la journée : elle retire un paiement par carte dès qu'elle le connaît, le mail attend qu'il soit débité
  const deTonAppli = (s) =>
    !deLaNuit(s) && (/^(toi|evan)|\b(capture|appli|espace client)\b/i.test(String(s.source || '')) || /^[12]/.test(String(s.heure || '')));
  // ta banque lue en direct : son solde du moment, et la liste de tout ce qu'elle a passé
  const enDirect = (s) => s.id === 'banque-direct';
  // quand une opération peut-elle manquer au solde ? « fin » : le dernier matin. Une somme reçue, un virement instantané ou un débit que ton
  // relevé date : seulement le jour même. Un paiement par carte : douze jours, fériés en plus. « des » : le premier jour où elle peut être
  // débitée, quand j'en suis sûr. Un achat annoncé par une alerte ne l'est jamais le jour même, il attend le premier jour ouvré
  const VIREMENT = /^\s*(vir|wero|retrait|prlv|prel|cheque|frais|cotis)/; // tout ce qui n'est pas un paiement par carte
  function passage(t) {
    const quoi = plat(t.libelle),
      fait = String(t.date).slice(0, 10),
      d = String(t.date_banque || t.date).slice(0, 10),
      date = t.source === 'relevé' && d > fait,
      virement = VIREMENT.test(quoi);
    if (n(t.montant) > 0 || date || /\b(wero|vir inst)\b/.test(quoi)) return {d, des: d, fin: d};
    return {d, des: t.source === 'alerte' && d === fait && !virement ? ouvreDes(addDays(d, 1)) : d, fin: delaiCarte(d, 12)};
  }
  // une paye versée à partir du 25 est celle du mois suivant ; avant les fêtes, dès le 15 décembre
  const moisPaye = (iso) => (dayOf(iso) >= (iso.slice(5, 7) === '12' ? 15 : 25) ? nextM(iso.slice(0, 7)) : iso.slice(0, 7));
  // le mois de chacune, dans l'ordre : une deuxième paye dans la seconde moitié d'un mois déjà payé est celle du mois suivant, en avance
  function moisPayes(payes) {
    const pris = new Set();
    return payes.map((o) => {
      let m = moisPaye(o.date);
      if (pris.has(m) && m === o.date.slice(0, 7) && dayOf(o.date) >= 15) m = nextM(m);
      pris.add(m);
      return m;
    });
  }
  // le rang d'une paye : 2 = deuxième jour ouvré de son mois, −1 = dernier jour ouvré du mois d'avant
  function rangPaye(iso) {
    const avant = dayOf(iso) >= 25,
      m = iso.slice(0, 7),
      fin = avant ? mdate(m, 31) : iso;
    let k = 0;
    for (let d = avant ? iso : m + '-01'; d <= fin; d = addDays(d, 1)) if (ouvre(d)) k++;
    return avant ? -Math.max(k, 1) : Math.max(k, 1);
  }
  const estPaye = (o) => o.k === 'revenu' && (o.cat === 'Revenus' || o.cat === 'Salaire') && o.montant > 300;
  /* L'argent des payes de ces mois-là. Une paye peut arriver avant son mois : comptée le mois où elle
     arrive, elle ferait croire que tu gagnes plus. hors : arrivées pendant ces mois, mais faites pour un mois d'après ; avance : l'inverse. */
  function payesPour(M, ms) {
    const L = M.ops.filter(estPaye),
      T = moisPayes(L),
      S = new Set(ms),
      P = L.map((o, i) => ({o, mois: T[i]})),
      hors = P.filter((x) => S.has(x.o.mois) && !S.has(x.mois)),
      avance = P.filter((x) => S.has(x.mois) && !S.has(x.o.mois)),
      pres = P.filter((x) => x.mois !== x.o.mois && (S.has(x.mois) || S.has(x.o.mois))).pop(),
      somme = (Q) => sum(Q, (x) => x.o.montant),
      paye = (x) => 'paye arrivée en avance le ' + fj(x.o.date); // sa date, pas un mois : ta fiche dit celui où tu as travaillé, un compte celui qu'elle fait vivre
    return {
      tot: r2(sum(ms, (m) => (M.stat[m] ? M.stat[m].salaire : 0)) - somme(hors) + somme(avance)),
      plus: r2(somme(avance) - somme(hors)), // ce qu'il faut ajouter à l'argent arrivé ces mois-là
      hors,
      avance,
      // trois façons de le dire : sous une moyenne, sous des mois montrés un par un, en face d'un salaire compté le jour où il arrive
      dit: hors.length
        ? 'Ta ' + paye(hors[0]) + " n'est pas comptée dedans : elle est pour " + MOISL[+hors[0].mois.slice(5) - 1] + '.'
        : '',
      place: pres ? 'Ta ' + paye(pres) + ' est comptée en ' + MOISL[+pres.mois.slice(5) - 1] + '.' : '',
      note: hors.length
        ? 'dont ta ' + paye(hors[0]) + ' : ' + eur(somme(hors))
        : avance.length
          ? 'ta ' +
            paye(avance[0]) +
            ' est comptée en ' +
            (ms.length > 1 ? avance[0].o.mois.slice(0, 4) : MOISL[+avance[0].o.mois.slice(5) - 1])
          : ''
    };
  }
  // entre quel et quel jour ouvré tombent tes quatre dernières payes ; une paye versée bien avant son tour ne dit rien de la suivante
  function rangsDe(payes) {
    const mois = moisPayes(payes),
      L = payes
        .filter((o, i) => mois[i] === o.date.slice(0, 7) || dayOf(o.date) >= 25)
        .slice(-4)
        .map((o) => rangPaye(o.date));
    return L.length ? {tot: Math.min.apply(null, L), tard: Math.max(1, Math.max.apply(null, L))} : {tot: 1, tard: 3};
  }
  const median = (a) => {
    const s = a.slice().sort((x, y) => x - y);
    const k = s.length;
    return k ? (k % 2 ? s[(k - 1) / 2] : (s[k / 2 - 1] + s[k / 2]) / 2) : 0;
  };
  /* --- la date d'un prélèvement ---
     Trois façons de tomber, et je garde celle qui colle le mieux à ses vraies dates passées : le même jour du mois (une carte),
     le même jour reporté au jour ouvré suivant (un prélèvement), le même rang en jours ouvrés (les frais d'une banque). */
  function dateDe(regle, m) {
    if (regle.mode === 'rang') return jourOuvre(m, regle.k);
    const d = mdate(m, regle.k);
    if (regle.mode === 'jour') return d;
    const r = ouvreDes(d);
    return r.slice(0, 7) === m ? r : jourOuvre(nextM(m), -1); // reporté après la fin du mois : son dernier jour ouvré
  }
  const REGLES = {};
  function regleDates(dates) {
    const cle = dates.join();
    if (REGLES[cle]) return REGLES[cle];
    const J = dates.map(dayOf),
      rang = (d) => {
        let k = 0;
        for (let x = d.slice(0, 7) + '-01'; x <= d; x = addDays(x, 1)) if (ouvre(x)) k++;
        return Math.max(1, k);
      },
      K = dates.map(rang),
      jour = [['jour', Math.round(median(J))]],
      report = [],
      rangs = [];
    for (let k = Math.max.apply(null, J); k >= Math.max(1, Math.min.apply(null, J) - 4); k--) report.push(['report', k]);
    for (let k = Math.min.apply(null, K); k <= Math.max.apply(null, K); k++) rangs.push(['rang', k]);
    // payé un samedi ou un dimanche : c'est une carte. À égalité, une carte garde son jour, un prélèvement se reporte.
    const carte = dates.some((d) => !ouvre(d));
    let best = null;
    (carte ? jour.concat(report, rangs) : report.concat(rangs, jour)).forEach(([mode, k]) => {
      const e = sum(dates, (d) => Math.abs(diffDays(dateDe({mode, k}, d.slice(0, 7)), d)));
      if (!best || e < best.e) best = {mode, k, e};
    });
    return (REGLES[cle] = best);
  }
  /* Ses cinq dernières vraies dates, sur six mois (une habitude change), une seule par mois : la plus proche de son prix,
     puis de son jour. Celles que j'ai lues dans un solde sont des estimations, elles ne comptent pas. */
  function regleDe(M, r) {
    const parMois = {};
    M.ops.forEach((o) => {
      const e = Math.abs(-o.montant - r.montant),
        j = Math.abs(dayOf(o.date) - r.jour),
        m = o.date.slice(0, 7);
      if (o.montant >= 0 || o.cat !== r.cat || o.reconnue || o.dictee || e > r.montant * 0.12 || j > 6) return;
      const p = parMois[m];
      if (!p || e < p.e - 0.004 || (e < p.e + 0.004 && j < p.j)) parMois[m] = {d: o.date, e, j};
    });
    const L = Object.keys(parMois)
      .sort()
      .map((m) => parMois[m].d);
    // aucune vraie date (je ne l'ai lu que dans tes soldes) : son jour, ou le jour ouvré suivant
    return L.length ? regleDates(L.filter((d) => diffDays(d, L[L.length - 1]) <= 190).slice(-5)) : {mode: 'report', k: r.jour, e: 0};
  }
  const datePrevue = (r, m) => (r.regle ? dateDe(r.regle, m) : mdate(m, r.jour));
  // une enveloppe fixe toute neuve : son jour, ou le jour ouvré suivant
  const dateEnv = (e, m) => dateDe({mode: 'report', k: Math.round(n(e.jour)) || 5}, m);
  const nieme = (k) => (k === 1 ? '1er' : k + 'e');
  // « le 5 du mois, ou le jour ouvré suivant », « le 4e jour ouvré du mois » ; court : « le 5 du mois »
  const quandRec = (r, court) => {
    const g = r.regle || {mode: 'jour', k: r.jour};
    if (g.mode === 'rang') return 'le ' + nieme(g.k) + ' jour ouvré du mois';
    return 'le ' + (g.k === 1 ? '1er' : g.k) + ' du mois' + (g.mode === 'report' && !court ? ', ou le jour ouvré suivant' : '');
  };
  // le nom d'une échéance, avec son bénéficiaire : jamais deux parenthèses de suite
  const nomDu = (e) =>
    String(e.objet || '') +
    (e.beneficiaire ? (/\)\s*$/.test(e.objet || '') ? '\u00a0· ' + e.beneficiaire : ' (' + e.beneficiaire + ')') : '');
  // une table écrite avec un nom court (« Téléphone ») vaut aussi pour le nom complet de tes données (« Téléphone (ton opérateur) »)
  const parNom = (table, c) => {
    if (Object.prototype.hasOwnProperty.call(table, c)) return table[c];
    const k = Object.keys(table)
      .filter((x) => String(c || '').startsWith(x + ' '))
      .sort((a, b) => b.length - a.length)[0];
    return k ? table[k] : undefined;
  };
  // et dans l'autre sens : les vraies catégories derrière un nom court
  const nomsDe = (court, vues) => Array.from(vues).filter((c) => c === court || String(c).startsWith(court + ' '));
  const plural = (k, s, p) =>
    (Math.abs(k) >= 1000 ? String(k).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') : k) +
    ' ' +
    (Math.abs(k) >= 2 ? p || (/[sx]$/.test(s) ? s : s + 's') : s);
  const dec = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
  /* « Attention : libre de quitter… » : au milieu d'une phrase, la première lettre passe en minuscule.
     Un sigle, une enseigne, une ville, un proche ou le nom d'une piste gardent leur majuscule. */
  const min1 = (s) => {
    s = String(s == null ? '' : s);
    const mot = (/^[A-Za-zÀ-ÿ0-9-]+/.exec(s) || [''])[0],
      pistes = (window.__M && window.__M.D && window.__M.D.veille) || [];
    const nom =
      /^.+[A-ZÀ-Þ]/.test(mot) ||
      Object.keys(PERSO).some((k) => PERSO[k] && String(PERSO[k]).split(' ')[0] === mot) ||
      !!(window.MARCHANDS && window.MARCHANDS.propre && window.MARCHANDS.propre(s)) ||
      pistes.some((v) => v.nom && s.indexOf(v.nom) === 0);
    return nom ? s : s.charAt(0).toLowerCase() + s.slice(1);
  };
  const hash = (s) => {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  };
  const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)', 'var(--c8)'];

  /* ================= règles métier ================= */
  // une dépense d'exception, préparée et payée à part : voyage, mariage, travaux… Les vrais noms viennent de tes données
  const PROJET = /^(projets?|croisi[eè]re|mariage|travaux|d[ée]m[ée]nagement)(?=\s|$)/i,
    PROJETS = [];
  const GROUPES = [
    {
      nom: 'Charges fixes',
      color: 'var(--c1)',
      cats: ['Frais bancaires', 'Abonnements et achats en ligne', 'Loyer', 'Sport'],
      motif: /^(Loyer|Téléphone \(|Assurance |Claude |Apple )/
    },
    {nom: 'Vie courante', color: 'var(--c3)', cats: ['Courses', 'Essence', 'Transports', 'Santé', 'Entretien voiture']},
    {
      nom: 'Plaisirs',
      color: 'var(--c2)',
      cats: [
        'Tabac',
        'Restauration rapide',
        'Sorties et loisirs',
        'Jeux vidéo',
        'Shopping et équipement',
        'Coiffeur et vêtements',
        'Cadeaux'
      ]
    },
    {nom: 'Projets et dettes', color: 'var(--c7)', cats: ['Remboursement']},
    {nom: 'Autres', color: 'var(--c5)', cats: []}
  ];
  // mots personnels (prénom de l'enfant, employeur…) : lus dans la fiche privée, jamais écrits dans ce code public
  const PERSO = {
    enfant: '',
    employeur: '',
    voiture: 'voiture',
    modele: '',
    vie: new Set(),
    proche: 'ta famille',
    banque: '',
    assureur: '',
    operateur: ''
  };
  function lirePerso(D) {
    const pf = (D.profil || [])[0] || {},
      obj = (x) => {
        if (typeof x === 'string')
          try {
            return JSON.parse(x) || {};
          } catch (e) {
            return {};
          }
        return x || {};
      },
      fam = obj(pf.famille);
    PERSO.enfant = String(fam.fils || fam.fille || '').split(/[\s,(]/)[0];
    PERSO.employeur = String(obj(pf.employeur).nom || '');
    PERSO.voiture = String((typeof pf.voiture === 'string' && !/^\s*\{/.test(pf.voiture) ? pf.voiture : obj(pf.voiture).nom) || 'voiture');
    PERSO.modele = String(obj(pf.voiture).modele || '').split(' ')[0];
    // les noms de tes contrats et de tes proches : dans la fiche privée aussi (« mots »)
    const mots = obj(pf.mots);
    ['proche', 'banque', 'assureur', 'operateur'].forEach((k) => {
      if (mots[k]) PERSO[k] = String(mots[k]);
    });
    // chaque catégorie de tes données rejoint son groupe : « Assurance auto (ton assureur) » est une charge fixe, un voyage est un projet
    const vues = new Set((D.enveloppes || []).concat(D.transactions || []).map((x) => x.categorie));
    (D.historique || []).forEach((h) => {
      let L = h.operations;
      if (typeof L === 'string')
        try {
          L = JSON.parse(L);
        } catch (e) {
          L = [];
        }
      (Array.isArray(L) ? L : []).forEach((o) => vues.add(o.categorie));
    });
    vues.forEach((c) => {
      if (!c || GROUPES.some((g) => g.cats.indexOf(c) >= 0)) return;
      if (PROJET.test(c)) {
        PROJETS.push(c);
        GROUPES[3].cats.push(c);
      } else if (GROUPES[0].motif.test(c)) GROUPES[0].cats.push(c);
    });
    PERSO.vie = new Set(
      (D.enveloppes || [])
        .filter((e) => e.type === 'variable' && !GROUPES.some((g) => g.cats.indexOf(e.categorie) >= 0))
        .map((e) => e.categorie)
    );
    if (PERSO.enfant) PERSO.vie.add(PERSO.enfant);
  }
  // une enveloppe variable ou un virement à une personne précise (« Virements à Prénom ») = vie courante
  const groupOf = (c) =>
    GROUPES.find((g) => g.cats.indexOf(c) >= 0) || (PERSO.vie.has(c) || /^Virements à [A-ZÀ-Ý]/.test(c || '') ? GROUPES[1] : GROUPES[4]);
  const QUOTIDIEN = ['Tabac', 'Courses', 'Essence', 'Restauration rapide', 'Sorties et loisirs', 'Transports'];
  const MOIS_MOYEN = 30.4375; // les jours d'un mois moyen : 365,25 ÷ 12
  const REVENUS = ['Revenus', 'CAF', 'Aides', 'Salaire', 'Revenus en plus'];
  const isInterne = (c) => /virement interne/i.test(c || '');
  // argent prêté par un proche : ni un revenu ni une dépense, il se rend (échéances « dette »)
  const isPret = (c) => /^prêt/i.test(c || '');
  function kind(o) {
    if (isInterne(o.cat)) return o.montant > 0 ? 'epargne_in' : 'epargne_out';
    if (isPret(o.cat)) return o.montant > 0 ? 'pret' : 'dette';
    // aides de la CAF et chèques encaissés = de l'argent gagné, pas des achats remboursés
    if (o.montant > 0)
      return REVENUS.indexOf(o.cat) >= 0 || /^aides?\b/i.test(o.cat || '') || o.cat === 'Chèques encaissés' ? 'revenu' : 'rembachat';
    if (o.cat === 'Remboursement') return 'dette';
    if (PROJETS.indexOf(o.cat) >= 0) return 'projet';
    return 'depense';
  }
  /* L'argent qui passe entre tes comptes : une seule règle pour dire d'où il vient, et jamais « ton épargne » sans preuve. Un libellé peut nommer un
     livret. Un Wero part d'un compte courant, dans une autre banque. Un virement à ton nom qui ne dit rien revient du livret tant que tu y avais mis assez
     (à 20 € près : un livret s'ouvre avec un peu d'argent). Le reste vient d'un autre compte à toi : je ne dis pas lequel. */
  function nommerComptes(ops) {
    let livret = 0;
    ops.forEach((o) => {
      if (!isInterne(o.cat)) return;
      const t = ' ' + plat(o.libelle).replace(/[^a-z0-9]+/g, ' ') + ' ';
      o.cote = / (?:livrets?|ldds?|lep|pel|cel|epargne) /.test(t)
        ? 'livret'
        : / wero | (?:depuis|vers) (?:ta|ton) /.test(t)
          ? 'banque'
          : o.montant > 0 && livret > 0 && livret + 20 >= o.montant
            ? 'livret'
            : 'autre';
      if (o.cote === 'livret') livret = r2(livret - o.montant);
    });
  }
  /* Un achat rendu en entier : la même somme est revenue du même endroit, pour le même poste, dans les deux mois. Il reste dans la liste et dans le compte
     des fois, mais l'argent est revenu : il n'est plus jamais « ton plus gros paiement ». Un retour n'efface qu'un achat, le dernier avant lui. */
  function marquerRendus(ops) {
    ops.forEach((r, i) => {
      if (r.k !== 'rembachat') return;
      const min = addDays(r.date, -60);
      let j = i;
      while (j + 1 < ops.length && ops[j + 1].date === r.date) j++; // l'achat et son retour, le même jour : l'ordre du relevé ne dit rien
      for (; j >= 0 && ops[j].date >= min; j--) {
        const o = ops[j];
        if (
          o.rendu ||
          o.montant >= 0 ||
          o.cat !== r.cat ||
          !(o.k === 'depense' || o.k === 'projet') ||
          Math.abs(o.montant + r.montant) > 0.004
        )
          continue;
        if (merchant(o.libelle) !== merchant(r.libelle)) continue;
        o.rendu = r.date;
        break;
      }
    });
  }
  /* Ce que tu as payé à chaque enseigne, la plus chère d'abord : une seule règle pour tous les écrans, celle de la boîte à questions. Ce qu'une enseigne
     t'a rendu est déduit de son total, comme partout ailleurs ; le nombre de fois compte les paiements. */
  function parEnseigne(ops) {
    const G = {};
    ops.forEach((o) => {
      if (!(o.k === 'depense' || o.k === 'projet' || o.k === 'rembachat')) return;
      const nom = merchant(o.libelle),
        g = (G[nom] = G[nom] || {nom, n: 0, v: 0, r: 0, c: {}});
      if (o.montant < 0) g.n++;
      else g.r += o.montant;
      g.v -= o.montant;
      g.c[o.cat] = (g.c[o.cat] || 0) - o.montant;
    });
    return Object.keys(G)
      .map((k) => Object.assign(G[k], {v: r2(G[k].v), r: r2(G[k].r)}))
      .filter((g) => g.n && g.v > 0.004)
      .sort((a, b) => b.v - a.v || (a.nom < b.nom ? -1 : 1));
  }
  const ditRendu = (g, f) => (g.r >= 0.5 ? f(g.r) + ' rendus, déjà déduits' : '');
  // ce qui est venu de tes autres comptes et ce qui y est parti, dans une liste d'opérations, avec les mots pour dire lesquels
  function autresComptes(L) {
    const R = {venu: {livret: 0, banque: 0, autre: 0}, parti: {livret: 0, banque: 0, autre: 0}};
    (L || []).forEach((o) => {
      if (o.cote) R[o.montant > 0 ? 'venu' : 'parti'][o.cote] += Math.abs(o.montant);
    });
    const dire = (x, mots) => {
      const T = Object.keys(mots).filter((k) => x[k] > 0.004);
      return T.map((k) => (T.length > 1 ? eur(x[k]) + ' ' : '') + mots[k]).join(', ');
    };
    return {
      venu: r2(R.venu.livret + R.venu.banque + R.venu.autre),
      parti: r2(R.parti.livret + R.parti.banque + R.parti.autre),
      deLivret: r2(R.venu.livret),
      versLivret: r2(R.parti.livret),
      ditVenu: dire(R.venu, {livret: 'repris sur ton livret', banque: 'depuis ton autre banque', autre: 'depuis un autre compte à toi'}),
      ditParti: dire(R.parti, {livret: 'mis sur ton livret', banque: 'vers ton autre banque', autre: 'vers un autre compte à toi'})
    };
  }
  /* Un Wero à ton nom depuis moins d'un an : tu as un compte dans une autre banque, et rien de ce qui s'y passe n'arrive ici. */
  const autreBanque = (M) => M.ops.some((o) => o.cote === 'banque' && o.date > addDays(M.today, -365));
  /* Un jour sans dépense : une seule règle pour toute la page. Rien n'est sorti de ton compte ce jour-là : ni achat, ni prélèvement, ni projet, ni dette
     rendue (un virement entre tes comptes n'est pas une sortie). Un jour que ta banque n'a pas montré n'est pas connu. Aujourd'hui ne compte que si tu as
     déjà dépensé : sans cela, la journée n'est pas finie, et je ne peux pas dire qu'elle l'est. */
  const estSortie = (v, cat) => v < 0 && !isInterne(cat);
  function joursSans(M, du, au) {
    const J = new Set(M.ops.filter((o) => estSortie(o.montant, o.cat)).map((o) => o.date)),
      debut = M.ops.length ? M.ops[0].date : M.today,
      fin = au < M.connuLe ? au : M.connuLe;
    let n = 0,
      sur = 0,
      encours = false;
    for (let d = du > debut ? du : debut; d <= fin; d = addDays(d, 1)) {
      if (J.has(d)) sur++;
      else if (d === M.today) encours = true;
      else {
        sur++;
        n++;
      }
    }
    return {n, sur, encours};
  }
  /* Le dernier jour compté dans une moyenne par jour : la même règle. Une journée commencée où rien n'est encore sorti n'est pas une journée à zéro. */
  const jourCompte = (M) =>
    M.connuLe === M.today && !M.ops.some((o) => o.date === M.today && estSortie(o.montant, o.cat)) ? addDays(M.today, -1) : M.connuLe;
  /* Une semaine ordinaire, sur les 12 derniers mois : ce que tes achats te coûtent chaque jour en moyenne, remboursements déduits. Les prélèvements
     automatiques sont à part : ils tombent le jour choisi par la banque (ceux du week-end passent plus tard), pas le jour où tu dépenses.
     Projets et dettes non plus : ils ne reviennent pas chaque semaine. */
  const dansLaSemaine = (k, grp) => (k === 'depense' || k === 'rembachat') && grp !== 'Charges fixes';
  function semaineType(M) {
    const z = M.connuLe.slice(0, 7),
      S = [0, 0, 0, 0, 0, 0, 0],
      N = [0, 0, 0, 0, 0, 0, 0];
    let a = z;
    for (let i = 0; i < 11 && a > M.months[0]; i++) a = prevM(a);
    for (let d = a + '-01', fin = jourCompte(M); d <= fin; d = addDays(d, 1)) N[wd(d)]++;
    M.ops.forEach((o) => {
      if (o.mois >= a && o.mois <= z && dansLaSemaine(o.k, groupOf(o.cat).nom)) S[wd(o.date)] -= o.montant;
    });
    const moy = S.map((v, i) => r2(v / Math.max(N[i], 1))),
      haut = moy.indexOf(Math.max(...moy)),
      bas = moy.indexOf(Math.min(...moy));
    // un jour ne se détache que s'il coûte un quart de plus que la moyenne des sept
    const parJour = (J) =>
      r2(
        sum(J, (i) => S[i]) /
          Math.max(
            sum(J, (i) => N[i]),
            1
          )
      );
    return {moy, haut, bas, net: moy[haut] >= (sum(moy) / 7) * 1.25, we: parJour([6, 0]), sem: parJour([1, 2, 3, 4, 5])};
  }

  /* ================= ton accès : un jeton par appareil, et rien d'autre ================= */
  // L'ancien lien chiffré (#k=…) n'existe plus depuis le 22/12/2026 : un appareil qui gardait sa clé l'oublie ici.
  const JETON = /t=(github_pat_[A-Za-z0-9_]{20,})/;
  const ANCIEN_LIEN = (() => {
    const h = location.hash,
      j = h.match(JETON);
    let vu = /[#&]k=[A-Za-z0-9_-]{40,}/.test(h);
    if (vu) history.replaceState(null, '', location.pathname + location.search + (j ? '#t=' + j[1] : ''));
    try {
      vu = vu || localStorage.getItem('budget-k') !== null;
      localStorage.removeItem('budget-k');
    } catch (e) {}
    return vu;
  })();
  // Le jeton arrive par le lien du QR code. Sur un ordinateur il quitte aussitôt l'adresse ;
  // sur l'iPhone il y reste, pour que l'icône de l'écran d'accueil s'ouvre avec lui.
  function getTok() {
    const m = location.hash.match(JETON);
    if (m) {
      poserJeton(m[1]);
      if (!iphone()) history.replaceState(null, '', location.pathname + location.search);
      return m[1];
    }
    return tok();
  }
  function poserJeton(v) {
    try {
      if (localStorage.getItem('budget-tok') === v) return;
      localStorage.setItem('budget-tok', v);
      localStorage.setItem('budget-tok-at', new Date().toISOString().slice(0, 10));
    } catch (e) {}
  }
  // Tes chiffres et tes textes quittent l'appareil. Restent : tes préférences d'affichage et ce qui n'est pas encore parti.
  function oublier(aussiJeton) {
    const gardes = ['neo-pref', 'neo-icone', 'budget-ui', 'bureau-veille', 'phare-veille', 'budget-ev', 'budget-reg', 'budget-reg-base'];
    if (!aussiJeton) gardes.push('budget-tok', 'budget-tok-at');
    try {
      const K = [];
      for (let i = 0; i < localStorage.length; i++) K.push(localStorage.key(i));
      K.filter((k) => !gardes.includes(k)).forEach((k) => localStorage.removeItem(k));
      LS.set(
        'budget-ev',
        evLocal().filter((e) => !e.sent)
      );
    } catch (e) {}
  }
  function retirerJeton() {
    oublier(true);
    history.replaceState(null, '', location.pathname + location.search); // sinon le lien du QR code le remettrait
  }

  /* ---------- l'écran d'accès ---------- */
  const ETAPES_JETON = () =>
    '<ol><li><a href="' +
    TOKEN_URL +
    '" target="_blank" rel="noopener">Ouvre GitHub</a> : la page est déjà remplie.</li>' +
    '<li>À « Repository access », choisis <b>Only select repositories</b>, puis <b class="lk-un">budget-data</b>.</li>' +
    '<li>Tout en bas, touche <b>Generate token</b> et copie le jeton. Il commence par <span class="lk-un">github_pat_</span>.</li>' +
    "<li>Reviens ici et colle-le : la page s'ouvre toute seule.</li></ol>";
  // La banque renvoie parfois dans un autre navigateur que ta page installée : on montre le code à recopier.
  const carteRetourBanque = () =>
    '<div class="msg" id="retourbq"><b>Ta banque a dit oui.</b> Ce navigateur n\'a pas ton jeton : ' +
    "copie ce code, ouvre ta page comme d'habitude, espace Agent, « Ta banque en direct », et colle-le.<br>" +
    '<code id="retourcode">' +
    esc(RETOUR_BQ.code) +
    '</code><br><button type="button" id="retourcp">Copier le code</button></div>';
  // seul : ton jeton est bon, l'écran ne parle pas de lui
  function showLock(motif, essayer, seul) {
    const L = $('lock'),
      tel = iphone() || /Android|Mobile/.test(navigator.userAgent || ''),
      banque = !!(RETOUR_BQ && RETOUR_BQ.code);
    $('app').hidden = true;
    L.hidden = false;
    if (window.ECLAIR) window.ECLAIR.fini();
    if (window.NEO && $('neo')) $('neo').hidden = true;
    const colle = (titre) =>
      '<section><h2><label for="keyin">' +
      titre +
      '</label></h2><input id="keyin" type="password" autocomplete="off" placeholder="github_pat_…">' +
      '<button id="keybtn" type="button">Ouvrir ma page</button><p id="lockinfo" role="status"></p></section>';
    L.innerHTML =
      '<div class="lk">' +
      (banque ? carteRetourBanque() : '') +
      '<h1>Ton budget</h1><p id="lockmsg">' +
      esc(
        motif ||
          (ANCIEN_LIEN
            ? "Ton ancien lien ne sert plus : ses chiffres dataient du 18 décembre. La page s'ouvre maintenant"
            : "Cette page est privée. Elle s'ouvre") +
            (motif ? '' : ' avec ton jeton : une clé faite chez GitHub, gardée sur cet appareil et nulle part ailleurs.')
      ) +
      '</p>' +
      (essayer ? '<button id="lockre" type="button">Réessayer</button>' : '') +
      (seul
        ? ''
        : tel
          ? "<section><h2>Le plus simple : ton PC</h2><p>Ouvre ta page sur ton PC et appuie sur la touche Q. Un code s'affiche : " +
            "vise-le avec l'appareil photo de ton téléphone.</p></section>" +
            colle('Ou colle ton jeton') +
            '<details><summary>Pas encore de jeton ? Crée-le en deux minutes</summary>' +
            ETAPES_JETON() +
            '</details>'
          : colle('Colle ton jeton') +
            '<details open><summary>Pas de jeton pour cet appareil ? Crée-le en deux minutes</summary>' +
            ETAPES_JETON() +
            '</details>') +
      '</div>';
    if (essayer)
      $('lockre').onclick = () => {
        $('lockre').disabled = true;
        $('lockre').textContent = "J'essaie…";
        start();
      };
    if (banque) $('retourcp').onclick = () => copierCode();
    if (window.NEO && window.NEO.porte) window.NEO.porte.ouvrir(L);
    if (seul) return;
    $('keybtn').onclick = ouvrirAvec;
    $('keyin').onkeydown = (e) => {
      if (e.key === 'Enter') ouvrirAvec();
    };
    // un jeton entier collé : la page s'ouvre sans autre geste
    $('keyin').oninput = (e) => {
      if (/^insertFromPaste/.test(e.inputType || '') && /github_pat_[A-Za-z0-9_]{60,}/.test($('keyin').value)) ouvrirAvec();
    };
  }
  function copierCode() {
    const fini = () => {
      $('retourcp').textContent = 'Copié';
    };
    const choisir = () => {
      const r = document.createRange(),
        z = getSelection();
      r.selectNodeContents($('retourcode'));
      z.removeAllRanges();
      z.addRange(r);
    };
    try {
      navigator.clipboard.writeText(RETOUR_BQ.code).then(fini, choisir);
    } catch (e) {
      choisir();
    }
  }
  // le jeton est essayé pour de vrai (lire, écrire) avant d'être gardé
  async function essayerJeton(brut, dire) {
    const v = String(brut)
      .trim()
      .replace(/^.*[#&]t=/, '');
    if (!/^github_pat_[A-Za-z0-9_]{20,}$/.test(v)) {
      dire(
        /^gh[a-z]_/.test(v)
          ? "C'est un jeton classique : il ouvrirait tous tes dépôts. Crée un jeton limité avec les étapes de cette page."
          : v
            ? 'Ce code est incomplet : un jeton commence par github_pat_. Copie-le en entier.'
            : "Colle d'abord ton jeton : il commence par github_pat_."
      );
      return false;
    }
    dire('Test en cours…');
    const r = await testerJeton(v);
    if (!r.ok) {
      dire("Ça n'a pas marché : " + r.why + '.');
      return false;
    }
    poserJeton(v);
    dire('Il marche.');
    return true;
  }
  async function ouvrirAvec() {
    const b = $('keybtn');
    b.disabled = true;
    const bon = await essayerJeton($('keyin').value, (t) => {
      $('lockinfo').textContent = t;
    });
    b.disabled = false;
    if (bon) start();
  }

  /* ================= modèle ================= */
  function buildModel(D) {
    const M = {D};
    lirePerso(D);
    // la veille : une fiche remplacée par une autre ne se montre plus, et « Pour toi : » ne s'écrit qu'une fois
    D.veille = (D.veille || []).filter((v) => !String(v.remplacee_par || '').replace(/[[\]\s"]/g, ''));
    D.veille.forEach((v) => {
      if (/^Pour toi\s*:/i.test(v.pour_toi || '')) v.pour_toi = v.pour_toi.replace(/^Pour toi\s*:\s*(.)/i, (tout, c) => c.toUpperCase());
    });
    M.today = D.today_override || todayISO();
    M.cur = M.today.slice(0, 7);
    M.day = dayOf(M.today);
    // une action qui ne sert plus à rien après une date (une offre finie, un prix du mois) quitte ta liste ce jour-là, pas tes archives
    const actions = (D.actions || []).concat(D.actions_passees || []),
      trop_tard = (a) => !a.fait && !!a.fin && String(a.fin).slice(0, 10) < M.today;
    D.actions = actions.filter((a) => !trop_tard(a));
    D.actions_passees = actions.filter(trop_tard);
    // 1. toutes les opérations (relevés historiques + opérations récentes, sans doublon)
    const hm = new Set((D.historique || []).map((h) => h.mois));
    const ops = [];
    (D.historique || []).forEach((h) =>
      (h.operations || []).forEach((o) =>
        ops.push({date: o.date, mois: h.mois, libelle: o.libelle, montant: n(o.montant), cat: o.categorie || 'Autre', src: 'h'})
      )
    );
    (D.transactions || []).forEach((t) => {
      const mois = String(t.date_banque || t.date).slice(0, 7);
      if (hm.has(mois)) return;
      ops.push({
        date: t.date,
        mois,
        libelle: t.libelle,
        montant: n(t.montant),
        cat: t.categorie || 'À identifier',
        src: 't',
        id: t.id,
        note: t.note,
        precision: t.precision_evan,
        a_confirmer: t.a_confirmer,
        question: t.question,
        dictee: t.source === 'page' || !!t.provisoire,
        reconnue: t.reconnue || '', // lue dans ton solde, sans le détail de la banque
        vue: t.vue || '', // dite par toi, et l'argent est bien parti
        environ: !!t.environ,
        vuLe: t.vuLe || '',
        entre: t.entre || ''
      });
    });
    ops.forEach((o) => {
      o.k = kind(o);
      o.grp = groupOf(o.cat).nom;
    });
    ops.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    nommerComptes(ops);
    if (!D.sim && window.MARCHANDS && window.MARCHANDS.nommer) window.MARCHANDS.nommer(ops);
    marquerRendus(ops);
    M.ops = ops;
    M.months = Array.from(new Set(ops.map((o) => o.mois))).sort();
    if (M.months.indexOf(M.cur) < 0) M.months.push(M.cur);
    // 2. soldes
    const so = (D.soldes || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    M.soldes = so;
    const last = so[so.length - 1] || {};
    M.solde = n(last.solde);
    M.soldeDate = last.date || '';
    M.soldeBanque = last.solde_banque != null ? n(last.solde_banque) : null;
    // jusqu'à quel jour les comptes sont connus : le dernier solde de la banque, ou la dernière opération qu'elle a montrée
    M.vuLe = (D.transactions || [])
      .filter((t) => t.source !== 'page' && !t.provisoire)
      .map((t) => String(t.date_banque || t.date).slice(0, 10))
      .concat(String(M.soldeDate || '').slice(0, 10))
      .reduce((a, d) => (d > a && d <= M.today ? d : a), '');
    if (!M.vuLe) M.vuLe = M.today;
    M.sansNouvelles = diffDays(M.vuLe, M.today);
    M.vieux = M.sansNouvelles >= 3; // la banque écrit chaque jour : trois jours de silence, et mes chiffres ne sont plus ceux du jour
    M.muet = M.vieux ? "ta banque n'a rien envoyé depuis le " + fj(M.vuLe) + ', il y a ' + plural(M.sansNouvelles, 'jour') : '';
    // le dernier jour dont les comptes sont complets : aujourd'hui, ou le dernier que ta banque a montré quand elle se tait.
    // Un rythme, une moyenne, une comparaison s'arrêtent là : au-delà, « rien dépensé » voudrait seulement dire « rien vu ».
    M.connuLe = M.vieux ? M.vuLe : M.today;
    M.vuMois = M.connuLe.slice(0, 7);
    M.vuJour = dayOf(M.connuLe);
    M.jourVu = M.vuMois === M.cur ? M.vuJour : 0; // combien de jours de ce mois-ci je connais
    // banque lue en direct : toutes ses opérations sont connues, donc une saisie sans jumelle n'est pas encore débitée (10 jours au plus)
    const depuisSolde = String(M.soldeDate || '').slice(0, 10),
      desLe = last.id === 'banque-direct' ? addDays(depuisSolde, -10) : depuisSolde;
    M.provisoire = r2(
      sum(
        (D.transactions || []).filter((t) => t.provisoire && String(t.date) >= desLe),
        (t) => -n(t.montant)
      )
    );
    if (M.provisoire) M.solde = r2(M.solde - M.provisoire);
    // 2 bis. audit au centime : fin du dernier mois de l'historique + toutes les opérations depuis, comparé au dernier solde donné par la banque.
    // Écart expliqué par des paiements pas encore débités : ton vrai disponible est le solde calculé.
    M.audit = auditSolde(D, M, hm);
    if (M.audit && M.audit.explique) {
      M.soldeBanque = M.audit.banque !== M.audit.calcule ? M.audit.banque : M.soldeBanque;
      M.provisoire = M.audit.provisoire;
      M.solde = r2(M.audit.calcule - M.audit.provisoire);
      M.soldeCalc = true;
    }
    M.finMois = {};
    // Fin de mois de référence : la chaîne de soldes de l'export CSV de la banque (elle se raccorde au solde réel d'aujourd'hui).
    (D.historique || []).forEach((h) => {
      if (h.solde_fin != null) M.finMois[h.mois] = n(h.solde_fin);
    });
    // Un mois fini que ton relevé n'a pas encore fermé : la fin du mois d'avant, plus tout ce qui est passé depuis. Le dernier solde vu
    // ce mois-là ne suffit pas, il ne sait rien des paiements par carte pas encore débités : il ne sert que si je n'ai aucun relevé.
    const ferme = Object.keys(M.finMois).sort()[0];
    if (ferme)
      for (let m = nextM(ferme); m < M.cur; m = nextM(m))
        if (M.finMois[m] == null)
          M.finMois[m] = r2(
            M.finMois[prevM(m)] +
              sum(
                ops.filter((o) => o.mois === m),
                (o) => o.montant
              )
          );
    if (!ferme)
      so.forEach((s) => {
        M.finMois[String(s.date).slice(0, 7)] = n(s.solde);
      });
    // 3. stats mensuelles
    M.stat = {};
    M.months.forEach((m) => {
      M.stat[m] = {
        m,
        salaire: 0,
        aides: 0,
        extra: 0,
        prets: 0,
        epargneIn: 0,
        epargneOut: 0,
        dep: 0,
        projets: 0,
        dettes: 0,
        cat: {},
        grp: {},
        nb: 0,
        ops: []
      };
    });
    ops.forEach((o) => {
      const s = M.stat[o.mois];
      if (!s) return;
      s.ops.push(o);
      if (o.k === 'revenu') {
        if (o.cat === 'Revenus' || o.cat === 'Salaire') s.salaire += o.montant;
        else if (o.cat === 'Revenus en plus') s.extra += o.montant;
        else s.aides += o.montant;
      } else if (o.k === 'epargne_in') s.epargneIn += o.montant;
      else if (o.k === 'pret') s.prets += o.montant;
      else if (o.k === 'epargne_out') s.epargneOut -= o.montant;
      else if (o.k === 'dette') {
        s.dettes -= o.montant;
        s.grp['Projets et dettes'] = (s.grp['Projets et dettes'] || 0) - o.montant;
      } else if (o.k === 'projet') {
        s.projets -= o.montant;
        s.grp['Projets et dettes'] = (s.grp['Projets et dettes'] || 0) - o.montant;
        s.cat[o.cat] = (s.cat[o.cat] || 0) - o.montant;
      } else {
        s.dep -= o.montant;
        s.cat[o.cat] = (s.cat[o.cat] || 0) - o.montant;
        s.grp[o.grp] = (s.grp[o.grp] || 0) - o.montant;
        if (o.montant < 0) s.nb++;
      }
    });
    // 4. salaire et jour de paye
    const lim = addDays(M.today, -130);
    const sal = ops.filter((o) => estPaye(o) && o.date >= lim);
    M.payes = sal; // les payes reçues depuis quatre mois, la plus récente à la fin
    M.salaire = sal.length ? sal[sal.length - 1].montant : n(D.salaire);
    const jours = sal.slice(-4).map((o) => {
      const d = dayOf(o.date);
      return d >= 25 ? d - dim(o.date.slice(0, 7)) : d;
    });
    M.payMin = jours.length ? Math.min.apply(null, jours) : 0;
    M.payMax = jours.length ? Math.max.apply(null, jours) : 3;
    // la prochaine paye : au même rang que tes dernières, en jours où une banque travaille ; je garde toujours le jour le plus tardif
    const recues = new Set(moisPayes(sal));
    M.payRangs = rangsDe(sal);
    M.payeLe = (m) => jourOuvre(m, M.payRangs.tard);
    M.salaireRecuCeMois = recues.has(M.cur);
    let mp = M.cur;
    while (recues.has(mp)) mp = nextM(mp);
    // elle est en retard si ta banque a parlé après le jour prévu et ne l'a pas montrée : ton argent doit alors tenir trois jours de plus.
    // Sinon je n'en sais rien, et je l'attends pour le jour ouvré suivant.
    const attendre = (p, j) => (j < p ? p : ouvreDes(addDays(j, M.vuLe > p ? 3 : 1)));
    // une paye qui tarde reste attendue ; après 12 jours, je ne compte plus que sur la suivante
    const due = mp;
    M.payPerdue = diffDays(M.payeLe(mp), M.vieux ? M.vuLe : M.today) > 12 ? mp : null;
    if (M.payPerdue) mp = nextM(mp);
    // un silence de plusieurs semaines : le mois de cette paye est fini, je repars de la suivante
    while (attendre(M.payeLe(mp), M.today).slice(0, 7) > mp) {
      M.payPerdue = mp;
      mp = nextM(mp);
    }
    // celles que le silence de ta banque me cache restent dans tes prévisions longues : elles étaient prévues, et rien ne dit qu'elles ont manqué
    M.payCachees = [];
    for (let m = due; M.vieux && M.payPerdue && m <= M.payPerdue; m = nextM(m)) if (M.payeLe(m) > M.vuLe) M.payCachees.push(m);
    M.payMois = mp;
    M.payPrevue = M.payeLe(mp);
    M.payAttendue = M.today >= M.payPrevue; // son jour est venu, et je ne l'ai pas vue
    M.payRetard = M.payAttendue && M.vuLe > M.payPrevue ? diffDays(M.payPrevue, M.today) : 0;
    M.payJour = M.payAttendue && !M.payRetard; // c'est aujourd'hui, ou son jour vient de passer et ta banque n'a rien dit depuis
    M.payDit =
      M.today === M.payPrevue
        ? "est attendue aujourd'hui"
        : 'devait arriver ' + (diffDays(M.payPrevue, M.today) === 1 ? 'hier' : 'le ' + fj(M.payPrevue));
    M.payNom = 'ta paye du ' + fj(M.payPrevue);
    M.payDate = attendre(M.payPrevue, M.today);
    // le jour depuis lequel je compte : aujourd'hui, ou le dernier dont je suis sûr si une paye a pu arriver depuis sans que je la voie
    M.compte = M.vieux ? M.vuLe : M.payJour ? M.payPrevue : M.today;
    M.payTient = attendre(M.payPrevue, M.compte); // jusqu'où doit tenir l'argent que je compte
    // ta banque se tait et une paye a pu arriver sans que je la voie : ton dernier solde reste vrai pour son jour, plus aucune prévision ne tient
    M.aveugle = M.vieux && (M.payAttendue || !!M.payPerdue);
    // la dernière paye qui a pu arriver ainsi, et la phrase qui le dit partout pareil
    M.payDoute = M.aveugle ? M.payPerdue || M.payMois : null;
    M.payDouteLe = M.payDoute ? M.payeLe(M.payDoute) : '';
    M.aveugleDit = M.aveugle ? M.muet + ', et ta paye du ' + fj(M.payDouteLe) + ' a pu arriver depuis' : '';
    M.payDateMin = jourOuvre(mp, M.payRangs.tot);
    if (M.payDateMin <= M.today) M.payDateMin = M.payAttendue ? ouvreDes(addDays(M.today, 1)) : M.payPrevue;
    M.payJusqua = M.payAttendue ? 'en attendant ' + M.payNom : "jusqu'à la paye du " + fj(M.payDate);
    M.payDici = M.payAttendue ? M.payJusqua : "d'ici la paye du " + fj(M.payDate);
    const {tot, tard} = M.payRangs,
      rang = (k) => (k === 1 ? '1er' : k + 'e');
    M.payQuand =
      tot < 0
        ? "entre les derniers jours ouvrés du mois d'avant et le " + rang(tard) + ' jour ouvré du mois'
        : tot === tard
          ? 'le ' + rang(tard) + ' jour ouvré du mois'
          : 'entre le ' + rang(tot) + ' et le ' + rang(tard) + ' jour ouvré du mois';
    // une paye tombée avant son mois ne fait pas la règle : elle se dit à part
    const avant =
      tot < 0
        ? null
        : moisPayes(sal)
            .map((m, i) => ({m, date: sal[i].date}))
            .filter((x) => x.date.slice(0, 7) < x.m)
            .pop();
    M.payHabitude =
      'tes payes arrivent ' + M.payQuand + (avant ? ', sauf celle ' + deMois(avant.m) + ', tombée plus tôt, le ' + fj(avant.date) : '');
    // sans nouvelles de ta banque, je compte depuis le dernier jour connu : ton budget par jour ne grossit pas parce que je ne vois plus rien
    M.joursAvantPaye = Math.max(1, diffDays(M.compte, M.payTient));
    // fiche perso : salaire prévu par mois de versement (contrat, master, embauche)
    const pf = (D.profil || []).find((p) => p.id === 'evan') || (D.profil || [])[0] || {};
    ['revenus', 'faits', 'intouchables', 'regles', 'refus'].forEach((k) => {
      if (typeof pf[k] === 'string') {
        try {
          pf[k] = JSON.parse(pf[k]);
        } catch (e) {
          pf[k] = [];
        }
      }
    });
    // l'aide d'un proche, si ta fiche en parle : un champ « aide_… » avec son état et sa date de fin
    const cleAide = Object.keys(pf).find((k) => /^aide_/.test(k));
    ['employeur', 'contrat', 'formation', 'logement', cleAide].filter(Boolean).forEach((k) => {
      if (typeof pf[k] === 'string') {
        try {
          pf[k] = JSON.parse(pf[k]);
        } catch (e) {
          pf[k] = {};
        }
      }
    });
    M.profil = pf;
    // idées qu'Evan a refusées : une seule source (sa fiche), lue par toute la page. Plus jamais reproposées.
    M.refus = (Array.isArray(pf.refus) ? pf.refus : []).map((r) => {
      let re = null;
      try {
        re = r.mots ? new RegExp(r.mots, 'i') : null;
      } catch (e) {}
      return Object.assign({}, r, {re, ids: Array.isArray(r.ids) ? r.ids : []});
    });
    // une aide finie n'est plus jamais présentée comme actuelle
    M.aide = (cleAide && pf[cleAide]) || {};
    M.aideFinie = /fini/i.test(String(M.aide.statut || ''));
    // ce qu'un scénario ajoute ou retire ce mois-là, à côté du salaire
    M.enPlus = (m) =>
      !D.sim
        ? 0
        : (n(D.sim.extra) && m >= String(D.sim.extraDu || '') && m <= String(D.sim.extraAu || '9999-12') ? n(D.sim.extra) : 0) +
          sum(
            (D.sim.plus || []).filter((x) => m >= x.du && m <= (x.au || '9999-12')),
            (x) => n(x.v) + (x.j ? n(x.j) * dim(m) : 0) // v : par mois ; j : par jour, au vrai nombre de jours du mois
          );
    M.salaireMois = (m) => {
      const r = (pf.revenus || []).find((x) => String(x.du) <= m && m <= String(x.au || '9999-12')),
        sal = r ? n(r.net) : M.salaire;
      return (D.sim && n(D.sim.paye) && m > M.cur && sal < 1500 ? n(D.sim.paye) : sal) + M.enPlus(m);
    };
    // 5. sommes déjà payées, prélèvements récurrents, dettes, rythme, fin de mois, projection
    reglees(M);
    M.rec = detectRecurrents(M);
    M.fixes = fixesDe(M);
    // la prévision vient de tes vraies dépenses : un scénario (« et si… ») garde celle d'aujourd'hui
    M.prev = D.sim ? PREV : (PREV = prevision(M));
    M.rythme = rythmes(M);
    M.habitude = rythmeHabituel(M);
    M.dettes = dettes(M);
    M.fdm = finDeMois(M, 0);
    M.proj = projection(M);
    // 6. ta banque donne souvent ton solde avant le détail : ce que j'y reconnais compte comme passé, et le modèle se refait avec
    if (!D.lues) {
      let L = null,
        panne = false;
      try {
        L = compteAttente(M);
      } catch (e) {
        // sans cette lecture, la page s'ouvre quand même : l'écart avec ta banque reste affiché, sans explication
        console.error('lecture du solde', e);
        panne = true;
      }
      D.lues = L || {lignes: [], vues: [], attente: [], panne};
      if (L) {
        D.transactions = (D.transactions || []).concat(L.lignes);
        return buildModel(D);
      }
    }
    // ce que je n'ai que par ton solde, prêt à montrer : ce qui reste sans détail, ce que j'ai reconnu, ce que tu avais dit
    const lu = ops.filter((o) => o.reconnue),
      reste = lu.filter((o) => o.reconnue === 'reste');
    M.lues = {
      panne: !!D.lues.panne,
      depuis: D.lues.depuis || '',
      au: D.lues.au || '',
      reste,
      sans: r2(sum(reste, (o) => Math.max(0, -o.montant))),
      recu: r2(sum(reste, (o) => Math.max(0, o.montant))),
      reconnues: lu.filter((o) => o.reconnue !== 'reste'),
      paye: lu.filter((o) => /^paye:/.test(o.reconnue)).pop() || null,
      vues: ops.filter((o) => o.vue)
    };
    M.plan = planTenable(M);
    M.traj = trajectoire(M);
    M.alertes = alertesDe(M); // tout modèle les a, même celui d'un jour passé ; à l'écran, vivants() y met ensuite les chiffres du jour
    return M;
  }

  /* --- le compte d'attente ---
     Le solde de ta banque arrive chaque matin, le détail plus tard. Comme un comptable, je ne laisse jamais une somme sans ligne :
     ce qui est parti et que j'attendais (une échéance, un prélèvement, une dépense que tu m'as dite) est reconnu, ta paye aussi ;
     le reste va sur une ligne « Sans détail », au jour où ton solde a bougé. Rien n'est deviné en douce : chaque ligne dit d'où elle vient,
     et tout s'efface seul quand ta banque donne le vrai détail. */
  const cts = (x) => Math.round(n(x) * 100),
    leJour = (t) => String(t.date_banque || t.date).slice(0, 10);
  // le poste d'une somme à payer : une dette, un projet nommé, une enveloppe du même montant, ou là où tu ranges d'habitude cette personne
  function posteDue(M, e) {
    if (e.type === 'dette') return 'Remboursement';
    const t = plat((e.objet || '') + ' ' + (e.beneficiaire || '')),
      projet = PROJETS.find((p) => t.includes(plat(p))),
      env = (M.D.enveloppes || []).find((x) => x.type === 'fixe' && Math.abs(n(x.budget) - n(e.montant)) < 0.01),
      W = plat(e.beneficiaire || '')
        .split(' ')
        .filter((x) => x.length >= 4),
      deja = M.ops.filter((o) => o.montant < 0 && o.cat !== 'À identifier' && W.some((x) => plat(o.libelle).includes(x))).pop();
    return e.categorie || projet || (env && env.categorie) || (deja && deja.cat) || 'À identifier';
  }
  const cleDue = (e) => 'due:' + (e.id || nomDu(e));
  const SANS = "Sans détail pour l'instant",
    SANS_RECU = "Argent reçu, sans détail pour l'instant";
  // les deux matins qui encadrent une somme sans détail : « entre le 24 et le 31 décembre »
  const quandParti = (o) =>
    'entre le ' + (o.entre.slice(0, 7) === o.vuLe.slice(0, 7) ? fj(o.entre).split(' ')[0] : fj(o.entre)) + ' et le ' + fj(o.vuLe);
  // « ce n'est pas ça » : cette somme ne sera plus jamais lue dans ton solde ; l'argent redevient une ligne sans détail
  function refuserLue(cle, remettre) {
    const REG = window.BUDGET_PLUS_API && window.BUDGET_PLUS_API.REG;
    if (!REG || !cle || cle === 'reste') return;
    const L = Object.assign({}, REG.get('pas', {}));
    if (remettre) delete L[cle];
    else L[cle] = 1;
    REG.set('pas', L);
    refresh();
  }
  // toutes les sommes qu'on peut faire avec quelques montants : la case m réunit ceux dont le bit est à 1. La plus petite case qui tombe
  // juste est celle des premiers de la liste
  function combien(L, f = (a, k) => a + k.c) {
    const F = new Int32Array(1 << L.length);
    L.forEach((k, b) => {
      for (let m = 0, n = 1 << b; m < n; m++) F[n + m] = f(F[m], k);
    });
    return F;
  }
  // tout ce que j'attendais entre deux jours et que ta banque n'a pas encore montré, dans l'ordre des dates
  function attendues(M, du, au, non) {
    const L = [],
      mettre = (cle, prevu, c, libelle, cat, des, r) => {
        if (prevu >= des && prevu <= addDays(au, 4) && c && !non[cle])
          L.push({
            cle,
            prevu,
            vu: jourN(ouvreDes(prevu)) + 1, // le matin où ta banque devrait la montrer : un samedi passe le lundi, et se lit le mardi
            fixe: cle.startsWith('fixe:'),
            recu: c < 0, // de l'argent promis, qui arrivera un de ces jours
            charge: !!r && !!r.charge,
            serie: cle.replace(/:[^:]*$/, ''),
            c,
            libelle,
            cat,
            // un prix qui bouge tous les mois : plus la dernière facture connue est vieille, plus il a pu s'en éloigner
            flou: r && r.varie ? Math.min(0.16, 0.05 * Math.sqrt(1 + diffDays(du, prevu) / 30)) : 0,
            doute: !!r && r.statut === 'pas vu'
          });
      };
    // « déjà sur mon relevé » : elle n'est plus à payer, mais c'est bien elle qu'il faut chercher dans le solde
    const surReleve = (e) => e.statut === 'payé' && e.par === 'compte' && prevueLe(e) >= addDays(du, -4);
    (M.D.echeances || [])
      .filter((e) => !fermee(e) || surReleve(e))
      .forEach((e) =>
        mettre(
          cleDue(e),
          prevueLe(e),
          cts(e.montant),
          e.type === 'dette' ? 'Virement à ' + e.beneficiaire : nomDu(e).replace(/\s*\([^)]*\)/g, ''),
          posteDue(M, e),
          addDays(du, e.type === 'dette' ? -400 : -30),
          {charge: e.type !== 'dette'}
        )
      );
    // tes prélèvements, tels que je les connaissais le dernier jour où ta banque m'a tout dit : des mois sans détail n'en font pas oublier un seul
    const REC = detectRecurrents({ops: M.ops.filter((o) => !o.reconnue), cur: du.slice(0, 7), today: du, vuLe: du}),
      vu = (r, m) =>
        M.ops.some(
          (o) =>
            o.mois === m &&
            o.cat === r.cat &&
            o.montant < 0 &&
            Math.abs(o.montant + r.montant) <= r.montant * 0.12 &&
            (!r.jumeau || Math.abs(dayOf(o.date) - r.jour) <= 6)
        );
    for (let m = du.slice(0, 7); m <= au.slice(0, 7); m = nextM(m)) {
      REC.filter((r) => !vu(r, m)).forEach((r) =>
        mettre(
          'fixe:' + r.cat + ':' + cts(r.montant) + (r.jumeau ? ':' + r.jour : '') + ':' + m,
          datePrevue(r, m),
          cts(r.montant),
          r.libelle,
          r.cat,
          addDays(du, -6),
          r
        )
      );
      // une enveloppe fixe toute neuve : pas encore d'historique, et pas déjà écrite dans tes échéances du mois
      (M.D.enveloppes || [])
        .filter(
          (e) =>
            e.type === 'fixe' &&
            e.debut &&
            String(e.debut) <= m &&
            !REC.some((r) => r.cat === e.categorie) &&
            !M.ops.some((o) => o.mois === m && o.cat === e.categorie && o.montant < 0) &&
            !(M.D.echeances || []).some(
              (x) => x.type !== 'dette' && prevueLe(x).slice(0, 7) === m && Math.abs(n(x.montant) - n(e.budget)) < 1
            )
        )
        .forEach((e) => mettre('fixe:' + e.categorie + '::' + m, dateEnv(e, m), cts(e.budget), e.categorie, e.categorie, addDays(du, -6)));
    }
    // ce que l'appli de ta carte resto t'annonçait, moins ce qui est déjà arrivé sous son nom
    const X = (M.D.profil && (Array.isArray(M.D.profil) ? M.D.profil[0] : M.D.profil).carte_resto) || null,
      v = X && (X.releves || []).slice(-1)[0];
    if (v && n(v.a_recevoir) > 0.5 && X.motif) {
      const motif = new RegExp(X.motif, 'i'),
        reste =
          cts(v.a_recevoir) -
          sum(M.ops, (o) => (o.montant > 0 && o.date >= v.date && !o.reconnue && motif.test(o.libelle) ? cts(o.montant) : 0));
      if (reste > 50)
        mettre(
          'recu:carte-resto:' + v.date,
          addDays(v.date, 1),
          -reste,
          'Remboursement ' + (X.nom || 'carte resto'),
          'Revenus en plus',
          addDays(du, -40)
        );
    }
    return L.sort((a, b) => (a.prevu < b.prevu ? -1 : a.prevu > b.prevu ? 1 : b.c - a.c || (a.cle < b.cle ? -1 : 1)));
  }
  function compteAttente(M) {
    const A = M.audit,
      D = M.D;
    if (!A || !A.ecart) return null;
    const clos = new Set((D.historique || []).map((h) => h.mois)),
      debut = mdate(A.baseMois, 31),
      non = (LS.get('budget-reg', null) || {}).pas || {};
    // ce que je connais : les opérations de ta banque, et les dépenses que tu m'as dites. « j » : le numéro du jour
    const connues = (D.transactions || [])
      .filter((t) => !clos.has(leJour(t).slice(0, 7)) && cts(t.montant) && !(t.provisoire && t.source === 'banque'))
      .map((t) => {
        const dite = t.source === 'page' || !!t.provisoire,
          d = dite ? String(t.date).slice(0, 10) : leJour(t),
          j = jourN(d),
          c = cts(t.montant);
        // une dépense que tu as dite prend le temps qu'il faut
        const p = passage(t);
        return {
          t,
          dite,
          d,
          j,
          c,
          ici: t.chezBanque || '',
          fin: dite && c < 0 ? Infinity : jourN(p.fin),
          des: dite ? 0 : jourN(p.des),
          carte: !dite && p.des > d
        };
      })
      .sort((a, b) => b.j - a.j || a.c - b.c || (String(a.t.id) < String(b.t.id) ? -1 : 1));
    // un solde par jour, le dernier donné. Celui du matin ne sait rien des achats du jour ; celui que tu recopies, si
    const S = [];
    M.soldes.forEach((s) => {
      const d = String(s.date).slice(0, 10);
      if (d <= debut || s.solde == null) return;
      const x = {
        d,
        j: jourN(d),
        c: cts(s.solde_banque != null ? s.solde_banque : s.solde),
        matin: !/^(toi|evan)/i.test(String(s.source || '')) && !deTonAppli(s) && !enDirect(s),
        nuit: deLaNuit(s),
        appli: deTonAppli(s),
        direct: enDirect(s)
      };
      if (S.length && S[S.length - 1].d === d) S[S.length - 1] = x;
      else S.push(x);
    });
    if (!S.length) return null;
    // un paiement que je connaissais déjà quand ta banque a donné ce solde
    const sue = (q, s) => q.j < s.j || (q.j === s.j && !(q.dite && s.matin));
    // ta banque, lue en direct, montre ce paiement comme passé : il ne peut plus manquer à son solde
    const montree = (q, s) => s.direct && q.ici === 'passé';
    // le trou d'un jour : ce que donnent les opérations connues, moins ce que disait ta banque
    const trou = (s, L) => cts(A.base) + sum(L, (q) => (sue(q, s) ? q.c : 0)) - s.c;
    // je repars du dernier jour où tout tombait juste avec les seules opérations de ta banque
    const vraies = connues.filter((q) => !q.dite);
    const juste = (s) => {
      const L = vraies.filter((q) => q.j <= s.j && s.j <= q.fin && q.d >= delaiCarte(s.d, -4) && !montree(q, s)),
        surs = L.filter((q) => (s.nuit && s.j <= q.des) || (s.direct && q.ici === 'attente')),
        libres = L.filter((q) => !surs.includes(q)),
        manque = trou(s, vraies) - sum(surs, (q) => q.c);
      // tout ce qui pouvait passer est passé, ou presque : j'en suis sûr. Avec dix paiements en route, une combinaison tombe juste par hasard
      return !manque || (libres.length <= 5 && combien(libres).includes(manque));
    };
    // ta banque en direct dit ce qu'elle a passé : si le compte y est avec ce qu'elle ne montre pas encore, il n'y a rien à deviner
    if (A.explique && (S[S.length - 1].direct || juste(S[S.length - 1]))) return null;
    let e = S.length - 2;
    while (e >= 0 && !juste(S[e])) e--;
    const depuis = e >= 0 ? S[e].d : debut,
      j0 = jourN(depuis),
      suite = S.slice(e + 1),
      fin = suite[suite.length - 1],
      // ta banque en direct montre chaque mouvement avec son nom : aucune somme attendue n'a pu passer sans que je la voie
      K = fin.direct ? [] : attendues(M, depuis, fin.d, non);
    // tes payes pas encore vues, une par mois : chacune à partir de trois jours avant sa date la plus précoce, et douze jours après
    const sal = M.ops.filter(estPaye),
      connus = sal.filter((o) => jourN(o.date) >= j0 - 130),
      derniere = cts(connus.length ? connus[connus.length - 1].montant : M.salaire),
      rangs = rangsDe(connus),
      recues = new Set(moisPayes(sal)),
      PAYES = [];
    for (let m = depuis.slice(0, 7); m <= nextM(fin.d.slice(0, 7)); m = nextM(m)) {
      const tot = jourN(jourOuvre(m, rangs.tot)),
        tard = jourN(jourOuvre(m, rangs.tard));
      if (!fin.direct && !recues.has(m) && !non['paye:' + m] && tard >= j0 - 12)
        PAYES.push({m, tot, tard, prevue: cts(M.salaireMois(m)), prise: false});
    }
    const payeDe = (s) => PAYES.find((p) => s.j >= p.tot - 3 && s.j <= p.tard + 12);
    // tes prix de tous les jours : le même montant, au moins trois fois en quatre mois ; et ce que te coûte un jour ordinaire
    const fois = {};
    let vie = 0;
    M.ops.forEach((o) => {
      if (o.k !== 'depense' || o.montant >= 0 || o.reconnue) return;
      const j = jourN(o.date);
      if (j >= j0 - 120) fois[-cts(o.montant)] = (fois[-cts(o.montant)] || 0) + 1;
      if (j >= j0 - 90 && j < j0 && QUOTIDIEN.includes(o.cat)) vie -= cts(o.montant) / 90;
    });
    // un prélèvement ne passe jamais avant son jour, et un paiement par carte met un ou deux jours ; une somme que tu paies toi-même peut
    // venir plus tôt ou bien plus tard. De deux sommes possibles, celle dont le matin est le plus proche passe devant
    const veilleDe = (i) => (i ? suite[i - 1].j : j0);
    const autour = (i, large, garder) =>
      K.filter(
        (k) =>
          !k.recu &&
          k.vu > veilleDe(i) - (k.fixe ? (large ? 6 : 4) : large ? 31 : 13) &&
          k.vu <= suite[i].j + (k.fixe && !large ? 1 : 4) &&
          garder(k)
      ).sort((a, b) => a.doute - b.doute || Math.abs(a.vu - suite[i].j) - Math.abs(b.vu - suite[i].j)); // celle qui manquait déjà passe après
    // ce que coûte une date qui ne colle pas : en avance, c'est rare ; en retard, moins
    const ecartDate = (k, i) =>
      k.vu > suite[i].j ? 0.3 * (k.vu - suite[i].j) : k.vu <= veilleDe(i) ? 0.1 * Math.min(6, veilleDe(i) - k.vu + 1) : 0;
    /* Chaque matin, l'écart entre mes comptes et ta banque a deux causes : des paiements connus qu'elle n'a pas encore passés, et de l'argent
       parti ou arrivé sans un mot. Plusieurs histoires tombent juste au centime ; je garde la moins étonnante. L'étonnement se compte comme
       un hasard (le logarithme d'une chance) : 0,2 pour ce qui arrive huit fois sur dix, 1 pour une fois sur trois, 11 pour une somme que
       rien n'annonçait. Un paiement passe d'habitude le premier jour ouvré, un prélèvement à sa date : s'il n'est pas passé, c'est étonnant aussi */
    const OUVRES = new Map(),
      ouvresJusqu = (j) => {
        // le nombre de jours ouvrés depuis le début jusqu'au jour j compris
        let n = OUVRES.get(j);
        if (n === undefined) {
          n = j <= j0 - 60 ? 0 : ouvresJusqu(j - 1) + (ouvre(isoN(j)) ? 1 : 0);
          OUVRES.set(j, n);
        }
        return n;
      },
      ouvresEntre = (a, b) => (b < a ? 0 : ouvresJusqu(b) - ouvresJusqu(a - 1)), // de a à b compris
      dernierSoir = (i) => (i < 0 ? j0 - 1 : suite[i].matin ? suite[i].j - 1 : suite[i].j), // le dernier soir que ce solde connaît
      // un solde de ton appli entre deux mails : un paiement qu'elle avait déjà retiré peut manquer encore au mail d'après. Ce qui est
      // en route se compte donc de mail en mail, et ce que disait ton appli ne sert qu'à voir l'argent parti ou arrivé sans un mot
      aCote = suite.map((s, i) => s.appli && suite.slice(i + 1).some((x) => !x.appli)),
      mailAvant = (i) => {
        let p = i - 1;
        while (p >= 0 && aCote[p]) p--;
        return p;
      },
      muetteAvant = (i) => {
        let p = veilleDe(i),
          trou = 0;
        if (suite[i].j - p <= 5) return false;
        for (let k = vraies.length - 1; k >= 0; k--) {
          const {j} = vraies[k];
          if (j <= p || j > suite[i].j) continue;
          trou = Math.max(trou, j - p);
          p = j;
        }
        return Math.max(trou, suite[i].j - p) > 5;
      },
      PASSE = [0.45, 0.35, 0.2, 0.1], // passé le 1er, le 2e, le 3e jour ouvré
      // pas passé ce jour-là, alors qu'il pouvait : c'est de plus en plus étonnant. Mais celui qui a déjà quatre jours ouvrés de retard peut
      // bien en prendre un de plus
      RESTE = [1, 1.3, 1.7, 3, 0.5],
      cran = (T, n) => T[Math.min(n, T.length) - 1];
    // un paiement en route ce matin : ce que coûte « pas encore passé », et ce que coûte « passé »
    const attendre = (q, i) => {
      const m = mailAvant(i);
      // ta banque en direct montre tout ce qu'elle a passé : ce qu'elle ne montre pas est sans doute encore en route
      if (suite[i].direct && (!q.dite || suite[i].j - q.j <= 10))
        return q.ici === 'attente' ? {reste: 0, passe: 6} : {reste: 0.4, passe: 1.1};
      if (q.dite) return {reste: 0.5 * ouvresEntre(dernierSoir(m) + 1, dernierSoir(i)), passe: 0.7};
      if (suite[i].appli) return q.j < suite[i].j ? {reste: 1.3, passe: 0.3} : {reste: 0.7, passe: 0.7}; // un achat du jour : une fois sur deux
      const n = ouvresEntre(q.des, dernierSoir(i)),
        avant = m >= 0 ? ouvresEntre(q.des, dernierSoir(m)) : 0;
      if (!n) return {reste: 0, passe: 5}; // aucun jour ouvré n'a encore pu le débiter
      let reste = 0;
      for (let a = Math.max(0, avant) + 1; a <= n; a++) reste += cran(RESTE, a);
      return {reste, passe: cran(PASSE, avant + 1), vieux: n > 3 ? reste : 0};
    };
    // la chance qu'une somme attendue passe un jour ouvré donné : n = 1 à sa date, 2 le jour ouvré d'après, 0 la veille
    const chance = (k, n) => {
      // une somme qui tarde des semaines n'est pas de plus en plus probable : elle est sans doute annulée, ou payée autrement
      if (k.recu) return n < 1 ? 0 : n <= 16 ? 0.15 : n <= 40 ? 0.03 : 0.005; // un remboursement promis : un de ces jours
      const p = k.fixe
        ? n === 1
          ? 0.8
          : n === 2
            ? 0.55
            : n === 3
              ? 0.4
              : n === 4
                ? 0.25
                : n > 4
                  ? n <= 20
                    ? 0.06
                    : 0.01
                  : n === 0
                    ? 0.04
                    : n === -1
                      ? 0.01
                      : 0
        : k.charge
          ? n === 1
            ? 0.6
            : n === 2
              ? 0.4
              : n === 3
                ? 0.3
                : n > 3
                  ? n < 12
                    ? 0.1
                    : n <= 30
                      ? 0.03
                      : 0.005
                  : n > -4
                    ? 0.03
                    : n > -10
                      ? 0.01
                      : 0
          : n === 1
            ? 0.3
            : n > 1
              ? n < 12
                ? 0.1
                : n <= 30
                  ? 0.03
                  : 0.005
              : n > -10
                ? 0.03
                : 0;
      return k.doute ? p * 0.3 : p;
    };
    // du matin d'avant à ce matin : ce que coûte « elle est passée », et « elle n'est pas passée »
    const guetter = (k, i) => {
      let pas = 1;
      // le jour où ton appli a parlé n'était pas fini : il compte encore pour le mail d'après
      for (let j = dernierSoir(i - 1) + (i && suite[i - 1].appli ? 0 : 1); j <= dernierSoir(i); j++) {
        if (!ouvre(isoN(j))) continue;
        const du = k.vu - 1,
          n = j >= du ? ouvresEntre(du, j) : 2 - ouvresEntre(j, du);
        pas *= 1 - chance(k, n);
      }
      return {passe: pas < 1 ? -Math.log(1 - pas) : Infinity, absente: -Math.log(pas)};
    };
    // une somme que rien n'annonçait : un virement ou un retrait est presque toujours rond, un achat rendu revient au centime près. Une somme
    // quelconque, elle, avait dix mille façons d'être une autre. Une boutique en ligne rend bien plus souvent qu'un magasin (web)
    const RENDUS = new Map();
    M.ops.forEach((o) => {
      const v = -cts(o.montant),
        j = jourN(o.date);
      if (v > 0 && !o.reconnue && j >= j0 - 40 && !VIREMENT.test(plat(o.libelle)))
        RENDUS.set(v, (RENDUS.get(v) || []).concat({j, o, web: !!(window.MARCHANDS && window.MARCHANDS.lire(o.libelle).enLigne)}));
    });
    // « ce n'est pas ça » : la somme est bien passée, seul son nom était faux
    const REFUSEES = new Set(
      Object.keys(non).length
        ? attendues(M, depuis, fin.d, {})
            .filter((k) => non[k.cle])
            .map((k) => k.c)
        : []
    );
    const JOURS = suite.map((s, i) => Math.log(Math.max(1, s.j - veilleDe(i)))), // plusieurs jours sans nouvelles : plus d'occasions
      hasardeuse = (v, i) => {
        if (fin.direct) return 13; // elle montrerait un virement, un retrait ou un achat rendu : une somme muette est toujours surprenante
        const a = Math.abs(v);
        // et plus elle est grosse, plus c'est rare : sinon une facture de 900 € et 917 € reçus passeraient pour 17 € reçus
        let c = (v < 0 ? 12.6 : v < 100 ? 12.5 : 11.4) + (a > 3000 ? 1.2 * Math.log(a / 3000) : 0);
        // plus elle est grosse, plus il y avait d'autres sommes rondes possibles
        if (a % 100 === 0 && a <= 50000)
          c = Math.min(c, (a % 1000 === 0 ? 6.8 : a % 500 === 0 ? 7.8 : 9) + (a > 1000 ? 0.5 * Math.log(a / 1000) : 0));
        if (REFUSEES.has(v)) c = Math.min(c, 5);
        if (v > 0) c = fois[v] >= 3 ? Math.min(c, 7.2) : c;
        else if (RENDUS.has(a))
          RENDUS.get(a).forEach((x) => x.j < suite[i].j && (c = Math.min(c, (suite[i].j - x.j <= 6 ? 7.6 : 8.8) - (x.web ? 1.6 : 0))));
        return c - JOURS[i];
      };
    // toutes les façons de choisir ceux qui sont encore en route, avec ce que chacune coûte ; pour une somme donnée, les moins étonnantes
    const tableDe = (L, i) => {
      const P = L.map((q) => attendre(q, i)),
        socle = sum(P, (p) => p.passe),
        w = P.map((p) => p.reste - p.passe),
        moitie = (X, d) => {
          const S = combien(X),
            C = new Float64Array(S.length),
            T = new Map();
          for (let b = 0; b < X.length; b++) for (let m = 0, n = 1 << b; m < n; m++) C[n + m] = C[m] + w[d + b];
          for (let m = 0; m < S.length; m++) {
            const x = T.get(S[m]);
            if (!x) T.set(S[m], [m]);
            else {
              x.push(m);
              if (x.length > 1) x.sort((a, b) => C[a] - C[b]);
              if (x.length > 3) x.length = 3;
            }
          }
          return {S, C, T};
        };
      const n = L.length,
        k = n <= 12 ? n : n >> 1,
        A = moitie(L.slice(0, k), 0),
        B = n > k ? moitie(L.slice(k), k) : null;
      // rien du tout n'est passé ce matin-là : c'est ta banque qui n'a rien traité, pas dix hasards à la fois. Ça ne vaut pas pour un
      // paiement qui attend déjà depuis plus de trois jours ouvrés : chacun garde alors tout son étonnement
      const tous = 2 ** n - 1,
        rien = Math.min(4.2 + sum(P, (p) => p.vieux || 0), socle + sum(w, (x) => x)),
        prix = (m, c) => (m === tous && n > 1 ? rien : c);
      let L1 = null,
        L2 = null;
      const T1 = () => {
        if (L1) return L1;
        let m0 = 0;
        w.forEach((x, b) => x < 0 && (m0 |= 1 << b));
        const X = [m0];
        for (let a = 0; a < n; a++) {
          X.push(m0 ^ (1 << a));
          for (let b = 0; b < a; b++) {
            X.push(m0 ^ (1 << a) ^ (1 << b));
            if (n <= 8) for (let d = 0; d < b; d++) X.push(m0 ^ (1 << a) ^ (1 << b) ^ (1 << d));
          }
        }
        if (!X.includes(tous)) X.push(tous);
        L1 = X.map((m) => {
          let c = socle,
            v = 0;
          for (let b = 0; b < n; b++)
            if (m & (1 << b)) {
              c += w[b];
              v += L[b].c;
            }
          return {m, c: prix(m, c), v};
        });
        L1.sort((a, b) => a.c - b.c);
        if (L1.length > 60) L1.length = 60;
        return L1;
      };
      return {
        court: !B,
        // toutes les autres façons, quand elles tiennent en deux mille : pour y chercher une somme ronde, un achat rendu, un prix qui bouge
        rares: () => {
          if (L2) return L2;
          L2 = [];
          if (n > 11) return L2;
          const S = A.S,
            deja = new Set(T1().map((e) => e.m));
          for (let m = 0; m < S.length; m++) if (!deja.has(m)) L2.push({m, c: prix(m, A.C[m] + socle), v: S[m]});
          L2.sort((a, b) => a.c - b.c);
          return L2;
        },
        // presque toutes les histoires ordinaires : ce qui devait passer est passé, sauf un, deux ou trois paiements
        legeres: () => T1(),
        // au plus « max » façons de faire exactement cette somme
        exactes: (somme, max) => {
          const total = sum(L, (q) => q.c);
          if (!B)
            return (A.T.get(somme) || [])
              .slice(0, max)
              .concat(somme === total && n > 1 && !(A.T.get(somme) || []).slice(0, max).includes(tous) ? [tous] : [])
              .map((m) => ({m, c: prix(m, A.C[m] + socle)}))
              .sort((a, b) => a.c - b.c);
          const R = somme === total ? [{m: tous, c: rien}] : [];
          for (let m = 0; m < B.S.length; m++) {
            const x = A.T.get(somme - B.S[m]);
            if (!x) continue;
            const c = A.C[x[0]] + B.C[m] + socle;
            if (R.length < max || c < R[R.length - 1].c) {
              R.push({m: x[0] | (m << k), c});
              R.sort((a, b) => a.c - b.c);
              if (R.length > max) R.pop();
            }
          }
          return R;
        }
      };
    };
    // toutes les histoires possibles, matin après matin : je garde les moins étonnantes, et à la fin la meilleure
    // « certain » : je tiens pour sûr ce qu'aucun jour ouvré n'a encore pu débiter
    const NK = Math.min(K.length, 18), // au plus dix-huit sommes attendues, plus quatre payes : une case chacune
      BIT = 1 << 22,
      LOIN = 14;
    const relire = (certain) => {
      let etats = [{u: 0, cout: 0, neuf: 0, reste: 0, masque: 0, vu: 0, vus: 0, avant: null}],
        hier = [];
      suite.forEach((s, i) => {
        const t = trou(s, connues),
          mail = mailAvant(i),
          // un paiement déjà passé hier matin ne peut pas être encore en route ce matin
          route = connues
            .filter((q) => sue(q, s) && s.j <= q.fin && !montree(q, s) && !(i && sue(q, suite[i - 1]) && !hier.includes(q)))
            .slice(0, 30),
          rang = route.map((q) => hier.indexOf(q)),
          // le solde de la nuit ne sait rien du jour qui commence, et une carte n'est débitée qu'un jour ouvré. Celles qu'aucun n'a pu débiter
          // depuis l'achat sont en route à coup sûr ; quand il n'y en a eu aucun depuis le matin d'avant (un pont), celles d'hier le sont encore
          sur = route.map((q) => certain && s.nuit && s.j <= q.des),
          ferme = certain && mail >= 0 && s.nuit && jourN(ouvreDes(suite[mail].d)) >= s.j,
          tenu = route.map((q, b) => sur[b] || (ferme && q.carte && rang[b] >= 0)),
          G = K.slice(0, NK).map((k) => guetter(k, i)),
          p = payeDe(s),
          np = p ? NK + PAYES.indexOf(p) : -1,
          datePaye = p && s.j >= p.tot && s.j <= p.tard + 1 ? 0.5 : 2.5,
          apres = new Map(),
          tables = new Map();
        // ce qui a pu passer ce matin, toutes les façons de le choisir, la moins étonnante d'abord. Un prix qui bouge peut aussi être resté le même
        const D = G.map((g, b) => ({b, d: g.passe - g.absente + (K[b].flou ? 0.9 : 0), k: K[b]}))
            .filter((x) => x.d < 6)
            .sort((a, b) => a.d - b.d)
            .slice(0, 7),
          SAUTS = [];
        combien(D, (a, x) => a + x.k.c).forEach((f, m) => {
          let d = 0,
            vus = 0;
          D.forEach((x, b) => {
            if (!(m & (1 << b))) return;
            d += x.d;
            vus |= 1 << x.b;
          });
          SAUTS.push({f, d, vus, paye: 0});
        });
        if (p && np < 22)
          SAUTS.slice().forEach((x) => {
            SAUTS.push({f: x.f - p.prevue, d: x.d + datePaye, vus: x.vus | (1 << np), paye: p.prevue});
            if (derniere !== p.prevue) SAUTS.push({f: x.f - derniere, d: x.d + datePaye + 1, vus: x.vus | (1 << np), paye: derniere});
          });
        SAUTS.sort((a, b) => a.d - b.d);
        const souples = G.map((g, b) => ({b, d: g.passe - g.absente, k: K[b]})).filter((x) => x.k.flou && x.d < 6);
        // presque une semaine sans un mot de ta banque, ni solde ni alerte : ta vie a continué. Des charges qui font juste le compte ne
        // prouvent plus rien, alors je prends l'écart entier ; les payes et les charges de ces jours-là s'y lisent plus bas
        const silence = muetteAvant(i);
        // une histoire qui coûte bien plus que la meilleure de ce matin n'aura pas de suite
        let mini = Infinity;
        const ajouter = (x, masque, enRoute, S, m, plus, vus, cout, neuf) => {
          if (cout > mini + LOIN) return;
          if (cout < mini) mini = cout;
          const suivis = aCote[i] ? x.libres : masque,
            cle = suivis * BIT + vus,
            y = apres.get(cle),
            reste = x.reste - enRoute;
          if (y && (y.cout < cout || (y.cout === cout && y.reste <= reste))) return;
          apres.set(cle, {u: t - enRoute, cout, neuf, reste, masque: suivis, vu: masque, vus, avant: x, route, S, m, plus});
        };
        etats.forEach((x, rx) => {
          if (x.cout > etats[0].cout + LOIN || rx >= 120) return;
          let ouverts = 0,
            fixes = 0,
            vFixes = 0;
          for (let b = 0; b < route.length; b++) {
            const libre = rang[b] < 0 || x.masque & (1 << rang[b]);
            if (sur[b] && !libre) return;
            if (!libre) continue;
            if (tenu[b]) {
              fixes |= 1 << b;
              vFixes += route[b].c;
            } else ouverts |= 1 << b;
          }
          x.libres = ouverts | fixes;
          let T = tables.get(ouverts);
          if (!T) {
            const L = [],
              B = [];
            route.forEach((q, b) => {
              if (ouverts & (1 << b) && L.length < 24) {
                L.push(q);
                B.push(1 << b);
              }
            });
            T = tableDe(L, i);
            T.versRoute = (m) => {
              let r = 0;
              for (let b = 0; b < B.length; b++) if (m & (1 << b)) r |= B[b];
              return r;
            };
            tables.set(ouverts, T);
          }
          let absents = 0;
          for (let b = 0; b < NK; b++) if (!(x.vus & (1 << b))) absents += G[b].absente;
          const du = t - x.u - vFixes,
            base = x.cout + absents;
          if (silence) {
            const e = T.legeres()[0];
            ajouter(
              x,
              fixes | T.versRoute(e.m),
              vFixes + e.v,
              SAUTS.find((f) => !f.vus),
              du - e.v,
              null,
              x.vus,
              x.cout + e.c,
              x.neuf
            );
            return;
          }
          // au centime, sans rien d'inconnu
          let essais = 0;
          for (const f of SAUTS) {
            if (base + f.d > mini + LOIN) break;
            if (f.vus & x.vus) continue;
            if (!T.court && (rx > 20 || ++essais > 12)) break;
            T.exactes(du - f.f, 3).forEach((e) => {
              const masque = fixes | T.versRoute(e.m);
              ajouter(x, masque, vFixes + du - f.f, f, 0, null, x.vus | f.vus, base + f.d + e.c, x.neuf);
            });
          }
          if (rx > 60) return;
          // ou avec une somme que rien n'annonçait, un prix qui bouge, une paye à peu près
          let sauts = 0;
          for (const f of SAUTS) {
            if (f.vus & x.vus) continue;
            if (++sauts > 8) break;
            for (const e of T.legeres()) {
              if (base + f.d + e.c + 3 > mini + LOIN) break; // aucune somme inconnue ne coûte moins de trois
              const m = du - f.f - e.v;
              if (!m) continue;
              let cout = hasardeuse(m, i),
                neuf = cout,
                plus = null,
                vus = x.vus | f.vus;
              for (const y of souples) {
                // un prix qui bouge reste d'habitude près du dernier
                const large = y.k.c * y.k.flou,
                  loin = Math.abs(m - y.k.c) / large;
                if (vus & (1 << y.b) || loin > 1) continue;
                const c = y.d + Math.log(large) + 0.2 + 2 * loin;
                if (c < cout) {
                  cout = c;
                  neuf = 0;
                  plus = y;
                }
              }
              if (p && np < 22 && !(vus & (1 << np)) && -m * 2 >= p.prevue) {
                const c = 6.2 + datePaye + Math.min(4, (10 * Math.abs(-m - p.prevue)) / p.prevue);
                if (c < cout) {
                  cout = c;
                  neuf = 0;
                  plus = {b: np, paye: true};
                }
              }
              if (plus) vus |= 1 << plus.b;
              ajouter(x, fixes | T.versRoute(e.m), vFixes + e.v, f, m, plus, vus, base + f.d + e.c + cout, x.neuf + neuf);
            }
            // beaucoup de paiements en route à la fois : je cherche plus loin, mais seulement une somme qui veut dire quelque chose
            if (rx > 14 || sauts > 4) continue;
            for (const e of T.rares()) {
              if (e.c > T.legeres()[0].c + 9 || base + f.d + e.c + 3 > mini + LOIN) break;
              const m = du - f.f - e.v;
              for (const y of souples) {
                const large = y.k.c * y.k.flou,
                  loin = Math.abs(m - y.k.c) / large;
                if (loin > 1 || (x.vus | f.vus) & (1 << y.b)) continue;
                ajouter(
                  x,
                  fixes | T.versRoute(e.m),
                  vFixes + e.v,
                  f,
                  m,
                  y,
                  x.vus | f.vus | (1 << y.b),
                  base + f.d + e.c + y.d + Math.log(large) + 0.2 + 2 * loin,
                  x.neuf
                );
              }
              if (m && (m % 100 === 0 || RENDUS.has(-m))) {
                const c = hasardeuse(m, i);
                ajouter(x, fixes | T.versRoute(e.m), vFixes + e.v, f, m, null, x.vus | f.vus, base + f.d + e.c + c, x.neuf + c);
              }
            }
          }
        });
        etats = Array.from(apres.values())
          .sort((a, b) => a.cout - b.cout || a.reste - b.reste)
          .slice(0, 200);
        hier = route;
      });
      return etats[0];
    };
    let x = relire(true);
    // si rien ne manque quand je doute de tout, ou si être sûr de moi oblige à inventer deux sommes de plus, c'est moi qui me trompe
    if (!x || x.neuf) {
      const y = relire(false);
      if (!x || (y && (!y.neuf || x.cout - y.cout > 18))) x = y;
    }
    // il manque encore plusieurs sommes : et si le solde du matin comptait déjà le jour qui commence ? C'est une seule habitude de ta banque
    // qui change, pas une surprise chaque matin : elle se paie une fois
    if (!x || x.neuf > 18) {
      const nuits = suite.map((s) => [s.matin, s.nuit]);
      suite.forEach((s) => (s.matin = s.nuit = false));
      const z = relire(false);
      if (z && (!x || x.cout - z.cout > 14)) x = z;
      else suite.forEach((s, i) => ([s.matin, s.nuit] = nuits[i]));
    }
    const enRoute = (x) => x.route.filter((_, b) => x.vu & (1 << b)),
      attente = enRoute(x),
      pas = [];
    for (; x.avant; x = x.avant) pas.unshift({v: x.u - x.avant.u, pend: enRoute(x), S: x.S, m: x.m, plus: x.plus});
    // les sommes attendues qui expliquent le mieux l'argent parti un matin. Un prélèvement dû qui manque coûte un peu ; un reste sans nom,
    // davantage ; une facture peut bouger de quelques pour cent (6 au plus), surtout si elle bouge tous les mois.
    // « sur » : seulement ce qui s'explique sans aucun reste, avec un prix connu pour bouger
    const expliquer = (v, L, i, sur) => {
      const dates = L.map((k) => ecartDate(k, i));
      let mieux = null;
      combien(L).forEach((c, m) => {
        const r = v - c;
        let souple = null,
          oublis = 0;
        L.forEach((k, b) => {
          if (!(m & (1 << b))) oublis += k.vu <= suite[i].j ? 0.5 : 0;
          else {
            oublis += dates[b];
            if (!souple || k.flou > souple.flou || (k.flou === souple.flou && k.c > souple.c)) souple = k;
          }
        });
        const pres = !!souple && Math.abs(r) <= souple.c * (souple.flou || (sur ? 0 : 0.06));
        if (!pres && (r < 0 || sur)) return;
        const cout = oublis + (pres ? 1 + (Math.abs(r) * 10) / souple.c + (souple.flou || !r ? 0 : 0.5) : 2.2);
        if (!mieux || cout < mieux.cout - 1e-9) mieux = {X: L.filter((_, b) => m & (1 << b)), souple: pres ? souple : null, r, cout};
      });
      return mieux;
    };
    // un prix qui bouge : la facture que je viens de lire annonce la suivante, à moitié seulement (je peux me tromper d'un mois)
    const suivre = (k, c) => {
      if (k.flou && c !== k.c)
        K.forEach((x) => {
          if (x.serie === k.serie && x.prevu > k.prevu && x.matin == null && !x.pris) x.c = Math.round((x.c + c) / 2);
        });
    };
    // ce que l'histoire retenue a reconnu, matin par matin. Celui d'une paye se lit plus bas, d'un seul tenant
    const retenir = (P, i, X, souple) => {
      if (!X.length) return;
      P.sur = P.sur || {X: [], souple, r: souple ? P.m - souple.c : 0};
      P.sur.X = P.sur.X.concat(X);
      X.forEach((k) => {
        k.matin = i;
        k.lu = k === souple ? P.m : k.c;
        suivre(k, k.lu);
      });
    };
    pas.forEach((P, i) => {
      P.paye = !!((P.S && P.S.paye) || (P.plus && P.plus.paye));
      if (P.paye) return;
      const souple = P.plus ? K[P.plus.b] : null,
        X = K.filter((k, b) => b < NK && ((P.S && P.S.vus & (1 << b)) || k === souple));
      // un remboursement promis et, le même matin, une somme que rien n'explique : je ne nomme aucune des deux, je dis ce que ton solde montre
      P.tu = P.m && !souple ? X.filter((k) => k.recu) : [];
      retenir(
        P,
        i,
        X.filter((k) => !P.tu.includes(k)),
        souple
      );
      if (souple) P.m = 0;
    });
    // d'abord au centime : les matins où la baisse est exactement une somme attendue, ou plusieurs. Puis ceux qu'explique un prix qui bouge
    // (un abonnement en dollars). Puis de nouveau au centime, en regardant plus loin autour de la date
    const libre = (k, i) => !k.pris && (k.matin == null || k.matin === i);
    ['pile', 'souple', 'loin'].forEach((tour) =>
      suite.forEach((s, i) => {
        const v = pas[i].m;
        if (v <= 0 || pas[i].pile || pas[i].paye) return;
        const X = autour(i, tour === 'loin', (k) => k.matin == null && k.c * (1 - k.flou) <= v && !(tour === 'souple' && k.doute));
        let E = null;
        if (tour === 'souple') E = expliquer(v, X.slice(0, 8), i, true);
        else {
          const L = X.slice(0, 11),
            m = combien(L).indexOf(v),
            P = L.filter((_, b) => m > 0 && m & (1 << b));
          // une somme qui manquait déjà et un prix qui bouge tombent parfois juste ensemble, par hasard : je n'y crois pas
          if (P.length && !(P.some((k) => k.doute) && P.some((k) => k.flou))) E = {X: P};
        }
        if (!E || !E.X.length) return;
        pas[i].pile = E;
        E.X.forEach((k) => {
          k.matin = i;
          k.lu = k === E.souple ? k.c + E.r : k.c;
          suivre(k, k.lu);
        });
      })
    );
    pas.forEach((P, i) => P.pile && P.tu && retenir(P, i, P.tu, null)); // l'autre somme a trouvé son nom : le remboursement garde le sien
    // maintenant, une ligne pour chaque pas
    const lignes = [],
      dePaye = new Map(), // la ligne d'une paye → la paye attendue
      ecrire = (o, date, c) => {
        const d = date > debut ? date : addDays(debut, 1),
          l = Object.assign({date: d, date_banque: d, montant: c / 100, source: 'solde', a_confirmer: false}, o);
        lignes.push(l);
        return l;
      },
      poser = (k, c, date, vuLe, comment) => {
        k.pris = true;
        if (k.lu == null) suivre(k, c);
        ecrire(
          {
            id: 'lu-' + plat(k.cle).replace(/ /g, '-'),
            libelle: k.libelle,
            categorie: k.cat,
            reconnue: k.cle,
            vuLe,
            note:
              'Reconnue dans ton solde du ' +
              fj(vuLe) +
              (k.recu
                ? " : c'est la somme exacte que son appli annonçait le " +
                  fj(k.cle.slice(-10)) +
                  ". Ta banque n'a pas encore dit d'où elle vient."
                : " : l'argent est parti" + comment + ", ta banque n'a pas encore donné le détail.")
          },
          date,
          -c
        );
      };
    suite.forEach((s, i) => {
      let v = pas[i].v;
      if (!v && !pas[i].sur) return;
      const avant = i ? suite[i - 1].d : depuis,
        jours = s.j - veilleDe(i),
        veille = s.matin ? addDays(s.d, -1) : s.d,
        payer = (E) =>
          E.X.forEach((k) =>
            poser(k, k === E.souple ? k.c + E.r : k.c, k.recu || k.prevu > veille ? veille : k.prevu < avant ? avant : k.prevu, s.d, '')
          ),
        encaisser = (p, c, environ) => {
          p.prise = true;
          let d = jourN(veille) > p.tard && veilleDe(i) < p.tot ? jourOuvre(p.m, rangs.tard) : veille;
          while (!ouvre(d)) d = addDays(d, -1);
          const l = ecrire(
            {
              id: 'lu-paye-' + p.m,
              libelle: sal.length ? sal[sal.length - 1].libelle : 'Salaire',
              categorie: 'Revenus',
              reconnue: 'paye:' + p.m,
              vuLe: s.d,
              environ,
              note:
                'Ta paye, reconnue dans ton solde du ' +
                fj(s.d) +
                (environ ? '. Le montant est à peu près juste : ta banque donnera le chiffre exact avec le détail.' : '.')
            },
            d,
            c
          );
          dePaye.set(l, p);
        };
      if (pas[i].sur) {
        payer(pas[i].sur);
        v -= sum(pas[i].sur.X, (k) => k.lu);
        if (!v) return;
      }
      const du = autour(i, false, (k) => libre(k, i) && !k.doute && k.prevu <= s.d),
        dedans = PAYES.filter((p) => !p.prise && p.tot > veilleDe(i) && p.tard <= s.j),
        paye = payeDe(s);
      if (jours > 5 || dedans.length > 1 || (jours >= 3 && dedans.length && -v * 2 < dedans[0].prevue)) {
        // plusieurs jours sans nouvelles : une paye, ou deux, ont pu arriver au milieu de tes dépenses. Avec elle ou sans elle,
        // qu'est-ce qui ressemble le plus à ta vie d'habitude ? Gagner sans raison est deux fois moins croyable que dépenser
        const usuel = sum(du, (k) => k.c) + vie * jours,
          loin = (c) => (c < usuel ? 2 : 1) * Math.abs(c - usuel);
        dedans.forEach((p) => {
          if (loin(v + p.prevue) >= loin(v)) return;
          encaisser(p, p.prevue, true);
          v += p.prevue;
        });
      }
      if (paye && !paye.prise && -v * 2 >= paye.prevue) {
        const {prevue} = paye;
        // les petites sommes attendues sont passées ; pour les grosses, je garde ce qui rapproche le plus d'une vraie paye
        const petites = du.filter((k) => k.c * 12 < prevue),
          grosses = du.filter((k) => k.c * 12 >= prevue).slice(0, 6),
          socle = -v + sum(petites, (k) => k.c);
        let mieux = null;
        combien(grosses).forEach((g, m) => {
          const c = socle + g,
            loin = Math.min(Math.abs(c - prevue), Math.abs(c - derniere));
          if (!mieux || loin < mieux.loin) mieux = {L: petites.concat(grosses.filter((_, b) => m & (1 << b))), c, loin};
        });
        // au centime près, c'est encore mieux : la paye annoncée, ou la même que la dernière fois
        const X = du.slice(0, 8),
          F = combien(X);
        [prevue, derniere].forEach((c) => {
          const m = F.indexOf(c + v);
          if (mieux.loin && m >= 0) mieux = {L: X.filter((_, b) => m & (1 << b)), c, loin: 0};
        });
        // une paye bouge de quelques euros d'un mois à l'autre, ou monte avec une prime ; s'il en manque plus, c'est que tu as payé autre chose
        if (mieux.loin * 66 <= prevue || (mieux.c > prevue && mieux.loin * 12 <= prevue)) {
          encaisser(paye, mieux.c, mieux.loin > 0);
          payer({X: mieux.L});
          return;
        }
        encaisser(paye, prevue, true);
        v += prevue;
      }
      if (v > 0) {
        const E = pas[i].pile && v === pas[i].m ? pas[i].pile : expliquer(v, du.slice(0, 8), i, false);
        payer(E);
        v = E.souple ? 0 : E.r || 0;
      }
      // le prix exact d'un achat récent, au centime : la boutique te l'a sans doute rendu. S'il n'était pas encore débité au solde d'avant, il
      // ne l'est peut-être toujours pas : je dis les deux
      const doute =
          v < 0
            ? connues.find(
                (q) =>
                  q.carte &&
                  q.c === v &&
                  q.j < s.j &&
                  (i ? q.j >= suite[i - 1].j || pas[i - 1].pend.includes(q) : q.d >= delaiCarte(depuis, -4))
              )
            : null,
        rendu = !doute && v < 0 && v % 500 ? (RENDUS.get(-v) || []).filter((x) => x.j < s.j).pop() : null;
      if (v)
        ecrire(
          {
            id: 'sd-' + s.d,
            libelle: v > 0 ? SANS : SANS_RECU,
            categorie: v > 0 ? 'À identifier' : 'Revenus en plus',
            reconnue: 'reste',
            entre: avant,
            vuLe: s.d,
            note:
              quandParti({entre: avant, vuLe: s.d}).replace(/^e/, 'E') +
              ', ton solde a ' +
              (v > 0 ? 'baissé' : 'monté') +
              ' de ' +
              eur(Math.abs(v) / 100) +
              " de plus que ce que je connais. Ta banque n'a pas encore dit pourquoi." +
              (rendu
                ? " C'est le prix exact de ton achat du " + fj(rendu.o.date) + ', ' + clair(rendu.o) + ' : sans doute un remboursement.'
                : doute
                  ? " C'est aussi le prix exact de ton achat du " +
                    fj(doute.d) +
                    ', ' +
                    clair(doute.t) +
                    " : peut-être un remboursement, ou un paiement qu'elle n'a pas encore débité."
                  : '')
          },
          veille,
          -v
        );
    });
    // deux jours après sa date, une somme attendue que nul matin ne montre : elle est sans doute passée en avance, au milieu d'autres
    // dépenses, ou le jour de ta paye. Je la sors de la ligne où elle se cachait
    K.filter((k) => !k.pris && !k.doute && !k.recu && k.vu + 1 <= fin.j).forEach((k) => {
      const o = lignes.find((o) => {
        if (jourN(o.vuLe) < jourN(k.prevu) - 4 || jourN(o.vuLe) > k.vu + 1) return false;
        const c = cts(o.montant),
          loin = (c) => Math.min(Math.abs(c - dePaye.get(o).prevue), Math.abs(c - derniere));
        return o.reconnue === 'reste' ? (k.c + c) * 100 <= k.c * 6 : o.environ && loin(c + k.c) < loin(c);
      });
      if (!o) return;
      const reste = o.reconnue === 'reste' ? Math.min(0, cts(o.montant) + k.c) : cts(o.montant) + k.c,
        c = reste - cts(o.montant);
      o.montant = reste / 100;
      poser(k, c, o.date, o.vuLe, ' un peu en avance');
    });
    // tes dépenses dites, quand l'argent est bien parti
    const vues = connues
      .filter((q) => q.dite && q.j <= fin.j && !attente.includes(q))
      .filter((q) => {
        const s = suite.find((s, i) => sue(q, s) && !pas[i].pend.includes(q));
        if (!s) return false;
        q.t.vue = s.d;
        q.t.provisoire = false;
        q.t.source = 'solde';
        return true;
      });
    return {
      depuis,
      au: fin.d,
      lignes: lignes.filter((o) => cts(o.montant)),
      vues: vues.map((q) => ({id: q.t.id, le: q.t.vue})),
      attente: attente.filter((q) => !q.dite).map((q) => q.t.id)
    };
  }

  // l'idée a-t-elle été refusée ? (par ses mots, ou par l'identifiant de la piste)
  const refuse = (M, texte, id) =>
    (M.refus || []).find((r) => (r.re && texte && r.re.test(String(texte))) || (id && r.ids.some((x) => String(id).indexOf(x) >= 0))) ||
    null;

  /* --- ce que tu vas dépenser : lu dans les moments de ton passé qui ressemblent à aujourd'hui (moteur/prevoir.js) --- */
  let PREV = null,
    REJEU = false;
  // refaire le modèle sur d'autres données (un jour passé) sans toucher à la prévision d'aujourd'hui
  function rejouer(D, telQuel) {
    const p = PREV;
    REJEU = true;
    // les lignes lues dans ton solde se relisent : une opération de plus ou de moins peut tout changer (sauf si on veut les données telles quelles)
    if (D.lues && !telQuel) {
      const V = new Set((D.lues.vues || []).map((v) => v.id));
      D.transactions = (D.transactions || []).filter((t) => !t.reconnue);
      D.transactions.forEach((t) => {
        if (!V.has(t.id)) return;
        t.source = 'page';
        t.provisoire = true;
        delete t.vue;
      });
      delete D.lues;
    }
    (D.echeances || []).forEach((e) => {
      if (!e.vueParMoi) return;
      e.statut = 'à payer';
      delete e.vueParMoi;
      delete e.paye_le;
    });
    try {
      return buildModel(D);
    } finally {
      PREV = p;
      REJEU = false;
    }
  }
  // le modèle d'un autre jour avec les mêmes données, comme si tu ouvrais la page ce jour-là (ton widget en a besoin d'avance)
  function modeleLe(jour) {
    const D = JSON.parse(JSON.stringify(RAW));
    D.today_override = jour;
    D.events = evenements(RAW);
    fusionBanque(D);
    appliquer(D, D.events);
    const M = rejouer(D);
    vivants(M);
    return M;
  }
  /* Une dépense dictée, pas encore vue par la banque, change ton solde mais pas la prévision : la page et le widget disent la même chose.
     Des jours sans nouvelles de la banque ne sont pas des jours sans dépense : la prévision part alors du dernier jour connu. */
  function prevision(M) {
    if (!window.PREVOIR) return null;
    const sure = {today: M.vieux ? M.vuLe : M.today, months: M.months, ops: M.ops.filter((o) => !o.dictee)};
    try {
      return window.PREVOIR.construire(sure, {
        quotidien: QUOTIDIEN,
        memoire: REJEU ? null : {lire: () => LS.get('budget-prevision', null), ecrire: (v) => LS.set('budget-prevision', v)},
        recurrents: (ops, m) => detectRecurrents({ops, cur: m, today: m + '-01'})
      });
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  /* --- prélèvements récurrents détectés sur les relevés --- */
  function detectRecurrents(M) {
    const look = [];
    let m = prevM(M.cur);
    for (let i = 0; i < 4; i++) {
      look.unshift(m);
      m = prevM(m);
    }
    const variables = new Set(
      GROUPES[1].cats.concat(GROUPES[2].cats, GROUPES[3].cats, ['À identifier', 'Autre', 'Shopping et équipement'])
    );
    const pool = M.ops.filter(
      (o) => o.k === 'depense' && o.montant < 0 && !variables.has(o.cat) && (look.indexOf(o.mois) >= 0 || o.mois === M.cur)
    );
    const rendus = M.ops.filter((p) => p.montant > 0 && p.date >= addDays(look[0] + '-01', -5)),
      refunded = (o) =>
        rendus.some((p) => p.cat === o.cat && Math.abs(p.montant + o.montant) < 0.01 && Math.abs(diffDays(o.date, p.date)) <= 5);
    const byCat = {};
    pool.forEach((o) => {
      if (!refunded(o)) (byCat[o.cat] = byCat[o.cat] || []).push(o);
    });
    const out = [];
    Object.keys(byCat).forEach((cat) => {
      const list = byCat[cat].slice().sort((a, b) => -a.montant - -b.montant);
      const clusters = [];
      list.forEach((o) => {
        const a = -o.montant;
        const c = clusters.find((c) => Math.abs(a - c.mean) / c.mean <= 0.12);
        if (c) {
          c.ops.push(o);
          c.mean = sum(c.ops, (x) => -x.montant) / c.ops.length;
        } else clusters.push({mean: a, ops: [o]});
      });
      clusters.forEach((c) => {
        const byDay = c.ops.slice().sort((a, b) => dayOf(a.date) - dayOf(b.date));
        const groups = [];
        byDay.forEach((o) => {
          const g = groups[groups.length - 1];
          if (g && dayOf(o.date) - g.last <= 6) {
            g.ops.push(o);
            g.last = dayOf(o.date);
          } else groups.push({ops: [o], last: dayOf(o.date)});
        });
        groups.forEach((g) => {
          const seen = new Set(g.ops.filter((o) => look.indexOf(o.mois) >= 0).map((o) => o.mois));
          const cur = g.ops.filter((o) => o.mois === M.cur);
          const lastC = look[3],
            prevC = look[2];
          const ok = seen.size >= 3 || (seen.size >= 2 && seen.has(lastC) && (seen.has(prevC) || cur.length));
          if (!ok) return;
          const sorted = g.ops.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
          const lastOp = sorted[sorted.length - 1];
          if (M.vuLe && diffDays(lastOp.date, M.connuLe || M.vuLe) > 75) return; // deux rendez-vous manqués de suite : il s'est arrêté
          const tl = sorted.filter((o) => o.src === 't').pop();
          // une catégorie qui couvre plusieurs prélèvements ne dit pas lequel : je prends son vrai nom, et son prix si ce n'est que la marque
          let lib = tl ? tl.libelle : cat;
          if (!tl && (clusters.length > 1 || groups.length > 1)) {
            lib = clair(lastOp);
            if (lib === merchant(lastOp.libelle)) lib += ' (' + eur(-lastOp.montant) + ')';
          }
          // un prix en dollars bouge presque chaque mois ; un autre frais du même ordre, ou une seule hausse, n'en fait pas un prix qui bouge
          const parMois = {},
            ecart = (a, b) => Math.abs(a.montant - b.montant);
          sorted.forEach((o) => {
            const p = parMois[o.mois];
            if (!p || ecart(o, lastOp) <= ecart(p, lastOp)) parMois[o.mois] = o;
          });
          const suite = Object.keys(parMois)
              .sort()
              .map((m) => parMois[m]),
            bouge = suite.filter((o, i) => i && ecart(o, suite[i - 1]) > -lastOp.montant * 0.015).length;
          out.push({
            cat,
            montant: r2(-lastOp.montant),
            varie: bouge > 0 && bouge * 2 >= suite.length,
            jour: Math.round(median(g.ops.map((o) => dayOf(o.date)))),
            libelle: lib,
            mois: Array.from(seen).sort(),
            paid: cur.length ? cur[cur.length - 1] : null
          });
        });
      });
    });
    // deux prélèvements du même montant dans la même catégorie : le jour les distingue
    out.forEach((r) => {
      r.jumeau = out.find((x) => x !== r && x.cat === r.cat && Math.abs(x.montant - r.montant) < 0.05) || null;
    });
    out.forEach((r) => {
      r.libelle = r.libelle.replace(/, celui du \d+$/, ''); // le nom d'une ligne reconnue le porte déjà
      if (r.jumeau) r.libelle = r.libelle.replace(/ \([\d\s,]+€\)$/, '') + ', celui du ' + r.jour;
      if (!M.vuLe) return; // la prévision ne demande que le prix et le jour habituel
      r.regle = regleDe(M, r);
      r.expected = datePrevue(r, M.cur);
      if (r.paid) r.statut = 'payé';
      else if (diffDays(r.expected, M.vuLe) > 7)
        r.statut = 'pas vu'; // les comptes ont été lus une semaine après sa date, et il n'y est pas
      else if (r.expected <= M.today) r.statut = 'imminent';
      else r.statut = 'attendu';
    });
    out.sort((a, b) => a.jour - b.jour);
    return out;
  }

  // un prélèvement absent de son dernier rendez-vous : celui de ce mois-ci, ou celui du mois passé tant que ce mois-ci n'a rien montré
  const manquant = (M, r) => !!r && !r.paid && (r.statut === 'pas vu' || r.mois[r.mois.length - 1] < prevM(M.cur));

  /* --- ta vie courante d'un mois : tes enveloppes, ou la somme essayée dans un « et si… » --- */
  const vieEnveloppes = (M) =>
    M.D.sim && M.D.sim.vie != null
      ? n(M.D.sim.vie)
      : sum(
          (M.D.enveloppes || []).filter((e) => e.type === 'variable'),
          (e) => n(e.budget)
        );

  /* --- tes rythmes d'ici ta paye. Tous comptent la même chose : tout ce que tu dépenses, imprévus compris.
     Tes charges fixes, tes projets et tes dettes n'y sont pas : ils sont déjà retirés de ce qui te reste. --- */
  const libre = (o) => (o.k === 'depense' || o.k === 'rembachat') && groupOf(o.cat).nom !== 'Charges fixes',
    rythmeMois = (M, m) => {
      const base = sum(
          M.ops.filter((o) => libre(o) && o.mois === m),
          (o) => -o.montant
        ),
        jours = m === M.vuMois ? M.vuJour : dim(m);
      return {m, jours, nom: 'au rythme ' + deMois(m), parJour: r2(Math.max(0, base) / jours), base};
    };
  function rythmes(M) {
    const since = addDays(M.connuLe, -60);
    const last60 = sum(
      M.ops.filter((o) => libre(o) && o.date > since && o.date <= M.connuLe),
      (o) => -o.montant
    );
    // un mois n'a de rythme qu'à partir du 5 : avant, je prends les deux mois d'avant
    const m1 = M.vuJour < 5 ? prevM(M.vuMois) : M.vuMois,
      unMois = (id, m, color) => Object.assign({id, color}, rythmeMois(M, m));
    // « comme d'habitude » : tout ce que tu as dépensé dans les moments qui ressemblent à celui-ci, imprévus compris
    const J = M.joursAvantPaye,
      habitude = M.prev
        ? {id: 'hab', nom: "comme d'habitude", parJour: r2(M.prev.mediane(J) / J), base: r2(M.prev.mediane(J)), color: 'var(--c5)'}
        : {id: '60', nom: 'au rythme des 60 derniers jours', parJour: r2(last60 / 60), base: last60, color: 'var(--c5)'};
    // tes enveloppes, réparties sur les jours : le même départ que toute la suite « si tu tiens tes enveloppes »
    const vie = vieEnveloppes(M),
      dite = M.D.sim && M.D.sim.vie != null, // « et si je vivais avec 0 € ? » : zéro aussi est une réponse
      // « et si je vis avec 300 € en janvier ? » : ces jours-là à ce prix-là, les autres à leur rythme
      parJour = (autre) => {
        let t = 0;
        for (let i = 0; i < J; i++) {
          const m = addDays(M.today, i).slice(0, 7),
            v = vieMois(M, m, null);
          t += v == null ? autre : v / dim(m);
        }
        return t;
      },
      env = parJour(vie / MOIS_MOYEN);
    if (M.D.sim && M.D.sim.vieM) habitude.parJour = r2(parJour(habitude.parJour) / J);
    const tenu =
      vie > 0 || env > 0 || dite
        ? {id: 'env', nom: 'si tu tiens tes enveloppes', parJour: r2(env / J), base: vie, color: 'var(--g)'}
        : null;
    const cur = unMois('cur', m1, 'var(--c3)'),
      prev = unMois('prev', prevM(m1), 'var(--c1)');
    return tenu ? [tenu, habitude, cur, prev] : [cur, habitude, prev];
  }

  /* --- ce que tu dépenses vraiment par mois : tes 90 derniers jours connus, ramenés à un mois.
     La fenêtre glisse d'un jour à la fois : passer du 31 au 1er ne change rien à lui seul. --- */
  function parMois90(M, garde) {
    const nj = M.ops.length ? Math.min(90, diffDays(M.ops[0].date, M.connuLe) + 1) : 90,
      apres = addDays(M.connuLe, -nj);
    return r2(
      (-sum(
        M.ops.filter((o) => o.date > apres && o.date <= M.connuLe && garde(o)),
        (o) => o.montant
      ) *
        MOIS_MOYEN) /
        nj
    );
  }

  /* --- rythme habituel : médiane de 6 mois, l'exceptionnel sorti et montré (une grosse dépense isolée ne gonfle plus ton rythme) --- */
  function rythmeHabituel(M) {
    const mois = [];
    let m = prevM(M.vuMois);
    for (let i = 0; i < 6; i++) {
      if (M.stat[m]) mois.unshift(m);
      m = prevM(m);
    }
    const vari = (o) => (o.k === 'depense' || o.k === 'rembachat') && groupOf(o.cat).nom !== 'Charges fixes';
    const depuis = addDays(M.today, -365),
      par = {};
    M.ops.forEach((o) => {
      if (vari(o) && o.montant < 0 && o.date >= depuis) (par[o.cat] = par[o.cat] || []).push(-o.montant);
    });
    // exceptionnel : au moins 60 €, et au moins 3 fois l'achat médian de la même catégorie sur un an
    const exc = (o) =>
      o.montant < 0 && !o.rendu && -o.montant >= 60 && -o.montant >= 3 * median(par[o.cat] || [0]) && o.cat !== PERSO.enfant;
    const R = mois.map((x) => {
      const L = M.stat[x].ops.filter(vari),
        E = L.filter(exc),
        tot = -sum(L, (o) => o.montant),
        ex = -sum(E, (o) => o.montant);
      return {
        m: x,
        total: r2(tot),
        exceptionnel: r2(ex),
        ordinaire: r2(tot - ex),
        ops: E.map((o) => ({date: o.date, libelle: o.libelle, cat: o.cat, montant: o.montant}))
      };
    });
    const med = r2(median(R.map((x) => x.ordinaire)));
    return {
      mois: R,
      mediane: med,
      exc: (o) => vari(o) && exc(o),
      moyenne: R.length ? r2(sum(R, (x) => x.total) / R.length) : 0,
      exceptionnelMois: R.length ? r2(sum(R, (x) => x.exceptionnel) / R.length) : 0
    };
  }

  /* --- dettes : déjà rendu / reste --- */
  function dettes(M) {
    const ech = (M.D.echeances || []).filter((e) => e.type === 'dette' && e.statut !== 'annulé'),
      regle = reglees(M);
    const creds = {};
    ech.forEach((e) => {
      const c = e.beneficiaire || 'Autre';
      creds[c] = creds[c] || {nom: c, reste: 0, rendu: 0, prochaines: [], autrement: []};
      if (e.statut !== 'payé') {
        creds[c].reste += n(e.montant);
        creds[c].prochaines.push(e);
      } else if (!regle.has(e) && e.par !== 'compte') {
        // rendu sans passer par ton compte ; un virement se compte lui-même, plus bas
        creds[c].rendu += n(e.montant);
        creds[c].autrement.push(e);
      }
    });
    // « Virement à ta tante (voiture) » : une dette rendue porte le nom de la personne, lu dans le libellé
    const aQui = (t) => {
      const m = /^virement à (?:ta |ton )?([^(]+)/i.exec(t || '');
      return m ? m[1].trim().replace(/^./, (x) => x.toUpperCase()) : t || 'Autre';
    };
    M.ops
      .filter((o) => o.k === 'dette')
      .forEach((o) => {
        const lib = (o.libelle || '').toLowerCase();
        let c = Object.keys(creds).find((k) => lib.indexOf(k.toLowerCase()) >= 0);
        if (!c) {
          c = aQui(o.libelle);
          creds[c] = creds[c] || {nom: c, reste: 0, rendu: 0, prochaines: [], autrement: []};
        }
        creds[c].rendu += -o.montant;
        (creds[c].faits = creds[c].faits || []).push(o);
      });
    const list = Object.values(creds)
      .map((c) =>
        Object.assign(c, {total: c.rendu + c.reste, prochaines: c.prochaines.sort((a, b) => String(a.date).localeCompare(String(b.date)))})
      )
      .sort((a, b) => b.reste - a.reste);
    return {list, rendu: sum(list, (c) => c.rendu), reste: sum(list, (c) => c.reste)};
  }

  /* --- les sommes à payer : dans quel état est chacune --- */
  const prevueLe = (e) => String(e.date).slice(0, 10),
    fermee = (e) => e.statut === 'payé' || e.statut === 'annulé';
  // une charge que personne n'a vue passer après 30 jours sort du compte ; une dette envers quelqu'un reste due tant qu'elle n'est pas rendue
  const encoreDue = (M, e) => prevueLe(e) <= M.today && (e.type === 'dette' || diffDays(prevueLe(e), M.vuLe) <= 30);
  // tout ce qui reste à payer, le plus proche d'abord. Une date passée compte pour demain : la somme peut partir à tout moment
  const dues = (M, type) =>
    (M.D.echeances || [])
      .filter((e) => !fermee(e) && (!type || e.type === type) && (prevueLe(e) > M.today || encoreDue(M, e)))
      .map((e) => {
        const prevu = prevueLe(e),
          retard = prevu <= M.today;
        return {e, prevu, retard, d: retard ? addDays(M.today, 1) : prevu, v: n(e.montant)};
      })
      .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.prevu < b.prevu ? -1 : 1));
  // « le 5 mars », « prévu aujourd'hui, pas encore passé », « prévu le 5 mars, pas encore passé »
  const pasPasse = (M, d) =>
      d === M.today
        ? "prévu aujourd'hui, pas encore passé"
        : 'prévu le ' + fj(d) + (M.vieux && d > M.vuLe ? ', à vérifier' : ', pas encore passé'),
    quandDu = (M, e) => (prevueLe(e) > M.today || fermee(e) ? 'le ' + fj(prevueLe(e)) : pasPasse(M, prevueLe(e)));
  // une charge fixe sans historique (loyer, assurance) est passée ce mois-ci si une opération de son poste en fait au moins la moitié
  const vuCeMois = (M, e) => M.ops.some((o) => o.cat === e.categorie && o.date.slice(0, 7) === M.cur && -o.montant >= n(e.budget) / 2);
  /* Tes charges fixes d'aujourd'hui : celles que tes relevés montrent chaque mois, et celles que tu as annoncées et qui ont commencé
     (une assurance, un loyer), même si ta banque ne les a pas encore montrées assez souvent. Tes prévisions comptent les mêmes : un seul total partout. */
  function fixesDe(M) {
    const vues = new Set(M.rec.map((r) => r.cat)),
      L = (M.D.enveloppes || [])
        .filter((e) => e.type === 'fixe' && e.debut && String(e.debut).slice(0, 7) <= M.cur && !vues.has(e.categorie) && n(e.budget) > 0)
        .map((e) => {
          const du = String(e.debut).slice(0, 7),
            k = Math.round(n(e.jour)) || 5,
            ops = M.ops.filter((o) => o.cat === e.categorie && o.date.slice(0, 7) >= du && -o.montant >= n(e.budget) / 2),
            ici = ops.filter((o) => o.date.slice(0, 7) === M.cur),
            expected = dateEnv(e, M.cur),
            // elle est aussi notée dans tes sommes à payer : elle reste due tant que je ne l'ai pas vue passer
            notee = (M.D.echeances || []).some(
              (x) =>
                x.type !== 'dette' && x.statut !== 'annulé' && prevueLe(x).slice(0, 7) === M.cur && Math.abs(n(x.montant) - n(e.budget)) < 1
            );
          return {
            cat: e.categorie,
            libelle: e.categorie,
            montant: n(e.budget),
            jour: k,
            regle: {mode: 'report', k},
            annonce: e,
            mois: Array.from(new Set(ops.map((o) => o.date.slice(0, 7)).filter((m) => m < M.cur))).sort(),
            paid: ici.length ? ici[ici.length - 1] : null,
            expected,
            statut: ici.length ? 'payé' : !notee && diffDays(expected, M.vuLe) > 7 ? 'pas vu' : expected <= M.today ? 'imminent' : 'attendu'
          };
        });
    return L.length ? M.rec.concat(L).sort((a, b) => a.jour - b.jour) : M.rec;
  }
  // les postes prélevés chaque mois quand ce mois-là arrive : ceux d'aujourd'hui, et ceux que tu as annoncés pour d'ici là
  const postesFixes = (M, m) =>
    Array.from(
      new Set(
        M.fixes
          .map((r) => r.cat)
          .concat(
            (M.D.enveloppes || [])
              .filter((e) => e.type === 'fixe' && e.debut && String(e.debut).slice(0, 7) <= m && n(e.budget) > 0)
              .map((e) => e.categorie)
          )
      )
    );
  /* une somme à payer est réglée dès que la banque montre le même montant autour de sa date : au nom attendu (à 3 % près),
     ou au centime si le montant ne peut pas être une coïncidence (100 € et plus, ou des centimes). Une opération ne règle qu'une seule somme.
     Elle passe alors à « payé » dans toute la page, sans attendre ton agent. */
  function reglees(M) {
    if (M._reglees) return M._reglees;
    const R = (M._reglees = new Map()),
      pris = new Set(),
      mots = (e) =>
        plat(e.beneficiaire || '')
          .split(' ')
          .filter((x) => x.length >= 4);
    (M.D.echeances || [])
      .filter((e) => e.statut !== 'annulé' && !e.par && diffDays(M.today, prevueLe(e)) <= 20)
      .sort((a, b) => (prevueLe(a) < prevueLe(b) ? -1 : 1))
      .forEach((e) => {
        const du = n(e.montant),
          des = addDays(prevueLe(e), -20),
          W = mots(e);
        const lue = M.ops.find((o) => o.reconnue === cleDue(e));
        const o =
          lue ||
          M.ops.find((o) => {
            if (o.montant >= 0 || o.reconnue || o.date < des || pris.has(o) || (o.k !== 'depense' && o.k !== 'projet' && o.k !== 'dette'))
              return false;
            const ecart = Math.abs(-o.montant - du),
              l = ' ' + plat(o.libelle + ' ' + (o.precision || '')) + ' ',
              nomme = (e.type === 'dette' && o.k === 'dette') || W.some((x) => l.includes(' ' + x + ' '));
            return nomme ? ecart <= du * 0.03 + 0.005 : ecart < 0.005 && (du >= 100 || r2(du % 1) !== 0);
          });
        if (o) {
          pris.add(o);
          R.set(e, o);
          if (e.statut !== 'payé') e.vueParMoi = true;
          e.statut = 'payé';
          e.paye_le = o.date;
        }
      });
    return R;
  }
  // cette somme à payer est le prélèvement d'une charge que tu as annoncée (une assurance, un loyer) : son poste, sinon rien
  const annoncee = (M, e) =>
    ((M.fixes || []).find((r) => r.annonce && prevueLe(e).slice(0, 7) === M.cur && Math.abs(n(e.montant) - r.montant) < 1) || {}).cat || '';
  function obligations(M, from, to) {
    const out = [];
    const recCats = new Set(M.rec.map((r) => r.cat));
    let m = from.slice(0, 7);
    const du = dues(M),
      demain = addDays(M.today, 1);
    // une date passée n'efface pas une somme due : tant que la banque ne l'a pas vue passer, elle peut tomber demain
    const retard = (d, o) => {
      if (from === M.today || (from < demain && demain <= to))
        out.push(
          Object.assign(o, {
            date: demain,
            retard: true,
            prevu: d,
            note: pasPasse(M, d)
          })
        );
    };
    const echeance = (e) => ({
      date: prevueLe(e),
      label: nomDu(e),
      cat: e.type === 'dette' ? 'Remboursement' : e.objet || '',
      pour: e.type === 'dette' ? '' : annoncee(M, e), // la charge fixe qu'elle paie, quand c'en est une
      montant: n(e.montant),
      type: e.type === 'dette' ? 'dette' : 'echeance',
      note: e.type === 'dette' ? 'remboursement prévu' : 'échéance',
      sure: true,
      e
    });
    du.filter((x) => x.retard).forEach((x) => retard(x.prevu, echeance(x.e)));
    while (m <= to.slice(0, 7)) {
      M.rec.forEach((r) => {
        const d = datePrevue(r, m),
          sure = true,
          note = 'prélèvement habituel';
        if (m === M.cur) {
          if (r.statut === 'payé' || r.statut === 'pas vu') return;
          if (r.statut === 'imminent') {
            retard(d, {label: r.libelle, nu: r.libelle, cat: r.cat, montant: r.montant, type: 'fixe', sure});
            return;
          }
        }
        const tot = m !== M.cur && from.slice(0, 7) === M.cur && d <= M.payDate; // celui du mois prochain, mais attendu avant la paye
        if (d > from && d <= to)
          out.push({
            date: d,
            label: r.libelle,
            nu: r.libelle, // le même nom, sans le mois
            suivant: tot
              ? r.jumeau
                ? ' (' + MOISL[+m.slice(5, 7) - 1] + ')'
                : /\)$/.test(r.libelle)
                  ? ', celui ' + deMois(m)
                  : ' (celui ' + deMois(m) + ')'
              : '',
            cat: r.cat,
            montant: r.montant,
            type: 'fixe',
            note: tot ? note + ', peut passer avant ta paye' : note,
            sure
          });
      });
      const echM = (M.D.echeances || []).filter((e) => prevueLe(e).slice(0, 7) === m && e.statut !== 'annulé');
      (M.D.enveloppes || [])
        .filter((e) => e.type === 'fixe' && e.debut && String(e.debut) <= m && !recCats.has(e.categorie))
        .forEach((e) => {
          if (echM.some((x) => x.type !== 'dette' && Math.abs(n(x.montant) - n(e.budget)) < 1)) return; // déjà dans tes échéances ; une dette du même montant n'est pas un loyer
          const d = dateEnv(e, m);
          if (d <= M.today) {
            if (m === M.cur && diffDays(d, M.vuLe) <= 7 && !vuCeMois(M, e))
              retard(d, {label: e.categorie, cat: e.categorie, montant: n(e.budget), type: 'prevu', sure: !!e.jour});
            return;
          }
          if (d > from && d <= to)
            out.push({
              date: d,
              label: e.categorie,
              cat: e.categorie,
              montant: n(e.budget),
              type: 'prevu',
              note: e.jour ? 'le ' + Math.round(n(e.jour)) + ' du mois' : 'date estimée',
              sure: !!e.jour
            });
        });
      du.forEach((x) => {
        if (!x.retard && x.d.slice(0, 7) === m && x.d > from && x.d <= to) out.push(echeance(x.e));
      });
      m = nextM(m);
    }
    // celui de ce mois-ci n'est pas encore passé, et le suivant tombe avant la paye : le second dit son mois. Sinon sa date suffit
    const encore = {};
    out.forEach((o) => {
      if (o.nu && (o.retard || o.date.slice(0, 7) === M.cur)) encore[o.nu] = 1;
    });
    out.forEach((o) => {
      if (o.suivant && encore[o.nu]) o.label += o.suivant;
      delete o.suivant;
    });
    // le même jour, la plus en retard d'abord
    const vraie = (o) => o.date + (o.prevu || o.date);
    return out.sort((a, b) => (vraie(a) < vraie(b) ? -1 : vraie(a) > vraie(b) ? 1 : 0));
  }

  /* --- moteur fin de mois réelle --- */
  // la même somme, dans deux listes : son libellé peut dire son mois dans l'une et pas dans l'autre (« celui de mai »), jamais son nom nu
  const memeDue = (a, b) => a.date === b.date && a.montant === b.montant && (a.nu || a.label) === (b.nu || b.label);
  // une somme à payer avant ta paye ; quand je compte depuis un jour passé, une somme due depuis se paie avec elle
  const avantPaye = (M, o) => M.compte === M.today || (o.prevu || o.date) < M.payTient;
  function finDeMois(M, extra) {
    const list = obligations(M, M.today, addDays(M.payDate, -1)).filter((o) => avantPaye(M, o));
    const tot = sum(list, (o) => o.montant);
    const reste = r2(M.solde - tot - (extra || 0));
    const jours = M.joursAvantPaye;
    const scen = M.rythme.map((r) => {
      const conso = r2(r.parJour * jours);
      return Object.assign({}, r, {conso, soldePaye: r2(reste - conso)}); // avec son mois, ses jours et sa base : « d'où vient ce chiffre » s'ouvre dessus
    });
    // le plus probable : « comme d'habitude » (tout compté), sinon le premier rythme
    return {list, tot: r2(tot), reste, jours, parJour: r2(reste / jours), scen, hab: scen.find((s) => s.id === 'hab') || scen[0]};
  }

  /* --- les suites possibles de ton compte, jour par jour : une par moment semblable, avec tes prélèvements et tes payes à leur date.
   f = ta dépense par rapport à d'habitude (1 = pareil, 0,5 = moitié moins). --- */
  function suites(M) {
    if (M._suites !== undefined) return M._suites;
    const P = M.prev;
    if (!P || M.aveugle) return (M._suites = null); // partir d'un vieux solde qu'une paye a peut-être changé, ce serait inventer
    const J = M.fdm.jours,
      T = P.H - 1,
      C = P.chemins(),
      fin = addDays(M.today, T),
      bouge = {},
      connu = new Float64Array(T + 1),
      payes = [];
    obligations(M, M.today, fin).forEach((o) => {
      // le jour où ta paye est attendue, ce qui doit partir compte avant elle, comme dans ce qui te reste
      const d = !avantPaye(M, o) && o.date < M.payDate ? M.payDate : o.retard && M.payJour ? M.today : o.date;
      bouge[d] = (bouge[d] || 0) - o.montant;
    });
    for (let m = M.payMois, d = M.payDate; d <= fin; m = nextM(m), d = M.payeLe(m)) {
      bouge[d] = (bouge[d] || 0) + M.salaireMois(m);
      payes.push(diffDays(M.today, d));
    }
    for (let t = 0, s = M.solde; t <= T; t++) {
      s += bouge[addDays(M.today, t)] || 0;
      connu[t] = s;
    }
    // aujourd'hui compte pour un jour entier, comme dans « par jour », même la veille de la paye ; les jours sans nouvelles de ta banque ont coûté eux aussi
    const muet = M.vieux ? M.sansNouvelles : 0,
      J1 = J - muet,
      h = (t) => (t <= 0 ? (J1 > 1 ? muet : muet + 1) : t < J1 ? muet + (t * J1) / Math.max(1, J1 - 1) : Math.min(P.H, muet + t + 1));
    const lire = (c, x) => {
      const i = Math.floor(x),
        j = Math.min(P.H, i + 1);
      return c[i] + (c[j] - c[i]) * (x - i);
    };
    const vie = C.map((c) => {
        const l = new Float64Array(T + 1);
        for (let t = 0; t <= T; t++) l[t] = lire(c, h(t));
        return l;
      }),
      n = vie.length;
    // J : les jours de dépenses jusqu'à la paye, ceux sans nouvelles compris ; J1 : les jours qui restent à partir d'aujourd'hui
    const S = {T, J, J1, connu, payes, h, vie, n, jour: (t) => addDays(M.today, t), clair: payes.length ? payes[payes.length - 1] - 1 : T};
    S.solde = (q, t, f) => connu[t] - (f == null ? 1 : f) * vie[q][t];
    S.bande = (t, f) => {
      const L = Float64Array.from(vie, (l) => connu[t] - (f == null ? 1 : f) * l[t]).sort(),
        q = window.PREVOIR.quantile;
      return {lo: q(L, 0.1), me: q(L, 0.5), hi: q(L, 0.9)};
    };
    // la veille de la paye qui suit le jour t : c'est jusque-là que ton argent doit tenir
    S.fin = (t) => {
      const p = payes.find((x) => x > t);
      return p == null ? T : p - 1;
    };
    // chance d'être sous zéro ce jour-là
    S.risque = (t, f) => {
      f = f == null ? 1 : f;
      let k = 0;
      for (let q = 0; q < n; q++) if (connu[t] - f * vie[q][t] < 0) k++;
      return k / n;
    };
    // chance de passer sous zéro au moins un jour, de t à la veille de la paye suivante, avec un achat fait le jour t
    S.risqueDes = (t, prix, f) => {
      f = f == null ? 1 : f;
      const z = S.fin(t);
      let k = 0;
      for (let q = 0; q < n; q++) {
        const l = vie[q];
        for (let i = t; i <= z; i++)
          if (connu[i] - f * l[i] - prix < 0) {
            k++;
            break;
          }
      }
      return k / n;
    };
    // la dépense à ne pas dépasser (en part de ton habitude) pour que le risque reste acceptable ; null : même sans rien dépenser, ça ne passe pas
    S.effort = (t, prix, sur) => {
      if (S.risqueDes(t, prix, 1) <= sur) return 1;
      if (S.risqueDes(t, prix, 0) > sur) return null;
      let a = 0,
        b = 1;
      for (let i = 0; i < 12; i++) {
        const m = (a + b) / 2;
        if (S.risqueDes(t, prix, m) <= sur) a = m;
        else b = m;
      }
      return a;
    };
    return (M._suites = S);
  }
  const SUR = 0.15; // au-delà de 15 chances sur 100 de passer sous zéro, je ne dis plus « oui »
  /* --- aujourd'hui : ta part du budget jusqu'à la paye, moins ce que tu as déjà dépensé depuis ce matin --- */
  function partDuJour(M) {
    const F = M.fdm,
      deja = M.vieux
        ? 0
        : Math.max(
            0,
            r2(
              -sum(
                M.ops.filter(
                  (o) => o.date === M.today && (o.k === 'depense' || o.k === 'rembachat') && groupOf(o.cat).nom !== 'Charges fixes'
                ),
                (o) => o.montant
              )
            )
          ),
      part = Math.max(0, r2((F.reste + deja) / F.jours));
    return {deja, part, reste: F.reste < 0 ? 0 : Math.min(F.reste, Math.max(0, r2(part - deja)))};
  }
  // combien de jours de budget pour ce prix, aujourd'hui compris : 1 = il rentre dans ta journée ; null = même en ne dépensant rien d'autre, il ne passe pas
  function joursDeBudget(M, prix) {
    const F = M.fdm,
      R = partDuJour(M);
    R.n =
      M.aveugle || F.reste - prix < -0.004 || !(R.part > 0)
        ? null
        : prix <= R.reste + 0.004
          ? 1
          : 1 + Math.ceil((prix - R.reste) / R.part - 1e-6);
    if (R.n > F.jours) R.n = F.jours;
    // la veille du jour où tu peux recommencer à dépenser
    R.jusque = R.n ? addDays(M.today, R.n - 1) : null;
    return R;
  }
  const SERRE = 3; // au-delà de trois jours sans rien dépenser d'autre, ce n'est plus un petit achat
  /* --- le prix le plus haut qui passe aujourd'hui : sans danger, dans ta journée, ou en te serrant trois jours --- */
  function prixMax(M) {
    const S = suites(M),
      R = partDuJour(M);
    if (!S) return null;
    let a = 0,
      b = Math.max(0, M.solde);
    if (S.risqueDes(0, 0) <= SUR)
      for (let i = 0; i < 14; i++) {
        const m = (a + b) / 2;
        if (S.risqueDes(0, m) <= SUR) a = m;
        else b = m;
      }
    return Object.assign(R, {sur: a, serre: M.fdm.jours > SERRE ? Math.min(M.fdm.reste, r2(R.reste + (SERRE - 1) * R.part)) : R.reste});
  }
  /* --- un achat : pour chaque jour où tu pourrais le faire, la chance qu'il te mette sous zéro avant la paye suivante --- */
  function jugerAchat(M, prix, f) {
    const S = suites(M);
    if (!S) return null;
    const jours = [];
    for (let t = 0; t <= S.clair; t++) jours.push({t, date: S.jour(t), risque: S.risqueDes(t, prix, f), sans: S.risqueDes(t, 0, f)});
    const sur = jours.find((j) => j.risque <= SUR) || null,
      mini = Math.min(...jours.map((j) => j.risque)),
      moins = jours.find((j) => j.risque <= mini + 0.005),
      auj = jours[0],
      V = verdictAchat(M, prix, auj.risque, auj.sans, f);
    return Object.assign({prix, jours, sur, moins, meilleur: sur || moins, auj}, V);
  }
  /* --- le même achat, un autre jour : pour chaque jour de a à z, la chance qu'il te mette sous zéro avant la paye qui suit,
     et ce qu'il te resterait pour les jours d'après. Les mêmes règles qu'aujourd'hui, budget du jour compris. --- */
  function jugerAchatLe(M, prix, a, z) {
    const S = suites(M),
      F = M.fdm;
    if (!S) return null;
    const p0 = S.payes.length ? S.payes[0] : S.T + 1,
      // ce que tu auras dépensé d'ici là, comme d'habitude
      vecu = (t) => (t > 0 ? window.PREVOIR.quantile(Float64Array.from(S.vie, (l) => l[t - 1]).sort(), 0.5) : 0),
      L = [];
    for (let t = Math.max(0, a); t <= Math.min(z, S.clair); t++) {
      const fin = S.fin(t),
        apres = t >= p0, // après une paye : elle compte, et tout ce qui tombe jusqu'à la suivante aussi
        d0 = apres ? Math.max(...S.payes.filter((p) => p <= t)) : 0,
        risque = S.risqueDes(t, prix),
        sans = S.risqueDes(t, 0),
        reste = apres ? r2(S.connu[fin] - vecu(t)) : F.reste,
        jours = apres ? fin - t + 1 : F.jours,
        // ton budget d'un jour de cette période : le même du premier au dernier jour
        part = Math.max(0, r2((apres ? S.connu[fin] - vecu(d0) : F.reste) / (apres ? fin - d0 + 1 : F.jours))),
        R = t ? {deja: 0, part, reste: part, apres} : null;
      let V = t ? {verdict: risque <= SUR ? 'oui' : risque <= 0.35 ? 'juste' : 'non', jour: null} : verdictAchat(M, prix, risque, sans);
      if (R && V.verdict !== 'oui' && R.part > 0 && reste - prix > -0.004) {
        R.n = Math.max(1, Math.ceil(prix / R.part - 1e-6));
        R.jusque = addDays(M.today, t + R.n - 1);
        if (R.n === 1 && risque - sans <= SUR) V = {verdict: 'oui', jour: R};
        else if (V.verdict === 'non' && R.n <= Math.min(SERRE, fin - t + 1)) V = {verdict: 'juste', jour: R};
      }
      L.push(
        Object.assign(
          {
            t,
            date: S.jour(t),
            risque,
            sans,
            apres,
            reste,
            jours,
            part,
            paye: S.jour(fin + 1),
            periode: S.payes.filter((p) => p <= t).length
          },
          V
        )
      );
    }
    return L;
  }
  // le premier jour, après aujourd'hui, où ce prix passe
  function premierOui(M, prix) {
    const S = suites(M);
    return (S && jugerAchatLe(M, prix, 1, S.clair).find((x) => x.verdict === 'oui')) || null;
  }
  /* Deux questions, pas une : est-ce que ce prix te met en danger, et est-ce qu'il tient dans ton budget ?
     Quand c'est ton rythme habituel qui te mène sous zéro, un petit achat n'y est pour rien : s'il rentre dans ta journée, c'est oui.
     jour : le verdict vient de ton budget du jour (R.n = nombre de jours de budget), pas du risque. */
  function verdictAchat(M, prix, risque, sans, f) {
    const v = risque <= SUR ? 'oui' : risque <= 0.35 ? 'juste' : 'non',
      R = v === 'oui' || (f != null && Math.abs(f - 1) > 0.012) ? null : joursDeBudget(M, prix);
    if (R && R.n === 1 && risque - sans <= SUR) return {verdict: 'oui', jour: R};
    if (R && v === 'non' && R.n && R.n <= SERRE) return {verdict: 'juste', jour: R};
    return {verdict: v, jour: null};
  }
  // la même phrase partout où un achat est jugé sur ton budget du jour (p : comment écrire une somme ; R.apres : un autre jour qu'aujourd'hui)
  function achatDuJour(M, prix, R, p) {
    p = p || eur;
    if (R.n === 1 && R.apres != null)
      return p(prix) + ', ça rentre dans ton budget du jour, ' + (R.apres ? 'environ ' : '') + '<b>' + p(R.part) + '</b>.';
    return R.n === 1
      ? p(prix) +
          ', ça rentre dans ta journée : ' +
          (R.deja
            ? 'il te reste <b>' + p(R.reste) + "</b> à dépenser aujourd'hui, après tes " + p(R.deja)
            : 'tu peux dépenser <b>' + p(R.reste) + "</b> aujourd'hui") +
          '.'
      : p(prix) + ", c'est " + R.n + " jours de budget. Ça passe si tu ne dépenses rien d'autre jusqu'au " + fj(R.jusque) + ' compris.';
  }
  // et le vrai danger, qui ne vient pas de lui
  function achatRythme(M, a, p, apres) {
    const h = M.fdm.scen[1].parJour;
    return (
      (a.sans > SUR ? "Le danger, c'est ton rythme : à " : 'À ') +
      (p || eur)(h) +
      " par jour comme d'habitude, " +
      (apres ? sousZero(a.sans) + ' avant la paye suivante' : risqueDit(M, a.sans)) +
      (chances(a.risque) === chances(a.sans) ? ', avec ou sans cet achat.' : ' sans cet achat, ' + chances(a.risque) + ' avec.')
    );
  }
  /* une chance, dite comme on la dit : « 7 chances sur 10 », « 1 chance sur 20 » */
  // un nom de prélèvement et son prix, sans écrire deux fois le même montant
  const avecPrix = (l, v) => {
    const nu = (t) => String(t).replace(/[\u00a0\u202f\s]/g, '');
    return esc(l) + (nu(l).indexOf(nu(eur(v))) >= 0 ? '' : ' (' + eur(v) + ')');
  };
  // le point le plus bas des n prochains mois si tu tiens tes enveloppes
  function plusBas(M, n) {
    let r = null;
    M.traj.A.slice(0, n).forEach((v, i) => {
      if (!r || v < r.v) r = {m: M.traj.months[i], v};
    });
    return r;
  }
  // ce qui est sorti du compte, et de quoi c'est fait : vivre, les projets payés à part, les dettes rendues
  function decoupe(L) {
    const R = {tot: 0, vie: 0, projets: 0, dettes: 0, rendus: 0, noms: []};
    L.forEach((o) => {
      if (isInterne(o.cat) || o.k === 'revenu' || o.k === 'pret') return;
      if (o.montant > 0) {
        if (o.k !== 'dette') R.rendus += o.montant;
        return;
      }
      R.tot -= o.montant;
      if (o.k === 'projet') {
        R.projets -= o.montant;
        if (R.noms.indexOf(o.cat) < 0) R.noms.push(o.cat);
      } else if (o.k === 'dette') R.dettes -= o.montant;
      else R.vie -= o.montant;
    });
    ['tot', 'vie', 'projets', 'dettes', 'rendus'].forEach((k) => (R[k] = r2(R[k])));
    R.dit = [
      [R.vie, ' pour vivre'],
      [R.projets, R.noms.length === 1 ? ' de ' + R.noms[0].toLowerCase() : ' de projets'],
      [R.dettes, ' de dettes rendues']
    ]
      .filter((x) => x[0] > 0.004)
      .map((x) => eur(x[0]) + x[1])
      .join(', ');
    return R;
  }
  const sorti = (M, m) => decoupe(M.ops.filter((o) => o.mois === m));
  function chances(p) {
    if (p < 0.005) return 'presque aucune chance';
    if (p > 0.955) return 'presque sûr';
    if (p < 0.37)
      return (
        '1 chance sur ' +
        [100, 50, 40, 30, 25, 20, 15, 12, 10, 8, 7, 6, 5, 4, 3].reduce((a, b) => (Math.abs(1 / b - p) < Math.abs(1 / a - p) ? b : a))
      );
    if (p >= 0.45 && p < 0.55) return '1 chance sur 2';
    return Math.min(9, Math.round(p * 10)) + ' chances sur 10';
  }
  // la même chose en phrase : « tu as 7 chances sur 10 de passer sous zéro » (gras : mot clé en gras)
  function sousZero(p, gras) {
    const g = (t) => (gras ? '<b>' + t + '</b>' : t);
    return p < 0.005
      ? "tu n'as " + g('presque aucune chance') + ' de passer sous zéro'
      : p > 0.955
        ? 'tu passes ' + g('presque à coup sûr') + ' sous zéro'
        : 'tu as ' + g(chances(p)) + ' de passer sous zéro';
  }

  /* où est cet argent ? « sur ton compte » seulement si ta banque dit ce chiffre-là. Tant qu'un paiement par carte n'est pas débité,
     elle en dit un autre : je le dis, sinon elle a l'air de me contredire. */
  function ecartBanque(M) {
    const A = M.audit;
    return A && A.explique ? r2(A.banque - M.solde) : 0;
  }
  function surCompte(M) {
    const d = ecartBanque(M);
    return d > 0.004 ? 'une fois tes derniers achats débités' : d < -0.004 ? 'tout compté' : 'sur ton compte';
  }
  /* d'où je tiens le chiffre de ta banque : son mail du matin, ou ton appli quand tu l'as recopiée. Jamais « ton appli affiche » de moi-même :
     elle peut retirer un paiement par carte avant ce mail, et je ne la vois pas. */
  function quiDit(source) {
    const x = String(source || '');
    return /\bmail\b|alerte|top infos/i.test(x) ? 'le mail de ta banque' : /^toi|appli/i.test(x) ? 'ton appli' : 'ta banque';
  }
  // « le mail de ta banque dit 1 000 € » ; dire : la façon d'écrire un montant
  function banqueDit(M, dire) {
    return quiDit(M.audit.source) + (M.vieux ? ' disait ' : ' dit ') + (dire || eur)(M.audit.banque);
  }
  // ce qu'elle disait un soir passé : son mail du lendemain matin donne ce solde-là, un relevé celui du jour où il s'arrête
  function banqueLe(M, d) {
    const L = M.soldes || [],
      x = L.filter((s) => s.date === addDays(d, 1) && deLaNuit(s)).pop() || L.filter((s) => s.date === d && s.source === 'relevé').pop();
    if (!x) return null;
    // le mail porte la date du lendemain : je la dis, sinon tu lirais un autre chiffre dans celui du jour
    const releve = x.source === 'relevé',
      quand = x.date === M.today ? 'ce matin, ' : 'le ' + fj(x.date) + ' au matin, ';
    return {
      v: n(x.solde_banque != null ? x.solde_banque : x.solde),
      le: x.date,
      releve,
      dit: releve ? 'ton relevé dit' : quand + quiDit(x.source) + ' disait'
    };
  }
  // la fin de « tu avais 1 000 € », un soir passé : « sur ton compte » seulement si ta banque disait ce chiffre-là
  function ceSoirLa(M, d, v, dire) {
    if (d >= M.today) return ' ' + surCompte(M) + '.';
    const k = banqueLe(M, d),
      e = k ? r2(k.v - v) : 0;
    if (!k) return '.';
    if (Math.abs(e) < 0.005) return ' sur ton compte.';
    return (
      (e > 0 ? ' une fois tes achats débités. ' : ' tout compté. ') +
      k.dit.replace(/^./, (x) => x.toUpperCase()) +
      ' ' +
      (dire || eur)(k.v) +
      '.'
    );
  }
  // la même chose en deux mots, sous un solde passé ; rien si ta banque disait pareil, ou si je ne sais pas ce qu'elle disait
  function noteSoir(M, d, v, dire) {
    const k = banqueLe(M, d);
    if (!k || Math.abs(k.v - v) < 0.005) return '';
    const pas = k.le === M.today ? "n'y sont pas encore" : "n'y étaient pas encore";
    return k.dit + ' ' + (dire || eur)(k.v) + (k.v > v ? ' : des achats déjà faits ' : ' : des sommes déjà reçues ') + pas;
  }
  // sous un solde : pourquoi ta banque en dit un autre ; rien si elle dit le même
  function noteBanque(M, dire) {
    const d = ecartBanque(M),
      q = dire || eur;
    if (Math.abs(d) < 0.005) return '';
    return (
      banqueDit(M, q) + ' : ' + (d > 0 ? q(d) + " déjà dépensés n'y sont pas encore" : "ce que tu viens de recevoir n'y est pas encore")
    );
  }

  /* ce qui manque avant la paye, avec les mêmes mots partout ; null si ton argent va jusque-là.
     Le jour où la paye est attendue, rien n'est perdu : tout dépend d'elle. */
  function manque(M) {
    const v = r2(-M.fdm.reste);
    if (v < 0.005) return null;
    if (M.vieux)
      return {
        v,
        etiq: 'Il allait te manquer',
        sous: "ta banque n'a rien envoyé depuis",
        pourquoi: 'Pourquoi il allait te manquer',
        dire: (x) => 'Le ' + fj(M.vuLe) + ', il allait te manquer ' + x + ' ' + M.payJusqua + '.'
      };
    return M.payJour
      ? {
          v,
          etiq: 'Sans ta paye, il manquerait',
          sous: 'elle ' + M.payDit,
          pourquoi: 'Pourquoi il manquerait',
          dire: (x) => 'Sans ta paye, il te manquerait ' + x + ' : elle ' + M.payDit + '.'
        }
      : {
          v,
          etiq: 'Il va te manquer',
          sous: M.payDici,
          pourquoi: 'Pourquoi il va te manquer',
          dire: (x) => 'Il va te manquer ' + x + ' ' + M.payDici + '.'
        };
  }
  // le risque jusqu'à la paye, en phrase ; quand les sommes promises dépassent déjà ton solde, ce n'est plus une question de chance
  function risqueDit(M, r, gras) {
    const g = (t) => (gras ? '<b>' + t + '</b>' : t);
    if (M.fdm.reste < 0)
      return M.payJour && !M.vieux
        ? 'tu ne passes sous zéro ' + g("que si ta paye n'arrive pas")
        : 'tu passes ' + g('sous zéro') + ' avant ta paye si tout ce qui est promis tombe';
    return sousZero(r, gras) + (M.payAttendue ? ' avant ta paye' : ' avant le ' + fj(M.payDate));
  }

  /* --- projection mois par mois --- */
  // à partir de l'embauche, la vie courante coûte plus cher : la même règle pour les 6 premiers mois et pour la suite
  const embauche = (M) => {
    const pf = M.profil,
      r = (pf.revenus || []).find((x) => n(x.net) >= 1500);
    return {m: r ? String(r.du) : '2029-10', plus: pf.hausse_train_de_vie_embauche != null ? n(pf.hausse_train_de_vie_embauche) : 0.3};
  };
  const vieMois = (M, m, base) => {
    const v = M.D.sim && M.D.sim.vieM;
    return v && m >= v.du && m <= (v.au || '9999-12') ? n(v.v) : base;
  };
  function projection(M) {
    const budVar = vieEnveloppes(M);
    const reel = parMois90(M, (o) => (o.k === 'depense' || o.k === 'rembachat') && groupOf(o.cat).nom !== 'Charges fixes');
    let cachees = r2(sum(M.payCachees, (m) => M.salaireMois(m)));
    // une paye reçue en avance laisse un mois entier sans paye devant toi : ce qu'un scénario y change compte aussi
    for (let x = nextM(M.cur); x < M.payMois; x = nextM(x)) if (!M.payCachees.includes(x)) cachees = r2(cachees + M.enPlus(x));
    const base = r2(M.fdm.scen[0].soldePaye + cachees); // la veille de ta paye, si tu tiens tes enveloppes
    const rows = [];
    let a = base,
      b = r2(M.fdm.scen[1].soldePaye + cachees);
    let m = M.payMois;
    // les jours d'avant ta paye sont déjà comptés un par un dans la base : son mois ne compte plus que pour les jours qui restent, elle comprise
    const reste1 = (dim(m) - dayOf(M.payDate) + 1) / dim(m);
    for (let i = 0; i < 6; i++) {
      const from = addDays(m + '-01', -1),
        to = mdate(m, dim(m));
      const obl = obligations(M, from, to).filter(
        (o) => !((o.retard && (i > 0 || avantPaye(M, o))) || (i === 0 && o.date < M.payDate && M.fdm.list.some((x) => memeDue(x, o))))
      );
      const fixe = r2(
        sum(
          obl.filter((o) => o.type === 'fixe' || o.type === 'prevu'),
          (o) => o.montant
        )
      );
      const ech = r2(
        sum(
          obl.filter((o) => o.type === 'echeance'),
          (o) => o.montant
        )
      );
      const det = r2(
        sum(
          obl.filter((o) => o.type === 'dette'),
          (o) => o.montant
        )
      );
      const sal = M.salaireMois(m);
      const part = i ? 1 : reste1,
        cher = m >= embauche(M).m ? 1 + embauche(M).plus : 1,
        vA = r2(vieMois(M, m, budVar) * cher * part),
        vB = r2(vieMois(M, m, reel) * cher * part);
      const finA = r2(a + sal - fixe - ech - det - vA);
      const finB = r2(b + sal - fixe - ech - det - vB);
      rows.push({m, part, debutA: a, salaire: sal, fixe, ech, det, varA: vA, varB: vB, finA, finB, obl});
      a = finA;
      b = finB;
      m = nextM(m);
    }
    return {rows, budVar, reel, base, cachees};
  }

  /* --- plan des mois tendus : vie courante tenable sans passer sous 20 € --- */
  function vieTenable(rows, start, detOf) {
    let cum = start - 20,
      mois = 0,
      v = Infinity,
      worst = null;
    rows.forEach((r) => {
      cum += r.salaire - r.fixe - r.ech - (detOf ? detOf(r) : r.det);
      mois += r.part || 1; // le mois de ta paye ne compte que depuis elle
      const x = cum / mois;
      if (x < v) {
        v = x;
        worst = r.m;
      }
    });
    return {v: r2(Math.max(v, 0)), brut: r2(v), worst};
  }
  function planTenable(M) {
    const P = M.proj;
    const rows = P.rows.slice(0, 5);
    return {rows, base: vieTenable(rows, P.base), env: P.budVar, reel: P.reel};
  }

  /* --- trajectoire longue : salaire prévu (fiche), charges, dettes, vie courante --- */
  function trajectoire(M) {
    const P = M.proj,
      hireM = embauche(M).m,
      infl = embauche(M).plus;
    const last = P.rows[P.rows.length - 1];
    const months = P.rows.map((r) => r.m),
      A = P.rows.map((r) => r.finA),
      B = P.rows.map((r) => r.finB),
      S = P.rows.map((r) => r.salaire),
      O = P.rows.map((r) => r.fixe + r.ech + r.det);
    let a = last.finA,
      b = last.finB,
      m = nextM(last.m);
    while (m <= '2034-12') {
      const out = sum(obligations(M, addDays(m + '-01', -1), mdate(m, dim(m))), (o) => o.montant);
      const sal = M.salaireMois(m),
        k = m >= hireM ? 1 + infl : 1;
      a = r2(a + sal - out - vieMois(M, m, P.budVar) * k);
      b = r2(b + sal - out - vieMois(M, m, P.reel) * k);
      months.push(m);
      A.push(a);
      B.push(b);
      S.push(sal);
      O.push(out);
      m = nextM(m);
    }
    const first = (arr, v) => {
      const i = arr.findIndex((x) => x >= v);
      return i >= 0 ? months[i] : null;
    };
    const at = (arr, mm) => {
      const i = months.indexOf(mm);
      return i >= 0 ? arr[i] : null;
    };
    return {months, A, B, S, O, hireM, infl, first, at};
  }
  const ageAt = (M, m) => {
    const b = M.profil.ne_le;
    if (!b) return null;
    const y = +m.slice(0, 4) - +b.slice(0, 4);
    return +m.slice(5, 7) >= +b.slice(5, 7) ? y : y - 1;
  };

  /* ================= graphiques ================= */
  // chaque courbe se redessine avec son écran : quand il s'ouvre, quand une carte se déplie, quand la fenêtre change de taille
  const RENDERERS = []; // {v : l'écran, f : le dessin}
  let VUE_DE = '';
  function onResize(fn) {
    RENDERERS.push({v: VUE_DE, f: fn});
    fn();
  }
  const redessiner = (v) =>
    RENDERERS.forEach((x) => {
      if (!v || !x.v || x.v === v) x.f();
    });
  // ce qui est dessiné pendant f appartient à l'écran v
  function dansVue(v, f) {
    const avant = VUE_DE;
    VUE_DE = v || '';
    try {
      return f();
    } finally {
      VUE_DE = avant;
    }
  }
  function oublierVue(v) {
    for (let i = RENDERERS.length - 1; i >= 0; i--) if (!v || RENDERERS[i].v === v) RENDERERS.splice(i, 1);
  }
  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => redessiner(window.NEO ? VIEW : ''), 120);
  });
  function tipShow(el, x, y, html) {
    let t = el.querySelector('.tip');
    if (!t) {
      t = document.createElement('div');
      t.className = 'tip';
      el.appendChild(t);
    }
    t.innerHTML = html;
    t.hidden = false;
    const w = el.clientWidth;
    const tw = t.offsetWidth || 180;
    t.style.left = Math.max(0, Math.min(w - tw, x - tw / 2)) + 'px';
    t.style.top = Math.max(0, y - (t.offsetHeight || 50) - 10) + 'px';
  }
  function tipHide(el) {
    const t = el.querySelector('.tip');
    if (t) t.hidden = true;
  }
  const niceMax = (v) => {
    if (v <= 0) return 10;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  };
  // « 1,25 k€ », « 2,5 € » : une graduation dit son chiffre exact, jamais « 3,8 k€ » pour 3 750
  const kfmt = (v) => {
    const a = Math.abs(v),
      k = a >= 1000;
    return (v < 0 ? '−' : '') + String(Math.round((k ? a / 1000 : a) * 100) / 100).replace('.', ',') + (k ? ' k€' : ' €');
  };

  /* barres empilées + ligne(s), sélection au toucher */
  function stackChart(el, rows, opts) {
    opts = opts || {};
    let sel = opts.sel != null ? opts.sel : -1;
    function draw() {
      const W = Math.max(el.clientWidth, 280),
        H = opts.h || 240,
        pl = 44,
        pr = 8,
        pt = 12,
        pb = 26;
      const tops = rows.map((r) =>
        Math.max(
          sum(r.parts, (p) => Math.max(p.v, 0)),
          ...(r.lines || []).map((l) => l.v)
        )
      );
      // des pas ronds, et autant qu'il en faut pour dépasser la plus haute barre : pas une moitié de vide au-dessus
      const haut = Math.max(...tops, 1),
        pas = niceMax(haut / 4),
        nb = Math.ceil(haut / pas - 1e-9),
        max = pas * nb;
      const iw = W - pl - pr,
        ih = H - pt - pb,
        bw = iw / rows.length;
      const y = (v) => pt + ih - (v / max) * ih;
      let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label || 'graphique') + '">';
      for (let i = 0; i <= nb; i++) {
        const v = pas * i;
        s +=
          '<line x1="' +
          pl +
          '" x2="' +
          (W - pr) +
          '" y1="' +
          y(v) +
          '" y2="' +
          y(v) +
          '" stroke="var(--grid)"/><text x="' +
          (pl - 6) +
          '" y="' +
          (y(v) + 4) +
          '" text-anchor="end">' +
          kfmt(v) +
          '</text>';
      }
      const step = Math.ceil(rows.length / Math.floor(iw / 42));
      rows.forEach((r, i) => {
        let acc = 0;
        const x = pl + i * bw + bw * 0.15,
          w = bw * 0.7;
        if (i === sel) s += '<rect x="' + (pl + i * bw) + '" y="' + pt + '" width="' + bw + '" height="' + ih + '" fill="var(--soft)"/>';
        r.parts.forEach((p) => {
          if (p.v <= 0) return;
          const h = (p.v / max) * ih;
          s +=
            '<rect x="' +
            x +
            '" y="' +
            (y(acc) - h) +
            '" width="' +
            w +
            '" height="' +
            Math.max(h - 1, 0.5) +
            '" fill="' +
            p.color +
            '" rx="2"' +
            (sel >= 0 && i !== sel ? ' opacity=".45"' : '') +
            '/>';
          acc += p.v;
        });
        if (i % step === 0)
          s += '<text x="' + (pl + i * bw + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(r.label) + '</text>';
      });
      ((rows[0] && rows[0].lines) || []).forEach((l0, li) => {
        const pts = rows.map((r, i) => pl + i * bw + bw / 2 + ',' + y(r.lines[li].v)).join(' ');
        s +=
          '<polyline points="' +
          pts +
          '" fill="none" stroke="' +
          l0.color +
          '" stroke-width="2.5"' +
          (l0.dash ? ' stroke-dasharray="5 4"' : '') +
          '/>';
        rows.forEach((r, i) => {
          s +=
            '<circle cx="' +
            (pl + i * bw + bw / 2) +
            '" cy="' +
            y(r.lines[li].v) +
            '" r="' +
            (i === sel ? 4.5 : 2.5) +
            '" fill="' +
            l0.color +
            '"/>';
        });
      });
      s += '<rect x="' + pl + '" y="0" width="' + iw + '" height="' + H + '" fill="transparent" class="hit"/></svg>';
      el.innerHTML = s;
      const svg = el.querySelector('svg');
      const idx = (ev) => {
        const b = svg.getBoundingClientRect();
        const px = ((ev.clientX - b.left) * W) / b.width;
        return Math.max(0, Math.min(rows.length - 1, Math.floor((px - pl) / bw)));
      };
      const show = (i) => {
        const r = rows[i];
        const b = svg.getBoundingClientRect();
        const sc = b.width / W;
        let h = '<b>' + esc(r.title || r.label) + '</b>';
        r.parts.forEach((p) => {
          if (p.v) h += '<br>' + esc(p.name) + ' : ' + eur0(p.v);
        });
        (r.lines || []).forEach((l) => {
          h += '<br>' + esc(l.name) + ' : ' + eur0(l.v);
        });
        tipShow(el, (pl + i * bw + bw / 2) * sc, y(tops[i]) * sc, h);
      };
      svg.addEventListener('pointermove', (ev) => {
        if (ev.pointerType === 'mouse') show(idx(ev));
      });
      svg.addEventListener('pointerleave', () => tipHide(el));
      svg.addEventListener('click', (ev) => {
        const i = idx(ev);
        sel = i;
        draw();
        show(i);
        if (opts.onPick) opts.onPick(i);
      });
    }
    onResize(draw);
  }

  /* courbes (une ou plusieurs séries), avec repères */
  function lineChart(el, labels, series, opts) {
    opts = opts || {};
    function draw() {
      const W = Math.max(el.clientWidth, 280),
        H = opts.h || 220,
        pl = 48,
        pr = 10,
        pt = 14,
        pb = 26;
      const all = [].concat(...series.map((s) => s.v)).concat([0]);
      let mx = Math.max(...all),
        mn = Math.min(...all, 0);
      const st = niceMax((mx - mn) / 4 || 10);
      mn = Math.floor(mn / st) * st;
      mx = Math.ceil(mx / st) * st;
      if (mx === mn) mx = mn + st;
      const iw = W - pl - pr,
        ih = H - pt - pb,
        k = labels.length;
      const x = (i) => pl + (k <= 1 ? iw / 2 : (i * iw) / (k - 1));
      const y = (v) => pt + ih - ((v - mn) / (mx - mn)) * ih;
      let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label || 'courbe') + '">';
      for (let v = mn; v <= mx + 1e-9; v += st) {
        s +=
          '<line x1="' +
          pl +
          '" x2="' +
          (W - pr) +
          '" y1="' +
          y(v) +
          '" y2="' +
          y(v) +
          '" stroke="var(--grid)"/><text x="' +
          (pl - 6) +
          '" y="' +
          (y(v) + 4) +
          '" text-anchor="end">' +
          kfmt(v) +
          '</text>';
      }
      if (mn < 0 || opts.zero)
        s +=
          '<line x1="' +
          pl +
          '" x2="' +
          (W - pr) +
          '" y1="' +
          y(0) +
          '" y2="' +
          y(0) +
          '" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="6 4"/>';
      (opts.marks || []).forEach((mk) => {
        s +=
          '<line x1="' +
          x(mk.i) +
          '" x2="' +
          x(mk.i) +
          '" y1="' +
          pt +
          '" y2="' +
          (pt + ih) +
          '" stroke="var(--mut)" stroke-dasharray="3 3"/><text x="' +
          (x(mk.i) + 4) +
          '" y="' +
          (pt + 10) +
          '">' +
          esc(mk.t) +
          '</text>';
      });
      const step = Math.ceil(k / Math.floor(iw / 48));
      // la dernière date est toujours écrite, calée au bord ; celle d'avant s'efface si elle la touche
      labels.forEach((l, i) => {
        const bout = i === k - 1 && k > 1;
        if (!bout && (i % step !== 0 || (k > 1 && x(k - 1) - x(i) < 62))) return;
        s +=
          '<text x="' +
          (bout ? W - 2 : x(i)) +
          '" y="' +
          (H - 8) +
          '" text-anchor="' +
          (bout ? 'end' : 'middle') +
          '">' +
          esc(l) +
          '</text>';
      });
      series.forEach((se) => {
        const pts = se.v.map((v, i) => x(i) + ',' + y(v)).join(' ');
        if (se.area)
          s +=
            '<polygon points="' +
            x(0) +
            ',' +
            y(Math.max(mn, 0)) +
            ' ' +
            pts +
            ' ' +
            x(k - 1) +
            ',' +
            y(Math.max(mn, 0)) +
            '" fill="' +
            se.color +
            '" opacity=".12"/>';
        s +=
          '<polyline points="' +
          pts +
          '" fill="none" stroke="' +
          se.color +
          '" stroke-width="2.5" stroke-linejoin="round"' +
          (se.dash ? ' stroke-dasharray="6 4"' : '') +
          '/>';
        se.v.forEach((v, i) => {
          if (v < 0 && opts.negDots !== false) s += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3" fill="var(--bad)"/>';
        });
      });
      s += '<line class="cur" x1="0" x2="0" y1="' + pt + '" y2="' + (pt + ih) + '" stroke="var(--ink)" opacity="0"/>';
      s += '<rect x="' + pl + '" y="0" width="' + iw + '" height="' + H + '" fill="transparent"/></svg>';
      el.innerHTML = s;
      const svg = el.querySelector('svg'),
        cur = svg.querySelector('.cur');
      const idx = (ev) => {
        const b = svg.getBoundingClientRect();
        const px = ((ev.clientX - b.left) * W) / b.width;
        return Math.max(0, Math.min(k - 1, Math.round((px - pl) / (iw / Math.max(k - 1, 1)))));
      };
      const show = (i) => {
        const b = svg.getBoundingClientRect();
        const sc = b.width / W;
        cur.setAttribute('x1', x(i));
        cur.setAttribute('x2', x(i));
        cur.setAttribute('opacity', '.4');
        let h = '<b>' + esc((opts.titles || labels)[i]) + '</b>';
        series.forEach((se) => {
          h += '<br>' + esc(se.name) + ' : ' + eur(se.v[i]);
        });
        if (opts.extra && opts.extra[i]) h += '<br>' + opts.extra[i];
        tipShow(el, x(i) * sc, y(Math.max(...series.map((se) => se.v[i]))) * sc, h);
      };
      svg.addEventListener('pointermove', (ev) => show(idx(ev)));
      svg.addEventListener('click', (ev) => show(idx(ev)));
      svg.addEventListener('pointerleave', () => {
        tipHide(el);
        cur.setAttribute('opacity', '0');
      });
    }
    onResize(draw);
    return draw;
  }

  function donut(el, parts, onPick, mot) {
    const tot = sum(parts, (p) => p.v) || 1;
    let a = -Math.PI / 2,
      s = '<svg viewBox="0 0 220 220" style="max-width:240px;margin:0 auto" role="img" aria-label="répartition">';
    parts.forEach((p, i) => {
      const f = p.v / tot,
        a2 = a + f * Math.PI * 2;
      const L = f > 0.5 ? 1 : 0;
      const P = (t, r) => 110 + r * Math.cos(t) + ' ' + (110 + r * Math.sin(t));
      s +=
        '<path data-i="' +
        i +
        '" d="M ' +
        P(a, 100) +
        ' A 100 100 0 ' +
        L +
        ' 1 ' +
        P(a2 - 0.0001, 100) +
        ' L ' +
        P(a2 - 0.0001, 62) +
        ' A 62 62 0 ' +
        L +
        ' 0 ' +
        P(a, 62) +
        ' Z" fill="' +
        p.color +
        '" stroke="var(--card)" stroke-width="2" style="cursor:pointer"/>';
      a = a2;
    });
    s +=
      '<text x="110" y="106" text-anchor="middle" style="font:700 20px Space Grotesk,Inter,sans-serif;fill:var(--ink)">' +
      eur0(tot) +
      '</text><text x="110" y="128" text-anchor="middle">' +
      (mot || 'dépensés') +
      '</text></svg>';
    el.innerHTML = s;
    el.querySelectorAll('path').forEach((p) => p.addEventListener('click', () => onPick && onPick(+p.getAttribute('data-i'))));
  }
  function spark(vals, color) {
    const W = 90,
      H = 24,
      mx = Math.max(...vals, 1);
    const k = vals.length;
    const pts = vals.map((v, i) => (k <= 1 ? W / 2 : (i * W) / (k - 1)) + ',' + (H - 2 - (v / mx) * (H - 4))).join(' ');
    return (
      '<svg width="' +
      W +
      '" height="' +
      H +
      '" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" aria-hidden="true"><polyline points="' +
      pts +
      '" fill="none" stroke="' +
      (color || 'var(--c1)') +
      '" stroke-width="2"/></svg>'
    );
  }
  function gauge(p, mark, color, center, label, sub) {
    const r = 52,
      c = Math.PI * r,
      v = Math.max(0, Math.min(p, 1));
    let s =
      '<svg viewBox="0 0 140 84" aria-hidden="true"><path d="M18 74 A52 52 0 0 1 122 74" fill="none" stroke="var(--soft)" stroke-width="13" stroke-linecap="round"/>';
    // rien de dépensé : pas même un point, que le bout arrondi dessinerait
    if (v > 0)
      s +=
        '<path d="M18 74 A52 52 0 0 1 122 74" fill="none" stroke="' +
        color +
        '" stroke-width="13" stroke-linecap="round" stroke-dasharray="' +
        c * v +
        ' ' +
        c +
        '"/>';
    if (mark != null) {
      const t = Math.PI * (1 - Math.max(0, Math.min(mark, 1)));
      s +=
        '<line x1="' +
        (70 + 42 * Math.cos(t)) +
        '" y1="' +
        (74 - 42 * Math.sin(t)) +
        '" x2="' +
        (70 + 62 * Math.cos(t)) +
        '" y2="' +
        (74 - 62 * Math.sin(t)) +
        '" stroke="var(--ink)" stroke-width="2.5"/>';
    }
    s +=
      '<text x="70" y="70" text-anchor="middle" style="font:700 19px Space Grotesk,Inter,sans-serif;fill:var(--ink)">' +
      esc(center) +
      '</text></svg>';
    return '<div class="gauge">' + s + '<b>' + esc(label) + '</b><small>' + esc(sub) + '</small></div>';
  }
  const colorPct = (p) => (p > 1 ? 'var(--bad)' : p >= 0.85 ? 'var(--warn)' : 'var(--g)');
  const pill = (t, c) => '<span class="pill ' + (c || '') + '">' + esc(t) + '</span>';
  // d'où vient un chiffre. L : [[nom, adresse]] ; chaque lien est assez haut pour le doigt, et au-delà de trois ils attendent dans un tiroir
  const sources = (L, fin) => {
    const liens = L.map((x) => '<a href="' + esc(x[1]) + '" target="_blank" rel="noopener noreferrer">' + esc(x[0]) + '</a>').join('');
    return !L.length
      ? ''
      : L.length > 3
        ? det('Les ' + L.length + ' sources', '', '<div class="d-src">' + liens + '</div>')
        : '<div class="d-src' +
          (L.length > 1 ? '' : ' une') +
          '"><span>Source' +
          (L.length > 1 ? 's' : '') +
          (fin || '') +
          '</span>' +
          liens +
          '</div>';
  };
  const row = (l, r, sub, cls) =>
    '<div class="row ' +
    (cls || '') +
    '"><span class="l">' +
    l +
    (sub ? '<span class="sub">' + sub + '</span>' : '') +
    '</span><span class="r">' +
    r +
    '</span></div>';
  // à droite : un montant reste sur une ligne, une phrase peut en prendre plusieurs
  const det = (sumL, sumR, inner, open) => {
    const long =
      String(sumR || '')
        .replace(/<[^>]+>|&[a-z]+;/g, ' ')
        .trim().length > 22;
    return (
      '<details' +
      (open ? ' open' : '') +
      '><summary><span class="l">' +
      sumL +
      '</span>' +
      (sumR ? '<span class="r' + (long ? ' long' : '') + '">' + sumR + '</span>' : '') +
      '</summary><div class="in">' +
      inner +
      '</div></details>'
    );
  };
  const opLine = (o, withDate) =>
    '<div class="op"><span>' +
    esc(clair(o)) +
    '<span class="sub">' +
    (withDate ? fjj(o.date) + ' · ' : '') +
    esc(o.cat) +
    (o.note ? ' · ' + esc(o.note) : '') +
    '</span></span><span class="r ' +
    (o.montant > 0 ? 'pos' : '') +
    '">' +
    (o.montant > 0 ? '+' : '') +
    eur(o.montant) +
    '</span></div>';

  /* ================= dépôt privé : la page lit data.json et écrit tes envois dans ton dépôt GitHub privé ================= */
  // Le dépôt est privé : seul ton jeton (créé par toi, limité à budget-data) lit tes chiffres. Aucune tâche automatique ne le voit.
  const DEPOT = {owner: 'evanRaguel', repo: 'budget-data', branch: 'main', dir: 'envois', data: 'data.json'};
  const DEPOT_API = 'https://api.github.com/repos/' + DEPOT.owner + '/' + DEPOT.repo;
  const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent || '');
  const tok = () => {
    try {
      return localStorage.getItem('budget-tok') || '';
    } catch (e) {
      return '';
    }
  };
  // un jeton par appareil : GitHub refuse deux jetons du même nom
  const TOKEN_URL =
    'https://github.com/settings/personal-access-tokens/new?name=' +
    encodeURIComponent('Page budget ' + (iphone() ? 'iPhone' : 'PC') + ' ' + todayISO().slice(8) + '-' + todayISO().slice(5, 7)) +
    '&description=' +
    encodeURIComponent('Ma page budget : lit et écrit seulement dans budget-data') +
    '&target_name=' +
    DEPOT.owner +
    '&expires_in=366&contents=write';
  let OUVERT = false,
    DEPOT_ERR = '',
    HORS_LIGNE = false; // OUVERT : la page montre les chiffres de ton dépôt
  const direct = () => OUVERT && !!tok();
  const whyGH = (st, verbe) => {
    if (st === 401) return 'jeton refusé ou expiré';
    if (st === 403 || st === 404)
      return (
        "le jeton n'a pas le droit de " +
        verbe +
        ' dans budget-data (choisis « Only select repositories » → budget-data, et « Contents : Read and write »)'
      );
    return st >= 500 || st === 429 ? 'GitHub est en panne (erreur ' + st + ')' : 'erreur GitHub ' + st;
  };
  let RAW = null,
    SIMT = 0,
    SIMS = null;
  const LS = {
    get: (k, d) => {
      try {
        const v = localStorage.getItem(k);
        return v == null ? d : JSON.parse(v);
      } catch (e) {
        return d;
      }
    },
    set: (k, v) => {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch (e) {}
    }
  };
  const u8b64 = (u) => {
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const b64u = (txt) => u8b64(new TextEncoder().encode(txt));
  const deb64u = (b) => new TextDecoder().decode(Uint8Array.from(atob(String(b).replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  function gh(path, opt, t, raw) {
    const h = {Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization: 'Bearer ' + (t || tok())};
    if (opt && opt.body) h['Content-Type'] = 'application/json';
    if (opt && opt.si) h['If-None-Match'] = opt.si;
    return fetch(DEPOT_API + path, Object.assign({cache: 'no-store'}, opt || {}, {headers: h})).then((r) => {
      douterHeure(r);
      return r;
    });
  }
  /* ---------- l'heure de l'appareil ----------
     Un ordinateur mal réglé fausserait tout en silence : le jour, la paye, les âges. GitHub dit dans chaque réponse quand finit son heure en cours :
     si l'appareil n'y est pas, la page prend l'heure du serveur qui la livre, pour elle seule, et le dit. */
  let HEURE = 0; // ce que la page ajoute à l'horloge de l'appareil, en millisecondes
  function douterHeure(r) {
    const fin = +((r && r.headers && r.headers.get && r.headers.get('x-ratelimit-reset')) || 0) * 1000,
      t = Date.now();
    if (!HEURE && fin && (t < fin - 36e5 - 3e5 || t > fin + 3e5)) calerHeure(fin - 18e5);
  }
  async function calerHeure(secours) {
    HEURE = 1; // une seule fois
    let vrai = 0;
    try {
      vrai = Date.parse((await fetch('sw.js', {method: 'HEAD', cache: 'no-store'})).headers.get('date'));
    } catch (e) {}
    const R = Date,
      d = (vrai || secours) - R.now();
    if (Math.abs(d) < 3e5) return;
    HEURE = d;
    window.Date = class extends R {
      constructor(...a) {
        if (a.length) super(...a);
        else super(R.now() + d);
      }
      static now() {
        return R.now() + d;
      }
    };
    LECTURE += d;
    EV.at += d;
    if (OUVERT) refresh();
    toast("L'heure de cet appareil est fausse : je compte avec celle de GitHub.");
  }
  // « rien de neuf depuis cette version ? » : GitHub répond en un mot, sans renvoyer tout le fichier
  async function chargerDepot(t, entier, encore) {
    const garde = entier ? null : copieLocale(),
      si = garde && LS.get('budget-etag', ''),
      r = await gh('/contents/' + DEPOT.data + '?ref=' + DEPOT.branch, si ? {si} : null, t, true);
    if (si && r.status === 304) return garde;
    if (!r.ok) {
      const e = new Error('depot');
      e.status = r.status;
      // la faute de GitHub, pas celle du jeton : on garde les chiffres de l'appareil
      e.panne = r.status >= 500 || r.status === 429 || (r.status === 403 && !!r.headers && r.headers.get('x-ratelimit-remaining') === '0');
      throw e;
    }
    const txt = await r.text();
    if (si && !txt) return chargerDepot(t, true, encore); // un vieux navigateur qui rend le « rien de neuf » en réponse vide
    await mainLibre();
    if (encore && !encore()) return null; // une lecture plus récente a pris la suite
    const D = JSON.parse(txt);
    try {
      localStorage.removeItem('budget-etag'); // la version n'est retenue que si la copie est bien écrite
      localStorage.setItem('budget-cache', txt);
      const v = r.headers && r.headers.get && r.headers.get('etag');
      if (v) LS.set('budget-etag', v);
    } catch (e) {}
    return D;
  }
  async function testerJeton(t) {
    try {
      const m = await gh('', null, t); // le dépôt lui-même : 404 = ce jeton ne le voit pas (dépôt privé)
      if (!m.ok) return {ok: false, why: whyGH(m.status, 'lire')};
      const r = await gh('/contents/' + DEPOT.data + '?ref=' + DEPOT.branch, null, t, true);
      if (r.status === 404)
        return {ok: false, why: "ton dépôt n'a pas encore tes données : ton agent les y met, réessaie dans quelques minutes"};
      if (!r.ok) return {ok: false, why: whyGH(r.status, 'lire')};
      const id = 'ping-' + Date.now().toString(36);
      const w = await gh(
        '/contents/' + DEPOT.dir + '/' + id + '.json',
        {
          method: 'PUT',
          body: JSON.stringify({
            message: 'Test de la page',
            content: b64u(JSON.stringify({id, type: 'ping', at: new Date().toISOString(), data: {}})),
            branch: DEPOT.branch
          })
        },
        t
      );
      if (!w.ok) return {ok: false, why: whyGH(w.status, 'écrire')};
      return {ok: true};
    } catch (e) {
      return {ok: false, why: 'pas de réseau'};
    }
  }
  const lienPerso = () => location.origin + location.pathname + '#t=' + tok();
  const qrHTML = (txt) =>
    window.QR
      ? '<div style="background:#fff;padding:12px;border-radius:12px;max-width:260px;margin:10px 0">' +
        window.QR.svg(txt) +
        "</div><p class=\"note\">Scanne-le avec l'appareil photo de ton iPhone, ouvre le lien dans Safari, puis Partager → « Sur l'écran d'accueil ». Ne montre ce code à personne : il ouvre tes chiffres.</p>"
      : '<p class="note">QR code indisponible : copie ce lien sur ton iPhone.</p><input type="text" readonly value="' +
        esc(txt) +
        '" style="width:100%">';
  const tokCree = () => {
    try {
      return localStorage.getItem('budget-tok-at') || '';
    } catch (e) {
      return '';
    }
  };
  const EV = {remote: [], at: 0, err: '', lu: null};
  // tes messages : chacun réveille Claude (la sonnette de ton dépôt privé), qui écrit reponses/<réf>.json. Aucune clé à fournir.
  const REP = {list: LS.get('budget-rep', {}), timer: 0, evts: [], attendait: false};
  const REPONSE_MIN = 10; // pendant dix minutes, la page va voir toutes les dix secondes ; ensuite la discussion prend le relais
  /* ---------- ta banque en direct (robot banque.yml de ton dépôt privé, lecture seule) ---------- */
  const BANQ = {etat: LS.get('budget-bq-etat', null), ops: LS.get('budget-bq-ops', null)};
  async function lireBanque() {
    if (!direct()) return false;
    const lire = async (f) => {
      try {
        const r = await gh('/contents/banque/' + f + '?ref=' + DEPOT.branch, null, null, true);
        return r.ok ? JSON.parse(await r.text()) : null;
      } catch (e) {
        return null;
      }
    };
    const e = await lire('etat.json');
    if (!e) return false;
    let ch = !BANQ.etat || BANQ.etat.maj !== e.maj;
    BANQ.etat = e;
    LS.set('budget-bq-etat', e);
    if (e.dernier && (!BANQ.ops || BANQ.ops.maj !== e.dernier)) {
      const o = await lire('operations.json');
      if (o && Array.isArray(o.operations)) {
        BANQ.ops = o;
        LS.set('budget-bq-ops', o);
        ch = true;
      }
    }
    return ch;
  }
  // opérations lues chez ta banque et pas encore dans tes données : ajoutées tout de suite, jamais deux fois
  function fusionBanque(D) {
    const O = BANQ.ops;
    if (!O || !Array.isArray(O.operations) || !BANQ.etat || !BANQ.etat.dernier) return D;
    const P = ((BANQ.etat.comptes || []).find((c) => c.principal) || {}).id,
      T = (D.transactions = D.transactions || []),
      hm = new Set((D.historique || []).map((h) => h.mois)),
      // une opération de cette liste, ou déjà reconnue par une autre, n'est la jumelle de personne : deux achats du même prix restent deux achats
      pris = new Set(O.operations.map((o) => o.id).concat(O.operations.map((o) => o.connue).filter(Boolean))),
      J = (x, y) => Math.abs(diffDays(String(x).slice(0, 10), String(y).slice(0, 10))),
      // ta banque dit elle-même où en est chaque paiement. Le jour qu'elle donne n'est pas toujours celui où ton solde a bougé : je ne m'en sers pas
      ou = (o) => ({chezBanque: o.en_attente ? 'attente' : 'passé'});
    O.operations
      .filter((o) => (!P || o.compte === P) && !hm.has(String(o.date_banque).slice(0, 7)))
      .forEach((o) => {
        const la = T.find((t) => t.id === o.id || t.id === o.connue);
        if (la) Object.assign(la, ou(o));
        if (la || o.connue) return;
        const d = T.find(
          (t) =>
            !t.provisoire &&
            t.source !== 'page' &&
            !pris.has(t.id) &&
            Math.abs(n(t.montant) - n(o.montant)) < 0.01 &&
            Math.min(J(t.date_banque || t.date, o.date_banque), J(t.date, o.date)) <= 4
        );
        if (d) {
          pris.add(d.id);
          Object.assign(d, ou(o));
          return;
        }
        T.push({
          id: o.id,
          ...ou(o),
          date: o.date,
          date_banque: o.date_banque,
          libelle: o.marchand ? o.marchand + (o.ville ? ' (' + o.ville + ')' : '') : o.libelle,
          montant: o.montant,
          categorie: o.categorie || 'À identifier',
          source: 'banque',
          provisoire: !!o.en_attente,
          note: 'Lu en direct chez ta banque : « ' + o.libelle + ' ».' + (o.pourquoi ? ' Catégorie : ' + o.pourquoi + '.' : '')
        });
      });
    const s = (O.soldes || []).find((x) => x.principal) || (O.soldes || [])[0],
      so = (D.soldes || [])
        .slice()
        .sort((x, y) => String(x.date).localeCompare(String(y.date)))
        .pop();
    if (s && (!so || String(s.date) >= String(so.date).slice(0, 10)))
      D.soldes = (D.soldes || []).concat([
        {id: 'banque-direct', date: s.date, solde: n(s.montant), source: 'ta banque en direct, lue ' + fdt(O.maj)}
      ]);
    return D;
  }

  async function lireReponse(id) {
    try {
      const r = await gh('/contents/reponses/' + encodeURIComponent(id) + '.json?ref=' + DEPOT.branch, null, null, true);
      if (!r.ok) return null;
      const x = JSON.parse(await r.text());
      return x && x.id === id && x.reponse ? x : null; // une erreur laissée par l'ancien robot n'arrête pas l'attente : Claude répond quand même
    } catch (e) {
      return null;
    }
  }
  async function suivreReponses() {
    clearTimeout(REP.timer);
    REP.timer = 0;
    if (!direct()) return;
    const now = Date.now();
    Object.keys(REP.list).forEach((k) => {
      const x = REP.list[k];
      if (!x || now - Date.parse(x.repondu_le || x.ecrit_le || 0) > 3 * 864e5) delete REP.list[k];
    });
    const Q = (REP.evts || []).filter(
      (e) => e.type === 'question' && e.sent === true && !REP.list[e.id] && now - Date.parse(e.at) < 2 * 864e5
    );
    let ch = false;
    for (const e of Q.slice(0, 5)) {
      const x = await lireReponse(e.id);
      if (x) {
        REP.list[e.id] = x;
        ch = true;
      }
    }
    LS.set('budget-rep', REP.list);
    const vivantes = Q.filter((e) => !REP.list[e.id] && Date.now() - Date.parse(e.at) < REPONSE_MIN * 60e3);
    if (ch || (REP.attendait && !vivantes.length)) refaireAuCalme();
    REP.attendait = vivantes.length > 0;
    if (vivantes.length && document.visibilityState !== 'hidden') REP.timer = setTimeout(suivreReponses, 10000);
  }
  const evLocal = () => LS.get('budget-ev', []);
  const evSave = (L) => LS.set('budget-ev', L.slice(-200));
  const evId = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  // un envoi à la fois (deux écritures simultanées sur la branche se gênent : 409), 3 essais si GitHub est occupé
  let QP = Promise.resolve();
  // tout ce qui s'écrit dans ton dépôt passe par la même file : GitHub refuse deux écritures en même temps
  function fileEnvois(f) {
    const p = QP.then(f);
    QP = p.catch(() => {});
    return p;
  }
  const pousser = (ev) => fileEnvois(() => pousser1(ev));
  async function pousser1(ev) {
    if (!direct()) return {ok: false, why: 'dépôt privé pas connecté'};
    let last = {ok: false, why: 'pas de réseau'};
    if (ev.data && ev.data.photos && window.BUDGET.photosDabord) {
      const p = await window.BUDGET.photosDabord(ev.data.photos); // les photos d'abord : le message qui en parle ne part jamais sans elles
      if (!p.ok) return p;
    }
    for (let essai = 0; essai < 3; essai++) {
      if (essai) await new Promise((res) => setTimeout(res, 700 * essai));
      try {
        const content = b64u(
          JSON.stringify({id: ev.id, type: ev.type, at: ev.at, data: ev.data, appareil: iphone() ? 'iPhone' : 'ordinateur'})
        );
        const r = await gh('/contents/' + DEPOT.dir + '/' + ev.id + '.json', {
          method: 'PUT',
          body: JSON.stringify({message: 'Envoi ' + ev.type + ' ' + ev.id, content, branch: DEPOT.branch})
        });
        // 422 : le fichier existe déjà, donc l'envoi est déjà parti
        if (r.ok || r.status === 422) {
          const L = evLocal();
          const x = L.find((e) => e.id === ev.id);
          if (x) {
            x.sent = true;
            evSave(L);
          }
          return {ok: true};
        }
        last = {ok: false, code: r.status, why: whyGH(r.status, 'écrire')};
        if (!(r.status === 409 || r.status >= 500)) return last;
      } catch (e) {
        last = {ok: false, why: 'pas de réseau'};
      }
    }
    return last;
  }
  /* une ligne lue dans ton solde n'existe pas chez ta banque : dire ce que c'était, c'est noter une dépense du même montant, le même jour.
     Elle prend aussitôt la place de la ligne, et le vrai détail la remplacera quand il arrivera. */
  function traduire(x) {
    const d = x.data || {};
    if (x.type !== 'categorie' || !/^(sd|lu)-/.test(String(d.id || ''))) return x;
    if (!(n(d.montant) < 0) || !d.categorie || d.categorie === 'À identifier') return null;
    return {
      type: 'depense',
      data: {
        montant: r2(-n(d.montant)),
        date: d.date,
        libelle: d.precision || (/^lu-/.test(d.id) ? d.libelle : d.categorie),
        categorie: d.categorie
      }
    };
  }
  async function envoyer(type, data) {
    const x = traduire({type, data});
    if (!x) return {ok: true};
    type = x.type;
    data = x.data;
    const ev = {id: evId(), type, at: new Date().toISOString(), data, sent: false};
    const L = evLocal();
    L.push(ev);
    evSave(L);
    const r = await pousser(ev);
    refresh();
    return r;
  }
  // plusieurs envois d'un coup : la page les compte tout de suite, ils partent ensuite l'un après l'autre.
  async function envoyerLot(L) {
    L = L.map(traduire).filter(Boolean);
    if (!L.length) return {ok: true, ids: []};
    const E = L.map((x) => ({id: evId(), type: x.type, at: new Date().toISOString(), data: x.data, sent: false}));
    evSave(evLocal().concat(E));
    refresh();
    let r = {ok: true};
    for (const ev of E) {
      r = await pousser(ev);
      if (!r.ok) break;
    }
    refresh();
    return Object.assign({ids: E.map((ev) => ev.id)}, r);
  }
  const bilanEnvoi = (r, okTxt) => (r.ok ? okTxt : 'Pas encore parti (' + r.why + ') : gardé ici, je réessaie tout seul.');
  // ce qui n'est pas encore parti repart, dans l'ordre, un seul passage à la fois ; rend le nombre d'envois partis
  let RENVOI = null;
  async function unPassage() {
    let k = 0;
    for (const ev of evLocal().filter((e) => !e.sent)) {
      const r = await pousser(ev);
      if (!r.ok) break;
      k++;
    }
    return k;
  }
  function renvoyer() {
    if (!RENVOI) {
      const fin = () => (RENVOI = null);
      RENVOI = unPassage();
      RENVOI.then(fin, fin); // jamais dans unPassage() : sans rien à envoyer, il finit avant même que RENVOI soit posé
    }
    return RENVOI;
  }
  const enAttente = () => evLocal().some((e) => !e.sent);
  async function lireInbox(force) {
    if (!direct()) return false;
    if (!force && Date.now() - EV.at < 5000) return false; // une dépense dictée à Siri se voit dès le retour sur la page
    EV.at = Date.now();
    try {
      const r = await gh('/contents/' + DEPOT.dir + '?ref=' + DEPOT.branch);
      let files = [];
      if (r.ok) files = (await r.json()).filter((f) => /\.json$/.test(f.name) && !/^ping-/.test(f.name));
      else if (r.status !== 404) {
        EV.err = whyGH(r.status, 'lire');
        return false;
      }
      const cache = LS.get('budget-evc', {}),
        keep = {},
        out = [];
      for (const f of files.slice(0, 80)) {
        let ev = cache[f.sha];
        if (!ev) {
          const g = await gh('/contents/' + DEPOT.dir + '/' + encodeURIComponent(f.name) + '?ref=' + DEPOT.branch, null, null, true);
          if (!g.ok) continue;
          try {
            ev = JSON.parse(await g.text());
          } catch (e) {
            continue;
          }
        }
        if (ev && ev.id) {
          keep[f.sha] = ev;
          out.push(ev);
        }
      }
      LS.set('budget-evc', keep);
      const sig = (a) =>
        a
          .map((e) => e.id)
          .sort()
          .join(',');
      const ch = sig(out) !== sig(EV.remote);
      EV.remote = out;
      EV.err = '';
      EV.lu = new Date();
      return ch;
    } catch (e) {
      EV.err = 'pas de réseau';
      return false;
    }
  }
  // envois pas encore intégrés par l'agent : ceux du dépôt + ceux gardés sur cet appareil
  function evenements(D) {
    const done = new Set(D.inbox_traites || []);
    const by = {};
    EV.remote.forEach((e) => {
      by[e.id] = Object.assign({}, e, {sent: true});
    });
    const now = Date.now();
    const L = evLocal().filter(
      (e) => !done.has(e.id) && now - Date.parse(e.at) < 30 * 864e5 && !(e.sent && EV.lu && !by[e.id] && now - Date.parse(e.at) > 2 * 864e5)
    );
    evSave(L);
    L.forEach((e) => {
      if (!by[e.id]) by[e.id] = e;
    });
    return Object.keys(by)
      .map((k) => by[k])
      .filter((e) => !done.has(e.id) && e.type !== 'ping')
      .sort((a, b) => (a.at < b.at ? -1 : 1));
  }
  const CATS_PLUS = [
    'Revenus',
    'Revenus en plus',
    'Remboursement',
    'Virement interne',
    'Restauration rapide',
    'Abonnements et achats en ligne',
    'Jeux vidéo',
    'Shopping et équipement',
    'Transports',
    'Cadeaux',
    'À identifier'
  ];
  const categories = (D) =>
    Array.from(
      new Set(
        (D.enveloppes || [])
          .map((e) => e.categorie)
          .filter(Boolean)
          .concat(CATS_PLUS)
      )
    ).sort((a, b) => a.localeCompare(b, 'fr'));
  // une dépense saisie sur la page disparaît dès que la banque l'enregistre (même montant, entre la veille et 4 jours après).
  // Une opération de la banque en remplace une seule, la plus proche en date, et hérite de la catégorie choisie par Evan.
  const autrePoste = (a, b) => +(!!a && !!b && a !== 'À identifier' && b !== 'À identifier' && a !== b);
  function dedupProvisoires(D) {
    const T = D.transactions || [],
      saisie = (t) => t.source === 'page' || (t.provisoire && t.source !== 'banque'),
      banque = T.filter((t) => !saisie(t)),
      pris = new Set(),
      parties = new Set();
    const paires = [];
    T.filter(saisie).forEach((t) => {
      const mt = n(t.montant),
        d0 = String(t.date || '');
      banque.forEach((x) => {
        if ((t.sauf || []).includes(x.id)) return;
        if (Math.abs(n(x.montant) - mt) < 0.01 && String(x.date) >= addDays(d0, -1) && String(x.date) <= addDays(d0, 4))
          paires.push({t, x, e: Math.abs(diffDays(x.date, d0)), autre: autrePoste(t.categorie, x.categorie)});
      });
    });
    paires
      .sort((a, b) => a.autre - b.autre || a.e - b.e)
      .forEach(({t, x}) => {
        if (pris.has(x) || parties.has(t)) return;
        pris.add(x);
        parties.add(t);
        // ce que tu as dit de ta dépense passe avant la lecture automatique du libellé (sauf si tu as corrigé l'opération depuis)
        if (t.categorie && t.categorie !== 'À identifier' && x.modifie_par !== 'Evan') {
          x.categorie = t.categorie;
          x.a_confirmer = false;
          x.question = '';
        }
        // le nom que tu lui as donné (« Bière ») reste accroché à la ligne de la banque, comme l'agent le fait dans tes données
        if (t.libelle && !x.precision_evan && !/^Dépense saisie/.test(t.libelle)) x.precision_evan = t.libelle;
      });
    if (parties.size) D.transactions = T.filter((t) => !parties.has(t));
  }
  function appliquer(D, E) {
    D.transactions = D.transactions || [];
    E.forEach((e) => {
      const d = e.data || {};
      if (e.type === 'categorie') {
        const t = d.id && D.transactions.find((x) => x.id === d.id);
        if (t)
          Object.assign(t, {
            categorie: d.categorie,
            a_confirmer: false,
            question: '',
            precision_evan: d.precision || t.precision_evan || ''
          });
        else
          (D.historique || []).forEach((h) =>
            (h.operations || []).forEach((o) => {
              if (o.date === d.date && Math.abs(n(o.montant) - n(d.montant)) < 0.01 && o.libelle === d.libelle) o.categorie = d.categorie;
            })
          );
      } else if (e.type === 'depense') {
        D.transactions.push({
          id: e.id,
          date: d.date,
          libelle: d.libelle || 'Dépense saisie sur la page',
          montant: -Math.abs(n(d.montant)),
          categorie: d.categorie || 'À identifier',
          source: 'page',
          provisoire: true,
          sauf: d.sauf || undefined,
          note: 'Saisie sur la page, en attente de la banque.'
        });
      } else if (e.type === 'annule') {
        // dépense saisie par erreur (page ou Siri) : seule une opération provisoire est retirée, jamais une opération de la banque
        D.transactions = D.transactions.filter((t) => !(t.id === d.id && (t.source === 'page' || t.provisoire)));
      } else if (e.type === 'action') {
        const a = (D.actions || []).find((x) => x.id === d.id);
        if (a) a.fait = true;
      } else if (e.type === 'echeance') {
        // une somme à payer : payée autrement, déjà passée, annulée, ou changée de date
        const x = (D.echeances || []).find((y) => y.id === d.id);
        if (x) {
          if (d.statut) Object.assign(x, {statut: d.statut, par: d.statut === 'payé' ? d.par || 'autre' : '', paye_le: d.le || ''});
          if (/^\d{4}-\d\d-\d\d$/.test(d.date || '')) x.date = d.date;
        }
      } else if (e.type === 'reponse') {
        const q = (D.apprendre || []).find((x) => x.id === d.id);
        if (q && q.statut !== 'répondu') {
          q.statut = 'envoyé';
          q.reponse = d.reponse;
        }
      } else if (e.type === 'question') {
        const x = REP.list[e.id];
        D.questions = (D.questions || []).concat([
          Object.assign(
            {
              id: e.id,
              texte: d.texte,
              date: e.at,
              statut: 'envoyée',
              appareil: d.appareil || null,
              photos: d.photos,
              vise: d.vise,
              choix: d.choix
            },
            x && x.reponse
              ? {
                  statut: 'répondu',
                  reponse: x.reponse,
                  repondu_le: x.repondu_le,
                  rapide: true,
                  verdict: x.verdict,
                  change: x.change,
                  apprend: x.apprend
                }
              : {}
          )
        ]);
      } else if (e.type === 'solde' && d.solde != null) {
        const w = new Date(e.at),
          jour = new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).format(w);
        const h = quelleHeure(w);
        D.soldes = (D.soldes || []).concat([
          {id: e.id, date: jour, solde: n(d.solde), solde_banque: n(d.solde), source: 'toi, appli de ta banque à ' + h}
        ]);
      }
    });
    dedupProvisoires(D);
    return D;
  }
  function refresh() {
    if (!RAW) return;
    const D = JSON.parse(JSON.stringify(RAW));
    D.events = evenements(RAW);
    REP.evts = D.events;
    fusionBanque(D);
    appliquer(D, D.events);
    render(D);
    route();
  }
  function toast(msg) {
    let t = $('toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      t.className = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.h);
    toast.h = setTimeout(() => {
      t.hidden = true;
    }, 4000);
  }
  // prochain passage de l'agent qui lit tes envois : toutes les heures à h 27, de 7 h 27 à 23 h 27 (heure de Guadeloupe = UTC−4 toute l'année)
  function prochainPassage() {
    const now = new Date(Date.now() - 4 * 3600e3),
      mins = now.getUTCHours() * 60 + now.getUTCMinutes();
    const T = Array.from({length: 17}, (_, i) => (7 + i) * 60 + 27),
      t = T.find((x) => x > mins + 2),
      v = t == null ? T[0] : t;
    return Math.floor(v / 60) + ' h ' + String(v % 60).padStart(2, '0') + (t == null ? ' demain' : '');
  }
  // mise à jour manquée ? data.json doit avoir été refait après chaque passage complet (8 h 27, 13 h 27, 21 h 27), à 45 min près
  function enRetard(gen) {
    const loc = Date.now() - 4 * 3600e3,
      now = new Date(loc),
      mins = now.getUTCHours() * 60 + now.getUTCMinutes();
    const T = [8 * 60 + 27, 13 * 60 + 27, 21 * 60 + 27].filter((x) => x + 45 <= mins);
    const dernier = T.length ? T[T.length - 1] : 21 * 60 + 27 - 1440; // hier soir
    const jour0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + 4 * 3600e3;
    return Date.parse(gen) < jour0 + (dernier - 5) * 60e3;
  }
  const fdt = (s) => {
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(s))) return fj(String(s));
    const d = new Date(s);
    if (isNaN(d)) return esc(String(s));
    return d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', timeZone: TZ}).replace(/^1 /, '1er ') + ' à ' + quelleHeure(d);
  };
  const evLabel = (e) => {
    const d = e.data || {};
    if (e.type === 'question') return 'Question : ' + (d.texte || '');
    if (e.type === 'reponse') return 'Réponse « ' + (d.reponse || '') + ' » à : ' + (d.question || d.id || '');
    if (e.type === 'categorie')
      return 'Catégorie : ' + (d.libelle || '') + ' → ' + (d.categorie || '') + (d.precision ? ' (' + d.precision + ')' : '');
    if (e.type === 'action') return 'Fait : ' + (d.texte || d.id || '');
    if (e.type === 'depense')
      return (
        'Dépense : ' +
        eur(n(d.montant)) +
        (d.libelle ? ' · ' + d.libelle : '') +
        ' (' +
        (d.categorie || '') +
        ')' +
        (/Siri/.test(e.appareil || '') ? ', dictée à Siri' : '')
      );
    if (e.type === 'annule')
      return (
        'Annulation : ' +
        eur(n(d.montant)) +
        (d.libelle ? ' · ' + d.libelle : '') +
        (/^\d{4}-\d{2}-\d{2}/.test(String(d.date || '')) ? ' du ' + fj(String(d.date).slice(0, 10)) : '') +
        ' retirée'
      );
    if (e.type === 'solde')
      return (
        'Solde de ta banque : ' + eur(n(d.solde)) + (d.ecart ? ' (écart de ' + eur(n(d.ecart)) + ' avec ta page)' : ' (égal à ta page)')
      );
    if (e.type === 'releve')
      return (
        'Relevé CSV : ' +
        plural(n(d.nb), 'opération') +
        (d.du ? ' du ' + fj(d.du) + ' au ' + fj(d.au) : '') +
        (d.manquantes && d.manquantes.length ? ', ' + plural(d.manquantes.length, 'manquante') : '')
      );
    if (e.type === 'ticket')
      return 'Ticket de caisse' + (d.magasin ? ' : ' + d.magasin : '') + (d.montant ? ' (' + eur(n(d.montant)) + ')' : '');
    return e.type;
  };
  const installee = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  /* bouton « changer la catégorie » : formulaire dans la page (canal direct) ou mail déjà rempli */
  const catBtn = (o, label) =>
    '<button type="button" class="ghost catbtn" data-id="' +
    esc(o.id || '') +
    '" data-l="' +
    esc(o.libelle) +
    '" data-d="' +
    esc(o.date) +
    '" data-m="' +
    n(o.montant) +
    '" data-c="' +
    esc(o.cat) +
    '">' +
    label +
    '</button>';
  document.addEventListener('click', (ev) => {
    const b = ev.target && ev.target.closest ? ev.target.closest('.catbtn') : null;
    if (!b) return;
    ev.preventDefault();
    const o = {
      id: b.getAttribute('data-id'),
      libelle: b.getAttribute('data-l'),
      date: b.getAttribute('data-d'),
      montant: n(b.getAttribute('data-m')),
      cat: b.getAttribute('data-c')
    };
    const nx = b.nextElementSibling;
    if (nx && nx.classList.contains('catf')) {
      nx.remove();
      return;
    }
    const f = document.createElement('div');
    f.className = 'catf';
    f.innerHTML =
      '<select>' +
      categories(RAW || {})
        .map((c) => '<option' + (c === o.cat ? ' selected' : '') + '>' + esc(c) + '</option>')
        .join('') +
      '</select><input type="text" placeholder="Précision (facultatif) : ex. deux paquets, cadeau pour…"><button type="button">Envoyer à mon agent</button>';
    b.insertAdjacentElement('afterend', f);
    f.querySelector('button').addEventListener('click', async () => {
      f.querySelector('button').disabled = true;
      const r = await envoyer('categorie', {
        id: o.id,
        mois: o.id ? undefined : o.mois,
        libelle: o.libelle,
        date: o.date,
        montant: o.montant,
        ancienne: o.cat,
        categorie: f.querySelector('select').value,
        precision: f.querySelector('input').value.trim()
      });
      toast(bilanEnvoi(r, 'Catégorie changée, comptée tout de suite.'));
    });
  });

  /* ---------- Agent ---------- */
  function renderAgent(M) {
    const E = M.D.events || [];
    const hhmm = quelleHeure;
    let c;
    {
      const cree = tokCree(),
        fin = cree ? addDays(cree, 365) : '',
        reste = fin ? Math.round((Date.parse(fin) - Date.now()) / 864e5) : 999;
      c =
        '<h2>Ton dépôt privé : connecté</h2><p class="note">Tes réponses, questions, catégories, actions faites et dépenses partent tout de suite dans ton dépôt GitHub privé, visible par toi seul, et comptent déjà sur cette page. Chaque message prévient Claude, qui te répond ici, au plus tard vers ' +
        prochainPassage() +
        ". Ton agent lit le reste toutes les heures, de 7 h 27 à 23 h 27, l'intègre à tes données et t'envoie une notification dans Claude.</p>" +
        row(
          'En attente de ton agent',
          String(E.length),
          E.length ? 'déjà comptés ici ; intégrés vers ' + prochainPassage() : 'rien en attente'
        ) +
        row(
          'Prochain passage de ton agent',
          prochainPassage(),
          "puis toutes les heures jusqu'à 23 h 27 ; alertes de ta banque lues 14 minutes avant chaque passage"
        ) +
        row(
          'Dernière lecture de ton dépôt',
          EV.lu ? hhmm(EV.lu) : '—',
          EV.err
            ? '<span class="neg">' + esc(EV.err) + '</span>'
            : HORS_LIGNE
              ? '<span class="neg">' + esc(DEPOT_ERR) + ' : chiffres gardés sur cet appareil</span>'
              : "privé : ton jeton seul l'ouvre"
        ) +
        (window.FLUIDE ? window.FLUIDE.ligne(row) : '') +
        (window.NEO && window.NEO.acces ? window.NEO.acces.icone(row) : '') +
        (fin
          ? row(
              'Ton jeton',
              "jusqu'au " +
                new Date(fin + 'T12:00:00Z')
                  .toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ})
                  .replace(/^1 /, '1er ') +
                ' environ',
              reste < 31
                ? '<span class="neg">Bientôt expiré : recrée-le avec <a href="' +
                    TOKEN_URL +
                    '" target="_blank" rel="noopener">ce lien</a> et colle-le ici.</span>'
                : "GitHub le désactive au bout d'un an ; je te préviens ici un mois avant"
            )
          : '') +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="ghost" id="gh-test">Tester</button>' +
        (iphone() ? '' : '<button type="button" class="ghost" id="gh-qr">QR code pour ton iPhone</button>') +
        '<button type="button" class="ghost" id="gh-off">Retirer le jeton de cet appareil</button></div><div id="gh-qrbox" hidden></div>' +
        '<div class="two" style="grid-template-columns:1fr auto;margin-top:10px"><input type="password" id="gh-tok" autocomplete="off" placeholder="Nouveau jeton (github_pat_…)"><button type="button" id="gh-on">Remplacer</button></div><p class="note" id="gh-msg" style="margin-top:8px"></p>';
    }
    if (!installee())
      c +=
        "<h3>Installe ta page comme une appli</h3><p class=\"note\">Sur iPhone : bouton Partager, puis « Sur l'écran d'accueil ». Elle s'ouvre alors en plein écran, même sans réseau, et Safari ne peut plus effacer ton accès après 7 jours sans visite. L'appli installée a son propre stockage : ouvre-la depuis le QR code de ton PC (touche Q), pas depuis une page déjà ouverte.</p>";
    $('canal').innerHTML = c;
    const msg = (t) => {
      if ($('gh-msg')) $('gh-msg').textContent = t;
    };
    if ($('gh-on'))
      $('gh-on').onclick = async () => {
        $('gh-on').disabled = true;
        const bon = await essayerJeton($('gh-tok').value, msg);
        $('gh-on').disabled = false;
        if (!bon) return;
        toast('Dépôt privé connecté sur cet appareil.');
        LOADED = '';
        start();
      };
    if ($('gh-test'))
      $('gh-test').onclick = async () => {
        msg('Test en cours…');
        const r = await testerJeton(tok());
        msg(r.ok ? 'Tout marche : ton dépôt privé répond, en lecture et en écriture.' : 'Échec : ' + r.why + '.');
      };
    if ($('gh-qr'))
      $('gh-qr').onclick = () => {
        const b = $('gh-qrbox');
        if (!b.hidden) {
          b.hidden = true;
          b.innerHTML = '';
          return;
        }
        b.innerHTML = qrHTML(lienPerso());
        b.hidden = false;
      };
    if ($('gh-off'))
      $('gh-off').onclick = () => {
        const b = $('gh-off');
        if (b.dataset.sure) {
          retirerJeton();
          location.reload();
          return;
        }
        b.dataset.sure = '1';
        b.textContent = 'Touche encore pour confirmer';
        if (installee()) msg("L'icône de l'écran d'accueil garde ton lien : supprime-la aussi.");
        setTimeout(() => {
          b.dataset.sure = '';
          b.textContent = 'Retirer le jeton de cet appareil';
        }, 5000);
      };
    // discussion
    const Q = (M.D.questions || [])
      .slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 40);
    const attente = (q) =>
      q.statut !== 'envoyée'
        ? 'Réponse en préparation.'
        : 'Reçu. Claude est prévenu et te répond ici, au plus tard vers ' + prochainPassage() + '.';
    $('convo').innerHTML = Q.length
      ? Q.map(
          (q) =>
            '<div class="bub me">' +
            esc(q.texte || q.question || '') +
            '<small>' +
            fdt(q.date) +
            '</small></div>' +
            (q.reponse
              ? '<div class="bub ai">' +
                esc(q.reponse) +
                '<small>' +
                (q.repondu_le ? 'ton agent, ' + fdt(q.repondu_le) : 'ton agent') +
                '</small></div>'
              : '<div class="bub ai wait">' + esc(attente(q)) + '</div>')
        ).join('')
      : '<p class="note">Pas encore de question. Pose la première dans « Pose ta question ».</p>';
    const local = (e) => !e.sent && evLocal().some((x) => x.id === e.id);
    $('pending').innerHTML = E.length
      ? E.map((e) =>
          row(
            esc(evLabel(e)),
            e.sent ? pill('envoyé', 'mut') : pill('pas encore parti', 'warn'),
            fdt(e.at) + (local(e) ? ' · <a href="#" class="evdel" data-id="' + esc(e.id) + '">retirer</a>' : '')
          )
        ).join('')
      : '<p class="note">Rien en attente.</p>';
    $('pending')
      .querySelectorAll('.evdel')
      .forEach((a) =>
        a.addEventListener('click', (ev) => {
          ev.preventDefault();
          evSave(evLocal().filter((e) => e.id !== a.getAttribute('data-id')));
          refresh();
        })
      );
    $('asknote').textContent =
      'Elle part tout de suite dans ton dépôt privé et prévient Claude. Sa réponse arrive ici, avec les chiffres de cette page (dépenses en attente comprises), au plus tard vers ' +
      prochainPassage() +
      ". Pour « je peux me l'acheter ? », la réponse est tout en haut de Maintenant.";
    $('asksend').onclick = async () => {
      const q = $('ask').value.trim();
      if (!q) {
        $('ask').focus();
        return;
      }
      $('asksend').disabled = true;
      const r = await envoyer('question', {texte: q});
      $('asksend').disabled = false;
      if (r.ok) $('ask').value = '';
      if (r.ok) suivreReponses();
      toast(bilanEnvoi(r, 'Question comptée.'));
    };
    if (!$('dcat').options.length)
      $('dcat').innerHTML = categories(M.D)
        .map((x) => '<option' + (x === 'À identifier' ? ' selected' : '') + '>' + esc(x) + '</option>')
        .join('');
    if (!$('ddate').value) $('ddate').value = M.today;
    $('dnote').textContent =
      "Comptée tout de suite dans tes calculs (fin de mois, enveloppes), puis remplacée par l'opération de la banque quand elle arrive.";
    $('dsend').onclick = async () => {
      const mt = n($('dmt').value);
      if (!(mt > 0)) {
        $('dmt').focus();
        return;
      }
      $('dsend').disabled = true;
      const r = await envoyer('depense', {
        montant: r2(mt),
        date: $('ddate').value || M.today,
        libelle: $('dlib').value.trim(),
        categorie: $('dcat').value
      });
      $('dsend').disabled = false;
      $('dmt').value = '';
      $('dlib').value = '';
      toast(bilanEnvoi(r, 'Ajoutée : ' + eur(mt) + ', déjà comptée.'));
    };
  }

  /* ---------- fiabilité des données ---------- */
  function renderFiab(M) {
    const D = M.D,
      now = Date.now();
    const gen = D.generated_at ? Date.parse(D.generated_at) : 0,
      hGen = gen ? (now - gen) / 3600e3 : 99;
    const lvl = (x, a, b) => (x <= a ? '' : x <= b ? 'warn' : 'bad');
    const dot = (c) => '<span class="dot ' + c + '"></span>';
    const bankT = (D.transactions || [])
      .filter((t) => t.source !== 'page' && t.source !== 'solde' && !t.provisoire)
      .map((t) => String(t.date))
      .sort();
    const lastOp = bankT[bankT.length - 1] || '';
    const dSolde = M.soldeDate ? diffDays(String(M.soldeDate).slice(0, 10), M.today) : 99,
      dOp = lastOp ? diffDays(lastOp, M.today) : 99;
    const verif = sansReponse(M).length;
    const prov = (D.transactions || []).filter((t) => t.provisoire);
    const E = D.events || [];
    const C = D.controles || null;
    const ago = (h) =>
      h < 1
        ? 'il y a ' + Math.max(1, Math.round(h * 60)) + ' min'
        : h < 48
          ? 'il y a ' + Math.round(h) + ' h'
          : 'il y a ' + Math.round(h / 24) + ' jours';
    const so = (M.soldes || [])[M.soldes.length - 1] || {};
    let h =
      '<h2>Fiabilité de tes chiffres</h2><p class="note">Ce sur quoi reposent les calculs, et depuis quand. Rouge = à vérifier avant de te fier aux chiffres.</p>';
    const tard = gen && enRetard(gen);
    h += row(
      dot(tard || HORS_LIGNE ? (hGen > 26 ? 'bad' : 'warn') : '') + 'Données mises à jour',
      gen ? ago(hGen) : '—',
      HORS_LIGNE
        ? '<span class="neg">Hors ligne (' + esc(DEPOT_ERR) + ') : chiffres gardés sur cet appareil, rafraîchis dès que ça revient.</span>'
        : tard
          ? '<span class="neg">Une mise à jour a été manquée (prévues à 8 h 27, 13 h 27 et 21 h 27, après la lecture des alertes de ta banque).</span>'
          : "refaites dès qu'une opération de ta banque ou un envoi arrive (lus toutes les heures de 7 h 27 à 23 h 27), et toujours à 8 h 27, 13 h 27 et 21 h 27"
    );
    h += row(
      dot(lvl(dSolde, 1, 3)) + 'Dernier solde connu',
      M.soldeDate ? fj(String(M.soldeDate).slice(0, 10)) : '—',
      esc(so.source || '') + (M.provisoire ? ' · moins ' + eur(M.provisoire) + ' saisis sur la page' : '')
    );
    h += row(
      dot(lvl(dOp, 2, 5)) + 'Dernière opération de la banque',
      lastOp ? fj(lastOp) : '—',
      dOp > 5 ? 'aucune alerte bancaire depuis ' + dOp + ' jours' : "mails d'alerte de ta banque"
    );
    if (M.lues.reste.length + M.lues.reconnues.length)
      h += row(
        dot(M.lues.sans ? 'warn' : '') + 'Lues dans ton solde, sans le détail',
        plural(M.lues.reste.length + M.lues.reconnues.length, 'somme'),
        (M.lues.reconnues.length ? plural(M.lues.reconnues.length, 'reconnue') : '') +
          (M.lues.reconnues.length && M.lues.sans ? ', ' : '') +
          (M.lues.sans ? eur(M.lues.sans) + ' sans nom' : '')
      );
    h += row(
      dot(verif ? 'warn' : '') + 'Opérations à identifier',
      String(verif),
      verif ? 'dans Opérations, « À vérifier avec toi »' : 'tout est classé'
    );
    if (prov.length)
      h += row(
        dot('warn') + 'Dépenses saisies, pas encore à la banque',
        eur(-sum(prov, (t) => n(t.montant))),
        plural(prov.length, 'saisie')
      );
    h += row(
      dot(E.some((e) => !e.sent) ? 'warn' : '') + 'Envois en attente de ton agent',
      String(E.length),
      E.some((e) => !e.sent) ? 'certains pas encore partis : renvoyés à la prochaine ouverture' : 'envoi direct actif'
    );
    if (C)
      h += row(
        dot((C.avertissements || []).length ? 'warn' : '') + 'Contrôles automatiques',
        n(C.nb).toLocaleString('fr-FR') + (n(C.nb) > 1 ? ' passés' : ' passé'),
        (C.avertissements || []).length
          ? (C.avertissements || []).slice(0, 4).map(esc).join(' · ')
          : 'aucune incohérence trouvée avant publication'
      );
    h += row(
      dot(installee() ? '' : 'warn') + "Appli sur l'écran d'accueil",
      installee() ? 'oui' : 'non',
      installee() ? 'hors ligne possible, accès gardé' : "Partager, puis « Sur l'écran d'accueil »"
    );
    $('fiab').innerHTML = h;
    return hGen;
  }

  /* ---------- simulateur « et si… » (même moteur que le reste de la page) ---------- */
  // les charges fixes déjà décidées mais pas encore commencées : lues dans les enveloppes, jamais écrites ici
  function chargesFutures(M) {
    return (M.D.enveloppes || [])
      .filter((e) => e.type === 'fixe' && e.debut && String(e.debut).slice(0, 7) > M.cur)
      .map((e) => ({nom: String(e.categorie).replace(/\s*\(.*\)$/, ''), montant: n(e.budget), mois: String(e.debut).slice(0, 7)}))
      .sort((a, b) => (a.mois < b.mois ? -1 : 1));
  }
  function simDefaut(M) {
    const env = (M.D.enveloppes || []).find((e) => /^Loyer/.test(e.categorie || ''));
    const hire = (M.profil.revenus || []).find((r) => n(r.net) >= 1500);
    return {
      vie: M.plan.env,
      extra: 0,
      extraDu: nextM(M.cur),
      depart: env && env.debut ? String(env.debut) : 'jamais',
      loyer: env ? n(env.budget) : 400,
      embauche: hire ? n(hire.net) : 2000,
      hausse: Math.round((M.traj.infl || 0) * 100),
      achat: 0,
      achatM: M.cur
    };
  }
  function simuler(M, S) {
    const D = JSON.parse(JSON.stringify(M.D));
    D.sim = {vie: S.vie, extra: S.extra, extraDu: S.extraDu, extraAu: S.extraAu, paye: S.paye, plus: S.plus, vieM: S.vieM}; // plus : sommes par mois avec leurs dates ; vieM : vie courante changée entre deux dates
    D.enveloppes = D.enveloppes || [];
    D.echeances = D.echeances || [];
    let env = D.enveloppes.find((e) => /^Loyer/.test(e.categorie || ''));
    if (!env && S.depart !== 'jamais') {
      env = {id: 'sim-loyer', categorie: 'Loyer (ta part)', type: 'fixe'};
      D.enveloppes.push(env);
    }
    if (env) {
      env.debut = S.depart === 'jamais' ? '2999-01' : S.depart;
      env.budget = S.loyer;
    }
    const pf = (D.profil || []).find((p) => p.id === 'evan') || (D.profil || [])[0];
    if (pf) {
      let rv = pf.revenus;
      if (typeof rv === 'string') {
        try {
          rv = JSON.parse(rv);
        } catch (e) {
          rv = [];
        }
      }
      pf.revenus = (rv || []).map((r) => (n(r.net) >= 1500 ? Object.assign({}, r, {net: S.embauche}) : r));
      if (S.embaucheM) {
        // embauché plus tôt ou plus tard que prévu : le salaire d'avant s'arrête la veille
        const h = pf.revenus.findIndex((r) => n(r.net) >= 1500),
          x = S.embaucheM;
        if (h >= 0)
          pf.revenus = pf.revenus
            .map((r, i) =>
              i === h
                ? Object.assign({}, r, {du: x})
                : i === h - 1
                  ? Object.assign({}, r, {au: prevM(x)})
                  : i < h && String(r.au || '') >= x
                    ? Object.assign({}, r, {au: prevM(x)})
                    : r
            )
            .filter((r, i) => i >= h || String(r.du || '') < x);
      }
      pf.hausse_train_de_vie_embauche = S.hausse / 100;
    }
    if (S.achat)
      D.echeances.push({
        id: 'sim-achat',
        type: 'charge',
        date: S.achatM <= M.cur ? addDays(M.today, 1) : S.achatM + '-15',
        beneficiaire: '',
        objet: 'Achat simulé',
        montant: S.achat,
        statut: 'à payer'
      });
    return buildModel(D);
  }
  // le creux d'une trajectoire : combien de fins de mois sous zéro, la plus basse, et ce qu'il faudrait en plus chaque mois pour ne plus y passer
  // du : le premier mois où cette somme entrerait. Une paye arrivée en avance laisse devant toi un mois sans paye : la somme y entre aussi.
  // ici : la paye de ce mois-ci est encore à venir ; la somme commence aujourd'hui, pour la part du mois qui reste
  const partIci = (M) => (M.payMois === M.cur ? (dim(M.cur) - dayOf(M.today) + 1) / dim(M.cur) : 0);
  function creux(mois, V, jusque, du, ici) {
    const N = Math.min(V.length, jusque == null ? V.length : jusque),
      L = [],
      rang = (m) => +m.slice(0, 4) * 12 + +m.slice(5, 7),
      avant = du && (du < mois[0] || ici > 0) ? rang(mois[0]) - rang(du) + (ici || 0) : 0;
    let i = 0,
      plus = 0;
    for (let k = 0; k < N; k++) {
      if (V[k] < V[i]) i = k;
      if (V[k] >= 0) continue;
      L.push(k);
      plus = Math.max(plus, -V[k] / (k + 1 + avant)); // une somme ajoutée chaque mois compte k + 1 fois à la fin du mois k
    }
    return L.length ? {n: L.length, i, m: mois[i], v: V[i], de: L[0], a: L[L.length - 1], plus: Math.ceil(plus - 1e-9)} : null;
  }
  const trajMin = (T, from) => {
    let i0 = Math.max(0, T.months.indexOf(from)),
      mi = i0;
    for (let i = i0; i < T.A.length; i++) if (T.A[i] < T.A[mi]) mi = i;
    return {v: T.A[mi], m: T.months[mi]};
  };
  function renderSimu(M) {
    const S0 = simDefaut(M);
    if (!SIMS || SIMS.cur !== M.cur) SIMS = Object.assign({cur: M.cur}, S0);
    const S = SIMS;
    const months = [];
    let m = M.cur;
    for (let i = 0; i < 37; i++) {
      months.push(m);
      m = nextM(m);
    }
    const sl = (id, lab, min, max, step, val, f) =>
      '<div class="sl"><label for="s-' +
      id +
      '"><span>' +
      lab +
      '</span><b id="sv-' +
      id +
      '">' +
      f(val) +
      '</b></label><input type="range" id="s-' +
      id +
      '" min="' +
      min +
      '" max="' +
      max +
      '" step="' +
      step +
      '" value="' +
      val +
      '"></div>';
    const sel = (id, lab, opts, val) =>
      '<div class="sl"><label for="s-' +
      id +
      '"><span>' +
      lab +
      '</span></label><select id="s-' +
      id +
      '">' +
      opts
        .map((o) => '<option value="' + o[0] + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + o[1] + '</option>')
        .join('') +
      '</select></div>';
    const pctf = (v) => v + ' %';
    let h =
      '<h2>Et si… ? Ton simulateur</h2><p class="note">Bouge un réglage : je refais tous les calculs (plan, fin de mois, trajectoire) avec le même moteur que le reste de la page. Rien n\'est modifié dans tes données.</p><div class="simg"><div>';
    h +=
      sl('vie', 'Vie courante par mois', 150, 1000, 5, Math.round(S.vie), eur0) +
      sl('extra', 'Revenu en plus par mois', 0, 800, 10, S.extra, eur0) +
      sel(
        'extraDu',
        'Ce revenu en plus commence en',
        months.slice(1, 25).map((x) => [x, fml(x)]),
        S.extraDu
      );
    h +=
      sel('depart', 'Date de ton déménagement', [['jamais', 'Pas avant 2035']].concat(months.slice(1).map((x) => [x, fml(x)])), S.depart) +
      sl('loyer', 'Ta part de loyer', 0, 800, 10, S.loyer, eur0) +
      '</div><div>';
    h +=
      sl('embauche', "Salaire net à l'embauche (" + fml(M.traj.hireM) + ')', 1200, 3500, 50, S.embauche, eur0) +
      sl('hausse', "Hausse de ton train de vie à l'embauche", 0, 100, 5, S.hausse, pctf);
    h +=
      '<div class="sl"><label for="s-achat"><span>Achat ou dépense exceptionnelle</span></label><div class="two"><input id="s-achat" type="number" min="0" step="10" inputmode="decimal" placeholder="Montant" value="' +
      (S.achat || '') +
      '"><select id="s-achatM">' +
      months
        .slice(0, 25)
        .map(
          (x) =>
            '<option value="' + x + '"' + (x === S.achatM ? ' selected' : '') + '>' + (x === M.cur ? 'maintenant' : fml(x)) + '</option>'
        )
        .join('') +
      '</select></div></div>';
    h += '<button type="button" class="ghost" id="s-reset" style="margin-top:8px">Revenir à ta situation actuelle</button></div></div>';
    h +=
      '<div id="simres" style="margin-top:12px"></div><div class="chips" id="s-h"><button type="button" data-h="embauche"' +
      (S.h !== 'tout' ? ' class="on"' : '') +
      '>Jusqu\'à l\'embauche</button><button type="button" data-h="tout"' +
      (S.h === 'tout' ? ' class="on"' : '') +
      '>Jusqu\'en 2034</button></div><div class="chart" id="simchart"></div><div class="legend"><span><i class="ln" style="background:var(--mut)"></i>Ta situation actuelle (enveloppes tenues)</span><span><i class="ln" style="background:var(--g)"></i>Ton scénario</span></div>';
    $('simu').innerHTML = h;
    const T = M.traj;
    const ser = [
      {name: 'Actuel', color: 'var(--mut)', v: [], dash: true},
      {name: 'Ton scénario', color: 'var(--g)', v: [], area: true}
    ];
    let draw = null,
      cut = 0,
      A2 = T.A;
    const mk = () => {
      cut = S.h === 'tout' ? T.months.length : Math.max(2, T.months.indexOf(T.hireM) + 1);
      ser[0].v = T.A.slice(0, cut);
      ser[1].v = A2.slice(0, cut);
      const ms = T.months.slice(0, cut);
      draw = lineChart(
        $('simchart'),
        ms.map((x) => (x.slice(5) === '01' ? x.slice(0, 4) : fm(x))),
        ser,
        {titles: ms.map((x) => fml(x)), zero: true, negDots: true, h: 240, label: 'simulation'}
      );
    };
    mk();
    $('s-h')
      .querySelectorAll('button')
      .forEach((b) =>
        b.addEventListener('click', () => {
          S.h = b.getAttribute('data-h');
          $('s-h')
            .querySelectorAll('button')
            .forEach((x) => x.classList.toggle('on', x === b));
          mk();
        })
      );
    const go = () => {
      const M2 = simuler(M, S),
        T2 = M2.traj;
      A2 = T2.A;
      ser[1].v = A2.slice(0, cut);
      if (draw) draw();
      const at = (TT, mm) => TT.at(TT.A, mm),
        lastI = T2.A.length - 1;
      const f10 = T2.first(T2.A, 10000),
        f10b = T.first(T.A, 10000),
        lo = trajMin(T2, T2.months[0]),
        lob = trajMin(T, T.months[0]);
      const k = (lab, v, b, f, sub) =>
        '<div class="kpi"><span>' +
        lab +
        '</span><div class="num ' +
        (typeof v === 'number' && v < 0 ? 'neg' : '') +
        '">' +
        (typeof v === 'number' ? f(v) : v) +
        '</div><small>' +
        (b == null || f(v) === f(b) ? "comme aujourd'hui" : "aujourd'hui : " + (typeof b === 'number' ? f(b) : b)) +
        (sub ? ' · ' + sub : '') +
        '</small></div>';
      const P = M2.plan,
        r0 = P.rows[0],
        rN = P.rows[P.rows.length - 1];
      let o = '<div class="kpis">';
      o += k(
        'Vie courante tenable, ' + fm(r0.m) + ' → ' + fm(rN.m),
        P.base.v,
        M.plan.base.v,
        eur0,
        'le mois qui décide : ' + MOISL[+P.base.worst.slice(5, 7) - 1]
      );
      if (!M.aveugle) o += k("Par jour jusqu'à la paye", M2.fdm.parJour, M.fdm.parJour, eur);
      o += k('Point le plus bas du compte', lo.v, lob.v, eur0, fml(lo.m));
      o += k('Ton compte en ' + fml(prevM(T2.hireM)), at(T2, prevM(T2.hireM)), at(T, prevM(T.hireM)), eur0);
      o += k('10 000 € atteints', f10 ? fml(f10) : 'pas avant 2035', f10b ? fml(f10b) : 'pas avant 2035', (x) => x);
      o += k('Fin 2034', T2.A[lastI], T.A[T.A.length - 1], eur0);
      o += '</div>';
      const neg = T2.months.filter((x, i) => T2.A[i] < 0);
      o +=
        '<div class="msg ' +
        (neg.length ? 'warn' : '') +
        '">' +
        (neg.length
          ? 'Avec ces réglages, ton compte passe sous zéro pendant <b>' +
            plural(neg.length, 'mois') +
            '</b> (pire : ' +
            eur0(lo.v) +
            ' en ' +
            fml(lo.m) +
            '), sans compter aucune aide. Il faut ' +
            eur0(-lo.v) +
            " de plus d'ici là, ou moins de dépenses."
          : "Avec ces réglages, ton compte ne passe jamais sous zéro jusqu'en 2035, sans aucune aide.") +
        '</div>';
      $('simres').innerHTML = o;
    };
    const bind = (id, key, conv, fmtv) => {
      const el = $('s-' + id);
      if (!el) return;
      el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', () => {
        S[key] = conv(el);
        if (fmtv && $('sv-' + id)) $('sv-' + id).textContent = fmtv(S[key]);
        clearTimeout(SIMT);
        SIMT = setTimeout(go, 90);
      });
    };
    const num = (el) => n(el.value),
      str = (el) => el.value;
    bind('vie', 'vie', num, eur0);
    bind('extra', 'extra', num, eur0);
    bind('extraDu', 'extraDu', str);
    bind('depart', 'depart', str);
    bind('loyer', 'loyer', num, eur0);
    bind('embauche', 'embauche', num, eur0);
    bind('hausse', 'hausse', num, pctf);
    bind('achat', 'achat', num);
    bind('achatM', 'achatM', str);
    $('s-reset').onclick = () => {
      SIMS = null;
      renderSimu(M);
    };
    go();
  }

  /* ================= rendu ================= */
  let DERNIER = null; // dernier modèle calculé
  const infoRendu = () => ({
    arret: ARRET, // un calcul s'est arrêté sur tes dernières données
    defauts: DEFAUTS.size, // les morceaux de la page qui ont cassé pendant cette visite
    horsLigne: HORS_LIGNE,
    enVerif: EN_VERIF,
    pourquoi: DEPOT_ERR,
    lu: EV.lu,
    heure: Math.abs(HEURE) > 1 ? HEURE : 0
  });
  function render(D) {
    const M = buildModel(D);
    vivants(M);
    window.__M = DERNIER = M;
    // la coque affiche le modèle tout de suite ; les dossiers complets se préparent après, quand rien ne presse
    if (window.NEO && window.NEO.rendre) window.NEO.rendre(M, infoRendu());
    else partsClassique(M).forEach((f) => f());
    if (window.RESUME) window.RESUME.suivre(M); // ton widget doit dire la même chose que cette page
  }
  /* Les chiffres qui bougent, dans les textes écrits par l'agent. Il écrit « reste sous {par_jour} par jour » : la page met le chiffre du moment,
     donc un conseil du 18 décembre n'affiche jamais un montant du 18 décembre. Un nombre après un moins retire cette somme : {par_jour-80}. */
  const juste = (v) => (r2(v) % 1 ? eur(v) : eur0(v)); // « 12 € », mais « 12,50 € »
  // un titre tiré d'un texte : sa première phrase, ou ses premiers mots, jamais la moitié d'un
  const enTitre = (t, max) => {
    const s = String(t || '').trim(),
      p = s.split(/[.!?](?:\s|$)/)[0];
    return p.length <= max
      ? p
      : p
          .slice(0, max - 1)
          .replace(/\s+\S*$/, '')
          .replace(/[\s,;:(«–-]+$/, '') + '…';
  };
  const JETONS = {
    par_jour: (M, moins) => eur(Math.max(0, r2((M.fdm.reste - moins) / Math.max(1, M.fdm.jours)))),
    reste: (M, moins) => eur(r2(M.fdm.reste - moins)),
    solde: (M, moins) => eur(r2(M.solde - moins)),
    paye: (M) => fj(M.payPrevue),
    prochaine_paye: (M) => eur0(M.proj.rows[0] ? M.proj.rows[0].salaire : M.salaire),
    dettes: (M) => juste(M.dettes.reste),
    frais_12_mois: (M) => juste(window.BUDGET_PLUS4_API ? window.BUDGET_PLUS4_API.fraisBancaires(M).totEvit : 0),
    // tes derniers frais, chacun avec son jour : un message à ta banque dit ceux du jour où tu l'ouvres, pas ceux du jour où il a été écrit
    derniers_frais: (M) => {
      const L = window.BUDGET_PLUS4_API.derniersFrais(M).L;
      return etListe(
        L.map(
          (x, i) =>
            juste(x.v) +
            ' le ' +
            fj(x.date) +
            (L[i + 1] && L[i + 1].date.slice(0, 4) === x.date.slice(0, 4) ? '' : ' ' + x.date.slice(0, 4))
        )
      );
    },
    derniers_frais_total: (M) => juste(window.BUDGET_PLUS4_API.derniersFrais(M).tot),
    // seulement quand c'est vrai et que ça plaide pour toi : au moins deux mois entiers
    mois_sans_frais: (M) => {
      const m = window.BUDGET_PLUS4_API.derniersFrais(M).mois;
      return m >= 2 ? m + ' mois' : null;
    },
    tenable: (M) => eur0(M.plan.base.v),
    rythme_reel: (M) => eur0(M.plan.reel),
    enveloppes: (M) => eur0(M.plan.env),
    mois_decisif: (M) => fml(M.plan.base.worst),
    // par poste : {depense:Essence}, {enveloppe:Essence}, {reste_enveloppe:Essence}
    depense: (M, moins, c, m) => eur0(depenseDe(M, c, m)),
    enveloppe: (M, moins, c) => eur0(budgetDe(M, c)),
    reste_enveloppe: (M, moins, c, m) => juste(Math.max(0, budgetDe(M, c) - depenseDe(M, c, m))),
    // {manque:2027-02} : ce qui sort ce mois-là de plus que ce qui entre, enveloppes tenues
    manque: (M, moins, m) => {
      const l = M.plan.rows.find((x) => x.m === m);
      return l ? eur0(Math.max(0, l.fixe + l.ech + l.det + l.varA - l.salaire)) : null;
    }
  };
  const depenseDe = (M, c, m) => ((M.stat[m || M.cur] || {}).cat || {})[c] || 0,
    DU_MOIS = /^(?:depense|enveloppe|reste_enveloppe)$/,
    TROU = /\{([a-z_0-9]+)(?::([^{}]{1,40}))?(?:-(\d+(?:[.,]\d+)?))?\}/g;
  /* Le texte avec ses chiffres. mois : un texte fini, relu plus tard, garde les chiffres de son mois. Un chiffre que je ne peux plus refaire
     enlève la phrase qui le porte : jamais un trou au milieu, jamais le chiffre d'aujourd'hui dans une phrase d'hier.
     mots : il se dit « la somme prévue », pour ce qui ne doit jamais disparaître. */
  function remplir(M, t, mois, mots) {
    if (t.indexOf('{') < 0) return t;
    const chiffre = (k, c, moins) => {
      if (!JETONS[k] || (mois && !DU_MOIS.test(k))) return null;
      try {
        return JETONS[k](M, moins ? n(moins.replace(',', '.')) : 0, c, mois) || null;
      } catch (e) {
        return null;
      }
    };
    return t
      .replace(/([.!?…]\s+|\n+)/g, '$1\u0001')
      .split('\u0001')
      .map((p) => {
        let trou = false;
        const r = p.replace(TROU, (tout, k, c, moins) => {
          const v = chiffre(k, c, moins);
          if (v == null) trou = !mots;
          return v == null ? 'la somme prévue' : v;
        });
        return trou ? '' : r;
      })
      .join('')
      .trim();
  }
  const budgetDe = (M, c) => n(((M.D.enveloppes || []).find((e) => e.categorie === c) || {}).budget);
  /* Le dernier jour où une alerte de l'agent sert encore : la date la plus lointaine qu'elle annonce (« avant le 29 décembre »,
     « début février », « ce mois-ci »), lue sur son texte d'origine. '' : elle n'en annonce aucune, elle reste jusqu'à ce qu'elle soit lue. */
  const NOM_MOIS = MOISL.map((x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).join('|');
  function finAlerte(a) {
    if (/^\d{4}-\d\d-\d\d$/.test(a.fin || '')) return a.fin; // l'agent l'a dit lui-même
    const de = String(a.date || '').slice(0, 10),
      L = [],
      t = String(a.message || '')
        .replace(/\{[^}]*\}/g, ' ')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/paye du (1er|\d{1,2}) [a-z]+/g, ' '); // la date de la paye n'est pas celle de l'alerte
    if (!/^\d{4}-\d\d-\d\d$/.test(de)) return '';
    // un mois cité est à venir s'il tombe dans les six mois après l'alerte ; sinon elle parle du passé
    const mois = (k) => {
      const loin = (k - +de.slice(5, 7) + 12) % 12;
      if (loin > 6) return '';
      let m = de.slice(0, 7);
      for (let i = 0; i < loin; i++) m = nextM(m);
      return m;
    };
    const mettre = (m, j, plus) => {
      if (!m) return;
      const d = addDays(m + '-01', Math.min(j, dim(m)) - 1);
      if (d > de) L.push(addDays(d, plus || 0));
    };
    const noms = NOM_MOIS.split('|');
    t.replace(new RegExp('(vers le )?(1er|\\b\\d{1,2}) (' + NOM_MOIS + ')\\b', 'g'), (q, vers, j, nom) =>
      mettre(mois(noms.indexOf(nom) + 1), parseInt(j, 10), vers ? 7 : 0)
    );
    t.replace(/(vers le )?\b(\d{1,2})\/(\d{1,2})\b/g, (q, vers, j, m) => (+m >= 1 && +m <= 12 ? mettre(mois(+m), +j, vers ? 7 : 0) : ''));
    t.replace(new RegExp('(\\d{1,2}|1er)? ?(debut|mi|fin)?[ -]?(?:de |d.)?\\b(' + NOM_MOIS + ')\\b', 'g'), (q, j, bout, nom) =>
      j ? '' : mettre(mois(noms.indexOf(nom) + 1), bout === 'debut' ? 10 : bout === 'mi' ? 20 : 31)
    );
    // « ce mois-ci » : le mois fini, ce qu'elle raconte est du passé
    return /\bce mois(-ci)?\b(?!-la)/.test(t) ? addDays(de.slice(0, 7) + '-01', dim(de.slice(0, 7)) - 1) : L.sort().pop() || '';
  }
  /* Celles qui servent encore, les plus graves d'abord : pas lues, pas périmées, et pas celles d'une somme que ta banque a vue partir. */
  function alertesUtiles(M) {
    const rang = {urgent: 0, attention: 1, info: 2},
      parties = (M.D.echeances || []).filter((e) => e.statut === 'payé' || e.vueParMoi),
      sommes = (t) =>
        (
          String(t)
            .replace(/[\u00a0\u202f]/g, ' ')
            .match(/\d[\d ]*(?:,\d{1,2})?(?= ?€)/g) || []
        ).map((x) => n(x.replace(/ /g, '').replace(',', '.')));
    return (M.D.alertes || [])
      .filter(
        (a) =>
          a &&
          a.message &&
          !a.lu &&
          !(a.fin && a.fin < M.today) &&
          !(a.fin && parties.some((e) => Math.abs(diffDays(jourE(e), a.fin)) <= 10 && sommes(a.message).indexOf(r2(n(e.montant))) >= 0))
      )
      .sort(
        (a, b) =>
          (rang[a.niveau] == null ? 3 : rang[a.niveau]) - (rang[b.niveau] == null ? 3 : rang[b.niveau]) ||
          (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)
      );
  }
  const jourE = (e) => String(e.date || '').slice(0, 10);
  // le dernier jour avant ta paye, « par jour » ne veut plus rien dire : la somme est pour ce jour-là
  const dernierJour = (M) => M.fdm.jours === 1 && !M.vieux,
    parJourDit = (M) => (dernierJour(M) ? '' : 'par jour ');
  // la date de fin se lit dans le texte de l'agent, avant qu'un chiffre du jour n'y prenne place
  function alertesDe(M) {
    (M.D.alertes || []).forEach((a) => {
      if (a && a.message) a.fin = finAlerte(a);
    });
    return alertesUtiles(M);
  }
  function vivants(M) {
    const vives = new Set(alertesDe(M).map((a) => a.message)),
      visiter = (o) => {
        if (!o || typeof o !== 'object') return;
        Object.keys(o).forEach((k) => {
          // un titre, une action ou une alerte ne disparaît pas : sans son chiffre, il se dit en mots
          if (typeof o[k] === 'string')
            o[k] = remplir(M, o[k]) || (/^(?:titre|texte|nom|message)$/.test(k) ? remplir(M, o[k], '', true) : '');
          else visiter(o[k]);
        });
      };
    // tout ce que l'agent a déjà dit : une alerte qui vit encore a les chiffres du jour, une alerte finie garde ceux de son mois
    (M.D.alertes_hist || []).forEach((a) => {
      if (!a || typeof a.message !== 'string' || a.message.indexOf('{') < 0) return;
      const fin = finAlerte(a) || String(a.date || '').slice(0, 10);
      a.message = remplir(M, a.message, vives.has(a.message) ? '' : (fin < M.today ? fin : M.today).slice(0, 7));
    });
    ['actions', 'veille', 'alertes', 'objectifs'].forEach((c) => visiter(M.D[c]));
    M.alertes = alertesUtiles(M);
  }
  // les écrans détaillés, un morceau à la fois ; avec v, seulement l'écran demandé (la page n'en prépare aucun d'avance)
  const VUES = () => [
    ['accueil', renderAccueil],
    ['cap', renderCap],
    ['mois', renderMois],
    ['ops', renderOps],
    ['avenir', renderAvenir],
    ['analyse', renderAnalyse],
    ['conseil', renderConseil],
    ['veille', renderVeille],
    ['bilans', renderBilans],
    ['agent', renderAgent]
  ];
  function partsClassique(M, v) {
    return [
      () => {
        oublierVue(v);
        renderTete(M);
      }
    ].concat(
      VUES()
        .filter((x) => !v || x[0] === v)
        .map((x) => () => dansVue(x[0], () => x[1](M))),
      ...(window.BUDGET_PLUS || []).map((f) =>
        v && f.etapes
          ? f.etapes(M, v)
          : () => {
              try {
                f(M, v);
              } catch (e) {
                console.error(e);
              }
            }
      ),
      [() => renderPied(M)]
    );
  }
  function renderTete(M) {
    const F = M.fdm,
      D = M.D;
    const gen = D.generated_at ? new Date(D.generated_at) : null;
    $('maj').textContent =
      (gen
        ? 'Mis à jour le ' +
          gen.toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ}).replace(/ 1 /, ' 1er ') +
          ' à ' +
          quelleHeure(gen)
        : '') +
      ' · solde du ' +
      fj(M.soldeDate || M.today);
    $('h-solde').textContent = eur(M.solde);
    const Q = manque(M);
    if (M.vieux && !Q) {
      $('lede').innerHTML =
        M.muet.replace(/^t/, 'T') +
        '. Ce jour-là, il te restait <b>' +
        eur(F.reste) +
        '</b> ' +
        M.payJusqua +
        ', une fois payé ce qui devait tomber.';
      return;
    }
    if (Q) {
      $('lede').innerHTML =
        Q.dire('<b>' + eur(Q.v) + '</b>') + ' ' + eur(F.tot) + ' sont déjà promis, pour ' + eur(M.solde) + ' ' + surCompte(M) + '.';
      return;
    }
    $('lede').innerHTML =
      (F.tot
        ? "Une fois payé tout ce qui doit tomber d'ici la paye (<b>" + eur(F.tot) + '</b>), '
        : "Rien ne doit tomber d'ici la paye : ") +
      'il te reste <b>' +
      eur(F.reste) +
      '</b> pour ' +
      (dernierJour(M)
        ? "aujourd'hui, dernier jour avant ta paye."
        : plural(F.jours, 'jour') + ', soit <b>' + eur(F.parJour) + " par jour</b> jusqu'au " + fjj(M.payDate) + '.');
  }
  function renderPied(M) {
    const hGen = renderFiab(M);
    if (hGen > 12) $('maj').insertAdjacentHTML('beforeend', ' <span class="pill bad">données de plus de 12 h</span>');
    const nE = (M.D.events || []).length;
    if (nE) $('maj').insertAdjacentHTML('beforeend', ' <span class="pill mut">' + plural(nE, 'envoi') + ' en attente de ton agent</span>');
    $('foot').textContent =
      'Données lues dans ton dépôt GitHub privé. ' +
      plural(M.ops.length, 'opération') +
      ' ' +
      deM(M.months[0]) +
      " à aujourd'hui. Les calculs sont refaits à chaque ouverture.";
  }

  /* ---------- Aujourd'hui ---------- */
  function finDeMoisVraie(M) {
    const F = M.fdm;
    // un projet se lit sur sa propre ligne : il pèse bien plus lourd qu'un prélèvement
    const projets = F.list.filter((o) => PROJETS.some((p) => String(o.label).toLowerCase().includes(p.slice(0, 5).toLowerCase())));
    const autres = F.list.filter((o) => projets.indexOf(o) < 0);
    let h =
      '<h2>Ta fin de mois, en vrai</h2><p class="note">Calculé à partir de ton solde réel, de chaque paiement qui doit encore passer avant ta paye (' +
      (M.payJour
        ? 'elle ' + M.payDit + ' : je compte sans elle'
        : M.payAttendue
          ? 'attendue depuis le ' + fj(M.payPrevue) + ' : je compte encore trois jours'
          : M.payDateMin < M.payDate
            ? 'attendue entre le ' + fj(M.payDateMin) + ' et le ' + fj(M.payDate) + ', je prends la date la plus tardive'
            : 'attendue le ' + fj(M.payDate)) +
      '), et de ta façon de dépenser.</p>';
    h += '<div class="flow">' + row(M.vieux ? 'Ce que tu avais le ' + fj(M.vuLe) : "Ce que tu as aujourd'hui", eur(M.solde), noteBanque(M));
    projets.forEach((o) => {
      h += row('− ' + esc(o.label), '−' + eur(o.montant), 'au plus tard le ' + fjj(o.date), 'minus');
    });
    if (autres.length)
      h += row(
        '− ' + plural(autres.length, 'autre paiement', 'autres paiements') + ' avant la paye',
        '−' + eur(sum(autres, (o) => o.montant)),
        autres.length > 3
          ? duAu(autres[0].date, autres[autres.length - 1].date) + ', un par un dans « Ce qui doit encore tomber avant la paye »'
          : autres.map((o) => esc(o.label) + ' ' + eur(o.montant) + ' (' + fj(o.date) + ')').join(', '),
        'minus'
      );
    h +=
      row(
        "= Il te reste pour vivre jusqu'à la paye",
        '<span class="big ' + (F.reste < 0 ? 'neg' : '') + '">' + eur(F.reste) + '</span>',
        dernierJour(M) ? "pour aujourd'hui, dernier jour avant ta paye" : plural(F.jours, 'jour') + ' → ' + eur(F.parJour) + ' par jour',
        'tot'
      ) + '</div>';
    h +=
      '<h3>Comment tu arrives à la paye</h3><p class="note">Ton argent vraiment libre (solde moins tout ce qui doit encore tomber), jour par jour, selon ton rythme de dépense. Sous la ligne de zéro : découvert le jour de la paye. Touche la courbe pour lire une date.</p><div class="chart" id="fdmchart"></div><div class="legend">' +
      F.scen
        .map((s) => '<span><i class="ln" style="background:' + s.color + '"></i>' + esc(s.nom) + ' (' + eur(s.parJour) + '/jour)</span>')
        .join('') +
      '</div>';
    h +=
      '<div class="stack" style="margin-top:10px">' +
      F.scen
        .map((s) => {
          const c = s.soldePaye < 0 ? 'bad' : s.soldePaye < 30 ? 'warn' : '';
          return (
            '<div class="msg ' +
            c +
            '"><b>' +
            esc(s.nom.charAt(0).toUpperCase() + s.nom.slice(1)) +
            '</b> (' +
            eur(s.parJour) +
            ' par jour) : il restera <b>' +
            eur(s.soldePaye) +
            '</b> le ' +
            fj(M.payDate) +
            (s.soldePaye < 0
              ? ', donc découvert : il faudrait ' +
                eur(-s.soldePaye) +
                (F.reste > 0
                  ? ' de plus, ou descendre à ' + eur(F.reste / F.jours) + ' par jour.'
                  : ' de plus : même sans rien dépenser, le compte ne tient pas.')
              : s.soldePaye < 30
                ? ', très juste : un seul imprévu et tu passes dans le rouge.'
                : '.') +
            '</div>'
          );
        })
        .join('') +
      '</div>';
    const S = suites(M),
      hab = F.scen.find((s) => s.id === 'hab');
    if (S && hab)
      h +=
        '<p class="note" style="margin-top:10px">« ' +
        esc(hab.nom.replace(/^./, (x) => x.toUpperCase())) +
        " » compte tout, même les imprévus : c'est ce que tu as dépensé dans les " +
        S.n +
        " moments de ton passé qui ressemblent le plus à aujourd'hui. Les autres rythmes comptent la même chose : tout, sauf tes prélèvements, tes projets et tes dettes, déjà retirés. À ta façon habituelle, " +
        risqueDit(M, S.risqueDes(0, 0), 1) +
        '.' +
        (/-12-(0|1|2[0-4])/.test(M.today) ? ' Noël arrive : chaque cadeau se retire directement des ' + eur(F.reste) + '.' : '') +
        '</p>';
    $('fdm').innerHTML = h;
    // courbe jour par jour
    const days = [];
    for (let i = 0; i <= F.jours; i++) days.push(addDays(M.payDate, i - F.jours));
    const series = F.scen.map((s) => ({name: s.nom, color: s.color, v: days.map((d, i) => r2(F.reste - s.parJour * i))}));
    const extra = days.map((d) => {
      const l = F.list.filter((o) => o.date === d);
      return l.length ? l.map((o) => esc(o.label) + ' −' + eur(o.montant)).join('<br>') : '';
    });
    lineChart(
      $('fdmchart'),
      days.map((d) => fjs(d)),
      series,
      {
        titles: days.map(fjj),
        extra: extra.map((x) => (x ? 'Ce jour-là : ' + x + ' (déjà déduit)' : '')),
        zero: true,
        label: "argent libre jusqu'à la paye"
      }
    );
  }
  function renderAccueil(M) {
    const F = M.fdm;
    if (M.aveugle)
      $('fdm').innerHTML =
        '<h2>Ta fin de mois, en vrai</h2><p>Je ne peux pas la calculer : ' +
        M.aveugleDit +
        '. Donne-moi le solde que ta banque affiche, et je recale tout.</p>' +
        (window.NEO ? '<button type="button" data-act="ph-ouvrir" data-t="solde ">Donner mon solde</button>' : '');
    else finDeMoisVraie(M);
    // obligations détaillées
    $('oblig').innerHTML = F.list.length
      ? F.list.map((o) => row(esc(o.label), eur(o.montant), fjj(o.date) + ' · ' + esc(o.note) + (o.sure ? '' : ' (estimé)'))).join('') +
        row('Total', eur(F.tot), '', 'tot')
      : '<p class="note">Rien d\'autre ne doit passer avant la paye.</p>';
    const pasvu = M.fixes.filter((r) => r.statut === 'pas vu' && r.mois.length);
    if (pasvu.length)
      $('oblig').innerHTML +=
        '<p class="note" style="margin-top:8px">Pas vu ce mois-ci alors que d\'habitude oui : ' +
        pasvu.map((r) => avecPrix(r.libelle, r.montant) + (r.jumeau ? '' : ', ' + quandRec(r, 1))).join(' ; ') +
        ". Je ne le compte pas ; s'il passe quand même, retire-le de ton reste.</p>";
    // simulateur
    $('sim').oninput = () => {
      clearTimeout(SIMT);
      SIMT = setTimeout(() => {
        const v = n($('sim').value);
        if (!v) {
          $('simout').textContent = "Entre un montant pour voir l'effet sur ta fin de mois, ton plan et ta trajectoire.";
          return;
        }
        if (M.aveugle) {
          $('simout').textContent = 'Je ne peux pas te le dire : ' + M.aveugleDit + '.';
          return;
        }
        const G = finDeMois(M, v);
        const s0 = G.scen[0],
          s1 = G.scen[1];
        const Jg = jugerAchat(M, v),
          ok = Jg ? Jg.verdict === 'oui' : s0.soldePaye >= 30 && s1.soldePaye >= 0,
          juste = Jg ? Jg.verdict === 'juste' : s0.soldePaye >= 0;
        let h =
          '<div class="msg ' +
          (ok ? '' : juste ? 'warn' : 'bad') +
          '"><b>' +
          (ok ? 'Oui, ça passe.' : juste ? 'Possible, mais tu finis très juste.' : 'Non, pas avant la paye.') +
          '</b> ' +
          (Jg && Jg.jour
            ? achatDuJour(M, v, Jg.jour) + ' ' + achatRythme(M, Jg.auj) + ' '
            : Jg
              ? chances(Jg.auj.risque).replace(/^./, (x) => x.toUpperCase()) + " de passer sous zéro d'ici là. "
              : '') +
          'Avec ' +
          eur(v) +
          ' en plus, il te reste ' +
          eur(G.reste) +
          " jusqu'au " +
          fj(M.payDate) +
          ' (' +
          eur(G.parJour) +
          ' par jour au lieu de ' +
          eur(M.fdm.parJour) +
          '). ' +
          esc(s0.nom.charAt(0).toUpperCase() + s0.nom.slice(1)) +
          ', tu arrives à la paye avec ' +
          eur(s0.soldePaye) +
          ' ; ' +
          esc(s1.nom) +
          ', avec ' +
          eur(s1.soldePaye) +
          '.' +
          (!ok && v > 30 ? ' Si ça peut attendre le ' + fj(M.payDate) + ', attends.' : '') +
          '</div>';
        if (v >= 30) {
          const M2 = simuler(M, Object.assign(simDefaut(M), {achat: v, achatM: M.cur}));
          const T = M.traj;
          let quand = null;
          for (let i = 0; i < T.A.length && !quand; i++) {
            let mn = Infinity;
            for (let j = i; j < T.A.length; j++) mn = Math.min(mn, T.A[j]);
            if (mn - v >= 0) quand = T.months[i];
          }
          h +=
            '<p style="margin:8px 0 0">De ' +
            fml(M.plan.rows[0].m) +
            ' à ' +
            fml(M.plan.rows[M.plan.rows.length - 1].m) +
            ', ta vie courante tenable passe de <b>' +
            eur0(M.plan.base.v) +
            '</b> à <b>' +
            eur0(M2.plan.base.v) +
            ' par mois</b>.</p>';
          h +=
            '<p class="note" style="margin:6px 0 0">' +
            (quand
              ? 'Sans jamais faire passer ton compte sous zéro (enveloppes tenues, sans aucune aide) : possible à partir de <b>' +
                fml(quand) +
                '</b>.'
              : 'Enveloppes tenues et sans revenu en plus, ta trajectoire ne le permet pas sans passer sous zéro avant 2035.') +
            " Pour tester d'autres réglages : Mes objectifs, « Et si… ? ».</p>";
        }
        $('simout').innerHTML = h;
      }, 150);
    };
    // conseil du jour
    const T = tips(M);
    const pick = T.length ? T[hash(M.today) % Math.min(T.length, 6)] : null;
    // question du jour
    const nq = renderQuestions(M, $('qdj'), true);
    $('qdj').hidden = !nq;
    if (nq)
      $('qdj').insertAdjacentHTML(
        'afterbegin',
        '<h2>Ma question du jour</h2><p class="note">Pour mieux te conseiller. Ta réponse part directement à ton agent et compte tout de suite.' +
          (nq > 1 ? ' Encore ' + (nq - 1) + ' dans Mes objectifs.' : '') +
          '</p>'
      );
    $('tipday').innerHTML =
      '<h2>Le conseil du jour</h2>' +
      (pick
        ? '<p style="margin:6px 0 0"><b>' +
          esc(pick.titre) +
          '</b></p><p style="margin:6px 0 0">' +
          pick.texte +
          '</p><p class="note" style="margin-top:8px">Un autre demain. Tous mes constats sont dans « Conseiller ».</p>'
        : '<p class="note">Rien à signaler.</p>');
    // alertes
    const al = M.alertes;
    const col = {urgent: 'var(--bad)', attention: 'var(--warn)', info: 'var(--c1)'};
    $('alertes').innerHTML = al.length
      ? al
          .map(
            (a) =>
              '<div class="al"><span class="dot" style="background:' +
              (col[a.niveau] || 'var(--c1)') +
              '"></span><div>' +
              esc(a.message) +
              '<span class="sub">' +
              fj(String(a.date).slice(0, 10)) +
              '</span></div></div>'
          )
          .join('')
      : '<p class="note">Aucune alerte.</p>';
    // actions
    const act = (M.D.actions || []).slice().sort((a, b) => a.fait - b.fait || String(a.echeance).localeCompare(String(b.echeance)));
    $('actions').innerHTML =
      act
        .map((a) => {
          const late = !a.fait && a.echeance && a.echeance < M.today;
          return (
            '<label class="chk' +
            (a.fait ? ' done' : '') +
            '"><input type="checkbox" data-id="' +
            esc(a.id) +
            '"' +
            (a.fait ? ' checked disabled' : '') +
            '><span>' +
            esc(a.texte) +
            '<span class="sub">' +
            (a.fait
              ? 'fait'
              : late
                ? '<span class="neg">en retard, prévu le ' + fj(a.echeance) + '</span>'
                : 'au plus tard le ' + fjj(a.echeance)) +
            '</span></span></label>'
          );
        })
        .join('') || '<p class="note">Aucune action.</p>';
    $('actions')
      .querySelectorAll('input[type=checkbox]:not([disabled])')
      .forEach((c) =>
        c.addEventListener('change', () => {
          if (!c.checked) return;
          const a = act.find((x) => x.id === c.getAttribute('data-id'));
          envoyer('action', {id: a.id, texte: a.texte}).then((r) => toast(bilanEnvoi(r, 'Noté. Une de moins.')));
        })
      );
    if ($('actnote')) $('actnote').textContent = "Coche quand c'est fait : ton agent est prévenu tout de suite.";
  }

  /* ---------- Mon mois ---------- */
  function renderMois(M) {
    const s = M.stat[M.cur];
    const D = M.D;
    const fixesPayees = sum(
      M.fixes.filter((r) => r.paid),
      (r) => -r.paid.montant
    );
    const tot = payesPour(M, [M.cur]);
    // rien de ce mois ne m'est parvenu : zéro serait faux
    const cache = M.jourVu ? '' : "ta banque n'a encore rien montré " + deMois(M.cur),
      su = (k, v) => (cache && !v ? [k[0], '?', cache] : k);
    $('mkpis').innerHTML = [
      [
        'Entré ce mois-ci',
        eur0(s.salaire + s.aides + s.extra),
        (!s.salaire && tot.avance.length
          ? 'ta paye est arrivée en avance, le ' + fj(tot.avance[0].o.date)
          : 'salaire ' + eur0(s.salaire) + (tot.hors.length ? ', avec ta paye arrivée en avance le ' + fj(tot.hors[0].o.date) : '')) +
          (s.aides ? ' + aides ' + eur0(s.aides) : '') +
          (s.extra ? ' + en plus ' + eur0(s.extra) : '') +
          (s.prets ? ' ; prêt de ' + eur0(s.prets) + ' à part (à rendre)' : '')
      ],
      ['Dépensé (vie + charges)', eur0(s.dep), plural(s.nb, 'opération') + ', hors projets et dettes'],
      [
        'Projets et dettes',
        eur0(s.projets + s.dettes),
        (s.projets ? 'projets ' + eur0(s.projets) : '') + (s.dettes ? ' · rendu ' + eur0(s.dettes) : '')
      ],
      ['Venu de tes autres comptes', eur0(s.epargneIn), s.epargneIn ? autresComptes(s.ops).ditVenu : 'rien ce mois-ci']
    ]
      .map((k, i) => su(k, [s.salaire + s.aides + s.extra, s.dep, s.projets + s.dettes, s.epargneIn][i]))
      .map((k) => '<div class="kpi"><span>' + k[0] + '</span><div class="num">' + k[1] + '</div><small>' + esc(k[2]) + '</small></div>')
      .join('');
    // flux
    const debut = M.finMois[prevM(M.cur)];
    let f = '';
    if (debut != null)
      f += row('Ce que tu avais au 1er ' + MOISL[+M.cur.slice(5, 7) - 1], eur(debut), noteSoir(M, addDays(M.cur + '-01', -1), debut));
    // une paye arrivée avant le 1er est déjà dans la ligne du dessus
    f += row(
      '+ Salaire',
      '+' + eur(s.salaire),
      debut != null && !s.salaire && tot.avance.length
        ? 'ta paye est arrivée en avance, le ' + fj(tot.avance[0].o.date) + ' : elle est déjà dans la ligne du dessus'
        : tot.note
    );
    if (s.aides)
      f += row(
        '+ Aides reçues',
        '+' + eur(s.aides),
        [
          ...new Set(
            s.ops
              .filter((o) => o.k === 'revenu' && o.cat !== 'Revenus' && o.cat !== 'Salaire' && o.cat !== 'Revenus en plus')
              .map((o) => o.cat)
          )
        ].join(', ')
      );
    if (s.extra) f += row('+ Revenus en plus', '+' + eur(s.extra), 'gagné en plus du salaire');
    if (s.prets) f += row('+ Prêt reçu', '+' + eur(s.prets), 'à rendre : compté dans tes dettes, pas dans tes revenus');
    const AC = autresComptes(s.ops);
    if (s.epargneIn) f += row('+ Venu de tes autres comptes', '+' + eur(s.epargneIn), AC.ditVenu);
    const refunds = sum(
      s.ops.filter((o) => o.k === 'rembachat'),
      (o) => o.montant
    );
    GROUPES.forEach((g) => {
      const v = s.grp[g.nom] || 0;
      if (v)
        f += row(
          '− ' + g.nom,
          '−' + eur(v),
          g.nom === 'Projets et dettes' ? 'projets ' + eur(s.projets) + ', remboursements ' + eur(s.dettes) : '',
          'minus'
        );
    });
    if (s.epargneOut) f += row('− Parti vers tes autres comptes', '−' + eur(s.epargneOut), AC.ditParti);
    const calc = (debut || 0) + s.salaire + s.aides + s.extra + s.prets + s.epargneIn - s.dep - s.projets - s.dettes - s.epargneOut;
    f += row(
      "= Ce que tu as aujourd'hui",
      eur(M.solde),
      debut != null && Math.abs(calc - M.solde) > 1
        ? '⚠ ' +
            eur(Math.abs(M.solde - calc)) +
            " d'écart entre ce calcul (" +
            eur(calc) +
            ') et ton vrai solde : le solde de départ vient de ton relevé et une opération est sans doute comptée en double ou manquante. Je vérifie au prochain passage ; ton vrai solde est celui de la banque.'
        : noteBanque(M),
      'tot'
    );
    $('flow').innerHTML = f;
    $('flownote').textContent = refunds
      ? "Les remboursements d'achats (" + eur(refunds) + ') sont déduits des postes concernés.'
      : "Entrées et sorties depuis le 1er, dans l'ordre.";
    // charges fixes
    const byCat = {};
    M.fixes.forEach((r) => (byCat[r.cat] = byCat[r.cat] || []).push(r));
    const envF = (D.enveloppes || []).filter((e) => e.type === 'fixe');
    let fx = '';
    Object.keys(byCat).forEach((c) => {
      const L = byCat[c];
      const tot = sum(L, (r) => r.montant);
      const e = envF.find((x) => x.categorie === c);
      let inner = L.map((r) => {
        const st =
          r.statut === 'payé'
            ? pill('payé le ' + fj(r.paid.date))
            : r.statut === 'pas vu'
              ? pill('pas vu ce mois-ci', 'warn')
              : r.statut === 'imminent'
                ? pill('imminent', 'warn')
                : pill('attendu le ' + fj(r.expected), 'mut');
        return row(
          esc(r.libelle),
          eur(r.paid ? -r.paid.montant : r.montant),
          quandRec(r).replace(/^l/, 'L') +
            (r.mois.length ? ' · vu en ' + r.mois.map(fm).join(', ') : r.annonce ? ' · nouveau en ' + fml(r.annonce.debut) : '') +
            ' ' +
            st
        );
      }).join('');
      if (e && Math.abs(n(e.budget) - tot) > 1)
        inner +=
          '<div class="msg warn" style="margin-top:6px">Ton budget prévoit ' +
          eur(n(e.budget)) +
          ' pour « ' +
          esc(c) +
          ' », mais tes relevés montrent ' +
          plural(L.length, 'prélèvement') +
          ' pour ' +
          eur(tot) +
          " par mois. J'utilise le vrai montant dans tous les calculs.</div>";
      const payes = L.filter((r) => r.statut === 'payé').length;
      fx += det(esc(c) + '<span class="sub">' + payes + '/' + L.length + ' passé' + (payes > 1 ? 's' : '') + '</span>', eur(tot), inner);
    });
    envF
      .filter((e) => !byCat[e.categorie])
      .forEach((e) => {
        fx += row(
          esc(e.categorie),
          eur(n(e.budget)),
          e.debut && e.debut > M.cur ? 'commence en ' + fml(e.debut) : 'pas encore vu sur tes relevés'
        );
      });
    fx += row('Total des charges fixes par mois', eur(sum(M.fixes, (r) => r.montant)), 'payé ce mois-ci : ' + eur(fixesPayees), 'tot');
    $('fixes').innerHTML = fx;
    // enveloppes variables
    const envV = (D.enveloppes || [])
      .filter((e) => e.type === 'variable' && (!e.debut || e.debut <= M.cur))
      .sort((a, b) => n(a.ordre) - n(b.ordre));
    const jv = M.jourVu || M.day, // les jours que je connais
      prog = jv / dim(M.cur),
      jr = dim(M.cur) - M.day + 1; // aujourd'hui compte, comme partout ailleurs
    let ev = '';
    envV.forEach((e) => {
      const ops = s.ops.filter((o) => o.cat === e.categorie && (o.k === 'depense' || o.k === 'rembachat'));
      const d = -sum(ops, (o) => o.montant),
        b = n(e.budget),
        p = b ? d / b : 0;
      const proj = QUOTIDIEN.indexOf(e.categorie) >= 0 && jv >= 5 ? (d / jv) * dim(M.cur) : d;
      let st;
      if (d > b) st = '<span class="neg">dépassée de ' + eur(d - b) + '</span>';
      else if (QUOTIDIEN.indexOf(e.categorie) >= 0 && proj > b * 1.05)
        st = '<span class="warnc">à ce rythme : ' + eur0(proj) + ' fin ' + MOIS[+M.cur.slice(5, 7) - 1] + '</span>';
      else st = 'reste ' + eur(b - d) + (jr > 0 && QUOTIDIEN.indexOf(e.categorie) >= 0 ? ' (' + eur((b - d) / jr) + '/jour)' : '');
      const inner = ops.length
        ? ops
            .slice()
            .reverse()
            .map((o) => opLine(o, true))
            .join('')
        : '<p class="note">Aucune opération ce mois-ci.</p>';
      ev += det(
        esc(e.categorie) +
          '<span class="sub">' +
          st +
          '</span><div class="bar"><i style="width:' +
          Math.min(p, 1) * 100 +
          '%;background:' +
          colorPct(p) +
          '"></i><u style="left:' +
          prog * 100 +
          '%"></u></div>',
        eur0(d) + ' / ' + eur0(b),
        inner
      );
    });
    const hors = horsEnveloppe(M);
    hors.L.forEach((g) => {
      ev += det(
        esc(g.c) + '<span class="sub"><span class="warnc">hors enveloppe</span></span>',
        eur(g.v),
        g.ops.map((o) => opLine(o, true)).join('')
      );
    });
    if (hors.L.length > 1) ev += row('Total hors enveloppe', eur(hors.tot), 'en plus de tes enveloppes', 'tot');
    $('env').innerHTML = ev;
    // donut par catégorie
    const parts = Object.keys(s.cat)
      .filter((c) => s.cat[c] > 0)
      .map((c) => ({c, v: s.cat[c]}))
      .sort((a, b) => b.v - a.v);
    const top = parts.slice(0, 7);
    const rest = parts.slice(7);
    if (rest.length) top.push({c: 'Autres postes', v: sum(rest, (p) => p.v), list: rest.map((p) => p.c)});
    top.forEach((p, i) => {
      p.color = p.list ? 'var(--c0)' : COLORS[i % COLORS.length]; // « Autres postes » est un reste : un gris, pas une couleur de plus
      p.name = p.c;
    });
    const showCat = (i) => {
      const p = top[i];
      const cats = p.list || [p.c];
      const L = s.ops.filter((o) => cats.indexOf(o.cat) >= 0 && o.montant < 0);
      $('donutdet').innerHTML =
        '<h3>' +
        esc(p.c) +
        ' : ' +
        eur(p.v) +
        ' (' +
        pct(p.v / sum(top, (x) => x.v)) +
        ')</h3>' +
        L.slice()
          .reverse()
          .map((o) => opLine(o, true))
          .join('');
    };
    donut($('donut'), top, showCat, s.projets > 0.004 ? 'vie et projets' : 'dépensés');
    $('donutdet').innerHTML =
      '<div class="legend">' +
      top.map((p, i) => '<span><i style="background:' + p.color + '"></i>' + esc(p.c) + ' ' + eur0(p.v) + '</span>').join('') +
      '</div>' +
      (s.projets > 0.004
        ? '<p class="note">' +
          eur0(s.dep) +
          ' pour vivre et ' +
          eur0(s.projets) +
          ' de projets payés à part.' +
          (s.dettes > 0.004 ? ' Les ' + eur0(s.dettes) + ' de dettes rendues ne sont pas dans ce cercle.' : '') +
          '</p>'
        : '');
  }

  /* ---------- Opérations ---------- */
  // celles qui attendent ta réponse, comptées partout pareil : celle dont tu m'as déjà dit ne plus te souvenir n'en est plus une
  function sansReponse(M) {
    const R = window.BUDGET_PLUS_API && window.BUDGET_PLUS_API.REG,
      oubliees = (R && R.get('tri', {}).oublies) || {};
    return M.ops.filter(
      (o) => o.src === 't' && !oubliees[o.id] && (o.a_confirmer || ((o.cat === 'À identifier' || o.cat === 'Autre') && !o.precision))
    );
  }
  function renderOps(M) {
    const v = sansReponse(M);
    $('verifcard').hidden = !v.length;
    $('verif').innerHTML = v
      .map(
        (o) =>
          '<div class="op"><span>' +
          esc(o.libelle) +
          '<span class="sub">' +
          fjj(o.date) +
          ' · ' +
          esc(o.question || (o.reconnue ? "Ta banque a donné ton solde, pas encore ce que c'était." : "Je ne sais pas ce que c'est.")) +
          '</span>' +
          catBtn(o, 'Répondre') +
          '</span><span class="r">' +
          eur(o.montant) +
          '</span></div>'
      )
      .join('');
    const months = M.months.slice().reverse();
    $('opmois').innerHTML =
      '<option value="all">Tous les mois</option>' +
      months.map((m) => '<option value="' + m + '"' + (m === M.cur ? ' selected' : '') + '>' + fml(m) + '</option>').join('');
    const cats = Array.from(new Set(M.ops.map((o) => o.cat))).sort((a, b) => a.localeCompare(b, 'fr'));
    $('opcat').innerHTML = '<option value="">Tous les postes</option>' + cats.map((c) => '<option>' + esc(c) + '</option>').join('');
    const draw = () => {
      const m = $('opmois').value,
        c = $('opcat').value,
        q = plat($('opq').value.trim());
      let L = M.ops.filter(
        (o) =>
          (m === 'all' || o.mois === m) &&
          (!c || o.cat === c) &&
          (!q || plat(clair(o) + ' ' + o.libelle + ' ' + o.cat + ' ' + (o.note || '')).indexOf(q) >= 0)
      );
      L = L.slice().reverse();
      const out = -sum(
          L.filter((o) => o.montant < 0 && !isInterne(o.cat)),
          (o) => o.montant
        ),
        inn = sum(
          L.filter((o) => o.montant > 0 && !isInterne(o.cat)),
          (o) => o.montant
        );
      const S = decoupe(L);
      $('opsum').innerHTML =
        esc(
          [
            plural(L.length, 'opération'),
            out > 0.004 && 'sorti du compte ' + eur(out),
            inn > 0.004 && 'entré ' + eur(inn),
            L.length > 300 && '300 premières affichées'
          ]
            .filter(Boolean)
            .join(' · ')
        ) +
        (S.projets + S.dettes > 0.004 ? '<br>' + esc(S.dit + '.') : '') +
        // « pour vivre » est ce qui est sorti ; un achat remboursé ne t'a rien coûté, et c'est le net que les autres écrans disent
        (S.rendus > 0.004 && S.vie > 0.004 && !c && !q
          ? '<br>' + esc('Remboursements déduits (' + eur(S.rendus) + '), tu as dépensé ' + eur(r2(S.vie - S.rendus)) + ' pour vivre.')
          : '');
      let h = '',
        curD = '';
      L.slice(0, 300).forEach((o) => {
        if (o.date !== curD) {
          curD = o.date;
          const tot = sum(
            L.filter((x) => x.date === curD && !isInterne(x.cat)),
            (x) => x.montant
          );
          h +=
            '<div class="day"><span>' +
            JOURSL[wd(curD)] +
            ' ' +
            fj(curD) +
            ' ' +
            curD.slice(0, 4) +
            '</span><span>' +
            (tot > 0.004 ? '+' : '') +
            eur(tot) +
            '</span></div>';
        }
        const nom = clair(o),
          inner =
            '<p class="note" style="margin:0 0 6px">' +
            esc(o.note || 'Catégorie : ' + o.cat) +
            (nom !== o.libelle ? '<br>Sur ton relevé : ' + esc(o.libelle) : '') +
            '</p>' +
            catBtn(o, 'Changer la catégorie');
        h += det(
          esc(nom) + '<span class="sub">' + esc(o.cat) + '</span>',
          '<span class="' + (o.montant > 0 ? 'pos' : '') + '">' + (o.montant > 0 ? '+' : '') + eur(o.montant) + '</span>',
          inner
        );
      });
      $('ops').innerHTML = h || '<p class="note">Aucune opération.</p>';
    };
    $('opmois').onchange = draw;
    $('opcat').onchange = draw;
    $('opq').oninput = draw;
    draw();
  }

  /* ---------- À venir ---------- */
  function renderAvenir(M) {
    const P = M.proj;
    $('projnote').innerHTML =
      "Départ : ce qu'il te restera à " +
      M.payNom +
      ' si tu tiens tes enveloppes (' +
      eur(P.base) +
      (P.cachees ? ', en comptant ' + eur0(P.cachees) + " de paye que ta banque ne m'a pas encore montrée" : '') +
      '). Chaque mois : + salaire prévu (' +
      eur0(P.rows[0].salaire) +
      ' en ' +
      fml(P.rows[0].m) +
      '), − charges fixes, − échéances et dettes, − vie courante. <b>Sans</b> aide, ni argent venu de tes autres comptes. Deux hypothèses de vie courante : tes enveloppes (' +
      eur0(P.budVar) +
      '/mois) ou ce que tu dépenses vraiment ces derniers mois (' +
      eur0(P.reel) +
      '/mois).';
    const labels = ['paye'].concat(P.rows.map((r) => fm(r.m)));
    lineChart(
      $('projchart'),
      labels,
      [
        {name: 'Si tu tiens tes enveloppes', color: 'var(--g)', v: [P.base].concat(P.rows.map((r) => r.finA)), area: true},
        {
          name: 'Si tu dépenses comme ces derniers mois',
          color: 'var(--c8)',
          v: [M.fdm.scen[1].soldePaye].concat(P.rows.map((r) => r.finB)),
          dash: true
        }
      ],
      {titles: ['À ' + M.payNom].concat(P.rows.map((r) => 'Fin ' + fml(r.m))), zero: true, label: 'projection'}
    );
    $('projleg').innerHTML =
      '<span><i class="ln" style="background:var(--g)"></i>Si tu tiens tes enveloppes</span><span><i class="ln" style="background:var(--c8)"></i>Si tu dépenses comme ces derniers mois</span>';
    $('projtab').innerHTML = P.rows
      .map((r, i) => {
        const inner =
          row('Début du mois', eur(r.debutA)) +
          row('+ Salaire', '+' + eur(r.salaire)) +
          r.obl.map((o) => row('− ' + esc(o.label), '−' + eur(o.montant), fj(o.date) + ' · ' + esc(o.note), 'minus')).join('') +
          row(
            '− Vie courante (enveloppes)',
            '−' + eur(r.varA),
            (r.part < 1 ? 'du ' + fjj(M.payDate) + ' à la fin du mois : ' : '') +
              'courses, essence, tabac, ' +
              (PERSO.enfant ? esc(PERSO.enfant) + ', ' : '') +
              'santé, sorties…',
            'minus'
          ) +
          row('= Fin du mois', eur(r.finA), 'au rythme réel : ' + eur(r.finB), 'tot');
        const c = r.finA < 0 ? 'neg' : r.finA < 50 ? 'warnc' : '';
        return det(
          '<b>' +
            fml(r.m) +
            '</b><span class="sub">fixes ' +
            eur0(r.fixe) +
            (r.ech ? ' · échéances ' + eur0(r.ech) : '') +
            (r.det ? ' · dettes ' + eur0(r.det) : '') +
            '</span>',
          '<span class="' + c + '">' + eur0(r.finA) + '</span>',
          inner,
          i === 0
        );
      })
      .join('');
    const neg = P.rows.find((r) => r.finA < 0),
      trou = neg && creux(M.traj.months, M.traj.A, null, nextM(M.cur), partIci(M));
    if (neg)
      $('projtab').innerHTML +=
        '<div class="msg bad" style="margin-top:10px">Même en tenant tes enveloppes, ton compte passe sous zéro fin ' +
        fml(neg.m) +
        ' (' +
        eur(neg.finA) +
        ').' +
        (trou
          ? ' Il manque ' +
            eur0(trou.plus) +
            ' par mois pour ne plus jamais y passer : en plus de tes revenus, ou en moins dans ta vie courante.' +
            (window.NEO && window.NEO.creux
              ? '<div class="d-boutons"><button type="button" class="d-bt" data-act="creux">Voir le creux et comment le passer</button></div>'
              : ' Le plan chiffré est dans « Mes objectifs ».')
          : '') +
        '</div>';
    // dettes
    const Dt = M.dettes;
    let d = gauge(
      Dt.rendu / (Dt.rendu + Dt.reste || 1),
      null,
      'var(--g)',
      pct(Dt.rendu / (Dt.rendu + Dt.reste || 1)),
      'déjà rendu',
      eur0(Dt.rendu) + ' sur ' + eur0(Dt.rendu + Dt.reste)
    );
    d = '<div class="gauges">' + d + '</div>';
    d += Dt.list
      .map((c) => {
        const p = c.total ? c.rendu / c.total : 0;
        const nx = c.prochaines[0];
        return det(
          esc(c.nom) +
            '<span class="sub">' +
            (c.reste ? 'prochain : ' + eur(n(nx.montant)) + ' ' + quandDu(M, nx) : 'soldé') +
            '</span><div class="bar"><i style="width:' +
            p * 100 +
            '%;background:var(--g)"></i></div>',
          c.reste ? 'reste ' + eur0(c.reste) : pill('soldé'),
          (c.faits || []).map((o) => row('Rendu : ' + esc(o.libelle), eur(-o.montant), fj(o.date))).join('') +
            c.prochaines
              .map((e) =>
                row(
                  esc(e.objet),
                  eur(n(e.montant)),
                  // à près d'un an d'ici, « le 5 mars » ne dit plus lequel : l'année s'ajoute
                  prevueLe(e) > M.today
                    ? fjj(e.date) + (e.date > addDays(M.today, 330) ? ' ' + String(e.date).slice(0, 4) : '')
                    : quandDu(M, e)
                )
              )
              .join('')
        );
      })
      .join('');
    $('dettes').innerHTML = d;
    // prochains paiements
    const nx = obligations(M, M.today, addDays(M.today, 60));
    $('next').innerHTML =
      nx.map((o) => row(esc(o.label), eur(o.montant), fjj(o.date) + ' · ' + esc(o.note))).join('') || '<p class="note">Rien.</p>';
    // échéancier
    const E = (M.D.echeances || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const byM = {};
    E.forEach((e) => (byM[String(e.date).slice(0, 7)] = byM[String(e.date).slice(0, 7)] || []).push(e));
    $('echeancier').innerHTML = Object.keys(byM)
      .map((m) =>
        det(
          fml(m),
          eur(sum(byM[m], (e) => n(e.montant))),
          byM[m]
            .map((e) =>
              row(
                esc(e.objet),
                eur(n(e.montant)),
                fj(e.date) +
                  ' · ' +
                  esc(e.beneficiaire || '') +
                  ' · ' +
                  (e.statut === 'payé' && e.paye_le
                    ? 'payé le ' + fj(e.paye_le)
                    : encoreDue(M, e) && !fermee(e)
                      ? 'pas encore passé'
                      : esc(e.statut || ''))
              )
            )
            .join('')
        )
      )
      .join('');
  }

  /* ---------- Analyse ---------- */
  function periodes(M) {
    const ms = M.months.filter((m) => m < M.cur);
    const firstSal = (M.ops.find((o) => (o.cat === 'Revenus' || o.cat === 'Salaire') && o.montant > 300) || {}).mois;
    const P = [];
    if (firstSal) P.push({id: 'app', nom: 'Depuis ton apprentissage (' + fm(firstSal) + ' →)', ms: ms.filter((m) => m >= firstSal)});
    P.push({id: '3', nom: '3 derniers mois', ms: ms.slice(-3)});
    P.push({id: '12', nom: '12 derniers mois', ms: ms.slice(-12)});
    // où tu vis maintenant : lu dans tes passages en magasin (neo/base.js), jamais écrit à la main
    const sj = window.NEO && window.NEO.sejours ? window.NEO.sejours(M) : [],
      la = sj.length > 1 && sj[sj.length - 1],
      rm = la && la.ici ? la.a.slice(0, 7) : null;
    if (rm && rm > ms[0]) P.push({id: 'gpe', nom: 'Depuis ton retour ' + la.nom + ' (' + fm(rm) + ' →)', ms: ms.filter((m) => m >= rm)});
    if (rm && ms[0] < rm)
      P.push({id: 'avant', nom: 'Avant ton retour (' + fm(ms[0]) + ' – ' + fm(prevM(rm)) + ')', ms: ms.filter((m) => m < rm)});
    P.push({id: 'all', nom: "Tout l'historique (" + ms.length + ' mois)', ms});
    return P.filter((p) => p.ms.length);
  }
  function renderAnalyse(M) {
    const P = periodes(M);
    $('per').innerHTML = P.map(
      (p, i) => '<option value="' + i + '"' + (p.id === '12' ? ' selected' : '') + '>' + esc(p.nom) + '</option>'
    ).join('');
    const draw = () => {
      const p = P[+$('per').value] || P[0];
      const ms = p.ms.concat([M.cur]);
      const mode = $('permode').value;
      const avg = (f) => sum(p.ms, (m) => f(M.stat[m])) / p.ms.length,
        payes = payesPour(M, p.ms);
      $('pernote').innerHTML =
        'Sur ' +
        plural(p.ms.length, 'mois complet') +
        ' : tu dépenses en moyenne <b>' +
        eur0(avg((s) => s.dep)) +
        '</b> par mois (hors projets et dettes), pour <b>' +
        eur0(payes.tot / p.ms.length) +
        '</b> de salaire et <b>' +
        eur0(avg((s) => s.aides)) +
        "</b> d'aides. " +
        (payes.dit ? payes.dit + ' ' : '') +
        'Le mois en cours est la dernière barre (' +
        (M.jourVu ? 'incomplet' : "ta banque n'en a encore rien montré") +
        '). Touche un mois pour le détail.';
      const rows = ms.map((m) => {
        const s = M.stat[m];
        return mode === 'groupes'
          ? {
              label: fm(m),
              title: fml(m) + (m === M.cur ? ' (en cours)' : ''),
              parts: GROUPES.map((g) => ({name: g.nom, v: r2(s.grp[g.nom] || 0), color: g.color})),
              lines: [{name: 'Salaire + aides', v: r2(s.salaire + s.aides), color: 'var(--ink)'}]
            }
          : {
              label: fm(m),
              title: fml(m),
              parts: [
                {name: 'Dépenses', v: r2(s.dep), color: 'var(--c1)'},
                {name: 'Projets et dettes', v: r2(s.projets + s.dettes), color: 'var(--c7)'}
              ],
              lines: [
                {name: 'Salaire', v: r2(s.salaire), color: 'var(--g)'},
                {name: 'Aides', v: r2(s.aides), color: 'var(--c6)'},
                {name: 'Tes autres comptes', v: r2(s.epargneIn), color: 'var(--c8)', dash: true}
              ]
            };
      });
      $('histleg').innerHTML =
        mode === 'groupes'
          ? GROUPES.map((g) => '<span><i style="background:' + g.color + '"></i>' + g.nom + '</span>').join('') +
            '<span><i class="ln" style="background:var(--ink)"></i>Salaire + aides</span>'
          : '<span><i style="background:var(--c1)"></i>Dépenses</span><span><i style="background:var(--c7)"></i>Projets et dettes</span><span><i class="ln" style="background:var(--g)"></i>Salaire</span><span><i class="ln" style="background:var(--c6)"></i>Aides</span><span><i class="ln" style="background:var(--c8)"></i>Tes autres comptes</span>';
      const pickMonth = (i) => {
        const m = ms[i],
          s = M.stat[m];
        const cats = Object.keys(s.cat)
          .filter((c) => s.cat[c] > 0)
          .sort((a, b) => s.cat[b] - s.cat[a]);
        const mx = s.cat[cats[0]] || 1;
        $('histdet').innerHTML =
          '<h3>' +
          fml(m) +
          ' : ' +
          eur(s.dep + s.projets) +
          ' dépensés' +
          (M.finMois[m] != null ? ', fini à ' + eur(M.finMois[m]) : '') +
          '</h3>' +
          cats
            .map((c) =>
              det(
                esc(c) + '<div class="bar"><i style="width:' + (s.cat[c] / mx) * 100 + '%;background:' + groupOf(c).color + '"></i></div>',
                eur(s.cat[c]),
                s.ops
                  .filter((o) => o.cat === c)
                  .map((o) => opLine(o, true))
                  .join('')
              )
            )
            .join('');
      };
      $('histdet').innerHTML = '';
      stackChart($('histchart'), rows, {onPick: pickMonth, label: 'dépenses mensuelles'});
      renderHabitudes(M, p);
    };
    $('per').onchange = draw;
    $('permode').onchange = draw;
    draw();
    renderProfil(M);
    // solde
    const ms = M.months.filter((m) => M.finMois[m] != null);
    lineChart($('soldechart'), ms.map(fm), [{name: 'Solde fin de mois', color: 'var(--c1)', v: ms.map((m) => M.finMois[m]), area: true}], {
      titles: ms.map(fml),
      zero: true,
      label: 'solde'
    });
  }
  function renderHabitudes(M, p) {
    const ms = p.ms;
    const k = ms.length;
    const prevMs = M.months.filter((m) => m < ms[0]).slice(-k);
    const cats = {};
    ms.forEach((m) =>
      Object.keys(M.stat[m].cat).forEach((c) => {
        cats[c] = cats[c] || {c, vals: [], tot: 0, nb: 0};
      })
    );
    Object.values(cats).forEach((o) => {
      o.vals = ms.map((m) => Math.max(M.stat[m].cat[o.c] || 0, 0));
      o.tot = sum(ms, (m) => M.stat[m].cat[o.c] || 0);
      o.avg = o.tot / k;
      o.nb = sum(ms, (m) => M.stat[m].ops.filter((x) => x.cat === o.c && x.montant < 0).length);
      o.prev = prevMs.length
        ? Math.max(
            sum(prevMs, (m) => M.stat[m].cat[o.c] || 0),
            0
          ) / prevMs.length
        : null;
      o.cur = Math.max(M.stat[M.cur].cat[o.c] || 0, 0);
    });
    const L = Object.values(cats)
      .filter((o) => o.avg >= 1)
      .sort((a, b) => b.avg - a.avg);
    const totAvg = sum(L, (o) => o.avg);
    $('habnote').innerHTML =
      esc(p.nom) +
      ' : moyenne par mois de chaque poste, son évolution par rapport aux ' +
      plural(prevMs.length, 'mois') +
      " d'avant (en euros quand il partait de presque rien), et où tu en es ce mois-ci. Touche une ligne pour voir où part l'argent. Change la période en haut pour comparer ta vie d'avant et celle d'aujourd'hui.";
    let h =
      '<table class="tbl"><thead><tr><th>Poste</th><th>Par mois</th><th class="hm">Part</th><th>Évolution</th><th>Courbe</th><th>Ce mois</th></tr></thead><tbody>';
    L.forEach((o, i) => {
      const ev = o.prev ? (o.avg - o.prev) / o.prev : null;
      const evs =
        ev == null
          ? '<span class="mini">nouveau</span>'
          : '<span class="' +
            (ev > 0.15 ? 'neg' : ev < -0.15 ? 'pos' : '') +
            '">' +
            // parti de presque rien, un pourcentage ne dit rien (« +900 % » pour quelques euros) : l'écart par mois, en euros
            (Math.abs(ev) > 2 || o.prev < 5
              ? (Math.round(o.avg - o.prev) > 0 ? '+' : '') + eur0(o.avg - o.prev)
              : (Math.round(ev * 100) > 0 ? '+' : '') + pct(ev)) +
            '</span>';
      h +=
        '<tr class="click" data-i="' +
        i +
        '"><td><button type="button" class="lnk hab-b" aria-expanded="false">' +
        esc(o.c) +
        '</button><span class="sub">' +
        dec(o.nb / k) +
        ' fois/mois</span></td><td>' +
        eur0(o.avg) +
        '</td><td class="hm">' +
        pct(o.avg / totAvg) +
        '</td><td>' +
        evs +
        '</td><td>' +
        spark(o.vals, groupOf(o.c).color) +
        '</td><td class="' +
        (o.cur > o.avg * 1.1 ? 'warnc' : '') +
        '">' +
        eur0(o.cur) +
        '</td></tr><tr hidden data-d="' +
        i +
        '"><td colspan="6"></td></tr>';
    });
    h += '</tbody></table>';
    $('hab').innerHTML = h;
    $('hab')
      .querySelectorAll('tr.click')
      .forEach((tr) =>
        tr.addEventListener('click', () => {
          const i = +tr.getAttribute('data-i'),
            o = L[i],
            dr = $('hab').querySelector('tr[data-d="' + i + '"]');
          tr.querySelector('.hab-b').setAttribute('aria-expanded', String(dr.hidden));
          if (!dr.hidden) {
            dr.hidden = true;
            tr.classList.remove('sel');
            return;
          }
          const top = parEnseigne(M.ops.filter((x) => x.cat === o.c && ms.indexOf(x.mois) >= 0)).slice(0, 8);
          dr.firstChild.innerHTML =
            '<div style="padding:4px 0 10px"><b>Où :</b>' +
            top
              .map((m) =>
                row(
                  esc(m.nom),
                  eur(m.v),
                  [plural(m.n, 'fois'), eur(m.v / m.n) + ' en moyenne', ditRendu(m, eur)].filter(Boolean).join(' · ')
                )
              )
              .join('') +
            '<p class="mini">Plus gros mois : ' +
            fml(ms[o.vals.indexOf(Math.max(...o.vals))]) +
            ' (' +
            eur0(Math.max(...o.vals)) +
            ').</p></div>';
          dr.hidden = false;
          tr.classList.add('sel');
        })
      );
  }
  /* audit au centime : solde calculé (fin du dernier mois de l'historique + chaque opération depuis) contre le dernier solde de la banque */
  function auditSolde(D, M, hm) {
    const H = (D.historique || [])
      .filter((h) => h.solde_fin != null && /^\d{4}-\d{2}$/.test(String(h.mois)))
      .sort((a, b) => String(a.mois).localeCompare(String(b.mois)));
    const h = H[H.length - 1],
      so = M.soldes || [],
      s = so[so.length - 1];
    if (!h || !s) return null;
    const T = (D.transactions || []).filter((t) => !hm.has(String(t.date_banque || t.date).slice(0, 7)));
    const bank = T.filter((t) => t.source !== 'page' && !t.provisoire),
      prov = T.filter((t) => t.source === 'page' || t.provisoire);
    const c = (x) => Math.round(n(x) * 100);
    const calcC = c(h.solde_fin) + bank.reduce((a, t) => a + c(t.montant), 0);
    const banqueC = c(s.solde_banque != null ? s.solde_banque : s.solde),
      ecartC = banqueC - calcC;
    const sd = String(s.date || '').slice(0, 10),
      db = (t) => String(t.date_banque || t.date).slice(0, 10);
    let attente = [],
      explique = ecartC === 0;
    if (!explique) {
      // la banque n'a pas encore passé : toutes les opérations datées après son solde, plus une combinaison de celles des 4 jours d'avant
      // (un férié en semaine ne compte pas)
      const apres = bank.filter((t) => db(t) > sd),
        proches = bank
          .filter((t) => db(t) <= sd && passage(t).fin >= sd && (enDirect(s) ? t.chezBanque !== 'passé' : db(t) >= delaiCarte(sd, -4)))
          .sort((a, b) => db(b).localeCompare(db(a))),
        // ce qu'aucun jour ouvré n'a encore pu débiter, ou ce que ta banque dit elle-même en attente, est en route à coup sûr : je n'essaie
        // que les autres
        surs = proches.filter((t) => (deLaNuit(s) ? passage(t).des >= sd : enDirect(s) && t.chezBanque === 'attente')),
        autour = proches.filter((t) => !surs.includes(t)).slice(0, 14),
        total = (L) => L.reduce((a, t) => a + c(t.montant), 0),
        manque = -ecartC - total(apres),
        cible = manque - total(surs);
      // le compte d'attente a relu chaque matin : il sait quels paiements manquent encore à ta banque
      const su =
        D.lues && bank.filter((t) => D.lues.attente.includes(t.id) && !apres.includes(t)).sort((a, b) => db(b).localeCompare(db(a)));
      if (su && manque === total(su)) {
        explique = true;
        attente = apres.concat(su);
      } else if (enDirect(s) && manque === total(proches)) {
        explique = true;
        attente = apres.concat(proches); // tout ce que ta banque, lue en direct, ne montre pas encore comme passé
      }
      // sinon, la plus petite combinaison qui tombe juste. À plus de huit, il y en aurait toujours une par hasard : je demande au compte d'attente
      let best = -1,
        bestK = 99;
      const seul = !explique && (D.lues || enDirect(s) || autour.length <= 8 || sd <= mdate(h.mois, 31));
      for (let mask = 0; seul && mask < 1 << autour.length; mask++) {
        let v = 0,
          k = 0;
        for (let i = 0; i < autour.length; i++)
          if (mask & (1 << i)) {
            v += c(autour[i].montant);
            k++;
          }
        if (v === cible && k < bestK) {
          best = mask;
          bestK = k;
        }
      }
      if (best >= 0) {
        explique = true;
        attente = apres.concat(proches.filter((t) => surs.includes(t) || best & (1 << autour.indexOf(t))));
      }
    }
    return {
      baseMois: h.mois,
      base: n(h.solde_fin),
      nb: bank.length,
      calcule: calcC / 100,
      banque: banqueC / 100,
      date: sd,
      source: s.source || '',
      ecart: ecartC / 100,
      explique,
      attente,
      provisoire: r2(sum(prov, (t) => -n(t.montant)))
    };
  }
  // le nom de l'enseigne, le même que partout dans la page ; à défaut, les premiers mots du relevé
  function merchant(l) {
    if (l === SANS || l === SANS_RECU) return 'Sans détail';
    const r = window.MARCHANDS ? window.MARCHANDS.lire(l) : null;
    if (r && r.marchand) return r.marchand;
    let s = String(l || '')
      .toUpperCase()
      .replace(/^(PRLV SEPA|VIR INST|VIR|CB|PAIEMENT|\d+ PAIEMENTS \d+)\s+/g, '')
      .replace(/SUMUP \*/g, '')
      .replace(/\s+—.*$/, '')
      .replace(/\s*\(.*\)\s*/g, ' ')
      .replace(/CARTE \d+/g, '')
      .replace(/\d[\d ,.]*\s*(USD|EUR|\$)?/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const w = s.split(' ').slice(0, 2).join(' ');
    return w ? w.charAt(0) + w.slice(1).toLowerCase() : 'Inconnu';
  }
  function renderProfil(M) {
    const ms12 = M.months.filter((m) => m < M.cur).slice(-12);
    const S = ms12.map((m) => M.stat[m]);
    const P12 = payesPour(M, ms12),
      sal = P12.tot,
      aid = sum(S, (s) => s.aides),
      plus = sum(S, (s) => s.extra),
      pret = sum(S, (s) => s.prets),
      ep = sum(S, (s) => s.epargneIn);
    const tot = sal + aid + plus + pret + ep || 1;
    $('srcnote').textContent =
      'Sur les 12 derniers mois complets, tout ce qui est entré sur ton compte courant.' + (P12.dit ? ' ' + P12.dit : '');
    const aideOps = M.ops.filter(
      (o) => o.k === 'revenu' && !/^(Revenus|Salaire|Revenus en plus)$/.test(o.cat) && ms12.indexOf(o.mois) >= 0
    );
    const bySrc = {};
    aideOps.forEach((o) => {
      bySrc[o.cat] = (bySrc[o.cat] || 0) + o.montant;
    });
    let h = [
      ['Salaire', sal, 'var(--g)'],
      ['Aides (' + Object.keys(bySrc).join(', ') + ')' + (M.aideFinie && aid ? ' : finies' : ''), aid, 'var(--c6)'],
      ['Revenus en plus', plus, 'var(--c7)'],
      ['Tes autres comptes', ep, 'var(--c8)', autresComptes([].concat(...S.map((s) => s.ops))).ditVenu],
      ['Prêt reçu, à rendre', pret, 'var(--c5)']
    ]
      .filter((x, i) => !i || x[1] > 0.004)
      .map((x) =>
        row(
          esc(x[0]) + '<div class="bar"><i style="width:' + (x[1] / tot) * 100 + '%;background:' + x[2] + '"></i></div>',
          eur0(x[1]),
          pct(x[1] / tot) + ' · ' + eur0(x[1] / 12) + ' par mois' + (x[3] ? ' · ' + x[3] : '')
        )
      )
      .join('');
    const ms3 = M.months.filter((m) => m < M.cur).slice(-3),
      recent = ms3.map((m) => M.stat[m]),
      P3 = payesPour(M, ms3);
    const sal3 = P3.tot / 3,
      dep3 = sum(recent, (s) => s.dep) / 3,
      aid3 = sum(recent, (s) => s.aides + s.epargneIn) / 3;
    h +=
      '<div class="msg ' +
      (dep3 > sal3 ? 'warn' : '') +
      '" style="margin-top:10px">Ces 3 derniers mois : ' +
      eur0(dep3) +
      ' de vie courante par mois, projets et dettes à part, pour ' +
      eur0(sal3) +
      ' de salaire. ' +
      (dep3 > sal3
        ? M.aideFinie
          ? "L'écart (" +
            eur0(dep3 - sal3) +
            '/mois) était payé par tes autres comptes et les dernières aides reçues (' +
            eur0(aid3) +
            '/mois). Ces aides sont finies depuis ton salaire' +
            (/vid/i.test(String(M.profil.epargne || '')) ? " et tes autres comptes sont vides, d'après toi" : '') +
            ' : ton salaire doit tout porter dès maintenant.'
          : "L'écart (" +
            eur0(dep3 - sal3) +
            '/mois) est couvert par des aides et tes autres comptes (' +
            eur0(aid3) +
            '/mois). En juin, une fois parti avec un loyer, ce coussin ne sera plus là.'
        : 'Ton salaire la couvre.') +
      (P3.dit ? ' ' + P3.dit : '') +
      '</div>';
    $('sources').innerHTML = h;
    // profil
    const all = M.ops.filter((o) => o.k === 'depense' && o.montant < 0 && ms12.indexOf(o.mois) >= 0);
    const petits = all.filter((o) => -o.montant < 15);
    // ce qu'un poste t'a vraiment coûté : ses remboursements déduits, comme partout ailleurs
    const netDe = (c) =>
      -sum(
        M.ops.filter((o) => o.cat === c && (o.k === 'depense' || o.k === 'rembachat') && ms12.indexOf(o.mois) >= 0),
        (o) => o.montant
      );
    const ff = all.filter((o) => o.cat === 'Restauration rapide');
    const tab = all.filter((o) => o.cat === 'Tabac');
    const red = M.months.filter((m) => m < M.cur && M.finMois[m] != null && M.finMois[m] < 0);
    const low = M.months.filter((m) => m < M.cur && M.finMois[m] != null && M.finMois[m] >= 0 && M.finMois[m] < 50);
    const js = joursSans(M, M.cur + '-01', M.today);
    $('profil').innerHTML = [
      row(
        'Petits achats (moins de 15 €)',
        eur0(-sum(petits, (o) => o.montant) / 12) + '/mois',
        Math.round(petits.length / 12) + ' par mois en moyenne : ' + pct(petits.length / Math.max(all.length, 1)) + ' de tes paiements'
      ),
      row(
        'Restauration rapide',
        eur0(netDe('Restauration rapide') / 12) + '/mois',
        dec(ff.length / 12) + ' fois par mois, ' + eur(-sum(ff, (o) => o.montant) / Math.max(ff.length, 1)) + ' en moyenne'
      ),
      row(
        'Tabac',
        eur0(netDe('Tabac') / 12) + '/mois',
        dec(tab.length / 12) + ' achats par mois · ' + eur0(netDe('Tabac')) + ' sur 12 mois'
      ),
      row('Mois finis dans le rouge', String(red.length), red.length ? red.map(fm).join(', ') : 'aucun'),
      row('Mois finis entre 0 et 50 €', String(low.length), 'sur ' + M.months.filter((m) => m < M.cur).length + ' mois'),
      js.sur
        ? row(
            'Jours sans dépense ce mois-ci',
            js.n + ' / ' + js.sur,
            M.vieux
              ? "comptés jusqu'au " + fj(M.vuLe) + ' : ' + M.muet
              : "rien n'est sorti de ton compte ces jours-là, ni achat ni prélèvement" +
                  (js.encours ? ". Aujourd'hui n'est pas fini, il n'est pas encore compté" : '')
          )
        : ''
    ].join('');
    // marchands
    const tm = parEnseigne(M.ops.filter((o) => o.k !== 'projet' && ms12.indexOf(o.mois) >= 0 && groupOf(o.cat).nom !== 'Charges fixes'))
      .sort((a, b) => b.n - a.n)
      .slice(0, 10);
    // une station vend de l'essence et du tabac : les deux se disent, le plus gros d'abord
    const quoi = (m) =>
      Object.keys(m.c)
        .filter((c) => m.c[c] >= m.v * 0.1)
        .sort((x, y) => m.c[y] - m.c[x])
        .slice(0, 3)
        .join(', ');
    $('topm').innerHTML =
      '<p class="note">Sur 12 mois, classés par nombre d\'achats. Tes prélèvements automatiques n\'y sont pas : ils passent sans toi.</p>' +
      tm
        .map((m) =>
          row(
            esc(m.nom),
            plural(m.n, 'fois'),
            [esc(quoi(m)), eur0(m.v) + ' au total', eur(m.v / m.n) + ' en moyenne', ditRendu(m, eur0)].filter(Boolean).join(' · ')
          )
        )
        .join('');
    // jours de semaine
    const ST = semaineType(M);
    const order = [1, 2, 3, 4, 5, 6, 0];
    stackChart(
      $('wdchart'),
      order.map((i) => ({
        label: JOURS[i],
        title: JOURSL[i],
        parts: [{name: 'En moyenne', v: ST.moy[i], color: i === 0 || i === 6 ? 'var(--c2)' : 'var(--c1)'}]
      })),
      {h: 180, label: 'jours de la semaine'}
    );
    $('wdnote').textContent =
      'Le ' +
      JOURSL[ST.haut] +
      ' est ton jour le plus cher : ' +
      eur(ST.moy[ST.haut]) +
      ' en moyenne sur les 12 derniers mois' +
      '. ' +
      (ST.net
        ? ''
        : 'De peu : les autres jours vont de ' +
          eur(ST.moy[ST.bas]) +
          ' (le ' +
          JOURSL[ST.bas] +
          ') à ' +
          eur(Math.max(...ST.moy.filter((v, i) => i !== ST.haut))) +
          '. ') +
      'Tes achats seulement : un prélèvement automatique tombe le jour choisi par la banque, pas le jour où tu dépenses.';
  }

  /* ---------- Conseiller : constats calculés ---------- */
  // le prix maximum de ton carburant, lu dans la fiche de veille vérifiée ; rien si elle n'est pas du mois en cours
  function prixCarburant(M) {
    const v = (M.D.veille || []).find((x) => x.carburant && x.carburant.prix),
      c = v && v.carburant;
    if (!c || String(c.du).slice(0, 7) !== M.cur) return '';
    const d = n(c.avant) ? Math.round((n(c.avant) / n(c.prix) - 1) * 100) : 0;
    return (
      'Le ' +
      esc(c.type) +
      ' est plafonné à ' +
      eur(c.prix) +
      ' le litre ce mois-ci' +
      (d
        ? ' (' + eur(c.avant) + " le mois d'avant) : à budget égal, tu roules " + Math.abs(d) + ' % de ' + (d > 0 ? 'plus' : 'moins')
        : '') +
      '. '
    );
  }
  function tips(M) {
    const T = [];
    const s = M.stat[M.cur];
    const pm = prevM(M.cur);

    const ms3 = [pm, prevM(pm), prevM(prevM(pm))];
    const cat3 = (c) => sum(ms3, (m) => (M.stat[m] ? Math.max(M.stat[m].cat[c] || 0, 0) : 0)) / 3;
    const F = M.fdm;
    const garde = (re) => re.test(JSON.stringify(M.profil.intouchables || '')); // ce que tu m'as demandé de ne pas toucher : je compte, je ne propose rien
    // 1. reste réel vs rythme
    const sc = F.hab;
    const pd = (dues(M, 'dette')[0] || {}).e;
    if (!M.aveugle)
      T.push({
        poids: Math.abs(sc.soldePaye) + 50,
        titre: "Ton vrai budget jusqu'à la paye : " + eur(F.parJour) + (dernierJour(M) ? '' : ' par jour'),
        texte:
          (sc.id === 'hab'
            ? 'Dans les moments qui ressemblent à celui-ci, tu dépenses ' + eur(sc.parJour) + ' par jour, tout compris. '
            : 'Tu dépenses en ce moment ' + eur(sc.parJour) + ' par jour. ') +
          (sc.parJour <= F.parJour
            ? 'Tu es en dessous : à ce rythme, il te restera environ ' +
              eur0(sc.soldePaye) +
              ' le ' +
              fj(M.payDate) +
              '.' +
              (pd
                ? ' Ce surplus peut servir à ta prochaine dette : ' +
                  eur(n(pd.montant)) +
                  (pd.beneficiaire ? ' à ' + esc(pd.beneficiaire) : '') +
                  ' le ' +
                  fj(String(pd.date).slice(0, 10)) +
                  '.'
                : '')
            : "C'est " +
              eur(sc.parJour - F.parJour) +
              ' de trop par jour : à ce rythme tu arrives à ' +
              eur0(sc.soldePaye) +
              ' le ' +
              fj(M.payDate) +
              '.')
      });
    // 2. tabac
    const tabOps = s.ops.filter((o) => o.cat === 'Tabac' && o.montant < 0);
    if (tabOps.length) {
      const t = -sum(tabOps, (o) => o.montant);
      // sur un an : tes 90 derniers jours connus ; deux jours de janvier ne disent rien d'une année
      const jv = M.jourVu || M.day,
        de = addDays(M.connuLe, -89),
        perMonth =
          (-sum(
            M.ops.filter((o) => o.cat === 'Tabac' && o.k === 'depense' && o.date >= de && o.date <= M.connuLe),
            (o) => o.montant
          ) /
            90) *
          30.4375;
      const un = median(tabOps.map((o) => -o.montant)), // le prix d'un paquet : un achat deux fois plus cher en compte deux
        nb = sum(tabOps, (o) => Math.max(1, Math.round(-o.montant / un)));
      const prix = t / nb;
      T.push({
        poids: perMonth * 0.3,
        titre: 'Tabac : ' + plural(nb, 'paquet') + ' depuis le 1er',
        texte:
          'Soit ' +
          eur(t) +
          ' (' +
          (jv >= 5 ? 'un paquet tous les ' + (Math.round((jv / nb) * 10) / 10).toString().replace('.', ',') + ' jours, ' : '') +
          eur(prix) +
          (nb > 1 ? ' en moyenne' : ' le paquet') +
          '). Au rythme de tes 90 derniers jours : ' +
          eur0(perMonth * 12) +
          ' par an.' +
          (garde(/tabac/i)
            ? " Tu m'as dit que tu y tiens : je le compte, je ne te propose pas d'y toucher."
            : ' Un paquet de moins par semaine = environ ' + eur0((prix * 52) / 12) + ' par mois.')
      });
    }
    // 3. restauration rapide
    const ffC = cat3('Restauration rapide');
    const ffNow = Math.max(s.cat['Restauration rapide'] || 0, 0);
    // la moyenne des trois derniers mois, arrêtée au même jour qu'aujourd'hui
    const ffAu =
      sum(ms3, (m) =>
        Math.max(
          -sum(
            ((M.stat[m] || {}).ops || []).filter((o) => o.cat === 'Restauration rapide' && dayOf(o.date) <= (M.jourVu || M.day)),
            (o) => o.montant
          ),
          0
        )
      ) / 3;
    if (ffC > 20)
      T.push({
        poids: ffC * 0.6,
        titre: 'Fast-food : ' + eur0(ffC) + ' par mois en moyenne ces 3 derniers mois',
        texte:
          (M.jourVu
            ? 'Ce mois-ci tu en es à ' +
              eur0(ffNow) +
              '. ' +
              (ffNow < ffAu * 0.8
                ? "Plus bas que d'habitude au même jour (" + eur0(ffAu) + ').'
                : ffNow > ffAu * 1.2
                  ? "Plus haut que d'habitude au même jour (" + eur0(ffAu) + ').'
                  : "Au même niveau que d'habitude au même jour (" + eur0(ffAu) + ').') +
              ' '
            : '') +
          'Revenir à ' +
          eur0(30) +
          ' par mois libère ' +
          eur0(Math.max(ffC - 30, 0)) +
          ' chaque mois.'
      });
    // 4. ce que tes autres comptes et les aides payaient
    const dep3 = sum(ms3, (m) => (M.stat[m] ? M.stat[m].dep : 0)) / 3,
      P3 = payesPour(M, ms3),
      sal3 = P3.tot / 3,
      au3 = sum(ms3, (m) => (M.stat[m] ? M.stat[m].aides + M.stat[m].extra : 0)) / 3,
      trou3 = dep3 - sal3 - au3,
      vide = /vid/i.test(String(M.profil.epargne || '')),
      ep3 = sum(ms3, (m) => (M.stat[m] ? M.stat[m].epargneIn : 0)),
      // le reste de ce qui est sorti, et ce qu'on t'a prêté : sans eux, cet argent aurait l'air d'être resté ici
      autres3 = sum(ms3, (m) => (M.stat[m] ? M.stat[m].projets + M.stat[m].dettes : 0)) / 3,
      pret3 = sum(ms3, (m) => (M.stat[m] ? M.stat[m].prets : 0));
    if (ep3 > 50)
      T.push({
        poids: ep3 / 3,
        titre: eur0(ep3) + ' venus de tes autres comptes en 3 mois' + (vide ? ' : ils sont vides maintenant' : ''),
        texte:
          'En moyenne par mois, ' +
          deMois(ms3[2]) +
          ' à ' +
          MOISL[+ms3[0].slice(5) - 1] +
          ' : ' +
          eur0(dep3) +
          ' dépensés, pour ' +
          eur0(sal3) +
          ' de salaire' +
          (au3 > 0.5 ? ' et ' + eur0(au3) + ' d’aides et autres rentrées' : '') +
          '. ' +
          (P3.dit ? P3.dit + ' ' : '') +
          (trou3 > 0.5 ? 'Il manquait ' + eur0(trou3) + ' par mois' : 'Tes rentrées suffisaient') +
          (autres3 > 0.5
            ? (trou3 > 0.5 ? ', et il fallait encore ' : ' à ta vie courante, mais il fallait encore ') +
              eur0(autres3) +
              ' par mois pour tes projets et tes remboursements. Tu as viré '
            : trou3 > 0.5
              ? '. Tu as viré '
              : ' ; tu as quand même viré ') +
          eur0(ep3 / 3) +
          ' par mois depuis tes autres comptes' +
          (autres3 <= 0.5 && trou3 > 0.5 && ep3 / 3 > trou3 + 1
            ? ' : de quoi boucher ce trou, et ' + eur0(ep3 / 3 - trou3) + ' par mois sont restés sur ton compte'
            : '') +
          (pret3 > 0.5 ? ", et on t'a prêté " + eur0(pret3) : '') +
          '. ' +
          (vide ? "Ce filet n'existe plus" + (M.aideFinie ? ', et aucune aide ne complète ton salaire. ' : '. ') : '') +
          "Ta vie courante tenable jusqu'en " +
          MOISL[+M.plan.rows[M.plan.rows.length - 1].m.slice(5, 7) - 1] +
          ' : ' +
          eur0(M.plan.base.v) +
          ' par mois (détail dans Mes objectifs).'
      });
    // 5. charges fixes / salaire
    const fixe = sum(M.fixes, (r) => r.montant),
      aVenir = chargesFutures(M),
      levier = window.PISTES ? window.PISTES.trouver(M, 'free-caraibe') : null;
    T.push({
      poids: fixe * 0.2,
      titre: 'Tes charges fixes : ' + eur0(fixe) + ' par mois (' + pct(fixe / (M.salaireMois(M.payMois) || 1)) + ' de ton salaire)',
      texte:
        'Détail : ' +
        M.fixes.map((r) => avecPrix(r.libelle, r.montant)).join(', ') +
        '.' +
        (aVenir.length
          ? ' Déjà prévu en plus : ' +
            aVenir.map((x) => esc(x.nom) + ' ' + juste(x.montant) + ' dès ' + fml(x.mois)).join(', ') +
            '. Tes charges fixes feront alors ' +
            eur0(fixe + sum(aVenir, (x) => x.montant)) +
            ' par mois.'
          : '') +
        (levier && levier.mois > 0 ? ' Le plus gros levier : ton forfait, ' + eur0(levier.mois) + ' de moins par mois (écran Gagner).' : '')
    });
    // 6. Claude
    const cl = M.rec.find((r) => /claude/i.test(r.cat));
    if (cl)
      T.push({
        poids: 30,
        titre: 'Claude Max : ' + eur(cl.montant) + (cl.paid ? ' ce mois-ci' : ' par mois') + ' (100 $)',
        texte:
          'Le montant suit le dollar : ' +
          M.ops
            .filter((o) => o.cat === cl.cat && o.montant < -50)
            .slice(-3)
            .map((o) => eur(-o.montant) + ' en ' + fm(o.mois))
            .join(', ') +
          ". C'est " +
          pct(cl.montant / (M.salaireMois(M.payMois) || 1)) +
          ' de ton salaire.' +
          (/claude/i.test(JSON.stringify(M.profil.intouchables || ''))
            ? " Tu m'as dit que tu en as besoin : je n'y touche pas, je surveille seulement le dollar."
            : '')
      });
    // 7. frais bancaires évitables
    const av = avanceFrais(M);
    if (av) {
      const fr = av.L,
        {jours, creux, haut} = av;
      T.push({
        poids: av.F.totEvit,
        titre: eur(av.F.totEvit) + " de frais d'incident en 12 mois",
        texte:
          plural(fr.length, 'ligne') +
          ' de frais, ' +
          plural(jours.length, 'jour') +
          ' : ' +
          etListe(
            jours.map((d) => {
              const k = fr.filter((o) => o.date === d).length;
              return fj(d) + (k > 1 ? ' (' + k + ')' : '');
            })
          ) +
          '. ' +
          (haut < 0
            ? 'À chaque fois ton compte était sous zéro' +
              (haut - creux > 1 ? ', de ' + eur0(haut) + ' à ' + eur0(creux) : ' : ' + eur0(creux)) +
              '. Avec ' +
              eur0(av.avance) +
              " d'avance dessus, aucun de ces frais ne tombait."
            : 'La banque les prend quand un paiement arrive sur un compte à sec.')
      });
    }
    // 8. petits achats
    const petits = s.ops.filter((o) => o.k === 'depense' && o.montant < 0 && -o.montant < 15);
    if (petits.length >= 5)
      T.push({
        poids: -sum(petits, (o) => o.montant) * 0.4,
        titre: plural(petits.length, 'petit achat', 'petits achats') + ' de moins de 15 € ce mois-ci',
        texte:
          'Ensemble : ' +
          eur(-sum(petits, (o) => o.montant)) +
          ". Pris un par un ils ne se voient pas ; c'est " +
          pct(-sum(petits, (o) => o.montant) / Math.max(s.dep, 1)) +
          ' de ce que tu as dépensé.'
      });
    // 9. prélèvement pas vu
    M.fixes
      .filter((r) => r.statut === 'pas vu' && r.mois.length)
      .forEach((r) =>
        T.push({
          poids: 25,
          titre: avecPrix(r.libelle, r.montant) + " n'est pas passé ce mois-ci",
          texte:
            "D'habitude " +
            quandRec(r) +
            ' (vu en ' +
            r.mois.map(fm).join(', ') +
            '). ' +
            (diffDays(r.expected, M.today) > 14
              ? 'Il a ' +
                plural(diffDays(r.expected, M.today), 'jour') +
                " de retard : il est sans doute arrêté. Tant que tu ne me l'as pas confirmé, je le compte encore le mois prochain, par prudence."
              : "Soit tu l'as arrêté (dis-le moi), soit il va arriver en retard.") +
            (r.jumeau
              ? ' Ne le confonds pas avec l’autre, du même prix, qui passe vers le ' +
                r.jumeau.jour +
                (r.jumeau.paid ? ' (payé le ' + fj(r.jumeau.paid.date) + ').' : '.')
              : '')
        })
      );
    // 10. essence
    const ess = s.ops.filter((o) => o.cat === 'Essence' && o.montant < 0),
      vo = window.BUDGET_PLUS_API && window.BUDGET_PLUS_API.voitureCout ? window.BUDGET_PLUS_API.voitureCout(M) : null;
    if (ess.length)
      T.push({
        poids: 12,
        titre:
          'Essence : ' +
          eur(-sum(ess, (o) => o.montant)) +
          ' en ' +
          plural(ess.length, 'passage à la pompe', 'passages à la pompe') +
          ' ce mois-ci',
        texte:
          prixCarburant(M) +
          (vo && vo.essence
            ? 'Ton usage actuel : ' + eur(vo.essence) + ' par mois, ' + vo.essenceMethode + '.' // le même chiffre que la fiche de ta voiture
            : 'Moyenne des 3 derniers mois : ' + eur0(cat3('Essence')) + '.')
      });
    // 11. jours sans dépense
    const js = joursSans(M, M.cur + '-01', M.today);
    if (js.sur && !M.aveugle)
      T.push({
        poids: 8,
        titre: plural(js.n, 'jour') + ' sans aucune dépense ce mois-ci',
        texte:
          'Sur ' +
          (M.vieux
            ? plural(js.sur, 'jour connu', 'jours connus')
            : js.encours
              ? plural(js.sur, 'jour fini', 'jours finis')
              : plural(js.sur, 'jour')) +
          '.' +
          (dernierJour(M)
            ? ''
            : " Chaque jour sans dépense jusqu'au " + fj(M.payDate) + ' ajoute ' + eur(F.parJour) + ' à ta marge de fin de mois.')
      });
    // 12. l'aide d'un proche
    const aid3 = sum(ms3, (m) => (M.stat[m] ? M.stat[m].aides : 0)) / 3;
    if (aid3 > 50 && !M.aideFinie)
      T.push({
        poids: aid3 * 0.3,
        titre: 'Tu reçois ' + eur0(aid3) + " d'aide par mois en moyenne (3 derniers mois)",
        texte:
          'Sans cette aide, tes 3 derniers mois auraient fini en moyenne ' +
          eur0(aid3) +
          " plus bas. C'est l'argent à remplacer avant d'avoir ton propre loyer."
      });
    // 13. dépense la plus chère du mois
    const big = s.ops.filter((o) => o.k === 'depense' && o.montant < 0 && !o.rendu).sort((a, b) => a.montant - b.montant)[0];
    if (big)
      T.push({
        poids: 10,
        titre:
          'Ta plus grosse dépense du mois' +
          (s.projets + s.dettes > 0.004 ? ', projets et dettes à part' : '') +
          ' : ' +
          esc(clair(big)) +
          ' (' +
          eur(-big.montant) +
          ')',
        texte:
          'Le ' +
          fj(big.date) +
          ', catégorie ' +
          esc(big.cat) +
          '. ' +
          (big.note ? esc(big.note) : '') +
          (s.projets + s.dettes > 0.004
            ? ' À part : ' +
              etListe(
                [s.projets > 0.004 && eur0(s.projets) + ' de projets', s.dettes > 0.004 && eur0(s.dettes) + ' de dettes rendues'].filter(
                  Boolean
                )
              ) +
              '.'
            : '')
      });
    // 14. dettes
    const Dt = M.dettes;
    const nx = Dt.list
      .filter((c) => c.reste)
      .map((c) => c.prochaines[0])
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
    if (nx)
      T.push({
        poids: n(nx.montant) * 0.3,
        titre: 'Prochain remboursement : ' + eur(n(nx.montant)) + ' à ' + esc(nx.beneficiaire) + ' ' + quandDu(M, nx),
        texte: 'Tu as déjà rendu ' + eur0(Dt.rendu) + ', il reste ' + eur0(Dt.reste) + '. ' + preparer(M, nx)
      });
    return T.sort((a, b) => b.poids - a.poids);
  }
  // ce qu'il faut garder pour payer une dette sans finir sous zéro : le mois du paiement, face à la paye de ce mois-là
  function preparer(M, x) {
    if (M.aveugle) return 'Donne-moi ton solde et je te dis si ça passe.';
    const k = M.proj.rows.findIndex((r) => r.m === String(x.date).slice(0, 7)),
      r = M.proj.rows[k];
    if (!r) return "C'est déjà retiré de ce qu'il te reste.";
    const manque = r2(r.debutA - r.finA),
      quand = MOISL[+prevM(r.m).slice(5) - 1];
    if (manque <= 0) return 'La paye ' + deMois(r.m) + ' suffit à la payer, si tu tiens tes enveloppes.';
    return (
      'Ce mois-là sort ' +
      eur0(manque) +
      " de plus qu'il n'entre : garde au moins cette somme à la fin " +
      (/^[aeiouhéâ]/i.test(quand) ? "d'" : 'de ') +
      quand +
      '. ' +
      (r.debutA >= manque
        ? "En tenant tes enveloppes, il t'en restera " + eur0(r.debutA) + ' : ça passe.'
        : "Même en tenant tes enveloppes, il ne t'en resterait que " + eur0(r.debutA) + '.')
    );
  }
  function renderConseil(M) {
    const T = tips(M);
    $('tips').innerHTML = T.map((t, i) => det('<b>' + esc(t.titre) + '</b>', '', '<p style="margin:0">' + t.texte + '</p>', i < 3)).join(
      ''
    );
    $('goagent').onclick = () => {
      route('agent');
      scrollTo(0, 0);
    };
    const k = (M.D.connaissances || []).slice(0, 40);
    $('savoir').innerHTML = k.length
      ? k
          .map((c) =>
            row(
              esc(c.explication || c.texte || c.motif || c.id),
              esc(/^[—-]?$/.test(c.categorie || '') ? '' : c.categorie),
              c.motif && (c.explication || c.texte) ? 'Je le reconnais à : ' + esc(c.motif) : ''
            )
          )
          .join('')
      : '<p class="note">Salaire ' +
        eur(M.salaireMois(M.payMois)) +
        ' (apprentissage), paye ' +
        (M.payDateMin < M.payDate ? 'entre le ' + fj(M.payDateMin) + ' et le ' : 'le ') +
        fj(M.payDate) +
        '.</p>';
  }

  /* ---------- Mes objectifs ---------- */
  function liberte(M) {
    const P = M.proj,
      complete = M.months.filter((m) => m < M.cur);
    const ms6 = complete.slice(-6),
      ms3 = complete.slice(-3);
    const st = (ms, f) => sum(ms, (m) => (M.stat[m] ? f(M.stat[m]) : 0));
    const sal6 = payesPour(M, ms6).tot,
      aid6 = st(ms6, (s) => s.aides);
    const P3 = payesPour(M, ms3),
      in3 = P3.tot + st(ms3, (s) => s.aides + s.extra),
      out3 = st(ms3, (s) => s.dep + s.projets + s.dettes),
      pret3 = st(ms3, (s) => s.prets);
    const depMois = moisNormal(M);
    // ce que ta carte resto te rend n'est pas un gain : ce sont tes repas, payés d'avance par ton entreprise et par toi
    const plus12 = M.ops.filter((o) => o.k === 'revenu' && o.cat === 'Revenus en plus' && o.date >= addDays(M.today, -365)),
      repas = (o) => !!(window.NEO && window.NEO.fiche && window.NEO.fiche.repas && window.NEO.fiche.repas(o)),
      resto12 = sum(plus12.filter(repas), (o) => o.montant),
      extra12 = r2(sum(plus12, (o) => o.montant) - resto12);
    const finDettes = M.dettes.list.reduce((a, c) => c.prochaines.reduce((x, e) => (String(e.date) > x ? String(e.date) : x), a), '');
    return {
      ms6,
      ms3,
      sal6,
      aid6,
      partAides: sal6 + aid6 > 0 ? aid6 / (sal6 + aid6) : 0,
      in3,
      out3,
      pret3,
      dit3: P3.dit,
      resto12,
      taux: in3 > 0 ? (in3 - out3) / in3 : 0,
      depMois,
      parJourNormal: depMois / 30.4,
      jours: Math.max(0, Math.floor(M.fdm.reste / (depMois / 30.4))),
      extra12,
      finDettes
    };
  }
  function objectifs(M, Lb) {
    const T = M.traj,
      PL = M.plan,
      Dt = M.dettes;
    const list = (M.D.objectifs || []).slice().sort((a, b) => n(a.ordre) - n(b.ordre));
    const quand = (mm) => (mm ? fml(mm) + (ageAt(M, mm) != null ? ' (à ' + ageAt(M, mm) + ' ans)' : '') : 'pas avant 2035');
    return list.map((o) => {
      const R = {o, pct: 0, val: '', txt: '', c: 'var(--g)'};
      if (o.type === 'plan') {
        const fin5 = PL.rows[PL.rows.length - 1];
        R.pct = Math.min(1, PL.base.v / (PL.env || 1));
        R.c = PL.base.v >= PL.env ? 'var(--g)' : 'var(--warn)';
        R.val = eur0(PL.base.v) + '/mois tenables';
        R.txt =
          "Pour ne jamais passer sous 20 € jusqu'en " +
          MOISL[+fin5.m.slice(5, 7) - 1] +
          ', ta vie courante doit rester sous ' +
          eur0(PL.base.v) +
          ' par mois. Tes enveloppes en prévoient ' +
          eur0(PL.env) +
          ' : ' +
          (PL.base.v >= PL.env
            ? 'ça passe.'
            : 'il manque ' + eur0(PL.env - PL.base.v) + ' par mois, le mois qui coince est ' + MOISL[+PL.base.worst.slice(5, 7) - 1] + '.');
      } else if (o.type === 'dettes') {
        const tot = Dt.rendu + Dt.reste;
        R.pct = tot ? Dt.rendu / tot : 1;
        R.val = eur0(Dt.reste) + ' à rendre';
        R.txt =
          'Déjà rendu : ' +
          eur0(Dt.rendu) +
          ' sur ' +
          eur0(tot) +
          '. ' +
          (Lb.finDettes ? 'Au rythme prévu, tout est remboursé en ' + fml(Lb.finDettes.slice(0, 7)) + '.' : 'Plus aucune échéance prévue.');
      } else if (o.type === 'coussin') {
        const cible = n(o.cible) || Math.round(Lb.depMois / 10) * 10,
          val = Math.max(0, M.fdm.reste);
        const iH = T.months.findIndex((mm) => mm >= T.hireM);
        const after = T.months.findIndex((mm, i) => T.A[i] >= cible && mm > (Lb.finDettes || '').slice(0, 7));
        R.pct = Math.min(1, val / cible);
        R.c = 'var(--c1)';
        R.val = eur0(val) + ' / ' + eur0(cible);
        R.txt =
          'Un mois de dépenses normales (charges fixes + enveloppes) = ' +
          eur0(cible) +
          ". Aujourd'hui ton argent vraiment libre est de " +
          eur0(val) +
          ', soit ' +
          plural(Lb.jours, 'jour') +
          " d'avance. " +
          (after >= 0
            ? "Avec tes enveloppes tenues, tu l'atteins durablement en " + quand(T.months[after]) + '.'
            : "Avec ton salaire d'apprenti et tes enveloppes, tu ne l'atteins pas avant " + (iH >= 0 ? "l'embauche" : '2035') + '.');
      } else if (o.type === 'extra') {
        const cible = n(o.cible) || 100;
        // les primes de bienvenue encore ouvertes, de la plus grosse à la plus petite : mêmes montants que l'écran Gagner
        const primes = (window.PISTES ? window.PISTES.liste(M) : [])
          .filter((p) => p.groupe === 'banque' && p.active && !p.inconnu && !p.plusTard && !p.mois && p.gain > 0)
          .filter((p) => p.etapes.some((e) => /^ouvre\b/i.test(e.t || ''))) // un compte à ouvrir : une vraie prime de bienvenue
          .sort((a, b) => b.gain - a.gain);
        R.pct = Math.min(1, Lb.extra12 / cible);
        R.c = 'var(--c7)';
        R.val = eur0(Lb.extra12) + ' en 12 mois';
        R.txt =
          Lb.extra12 > 0
            ? 'Bravo : ' + eur0(Lb.extra12) + ' gagnés en plus de ton salaire sur 12 mois.'
            : 'Rien encore. ' +
              (primes.length
                ? 'La plus rapide : ' +
                  (primes.length > 1 ? 'une des ' + primes.length + ' primes de bienvenue bancaires' : 'une prime de bienvenue bancaire') +
                  ', ' +
                  (primes[0].gain - primes[primes.length - 1].gain > 1
                    ? 'de ' + eur0(primes[primes.length - 1].gain) + ' à ' + eur0(primes[0].gain)
                    : eur0(primes[0].gain)) +
                  ' (écran Gagner).'
                : 'Les pistes ouvertes sont dans l’écran Gagner.');
      } else if (o.type === 'autonomie' && M.aideFinie) {
        R.pct = 1;
        R.c = 'var(--g)';
        R.val = 'Atteint';
        R.txt =
          "Tu ne reçois plus d'aide depuis que tu as ton salaire" +
          (M.aide.depuis ? ' (plus rien depuis ' + fml(String(M.aide.depuis)) + ')' : '') +
          '. Les derniers virements : ' +
          eur0(Lb.aid6) +
          ' sur tes 6 derniers mois complets.' +
          (M.D.transactions || [])
            .filter((t) => isPret(t.categorie) && n(t.montant) > 0)
            .map((t) => ' Les ' + eur0(n(t.montant)) + ' du ' + fj(t.date) + ' sont un prêt, compté dans tes dettes.')
            .join('') +
          ' Toutes mes prévisions sont faites sans aide : ton salaire porte tout.';
      } else if (o.type === 'autonomie') {
        R.pct = Math.max(0, 1 - Lb.partAides);
        R.c = Lb.partAides > 0.3 ? 'var(--warn)' : 'var(--g)';
        R.val = pct(Lb.partAides) + ' de tes entrées';
        R.txt =
          'Sur tes 6 derniers mois complets, tu as reçu ' +
          eur0(Lb.aid6) +
          " d'aide (" +
          eur0(Lb.aid6 / Math.max(Lb.ms6.length, 1)) +
          ' par mois en moyenne), contre ' +
          eur0(Lb.sal6) +
          ' de salaire. Objectif : 0 %. Toutes mes prévisions sont faites sans cette aide.';
      } else if (o.type === 'patrimoine') {
        const cible = n(o.cible);
        const dA = T.first(T.A, cible),
          dB = T.first(T.B, cible);
        const best = Math.max(...T.A);
        R.pct = Math.max(0, Math.min(1, Math.max(M.fdm.reste, 0) / cible));
        R.c = 'var(--c3)';
        R.val = dA ? fml(dA) : 'après 2034';
        R.txt =
          'Si tu tiens tes enveloppes (et que ton train de vie ne monte que de ' +
          pct(T.infl) +
          " à l'embauche) : " +
          quand(dA) +
          '. Au rythme de tes derniers mois : ' +
          quand(dB) +
          '.' +
          (!dA ? ' Fin 2034, tu aurais ' + eur0(best) + '.' : '') +
          " Sans aucun placement : l'argent qui dort.";
      } else {
        R.txt = esc(o.pourquoi || '');
      }
      return R;
    });
  }
  function renderQuestions(M, el, only) {
    const fini = (q) => (q.statut === 'répondu' || q.statut === 'envoyé' ? 1 : 0);
    const Q = (M.D.apprendre || []).slice().sort((a, b) => fini(a) - fini(b) || n(a.ordre) - n(b.ordre));
    const pend = Q.filter((q) => !fini(q));
    const list = only ? pend.slice(0, 1) : Q;
    if (!list.length) {
      el.innerHTML = only ? '' : '<p class="note">Aucune question pour l\'instant.</p>';
      return 0;
    }
    const choix = (q) =>
      Array.isArray(q.choix)
        ? q.choix
        : typeof q.choix === 'string' && q.choix
          ? (() => {
              try {
                return JSON.parse(q.choix);
              } catch (e) {
                return [];
              }
            })()
          : [];
    el.innerHTML = list
      .map((q) => {
        if (q.statut === 'envoyé')
          return det(
            '<span>' + esc(q.question) + '</span>',
            pill('envoyé', 'mut'),
            '<p style="margin:0"><b>Ta réponse :</b> ' +
              esc(q.reponse || '') +
              '</p><p class="note" style="margin-top:6px">Reçue et comptée ici. Je l\'intègre à tes calculs au prochain passage, vers ' +
              prochainPassage() +
              '.</p>'
          );
        if (q.statut === 'répondu')
          return det(
            '<span>' + esc(q.question) + '</span>',
            pill('répondu'),
            '<p style="margin:0"><b>Ta réponse :</b> ' +
              esc(q.reponse || '') +
              '</p>' +
              (q.retenu ? '<p class="note" style="margin-top:6px">Ce que j\'en ai retenu : ' + esc(q.retenu) + '</p>' : '')
          );
        return (
          '<div class="qd" data-id="' +
          esc(q.id) +
          '"><p style="margin:0 0 4px"><b>' +
          esc(q.question) +
          '</b></p><p class="note" style="margin:0 0 8px">' +
          esc(q.pourquoi || '') +
          '</p><div class="chips">' +
          choix(q)
            .map((c) => '<button type="button" data-c="' + esc(c) + '">' + esc(c) + '</button>')
            .join('') +
          '</div><div class="two" style="grid-template-columns:1fr auto"><input type="text" placeholder="Ou écris ta réponse…"><button type="button" class="send">Envoyer</button></div></div>'
        );
      })
      .join('');
    el.querySelectorAll('.qd').forEach((d) => {
      const q = list.find((x) => x.id === d.getAttribute('data-id'));
      const go = (rep) => {
        if (!rep) {
          d.querySelector('input').focus();
          return;
        }
        envoyer('reponse', {id: q.id, question: q.question, reponse: rep}).then((r) => toast(bilanEnvoi(r, 'Réponse comptée.')));
      };
      d.querySelectorAll('button[data-c]').forEach((b) => b.addEventListener('click', () => go(b.getAttribute('data-c'))));
      d.querySelector('.send').addEventListener('click', () => go(d.querySelector('input').value.trim()));
    });
    return pend.length;
  }
  function renderCap(M) {
    const pf = M.profil,
      T = M.traj,
      PL = M.plan,
      P = M.proj,
      Lb = liberte(M);
    // 1. ton cap
    let h = '<h2>Ton but</h2>' + (pf.objectif_vie ? '<p class="quote">« ' + esc(pf.objectif_vie) + ' »</p>' : '');
    h +=
      '<p class="note">En chiffres, ça veut dire : ne plus jamais finir à sec, ne dépendre de personne, puis creuser l\'écart entre ce qui rentre et ce qui sort, et le garder. Voici où tu en es aujourd\'hui (recalculé à chaque mise à jour).</p>';
    const sal29 = M.salaireMois(T.hireM);
    h +=
      '<div class="kpis">' +
      '<div class="kpi"><span>Jours d\'avance</span><div class="num ' +
      (Lb.jours < 15 && !M.aveugle ? 'neg' : '') +
      '">' +
      (M.aveugle ? '?' : plural(Lb.jours, 'jour')) +
      '</div><small>' +
      (M.aveugle
        ? 'je connais ton solde du ' + fj(M.vuLe) + ', pas celui de maintenant'
        : "si ta paye s'arrêtait : " +
          eur0(Math.max(M.fdm.reste, 0)) +
          ' libres ÷ ' +
          eur0(Lb.parJourNormal) +
          ' par jour (charges fixes et enveloppes)') +
      '</small></div>' +
      (M.aideFinie
        ? '<div class="kpi"><span>Aides reçues</span><div class="num">Finies</div><small>plus rien depuis ton salaire' +
          (Lb.aid6 ? ' (les derniers virements : ' + eur0(Lb.aid6) + ' sur ' + Lb.ms6.length + ' mois)' : '') +
          '</small></div>'
        : '<div class="kpi"><span>Aides reçues</span><div class="num ' +
          (Lb.partAides > 0.3 ? 'warnc' : '') +
          '">' +
          pct(Lb.partAides) +
          '</div><small>de tes entrées sur ' +
          Lb.ms6.length +
          ' mois (' +
          eur0(Lb.aid6) +
          ')</small></div>') +
      '<div class="kpi"><span>Reçu moins dépensé, 3 mois</span><div class="num ' +
      (Lb.taux < 0 ? 'neg' : 'pos') +
      '">' +
      (Lb.taux < 0 ? '' : '+') +
      eur0(Lb.in3 - Lb.out3) +
      '</div><small>' +
      eur(Lb.in3) +
      ' reçus, ' +
      eur(Lb.out3) +
      ' dépensés' +
      (Lb.taux < 0
        ? ' : ' +
          pct(-Lb.taux) +
          ' de plus que ce qui rentrait, payés par tes autres comptes' +
          (Lb.pret3 > 0.004 ? ' et un prêt de ' + eur0(Lb.pret3) : '')
        : ' : tu as gardé ' + pct(Lb.taux)) +
      (Lb.dit3 ? '. ' + Lb.dit3 : '') +
      '</small></div>' +
      '<div class="kpi"><span>Dettes restantes</span><div class="num">' +
      eur0(M.dettes.reste) +
      '</div><small>' +
      (Lb.finDettes ? 'finies en ' + fml(Lb.finDettes.slice(0, 7)) : 'aucune') +
      '</small></div>' +
      '<div class="kpi"><span>Gagné en plus du salaire</span><div class="num">' +
      eur0(Lb.extra12) +
      '</div><small>sur 12 mois' +
      (Lb.resto12 > 0.004 ? ' ; les ' + eur0(Lb.resto12) + ' de ta carte resto sont à part, ce sont tes repas' : '') +
      '</small></div>' +
      '<div class="kpi"><span>Ton salaire en ' +
      T.hireM.slice(0, 4) +
      '</span><div class="num pos">' +
      eur0(sal29) +
      '</div><small>net par mois si tu es embauché (hypothèse), contre ' +
      eur0(M.salaireMois(M.payMois)) +
      " aujourd'hui</small></div>" +
      '</div>';
    $('cap').innerHTML = h;
    // 2. plan des 5 prochains mois
    const r0 = PL.rows[0],
      rN = PL.rows[PL.rows.length - 1];
    let p =
      '<h2>' +
      MOISL[+r0.m.slice(5, 7) - 1].replace(/^./, (c) => c.toUpperCase()) +
      ' → ' +
      MOISL[+rN.m.slice(5, 7) - 1] +
      ' : ton plan, avec ton salaire seul</h2>';
    p +=
      '<p class="note">Ton salaire seul (≈ ' +
      eur0(r0.salaire) +
      "), tes charges fixes, tes remboursements, et ce qu'il te restera à " +
      M.payNom +
      ' si tu tiens tes enveloppes (' +
      eur0(P.base) +
      '). La question : combien tu peux dépenser chaque mois pour tout le reste (tabac, essence, courses, sorties, santé…) sans jamais passer sous 20 € ?</p>';
    p +=
      '<div class="big">' +
      eur0(PL.base.v) +
      ' <span style="font-size:18px;font-weight:600">par mois</span></div><p class="note" style="margin-top:4px">de vie courante, au maximum, ' +
      deM(r0.m) +
      ' à ' +
      fml(rN.m) +
      '. Le mois qui décide : ' +
      fml(PL.base.worst) +
      '.</p>';
    const mx = Math.max(PL.env, PL.reel, PL.base.v) * 1.05;
    const barre = (lab, v, c, sub) =>
      '<div style="margin:10px 0"><div class="row" style="border:0;padding:0"><span class="l">' +
      lab +
      (sub ? '<span class="sub">' + sub + '</span>' : '') +
      '</span><span class="r">' +
      eur0(v) +
      '</span></div><div class="bar"><i style="width:' +
      (v / mx) * 100 +
      '%;background:' +
      c +
      '"></i><u style="left:' +
      (PL.base.v / mx) * 100 +
      '%"></u></div></div>';
    p += barre('Tenable', PL.base.v, 'var(--g)', 'c’est le petit trait vertical sur chaque barre');
    p += barre(
      'Tes enveloppes',
      PL.env,
      PL.env > PL.base.v ? 'var(--warn)' : 'var(--c1)',
      (M.D.enveloppes || [])
        .filter((e) => e.type === 'variable')
        .map((e) => min1(e.categorie))
        .join(', ')
    );
    p += barre('Ton rythme réel', PL.reel, 'var(--bad)', 'dépenses hors charges fixes : tes 90 derniers jours, ramenés à un mois');
    const H = M.habitude;
    if (H && H.mois.length >= 3) {
      p += barre(
        'Un mois sans gros achat',
        H.mediane,
        'var(--mut)',
        'le mois du milieu quand je range tes ' +
          H.mois.length +
          ' derniers mois complets du plus calme au plus cher, sans les dépenses exceptionnelles : ' +
          eur0(Math.abs(PL.reel - H.mediane)) +
          ' de ' +
          (PL.reel > H.mediane ? 'moins' : 'plus') +
          ' que ton rythme réel'
      );
      const X = H.mois.reduce((l, x) => l.concat(x.ops), []).sort((x, y) => x.montant - y.montant);
      p += det(
        'Les dépenses exceptionnelles que je mets à part (' + X.length + ')',
        eur0(H.exceptionnelMois) + ' par mois',
        '<p class="note">Un achat d\'au moins 60 € et 3 fois plus gros que d\'habitude dans sa catégorie. Il compte dans ton solde et dans ton rythme réel, pas dans ce mois-là.</p>' +
          (X.map((o) => row(esc(clair(o)), eur(o.montant), fj(o.date) + ' ' + o.date.slice(0, 4) + ' · ' + esc(o.cat))).join('') ||
            '<p class="note">Aucune sur ces 6 mois.</p>')
      );
    }
    const gapE = PL.env - PL.base.v,
      gapR = PL.reel - PL.base.v;
    p +=
      '<div class="msg ' +
      (gapR > 0 ? 'bad' : '') +
      '" style="margin-top:8px">' +
      (gapR > 0
        ? 'Zéro camouflage : ton rythme réel dépasse de <b>' +
          eur0(gapR) +
          " par mois</b> ce que ton salaire peut porter sur cette période. Cet écart, c'est ce que tes autres comptes et les aides payaient. "
        : '') +
      (gapE > 0
        ? 'Même tes enveloppes dépassent de ' + eur0(gapE) + ' par mois.'
        : 'Tes enveloppes passent, avec ' + eur0(-gapE) + ' de marge par mois.') +
      '</div>';
    p += '<h3>Les leviers, chiffrés</h3>';
    const lev = [];
    // les pistes encore ouvertes, avec ce que chacune apporte sur ces mois-là
    const nbM = PL.rows.length,
      surLePlan = (q) => {
        if (q.fin && M.today > q.fin) return 0;
        const du = (q.gainDu && q.gainDu > M.today ? q.gainDu : M.today).slice(0, 7);
        return du > rN.m ? 0 : q.unique + q.mois * PL.rows.filter((r) => r.m >= du).length;
      },
      pistes = (window.PISTES ? window.PISTES.liste(M) : [])
        .filter((q) => q.active && !q.inconnu)
        .map((q) => ({q, v: surLePlan(q) / nbM}))
        .filter((x) => x.v >= 1)
        .sort((x, y) => y.v * y.q.cert - x.v * x.q.cert),
      attendu = sum(pistes, (x) => x.v * x.q.cert);
    p += lev.map((l) => row(esc(l[0]), l[1], esc(l[2]))).join('');
    p += pistes
      .slice(0, 8)
      .map((x) =>
        row(
          window.NEO
            ? '<button type="button" class="n-lien" data-act="cr-piste" data-id="' + esc(x.q.id) + '">' + esc(x.q.nom) + '</button>'
            : esc(x.q.nom),
          '+' + eur0(x.v) + '/mois',
          esc(x.q.titre) +
            '. ' +
            (window.NEO && window.NEO.tresor ? window.NEO.tresor.chances(x.q.cert) : Math.round(x.q.cert * 10) + ' sur 10') +
            (x.q.mois
              ? x.q.unique < 0
                ? ' ; les ' + eur0(-x.q.unique) + ' à payer au départ sont déjà retirés'
                : x.q.unique > 0
                  ? ' ; ' + eur0(x.q.mois) + ' par mois, plus ' + eur0(x.q.unique) + ' une seule fois, le tout ramené à ' + nbM + ' mois'
                  : ''
              : ' ; ' +
                (contient(x.q.titre, eur0(x.q.unique)) ? '' : (x.q.unique % 1 ? eur : eur0)(x.q.unique) + ' ') +
                'une seule fois, à répartir sur ' +
                nbM +
                ' mois') +
            (x.q.fin && diffDays(M.today, x.q.fin) < 60 && !contient(x.q.titre, fj(x.q.fin)) ? ", jusqu'au " + fj(x.q.fin) : '')
        )
      )
      .join('');
    if (pistes.length)
      p +=
        '<p class="note">' +
        (pistes.length > 8 ? 'Et ' + plural(pistes.length - 8, 'autre') + ', plus petites. ' : '') +
        'Toutes ensemble, chances de réussir comptées : <b>+' +
        eur0(attendu) +
        ' par mois</b> ' +
        deM(r0.m) +
        ' à ' +
        fml(rN.m) +
        (gapE > 0
          ? attendu >= gapE
            ? '. Il te manque ' + eur0(gapE) + ' par mois pour tenir tes enveloppes : elles suffisent à les couvrir.'
            : '. Il te manque ' + eur0(gapE) + ' par mois pour tenir tes enveloppes : elles ne suffisent pas.'
          : '.') +
        '</p>';
    p +=
      '<h3>Mois par mois</h3><div class="scroll"><table class="tbl"><tr><th>Mois</th><th>Salaire</th><th>Fixes</th><th>Dettes et échéances</th><th>Reste pour vivre</th><th class="hm">Fin si enveloppes</th></tr>' +
      PL.rows
        .map((r) => {
          const rest = r.salaire - r.fixe - r.ech - r.det;
          return (
            '<tr><td style="white-space:nowrap">' +
            fm(r.m) +
            '</td><td>' +
            eur0(r.salaire) +
            '</td><td>' +
            eur0(r.fixe) +
            '</td><td>' +
            eur0(r.ech + r.det) +
            '</td><td class="' +
            (rest < PL.env ? 'warnc' : '') +
            '"><b>' +
            eur0(rest) +
            '</b></td><td class="hm ' +
            (r.finA < 0 ? 'neg' : '') +
            '">' +
            eur0(r.finA) +
            '</td></tr>'
          );
        })
        .join('') +
      '</table></div>';
    $('plan').innerHTML = p;
    renderSimu(M);
    // 3. objectifs
    const O = objectifs(M, Lb);
    $('objs').innerHTML = O.length
      ? O.map((R, i) =>
          det(
            '<b>' +
              esc(R.o.titre) +
              '</b><span class="sub">' +
              R.val +
              '</span><div class="bar"><i style="width:' +
              Math.round(R.pct * 100) +
              '%;background:' +
              R.c +
              '"></i></div>',
            pct(R.pct),
            '<p style="margin:0">' +
              R.txt +
              '</p>' +
              (R.o.pourquoi ? '<p class="note" style="margin-top:6px">Pourquoi : ' + esc(R.o.pourquoi) + '</p>' : ''),
            i < 2
          )
        ).join('')
      : '<p class="note">Pas encore d\'objectifs.</p>';
    // 4. trajectoire
    const iH = T.months.indexOf(T.hireM),
      iM = T.months.findIndex((m) => M.salaireMois(m) !== M.salaireMois(T.months[0]) && m < T.hireM);
    const avg = (arr, a, b) => {
      const i = T.months.indexOf(a),
        j = T.months.indexOf(b);
      return i >= 0 && j > i ? (arr[j] - arr[i]) / (j - i) : null;
    };
    const futures = chargesFutures(M),
      depart = simDefaut(M).depart,
      preA = avg(T.A, depart === 'jamais' ? T.months[0] : nextM(depart), T.months[iH - 1] || T.months[T.months.length - 1]),
      postA = avg(T.A, T.hireM, '2034-12'),
      postB = avg(T.B, T.hireM, '2034-12');
    let t =
      '<h2>Ta trajectoire jusqu\'en 2034</h2><p class="note">Ce qui s\'accumule sur ton compte, mois après mois, avec ton salaire prévu (contrat, master, embauche), tes charges fixes' +
      (futures.length ? ' (' + futures.map((x) => x.nom.toLowerCase() + ' à partir ' + deM(x.mois)).join(', ') + ')' : '') +
      ", tes remboursements, et deux façons de vivre. Sans aucune aide, sans placement, sans Mobili-Jeune ni primes (pas encore sûrs). À l'embauche, je compte un train de vie " +
      pct(T.infl) +
      ' plus haut. Touche la courbe pour lire un mois.</p><div class="chart" id="trajchart"></div><div class="legend"><span><i class="ln" style="background:var(--g)"></i>Si tu tiens tes enveloppes (' +
      eur0(P.budVar) +
      '/mois)</span><span><i class="ln" style="background:var(--c8)"></i>Au rythme de tes derniers mois (' +
      eur0(P.reel) +
      '/mois)</span></div>';
    const msgs = [];
    msgs.push(
      '<b>' +
        fml(T.hireM) +
        ' : ton revenu passe de ' +
        eur0(M.salaireMois(T.months[iH - 1] || T.hireM)) +
        ' à ' +
        eur0(M.salaireMois(T.hireM)) +
        " net.</b> C'est, de loin, ton plus gros levier : tout ce qui te fait garder (ou mieux payer) à la fin du master vaut plus que n'importe quelle économie."
    );
    if (preA != null)
      msgs.push(
        "Avant ça, avec ton salaire d'apprenti et le loyer, il te restera en moyenne <b>" +
          eur0(preA) +
          ' par mois</b> en tenant tes enveloppes' +
          (preA < 50 ? " : quasiment rien. C'est pour ça qu'un revenu en plus, même petit, change tout pendant 3 ans." : '.')
      );
    if (postA != null)
      msgs.push(
        "Après l'embauche : environ <b>" +
          eur0(postA) +
          ' par mois</b> mis de côté si ton train de vie ne monte que de ' +
          pct(T.infl) +
          ' ; ' +
          eur0(postB) +
          ' par mois si tu gardes le rythme de dépenses de ces derniers mois.'
      );
    const lastA = T.A[T.A.length - 1],
      lastB = T.B[T.B.length - 1];
    msgs.push(
      'Fin 2034 (tu auras ' +
        (ageAt(M, '2034-12') || '') +
        ' ans) : <b>' +
        eur0(lastA) +
        '</b> dans le premier cas, ' +
        eur0(lastB) +
        " dans le second. La différence entre les deux, c'est uniquement la vie courante."
    );
    const hireR = (pf.revenus || []).find((r) => n(r.net) >= 1500);
    if (hireR && (n(hireR.bas) || n(hireR.haut))) {
      const S0 = simDefaut(M),
        lo = n(hireR.bas) ? simuler(M, Object.assign({}, S0, {embauche: n(hireR.bas)})).traj : null,
        hi = n(hireR.haut) ? simuler(M, Object.assign({}, S0, {embauche: n(hireR.haut)})).traj : null;
      msgs.push(
        "Selon ton salaire d'embauche, fin 2034 : " +
          [
            lo ? '<b>' + eur0(lo.A[lo.A.length - 1]) + '</b> à ' + eur0(n(hireR.bas)) + ' net' : '',
            '<b>' + eur0(lastA) + '</b> à ' + eur0(n(hireR.net)) + ' net (prévu)',
            hi ? '<b>' + eur0(hi.A[hi.A.length - 1]) + '</b> à ' + eur0(n(hireR.haut)) + ' net' : ''
          ]
            .filter(Boolean)
            .join(', ') +
          '. Négocier ce salaire pèse plus que toutes les économies réunies.'
      );
    }
    t += '<div class="stack" style="margin-top:10px">' + msgs.map((x) => '<div class="msg">' + x + '</div>').join('') + '</div>';
    t +=
      '<h3>Ton salaire prévu</h3>' +
      (pf.revenus || [])
        .map((r) =>
          row(
            fm(String(r.du)) + ' → ' + (String(r.au) >= '2035' ? '…' : fm(String(r.au))),
            eur0(n(r.net)) + '/mois',
            esc(r.base || '') + ' · ' + esc(r.statut || '') + (r.bas ? ' · fourchette ' + eur0(n(r.bas)) + ' à ' + eur0(n(r.haut)) : '')
          )
        )
        .join('');
    $('traj').innerHTML = t;

    const marks = [];
    if (iM > 0) marks.push({i: iM, t: 'master'});
    if (iH > 0) marks.push({i: iH, t: 'embauche'});
    lineChart(
      $('trajchart'),
      T.months.map((m) => (m.slice(5) === '01' ? m.slice(0, 4) : fm(m))),
      [
        {name: 'Enveloppes tenues', color: 'var(--g)', v: T.A, area: true},
        {name: 'Rythme actuel', color: 'var(--c8)', v: T.B, dash: true}
      ],
      {
        titles: T.months.map((m, i) => fml(m) + ' · salaire ' + eur0(T.S[i]) + ' · fixes et dettes ' + eur0(T.O[i])),
        marks,
        zero: true,
        negDots: false,
        h: 260,
        label: 'trajectoire'
      }
    );
    // 5. questions
    renderQuestions(M, $('qlist'), false);
    // 6. fiche
    const C = pf.contrat || {},
      Fo = pf.formation || {},
      Lo = pf.logement || {},
      Em = pf.employeur || {};
    let f = '';
    if (C.debut)
      f += row(
        'Contrat',
        esc(C.taux || ''),
        esc(C.type || '') +
          ' chez ' +
          esc(Em.nom || '') +
          ' (' +
          esc(Em.ville || '') +
          ', ' +
          esc(String(Em.effectif || '')) +
          ' salariés, ' +
          esc(Em.convention || '') +
          ') du ' +
          fj(C.debut) +
          ' ' +
          C.debut.slice(0, 4) +
          ' au ' +
          fj(C.fin) +
          ' ' +
          C.fin.slice(0, 4) +
          '. ' +
          esc(C.exclusivite || '')
      );
    if (Fo.actuelle) f += row('Formation', '', esc(Fo.actuelle) + '. Ensuite : ' + esc(Fo.suite || ''));
    if (Lo.actuel)
      f += row(
        'Logement',
        '',
        esc(Lo.actuel) +
          ' → ' +
          esc(Lo.futur || '') +
          '. Ta part de loyer : ' +
          esc(Lo.part_loyer || '') +
          '. Date de départ : ' +
          esc(Lo.date_depart || '') +
          '. APL : ' +
          esc(Lo.apl || '') +
          '. Mobili-Jeune : ' +
          esc(Lo.mobili_jeune || '')
      );
    if (pf.epargne) f += row('Épargne', '', esc(pf.epargne));
    if ((pf.intouchables || []).length)
      f += row('Intouchables', '', (pf.intouchables || []).map(esc).join(', ') + ' : je ne te proposerai jamais de les couper.');
    if (pf.temps_dispo) f += row('Ton temps', '', esc(pf.temps_dispo));
    if ((pf.regles || []).length)
      f += det(
        'Mes règles avec toi',
        '',
        '<ul style="margin:0;padding-left:18px">' + pf.regles.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>'
      );
    if ((M.refus || []).length)
      f += det(
        'Ce que tu as refusé (' + M.refus.length + ') : je ne le propose plus',
        '',
        M.refus
          .map((r) => row(esc(r.quoi || ''), '', (r.date ? fj(String(r.date)) : '') + (r.reponse ? ' : « ' + esc(r.reponse) + ' »' : '')))
          .join('')
      );
    if ((pf.faits || []).length)
      f += det(
        "Ce que j'ai appris de toi (" + pf.faits.length + ')',
        '',
        pf.faits
          .slice()
          .reverse()
          .map((x) => row(esc(x.fait || ''), '', x.date ? fj(x.date) : ''))
          .join('')
      );
    $('fiche').innerHTML = f || '<p class="note">Fiche pas encore remplie.</p>';
  }

  /* ---------- Veille ---------- */
  function renderVeille(M) {
    // trois rayons : ce que tu peux faire maintenant (du plus gros au plus petit), ce qui viendra plus tard, ce qu'il faut savoir
    const Pi = {},
      val = (v) => (Pi[v.id] ? Pi[v.id].attendu : 0),
      rayon = (v) => (!Pi[v.id] ? 2 : Pi[v.id].active ? 0 : Pi[v.id].statut === 'plustard' ? 1 : 2);
    if (window.PISTES) window.PISTES.liste(M).forEach((q) => (Pi[q.vid] = q));
    const toutV = (M.D.veille || [])
      .slice()
      .sort((a, b) => rayon(a) - rayon(b) || val(b) - val(a) || String(b.date).localeCompare(String(a.date)));
    // une offre arrêtée, une piste faite ou écartée ne reste pas dans la liste avec son « À faire »
    const st = (v) => (Pi[v.id] ? Pi[v.id].statut : v.fin && String(v.fin).slice(0, 10) < M.today ? 'passee' : ''),
      ecartee = (v) => !!refuse(M, v.titre, v.id) || st(v) === 'ecartee',
      finie = (v) => /^(?:coulee|touchee|faite|passee)$/.test(st(v));
    const V = toutV.filter((v) => !ecartee(v) && !finie(v)),
      non = toutV.filter(ecartee),
      vieux = toutV.filter((v) => finie(v) && !ecartee(v));
    const themes = Array.from(new Set(V.map((v) => v.theme).filter(Boolean)));
    let cur = '';
    // le même total que la rue des gains, compté au même endroit
    const tot = window.PISTES ? window.PISTES.total(M, M.today) : null;
    $('veillenote').innerHTML =
      "Ce qui peut faire rentrer de l'argent ou grossir ton compte, avec la source. D'abord ce que tu peux faire maintenant. " +
      (tot && tot.n
        ? "À droite, ce que chaque piste peut te rapporter d'ici un an, chances de réussir comptées : <b>" +
          eur0(tot.attendu) +
          '</b> en tout (' +
          eur0(tot.v) +
          ' si tout marche). '
        : '') +
      'Le robot lit les sites publics chaque matin, ton agent vérifie et ajoute des pistes chaque vendredi soir.';
    const draw = () => {
      $('vchips').innerHTML = ['Tout']
        .concat(themes)
        .map(
          (t) => '<button type="button" class="' + ((cur || 'Tout') === t ? 'on' : '') + '" data-t="' + esc(t) + '">' + esc(t) + '</button>'
        )
        .join('');
      $('vchips')
        .querySelectorAll('button')
        .forEach(
          (b) =>
            (b.onclick = () => {
              cur = b.getAttribute('data-t') === 'Tout' ? '' : b.getAttribute('data-t');
              draw();
            })
        );
      const L = V.filter((v) => !cur || v.theme === cur);
      let r0 = -1;
      $('veille').innerHTML =
        L.map((v, i) => {
          const im = n(v.impact_mensuel),
            q = Pi[v.id],
            r = rayon(v),
            titre = r === r0 ? '' : '<h3>' + ['À faire maintenant', 'Plus tard', 'À savoir'][r] + '</h3>';
          r0 = r;
          const badge =
            r === 2 && window.PISTES && v.impact_type !== 'attention'
              ? pill('info', 'mut')
              : r === 1
                ? pill(q.plusTard || 'plus tard', 'mut')
                : v.impact_type === 'gain' && !im && !n(v.impact_unique)
                  ? pill('gain inconnu', 'mut')
                  : v.impact_type === 'gain'
                    ? pill(im ? '+' + eur0(im) + '/mois possible' : '+' + eur0(n(v.impact_unique)) + ' en une fois')
                    : v.impact_type === 'economie'
                      ? pill(im ? eur0(im) + '/mois évitables' : eur0(n(v.impact_unique)) + ' évitables en une fois')
                      : v.impact_type === 'attention'
                        ? pill('attention', 'warn')
                        : pill('info', 'mut');
          const inner =
            '<p style="margin:0 0 8px">' +
            esc(v.resume) +
            '</p>' +
            (v.pour_toi ? '<div class="msg"><b>Pour toi :</b> ' + esc(v.pour_toi) + '</div>' : '') +
            (v.action
              ? '<p style="margin:8px 0 0"><b>À faire :</b> ' +
                esc(v.action) +
                (v.quand ? ' <span class="mini">(' + esc(/^\d{4}-\d{2}$/.test(v.quand) ? fml(v.quand) : v.quand) + ')</span>' : '') +
                '</p>'
              : '') +
            (v.lien ? sources([[v.source || v.lien, v.lien]], ', le ' + fj(v.date)) : '');
          return (
            titre +
            det(
              '<span class="vt">' + pill(v.theme || 'Info', 'mut') + badge + '</span><b>' + esc(v.titre) + '</b>',
              r < 2 && q && q.attendu >= 1 ? eur0(q.attendu) : '',
              inner,
              i === 0
            )
          );
        }).join('') || '<p class="note">Pas encore d\'info dans ce thème.</p>';
      if (vieux.length && !cur)
        $('veille').innerHTML += det(
          '<span class="mini">Finies (' + vieux.length + ') : trop tard, ou déjà faites</span>',
          '',
          vieux
            .map((v) =>
              row(
                esc(v.titre),
                '',
                st(v) === 'touchee'
                  ? "l'argent est arrivé"
                  : st(v) === 'faite'
                    ? 'faite'
                    : (st(v) === 'coulee' ? "l'offre s'est arrêtée le " : "n'est plus vrai depuis le ") + fj(String(v.fin).slice(0, 10))
              )
            )
            .join('')
        );
      if (non.length && !cur)
        $('veille').innerHTML += det(
          '<span class="mini">Pistes que tu as refusées (' + non.length + ') : je ne te les propose plus</span>',
          '',
          non
            .map((v) => {
              const r = refuse(M, v.titre, v.id);
              return row(
                esc(v.titre),
                '',
                r ? 'refusé le ' + fj(String(r.date)) + (r.reponse ? ' : « ' + esc(r.reponse) + ' »' : '') : 'écartée par toi'
              );
            })
            .join('')
        );
    };
    draw();
  }

  /* ---------- Bilans ---------- */
  function bilanHTML(t) {
    const lines = String(t || '').split(/\n/);
    let h = '',
      list = null;
    const close = () => {
      if (list) {
        h += '</' + list + '>';
        list = null;
      }
    };
    lines.forEach((l, i) => {
      const s = l.trim();
      if (!s) {
        close();
        return;
      }
      let m;
      if ((m = s.match(/^[•\-–]\s*(.*)$/))) {
        if (list !== 'ul') {
          close();
          h += '<ul>';
          list = 'ul';
        }
        h += '<li>' + esc(m[1]) + '</li>';
      } else if ((m = s.match(/^\d+[.)]\s*(.*)$/))) {
        if (list !== 'ol') {
          close();
          h += '<ol>';
          list = 'ol';
        }
        h += '<li>' + esc(m[1]) + '</li>';
      } else if (s.length < 70 && !/[.:!?]$/.test(s) && (lines[i + 1] || '').trim()) {
        close();
        h += '<h3>' + esc(s) + '</h3>';
      } else {
        close();
        h += '<p>' + esc(s) + '</p>';
      }
    });
    close();
    return '<div class="bil">' + h.replace(/(\d[\d\s ]*,\d{2}\s?€)/g, '<b>$1</b>') + '</div>';
  }
  // ce qui était déjà dépensé (vie et charges) tel jour d'un mois
  const depenseAu = (M, m, j) =>
    r2(
      -sum(
        ((M.stat[m] || {}).ops || []).filter(
          (o) => (o.k === 'depense' || o.k === 'rembachat') && (o.date.slice(0, 7) < m || dayOf(o.date) <= j)
        ),
        (o) => o.montant
      )
    );
  function renderBilans(M) {
    const s = M.stat[M.cur],
      F = M.fdm,
      pm = prevM(M.cur),
      sp = M.stat[pm],
      cache = !M.jourVu && !s.ops.length; // rien de ce mois ne m'est parvenu : zéro serait faux
    const k = [
      [
        'Dépensé depuis le 1er',
        cache ? '?' : eur0(s.dep),
        M.jourVu
          ? 'contre ' + eur0(depenseAu(M, pm, M.jourVu)) + ' au même jour en ' + MOISL[+pm.slice(5, 7) - 1]
          : "ta banque n'a encore rien montré de ce mois-ci"
      ],
      M.aveugle
        ? ["Reste jusqu'à la paye", '?', 'je connais ton solde du ' + fj(M.vuLe) + ', pas celui de maintenant']
        : ["Reste jusqu'à la paye", eur0(F.reste), eur(F.parJour) + ' par jour'],
      M.aveugle
        ? ['Ta paye', '?', 'elle a pu arriver depuis le ' + fj(M.payDouteLe)]
        : ["À la paye, comme d'habitude", eur0(F.hab.soldePaye), fjj(M.payDate)],
      ['Dettes restantes', eur0(M.dettes.reste), 'déjà rendu ' + eur0(M.dettes.rendu)]
    ];
    let h =
      '<h2>Bilan en direct : ' +
      fml(M.cur) +
      ', jour\u00a0' +
      M.day +
      '</h2><p class="note">Recalculé à chaque ouverture, à partir des mêmes données que tout le reste de la page.</p><div class="kpis">' +
      k
        .map((x) => '<div class="kpi"><span>' + x[0] + '</span><div class="num">' + x[1] + '</div><small>' + esc(x[2]) + '</small></div>')
        .join('') +
      '</div>';
    const cats = Object.keys(s.cat)
      .filter((c) => s.cat[c] > 0)
      .sort((a, b) => s.cat[b] - s.cat[a]);
    h +=
      '<div class="gauges">' +
      (M.D.enveloppes || [])
        .filter((e) => e.type === 'variable' && QUOTIDIEN.indexOf(e.categorie) >= 0)
        .map((e) => {
          const d = Math.max(s.cat[e.categorie] || 0, 0),
            b = n(e.budget);
          return gauge(
            b ? d / b : 0,
            (M.jourVu || M.day) / dim(M.cur),
            colorPct(b ? d / b : 0),
            cache ? '?' : pct(b ? d / b : 0),
            e.categorie,
            (cache ? '?' : eur0(d)) + ' / ' + eur0(b)
          );
        })
        .join('') +
      '</div>';
    if (cats.length)
      h += det(
        'Tous les postes du mois, comparés au mois dernier au même jour',
        '',
        '<table class="tbl"><thead><tr><th>Poste</th><th>Ce mois</th><th>' +
          MOIS[+pm.slice(5, 7) - 1] +
          ' (même jour)</th><th>' +
          MOIS[+pm.slice(5, 7) - 1] +
          ' entier</th></tr></thead><tbody>' +
          cats
            .map((c) => {
              const same = sp
                ? -sum(
                    sp.ops.filter((o) => o.cat === c && dayOf(o.date) <= (M.jourVu || M.day) && o.date.slice(0, 7) === pm),
                    (o) => o.montant
                  )
                : 0;
              return (
                '<tr><td>' +
                esc(c) +
                '</td><td>' +
                eur0(s.cat[c]) +
                '</td><td>' +
                eur0(Math.max(same, 0)) +
                '</td><td>' +
                eur0(sp ? Math.max(sp.cat[c] || 0, 0) : 0) +
                '</td></tr>'
              );
            })
            .join('') +
          '</tbody></table>'
      );
    $('live').innerHTML = h;
    const B = (M.D.bilans || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    $('bilanslist').innerHTML =
      B.map((b, i) =>
        det(
          '<b' +
            (b.id ? ' id="bil-' + esc(b.id) + '"' : '') +
            '>' +
            esc(b.titre || 'Bilan') +
            '</b><span class="sub">' +
            fjj(String(b.date).slice(0, 10)) +
            ' · ' +
            esc(b.type || '') +
            '</span>',
          '',
          (String(b.date).slice(0, 10) < M.today
            ? '<p class="note">Les chiffres sont ceux du ' +
              fj(String(b.date).slice(0, 10)) +
              ', le jour où il a été écrit. Ceux d’aujourd’hui sont en haut.</p>'
            : '') + bilanHTML(b.texte),
          i === 0
        )
      ).join('') || '<p class="note">Pas encore de bilan.</p>';
  }

  /* ================= navigation et démarrage ================= */
  let VIEW = 'accueil';
  function route(v) {
    if (v && window.NEO && window.NEO.vueDemandee && window.NEO.vueDemandee(v)) return;
    if (v) VIEW = v;
    document.querySelectorAll('.view').forEach((x) => x.classList.toggle('on', x.id === 'v-' + VIEW));
    document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.getAttribute('data-v') === VIEW));
    redessiner(VIEW);
  }
  document.querySelectorAll('.tabs a').forEach((a) =>
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      route(a.getAttribute('data-v'));
      scrollTo(0, 0);
    })
  );
  // retour de ta banque après « Relier » : le code passe une seule fois, puis disparaît de l'adresse
  const RETOUR_BQ = (() => {
    try {
      const q = new URLSearchParams(location.search),
        code = q.get('code'),
        state = q.get('state'),
        err = q.get('error');
      if (!state || (!code && !err)) return null;
      history.replaceState(null, '', location.pathname + location.hash);
      return {code, state, err: err ? q.get('error_description') || err : ''};
    } catch (e) {
      return null;
    }
  })();
  let LOADED = '',
    EN_VERIF = false,
    ARRET = ''; // le défaut qui empêche de lire tes dernières données
  // le numéro de la version servie, lu dans le nom de sa réserve ; 0 à la toute première visite
  const versionServie = async () => {
    try {
      return Math.max(0, ...(await caches.keys()).map((k) => +(/^budget-v(\d+)$/.exec(k) || [])[1] || 0));
    } catch (e) {
      return 0;
    }
  };
  // chaque défaut est écrit une seule fois par version dans tes réglages : ton dépôt prévient Claude
  async function direArrets() {
    const A = window.BUDGET_PLUS_API,
      E = window.ECLAIR;
    if (!A || !A.REG || !E || !E.arrets || !E.arrets.length || !direct()) return;
    const N = E.arrets.splice(0),
      version = await versionServie(),
      L = [].concat(A.REG.get('arrets', []) || []),
      deja = new Set(L.map((x) => x.id)),
      le = new Date().toISOString(),
      plus = [];
    N.forEach((x) => {
      const id = [version, x.ou, x.quoi].join(' | ');
      if (deja.has(id) || plus.length > 3) return;
      deja.add(id);
      plus.push({
        id,
        le,
        version,
        appareil: iphone() ? 'iphone' : /Android|Mobile/.test(navigator.userAgent || '') ? 'telephone' : 'ordinateur',
        quoi: x.quoi,
        ou: x.ou,
        dans: x.dans
      });
    });
    N.forEach((x) => DEFAUTS.add(x.ou + x.quoi));
    if (window.NEO && window.NEO.info) window.NEO.info.defauts = DEFAUTS.size;
    if (plus.length) A.REG.set('arrets', plus.concat(L).slice(0, 12));
  }
  const DEFAUTS = new Set(); // vus pendant cette visite
  let DIRE = 0;
  if (window.ECLAIR)
    window.ECLAIR.surArret = () => {
      clearTimeout(DIRE);
      DIRE = setTimeout(direArrets, 3000);
    };
  // Un calcul s'est arrêté sur tes dernières données : jamais un écran bloqué sur « je vérifie ». Les chiffres d'avant restent s'il y en a,
  // et la page le dit
  function arretee(e) {
    console.error('dernières données', e);
    LOADED = '';
    EN_VERIF = false;
    ARRET = String((e && e.message) || e).slice(0, 160);
    direArrets();
    if (DERNIER && window.NEO && window.NEO.M) {
      window.NEO.info = infoRendu();
      window.NEO.etatFrais();
      return;
    }
    showLock(
      "Un de mes calculs s'est arrêté avant la fin : je ne peux pas te montrer tes chiffres. Rien n'a bougé sur ton compte, et ton jeton est bon. " +
        "J'ai noté le défaut dans ton dépôt pour que Claude le corrige ; tu peux aussi lui envoyer une photo de cet écran. Le défaut : " +
        ARRET,
      true,
      true
    );
  }
  function afficher(D) {
    const fresh = D.generated_at !== LOADED;
    if (fresh) {
      LOADED = D.generated_at;
      RAW = D;
    }
    $('lock').hidden = true;
    if (window.NEO && window.NEO.porte) window.NEO.porte.fermer();
    $('app').hidden = false;
    const fait = Date.parse(D.generated_at || '');
    // des chiffres préparés demain : c'est l'appareil qui retarde
    if (!HEURE && !D.today_override && fait && todayISO(fait) > todayISO()) calerHeure(fait);
    if (fresh) refresh();
    else if (window.NEO && window.NEO.M) {
      window.NEO.info = infoRendu();
      window.NEO.etatFrais();
    }
    return fresh;
  }
  const copieLocale = () => {
    const c = LS.get('budget-cache', null);
    return c && c.generated_at ? c : null;
  };
  // De nouvelles données arrivent souvent pendant que ton doigt fait défiler la page : tout recalculer à ce moment-là la figerait.
  // Elles attendent que la main soit libre, quinze secondes au plus. Le tout premier affichage, lui, n'attend jamais.
  const mainLibre = () => (LOADED && window.NEO && window.NEO.auCalme ? new Promise((f) => window.NEO.auCalme(f, 15000)) : null);
  // `avant` : ce qui doit changer au même instant que les chiffres (les noms de tes enseignes, par exemple)
  const refaireAuCalme = async (avant) => {
    await mainLibre();
    if (avant) avant();
    if (!$('app').hidden) refresh(); // fermée à clé pendant l'attente : elle le reste
  };
  let RENOUE = 0,
    DEPART = 0, // chaque lecture a son numéro : dès qu'une plus récente commence, la précédente s'arrête
    LECTURE = 0; // le début de la dernière lecture de ton dépôt
  async function start() {
    const t = getTok();
    if (!t) {
      showLock();
      return;
    }
    clearTimeout(RENOUE);
    LECTURE = Date.now();
    const moi = ++DEPART;
    // ouverture immédiate avec les derniers chiffres gardés sur l'appareil, puis vérification dans ton dépôt
    const c = window.NEO && !LOADED ? copieLocale() : null;
    if (c) {
      try {
        OUVERT = EN_VERIF = true;
        afficher(c);
      } catch (e) {
        console.error(e);
        LOADED = '';
      }
    }
    let D;
    try {
      D = await chargerDepot(t, false, () => moi === DEPART);
    } catch (e) {
      if (moi === DEPART) sansDepot(e);
      return;
    }
    if (!D || moi !== DEPART) return;
    OUVERT = true;
    DEPOT_ERR = '';
    HORS_LIGNE = EN_VERIF = false;
    let fresh;
    try {
      fresh = afficher(D);
    } catch (e) {
      arretee(e);
      return;
    }
    if (ARRET) {
      ARRET = '';
      window.NEO.info = infoRendu();
      window.NEO.etatFrais();
    }
    if (window.ECLAIR && window.ECLAIR.arrets && window.ECLAIR.arrets.length) window.ECLAIR.surArret(); // ceux d'avant la lecture
    const [chBanque] = await Promise.all([lireBanque(), renvoyer()]);
    if ((await lireInbox(fresh)) || chBanque) await refaireAuCalme();
    suivreReponses();
  }
  // Ton dépôt n'a pas répondu. Panne de réseau ou de GitHub : tes derniers chiffres restent, et la page réessaie seule.
  // Jeton refusé : les chiffres quittent l'appareil, c'est ce que tu veux si tu l'as supprimé après une perte.
  function sansDepot(e) {
    const st = (e && e.status) || 0,
      panne = !st || e.panne,
      c = copieLocale();
    console.error(e);
    EN_VERIF = false;
    DEPOT_ERR = st ? whyGH(st, 'lire') : navigator.onLine === false || e instanceof TypeError ? 'pas de réseau' : 'données illisibles';
    if (panne)
      RENOUE = setTimeout(() => {
        if (!document.hidden) start();
      }, 60000);
    if (panne && c) {
      OUVERT = HORS_LIGNE = true;
      try {
        afficher(c);
      } catch (x) {
        arretee(x);
      }
      return;
    }
    if (panne) {
      showLock(
        "Rien n'est encore gardé sur cet appareil, et ton dépôt ne répond pas : " + DEPOT_ERR + ". Ton jeton n'y est pour rien.",
        true
      );
      return;
    }
    oublier(false);
    LOADED = '';
    OUVERT = false;
    showLock(
      st === 401
        ? "Ton jeton ne marche plus : GitHub le coupe au bout d'un an, ou dès que tu le supprimes. Crée-en un nouveau et colle-le ici."
        : "Ce jeton n'ouvre pas ton dépôt : " + DEPOT_ERR + '.'
    );
  }
  // Tes données viennent aussi de mails et de sites : un lien ne peut ouvrir qu'une page, un mail, un appel ou un fichier fabriqué ici, jamais lancer du code.
  const LIENS_OK = /^(https?|mailto|tel|sms|blob):$/;
  ['click', 'auxclick'].forEach((e) =>
    document.addEventListener(
      e,
      (ev) => {
        const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
        if (a && !LIENS_OK.test(a.protocol)) ev.preventDefault();
      },
      true
    )
  );
  // un nouveau jour recompte tout, tout de suite et même sans réseau : au réveil, jamais les chiffres d'hier
  const nouveauJour = () => {
    if (OUVERT && DERNIER && !DERNIER.D.sim && !DERNIER.D.today_override && DERNIER.today !== todayISO()) refresh();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !tok() || ($('app').hidden && !$('lockre'))) return;
    nouveauJour();
    start();
  });
  window.addEventListener('online', () => {
    if (!tok()) return;
    if (HORS_LIGNE || $('lockre')) start();
    else if (enAttente()) renvoyer().then((k) => k && refaireAuCalme()); // un message écrit dans un tunnel part dès la sortie
  });
  // une page laissée ouverte suit toute seule : un nouveau jour recompte tout, dix minutes sans lecture relisent ton dépôt
  setInterval(() => {
    if (document.hidden || !OUVERT || !DERNIER || DERNIER.D.sim) return;
    nouveauJour();
    if (Date.now() - LECTURE > 10 * 60000) start();
  }, 60000);
  if ('serviceWorker' in navigator && location.protocol === 'https:')
    navigator.serviceWorker
      .register('sw.js', {updateViaCache: 'none'})
      .then((r) => {
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) r.update().catch(() => {});
        });
      })
      .catch(() => {});
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (e) {}
  /* outils partagés avec plus.js (modules en plus, même moteur) */
  window.BUDGET = {
    $,
    postesFixes,
    ouvre,
    ouvreDes,
    jourOuvre,
    moisPaye,
    moisPayes,
    estPaye,
    rangPaye,
    paques,
    reglees,
    dues,
    quandDu,
    datePrevue,
    quandRec,
    manquant,
    dateEnv,
    posteDue,
    refuserLue,
    quandParti,
    renvoyer,
    enAttente,
    envoyerLot,
    deM,
    n,
    r2,
    eur,
    eur0,
    pct,
    esc,
    sum,
    todayISO,
    dt,
    addDays,
    diffDays,
    dim,
    nextM,
    prevM,
    wd,
    dayOf,
    fjs,
    fj,
    fjj,
    fm,
    fml,
    mdate,
    median,
    plural,
    min1,
    dec,
    hash,
    MOIS,
    MOISL,
    JOURS,
    JOURSL,
    TZ,
    COLORS,
    GROUPES,
    groupOf,
    PERSO,
    QUOTIDIEN,
    REVENUS,
    isInterne,
    autresComptes,
    autreBanque,
    kind,
    obligations,
    finDeMois,
    simuler,
    simDefaut,
    trajMin,
    creux,
    partIci,
    vieTenable,
    lineChart,
    stackChart,
    donut,
    spark,
    gauge,
    colorPct,
    pill,
    sources,
    row,
    det,
    opLine,
    onResize,
    dansVue,
    redessiner,
    vue: () => VIEW,
    tipShow,
    tipHide,
    kfmt,
    niceMax,
    merchant,
    clair,
    deMois,
    deN,
    queN,
    etListe,
    soldeLe,
    compteLe,
    moisNormal,
    payesPour,
    sansReponse,
    enTitre,
    dernierJour,
    parJourDit,
    parMois90,
    rythmeMois,
    horsEnveloppe,
    avanceFrais,
    envoyer,
    toast,
    bilanEnvoi,
    LS,
    gh,
    b64u,
    deb64u,
    direct,
    categories,
    route,
    iphone,
    installee,
    tok,
    refresh,
    refaireAuCalme,
    ageAt,
    DEPOT,
    retirerJeton,
    TOKEN_URL,
    auditSolde,
    refuse,
    rythmeHabituel,
    parEnseigne,
    ditRendu,
    BANQ,
    lireBanque,
    RETOUR_BQ,
    fdt,
    evId,
    partsClassique,
    suivreReponses,
    prochainPassage,
    avecPrix,
    preparer,
    plusBas,
    nomDu,
    parNom,
    nomsDe,
    decoupe,
    sorti,
    evLocal,
    modele: () => DERNIER,
    rejouer,
    delaiCarte,
    modeleLe,
    fileEnvois,
    suites,
    jugerAchat,
    jugerAchatLe,
    premierOui,
    verdictAchat,
    achatDuJour,
    achatRythme,
    joursDeBudget,
    partDuJour,
    prixMax,
    chances,
    sousZero,
    risqueDit,
    ecartBanque,
    surCompte,
    quiDit,
    banqueDit,
    banqueLe,
    ceSoirLa,
    quelleHeure,
    duAu,
    estSortie,
    joursSans,
    jourCompte,
    semaineType,
    dansLaSemaine,
    noteBanque,
    noteSoir,
    manque,
    SUR,
    infoRendu,
    versionServie,
    PROJETS,
    brut: () => RAW,
    start,
    acces: {lien: lienPerso, qr: qrHTML}
  };
  if (!window.NEO_ATTEND) start(); // sinon la coque donne le départ, une fois tous ses morceaux chargés
}
