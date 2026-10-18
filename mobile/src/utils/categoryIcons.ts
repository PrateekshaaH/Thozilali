import { Ionicons } from '@expo/vector-icons';

export const getCategoryIcon = (categoryName: string): keyof typeof Ionicons.glyphMap => {
  const name = (categoryName || '').toLowerCase();

  if (name.includes('plumb')) return 'water-outline';
  if (name.includes('electr')) return 'flash-outline';
  if (name.includes('clean') || name.includes('housekeeping')) return 'sparkles-outline';
  if (name.includes('paint')) return 'color-palette-outline';
  if (name.includes('carpen') || name.includes('wood')) return 'hammer-outline';
  if (name.includes('appliance') || name.includes('repair')) return 'construct-outline';
  if (name.includes('garden') || name.includes('lawn')) return 'leaf-outline';
  if (name.includes('ac') || name.includes('hvac') || name.includes('cool')) return 'snow-outline';
  if (name.includes('moving') || name.includes('shift')) return 'car-outline';
  if (name.includes('pest')) return 'bug-outline';
  if (name.includes('barber') || name.includes('salon') || name.includes('beauty')) return 'cut-outline';
  if (name.includes('tutor') || name.includes('teach')) return 'book-outline';

  return 'briefcase-outline';
};
