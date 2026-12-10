// The game's rule of who hears a sound: how a call for an effect is tested against the camera.

// a call heard whole on its object's own screen alone: one made only while its object is on the
// camera's screen, or one of an object that dies at a screen change
const onItsScreen = (shot, screen, listener) =>
  screen !== listener
    ? null
    : shot.half
      ? { volume: shot.volume, half: true }
      : { volume: shot.volume };

// how the calls for each effect are tested, by the effect's word
const TESTS = {
  Chisel: onItsScreen,
  Clean1: onItsScreen,
  Clean2: onItsScreen,
  GreenTick: onItsScreen,
  HintFly: onItsScreen,
  LCDScreen: onItsScreen,
  MenuNavigation: onItsScreen,
  RedTick: onItsScreen,
};

// whether the calls for an effect have a test here: one with none is heard nowhere
export const audible = (effect) => Object.hasOwn(TESTS, effect);

// what a listener's player is handed of a sound asked on a screen, or null where it hears none
export function heardAs(shot, screen, listener) {
  if (listener === null || !audible(shot.effect)) return null;
  return TESTS[shot.effect](shot, screen, listener);
}
