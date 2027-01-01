# 124. A build goes on past a camera its decoder fails on

**Status:** open · the build stops where the decoder fails · **Effort:** small, a commit with its test · **Where:** builder

**Filed:** 2027-01-01, from a rebuild of three releases that took their cameras' pictures away.

## What and why

`cam_pixels` in `tools/oddmap/image.py` answers nothing both for a camera file that holds no picture and for one whose decoder ended in a failure.
The base's build says so in a line a camera and writes the level without the picture.
A release's says nothing: it takes the camera for the release's own, with no art, and then clears every picture of the release that it did not write.

On a machine that kills `tools/cam2rgba` as it starts, which some security tools do to a program compiled inside a checkout, a build of the Spanish and French releases and the first US pressing dropped over 500 committed pictures and ended as any other build does.
Git had them, and nothing was committed.

## Sketch

- A decoder that ends in anything but success stops the build, with the camera's name, its exit and what it printed.
  Exoddus's three cells with no camera file are told apart before that, by the file's absence, and stay a count.
- A test hands `cam_pixels` a decoder that fails and expects the stop.
- [docs/builder.md](../docs/builder.md) says where else the program may be run from, or `ensure_tools` compiles it under the user's cache, which such a tool leaves alone.
