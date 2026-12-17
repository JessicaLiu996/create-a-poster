# Local compositor

The agent prepares the layout. Keep photo paths and layout files in a local project folder outside the skill. Install the dependencies from [package.json](../package.json) in the skill directory if needed. Run `node scripts/poster.cjs <layout.json> <new-output.png>` from there with absolute paths to the project files.

## Layout format

Use a UTF-8 JSON object. Set `confirmed` to the boolean `true` only for an approved layout and copy. The flag cannot verify a conversation. Set `paper` to a CSS color and `layers` to a nonempty array in back-to-front order.

Coordinates use a 1080 × 1440 grid with the origin at the top left. The PNG export doubles both dimensions. Each layer has a `kind`. Except for screens, provide center coordinates `x`, `y` and optional clockwise `angle` in degrees. For photo layers, `src` is a local file relative to the JSON file or an absolute path. A leading `@/` resolves inside the bundled assets directory. Dimensions `w` and `h` are the maximum box including any paper border. The source fits proportionally.

| Kind | Additional fields and behavior |
| --- | --- |
| `image` | Use `src`, `w`, `h` for a background, heading, or prepared image. |
| `frame` | Add `edge` for border width, `paper` for the border color, and optional `tape` for an accent color. Tape needs at least 6 border units. |
| `sticker` | Supply an already isolated transparent PNG. Set `edge` and `paper` for the contour. The compositor does not segment subjects. |
| `text` | Set `text`, `size`, and `w`. Use explicit line breaks. Options include `leading`, `color`, `align` (left, center, right), `wave` (boolean), and `accent` for the underline. |
| `screen` | Supply the unaltered screenshot as `src`. Set `corners` to four [x, y] pairs clockwise from the top left and `screenRatio` to the physical display width divided by height. Mismatched ratios get black padding. |

Only images and stickers support deliberate edge cropping with `bleed` set to true. Leave it off for full photos. Inspect later layers for overlap even when the renderer reports the entire image was placed. Fix width errors by changing the layout or wrapping lines. Check font coverage, especially for emoji.

## Bundled artwork

The transparent month marks are `@/lettering/january.png`, `@/lettering/march.png`, `@/lettering/april.png`, `@/lettering/may.png`, and `@/lettering/june.png`. Use `@/paper/blue.png` or `@/paper/sage.png` for plain textured paper. The cream sheet `@/paper/february-cream.png` already includes February. For any other month, typeset the correct name or prepare a matching transparent mark. Check the spelling before export.
