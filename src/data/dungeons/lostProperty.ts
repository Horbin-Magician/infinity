// One object per neighbourhood. The address changes each expedition, the
// story stays attached to its district. Either reply closes this find.
export const LOST_PROPERTY = [
  {
    title: '船票上的指印', item: 'rain_ticket', perk: 'beacon',
    body: '水手包里有两张船票。一张盖了章，另一张还沾着水。码头广播反复在找最后一名乘客。',
    action: '把票送回登船口', benefit: '引航灯亮起，120 秒内能看见附近敌人',
    reply: '远处的船离开了。探照灯转向岸边，为你照亮回程。',
  },
  {
    title: '没剪完的纸人', item: 'paper_substitute', perk: 'ward',
    body: '一只纸手攥着儿科的呼叫铃。胸口空着一块，正好可以写下一个人的名字。',
    action: '写下病床上的名字', benefit: '本局生命上限增加 15，恢复全部生命',
    reply: '隔壁空床的心电图又开始走了。你的脉搏也有力起来。',
  },
  {
    title: '最后一格电', item: 'spark_cell', perk: 'motor',
    body: '调度台的电池还亮着一格。手写便条说，车库里的小车遇到积水总会慢上几拍。',
    action: '给车库送电', benefit: '此后引导车速度提高 20%',
    reply: '车库里响起短促的喇叭声。积水中的车轮开始转了。',
  },
  {
    title: '倒放的散场曲', item: 'hourglass', perk: 'discount',
    body: '售票口有一只沙漏。沙子向上流，座位表上的观众一个个回到了街上。',
    action: '把沙漏翻过来', benefit: '街坊的商店此后优惠两成，可与清仓叠加',
    reply: '散场铃响了三回。掌柜把一张盖满红戳的票根塞进你的口袋。',
  },
  {
    title: '十二月的钟楼', item: 'snow_globe', perk: 'express',
    body: '水晶球里是下雪的临湾市。雪里有个邮差一直在原地奔跑，看不清他手上信封的地址。',
    action: '拨慢球里的钟', benefit: '后续限时交接每段多 8 秒',
    reply: '邮差拐进街角。信封落进了你小时候用过的信箱。',
  },
  {
    title: '一人份的夜宵', item: 'hotpot', perk: 'meals',
    body: '保温桶里还有最后一份热饭。黑板上写着，今晚轮值的学生一共有九名。',
    action: '把热饭分给值夜人', benefit: '此后每次获得署名额外恢复 20 生命',
    reply: '你从门缝里看见九个人围坐在桌前。每个碗里都冒着热气。',
  },
  {
    title: '迟到的退货单', item: 'energy_shield', perk: 'debris',
    body: '封条上写着“遇撞击请立刻退回”。箱子没坏，周围的玻璃却全粉碎了。',
    action: '交给废料回收站', benefit: '之后每栋倒塌建筑多掉 5 张代金券',
    reply: '值班员按下印章。拆迁回收的加价条款有了你的名字。',
  },
  {
    title: '浴缸里的歌声', item: 'duck', perk: 'softSteps',
    body: '黄鸭子卡在排水口。把它捞起来，整条巷子的水声都停了。静得能听到楼顶有人在走路。',
    action: '让水重新流起来', benefit: '接下来 180 秒内跑步不会引来感染者',
    reply: '水从一层响到七层。脚步声消失在雨里。',
  },
  {
    title: '消音室里的符', item: 'seal_talisman', perk: 'frequency',
    body: '调音台上贴着一道纸符，背后压着一条红线。符纸每颤一下，电台就少播出一个字。',
    action: '接回那条线', benefit: '收听和守频加快 20%，可与调谐器叠加',
    reply: '播音员终于念完了自己的名字。呼叫的间隔变短了。',
  },
] as const;
export type CityPerk = typeof LOST_PROPERTY[number]['perk'];
