import { Suspense } from "react";
import RequireSession from "../features/auth/RequireSession";
import ChatContainer from "../features/chat/components/ChatContainer";

import AccountMenu from "../features/auth/AccountMenu";
import "./chat-entry.css";

type Props = { searchParams: Promise<{ entry?: string | string[] }> };

export default function Home(props: Props) {
  return (
    <Suspense fallback={null}>
      <ChatPage {...props} />
    </Suspense>
  );
}

async function ChatPage({
  searchParams,
}: Props) {
  const demoEntry =
    process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_CHAT_DEMO === "true" &&
    process.env.NEXT_PUBLIC_REQUIRE_ACCOUNT_SESSION !== "true" &&
    (await searchParams).entry === "demo";
  const protectedChat = process.env.NEXT_PUBLIC_REQUIRE_ACCOUNT_SESSION === "true";
  const chat = demoEntry
    ? <div className="signal-demo-entry"><ChatContainer accountMenu={<AccountMenu demo />} /></div>
    : <ChatContainer accountMenu={protectedChat ? <AccountMenu /> : undefined} />;
  return protectedChat
    ? <RequireSession>{chat}</RequireSession>
    : chat;
}
