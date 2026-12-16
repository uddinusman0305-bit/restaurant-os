"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import ThemeToggle from "./theme-toggle";
const NAV: [string, string][] = [
  ["Dashboard", "/dashboard"], ["POS / Billing", "/dashboard/pos"], ["Orders", "/dashboard/orders"],
  ["Kitchen Display", "/dashboard/kitchen"], ["Tables", "/dashboard/tables"], ["Menu", "/dashboard/menu"],
  ["Inventory", "/dashboard/inventory"], ["Recipes & Food Cost", "/dashboard/recipes"],
  ["Purchasing", "/dashboard/purchasing"], ["Finance & Profit", "/dashboard/finance"],
  ["Employees", "/dashboard/employees"], ["Customers / CRM", "/dashboard/customers"],
  ["Reservations", "/dashboard/reservations"], ["Delivery", "/dashboard/delivery"],
  ["Promotions", "/dashboard/promotions"], ["Branches", "/dashboard/branches"],
  ["AI Manager", "/dashboard/ai-manager"], ["Reports", "/dashboard/reports"],
  ["Settings & Tax", "/dashboard/settings"], ["Automation & More", "/dashboard/more"],
];
export default function Shell({ orgName, userLabel, logoutAction, children }: {
  orgName: string; userLabel: string; logoutAction: () => Promise<void>; children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const nav = <nav className="space-y-0.5 text-sm">
    {NAV.map(([name, href]) => {
      const active = href === "/dashboard" ? path === href : path.startsWith(href);
      return <Link key={href} href={href} onClick={() => setOpen(false)}
        className={`block rounded-md px-3 py-2 ${active ? "bg-emerald-700 font-medium text-white" : "hover:bg-zinc-100 dark:hover:bg-zinc-900"}`}>{name}</Link>;
    })}
  </nav>;
  return <div className="flex min-h-screen">
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 overflow-y-auto border-r border-zinc-200 p-4 dark:border-zinc-800 md:block">
      <p className="text-lg font-bold">🍽️ Restaurant OS</p>
      <p className="mb-4 text-xs text-zinc-500">{orgName}</p>{nav}
    </aside>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-zinc-200 bg-white/90 px-4 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
        <button className="btn-ghost md:hidden" onClick={() => setOpen(!open)}>☰ Menu</button>
        <p className="hidden text-sm text-zinc-500 md:block">{userLabel}</p>
        <div className="flex gap-2"><ThemeToggle />
          <form action={logoutAction}><button className="btn-ghost">Log out</button></form></div>
      </header>
      {open && <div className="border-b border-zinc-200 p-3 dark:border-zinc-800 md:hidden">{nav}</div>}
      <main className="mx-auto max-w-7xl p-4 md:p-6">{children}</main>
    </div>
  </div>;
}
