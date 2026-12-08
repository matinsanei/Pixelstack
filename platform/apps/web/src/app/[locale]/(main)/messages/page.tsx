/* Messages — enterprise hub theme (Vercel-dry hard dark, HN-orange accent).
 * Geometry ported from telegram-tt (middle column, left chat list, composer,
 * symbol panel). Backend stays ours. Implementation lives in ./_thread. */
"use client";

import "./telegram.css";

import MessagesPage from "./_thread/messages-page";

export default function MessagesRoute() {
  return <MessagesPage />;
}
