import { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  Clock,
  Crosshair,
  Eye,
  Heart,
  Radio,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  BLOODLINE_MAP,
  CONSUMABLE_MAP,
  getDungeon,
  RULE_MAP,
  TRAUMA_MAP,
  WEAPON_MAP,
} from '@/data/index';
import {
  CornerBrackets,
  DAMAGE_TYPE_META,
  ItemEmblem,
  KeyCap,
} from '../components/GamePrimitives';
import { gameWorld, useGameStore } from '../store';
import { MiniRadar } from './MiniRadar';

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

interface CombatCallout {
  id: number;
  text: string;
  tone: 'gold' | 'crimson' | 'cyan' | 'violet';
}

export function DungeonHUD() {
  const snapshot = useGameStore((s) => s.snapshot);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const toggleWatch = useGameStore((s) => s.toggleWatch);
  const closeNoteModal = useGameStore((s) => s.closeNoteModal);

  const [hitFlashSeq, setHitFlashSeq] = useState(0);
  const [callouts, setCallouts] = useState<CombatCallout[]>([]);
  const [roomBanner, setRoomBanner] = useState<{ name: string; seq: number } | null>(null);
  const [ghostHp, setGhostHp] = useState<number>(snapshot.player?.hp ?? 100);

  const lastRoomRef = useRef<string>('');
  const calloutSeqRef = useRef(0);

  // Smooth delayed damage trail for HP bar
  const currentHp = snapshot.player?.hp ?? 100;
  useEffect(() => {
    if (currentHp >= ghostHp) {
      setGhostHp(currentHp);
      return;
    }
    const timer = window.setTimeout(() => {
      setGhostHp(currentHp);
    }, 340);
    return () => window.clearTimeout(timer);
  }, [currentHp, ghostHp]);

  // Room entry cinematic banner
  useEffect(() => {
    if (snapshot.phase !== 'dungeon' || !snapshot.currentRoomName) return;
    if (snapshot.currentRoomName !== lastRoomRef.current) {
      lastRoomRef.current = snapshot.currentRoomName;
      setRoomBanner({ name: snapshot.currentRoomName, seq: Date.now() });
    }
  }, [snapshot.phase, snapshot.currentRoomName]);

  // Subscribe to gameWorld combat events for diegetic feedback
  useEffect(() => {
    const pushCallout = (text: string, tone: CombatCallout['tone']) => {
      calloutSeqRef.current += 1;
      const id = calloutSeqRef.current;
      setCallouts((prev) => [...prev.slice(-2), { id, text, tone }]);
      window.setTimeout(() => {
        setCallouts((prev) => prev.filter((c) => c.id !== id));
      }, 1900);
    };

    const unsubs = [
      gameWorld.events.on('hit', (e) => {
        if (e.target === 'player') {
          setHitFlashSeq((s) => s + 1);
        }
      }),
      gameWorld.events.on('reload', (e) => {
        if (e.state === 'perfect') {
          pushCallout('⚡ 完美换弹 · 瞬间装填', 'gold');
        }
      }),
      gameWorld.events.on('enemy_death', (e) => {
        pushCallout(
          e.isBoss
            ? `★ 击杀首领 · ${e.name} (+${e.rewardPoints} 点)`
            : `击杀 ${e.name} (+${e.rewardPoints} 点)`,
          e.isBoss ? 'gold' : 'cyan'
        );
      }),
      gameWorld.events.on('gene_lock_start', (e) => {
        pushCallout(
          e.tier >= 2
            ? '⚡ 二阶基因锁解放 · 肉体硬化 + 子弹时间'
            : '⚡ 一阶基因锁解放 · 子弹时间',
          'gold'
        );
      }),
      gameWorld.events.on('parry', (e) => {
        pushCallout(
          e.reflected ? '✦ 高频弹反 · 射弹反弹!' : '✦ 精准弹反 · 化解攻势!',
          'gold'
        );
      }),
      gameWorld.events.on('sonar_pulse', () => {
        pushCallout('◎ 智者声呐脉冲 · 隐匿目标显形 5s', 'cyan');
      }),
      gameWorld.events.on('rule_violation', (e) => {
        pushCallout(
          e.mitigatedBySubstitute ? '替死纸人碎裂 · 抵消致命规则杀!' : '⚠ 触犯世界规则 · 遭受反噬!',
          e.mitigatedBySubstitute ? 'violet' : 'crimson'
        );
      }),
    ];

    return () => {
      for (const u of unsubs) u();
    };
  }, []);

  if (snapshot.phase !== 'dungeon' || !snapshot.player || !snapshot.quest || !snapshot.dungeonId) {
    return null;
  }

  const dungeon = getDungeon(snapshot.dungeonId);
  const isOccultDungeon = dungeon.id === 'huaiyin_manor';
  const { player, quest, redCandle, activeBoss, nearbyInteractable, activeNoteModal, toasts } =
    snapshot;

  const bloodline = BLOODLINE_MAP.get(player.bloodlineId);
  const activeWeaponRt = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const activeWeaponDef = WEAPON_MAP.get(activeWeaponRt.weaponId);
  const secondaryWeaponRt = player.weapons[player.activeWeaponSlot === 0 ? 1 : 0];
  const secondaryWeaponDef = secondaryWeaponRt ? WEAPON_MAP.get(secondaryWeaponRt.weaponId) : null;

  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const ghostHpPct = Math.max(hpPct, Math.min(100, (ghostHp / player.maxHp) * 100));
  const lowHp = player.hp / player.maxHp <= 0.32;
  const lowSanity = player.sanity < 30;
  const geneReady = player.geneCharge >= 100 && player.geneActiveSec <= 0;
  const geneActive = player.geneActiveSec > 0;
  const showOccultBars =
    isOccultDungeon || bloodline?.branch === 'occult' || player.sanity < player.maxSanity;

  const objPct =
    quest.mainObjectiveTarget > 0
      ? Math.min(100, (quest.mainObjectiveProgress / quest.mainObjectiveTarget) * 100)
      : 100;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* ================= FULLSCREEN ATMOSPHERIC VIGNETTES & FX ================= */}
      {/* Instant Crimson Damage Hit-Flash */}
      {hitFlashSeq > 0 && (
        <div
          key={hitFlashSeq}
          className="fixed inset-0 animate-hit-flash pointer-events-none shadow-[inset_0_0_160px_rgba(220,38,38,0.88)] border-4 border-rose-500/75"
        />
      )}

      {/* Critical Low HP Heartbeat Vignette */}
      {lowHp && (
        <div className="fixed inset-0 shadow-[inset_0_0_135px_rgba(185,28,28,0.62)] animate-pulse pointer-events-none" />
      )}

      {/* Gene Lock Golden Overdrive Frame */}
      {geneActive && (
        <div className="fixed inset-0 pointer-events-none shadow-[inset_0_0_110px_rgba(250,204,21,0.42)] border-2 border-amber-400/60">
          <div className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-0.5 bg-amber-400 text-slate-950 font-mono-tech text-[10px] font-black tracking-[0.3em] uppercase">
            {player.geneLockTier >= 2
              ? 'GENE LOCK STAGE II // BODY HARDENING + BULLET TIME'
              : 'GENE LOCK STAGE I // BULLET TIME ACTIVE'}
          </div>
        </div>
      )}

      {/* Red Candle Horror Takeover */}
      {redCandle.phase === 'active' && (
        <div className="fixed inset-0 bg-rose-950/30 shadow-[inset_0_0_180px_rgba(127,29,29,0.85)] pointer-events-none" />
      )}

      {/* Low Sanity Distortion Vignette */}
      {lowSanity && (
        <div className="fixed inset-0 shadow-[inset_0_0_125px_rgba(147,51,234,0.48)] pointer-events-none" />
      )}

      {/* ================= TOP ROW ================= */}
      <div className="fixed top-3.5 left-3.5 right-3.5 flex items-start justify-between gap-4">
        {/* TOP-LEFT: DIEGETIC MISSION TRACKER & OBLITERATION CLOCK */}
        <div className="w-76 space-y-2">
          <div className="relative hud-panel clip-chamfer-sm p-3 backdrop-blur-md">
            <CornerBrackets color={quest.timeRemainingSec < 90 ? 'crimson' : 'cyan'} size="xs" />

            {/* Location & Obliteration Clock */}
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800/90">
              <div className="min-w-0">
                <div className="text-[10px] font-mono-tech tracking-widest text-sky-400/90 uppercase truncate">
                  {dungeon.name}
                </div>
                <div className="text-xs font-bold text-slate-100 truncate">
                  {snapshot.currentRoomName}
                </div>
              </div>
              <div
                className={`shrink-0 flex items-center gap-1.5 font-mono-tech text-sm font-black px-2.5 py-1 border ${
                  quest.timeRemainingSec < 90
                    ? 'bg-rose-950/90 border-rose-400 text-rose-200 animate-pulse shadow-[0_0_16px_rgba(244,63,94,0.5)]'
                    : 'bg-slate-950/90 border-amber-500/40 text-amber-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {formatClock(quest.timeRemainingSec)}
              </div>
            </div>

            {/* Main Objective + Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-white truncate">
                  {quest.mainReadyToExtract
                    ? quest.extractionActive
                      ? quest.extractionRemainingSec > 0
                        ? `坚守光柱 · ${Math.ceil(quest.extractionRemainingSec)}s`
                        : '踏入撤离光柱回归！'
                      : '主线达成 · 前往撤离区'
                    : dungeon.mainQuest.title}
                </span>
                {!quest.mainReadyToExtract && (
                  <span className="font-mono-tech text-[11px] font-bold text-sky-300 shrink-0">
                    {quest.mainObjectiveProgress}/{quest.mainObjectiveTarget}
                  </span>
                )}
              </div>
              <div className="h-1.5 w-full bg-slate-900 border border-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    quest.mainReadyToExtract
                      ? 'bg-gradient-to-r from-emerald-500 to-cyan-300'
                      : 'bg-gradient-to-r from-sky-600 to-cyan-300'
                  }`}
                  style={{ width: `${quest.mainReadyToExtract ? 100 : objPct}%` }}
                />
              </div>
            </div>

            {/* Active Rules Micro Chips */}
            <div className="flex flex-wrap gap-1 mt-2.5">
              {snapshot.activeRules.map((rId) => {
                const rule = RULE_MAP.get(rId);
                if (!rule) return null;
                return (
                  <span
                    key={rId}
                    className={`text-[10px] font-mono-tech px-1.5 py-0.5 border font-bold ${
                      rule.severity === 'lethal'
                        ? 'bg-rose-950/85 border-rose-400/65 text-rose-200'
                        : rule.severity === 'danger'
                          ? 'bg-amber-950/75 border-amber-500/45 text-amber-200'
                          : 'bg-slate-900/90 border-slate-700 text-slate-300'
                    }`}
                  >
                    {rule.shortLabel}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Compact Run Score Strip */}
          <div className="inline-flex items-center gap-3 px-3 py-1 bg-slate-950/80 border border-slate-800/90 clip-chamfer-sm text-[11px] font-mono-tech text-slate-300 backdrop-blur-sm">
            <span className="flex items-center gap-1">
              <Crosshair className="w-3 h-3 text-rose-400" /> {quest.kills}
            </span>
            <span className="text-amber-300 font-bold flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> +{quest.pointsEarnedInRun}
            </span>
            {quest.completedSideQuestIds.length > 0 && (
              <span className="text-purple-300 font-bold">
                支线 {quest.completedSideQuestIds.length}✓
              </span>
            )}
          </div>
        </div>

        {/* TOP-CENTER: BOSS BAR, RED CANDLE ALERT, EXTRACTION, ROOM BANNER, TOASTS */}
        <div className="dungeon-center-feed flex-1 max-w-xl flex flex-col items-center gap-2">
          {/* Red Candle Horror Alert */}
          {redCandle.phase !== 'calm' && (
            <div
              className={`relative w-full clip-chamfer-sm px-5 py-3 border-2 text-center backdrop-blur-md shadow-2xl ${
                redCandle.phase === 'active'
                  ? 'bg-rose-950/95 border-rose-400 text-rose-100 bg-hazard-crimson animate-pulse-danger'
                  : 'bg-amber-950/92 border-amber-400 text-amber-100 bg-hazard-stripe'
              }`}
            >
              <div className="flex items-center justify-center gap-2.5 font-display font-black text-sm md:text-base tracking-[0.14em]">
                <AlertOctagon className="w-5 h-5 shrink-0 animate-bounce" />
                {redCandle.phase === 'warning'
                  ? `阴风唢呐将至 · ${redCandle.timer.toFixed(1)}s 后立刻静止!`
                  : `【红烛熄灭 · 严禁移动与开火】 ${redCandle.timer.toFixed(1)}s`}
              </div>
            </div>
          )}

          {/* Extraction Holdout Gauge */}
          {quest.extractionActive && (
            <div className="relative w-full hud-panel clip-chamfer-sm px-5 py-2.5 border-sky-400/80 text-center backdrop-blur-md">
              <CornerBrackets color="cyan" size="xs" />
              <div className="text-[11px] font-mono-tech text-sky-300 uppercase tracking-[0.22em] font-bold">
                {quest.extractionRemainingSec > 0
                  ? 'MAIN GOD EXTRACTION BEAM // 光柱充能中'
                  : 'EXTRACTION READY // 立即踏入回归光柱！'}
              </div>
              {quest.extractionRemainingSec > 0 && (
                <div className="text-2xl font-black font-mono-tech text-white mt-0.5 drop-shadow-[0_0_12px_rgba(56,189,248,0.8)]">
                  {quest.extractionRemainingSec.toFixed(1)}s
                </div>
              )}
            </div>
          )}

          {/* Soulsborne / Action Boss Health Bar */}
          {activeBoss && (
            <div className="relative w-full hud-panel-danger clip-chamfer-sm px-4 py-2.5 backdrop-blur-md">
              <CornerBrackets color="crimson" size="xs" />
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-display font-black text-rose-200 tracking-wider flex items-center gap-2 text-sm">
                  <Skull className="w-4 h-4 text-rose-400" />
                  {activeBoss.name}
                </span>
                <span className="font-mono-tech font-bold text-rose-200">
                  {Math.ceil(activeBoss.hp)} / {activeBoss.maxHp}
                </span>
              </div>
              <div className="h-3 w-full bg-slate-950 border border-rose-900/90 p-0.5 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-700 via-rose-500 to-amber-400 transition-all duration-100 shadow-[0_0_12px_rgba(244,63,94,0.65)]"
                  style={{ width: `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Room Transition Cinematic Banner */}
          {roomBanner && !activeBoss && redCandle.phase === 'calm' && (
            <div
              key={roomBanner.seq}
              className="animate-room-banner pointer-events-none px-6 py-1 bg-gradient-to-r from-transparent via-slate-950/80 to-transparent border-y border-sky-400/35 text-xs font-display font-bold text-sky-100 uppercase"
            >
              {roomBanner.name}
            </div>
          )}

          {/* System Toasts */}
          <div className="flex flex-col items-center gap-1 w-full">
            {toasts.slice(-2).map((t) => (
              <div
                key={t.id}
                className={`clip-chamfer-sm px-3.5 py-1 text-[11px] font-bold tracking-wide border backdrop-blur-md shadow-lg ${
                  t.level === 'success'
                    ? 'bg-emerald-950/90 border-emerald-400/65 text-emerald-100'
                    : t.level === 'danger'
                      ? 'bg-rose-950/92 border-rose-400/75 text-rose-100'
                      : t.level === 'warning'
                        ? 'bg-amber-950/90 border-amber-400/65 text-amber-100'
                        : 'bg-slate-950/88 border-sky-400/50 text-sky-100'
                }`}
              >
                {t.text}
              </div>
            ))}
          </div>
        </div>

        {/* TOP-RIGHT: TACTICAL RADAR & WATCH TRIGGER */}
        <div className="flex flex-col items-end gap-2">
          <MiniRadar />
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={() => toggleWatch()}
              className="clip-chamfer-sm px-2.5 py-1.5 bg-slate-950/90 border border-sky-500/45 hover:border-sky-300 text-[11px] font-bold text-sky-200 flex items-center gap-1.5 cursor-pointer backdrop-blur-md transition"
            >
              <KeyCap size="xs" accent="cyan">
                TAB
              </KeyCap>
              <span>主神腕表</span>
            </button>
            <button
              onClick={toggleMute}
              className="clip-chamfer-sm p-1.5 bg-slate-950/90 border border-slate-700 hover:border-sky-400 text-slate-300 cursor-pointer"
              title="静音 [M]"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* ================= CENTER-BOTTOM COMBAT CALLOUTS, RELOAD & INTERACT ================= */}
      <div className="fixed bottom-36 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        {/* Floating Combat Callouts */}
        {callouts.map((c) => (
          <div
            key={c.id}
            className={`animate-callout font-mono-tech text-xs font-black tracking-wider px-3 py-1 border backdrop-blur-sm ${
              c.tone === 'gold'
                ? 'bg-amber-950/85 border-amber-400/80 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                : c.tone === 'crimson'
                  ? 'bg-rose-950/90 border-rose-400/80 text-rose-100'
                  : c.tone === 'violet'
                    ? 'bg-purple-950/90 border-purple-400/80 text-purple-100'
                    : 'bg-slate-950/85 border-sky-400/60 text-sky-200'
            }`}
          >
            {c.text}
          </div>
        ))}

        {/* Active Reload Sweet-Spot Bar */}
        {player.reloadProgress > 0 && (
          <div className="w-60 hud-panel clip-chamfer-sm px-3 py-2 backdrop-blur-md">
            <div className="flex justify-between items-center text-[10px] font-mono-tech mb-1">
              <span className="text-slate-300 uppercase tracking-wider">RELOADING</span>
              <span
                className={
                  player.inPerfectReloadWindow
                    ? 'text-amber-300 font-black animate-pulse'
                    : 'text-slate-400'
                }
              >
                {player.inPerfectReloadWindow ? '按 [R] 完美换弹!' : '[R] 精准区间'}
              </span>
            </div>
            <div className="relative h-2.5 bg-slate-950 border border-slate-700 overflow-hidden">
              {/* Sweet spot 48%-72% */}
              <div
                className={`absolute top-0 bottom-0 ${
                  player.inPerfectReloadWindow ? 'bg-amber-400/85' : 'bg-amber-400/40'
                }`}
                style={{ left: '48%', width: '24%' }}
              />
              <div
                className="absolute top-0 bottom-0 w-1.5 bg-white shadow-[0_0_10px_#fff]"
                style={{ left: `${Math.min(98, player.reloadProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Healing Channel Bar */}
        {player.useItemProgress > 0 && (
          <div className="w-52 hud-panel clip-chamfer-sm px-3 py-2 border-emerald-400/60 backdrop-blur-md">
            <div className="text-[10px] font-mono-tech font-bold text-emerald-300 mb-1 text-center tracking-widest uppercase">
              使用止血喷雾...
            </div>
            <div className="h-2 bg-slate-950 border border-emerald-900 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-600 to-emerald-300"
                style={{ width: `${player.useItemProgress * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Diegetic Interact Prompt */}
        {nearbyInteractable && !activeNoteModal && (
          <div
            className={`clip-chamfer-sm px-4 py-2 border backdrop-blur-md shadow-2xl flex items-center gap-2.5 text-xs font-bold tracking-wide ${
              nearbyInteractable.locked
                ? 'bg-slate-950/92 border-amber-500/65 text-amber-200'
                : 'bg-sky-950/92 border-sky-400 text-white shadow-[0_0_24px_rgba(56,189,248,0.4)]'
            }`}
          >
            {!nearbyInteractable.locked && (
              <KeyCap size="sm" accent="cyan">
                F
              </KeyCap>
            )}
            <span>{nearbyInteractable.hint.replace(/^\[F\]\s*/i, '')}</span>
          </div>
        )}
      </div>

      {/* ================= BOTTOM-LEFT: VITALS + GENE LOCK MODULE ================= */}
      <div
        className={`fixed bottom-3.5 left-3.5 w-84 hud-panel clip-chamfer-md p-3.5 backdrop-blur-md space-y-2.5 ${
          lowSanity ? 'animate-sanity-jitter' : ''
        }`}
      >
        <CornerBrackets color={geneActive ? 'gold' : lowHp ? 'crimson' : 'cyan'} size="xs" />

        {/* HP + Delayed Damage Trail + Shield */}
        <div>
          <div className="flex items-end justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <Heart
                className={`w-4 h-4 ${lowHp ? 'text-rose-500 animate-ping' : 'text-rose-400'}`}
              />
              <span className="text-[11px] font-mono-tech uppercase tracking-widest text-slate-300 font-bold">
                VITALS
              </span>
              {player.isSneaking && (
                <span className="text-[10px] font-mono-tech font-bold px-1.5 py-0.5 bg-sky-500/20 border border-sky-400/50 text-sky-200">
                  潜行 STEALTH
                </span>
              )}
              {player.isAiming && (
                <span className="text-[10px] font-mono-tech font-bold px-1.5 py-0.5 bg-amber-500/20 border border-amber-400/50 text-amber-200">
                  精准 ADS
                </span>
              )}
              {player.isBlocking && (
                <span className="text-[10px] font-mono-tech font-bold px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-400/50 text-cyan-200">
                  格挡 GUARD
                </span>
              )}
            </div>
            <div className="font-mono-tech leading-none flex items-baseline gap-1">
              <span
                className={`text-xl font-black ${
                  lowHp ? 'text-rose-400' : 'text-white'
                }`}
              >
                {player.hp}
              </span>
              <span className="text-xs text-slate-400">/ {player.maxHp}</span>
              {player.shield > 0 && (
                <span className="ml-1.5 text-xs font-bold text-sky-300 bg-sky-950/80 border border-sky-400/50 px-1.5 py-0.5">
                  +{player.shield} 盾
                </span>
              )}
            </div>
          </div>

          {/* Segmented-feel HP bar with ghost damage trail */}
          <div className="relative h-3 w-full bg-slate-950 border border-slate-700/90 p-[1px] overflow-hidden">
            {/* Ghost damage trail */}
            <div
              className="absolute inset-y-[1px] left-[1px] bg-amber-300/80 transition-all duration-300"
              style={{ width: `calc(${ghostHpPct}% - 2px)` }}
            />
            {/* Actual HP */}
            <div
              className={`relative h-full transition-all duration-75 ${
                lowHp
                  ? 'bg-gradient-to-r from-rose-700 to-rose-400'
                  : 'bg-gradient-to-r from-rose-600 via-emerald-500 to-emerald-300'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>

          {player.shield > 0 && (
            <div className="h-1.5 w-full bg-slate-950 border border-sky-900 overflow-hidden mt-1">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-cyan-200 shadow-[0_0_8px_#38bdf8]"
                style={{ width: `${Math.min(100, player.shield)}%` }}
              />
            </div>
          )}
        </div>

        {/* Stamina + Secondary Resource (Toxin / Sanity & Spirit / Bloodline) */}
        <div className="grid grid-cols-2 gap-2.5 text-[10px] font-mono-tech">
          <div>
            <div className="flex justify-between text-slate-400 mb-0.5">
              <span>体力 [SPACE]</span>
              <span className="text-sky-200 font-bold">{player.stamina}</span>
            </div>
            <div className="h-1.5 bg-slate-950 border border-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-600 to-cyan-300 transition-all duration-75"
                style={{ width: `${(player.stamina / player.maxStamina) * 100}%` }}
              />
            </div>
          </div>

          {player.viralToxin > 0 ? (
            <div>
              <div className="flex justify-between text-emerald-300 mb-0.5 font-bold">
                <span>尸毒感染</span>
                <span>{player.viralToxin}%</span>
              </div>
              <div className="h-1.5 bg-slate-950 border border-emerald-900 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-600 to-lime-300"
                  style={{ width: `${player.viralToxin}%` }}
                />
              </div>
            </div>
          ) : showOccultBars ? (
            <div>
              <div className="flex justify-between text-purple-300 mb-0.5 font-bold">
                <span>理智 / 灵力</span>
                <span>
                  {player.sanity} / {player.spirit}
                </span>
              </div>
              <div className="h-1.5 bg-slate-950 border border-purple-900/70 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-600 to-fuchsia-300"
                  style={{ width: `${(player.sanity / player.maxSanity) * 100}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-1.5 text-slate-300">
              {bloodline && <ItemEmblem id={bloodline.id} className="w-3.5 h-3.5 text-sky-400" />}
              <span className="truncate font-bold">{bloodline?.name}</span>
            </div>
          )}
        </div>

        {/* GENE LOCK OVERDRIVE GAUGE */}
        <div
          className={`clip-chamfer-sm px-2.5 py-2 border transition ${
            geneActive
              ? 'hud-panel-gold border-amber-300'
              : geneReady
                ? 'hud-panel-gold border-amber-400 animate-gene-ready'
                : player.geneBacklashSec > 0
                  ? 'bg-rose-950/60 border-rose-500/50 bg-hazard-crimson'
                  : 'bg-slate-950/80 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="font-bold flex items-center gap-1.5 text-amber-200">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              {geneActive ? (
                <span>
                  {player.geneLockTier >= 2 ? '二阶' : '一阶'}基因锁爆发 ({player.geneActiveSec}s)
                </span>
              ) : player.geneBacklashSec > 0 ? (
                <span className="text-rose-200">基因锁反噬 ({player.geneBacklashSec}s)</span>
              ) : geneReady ? (
                <span className="flex items-center gap-1.5 text-amber-200">
                  <KeyCap size="xs" accent="gold">
                    G
                  </KeyCap>
                  <span>{player.geneLockTier >= 2 ? '二阶' : ''}基因锁就绪！立即解放</span>
                </span>
              ) : (
                <span className="text-slate-300">
                  {player.geneLockTier >= 2 ? '二阶' : '一阶'}基因锁潜能 [G]
                </span>
              )}
            </span>
            <span className="font-mono-tech font-black text-amber-300">
              {geneActive ? 'MAX' : `${player.geneCharge}%`}
            </span>
          </div>
          <div className="h-2 bg-slate-950 border border-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                geneActive
                  ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-rose-400'
                  : player.geneBacklashSec > 0
                    ? 'bg-rose-600'
                    : 'bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-200'
              }`}
              style={{
                width: `${
                  geneActive
                    ? (player.geneActiveSec / (player.geneLockTier >= 2 ? 8 : 6)) * 100
                    : player.geneBacklashSec > 0
                      ? (player.geneBacklashSec / 8) * 100
                      : player.geneCharge
                }%`,
              }}
            />
          </div>
        </div>

        {/* Active Traumas */}
        {player.traumas.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {player.traumas.map((tId) => (
              <span
                key={tId}
                className="text-[10px] font-mono-tech px-1.5 py-0.5 bg-rose-950/90 border border-rose-500/50 text-rose-200"
              >
                创伤·{TRAUMA_MAP.get(tId)?.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* ================= BOTTOM-RIGHT: ARSENAL, AMMO PIPS & 4-SLOT HOTBAR ================= */}
      <div className="fixed bottom-3.5 right-3.5 flex flex-col items-end gap-2">
        {/* Advisor Active Skill (E - Sonar Pulse) */}
        {player.advisorHired && (
          <div
            className={`clip-chamfer-sm px-3 py-1.5 border backdrop-blur-md flex items-center gap-2 text-xs ${
              player.sonarActiveSec > 0
                ? 'bg-cyan-950/90 border-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.45)]'
                : player.sonarCooldown > 0
                  ? 'bg-slate-950/85 border-slate-700 text-slate-400'
                  : 'bg-cyan-950/75 border-cyan-400/60 text-cyan-100'
            }`}
          >
            <KeyCap size="xs" accent="cyan">
              E
            </KeyCap>
            <Radio className="w-3.5 h-3.5 text-cyan-300" />
            <span className="font-bold">智者声呐</span>
            <span className="font-mono-tech font-bold text-cyan-300">
              {player.sonarActiveSec > 0
                ? `${player.sonarActiveSec}s`
                : player.sonarCooldown > 0
                  ? `${player.sonarCooldown}s`
                  : 'READY'}
            </span>
          </div>
        )}

        {/* Active Bloodline Skill (Maoshan Eye of Heaven) */}
        {bloodline?.activeSkillId && (
          <div
            className={`clip-chamfer-sm px-3 py-1.5 border backdrop-blur-md flex items-center gap-2 text-xs ${
              player.eyeOfHeavenSec > 0
                ? 'bg-emerald-950/90 border-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.45)]'
                : player.activeSkillCooldown > 0
                  ? 'bg-slate-950/85 border-slate-700 text-slate-400'
                  : 'bg-emerald-950/75 border-emerald-400/60 text-emerald-100'
            }`}
          >
            <KeyCap size="xs" accent="emerald">
              Q
            </KeyCap>
            <Eye className="w-3.5 h-3.5 text-emerald-300" />
            <span className="font-bold">{bloodline.activeSkillName}</span>
            <span className="font-mono-tech font-bold text-emerald-300">
              {player.eyeOfHeavenSec > 0
                ? `${player.eyeOfHeavenSec}s`
                : player.activeSkillCooldown > 0
                  ? `${player.activeSkillCooldown}s`
                  : 'READY'}
            </span>
          </div>
        )}

        {/* Active Weapon Tactical Module */}
        <div className="relative w-76 hud-panel clip-chamfer-md p-3.5 backdrop-blur-md">
          <CornerBrackets color="cyan" size="xs" />

          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 bg-slate-900/90 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
                {activeWeaponDef && <ItemEmblem id={activeWeaponDef.id} className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-white truncate leading-tight">
                  {activeWeaponDef?.name}
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  {activeWeaponDef && (
                    <span
                      className={`text-[9px] font-mono-tech font-bold px-1.5 py-0.5 border ${
                        DAMAGE_TYPE_META[activeWeaponDef.damageType].cls
                      }`}
                    >
                      {DAMAGE_TYPE_META[activeWeaponDef.damageType].label}
                    </span>
                  )}
                  <span className="text-[10px] font-mono-tech text-slate-400">
                    噪音 {activeWeaponDef?.noiseRadius}m
                  </span>
                </div>
              </div>
            </div>

            {/* Giant Crisp Ammo Readout */}
            <div className="text-right shrink-0">
              {activeWeaponDef && activeWeaponDef.magazineSize > 0 ? (
                <div className="font-mono-tech leading-none">
                  <span
                    className={`text-3xl font-black tracking-tight ${
                      activeWeaponRt.ammoInMag === 0
                        ? 'text-rose-400 animate-pulse'
                        : activeWeaponRt.ammoInMag <= Math.ceil(activeWeaponDef.magazineSize * 0.25)
                          ? 'text-amber-300'
                          : 'text-white'
                    }`}
                  >
                    {String(activeWeaponRt.ammoInMag).padStart(2, '0')}
                  </span>
                  <span className="text-xs text-slate-400 ml-1">/ {activeWeaponRt.reserveAmmo}</span>
                </div>
              ) : (
                <span className="text-xs font-mono-tech font-bold px-2 py-1 bg-slate-900 border border-sky-500/35 text-sky-300">
                  {activeWeaponDef?.spiritCost ? `耗 ${activeWeaponDef.spiritCost} 灵` : 'MELEE'}
                </span>
              )}
            </div>
          </div>

          {/* Visual Bullet Pip Strip for firearms */}
          {activeWeaponDef &&
            activeWeaponDef.magazineSize > 0 &&
            activeWeaponDef.magazineSize <= 16 && (
              <div className="flex items-center gap-1 mt-2.5">
                {Array.from({ length: activeWeaponDef.magazineSize }).map((_, i) => {
                  const filled = i < activeWeaponRt.ammoInMag;
                  return (
                    <span
                      key={i}
                      className={`h-2 flex-1 transition-all duration-75 ${
                        filled
                          ? activeWeaponDef.damageType === 'occult'
                            ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.65)]'
                            : 'bg-sky-300 shadow-[0_0_6px_rgba(125,211,252,0.55)]'
                          : 'bg-slate-800/90'
                      }`}
                    />
                  );
                })}
              </div>
            )}

          {/* Secondary Weapon Quick-Swap & RMB Tactical Hint Strip */}
          <div className="mt-2.5 pt-2 border-t border-slate-800/90 flex items-center justify-between text-[11px] text-slate-400">
            {secondaryWeaponDef ? (
              <div className="flex items-center gap-1.5 truncate">
                <KeyCap size="xs">X</KeyCap>
                <span className="truncate text-slate-300">{secondaryWeaponDef.name}</span>
              </div>
            ) : (
              <span className="text-[10px] font-mono-tech text-slate-500">无副手武器</span>
            )}
            <span className="text-[10px] font-mono-tech text-sky-300/80 shrink-0">
              右键:{activeWeaponDef?.slotType === 'melee' ? '格挡弹反' : '精准瞄准'}
            </span>
          </div>
        </div>

        {/* 4-Slot Square Tactical Hotbar */}
        <div className="grid grid-cols-4 gap-1.5 w-76">
          {player.consumables.map((slot, idx) => {
            const def = slot ? CONSUMABLE_MAP.get(slot.id) : null;
            const isPassive = def?.effectType === 'substitute_death';
            return (
              <div
                key={idx}
                className={`relative clip-chamfer-sm px-2 py-2 border backdrop-blur-md flex flex-col items-center justify-between min-h-[64px] ${
                  def
                    ? isPassive
                      ? 'bg-purple-950/80 border-purple-400/75 shadow-[0_0_16px_rgba(168,85,247,0.3)]'
                      : 'hud-panel border-sky-500/35'
                    : 'bg-slate-950/55 border-slate-800/70 opacity-50'
                }`}
              >
                <div className="w-full flex items-center justify-between text-[10px] font-mono-tech">
                  <span className="px-1 bg-slate-800/95 text-slate-200 font-bold leading-tight">
                    {idx + 1}
                  </span>
                  {slot && (
                    <span className="text-amber-300 font-black">
                      {isPassive ? '被动' : `×${slot.count}`}
                    </span>
                  )}
                </div>
                {def ? (
                  <>
                    <ItemEmblem
                      id={def.id}
                      className={`w-4 h-4 my-1 ${
                        isPassive ? 'text-purple-300' : 'text-sky-300'
                      }`}
                    />
                    <div className="text-[10px] font-bold text-slate-100 truncate w-full text-center">
                      {def.name.slice(0, 4)}
                    </div>
                  </>
                ) : (
                  <span className="text-[10px] font-mono-tech text-slate-600 my-auto">—</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ================= DIEGETIC LORE NOTE MODAL ================= */}
      {activeNoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/82 backdrop-blur-md pointer-events-auto">
          <div
            className={`relative w-full max-w-lg clip-chamfer-md p-6 backdrop-blur-xl shadow-2xl ${
              isOccultDungeon
                ? 'bg-[#150c0c]/95 border border-amber-500/55 shadow-[0_0_50px_rgba(180,83,9,0.28)]'
                : 'hud-panel bg-tac-grid border-amber-400/60'
            }`}
          >
            <CornerBrackets color={isOccultDungeon ? 'crimson' : 'gold'} size="md" />

            <div className="flex items-start justify-between gap-3 border-b border-amber-500/25 pb-3 mb-4">
              <div>
                <div className="text-[10px] font-mono-tech tracking-[0.25em] text-amber-400 uppercase flex items-center gap-1.5">
                  {isOccultDungeon ? (
                    <ScrollText className="w-3.5 h-3.5" />
                  ) : (
                    <Radio className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isOccultDungeon ? '残卷密信' : 'CLASSIFIED LOG'} · {activeNoteModal.roomName}
                  </span>
                </div>
                <h3 className="font-display text-xl font-black text-white mt-1 tracking-wide">
                  {activeNoteModal.title}
                </h3>
              </div>
              <Shield className="w-5 h-5 text-amber-400/75 shrink-0" />
            </div>

            <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-line bg-slate-950/85 border border-slate-800 p-4 font-sans">
              {activeNoteModal.body}
            </p>

            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="text-[11px] font-mono-tech text-slate-400">
                已自动同步至主神腕表情报库
              </span>
              <button
                onClick={closeNoteModal}
                className="clip-chamfer-sm px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black tracking-wider flex items-center gap-2 cursor-pointer"
              >
                <span>收起</span>
                <KeyCap size="xs">ESC</KeyCap>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
