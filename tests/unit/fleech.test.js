import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveEffects, resolveRecord, resolveSounds } from "../../public/js/engine/motion.js";
import { PATROL_ANIMS, anim, cries, tlv, walker, world } from "./creatures.js";

// a fleech on its grid, on a floor to as far as is given with a wall where one is, or on the lines
// given, one that goes to sleep with the anger its increaser leaves it, drawn its stack's offset across,
// at the place given, or built at a height with whatever floor a probe 24 units down from it finds
const crawler = ({
  range = 0,
  half = false,
  flip = false,
  floor = 1000,
  wall = 0,
  lines,
  links = null,
  objects = [],
  increaser = 0,
  off = [0, 0],
  at,
  over,
} = {}) => {
  const x = at ?? (half ? 511 : 512);
  const laid = lines ?? [[0, 100, floor, 100, half ? 4 : 0]];
  if (wall) laid.push([wall, 40, wall, 100, half ? 5 : 1]);
  const p = { goesToSleep: increaser > 0, increaser: increaser || 4, range, off };
  const r = walker(
    "Fleech_Idle",
    "fleech",
    p,
    { ...world("AE", laid, objects, { x, y: over ?? 90 }, half), links },
    x + off[0],
    over ?? 100,
    flip,
  );
  return { ...r, cycle: { ...r.cycle, game: "AE" } };
};
// sevens, which start no turn and no cry, but for the dice given by their places
const ANIMS = {
  ...PATROL_ANIMS,
  Fleech_Unused: anim(5, 8, true),
  Fleech_Sleeping: anim(8, 4, true),
  Fleech_Fall: anim(17, 1, true, 3),
  Fleech_Land: anim(11, 1, false),
};
const sevens = (at = {}, anims = ANIMS) => ({
  anims,
  dice: Object.assign(new Array(256).fill(7), at),
});
// a wait of two updates, then a crawl set off at tick 4 for a far target, whose loops find frame 4 at
// ticks 9, 16 and 23
const FAR = { 0: 2, 1: 45, 2: 200, 3: 9, 4: 250, 5: 40, 6: 250, 7: 40 };
// the same crawl with the byte given for its target
const aimed = (byte, anims) => sevens({ ...FAR, 6: byte }, anims);
// a walker's changes of motion and facing through so many ticks, each by its tick and where it
// stands to six places, and where it stands at a tick
const place = (r, t, set) => Math.round(resolveRecord(r, set, t).x * 1e6) / 1e6;
const walk = (r, to, set = sevens(FAR)) => {
  const out = [];
  let was = null;
  for (let t = 1; t <= to; t++) {
    const s = resolveRecord(r, set, t);
    const now = `${s.name}${s.flip}`;
    if (now !== was)
      out.push(
        `${t}:${s.name.replace(/^[A-Za-z]+_/, "")}@${place(r, t, set)}${s.flip ? "<" : ">"}`,
      );
    was = now;
  }
  return out.join(" ");
};

test("patrol: a fleech waits out its count an update at a time, sets off on the update after it is spent and crawls by its stride of each frame, a grid to a loop, standing on its grid on the crawl's last frame, and at half scale each stride is cut down once it is signed", () => {
  const places = (r) => [6, 10, 11, 12, 25].map((t) => place(r, t, sevens(FAR)));
  assert.equal(walk(crawler({ range: 300 }), 25), "1:Idle@512> 4:Crawl@512>");
  assert.deepEqual(places(crawler({ range: 300 })), [519.205246, 534.770737, 537, 540.836411, 587]);
  assert.deepEqual(
    places(crawler({ range: 300, flip: true })),
    [504.794754, 489.229263, 487, 483.163589, 437],
  );
  // a stride leftward is a sixty-five thousandth of a unit longer where its half is cut
  assert.deepEqual(
    places(crawler({ range: 300, half: true })),
    [514.602615, 522.38533, 524, 525.918198, 550],
  );
  assert.deepEqual(
    places(crawler({ range: 300, half: true, flip: true })),
    [507.397369, 499.614594, 498, 496.081787, 472],
  );
});

