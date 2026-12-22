# ⚡ Main Character Mode

Twenty-four ways to vanish from a Google Meet call, in three segments: **Heroes**, **Anime** and **Exits**.
Make a gesture, put on a show, disappear.

## Install

1. Unzip. You get a folder called `main-character-mode`.
2. Open `chrome://extensions` and switch on **Developer mode** (top right).
3. Click **Load unpacked** and pick that folder.
4. **Reload any Meet tab** that was already open.

Keep the folder where it is: Chrome runs the extension from it. Upgrading from version 1? Remove the old
one first, or replace its folder with this one and press the reload arrow.

## First run

1. Click the toolbar icon to open the **practice room** and allow the camera.
2. Press **Capture Background** (`Alt+Shift+C`), then get completely out of the picture for the countdown.
3. Come back and try the powers.

In Meet it is the same: turn your camera on, capture the background, go. The round ⚡ button opens the panel
(drag it if it is in the way). The panel's three window buttons close it, collapse it, and switch to small tiles.

## Powers

Gestures and number shortcuts work **inside the segment you have selected**. Pick it at the top of the panel,
or press `Alt+Shift+S` to cycle. Hold a pose still until the ring fills; moves (a circle, a snap, a wave) fire at once.
For a move, show your hand to the camera for a moment in its starting shape, then make the movement.

### Heroes

| Shortcut | Power | Gesture | How you vanish |
|---|---|---|---|
| Alt+Shift+1 | Prism Gaze | Two fingers (V) held across your eyes | Two braided beams burn you away |
| Alt+Shift+2 | Forged Mask | Open palm covering your face | A crested mask assembles, green fire climbs you, the mask goes last |
| Alt+Shift+3 | Sorcerer Portal | Draw a circle with your index finger | A six-sided star gate draws you in |
| Alt+Shift+4 | Telepath Fade | Both index fingers on your temples | Your mind ripples outward and you go with it |
| Alt+Shift+5 | Claw Slash | Raise both fists | Spirit talons cut the picture and the pieces fall |
| Alt+Shift+6 | Rainbow Bridge | One fist held above eye level | A column of colour takes you |
| Alt+Shift+7 | Ash Snap | Snap your fingers at the camera | You turn to ash, and the ash takes wing as ember moths |
| Alt+Shift+8 | Gold Rings | Both open palms apart, held still | Rings close in and fold you into a point of light |

### Anime

| Shortcut | Power | Gesture | How you vanish |
|---|---|---|---|
| Alt+Shift+1 | Phoenix Rise | Two fists below your chin | Wings of fire carry you up |
| Alt+Shift+2 | Lotus Bloom | Wrists together below your chin, hands fanned open like a flower | A lotus closes around you and floats away |
| Alt+Shift+3 | Storm Step | Palms far apart, at the edges | A storm gathers and you leave as lightning |
| Alt+Shift+4 | Lantern Spirits | Hold a fist, then open your hand | You drift off among sky lanterns |
| Alt+Shift+5 | Kaleidoscope | Two-finger seal on each hand, side by side but not touching | You multiply into a turning pattern |
| Alt+Shift+6 | Slingshot | Pinch with both hands and pull apart | The band lets go. TWANG! |
| Alt+Shift+7 | Fourth Wall | Punch toward the camera | You crack the screen and go through it |
| Alt+Shift+8 | Comet Ribbon | Two fingers, slash sideways | Ribbons wrap you into a comet |
| Alt+Shift+9 | Snow Globe | OK sign at your chest, like a tiny globe | You end up inside a snow globe, then it shatters |
| Alt+Shift+- | Time Freeze | A time-out "T" with your hands | A clock hand frosts the room and you break like glass |

### Exits

| Shortcut | Power | Gesture | How you vanish |
|---|---|---|---|
| Alt+Shift+1 | TV Switch-Off | Thumbs down | The picture collapses to a dot |
| Alt+Shift+2 | Backspace | Index and little finger up | You become lines in an editor and get deleted |
| Alt+Shift+3 | Black Hole | OK sign | Space bends and swallows you |
| Alt+Shift+4 | Paper Plane | Wave goodbye | You fold up and fly off |
| Alt+Shift+5 | Saucer Lift | Point straight up, above your head | A little saucer collects you |
| Alt+Shift+6 | Confetti Pop | Hold up three fingers | POP! Balloons and confetti |

**Come back:** thumbs-up 👍, `Alt+Shift+0`, or **Come Back** in the panel.
**Other keys:** `Alt+Shift+C` capture background · `Alt+Shift+S` next segment · `Alt+Shift+G` gestures on/off ·
`Alt+Shift+M` panel.

## Settings

The sliders button in the panel's title bar holds:

- **Hand gestures** and **Effects** on/off.
- **Camera shake** and **Soft flashes** (dims the bright bursts). If your system asks for reduced motion, the
  calmer choices are the default. Turn Soft flashes on if flashing light bothers you or your audience.
- **Leave after vanishing** (off by default): presses Meet's Leave button 3 seconds after you are gone, with a
  **Stay** button to cancel.

## Make the vanish look real

- **Turn off Meet's own effects** (background blur, virtual backgrounds, filters, lighting and framing).
  They are applied on top of this video and spoil the illusion.
- Don't move the camera or laptop after capturing. Re-capture if the light changes a lot, and after reloading
  the tab (the background is only held in memory).
- Anything that moves in the room behind you freezes while you are vanished.
- Light your face from the front. Hand tracking needs to see your fingers clearly.
- Your microphone is not touched. People can still hear you.
- Your own preview in Meet is mirrored; everyone else sees it the normal way round.

## Gestures in real meetings

Talking with your hands can occasionally look like a gesture. Press `Alt+Shift+G` to switch gestures off and
use only the shortcuts. Nothing can vanish until you have captured a background.

## Privacy

Camera frames are processed on your computer. The models and MediaPipe are bundled inside the extension,
it asks for no Chrome permissions beyond running on `meet.google.com`, and it keeps no pictures. The captured
background lives in memory and is gone when you close or reload the tab.

## If something is off

- **No ⚡ button:** reload the Meet tab.
- **"Tracking could not start":** reload the extension on `chrome://extensions`, then reload the tab.
- **Meet's camera looks normal but powers do nothing:** turn the camera off and on again in Meet.
- **Choppy video:** the effects need hardware graphics (check `chrome://gpu`). Closing heavy tabs or switching
  gestures off also helps.
- **Turn it all off:** switch off **Effects** in the panel's settings, or disable the extension.

## Credits

Tracking by [MediaPipe](https://github.com/google-ai-edge/mediapipe) 0.10.35 and Google's hand, face and selfie
segmentation models (Apache 2.0, see `vendor/LICENSE-mediapipe.txt`). All effect art, names and shapes are
original to this project. The Anime segment is anime *in style*: it copies no show's characters or moves. This
is a fan-style toy, not affiliated with any film, comics or animation studio, or with Google or Apple.
