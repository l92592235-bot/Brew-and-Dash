import { Flag, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { BrandConfig, BrandPalette, GameSnapshot } from '../game/types.ts';

interface HudOverlayProps {
  brand: BrandConfig;
  palette: BrandPalette;
  snapshot: GameSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onRestart: () => void;
}

export function HudOverlay({
  brand,
  palette,
  snapshot,
  muted,
  onToggleMute,
  onRestart,
}: HudOverlayProps) {
  const secondsDisplay = Math.ceil(snapshot.timeLeft).toString().padStart(2, '0');
  const isUrgent = snapshot.timeLeft <= 5 && snapshot.phase === 'PLAYING';
  const progressPct = Math.round(snapshot.progress * 100);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 px-4 pt-3 sm:px-6 sm:pt-4">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        {/* Left: Brand Wordmark & Subtle Combo Text */}
        <div className="min-w-0 shrink">
          <div
            className="truncate font-display text-lg font-extrabold tracking-tight text-[#241913] sm:text-xl"
            style={{ textShadow: '0 2px 0 rgba(255,251,243,0.92)' }}
          >
            {brand.brandName}
          </div>
          {snapshot.combo >= 2 && (
            <div
              className="text-xs font-bold tracking-wide text-[#241913] tabular-nums"
              style={{ textShadow: '0 1px 0 rgba(255,251,243,0.9)' }}
            >
              Streak ×{snapshot.combo}
            </div>
          )}
        </div>

        {/* Center: 30s Countdown Timer & Distance Progress */}
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <div
            className="flex items-baseline gap-1.5 font-mono text-2xl font-bold leading-none tabular-nums sm:text-3xl"
            style={{
              color: isUrgent ? '#C92A2A' : '#241913',
              textShadow: '0 2px 0 rgba(255,251,243,0.95)',
            }}
            aria-label={`${secondsDisplay} seconds remaining`}
          >
            <span>{secondsDisplay}</span>
            <span className="text-xs font-semibold text-[#3B2B22]">s</span>
          </div>

          <div className="flex items-center gap-1.5">
            <div
              className="relative h-2 w-24 overflow-hidden rounded-full border-2 border-[#241913] bg-[#FFFBF3]/90 sm:w-36"
              aria-hidden="true"
            >
              <div
                className="h-full transition-transform duration-100 ease-linear origin-left"
                style={{
                  backgroundColor: palette.base,
                  transform: `scaleX(${Math.max(0.02, Math.min(1, progressPct / 100))})`,
                }}
              />
            </div>
            <Flag className="h-3.5 w-3.5 text-[#241913]" strokeWidth={2.6} aria-hidden="true" />
          </div>
        </div>

        {/* Right: Score, Collected Count & Functional Controls */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <div className="text-right">
            <div
              className="font-mono text-xl font-bold leading-none text-[#241913] tabular-nums sm:text-2xl"
              style={{ textShadow: '0 2px 0 rgba(255,251,243,0.95)' }}
            >
              {snapshot.score.toLocaleString()}
            </div>
            <div
              className="mt-0.5 hidden text-xs font-semibold text-[#3B2B22] tabular-nums sm:block"
              style={{ textShadow: '0 1px 0 rgba(255,251,243,0.9)' }}
            >
              {snapshot.itemsCollected} collected
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRestart}
              aria-label="Restart round"
              className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#241913] bg-[#FFFBF3]/95 text-[#241913] shadow-[0_2px_0_#241913] transition-transform duration-150 hover:bg-white active:translate-y-0.5 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241913]"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#241913] bg-[#FFFBF3]/95 text-[#241913] shadow-[0_2px_0_#241913] transition-transform duration-150 hover:bg-white active:translate-y-0.5 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241913]"
            >
              {muted ? (
                <VolumeX className="h-4 w-4" strokeWidth={2.5} />
              ) : (
                <Volume2 className="h-4 w-4" strokeWidth={2.5} />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
