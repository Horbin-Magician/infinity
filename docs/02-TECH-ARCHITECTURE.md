# 《无限》纯 AI 工作流技术架构与开发规范

> **核心原则**：整个项目必须 **100% 纯代码与纯文本数据驱动**、**逻辑与渲染严格解耦**、**强类型编译零模糊**、**支持无头单元测试与自动化视觉自检**，让 AI 能够端到端完成编码、构筑数据、调试与验证。

---

## 1. 技术栈选型（方案 A）

| 层级 | 选型 | 选型理由（纯 AI 工作流视角） |
| :--- | :--- | :--- |
| **语言与构建** | **TypeScript 5 (strict) + Vite** | 强类型检查是 AI 写大型游戏逻辑的最强护栏；Vite 毫秒级热更新，零编辑器启动等待 |
| **3D 渲染引擎** | **Three.js（原生 TS 模块封装）** | 生态最成熟、AI 对 Three.js API 掌握度接近 100%；避免 R3F 混入 React 渲染循环导致的 60fps 抖动 |
| **UI 与 HUD 层** | **React 19 + Tailwind CSS** | 无限流包含大量重度 UI（主神兑换树、腕表、规则纸条、背包、结算单），HTML/CSS 开发效率与质感碾压传统游戏引擎 |
| **状态桥接** | **Zustand（轻量只读快照）** | Engine 层以 60fps 独立运行，仅在数值变化或低频（10~20Hz）向 UI 推送快照，杜绝 React 拖慢帧率 |
| **物理与寻路** | **自研轻量 2.5D 碰撞（圆形/AABB + 空间哈希）+ 网格 A* 寻路** | 俯视角 3D 地图本质是 2D 导航平面 + 高度层；纯 TS 实现 100% 确定性、零 WASM 异步加载坑、可直接跑无头单测 |
| **数据校验** | **Zod** | 对所有血统、武器、副本、存档 JSON 做运行时与类型双重校验，防止 AI 批量扩充内容时写错字段 |
| **音频系统** | **Howler.js 或 Web Audio API 封装** | 支持空间 3D 衰减音效、程序化合成占位音效（MVP 阶段无需外部音频文件即可发声） |
| **自动化测试** | **Vitest + Playwright** | Vitest 跑无头战斗/经济/规则模拟测试；Playwright 拉起真实页面截图，让 AI“看到画面”自主查错 |
| **PC 桌面打包** | **Tauri 2** | 开发期纯浏览器快速迭代；发布期一键封装为标准 PC 单机客户端（本地安全存档、无边框全屏、Steamworks 扩展） |

---

## 2. 核心架构原则：渲染与模拟严格解耦

这是纯 AI 开发 3D 游戏最关键的架构边界：

```text
┌────────────────────────────────────────────────────────────────────┐
│                       React + Tailwind UI 层                        │
│  主神空间面板 / 主神腕表(Tab) / 规则弹窗 / 血条弹药HUD / 结算页面     │
└───────────────────────────────▲────────────────────────────────────┘
                                │ 订阅只读 UI Snapshot / 派发 PlayerCommand
┌───────────────────────────────┴────────────────────────────────────┐
│                  GameCore（纯 TS 无头模拟层 - 无 DOM/WebGL 依赖）     │
│  • FixedStep Loop (支持 timeScale: 0.15 腕表慢放 / 0.5 基因锁)       │
│  • EntityManager (Player, Enemy, Projectile, Pickup, Interactable) │
│  • CombatSystem (伤害计算、伤害类型抗性矩阵、基因锁、创伤状态)         │
│  • RuleEngine (副本世界规则状态机：断电、声波吸引、红烛静止检定)       │
│  • QuestSystem (主线倒计时、隐藏支线触发器、撤离判定)                  │
│  • DungeonBuilder (房间网格拼接 + 碰撞网格 + A* 寻路图生成)           │
│  • Economy & SaveManager (奖励点/支线货币、安全箱、本地 JSON 存档)    │
└───────────────────────────────▲────────────────────────────────────┘
                                │ 读取 Entity 状态 / 监听视觉音效事件
┌───────────────────────────────┴────────────────────────────────────┐
│                   Render & Audio 表现层（Three.js + WebAudio）       │
│  • SceneManager (3D 相机平滑跟随、屏幕震动、后处理滤镜)               │
│  • VisionRenderer (手电 SpotLight + 2D 射线/Shader 战争迷雾遮罩)     │
│  • MeshFactory (占位程序化几何体 <-> .glb 外部模型无缝热替换)         │
│  • VFXSystem (枪口火光、弹道拖尾、声波涟漪、符箓特效、主神光柱)        │
└────────────────────────────────────────────────────────────────────┘
```

