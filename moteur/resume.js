'use strict';
/* Le résumé que lit ton widget iPhone.
   Une seule fabrique pour les deux qui l'écrivent : ton agent (tools/calc.js --resume → resume.json) et cette page, dès que tu changes
   quelque chose (→ widget.json, plus bas). Le widget montre donc toujours les chiffres d'ici, avec les mêmes mots. */
(function () {
  const B = () => window.BUDGET;
  const slug = (s) =>
    String(s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
  const jourDe = (t) => String(t || '').slice(0, 10);

  /* un jour : les chiffres de « Maintenant » */
  function jour(M) {
    const b = B(),
      F = M.fdm,
      S = b.suites(M),
      s0 = (S && F.scen.find((s) => s.id === 'hab')) || F.scen[0] || null,
      r0 = s0 && (M.rythme || []).find((r) => r.id === s0.id);
    // le point le plus bas de chaque suite possible d'ici la paye, en centimes : le widget recompte les chances après une dépense dictée
    const marges =
      S &&
      S.vie
        .map((l) => {
          let m = Infinity;
          for (let t = 0; t <= S.fin(0); t++) m = Math.min(m, S.connu[t] - l[t]);
          return Math.floor(m * 100 + 1e-6);
        })
        .sort((x, y) => x - y);
    const part = marges ? marges.filter((x) => x < 0).length / marges.length : null;
    const J = {
      date: M.today,
      jour: M.day,
      solde: M.solde,
      solde_banque: M.soldeBanque,
      solde_date: M.soldeDate,
      a_payer: F.tot,
      reste: F.reste,
      jours: F.jours,
      par_jour: F.parJour,
      paye: M.payDate,
      paye_au_plus_tot: M.payDateMin,
      jusqua: M.payJusqua, // « jusqu'à la paye du 5 janvier », « en attendant ta paye du 5 janvier »
      dici: M.payDici,
      paye_aujourdhui: M.payJour || undefined, // attendue aujourd'hui (ou depuis hier, sans nouvelles de ta banque) : ce qui manque dépend d'elle
      paye_dit: M.payJour ? M.payDit : undefined,
      // base = dépenses du quotidien du mois (la page en tire le rythme) : le widget y ajoute les dépenses dictées pas encore intégrées
      rythme: s0 && {
        id: s0.id,
        nom: s0.nom,
        par_jour: s0.parJour,
        a_la_paye: s0.soldePaye,
        base: r0 && s0.id !== 'hab' && r0.m === M.cur ? r0.base : null
      },
      etat:
        F.reste < 0
          ? 'rouge'
          : part != null
            ? part <= b.SUR
              ? 'vert'
              : part <= 0.35
                ? 'orange'
                : 'rouge'
            : s0 && s0.soldePaye < 0
              ? 'rouge'
              : s0 && s0.soldePaye < 30
                ? 'orange'
                : 'vert',
      risque: marges && {part, marges},
      prochains: F.list.slice(0, 6).map((o) => {
        // due aujourd'hui, et ta banque ne l'a pas encore vue : c'est aujourd'hui. Sa date est passée : je garde la vraie
        const x = {date: o.retard && o.prevu === M.today ? M.today : o.date, quoi: o.label, montant: o.montant};
        if (o.retard && o.prevu < M.today) x.prevu = o.prevu;
        return x;
      }),
      // l'alerte de ton agent qui sert encore ce jour-là
      alerte: (M.alertes || []).slice(0, 1).map((a) => ({niveau: a.niveau || 'info', message: String(a.message)}))[0] || null,
      notifs: notifs(M)
    };
    // muette depuis plus d'une paye : le reste d'alors ne veut plus rien dire, le solde si
    if (M.vieux) Object.assign(J, {vieux: true, vu_le: M.vuLe, silence: M.sansNouvelles, seul_solde: !!M.payPerdue || undefined});
    return J;
  }

  /* ce qui mérite de sonner ce jour-là. Le widget n'envoie chaque id qu'une fois : l'id change quand la nouvelle change, pas chaque matin. */
  function notifs(M) {
    const b = B(),
      F = M.fdm,
      L = [],
      dire = (id, titre, texte) => L.push({id, titre, texte}),
      demain = b.addDays(M.today, 1),
      p = M.payes[M.payes.length - 1];
    if (p && p.date >= b.addDays(M.today, -2) && p.date <= M.today)
      dire(
        'paye-' + b.moisPaye(p.date),
        'Paye arrivée : ' + (p.environ ? 'environ ' : '') + b.eur(p.montant),
        (p.reconnue ? 'Vue dans ton solde du ' + b.fj(p.vuLe) : 'Reçue le ' + b.fj(p.date)) + '. Ton plan de la paye est dans ta page.'
      );
    // les alertes urgentes de ton agent, tant qu'elles servent
    (M.alertes || [])
      .filter((a) => a.niveau === 'urgent')
      .slice(0, 3)
      .forEach((a) =>
        dire(
          'alerte-' + (a.id || slug(a.message)),
          'Alerte de ton agent',
          a.message.length > 220 ? a.message.slice(0, 219) + '…' : a.message
        )
      );
    if (M.vieux) {
      dire(
        'muet-' + M.vuLe,
        'Ta banque ne dit plus rien',
        'Rien reçu depuis le ' + b.fj(M.vuLe) + '. Donne ton solde sur ta page : tous tes chiffres repartent justes.'
      );
      return L; // sans nouvelles, le reste n'est plus sûr : une seule chose à faire
    }
    if (M.payRetard > 0)
      dire(
        'paye-retard-' + M.payMois,
        "Ta paye n'est pas arrivée",
        'Attendue au plus tard le ' + b.fjj(M.payPrevue) + '. Si elle est sur ton compte, donne ton solde sur ta page.'
      );
    if (M.solde < 100) {
      const S = (M.D.soldes || []).slice().sort((x, y) => (jourDe(x.date) + (x.heure || '') < jourDe(y.date) + (y.heure || '') ? 1 : -1));
      let debut = M.soldeDate || M.today;
      for (const s of S) {
        if (b.n(s.solde) >= 100) break;
        debut = s.date;
      }
      dire(
        'solde-bas-' + jourDe(debut),
        'Solde sous 100 € : ' + b.eur(M.solde),
        b.surCompte(M).replace(/^./, (x) => x.toUpperCase()) +
          ', le ' +
          b.fj(jourDe(M.soldeDate || M.today)) +
          '. Pour vivre ' +
          M.payJusqua +
          ' : ' +
          b.eur(F.reste) +
          '.'
      );
    }
    // le jour de la paye, ce qui tombe demain compte déjà et elle, pas encore : ce n'est pas une alerte tant qu'elle n'est pas en retard
    if (F.reste < 0 && !(M.payAttendue && !M.payRetard))
      dire(
        'reste-negatif-' + M.payMois + '-' + Math.ceil(-F.reste / 50),
        "Tu ne tiens pas jusqu'à la paye",
        'Une fois payé ce qui doit tomber, il manque ' + b.eur(-F.reste) + ' ' + M.payDici + '.'
      );
    F.list.forEach((o) => {
      if (o.retard) {
        if (b.diffDays(o.prevu, M.today) >= 2)
          dire(
            'pas-passe-' + o.prevu + '-' + slug(o.label),
            'Pas encore passé : ' + o.label,
            b.eur(o.montant) + ' prévus le ' + b.fj(o.prevu) + ". Je les garde de côté. Si c'est déjà réglé, dis-le sur ta page."
          );
      } else if (o.date === demain && (o.montant >= 20 || o.type === 'dette' || o.type === 'echeance'))
        dire(
          'demain-' + o.date + '-' + slug(o.label),
          'Demain : ' + o.label,
          b.eur(o.montant) + " doivent passer demain. C'est déjà compté dans ton reste (" + b.eur(F.reste) + ').'
        );
    });
    return L;
  }

  /* de quoi rejouer au centime une dépense dictée à Siri que ni ton agent ni ta page n'ont encore vue */
  function rejeu(M) {
    const b = B(),
      D = M.D,
      T = (D.transactions || []).filter((t) => !t.reconnue),
      saisie = (t) => t.source === 'page' || t.provisoire || t.vue;
    return {
      quotidien: b.QUOTIDIEN.slice(),
      traites: (D.inbox_traites || []).slice(-300),
      mois_clos: (D.historique || []).map((h) => String(h.mois)),
      prov: M.audit && M.audit.explique ? {mode: 'audit'} : {mode: 'solde', depuis: jourDe(M.soldeDate)},
      banque_recente: T.filter((t) => !saisie(t) && String(t.date || '') >= b.addDays(M.today, -45)).map((t) => ({
        date: jourDe(t.date),
        montant: b.n(t.montant)
      })),
      provisoires: T.filter(saisie).map((t) => {
        const x = {id: t.id || '', date: jourDe(t.date), montant: b.n(t.montant), categorie: t.categorie || 'À identifier'};
        if (t.vue) x.vue = 1; // ton solde l'a déjà montrée : la retirer ne te rend pas l'argent
        return x;
      }),
      // ce que ton solde a montré sans le détail : une dépense dictée après coup y est peut-être déjà comprise
      lues: M.ops
        .filter((o) => o.reconnue && o.montant < 0 && o.date >= b.addDays(M.today, -45))
        .map((o) => ({du: o.entre || o.date, au: o.vuLe || o.date, montant: r2(-o.montant), reste: o.reconnue === 'reste' ? 1 : 0}))
    };
  }
  const r2 = (x) => Math.round(x * 100) / 100;

  /* ---------- ce que la page écrit elle-même (widget.json) ----------
     Tu donnes ton solde, tu notes une dépense, tu dis « payée autrement » : ton agent ne le verra qu'à son prochain passage, et le widget
     ne saurait pas tout refaire seul. La page dépose donc ses propres chiffres dans ton dépôt privé, pour aujourd'hui et pour demain.
     Dès que ton agent publie, son résumé est plus neuf : le widget revient à lui. */
  const ARGENT = /^(depense|annule|categorie|solde|releve|ticket|echeance)$/;
  let attente = 0,
    sha = '';
  // ce que la page sait de plus que ton agent, en une ligne ; rien de plus, rien à écrire
  function enPlus(M) {
    const reg = ((window.BUDGET_PLUS_API || {}).REG || {}).d || {},
      refus = (reg.quand || {}).pas || '',
      E = (M.D.events || []).filter((e) => ARGENT.test(e.type)).map((e) => e.id);
    if (!E.length && !(Date.parse(refus) > Date.parse(M.D.generated_at))) return '';
    return [M.D.generated_at, M.today, refus].concat(E.sort()).join('|');
  }
  function pourLeWidget(M) {
    const b = B(),
      R = rejeu(M);
    return {
      v: 3,
      de: 'page',
      base: M.D.generated_at || '', // la publication de ton agent sur laquelle ces chiffres s'appuient
      le: new Date().toISOString(),
      envois: (M.D.events || []).map((e) => e.id), // déjà comptés : le widget ne les ajoute pas une deuxième fois
      jours: [jour(M), jour(b.modeleLe(b.addDays(M.today, 1)))],
      prov: R.prov,
      banque_recente: R.banque_recente,
      provisoires: R.provisoires,
      lues: R.lues
    };
  }
  async function ecrire() {
    const b = B(),
      M = window.__M,
      dit = M && enPlus(M),
      ou = '/contents/widget.json';
    if (!dit || b.LS.get('budget-widget', '') === dit) return;
    const W = pourLeWidget(M);
    for (let essai = 0; essai < 3; essai++) {
      try {
        if (!sha || essai) {
          const r = await b.gh(ou + '?ref=' + b.DEPOT.branch);
          if (!r.ok && r.status !== 404) return;
          sha = r.ok ? (await r.json()).sha : '';
        }
        const corps = {message: 'Résumé du widget, écrit par la page', content: b.b64u(JSON.stringify(W)), branch: b.DEPOT.branch};
        if (sha) corps.sha = sha;
        const r = await b.gh(ou, {method: 'PUT', body: JSON.stringify(corps), keepalive: true});
        if (r.ok) {
          sha = ((await r.json()).content || {}).sha || '';
          b.LS.set('budget-widget', dit);
          window.RESUME.ecrit = W;
          if (window.BUDGET_PLUS5_API) window.BUDGET_PLUS5_API.revoir();
          return;
        }
        if (r.status !== 409 && r.status !== 422) return; // ton jeton ou GitHub : le widget refera ses comptes seul, comme avant
      } catch (e) {
        return; // pas de réseau : au prochain affichage
      }
    }
  }
  const deposer = () => {
    clearTimeout(attente);
    attente = 0;
    return B().fileEnvois(ecrire);
  };
  // après chaque affichage : deux secondes et demie de calme, puis j'écris (dix dépenses notées d'affilée ne font qu'une écriture)
  function suivre(M) {
    const b = B();
    clearTimeout(attente);
    attente = 0;
    if (!b.direct() || b.infoRendu().horsLigne) return;
    const dit = enPlus(M);
    if (dit && b.LS.get('budget-widget', '') !== dit) attente = setTimeout(deposer, 2500);
  }
  document.addEventListener('visibilitychange', () => {
    if (attente && document.visibilityState === 'hidden') deposer();
  });

  window.RESUME = {jour, rejeu, slug, suivre, pourLeWidget, ecrit: null};
})();
