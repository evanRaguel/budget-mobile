'use strict';
/* Lot 5 de ta page budget : ton iPhone (widget d'écran d'accueil et d'écran verrouillé, Siri, notifications, briefing de 7 h).
   Le widget est un script Scriptable (widget/budget-widget.js) qui lit resume.json (écrit par ton agent) et widget.json (déposé par cette
   page dès que tu changes quelque chose, moteur/resume.js) dans ton dépôt privé : les chiffres de
   l'onglet Aujourd'hui calculés par app.js au moment où ton agent publie. Cette carte explique l'installation et vérifie
   que le widget et cette page affichent les mêmes chiffres. */
(() => {
  const PLUS = (window.BUDGET_PLUS = window.BUDGET_PLUS || []);
  let B = null,
    A = null,
    CODE = '',
    RES = null,
    RES_PAGE = null,
    RES_AT = 0,
    RES_ERR = '';
  const $ = (id) => document.getElementById(id);
  const SCRIPTABLE = 'https://apps.apple.com/fr/app/scriptable/id1405459188';

  const CSS5 = `
.st5 li{margin:7px 0;line-height:1.5}
.st5 b{font-weight:650}
.st5 code,.kw5{background:var(--soft);border:1px solid var(--line);border-radius:6px;padding:1px 6px;font-size:14px}
.st5 .lnk{display:inline-flex;align-items:center;min-height:44px;padding:0 8px}
.st5 a{color:#1f6fd1;font-weight:600}
@media(prefers-color-scheme:dark){.st5 a{color:#8bbcff}}
.ok5{color:var(--g)}
.ko5{color:var(--bad,#d64545)}
.code5{width:100%;min-height:90px;font:16px ui-monospace,Menlo,monospace;margin-top:8px}
`;
  function styles5() {
    if ($('plus5-css')) return;
    const s = document.createElement('style');
    s.id = 'plus5-css';
    s.textContent = CSS5;
    document.head.appendChild(s);
  }

  async function lireCode() {
    if (CODE) return CODE;
    try {
      const r = await fetch('widget/budget-widget.js', {cache: 'no-store'});
      if (r.ok) CODE = await r.text();
    } catch (e) {}
    return CODE;
  }
  async function lireResume() {
    if (!B.direct()) {
      RES_ERR = 'pas de jeton sur cet appareil';
      return null;
    }
    if (RES && Date.now() - RES_AT < 120000) return RES;
    try {
      const r = await B.gh('/contents/resume.json?ref=' + B.DEPOT.branch, null, null, true);
      if (r.status === 404) {
        RES_ERR = 'pas encore publié';
        return null;
      }
      if (!r.ok) {
        RES_ERR = 'erreur GitHub ' + r.status;
        return null;
      }
      RES = JSON.parse(await r.text());
      const p = await B.gh('/contents/widget.json?ref=' + B.DEPOT.branch, null, null, true);
      RES_PAGE = p.ok ? JSON.parse(await p.text()) : null;
      RES_AT = Date.now();
      RES_ERR = '';
      return RES;
    } catch (e) {
      RES_ERR = 'pas de réseau';
      return null;
    }
  }
  const hm = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? '?' : B.quelleHeure(d);
  };

  // le même choix que le widget : les chiffres déposés par cette page tant qu'ils s'appuient sur la dernière publication de ton agent,
  // les siens sinon
  function montre(M, R, W) {
    const jour = (x) => ((x && x.jours) || []).find((j) => j.date === M.today),
      p = W && String(W.base) >= String(R.genere) && jour(W);
    if (p) return {J: p, le: W.le};
    return jour(R) ? {J: jour(R), le: R.genere, agent: true} : null;
  }
  // le widget et la page : mêmes chiffres ?
  function coherence(M, R, W) {
    W = W || (window.RESUME && window.RESUME.ecrit) || RES_PAGE;
    if (!R)
      return (
        '<p class="note">Résumé du widget : ' +
        B.esc(RES_ERR || 'lecture en cours…') +
        (RES_ERR === 'pas encore publié' ? ' : il arrive au prochain passage de ton agent (à h 27).' : '.') +
        '</p>'
      );
    const V = montre(M, R, W);
    if (!V)
      return (
        '<p class="note ko5">Le résumé du widget date du ' +
        B.esc(B.fj(String(R.genere).slice(0, 10))) +
        " : ton agent ne l'a pas refait depuis. Le widget l'affiche avec un ⚠︎.</p>"
      );
    const J = V.J,
      F = M.fdm,
      s0 = (J.rythme && F.scen.find((s) => s.id === J.rythme.id)) || null,
      ok = J.reste === F.reste && J.par_jour === F.parJour && (!s0 || !J.rythme || J.rythme.a_la_paye === s0.soldePaye);
    if (ok)
      return (
        '<p class="ok5"><b>✓ Widget et page : mêmes chiffres au centime</b> (' +
        B.eur(J.reste) +
        ', ' +
        B.eur(J.par_jour) +
        ' par jour, ' +
        (V.agent ? 'publiés par ton agent à ' : 'déposés par ta page à ') +
        hm(V.le) +
        ').</p>'
      );
    // pas les mêmes chiffres, et pas la même publication : dire laquelle est la plus vieille, et ce qui la mettra à jour
    const vieux = V.agent ? Date.parse(R.genere) - Date.parse(M.D.generated_at) : 0;
    if (vieux > 0) return '<p class="note">Le résumé du widget est plus récent que cette page : recharge-la pour comparer.</p>';
    // tu viens de changer quelque chose : la page le dépose pour le widget dans les secondes qui suivent
    if ((M.D.events || []).length)
      return (
        '<p class="note">Le widget montre encore ' +
        B.eur(J.reste) +
        ' (' +
        hm(V.le) +
        '). Cette page lui dépose tes derniers changements : ' +
        B.eur(F.reste) +
        ', ' +
        B.eur(F.parJour) +
        ' par jour.</p>'
      );
    if (vieux < 0) {
      const le = B.fdt(R.genere),
        ici = B.fj(M.today) + ' à ';
      return (
        '<p class="note">Le widget montre encore ' +
        B.eur(J.reste) +
        ', le chiffre ' +
        (le.indexOf(ici) === 0 ? 'de ' + le.slice(ici.length) : 'du ' + le) +
        '. Tes données ont changé depuis : ton agent refait le résumé du widget à sa prochaine mise à jour.</p>'
      );
    }
    return (
      '<p class="ko5"><b>Écart entre le widget et la page</b> : widget ' +
      B.eur(J.reste) +
      ' (' +
      B.eur(J.par_jour) +
      '/jour), page ' +
      B.eur(F.reste) +
      ' (' +
      B.eur(F.parJour) +
      '/jour). Ton agent le corrige au prochain passage.</p>'
    );
  }
  // la page vient de déposer ses chiffres : la carte le dit tout de suite
  function revoir() {
    const c = $('p5-coh');
    if (c && RES && window.__M) c.innerHTML = coherence(window.__M, RES);
  }

  function render5(M) {
    const el = A.card('agent', 'p5-iphone', {wide: true, after: '#canal'});
    const tok = B.tok();
    let h = '<h2>Ton iPhone : widget, Siri et briefing de 7 h</h2>';
    h +=
      "<p>Tes chiffres d'Aujourd'hui sur ton écran d'accueil et ton écran verrouillé, « Dis Siri, combien il me reste ? », « Dis Siri, j'ai dépensé… » et ton budget lu à 7 h. Le tout passe par <b>Scriptable</b>, une appli gratuite, et ton dépôt privé : rien d'autre.</p>";
    h += '<div id="p5-coh">' + coherence(M, RES) + '</div>';
    let s1 = '<ol class="st5">';
    s1 +=
      '<li>Installe <a href="' +
      SCRIPTABLE +
      '" target="_blank" rel="noopener">Scriptable sur l\'App Store</a> (gratuit, sans compte).</li>';
    s1 +=
      '<li>Touche <button type="button" id="p5-code">Copier le code du widget</button>. Dans Scriptable, touche <b>+</b> en haut à droite, colle le code, puis touche le titre en haut et renomme le script <b>Budget</b> (ce nom sert à Siri et au bouton « + Dépense »). Touche OK.</li>';
    s1 +=
      '<li>Touche le script <b>Budget</b> pour le lancer : il demande ton jeton. ' +
      (tok
        ? 'Touche <button type="button" id="p5-tok">Copier mon jeton</button> puis colle-le dans Scriptable.'
        : "<b>Ton jeton n'est pas sur cet appareil</b> : ouvre cette page sur ton iPhone avec le QR code de ton PC (carte du haut), puis copie-le d'ici.") +
      " Il est rangé dans le trousseau de l'iPhone ; ne le colle nulle part ailleurs. Autorise les notifications quand iOS le demande.</li>";
    s1 += '</ol><div id="p5-out" class="note"></div>';
    let s2 = '<ol class="st5">';
    s2 +=
      "<li><b>Écran d'accueil</b> : appui long sur un espace vide, <b>Modifier</b> → <b>Ajouter un widget</b>, cherche <b>Scriptable</b>, choisis petit, moyen ou grand, puis <b>Ajouter le widget</b>. Appui long sur le widget → <b>Modifier le widget</b> → Script : <b>Budget</b>.</li>";
    s2 +=
      "<li><b>Écran verrouillé</b> : appui long sur l'écran verrouillé → <b>Personnaliser</b> → écran verrouillé → touche la zone sous l'heure → <b>Scriptable</b> (rond ou rectangle). Touche le widget ajouté → Script : <b>Budget</b>. Pour la ligne au-dessus de l'heure, touche la date et choisis Scriptable.</li>";
    s2 +=
      "<li>Petit : ce que tu peux dépenser par jour jusqu'à la paye et le total. Moyen : en plus, les 3 prochains prélèvements, ta fin de mois à ton rythme et un bouton <b>+ Dépense</b>. Grand : en plus, ton compte découpé en « déjà promis » et « pour vivre », et l'alerte la plus importante de ton agent. Toucher le widget ouvre cette page.</li>";
    s2 += '</ol>';
    let s3 = '<ol class="st5">';
    s3 +=
      '<li><b>« Combien il me reste ? »</b> : appli <b>Raccourcis</b> → <b>+</b> → <b>Ajouter une action</b> → cherche <b>Scriptable</b> → <b>Run Script</b>. Script : <b>Budget</b>, Parameter : tape <span class="kw5">reste</span>. Ajoute l\'action <b>Afficher le résultat</b>. Nomme le raccourci <b>Combien il me reste</b>. Puis : « Dis Siri, combien il me reste ».</li>';
    s3 +=
      "<li><b>« J'ai dépensé… »</b> : nouveau raccourci → action <b>Dicter le texte</b> (langue : français) → action Scriptable <b>Run Script</b>, Script : <b>Budget</b>, Parameter : touche le champ et choisis la variable <b>Texte dicté</b> → <b>Afficher le résultat</b>. Nomme-le <b>J'ai dépensé</b>. Puis : « Dis Siri, j'ai dépensé », et quand il écoute : « 12 euros de tabac », « 8 euros 50 de pain hier », « 30 euros d'essence ». Siri te répète le montant, la catégorie et ton nouveau reste. Erreur de dictée : « Dis Siri, j'ai dépensé », puis « annule ».</li>";
    s3 +=
      "<li><b>Donner ton solde</b> : le même raccourci, et tu dis « mon solde est de 950 euros ». Utile les jours où ta banque n'envoie rien : tes chiffres repartent de là.</li>";
    s3 +=
      '<li>Les dépenses dictées arrivent dans ton dépôt comme celles de cette page : comptées tout de suite (widget et page), intégrées par ton agent au passage suivant, puis rapprochées de ta banque.</li>';
    s3 += '</ol>';
    let s4 = '<ol class="st5">';
    s4 += "<li>Sans rien faire : une <b>notification à 7 h</b> avec ce qu'il te reste, par jour, et ce qui tombe dans la journée.</li>";
    s4 +=
      '<li>Lu à voix haute : Raccourcis → <b>Automatisation</b> → <b>+</b> → <b>Heure de la journée</b>, 7:00, Quotidien, <b>Exécuter immédiatement</b> → nouveau raccourci → <b>Run Script</b> (Script : Budget, Parameter : <span class="kw5">briefing</span>) → action <b>Énoncer le texte</b> avec le résultat. La notification de 7 h s\'arrête alors toute seule (pas de doublon).</li>';
    s4 += '</ol>';
    const s5 =
      "<p class=\"note\">« Paye arrivée », « Ta paye n'est pas arrivée », « Solde sous 100 € », « Tu ne tiens pas jusqu'à la paye », chaque prélèvement de plus de 20 € la veille, une somme prévue qui n'est pas passée, « Ta banque ne dit plus rien » après trois jours de silence, les alertes urgentes de ton agent, et « chiffres pas remis à jour » si une mise à jour prévue n'a rien publié. Chacune n'arrive qu'une fois. iOS rafraîchit le widget quand il veut (souvent toutes les 15 à 30 minutes) : une notification arrive au rafraîchissement qui suit la mise à jour de ton agent, pas à la seconde.</p>" +
      '<p class="note">Mise à jour du script : une notification te prévient ; ensuite Scriptable → Budget → « Mettre à jour le script ». Dans Scriptable, le menu du script permet aussi de voir chaque widget, d\'ajouter une dépense, d\'annuler la dernière et de couper la notification de 7 h.</p>';
    h +=
      B.det('<b>1. Installer le script</b>', '5 min, une fois', s1, true) +
      B.det('<b>2. Les widgets</b>', 'accueil et verrouillé', s2) +
      B.det('<b>3. Siri</b>', '2 raccourcis', s3) +
      B.det('<b>4. Ton budget à 7 h</b>', 'notification ou voix', s4) +
      B.det('<b>Les notifications</b>', '', s5);
    el.innerHTML = h;
    const out = $('p5-out');
    const copier = (txt, ok) => {
      if (!txt) {
        out.textContent = "Rien à copier pour l'instant (réseau ?). Réessaie dans un instant.";
        return;
      }
      const fin = () => {
        out.innerHTML = '<span class="ok5">' + ok + '</span>';
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(fin, () => secours(txt));
          return;
        }
      } catch (e) {}
      secours(txt);
    };
    const secours = (txt) => {
      out.innerHTML =
        'Copie automatique refusée par le navigateur : touche le cadre, « Tout sélectionner », puis « Copier ».<textarea class="code5" readonly></textarea>';
      const t = out.querySelector('textarea');
      t.value = txt;
      t.focus();
      t.select();
    };
    const bc = $('p5-code');
    if (bc)
      bc.onclick = () =>
        copier(CODE, 'Code copié (' + Math.round(CODE.length / 1024) + ' Ko) : colle-le dans un nouveau script Scriptable.');
    const bt = $('p5-tok');
    if (bt)
      bt.onclick = () =>
        copier(B.tok(), "Jeton copié : colle-le dans Scriptable, puis copie autre chose pour l'effacer du presse-papiers.");
  }

  // une seule carte, dans l'écran « Discussion et réglages »
  async function run5(M, v) {
    B = window.BUDGET;
    A = window.BUDGET_PLUS_API;
    if (!B || !A || !M || (v && v !== 'agent')) return;
    styles5();
    try {
      render5(M);
    } catch (e) {
      console.error('plus5', e);
      return;
    }
    lireCode();
    await lireResume();
    const c = $('p5-coh');
    if (c) c.innerHTML = coherence(M, RES);
  }
  PLUS.push(run5);
  window.BUDGET_PLUS5_API = {coherence, lireResume, revoir};
  if (window.__M && window.BUDGET_PLUS_API) run5(window.__M);
})();
