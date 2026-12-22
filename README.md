# Spray wall

A shared graffiti wall for a big screen. People scan a QR code, and their phone becomes the spray can.

**Live site: [spray-wall-cx.vercel.app](https://spray-wall-cx.vercel.app/)**

<img src="docs/wall.png" alt="Brick wall with Grab a can sprayed on it, next to a large QR code" width="76%"> <img src="docs/can.png" alt="Phone controller showing a lime spray can and paint controls" width="20%">

## Use it

1. Open the [live site](https://spray-wall-cx.vercel.app/) on a laptop, TV or projector and go fullscreen.
2. Scan the QR code with a phone and tap **Start spraying**.
3. Shake the phone, or tap **Shake can**, to fill the can. A full can sprays for about nine seconds.
4. Drag on the pad to paint. Switch to **Motion** to aim by turning your wrist.

Up to 16 people can paint at once. Pick a can off the shelf to change colour, then choose a nozzle (mist, solid or splatter) and a size. The brick can paints in the wall colour, so it covers mistakes. The rainbow can opens a colour picker.

### Wall controls

The controls fade when the mouse is still. Move it to bring them back.

| Control | What it does |
| --- | --- |
| `Q` | Show or hide the QR code |
| `H` | Show or hide the controls |
| QR size | Resize the code so it scans from further away |
| Copy phone link | Copy the join link instead of scanning |
| Save PNG | Download the wall at 1920 × 1080 |
| Clear wall | Wipe the paint, after a confirmation |

## Run it locally

There is no build step and nothing to install. Serve the folder with any static server:

```sh
npx serve .
```

Phones can't reach `localhost`, and browsers only allow motion sensors over HTTPS. To test with a real phone, use a deployed preview or an HTTPS tunnel. For a quick check, use **Copy phone link** and open it in another tab.

## How it works

The wall creates a room through the public [PeerJS](https://peerjs.com/) server and puts the room ID in the QR code. Each phone then connects to the wall over WebRTC and sends its position, colour and pressure. The wall does all the painting on a canvas. There is no backend, and the paint lives only in the open wall tab, so save a PNG before you close or reload it.

| Path | Contents |
| --- | --- |
| `index.html`, `js/wall.js`, `css/wall.css` | The wall |
| `can.html`, `js/can.js`, `css/can.css` | The phone controller |
| `js/spray.js` | Spray rendering, shared by the wall and the nozzle previews |
| `js/lettering.js` | The "Grab a can" lettering, written with the same spray |
| `js/can-model.js`, `js/sound.js` | The 3D can, its shelf copies and its sounds |
| `css/base.css` | Colours, type and buttons used by both pages |
| `vendor/`, `fonts/` | Third-party code and type |

## Deploy

Host the folder as static files over HTTPS. On Vercel, import the repository with the **Other** preset and leave the build command empty.

## Troubleshooting

- **The phone stays on "Pairing…" or can't find the wall.** Reloading the wall makes a new room, so scan the code again. Some guest and office networks block WebRTC. Try mobile data.
- **Motion doesn't work.** Allow Motion & Orientation access when asked. Touch always works.

## Credits

Forked from [chenxuannnnnnn/spray-wall](https://github.com/chenxuannnnnnn/spray-wall).

- [PeerJS](https://github.com/peers/peerjs), MIT ([licence](vendor/peerjs-LICENSE.txt))
- [QR Code Generator for JavaScript](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT
- [Barlow Semi Condensed](https://github.com/jpt/barlow), SIL Open Font License ([licence](fonts/OFL.txt))