### 为什么要坚持“GameCore 零 Three.js 依赖”？
1. **AI 可以用 Vitest 秒级验证游戏逻辑**：例如直接写测试“装备血族+霰弹枪打民俗鬼怪，验证物理 70% 减伤是否生效”、“红烛熄灭期间玩家移动是否触发规则惩罚”、“死亡后安全箱物品是否保留”。
2. **代码边界清晰，防屎山**：AI 修改 UI 样式不会弄坏 3D 相机，修改 Three.js 灯光不会弄坏战斗数值。
3. **易于替换美术资源**：表现层只根据 `entity.visualKey` 查表渲染模型，从方块占位升级到精细 `.glb` 模型时，核心逻辑代码**一行都不用改**。

---

## 3. 推荐目录结构

```text
infinity/
├── docs/                           # 设计文档、架构文档与数值规范
├── public/
│   └── assets/                     # 外部资源（.glb 模型、图标、音效；MVP期允许为空）
├── src/
│   ├── data/                       # 【纯数据驱动层】AI 可批量生成和扩充内容
│   │   ├── schemas.ts              # Zod Schema 与 TypeScript 类型定义
│   │   ├── bloodlines.ts           # 血统配置表
│   │   ├── weapons.ts              # 武器与法器配置表
│   │   ├── consumables.ts          # 底牌消耗品配置表
│   │   ├── enemies.ts              # 怪物与 Boss 配置表
│   │   ├── rules.ts                # 世界规则与词条配置表
│   │   └── dungeons/               # 副本与房间模块模板
│   │       ├── hive.ts             # 副本一：《深渊蜂巢》
│   │       └── manor.ts            # 副本二：《槐阴囍宅》
│   ├── core/                       # 【无头游戏逻辑层】零 DOM / 零 Three.js 依赖
│   │   ├── GameWorld.ts            # 世界状态容器与固定步长 Tick
│   │   ├── InputState.ts           # 键鼠输入抽象（支持自动化回放/测试注入）
│   │   ├── EventBus.ts             # 类型安全事件总线（开火、声波、触发支线等）
│   │   ├── math/                   # 2D/3D 向量、射线检测、碰撞工具
│   │   ├── nav/                    # 网格地图与 A* 寻路器
│   │   ├── systems/                # 独立系统模块
│   │   │   ├── MovementSystem.ts
│   │   │   ├── CombatSystem.ts
│   │   │   ├── GeneLockSystem.ts
│   │   │   ├── EnemyAISystem.ts
│   │   │   ├── RuleSystem.ts
│   │   │   ├── QuestSystem.ts
│   │   │   └── EconomySystem.ts
│   │   └── save/                   # 存档序列化与版本迁移
│   ├── render/                     # 【Three.js 3D 表现层】
│   │   ├── ThreeViewport.ts        # WebGLRenderer、俯视角相机、抗锯齿与后处理
│   │   ├── FogOfWarPass.ts         # 手电视野锥 + 战争迷雾遮罩渲染
│   │   ├── MeshRegistry.ts         # 程序化占位模型 / .glb 资源加载与缓存
│   │   ├── VFXManager.ts           # 粒子、枪焰、声波涟漪、主神回归光柱
│   │   └── AudioManager.ts         # WebAudio 程序化音效与音频资产播放
│   ├── ui/                         # 【React + Tailwind UI 层】
│   │   ├── store.ts                # Zustand 状态桥接
│   │   ├── hud/                    # 局内 HUD、基因锁条、规则警示条
│   │   ├── watch/                  # Tab 慢动作主神腕表（任务/规则/背包/弹药）
│   │   ├── hub/                    # 主神空间交互界面（兑换树/修复/出征）
│   │   └── screens/                # 标题页、结算页、死亡/偿债页
│   ├── tests/                      # Vitest 单元测试与数值模拟脚本
│   └── main.tsx                    # 应用入口
├── e2e/                            # Playwright 自动化启动与视觉截屏脚本
├── package.json
└── tsconfig.json
```

---

## 4. 关键技术难点实现方案（3D 俯视角专属）