test("patrol: a fleech crawls for a target a whole number of units off, the byte's share of its room cut toward zero, and stops on the crawl's last frame once it has come to its target or past it", () => {
  // a byte of 20 over a room of 292 is 22.9 units, and over one of 294 is 23.06: the crawl stands
  // 22.77 on as its sixth frame ends
  assert.equal(
    walk(crawler({ range: 292 }), 20, aimed(20)),
    "1:Idle@512> 4:Crawl@512> 11:StopMidCrawlCycle@537> 18:Idle@537>",
  );
  assert.equal(
    walk(crawler({ range: 294 }), 25, aimed(20)),
    "1:Idle@512> 4:Crawl@512> 18:StopMidCrawlCycle@562> 25:Idle@562>",
  );
  // frames that stand two updates each: the last frame's second update finds it on a target fifty
  // units off, a byte of 43 over a room of 300, and it stands on its grid on the first alone
  const held = { ...ANIMS, Fleech_Crawl: anim(7, 2, true) };
  assert.equal(
    walk(crawler({ range: 300 }), 30, aimed(43, held)),
    "1:Idle@512> 4:Crawl@512> 18:StopMidCrawlCycle@564.229202> 25:Idle@562>",
  );
  const far = crawler({ range: 300 });
  assert.deepEqual(
    [17, 18, 19].map((t) => place(far, t, sevens(FAR, held))),
    [562, 564.229202, 568.065613],
  );
});

test("patrol: a fleech that comes on its floor's end in its stride, or on a line of another kind, is put back and turns about", () => {
  const turned = "1:Idle@512> 4:Crawl@512> 14:Knockback@544.205246> 15:Idle@537< 56:Crawl@537<";
  assert.equal(walk(crawler({ range: 300, floor: 545 }), 60), turned);
  const lines = [
    [0, 100, 545, 100, 0],
    [545, 100, 1000, 100, 4],
  ];
  assert.equal(walk(crawler({ range: 300, lines }), 60), turned);
  const links = [
    [-1, 1],
    [0, -1],
  ];
  assert.equal(walk(crawler({ range: 300, lines, links }), 60), turned, "the two linked");
});

test("patrol: a fleech stands back on its grid as a wall comes within a grid of it in its crawl, never sets off for one as near, and ends its stop at once for one", () => {
  assert.equal(
    walk(crawler({ range: 300, wall: 570 }), 40),
    "1:Idle@512> 4:Crawl@512> 15:Idle@537>",
  );
  assert.equal(walk(crawler({ range: 300, wall: 530 }), 12), "1:Idle@512>");
  assert.equal(
    walk(crawler({ range: 292, wall: 560 }), 20, aimed(20)),
    "1:Idle@512> 4:Crawl@512> 11:StopMidCrawlCycle@537> 12:Idle@537>",
  );
});

test("patrol: a fleech set to crawl asks over the grid ahead of it, from its own point, for a stopper set against its way whose switch is on and for a slam door the switches hold shut", () => {
  const stopper = (x1, x2, stop_direction, switch_id = 1) =>
    tlv("EnemyStopper", x1, 76, x2, 100, { stop_direction, switch_id });
  const door = (x1, x2, start_shut, switch_id) =>
    tlv("SlamDoor", x1, 76, x2, 100, { start_shut, switch_id });
  const sets = (object, flip = false) =>
    resolveRecord(crawler({ range: 300, flip, objects: [object] }), sevens(FAR), 5).name ===
    "Fleech_Crawl";
  // facing right it asks from 512 to 537, facing left from 487 to 512
  assert.ok(!sets(stopper(520, 530, 1)), "one within the grid ahead");
  assert.ok(sets(stopper(538, 560, 1)), "one past it");
  assert.ok(!sets(stopper(495, 505, 0), true), "one within the grid ahead, facing left");
  assert.ok(sets(stopper(470, 486, 0), true), "one past it, facing left");
  assert.ok(sets(stopper(520, 530, 0)), "one set the other way");
  assert.ok(sets(stopper(520, 530, 2)), "one set both ways");
  assert.ok(sets(stopper(520, 530, 1, 7)), "one whose switch is off");
  assert.ok(!sets(door(520, 530, 1, 7)), "a door shut until its switch is thrown");
  assert.ok(sets(door(520, 530, 0, 7)), "a door open until then");
  assert.ok(!sets(door(520, 530, 0, 1)), "a door the always-on switch shuts");
  assert.ok(sets(door(520, 530, 1, 1)), "a door that switch opens");
  assert.ok(!sets(door(495, 505, 1, 7), true), "a shut door, facing left");
});

