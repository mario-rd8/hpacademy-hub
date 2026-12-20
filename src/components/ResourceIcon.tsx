import {
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarCheck,
  Compass,
  FileText,
  Globe,
  GraduationCap,
  LayoutGrid,
  Link2,
  Megaphone,
  MessageSquare,
  Rocket,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react';

export const RESOURCE_ICON_MAP: Record<string, LucideIcon> = {
  Briefcase,
  LayoutGrid,
  GraduationCap,
  Globe,
  Sparkles,
  CalendarCheck,
  FileText,
  Users,
  Megaphone,
  BookOpen,
  MessageSquare,
  BarChart3,
  ShieldCheck,
  Link2,
  Rocket,
  Compass,
};

export const RESOURCE_ICON_OPTIONS = Object.keys(RESOURCE_ICON_MAP);

export const ACCENT_COLOR_PRESETS = [
  { label: 'Azul HP', value: '#012d63' },
  { label: 'Laranja HP', value: '#eb5b29' },
  { label: 'Ciano', value: '#0e7490' },
  { label: 'Verde', value: '#0f766e' },
  { label: 'Índigo', value: '#4338ca' },
  { label: 'Grafite', value: '#334155' },
];

export function ResourceIcon({
  name,
  className = 'h-5 w-5',
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const IconComponent = RESOURCE_ICON_MAP[name] || Globe;
  return <IconComponent className={className} style={style} />;
}
