// Shared UI motion helpers (premium-motion standard): one set of easings and durations,
// interruptible Web Animations, and everything skipped when reduced motion is on.
export const EASE = {
  out: "cubic-bezier(.22,1,.36,1)",
  in: "cubic-bezier(.55,0,1,.45)",
  inout: "cubic-bezier(.65,0,.35,1)",
  spring: "cubic-bezier(.34,1.56,.64,1)",
};
export const DUR = { instant: 90, fast: 160, base: 240, slow: 420, page: 600 };

// Either the system setting or the game's own "Reduce motion" switch (class on <html>).
export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduce-motion");

/** Runs a Web Animation after cancelling any running one on the element. Returns null when motion is reduced. */
export function anim(el, keyframes, opts) {
  if (!el) return null;
  el.getAnimations().forEach((a) => a.cancel());
  if (reduced()) return null;
  return el.animate(keyframes, opts);
}

// Squash & stretch for primary buttons: squash on press, spring back on release.
export function squash(el) {
  el.addEventListener("pointerdown", () => anim(el, [{ transform: "none" }, { transform: "scale(1.04, .9)" }], { duration: DUR.instant, easing: EASE.out, fill: "forwards" }));
  const release = () => {
    if (!el.getAnimations().length) return;
    anim(el, [{ transform: "scale(1.04, .9)" }, { transform: "scale(.97, 1.05)" }, { transform: "none" }], { duration: DUR.slow, easing: EASE.spring });
  };
  el.addEventListener("pointerup", release);
  el.addEventListener("pointerleave", release);
  el.addEventListener("pointercancel", release);
}

// Children of a panel follow it in, one after another (follow-through).
export function stagger(items, delay = 50) {
  [...items].forEach((item, i) =>
    anim(item, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "translateY(-2px)", offset: 0.7 }, { opacity: 1, transform: "none" }], {
      duration: DUR.slow,
      delay: 120 + i * delay,
      easing: EASE.out,
      fill: "backwards",
    }),
  );
}

// One-off horizontal shake for an invalid field.
export function shake(el) {
  return anim(el, [{ transform: "none" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(3px)" }, { transform: "none" }], { duration: 260, easing: EASE.out });
}

// Celebration: the content of `host` pops in, a ring expands and a few sparks fly out of it.
// `host` must be positioned (position: relative); the effects are added inside it.
export function celebrate(host) {
  const target = host.firstElementChild || host;
  anim(target, [{ transform: "scale(0)" }, { transform: "scale(1.3)", offset: 0.45 }, { transform: "scale(.92)", offset: 0.75 }, { transform: "none" }], { duration: 500, easing: EASE.out });
  if (reduced()) return;
  const fx = (cls, keyframes) => {
    const node = document.createElement("span");
    node.className = cls;
    host.append(node);
    const a = node.animate(keyframes, { duration: 550, easing: EASE.out });
    a.finished.then(() => node.remove(), () => node.remove());
  };
  fx("burst-ring", [{ transform: "translate(-50%,-50%) scale(.6)", opacity: 0.9 }, { transform: "translate(-50%,-50%) scale(1.7)", opacity: 0 }]);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const d = 70 + (i % 2) * 14;
    fx("burst-spark", [
      { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px), calc(-50% + ${Math.sin(ang) * d}px)) scale(.3)`, opacity: 0 },
    ]);
  }
}
