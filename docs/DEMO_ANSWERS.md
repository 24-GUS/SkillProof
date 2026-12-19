# Demo Answers — Ready to Paste (`prompts.json`)

Short, natural, zero-typing-delay answers matched directly to `data/answers/prompts.json` and `data/answers/sample_answers.csv` (the same strings wired to the one-click **Load Sample Answer** buttons on the `Assess` tab).

---

## Primary Live Demo Pair — Prompt `P1`

> **Prompt `P1` (`data/answers/prompts.json`):**  
> *"Explain to a shop owner what a database index is, in your own words."*

### 1. English (`A001` — human score: `4/4`)
```text
Think of the index at the back of a textbook. Without it you read every page to find a topic. With it you jump straight to the page. A database index is the same: a sorted shortcut so searches over lakhs of orders are quick. The cost is a bit more space and slower writes, so we index only what we search often, like customer phone.
```

### 2. Kannada (`A008` — human score: `3/4`)
```text
ಇಂಡೆಕ್ಸ್ ಎಂದರೆ ಪುಸ್ತಕದ ಹಿಂದಿನ ಪಟ್ಟಿ ಇದ್ದಂತೆ. ಅದರಿಂದ ನಮಗೆ ಬೇಕಾದ ಪುಟ ನೇರವಾಗಿ ಸಿಗುತ್ತದೆ. ಡೇಟಾಬೇಸ್‌ನಲ್ಲಿ ಹುಡುಕಾಟ ವೇಗವಾಗುತ್ತದೆ, ಆದರೆ ಸ್ವಲ್ಪ ಹೆಚ್ಚು ಜಾಗ ಬೇಕಾಗುತ್ತದೆ.
```

---

## Optional Backups (Only if Judges Ask for More)

| Prompt | Lang | Kit ID | Human Score | Ready-to-Paste Answer |
|---|---|---|---:|---|
| **`P1`** *(database index)* | Hindi | `A007` | `3/4` | इंडेक्स किताब के पीछे की सूची जैसा होता है। उससे हमें सीधे सही पन्ना मिल जाता है, पूरी किताब नहीं पढ़नी पड़ती। डेटाबेस में भी यही होता है, ढूँढना तेज़ हो जाता है, पर थोड़ी जगह ज़्यादा लगती है। |
| **`P2`** *(20% sales drop)* | English | `A009` | `4/4` | First I would check whether the drop is real and where: compare by week, product, city and channel. If it is only one channel, say ads, I check what changed there. Then website problems like checkout errors or slow pages, then stock-outs on top products, then price changes and competitors. I start with the data split because it narrows the cause cheaply before I guess. |
| **`P3`** *(project ownership)* | English | `A016` | `4/4` | I built a bus-pass tracker for my college. I wrote the database and the pass-expiry reminders; a friend did the screens. Early on, two students got the same pass number because I generated numbers from the date only. I found it by testing with 50 fake entries and fixed it with a unique ID. I would add a way to renew online next. |

---

## Notes for Demo Presenter
- On **`Assess`**, click **`Try Open Explanation (EN / ಕನ್ನಡ / हिन्दी)`** to load **`P1`** directly.
- Use the built-in **`Load Sample Answer (EN)`** or **`Load Sample Answer (ಕನ್ನಡ)`** pills for zero-delay entry, or paste directly from the code blocks above.
- Pasting triggers the advisory paste counter (`Signals: pastes=1`) — use it as a live talking point to show that signals stay **advisory only and never lower a learner's score**.
