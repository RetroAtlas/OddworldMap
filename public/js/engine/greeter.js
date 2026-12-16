import { onEndOfLine, tlvAt } from "./collide.js";
import {
  BRAINS,
  SOUNDS,
  SPAWN_FRAME,
  STARTS,
  randomRange,
  scaleOf,
  sound,
  standOn,
  voiced,
  wall,
} from "./patrolkit.js";

// ---- Greeter: rolls its beat at three units a tick, turns at bounds, stopper,
// walls and edges, stops to speak, and sweeps its laser across its path. The
// body, the flare and the laser are three records running one brain.
const GREETER_SWEEP = 75;

// a Greeter's words, at the two sides the Slig's speech routine hands the player on its own screen
const said = (word, side, half) => ({
  game: "AE",
  object: "Greeter",
  routine: "sligspeak",
  word,
  given: { volume: 100, pitch: 700 },
  effect: `sligspeak/${word}`,
  left: side,
  right: side,
  pitch: 700,
  ...(word > 0 && { reads: { "w[0x8007e3f8]": word } }),
  ...(half && { half }),
});
// its wheel's squeak, by the call by the camera from its own point
const squeak = (half) => ({
  game: "AE",
  object: "Greeter",
  routine: "camera",
  effect: "WheelSqueak",
  volume: 10,
  pitch: [-1, 1],
  ...(half && { half }),
});
// its laser's blip at an end of its sweep, by its detector's call by the camera from its own point
const blip = (half) => ({
  game: "AE",
  object: "Greeter",
  routine: "camera",
  effect: "MenuNavigation",
  volume: 0,
  pitch: 0,
  ...(half && { half }),
});
SOUNDS.greeter = {
  ...Object.fromEntries(
    [0, 1, 2, 3].flatMap((word) => [
      [`${word}`, said(word, 100)],
      [`${word} behind`, said(word, 66, true)],
    ]),
  ),
  squeak: squeak(),
  "squeak behind": squeak(true),
  blip: blip(),
  "blip behind": blip(true),
};

STARTS.greeter = (st, r) => {
  standOn(st, st.w.spawn.x, st.w.spawn.y, 24);
  st.part = st.p.part;
  if (st.part !== "body") st.show = r.anim;
  st.right = st.p.flip; // FlipX: set means rolling toward +x
  st.cur = "Greeter_Moving";
  st.body = "Greeter_Moving";
  st.state = "patrol";
  st.speakT = SPAWN_FRAME + randomRange(st, () => st.dice[st.seed++ & 255], 70, 210);
  st.turnT = 0; // the frame of its last turn, which nothing sets until it turns
  st.laserX = st.x;
  st.sweep = "right";
  st.sweepT = 0;
};

function greeterTurn(st, now) {
  st.state = "turn";
  st.turnT = now;
  st.velx = 0;
  st.body = "Greeter_Turn";
}

BRAINS.greeter = (st, now, rnd) => {
  if (st.line === null) return;
  const s = scaleOf(st);
  if (st.state === "patrol") {
    if (st.part === "body" && (now - st.turnT) % 14 === 0)
      sound(st, voiced(st), SOUNDS.greeter[`squeak${s < 1 ? " behind" : ""}`]);
    st.velx = st.right ? 3 * s : -3 * s;
    st.body = "Greeter_Moving";
    if (now > st.speakT) {
      st.state = "speak";
      st.velx = 0;
      st.body = "Greeter_Speak";
      if (st.part === "body")
        sound(st, voiced(st), SOUNDS.greeter[`${now & 3}${s < 1 ? " behind" : ""}`]);
    }
  } else if (st.state === "speak") {
    if (st.m.last) {
      st.state = "patrol";
      st.body = "Greeter_Moving";
      st.speakT = now + randomRange(st, rnd, 160, 200);
    }
  } else if (st.m.last) {
    st.state = "patrol";
    st.body = "Greeter_Moving";
    st.right = !st.right;
  }
  if (st.velx !== 0) {
    const px = st.x + 4 * st.velx;
    const at = (name) => tlvAt(st.w.tlvs, px, st.y, px, st.y, name);
    if (
      (!st.right && at("ScrabLeftBound")) ||
      (st.right && at("ScrabRightBound")) ||
      at("EnemyStopper")
    )
      greeterTurn(st, now);
    else if (
      (st.right && onEndOfLine(st.w.game, st.w.lines, st.x, st.y, st.w.half, false, 1)) ||
      wall(st, 40 * s, st.velx * 3) ||
      (!st.right && onEndOfLine(st.w.game, st.w.lines, st.x, st.y, st.w.half, true, 1))
    )
      greeterTurn(st, now);
    st.x += st.velx;
  }
  // the laser rides along and sweeps two units a tick between the ends of
  // its reach, waiting fifteen ticks at each
  st.laserX += st.velx;
  const x1 = st.x - GREETER_SWEEP * s,
    x2 = st.x + GREETER_SWEEP * s;
  const blips = () =>
    st.part === "flare" && sound(st, voiced(st), SOUNDS.greeter[`blip${s < 1 ? " behind" : ""}`]);
  switch (st.sweep) {
    case "right":
      if (st.laserX >= x2) {
        st.sweep = "waitLeft";
        st.sweepT = now + 15;
        blips();
      } else st.laserX += 2;
      break;
    case "waitLeft":
      if (now > st.sweepT) st.sweep = "left";
      break;
    case "left":
      if (st.laserX <= x1) {
        st.sweep = "waitRight";
        st.sweepT = now + 15;
        blips();
      } else st.laserX -= 2;
      break;
    case "waitRight":
      if (now > st.sweepT) st.sweep = "right";
  }
  st.cur = st.body;
  if (st.part === "body") st.flip = st.right;
  st.dx = (st.part === "laser" ? st.laserX : st.x) - st.x0;
};
