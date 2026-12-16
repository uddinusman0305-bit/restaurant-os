import Link from "next/link";
export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
    <div><h1 className="text-2xl font-bold">{title}</h1>{sub && <p className="text-sm text-zinc-500">{sub}</p>}</div>{action}</div>;
}
export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="card"><p className="text-sm text-zinc-500">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p>{hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}</div>;
}
export function Empty({ text, href, cta }: { text: string; href?: string; cta?: string }) {
  return <div className="card text-center text-sm text-zinc-500">{text}{href && <> <Link className="font-medium text-emerald-700 underline" href={href}>{cta ?? "Add"}</Link></>}</div>;
}
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-sm"><span className="mb-1 block text-zinc-600 dark:text-zinc-400">{label}</span>{children}</label>;
}
export function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{children}</span>;
}
export function Err({ msg }: { msg?: string }) {
  return msg ? <p className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{msg}</p> : null;
}
export function Ok({ msg }: { msg?: string }) {
  return msg ? <p className="mb-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{msg}</p> : null;
}
