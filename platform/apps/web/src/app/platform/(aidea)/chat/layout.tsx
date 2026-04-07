import type { ReactNode } from "react";
import { MessagingSidebar } from "./_components/messaging-sidebar";

interface ChatLayoutProps {
  children: ReactNode;
}

export default function ChatLayout({ children }: ChatLayoutProps) {
  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        width: "100%",
        overflow: "hidden",
        backgroundColor: "#0f0f10",
      }}
    >
      {/* Sidebar — fixed width */}
      <aside
        style={{
          width: "280px",
          minWidth: "280px",
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          borderRight: "1px solid rgba(255,255,255,0.06)",
          backgroundColor: "#141416",
          zIndex: 10,
        }}
      >
        <MessagingSidebar />
      </aside>

      {/* Main Content */}
      <main
        style={{
          flex: 1,
          height: "100vh",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          position: "relative",
        }}
      >
        {children}
      </main>
    </div>
  );
}
