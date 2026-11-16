export const PRESENTATION_FONTS = ["Noto Sans CJK SC", "Noto Serif CJK SC", "Noto Sans Mono CJK SC"];
export const assetKey = element => `${element.assetId ? "media" : "attachment"}:${element.assetId || element.attachmentId}`;
export function constrainElement(element, patch) {
    const next = { ...element, ...patch };
    next.width = Math.max(1, Math.min(1280, Number(next.width) || 1));
    next.height = Math.max(1, Math.min(720, Number(next.height) || 1));
    next.x = Math.max(0, Math.min(1280 - next.width, Number(next.x) || 0));
    next.y = Math.max(0, Math.min(720 - next.height, Number(next.y) || 0));
    return next;
}
export function canvasHistory(state, action) {
    if (action.type === "undo") return state.past.length ? { past: state.past.slice(0,-1), present: state.past.at(-1), future: [state.present,...state.future] } : state;
    if (action.type === "redo") return state.future.length ? { past: [...state.past,state.present], present: state.future[0], future: state.future.slice(1) } : state;
    if (JSON.stringify(state.present) === JSON.stringify(action.slide)) return state;
    return { past: [...state.past,state.present].slice(-50), present: action.slide, future: [] };
}
