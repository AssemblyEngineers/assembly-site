---
name: assembly-engine
description: Write Minecraft Java builds as Assembly Engine designs (.ae files) and check them with the ae command. Use it in a folder that has a world.ae, when asked to design, change, plan, or render an Assembly Engine build, or when ae prints a finding such as AE4091.
---

# Assembly Engine

Assembly Engine builds in a Minecraft Java world from text. A world is the folder for everything built on one server. The design is an assembly, a folder inside it whose `.ae` files describe the build. `ae plan` compares them with a saved copy of the blocks on the server and lists every block it would change. A person looks at the plan and applies it.

If the world has an `AGENTS.md`, or the person has told you otherwise, that comes before what is written here.

## A complete world

```ae
# world.ae, at the top. It holds one world block and nothing else.
world meadow {
  format = 2
  language = 1
}
```

```ae
# garden_wall/assembly.ae. The folder has the assembly's name.
assembly garden_wall {
  dimension = "minecraft:overworld"
  bounds = { min = [0, -64, 0] max = [15, -45, 15] }
}
```

```ae
# garden_wall/wall.ae, or any other name. Every .ae file in the folder is read.
cells wall {
  box = { min = [3, -60, 5] max = [11, -57, 5] }
  block = "minecraft:stone_bricks"
}

# Written after the wall in the same file, so it takes the blocks they share.
cells window {
  box = { min = [6, -59, 5] max = [8, -58, 5] }
  block = "minecraft:glass"
}

cells coping {
  box = { min = [3, -56, 5] max = [11, -56, 5] }
  block = "minecraft:stone_brick_slab"
  properties = { type = bottom }
}
```

- `cells` fills a box with one block. Positions are `[x, y, z]`: x grows to the east, y up, z to the south. Both corners are part of the box, so 3 to 11 is 9 blocks.
- Names use lowercase letters, digits, and underscores, and start with a letter. No two elements in an assembly share a name. Commands and findings use the full name, such as `garden_wall.window`.
- Members go on separate lines, or have a space between them. Commas go only between the items of a list.
- A `template` describes an element once: `template cells post(at) { box = { at = $at size = [1, 4, 1] } block = "minecraft:spruce_log" }`, and then `cells north_post = post(at = [4, -60, 5])` for each copy. Several copies can share a block: `cells post_row = post { each west(at = [4, -60, 5]) {} each east(at = [9, -60, 5]) {} }` makes `post_row_west` and `post_row_east`. An input has one value: no lists and no calculations. `ae` 0.7.0 and older refuse templates.
- There are no loops, calculations, or imports. Write every position out, or write a script that writes the file.
- A box of `"minecraft:air"` written after a wall cuts a hole in it. Add `adopt = in_place` to it where there is air already, or the plan warns with AE5007 that it wrote nothing.
- `world.lock` names `vanilla_1_20_1` when the world has the vanilla block pack, which stairs, fences, panes, and walls need.
- In a flat world the top of the grass is at y -61, so the first block above it is at -60.

## The loop

1. Read `world.ae`, the `assembly.ae` one folder down, and the design files beside it. A folder with a `site.ae` instead is from `ae` 0.5: leave converting it to the person. Build only inside `bounds`.
2. Find the snapshot and the registry. Their hashes are the file names in `.ae-world/snapshots` and `.ae-world/registry`, and the first six characters are enough. If there is none, or more than one and nobody said which, ask.
3. Look at the ground before you choose a height: `ae query --snapshot <hash> --min x,y,z --max x,y,z`. It prints a line for every row of every layer, so ask for one column at a time.
4. Edit the design files. Give every element a name that says what it is. Then run `ae fmt`.
5. Run `ae --json plan --assembly <name> --snapshot <hash> --registry <hash>` and read `findings` on the last line. A plan is written and the exit status is 0 even when an error in `findings` keeps it from being applied.
6. Run `ae explain <code>` on any code you don't know, fix the design, and plan again.
7. When `findings` is empty, or holds only warnings you can explain, draw the plan and look at the picture: `ae render <plan> --assets <archive> --view iso --image after`. The archive is the game's client jar or a copy of its assets, which the person supplies. An empty list doesn't mean that the build looks right. `iso` looks from the southeast. Add `--orbit 180` to see the back, or 45, 135, 225, and 315 to face the south, west, north, and east sides. Each of these replaces the one before it, so look at it before you draw the next.
8. Tell the person the plan id, what it builds, any warnings that are left, and anything you are unsure of.

## Rules of the language that are easy to miss

- Block state goes in properties, not in the block name:
  block = "minecraft:lantern"
  properties = { hanging = true }
- Lists have no trailing comma.
- cells can't place blocks that store data, such as chests, barrels, signs, beds
  and banners. Leave a space and tell the person to add them by hand.
- Stairs, fences, panes and walls need the vanilla block pack. If you see AE5271,
  ask the person to add it.
- Deleting an element does not remove its blocks from the server. If it was
  already applied, keep the element, set its block to "minecraft:air", and plan
  that. Delete the element only after a person has applied it. If there was
  ground there before, put the ground block back instead of air.
- A bridge, wall, tunnel or lock that was applied is taken out with
  remove = yes. Never delete its files in data/solved to get rid of AE2342.
  Put the element back as it was, add remove = yes, and tell the person.
- Later elements in a file win over earlier ones where they overlap. Two files
  may not claim the same block.

## Leave these to the person

- Do not run ae apply, ae rollback, ae fetch, ae info or ae receipt.
- Do not run ae component add or ae component remove.
- Do not change world.ae.
- Do not read or edit servers.json or any key.
- Do not loosen a protection or widen the bounds in assembly.ae to make a finding
  go away. Ask. The same goes for adding a downgrade.
- Do not edit or delete anything in .ae-world or in an assembly's data folder
  by hand. .ae-world holds the record of what was built.

## Where to look things up

These files come with the skill. Read the one you need, not all of them.

- [references/language.md](references/language.md): the whole language, with a page for each block type in `references/language/`
- [references/language/block-states.md](references/language/block-states.md): which way stairs, doors, logs, and torches face
- [references/recipes.md](references/recipes.md): roofs, doorways, round shapes, and other jobs, one page each
- [references/commands.md](references/commands.md): every command, its JSON output, and the exit statuses

The rest is online. Any page of the documentation is Markdown when you add `.md` to its address.

- Every page: https://assemblyengine.org/llms.txt
- One finding: `ae explain AE4091`, or https://assemblyengine.org/docs/latest/reference/findings/ae4091.md
- Extensions to the engine, which are written in Java: https://assemblyengine.org/docs/latest/extensions/overview.md
