/**
 * Governorate codes used in digits 8-9 of the Egyptian national ID.
 * The code is the governorate of BIRTH, not of residence. 88 means born outside Egypt.
 */
export const BORN_ABROAD_CODE = '88';

export const GOVERNORATES = {
  '01': { ar: 'القاهرة', en: 'Cairo' },
  '02': { ar: 'الإسكندرية', en: 'Alexandria' },
  '03': { ar: 'بورسعيد', en: 'Port Said' },
  '04': { ar: 'السويس', en: 'Suez' },
  '05': { ar: 'حلوان', en: 'Helwan' },
  '06': { ar: 'السادس من أكتوبر', en: '6th of October' },
  '11': { ar: 'دمياط', en: 'Damietta' },
  '12': { ar: 'الدقهلية', en: 'Dakahlia' },
  '13': { ar: 'الشرقية', en: 'Sharqia' },
  '14': { ar: 'القليوبية', en: 'Qalyubia' },
  '15': { ar: 'كفر الشيخ', en: 'Kafr El Sheikh' },
  '16': { ar: 'الغربية', en: 'Gharbia' },
  '17': { ar: 'المنوفية', en: 'Monufia' },
  '18': { ar: 'البحيرة', en: 'Beheira' },
  '19': { ar: 'الإسماعيلية', en: 'Ismailia' },
  '21': { ar: 'الجيزة', en: 'Giza' },
  '22': { ar: 'بني سويف', en: 'Beni Suef' },
  '23': { ar: 'الفيوم', en: 'Fayoum' },
  '24': { ar: 'المنيا', en: 'Minya' },
  '25': { ar: 'أسيوط', en: 'Assiut' },
  '26': { ar: 'سوهاج', en: 'Sohag' },
  '27': { ar: 'قنا', en: 'Qena' },
  '28': { ar: 'أسوان', en: 'Aswan' },
  '29': { ar: 'الأقصر', en: 'Luxor' },
  '31': { ar: 'البحر الأحمر', en: 'Red Sea' },
  '32': { ar: 'الوادي الجديد', en: 'New Valley' },
  '33': { ar: 'مطروح', en: 'Matrouh' },
  '34': { ar: 'شمال سيناء', en: 'North Sinai' },
  '35': { ar: 'جنوب سيناء', en: 'South Sinai' },
  [BORN_ABROAD_CODE]: { ar: 'مولود خارج مصر', en: 'Born outside Egypt' },
} as const;

export type GovernorateCode = keyof typeof GOVERNORATES;

/** Governorates a person can live in: every code except "born abroad". */
export const RESIDENCE_GOVERNORATE_CODES = (Object.keys(GOVERNORATES) as GovernorateCode[]).filter(
  (code) => code !== BORN_ABROAD_CODE,
) as [GovernorateCode, ...GovernorateCode[]];

export function governorateName(code: string, locale: 'ar' | 'en'): string | undefined {
  return (GOVERNORATES as Record<string, { ar: string; en: string }>)[code]?.[locale];
}
