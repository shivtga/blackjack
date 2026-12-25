const all = (selector) => [...document.querySelectorAll(selector)];
function center(el) {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}
export function snapshot(action) {
  const trigger = all("footer button").find((el) => el.dataset.a === action);
  return {
    action,
    origin: trigger && center(trigger),
    phase: document.body.dataset.phase,
    cards: all(".card").map((el) => ({
      id: el.ariaLabel || el.getAttribute("aria-label"),
      position: center(el),
    })),
    notice: document.querySelector("#notice").textContent,
  };
}

export function animateTable(before, duration, sound) {
  const phase = document.body.dataset.phase;
  const opening = before.action === "Deal";
  const shoe = center(document.querySelector(".shoe"));
  function slide(el, origin, delay = 0, angle = 0) {
    if (!duration || !el) return;
    const [x, y] = center(el);
    el.animate(
      [
        {
          transform:
            "translate(" +
            (origin[0] - x) +
            "px," +
            (origin[1] - y) +
            "px) rotate(" +
            angle +
            "deg)",
        },
        { transform: "none" },
      ],
      {
        duration,
        delay,
        easing: "cubic-bezier(.19,.78,.22,1)",
        fill: "backwards",
      },
    );
  }
  function enter(el) {
    if (!duration || !el) return;
    el.animate(
      [
        { opacity: 0, translate: "0 15px" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration, easing: "ease-out" },
    );
  }
  if (before.phase && before.phase !== phase)
    all("footer button").forEach(enter);
  const notice = document.querySelector("#notice");
  if (notice.textContent !== before.notice) enter(notice);
  if (phase === "bet") {
    if (before.origin && before.phase === "bet" && before.action !== "Undo")
      slide(document.querySelector(".center .chip"), before.origin, 0, -30);
    return;
  }
  let draws = 0;
  all(".card").forEach((card, i) => {
    const id = card.getAttribute("aria-label");
    const reveal = !opening && card.classList.contains("flip");
    const index =
      opening || reveal ? -1 : before.cards.findIndex((c) => c.id === id);
    if (index >= 0) {
      slide(card, before.cards.splice(index, 1)[0].position);
    } else if (reveal) {
      sound("flip");
      if (duration)
        card.animate(
          [
            { transform: "perspective(500px) rotateY(92deg)" },
            { transform: "none" },
          ],
          { duration, easing: "ease-out" },
        );
    } else if (before.phase) {
      const wait = (opening ? [1, 3, 0, 2][i] : draws++) * duration * 0.32;
      slide(card, shoe, wait, 19);
      if (!duration && (opening ? i > 0 : draws > 1)) return;
      sound("cards", wait);
    }
  });
}
