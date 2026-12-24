import type { BusinessProfile } from '@/types';
import { pendingQuestions } from '@/services/regulatory/engine';

/**
 * Deterministic demo fact extraction for voice and text statements.
 * It proposes candidates only. Nothing reaches the business twin until the
 * owner confirms the candidate. Works on Telugu, Hindi, English and code-mixed
 * text. It is not an LLM and does not claim perfect code-mixed recognition.
 */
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
  twenty: 20, thirty: 30, forty: 40, fifty: 50,
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, cheh: 6, saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11,
  'ఒక': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'పది': 10, 'పదకొండు': 11,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'दस': 10, 'ग्यारह': 11,
};

function wordToNumber(token: string): number | null {
  const t = token.trim().toLowerCase();
  if (/^\d+(?:\.\d+)?$/.test(t)) return Number(t);
  return WORD_NUM[t] ?? null;
}

function parseIndianMoney(text: string): { value: number; raw: string } | null {
  const t = text.toLowerCase();
  const croreLakh = t.match(/([a-z]+|\d+(?:\.\d+)?)\s*crore[^0-9a-z]{0,12}([a-z]+|\d+(?:\.\d+)?)\s*lakh/);
  if (croreLakh) {
    const c = wordToNumber(croreLakh[1]);
    const l = wordToNumber(croreLakh[2]);
    if (c !== null && l !== null) return { value: c + l / 100, raw: croreLakh[0] };
  }
  const crore = t.match(/([a-z]+|\d+(?:\.\d+)?)\s*crore/);
  if (crore) {
    const c = wordToNumber(crore[1]);
    if (c !== null) return { value: c, raw: crore[0] };
  }
  const lakh = t.match(/([a-z]+|\d+(?:\.\d+)?)\s*lakh/);
  if (lakh) {
    const l = wordToNumber(lakh[1]);
    if (l !== null) return { value: l / 100, raw: lakh[0] };
  }
  const digits = t.match(/(?:turnover|टर्नओवर|టర్నోవర్)[^0-9]{0,20}(\d{6,})/);
  if (digits) return { value: Number(digits[1]) / 10000000, raw: digits[0] };
  return null;
}

const STATE_PLACES: { pattern: RegExp; state: string; district?: string; municipality?: string }[] = [
  { pattern: /(hyderabad|secunderabad|rangareddy|ranga reddy|ghmc)/, state: 'Telangana', district: 'Hyderabad', municipality: 'Greater Hyderabad Municipal Corporation (GHMC)' },
  { pattern: /(warangal)/, state: 'Telangana', district: 'Warangal' },
  { pattern: /(karimnagar)/, state: 'Telangana', district: 'Karimnagar' },
  { pattern: /(nizamabad)/, state: 'Telangana', district: 'Nizamabad' },
  { pattern: /(khammam)/, state: 'Telangana', district: 'Khammam' },
  { pattern: /(nalgonda)/, state: 'Telangana', district: 'Nalgonda' },
  { pattern: /(medak|sangareddy)/, state: 'Telangana', district: 'Medak / Sangareddy' },
  { pattern: /(telangana)/, state: 'Telangana' },
  { pattern: /(andhra pradesh|vijayawada|visakhapatnam|vizag|guntur)/, state: 'Andhra Pradesh' },
  { pattern: /(karnataka|bengaluru|bangalore)/, state: 'Karnataka' },
  { pattern: /(maharashtra|mumbai|pune)/, state: 'Maharashtra' },
  { pattern: /(tamil nadu|chennai)/, state: 'Tamil Nadu' },
  { pattern: /(delhi)/, state: 'Delhi' },
  { pattern: /(gujarat|ahmedabad)/, state: 'Gujarat' },
  { pattern: /(west bengal|kolkata)/, state: 'West Bengal' },
];

const TALUKA_MUNICIPALITY: [RegExp, string][] = [
  [/(ghmc|greater hyderabad)/, 'Greater Hyderabad Municipal Corporation (GHMC)'],
  [/(warangal municipal|gwmc)/, 'Greater Warangal Municipal Corporation'],
  [/(karimnagar municipal)/, 'Karimnagar Municipal Corporation'],
  [/(nizamabad municipal)/, 'Nizamabad Municipal Corporation'],
  [/(hyderabad municipal)/, 'Greater Hyderabad Municipal Corporation (GHMC)'],
];

