import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import validator from 'gltf-validator';

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Never resolve a URI from an incoming GLB. Raw imports may have external
// resources, even when the file extension says "binary".
export async function inspectModel(bytes) {
  if (
    bytes.length < 20 ||
    bytes.readUInt32LE(0) !== 0x46546c67 ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(8) !== bytes.length ||
    bytes.readUInt32LE(16) !== 0x4e4f534a
  )
    throw new Error('需要完整的二进制 glTF 2.0 文件（.glb）');
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
  const { validatorVersion, issues, info } = await validator.validateBytes(new Uint8Array(bytes), {
    format: 'glb',
    maxIssues: 128,
    writeTimestamp: false,
  });
  if (!info || issues.numErrors) {
    const errors = issues.messages.filter((m) => m.severity === 0).slice(0, 5);
    throw new Error(`glTF 校验失败（${issues.numErrors}）\n` + JSON.stringify(errors, null, 2));
  }
  const external = [...(doc.buffers ?? []), ...(doc.images ?? [])].filter(
    (r) => r.uri && !/^data:/i.test(r.uri)
  ).length;
  const meshes = (doc.meshes ?? []).map((mesh, index) => {
    const primitives = mesh.primitives.map((p) => {
      const vertexCount = doc.accessors[p.attributes.POSITION]?.count ?? 0;
      const count = doc.accessors[p.indices]?.count ?? vertexCount;
      const mode = p.mode ?? 4;
      return {
        vertexCount,
        triangles: mode === 4 ? count / 3 : [5, 6].includes(mode) ? Math.max(0, count - 2) : 0,
        attributes: Object.keys(p.attributes),
      };
    });
    return {
      name: mesh.name ?? `mesh_${index}`,
      primitives,
      shadowIndexCount: mesh.extras?.shadowIndexCount,
      fieldIndexCount: mesh.extras?.fieldIndexCount,
    };
  });
  return {
    sha256: sha256(bytes),
    bytes: bytes.length,
    generator: doc.asset.generator,
    validation: { tool: validatorVersion, ...issues },
    externalResources: external,
    vertices: info.totalVertexCount,
    triangles: info.totalTriangleCount,
    shadowTriangles: meshes.reduce((sum, m) => sum + (m.shadowIndexCount ?? 0) / 3, 0),
    materials: info.materialCount,
    drawCalls: info.drawCallCount,
    meshes,
    images: (info.resources ?? [])
      .filter((r) => r.pointer.startsWith('/images/'))
      .map((r) => ({ mimeType: r.mimeType, width: r.image?.width, height: r.image?.height })),
    skins: (doc.skins ?? []).map((s) => s.joints.map((j) => doc.nodes[j].name ?? `node_${j}`)),
    clips: (doc.animations ?? []).map((a, i) => a.name ?? `clip_${i}`),
    requiredExtensions: doc.extensionsRequired ?? [],
    maxInfluences: info.maxInfluences,
    vertexAO: doc.asset.extras?.bakedAO === true,
    softShading: doc.asset.extras?.softShading === true,
    variant: doc.asset.extras?.variant,
  };
}

const targets = JSON.parse(readFileSync(new URL('../../art/traveller/targets.json', import.meta.url), 'utf8'));
export function checkTraveller(report, variant) {
  const budget = targets[variant];
  const require = (valid, why) => {
    if (!valid) throw new Error(`旅人验收失败 · ${why}`);
  };
  require(budget && (report.variant ?? 'hd') === variant, '模型档位与候选目录不符');
  require(!report.validation.numWarnings && !report.validation.truncated, JSON.stringify(
    report.validation.messages.slice(0, 3)
  ));
  require(!report.externalResources && !report.requiredExtensions.length, '需要不依赖外部资源或解码扩展的 GLB');
  require(report.vertexAO && report.softShading, '缺少顶点 AO 或柔化标记');
  require(report.vertices < budget.maxVertices && report.bytes <= budget.maxBytes, '超出顶点或文件体积预算');
  require(report.triangles === budget.triangles &&
    report.shadowTriangles === budget.shadowTriangles, '三角面或阴影范围与 art/traveller/targets.json 不符');
  require(report.meshes.length === 3 &&
    report.materials === 1 &&
    report.drawCalls === 3 &&
    report.images.length === 0, '需要三个网格、一个顶点色材质');
  for (const name of ['InkTraveller', 'JadePack', 'CinnabarStream']) {
    const m = report.meshes.find((m) => m.name === name);
    require(m?.primitives.length === 1, `${name} 应有一个图元`);
    const [p] = m.primitives;
    require(['POSITION', 'NORMAL', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0'].every((a) =>
      p.attributes.includes(a)
    ), `${name} 缺少蒙皮或顶点属性`);
    require(Number.isInteger(m.shadowIndexCount) &&
      m.shadowIndexCount > 0 &&
      m.shadowIndexCount % 3 === 0 &&
      m.shadowIndexCount <= p.triangles * 3, `${name} 的阴影索引越界`);
  }
  require(report.skins.length === 1 &&
    new Set(report.skins[0]).size === 37 &&
    report.skins[0].length === 37 &&
    report.maxInfluences === 4, '骨架或权重不符');
  require(report.clips.length === 20 && new Set(report.clips).size === 20, '需要 20 段独立动作');
}
