export default function ChatPage() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        gap: "16px",
        backgroundColor: "#0f0f10",
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: "64px",
          height: "64px",
          borderRadius: "20px",
          background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 8px 32px rgba(99,102,241,0.3)",
        }}
      >
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
          <path
            d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
            fill="white"
            fillOpacity="0.9"
          />
        </svg>
      </div>

      <div style={{ textAlign: "center" }}>
        <h2
          style={{
            fontSize: "20px",
            fontWeight: 700,
            color: "rgba(255,255,255,0.9)",
            margin: "0 0 8px",
          }}
        >
          Welcome to Messages
        </h2>
        <p
          style={{
            fontSize: "14px",
            color: "rgba(255,255,255,0.4)",
            margin: 0,
            maxWidth: "320px",
            lineHeight: 1.6,
          }}
        >
          Select a conversation from the sidebar or start a new one.
        </p>
      </div>

      {/* Quick action hints */}
      <div
        style={{
          display: "flex",
          gap: "10px",
          marginTop: "8px",
          flexWrap: "wrap",
          justifyContent: "center",
        }}
      >
        {[
          { icon: "✦", label: "Chat with AI", href: "/platform/chat/ai" },
          { icon: "💬", label: "New DM", href: "#" },
          { icon: "#", label: "Browse Channels", href: "#" },
        ].map((action) => (
          <a
            key={action.label}
            href={action.href}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.08)",
              backgroundColor: "rgba(255,255,255,0.04)",
              color: "rgba(255,255,255,0.6)",
              fontSize: "13px",
              textDecoration: "none",
              transition: "all 0.15s",
            }}
          >
           <span>{action.icon}</span>
            {action.label}
          </a>
        ))}
      </div>
    </div>
  );
}
