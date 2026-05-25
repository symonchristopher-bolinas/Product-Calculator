import { createFileRoute } from "@tanstack/react-router";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PricingCalculator } from "@/components/PricingCalculator";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const [user, setUser] = useState<{ id: string; email: string } | null | undefined>(undefined);

  const checkAccess = async (email: string) => {
    try {
      const { data, error } = await supabase
        .from("allowed_emails")
        .select("email")
        .ilike("email", email)
        .maybeSingle();
      if (error) {
        console.error("allowed_emails check failed", error);
        return false;
      }
      return !!data;
    } catch (e) {
      console.error("allowed_emails check threw", e);
      return false;
    }
  };

  useEffect(() => {
    let active = true;
    const handle = async (session: Awaited<ReturnType<typeof supabase.auth.getSession>>["data"]["session"]) => {
      if (!active) return;
      if (!session) {
        setUser(null);
        navigate({ to: "/login" });
        return;
      }
      const email = session.user.email ?? "";
      const allowed = await checkAccess(email);
      if (!active) return;
      if (!allowed) {
        toast.error("Your email is not authorized to access this app.");
        await supabase.auth.signOut();
        setUser(null);
        navigate({ to: "/login" });
        return;
      }
      setUser({ id: session.user.id, email });
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      void handle(session);
    });
    supabase.auth.getSession().then(({ data }) => void handle(data.session));

    return () => {
      active = false;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user) {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <div className="size-2 rounded-full bg-primary animate-pulse" />
          <span className="font-display tracking-wide">Loading workspace…</span>
        </div>
      </div>
    );
  }
  return <PricingCalculator userId={user.id} email={user.email} />;
}