test("patrol: an awake fleech turns about, cries and crawls, a turn begun on its idle's last frame over at once, and facing away past its range crawls a grid further at a time", () => {
  const dice = Array.from({ length: 256 }, (_, i) => (i * 97 + 13) & 255);
  assert.equal(
    walk(crawler({ range: 75 }), 150, { anims: ANIMS, dice }),
    "1:Idle@512> 11:Knockback@512> 12:Idle@512< 17:Crawl@512< 24:StopMidCrawlCycle@487< " +
      "31:Idle@487< 41:PatrolCry@487< 48:Idle@487< 53:Crawl@487< 74:StopMidCrawlCycle@412< " +
      "81:Idle@412< 103:PatrolCry@412< 110:Idle@412< 115:Crawl@412< 122:StopMidCrawlCycle@387< " +
      "129:Idle@387< 133:PatrolCry@387< 140:Idle@387< 149:Idle@387>",
  );
});

test("patrol: a fleech sounds a crawl on the update that finds its crawl on frame 4, once a loop, its row rolled among three, then one roll about the row's volume for both sides, then the player's pitch, and at half scale two thirds of the volume, cut whole, each asking saying so", () => {
  assert.equal(
    cries(crawler({ range: 300 }), sevens(FAR), 23, "fleech"),
    "9:16:63/63@73 16:14:79/79@-87 23:15:79/79@-120",
  );
  assert.equal(
    cries(crawler({ range: 300, half: true }), sevens(FAR), 23, "fleech"),
    "9:16:42/42@73h 16:14:52/52@-87h 23:15:52/52@-120h",
  );
});

test("patrol: a fleech sounds no crawl on an update that stops it, at a wall its probe meets ahead of the stride or at its floor's end under the stride", () => {
  const named = (r, at) => resolveRecord(r, sevens(FAR), at).name;
  // the stride of frame 4 carries it from 528.88 to 531.46
  const on = crawler({ range: 300, floor: 532 });
  assert.equal(cries(on, sevens(FAR), 9, "fleech"), "9:16:63/63@73");
  assert.deepEqual([named(on, 9), named(on, 10)], ["Fleech_Crawl", "Fleech_Knockback"]);
  for (const [stopped, as] of [
    [{ floor: 531 }, "Fleech_Knockback"],
    [{ wall: 553 }, "Fleech_Idle"],
  ]) {
    const r = crawler({ range: 300, ...stopped });
    assert.equal(cries(r, sevens(FAR), 23, "fleech"), "", as);
    assert.deepEqual([named(r, 8), named(r, 9)], ["Fleech_Crawl", as]);
  }
});

test("patrol: a fleech cries on every update that finds its cry on frame 0, the two its first frame stands and, ahead of them, the update that starts it where the idle it replaces stood on its own first frame, each at a pitch rolled anew, a cry started on the idle's last frame is cut at once and never sounds, and one at half scale cries at two thirds of the row's volume", () => {
  // the cry's roll of tick T reads the dice at 2T - 2, and the idle stands on frame T - 2 of its nine
  const started = (T, half) =>
    cries(crawler({ half }), sevens({ 0: 10, 1: 20, 2: 30, [2 * T - 2]: 64 }), T + 8, "fleech");
  assert.equal(started(5), "6:0:30/30@-117 7:0:30/30@-107");
  assert.equal(started(11), "11:0:30/30@-117 12:0:30/30@-107 13:0:30/30@-97");
  assert.equal(started(10), "");
  assert.equal(started(5, true), "6:0:20/20@-117h 7:0:20/20@-107h");
});

