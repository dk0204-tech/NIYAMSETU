export interface ExtractedCandidate {
  field: string;
  label: string;
  value: string;
  /** Numeric values and uncertain classifications must be confirmed. */
  needsConfirmation: boolean;
  confidence: 'high' | 'medium' | 'low';
}

const WORD_NUM: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  'ఒక': 1, 'రెండు': 2, 'మూడు': 3, 'పది': 10, 'ఇరవై': 20, 'ముప్పై': 30,
  'एक': 1, 'दो': 2, 'तीन': 3, 'दस': 10, 'बीस': 20, 'तीस': 30,
};

function wordToNumber(token: string): number | null {
  if (/^\d+(\.\d+)?$/.test(token)) return Number(token);
  return WORD_NUM[token.toLowerCase()] ?? null;
}

function parseIndianMoney(text: string): { value: number; raw: string } | null {
  const t = text.toLowerCase();
  // "one crore twenty lakhs", "1 crore 20 lakh", "1.2 crore", "12000000"
  const croreLakh = t.match(/([a-z]+|\d+(?:\.\d+)?)\s*crore[^0-9a-z]{0,12}([a-z]+|\d+(?:\.\d+)?)\s*lakh/);
  if (croreLakh) {
    const c = wordToNumber(croreLakh[1]);
    const l = wordToNumber(croreLakh[2]);
    if (c !== null && l !== null) return { value: c + l / 100, raw: croreLakh[0] };
  }
  const lakh = t.match(/([a-z]+|\d+(?:\.\d+)?)\s*lakh/);
  const crore = t.match(/([a-z]+|\d+(?:\.\d+)?)\s*crore/);
  if (crore) {
    const c = wordToNumber(crore[1]);
    if (c !== null) return { value: c, raw: `${crore[0]}${lakh ? ` + ${lakh[0]}` : ''}` };
  }
  if (lakh) {
    const l = wordToNumber(lakh[1]);
    if (l !== null) {
      const extra = crore ? 0 : 0;
      return { value: l / 100 + extra, raw: lakh[0] };
    }
  }
  const digits = t.match(/(?:turnover|टर्नओवर|టర్నోవర్)[^0-9]{0,20}(\d{6,})/);
  if (digits) return { value: Number(digits[1]) / 10000000, raw: digits[0] };
  return null;
}

/** Deterministic demo extraction. Works on Telugu, Hindi, English and code-mixed text. */
export function extractFacts(text: string): ExtractedCandidate[] {
  const t = text.toLowerCase();
  const out: ExtractedCandidate[] = [];

  const money = parseIndianMoney(text);
  if (money && money.value > 0) {
    const rounded = Math.round(money.value * 100) / 100;
    out.push({
      field: 'turnoverCrore',
      label: 'Annual turnover',
      value: String(rounded),
      needsConfirmation: true,
      confidence: money.raw.length > 0 ? 'medium' : 'low',
    });
  }

  const places = ['hyderabad', 'secunderabad', 'telangana', 'warangal', 'vijayawada', 'vizag', 'visakhapatnam', 'guntur', 'delhi', 'mumbai', 'bengaluru', 'bangalore', 'chennai', 'pune'];
  const place = places.find((p) => t.includes(p));
  if (place) {
    const isTelangana = ['hyderabad', 'secunderabad', 'warangal', 'telangana'].includes(place);
    out.push({
      field: 'state',
      label: 'Location',
      value: isTelangana ? 'Telangana' : place.charAt(0).toUpperCase() + place.slice(1),
      needsConfirmation: false,
      confidence: 'high',
    });
  }

  const isMfg = /(manufactur|tayaru|chesthunna|తయార|बनात|उत्पादन|factory|unit)/.test(t);
  if (isMfg) {
    out.push({ field: 'activity', label: 'Business activity', value: 'Food manufacturing', needsConfirmation: false, confidence: 'high' });
  }

  const products: [RegExp, string][] = [
    [/(snack|namkeen|mixture|savoury|savory|chips|మురుకు|स्नैक)/, 'Packaged Indian savoury snacks'],
    [/(biscuit|cookie|bakery)/, 'Bakery products'],
    [/(pickle|achaar|achar)/, 'Pickles'],
    [/(sweet|mithai|laddu)/, 'Sweets and confectionery'],
    [/(masala|spice|powder)/, 'Spices and masala'],
  ];
  const prod = products.find(([re]) => re.test(t));
  if (prod) {
    out.push({ field: 'products', label: 'Product', value: prod[1], needsConfirmation: true, confidence: 'medium' });
  }

  if (/\b(import|इम्पोर्ट|దిగుమతి)/.test(t)) {
    out.push({ field: 'importing', label: 'Importing', value: 'Yes', needsConfirmation: true, confidence: 'medium' });
  }
  if (/\b(export|एक्सपोर्ट|ఎగుమతి)/.test(t)) {
    out.push({ field: 'exporting', label: 'Exporting', value: 'Yes', needsConfirmation: true, confidence: 'medium' });
  }

  const capacity = t.match(/(\d+(?:\.\d+)?)\s*(kg|kgs|kilograms)\s*(per\s*day|\/\s*day|a day)?/);
  if (capacity && /(day|kg)/.test(capacity[0])) {
    out.push({ field: 'capacityKgPerDay', label: 'Production capacity', value: capacity[1], needsConfirmation: true, confidence: 'medium' });
  }

  return out;
}

export function detectLanguage(text: string): string {
  if (/[\u0C00-\u0C7F]/.test(text)) {
    return /[a-zA-Z]{3,}/.test(text) ? 'Telugu–English (code-mixed)' : 'Telugu';
  }
  if (/[\u0900-\u097F]/.test(text)) {
    return /[a-zA-Z]{3,}/.test(text) ? 'Hindi–English (code-mixed)' : 'Hindi';
  }
  return 'English (India)';
}

export const DEMO_UTTERANCES: { label: string; text: string }[] = [
  {
    label: 'Telugu–English mix',
    text: 'Anna, nenu Hyderabad lo snacks manufacture chesthunna. Annual turnover one crore twenty lakhs undhi.',
  },
  {
    label: 'English',
    text: 'We manufacture packaged savoury snacks in Telangana. Our annual turnover is 2 crore and capacity is 500 kg per day.',
  },
  {
    label: 'Hindi',
    text: 'Hum Telangana mein snacks banate hain. Saal ka turnover do crore hai.',
  },
  {
    label: 'Telugu',
    text: 'మేము హైదరాబాద్ లో స్నాక్స్ తయారు చేస్తున్నాము. ఏడాది టర్నోవర్ ఒక కోటి ఇరవై లక్షలు.',
  },
];

/** Minimal Web Speech API typing for the optional browser speech engine. */
export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
