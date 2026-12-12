/**
 * Bake the game library and soft surfaces onto the HD traveller, retaining
 * original skin weights, shadow ranges and all three locomotion loops.
 * Part of npm run model:build. With no arguments, reuse the shipped surface
 * and write only to the staging directory. Publication is a separate step.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AnimationMixer, Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TravellerArm, TravellerLimb } from '../../src/render/models/travellerPose.ts';
import { softenTraveller } from './soften-traveller.mjs';

const shipped = fileURLToPath(new URL('../../public/assets/models/traveller.glb', import.meta.url));
const out = process.argv[3] ? resolve(process.argv[3]) :
  fileURLToPath(new URL('../../.model-build/traveller/traveller.glb', import.meta.url));
if (out === shipped) throw new Error('Use npm run model:publish to replace the game asset');
const bytes = readFileSync(process.argv[2] || shipped);
const end = 20 + bytes.readUInt32LE(12);
const gltf = JSON.parse(bytes.subarray(20, end).toString());
if (!gltf.asset.extras?.bakedAO || gltf.animations.slice(0, 3).map(a => a.name).join() !== 'Idle,Walk,Run' ||
    gltf.meshes[0].name !== 'InkTraveller' || gltf.skins[0].joints.length !== 37)
  throw new Error('Expected the rigged traveller with vertex AO or its baked game version');

const { scene, animations } = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''
);
const mixer = new AnimationMixer(scene);
const joint = name => scene.getObjectByName(name);
const hips = joint('Hips');
const bones = gltf.nodes.map(n => joint(n.name.replaceAll('.', '')));
const right = new TravellerArm(scene, 'R'), left = new TravellerArm(scene, 'L');
const legs = ['L', 'R'].map(side => new TravellerLimb(scene, 'Leg', side));
const { DEG2RAD: rad, smoothstep: ease } = MathUtils;
const turn = new Quaternion(), angles = new Euler(0, 0, 0, 'YXZ');
const pos = new Vector3(), target = new Vector3(), pole = new Vector3(0, 0, 1);
const tau = Math.PI * 2;
const pulse = (t, start, peak, stop) => ease(t, start, peak) * (1 - ease(t, peak, stop));

function rotate(name, pitch = 0, yaw = 0, roll = 0) {
  joint(name).quaternion.multiply(turn.setFromEuler(angles.set(pitch * rad, yaw * rad, roll * rad)));
}

// Lower the pelvis while keeping the soles planted. The front folds clear
// the leading knee, while the back folds hang almost vertically.
function bend(drop) {
  hips.position.y -= drop;
  hips.position.z -= drop * .39;
  for (const [i, leg] of legs.entries()) {
    leg.offset(target);
    target.y += drop;
    target.z += drop * .39;
    leg.solve(target, pole, turn.identity());
    rotate(i ? 'CoatFrontR' : 'CoatFrontL', leg.upper.rotation.x / rad - 3);
    rotate(i ? 'CoatBackR' : 'CoatBackL', 14 * drop);
  }
}

function aim(t, gait) {
  const swing = Math.cos(t * tau + .32) * gait;
  rotate('Torso', 4, -7 + swing * 9, 0);
  rotate('Head', -3, 7 - swing * 6);
  right.pose(-.06, -.083 - gait * .055, .394, 98, 7, 0, 1);
  left.pose(.029, -.116 - gait * .055, .367, 101, -12, -16, .88);
}

// Native upper body keys. A short anticipation, fast crossing and a long
// recovery leave enough time to read the pose at the field camera's scale.
function strike(t, thrust, running) {
  const draw = pulse(t, 0, .18, .42);
  const extend = pulse(t, .18, .42, .83);
  const follow = pulse(t, .38, .58, 1);
  const twist = thrust ? 12 * draw - 22 * extend : 32 * draw - 30 * extend - 17 * follow;
  if (!running) bend(.03 * draw + .082 * extend + .04 * follow);
  rotate('Abdomen', -4 * draw + 12 * extend, twist * .35);
  rotate('Torso', 4 + 4 * follow, twist * .65, 6 * draw - 7 * follow);
  rotate('Head', -5, -twist * .77);
  if (thrust) {
    right.pose(-.24 - .04 * draw + .132 * extend, -.26 + .16 * extend, .30 - .19 * draw + .17 * extend,
      24 + 18 * draw - 23 * extend, 9 - 7 * draw + 14 * extend, 7 * draw, 1);
  } else {
    right.pose(-.24 - .18 * draw + .215 * extend + .185 * follow,
      -.26 + .37 * draw + .18 * extend - .028 * follow, .30 - .2 * draw + .105 * extend - .08 * follow,
      24 + 72 * draw - 18 * extend - 34 * follow, 9 - 35 * draw + 29 * extend + 35 * follow, -15 * draw + 24 * follow, 1);
  }
  left.pose(.27 - .095 * draw + .095 * extend, -.34 + .22 * draw + .07 * follow,
    .15 + .15 * draw - .31 * extend, 59 + 10 * draw, -13, 0, .62);
  for (const side of ['L', 'R']) rotate('Wind1' + side, -7 * extend, -twist * .54, 6 * follow);
}

function jump(t, stage) {
  const air = stage === 'Jump_Idle';
  const start = stage === 'Jump';
  const amount = air ? 1 : start ? ease(t, .23, 1) : 1 - ease(t, 0, .41);
  const compression = air ? 0 : start ? pulse(t, 0, .26, .65) : pulse(t, .25, .52, 1);
  const height = air ? .20 + .074 * Math.sin(Math.PI * t) ** 2 : .2 * amount;
  bend(.144 * compression);
  hips.position.y += height;
  rotate('Abdomen', 16 * compression + 7 * amount);
  rotate('Head', -9 * compression - 4 * amount);
  for (const [i, side] of ['L', 'R'].entries()) {
    const s = i ? -1 : 1;
    rotate('UpperLeg' + side, (i ? -48 : 5) * amount);
    rotate('LowerLeg' + side, (i ? 55 : 43) * amount);
    rotate('Foot' + side, (i ? -4 : -23) * amount);
    rotate('CoatFront' + side, (i ? -49 : -5) * amount);
    rotate('CoatBack' + side, 21 * amount);
    rotate('UpperArm' + side, 32 * compression - (i ? 7 : 57) * amount, 0, s * 31 * amount);
    rotate('LowerArm' + side, -27 * amount);
    rotate('Wind1' + side, (start ? -17 : 14) * amount);
  }
}

// Death is a staged collapse to the knees and then the forearms. Sample
// the actual deformed vertices so neither boots nor sleeves cross the floor.
const meshes = gltf.meshes.map(m => joint(m.name));
function fall(t) {
  const kneel = ease(t, 0, .49);
  const fall = ease(t, .28, .84);
  const settle = ease(t, .81, 1);
  hips.position.z += .04 * kneel + .32 * fall;
  rotate('Hips', 79 * fall + 8 * settle);
  rotate('Abdomen', 24 * kneel - 15 * fall);
  rotate('Torso', 14 * kneel - 13 * fall, 6 * kneel - 6 * fall);
  rotate('Head', 19 * kneel - 18 * fall, -50 * fall);
  for (const [i, side] of ['L', 'R'].entries()) {
    const s = i ? -1 : 1;
    rotate('UpperLeg' + side, -44 * kneel + 39.5 * fall, 0, s * 7 * kneel);
    rotate('LowerLeg' + side, 119 * kneel - 109 * fall);
    rotate('Foot' + side, -21 * kneel + 35 * fall);
    rotate('CoatFront' + side, -53 * kneel + 57 * fall);
    rotate('CoatBack' + side, 28 * kneel - 22 * fall);
    rotate('UpperArm' + side, -42 * kneel - (i ? 61 : 34) * fall, 0, s * (22 * kneel + 16 * fall));
    rotate('LowerArm' + side, -45 * kneel + 27 * fall);
    rotate('Wind1' + side, 18 * kneel - 13 * fall, -9 * fall);
    rotate('Wind2' + side, 7 * fall, -(30 + 3 * s) * ease(t, .58, 1));
    rotate('Wind3' + side, 7 * fall, -8 * settle);
  }
  const brace = ease(t, .36, .81);
  left.pose(.495, .178, .083, 182, 68, 5, .22, brace, 1.6);
  right.pose(-.545, .054, .10, 188, -71, -14, .25, brace, 1.1);
  scene.updateMatrixWorld(true);
  let floor = Infinity;
  for (const m of meshes) {
    for (let i = 0; i < m.geometry.attributes.position.count; i++)
      floor = Math.min(floor, m.getVertexPosition(i, pos).y);
  }
  hips.position.y -= floor;
}

function pose(name, t) {
  switch (name) {
    case 'Idle_Gun': return aim(t, 0);
    case 'Walk_Gun': return aim(t, .53);
    case 'Run_Gun': return aim(t, 1);
    case 'Slash': case 'Stab': case 'Run_Slash': case 'Run_Stab':
      return strike(t, name.endsWith('Stab'), name.startsWith('Run'));
    case 'Jump': case 'Jump_Idle': case 'Jump_Land': return jump(t, name);
    case 'Death': return fall(t);
    case 'Duck': {
      const down = ease(t, 0, .28) * (1 - ease(t, .71, 1));
      bend(.285 * down);
      rotate('Abdomen', 22 * down);
      rotate('Head', -13 * down);
      for (const side of ['L', 'R']) rotate('LowerArm' + side, -54 * down);
      break;
    }
    case 'HitReact': {
      const hit = pulse(t, 0, .19, .79);
      const recover = pulse(t, .34, .69, 1);
      bend(.085 * hit + .028 * recover);
      rotate('Abdomen', -12 * hit + 10 * recover, 11 * hit);
      rotate('Torso', -8 * hit + 3 * recover, 5 * hit, -8 * hit);
      rotate('Head', -16 * hit + 5 * recover, 21 * hit);
      for (const side of ['L', 'R']) {
        rotate('UpperArm' + side, -25 * hit, 0, (side === 'L' ? 18 : -12) * hit);
        rotate('LowerArm' + side, -31 * hit);
        rotate('Wind2' + side, 19 * recover - 9 * hit);
      }
      break;
    }
    case 'Punch': {
      const guard = ease(t, 0, .25) * (1 - ease(t, .73, 1));
      const jab = pulse(t, .17, .39, .72);
      bend(.053 * jab);
      rotate('Torso', 10 * jab, 10 * guard - 35 * jab);
      rotate('Head', -5 * jab, -9 * guard + 27 * jab);
      right.pose(-.16 + .086 * jab, -.08 + .12 * jab, .21 + .258 * jab, 93, 8, -41, 1, guard);
      left.pose(.10, -.04, .235, 129, -20, 2, 1, guard);
      break;
    }
    case 'Wave': {
      const up = ease(t, 0, .24) * (1 - ease(t, .76, 1));
      const wave = Math.sin(3 * tau * t);
      right.pose(-.365 + .085 * wave, .121, .178, 166, 0, 32 + 16 * wave, 0, up, 1.1);
      rotate('Head', 3 * up, -8 * up, 5 * up);
      break;
    }
    case 'Yes': case 'No': {
      const nod = name === 'Yes';
      const signal = Math.sin(Math.PI * t) ** 2;
      const beat = Math.sin(2 * tau * t);
      rotate('Neck', nod ? (3 + 7 * beat) * signal : 0, nod ? 0 : 9 * beat * signal);
      rotate('Head', nod ? (7 + 12 * beat) * signal : 0, nod ? 0 : 24 * beat * signal, 3 * signal);
      break;
    }
    default: throw new Error(name);
  }
}

// All buffer views in this asset are consecutive and four-byte aligned.
// Discard any previously baked channels before adding the new set.
gltf.animations.length = 3;
const count = 1 + Math.max(...gltf.animations.flatMap(a => a.samplers.map(s => s.output)));
gltf.accessors.length = count;
gltf.bufferViews.length = gltf.accessors.at(-1).bufferView + 1;
const last = gltf.bufferViews.at(-1);
let offset = last.byteOffset + last.byteLength;
const data = [bytes.subarray(end + 8, end + 8 + offset)];
function append(values, type, components) {
  const array = new Float32Array(values);
  if (!array.every(Number.isFinite)) throw new Error('Non-finite key');
  const bufferView = gltf.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: array.byteLength }) - 1;
  offset += array.byteLength;
  data.push(Buffer.from(array.buffer));
  return gltf.accessors.push({
    bufferView, componentType: 5126, count: values.length / components, type,
    ...(components === 1 ? { min: [0], max: [array.at(-1)] } : {}),
  }) - 1;
}

function bake(name, source, duration, frames) {
  const clip = animations.find(a => a.name === source);
  const action = mixer.clipAction(clip).reset().play();
  const channels = gltf.animations[0].channels.map(c => ({ target: c.target, values: [] }));
  const times = [];
  for (let i = 0; i <= frames; i++) {
    const t = i / frames;
    // Three caches the last bound transforms. Stop the action before
    // resampling so additive edits to otherwise constant tracks don't stack.
    action.stop().reset().play();
    mixer.setTime(t * clip.duration);
    pose(name, t);
    times.push(t * duration);
    for (const { target: { path, node }, values } of channels) {
      const bone = bones[node];
      const value = path === 'translation' ? bone.position : bone.quaternion.normalize();
      if (path === 'rotation' && values.length) {
        const prev = turn.fromArray(values, values.length - 4);
        if (prev.dot(value) < 0) value.set(-value.x, -value.y, -value.z, -value.w);
      }
      values.push(...value.toArray());
    }
  }
  action.stop();
  const input = append(times, 'SCALAR', 1);
  const samplers = channels.map(({ target, values }) => ({
    input, interpolation: 'LINEAR',
    output: target.path === 'translation' ? append(values, 'VEC3', 3) : append(values, 'VEC4', 4),
  }));
  gltf.animations.push({ name, channels: channels.map(({ target }, sampler) => ({ target, sampler })), samplers });
}

for (const clip of animations.slice(0, 3))
  bake(clip.name + '_Gun', clip.name, clip.duration, clip.tracks[0].times.length - 1);
for (const attack of ['Slash', 'Stab']) {
  bake(attack, 'Idle', .66, 32);
  bake('Run_' + attack, 'Run', animations[2].duration, 48);
}
for (const [name, duration, samples] of [
  ['Duck', 1.67, 40], ['Death', .94, 60], ['HitReact', .44, 22],
  ['Jump', .37, 20], ['Jump_Idle', .50, 20], ['Jump_Land', .37, 20],
  ['Yes', 1.67, 40], ['No', 1.67, 40], ['Wave', 1.67, 54], ['Punch', .62, 32],
]) bake(name, 'Idle', duration, samples);

gltf.asset.generator = gltf.asset.extras.variant === 'lite' ? 'Infinity | Ink Traveller Lite' : 'Infinity | Ink Traveller HD';
const binary = softenTraveller(gltf, Buffer.concat(data));
gltf.buffers[0].byteLength = binary.length;
const json = Buffer.from(JSON.stringify(gltf));
const pad = Buffer.alloc((4 - json.length % 4) % 4, 32);
const size = json.length + pad.length;
const words = (...values) => Buffer.from(new Uint32Array(values).buffer);
const glb = Buffer.concat([words(0x46546c67, 2, size + binary.length + 28, size, 0x4e4f534a), json, pad,
  words(binary.length, 0x004e4942), binary]);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, glb);
console.log(gltf.animations.length, 'clips,', glb.length, 'bytes');
