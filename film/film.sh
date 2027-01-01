#!/bin/bash
# film.sh [--keep] [teahouse|earthworks-hill|earthworks-pad ...]
#
# Films Studio from fresh clones and encodes the result for the web. With no
# names it makes every film. --keep also copies the finished films into
# src/assets/media. README.md says what each setting is and how to add a film.
set -euo pipefail
cd "$(dirname "$0")"; here=$PWD

# The versions the films in the site were made from. Move these on when you film again.
STUDIO_REF=${STUDIO_REF:-e7b68c1456df38d48f426d136dcb80b4300692ff}
EARTHWORKS_REF=${EARTHWORKS_REF:-v0.1.8}

[ -f local.env ] && . ./local.env
: "${ENGINE:?Set ENGINE in film/local.env to the ae program of an engine}"
: "${ASSETS:?Set ASSETS in film/local.env to a Minecraft 1.20.1 texture archive}"
: "${REGISTRY:?Set REGISTRY in film/local.env to a 1.20.1 block list from the .ae-world/registry of any world}"
WORK=${WORK:-$HOME/Library/Caches/assembly-film}
GIT=${GIT:-https://github.com/AssemblyEngineers}
ffmpeg=$(command -v ffmpeg)

keep=; films=()
for word in "$@"; do if [ "$word" = --keep ]; then keep=1; else films+=("$word"); fi; done
[ ${#films[@]} -gt 0 ] || films=(teahouse earthworks-hill earthworks-pad)

# film -> scene in Scenes.java, site folder, size on the web, seconds to hold the last frame
describe() {
  case $1 in
    teahouse) echo teahouse garden 1920x1080 1.2 ;;
    earthworks-hill) echo hill meadow 1080x1080 0.6 ;;
    earthworks-pad) echo shore shore 1920x1080 0.6 ;;
    *) echo "There is no film named $1." >&2; return 1 ;;
  esac
}
for film in "${films[@]}"; do describe "$film" >/dev/null; done
say() { printf '\n== %s\n' "$*"; }

# Checks out a version into its own clone. The clones belong to this script, so it resets them.
checkout() {
  [ -d "$WORK/$1" ] || git clone -q "$GIT/$1.git" "$WORK/$1"
  git -C "$WORK/$1" fetch -q origin
  git -C "$WORK/$1" checkout -q --force --detach "$2"
  git -C "$WORK/$1" clean -fdq
  say "$1 at $(git -C "$WORK/$1" log -1 --format='%h %s')"
}
mkdir -p "$WORK/out" "$WORK/web"

checkout assembly-studio "$STUDIO_REF"
studio=$WORK/assembly-studio
git -C "$studio" apply --3way "$here/capture/studio.patch"
cp capture/Film.java capture/Scenes.java "$studio/src/test/java/org/assemblyengine/studio/capture/"
(cd "$studio" && ./gradlew -q filmClasspath </dev/null)

checkout assembly-earthworks "$EARTHWORKS_REF"
(cd "$WORK/assembly-earthworks" && ./gradlew -q assemble </dev/null)
earthworks=$WORK/assembly-earthworks/build/libs/earthworks.jar
vanilla=$(ls "$(dirname "$ENGINE")"/packs/vanilla-1.20.1/*.jar)

[ -d "$WORK/venv" ] || { python3 -m venv "$WORK/venv"; "$WORK/venv/bin/pip" -q --disable-pip-version-check install numpy; }

for film in "${films[@]}"; do
  read -r scene site size hold <<<"$(describe "$film")"
  say "$film"
  set=$WORK/sites/$site; rm -rf "$set"; mkdir -p "$set"; cp -R sites/"$site"/. "$set/"
  "$WORK/venv/bin/python" world.py "$set" "$REGISTRY"
  if grep -q earthworks "$set/world.ae"; then
    (cd "$set" && "$ENGINE" component add --file "$vanilla" --file "$earthworks" </dev/null)
  fi

  # A home of its own, so filming never reads or changes your Studio settings. The harness wants it here.
  home=$studio/build/tmp/film; rm -rf "$home"; mkdir -p "$home/tmp"
  rm -f "$WORK/out/$scene-master.mp4"
  (cd "$studio" && HOME=$home PATH=/usr/bin:/bin "$(cat build/film-java.txt)/bin/java" \
    --add-exports=java.desktop/com.apple.eawt.event=ALL-UNNAMED --add-exports=java.desktop/com.apple.eawt=ALL-UNNAMED \
    --enable-native-access=ALL-UNNAMED -XX:MaxDirectMemorySize=1g -Xmx4g \
    -Djava.awt.headless=false -Dapple.laf.useScreenMenuBar=true -Dapple.awt.UIElement=true \
    -Duser.home="$home" -Djava.io.tmpdir="$home/tmp" -Dstudio.capture.root="$studio" -Dstudio.walk.only=film \
    -Dfilm.name="$scene" -Dfilm.site="$set" -Dfilm.out="$WORK/out" -Dfilm.engine="$ENGINE" -Dfilm.assets="$ASSETS" \
    -Dfilm.ffmpeg="$ffmpeg" -Dfilm.x="${WINDOW_X:-12000}" -cp "$(cat build/film-classpath.txt)" \
    org.assemblyengine.studio.capture.Walkthroughs </dev/null) >"$WORK/out/$scene.log" 2>&1 || true
  # The harness can end well after a scene has failed, so its log decides.
  if grep -q '^FAILED' "$WORK/out/$scene.log" || ! grep -q '^filmed' "$WORK/out/$scene.log"; then
    grep -A3 '^FAILED' "$WORK/out/$scene.log" || tail -5 "$WORK/out/$scene.log"
    echo "$film failed. The log is $WORK/out/$scene.log"; exit 1
  fi
  ./encode.sh "$WORK/out/$scene-master.mp4" "$film" "$size" "$WORK/web" "$hold"
  # One frame every 1.5 seconds, to look over before keeping the film.
  "$ffmpeg" -v error -y -i "$WORK/web/$film.mp4" -vf "fps=2/3,scale=900:-2,tile=3x6:padding=6" -frames:v 1 "$WORK/web/$film-sheet.jpg" </dev/null
  echo "Look at $WORK/web/$film-sheet.jpg"
  if [ -n "$keep" ]; then cp "$WORK/web/$film".{webm,mp4,jpg} ../src/assets/media/; echo "Copied to src/assets/media"; fi
done