test("patrol: a fleech that goes to sleep lies down once its anger, one more than half its increaser, is under two, a count taken down on every 32nd frame, through an animation of five frames that stand eight updates, and sleeps on the update that finds it on the last: at once where it is built with no anger to spend, after a cry or a turn it is in, and off the last frame of a crawl, from its grid", () => {
  assert.equal(
    walk(crawler({ increaser: 4 }), 160, sevens()),
    "1:Idle@512> 56:Unused@512> 89:Sleeping@512>",
  );
  assert.equal(
    walk(crawler({ increaser: 8 }), 200, sevens()),
    "1:Idle@512> 120:Unused@512> 153:Sleeping@512>",
  );
  assert.equal(
    walk(crawler({ increaser: 3 }), 80, sevens()),
    "1:Idle@512> 2:Unused@512> 35:Sleeping@512>",
  );
  // a cry begun at tick 54, and a turn the update that would lie it down begins
  assert.equal(
    walk(crawler({ increaser: 4 }), 160, sevens({ 106: 64 })),
    "1:Idle@512> 54:PatrolCry@512> 61:Idle@512> 62:Unused@512> 95:Sleeping@512>",
  );
  assert.equal(
    walk(crawler({ increaser: 4 }), 160, sevens({ 109: 32 })),
    "1:Idle@512> 56:Knockback@512> 57:Idle@512< 58:Unused@512< 91:Sleeping@512<",
  );
  assert.equal(
    walk(crawler({ increaser: 4, range: 300 }), 160),
    "1:Idle@512> 4:Crawl@512> 60:Unused@712> 93:Sleeping@712>",
  );
});

// the Zs a record has let go at a tick, each by where it stands a step into its rise, and the ticks
// its Zs pop on through so many
const zs = (r, set, tick) =>
  resolveEffects(r, set, tick)
    .filter((e) => e.kind === "z")
    .map((z) => [z.x, Math.round(z.y * 1e6) / 1e6]);
const pops = (r, set, to) => {
  const out = [];
  for (let T = 1; T <= to; T++)
    for (const s of resolveSounds(r, set, T)?.shots ?? [])
      if (s.tick === T && s.effect === "ZPop") out.push(T);
  return out;
};
// where a Z stands a step into its rise from a height, by the byte it rolled its rise on
const risen = (y, byte = 7) => Math.round((y - 0.35 - (0.15 * byte) / 256) * 1e6) / 1e6;

test("patrol: a fleech asleep on its patrol snores in on an update that finds its sleep on its first frame and out on one that finds it on its fifth, where the frame count divides by four, at the row's 35 a side and two thirds of it at half scale, and lets a Z go with each breath out, from ten units ahead of its own point and twenty up, at its scale, which pops as a sleeper's does", () => {
  const front = crawler({ increaser: 4 });
  assert.equal(
    cries(front, sevens(), 160, "fleech"),
    "92:3:35/35@null 108:4:35/35@null 124:3:35/35@null 140:4:35/35@null 156:3:35/35@null",
  );
  assert.deepEqual(zs(front, sevens(), 107), []);
  assert.deepEqual(zs(front, sevens(), 108), [[523, risen(80)]]);
  assert.equal(zs(front, sevens(), 140).length, 2);
  assert.deepEqual(zs(crawler({ increaser: 4, flip: true }), sevens(), 108), [[503, risen(80)]]);
  assert.deepEqual(pops(front, sevens(), 200), [165, 197]);
  const behind = crawler({ increaser: 4, half: true });
  assert.equal(
    cries(behind, sevens(), 126, "fleech"),
    "92:3:23/23@nullh 108:4:23/23@nullh 124:3:23/23@nullh",
  );
  assert.deepEqual(zs(behind, sevens(), 108), [[517, risen(90)]]);
  assert.deepEqual(zs(crawler({ increaser: 4, half: true, flip: true }), sevens(), 108), [
    [507, risen(90)],
  ]);
  // one built with no anger to spend, and one that sleeps a turn later
  assert.equal(
    cries(crawler({ increaser: 3 }), sevens(), 70, "fleech"),
    "36:3:35/35@null 52:4:35/35@null 68:3:35/35@null",
  );
  assert.equal(
    cries(crawler({ increaser: 4 }), sevens({ 109: 32 }), 110, "fleech"),
    "92:3:35/35@null 108:4:35/35@null",
  );
});

