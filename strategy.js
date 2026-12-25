import { legal, score, value } from "./game.js";
// Dealer columns 2 through A. Ranges below are inclusive.
export function advice(s) {
  let options = legal(s),
    c = s.hands[s.i].cards,
    d = value(s.dealer[0]),
    { n, soft } = score(c);
  if (d === 1) d = 11;
  let { decks, h17, das } = s.rules,
    one = decks === 1,
    few = decks <= 2;
  let pair = c.length === 2 && value(c[0]) === value(c[1]) ? value(c[0]) : 0;
  let can = (a) => options.includes(a),
    between = (a, b) => d >= a && d <= b;
  let title =
    (soft ? "Soft " : "Hard ") + n + " against " + (d === 11 ? "an ace" : d);
  let move = (a, why) => ({ a, why: title + ". " + why });
  if (s.phase === "insurance")
    return {
      a: "Decline",
      why: "Insurance pays 2 to 1. Under basic strategy the chance of a ten underneath is below the break-even third.",
    };
  let split =
    can("Split") &&
    {
      1: true,
      2: between(das ? 2 : 4, 7),
      3: between(das ? 2 : 4, one && das ? 8 : 7),
      4: das && between(one ? 4 : 5, 6),
      6: between(das || one ? 2 : 3, few && das ? 7 : 6),
      7: between(2, few && das ? 8 : 7),
      8: true,
      9: between(2, 6) || between(8, 9),
    }[pair];
  if (
    can("Surrender") &&
    !soft &&
    ((n === 16 &&
      (!split || (d === 11 && h17 && !one)) &&
      (between(10, 11) || (d === 9 && !one))) ||
      (n === 15 && ((d === 10 && !one) || (h17 && d === 11))) ||
      (n === 17 && h17 && d === 11))
  )
    return move(
      "Surrender",
      "Giving up half the stake costs less on average than playing this hand out.",
    );
  if (split)
    return move(
      "Split",
      pair === 1
        ? "Two aces give you two chances to start with 11."
        : "Playing two separate " +
            pair +
            "s has a higher expected return than keeping the pair.",
    );
  let dbl = soft
    ? (n === 19 && ((one && d === 6) || (h17 && d === 6))) ||
      (n === 18 && between(h17 && !one ? 2 : 3, 6)) ||
      (n === 17 && between(few ? 2 : 3, 6)) ||
      (between(one ? 4 : 5, 6) && n >= 13 && n <= 14) ||
      (between(4, 6) && n >= 15 && n <= 16)
    : (n === 11 && (few || h17 || d !== 11)) ||
      (n === 10 && d <= 9) ||
      (n === 9 && between(few ? 2 : 3, 6)) ||
      (one && n === 8 && between(5, 6));
  if (dbl && can("Double"))
    return move(
      "Double",
      "The next card is favorable enough to justify doubling your stake for one draw.",
    );
  let stand = soft
    ? n >= 19 || (n === 18 && (d <= 8 || (one && !h17 && d === 11)))
    : n >= 17 ||
      (n >= 13 && d <= 6) ||
      (n === 12 && between(4, 6)) ||
      (one && pair === 7 && d === 10);
  let prefix = dbl ? "Doubling is unavailable. " : "";
  return stand
    ? move(
        "Stand",
        prefix +
          (n >= 17
            ? "Keeping this total beats drawing another card on average."
            : "The dealer must draw on weak totals. Let the dealer risk busting."),
      )
    : move(
        "Hit",
        prefix +
          (soft
            ? "Your ace can drop to 1, so one more card cannot bust you."
            : n <= 11
              ? "You can improve without risking a bust."
              : "Standing loses more on average than taking the risk of another card."),
      );
}
