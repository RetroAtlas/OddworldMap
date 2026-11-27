// The game's rule of who hears a sound: how a call for an effect is tested against the camera.

// an untested call of an object that dies at a screen change: heard whole on its own screen alone
const onItsScreen = (shot, screen, listener) =>
  screen === listener ? { volume: shot.volume } : null;

// how the calls for each effect are tested, by the effect's word
const TESTS = { HintFly: onItsScreen };

// whether the calls for an effect have a test here: one with none is heard nowhere
export const audible = (effect) => Object.hasOwn(TESTS, effect);

// what a listener's player is handed of a sound asked on a screen, or null where it hears none
export function heardAs(shot, screen, listener) {
  if (listener === null || !audible(shot.effect)) return null;
  return TESTS[shot.effect](shot, screen, listener);
}