test("patrol: the Z of a fleech asleep on its patrol leaves from where its crawl has brought it, down a slope too, less the offset its sprite is drawn at", () => {
  const far = crawler({ increaser: 4, range: 300, off: [3, 0] });
  assert.equal(
    cries(far, sevens(FAR), 112, "fleech").split(" ").slice(-2).join(" "),
    "96:3:35/35@null 112:4:35/35@null",
  );
  assert.equal(resolveRecord(far, sevens(FAR), 112).x, 715);
  assert.deepEqual(zs(far, sevens(FAR), 112), [[723, risen(80, 2)]]);
  const slope = crawler({ increaser: 4, range: 300, lines: [[0, 0, 1000, 200, 0]] });
  // its strides have brought it 39.223131 down the slope, each snap moving it across alone
  const lain = resolveRecord(slope, sevens(FAR), 112);
  assert.deepEqual(
    [lain.name, lain.x, Math.round(lain.y * 1e6) / 1e6],
    ["Fleech_Sleeping", 712, 139.223131],
  );
  assert.deepEqual(zs(slope, sevens(FAR), 112), [[723, risen(119.223131, 2)]]);
});

// a camera's Fleeches as their rule hands each the others on patrol beside it, with whether each
// updates first, how many asleep the list holds after it, and all the place their one cursor stands at
const camera = (cursor, ...of) => {
  const alone = of.map(({ asleep = 0, ...o }) => {
    const r = crawler({ floor: 2000, ...o });
    return { ...r, cycle: { ...r.cycle, p: { ...r.cycle.p, cursor, pack: [], asleep } } };
  });
  return alone.map((r, k) => ({
    ...r,
    cycle: {
      ...r.cycle,
      p: {
        ...r.cycle.p,
        pack: alone.flatMap((rec, j) => (j === k ? [] : [{ rec, first: j < k }])),
      },
    },
  }));
};

test("patrol: a camera's fleeches roll on the one cursor into the dice, each in its turn of an update in the order the camera's list holds them, from the place the cursor stands at once the camera has built them, one asleep in the list rolling once, in its turn of the first update", () => {
  const set = { anims: ANIMS, dice: Array.from({ length: 256 }, (_, i) => (i * 37 + 5) & 255) };
  // two that stand where they are: every turn and the one cry fall to the first
  const pair = (cursor) => camera(cursor, { at: 512 }, { at: 712, flip: true });
  const [first, second] = pair(0);
  assert.equal(
    walk(first, 60, set),
    "1:Idle@512> 9:PatrolCry@512> 16:Idle@512> 17:Knockback@512> 18:Idle@512< " +
      "25:Knockback@512< 26:Idle@512> 33:Knockback@512> 34:Idle@512< 41:Knockback@512< " +
      "42:Idle@512> 49:Knockback@512> 50:Idle@512< 57:Knockback@512< 58:Idle@512>",
  );
  assert.equal(walk(second, 60, set), "1:Idle@712<");
  assert.equal(cries(first, set, 60, "fleech"), "10:0:30/30@-122 11:0:30/30@-85");
  assert.equal(cries(second, set, 60, "fleech"), "");
  // the same two from the cursor's tenth byte
  const [later, still] = pair(9);
  assert.equal(
    walk(later, 60, set),
    "1:Idle@512> 7:Knockback@512> 8:Idle@512< 15:Knockback@512< 16:Idle@512> " +
      "23:Knockback@512> 24:Idle@512< 31:Knockback@512< 32:Idle@512> 39:Knockback@512> " +
      "40:Idle@512< 47:Knockback@512< 48:Idle@512> 55:Knockback@512> 56:Idle@512<",
  );
  assert.equal(walk(still, 60, set), "1:Idle@712<");
  // three that crawl
  const trio = camera(
    0,
    { at: 512, range: 100 },
    { at: 812, range: 100, flip: true },
    { at: 1112, range: 100 },
  );
  assert.deepEqual(
    trio.map((r) => walk(r, 120, set)),
    [
      "1:Idle@512> 7:Crawl@512> 35:StopMidCrawlCycle@612> 42:Idle@612> 48:PatrolCry@612> " +
        "55:Idle@612> 69:PatrolCry@612> 76:Idle@612> 104:Crawl@612> " +
        "111:StopMidCrawlCycle@637> 118:Idle@637>",
      "1:Idle@812< 27:Knockback@812< 28:Idle@812> 46:Crawl@812> 74:StopMidCrawlCycle@912> " +
        "81:Idle@912> 100:PatrolCry@912> 107:Idle@912> 110:PatrolCry@912> 117:Idle@912>",
      "1:Idle@1112> 6:Knockback@1112> 7:Idle@1112< 11:Knockback@1112< 12:Idle@1112> " +
        "21:Crawl@1112> 49:StopMidCrawlCycle@1212> 56:Idle@1212> 79:Knockback@1212> " +
        "80:Idle@1212< 81:Crawl@1212< 102:StopMidCrawlCycle@1137< 109:Idle@1137< " +
        "120:PatrolCry@1137<",
    ],
  );
  assert.deepEqual(
    trio.map((r) => cries(r, set, 120, "fleech")),
    [
      "12:16:60/60@-48 19:16:66/66@63 26:16:68/68@-82 33:15:74/74@29 49:0:30/30@66 " +
        "50:0:30/30@103 70:0:30/30@-116 71:0:30/30@-79 109:15:77/77@32",
      "51:16:60/60@-48 58:16:66/66@63 65:16:68/68@-82 72:15:74/74@29 100:0:30/30@66 " +
        "101:0:30/30@103 102:0:30/30@-116 111:0:30/30@-79 112:0:30/30@-42",
      "26:16:60/60@-48 33:16:66/66@63 40:16:68/68@-82 47:15:74/74@29 86:15:80/80@-116 " +
        "93:14:61/61@-5 100:14:67/67@106",
    ],
  );
  // the same three with one asleep listed after the first of them and two after the last
  const dozy = camera(
    0,
    { at: 512, range: 100, asleep: 1 },
    { at: 812, range: 100, flip: true },
    { at: 1112, range: 100, asleep: 2 },
  );
  assert.deepEqual(
    dozy.map((r) => walk(r, 120, set)),
    [
      "1:Idle@512> 6:PatrolCry@512> 13:Idle@512> 14:Crawl@512> 35:StopMidCrawlCycle@587> " +
        "42:Idle@587> 53:Knockback@587> 54:Idle@587< 79:PatrolCry@587< 86:Idle@587< " +
        "100:Knockback@587< 101:Idle@587> 112:Crawl@587> 119:StopMidCrawlCycle@612>",
      "1:Idle@812< 16:Knockback@812< 17:Idle@812> 19:Crawl@812> 40:StopMidCrawlCycle@887> " +
        "47:Idle@887> 58:Knockback@887> 59:Idle@887< 63:Knockback@887< 64:Idle@887> " +
        "88:Crawl@887> 95:StopMidCrawlCycle@912> 102:Idle@912> 110:PatrolCry@912> 117:Idle@912>",
      "1:Idle@1112> 26:Knockback@1112> 27:Idle@1112< 47:Knockback@1112< 48:Idle@1112> " +
        "58:Crawl@1112> 65:StopMidCrawlCycle@1137> 72:Idle@1137> 94:Knockback@1137> " +
        "95:Idle@1137< 120:Knockback@1137<",
    ],
  );
});

