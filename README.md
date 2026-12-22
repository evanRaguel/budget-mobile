# Budget

Page personnelle. **Aucune donnée ici** : la page lit ses chiffres dans un dépôt privé, au moment de l'ouverture, avec un jeton qui reste sur l'appareil. Sans ce jeton, elle ne montre qu'un écran d'accès.

- `index.html` et `neo/` : la page. Cinq espaces : Maintenant, Explorer, Futur, Gagner, Agent.
- `app.js`, `plus*.js`, `moteur/` : les calculs. `moteur/juge.js` les refait tous d'une autre façon et compare.
- `classique.html` : l'ancienne présentation, sur le même moteur.
- `sw.js` : la page s'ouvre sans réseau. À chaque nouvelle version, augmenter `V` et tenir la liste `BASE` à jour.
- `widget/budget-widget.js` : widget iPhone (Scriptable), Siri et notifications. Le jeton est rangé dans le trousseau de l'iPhone, jamais dans le code.
- `tools/` : outils de l'agent. `build.py` prépare et contrôle les données, `calc.js` calcule avec le moteur même de la page, `dehors.py` gère les chiffres venus d'autres sites.
