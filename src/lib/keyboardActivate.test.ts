import { describe, expect, it, vi } from "vitest";
import { activateOnKeyDown } from "./keyboardActivate";

function fire(key: string, target: object = {}, currentTarget: object = target) {
  const preventDefault = vi.fn();
  return { event: { key, target, currentTarget, preventDefault } as never, preventDefault };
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

  it("ne réagit que lorsque la touche est pressée sur l'élément lui-même", () => {
    const childActivate = vi.fn();
    const { event: childEvent, preventDefault: childPreventDefault } = fire("Enter", {}, {});

    activateOnKeyDown(childActivate)(childEvent);

    expect(childActivate).not.toHaveBeenCalled();
    expect(childPreventDefault).not.toHaveBeenCalled();

    const ownActivate = vi.fn();
    const { event: ownEvent, preventDefault: ownPreventDefault } = fire(" ");

    activateOnKeyDown(ownActivate)(ownEvent);

    expect(ownActivate).toHaveBeenCalledOnce();
    expect(ownPreventDefault).toHaveBeenCalledOnce();
  });

  it("ignore les autres touches", () => {
    const onActivate = vi.fn();
    const { event, preventDefault } = fire("a");

    activateOnKeyDown(onActivate)(event);

    expect(onActivate).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
