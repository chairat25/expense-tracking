import { Calendar, Car, Gift, Heart, Home, PiggyBank, ShieldCheck, Wallet } from "lucide-react";
import type { PocketIcon } from "../../lib/workspaces/salary";

export const POCKET_ICON_COMPONENT: Record<PocketIcon, typeof Wallet> = {
  wallet: Wallet,
  home: Home,
  calendar: Calendar,
  piggy: PiggyBank,
  car: Car,
  heart: Heart,
  gift: Gift,
  shield: ShieldCheck,
};
