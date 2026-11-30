// Satu-satunya tempat menambah/mengubah menu
import { Role } from "@/context/AdminAuthContext";
import { Briefcase, FolderOpen, Home, Mail, Tag } from "lucide-react";

export type NavItem = {
  href?: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  items?: NavItem[];
  roles?: Role[]; // biarkan kosong jika boleh untuk semua role
  key?: string; // identifier unik & stabil
};

export const NAV_ITEMS: NavItem[] = [
  {
    key: "dashboard",
    href: "/admin",
    label: "Dashboard",
    icon: Home,
  },
  {
    key: "experiences",
    href: "/admin/experiences",
    label: "Experience",
    icon: Briefcase,
  },
  {
    key: "projects",
    href: "/admin/projects",
    label: "Projects",
    icon: FolderOpen,
  },
  {
    key: "tags",
    href: "/admin/tags",
    label: "Tags",
    icon: Tag,
  },
  {
    key: "contact-messages",
    href: "/admin/contact-messages",
    label: "Messages",
    icon: Mail,
  },
];
