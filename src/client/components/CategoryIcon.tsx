import {
  BookOpen,
  Coffee,
  CloudRain,
  Drama,
  Ear,
  EyeOff,
  Flame,
  Ghost,
  Heart,
  Lock,
  MessageSquareWarning,
  PartyPopper,
  Siren,
  Skull,
  Sparkles,
  ThumbsDown,
  Zap,
  type LucideProps,
} from 'lucide-react';
import type { ComponentType } from 'react';

const ICONS: Record<string, ComponentType<LucideProps>> = {
  MessageSquareWarning,
  Lock,
  Ear,
  EyeOff,
  BookOpen,
  Flame,
  Heart,
  Siren,
  ThumbsDown,
  Sparkles,
  CloudRain,
  Skull,
  PartyPopper,
  Drama,
  Ghost,
  Zap,
  Coffee,
};

export type CategoryIconProps = {
  icon: string;
  className?: string;
};

export const CategoryIcon = ({ icon, className }: CategoryIconProps) => {
  const Icon = ICONS[icon] ?? Sparkles;
  return <Icon className={className} aria-hidden="true" />;
};
