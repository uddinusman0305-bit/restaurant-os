import { login, signup } from "@/app/auth/actions";
export default function AuthForm({ mode, error, message }: { mode: "login" | "signup"; error?: string; message?: string }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <h1 className="text-2xl font-bold">Restaurant OS</h1>
      <p className="mt-1 text-sm text-zinc-500">{mode === "login" ? "Log in to your restaurant" : "Create your owner account"}</p>
      {error && <p className="mt-4 rounded-md bg-red-50 dark:bg-red-950 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {message && <p className="mt-4 rounded-md bg-emerald-50 dark:bg-emerald-950 p-3 text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
      <form action={mode === "login" ? login : signup} className="mt-6 space-y-4">
        <label className="block text-sm">Email<input name="email" type="email" required className="input mt-1" autoComplete="email" /></label>
        <label className="block text-sm">Password<input name="password" type="password" required minLength={8} className="input mt-1" autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        <button className="btn w-full">{mode === "login" ? "Log in" : "Create account"}</button>
      </form>
      <p className="mt-4 text-sm text-zinc-500">{mode === "login" ? <>New here? <a className="underline" href="/signup">Create account</a></> : <>Already have an account? <a className="underline" href="/login">Log in</a></>}</p>
    </main>
  );
}
