<script lang="ts">
    import { onDestroy, tick } from "svelte";
    import { fly } from "svelte/transition";
    import type WebSocketClient from "../lib/websocket";
    import { getPlayerData } from "../lib/api";

    interface ChatMessage {
        id: number;
        senderId: string;
        senderName: string;
        text: string;
        isSelf: boolean;
    }

    interface Props {
        socket: WebSocketClient | null;
        nearPlayers: PlayerData[];
        playerData?: PlayerData | null;
        onInputFocusChange?: (focused: boolean) => void;
    }

    let {
        socket,
        nearPlayers = [],
        playerData = null,
        onInputFocusChange,
    }: Props = $props();

    let draft = $state("");
    let messages = $state<ChatMessage[]>([]);
    let nextMessageId = 1;
    let messagesContainer = $state<HTMLDivElement | null>(null);
    let panelEl = $state<HTMLElement | null>(null);
    let inputEl = $state<HTMLInputElement | null>(null);
    const cachedNames = new Map<string, string>();

    const allParticipantNames = $derived(["You", ...nearPlayers.map((p) => p.name)]);
    const visibleNeighbours = $derived(nearPlayers.slice(0, 2).map((p) => p.name));
    const extraCount = $derived(Math.max(0, nearPlayers.length - 2));
    const headerSummaryPrefix = $derived(
        visibleNeighbours.length > 0
            ? `You, ${visibleNeighbours.join(", ")}`
            : "You"
    );

    async function scrollToBottom() {
        await tick();
        if (messagesContainer) {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }
    }

    async function resolveSenderName(senderId: string): Promise<string> {
        const nearMatch = nearPlayers.find((p) => p.id === senderId);
        if (nearMatch) {
            cachedNames.set(senderId, nearMatch.name);
            return nearMatch.name;
        }

        const cached = cachedNames.get(senderId);
        if (cached) return cached;

        try {
            const data = await getPlayerData(senderId);
            if (data?.name) {
                cachedNames.set(senderId, data.name);
                return data.name;
            }
        } catch {
            // Fall back to generic label if lookup fails
        }

        return "Player";
    }

    $effect(() => {
        for (const p of nearPlayers) {
            cachedNames.set(p.id, p.name);
        }
    });

    $effect(() => {
        const activeSocket = socket;
        if (!activeSocket) return;

        const handleTalk = async (fromId: string, message: string) => {
            const senderName = await resolveSenderName(fromId);
            messages = [
                ...messages,
                {
                    id: nextMessageId++,
                    senderId: fromId,
                    senderName,
                    text: message,
                    isSelf: false,
                },
            ];
            void scrollToBottom();
        };

        activeSocket.onTalk = handleTalk;

        return () => {
            if (activeSocket.onTalk === handleTalk) {
                activeSocket.onTalk = () => {};
            }
        };
    });

    function sendMessage() {
        const text = draft.trim();
        if (!text || !socket || nearPlayers.length === 0) return;

        socket.sendTalk(
            nearPlayers.map((p) => p.id),
            text
        );

        messages = [
            ...messages,
            {
                id: nextMessageId++,
                senderId: playerData?.id ?? "self",
                senderName: "You",
                text,
                isSelf: true,
            },
        ];

        draft = "";
        void scrollToBottom();
    }

    function handleKeyDown(event: KeyboardEvent) {
        if (event.key === "Escape") {
            event.preventDefault();
            inputEl?.blur();
            return;
        }
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
        }
    }

    $effect(() => {
        const handleOutsidePress = (event: Event) => {
            if (!inputEl || document.activeElement !== inputEl) return;
            const target = event.target as Node | null;
            if (target && !panelEl?.contains(target)) {
                inputEl.blur();
            }
        };

        window.addEventListener("pointerdown", handleOutsidePress, true);
        window.addEventListener("mousedown", handleOutsidePress, true);
        window.addEventListener("touchstart", handleOutsidePress, true);

        return () => {
            window.removeEventListener("pointerdown", handleOutsidePress, true);
            window.removeEventListener("mousedown", handleOutsidePress, true);
            window.removeEventListener("touchstart", handleOutsidePress, true);
        };
    });

    onDestroy(() => {
        onInputFocusChange?.(false);
    });
</script>

<aside
    class="chat-panel"
    bind:this={panelEl}
    aria-label="Proximity chat"
    transition:fly={{ x: 24, duration: 150 }}
