import Icon from "@/shared/ui/AppIcon";

/**
 * Glass verified badge — platform-level verification (admin panel grant).
 * Azure-blue glass disc: layered gradient + inner top highlight + soft
 * glow. Used on profile names and conversation rows in both themes.
 */
export function VerifiedBadge({ size = 16 }: { size?: number }) {
  return (
    <span
      title="Verified"
      aria-label="Verified account"
      className="relative inline-flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: "linear-gradient(145deg,#5cb3ff 0%,#2f9bff 45%,#1877e0 100%)",
        boxShadow:
          "inset 0 0 0 1px rgba(255,255,255,0.25), inset 0 1px 1px rgba(255,255,255,0.35), 0 1px 3px rgba(24,119,224,0.5), 0 0 6px rgba(47,155,255,0.35)",
        backdropFilter: "blur(6px)",
      }}
    >
      {/* Glass shine */}
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full"
        style={{
          background:
            "linear-gradient(180deg,rgba(255,255,255,0.4) 0%,rgba(255,255,255,0.08) 52%,rgba(255,255,255,0) 58%)",
        }}
      />
      <Icon
        name="Check"
        size={Math.round(size * 0.6)}
        strokeWidth={3.2}
        className="relative text-white"
      />
    </span>
  );
}