// where a record stands at each of some ticks, to six places
const stands = (r, set, ...ticks) =>
  ticks.map((t) => {
    const { x, y } = resolveRecord(r, set, t);
    return [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6];
  });

test("patrol: a fleech built with no floor in reach falls from the update that finds its idle on its first frame, its second, gathering 1.8 units of its scale a tick, lands where a ray from ten units over where it stood, five at half scale, meets a floor of its plane, a few 256ths short of it, and sounds its landing on the landing's first frame at the row's 100 a side, two thirds of it at half scale", () => {
  const dropped = crawler({ over: 60 });
  assert.equal(walk(dropped, 40, sevens()), "1:Idle@512> 2:Fall@512> 9:Land@512> 20:Idle@512>");
  assert.deepEqual(stands(dropped, sevens(), 2, 3, 4, 5, 6, 7, 8, 9, 20), [
    [512, 60],
    [512, 61.799988],
    [512, 65.399963],
    [512, 70.799927],
    [512, 77.999878],
    [512, 86.999817],
    [512, 97.799744],
    [512, 99.980469],
    [512, 99.980469],
  ]);
  assert.equal(cries(dropped, sevens(), 40, "fleech"), "10:9:100/100@263");
  const behind = crawler({ over: 60, half: true });
  assert.equal(walk(behind, 40, sevens()), "1:Idle@511> 2:Fall@511> 11:Land@511> 22:Idle@511>");
  assert.deepEqual(stands(behind, sevens(), 3, 6, 10, 11), [
    [511, 60.899994],
    [511, 68.999939],
    [511, 92.39978],
    [511, 99.984375],
  ]);
  assert.equal(cries(behind, sevens(), 40, "fleech"), "12:9:66/66@263h");
});

