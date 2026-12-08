/* Raga data. Notation in the strings: S r R g G m M P d D n N (lowercase = komal, M = tivra Ma),
   "'" = upper octave, "," = lower octave. Pakad phrases are separated by "/". */
import { parsePhrases, parseSwaras } from './theory'

export type RagaTradition = 'Hindustani' | 'Carnatic'
export type TimeOfDay = 'Dawn' | 'Morning' | 'Afternoon' | 'Dusk' | 'Evening' | 'Night' | 'Late night' | 'Any time'

export const TIMES: { id: TimeOfDay; hours: string }[] = [
  { id: 'Dawn', hours: '4 to 7 am' },
  { id: 'Morning', hours: '7 am to noon' },
  { id: 'Afternoon', hours: 'noon to 4 pm' },
  { id: 'Dusk', hours: '4 to 7 pm' },
  { id: 'Evening', hours: '7 to 10 pm' },
  { id: 'Night', hours: '10 pm to midnight' },
  { id: 'Late night', hours: 'midnight to 4 am' },
  { id: 'Any time', hours: 'no fixed hour' },
]

export interface RagaDef {
  id: string
  name: string
  tradition: RagaTradition
  /** Hindustani that, or the Carnatic parent melakarta. */
  that: string
  /** Declared swaras as space separated notation, one octave. */
  swaras: string
  aroha: string
  avaroha: string
  pakad: string
  vadi: string
  samvadi: string
  time: TimeOfDay
  mood: string
  /** Tanpura first string: Pa suits most ragas, Ma or Ni when Pa is absent or weak. */
  tanpura: 'pa' | 'ma' | 'ni'
  note: string
}

export interface Raga extends Omit<RagaDef, 'swaras' | 'aroha' | 'avaroha' | 'pakad'> {
  /** Semitones above Sa (0..11) the raga uses. */
  swaras: number[]
  aroha: number[]
  avaroha: number[]
  pakad: number[][]
}

