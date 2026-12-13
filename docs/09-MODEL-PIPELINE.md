# 《无限》模型生产流程

[旅人定稿与实测](../art/traveller/README.md) · [七名异界角色的完整实例](../art/cast/README.md) · [新角色制作单](../art/template/README.md) · [图生 3D 预设](../art/presets/README.md) · [运行时美术说明](08-INK-AND-MOTION.md)

**复现现有旅人**从本地造型源码开始。**制作新角色**从制作单和四视图开始，可选择手工建模或图生 3D 母版。两条路都要经过修形、绑定、动作与装备、游戏灯光和性能验收。旅人的原画由内置 ImageGen 生成，游戏网格在本地编写。本仓库没有调用商业生成服务。

| 我要做什么 | 从这里开始 | 得到什么 |
| --- | --- | --- |
| 核对当前游戏模型 | `npm run model:check && npm run cast:check` | GLB 格式、预算、角色实机逻辑测试 |
| 复现七名敌人 | `npm run cast:build -- --compare` | [正式阵容](http://127.0.0.1:5174/review/models.html?set=characters)对应的七个候选 GLB 和报告 |
| 导出指定敌人的工程 | `npm run cast:review -- --only bride` | 同一网格的正交四视图、标尺、斜视图、骨架和动作 |
| 复现旅人 | `npm run model:build -- --compare` | 独立候选、两份 Blender 工程、报告，与正式文件逐字节比较 |
| 改了造型或动作 | `npm run model:build` | 允许与正式版不同的精细候选 |
| 准备低配对照 | `npm run model:build -- --lite` | 同骨架、同动作的轻量候选 |
| 准备图生模型输入 | `npm run model:prepare -- art/traveller/reference` | 四张原图、标尺、摘要、Blender 对照板 |
| 检查任意本地 GLB | `npm run model:inspect -- ./角色.glb` | 网格、材质、图片、骨架、动画和警告的 JSON |
| 比较两份返回 | `npm run model:prepare -- art/traveller/reference --high ./A.glb --high ./B.glb` | 同高度的 A/B 工程、源文件摘要与统计 |
| 看实机表现 | `npm run dev:review -- --host 127.0.0.1 --strictPort` | [近看旅人](http://127.0.0.1:5174/review/models.html?set=characters&focus=0) · [固定副本](http://127.0.0.1:5174/review/index.html?state=art) |

## 1 · 首次运行

在仓库根目录执行。建议 Node 22.18+ 和 npm，按锁文件安装开发依赖。完整复验环境为 Node 26.13.1、Three.js 0.177.0 和 Blender 5.3.0。只玩游戏、检查 GLB 或整理输入图无需安装 Blender。

```sh
npm ci
npm run model:check
blender --version
npm run model:build -- --compare
npm run model:build -- --lite
npm run dev:review -- --host 127.0.0.1 --strictPort
```

若 macOS 能打开 Blender 但找不到命令，先运行 `export BLENDER_BIN="/Applications/Blender.app/Contents/MacOS/Blender"`。设为实际的可执行文件路径。构建以单独后台进程运行 Blender，使用出厂设置，关闭文件自动脚本执行。检视服务保持运行时链接才可访问，5174 被占用时确认终端中的实际服务。生产预览不提供 `/review/`。

**目录分工**

- `art/<id>/` 存定稿、分件、来源、提示词和标尺，`scripts/art/` 存可重复执行的生成与后处理。
- `.model-build/inputs/` 按素材和候选摘要分批，`.model-build/traveller/` 与 `.model-build/traveller-lite/` 分别存两档结果。目录已忽略。写入成功前使用临时目录，普通构建不会改动正式 GLB。
- `public/assets/models/` 只放随游戏交付的模型、[注册清单](../public/assets/models/manifest.json)和[来源](../public/assets/models/CREDITS.md)。`src/render/models/` 存材质、动作混合与挂点逻辑。
- 自己修改的 `.blend`、高模和贴图先另存到持久的美术工作目录，记录位置和版本。脚本重跑会刷新同名工程。不要把唯一母版留在 `.model-build/` 或 `dist/`。

## 2 · 定稿和四视图

先复制[制作单](../art/template/README.md)，给新角色分配稳定 ID。在[封面](../public/assets/art/eclipse.webp)、[选关插画](../public/assets/art/realms.webp)和[主神空间](ink-preview/hub.jpg)中选参照。先缩到俯视游玩尺寸认轮廓和朝向，再推近看脸与服装。以旅人为例，先锁定墨青长衣、朱砂围巾与琥珀腕灯，最后安排铜金盘扣、宽窄变化的袖口和山形回纹。

| 阶段 | 具体动作 | 退回修改的信号 |
| --- | --- | --- |
| 正面定稿 | 平视全身 A 姿、白底、同水平足底，发束和衣片有厚度。手离开躯干，拆掉背包和长飘带 | 皮肤毛孔、布面噪声抢眼，黑白缩略图看不出头肩腰腿 |
| 续图 | 正面引导背面，正背引导左侧，再用前三张约束右侧。每个方向单独一张 | 头身比、发型、肩髋、扣数变化，腕表或衣襟镜像 |
| 分件 | 单出行囊、面部特写。肩带沿人体铺，长飘带与衣摆单独控制 | 遮挡身体、手黏外套、行囊烘进衣服、飘带挡脸 |
| 校准 | 比较头顶、下颌、肩、肘、腰、膝和鞋底。左右按角色自身判定 | 某一张必须非等比拉伸才能对齐，先重出这张 |

参考[旅人六图及视向说明](../art/traveller/README.md)和[原始提示词](../art/traveller/prompts.md)。早期淘汰稿不在输入中，复做直接引用通过的正面。绘图与云端重生成均可能有差异，原始输入必须存档。

**新角色怎样套用**

1. 复制整个 [template 目录](../art/template/)到新目录，例如 `cp -R art/template art/lantern_keeper`。在 `art/<id>/reference/` 放四张相同画布尺寸的 PNG，参照[旅人标尺](../art/traveller/reference/turnaround.json)修改 `turnaround.json`。`asset` 用小写英文 ID，`heightM` 用米。各视图填同目录文件名、人物轴线 `centerX`、头顶 `topY`、鞋底 `soleY`。像素原点在图片左上角。
2. 运行 `npm run model:prepare -- art/<id>/reference`。只打包图片可追加 `--images-only`。工具检查 PNG 文件头、不同方向的文件摘要、画布尺寸与标尺范围。左右颠倒、姿势和比例仍需目检。
3. 在终端提示的批次中检查 `views.json` 及 `images/`。原稿不改动，副本固定为正、左、背、右。旅人原稿的 02 是背面，准备后的 02 是左侧。批次摘要由四张源图、文件名和标尺决定。
4. 打开 `<id>-reference.blend`，小键盘 1 / Ctrl+1 切正背，3 / Ctrl+3 切角色左、右侧。四张图已嵌入且锁定，仅轴向正交视图可见。Blender 中角色面向 −Y，脚底落在 Z=0。
5. 另一套 `npm run model:prepare -- art/traveller/projection` 取自同一初始网格的四个正交方向。需要更稳定比例时整组换用。两家服务做对照时用同一批次。

## 3 · 得到可用的三维造型

### 本地旅人

[造型源码](../scripts/art/traveller/sculpt.mjs)中的 `head`、`body`、`panels`、`arm`、`leg`、`pack`、`wind` 依次定义形体、颜色与局部权重。修改脸从眉弓、鼻梁、颧骨和发束剪影开始。衣料先调截面与层次，再调压线、绣纹与松紧。轻量档减少截面分段和局部细节，保留左右标记、衣摆关节和完整动作。

[坐标换算](../scripts/art/traveller/coordinates.mjs)以正面设计刻度为基础，中心线为 X=0，向下为原稿 Y，面向观察者为 +Z，鞋底在第 1426 个刻度。导出比例为 `1.78 / 1420`。原画是美术依据。更换 PNG 只影响对照板和输入批次，几何需改造型源码或另做网格。

[导出器](../scripts/art/traveller/study.mjs)写入 A 姿、逆绑定矩阵、三块网格和[基础步态](../scripts/art/traveller/locomotion.mjs)。[顶点 AO](../scripts/art/blender/vertex-ao.py)分别处理身体与背包，跳过双面飘带。每处取 28 条半球射线，1.53 米以上范围 32 mm、其余 46 mm，保留暖色暗部。灯光方向留给实机。中间文件 `study.glb` 只有三段原始循环。

### 图生 3D 或外部雕刻

按[七份试模预设](../art/presets/README.md)选择白模或彩色母版。每轮只改变一个因素。先核对是否允许上传和消耗额度。保存原始返回、参数、服务版本与批次，输出单文件 GLB。白模阶段先看正、侧、背和 45°，排除双脸、肢体粘连、布片封死、手指错位与严重不对称。

以下例子用本地两档模型演练对照，不需要外部账号。比较其他角色时换成自己的四视图目录和 GLB。只有一份返回就只传一次 `--high`。

```sh
npm run model:prepare -- art/traveller/reference \
  --high .model-build/traveller/traveller.glb \
  --high .model-build/traveller-lite/traveller.glb
```

在 `<id>-comparison.blend` 的 02 集合交替显示 A 和 B。外层空物体按网格包围盒等比缩放并对齐地面，原文件不变。发冠、底座、漂浮碎片与原姿势会影响结果，手工核对脚底和肩高。`incoming.json` 记录候选文件摘要、几何、贴图、动画及格式警告。命令只解析本地数据，外链资源需先嵌入。高模验收后再投入重拓扑工时。

## 4 · 修形、重拓扑和材质

本地旅人走顶点色路线，直接看下一节的蒙皮与表面整理。外部带纹理母版按以下步骤制作可变形低模。

1. **修高模**。保留原始件。校准站姿、轮廓、发际和耳后厚度，清理内部碎片、翻面、重复层与粘连。衣领、袖口、下摆开衩、鞋和背囊需要真实厚度。删掉从侧面暴露的假轮廓。
2. **从同一母版重拓扑**。先保肩窝、肘、手指、髋、膝和衣摆根部的边环。大平面与遮挡区域减面。可从约 9,000 个四边面试主角低模，按最终三角面、拆边顶点与实机成本调整。自动重拓扑结果先做屈肘、蹲伏、迈步形变测试。保留四边面源工程。
3. **拆 UV**。缝放在袖内、后脑底、衣侧和包底。非对称纹样单独分配。确认目标材质、法线、UV 和最终三角化方向，避免烘焙后再改对角线。保持一份未动的源贴图。
4. **分件投射**。在对齐的 `aligned.blend` 内，将不透明高模命名为 `Coat_HI`，低模命名为 `Coat_LO`，按实际对象名调整。两者必须可见、可选、可渲染。低模需有不重叠的活动渲染 UV。先小图检查耳发、腋下和衣摆串色，再烘正式图。

```sh
"${BLENDER_BIN:-blender}" --disable-autoexec -b aligned.blend --python-exit-code 1 \
  -P scripts/art/blender/bake-pair.py -- \
  --high Coat_HI --low Coat_LO --out .model-build/coat-pass-01 \
  --size 2048 --extrude 0.004 --ray 0.018
```

[烘焙脚本](../scripts/art/blender/bake-pair.py)接受多个高模名和单个低模。示例距离针对米制角色，按局部间距调整，满足 `0 ≤ extrude < ray`。输出目录须为新目录。白模加 `--normal-only`。脚本以 CPU Cycles 执行 Selected to Active，生成切线空间 +Y 的 `normal_opengl.png` 和 sRGB 的 `base_color.png`。高模底色取自 Principled BSDF 或 Emission，已有贴图中画死的投影需要手工清理。复杂混合材质请先拆开。脚本不保存输入工程。已用本地对齐的 UV 测试网格试烘，未用云端旅人验证。参见 [Blender 烘焙](https://docs.blender.org/manual/en/5.3/render/cycles/baking.html)。

5. **重绘重点**。眼睑、发际、盘扣与衣摆纹样按大色块整理。压低皮革和布面高频细节，避免全身塑料高光。法线按非颜色数据读取。主贴图先试 2K，配件先试 1K，是否保留看游玩距离。GLB 导出会三角化，UV 或法线接缝会拆顶点，按导出后统计验收。[Blender glTF 导出](https://docs.blender.org/manual/en/5.3/addons/scene_gltf2.html)

## 5 · 绑定、动作、装备

**旅人的接口约定**

| 对象 | 接入条件 |
| --- | --- |
| 方向与单位 | glTF 米制，Y 向上，角色正面 +Z，脚底在原点。游戏清单 `height = 1.78`，`rotationY = π/2` |
| 共享蒙皮 | `InkTraveller` 身体、`JadePack` 行囊、`CinnabarStream` 飘带共用 37 个关节。每点最多四个有效权重并归一化 |
| 中轴与四肢 | `Root → Hips → Abdomen → Torso → Neck → Head`。双侧保留大臂、前臂、手掌、指节、指尖、拇指、大腿、小腿和脚 |
| 布料 | 每侧保留 `CoatFront`、`CoatBack` 和 `Wind1…3`。飘带根在 `scarf_anchor`，分别保留正反面 |
| 挂点 | `Torso` 下有 `scarf_anchor`、`pack_anchor`，左前臂下有 `main_god_watch`，右掌挂装备，左手参与动作修正 |
| 名字 | GLB 侧别如 `Hand.R`、`LowerArm.L`。Three.js 加载后按 `HandR`、`LowerArmL` 查找。全部原始骨名在 `report.json` 的 `skins` 中 |

外部网格先对齐静止姿势、肢段长度、局部轴和关节中心，再传权重。按身体部位隔离源面，以最近面插值作为起点，单独修掉腋下串权、膝盖塌陷、腕部扭转和衣摆穿腿。[Blender 权重传递参考](https://docs.blender.org/manual/en/3.3/modeling/modifiers/modify/data_transfer.html)。骨架或静止轴改变时需重定向并重新烘焙动作。改成相同骨名无法补偿骨轴、逆绑定或比例的差异。

**原生动作共 20 段**

精细版在柔化与顶点合并后写入 `Blink` 稀疏形态键。它跟随实机眨眼、受击和闭眼状态，不另占动画片段。更改眼周轮廓或顶点顺序时，同步验证形态键的稀疏索引与权重。

| 用途 | 片段名 |
| --- | --- |
| 原始循环 | `Idle`、`Walk`、`Run` |
| 携装循环 | `Idle_Gun`、`Walk_Gun`、`Run_Gun` |
| 近战和移动 | `Slash`、`Run_Slash`、`Stab`、`Run_Stab`、`Punch` |
| 状态和反应 | `Duck`、`Death`、`HitReact`、`Jump`、`Jump_Idle`、`Jump_Land` |
| 表情动作 | `Yes`、`No`、`Wave` |

[动作烘焙](../scripts/art/animate-traveller.mjs)从前三段生成另 17 段，复用[手臂与腿部求解](../src/render/models/travellerPose.ts)。[实机动作控制](../src/render/models/InkTraveller.ts)先还原上一次采样，再叠加[方向步态、潜行、三种闪避与衣摆](../src/render/models/travellerStride.ts)及[十二件装备、支撑手、腕灯和被动印记](../src/render/models/travellerGear.ts)。换装、道具、横移等由运行时组合。Blender 查看原生片段，最终姿态到检视页看「实机」动作。

**外部 GLB 的接入边界**。`model:prepare` 与 `model:inspect` 可供新角色复用。`model:build`、`model:check`、`model:publish` 专用于这套旅人资产。`vertex-ao.py` 和 `soften-traveller.mjs` 依赖本地导出器的二进制布局、色域和索引顺序。外部 GLB 在 Blender 完成对应的烘焙、骨骼与动作，使用自己的加载分支和验收用例。UV 材质需要自己的贴图采样路径，直接套用基于顶点色的旅人着色会丢失设计。

## 6 · 柔和三渲二与性能

- **离线先处理表面。** [柔化脚本](../scripts/art/soften-traveller.mjs)按位置、蒙皮、配色和法线方向找可合并的顶点，按角度加权。布面和发束跨过三角形对角线，刺绣、铜饰、反面内衬保留边界。衣褶局部位移造成翻面时回缩，仍不安全会中止构建。
- **实机按距离表达。** [旅人材质](../src/render/models/travellerFinish.ts)在原材质内给漫反射做三档平滑过渡，脸部加宽柔边，保留场景雾、彩光与状态发光。褶线按静止坐标随布料移动，视深约 3–6 米淡出，约 11.5–14 米加强远景辨识。没有额外全屏处理与外扩描边。
- **阴影只画大形。** 各网格先存投影轮廓的索引，再存细节。`mesh.extras.shadowIndexCount` 记录索引数，除以 3 才是三角面。阴影绘制后恢复完整范围。重排三角面、重新导出或压缩后必须重算或删除旧范围。生成的 Blender 游戏工程已移除该值。
- **按成本选档。** 双档同材质、同动作，单个角色三块网格。精细档 18,872 顶点、19,101 三角面，轻量档 11,923 顶点、11,225 三角面。游戏仍用精细版，未启用自动切换。角色与场景计数口径分开，参考[两档实测](../art/traveller/README.md)。

[目标配置](../art/traveller/targets.json)中的三角面与阴影数量是准确的拓扑基线，顶点为严格上限，文件字节为可接受最大值。若主动改变拓扑，先按流程复核增量合理性，再更新相应档位及制作单。不要为通过测试直接放宽限制。

## 7 · 候选、验收、发布、回退

| 每档的交付文件 | 内容 |
| --- | --- |
| `study.glb` | 顶点遮蔽和三段基础循环，供排查造型与动作来源 |
| `traveller.glb` | 柔化后的游戏候选，含 20 段动作 |
| `traveller-reference.blend` | 四视图、米制标尺和用于高低模与配件的集合 |
| `traveller-game.blend` | 实际游戏网格、骨架和动作。01 集合默认隐藏，开启后可叠看原画。修改前另存 |
| `report.json` | 输入与导出摘要、面数、关节、片段、工具版本及 Blender 回读结果 |

构建会重新打开保存的游戏工程，核对内嵌参考图、顶点色、骨架绑定和动作数量。生成时失败会保留上次通过的候选。`--compare` 在候选通过验收后比对正式文件，若两者不同，保留新候选并以非零状态退出，方便人工检查差异。

**自动验收**

```sh
npm run model:check                        # 正式精细版
npm run model:check -- --candidate         # 精细候选
npm run model:check -- --lite              # 轻量候选
npm run --silent model:inspect -- .model-build/traveller/traveller.glb
npm test
npm run build
```

通用检查会输出格式警告，格式错误或外部资源引用会返回失败。旅人检查还要求零警告、完整顶点属性和阴影范围、共享蒙皮、动作与预算匹配。[流程测试](../scripts/art/model-pipeline.test.mjs)覆盖四视图、预设与导出，[角色测试](../src/tests/ink-traveller.test.ts)用 Three.js 实际加载被验收的文件，检查动作采样、足底、死亡定格、暂停、装备切换、异步替换与材质资源释放。通过自动检查后仍需人工看造型和穿插。

**实机验收顺序**

1. 打开[精细候选](http://127.0.0.1:5174/review/models.html?set=characters&focus=0&candidate=hd)或[轻量候选](http://127.0.0.1:5174/review/models.html?set=characters&focus=0&candidate=lite)。下拉切换正式版与两档候选，会沿用所选动作与装备。确认左下角有 20 段动作和对应的顶点数，构建报告中材质数为 1。显示程序模型或错误时先查文件和加载记录。
2. 拖动看正、侧、背与轻俯视。逐段看原生动作，再用「实机」检查整装、行进、潜行、横移、闪避、攻击、换弹与使用道具。换遍十二件装备，暂停查看握持、手腕、衣摆、包带与足底，注意前后切换时的跳动。
3. 在[主神空间](http://127.0.0.1:5174/review/index.html?state=hub&candidate=hd)点「近览旅人」，旋转并双击看面部。再进[槐阴囍宅](http://127.0.0.1:5174/review/index.html?state=pause&dungeon=huaiyin_manor&candidate=hd)按 Esc 试玩。核对深渊蜂巢冷光、囍宅红烛暗场与列车暖光中轮廓、腕灯和护盾是否都能读出。
4. 在[同屏性能场景](http://127.0.0.1:5174/review/index.html?state=art&candidate=hd&theme=zero_express&pose=walk&weapon=peachwood_sword&effect=shield&count=16)用相同分辨率、同一设备与选项切换候选。等 `models skeletal`、`errors none` 和 240 个样本，记录平均帧间隔、P95、绘制次数、三角面和资源数。改变条件后重新预热。多次重置看资源有无持续增长。
5. [模型注册](../src/render/MeshRegistry.ts)通过清单异步加载，失败时保留程序造型。`candidate` 只在 review 模式的 `/review/` 页面选择两个固定路径。正式清单与存档不受影响。

**发布只改本地游戏资产**

```sh
npm run model:publish
npm test
npm run build
npm run model:build -- --compare
```

发布会重新检查精细候选与报告摘要。文件相同就跳过，变化时先把原文件按 SHA-256 备份到 `.model-build/backups/`，确认备份内容再原子替换正式 GLB。它不会改清单、发布到服务器或创建 Git 提交。上线前将源文件、游戏资产、来源、实测与测试一起保存到版本控制。

回退时照抄发布命令输出的 `npm run model:publish -- --restore <完整的旧 SHA-256>`，再运行 `npm test` 和 `npm run build`。回退只恢复 GLB，旧版也必须通过当前验收。如果绑定、预算、着色或动作接口一起改过，从版本控制取回同一版本的源码与资产。备份目录不是永久档案。

### 其他角色、道具和建筑

新角色按 `visualKey` 对接[清单](../public/assets/models/manifest.json)和 [ImportedActor](../src/render/models/ImportedActor.ts)，先保留程序回退，逐个验证动作名、朝向和资源销毁再启用。敌人使用独立的 [InkCast](../src/render/models/InkCast.ts) 分支。[七名异界角色的完整实例](../art/cast/README.md)覆盖从分副本定稿到单角色发布、性能对照与回退的全过程。孤狼 K 现用 `enemy_rival.glb`，旧资源在 `art/legacy/`，保留[来源和授权记录](../public/assets/models/CREDITS.md)。

道具省去人物关节步骤，明确支点、交互位置、材质数和碰撞范围。建筑优先实例化重复构件，按材质合并静态面，保留可动画节点。通过[机关与道具](http://127.0.0.1:5174/review/models.html?set=props)、[装备](http://127.0.0.1:5174/review/models.html?set=weapons)和[建筑](http://127.0.0.1:5174/review/models.html?set=architecture)分别检查，再回副本验证尺度。

### 常见失败

| 现象 | 首先检查 |
| --- | --- |
| 地址无法访问或页面空白 | 运行 `npm run dev:review -- --host 127.0.0.1 --strictPort`，确认 5174 成功监听，保留该终端 |
| 候选显示程序模型 | 先构建对应档位，核对 `.model-build/` 路径与左下角错误，刷新检视页 |
| 侧面腕表换手 | 看方向槽位和 `views.json` 的原文件映射。重新指定视图，别单独镜像一张 |
| 衣褶闪烁、飘带消失 | 查翻面、正反面法线、错误焊点、阴影范围和重复几何 |
| 贴图串色或黑面 | 分件隔离，查渲染可见性、UV、投射距离、材质节点与法线方向 |
| 动作错位、装备漂浮 | 查 A 姿、骨轴、单位、挂点父级、运行时修正及重复缩放 |
| 重建不一致 | 先比 `viewsSha256`、`studySha256` 和最终摘要，再核对 Node、Blender、依赖锁和源码。图像只改变对照工程，最终模型由造型和动作源码决定 |
