import type { EventCategory } from '../types.ts';

export const HERO_IMAGE = '/src/assets/images/fest_hero_campus_1798193085315.jpg';

const CATEGORY_IMAGES: Record<EventCategory, string> = {
  Technical: '/src/assets/images/cat_technical_1798193085897.jpg',
  Cultural: '/src/assets/images/cat_cultural_1798193086779.jpg',
  Workshop: '/src/assets/images/cat_workshop_1798193087438.jpg',
  Sports: '/src/assets/images/cat_sports_1798193084606.jpg',
  Gaming: '/src/assets/images/cat_sports_1798193084606.jpg',
};

export function getCategoryImage(category: EventCategory): string {
  return CATEGORY_IMAGES[category] ?? CATEGORY_IMAGES.Technical;
}
