// The brains the game runs without a player, and the one that answers Abe's
// chant, ported from the decomp or read off the PlayStation's overlays: each a
// sub-state machine over the engine's frame counter, rolling the game's own
// dice (its 256-byte table, walked from a seed), and the motions that chain one
// animation into the next at its last frame. A step is one engine tick: the
// brain, then the motion of whatever it left current, with the last-frame flag
// the previous tick's animation step left behind; the clock steps them.
// No DOM, so it stays importable in bare Node.

// the registry: every brain module, and the tables they fill
export { BRAINS, MOTIONS, SOUNDS, SPAWN_FRAME, STARTS } from "./patrolkit.js";
export { stepEffects } from "./effects.js";
import "./idlebrains.js";
import "./slog.js";
import "./slig.js";
import "./scrab.js";
import "./fleech.js";
import "./movingbomb.js";
import "./slurg.js";
import "./greeter.js";
import "./bat.js";
import "./glukkon.js";
import "./flyingslig.js";
import "./fallingitem.js";
import "./hintfly.js";
import "./lcd.js";
import "./well.js";
import "./sack.js";
import "./bees.js";
import "./passwordmudokon.js";
import "./alarm.js";
import "./webflare.js";
import "./slaplock.js";
import "./torturedmudokon.js";
import "./star.js";
import "./hoist.js";
