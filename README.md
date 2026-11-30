# Dukaan Voice

A voice-first shop transaction prototype for small kirana stores.

## Run locally
1. Install Node.js 20 or later.
2. Run `npm install`.
3. Run `npm run dev`.
4. Open `http://localhost:3000`.

## Run with Docker
Run `docker compose up --build`, then open `http://localhost:3000`.

## Voice support
The prototype uses the browser Web Speech API (SpeechRecognition and SpeechSynthesis). Use a recent version of Google Chrome and allow microphone access. Select Telugu (India), Hindi (India), or English (India) in the language selector.

Speech recognition availability and accuracy depend on the browser, operating system, microphone, language pack, network, and background noise. If recognition is unavailable, use the editable transcript box and type a test transaction.

## Data
Transactions are stored in this browser's localStorage. This is a hackathon demo, not a production accounting system. Data is local to the browser/device and is not synced across devices.

## Example phrases
- `Ramesh bought 2 kg rice and 1 litre oil for 250 rupees on credit`
- `Ramesh ki 2 kilo biyyam 1 litre oil 250 rupay udhaar`
- `Add 500 rupees cash sale for Sita`

The app asks for confirmation before saving. Review every extracted amount and customer before confirming.