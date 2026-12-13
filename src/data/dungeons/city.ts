// Plot numbers run west to east, then north to south in a 3 × 3 block.
// The switchboard is always on the pavement outside plot 4. Calls are
// independent, so districts can be played in any order.
export type Work = 'collect' | 'listen' | 'guard' | 'escort' | 'express';
export type Job = { work: Work; title: string; plots: number[] };
export type ShopKind = 'clinic' | 'grocer' | 'garage' | 'diner' | 'radio' | 'outfit';
export type Ward = {
  name: string;
  caller: string;
  incident: string;
  reply: string;
  callback: string;
  shops: [ShopKind, ShopKind];
  places: string[];
  jobs: Job[];
};

const collect = (title: string, ...plots: number[]): Job => ({ work: 'collect', title, plots });
const listen = (title: string, ...plots: number[]): Job => ({ work: 'listen', title, plots });
const guard = (title: string, plot: number): Job => ({ work: 'guard', title, plots: [plot] });
const escort = (title: string, ...plots: number[]): Job => ({ work: 'escort', title, plots });
const express = (title: string, ...plots: number[]): Job => ({ work: 'express', title, plots });

export const WARDS: Ward[] = [
  {
    name: '西堤码头', caller: '引水员',
    incident: '第七艘船没有开灯。请替我找齐它的三张货单，让领航灯把它带进港。',
    reply: '船舱里全是空床。签收人一栏印着你的指纹。',
    callback: '七号，我看见你的灯了。这一趟，我来引你进港。',
    shops: ['garage', 'grocer'],
    places: ['锚链机铺', '海关楼', '三号冷库', '鱼市', '引航所', '水文站', '船工宿舍', '旧船坞', '堤岸百货'],
    jobs: [collect('找回货单', 1, 6, 2), guard('点亮防波堤', 7), escort('护送领航灯', 5, 3, 8, 1)],
  },
  {
    name: '圣心医区', caller: '儿科护士',
    incident: '停电之后，所有保温箱都在播放同一段心跳。先去听听，千万别吵醒他们。',
    reply: '你把最后一只箱子抱了出来。里面那团软绵绵的东西，是刚洗好的七条腕带。',
    callback: '听见心跳了吗？别急。慢慢数到七，我们就知道你还在。',
    shops: ['clinic', 'radio'],
    places: ['仁济药房', '配血楼', '产科', '急诊部', '圣心医院', '血库', '疗养院', '救护站', '惠声电器'],
    jobs: [listen('比对心音', 2, 6, 1), express('接力送血', 5, 0, 8, 3), escort('护送保温箱', 2, 7, 0, 5)],
  },
  {
    name: '北岭电厂', caller: '司炉工',
    incident: '锅炉停了，市区的电表还在倒转。帮我把检修车送到主变压器去。',
    reply: '电网恢复的一刻，你看见地下有一座同样大的城市，在脚下亮了起来。',
    callback: '还有一格备用电。我把它从楼上送下来了。',
    shops: ['outfit', 'diner'],
    places: ['北岭劳保', '水塔', '主变电站', '锅炉房', '电力调度', '电缆厂', '煤场', '冷却塔', '夜班食堂'],
    jobs: [escort('护送检修车', 6, 1, 8, 2), collect('回收熔芯', 7, 0, 5), guard('主网并联', 3)],
  },
  {
    name: '梨园旧街', caller: '放映师',
    incident: '这卷胶片已经烧了三次。听见对白里的名字，也别答应。',
    reply: '银幕亮起。你坐在第一排，看见自己的后脑勺正缓缓转过来。',
    callback: '片尾那一格我替你剪掉了。看准出口，别回头。',
    shops: ['diner', 'outfit'],
    places: ['梨园面馆', '戏服行', '照相馆', '茶楼', '大华戏院', '唱片社', '戏班公寓', '电影仓', '春生布庄'],
    jobs: [collect('拼合旧胶片', 7, 2, 3), listen('偷听画外音', 5, 6, 1), guard('转录最后一幕', 4)],
  },
  {
    name: '钟楼广场', caller: '守钟人',
    incident: '雨把钟楼的线泡坏了。找回三枚铜片，帮我修好报时车。城里还醒着的人都在等这一声。',
    reply: '钟声响了六下。第七下从你胸口传来。总机里，多了一个能替你担保的声音。',
    callback: '第七下钟响了。现在，全城都听得见。',
    shops: ['grocer', 'clinic'],
    places: ['常青便利', '钟表铺', '市议厅', '档案馆', '大钟楼', '邮政所', '钟楼旅社', '地铁站', '平安药房'],
    jobs: [collect('寻找报时铜片', 1, 3, 5), escort('护送报时车', 2, 7, 0, 5), guard('恢复报时', 4)],
  },
  {
    name: '东湾学城', caller: '生物老师',
    incident: '我的学生交了九份一模一样的标本。带着培养箱跑，千万别让它在路上孵出来。',
    reply: '玻璃片上浮起七个字。你认得那是护士的笔迹。“下去，把我带回来。”',
    callback: '放大镜下有一条光路。顺着它走，暗处的东西都藏不住。',
    shops: ['radio', 'garage'],
    places: ['短波商行', '图书馆', '实验楼', '旧教室', '东湾大学', '温室', '校医院', '体育馆', '学城修理'],
    jobs: [express('转移培养皿', 2, 6, 5, 0), guard('消杀温室', 5), listen('听取口试录音', 7, 2, 3)],
  },
  {
    name: '南桥货场', caller: '货运司机',
    incident: '门岗不认我的脸了。通行证在几件退货里。替我签收，车钥匙归你。',
    reply: '驾驶座上有个小孩用手指画的圈，正好箍住你映在玻璃上的眼睛。',
    callback: '最后一件退货我给你签收了。箱子里还有点能用的。',
    shops: ['garage', 'outfit'],
    places: ['快修车行', '周转库', '报关行', '门岗', '货运中心', '修车库', '废车场', '加油站', '橡树工装'],
    jobs: [collect('翻找退货', 1, 8, 2, 6), express('传递通行证', 3, 2, 7, 0), escort('护送牵引车', 5, 6, 2, 3)],
  },
  {
    name: '长雨里', caller: '抄表员',
    incident: '三户欠费的住客还在用水。隔着墙听听，究竟是谁没走。',
    reply: '最后一只水龙头关上了。排水管里响起一片掌声。',
    callback: '你那头也能听见水管响吗？我们顺着管子寄了包东西下去。',
    shops: ['diner', 'grocer'],
    places: ['雨巷夜宵', '一号楼', '旧澡堂', '三号楼', '居委会', '泵房', '洗衣坊', '五号楼', '巷口杂货'],
    jobs: [listen('听辨水管', 1, 7, 3), collect('抄回水表', 2, 6, 5), escort('引导排水泵', 0, 8, 1, 6)],
  },
  {
    name: '白塔新区', caller: '播音员',
    incident: '只剩一个频段了。把台里的原带拿回来。今晚的停播通知，我得念两遍。',
    reply: '第二遍读完，对面传来你的声音。“别念了。他们按名字抓人。”',
    callback: '这是临湾最后一条广播。名单到这里就念完了，愿你平安到家。',
    shops: ['clinic', 'radio'],
    places: ['安和药局', '新闻社', '资料室', '录音棚', '白塔电台', '发射楼', '印刷厂', '卫星站', '白塔音响'],
    jobs: [express('护送母带', 2, 6, 8, 3), listen('排查串台', 7, 0, 5), guard('播出停播通知', 4)],
  },
];

