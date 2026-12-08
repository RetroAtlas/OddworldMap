"""Five of a game's objects whose updates time the sounds they make, each as
its constructor leaves it and its update steps it, with what it asks the
engine to sound on each frame, over the dice the engine rolls: the pieces of a
burst bouncing off the floor of the screen's depth, a mine's blast bursting
into stones and then sparks, Oddysee's explosion bursting into sparks twice,
the evil fart counting down and drifting, and a slap lock's whirlwind of
spirits gathering and then whirling away to a door. A model keeps what decides
a sound and its frame alone: a piece's depth and its speed into the screen,
the frame a blast or an explosion was made on, the fart's timer, its state and
its speed, and the whirlwind's wait, its orb's state and each spirit's timer.

The engine updates every object once a frame, in the order of its list, an
object made during a pass having its turn in that pass; a model's `update` is
its object's turn, and `World.frame` the frame the pass is on."""
from oddmap.fixed import FP, fpmul, s16, whole

LIFE = 91                           # the frames a burst flies for
DEPTH, FLOOR = 300 * FP, 15 * FP    # a piece bounces once its depth and the first come under the second
FALL = 0x4000                       # what a piece's speed down gains a frame
SPAN, SCALE = 40, 25                # a bounce's volume: the share of the burst's life left of the span, and more
STONES, SPARKS = 0, 3               # the kinds of a burst of stones and of one of sparks
PURPLE, GREEN = 2, 5                # the kinds of the Shrykull's sparks and of a slap lock's
MEAT = 4                            # Oddysee's burst of meat, whose bounces are another sound
STICKS, SLOWER = 1, 0x6666          # Oddysee's burst of sticks, which flies at this share of a burst's speed
LEFT, CURRENT, RIGHT = 3, 0, 4      # the sides of the screen a call by the camera is heard from
BURST = {"AO": 32, "AE": 27}        # the effect a piece bounces with
BOMB, SPARKED = 35, (4, 8)          # a blast's stones, and the frames after it that it bursts into 20 sparks
BLAST = 0x2C000                     # the share of a blast's scale its sparks fly at
EXPLODED = (4, 9)                   # the frames after it that Oddysee's explosion bursts into 20 sparks
DRAWN = 0x20000                     # the share of an Oddysee explosion's size it is drawn at, which its sparks fly at
FART = 7                            # the voice's word the evil fart sounds in
LET, POSSESSED = 220, 900           # the evil fart's timer as it is let out and as Abe takes it over
COUNTED, EVERY = 251, 50            # it counts down under the first, at each multiple of the second
BACK = 35                           # the frames after a possessed fart blows up that the game goes back to Abe
STEP = 0x3333                       # what a press of the pad adds to a fart's speed, or a frame without takes off
TOP = 4 * FP                        # the speed a press adds no more to
WAIT, WHIRL = 70, 10                # a whirlwind's wait before its spirits fly, and the frames between its cries
CRIES = (107, 108)                  # the effects a whirlwind's gathering spirits cry out in, and whirl away in
SPIRITS, BORN = 16, 4               # an orb's spirits, one made every so many frames
CREATING, CREATED, ACTIVE = 0, 1, 2
START, SPIN, FLY, AT = 0, 1, 2, 3   # a spirit's states, the last spinning at the door
SHRINK, FLIGHT, LINGER = 16, 16, 32


class World:
    """what an object shares with the game: the frame the engine is on, the
    dice and their cursor, and the calls for a sound it has asked for, each
    (the frame, the routine, what the routine is handed)"""
    def __init__(self, game, dice, cursor=0, frame=0):
        self.game, self.dice, self.cursor, self.frame = game, dice, cursor & 255, frame
        self.asked = []

    def byte(self):
        """the next byte of the dice"""
        value = self.dice[self.cursor]
        self.cursor = (self.cursor + 1) & 255
        return value

    def roll(self, low, high):
        """the engine's roll between two ends, taken either way round: none
        of the dice where they meet, a byte for a span under 256, and else
        two, read as one signed number whose remainder keeps its sign"""
        if high < low:
            low, high = high, low
        elif high == low:
            return low
        if high - low < 256:
            return low + self.byte() % (high - low + 1)
        pair = s16(self.byte() << 8 | self.byte())
        return low + abs(pair) % (high - low + 1) * (-1 if pair < 0 else 1)

    def ask(self, routine, *handed):
        """a call for a sound; Exoddus's players are handed a scale as well,
        which these objects hand at full"""
        scaled = self.game == "AE" and routine in ("plain", "pitched", "camera")
        self.asked.append((self.frame, routine, *handed, *((FP,) if scaled else ())))


