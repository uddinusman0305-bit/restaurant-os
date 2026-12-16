import AuthForm from "@/components/auth-form";
export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const p = await searchParams;
  return <AuthForm mode="signup" error={p.error} />;
}
