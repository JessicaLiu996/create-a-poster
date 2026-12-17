# create a poster

**Agent Skill · Photo Collage Design**

Turn a handful of photos into one 3:4 scrapbook page with brush lettering, full-frame prints, and your own words.

![Nine existing scrapbook pages featuring pets, city scenes, a workspace, and a travel journal](assets/gallery.jpg)

*Seven finished monthly posters, a December format study, and a travel layout from the original collection. Identifying details are masked for display.*

## Install

```sh
npx skills add JessicaLiu996/create-a-poster
```

Choose your agent and installation scope. Open a new session and look for **create a poster** in its skills list.

Use a photo-capable agent. The local renderer requires Node.js 22.12 or newer and npm. If the runtime lacks the image libraries, run `npm install --omit=dev --no-audit --no-fund` inside the installed `create-a-poster` directory. HEIC files may also require ImageMagick with HEIF support or macOS image tools.

## Make a page

1. Attach photos and describe the moment. Point out anything that must stay in the frame.
2. Review the proposed layout and wording. You can leave out the caption or use just a month.
3. Approve the design to receive a **2160 × 2880 PNG**. For a revision, name the element you want to change.

The agent selects and arranges the material. Cutouts and custom lettering depend on the image tools available to your agent. The included renderer composites local files without uploading them. Your agent's own file handling depends on its settings.

## Credits

[MIT](LICENSE) covers the original code and documentation. [Ma Shan Zheng](https://github.com/googlefonts/mashanzheng) is distributed under the [SIL Open Font License 1.1](skills/create-a-poster/assets/fonts/OFL.txt). The gallery is for viewing only. Its photographs and artwork are excluded from the software license.
