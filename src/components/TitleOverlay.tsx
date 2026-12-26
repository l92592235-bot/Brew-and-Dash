import { Play, Volume2, VolumeX } from 'lucide-react';
import type { BrandConfig, BrandPalette, ThemeKind } from '../game/types.ts';

interface TitleOverlayProps {
  brand: BrandConfig;
  palette: BrandPalette;
  bestScore: number;
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
  onSelectTheme: (theme: ThemeKind) => void;
}

export function TitleOverlay({
  brand,
  palette,
  bestScore,
  muted,
  onStart,
  onToggleMute,
  onSelectTheme,
}: TitleOverlayProps) {
  const isBurger = brand.theme === 'burger';

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6">
      {/* Top corner mute control */}
      <div className="flex items-center justify-between">
        <div
          className="text-xs font-bold tracking-wide text-[#241913]/85"
          style={{ textShadow: '0 1px 0 rgba(255,251,243,0.9)' }}
        >
          30-second dash
          {bestScore > 0 && (
            <>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="tabular-nums">Best {bestScore.toLocaleString()}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#241913] bg-[#FFFBF3]/95 text-[#241913] shadow-[0_2px_0_#241913] transition-transform duration-150 hover:bg-white active:translate-y-0.5 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241913]"
        >
          {muted ? (
            <VolumeX className="h-4 w-4" strokeWidth={2.5} />
          ) : (
            <Volume2 className="h-4 w-4" strokeWidth={2.5} />
          )}
        </button>
      </div>

      {/* Centered inviting title card floating over open sunny sky */}
      <div className="mb-14 flex flex-1 flex-col items-center justify-center px-2 sm:mb-20">
        <div className="pointer-events-auto animate-card-pop w-full max-w-md rounded-2xl border-[3px] border-[#241913] bg-[#FFFBF3]/95 p-6 text-center shadow-[0_8px_0_#241913] sm:p-8">
          <p className="text-xs font-semibold text-[#5C493D]">
            {isBurger ? 'Play & save on your next bite' : 'Play & save on your next cup'}
          </p>

          <h1
            className="mt-1.5 font-display text-3xl font-extrabold leading-tight tracking-tight text-[#241913] sm:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            {brand.brandName}
          </h1>

          <p className="mt-3 text-sm font-medium leading-relaxed text-[#4E3D33]">
            Tap anywhere or press Space to jump and double-jump. Hit golden{' '}
            <span className="font-bold text-[#9C6100]">?</span> boxes to collect{' '}
            {isBurger ? 'burgers, fries, and shakes' : 'espresso cups and roasted beans'} for an
            exclusive reward.
          </p>

          <div className="mt-6 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={onStart}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[3px] border-[#241913] px-6 py-3 font-display text-lg font-extrabold shadow-[0_4px_0_#241913] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_#241913] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241913] whitespace-nowrap"
              style={{
                backgroundColor: palette.base,
                color: palette.onAccent,
              }}
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Play Now</span>
            </button>

            {/* Functional character / shop theme switcher */}
            <div
              className="inline-flex items-center gap-1 rounded-lg border-2 border-[#241913]/15 bg-[#EFE4D3] p-1"
              role="group"
              aria-label="Theme mode"
            >
              <button
                type="button"
                onClick={() => onSelectTheme('coffee')}
                className={`min-h-[34px] rounded-md px-3.5 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#241913] ${
                  !isBurger
                    ? 'bg-[#FFFBF3] text-[#241913] shadow-[0_1px_0_rgba(36,25,19,0.25)]'
                    : 'text-[#5C493D] hover:text-[#241913]'
                }`}
              >
                Coffee Barista
              </button>
              <button
                type="button"
                onClick={() => onSelectTheme('burger')}
                className={`min-h-[34px] rounded-md px-3.5 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#241913] ${
                  isBurger
                    ? 'bg-[#FFFBF3] text-[#241913] shadow-[0_1px_0_rgba(36,25,19,0.25)]'
                    : 'text-[#5C493D] hover:text-[#241913]'
                }`}
              >
                Burger Chef
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom quiet spacer keeping the barista running clearly in view */}
      <div className="h-8" aria-hidden="true" />
    </div>
  );
}
