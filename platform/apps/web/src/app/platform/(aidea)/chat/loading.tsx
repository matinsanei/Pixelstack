export default function ChatLoading() {
  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        width: "100%",
        backgroundColor: "#0f0f10",
      }}
    >
      {/* Sidebar Skeleton */}
      <aside
        style={{
          width: "280px",
          height: "100vh",
          backgroundColor: "#141416",
          borderRight: "1px solid rgba(255,255,255,0.06)",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          gap: "8px",
        }}
      >
        <SidebarSkeleton />
      </aside>

      {/* Main Skeleton */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          padding: "24px",
          gap: "16px",
        }}
      >
        <MainSkeleton />
      </div>
    </div>
  );
}

function SidebarSkeleton() {
  return (
    <>
      {/* Header skeleton */}
      <div
        style={{
          height: "40px",
          borderRadius: "8px",
          backgroundColor: "rgba(255,255,255,0.05)",
          marginBottom: "16px",
          animation: "pulse 1.5s ease-in-out infinite",
        }}
      />
      {/* Section skeletons */}
      {Array.from({ length: 3 }).map((_, sectionIdx) => (
        <div key={sectionIdx} style={{ marginBottom: "16px" }}>
          <div
            style={{
              height: "12px",
              width: "60px",
              borderRadius: "4px",
              backgroundColor: "rgba(255,255,255,0.04)",
              marginBottom: "8px",
            }}
          />
          {Array.from({ length: 4 }).map((_, itemIdx) => (
            <div
              key={itemIdx}
              style={{
                height: "36px",
                borderRadius: "8px",
                backgroundColor: "rgba(255,255,255,0.03)",
                marginBottom: "4px",
                animation: "pulse 1.5s ease-in-out infinite",
                animationDelay: `${itemIdx * 0.1}s`,
              }}
            />
          ))}
        </div>
      ))}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </>
  );
}

function MainSkeleton() {
  return (
    <>
      <div
        style={{
          height: "60px",
          borderRadius: "12px",
          backgroundColor: "rgba(255,255,255,0.04)",
        }}
      />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "12px", paddingTop: "12px" }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              gap: "12px",
              alignItems: "flex-start",
              flexDirection: i % 3 === 0 ? "row-reverse" : "row",
            }}
          >
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                backgroundColor: "rgba(255,255,255,0.06)",
                flexShrink: 0,
              }}
            />
            <div
              style={{
                height: "48px",
                width: `${40 + Math.random() * 30}%`,
                borderRadius: "12px",
                backgroundColor: "rgba(255,255,255,0.04)",
                animation: "pulse 1.5s ease-in-out infinite",
                animationDelay: `${i * 0.15}s`,
              }}
            />
          </div>
        ))}
      </div>
      <div
        style={{
          height: "56px",
          borderRadius: "12px",
          backgroundColor: "rgba(255,255,255,0.05)",
        }}
      />
    </>
  );
}
