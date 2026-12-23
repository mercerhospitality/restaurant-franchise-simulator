# Restaurant Franchise Simulator

**Play:** https://mercerhospitality.github.io/restaurant-franchise-simulator/

A Mercer Hospitality game. Pick one of six invented restaurant brands, choose a market and a deal, then run it month by month for five years.

Brands: Pelican Taco Stand, Double Dune Burgers, Little Wave Sushi, Rusty Gull Seafood, The Velvet Cork (wine bar) and Last Call Lou's (dive bar). All of them are made up, and so is every number. Nothing here comes from a real restaurant's books.

| File | What it is |
|---|---|
| `data.js` | Markets, deals, brands and base costs |
| `menu.js` | A menu and ingredient list for each brand |
| `engine.js` | Month-by-month economics and events |
| `ui.js` | Game screens, sound and music |
| `world.js` | 3D street and storefronts (three.js r128, bundled in `vendor/`) |
| `music/` | Background songs, made in Suno |

To add a brand, add an entry to `BRANDS` in `data.js`, a menu with the same id in `menu.js`, and optionally a rooftop piece in `roofProp` in `world.js`.

To run it, serve the folder with any static web server and open `index.html`.
