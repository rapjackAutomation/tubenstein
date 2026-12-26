# Tubeenstein

Ride a bike around the inside of a winding, ever-changing tube, collect cookies, dodge monsters. Levels get longer, faster and nastier.

## Play (web)
```
npm run serve     # then open http://localhost:8080
```
Host `web/` on any static host (e.g. GitHub Pages). On Android Chrome use **Add to Home screen / Install app** (it's a PWA and works offline).

## Android APK
Push to GitHub: the **Android APK** workflow builds a debug APK artifact. Locally (needs JDK 17 + Android SDK):
```
npm install && npx cap add android && npx cap sync android && npm run android:apk
```
APK: `android/app/build/outputs/apk/debug/app-debug.apk`.

## Customize
Menu → **Customize**: upload your own photos for the rider, cookies, obstacles (multiple allowed) and tube wall texture; pick tube color/background and your name. Photos are downscaled and stored locally (never uploaded).

## Power-ups
🛡 shield (absorbs one hit), 🧲 magnet (grabs cookies from farther away), ⏱ slow-mo.

## Flying
Collect 3 ⭐ tokens to leave the tube and fly through the clouds for a few seconds: a line of cookies runs down the center and bombs hug the outside, so stay centered.

## Sound
Synthesized classical music: background themes (Für Elise, Minuet in G, Eine kleine Nachtmusik), cookies play *Ode to Joy* note by note, finishing a level plays Beethoven's 5th motif, plus effects for hits, shields, near misses, tokens and flying. Sound starts on your first tap/key press. Toggle with the speaker button.

## Controls
← → / A D, or touch & hold the left/right half of the screen.

## Intro, finish & iPhone sound
- Each level opens with an alien waving a "LV n" flag and posing (add a photo for the **Alien head** in Customize), then GO!
- Reaching the end triggers a bike stunt (flip/corkscrew + confetti) and a cinematic diagonal swipe to the continue screen.
- iOS: sound starts on your first tap; a silent keep-alive audio element lets sound play even with the ringer switch on silent.