test("patrol: a fleech that sets off on no floor falls from where it stands and keeps its stride, 25 sevenths of a unit a tick at the most, stands on its grid where it lands, and where its fall meets a wall of its plane is put a tick's stride back from the wall, on its grid, and falls on straight", () => {
  // a first wait of none sets it off on its second update
  const off = sevens({ 0: 64, 2: 250 });
  const striding = crawler({ over: 60, range: 300 });
  assert.equal(
    walk(striding, 40, off),
    "1:Idle@512> 2:Crawl@512> 3:Fall@512> 10:Land@537> 21:Idle@537> 29:Crawl@537> " +
      "36:StopMidCrawlCycle@562>",
  );
  assert.deepEqual(stands(striding, off, 3, 4, 9, 10), [
    [512, 60],
    [515.571426, 61.799988],
    [533.428558, 97.799744],
    [537, 99.980469],
  ]);
  assert.equal(cries(striding, off, 40, "fleech"), "11:9:100/100@320 34:15:79/79@-120");
  const lines = [
    [0, 100, 1000, 100, 0],
    [535, 80, 535, 100, 1],
  ];
  const walled = crawler({ over: 60, range: 300, lines });
  assert.equal(
    walk(walled, 40, off),
    "1:Idle@512> 2:Crawl@512> 3:Fall@512> 11:Land@537> 22:Idle@537> 30:Crawl@537> " +
      "37:StopMidCrawlCycle@562>",
  );
  assert.deepEqual(stands(walled, off, 9, 10, 11), [
    [533.428558, 97.799744],
    [537, 97.769531],
    [537, 99.96875],
  ]);
  // a floor met before a grid's middle the fall has crossed, and a wall that stands past one
  const low = crawler({ over: 60, range: 300, lines: [[0, 164, 1000, 164, 0]] });
  assert.equal(
    walk(low, 30, off),
    "1:Idle@512> 2:Crawl@512> 3:Fall@512> 14:Land@537> 25:Idle@537>",
  );
  assert.deepEqual(stands(low, off, 13, 14), [
    [547.714264, 158.999329],
    [537, 163.894531],
  ]);
  const past = [
    [0, 175, 1000, 175, 0],
    [550, 120, 550, 175, 1],
  ];
  const stopped = crawler({ over: 60, range: 300, lines: past });
  assert.equal(
    walk(stopped, 30, off),
    "1:Idle@512> 2:Crawl@512> 3:Fall@512> 15:Land@537> 26:Idle@537>",
  );
  assert.deepEqual(stands(stopped, off, 13, 14, 15), [
    [547.714264, 158.999329],
    [537, 168.085938],
    [537, 174.960938],
  ]);
});

test("patrol: a fleech's idle probes across its feet on its first frame, from five units behind and above it to five ahead and one below, and one whose floor ends within four units ahead of it falls, lands where it stands and sounds its landing, each time its idle comes round", () => {
  const lines = [
    [0, 100, 540, 100, 0],
    [400, 200, 1000, 200, 0],
  ];
  // one whose floor ends four units ahead of it stands
  assert.equal(
    walk(crawler({ range: 300, floor: 541 }), 60),
    "1:Idle@512> 4:Crawl@512> 13:Knockback@540.836411> 14:Idle@537< 55:Crawl@537<",
  );
  const edged = crawler({ range: 300, lines });
  assert.equal(
    walk(edged, 45),
    "1:Idle@512> 4:Crawl@512> 12:Knockback@537> 13:Idle@537< 14:Fall@537< 15:Land@537< " +
      "26:Idle@537< 27:Fall@537< 28:Land@537< 39:Idle@537< 40:Fall@537< 41:Land@537<",
  );
  assert.deepEqual(stands(edged, sevens(FAR), 13, 14, 20), [
    [537, 100],
    [537, 100],
    [537, 99.996094],
  ]);
  assert.equal(
    cries(edged, sevens(FAR), 45, "fleech"),
    "9:16:63/63@73 16:9:100/100@265 29:9:100/100@377 42:9:100/100@296",
  );
});
