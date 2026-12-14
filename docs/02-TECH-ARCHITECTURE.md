# 《无限》技术架构与开发规范

项目使用严格模式 TypeScript、React 19、Zustand、Three.js、Web Audio、Zod 和 Vite。生产构建输出到 `dist/`，可由静态服务器直接托管。游戏状态由模拟层维护，界面和渲染器各自按需要的频率读取。

## 运行入口

1. [App](../src/App.tsx) 先显示标题、指南和设置。首次离开标题时加载 [PlayScreens](../src/ui/PlayScreens.tsx) 及其样式。主神空间、远征和结算共用这份界面代码。
2. [useGameRuntime](../src/ui/useGameRuntime.ts) 在主神空间和远征时加载 `ThreeViewport` 并调度动画帧。标题和结算不运行帧循环。离开远征会清掉本局场景，保留可复用的渲染器和角色模板。
3. [gameControls](../src/ui/gameControls.ts) 将键鼠写入 `InputState`，在失焦、暂停、打开腕表或切换界面时清空按键。无头测试可以直接构造输入。
4. [GameWorld](../src/core/GameWorld.ts) 推进模拟，渲染器读取实时实体。界面通过 [store](../src/ui/store.ts) 获取 [快照](../src/core/snapshot.ts)，通常约每 50 毫秒更新一次。换手、格挡、瞄准和打开对话框等变化立即同步。音乐沿用快照里的首领与任务状态。

## 模拟层

`src/core/` 不依赖 React、DOM 或 Three.js。测试使用 `new GameWorld({ storage: null, seed: 42 })` 创建可复现的独立世界。游戏系统接收 [RunContext](../src/core/RunContext.ts) 中的当前区域引用，切换区域后重新取得上下文。长期进度由 `GameWorld` 统一提交。

| 模块 | 职责 |
| --- | --- |
| [RunSetup](../src/core/systems/RunSetup.ts) 和 [EncounterSystem](../src/core/systems/EncounterSystem.ts) | 从存档生成玩家和任务，按种子、房间与触发条件生成敌人 |
| [MovementSystem](../src/core/systems/MovementSystem.ts) 和 [GeneLockSystem](../src/core/systems/GeneLockSystem.ts) | 移动、碰撞、闪避、姿态和时间缩放 |
| [CombatSystem](../src/core/systems/CombatSystem.ts)、[AbilitySystem](../src/core/systems/AbilitySystem.ts) 和 [DamageSystem](../src/core/systems/DamageSystem.ts) | 处理操作与技能，统一计算命中效果、伤害、治疗、创伤和死亡 |
| [EnemyAISystem](../src/core/systems/EnemyAISystem.ts) 和 [RuleSystem](../src/core/systems/RuleSystem.ts) | 感知、追踪、预警和位面规则 |
| [InteractionSystem](../src/core/systems/InteractionSystem.ts) 和 [QuestSystem](../src/core/systems/QuestSystem.ts) | 生成交互点，按距离与视线选择目标，处理任务进度和撤离 |
| [CitySystem](../src/core/city/CitySystem.ts) 和 [HiveLockdown](../src/core/systems/HiveLockdown.ts) | 管理临湾市委托和街区变化，将通话记录带入蜂巢地下 |
| [Inventory](../src/core/systems/Inventory.ts) | 统一商店、储物戒、城市补给与战斗的堆叠规则。快捷栏只在内容变化时替换，快照可以共享先前的只读数据 |
| [EconomySystem](../src/core/systems/EconomySystem.ts) 和 [SettlementSystem](../src/core/systems/SettlementSystem.ts) | 处理交易、复活和轮回进度，按同一次结算生成收据和下一份存档 |

`GameWorld.tick` 接受以秒为单位的帧间隔，限制在 0 到 0.05 秒。系统按各自的时间比例使用 `worldDt`、`playerDt` 或真实帧间隔。腕表将两种时间缩至 15%，暂停和阅读文献会冻结倒计时及通知。致死事件会中止本帧后续系统，避免结算后追加命中或奖励。

### 导航与视线

[GridNav](../src/core/nav/GridNav.ts) 维护 XZ 平面的碰撞、门、探索状态和视线。射线按网格边界前进。开关门或拆墙会改变 `topologyRevision`，首次探索新格才会改变 `explorationRevision`。导航和迷雾按这些变化更新。

[GridSearch](../src/core/nav/GridSearch.ts) 为每张地图按需分配一组可复用数组。八方向 A* 使用带索引的最小堆和八方向距离估算，禁止穿过被墙阻挡的对角线。导航优先选择可通行路线，必要时才把关闭的门视为可开启，提示玩家开门。规划不会改变实际门状态。

