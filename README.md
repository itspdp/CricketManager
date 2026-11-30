# CricPulse OS

Open-source, zero-cost, multi-tenant Cricket Tournament Management, Live Virtual Auction, Event-Sourced Ball-by-Ball Scorer, Player/Match Statistics & OBS Live Score API — built in **Material 3 Expressive**.

## Modules Included
- **Tournament Hub & Rules Engine**: Multi-tenant slug/domain routing, dynamic M3 color palette derived from a single Brand Seed Hex, ICC-standard NRR Points Table, and live match ticker.
- **Player Registration & Zero-Fee UPI Desk**: Client-side WebP photo compressor (<25 KB), pure-JS scannable UPI QR code generator, 12-digit UTR duplicate blocker, approval queue, one-tap `wa.me` confirmations, and PNG Player ID Card exporter.
- **Live Virtual-Point Auction Suite**: Enforced Maximum Safe Bid guardrail, dynamic bid slabs, 4 synchronized real-time views (Control Desk, Hall Projector TV, Team Owner Companion, Public Board), Web Audio sound effects, and PNG SOLD poster exporter.
- **Fixtures & Event-Sourced Ball-by-Ball Scorer**: Berger round-robin/group fixture generator, Toss & Playing XI setup, Scoped Scorer PIN, pure deterministic ball reducer (Wides, No-Balls + Free Hit carryover, Byes, Leg-Byes, Overthrows, all dismissals, unlimited Undo), IndexedDB offline queue, Daylight high-contrast mode, keyboard shortcuts, and SVG Manhattan & Worm charts.
- **Player, Match & Career Analytics**: Orange Cap, Purple Cap, MVP formula rankings, Most Sixes, Best Economy, Highest Strike Rate, Fielding leaders, and deep Player Profile modals.
- **OBS Studio Broadcast Suite**: Cloudflare Edge-cached `/api/v1/live/:matchId` JSON API + Transparent 1920x1080 OBS Browser Sources (`obs.html` Ticker, Pop-up Cards, Auction Strip) controlled remotely via the Broadcaster Director Bar.

## How to Use

Download as Zip and EXtract it.
Run python ```local_server.py``` in cmd or powershell
Open ```http://localhost:8080/``` in a browser

You can also use (not tested yet) -
npm install
npm run dev
npm test

All APIs will be visible on the App itself.