export const STRUCTURES = [
  { name: '轻棚', hp: 120, height: 2.05 },
  { name: '砖房', hp: 320, height: 2.65 },
  { name: '框架楼', hp: 680, height: 3.3 },
  { name: '加固楼', hp: 1280, height: 4.1 },
] as const;

export const ENTRANCES = [
  { id: 'metro', name: '钟楼地铁', ward: 4, plot: 7, requires: '七份署名', benefit: '接通应急排风', spawn: [14, 12] },
  { id: 'medical', name: '救护升降井', ward: 1, plot: 7, requires: '六份署名和三次送药', benefit: '恢复生命，获得门禁密钥', spawn: [4, 20] },
  { id: 'freight', name: '南桥货梯', ward: 6, plot: 4, requires: '六份署名和六枚巢核', benefit: '获得 60 护盾和 48 备用弹药', spawn: [17, 27] },
] as const;
export type Entrance = typeof ENTRANCES[number];

export const PATIENTS: Record<number, { name: string; reply: string }> = {
  0: { name: '小水手', reply: '他把一盏船尾灯塞进你手里。“这回我不上夜船了。”' },
  7: { name: '洗衣房的婆婆', reply: '婆婆摊开一条洗得发白的腕带。她说，标着七号的那件病服，你还没来取。' },
  5: { name: '值班校医', reply: '他听完你的心跳，又听了听地板。“地下那个，怎么比你快了一拍？”' },
};