/** Deterministic candidate extraction for the iterative Lakshmi interview. */
export function extractFacts(text: string): ExtractedCandidate[] {
  const t = text.toLowerCase();
  const out: ExtractedCandidate[] = [];
  const push = (
    field: string,
    label: string,
    value: string,
    needsConfirmation: boolean,
    confidence: ExtractedCandidate['confidence'] = 'medium',
  ) => {
    if (!out.some((c) => c.field === field)) out.push({ field, label, value, needsConfirmation, confidence });
  };

  // Turnover (needs numeric read-back confirmation)
  const money = parseIndianMoney(text);
  if (money && money.value > 0) {
    const rounded = Math.round(money.value * 100) / 100;
    push('turnoverCrore', 'Annual turnover', String(rounded), true, 'medium');
  }

  // Tailoring activity
  if (/(tailor|darzi|दर्जी|దర్జీ|silai|sewing|stitching|alteration|kapda|कपड़ा|బట్టలు)/.test(t)) {
    push('activity', 'Business activity', 'Tailoring services', false, 'high');
  }

  // Premises ownership
  if (/(kiraye|kiraya|kiraaye|rent|rented|किराये|किराए|అద్దె|bhaade|lease)/.test(t)) {
    push('premisesOwnership', 'Premises', 'RENTED', true, 'medium');
  } else if (/(apni dukaan|apna ghar|own(ed)? (shop|premises)|स्वयं का|खुद की दुकान|సొంత దుకాణం|mera apna)/.test(t)) {
    push('premisesOwnership', 'Premises', 'OWNED', true, 'medium');
  }

  // Workforce count with people/worker unit
  const workers = t.match(
    /(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|ek|do|teen|tin|char|chaar|paanch|panch|das|gyarah|ऒక|ఒక|రెండు|మూడు|నాలుగు|ఐదు|पदी|एक|दो|तीन|चार|पाँच|पांच|दस|ग्यारह)\s*(?:logon|log|people|persons?|workers?|employees?|staff|karigar|kaarigar|कारीगर|लोग|मजदूर|మంది|సిబ్బంది|పనివాళ్లు)/,
  );
  if (workers) {
    const n = wordToNumber(workers[1]);
    if (n !== null) push('reportedWorkers', 'Reported workforce', String(n), true, 'medium');
  }

  // Owner inclusion in the count
  if (/(includes? me|including me|me included|i am also|main bhi|mai bhi|khud bhi|मैं भी|खुद भी|నేను కూడా|includes? the owner|including owner|total.*me)/.test(t)) {
    push('workforceIncludesOwner', 'Count includes owner', 'Yes', true, 'medium');
  } else if (/(not including me|excluding me|does not include me|without me|main nahi|मेरे बिना|నేను లేకుండా)/.test(t)) {
    push('workforceIncludesOwner', 'Count includes owner', 'No', true, 'medium');
  }

  // Trainees / contractors / part-time
  if (/(trainee|trainees|contractor|contractors|part[- ]time|apprentice|intern|ठेकेदार|प्रशिक्षु|ట్రెయినీ|కాంట్రాక్టర్)/.test(t)) {
    push('hasTraineesOrContractors', 'Trainees or contractors', 'Yes', true, 'medium');
  } else if (/(no trainees?|no contractors?|koi trainee nahi|koi contractor nahi|ట్రెయినీ లేరు|कोई प्रशिक्षु नहीं)/.test(t)) {
    push('hasTraineesOrContractors', 'Trainees or contractors', 'No', true, 'medium');
  }

  // Jurisdiction: state / district / municipality
  for (const place of STATE_PLACES) {
    if (place.pattern.test(t)) {
      push('state', 'State', place.state, false, 'high');
      if (place.district && place.state === 'Telangana') push('district', 'District', place.district, false, 'medium');
      if (place.municipality) push('municipality', 'Town / municipality', place.municipality, false, 'medium');
      break;
    }
  }
  if (!out.some((c) => c.field === 'municipality')) {
    for (const [re, value] of TALUKA_MUNICIPALITY) {
      if (re.test(t)) {
        push('municipality', 'Town / municipality', value, false, 'medium');
        break;
      }
    }
  }
  if (/(only telangana|sirf telangana|telangana mein hi|telangana lo ne|केवल तेलंगाना|तेलंगाना में ही|interstate nahi|no interstate|doosre state nahi)/.test(t)) {
    push('interstateOperations', 'Interstate operations', 'No', false, 'medium');
    push('operatingStatesConfirmed', 'Operating states', 'Telangana only', true, 'medium');
  } else if (/(interstate|other state|doosre state|dusre rajya|kisi aur state|another state|दूसरे राज्य|बाहर के राज्य|వేరే రాష్ట్రం)/.test(t)) {
    push('interstateOperations', 'Interstate operations', 'Yes', true, 'medium');
  }

  // Standalone shop vs manufacturing workshop
  if (/(manufactur|factory|कारखाना|फैक्ट्री|తయారీ|factory workshop)/.test(t)) {
    push('isManufacturingWorkshop', 'Manufacturing workshop', 'Yes', true, 'medium');
  } else if (/(standalone|only (a )?(tailoring )?shop|sirf dukaan|chhoti dukaan|not a factory|koi factory nahi|standalone shop|only tailoring)/.test(t)) {
    push('isManufacturingWorkshop', 'Manufacturing workshop', 'No', true, 'medium');
  }

  // More than one establishment
  if (/(two shops|do dukaan|2 shops|more than one|another shop|second shop|doosri dukaan|दूसरी दुकान|రెండు దుకాణాలు)/.test(t)) {
    push('premisesCount', 'Establishments', '2', true, 'medium');
  } else if (/(only one|ek hi dukaan|one shop|sirf ek|only one shop|ఒకే దుకాణం)/.test(t)) {
    push('premisesCount', 'Establishments', '1', true, 'medium');
  }

  // Commencement year
  const year = t.match(/(?:since|from|se|shuru|started|commenc\w*|खुली|శురువు|ప్రారంభం)[^0-9]{0,18}(19|20)\d{2}/);
  if (year) {
    const y = year[0].match(/(19|20)\d{2}/)?.[0];
    if (y) push('commencementDate', 'Commencement date', `${y}-01-01`, true, 'low');
  }

  // Verified investment (Udyam adjacent check)
  const inv = t.match(/(?:investment|invested|निवेश|పెట్టుబడి)[^0-9a-z]{0,16}([a-z]+|\d+(?:\.\d+)?)\s*(crore|lakh)/);
  if (inv) {
    const base = wordToNumber(inv[1]);
    if (base !== null) {
      const crore = inv[2] === 'lakh' ? base / 100 : base;
      push('investmentCrore', 'Investment (₹ crore)', String(Math.round(crore * 100) / 100), true, 'low');
    }
  }

  // Premises proof unable to supply
  if (/(no rent agreement|no rental deed|no lease|landlord.*(not|nahi|refus)|rent agreement nahi|rental deed nahi|किरायानामा नहीं|దస్తావేజు లేదు)/.test(t)) {
    push('premisesProofAvailable', 'Premises proof available', 'No', true, 'medium');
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

/** Next adaptive question from the profile, in the interview order. */
export function nextQuestion(profile: BusinessProfile): string {
  const q = pendingQuestions(profile);
  if (q.length === 0) {
    return 'All core facts are confirmed. Review the decision trace, upload supporting records and prepare the mock intimation.';
  }
  return q[0];
}

export const DEMO_UTTERANCES: { label: string; text: string }[] = [
  {
    label: 'First statement',
    text: 'Mein tailoring ki dukaan chalati hoon, saal ka 12 lakh turnover hai.',
  },
  {
    label: 'Answer: premises & staff',
    text: 'Dukaan kiraye pe hai, 3 log kaam karte hain.',
  },
  {
    label: 'Answer: Telangana, Hyderabad',
    text: 'Sirf Telangana mein kaam karti hoon, Hyderabad mein. GHMC area.',
  },
  {
    label: 'Answer: workforce clarification',
    text: 'Teen logon mein main bhi hoon. Koi trainee ya contractor nahi. Standalone tailoring shop hai, sirf ek dukaan, since 2021, only Telangana.',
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