### 数据与存档

内容配置位于 [src/data](../src/data/)。定义新内容时同步维护 [Zod 约束](../src/data/schemas.ts)、数据条目及引用完整性测试。[SaveManager](../src/core/save/SaveManager.ts) 在读取和导入时校验存档结构、位面难度、装备归属和道具数量。当前格式沿用 `project_infinity_save_v1`，不再迁移旧字段。存储不可用或原档无法读取时保留内存进度。确认重置或导入有效存档前，不自动覆盖无法读取的原文。

## 渲染和资源寿命

- [ThreeViewport](../src/render/ThreeViewport.ts) 管理渲染器、相机、场景切换与灯光。暂停时只在首次绘制、窗口变化或模型加载等需要更新时重绘。
- [MeshRegistry](../src/render/MeshRegistry.ts) 为一个视口缓存清单和 GLB 模板。主神空间请求旅人，进入地图后按角色清单加载所需敌人。下载期间显示程序模型，替换时保留当前装备与预警。模型结构见[制作与验收指南](09-MODEL-PIPELINE.md)。
- [InteriorScene](../src/render/InteriorScene.ts) 负责室内实例化批次、机关、照明效果与迷雾。[CityScene](../src/render/CityScene.ts) 管理街区、路网与城市事件。静态节点在建场时取得引用。
- [FieldEntities](../src/render/FieldEntities.ts) 仅为首次进入视野的敌人创建实例，复用仍存活的模型，移除过期实体和死亡动画。共用的几何体及贴图由持有它们的模板或注册表释放。场景资源随根节点统一清理。
- [EventBus](../src/core/EventBus.ts) 将模拟事件交给声音、特效和界面。新监听器要在解绑或卸载时移除。

## 验证

```sh
npm run typecheck
npm test
npm run build
npm run bench -- --no-file-parallelism
```

基准包含固定种子 42 的临湾市导航、360 条视线、240 帧模拟与 20 Hz 快照，以及角色创建、切装和释放。它们只测无头 CPU 耗时。比较时在同一台机器上串行运行，可用 `--outputJson` 保存结果，再用 `--compare` 读取。

实际画面请运行 `npm run dev:review`，打开[固定场景](http://127.0.0.1:5174/review/index.html?state=art&theme=zero_express&pose=walk&weapon=peachwood_sword&effect=shield&count=16)。保持相同窗口尺寸和设备像素比，预热 60 帧后读取 240 个样本，记录平均帧间隔、P95、绘制次数和资源计数。连续重置并跨图返回，检查模型、遮挡、预警、释放和暂停。角色修改还需运行 `npm run model:check` 与 `npm run cast:check`。

### 2026-12-14 性能复测

基线为 `707fc27`。在同一台 arm64 Mac 上使用 Node 26.13.1、Vitest 3.2.7 和相同依赖，将[地图与模拟基准](../src/tests/runtime.bench.ts)和[角色基准](../src/tests/actors.bench.ts)复制到基线副本，两版交替串行运行三轮。表中为每轮平均耗时的中位数，单位为毫秒。角色基准在计时前解码模型，不包含下载和 GPU 绘制。

| CPU 工作量 | 基线 | 优化后 | 耗时降幅 |
| --- | ---: | ---: | ---: |
| 临湾市出生点至九个电话亭的路径 | 1.3649 | 0.1732 | 87.3% |
| 360 条最远 15 米的视线射线 | 0.0950 | 0.0173 | 81.7% |
| 开局、240 帧移动模拟及 80 次界面快照 | 2.1991 | 1.1700 | 46.8% |
| 创建并释放加载期间的程序替身 | 14.2079 | 4.7371 | 66.7% |
| 创建旅人、换手两次并释放 | 11.6669 | 2.1690 | 81.4% |

两版均用 Vite 6.4.6 生产构建。标题页直接请求的 JS 和 CSS 合计从 687,265 字节降至 537,312 字节，含 React，未压缩，减少 21.8%。全部 JS 和 CSS 从 1,617,990 字节降至 1,581,399 字节。首次进入主神空间只下载旅人，约 3.70 MB 的敌人模型分到各地图按需请求。

无头 Chrome 中的零号列车固定场景使用 1280 × 800、设备像素比 1 和 16 名敌人。两版各测三次，每轮平均帧间隔均为 16.7 毫秒，P95 为 16.7 至 16.8 毫秒，每帧 119 次绘制。第二、三次进入均为 125 个几何体和 36 张纹理。这组数据没有显示帧率提升。
