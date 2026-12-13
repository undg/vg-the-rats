# Sound effects

All players hear the same server-triggered sounds. Catch events and occasional meows are sent once to everyone in the level; ongoing sounds follow authoritative server state. Clients adjust volume using distance from the player's rat, or from the camera for a spectator, with a minimum volume so distant sounds remain audible. Network latency and browser audio restrictions can affect playback timing.

Place assets in `public/sounds/` using the exact names below. Use Ogg Vorbis, mono, with no music or long silence. `-once` files play once per event; `-loop` files need clean, seamless loop points and should sustain naturally for an arbitrary duration. Suggested durations are guidelines, not strict requirements.

| Filename | Use | Suggested sound |
| --- | --- | --- |
| `cat-catches-rat-once.ogg` | Cat catches rat | Short playful catch, about 0.3–1 second |
| `human-catches-rat-once.ogg` | Child catches rat | Different playful catch, about 0.3–1 second |
| `human-catches-cat-once.ogg` | Child catches cat | Different playful catch, about 0.3–1 second |
| `cat-meow-once.ogg` | Occasional server-timed cat meow | One meow, about 0.5–2 seconds |
| `cat-notices-rat-once.ogg` | Cat begins chasing a reachable rat near milk or on a sofa or cat bed | Short alert or surprised cat sound, about 0.3–1 second |
| `rat-caged-once.ogg` | Cat puts a rat in the cage | Short cage door or playful capture sound, about 0.3–1 second |
| `rat-escapes-once.ogg` | Rat solves its final cage puzzle and escapes onto the roof | Short escape or success sound, about 0.3–1 second |
| `rat-footsteps-loop.ogg` | While a rat moves | Light, repeating footsteps, about 1–3 seconds |
| `cat-sleeping-loop.ogg` | While a cat sleeps on a sofa or bed | Soft snoring or breathing, about 2–5 seconds |
| `cat-drinking-loop.ogg` | While a cat drinks milk | Repeating lapping, about 1–3 seconds |
| `rat-drinking-loop.ogg` | While a rat drinks milk | Smaller, distinct lapping, about 1–3 seconds |

## Playback

The server sends catch events, sounds an alert once when the cat begins pursuing a reachable priority rat, and schedules a meow every 10–30 seconds while the level is running. The alert resets when the cat stops pursuing priority rats; changing between priority targets does not repeat it. It sends active loops in each world update, including to reconnecting players. Footsteps follow actual rat movement on the floor or raised surfaces. A stationary free rat near a milk bowl makes the drinking sound; this is a sound cue, not a separate gameplay activity. Cat sleeping and drinking use its server-controlled resting activity. Loops stop when the activity ends, editing pauses the game, the level resets, or the connection drops.

Missing or unreadable files produce a browser console warning. Browsers may block playback until the player interacts with the page. The volume falloff and sounds need a playtest. Spectator mode does not exist yet; playback falls back to camera position when no player mesh is present.
