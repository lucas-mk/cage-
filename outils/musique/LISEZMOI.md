# Fabriquer la musique du menu

Hors du jeu : sert seulement à refaire `js/musique-*.js`. Il faut Python avec numpy, scipy, soundfile et mido, plus `ffmpeg`, `fluidsynth` et la banque d’instruments FluidR3 (paquet `fluid-soundfont-gm` sous Ubuntu ; sinon, son chemin dans `SF2`).

1. Dans un dossier de travail : `python musique.py` pour les trois morceaux, ou `python musique.py samba` (`funk`, `arcade`) pour un seul. La partition est dans le script.
2. `python ranger.py samba` (puis `funk`, `arcade`), puis `node build-fichier.js` à la racine du jeu.

Musiques originales, composées pour le jeu. Instruments : FluidR3 GM, © 2000-2002, 2008 Frank Wen, licence MIT.