### 4.1 手电视野锥与战争迷雾（低成本拉满氛围）
* **视觉层**：
  1. 玩家手持 `THREE.SpotLight`（开启 `castShadow = true`，低分辨率软阴影即可获得极佳恐怖感），方向实时对准鼠标射线在地面 `y = 0` 的交点。
  2. 叠加一层**2D 射线可见性多边形（Visibility Polygon）**或离屏 Canvas 遮罩贴图投影到地面：视野锥内全亮，已探索但不在视野内的区域为暗灰静态轮廓，未探索区域为纯黑。
* **逻辑层**：
  * 怪物实体根据“是否在玩家视野锥内且射线不被墙体阻挡”计算 `visibleToPlayer`。不可见时隐藏其 3D Mesh，但当怪物发声（移动/攻击/嘶吼）时向 `EventBus` 发送 `SoundRippleEvent`，由 `VFXManager` 在对应位置绘制扩散圆环。

### 4.2 俯视角精准瞄准与射弹
* 鼠标屏幕坐标通过 `THREE.Raycaster` 与角色胸口高度平面（`y = 1.0`）求交，得到精确的 3D 瞄准点 `aimPoint`。
* 俯视角下的子弹与近战判定统一采用 **2D 平面（XZ 轴）射线/胶囊体检测**，彻底避免因透视偏差导致“看着打中却从头顶飞过”的糟糕手感。

### 4.3 时间缩放（腕表慢动作 + 基因锁子弹时间）
* `GameWorld.tick(rawDt)` 维护两套时间步长：
  * `worldDt = rawDt * worldTimeScale`（驱动怪物、子弹、规则倒计时、环境动画）
  * `playerDt = rawDt * playerTimeScale`（开启基因锁时 `worldTimeScale = 0.5`，`playerTimeScale = 1.3`，瞬间做出极爽的子弹时间差异手感；按住 Tab 主神腕表时两者同降至 `0.15`）

### 4.4 模块化副本拼装（防美术爆炸）
* 每个房间定义为一个固定网格尺寸的模板（例如 `12x12` 格子，每格 `1m x 1m`，记录墙体、门位、刷怪点、物资点、机关点）。
* 副本生成器按拓扑规则拼接 `6~10` 个房间，自动生成：
  1. 合并的 `InstancedMesh` 墙体/地板几何体（单次 DrawCall，极度流畅）。
  2. 2D 碰撞网格与 A* 寻路网格。
  3. 动态光照主题（生化副本用冷青点光源+闪烁红灯；古宅副本用暖红灯笼+幽绿雾效）。

---

## 5. 纯 AI 开发工作流规范（AI Workflow Playbook）

为了让 AI 能够持续、高质量地推进项目而不崩盘，制定以下 5 条工程铁律：

1. **先 Schema 后内容**：任何新血统、武器、怪物、规则都必须先更新 `src/data/schemas.ts`，再填充数据文件，杜绝拼写错误和脏数据。
2. **先程序化占位，后资产替换**：
   * MVP 阶段所有角色、怪物、道具均由 `MeshRegistry` 用风格化组合几何体（带区分色彩、朝向指示、发光眼部/武器轮廓）和 WebAudio 合成音效驱动，确保**零美术阻塞即可跑通全部玩法**。
   * 后期使用 Tripo3D / Meshy 生成 `.glb` 模型放入 `public/assets/models/`，只需在 `MeshRegistry` 注册同 key 即可无缝覆盖。
3. **每次改动必须过三道自动化门禁**：
   * `npm run typecheck`（TypeScript 零报错）
   * `npm run test`（Vitest 核心逻辑与数据 Schema 校验全绿）
   * `npm run build`（生产构建无误）
4. **AI 视觉自检闭环**：关键里程碑（如新增副本、重构 HUD、调整手电灯光）通过 Playwright 启动开发服、注入测试指令进入场景并自动截图，由 AI 读图检查 UI 遮挡、亮度对比度与 3D 渲染异常。
5. **单文件职责可控**：单个逻辑文件尽量控制在 250~400 行以内，方便 AI 全量阅读上下文与精准修改，严禁把所有系统堆进一个巨型 `Game.ts`。

---

## 6. PC 桌面客户端打包路径（开发后期）

* **Phase 1 ~ Phase 2**：纯 `Vite + 浏览器` 开发与试玩（本地存档存 `localStorage` + 支持导入导出 JSON），迭代速度最快。
* **Phase 3（打包发布）**：
  * 接入 **Tauri 2**（极简 Rust 壳，安装包仅 ~15MB，通过 Tauri FS API 将存档写入用户文档目录，支持全屏无边框与原生退出）。
  * 如未来需要上架 Steam 并接入成就/云存档，可在 Tauri 后端直接接入 `steamworks-rs`。
