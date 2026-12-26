import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay.tsx';
import { TitleOverlay } from './components/TitleOverlay.tsx';
import { VictoryOverlay } from './components/VictoryOverlay.tsx';
import { soundEngine } from './game/audio.ts';
import {
  BURGER_DEMO_BRAND,
  DEFAULT_BRAND,
  deriveBrandPalette,
  GAME_DURATION_SECONDS,
  parseBrandMessage,
  readBestScore,
  readBrandFromUrl,
} from './game/brand.ts';
import { GameEngine } from './game/engine.ts';
import type { BrandConfig, GameSnapshot, ThemeKind } from './game/types.ts';

function createInitialSnapshot(bestScore: number): GameSnapshot {
  return {
    phase: 'TITLE',
    score: 0,
    bestScore,
    timeLeft: GAME_DURATION_SECONDS,
    duration: GAME_DURATION_SECONDS,
    progress: 0,
    combo: 0,
    maxCombo: 0,
    itemsCollected: 0,
    boxesHit: 0,
    finishReason: 'time',
    timeBonus: 0,
    finishDistanceRatio: 0,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const brandRef = useRef<BrandConfig>(readBrandFromUrl());

  const [brand, setBrand] = useState<BrandConfig>(brandRef.current);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(() =>
    createInitialSnapshot(readBestScore(brandRef.current.brandName))
  );
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());

  const palette = useMemo(() => deriveBrandPalette(brand.accentColor), [brand.accentColor]);

  // Keep browser document title in sync with live brandName
  useEffect(() => {
    document.title = `${brand.brandName} — 30-Second Dash`;
  }, [brand.brandName]);

  // Boot the decoupled canvas game engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, brandRef.current, (next) => {
      setSnapshot(next);
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Listen to live brand updates via window.postMessage
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const updated = parseBrandMessage(event.data, brandRef.current);
      if (!updated) return;
      brandRef.current = updated;
      setBrand(updated);
      engineRef.current?.setBrand(updated);
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Keyboard jump controls (Space / ArrowUp / W)
  useEffect(() => {
    const isJumpKey = (code: string) =>
      code === 'Space' || code === 'ArrowUp' || code === 'KeyW';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isJumpKey(e.code)) return;
      // Don't hijack typing if an input ever exists, or Space inside focused button on Victory/Title
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'A' || target.tagName === 'INPUT')) {
        return;
      }
      e.preventDefault();
      if (e.repeat) return;
      engineRef.current?.pressJump();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!isJumpKey(e.code)) return;
      engineRef.current?.releaseJump();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    setMuted(soundEngine.toggleMute());
  }, []);

  const handleSelectTheme = useCallback((theme: ThemeKind) => {
    const current = brandRef.current;
    if (current.theme === theme) return;

    // If still using the built-in default brand name, switch to matching showcase brand cleanly
    let next: BrandConfig;
    if (theme === 'burger' && current.brandName === DEFAULT_BRAND.brandName && current.couponCode === DEFAULT_BRAND.couponCode) {
      next = { ...BURGER_DEMO_BRAND, shopUrl: current.shopUrl };
    } else if (theme === 'coffee' && current.brandName === BURGER_DEMO_BRAND.brandName && current.couponCode === BURGER_DEMO_BRAND.couponCode) {
      next = { ...DEFAULT_BRAND, shopUrl: current.shopUrl };
    } else {
      next = { ...current, theme };
    }

    brandRef.current = next;
    setBrand(next);
    engineRef.current?.setBrand(next);
  }, []);

  const handleCanvasPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (snapshot.phase !== 'PLAYING') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    engineRef.current?.pressJump();
  }, [snapshot.phase]);

  const handleCanvasPointerUp = useCallback(() => {
    if (snapshot.phase !== 'PLAYING') return;
    engineRef.current?.releaseJump();
  }, [snapshot.phase]);

  const showHint = snapshot.phase === 'PLAYING' && snapshot.timeLeft > GAME_DURATION_SECONDS - 4;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#6EC6F0]">
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerUp}
        className="block h-full w-full touch-none cursor-pointer"
        aria-label={`${brand.brandName} side-scrolling runner game`}
      />

      {/* Active Play & Finishing HUD */}
      {(snapshot.phase === 'PLAYING' || snapshot.phase === 'FINISHING') && (
        <HudOverlay
          brand={brand}
          palette={palette}
          snapshot={snapshot}
          muted={muted}
          onToggleMute={handleToggleMute}
          onRestart={handleRestart}
        />
      )}

      {/* Brief subtle first-4-seconds control cue */}
      {showHint && (
        <div
          className="pointer-events-none fixed bottom-4 inset-x-0 z-20 flex justify-center transition-opacity duration-300"
          aria-hidden="true"
        >
          <span
            className="text-xs font-bold tracking-wide text-[#FFFBF3]"
            style={{ textShadow: '0 2px 4px rgba(36,25,19,0.75)' }}
          >
            Tap or press Space to jump · Tap again mid-air to double-jump
          </span>
        </div>
      )}

      {/* Title Screen */}
      {snapshot.phase === 'TITLE' && (
        <TitleOverlay
          brand={brand}
          palette={palette}
          bestScore={snapshot.bestScore}
          muted={muted}
          onStart={handleStart}
          onToggleMute={handleToggleMute}
          onSelectTheme={handleSelectTheme}
        />
      )}

      {/* Promotional Victory End-Card */}
      {snapshot.phase === 'VICTORY' && (
        <VictoryOverlay
          brand={brand}
          palette={palette}
          snapshot={snapshot}
          onPlayAgain={handleRestart}
        />
      )}
    </main>
  );
}