def cut(a, b):
    """a quotient of whole numbers cut toward zero, as compiled code takes one"""
    q = abs(a) // abs(b)
    return -q if (a < 0) != (b < 0) else q


class Burst:
    """a burst as its constructor leaves it: each piece's speed across and
    up taken from a byte of the dice, and its speed into the screen from
    two, the second's at the sign the first leaves it, each at the burst's
    scale, and every piece at no depth yet"""
    def __init__(self, world, pieces, kind, shift=13, scale=FP):
        if world.game == "AO" and kind == MEAT:
            raise ValueError("a burst of meat bounces with another sound, which no model here follows")
        self.kind, self.timer, self.dead = kind, world.frame + LIFE, False
        self.depths, self.speeds = [0] * pieces, []
        if world.game == "AO" and kind == STICKS:
            scale = fpmul(SLOWER, scale)
        speed = lambda: fpmul((world.byte() - 128) << shift, scale)  # noqa: E731
        for _ in range(pieces):
            speed(), speed()
            first, second = speed(), speed()
            self.speeds.append(second if first < 0 else -second)

    def update(self, world):
        """a frame's turn: each piece deeper by its speed, and one past the
        floor turned back and heard, at a volume of the life the burst has
        left, from a side of the screen a byte of the dice picks; the burst
        gone once its life has run"""
        for k, speed in enumerate(self.speeds):
            self.depths[k] += speed
            if self.depths[k] + DEPTH < FLOOR:
                self.speeds[k] = -speed
                self.depths[k] -= speed
                world.roll(-64, 46)
                volume = s16(cut((self.timer - world.frame) * SPAN, LIFE) + world.roll(-10, 10) + SCALE)
                byte = world.byte()
                world.ask("camera", BURST[world.game], volume, LEFT if byte < 43 else CURRENT if byte < 85 else RIGHT)
        if self.timer < world.frame:
            self.dead = True


class Bomb:
    """a mine's or a UXB's blast as its constructor leaves it: a burst of
    stones, and its update bursting into sparks at 2.75 times its scale as
    its animation, a frame long each, stands on its fourth frame and on its
    eighth, which it does the fourth and the eighth frame after it is made,
    its first turn coming before its animation's first"""
    stones, sparked, share = BOMB, SPARKED, BLAST

    def __init__(self, world, scale=FP):
        self.made, self.scale, self.dead = world.frame, scale, False
        self.bursts = [Burst(world, self.stones, STONES, scale=scale)] if self.stones else []

    def update(self, world):
        """a frame's turn: sparks made on a frame it bursts into them, then
        each burst's turn in the order they were made, the blast gone once
        it has burst for the last time and every burst is"""
        if world.frame - self.made in self.sparked:
            self.bursts.append(Burst(world, 20, SPARKS, scale=fpmul(self.share, self.scale)))
        for burst in self.bursts:
            if not burst.dead:
                burst.update(world)
        self.dead = world.frame - self.made >= self.sparked[-1] and all(burst.dead for burst in self.bursts)


class Explosion(Bomb):
    """Oddysee's explosion as its constructor leaves it, bursting into nothing
    as it is made, and its update bursting into sparks at the scale it is drawn
    at, twice its size, as its animation, a frame long each, stands on its
    fourth frame and on its ninth, the fourth and the ninth frame after it is
    made"""
    stones, sparked, share = 0, EXPLODED, DRAWN


