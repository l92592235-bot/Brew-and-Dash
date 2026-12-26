import { Check, Copy, ExternalLink, RotateCcw, Trophy } from 'lucide-react';
import { useState } from 'react';
import type { BrandConfig, BrandPalette, GameSnapshot } from '../game/types.ts';

interface VictoryOverlayProps {
  brand: BrandConfig;
  palette: BrandPalette;
  snapshot: GameSnapshot;
  onPlayAgain: () => void;
}

function copyTextFallback(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function VictoryOverlay({ brand, palette, snapshot, onPlayAgain }: VictoryOverlayProps) {
  const [copied, setCopied] = useState(false);
  const [shopFeedback, setShopFeedback] = useState(false);

  const handleCopy = async () => {
    let success = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(brand.couponCode);
        success = true;
      }
    } catch {
      success = false;
    }
    if (!success) {
      success = copyTextFallback(brand.couponCode);
    }
    if (success) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleShopClick = () => {
    try {
      window.parent?.postMessage(
        {
          type: 'SHOP_NOW',
          brandName: brand.brandName,
          couponCode: brand.couponCode,
          score: snapshot.score,
        },
        '*'
      );
    } catch {
      // Ignore cross-origin postMessage restrictions
    }
    if (!brand.shopUrl) {
      setShopFeedback(true);
      window.setTimeout(() => setShopFeedback(false), 2400);
    }
  };

  const isNewBest = snapshot.score > 0 && snapshot.score >= snapshot.bestScore;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-[#241913]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-title"
    >
      <div className="animate-card-pop relative w-full max-w-md rounded-2xl border-[3px] border-[#241913] bg-[#FFFBF3] p-6 text-center shadow-[0_10px_0_#241913] sm:p-7">
        {/* Celebration Icon */}
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border-[3px] border-[#241913] shadow-[0_3px_0_#241913]"
          style={{ backgroundColor: '#FFD859' }}
        >
          <Trophy className="h-6 w-6 text-[#241913]" strokeWidth={2.5} />
        </div>

        <p className="mt-3 text-xs font-bold text-[#5C493D]">
          {snapshot.finishReason === 'flag' ? 'Finish flag reached' : 'Time is up'}
          {isNewBest && (
            <>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span style={{ color: palette.dark }}>New best</span>
            </>
          )}
        </p>

        <h2
          id="victory-title"
          className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#241913] sm:text-4xl"
          style={{ textWrap: 'balance' }}
        >
          {brand.brandName}
        </h2>

        {/* Clean Unboxed Score Strip */}
        <div className="mt-5 grid grid-cols-3 divide-x divide-[#241913]/15 border-y border-[#241913]/15 py-3">
          <div>
            <div className="font-mono text-xl font-bold text-[#241913] tabular-nums sm:text-2xl">
              {snapshot.score.toLocaleString()}
            </div>
            <div className="text-xs font-medium text-[#5C493D]">Score</div>
          </div>
          <div>
            <div className="font-mono text-xl font-bold text-[#241913] tabular-nums sm:text-2xl">
              {snapshot.itemsCollected}
            </div>
            <div className="text-xs font-medium text-[#5C493D]">
              {brand.theme === 'burger' ? 'Bites' : 'Treats'}
            </div>
          </div>
          <div>
            <div className="font-mono text-xl font-bold text-[#241913] tabular-nums sm:text-2xl">
              {snapshot.bestScore.toLocaleString()}
            </div>
            <div className="text-xs font-medium text-[#5C493D]">Best</div>
          </div>
        </div>

        {/* Prominent Perforated Promo Code Box */}
        <div className="mt-5 rounded-xl border-2 border-dashed border-[#241913]/55 bg-[#F6ECDC] p-4">
          <div className="text-xs font-semibold text-[#5C493D]">Your reward code</div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span
              className="min-w-0 flex-1 truncate text-left font-mono text-xl font-bold tracking-wider text-[#241913] sm:text-2xl"
              data-testid="coupon-code"
            >
              {brand.couponCode}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-lg border-2 border-[#241913] px-3.5 py-2 text-xs font-bold shadow-[0_2px_0_#241913] transition-colors duration-150 active:translate-y-0.5 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241913] whitespace-nowrap"
              style={{
                backgroundColor: copied ? '#2F7D32' : '#FFFBF3',
                color: copied ? '#FFFBF3' : '#241913',
              }}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2.8} />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" strokeWidth={2.5} />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Primary CTA Row */}
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          {brand.shopUrl ? (
            <a
              href={brand.shopUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleShopClick}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border-[3px] border-[#241913] px-5 py-3 font-display text-base font-extrabold shadow-[0_4px_0_#241913] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_#241913] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241913] whitespace-nowrap"
              style={{
                backgroundColor: palette.base,
                color: palette.onAccent,
              }}
            >
              <span>Shop Now</span>
              <ExternalLink className="h-4 w-4" strokeWidth={2.5} />
            </a>
          ) : (
            <button
              type="button"
              onClick={handleShopClick}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border-[3px] border-[#241913] px-5 py-3 font-display text-base font-extrabold shadow-[0_4px_0_#241913] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_#241913] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241913] whitespace-nowrap"
              style={{
                backgroundColor: palette.base,
                color: palette.onAccent,
              }}
            >
              <span>{shopFeedback ? 'Opening store…' : 'Shop Now'}</span>
              <ExternalLink className="h-4 w-4" strokeWidth={2.5} />
            </button>
          )}

          <button
            type="button"
            onClick={onPlayAgain}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-[3px] border-[#241913] bg-[#FFFBF3] px-5 py-3 font-display text-base font-bold text-[#241913] shadow-[0_4px_0_#241913] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-white active:translate-y-0.5 active:shadow-[0_1px_0_#241913] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241913] whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={2.5} />
            <span>Play Again</span>
          </button>
        </div>
      </div>
    </div>
  );
}
