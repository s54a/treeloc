export function VisualShowcase() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8">
      <figure
        className="overflow-hidden rounded-2xl border"
        style={{
          borderColor: "var(--border-strong)",
          backgroundColor: "#0c1016",
          boxShadow: "0 24px 60px -24px rgba(0, 0, 0, 0.55)",
        }}
      >
        <div className="relative aspect-video w-full overflow-hidden">
          <img
            src="/og-image.jpg"
            alt="treeloc branching file-tree visualization showing healthy green, warning yellow, and oversized coral-red files"
            className="h-full w-full object-cover"
            loading="lazy"
          />
          {/* Soft edge vignette so the grid blends naturally into the dark card frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to top, rgba(12,16,22,0.72) 0%, transparent 28%, transparent 85%, rgba(12,16,22,0.35) 100%)",
            }}
          />
          <figcaption className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-xs sm:px-7">
            <span className="font-mono font-semibold" style={{ color: "#e6edf3" }}>
              Spot bloated files in one glance.
            </span>
            <span className="flex items-center gap-4 font-mono">
              <span style={{ color: "#4ad295" }}>● &le;500</span>
              <span style={{ color: "#f0b849" }}>▲ &gt;500</span>
              <span style={{ color: "#f06565" }}>● &gt;1000</span>
            </span>
          </figcaption>
        </div>
      </figure>
    </section>
  );
}
