"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Dumbbell, Users, Video, Wallet } from "lucide-react";
import { cn } from "@/lib/cn";

const navigation = [
  {
    href: "/mitglieder",
    label: "Mitglieder",
    icon: Users,
    nurAdmin: true,
    brauchtVideos: false,
  },
  {
    href: "/kursplan",
    label: "Kursplan",
    icon: CalendarDays,
    nurAdmin: false,
    brauchtVideos: false,
  },
  {
    href: "/einzeltermine",
    label: "Personal Training",
    icon: Dumbbell,
    nurAdmin: false,
    brauchtVideos: false,
  },
  {
    href: "/offene-betraege",
    label: "Offene Betraege",
    icon: Wallet,
    nurAdmin: false,
    brauchtVideos: false,
  },
  {
    href: "/videos",
    label: "Videos",
    icon: Video,
    nurAdmin: false,
    brauchtVideos: true,
  },
];

export function NavLinks({
  istAdmin,
  zeigeVideos,
}: {
  istAdmin: boolean;
  zeigeVideos: boolean;
}) {
  const pathname = usePathname();
  const sichtbar = navigation.filter((eintrag) => {
    if (eintrag.nurAdmin && !istAdmin) return false;
    if (eintrag.brauchtVideos && !zeigeVideos) return false;
    return true;
  });

  return (
    <nav className="flex items-center gap-1">
      {sichtbar.map((eintrag) => {
        const aktiv =
          pathname === eintrag.href ||
          pathname.startsWith(`${eintrag.href}/`);
        const Icon = eintrag.icon;
        return (
          <Link
            key={eintrag.href}
            href={eintrag.href}
            aria-current={aktiv ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors",
              aktiv
                ? "bg-akzent-500 text-white"
                : "text-tinte-700 hover:bg-stein-200",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {eintrag.label}
          </Link>
        );
      })}
    </nav>
  );
}
