import React from 'react';
import {
  Briefcase,
  Car,
  Coffee,
  Film,
  HeartPulse,
  Home,
  Laptop,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import { CATEGORIES, TransactionCategory } from '../types/finance';

export const CategoryIcon: React.FC<{
  category: TransactionCategory;
  size?: 'sm' | 'md';
}> = ({ category, size = 'md' }) => {
  const meta = CATEGORIES[category] ?? CATEGORIES.other;
  const boxSize = size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]';

  const renderGlyph = () => {
    switch (category) {
      case 'food':
        return <Coffee className={iconSize} aria-hidden="true" />;
      case 'transport':
        return <Car className={iconSize} aria-hidden="true" />;
      case 'housing':
        return <Home className={iconSize} aria-hidden="true" />;
      case 'leisure':
        return <Film className={iconSize} aria-hidden="true" />;
      case 'health':
        return <HeartPulse className={iconSize} aria-hidden="true" />;
      case 'shopping':
        return <ShoppingBag className={iconSize} aria-hidden="true" />;
      case 'salary':
        return <Briefcase className={iconSize} aria-hidden="true" />;
      case 'freelance':
        return <Laptop className={iconSize} aria-hidden="true" />;
      default:
        return <Tag className={iconSize} aria-hidden="true" />;
    }
  };

  return (
    <span
      className={`${boxSize} rounded-xl flex items-center justify-center shrink-0 ${meta.accentClass}`}
    >
      {renderGlyph()}
    </span>
  );
};