const DEFS: RagaDef[] = [
  { id: 'yaman', name: 'Yaman', tradition: 'Hindustani', that: 'Kalyan', swaras: 'S R G M P D N',
    aroha: "N, R G M P D N S'", avaroha: "S' N D P M G R S", pakad: 'N, R G R S / N, R G M P / M G R S',
    vadi: 'Ga', samvadi: 'Ni', time: 'Evening', mood: 'Serene, devotional, romantic', tanpura: 'pa',
    note: 'Uses tivra Ma with all other notes shuddha. Often the first evening raga a student learns.' },
  { id: 'bhairav', name: 'Bhairav', tradition: 'Hindustani', that: 'Bhairav', swaras: 'S r G m P d N',
    aroha: "S r G m P d N S'", avaroha: "S' N d P m G r S", pakad: 'G m d d P / G m r r S',
    vadi: 'Dha(k)', samvadi: 'Re(k)', time: 'Dawn', mood: 'Solemn, meditative, devotional', tanpura: 'pa',
    note: 'Komal Re and komal Dha, both given a slow, wide oscillation (andolan). A raga of the first light.' },
  { id: 'bhupali', name: 'Bhupali', tradition: 'Hindustani', that: 'Kalyan', swaras: 'S R G P D',
    aroha: "S R G P D S'", avaroha: "S' D P G R S", pakad: 'G R S D, S R G / P G / D P G R S',
    vadi: 'Ga', samvadi: 'Dha', time: 'Evening', mood: 'Peaceful, bright, content', tanpura: 'pa',
    note: 'A pentatonic raga with no Ma and no Ni. Also called Bhoopali; its Carnatic cousin is Mohanam.' },
  { id: 'bilawal', name: 'Bilawal', tradition: 'Hindustani', that: 'Bilawal', swaras: 'S R G m P D N',
    aroha: "S R G m P D N S'", avaroha: "S' N D P m G R S", pakad: 'G R G P / D N D P / m G R S',
    vadi: 'Dha', samvadi: 'Ga', time: 'Morning', mood: 'Bright, joyful, open', tanpura: 'pa',
    note: 'All shuddha notes, the same as the Western major scale and Carnatic Shankarabharanam.' },
  { id: 'kafi', name: 'Kafi', tradition: 'Hindustani', that: 'Kafi', swaras: 'S R g m P D n',
    aroha: "S R g m P D n S'", avaroha: "S' n D P m g R S", pakad: 'R g m P / g m g R S / n, S R g',
    vadi: 'Pa', samvadi: 'Sa', time: 'Night', mood: 'Playful, tender, folk-like', tanpura: 'pa',
    note: 'Komal Ga and komal Ni (like the Dorian mode). Loved in thumri, dadra and Holi songs.' },
  { id: 'khamaj', name: 'Khamaj', tradition: 'Hindustani', that: 'Khamaj', swaras: 'S R G m P D N n',
    aroha: "S G m P D N S'", avaroha: "S' n D P m G R S", pakad: "N, S G m G / P D n D P / m G R S",
    vadi: 'Ga', samvadi: 'Ni', time: 'Night', mood: 'Romantic, light, flirtatious', tanpura: 'pa',
    note: 'Shuddha Ni going up and komal Ni coming down. Re is skipped in the ascent. Typical of thumri.' },
  { id: 'bhimpalasi', name: 'Bhimpalasi', tradition: 'Hindustani', that: 'Kafi', swaras: 'S R g m P D n',
    aroha: "n, S g m P n S'", avaroha: "S' n D P m g R S", pakad: "n, S m / m P / g m / g R S",
    vadi: 'Ma', samvadi: 'Sa', time: 'Afternoon', mood: 'Longing, tender, pleading', tanpura: 'pa',
    note: 'Re and Dha are left out of the ascent. A raga of the long afternoon.' },
  { id: 'bageshree', name: 'Bageshree', tradition: 'Hindustani', that: 'Kafi', swaras: 'S R g m P D n',
    aroha: "n, S g m D n S'", avaroha: "S' n D m g R S", pakad: "D, n, S m / m g m D / m g R S",
    vadi: 'Ma', samvadi: 'Sa', time: 'Late night', mood: 'Longing, romantic, still', tanpura: 'pa',
    note: 'Pa is used only lightly in the descent and Re is passed over quickly. A raga of the deep night.' },
  { id: 'durga', name: 'Durga', tradition: 'Hindustani', that: 'Bilawal', swaras: 'S R m P D',
    aroha: "S R m P D S'", avaroha: "S' D P m R S", pakad: "D, S R / m R / P m / D P / m R S",
    vadi: 'Ma', samvadi: 'Sa', time: 'Night', mood: 'Calm, strong, devotional', tanpura: 'pa',
    note: 'A pentatonic raga on the shuddha scale without Ga and Ni.' },
  { id: 'malkauns', name: 'Malkauns', tradition: 'Hindustani', that: 'Bhairavi', swaras: 'S g m d n',
    aroha: "S g m d n S'", avaroha: "S' n d m g S", pakad: "n, S g m g S / d, n, S / m g S",
    vadi: 'Ma', samvadi: 'Sa', time: 'Late night', mood: 'Deep, grave, meditative', tanpura: 'ma',
    note: 'A pentatonic raga with no Re and no Pa, so a Ma or Ni tanpura often sounds best. Its Carnatic cousin is Hindolam.' },
  { id: 'todi', name: 'Todi', tradition: 'Hindustani', that: 'Todi', swaras: 'S r g M P d N',
    aroha: "S r g M P d N S'", avaroha: "S' N d P M g r S", pakad: "d, N, S r g / r g r S / g M d P M g r S",
    vadi: 'Dha(k)', samvadi: 'Ga(k)', time: 'Morning', mood: 'Serious, yearning, pleading', tanpura: 'pa',
    note: 'Komal Re, Ga and Dha with tivra Ma. A grand raga of the late morning.' },
  { id: 'marwa', name: 'Marwa', tradition: 'Hindustani', that: 'Marwa', swaras: 'S r G M D N',
    aroha: "N, r G M D N r'", avaroha: "r' N D M G r S", pakad: "N, D, r G / M G r / D M G r / N, r S",
    vadi: 'Re(k)', samvadi: 'Dha', time: 'Dusk', mood: 'Restless, searching, at the edge of day', tanpura: 'ni',
    note: 'Pa is left out and Sa is touched lightly, so the usual Pa tuning would clash. Tune the tanpura to Ni.' },
  { id: 'des', name: 'Des', tradition: 'Hindustani', that: 'Khamaj', swaras: 'S R G m P D N n',
    aroha: "S R m P N S'", avaroha: "S' n D P D m G R S", pakad: "R m P N S' n D P / D m G / R S",
    vadi: 'Re', samvadi: 'Pa', time: 'Night', mood: 'Joyful, monsoon-like, patriotic', tanpura: 'pa',
    note: 'Ga and Dha are skipped going up, and both Ni are used. Associated with the rains.' },
  { id: 'darbari', name: 'Darbari Kanada', tradition: 'Hindustani', that: 'Asavari', swaras: 'S R g m P d n',
    aroha: "S R g m P d n S'", avaroha: "S' d n P m P g m R S", pakad: "g m R S / d, n, S R S",
    vadi: 'Re', samvadi: 'Pa', time: 'Late night', mood: 'Majestic, deep, inward', tanpura: 'pa',
    note: 'Komal Ga is sung low and with a slow, wide andolan. A raga of great gravity, associated with the royal court.' },

  { id: 'mayamalavagowla', name: 'Mayamalavagowla', tradition: 'Carnatic', that: 'Melakarta 15', swaras: 'S r G m P d N',
    aroha: "S r G m P d N S'", avaroha: "S' N d P m G r S", pakad: "S r G r S / N, S r G m P / d P m G r S",
    vadi: 'Re(k)', samvadi: 'Dha(k)', time: 'Dawn', mood: 'Devotional, grounded, early morning', tanpura: 'pa',
    note: 'The first raga taught to Carnatic students. Same notes as Bhairav. Carnatic ragas have no fixed vadi, so these are prominent (amsa) notes.' },
  { id: 'shankarabharanam', name: 'Shankarabharanam', tradition: 'Carnatic', that: 'Melakarta 29', swaras: 'S R G m P D N',
    aroha: "S R G m P D N S'", avaroha: "S' N D P m G R S", pakad: "S G R G P / D P m G R S / P D N S'",
    vadi: 'Ga', samvadi: 'Pa', time: 'Any time', mood: 'Bright, majestic, full', tanpura: 'pa',
    note: 'The Carnatic parent of the major scale, same notes as Bilawal. Its notes shown are prominent (amsa) notes.' },
  { id: 'kalyani', name: 'Kalyani', tradition: 'Carnatic', that: 'Melakarta 65 (Mechakalyani)', swaras: 'S R G M P D N',
    aroha: "S R G M P D N S'", avaroha: "S' N D P M G R S", pakad: "R G M P / M G R S / N, R G M P D N S'",
    vadi: 'Ga', samvadi: 'Dha', time: 'Evening', mood: 'Radiant, joyful, expansive', tanpura: 'pa',
    note: 'Tivra Ma with all other notes shuddha, same notes as Yaman. Its notes shown are prominent (amsa) notes.' },
  { id: 'mohanam', name: 'Mohanam', tradition: 'Carnatic', that: 'Janya of Melakarta 28', swaras: 'S R G P D',
    aroha: "S R G P D S'", avaroha: "S' D P G R S", pakad: "G R S / R G P / D P G / R G R S",
    vadi: 'Ga', samvadi: 'Dha', time: 'Any time', mood: 'Charming, open, joyful', tanpura: 'pa',
    note: 'A pentatonic raga, same notes as Bhupali. Its notes shown are prominent (amsa) notes.' },
  { id: 'hindolam', name: 'Hindolam', tradition: 'Carnatic', that: 'Janya of Melakarta 20', swaras: 'S g m d n',
    aroha: "S g m d n S'", avaroha: "S' n d m g S", pakad: "g m d n / d m g S / g m d m g S",
    vadi: 'Ma', samvadi: 'Sa', time: 'Any time', mood: 'Calm, tender, wistful', tanpura: 'ma',
    note: 'A pentatonic raga, same notes as Malkauns. Its notes shown are prominent (amsa) notes.' },
  { id: 'hamsadhwani', name: 'Hamsadhwani', tradition: 'Carnatic', that: 'Janya of Melakarta 29', swaras: 'S R G P N',
    aroha: "S R G P N S'", avaroha: "S' N P G R S", pakad: "N, S R G P N / P G R G R S / G P N S'",
    vadi: 'Ga', samvadi: 'Ni', time: 'Evening', mood: 'Auspicious, bright, celebratory', tanpura: 'pa',
    note: 'A pentatonic raga, often opening a concert. It skips Ma and Dha. Its notes shown are prominent (amsa) notes.' },
]

const pcSet = (src: string) => [...new Set(parseSwaras(src))].sort((a, b) => a - b)

export const RAGAS: readonly Raga[] = DEFS.map((d) => ({
  ...d,
  swaras: pcSet(d.swaras),
  aroha: parseSwaras(d.aroha),
  avaroha: parseSwaras(d.avaroha),
  pakad: parsePhrases(d.pakad),
}))

export const getRaga = (id: string): Raga => RAGAS.find((r) => r.id === id) ?? RAGAS[0]

/** Distinct "that" / melakarta groups, in data order. */
export const THATS: string[] = [...new Set(DEFS.map((d) => d.that))]

/** True if the pitch class (0..11) belongs to the raga. */
export const inRaga = (r: Raga, pc: number) => r.swaras.includes(((pc % 12) + 12) % 12)
