import * as THREE from 'three';
import { batchDetails, detail, tube } from './craft';
import { enableShadows } from './materials';
import { horsePaper, panInscription, plumPaper } from './relicPaint';

export const relicIds = ['pan', 'fan', 'lantern', 'brush', 'disco', 'sunwheel'] as const;
export type RelicId = typeof relicIds[number];

const tau = Math.PI * 2;
const metal = (color: number) => new THREE.MeshStandardMaterial({ color, metalness: .53, roughness: .37 });

/** Surface of revolution along the prop's local X axis. The seam of the
 * lantern is underneath so the two painted panels face outwards. */
function turned(profile: readonly [number, number][], n = 24) {
  const geo = new THREE.LatheGeometry(profile.map(([x, r]) => new THREE.Vector2(r, x)), n);
  return geo.rotateZ(-Math.PI / 2);
}

function fanPaper() {
  const positions: number[] = [], uv: number[] = [], faces: number[] = [];
  for (let i = 0; i <= 24; i++) {
    const angle = (i / 24 - .5) * 2.1;
    for (const r of [.239, i % 2 ? .654 : .681]) {
      positions.push(.14 + Math.cos(angle) * r, Math.sin(angle) * r, (i % 2 ? -.035 : .035) * r);
      uv.push(1 - i / 24, r > .25 ? 1 : 0);
    }
    const j = i * 2;
    if (j) faces.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  const folded = new THREE.BufferGeometry();
  folded.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  folded.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  folded.setIndex(faces);
  const flat = folded.toNonIndexed();
  flat.computeVertexNormals();
  folded.dispose();
  return flat;
}

function mirrorBall() {
  const geo = new THREE.IcosahedronGeometry(.133, 2);
  const pos = geo.getAttribute('position'), color = new THREE.Color();
  const paint = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const facets = [0x8948b6, 0xea73da, 0x672d8f, 0xd9b9ff, 0x7737c6, 0x512488, 0xac5fcc, 0xeab0ec];
  for (let i = 0; i < pos.count; i += 3) {
    color.setHex(facets[Math.floor((.5 + .49 * Math.sin(i * 47.21)) * facets.length)]!);
    for (let j = 0; j < 3; j++) paint.setXYZ(i + j, color.r, color.g, color.b);
  }
  geo.setAttribute('color', paint);
  geo.computeVertexNormals();
  return geo;
}

// The six local silhouettes keep their original wrist and palm pivots.
export function buildRelic(id: RelicId) {
  const g = new THREE.Group();
  const ink = metal(0x1b1e2b), brass = metal(0xe2a449), red = metal(id === 'pan' ? 0x81381b : 0xa82a22);
  red.metalness = .2;
  const ivory = new THREE.MeshStandardMaterial({ color: 0xffe7b6, roughness: .51 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffbc3a, emissive: 0xf56814, emissiveIntensity: .39 });
  function rod(x: number, length: number, width: number, mat: THREE.Material, tip = width) {
    const mesh = detail(g, new THREE.CylinderGeometry(tip, width, length, 10), mat, x, 0, 0);
    mesh.rotation.z = -Math.PI / 2;
    return mesh;
  }
  function ring(x: number, radius: number, thickness: number, mat: THREE.Material) {
    return detail(g, new THREE.TorusGeometry(radius, thickness, 5, 24), mat, x, 0, 0);
  }
  function tassel(x: number, y: number, length: number, mat: THREE.Material, outward: number) {
    const pendant = new THREE.Group();
    pendant.position.set(x, y, 0);
    pendant.name = 'silk_pendant';
    pendant.userData.length = length;
    detail(pendant, new THREE.TorusGeometry(.029, .008, 4, 12), mat, 0, -.032, 0);
    detail(pendant, new THREE.SphereGeometry(.025, 8, 5), brass, 0, -.064, 0);
    for (let i = -3; i <= 3; i++) {
      const spread = i * .019;
      const thread = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -.079, 0),
        new THREE.Vector3(spread * .42, -.108, i % 2 * .009),
        new THREE.Vector3(outward * .42 + spread, -length * .73, .018),
        new THREE.Vector3(outward + spread * .69, -length - .03 * Math.cos(i * 4), i % 2 * .016),
      ]);
      const silk = new THREE.TubeGeometry(thread, 7, .011, 4);
      const points = silk.getAttribute('position');
      for (let j = 0; j < points.count; j++) {
        const t = Math.floor(j / 5) / 7;
        const pt = new THREE.Vector3().fromBufferAttribute(points, j)
          .lerp(thread.getPointAt(t), .93 * t ** 4);
        points.setXYZ(j, pt.x, pt.y, pt.z);
      }
      detail(pendant, silk, mat, 0, 0, 0);
    }
    batchDetails(pendant);
    g.add(pendant);
  }
  if (id === 'fan') rod(-.004, .277, .036, ink, .032);
  else rod(.067, .418, .036, id === 'pan' ? red : ink, .032);
  for (const x of id === 'fan' ? [-.126, .098] : [-.126, .122, .261]) rod(x, .024, .042, brass);
  switch (id) {
    case 'pan': {
      ring(-.173, .038, .012, brass);
      const bowl = turned([[-.049,.001],[-.053,.184],[-.026,.226],[.043,.248],[.049,.238],
        [-.015,.212],[-.031,.173],[-.029,.001]], 32);
      detail(g, bowl, ink, .54, 0, 0).rotation.y = -Math.PI / 2;
      ring(.54, .244, .009, brass).position.z = .047;
      ring(.54, .164, .009, brass).position.z = -.056;
      const engraving = new THREE.MeshStandardMaterial({
        map: panInscription(), metalness: .32, roughness: .54,
      });
      const stamp = detail(g, new THREE.CircleGeometry(.154, 32), engraving, .54, 0, -.055);
      stamp.name = 'pan_inscription';
      stamp.rotation.y = Math.PI;
      for (const sign of [-1, 1]) {
        // Convex egg halves share an S-shaped edge.
        const shape = new THREE.Shape();
        shape.absarc(0, 0, .151, -Math.PI / 2, Math.PI / 2, false);
        shape.absarc(0, .0755, .0755, Math.PI / 2, 3 * Math.PI / 2, false);
        shape.absarc(0, -.0755, .0755, Math.PI / 2, -Math.PI / 2, true);
        const yin = detail(g, new THREE.ExtrudeGeometry(shape, {
          bevelEnabled: true, bevelSize: .002, bevelThickness: .006, bevelSegments: 1,
          depth: .017, curveSegments: 8,
        }), sign > 0 ? gold : ivory, .54, 0, -.021);
        yin.rotation.z = (sign === 1 ? 0 : Math.PI) - .52;
        const yolk = detail(g, new THREE.SphereGeometry(.0235, 10, 6), sign > 0 ? ivory : gold,
          .54 + sign * .0375, sign * .0655, .003);
        yolk.scale.z = .59;
      }
      for (let i = 0; i < 6; i++) {
        const a = i * tau / 6;
        const scroll = detail(g, new THREE.TorusGeometry(.026, .005, 4, 10, 4.62), brass,
          .54 + .197 * Math.cos(a), .197 * Math.sin(a), -.012);
        scroll.rotation.z = a;
      }
      break;
    }
    case 'fan': {
      const map = plumPaper();
      const silk = new THREE.MeshStandardMaterial({
        map, color: map ? 0xffffff : 0x6acbd4, side: THREE.DoubleSide, roughness: .77,
        emissive: 0x227c89, emissiveMap: map, emissiveIntensity: .34,
      });
      detail(g, fanPaper(), silk, 0, 0, 0);
      for (let i = -6; i <= 6; i++) {
        const a = i * .175, edge = Math.abs(i) === 6;
        const r = edge ? .685 : .255;
        const rib = rod(0, r, edge ? .017 : .012, edge ? brass : ink, edge ? .022 : .008);
        rib.rotation.z += a;
        rib.position.set(.14 + r * .5 * Math.cos(a), r * .5 * Math.sin(a), edge ? .013 : .0035);
      }
      const jade = metal(0x248a8f);
      const crystal = metal(0x52bff3);
      crystal.emissive.setHex(0x0f629e);
      for (const [a, length] of [[-.66, .139], [-.46, .196], [-.27, .102]] as const) {
        const shard = detail(g, new THREE.OctahedronGeometry(.054), crystal,
          .14 + .663 * Math.cos(a), .663 * Math.sin(a), .014);
        shard.scale.set(length / .054, 1, .59);
        shard.rotation.z = a - .19;
      }
      for (const sign of [-1, 1]) {
        ring(.14, .045, .01, brass).position.z = sign * .023;
        detail(g, new THREE.OctahedronGeometry(.037), jade, .14, 0, sign * .033);
      }
      tassel(.141, -.029, .269, jade, -.097);
      break;
    }
    case 'lantern': {
      rod(.35, .2, .025, red);
      const map = horsePaper();
      const paper = new THREE.MeshStandardMaterial({
        color: map ? 0xffd6cb : 0xe53e1e, emissive: 0xff8847, emissiveMap: map,
        emissiveIntensity: .6, map, roughness: .62,
      });
      const silk = turned([[.407,.126],[.426,.162],[.46,.196],[.525,.216],[.64,.221],[.755,.216],
        [.82,.196],[.854,.162],[.873,.126]], 28);
      // Place one painted horse on each broadside.
      silk.rotateX(Math.PI / 2);
      const positions = silk.getAttribute('position'), uv = silk.getAttribute('uv');
      for (let i = 0; i < positions.count; i++) uv.setY(i, (positions.getX(i) - .407) / .466);
      detail(g, silk, paper, 0, 0, 0);
      for (const x of [.417, .863]) rod(x, .061, .157, red);
      for (const x of [.389, .891]) rod(x, .021, .163, brass);
      for (const x of [.464, .816]) ring(x, .197, .007, brass).rotation.y = Math.PI / 2;
      for (let i = 0; i < 8; i++) {
        const a = (i + .5) * tau / 8;
        const rib = tube(g, [[.428, .17, 0], [.495,.211,0], [.64,.222,0], [.785,.211,0], [.852,.17,0]], .006, red);
        rib.rotation.x = a;
      }
      rod(.916, .05, .074, brass, .05);
      // Tie the weight to the lower rim, clear of the paper when upright.
      detail(g, new THREE.SphereGeometry(.031, 8, 5), brass, .401, -.164, 0);
      tassel(.401, -.18, .321, red, .105);
      break;
    }
    case 'brush': {
      rod(.419, .355, .035, red, .043);
      for (const x of [.29, .306, .516, .598]) rod(x, .013, .046, brass);
      rod(.57, .067, .048, ink);
      for (const side of [-1, 1]) {
        detail(g, new THREE.OctahedronGeometry(.036), brass, .411, 0, side * .032).scale.set(1.89, .72, .44);
        detail(g, new THREE.OctahedronGeometry(.021), red, .411, 0, side * .048);
      }
      rod(.62, .038, .053, brass, .068);
      detail(g, turned([[.63,.06],[.694,.079],[.755,.069],[.842,.038],[.864,.008]], 16), ivory, 0, 0, 0);
      const hair = turned([[.779,.046],[.816,.052],[.855,.038],[.891,.023],[.944,.001]], 16);
      const points = hair.getAttribute('position');
      for (let i = 0; i < points.count; i++) {
        const x = points.getX(i);
        points.setY(i, points.getY(i) - .046 * ((x - .779) / .165) ** 2);
      }
      hair.computeVertexNormals();
      detail(g, hair, ink, 0, 0, 0);
      for (let i = 0; i < 14; i++) {
        const a = i * tau / 14, length = .11 + .059 * Math.sin(i * 4.1);
        const wisp = detail(g, new THREE.ConeGeometry(.013, length, 4), i % 3 ? ink : ivory,
          .825 - length * .5, Math.cos(a) * .057, Math.sin(a) * .057);
        wisp.rotation.set(a, 0, Math.PI / 2 - .17);
      }
      ring(-.156, .036, .009, brass);
      tassel(-.173, -.024, .263, red, -.101);
      break;
    }
    case 'disco': {
      rod(.241, .148, .043, ink, .062);
      detail(g, new THREE.BoxGeometry(.062, .045, .018), brass, .17, 0, .045);
      rod(.334, .136, .073, ink, .122);
      for (let i = 0; i < 3; i++) rod(.303 + i * .033, .014, .096 + i * .015, brass);
      const glass = new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: .21, metalness: .38, emissive: 0x631792, emissiveIntensity: .69,
      });
      detail(g, mirrorBall(), glass, .463, 0, 0);
      ring(.438, .132, .008, brass).rotation.y = Math.PI / 2;
      for (let i = 0; i < 3; i++) {
        const ringlet = ring(.463, .133, .0034, ivory);
        ringlet.rotation.x = i * Math.PI / 3;
      }
      break;
    }
    case 'sunwheel': {
      const ember = new THREE.MeshStandardMaterial({ color: 0xff8f22, emissive: 0xff4300, emissiveIntensity: .78 });
      for (const [r, m] of [[.232, brass], [.203, ink], [.19, gold]] as const) ring(.5, r, .014, m);
      detail(g, new THREE.CylinderGeometry(.192, .192, .031, 32), ember, .5, 0, 0).rotation.x = Math.PI / 2;
      const bird = new THREE.Shape();
      bird.moveTo(-.032,.022);
      bird.bezierCurveTo(-.07,.058,-.112,.025,-.139,.103);
      bird.quadraticCurveTo(-.158,.065,-.118,.031);
      bird.lineTo(-.17,.061);
      bird.quadraticCurveTo(-.164,.018,-.118,.001);
      bird.lineTo(-.171,.007);
      bird.quadraticCurveTo(-.165,-.029,-.069,-.027);
      bird.lineTo(-.159,-.068);
      bird.lineTo(-.063,-.054);
      bird.lineTo(-.118,-.109);
      bird.lineTo(-.026,-.061);
      bird.quadraticCurveTo(.03,-.071,.063,-.021);
      bird.quadraticCurveTo(.132,-.026,.168,.021);
      bird.lineTo(.113,.011);
      bird.quadraticCurveTo(.16,.04,.168,.078);
      bird.lineTo(.109,.046);
      bird.quadraticCurveTo(.138,.087,.12,.113);
      bird.quadraticCurveTo(.083,.054,.036,.027);
      bird.quadraticCurveTo(.018,.067,.039,.084);
      bird.lineTo(.096,.086);
      bird.quadraticCurveTo(.078,.109,.046,.116);
      bird.bezierCurveTo(-.006,.145,-.043,.098,-.032,.022);
      bird.closePath();
      for (const side of [-1, 1]) {
        detail(g, new THREE.ShapeGeometry(bird), ink, .5, 0, side * .017).rotation.y = side < 0 ? Math.PI : 0;
        detail(g, new THREE.SphereGeometry(.008, 6, 4), gold, .5 + side * .024, .104, side * .019);
        for (const leg of [-1, 0, 1]) tube(g, [
          [.504 + leg * .018, -.039, side * .017], [.52 + leg * .046, -.081, side * .017],
          [.503 + leg * .06, -.119, side * .017], [.514 + leg * .058, -.124, side * .017],
        ], .006, ink);
      }
      for (let i = 0; i < 10; i++) {
        const a = i * tau / 10;
        const ray = detail(g, new THREE.ConeGeometry(.047, .115, 4), brass,
          .5 + .281 * Math.cos(a), .281 * Math.sin(a), 0);
        ray.rotation.z = a - Math.PI / 2;
        const flame = new THREE.Shape();
        flame.moveTo(.197,.046);
        flame.quadraticCurveTo(.284,.069,.289,.171);
        flame.quadraticCurveTo(.264,.12,.189,.106);
        flame.closePath();
        detail(g, new THREE.ExtrudeGeometry(flame, { depth: .012, bevelEnabled: false, curveSegments: 4 }),
          i % 2 ? ember : gold, .5, 0, -.006).rotation.z = a;
      }
      break;
    }
  }
  batchDetails(g);
  enableShadows(g);
  return g;
}
