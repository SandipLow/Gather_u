import { writable } from "svelte/store";

export type GuideTextPosition =
    | "bottom"
    | "top"
    | "center"
    | "bottom-left"
    | "bottom-right"
    | "top-left"
    | "top-right"
    | (string & {});

export interface GuideTextState {
    text: string;
    position: GuideTextPosition;
    font: string;
}

const DEFAULT_FONT = "Pixelify Sans";

export const guideTextStore = writable<GuideTextState>({
    text: "",
    position: "bottom",
    font: DEFAULT_FONT,
});

function resolveFontFamily(font: string): string {
    const normalized = font.trim().toLowerCase();
    if (!normalized || normalized === "pixel sans" || normalized === "pixelify sans") {
        return DEFAULT_FONT;
    }
    return font;
}

/**
 * Displays a guide text overlay at the specified position, or hides it when text is empty.
 */
export function displayGuideText(
    text: string,
    position: string = "bottom",
    font: string = "Pixel Sans"
): void {
    const resolvedFont = resolveFontFamily(font);

    guideTextStore.update((current) => {
        if (
            current.text === text &&
            current.position === position &&
            current.font === resolvedFont
        ) {
            return current;
        }

        return {
            text,
            position,
            font: resolvedFont,
        };
    });
}
