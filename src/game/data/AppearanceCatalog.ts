/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type FaceShapeId =
  | 'natural_oval'
  | 'sculpted_jaw'
  | 'gentle_round'
  | 'refined_slim'
  | 'soft_oval'
  | 'delicate_heart'
  | 'natural_slim';

export interface FaceShapeOption {
  id: FaceShapeId;
  gender: 'male' | 'female';
  label: string;
  labelMy: string;
}

export const FACE_SHAPES_MALE: readonly FaceShapeOption[] = [
  { id: 'natural_oval', gender: 'male', label: 'Natural Oval', labelMy: 'သဘာဝဘဲဥပုံ' },
  { id: 'sculpted_jaw', gender: 'male', label: 'Sculpted Jaw', labelMy: 'မေးရိုးထင်ရှား' },
  { id: 'gentle_round', gender: 'male', label: 'Gentle Round', labelMy: 'မျက်နှာဝိုင်းနွေး' },
  { id: 'refined_slim', gender: 'male', label: 'Refined Slim', labelMy: 'မျက်နှာသွယ်' },
] as const;

export const FACE_SHAPES_FEMALE: readonly FaceShapeOption[] = [
  { id: 'soft_oval', gender: 'female', label: 'Soft Oval', labelMy: 'သဘာဝဘဲဥနု' },
  { id: 'delicate_heart', gender: 'female', label: 'Delicate Heart', labelMy: 'အသည်းပုံသွယ်' },
  { id: 'gentle_round', gender: 'female', label: 'Gentle Round', labelMy: 'မျက်နှာဝိုင်းချို' },
  { id: 'natural_slim', gender: 'female', label: 'Natural Slim', labelMy: 'မျက်နှာသွယ်လျ' },
] as const;

export type HairStyleId =
  | 'classic_taper'
  | 'windswept_layers'
  | 'tidy_crop'
  | 'side_part_gentleman'
  | 'textured_quiff'
  | 'wavy_medium'
  | 'countryside_waves'
  | 'braided_crown'
  | 'sleek_bob'
  | 'long_silky_straight'
  | 'high_ponytail'
  | 'layered_shoulder';

export interface HairStyleOption {
  id: HairStyleId;
  gender: 'male' | 'female';
  label: string;
  labelMy: string;
}

export interface ColorPreset {
  id: string;
  hex: string;
  labelMy: string;
}

export const HAIR_STYLES_MALE: readonly HairStyleOption[] = [
  { id: 'classic_taper', gender: 'male', label: 'Classic Taper', labelMy: 'သဘာဝဆံတိုသပ်ရပ်' },
  { id: 'windswept_layers', gender: 'male', label: 'Windswept Layers', labelMy: 'လှိုင်းတွန့်အလွှာပုံစံ' },
  { id: 'tidy_crop', gender: 'male', label: 'Tidy Crop', labelMy: 'ခေတ်မီဆံတိုတိ' },
  { id: 'side_part_gentleman', gender: 'male', label: 'Side-Part Classic', labelMy: 'ဘေးခွဲသပ်ရပ်' },
  { id: 'textured_quiff', gender: 'male', label: 'Textured Quiff', labelMy: 'အပေါ်ထောင်စတိုင်' },
  { id: 'wavy_medium', gender: 'male', label: 'Wavy Medium', labelMy: 'လှိုင်းတွန့်အလတ်' },
] as const;

export const HAIR_STYLES_FEMALE: readonly HairStyleOption[] = [
  { id: 'countryside_waves', gender: 'female', label: 'Countryside Waves', labelMy: 'သဘာဝဆံရှည်လှိုင်းတွန့်' },
  { id: 'braided_crown', gender: 'female', label: 'Braided Crown', labelMy: 'ကျစ်ဆံမြီးနှစ်ဖက်ချ' },
  { id: 'sleek_bob', gender: 'female', label: 'Sleek Bob', labelMy: 'ဂုတ်ဝဲဆံပင်တို' },
  { id: 'long_silky_straight', gender: 'female', label: 'Long Straight', labelMy: 'ဆံရှည်ဖြောင့်စင်း' },
  { id: 'high_ponytail', gender: 'female', label: 'High Ponytail', labelMy: 'နောက်စည်းမြင့်' },
  { id: 'layered_shoulder', gender: 'female', label: 'Layered Shoulder', labelMy: 'ပခုံးဝဲအလွှာပုံစံ' },
] as const;

export const ALL_HAIR_STYLE_IDS = new Set<string>([
  ...HAIR_STYLES_MALE.map((s) => s.id),
  ...HAIR_STYLES_FEMALE.map((s) => s.id),
]);

export const ALL_FACE_SHAPE_IDS = new Set<string>([
  ...FACE_SHAPES_MALE.map((s) => s.id),
  ...FACE_SHAPES_FEMALE.map((s) => s.id),
]);

