// Phase 4/5 (AGENTS.md sections 7b + 8): Chat page. Safety banner, messages (polling every 4
// seconds), Report and Block buttons, Close chat. The token and matchId both live in the URL
// hash (set by the Manage page), never sent to a server as part of the URL.
import { useEffect, useRef, useState } from "react";
import { blockMatch, chatAction, getChat, reportMatch, type ChatMessage } from "../lib/api";
import { Card, PillButton } from "../components/ui";

interface ChatFlags {
  myConfirmed: boolean;
  theirConfirmed: boolean;
  myWantsChat: boolean;
  theirWantsChat: boolean;
  chatOpen: boolean;
  chatClosed: boolean;
}

function parseHash(): { token: string | null; matchId: string | null } {
  const params = new URLSearchParams(window.location.hash.slice(1));
  return { token: params.get("token"), matchId: params.get("match") };
}

export function Chat() {
  const [{ token, matchId }] = useState(parseHash);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [state, setState] = useState<ChatFlags | null>(null);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  async function refresh() {
    if (!token || !matchId) return;
    const res = await getChat(token, matchId);
    if (!res.ok) {
      setError(res.reason ?? "Could not load this chat.");
      return;
    }
    setMessages(res.messages ?? []);
    setState({
      myConfirmed: Boolean(res.myConfirmed),
      theirConfirmed: Boolean(res.theirConfirmed),
      myWantsChat: Boolean(res.myWantsChat),
      theirWantsChat: Boolean(res.theirWantsChat),
      chatOpen: Boolean(res.chatOpen),
      chatClosed: Boolean(res.chatClosed),
    });
  }

  useEffect(() => {
    void refresh();
    const id = setInterval(() => void refresh(), 4000);
    return () => clearInterval(id);
  }, [token, matchId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  if (!token || !matchId) {
    return (
      <Card>
        <p>This page needs a chat link from your Manage page.</p>
      </Card>
    );
  }
  if (error) {
    return (
      <Card>
        <p>{error}</p>
      </Card>
    );
  }
  if (!state) {
    return (
      <Card>
        <p className="sub">Loading...</p>
      </Card>
    );
  }

  async function send() {
    if (!draft.trim()) return;
    const body = draft;
    setDraft("");
    const res = await chatAction(token!, matchId!, "send", body);
    if (res.blocked) setNotice(res.reason ?? "That message wasn't sent.");
    else if (res.notice) setNotice(res.notice);
    await refresh();
  }

  if (!state.myConfirmed) {
    return (
      <Card>
        <h1 style={{ marginTop: 0 }}>Is this really you?</h1>
        <p className="sub">
          Check your Manage page for what the other person's screenshot said about their twin, then confirm here
          before chat opens.
        </p>
        <PillButton
          onClick={async () => {
            await chatAction(token!, matchId!, "confirm");
            await refresh();
          }}
        >
          Yes, that's me
        </PillButton>
      </Card>
    );
  }

  if (!state.theirConfirmed) {
    return (
      <Card>
        <p className="sub">Waiting for the other person to confirm it's really them.</p>
      </Card>
    );
  }

  if (!state.myWantsChat) {
    return (
      <Card>
        <p className="sub">You've both confirmed. Start the chat when you're ready.</p>
        <PillButton
          onClick={async () => {
            await chatAction(token!, matchId!, "start");
            await refresh();
          }}
        >
          Start chat
        </PillButton>
      </Card>
    );
  }

  if (!state.theirWantsChat) {
    return (
      <Card>
        <p className="sub">Waiting for the other person to start the chat too.</p>
      </Card>
    );
  }

  if (state.chatClosed) {
    return (
      <Card>
        <p className="sub">This chat is closed.</p>
      </Card>
    );
  }

  return (
    <div>
      <div className="banner">Keep it about music. No sexual messages. Be kind. Report anything that makes you uncomfortable.</div>
      {notice && <div className="banner">{notice}</div>}
      <Card>
        <div style={{ maxHeight: 360, overflowY: "auto" }}>
          {messages.map((m) => (
            <div key={m.id} className={`chat-bubble ${m.mine ? "me" : "them"}`}>
              {m.body}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </Card>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void send();
          }}
          placeholder="Say something about the music..."
          style={{ flex: 1, padding: 10, borderRadius: 999, border: "none", background: "var(--surface-2)", color: "var(--text)" }}
        />
        <PillButton onClick={() => void send()}>Send</PillButton>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <PillButton
          variant="secondary"
          onClick={async () => {
            await reportMatch(token!, matchId!, "Reported from chat");
            setNotice("Reported. Thanks for flagging it.");
          }}
        >
          Report
        </PillButton>
        <PillButton
          variant="danger"
          onClick={async () => {
            await blockMatch(token!, matchId!);
            await refresh();
          }}
        >
          Block
        </PillButton>
        <PillButton
          variant="secondary"
          onClick={async () => {
            await chatAction(token!, matchId!, "close");
            await refresh();
          }}
        >
          Close chat
        </PillButton>
      </div>
    </div>
  );
}
