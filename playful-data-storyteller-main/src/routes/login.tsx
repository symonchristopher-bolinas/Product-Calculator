import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Calculator } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/" });
    });
  }, [navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
      setSent(true);
      toast.success("Check your email for the sign-in link.");
    } catch (err: any) {
      toast.error(err.message ?? "Failed to send sign-in link");
    } finally {
      setLoading(false);
    }
  };

  const onGoogle = async () => {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error(result.error.message ?? "Google sign-in failed");
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/" });
  };

  return (
    <div
      className="min-h-screen grid place-items-center p-4 relative overflow-hidden"
      style={{ background: "var(--gradient-hero)" }}
    >
      <div className="absolute inset-0 opacity-30 pointer-events-none">
        <div
          className="absolute -top-32 -left-32 size-96 rounded-full blur-3xl"
          style={{ background: "var(--gradient-gold)" }}
        />
        <div
          className="absolute -bottom-40 -right-32 size-[28rem] rounded-full blur-3xl opacity-60"
          style={{ background: "oklch(0.48 0.09 165)" }}
        />
      </div>
      <Card
        className="w-full max-w-sm p-8 relative backdrop-blur-xl bg-card/95 border-border/60"
        style={{ boxShadow: "var(--shadow-elegant)" }}
      >
        <div className="flex items-center gap-3 mb-7">
          <div
            className="size-11 rounded-xl grid place-items-center"
            style={{ background: "var(--gradient-gold)", boxShadow: "var(--shadow-gold)" }}
          >
            <Calculator className="size-5 text-primary" />
          </div>
          <div>
            <h1 className="font-display font-semibold text-lg tracking-tight">Atelier Pricing</h1>
            <p className="text-xs text-muted-foreground">Sign in to your account</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5"
              placeholder="you@example.com"
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading || sent}>
            {loading ? "Sending…" : sent ? "Link sent" : "Send sign-in link"}
          </Button>
          {sent && (
            <p className="text-xs text-muted-foreground text-center">
              We sent a magic link to {email}. Click it to sign in.
            </p>
          )}
        </form>

        <div className="my-4 flex items-center gap-2 text-xs text-muted-foreground">
          <div className="flex-1 border-t border-border" />
          OR
          <div className="flex-1 border-t border-border" />
        </div>

        <Button variant="outline" className="w-full" onClick={onGoogle}>
          Continue with Google
        </Button>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Access is restricted. Contact the admin if you need an account.
        </p>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          <Link to="/">Back to home</Link>
        </p>
      </Card>
    </div>
  );
}