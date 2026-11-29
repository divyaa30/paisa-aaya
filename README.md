# पैसा आया? · Paisa Aaya

**A voice-first wage helpline for workers on India's rural jobs guarantee (VB-G RAM G).**

A worker presses one button and says, in her own words, *"Chhe din talab pe kaam kiya, payment nahi aaya."*
Paisa Aaya finds her job card from her name and village, tells her out loud whether her wages were
paid, stopped or are still pending (and why), and turns her spoken words into a formal written complaint
to the block office, with a complaint number she can quote. When the office marks it paid, her phone says:
*"Kamla Devi, aapka paisa aa gaya."*

It speaks **Hindi, Bengali (বাংলা) and English**. The worker taps her language, or just starts talking:
the first thing she says picks the language. The block office still gets a formal Hindi letter,
with her own words quoted in the language she spoke.

Theme: **Livelihoods and small business**, Build for Bharat (Scaler × Wispr Flow), Round 2.

**Demo video (96 seconds):** https://youtu.be/fSxhyVqqxAI

## Try it live

- Worker app: **https://paisa-aaya.onrender.com**
- Block office: **https://paisa-aaya.onrender.com/office.html**

Open both side by side in Chrome. It runs on a free plan: after a quiet spell the first visit can take
about a minute to wake up, and test complaints are cleared when it restarts.

## Install it on a phone

Paisa Aaya is a Progressive Web App: no app store, no download over a slow network.

- **Android (Chrome):** open the live link and tap **⬇ इंस्टॉल** at the top, or *Add to Home screen* in the menu.
  It installs as *पैसा आया?* with its own icon and opens full screen.
- **iPhone (Safari):** tap Share, then *Add to Home Screen*.
- **Block office:** open `/office.html` and press **⬇ ऐप इंस्टॉल करें**: it installs as a separate app.

Once opened, it also starts with **no signal**: the screens and the understanding run on the phone,
so a worker can still check how to complain and hear the questions. A complaint made offline is saved
on the phone only; sending it to the office when the signal returns is the next step. Complaint data
is never cached, so the office always sees live numbers.

## Run it

```bash
docker compose up --build
```

Then open **http://localhost:8080** (worker app) and **http://localhost:8080/office.html** (block office).
No keys, accounts or setup are needed.

Without Docker: `python server.py` (Python 3.9+, standard library only).

### Environment variables and API keys

**No API keys or secrets are used.** Speech recognition and the spoken voice run in the browser.
The app starts without a `.env` file. Two optional settings, both with working defaults
(also listed in [`.env.example`](.env.example)):

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `8080` | Port the server listens on |
| `DATA_DIR` | `./data` (in Docker: `/app/data`, kept in a named volume) | Folder where complaints are saved |

**Use Chrome** for speech recognition. In any browser you can type instead: open
*"Try without a mic"* and use the sample phrases, which go through the same understanding as speech.

## Try these

| Say or type | What happens |
|---|---|
| `छह दिन तालाब पे काम किया, पेमेंट नहीं आया` → `कमला देवी, बरवाडीह` → `रमेश` → `हाँ` → `हाँ` | Two Kamla Devis in one village, so it asks the husband's name. Pending 22 days, complaint filed |
| `payment nahi aaya` → `Kamala Barwadi` → `suresh` → `haan` | Misheard name and village still match. Record says paid, so it asks if the money arrived |
| `मेरा पैसा नहीं आया` → `फूलमती` → `रामपुर` | Rejected: explains that Aadhaar isn't linked and what to do |
| `विमला, बरवाडीह` | No such worker: asks again, then offers an unverified complaint |
| Mumble twice | Switches to yes/no questions; after three tries, promises a call back |
| `पैसा नहीं आया` → `रामू, रामपुर` → `हाँ` → `हाँ, पैसा नहीं मिला, शिकायत करो` | A male worker (told apart by his father's name). "Yes, money didn't come, file it" is understood as yes |
| `मेरी शिकायत 4721 का क्या हुआ?` | Reads out the complaint's status and the office's last reply |
| Tap **বাংলা**, then `ছয় দিন পুকুরে কাজ করেছি, টাকা আসেনি` → `কমলা দেবী, বরওয়াডিহ` → `রমেশ` → `হ্যাঁ` → `হ্যাঁ` | The same flow in Bengali, with Bengali digits. The office sees a বাংলা badge |
| `my wages have not come` → `Phoolmati, Rampur` → `yes` | Switches to English by itself, from the first sentence |

Close and reopen the worker page after filing: it remembers the complaint and offers to read its status.

Then open the office page: the new complaint opens by itself. Send a reply or press **भुगतान हो गया**
(paid), and the worker's screen speaks it.

Tests: open **http://localhost:8080/tests.html**.

## How it is built

```
voice in ──► understanding ──► conversation ──► voice out + cards
(browser     (nlu.js: word      (conversation.js:    (voice.js, app.js)
 speech or    lists, dialects,   steps, retries,
 typing)      fuzzy names)       yes/no fallbacks)
                                      │
                                      ▼
                              store.js ◄──► server.py ◄──► office.html
                              (complaints, shared between phone and office)
```

| File | Job |
|---|---|
| `src/conversation.js` | The whole dialogue as a state machine. No screen or mic code, so it can run behind a phone line too |
| `src/nlu.js` | Turns Devanagari, Bengali and Roman text into one form, matches dialect words, names and villages with small spelling errors allowed. Reads yes/no in the light of the question asked |
| `src/langs/` | One file per language (`hi.js`, `bn.js`, `en.js`): every spoken line, screen label, sample phrase and word list. `index.js` picks the language from what was said |
| `src/voice.js` | Speaking (one voice per language, 0.9 speed) and listening; each input is a swappable "ear" |
| `src/store.js` | Complaints: through `server.py` when it runs, or in the browser when it doesn't |
| `src/complaint.js` | Builds the formal Hindi complaint letter |
| `src/data.js` | Test job cards (made up; see below) |
| `server.py` | Serves the app and stores complaints in one JSON file |
| `manifest.webmanifest`, `office.webmanifest`, `sw.js`, `src/pwa.js`, `icons/` | Makes both screens installable apps that open offline |

### Honest limits of this prototype

- **The payment records are made up.** The real records exist, but live access needs a district partner.
- **Speech recognition is the browser's**, so it works best in Chrome. Recognising dialect names outdoors
  hasn't been tested with real workers yet.
- **Understanding uses rules, not an AI model**, so it runs with no keys and no cost. It covers the demo's
  phrases and common dialect words, not every way of speaking.
- **Bengali lines were written for the prototype** and need a review by a native speaker.
- **Voices depend on the device.** Desktop Chrome on Mac and Windows has Hindi and Bengali voices; if a
  phone lacks one, the line is still shown on screen.
- **The app never asks for Aadhaar, OTP or PIN.**

## Next: the finale

The code is split so each of these is an addition, not a rewrite:

- **Keypad phones:** a missed call or voice call runs the same `conversation.js` behind a phone line (IVR).
- **Live records:** a new data source replaces `data.js`; nothing else changes.
- **Better ears:** Wispr Flow's speech API or Bhashini as another "ear" in `voice.js`.
- **More languages:** copy `src/langs/hi.js`, translate it, add it to `src/langs/index.js`. Names in
  Gujarati, Odia, Punjabi and South Indian scripts already match through transliteration. Languages with
  no browser voice (Santali, Ho, Kurukh) need Bhashini as the ear and voice.
- **Real delivery:** SMS receipt and a callback when the status changes.
