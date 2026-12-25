import { useEffect, useMemo, useRef, useState } from 'react';
import { storage } from '../lib/storage';
import {
  collectCoupleWorldItem,
  completeCoupleWorldQuest,
  loadCoupleWorld,
  subscribeCoupleWorld,
  syncCoupleWorldPosition
} from '../lib/cloud';
import type { PlayerProfile, WorldProgress } from '../types';
import { completeWorldQuestAtBeacon, stepWorld } from '../lib/worldLogic';
import { returnToWorldCheckpoint, setWorldCheckpoint } from '../lib/worldCheckpoint';
import {
  createInitialWorldProgress,
  isWorldItemId,
  isWorldZoneUnlocked,
  WORLD_HEIGHT,
  WORLD_ZONES,
  WORLD_ZONE_BY_ID,
  WORLD_ZONE_IDS
} from '../lib/worldContent';
import type { WorldZoneId } from '../lib/worldContent';
import { mergeWorldItems } from '../lib/worldSync';
import type { SharedWorldPosition } from '../lib/worldSync';

type PairStatus = { coupleId: string; status: 'pending' | 'active' | 'closed'; memberCount: number } | null;
type Props = {
  activeProfile: PlayerProfile | null;
  pairStatus: PairStatus;
  cloudUserId: string | null;
  loading: boolean;
};

function makeDefaultSaves(): Record<WorldZoneId, WorldProgress> {
  return Object.fromEntries(WORLD_ZONE_IDS.map((id) => [id, createInitialWorldProgress(id)])) as Record<WorldZoneId, WorldProgress>;
}

