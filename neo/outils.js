'use strict';
/* « Réglages rapides » : tout ce que les boutons ronds font sans le dire, avec leur nom et leur effet.
   Sur un téléphone, l'en-tête ne garde que l'œil et ce bouton ; un outil en marche (les heures, le son) reste visible en haut, à un doigt de l'arrêt.
   Chaque ligne appuie sur le vrai bouton : il n'y a qu'une seule façon de faire, donc jamais deux états différents. */
(function () {
  const NEO = window.NEO,
    $ = (id) => document.getElementById(id);
  const presser = (id) => $(id) && $(id).click();
  const allume = (id) => !!$(id) && $(id).getAttribute('aria-pressed') === 'true';

  const regle = (act, on, titre, note) =>
    '<button type="button" class="co-regle" role="switch" data-act="' +
    act +
    '" aria-checked="' +
    !!on +
    '"><span><b>' +
    titre +
    '</b><small>' +
    note +
    '</small></span><i></i></button>';
  const contenu = () =>
    regle('ou-cacher', NEO.pref.discret, 'Cacher les montants', 'Tout devient flou. Un doigt posé sur un montant le montre.') +
    regle('ou-depart', NEO.pref.depart, 'Les cacher à chaque ouverture', "La page s'ouvre toujours floue.") +
    (NEO.heures
      ? regle('ou-heures', NEO.heures.actif(), 'Tout voir en heures de travail', 'Chaque prix devient le temps que tu passes à le gagner.')
      : '') +
    ($('n-son')
      ? regle('ou-son', allume('n-son'), 'Le son de ton argent', 'Le vent se lève ou se calme selon ton compte, et une note par paiement.')
      : '') +
    regle(
      'ou-anime',
      !NEO.reduit,
      'Décors animés',
      NEO.freine && NEO.reduit
        ? 'Coupé tout seul : cet appareil mettait trop de temps à dessiner la ville.'
        : 'La ville vit toute seule : camionnettes, nuages, lumières. Coupé, la page consomme moins de batterie.'
    ) +
    (NEO.tiroirs && NEO.tiroirs.etroit()
      ? regle(
          'ou-deplie',
          !NEO.pref.deplie,
          'Ranger les cartes en tiroirs',
          'Un nom et un chiffre par carte ; elle se déplie sous ton doigt.'
        )
      : '') +
    '<div class="n-liste ou-l">' +
    ($('n-bureau')
      ? NEO.ligne('Mode bureau', '', {sous: "Plein écran : ta ville, l'heure et ton chiffre écrits en fenêtres allumées", act: 'ou-bureau'})
      : '') +
    NEO.ligne('Comment lire cette page', '', {sous: 'Ce que veulent dire les tours, le ciel et les couleurs', act: 'ou-aide'}) +
    NEO.ligne('Les mots compliqués', '', {sous: 'Médiane, brut, découvert… expliqués avec tes chiffres', act: 'mots'}) +
    NEO.ligne('La lampe', '', {sous: 'Écran noir : seul ce qui est sous ton doigt se voit', act: 'lampe'}) +
    NEO.ligne('Un autre appareil', '', {sous: 'Ouvrir ta page sur un autre téléphone ou ordinateur', act: 'ou-acces'}) +
    NEO.ligne('Chercher ou aller partout', '', {sous: 'Un mot, un écran, une opération, une piste', act: 'ou-chercher'}) +
    '</div>';
  function ouvrir() {
    NEO.feuille({
      id: 'outils',
      titre: 'Réglages rapides',
      html: contenu(),
      apres: (c, retour) => {
        if (retour) c.innerHTML = contenu();
      }
    });
  }
  const bascule = (id, lire) => (b) => {
    presser(id);
    b.setAttribute('aria-checked', String(!!lire()));
  };
  Object.assign(NEO.ACTES, {
    outils: ouvrir,
    'ou-cacher': bascule('n-oeil', () => NEO.pref.discret),
    'ou-depart': (b) => NEO.ACTES['lp-depart'](b),
    'ou-heures': bascule('n-heures', () => NEO.heures.actif()),
    'ou-son': bascule('n-son', () => allume('n-son')),
    'ou-anime': (b) => {
      NEO.pref.anime = !!NEO.reduit;
      NEO.freine = false;
      NEO.ls('neo-pref', NEO.pref);
      NEO.animer(NEO.pref.anime);
      b.setAttribute('aria-checked', String(NEO.pref.anime));
    },
    'ou-bureau': () => NEO.ACTES.bureau(),
    'ou-aide': () => $('n-aide').onclick(),
    'ou-acces': () => NEO.acces.ouvrir(),
    'ou-chercher': () => NEO.fermer(() => NEO.demander())
  });
  const b = $('n-plus');
  if (b) {
    b.innerHTML = NEO.svg(
      '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>',
      22
    );
    b.onclick = ouvrir;
  }
  NEO.outils = {ouvrir};
})();