export const NATURAL_HAIR_COLORS: readonly ColorPreset[] = [
  { id: 'obsidian', hex: '#1e1b18', labelMy: 'နက်မှောင်' },
  { id: 'espresso', hex: '#4a2c1d', labelMy: 'ကော်ဖီညို' },
  { id: 'chestnut', hex: '#7c3621', labelMy: 'သစ်အယ်ညို' },
  { id: 'soft_auburn', hex: '#5c2827', labelMy: 'ဝိုင်ညိုနွေး' },
  { id: 'honey_brown', hex: '#a46b39', labelMy: 'ပျားရည်ညို' },
  { id: 'warm_sand', hex: '#b88c52', labelMy: 'ရွှေသဲညို' },
  { id: 'warm_ash', hex: '#635952', labelMy: 'မီးခိုးညို' },
] as const;

export const NATURAL_SKIN_TONES: readonly ColorPreset[] = [
  { id: 'porcelain_warm', hex: '#f3cfb6', labelMy: 'ဖြူနုနွေး' },
  { id: 'honey_peach', hex: '#e9b78f', labelMy: 'ပျားရည်ရောင်' },
  { id: 'golden_wheat', hex: '#dfa373', labelMy: 'ရွှေညို' },
  { id: 'warm_caramel', hex: '#cb8959', labelMy: 'ကာရာမယ်ညို' },
  { id: 'deep_bronze', hex: '#a8693e', labelMy: 'ကြေးညို' },
] as const;

const LEGACY_SKIN_TONE_MAP: Record<string, string> = {
  '#d97706': '#e3ab7e',
  '#f59e0b': '#eec39e',
  '#e08e45': '#e3ab7e',
  '#f2a65a': '#eec39e',
};

const LEGACY_HAIR_COLOR_MAP: Record<string, string> = {
  '#292524': '#1e1b18',
  '#78350f': '#592e1b',
  '#1c1917': '#1e1b18',
  '#7c2d12': '#592e1b',
};

export function getFaceShapesForGender(gender: 'male' | 'female'): readonly FaceShapeOption[] {
  return gender === 'female' ? FACE_SHAPES_FEMALE : FACE_SHAPES_MALE;
}

export function getDefaultFaceShapeForGender(gender: 'male' | 'female'): FaceShapeId {
  return gender === 'female' ? 'soft_oval' : 'natural_oval';
}

export function normalizeFaceShape(raw: unknown, gender: 'male' | 'female'): FaceShapeId {
  if (typeof raw === 'string') {
    const clean = raw.trim();
    const validForGender = gender === 'female' ? FACE_SHAPES_FEMALE : FACE_SHAPES_MALE;
    if (validForGender.some((s) => s.id === clean)) {
      return clean as FaceShapeId;
    }
  }
  return getDefaultFaceShapeForGender(gender);
}

export function getHairStylesForGender(gender: 'male' | 'female'): readonly HairStyleOption[] {
  return gender === 'female' ? HAIR_STYLES_FEMALE : HAIR_STYLES_MALE;
}

export function getDefaultHairStyleForGender(gender: 'male' | 'female'): HairStyleId {
  return gender === 'female' ? 'countryside_waves' : 'classic_taper';
}

export function normalizeHairStyle(raw: unknown, gender: 'male' | 'female'): HairStyleId {
  if (typeof raw === 'string') {
    const clean = raw.trim();
    const validForGender = gender === 'female' ? HAIR_STYLES_FEMALE : HAIR_STYLES_MALE;
    if (validForGender.some((s) => s.id === clean)) {
      return clean as HairStyleId;
    }
  }
  return getDefaultHairStyleForGender(gender);
}

export function normalizeSkinTone(raw: unknown, gender: 'male' | 'female'): string {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (LEGACY_SKIN_TONE_MAP[clean]) {
      return LEGACY_SKIN_TONE_MAP[clean];
    }
    if (/^#[0-9a-f]{6}$/.test(clean)) {
      return clean;
    }
  }
  return gender === 'female' ? '#eec39e' : '#e3ab7e';
}

export function normalizeHairColor(raw: unknown, gender: 'male' | 'female'): string {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (LEGACY_HAIR_COLOR_MAP[clean]) {
      return LEGACY_HAIR_COLOR_MAP[clean];
    }
    if (/^#[0-9a-f]{6}$/.test(clean)) {
      return clean;
    }
  }
  return gender === 'female' ? '#592e1b' : '#1e1b18';
}

export function getDefaultAppearanceForGender(gender: 'male' | 'female'): {
  faceShape: FaceShapeId;
  hairStyle: HairStyleId;
  hairColor: string;
  skinTone: string;
  clothesColor: string;
} {
  return {
    faceShape: getDefaultFaceShapeForGender(gender),
    hairStyle: getDefaultHairStyleForGender(gender),
    hairColor: gender === 'female' ? '#592e1b' : '#1e1b18',
    skinTone: gender === 'female' ? '#eec39e' : '#e3ab7e',
    clothesColor: gender === 'female' ? '#2e6f5e' : '#2f528f',
  };
}
