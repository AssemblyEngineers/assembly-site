# Studio films

The films in `src/assets/media` show the real Studio at work. `film.sh` makes them from fresh clones of Studio and Earthworks, so they can be made again whenever Studio changes.

| Film | Where it shows | Scene | World | What happens |
| --- | --- | --- | --- | --- |
| `teahouse` | Home, main | `teahouse` | `sites/garden` | A jetty is added in the source, then dragged through the gate in 3D |
| `earthworks-hill` | Home, square | `hill` | `sites/meadow` | A hill is outlined, given a height, solved and accepted |
| `earthworks-pad` | Earthworks page | `shore` | `sites/shore` | A pad is drawn, solved, planned and compared with the old ground |

## Make the films

You need macOS, ffmpeg with libx264 and SVT-AV1, Python 3 and a JDK that Gradle can use. Write `film/local.env`, which git ignores:

```sh
ENGINE=/path/to/runtime/ae          # packs/vanilla-1.20.1 must be beside it
ASSETS=/path/to/assets-1.20.1.zip   # the texture archive Studio made from a game client
REGISTRY=/path/to/registry.json     # any 1.20.1 block list, from a world's .ae-world/registry
```

Then:

```sh
./film/film.sh                      # all of them
./film/film.sh teahouse             # one
./film/film.sh --keep teahouse      # and copy it into src/assets/media
```

Clones, masters and encoded films go to `~/Library/Caches/assembly-film`. Look at `web/<film>-sheet.jpg` there, and watch the film, before you keep it. The window opens off the screen and never takes the focus. Set `WINDOW_X=0` to watch it work.

## Move to a newer Studio

1. Run `STUDIO_REF=origin/main EARTHWORKS_REF=origin/main ./film/film.sh`. Set `ENGINE` to one that this Studio accepts.
2. If the patch doesn't apply or the code doesn't compile, fix it in the clone, then save it with `git diff HEAD -- . ':!*/Film.java' ':!*/Scenes.java' > film/capture/studio.patch`. Copy changes to `Film.java` and `Scenes.java` back to `film/capture`.
3. If a scene fails, its log is `out/<scene>.log`. Usually a button has a new name or a step has moved.
4. Look at the sheets, run again with `--keep`, and write the new versions into the top of `film.sh`.

Do this when the films no longer look like the Studio people download.

## How it works

- `world.py` makes up a landscape and writes it as a world snapshot with a block list. No server and no one's real world is involved. The same seed gives the same ground.
- `sites/` holds the world that each film opens, with one assembly in it. Studio edits a copy. `Film.java` saves the texture archive for that copy, because Studio before a6cadb9b doesn't pick up a remembered archive in a world (ASS-1030). If a sheet is gray, look there first.
- `capture/studio.patch` adds a `film` walk to Studio's own walkthrough harness, and three small hooks. It also turns off `-Werror`. It is for the clone only.
- `capture/Film.java` is the camera crew. For each frame it sends the input, waits until the 3D view is current, paints the window at twice its size, draws the pointer and hands the frame to ffmpeg. Film time doesn't depend on how fast the computer is.
- `capture/Scenes.java` holds the scenes.
- `encode.sh` blends the end into the start for the loop, and writes AV1, H.264 and a poster.

Only frames count as time. Anything between two frames, such as a solve, is left out of the film.

## Add a film

1. Add a scene to `Scenes.java` and its name to `play`. Start from the scene closest to yours.
2. Add a world under `sites/` if none fits, with its `.ae-world/format.json`, and a line to `describe` in `film.sh`.
3. Film it, then give a `MediaSlot` its `name`.

In a scene, `open` opens a file with the camera in place, and `film.roll` and `film.cut` start and stop. Between them, use `move`, `click`, `doubleClick`, `press` and `release` for the pointer, `glide` and `drag` for the camera, and `hold` to let the viewer read. `film.project(x, y, z)` gives the window point of a block, and `film.at(component, .5, .5)` that of a button. `film.still("name")` saves one picture, which is the quick way to try cameras and steps before filming.

`film.square(x)` films a square as tall as the window, and `film.aim(x)` slides it. Use it for square slots. A narrow window leaves too little room for the preview.

### What makes a good one

- Tell one story in about 20 seconds: a change, its effect, and a last look at the result.
- Show the cause and the effect in the same frame.
- Move the camera slowly and only when nothing else moves. Hold for a second after each change.
- Add whole elements at once. Half-typed source shows an error at every step.
- End on finished ground with nothing selected, so no outlines cover it.

### What tripped us up

- A tool isn't ready when its button is pressed. Call `started` before the first click, or that click is lost.
- Grips appear only on the selected element. Click it first, then drag.
- Solve is offered only while the caret is inside the earthwork.
- Clicks on a slope land a few blocks from where you aim, and tufts of grass count as ground. Read the numbers Studio wrote, then correct the aim.
- Try a solve from the command line with `ae solve` before you film it. It's much quicker, and says why a shape is refused.
- A `ridge` landform ends in a sheer face at each end of its line, so slope limits refuse it on flat ground. Draw a long outline with the Landform tool instead.
- In a plan's After view, faces that a cut uncovers in untouched ground are flat grey. `earthworks-pad` only adds ground for this reason. Check whether Studio still does this.
- After Accept, removed ground stays bright green until there is a plan.
- The plan dialog is a window of its own and isn't filmed. `makePlan` confirms it between frames.
