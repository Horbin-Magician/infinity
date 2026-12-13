# 《无限》七名异界角色制作记录

[完整生产流程](../../docs/09-MODEL-PIPELINE.md) · [旅人制作记录](../traveller/README.md) · [原画与提示词](prompts.md) · [各角色预算](targets.json) · [正式资产清单](../../public/assets/models/manifest.json)

![游戏渲染器中的旅人与七名异界角色](../../docs/ink-preview/ink-cast.jpg)

2026-12-12 的正式阵容。图片来自本地 Three.js 检视页，包含游戏模型和实时材质。游戏负责场景光照，检视页使用统一的展台灯光，方便比较形体和色彩。

## 快速复现

在仓库根目录操作。先按[首次运行](../../docs/09-MODEL-PIPELINE.md#1--首次运行)安装依赖。本次使用 Node 26.13.1、Three.js r177、Blender 5.3.0。只检查正式文件或看实机无需安装 Blender。构建候选和导出工程需要 `blender` 命令或 `BLENDER_BIN`。

```sh
npm run cast:check
npm run cast:build -- --compare
npm run cast:review
npm run dev:review -- --host 127.0.0.1 --strictPort
```

启动检视服务后打开[正式阵容](http://127.0.0.1:5174/review/models.html?set=characters)、[旧版对照](http://127.0.0.1:5174/review/models.html?set=characters&cast=legacy)或[实战机位](http://127.0.0.1:5174/review/index.html?state=art&theme=zero_express&pose=walk&weapon=peachwood_sword&effect=shield&count=16)。点名字进入单人页，拖动旋转、滚轮缩放。选择动作，拖动进度条停在指定时刻，切换正面、背面与两侧。保存画面会导出当前三维画面，不含工具栏。检视入口只在开发环境启用，不写入存档。

## 从原画确定轮廓

沿用[旅人正稿](../traveller/reference/01-front.png)的头身比例、柔和明暗与朱砂点色，把[旧阵容](../../docs/ink-preview/cast.jpg)同[三张副本插画](../../public/assets/art/realms.webp)一起作为参考。用内置 ImageGen 分副本生成三张定稿，提示词保存在 [prompts.md](prompts.md)。本批在本地按原画创作网格、骨架和动作，未调用云端图生 3D 服务。原画中的多个角色和透视角度用于设计，制作单角色正交对照时从同一份网格导出四面。

| 设计稿 | 角色与建模文件 | 近看与俯视都要保留的特征 |
| --- | --- | --- |
| [深渊蜂巢](reference/hive.png) | [感染研究员、暗影爬行者、暴君·零号](../../scripts/art/cast/hive.mjs) | 破损白衣、非对称镜片和封签。六足贴地、背棘和颚。铜甲、兽面、胸前琥珀光和背罐 |
| [槐阴囍宅](reference/manor.png) | [纸人阴侍、冥婚新娘](../../scripts/art/cast/manor.mjs) | 纸冠、朱印与垂纸形成窄轮廓。凤冠、珠帘、水袖和拖绢形成宽轮廓 |
| [零号列车](reference/train.png) | [发条警卫、孤狼 K](../../scripts/art/cast/train.mjs) | 车灯独眼、炉膛、背部齿轮和发条。白瓷狼傩面、绛色单肩甲和分叉衣摆 |

## 从形体到动作

1. **标尺与轮廓**　在 [targets.json](targets.json) 定义角色编号、设计板高度、近远景三角面上限和字节上限。在 [forms.mjs](../../scripts/art/cast/forms.mjs) 以设计板高 1,000 单位构造横截面、管线和曲面，导出时按 `height / 1000` 转为米。先在正面、侧面和背面确认轮廓与重心，再加附属件。
2. **衣饰与明暗**　用 [tailor.mjs](../../scripts/art/cast/tailor.mjs)、[drape.mjs](../../scripts/art/cast/drape.mjs) 和 [ornament.mjs](../../scripts/art/cast/ornament.mjs) 将镶边、绣纹和垂饰贴合曲面。衣褶使用连续法线与顶点色，压边和金属刻线保留材料分界。局部发光与金属度分别写入 `_INK` 的 R、G 通道。
3. **绑定与落脚**　每顶点的四个权重槽最多启用两个。用 [pose.mjs](../../scripts/art/cast/pose.mjs) 离线求解关节角度，按变形后的顶点调整高度。[motion.mjs](../../scripts/art/cast/motion.mjs) 分别处理双足、六足与悬浮步态，按动作时长和步速计算步幅。输出原地动作，位移、碰撞和伤害仍由游戏逻辑控制。
4. **动作库**　每人都有 `Idle`、`Walk`、`Run`、`Punch`、`HitReact` 和 `Death`。暴君·零号、新娘、孤狼 K 分别有 `Charge`、`Veil`、`Focus_Gun`，由特殊技倒计时控制。孤狼 K 另有 `Idle_Gun`、`Walk_Gun`、`Run_Gun`、`Dash` 和 `Fire`。运行时 [InkCast](../../src/render/models/InkCast.ts) 根据步速保留走跑转换的步相，按剩余蓄力时间同步动作。K 的游戏道具挂在 `HandR`，使用独立的预览显隐规则。
5. **导出与遮蔽**　[pack.mjs](../../scripts/art/cast/pack.mjs) 和[共用 GLB 写入器](../../scripts/art/glb.mjs) 将一套骨架、单个蒙皮网格、一个材质和全部动作打包。用 [Blender 脚本](../../scripts/art/blender/vertex-ao.py) 对每个采样点发射 28 条短射线，按发光权重减弱遮蔽。遮蔽写进顶点色，游戏无需单独读取 AO 贴图。
6. **游戏着色**　[castFinish.ts](../../src/render/models/castFinish.ts) 在游戏光照上叠加三档柔和明暗，按像素导数放宽过渡，控制金属高光和暗场边缘亮度。保留雾、阴影、受击、蓄力与基因锁提示，无额外描边网格或整屏滤镜。

### 单网格的三种面数

索引按大轮廓、远景细节、近景装饰的顺序写入。`shadowIndexCount` 与 `fieldIndexCount` 都是索引数，除以 3 得到三角面数。[绘制回调](../../src/render/models/skinShadow.ts)在阴影通道只画大轮廓。透视镜头里，模型上 1 厘米的投影小于 1.06 像素时省去最小的一组装饰，达到 1.25 像素时恢复，减少边界闪跳。正交阵容始终画全量。只允许整件装饰进入最后一组，眼灯、炉光等辨识点留在前两组。每次绘制结束都恢复共享网格的索引范围。

重新拓扑、合并顶点或优化三角形顺序后要重新生成分组。直接套用旧索引范围可能切掉裙摆或肢体。以下每项均为单个角色本体，独立装备、血条、脚下阴影和场景不计入。

| 角色与编号 | 静态高 m | 顶点 | 近景面 | 远景面 | 投影面 | 关节 | 动作 | GLB 字节 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [感染研究员](http://127.0.0.1:5174/review/models.html?set=characters&focus=1) `zombie` | 1.765 | 6,075 | 9,238 | 7,274 | 5,336 | 23 | 6 | 412,264 |
| [暗影爬行者](http://127.0.0.1:5174/review/models.html?set=characters&focus=2) `stalker` | 0.714 | 4,041 | 6,161 | 4,941 | 3,929 | 30 | 6 | 334,424 |
| [暴君·零号](http://127.0.0.1:5174/review/models.html?set=characters&focus=3) `tyrant` | 2.528 | 9,530 | 15,686 | 13,218 | 9,572 | 22 | 7 | 610,332 |
| [纸人阴侍](http://127.0.0.1:5174/review/models.html?set=characters&focus=4) `wraith` | 1.659 | 7,457 | 9,962 | 7,922 | 5,200 | 25 | 6 | 473,080 |
| [冥婚新娘](http://127.0.0.1:5174/review/models.html?set=characters&focus=5) `bride` | 2.227 | 14,347 | 20,284 | 13,372 | 9,460 | 25 | 7 | 852,144 |
| [发条警卫](http://127.0.0.1:5174/review/models.html?set=characters&focus=6) `automaton` | 1.854 | 7,227 | 11,715 | 9,704 | 6,508 | 24 | 6 | 481,748 |
| [孤狼 K](http://127.0.0.1:5174/review/models.html?set=characters&focus=7&pose=Run_Gun) `rival` | 1.768 | 6,411 | 9,544 | 7,709 | 6,151 | 26 | 12 | 535,188 |
| 七个本体各一份 | — | 55,088 | 82,590 | 64,140 | 46,156 | 175 | 50 | 3,699,180 |

静态高由 Blender 在绑定静止姿态测量最高、最低顶点。`targets.json` 和清单的高度是设计板标尺，爬行者使用 1 米标尺，低伏状态的网格实际高 0.714 米。直接把网格拉到标尺高度会改变比例。

## 只修改和发布一人

以冥婚新娘为例。沿用其他正式角色时，仅构建、验收和发布 `bride`。下图是游戏检视页中同一段奔跑动作的 40% 位置，约 0.64 秒。用同一帧比较正反面，能看到水袖张开时流苏和背后两条拖绢的相对位置。

| 正面 | 背面 |
| --- | --- |
| [![前襟、珠帘、流苏](../../docs/ink-preview/ink-bride-front.jpg)](../../docs/ink-preview/ink-bride-front.jpg) | [![后领、拖绢、裙摆](../../docs/ink-preview/ink-bride-back.jpg)](../../docs/ink-preview/ink-bride-back.jpg) |

```sh
npm run cast:build -- --only bride
npm run cast:check -- --candidate --only bride
npm run cast:review -- --candidate --only bride
npm run model:prepare -- .model-build/cast-review/bride --high .model-build/cast/enemy_bride.glb
```

- `.model-build/cast/` 存候选 `enemy_bride.glb` 和同名 JSON，记录网格、动作、预算校验所需统计、GLB 与参考图 SHA-256、Node 与 Three.js 版本。
- `.model-build/cast-review/bride/` 存 `rig.blend`、`front.png`、`left.png`、`back.png`、`right.png`、`turnaround.json`、`study.png`、`blender.json` 和 `source.sha256`。[导出脚本](../../scripts/art/blender/cast-review.py)导入时关闭顶点合并，保留分缝处的重合点。保存后重开工程，核对顶点、三角面、关节和动作数量，再按静态顶点标定正交图。检查工程在切换到出图材质之前保存，移除了依赖索引顺序的范围值。Blender 的预览光照只用来检查体积与颜色，以游戏内效果为准。
- `.model-build/inputs/` 下会创建带摘要的输入包、四视图参考工程与对照工程。换用本地返回的母版时可再加一项 `--high ./返回模型.glb`。图生服务试模见[输入与来源记录](../presets/README.md)。这些命令均在本地运行。
- 重跑会覆盖同名候选和检视工程。手工修形前将工程另存，保留可复现源码和原画。重新导出的 Blender 文件需重新处理顶点掩码、索引范围、动画与游戏接口。

在[新娘候选](http://127.0.0.1:5174/review/models.html?set=characters&cast=stage&only=bride&focus=5)看正面珠帘、侧面袖口、背后拖绢，再回[槐阴囍宅候选场景](http://127.0.0.1:5174/review/index.html?state=art&theme=huaiyin_manor&cast=stage&only=bride&count=16)切换移动、蓄力、受击、红烛暗场和死亡。只构建一人时保留 `only=bride`，其他角色继续加载正式文件。未带 `only` 的 `cast=stage` 需要全部七份候选。

```sh
npm run cast:publish -- --only bride
npm run cast:check
npm test
npm run build
npm run cast:build -- --compare
```

[发布脚本](../../scripts/art/cast-pipeline.mjs)先核对候选记录中的原画与文件摘要，再验证所选模型并运行[动作和集成测试](../../src/tests/ink-cast.test.ts)。先备份本批全部会变化的旧文件，再逐个替换 `public/assets/models/` 内正式 GLB。相同文件跳过。发布范围只在本地，清单、Git 提交与部署独立处理。

回退时复制发布命令输出的 `npm run cast:publish -- --only bride --restore <完整旧 SHA-256>`。备份位于 `.model-build/backups/cast/`。回退同样检查文件摘要、角色、预算和测试。跨接口版本恢复时，从版本控制取回匹配的源码、清单、原画与 GLB。`--compare` 会重建候选并在有差异时返回失败，建议在发布后或未修改源码时使用。

## 同机实测（2026-12-12）

以下保留首版数据。当时七个模型合计 3,659,440 字节。新增三个片段后，取景和特效也已变化，见[新版实测](../../docs/12-MOTION-AND-FEEL.md)。

2026-12-12 在[零号列车固定场景](http://127.0.0.1:5174/review/index.html?state=art&theme=zero_express&pose=walk&weapon=peachwood_sword&effect=shield&count=16)使用正式旅人、16 名敌人、移动、桃木剑和护盾。切换[旧版对照](http://127.0.0.1:5174/review/index.html?state=art&theme=zero_express&pose=walk&weapon=peachwood_sword&effect=shield&count=16&cast=legacy)，确认画布为 1920 × 1080。两版都重置两次，读取第 2、3 次进入的统计。每轮预热 60 帧，再读满 240 帧。均为 `models skeletal` 和 `errors none`。

| 版本 | 每帧绘制 | 场景三角面 | 几何对象 | 纹理对象 | 平均帧间隔 | P95 两轮 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 旧阵容 | 341 | 321,997 | 362 | 30 / 31 | 16.7 ms | 17.5 / 17.8 ms |
| 新阵容 | 135 | 320,852 | 141 | 35 / 35 | 16.7 ms | 18.0 / 18.0 ms |

新阵容每帧少 206 次绘制，约 60.4%。三角面接近，纹理对象增加，慢帧耗时略高。三个旧 GLB 共 3,445,024 字节，另外四种旧造型由程序绘制。新阵容 GLB 共增加 214,416 字节。旧文件仅在 [art/legacy](../legacy/) 保留，生产包排除这些对照资源。

这是单机浏览器的帧间隔采样，受刷新率和系统负载影响。固定检视页运行真实渲染器并控制角色状态，未运行完整关卡模拟。渲染资源计数也不等于显存字节数。目标设备需要用相同画布尺寸和场景另测，高分屏会自动显示更多细节。