export default function PixelWorld({ activeProfile, pairStatus, cloudUserId, loading }: Props) {
  const [worldProgressByZone, setWorldProgressByZone] = useState<Record<WorldZoneId, WorldProgress>>(makeDefaultSaves);
  const [activeZoneId, setActiveZoneId] = useState<WorldZoneId>('signal-garden');
  const [sharedItems, setSharedItems] = useState<string[]>([]);
  const [sharedQuestComplete, setSharedQuestComplete] = useState(false);
  const [sharedCompletedZones, setSharedCompletedZones] = useState<WorldZoneId[]>([]);
  const [partnerPosition, setPartnerPosition] = useState<SharedWorldPosition | null>(null);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'offline'>('local');
  const [worldMessage, setWorldMessage] = useState('Find the three fragments and return to the central beacon.');
  const [dialogueOpen, setDialogueOpen] = useState(false);
  const positionTimerRef = useRef<number | null>(null);

  const zone = WORLD_ZONE_BY_ID[activeZoneId];
  const worldProgress = worldProgressByZone[activeZoneId] ?? createInitialWorldProgress(activeZoneId);
  const worldItems = useMemo(
    () => mergeWorldItems(worldProgress.collected, sharedItems),
    [worldProgress.collected, sharedItems]
  );
  const pairActive = pairStatus?.status === 'active' && Boolean(cloudUserId);
  const questComplete = worldProgress.questComplete || sharedQuestComplete;
  const canEnterZone = (zoneId: WorldZoneId) => isWorldZoneUnlocked(zoneId, worldProgressByZone, sharedCompletedZones);
  const collectedItemCount = zone.items.filter((item) => worldItems.includes(item.id)).length;
  const remainingItems = zone.items.length - collectedItemCount;
  const completedCount = WORLD_ZONES.filter((item) => worldProgressByZone[item.id]?.questComplete || sharedCompletedZones.includes(item.id)).length;

  function saveProgress(next: WorldProgress, zoneId: WorldZoneId = activeZoneId) {
    const normalized = { ...next, zoneId };
    setWorldProgressByZone((current) => ({ ...current, [zoneId]: normalized }));
    if (activeProfile) {
      void storage.saveWorldProgress(activeProfile.id, normalized, zoneId).catch(() => {
        setWorldMessage('Progress changed, but the local save failed. Keep an encrypted backup before leaving.');
      });
    }
  }

  useEffect(() => {
    let active = true;
    setActiveZoneId('signal-garden');
    setWorldProgressByZone(makeDefaultSaves());
    setWorldMessage('Find the three fragments and return to the central beacon.');
    if (!activeProfile) return () => { active = false; };
    void Promise.all(WORLD_ZONE_IDS.map((zoneId) => storage.getWorldProgress(activeProfile.id, zoneId)))
      .then((saved) => {
        if (!active) return;
        const next = makeDefaultSaves();
        WORLD_ZONE_IDS.forEach((zoneId, index) => {
          if (saved[index]) next[zoneId] = { ...saved[index]!, zoneId };
        });
        setWorldProgressByZone(next);
      })
      .catch(() => {
        if (active) setWorldMessage('World saves could not be loaded from local storage.');
      });
    return () => { active = false; };
  }, [activeProfile?.id]);

  useEffect(() => {
    const coupleId = pairActive ? pairStatus!.coupleId : null;
    if (!coupleId || !cloudUserId) {
      setSharedCompletedZones([]);
      setSharedItems([]);
      setSharedQuestComplete(false);
      setPartnerPosition(null);
      setSyncStatus('local');
      return;
    }
    let active = true;
    setSyncStatus('syncing');
    void Promise.all(WORLD_ZONES.map((item) => loadCoupleWorld(coupleId, cloudUserId, item.id)))
      .then((states) => {
        if (!active) return;
        const completed = WORLD_ZONES.filter((_, index) => states[index].questComplete).map((item) => item.id);
        setSharedCompletedZones(completed);
      })
      .catch(() => {
        if (active) setSyncStatus('offline');
      });
    return () => { active = false; };
  }, [pairStatus?.coupleId, pairStatus?.status, cloudUserId]);

  useEffect(() => {
    const coupleId = pairActive ? pairStatus!.coupleId : null;
    if (!coupleId || !cloudUserId) {
      setSharedItems([]);
      setSharedQuestComplete(false);
      setPartnerPosition(null);
      setSyncStatus('local');
      return;
    }
    let active = true;
    setSyncStatus('syncing');
    setPartnerPosition(null);
    const unsubscribe = subscribeCoupleWorld(
      coupleId,
      cloudUserId,
      activeZoneId,
      (items) => setSharedItems(mergeWorldItems(items)),
      (complete) => {
        setSharedQuestComplete(complete);
        if (complete) setSharedCompletedZones((current) => current.includes(activeZoneId) ? current : [...current, activeZoneId]);
      },
      (position) => setPartnerPosition(position)
    );
    void loadCoupleWorld(coupleId, cloudUserId, activeZoneId)
      .then(({ collected, questComplete: complete, partner }) => {
        if (!active) return;
        setSharedItems(mergeWorldItems(collected));
        setSharedQuestComplete(complete);
        setPartnerPosition(partner);
        if (complete) setSharedCompletedZones((current) => current.includes(activeZoneId) ? current : [...current, activeZoneId]);
        setSyncStatus('synced');
      })
      .catch(() => { if (active) setSyncStatus('offline'); });
    return () => { active = false; unsubscribe(); };
  }, [pairStatus?.coupleId, pairStatus?.status, cloudUserId, activeZoneId]);

  useEffect(() => {
    const coupleId = pairActive ? pairStatus!.coupleId : null;
    if (!coupleId || !cloudUserId || worldProgress.collected.length === 0) return;
    let active = true;
    const validItems = worldProgress.collected.filter(isWorldItemId);
    if (validItems.length === 0) return;
    void Promise.all(validItems.map((itemId) =>
      collectCoupleWorldItem(coupleId, activeZoneId, itemId)
    )).then((results) => {
      if (active) setSharedItems((current) => mergeWorldItems(current, ...results, worldProgress.collected));
    }).catch(() => { if (active) setSyncStatus('offline'); });
    return () => { active = false; };
  }, [pairStatus?.coupleId, pairStatus?.status, cloudUserId, activeZoneId, worldProgress.collected.join(',')]);

  const completedSaveSignature = WORLD_ZONES
    .filter((item) => worldProgressByZone[item.id]?.questComplete)
    .map((item) => item.id)
    .join(',');
  useEffect(() => {
    const coupleId = pairActive ? pairStatus!.coupleId : null;
    if (!coupleId || !cloudUserId || !completedSaveSignature) return;
    let active = true;
    void (async () => {
      for (const item of WORLD_ZONES) {
        if (!worldProgressByZone[item.id]?.questComplete) continue;
        for (const collectible of item.items) {
          await collectCoupleWorldItem(coupleId, item.id, collectible.id);
        }
        await completeCoupleWorldQuest(coupleId, item.id);
        if (active) setSharedCompletedZones((current) => current.includes(item.id) ? current : [...current, item.id]);
      }
    })().catch(() => { if (active) setSyncStatus('offline'); });
    return () => { active = false; };
  }, [pairStatus?.coupleId, pairStatus?.status, cloudUserId, completedSaveSignature]);

  useEffect(() => {
    const coupleId = pairActive ? pairStatus!.coupleId : null;
    if (!coupleId || !cloudUserId || !activeProfile || loading) return;
    if (positionTimerRef.current !== null) window.clearTimeout(positionTimerRef.current);
    positionTimerRef.current = window.setTimeout(() => {
      positionTimerRef.current = null;
      void syncCoupleWorldPosition(coupleId, cloudUserId, activeProfile.id, activeZoneId, worldProgress.x, worldProgress.y)
        .then(() => setSyncStatus((current) => current === 'offline' ? current : 'synced'))
        .catch(() => setSyncStatus('offline'));
    }, 280);
    return () => {
      if (positionTimerRef.current !== null) {
        window.clearTimeout(positionTimerRef.current);
        positionTimerRef.current = null;
      }
    };
  }, [pairStatus?.coupleId, pairStatus?.status, cloudUserId, activeProfile?.id, loading, activeZoneId, worldProgress.x, worldProgress.y]);

  function movePlayer(dx: number, dy: number) {
    if (!activeProfile) return;
    const result = stepWorld({ ...worldProgress, collected: worldItems }, dx, dy, {
      width: 12,
      height: WORLD_HEIGHT,
      blocked: new Set(zone.blocked),
      items: [...zone.items]
    });
    if (result.progress.x === worldProgress.x && result.progress.y === worldProgress.y) return;
    const nextCollected = result.collectedItem
      ? mergeWorldItems(worldProgress.collected, [result.collectedItem.id])
      : mergeWorldItems(worldProgress.collected);
    const next = {
      ...worldProgress,
      collected: nextCollected,
      x: result.progress.x,
      y: result.progress.y
    };
    saveProgress(next);
    if (result.collectedItem) {
      setWorldMessage('ITEM RECOVERED // ' + result.collectedItem.label + '.');
      setDialogueOpen(false);
      if (zone.items.every((item) => nextCollected.includes(item.id))) {
        setWorldMessage('ALL ITEMS RECOVERED // Return to the central beacon at ' + zone.beacon.x + ',' + zone.beacon.y + ' and interact.');
      }
    }
  }

  function changeZone(zoneId: WorldZoneId) {
    if (!canEnterZone(zoneId)) {
      const definition = WORLD_ZONE_BY_ID[zoneId];
      setWorldMessage('ZONE LOCKED // Complete the previous zone quest to unlock ' + definition.title + '.');
      return;
    }
    setActiveZoneId(zoneId);
    setDialogueOpen(false);
    setWorldMessage('ZONE TRANSFER // Entering ' + WORLD_ZONE_BY_ID[zoneId].title + '.');
  }

  function saveCheckpoint() {
    if (!activeProfile) return;
    const next = setWorldCheckpoint(worldProgress);
    saveProgress(next);
    setWorldMessage('CHECKPOINT SAVED // ' + next.x + ',' + next.y + '.');
  }

  function restoreCheckpoint() {
    const next = returnToWorldCheckpoint(worldProgress, zone.spawn);
    saveProgress(next);
    setWorldMessage('CHECKPOINT RESTORED // ' + next.x + ',' + next.y + '.');
  }

  async function interact() {
    if (!activeProfile) return;
    const nearNpc = Math.abs(worldProgress.x - zone.npc.x) + Math.abs(worldProgress.y - zone.npc.y) <= 1;
    if (nearNpc) {
      setDialogueOpen(true);
      setWorldMessage(zone.npc.introduction);
      return;
    }
    const atBeacon = worldProgress.x === zone.beacon.x && worldProgress.y === zone.beacon.y;
    if (!atBeacon) {
      setDialogueOpen(false);
      setWorldMessage('NO INTERACTION TARGET // Move beside ' + zone.npc.name + ' or stand on the beacon.');
      return;
    }
    setDialogueOpen(false);
    if (questComplete) {
      setWorldMessage('BEACON RESTORED // ' + zone.quest.title + ' is complete. The next zone is now available.');
      return;
    }
    const missingItems = zone.items.filter((item) => !worldItems.includes(item.id));
    if (missingItems.length > 0) {
      setWorldMessage('QUEST STATUS // ' + missingItems.length + ' item(s) still missing. Explore the zone and return here.');
      return;
    }
    const completed = completeWorldQuestAtBeacon(
      { ...worldProgress, collected: worldItems },
      worldItems,
      zone.items.map((item) => item.id),
      zone.beacon
    );
    if (!completed.questComplete) {
      setWorldMessage('QUEST VALIDATION FAILED // Required items are incomplete. Recheck the mission list.');
      return;
    }
    const next = {
      ...completed,
      zoneId: activeZoneId,
      questComplete: true,
      inventory: [...new Set([...(worldProgress.inventory ?? []), zone.quest.reward.id])]
    };
    saveProgress(next);
    setWorldMessage('QUEST COMPLETE // ' + zone.quest.title + '. Reward acquired: ' + zone.quest.reward.label + '.');
    if (pairActive) {
      try {
        for (const item of zone.items) await collectCoupleWorldItem(pairStatus!.coupleId, activeZoneId, item.id);
        await completeCoupleWorldQuest(pairStatus!.coupleId, activeZoneId);
        setSharedQuestComplete(true);
        setSharedCompletedZones((current) => current.includes(activeZoneId) ? current : [...current, activeZoneId]);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('offline');
        setWorldMessage('LOCAL QUEST COMPLETE // Cloud sync failed. The local reward is saved; retry after reconnecting.');
      }
    }
  }

  function chooseDialogue(choiceId: string) {
    const choice = zone.npc.choices.find((item) => item.id === choiceId);
    if (!choice || !activeProfile) return;
    const next = {
      ...worldProgress,
      dialogueChoices: { ...(worldProgress.dialogueChoices ?? {}), [zone.npc.id]: choiceId }
    };
    saveProgress(next);
    setDialogueOpen(false);
    setWorldMessage(zone.npc.name + ' // ' + choice.response);
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT','TEXTAREA','SELECT','BUTTON'].includes(target.tagName)) return;
      const directions: Record<string, [number, number]> = {
        ArrowUp: [0,-1], w: [0,-1], ArrowDown: [0,1], s: [0,1],
        ArrowLeft: [-1,0], a: [-1,0], ArrowRight: [1,0], d: [1,0]
      };
      const direction = directions[event.key];
      if (direction) { event.preventDefault(); movePlayer(direction[0], direction[1]); }
      if (event.key.toLowerCase() === 'e') { event.preventDefault(); void interact(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProfile?.id, activeZoneId, worldProgress.x, worldProgress.y, worldProgress.questComplete, worldItems.join(','), sharedQuestComplete]);

  const presenceLabel = partnerPosition && partnerPosition.zoneId === activeZoneId
    ? 'PARTNER IN THIS ZONE'
    : pairActive ? 'WAITING FOR PARTNER IN THIS ZONE' : 'LOCAL SAVE';
  const inventoryLabels = [
    ...zone.items.filter((item) => worldItems.includes(item.id)).map((item) => ({ id: item.id, label: item.label, glyph: item.glyph })),
    ...WORLD_ZONES.flatMap((item) => (
      worldProgressByZone[item.id]?.inventory?.includes(item.quest.reward.id)
      || worldProgressByZone[item.id]?.questComplete
      || sharedCompletedZones.includes(item.id)
    ) ? [{ id: item.quest.reward.id, label: item.quest.reward.label, glyph: item.quest.reward.glyph }] : [])
  ];
  const progressPercent = Math.round((collectedItemCount / zone.items.length) * 100);

  return (
    <section className="pixel-world-page">
      <div className="gallery-toolbar">
        <div>
          <div className="eyebrow">{pairActive ? 'CO-OP WORLD / REALTIME SYNC' : 'MEMORY WORLD / LOCAL MODE'} · {zone.subtitle}</div>
          <h2>{zone.title}.</h2>
          <p>{zone.description}</p>
          <small className="world-campaign-progress">CAMPAIGN PROGRESS · {completedCount} / {WORLD_ZONES.length} QUESTS RESTORED</small>
        </div>
        <div className="world-counter">
          <strong>{worldItems.length} / {zone.items.length}</strong>
          <span>ZONE ITEMS RECOVERED</span>
          <small>{pairActive ? syncStatus.toUpperCase() : 'LOCAL SAVE'}</small>
        </div>
      </div>

      <nav className="world-zone-selector" aria-label="World zones">
        {WORLD_ZONES.map((item) => {
          const unlocked = canEnterZone(item.id);
          const complete = Boolean(worldProgressByZone[item.id]?.questComplete || sharedCompletedZones.includes(item.id));
          return (
            <button
              type="button"
              key={item.id}
              className={(activeZoneId === item.id ? 'selected ' : '') + (complete ? 'complete' : '')}
              disabled={!unlocked}
              aria-label={'Zone ' + String(item.order).padStart(2, '0') + ' ' + item.title}
              onClick={() => changeZone(item.id)}
            >
              <span>ZONE {String(item.order).padStart(2, '0')}</span>
              <strong>{item.title}</strong>
              <small>{complete ? 'RESTORED' : unlocked ? 'AVAILABLE' : 'LOCKED'}</small>
            </button>
          );
        })}
      </nav>

      <div className="world-layout">
        <div className="world-scene">
          <div className="world-map" role="grid" aria-label={zone.title + ' map'} style={{ gridTemplateColumns: 'repeat(12, minmax(0, 1fr))' }}>
            {Array.from({ length: WORLD_HEIGHT }, (_, y) => Array.from({ length: 12 }, (_, x) => {
              const key = x + ',' + y;
              const blocked = zone.blocked.includes(key);
              const item = zone.items.find((entry) => entry.x === x && entry.y === y && !worldItems.includes(entry.id));
              const isPlayer = worldProgress.x === x && worldProgress.y === y;
              const isPartner = partnerPosition?.zoneId === activeZoneId && partnerPosition.x === x && partnerPosition.y === y;
              const isNpc = x === zone.npc.x && y === zone.npc.y;
              const isBeacon = x === zone.beacon.x && y === zone.beacon.y;
              let symbol = null;
              if (isPlayer && isPartner) symbol = <span aria-label="Both players">🧑‍🚀🌙</span>;
              else if (isPlayer) symbol = <span aria-label="Your player">🧑‍🚀</span>;
              else if (isPartner) symbol = <span aria-label="Partner">🌙</span>;
              else if (item) symbol = <span className="world-item" aria-label={item.label}>{item.glyph}</span>;
              else if (isNpc) symbol = <span className="world-npc" aria-label={zone.npc.name}>✿</span>;
              else if (isBeacon) symbol = <span className="world-beacon" aria-label="Beacon">◎</span>;
              else if (blocked) symbol = <span className="world-rock" aria-label="Blocked tile">▧</span>;
              return <div key={key} role="gridcell" aria-label={isPlayer ? 'Your position ' + key : isPartner ? 'Partner position ' + key : item?.label ?? (blocked ? 'Obstacle' : 'Open path')} className={'world-tile ' + (blocked ? 'blocked' : '') + (isPlayer ? ' player-tile' : '') + (isPartner ? ' partner-tile' : '') + (isBeacon ? ' beacon-tile' : '')}>{symbol}</div>;
            }))}
          </div>
          <div className="world-legend"><span>🧑‍🚀 YOU</span><span>🌙 PARTNER</span><span>✿ {zone.npc.name}</span><span>◆ QUEST ITEM</span><span>◎ BEACON</span></div>
          {pairActive && <div className="world-presence"><span className={'presence-dot ' + (partnerPosition ? 'online' : '')} />{presenceLabel}</div>}
        </div>

        <aside className="world-side-panel">
          <div className="panel-heading">MISSION STATUS <span>{questComplete ? 'COMPLETE' : collectedItemCount === zone.items.length ? 'RETURN TO BEACON' : pairActive ? 'CO-OP ACTIVE' : 'IN PROGRESS'}</span></div>
          <h3>{zone.quest.title}</h3>
          <p>{zone.quest.description}</p>
          <div className="world-progress-track" aria-label="Quest completion progress"><i style={{ width: progressPercent + '%' }} /></div>
          <div className="world-quest-list">
            {zone.items.map((item) => <div key={item.id} className={worldItems.includes(item.id) ? 'collected' : ''}><span>{worldItems.includes(item.id) ? '✓' : '◇'}</span><div><strong>{item.label}</strong><small>{item.detail}</small></div></div>)}
          </div>

          <div className="panel-heading">INVENTORY <span>{inventoryLabels.length} ITEMS</span></div>
          {inventoryLabels.length === 0 ? <p className="world-inventory-empty">No recovered items yet.</p> : <div className="world-inventory">{inventoryLabels.map((item) => <span key={item.id}>{item.glyph} {item.label}</span>)}</div>}
          {questComplete && <div className="world-reward">REWARD UNLOCKED · {zone.quest.reward.glyph} {zone.quest.reward.label}</div>}

          <div className="world-dialogue"><span>{zone.npc.name} / FIELD TRANSMISSION</span><p>{worldMessage}</p>
            {dialogueOpen && <div className="world-dialogue-choices">{zone.npc.choices.map((choice) => <button key={choice.id} type="button" onClick={() => chooseDialogue(choice.id)}>{choice.label}</button>)}</div>}
            <button type="button" className="world-interact-secondary" onClick={() => void interact()}>TALK / INTERACT</button>
          </div>

          <div className="world-checkpoint">
            <div><span>ZONE CHECKPOINT</span><strong>{worldProgress.checkpoint ? worldProgress.checkpoint.x + ', ' + worldProgress.checkpoint.y : zone.spawn.x + ', ' + zone.spawn.y}</strong></div>
            <div><button type="button" onClick={saveCheckpoint}>SET CHECKPOINT</button><button type="button" onClick={restoreCheckpoint}>RETURN TO CHECKPOINT</button></div>
          </div>

          <div className="world-controls">
            <button type="button" aria-label="Move up" onClick={() => movePlayer(0,-1)}>▲</button>
            <div><button type="button" aria-label="Move left" onClick={() => movePlayer(-1,0)}>◀</button><button type="button" aria-label="Move down" onClick={() => movePlayer(0,1)}>▼</button><button type="button" aria-label="Move right" onClick={() => movePlayer(1,0)}>▶</button></div>
            <button type="button" className="interact-button" onClick={() => void interact()}>INTERACT / E</button>
          </div>
          <small>Keyboard: WASD / arrows to move · E to interact. On mobile, use the controls above.</small>
        </aside>
      </div>
      <p className="privacy-note">Each zone has an independent local save. When paired, collected items, quest completion and player positions synchronize only between the two active members. Progress and rewards are game data, not an account recovery mechanism.</p>
    </section>
  );
}
