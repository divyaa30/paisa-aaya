# पैसा आया? · Paisa Aaya

**A voice-first wage helpline for workers on India's rural jobs guarantee (VB-G RAM G).**

A worker presses one button and says, in her own words, *"Chhe din talab pe kaam kiya, payment nahi aaya."*
Paisa Aaya finds her job card from her name and village, tells her out loud whether her wages were
paid, stopped or are still pending (and why), and turns her spoken words into a formal written complaint
to the block office, with a complaint number she can quote. When the office marks it paid, her phone says:
*"Kamla Devi, aapka paisa aa gaya."*

Theme: **Livelihoods and small business**, Build for Bharat (Scaler × Wispr Flow), Round 2.

## Run it

```bash
docker compose up --build
```

Then open **http://localhost:8080** (worker app) and **http://localhost:8080/office.html** (block office).
No keys, accounts or setup are needed.

Without Docker: `python server.py` (Python 3.9+, standard library only).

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
| `src/nlu.js` | Turns Devanagari and Roman text into one form, matches dialect words, names and villages with small spelling errors allowed |
| `src/lines.js` | Every line the app speaks, in Hindi with English captions |
| `src/voice.js` | Speaking (Hindi voice at 0.9 speed) and listening; each input is a swappable "ear" |
| `src/store.js` | Complaints: through `server.py` when it runs, or in the browser when it doesn't |
| `src/complaint.js` | Builds the formal Hindi complaint letter |
| `src/data.js` | Test job cards (made up; see below) |
| `server.py` | Serves the app and stores complaints in one JSON file |

### Honest limits of this prototype

- **The payment records are made up.** The real records exist, but live access needs a district partner.
- **Speech recognition is the browser's**, so it works best in Chrome. Recognising dialect names outdoors
  hasn't been tested with real workers yet.
- **Understanding uses rules, not an AI model**, so it runs with no keys and no cost. It covers the demo's
  phrases and common dialect words, not every way of speaking.
- **The app never asks for Aadhaar, OTP or PIN.**

## Next: the finale

The code is split so each of these is an addition, not a rewrite:

- **Keypad phones:** a missed call or voice call runs the same `conversation.js` behind a phone line (IVR).
- **Live records:** a new data source replaces `data.js`; nothing else changes.
- **Better ears:** Wispr Flow's speech API or Bhashini as another "ear" in `voice.js`.
- **More languages:** another `lines` file plus dialect word lists.
- **Real delivery:** SMS receipt and a callback when the status changes.
