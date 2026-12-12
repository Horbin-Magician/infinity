# 《无限》0.3.0 插画与生成记录

本次新增的三幅图像使用内置 image_gen 工具生成，转为 WebP 后随游戏提供。主菜单、选关、文字、粒子和交互由游戏分别绘制。主神空间与关卡中的人物、场景和动态效果由 Three.js 实时渲染。原有角色模型的作者与许可详见[模型资源说明](../public/assets/models/CREDITS.md)。

| 文件 | 用途 |
| --- | --- |
| [eclipse.webp](../public/assets/art/eclipse.webp) | 主菜单背景 |
| [infinity.webp](../public/assets/art/infinity.webp) | 透明底书法标题 |
| [realms.webp](../public/assets/art/realms.webp) | 左起深渊蜂巢、槐阴囍宅、零号列车，选关和结算共用 |
| [stroke.svg](../public/assets/art/stroke.svg) 与 [eclipse.svg](../public/eclipse.svg) | 手写 SVG 路径绘制的按钮笔触与日食图标 |

## 生成提示词

### 主菜单背景

```text
Use case: stylized-concept. A sumptuous original full-bleed WIDESCREEN 16:9 narrative key art painting for a haunting Chinese sci-fi indie exploration video game, no text at all. Asymmetrical masterpiece composition. Right at the right-side rule of thirds (70% across the frame), a single lonely adult survivor stands, back view, in a dark battered weatherproof coat with a vivid vermilion long scarf streaming away right in the wind, travel pack, tiny amber light on wrist, feet in shallow mirror-like rippling water over the broken steps of a drowned metro station. His full-body silhouette is about a third the height of the picture. He looks up at a titanic perfectly circular black solar eclipse suspended directly over him, blazing thin tangerine-red corona with a luminous pinpoint at its bottom, reflected as broken vermilion light in the water. Distant colossal broken brutalist concrete megastructures levitating at impossible angles, inverted flooded city and thin dangling cables disappearing into luminous silver duck-egg green mist, suspended shards and sparse ember-red flecks in the air. Strong sense of the sublime and vertigo, mystery, a slight feeling of hope. Painterly impasto-like brush streaks, meticulous hand-painted ink dry brush texture and subtle printed grain, beautiful cinematic concept art with Japanese poster sensibility. Restrained near-black petrol, desaturated turquoise and warm off-white fog, fierce orange-red accents. CRITICAL: all focal elements at 70% across, LEFT 40 PERCENT is quiet, dark shadow looming architecture with very few details, negative space for my later text overlay. No typography, no title, no branding, no frame, no watermarks, no UI, no weapons. Landscape 16:9.
```

### 书法标题

```text
Use case: logo-brand. An isolated two-character title logotype, EXACTLY the two simplified Chinese characters "无限" side by side on one horizontal line, written by hand with an expressive, forceful, elegant traditional Chinese calligraphy ink brush. The characters themselves are solid warm ivory white (#fff4db) ink with a little dry-brush transparent streaking at tips, on a FULLY TRANSPARENT background. The kind of cinematic masterpiece game title art by a Chinese calligraphy master, beautifully balanced, strong rhythm, distinct unambiguous legible majestic characters, a few fine spattering flecks of ivory and gestural sweeping angular brush tails. Bold thick strokes, slight forward slant. Fill canvas, wide horizontal composition, small margin to avoid clipping. The first glyph is 无, second glyph 限. Simplified Chinese only. Do not include any other text, signature, logo, stamp, English lettering, underline, outlines, shadows, glows or ornament. Only white brushwork.
```

### 三个位面

```text
Use case: stylized-concept. Single wide landscape image of a TRIPTYCH for the three levels of a haunting Chinese indie game. THREE equally wide TALL VERTICAL PANELS, sharp division at 1/3 and 2/3 of the image width. EDGE TO EDGE, NO GUTTERS, no borders. Each is a completely separate full-bleed key art painting. Left third: inside an abandoned underground biotech research lab, one giant glowing turquoise cylindrical fluid tank with a mysterious dark creature's vague silhouette floating inside, intensely backlit by mint light, black cables and broken metal catwalks over a flooded floor, dark teal mist. Middle third: eerie dark Chinese ancestral courtyard in the rain, traditional ornate wooden mansion with upturned tile roofs, vivid glowing red hanging paper lanterns and a flowing red veil of a tiny ghost bride in red facing away, perfectly centered in the bottom half. Crimson light and smoke. Right third: golden ochre with ink black. Front of a massive old Chinese diesel locomotive hurtling straight towards camera with a blazing single headlamp, golden sparks, shattered concrete and broken overhead power cables in a dusty apocalyptic amber sky, cinematic foreshortening. Perfectly center the subjects within each individual panel both vertically and horizontally. High contrast painterly impasto brush streaks, hand-painted dry ink texture, rich black shadows, specks of print grain. Adult sci-fi horror graphic novel cover quality. Use bold graphic silhouettes with detailed textures. No letters, no logos, no signs, NO TEXT. 3 columns of identical width. Landscape total canvas.
```
