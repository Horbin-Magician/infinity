# Character assets

## Player

`traveller.glb` is the original HD Ink Traveller for Project Infinity. The
mesh, vertex colours, rig and motions were authored locally from the project's
character studies. The three original movement loops and 17 game animations
share a 37-joint skeleton. The turnaround was produced with ImageGen for
this project. The game mesh was built locally without a cloud 3D service.

In the source repository see `art/traveller/README.md` and
`docs/09-MODEL-PIPELINE.md`. Use `npm run model:check` to verify the shipped
asset. Run `npm run model:build -- --compare` with Node 22.18+ and Blender
to rebuild the mesh, vertex occlusion, animation library and softened surfaces
under `.model-build/traveller/` and compare with this file. After review,
`npm run model:publish` backs up and replaces a changed local HD asset.
Preserve triangle order when using the embedded `shadowIndexCount` ranges.

## Seven realm characters

The seven `enemy_*.glb` files are original Project Infinity models. Their
concept sheets were produced with ImageGen. The meshes, pigments, rigging,
animation and vertex occlusion were built locally from the project's art
sources. No cloud 3D generation service was used.

See `art/cast/README.md` for the designs, budgets and validation steps.
Run `npm run cast:check` to verify the shipped files,
`npm run cast:build -- --compare` to reproduce them and `npm run cast:review` to generate the
Blender projects and calibrated turnarounds. Preserve both `shadowIndexCount`
and `fieldIndexCount` ranges and the `_INK` vertex attribute.

## Archived rival and infected

These three files are retained in `art/legacy/` for local comparison and
compatibility tests. They are excluded from the production build.

Author: Quaternius — https://quaternius.com/
Pack: Zombie Apocalypse Kit (March 2024)
Source and license statement: https://quaternius.com/packs/zombieapocalypsekit.html
License: CC0 1.0 Universal — https://creativecommons.org/publicdomain/zero/1.0/
Retrieved: 2026-11-26

- survivor.glb: Characters_Matt.gltf (rig, atlas and 20 animation clips)
- infected.glb: Zombie_Basic.gltf (rig, atlas and 16 animation clips)
- brute.glb: Zombie_Chubby.gltf (rig, atlas and 16 animation clips)

Original files come from the author's linked public Drive folder:
https://drive.google.com/drive/folders/1mWP6sCHun7OUMHQeDNZLrXTteXlzWg_t

Packaging is reproducible with scripts/art/package-models.py. Source SHA-256 hashes
are embedded in each GLB's asset.extras. The original files' embedded textures,
skinning and animation tracks are preserved. Runtime art direction adjusts scale,
material response, weapon visibility and gameplay attachments.

The Drive folder's generic License.txt names an older Platformer pack; the
pack-specific author page above independently states CC0 for Zombie Apocalypse Kit.
