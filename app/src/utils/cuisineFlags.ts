const CUISINE_FLAGS: Record<string, string> = {
  // East Asian
  Chinese: '\u{1F1E8}\u{1F1F3}',
  Japanese: '\u{1F1EF}\u{1F1F5}',
  Korean: '\u{1F1F0}\u{1F1F7}',
  Thai: '\u{1F1F9}\u{1F1ED}',
  Vietnamese: '\u{1F1FB}\u{1F1F3}',
  Filipino: '\u{1F1F5}\u{1F1ED}',
  Malaysian: '\u{1F1F2}\u{1F1FE}',
  Indonesian: '\u{1F1EE}\u{1F1E9}',
  Taiwanese: '\u{1F1F9}\u{1F1FC}',

  // South Asian
  Indian: '\u{1F1EE}\u{1F1F3}',
  Pakistani: '\u{1F1F5}\u{1F1F0}',
  Bangladeshi: '\u{1F1E7}\u{1F1E9}',
  SriLankan: '\u{1F1F1}\u{1F1F0}',
  Nepalese: '\u{1F1F3}\u{1F1F5}',
  SouthAsian: '\u{1F1EE}\u{1F1F3}',

  // European
  Italian: '\u{1F1EE}\u{1F1F9}',
  French: '\u{1F1EB}\u{1F1F7}',
  Spanish: '\u{1F1EA}\u{1F1F8}',
  Greek: '\u{1F1EC}\u{1F1F7}',
  German: '\u{1F1E9}\u{1F1EA}',
  British: '\u{1F1EC}\u{1F1E7}',
  Portuguese: '\u{1F1F5}\u{1F1F9}',
  Russian: '\u{1F1F7}\u{1F1FA}',
  Irish: '\u{1F1EE}\u{1F1EA}',
  Dutch: '\u{1F1F3}\u{1F1F1}',
  Belgian: '\u{1F1E7}\u{1F1EA}',
  Swiss: '\u{1F1E8}\u{1F1ED}',
  Scandinavian: '\u{1F1F8}\u{1F1EA}',
  EasternEuropean: '\u{1F30D}',
  Turkish: '\u{1F1F9}\u{1F1F7}',

  // American
  American: '\u{1F1FA}\u{1F1F8}',
  Mexican: '\u{1F1F2}\u{1F1FD}',
  Brazilian: '\u{1F1E7}\u{1F1F7}',
  Cajun: '\u{1F1FA}\u{1F1F8}',
  Caribbean: '\u{1F334}',
  LatinAmerican: '\u{1F30E}',
  Peruvian: '\u{1F1F5}\u{1F1EA}',
  Argentine: '\u{1F1E6}\u{1F1F7}',
  Southern: '\u{1F1FA}\u{1F1F8}',

  // Middle Eastern
  MiddleEastern: '\u{1F30D}',
  Lebanese: '\u{1F1F1}\u{1F1E7}',
  Persian: '\u{1F1EE}\u{1F1F7}',
  Israeli: '\u{1F1EE}\u{1F1F1}',
  Arabic: '\u{1F1F8}\u{1F1E6}',
  Moroccan: '\u{1F1F2}\u{1F1E6}',

  // African
  African: '\u{1F30D}',
  Ethiopian: '\u{1F1EA}\u{1F1F9}',
  NorthAfrican: '\u{1F30D}',
  WestAfrican: '\u{1F30D}',
  SouthAfrican: '\u{1F1FF}\u{1F1E6}',
};

export function getCuisineFlag(cuisine: string): string {
  return CUISINE_FLAGS[cuisine] || '\u{1F30D}';
}
