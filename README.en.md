<p align="center"><img src="docs/gorseller/banner.png" alt="SignCaption: live Turkish captions" width="100%"></p>

<p align="center"><a href="README.md">Türkçe</a> · <strong>English</strong></p>

SignCaption is a free Chrome extension that turns speech into large, readable live captions. It is designed for people with hearing loss. There is no account, API key or time limit. The interface is in Turkish; it recognises Turkish, English and German speech.

## Features

- Captions from the microphone, or from a browser tab playing a meeting or video
- Adjustable text size and colours, with a warning when contrast is too low
- A separate caption window you can move and resize
- Clear messages when no sound arrives or the connection drops
- Renews itself before Chrome's five-minute recognition limit
- Copy, download as TXT, or delete the text

## Install

You need Chrome 135 or later on a computer. The extension is not on the Chrome Web Store.

1. Download the ZIP from [Releases](../../releases/latest) and extract it to a permanent folder.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the extracted folder.
4. Click the SignCaption icon, choose the language and sound source, and press **Altyazıyı başlat** (start captions).

It does not update itself. To update, extract the new ZIP into the same folder and press reload on `chrome://extensions`.

## Privacy

Recognition uses Chrome's built-in speech recognition, and **Chrome sends the audio to Google**. SignCaption cannot control how Google processes it. SignCaption itself has no server, analytics or ads, and it does not record audio. Captions stay in memory until you delete them or close the panel. See the [privacy policy in Turkish](GIZLILIK.md); the copy inside the extension has an English summary.

## Limits

- Captions can be wrong. Do not rely on them alone in medical, legal or emergency situations.
- It needs internet, and gives no punctuation or speaker names.
- It cannot capture desktop apps directly, and it does not recognise or produce sign language.
- Accuracy has been measured only with a synthetic voice ([method and results, in Turkish](docs/dogruluk.md)). It has not yet been tested with users with hearing loss.

## Develop

Node.js 24 or later: `npm ci`, `npm run build`, then load `dist`. Run `npm test` and `npm run typecheck` before sending a change.

[MIT licence](LICENSE)
