// Indian cities for "your city" pickers (the waitlist, R54): a list to choose from, and the nearest one to a
// location the browser gives. The location is matched here, on the device; it is never sent anywhere.
// Coordinates are city centres, to about 1 km.

export interface IndiaCity {
  en: string;
  hi: string;
  lat: number;
  lng: number;
}

export const INDIA_CITIES: readonly IndiaCity[] = [
  { en: "Delhi", hi: "दिल्ली", lat: 28.6139, lng: 77.209 },
  { en: "Mumbai", hi: "मुंबई", lat: 19.076, lng: 72.8777 },
  { en: "Bengaluru", hi: "बेंगलुरु", lat: 12.9716, lng: 77.5946 },
  { en: "Hyderabad", hi: "हैदराबाद", lat: 17.385, lng: 78.4867 },
  { en: "Ahmedabad", hi: "अहमदाबाद", lat: 23.0225, lng: 72.5714 },
  { en: "Chennai", hi: "चेन्नई", lat: 13.0827, lng: 80.2707 },
  { en: "Kolkata", hi: "कोलकाता", lat: 22.5726, lng: 88.3639 },
  { en: "Pune", hi: "पुणे", lat: 18.5204, lng: 73.8567 },
  { en: "Jaipur", hi: "जयपुर", lat: 26.9124, lng: 75.7873 },
  { en: "Indore", hi: "इंदौर", lat: 22.7196, lng: 75.8577 },
  { en: "Surat", hi: "सूरत", lat: 21.1702, lng: 72.8311 },
  { en: "Lucknow", hi: "लखनऊ", lat: 26.8467, lng: 80.9462 },
  { en: "Kanpur", hi: "कानपुर", lat: 26.4499, lng: 80.3319 },
  { en: "Nagpur", hi: "नागपुर", lat: 21.1458, lng: 79.0882 },
  { en: "Bhopal", hi: "भोपाल", lat: 23.2599, lng: 77.4126 },
  { en: "Patna", hi: "पटना", lat: 25.5941, lng: 85.1376 },
  { en: "Vadodara", hi: "वडोदरा", lat: 22.3072, lng: 73.1812 },
  { en: "Visakhapatnam", hi: "विशाखापत्तनम", lat: 17.6868, lng: 83.2185 },
  { en: "Ludhiana", hi: "लुधियाना", lat: 30.901, lng: 75.8573 },
  { en: "Agra", hi: "आगरा", lat: 27.1767, lng: 78.0081 },
  { en: "Nashik", hi: "नासिक", lat: 19.9975, lng: 73.7898 },
  { en: "Noida", hi: "नोएडा", lat: 28.5355, lng: 77.391 },
  { en: "Gurugram", hi: "गुरुग्राम", lat: 28.4595, lng: 77.0266 },
  { en: "Ghaziabad", hi: "गाज़ियाबाद", lat: 28.6692, lng: 77.4538 },
  { en: "Faridabad", hi: "फ़रीदाबाद", lat: 28.4089, lng: 77.3178 },
  { en: "Meerut", hi: "मेरठ", lat: 28.9845, lng: 77.7064 },
  { en: "Rajkot", hi: "राजकोट", lat: 22.3039, lng: 70.8022 },
  { en: "Varanasi", hi: "वाराणसी", lat: 25.3176, lng: 82.9739 },
  { en: "Prayagraj", hi: "प्रयागराज", lat: 25.4358, lng: 81.8463 },
  { en: "Ranchi", hi: "रांची", lat: 23.3441, lng: 85.3096 },
  { en: "Jabalpur", hi: "जबलपुर", lat: 23.1815, lng: 79.9864 },
  { en: "Gwalior", hi: "ग्वालियर", lat: 26.2183, lng: 78.1828 },
  { en: "Ujjain", hi: "उज्जैन", lat: 23.1765, lng: 75.7885 },
  { en: "Raipur", hi: "रायपुर", lat: 21.2514, lng: 81.6296 },
  { en: "Amritsar", hi: "अमृतसर", lat: 31.634, lng: 74.8723 },
  { en: "Jalandhar", hi: "जालंधर", lat: 31.326, lng: 75.5762 },
  { en: "Chandigarh", hi: "चंडीगढ़", lat: 30.7333, lng: 76.7794 },
  { en: "Dehradun", hi: "देहरादून", lat: 30.3165, lng: 78.0322 },
  { en: "Jodhpur", hi: "जोधपुर", lat: 26.2389, lng: 73.0243 },
  { en: "Udaipur", hi: "उदयपुर", lat: 24.5854, lng: 73.7125 },
  { en: "Kota", hi: "कोटा", lat: 25.2138, lng: 75.8648 },
  { en: "Ajmer", hi: "अजमेर", lat: 26.4499, lng: 74.6399 },
  { en: "Bikaner", hi: "बीकानेर", lat: 28.0229, lng: 73.3119 },
  { en: "Alwar", hi: "अलवर", lat: 27.553, lng: 76.6346 },
  { en: "Sikar", hi: "सीकर", lat: 27.6094, lng: 75.1399 },
  { en: "Bareilly", hi: "बरेली", lat: 28.367, lng: 79.4304 },
  { en: "Aligarh", hi: "अलीगढ़", lat: 27.8974, lng: 78.088 },
  { en: "Gorakhpur", hi: "गोरखपुर", lat: 26.7606, lng: 83.3732 },
  { en: "Dhanbad", hi: "धनबाद", lat: 23.7957, lng: 86.4304 },
  { en: "Guwahati", hi: "गुवाहाटी", lat: 26.1445, lng: 91.7362 },
  { en: "Bhubaneswar", hi: "भुवनेश्वर", lat: 20.2961, lng: 85.8245 },
  { en: "Coimbatore", hi: "कोयंबटूर", lat: 11.0168, lng: 76.9558 },
  { en: "Madurai", hi: "मदुरै", lat: 9.9252, lng: 78.1198 },
  { en: "Mysuru", hi: "मैसूरु", lat: 12.2958, lng: 76.6394 },
  { en: "Hubballi", hi: "हुब्बल्ली", lat: 15.3647, lng: 75.124 },
  { en: "Vijayawada", hi: "विजयवाड़ा", lat: 16.5062, lng: 80.648 },
  { en: "Kochi", hi: "कोच्चि", lat: 9.9312, lng: 76.2673 },
  { en: "Thiruvananthapuram", hi: "तिरुवनंतपुरम", lat: 8.5241, lng: 76.9366 },
  { en: "Srinagar", hi: "श्रीनगर", lat: 34.0837, lng: 74.7973 },
];

/** Beyond this, a location is not "in" any listed city: the person types theirs. */
export const NEAREST_CITY_MAX_KM = 50;

/** Great-circle distance in km. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The listed city nearest to a location, if one is within NEAREST_CITY_MAX_KM; else null. */
export function nearestCity(at: { lat: number; lng: number }): IndiaCity | null {
  let best: IndiaCity | null = null;
  let bestKm = Infinity;
  for (const c of INDIA_CITIES) {
    const km = distanceKm(at, c);
    if (km < bestKm) {
      best = c;
      bestKm = km;
    }
  }
  return bestKm <= NEAREST_CITY_MAX_KM ? best : null;
}