class Fart:
    """the evil fart as Abe lets it out, or as he takes it over: its timer,
    whether it flies and its speeds across and down"""
    def __init__(self, world, possessed=False):
        self.timer, self.flying = POSSESSED if possessed else LET, possessed
        self.blown, self.back, self.dead = False, None, False
        self.vx = self.vy = 0

    def update(self, world, pressed=()):
        """a frame's turn, with the pad's directions held: the timer down by
        one and the fart blown up once it has run out, gone then or, taken
        over, once the game has gone back to Abe; its count down heard at
        each multiple of fifty under 251; and, flying, its drift heard every
        third frame as it moves, at a pitch of its speed, or now and then
        at every thirtieth as it rests, before the pad steers it"""
        self.timer = s16(self.timer - 1)
        if self.timer + 1 <= 0 and not self.blown:
            if not self.flying:
                self.dead = True
            else:
                self.blown, self.back = True, world.frame + BACK
        if self.blown and world.frame > self.back:
            self.dead = True
        if self.timer < COUNTED and not self.timer % EVERY and self.timer > 0 and not self.blown:
            world.ask("voice", FART, 0, 10 * (300 - self.timer))
        if not self.flying:
            return
        if whole(self.vx) or whole(self.vy):
            if not world.frame % 3:
                speed = abs(self.vy) if abs(self.vx) <= abs(self.vy) else abs(self.vx)
                world.ask("voice", FART, 50, whole(fpmul(speed, 250 * FP)) - 2000)
        elif not world.frame % 30 and not world.roll(0, 1):
            world.ask("voice", FART, 50, world.roll(-1500, -2000))
        self.vx = steer(self.vx, "right" in pressed, "left" in pressed)
        self.vy = steer(self.vy, "down" in pressed, "up" in pressed)


def steer(speed, more, less):
    """a speed as the pad leaves it: a step more or less while a way is held,
    each up to the top, and a step back toward none while neither is"""
    if more and speed < TOP:
        speed += STEP
    if less and speed > -TOP:
        speed -= STEP
    if not more and not less:
        if speed > 0:
            speed -= STEP
        if speed < 0:
            speed += STEP
    return speed


class Spirit:
    """one of an orb's spirits, as its constructor leaves it: its frame of
    the animation it is drawn in, its turn, its spin, its height, its
    reach and its size each rolled"""
    def __init__(self, world, frames):
        self.state, self.timer, self.done = START, 0, False
        for low, high in ((0, frames - 1), (0, 255), (9, 15), (-12, 12), (37, 43), (7, 10)):
            world.roll(low, high)

    def spin(self, world):
        """sent spinning off to its door some frames on"""
        self.timer, self.state = world.frame + world.roll(0, SHRINK), SPIN

    def update(self, world):
        """a frame's turn: it spins and shrinks, flies to the door, spins
        there, its lean rolled, and is done"""
        if self.state == SPIN and world.frame >= self.timer + SHRINK:
            self.timer, self.state = world.frame + FLIGHT, FLY
        elif self.state == FLY and world.frame >= self.timer:
            world.roll(-16, 16)
            self.timer, self.state = world.frame + LINGER, AT
        elif self.state == AT and world.frame >= self.timer:
            self.done = True


class Orb:
    """a whirlwind's orb, making its spirits, drawn in an animation of so
    many frames, then flying them off and gone once every one is done"""
    def __init__(self, frames):
        self.state, self.counter, self.spirits, self.dead, self.frames = CREATING, 0, [], False, frames

    def spin(self, world):
        for spirit in self.spirits:
            if not spirit.done:
                spirit.spin(world)
        self.state = ACTIVE

    def update(self, world):
        if self.state == CREATING:
            if not self.counter % BORN:
                self.spirits.append(Spirit(world, self.frames))
                if len(self.spirits) >= SPIRITS:
                    self.state = CREATED
            self.counter += 1
        elif self.state == ACTIVE and all(spirit.done for spirit in self.spirits):
            self.dead = True
        for spirit in self.spirits:
            if not spirit.done:
                spirit.update(world)


class Whirl:
    """a slap lock's whirlwind as its constructor leaves it, its orb made
    beside it and after it in the engine's list: it waits, its spirits
    crying out every tenth frame, sends them to the door, and cries every
    tenth frame as they whirl away, louder for less as they go, until its
    orb is gone"""
    def __init__(self, world, frames):
        self.timer, self.state, self.dead, self.orb = world.frame + WAIT, 0, False, Orb(frames)

    def update(self, world):
        """a frame's turn, the orb's after it"""
        if self.state == 1:
            if not world.frame % WHIRL:
                age = world.frame - self.timer
                world.ask("pitched", CRIES[1], s16(127 - cut(age, 2)), s16(4 * age))
            if self.orb.dead:
                self.dead = True
        elif self.state == 0:
            if not world.frame % WHIRL:
                world.ask("plain", CRIES[1] if not world.frame % (2 * WHIRL) else CRIES[0], 0)
            if world.frame > self.timer:
                self.orb.spin(world)
                self.state = 1
        if not self.orb.dead:
            self.orb.update(world)
