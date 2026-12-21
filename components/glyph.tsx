import {
  BookOpen, Briefcase, Calendar, Camera, Code, Coffee, Dumbbell, Gamepad2, Globe, GraduationCap, Headphones, Heart,
  House, MessageCircle, Music, Palette, PenTool, Plane, ShoppingBag, Smartphone, Sparkles, Utensils, Video, Wallet,
  type LucideIcon,
} from "lucide-react";

export const GLYPHS: Record<string, { label: string; Icon: LucideIcon }> = {
  globe: { label: "Website", Icon: Globe },
  smartphone: { label: "App", Icon: Smartphone },
  sparkles: { label: "Sparkles", Icon: Sparkles },
  heart: { label: "Favourite", Icon: Heart },
  shopping: { label: "Shopping", Icon: ShoppingBag },
  palette: { label: "Design", Icon: Palette },
  camera: { label: "Photo", Icon: Camera },
  video: { label: "Video", Icon: Video },
  pen: { label: "Drawing", Icon: PenTool },
  music: { label: "Music", Icon: Music },
  headphones: { label: "Listening", Icon: Headphones },
  book: { label: "Reading", Icon: BookOpen },
  study: { label: "Study", Icon: GraduationCap },
  calendar: { label: "Planning", Icon: Calendar },
  work: { label: "Work", Icon: Briefcase },
  code: { label: "Coding", Icon: Code },
  chat: { label: "Chat", Icon: MessageCircle },
  wallet: { label: "Money", Icon: Wallet },
  fitness: { label: "Fitness", Icon: Dumbbell },
  food: { label: "Food", Icon: Utensils },
  coffee: { label: "Coffee", Icon: Coffee },
  travel: { label: "Travel", Icon: Plane },
  home: { label: "Home", Icon: House },
  games: { label: "Games", Icon: Gamepad2 },
};

/** The picture a link was given, or its symbol when there is none. */
export function LinkIcon({ image, glyph }: { image: string | null; glyph: string }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <span className="tile tile-image"><img src={image} alt="" width={56} height={56} /></span>;
  }
  const Icon = (GLYPHS[glyph] ?? GLYPHS.globe!).Icon;
  return <span className="tile"><Icon aria-hidden size={26} strokeWidth={1.8} /></span>;
}
