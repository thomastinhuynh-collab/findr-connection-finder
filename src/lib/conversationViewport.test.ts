import { describe, expect, it } from "vitest";
import { conversationViewport } from "./conversationViewport";

describe("conversation stays above the phone keyboard", () => {
  it("uses the reduced visual viewport on Android", () => {
    expect(conversationViewport(844, 420, 0)).toEqual({ top: 0, height: 420, keyboardOpen: true });
  });
  it("accounts for a panned visual viewport", () => {
    expect(conversationViewport(844, 420, 100)).toEqual({ top: 100, height: 420, keyboardOpen: true });
  });
  it("handles a keyboard overlay without a visual viewport resize", () => {
    expect(conversationViewport(844, 844, 0, 420)).toEqual({ top: 0, height: 420, keyboardOpen: true });
  });
  it("does not subtract a keyboard twice", () => {
    expect(conversationViewport(844, 420, 100, 520)).toEqual({ top: 100, height: 420, keyboardOpen: true });
  });
  it("restores the conversation after the keyboard closes", () => {
    expect(conversationViewport(844, 844, 0, 0)).toEqual({ top: 0, height: 844, keyboardOpen: false });
  });
});