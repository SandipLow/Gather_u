<script lang="ts">
    import { fade } from "svelte/transition";
    import { guideTextStore } from "../lib/utils";

    interface Props {
        text?: string;
        position?: string;
        font?: string;
    }

    let { text, position, font }: Props = $props();

    const KNOWN_POSITIONS = new Set([
        "bottom",
        "top",
        "center",
        "bottom-left",
        "bottom-right",
        "top-left",
        "top-right",
    ]);

    const activeText = $derived(text ?? $guideTextStore.text);
    const activePosition = $derived.by(() => {
        const raw = (position ?? $guideTextStore.position).trim().toLowerCase();
        return KNOWN_POSITIONS.has(raw) ? raw : "bottom";
    });
    const activeFont = $derived(font ?? $guideTextStore.font);
</script>

{#if activeText}
    <div
        class={`guide-text pos-${activePosition}`}
        style:font-family={`"${activeFont}", "Pixelify Sans", sans-serif`}
        role="status"
        aria-live="polite"
        transition:fade={{ duration: 120 }}
    >
        <span>{activeText}</span>
    </div>
{/if}

<style>
    .guide-text {
        position: absolute;
        z-index: 500;
        pointer-events: none;
        user-select: none;
        -webkit-user-select: none;

        padding: 8px 18px;
        border-radius: 8px;
        background: rgba(15, 23, 42, 0.85);
        border: 1.5px solid rgba(56, 189, 248, 0.55);
        box-shadow:
            0 6px 20px rgba(0, 0, 0, 0.55),
            0 0 12px rgba(56, 189, 248, 0.2);

        color: #f8fafc;
        font-size: 20px;
        font-weight: 500;
        letter-spacing: 0.04em;
        line-height: 1.25;
        text-shadow: 0 2px 4px rgba(0, 0, 0, 0.85);
        white-space: nowrap;
    }

    .pos-bottom {
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
    }

    .pos-top {
        top: 24px;
        left: 50%;
        transform: translateX(-50%);
    }

    .pos-center {
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
    }

    .pos-bottom-left {
        bottom: 24px;
        left: 24px;
    }

    .pos-bottom-right {
        bottom: 24px;
        right: 24px;
    }

    .pos-top-left {
        top: 24px;
        left: 24px;
    }

    .pos-top-right {
        top: 24px;
        right: 24px;
    }
</style>
