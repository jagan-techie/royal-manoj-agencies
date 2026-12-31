import type { AppLang } from './translations';

export interface AutomotiveTerm {
  id: string;
  en: string;
  te: string; // Natural AP/Telangana Telugu + widely understood English technical loanwords
  hi: string; // Simple, conversational Hindi
  category:
    | 'engine'
    | 'drivetrain'
    | 'brakes'
    | 'suspension'
    | 'steering'
    | 'cooling'
    | 'filters'
    | 'electrical';
  aliases?: string[];
}

/**
 * Centralized Multilingual Automotive Spare-Parts Terminology Dictionary.
 * Preserves commonly recognized English technical terms where literal
 * textbook translation would confuse mechanics, retailers, or fleet buyers.
 */
export const AUTOMOTIVE_DICTIONARY: AutomotiveTerm[] = [
  { id: 'engine', en: 'Engine', te: 'ఇంజిన్ (Engine)', hi: 'इंजन (Engine)', category: 'engine', aliases: ['engin', 'enjin'] },
  { id: 'engine_mounting', en: 'Engine Mounting', te: 'ఇంజిన్ మౌంటింగ్', hi: 'इंजन माउंटिंग', category: 'engine', aliases: ['mount'] },
  { id: 'timing_belt', en: 'Timing Belt', te: 'టైమింగ్ బెల్ట్', hi: 'टाइमिंग बेल्ट', category: 'engine' },
  { id: 'clutch_plate', en: 'Clutch Plate', te: 'క్లచ్ ప్లేట్', hi: 'क्लच प्लेट', category: 'drivetrain', aliases: ['klutch plate', 'cluch plate'] },
  { id: 'gearbox', en: 'Gearbox', te: 'గేర్‌బాక్స్', hi: 'गियरबॉक्स', category: 'drivetrain', aliases: ['gear box', 'gairbox'] },
  { id: 'axle', en: 'Axle', te: 'యాక్సిల్', hi: 'एक्सल', category: 'drivetrain', aliases: ['axel'] },
  { id: 'differential', en: 'Differential', te: 'డిఫరెన్షియల్', hi: 'डिफरेंशियल', category: 'drivetrain', aliases: ['diff'] },
  { id: 'brake_shoe', en: 'Brake Shoe', te: 'బ్రేక్ షూ', hi: 'ब्रेक शू', category: 'brakes', aliases: ['brakeshoe'] },
  { id: 'brake_pad', en: 'Brake Pad', te: 'బ్రేక్ ప్యాడ్', hi: 'ब्रेक पैड', category: 'brakes', aliases: ['brakepad'] },
  { id: 'brake_drum', en: 'Brake Drum', te: 'బ్రేక్ డ్రమ్', hi: 'ब्रेक ड्रम', category: 'brakes', aliases: ['brakedrum'] },
  { id: 'suspension', en: 'Suspension', te: 'సస్పెన్షన్', hi: 'सस्पेंशन', category: 'suspension', aliases: ['suspention', 'kamani'] },
  { id: 'shock_absorber', en: 'Shock Absorber', te: 'షాక్ అబ్జార్బర్', hi: 'शॉक एब्जॉर्बर', category: 'suspension', aliases: ['shocker'] },
  { id: 'wheel_bearing', en: 'Wheel Bearing', te: 'వీల్ బేరింగ్', hi: 'व्हील बेयरिंग', category: 'suspension', aliases: ['bearing'] },
  { id: 'steering', en: 'Steering', te: 'స్టీరింగ్', hi: 'स्टीयरिंग', category: 'steering', aliases: ['stering', 'stearing'] },
  { id: 'radiator', en: 'Radiator', te: 'రేడియేటర్', hi: 'रेडिएटर', category: 'cooling', aliases: ['radiater'] },
  { id: 'water_pump', en: 'Water Pump', te: 'వాటర్ పంప్', hi: 'वाटर पंप', category: 'cooling' },
  { id: 'oil_filter', en: 'Oil Filter', te: 'ఆయిల్ ఫిల్టర్', hi: 'ऑयल फिल्टर', category: 'filters', aliases: ['oil fiter'] },
  { id: 'air_filter', en: 'Air Filter', te: 'ఎయిర్ ఫిల్టర్', hi: 'एयर फिल्टर', category: 'filters' },
  { id: 'fuel_pump', en: 'Fuel Pump', te: 'ఫ్యూయల్ పంప్', hi: 'फ्यूल पंप', category: 'filters', aliases: ['diesel pump'] },
  { id: 'alternator', en: 'Alternator', te: 'ఆల్టర్నేటర్', hi: 'अल्टरनेटर', category: 'electrical', aliases: ['alternater'] },
  { id: 'battery', en: 'Battery', te: 'బ్యాటరీ', hi: 'बैटरी', category: 'electrical' },
];

export function getAutomotiveTerm(id: string, lang: AppLang): string {
  const found = AUTOMOTIVE_DICTIONARY.find((t) => t.id === id);
  if (!found) return id;
  return found[lang] || found.en;
}
