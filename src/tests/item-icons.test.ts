import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CONTRACTS, TECHNIQUES, VALIDATED_BLOODLINES, VALIDATED_CONSUMABLES,
  VALIDATED_PASSIVE_ITEMS, VALIDATED_WEAPONS } from '@/data';

it('ships a distinct WebP illustration for every offer and both utility slots', () => {
  const items = [...VALIDATED_BLOODLINES, ...VALIDATED_CONSUMABLES, ...VALIDATED_PASSIVE_ITEMS,
    ...VALIDATED_WEAPONS, ...TECHNIQUES, ...CONTRACTS];
  const ids = [...items.map(item => item.id), 'advisor', 'gene', 'techniques', 'trophy'];
  const images = ids.map(id => {
    const image = readFileSync('public/assets/icons/' + id + '.webp');
    expect(image.toString('ascii', 8, 12), id).toBe('WEBP');
    return image.toString('base64');
  });
  expect(new Set(images).size).toBe(ids.length);
});
