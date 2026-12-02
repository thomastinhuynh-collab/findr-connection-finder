/** Keyboard bounds are layout-viewport coordinates; never subtract them twice. */
export function conversationViewport(
  layoutHeight: number,
  visualHeight: number,
  visualTop: number,
  keyboardTop?: number,
) {
  const top = Math.max(0, visualTop);
  const bottom = Math.min(top + visualHeight, keyboardTop && keyboardTop > 0 ? keyboardTop : Infinity);
  return { top, height: Math.max(0, bottom - top), keyboardOpen: layoutHeight - visualHeight > 120 || (keyboardTop !== undefined && keyboardTop > 0 && keyboardTop < layoutHeight) };
}