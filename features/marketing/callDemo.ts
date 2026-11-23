// The landing's "hear a call" demo (R30): a SHORTENED quote call recreated with AI voices (Sarvam Bulbul: our
// agent's voice and a second voice for the fictional dealer), from TEAM_TEST card A. It is not a recording of a
// real call and the page says so; the real-call proof band waits for a consented recording (G1). The AI's lines
// follow docs/CALL_SCRIPT.md: AI and recording in the first sentence, a bare "हाँ" asked again (R29), a
// best-price ask without a number, and a read-back of the dealer's own figures. Audio: public/audio/call-demo/
// (scripts/call-demo-audio.ts). `en` is a gloss for the English page; the call itself is in Hindi.

export interface CallDemoLine {
  who: "ai" | "dealer";
  hi: string;
  en: string;
}

export const CALL_DEMO: readonly CallDemoLine[] = [
  {
    who: "ai",
    hi: "नमस्ते जी, ये मोलभाव से AI कॉल है, रमेश जी की तरफ़ से, और कॉल रिकॉर्ड हो रही है। मानसरोवर साइट पे कल सुबह दो टन बारह mm सरिया और डेढ़ सौ बोरी PPC सीमेंट चाहिए, पूरा माल स्टॉक में है?",
    en: "Hello, this is an AI call from Molbhav for Ramesh ji, and it's being recorded. We need 2 tons of 12 mm steel and 150 bags of PPC cement at the Mansarovar site tomorrow morning; is it all in stock?",
  },
  { who: "dealer", hi: "हाँ जी, पूरा माल है।", en: "Yes, it's all in stock." },
  { who: "ai", hi: "सरिया किलो के हिसाब से, और सीमेंट बोरी का क्या रेट है?", en: "What's the steel rate per kg, and the cement rate per bag?" },
  { who: "dealer", hi: "सरिया सत्तावन रुपये किलो, सीमेंट तीन सौ सत्तर रुपये बोरी, GST अलग।", en: "Steel ₹57 a kg, cement ₹370 a bag, GST extra." },
  { who: "ai", hi: "भाड़ा कितना लगेगा?", en: "How much is delivery?" },
  { who: "dealer", hi: "हाँ, वो हो जाएगा।", en: "Yes, that'll be fine." },
  { who: "ai", hi: "जी, भाड़ा कितने रुपये लगेगा, या फ्री है?", en: "Sure, but how many rupees for delivery, or is it free?" },
  { who: "dealer", hi: "भाड़ा फ्री है, उतराई छह सौ रुपये।", en: "Delivery is free, unloading ₹600." },
  {
    who: "ai",
    hi: "हम कुछ dealers से रेट ले रहे हैं। पक्के बिल पे, सब मिलाके, आपका सबसे कम आखिरी रेट क्या होगा?",
    en: "We're taking rates from a few dealers. With a GST bill, all-in, what's your lowest final rate?",
  },
  { who: "dealer", hi: "सरिया छप्पन रुपये पचास पैसे कर देंगे।", en: "We'll do the steel at ₹56.50." },
  {
    who: "ai",
    hi: "तो सरिया छप्पन रुपये पचास पैसे किलो, सीमेंट तीन सौ सत्तर रुपये बोरी, GST अलग, भाड़ा फ्री, उतराई छह सौ रुपये। सही है?",
    en: "So: steel ₹56.50 a kg, cement ₹370 a bag, GST extra, free delivery, ₹600 unloading. Is that right?",
  },
  { who: "dealer", hi: "हाँ, सही है।", en: "Yes, that's right." },
  { who: "ai", hi: "रेट के लिए धन्यवाद जी।", en: "Thank you for the rates." },
];

/** The clip for line i (1-based, zero-padded): public/audio/call-demo/01.mp3 … */
export function callDemoSrc(i: number): string {
  return `/audio/call-demo/${String(i + 1).padStart(2, "0")}.mp3`;
}
