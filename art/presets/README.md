# 多视图试模参数

[返回模型生产流程](../../docs/09-MODEL-PIPELINE.md) · [旅人设计稿](../traveller/README.md)

这些文件是**可选试验预设**。2026-12-12 对照了下列接口文档，尚未用旅人向服务商发起任务。游戏中的旅人由本地造型源码构建。下列配置用于准备对照实验，不代表服务质量排名或当前报价。

## 如何选择第一轮

希望贴近中式插画时，先看发束、面部转折、开衩和侧面轮廓。几何尚未确定，优先用 03 和 04 试白模。若主要疑问是墨青、朱砂、金线和左腕能否还原，用 01 和 02 做彩色对照。预算只够一次时，想看底色可以先试 02，想要可独立修形的高密度白模可以先试 03。最终按同一套原画和同一评分表选模。

| 预设 | 这次要判断什么 | 设置与核对入口 |
| --- | --- | --- |
| [01 · Tripo 彩色](01-tripo-h35-ink.json) | 高密度造型配原画颜色 | H3.5 详细几何和纹理，100 万面上限，关闭 PBR。[版本说明](https://developers.tripo3d.ai/zh/docs/h35-model) |
| [02 · Meshy 彩色](02-meshy75-n1-ink.json) | 保留图中大色块 | 7.5 几何 2K，N1 输出 2K 底色，关闭重网格。[多图接口](https://docs.meshy.ai/en/api/v2/multi-image-to-3d) |
| [03 · Tripo 白模](03-tripo-h35-clay.json) | 单看体块、手与衣摆 | 与 01 保持相同几何种子，关闭纹理及 PBR。[多视图字段](https://developers.tripo3d.ai/zh/docs/generation-multiview-to-model/standard) |
| [04 · Meshy 白模](04-meshy75-clay.json) | 查看原始几何 | 关闭纹理和自动重拓扑，保留原面。[多图接口](https://docs.meshy.ai/en/api/v2/multi-image-to-3d) |
| [05 · Meshy 编辑尝试](05-meshy75-edit.json) | 评估四边面布线与 FBX | 改用 Meshy 7 纹理，目标 9,000 面。N1 与四边面选项不兼容。核对重拓扑前后文件、UV 和变形边环。[重拓扑参数](https://docs.meshy.ai/en/api/v2/multi-image-to-3d) |
| [06 · 混元彩色](06-hy36-ink.json) | 备选彩色母版 | 主图传正面，辅图标识方向。使用 Normal 类型，关闭烘焙光照。[Hy3D 3.6](https://cloud.tencent.com/document/product/1823/141364) |
| [07 · 混元重拓扑](07-hy-polygen-mesh.json) | 评估已选高模的四边面 | 输入经批准的 GLB，目标 9,000 面，禁用归一化后仍需核对尺度。[PolyGen Mesh 3.0](https://cloud.tencent.com/document/product/1823/141534) |

## 使用顺序

1. 运行 `npm run model:prepare -- art/traveller/reference --images-only`。只使用输出的 `images/` 四张独立 PNG，顺序是 `01-front`、`02-left`、`03-back`、`04-right`。检查平台展示的相机方向。Tripo 使用带方向的键，Meshy 正面第一，混元正面是主图。07 只用高模。
2. 确认素材可向指定平台发送、私密性、模型授权、导出权限和本轮总额度。版本与参数会变化，提交前再看上表官方页面。不要把两家积分数直接比较。
3. 在本地副本中将 `https://example.invalid/` 的占位地址改成该平台支持的输入引用，或在网页手选图片。仓库脚本只读写本地文件，不带密钥、不代为上传或扣费。避免在 Git、截图和制作单中保留令牌或签名 URL。
4. 记录 `views.json` 批次、参数文件、版本、种子（若有）、任务号、账单和工时。下载原始 GLB 以及可编辑母版。第一轮尽量保留原始拓扑。重新生成后即便种子相同也要核对轮廓和顶点对应。
5. 将两份已嵌入资源的 GLB 放到本地工作目录。在以下命令中换成实际文件路径。原始返回与编辑工程另行归档，`.model-build/` 只存可再生结果。

```sh
npm run model:inspect -- /path/to/A.glb
npm run model:prepare -- art/traveller/reference --high /path/to/A.glb --high /path/to/B.glb
```

打开输出的 `traveller-comparison.blend`。先用侧面看前额、鼻唇、耳朵与下巴，再看背面肩胛与开衩。隐藏 A 并显示 B，保持同一角度和灯光。模型在外层空物体上等比对齐，检查底座、碎片与发饰对包围盒的影响。按[制作单](../template/README.md)登记返修项。
