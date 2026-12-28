import { describe, expect, it, vi } from "vitest";
import { activateOnKeyDown } from "./keyboardActivate";

function fire(key: string) {
  const preventDefault = vi.fn();
  return { event: { key, preventDefault } as never, preventDefault };
}

describe("activateOnKeyDown", () => {
  it("active avec Entrée et empêche la page de défiler", () => {
    const onActivate = vi.fn();
    const { event, preventDefault } = fire("Enter");

    activateOnKeyDown(onActivate)(event);

    expect(onActivate).toHaveBeenCalledOnce();
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it("active avec Espace", () => {
    const onActivate = vi.fn();
    const { event } = fire(" ");

    activateOnKeyDown(onActivate)(event);

    expect(onActivate).toHaveBeenCalledOnce();
  });

  it("ignore les autres touches", () => {
    const onActivate = vi.fn();
    const { event, preventDefault } = fire("a");

    activateOnKeyDown(onActivate)(event);

    expect(onActivate).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
