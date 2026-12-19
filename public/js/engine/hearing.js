// The game's rule of who hears a sound: how a call for an effect is tested against the camera.

// a call heard whole on its object's own screen and nowhere else
const onItsScreen = ({ volume, sides, half }, screen, listener) =>
  screen !== listener ? null : { ...(sides ? { sides } : { volume }), ...(half && { half }) };

// how the calls for each effect are tested, by the effect's word
const TESTS = {
  "fleech/0": onItsScreen,
  "fleech/3": onItsScreen,
  "fleech/4": onItsScreen,
  "fleech/9": onItsScreen,
  "fleech/11": onItsScreen,
  "fleech/14": onItsScreen,
  "fleech/15": onItsScreen,
  "fleech/16": onItsScreen,
  "glukspeak/5": onItsScreen,
  "glukspeak/7": onItsScreen,
  "glukstep/0": onItsScreen,
  "move/2": onItsScreen,
  "paramite/4": onItsScreen,
  "scrab/0": onItsScreen,
  "scrab/4": onItsScreen,
  "scrab/6": onItsScreen,
  "scrab/8": onItsScreen,
  "seq/BATSQUEK": onItsScreen,
  "seq/CHIPPER": onItsScreen,
  "seq/MUDOHM": onItsScreen,
  "seq/PANTING": onItsScreen,
  "seq/PARAPANT": onItsScreen,
  "seq/PIGEONS": onItsScreen,
  "seq/SSCRATCH": onItsScreen,
  "sligmove/1": onItsScreen,
  "sligmove/2": onItsScreen,
  "sligmove/4": onItsScreen,
  "sligmove/5": onItsScreen,
  "sligmove/6": onItsScreen,
  "sligmove/7": onItsScreen,
  "sligmove/9": onItsScreen,
  "sligmove/10": onItsScreen,
  "sligmove/11": onItsScreen,
  "sligspeak/0": onItsScreen,
  "sligspeak/1": onItsScreen,
  "sligspeak/2": onItsScreen,
  "sligspeak/3": onItsScreen,
  "slog/2": onItsScreen,
  "slog/3": onItsScreen,
  "slog/4": onItsScreen,
  "slog/10": onItsScreen,
  "slog/11": onItsScreen,
  "voice/5": onItsScreen,
  "voice/28": onItsScreen,
  AirStream: onItsScreen,
  Bat1: onItsScreen,
  Bat2: onItsScreen,
  BirdPortalSpark: onItsScreen,
  Chisel: onItsScreen,
  Clean1: onItsScreen,
  Clean2: onItsScreen,
  Dove: onItsScreen,
  DrillCollision: onItsScreen,
  DrillMovement: onItsScreen,
  "Empty#105": onItsScreen,
  "Empty#106": onItsScreen,
  FallingItemHit: onItsScreen,
  FallingItemLand: onItsScreen,
  GlukkonKillHim1: onItsScreen,
  GlukkonKillHim2: onItsScreen,
  GreenTick: onItsScreen,
  HintFly: onItsScreen,
  KillEffect: onItsScreen,
  LCDScreen: onItsScreen,
  Leaf: onItsScreen,
  MeatsawDown: onItsScreen,
  MeatsawIdle: onItsScreen,
  MeatsawOffscreen: onItsScreen,
  MeatsawUp: onItsScreen,
  MenuNavigation: onItsScreen,
  ParticleBurst: onItsScreen,
  RedTick: onItsScreen,
  SecurityOrb: onItsScreen,
  SlurgStop: onItsScreen,
  WheelSqueak: onItsScreen,
  ZPop: onItsScreen,
};

// whether the calls for an effect have a test here: one with none is heard nowhere
export const audible = (effect) => Object.hasOwn(TESTS, effect);

// what a listener's player is handed of a sound asked on a screen, or null where it hears none
export function heardAs(shot, screen, listener) {
  if (listener === null || !audible(shot.effect)) return null;
  return TESTS[shot.effect](shot, screen, listener);
}
