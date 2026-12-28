import RequireSession from "../features/auth/RequireSession";
import ChatContainer from "../features/chat/components/ChatContainer";

export default function Home() {
  const chat = <ChatContainer />;
  return process.env.NEXT_PUBLIC_REQUIRE_ACCOUNT_SESSION === "true"
    ? <RequireSession>{chat}</RequireSession>
    : chat;
}
