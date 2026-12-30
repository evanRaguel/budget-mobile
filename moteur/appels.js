'use strict';
/* Le simulateur d'appel : des conversations à embranchements pour t'entraîner avant le vrai coup de fil.
   Tes chiffres et les règles citées sont vrais. Les répliques d'en face sont imaginées d'après les arguments habituels ; un montant imaginé s'écrit [[entre crochets doubles]].
   Un nœud = {d: ce qu'on te dit, c: [ce que tu peux répondre]} ; une réponse = {t, q: 0 à 2, p: pourquoi, v: nœud suivant, f: points obtenus, g: gains, h: humeur}. */
(function () {
  const B = () => window.BUDGET,
    A = () => window.BUDGET_PLUS_API;
  const E = (v) => B().eur0(v),
    jour = (d) => B().fj(d),
    jma = (d) => jour(d) + ' ' + String(d).slice(0, 4);
  const ima = (v) => '[[' + E(v) + ']]';
  const SOURCES = {
    arcep: [
      "Arcep : partir pendant l'engagement",
      'https://www.arcep.fr/mes-demarches-et-services/consommateurs/fiches-pratiques/quelles-sont-les-conditions-et-consequences-de-la-resiliation-du-contrat-par-le-consommateur.html'
    ],
    numero: [
      'Arcep : garder son numéro',
      'https://www.arcep.fr/mes-demarches-et-services/consommateurs/fiches-pratiques/comment-conserver-mon-numero-fixe-ou-mobile-lors-dun-changement-doperateur.html'
    ],
    unan: ["Service-public : changer d'assurance auto après un an", 'https://www.service-public.gouv.fr/particuliers/vosdroits/F2659'],
    precis: [
      "Columbia : un chiffre précis pèse plus qu'un chiffre rond",
      'https://business.columbia.edu/press-release/cbs-press-releases/new-research-shows-asking-precise-not-round-number-during'
    ],
    decouvert: ['Service-public : demander un découvert', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F31423'],
    fourchette: [
      'Columbia : demander une fourchette vers le haut',
      'https://business.columbia.edu/insights/chazen-global-insights/anchor-negotiation-two-points-may-be-better-one'
    ]
  };
  const piste = (M, id) => (window.PISTES ? window.PISTES.trouver(M, id) : null),
    vive = (p) => !!p && /faire|encours|plustard|attente/.test(p.statut);
  // le nom de ton opérateur, de ton assureur et de ta banque : dans ta fiche privée, jamais dans ce fichier
  const nom = (k, sinon) => (B().PERSO && B().PERSO[k]) || sinon || '';
  // la page que cite une de tes fiches de veille : [titre, adresse]
  const page = (p, titre) => (p && p.lien ? [titre, p.lien] : null);
  const chiffres = (t) => String(t || '').replace(/[^\d+]/g, '');

  /* ---------- ton opérateur ---------- */
  function operateur(M) {
    const O = A().forfaitGain(M),
      p = piste(M, 'free-caraibe'),
      d = (p && p.donnees) || {},
      box = piste(M, 'box'),
      lb = box && vive(box) && box.donnees.penalite ? box.donnees : null,
      rem = B().n(d.remise),
      ecart = O.prix - O.free,
      an = rem * 12,
      h = p && (p.etapes.find((x) => x.horaires) || {});
    if (!p || !(rem > 0)) return null;
    const lui = nom('operateur'),
      offre = d.concurrent_go ? d.concurrent_go + ' Go' : 'un forfait',
      quandRem = d.remise_finie_le ? 'le ' + jour(d.remise_finie_le) : 'sans prévenir',
      sortie = Math.round(O.tel);
    const N = {
      accueil: {
        d: [
          'Bonjour, service client' + (lui && ' ' + lui) + ', je vous écoute.',
          (lui ? lui + ' bonjour' : 'Bonjour') + '. Que puis-je faire pour vous ?'
        ],
        c: [
          {
            t:
              'Bonjour. Deux questions : combien je dois si je pars maintenant, et pourquoi ma facture a pris ' +
              E(rem) +
              ' ' +
              quandRem +
              ' ?',
            q: 2,
            p: 'Deux demandes précises, avec une date. En face, on comprend tout de suite que tu as fait tes comptes.',
            v: 'verif'
          },
          {
            t: 'Bonjour, je trouve mon forfait trop cher.',
            q: 1,
            p: "C'est vrai, mais vague : on va te proposer un gadget au lieu d'un prix.",
            v: 'cher'
          },
          {
            t: 'Je veux résilier tout de suite.',
            q: 0,
            p: "Trop tôt. Tu ne connais pas encore le prix de sortie, et tu n'as plus rien à négocier.",
            v: 'resilier',
            h: -1
          }
        ]
      },
      verif: {
        d:
          'Je regarde… Vous êtes à ' +
          B().eur(O.prix) +
          ' par mois. La remise de ' +
          E(rem) +
          " allait avec votre box : elle s'est arrêtée en même temps.",
        c: [
          {
            t: 'Je comprends. Le service est le même et je paie ' + E(rem) + ' de plus. Que pouvez-vous faire pour que je reste ?',
            q: 2,
            p: "Tu ne contestes pas la règle, tu demandes un geste : c'est ce qu'un conseiller a le droit de faire.",
            v: 'offre1',
            f: ['remise']
          },
          {
            t: "D'accord. Et si je pars maintenant, combien exactement ? Forfait et téléphone séparés, s'il vous plaît.",
            q: 2,
            p: 'La question qui compte le plus : sans ce montant, tu ne peux rien décider.',
            v: 'sortie'
          },
          {
            t: "C'est du vol !",
            q: 0,
            p: "La personne au bout du fil n'a pas choisi la règle. Tu perds la seule qui peut t'aider.",
            v: 'tension',
            h: -2
          }
        ]
      },
      cher: {
        d: 'Je comprends. Je peux vous ajouter 20 Go pour le même prix.',
        c: [
          {
            t:
              "Je n'ai pas besoin de plus de Go, j'ai besoin de payer moins. Ma remise de " +
              E(rem) +
              ' a disparu ' +
              quandRem +
              ' : pouvez-vous la remettre ?',
            q: 2,
            p: 'Tu ramènes la conversation sur le prix, avec un montant.',
            v: 'offre1',
            f: ['remise']
          },
          {
            t: 'Et si je pars maintenant, je dois combien ?',
            q: 2,
            p: 'Bonne sortie du piège : tu reprends la main avec la vraie question.',
            v: 'sortie'
          },
          {
            t: 'Ah oui, pourquoi pas.',
            q: 0,
            p: "Tu viens d'appeler pour payer moins, et tu raccroches avec des Go en plus et le même prix.",
            v: 'rien'
          }
        ]
      },
      resilier: {
        d: "Vous êtes engagé jusqu'au " + jma(O.fin) + '. Partir maintenant entraîne des frais.',
        c: [
          {
            t: "Justement, donnez-moi le montant exact. J'ai passé 12 mois d'engagement : pour le forfait, c'est au plus 20 % de ce qui reste, c'est bien ça ?",
            q: 2,
            p: "La règle de l'Arcep, dite calmement. Ça change le ton de l'appel.",
            v: 'sortie'
          },
          {t: 'Combien ?', q: 1, p: "La bonne question, mais tu laisses l'autre choisir ce qu'il te dit et ce qu'il oublie.", v: 'sortie'},
          {
            t: "Bon, j'attends avril alors.",
            q: 0,
            p: 'Tu renonces sans avoir le chiffre. Attendre avril coûte ' + E(ecart) + ' par mois.',
            v: 'rien'
          }
        ]
      },
      sortie: {
        d: 'Pour le forfait, 20 % des mensualités restantes : environ ' + ima(sortie) + '. Et il reste des mensualités pour le téléphone.',
        f: ['sortie'],
        c: [
          {
            t: "Combien pour le téléphone, et jusqu'à quelle date ? Pouvez-vous m'envoyer ces deux montants par écrit ?",
            q: 2,
            p: 'Le détail, la date et une trace. Demain, un autre conseiller ne pourra pas te dire autre chose.',
            v: 'detail',
            f: ['fin', 'ecrit']
          },
          {t: "D'accord, merci.", q: 1, p: "Tu as un montant, mais rien d'écrit, et tu ne sais pas quand finit le téléphone.", v: 'detail'},
          {
            t: "C'est trop cher, laissez tomber.",
            q: 0,
            p: 'Compare avant de juger : partir te fait gagner ' + E(ecart) + ' chaque mois.',
            v: 'rien'
          }
        ]
      },
      detail: {
        d: "C'est noté. Avant de partir, je peux peut-être vous proposer quelque chose.",
        c: [
          {
            t: 'Je vous écoute. ' + p.nom + ' me propose ' + offre + ' à ' + B().eur(O.free) + ', sans engagement.',
            q: 2,
            p: "Un prix concurrent réel est ton meilleur appui. Tu n'as rien inventé : c'est leur tarif.",
            v: 'offre1',
            f: ['concurrent']
          },
          lb
            ? {
                t:
                  "D'abord une autre chose : vous m'avez prélevé " +
                  E(lb.penalite) +
                  ' le ' +
                  jour(lb.preleve_le) +
                  ' pour ma box. Si je la rends, comment suis-je remboursé ?',
                q: 2,
                p: 'Le même appel règle deux sujets. Tu cites le montant et la date.',
                v: 'box'
              }
            : null,
          {t: 'Allez-y, proposez.', q: 1, p: 'Correct, mais tu le laisses fixer le point de départ.', v: 'offre1'}
        ]
      },
      box: {
        d: "Le délai est passé, normalement. Vous l'avez encore ?",
        c: [
          {
            t: "Je vérifie. Comment la rendre depuis la Guadeloupe, et à qui j'envoie la preuve de dépôt ?",
            q: 2,
            p: "Sur le forum de l'opérateur, une conseillère confirme que le service réclamation a déjà annulé ces frais, preuve à l'appui.",
            v: 'box2',
            f: ['box']
          },
          {
            t: 'Non, tant pis.',
            q: 0,
            p: 'Tu fermes la porte toi-même : ' + E((lb || {penalite: 100}).penalite) + ' pour cinq minutes de recherche.',
            v: 'offre1'
          }
        ]
      },
      box2: {
        d: 'Je vous indique la marche à suivre. Une fois la preuve reçue, le service réclamation étudie votre demande.',
        c: [
          {
            t: "Merci. Notez-le dans mon dossier, s'il vous plaît. Et pour mon forfait, que pouvez-vous faire ?",
            q: 2,
            p: 'Une trace au dossier, puis tu reviens à ce qui rapporte chaque mois.',
            v: 'offre1',
            f: ['ecrit'],
            g: lb
              ? {
                  id: 'box',
                  unique: lb.penalite,
                  t: 'La marche à suivre pour les ' + E(lb.penalite) + ' de la box',
                  si: 'si tu la rends'
                }
              : null
          },
          {
            t: "D'accord. Et pour mon forfait ?",
            q: 1,
            p: 'Bien, mais sans note au dossier, tu devras tout réexpliquer.',
            v: 'offre1',
            g: lb
              ? {
                  id: 'box',
                  unique: lb.penalite,
                  t: 'La marche à suivre pour les ' + E(lb.penalite) + ' de la box',
                  si: 'si tu la rends'
                }
              : null
          }
        ]
      },
      offre1: {
        d: 'Je peux vous faire ' + ima(5) + ' de remise pendant 6 mois.',
        c: [
          {
            t: "Merci, mais j'avais " + E(rem) + ' de remise. Je voudrais retrouver la même chose.',
            q: 2,
            p: 'Tu refuses sans te fâcher et tu redis ton chiffre. La première offre est rarement la dernière.',
            v: 'offre2',
            f: ['remise']
          },
          {t: 'Et ' + E(10) + ' ?', q: 1, p: "Tu viens de baisser ta demande tout seul. Laisse l'autre bouger en premier.", v: 'mi'},
          {
            t: 'Ça me va, merci.',
            q: 0,
            p: ima(5) + " pendant 6 mois, c'est 30 € en tout. Tu en perds " + E(rem) + ' chaque mois.',
            v: 'ecrit',
            g: {id: 'remise', unique: 30, t: '5 € de remise pendant 6 mois'}
          }
        ]
      },
      mi: {
        d: ima(8) + " par mois pendant 6 mois, c'est mon maximum.",
        c: [
          {
            t: 'Alors je préfère mes ' + E(rem) + ', sinon je pars chez Free en janvier.',
            q: 2,
            p: 'Tu reviens à ta vraie demande, avec une solution de rechange prête.',
            v: 'offre2',
            f: ['remise']
          },
          {
            t: "D'accord.",
            q: 1,
            p: '48 € au lieu de ' + E(an) + ' sur un an.',
            v: 'ecrit',
            g: {id: 'remise', unique: 48, t: '8 € de remise pendant 6 mois'}
          }
        ]
      },
      offre2: {
        d: 'Je peux aller à ' + ima(12) + ' par mois, avec un nouvel engagement de 24 mois.',
        c: [
          {
            t: 'Pas de nouvel engagement. La même remise sans engagement, ou je pars en janvier.',
            q: 2,
            p:
              '24 mois à ce prix coûtent ' +
              E((O.prix - 12 - O.free) * 24) +
              " de plus que Free. L'engagement est le vrai prix de cette offre.",
            v: 'silence'
          },
          {
            t: "Envoyez-moi l'offre par écrit, je réponds demain.",
            q: 1,
            p: "Prudent : on ne signe pas au téléphone. Mais la pression retombe, l'offre peut disparaître.",
            v: 'fin',
            f: ['ecrit']
          },
          {
            t: "D'accord pour 24 mois.",
            q: 0,
            p: 'Tu restes attaché deux ans pour 12 € par mois. Chez Free, tu en gagnerais ' + E(ecart) + '.',
            v: 'piege'
          }
        ]
      },
      silence: {
        d: 'Un instant, je regarde…',
        c: [
          {
            t: '(Tu ne dis rien et tu attends.)',
            q: 2,
            p: "Le silence met la pression sur celui qui doit répondre, et ce n'est pas toi.",
            v: 'offre3'
          },
          {
            t: 'Sinon, ' + E(5) + ' ça me va aussi…',
            q: 0,
            p: 'Tu viens de rendre ' + E(rem - 5) + ' par mois parce que le silence te gênait.',
            v: 'ecrit',
            g: {id: 'remise', unique: 30, t: '5 € de remise pendant 6 mois'}
          }
        ]
      },
      offre3: {
        d: 'Bon. Je peux vous remettre ' + ima(rem) + ' de remise pendant 12 mois, sans engagement.',
        c: [
          {
            t: "C'est d'accord. Vous me l'envoyez par écrit aujourd'hui ?",
            q: 2,
            p: 'Tu as ce que tu voulais, et une preuve.',
            v: 'fin',
            f: ['ecrit'],
            g: {id: 'remise', mois: rem, t: E(rem) + ' de remise par mois'}
          },
          {
            t: 'Merci. Je compare avec mon départ chez Free et je vous rappelle.',
            q: 2,
            p:
              'Partir rapporte ' +
              E(ecart) +
              ' par mois, rester ' +
              E(rem) +
              '. Garder les deux portes ouvertes est la meilleure position.',
            v: 'fin',
            f: ['choix'],
            g: {id: 'remise', mois: rem, t: E(rem) + ' de remise par mois, à confirmer'}
          },
          {
            t: 'OK merci, au revoir.',
            q: 1,
            p: 'Bien obtenu, mais sans trace écrite, la remise peut « ne pas avoir été enregistrée ».',
            v: 'fin',
            g: {id: 'remise', mois: rem, t: E(rem) + ' de remise par mois, sans trace écrite'}
          }
        ]
      },
      ecrit: {
        d: "C'est enregistré. Autre chose ?",
        c: [
          {t: 'Oui : envoyez-moi la confirmation par écrit.', q: 2, p: 'Toujours une trace.', v: 'fin', f: ['ecrit']},
          {t: 'Non merci, au revoir.', q: 1, p: 'Il te manque la confirmation écrite.', v: 'fin'}
        ]
      },
      tension: {
        d: 'Je vais vous demander de rester courtois.',
        c: [
          {
            t: 'Vous avez raison, excusez-moi. Je voudrais juste comprendre ces ' + E(rem) + ' de plus et connaître mon prix de sortie.',
            q: 2,
            p: 'Tu répares tout de suite et tu reviens aux faits.',
            v: 'sortie',
            h: 1
          },
          {t: 'Passez-moi votre responsable !', q: 0, p: "Souvent, l'appel s'arrête là, et il faut recommencer.", v: 'rien', h: -1}
        ]
      },
      piege: {
        d: 'Parfait, vous voilà engagé pour 24 mois.',
        fin: true,
        bilan: "Tu as signé pour deux ans. L'offre semblait bonne parce qu'on t'a montré la remise, pas l'engagement.",
        g: {id: 'remise', mois: 12, t: "12 € par mois contre 24 mois d'engagement"}
      },
      rien: {
        d: 'Très bien. Bonne journée à vous.',
        fin: true,
        bilan: "L'appel se termine sans rien. Ce n'est qu'un entraînement : recommence, la première phrase change tout."
      },
      fin: {d: "C'est noté. Merci de votre appel, bonne journée.", fin: true, bilan: 'Tu raccroches avec quelque chose de concret.'}
    };
    return {
      id: 'operateur',
      titre: (lui || 'Ton opérateur') + ' : partir, ou récupérer ta remise',
      qui: lui || 'Ton opérateur',
      role: 'service client',
      groupe: 'telephone',
      tel: chiffres(h.tel),
      tel2: chiffres(h.tel2),
      horaires: h.horaires || null,
      minutes: 10,
      enjeu: B().r2(Math.max(ecart * 12, 0)),
      enjeuTxt: E(ecart) + ' par mois si tu pars, ' + E(rem) + ' si tu récupères ta remise',
      avant:
        'Ton forfait à ' +
        B().eur(O.prix) +
        " paie encore un téléphone. D'après l'Arcep, après 12 mois d'engagement, partir coûte au plus 20 % des mensualités restantes du forfait (environ " +
        E(O.tel) +
        " aujourd'hui). Le reste du téléphone, s'il est payé à part, reste dû. Seul " +
        (lui || 'ton opérateur') +
        ' connaît le montant exact.',
      buts: [
        ['sortie', 'Le prix exact pour partir maintenant'],
        ['fin', 'La date où ton téléphone est fini de payer'],
        ['remise', 'Le retour de ta remise de ' + E(rem)],
        lb ? ['box', 'Les ' + E(lb.penalite) + ' de la box'] : null,
        ['ecrit', 'Une trace écrite']
      ].filter(Boolean),
      noter: {
        etape: 'appel',
        piste: 'free-caraibe',
        champs: [
          ['sortie', 'Prix pour partir maintenant', '€'],
          ['finTel', 'Fin du paiement du téléphone', 'mois'],
          ['remise', 'Remise obtenue par mois', '€']
        ]
      },
      phrases: [
        "« Combien je dois si je pars maintenant ? Le forfait et le téléphone séparés, s'il vous plaît. »",
        "« J'ai passé 12 mois d'engagement : pour le forfait, c'est au plus 20 % de ce qui reste. »",
        "« J'avais " +
          E(rem) +
          " de remise jusqu'au " +
          (d.remise_finie_le ? jour(d.remise_finie_le) : "début de l'été") +
          '. Pouvez-vous la remettre, sans nouvel engagement ? »',
        '« ' + p.nom + ' me propose ' + offre + ' à ' + B().eur(O.free) + ', sans engagement. »',
        lb
          ? "« Vous m'avez prélevé " +
            E(lb.penalite) +
            ' le ' +
            jour(lb.preleve_le) +
            " pour la box. Comment la rendre d'ici et être remboursé ? »"
          : null,
        "« Pouvez-vous me l'envoyer par écrit ? »"
      ].filter(Boolean),
      apres:
        'Partir rapporte ' +
        E(ecart) +
        " par mois. Avec le prix de sortie, je te dis s'il vaut mieux partir tout de suite ou attendre le " +
        jour(O.fin) +
        '.' +
        (d.numero_metropole ? ' Ton 06 est un numéro de métropole : chez ' + p.nom + ', tu auras un nouveau numéro.' : ''),
      max: rem * 12 + (lb ? B().n(lb.penalite) : 0),
      src: ['arcep', 'numero', lb && page(box, "Forum de l'opérateur : frais annulés après le retour de la box")].filter(Boolean),
      debut: 'accueil',
      noeuds: N
    };
  }

  /* ---------- ton assurance auto ---------- */
  function assureur(M) {
    const p = piste(M, 'assureur-formule'),
      q = piste(M, 'assureur-bonus'),
      d = (p && p.donnees) || (q && q.donnees) || {},
      lui = nom('assureur'),
      env = (M.D.enveloppes || []).find((e) => /Assurance auto/i.test(e.categorie || '')),
      pm = B().n(d.prix) || (env ? B().n(env.budget) : 0);
    if (!pm) return null;
    // la remise « petit rouleur » : son nom exact et le kilométrage promis sont dans tes fiches
    const remise = (q && q.donnees.remise) || 'la remise petit rouleur',
      pct = (v) => B().dec((v / pm) * 100) + ' %',
      kmAn = d.km_an ? " J'ai déclaré moins de " + B().n(d.km_an).toLocaleString('fr-FR') + ' km par an.' : '';
    const bonus = q && vive(q) ? q.mois : 0,
      dessous = Math.round(pm * 0.82),
      franchise = Math.round(pm * 0.05),
      H = (p && p.etapes.find((x) => x.horaires)) || {},
      libre = d.libre_le || null,
      auto = d.annee
        ? 'Ma voiture est de ' + d.annee + ', elle a ' + B().n(d.km).toLocaleString('fr-FR') + ' km. '
        : 'Ma voiture est ancienne et très kilométrée. ';
    const N = {
      accueil: {
        d: [
          (lui ? lui + ' bonjour' : 'Bonjour') + ', comment puis-je vous aider ?',
          'Bonjour, ' + (lui || 'votre assurance auto') + ', je vous écoute.'
        ],
        c: [
          {
            t:
              'Bonjour. Mon contrat auto est à ' +
              E(pm) +
              ' par mois. Je voudrais le nom exact de ma formule et le prix de chaque garantie.',
            q: 2,
            p: 'Tu demandes le détail avant de parler prix : sans lui, impossible de savoir ce que tu paies.',
            v: 'formule',
            f: ['formule']
          },
          {t: 'Bonjour, mon assurance est trop chère.', q: 1, p: "C'est peut-être vrai, mais tu n'as rien demandé de précis.", v: 'cher'},
          {
            t: "Je veux changer d'assurance.",
            q: 0,
            p: libre
              ? "Ton contrat ne se quitte sans frais qu'à partir du " + jma(libre) + '. En face, on le sait aussi : la menace ne pèse rien.'
              : 'Sans devis concurrent en main, la menace ne pèse rien.',
            v: 'partir',
            h: -1
          }
        ]
      },
      cher: {
        d: "Je comprends. C'est le tarif d'un jeune conducteur, malheureusement.",
        c: [
          {
            t: 'Justement, regardons ligne par ligne : quelle est ma formule, et combien coûte chaque garantie ?',
            q: 2,
            p: 'Tu passes de la plainte à la question utile.',
            v: 'formule',
            f: ['formule']
          },
          {t: "Ah, d'accord.", q: 0, p: 'Tu acceptes la première explication sans rien vérifier.', v: 'rien'}
        ]
      },
      partir: {
        d: libre
          ? "Votre contrat a moins d'un an. Vous pourrez le changer librement à partir du " + jour(libre) + '.'
          : "C'est votre droit. Puis-je quand même regarder votre contrat avec vous ?",
        c: [
          {
            t: "D'accord. En attendant, je veux payer le juste prix : quelle est ma formule exacte ?",
            q: 2,
            p: 'Tu gardes la porte ouverte et tu reviens au concret.',
            v: 'formule',
            f: ['formule'],
            h: 1
          },
          {t: 'Bon, je rappellerai.', q: 0, p: 'Tu repars sans aucune information.', v: 'rien'}
        ]
      },
      formule: {
        d: 'Je vous lis vos garanties une par une. Vous notez ?',
        c: [
          bonus
            ? {
                t: 'Oui. Est-ce que ces ' + E(pm) + ' comptent déjà ' + remise + ' ?' + kmAn,
                q: 2,
                p: "C'est " + pct(bonus) + " de la cotisation auto, et ton assurance attend ton kilométrage pour l'accorder.",
                v: 'bonus',
                f: ['bonus']
              }
            : null,
          {
            t: 'Oui. ' + auto + 'La garantie qui répare ma voiture quand je suis responsable vaut-elle encore son prix ?',
            q: 2,
            p: 'La bonne question : cette garantie rembourse au plus la valeur de la voiture, et elle baisse chaque année.',
            v: 'dommages',
            f: ['dessous']
          },
          {
            t: 'Non, envoyez-moi tout par mail.',
            q: 1,
            p: "Bien pour la trace, mais tu perds l'occasion de poser tes questions.",
            v: 'fin',
            f: ['ecrit']
          }
        ]
      },
      bonus: {
        d: 'Pas encore : il nous manque votre kilométrage.',
        c: [
          {
            t: "Je peux vous le donner maintenant, j'ai la photo du compteur.",
            q: 2,
            p: "Tu fais avancer le dossier pendant l'appel.",
            v: 'dommages2',
            g: {id: 'bonus', mois: bonus, t: remise.replace(/^./, (x) => x.toUpperCase()) + ', ' + pct(bonus) + ' de moins'},
            f: ['bonus']
          },
          {
            t: "Je le ferai sur l'appli.",
            q: 1,
            p: 'Ça marche aussi, à condition de le faire avant le prochain prélèvement.',
            v: 'dommages2',
            f: ['bonus']
          }
        ]
      },
      dommages2: {
        d: "C'est fait. Autre chose sur votre contrat ?",
        c: [
          {
            t: 'Oui. ' + auto + 'Combien coûterait la formule juste en dessous de la mienne ?',
            q: 2,
            p: 'Une comparaison chiffrée, pas une décision : tu réfléchiras au calme.',
            v: 'prix',
            f: ['dessous']
          },
          {t: "Non, c'est tout, merci.", q: 1, p: 'Tu as le bonus. Il restait la question qui peut rapporter le plus.', v: 'fin'}
        ]
      },
      dommages: {
        d: "Sans elle, en cas d'accident responsable, votre voiture n'est pas remboursée. C'est un choix à faire.",
        c: [
          {
            t: 'Combien coûte cette garantie par an, et à combien estimez-vous ma voiture ?',
            q: 2,
            p: 'Le calcul qui décide : si deux ans de garantie coûtent la valeur de la voiture, elle ne se justifie plus.',
            v: 'prix'
          },
          {
            t: 'Enlevez-la tout de suite.',
            q: 0,
            p: "Décider au téléphone sans devis écrit, c'est risquer de le regretter. Demande le prix, réponds demain.",
            v: 'prix',
            h: 0
          },
          {
            t: 'Alors je ne touche à rien.',
            q: 1,
            p: "C'est peut-être le bon choix, mais tu ne le sais pas : il te manque les deux chiffres.",
            v: 'fin'
          }
        ]
      },
      prix: {
        d: 'La formule juste en dessous serait à ' + ima(dessous) + ' par mois.',
        c: [
          {
            t: 'Envoyez-moi ce devis par mail, je vous réponds cette semaine.',
            q: 2,
            p: 'Tu gardes la main et tu as une trace.',
            v: 'franchise',
            f: ['ecrit'],
            g: {id: 'formule', mois: pm - dessous, t: 'La formule du dessous, à décider au calme'}
          },
          {
            t: 'Et si je monte ma franchise ?',
            q: 2,
            p: "Une franchise plus haute fait baisser la cotisation. En échange, tu paies plus en cas d'accident.",
            v: 'franchise',
            g: {id: 'formule', mois: pm - dessous, t: 'La formule du dessous, à décider au calme'}
          },
          {
            t: 'OK, changez-la maintenant.',
            q: 1,
            p: 'Tu gagnes, mais tu as décidé sans relire ce que tu perds.',
            v: 'franchise',
            g: {id: 'formule', mois: pm - dessous, t: 'La formule du dessous'}
          }
        ]
      },
      franchise: {
        d: 'Avec la franchise la plus haute, ce serait encore ' + ima(franchise) + ' de moins par mois.',
        f: ['franchise'],
        c: [
          {
            t: 'De combien serait la franchise ? Je veux être sûr de pouvoir la payer.',
            q: 2,
            p: "Exact : une franchise ne vaut le coup que si tu as cette somme de côté. Aujourd'hui, ton compte est juste.",
            v: 'options'
          },
          {
            t: 'Prenez la plus haute.',
            q: 0,
            p: "Sans épargne, une grosse franchise peut te mettre à découvert le jour de l'accident.",
            v: 'options',
            g: {id: 'franchise', mois: franchise, t: 'Une franchise plus haute'}
          }
        ]
      },
      options: {
        d: 'Je vois. Souhaitez-vous garder toutes vos options ?',
        c: [
          {
            t: "Lesquelles j'ai, et combien coûte chacune ? L'assistance est peut-être déjà dans ma carte bancaire.",
            q: 2,
            p: 'Une option payée en double ne sert à rien.',
            v: 'fin',
            f: ['options']
          },
          {t: 'Oui, laissez tout.', q: 1, p: 'Tu ne sais pas ce que tu gardes, ni à quel prix.', v: 'fin'}
        ]
      },
      rien: {
        d: 'Je reste à votre disposition. Au revoir.',
        fin: true,
        bilan: "Tu raccroches sans connaître ta formule. C'est la première chose à demander."
      },
      fin: {d: 'Je vous envoie tout ça. Bonne journée !', fin: true, bilan: 'Tu sais enfin ce que tu paies.'}
    };
    return {
      id: 'assureur',
      titre: (lui || 'Ton assurance') + ' : comprendre tes ' + E(pm) + ' par mois',
      qui: lui || 'Ton assurance',
      role: 'assurance auto',
      groupe: 'voiture',
      tel: chiffres(H.tel),
      telTxt: H.tel || '',
      horaires: H.horaires || null,
      minutes: 10,
      enjeu: B().r2(pm * 12),
      enjeuTxt: E(pm * 12) + ' par an en jeu',
      avant:
        'Ton assurance coûte ' +
        E(pm) +
        ' par mois, ' +
        E(pm * 12) +
        ' par an. Prends ton contrat et la photo de ton compteur.' +
        (d.devis_prix
          ? ' Repère : le ' +
            jour(d.devis_le) +
            ', ' +
            d.devis_nom +
            ' te demandait ' +
            B().eur(d.devis_prix) +
            ' par mois en formule ' +
            d.devis_formule +
            '. Ton assurance est déjà ' +
            B().eur(B().n(d.devis_prix) - pm) +
            ' moins chère.'
          : ''),
      buts: [
        ['formule', 'Le nom de ta formule'],
        bonus ? ['bonus', remise.replace(/^./, (x) => x.toUpperCase())] : null,
        ['dessous', 'Le prix de la formule du dessous'],
        ['franchise', 'Le montant de ta franchise'],
        ['ecrit', 'Un devis écrit']
      ].filter(Boolean),
      noter: {etape: 'noter', piste: 'assureur-formule', champs: [['v', 'Prix par mois de la formule du dessous', '€']]},
      phrases: [
        '« Quel est le nom exact de ma formule, et combien coûte chaque garantie ? »',
        bonus ? '« ' + remise.replace(/^./, (x) => x.toUpperCase()) + ' : est-ce déjà compté ?' + kmAn + ' »' : null,
        '« Combien coûterait la formule juste en dessous ? »',
        '« De combien est ma franchise, et combien je gagne si je la monte ? »',
        "« Quelles options j'ai, et à quel prix ? »",
        "« Pouvez-vous m'envoyer le devis par mail ? »"
      ].filter(Boolean),
      apres:
        'Chaque 10 € de moins par mois font 120 € par an.' +
        (libre ? " Tu pourras changer d'assureur sans frais à partir du " + jma(libre) + '.' : ''),
      max: B().r2((bonus + (pm - dessous)) * 12),
      src: [page(p || q, 'Le site de ton assurance'), 'unan'].filter(Boolean),
      debut: 'accueil',
      noeuds: N
    };
  }

  /* ---------- ta banque ---------- */
  function banque(M) {
    let F = null;
    try {
      F = window.BUDGET_PLUS4_API.fraisBancaires(M);
    } catch (e) {}
    const c = piste(M, 'carte-seule'),
      cd = c && vive(c) ? c.donnees : null;
    if (!F || !F.evit.length) return null;
    const L = F.evit.slice().sort((x, y) => (x.date < y.date ? 1 : -1)),
      der = L[0],
      tot = F.totEvit,
      sal = M.salaireMois(M.payMois),
      h = sal ? tot / (sal / 151.67) : 0,
      moitie = Math.round(tot / 2),
      Ex = (v) => (Math.abs(v - Math.round(v)) < 0.005 ? E(v) : B().eur(v)), // un prix du tarif se dit au centime
      eco = cd && cd.actuel ? B().n(cd.actuel) - B().n(cd.seule) : 0,
      // la formule qui remplace la tienne : son nom, son prix et le découvert à demander sont dans ta fiche privée
      nv = cd && cd.nouvelle && cd.nouvelle.nom && B().n(cd.nouvelle.an) > 0 ? cd.nouvelle : null,
      mieux = nv ? B().r2(B().n(cd.actuel) - B().n(nv.an)) : 0,
      filet = nv ? B().n(nv.decouvert) : 0,
      gainNv = nv ? {id: 'carte', mois: B().r2(mieux / 12), t: nv.nom + ', ' + Ex(mieux) + ' de moins par an'} : null,
      av = B().avanceFrais(M),
      seuil = av && av.rond ? av.rond : 50; // l'alerte part tant qu'il reste de quoi réagir
    const N = {
      accueil: {
        d: ['Bonjour, votre agence, je vous écoute.', "Agence bonjour. C'est à quel sujet ?"],
        c: [
          {
            t:
              "Bonjour. J'ai relevé " +
              E(tot) +
              " de frais d'incident sur 12 mois, en " +
              L.length +
              " lignes. J'aimerais voir avec vous lesquels vous pouvez me rendre.",
            q: 2,
            p: "Un montant, une période, une demande polie. Tu parles comme quelqu'un qui tient ses comptes.",
            v: 'tarif'
          },
          {
            t: "Bonjour, j'ai trop de frais.",
            q: 1,
            p: "C'est vrai, mais sans montant ni date, on te répondra « c'est le tarif ».",
            v: 'tarif'
          },
          {
            t: 'Rendez-moi mes ' + E(tot) + ' !',
            q: 0,
            p: "Exiger ferme la porte : ces frais sont dus, il s'agit d'un geste.",
            v: 'tension',
            h: -2
          }
        ]
      },
      tarif: {
        d: "Ces frais font partie de nos tarifs, ils s'appliquent à tous nos clients.",
        c: [
          {
            t:
              'Je sais, ils sont dus. Je vous demande un geste commercial : je suis apprenti' +
              (h ? ', ' + E(tot) + ' représentent ' + Math.round(h) + ' heures de mon travail' : '') +
              '.',
            q: 2,
            p: "Tu ne contestes pas la règle, tu expliques ce qu'elle te coûte. C'est là qu'un conseiller peut décider.",
            v: 'geste',
            f: ['geste']
          },
          {t: "C'est beaucoup quand même.", q: 1, p: 'Tu te plains sans rien demander.', v: 'geste'},
          {
            t: 'Alors je ferme mon compte.',
            q: 0,
            p: 'Sans compte ailleurs, la menace ne tient pas, et elle arrête la discussion.',
            v: 'tension',
            h: -1
          }
        ]
      },
      geste: {
        d: 'Je peux regarder pour le dernier, celui du ' + jour(der.date) + ' : ' + B().eur(der.montant) + '.',
        c: [
          {
            t: 'Merci. Et les autres ? Depuis, je garde une marge avant chaque paye et ma page me prévient.',
            q: 2,
            p: "Tu montres que ça ne se reproduira pas : c'est l'argument qui débloque un geste.",
            v: 'geste2',
            g: {id: 'frais', unique: der.montant, t: 'La commission du ' + jour(der.date)}
          },
          {
            t: "Et si on regardait les 12 mois d'un coup ?",
            q: 2,
            p: 'Tu demandes le tout : même la moitié serait bien plus que la première offre.',
            v: 'geste2',
            g: {id: 'frais', unique: der.montant, t: 'La commission du ' + jour(der.date)}
          },
          {
            t: "D'accord, merci beaucoup.",
            q: 1,
            p: E(der.montant) + ' sur ' + E(tot) + ". C'est un début, pas une fin.",
            v: 'alerte',
            g: {id: 'frais', unique: der.montant, t: 'La commission du ' + jour(der.date)}
          }
        ]
      },
      geste2: {
        d: 'Je peux vous en rendre la moitié, ' + ima(moitie) + ', et on en reste là.',
        c: [
          {
            t: "C'est parfait, merci. Vous pouvez me le confirmer dans la messagerie ?",
            q: 2,
            p: "Tu sais t'arrêter quand c'est gagné, et tu gardes une trace.",
            v: 'alerte',
            f: ['ecrit'],
            g: {id: 'frais', unique: moitie, t: 'La moitié de tes frais'}
          },
          {
            t: "D'accord, merci.",
            q: 1,
            p: 'Bien. Il te manque juste la confirmation écrite.',
            v: 'alerte',
            g: {id: 'frais', unique: moitie, t: 'La moitié de tes frais'}
          },
          {
            t: "Non, c'est tout ou rien.",
            q: 0,
            p: 'Un geste ne se force pas. Tu viens de perdre ' + E(moitie) + '.',
            v: 'alerte',
            g: {id: 'frais', unique: 0, t: ''},
            h: -1
          }
        ]
      },
      alerte: {
        d: 'Autre chose ?',
        c: [
          {
            t: "Oui : pouvez-vous m'envoyer une alerte dès que mon compte passe sous " + E(seuil) + ' ?',
            q: 2,
            p: "C'est ce qui évite les prochains frais, et ça ne coûte rien de demander.",
            v: nv ? 'formule' : cd ? 'carte' : 'fin',
            f: ['alerte']
          },
          cd && !nv
            ? {
                t: 'Oui : combien coûterait ma carte seule, sans la formule ?',
                q: 2,
                p: 'La carte seule est à ' + Ex(cd.seule) + ' par an dans les tarifs, contre ' + Ex(cd.actuel) + ' pour ta formule.',
                v: 'carte2',
                f: ['carte']
              }
            : null,
          {
            t: 'Non, merci.',
            q: 1,
            p: "Il restait deux questions utiles : l'alerte et le prix de ta " + (nv ? 'formule' : 'carte') + '.',
            v: 'fin'
          }
        ]
      },
      carte: {
        d: "C'est fait. Je peux faire autre chose pour vous ?",
        c: [
          {
            t: 'Oui : combien coûterait ma carte seule, sans la formule ?',
            q: 2,
            p: cd ? 'Dans les tarifs, la carte seule est à ' + Ex(cd.seule) + ' par an, contre ' + Ex(cd.actuel) + ' pour ta formule.' : '',
            v: 'carte2',
            f: ['carte']
          },
          {t: 'Non, merci beaucoup.', q: 1, p: 'Bien. Il restait le prix de ta carte.', v: 'fin'}
        ]
      },
      carte2: {
        d: cd ? 'La carte seule est à ' + Ex(cd.seule) + ' par an. Vous perdez les services du forfait.' : '',
        c: [
          {
            t: 'Lesquels exactement ? Envoyez-moi la liste, je compare avant de changer.',
            q: 2,
            p: 'Une économie de ' + Ex(eco) + " ne vaut rien si tu perds un découvert autorisé qui t'évite des frais.",
            v: 'fin',
            f: ['ecrit'],
            g: {id: 'carte', mois: B().r2(eco / 12), t: 'La carte seule, ' + Ex(eco) + ' de moins par an'}
          },
          {
            t: 'Très bien, passez-moi à la carte seule.',
            q: 1,
            p: 'Tu gagnes ' + Ex(eco) + ' par an, mais tu ne sais pas ce que tu perds.',
            v: 'fin',
            g: {id: 'carte', mois: B().r2(eco / 12), t: 'La carte seule, ' + Ex(eco) + ' de moins par an'}
          }
        ]
      },
      formule: nv && {
        d: "C'est fait. Je peux faire autre chose pour vous ?",
        c: [
          {
            t:
              'Oui : je voudrais passer à ' +
              nv.nom +
              ', à ' +
              Ex(B().n(nv.an) / 12) +
              ' par mois' +
              (filet ? ', avec un découvert autorisé de ' + E(filet) : '') +
              '. Est-ce possible ?',
            q: 2,
            p:
              'Elle coûte ' +
              Ex(mieux) +
              ' de moins par an que la tienne' +
              (filet ? ". Et tu demandes ce filet avant d'en avoir besoin : c'est le bon moment." : '.'),
            v: filet ? 'filet' : 'fin',
            f: ['carte'],
            g: gainNv
          },
          {
            t: 'Oui : combien coûterait ma carte seule, sans la formule ?',
            q: 1,
            p:
              'La carte seule est à ' +
              Ex(cd.seule) +
              " par an : le moins cher. Mais elle vient sans découvert autorisé, et c'est lui qui t'évite des frais.",
            v: 'carte2',
            f: ['carte']
          },
          {
            t: 'Non, merci beaucoup.',
            q: 1,
            p: 'Bien. Il restait ta formule' + (filet ? ' et le petit découvert autorisé.' : '.'),
            v: 'fin'
          }
        ]
      },
      filet: nv &&
        filet && {
          d: "Pour la formule, c'est possible. Pour le découvert, je dois d'abord étudier vos revenus et vos charges.",
          c: [
            {
              t: 'Bien sûr. Mon salaire arrive tous les mois sur ce compte. Quels papiers vous faut-il ?',
              q: 2,
              p: "Depuis le 20 novembre 2026, une banque doit étudier ta situation avant d'accorder un découvert, même petit. Tu proposes tout de suite ce qu'il lui faut.",
              v: 'filet2',
              f: ['filet']
            },
            {
              t: 'Tout ça pour ' + E(filet) + ' ?',
              q: 0,
              p: "C'est la règle depuis le 20 novembre 2026 : ton conseiller n'y peut rien.",
              v: 'filet2',
              h: -1
            }
          ]
        },
      filet2: nv &&
        filet && {
          d: 'Je vous écris la liste. Vous savez que cette somme se rembourse ?',
          c: [
            {
              t: "Oui. C'est un filet pour quelques jours, pas de l'argent en plus. Pouvez-vous tout me confirmer dans la messagerie ?",
              q: 2,
              p: "C'est ce qui rassure un banquier, et c'est la bonne façon de s'en servir. En plus, tu gardes une trace.",
              v: 'fin',
              f: ['ecrit']
            },
            {t: 'Oui, oui.', q: 1, p: "Dis plutôt à quoi il te servira : c'est ce qu'il veut entendre.", v: 'fin'}
          ]
        },
      tension: {
        d: 'Je comprends que ce soit agaçant, mais je ne peux pas vous répondre sur ce ton.',
        c: [
          {
            t: "Vous avez raison, pardon. Est-ce qu'un geste est possible sur une partie de ces frais ?",
            q: 2,
            p: "Tu redescends d'un cran et tu poses la bonne question.",
            v: 'geste',
            h: 1,
            f: ['geste']
          },
          {t: 'Laissez tomber.', q: 0, p: 'Tu abandonnes ' + E(tot) + ' sans avoir demandé un geste.', v: 'rien'}
        ]
      },
      rien: {
        d: 'Comme vous voulez. Au revoir.',
        fin: true,
        bilan: "L'appel s'arrête sans rien. Un geste commercial se demande, il ne s'exige pas."
      },
      fin: {d: "C'est noté. Bonne journée.", fin: true, bilan: 'Un appel poli, avec des dates et des montants, a bien plus de chances.'}
    };
    if (nv || !cd) delete N.carte;
    if (!cd) delete N.carte2;
    ['formule', 'filet', 'filet2'].forEach((k) => {
      if (!N[k]) delete N[k];
    });
    return {
      id: 'banque',
      titre: nom('banque', 'Ta banque') + ' : récupérer tes frais',
      qui: nom('banque', 'Ta banque'),
      role: 'ton agence',
      groupe: 'banque',
      tel: '',
      horaires: null,
      minutes: 8,
      enjeu: tot,
      enjeuTxt: E(tot) + ' de frais payés en 12 mois',
      avant:
        'En 12 mois : ' +
        L.map((x) => B().eur(x.montant) + ' le ' + jour(x.date)).join(', ') +
        '. Total : ' +
        B().eur(tot) +
        ". Rien n'oblige la banque à te les rendre : c'est un geste commercial.",
      buts: [
        ['geste', 'Un geste sur tes ' + E(tot)],
        ['alerte', 'Une alerte sous ' + E(seuil)],
        nv ? ['carte', 'Une formule moins chère'] : cd ? ['carte', 'Le prix de la carte seule'] : null,
        filet ? ['filet', 'Un découvert autorisé de ' + E(filet)] : null,
        ['ecrit', 'Une trace écrite']
      ].filter(Boolean),
      noter: {etape: 'reponse', piste: 'frais-bancaires', champs: [['v', 'Somme rendue', '€']]},
      phrases: [
        "« J'ai " + E(tot) + " de frais d'incident sur 12 mois. Pouvez-vous faire un geste commercial ? »",
        '« Je suis apprenti, et je veux que ça ne se reproduise plus. »',
        "« Pouvez-vous m'envoyer une alerte sous " + E(seuil) + ' ? »',
        nv
          ? '« Puis-je passer à ' + nv.nom + (filet ? ', avec un découvert autorisé de ' + E(filet) : '') + ' ? »'
          : cd
            ? "« Combien coûte la carte seule, et qu'est-ce que je perds ? »"
            : null,
        '« Pouvez-vous me le confirmer dans la messagerie ? »'
      ].filter(Boolean),
      apres:
        av && av.rond
          ? 'Vise ' + E(av.rond) + " d'avance sur ton compte : les jours de frais, il était descendu jusqu'à " + E(av.creux) + '.'
          : 'Vise une petite avance sur ton compte : ces frais ne tombent que quand il est à sec.',
      max: B().r2(moitie + (nv ? mieux : eco)),
      src: [page(c, 'Les tarifs de ta banque'), filet ? SOURCES.decouvert : null].filter(Boolean),
      debut: 'accueil',
      noeuds: N
    };
  }

  /* ---------- ton employeur ---------- */
  function rh(M) {
    const v = piste(M, 'prime-vacances'),
      s = piste(M, 'syntec-minimum'),
      c = piste(M, 'prime-carburant'),
      k = piste(M, 'ppv'),
      // une fiche qui parle de l'année du salaire : une question de plus
      an = s && vive(s) && s.donnees ? s.donnees.salaire : null,
      // ce que tes fiches de paie disent déjà : une mutuelle payée, une position sans son coefficient (la 1.1 et la 1.2 existent dans les deux grilles)
      mu = (M.profil || {}).mutuelle,
      fi = ((M.profil || {}).fiches || []).slice(-1)[0],
      po = fi && /^1\.[12]$/.test(fi.position || '') && !fi.coefficient ? fi.position : '';
    if (![v, s, c, k].some(vive)) return null;
    // le gain sur un an de la fiche, rappel compris : le même chiffre que dans ton plan
    const g = (p) => (p && vive(p) ? {id: p.id, unique: p.gain} : null),
      plus = (o, t) => (o ? Object.assign(o, {t, si: 'si la réponse est oui'}) : null);
    const N = {
      accueil: {
        d: 'Entrez. Vous vouliez me voir ?',
        c: [
          {
            t: "Oui, merci. J'ai quelques questions sur mon contrat, j'en ai pour cinq minutes.",
            q: 2,
            p: "Une durée courte et un sujet clair : on t'écoute sans être sur la défensive.",
            v: 'position'
          },
          {
            t: 'Je crois que je ne suis pas assez payé.',
            q: 0,
            p: "Tu commences par un reproche. Pose d'abord les questions, les réponses parleront.",
            v: 'froid',
            h: -1
          },
          {
            t: "Euh, oui, c'est pour… des trucs de paie.",
            q: 1,
            p: "Ça passe, mais prépare ta liste : tu n'auras peut-être que cinq minutes.",
            v: 'position'
          }
        ]
      },
      froid: {
        d: 'Votre salaire suit la grille des apprentis. Que voulez-vous savoir ?',
        c: [
          {
            t: 'Pardon, je me suis mal exprimé. Je voudrais connaître ma position dans la convention Syntec.',
            q: 2,
            p: 'Tu te rattrapes avec une question précise.',
            v: 'position2',
            h: 1,
            f: ['position']
          },
          {t: 'Rien, laissez.', q: 0, p: 'Tu repars sans réponse, et le sujet sera plus dur à rouvrir.', v: 'rien'}
        ]
      },
      position: {
        d: 'Bien sûr. Je vous écoute.',
        c: [
          {
            t:
              (po ? 'Ma fiche dit « position ' + po + ' », sans coefficient. Lequel est-ce ?' : 'Quelle est ma position Syntec ?') +
              " À partir de 21 ans, le salaire d'un apprenti se calcule sur le minimum de sa position s'il dépasse le SMIC.",
            q: 2,
            p:
              'La règle est dans le Code du travail (article D6222-26). Tu la cites sans accuser personne.' +
              (po ? ' Avec un coefficient 95 (cadre), ton minimum passerait au-dessus du SMIC. Avec 240, rien ne change.' : ''),
            v: 'position2',
            f: ['position']
          },
          {
            t: 'Est-ce que je peux être augmenté ?',
            q: 1,
            p: 'On te répondra « la grille est fixe ». La position Syntec est la vraie clé.',
            v: 'froid2'
          },
          {t: 'Est-ce que vous versez des primes ?', q: 1, p: 'Bonne question, mais trop large : nomme chaque prime.', v: 'primes'}
        ]
      },
      froid2: {
        d: "Pour un apprenti, c'est un pourcentage fixé par la loi.",
        c: [
          {
            t: "Oui, un pourcentage du SMIC ou du minimum de ma position s'il est plus haut. Quelle est ma position ?",
            q: 2,
            p: 'Tu complètes la règle avec calme.',
            v: 'position2',
            f: ['position']
          },
          {t: "Ah, d'accord.", q: 0, p: "C'est vrai, mais incomplet : tu viens de laisser passer la question qui compte.", v: 'primes'}
        ]
      },
      position2: {
        d: "Il faut que je vérifie, je ne l'ai pas en tête.",
        c: [
          {
            t: 'Pas de souci. Je vous envoie un mail pour que vous ayez la question par écrit ?',
            q: 2,
            p: 'Tu aides, tu gardes une trace, et tu pourras relancer dans quinze jours.',
            v: an ? 'annee' : 'primes',
            f: ['ecrit'],
            g: an ? null : plus(g(s), 'Ton salaire recalculé sur le minimum Syntec')
          },
          {
            t: "D'accord, j'attends.",
            q: 1,
            p: 'Sans mail, la question risque de se perdre.',
            v: an ? 'annee' : 'primes',
            g: an ? null : plus(g(s), 'Ton salaire recalculé sur le minimum Syntec')
          },
          {
            t: 'Vous devriez le savoir quand même.',
            q: 0,
            p: "Inutile : la personne vient d'accepter de vérifier.",
            v: an ? 'annee' : 'primes',
            h: -2
          }
        ]
      },
      annee: {
        d: 'Pour la position, je regarde. Le reste de votre contrat est clair ?',
        c: [
          {
            t: "Presque. Sur quelle année d'apprentissage mon salaire est-il calculé ?",
            q: 2,
            p: "Quand le contrat est plus court que le diplôme, l'apprenti est payé comme s'il avait déjà fait les années d'avant (article D6222-28-1 du Code du travail). Tu demandes, tu n'accuses pas.",
            v: 'primes',
            f: ['annee'],
            g: plus(g(s), 'Ton salaire recalculé sur la bonne année')
          },
          {
            t: "Non, vous vous êtes trompés d'année.",
            q: 0,
            p: "Ce n'est pas certain : seul l'employeur, ou un juge, peut trancher. Une question ouvre la porte, une accusation la ferme.",
            v: 'primes',
            h: -2
          },
          {t: 'Oui, tout est clair.', q: 1, p: "Dommage : l'année compte plus que la position.", v: 'primes'}
        ]
      },
      primes: {
        d: "D'accord. Autre chose ?",
        c: [
          {
            t: 'La prime de vacances de la convention : est-ce que les apprentis la touchent, et quel mois ?',
            q: 2,
            p: 'Elle est prévue par la convention Syntec, entre mai et octobre.',
            v: 'participation',
            f: ['vacances'],
            g: plus(g(v), 'La prime de vacances')
          },
          {t: 'Vous avez des avantages ?', q: 1, p: 'Trop vague : on te répondra « comme tout le monde ».', v: 'participation'}
        ]
      },
      participation: {
        d: 'Je note. Je vous répondrai.',
        c: [
          {
            t: "Merci. Y a-t-il un accord de participation ou d'intéressement ? Et une aide pour le carburant ?",
            q: 2,
            p: 'Deux dispositifs différents. Le premier dépend de la taille et du bénéfice, le second de la bonne volonté.',
            v: 'mutuelle',
            f: ['participation', 'carburant'],
            g: plus(g(c), 'Une aide pour ton carburant')
          },
          {t: "C'est tout, merci.", q: 1, p: 'Il restait la participation et le carburant.', v: 'mutuelle'}
        ]
      },
      mutuelle: {
        d: "Je regarde tout ça. C'est tout ?",
        c: [
          {
            t: mu
              ? "Une dernière : ma fiche de paie montre une mutuelle payée par l'entreprise. Comment j'ai ma carte ?"
              : "Une dernière : je ne vois pas de mutuelle sur ma fiche de paie. Est-ce qu'une dispense a été enregistrée ?",
            q: 2,
            p: mu
              ? 'Elle est déjà payée pour toi : sans la carte, tu avances des soins qui devraient être remboursés.'
              : "L'entreprise doit en proposer une à tous ses salariés. Il faut savoir pourquoi tu ne l'as pas.",
            v: 'fin',
            f: ['mutuelle']
          },
          {t: 'Oui, merci pour votre temps.', q: 2, p: 'Tu finis bien. La mutuelle pourra venir par mail.', v: 'fin'}
        ]
      },
      rien: {
        d: 'Très bien, bonne journée.',
        fin: true,
        bilan: 'Tu repars sans réponse. Le mail prêt dans ton plan fait le même travail, sans stress.'
      },
      fin: {
        d: 'Je vous réponds par mail dans la semaine.',
        fin: true,
        bilan: "Des questions précises, sans reproche : c'est comme ça qu'on obtient des réponses."
      }
    };
    if (!an) delete N.annee;
    return {
      id: 'rh',
      titre: 'Ton employeur : ' + (an ? 'six' : 'cinq') + ' questions sur ta paie',
      qui: 'Ressources humaines',
      role: 'en face à face',
      groupe: 'rh',
      tel: '',
      horaires: null,
      minutes: 5,
      enjeu: B().r2([s, c].filter((p) => p && vive(p)).reduce((a, p) => a + p.gain, 0) + (v && vive(v) ? v.gain : 0)),
      enjeuTxt: (an ? 'Six' : 'Cinq') + ' questions en une seule conversation',
      avant:
        (an && an.attends && an.attends.le > M.today ? an.attends.dit + ' ' : '') +
        'Tu peux aussi envoyer le mail déjà prêt : les mêmes questions, par écrit. Le mieux est de faire les deux, le mail juste après la conversation.',
      buts: [
        ['position', 'Ta position Syntec'],
        an ? ['annee', "L'année de ton salaire"] : null,
        ['vacances', 'La prime de vacances'],
        ['participation', 'La participation'],
        ['carburant', 'Une aide pour le carburant'],
        ['mutuelle', mu ? 'Ta carte de mutuelle' : 'La mutuelle'],
        ['ecrit', 'Une trace écrite']
      ].filter(Boolean),
      noter: null,
      phrases: [
        po ? '« Ma fiche dit position ' + po + ' : avec quel coefficient ? »' : '« Quelle est ma position dans la convention Syntec ? »',
        an ? "« Sur quelle année d'apprentissage mon salaire est-il calculé ? »" : null,
        "« Quel mois est versée la prime de vacances, et les apprentis l'ont-ils ? »",
        "« Y a-t-il un accord de participation ou d'intéressement ? »",
        '« Existe-t-il une aide pour les frais de carburant ? »',
        mu ? "« Comment j'ai ma carte de mutuelle ? »" : '« Suis-je couvert par la mutuelle, ou ai-je une dispense ? »',
        "« Je vous envoie tout par mail pour que vous l'ayez par écrit. »"
      ].filter(Boolean),
      apres: "Sans réponse sous quinze jours, relance : le message est prêt dans ton plan d'attaque.",
      max: B().r2([s, c, v].filter((p) => p && vive(p)).reduce((a, p) => a + p.gain, 0)),
      src: [],
      debut: 'accueil',
      noeuds: N,
      face: true
    };
  }

  /* ---------- l'embauche : chaque réponse vaut des euros de 2034 ---------- */
  let memoS = null;
  function fin2034(M, net) {
    // la mer de 2034 avec ce salaire d'embauche, par le même moteur que le reste de la page
    if (!memoS || memoS.M !== M) memoS = {M, V: {}};
    const b = B();
    if (memoS.V[net] == null) {
      const S = b.simDefaut(M);
      const T = b.simuler(M, Object.assign({}, S, {embauche: net})).traj;
      memoS.V[net] = T.A[T.A.length - 1];
    }
    return memoS.V[net];
  }
  function embauche(M) {
    const b = B(),
      S = b.simDefaut(M),
      base = b.n(S.embauche) || 2000,
      an = A().brutAn,
      cible = 2400,
      precis = an(cible) + 40,
      offre = an(base - 100),
      mi = an(base + 150),
      V = (net) => fin2034(M, net),
      dif = (net) => Math.round((V(net) - V(base - 100)) / 100) * 100,
      g = (net, t) => ({id: 'salaire', net, t}),
      hire = M.traj.hireM;
    const N = {
      accueil: {
        d: 'On est contents de votre travail. On vous propose un CDI à ' + ima(offre) + ' brut par an.',
        g: g(base - 100, 'La première offre'),
        c: [
          {
            t: "Merci, ça me touche. Je réfléchis et je vous réponds demain, d'accord ?",
            q: 2,
            p: 'On ne répond jamais tout de suite à une offre. Une nuit suffit pour préparer ton chiffre.',
            v: 'demain',
            f: ['temps']
          },
          {
            t: 'Je pensais à ' + precis.toLocaleString('fr-FR') + ' €.',
            q: 2,
            p: "Un chiffre précis pèse plus qu'un chiffre rond : dans l'étude de Columbia (1 254 personnes), la contre-offre reste plus près de la demande.",
            v: 'contre',
            f: ['chiffre']
          },
          {
            t: 'Super, je signe où ?',
            q: 0,
            p: "Tu viens d'accepter la première offre. Dix minutes de conversation de plus valent " + E(dif(cible)) + ' de 2034.',
            v: 'signe'
          }
        ]
      },
      demain: {
        d: 'Bien sûr. Alors, vous avez réfléchi ?',
        c: [
          {
            t:
              "Oui. En trois ans, voici ce que j'ai livré. Au prix du marché, je vise entre " +
              precis.toLocaleString('fr-FR') +
              ' et ' +
              Math.round((precis * 1.08) / 100) * 100 +
              ' €.',
            q: 2,
            p: "Tes résultats d'abord, puis une fourchette qui part de ta cible vers le haut : la même étude de Columbia montre qu'elle obtient mieux qu'un seul chiffre.",
            v: 'contre',
            f: ['chiffre', 'preuves']
          },
          {t: "J'aurais aimé un peu plus.", q: 1, p: "Un peu plus, c'est combien ? Sans chiffre, c'est l'autre qui choisit.", v: 'peu'},
          {t: "C'est bon, j'accepte.", q: 0, p: "Tu avais une nuit d'avance et tu n'as rien demandé.", v: 'signe'}
        ]
      },
      peu: {
        d: 'On peut monter à ' + ima(an(base - 50)) + '.',
        g: g(base - 50, 'Un petit effort'),
        c: [
          {
            t: "Je vois. Mon chiffre, c'est " + precis.toLocaleString('fr-FR') + ' €, et voici pourquoi.',
            q: 2,
            p: "Tu passes enfin d'un souhait à une demande.",
            v: 'contre',
            f: ['chiffre', 'preuves']
          },
          {t: "D'accord, merci.", q: 0, p: '50 € net de plus par mois, alors que le marché en paie plusieurs centaines.', v: 'signe'}
        ]
      },
      contre: {
        d: "C'est au-dessus de ce qu'on donne à un débutant.",
        c: [
          {
            t: "Je ne débute pas : je connais déjà vos outils et vos clients. Vous n'avez ni recrutement ni formation à payer.",
            q: 2,
            p: "Tu retournes l'argument : te garder coûte moins cher que te remplacer.",
            v: 'silence',
            f: ['preuves']
          },
          {
            t: 'Alors combien pouvez-vous ?',
            q: 1,
            p: 'Tu rends la main trop vite. Défends ton chiffre une fois avant de demander le leur.',
            v: 'mi'
          },
          {
            t: 'Oui, mais la vie est devenue très chère.',
            q: 0,
            p: "C'est vrai, mais une entreprise paie ce que tu apportes, pas ce que tu dépenses.",
            v: 'mi',
            h: -1
          }
        ]
      },
      silence: {
        d: 'Laissez-moi voir ce que je peux faire…',
        c: [
          {
            t: '(Tu ne dis rien et tu attends.)',
            q: 2,
            p: "Le silence est à lui. Le remplir te coûterait des centaines d'euros par an.",
            v: 'mi2'
          },
          {t: "Bon, sinon le montant du début, c'est bien aussi.", q: 0, p: 'Tu viens de négocier contre toi-même.', v: 'signe'}
        ]
      },
      mi: {
        d: 'Je peux monter à ' + ima(an(base)) + '.',
        g: g(base, 'Le salaire que tes prévisions supposent'),
        c: [
          {
            t: 'Merci. Il me reste un écart. Peut-on écrire une révision dans six mois, si mes objectifs sont tenus ?',
            q: 2,
            p: 'Quand le salaire bloque, on négocie la suite, par écrit.',
            v: 'suite',
            f: ['revision']
          },
          {t: "C'est d'accord.", q: 1, p: "Correct, et c'est exactement ce que tes prévisions supposent.", v: 'signe'}
        ]
      },
      mi2: {
        d: 'Je peux monter à ' + ima(mi) + ', pas plus.',
        g: g(base + 150, 'Un vrai geste'),
        c: [
          {
            t: 'On avance. À ' + precis.toLocaleString('fr-FR') + " €, je signe aujourd'hui.",
            q: 2,
            p: "Tu montres la ligne d'arrivée : un oui immédiat a de la valeur pour lui aussi.",
            v: 'gagne'
          },
          {
            t: 'Peut-on ajouter une révision écrite dans six mois et une aide pour mon carburant ?',
            q: 2,
            p: "Le salaire n'est pas tout : ces deux lignes valent aussi de l'argent.",
            v: 'suite',
            f: ['revision']
          },
          {t: "D'accord, je prends.", q: 1, p: "C'est déjà " + E(dif(base + 150)) + ' de plus en 2034 que la première offre.', v: 'signe'}
        ]
      },
      gagne: {
        d: "Bon… C'est d'accord pour " + precis.toLocaleString('fr-FR') + ' €.',
        g: g(cible, 'Ta cible'),
        c: [
          {
            t: "Merci beaucoup ! On écrit aussi un point salaire dans un an, et vous m'envoyez tout ça ?",
            q: 2,
            p: 'Tu as ton chiffre, sa trace écrite, et déjà la date du suivant.',
            v: 'fin',
            f: ['ecrit', 'revision']
          },
          {
            t: "Merci beaucoup ! Vous me l'envoyez par écrit ?",
            q: 2,
            p: "Une promesse d'embauche écrite, et c'est gagné.",
            v: 'fin',
            f: ['ecrit']
          },
          {t: 'Merci !', q: 1, p: "Demande l'écrit avant de fêter ça.", v: 'fin'}
        ]
      },
      suite: {
        d: "Ça, c'est possible. Je l'ajoute au contrat.",
        c: [
          {
            t: 'Parfait. Envoyez-moi la version écrite, je la lis et je signe.',
            q: 2,
            p: "Ce qui n'est pas écrit n'existe pas.",
            v: 'fin',
            f: ['ecrit']
          },
          {t: 'Très bien, merci.', q: 1, p: 'Vérifie que la révision est bien écrite dans le contrat.', v: 'fin'}
        ]
      },
      signe: {d: 'Parfait, je prépare le contrat.', fin: true, bilan: "C'est signé. Regarde ce que chaque étape de plus aurait changé."},
      fin: {
        d: "C'est fait. Bienvenue dans l'équipe !",
        fin: true,
        bilan: 'Tu as négocié avec des faits. Ton journal de réalisations fait la moitié du travail.'
      }
    };
    return {
      id: 'embauche',
      titre: "L'embauche de " + hire.slice(0, 4) + ' : ton salaire',
      qui: 'Ton responsable',
      role: "entretien d'embauche",
      groupe: 'rh',
      tel: '',
      horaires: null,
      minutes: 10,
      enjeu: dif(cible),
      enjeuTxt: E(dif(cible)) + " d'écart en 2034 entre la première offre et ta cible",
      salaire: true,
      avant:
        'Rendez-vous en ' +
        b.fml(hire) +
        '. Repère : ta page suppose ' +
        E(base) +
        ' versés chaque mois sur ton compte, impôt déjà retiré. Ta cible est ' +
        E(cible) +
        ', environ ' +
        E(an(cible)) +
        ' brut par an.',
      buts: [
        ['temps', 'Prendre une nuit avant de répondre'],
        ['chiffre', 'Donner un chiffre précis'],
        ['preuves', 'Parler de ce que tu as livré'],
        ['revision', 'Une révision écrite, avec une date'],
        ['ecrit', 'La promesse écrite']
      ],
      noter: null,
      phrases: [
        '« Merci. Je réfléchis et je vous réponds demain. »',
        "« Voici ce que j'ai livré en trois ans. »",
        '« Je vise ' + precis.toLocaleString('fr-FR') + ' € brut par an. »',
        "« Vous n'avez ni recrutement ni formation à payer. »",
        '« Peut-on écrire une révision dans six mois ? »'
      ],
      apres: 'Note chaque mois ce que tu livres au travail : le jour venu, ton argumentaire est prêt.',
      max: dif(cible),
      src: ['precis', 'fourchette'],
      debut: 'accueil',
      noeuds: N,
      face: true
    };
  }

  const TOUS = {operateur, assureur, banque, rh, embauche};
  let memo = null;
  function liste(M) {
    const s = window.PISTES ? window.PISTES.liste(M) : null;
    if (memo && memo.M === M && memo.s === s) return memo.L;
    const L = Object.keys(TOUS)
      .map((k) => {
        try {
          return TOUS[k](M);
        } catch (e) {
          console.error('appel ' + k, e);
          return null;
        }
      })
      .filter(Boolean);
    L.forEach((x) =>
      Object.keys(x.noeuds).forEach((n) => {
        const o = x.noeuds[n];
        if (o.c) o.c = o.c.filter(Boolean);
      })
    );
    memo = {M, s, L};
    return L;
  }
  const scenario = (M, id) => liste(M).find((x) => x.id === id) || null;

  /* ---------- jouer une conversation ---------- */
  function debut(sc, o) {
    const S = {sc, n: sc.debut, humeur: 3, f: {}, g: {}, L: [], pts: 0, max: 0, fini: false, o: o || {}};
    entrer(S);
    return S;
  }
  function entrer(S) {
    const x = S.sc.noeuds[S.n];
    (x.f || []).forEach((k) => {
      S.f[k] = 1;
    });
    if (x.g) S.g[x.g.id] = x.g;
    S.fini = !!x.fin;
    S.dit = Array.isArray(x.d) ? x.d[(S.o.v || 0) % x.d.length] : x.d;
  }
  function repondre(S, i) {
    // rend la réponse choisie, et place la conversation au nœud suivant
    const x = S.sc.noeuds[S.n],
      c = x.c[i];
    if (!c) return null;
    S.L.push({n: S.n, dit: S.dit, c, i, meilleur: x.c.reduce((a, y) => (y.q > a.q ? y : a), x.c[0])});
    S.pts += c.q;
    S.max += 2;
    S.humeur = Math.max(0, Math.min(5, S.humeur + (c.h || 0) + (c.q === 2 ? 0.5 : 0)));
    (c.f || []).forEach((k) => {
      S.f[k] = 1;
    });
    if (c.g) S.g[c.g.id] = c.g;
    S.n = c.v;
    entrer(S);
    return c;
  }
  function bilan(M, S) {
    // en euros sur un an (ou en euros de 2034 pour l'embauche), et ce qui a été demandé ou oublié
    const b = B(),
      G = Object.keys(S.g)
        .map((k) => S.g[k])
        .filter((g) => g && (g.mois || g.unique || g.net)),
      base = S.sc.salaire ? b.n(b.simDefaut(M).embauche) - 100 : 0,
      val = (g) => (g.net ? Math.round((fin2034(M, g.net) - fin2034(M, base)) / 100) * 100 : b.r2(b.n(g.mois) * 12 + b.n(g.unique)));
    const L = G.map((g) => ({g, v: val(g)})),
      tot = b.r2(b.sum(L, (x) => x.v)),
      dits = S.sc.buts.filter((x) => S.f[x[0]]).length;
    // la note : la moitié pour ce que tu dis, 30 points pour ce que tu as pensé à demander, 20 pour ce que tu ramènes
    const note = S.max
      ? Math.round((50 * S.pts) / S.max + (30 * dits) / S.sc.buts.length + 20 * Math.min(1, S.sc.max ? tot / S.sc.max : 1))
      : 0;
    return {
      L,
      total: tot,
      max: S.sc.max,
      note,
      faits: S.sc.buts.filter((x) => S.f[x[0]]),
      oublis: S.sc.buts.filter((x) => !S.f[x[0]]),
      rates: S.L.filter((x) => x.c.q < 2)
    };
  }
  // le meilleur chemin : parmi les bonnes réponses, celui qui ramène le plus d'argent, puis le plus d'objectifs (sert aux contrôles et au montant « possible »)
  function parfait(M, id) {
    const sc = scenario(M, id);
    let mieux = null,
      note = -1;
    const aller = (choix, n, vus) => {
      const x = sc.noeuds[n];
      if (x.fin) {
        const S = debut(sc);
        choix.forEach((i) => repondre(S, i));
        const r = bilan(M, S),
          v = r.total * 1000 + r.faits.length * 100 - choix.length;
        if (v > note) {
          note = v;
          mieux = S;
        }
        return;
      }
      if (choix.length > 14) return;
      x.c.forEach((c, i) => {
        if (c.q === 2 && vus.indexOf(c.v) < 0) aller(choix.concat(i), c.v, vus.concat(c.v));
      });
    };
    aller([], sc.debut, [sc.debut]);
    return mieux;
  }

  /* ---------- partir tout de suite ou attendre ? ---------- */
  function partirOuAttendre(M, sortie) {
    const b = B(),
      O = A().forfaitGain(M),
      net = b.r2((O.prix - O.free) * O.mois),
      g = b.r2(net - b.n(sortie));
    return {seuil: Math.round(net), gain: g, partir: g > 0, dep: O.dep, fin: O.fin, parMois: b.r2(O.prix - O.free)};
  }

  window.APPELS = {liste, scenario, debut, repondre, bilan, parfait, fin2034, partirOuAttendre, SOURCES};
})();
