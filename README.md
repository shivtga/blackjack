# Velvet 21

A static, virtual-chip blackjack table. Serve this directory with `python3 -m http.server 8000` and open the server in a modern browser. ES modules require HTTP or HTTPS. No package installation or build is needed.

Run `node --test test.mjs` with Node 22 or newer for engine and strategy checks. Deploy the repository root as a static site on GitHub Pages, Netlify or Vercel. Keep index.html, style.css, noise.svg and all .js files together. All asset paths are relative.

## At the table

The opening $100 is a suggested wager. Clear it to start from zero. Chip selections add to the current stake. All-In uses the largest whole-dollar wager allowed by the table and available balance. The bankroll is debited on Deal. Enter deals or advances from a result. H hits, S stands, D doubles, P splits and R surrenders. Focused controls also accept keyboard activation.

Classic and Trainer share a $10,000 bankroll. Practice has unlimited chips within table limits. Practice decisions count toward training accuracy but do not affect financial or hand statistics. Session change starts at page load. Settings, statistics, shoe and unfinished hands stay in localStorage on this browser and origin. Clearing site data clears progress. Use one tab at a time.

The dealer peeks for a natural before player actions, after the insurance decision when applicable. Insurance costs half the main bet and pays 2:1. Late surrender returns half. Equal ten-value cards can split. Split aces receive one additional card each, with no resplitting aces. Split 21 pays even money. The shoe reshuffles between hands at 75% penetration or when fewer than 18 cards remain.

The assistant uses total-dependent basic strategy with separate pair, soft, hard and surrender decisions. It ignores hidden cards and does not count cards or optimize for the exact remaining shoe. Accuracy measures agreement with the assistant. Settings changes to rules take effect at the next betting phase. Fullscreen depends on browser support.

## Table voices

Settings → Audio has separate Dealer voice and Player voice switches. Both start enabled, follow master volume and mute, and use the browser's English text-to-speech voices. Voice quality and availability vary by device. Some system voices require a connection. With one voice the two roles use different pitch and pacing. The game remains playable without speech support.
