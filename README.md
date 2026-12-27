# Voxel Football, jeu de foot de 3 contre 3 à 5 contre 5

Ouvrir `cage.html` dans Chrome, Edge ou Firefox sur ordinateur, brancher la manette, appuyer sur un bouton.
Sur téléphone ou tablette, la même manette que celle du QR code s’affiche par-dessus le match.
« Jouer » ouvre le réglage du match, avec les derniers choix déjà remplis. « Ajouter un joueur » : une manette branchée rejoint avec ✕ ou A ; un téléphone, en scannant le QR code ; chaque téléphone qui le scanne devient une manette, le match reste sur l’ordinateur. Mêmes boutons qu’une vraie manette (✕ ○ □ △, L1, R1, deux sticks) ; stick gauche à fond pour sprinter, R1 seul pour protéger le ballon.
Super frappe : la jauge sous le score se remplit avec les beaux gestes ; pleine, maintenir Tir à fond.
Petites cages (sans gardien) : personne n’entre dans le demi-cercle sauf pour un ballon qui y traîne, et un tir parti de son propre camp ne compte pas.
Clôture : un tir violent, une super frappe ou un tacle glissé casse un panneau (environ 2 m) ; le jeu continue derrière, dans le couloir. Tout est réparé au match suivant.
Ballon libre : appuyer sur tir, centre ou passe juste avant de le toucher le joue en une touche ; le tacle ne part que si un adversaire y arrive avant.
Ballon en l’air : tir avant de le recevoir donne une volée, une tête, une tête plongeante (ballon devant soi, à mi-hauteur) ou un retourné (dos au but, ou ballon qui retombe derrière soi). Le geste part 0,2 s avant la frappe ; si quelqu’un touche le ballon avant, il part dans le vide. Réglages dans `ACRO` et `gesture` de `js/sim.js`.
Combinaisons : après une passe au sol, le passeur propose souvent le une-deux ou un troisième joueur part dans l’espace (`combine`) ; quand le ballon est sur l’aile près du but, un partenaire file au second poteau (`flood`). L’ordinateur le fait aussi, selon le niveau (`duo`). Pas à l’entraînement.
Tacle sans ballon : on peut tacler un adversaire qui n'a pas le ballon, vers le stick ; glissé, il éclate en cubes, debout, il trébuche. Pas de faute, mais les gardiens sont protégés. L'ordinateur le fait aussi, de plus en plus souvent selon le niveau.
Gardien : près de sa cage, il sort et plonge mains en avant dans les pieds de l'attaquant ; un geste technique au bon moment l'élimine. Un humain qui dirige le gardien plonge avec le bouton de tacle.
Appels de balle : les coéquipiers partent en profondeur, en diagonale, sur l'aile ou en appui, bras levé quand ils demandent le ballon.
Entrée des équipes : au début du match, l’arbitre et les deux files sortent du tunnel, s’alignent, saluent et rejoignent leur place (6 à 8 s). ✕, Entrée ou une touche de l’écran la passe ; en ligne, c’est l’hôte qui décide. Pendant ce temps, les compositions s’affichent en bas de l’écran (`drawTeams` dans `js/main.js`) : numéros, noms et placement de chaque équipe. Réglages dans `enter` de `js/sim.js`. Absente de l’entraînement.
Traces : les tacles creusent un sillon de cubes et un joueur désintégré laisse les siens au sol, jusqu’à la fin du match.
Balayeurs : deux employés viennent nettoyer les vieilles traces quand le jeu est loin et fuient quand il approche ; un tir violent ou un tacle glissé les fait éclater.
Public : chaque moitié de tribune soutient une équipe. Elle s’excite quand son équipe approche du but, craque des fumigènes (coup d’envoi, super frappe prête, but, fin serrée, victoire) et lance des petits papiers sur le terrain, que les balayeurs ramassent.
Arbitre : maillot rayé noir et blanc, il suit le jeu à distance ; le ballon rebondit sur lui, et un tir violent ou un tacle glissé le fait éclater avant qu’il revienne. Il lève le bras au coup d’envoi, montre le rond central après un but et lève les deux bras à la fin. Absent de l’entraînement.
Entraînement : dix exercices courts (passes, tirs, frappe enroulée, balle piquée, centre, profondeur, gestes, défense, super frappe), enchaînés ou au choix, et un terrain libre. La consigne affiche les touches de l’appareil utilisé ; les exercices réussis sont retenus dans le navigateur.
Équipes : huit sélections de 1998 (France, Brésil, Pays-Bas, Croatie, Italie, Argentine, Angleterre, Allemagne), avec leurs joueurs, numéros et couleurs, dans `js/teams.js`. On choisit son équipe et son adversaire ; si les maillots se ressemblent, une équipe met sa tenue de rechange. Celui qui dirige toute l’équipe garde les vrais joueurs ; en « Un joueur chacun » et à l’entraînement, son personnage prend la place de l’un d’eux.
Tournoi : deux demi-finales et une finale, seul, à deux ou en ligne ; les matchs sans humain sont simulés.
À plusieurs : un écran demande le mode. « 1 contre 1 » : chacun dirige toute son équipe. « Un joueur chacun » : chacun garde son joueur et choisit son côté (manette, clavier, téléphone ou en ligne), 5 au maximum par équipe. « Places vides » décide du reste : « Personne » (équipes inégales possibles, petites cages, terrain à la taille des équipes, `solo` dans `js/sim.js`) ou « L’ordinateur », qui complète au format réglé (`own`).
Entre deux matchs à plusieurs, l’écran de fin (ou le tableau du tournoi) attend que chaque joueur du match suivant appuie sur « Prêt », avec sa manette, son clavier, son téléphone ou à distance ; quand tous l’ont fait, un compte à rebours de 5 secondes lance le match ; si l’un d’eux annule ou s’en va, il s’arrête.
Coupure en ligne : l’invité se reconnecte tout seul pendant 25 s et reprend son joueur, que l’ordinateur dirige entre-temps ; recharger la page y ramène aussi. En « Un joueur chacun », si l’équipe se retrouve vide, le match s’arrête 20 s pour l’attendre (`WAIT`, `held` dans `js/main.js`). Qui arrive en cours de match le regarde jusqu’au suivant. L’affichage de l’invité recule de 50 à 200 ms selon la régularité de la liaison (`needs`, `delay`). Le lien d’invitation fait entrer directement quand on a déjà un nom.
Départ de l’hôte : chaque seconde, l’hôte envoie à ses invités de quoi reprendre le match (`makeWill`). S’il s’en va, le premier d’entre eux (ordinateurs avant téléphones) devient l’hôte (`claim` dans `js/net.js`, `crown` dans `js/main.js`, `adopt` dans `js/sim.js`) et les autres le rejoignent ; le code reste le même. Un hôte seulement coupé rejoint le match à son retour. Les téléphones-manettes branchés sur l’ordinateur parti ne suivent pas.
En ligne : chacun ouvre le même `cage.html`, l'un crée un match et donne le code aux autres.

- `js/sim.js` : règles, physique, ordinateur (sans rendu, tourne sous Node)
- `js/teams.js` : équipes, joueurs, maillots et tenues de rechange
- `js/drills.js` : exercices de l’entraînement (consignes, mise en place, réussite ou raté)
- `js/crowd.js` : public, fumigènes et petits papiers
- `js/voxel.js` : décor et joueurs, `js/kit3d.js` : outils 3D et animation
- `js/net.js` : liaison entre navigateurs (WebRTC via PeerJS), l’hôte fait tourner le match ; reconnexion d’un invité (`retry`) et saut de photos quand la liaison est engorgée (`all`)
- `js/main.js` : écrans, caméra, ralenti, salon, synchronisation ; `js/input.js` : manettes et clavier ; `js/audio.js` : sons
- `js/touch.js` : manette à l’écran (deux sticks, ✕ ○ □ △, L1, R1), commune au jeu sur téléphone et à la page du QR code
- `manette.html`, `manette.css`, `js/manette.js` : page ouverte par le QR code, un invité sans image (`g.pad` dans `js/net.js`) ; `js/emotes.js` : émotes communes aux deux pages
- Après une modification : `node build-fichier.js` régénère `cage.html` et les empreintes de `index.html` et `manette.html`
