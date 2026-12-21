import { colors, radii, type as typeTokens } from '../../lib/tokens';

export function PendingCoachBanner() {
  return (
    <div
      className="mb-6 p-5"
      style={{
        backgroundColor: colors.surface2,
        border: `1px solid ${colors.borderStrong}`,
        borderRadius: radii.md,
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center text-lg flex-shrink-0"
          style={{ backgroundColor: `${colors.neon}1f`, color: colors.neon }}
        >
          ⏳
        </div>
        <div>
          <h3
            className="text-base font-bold"
            style={{ fontFamily: typeTokens.font.display, color: colors.textPrimary }}
          >
            Your coach account is pending verification
          </h3>
          <p className="text-sm mt-1 leading-relaxed" style={{ color: colors.textSecondary }}>
            To keep athletes safe, we verify every coach account before unlocking athlete search,
            scouting boards, messaging, and highlights. Most accounts are reviewed within one business day.
          </p>
        </div>
      </div>
    </div>
  );
}