>
    <div class="chat-header">
        <div class="room-title">
            <span class="dot"></span>
            <span class="participants-text">
                {headerSummaryPrefix}{#if extraCount > 0}
                    {" "}and
                    <span class="more-wrap">
                        <button type="button" class="more-badge">
                            {extraCount} more
                        </button>
                        <div class="names-popover" role="tooltip">
                            {#each allParticipantNames as name}
                                <div class="popover-name">{name}</div>
                            {/each}
                        </div>
                    </span>
                {/if}
            </span>
        </div>
    </div>

    <div class="chat-messages" bind:this={messagesContainer}>
        {#if messages.length === 0}
            <div class="empty-state">
                Say hello to players near you...
            </div>
        {:else}
            {#each messages as msg (msg.id)}
                <div class="message-row">
                    <span class="sender" class:self={msg.isSelf}>
                        {msg.senderName}:
                    </span>
                    <span class="message-text">{msg.text}</span>
                </div>
            {/each}
        {/if}
    </div>

    <form
        class="chat-form"
        onsubmit={(e) => {
            e.preventDefault();
            sendMessage();
        }}
    >
        <input
            type="text"
            bind:this={inputEl}
            placeholder="Message nearby..."
            bind:value={draft}
            onkeydown={handleKeyDown}
            onfocus={() => onInputFocusChange?.(true)}
            onblur={() => onInputFocusChange?.(false)}
            maxlength="300"
        />
        <button type="submit" disabled={!draft.trim()}>Send</button>
    </form>
</aside>

<style>
    .chat-panel {
        position: absolute;
        top: 16px;
        right: 16px;
        width: min(320px, calc(100% - 32px));
        height: min(400px, calc(100% - 32px));
        z-index: 600;

        display: flex;
        flex-direction: column;
        border-radius: 14px;
        background: rgba(15, 23, 42, 0.88);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(56, 189, 248, 0.35);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
        color: #f8fafc;
        overflow: visible;
        pointer-events: auto;
    }

    .chat-header {
        padding: 12px 14px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.2);
        background: rgba(2, 6, 23, 0.45);
        border-radius: 14px 14px 0 0;
    }

    .room-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        font-weight: 600;
        color: #e2e8f0;
        line-height: 1.4;
    }

    .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
        background: #22c55e;
        box-shadow: 0 0 8px rgba(34, 197, 94, 0.8);
    }

    .participants-text {
        position: relative;
        min-width: 0;
        word-break: break-word;
    }

    .more-wrap {
        position: relative;
        display: inline-block;
    }

    .more-badge {
        background: none;
        border: 0;
        padding: 0;
        font: inherit;
        color: #38bdf8;
        text-decoration: underline;
        text-decoration-style: dotted;
        text-underline-offset: 3px;
        cursor: pointer;
    }

    .names-popover {
        position: absolute;
        top: calc(100% + 6px);
        right: 0;
        min-width: 150px;
        max-width: 220px;
        max-height: 180px;
        overflow-y: auto;
        padding: 8px 10px;
        border-radius: 8px;
        background: rgba(2, 6, 23, 0.96);
        border: 1px solid rgba(56, 189, 248, 0.45);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.65);
        z-index: 700;
        display: none;
        flex-direction: column;
        gap: 4px;
    }

    .more-wrap:hover .names-popover,
    .more-wrap:focus-within .names-popover {
        display: flex;
    }

    .popover-name {
        font-size: 12px;
        font-weight: 500;
        color: #f1f5f9;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .chat-messages {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .empty-state {
        margin: auto;
        text-align: center;
        color: #94a3b8;
        font-size: 13px;
    }

    .message-row {
        font-size: 13px;
        line-height: 1.45;
        word-break: break-word;
        color: #e2e8f0;
    }

    .sender {
        font-weight: 700;
        color: #a78bfa;
        margin-right: 4px;
    }

    .sender.self {
        color: #38bdf8;
    }

    .message-text {
        color: #f8fafc;
    }

    .chat-form {
        display: flex;
        gap: 8px;
        padding: 10px 12px;
        border-top: 1px solid rgba(148, 163, 184, 0.2);
        background: rgba(2, 6, 23, 0.45);
        border-radius: 0 0 14px 14px;
    }

    .chat-form input {
        flex: 1;
        min-width: 0;
        padding: 8px 10px;
        border-radius: 8px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(15, 23, 42, 0.9);
        color: #f8fafc;
        font-size: 13px;
        outline: none;
    }

    .chat-form input:focus {
        border-color: #38bdf8;
    }

    .chat-form button {
        padding: 8px 14px;
        border: 0;
        border-radius: 8px;
        background: linear-gradient(90deg, #06b6d4, #8b5cf6);
        color: #ffffff;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        flex-shrink: 0;
    }

    .chat-form button:disabled {
        opacity: 0.45;
        cursor: not-allowed;
    }

    @media (max-width: 800px), (max-height: 520px) {
        .chat-panel {
            top: 10px;
            right: 10px;
            width: min(260px, 44vw);
            height: min(240px, calc(100% - 20px));
        }
    }
</style>
