# Fabriquer la vidéo d'introduction

Hors du jeu. Les plans sont mis en scène dans `film.js` avec le vrai décor et les vrais joueurs (`js/voxel.js`), la bande-son dans `son.js` avec les bruitages du jeu et `js/musique-arcade.js`. Il faut Node avec Playwright, et `ffmpeg`.

1. `node outils/intro/tourner.js SORTIE/images 1920 1080 tous 2` (une image sur deux, soit 30 par seconde ; un nom de plan à la place de `tous` ne filme que lui).
2. `node outils/intro/tourner.js SORTIE 320 180 son`
3. `ffmpeg -framerate 30 -pattern_type glob -i 'SORTIE/images/*.jpg' -i SORTIE/son.wav -af "volume=1.5dB,alimiter=limit=0.89:level=0" -c:v libx264 -crf 22 -maxrate 7M -bufsize 12M -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart intro.mp4`
